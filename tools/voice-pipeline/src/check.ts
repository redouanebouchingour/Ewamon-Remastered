/**
 * Is a take usable? Judged from its samples alone: no model listens. Then the best of a line's takes: the one that sounds most like
 * its voice (pitch of the reference clip) at that voice's usual pace.
 */

/** Below the loudest 10 ms by this much is silence. */
const QUIET_DB = 35;
const FRAME_SEC = 0.01;
export const MAX_GAP_SEC = 1.2;
/** A take that ends in sound was cut off: the model always leaves some room when it finishes by itself. */
export const MIN_TAIL_SEC = 0.03;
export const MAX_SEMITONES = 3.5;
/** Characters per second of talk (pauses left out). */
export const PACE = { min: 8, max: 27 } as const;
/** Short lines swing: "Sit." is one syllable, drawn out or snapped. */
export const SHORT_PACE = { min: 3, max: 30 } as const;
export const SHORT_CHARS = 24;
/** Codec frames a second. */
const CODEC_HZ = 12.5;

/** The most frames a line may take, so that a take that never ends is cut off (`max_new_tokens`). */
export const maxFrames = (spoken: string): number => Math.floor(CODEC_HZ * (4 + spoken.length / 6));

export interface Measure {
  readonly sec: number;
  /** first and last sound (s) */
  readonly from: number;
  readonly to: number;
  /** the longest silence between two sounds (s) */
  readonly gap: number;
  /** time spent talking: from first to last sound without the pauses (s) */
  readonly talk: number;
  /** runs of three or more samples at full scale */
  readonly clipped: number;
  /** median pitch (Hz), null when nothing is voiced */
  readonly f0: number | null;
}

export const median = (v: readonly number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length === 0 ? NaN : s.length % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
export const semitones = (hz: number, ref: number): number => 12 * Math.log2(hz / ref);

/** RMS level (dB) of every 10 ms. */
function levels(x: Float32Array, rate: number): number[] {
  const n = Math.round(rate * FRAME_SEC);
  const out: number[] = [];
  for (let i = 0; i + n <= x.length; i += n) {
    let e = 0;
    for (let j = i; j < i + n; j++) e += x[j]! * x[j]!;
    out.push(10 * Math.log10(e / n + 1e-12));
  }
  return out;
}

/** The part with sound in it, as sample positions; `db` below the loudest counts as silence. Null for a silent clip. */
export function soundSpan(x: Float32Array, rate: number, db = QUIET_DB): { readonly from: number; readonly to: number } | null {
  const lv = levels(x, rate);
  const peak = lv.reduce((a, b) => Math.max(a, b), -Infinity);
  if (!(peak > -60)) return null;
  const n = Math.round(rate * FRAME_SEC);
  let last = lv.length - 1;
  while (lv[last]! <= peak - db) last--;
  return { from: lv.findIndex((v) => v > peak - db) * n, to: (last + 1) * n };
}

export function measure(x: Float32Array, rate: number): Measure {
  const lv = levels(x, rate);
  const peak = lv.reduce((a, b) => Math.max(a, b), -Infinity);
  const span = soundSpan(x, rate);
  let clipped = 0;
  for (let i = 0, run = 0; i < x.length; i++) { run = Math.abs(x[i]!) >= 0.999 ? run + 1 : 0; if (run === 3) clipped++; }
  const sec = x.length / rate;
  if (span === null) return { sec, from: 0, to: 0, gap: 0, talk: 0, clipped, f0: null };
  const from = span.from / rate;
  const to = span.to / rate;
  let gap = 0;
  let pauses = 0;
  let run = 0;
  for (let i = Math.round(from / FRAME_SEC); i < Math.round(to / FRAME_SEC); i++) {
    if (lv[i]! <= peak - QUIET_DB) { run++; continue; }
    const s = run * FRAME_SEC;
    gap = Math.max(gap, s);
    if (s >= 0.15) pauses += s;
    run = 0;
  }
  return { sec, from, to, gap, talk: to - from - pauses, clipped, f0: medianF0(x, rate) };
}

/** Median pitch by normalised autocorrelation over 40 ms windows, 65 to 450 Hz. */
export function medianF0(input: Float32Array, inputRate: number): number | null {
  // 12 kHz is plenty for a voice's pitch and costs a quarter
  const k = Math.max(1, Math.round(inputRate / 12000));
  const x = new Float32Array(Math.floor(input.length / k));
  for (let i = 0; i < x.length; i++) { let s = 0; for (let j = 0; j < k; j++) s += input[i * k + j]!; x[i] = s / k; }
  const rate = inputRate / k;
  const win = Math.round(rate * 0.04);
  const lo = Math.floor(rate / 450);
  const hi = Math.ceil(rate / 65);
  const hop = Math.round(rate * FRAME_SEC);
  const energy = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i++) energy[i + 1] = energy[i]! + x[i]! * x[i]!;
  const power = (i: number): number => energy[i + win]! - energy[i]!;
  let loud = 0;
  for (let i = 0; i + win <= x.length; i += hop) loud = Math.max(loud, power(i));
  const found: number[] = [];
  const r = new Float64Array(hi + 2);
  for (let i = 0; i + win + hi + 1 < x.length; i += hop) {
    if (power(i) < loud * 0.01) continue;   // 20 dB down: creak and breath say nothing about the pitch
    let best = 0;
    for (let l = lo - 1; l <= hi + 1; l++) {
      let s = 0;
      for (let j = 0; j < win; j++) s += x[i + j]! * x[i + j + l]!;
      r[l] = s / Math.sqrt(power(i) * power(i + l) + 1e-12);
      if (l >= lo && l <= hi) best = Math.max(best, r[l]!);
    }
    if (best < 0.6) continue;
    // the first peak nearly as high as the highest: the period itself, not two or three of them
    for (let l = lo; l <= hi; l++) {
      const [a, b, c] = [r[l - 1]!, r[l]!, r[l + 1]!];
      if (b < best * 0.9 || b < a || b < c) continue;
      const bend = a - 2 * b + c;
      found.push(rate / (l + (bend === 0 ? 0 : (0.5 * (a - c)) / bend)));
      break;
    }
  }
  return found.length < 3 ? null : median(found);
}

export const paceOf = (m: Measure, spoken: string): number => spoken.length / m.talk;

/** Everything wrong with a take; empty = it passes. `refF0` null: a reference clip itself, or a voice without a pitch to compare. */
export function faults(m: Measure, spoken: string, refF0: number | null): readonly string[] {
  if (m.talk <= 0) return ['silent'];
  const out: string[] = [];
  if (m.sec * CODEC_HZ >= maxFrames(spoken) - 1) out.push('hit the length cap');
  if (m.gap > MAX_GAP_SEC) out.push(`${m.gap.toFixed(1)} s of silence inside`);
  if (m.sec - m.to < MIN_TAIL_SEC) out.push('cut off at the end');
  if (m.clipped > 0) out.push(`clips ${m.clipped} times`);
  const pace = paceOf(m, spoken);
  const band = spoken.length < SHORT_CHARS ? SHORT_PACE : PACE;
  if (pace < band.min || pace > band.max) out.push(`too ${pace < band.min ? 'slow' : 'fast'} (${pace.toFixed(1)} characters a second)`);
  if (refF0 !== null) {
    if (m.f0 === null) out.push('no pitch found');
    else {
      const st = semitones(m.f0, refF0);
      if (Math.abs(st) > MAX_SEMITONES) out.push(`${Math.abs(st).toFixed(1)} semitones too ${st > 0 ? 'high' : 'low'}`);
    }
  }
  return out;
}

export interface Take { readonly file: string; readonly measure: Measure; readonly faults: readonly string[] }

/** The passing take nearest to the voice's reference pitch and to its median pace; null when none passes. */
export function bestTake(takes: readonly Take[], spoken: string, refF0: number | null, medianPace: number): Take | null {
  const cost = (t: Take): number =>
    (refF0 !== null && t.measure.f0 !== null ? Math.abs(semitones(t.measure.f0, refF0)) / MAX_SEMITONES : 0)
    + (medianPace > 0 ? Math.abs(Math.log2(paceOf(t.measure, spoken) / medianPace)) : 0);
  return takes.filter((t) => t.faults.length === 0).reduce<Take | null>((a, b) => (a === null || cost(b) < cost(a) ? b : a), null);
}

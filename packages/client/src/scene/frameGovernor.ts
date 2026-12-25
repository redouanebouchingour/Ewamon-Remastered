/**
 * The frame governor (Settings › Graphics "Dynamic resolution", 2026-12-24; replaces the stepping rule of 2026-10-27): holds a
 * steady frame rate by drawing fewer pixels, and where that is not enough, by drawing every second refresh. Pure; World3D
 * feeds it one sample per drawn frame and applies `scale` (the renderer's resolution) and `cap` (the frame pacer).
 *
 * Even beats fast: a game that wavers between 60 and 40 feels worse than one that holds 30. So there are two rates, the player's
 * cap and the slow one (the same cap over 2, or over 4 on a fast display, never under ~30), and per rate a floor under the
 * scale: 60 is worth some sharpness (`FLOOR_FAST`), not the picture. What does not fit above that floor runs at the slow
 * rate, sharp again.
 *
 * It does not feel its way. The renderer times the GPU (`gpuCost`), the scale's part of that cost is known (`SCALE_SHARE`:
 * measured, half the size costs 0.44), so the scale that fits is worked out and taken in one step:
 * - It lets go only when frames are really missed AND the GPU or the main thread cannot keep the budget: a hitch, a shader compile
 *   or a zone being built is not a reason to change the picture.
 * - It takes back only what fits with room to spare, after calm (`UP_CALM_MS`). A step up that had to be undone waits twice as long
 *   the next time (`BACKOFF`), so a machine between two steps settles on the lower one: no pumping. A step that holds, and another zone,
 *   take one such doubling back: what did not fit in a wood may fit in the next town.
 * - While a zone still settles (its rest compiles and uploads behind the player) only the scale answers. The slow rate is a judgement about
 *   the machine, and those seconds are not the machine.
 * - Changes are at least `HOLD_MS` apart: each allocates the post targets anew.
 *
 * Without a GPU clock (Firefox, Safari, a driver that hides it) the interval between frames has to do: one step down per bad window,
 * then the slow rate; one step up on trial, with the same backoff.
 */

/** Scales of the requested pixel ratio, best first. */
export const SCALE_STEPS: readonly number[] = Object.freeze([1, 0.92, 0.85, 0.78, 0.7, 0.62]);
/** The lowest scale at the player's rate, and at the slow one. */
export const FLOOR_FAST = 0.7;
export const FLOOR_SLOW = 0.62;
/** The part of a frame's GPU time that goes with the number of pixels; the rest is vertices, shadow maps, fixed passes. */
export const SCALE_SHARE = 0.75;

/** Share of the period the GPU may take when a scale is chosen to come down to, and to go up to. */
const FIT = 0.82;
const FIT_UP = 0.77;
/** Main thread (p75 of a tick) over the period: past the first it cannot keep it, under the second it can take it back. */
const CPU_FULL = 0.85;
const CPU_FREE = 0.76;
/** A frame this much over the period was missed; more than `BAD` of a window's frames missed is a window that failed. */
const LATE = 1.3;
const BAD = 0.1;
const WINDOW_MS = 1500;
const MIN_FRAMES = 20;
/** Windows in a row that must fail before anything is given up. */
const BAD_WINDOWS = 2;
/**
 * A GPU that says it has room while frames keep coming late is shared: another window, a video, the desktop itself. After this many
 * failed windows a frame that takes more than this part of the period gives a step anyway.
 */
const STUCK_WINDOWS = 4;
const STUCK_GPU = 0.55;
const HOLD_MS = 3000;
const UP_CALM_MS = 6000;
const UP_CALM_MAX_MS = 300_000;
const BACKOFF = 2;
/** A step up undone within this was one too many. */
const REGRET_MS = 20_000;
/** A step up that stood this long was right. */
const HELD_MS = 60_000;
/** A gap this long (a hidden tab, a load) is not a frame. */
const MAX_INTERVAL_MS = 400;
/** The slow rate is never under this (ms between frames): 30 on a 60 Hz display, 36 on 144. */
const SLOW_MS = 26;
/**
 * A phone or a tablet starts at the slow rate, where its chip stays cool, and leaves it only when the full picture at the player's rate fits in half of
 * the time for a whole half minute: one that runs hot at 60 is slower than 30 ten minutes later.
 */
const COOL_FIT = 0.5;
const COOL_CALM_MS = 30_000;
const MAX_SAMPLES = 512;

/** The GPU time at scale `to` when it is `ms` at `from`. */
export function costAt(ms: number, from: number, to: number): number {
  const at = (s: number): number => 1 - SCALE_SHARE + SCALE_SHARE * s * s;
  return (ms * at(to)) / at(from);
}

/** The best step at or above `floor` whose cost is at most `budget`; null when not even the floor fits. */
export function stepFor(ms: number, from: number, budget: number, floor: number): number | null {
  for (let i = 0; i < SCALE_STEPS.length && SCALE_STEPS[i]! >= floor; i++) if (costAt(ms, from, SCALE_STEPS[i]!) <= budget) return i;
  return null;
}

/** Refreshes per frame at the slow rate, when a frame at the player's rate takes `per` refreshes of `refreshMs`. */
export function slowRefreshes(per: number, refreshMs: number): number {
  let n = per;
  while (n * refreshMs < SLOW_MS) n *= 2;
  return n;
}

/** What a window of play said (`autoQuality.ts` adds them up). */
export interface FrameWindow { readonly gpuMs: number | null; readonly cpuMs: number; readonly late: number; readonly periodMs: number; readonly scale: number; readonly slow: boolean }

export class FrameGovernor {
  private level = 0;
  private slowOn: boolean;
  private readonly cpu = new Float32Array(MAX_SAMPLES);
  private readonly gpu = new Float32Array(MAX_SAMPLES);
  private n = 0;
  private g = 0;
  private late = 0;
  private windowMs = 0;
  private bad = 0;
  /** failed windows in a row, whoever was to blame */
  private lateRun = 0;
  private lastChange = -Infinity;
  private lastUp = -Infinity;
  private calmSince = Number.NaN;
  private upWait: number;

  /** `cool`: a phone or a tablet (`COOL_FIT`). */
  constructor(private readonly cool = false) { this.slowOn = cool; this.upWait = cool ? COOL_CALM_MS : UP_CALM_MS; }

  /** The last whole window (null before the first). */
  window: FrameWindow | null = null;

  /** The factor on the player's render scale. */
  get scale(): number { return SCALE_STEPS[this.level]!; }
  /** Every second refresh (or fourth) instead of the player's cap. */
  get slow(): boolean { return this.slowOn; }

  /** Back to the full picture at the player's rate (switched off, a quality change). */
  reset(): void {
    this.level = 0;
    this.slowOn = this.cool;
    this.upWait = this.cool ? COOL_CALM_MS : UP_CALM_MS;
    this.lastUp = this.lastChange = -Infinity;
    this.window = null;
    this.clear();
  }

  /** A break in play (a load, a zone, a photograph): the frames before it say nothing about those after. */
  pause(): void { this.clear(); }

  /** Another zone stands: a new count, and half the patience the last one cost. */
  arrive(): void { this.clear(); this.ease(); }

  private ease(): void { this.upWait = Math.max(this.cool ? COOL_CALM_MS : UP_CALM_MS, this.upWait / BACKOFF); }

  /**
   * One drawn frame: `intervalMs` since the previous one, `cpuMs` the main thread's tick, `gpuMs` a NEW reading of the GPU clock
   * or null, `fastMs` / `slowMs` the time between frames at the player's rate and at the slow one (equal: there is no slow
   * one), `settling` that the zone still loads behind the player. True when `scale` or `slow` changed.
   */
  sample(nowMs: number, intervalMs: number, cpuMs: number, gpuMs: number | null, fastMs: number, slowMs: number, settling = false): boolean {
    if (!(intervalMs > 0) || intervalMs > MAX_INTERVAL_MS || !(fastMs > 0)) return false;
    if (this.slowOn && !(slowMs > fastMs * 1.5)) { this.slowOn = false; this.clear(); return true; }   // the cap became the slow rate itself
    const period = this.slowOn ? slowMs : fastMs;
    if (this.n < MAX_SAMPLES) this.cpu[this.n++] = cpuMs;
    if (gpuMs !== null && gpuMs > 0 && this.g < MAX_SAMPLES) this.gpu[this.g++] = gpuMs;
    if (intervalMs > period * LATE) this.late++;
    this.windowMs += intervalMs;
    if (this.windowMs < WINDOW_MS || this.n < MIN_FRAMES) return false;
    const cpu = quantile(this.cpu, this.n, 0.75);
    const gpu = this.g > 0 ? quantile(this.gpu, this.g, 0.5) : null;
    const late = this.late / this.n;
    this.window = { gpuMs: gpu, cpuMs: cpu, late, periodMs: period, scale: this.scale, slow: this.slowOn };
    this.n = 0; this.g = 0; this.late = 0; this.windowMs = 0;
    if (Number.isNaN(this.calmSince)) this.calmSince = nowMs;
    return this.decide(nowMs, cpu, gpu, late, fastMs, slowMs, settling);
  }

  private decide(now: number, cpu: number, gpu: number | null, late: number, fastMs: number, slowMs: number, settling: boolean): boolean {
    const period = this.slowOn ? slowMs : fastMs;
    const floor = this.slowOn ? FLOOR_SLOW : FLOOR_FAST;
    const cpuFull = cpu > period * CPU_FULL;
    const gpuFull = gpu === null ? late > BAD && !cpuFull : gpu > period * FIT;
    if (late > BAD) {
      this.calmSince = now;
      this.lateRun++;
      const slower = !this.slowOn && !settling && slowMs > fastMs * 1.5;
      if (!cpuFull && !gpuFull) {   // somebody else's fault: a compile, a build, the machine
        this.bad = 0;
        if (settling || gpu === null || gpu < period * STUCK_GPU || this.lateRun < STUCK_WINDOWS || now - this.lastChange < HOLD_MS) return false;
        const next = this.nextDown(floor);
        return next !== null ? this.down(now, next) : slower ? this.goSlow(now, gpu, slowMs) : false;
      }
      if (++this.bad < BAD_WINDOWS || now - this.lastChange < HOLD_MS) return false;
      this.bad = 0;
      if (cpuFull && slower) return this.goSlow(now, gpu, slowMs);
      if (cpuFull && (gpu === null || !gpuFull)) return false;   // fewer pixels do not help the main thread
      const step = gpu === null ? this.nextDown(floor) : stepFor(gpu, this.scale, period * FIT, floor);
      if (step === null) {
        if (slower) return this.goSlow(now, gpu, slowMs);
        const last = lowest(floor);
        return this.level < last ? this.down(now, last) : false;
      }
      return step > this.level ? this.down(now, step) : false;
    }
    this.bad = 0;
    this.lateRun = 0;
    if (now - this.lastUp >= HELD_MS && this.lastUp > -Infinity) { this.lastUp = -Infinity; this.ease(); }
    if (now - this.calmSince < this.upWait || now - this.lastChange < HOLD_MS) return false;
    if (this.slowOn) {
      if (cpu < fastMs * CPU_FREE) {
        const step = gpu === null ? (this.level === 0 && !this.cool ? 0 : null) : stepFor(gpu, this.scale, fastMs * (this.cool ? COOL_FIT : FIT_UP), this.cool ? 1 : FLOOR_FAST);
        if (step !== null) { this.slowOn = false; return this.up(now, step); }
      }
    }
    if (this.level === 0) return false;
    const step = gpu === null ? this.level - 1 : stepFor(gpu, this.scale, period * FIT_UP, floor);
    return step !== null && step < this.level ? this.up(now, step) : false;
  }

  private nextDown(floor: number): number | null {
    return this.level < lowest(floor) ? this.level + 1 : null;
  }

  private goSlow(now: number, gpu: number | null, slowMs: number): boolean {
    this.slowOn = true;
    const step = gpu === null ? 0 : stepFor(gpu, this.scale, slowMs * FIT, FLOOR_SLOW) ?? lowest(FLOOR_SLOW);
    return this.down(now, step);
  }

  private down(now: number, step: number): boolean {
    if (now - this.lastUp < REGRET_MS) this.upWait = Math.min(UP_CALM_MAX_MS, this.upWait * BACKOFF);
    this.lastUp = -Infinity;
    return this.change(now, step);
  }

  private up(now: number, step: number): boolean {
    this.lastUp = now;
    return this.change(now, step);
  }

  private change(now: number, step: number): boolean {
    this.level = step;
    this.lastChange = now;
    this.calmSince = now;
    this.bad = 0;
    this.lateRun = 0;
    return true;
  }

  private clear(): void {
    this.n = 0; this.g = 0; this.late = 0; this.windowMs = 0; this.bad = 0; this.lateRun = 0;
    this.calmSince = Number.NaN;
  }
}

/** The last step at or above `floor`. */
function lowest(floor: number): number {
  let i = 0;
  while (i + 1 < SCALE_STEPS.length && SCALE_STEPS[i + 1]! >= floor) i++;
  return i;
}

/** The `q` quantile of the first `n` values; sorts them in place. */
function quantile(xs: Float32Array, n: number, q: number): number {
  const s = xs.subarray(0, n).sort();
  return s[Math.min(n - 1, Math.floor(n * q))]!;
}

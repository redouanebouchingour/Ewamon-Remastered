/**
 * SPEC §10.7.11: how the player's trainer listens when a scene gives them nothing to do. A nod as somebody finishes, the weight
 * going to the other leg in a long line, a start when something strikes, and the speaker's worry on their own face.
 *
 * Worked out once per part from its timeline and then a pure function of the clock, like the rest of the scene. Which line gets
 * what goes by the line's number, so no two scenes keep the same beat and none of them loops. Whatever the scene itself asks of
 * the body (a clip, a walk, a turn) keeps this out of its way, with room before and after.
 */
import type { StageAction, StageMood, StageTimeline } from './scenePlayer.js';

export const LISTEN = Object.freeze({
  /** a line shorter than this (ms) is over before anybody answers it; a shift of weight waits for a longer one */
  nodLineMs: 1500, shiftLineMs: 3200,
  /** a nod: how deep (rad), how long (ms), and how far past the end of the line it may last: a page that waits for a key stops the clock there */
  nodRad: 0.19, nodMs: 640, nodTwiceMs: 980, nodPastMs: 300,
  /** the weight on the other leg: there, held, back (ms) */
  shiftInMs: 900, shiftHoldMs: 3400, shiftOutMs: 1200,
  /** a start: up, held, settled (ms) */
  startInMs: 170, startHoldMs: 380, startOutMs: 950,
  /** between two of them (ms) */
  restMs: 2600,
  /** the body is left to the scene this long before and after what it asks of it (ms); a clip ends by itself within the last */
  beforeMs: 700, afterMs: 500, clipMs: 5600,
  /** the eyes stay on whoever spoke last through a silence of this length (ms) */
  gazeHoldMs: 1700,
  /** the speaker's mood shows this long after they begin (ms) */
  moodAfterMs: 450,
});

/** What a listening body does at one instant. */
export interface Listening {
  /** the head bowed (rad) */
  nod: number;
  /** the weight, -1 (their right leg) .. 1 (their left) */
  lean: number;
  /** drawn up and back, 0..1 */
  start: number;
}

type Kind = 'nod' | 'nod2' | 'lean' | 'start';
export interface ListenKey { readonly at: number; readonly ms: number; readonly kind: Kind; readonly side: 1 | -1 }

/** What the lines they hear get in turn; a scene enters it somewhere of its own. */
const TURNS: readonly ('nod' | 'nod2' | 'lean' | null)[] = ['nod', 'lean', null, 'nod2', null, 'lean', 'nod', null, null];
/** 0..1 from a line's number. */
const spread = (n: number): number => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/**
 * The reactions of `who`, by time. `hears(i)`: line `i` is said by somebody else, near enough to be looked at.
 */
export function listenKeys(tl: StageTimeline, who: string, hears: (line: number) => boolean): ListenKey[] {
  const busy = ownCues(tl, who);
  const keys: ListenKey[] = [];
  const add = (kind: Kind, at: number, ms: number, side: 1 | -1): boolean => {
    if (at < 0 || busy.some(([a, b]) => at < b && at + ms > a) || keys.some((k) => at < k.at + k.ms + LISTEN.restMs && at + ms + LISTEN.restMs > k.at)) return false;
    keys.push({ at, ms, kind, side });
    return true;
  };
  // what strikes them comes first: the rest keeps clear of it
  const startMs = LISTEN.startInMs + LISTEN.startHoldMs + LISTEN.startOutMs;
  for (const { at, action } of tl.actions) {
    const x = action as StageAction & Record<string, unknown>;
    if (x.a === 'mood' && x['who'] === who && x['mood'] === 'shocked') add('start', at + 60, startMs, 1);
  }
  tl.lines.forEach((l, i) => { if (l.mood === 'shocked' && hears(i)) add('start', l.start + LISTEN.moodAfterMs, startMs, 1); });
  let n = tl.lines.length + Math.round((tl.lines[0]?.end ?? 0) / 100);
  let side: 1 | -1 = n % 2 === 0 ? 1 : -1;
  tl.lines.forEach((l, i) => {
    const ms = l.end - l.start;
    if (!hears(i) || ms < LISTEN.nodLineMs) return;
    const kind = TURNS[n++ % TURNS.length]!;
    if (kind === null) return;
    // nobody nods along with a threat
    if (kind === 'lean' || l.mood === 'stern') {
      if (ms >= LISTEN.shiftLineMs && add('lean', l.start + ms * (0.2 + 0.25 * spread(i)), LISTEN.shiftInMs + LISTEN.shiftHoldMs * (0.8 + 0.5 * spread(i + 31)) + LISTEN.shiftOutMs, side)) side = side === 1 ? -1 : 1;
      return;
    }
    const long = kind === 'nod2' ? LISTEN.nodTwiceMs : LISTEN.nodMs;
    add(kind, l.end + LISTEN.nodPastMs * (0.2 + 0.8 * spread(i + 7)) - long, long, 1);
  });
  return keys.sort((a, b) => a.at - b.at);
}

/** The stretches in which the scene itself moves the body of `who`: [from, to]. */
function ownCues(tl: StageTimeline, who: string): (readonly [number, number])[] {
  const out: [number, number][] = [];
  const { beforeMs, afterMs, clipMs } = LISTEN;
  let clip: { readonly at: number; readonly until: number } | null = null;
  const endClip = (at: number): void => { if (clip !== null) out.push([clip.at - beforeMs, Math.min(clip.until, at)]); clip = null; };
  for (const { at, action } of tl.actions) {
    const x = action as StageAction & Record<string, unknown>;
    if (x['who'] !== who) continue;
    if (x.a === 'clip') { endClip(at + afterMs); if (x['clip'] !== 'idle') clip = { at, until: x['loop'] === true ? Infinity : at + clipMs }; }
    else if (x.a === 'face') out.push([at - beforeMs, at + ((x['ms'] as number | undefined) ?? 350) + afterMs]);
  }
  endClip(Infinity);
  for (const k of tl.paths[who] ?? []) if (k.start > 0 || k.end > k.start) out.push([k.start - beforeMs, k.end + afterMs]);
  // their own words
  for (const l of tl.lines) if (l.who === who && !l.over) out.push([l.start - beforeMs, l.end + afterMs]);
  return out;
}

const smooth = (x: number): number => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
/** Up over `a`, held for the rest, down over `c` (ms). */
const hold = (s: number, ms: number, a: number, c: number): number => smooth(s / a) * smooth((ms - s) / c);
/** Down and up again. */
const dip = (u: number): number => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * smooth(u)) ** 2);

/** What the body does at `t`, into `out`. */
export function listenAt(keys: readonly ListenKey[], t: number, out: Listening): Listening {
  out.nod = out.lean = out.start = 0;
  for (const k of keys) {
    if (k.at > t) break;
    const s = t - k.at;
    if (s >= k.ms) continue;
    if (k.kind === 'nod') out.nod = LISTEN.nodRad * dip(s / k.ms);
    // twice: the second one smaller
    else if (k.kind === 'nod2') out.nod = LISTEN.nodRad * Math.max(dip(s / (k.ms * 0.58)), 0.55 * dip((s - k.ms * 0.46) / (k.ms * 0.54)));
    else if (k.kind === 'lean') out.lean = k.side * hold(s, k.ms, LISTEN.shiftInMs, LISTEN.shiftOutMs);
    else out.start = hold(s, k.ms, LISTEN.startInMs, LISTEN.startOutMs);
  }
  return out;
}

/** The speaker's mood on the face of whoever listens. Worry and shock carry over; a smile or a stern look may be an enemy's, so it does not. */
export function moodHeard(m: StageMood | null): StageMood {
  return m === 'worried' || m === 'sad' ? 'worried' : m === 'shocked' ? 'shocked' : 'neutral';
}

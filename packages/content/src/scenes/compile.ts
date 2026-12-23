/**
 * A scene part as one absolute timeline (ms from the part's start), still in the part's local frame. Pure: the same part and
 * the same line lengths always give the same timeline, so any moment can be frozen, sought and tested.
 */
import type { CamPose, CastMember, SceneAction, SceneActionBody, SceneDef, SceneHold, SceneLine, SceneMood, ScenePart, ShotCam, V3 } from './types';

export const LINE_GAP_MS = 280;
/** Silence before a shot's first line and after its last one. */
export const LINE_LEAD_MS = 250;
export const LINE_TAIL_MS = 350;
export const SHOT_MIN_MS = 600;
export const FADE_MS = 500;
/** Metres per second of a scene's walk and run. */
export const SCENE_WALK_MPS = 1.35;
export const SCENE_RUN_MPS = 3.4;

/** How long an unrecorded line is given: a calm reading pace, never under a second. */
export function estimateLineMs(text: string): number {
  return Math.round(Math.max(1000, 420 + text.length * 62));
}

/** A hall has no roof: at night it would be dark. A part in one is lit as in the morning unless it names an hour. */
export const HALL_TIME = 0.42;

/** The hour a part is filmed at; null = the world's own. */
export const partTime = (p: ScenePart): number | null => p.time ?? (p.anchor.kind === 'hall' ? HALL_TIME : null);

/** The text a scene line speaks (from the beat's own lines where it points at one). */
export function lineText(l: SceneLine, beat: { readonly lines: readonly string[]; readonly after: readonly string[] } | null): string {
  if (l.text !== undefined) return l.text;
  const from = l.beat !== undefined ? beat?.lines[l.beat] : l.after !== undefined ? beat?.after[l.after] : undefined;
  if (from === undefined) throw new Error(`scene line without text (beat ${l.beat ?? '-'}, after ${l.after ?? '-'})`);
  // what stands in parentheses is played (or names who speaks), never said
  return from.replace(/\([A-Z][^)]*\)\s+/g, '').trim();
}

/** The recording a line plays: who says what. Two scenes sharing a line share its take. */
export function voiceKey(speaker: string, text: string): string {
  // two FNV-1a passes of 32 bits with different seeds: 64 bits without BigInt
  const src = `${speaker}\n${text}`;
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  for (let i = 0; i < src.length; i++) {
    const c = src.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x01000193);
  }
  const hex = (n: number): string => (n >>> 0).toString(16).padStart(8, '0');
  return `${speaker.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${(hex(a) + hex(b)).slice(0, 12)}`;
}

/** The name a line is spoken and subtitled under. */
export function lineSpeaker(l: SceneLine, cast: readonly CastMember[]): string {
  if (l.name !== undefined) return l.name;
  const c = cast.find((m) => m.id === l.who);
  return c !== undefined && c.kind === 'person' ? c.name : '';
}

export interface TimedShot { readonly start: number; readonly end: number; readonly cam: ShotCam; readonly open: 'cut' | 'fade' | 'white'; readonly close: 'fade' | 'white' | null; readonly fadeMs: number }
export interface TimedLine {
  readonly start: number;
  readonly end: number;
  readonly shot: number;
  readonly who: string | null;
  readonly speaker: string;
  readonly text: string;
  readonly voice: string;
  readonly mood: SceneMood | null;
  readonly over: boolean;
}
export interface TimedAction { readonly at: number; readonly shot: number; readonly action: SceneActionBody }
export interface TimedHold { readonly at: number; readonly shot: number; readonly hold: SceneHold }

/** One stretch of a cast member's way: standing still when from = to. */
export interface PathKey { readonly start: number; readonly end: number; readonly from: V3; readonly to: V3; readonly run: boolean }

export interface PartTimeline {
  readonly totalMs: number;
  readonly shots: readonly TimedShot[];
  readonly lines: readonly TimedLine[];
  /** by time; those at one instant keep their written order */
  readonly actions: readonly TimedAction[];
  readonly holds: readonly TimedHold[];
  /** every cast member's walks and placings, by time */
  readonly paths: Readonly<Record<string, readonly PathKey[]>>;
}

export interface CompileOptions {
  readonly beat?: { readonly lines: readonly string[]; readonly after: readonly string[] } | null;
  /** a recording's length (ms) by `voiceKey`; undefined = not recorded, the estimate stands in */
  readonly voiceMs?: (key: string) => number | undefined;
}

export function compilePart(part: ScenePart, o: CompileOptions = {}): PartTimeline {
  const shots: TimedShot[] = [];
  const lines: TimedLine[] = [];
  const actions: TimedAction[] = [];
  const holds: TimedHold[] = [];
  let clock = 0;
  part.shots.forEach((s, i) => {
    const start = clock;
    const starts: number[] = [];
    let t = start + (s.lead ?? LINE_LEAD_MS);
    const say = s.say ?? [];
    say.forEach((l, j) => {
      const text = lineText(l, o.beat ?? null);
      const speaker = lineSpeaker(l, part.cast);
      const voice = voiceKey(speaker, text);
      const end = t + (o.voiceMs?.(voice) ?? estimateLineMs(text));
      starts.push(t);
      lines.push({ start: t, end, shot: i, who: l.who, speaker, text, voice, mood: l.mood ?? null, over: l.over === true });
      t = end + (j === say.length - 1 ? LINE_TAIL_MS : (l.gap ?? LINE_GAP_MS));
    });
    const last = say[say.length - 1];
    if (last?.gap !== undefined) t += last.gap;
    const end = Math.max(start + Math.max(SHOT_MIN_MS, s.ms ?? 0), say.length > 0 ? t : 0);
    shots.push({ start, end, cam: s.cam, open: s.open ?? 'cut', close: s.close ?? null, fadeMs: s.fadeMs ?? FADE_MS });
    for (const a of s.do ?? []) actions.push({ at: actionTime(a, start, end, starts), shot: i, action: a });
    if (s.hold !== undefined) holds.push({ at: end, shot: i, hold: s.hold });
    clock = end;
  });
  // a stable sort: what happens at one instant happens in the order it was written
  actions.sort((a, b) => a.at - b.at);
  return { totalMs: clock, shots, lines, actions, holds, paths: pathsOf(part.cast, actions) };
}

function actionTime(a: SceneAction, start: number, end: number, lineStarts: readonly number[]): number {
  const t = a.t ?? 0;
  if (a.fromEnd === true) return Math.min(end, Math.max(start, end - t));
  const base = a.line !== undefined ? (lineStarts[a.line] ?? start) : start;
  return Math.min(end, Math.max(start, base + t));
}

const dist = (a: V3, b: V3): number => Math.hypot(b[0] - a[0], b[2] - a[2]);

function pathsOf(cast: readonly CastMember[], actions: readonly TimedAction[]): Record<string, PathKey[]> {
  const out: Record<string, PathKey[]> = {};
  for (const c of cast) {
    const keys: PathKey[] = [{ start: 0, end: 0, from: c.at, to: c.at, run: false }];
    for (const { at, action } of actions) {
      if (action.a === 'place' && action.who === c.id) keys.push({ start: at, end: at, from: action.at, to: action.at, run: false });
      if (action.a !== 'walk' || action.who !== c.id) continue;
      // a walk that starts while another runs leaves from where the first had come
      const from = pathAt(keys, at).pos;
      const run = action.run === true;
      const ms = action.ms ?? (dist(from, action.to) / (run ? SCENE_RUN_MPS : SCENE_WALK_MPS)) * 1000;
      keys.push({ start: at, end: at + Math.max(1, Math.round(ms)), from, to: action.to, run });
    }
    out[c.id] = keys;
  }
  return out;
}

/** Where a path stands at `t`, and which way it moves (null: standing). */
export function pathAt(keys: readonly PathKey[], t: number): { readonly pos: V3; readonly moving: boolean; readonly run: boolean; readonly key: PathKey } {
  let k = keys[0]!;
  for (const c of keys) { if (c.start <= t) k = c; else break; }
  if (t >= k.end) return { pos: k.to, moving: false, run: false, key: k };
  const f = (t - k.start) / (k.end - k.start);
  const m = (i: 0 | 1 | 2): number => k.from[i] + (k.to[i] - k.from[i]) * f;
  return { pos: [m(0), m(1), m(2)], moving: dist(k.from, k.to) > 0.01, run: k.run, key: k };
}

/** Every pose a shot passes, in order. */
export function camPoses(cam: ShotCam): readonly CamPose[] {
  return cam.to === undefined ? [cam.from] : [cam.from, ...(cam.via ?? []), cam.to];
}

/** A scene's length with the line lengths known so far. */
export function sceneMs(def: SceneDef, o: CompileOptions = {}): number {
  return def.parts.reduce((n, p) => n + compilePart(p, o).totalMs, 0);
}

/** The curtain at `t`: how much of the picture it covers (0..1) and its colour. */
export function curtainAt(tl: PartTimeline, t: number): { readonly k: number; readonly white: boolean } {
  for (const s of tl.shots) {
    if (t < s.start || t > s.end) continue;
    if (s.close !== null && t > s.end - s.fadeMs) return { k: Math.min(1, (t - (s.end - s.fadeMs)) / s.fadeMs), white: s.close === 'white' };
    if (t === s.end) continue;                    // the next shot's first instant, when there is one
    if (s.open !== 'cut' && t < s.start + s.fadeMs) return { k: 1 - (t - s.start) / s.fadeMs, white: s.open === 'white' };
    return { k: 0, white: false };
  }
  return { k: 0, white: false };
}

/** The line being spoken at `t`, or null in a silence. */
export function lineAt(tl: PartTimeline, t: number): TimedLine | null {
  for (const l of tl.lines) if (t >= l.start && t < l.end) return l;
  return null;
}

/** The part for a player who asked for less motion: every shot stands still on its first pose, nothing shakes. */
export function calmPart(part: ScenePart): ScenePart {
  return {
    ...part,
    shots: part.shots.map((s) => ({ ...s, cam: { from: s.cam.from }, ...(s.do !== undefined ? { do: s.do.filter((a) => a.a !== 'shake') } : {}) })),
  };
}

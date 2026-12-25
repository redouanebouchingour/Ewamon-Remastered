/**
 * SPEC §10.7.11: plays one part of a cutscene in the loaded zone. What it draws is a pure function of the caller's clock:
 * the same `t` always gives the same picture, so a scene can be paused, sought both ways, frozen and tested.
 *
 * It knows no story and loads nothing: the client compiles the scene (content `compilePart`, whose timeline this file
 * mirrors structurally), resolves the anchor and hands over the ports below. One-shot cues (an effect, a shake, a sound)
 * fire when the clock passes them and never on a seek; everything that lasts (places, clips, moods, the grey, the light) is
 * worked out again each frame from its keys.
 */
import { Vector3 } from 'three/webgpu';
import { LISTEN, listenAt, listenKeys, moodHeard } from './listening.js';
import type { ListenKey, Listening } from './listening.js';

// ---- the timeline, as content's scenes/compile.ts gives it --------------------------------------------------------

export type SceneV3 = readonly [number, number, number];
export type SceneSpot = SceneV3 | { readonly on: string; readonly at?: 'feet' | 'chest' | 'head'; readonly off?: SceneV3 };
export interface SceneCamPose { readonly pos: SceneSpot; readonly look: SceneSpot; readonly fov?: number; readonly roll?: number }
export interface SceneShotCam { readonly from: SceneCamPose; readonly via?: readonly SceneCamPose[]; readonly to?: SceneCamPose; readonly ease?: 'linear' | 'in' | 'out' | 'inOut'; readonly sway?: number }
export type StageMood = 'neutral' | 'glad' | 'worried' | 'stern' | 'shocked' | 'sad';

/** Any action of the timeline; the ones the stage plays are read by `a`, the rest go to `onCue`. */
export interface StageAction { readonly a: string }
export interface StageTimeline {
  readonly totalMs: number;
  readonly shots: readonly { readonly start: number; readonly end: number; readonly cam: SceneShotCam }[];
  readonly lines: readonly { readonly start: number; readonly end: number; readonly who: string | null; readonly mood: StageMood | null; readonly over: boolean }[];
  readonly actions: readonly { readonly at: number; readonly action: StageAction }[];
  readonly paths: Readonly<Record<string, readonly { readonly start: number; readonly end: number; readonly from: SceneV3; readonly to: SceneV3; readonly run: boolean }[]>>;
}

/** One member of the cast. `heightM` places `chest` and `head`. */
export interface StageCast {
  readonly id: string;
  readonly kind: 'person' | 'creature' | 'prop';
  readonly heightM: number;
  readonly at: SceneV3;
  readonly yaw: number;
  readonly hidden: boolean;
  /** the player's own trainer: where the scene gives them nothing to do they listen (`listening.ts`) */
  readonly listens?: boolean;
}

export interface StagePart {
  readonly timeline: StageTimeline;
  readonly cast: readonly StageCast[];
  /** where the part's frame stands in the zone; `yaw` = atan2(dx, dz) of its forward */
  readonly frame: { readonly x: number; readonly z: number; readonly yaw: number };
  /** the light and weather it opens with; null = the world's own */
  readonly time: number | null;
  readonly weather: string | null;
  readonly harvest: 0 | 1 | 2 | null;
}

// ---- what it drives -----------------------------------------------------------------------------------------------

export interface SceneCastPort {
  /** Feet at (x, y, z), heading `yaw`. */
  place(id: string, x: number, y: number, z: number, yaw: number, moving: boolean, running: boolean): void;
  /** 1 = there, 0 = gone; between = dissolving (a body that cannot dissolve switches at one half). */
  show(id: string, k: number): void;
  /** Clip `name` at `s` seconds (null: its own idle and walk). */
  clip(id: string, name: string | null, s: number, loop: boolean): void;
  /** Part `part` of a set piece turned to `rad` about its `axis`. */
  turn(id: string, part: string, axis: 'x' | 'y' | 'z', rad: number): void;
  look(id: string, at: Vector3 | null): void;
  mood(id: string, mood: StageMood): void;
  /** How far the mouth is open, 0..1. */
  talk(id: string, open: number): void;
  /** The small things a listener does on top of standing there; null = the scene has the body. */
  listen?(id: string, l: Listening | null): void;
}

export interface SceneEnvPort {
  time(t01: number): void;
  weather(w: string): void;
  /** The look `level` inside `radius` m of (x, z), `under` outside it (Infinity: everywhere). */
  grey(level: 0 | 1 | 2, under: 0 | 1 | 2, x: number, z: number, radius: number): void;
  grade(exposure: number, vignette: number): void;
}

/** The staged shot of the camera rig (camera/rig.ts `CineShot`). */
export interface SceneCamPort { readonly pos: Vector3; readonly look: Vector3; readonly focus: Vector3; fov: number; roll: number; k: number; free: boolean }

export interface ScenePorts {
  readonly camera: SceneCamPort;
  readonly cast: SceneCastPort;
  readonly env: SceneEnvPort;
  ground(x: number, z: number): number;
  fx(kind: string, at: Vector3, color: string | null, scale: number): void;
  shake(amount: number, ms: number): void;
  /** How loud the line being spoken is now, 0..1 (null: no recording, the mouth moves by itself). */
  voice(): number | null;
}

// ---- numbers -----------------------------------------------------------------------------------------------------

export const SCENE = Object.freeze({
  fov: 30,
  /** the lens never comes nearer the ground than this (m) */
  clearanceM: 0.3,
  /** a chest and a face, as shares of a body's height */
  chest: 0.56, head: 0.77,
  turnMs: 350, walkTurnMs: 220,
  /** a step of the clock longer than this is a seek: no one-shot fires in it */
  seekMs: 700,
  /** listeners turn to whoever speaks within this (m) */
  gazeM: 9,
  /** how fast the grey travels past the field's far side, so the wave always clears it (m) */
  greyReachM: 150,
});

const smooth = (x: number): number => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const EASE: Readonly<Record<'linear' | 'in' | 'out' | 'inOut', (x: number) => number>> = {
  linear: (x) => x, in: (x) => x * x, out: (x) => 1 - (1 - x) * (1 - x), inOut: smooth,
};
/** Catmull-Rom through p1..p2 at u, component-wise. */
const spline = (p0: number, p1: number, p2: number, p3: number, u: number): number =>
  0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);

interface YawKey { readonly at: number; readonly ms: number; readonly yaw: number }
interface Tween { readonly at: number; readonly ms: number; readonly from: number; readonly to: number }
interface Member {
  readonly c: StageCast;
  readonly yaws: YawKey[];
  readonly shows: Tween[];
  readonly clips: { readonly at: number; readonly name: string; readonly loop: boolean }[];
  readonly looks: { readonly at: number; readonly spot: SceneSpot | null }[];
  readonly moods: { readonly at: number; readonly mood: StageMood }[];
  readonly turns: Map<string, { readonly part: string; readonly axis: 'x' | 'y' | 'z'; readonly keys: Tween[] }>;
  readonly feet: Vector3;
  /** a listener's own reactions, and the lines they hear (by number) */
  reacts: readonly ListenKey[];
  heard: readonly number[];
}
interface GreyKey { readonly at: number; readonly ms: number; readonly to: 0 | 1 | 2; readonly under: 0 | 1 | 2; readonly x: number; readonly z: number }

const last = <T extends { readonly at: number }>(keys: readonly T[], t: number): T | null => {
  let hit: T | null = null;
  for (const k of keys) { if (k.at <= t) hit = k; else break; }
  return hit;
};
const tweenAt = (keys: readonly Tween[], t: number, base: number): number => {
  const k = last(keys, t);
  return k === null ? base : k.from + (k.to - k.from) * (k.ms <= 0 ? 1 : smooth((t - k.at) / k.ms));
};
/** Adds a tween that starts wherever the ones before it have come. */
const pushTween = (keys: Tween[], at: number, ms: number, to: number, base: number): void => {
  keys.push({ at, ms, from: tweenAt(keys, at, base), to });
};

const _a = new Vector3();
const _b = new Vector3();
const _listen: Listening = { nod: 0, lean: 0, start: 0 };

export class ScenePlayer {
  /** what the stage does not play itself: sounds, titles, the story's release; `skipped` = passed by a seek */
  onCue: ((action: StageAction, skipped: boolean) => void) | null = null;
  private part: StagePart | null = null;
  private members = new Map<string, Member>();
  private times: Tween[] = [];
  private exposures: Tween[] = [];
  private vignettes: Tween[] = [];
  private greys: GreyKey[] = [];
  private weathers: { readonly at: number; readonly w: string }[] = [];
  private weatherNow: string | null = null;
  private prev = -1;

  constructor(private readonly p: ScenePorts) {}

  get playing(): boolean { return this.part !== null; }

  /** Readies a part (its cast already stands behind `ports.cast`). The first `update` draws it. */
  load(part: StagePart): void {
    this.part = part;
    this.prev = -1;
    this.weatherNow = null;
    this.members = new Map(part.cast.map((c) => [c.id, { c, yaws: [], shows: [], clips: [], looks: [], moods: [], turns: new Map(), feet: new Vector3(), reacts: [], heard: [] }]));
    this.times = []; this.exposures = []; this.vignettes = []; this.greys = []; this.weathers = [];
    if (part.weather !== null) this.weathers.push({ at: 0, w: part.weather });
    const tl = part.timeline;
    // walks turn their walker the way they go; read together with the written turns, by time
    const turns: { readonly at: number; readonly who: string; readonly ms: number; readonly yaw: () => number | null }[] = [];
    for (const [who, keys] of Object.entries(tl.paths)) {
      for (const k of keys) {
        const dx = k.to[0] - k.from[0]; const dz = k.to[2] - k.from[2];
        if (Math.hypot(dx, dz) > 0.05) turns.push({ at: k.start, who, ms: SCENE.walkTurnMs, yaw: () => Math.atan2(-dx, dz) });
      }
    }
    for (const { at, action } of tl.actions) {
      const x = action as StageAction & Record<string, unknown>;
      const m = this.members.get(x['who'] as string);
      switch (x.a) {
        case 'face': turns.push({ at, who: x['who'] as string, ms: (x['ms'] as number | undefined) ?? SCENE.turnMs, yaw: () => this.yawToward(x['who'] as string, x['toward'] as SceneSpot | number, at) }); break;
        case 'place': if (x['yaw'] !== undefined) turns.push({ at, who: x['who'] as string, ms: 0, yaw: () => x['yaw'] as number }); break;
        case 'show': if (m !== undefined) pushTween(m.shows, at, (x['ms'] as number | undefined) ?? 0, x['on'] === true ? 1 : 0, m.c.hidden ? 0 : 1); break;
        case 'clip': m?.clips.push({ at, name: x['clip'] as string, loop: x['loop'] === true }); break;
        case 'look': m?.looks.push({ at, spot: x['at'] as SceneSpot | null }); break;
        case 'turn': {
          const key = `${x['part'] as string}.${x['axis'] as string}`;
          let k = m?.turns.get(key);
          if (m === undefined) break;
          if (k === undefined) { k = { part: x['part'] as string, axis: x['axis'] as 'x' | 'y' | 'z', keys: [] }; m.turns.set(key, k); }
          pushTween(k.keys, at, (x['ms'] as number | undefined) ?? 0, x['to'] as number, 0);
          break;
        }
        case 'mood': m?.moods.push({ at, mood: x['mood'] as StageMood }); break;
        case 'env':
          if (x['time'] !== undefined) pushTween(this.times, at, (x['ms'] as number | undefined) ?? 0, x['time'] as number, part.time ?? (x['time'] as number));
          if (x['weather'] !== undefined) this.weathers.push({ at, w: x['weather'] as string });
          break;
        case 'grade':
          if (x['exposure'] !== undefined) pushTween(this.exposures, at, (x['ms'] as number | undefined) ?? 0, x['exposure'] as number, 1);
          if (x['vignette'] !== undefined) pushTween(this.vignettes, at, (x['ms'] as number | undefined) ?? 0, x['vignette'] as number, 0);
          break;
        case 'grey': {
          this.spot(x['at'] as SceneSpot, at, _a);
          const under = this.greys[this.greys.length - 1]?.to ?? part.harvest ?? 0;
          this.greys.push({ at, ms: Math.max(1, x['ms'] as number), to: x['to'] as 0 | 1 | 2, under, x: _a.x, z: _a.z });
          break;
        }
        default: break;
      }
    }
    turns.sort((a, b) => a.at - b.at);
    for (const k of turns) {
      const yaw = k.yaw();
      if (yaw !== null) this.members.get(k.who)?.yaws.push({ at: k.at, ms: k.ms, yaw });
    }
    for (const l of tl.lines) if (l.mood !== null && l.who !== null) this.members.get(l.who)?.moods.push({ at: l.start, mood: l.mood });
    for (const m of this.members.values()) m.moods.sort((a, b) => a.at - b.at);
    for (const [id, m] of this.members) {
      if (m.c.listens !== true) continue;
      const hears = tl.lines.map((l) => {
        const s = l.over || l.who === null || l.who === id ? undefined : this.members.get(l.who);
        if (s === undefined) return false;
        this.toWorld(this.localAt(l.who!, s, l.start), _a); this.toWorld(this.localAt(id, m, l.start), _b);
        return _a.distanceTo(_b) <= SCENE.gazeM;
      });
      m.heard = hears.flatMap((h, i) => (h ? [i] : []));
      m.reacts = listenKeys(tl, id, (i) => hears[i] === true);
    }
  }

  /** Draws the part at `t` ms. Call before the camera rig's own update, so a cut never shows a wrong frame. */
  update(t: number): void {
    const part = this.part;
    if (part === null) return;
    const now = Math.min(part.timeline.totalMs, Math.max(0, t));
    this.poseCast(now);
    this.poseEnv(now);
    this.poseCamera(now);
    this.fire(now);
    this.prev = now;
  }

  /** Lets go of the part. The caller gives back what it lent (cast, light, camera weight). */
  stop(): void {
    this.part = null;
    this.members.clear();
    const c = this.p.camera;
    c.k = 0; c.roll = 0; c.free = false;
  }

  /** World position of a spot at `t` (also for the client's sounds). */
  spot(s: SceneSpot, t: number, out: Vector3): Vector3 {
    if (isFixed(s)) return this.toWorld(s, out);
    const m = this.members.get(s.on);
    if (m === undefined) return this.toWorld([0, 0, 0], out);
    this.toWorld(this.localAt(s.on, m, t), out);
    out.y += m.c.heightM * (s.at === 'head' ? SCENE.head : s.at === 'chest' ? SCENE.chest : 0);
    if (s.off !== undefined) {
      const f = this.part!.frame;
      out.x += -Math.cos(f.yaw) * s.off[0] + Math.sin(f.yaw) * s.off[2];
      out.z += Math.sin(f.yaw) * s.off[0] + Math.cos(f.yaw) * s.off[2];
      out.y += s.off[1];
    }
    return out;
  }

  /** The heading (local) of a member at `t`. */
  yawAt(id: string, t: number): number {
    const m = this.members.get(id);
    if (m === undefined) return 0;
    let yaw = m.c.yaw;
    for (let i = 0; i < m.yaws.length; i++) {
      const k = m.yaws[i]!;
      if (k.at > t) break;
      // a turn cut off by the next one goes on from where it had come
      const until = Math.min(t, m.yaws[i + 1]?.at ?? t);
      yaw = wrap(yaw + wrap(k.yaw - yaw) * (k.ms <= 0 ? 1 : smooth((until - k.at) / k.ms)));
    }
    return yaw;
  }

  private toWorld(v: SceneV3, out: Vector3): Vector3 {
    const f = this.part!.frame;
    const s = Math.sin(f.yaw); const c = Math.cos(f.yaw);
    const x = f.x - c * v[0] + s * v[2];
    const z = f.z + s * v[0] + c * v[2];
    const g = this.p.ground(x, z);
    return out.set(x, (Number.isFinite(g) ? g : 0) + v[1], z);
  }

  private localAt(id: string, m: Member, t: number): SceneV3 {
    const keys = this.part!.timeline.paths[id];
    if (keys === undefined || keys.length === 0) return m.c.at;
    let k = keys[0]!;
    for (const q of keys) { if (q.start <= t) k = q; else break; }
    if (t >= k.end) return k.to;
    const u = (t - k.start) / (k.end - k.start);
    return [k.from[0] + (k.to[0] - k.from[0]) * u, k.from[1] + (k.to[1] - k.from[1]) * u, k.from[2] + (k.to[2] - k.from[2]) * u];
  }

  private yawToward(who: string, toward: SceneSpot | number, t: number): number | null {
    if (typeof toward === 'number') return toward;
    const m = this.members.get(who);
    if (m === undefined) return null;
    this.toWorld(this.localAt(who, m, t), _a);
    this.spot(toward, t, _b);
    if (Math.hypot(_b.x - _a.x, _b.z - _a.z) < 1e-3) return null;
    return wrap(Math.atan2(_b.x - _a.x, _b.z - _a.z) - this.part!.frame.yaw);
  }

  private poseCast(t: number): void {
    const part = this.part!;
    const tl = part.timeline;
    let line: StageTimeline['lines'][number] | null = null;
    let lineNo = 0;
    for (let i = 0; i < tl.lines.length; i++) if (t >= tl.lines[i]!.start && t < tl.lines[i]!.end) { line = tl.lines[i]!; lineNo = i; break; }
    const speaker = line === null || line.over ? null : line.who;
    for (const [id, m] of this.members) {
      this.toWorld(this.localAt(id, m, t), m.feet);
      let moving = false; let run = false;
      for (const k of tl.paths[id] ?? []) {
        if (k.start > t) break;
        moving = t < k.end && Math.hypot(k.to[0] - k.from[0], k.to[2] - k.from[2]) > 0.01;
        run = k.run;
      }
      this.p.cast.place(id, m.feet.x, m.feet.y, m.feet.z, part.frame.yaw + this.yawAt(id, t), moving, moving && run);
      this.p.cast.show(id, tweenAt(m.shows, t, m.c.hidden ? 0 : 1));
      for (const k of m.turns.values()) this.p.cast.turn(id, k.part, k.axis, tweenAt(k.keys, t, 0));
      const c = last(m.clips, t);
      const talks = m.c.kind === 'person' && id === speaker;
      // a clip once started runs over the talk; a speaker without one gestures
      if (c !== null && c.name !== 'idle' && !(moving && c.at < t && !c.loop)) this.p.cast.clip(id, c.name, (t - c.at) / 1000, c.loop);
      else if (talks && !moving) this.p.cast.clip(id, lineNo % 2 === 0 ? 'talk_a' : 'talk_b', (t - line!.start) / 1000, true);
      else this.p.cast.clip(id, null, t / 1000, true);
      if (m.c.kind !== 'person') continue;
      if (m.c.listens === true) this.p.cast.listen?.(id, moving || talks ? null : listenAt(m.reacts, t, _listen));
      this.p.cast.mood(id, last(m.moods, t)?.mood ?? (m.c.listens === true ? this.moodOf(m, t) : 'neutral'));
      this.p.cast.talk(id, talks ? (this.p.voice() ?? mouthAt(t - line!.start)) : 0);
    }
    for (const [id, m] of this.members) {
      if (m.c.kind === 'prop') continue;
      const l = last(m.looks, t);
      // a listener whose look the scene lets go of listens again
      if (l !== null && !(l.spot === null && m.c.listens === true)) { this.p.cast.look(id, l.spot === null ? null : this.spot(l.spot, t, _a)); continue; }
      const heard = speaker === null && m.c.listens === true ? this.lineHeard(m, t, 0) : null;
      const to = heard !== null && t < heard.end + LISTEN.gazeHoldMs ? heard.who : speaker;
      const s = to !== null && to !== id ? this.members.get(to) : undefined;
      if (s === undefined || s.feet.distanceTo(m.feet) > SCENE.gazeM) { this.p.cast.look(id, null); continue; }
      _a.copy(s.feet); _a.y += s.c.heightM * SCENE.head;
      this.p.cast.look(id, _a);
    }
  }

  /** The last line a listener has heard at least `ms` of. */
  private lineHeard(m: Member, t: number, ms: number): StageTimeline['lines'][number] | null {
    let hit: StageTimeline['lines'][number] | null = null;
    for (const i of m.heard) { const l = this.part!.timeline.lines[i]!; if (l.start + ms <= t) hit = l; else break; }
    return hit;
  }

  /** What a listener's face says before the scene has given it a mood. */
  private moodOf(m: Member, t: number): StageMood {
    const l = this.lineHeard(m, t, LISTEN.moodAfterMs);
    return l === null ? 'neutral' : moodHeard(last(this.members.get(l.who!)?.moods ?? [], l.start)?.mood ?? null);
  }

  private poseEnv(t: number): void {
    const part = this.part!;
    if (this.times.length > 0 || part.time !== null) this.p.env.time((((tweenAt(this.times, t, part.time ?? 0)) % 1) + 1) % 1);
    let w: string | null = null;
    for (const k of this.weathers) if (k.at <= t) w = k.w;
    if (w !== null && w !== this.weatherNow) { this.weatherNow = w; this.p.env.weather(w); }
    this.p.env.grade(tweenAt(this.exposures, t, 1), tweenAt(this.vignettes, t, 0));
    const g = last(this.greys, t);
    if (g === null) { if (part.harvest !== null || this.greys.length > 0) this.p.env.grey(part.harvest ?? this.greys[0]!.under, part.harvest ?? this.greys[0]!.under, 0, 0, Infinity); return; }
    const u = (t - g.at) / g.ms;
    // it creeps out, then runs: slow where the eye is on it, and past the field's edge by the end
    this.p.env.grey(g.to, g.under, g.x, g.z, u >= 1 ? Infinity : SCENE.greyReachM * u * u);
  }

  private poseCamera(t: number): void {
    const tl = this.part!.timeline;
    let s = tl.shots[0];
    if (s === undefined) return;
    for (const q of tl.shots) { if (q.start <= t) s = q; else break; }
    const c = this.p.camera;
    const cam = s.cam;
    const poses: readonly SceneCamPose[] = cam.to === undefined ? [cam.from] : [cam.from, ...(cam.via ?? []), cam.to];
    const u = poses.length < 2 ? 0 : EASE[cam.ease ?? 'inOut'](Math.min(1, (t - s.start) / Math.max(1, s.end - s.start))) * (poses.length - 1);
    const i = Math.min(Math.max(0, poses.length - 2), Math.floor(u));
    const f = u - i;
    const at = (n: number): SceneCamPose => poses[Math.min(poses.length - 1, Math.max(0, n))]!;
    this.through(at(i - 1).pos, at(i).pos, at(i + 1).pos, at(i + 2).pos, f, t, c.pos);
    this.through(at(i - 1).look, at(i).look, at(i + 1).look, at(i + 2).look, f, t, c.look);
    const fov = (p: SceneCamPose): number => p.fov ?? SCENE.fov;
    const roll = (p: SceneCamPose): number => ((p.roll ?? 0) * Math.PI) / 180;
    c.fov = fov(at(i)) + (fov(at(i + 1)) - fov(at(i))) * f;
    c.roll = roll(at(i)) + (roll(at(i + 1)) - roll(at(i))) * f;
    if (cam.sway !== undefined && cam.sway > 0) {
      c.pos.x += cam.sway * Math.sin(t * 0.0011 + 0.4); c.pos.y += cam.sway * 0.6 * Math.sin(t * 0.0017 + 1.9); c.pos.z += cam.sway * Math.sin(t * 0.0013 + 3.1);
    }
    const g = this.p.ground(c.pos.x, c.pos.z);
    if (Number.isFinite(g) && c.pos.y < g + SCENE.clearanceM) c.pos.y = g + SCENE.clearanceM;
    // the shadows, the grass and the rain stay with the cast, however far the lens looks
    this.focusOf(c);
    c.k = 1;
    c.free = true;
  }

  private through(p0: SceneSpot, p1: SceneSpot, p2: SceneSpot, p3: SceneSpot, f: number, t: number, out: Vector3): void {
    this.spot(p1, t, out);
    if (f <= 0) return;
    const x1 = out.x; const y1 = out.y; const z1 = out.z;
    this.spot(p0, t, _a); const x0 = _a.x; const y0 = _a.y; const z0 = _a.z;
    this.spot(p2, t, _a); const x2 = _a.x; const y2 = _a.y; const z2 = _a.z;
    this.spot(p3, t, _a);
    out.set(spline(x0, x1, x2, _a.x, f), spline(y0, y1, y2, _a.y, f), spline(z0, z1, z2, _a.z, f));
  }

  /** The cast member nearest the middle of the picture within 40 m, else a point 12 m into it. */
  private focusOf(c: SceneCamPort): void {
    _b.subVectors(c.look, c.pos);
    const len = _b.length();
    if (len > 1e-6) _b.multiplyScalar(1 / len);
    let best = 0.8;
    c.focus.copy(c.pos).addScaledVector(_b, Math.min(12, Math.max(1, len)));
    for (const m of this.members.values()) {
      _a.subVectors(m.feet, c.pos);
      _a.y += m.c.heightM * SCENE.chest;
      const d = _a.length();
      if (d < 0.2 || d > 40) continue;
      const cos = _a.dot(_b) / d;
      if (cos > best) { best = cos; c.focus.copy(m.feet); c.focus.y += m.c.heightM * SCENE.chest; }
    }
  }

  private fire(t: number): void {
    const back = t < this.prev;
    if (back) return;
    const seek = this.prev >= 0 && t - this.prev > SCENE.seekMs;
    for (const { at, action } of this.part!.timeline.actions) {
      if (at > t) break;
      if (at <= this.prev) continue;
      const x = action as StageAction & Record<string, unknown>;
      if (x.a === 'fx') { if (!seek) this.p.fx(x['fx'] as string, this.spot(x['at'] as SceneSpot, at, _a), (x['color'] as string | undefined) ?? null, (x['scale'] as number | undefined) ?? 1); }
      else if (x.a === 'shake') { if (!seek) this.p.shake(x['amount'] as number, x['ms'] as number); }
      else if (!PLAYED.has(x.a)) this.onCue?.(action, seek);
      if (this.part === null) return;               // a cue ended the scene
    }
  }
}

/** The actions `update` works out from their keys. */
const PLAYED: ReadonlySet<string> = new Set(['walk', 'place', 'face', 'turn', 'look', 'clip', 'mood', 'show', 'grey', 'env', 'grade']);

function isFixed(s: SceneSpot): s is SceneV3 { return Array.isArray(s); }

/** A mouth without a recording: syllables of uneven strength, shut between words. */
export function mouthAt(ms: number): number {
  const s = Math.sin(ms * 0.021) * 0.6 + Math.sin(ms * 0.0133 + 1.7) * 0.4;
  return Math.max(0, s) * (Math.sin(ms * 0.0031) > -0.75 ? 1 : 0);
}

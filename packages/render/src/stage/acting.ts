/**
 * SPEC §10.7.11: people who act in a cutscene. The clips are shared: one file for the whole cast (`public/people/acting.json`, written by
 * `tools/creature-models/src/acting.mjs`), laid over how each person stands by themselves.
 *
 * What a clip holds is free of anybody's build: turns of the hips, chest, neck and head on top of the person's own, arms as directions (corrected for how
 * this body's arms hang at rest), the hips' and the feet's travel in leg lengths. The legs are solved here with this body's own bones, so the
 * feet stay on the ground on a child and on a giant alike, and what hangs from them (a coat's tails, a cape) gives way to a raised thigh and to the floor.
 *
 * `SceneActor` is what one actor carries while it is in a scene. Every frame it takes off what it put on (the mixer skips values
 * that did not change), lets the mixer pose the body, and lays clip, look and face on top. A clip's pose at `s` depends on `s` alone, however the
 * clock got there. No allocation per frame; an actor outside a scene has none of this.
 */
import { LoopOnce, LoopRepeat, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { AnimationAction, AnimationMixer, Material, Object3D, SkinnedMesh } from 'three/webgpu';
import { tiltBone } from './boneAim.js';
import { Blinker, FACE_SIZE, FaceRig, MOODS, faceHead } from './face.js';
import type { ShapeTemplate } from './looks.js';
import type { Listening } from './listening.js';
import type { StageMood } from './scenePlayer.js';

export const ACTING = Object.freeze({
  /** A clip eases in and out over this (s); one that was cut off while low on the ground takes longer to get up. */
  fadeS: 0.2, riseS: 0.45,
  /** The head turns to a look within these (rad), shared by chest, neck and head, and settles in about 3 / `rate` s. */
  yaw: (65 * Math.PI) / 180, pitch: (30 * Math.PI) / 180, chest: 0.14, neck: 0.3, rate: 8.5,
  /** Moods ease at this rate, the mouth follows the voice at this one (1/s). */
  moodRate: 9, mouthRate: 32,
  /** What hangs stays this far over the floor (m of the 1 m tall body). */
  floor: 0.012,
  /** A listener (`listening.ts`) follows what is asked at this rate (1/s), so a line cut short leaves no jump. */
  listenRate: 22,
  /** The weight on one leg: the hips go over (leg lengths), sink and tip (rad), the chest straightens most of it. */
  lean: { side: 0.13, sink: 0.012, tip: 0.05, turn: 0.05, back: 0.75 },
  /** A start: hips and chest back (rad), a touch taller. */
  start: { hips: 0.035, chest: 0.09, rise: 0.012, back: 0.05 },
});

// ---- the shared clips ---------------------------------------------------------------------------------------------------

/** Where a frame's numbers go: twelve turns, three travels, two arm shares. */
const TURNS = ['hips', 'chest', 'neck', 'head', 'arml', 'forel', 'handl', 'armr', 'forer', 'handr', 'footl', 'footr'] as const;
const MOVES = ['hips', 'footl', 'footr'] as const;
const T = Object.freeze({ hips: 0, chest: 1, neck: 2, head: 3, arml: 4, armr: 7, footl: 10, footr: 11 });
const P0 = TURNS.length * 4; const K0 = P0 + MOVES.length * 3; const FRAME = K0 + 2;

export interface ActingClip {
  readonly seconds: number;
  readonly loop: readonly [number, number];
  /** both hands are needed: a tool in the hand is put away */
  readonly away: boolean;
  /** how much of a look the clip leaves to the head */
  readonly gaze: number;
  /** it goes down to the ground */
  readonly low: boolean;
  readonly frames: number;
  /** `frames` × `FRAME` numbers */
  readonly data: Float32Array;
}
export interface ActingSet {
  readonly clips: ReadonlyMap<string, ActingClip>;
  /** How the reference body's left arm hangs (upper arm, forearm). */
  readonly up: Vector3;
  readonly fore: Vector3;
}

/** Reads `acting.json`; null when it is not one. A clip that does not add up is left out. */
export function parseActing(json: unknown): ActingSet | null {
  const j = json as { version?: unknown; rest?: { up?: unknown; fore?: unknown }; clips?: Record<string, unknown> } | null;
  const vec = (v: unknown): Vector3 | null => (Array.isArray(v) && v.length === 3 && v.every((x) => Number.isFinite(x)) ? new Vector3(v[0] as number, v[1] as number, v[2] as number).normalize() : null);
  const up = vec(j?.rest?.up); const fore = vec(j?.rest?.fore);
  if (j === null || typeof j !== 'object' || j.version !== 1 || up === null || fore === null || typeof j.clips !== 'object' || j.clips === null) return null;
  const clips = new Map<string, ActingClip>();
  for (const [id, v] of Object.entries(j.clips)) {
    const c = v as { seconds?: number; frames?: number; loop?: number[]; props?: string; gaze?: number; ch?: string[]; data?: string };
    if (!(c.seconds! > 0) || !(c.frames! > 1) || !Array.isArray(c.loop) || !Array.isArray(c.ch) || typeof c.data !== 'string') continue;
    const at = c.ch.map(channel); const frames = c.frames!;
    if (at.some((x) => x === null)) continue;
    const bin = atob(c.data); const width = at.reduce((s, x) => s + x!.n, 0);
    if (bin.length !== frames * width * 2) continue;
    const data = new Float32Array(frames * FRAME); let q = 0; let low = 0;
    for (let f = 0; f < frames; f++) {
      const o = f * FRAME;
      for (let i = 0; i < TURNS.length; i++) data[o + i * 4 + 3] = 1;
      for (const x of at) {
        let s = 1;
        for (let i = 0; i < x!.n; i++, q += 2) { const raw = ((bin.charCodeAt(q) | (bin.charCodeAt(q + 1) << 8)) << 16) >> 16; const n = (raw / 32767) * x!.k; data[o + x!.at + i] = n; s -= n * n; }
        if (x!.turn) data[o + x!.at + 3] = Math.sqrt(Math.max(0, s));
      }
      low = Math.max(low, -data[o + P0 + 1]!);
    }
    clips.set(id, { seconds: c.seconds!, frames, loop: [c.loop[0]!, c.loop[1]!], away: c.props === 'away', gaze: c.gaze ?? 1, low: low > 0.3, data });
  }
  return { clips, up, fore };
}
function channel(name: string): { readonly at: number; readonly n: number; readonly k: number; readonly turn: boolean } | null {
  const [kind, joint] = name.split(':') as [string, string];
  const i = (kind === 'q' ? TURNS as readonly string[] : kind === 'p' ? MOVES as readonly string[] : ['l', 'r']).indexOf(joint);
  if (i < 0) return null;
  return kind === 'q' ? { at: i * 4, n: 3, k: 1, turn: true } : kind === 'p' ? { at: P0 + i * 3, n: 3, k: 2, turn: false } : kind === 'k' ? { at: K0 + i, n: 1, k: 1, turn: false } : null;
}

/** Clip `c` at `t` seconds into `out`, smooth through the frames. `mirror` swaps left and right. */
function sample(c: ActingClip, t: number, mirror: boolean, out: Float32Array): void {
  const u = Math.min(c.frames - 1, Math.max(0, (t / c.seconds) * (c.frames - 1)));
  const i = Math.min(c.frames - 2, Math.floor(u)); const f = u - i; const f2 = f * f; const f3 = f2 * f;
  const w0 = (-f3 + 2 * f2 - f) / 2; const w1 = (3 * f3 - 5 * f2 + 2) / 2; const w2 = (-3 * f3 + 4 * f2 + f) / 2; const w3 = (f3 - f2) / 2;
  const a = Math.max(0, i - 1) * FRAME; const b = i * FRAME; const d = b + FRAME; const e = Math.min(c.frames - 1, i + 2) * FRAME; const D = c.data;
  for (let q = 0; q < FRAME; q++) out[q] = D[a + q]! * w0 + D[b + q]! * w1 + D[d + q]! * w2 + D[e + q]! * w3;
  for (let q = 0; q < P0; q += 4) { const n = 1 / Math.hypot(out[q]!, out[q + 1]!, out[q + 2]!, out[q + 3]!); for (let k = 0; k < 4; k++) out[q + k]! *= n; }
  if (!mirror) return;
  for (let q = 0; q < P0; q += 4) { out[q + 1]! *= -1; out[q + 2]! *= -1; }
  for (let q = P0; q < K0; q += 3) out[q]! *= -1;
  for (let q = 0; q < 12; q++) swap(out, T.arml * 4 + q, T.armr * 4 + q);
  for (let q = 0; q < 4; q++) swap(out, T.footl * 4 + q, T.footr * 4 + q);
  for (let q = 0; q < 3; q++) swap(out, P0 + 3 + q, P0 + 6 + q);
  swap(out, K0, K0 + 1);
}
function swap(a: Float32Array, i: number, j: number): void { const x = a[i]!; a[i] = a[j]!; a[j] = x; }

// ---- one body ------------------------------------------------------------------------------------------------------------

/** What of an actor's body a scene needs (stage/actors.ts `Instance`). */
export interface ActingBody {
  readonly root: Object3D;
  readonly bones: ReadonlyMap<string, Object3D>;
  readonly bodies: readonly SkinnedMesh[];
  readonly props: readonly Object3D[];
  readonly mixer: AnimationMixer;
}

interface Leg { readonly upper: Object3D; readonly lower: Object3D; readonly foot: Object3D; readonly l1: number; readonly l2: number; readonly restUpper: Quaternion; readonly restLower: Quaternion }
interface Arm { readonly upper: Object3D; readonly lower: Object3D; readonly hand: Object3D; readonly cu: Quaternion; readonly cuInv: Quaternion; readonly cf: Quaternion; readonly cfInv: Quaternion }
interface Hang { readonly joint: Object3D; readonly tip: Vector3; readonly len: number; readonly out: Vector3; /** which thighs lift it: left and right share, 0 for what hangs behind or beside */ readonly thighL: number; readonly thighR: number; /** as far as they lift it (rad) */ readonly most: number; /** soft: how much of the trunk's lean it does not share, falling straight down */ readonly fall: number; /** it reaches low enough for the floor */ readonly low: boolean }

const FORWARD = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);

/** The turn that lays `along` on y's place and `front` as near as can be on z's. */
function frame(along: Vector3, front: Vector3, out: Quaternion): Quaternion {
  _y.copy(along).normalize(); _z.copy(front).addScaledVector(_y, -front.dot(_y)).normalize(); _x.crossVectors(_y, _z);
  return out.setFromRotationMatrix(_basis.makeBasis(_x, _y, _z));
}
const _x = new Vector3(); const _y = new Vector3(); const _z = new Vector3(); const _basis = new Matrix4();

/** A body measured for acting: once per body, kept with it. */
export class ActingRig {
  readonly face: FaceRig;
  readonly hips: Object3D | null;
  readonly chest: Object3D | null;
  readonly neck: Object3D | null;
  readonly head: Object3D | null;
  /** the middle of the hips in the root joint's frame, and the length of a leg (m of the 1 m tall body) */
  readonly middle = new Vector3();
  readonly leg: number = 0.4;
  readonly legs: readonly Leg[];
  arms: readonly Arm[] = [];
  readonly hangs: readonly Hang[];
  /** the hand that holds a tool: 1 left, -1 right, 0 none */
  readonly tool: number;
  /** the eyes over the head joint, in its frame */
  readonly eyes = new Vector3();
  /** the joints a scene touches, and how the clips left them */
  readonly touched: readonly Object3D[];
  readonly q: readonly Quaternion[];
  readonly p: readonly Vector3[];
  readonly s: readonly Vector3[];
  private fitted: ActingSet | null = null;

  constructor(readonly template: ShapeTemplate, body: ActingBody, material: Material) {
    const b = (n: string): Object3D | null => body.bones.get(n) ?? null;
    this.hips = b('root'); this.chest = b('chest'); this.neck = b('neck'); this.head = b('head');
    this.face = new FaceRig(template, body.bones, body.bodies[0]!, material);
    if (this.face.mesh !== null) body.root.add(this.face.mesh);
    const legs: Leg[] = [];
    for (const s of ['l', 'r']) {
      const upper = b(`upperleg${s}`); const lower = b(`lowerleg${s}`); const foot = b(`foot${s}`);
      if (upper === null || lower === null || foot === null) continue;
      legs.push({ upper, lower, foot, l1: lower.position.length(), l2: foot.position.length(), restUpper: frame(lower.position, FORWARD, new Quaternion()).invert(), restLower: frame(foot.position, FORWARD, new Quaternion()).invert() });
    }
    this.legs = legs.length === 2 ? legs : [];
    if (this.legs.length === 2) {
      const [l, r] = this.legs as [Leg, Leg];
      this.middle.addVectors(l.upper.position, r.upper.position).multiplyScalar(0.5);
      this.leg = -(l.lower.position.y + l.foot.position.y);
    }
    const e = b('eyeL'); const f = b('eyeR');
    if (e !== null && f !== null) this.eyes.addVectors(e.position, f.position).multiplyScalar(0.5);
    let tool = 0;
    for (const p of body.props) for (let n = p.parent; n !== null; n = n.parent) { if (n.name === 'wristl') tool = 1; if (n.name === 'wristr') tool = -1; }
    this.tool = tool;
    this.hangs = measureHangs(template, body);
    const arms = ['l', 'r'].flatMap((s) => [b(`upperarm${s}`), b(`lowerarm${s}`), b(`wrist${s}`)]);
    const all = [this.hips, this.chest, this.neck, this.head, ...arms, ...this.legs.flatMap((l) => [l.upper, l.lower, l.foot]), ...this.hangs.map((h) => h.joint), ...this.face.joints];
    this.touched = all.filter((x): x is Object3D => x !== null);
    this.q = this.touched.map(() => new Quaternion()); this.p = this.touched.map(() => new Vector3()); this.s = this.touched.map(() => new Vector3());
    this.arm = arms;
  }
  private readonly arm: readonly (Object3D | null)[];

  /** Measures the arms against the reference body the clips were written on. */
  fit(set: ActingSet): void {
    if (this.fitted === set) return;
    this.fitted = set;
    const out: Arm[] = [];
    for (const [i, side] of [1, -1].entries()) {
      const [upper, lower, hand] = this.arm.slice(i * 3, i * 3 + 3) as (Object3D | null)[];
      if (!upper || !lower || !hand) return;
      const cu = new Quaternion().setFromUnitVectors(lower.position.clone().normalize(), set.up.clone().setX(set.up.x * side));
      const cf = new Quaternion().setFromUnitVectors(hand.position.clone().normalize(), set.fore.clone().setX(set.fore.x * side));
      out.push({ upper, lower, hand, cu, cuInv: cu.clone().invert(), cf, cfInv: cf.clone().invert() });
    }
    this.arms = out;
  }

  keep(): void { for (let i = 0; i < this.touched.length; i++) { const o = this.touched[i]!; this.q[i]!.copy(o.quaternion); this.p[i]!.copy(o.position); this.s[i]!.copy(o.scale); } }
  restore(): void { for (let i = 0; i < this.touched.length; i++) { const o = this.touched[i]!; o.quaternion.copy(this.q[i]!); o.position.copy(this.p[i]!); o.scale.copy(this.s[i]!); } }
  dispose(): void { this.face.dispose(); }
}

const CORE = /^(root|spine|chest|neck|head|mouth|scene_|prop_|(eye|brow)[LR]$|(upperarm|lowerarm|wrist|hand|upperleg|lowerleg|foot|toes)[lr]$)/;

/** The rigs' names for cloth and hair (`tools/creature-models/rigs/trainers`): these fall straight down when the body leans; a pack or a tool does not. */
const SOFT = /coat|tail|robe|mant|train|sash|cape|cloak|wing|apron|scarf|hair|beard|braid|stray/i;

/** What hangs on a person: cloth and hair, and everything of their own that would reach the floor or a raised thigh when they sit down. */
function measureHangs(t: ShapeTemplate, body: ActingBody): Hang[] {
  const mesh = t.bodies[0]!; const names = mesh.skeleton.bones.map((x) => x.name);
  const mine = names.map((n) => !CORE.test(n)); if (!mine.some((x) => x)) return [];
  const g = mesh.geometry; const P = g.getAttribute('position'); const J = g.getAttribute('skinIndex'); const W = g.getAttribute('skinWeight');
  const tips = names.map(() => new Vector3()); const to = mesh.skeleton.boneInverses.map((m) => new Matrix4().multiplyMatrices(m, mesh.bindMatrix));
  for (let i = 0; i < P.count; i++) for (let q = 0; q < 4; q++) {
    const j = J.getComponent(i, q);
    if (mine[j] !== true || W.getComponent(i, q) < 0.5) continue;
    _a.fromBufferAttribute(P, i).applyMatrix4(to[j]!);
    if (_a.y < tips[j]!.y) tips[j]!.copy(_a);
  }
  const out: Hang[] = [];
  names.forEach((n, j) => {
    const joint = body.bones.get(n); const tip = tips[j]!; const len = tip.length();
    if (mine[j] !== true || joint === undefined || names.indexOf(n) !== j || tip.y > -0.03) return;
    let depth = 0; let trunk: Object3D | null = joint;
    const at = new Vector3();
    while (trunk !== null && trunk.name !== 'root' && depth++ < 8) { at.add(trunk.position); trunk = trunk.parent; }
    if (trunk === null || trunk.name !== 'root') return;
    const low = at.y + tip.y < 0.45; const parent = joint.parent?.name ?? '';
    const fall = SOFT.test(n) && len > 0.09 && -tip.y > len * 0.5 ? (parent === 'root' ? 0.9 : parent === 'chest' ? 0.75 : parent === 'head' ? 0.6 : 0) : 0;
    if (!low && fall === 0) return;
    const legged = (o: Object3D | null): boolean => o !== null && (/^(upper|lower)leg/.test(o.name) || legged(o.parent));
    if (legged(joint)) return;
    const front = joint.parent?.name === 'root' && at.z > 0.004 && Math.abs(at.x) < 0.11;
    // an apron goes up with the thighs; the long front of an open coat falls to the side of them
    const coat = front && len > 0.28 && Math.abs(at.x) > 0.012;
    const to2 = coat ? new Vector3(Math.sign(at.x), 0, 0.25) : new Vector3(at.x + tip.x, 0, at.z + tip.z); if (to2.lengthSq() < 1e-6) to2.set(0, 0, -1);
    const left = !front ? 0 : at.x > 0.012 ? 1 : at.x < -0.012 ? 0 : 0.5;
    out.push({ joint, tip, len, out: to2.normalize(), most: coat ? 0.35 : 2, thighL: left, thighR: front ? 1 - left : 0, fall, low });
  });
  return out;
}

// ---- an actor in a scene ----------------------------------------------------------------------------------------------------

interface Layer { name: string | null; s: number; loop: boolean; w: number; clip: ActingClip | null; own: AnimationAction | null; ownS: number }
const layer = (): Layer => ({ name: null, s: 0, loop: false, w: 0, clip: null, own: null, ownS: 0 });

const ease = (x: number): number => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
/** Critically damped: `x` toward `goal`, its speed in `v[i]`. Stable at any dt. */
function damp(x: number, goal: number, v: Float32Array, i: number, rate: number, dt: number): number {
  const e = Math.exp(-rate * dt); const d = x - goal; const h = (v[i]! + rate * d) * dt;
  v[i] = (v[i]! - rate * h) * e;
  return goal + (d + h) * e;
}

const _pose = new Float32Array(FRAME);
const _sum = new Float32Array(FRAME);
const _more = new Float32Array(4);
const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _d = new Vector3(); const _e = new Vector3();
const _q = new Quaternion(); const _r = new Quaternion(); const _u = new Quaternion(); const _w = new Quaternion(); const _root = new Quaternion();
const _hipQ = new Quaternion(); const _hipP = new Vector3(); const _hip0Q = new Quaternion(); const _hip0P = new Vector3();

export class SceneActor {
  private rig: ActingRig | null = null;
  private body: ActingBody | null = null;
  private set: ActingSet | null = null;
  private now = layer();
  private last = layer();
  private lastFrom = 0;
  private lastLeft = 0;
  private lastFor: number = ACTING.fadeS;
  private readonly at = new Vector3();
  private looking = false;
  /** 0 yaw, 1 pitch, 2 weight of the look, and their speeds */
  private readonly gaze = new Float32Array(3);
  private readonly gazeV = new Float32Array(3);
  private lead = 0;
  private leadUp = 0;
  private mood: StageMood | null = null;
  private wantMouth = 0;
  private mouth = 0;
  private readonly face = new Float32Array(FACE_SIZE);
  private readonly blinker = new Blinker();
  private fresh = true;
  private worn = false;
  /** a listener's nod, weight and start: asked for, and where the body has come; `hears` = the scene leaves the body to it */
  private hears = false;
  private readonly heard = new Float32Array(3);
  private readonly want = new Float32Array(3);
  private going = false;
  /** seconds in the scene: the pose of an unknown clip moves on it */
  private t = 0;
  /** How much of the hands' tool the scene has put away (0..1), after `pose`. */
  away = 0;

  start(seed: number): void {
    this.now.name = this.last.name = null; this.now.w = this.last.w = 0; this.now.own = this.last.own = null; this.lastLeft = 0;
    this.looking = false; this.gaze.fill(0); this.gazeV.fill(0); this.lead = this.leadUp = 0; this.mood = null; this.wantMouth = this.mouth = 0;
    this.hears = false; this.heard.fill(0); this.want.fill(0);
    this.fresh = true; this.going = false; this.t = 0; this.away = 0; this.blinker.start(seed);
  }

  // ---- what the scene asks (PeopleActing) ----
  clip(name: string | null, s: number, loop: boolean): void {
    const n = this.now; const want = name === 'idle' ? null : name; const t = Number.isFinite(s) ? Math.max(0, s) : 0;
    this.going = false;
    if (want !== n.name || (want !== null && t < n.s - 0.05 && t < ACTING.fadeS)) {
      // the old one fades under the new; a clip entered in its middle (a cut) stands there at once
      this.dropLast();
      if (n.name !== null && n.w > 0 && (want === null || t < ACTING.fadeS)) {
        const old = this.last; this.last = n; this.now = old;
        this.lastFrom = n.w; this.lastFor = n.clip?.low === true ? ACTING.riseS : ACTING.fadeS; this.lastLeft = this.lastFor;
      } else stopOwn(n);
      const c = this.now; c.name = want; c.w = 0; c.clip = null; c.own = null;
    }
    this.now.s = t; this.now.loop = loop;
  }
  look(p: Vector3 | null): void { this.going = false; this.looking = p !== null && Number.isFinite(p.x + p.y + p.z); if (this.looking) this.at.copy(p!); }
  setFace(mood: StageMood, mouth: number): void { this.going = false; this.mood = MOODS[mood] === undefined ? 'neutral' : mood; this.wantMouth = Number.isFinite(mouth) ? Math.min(1, Math.max(0, mouth)) : 0; }
  listen(l: Listening | null): void {
    this.going = false; this.hears = l !== null;
    this.want[0] = l?.nod ?? 0; this.want[1] = l?.lean ?? 0; this.want[2] = l?.start ?? 0;
  }
  clear(): void { this.clip(null, 0, false); this.listen(null); this.looking = false; this.mood = null; this.wantMouth = 0; this.going = true; }

  /** The body was not drawn this frame: whatever changes meanwhile is there at once when it is. */
  skip(): void { this.fresh = true; }

  // ---- the frame ----
  /** Takes off last frame's pose; before the mixer. */
  undo(): void { if (this.worn) { this.rig!.restore(); this.worn = false; } }

  /** The clocks and weights of this frame, and the body's own clips set to their time. Returns how much of the gait they replace. Before the mixer. */
  step(dt: number, body: ActingBody, rig: ActingRig, set: ActingSet | null): number {
    if (this.body !== body) { this.leave(); this.body = body; this.rig = rig; this.fresh = true; }
    this.set = set; if (set !== null) rig.fit(set);
    this.t += dt;
    if (this.lastLeft > 0) { this.lastLeft = Math.max(0, this.lastLeft - dt); this.last.s += dt; this.last.w = this.lastFrom * ease(this.lastLeft / this.lastFor); if (this.lastLeft === 0) this.dropLast(); }
    const n = this.now;
    if (n.name !== null) {
      this.resolve(n);
      const sec = n.clip?.seconds ?? n.own?.getClip().duration ?? Infinity;
      n.w = ease(n.s / ACTING.fadeS) * (n.loop ? 1 : ease((sec - n.s) / ACTING.fadeS));
    }
    const a = this.own(n, 1); const b = this.own(this.last, 1 - a);
    // the face and the look ease on their own clocks
    const to = this.mood === null ? rig.face.rest : MOODS[this.mood]; const k = this.fresh ? 1 : 1 - Math.exp(-dt * ACTING.moodRate);
    if (this.fresh) this.face.set(this.mood === null ? rig.face.rest : to);
    for (let i = 0; i < FACE_SIZE; i++) this.face[i]! += (to[i]! - this.face[i]!) * k;
    this.mouth += (this.wantMouth - this.mouth) * (1 - Math.exp(-dt * ACTING.mouthRate));
    const lk = this.fresh ? 1 : 1 - Math.exp(-dt * ACTING.listenRate);
    for (let i = 0; i < 3; i++) this.heard[i]! += (this.want[i]! - this.heard[i]!) * lk;
    return Math.min(1, a + b);
  }

  /** Lays clip, look and face on the body the mixer has just posed. `calm` 1..0: how far the pool's own poses (riding, surfing) leave it to the scene. */
  pose(dt: number, yaw: number, calm: number): void {
    const rig = this.rig!;
    rig.keep(); this.worn = true; this.away = 0;
    // both layers into one: turns and travels add up from nothing, so a fading clip sinks into the next
    _sum.fill(0); for (let i = 0; i < P0; i += 4) _sum[i + 3] = 1;
    let gaze = 1; let any = false; let full = 0;
    for (let i = 0; i < 2; i++) {
      const l = i === 0 ? this.last : this.now; const w = l.w * calm;
      if (l.name === null || w <= 0 || l.own !== null) continue;
      const c = l.clip;
      if (c === null) { this.attend(_pose); } else {
        const t = l.loop && l.s > c.loop[1] ? c.loop[0] + ((l.s - c.loop[0]) % (c.loop[1] - c.loop[0])) : l.s;
        sample(c, t, !c.away && rig.tool === -1, _pose);
        if (c.away) this.away = Math.max(this.away, w); else if (rig.tool !== 0) _pose[rig.tool === 1 ? K0 : K0 + 1] = 0;
        gaze += (c.gaze - gaze) * w;
      }
      any = true; full = Math.max(full, w);
      for (let q = 0; q < P0; q += 4) {
        if (q >= T.arml * 4 && q < T.footl * 4) continue;
        _q.fromArray(_sum, q).slerp(_r.fromArray(_pose, q), w).toArray(_sum, q);
      }
      for (let q = P0; q < K0; q++) _sum[q]! += (_pose[q]! - _sum[q]!) * w;
      for (let s = 0; s < rig.arms.length; s++) this.poseArm(rig.arms[s]!, (s === 0 ? T.arml : T.armr) * 4, w * Math.min(1, Math.max(0, _pose[K0 + s]!)));
    }
    if (this.hears || Math.abs(this.heard[1]!) + this.heard[2]! > 1e-3) { this.poseListen(calm); any = true; }
    if (any) {
      this.poseTrunk(rig);
      if (rig.legs.length === 2 && rig.hips !== null) this.poseLegs(rig);
    }
    const body = this.body!;
    body.root.updateWorldMatrix(true, true);
    const bow = faceHead(this.face);
    if (rig.head !== null && bow !== 0) { _root.setFromAxisAngle(UP, yaw); tiltBone(rig.head, _a.set(1, 0, 0).applyQuaternion(_root), bow * calm); }
    this.poseLook(rig, dt, yaw, gaze * calm);
    const nod = this.heard[0]! * calm;
    if (nod > 1e-3) this.poseNod(rig, yaw, nod);
    if (any && full > 0 && rig.hangs.length > 0) this.poseHangs(rig, yaw, full);
    const shut = this.blinker.step(dt);
    rig.face.apply(this.face, this.mouth, shut, this.lead, Math.min(1, this.leadUp + nod * 2.4));   // the eyes stay up on whoever speaks
    this.fresh = false;
  }

  /** Whether everything asked for has eased out: the actor is its own again. */
  get done(): boolean {
    if (!this.going || this.now.name !== null || this.last.name !== null || this.gaze[2]! > 0.004 || this.mouth > 0.01 || this.heard[0]! + Math.abs(this.heard[1]!) + this.heard[2]! > 0.004 || this.rig === null) return this.going && this.rig === null;
    for (let i = 0; i < FACE_SIZE; i++) if (Math.abs(this.face[i]! - this.rig.face.rest[i]!) > 0.012) return false;
    return true;
  }

  /** Off the body at once, exactly as it was. */
  leave(): void {
    this.undo();
    stopOwn(this.now); stopOwn(this.last); this.now.clip = this.last.clip = null;
    this.rig?.face.release();
    this.rig = null; this.body = null;
  }

  // ---- parts ----
  private dropLast(): void { stopOwn(this.last); this.last.name = null; this.last.w = 0; this.last.clip = null; this.lastLeft = 0; }

  private resolve(l: Layer): void {
    if (l.clip !== null || l.own !== null || l.name === null) return;
    l.clip = this.set?.clips.get(l.name) ?? null;
    if (l.clip !== null) return;
    for (const c of this.rig!.template.clips) if (c.name === l.name) {
      l.own = this.body!.mixer.clipAction(c);
      if (l === this.now && this.last.own === l.own) { this.last.own = null; this.dropLast(); }   // the same clip again: one action, one time
      return;
    }
  }

  /** One of the body's own clips (wave, cheer …) held at the scene's time by the mixer. */
  private own(l: Layer, room: number): number {
    const a = l.own;
    if (l.name === null || a === null) return 0;
    const d = a.getClip().duration; const w = l.w * room;
    a.enabled = true; a.setLoop(l.loop ? LoopRepeat : LoopOnce, l.loop ? Infinity : 1); a.clampWhenFinished = true;
    a.play(); a.paused = true;
    a.time = l.loop ? l.s % d : Math.min(l.s, d - 1e-4);
    a.setEffectiveWeight(w);
    return w;
  }

  /** A clip nobody has, or one still loading: the person stands attentive, a little toward the matter, breathing. */
  private attend(out: Float32Array): void {
    out.fill(0); for (let i = 0; i < P0; i += 4) out[i + 3] = 1;
    const s = Math.sin(this.t * 1.7);
    turnInto(out, T.hips, 0.02, 0.03 * s, 0); turnInto(out, T.chest, 0.045 + 0.012 * s, -0.03 * s, 0.02); turnInto(out, T.head, -0.03, 0.05 * Math.sin(this.t * 0.9), 0.045);
  }

  private poseArm(a: Arm, at: number, k: number): void {
    if (k <= 0) return;
    // the clip's turns, on an arm that hangs differently from the one they were written on
    _q.fromArray(_pose, at).multiply(a.cu); a.upper.quaternion.slerp(_q, k);
    _q.fromArray(_pose, at + 4).premultiply(a.cuInv).multiply(a.cf); a.lower.quaternion.slerp(_q, k);
    _q.fromArray(_pose, at + 8).premultiply(a.cfInv).multiply(a.cf); a.hand.quaternion.slerp(_q, k);
  }

  /** A listener's weight and start, on top of whatever the clips have put into `_sum`. */
  private poseListen(calm: number): void {
    const lean = this.heard[1]! * calm; const start = this.heard[2]! * calm;
    const L = ACTING.lean; const S = ACTING.start;
    _sum[P0]! += L.side * lean; _sum[P0 + 1]! += S.rise * start - L.sink * Math.abs(lean); _sum[P0 + 2]! -= S.back * start;
    // over the leg that carries, the hip on that side stands higher and the shoulders come back level
    turnMore(T.hips, -S.hips * start, L.turn * lean, L.tip * lean); turnMore(T.chest, -S.chest * start, -L.turn * L.back * lean, -L.tip * L.back * lean);
  }

  /** The head bows from where it looks: over the look, which would take a nod back out. */
  private poseNod(rig: ActingRig, yaw: number, nod: number): void {
    const head = rig.head;
    if (head === null) return;
    _root.setFromAxisAngle(UP, yaw);
    this.facing(head, _u.copy(_root).invert());
    _d.set(Math.cos(_c.x), 0, -Math.sin(_c.x)).applyQuaternion(_root);
    if (rig.neck !== null) tiltBone(rig.neck, _d, nod * 0.3);
    tiltBone(head, _d, nod * (rig.neck === null ? 1 : 0.7));
  }

  private poseTrunk(rig: ActingRig): void {
    if (rig.chest !== null) rig.chest.quaternion.multiply(_q.fromArray(_sum, T.chest * 4));
    if (rig.neck !== null) rig.neck.quaternion.multiply(_q.fromArray(_sum, T.neck * 4));
    if (rig.head !== null) rig.head.quaternion.multiply(_q.fromArray(_sum, T.head * 4));
    const h = rig.hips;
    if (h === null) return;
    _hip0Q.copy(h.quaternion); _hip0P.copy(h.position);
    // turned about the middle of the hips, moved in leg lengths
    _a.copy(rig.middle).applyQuaternion(h.quaternion).add(h.position);
    h.quaternion.premultiply(_q.fromArray(_sum, T.hips * 4));
    _a.x += _sum[P0]! * rig.leg; _a.y += _sum[P0 + 1]! * rig.leg; _a.z += _sum[P0 + 2]! * rig.leg;
    h.position.copy(_a).sub(_b.copy(rig.middle).applyQuaternion(h.quaternion));
    _hipQ.copy(h.quaternion); _hipP.copy(h.position);
  }

  /** The legs of the moved hips: each foot stays where the person's own stance has it, or goes where the clip sends it. */
  private poseLegs(rig: ActingRig): void {
    for (let s = 0; s < 2; s++) {
      const l = rig.legs[s]!; const m = P0 + 3 + s * 3;
      // the ankle and the sole as the person stands
      _q.copy(_hip0Q).multiply(l.upper.quaternion);
      _a.copy(l.upper.position).applyQuaternion(_hip0Q).add(_hip0P).add(_b.copy(l.lower.position).applyQuaternion(_q));
      _q.multiply(l.lower.quaternion); _a.add(_b.copy(l.foot.position).applyQuaternion(_q));
      _q.multiply(l.foot.quaternion);                             // the sole's turn
      _r.fromArray(_sum, (s === 0 ? T.footl : T.footr) * 4); _q.premultiply(_r);
      _a.x += _sum[m]! * rig.leg; _a.y += _sum[m + 1]! * rig.leg; _a.z += _sum[m + 2]! * rig.leg;
      // hip to ankle, the knee forward, a little up and the way the toes point
      _b.copy(l.upper.position).applyQuaternion(_hipQ).add(_hipP);
      _c.subVectors(_a, _b); const reach = _c.length(); const d = Math.min(l.l1 + l.l2 - 1e-5, Math.max(Math.abs(l.l1 - l.l2) + 1e-5, reach)); _c.divideScalar(Math.max(1e-6, reach));
      _d.set(0, 0.3, 1).applyQuaternion(_u.copy(_hipQ)); _e.set(0, 0, 1).applyQuaternion(_r); _d.x += _e.x;
      _d.addScaledVector(_c, -_d.dot(_c)).normalize();
      const cos = (l.l1 * l.l1 + d * d - l.l2 * l.l2) / (2 * l.l1 * d); const sin = Math.sqrt(Math.max(0, 1 - cos * cos));
      _e.copy(_c).multiplyScalar(cos).addScaledVector(_d, sin);        // the thigh
      frame(_e, _d, _r).multiply(l.restUpper);
      _b.addScaledVector(_e, l.l1); _e.subVectors(_a, _b);           // the shin
      frame(_e, _d, _w).multiply(l.restLower);
      l.upper.quaternion.copy(_u.invert()).multiply(_r);
      l.lower.quaternion.copy(_r.invert()).multiply(_w);
      l.foot.quaternion.copy(_w.invert()).multiply(_q);
    }
  }

  /** The head, with some of neck and chest, toward the point; the eyes get there first. */
  private poseLook(rig: ActingRig, dt: number, yaw: number, share: number): void {
    const g = this.gaze; const head = rig.head;
    if (head === null) return;
    _root.setFromAxisAngle(UP, yaw);
    let wantYaw = g[0]!; let wantPitch = g[1]!; let raw = wantYaw;
    if (this.looking) {
      const size = this.body!.root.scale.y;
      head.getWorldPosition(_a); head.getWorldQuaternion(_q);
      _a.y += rig.eyes.y * size;                                   // over the joint: a turning head carries its eyes round this line
      _b.subVectors(this.at, _a).applyQuaternion(_u.copy(_root).invert());
      const flat = Math.hypot(_b.x, _b.z);
      if (flat + Math.abs(_b.y) > 0.05) {
        raw = Math.atan2(_b.x, _b.z);
        if (Math.abs(raw) > 2.6 && raw * g[0]! < 0) raw = Math.sign(g[0]!) * Math.PI;    // right behind them: no flicking from one shoulder to the other
        wantYaw = Math.min(ACTING.yaw, Math.max(-ACTING.yaw, raw));
        wantPitch = Math.min(ACTING.pitch, Math.max(-ACTING.pitch, Math.atan2(_b.y, Math.max(0.05, flat))));
      }
      if (g[2]! < 0.02) { _c.set(0, 0, 1).applyQuaternion(_q).applyQuaternion(_u); g[0] = Math.atan2(_c.x, _c.z); g[1] = Math.asin(Math.min(1, Math.max(-1, _c.y))); this.gazeV[0] = this.gazeV[1] = 0; }
    }
    if (this.fresh) { if (this.looking) { g[0] = wantYaw; g[1] = wantPitch; g[2] = 1; } } else {
      g[0] = damp(g[0]!, wantYaw, this.gazeV, 0, ACTING.rate, dt); g[1] = damp(g[1]!, wantPitch, this.gazeV, 1, ACTING.rate, dt);
      g[2] = Math.min(1, Math.max(0, damp(g[2]!, this.looking ? 1 : 0, this.gazeV, 2, ACTING.rate * 1.3, dt)));
    }
    const k = 1 - Math.exp(-dt * 20); const lead = this.looking ? wantYaw - g[0]! : 0; const up = this.looking ? wantPitch - g[1]! : 0;
    this.lead += (Math.min(1, Math.max(-1, lead * 2.2 + (this.looking ? raw * 0.18 : 0))) - this.lead) * k;
    this.leadUp += (Math.min(1, Math.max(-1, up * 3 + (this.looking ? wantPitch * 0.4 : 0))) - this.leadUp) * k;
    const w = g[2]! * share;
    if (w < 0.001) return;
    // from where the clip has the head now to where it should look; the last joint takes what is left, so it ends up exact
    this.facing(head, _u.copy(_root).invert()); const dy = (g[0]! - _c.x) * w; const dp = (g[1]! - _c.y) * w; const ty = _c.x + dy; const tp = _c.y + dp;
    if (rig.chest !== null) tiltBone(rig.chest, UP, dy * ACTING.chest);
    if (rig.neck !== null) { tiltBone(rig.neck, UP, dy * ACTING.neck); tiltBone(rig.neck, _d.set(1, 0, 0).applyQuaternion(_root), -dp * ACTING.neck); }
    this.facing(head, _u.copy(_root).invert()); tiltBone(head, UP, ty - _c.x);
    this.facing(head, _u.copy(_root).invert()); tiltBone(head, _d.set(Math.cos(ty), 0, -Math.sin(ty)).applyQuaternion(_root), _c.y - tp);
  }
  /** Where `head` looks in the actor's frame: yaw in `_c.x`, pitch (up) in `_c.y`. */
  private facing(head: Object3D, inv: Quaternion): void {
    _c.set(0, 0, 1).applyQuaternion(head.getWorldQuaternion(_q)).applyQuaternion(inv);
    const p = Math.asin(Math.min(1, Math.max(-1, _c.y))); _c.set(Math.atan2(_c.x, _c.z), p, 0);
  }

  /** Coats, capes, hair and what hangs on a belt: cloth falls straight down, its front goes up with the thighs, and nothing goes through the floor. */
  private poseHangs(rig: ActingRig, yaw: number, w: number): void {
    const root = this.body!.root; const size = root.scale.y; const floor = root.position.y + ACTING.floor * size;
    _root.setFromAxisAngle(UP, yaw); const side = _d.set(1, 0, 0).applyQuaternion(_root);
    const up = this.raise(rig, 0, _root); const upR = this.raise(rig, 1, _root);
    for (let i = 0; i < rig.hangs.length; i++) {
      const h = rig.hangs[i]!;
      if (h.fall > 0 && h.joint.parent !== null) {
        // the lean of what it hangs on, taken back
        h.joint.parent.getWorldQuaternion(_q).multiply(_u.copy(_root).invert()); if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
        const angle = 2 * Math.acos(Math.min(1, _q.w));
        if (angle > 0.01) { _e.set(_q.x, 0, _q.z); const flat = _e.length() / Math.sin(angle / 2); if (flat > 1e-3) tiltBone(h.joint, _e.normalize(), -angle * Math.min(1, flat) * h.fall * w); }
      }
      if (!h.low) continue;
      const lift = Math.min(h.most, up * h.thighL + upR * h.thighR);
      if (lift > 0.05) tiltBone(h.joint, side, -lift * 0.92);
      h.joint.getWorldPosition(_a); _b.copy(h.tip).multiplyScalar(size).applyQuaternion(h.joint.getWorldQuaternion(_q));
      if (_a.y + _b.y >= floor) continue;
      const len = h.len * size; const y = Math.min(len * 0.999, Math.max(-len, floor - _a.y));
      _c.copy(h.out).applyQuaternion(_root).multiplyScalar(Math.sqrt(len * len - y * y)); _c.y = y;
      _q.setFromUnitVectors(_b.normalize(), _c.normalize());
      const angle = 2 * Math.acos(Math.min(1, Math.max(-1, _q.w))); if (angle < 1e-4) continue;
      tiltBone(h.joint, _e.set(_q.x, _q.y, _q.z).normalize(), angle);
    }
  }
  /** How far the thigh of a side is raised (rad, against hanging straight down). */
  private raise(rig: ActingRig, s: number, root: Quaternion): number {
    const l = rig.legs[s]; if (l === undefined) return 0;
    _c.copy(l.lower.position).applyQuaternion(l.upper.getWorldQuaternion(_q)).applyQuaternion(_u.copy(root).invert());
    return Math.max(0, Math.atan2(_c.z, -_c.y) - 0.12);
  }
}

function stopOwn(l: Layer): void { if (l.own !== null) { l.own.paused = false; l.own.setEffectiveWeight(0); l.own.stop(); l.own = null; } }
/** A small further turn of a joint in `_sum`. */
function turnMore(joint: number, x: number, y: number, z: number): void { turnInto(_more, 0, x / 2, y / 2, z / 2); _q.fromArray(_sum, joint * 4).multiply(_r.fromArray(_more, 0)).toArray(_sum, joint * 4); }
function turnInto(out: Float32Array, joint: number, x: number, y: number, z: number): void { const n = 1 / Math.sqrt(1 + x * x + y * y + z * z); out[joint * 4] = x * n; out[joint * 4 + 1] = y * n; out[joint * 4 + 2] = z * n; out[joint * 4 + 3] = n; }

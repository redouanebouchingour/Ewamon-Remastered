/**
 * A creature that minds somebody (IMPLEMENTATION-NOTES "Companions"): over whatever clip its rig plays, its head turns to a point, its eyes
 * shut or smile, its ears fold, its tail goes. All on the bones every rig already has (`head`, `neck`, `eyeL`, `happyL`, `shutL`, `earL`, `tail1`);
 * a body without one of them simply does the rest. `CreatureRigPlayer` calls `undo` before the mixer steps and `apply` after it, so nothing adds up.
 *
 * `touchOf` measures once per model where a hand can lie on it: the crown of the head, and the front of the body at every height.
 */
import { Quaternion, Vector3 } from 'three/webgpu';
import type { Object3D, SkinnedMesh } from 'three/webgpu';
import { tiltBone } from '../stage/boneAim.js';
import type { CreatureRigTemplate } from './creatureRig.js';

export const TENDER = Object.freeze({
  /** how far the head turns from the way the body faces (rad): to the side, up, down */
  yawMax: 1.15, upMax: 0.95, downMax: 0.95,
  /** the share of it the neck takes, and how much of a look a body without a head bone gives */
  neck: 0.4, headless: 0.32,
  /** ears back, the tail's swing (rad) and how much of it each next joint adds */
  earRad: 0.55, tailRad: 0.5, tailStep: 0.75, tailLag: 0.55,
  /** from this weight on the eyes are shut */
  shutAt: 0.5,
  /** how fast the head follows what it looks at (1/s) */
  rate: 9,
  hidden: 1e-4,
});

export interface TenderPose {
  /** where it looks (world), and how much it does (0..1) */
  readonly look: Vector3;
  lookW: number;
  /** on top of the look: turned away (rad, + = its left), nose up (rad), head on one side (rad) */
  turn: number; nose: number; tilt: number;
  /** eyes shut 0..1; `smile`: with a happy arc where the model has one */
  shut: number; smile: boolean;
  /** ears folded back 0..1; the tail's swing 0..1 and how fast (Hz) */
  ears: number; wag: number; wagHz: number;
}

export const newTenderPose = (): TenderPose => ({ look: new Vector3(), lookW: 0, turn: 0, nose: 0, tilt: 0, shut: 0, smile: true, ears: 0, wag: 0, wagHz: 2 });

const UP = new Vector3(0, 1, 0);
const _f = new Vector3();
const _d = new Vector3();
const _side = new Vector3();
const _p = new Vector3();
const _q = new Quaternion();
const _r = new Quaternion();

/** The way each template's head (or body) points at rest, undone: the facing now is `world × this` applied to +z. */
const REST = new WeakMap<CreatureRigTemplate, Map<string, Quaternion>>();
function restInverse(t: CreatureRigTemplate, bone: string): Quaternion {
  let m = REST.get(t);
  if (m === undefined) REST.set(t, (m = new Map()));
  let q = m.get(bone);
  if (q === undefined) {
    t.scene.updateMatrixWorld(true);
    q = t.scene.getObjectByName(bone)!.getWorldQuaternion(new Quaternion()).invert();
    m.set(bone, q);
  }
  return q;
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

interface Held { readonly bone: Object3D; readonly q: Quaternion; readonly s: Vector3 }

export class CreatureTender {
  readonly pose: TenderPose = newTenderPose();
  private readonly head: Object3D | null;
  private readonly neck: Object3D | null;
  private readonly headed: boolean;
  private readonly rest: Quaternion | null;
  private readonly eyes: Object3D[] = [];
  private readonly shuts: Object3D[] = [];
  private readonly smiles: Object3D[] = [];
  private readonly ears: Object3D[] = [];
  private readonly tail: Object3D[] = [];
  private readonly held: Held[] = [];
  private on = false;
  private yaw = 0;
  private pitch = 0;
  private t = 0;

  constructor(template: CreatureRigTemplate, root: Object3D) {
    const get = (n: string): Object3D | null => root.getObjectByName(n) ?? null;
    const head = get('head');
    this.headed = head !== null;
    this.head = head ?? get('body');
    this.neck = this.headed ? (get('neck') ?? get('neck1')) : null;
    this.rest = this.head === null ? null : restInverse(template, this.head.name);
    root.traverse((n) => {
      if (/^eyes?[LR]?$/.test(n.name)) this.eyes.push(n);
      else if (/^shut[LR]?$/.test(n.name)) this.shuts.push(n);
      else if (/^happy[LR]?$/.test(n.name)) this.smiles.push(n);
      else if (/^ear[LR]$/.test(n.name)) this.ears.push(n);
      else if (/^tail\d$/.test(n.name)) this.tail.push(n);
    });
    this.tail.sort((a, b) => a.name.localeCompare(b.name));
    for (const b of [this.head, this.neck, ...this.eyes, ...this.shuts, ...this.smiles, ...this.ears, ...this.tail]) {
      if (b !== null) this.held.push({ bone: b, q: new Quaternion(), s: new Vector3() });
    }
  }

  /** Takes last frame's pose off again, before the mixer writes (it skips a value that did not change). */
  undo(): void {
    if (!this.on) return;
    for (const h of this.held) { h.bone.quaternion.copy(h.q); h.bone.scale.copy(h.s); }
    this.on = false;
  }

  /** After the mixer. `yaw`: the way the body faces (world). Zero allocation. */
  apply(dt: number, yaw: number): void {
    const P = this.pose; const T = TENDER;
    const asks = P.lookW > 0.002 || P.shut > 0.002 || P.ears > 0.002 || P.wag > 0.002 || Math.abs(P.turn) + Math.abs(P.nose) + Math.abs(P.tilt) > 0.002;
    if (!asks) { this.yaw = this.pitch = 0; return; }
    for (const h of this.held) { h.q.copy(h.bone.quaternion); h.s.copy(h.bone.scale); }
    this.on = true;
    this.t = (this.t + dt) % 600;
    if (this.head !== null && this.rest !== null) this.turnHead(this.head, dt, yaw);
    if (this.ears.length > 0 && P.ears > 0) {
      _side.set(Math.cos(yaw), 0, -Math.sin(yaw));
      for (const e of this.ears) tiltBone(e, _side, -T.earRad * P.ears);
    }
    if (P.wag > 0) {
      for (let i = 0; i < this.tail.length; i++) {
        tiltBone(this.tail[i]!, UP, T.tailRad * P.wag * (i === 0 ? 0.5 : T.tailStep ** i * 0.5) * Math.sin(2 * Math.PI * P.wagHz * this.t - i * T.tailLag));
      }
    }
    this.lids();
  }

  private turnHead(head: Object3D, dt: number, yaw: number): void {
    const P = this.pose; const T = TENDER;
    head.getWorldQuaternion(_q).multiply(this.rest!);
    _f.set(0, 0, 1).applyQuaternion(_q);
    const nowYaw = wrap(Math.atan2(_f.x, _f.z) - yaw); const nowPitch = Math.asin(clamp(_f.y, -1, 1));
    head.getWorldPosition(_p);
    _d.subVectors(P.look, _p);
    const flat = Math.hypot(_d.x, _d.z);
    // nearly above it the bearing means nothing: it looks straight ahead and up
    const wantYaw = flat < 0.05 ? 0 : clamp(wrap(Math.atan2(_d.x, _d.z) - yaw), -T.yawMax, T.yawMax);
    const wantPitch = clamp(Math.atan2(_d.y, flat), -T.downMax, T.upMax);
    const w = this.headed ? 1 : T.headless;
    const goalYaw = ((wantYaw - nowYaw) * P.lookW + P.turn) * w;
    const goalPitch = ((wantPitch - nowPitch) * P.lookW + P.nose) * w;
    const k = 1 - Math.exp(-dt * T.rate);
    this.yaw += (goalYaw - this.yaw) * k; this.pitch += (goalPitch - this.pitch) * k;
    const share = this.neck === null ? 0 : T.neck;
    if (this.neck !== null) this.turn(this.neck, yaw, share, 0);
    this.turn(head, yaw, 1 - share, P.tilt * w);
  }

  private turn(b: Object3D, yaw: number, k: number, tilt: number): void {
    tiltBone(b, UP, this.yaw * k);
    const a = yaw + this.yaw;
    tiltBone(b, _side.set(Math.cos(a), 0, -Math.sin(a)), -this.pitch * k);
    if (tilt !== 0) tiltBone(b, _side.set(Math.sin(a), 0, Math.cos(a)), tilt);
  }

  private lids(): void {
    const P = this.pose;
    if (P.shut < TENDER.shutAt) return;
    const lids = P.smile && this.smiles.length > 0 ? this.smiles : this.shuts.length > 0 ? this.shuts : this.smiles;
    if (lids.length === 0) return;
    for (const s of this.shuts) s.scale.setScalar(TENDER.hidden);
    for (const s of this.smiles) s.scale.setScalar(TENDER.hidden);
    for (const e of this.eyes) e.scale.setScalar(TENDER.hidden);
    for (const l of lids) l.scale.setScalar(1);
  }
}

// ---- where a hand lies -------------------------------------------------------------------------------------------

/** Heights the front of a body is measured at (of the 1 m model; the last ones are for ears and crests over a metre). */
const ROWS = 26;
const ROW_M = 0.05;
/** The strip down the middle a hand comes to (model units). */
const STRIP = 0.09;
/** What a hand does not rest on. */
const NOT_SKIN = /^(ear|horn|crest|ant|spark|fire|flame|puff|orb|wisp|wing|tail|jaw|tongue|eye|shut|happy|wince|pupil|star|leaf|twig|plume|tuft|whisker)/;

export interface CreatureTouch {
  /** the crown of the head: the bone it moves with, its place in that bone's space, and on the resting 1 m model */
  readonly bone: string;
  readonly local: Vector3;
  readonly y: number;
  readonly z: number;
  /** the front of the body (z of the resting 1 m model) per `ROW_M` of height, 0 where there is none */
  readonly front: Float32Array;
}

const TOUCH = new WeakMap<CreatureRigTemplate, CreatureTouch | null>();

/** Where a hand can lie on a rigged body, measured once on its rest pose; null when it has neither a head nor a body to touch. */
export function touchOf(t: CreatureRigTemplate): CreatureTouch | null {
  let r = TOUCH.get(t);
  if (r === undefined) TOUCH.set(t, (r = measure(t)));
  return r;
}

type Weights = { getComponent(i: number, k: number): number };
/** The bone a vertex follows most. */
function strongest(si: Weights, sw: Weights, i: number): number {
  let w = -1; let b = 0;
  for (let k = 0; k < 4; k++) { const x = sw.getComponent(i, k); if (x > w) { w = x; b = si.getComponent(i, k); } }
  return b;
}

function measure(t: CreatureRigTemplate): CreatureTouch | null {
  let found: SkinnedMesh | null = null;
  t.scene.traverse((n) => { if (found === null && (n as SkinnedMesh).isSkinnedMesh === true) found = n as SkinnedMesh; });
  if (found === null) return null;
  const mesh = found as SkinnedMesh;
  t.scene.updateMatrixWorld(true);
  const bones = mesh.skeleton.bones;
  const g = mesh.geometry; const n = g.getAttribute('position').count;
  const si = g.getAttribute('skinIndex'); const sw = g.getAttribute('skinWeight');
  // the head; a body without one is petted where most of it is
  const tally = new Map<string, number>();
  for (let i = 0; i < n; i++) { const name = bones[strongest(si, sw, i)]!.name; if (!NOT_SKIN.test(name)) tally.set(name, (tally.get(name) ?? 0) + 1); }
  const on = tally.has('head') ? 'head' : (tally.get('body') ?? 0) > 60 ? 'body' : [...tally].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (on === undefined) return null;
  const front = new Float32Array(ROWS);
  const v = new Vector3();
  const xs: number[] = [];
  let cx = 0; let zMin = Infinity; let zMax = -Infinity;
  for (let i = 0; i < n; i++) {
    const name = bones[strongest(si, sw, i)]!.name;
    mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
    // everything that sticks out in front keeps the trainer away, a horn too
    if (Math.abs(v.x) < 0.3) { const row = Math.floor(v.y / ROW_M); if (row >= 0 && row < ROWS && v.z > front[row]!) front[row] = v.z; }
    if (name !== on || NOT_SKIN.test(name)) continue;
    xs.push(v.x, v.y, v.z);
    cx += v.x; if (v.z < zMin) zMin = v.z; if (v.z > zMax) zMax = v.z;
  }
  if (xs.length < 9) return null;
  cx /= xs.length / 3;
  // the top of the head over its middle, a little toward the brow; the median, so one spike does not carry the hand
  const z0 = zMin + (zMax - zMin) * 0.55; const reach = Math.max(0.05, (zMax - zMin) * 0.22);
  const tops: number[] = [];
  for (let c = 0; c < 9; c++) {
    const x = cx + ((c % 3) - 1) * STRIP * 0.6; const z = z0 + (Math.floor(c / 3) - 1) * reach * 0.7;
    let y = -Infinity;
    for (let i = 0; i < xs.length; i += 3) if (Math.abs(xs[i]! - x) < STRIP * 0.5 && Math.abs(xs[i + 2]! - z) < reach * 0.6 && xs[i + 1]! > y) y = xs[i + 1]!;
    if (y > -Infinity) tops.push(y);
  }
  let y = 0;
  if (tops.length > 0) { tops.sort((a, b) => a - b); y = tops[tops.length >> 1]!; }
  else for (let i = 1; i < xs.length; i += 3) y = Math.max(y, xs[i]!);
  const bone = bones.find((b) => b.name === on)!;
  return { bone: on, local: bone.worldToLocal(new Vector3(cx, y, z0)), y, z: z0, front };
}

/** How far a body `k` metres tall sticks out in front below `upTo` metres (m). */
export function frontOf(t: CreatureTouch, k: number, upTo: number): number {
  let z = 0;
  for (let i = 0; i < ROWS && i * ROW_M * k < upTo; i++) z = Math.max(z, t.front[i]! * k);
  return z;
}

/**
 * Where a hand meets the front of a body `k` metres tall: as high as `upTo` (m) lets it, but rather lower than far back (a horn or a muzzle that keeps
 * the trainer away is what comes to the hand). Writes its height into `y` and how far in front of the feet it is into `z`.
 */
export function frontAt(t: CreatureTouch, k: number, upTo: number, out: { y: number; z: number }): void {
  let best = -Infinity; const near = frontOf(t, k, upTo + 0.1);
  for (let i = 0; i < ROWS; i++) {
    const y = (i + 0.5) * ROW_M * k; const z = t.front[i]! * k;
    if (y > upTo || z <= 0) continue;
    const s = y * 0.55 - Math.max(0, near - z - 0.12);
    if (s > best) { best = s; out.y = y; out.z = z; }
  }
}

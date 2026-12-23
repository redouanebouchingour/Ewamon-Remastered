/**
 * SPEC §10.7.7 / §10.7.11: a person's face in a cutscene. The sculpted people have joints for the eyes, the brows and the mouth, but the mouth
 * is a painted line, for most of them a smile: it can neither frown nor open. So while an actor plays in a scene their own mouth
 * is put away and a small mouth of this file's takes its place, on the same skeleton: two corners, an upper and a lower lip, teeth and a dark
 * inside. It lies on the person's own skin (measured from their head) and wears their own lip colour.
 *
 * Everything is in units of the head (`k`, the pipeline's sculpt unit on that person's head: the eyes stand 3.72 apart), so one table of
 * moods fits the child and the giant. No allocation per frame.
 */
import { Bone, BufferAttribute, BufferGeometry, InterleavedBuffer, InterleavedBufferAttribute, Matrix4, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three/webgpu';
import type { AnimationClip, Material, Object3D } from 'three/webgpu';
import type { ShapeTemplate } from './looks.js';
import type { StageMood } from './scenePlayer.js';

/** The numbers of a face, in head units and radians. The brows' and the eyes' are written for the left side. */
const F = Object.freeze({
  browY: 0, browTilt: 1, browIn: 2, eyeW: 3, eyeH: 4, eyeY: 5, eyeTilt: 6,
  /** half the mouth's width, how high its left and right corner stand over the middle, its height, the lips apart (up and down) */
  mouthW: 7, cornerL: 8, cornerR: 9, mouthY: 10, lipUp: 11, lipLow: 12,
  /** the head's own share of a mood (rad, forward) */
  head: 13,
});
export const FACE_SIZE = 14;
const face = (browY: number, browTilt: number, browIn: number, eyeW: number, eyeH: number, eyeY: number, eyeTilt: number, mouthW: number, cornerL: number, cornerR: number, mouthY: number, lipUp: number, lipLow: number, head: number): Float32Array =>
  Float32Array.of(browY, browTilt, browIn, eyeW, eyeH, eyeY, eyeTilt, mouthW, cornerL, cornerR, mouthY, lipUp, lipLow, head);
/** browTilt > 0 lifts the outer end (stern), < 0 the inner one (sorry); mouthW counts in the person's own width. */
export const MOODS: Readonly<Record<StageMood, Float32Array>> = Object.freeze({
  neutral: face(0, 0, 0, 1, 1, 0, 0, 0.86, 0.02, 0.0, 0, 0, 0, 0),
  glad: face(0.34, -0.08, 0, 1.02, 0.8, 0.12, 0, 1.16, 0.42, 0.4, 0.06, 0.05, 0.34, -0.05),
  worried: face(0.3, -0.5, -0.16, 1, 1.05, 0, -0.03, 0.74, -0.24, -0.1, 0.02, 0.02, 0.1, 0.03),
  stern: face(-0.42, 0.34, -0.22, 1, 0.74, -0.06, 0.06, 0.92, -0.15, -0.12, 0.04, 0, 0, 0.07),
  shocked: face(0.82, -0.1, 0, 1.07, 1.18, 0.04, 0, 0.6, -0.05, -0.05, -0.05, 0.26, 0.62, -0.05),
  sad: face(0.04, -0.46, -0.1, 0.98, 0.62, -0.26, -0.1, 0.78, -0.36, -0.32, 0.04, 0, 0, 0.13),
});
/** What an open mouth (0..1) adds: the lower lip falls, the upper one lifts a little, the corners come in. */
const TALK = Object.freeze({ low: 0.85, up: 0.15, narrow: 0.16, corner: -0.04, brow: 0.07 });
const GAZE = 0.2;          // how far the eyes slide on the face at most
const BLINK = Object.freeze({ everyS: [2.1, 3.6] as const, shutS: 0.17, twice: 0.18 });
const HIDDEN = 0.001;
const LIFT = 0.1;          // the lips lie this far over the skin

// ---- the mouth ----------------------------------------------------------------------------------------------------------

interface FaceShape { readonly mouth: MouthShape | null; readonly brows: readonly (BrowShape | null)[] }
/** A brow is a stiff stroke: points along it (from its joint, head units) and the brow's skin, so that a frown does not sink into the forehead. */
interface BrowShape { readonly pts: Float32Array; readonly skin: Float32Array; readonly x: number; readonly y: number; /** how high the stroke's middle lies over its joint */ readonly over: number }
interface MouthShape {
  readonly geometry: BufferGeometry;
  /** the rest places of the four bones (head frame, m): corner left, corner right, upper lip, lower lip */
  readonly at: readonly Vector3[];
  /** the person's own mouth: half its width, its middle, how high its corners stand, how open it is (head units) */
  readonly w: number; readonly x: number; readonly y: number; readonly corner: number; readonly open: number;
  /** the skin's height (z) over the grid of `surface` */
  readonly skin: Float32Array;
}
const GX = 9; const GY = 13; const X0 = -2; const Y0 = -2.1; const STEP_X = 0.5; const STEP_Y = 0.25;
const COLS = 14; const BROW_PTS = 7;
const ROWS: readonly { readonly low: number; readonly dy: number; readonly dz: number; readonly c: 'lip' | 'teeth' | 'dark' | 'tongue' }[] = [
  { low: 0, dy: 0.075, dz: 0, c: 'lip' }, { low: 0, dy: -0.075, dz: 0.02, c: 'lip' },
  { low: 0, dy: -0.06, dz: -0.02, c: 'teeth' }, { low: 0.3, dy: -0.02, dz: -0.02, c: 'teeth' },
  { low: 0.26, dy: -0.02, dz: -0.035, c: 'dark' }, { low: 0.7, dy: 0, dz: -0.035, c: 'dark' }, { low: 0.72, dy: 0, dz: -0.03, c: 'tongue' }, { low: 1, dy: 0.02, dz: -0.03, c: 'tongue' },
  { low: 1, dy: 0.045, dz: 0.015, c: 'lip' }, { low: 1, dy: -0.055, dz: 0, c: 'lip' },
];
const COLOUR = { teeth: [0.82, 0.82, 0.84], dark: [0.05, 0.01, 0.013], tongue: [0.27, 0.05, 0.05] } as const;
const SHAPES = new WeakMap<ShapeTemplate, FaceShape>();

const _v = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();

/** A person's face as sculpted, measured once per person. */
function shapeOf(t: ShapeTemplate, k: number): FaceShape {
  let s = SHAPES.get(t);
  if (s === undefined) { s = measureFace(t, k); SHAPES.set(t, s); }
  return s;
}

function measureFace(t: ShapeTemplate, k: number): FaceShape {
  const body = t.bodies[0]!; const g = body.geometry; const names = body.skeleton.bones.map((b) => b.name);
  const head = names.indexOf('head'); const mouth = names.indexOf('mouth');
  const P = g.getAttribute('position'); const J = g.getAttribute('skinIndex'); const W = g.getAttribute('skinWeight'); const C = g.getAttribute('color');
  if (head < 0 || g.index === null) return { mouth: null, brows: [null, null] };
  const n = P.count; const at = new Float32Array(n * 3); const own = new Int16Array(n);
  _m.multiplyMatrices(body.skeleton.boneInverses[head]!, body.bindMatrix);
  for (let i = 0; i < n; i++) {
    let j = 0; for (let q = 1; q < 4; q++) if (W.getComponent(i, q) > W.getComponent(i, j)) j = q;
    own[i] = J.getComponent(i, j);
    _v.fromBufferAttribute(P, i).applyMatrix4(_m); at[i * 3] = _v.x / k; at[i * 3 + 1] = _v.y / k; at[i * 3 + 2] = _v.z / k;
  }
  const X = (i: number): number => at[i * 3]!; const Y = (i: number): number => at[i * 3 + 1]!; const Z = (i: number): number => at[i * 3 + 2]!;
  /**
   * The skin round (x, y), under each point of a small grid. The head is a heap of surfaces (skin, a fringe over it, a beard), so it is followed
   * outward from the middle, where it lies at `z0`: each step takes the foremost surface that goes on from the last, or carries on flat.
   */
  const I = g.index;
  const skinOf = (x: number, y: number, z0: number): Float32Array => {
    const found: number[][] = Array.from({ length: GX * GY }, () => []);
    for (let q = 0; q < I.count; q += 3) {
      const a = I.getX(q); const b = I.getX(q + 1); const c = I.getX(q + 2);
      if (own[a] !== head || own[b] !== head || own[c] !== head) continue;
      const ax = X(a) - x; const ay = Y(a) - y; const bx = X(b) - x; const by = Y(b) - y; const cx = X(c) - x; const cy = Y(c) - y;
      if (Math.max(ax, bx, cx) < X0 || Math.min(ax, bx, cx) > -X0 || Math.max(ay, by, cy) < Y0 || Math.min(ay, by, cy) > Y0 + (GY - 1) * STEP_Y) continue;
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (area <= 1e-7) continue;                                // looks away from the front
      for (let r = Math.max(0, Math.ceil((Math.min(ay, by, cy) - Y0) / STEP_Y)); r < GY && Y0 + r * STEP_Y <= Math.max(ay, by, cy); r++) {
        for (let s = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - X0) / STEP_X)); s < GX && X0 + s * STEP_X <= Math.max(ax, bx, cx); s++) {
          const px = X0 + s * STEP_X; const py = Y0 + r * STEP_Y;
          const u = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area; const v = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area;
          if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
          found[r * GX + s]!.push(u * Z(a) + v * Z(b) + (1 - u - v) * Z(c));
        }
      }
    }
    const skin = new Float32Array(GX * GY).fill(Number.NaN); const mid = Math.round(-Y0 / STEP_Y) * GX + (GX - 1) / 2;
    const pick = (cell: number, from: number, back: number): number => { let z = Number.NEGATIVE_INFINITY; for (const q of found[cell]!) if (q > z && q < from + 0.4 && q > from - back) z = q; return Number.isFinite(z) ? z : from; };
    skin[mid] = pick(mid, z0, 0.6);
    for (const queue = [mid]; queue.length > 0;) {
      const c = queue.shift()!; const a = c % GX; const b = Math.floor(c / GX);
      for (const [q, on] of [[c - GX, b > 0], [c + GX, b < GY - 1], [c - 1, a > 0], [c + 1, a < GX - 1]] as const) {
        if (!on || !Number.isNaN(skin[q]!)) continue;
        skin[q] = pick(q, skin[c]!, 1.1); queue.push(q);
      }
    }
    return skin;
  };
  const brows = ['browL', 'browR'].map((name): BrowShape | null => {
    const j = names.indexOf(name); const mine: number[] = []; for (let i = 0; i < n; i++) if (own[i] === j) mine.push(i);
    if (j < 0 || mine.length < 6) return null;
    _v.setFromMatrixPosition(_n.copy(body.skeleton.boneInverses[j]!).invert().premultiply(body.skeleton.boneInverses[head]!)).divideScalar(k); const { x, y, z } = _v;
    mine.sort((a, b) => X(a) - X(b));
    const pts = new Float32Array(BROW_PTS * 3);
    for (let q = 0; q < BROW_PTS; q++) {
      const part = mine.slice(Math.floor((q * mine.length) / BROW_PTS), Math.max(1, Math.floor(((q + 1) * mine.length) / BROW_PTS)));
      pts[q * 3] = part.reduce((s, i) => s + X(i), 0) / part.length - x; pts[q * 3 + 1] = part.reduce((s, i) => s + Y(i), 0) / part.length - y; pts[q * 3 + 2] = part.reduce((s, i) => s + Z(i), 0) / part.length - z;
    }
    const m = Math.floor(BROW_PTS / 2) * 3;
    // the grid stands on the stroke itself, which may lie well above its joint
    const by = pts[m + 1]!; for (let q = 1; q < pts.length; q += 3) pts[q]! -= by;
    return { pts, x, y, skin: skinOf(x, y + by, pts[m + 2]! + z - 0.1), over: by };
  });
  return { brows, mouth: mouth < 0 ? null : measureMouth() };

  function measureMouth(): MouthShape | null {
    // the painted mouth: its middle column from the top down to the first gap (under it lies the shade of the lower lip)
    const mine: number[] = []; for (let i = 0; i < n; i++) if (own[i] === mouth) mine.push(i);
    if (mine.length < 6) return null;
    const x = (Math.min(...mine.map(X)) + Math.max(...mine.map(X))) / 2; const w = Math.max(...mine.map((i) => Math.abs(X(i) - x)));
    const mid = mine.filter((i) => Math.abs(X(i) - x) < 0.3 * w).sort((a, b) => Y(b) - Y(a));
    const top = Y(mid[0]!); let low = top;
    for (const i of mid) { const gap = low - Y(i); if (gap > 0.28 || (gap > 0.18 && top - low < 0.3)) break; low = Math.min(low, Y(i)); }
    const open = top - low > 0.35 ? top - low - 0.16 : 0;
    const y = open > 0 ? top - 0.08 : (top + low) / 2;
    const ends = mine.filter((i) => Math.abs(X(i) - x) > 0.85 * w && Y(i) > low - 0.5);
    const corner = ends.length === 0 ? 0 : ends.reduce((s, i) => s + Y(i), 0) / ends.length - y;
    const zMid = Math.max(...mid.map(Z)) - 0.08;
    let lip = [0.1, 0.016, 0.02]; let dark = 0.35;
    for (const i of mine) { if (Y(i) < low - 0.05) continue; const l = C.getX(i) + C.getY(i) + C.getZ(i); if (l < dark) { dark = l; lip = [C.getX(i) * 1.15, C.getY(i) * 1.15, C.getZ(i) * 1.15]; } }

    const skin = skinOf(x, y, zMid);

    // the mesh, shut: every row on the line, wide as the person's own mouth. Weights: the corners take over towards the ends
    const lips = [new Vector3(x + w, y, 0), new Vector3(x - w, y, 0), new Vector3(x, y, 0), new Vector3(x, y, 0)];
    for (const p of lips) p.z = skinAt(skin, p.x - x, 0) + LIFT;
    const pos: number[] = []; const col: number[] = []; const idx: number[] = []; const wgt: number[] = []; const tri: number[] = [];
    for (const row of ROWS) for (let c = 0; c <= COLS; c++) {
      const u = (c / COLS) * 2 - 1; const side = Math.abs(u) ** 2.4; const thin = row.c === 'lip' ? 0.45 + 0.55 * Math.sqrt(1 - Math.abs(u) ** 2.2) : 1 - side;
      pos.push(x + u * w, y + row.dy * thin, skinAt(skin, u * w, 0) + LIFT + row.dz);
      const paint = row.c === 'lip' ? lip : COLOUR[row.c]; col.push(paint[0]!, paint[1]!, paint[2]!, 0);
      idx.push(u >= 0 ? 0 : 1, 2, 3, 0); wgt.push(side, (1 - side) * (1 - row.low), (1 - side) * row.low, 0);
    }
    for (let r = 0; r < ROWS.length; r += 2) for (let c = 0; c < COLS; c++) { const a = r * (COLS + 1) + c; const b = a + COLS + 1; tri.push(b, b + 1, a + 1, b, a + 1, a); }
    return { geometry: peopleGeometry(pos.map((v) => v * k), col, idx, wgt, tri), at: lips.map((p) => p.multiplyScalar(k)), w, x, y, corner, open, skin };
  }
}

/** How far a brow has to come forward, moved by (dx, dy) and turned by `a`, so that none of it goes under the skin. */
function browOut(b: BrowShape | null, dx: number, dy: number, a: number): number {
  if (b === null) return 0.1;
  const c = Math.cos(a); const s = Math.sin(a); let out = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < b.pts.length; i += 3) {
    const x = b.pts[i]!; const y = b.pts[i + 1]!; const h = y + b.over;      // it turns about its joint
    out = Math.max(out, skinAt(b.skin, dx + x * c - h * s, dy + x * s + h * c - b.over) - skinAt(b.skin, x, y));
  }
  return Math.max(-0.12, out) + 0.09 * Math.min(1, Math.abs(dy) * 4 + Math.abs(a) * 6) + 0.12 * Math.min(1, Math.max(0, -dy) * 2);   // low, it lies over the lid
}

/** The skin's height at (x, y) from the mouth's middle (head units). */
function skinAt(skin: Float32Array, x: number, y: number): number {
  const u = Math.min(GX - 1.001, Math.max(0, (x - X0) / STEP_X)); const v = Math.min(GY - 1.001, Math.max(0, (y - Y0) / STEP_Y));
  const a = Math.floor(u); const b = Math.floor(v); const p = u - a; const q = v - b;
  const z0 = skin[b * GX + a]! * (1 - p) + skin[b * GX + a + 1]! * p; const z1 = skin[(b + 1) * GX + a]! * (1 - p) + skin[(b + 1) * GX + a + 1]! * p;
  return z0 * (1 - q) + z1 * q;
}

/** A geometry in the attribute formats of the people's GLBs, so it draws with the programs they already have. Bones 0..3 are the mouth's. */
function peopleGeometry(pos: readonly number[], col: readonly number[], idx: readonly number[], wgt: readonly number[], tri: readonly number[]): BufferGeometry {
  const n = pos.length / 3; const p = new Int16Array(n * 4); const m = new Int8Array(n * 4); const c = new Uint8Array(n * 4); const w = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let q = 0; q < 3; q++) p[i * 4 + q] = Math.round(pos[i * 3 + q]! * 32767);
    m[i * 4 + 2] = 127;
    for (let q = 0; q < 4; q++) c[i * 4 + q] = Math.round(Math.min(1, col[i * 4 + q]!) * 255);
    const a = Math.round(wgt[i * 4]! * 255); const b = Math.min(255 - a, Math.round(wgt[i * 4 + 1]! * 255));
    w[i * 4] = a; w[i * 4 + 1] = b; w[i * 4 + 2] = 255 - a - b;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new InterleavedBufferAttribute(new InterleavedBuffer(p, 4), 3, 0, true));
  g.setAttribute('normal', new InterleavedBufferAttribute(new InterleavedBuffer(m, 4), 3, 0, true));
  g.setAttribute('color', new BufferAttribute(c, 4, true));
  g.setAttribute('skinIndex', new BufferAttribute(Uint8Array.from(idx), 4));
  g.setAttribute('skinWeight', new BufferAttribute(w, 4, true));
  g.setIndex(new BufferAttribute(Uint16Array.from(tri), 1));
  g.name = 'ewa:scene-mouth';
  return g;
}

/** Frees a person's scene mouth (their template is going). */
export function disposeMouth(t: ShapeTemplate): void { SHAPES.get(t)?.mouth?.geometry.dispose(); SHAPES.delete(t); }

// ---- the face of one body ------------------------------------------------------------------------------------------------

interface Part { readonly joint: Object3D; readonly rest: Vector3 }

/** One body's face: its joints, its scene mouth, and how its own eyes shut. */
export class FaceRig {
  /** metres (of the 1 m tall body) per head unit */
  readonly k: number;
  readonly joints: readonly Object3D[];
  readonly mesh: SkinnedMesh | null;
  private readonly eyes: readonly Part[];
  private readonly brows: readonly Part[];
  private readonly mouth: Object3D | null;
  private readonly shape: MouthShape | null;
  private readonly forehead: readonly (BrowShape | null)[];
  private readonly lips: readonly Bone[];
  private readonly shutH: number;
  private readonly sink = new Vector3();
  /** The face at rest: the person's own mouth, in this file's numbers. */
  readonly rest: Float32Array;

  constructor(t: ShapeTemplate, bones: ReadonlyMap<string, Object3D>, body: SkinnedMesh, material: Material) {
    const part = (n: string): Part[] => { const j = bones.get(n); return j === undefined ? [] : [{ joint: j, rest: j.position.clone() }]; };
    this.eyes = [...part('eyeL'), ...part('eyeR')];
    this.brows = [...part('browL'), ...part('browR')];
    this.mouth = bones.get('mouth') ?? null;
    this.k = this.eyes.length === 2 ? Math.max(1e-4, Math.abs(this.eyes[0]!.rest.x - this.eyes[1]!.rest.x) / 3.72) : 0.0235;
    this.joints = [...this.eyes, ...this.brows].map((p) => p.joint).concat(this.mouth === null ? [] : [this.mouth]);
    this.shutH = shutEye(t.clips.find((c) => c.name === 'idle'), this.eyes[0]?.rest ?? null, this.sink);
    const head = bones.get('head');
    const shape = shapeOf(t, this.k);
    this.shape = head === undefined ? null : shape.mouth;
    this.forehead = shape.brows;
    this.lips = [];
    this.mesh = null;
    if (this.shape !== null && head !== undefined) {
      // the skeleton's spare entries (`evenSkeleton` repeats the root) lend the mouth its four bones, in a skeleton of the same length
      const lips = this.shape.at.map((at, i) => { const b = new Bone(); b.name = `scene_lip${i}`; b.position.copy(at); head.add(b); return b; });
      const list = body.skeleton.bones.slice(); const inverse = body.skeleton.boneInverses.map((m) => m.clone());
      lips.forEach((b, i) => { list[i] = b; inverse[i] = new Matrix4().makeTranslation(-b.position.x, -b.position.y, -b.position.z); });
      const mesh = new SkinnedMesh(this.shape.geometry, material);
      mesh.bind(new Skeleton(list, inverse), new Matrix4());
      mesh.name = 'ewa:scene-mouth';
      mesh.boundingSphere = new Sphere(new Vector3(0, 0.55, 0), 0.95);
      mesh.receiveShadow = true;
      mesh.visible = false;
      this.lips = lips;
      this.mesh = mesh;
    }
    this.rest = Float32Array.from(MOODS.neutral);
    if (this.shape !== null) { const s = this.shape; this.rest[F.mouthW] = 1; this.rest[F.cornerL] = this.rest[F.cornerR] = s.corner; this.rest[F.lipLow] = s.open; }
  }

  /** Lays the numbers `f` on the joints: `open` the mouth on top of the mood, `shut` the eyelids (0..1), `gx` / `gy` where the eyes slide (-1..1). */
  apply(f: Float32Array, open: number, shut: number, gx: number, gy: number): void {
    const { k } = this;
    for (let i = 0; i < this.eyes.length; i++) {
      const e = this.eyes[i]!; const o = i === 0 ? 1 : -1;
      const down = this.shutH < 1 ? smooth01((shut - 0.72) / 0.2) : 0;
      e.joint.position.set(e.rest.x + gx * GAZE * k, e.rest.y + (f[F.eyeY]! * (1 - shut) + gy * GAZE * 0.6) * k, e.rest.z).addScaledVector(this.sink, down);
      e.joint.rotation.set(0, 0, o * f[F.eyeTilt]!);
      const h = f[F.eyeH]!;
      e.joint.scale.set(f[F.eyeW]!, h + (this.shutH - h) * shut, 1);
    }
    const lift = f[F.browY]! + open * TALK.brow - 0.12 * shut;
    for (let i = 0; i < this.brows.length; i++) {
      const b = this.brows[i]!; const o = i === 0 ? 1 : -1;
      const out = browOut(this.forehead[i] ?? null, o * f[F.browIn]!, lift, o * f[F.browTilt]!);
      b.joint.position.set(b.rest.x + o * f[F.browIn]! * k, b.rest.y + lift * k, b.rest.z + out * k);
      b.joint.rotation.set(0, 0, o * f[F.browTilt]!);
      b.joint.scale.setScalar(1);
    }
    if (this.mouth === null) return;
    const s = this.shape;
    if (s === null || this.mesh === null) {                      // a body without a painted mouth to measure: the joint opens as it can
      this.mouth.scale.set(f[F.mouthW]! * (1 - TALK.narrow * open), 1 + (f[F.lipUp]! + f[F.lipLow]!) * 1.5 + 2 * open, 1);
      return;
    }
    this.mouth.scale.setScalar(HIDDEN);
    this.mesh.visible = true;
    const w = s.w * f[F.mouthW]! * (1 - TALK.narrow * open); const y = f[F.mouthY]!; const pull = TALK.corner * open;
    this.lip(0, w, y + f[F.cornerL]! + pull); this.lip(1, -w, y + f[F.cornerR]! + pull);
    const top = y + f[F.lipUp]! + TALK.up * open; const low = y - f[F.lipLow]! - TALK.low * open;
    this.lip(2, 0, top); this.lip(3, 0, low);
    // between the lips the skin (or a beard) bulges: an open mouth stands clear of it
    const a = this.lips[2]!.position; const b = this.lips[3]!.position; let out = 0;
    for (let i = 1; i < 4; i++) { const u = i / 4; out = Math.max(out, (skinAt(s.skin, 0, top + (low - top) * u) + 0.06) * k - (a.z + (b.z - a.z) * u - 0.035 * k)); }
    a.z += out; b.z += out;
  }

  /** The person's own mouth again. The joints are put back by the caller, who kept them. */
  release(): void { if (this.mesh !== null) this.mesh.visible = false; }

  dispose(): void {
    if (this.mesh === null) return;
    this.mesh.skeleton.dispose(); this.mesh.removeFromParent();
    for (const b of this.lips) b.removeFromParent();
  }

  private lip(i: number, x: number, y: number): void {
    const s = this.shape!;
    this.lips[i]!.position.set((s.x + x) * this.k, (s.y + y) * this.k, (skinAt(s.skin, x, y) + LIFT) * this.k);
  }
}

/** How this person's own blink leaves the eye (their idle clip): the share of its height, and in `sink` how far it goes behind the lid. */
function shutEye(idle: AnimationClip | undefined, rest: Vector3 | null, sink: Vector3): number {
  const scale = idle?.tracks.find((t) => t.name === 'eyeL.scale'); const move = idle?.tracks.find((t) => t.name === 'eyeL.position');
  if (scale === undefined || rest === null) return 0.07;
  let h = 1; for (let i = 1; i < scale.values.length; i += 3) h = Math.min(h, scale.values[i]!);
  if (move !== undefined) for (let i = 0; i < move.values.length; i += 3) { _v.set(move.values[i]!, move.values[i + 1]!, move.values[i + 2]!).sub(rest); if (_v.lengthSq() > sink.lengthSq()) sink.copy(_v); }
  return Math.min(h, 0.2);
}
const smooth01 = (x: number): number => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };

/** The mood's numbers on this body: the head's bow (rad) of a mood is `faceHead`. */
export const faceHead = (f: Float32Array): number => f[F.head]!;

/** Blinks of one actor: the `n`-th comes at its own time, the same on every client. */
export class Blinker {
  private left = 1.4;
  private t = -1;
  private n = 0;
  private seed = 0;
  start(seed: number): void { this.seed = seed >>> 0; this.n = 0; this.t = -1; this.left = 0.7 + 2 * this.roll(0); }
  /** The lids (0 open, 1 shut) after `dt` s. */
  step(dt: number): number {
    if (this.t < 0) {
      this.left -= dt;
      if (this.left > 0) return 0;
      this.t = 0; this.n++;
      this.left = this.roll(1) < BLINK.twice ? 0.09 : BLINK.everyS[0] + BLINK.everyS[1] * this.roll(2);
    } else this.t += dt;
    const u = this.t / BLINK.shutS;
    if (u >= 1) { this.t = -1; return 0; }
    return u < 0.35 ? smooth01(u / 0.35) : 1 - smooth01((u - 0.5) / 0.5);   // down fast, a moment shut, up slower
  }
  private roll(q: number): number {
    let h = Math.imul(this.seed ^ Math.imul(this.n * 4 + q + 1, 0x9e3779b1), 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
}

// Zenryu's rig: a white dragon martial artist in a wide fighting stance (the right fist raised under the chin, the
// left forearm folded across the chest), a shaggy mane (the locks hanging down the back sway as mane1), a thick tail
// curling up into a plume (tail1..tail5) and four wind rings that turn about their own axes (ring1..ring4). Numbers
// are scad/zenryu.scad's, placed with the same P(sheet x, z, depth) as the scad. Zenryu Majin reuses it
// (`zen({ majin: true })`, numbers from scad/zenryu_majin.scad): low fists, a golden mane and sparks instead of rings.
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, ell, inFrame, limb, pick, spike } from './lib/biped.mjs';
import { blinks, eyeKit } from './lib/face.mjs';
import { isAny, subFrame } from './lib/geo.mjs';

const DEG = Math.PI / 180;
const C30 = Math.cos(30 * DEG);
const S30 = Math.sin(30 * DEG);
/** scad P(): a front-sheet point (sx, z) d units behind the picture plane, in the scad frame. */
export const P = (s, z, d = 0) => [s * C30 - d * S30, s * S30 + d * C30, z - 0.17 * d];
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, k) => a.map((v) => v * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => mul(a, 1 / Math.hypot(...a));
const lerp = (a, b, t) => add(a, mul(sub(b, a), t));

// ---- arm aiming: the rest poses are asymmetric (a raised guard, a forearm across the chest), so mirrored template
// rotations do not read; poses are given as target directions for the upper arm and the forearm instead.
const matOf = (axis, ang) => {
  const [x, y, z] = axis; const c = Math.cos(ang); const s = Math.sin(ang); const t = 1 - c;
  return [[c + x * x * t, x * y * t - z * s, x * z * t + y * s], [y * x * t + z * s, c + y * y * t, y * z * t - x * s], [z * x * t - y * s, z * y * t + x * s, c + z * z * t]];
};
const mv = (M, v) => M.map((r) => dot(r, v));
const tr = (M) => M[0].map((_, i) => M.map((r) => r[i]));
/** The rotation taking direction a onto b, k of the way, as a matrix. */
const turn = (a, b, k = 1) => {
  const u = unit(a); const w = unit(b);
  const ax = cross(u, w); const n = Math.hypot(...ax);
  if (n < 1e-6) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return matOf(mul(ax, 1 / n), Math.atan2(n, dot(u, w)) * k);
};
/** OpenSCAD rotate([rx, ry, rz]) angles (Rz Ry Rx) of a rotation matrix. */
const euler = (M) => [Math.atan2(M[2][1], M[2][2]) / DEG, Math.asin(Math.max(-1, Math.min(1, -M[2][0]))) / DEG, Math.atan2(M[1][0], M[0][0]) / DEG];
/** { arm, fore } rotations that point the upper arm along `up` and the forearm along `fore` (k = share of the way). */
const aimArm = (A, up, fore, k = 1) => {
  const Ra = turn(sub(A.el, A.sh), up, k);
  const g = mv(tr(Ra), lerp(unit(mv(Ra, sub(A.wr, A.el))), unit(fore), k));
  const Rf = turn(sub(A.wr, A.el), g);
  return { arm: euler(Ra), fore: euler(Rf) };
};
const mirrorDir = ([x, y, z]) => [-x, y, z];

// ---- the two forms' numbers
const FUR = [0.94, 0.97, 0.98];
const RING_COLS = [[0.33, 0.94, 0.95], [0.10, 0.70, 0.73], [0.03, 0.49, 0.55]];

function geometry(majin) {
  if (!majin) {
    const SR = P(-5.8, 26.6, 1); const ER = P(-12.6, 23.4, -1.5); const WR = P(-10.6, 27.2, -4); const FR = P(-10.3, 29.1, -4.8);
    const SL = P(4.4, 25.4, 2.2); const EL = P(-3.2, 24.7, -4.4); const WL = P(-8.2, 23.8, -5.4);
    return {
      head: {
        at: P(-3.7, 32.0, -1.2), rz: -14, neck: P(-2.6, 29.4, -0.3),
        // skull, muzzle (two ends), chin, brow ridge, cheeks: [radii, centre] in the head frame
        prims: [[[2.9, 2.7, 2.6], [0, 0.3, 0.4]], [[2.0, 1.6, 1.5], [0, -1.8, -0.9]], [[1.15, 0.9, 0.95], [0, -3.9, -1.2]], [[1.6, 2.0, 0.8], [0, -2.4, -2.3]],
          [[2.8, 0.9, 0.65], [0, -2.0, 1.3]], [[1.3, 1.4, 1.35], [2.0, -1.3, -1.2]], [[1.3, 1.4, 1.35], [-2.0, -1.3, -1.2]]],
      },
      torso: { at: P(0, 23, 0.5), rz: 15, chest: [6.8, 4.3, 4.2], chestZ: 2.4, waist: [5.0, 3.7, 3.4], pec: [3.0, 1.4, 2.2], pecAt: [2.75, -3.25, 2.7], obl: [[1.3, 2.2, 2.6], [4.2, -1.5, -2.3]] },
      hips: { R: P(-4, 15.6, 0.2), L: P(1.8, 14.6, 0.5) },
      legR: [[[3.8, 3.8, 3.6], P(-4, 15.6, 0.2)], [[3.7, 3.4, 3.6], P(-9.6, 12.8, -1)], [[3.2, 3.0, 2.2], P(-8.9, 8.4, -1.2)], [[2.65, 2.65, 1.1], P(-9.5, 6.2, -1.2)]],
      legL: [[[3.9, 3.8, 3.8], P(1.8, 14.6, 0.5)], [[4.1, 3.6, 3.4], P(2.6, 10.6, 0.3)], [[3.5, 3.1, 2.3], P(3.8, 7.4, 0.4)], [[2.7, 2.7, 1.2], P(4.6, 5.9, 0.4)]],
      feet: { R: [P(-9.0, 0, -0.4), -55, 1.2], L: [P(5.6, 0, 0.2), 12, 1.3] },
      waist: [[[5.2, 4.4, 2.4], P(-1.4, 16.6, 0.5)], [[4.6, 4.0, 1.6], P(-1.4, 18.4, 0.5)], [[5.7, 4.75, 1.2], P(-1.6, 18.9, 0.5)]],
      knot: [P(-5.1, 18.5, -4.2), [[P(-5.2, 17.8, -4.3), P(-7.3, 11.7, -4.1), 1.15], [P(-4.6, 17.8, -4.4), P(-3.0, 12.0, -4.5), 1.0]]],
      arms: {
        R: { sh: SR, el: ER, wr: WR, hand: FR, shR: 2.6, r: [2.3, 2.1, 2.35, 2.15], handR: [2.1, 2.0, 2.2], fingers: true },
        L: { sh: SL, el: EL, wr: WL, hand: add(WL, [0, 0, -0.3]), shR: 2.0, r: [2.1, 1.6, 1.3, 2.2], handR: [1.7, 1.3, 2.3] },
      },
      tail: {
        pts: [P(0, 13, 3.5), P(4, 9.8, 4.5), P(8.5, 9.2, 4.5), P(12.3, 10.2, 4), P(13.8, 13.3, 3.5), P(13.9, 16.6, 3.5), P(13.6, 19.3, 3.5)],
        r: [3.0, 3.3, 3.6, 3.5, 3.0, 2.4, 2.0],
        // the plume: a brush arcing over (spine points [sx, z, d] with radii) and the strands off it [root sx, z, tip sx, z, width]
        plumeSpine: [[13.7, 19.6, 3.5], [13.0, 22.2, 3.4], [14.6, 23.5, 3.5], [16.6, 23.3, 3.6], [17.8, 21.6, 3.7], [17.9, 19.2, 3.8]],
        plumeR: [1.7, 2.1, 2.0, 1.9, 1.6, 1.1],
        plume: [[17.8, 19.6, 17.2, 15.9, 1.3], [16.9, 21.2, 15.6, 17.2, 1.4], [15.4, 22.0, 14.3, 18.6, 1.3], [18.2, 21.0, 19.0, 17.6, 1.2], [12.6, 22.4, 10.3, 22.7, 1.4],
          [12.9, 21.2, 11.4, 18.9, 1.3], [14.2, 24.2, 13.2, 25.3, 1.0], [16.8, 24.0, 18.6, 24.3, 1.0], [16.3, 20.4, 16.4, 16.4, 1.2]],
      },
      // the mane: [pp depth, ellipsoids [r, [sx, 0, z]]] for its masses on the head; the back mass and lock rows
      maneHead: [[4, [[[5.0, 3.0, 4.6], [-1.5, 0, 35.0]], [[5.4, 3.0, 4.8], [2.0, 0, 31.5]], [[3.2, 2.4, 3.4], [-6.6, 0, 34.0]]]],
        [3.6, [[[3.6, 2.8, 5.4], [6.0, 0, 27.0]], [[3.0, 2.4, 3.8], [7.6, 0, 24.4]], [[4.0, 2.8, 4.0], [3.5, 0, 31.0]]]]],
      maneBack: [6.2, [[[4.6, 1.5, 4.6], [3.6, 0, 29.0]], [[4.2, 1.4, 3.0], [2.8, 0, 34.0]], [[4.4, 1.4, 3.0], [3.0, 0, 22.5]], [[2.6, 1.4, 3.2], [8.2, 0, 26.0]]]],
      headLocks: baseHeadLocks(),
      backLocks: baseBackLocks(),
      mane1: P(3.0, 30.5, 6.6),
      rings: [[-0.8, 29.4, [3, -4, 0]], [-2.4, 21.2, [-3, 3, 0]], [-1.4, 14.8, [2, 4, 0]], [-2.0, 9.0, [-2, -3, 0]]]
        .map(([c, z, tilt]) => ({ at: add(P(c, z, 1), [0, 0, 0.17]), tilt })),
      eye: { at: [1.85, -2.4, 0.42], size: 0.7, yaw: 22, flat: 0.45 },
      eyes: 2,
      antlers: [[P(-6.0, 33.8, -0.6), P(-7.0, 36.4, -0.4), P(-6.8, 39.4, -0.2)], [P(-3.8, 34.0, -1.8), P(-1.8, 35.6, -1.0), P(0.0, 37.0, -0.2), P(1.4, 38.7, 0.4)]],
    };
  }
  return majinGeometry();
}
// The scad's fan of locks behind the head: tips [sx, z] round a centre, an outer and an inner layer. The upper tips
// ride the head; the ones hanging down the back (tips under z 30) are mane1.
const FAN_C = [3.0, 32.0];
const FAN = [[-2.6, 25.5], [-1.4, 21.4], [1.2, 19.6], [3.8, 18.6], [6.2, 19.0], [8.4, 20.2], [10.2, 22.4], [11.4, 25.4],
  [11.8, 28.6], [11.0, 31.6], [9.4, 34.4], [7.4, 37.2], [4.8, 39.2], [1.8, 39.9], [-1.2, 38.8]];
function fanLocks(low) {
  const out = [];
  const to = (t, k) => [FAN_C[0] + (t[0] - FAN_C[0]) * k, FAN_C[1] + (t[1] - FAN_C[1]) * k];
  FAN.forEach((t) => {
    if ((t[1] < 30) !== low) return;
    const b = to(t, 0.18);
    out.push([P(b[0], b[1], 6.6), P(t[0], t[1], 7.4), 2.7]);
  });
  for (let i = 0; i < FAN.length - 1; i++) {
    const t = [(FAN[i][0] + FAN[i + 1][0]) / 2, (FAN[i][1] + FAN[i + 1][1]) / 2];
    if ((t[1] < 30) !== low) continue;
    const b = to(t, 0.12); const q = to(t, 0.72);
    out.push([P(b[0], b[1], 7.2), P(q[0], q[1], 7.9), 2.0]);
  }
  return out;
}
/** The scad's front mane locks (the TIPS fan, its inner layer, the face tufts, the back of the crown, the upper fan). */
function baseHeadLocks() {
  const AN = [[-0.8, 33.2], [3.6, 30.0]];
  const TIPS = [
    [-9.9, 31.4, -1.2, 0], [-9.5, 34.3, -0.6, 0], [-8.3, 38.0, 0, 0], [-6.3, 39.6, 0.4, 0], [-3.4, 40.0, 0.8, 0],
    [-0.6, 38.9, 1, 0], [2.0, 39.6, 1.4, 0], [4.7, 38.2, 1.8, 0], [7.0, 35.7, 1.8, 0], [8.0, 32.3, 1.6, 1],
    [8.8, 29.2, 1.2, 1], [10.0, 26.5, 0.6, 1], [9.0, 23.6, 0, 1], [7.8, 22.4, -0.8, 1], [5.6, 22.4, -1.8, 1],
  ];
  const out = [];
  TIPS.forEach((t) => {
    const A = AN[t[3]];
    const b = [A[0] + (t[0] - A[0]) * 0.3, A[1] + (t[1] - A[1]) * 0.3];
    out.push([P(b[0], b[1], t[3] === 0 ? 0.6 : -1.6), P(t[0], t[1], t[3] === 0 ? Math.max(t[2], 0) + 1 : t[2] - 0.4), 2.6]);
  });
  for (let i = 0; i < TIPS.length - 1; i++) {
    const t = TIPS[i].map((v, j) => (v + TIPS[i + 1][j]) / 2);
    const A = AN[TIPS[i + 1][3]];
    out.push([P(A[0] + (t[0] - A[0]) * 0.22, A[1] + (t[1] - A[1]) * 0.22, -0.6), P(A[0] + (t[0] - A[0]) * 0.78, A[1] + (t[1] - A[1]) * 0.78, -0.1), 1.9]);
  }
  // the ruff on the far side of the face and the forehead lock between the antlers
  out.push([P(-6.0, 32.8, 0.6), P(-9.9, 33.8, 0.4), 1.2], [P(-6.2, 31.2, 0.4), P(-9.8, 30.9, 0.2), 1.2],
    [P(-5.8, 29.8, 0.2), P(-8.6, 28.4, -0.2), 1.0], [P(-4.6, 34.6, -0.6), P(-4.4, 39.2, -0.4), 1.2]);
  // the back of the crown
  for (let i = 0; i <= 4; i++) { const x = -5.4 + i * 2.5; out.push([P(x, 32.0, 7.0), P(x + 1.2, 39.6 - Math.abs(x + 0.5) * 0.18, 7.6), 1.8]); }
  return [...out, ...fanLocks(false)];
}
/** The scad's locks hanging down the back: the lower part of the fan. */
function baseBackLocks() {
  return fanLocks(true);
}

/** scad/zenryu_majin.scad's numbers. */
function majinGeometry() {
  const SR = P(-8.6, 24.8, 0.5); const ER = P(-10.8, 20.4, -0.5); const WR = P(-12.9, 19.4, -1.5); const FR = P(-14.6, 19.2, -2.2);
  const SL = P(4.6, 24.8, 1.5); const EL = P(6.2, 20.5, 0.5); const WL = P(5.0, 18.6, -2.0); const FL = P(2.9, 17.6, -3.2);
  const fingers = [1.15, 0.78, -1.3, 0.3, 0.85, -0.25, -1.15, -1.3];
  const AN = [[-3.0, 33.0], [2.2, 29.5], [-7.4, 30.5]];
  const TIPS = [
    [-10.5, 36.8, 0, 0], [-8.3, 39.8, 0.4, 0], [-5.6, 38.2, 0.6, 0], [-3.0, 40.0, 0.8, 0], [-0.5, 39.2, 1, 0],
    [2.9, 39.1, 1.4, 0], [5.6, 37.7, 1.6, 0], [6.9, 33.2, 1.6, 1], [7.8, 27.0, 1.0, 1], [8.1, 24.8, 0.4, 1],
    [7.4, 22.3, -0.4, 1], [5.0, 22.8, -1.4, 1], [2.4, 22.6, -2.2, 1], [0.0, 24.6, -2.6, 1], [-2.5, 23.4, -2.8, 1],
    [-11.2, 29.0, -1.2, 2], [-10.6, 24.0, -1.6, 2], [-8.4, 23.4, -2.2, 2], [-6.4, 23.4, -3.0, 2],
  ];
  const at = (A, t, k) => [A[0] + (t[0] - A[0]) * k, A[1] + (t[1] - A[1]) * k];
  const headLocks = [];
  // the crown flames stand upright off the head: [base sx, z, tip sx, z, width]
  const CROWN = [[-9.4, 30.6, -9.9, 37.2, 1.3], [-7.4, 32.4, -8.3, 39.8, 1.5], [-5.3, 33.4, -5.6, 38.2, 1.4], [-3.2, 33.8, -3.0, 40.0, 1.6],
    [-0.9, 33.8, -0.5, 39.2, 1.5], [1.5, 33.4, 2.9, 39.1, 1.5], [3.7, 32.4, 5.6, 37.7, 1.4], [5.0, 30.6, 7.0, 33.6, 1.2]];
  CROWN.forEach((c) => headLocks.push([P(c[0], c[1], 0.8), P(c[2], c[3], 1.2), c[4]]));
  TIPS.forEach((t) => {
    if (t[3] === 0) return;
    const b = at(AN[t[3]], t, 0.25);
    headLocks.push([P(b[0], b[1], t[2] + 0.8), P(t[0], t[1], t[2] - 0.4), 1.9]);
  });
  for (let i = 0; i <= 5; i++) {
    const t = TIPS[i].map((v, j) => (v + TIPS[i + 1][j]) / 2);
    headLocks.push([P(AN[0][0] + (t[0] - AN[0][0]) * 0.72, 32.6, 2.4), P(t[0], t[1] - 1.2, 2.8), 1.3]);
  }
  for (let i = 0; i < TIPS.length - 1; i++) {
    if (TIPS[i][3] !== TIPS[i + 1][3]) continue;
    const t = TIPS[i].map((v, j) => (v + TIPS[i + 1][j]) / 2);
    const A = AN[TIPS[i][3]];
    const b = at(A, t, 0.2); const q = at(A, t, 0.8);
    headLocks.push([P(b[0], b[1], TIPS[i][3] === 0 ? -0.4 : t[2] - 0.2), P(q[0], q[1], TIPS[i][3] === 0 ? 0 : t[2] - 0.6), 1.4]);
  }
  // the forelocks over the top of the forehead
  headLocks.push([P(-6.6, 33.6, -1.6), P(-8.3, 30.9, -2.6), 1.1], [P(-5.2, 33.9, -2.0), P(-6.2, 32.4, -3.3), 0.9],
    [P(-4.0, 33.9, -2.0), P(-3.4, 32.5, -3.2), 0.9], [P(-3.0, 33.4, -1.4), P(-1.9, 30.8, -2.2), 1.1]);
  for (const x of [-8, -4.5, -1, 2.5, 5.5]) headLocks.push([P(x, 34.5, 7), P(x + 1.6, 39.6 - Math.abs(x + 1.5) * 0.25, 7.4), 2.2]);
  const backLocks = [];
  for (const x of [-8.5, -5.5, -2.5, 0.5, 3.5, 6.5]) backLocks.push([P(x, 33.8, 7.3), P(x + 2.0, 26.0 + (x % 2), 7.9), 1.9]);
  for (const x of [-7, -4, -1, 2, 5]) backLocks.push([P(x, 29.5 + (x % 2), 7.0), P(x + 1.6, 21.0 + Math.abs(x % 3), 7.6), 1.9]);
  for (const x of [-6, -3, 0, 3]) backLocks.push([P(x, 25.5, 7.3), P(x + 1.2, 17.6 + Math.abs(x % 2), 7.8), 1.85]);
  // [sheet x, z, depth, scale, mirrored]: each spark's joint sits at the middle of its zigzag
  const SPARKS = [[-12.6, 26.6, -1, 1, 0], [7.0, 25.6, 1, 0.9, 1], [-13.4, 12.2, -1, 1, 1], [2.8, 12.0, -4.6, 0.9, 0], [1.6, 22.2, -5.2, 0.7, 1], [-2.6, 20.0, -5.4, 0.7, 0]];
  return {
    head: {
      at: P(-5, 30, -1), rz: 15, neck: P(-3.2, 27.6, 0),
      prims: [[[2.6, 2.7, 2.6], [0, 0.1, 0.2]], [[1.9, 1.5, 1.5], [0, -1.7, -1.1]], [[1.15, 0.85, 0.95], [0, -3.1, -1.55]], [[1.5, 1.9, 0.75], [0, -2.2, -2.4]],
        [[2.5, 0.8, 0.6], [0, -2.2, 1.15]]],
    },
    torso: { at: P(-2, 22.4, 0.5), rz: 25, chest: [7.4, 4.4, 4.4], chestZ: 2.2, waist: [5.4, 3.9, 3.4], pec: [3.3, 1.5, 2.4], pecAt: [3.0, -3.3, 2.6], obl: [[1.4, 2.3, 2.6], [4.6, -1.5, -2.4]] },
    hips: { R: P(-4.6, 15.2, 0.2), L: P(0.6, 14.4, 0.5) },
    legR: [[[3.8, 3.8, 3.6], P(-4.6, 15.2, 0.2)], [[3.7, 3.4, 3.6], P(-9.4, 12.4, -1)], [[3.2, 3.0, 2.2], P(-8.9, 8.4, -1.2)], [[2.65, 2.65, 1.1], P(-9.5, 6.1, -1.2)]],
    legL: [[[3.9, 3.8, 3.8], P(0.6, 14.4, 0.5)], [[4.1, 3.6, 3.4], P(1.4, 10.4, 0.3)], [[3.5, 3.1, 2.3], P(2.6, 7.4, 0.4)], [[2.7, 2.7, 1.2], P(3.3, 5.7, 0.4)]],
    feet: { R: [P(-9.0, 0, -0.4), -55, 1.2], L: [P(4.2, 0, 0.2), 12, 1.3] },
    waist: [[[5.4, 4.5, 2.4], P(-2, 16.2, 0.5)], [[4.9, 4.1, 1.6], P(-2, 17.9, 0.5)], [[6.0, 4.9, 1.2], P(-2, 18.3, 0.5)]],
    knot: [P(-5.2, 17.3, -4.4), [[P(-5.3, 16.6, -4.5), P(-7.0, 11.2, -4.3), 1.15], [P(-4.7, 16.6, -4.6), P(-3.4, 11.4, -4.7), 1.0]]],
    arms: {
      R: { sh: SR, el: ER, wr: WR, hand: FR, shR: 2.9, r: [2.6, 2.2, 2.1, 1.9], handR: [1.9, 1.8, 2.0], fingers, bicep: [[2.3, 2.1, 2.6], add(lerp(SR, ER, 0.5), P(-0.3, 0, -0.8))] },
      L: { sh: SL, el: EL, wr: WL, hand: FL, shR: 2.7, r: [2.5, 2.1, 2.0, 1.8], handR: [1.9, 1.8, 2.0], fingers, bicep: [[2.1, 2.0, 2.4], add(lerp(SL, EL, 0.5), P(0.3, 0, -0.8))] },
    },
    tail: {
      pts: [P(-1, 13, 3.5), P(3, 9.8, 4.5), P(7, 9.2, 4.5), P(10.3, 10.2, 4), P(11.3, 13.3, 3.5), P(11.3, 16.4, 3.5), P(11.5, 18.8, 3.5)],
      r: [3.0, 3.2, 3.4, 3.2, 2.7, 2.2, 1.9],
      plumeSpine: [[11.5, 18.9, 3.5], [10.6, 21.2, 3.4], [12.2, 22.7, 3.5], [14.2, 22.5, 3.6], [15.5, 20.8, 3.7], [15.6, 18.6, 3.8]],
      plumeR: [1.7, 2.1, 2.0, 1.9, 1.6, 1.1],
      plume: [[15.5, 19.0, 14.9, 14.9, 1.3], [14.6, 20.4, 13.3, 16.4, 1.4], [13.1, 21.2, 12.0, 17.8, 1.3], [15.9, 20.2, 16.7, 16.8, 1.2], [10.3, 21.6, 7.6, 21.6, 1.4],
        [10.6, 20.4, 8.4, 18.6, 1.3], [11.8, 23.4, 10.6, 24.4, 1.0], [14.4, 23.2, 16.4, 23.2, 1.0], [14.0, 19.6, 14.1, 15.6, 1.2]],
    },
    maneHead: [[4, [[[5.4, 3.0, 4.2], [-3.0, 0, 32.6]], [[5.2, 3.0, 4.6], [1.5, 0, 30.6]], [[3.0, 2.4, 4.4], [-8.8, 0, 31.0]]]],
      [3.6, [[[3.4, 2.8, 5.0], [5.4, 0, 27.0]], [[3.0, 2.4, 3.6], [6.6, 0, 24.4]], [[4.0, 2.8, 4.0], [2.0, 0, 30.0]]]],
      [2.4, [[[2.6, 2.4, 4.4], [-9.4, 0, 27.0]], [[2.2, 2.0, 2.4], [-9.8, 0, 24.6]]]]],
    maneBack: [6, [[[6.0, 1.6, 5.0], [-0.5, 0, 28.0]], [[5.4, 1.4, 3.6], [-0.5, 0, 21.0]]]],
    headLocks, backLocks,
    mane1: P(-0.5, 28, 6.5),
    sparks: SPARKS.map(([x, z, d, k, m]) => P(x + (m ? -1 : 1) * 0.35 * k, z + 1.5 * k, d)),
    sparkCols: [[0.33, 0.94, 0.95], [0.45, 0.52, 0.95]],
    eye: { at: [1.6, -2.05, 0.3], size: 0.62, yaw: 18, flat: 0.4 },
    eyes: 2,
    antlers: [[P(-3.0, 32.6, -0.6), P(-1.9, 34.2, 0), P(-0.9, 35.6, 0.6)], [P(-6.8, 32.8, -0.4), P(-7.4, 34.4, 0), P(-7.3, 35.4, 0.4)]],
  };
}

/** The scad's lock module as a test: base a, tip b, width w, widest k of the way. */
const lockT = (a, b, w, k = 0.4) => { const m = lerp(a, b, k); return any(limb(a, m, 0.75 * w, w), limb(m, b, w, 0.2)); };

export const tails = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'];

export function zen({ majin = false } = {}) {
  const G = geometry(majin);
  const HF = subFrame(G.head.at, [0, 0, G.head.rz]);
  const eyeL = { side: 'L', frame: HF, ...G.eye };
  const eyes = G.eyes === 2 ? [eyeL, { ...eyeL, side: 'R', at: [-G.eye.at[0], G.eye.at[1], G.eye.at[2]], yaw: -G.eye.yaw }] : [eyeL];
  const face = eyeKit({ eyes, skin: FUR });
  const A = G.arms;
  const T = G.tail;
  const rings = G.rings ?? [];
  const sparks = G.sparks ?? [];

  const joints = [
    { name: 'root', at: [0, 0, 0] },
    { name: 'legL', parent: 'root', at: G.hips.L },
    { name: 'legR', parent: 'root', at: G.hips.R },
    { name: 'body', parent: 'root', at: lerp(G.hips.L, G.hips.R, 0.5) },
    { name: 'head', parent: 'body', at: G.head.neck },
    { name: 'mane1', parent: 'body', at: G.mane1 },
    ...['L', 'R'].flatMap((S) => [
      { name: `arm${S}`, parent: 'body', at: A[S].sh },
      { name: `fore${S}`, parent: `arm${S}`, at: A[S].el },
      { name: `hand${S}`, parent: `fore${S}`, at: A[S].wr },
    ]),
    ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: T.pts[i] })),
    ...rings.map((r, i) => ({ name: `ring${i + 1}`, parent: 'root', at: r.at, rot: r.tilt })),
    ...sparks.map((p, i) => ({ name: `spark${i + 1}`, parent: 'root', at: p })),
    ...face.joints,
  ];

  // ---- parts: the scad's primitives, nearest wins
  const footTests = (S) => {
    const [at, rz, k] = G.feet[S];
    const f = subFrame([at[0], at[1], 0], [0, 0, rz], k);
    return any(inFrame(f, ell([2.4, 2.6, 1.6], [0, 0.6, 2.0])), inFrame(f, ell([2.0, 2.2, 0.9], [0, -0.6, 0.9])),
      ...[-1.5, 0, 1.5].flatMap((o) => [inFrame(f, limb([o, -0.2, 1.6], [o * 1.25, -2.4, 1.15], 0.95, 0.8)),
        inFrame(f, spike([o * 1.28, -2.7, 1.05], [o * 0.12, -1.25, -0.8], 0.78))]));
  };
  const legTests = (S) => {
    const L = G[`leg${S}`];
    return any(...L.map(([r, p]) => ell(r, p)), ...L.slice(0, -1).map(([r, p], i) => limb(p, L[i + 1][1], Math.min(r[0], r[1]), Math.min(L[i + 1][0][0], L[i + 1][0][1]))), footTests(S));
  };
  const TF = subFrame(G.torso.at, [0, 0, G.torso.rz]);
  const tt = G.torso;
  const torsoTests = any(
    inFrame(TF, ell(tt.chest, [0, 0, tt.chestZ])), inFrame(TF, ell(tt.waist, [0, 0, -3.0])),
    inFrame(TF, (c) => ell(tt.pec, tt.pecAt)([Math.abs(c[0]), c[1], c[2]])),
    inFrame(TF, (c) => ell(...tt.obl)([Math.abs(c[0]), c[1], c[2]])),
    ell([2.6, 2.5, 2.6], G.head.neck),
    ...G.waist.map(([r, p]) => ell(r, p)),
    ell([1.35, 0.9, 1.15], G.knot[0]), ...G.knot[1].map(([a, b, w]) => lockT(a, b, w, 0.5)),
  );
  const ppF = (d) => subFrame([-d * S30, d * C30, 0], [0, 0, 30]);
  const massTests = (list) => any(...list.flatMap(([d, es]) => es.map(([r, p]) => inFrame(ppF(d), ell(r, p)))));
  const headTests = any(
    ...G.head.prims.map(([r, p]) => inFrame(HF, ell(r, p))),
    inFrame(HF, (c) => ell([1.0, 0.8, 1.0], G.eye.at)(G.eyes === 2 ? [Math.abs(c[0]), c[1], c[2]] : c)),
    ...G.antlers.flatMap((ch) => ch.slice(1).map((p, i) => limb(ch[i], p, 0.6, 0.4))),
    massTests(G.maneHead),
    ...(G.headLocks ?? []).map(([a, b, w]) => lockT(a, b, w)),
  );
  const maneBackTests = any(massTests([G.maneBack]), ...(G.backLocks ?? []).map(([a, b, w]) => lockT(a, b, w)));
  const armTests = (S) => {
    const a = A[S];
    return [
      [`arm${S}`, any(ell([a.shR, a.shR, a.shR + 0.1], a.sh), limb(a.sh, a.el, a.r[0], a.r[1]), ...(a.bicep ? [ell(...a.bicep)] : []))],
      [`fore${S}`, limb(a.el, a.wr, a.r[2], a.r[3])],
      [`hand${S}`, any(ell(a.handR, a.hand), ...(a.fingers ? [0, 1, 2, 3].map((i) => {
        const f = a.fingers === true ? [1.25, 0.85, -1.45, 0.35, 0.95, -0.3, -1.25, -1.45] : a.fingers;
        const dz = f[0] - i * f[1];
        return limb(add(a.hand, P(f[2], dz + f[3], f[6])), add(a.hand, P(f[4], dz + f[5], f[7])), 0.5, 0.45);
      }) : []))],
    ];
  };
  const tailLinks = T.pts.slice(1).map((p, i) => [tails[Math.min(i, tails.length - 1)], limb(T.pts[i], p, T.r[i], T.r[i + 1])]);
  const plume = any(
    ...T.plumeSpine.slice(1).map((q, i) => limb(P(...T.plumeSpine[i]), P(...q), T.plumeR[i], T.plumeR[i + 1])),
    ...T.plume.map((t, i) => lockT(P(t[0], t[1], 3.2), P(t[2], t[3], 3.4 - i * 0.05), t[4], 0.3)),
  );
  const parts = [
    ['body', torsoTests],
    ['head', headTests],
    ['mane1', maneBackTests],
    ['legL', legTests('L')],
    ['legR', legTests('R')],
    ...armTests('L'), ...armTests('R'),
    ...tailLinks,
    ['tail5', plume],
  ];
  const ringFrames = rings.map((r) => subFrame(r.at, r.tilt));
  const assign = (c, rgb) => {
    if (rings.length && isAny(rgb, RING_COLS, 0.03)) {
      let b = 0; let bd = Infinity;
      ringFrames.forEach((f, i) => { const d = Math.abs(f.local(c)[2] - 0.4); if (d < bd) { bd = d; b = i; } });
      return `ring${b + 1}`;
    }
    if (sparks.length && isAny(rgb, G.sparkCols, 0.03)) {
      let b = 0; let bd = Infinity;
      sparks.forEach((p, i) => { const d = Math.hypot(...sub(c, p)); if (d < bd) { bd = d; b = i; } });
      return `spark${b + 1}`;
    }
    return pick(c, parts);
  };
  return { joints, parts, assign, face, G };
}

// ---- clip pieces
/** The wind rings turn about their own axes, whole turns per loop, alternate ones the other way. */
export const ringsTurn = (u, turns = 1) => Object.fromEntries([1, 2, 3, 4].map((i) => [`ring${i}`, { r: [0, 0, (i % 2 ? 1 : -1) * 360 * turns * u] }]));
// keep the old name for the clip tables
export const rings = ringsTurn;
const H32 = (n) => { let x = (n * 2654435761) >>> 0; x ^= x >>> 13; x = Math.imul(x, 1274126177) >>> 0; return (x & 0xffff) / 0xffff; };
/** The majin sparks flicker on counted beats (a whole number per loop so it closes). */
export const sparks = (u, steps, amp = 1, n = 4) => Object.fromEntries([...Array(n).keys()].map((i) => {
  const b = Math.floor(u * steps) % steps;
  return [`spark${i + 1}`, { s: Math.max(1e-4, (0.35 + 0.9 * H32(b * 7 + i * 31)) * amp), r: [0, 0, 40 * (H32(b * 3 + i) - 0.5)] }];
}));

export function clipsFor({ face, majin = false, G }) {
  const A = G.arms;
  const nSparks = (G.sparks ?? []).length;
  const fxSp = (u, steps, amp) => sparks(u, steps, amp, nSparks);
  const fx = majin
    ? { idle: (t, u) => fxSp(u, 24), walk: (t, u) => fxSp(u, 6), windup: (t, u) => fxSp(u, 4, 1.4), lunge: (t, u) => fxSp(u, 5, 1.6), hurt: (t, u) => fxSp(u, 4, 0.6),
      recoil: (t, u) => fxSp(u, 4, 0.8), faint: (t, u) => fxSp(u, 8, 1 - smooth(u / 0.7)), celebrate: (t, u) => fxSp(u, 8, 1.5), enter: (t, u) => fxSp(u, 6, smooth(u)),
      exit: (t, u) => fxSp(u, 4), idle_look: (t, u) => fxSp(u, 12) }
    : { idle: (t, u) => ringsTurn(u, 1), walk: (t, u) => ringsTurn(u, 1), windup: (t, u) => ringsTurn(u, 0.25), lunge: (t, u) => ringsTurn(u, 0.5), hurt: (t, u) => ringsTurn(u, 0.2),
      recoil: (t, u) => ringsTurn(u, 0.2), faint: (t, u) => ringsTurn(smooth(u), 0.3), celebrate: (t, u) => ringsTurn(u, 1), enter: (t, u) => ringsTurn(smooth(u), 1),
      exit: (t, u) => ringsTurn(u, 0.5), idle_look: (t, u) => ringsTurn(u, 1) };
  const fxOf = (name, u) => fx[name]?.(0, u) ?? {};

  // arm targets (scad directions): the right arm's straight punch, both arms raised in a V, both spread like wings
  const punch = aimArm(A.R, [0.22, -1, 0.12], [0.1, -1, 0.06]);
  const up = (S, k) => aimArm(A[S], S === 'L' ? [0.5, -0.15, 1] : [-0.5, -0.15, 1], S === 'L' ? [0.3, -0.2, 1] : [-0.3, -0.2, 1], k);
  const wide = (S, k) => aimArm(A[S], S === 'L' ? [1, 0.05, 0.3] : [-1, 0.05, 0.3], S === 'L' ? [1, -0.3, 0.6] : [-1, -0.3, 0.6], k);
  const armsOf = (f, k, extra = {}) => ({
    armL: { r: f('L', k).arm }, foreL: { r: f('L', k).fore }, armR: { r: f('R', k).arm }, foreR: { r: f('R', k).fore }, ...extra,
  });

  const base = bipedClips({
    face, tail: tails, hipH: 15, stride: 13, armSwing: majin ? 8 : 4, guard: !majin, hopScale: 0.5, cape: ['mane1'], droop: 0.6,
    punch, add: fx,
  });
  return {
    ...base,

    // battle / evolution: two hops, both fists thrown up in a wide V, happy eyes
    celebrate: {
      seconds: 0.6,
      pose: (t, u) => {
        const hp = Math.abs(Math.sin(TAU * u));
        const k = win(u, 0, 1, 0.15);
        const pump = Math.sin(TAU * 2 * u);
        return merge({
          root: { p: [0, 0, 1.2 * hp] },
          body: { p: [0, 0, 0.2 * hp], r: [-4 * hp, 0, 0] },
          head: { r: [-8 * k, 6 * pump * k, 0] },
          ...face.pose('happy'),
          ...armsOf(up, k),
          handL: { r: [0, 0, 0] }, handR: { r: [0, 0, 0] },
          legL: { r: [-6 * hp, -3 * hp, 0] }, legR: { r: [-6 * hp, 3 * hp, 0] },
          tail1: { r: [0, 0, 8 * pump] }, tail2: { r: [0, 0, 10 * pump] }, tail3: { r: [0, 0, 12 * pump] },
          mane1: { r: [6 + 5 * Math.abs(pump), 0, 0] },
        }, fxOf('celebrate', u));
      },
    },

    // recalled: a quick wave of the left fist overhead, happy eyes
    exit: {
      seconds: 0.35,
      pose: (t, u) => {
        const k = win(u, 0, 0.85, 0.2);
        const wv = Math.sin(TAU * 2 * u);
        const a = up('L', k);
        return merge({
          head: { r: [0, 0, 14 * k] },
          ...face.pose(u < 0.85 ? 'happy' : 'shut'),
          armL: { r: a.arm }, foreL: { r: add(a.fore, [0, 22 * wv * k, 0]) },
          tail1: { r: [0, 0, 6 * wv] },
        }, fxOf('exit', u));
      },
    },

    // fidget: the crane: one knee rises, the arms open wide like wings, it balances, then sets the foot down
    idle_crane: {
      seconds: 3,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.2, 1], [0.72, 1], [0.9, 0]]);
        const wob = Math.sin(TAU * 2 * u) * win(u, 0.25, 0.7, 0.05);
        return merge({
          root: { r: [0, 1.5 * wob, 0] },
          legL: { r: [-55 * on, 0, 0] },
          body: { r: [-2 * on, -3 * on + 1.5 * wob, 0] },
          head: { r: [-4 * on, 0, 6 * on] },
          ...face.pose('open', 0.45 * on + blinks(u, [[0.5, 0.55]])),
          ...armsOf(wide, on),
          tail1: { r: [-6 * on, 0, 4 * wob] },
        }, fxOf('idle', u));
      },
    },

    // fidget: a slow meditative breath, eyes shut, chest swelling; the wind (or the sparks) answers it
    idle_breath: {
      seconds: 3.2,
      pose: (t, u) => {
        const b = Math.sin(Math.PI * u) ** 2;
        return merge({
          body: { p: [0, 0, 0.3 * b], r: [-4 * b, 0, 0], s: [1 + 0.04 * b, 1 + 0.04 * b, 1] },
          head: { r: [-8 * b, 0, 0] },
          ...face.pose(b > 0.25 ? 'shut' : 'open'),
          armL: { r: [0, -6 * b, 0] }, armR: { r: [0, 6 * b, 0] },
          foreL: { r: [-6 * b, 0, 0] }, foreR: { r: [-6 * b, 0, 0] },
          mane1: { r: [-6 * b, 0, 0] },
        }, majin ? fxSp(u, 16, 0.6 + 0.9 * b) : ringsTurn(u, 2));
      },
    },
  };
}

const Z = zen();
export default rigDef({ joints: Z.joints, assign: Z.assign, extras: Z.face.extras, clips: clipsFor({ face: Z.face, G: Z.G }) });

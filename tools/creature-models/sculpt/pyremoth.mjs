// Pyremoth (Bug / Fire, Kindlegrub grown wings): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a plush moth that hangs upright in the air, all thick tan fur, its head sunk in a ragged collar; a dark mask that runs from eye to eye in a V, the slanted eyes in it
// glowing orange and yellow; two broad grey feathered feelers; a dark breastplate in chevrons down its front; dark little hands and feet with orange claws; a wisp of plum
// coloured fur at the hem behind; and four great wings of flame: red at their torn, hooked edges, orange, bright within, each with an eye of yellow in a brown ring. The back is plain
// fur. Scales of fire drift down under it.
// The stance is the game's: facing -Y, hovering (GROUND), the wings held open and only a little back, so they are never seen edge-on from the front.
//
// A wing is four flat skins on one curve, each with its own outline (`finOf`), so every colour ends in a clean line.
import { DEG, add, clamp, cone, cross, ell, field, mix, mul, placeAt, rng, sculpture, ss, unit } from '../src/sculpt.mjs';
import { clawHand, handAxes, limb } from './darkone.mjs';
import { finOf, inlay, outline, polyD } from './gnashfin.mjs';
import { eyesOn, lashes } from './grubolt.mjs';
import { SIDES, flameClump, sideOf, skinBy, snap } from './lib/kit.mjs';
import { glassEye, shag } from './lib/kit2.mjs';
import { skinOf } from './lib/skin.mjs';

export const GROUND = 1.2;
const RAMPS = {
  fur: [[0, '#50301c'], [0.25, '#865836'], [0.48, '#b87f50'], [0.7, '#d9a06a'], [0.88, '#edba86'], [1, '#f8d2a4']],
  dark: [[0, '#0e0c12'], [0.3, '#28242e'], [0.55, '#443e4a'], [0.8, '#686070'], [1, '#968c9c']],
  feeler: [[0, '#1a191c'], [0.3, '#3c3a3e'], [0.55, '#5c595c'], [0.8, '#827e80'], [1, '#aeaaaa']],
  wing: [[0, '#7c1c0e'], [0.22, '#bc3214'], [0.45, '#e2521e'], [0.7, '#f27428'], [1, '#ff9a3e']],
  lit: [[0, '#cc4c10'], [0.35, '#f07c18'], [0.7, '#fd9c26'], [1, '#ffbe44']],
  ring: [[0, '#2e100c'], [0.5, '#6a2c1e'], [1, '#9c4c30']],
  heart: [[0, '#e08a10'], [0.5, '#ffb81e'], [1, '#ffd64c']],
  eye: [[0, '#c8480a'], [0.35, '#f67c10'], [0.65, '#ffb41c'], [1, '#ffe07c']],
  claw: [[0, '#8c2c08'], [0.5, '#ee6a14'], [1, '#ffa040']],
  plum: [[0, '#3c1a30'], [0.4, '#7c3858'], [0.75, '#b85a80'], [1, '#e08cac']],
  ink: [[0, '#070609'], [0.6, '#1a171e'], [1, '#443c48']],
};
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const HEAD = [[ell([6.7, 5.9, 5.7], [0, -1.0, 26.6]), 0], [cone([0, -0.8, 31], [0.2, -0.6, 32.8], 1.4, 0.3), 1.6], [ell([5.6, 4.6, 4.0], [0, -1.8, 24.2]), 2.0]];
const face = skinOf(HEAD);
const ER = [1.75, 2.05];
export const EYES = eyesOn(face, 3.0, 26.6, { tilt: 30, flat: 0.45, k: -0.05 });
export const J = {
  body: [0, 0.4, 14.6], chest: [0, 0.4, 18.4], head: [0, -0.4, 22.6], eye: { L: EYES.L.at, R: EYES.R.at }, shoulder: lr([5.4, -1.6, 19.4]), elbow: lr([7.9, -2.8, 16.8]), wrist: lr([6.8, -5.4, 15.2]),
  wing: lr([3.6, 3.6, 20.6]), wing2: lr([3.4, 3.6, 17.6]), ant: lr([2.5, -1.6, 31.2]), ant2: lr([5.0, -1.2, 35.4]), leg: lr([2.7, -0.4, 11.2]), tail: [2.6, 3.8, 11.4],
  flakes: [[-6.4, -2.0, 6.6], [5.8, -1.0, 6.8], [-1.6, -2.4, 3.6], [8.6, 1.6, 4.2]],
};
export const HANDS = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); return [s, handAxes([-o * 0.3, -0.75, -0.6], [o * 0.55, -0.6, 0.6])]; }));
const one = (j) => () => [[j, 1]];
const furW = skinBy([['head', ell([6.6, 5.8, 5.2], [0, -1.0, 27.0])], ['chest', ell([6.6, 5.6, 2.8], [0, 0.4, 19.6])], ['body', ell([6.4, 5.4, 4.4], [0, 0.6, 13.4])]], 2.6);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(5120);
  const f = plush(S, R); mask(S, f); breast(S, f); for (const s of SIDES) { arm(S, s, R); leg(S, s); wings(S, s); feeler(S, s); } wisp(S, R); flakes(S);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

/** The fur: one soft body, broken by rows of flat locks that lie along it, the longest at the collar and the hem. */
function plush(S, R) {
  const f = field([-11, -9.6, 5.6], [11, 9.6, 34], 0.23); for (const [q, k] of HEAD) f.add(q, k);
  f.add(ell([6.9, 5.7, 5.0], [0, 0.5, 17.6]), 1.6); f.add(ell([6.5, 5.6, 4.6], [0, 0.9, 13.4]), 2.4); f.add(ell([7.3, 6.1, 2.6], [0, 0.0, 21.4]), 1.4);
  for (const s of SIDES) f.add(ell([ER[0] * 0.9, 0.4, ER[1] * 0.9], EYES[s].at, EYES[s].axes), 0.4);
  const j = (a) => (R() * 2 - 1) * a;
  S.surface('fur', f, { tris: 3600, crease: 1.1, ao: 0.35, error: 0.03, colour: 1.0, whole: true, skin: furW, paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.62 + 0.12 * n[2] - 0.5 * cav + 0.22 * (ridge - 0.25) - 0.1 * ss(0, -0.9, n[2]) + 0.03 * Math.sin(p[0] * 2.3 + 1.4 * Math.sin(p[2] * 1.1)) }) });
  /** One row of locks: [height, how many, half axes there, length, width, from and to in degrees (0 ahead), how far they lift, how much they splay, how far they stray]. */
  let c = 0; const row = (z, n, rx, ry, l, w, a0, a1, up, out, wild, tone = 0) => { for (let i = 0; i < n; i++) {
    const a = (mix(a0, a1, (i + 0.5) / n) + j(0.4 * (a1 - a0) / n)) * DEG; const x = Math.sin(a); const y = -Math.cos(a); const at = snap(f, [x * rx, y * ry, z + j(wild)]); const w0 = furW(add(at, [0, 0, -0.3 * l]));
    shag(S, `lock ${c++}`, f, { at, flow: [x * out + j(0.2), y * out + j(0.1), -1], L: l * (1 + j(0.3)), W: w * (1 + j(0.2)), n: 2 + (i % 2), R, m: 'fur', lift: up * (0.6 + 0.8 * R()), hug: 0.6, base: 0.62, tipS: 0.74, flank: 0.08, tone: tone + j(0.03), ao: 0.35, skin: () => w0 });
  } };
  row(30.4, 6, 4.6, 4.4, 3.4, 1.3, 70, 290, 0.25, 0.4, 0.9, -0.04); row(27.6, 9, 6.6, 5.8, 3.8, 1.35, 62, 298, 0.3, 0.35, 1.2, -0.02); row(24.6, 10, 6.9, 6.0, 4.0, 1.4, 54, 306, 0.4, 0.4, 0.9); row(18.0, 9, 6.8, 5.8, 4.4, 1.4, 48, 312, 0.35, 0.2, 1.2, -0.03); row(15.0, 9, 6.3, 5.5, 4.4, 1.4, 40, 320, 0.4, 0.15, 1.0, -0.02);
  row(22.6, 17, 7.1, 6.1, 4.4, 1.6, 0, 360, 1.0, 0.55, 0.5, 0.05); row(12.4, 13, 5.9, 5.3, 5.0, 1.6, 26, 334, 0.8, 0.12, 0.5, 0.02);
  return f;
}

/** The mask, from eye to eye in a V, and the eyes. */
function mask(S, f) {
  const M = outline([[[0, 25.9], [1.5, 27.0], [3.0, 28.9], [4.6, 29.7]], [[4.6, 29.7], [5.4, 28.6], [5.1, 26.4], [4.0, 24.7]], [[4.0, 24.7], [2.2, 23.9], [0.9, 23.2], [0, 22.4]], [[0, 22.4], [-0.9, 23.2], [-2.2, 23.9], [-4.0, 24.7]], [[-4.0, 24.7], [-5.1, 26.4], [-5.4, 28.6], [-4.6, 29.7]], [[-4.6, 29.7], [-3.0, 28.9], [-1.5, 27.0], [0, 25.9]]]); const sd = polyD(M);
  inlay(S, 'mask', f, [-6.6, -9, 21], [6.6, -1.4, 31], (p) => (p[1] > -1.6 ? 6 : sd(p[0], p[2])), { h: 0.15, by: 0.2, tris: 1100, skin: furW, paint: (p, n, { cav }) => ({ m: 'dark', s: 0.44 + 0.24 * n[2] - 0.4 * cav + 0.12 * ss(1.4, 0, Math.abs(p[0])) * ss(26, 23, p[2]) }) });
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const r = ER; glassEye(S, `eye ${s}`, E, o, { r, depth: 0.75, k: 0.92, lid: (x) => 1.45 + 0.3 * x, joint: `eye${s}`, rim: { m: 'ink', s: 0.1 }, layers: [
      { at: [0, 0], r, m: 'eye', s: (x, z) => mix(0.5, 0.1, ss(0.45, 0.95, Math.hypot(x / r[0], z / r[1]))), glow: 0.3, rings: 5 }, { at: [-0.15 * o, -0.1], r: [1.1, 1.4], m: 'eye', s: (x, z) => mix(0.86, 0.6, Math.hypot(x / 1.1, z / 1.4)), glow: 0.36, rings: 4 }, { at: [-0.35 * o, 0.42], r: [0.36, 0.42], m: 'eye', s: 1, glow: 0.4 },
    ] });
    lashes(S, { ...f, at: (...p) => f.at(...p) - 0.24 }, { ...E, s }, [r[0], r[1] * 0.75], { w: 0.32, m: 'eye', s: 0.3 });
  }
}

/** The breastplate: a dark wedge from the collar to the hem, in chevrons. */
function breast(S, f) {
  const sd = polyD(outline([[[-3.3, 20.6], [0, 19.6], [3.3, 20.6]], [[3.3, 20.6], [2.7, 16.6], [1.3, 12.4], [0, 9.6]], [[0, 9.6], [-1.3, 12.4], [-2.7, 16.6], [-3.3, 20.6]]]));
  inlay(S, 'breastplate', f, [-4.4, -9, 8.4], [4.4, -1, 22], (p) => (p[1] > -1.4 ? 6 : sd(p[0], p[2])), { h: 0.17, by: 0.3, tris: 800, skin: furW, paint: (p, n, { cav }) => { const t = (p[2] - 0.55 * Math.abs(p[0])) / 1.9; const q = t - Math.floor(t); return { m: 'dark', s: 0.36 + 0.26 * q + 0.14 * n[2] - 0.32 * ss(0.14, 0, q) - 0.3 * cav }; } });
}

function arm(S, s, R) {
  const o = sideOf(s); let q = null; limb(S, s, { a: J.shoulder[s], b: J.elbow[s], c: J.wrist[s], r: [2.3, 1.9, 1.35], base: 'chest', inner: 5.2, m: 'fur', tone: 0.6, tris: 460, prims: (f) => { q = f; } });
  [[7.8, -1.2, 19.4, 0.4, 0.1, 3.4, 1.4], [6.4, -3.6, 19.0, 0.2, -0.5, 3.2, 1.3], [8.6, -3.0, 18.2, 0.4, -0.2, 2.8, 1.2], [7.4, -0.6, 17.4, 0.2, 0.5, 3.0, 1.3], [8.8, -2.2, 16.6, 0.4, 0.2, 2.4, 1.1], [7.6, -4.6, 17.2, 0.1, -0.6, 2.4, 1.1]].forEach(([x, y, z, dx, dy, L, W], i) => { const far = i > 2 ? `fore${s}` : `arm${s}`; shag(S, `sleeve ${s}${i}`, q, { at: [x * o, y, z], flow: [dx * o, dy, -1], L, W, n: 2, R, m: 'fur', lift: 0.6, hug: 0.55, base: 0.58, tipS: 0.84, flank: 0.14, ao: 0.35, skin: one(far) }); });
  clawHand(S, s, { at: J.wrist[s], axes: HANDS[s], k: 1.05, palm: [1.45, 1.6, 1.0], r: [0.62, 0.55, 0.42], fingers: [[[0.95, 1.6, 0.2], [1.2, 2.5, 0.25], [1.2, 3.1, -0.1]], [[0, 1.8, 0.2], [0, 2.8, 0.25], [0, 3.4, -0.1]], [[-0.95, 1.6, 0.2], [-1.2, 2.4, 0.25], [-1.2, 3.0, -0.1]]], m: 'dark', tone: 0.5, claw: 'claw', clawS: 0.55, long: 1.1, fat: 1.15, tris: 480 });
}
function leg(S, s) {
  const o = sideOf(s); const a = J.leg[s]; const q = field([a[0] - 3, a[1] - 4, 5.6], [a[0] + 3, a[1] + 3, 14], 0.18); const c = [a[0] + 0.2 * o, a[1] - 0.7, 8.2]; q.add(cone(a, c, 1.75, 1.35)); q.add(ell([1.5, 1.8, 1.1], add(c, [0, -0.5, -0.4])), 0.5); const T = [-0.95, 0, 0.95].map((x) => add(c, [x, -1.5 + 0.3 * Math.abs(x), -0.8])); for (const t of T) q.add(cone(add(c, [0, -0.6, -0.4]), t, 0.8, 0.6), 0.15);
  S.surface(`leg ${s}`, q, { tris: 420, crease: 0.6, ao: 0.4, whole: true, skin: one(`leg${s}`), paint: (p, n, { cav }) => ({ m: 'dark', s: 0.48 + 0.2 * n[2] - 0.5 * cav }) });
  T.forEach((t, i) => S.sweep(`toe claw ${s}${i}`, { pts: [add(t, [0, 0.2, 0.1]), add(t, [0.1 * (i - 1), -0.7, -0.4]), add(t, [0.15 * (i - 1), -0.9, -1.5])], seg: 4, sides: 6, up: [0, -1, 0.4], caps: false, whole: true, ao: 0.2, width: (u) => 0.56 * (1 - u ** 1.7) + 0.02, paint: ({ t: u, top }) => ({ m: 'claw', s: 0.5 + 0.2 * top + 0.2 * u }), skin: one(`leg${s}`) }));
}

// ---- the wings: outlines in a wing's own plane, x out from the shoulder, y up -----------------------------------------------------

const UPPER = outline([
  [[-1.2, -1.8], [3.0, -1.0], [6.6, 0.2], [10.0, 0.6]], [[10.0, 0.6], [10.2, 1.8], [11.4, 2.9], [13.6, 3.2]], [[13.6, 3.2], [13.0, 4.4], [13.5, 5.8], [16.0, 7.0]], [[16.0, 7.0], [14.9, 7.8], [15.0, 9.4], [17.6, 11.4]], [[17.6, 11.4], [16.0, 11.6], [15.6, 12.8], [17.8, 15.6]], [[17.8, 15.6], [16.4, 15.4], [16.2, 16.6], [17.9, 18.8], [17.6, 21.4]],
  [[17.6, 21.4], [16.4, 19.4], [13.6, 18.0], [11.2, 17.2]], [[11.2, 17.2], [11.0, 18.4], [9.8, 19.8]], [[9.8, 19.8], [9.4, 17.8], [7.6, 16.2], [6.0, 15.4]], [[6.0, 15.4], [5.6, 16.6], [4.6, 17.0]], [[4.6, 17.0], [4.2, 14.8], [2.2, 11.8], [0.2, 7.6], [-1.2, 3.4], [-1.2, -1.8]],
], 4);
const UPPER_IN = outline([[[0.4, 0.6], [4.0, 0.8], [7.6, 1.8], [11.0, 3.9]], [[11.0, 3.9], [11.0, 5.4], [13.4, 7.6]], [[13.4, 7.6], [12.8, 9.2], [14.7, 12.0]], [[14.7, 12.0], [13.4, 12.8], [14.2, 16.4]], [[14.2, 16.4], [12.0, 14.8], [9.6, 14.8]], [[9.6, 14.8], [8.6, 13.4], [6.2, 12.9]], [[6.2, 12.9], [4.0, 10.8], [1.8, 6.4], [0.4, 0.6]]], 4);
const LOWER = outline([
  [[-1.2, 1.6], [3.2, 2.2], [7.0, 1.6], [10.4, -0.4]], [[10.4, -0.4], [10.0, -1.6], [11.0, -2.6], [12.8, -3.0]], [[12.8, -3.0], [12.0, -4.4], [12.4, -5.8], [14.2, -7.4]], [[14.2, -7.4], [12.8, -7.8], [12.8, -9.4], [14.4, -11.4], [14.2, -14.2]], [[14.2, -14.2], [12.8, -12.4], [10.8, -11.8]], [[10.8, -11.8], [10.4, -12.8], [9.2, -13.2]], [[9.2, -13.2], [9.0, -11.6], [7.4, -10.6]], [[7.4, -10.6], [6.8, -11.6], [5.6, -11.6]], [[5.6, -11.6], [4.8, -9.0], [2.0, -5.4], [-1.2, -1.8]], [[-1.2, -1.8], [-1.2, 1.6]],
], 4);
const LOWER_IN = outline([[[0.4, 0.4], [4.0, 0.7], [7.6, -0.4], [9.6, -2.0]], [[9.6, -2.0], [9.4, -3.6], [11.4, -5.6]], [[11.4, -5.6], [10.6, -7.2], [11.8, -10.4]], [[11.8, -10.4], [9.8, -9.6], [7.8, -9.8]], [[7.8, -9.8], [6.0, -7.8], [3.0, -4.2], [0.4, 0.4]]], 4);
const oval = ([cx, cy], [a, b], deg, k = 1) => Array.from({ length: 32 }, (_, i) => { const t = (i / 32) * Math.PI * 2; const x = Math.cos(t) * a * k; const y = Math.sin(t) * b * k; const c = Math.cos(deg * DEG); const q = Math.sin(deg * DEG); return [cx + x * c - y * q, cy + x * q + y * c]; });
function wings(S, s) {
  const o = sideOf(s);
  for (const [nm, P, IN, spot, r, deg, root, back, lift, T] of [['wing', UPPER, UPPER_IN, [7.6, 7.6], [2.3, 3.3], -34, J.wing[s], 0.34, 0.1, [900, 460]], ['wing2', LOWER, LOWER_IN, [6.9, -4.6], [1.9, 2.6], 40, J.wing2[s], 0.22, -0.04, [760, 400]]]) {
    const x = unit([o, back, 0]); const y = unit([o * 0.06, lift, 1]); const z = cross(x, y); const skin = one(`${nm}${s}`); const f = Math.sign(z[1]) * -1;   // which way the plane's z looks
    const camber = (u, v) => f * -(0.016 * u * u + 0.004 * v * v); const flow = (p) => Math.atan2(p[1] - (nm === 'wing' ? -3 : 3), p[0] + 3); const K = 1.04;
    const pl = placeAt(root, [x, cross(z, x), z], K);
    const fin = (name, poly, th, tris, h, paint, rim = 0.1) => finOf(S, `${name} ${s}`, { poly, T: th, rim, soft: 1.6, camber, place: pl, h, tris, skin, paint });
    fin(nm, P, 0.24, T[0], 0.2, (p, n, { e }) => { const a = flow(p); return { m: 'wing', s: 0.36 + 0.4 * ss(0, -2.6, e) + 0.07 * Math.sin(a * 26 + 0.4 * p[0]) - 0.16 * ss(-0.5, 0, e), glow: 0.08, ao: 0.2 }; });
    fin(`${nm} lit`, IN, 0.36, T[1], 0.2, (p, n, { e }) => { const a = flow(p); return { m: 'lit', s: 0.34 + 0.42 * ss(0, -1.7, e) + 0.06 * Math.sin(a * 30 + 1), glow: 0.16, ao: 0.1 }; }, 0.14);
    fin(`${nm} ring`, oval(spot, r, deg), 0.5, 300, 0.13, () => ({ m: 'ring', s: 0.5, ao: 0.1 }), 0.2); fin(`${nm} heart`, oval(spot, r, deg, 0.68), 0.66, 220, 0.13, (p) => ({ m: 'heart', s: 0.92 - 0.4 * Math.hypot((p[0] - spot[0]) / r[0], (p[1] - spot[1]) / r[1]), glow: 0.26, ao: 0 }), 0.26);
  }
}

/** A feeler: a broad feather with a dark rib, its web combed towards the tip. */
const LEAF = outline([[[-0.35, -1.6], [-1.6, 1.0], [-2.3, 4.2], [-1.9, 7.0]], [[-1.9, 7.0], [-1.2, 7.4], [-1.4, 8.6]], [[-1.4, 8.6], [-0.7, 9.6], [0.4, 11.4]], [[0.4, 11.4], [1.7, 9.2], [2.2, 6.6]], [[2.2, 6.6], [1.7, 5.8], [2.3, 4.6]], [[2.3, 4.6], [1.9, 1.6], [0.35, -1.6]], [[0.35, -1.6], [-0.35, -1.6]]], 4);
function feeler(S, s) {
  const o = sideOf(s); const y = unit([o * 0.52, 0.06, 0.85]); const z = unit([o * 0.12, -1, 0.12]); const x = cross(y, z); const P = placeAt(J.ant[s], [mul(x, o), y, mul(cross(mul(x, o), y), 1)], 1.0); const dir = unit(y);
  finOf(S, `feeler ${s}`, { poly: LEAF, T: 0.42, rim: 0.12, soft: 1.0, camber: (u, v) => 0.02 * v * v * (P.n([0, 0, 1])[1] < 0 ? 1 : -1), place: P, h: 0.16, tris: 460, skin: (p) => { const t = (p[0] - J.ant[s][0]) * dir[0] + (p[1] - J.ant[s][1]) * dir[1] + (p[2] - J.ant[s][2]) * dir[2]; const k = ss(3.4, 6.4, t); const h = ss(0.6, -0.8, t); return [['head', h], [`ant${s}`, (1 - h) * (1 - k)], [`ant2${s}`, (1 - h) * k]]; }, paint: (p, n, { e, cav }) => { const t = (p[1] - 0.8 * Math.abs(p[0])) / 1.5; const q = Math.abs(t - Math.floor(t) - 0.5) * 2; const rib = ss(0.34, 0.16, Math.abs(p[0])); return { m: 'feeler', s: 0.56 - 0.34 * rib - 0.14 * ss(0.75, 1, q) + 0.14 * ss(-0.6, 0, e) - 0.3 * cav }; } });
}

/** The wisp of plum fur at the hem behind, to its left. */
function wisp(S, R) { for (const [i, [x, y, z, dx, dy, L, W]] of [[2.4, 4.6, 11.8, 0.5, 0.5, 7.0, 1.7], [4.2, 3.4, 11.8, 0.9, 0.3, 6.0, 1.4], [1.0, 5.0, 11.4, 0.1, 0.6, 5.4, 1.4]].entries()) flameClump(S, `wisp ${i}`, { root: [x, y, z], dir: unit([dx * 0.5, dy, -1]), end: unit([dx, dy * 0.6, -0.8]), out: unit([dx, dy, 0.4]), L, W, m: 'plum', base: 0.3, hook: [0.6, 0.2, 0.2], skin: one('tail') }, R, 2); }

/** Scales of fire that fall from the wings. */
function flakes(S) { J.flakes.forEach((p, i) => { const a = i * 1.7; const d = [0.5 * Math.cos(a), 0.2, 0.85]; const r = [1.05, 1.1, 1.0, 0.85][i]; S.sweep(`flake ${i}`, { pts: [add(p, mul(d, -1.7 * r)), p, add(p, mul(d, 1.7 * r))], seg: 6, sides: 6, up: [0, -1, 0.2], round: 0.6, ao: 0, occludes: false, whole: true, caps: false, width: (t) => 0.95 * r * Math.sin(Math.PI * clamp(0.04 + 0.92 * t)) ** 0.8, thick: 0.4 * r, paint: ({ side, t }) => ({ m: 'lit', s: 0.78 - 0.5 * Math.abs(side) ** 2 - 0.2 * Math.abs(2 * t - 1), glow: 0.24 }), skin: one(`flake${i + 1}`) }); }); }
export default { build, J, GROUND };

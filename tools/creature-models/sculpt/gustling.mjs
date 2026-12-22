// Gustling (Flying, Puffinch grown upright, on its way to Galeforth): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a round tan head on a pear of a body; the cream mask with its two lobes and the point between them, tall brown eyes with one
// tall glint, a small orange beak; a long cream plume off the crown that curls over like a question mark; a jagged red ruff, its longest points on
// the breast; a cream belly between two big folded wings that wrap its sides and end in fingers with a dark red band; thin orange legs; two long
// tan streamers for a tail, each ending in a red leaf. The back is plain tan.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, drape, sideOf, snap } from './lib/kit.mjs';

const RAMPS = {
  tan: [[0, '#5e2c0a'], [0.22, '#965014'], [0.45, '#cc7a28'], [0.65, '#e89640'], [0.85, '#f8ae58'], [1, '#ffcc8a']],
  cream: [[0, '#965a26'], [0.3, '#d8964c'], [0.6, '#f8c87e'], [0.85, '#ffdc9e'], [1, '#ffecc2']],
  red: [[0, '#4c0e08'], [0.3, '#8e2212'], [0.6, '#cc3a1c'], [0.85, '#ee5c34'], [1, '#ff8c62']],
  band: [[0, '#4a160c'], [0.5, '#8c3420'], [1, '#b4523a']],
  beak: [[0, '#8a3006'], [0.4, '#dc6410'], [0.75, '#ff8c22'], [1, '#ffbc6c']],
  foot: [[0, '#7a2c06'], [0.4, '#cc5c10'], [0.75, '#f8862a'], [1, '#ffb870']],
  iris: [[0, '#1c0c06'], [0.4, '#4a2616'], [0.75, '#7e4a2c'], [1, '#bc7e4c']],
  mouth: [[0, '#3c0c0a'], [0.5, '#a8382c'], [1, '#f08a74']],
  ink: [[0, '#0e0a0a'], [1, '#3c2a22']],
  white: [[0, '#e8e0d8'], [1, '#ffffff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const C = [0, -0.6, 26.4]; const R0 = [7.5, 7.0, 7.0];
export const J = {
  body: [0, 0.4, 9.0], head: [0, -0.2, 20.4], jaw: [0, -6.6, 22.2], hip: lr([3.2, 0.2, 8.4]), knee: lr([3.5, -1.0, 5.2]), ankle: lr([3.6, 0.2, 2.2]),
  wing: lr([7.2, 0.4, 17.0]), wing2: lr([9.6, -1.6, 11.0]), plume: [[0.4, 0.2, 32.4], [3.2, 1.0, 36.6], [0.2, -0.6, 39.4]],
  fan: lr([4.4, 0.6, 16.4]), fan2: lr([5.7, 0.6, 16.7]),
  a: [[2.2, 7.2, 10.8], [8.0, 10.6, 13.2], [13.6, 11.4, 12.0]], b: [[1.6, 7.4, 9.6], [6.4, 11.4, 9.6], [10.8, 12.8, 7.0]],
};
/** The front of an ellipsoid (centre C, radii R) at (x, z), pushed out by `k`: the point and the way out. */
const faceAt = (C, R, x, z, k = 0) => { const q = Math.max(0.05, 1 - ((x - C[0]) / R[0]) ** 2 - ((z - C[2]) / R[2]) ** 2); const y = C[1] - R[1] * Math.sqrt(q); const n = unit([(x - C[0]) / R[0] ** 2, (y - C[1]) / R[1] ** 2, (z - C[2]) / R[2] ** 2]); return { p: add([x, y, z], mul(n, k)), n }; };
/** An eye's frame on it: x across, y into the head, z up along the face; `tilt` (degrees) raises the outer corner, `flat` turns it to the front. */
const eyeAt = (C, R, x, z, { tilt = 0, k = -0.1, flat = 0.5 } = {}) => Object.fromEntries(SIDES.map((s) => {
  const o = sideOf(s); const f = faceAt(C, R, o * x, z, k); const y = mul(unit([f.n[0] * (1 - flat * 0.5), f.n[1], f.n[2] * flat]), -1); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const c = Math.cos(o * tilt * DEG); const q = Math.sin(o * tilt * DEG);
  return [s, { at: f.p, axes: [add(mul(x0, c), mul(z0, q)), y, add(mul(z0, c), mul(x0, -q))] }];
}));
/** The opened wing waits inside the body at this share of its size; the rig grows it out as the folded one shrinks away. */
export const FAN = 0.2;
export const EYES = eyeAt(C, R0, 3.5, 25.8, { k: 0.5, flat: 0.45 });
J.eye = { L: EYES.L.at, R: EYES.R.at };

const headW = () => [['head', 1]]; const bodyW = () => [['body', 1]];
/** The mask's outline on the head, in units along the skin: negative inside. Two lobes, a point between them, open at the throat. */
function mask(x, y, z) { const a = Math.atan2(x, -(y - C[1])) * 7; const lobe = Math.hypot((Math.abs(a) - 3.4) / 4.5, (z - 25.6) / 4.7) - 1; const chin = Math.hypot(a / 6.4, (z - 21.0) / 4.8) - 1; return Math.min(lobe, chin) * 4.4; }

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(88); const jit = (a) => (R() * 2 - 1) * a;
  body(S); face(S, head(S)); plume(S); ruff(S, jit); wings(S, jit); fans(S); feet(S); tail(S);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.003 });
}

function body(S) {
  const f = field([-10, -10, 2.6], [10, 11, 22.4], 0.24); const down = lap(11, 0.6);
  f.add(ell([8.2, 7.8, 7.6], [0, 0.2, 11.4])); f.add(ell([6.0, 5.6, 6.0], [0, 0, 16.6]), 3.0); f.add(cone([0, 3, 11], [0, 8.2, 9.4], 3.8, 1.4), 2.4);
  f.warp([-10, -1, 4], [10, 11, 20], (x, y, z) => 0.1 * (ss(0.2, 1, down(x, y, z).h) - 0.5) * ss(-1, 3, y));
  S.surface('body', f, { tris: 2200, crease: 1.0, ao: 0.4, error: 0.03, whole: true, skin: bodyW, paint: (p, n, { cav }) => ({ m: 'tan', s: 0.7 - 0.4 * cav + 0.1 * n[2] - 0.24 * ss(9, 4.5, p[2]) + 0.1 * (ss(0.1, 0.9, down(...p).h) - 0.5) * ss(-2, 2, p[1]) }) });
  drape(S, 'belly', f, { lo: [-9, -9.4, 3], hi: [9, 1, 21], h: 0.22, th: 0.12, tris: 1000, crease: 1.0, ao: 0.4, skin: bodyW, cut: (x, y, z) => (y > 0 ? 3 : (Math.hypot(x / 6.4, (z - 11) / 8.6) - 1) * 6), paint: (p, n, { cav }) => ({ m: 'cream', s: 0.82 - 0.3 * cav + 0.08 * n[2] - 0.22 * ss(9, 4.5, p[2]) + 0.05 * Math.sin(p[0] * 2.4 + Math.sin(p[2] * 1.6) * 2) * Math.sin(p[2] * 2.2) }) });
}

function head(S) {
  const f = field([-8.8, -9, 18.4], [8.8, 8, 34.6], 0.2); f.add(ell(R0, C)); f.add(cone([0, -0.2, 22], [0, 0, 19.6], 5.6, 5.2), 2.2); for (const s of SIDES) f.add(ell([2.1, 0.9, 2.6], add(EYES[s].at, mul(EYES[s].axes[1], 0.7)), EYES[s].axes), 0.8);
  S.surface('head', f, { tris: 1700, crease: 1.0, ao: 0.35, error: 0.03, whole: true, skin: headW, paint: (p, n, { cav }) => ({ m: 'tan', s: 0.74 - 0.4 * cav + 0.1 * n[2] - 0.14 * ss(24, 19, p[2]) }) });
  drape(S, 'mask', f, { lo: [-8.4, -8.8, 18.8], hi: [8.4, 1, 32], h: 0.18, th: 0.11, tris: 1500, crease: 1.0, ao: 0.3, skin: headW, cut: (x, y, z) => (y > -0.4 ? 3 : mask(x, y, z)), paint: (p, n, { cav }) => ({ m: 'cream', s: 0.84 - 0.3 * cav + 0.08 * n[2] - 0.12 * ss(23, 19, p[2]) }) });
  return f;
}

function face(S, h) {
  const look = !!process.env.LOOK;
  for (const s of SIDES) { roundEye(S, s, EYES[s], [2.05, 2.65], { pupil: [0.46, 0.6], glint: [0.24, 0.42], gx: -0.22, gz: 0.2, depth: 0.8 }); if (!look) lashes(S, h, s, EYES[s], 1.85, { r: 0.28 }); }
  const b = field([-2.2, -11.4, 20], [2.2, -5.4, 24.8], 0.11); b.add(ell([1.55, 1.2, 1.05], [0, -7.3, 22.7])); b.add(cone([0, -7.4, 22.7], [0, -9.5, 22.2], 1.2, 0.55), 0.4); b.add(cone([0, -9.5, 22.2], [0, -10.1, 21.5], 0.55, 0.14), 0.25); b.sub(rbox([3, 5, 1], [0, -7, 20.9], 0.1), 0.15); b.sub(both(ell([0.13, 0.24, 0.11], [0.56, -9.0, 22.8])), 0.08);
  S.surface('beak', b, { tris: 360, ao: 0.2, whole: true, skin: headW, paint: (p, n, { cav }) => (n[2] < -0.6 && p[1] > -9.3 ? { m: 'mouth', s: 0.3 } : { m: 'beak', s: 0.72 - 0.7 * cav + 0.24 * n[2] }) });
  const l = field([-1.8, -10, 19.6], [1.8, -5.4, 23.2], 0.11); l.add(cone([0, -7.0, 21.7], [0, -8.9, 21.4], 1.15, 0.5)); l.sub(rbox([3, 5, 1], [0, -7, 22.85], 0.1), 0.1);
  S.surface('beak low', l, { tris: 220, ao: 0.2, whole: true, skin: () => [['jaw', 1]], paint: (p, n) => (n[2] > 0.6 ? { m: 'mouth', s: 0.62 } : { m: 'beak', s: 0.42 + 0.22 * n[2] }) });
  const t = field([-1.5, -8.6, 20.4], [1.5, -5.6, 23.4], 0.14); t.add(ell([1.0, 1.0, 0.65], [0, -7.1, 21.85])); S.surface('throat', t, { tris: 120, ao: 0, whole: true, skin: () => [['head', 0.5], ['jaw', 0.5]], paint: () => ({ m: 'mouth', s: 0.22 }) });
}

/** The plume: up off the crown, over and down to its right, curling in at the tip. */
function plume(S) {
  S.sweep('plume', {
    pts: [[0.1, 0.4, 32.0], [1.6, 1.0, 34.4], [3.7, 1.4, 37.0], [3.4, 0.8, 39.4], [0.8, -0.4, 40.6], [-2.4, -1.4, 39.9], [-4.4, -2.0, 37.6], [-4.4, -2.2, 35.4], [-3.4, -2.2, 34.8]], seg: 30, sides: 8, up: [0.1, -1, 0.1], round: 0.7, caps: false, ao: 0.3,
    width: (t) => 1.55 * (0.5 + 0.45 * ss(0, 0.45, t)) * (1 - ss(0.62, 1, t) ** 1.5 * 0.97), thick: (t) => 0.85 * (0.7 + 0.3 * ss(0, 0.4, t)) * (1 - ss(0.62, 1, t) ** 1.5 * 0.95),
    paint: ({ t, side: x, top }) => ({ m: t < 0.05 ? 'tan' : 'cream', s: 0.8 + 0.12 * top - 0.26 * Math.abs(x) ** 3 - 0.3 * ss(0.2, 0.04, t) }), skin: (p, { t }) => chainW('plume', 3, 'head', t),
  });
}

/** The ruff: three rows of red points round the neck, the front ones long and hanging, the side ones flaring out. */
function ruff(S, jit) {
  const f = field([-13, -13, 11.6], [13, 13, 25], 0.21); const w = (p) => { const k = ss(18.6, 21.6, p[2]) * ss(9, 6.5, Math.hypot(p[0], p[1])); return [['body', 1 - 0.6 * k], ['head', 0.6 * k]]; };
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; const b = ((i + 1) / 24) * Math.PI * 2; const at = (q) => [Math.sin(q) * 5.7, -0.2 - Math.cos(q) * 5.5, 19.9 - 0.7 * Math.cos(q)]; f.add(cone(at(a), at(b), 1.25), 0.4); }
  for (const [n, z, L, W, down] of [[15, 19.4, 5.0, 2.0, 0.75], [14, 20.6, 4.3, 1.8, 0.05]]) for (let i = 0; i < n; i++) {
    const a = ((i + (z > 20 ? 0.5 : 0)) / n) * Math.PI * 2 + jit(0.05); const out = [Math.sin(a), -Math.cos(a), 0]; const front = ss(0.4, 0.98, Math.cos(a)); const d = unit([out[0], out[1], -down - 1.3 * front]);
    f.add(tuft([out[0] * 5.6, -0.2 + out[1] * 5.4, z - 0.7 * Math.cos(a)], d, across([out[0], out[1], 1], d), L * (1 + jit(0.12) + 0.22 * front), W, 2.4), 0.35);
  }
  S.surface('ruff', f, { tris: 2600, crease: 0.9, ao: 0.4, error: 0.03, whole: true, colour: 1.0, skin: w, paint: (p, n, { cav, ridge }) => ({ m: 'red', s: 0.66 - 0.5 * cav + 0.16 * n[2] + 0.1 * (ridge - 0.3) - 0.12 * ss(0, -0.8, n[2]) + 0.05 * Math.sin(Math.atan2(p[0], -p[1]) * 30) }) });
}

/** Folded wings wrapping its sides: a smooth mass of coverts, then long fingers with a dark red band. */
function wings(S, jit) {
  const f = field([1.4, -9, 5], [14, 6, 21], 0.2); const down = lap(9, 0.62, 0);
  f.add(ell([3.2, 3.8, 3.4], [7.0, 0.2, 16.6])); f.add(ell([3.3, 4.8, 4.6], [8.4, -1.2, 12.4]), 2.4); f.add(ell([3.2, 3.8, 3.4], [7.0, -3.9, 8.8]), 2.0); f.and({ d: (x, y, z) => -(Math.hypot(x / 7.0, (y - 0.2) / 6.6, (z - 11.4) / 9.4) - 1) * 6 }, 0.6);
  f.warp(f.lo, f.hi, (x, y, z) => 0.13 * (ss(0.2, 1, down(x - 8, y, z).h) - 0.5) * ss(16, 12, z));
  for (const s of SIDES) {
    const o = sideOf(s); const w = (p) => { const a = ss(18.6, 16.0, p[2]) * 0.6 + 0.4 * ss(5.4, 8.0, Math.abs(p[0])); const b = ss(13.0, 9.0, p[2]); return [['body', 1 - a], [`wing${s}`, a * (1 - b)], [`wing2${s}`, a * b]]; };
    S.surface(`wing ${s}`, f, { tris: 1300, place: placeAt([0, 0, 0], [[o, 0, 0], [0, 1, 0], [0, 0, 1]]), crease: 0.9, ao: 0.35, error: 0.03, whole: true, skin: w, paint: (p, n, { cav }) => ({ m: 'tan', s: 0.74 - 0.45 * cav + 0.12 * n[2] - 0.1 * ss(11, 7, p[2]) + 0.12 * (ss(0.1, 0.9, down(p[0] - 8, p[1], p[2]).h) - 0.5) * ss(16, 12, p[2]) }) });
    for (let i = 0; i < 7; i++) {   // from the front finger, the longest, round to the back
      const v = i / 6; const root = [o * (5.2 + 4.0 * Math.sin(Math.PI * v * 0.7)), mix(-6.7, 0.8, v), 9.0]; const tip = [o * (3.7 + 5.2 * Math.sin(Math.PI * v * 0.66) + jit(0.15)), mix(-7.5, 1.8, v), mix(3.4, 5.8, v ** 1.4)]; const d = unit(sub(tip, root)); const out = unit([o * (0.45 + 0.9 * v), mix(-1, 0.25, v), 0.1]);
      feather(S, `finger ${s}.${i}`, { root, tip, W: 1.35, T: 0.5, bow: mul(out, 0.5), face: across(out, d), sharp: 2.4, seg: 9, sides: 7, tone: jit(0.03) - 0.05 * (i % 2), col: (t) => (t > 0.42 && t < 0.72 ? { m: 'band', s: 0.62 } : { m: 'tan', s: t < 0.5 ? 0.56 : 0.74 }), skin: () => [[`wing2${s}`, 1]] });
    }
  }
}

/** The wings opened: a flat fan held straight out, tan coverts in two rows over long feathers with the red band across them, the same on both faces. */
function fans(S) {
  const arm = [[-1.5, 0, 0], [2.5, 0, 0.9], [6.4, 0, 1.5], [9.6, 0, 1.0], [12.0, 0, 0.2]]; const tips = [[18.4, -0.6], [18.0, -3.8], [16.4, -6.6], [14.0, -8.6], [11.4, -9.7], [8.8, -10.0], [6.2, -9.6], [3.8, -8.6], [1.6, -7.0]]; const N = tips.length;
  for (const s of SIDES) {
    const o = sideOf(s); const c = J.fan[s]; const P = ([x, y, z]) => add(c, [o * x * FAN, y * FAN, z * FAN]); const w = (x) => { const k = ss(4.4, 8.6, x); return () => [[`fan${s}`, 1 - k], [`fan2${s}`, k]]; }; const open = { ao: 0, whole: true };
    S.sweep(`open arm ${s}`, { pts: arm.map(P), seg: 14, sides: 8, up: [0, -1, 0], caps: false, ...open, width: (t) => FAN * mix(2.3, 0.5, t ** 1.3), thick: (t) => FAN * mix(1.9, 0.35, t ** 1.3), paint: ({ top, side: x }) => ({ m: 'tan', s: 0.72 + 0.06 * Math.abs(top) + 0.08 * x * o }), skin: (p) => w(((p[0] - c[0]) * o) / FAN)() });
    const lay = (name, v, share, W, y, tone, col) => { const k = v * (N - 1); const a = Math.floor(k); const q = tips[Math.min(N - 1, a + 1)]; const e = [mix(tips[a][0], q[0], k - a), mix(tips[a][1], q[1], k - a)]; const r = spline(arm, mix(0.96, 0.16, v ** 0.9)); const root = [r[0], y, r[2] - 0.2]; const tip = [mix(r[0], e[0], share), y * 0.6, mix(r[2], e[1], share)]; feather(S, name, { root: P(root), tip: P(tip), W: W * FAN, T: 0.3 * FAN, bow: [0, y * 0.5 * FAN, 0], face: [0, y > 0 ? 1 : -1, 0], m: 'tan', sharp: 2.2, seg: 7, sides: 6, ...open, tone, col, skin: w(r[0] + 1.5) }); };
    for (let i = 0; i < N; i++) lay(`open feather ${s}.${i}`, i / (N - 1), 1, 1.75, 0.08 * (i % 2 ? 1 : -1), i % 2 ? -0.06 : 0.02, (t) => (t > 0.62 && t < 0.86 ? { m: 'band', s: 0.95 } : { m: 'tan', s: t > 0.8 ? 0.8 : 0.52 + 0.2 * ss(0.1, 0.6, t) }));
    for (const y of [-1, 1]) for (const [row, [n, share, W]] of [[8, 0.56, 1.7], [7, 0.32, 1.6]].entries()) for (let i = 0; i < n; i++) lay(`open covert ${s}.${y}.${row}.${i}`, i / (n - 1), share, W, y * (0.55 + 0.4 * row), i % 2 ? -0.05 : 0.02, (t) => 0.54 + 0.3 * ss(0.1, 0.95, t) + 0.04 * row);
  }
}

function feet(S) {
  const { f, c } = footOf({ top: 6.2, toes: [[-2.2, -2.9], [0, -3.7], [2.2, -2.9]], r: 0.66, shank: 0.62, hind: 1.9, claw: 0.5, bend: 0.4 });
  for (const s of SIDES) { const t = sideOf(s) * 10 * DEG; const place = placeAt([J.ankle[s][0], J.ankle[s][1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); S.surface(`foot ${s}`, f, { tris: 560, place, crease: 0.5, ao: 0.3, whole: true, skin: (p) => { const w = ss(4.0, 2.4, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => ({ m: 'foot', s: 0.68 - 0.6 * cav + 0.18 * n[2] }) }); S.surface(`claw ${s}`, c, { tris: 120, place, ao: 0.1, whole: true, skin: () => [[`foot${s}`, 1]], paint: () => ({ m: 'foot', s: 0.4 }) }); }
}

/** Two streamers arching out behind it to its left, a red leaf on the end of each. */
function tail(S) {
  const stream = (name, pts) => S.sweep(`streamer ${name}`, {
    pts, seg: 26, sides: 7, up: (t) => [0.3, -1, 0.7 - 0.4 * t], round: 0.6, caps: false, ao: 0.35,
    width: (t) => (t < 0.72 ? 0.8 + 0.1 * ss(0.5, 0.7, t) : mix(1.75, 0.02, ss(0.8, 1, t)) * (0.55 + 0.45 * ss(0.72, 0.8, t))), thick: (t) => (t < 0.72 ? 0.42 : 0.5 * (1 - 0.95 * ss(0.8, 1, t))),
    paint: ({ t, side: x, top }) => ({ m: t > 0.73 ? 'red' : 'tan', s: 0.68 + 0.14 * top - 0.24 * Math.abs(x) ** 3 }), skin: (p, { t }) => chainW(name, 3, 'body', t),
  });
  stream('a', [[1.4, 5.8, 10.4], [4.0, 9.2, 12.6], [8.4, 11.2, 14.0], [12.4, 11.8, 13.4], [15.0, 11.8, 11.4], [16.8, 11.6, 8.6]]);
  stream('b', [[0.8, 6.0, 9.2], [3.2, 9.8, 10.2], [6.8, 12.2, 10.2], [9.8, 13.2, 8.6], [11.6, 13.4, 6.0], [12.6, 13.4, 3.0]]);
}
/** A big round eye in layers, so every edge is crisp: the dark rim, the iris (light pooling low in it), a pupil and one glint, the same side on both eyes. */
function roundEye(S, s, E, [w, h], { iris = 'iris', pupil = [0.52, 0.56], glint = [0.3, 0.32], gx = -0.32, gz = 0.36, depth = 1, tris = 1, glow = 0.08 } = {}) {
  const at = { place: placeAt(E.at, E.axes), ao: 0, occludes: false, skin: () => [[`eye${s}`, 1]] }; const box = [[-w - 0.5, -2.2, -h - 0.5], [w + 0.5, 1.4, h + 0.5], 0.12]; const D = depth;
  const put = (name, prims, n, paint) => { const f = field(...box); f.add(prims); S.surface(`${name} ${s}`, f, { ...at, tris: Math.round(n * tris), paint }); };
  put('rim', [ell([w, 0.75 * D, h], [0, 0, 0]), ell([w * pupil[0], 0.5 * D, h * pupil[1]], [0, -0.92 * D, -h * 0.06])], 420, () => ({ m: 'ink', s: 0.15 }));
  put('iris', ell([w * 0.86, 1.12 * D, h * 0.87], [0, 0, 0]), 560, (p) => ({ m: iris, s: 0.42 + 0.5 * ss(0.2, -0.75, p[2] / h) - 0.12 * ss(0.5, 0.9, Math.hypot(p[0] / w, p[2] / h)), glow }));
  put('glint', [ell([w * glint[0], 0.4 * D, h * glint[1]], [gx * w, -1.1 * D, gz * h]), ell([w * 0.13, 0.3 * D, h * 0.12], [-gx * w * 1.1, -1.02 * D, -gz * h * 1.15])], 200, () => ({ m: 'white', s: 1, glow: 0.3 }));
}
/** The shut and the happy eye: dark lash lines lying on the lid, each on its own joint. */
function lashes(S, f, s, E, w, { shut = 0.42, happy = 0.45, r = 0.3, m = 'ink' } = {}) {
  const place = placeAt(E.at, E.axes); const on2 = (x, z) => snap(f, place.p([x, -0.5, z]), 0.05);
  const line = (name, z) => S.sweep(`${name} ${s}`, { pts: [-1, -0.55, 0, 0.55, 1].map((x) => on2(x * w, z(x))), seg: 12, sides: 6, up: mul(E.axes[1], -1), width: (t) => r * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: r * 0.6, ao: 0, occludes: false, paint: () => ({ m, s: 0.2 }), skin: () => [[`${name}${s}`, 1]] });
  line('shut', (x) => -w * shut * (1 - x * x)); line('happy', (x) => w * happy * (1 - x * x) - 0.3 * w);
}
/** A bird's foot in its own frame, the ground at z = 0, toes towards -Y: { shank, toes: [[x, y], …], r, hind, claw }. Returns the fields of the skin and the claws. */
function footOf({ top = 5, toes = [[-1.9, -3.4], [0, -4.0], [1.9, -3.4]], r = 0.6, shank = 0.7, hind = 1.6, claw = 1, bend = 0.4 }) {
  const f = field([-4, -7, -0.6], [4, 4.5, top + 1.4], 0.14); const c = field([-4.4, -8, -0.5], [4.4, 5, 2], 0.11); const z = r * 0.92;
  f.add(cone([0, 0, top], [0, -0.3, r * 1.6], shank, shank * 0.9)); f.add(ell([r * 1.7, r * 1.7, r * 1.15], [0, -0.7, z * 1.1]), 0.5);
  for (const [x, y] of [...toes, ...(hind ? [[0, hind]] : [])]) {
    const m = [x * 0.62, y * 0.55, z + (y < 0 ? bend : 0)]; f.add(cone([x * 0.15, y < 0 ? -0.6 : 0, z * 1.1], m, r * 0.95, r * 0.86), 0.25); f.add(cone(m, [x, y, z * 0.9], r * 0.88, r * 0.78), 0.12);
    if (claw) { const d = unit([x, y, 0]); const a = add([x, y, z], mul(d, r * 0.3)); const b = add(a, add(mul(d, claw * 0.7), [0, 0, 0.12])); c.add(cone(a, b, r * 0.62, r * 0.42), 0.1); c.add(cone(b, add(b, add(mul(d, claw * 0.55), [0, 0, 0.06 - b[2]])), r * 0.42, 0.05), 0.1); }
  }
  f.warp([-4, -7, 0.4], [4, 4, top], (x, y, q) => 0.045 * Math.sin((q > r * 2 ? q : y) * 7));
  return { f, c };
}
/** One feather: a flat blade with a quill, `root` to `tip`, bowed by `bow`, its face towards `face`. col(t, x, top) is its place on the ramp, or { m, s }. A `sharp` below 2 draws out its tip. */
function feather(S, name, { root, tip, W, bow = [0, 0, 0], face, skin, m = 'quill', col, seg = 7, T = 0.16, sharp = 2.6, tone = 0, ao = 0.5, sides = 6, whole = false }) {
  const mid = add(lerp3(root, tip, 0.5), bow);
  S.sweep(name, {
    pts: [root, add(lerp3(root, tip, 0.25), mul(bow, 0.75)), mid, add(lerp3(root, tip, 0.76), mul(bow, 0.7)), tip], seg, sides, up: face, round: 0.25, caps: false, ease: (u) => 1 - (1 - u) ** 1.25, ao, whole,
    width: (t) => W * (0.34 + 0.66 * ss(0, 0.45, t)) * ((1 - t ** (sharp * 1.6)) ** 0.62 + 0.01), thick: (t) => T * (1.3 - 0.8 * t) * ((1 - t ** 6) + 0.05),
    paint: ({ t, side: x, top }) => { const c = col(t, x, top); const q = typeof c === 'number' ? { m, s: c } : { m, ...c }; return { ...q, s: q.s + tone - 0.2 * Math.abs(x) ** 4 + 0.07 * ss(0.3, 0, Math.abs(x)) - (top < 0 ? 0.03 : 0) }; }, skin,
  });
}
/** Feathers lapping down a body in rows, as { h: 0 at the tucked root .. 1 at the free tip, q: across it }: `n` round it, `f` rows a unit, the axis at `y0`. */
const lap = (n, f, y0 = 0) => (x, y, z) => {
  const a = Math.atan2(x, -(y - y0)) / (Math.PI * 2); const v = z * f + 40; let row = Math.floor(v); let t = v - row; const at = (r) => ((((a * n + (r % 2) * 0.5) % 1) + 1) % 1) - 0.5; let q = at(row);
  if (t < 0.72 * (2 * Math.abs(q)) ** 1.7) { row -= 1; t += 1; q = at(row); }
  return { h: 1 - t / 1.72, q };
};
/** A flat lock of down to grow out of a field: `at` on the skin, along `d`, its broad side facing `out`, `L` long and 2 `W` wide at the root. */
function tuft(at, d, out, L, W, k = 1.9) {
  const t = unit(d); const n = across(out, t); const a = cross(t, n); const tip = add(at, mul(t, L));
  return {
    lo: at.map((v, i) => Math.min(v, tip[i]) - W), hi: at.map((v, i) => Math.max(v, tip[i]) + W),
    d: (x, y, z) => { const q = [x - at[0], y - at[1], z - at[2]]; const u = dot(q, t); const r = Math.hypot(dot(q, a), dot(q, n) * k); return (u < 0 ? Math.hypot(r, u) - W : u > L ? Math.hypot(r, u - L) : r - W * (1 - u / L) ** 0.85) * 0.62; },
  };
}

// Bloomduck (Grass / Poison, Smellduck in full and foul bloom): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a plump yellow-green duck, pale yellow on the breast, darker green underneath, with a scowl; pale-blue eyes under heavy dark
// lids and a wide coral bill whose corners turn down; the bud of its childhood has opened into a hibiscus worn like a hat, six fat pink petals
// over the brow, deep red underneath and behind, a green heart and three cream-yellow stamens; dark teal wings held half open, blue-green and
// broad-feathered; a spray of leafy feathers for a tail, in three greens; coral webbed feet; four wavy lines of stink standing over it.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, decal, drape, sideOf, snap } from './lib/kit.mjs';

const RAMPS = {
  green: [[0, '#3a4408'], [0.2, '#646a0c'], [0.42, '#9c9a18'], [0.62, '#ccc02a'], [0.82, '#e8da46'], [1, '#fcf088']],
  belly: [[0, '#1c400a'], [0.3, '#3c6c14'], [0.6, '#64982a'], [1, '#94c04c']],
  pale: [[0, '#947a1c'], [0.3, '#d0b43c'], [0.6, '#f8dc64'], [0.85, '#ffea8a'], [1, '#fff6c0']],
  petal: [[0, '#5c0620'], [0.2, '#9c1440'], [0.42, '#e03a68'], [0.62, '#ff507c'], [0.82, '#ff7a96'], [1, '#ffb2ba']],
  wine: [[0, '#3a0414'], [0.4, '#7c0c30'], [0.75, '#aa1c48'], [1, '#d44c74']],
  stamen: [[0, '#96680c'], [0.4, '#e8b430'], [0.75, '#ffda68'], [1, '#fff2b4']],
  coral: [[0, '#6c140e'], [0.25, '#ac2e22'], [0.5, '#e8503c'], [0.75, '#ff7c62'], [1, '#ffb49c']],
  teal: [[0, '#031c1a'], [0.25, '#064038'], [0.5, '#0c6256'], [0.75, '#1c8a78'], [1, '#58bca4']],
  leaf: [[0, '#0e2c0a'], [0.25, '#1e5216'], [0.5, '#38802a'], [0.75, '#64a838'], [1, '#a4d45c']],
  stink: [[0, '#a07818'], [0.5, '#d8b040'], [1, '#f4d878']],
  iris: [[0, '#0c1c2c'], [1, '#24465c']],
  mouth: [[0, '#2a0808'], [0.5, '#8c2420'], [1, '#e06a58']],
  ink: [[0, '#0a0e08'], [1, '#26301c']],
  white: [[0, '#7cb0c4'], [0.5, '#c4e6ee'], [1, '#f8ffff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const C = [0, -4.0, 21.2]; const R0 = [6.9, 6.6, 6.2];
export const J = {
  body: [0, 1.0, 8.0], head: [0, -3.2, 17.0], jaw: [0, -8.0, 18.2], hip: lr([4.0, 0, 6.6]), knee: lr([4.4, -1.2, 4.2]), ankle: lr([4.4, 0, 2.0]), wing: lr([7.0, -1.0, 14.6]), wing2: lr([11.0, 1.4, 12.0]),
  bloom: [0, -1.6, 26.8], tail: [[1.4, 8.8, 10.6], [3.6, 14.0, 11.0]], stink: [[-7.6, -4.0, 33.6], [-1.4, -4.6, 35.4], [4.0, -3.6, 34.6], [9.4, -2.4, 32.8]],
};
/** The front of an ellipsoid (centre C, radii R) at (x, z), pushed out by `k`: the point and the way out. */
const faceAt = (C, R, x, z, k = 0) => { const q = Math.max(0.05, 1 - ((x - C[0]) / R[0]) ** 2 - ((z - C[2]) / R[2]) ** 2); const y = C[1] - R[1] * Math.sqrt(q); const n = unit([(x - C[0]) / R[0] ** 2, (y - C[1]) / R[1] ** 2, (z - C[2]) / R[2] ** 2]); return { p: add([x, y, z], mul(n, k)), n }; };
/** An eye's frame on it: x across, y into the head, z up along the face; `tilt` (degrees) raises the outer corner, `flat` turns it to the front. */
const eyeAt = (C, R, x, z, { tilt = 0, k = -0.1, flat = 0.5 } = {}) => Object.fromEntries(SIDES.map((s) => {
  const o = sideOf(s); const f = faceAt(C, R, o * x, z, k); const y = mul(unit([f.n[0] * (1 - flat * 0.5), f.n[1], f.n[2] * flat]), -1); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const c = Math.cos(o * tilt * DEG); const q = Math.sin(o * tilt * DEG);
  return [s, { at: f.p, axes: [add(mul(x0, c), mul(z0, q)), y, add(mul(z0, c), mul(x0, -q))] }];
}));
export const EYES = eyeAt(C, R0, 3.9, 22.0, { tilt: 6, k: 0.3, flat: 0.45 });
J.eye = { L: EYES.L.at, R: EYES.R.at };

const headW = () => [['head', 1]];
const bodyW = (p) => { const k = ss(14.2, 18.6, p[2] + 0.25 * (-3 - p[1])); return [['body', 1 - k], ['head', k]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(977); const jit = (a) => (R() * 2 - 1) * a;
  const f = body(S); face(S, f); bloom(S, jit); wings(S, jit); feet(S); tail(S, jit); stink(S);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

function body(S) {
  const f = field([-11, -13.4, 0.8], [11, 14, 29.6], 0.25); const down = lap(11, 0.5, 1);
  f.add(ell([9.0, 9.6, 6.6], [0, 1.0, 9.0])); f.add(ell([7.8, 6.6, 6.2], [0, -3.4, 11.0]), 2.4); f.add(cone([0, -2.6, 13], [0, -3.8, 19.6], 6.0, 5.4), 2.4); f.add(ell(R0, C), 1.6); f.add(cone([0, 7, 9.8], [0.6, 11.4, 10.6], 4.4, 2.2), 2.4);
  for (const s of SIDES) { const o = sideOf(s); f.add(ell([2.5, 1.0, 2.1], add(EYES[s].at, mul(EYES[s].axes[1], 0.7)), EYES[s].axes), 0.8); f.add(ell([1.8, 1.8, 1.6], [o * 5.2, -7.0, 18.8]), 1.0); }
  f.warp([-11, -4, 3], [11, 14, 19], (x, y, z) => 0.1 * (ss(0.2, 1, down(x, y, z).h) - 0.5) * ss(-3, 2, y) * ss(8.6, 9.8, z));
  S.surface('body', f, { tris: 3600, crease: 1.2, ao: 0.4, error: 0.03, whole: true, skin: bodyW, paint: (p, n, { cav }) => ({ m: 'green', s: 0.72 - 0.5 * cav + 0.12 * n[2] - 0.12 * ss(10, 5, p[2]) + 0.1 * (ss(0.1, 0.9, down(...p).h) - 0.5) * ss(-2, 2, p[1]) * ss(18, 15, p[2]) }) });
  const under = (x, y) => 7.4 + 0.5 * Math.sin(Math.atan2(x, -y) * 9) + 0.02 * x * x;
  drape(S, 'underside', f, { lo: [-10.4, -11.6, 1.2], hi: [10.4, 13, 10], h: 0.25, th: 0.28, tris: 1100, crease: 1.2, ao: 0.4, skin: bodyW, cut: (x, y, z) => (z - under(x, y)) * 0.9, paint: (p, n, { cav }) => ({ m: 'belly', s: 0.66 - 0.5 * cav + 0.2 * n[2] }) });
  drape(S, 'breast', f, { lo: [-7.6, -11.6, 4], hi: [7.6, -2, 18], h: 0.22, th: 0.2, tris: 1100, crease: 1.0, ao: 0.35, skin: bodyW, cut: (x, y, z) => (Math.hypot(x / 5.4, (z - 11.4) / 4.8) - 1 + 0.26 * Math.abs(Math.sin(Math.atan2(z - 16.5, x) * 5.5)) * ss(13, 9, z) - 0.12) * 4, paint: (p, n, { cav }) => ({ m: 'pale', s: 0.8 - 0.4 * cav + 0.1 * n[2] - 0.12 * ss(10, 7, p[2]) }) });
  for (const o of [1, -1]) decal(S, `cheek ${o}`, f, { pts: [[o * 5.6, -6.8, 16.6], [o * 6.3, -5.8, 17.8], [o * 6.4, -5.2, 19.0]], w: (t) => 0.95 * Math.sin(Math.PI * (0.08 + 0.84 * t)) ** 0.7, seg: 8, across: 3, m: 'belly', s: 0.62, lift: 0.1, skin: headW });
  return f;
}

function face(S, h) {
  const look = !!process.env.LOOK;
  for (const s of SIDES) {
    fierceEye(S, s, EYES[s], [2.6, 2.3], { cut: 0.3, slope: 0.5, look: [-0.35, -0.25], r: 0.6, pupil: 0.55, glow: 0.12, whiteS: 0.72, depth: 0.9 });
    const E = EYES[s]; const o = sideOf(s); const P = placeAt(E.at, E.axes); const lid = [[-2.9, -0.8], [-1.3, 0.05], [0.4, 0.95], [1.8, 1.55], [2.9, 1.5]].map(([x, z], i) => snap(h, P.p([o * x, -0.6, z + 0.75]), [0.0, 0.3, 0.42, 0.3, -0.1][i])); S.sweep(`lid ${s}`, { pts: lid, seg: 12, sides: 7, up: mul(E.axes[1], -1), width: (t) => 0.62 * (0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.6), thick: (t) => 0.6 * (0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.6), ao: 0.2, whole: true, paint: ({ side: x }) => ({ m: 'green', s: 0.46 + 0.14 * x * o }), skin: headW });
    if (!look) lashes(S, h, s, E, 2.2, { r: 0.32 });
  }
  // the bill: as wide as the face, fat-lipped, the corners turned down
  const lip = (x) => 18.7 - 0.052 * x * x + 0.0006 * x ** 4 * 0.4; const b = field([-7.4, -17.4, 13.4], [7.4, -5.4, 23.4], 0.17);
  b.add(ell([4.6, 3.6, 2.4], [0, -9.8, 19.6])); b.add(ell([6.1, 3.6, 1.35], [0, -11.4, 18.9]), 1.4); b.add(ell([4.2, 2.6, 1.3], [0, -13.6, 19.0]), 1.0); b.add(cone([-3.2, -13.6, 19.5], [3.2, -13.6, 19.5], 0.75), 0.8); b.sub({ lo: b.lo, hi: b.hi, d: (x, y, z) => z - lip(x) }, 0.12); b.sub(both(ell([0.32, 0.6, 0.26], [1.3, -11.6, 21.7])), 0.2);
  S.surface('bill', b, { tris: 1000, crease: 0.8, ao: 0.25, whole: true, skin: headW, paint: (p, n, { cav }) => (n[2] < -0.5 && Math.hypot(p[0] / 5.4, (p[1] + 11) / 4.6) < 0.92 ? { m: 'mouth', s: 0.3 } : { m: 'coral', s: 0.66 - 0.75 * cav + 0.28 * n[2] }) });
  const l = field([-7, -16.6, 12.6], [7, -5.4, 20.4], 0.17); l.add(ell([4.2, 3.6, 2.0], [0, -9.6, 17.2])); l.add(ell([5.6, 3.4, 1.35], [0, -11.0, 17.5]), 1.2); l.add(ell([3.6, 2.2, 1.0], [0, -13.0, 17.4]), 0.8); l.sub({ lo: l.lo, hi: l.hi, d: (x, y, z) => lip(x) - 0.16 - z }, 0.1); l.sub(ell([3.8, 3.4, 0.9], [0, -11.0, 18.6]), 0.2);
  S.surface('bill low', l, { tris: 700, crease: 0.7, ao: 0.25, whole: true, skin: () => [['jaw', 1]], paint: (p, n) => (n[2] > 0.45 && Math.hypot(p[0] / 5, (p[1] + 11) / 4) < 0.92 ? { m: 'mouth', s: 0.6 } : { m: 'coral', s: 0.44 + 0.24 * n[2] }) });
  const t = field([-4.6, -11.6, 14.6], [4.6, -5.6, 20.6], 0.22); t.add(ell([3.6, 2.5, 1.9], [0, -8.6, 18.0])); S.surface('throat', t, { tris: 180, ao: 0, whole: true, skin: () => [['head', 0.5], ['jaw', 0.5]], paint: () => ({ m: 'mouth', s: 0.18 }) });
}

/** The hibiscus on its head: six fat petals, cupped and creased, pink above and wine-red below; the heart, and three stamens. */
function bloom(S, jit) {
  const tip = 7 * DEG; const place = placeAt(J.bloom, [[1, 0, 0], [0, Math.cos(tip), Math.sin(tip)], [0, -Math.sin(tip), Math.cos(tip)]]);   // tipped forward, over the brow
  const near = (p) => { const k = ss(1, 4, Math.hypot(p[0], p[1] - J.bloom[1])); return [['head', 1 - k], ['bloom', k]]; };
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2; const u = [Math.sin(a), -Math.cos(a)]; const X = [u[1] * -1, u[0], 0]; const drop = [-0.1, 0.35, 0.2, 0.45, 0.25, -0.1][i]; const L = i === 0 || i === 5 ? 0.88 : 1; const up = i % 2 ? 0.55 : -0.05;
    const f = field([-6.4, -1.2, -3.6], [6.4, 12.4, 4.2], 0.23);   // across, out, up
    f.add(ell([4.5, 4.0, 1.25], [0, 7.4, 0])); f.add(cone([0, 1.0, 0], [0, 5.6, 0], 1.3, 2.4), 2.2); f.add(both(ell([2.5, 2.4, 1.1], [2.0, 8.8, 0])), 1.0);
    f.warp(f.lo, f.hi, (x, y, z) => (z > 0 ? 0.16 * Math.cos(x * 2.1) * ss(10.5, 6, y) - 0.5 * ss(0.8, 0.0, Math.abs(x)) * ss(11.4, 8, y) * ss(1, 4, y) : 0) + 0.06 * jit(1));
    // bent: the rim curls down over the brow, the middle domes up
    const bend = (q) => { const r = clamp(q[1] / 11.6, 0, 1.1); const z = q[2] + 1.7 * Math.sin(Math.PI * 0.86 * r) + up - (1.6 + 1.5 * drop) * r ** 2.4 - 0.05 * q[0] * q[0] * r; return [q[0], q[1] * L, z]; };
    const at = { p: (q) => { const [x, y, z] = bend(q); return place.p([X[0] * x + u[0] * y, X[1] * x + u[1] * y, z]); }, n: (n) => place.n([X[0] * n[0] + u[0] * n[1], X[1] * n[0] + u[1] * n[1], n[2]]), mirrored: X[0] * u[1] - X[1] * u[0] < 0 };
    S.surface(`petal ${i}`, f, { tris: 560, place: at, crease: 0.9, ao: 0.35, error: 0.03, whole: true, colour: 1.0, skin: near, paint: (p, n, { cav }) => (n[2] < -0.25 ? { m: 'wine', s: 0.5 + 0.2 * ss(4, 10, p[1]) } : { m: 'petal', s: 0.66 - 0.6 * cav + 0.16 * n[2] - 0.34 * ss(5.4, 1.4, p[1]) + 0.12 * ss(0.5, 0.0, Math.hypot((p[0] + 1.6) / 2.4, (p[1] - 8.6) / 1.4) - 0.6) }) });
  }
  const c = field([-3.4, -3.4, -1.4], [3.4, 3.4, 3.4], 0.2); c.add(ell([2.2, 2.2, 1.5], [0, 0, 0.9])); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; c.add(cone([Math.sin(a) * 0.8, Math.cos(a) * 0.8, 1.2], [Math.sin(a) * 2.6, Math.cos(a) * 2.6, 2.1], 0.7, 0.2), 0.3); } S.surface('heart', c, { tris: 260, place, ao: 0.4, whole: true, skin: () => [['bloom', 1]], paint: (p, n) => ({ m: 'belly', s: 0.24 + 0.2 * n[2] }) });
  const knob = (t, a, b) => (t < 0.72 ? a + (b - a) * ss(0.6, 0.76, t) : (a + (b - a) * ss(0.6, 0.76, t)) * Math.sqrt(Math.max(0.004, 1 - ((t - 0.72) / 0.28) ** 2)));
  for (const [i, [x, y, z]] of [[-3.0, -1.4, 7.0], [0.3, -0.4, 8.6], [3.1, -1.0, 6.8]].entries()) S.sweep(`stamen ${i}`, { pts: [[x * 0.12, 0, 1.2], [x * 0.3, y * 0.2, z * 0.5], [x * 0.8, y * 0.6, z * 0.86], [x * 1.08, y, z], [x * 1.4, y * 1.3, z * 1.2]].map((p) => place.p(p)), seg: 22, sides: 7, up: [0, -1, 0], width: (t) => knob(t, 0.52, 1.1), thick: (t) => knob(t, 0.5, 1.0), whole: true, ao: 0.2, paint: ({ t, top }) => ({ m: 'stamen', s: 0.62 + 0.14 * top + 0.12 * ss(0.6, 0.8, t) - 0.3 * ss(0.2, 0, t) }), skin: () => [['stamen', 1]] });
}

/** Which way feather i of a fan faces: across it and across the line from its neighbours' tips, turned to the side `want` lies on. */
function fanFace(F, i, want) { const a = F[Math.max(0, i - 1)]; const b = F[Math.min(F.length - 1, i + 1)]; const n = unit(cross(sub(b[1], a[1]), sub(F[i][1], F[i][0]))); return dot(n, want) < 0 ? mul(n, -1) : n; }
/** The wings, half open: a smooth shoulder over broad, round-ended feathers. */
function wings(S, jit) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; const w = (p) => { const a = ss(6.4, 9.0, Math.abs(p[0])); const b = ss(9.4, 12.6, Math.abs(p[0])); return [['body', 1 - a], [`wing${s}`, a * (1 - b)], [`wing2${s}`, a * b]]; }; const face = unit([o * 0.55, -0.5, 0.67]);
    const F = [[[10.4, -0.6, 13.6], [17.0, 1.4, 11.2], 2.3], [[10.8, 0.4, 12.8], [17.6, 4.2, 8.2], 2.6], [[10.2, 1.2, 12.0], [16.2, 6.6, 5.8], 2.6], [[9.2, 2.0, 11.6], [14.0, 8.6, 4.6], 2.5], [[8.2, 2.6, 11.8], [11.8, 9.6, 4.6], 2.3]].map(([a, b, W]) => [X(a), X(b), W]);
    for (const [i, [root, tip, W]] of F.entries()) feather(S, `flight ${s}.${i}`, { root, tip: add(tip, [jit(0.2), 0.12 * i, jit(0.2)]), W, T: 0.5, bow: mul(fanFace(F, i, face), 0.9), face: fanFace(F, i, face), m: 'teal', sharp: 2.0, seg: 8, sides: 7, tone: jit(0.03) - 0.04 * (i % 2), col: (t, x) => 0.44 + 0.2 * ss(0.1, 0.8, t) + (x * o > 0.3 ? 0.1 : 0), skin: w });
    const f = field(o > 0 ? [3.4, -5, 5.4] : [-15.6, -5, 5.4], o > 0 ? [15.6, 7.6, 18.6] : [-3.4, 7.6, 18.6], 0.21); f.add(cone(X([6.6, -1.2, 14.6]), X([10.8, 0.4, 13.2]), 2.7, 2.1)); { const A = across([o * 0.75, 0.25, -0.55], face); f.add(ell([4.6, 3.6, 1.3], X([9.4, 0.9, 12.4]), [A, cross(face, A), face]), 1.2); }
    for (const [p, q] of [[[12.6, -0.4, 13.0], [1, 0.2, -0.4]], [[12.6, 1.0, 11.6], [0.9, 0.5, -0.7]], [[11.2, 2.4, 10.6], [0.7, 0.7, -0.8]], [[9.4, 3.2, 10.4], [0.45, 0.8, -0.8]]]) f.add(tuft(X(p), X(q), face, 2.8, 1.8, 2.0), 0.3);
    S.surface(`wing ${s}`, f, { tris: 1200, crease: 0.9, ao: 0.35, error: 0.03, whole: true, skin: w, paint: (p, n, { cav, ridge }) => ({ m: 'teal', s: 0.62 - 0.55 * cav + 0.24 * (ridge - 0.3) + 0.16 * n[2] }) });
  }
}

function feet(S) {
  const { f, inWeb } = webFoot({ top: 4.8, W: 2.9, L: 5.2, r: 0.9 });
  for (const s of SIDES) { const t = sideOf(s) * 16 * DEG; S.surface(`foot ${s}`, f, { tris: 640, place: placeAt([J.ankle[s][0], J.ankle[s][1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]), crease: 0.5, ao: 0.3, whole: true, colour: 1.2, skin: (p) => { const w = ss(3.8, 2.2, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => ({ m: 'coral', s: (inWeb(p) ? 0.42 : 0.62) - 0.5 * cav + 0.2 * n[2] }) }); }
}

/** The tail: three tiers of leafy feathers fanning back, down and out to its left. */
function tail(S, jit) {
  for (const [row, [n, L, w, y0, z0, dip]] of [[8, 13.4, 2.2, 9.0, 9.8, -0.42], [7, 11.0, 2.1, 9.0, 11.2, -0.12], [5, 7.8, 2.0, 8.6, 12.2, 0.16]].entries()) for (let i = 0; i < n; i++) {
    const v = (i / (n - 1)) * 2 - 1; const d = unit([v * 0.72 + 0.3, 1, dip - 0.24 * Math.abs(v) + jit(0.06)]); const root = [0.5 + v * 2.2, y0 - 1.4 * v * v, z0 - 0.5 * Math.abs(v)]; const len = L * (1 - 0.18 * Math.abs(v)) * (1 + jit(0.1)); const tipz = root[2] + d[2] * len - 2.2; const end = add(root, mul(d, len));
    const k = (i + row) % 3; feather(S, `tail ${row}.${i}`, { root, tip: [end[0], end[1], Math.max(1.0, tipz)], W: w, T: 0.5, bow: [0, 0, 1.5], face: across([v * 0.4, 0.2, 1], d), m: 'leaf', sharp: 1.05, seg: 8, tone: jit(0.05), col: (t, x) => (k === 0 ? 0.64 : k === 1 ? 0.44 : 0.3) + 0.12 * ss(0.1, 0.9, t) - (Math.abs(x) < 0.14 ? 0.16 : 0), skin: (p, { t }) => { const a = ss(0, 0.16, t); const b = ss(0.3, 0.75, t * (row === 2 ? 0.7 : 1)); return [['body', 1 - a], ['tail1', a * (1 - b)], ['tail2', a * b]]; } });
  }
}

/** The smell of it: four wavy lines standing in the air. */
function stink(S) { J.stink.forEach((c, i) => { const h = [4.6, 5.6, 5.0, 4.6][i]; const k = i % 2 ? -1 : 1; S.sweep(`stink ${i}`, { pts: [0, 1, 2, 3, 4, 5].map((j) => add(c, [k * (j % 2 ? 0.95 : -0.95) * (j === 0 || j === 5 ? 0.5 : 1), 0, (j / 5) * h])), seg: 24, sides: 6, up: [0, -1, 0], width: (t) => 0.5 * (0.3 + 0.7 * Math.sin(Math.PI * t) ** 0.5), thick: (t) => 0.42 * (0.3 + 0.7 * Math.sin(Math.PI * t) ** 0.5), ao: 0, occludes: false, paint: ({ top, t }) => ({ m: 'stink', s: 0.55 + 0.2 * top + 0.15 * t, glow: 0.05 }), skin: () => [[`stink${i + 1}`, 1]] }); }); }
/**
 * An angry eye in layers, all of them cut off by the same slanted lid: a dark rim, the white, an iris with its pupil, one glint. `E` is its frame (x across, z up), w and h its
 * half sizes, `cut` where the lid lies (share of h), `slope` how much it falls towards the beak, `look` [x, z] where the iris sits.
 */
function fierceEye(S, s, E, [w, h], { cut = 0.35, slope = 0, look = [0, 0], r = 0.62, pupil = 0.42, white = 'white', iris = 'iris', glow = 0.1, depth = 1, tris = 1, whiteS = 0.92 } = {}) {
  const o = sideOf(s); const at = { place: placeAt(E.at, E.axes), ao: 0, occludes: false, skin: () => [[`eye${s}`, 1]] }; const box = [[-w - 0.5, -2.4, -h - 0.5], [w + 0.5, 1.4, h + 0.5], 0.1]; const D = depth; const m = Math.min(w, h) * r; const c = [o * look[0], look[1]];
  const a = Math.atan(slope) * o; const lid = (k) => rbox([4 * w, 4, 1.5], [-Math.sin(a) * 1.5, 0, h * cut + k + Math.cos(a) * 1.5], 0.02, [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]]);
  const put = (name, prims, k, n, paint) => { const f = field(...box); f.add(prims); f.sub(lid(k)); S.surface(`${name} ${s}`, f, { ...at, tris: Math.round(n * tris), paint }); };
  put('rim', [ell([w, 0.7 * D, h], [0, 0, 0])], 0, 360, () => ({ m: 'ink', s: 0.15 }));
  put('white', [ell([w * 0.85, 1.0 * D, h * 0.85], [0, 0, 0])], -0.16 * h, 320, (p) => ({ m: white, s: whiteS - 0.2 * ss(0.1, 0.4, p[2] / h), glow: glow * 0.5 }));
  put('iris', [ell([m, 1.0 * D, m], [c[0], -0.2 * D, c[1]])], -0.16 * h, 300, (p) => ({ m: iris, s: 0.5 + 0.45 * ss(0.4, -0.8, (p[2] - c[1]) / m) - 0.2 * ss(0.7, 1, Math.hypot(p[0] - c[0], p[2] - c[1]) / m), glow }));
  put('pupil', [ell([m * pupil, 0.5 * D, m * pupil * 1.25], [c[0], -0.86 * D, c[1]])], -0.16 * h, 130, () => ({ m: 'ink', s: 0.05 }));
  put('glint', [ell([m * 0.26, 0.4 * D, m * 0.3], [c[0] - m * 0.42, -1.0 * D, c[1] + m * 0.3])], -0.06 * h, 70, () => ({ m: 'white', s: 1, glow: 0.3 }));
}
/** The shut and the happy eye: dark lash lines lying on the lid, each on its own joint. */
function lashes(S, f, s, E, w, { shut = 0.42, happy = 0.45, r = 0.3, m = 'ink' } = {}) {
  const place = placeAt(E.at, E.axes); const on2 = (x, z) => snap(f, place.p([x, -0.5, z]), 0.05);
  const line = (name, z) => S.sweep(`${name} ${s}`, { pts: [-1, -0.55, 0, 0.55, 1].map((x) => on2(x * w, z(x))), seg: 12, sides: 6, up: mul(E.axes[1], -1), width: (t) => r * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: r * 0.6, ao: 0, occludes: false, paint: () => ({ m, s: 0.2 }), skin: () => [[`${name}${s}`, 1]] });
  line('shut', (x) => -w * shut * (1 - x * x)); line('happy', (x) => w * happy * (1 - x * x) - 0.3 * w);
}
/** A duck's foot in its own frame, the ground at z = 0: three toes with a web between them, on a short shank. The web is the field's thin part. */
function webFoot({ top = 4, W = 3.0, L = 5.0, r = 0.8 }) {
  const f = field([-W - 1.4, -L - 1.6, -0.5], [W + 1.4, 3, top + 1.2], 0.15); f.add(cone([0, 0.2, top], [0, 0, r], r * 1.15, r * 1.1)); f.add(ell([r * 1.6, r * 1.8, r], [0, -0.3, r * 0.9]), 0.5);
  const T = [[-W, -L * 0.82], [0, -L], [W, -L * 0.82]]; for (const [x, y] of T) f.add(cone([x * 0.14, -0.4, r], [x, y, r * 0.78], r, r * 0.74), 0.3);
  const web = { lo: [-W, -L, 0], hi: [W, 0, r * 1.5], d: (x, y, z) => { const a = Math.atan2(x, -y); const h = Math.hypot(x, y); const amax = Math.atan2(W, L * 0.82); const edge = L * (0.86 - 0.13 * Math.abs(Math.sin((a / amax) * Math.PI))); return Math.max(Math.abs(z - r * 0.62) - r * 0.34, h - edge, (Math.abs(a) - amax) * h) * 0.8; } }; f.add(web, 0.35); f.add(cone([0, 0.2, r * 0.8], [0, 1.7, r * 0.7], r * 0.7, r * 0.5), 0.3);
  const inWeb = (p) => { const h = Math.hypot(p[0], p[1]); const a = Math.atan2(p[0], -p[1]); const amax = Math.atan2(W, L * 0.82); const k = Math.abs(a) / amax; return p[1] < -1.2 && h > 1.8 && k > 0.16 && k < 0.84 && p[2] < r * 1.3; };
  return { f, inWeb };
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
/** A flat lock of down to grow out of a field: `at` on the skin, along `d`, its broad side facing `out`, `L` long and 2 `W` wide at the root. */
function tuft(at, d, out, L, W, k = 1.9) {
  const t = unit(d); const n = across(out, t); const a = cross(t, n); const tip = add(at, mul(t, L));
  return {
    lo: at.map((v, i) => Math.min(v, tip[i]) - W), hi: at.map((v, i) => Math.max(v, tip[i]) + W),
    d: (x, y, z) => { const q = [x - at[0], y - at[1], z - at[2]]; const u = dot(q, t); const r = Math.hypot(dot(q, a), dot(q, n) * k); return (u < 0 ? Math.hypot(r, u) - W : u > L ? Math.hypot(r, u - L) : r - W * (1 - u / L) ** 0.85) * 0.62; },
  };
}
/** Feathers lapping down a body in rows, as { h: 0 at the tucked root .. 1 at the free tip, q: across it }: `n` round it, `f` rows a unit, the axis at `y0`. */
const lap = (n, f, y0 = 0) => (x, y, z) => {
  const a = Math.atan2(x, -(y - y0)) / (Math.PI * 2); const v = z * f + 40; let row = Math.floor(v); let t = v - row; const at = (r) => ((((a * n + (r % 2) * 0.5) % 1) + 1) % 1) - 0.5; let q = at(row);
  if (t < 0.72 * (2 * Math.abs(q)) ** 1.7) { row -= 1; t += 1; q = at(row); }
  return { h: 1 - t / 1.72, q };
};

// Infernomorel (Fire, the last of the ember mushrooms): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a squat brute of soot and charcoal, shaggy at its edges, with a furnace grate of white-hot bricks set in its belly; a face
// sunk under the cap, red horned brows, slanted yellow eyes and a yellow grin; long heavy arms whose hands glow through the crust, thick
// fingers burning yellow at the tips, red-hot toes; a broad cap in overlapping dark red flaps, streaked with orange embers, and a crown of
// fire all over the top of it, white-yellow at the root and deep red where it tears off.
// It is Infernomorel Majin before the seal was set on it: the same skeleton, face and way of standing (sculpt/infernomorel_majin.mjs).
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { decal, pastBend, scaleW, sideOf as side, strand } from './lib/kit.mjs';

const RAMPS = {
  basalt: [[0, '#0c0a0c'], [0.22, '#211e21'], [0.45, '#3d393c'], [0.7, '#635e60'], [1, '#989290']],
  vein: [[0, '#6e0a06'], [0.45, '#e0300c'], [0.8, '#ff7a18'], [1, '#ffc040']],
  lava: [[0, '#6a0a06'], [0.3, '#d8300a'], [0.55, '#ff7a0e'], [0.78, '#ffc01c'], [1, '#ffee88']],
  flame: [[0, '#6a0606'], [0.2, '#b80e06'], [0.4, '#ee3a04'], [0.6, '#ff7a08'], [0.8, '#ffbe18'], [1, '#fff07a']],
  cap: [[0, '#1c0506'], [0.2, '#4a0a0a'], [0.42, '#8a0e08'], [0.62, '#c41408'], [0.78, '#f04a08'], [0.9, '#ff9414'], [1, '#ffd23c']],
  claw: [[0, '#2a0c08'], [0.28, '#a82408'], [0.52, '#f25c0a'], [0.78, '#ffa61c'], [1, '#ffe05c']],
  eye: [[0, '#f26a08'], [0.6, '#ffc21c'], [1, '#fff29a']],
};
const SIDES = ['L', 'R'];
const pair = (p, q = p) => ({ L: p, R: [-q[0], q[1], q[2]] });
const only = (j) => () => [[j, 1]];
export const J = {
  body: [0, 0.6, 7.6], chest: [0, 0.6, 11.0], head: [0, 0.4, 14.6], jaw: [0, -0.6, 13.2], cap: [0, 0.8, 18.8],
  hip: pair([4.0, 0.8, 7.4]), knee: pair([7.8, -1.9, 5.5], [7.8, -2.5, 5.5]), ankle: pair([8.9, 0.8, 2.6], [8.9, -0.4, 2.6]),
  shoulder: pair([6.8, 0.6, 14.2]), elbow: pair([11.6, 0.0, 12.2]), wrist: pair([14.4, -3.6, 10.2]),
  flame: [[0, 2.4, 24.0], [0.4, 3.2, 30.0]], spark: [0, 2.0, 30.0],
};
const EYE = [2.0, -5.1, 16.5];
const tiltEye = () => { const x = unit([0.84, 0.36, 0.56]); const y = across([0.3, -0.95, 0.1], x); return [x, y, cross(x, y)]; };
J.eye = { L: EYE, R: [-EYE[0], EYE[1], EYE[2]] };
export const EYE_AXES = Object.fromEntries(SIDES.map((s) => { const [, y, z] = tiltEye().map((v) => [side(s) * v[0], v[1], v[2]]); return [s, [cross(y, z), y, z]]; }));
const handAxes = Object.fromEntries(SIDES.map((s) => { const y = unit(add(unit(sub(J.wrist[s], J.elbow[s])), [0, -0.05, -0.5])); const z = across([side(s) * 0.75, -0.55, 0.45], y); let x = cross(y, z); if (x[1] > 0) x = mul(x, -1); return [s, [x, y, z]]; }));
const handPlace = Object.fromEntries(SIDES.map((s) => [s, placeAt(J.wrist[s], handAxes[s], 1)]));
export const HAND_AXES = Object.fromEntries(SIDES.map((s) => [s, [cross(handAxes[s][1], handAxes[s][2]), handAxes[s][1], handAxes[s][2]]]));
J.fing = Object.fromEntries(SIDES.map((s) => [s, handPlace[s].p([0, 2.9, 0.2])]));

// ---- skin weights ----------------------------------------------------------------------------------------------------

const torsoW = (p) => { const c = ss(8.2, 12.0, p[2]); return [['body', 1 - c], ['chest', c]]; };
const armCone = Object.fromEntries(SIDES.map((s) => [s, cone(J.shoulder[s], J.elbow[s], 2.5, 2.3)]));
const trunk = ell([6.0, 4.8, 6.0], [0, 0.6, 11]);
function armW(s, p) { const d = sub(J.wrist[s], J.elbow[s]); const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), d, 1.5); const h = ss(-1.0, 0.8, dot(sub(p, J.wrist[s]), unit(d))); return [[`arm${s}`, 1 - f], [`fore${s}`, f * (1 - h)], [`hand${s}`, f * h]]; }
function bodyW(p) { const s = p[0] > 0 ? 'L' : 'R'; const a = ss(-1.0, 1.5, trunk.d(...p) - armCone[s].d(...p)) * Math.max(ss(5.0, 8.0, Math.abs(p[0])), ss(13.0, 11.5, p[2]) * ss(5.2, 6.6, Math.abs(p[0]))); return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a)]; }
function legW(p) {
  const s = p[0] >= 0 ? 'L' : 'R'; const o = s === 'L' ? 'R' : 'L'; const th = sub(J.knee[s], J.hip[s]); const t = dot(sub(p, J.hip[s]), th) / dot(th, th);
  const leg = ss(-0.1, 0.5, t) * ss(10.2, 7.8, p[2]); const shin = pastBend(p, J.knee[s], th, sub(J.ankle[s], J.knee[s]), 1.3); const foot = ss(3.6, 2.2, p[2]); const mid = 0.5 * ss(1.6, 0, Math.abs(p[0]));
  return [['body', 1 - leg], [`leg${s}`, leg * (1 - shin) * (1 - mid)], [`leg${o}`, leg * (1 - shin) * mid], [`shin${s}`, leg * shin * (1 - foot)], [`foot${s}`, leg * shin * foot]];
}

/** Rock: broad facets, and cracks where slabs meet. */
const slabs = (k) => (x, y, z) => { const c1 = Math.abs(Math.sin(x * 0.75 + 1.2 * Math.sin(z * 0.8 + 0.5) + y * 0.5 + 0.9)); const c2 = Math.abs(Math.sin(z * 0.9 + 1.0 * Math.sin(x * 0.7 + y * 0.6) + 0.4)); return k * (0.6 * Math.sin(x * 1.5 + z) * Math.sin(y * 1.4 - z * 1.2 + 1) - 1.3 * ss(0.15, 0.02, c1) - 1.3 * ss(0.14, 0.02, c2)); };
const rockPaint = (p, n, { cav, ridge }) => ({ m: 'basalt', s: 0.6 - 0.85 * cav + 0.75 * (ridge - 0.25) + 0.2 * n[2] + 0.05 * Math.sin(p[0] * 2.7 + p[2] * 3.1) });

/** Shaggy edges: tufts of sooty hide grown out of the shoulders, the flanks and the seat. */
function shag(f) {
  const tuft = (at, d, L, r) => { const D = unit(d); f.add(cone(add(at, mul(D, -r * 0.5)), add(at, mul(D, L)), r, 0.14), 0.5); };
  for (const k of [1, -1]) for (const [x, y, z, dx, dy, dz, L, r] of [[6.8, 1.6, 16.2, 0.7, 0.4, 0.8, 2.4, 1.2], [8.6, 1.4, 15.6, 0.7, 0.5, 0.5, 2.2, 1.1], [4.6, 4.2, 15.0, 0.5, 0.7, -0.6, 2.4, 1.3], [2.0, 4.8, 13.0, 0.2, 0.6, -0.9, 2.4, 1.4], [5.4, 3.6, 11.0, 0.5, 0.6, -0.8, 2.6, 1.4], [5.8, 1.0, 8.4, 0.8, 0.3, -0.7, 2.4, 1.3], [3.6, 4.4, 8.4, 0.3, 0.6, -0.9, 2.4, 1.4], [1.2, 5.0, 9.6, 0.1, 0.6, -1, 2.4, 1.4], [2.4, 3.8, 5.6, 0.2, 0.5, -1, 2.0, 1.2], [11.8, 1.6, 13.2, 0.4, 0.7, 0.8, 2.6, 1.2]]) tuft([k * x, y, z], [k * dx, dy, dz], L, r);
}

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(661); const jit = (a) => (R() * 2 - 1) * a;
  const b = body(S); const l = legs(S); feet(S); hands(S); grate(S, b); embers(S, b, l); head(S); cap(S); crown(S, R, jit);
  return S.finish({ aoGain: 0.7, lift: 0.12, cull: 0.004 });
}

function body(S) {
  const f = field([-17.5, -8, 4], [17.5, 8.5, 21], 0.24);
  f.add(ell([6.3, 4.8, 4.6], [0, 0.7, 8.6])); f.add(ell([6.5, 4.6, 3.9], [0, 0.6, 13.2]), 1.6);
  f.add(cone([0, 0.6, 15.5], [0, 0.7, 19.6], 4.6, 5.0), 1.2);                                          // the stem the cap sits on
  f.add(both(ell([3.0, 1.9, 2.4], [2.8, 3.7, 13.2])), 0.3); f.add(both(ell([2.8, 1.8, 2.2], [2.5, 3.9, 9.0])), 0.3); f.add(both(ell([2.6, 2.3, 2.0], [2.5, 3.2, 6.4])), 0.25);
  f.add(both(ell([2.7, 1.5, 1.8], [3.0, -3.3, 12.0])), 0.25); f.add(both(ell([1.8, 2.8, 1.9], [5.0, -0.6, 9.2])), 0.3); f.add(both(ell([1.7, 2.6, 1.6], [4.8, -0.8, 6.7])), 0.3);
  for (const s of SIDES) {
    const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const k = side(s); const fx = unit(sub(w, e)); const o = across([k, 0, 0.6], fx); const B = [o, cross(fx, o), fx];
    f.add(ell([3.0, 3.0, 2.9], add(a, [k * 0.4, 0, 0.1])), 0.25); f.add(cone(a, e, 2.35, 2.1), 0.5); f.add(ell([2.0, 2.1, 2.2], add(lerp3(a, e, 0.6), [0, -0.5, 0.3])), 0.2);
    f.add(cone(e, w, 2.5, 2.7), 0.4);
    for (const [u, g, r] of [[0.15, 0.2, 1.9], [0.3, 1.7, 1.8], [0.35, -1.4, 1.8], [0.5, 3.0, 1.8], [0.75, 0.6, 2.0], [0.8, -0.9, 1.9], [0.85, 2.2, 1.9], [0.9, -2.4, 1.8]]) f.add(ell([r, r, r * 1.15], add(lerp3(e, w, u), add(mul(B[0], Math.cos(g) * 1.3), mul(B[1], Math.sin(g) * 1.3))), B), 0.12);
  }
  shag(f);
  f.warp(f.lo, f.hi, slabs(0.09));
  S.surface('body', f, { tris: 4600, crease: 0.9, ao: 0.35, skin: bodyW, paint: rockPaint });
  return f;
}

function legs(S) {
  const f = field([-13.5, -7, 1.4], [13.5, 7, 10.5], 0.23);
  f.add(ell([5.2, 4.2, 2.6], [0, 0.7, 7.0]));
  for (const s of SIDES) { const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; const m = side(s); f.add(cone(h, k, 3.3, 2.9), 0.6); f.add(ell([2.7, 2.6, 2.4], add(k, [m * 0.2, 0.2, 0.4])), 0.15); f.add(cone(add(k, [0, 0.4, 0]), a, 2.5, 2.1), 0.4); f.add(ell([1.9, 1.9, 1.7], add(a, [m * 0.3, 1.1, 0.4])), 0.12); }
  f.warp(f.lo, f.hi, slabs(0.12));
  S.surface('legs', f, { tris: 1500, crease: 0.9, ao: 0.45, skin: legW, paint: rockPaint });
  return f;
}

function feet(S) {
  const foot = field([-4.6, -6.6, -0.6], [4.6, 4, 4], 0.17);
  foot.add(ell([2.3, 2.3, 1.6], [0, 0.9, 1.4])); foot.add(ell([2.9, 2.3, 1.5], [0, -1.3, 1.45]), 0.5); for (const x of [-1.85, 0, 1.85]) foot.add(ell([1.05, 1.5, 1.05], [x, -2.8 + 0.12 * x * x, 1.15]), 0.1);
  foot.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.2); foot.warp(foot.lo, foot.hi, slabs(0.08));
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = side(s) * 22 * DEG; const pl = placeAt([a[0], a[1] - 0.2, 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); const skin = (p) => { const f = ss(3.6, 2.2, p[2]); return [[`shin${s}`, 1 - f], [`foot${s}`, f]]; };
    S.surface(`foot ${s}`, foot, { tris: 460, place: pl, crease: 0.7, ao: 0.45, skin, paint: rockPaint });
    [-1.85, 0, 1.85].forEach((x, i) => { const y = -3.6 + 0.12 * x * x; claw(S, `toe claw ${s}${i}`, [[x, y + 0.7, 1.35], [x * 1.06, y - 1.0, 1.4], [x * 1.1, y - 2.5, 0.15]].map((p) => pl.p(p)), 0.95, pl.n([0, 0, 1]), only(`foot${s}`), 5); });
  }
}
/** A claw that burns towards its tip: charred at the root, yellow at the point. */
function claw(S, name, pts, w, up, skin, seg = 7) {
  S.sweep(name, { pts, seg, sides: 7, up, caps: false, ao: 0.2, width: (t) => w * (1 - t ** 2.1) * (0.85 + 0.15 * Math.sin(Math.PI * t)) + 0.03, thick: (t) => w * 1.1 * (1 - t ** 2.1) + 0.03, paint: ({ t, top, side: x }) => ({ m: 'claw', s: 0.2 + 0.72 * t ** 0.8 + 0.2 * Math.max(0, top) * ss(0.1, 0.5, t) - 0.1 * Math.abs(x), glow: 0.42 * ss(0.2, 0.9, t) }), skin });
}

function hands(S) {
  const palm = field([-4.4, -2, -3.6], [4.4, 5.2, 3.6], 0.17);
  palm.add(ell([2.6, 2.7, 1.9], [0, 1.0, 0])); for (let i = 0; i < 3; i++) palm.add(ell([1.15, 1.3, 1.15], [1.75 - i * 1.75, 2.8 - Math.abs(i - 1) * 0.3, 0.35]), 0.1); palm.add(ell([1.2, 1.5, 1.2], [2.5, 0.9, -1.0]), 0.15);
  palm.warp(palm.lo, palm.hi, slabs(0.09));
  const fing = field([-4.8, 1.6, -3.4], [4.8, 6.6, 2.4], 0.17); for (let i = 0; i < 3; i++) { const x = 1.85 - i * 1.85; fing.add(cone([x, 2.8, 0.4], [x * 1.18, 4.5, 0.45], 1.08, 0.98), 0.05); }
  for (const s of SIDES) {
    const pl = handPlace[s]; const ax = handAxes[s];
    S.surface(`palm ${s}`, palm, { tris: 620, place: pl, crease: 0.8, ao: 0.4, skin: (p) => { const w = ss(-1.4, 0.4, dot(sub(p, J.wrist[s]), ax[1])); return [[`fore${s}`, 1 - w], [`hand${s}`, w]]; }, paint: rockPaint });
    S.surface(`fingers ${s}`, fing, { tris: 320, place: pl, crease: 0.7, ao: 0.4, skin: (p) => { const w = ss(-0.6, 0.7, dot(sub(p, J.fing[s]), ax[1])); return [[`hand${s}`, 1 - w], [`fing${s}`, w]]; }, paint: (p, n, q) => { const r = rockPaint(p, n, q); return p[1] > 3.2 ? { m: 'claw', s: 0.16 + 0.16 * (p[1] - 3.2), glow: 0.1 } : r; } });
    for (let i = 0; i < 3; i++) { const x = (1.85 - i * 1.85) * 1.18; const L = [3.9, 4.5, 4.1][i]; claw(S, `claw ${s}${i}`, [[x, 4.0, 0.45], [x * 1.12, 4.0 + L * 0.42, 0.75], [x * 1.16, 4.0 + L * 0.78, -0.3], [x * 1.1, 4.0 + L, -2.3]].map((p) => pl.p(p)), 1.3, pl.n([0, 0.2, 1]), only(`fing${s}`)); }
    claw(S, `thumb claw ${s}`, [[2.6, 1.3, -1.0], [3.7, 2.8, -1.5], [3.6, 4.4, -2.6], [2.7, 5.4, -3.9]].map((p) => pl.p(p)), 0.98, pl.n([0.6, 0, 0.6]), only(`hand${s}`), 6);
  }
}

/** The furnace in its belly: a red-hot frame and two rows of white-hot bricks behind bars. */
function grate(S, f) {
  const c = [0, -4.8, 8.9]; const Y = unit([0, 0.1, 1]); const half = (t) => 1 - Math.abs(2 * t - 1) ** 4; const line = (h) => [add(c, mul(Y, -h)), c, add(c, mul(Y, h))];
  decal(S, 'grate frame', f, { pts: line(3.15), w: (t) => 3.9 * half(t) ** 0.5 + 0.02, seg: 12, across: 8, m: 'vein', shade: (t, x) => 0.42 - 0.3 * ss(0.7, 1, Math.max(Math.abs(x), Math.abs(2 * t - 1))), glow: 0.2, skin: torsoW, lift: 0.12, ao: 0.1 });
  const cell = (v, n) => { const q = ((v + 1) / 2) * n; const r = q - Math.floor(q); return Math.min(r, 1 - r); };
  decal(S, 'grate bricks', f, { pts: line(2.6), w: (t) => 3.3 * half(t) ** 0.5 + 0.02, seg: 24, across: 24, m: 'lava', shade: (t, x) => { const e = Math.min(cell(x, 4) * 1.7, cell(2 * t - 1, 2) * 2.2); return 0.36 + 0.62 * ss(0.12, 0.42, e) - 0.12 * Math.hypot(x, 2 * t - 1); }, glow: (t, x) => 0.42 * ss(0.12, 0.4, Math.min(cell(x, 4) * 1.7, cell(2 * t - 1, 2) * 2.2)), skin: torsoW, lift: 0.24, ao: 0 });
}

/** Where the fire shows through: the forearms and hands most of all, a glow here and there on the legs, one long burn on the back. */
function embers(S, b, l) {
  let n = 0;
  const v = (f, skin, pts, w = 0.3) => decal(S, `vein ${n++}`, f, { pts, w: (t) => w * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08))), seg: Math.max(5, Math.round(pts.length * 2.6)), m: 'vein', shade: (t, x) => 0.95 - 0.5 * Math.abs(x), glow: (t, x) => 0.42 * (1 - 0.6 * Math.abs(x)), skin, lift: 0.1, ao: 0 });
  for (const s of SIDES) {
    const k = side(s); const e = J.elbow[s]; const w = J.wrist[s]; const fx = unit(sub(w, e)); const o = across([k, 0, 0.6], fx); const q = cross(fx, o); const P = (u, g) => add(lerp3(e, w, u), add(mul(o, Math.cos(g) * 3), mul(q, Math.sin(g) * 3)));
    for (const [g, W] of [[0.35, 0.62], [-0.55, 0.42], [1.3, 0.5], [2.4, 0.42], [-1.5, 0.36]]) v(b, bodyW, [P(0.02, g), P(0.35, g + 0.12), P(0.7, g - 0.08), P(1.1, g + 0.05)], W);
    v(b, bodyW, [P(0.55, 0.35), P(0.62, 0.9), P(0.72, 1.35)], 0.26); v(b, bodyW, [P(0.7, -0.5), P(0.8, 0), P(0.9, 0.4)], 0.26);
    const kn = J.knee[s]; v(l, legW, [add(kn, [-k * 1.0, -2.9, 0.7]), add(kn, [k * 0.3, -3.0, 0.4]), add(kn, [k * 1.4, -2.6, 0.6])], 0.5); v(l, legW, [add(J.ankle[s], [-k * 0.6, -2.2, 1.0]), add(J.ankle[s], [k * 0.8, -2.2, 0.8])], 0.24);
    v(b, bodyW, [[k * 4.4, -3.6, 13.0], [k * 5.6, -3.0, 12.2], [k * 6.0, -2.6, 10.8]], 0.34);
  }
  v(b, bodyW, [[-2.6, 5.2, 13.0], [-3.4, 5.0, 11.0], [-4.4, 4.6, 9.0]], 0.42);
}

const mouthZ = (x) => 13.7 + 0.1 * x * x;
function head(S) {
  const f = field([-6.6, -7.4, 10.4], [6.6, 3, 20.6], 0.15);
  f.add(ell([4.3, 3.6, 3.7], [0, -1.6, 15.8])); f.add(ell([3.7, 2.4, 2.1], [0, -2.7, 15.0]), 0.8); f.add(both(ell([1.4, 1.2, 1.0], [2.9, -3.2, 15.7])), 0.5);
  f.add(both(cone([0.5, -5.3, 16.8], [3.4, -4.2, 18.4], 0.62, 0.62)), 0.35); f.add(both(cone([3.4, -4.2, 18.4], [5.2, -3.0, 20.0], 0.62, 0.12)), 0.25);        // brows that run out into horns
  f.add(both(cone([3.7, -2.4, 16.8], [6.3, -1.8, 17.8], 1.0, 0.12)), 0.35); f.add(both(cone([3.9, -2.0, 15.4], [6.2, -1.2, 15.8], 0.85, 0.12)), 0.35);         // spikes off the cheeks
  f.add(cone([0, -4.6, 18.4], [0, -4.2, 20.3], 0.8, 0.15), 0.4); f.add(both(cone([1.5, -4.3, 18.6], [1.8, -3.9, 20.2], 0.7, 0.15)), 0.4);
  f.sub(both(ell([1.35, 1.0, 0.72], [EYE[0], EYE[1] - 0.15, EYE[2]], tiltEye())), 0.12);
  f.sub({ d: (x, y, z) => Math.max(z - mouthZ(x) - 0.62 * ss(4.3, 3.1, Math.abs(x)), y + 1.2, Math.abs(x) - 4.4), lo: [-4.6, -7.4, 10], hi: [4.6, -1, 15.8] }, 0.06);
  for (let i = -3; i <= 3; i++) { const x = i * 1.02; f.add(cone([x, -4.75 + 0.1 * x * x, mouthZ(x) + 0.85], [x + 0.1, -4.85 + 0.1 * x * x, mouthZ(x) - 0.45 + 0.06 * i * i], 0.46, 0.05), 0.04); }
  f.warp([-6.6, -7.4, 15], [6.6, 3, 20.6], slabs(0.07));
  const lavaMouth = (p, n) => p[2] < mouthZ(p[0]) + 0.75 && n[2] < -0.45 && p[1] > -4.4 + 0.1 * p[0] * p[0];
  S.surface('head', f, { whole: true, skin: only('head'), tris: 2100, crease: 0.75, error: 0.03, ao: 0.35, colour: 1, paint: (p, n, q) => {
    const T = tiltEye(); const d = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; if (Math.hypot(dot(T[0], d) / 1.5, dot(T[1], d) / 1.7, dot(T[2], d) / 0.82) < 1) return { m: 'basalt', s: 0.02 };
    if (lavaMouth(p, n)) return { m: 'lava', s: 0.75, glow: 0.4 };
    if (p[1] < -2.4 && p[2] > 17.6 && p[2] < 19.6 && Math.abs(p[0]) > 0.7 && q.ridge > 0.36) return { m: 'vein', s: 0.3 + 0.3 * q.ridge, glow: 0.12 };   // the brows are red-hot along their edge
    return rockPaint(p, n, q);
  } });
  // the fire behind the teeth, and the jaw with its own row
  const g = field([-4.8, -5.4, 11], [4.8, 0, 16.4], 0.2); g.add(ell([3.75, 2.85, 1.7], [0, -1.55, 13.75])); g.add(both(ell([1.35, 1.5, 1.15], [2.75, -2.75, 14.55])), 0.4); S.surface('mouth fire', g, { whole: true, skin: (p) => [['jaw', ss(14.2, 13.2, p[2])], ['head', 1 - ss(14.2, 13.2, p[2])]], tris: 200, ao: 0, paint: (p) => ({ m: 'lava', s: 0.88 - 0.05 * Math.abs(p[0]) + 0.12 * Math.sin(p[0] * 3), glow: 0.6 }) });
  const j = field([-5.4, -7, 9.4], [5.4, 2, 15.2], 0.16);
  j.add(ell([4.2, 3.4, 2.3], [0, -1.5, 12.7])); j.add(cone([-2.0, -4.0, 12.2], [2.0, -4.0, 12.2], 0.95, 0.95), 0.5); j.add(both(cone([2.0, -4.0, 12.2], [3.9, -1.8, 13.4], 0.95, 0.95)), 0.5);
  j.sub({ d: (x, y, z) => mouthZ(x) - 0.95 * ss(4.3, 3.1, Math.abs(x)) - z, lo: [-5.4, -7, 12], hi: [5.4, 2, 15.4] }, 0.06); j.sub(ell([3.3, 2.7, 1.5], [0, -1.5, 13.8]), 0.1);
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 1.04; j.add(cone([x, -4.45 + 0.1 * x * x, mouthZ(x) - 1.15], [x - 0.08, -4.6 + 0.1 * x * x, mouthZ(x) + 0.1], 0.42, 0.05), 0.04); }
  S.surface('jaw', j, { whole: true, skin: only('jaw'), tris: 900, crease: 0.7, ao: 0.35, paint: (p, n, q) => (n[2] > 0.3 && p[1] > -3.6 + 0.1 * p[0] * p[0] ? { m: 'lava', s: 0.7, glow: 0.4 } : rockPaint(p, n, q)) });
  for (const s of SIDES) {
    const e = field([0.3, -7, 15.2], [3.8, -3.6, 17.8], 0.09); e.add(ell([1.3, 0.36, 0.52], EYE, tiltEye())); const T = tiltEye();
    S.surface(`eye ${s}`, e, { place: s === 'L' ? null : placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]), skin: only(`eye${s}`), tris: 130, ao: 0, paint: (p) => { const d = sub(p, EYE); const u = dot(T[0], d); const v = dot(T[2], d); return { m: 'eye', s: 1.05 - 0.75 * Math.hypot((u + 0.25) / 1.2, (v - 0.08) / 0.55), glow: 0.65 }; } });
  }
  // cracks up the forehead
  for (const [i, p] of [[[0.5, -5.2, 17.4], [0.9, -4.8, 18.4], [0.7, -4.4, 19.4]], [[-0.7, -5.2, 17.6], [-1.0, -4.7, 18.8]], [[3.9, -3.0, 15.8], [4.2, -2.4, 16.6], [4.2, -1.6, 17.4]], [[-3.9, -3.0, 15.8], [-4.2, -2.4, 16.6], [-4.2, -1.6, 17.4]]].entries()) decal(S, `face vein ${i}`, f, { pts: p, w: (t) => 0.17 * (1 - 0.7 * t), seg: 5, m: 'vein', s: 0.7, glow: 0.45, skin: only('head'), ao: 0 });
}

// ---- the cap: tipped back, so the camera, which looks down on it, still sees the face -------------------------------------

const TILT = -15 * DEG; const CAP = [14.6, 13.4, 8.6];
const capPlace = placeAt([0, 1.7, 20.2], [[1, 0, 0], [0, Math.cos(TILT), Math.sin(TILT)], [0, -Math.sin(TILT), Math.cos(TILT)]]);
function cap(S) {
  const [rx, ry, rz] = CAP; const f = field([-17, -16, -3.6], [17, 16, 10.4], 0.3); const wave = (a) => 0.7 * Math.sin(a * 3 + 0.6) + 0.45 * Math.sin(a * 7 + 1.9);
  // flaps: three rings, each sliding out from under the one above, their edges ragged
  const flap = (a, h) => { const q = h * 2.7 + 0.2 * Math.sin(a * 5 + 1) + 0.12 * Math.sin(a * 11); const r = q - Math.floor(q); return r; };
  f.add(ell(CAP, [0, 0, 0])); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => z + 1.6 - 0.6 * wave(Math.atan2(x, -y)) }, 1.5); f.sub(ell([rx - 2.0, ry - 2.0, 3.8], [0, 0, -2.6]), 0.8);
  f.warp(f.lo, f.hi, (x, y, z) => { const a = Math.atan2(x, -y); const r = Math.hypot(x / rx, y / ry); const h = z / rz; const top = ss(-0.1, 0.05, h); return top * 0.7 * (1 - flap(a, h)) - 0.3 * top + 0.12 * Math.sin(a * 17 + z) * top + ss(0.6, -0.4, z) * ss(0.94, 0.86, r) * 0.42 * Math.sin(a * 24); });
  S.surface('cap', f, {
    tris: 4400, crease: 0.9, ao: 0.4, place: capPlace, colour: 1.3, error: 0.03, whole: true, skin: () => [['cap', 1]],
    paint: (p, n, { cav, ridge }) => {
      const [x, y, z] = p; const a = Math.atan2(x, -y); const r = Math.hypot(x / rx, y / ry); const h = z / rz;
      if (n[2] < -0.12 && r < 0.95) return { m: 'cap', s: 0.2 + 0.22 * Math.sin(a * 24) - 0.3 * cav - 0.2 * ss(0.6, 0.35, r), glow: 0.04 };
      const q = flap(a, h); const patch = Math.sin(a * 4 + 1.2 + 1.5 * Math.sin(h * 5)) * Math.sin(h * 7 + a * 2) + 0.35 * Math.sin(a * 13 + h * 9);      // embers in streaks along the flaps
      const lit = ss(0.42, 0.95, patch) * ss(-0.02, 0.15, h);
      return { m: 'cap', s: 0.3 + 0.32 * ss(-0.1, 0.5, h) + 0.16 * (1 - q) + 0.5 * lit + 0.3 * ss(0.62, 0.9, h) - 0.45 * cav + 0.2 * (ridge - 0.3) - 0.2 * ss(0.05, -0.15, h), glow: 0.34 * Math.max(lit, ss(0.65, 0.95, h)) };
    },
  });
}

/** A point of the creature in the cap's own frame. */
const local = (p) => { const d = sub(p, [0, 1.7, 20.2]); const c = Math.cos(TILT); const s = Math.sin(TILT); return [d[0], d[1] * c + d[2] * s, -d[1] * s + d[2] * c]; };

/** The crown of fire: licks grown out of one sheet over the top of the cap, tall in the middle, some torn off at the rim. */
function crown(S, R, jit) {
  const f = field([-15.5, -13, 20], [15.5, 16, 43.5], 0.36); const flW = (p) => { const b = ss(26.5, 33, p[2]); const a = ss(23.0, 25.5, p[2]); return [['cap', 1 - a], ['flame1', a * (1 - b)], ['flame2', a * b]]; };
  const at = (a, el) => capPlace.p([CAP[0] * 0.9 * Math.sin(a) * Math.cos(el), -CAP[1] * 0.9 * Math.cos(a) * Math.cos(el), CAP[2] * 0.86 * Math.sin(el)]);
  const bed = ell([9.6, 8.8, 6.0], [0, 0, 3.4]); f.add({ lo: [-13, -12, 20], hi: [13, 14, 33], d: (x, y, z) => { const q = local([x, y, z]); return Math.max(bed.d(...q), 2.6 - q[2]); } });
  const licks = []; const N = 9;
  const lick = (root, L, r, lean, sgn) => {
    const bend = sgn * 0.2 * L; const pts = [root, add(root, [lean[0] * 0.3 + bend * 0.45, lean[1] * 0.3, L * 0.3]), add(root, [lean[0] * 0.65 - bend * 0.55, lean[1] * 0.65, L * 0.62]), add(root, [lean[0] + bend * 0.75, lean[1], L])];
    const w = (t) => r * (1 - 0.18 * t) * (1 - t ** 1.7) + 0.08; const S9 = Array.from({ length: N + 1 }, (_, i) => ({ p: spline(pts, i / N), r: w(i / N), t: i / N })); licks.push(S9);
    for (let i = 0; i < N; i++) f.add(cone(S9[i].p, S9[i + 1].p, S9[i].r, S9[i + 1].r), i < 3 ? 1.8 : 0.4);
  };
  let q = 0; const ring = (n, el, L, r, out, off) => { for (let i = 0; i < n; i++) { const a = ((i + off + jit(0.2)) / n) * Math.PI * 2; const o = [Math.sin(a), -Math.cos(a)]; lick(at(a, el * DEG), L * (0.72 + 0.6 * R()), r * (0.85 + 0.3 * R()), [o[0] * out + jit(0.8), o[1] * out + 0.8], q++ % 2 ? 1 : -1); } };
  ring(13, 38, 8.8, 1.55, 1.8, 0); ring(9, 52, 11.2, 2.3, 0.9, 0.5); ring(6, 70, 13.4, 2.8, 0.2, 0.2); lick(at(0.4, 86 * DEG), 16.0, 3.0, [0.6, 1.0], 1); lick(at(2.8, 80 * DEG), 14.0, 2.8, [-1.6, 1.0], -1);
  // how far up its own lick a point lies: 0 at the root, 1 at the tip
  const up = (p) => { let m = 1e9; let t = 0; for (const L of licks) for (let i = 0; i < N; i++) { const a = L[i]; const b = L[i + 1]; const d = sub(b.p, a.p); const k = clamp(dot(sub(p, a.p), d) / dot(d, d)); const e = Math.hypot(p[0] - a.p[0] - d[0] * k, p[1] - a.p[1] - d[1] * k, p[2] - a.p[2] - d[2] * k) - mix(a.r, b.r, k); if (e < m) { m = e; t = (i + k) / N; } } return t; };
  S.surface('crown', f, {
    tris: 5600, error: 0.05, ao: 0, occludes: false, whole: true, colour: 1.1, skin: flW,
    paint: (p) => { const t = up(p); const v = 0.88 - 0.78 * ss(0.14, 0.95, t) + 0.1 * Math.sin(p[0] * 1.1 + p[2] * 0.9 + p[1] * 0.6) - 0.16 * ss(4.4, 2.4, local(p)[2]); return { m: 'flame', s: v, glow: 0.32 * ss(0.3, 0.95, v) + 0.04 }; },
  });
  // sparks torn loose
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + 0.4; const p = [(6 + 5 * R()) * Math.sin(a), 2 - 6 * Math.cos(a), 32 + 7.5 * R()]; strand(S, `spark ${i}`, { pts: [p, add(p, [0.4, 0, 0.9]), add(p, [0.1, 0, 2.0])], out: [Math.sin(a), -Math.cos(a), 0], W: 0.55, seg: 3, head: 0.1, m: 'flame', base: 0.5, tipS: 0.25, ao: 0, ghost: true, glow: () => 0.25, skin: only('spark') }); }
}
export default { build, J };

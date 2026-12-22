// Infernomorel, Majin form: a mushroom demon of half-cooled lava. Sculpted, a body of its own (the base form stays a scad).
//
// From the sprite: a squat body of charcoal basalt split by glowing red veins (a whole delta of them down the back), a face sunk under the
// cap with horned brows, slanted red eyes and a jagged grin full of fire, the Majin seal on the belly (an orange ring round a
// red disc with a cracked bolt), long heavy arms with rows of rock spikes and huge claws that burn towards their tips, short
// legs with three glowing toes, and a wide cap: a broken crust of black slabs with lit windows, glowing gills underneath, and a
// crater that throws up a tall crimson blaze leaning to its left with black smoke tearing off its top.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, rbox, rng, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { pastBend, scaleW } from './lib/parts.mjs';
import { decal, mesh, plate, side, strand, wisp } from './ravatar.mjs';
import { tongue } from './ravatar_fire.mjs';

const RAMPS = {
  basalt: [[0, '#0b0a0c'], [0.25, '#1f1c1e'], [0.5, '#393335'], [0.75, '#5a5151'], [1, '#8a7d79']],
  vein: [[0, '#5e0a08'], [0.45, '#d2200e'], [0.8, '#ff5a1c'], [1, '#ffa040']],
  lava: [[0, '#4a0808'], [0.3, '#b41a0c'], [0.6, '#f2500f'], [0.85, '#ff9420'], [1, '#ffd25a']],
  flame: [[0, '#1c0508'], [0.16, '#4e0610'], [0.36, '#980f12'], [0.58, '#dd2a0e'], [0.78, '#ff6412'], [1, '#ffa02c']],
  smoke: [[0, '#0d0a0c'], [0.5, '#261d1f'], [1, '#4a3a39']],
  claw: [[0, '#1a090a'], [0.35, '#6a110c'], [0.65, '#d8380e'], [0.88, '#ff8a1e'], [1, '#ffcf62']],
  eye: [[0, '#c01008'], [0.6, '#ff2a14'], [1, '#ff9a60']],
  seal: [[0, '#5c0608'], [0.5, '#c21410'], [1, '#ff4a2a']],
};
const SIDES = ['L', 'R'];
const pair = (p, q = p) => ({ L: p, R: [-q[0], q[1], q[2]] });
const only = (j) => () => [[j, 1]];
export const J = {
  body: [0, 0.6, 7.6], chest: [0, 0.6, 11.0], head: [0, 0.4, 14.6], jaw: [0, -0.6, 13.2], cap: [0, 0.8, 18.4],
  hip: pair([4.0, 0.8, 7.4]), knee: pair([7.8, -1.9, 5.5], [7.8, -2.5, 5.5]), ankle: pair([8.9, 0.8, 2.6], [8.9, -0.4, 2.6]),
  shoulder: pair([6.8, 0.6, 14.2]), elbow: pair([11.6, 0.0, 12.2]), wrist: pair([14.4, -3.6, 10.2]),
  flame: [[0.4, 2.0, 23.4], [1.6, 2.2, 29.4]], smoke: [4.6, 2.0, 34.4],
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
const rockPaint = (p, n, { cav, ridge }) => ({ m: 'basalt', s: 0.54 - 0.85 * cav + 0.75 * (ridge - 0.25) + 0.2 * n[2] + 0.05 * Math.sin(p[0] * 2.7 + p[2] * 3.1) });

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(666); const jit = (a) => (R() * 2 - 1) * a;
  const b = body(S); const l = legs(S); feet(S); hands(S); spikes(S, jit); seal(S, b); veins(S, b, l); const h = head(S); void h; cap(S, R); blaze(S, R, jit);
  return S.finish({ aoGain: 0.75, lift: 0.12, cull: 0.004 });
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
  f.warp(f.lo, f.hi, slabs(0.13));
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
  S.sweep(name, { pts, seg, sides: 7, up, caps: false, ao: 0.2, width: (t) => w * (1 - t ** 2.1) * (0.85 + 0.15 * Math.sin(Math.PI * t)) + 0.03, thick: (t) => w * 1.1 * (1 - t ** 2.1) + 0.03, paint: ({ t, top, side: x }) => ({ m: 'claw', s: 0.12 + 0.72 * t ** 1.1 + 0.2 * Math.max(0, top) * ss(0.1, 0.5, t) - 0.1 * Math.abs(x), glow: 0.4 * ss(0.35, 0.95, t) }), skin });
}

function hands(S) {
  const palm = field([-4.4, -2, -3.6], [4.4, 5.2, 3.6], 0.17);
  palm.add(ell([2.6, 2.7, 1.9], [0, 1.0, 0])); for (let i = 0; i < 3; i++) palm.add(ell([1.15, 1.3, 1.15], [1.75 - i * 1.75, 2.8 - Math.abs(i - 1) * 0.3, 0.35]), 0.1); palm.add(ell([1.2, 1.5, 1.2], [2.5, 0.9, -1.0]), 0.15);
  palm.warp(palm.lo, palm.hi, slabs(0.09));
  const fing = field([-4.8, 1.6, -3.4], [4.8, 6.6, 2.4], 0.17); for (let i = 0; i < 3; i++) { const x = 1.85 - i * 1.85; fing.add(cone([x, 2.8, 0.4], [x * 1.18, 4.5, 0.45], 1.08, 0.98), 0.05); }
  for (const s of SIDES) {
    const pl = handPlace[s]; const ax = handAxes[s];
    S.surface(`palm ${s}`, palm, { tris: 620, place: pl, crease: 0.8, ao: 0.4, skin: (p) => { const w = ss(-1.4, 0.4, dot(sub(p, J.wrist[s]), ax[1])); return [[`fore${s}`, 1 - w], [`hand${s}`, w]]; }, paint: rockPaint });
    S.surface(`fingers ${s}`, fing, { tris: 320, place: pl, crease: 0.7, ao: 0.4, skin: (p) => { const w = ss(-0.6, 0.7, dot(sub(p, J.fing[s]), ax[1])); return [[`hand${s}`, 1 - w], [`fing${s}`, w]]; }, paint: (p, n, q) => { const r = rockPaint(p, n, q); return p[1] > 4.0 ? { m: 'claw', s: 0.12 + 0.12 * (p[1] - 4) } : r; } });
    for (let i = 0; i < 3; i++) { const x = (1.85 - i * 1.85) * 1.18; const L = [4.7, 5.4, 4.9][i]; claw(S, `claw ${s}${i}`, [[x, 4.0, 0.45], [x * 1.12, 4.0 + L * 0.42, 0.75], [x * 1.16, 4.0 + L * 0.78, -0.3], [x * 1.1, 4.0 + L, -2.3]].map((p) => pl.p(p)), 1.06, pl.n([0, 0.2, 1]), only(`fing${s}`)); }
    claw(S, `thumb claw ${s}`, [[2.6, 1.3, -1.0], [3.7, 2.8, -1.5], [3.6, 4.4, -2.6], [2.7, 5.4, -3.9]].map((p) => pl.p(p)), 0.98, pl.n([0.6, 0, 0.6]), only(`hand${s}`), 6);
  }
}

function spikes(S, jit) {
  // rock spikes in a row up the outside of the forearms, and over the shoulders
  const sp = (name, root, dir, L, W, out, skin, tone = 0) => plate(S, name, { root, dir, out: across(out, unit(dir)), L: L * (1 + jit(0.08)), W, T: 0.75, m: 'basalt', lit: 0.56, tone, grain: 0.06, base: 1, waist: 0.12, tip: 1.15, bow: 0.02, seg: 4, sides: 6, skin });
  for (const s of SIDES) {
    const e = J.elbow[s]; const w = J.wrist[s]; const k = side(s); const fx = unit(sub(w, e)); const o = across([k * 0.7, 0.35, 0.75], fx); const q = cross(fx, o);
    [[-0.05, 0, 4.6, 1.2], [0.25, 0.35, 4.2, 1.1], [0.25, -0.45, 3.6, 1.0], [0.55, 0, 4.4, 1.15], [0.6, 0.7, 3.2, 0.95], [0.85, 0.2, 3.6, 1.05], [0.85, -0.55, 3.0, 0.95]].forEach(([u, g, L, W], i) => { const r = add(mul(o, Math.cos(g)), mul(q, Math.sin(g))); sp(`fore spike ${s}${i}`, add(lerp3(e, w, u), mul(r, 2.2)), add(add(mul(r, 1), mul(fx, -0.55)), [0, 0, 0.25]), L, W, cross(r, fx), only(`fore${s}`), jit(0.06)); });
    const a = J.shoulder[s]; [[[k * 0.5, -0.4, 1], [k * 0.9, -0.9, 2.2], 3.4], [[k * 0.9, 0.5, 0.8], [k * 2.0, 0.8, 1.9], 3.0], [[k * 0.3, 0.9, 0.9], [k * 0.4, 1.8, 2.0], 2.8]].forEach(([d, at, L], i) => sp(`shoulder spike ${s}${i}`, add(a, at), d, L, 1.1, [0, 1, 0], only(`arm${s}`), jit(0.06)));
  }
}

function seal(S, f) {
  const c = [0, -4.6, 8.6]; const skin = torsoW; const X = [1, 0, 0]; const Y = [0, 0.12, 1];
  const ring = (r) => Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return add(c, add(mul(X, Math.cos(a) * r), mul(Y, Math.sin(a) * r))); });
  decal(S, 'seal ground', f, { pts: [add(c, mul(Y, -2.75)), c, add(c, mul(Y, 2.75))], w: (t) => 2.75 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) + 0.02, seg: 12, across: 6, m: 'basalt', s: 0.12, skin, lift: 0.12, ao: 0.1 });
  decal(S, 'seal disc', f, { pts: [add(c, mul(Y, -1.65)), c, add(c, mul(Y, 1.65))], w: (t) => 1.65 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) + 0.02, seg: 10, across: 6, m: 'seal', shade: (t, x) => 0.62 - 0.42 * Math.hypot(2 * t - 1 - 0.3, x * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) + 0.3), glow: 0.35, skin, lift: 0.2, ao: 0 });
  decal(S, 'seal ring', f, { pts: ring(2.25), w: 0.36, seg: 30, m: 'lava', s: 0.68, glow: 0.55, skin, lift: 0.22, ao: 0, line: true });
  decal(S, 'seal bolt', f, { pts: [[0.1, 1.6], [-0.35, 0.75], [0.3, 0.45], [-0.25, -0.3], [0.35, -0.65], [-0.1, -1.6]].map(([x, z]) => add(c, add(mul(X, x), mul(Y, z)))), w: (t) => 0.2 * (0.5 + Math.sin(Math.PI * t) * 0.7), seg: 15, line: true, m: 'lava', s: 0.95, glow: 0.6, skin, lift: 0.28, ao: 0 });
}

function veins(S, b, l) {
  let n = 0;
  const v = (f, skin, pts, w = 0.24) => decal(S, `vein ${n++}`, f, { pts, w: (t) => w * (1 - 0.75 * t), seg: Math.max(4, Math.round(pts.length * 2.4)), m: 'vein', shade: (t, x) => 0.72 - 0.3 * Math.abs(x) - 0.15 * t, glow: (t, x) => 0.5 * (1 - 0.6 * Math.abs(x)), skin, lift: 0.1, ao: 0 });
  for (const k of [1, -1]) {
    const m = (list) => list.map(([x, y, z]) => [x * k, y, z]);
    // the front: off the seal, up the ribs and over the hips
    v(b, bodyW, m([[2.5, -4.4, 9.8], [3.6, -3.9, 10.8], [4.0, -3.7, 12.2], [5.2, -3.0, 13.2]])); v(b, bodyW, m([[3.6, -3.9, 10.8], [5.0, -3.0, 10.6], [6.2, -1.2, 11.4]]), 0.18);
    v(b, bodyW, m([[2.7, -4.2, 8.0], [4.2, -3.6, 7.8], [5.2, -2.8, 8.8], [6.4, -1.0, 8.6]]), 0.2); v(b, bodyW, m([[1.8, -4.6, 11.0], [1.6, -4.2, 12.4], [2.4, -4.0, 13.4]]), 0.16);
    // the back: a delta running out from the spine
    v(b, bodyW, m([[0.1, 5.4, 14.6], [1.6, 5.4, 15.0], [3.0, 5, 14.4], [4.8, 4, 15.2]])); v(b, bodyW, m([[1.6, 5.4, 15.0], [2.0, 5, 16.4], [3.0, 4.4, 17.6]]), 0.18); v(b, bodyW, m([[0.1, 5.4, 11.6], [1.4, 5.6, 11.0], [2.6, 5.4, 11.6], [4.4, 4.4, 10.8]]));
    v(b, bodyW, m([[0.1, 5.4, 9.6], [1.2, 5.6, 8.6], [2.4, 5.4, 8.4], [3.2, 5, 7.2], [4.6, 3.8, 7.0]]), 0.22); v(b, bodyW, m([[1.2, 5.6, 8.6], [1.2, 5.4, 7.2], [2.0, 5.2, 6.0]]), 0.16); v(b, bodyW, m([[2.6, 5.4, 11.6], [3.2, 5.2, 12.8], [4.4, 4.6, 13.0]]), 0.16);
    const s = k > 0 ? 'L' : 'R'; const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const fx = unit(sub(w, e)); const o = across([k, 0, 0.6], fx); const q = cross(fx, o); const P = (u, g) => add(lerp3(e, w, u), add(mul(o, Math.cos(g) * 3), mul(q, Math.sin(g) * 3)));
    v(b, bodyW, [add(a, [k * 1.0, -2.8, 1.4]), add(a, [k * 1.8, -2.8, -0.2]), add(a, [k * 3.0, -2.6, -0.8]), add(a, [k * 3.8, -2.6, -2.2])], 0.22); v(b, bodyW, [add(a, [k * 1.8, -2.8, -0.2]), add(a, [k * 1.0, -2.7, -1.4]), add(a, [k * 1.4, -2.4, -2.6])], 0.16); v(b, bodyW, [add(a, [k * 1.2, 2.9, 1.0]), add(a, [k * 2.2, 2.7, -0.6]), add(a, [k * 3.6, 2.4, -1.4])], 0.2);
    for (const g of [0.55, -0.5, 1.7, -1.6, 2.9]) { v(b, bodyW, [P(-0.05, g), P(0.25, g + 0.22), P(0.5, g - 0.1), P(0.8, g + 0.2), P(1.1, g)], 0.22); v(b, bodyW, [P(0.25, g + 0.22), P(0.38, g + 0.65), P(0.5, g + 1.05)], 0.16); }
    const h = J.hip[s]; const kn = J.knee[s]; const an = J.ankle[s];
    v(l, legW, [add(h, [k * 0.6, -3.2, 0.4]), add(lerp3(h, kn, 0.55), [0, -3, 0.6]), add(kn, [k * 0.2, -2.8, 0.6]), add(kn, [k * 0.8, -2.6, -1.0]), add(an, [k * 0.4, -2.2, 0.4])], 0.24); v(l, legW, [add(lerp3(h, kn, 0.55), [0, -3, 0.6]), add(kn, [k * 1.6, -2.2, 1.4]), add(kn, [k * 2.6, -0.8, 0.8])], 0.17);
    v(l, legW, [add(h, [k * 1.4, 3.0, 0.2]), add(kn, [k * 0.2, 2.8, 0.8]), add(kn, [k * 1.4, 2.6, -0.6]), add(an, [k * 1.2, 1.8, 0.6])], 0.22);
  }
  v(b, bodyW, [[0, 5.0, 17.4], [0.3, 5.4, 15.8], [-0.2, 5.4, 14.2], [0.3, 5.4, 12.6], [-0.1, 5.4, 11.0], [0.2, 5.4, 9.4], [-0.1, 5.4, 7.6], [0.2, 5.2, 6.2]], 0.46);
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
    if (lavaMouth(p, n)) return { m: 'lava', s: 0.7, glow: 0.4 }; return rockPaint(p, n, q);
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
  return f;
}

// The cap tips back so the camera, which looks down on it, still sees the face. The fire on it straightens up as it climbs.
const TILT = -15 * DEG;
const tip = (p, k = 1) => { const c = Math.cos(TILT * k); const s = Math.sin(TILT * k); const y = p[1] - 1.6; const z = p[2] - 18.4; return [p[0], 1.6 + y * c - z * s + 0.9, 18.4 + y * s + z * c + 0.5]; };
const tipN = (n) => { const c = Math.cos(TILT); const s = Math.sin(TILT); return [n[0], n[1] * c - n[2] * s, n[1] * s + n[2] * c]; };
const capPlace = { p: tip, n: tipN, mirrored: false };
const rise = (p) => tip(p, 1 - 0.85 * ss(24, 33, p[2]));

// ---- the cap -----------------------------------------------------------------------------------------------------------

const CAP = [0, 0.8]; const EY = 0.92;
const polar = (x, y) => { const px = x - CAP[0]; const py = (y - CAP[1]) / EY; return [Math.hypot(px, py), Math.atan2(px, -py)]; };        // angle 0 in front
const at = (r, a, z) => [CAP[0] + Math.sin(a) * r, CAP[1] - Math.cos(a) * r * EY, z];
/** The crust's edges wander: how far out and how high the rim runs at an angle. */
const wob = (a) => 0.55 * Math.sin(a * 3 + 0.6) + 0.35 * Math.sin(a * 7 + 1.9); const hob = (a) => 0.45 * Math.sin(a * 2 + 2.2) + 0.35 * Math.sin(a * 5 + 0.4);
const seg2 = (r, z, a, b, ra, rb) => { const bx = b[0] - a[0]; const bz = b[1] - a[1]; const t = clamp(((r - a[0]) * bx + (z - a[1]) * bz) / (bx * bx + bz * bz)); return Math.hypot(r - a[0] - bx * t, z - a[1] - bz * t) - mix(ra, rb, t); };
/** The seams between the slabs: how close a point is to one, by angle and height. */
const SLABS = 11; const seam = (a, r) => { const q = ((a / (Math.PI * 2)) * SLABS + 0.18 * Math.sin(r * 1.1) + 20) % 1; return Math.min(q, 1 - q) * r * ((Math.PI * 2) / SLABS); };
const window2 = (a, r, z) => { const q = ((a / (Math.PI * 2)) * SLABS + 20) % 1; const i = Math.floor((a / (Math.PI * 2)) * SLABS + 20); if (i % 3 === 0 || r < 9.5) return 9; return Math.hypot((q - 0.5) * 3.3 + (z - 22.3) * 0.25, (z - 22.3) / 0.95); };

function cap(S, R) {
  const f = field([-15.6, -13.8, 17], [15.6, 15.4, 28.6], 0.3);
  const crust = { lo: f.lo, hi: f.hi, d: (x, y, z) => { const [r, a] = polar(x, y); const w = wob(a); const h = hob(a); return Math.min(seg2(r, z, [13.0 + w, 20.0 + h * 0.4], [11.6 + w * 0.8, 22.4 + h * 0.6], 1.2, 1.15), seg2(r, z, [11.6 + w * 0.8, 22.4 + h * 0.6], [8.3, 24.0 + h], 1.15, 0.95)) * 0.95; } };
  f.add(crust);
  for (let i = 0; i < SLABS; i++) { const a = ((i + 0.5) / SLABS) * Math.PI * 2; const h = hob(a); f.add(cone(at(9.0, a + 0.06, 23.8 + h), at(8.4 + R(), a + 0.18, 26.0 + h + 1.6 * R()), 1.5, 0.3), 0.3); if (i % 2) f.add(cone(at(12.2, a, 22.2), at(13.0, a - 0.1, 24.6 + R()), 1.1, 0.2), 0.3); f.add(cone(at(13.2, a, 20.6), at(14.6, a + 0.05, 21.6), 1.1, 0.35), 0.4); }
  f.warp(f.lo, f.hi, (x, y, z) => { const [r, a] = polar(x, y); return -0.8 * ss(0.4, 0.05, seam(a, r)) - 0.55 * ss(1, 0.72, window2(a, r, z)) + 0.35 * Math.max(0, Math.sin(a * SLABS * 2 + z * 1.4)) * ss(0.4, 1.2, seam(a, r)) + slabs(0.2)(x, y, z); });
  S.surface('cap crust', f, { tris: 3600, error: 0.03, place: capPlace, crease: 0.9, ao: 0.4, colour: 1, skin: only('cap'), paint: (p, n, q) => {
    const [r, a] = polar(p[0], p[1]); const s = seam(a, r); const w = window2(a, r, p[2]);
    if (w < 0.92) return { m: 'lava', s: 0.75 - 0.35 * w + 0.1 * Math.sin(p[0] * 4 + p[2] * 3), glow: 0.5 * (1 - 0.5 * w) };
    if (s < 0.24 && q.ridge < 0.5) return { m: 'vein', s: 0.6, glow: 0.4 };
    if (r < 8.4 && n[2] < 0.6 && p[2] < 24.2) return { m: 'lava', s: 0.6, glow: 0.3 }; return rockPaint(p, n, q);
  } });
  // the underside: gills of lava between ribs of rock, from the stem out to the rim
  const G = 26; const v = []; const T = []; const rings = 7; const per = G * 4;
  for (let i = 0; i <= rings; i++) for (let j = 0; j < per; j++) {
    const t = i / rings; const a = (j / per) * Math.PI * 2; const g = j % 4; const r = mix(4.4, 12.6 + wob(a), t); const lip = g === 0 ? 0 : g === 2 ? 0.95 : 0.5;
    const z = 18.4 + 2.0 * ss(0, 0.55, t) - 1.0 * ss(0.6, 1, t) + lip * 0.75 * Math.sin(Math.PI * Math.min(1, t + 0.12)); const p = at(r, a, z);
    const n = unit(add([0, 0, -1], add(mul([Math.sin(a), -Math.cos(a), 0], 0.35 - 0.8 * (t - 0.5)), mul([Math.cos(a), Math.sin(a), 0], g === 1 ? 0.7 : g === 3 ? -0.7 : 0))));
    v.push({ p: capPlace.p(p), n: capPlace.n(n), m: 'lava', s: (g === 0 ? 0.34 : g === 2 ? 0.98 : 0.72) - 0.45 * t ** 1.5 + 0.07 * Math.sin(a * 9 + t * 12), glow: (g === 0 ? 0.15 : 0.55) * (1 - 0.6 * t), ao: 0.1, skin: [['cap', ss(0, 0.3, t)], ['head', 1 - ss(0, 0.3, t)]] });
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < per; j++) { const a = i * per + j; const b = i * per + ((j + 1) % per); T.push(a, a + per, b, b, a + per, b + per); }
  const g0 = dot(cross(sub(v[T[1]].p, v[T[0]].p), sub(v[T[2]].p, v[T[0]].p)), [0, 0, -1]); if (g0 < 0) for (let i = 0; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
  mesh(S, 'gills', v, T, { ghost: true });
}

function blaze(S, R, jit) {
  // a heart of fire that fills the crater, then ring on ring of tongues, the tall ones leaning to its left
  const lean = (z) => 4.2 * ss(23, 37, z); const flW = (p) => { const b = ss(25.5, 31.5, p[2]); const a = ss(22.2, 24.5, p[2]); return [['cap', 1 - a], ['flame1', a * (1 - b)], ['flame2', a * b]]; };
  const h = field([-10.5, -10, 21.5], [12, 11, 36], 0.4); h.add(ell([8.0, 7.3, 2.6], [0, 0.8, 23.6])); h.add(cone([0.4, 0.8, 24.5], [2.2, 0.8, 30.5], 6.3, 2.7), 1.5); h.add(cone([2.2, 0.8, 30.5], [3.6, 0.8, 34.0], 2.7, 0.8), 1.0);
  h.warp(h.lo, h.hi, (x, y, z) => 0.5 * Math.sin(Math.atan2(x - lean(z), y - 0.8) * 7 + z * 0.8) * ss(23, 27, z));
  S.surface('fire heart', h, { tris: 900, error: 0.1, ao: 0, occludes: false, place: { p: rise, n: (n) => n, mirrored: false }, skin: flW, paint: (p) => { const s = 0.98 - 0.062 * Math.max(0, p[2] - 24.5) + 0.08 * Math.sin(Math.atan2(p[0] - lean(p[2]), p[1] - 0.8) * 7 + p[2] * 0.8); return { m: 'flame', s, glow: 0.45 * ss(0.4, 0.95, s) }; } });
  const ring = (name, n, r, z, L, W, hot, cool, tilt, off) => { for (let i = 0; i < n; i++) { const a = ((i + off + jit(0.25)) / n) * Math.PI * 2; const o = [Math.sin(a), -Math.cos(a), 0]; const p = [o[0] * r + lean(z + 1), 0.8 + o[1] * r * EY, z + jit(0.4)]; tongue(S, `${name} ${i}`, rise(p), add(mul(o, tilt), [0.24, -0.05, 1]), L * (0.8 + 0.45 * R()), W * (0.85 + 0.3 * R()), { R, out: o, skin: flW, hot, cool, bend: 0.34, seg: 7, glow: 0.45, flank: 0.08 }); } };
  ring('outer', 22, 8.6, 21.8, 6.6, 1.55, 1.0, 0.34, 0.24, 0); ring('second', 17, 7.2, 23.0, 8.4, 1.75, 1.0, 0.34, 0.1, 0.5); ring('third', 12, 5.4, 26.0, 8.8, 1.8, 0.92, 0.22, 0.02, 0.2); ring('inner', 9, 3.5, 28.6, 8.6, 1.8, 0.66, 0.1, -0.04, 0.6); ring('crown', 5, 1.5, 31.0, 7.0, 1.5, 0.46, 0.06, -0.05, 0.1);
  // smoke tearing off the top, to its left
  const sm = field([1, -3, 32], [13, 5, 41.5], 0.3); for (const [x, y, z, r] of [[5.4, 0.8, 35.4, 1.5], [7.0, 0.2, 36.6, 1.7], [6.0, 1.6, 37.6, 1.5], [8.4, 1.0, 37.8, 1.4], [7.4, 0.6, 38.9, 1.2], [9.6, 0.6, 38.8, 0.9]]) sm.add(ell([r * 1.15, r * 0.9, r * 0.85], [x, y, z]), 1.1);
  S.surface('smoke puffs', sm, { tris: 420, crease: 0.8, ao: 0.2, occludes: false, skin: only('smoke'), paint: (p, n, { cav }) => ({ m: 'smoke', s: 0.55 - 0.9 * cav + 0.35 * n[2] }) });
  [[[5.0, 0.8, 34.0], [4.2, 0.6, 36.6], [5.2, 0.6, 38.6], [4.6, 0.6, 40.0], 0.7], [[7.6, 0.8, 36.0], [10.0, 0.6, 37.0], [11.4, 0.8, 39.0], [13.2, 0.8, 39.6], 0.8], [[8.0, 1.0, 38.4], [9.4, 1.0, 40.2], [11.2, 1.0, 40.6], [12.6, 1.0, 41.4], 0.6], [[7.0, 1.2, 34.6], [9.6, 1.0, 34.6], [10.6, 1.0, 33.0], [11.2, 1.0, 31.6], 0.6]].forEach((q, i) => { const W = q.pop(); wisp(S, `smoke wisp ${i}`, { pts: q, out: [0, -1, 0.3], W: W * 0.8, m: 'smoke', base: 0.6, tipS: 0.3, thick: 0.9, seg: 9, skin: only('smoke') }); });
  // flakes of ash and embers torn loose
  for (let i = 0; i < 8; i++) { const a = i * 2.4; const p = [6.5 * Math.sin(a) + 2.5 + jit(1), 0.8 - 5 * Math.cos(a), 28.5 + i * 1.1]; strand(S, `ash ${i}`, { pts: [p, add(p, [0.35, 0, 0.8]), add(p, [0.2, 0, 1.7])], out: [Math.sin(a), -Math.cos(a), 0], W: 0.42, seg: 3, head: 0.1, m: i % 2 ? 'smoke' : 'flame', base: 0.6, tipS: 0.4, ao: 0, ghost: true, skin: only(i % 2 ? 'smoke' : 'flame2') }); }
  void len;
}

export default { build, J };

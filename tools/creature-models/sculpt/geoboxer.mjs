// Geoboxer (Rock / Fighting, the second of the stone boxers): Pebfist grown up, and the stone has come through. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a bald, blotched head, small now between huge shoulders, brows in a V over narrow eyes, a flat broken nose, a wide mouth full of
// gritted teeth; a trunk like a wedge, breast, shoulders and upper back armoured in fitted slabs of grey-brown rock, the belly a six-pack of clay;
// magma glowing in the cracks: down the breastbone, over the breast, in the shoulders, along the spine; forearms that are boulders and
// fists that are bigger boulders, clay fingers curled under a back of slabs, both up beside its head; clay buttocks and thighs, bowed legs in
// a wide crouch, broad bare feet.
// The stance is the game's: facing -Y, crouched, fists up. The bones of it are Pebfist's.
import {
  DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mul, placeAt, rbox, sculpture, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, cell, crackLine, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  clay: [[0, '#221008'], [0.18, '#4a2c1c'], [0.36, '#7e5034'], [0.54, '#ae764c'], [0.72, '#d49e6c'], [0.88, '#f0c694'], [1, '#ffe6c2']],
  stone: [[0, '#1c120e'], [0.2, '#48342a'], [0.4, '#785a44'], [0.58, '#a2805e'], [0.76, '#caa67e'], [0.9, '#e8cca4'], [1, '#fff0d4']],
  magma: [[0, '#701202'], [0.4, '#c23204'], [0.7, '#f85a08'], [1, '#ffa030']],
  ink: [[0, '#120806'], [1, '#4a2c1e']],
  eye: [[0, '#1a0a04'], [0.4, '#7a3408'], [0.7, '#d87418'], [1, '#ffc060']],
  white: [[0, '#8c7660'], [0.5, '#d8c8ae'], [1, '#fff6e4']],
  mouth: [[0, '#3c0c0c'], [0.5, '#96302a'], [1, '#ec8a74']],
};
const LIGHT = unit([-0.45, -0.5, 0.75]);

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.8, R: 0.8 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.8, 15.0], chest: [0, 0.8, 19.6], head: [0, -1.4, 28.4],
  hip: legAt([3.3, 0.8, 14.2], 0), knee: legAt([8.4, -2.8, 9.4], 0.6), ankle: legAt([9.2, 0.8, 3.1], 1),
  shoulder: { L: [8.0, 0.4, 26.0], R: [-8.0, 0.4, 26.0] }, elbow: { L: [14.8, -0.6, 19.6], R: [-14.4, 0.0, 18.8] }, wrist: { L: [14.2, -5.4, 31.6], R: [-14.6, -5.6, 29.0] },
};
const HC = [0, -2.6, 33.6]; const HR = [4.9, 5.0, 5.3];
/** The fists' own frames: x up through the thumb, y out of the knuckles, z the back of the hand. The wrist joint sits in the fist's middle. */
export const FIST = Object.fromEntries(SIDES.map((s) => { const m = sideOf(s); const y = unit([-0.42 * m, -1, 0.14]); const z = across([m, 0.1, 0.08], y); return [s, [mul(cross(y, z), m), y, z]]; }));
const EYE = [1.95, 33.4]; const ER = [1.28, 0.95];
export const EYES = Object.fromEntries(SIDES.map((s) => { const m = sideOf(s); const y = unit([-m * 0.3, 0.95, 0.02]); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const t = m * 10 * DEG; return [s, { at: [m * EYE[0], -7.02, EYE[1]], axes: [add(mul(x0, Math.cos(t)), mul(z0, Math.sin(t))), y, add(mul(z0, Math.cos(t)), mul(x0, -Math.sin(t)))] }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at }; J.mouth = [0, -7.6, 30.2];

// ---- skin weights ---------------------------------------------------------------------------------------------------

const TRUNK = [['body', ell([4.6, 3.8, 4.0], [0, 0.8, 15.0])], ['chest', ell([7.8, 5.0, 5.6], [0, 0.6, 24.0])]];
const LIMB = (s) => [[`leg${s}`, cone(J.hip[s], J.knee[s], 3.2, 2.7)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.5, 1.9)], [`foot${s}`, cone([J.ankle[s][0], J.ankle[s][1] + 0.8, 1.4], [J.ankle[s][0] + sideOf(s) * 1.4, J.ankle[s][1] - 3.8, 1.1], 2.0, 1.7)]];
const trunkW = skinBy([...TRUNK, ...SIDES.map((s) => [`leg${s}`, cone(J.hip[s], J.knee[s], 3.2, 2.7)])], 2.0);
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  trunk(S); legs(S); arms(S); fists(S); face(S, head(S));
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.003 });
}

/** Fired clay: a warm light, dark in the creases, blotched here and there. */
const clay = (tone = 0, lit = (n) => n, blot = 0.05) => (p, n, { cav, ridge }) => { const q = cell(p, 3.8, 12); return { m: 'clay', s: 0.54 + tone + 0.28 * dot(lit(n), LIGHT) - 0.85 * cav * (p[1] < -1 && Math.abs(p[0]) < 4.6 && p[2] > 14 && p[2] < 21.8 ? 0.4 : 1) + 0.32 * (ridge - 0.3) - blot * ss(0.5, 0.9, q.tone) * ss(0, 0.8, q.gap) }; };
/** Fitted slabs: Voronoi cells, each a step higher or lower than the next, nearly black in the seams. */
function slabs(S, name, f, { c = 2.9, seed = 1, tone = 0, deep = 0.26, step = 0.46, lit = (n) => n, ...o }) {
  f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 0.9) return 0; const q = cell([x, y, z], c, seed); return step * (q.tone - 0.5) - deep * ss(0.35, 0, q.gap); });
  S.surface(name, f, { crease: 0.7, ao: 0.4, colour: 1.4, error: 0.035, ...o, paint: (p, n, i) => { const q = cell(p, c, seed); return { m: 'stone', s: 0.57 + tone + 0.2 * (q.tone - 0.5) + 0.32 * dot(lit(n), LIGHT) - 0.42 * ss(0.3, 0.07, q.gap) - 0.4 * i.cav + 0.25 * (i.ridge - 0.3) }; } });
}

function trunk(S) {
  const f = field([-11.6, -7, 9.4], [11.6, 7.8, 31.4], 0.22); const B = (r, x, y, z, k) => f.add(both(ell(r, [x, y, z])), k);
  f.add(ell([7.6, 4.7, 5.2], [0, 0.6, 24.2])); f.add(ell([5.0, 3.6, 4.4], [0, 0.7, 18.2]), 1.8); f.add(ell([4.9, 3.9, 3.2], [0, 0.8, 14.4]), 1.2); f.add(cone([0, 0.2, 26.6], [0, -1.6, 30.0], 4.2, 3.2), 1.0);
  f.add(both(cone([1.6, 1.8, 29.2], [7.6, 0.8, 27.0], 2.3, 2.0)), 0.5);                                                                                                      // traps
  for (const [z, w] of [[20.0, 1.75], [17.8, 1.6], [15.7, 1.4]]) B([w, 1.1, 1.12], w * 0.93, -2.95 + (20 - z) * 0.03, z, 0.1);                                                      // six stones of a belly
  B([1.7, 2.7, 3.4], 4.4, -0.2, 18.4, 0.8); B([2.2, 1.6, 2.2], 1.9, 3.7, 18.0, 0.22); B([2.9, 2.6, 2.7], 2.45, 2.9, 14.4, 0.16); f.sub(cone([0, 5.4, 28], [0, 4.8, 16.5], 0.36, 0.36), 0.5);
  for (const s of SIDES) f.add(cone(J.hip[s], lerp3(J.hip[s], J.knee[s], 0.45), 3.5, 3.2), 0.35);
  S.surface('trunk', f, { tris: 3000, crease: 1.0, ao: 0.4, colour: 1.0, error: 0.03, skin: trunkW, paint: clay() });
  // the armour that grew: two slabs of a breast, the yoke over traps and shoulder blades
  const g = field([-10.4, -7.6, 20.6], [10.4, -0.6, 29.6], 0.2); g.add(both(ell([3.7, 2.1, 2.8], [3.5, -3.3, 24.9]))); g.sub(cone([0, -7, 28], [0, -7, 21], 1.5, 1.3), 0.3); slabs(S, 'breast', g, { c: 3.1, seed: 9, tris: 1300, skin: () => [['chest', 1]] });
  const b = field([-11, 0.4, 19.4], [11, 8.4, 31], 0.22); b.add(both(ell([4.3, 2.5, 4.4], [3.8, 3.2, 24.2]))); b.add(both(cone([1.6, 2.4, 29.4], [6.6, 2.0, 27.8], 2.0, 1.9)), 0.3); b.sub(cone([0, 7.2, 31], [0, 6.6, 20], 1.2, 1.0), 0.4); slabs(S, 'yoke', b, { c: 3.4, seed: 21, tris: 1700, skin: () => [['chest', 1]] });
  const run = (name, q, pts, w, skin) => crackLine(S, name, q, pts, w, skin, null, 0.26, 'magma'); const ch = () => [['chest', 1]];
  run('sternum', f, [[0.1, -5, 27.8], [-0.2, -5, 26.2], [0.25, -5, 24.6], [-0.1, -5, 23.0], [0.3, -5, 21.6]], 0.42, ch); run('belly crack', f, [[3.6, -3.4, 22.4], [4.4, -3.4, 20.6], [3.4, -3.8, 19.0], [3.9, -3.4, 17.4], [3.0, -3.6, 16.2]], 0.26, trunkW);
  run('breast crack', g, [[-3.0, -5.6, 26.6], [-3.6, -5.6, 25.2], [-2.8, -5.8, 24.0], [-3.6, -5.6, 22.8]], 0.3, ch); run('breast crack b', g, [[2.2, -5.8, 24.8], [3.6, -5.8, 25.4], [4.8, -5.2, 24.6], [5.8, -4.6, 25.4]], 0.3, ch); run('breast crack c', g, [[4.8, -5.2, 24.6], [4.6, -5.2, 23.2]], 0.22, ch);
  run('neck crack', f, [[2.4, -3.0, 30.2], [3.4, -2.6, 28.8], [3.0, -3.4, 27.4]], 0.28, ch); run('neck crack b', f, [[3.4, -2.6, 28.8], [5.0, -1.8, 28.4]], 0.22, ch);
  run('yoke crack', b, [[-3.0, 6, 29.6], [-4.0, 6, 28.0], [-3.2, 6.4, 26.4], [-4.4, 6.4, 25.0]], 0.3, ch); run('yoke crack b', b, [[3.6, 6, 27.4], [4.6, 6, 25.8], [3.8, 6.4, 24.2]], 0.28, ch); run('spine crack', f, [[0.1, 6, 22.4], [-0.4, 6, 20.6], [0.4, 6, 19.0], [-0.2, 6, 17.6], [0.5, 6, 16.4]], 0.32, trunkW);
}

function legs(S) {
  for (const s of SIDES) {
    const m = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const t = m * 24 * DEG; const axes = [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]; const Q = placeAt([a[0], a[1], 0], axes); const C = add;
    const f = field([Math.min(0, m * 15.4), -9, -0.5], [Math.max(0, m * 15.4), 6, 18.6], 0.22);
    f.add(cone(lerp3(h, k, 0.1), k, 3.5, 2.6)); f.add(ell([2.0, 1.9, 2.8], C(lerp3(h, k, 0.5), [m * 1.2, -1.4, 0.7])), 0.18); f.add(ell([1.8, 1.7, 2.4], C(lerp3(h, k, 0.62), [-m * 0.7, -1.7, -1.1])), 0.18); f.add(ell([2.05, 1.55, 1.85], C(k, [m * 0.3, -1.2, 0.2])), 0.12);
    f.add(cone(k, a, 2.3, 1.7), 0.3); f.add(ell([2.0, 2.1, 2.7], C(lerp3(k, a, 0.35), [m * 0.35, 1.0, 0])), 0.25); f.add(cone(C(a, [0, 0, 0.2]), C(a, [0, 0.4, -1.5]), 1.75, 2.0), 0.6); f.add(ell([2.6, 3.6, 1.6], Q.p([0, -1.6, 1.35]), axes), 1.4); f.add(ell([1.65, 1.5, 1.35], Q.p([0, 1.9, 1.2]), axes), 0.4); f.add(cone(C(a, [0, -0.3, 0.9]), Q.p([0, -2.8, 1.7]), 1.3, 1.25), 1.0);
    for (const [i, r] of [[-1.5, 1.1], [-0.5, 0.95], [0.4, 0.88], [1.2, 0.78]]) f.add(cone(Q.p([m * i * 1.18, -4.2 + Math.abs(i + 0.6) * 0.26, 1.1]), Q.p([m * i * 1.32, -5.7 + Math.abs(i + 0.8) * 0.4, 0.92]), r * 0.95, r), 0.08);
    f.sub(rbox([24, 24, 3], [0, 0, -3], 0.05), 0.2);
    const W = skinBy([TRUNK[0], ...LIMB(s)], 1.7); S.surface(`leg ${s}`, f, { tris: 1900, crease: 0.9, ao: 0.42, colour: 1.0, error: 0.03, whole: true, skin: W, paint: clay(0.0) });
    if (s === 'R') crackLine(S, 'thigh crack', f, [[-5.4, 3.6, 13.4], [-6.6, 3.2, 12.2], [-7.4, 2.6, 12.0], [-8.2, 1.6, 10.4]], 0.26, W, null, 0.3, 'magma');
  }
}

function arms(S) {
  for (const s of SIDES) {
    const m = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const u = unit(sub(e, a)); const y = unit(sub(w, e)); const fr = across([0, -1, 0.2], u); const U = [across([1, 0, 0], u), cross(u, across([1, 0, 0], u)), u];
    const lo = [0, 1, 2].map((q) => Math.min(a[q], e[q], w[q]) - 6.4); const hi = [0, 1, 2].map((q) => Math.max(a[q], e[q], w[q]) + 6.4);
    // the upper arm is still clay, two heads of muscle
    const f = field(lo, hi, 0.22); f.add(cone(a, e, 2.6, 2.1)); f.add(ell([2.0, 2.0, 2.5], add(lerp3(a, e, 0.6), mul(fr, 1.3)), U), 0.16); f.add(ell([1.9, 1.9, 2.5], add(lerp3(a, e, 0.6), mul(fr, -1.2)), U), 0.16); f.add(cone(e, lerp3(e, w, 0.36), 2.2, 2.4), 0.3);
    S.surface(`arm ${s}`, f, { tris: 760, crease: 0.8, ao: 0.42, colour: 1.0, error: 0.03, whole: true, skin: skinBy([[`arm${s}`, cone(a, e, 2.5, 2.2)], [`fore${s}`, cone(e, lerp3(e, w, 0.36), 2.3, 2.3)]], 1.0), paint: clay(0.0) });
    // the shoulder: a ball of slabs; the forearm: a boulder, open on the inside of the elbow
    const d = field(lo, hi, 0.24); d.add(ell([3.9, 3.7, 3.7], add(a, [m * 0.9, 0, 0.2]))); slabs(S, `shoulder ${s}`, d, { c: 3.0, seed: m > 0 ? 31 : 37, tris: 800, skin: () => [['chest', 0.3], [`arm${s}`, 0.7]] });
    const o = across([m, 0.5, -0.2], y); const X = cross(y, o); const g = field(lo, hi, 0.24); g.add(cone(lerp3(e, w, 0.05), lerp3(e, w, 0.55), 4.1, 3.9)); g.add(ell([3.6, 3.6, 4.4], add(lerp3(e, w, 0.28), mul(o, 1.1)), [X, cross(o, X), o]), 0.6); slabs(S, `forearm ${s}`, g, { c: 3.4, seed: m > 0 ? 43 : 47, step: 0.6, tris: 1700, whole: true, skin: () => [[`fore${s}`, 1]] });
    const run = (name, q, pts, wd, skin) => crackLine(S, `${name} ${s}`, q, pts, wd, skin, null, 0.26, 'magma'); const P = (t, g2, r) => add(lerp3(e, w, t), add(mul(o, Math.cos(g2 * DEG) * r), mul(X, Math.sin(g2 * DEG) * r))); const fs = () => [[`fore${s}`, 1]]; const front = dot(X, [0, -1, 0]) > 0 ? 1 : -1;
    run('forearm crack', g, [P(0.62, 40 * front, 4.4), P(0.46, 54 * front, 4.4), P(0.3, 40 * front, 4.4), P(0.14, 56 * front, 4.4), P(-0.02, 44 * front, 4.4)], 0.36, fs); run('forearm crack b', g, [P(0.3, 40 * front, 4.4), P(0.24, 18 * front, 4.6), P(0.36, -4 * front, 4.8)], 0.26, fs); run('forearm crack c', g, [P(0.56, -60 * front, 4.4), P(0.36, -72 * front, 4.4), P(0.2, -58 * front, 4.4)], 0.28, fs);
    const S0 = add(a, [m * 0.9, 0, 0.2]); const q = (x, yy, z) => add(S0, [m * x, yy, z]); const sk = () => [['chest', 0.3], [`arm${s}`, 0.7]]; run('shoulder crack', d, [q(-1.4, -3.4, 2.0), q(0.2, -3.8, 0.8), q(1.4, -3.4, 1.4)], 0.3, sk); run('shoulder crack b', d, [q(0.2, -3.8, 0.8), q(0.4, -3.6, -1.2)], 0.24, sk); run('shoulder crack c', d, [q(1.0, 3.4, 2.0), q(0.2, 3.8, 0.4), q(1.2, 3.4, -1.2)], 0.28, sk);
  }
}

/** The fists: clay fingers curled under, a thumb across them, and a back of slabs. */
function fists(S) {
  const k = 1.98; const P = (v) => v.map((x) => x * k); const mk = () => field(P([-3.3, -2.8, -3.3]), P([3.8, 3.4, 2.7]), 0.15 * k);
  const f = mk(); f.add(rbox(P([2.15, 1.75, 1.2]), P([0, -0.6, 0]), 1.0 * k));
  for (let i = 0; i < 4; i++) { const x = 1.74 - i * 1.16; const l = [0.96, 1.04, 1, 0.9][i]; const q = [[x, -0.2, 0.9], [x, 1.35 * l, 0.95], [x, 2.15 * l, 0.1], [x, 1.6 * l, -1.2], [x, 0, -1.45]].map(P); for (let j = 0; j < 4; j++) f.add(cone(q[j], q[j + 1], [0.62, 0.7, 0.68, 0.66][j] * k, [0.7, 0.68, 0.66, 0.62][j] * k), 0.04 * k); }
  const th = [cone(P([2.2, -1.2, -0.4]), P([2.6, 0.4, -1.5]), 0.85 * k, 0.78 * k), cone(P([2.6, 0.4, -1.5]), P([1.0, 0.8, -2.35]), 0.76 * k, 0.62 * k)]; f.add(th, 0.06 * k); f.add(ell(P([1.9, 1.35, 1.35]), P([0, 0.55, -0.5])), 0.1 * k);
  const g = mk(); g.add(rbox(P([2.7, 2.1, 1.35]), P([0, -0.25, 0.62]), 0.95 * k)); g.add(ell(P([2.65, 1.4, 1.35]), P([0, 1.35, 0.65])), 0.5 * k); g.add(rbox(P([2.45, 0.9, 1.45]), P([0, -1.75, 0]), 0.8 * k), 0.3 * k); g.and({ lo: g.lo, hi: g.hi, d: (x, y, z) => Math.min(-0.15 * k - z + 0.12 * k * Math.sin(y * 0.9), y + 1.15 * k) }, 0.15 * k);   // over the back, and round the heel
  const slab = mk();
  for (const s of SIDES) {
    const m = sideOf(s); const G = FIST[s]; const L = placeAt(add(J.wrist[s], mul(G[1], 0.4)), G); const hand = () => [[`hand${s}`, 1]];
    S.surface(`fist ${s}`, f, { tris: 1700, place: L, crease: 1.0, ao: 0.4, colour: 1.0, error: 0.025, whole: true, skin: hand, paint: clay(0.02, L.n, 0.03) });
    slab.v.set(g.v); slabs(S, `fist back ${s}`, slab, { c: 3.3, seed: m > 0 ? 53 : 59, step: 0.5, tris: 1200, place: L, lit: L.n, whole: true, skin: hand });
    crackLine(S, `fist crack ${s}`, slab, [[-2.6, -3.6, 4], [-1.4, -1.6, 4], [-2.4, 0.4, 4], [-1.0, 2.2, 4]], 0.32, hand, L, 0.32, 'magma'); crackLine(S, `fist crack b ${s}`, slab, [[-1.4, -1.6, 4], [0.8, -1.0, 4], [2.2, -2.2, 4]], 0.24, hand, L, 0.32, 'magma');
  }
}

function head(S) {
  const f = field([-6.8, -9.6, 26.4], [6.8, 3.8, 39.6], 0.15);
  f.add(ell(HR, HC)); f.add(ell([4.3, 4.3, 3.4], [0, -3.0, 30.6]), 1.2); f.add(rbox([2.5, 1.5, 1.2], [0, -5.9, 28.8], 1.0), 0.9);                                                // skull, jaw, a square chin
  f.add(both(ell([1.4, 0.9, 1.0], [2.8, -5.6, 31.5])), 0.9); f.add(both(ell([0.72, 0.55, 0.5], [0.72, -7.35, 31.75])), 0.3); f.add(cone([0, -7.1, 33.2], [0, -7.75, 32.0], 0.55, 0.72), 0.4); f.add(ell([2.3, 0.9, 1.25], [0, -6.9, 30.1]), 0.7);   // cheekbones, a broken nose, the lips
  for (const s of SIDES) {
    const m = sideOf(s); const E = EYES[s]; f.add(ell([1.5, 0.9, 1.15], add(E.at, mul(E.axes[1], 0.5)), E.axes), 0.35); f.add(cone([m * 0.55, -7.35, 34.1], [m * 3.7, -5.7, 35.7], 0.95, 0.6), 0.4); f.add(cone([m * 0.7, -6.7, 35.4], [m * 2.2, -6.2, 36.7], 0.4, 0.2), 0.7);
    f.sub(cone([m * 1.3, -7.3, 31.6], [m * 2.6, -6.6, 29.9], 0.14, 0.12), 0.35);                                                                                              // the fold from nose to mouth
    f.add(ell([0.75, 0.95, 1.55], [m * 5.0, -1.5, 32.6], [unit([1, m * 0.5, 0]), unit([-m * 0.5, 0.95, 0.3]), unit([0, -0.3, 1])]), 0.2); f.sub(ell([0.7, 0.42, 0.85], [m * 5.6, -2.35, 32.75], [[1, 0, 0], unit([0, 0.95, 0.3]), unit([0, -0.3, 1])]), 0.25);
  }
  S.surface('head', f, { tris: 3600, crease: 0.75, ao: 0.35, colour: 1.3, error: 0.02, whole: true, skin: headW, paint: (p, n, i) => { const c = clay(0.05)(p, n, i); const v = Math.sin(p[0] * 1.0 + 1.1 * Math.sin(p[1] * 0.8 + 2)) + Math.sin(p[1] * 1.1 + 0.9 * Math.sin(p[2] * 0.9)) + 0.7 * Math.sin(p[2] * 1.2 + p[0] * 0.5 + 1); const top = Math.min(1, ss(35.6, 37, p[2]) + ss(-0.4, 1, p[1]) * ss(30.5, 32, p[2])); return { ...c, s: c.s - 0.13 * top * ss(0.75, 1.0, v) }; } });
  return f;
}

function face(S, h) {
  const look = !!process.env.LOOK;   // a still look shows the open eyes and the gritted teeth only
  for (const s of SIDES) {
    const m = sideOf(s); const E = EYES[s]; const place = placeAt(E.at, E.axes); const lid = (x) => 0.38 + 0.36 * x * m;
    const e = field([-1.6, -0.8, -1.3], [1.6, 0.8, 1.3], 0.07); e.add(ell([ER[0], 0.45, ER[1]], [0, 0, 0])); e.sub({ lo: [-2, -1, -2], hi: [2, 1, 2], d: (x, y, z) => (lid(x) - z) * 0.92 }, 0.06);
    S.surface(`eye ${s}`, e, { tris: 300, place, ao: 0, occludes: false, colour: 1.8, error: 0.015, skin: () => [[`eye${s}`, 1]], paint: (p) => { const r = Math.hypot(p[0] / ER[0], p[2] / ER[1]); const ix = p[0] + m * 0.22; const i = Math.hypot(ix / 0.56, (p[2] + 0.1) / 0.62); if (r > 0.9 || p[2] > lid(p[0]) - 0.14) return { m: 'ink', s: 0.05 }; if (Math.hypot((ix + 0.2) / 0.17, (p[2] - 0.1) / 0.17) < 1) return { m: 'white', s: 1, glow: 0.3 }; return i < 1 ? { m: 'eye', s: i < 0.45 ? 0.05 : 0.75, glow: 0.12 } : { m: 'white', s: 0.86 }; } });
    if (!look) S.sweep(`shut ${s}`, { pts: [[-1.2, 0.05 - m * 0.3], [-0.6, -0.28 - m * 0.12], [0, -0.38], [0.6, -0.28 + m * 0.12], [1.2, 0.05 + m * 0.3]].map(([x, z]) => add(place.p([x, 0, z]), mul(E.axes[1], -0.44 + 0.16 * x * x))), seg: 10, sides: 6, up: [0, -1, 0], width: (t) => 0.19 * (0.45 + 0.55 * Math.sin(Math.PI * t)), thick: 0.16, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.1 }), skin: () => [[`shut${s}`, 1]] });
  }
  // gritted teeth: two rows in a wide dark slot, pressed on the lips; and the open mouth, a roar
  const c = snap(h, [0, -8.2, 30.15], 0); const y = mul(h.grad(...c), -1); const z = across([0, 0, 1], y); const P = placeAt(c, [cross(y, z), y, z]); const bow = (x) => 0.1 * x * x;
  const slot = (name, W, H, joint, paint, tris) => { const o = field([-W - 0.5, -1, -H - 0.6], [W + 0.5, 1.6, H + 0.6], 0.09); o.add({ lo: [-W, -0.8, -H - 0.2], hi: [W, 1.4, H + 0.2], d: (x, yy, zz) => { const zc = zz + 0.05 * x * x; const e = Math.hypot(Math.max(Math.abs(x) - W + H, 0), Math.max(Math.abs(zc) - H * 0.35, 0)) - H * 0.65; return Math.max(e, Math.abs(yy - bow(x)) - 0.3) * 0.85; } }); S.surface(name, o, { tris, place: P, ao: 0, occludes: false, colour: 2.4, error: 0.015, skin: () => [[joint, 1]], paint }); };
  slot('grit', 2.2, 0.86, 'grit', (p) => { const zc = p[2] + 0.05 * p[0] * p[0]; const e = Math.hypot(Math.max(Math.abs(p[0]) - 2.2 + 0.86, 0), Math.max(Math.abs(zc) - 0.3, 0)) - 0.56; const w = 0.56; const q = Math.abs(((p[0] + 9 * w) % w) - w / 2) / (w / 2); return e > -0.2 || Math.abs(zc) < 0.075 || q > 0.84 ? { m: 'ink', s: 0.08 } : { m: 'white', s: 0.86 - 0.2 * Math.abs(p[0]) / 2 }; }, 640);
  if (look) return;
  slot('mouth', 2.1, 1.5, 'mouth', (p) => { const zc = p[2] + 0.05 * p[0] * p[0]; const e = Math.hypot(Math.max(Math.abs(p[0]) - 2.1 + 1.5, 0), Math.max(Math.abs(zc) - 0.52, 0)) - 0.98; const tooth = Math.abs(((p[0] + 5.04) % 0.56) - 0.28) < 0.24; return e > -0.18 ? { m: 'ink', s: 0.08 } : (zc > 0.62 || zc < -0.78) && tooth ? { m: 'white', s: 0.88 } : Math.hypot(p[0] / 1.0, (zc + 0.62) / 0.5) < 1 ? { m: 'mouth', s: 0.85 } : { m: 'mouth', s: 0.18 }; }, 560);
}

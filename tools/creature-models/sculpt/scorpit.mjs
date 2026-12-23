// Scorpit (Poison / Ground, the first of the scorpions): a hatchling that carries more tail than itself. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a round golden head shell with two big slanted eyes, white and violet, a violet gem on the brow and a crystal horn on top; behind it a
// plump brown body in overlapping rings with three crystals along the back; four pairs of stumps, each on a tip of violet and white crystal; two crescent
// pincers lined like geodes, violet to white; a thick ringed tail that swings to its left, arches up and over and ends in a bulb as big as its head:
// brown behind, milky glass in front, and between the two a collar of lime venom that licks over the glass and drips.
// The stance is the game's: facing -Y on all eight stumps, both pincers held to the sides of the face, the bulb over its head.
//
// Dunevenom grows out of the shared parts here: `ringed` (a body or tail in overlapping rings), `pincer`, `bulbOf`.
import { add, clamp, cone, cross, dot, ell, field, len, mix, mul, placeAt, sculpture, spline, spline1, ss, sub, unit, across } from '../src/sculpt.mjs';
import { SIDES, chainW, sideOf, skinBy } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';
import { layEye, on, skinPatch, thorn } from './burrowyrm.mjs';
import { eyesOn, lashes, mouthDisc } from './grubolt.mjs';

export const RAMPS = {
  gold: [[0, '#4a2812'], [0.2, '#80501f'], [0.4, '#b67436'], [0.58, '#dc9648'], [0.76, '#f4b058'], [0.9, '#ffc87a'], [1, '#ffe4b4']],
  brown: [[0, '#2e1810'], [0.2, '#5a3420'], [0.4, '#885030'], [0.6, '#b07040'], [0.78, '#cc8a50'], [0.92, '#e6a86a'], [1, '#f8c892']],
  gem: [[0, '#2c1240'], [0.22, '#55207a'], [0.42, '#8038a4'], [0.6, '#b464c8'], [0.76, '#e6aee8'], [0.9, '#fce4f8'], [1, '#fff8fe']],
  glass: [[0, '#6a3a86'], [0.25, '#a878c0'], [0.5, '#dcc4e6'], [0.75, '#f6eef8'], [1, '#ffffff']],
  lime: [[0, '#4c8a0c'], [0.3, '#86c81c'], [0.6, '#b4ec34'], [0.85, '#d2fc5c'], [1, '#f0ffa8']],
  eye: [[0, '#1c0a30'], [0.35, '#4c1c78'], [0.65, '#8440b4'], [1, '#d08cf0']],
  ink: [[0, '#180a20'], [0.6, '#301840'], [1, '#6a4080']],
  white: [[0, '#b8a4cc'], [0.5, '#ece2f2'], [1, '#ffffff']],
  mouth: [[0, '#3a0c1c'], [0.5, '#8c2440'], [1, '#e86a80']],
};

// ---- shared with Dunevenom ----------------------------------------------------------------------------------------------

export const WORLD = { p: (v) => v, n: (v) => v, back: (v) => v };
/** Where along a curve [0, 1] a point lies nearest. */
export const alongOf = (P, n = 40) => { const C = Array.from({ length: n + 1 }, (_, i) => spline(P, i / n)); return (p) => { let m = 1e9; let u = 0; for (let i = 0; i < n; i++) { const d = sub(C[i + 1], C[i]); const k = clamp(dot(sub(p, C[i]), d) / dot(d, d)); const e = len(sub(p, add(C[i], mul(d, k)))); if (e < m) { m = e; u = (i + k) / n; } } return u; }; };
/**
 * A body or tail in overlapping rings along the curve `pts`: `cuts` the shares where one ring slides under the next, r(u) the half width, `flat` its height against that. Every ring swells and closes
 * over the next with a lip; tone(i) its place on the ramp m(i). No two are alike: lengths come from `cuts`, girth from r.
 */
export function ringed(S, name, { pts, cuts, r, flat = 1, up = [0, 0, 1], m = () => 'brown', tone = () => 0, lip = 0.13, skin, sides = 16, per = 5, whole = true, ao = 0.4, belly = 0.16, caps = true }) {
  const us = []; cuts.slice(0, -1).forEach((a, i) => { const b = cuts[i + 1]; for (let k = 0; k <= per; k++) us.push([mix(a, b, k / per), i, k / per]); });
  const v = []; const n = sides; const T = [];
  const frame = (u) => { const c = spline(pts, u); const t = unit(sub(spline(pts, Math.min(1, u + 0.004)), spline(pts, Math.max(0, u - 0.004)))); const U = across(typeof up === 'function' ? up(u, t) : up, t); return { c, t, U, B: cross(t, U) }; };
  const prof = (q) => 1 - lip * 0.75 * (1 - q) ** 2.2 + lip * 0.5 * Math.sin(Math.PI * q) - lip * 0.5 * ss(0.86, 1, q);
  const point = (u, q, a) => { const f = frame(u); const w = r(u) * prof(q); return add(f.c, add(mul(f.B, Math.cos(a) * w), mul(f.U, Math.sin(a) * w * flat))); };
  us.forEach(([u, i, q]) => { for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2; const p = point(u, q, a); const e = 0.02; const du = cuts[i + 1] - cuts[i]; const N = unit(cross(sub(point(u, q, a + e), point(u, q, a - e)), sub(point(Math.min(cuts[i + 1], u + e * du), Math.min(1, q + e), a), point(Math.max(cuts[i], u - e * du), Math.max(0, q - e), a)))); const f = frame(u); const o = add(mul(f.B, Math.cos(a)), mul(f.U, Math.sin(a))); const nn = dot(N, o) < 0 ? mul(N, -1) : N; const seam = 0.4 * ss(0.14, 0, q) + 0.3 * ss(0.9, 1, q); v.push({ p, n: nn, m: m(i), s: 0.58 + tone(i) + 0.18 * nn[2] - seam - belly * ss(0, -0.9, Math.sin(a)) + 0.1 * Math.sin(Math.PI * q), ao, skin: skin(p, u) }); } });
  const step = new Map();   // the little walls where one ring slides under the next look along the curve, not outwards
  for (let k = 0; k + 1 < us.length; k++) for (let j = 0; j < n; j++) { if (us[k][1] !== us[k + 1][1]) { step.set(T.length, frame(us[k][0]).t); step.set(T.length + 3, frame(us[k][0]).t); } const a = k * n + j; const b = k * n + ((j + 1) % n); T.push(a, b, b + n, a, b + n, a + n); }
  if (caps) for (const [k, s] of [[0, -1], [us.length - 1, 1]]) { const f = frame(us[k][0]); const o = v.length; v.push({ p: add(f.c, mul(f.t, s * 0.3 * r(us[k][0]))), n: mul(f.t, s), m: m(us[k][1]), s: 0.3, ao, skin: skin(f.c, us[k][0]) }); for (let j = 0; j < n; j++) T.push(o, k * n + j, k * n + ((j + 1) % n)); }
  const M = S.M; const base = M.pos.length / 3; const from = M.idx.length;
  for (const q of v) { M.pos.push(...q.p); M.nrm.push(...q.n); M.mat.push(S.names.indexOf(q.m)); M.s.push(q.s); M.glow.push(0); M.ao.push(q.ao); const w = q.skin.filter((x) => x[1] > 0.004).sort((x, y) => y[1] - x[1]).slice(0, 4); const sum = w.reduce((x, y) => x + y[1], 0) || 1; M.skin.push(w.map(([j, x]) => [j, x / sum])); }
  for (let t = 0; t < T.length; t += 3) { const [a, b, c] = [T[t], T[t + 1], T[t + 2]]; const g = dot(cross(sub(v[b].p, v[a].p), sub(v[c].p, v[a].p)), step.get(t) ?? add(v[a].n, add(v[b].n, v[c].n))); if (g < 0) M.idx.push(base + a, base + c, base + b); else M.idx.push(base + a, base + b, base + c); }
  M.parts.push({ name, triangles: T.length / 3 }); if (whole) M.keep.push([from, M.idx.length]);
}
/** A finger of a pincer as prims: a curve [[x, y, z], …] with a radius at each point, flattened to `flat`. */
const fingerOf = (pts, R) => { const N = 14; return Array.from({ length: N }, (_, i) => cone(spline(pts, i / N), spline(pts, (i + 1) / N), Math.max(0.06, spline1(R, i / N)), Math.max(0.06, spline1(R, (i + 1) / N)))); };
/**
 * A crescent pincer in its own frame (y along it, x towards the thumb, z out of its back): `fix` on the joint claw<s>, `mov` on pinch<s>, both { pts, r }. Its hollow is a geode: violet, with a white
 * crust round it. `gap` a point in the middle of the hollow. band(p) its shell colour { m, s }; `stripes(p, k)` below 0 where a stripe { m, s } of its own runs over the shell of finger k.
 */
export function pincer(S, s, { place, fix, mov, palm, gap, band, stripes = null, stripe = { m: 'brown', s: 0.6 }, tris = [900, 560], h = 0.2, geode = 0.16, joints = [`claw${s}`, `pinch${s}`] }) {
  const inside = (p, n) => dot(n, unit(sub(gap, p))) - geode; const all = [...fix.pts, ...mov.pts]; const R = Math.max(...fix.r, ...mov.r) + 1.6; const lo = [0, 1, 2].map((i) => Math.min(...all.map((p) => p[i])) - R); const hi = [0, 1, 2].map((i) => Math.max(...all.map((p) => p[i])) + R);
  for (const [k, q] of [fix, mov].entries()) {
    const f = field(lo, hi, h); for (const c of fingerOf(q.pts, q.r)) f.add(c, 0.35); if (!k) for (const [e, b] of palm) f.add(e, b);
    S.surface(`pincer ${s}${k}`, f, { place, tris: tris[k], crease: 0.8, ao: 0.4, colour: 1.3, whole: true, error: 0.02, skin: on(joints[k]), paint: (p, n, i) => { const g = inside(p, n); if (g > 0) return { m: 'gem', s: 0.36 + 0.5 * ss(0.42, 0.05, g) + 0.26 * Math.max(0, Math.sin(p[1] * 3.1 + p[2] * 4.3 + k * 2) * Math.sin(p[2] * 5.1 + p[0] * 2)) }; const b = band(p, k); return { m: b.m, s: b.s + 0.18 * n[2] - 0.5 * i.cav + 0.2 * (i.ridge - 0.28) - 0.22 * ss(-0.12, 0, g) }; } });
    if (stripes) skinPatch(S, `stripe ${s}${k}`, f, lo, hi, (p) => { const e = stripes(p, k); return e > 0.6 ? e : Math.max(e, 1.6 * (inside(p, f.grad(...p, 0.4)) + 0.05)); }, { h, by: 0.14, tris: [420, 260][k], place, ao: 0.35, skin: on(joints[k]), paint: (p, n) => ({ m: stripe.m, s: stripe.s + 0.18 * n[2] }) });
  }
}
/**
 * The venom bulb: a ball of milky glass round `c`, its axis `d` pointing out of the tail. `cap` [share, ramp] the shell that holds it (up to that share along the axis), the lime collar licks on from there to `reach`; `drips` [[x, y, length, width], …] hang from below.
 */
export function bulbOf(S, { c, r, d, cap, reach, lick, drips, joint, tone = 0, limeM = 'lime', dripM = 'lime', tris = [900, 700, 620], glint = [-0.45, -0.35, 0.6] }) {
  const D = unit(d); const X = across([1, 0, 0], D); const Z = cross(X, D); const f = field(sub(c, [r + 1.4, r + 1.4, r + 1.4]), add(c, [r + 1.4, r + 1.4, r + 1.4]), 0.27); f.add(ell([r, r, r], c)); const lo = f.lo; const hi = f.hi; const sk = on(joint);
  const at = (p) => { const q = sub(p, c); return { a: dot(q, D) / r, w: Math.atan2(dot(q, X), dot(q, Z)) }; }; const g = unit(glint);
  S.surface('bulb', f, { tris: tris[0], ao: 0.2, whole: true, colour: 1.0, skin: sk, paint: (p, n) => { const l = dot(n, g); return { m: 'glass', s: 0.5 + 0.42 * ss(-0.5, 0.45, l) - 0.3 * ss(-0.2, -0.95, n[2]) + tone, glow: 0.06 }; } });
  skinPatch(S, 'venom', f, lo, hi, (p) => { const q = at(p); return (q.a - reach - lick(q.w)) * r * 0.75; }, { h: 0.25, by: 0.24, round: 0.12, tris: tris[1], ao: 0.1, colour: 0.8, skin: sk, paint: (p, n, { cav }) => ({ m: limeM, s: 0.6 + 0.2 * n[2] - 0.12 * n[0] - 0.3 * cav, glow: 0.22 }) });
  if (cap) skinPatch(S, 'bulb cap', f, lo, hi, (p) => (at(p).a - cap[0] - (cap[2]?.(at(p).w) ?? 0)) * r * 0.9, { h: 0.27, by: 0.5, round: 0.12, tris: tris[2], ao: 0.35, skin: sk, paint: (p, n) => ({ m: cap[1], s: 0.56 + 0.2 * n[2] - 0.08 * n[0] - 0.3 * ss(cap[0] - 0.12, cap[0], at(p).a) }) });
  for (const [i, [x, y, L, w]] of drips.entries()) { let z = c[2] - r - 1; while (f.at(c[0] + x, c[1] + y, z) > 0 && z < c[2]) z += 0.05; const P = [c[0] + x, c[1] + y, z]; S.sweep(`drip ${i}`, { pts: [add(P, [0, 0, 1.2]), P, add(P, [0.06, 0, -L * 0.5]), add(P, [0, 0, -L])], seg: 9, sides: 7, up: [0, -1, 0], ao: 0, whole: true, occludes: false, width: (t) => w * (1.3 - 1.75 * ss(0.05, 0.5, t) + 1.35 * ss(0.5, 0.86, t)) * (1 - ss(0.86, 1, t) * 0.6), paint: ({ n }) => ({ m: dripM, s: 0.66 + 0.2 * n[2] - 0.14 * n[0], glow: dripM === 'lime' ? 0.22 : 0.05 }), skin: sk }); }
  return { f, at };
}
/** A crystal tip a leg stands on: from `a` down to the point `b`, cut in facets. */
export const spike = (S, name, a, b, w, skin, o = {}) => thorn(S, name, { at: a, n: sub(b, a), up: [0.3, -1, 0], foot: Array.from({ length: 6 }, (_, i) => { const t = (i / 6) * Math.PI * 2 + 0.4; return [Math.cos(t) * w * 0.8, Math.sin(t) * w * 0.8]; }), L: len(sub(b, a)), g: 0.3, k: 1.28, sink: 0.6, skin, light: [-0.45, -0.75, 0.5], tone: 0.18, ...o });

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const HEAD = [[ell([8.7, 7.7, 7.2], [0, -9.4, 13.4]), 0], [ell([6.9, 5.8, 4.2], [0, -10.6, 9.8]), 2.0], [ell([5.4, 5.6, 4.0], [0, -7.6, 17.0]), 2.0]];
const face = skinOf(HEAD);
export const EYES = eyesOn(face, 4.35, 13.4, { tilt: 14, flat: 0.4, k: 0, y0: -26 });
const ER = [2.75, 3.0];
export const MOUTH = eyeOn(face.front(0, 8.6, 0.05, -26), 1, 0, 0.5);
const legOf = (y, x, z = 0) => ({ L: { hip: [x - 4.4, y * 0.9, 8.4], knee: [x - 0.8, y, 7.4 + z], ankle: [x + 0.5, y - 0.2, 3.6] }, R: { hip: [4.4 - x, y * 0.9, 8.4], knee: [0.8 - x, y + 0.7, 7.4 + z], ankle: [-0.5 - x, y + 0.5, 3.6] } });
export const LEGS = { 1: legOf(-6.4, 9.4), 2: legOf(-1.2, 9.8), 3: legOf(4.2, 9.4), 4: legOf(9.4, 8.6) };
const SPINE = [[0, -5.0, 11.6], [0, 1.2, 11.2], [0.6, 7.6, 11.0], [2.0, 13.0, 11.6], [3.8, 16.6, 13.6]];
export const TAIL = [[3.4, 15.8, 12.8], [6.0, 19.4, 16.8], [7.8, 20.4, 22.4], [7.8, 18.8, 28.4], [6.2, 14.4, 33.2], [3.8, 8.4, 35.6], [1.8, 4.6, 35.4]];
export const TAIL_N = 6; const TR = [3.6, 3.75, 4.0, 4.4, 4.9, 5.5, 6.0];
export const BULB = [0.4, -1.0, 33.6];
export const J = {
  head: [0, -5.0, 12], abdomen: [0, 3.0, 10.8], tail: Array.from({ length: TAIL_N }, (_, i) => spline(TAIL, (i / TAIL_N) * 0.94)),
  claw: { L: [6.0, -8.0, 8.6], R: [-6.0, -8.0, 8.6] }, claw2: { L: [11.0, -11.0, 7.4], R: [-11.4, -11.2, 8.4] }, hand: { L: [13.0, -13.6, 8.8], R: [-13.8, -13.8, 11.0] }, pinch: {},
};
/** The pincers' frames: the right one is lifted, the left one held lower; both open towards the front. */
export const CLAW = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit([o * 0.05, -0.62, s === 'R' ? 0.86 : 0.68]); const x = unit(across([-o, -0.12, 0.05], y)); return [s, placeAt(J.hand[s], [x, y, cross(x, y)], s === 'R' ? 1.06 : 0.98)]; }));
for (const s of SIDES) J.pinch[s] = CLAW[s].p([1.0, 0.7, 0]);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  head(S); trunk(S); tail(S); legs(S); for (const s of SIDES) arm(S, s);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

function head(S) {
  const f = field([-10, -19, 4], [10, 0.4, 23.4], 0.24); for (const [q, k] of HEAD) f.add(q, k);
  for (const s of SIDES) f.add(ell([ER[0] * 0.94, 0.22, ER[1] * 0.94], EYES[s].at, EYES[s].axes), 0.7);
  f.warp([-10, -19, 14], [10, 0, 23.4], (x) => -0.12 * Math.exp(-((x / 0.4) ** 2)));
  S.surface('head', f, { tris: 2500, crease: 1.2, ao: 0.3, whole: true, colour: 0.8, error: 0.02, skin: on('head'), paint: (p, n, { cav }) => ({ m: 'gold', s: 0.64 + 0.2 * n[2] - 0.12 * n[0] - 0.4 * cav - 0.24 * ss(9, 5.6, p[2]) - 0.12 * ss(-4, -1, p[1]) }) });
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const [rx, rz] = ER; const lid = (x) => 0.56 * rz + 0.36 * x;
    layEye(S, E, f, WORLD, 1, () => glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.6, k: 0.89, lid, joint: `eye${s}`, layers: [
      { at: [0, 0], r: [rx * 0.92, rz * 0.94], m: 'white', s: (x, z) => 0.97 - 0.3 * ss(0.5, 1.8, z), rings: 4 }, { at: [-0.45 * o, -0.45], r: [1.65, 1.95], m: 'eye', s: (x, z) => mix(0.3, 0.95, ss(0.6, -2.0, z)), glow: 0.08, rings: 4 }, { at: [-0.5 * o, -0.3], r: [0.8, 1.08], m: 'eye', s: 0.02 }, { at: [-0.95, 0.45], r: [0.62, 0.6], m: 'white', s: 1, glow: 0.35 }, { at: [0.3, -1.35], r: [0.3, 0.3], m: 'white', s: 1, glow: 0.2 },
    ] }), { lens: [...ER, 0.6], keep: 0.4, off: 0.12 });
    lashes(S, f, { ...E, s }, ER, { w: 0.36, m: 'ink', s: 0.1 });
  }
  mouthDisc(S, MOUTH, [1.7, 1.4]);
  // the gem on the brow, a bead above it, the horn
  const hex = (w, h) => [[0, -h], [w * 0.8, -h * 0.4], [w * 0.8, h * 0.45], [0, h], [-w * 0.8, h * 0.45], [-w * 0.8, -h * 0.4]]; const G = (nm, z, w, h, L) => { const q = face.front(0, z, 0, -26); thorn(S, nm, { at: q.p, n: q.n, foot: hex(w, h), L, g: 0.55, k: 0.72, sink: 0.4, skin: on('head'), light: [-0.5, -0.6, 0.6], tone: 0.04 }); };
  G('gem', 16.7, 1.35, 1.55, 0.95); G('bead', 18.8, 0.7, 0.75, 0.6);
  thorn(S, 'horn', { at: [0, -9.4, 20.5], n: [0, -0.22, 1], up: [0, -1, 0], foot: [[-1.7, -0.7], [0, -1.8], [1.7, -0.7], [1.6, 0.9], [0, 1.7], [-1.6, 0.9]], L: 5.0, g: 0.34, k: 1.05, sink: 1.0, skin: on('head'), light: [-0.6, -0.5, 0.5], tone: 0.1 });
}

function trunk(S) {
  const cuts = [0, 0.33, 0.57, 0.78, 1]; const r = (u) => spline1([6.2, 6.9, 6.6, 5.6, 4.4], u);
  ringed(S, 'trunk', { pts: SPINE, cuts, r, flat: 0.84, m: () => 'brown', tone: (i) => 0.08 - 0.03 * i, skin: (p, u) => { const a = ss(0.28, 0.5, u); return [['root', 1 - a], ['abdomen', a]]; }, sides: 20, lip: 0.12 });
  for (const [i, [u, w, L]] of [[0.36, 1.55, 3.6], [0.56, 1.45, 3.4], [0.74, 1.25, 3.0]].entries()) { const c = spline(SPINE, u); thorn(S, `back ${i}`, { at: add(c, [0, 0, r(u) * 0.82]), n: [0.06 * (i - 1), -0.12, 1], up: [0, -1, 0], foot: [[-w, -0.3 * w], [0, -w], [w, -0.3 * w], [0.8 * w, 0.7 * w], [-0.8 * w, 0.7 * w]], L, g: 0.4, k: 1.02, sink: 0.8, skin: () => (u > 0.45 ? [['abdomen', 1]] : [['root', 0.5], ['abdomen', 0.5]]), light: [-0.6, -0.4, 0.6], tone: 0.1 }); }
}

function tail(S) {
  const skin = (p, u) => chainW('tail', TAIL_N, 'abdomen', u);
  ringed(S, 'tail', { pts: TAIL, cuts: [0, 0.13, 0.27, 0.42, 0.58, 0.76, 1], r: (u) => spline1(TR, u), up: (u, t) => cross([1, 0, 0], t), m: () => 'brown', tone: (i) => [0.02, 0.07, 0.0, 0.06, 0.02, 0.08][i], skin, sides: 18, lip: 0.1, belly: 0.02 });
  const lick = (w) => 0.06 + 0.44 * Math.max(0, Math.sin(w * 3 + 0.7)) ** 3 + 0.3 * Math.max(0, Math.sin(w * 5 + 2.2)) ** 4 - 0.06 * Math.sin(w * 2);
  bulbOf(S, { c: BULB, r: 7.5, d: [-0.12, -0.96, -0.3], cap: [-0.12, 'brown', (w) => 0.03 * Math.sin(w * 3)], reach: 0.1, lick, joint: `tail${TAIL_N}`, drips: [[-1.4, -2.8, 3.0, 0.85], [2.2, -1.0, 2.3, 0.75], [0.6, -4.4, 1.6, 0.55]] });
}

function legs(S) {
  for (const [n, q] of Object.entries(LEGS)) for (const s of SIDES) {
    const { hip, knee, ankle } = q[s]; const N = `${n}${s}`; const f = field([0, 1, 2].map((i) => Math.min(hip[i], knee[i], ankle[i]) - 3.2), [0, 1, 2].map((i) => Math.max(hip[i], knee[i], ankle[i]) + 3.2), 0.24); f.add(cone(hip, knee, 2.0, 2.15)); f.add(cone(knee, add(ankle, [0, 0, 0.6]), 2.15, 1.75), 0.5);
    f.warp(f.lo, f.hi, (x, y, z) => -0.3 * Math.exp(-(((z - 6.1) / 0.3) ** 2)) * ss(0, 1, Math.abs(x) - Math.abs(hip[0]) - 1));
    S.surface(`leg ${N}`, f, { tris: 330, crease: 0.8, ao: 0.4, whole: true, skin: skinBy([[`leg${N}`, cone(hip, knee, 2, 2)], [`shin${N}`, cone(knee, ankle, 2, 1.6)]], 1.8), paint: (p, m, { cav }) => ({ m: 'brown', s: 0.58 + 0.2 * m[2] - 0.6 * cav }) });
    spike(S, `tip ${N}`, add(ankle, [0, 0, 0.2]), [ankle[0] * 1.02, ankle[1], 0], 1.45, on(`foot${N}`));
  }
}

function arm(S, s) {
  const [a, b, c] = [J.claw[s], J.claw2[s], J.hand[s]]; const f = field([0, 1, 2].map((i) => Math.min(a[i], b[i], c[i]) - 3), [0, 1, 2].map((i) => Math.max(a[i], b[i], c[i]) + 3), 0.22);
  f.add(ell([1.9, 1.9, 1.8], a)); f.add(cone(a, b, 1.6, 1.75), 0.3); f.add(ell([2.1, 2.0, 1.9], b), 0.1); f.add(cone(b, c, 1.6, 1.8), 0.15);
  S.surface(`arm ${s}`, f, { tris: 460, crease: 0.8, ao: 0.4, whole: true, skin: skinBy([[`claw${s}`, cone(a, b, 1.7, 1.9)], [`hand${s}`, cone(add(b, mul(sub(c, b), 0.5)), c, 1.6, 1.8)]], 1.6), paint: (p, n, { cav }) => ({ m: 'brown', s: 0.62 + 0.2 * n[2] - 0.6 * cav }) });
  pincer(S, s, { place: CLAW[s], joints: [`hand${s}`, `pinch${s}`], gap: [1.7, 4.6, 0], palm: [[ell([2.6, 2.5, 2.3], [0.4, 0.7, 0]), 0.8]], fix: { pts: [[0, 0.4, 0], [-1.6, 3.0, 0], [-1.7, 5.8, 0], [-0.2, 8.4, 0], [2.0, 9.8, 0]], r: [2.4, 2.5, 2.25, 1.6, 0.15] }, mov: { pts: [[1.2, 0.8, 0], [3.4, 2.2, 0], [4.6, 4.4, 0], [4.5, 7.0, 0]], r: [1.9, 1.8, 1.45, 0.15] }, band: (p) => ({ m: 'gold', s: 0.62 - 0.14 * ss(2.0, 0, p[1]) + 0.12 * ss(3, 7, p[1]) }) });
}

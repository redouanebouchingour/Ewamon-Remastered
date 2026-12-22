// Ironcarab (Bug / Steel, what Grubolt hatches into): a steel rhinoceros beetle the size of a cart. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a high riveted dome in three plates, the two wing cases and the collar, each hemmed in bronze with a dark seam between, light along
// the crown and dark towards the hem; a saw-backed horn off the nose that sweeps forward and up, a hooked one forward off the collar, a small one between
// them; a bronze head with heavy brows and hot orange eyes, two grey jaw hooks and a fringe of feelers under it; six legs in bronze tubes over dark
// joints, the front pair the thickest, two-toed dark feet; dark ribs under the shell.
// The stance is the game's: facing -Y, all six feet planted wide.
//
// Shared with the other insects of this batch: `strokeOn` and `rivets` (lines and studs on a plate), `ball`, `plateLeg`.
import { DEG, across, add, cone, cross, dot, ell, field, mix, mul, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, pushMesh, sideOf, skinBy } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { skinOf } from './lib/skin.mjs';
import { eyesOn, horn, lashes, plateOf } from './grubolt.mjs';

// ---- shared by this batch ---------------------------------------------------------------------------------------------

const keepOf = (S, name, v, T, ao) => { const from = S.M.idx.length; pushMesh(S, name, v, T, ao); S.M.keep.push([from, S.M.idx.length]); };
/** The way out of a parametric plate at (u, v), towards `out`. */
export const normalOn = (at, u, v, out) => { const e = 2e-3; const p = at(u, v); const n = unit(cross(sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v)), sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e))))); return dot(n, out(p)) < 0 ? mul(n, -1) : n; };
/** A flat stroke `w` wide (half, or w(t)) along the points [[u, v], …] of a parametric plate, `lift` off it. */
export function strokeOn(S, name, at, pts, w, { m, s = 0.2, lift = 0.05, seg = 12, out, skin, ao = 0.3, glow = 0 }) {
  const v = []; const T = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg; const [a, b] = spline(pts, t); const [a1, b1] = spline(pts, Math.min(1, t + 0.02)); const [a0, b0] = spline(pts, Math.max(0, t - 0.02)); const n = normalOn(at, a, b, out); const d = unit(sub(at(a1, b1), at(a0, b0))); const k = unit(cross(n, d)); const h = typeof w === 'function' ? w(t) : w; const p = add(at(a, b), mul(n, lift));
    for (const o of [-1, 1]) v.push({ p: add(p, mul(k, o * h)), n, m, s, glow, ao, skin: skin(p) }); if (i < seg) T.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  }
  keepOf(S, name, v, T, ao);
}
/** Studs: half balls of radius `r` at the points [{ p, n }], six-sided. */
export function rivets(S, name, list, r, { m, s = 0.8, skin, ao = 0.2 }) {
  const v = []; const T = [];
  for (const { p, n } of list) { const x = across(Math.abs(n[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], n); const y = cross(n, x); const o = v.length; const sk = skin(p); for (const [q, h, d] of [[1, 0, -0.45], [0.72, 0.55, 0]]) for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2; const k = add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); v.push({ p: add(p, add(mul(k, r * q), mul(n, r * h))), n: unit(add(k, mul(n, 0.4 + h))), m, s: s + d, ao, skin: sk }); } v.push({ p: add(p, mul(n, r * 0.8)), n, m, s: s + 0.12, ao, skin: sk }); for (let j = 0; j < 6; j++) { const k = (j + 1) % 6; T.push(o + j, o + k, o + 6 + k, o + j, o + 6 + k, o + 6 + j, o + 6 + j, o + 6 + k, o + 12); } }
  keepOf(S, name, v, T, ao);
}
/** A ball (or an ellipsoid, r = [x, y, z] in the frame `B`), light on top. */
export function ball(S, name, at, r, { m, s = 0.5, skin, n = 10, rows = 6, B = null, ao = 0.4, col = null, glow = 0 }) {
  const R = Array.isArray(r) ? r : [r, r, r]; const v = []; const T = []; const F = B ?? [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; const go = (q) => add(add(mul(F[0], q[0]), mul(F[1], q[1])), mul(F[2], q[2]));
  for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) { const a = (i / rows) * Math.PI; const b = (j / n) * Math.PI * 2; const d = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]; const N = unit(go(d.map((x, k) => x / R[k]))); const p = add(at, go(d.map((x, k) => x * R[k]))); v.push({ p, n: N, m, s: s + 0.2 * N[2], glow, ao, ...(col ? col(d, N, p) : {}), skin: skin(p) }); if (i < rows) { const k = i * n + j; const l = i * n + ((j + 1) % n); if (i) T.push(k, l, l + n); if (i < rows - 1) T.push(k, l + n, k + n); } }
  keepOf(S, name, v, T, ao);
}
/**
 * An insect's leg in armour: thigh and shin as tubes over dark joints, a foot with toes. L = { hip, knee, ankle }, `n` its name (leg<n>, shin<n>, foot<n>). `thigh` / `shin`: [[t, half
 * width], …]; col(t, side, top) their place on the ramp `m`; `toes`: [[angle from the leg's own way out, length, half width], …]; `spurs`: [[t, length], …] down the back of the shin.
 */
export function plateLeg(S, n, { hip, knee, ankle }, { m = 'bronze', joint = 'dark', claw = 'dark', thigh, shin, col, jr = 1, toes, toeR = 0.7, spurs = [], spurM = m, bend = 0.6, sides = 10, sole = 0.7, body = 'root', out = null, footR = 1.1, clawS = 0.5, bump = null, seg = [9, 12] }) {
  const w = (list) => (t) => { let i = 1; while (i < list.length - 1 && t > list[i][0]) i++; const [a, x] = list[i - 1]; const [b, y] = list[i]; return mix(x, y, ss(a, b, t)); };
  const [A, B, C] = [[[`leg${n}`, 1]], [[`shin${n}`, 1]], [[`foot${n}`, 1]]]; const way = out ?? unit([ankle[0] - hip[0], ankle[1] - hip[1], 0]); const up = [way[0] * 0.5, way[1] * 0.5, 1];
  const tube = (nm, a, b, list, bow, skin, u, seg) => { const f = w(list); const c = add(mix3(a, b, 0.5), mul(u, bow)); S.sweep(`${nm} ${n}`, { pts: [a, add(mix3(a, c, 0.55), mul(u, bow * 0.3)), c, add(mix3(b, c, 0.55), mul(u, bow * 0.3)), b], seg, sides, up: u, width: f, thick: (t) => f(t) * 1.06, bump, ao: 0.4, whole: true, paint: (q) => ({ m, ...(() => { const r = col(q.t, q.side, q.top, nm); return typeof r === 'number' ? { s: r } : r; })() }), skin: () => skin }); };
  ball(S, `hip ${n}`, hip, jr * 1.15, { m: joint, s: 0.4, skin: () => [[body, 0.5], [`leg${n}`, 0.5]], n: 8, rows: 5 });
  tube('thigh', mix3(hip, knee, 0.1), mix3(hip, knee, 0.95), thigh, bend * 0.5, A, up, seg[0]);
  ball(S, `knee ${n}`, knee, jr, { m: joint, s: 0.45, skin: () => A, n: 9, rows: 6 });
  tube('shin', mix3(knee, ankle, 0.05), mix3(knee, ankle, 0.97), shin, bend, B, unit(add(way, [0, 0, 0.5])), seg[1]);
  ball(S, `foot ${n}`, [ankle[0], ankle[1], ankle[2] - 0.2], [footR, footR, footR * 0.86], { m: joint, s: 0.42, skin: () => C, n: 9, rows: 6 });
  const side = cross([0, 0, 1], way);
  for (const [i, [a, l, r]] of toes.entries()) { const d = add(mul(way, Math.cos(a * DEG)), mul(side, Math.sin(a * DEG))); const o = add([ankle[0], ankle[1], ankle[2] * 0.72], mul(d, footR * 0.4)); const R = r ?? toeR; horn(S, `toe ${n}.${i}`, { pts: [o, add(add([ankle[0], ankle[1], ankle[2] * 0.72], mul(d, l * 0.45)), [0, 0, 0.35 * R]), add([ankle[0], ankle[1], sole * 0.8], mul(d, l * 0.8)), add([ankle[0], ankle[1], 0.06], mul(d, l))], R: (t) => R * (1 - 0.35 * t) * (1 - ss(0.62, 1, t) ** 1.6 * 0.96), up: [0, 0, 1], seg: 8, sides: 7, m: claw, col: (t, _, top) => clawS + 0.14 * top + 0.34 * ss(0.5, 1, t), skin: () => C, ao: 0.25 }); }
  const sd = unit(sub(ankle, knee)); const bk = across(mul(way, -1), sd);
  for (const [i, [t, l]] of spurs.entries()) { const p = add(mix3(knee, ankle, t), mul(bk, w(shin)(t) * 0.7)); horn(S, `spur ${n}.${i}`, { pts: [p, add(p, add(mul(bk, l * 0.6), mul(sd, l * 0.2))), add(p, add(mul(bk, l), mul(sd, l * 0.7)))], R: l * 0.34, seg: 4, sides: 5, m: spurM, col: (q) => 0.5 + 0.4 * q, skin: () => B, ao: 0.2 }); }
}
/**
 * A plate of armour laid over a limb from `a` to `b` (bowed by `bow` along `up`), its middle on the side `up`: t0..t1 of the limb, `arc` degrees to either side, `r(t)` its half width. The lower
 * hem flares by `flare` and is broken by `jag` (units), so it reads as forged or grown and not as a ring; `keel` raises a ridge down the middle, `rough` knobs, `teeth` points of uneven length along the hem instead of waves, `close` draws the upper end in over the joint. col({ g -1..1, v 0..1, n, edge }) its place on `m`.
 */
export function limbPlate(S, name, { a, b, up, bow = 0, t0, t1, arc = 110, r, flare = 0.16, jag = 0.5, keel = 0.12, rough = 0, teeth = 0, close = 0, seed = 1, m, skin, nu = 12, nv = 3, th = 0.45, turn = 0, col = null, side = null }) {
  const d = unit(sub(b, a)); const x = across(up, d); const y = cross(d, x); const L = Math.hypot(...sub(b, a)); const mid = (t) => add(mix3(a, b, t), mul(x, 4 * bow * t * (1 - t) * 0.8));
  const tooth = (g) => { const x = (g * 0.5 + 0.5) * teeth; const i = Math.min(teeth - 1, Math.floor(x)); const f = Math.abs(((Math.sin(i * 12.9 + seed * 5.3) * 43758.5) % 1)); return (1 - Math.abs((x - i) * 2 - 1)) * (0.35 + 1.1 * f) - 0.35; };
  const at = (u, v) => { const g = u * 2 - 1; const q = (g * arc + turn) * DEG; const j = teeth ? (jag / L) * v ** 1.5 * tooth(g) : (jag / L) * (Math.sin(g * 5.3 + seed * 2.1) * 0.6 + Math.abs(Math.sin(g * 8.7 + seed * 4.7)) - 0.4) * v; const t = mix(t0, t1, v) + j; const k = r(t) * (1 - close * ss(0.42, 0, v) ** 2) * (1 + flare * v ** 1.6 + keel * Math.exp(-((g / 0.17) ** 2)) - 0.1 * ss(0.8, 1, Math.abs(g)) + rough * Math.sin(g * 11 + seed * 3) * Math.sin(v * 7 + g * 4 + seed)); return add(mid(t), add(mul(x, Math.cos(q) * k), mul(y, Math.sin(q) * k))); };
  plateOf(S, name, at, { nu, nv, th, lip: 0.12, out: (p) => sub(p, mid((t0 + t1) / 2)), skin: () => skin, side: side ?? { m, s: 0.1 }, ao: 0.4, paint: (q) => ({ m, s: col?.({ ...q, g: q.u * 2 - 1 }) ?? (q.edge ? 0.62 : 0.4) + 0.14 * q.n[2] }) });
}
const mix3 = (a, b, t) => add(mul(a, 1 - t), mul(b, t));

// ---- Ironcarab ----------------------------------------------------------------------------------------------------------

const RAMPS = {
  steel: [[0, '#121216'], [0.16, '#2c2c32'], [0.34, '#4a4a54'], [0.5, '#61707a'], [0.68, '#879aa2'], [0.84, '#b2c8ca'], [1, '#eaf4f0']],
  bronze: [[0, '#1c110a'], [0.2, '#48301e'], [0.4, '#765336'], [0.6, '#a57e54'], [0.78, '#ccaa7a'], [0.92, '#ecd4a8'], [1, '#fff2d4']],
  leg: [[0, '#090604'], [0.2, '#1e130c'], [0.4, '#342318'], [0.58, '#4e3826'], [0.76, '#735640'], [0.9, '#a07e5c'], [1, '#d6b68c']],
  dark: [[0, '#08070a'], [0.3, '#262226'], [0.55, '#443c3c'], [0.8, '#6e6058'], [1, '#a08c78']],
  bone: [[0, '#1c1a18'], [0.4, '#48423a'], [0.75, '#7c7264'], [1, '#beb29a']],
  eye: [[0, '#8c2404'], [0.4, '#f0760c'], [0.7, '#ffac24'], [1, '#fff0a0']],
  ink: [[0, '#070608'], [1, '#2c2828']],
};
/** The dome: `y` along it, `a` the angle from the crown (0) to the hem, k the size. Cases and collar are cut from the same loaf. */
const TOP = { y0: 4.6, len: 15.6, w: 13.6, h: 18.6, z: 17.2 };
const section = (y) => { const q = (y - TOP.y0) / TOP.len; const r = Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(q)) ** 2.5)); return [TOP.w * r, TOP.h * r ** 0.9]; };
const dome = (y, a, k = 1) => { const [w, h] = section(y); const s = Math.sin(a); const c = Math.cos(a); const hem = 1.2 * ss(-4, 14, y); return [w * k * Math.sign(s) * Math.abs(s) ** 0.86, y, TOP.z - hem + h * k * (c >= 0 ? c ** 0.94 : c * 0.35)]; };
const HEMS = 96 * DEG;
export const caseAt = (o) => (u, v) => { const y = mix(-1.7, 20.185, 1 - (1 - v) ** 1.35); return add(dome(y, o * mix(0.03, HEMS, u), 1.0), [o * 0.14, 0, 0]); };
const collarAt = (u, v) => { const g = u * 2 - 1; const q = v; const y = mix(-13.4, -2.5, q); const s = mix(0.62, 0.965, ss(0, 1, q) ** 0.75); const [w, h] = section(-1.2); const a = g * 98 * DEG; const c = Math.cos(a); return [w * s * Math.sign(g) * Math.abs(Math.sin(a)) ** 0.88, y + 1.2 * (1 - Math.abs(g)) * (1 - q), mix(16.4, TOP.z - 0.1, q) + h * mix(0.54, 0.965, ss(0, 1, q) ** 0.8) * (c >= 0 ? c ** 0.95 : c * 0.3)]; };
const domeOut = (p) => sub(p, [0, Math.min(8, Math.max(-6, p[1])) * 0.7, 14]);

/** The head, modelled round its neck and then made a quarter bigger: `hp` a point of it, `hr` radii. */
const NECK = [0, -10.8, 18.4]; const K = 1.25; const hp = (p) => add(add(NECK, [0, 0, 0.7]), mul(sub(p, NECK), K)); const hr = (q) => mul(q, K);
const HEAD = [[ell(hr([4.9, 4.6, 4.7]), hp([0, -14.6, 18.8])), 0], [ell(hr([3.6, 3.4, 3.2]), hp([0, -18.0, 16.6])), 1.8], [cone(hp([1.2, -18.0, 21.2]), hp([4.6, -15.6, 20.8]), 1.35, 1.4), 0.9], [cone(hp([-1.2, -18.0, 21.2]), hp([-4.6, -15.6, 20.8]), 1.35, 1.4), 0.9]];
const face = skinOf(HEAD);
export const EYES = eyesOn(face, 4.15, 19.2, { flat: 0.5, tilt: 10, k: 0.16, y0: -36 });
const leg = (h, k, a) => ({ L: { hip: h, knee: k, ankle: a }, R: Object.fromEntries(Object.entries({ hip: h, knee: k, ankle: a }).map(([n, p]) => [n, [-p[0], p[1], p[2]]])) });
export const LEGS = { 1: leg([8.0, -7.4, 13.8], [14.0, -12.6, 15.8], [17.4, -17.4, 3.0]), 2: leg([8.8, 1.4, 13.6], [16.4, 0.6, 16.2], [20.8, -0.8, 2.6]), 3: leg([7.8, 9.6, 13.4], [14.6, 13.4, 15.4], [18.6, 18.6, 2.6]) };
export const J = { body: [0, 2, 14], head: [0, -10.8, 18.4], case: { L: [0.4, -1.4, 34.4], R: [-0.4, -1.4, 34.4] }, mand: { L: [4.7, -21.0, 14.2], R: [-4.7, -21.0, 14.2] }, jaw: hp([0, -17.6, 14.6]), eye: { L: EYES.L.at, R: EYES.R.at }, abdomen: [0, 4, 14] };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  under(S); shell(S); head(S); horns(S); legs(S);
  return S.finish({ aoGain: 0.6, lift: 0.1, cull: 0.003 });
}

/** The dark ribbed underside, and the back that shows when the cases lift. */
function under(S) {
  const f = field([-13, -14.6, 7.6], [13, 20, 36], 0.34); f.add(ell([11.8, 13.6, 6.2], [0, 5.4, 15.0])); f.add(ell([9.2, 8.6, 6.4], [0, -5.4, 14.8]), 1.6); f.add(ell([12.0, 13.6, 17.5], [0, 5.0, 16.9]), 1);
  f.add(cone([0, -9, 17.4], [0, -13, 18.0], 5.4, 4.2), 1.2);
  const rib = (y) => Math.abs(Math.sin((y * Math.PI) / 3.1)); f.warp(f.lo, f.hi, (x, y, z) => 0.5 * (rib(y) ** 0.6 - 0.6) * ss(17.5, 14, z));
  S.surface('under', f, { tris: 1700, whole: true, crease: 1.0, ao: 0.6, error: 0.04, skin: skinBy([['root', ell([9, 8, 12], [0, -4, 16])], ['abdomen', ell([11, 10, 14], [0, 9, 16])]], 3), paint: (p, n, { cav }) => { const r = rib(p[1]); return { m: 'dark', s: 0.36 - 0.5 * cav + 0.36 * ss(0.35, 0.95, r) * ss(18, 15.5, p[2]) }; } });
}

/** Two wing cases and a collar: steel with a light along the crown, hemmed in bronze, studded. */
function shell(S) {
  const steel = (a, [, y, z], n) => { const lit = 0.34 * ss(0.3, 0.12, Math.abs(a - 0.5 - 0.012 * y)) * ss(19, 11, y); return { m: 'steel', s: 0.46 + lit - 0.2 * ss(26.4, 24.6, z) - 0.1 * ss(21, 17, z) + 0.06 * n[2] }; };
  const hem = (nm, at, pts, w, skin) => S.sweep(nm, { pts: pts.map(([u, v]) => add(at(u, v), mul(normalOn(at, u, v, domeOut), 0.1))), seg: Math.round(pts.length * 3.2), sides: 6, up: (t) => { const [u, v] = spline(pts, t); return normalOn(at, clampU(u), clampU(v), domeOut); }, width: () => w, thick: 0.42, round: 0.6, ao: 0.3, whole: true, paint: ({ top, side }) => ({ m: 'bronze', s: 0.6 + 0.2 * top - 0.16 * Math.abs(side) ** 3 }), skin: () => skin });
  const row = (k, f) => Array.from({ length: k + 1 }, (_, i) => f(i / k));
  for (const s of SIDES) {
    const o = sideOf(s); const at = caseAt(o); const sk = [[`case${s}`, 1]];
    plateOf(S, `case ${s}`, at, { nu: 18, nv: 16, th: 0.8, lip: 0.2, out: domeOut, skin: () => sk, side: { m: 'dark', s: 0.2 }, ao: 0.4, paint: ({ u, v, p, n }) => { const q = steel(u * 1.62, p, n); return { ...q, s: q.s - 0.1 * ss(0.8, 1, v) }; } });
    hem(`case hem ${s}`, at, [...row(9, (t) => [0.012, mix(1, 0.01, t)]), ...row(9, (t) => [mix(0.05, 0.985, t), 0.008]), ...row(12, (t) => [0.99, mix(0.03, 1, t)])], 0.62, sk);
    strokeOn(S, `case seam ${s}`, at, row(8, (t) => [mix(0.05, 0.97, t), 0.47 + 0.03 * Math.sin(t * 3)]), 0.17, { m: 'ink', s: 0.3, out: domeOut, skin: () => sk, seg: 18 });
    for (const [i, [a, b, c, d]] of [[0.5, 0.2, 0.62, 0.3], [0.55, 0.22, 0.65, 0.3], [0.44, 0.62, 0.54, 0.7]].entries()) strokeOn(S, `scratch ${s}.${i}`, at, [[a, b], [mix(a, c, 0.5), mix(b, d, 0.5) + 0.01], [c, d]], (t) => 0.13 * Math.sin(Math.PI * mix(0.1, 0.9, t)), { m: 'steel', s: 0.12, out: domeOut, skin: () => sk, seg: 4 });
    rivets(S, `case studs ${s}`, [[0.2, 0.4], [0.5, 0.41], [0.8, 0.4], [0.24, 0.55], [0.55, 0.56], [0.84, 0.55], [0.9, 0.12], [0.9, 0.28], [0.9, 0.7], [0.9, 0.84], [0.55, 0.06], [0.28, 0.06]].map(([u, v]) => ({ p: at(u, v), n: normalOn(at, u, v, domeOut) })), 0.4, { m: 'steel', s: 0.78, skin: () => sk });
  }
  const sk = [['root', 1]];
  plateOf(S, 'collar', collarAt, { nu: 34, nv: 8, th: 0.8, lip: 0.2, out: domeOut, skin: () => sk, side: { m: 'dark', s: 0.2 }, ao: 0.4, paint: ({ u, v, p, n }) => { const g = Math.abs(u * 2 - 1); const q = steel(g * 1.66, [p[0], p[1] - 4, p[2]], n); return { ...q, s: q.s - 0.24 * ss(0.12, 0, v) }; } });
  hem('collar hem', collarAt, [...row(12, (t) => [0.012, mix(0.05, 0.975, t)]).filter((_, i) => i % 2 === 0), ...row(20, (t) => [mix(0.02, 0.98, t), 0.985]), ...row(12, (t) => [0.988, mix(0.975, 0.05, t)]).filter((_, i) => i % 2 === 0)], 0.62, sk);
  hem('collar lip', collarAt, row(16, (t) => [mix(0.02, 0.98, t), 0.02]), 0.42, sk);
  for (const o of [1, -1]) { const U = (g) => 0.5 + (o * g) / 2; strokeOn(S, `collar line ${o}`, collarAt, [[U(0.52), 0.08], [U(0.55), 0.45], [U(0.56), 0.86]], 0.15, { m: 'ink', s: 0.3, out: domeOut, skin: () => sk, seg: 8 }); rivets(S, `collar studs ${o}`, [[0.3, 0.84], [0.66, 0.84], [0.84, 0.8], [0.84, 0.4], [0.62, 0.3]].map(([g, v]) => ({ p: collarAt(U(g), v), n: normalOn(collarAt, U(g), v, domeOut) })), 0.38, { m: 'steel', s: 0.78, skin: () => sk }); }
}
const clampU = (x) => Math.min(0.999, Math.max(0.001, x));

function head(S) {
  const sk = () => [['head', 1]]; const f = field([-9.2, -27, 9.4], [9.2, -8.0, 27.6], 0.21); for (const [q, k] of HEAD) f.add(q, k);
  for (const s of SIDES) f.sub(ell([2.35, 0.85, 1.5], add(EYES[s].at, mul(EYES[s].axes[1], -0.4)), EYES[s].axes), 0.4);
  f.warp(f.lo, f.hi, (x, y) => -0.26 * Math.exp(-((x / 0.3) ** 2)) * ss(-21.4, -16.4, y));
  S.surface('head', f, { tris: 2300, crease: 0.8, ao: 0.45, error: 0.02, whole: true, skin: sk, paint: (p, n, { cav, ridge }) => ({ m: 'bronze', s: 0.42 - 0.8 * cav + 0.2 * n[2] + 0.2 * (ridge - 0.3) - 0.26 * ss(16.4, 13, p[2]) }) });
  const lid = (x) => 0.86 + 0.28 * x;   // the brow comes down towards the nose
  for (const s of SIDES) { const o = sideOf(s); glassEye(S, `eye ${s}`, EYES[s], o, { r: [2.05, 1.65], depth: 0.75, lid, rim: { m: 'ink', s: 0.1 }, joint: `eye${s}`, layers: [{ m: 'eye', s: (x, z) => 0.6 - 0.18 * z, glow: 0.5, at: [0, -0.12], r: [1.8, 1.45] }, { m: 'eye', s: 0.98, glow: 0.7, at: [-0.14 * o, -0.22], r: [0.68, 0.66] }] }); lashes(S, f, { ...EYES[s], s }, [2.05, 1.65], { w: 0.36, m: 'bronze', s: 0.74 }); }
  // two short jaw hooks, well apart, and the fringe of feelers between them
  for (const s of SIDES) { const o = sideOf(s); const [x, y, z] = J.mand[s]; horn(S, `mandible ${s}`, { pts: [[x - o * 0.5, y + 1.2, z + 0.8], [x + o * 0.7, y - 0.6, z - 0.5], [x + o * 0.8, y - 1.7, z - 2.0], [x - o * 0.2, y - 2.3, z - 3.4]], R: (t) => 1.05 * (1 - t ** 1.8) + 0.03, up: [o, -0.4, 0.3], seg: 9, m: 'bone', col: (t, _, top) => 0.4 + 0.2 * top + 0.36 * t, skin: () => [[`mand${s}`, 1]] }); }
  for (const [i, x] of [-2.1, -0.75, 0.75, 2.1].entries()) { const p = hp([x / K, -18.8, 14.2]); horn(S, `feeler ${i}`, { pts: [p, add(p, [x * 0.14, -1.2, -1.2]), add(p, [x * 0.2, -1.5, -3.1 + 0.4 * Math.abs(x)])], R: 0.62, seg: 5, sides: 6, m: 'bronze', col: (t) => 0.3 + 0.3 * t, skin: () => [['jaw', 1]] }); }
}

function horns(S) {
  const steelHorn = (t, side, top) => 0.4 - 0.12 * top + 0.34 * ss(0.36, 0.08, Math.abs(top + 0.35)) * ss(0.02, 0.2, t) + 0.16 * ss(0.5, 1, t);
const nose = [[0, -21.6, 17.4], [0, -26.4, 16.2], [0, -31.4, 18.2], [0, -35.0, 23.6], [0, -36.2, 30.6], [0, -34.6, 38.4]];
  horn(S, 'nose horn', { pts: nose, R: (t) => 1.9 * (1 - 0.35 * t) * (1 - ss(0.45, 1, t) ** 1.5 * 0.97) * (0.92 + 0.08 * ss(0, 0.15, t)), flat: 1.15, up: (t, d) => across([0, 1, 0.3], d), seg: 26, sides: 10, m: 'steel', col: steelHorn, skin: () => [['head', 1]] });
  // the saw down its back
  for (const [i, t] of [0.3, 0.42, 0.54, 0.66, 0.77].entries()) { const p = spline(nose, t); const d = unit(sub(spline(nose, t + 0.02), spline(nose, t - 0.02))); const b = across([0, 1, 0.3], d); const r = spline1([2.2, 2.1, 1.6, 1.0, 0.5, 0], t); horn(S, `saw ${i}`, { pts: [add(p, mul(b, r * 0.5)), add(p, add(mul(b, r + 0.7), mul(d, 0.5))), add(p, add(mul(b, r + 1.5 - 0.12 * i), mul(d, 1.7)))], R: 1.0 - 0.1 * i, flat: 0.6, up: [1, 0, 0], seg: 4, sides: 6, m: 'steel', col: (q) => 0.4 + 0.4 * q, skin: () => [['head', 1]] }); }
  horn(S, 'brow horn', { pts: [[0, -15.4, 23.4], [0, -18.2, 26.0], [0, -19.4, 29.4], [0, -18.8, 33.2]], R: (t) => 1.6 * (1 - t ** 1.7) + 0.03, up: (t, d) => across([0, 1, 0.3], d), seg: 10, sides: 8, m: 'steel', col: steelHorn, skin: () => [['head', 1]] });
  horn(S, 'collar horn', { pts: [[0, -4.6, 27.6], [0, -7.4, 32.4], [0, -8.8, 36.8], [0, -11.0, 40.2], [0, -14.6, 41.6]], R: (t) => 2.4 * (1 - 0.3 * t) * (1 - ss(0.35, 1, t) ** 1.4 * 0.97), up: (t, d) => across([0, 1, 0.5], d), seg: 18, sides: 10, m: 'steel', col: steelHorn, skin: () => [['root', 1]] });
}

function legs(S) {
  const tube = (t, x, top) => 0.34 + 0.2 * top - 0.2 * ss(0, -0.8, top); const col = ({ g, v, n, edge }) => (edge ? 0.74 : 0.42 + 0.12 * n[2] + 0.26 * ss(0.2, 0.05, Math.abs(g)) - 0.24 * ss(0.3, 0.04, v) + 0.1 * ss(0.6, 0.9, v) - 0.12 * ss(0.55, 0.95, Math.abs(g)));
  for (const [i, k] of [[1, 1.12], [2, 0.94], [3, 0.92]]) for (const s of SIDES) {
    const n = `${i}${s}`; const { hip, knee, ankle } = LEGS[i][s]; const way = unit([ankle[0] - hip[0], ankle[1] - hip[1], 0]);
    plateLeg(S, n, LEGS[i][s], { m: 'leg', thigh: [[0, 1.4 * k], [0.2, 1.8 * k], [0.8, 1.8 * k], [1, 1.4 * k]], shin: [[0, 1.3 * k], [0.15, 1.7 * k], [0.8, 1.6 * k], [1, 1.5 * k]], col: tube, jr: 1.75 * k, footR: 1.8 * k, sole: 0.9, toes: [[-34, 4.8 * k, 1.1 * k], [30, 5.0 * k, 1.15 * k], [178, 2.8 * k, 0.85 * k]], spurs: [[0.3, 2.2 * k], [0.52, 2.8 * k], [0.74, 3.2 * k]], spurM: 'leg', sides: 9, seg: [6, 9], bend: 0.5, clawS: 0.36 });
    const up1 = [way[0] * 0.5, way[1] * 0.5, 1]; const up2 = unit(add(way, [0, 0, 0.5])); const T = (o) => ({ m: 'leg', col, side: { m: 'leg', s: 0.06 }, seed: i * 2 + (s === 'L' ? 0 : 1), close: 0.26, ...o });
    limbPlate(S, `cuisse ${n}`, T({ a: hip, b: knee, up: up1, bow: 0.25, t0: 0.16, t1: 0.86, arc: 118, r: (t) => k * (2.0 + 0.5 * t), skin: [[`leg${n}`, 1]], jag: 0.5 }));
    limbPlate(S, `greave ${n}`, T({ a: knee, b: ankle, up: up2, bow: 0.5, t0: 0.42, t1: 0.93, arc: 126, r: (t) => k * (1.75 + 0.75 * t), skin: [[`shin${n}`, 1]], jag: 0.7, flare: 0.24 })); limbPlate(S, `knee cop ${n}`, T({ a: knee, b: ankle, up: up2, bow: 0.5, t0: 0.02, t1: 0.52, arc: 116, r: (t) => k * (2.15 + 0.7 * t), skin: [[`shin${n}`, 1]], jag: 0.8, flare: 0.2, seed: 7 + i }));
  }
}

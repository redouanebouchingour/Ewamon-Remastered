// Gemknight (the crystal knight): Shardling grown into the knight it played at. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: full plate of cut crystal, grey-blue facets with dark seams and rainbow flecks caught in them; a round helm with a
// brow plate, two aqua glints in a dark T of a visor, breathing slots; tall pauldron collars, a keeled breastplate, a pointed fauld and
// tassets, knee stones, pointed sabatons; in the right hand a clear crystal sword with colour running in it, on the left arm a great kite
// shield cut like a gem, the rainbow broken in its panes; a cape of the whole spectrum with a lavender cowl, blown out to its right in two
// tails; a burst of coloured light behind the helm. The body, its pivots and its stance are Gemknight Tenjin's, so the form is the same knight.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { pastBend, scaleW } from './lib/parts.mjs';
import { blade, decal, kit, onto, pushMesh } from './lib/kit.mjs';

const RAMPS = {
  steel: [[0, '#1c2536'], [0.18, '#3f4d66'], [0.36, '#6c7b96'], [0.54, '#9aa9bc'], [0.72, '#c6d4dc'], [0.88, '#ecf8f6'], [1, '#ffffff']],
  seam: [[0, '#0c1422'], [0.5, '#22334c'], [1, '#4a6080']],
  dark: [[0, '#06090f'], [0.6, '#1c2636'], [1, '#3c4c62']],
  eye: [[0, '#1c8fa8'], [0.5, '#5fd8f0'], [1, '#e8ffff']],
  c0: [[0, '#7c2440'], [0.35, '#c8424c'], [0.65, '#f6746c'], [1, '#ffb4a8']], c1: [[0, '#8c4420'], [0.35, '#d88030'], [0.65, '#fcb458'], [1, '#ffdca0']], c2: [[0, '#8c7c30'], [0.35, '#d8c848'], [0.65, '#f8f080'], [1, '#fffcc8']],
  c3: [[0, '#28704c'], [0.35, '#50b868'], [0.65, '#8cec90'], [1, '#d0fccc']], c4: [[0, '#286884'], [0.35, '#48acc8'], [0.65, '#80e4e8'], [1, '#d0fcf8']], c5: [[0, '#2c4488'], [0.35, '#5078c8'], [0.65, '#80a8f0'], [1, '#c4dcff']],
  c6: [[0, '#46286c'], [0.35, '#7c4cb4'], [0.65, '#ac7ce4'], [1, '#dcc0ff']], c7: [[0, '#742c70'], [0.35, '#b85cb0'], [0.65, '#ec98e0'], [1, '#ffd4f8']],
};
const HUES = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'];

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------------------

const side = (S) => (S === 'L' ? 1 : -1);
const STEP = { L: 0.7, R: -1.3 };
const legAt = (S, p, k = 1) => [side(S) * p[0], p[1] + STEP[S] * k, p[2]];
export const J = {
  body: [0, 0.2, 17.8], chest: [0, 0.2, 22.4], head: [0, 0.2, 30.0],
  hip: { L: legAt('L', [2.9, 0.2, 17.0], 0), R: legAt('R', [2.9, 0.2, 17.0], 0) },
  knee: { L: legAt('L', [5.0, -1.2, 10.6], 0.6), R: legAt('R', [5.0, -1.2, 10.6], 0.6) },
  ankle: { L: legAt('L', [6.2, 0.4, 3.4]), R: legAt('R', [6.2, 0.4, 3.4]) },
  shoulder: { L: [5.6, 0.2, 28.4], R: [-5.6, 0.2, 28.4] },
  elbow: { L: [8.0, -1.4, 23.0], R: [-7.9, 0.2, 22.8] },
  wrist: { L: [7.6, -5.4, 21.4], R: [-9.4, -2.6, 18.6] },
  halo: [0, 2.6, 34.9],
  cape: [0, 2.6, 28.6], cape2: [0, 5.6, 17.6], capeL: [7.0, 4.4, 17.0], capeR: [-7.0, 4.4, 18.6],
  motes: [[-9, 0, 26], [9, 0, 28]], eyes: [0, -2.6, 33.4],
};
const foreDir = (s) => unit(sub(J.wrist[s], J.elbow[s]));
export const SWORD = unit([-0.6, -0.42, -0.68]);
/** Which way the shield's face looks. */
export const FACE = unit([0.34, -1, 0.06]);
J.grip = { L: add(J.wrist.L, mul(foreDir('L'), 1.0)), R: add(J.wrist.R, mul(foreDir('R'), 1.3)) };
const SHIELD = add(J.grip.L, [1.5, -1.5, -0.2]);

// ---- weights ----------------------------------------------------------------------------------------------------------------------------

const torsoW = (p) => { const c = ss(18.6, 22.6, p[2]); return [['body', 1 - c], ['chest', c]]; };
const armW = (s, p) => { const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 0.8); return [[`arm${s}`, 1 - f], [`fore${s}`, f]]; };
function legW(p) {
  const s = p[0] >= 0 ? 'L' : 'R'; const th = sub(J.knee[s], J.hip[s]); const t = dot(sub(p, J.hip[s]), th) / dot(th, th);
  const leg = ss(-0.15, 0.2, t); const shin = pastBend(p, J.knee[s], th, sub(J.ankle[s], J.knee[s]), 0.9); const foot = ss(3.6, 2.5, p[2]);
  return [['body', 1 - leg], [`leg${s}`, leg * (1 - shin)], [`shin${s}`, leg * shin * (1 - foot)], [`foot${s}`, leg * shin * foot]];
}
export function capeW(p) {
  const on = ss(29.8, 25.4, p[2]); const s = ss(4.0, 10.5, Math.abs(p[0])) * ss(26.5, 20, p[2]); const low = ss(22.5, 14, p[2]); const k = p[0] > 0 ? 'capeL' : 'capeR';
  return [['chest', 1 - on], ['cape1', on * (1 - s) * (1 - low)], ['cape2', on * (1 - s) * low], [k, on * s]];
}

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS); const c = { S, K, R: rng(727) };
  torso(c); helm(c); rays(c); arms(c); legs(c); sword(c); shield(c); cape(c); motes(c);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.004 });
}

const LIGHT = unit([-0.5, -0.45, 0.75]);
/** Cut crystal: every facet one tone by the way it faces, in steps, a bright edge where two meet. */
const steel = (p, n, { cav, ridge }) => { const l = dot(n, LIGHT); return { m: 'steel', s: 0.62 + 0.22 * l + 0.1 * ss(0.3, 0.38, l) + 0.09 * ss(0.72, 0.78, l) - 0.7 * cav + 0.4 * (ridge - 0.33) }; };
/** An ellipsoid cut by a plane per direction: `soft` 0 a polyhedron, 1 the ball. */
const gemcut = (r, at, dirs, soft = 0.25, basis = null) => {
  const U = dirs.map((d) => unit(d)); const k = Math.min(...r); const R = Math.max(...r);
  return { lo: basis ? at.map((v) => v - R) : sub(at, r), hi: basis ? at.map((v) => v + R) : add(at, r), d: (x, y, z) => { let q = [x - at[0], y - at[1], z - at[2]]; if (basis) q = basis.map((b) => dot(b, q)); q = [q[0] / r[0], q[1] / r[1], q[2] / r[2]]; let m = -9; for (const u of U) m = Math.max(m, dot(q, u)); return ((1 - soft) * (m - 0.94) + soft * (Math.hypot(...q) - 1)) * k; } };
};
const pair = (l) => l.flatMap(([x, y, z]) => (x ? [[x, y, z], [-x, y, z]] : [[x, y, z]]));
/**
 * A closed plate of cut crystal on its own bone: the ellipsoid `r` cut by a plane per direction in `dirs`, narrowing by `taper` along y. Its seams
 * run along the real edges where two facets meet, from corner to corner, so none is ever a loose stroke. `axes`: x across, y down the limb, z out.
 */
function hull({ S, R }, name, { r, at, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], dirs, soft = 0.28, taper = 0, h = 0.17, tris = 220, skin, seam = 0.085, spots = 3, tone = 0 }) {
  const U = dirs.map((d) => unit(d)); const rm = Math.min(...r); const place = placeAt(at, axes); const w = (v) => 1 - taper * clamp(v, -1.1, 1.1); const top = (q) => { let a = -1; let b = -1; let va = -9; let vb = -9; U.forEach((u, i) => { const v = dot(q, u); if (v > va) { b = a; vb = va; a = i; va = v; } else if (v > vb) { b = i; vb = v; } }); return [a, b, va - vb]; };
  const k = 1.12 + Math.abs(taper); const f = field(r.map((v) => -v * k - 0.4), r.map((v) => v * k + 0.4), h);
  f.add({ lo: r.map((v) => -v * k), hi: r.map((v) => v * k), d: (x, y, z) => { const g = w(y / r[1]); const q = [x / (r[0] * g), y / r[1], z / (r[2] * g)]; let m = -9; for (const u of U) m = Math.max(m, dot(q, u)); return ((1 - soft) * (m - 0.94) + soft * (Math.hypot(...q) - 1)) * rm * 0.9; } });
  const tones = U.map(() => (R() - 0.5) * 0.12); const L = unit([0, 1, 2].map((i) => dot(LIGHT, axes[i])));
  S.surface(name, f, { tris, place, crease: 0.6, ao: 0.35, error: 0.025, whole: true, skin, paint: (p, n) => { const g = w(p[1] / r[1]); const [a] = top(unit([p[0] / (r[0] * g), p[1] / r[1], p[2] / (r[2] * g)])); const l = dot(n, L); return { m: 'steel', s: 0.62 + tone + tones[a] + 0.2 * dot(U[a], L) + 0.08 * l + 0.09 * ss(0.3, 0.38, l) }; } });
  const drop = (q) => { const g = w(q[1]); const o = [q[0] * r[0] * g, q[1] * r[1], q[2] * r[2] * g]; const d = unit(o); let t = Math.hypot(...o) * 1.15; while (t > 0.1 && f.at(...mul(d, t)) > 0) t -= 0.02; return mul(d, t); };
  if (seam) for (let i = 0; i < U.length; i++) for (let j = i + 1; j < U.length; j++) {
    const e = sub(U[j], U[i]); const el = Math.hypot(...e); const ax = mul(e, 1 / el); const mid = across(add(U[i], U[j]), ax); const sd = cross(ax, mid); const run = [];
    for (let a = -90; a <= 90; a += 1.5) { const q = unit(add(mul(mid, Math.cos(a * DEG)), mul(sd, Math.sin(a * DEG)))); const [t0, t1] = top(q); if (Math.min(t0, t1) === i && Math.max(t0, t1) === j) run.push(q); }
    if (run.length < 5) continue; const n = Math.max(2, Math.round(run.length / 9)); const pts = Array.from({ length: n + 1 }, (_, c) => drop(run[Math.round((c / n) * (run.length - 1))]));
    pts[0] = add(pts[0], mul(unit(sub(pts[0], pts[1])), 0.07)); pts[n] = add(pts[n], mul(unit(sub(pts[n], pts[n - 1])), 0.07)); decal(S, `${name} seam`, f, { pts, w: seam, seg: n, across: 1, line: true, m: 'seam', s: 0.42, lift: 0.04, ao: 0.1, skin, place });
  }
  // flecks in the middle of the plates that look out, never over a seam
  const face = U.map((u, i) => [i, dot(u, [0, 0, 1]) + 0.4 * R()]).filter(([i]) => Math.abs(U[i][1]) < 0.7).sort((a, b) => b[1] - a[1]).slice(0, spots);
  for (const [i] of face) { const q0 = drop(U[i]); const n = f.grad(...q0); const e = across([0, 1, 0], n); const b = cross(n, e); const a = (30 + R() * 40) * DEG; const g = add(mul(b, Math.cos(a)), mul(e, Math.sin(a))); const l = 0.24 * rm * (0.8 + 0.5 * R()); const c = Math.floor(R() * 8); for (let j = 0; j < (R() > 0.5 ? 2 : 1); j++) { const o = add(q0, mul(cross(n, g), j * 0.42)); decal(S, `${name} fleck`, f, { pts: [sub(o, mul(g, l * (j ? 0.6 : 1))), add(o, mul(g, l * (j ? 0.8 : 1)))], w: 0.17, seg: 1, across: 1, line: true, m: HUES[(c + j * 3) % 8], s: 0.66, glow: 0.14, lift: 0.045, ao: 0.1, skin, place }); } }
}
/** The facets of a limb's plate: two rows of two in front, one down each side, two behind. */
const LIMB = pair([[0.55, -0.5, 0.85], [0.5, 0.5, 0.9], [1, 0, -0.05], [0.5, 0, -1]]).concat([[0, 1, 0], [0, -1, 0]]);
/** The facets of a joint's plate: four round a point in front. */
const KNEE = pair([[0.6, 0.55, 0.9], [0.6, -0.55, 0.9], [1, 0, -0.25]]).concat([[0, 1, -0.2], [0, -1, -0.2], [0, 0, -1]]);

/** A dark seam between plates: `pts` points near the skin, dropped onto it along `dir`. */
function inlay(S, name, f, pts, dir, skin, { w = 0.1, m = 'seam', s = 0.3, seg = 0, place = null } = {}) {
  const d = unit(dir); const n = (pts.length - 1) * 3;
  const line = Array.from({ length: n + 1 }, (_, i) => onto(f, sub(lerp3(pts[Math.min(pts.length - 2, Math.floor(i / 3))], pts[Math.min(pts.length - 2, Math.floor(i / 3)) + 1], i / 3 - Math.min(pts.length - 2, Math.floor(i / 3))), mul(d, 7)), d, 0));
  decal(S, name, f, { pts: line, w, seg: seg || n, across: 1, line: true, m, s, lift: 0.05, ao: 0.15, skin, place });
}
/** Flecks of the spectrum caught in a plate: short slanted dashes where rays along `dir` from `at` ([x, y, z]) meet it. */
function flecks({ S, R }, name, f, list, dir, skin, { place = null, k = 1.5 } = {}) {
  const d = unit(dir);
  for (const at of list) {
    const p = onto(f, sub(at, mul(d, 6)), d, 0); const n = f.grad(...p); const e = across([0, 0, 1], n); const b = cross(n, e); const a = (30 + R() * 40) * DEG; const g = add(mul(b, Math.cos(a)), mul(e, Math.sin(a))); const l = (0.36 + 0.3 * R()) * k; const h = Math.floor(R() * 8);
    for (let j = 0; j < (R() > 0.45 ? 2 : 1); j++) { const o = add(p, mul(cross(n, g), j * 0.36 * k)); decal(S, `${name} fleck`, f, { pts: [sub(o, mul(g, l * (j ? 0.6 : 1))), add(o, mul(g, l * (j ? 0.8 : 1)))], w: 0.17 * k, seg: 1, across: 1, line: true, m: HUES[(h + j * 3) % 8], s: 0.64, glow: 0.16, lift: 0.055, ao: 0.1, skin, place }); }
  }
}

function torso({ S, R }) {
  const f = field([-5.6, -5, 13], [5.6, 4.6, 32.4], 0.16);
  f.add(gemcut([5.2, 3.75, 3.9], [0, 0.1, 26.4], pair([[0.5, -1, 0.34], [0.5, -1, -0.42], [1, -0.25, 0.2], [1, -0.2, -0.7], [1, 0.6, 0.1], [0.45, 1, 0.35], [0.4, 1, -0.45], [0, -0.1, 1], [0, 0, -1]]), 0.3)); f.add(gemcut([3.9, 3.0, 3.6], [0, 0, 22.4], pair([[0.5, -1, 0.1], [1, -0.3, 0.1], [1, 0.6, 0], [0.4, 1, 0], [0.4, -0.9, -0.8], [0, 0, 1], [0, 0, -1]]), 0.25), 0.25); f.add(cone([0, -2.3, 27.6], [0, -2.5, 21.6], 1.2, 0.6), 0.7);   // a keel down the breastplate
  f.add(cone([0, 0.2, 29.0], [0, 0.2, 31.2], 2.7, 2.35), 0.5); f.sub(cone([0, 0.1, 31.1], [0, 0.1, 33], 1.9, 2.4), 0.12);                          // the gorget
  f.add(cone([0, 0, 21.0], [0, 0, 20.2], 2.9, 3.1), 0.1); f.add(ell([3.9, 2.95, 0.85], [0, 0, 19.6]), 0.06); f.add(ell([3.9, 2.9, 1.6], [0, 0.1, 18.0]), 0.2);
  S.surface('cuirass', f, { tris: 1500, crease: 0.7, ao: 0.35, skin: torsoW, paint: steel });
  const F = (name, l, o) => inlay(S, name, f, l.map(([x, z]) => [x, -3, z]), [0, 1, 0], torsoW, o);
  F('seam mid', [[0, 26.8], [0.25, 24.8], [0, 22.6], [0, 20.6]]);
  for (const m of [1, -1]) {
    const X = (l) => l.map(([x, z]) => [x * m, z]);
    F(`seam neck ${m}`, X([[0, 29.0], [1.2, 28.8], [2.6, 29.4]]), { w: 0.14 }); F(`seam a ${m}`, X([[0, 26.8], [1.6, 27.5], [3.4, 27.0]])); F(`seam b ${m}`, X([[0.2, 24.9], [1.7, 25.6], [1.6, 27.5]])); F(`seam c ${m}`, X([[1.7, 25.6], [3.0, 24.9], [3.9, 25.3]]));
    F(`seam d ${m}`, X([[0.1, 23.2], [1.5, 23.7], [3.0, 24.9]])); F(`seam e ${m}`, X([[1.5, 23.7], [1.7, 22.0], [3.0, 21.6]])); F(`seam f ${m}`, X([[0, 21.2], [0.9, 21.8], [1.7, 22.0]]));
    F(`seam belt ${m}`, X([[0, 19.0], [1.6, 19.2], [3.2, 19.7]]), { w: 0.12 });
    inlay(S, `seam back ${m}`, f, [[0.2 * m, 3, 28.4], [1.4 * m, 3, 27.4], [3.0 * m, 3, 27.8]], [0, -1, 0], torsoW);
  }
  flecks({ S, R }, 'cuirass', f, [[-3.4, 0, 27.6], [-2.1, 0, 26.2], [1.9, 0, 26.6], [3.3, 0, 26.2], [-1.0, 0, 24.4], [2.3, 0, 23.8], [-2.8, 0, 23.0], [1.0, 0, 22.4], [-1.3, 0, 21.4], [2.4, 0, 21.4], [1.1, 0, 28.4]], [0, 1, 0], torsoW);
  flecks({ S, R }, 'back', f, [[-2.4, 0, 27.4], [2.2, 0, 26.0], [0.6, 0, 24.0], [-1.8, 0, 22.4]], [0, -1, 0], torsoW);
  // the fauld: a pointed plate down the middle, two tassets, two more round the hips
  const plate = (name, W, H, at, out, joint, tris) => {
    const g = field([-W - 0.6, -1.4, -H - 1], [W + 0.6, 1.2, 1.2], 0.14);
    const e = (x, z) => { const t = clamp(-z / H); const w = W * (t < 0.55 ? 0.86 + 0.14 * Math.sin((t / 0.55) * Math.PI * 0.5) : 1 - ((t - 0.55) / 0.45) ** 1.5); return Math.max(Math.abs(x) - w, z, -z - H); };
    g.add({ d: (x, y, z) => Math.max(e(x, z), Math.abs(y + 0.32 * (1 - (x / W) ** 2)) - 0.24) * 0.8, lo: [-W, -1, -H], hi: [W, 1, 0] });
    const y = mul(unit(out), -1); const z = across([0, 0, 1], y); const place = placeAt(at, [cross(y, z), y, z]);
    S.surface(name, g, { tris, crease: 0.4, ao: 0.4, error: 0.02, colour: 1.2, place, skin: joint, paint: (p, n, q) => (e(p[0], p[2]) > -0.34 && p[2] < -0.3 && n[1] < 0.4 ? { m: 'steel', s: 0.95 } : { m: 'steel', s: 0.72 - 0.5 * q.cav - 0.16 * ss(0, 1, n[1]) - (p[0] > 0 ? 0.2 : 0) }) });
    flecks({ S, R }, name, g, [[-W * 0.4, 0, -H * 0.3], [W * 0.45, 0, -H * 0.45], [-W * 0.1, 0, -H * 0.7]], [0, 1, 0], joint, { place });
  };
  plate('fauld', 1.95, 7.0, [0, -3.0, 19.5], [0, -1, 0.1], () => [['body', 1]], 260);
  for (const [s, m] of [['L', 1], ['R', -1]]) {
    plate(`tasset ${s}`, 2.25, 6.6, [3.1 * m, -2.3, 19.1], [0.62 * m, -1, 0.34], () => [['body', 0.4], [`leg${s}`, 0.6]], 240);
    plate(`tasset side ${s}`, 2.0, 5.8, [4.1 * m, 0.4, 19.1], [1.0 * m, 0.1, 0.36], () => [['body', 0.4], [`leg${s}`, 0.6]], 200);
  }
}

function helm({ S, R }) {
  const hs = () => [['head', 1]];
  const f = field([-4.6, -5.6, 28.8], [4.6, 4.8, 38.8], 0.12);
  f.add(gemcut([3.5, 3.75, 3.85], [0, 0.1, 34.2], pair([[0.45, -0.6, 0.9], [1, -0.2, 0.35], [1, -0.7, -0.2], [0.9, 0.7, 0.3], [0.4, 0.4, 1], [0.4, 1, 0.35], [0.45, 1, -0.4], [1, 0.3, -0.5]]), 0.45)); f.add(cone([0, 0.2, 33.4], [0, 0.2, 30.8], 3.3, 3.05), 0.3);
  f.add(cone([0, -1.6, 33.0], [0, -2.1, 30.9], 2.45, 1.95), 0.5);                              // the face guard, coming to an edge
  f.add(cone([0, -3.5, 32.8], [0, -3.75, 30.9], 0.55, 0.45), 0.7);
  // the brow plate: a peaked shell a step above the dome, its lower edge the top of the visor
  f.add({ d: (x, y, z) => { const ax = Math.abs(x); return Math.max(ell([3.6, 3.95, 3.95], [0, 0.0, 34.15]).d(x, y, z), 33.72 + 0.2 * ax - z, z - (37.6 - 1.05 * ax), y - 0.4) * 0.9; }, lo: [-3.6, -4, 33.4], hi: [3.6, 0.4, 38] }, 0.05);
  f.add(cone([0, -3.55, 35.9], [0, -4.1, 33.9], 0.3, 0.42), 0.5);
  const sl = 9 * DEG; const B = (m) => [[Math.cos(sl), 0, m * Math.sin(sl)], [0, 1, 0], [-m * Math.sin(sl), 0, Math.cos(sl)]];
  for (const m of [1, -1]) {
    f.sub(rbox([1.25, 2.2, 0.27], [1.55 * m, -3.6, 33.35], 0.05, B(m)), 0.03);                  // the eye slits
    for (const [x, h] of [[0.85, 0.75], [1.4, 0.7], [1.95, 0.55]]) f.sub(rbox([0.11, 1.6, h], [x * m, -3.8, 31.6], 0.04), 0.03);
  }
  f.sub(rbox([0.24, 1.6, 1.25], [0, -4.2, 32.2], 0.05), 0.03);                                  // and the nasal, a dark T
  f.sub(ell([2.75, 2.95, 3.2], [0, 0.2, 33.4]), 0.05);                                         // hollow
  S.surface('helm', f, { tris: 3000, crease: 0.45, ao: 0.35, error: 0.015, colour: 1.0, whole: true, skin: hs, keep: (p) => Math.hypot(p[0] / 2.85, (p[1] - 0.2) / 3.05, (p[2] - 33.4) / 3.3) > 1.0, paint: (p, n, q) => { const c = steel(p, n, q); return { ...c, s: c.s + 0.06 }; } });
  const v = field([-3.2, -3.4, 30], [3.2, 3.4, 37], 0.3); v.add(ell([2.85, 3.05, 3.3], [0, 0.2, 33.4]));
  S.surface('helm dark', v, { tris: 160, ao: 0, whole: true, skin: hs, paint: () => ({ m: 'dark', s: 0.2 }) });
  // two glints of aqua behind the slits
  for (const m of [1, -1]) { const e = field([-1.2, -0.7, -0.7], [1.2, 0.7, 0.7], 0.08); e.add(ell([0.86, 0.34, 0.36], [0, 0, 0])); S.surface(`glint ${m}`, e, { tris: 90, ao: 0, occludes: false, place: placeAt([1.42 * m, -2.95, 33.36], [[Math.cos(sl), 0, m * Math.sin(sl)], [0, 1, 0], [-m * Math.sin(sl), 0, Math.cos(sl)]]), skin: () => [['eyes', 1]], paint: (p) => ({ m: 'eye', s: 1 - 0.75 * Math.hypot(p[0] / 0.8, p[2] / 0.38), glow: 0.4 }) }); }
  const G = (name, l, dir, o) => inlay(S, name, f, l, dir, hs, o);
  for (const m of [1, -1]) {
    G(`helm brow ${m}`, [[0.12 * m, -4, 34.0], [1.4 * m, -4, 34.25], [2.8 * m, -3, 34.6]], [0, 1, 0], { w: 0.11 }); G(`helm peak ${m}`, [[0.1 * m, -3, 37.0], [1.15 * m, -3, 35.9], [0.3 * m, -4, 34.3]], [0, 1, 0]);
    G(`helm side ${m}`, [[3 * m, -1.7, 34.7], [3 * m, -0.6, 36.0], [3 * m, 1.0, 36.5]], [-m, 0, 0]); G(`helm cheek ${m}`, [[3 * m, -1.9, 32.7], [3 * m, -1.5, 31.8], [3 * m, -1.6, 31.0]], [-m, 0, 0]);
    G(`helm ear ${m}`, [[3 * m, 0.7, 36.2], [3 * m, 0.9, 33.6], [3 * m, 0.6, 31.2]], [-m, 0, 0]); G(`helm back ${m}`, [[0.3 * m, 3, 37.0], [1.6 * m, 3, 34.8], [1.1 * m, 3, 31.8]], [0, -1, 0]);
  }
  S.sweep('helm collar', { pts: Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2.03 + Math.PI; return [Math.sin(a) * 3.2, -0.1 - Math.cos(a) * 3.35 - 0.45 * Math.max(0, Math.cos(a)) ** 3, 30.45 - 0.3 * Math.max(0, Math.cos(a))]; }), seg: 24, sides: 5, caps: false, up: [0, 0, 1], width: () => 0.18, ao: 0.4, paint: ({ top }) => ({ m: 'steel', s: 0.5 + 0.3 * top }), skin: hs });
  flecks({ S, R }, 'helm', f, [[-2.0, 0, 35.6], [1.7, 0, 36.6], [2.6, 0, 34.9]], [0, 1, 0], hs, { k: 1.2 }); flecks({ S, R }, 'helm back', f, [[-1.6, 0, 35.2], [1.4, 0, 33.4], [0.4, 0, 36.6]], [0, -1, 0], hs, { k: 1.3 });
}

/** The burst of light behind the helm: slivers of every colour standing out from it, long and short in turn. */
function rays({ S, R }) {
  const n = 19;
  for (let i = 0; i < n; i++) {
    const a = mix(-118, 118, i / (n - 1)) * DEG; const d = [Math.sin(a), 0.06, Math.cos(a)]; const b = [Math.cos(a), 0, -Math.sin(a)]; const r0 = 4.7 + 0.7 * R(); const L = (i % 2 ? 2.2 : 4.4) * (0.85 + 0.4 * R()); const w = i % 2 ? 0.36 : 0.52;
    const c = add(J.halo, mul(d, r0 + L * 0.3)); const tip = [add(J.halo, mul(d, r0)), add(J.halo, mul(d, r0 + L))]; const ring = [add(c, mul(b, w)), add(c, [0, -w * 0.8, 0]), add(c, mul(b, -w)), add(c, [0, w * 0.8, 0])]; const v = []; const T = [];
    for (const t of tip) for (let k = 0; k < 4; k++) { const q = [t, ring[k], ring[(k + 1) % 4]]; let m = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (dot(m, sub(lerp3(q[1], q[2], 0.5), c)) < 0) m = mul(m, -1); q.forEach((p) => { T.push(v.length); v.push({ p, n: m, m: HUES[(i * 5) % 8], s: 0.72 + 0.2 * m[2], glow: 0.35, ao: 0, skin: [['halo', 1]] }); }); }
    pushMesh(S, 'ray', v, T, 0);
  }
}

function arms(c) {
  const { S } = c;
  const A = [[0.88, 0, 0.47], [0, 1, 0], [-0.47, 0, 0.88]];
  const collar = field([2.2, -4, 28], [6.6, 4.4, 33.8], 0.14);
  collar.add({ d: (x, y, z) => { const q = Math.hypot((y - 0.2) / 2.7); const top = 32.6 - 2.3 * q * q; const X = 4.0 - 0.28 * (z - 29); return Math.max(Math.abs(x - X) - 0.24, z - top, 29.0 - z, Math.abs(y - 0.2) - 2.7) * 0.85; }, lo: [2.6, -2.6, 29], hi: [5, 3, 33] });
  // a gauntlet closed round a grip: x along what it holds
  const f = field([-2.8, -1.8, -2.4], [2.8, 3.8, 2.2], 0.13);
  f.add(rbox([1.4, 1.15, 0.85], [0, 0.5, 0.3], 0.6)); for (let i = 0; i < 4; i++) { const x = 1.1 - i * 0.73; const y = 1.4; const q = [[x, y - 0.8, 0.85], [x, y, 0.85], [x, y + 0.75, 0.1], [x, y + 0.35, -0.95], [x, y - 0.7, -1.1]]; const r = [0.46, 0.5, 0.45, 0.42, 0.38]; for (let j = 0; j < 4; j++) f.add(cone(q[j], q[j + 1], r[j], r[j + 1]), 0.04); }
  f.add([cone([1.3, 0, -0.2], [1.6, 1.1, -0.9], 0.52, 0.48), cone([1.6, 1.1, -0.9], [0.7, 1.8, -1.4], 0.45, 0.28)], 0.12);
  for (const s of ['L', 'R']) {
    const m = side(s); const [a, e] = [J.shoulder[s], J.elbow[s]]; const mir = placeAt([0, 0, 0], [[m, 0, 0], [0, 1, 0], [0, 0, 1]]);
    const sh = () => [['chest', 0.5], [`arm${s}`, 0.5]];
    // the shoulder: a cap over two lames, each its own closed plate
    const ax = A.map(([x, y, z]) => [x * m, y, z]); const lames = pair([[0.6, -0.5, 1], [0.6, 0.5, 1]]).concat([[1, 0, 0.1], [-1, 0, 0.1], [0, 1, 0], [0, -1, 0], [0, 0, -1]]); const T = (p) => [p[0] * m, p[1], p[2]];
    hull(c, `pauldron ${s}`, { r: [3.05, 3.2, 2.45], at: T([6.1, 0.2, 28.9]), axes: ax, dirs: lames, tris: 260, skin: sh, spots: 3 });
    hull(c, `lame ${s}`, { r: [2.75, 2.95, 1.75], at: T([6.95, 0.2, 27.1]), axes: ax, dirs: lames, tris: 180, skin: () => [['chest', 0.35], [`arm${s}`, 0.65]], spots: 0, tone: -0.05 });
    hull(c, `lame low ${s}`, { r: [2.45, 2.65, 1.5], at: T([7.4, 0.15, 25.7]), axes: ax, dirs: lames, tris: 160, skin: () => [['chest', 0.15], [`arm${s}`, 0.85]], spots: 1, tone: -0.08 });
    S.surface(`collar ${s}`, collar, { tris: 200, crease: 0.4, ao: 0.4, error: 0.02, colour: 1.2, place: mir, skin: () => [['chest', 0.8], [`arm${s}`, 0.2]], paint: (p, n) => { const q = (p[1] - 0.2) / 2.7; return p[2] > 32.6 - 2.3 * q * q - 0.75 || Math.abs(p[1] - 0.2) > 2.1 ? { m: 'steel', s: 0.95 } : { m: 'steel', s: n[0] > 0 ? 0.62 : 0.4 }; } });
    S.sweep(`upper arm ${s}`, { pts: [a, lerp3(a, e, 0.6), e], seg: 5, sides: 8, up: [0, -1, 0], width: (t) => 1.3 - 0.1 * t, ao: 0.3, paint: ({ t, a: q }) => ({ m: 'dark', s: 0.62 + 0.1 * Math.sin(t * 40) * Math.cos(q * 4) }), skin: (p) => armW(s, p) });
    const y = foreDir(s); const z = across(s === 'L' ? [1, 0.2, 0.2] : [-1, 0.3, 0.3], y); const pl = placeAt(e, [cross(y, z), y, z]);
    // the arm: a plate above the elbow, a point over it, a plate below; the dark sleeve only shows in the bend itself
    const u = unit(sub(e, a)); const o = across([m, -0.3, 0.1], u); const w = J.wrist[s]; const fz = across([m, -0.5, 0.2], y); const L = Math.hypot(...sub(w, e));
    hull(c, `rerebrace ${s}`, { r: [1.75, 2.5, 1.75], at: lerp3(a, e, 0.62), axes: [cross(u, o), u, o], dirs: LIMB, tris: 170, skin: () => [[`arm${s}`, 1]], spots: 1 });
    hull(c, `couter ${s}`, { r: [1.6, 1.55, 1.75], at: add(e, mul(unit(sub(u, y)), 0.3)), axes: (() => { const q = unit(add(u, y)); const n = across(add(sub(u, y), mul(o, 0.8)), q); return [cross(q, n), q, n]; })(), dirs: KNEE, tris: 150, skin: () => [[`arm${s}`, 0.4], [`fore${s}`, 0.6]], spots: 0, tone: 0.06 });
    hull(c, `vambrace ${s}`, { r: [1.6, 0.56 * L, 1.55], at: lerp3(e, w, 0.55), axes: [cross(y, fz), y, fz], dirs: LIMB, taper: 0.1, tris: 200, skin: () => [[`fore${s}`, 1]], spots: 2 });
    for (const [i, [t, r]] of [[4.3, 1.42]].entries()) S.sweep(`cuff ${s}${i}`, { pts: Array.from({ length: 11 }, (_, k) => { const q = (k / 10) * Math.PI * 2; return pl.p([Math.cos(q) * r, t, Math.sin(q) * r]); }), seg: 14, sides: 4, caps: false, up: y, width: () => 0.14, ao: 0.3, paint: ({ top }) => ({ m: 'steel', s: 0.8 + 0.2 * top }), skin: () => [[`fore${s}`, 1]] });
    const gx = s === 'R' ? SWORD : unit([0.2, 0.1, 1]); const gy = across(y, gx); let gz = cross(gx, gy); if (dot(gz, [m, 0.2, 0.2]) < 0) gz = mul(gz, -1);
    S.surface(`gauntlet ${s}`, f, { tris: 480, crease: 0.4, ao: 0.4, place: placeAt(sub(J.grip[s], mul(gy, 1.3)), [gx, gy, gz]), skin: () => [[`hand${s}`, 1]], paint: steel });
  }
}

/** The legs: closed plates on the bones (thigh, knee, shin) over a dark hose that only shows where they part, and a pointed sabaton. */
function legs(c) {
  const { S } = c;
  for (const s of ['L', 'R']) {
    const m = side(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const th = unit(sub(k, h)); const sn = unit(sub(a, k)); const ax = (y) => { const z = across([m * 0.12, -1, 0], y); return [cross(y, z), y, z]; }; const lt = Math.hypot(...sub(k, h)); const ls = Math.hypot(...sub(a, k));
    S.sweep(`hose ${s}`, { pts: [h, lerp3(h, k, 0.5), k, lerp3(k, a, 0.5), a], seg: 12, sides: 8, up: [0, -1, 0], width: (t) => spline1([1.9, 1.7, 1.45, 1.3, 1.1], t), ao: 0.3, whole: true, paint: () => ({ m: 'dark', s: 0.62 }), skin: legW });
    hull(c, `cuisse ${s}`, { r: [2.5, 0.56 * lt, 2.55], at: add(lerp3(h, k, 0.46), [m * 0.05, -0.1, 0]), axes: ax(th), dirs: LIMB, taper: 0.14, tris: 280, skin: () => [[`leg${s}`, 1]], spots: 3 });
    hull(c, `greave ${s}`, { r: [1.95, 0.54 * ls, 2.0], at: add(lerp3(k, a, 0.52), [0, -0.05, 0]), axes: ax(sn), dirs: LIMB, taper: 0.18, tris: 260, skin: () => [[`shin${s}`, 1]], spots: 3 });
    const kn = unit(add(th, sn)); hull(c, `poleyn ${s}`, { r: [2.15, 1.95, 2.2], at: add(k, [0, -0.45, 0]), axes: ax(kn), dirs: KNEE, soft: 0.18, tris: 200, skin: () => [[`leg${s}`, 0.4], [`shin${s}`, 0.6]], spots: 1, tone: 0.1 });
    const f = field([-9.4, -7.8, -0.4], [9.4, 4.2, 5.2], 0.15); const u = m * 0.22; const P = (d) => [a[0] + u * d, a[1] - d, 0];
    f.add(cone(add(a, [0, 0, 0.5]), add(a, [0, 0, -0.8]), 1.4, 1.75)); f.add(ell([1.65, 2.2, 1.4], add(P(0.7), [0, 0, 1.2])), 0.15); f.add(cone(add(P(1.6), [0, 0, 1.0]), add(P(4.7), [0, 0, 0.42]), 1.4, 0.2), 0.25); f.add(ell([1.25, 1.15, 1.05], add(P(-0.9), [0, 0, 1.0])), 0.4); f.sub(rbox([12, 12, 3], [0, 0, -3], 0.05), 0.1);
    S.surface(`sabaton ${s}`, f, { tris: 420, crease: 0.6, ao: 0.35, error: 0.025, whole: true, skin: () => [[`foot${s}`, 1]], paint: steel });
  }
}

function sword({ S }) {
  const X = SWORD; const Z = across([0, -0.75, 0.6], X); const Y = cross(Z, X); const place = placeAt(J.grip.R, [X, Y, Z]); const P = (p) => place.p(p); const skin = () => [['sword', 1]];
  const W = (t) => (t < 0.84 ? 1.42 - 0.16 * t : 1.28 * ((1 - t) / 0.16) ** 0.85) + 0.02; const run = ['c7', 'c4', 'c3', 'c7', 'c2', 'c4', 'c6'];
  blade(S, 'sword blade', { pts: [P([1.9, 0, 0]), P([8, 0, 0]), P([14, 0, 0]), P([19.0, 0, 0])], up: Z, wl: W, thick: (t) => 0.55 * (1 - 0.5 * t) * (t > 0.99 ? 0.1 : 1), xs: [-1, -0.62, -0.16, 0.16, 0.62, 1], hs: [0, 0.7, 1, 1, 0.7, 0], seg: 18, skin, ao: 0.05,
    paint: ({ t, k }) => { if (k === 0 || k === 4 || t > 0.86) return { m: 'steel', s: k === 4 ? 0.86 : 1, glow: 0.08 }; if (k === 2) return { m: 'steel', s: 0.62 }; const b = t * 7 + (k === 1 ? 0 : 0.5); return b % 1 > 0.62 ? { m: 'steel', s: 0.92, glow: 0.05 } : { m: run[Math.floor(b) % 7], s: 0.86, glow: 0.12 }; } });
  const br = ({ top, t }) => ({ m: 'steel', s: 0.62 + 0.22 * top + 0.06 * Math.sin(t * 50) });
  S.sweep('sword guard', { pts: [[2.5, -2.9, 0], [1.8, -1.6, 0], [1.6, 0, 0], [1.8, 1.6, 0], [2.5, 2.9, 0]].map(P), seg: 12, sides: 6, up: Z, width: (t) => 0.38 + 0.3 * Math.exp(-(((t - 0.5) / 0.12) ** 2)) + 0.16 * (Math.abs(t - 0.5) > 0.42 ? 1 : 0), ao: 0.3, paint: br, skin });
  S.sweep('sword grip', { pts: [[1.5, 0, 0], [-1, 0, 0], [-3.6, 0, 0]].map(P), seg: 12, sides: 6, up: Z, width: () => 0.38, bump: (t, a) => 0.12 * Math.sin(t * 50 + a), ao: 0.4, paint: ({ t, a }) => ({ m: 'dark', s: 0.6 + 0.2 * Math.sin(t * 50 + a) }), skin });
  S.sweep('sword pommel', { pts: [[-3.4, 0, 0], [-4.0, 0, 0], [-4.7, 0, 0]].map(P), seg: 5, sides: 7, up: Z, width: (t) => 0.4 + 0.42 * Math.sin(Math.PI * t), ao: 0.3, paint: br, skin });
}

/** The kite shield, in its own frame: x across, z up, its face to -y. */
const KITE = [[0, 11.6], [5.9, 4.7], [5.5, -5.2], [0, -11.8]];
const kiteD = (x, z) => { const ax = Math.abs(x); let d = -9; for (let i = 0; i < 3; i++) { const [a, b] = [KITE[i], KITE[i + 1]]; const e = [b[0] - a[0], b[1] - a[1]]; const l = Math.hypot(...e); d = Math.max(d, ((ax - a[0]) * -e[1] + (z - a[1]) * e[0]) / l); } return d; };
function shield({ S, R }) {
  const y = mul(FACE, -1); const z = across([0.03, 0, 1], y); const place = placeAt(SHIELD, [cross(y, z), y, z]); const skin = () => [['shield', 1]];
  const dome = (x, zz) => -0.95 * (1 - (x / 7.4) ** 2 - 0.35 * (zz / 12) ** 2) - 0.45 * Math.max(0, 1 - Math.abs(x) / 2.2);   // bowed out, with a keel down the middle
  const f = field([-6.8, -2.6, -12.8], [6.8, 1.4, 12.6], 0.2);
  f.add({ d: (x, yy, zz) => Math.max(kiteD(x, zz) + 0.5, Math.abs(yy - dome(x, zz)) - 0.26) * 0.85, lo: [-6, -2, -12], hi: [6, 1, 12] });
  S.surface('shield face', f, { tris: 500, crease: 0.6, ao: 0.4, error: 0.03, place, skin, paint: (p, n) => ({ m: 'steel', s: n[1] > 0.3 ? 0.24 : 0.42 }) });
  const r = field([-7, -2.8, -13], [7, 1.6, 12.8], 0.2);
  r.add({ d: (x, yy, zz) => { const k = kiteD(x, zz); return Math.max(k, -k - 1.7, Math.abs(yy - dome(x, zz) + 0.12 + 0.12 * k) - 0.46) * 0.85; }, lo: [-6, -2, -12], hi: [6, 1, 12] });
  S.surface('shield rim', r, { tris: 700, crease: 0.6, ao: 0.4, error: 0.03, place, skin, paint: (p, n, q) => { const c = steel(p, place.n(n), q); return { ...c, s: Math.max(0.34, c.s + (p[0] < 0 ? 0.16 : 0.02) - 0.3 * ss(0.3, 1, n[1])) }; } });
  const up = place.n([0, -1, 0]);
  // the gem: panes cut round the middle, some clear, some breaking the light into stripes
  const h = (x, zz) => dome(x, zz) - 0.55 - 0.5 * Math.max(0, 1 - Math.hypot(x / 4, zz / 7)); const Q = (x, zz) => place.p([x, h(x, zz), zz]);
  const N = { a: [0, 9.0], b: [4.3, 3.6], c: [4.0, -4.2], d: [0, -9.4], e: [0, 2.6], f: [2.1, 0.6], g: [1.9, -2.6], i: [0, -4.4], j: [2.15, 6.3], k: [2.0, -6.8] };
  const panes = [['a', 'j', 'f', 'e'], ['j', 'b', 'f', 'f'], ['b', 'c', 'g', 'f'], ['c', 'k', 'i', 'g'], ['k', 'd', 'i', 'i'], ['e', 'f', 'g', 'i']];
  const looks = { 1: [[7], [5], [6, 4, 7], [0, 1, 3], null, [7]], '-1': [[3], [0, 1, 2], null, [0, 1, 2, 3], [4], [2]] };
  for (const m of [1, -1]) panes.forEach((pn, i) => {
    const [a, b, c, d] = pn.map((k) => [N[k][0] * m, N[k][1]]); const hue = looks[m][i]; const n = hue ? hue.length + (hue.length > 1 ? 1 : 2) : 1; const L2 = (p, q, t) => [mix(p[0], q[0], t), mix(p[1], q[1], t)];
    for (let k = 0; k < n; k++) {
      const [t0, t1] = [k / n, (k + 1) / n]; const v = [L2(a, b, t0), L2(a, b, t1), L2(d, c, t1), L2(d, c, t0)].map(([x, zz]) => Q(x, zz)); let nn = cross(sub(v[1], v[0]), sub(v[3], v[0])); if (Math.hypot(...nn) < 1e-3) nn = cross(sub(v[2], v[1]), sub(v[3], v[1])); nn = unit(nn); if (dot(nn, up) < 0) nn = mul(nn, -1);
      const at = hue ? (hue.length > 1 ? k - (m > 0 ? 1 : 0) : k - 1) : -1; const col = hue?.[at] !== undefined ? { m: HUES[hue[at]], s: 0.68, glow: 0.12 } : { m: 'steel', s: (m > 0 ? 0.66 : 0.88) - 0.05 * i + 0.3 * (dot(nn, LIGHT) - 0.4) };
      const tri = Math.hypot(...sub(v[2], v[3])) < 1e-3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]; pushMesh(S, 'pane', v.map((p) => ({ p, n: nn, ...col, ao: 0.15, skin: skin() })), tri, 0.15);
    }
  });
  const seam = (name, l, w = 0.12) => S.sweep(name, { pts: l.map((k) => Q(k[0], k[1])), seg: l.length - 1, sides: 4, round: 0.6, caps: false, up, width: () => w, thick: 0.09, ao: 0.1, paint: () => ({ m: 'seam', s: 0.35 }), skin });
  for (const m of [1, -1]) { const p = (k) => [N[k][0] * m, N[k][1]]; for (const l of ['ej', 'jf', 'bf', 'ef', 'fg', 'cg', 'gi', 'ki']) seam(`cut ${l} ${m}`, [p(l[0]), p(l[1])], 0.1); seam(`cut edge ${m}`, ['a', 'j', 'b', 'c', 'k', 'd'].map(p), 0.15); }
  seam('cut keel', ['a', 'e', 'i', 'd'].map((k) => N[k]), 0.1);
  // and the rim's own joints, at its corners and halfway down its sides
  for (const m of [1, -1]) for (const [q, o] of [[[4.3, 3.6], [5.9, 4.7]], [[4.0, -4.2], [5.5, -5.2]], [[4.15, -0.3], [5.7, -0.2]], [[2.15, 6.3], [2.95, 8.1]], [[2.0, -6.8], [2.75, -8.5]]]) S.sweep('rim joint', { pts: [q, o].map(([x, zz]) => place.p([x * m, dome(x, zz) - 0.6, zz])), seg: 1, sides: 4, round: 0.6, caps: false, up, width: () => 0.1, thick: 0.12, ao: 0.1, paint: () => ({ m: 'seam', s: 0.4 }), skin });
  flecks({ S, R }, 'rim', r, [[-3.6, 0, 7.2], [5.0, 0, 1.0], [-5.2, 0, -2.0], [2.6, 0, -8.2], [-2.2, 0, 9.0]], [0, 1, 0], skin, { place });
}

/** The cape: gathered at the shoulders, blown out to its right, the hem rippling. */
export function capeAt(u, v) {
  const s = u * 2 - 1; const as = Math.abs(s); const th = s * 96 * DEG;
  const top = [Math.sin(th) * 5.2, 1.0 + Math.cos(th) * 2.4, 29.6 - 0.8 * (1 - as)];
  const blow = ss(0.1, -1, s);                                       // the right side flies
  const hem = [s * (13.8 + 7.2 * blow), 5.4 + 2.6 * (1 - as * as) + 1.2 * blow, 5.2 + 1.2 * as + 11.5 * blow ** 2.0 + 1.3 * Math.sin(s * 8 + 0.6) - 3.2 * Math.exp(-(((s + 0.62) / 0.13) ** 2)) + 1.5 * Math.exp(-(((s + 0.8) / 0.08) ** 2))];
  const k = v ** 1.15; const p = [mix(top[0], hem[0], k), mix(top[1], hem[1], v ** 0.8), mix(top[2], hem[2], v ** (1 + 0.35 * blow))];
  const bell = Math.sin(Math.PI * v); const amp = 0.8 * v ** 1.1;
  return add(p, [0.25 * amp * Math.cos(s * 17), amp * (Math.sin(s * 17 + 0.5) + 0.2 * Math.sin(s * 31 + 2)) + 0.7 * bell * (1 - as), 3.4 * blow * bell]);
}
function cape({ S, K }) {
  K.sheet('cape', {
    nu: 130, nv: 60, at: capeAt, thick: () => 0.3, rim: 0.015, out: (p) => [p[0] * 0.3, 1, 0.2], tris: 4300, error: 0.008, colour: 1.5, ao: 0.6, skin: capeW,
    paint: ({ u, v, back }) => {
      // the spectrum in stripes that run with the folds, dark in their hollows; short dashes of a neighbour's colour break them up
      const s = u * 2 - 1; const w = Math.sin(s * 17 + 0.5) + 0.2 * Math.sin(s * 31 + 2); const f = back ? -w : w; const b = u * 25 + 0.45 * Math.sin(v * 4 + u * 9);
      const i = Math.floor(b); const q = b - i; const dash = i % 3 === 0 && q > 0.25 && q < 0.75 && (v * 1.7 + i * 0.37) % 1 < 0.3 && v > 0.2; const seq = [6, 7, 0, 1, 2, 3, 4, 5]; const hue = seq[(((back ? i + 3 : i) + (dash ? 3 : 0)) % 8 + 8) % 8];
      return { m: HUES[hue], s: (back ? 0.5 : 0.74) + 0.17 * f * ss(0.05, 0.4, v) + (dash ? 0.06 : 0) };
    },
  });
  // the cowl: soft folds hanging in a V between the shoulders
  for (const [i, [d, y, w]] of [[1.4, 4.3, 1.0], [3.0, 5.1, 1.1], [4.8, 6.0, 1.2]].entries()) S.sweep(`cowl ${i}`, { pts: [[-4.8, 1.8, 29.8], [-2.6, y - 0.6, 29.0 - d * 0.62], [0, y, 28.6 - d], [2.6, y - 0.6, 29.0 - d * 0.62], [4.8, 1.8, 29.8]], seg: 18, sides: 6, round: 0.8, up: (t, tan) => across([0, 1, 0.35], tan), width: (t) => 0.35 + w * Math.sin(Math.PI * t) ** 0.7, thick: (t) => 0.3 + 0.35 * Math.sin(Math.PI * t), ao: 0.6, paint: ({ side: x, top }) => ({ m: Math.abs(x) > 0.75 ? 'c6' : i === 1 ? 'c3' : i === 0 ? 'c4' : 'c7', s: 0.68 + 0.14 * top - 0.14 * Math.abs(x) }), skin: () => [['chest', 0.8], ['cape1', 0.2]] });
  // the round clasps in front of the shoulders
  for (const m of [1, -1]) hull({ S, R: rng(31) }, `clasp ${m}`, { r: [0.85, 0.85, 0.7], at: [3.9 * m, -2.6, 28.0], axes: [[1, 0, 0], [0, 0, 1], [0, -1, 0]], dirs: KNEE, soft: 0.1, h: 0.12, tris: 60, skin: () => [['chest', 1]], seam: 0, spots: 0, tone: 0.06 });
}

/** Slivers of colour in the air, in two swarms at its sides. */
function motes({ S }) {
  [[-13.5, 1, 32.5, 1.0, 'c1'], [-16, 2, 30, 0.8, 'c0'], [-10.8, 3, 38, 0.8, 'c5'], [-19, 0, 14, 0.8, 'c3'], [-17, -3, 6.5, 0.7, 'c7'], [12.4, 3, 36.5, 1.0, 'c6'], [15.6, 1, 32.5, 0.8, 'c0'], [17.5, -2, 25, 0.7, 'c4'], [16.5, -3, 9, 0.8, 'c1']].forEach(([x, y, z, k, m]) => {
    const d = unit([x * 0.6, 0, z - 16]); const b = [d[2], 0, -d[0]]; const c = [x, y, z]; const sk = [[x < 0 ? 'motes1' : 'motes2', 1]]; const v = []; const T = [];
    const tip = [add(c, mul(d, 1.1 * k)), add(c, mul(d, -0.95 * k))]; const ring = [add(c, mul(b, 0.42 * k)), add(c, [0, -0.36 * k, 0]), add(c, mul(b, -0.42 * k)), add(c, [0, 0.36 * k, 0])];
    for (const t of tip) for (let i = 0; i < 4; i++) { const q = [t, ring[i], ring[(i + 1) % 4]]; let n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (dot(n, sub(lerp3(q[1], q[2], 0.5), c)) < 0) n = mul(n, -1); q.forEach((p) => { T.push(v.length); v.push({ p, n, m, s: 0.68 + 0.2 * n[2] - 0.1 * n[0], glow: 0.25, ao: 0, skin: sk }); }); }
    pushMesh(S, 'mote', v, T, 0);
  });
}

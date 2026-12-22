// Glaciarm (Ice / Steel, the second of the frost knights): the little golem grown into a knight. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: full plate of steel blue with bronze edges; a tall barbute with a bronze crest and brow, a dark T of a visor and two angry
// cyan eyes in it; pauldrons dusted with frost out of which great clusters of ice stand up; a breastplate parted by a bronze seam, a bronze
// yoke and a strap down the back; belt, a shield-shaped fauld and tassets, all edged; knees with ice growing out of them; and the arms it
// is named for: two enormous fists of solid ice, one raised beside the helm, the other held across the waist, their cuffs breaking into
// splinters towards the elbow, cold smoking off them. Splinters of ice hang in the air round it.
// The stance is the game's: facing -Y, feet planted wide.
//
// Steel is one blended skin per joint, bronze is laid on as tubes along the edges, ice is cut into flat facets (`facet`).
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, mark, pushMesh, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  steel: [[0, '#0c1218'], [0.2, '#232f3a'], [0.4, '#445462'], [0.58, '#6a7c88'], [0.76, '#9aa9ae'], [0.9, '#ced4d0'], [1, '#fbf8ee']],
  bronze: [[0, '#28160e'], [0.2, '#583422'], [0.4, '#90583a'], [0.6, '#c28254'], [0.8, '#e6ae80'], [1, '#ffe0ba']],
  ice: [[0, '#1c4684'], [0.2, '#3474b8'], [0.4, '#58a4e0'], [0.58, '#88caf2'], [0.76, '#b8e8fa'], [0.9, '#e4faff'], [1, '#ffffff']],
  frost: [[0, '#8cd0ec'], [1, '#f4ffff']],
  dark: [[0, '#04070c'], [1, '#1c2836']],
  eye: [[0, '#1470a0'], [0.4, '#28b4e4'], [0.75, '#70e0fa'], [1, '#d8faff']],
};
const LIGHT = unit([-0.45, -0.5, 0.75]);

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.8, R: 0.8 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.3, 16.8], chest: [0, 0.3, 21.2], head: [0, 0.2, 29.6],
  hip: legAt([3.1, 0.3, 16.0], 0), knee: legAt([5.8, -1.2, 10.0], 0.6), ankle: legAt([7.0, 0.6, 3.3], 1),
  shoulder: { L: [7.0, 0.3, 26.8], R: [-7.0, 0.3, 26.8] }, elbow: { L: [12.0, -0.2, 20.8], R: [-12.4, 0.2, 21.4] }, wrist: { L: [11.6, -5.4, 18.4], R: [-14.4, -3.4, 24.4] },
  eyes: [0, -3.2, 34.4], motes: [[-15, 1, 22], [15, 1, 22]],
};
const foreDir = (s) => unit(sub(J.wrist[s], J.elbow[s]));
/** The fists' own frames: x along the knuckles, y on from the forearm, z the back of the hand. */
const FIST = Object.fromEntries(SIDES.map((s) => { const y = s === 'L' ? unit([-0.75, -0.95, 0.1]) : unit([-0.1, -0.35, 1]); const z = across(s === 'L' ? [0.75, -0.4, 0.5] : [-0.9, 0.1, 0.2], y); return [s, [cross(y, z), y, z]]; }));
J.mist = Object.fromEntries(SIDES.map((s) => [s, add(J.wrist[s], mul(FIST[s][1], 1))]));

const headW = () => [['head', 1]];
const trunkW = (p) => { const c = ss(18.6, 21.6, p[2]); return [['body', 1 - c], ['chest', c]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const c = { S, R: rng(2024) };
  torso(c); helm(c); shoulders(c); arms(c); legs(c); motes(c);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.004 });
}

// ---- metal and ice ---------------------------------------------------------------------------------------------------------

/** Polished plate: a broad light, a sharp one on top of it, dark in the joints. */
const steel = (tone = 0, lit = (n) => n) => (p, n, { cav, ridge }) => { const l = dot(lit(n), LIGHT); return { m: 'steel', s: 0.46 + tone + 0.27 * l + 0.11 * ss(0.42, 0.54, l) + 0.12 * ss(0.8, 0.88, l) - 0.6 * cav + 0.36 * (ridge - 0.3) }; };
/** A tube of bronze along `pts`. */
const trim = (S, name, pts, w, skin, { seg = pts.length * 2, up = [0, -1, 0.2], thick = w, tone = 0, sides = 6 } = {}) => S.sweep(name, { pts, seg, sides, up, width: () => w, thick, ao: 0.25, caps: false, paint: ({ n }) => ({ m: 'bronze', s: 0.52 + tone + 0.38 * dot(n, LIGHT) }), skin });
const stud = (S, name, c, n, skin, r = 0.3) => S.sweep(name, { pts: [add(c, mul(n, -0.15)), add(c, mul(n, 0.12)), add(c, mul(n, 0.28))], seg: 2, sides: 6, up: Math.abs(n[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1], width: (t) => r * (1 - 0.7 * t * t), ao: 0.1, caps: false, paint: ({ t }) => ({ m: 'bronze', s: 0.45 + 0.45 * t }), skin });
const ringAt = (c, x, y, r, n = 13, a0 = 0, a1 = 367) => Array.from({ length: n }, (_, i) => { const a = mix(a0, a1, i / (n - 1)) * DEG; const [rx, ry] = Array.isArray(r) ? r : [r, r]; return add(c, add(mul(x, Math.cos(a) * rx), mul(y, Math.sin(a) * ry))); });
/** Points (x, z) dropped onto a field from the front (`d` -1) or the back (1), a hair above it. */
const drape = (f, l, d = -1, lift = 0.04) => l.map(([x, z]) => snap(f, [x, d * 4.6 * Math.sqrt(Math.max(0.1, 1 - (x / 6.6) ** 2)), z], lift));

/** A crystal of ice: `n` flat sides that widen to the shoulder at `neck` and slant to an off-centre point; each side one tone, deep blue at the root. */
function prism(S, name, { at, dir, L, W, n = 6, neck = 0.62, out = [0, -1, 0], flat = 0.85, tone = 0, skin, root = 0.34, off = 0.25, foot = 0.72 }, R) {
  const D = unit(dir); const U = across(out, D); const B = cross(D, U); const spin = R() * 0.6;
  const ring = (h, r, slant = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + spin; return add(add(at, mul(D, L * h + slant * Math.cos(a + 1) * W)), add(mul(B, Math.cos(a) * r), mul(U, Math.sin(a) * r * flat))); });
  const rings = [ring(-0.1, W * foot), ring(neck, W, 0.22)]; const tip = add(add(at, mul(D, L)), mul(B, off * W * (R() - 0.5) * 2)); const v = []; const T = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n; const push = (q, s) => { let g = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (dot(g, sub(q[0], add(at, mul(D, L * 0.4)))) < 0) g = mul(g, -1); const o = v.length; const lit = 0.5 + 0.32 * dot(g, LIGHT) + (R() - 0.5) * 0.2 + (R() > 0.8 ? 0.16 : 0) + tone; q.forEach((p, k) => v.push({ p, n: g, m: 'ice', s: lit + s[k], ao: 0.3, skin: skin(p) })); for (let k = 1; k + 1 < q.length; k++) T.push(o, o + k, o + k + 1); };
    push([rings[0][i], rings[0][j], rings[1][j], rings[1][i]], [-root, -root, 0.06, 0.06]); push([rings[1][i], rings[1][j], tip], [0.08, 0.08, 0.26]);
  }
  pushMesh(S, name, v, T, 0.3);
}

/** Cuts what was added since `mk` into flat facets: each keeps the shade painted on it (its creases, its sheen) and takes the light as a whole. */
function chisel(S, mk, R) {
  const M = S.M; const [v0, i0] = mk; const tris = M.idx.slice(i0); const old = {}; for (const [k, w] of [['pos', 3], ['nrm', 3], ['mat', 1], ['s', 1], ['glow', 1], ['ao', 1], ['skin', 1]]) { old[k] = M[k].slice(v0 * w); M[k].length = v0 * w; } M.idx.length = i0;
  const v = []; const T = [];
  for (let t = 0; t < tris.length; t += 3) { const q = [0, 1, 2].map((j) => tris[t + j] - v0); const P = q.map((i) => old.pos.slice(i * 3, i * 3 + 3)); const c = cross(sub(P[1], P[0]), sub(P[2], P[0])); if (Math.hypot(...c) < 1e-6) continue; const n = unit(c); const own = q.reduce((a, i) => a + old.s[i], 0) / 3; const s = own + 0.3 * dot(n, LIGHT) + (R() - 0.5) * 0.09; for (const [j, i] of q.entries()) { T.push(v.length); v.push({ p: P[j], n, m: 'ice', s, ao: 0.4, skin: old.skin[i] }); } }
  M.parts.pop(); pushMesh(S, 'fist ice', v, T, 0.4);
}

// ---- the trunk ------------------------------------------------------------------------------------------------------------

function torso({ S }) {
  const f = field([-8, -6, 13.6], [8, 6, 31.6], 0.18);
  f.add(ell([6.3, 4.4, 4.9], [0, 0.4, 25.4])); f.add(both(ell([3.0, 1.7, 3.0], [2.8, 3.1, 26.0])), 0.5);
  // one breastplate, broad and angular: two planes that meet in a shallow keel, bevelled to the neck, cut off flat below
  f.add({ lo: [-6.6, -5.8, 22.4], hi: [6.6, 0.6, 30], d: (x, y, z) => { const ax = Math.abs(x); return Math.max(0.3 * ax - 0.95 * y - 4.75, 0.2 * ax - 0.72 * y + 0.62 * (z - 26) - 3.95, 0.12 * ax - 0.9 * y - 0.4 * (z - 25) - 4.8, 0.96 * ax - 0.16 * (z - 23) - 5.35, 0.7 * ax + 0.7 * (z - 28.4) - 3.6, 22.7 - z, y - 0.4) * 0.9; } }, 0.08);
  f.add(cone([0, 0.3, 22.4], [0, 0.3, 19.2], 4.1, 3.9), 0.5);
  f.warp([-8, -6, 17.6], [8, 6, 22.4], (x, y, z) => { const q = (z - 18) / 1.45; const r = q - Math.floor(q); return z < 22.2 ? 0.52 * ss(1, 0.1, r) - 0.26 : 0; });       // lames round the waist
  f.add(cone([0, 0.3, 17.9], [0, 0.3, 16.9], 4.6, 4.7), 0.06); f.add(ell([4.6, 3.8, 3.0], [0, 0.4, 15.8]), 0.4);
  f.add(cone([0, 0.3, 28.6], [0, 0.2, 31.0], 3.7, 3.3), 0.4); f.sub(cone([0, 0.2, 30.4], [0, 0.2, 33], 2.7, 3.2), 0.1);                                           // the gorget
  S.surface('cuirass', f, { tris: 2500, crease: 0.7, ao: 0.4, colour: 1.0, error: 0.03, skin: trunkW, paint: steel() });
  const T = (name, l, w = 0.3, d = -1, o = {}) => trim(S, name, drape(f, l, d), w, trunkW, { up: [0, d, 0.2], thick: w * 0.8, ...o });
  T('seam', [[0, 28.4], [0, 26.6], [0, 24.6], [0, 23.0]], 0.34); T('collar plate', [[-3.6, 29.6], [-2.0, 28.7], [0, 28.2], [2.0, 28.7], [3.6, 29.6]], 0.62); T('breast edge', [[-5.1, 23.3], [-3.4, 23.1], [-1.6, 23.0], [0, 22.9], [1.6, 23.0], [3.4, 23.1], [5.1, 23.3]], 0.34);
  T('yoke', [[-6.0, 28.2], [-3.2, 28.9], [0, 29.2], [3.2, 28.9], [6.0, 28.2]], 0.95, 1); T('back strap', [[0.1, 29.2], [-0.1, 26.6], [0.15, 23.8], [0, 21], [0.1, 18.4]], 0.72, 1); T('back edge', [[-5.7, 23.2], [-3.2, 22.6], [0, 22.8], [3.2, 22.6], [5.7, 23.2]], 0.3, 1);
  for (const z of [28, 26.2, 24.4, 22.4, 20.6]) { const p = drape(f, [[0.05, z]], 1)[0]; stud(S, `strap stud ${z}`, add(p, [0, 0.45, 0]), [0, 1, 0], trunkW, 0.24); }
  for (const x of [-2.4, 0, 2.4]) { const p = drape(f, [[x, 28.6 + 0.12 * Math.abs(x) ** 1.4]])[0]; stud(S, `collar stud ${x}`, add(p, [0, -0.4, 0]), [0, -1, 0.1], trunkW, 0.26); }
  for (const x of [-3.6, -1.9, 1.9, 3.6]) { const p = add(drape(f, [[x, 17.5]])[0], [0, -0.4, 0]); stud(S, `belt stud ${x}`, p, unit([x * 0.12, -1, 0]), trunkW, 0.3); }
  S.sweep('belt', { pts: ringAt([0, 0.3, 17.5], [1, 0, 0], [0, 1, 0], [4.95, 4.75], 17), seg: 26, sides: 6, up: [0, 0, 1], caps: false, width: () => 0.5, thick: 0.85, ao: 0.3, paint: ({ n }) => ({ m: 'steel', s: 0.6 + 0.34 * dot(n, LIGHT) }), skin: trunkW });
  // the fauld in the middle, a tasset over each thigh, one behind: bowed plates with a bronze edge
  const plate = (name, W, H, at, out, skin, tris, point = 0.55) => {
    const w = (t) => W * (t < point ? 0.9 + 0.1 * Math.sin((t / point) * Math.PI * 0.5) : Math.sqrt(Math.max(0, 1 - ((t - point) / (1 - point)) ** 2))); const bow = (x) => -0.34 * (1 - (x / W) ** 2) * W * 0.4;
    const g = field([-W - 0.6, -W * 0.3 - 1, -H - 0.8], [W + 0.6, 1.2, 1], 0.15); g.add({ lo: [-W, -1, -H], hi: [W, 1, 0], d: (x, y, z) => { const t = clamp(-z / H); return Math.max(Math.abs(x) - w(t), z, -z - H, (Math.abs(y - bow(x)) - 0.26)) * 0.8; } });
    const y = mul(unit(out), -1); const z = across([0, 0, 1], y); const P = placeAt(at, [cross(y, z), y, z]);
    S.surface(name, g, { tris, place: P, crease: 0.4, ao: 0.4, colour: 0.9, error: 0.025, whole: true, skin, paint: (p, n, i) => { const q = steel(0.04, P.n)(p, n, i); return { ...q, s: q.s + (Math.abs(p[0]) < 0.16 && n[1] < 0 ? 0.14 : 0) }; } });
    trim(S, `${name} edge`, Array.from({ length: 13 }, (_, i) => { const a = mix(0, 1, i / 12); const t = Math.min(1, 2 * Math.min(a, 1 - a)) ** 0.8; const x = (a < 0.5 ? -1 : 1) * w(t * 0.999); return P.p([x, bow(x) - 0.1, -t * H]); }), 0.3, skin, { seg: 22, up: P.n([0, -1, 0]) });
  };
  plate('fauld', 2.3, 6.6, [0, -4.1, 17.4], [0, -1, 0.12], () => [['body', 1]], 220); plate('culet', 2.7, 6.0, [0, 4.6, 17.4], [0, 1, 0.12], () => [['body', 1]], 200);
  for (const s of SIDES) { const m = sideOf(s); plate(`tasset ${s}`, 2.7, 5.0, [3.9 * m, -2.7, 17.4], [0.6 * m, -1, 0.42], () => [['body', 0.45], [`leg${s}`, 0.55]], 200, 0.8); plate(`tasset back ${s}`, 2.7, 4.8, [4.1 * m, 2.9, 17.4], [0.75 * m, 1, 0.42], () => [['body', 0.45], [`leg${s}`, 0.55]], 180, 0.8); }
}

function helm({ S }) {
  const f = field([-5, -6.4, 28.4], [5, 5, 41], 0.14); const skull = (k) => { const g = field(f.lo, f.hi, f.h); g.add(ell([3.75 + k, 4.1 + k, 4.6 + k], [0, 0.1, 35.4])); g.add(cone([0, 0.0, 34.4], [0, -0.2, 30.4], 3.7 + k, 3.35 + k), 0.4); g.add(cone([0, -2.0, 33.6], [0, -2.6, 30.2], 2.2 + k, 1.7 + k), 0.9); return g; };
  f.v.set(skull(0).v); const inn = ell([3.1, 3.4, 3.9], [0, 0.2, 35.0]);
  // the T: two slits slanting down to the nose, and the slot under them
  const slit = (m) => { const a = m * 15 * DEG; return rbox([1.62, 2.4, 0.92], [m * 1.5, -4.2, 34.5], 0.25, [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]]); };
  const cut = [slit(1), slit(-1), { lo: [-2, -7, 28.4], hi: [2, -1.6, 34.6], d: (x, y, z) => Math.max(Math.abs(x) - mix(1.05, 0.62, ss(30, 33.6, z)), y + 1.8, z - 34.2) }]; for (const q of cut) f.sub(q, 0.08); f.sub(inn, 0.05); f.sub({ lo: [-5, -6, 28], hi: [5, 5, 31], d: (x, y, z) => z - 30.0 }, 0.1);
  const outside = (p) => Math.hypot(p[0] / 3.2, (p[1] - 0.2) / 3.5, (p[2] - 35) / 4.0) > 1;
  S.surface('helm', f, { tris: 2100, crease: 0.45, ao: 0.35, colour: 1.0, error: 0.018, whole: true, skin: headW, keep: outside, paint: steel(0.05) });
  const v = field([-3.8, -4, 29.6], [3.8, 4.2, 39.6], 0.35); v.add(ell([3.15, 3.45, 3.95], [0, 0.2, 35.0])); v.add(cone([0, 0, 33], [0, -0.3, 30.2], 2.9, 2.6), 0.4); S.surface('helm dark', v, { tris: 180, ao: 0, whole: true, skin: headW, paint: () => ({ m: 'dark', s: 0.15 }) });
  for (const m of [1, -1]) { const a = m * 17 * DEG; const e = field([-1.7, -0.8, -0.9], [1.7, 0.8, 0.9], 0.08); e.add(ell([1.4, 0.45, 0.66], [0, 0, 0])); e.sub({ lo: [-2, -1, -1], hi: [2, 1, 1], d: (x, y, z) => 0.3 - z }, 0.06); S.surface(`eye ${m}`, e, { tris: 150, ao: 0, occludes: false, place: placeAt([m * 1.45, -3.5, 34.45], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]]), skin: () => [['eyes', 1]], paint: (p) => ({ m: 'eye', s: 1 - 0.6 * Math.hypot(p[0] / 1.35, p[2] / 0.62), glow: 0.3 }) }); }
  // bronze: the crest from the brow over the crown to the nape, the brow, the edge of the slot, the rim at the neck
  const g = skull(0); const on = (x, z, d = -1) => snap(g, [x, d * 4.4, z], 0.05);
  trim(S, 'crest', [on(0, 35.4), on(0, 36.8), on(0, 38.4), snap(g, [0, -1.0, 40.4], 0.05), snap(g, [0, 1.2, 40.2], 0.05), on(0, 38, 1), on(0, 35.6, 1), on(0, 33, 1), on(0, 30.6, 1)], 0.62, headW, { seg: 26, thick: 0.5, up: (t) => unit([0, -Math.cos(t * Math.PI), Math.sin(t * Math.PI) + 0.05]), tone: 0.02 });
  for (const m of [1, -1]) {
    trim(S, `brow ${m}`, [on(0, 34.9), on(m * 1.4, 35.5), on(m * 2.7, 35.95), snap(g, [m * 3.6, -1.2, 36.0], 0.05)], 0.42, headW, { seg: 10, thick: 0.4 });
    trim(S, `slot ${m}`, [snap(g, [m * 3.3, -1.7, 34.4], 0.04), on(m * 2.5, 33.9), on(m * 1.35, 33.45), on(m * 1.05, 32.4), on(m * 1.3, 31.2), on(m * 1.45, 30.3)], 0.32, headW, { seg: 14, thick: 0.34 });
  }
  trim(S, 'neck rim', ringAt([0, -0.35, 30.25], [1, 0, 0], [0, 1, 0], [3.45, 3.75], 17, -58, 238), 0.34, headW, { seg: 26, up: [0, 0, 1] });
}

function shoulders({ S, R }) {
  for (const s of SIDES) {
    const m = sideOf(s); const at = add(J.shoulder[s], [m * 2.0, 0, 0.6]); const D = unit([m * 0.5, -0.05, 0.86]); const X = across([0, -1, 0], D); const Y = mul(cross(D, X), m); const P = placeAt(at, [Y, mul(X, -1), D]); const sk = () => [['chest', 0.35], [`arm${s}`, 0.65]];
    // the dome, dusted with frost on top, and two lames under it
    const f = field([-6, -6, -4.4], [6, 6, 5], 0.2); f.add(ell([4.9, 4.7, 3.9], [0, 0, 0])); f.sub(rbox([8, 8, 3], [0, 0, -4.6], 0.05), 0.12); f.warp(f.lo, f.hi, (x, y, z) => (z > 0.8 ? 0.12 * Math.sin(x * 3.1 + Math.sin(y * 2.3)) * Math.sin(y * 3.4 + 1) * ss(0.8, 2, z) : 0));
    S.surface(`pauldron ${s}`, f, { tris: 620, place: P, crease: 0.5, ao: 0.4, colour: 1.0, whole: true, skin: sk, paint: (p, n, i) => { const q = steel(0.02, P.n)(p, n, i); return { ...q, s: q.s + 0.24 * ss(0.4, 2.4, p[2] + 0.7 * Math.sin(p[0] * 2.3) * Math.sin(p[1] * 2.7 + 1)) }; } });
    trim(S, `pauldron rim ${s}`, ringAt(P.p([0, 0, -1.5]), P.n([1, 0, 0]), P.n([0, 1, 0]), [4.75, 4.55], 13, -112, 112), 0.5, sk, { seg: 24, up: D, thick: 0.46 });
    const g = field([-6, -6, -2.4], [6, 6, 2.4], 0.22); g.add(ell([4.5, 4.35, 2.3], [0.2, 0, 0])); g.sub(rbox([8, 8, 3], [0, 0, -3.9], 0.05), 0.12); S.surface(`lame ${s}`, g, { tris: 260, place: placeAt(P.p([0.3, 0, -2.3]), [Y, mul(X, -1), D]), ao: 0.5, whole: true, skin: () => [[`arm${s}`, 1]], paint: steel(-0.06, P.n) }); trim(S, `lame rim ${s}`, ringAt(P.p([0.4, 0, -3.3]), P.n([1, 0, 0]), P.n([0, 1, 0]), [4.45, 4.25], 11, -100, 100), 0.32, () => [[`arm${s}`, 1]], { seg: 20, up: D });
    // the collar plate against the neck, a boss where it is strapped to the breast
    trim(S, `guard ${s}`, ringAt(P.p([-2.5, 0, -0.5]), P.n([0, 1, 0]), P.n([-0.12, 0, 1]), [4.05, 3.75], 11, -4, 184), 0.66, sk, { seg: 16, thick: 0.44, up: (t) => P.n([-0.35, Math.cos(t * Math.PI), Math.sin(t * Math.PI)]) }); stud(S, `boss ${s}`, P.p([-2.4, -4.55, -1.1]), P.n([-0.1, -1, 0]), sk, 0.72);
    // the ice: a cluster that fans up and out, the tallest in the middle
    for (const [i, [x, y, dx, dy, L, W]] of [[0.4, -0.4, 0.16, -0.05, 11.2, 1.75], [2.2, 0.8, 0.55, 0.1, 9.4, 1.55], [-1.5, 0.6, -0.12, 0.14, 8.2, 1.4], [3.4, -1.0, 0.95, -0.12, 7.8, 1.35], [1.6, -2.3, 0.4, -0.45, 6.6, 1.3], [-0.6, -2.4, -0.02, -0.4, 6.0, 1.2], [1.2, 2.8, 0.3, 0.55, 7.2, 1.35], [4.2, 0.9, 1.35, 0.15, 5.8, 1.15], [3.0, 2.6, 0.9, 0.6, 5.6, 1.15], [3.4, -2.6, 1.0, -0.7, 4.6, 1.05]].entries()) { const z = 3.9 * Math.sqrt(Math.max(0.05, 1 - (x / 4.9) ** 2 - (y / 4.7) ** 2)) - 0.5; prism(S, `spire ${s}${i}`, { at: P.p([x, y, z]), dir: P.n([dx, dy, 1]), L: L * (0.94 + 0.12 * R()), W, skin: sk }, R); }
  }
}

/** A closed fist: x across the knuckles, y out of them, z the back of the hand. */
function fistField(k) {
  const P = (v) => v.map((x) => x * k); const f = field(P([-3.2, -3.0, -3.4]), P([3.8, 3.4, 2.6]), 0.15 * k);
  f.add(rbox(P([2.15, 1.75, 1.25]), P([0, -0.6, 0]), 1.0 * k));
  for (let i = 0; i < 4; i++) { const x = 1.74 - i * 1.16; const l = [0.96, 1.04, 1, 0.9][i]; const q = [[x, -0.2, 1.0], [x, 1.35 * l, 1.05], [x, 2.15 * l, 0.1], [x, 1.6 * l, -1.15], [x, 0, -1.35]].map(P); for (let j = 0; j < 4; j++) f.add(cone(q[j], q[j + 1], [0.62, 0.7, 0.68, 0.64][j] * k, [0.7, 0.68, 0.64, 0.6][j] * k), 0.05 * k); }
  f.add([cone(P([2.2, -1.2, -0.4]), P([2.6, 0.5, -1.4]), 0.85 * k, 0.78 * k), cone(P([2.6, 0.5, -1.4]), P([1.0, 1.0, -2.25]), 0.76 * k, 0.62 * k)], 0.1 * k);
  return f;
}
function arms({ S, R }) {
  const k = 1.78; const fist = fistField(k);
  for (const s of SIDES) {
    const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const u = unit(sub(e, a)); const y = foreDir(s); const W = skinBy([[`arm${s}`, cone(a, e, 2, 1.9)], [`fore${s}`, cone(e, w, 1.9, 2)]], 1.0);
    // the sleeve: banded plate down to the elbow, a cop of steel over it with a bronze strap
    const f = field([0, 1, 2].map((q) => Math.min(a[q], e[q], w[q]) - 3.4), [0, 1, 2].map((q) => Math.max(a[q], e[q], w[q]) + 3.4), 0.2); f.add(cone(a, e, 2.3, 2.1)); f.add(cone(e, w, 2.2, 2.4), 0.2);
    f.warp(f.lo, f.hi, (x, yy, z, d) => { if (Math.abs(d) > 0.8) return 0; const t = dot(sub([x, yy, z], a), u); const q = t / 1.7; const r = q - Math.floor(q); return t < 6.6 ? 0.34 * ss(1, 0.1, r) - 0.18 : 0; });
    S.surface(`sleeve ${s}`, f, { tris: 700, crease: 0.6, ao: 0.45, colour: 1.0, skin: W, paint: steel(-0.03) });
    const o = unit(sub(u, y)); const c = field([-3, -3, -3], [3, 3, 3], 0.2); c.add(ell([2.35, 2.35, 2.1], [0, 0, 0])); const ax = [across(u, o), cross(o, across(u, o)), o]; S.surface(`couter ${s}`, c, { tris: 220, place: placeAt(add(e, mul(o, 0.8)), ax), ao: 0.35, skin: () => [[`fore${s}`, 1]], paint: steel(0.06, placeAt([0, 0, 0], ax).n) });
    trim(S, `couter strap ${s}`, ringAt(add(e, mul(o, 0.6)), ax[0], ax[1], 2.45, 13), 0.34, () => [[`fore${s}`, 1]], { seg: 18, up: o });
    // the fist of ice, cut into facets
    const [X, Y, Z] = FIST[s]; const flip = s === 'L' ? 1 : -1; const P = placeAt(add(w, mul(Y, 3.2)), [mul(X, flip), Y, Z]); const hand = () => [[`hand${s}`, 1]];
    let mk = mark(S); S.surface(`fist ${s}`, fist, { tris: 1500, error: 0.025, colour: 1.0, crease: 1.0, ao: 0.4, place: P, whole: true, skin: hand, paint: (p, n, { cav, ridge }) => ({ m: 'ice', s: 0.6 - 0.75 * cav + 0.4 * (ridge - 0.3) + 0.1 * ss(0.3, 0.1, Math.abs(((p[0] * 0.8 + p[1] * 0.5 + 30) % 3.1) - 0.9)) }) }); chisel(S, mk, R);
    // the gauntlet: a bell of ice round the wrist, breaking into splinters towards the elbow
    const g = field([-5, -5.4, -5], [5, 3, 5], 0.24); g.add(cone([0, 1.4, 0], [0, -2.2, 0], 3.3, 3.9)); mk = mark(S); S.surface(`gauntlet ${s}`, g, { tris: 320, error: 0.06, place: placeAt(w, [mul(X, flip), Y, Z]), ao: 0.4, whole: true, skin: (p) => { const h = ss(-2.4, 0.6, dot(sub(p, w), Y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, paint: () => ({ m: 'ice', s: 0.5 }) }); chisel(S, mk, R);
    const back = unit(add(mul(Y, -0.5), mul(y, -0.5)));
    for (let i = 0; i < 13; i++) { const g2 = (i / 13) * Math.PI * 2 + 0.3 * (R() - 0.5); const r = add(mul(X, Math.cos(g2)), mul(Z, Math.sin(g2))); prism(S, `splinter ${s}${i}`, { at: add(add(w, mul(Y, -0.2)), mul(r, 3.1)), dir: add(mul(back, 1), mul(r, 0.3 + 0.16 * (i % 2))), out: r, L: (i % 2 ? 5.0 : 6.4) * (0.88 + 0.24 * R()), W: 1.25, n: 5, flat: 0.6, neck: 0.35, foot: 0.9, root: 0.16, tone: 0.02, skin: () => [[`fore${s}`, 0.5], [`hand${s}`, 0.5]] }, R); }
    // cold smoking off it
    for (const [i, [a0, a1, r0, y0, y1]] of [[20, 100, 5.4, 0.2, -2.0], [205, 275, 5.6, -1.6, 0.6], [130, 195, 5.7, -3.0, -4.6], [300, 365, 5.3, -2.6, -5.0]].entries()) S.sweep(`mist ${s}${i}`, { pts: Array.from({ length: 7 }, (_, q) => { const t = q / 6; const g2 = mix(a0, a1, t) * DEG; return add(add(w, mul(Y, mix(y0, y1, t) + 0.6 * Math.sin(t * 7))), add(mul(X, Math.cos(g2) * (r0 + 1.1 * t * t)), mul(Z, Math.sin(g2) * (r0 + 1.1 * t * t)))); }), seg: 8, sides: 4, up: Y, caps: false, width: (t) => 0.42 * Math.sin(Math.PI * t) ** 0.8 + 0.01, thick: (t) => 0.16 * Math.sin(Math.PI * t) + 0.01, ao: 0, occludes: false, paint: ({ t }) => ({ m: 'frost', s: 0.1 + 0.4 * t, glow: 0.05 }), skin: () => [[`mist${s}`, 1]] });
  }
}

function legs({ S, R }) {
  for (const s of SIDES) {
    const m = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const sn = unit(sub(a, k)); const lw = (j) => () => [[j, 1]]; const lo = [Math.min(0, m * 11), -5.6, 1.4]; const hi = [Math.max(0, m * 11), 5, 19];
    // a dark hose in the knee, then closed plates on each bone
    S.sweep(`hose ${s}`, { pts: [h, lerp3(h, k, 0.5), k, lerp3(k, a, 0.5), a], seg: 12, sides: 8, up: [0, -1, 0], width: (t) => spline1([2.1, 2.0, 1.75, 1.6, 1.4], t), ao: 0.3, whole: true, paint: () => ({ m: 'steel', s: 0.12 }), skin: skinBy([['body', ell([3, 3, 2], [0, 0.3, 17])], [`leg${s}`, cone(h, k, 1.8, 1.7)], [`shin${s}`, cone(k, a, 1.7, 1.4)]], 1.2) });
    const f = field(lo, hi, 0.2); f.add(cone(lerp3(h, k, 0.05), lerp3(h, k, 0.84), 2.75, 2.25)); f.add(cone(add(lerp3(h, k, 0.25), [m * 0.2, -1.5, 0]), add(lerp3(h, k, 0.8), [m * 0.2, -1.3, 0]), 1.3, 1.0), 0.6); S.surface(`cuisse ${s}`, f, { tris: 420, crease: 0.6, ao: 0.4, colour: 0.9, whole: true, skin: lw(`leg${s}`), paint: steel(0.0) });
    const g = field(lo, hi, 0.2); g.add(cone(lerp3(k, a, 0.2), lerp3(k, a, 0.68), 2.6, 1.95)); g.add(cone(lerp3(k, a, 0.68), lerp3(k, a, 0.94), 1.95, 2.35), 0.3); g.add(cone(add(lerp3(k, a, 0.16), [m * 0.2, -2.3, 0]), add(lerp3(k, a, 0.86), [m * 0.2, -1.9, 0]), 0.62, 0.42), 0.35); g.sub(both(cone(add(lerp3(k, a, 0.2), [2.2, -1.7, 0]), add(lerp3(k, a, 0.9), [1.8, -1.5, 0]), 0.2, 0.2)), 0.25); g.add(ell([1.7, 1.6, 2.2], add(lerp3(k, a, 0.38), [0, 1.3, 0])), 0.8); S.surface(`greave ${s}`, g, { tris: 480, crease: 0.6, ao: 0.4, colour: 0.9, whole: true, skin: lw(`shin${s}`), paint: steel(0.02) });
    const X = across([1, 0, 0], sn); const Yv = cross(sn, X); trim(S, `garter ${s}`, ringAt(lerp3(k, a, 0.2), X, Yv, 2.65, 13), 0.46, lw(`shin${s}`), { seg: 20, up: sn }); trim(S, `ankle band ${s}`, ringAt(lerp3(k, a, 0.95), X, Yv, 2.55, 13).map((p, i) => add(p, [0, 0, 0.5 * Math.abs(Math.sin((i / 12) * Math.PI * 2))])), 0.42, lw(`shin${s}`), { seg: 20, up: sn });
    // the knee: a cop, a bronze dish, and ice growing out of it
    const kn = unit([m * 0.22, -1, 0.05]); const kc = add(k, mul(kn, 1.0)); const K = placeAt(kc, [across([1, 0, 0], kn), mul(kn, -1), across([0, 0, 1], kn)]); const both2 = () => [[`leg${s}`, 0.35], [`shin${s}`, 0.65]]; const c = field([-3.4, -2.6, -3.4], [3.4, 2.6, 3.4], 0.2); c.add(ell([2.6, 2.0, 2.7], [0, 0, 0])); S.surface(`cop ${s}`, c, { tris: 240, place: K, ao: 0.4, whole: true, skin: both2, paint: steel(0.02, K.n) });
    trim(S, `cop rim ${s}`, [[-2.6, -0.4, 1.2], [-2.2, -1.2, -1.0], [-1.0, -1.7, -2.3], [0, -1.8, -2.7], [1.0, -1.7, -2.3], [2.2, -1.2, -1.0], [2.6, -0.4, 1.2]].map(K.p), 0.42, both2, { seg: 14, up: kn });
    for (const [i, [x, z, dx, dz, L, W]] of [[0, -0.8, 0.05, 1, 6.0, 1.35], [-1.2, -0.7, -0.5, 1, 4.6, 1.15], [1.2, -0.7, 0.55, 1, 4.8, 1.15], [-1.8, -0.4, -1.1, 0.8, 3.4, 0.95], [1.8, -0.4, 1.15, 0.8, 3.4, 0.95], [0.4, -1.4, 0.2, 0.35, 3.0, 1.0], [-0.6, -1.3, -0.3, 0.4, 2.8, 0.95]].entries()) prism(S, `knee ice ${s}${i}`, { at: K.p([x, -1.5, z]), dir: K.n([dx, -0.38 - (i > 4 ? 0.5 : 0), dz]), out: kn, L, W, n: 6, skin: both2 }, R);
    // the sabaton: a pointed shoe in three lames
    const b = field([-4, -7.4, -0.4], [4, 4, 5], 0.18); b.add(cone([0, 0.1, 3.8], [0, 0, 2.0], 2.0, 2.5)); b.add(ell([2.6, 3.2, 2.2], [0, -1.0, 1.5]), 0.4); b.add(ell([2.35, 3.4, 1.7], [0, -3.0, 1.0]), 0.5); b.add(cone([0, -3, 2.2], [0, -5.8, 0.9], 0.9, 0.6), 0.6); b.warp(b.lo, b.hi, (x, yy, z) => { const q = (-yy + 0.4 * z) / 1.8; const r = q - Math.floor(q); return yy < -0.6 && z > 0.5 ? 0.24 * ss(1, 0.15, r) - 0.1 : 0; }); b.sub(rbox([9, 9, 3], [0, 0, -3], 0.05), 0.15);
    const t = m * 20 * DEG; const Q = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); S.surface(`sabaton ${s}`, b, { tris: 560, place: Q, crease: 0.5, ao: 0.4, colour: 0.9, whole: true, skin: lw(`foot${s}`), paint: steel(0.0, Q.n) });
  }
}

/** Splinters of ice in the air, in two swarms. */
function motes({ S }) {
  for (const [x, y, z, k] of [[-19.4, 1, 33.6, 1.9], [-20.8, 0, 29.4, 1.1], [-17.6, 1, 13.4, 1.6], [-14.2, 0, 16.0, 1.0], [-19.4, 1, 9.6, 1.0], [18.6, 1, 31.0, 2.3], [20.4, 0, 26.4, 1.3], [16.6, 0, 12.2, 1.7], [19.4, 1, 14.6, 1.0], [14.4, 0, 8.6, 1.0]]) {
    const d = unit([(x > 0 ? 1 : -1) * (z > 20 ? 0.3 : -0.3), 0, 1]); const b = [d[2], 0, -d[0]]; const c = [x, y, z]; const sk = [[x < 0 ? 'motes1' : 'motes2', 1]]; const v = []; const T = [];
    const tip = [add(c, mul(d, 1.4 * k)), add(c, mul(d, -1.2 * k))]; const ring = [add(c, mul(b, 0.55 * k)), add(c, [0, -0.42 * k, 0]), add(c, mul(b, -0.55 * k)), add(c, [0, 0.38 * k, 0])];
    for (const t of tip) for (let i = 0; i < 4; i++) { const q = [t, ring[i], ring[(i + 1) % 4]]; let n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (dot(n, sub(lerp3(q[1], q[2], 0.5), c)) < 0) n = mul(n, -1); q.forEach((p) => { T.push(v.length); v.push({ p, n, m: 'ice', s: 0.56 + 0.36 * dot(n, LIGHT), glow: 0.08, ao: 0, skin: sk }); }); }
    pushMesh(S, 'mote', v, T, 0);
  }
}

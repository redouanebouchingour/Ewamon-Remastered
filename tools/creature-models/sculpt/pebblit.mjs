// Pebblit (Rock, the first of the crystal golems): a living boulder the size of a football. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: one round ball of cobbles, violet in the seams and dusty pink where the light falls, here and there a pale one of quartz; a
// smooth white face let into its front under a hood of stones, its upper edge two arches with a little peak between them; big dark eyes and
// a wide, sweet smile; two clusters of quartz on top, like ears; a knuckly fist of pebbles held out on its right, a hand that ends in crystal
// fingers on its left; two feet that are heaps of pale pebbles with quartz toes. The back is all cobbles, great ones and small ones.
// The stance is the game's: facing -Y, feet apart, both arms free.
//
// The cobbles are a power diagram: seeds with a weight each (`cobbles`), used to dome the skin and to paint it. The face swaps its parts.
import {
  DEG, across, add, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, rng, sculpture, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, pushMesh, sideOf, skinBy } from './lib/kit.mjs';

const RAMPS = {
  cobble: [[0, '#1e0a34'], [0.2, '#40205e'], [0.4, '#74487e'], [0.58, '#aa7698'], [0.74, '#dca2ae'], [0.88, '#f8cac6'], [1, '#fff0e6']],
  quartz: [[0, '#5c3468'], [0.25, '#a47496'], [0.5, '#e2acb2'], [0.72, '#ffccc2'], [0.88, '#ffe6d6'], [1, '#fff6ec']],
  face: [[0, '#75507e'], [0.35, '#b890b2'], [0.65, '#f2ccd0'], [0.88, '#ffeae0'], [1, '#fff8f0']],
  ink: [[0, '#160828'], [0.6, '#3a2058'], [1, '#7a5c96']],
  eye: [[0, '#12061f'], [0.4, '#2c1448'], [0.7, '#6c4a9c'], [1, '#c0a4e4']],
  white: [[0, '#8a80b8'], [0.5, '#d6d0ee'], [1, '#ffffff']],
  mouth: [[0, '#3a1034'], [0.5, '#8a2c58'], [1, '#f090a4']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.4, R: 0.4 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0, 9.4], head: [0, 0, 14.4],
  hip: legAt([5.4, 0.2, 8.8], 0), knee: legAt([7.4, -1.0, 5.8], 0.6), ankle: legAt([7.8, 0.4, 2.8], 1),
  shoulder: { L: [12.0, -1.2, 17.0], R: [-12.0, -1.2, 17.0] }, elbow: { L: [15.6, -2.2, 14.2], R: [-15.2, -3.2, 15.8] }, wrist: { L: [16.7, -4.6, 11.4], R: [-16.8, -6.2, 16.8] },
  ear: { L: [6.6, 0.2, 29.2], R: [-6.6, 0.2, 29.2] },
};
export const HC = [0, 0, 19.4]; const HR = [13.0, 12.6, 12.5];
/** The boulder's front at (x, z), pushed out by `k`. */
const faceAt = (x, z, k = 0) => { const q = Math.max(0.05, 1 - (x / HR[0]) ** 2 - ((z - HC[2]) / HR[2]) ** 2); const y = HC[1] - HR[1] * Math.sqrt(q); const n = unit([x / HR[0] ** 2, (y - HC[1]) / HR[1] ** 2, (z - HC[2]) / HR[2] ** 2]); return { p: add([x, y, z], mul(n, k)), n }; };
const EYE = [4.15, 21.6]; const ER = [2.35, 2.75];
/** The eyes' frames: x across, y into the head, z up along the boulder. */
export const EYES = Object.fromEntries(SIDES.map((s) => { const f = faceAt(sideOf(s) * EYE[0], EYE[1], 0.2); const y = mul(unit([f.n[0] * 0.8, f.n[1], f.n[2] * 0.8]), -1); const z = across([0, 0, 1], y); return [s, { at: f.p, axes: [cross(y, z), y, z] }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at }; J.mouth = faceAt(0, 15.8, 0.3).p;
const foreDir = (s) => unit(sub(J.wrist[s], J.elbow[s]));

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(311);
  boulder(S, R); face(S); ears(S, R); arms(S, R); legs(S, R);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

/** How far outside the face a point of the front is (x, z): an oval whose top is two arches with a peak between them. */
const edge = (x, z) => { const a = Math.abs(x); const oval = (Math.hypot(x / 9.0, (z - 19.3) / 7.1) - 1) * 6.6; const top = 26.1 - 2.5 * ss(3.6, 0, a) - 0.14 * Math.max(0, a - 4.4) ** 2; return Math.max(oval, (z - top) * 0.85); };

/**
 * Cobbles from seeds [x, y, z, weight, tone, pale]: at(p) finds the stone a point lies on, `gap` its distance to the seam with the next, and
 * `up`, where on the stone it is: the seed's own middle is 1.
 */
function cobbles(seeds) {
  return (p) => {
    let a = null; let da = 1e9; let db = 1e9;
    for (const s of seeds) { const d = Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]) - s[3]; if (d < da) { db = da; da = d; a = s; } else if (d < db) db = d; }
    return { gap: (db - da) * 0.5, s: a };
  };
}
/** How high a cobble stands at that distance from its seam: steep at the edge, flat on top. */
const dome = (gap, h, r) => h * (1 - Math.exp(-gap / r)) - h * 0.55;
const LIGHT = unit([-0.45, -0.5, 0.75]);
/** A stone's colour: violet seam, a broad lit crown on the side the light comes from. */
const stone = (q, p, n, { cav }, tone = 0) => { const v = unit(sub(p, q.s)); const lit = ss(-0.5, 0.9, dot(v, LIGHT)); const e = ss(0.05, 0.75, q.gap); return q.s[5] ? { m: 'quartz', s: 0.2 + 0.36 * e + 0.32 * lit * e + 0.1 * n[2] - 0.3 * cav } : { m: 'cobble', s: 0.12 + tone + q.s[4] + 0.3 * e + 0.36 * lit * e + 0.12 * n[2] - 0.4 * cav }; };

function boulder(S, R) {
  // great cobbles and small ones: seeds spread over the ball, pushed apart, each with its own weight
  let P = Array.from({ length: 92 }, (_, i) => { const z = 1 - (2 * (i + 0.5)) / 92; const a = i * 2.39996; const r = Math.sqrt(1 - z * z); return { u: unit([Math.cos(a) * r + (R() - 0.5) * 0.3, Math.sin(a) * r + (R() - 0.5) * 0.3, z + (R() - 0.5) * 0.3]), w: R() > 0.62 ? 1.1 + 0.9 * R() : 0.4 * R() }; });
  for (let k = 0; k < 14; k++) P = P.map((q) => { let u = q.u; for (const o of P) { if (o === q) continue; const d = sub(u, o.u); const l = Math.hypot(...d); const want = 0.33 + 0.075 * (q.w + o.w); if (l < want) u = unit(add(u, mul(d, (0.4 * (want - l)) / (l + 1e-6)))); } return { ...q, u }; });
  const seeds = P.map(({ u, w }) => [HC[0] + u[0] * HR[0], HC[1] + u[1] * HR[1], HC[2] + u[2] * HR[2], w, (R() - 0.5) * 0.14, w < 0.4 && R() > 0.52]);
  const on = cobbles(seeds);
  const f = field([-15, -15, 5], [15, 14.8, 34], 0.27); f.add(ell(HR, HC));
  const face0 = (x, y, z) => (y < 0 ? edge(x, z) : 9);
  // the hood of stones round the face stands proud of it
  f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 2.4) return 0; const e = face0(x, y, z); const q = on([x, y, z]); const k = ss(-0.6, 0.5, e); return k * (dome(q.gap, 1.25, 0.6) + 0.75 * ss(3.8, 0.8, e)) - 0.5 * (1 - k); });
  S.surface('boulder', f, {
    tris: 5200, crease: 0.9, ao: 0.4, colour: 1.6, error: 0.03, whole: true, skin: () => [['head', 1]],
    paint: (p, n, i) => { const e = face0(...p); const c = stone(on(p), p, n, i); return e < 0.75 ? { m: 'cobble', s: 0.1 + 0.18 * ss(0.2, 0.75, e) } : { ...c, s: c.s - 0.16 * ss(2.2, 0.8, e) }; },
  });
}

function face(S) {
  const look = !!process.env.LOOK;   // a still look shows the open eyes and the smile only
  const skin = () => [['head', 1]];
  const f = field([-10.2, -14.4, 11], [10.2, -5, 27.6], 0.17); f.add(ell(HR.map((v) => v + 0.15), HC)); f.and({ d: (x, y, z) => edge(x, z) - 0.35, lo: f.lo, hi: f.hi }, 0.5);
  for (const s of SIDES) f.add(ell([2.5, 0.75, 2.85], add(EYES[s].at, mul(EYES[s].axes[1], 0.25)), EYES[s].axes), 0.7);                 // the ball of the eye under its lid
  f.add(ell([1.05, 0.7, 0.7], faceAt(0, 18.5, 0).p), 0.7);                                                                          // hardly a nose
  for (const m of [1, -1]) f.add(ell([1.9, 0.8, 1.4], faceAt(m * 6.2, 17.3, -0.15).p), 1.0);                                          // cheeks
  S.surface('face', f, {
    tris: 1900, crease: 0.9, ao: 0.25, colour: 1.4, error: 0.02, whole: true, skin,
    paint: (p, n, { cav }) => { const e = edge(p[0], p[2]); const blush = Math.hypot((Math.abs(p[0]) - 6.3) / 1.7, (p[2] - 17.4) / 1.1); return { m: 'face', s: 0.92 - 0.6 * cav - 0.34 * ss(-1.3, 0.2, e) - 0.14 * ss(1, 0.3, blush) - 0.12 * ss(0, -0.9, n[2]) }; },
  });
  // three facets of quartz where the brows would meet, as in the sprite
  const line = (name, joint, pts, w, m = 'ink', s = 0.25) => S.sweep(name, { pts, seg: 14, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s }), skin: () => [[joint, 1]] });
  for (const s of SIDES) {
    const m = sideOf(s); const E = EYES[s]; const place = placeAt(E.at, E.axes);
    const e = field([-2.8, -1.3, -3.2], [2.8, 1.3, 3.2], 0.11); e.add(ell([ER[0], 0.72, ER[1]], [0, -0.05, 0]));
    S.surface(`eye ${s}`, e, {
      tris: 700, place, ao: 0, occludes: false, colour: 1.6, error: 0.02, skin: () => [[`eye${s}`, 1]],
      paint: (p) => {
        const r = Math.hypot(p[0] / ER[0], p[2] / ER[1]); const lid = Math.hypot(p[0] / 2.2, (p[2] + 0.42) / 2.6);
        if (r > 0.94 || (lid > 0.92 && p[2] > 0)) return { m: 'ink', s: 0.12 };
        const ix = p[0] + m * 0.2; const iz = p[2] + 0.1; const i = Math.hypot(ix / 1.62, iz / 2.08);
        if (Math.hypot((ix + 0.55) / 0.55, (iz - 0.8) / 0.68) < 1) return { m: 'white', s: 1, glow: 0.3 };
        if (Math.hypot((ix - 0.72) / 0.28, (iz + 0.85) / 0.34) < 1) return { m: 'white', s: 1, glow: 0.2 };
        if (i < 1) return { m: 'eye', s: i > 0.88 ? 0.1 : Math.hypot(ix / 0.85, (iz + 0.05) / 1.1) < 1 ? 0.04 : mix(0.34, 0.9, ss(0.5, -1.7, iz)), glow: 0.1 * ss(0, -1.4, iz) };
        return { m: 'white', s: 0.98 - 0.5 * ss(0.7, 2.0, p[2]) };
      },
    });
    // a short stroke over each eye: it looks pleased, a little hopeful
    S.sweep(`brow ${s}`, { pts: [[2.6, 24.6], [3.9, 25.2], [5.3, 25.0]].map(([x, z]) => faceAt(m * x, z, 0.32).p), seg: 6, sides: 5, up: [0, -1, 0.3], width: (t) => 0.34 * Math.sin(Math.PI * (0.12 + 0.76 * t)), thick: 0.2, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.55 }), skin: () => [[`brow${s}`, 1]] });
    if (look) continue;
    const at = (x, z) => add(place.p([x, 0, z]), mul(E.axes[1], -0.52 + 0.075 * x * x + 0.03 * z * z));
    line(`shut ${s}`, `shut${s}`, [[-2.1, 0.1], [-1.1, -0.85], [0, -1.15], [1.1, -0.85], [2.1, 0.1]].map(([x, z]) => at(x, z)), 0.34);
    line(`happy ${s}`, `happy${s}`, [[-2.0, -0.9], [-1.1, 0.45], [0, 1.0], [1.1, 0.45], [2.0, -0.9]].map(([x, z]) => at(x, z)), 0.38);
  }
  line('smile', 'smile', [[-4.4, 16.7], [-3.4, 15.4], [-1.8, 14.6], [0, 14.35], [1.8, 14.6], [3.4, 15.4], [4.4, 16.7]].map(([x, z]) => faceAt(x, z, 0.24).p), 0.27);
  if (look) return;
  const M = faceAt(0, 15.0, 0.1); const y = mul(M.n, -1); const z = across([0, 0, 1], y); const place = placeAt(M.p, [cross(y, z), y, z]);
  const o = field([-3.4, -1.3, -2.8], [3.4, 1.3, 2], 0.13); o.add(ell([2.7, 0.62, 2.2], [0, 0.1, 0.1])); o.sub(rbox([5, 3, 1], [0, 0, 1.75], 0.1), 0.3);
  S.surface('mouth', o, { tris: 460, place, ao: 0, occludes: false, colour: 2.4, skin: () => [['mouth', 1]], paint: (p) => (Math.hypot(p[0] / 2.4, (p[2] - 0.1) / 1.95) > 1 || p[2] > 0.5 ? { m: 'ink', s: 0.15 } : Math.hypot(p[0] / 1.6, (p[2] + 1.45) / 0.95) < 1 ? { m: 'mouth', s: 0.92 } : { m: 'mouth', s: 0.28 }) });
}

/**
 * A prism of quartz: `n` flat sides that widen a little to the shoulder at `neck`, then slant to an off-centre point; each side one tone, dark at
 * the root, a bright one now and then.
 */
function prism(S, name, { at, dir, L, W, n = 6, neck = 0.66, out = [0, -1, 0], flat = 0.85, m = 'quartz', tone = 0, skin, glow = 0, root = 0.3, off = 0.25 }, R) {
  const D = unit(dir); const U = across(out, D); const B = cross(D, U); const spin = R() * 0.6;
  const ring = (h, r, slant = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + spin; return add(add(at, mul(D, L * h + slant * Math.cos(a + 1) * W)), add(mul(B, Math.cos(a) * r), mul(U, Math.sin(a) * r * flat))); });
  const rings = [ring(-0.12, W * 0.74), ring(neck, W, 0.22)]; const tip = add(add(at, mul(D, L)), mul(B, off * W * (R() - 0.5) * 2)); const v = []; const T = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n; const push = (q, s) => { let g = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (dot(g, sub(q[0], add(at, mul(D, L * 0.4)))) < 0) g = mul(g, -1); const o = v.length; const lit = 0.56 + 0.3 * dot(g, LIGHT) + (R() - 0.5) * 0.16 + (R() > 0.8 ? 0.14 : 0) + tone; q.forEach((p, k) => v.push({ p, n: g, m, s: lit + s[k], glow, ao: 0.35, skin: skin(p) })); for (let k = 1; k + 1 < q.length; k++) T.push(o, o + k, o + k + 1); };
    push([rings[0][i], rings[0][j], rings[1][j], rings[1][i]], [-root, -root, 0.06, 0.06]); push([rings[1][i], rings[1][j], tip], [0.08, 0.08, 0.24]);
  }
  pushMesh(S, name, v, T, 0.35);
}

/** The two clusters on top, tall ones in the middle, small ones leaning out round their feet. */
function ears(S, R) {
  for (const s of SIDES) {
    const m = sideOf(s); const c = J.ear[s]; const skin = () => [[`ear${s}`, 1]]; const X = ([x, y, z]) => [m * x, y, z];
    for (const [i, [o, d, L, W]] of [[[0, 0, -0.2], [0.3, -0.05, 1], 8.6, 2.15], [[2.1, 0.2, -1.2], [0.85, 0, 0.75], 5.0, 1.4], [[-1.9, -0.4, 0.2], [-0.25, -0.25, 1], 5.0, 1.35], [[0.7, -1.9, -0.7], [0.4, -0.75, 0.8], 3.6, 1.15], [[0.4, 2.0, -0.7], [0.35, 0.8, 0.8], 4.6, 1.3], [[2.9, -1.4, -2.2], [1, -0.5, 0.3], 3.0, 1.0]].entries()) prism(S, `ear ${s}${i}`, { at: add(c, X(o)), dir: X(d), L: L * (s === 'L' ? 1 : i ? 0.94 : 1.06), W, skin, tone: i ? 0 : 0.05 }, R);
    const f = field([-4.4, -4.4, -3.4], [4.4, 4.4, 2.6], 0.24); for (const [x, y, z, r] of [[-0.2, -2.4, -1.2, 1.5], [2.4, -1.0, -1.9, 1.4], [2.0, 1.8, -1.7, 1.5], [-0.6, 2.4, -1.0, 1.4], [-2.6, -0.6, -0.5, 1.35], [0, 0, -1.4, 2.3]]) f.add(ell([r, r, r * 0.85], [x, y, z]), 0.1);
    S.surface(`ear stones ${s}`, f, { tris: 300, place: placeAt(c, [[m, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0.5, crease: 0.6, skin, paint: (p, n, { cav }) => ({ m: 'quartz', s: 0.56 - 0.7 * cav + 0.3 * dot(n, LIGHT) }) });
  }
}

/** Seeds for cobbles round a bone from `a` to `b`: rings of `n`, each turned half a stone on from the last. */
const ringsOf = (a, b, r, n, k, R) => Array.from({ length: k * n }, (_, i) => { const j = Math.floor(i / n); const d = unit(sub(b, a)); const u = across([0.3, -1, 0.2], d); const v = cross(d, u); const g = ((i % n) + (j % 2) * 0.5 + (R() - 0.5) * 0.3) / n * Math.PI * 2; const t = k > 1 ? j / (k - 1) : 0.5; return [...add(add(a, mul(sub(b, a), t)), add(mul(u, Math.cos(g) * r), mul(v, Math.sin(g) * r))), 0.5 * R(), (R() - 0.5) * 0.14, R() > 0.8]; });
/** A field made of cobbles like the boulder's: `seeds` in the field's own frame, `pale` tells which are quartz. `lit` turns a normal into the creature's frame. */
function pebbled(S, name, f, seeds, { h = 0.85, r = 0.4, tone = 0.04, lit = null, ...o }) {
  const on = cobbles(seeds); f.warp(f.lo, f.hi, (x, y, z, d) => (Math.abs(d) > 1.8 ? 0 : dome(on([x, y, z]).gap, h, r)));
  S.surface(name, f, { crease: 0.7, ao: 0.4, colour: 1.4, error: 0.03, whole: true, ...o, paint: (p, n, i) => { const q = on(p); const e = ss(0.03, 0.5, q.gap); const m = lit ? lit(n) : n; return { m: q.s[5] ? 'quartz' : 'cobble', s: (q.s[5] ? 0.34 : 0.2) + tone + q.s[4] + 0.34 * e + 0.3 * dot(m, LIGHT) - 0.4 * i.cav }; } });
}

function arms(S, R) {
  for (const s of SIDES) {
    const m = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const y = foreDir(s); const z = across([m * 0.5, 0.2, 1], y); const x = cross(y, z);
    const W = skinBy([[`arm${s}`, cone(a, e, 1.9, 2.0)], [`fore${s}`, cone(e, w, 2.0, 2.0)]], 1.5);
    const lo = [0, 1, 2].map((k) => Math.min(a[k], e[k], w[k]) - 4); const hi = [0, 1, 2].map((k) => Math.max(a[k], e[k], w[k]) + 4); const f = field(lo, hi, 0.2); f.add(cone(a, e, 2.4, 2.4)); f.add(cone(e, w, 2.4, 2.6), 0.5);
    pebbled(S, `arm ${s}`, f, [...ringsOf(a, e, 2.2, 5, 3, R), ...ringsOf(add(e, mul(y, 1.4)), w, 2.2, 5, 2, R)], { tris: 620, h: 0.6, r: 0.35, skin: W, tone: -0.02 });
    // the fist: a ball of knuckly cobbles; the left one pale, with crystal fingers
    const big = s === 'R'; const g = field([-5.6, -4.6, -5.4], [5.6, 7.6, 5.4], 0.2); const place = placeAt(w, [x, y, z]); const lit = place.n;
    if (big) g.add(ell([4.3, 4.1, 4.1], [0, 1.9, 0])); else g.add(ell([3.5, 3.3, 3.2], [0, 1.0, 0]));
    for (const [k, q] of [[-2.0, 2.7], [-0.1, 3.3], [1.8, 2.8]]) g.add(ell([1.5, 1.5, 1.6], [k, big ? q + 0.9 : q - 0.6, 0.9]), 0.4);
    const seeds = Array.from({ length: big ? 26 : 20 }, (_, i, n = big ? 26 : 20) => { const c = 1 - (2 * (i + 0.5)) / n; const q = i * 2.39996 + 0.6; const k = Math.sqrt(1 - c * c); const r = big ? 4.4 : 3.5; return [Math.cos(q) * k * r + (R() - 0.5), c * r + (big ? 1.7 : 0.9), Math.sin(q) * k * r + (R() - 0.5), 0.8 * R(), (R() - 0.5) * 0.14, big ? R() > 0.85 : R() > 0.35]; });
    pebbled(S, `fist ${s}`, g, seeds, { tris: 850, place, h: 0.95, r: 0.42, tone: 0.08, skin: () => [[`hand${s}`, 1]], lit });
    if (!big) for (const [i, [px, py, pz, dx, L2]] of [[-2.2, 2.0, 0.3, -0.35, 4.4], [-0.6, 2.8, 0.5, -0.08, 5.2], [1.1, 2.7, 0.3, 0.14, 5.0], [2.5, 1.9, 0.1, 0.45, 4.0], [-2.7, 0.7, -1.6, -0.8, 3.4]].entries()) prism(S, `finger ${i}`, { at: place.p([px, py, pz]), dir: place.n([dx, 1, -0.12]), L: L2, W: 1.12, skin: () => [['handL', 1]], root: 0.2 }, R);
  }
}

function legs(S, R) {
  for (const s of SIDES) {
    const m = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const t = m * 22 * DEG; const axes = [[Math.cos(t) * m, Math.sin(t) * m, 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]; const P = placeAt([a[0], a[1], 0], axes);
    const loc = (p) => { const d = sub(p, [a[0], a[1], 0]); return axes.map((q) => dot(q, d)); };
    const K = loc(k); const Hh = loc(h); const pale = (l) => l.map((q, i) => [q[0], q[1], q[2], q[3], q[4], i % 4 !== 2]);
    const f = field([-6.6, -6.6, -0.8], [6.6, 6.6, 11.4], 0.2); f.add(cone(Hh, K, 3.3, 3.1)); f.add(cone(K, [0, 0.2, 2.6], 3.1, 3.3), 0.5); f.add(ell([4.2, 4.3, 2.4], [0, -0.5, 1.9]), 0.6); f.sub(rbox([9, 9, 3], [0, 0, -3], 0.05), 0.3);
    const foot = Array.from({ length: 11 }, (_, i) => { const g = (i / 11) * Math.PI * 2; return [Math.sin(g) * 4.0, -0.5 - Math.cos(g) * 4.1, 1.3 + 0.8 * R(), 0.6 * R(), (R() - 0.5) * 0.12]; }); const top = Array.from({ length: 7 }, (_, i) => { const g = ((i + 0.5) / 7) * Math.PI * 2; return [Math.sin(g) * 3.0, -0.3 - Math.cos(g) * 3.0, 3.5 + 0.4 * R(), 0.6 * R(), (R() - 0.5) * 0.12]; });
    const W = skinBy([[`leg${s}`, cone(h, k, 3.0, 2.7)], [`shin${s}`, cone(k, add(a, [0, 0, 1.0]), 2.6, 2.2)], [`foot${s}`, cone([a[0], a[1] + 1, 1.4], P.p([0, -2.6, 1.4]), 2.8, 2.4)]], 1.6);
    pebbled(S, `foot ${s}`, f, pale([...foot, ...top, ...ringsOf(K, Hh, 3.2, 6, 2, R)]), { tris: 1500, place: P, tone: 0.06, skin: W, lit: P.n });
    for (const [i, [px, py, dx, L2, W2]] of [[-2.2, -3.2, -0.42, 3.0, 1.2], [0.1, -4.1, 0.0, 3.3, 1.3], [2.3, -3.3, 0.42, 3.1, 1.2], [3.9, -0.8, 1.4, 2.6, 1.05]].entries()) prism(S, `toe ${s}${i}`, { at: P.p([px, py, 1.45]), dir: P.n([dx, -1, -0.12]), L: L2, W: W2, skin: () => [[`foot${s}`, 1]], root: 0.2, flat: 0.8, out: [0, 0, 1] }, R);
  }
}

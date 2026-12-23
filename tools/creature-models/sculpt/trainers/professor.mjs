// Professor Wynn (Mirevale): sixty-one, who built the device that remembers and then forgot where she left her spectacles (on her nose).
// Slim, upright, sharp, kind, always halfway through a thought.
//
// Reads as: a long plum field coat, its pockets full of notes, over a mustard cardigan; chestnut hair with two silver wings drawn into a loose
// bun that two pencils hold; half-moon brass spectacles low on the nose; a teal knitted scarf hanging open round a lens brooch; rolled maps on
// her back; one finger up.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, DEG, SKIN, SIDES, across, add, cloth, cone, cross, dot, ell, field, lerp3, mix, mul, only, onto, person, plan, rng, sg, spline, ss, sub, unit } from './_human.mjs';
import { az, bell, card, elder, hangW } from './_elders.mjs';

export const P = plan({ head: 0.99, legs: 1.08, torso: 1.05, wide: 0.98, hips: 1.0, arms: 1.06, limb: 0.96 });
export const RAMPS = {
  ...BASE, skin: SKIN.fair,
  hair: [[0, '#2a100c'], [0.25, '#5a2414'], [0.5, '#954420'], [0.75, '#c97036'], [1, '#f2ae66']],
  silver: [[0, '#64483e'], [0.3, '#a58c7a'], [0.6, '#e6d2bc'], [1, '#fff8ea']],
  iris: [[0, '#260f06'], [0.35, '#6e3a12'], [0.62, '#b06e24'], [0.85, '#c2a848'], [1, '#f0e09a']],
  brow: [[0, '#4a261a'], [0.4, '#8a5a42'], [0.8, '#bc9478'], [1, '#e8ccb0']],
  plum: [[0, '#30081a'], [0.26, '#661436'], [0.52, '#a02456'], [0.78, '#c84a7a'], [1, '#f09ab4']],
  lining: [[0, '#3a0c1e'], [0.5, '#7c1f42'], [1, '#b84a68']],
  mustard: [[0, '#5e2708'], [0.28, '#a8560c'], [0.55, '#e08e14'], [0.8, '#ffb636'], [1, '#ffdc84']],
  cream: [[0, '#7a5442'], [0.28, '#b8957a'], [0.55, '#ecd2aa'], [0.8, '#fff0d0'], [1, '#fffaf0']],
  teal: [[0, '#06302f'], [0.28, '#0c625c'], [0.55, '#149c8c'], [0.8, '#40ccb4'], [1, '#a4f2dc']],
  tweed: [[0, '#28120c'], [0.3, '#54281a'], [0.55, '#824426'], [0.8, '#aa643a'], [1, '#d69a6a']],
  sock: [[0, '#5c1e12'], [0.35, '#a0402a'], [0.65, '#cc6444'], [1, '#f0a080']],
  paper: [[0, '#86603c'], [0.4, '#c49c68'], [0.75, '#ecca94'], [1, '#ffe9bc']],
  lens: [[0, '#0f3a4a'], [0.4, '#1f7f8c'], [0.75, '#6fdcd0'], [1, '#eafff6']],
  wood: [[0, '#7a3408'], [0.4, '#d8740c'], [0.75, '#ffab2c'], [1, '#ffd98a']],
  rubber: [[0, '#8c2a34'], [0.5, '#e0606a'], [1, '#ffb0ac']],
};
export const HEM = 6.6; export const WAIST = 22.4;
const loc = (p) => mul(sub(p, P.C), 1 / P.k);

export function make({ ramps = {} } = {}) {
  const R0 = { ...RAMPS, ...ramps };
  const S = sculpture(R0); const T = person(S, P, R0); const E = elder(S, P, T); const { J, h, k } = P; const R = rng(61); const j = (a) => (R() * 2 - 1) * a;
  const trunk = T.near(['root', 'chest']);
  face(S, T, E, j);

  // ---- blouse and cardigan
  T.garment('blouse', { lo: [-3.4, -3, 27], hi: [3.4, 3, 33], h: 0.2, tris: 420, m: 'cream', skin: T.near(['chest', 'neck']), add: [[ell([2.9, 1.9, 2.4], [0, 0.0, 28.2]), 0], [cone([0, 0.3, 29.6], [0, 0.18, 32.2], 1.55, 1.42), 0.8]], cut: (x, y, z) => z - 32.0 - 0.12 * y,
    folds: (x, y, z) => 0.07 * Math.sin(x * 5 + 0.4 * Math.sin(z * 2)), paint: cloth('cream', { s: 0.74 }) });
  for (const s of SIDES) { const o = sg(s); E.slab(`collar ${s}`, { nu: 4, nv: 3, th: 0.16, skin: T.near(['chest', 'neck']), ao: 0.3, out: (p) => [p[0], p[1] - 0.3, 0.2],
    at: (u, v) => { const a = o * mix(8, 120, u) * DEG; const r = 1.62 + 0.62 * v; const dip = mix(1.5, 0.75, u) * v; return [Math.sin(a) * r * 1.05, 0.25 - Math.cos(a) * r - 0.15 * v, 32.0 - 0.1 * Math.cos(a) - dip]; }, paint: ({ face }) => ({ m: 'cream', s: face === 'rim' ? 0.62 : 0.82 }) }); }
  const BOD = [[18.6, 3.55, 2.6, 0.1], [20.4, 3.45, 2.55, 0.1], [WAIST + 0.4, 2.95, 2.15, 0.05], [25.6, 3.3, 2.45, -0.1], [28, 3.45, 2.3, 0.0], [30, 2.7, 1.8, 0.2]];
  const vee = (z) => 1.75 * ss(26.6, 30, z);
  const card0 = T.garment('cardigan', { lo: [-4.4, -3.6, 18], hi: [4.4, 3.6, 31], h: 0.21, tris: 760, m: 'mustard', skin: trunk, add: [[bell(BOD), 0]],
    folds: (x, y, z) => 0.045 * Math.sin(az(x, y) * 34) + 0.06 * ss(24.5, 21, z) * Math.sin(z * 2.6 + x), cut: (x, y, z) => Math.max(18.9 - z, z - 29.6, Math.min(vee(z) - 0.06 - Math.abs(x), -0.5 - y, z - 26.4 > 0 ? 9 : -9)), paint: cloth('mustard', { s: 0.6, ridge: 0.6 }) });
  T.ring('cardigan hem', card0, { z: 19.3, w: 0.5, t: 0.16, off: 0.06, m: 'mustard', s: 0.72, n: 24, sides: 6, skin: trunk });
  const cf = (x, z, off = 0.05) => onto(card0, [x, -8, z], [0, 1, 0], off);
  T.strap('button band', null, [19.4, 21.4, 23.4, 25.4, 26.6].map((z) => cf(0.12, z, 0.06)), { w: 0.42, t: 0.12, seg: 10, dense: 8, m: 'mustard', s: 0.76, skin: trunk });
  for (const s of SIDES) T.strap(`vee ${s}`, null, [26.4, 27.2, 28.2, 29.2].map((z) => cf(sg(s) * (vee(z) + 0.28), z, 0.05)), { w: 0.34, t: 0.14, seg: 7, dense: 6, m: 'mustard', s: 0.76, skin: trunk });
  for (const z of [20.4, 22.4, 24.4, 26.1]) T.ball(`button ${z}`, cf(0.12, z, 0.2), 0.3, { m: 'leather', s: 0.5, flat: 0.5, seg: 8, rings: 3, skin: trunk });
  // the brooch: the first lens she ever ground, the parent of every Attestor
  const bA = [0, -1.95, 30.35]; const bO = unit([0, -1, 0.1]); const chest = only('chest');
  T.cuff('brooch ring', bA, bO, 0.78, { w: 0.24, t: 0.24, m: 'brass', s: 0.66, n: 20, sides: 6, fwd: [0, 0, 1], skin: chest });
  T.ball('brooch lens', bA, 0.7, { out: bO, flat: 0.45, skin: chest, seg: 14, rings: 6, ao: 0.1, paint: (c) => { const r = Math.hypot(c[0], c[1]); return { m: 'lens', s: r > 0.75 ? 0.22 : 0.45 + 0.45 * Math.max(0, 0.7 * -c[0] + 0.7 * c[1]) + (r < 0.28 ? 0.3 : 0), glow: r < 0.7 ? 0.25 : 0 }; } });

  // ---- the tweed skirt to under the knee
  const skirtW = (p) => { const t = 0.8 * ss(19, 12.5, p[2]); const l = ss(-2.4, 2.4, p[0]); return [['root', 1 - t], ['legL', t * l], ['legR', t * (1 - l)]]; };
  const SK = [[7.6, 4.2, 3.4, 0.1], [12, 3.95, 3.05, 0.1], [16, 3.6, 2.7, 0.1], [19.4, 3.3, 2.4, 0.1], [21, 3.0, 2.2, 0.1]];
  const skf = T.garment('skirt', { lo: [-5, -4.4, 7.2], hi: [5, 4.4, 21.4], h: 0.24, tris: 560, whole: true, m: 'tweed', hollow: 0.45, skin: skirtW, add: [[bell(SK), 0]], folds: (x, y, z) => 0.22 * ss(17, 10, z) * Math.sin(az(x, y) * 8 + 0.5), cut: (x, y, z) => 9.0 - z, paint: cloth('tweed', { s: 0.6 }) });
  for (const [i, z] of [9.9, 10.7].entries()) T.line(`skirt line ${i}`, skf, T.ringPts(skf, { z, from: -75, to: 75, n: 20 }), { w: 0.09, m: i ? 'mustard' : 'sock', s: 0.7, seg: 26, lift: 0.06, skin: skirtW, ao: 0.3 });

  // ---- the coat: fitted to the waist, long tails, open in front
  const coatW = hangW(trunk, 'coat', 21, 13);
  const BODY = [[HEM - 2, 6.9, 5.9, 0.75], [9, 6.1, 5.1, 0.55], [14, 5.0, 4.1, 0.3], [19, 4.2, 3.3, 0.15], [WAIST, 3.72, 2.85, 0.08], [25.4, 4.0, 3.0, 0.02], [28, 4.2, 2.8, 0.15], [29.6, 3.9, 2.3, 0.3], [30.8, 2.7, 2.0, 0.4]];
  const FOLD = (x, y, z) => { const a = az(x, y); return ss(20, 9, z) * (0.42 * Math.sin(a * 5 + 0.7) + 0.16 * Math.sin(a * 9 + 2)) + 0.09 * ss(18, 21, z) * ss(26, 23, z) * Math.sin(z * 2.6 + 2 * Math.sin(a * 2)); };
  const lo = [-8, -7.2, HEM - 2.4]; const hi = [8, 7.6, 31.4];
  const g = field(lo, hi, 0.26); g.add(bell(BODY), 0); g.warp(lo, hi, FOLD);
  const gap = (z) => (z > WAIST ? 1.15 + 1.05 * ss(WAIST, 29, z) : 1.15 + 2.6 * ss(WAIST, HEM, z) ** 1.1);
  const hemZ = (a) => HEM + 0.25 * Math.sin(a * 5 + 0.7) + 0.3 * Math.cos(a); const vent = (z) => 0.12 + 0.35 * ss(15, 8, z);
  const inside = (p) => g.at(...p) < -0.2;
  T.garment('coat', { lo, hi, h: 0.25, tris: 2100, whole: true, m: 'plum', hollow: 0.44, crease: 1.2, ao: 0.42, skin: coatW, add: [[bell(BODY), 0]], folds: FOLD,
    cut: (x, y, z) => Math.max(hemZ(az(x, y)) - z, z - 30.4, Math.min(gap(z) - Math.abs(x), -0.4 - y), Math.min(vent(z) - Math.abs(x), y - 0.4, 15 - z)),
    paint: (p, n, q) => (inside(p) ? { m: 'lining', s: 0.55 + 0.1 * n[2] } : cloth('plum', { s: 0.47 + 0.09 * ss(20, 9, p[2]) * Math.sin(az(p[0], p[1]) * 5 + 0.7), cav: 1.1, ridge: 0.3 })(p, n, q)) });
  for (const s of SIDES) { const o = sg(s); T.strap(`edge ${s}`, null, [HEM + 0.3, 9, 12, 15, 18, 20.5, WAIST, 24.5, 26.5, 28.4].map((z) => onto(g, [o * (gap(z) + 0.2), -10, z], [0, 1, 0], 0.02)), { w: 0.32, t: 0.2, seg: 20, sides: 6, dense: 20, m: 'plum', s: 0.66, edge: 0.3, skin: coatW }); }
  for (const [i, [from, to]] of [[37, 175], [185, 323]].entries()) T.ring(`hem ${i}`, g, { z: (a) => hemZ(a * DEG) + 0.3, from, to, n: 22, w: 0.42, t: 0.18, sides: 5, m: 'plum', s: 0.64, skin: coatW });
  // the half belt at the back
  T.ring('half belt', g, { z: WAIST - 0.2, from: 112, to: 248, n: 16, w: 0.62, t: 0.18, off: 0.1, sides: 6, m: 'plum', s: 0.62, skin: trunk });
  for (const a of [128, 232]) { const [q] = T.ringPts(g, { z: WAIST - 0.2, from: a, to: a + 1, n: 1, off: 0.3 }); T.ball(`belt button ${a}`, q, 0.42, { m: 'brass', s: 0.6, flat: 0.5, out: [q[0], q[1], 0], seg: 8, rings: 4, skin: trunk }); }
  // two big pockets, never empty
  for (const s of SIDES) {
    const o = sg(s); const c = o * 48; const pt = (a, z, off) => { const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; return onto(g, [d[0] * 11, d[1] * 11, z], mul(d, -1), off); };
    const u = (x, y) => (az(x, y) / DEG) - c; const zt = 18.6;
    // the notes first: they stand in the pocket behind its edge
    const N = s === 'L' ? [[-9, 1.5, 2.6, -0.2, 'paper'], [1, 1.3, 3.3, 0.1, 'teal'], [10, 1.5, 2.3, 0.25, 'paper']] : [[-10, 1.4, 2.2, -0.25, 'paper'], [-1, 1.5, 2.9, -0.05, 'paper'], [10, 1.2, 2.0, 0.2, 'mustard']];
    for (const [i, [da, w, l, tilt, m]] of N.entries()) { const q = pt(c + da, zt - 0.6, 0.12 + 0.1 * i); const n = unit([q[0], q[1], 0]); const x = unit(cross([0, 0, 1], n)); card(E, `note ${s}${i}`, { at: q, x: unit(add(x, [0, 0, -tilt])), d: unit(add([0, 0, 1], add(mul(x, tilt), mul(n, 0.12)))), w, l, m, s: 0.82, skin: coatW, th: 0.1, out: n }); }
    T.panel(`pocket ${s}`, g, { lo: [o > 0 ? 0.8 : -6.8, -6, 13], hi: [o > 0 ? 6.8 : -0.8, 1, 19.6], h: 0.2, th: 0.42, tris: 180, m: 'plum', skin: coatW, paint: cloth('plum', { s: 0.56 }), cut: (x, y, z) => Math.max(Math.abs(u(x, y)) * 0.085 - 1.85, z - zt + 0.012 * Math.abs(u(x, y)), 14.6 - z + 0.002 * u(x, y) ** 2) });
    T.strap(`pocket edge ${s}`, null, [-21, -10, 0, 10, 21].map((d) => pt(c + d, zt - 0.3 - 0.012 * Math.abs(d), 0.4)), { w: 0.34, t: 0.16, seg: 8, dense: 8, m: 'mustard', s: 0.62, skin: coatW });
  }

  // ---- sleeves, a turned cuff, her hands (one is making a point)
  for (const s of SIDES) {
    const e = E.sleeve(s, { m: 'plum', r: [1.36, 1.2, 1.22, 1.36], ball: [1.42, 1.5, 1.45], tris: 420, base: 0.54 }); const d = E.dir[s].fo;
    T.cuff(`cuff ${s}`, add(e, mul(d, -0.6)), d, 1.46, { w: 0.72, t: 0.24, m: 'mustard', s: 0.62, n: 16, sides: 6, skin: only(`fore${s}`) });
    T.cuff(`shirt cuff ${s}`, add(e, mul(d, 0.25)), d, 0.98, { w: 0.4, t: 0.18, m: 'cream', s: 0.8, n: 14, sides: 5, skin: only(`fore${s}`) });
    T.hand(s, { size: 0.98, tris: 560, wristR: 0.62, curl: s === 'R' ? [0.06, 0.72, 0.84, 0.9] : [0.3, 0.38, 0.44, 0.5], thumb: s === 'R' ? 0.7 : 0.4 });
  }

  scarf(S, T, E, g, j); maps(S, T, E, g);

  // ---- the magnifier on its chain
  const top = [cf(0.9, 26.9, 0.25), cf(-0.62, 26.9, 0.25)]; const mg = cf(-0.25, 21.6, 0.55); const link = add(mg, [0, 0, 1.5]);
  for (const [i, a] of top.entries()) T.tube(`chain ${i}`, [a, add(lerp3(a, link, 0.5), [0, -0.12, -0.25]), link], { r: 0.1, seg: 8, sides: 4, m: 'brass', s: 0.66, skin: trunk, ao: 0.2, bump: (t) => 0.35 * Math.sin(t * 60) });
  T.cuff('magnifier rim', mg, [0, -1, 0.05], 0.95, { w: 0.2, t: 0.22, m: 'brass', s: 0.68, n: 20, sides: 6, fwd: [0, 0, 1], skin: trunk });
  T.ball('magnifier glass', mg, 0.88, { flat: 0.25, seg: 14, rings: 4, skin: trunk, ao: 0, paint: (c) => ({ m: 'lens', s: 0.62 + 0.3 * (Math.abs(c[0] * 0.7 + c[1] * 0.7 - 0.2) < 0.2 ? 1 : 0) + 0.12 * c[1] }) });
  T.tube('magnifier handle', [add(mg, [0, 0, -1.0]), add(mg, [0.05, -0.02, -1.7]), add(mg, [0.1, 0, -2.7])], { r: (t) => 0.2 + 0.1 * Math.sin(Math.PI * t), seg: 5, sides: 6, m: 'leather', s: 0.5, skin: trunk });

  // ---- stockings and laced ankle boots
  for (const s of SIDES) {
    const kn = J.knee[s]; const a = J.ankle[s];
    T.garment(`stocking ${s}`, { lo: [kn[0] - 2, -2.4, 3.8], hi: [kn[0] + 2, 2.4, 12.4], h: 0.19, tris: 260, whole: true, m: 'sock', skin: T.near([`leg${s}`, `shin${s}`]), add: [[cone(add(kn, [0, 0.1, 1.2]), add(kn, [0, 0.35, -1.6]), 1.2, 1.18), 0], [cone(add(kn, [0, 0.45, -2.4]), add(a, [0, 0, 1.5]), 1.2, 0.95), 0.6]], folds: (x, y) => 0.05 * Math.sin(Math.atan2(x - kn[0], y) * 14), paint: cloth('sock', { s: 0.62, ridge: 0.6 }) });
    const b = T.boot(s, { top: 5.8, r: 1.28, r0: 1.12, toe: 0.98, wide: 0.94, len: 1.0, tris: 520, heel: 0.0, folds: (x, y, z) => 0.07 * ss(1.8, 3, z) * ss(5.4, 4, z) * Math.sin(z * 4.2 + y), paint: (p, n, q) => (p[1] < -2.4 && p[2] < 1.7 ? { m: 'leather', s: 0.36 - 0.5 * q.cav + 0.24 * n[2] } : cloth('leather', { s: 0.56, ridge: 0.5 })(p, n, q)) });
    const w = (q) => b.place.p(q); const sk = only(`shin${s}`);
    T.cuff(`boot cuff ${s}`, w([0, 0.1, 5.7]), [0, 0, 1], 1.32, { w: 0.34, t: 0.2, m: 'leather', s: 0.72, n: 14, sides: 5, skin: sk });
    for (let i = 0; i < 4; i++) { const z = 2.2 + i * 0.8; const y = [-1.66, -1.25, -1.12, -1.14][i]; T.tube(`lace ${s}${i}`, [w([-0.5, y + 0.18, z]), w([0, y - 0.05, z + 0.08]), w([0.5, y + 0.18, z])], { r: 0.11, seg: 4, sides: 4, m: 'mustard', s: 0.7, skin: i ? sk : only(`foot${s}`) }); }
  }
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}
export const build = () => make();

// ---- the face: a clever one, lined where she laughs and where she doubts ------------------------------------------------------------------------
function face(S, T, E, j) {
  const { h, k } = P; const hd = only('head');
  T.head({ jaw: 0.9, chin: 0.94, cheek: 1.04, nose: 1.12, noseW: 0.98, blush: 0.6, neckR: 1.02, tris: 1700 });
  for (const s of SIDES) { E.eye(s, { x: 1.86, z: -0.32, w: 1.04, up: s === 'L' ? 0.92 : 0.76, dn: 0.74, tilt: 0.02, ir: [0.72, 0.88], lash: 0.22, wing: 0.24, fold: 0.34, foldS: 0.56, pupil: 0.95 }); E.lines(s, { x: 3.1, z: 0.0, bag: 0, nose: 0, tone: 0.34, len: 0.42 }); }
  T.brow('L', { z: 1.86, tilt: 0.06, arch: 0.46, w: 0.2, tone: 0.3, m: 'brow' }); T.brow('R', { z: 1.22, tilt: 0.05, arch: 0.24, w: 0.2, tone: 0.3, m: 'brow' });
  T.mouth({ w: 0.92, z: -2.92, curve: 0.2, skew: 0.12, th: 0.09 });
  for (const s of SIDES) E.crease(`under ${s}`, [[sg(s) * 1.0, -0.72], [sg(s) * 0.82, -0.95], [sg(s) * 1.1, -1.12]], { w: 0.05, s: 0.4, n: 5 });

  // half-moon spectacles, far down the nose: the eyes look over them
  const rimAt = (x, z, l) => T.faceAt(x, z, l * k).p; const M = { m: 'brass', s: 0.62 };
  for (const s of SIDES) {
    const o = sg(s); const X = 1.78; const Z = -1.38; const W = 1.0; const H = 0.95; const flat = (x, z) => { const p = rimAt(o * x, Math.max(z, -2.0), 0.36); return [p[0], Math.min(p[1], mix(-4.25, -3.55, (x - 0.78) / 2) * k + P.C[1]), P.C[2] + z * k]; };
    const loop = [...Array.from({ length: 5 }, (_, i) => flat(X + W * mix(-1, 1, i / 5), Z + 0.02 * i)), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI; return flat(X + W * Math.cos(a), Z - H * Math.sin(a)); })];
    const pts = [loop[loop.length - 1], ...loop, loop[0], loop[1]];
    S.sweep(`rim ${s}`, { pts, seg: 30, sides: 5, caps: false, up: [0, -1, 0], ao: 0.1, whole: true, occludes: false, skin: hd, width: () => 0.115 * k, thick: 0.12 * k, paint: ({ top }) => ({ m: 'brass', s: 0.62 + 0.24 * top }) });
    T.tube(`glint ${s}`, [flat(X + o * 0.42 - 0.1, Z - 0.62), flat(X + o * 0.42 + 0.2, Z - 0.26)], { r: 0.075, seg: 2, sides: 4, m: 'shine', s: 1, skin: hd, ao: 0, occludes: false });
    T.tube(`temple ${s}`, [flat(X + W, Z), h([o * 3.72, -2.5, -1.12]), h([o * 4.2, -0.9, -0.72]), h([o * 4.32, 0.4, -0.35])], { r: 0.09 * k, seg: 8, sides: 4, ...M, skin: hd, ao: 0.1, whole: true });
  }
  const br = T.faceAt(0, -1.28, 0.16 * k).p; T.tube('bridge', [add(h([-0.8, 0, 0]), [0, 0, 0]), br, h([0.8, 0, 0])].map((p, i) => (i === 1 ? p : [p[0], P.C[1] - 4.25 * k, P.C[2] - 1.36 * k])), { r: 0.1 * k, seg: 6, sides: 5, ...M, up: [0, -1, 0], skin: hd, ao: 0.1, whole: true });

  // ---- hair: parted on their left, two waves swept back over the ears into the bun
  T.scalp({ front: 3.1, temple: 0.5, nape: -2.9, th: 0.3, s: 0.34, tris: 500 });
  const BUN = [0, 5.35, -0.55];
  const lk = (n, path, o = {}) => T.lock(`hair ${n}`, { path, tone: j(0.05), T: 0.4, ...o });
  // the under layer: from the nape and behind the ears up into the bun
  for (let i = 0; i < 7; i++) { const a = -1 + i / 3; const from = [a * 3.9, mix(3.6, 0.9, Math.abs(a) ** 1.5), mix(-3.3, -1.6, Math.abs(a))]; lk(`nape${i}`, E.comb(from, add(BUN, [a * 0.7, -0.7, -0.7]), { lift: 0.12, bow: 0.25 }), { W: 0.95, seg: 7, tone: -0.06, root: 0.7 }); }
  // the waves: each starts at the part, swells over the temple and runs back
  const part = 1.1; const c = [0, 0.55, 0.75]; const onSkull = (p, l) => { const d = unit(sub(p, c)); const e = 1 / Math.hypot(d[0] / 4.3, d[1] / 4.72, d[2] / 4.55); return { p: add(c, mul(d, e + l)), n: unit([d[0] / 4.3, d[1] / 4.72, d[2] / 4.55]) }; };
  const wave = (name, o, t, { up = 0, W = 1.25, dy = 0, dz = 0, ...q }) => {
    const a = [part - o * 0.25, mix(-3.3, 2.2, t), mix(3.9, 5.2, Math.sin(t * 2.2))]; const side = [o * mix(4.15, 3.3, t), mix(-1.7, 2.9, t) + dy, mix(1.5, 3.2, t) + dz]; const back = [o * mix(4.0, 2.4, t), mix(1.7, 4.4, t), mix(-0.9, 1.4, t)];
    const L = [0.3, 1.2 - 0.35 * t, 0.85, 0.5].map((l, i) => (q.sink && i === 3 ? -0.4 : l + up)); const pts = [a, [mix(a[0], side[0], 0.5), mix(a[1], side[1], 0.4) - 0.3 * (1 - t), mix(a[2], side[2], 0.22) + 0.25], side, back];
    lk(name, [...pts.map((p, i) => onSkull(p, L[i])), { p: add(BUN, [o * 0.9, -0.5, 0.5 * t]), n: [o, 0.4, 0.4] }], { W, seg: 14, full: 0.36, tip: 3, root: 0.42, ring: 0.42, sides: 7, groove: 0.3, ...q });
  };
  for (const s of SIDES) { const o = sg(s); const n = 5;
    for (let i = 0; i < n; i++) wave(`wave ${s}${i}`, o, i / (n - 1), { W: [1.35, 1.45, 1.4, 1.35, 1.3][i], up: [0, 0.12, -0.02, 0.1, 0][i], tone: [0.04, -0.05, 0.03, -0.06, 0.02][i] }); }
  // silver: a wing on their left, a narrower one on the right, two threads further back
  const grey = { m: 'silver', base: 0.5, end: 0.84, T: 0.5, tip: 1.6, root: 0.3, sink: true };
  wave('silver a', 1, 0.06, { W: 0.7, up: 0.44, dz: 0.3, ...grey }); wave('silver b', -1, 0.1, { W: 0.6, up: 0.4, dz: 0.5, ...grey });
  // over the crown and down the back of the head
  for (let i = 0; i < 6; i++) { const u = (i - 2.5) / 2.5; const top = [part * 0.4 + u * 1.5, 0.9 + 0.5 * (i % 2), 5.2]; lk(`crown${i}`, [onSkull(top, 0.3), onSkull([u * 2.4, 3.4, 4.2], 0.6), onSkull([u * 2.7, 4.9, 2.2], 0.6), onSkull([u * 1.9, 5.2, 0.8], 0.35), { p: add(BUN, [u * 0.8, -0.4, 0.6]), n: [0, 1, 0.3] }], { W: 1.15, seg: 10, full: 0.4, tip: 3, root: 0.6, tone: (i % 2 ? -0.06 : 0.04) }); }
  // a lock that has slipped forward over the forehead
  lk('slip', [onSkull([part, -3.0, 4.1], 0.5), { p: [0.1, -4.5, 3.7], n: [0, -1, 0.5] }, { p: [-1.5, -4.75, 2.75], n: [-0.2, -1, 0.2] }, { p: [-2.7, -4.35, 1.9], n: [-0.5, -1, 0] }, { p: [-3.35, -3.9, 1.75], n: [-0.7, -1, 0] }], { W: 0.55, T: 0.45, seg: 11, full: 0.35 });
  // the bun: one coil wound round itself, never quite tight
  const c0 = h(BUN); const f = field(sub(c0, [3, 3, 3]), add(c0, [3, 3, 3]), 0.2); f.add(ell([1.95 * k, 1.65 * k, 1.85 * k], c0), 0);
  S.surface('bun', f, { tris: 160, skin: hd, paint: () => ({ m: 'hair', s: 0.3 }) });
  for (let i = 0; i < 4; i++) { const ph = i * 1.57; const pts = Array.from({ length: 8 }, (_, q) => { const t = q / 7; const a = ph + t * 3.6; const r = mix(2.1, 0.35, t ** 1.2); return { p: add(BUN, [Math.sin(a) * r, 0.35 + 1.55 * Math.sqrt(Math.max(0, 1 - (r / 2.25) ** 2)), Math.cos(a) * r]), n: unit([Math.sin(a) * r * 0.8, 1.5, Math.cos(a) * r * 0.8]) }; }); lk(`coil${i}`, pts, { W: 0.78, T: 0.55, seg: 12, full: 0.35, tip: 2.2, root: 0.5, m: i === 1 ? 'silver' : 'hair', ring: 0.4 }); }
  for (const [i, [a, l]] of [[0.9, 1.7], [-1.0, 1.4], [2.9, 1.5]].entries()) lk(`escape${i}`, [{ p: add(BUN, [Math.sin(a) * 1.3, 0.7, Math.cos(a) * 1.3]), n: [0, 1, 0] }, { p: add(BUN, [Math.sin(a) * 2.4, 1.1, Math.cos(a) * 2.2 + 0.3]), n: [0, 1, 0] }, { p: add(BUN, [Math.sin(a) * (2.4 + l), 1.0, Math.cos(a) * 2.4 - 0.5]), n: [0, 1, 0] }], { W: 0.36, T: 0.5, seg: 6 });
  // two pencils through it
  for (const [n, a, b] of [['a', [-3.1, 6.1, -3.0], [5.9, 5.4, 3.9]], ['b', [2.9, 6.3, -2.8], [-5.3, 5.3, 4.5]]]) {
    const at = (t) => h(lerp3(a, b, t)); const r = 0.3 * k;
    T.tube(`pencil ${n}`, [at(0.09), at(0.5), at(0.86)], { r, seg: 2, sides: 6, m: n === 'a' ? 'mustard' : 'teal', s: 0.62, skin: hd, ao: 0.3 });
    T.tube(`pencil tip ${n}`, [at(0.0), at(0.09)], { r: (t) => r * mix(0.12, 1, t), seg: 2, sides: 6, m: 'paper', s: 0.7, skin: hd, ao: 0.2 });
    T.tube(`pencil band ${n}`, [at(0.86), at(0.91)], { r: r * 1.12, seg: 1, sides: 6, m: 'brass', s: 0.6, skin: hd, ao: 0.2 }); T.tube(`pencil rubber ${n}`, [at(0.91), at(0.99)], { r: r * 1.02, seg: 2, sides: 6, m: 'rubber', s: 0.6, skin: hd, ao: 0.2 });
  }
  // what will not stay: a curl before each ear, two flyaways on top
  for (const s of SIDES) { const o = sg(s); lk(`curl ${s}`, [{ p: [o * 3.75, -1.9, 1.0], n: [o, -0.5, 0] }, { p: [o * 4.3, -2.35, -0.8], n: [o, -0.5, 0] }, { p: [o * 4.0, -2.4, -2.5], n: [o, -0.5, 0] }, { p: [o * (s === 'L' ? 4.6 : 4.4), -2.3, -3.7], n: [o, -0.5, 0] }], { W: 0.36, T: 0.5, seg: 9, m: s === 'L' ? 'silver' : 'hair' }); }
  lk('fly', [[1.0, -1.6, 5.0], [0.4, -1.9, 6.5], [-0.9, -2.0, 6.6]].map((q) => ({ p: q, n: [0, 0.3, 1] })), { W: 0.34, T: 0.6, seg: 7, root: 1 });
}

// ---- the scarf: knitted in winter, worn all year, hanging open -------------------------------------------------------------------------------------
function scarf(S, T, E, g, j) {
  const nk = T.near(['chest', 'neck']);
  const ring = (a) => { const b = (1 - Math.cos(a)) / 2; const r = mix(2.5, 2.35, b); return [Math.sin(a) * r * 1.12, 0.35 - Math.cos(a) * r, 29.35 + 1.75 * b]; };
  const pts = Array.from({ length: 15 }, (_, i) => ring(mix(28, 332, i / 14) * DEG));
  S.sweep('scarf', { pts, seg: 26, sides: 9, round: 1, ao: 0.4, skin: nk, up: (t) => { const p = spline(pts, t); return unit([p[0], p[1] - 0.35, 0.7]); }, width: () => 1.05, thick: 0.62, bump: (t, a) => 0.07 * Math.sin(a * 3 + t * 9) + 0.03 * Math.sin(t * 150), paint: ({ top, a, t }) => ({ m: 'teal', s: 0.58 + 0.16 * top + 0.08 * Math.sin(a * 3 + t * 9) }) });
  for (const [s, z1] of [['L', 17.8], ['R', 21.4]]) {
    const o = sg(s); const w = (p) => { const t = ss(28, 24.5, p[2]); return [['chest', 1 - t], [`scarf${s}`, t]]; };
    const zs = [29.7, 28.2, 26.4, 24.6, 22.8, 21, 19.4].filter((z) => z > z1 + 0.8).concat(z1); const xs = (z) => o * mix(2.35, 1.5, ss(24, 29.6, z)); const c = zs.map((z) => add(onto(g, [xs(z), -10, Math.min(z, 28.6)], [0, 1, 0], z > 29 ? 0.15 : 0.42), [0, 0, z - Math.min(z, 28.6)]));
    const up = (t) => { const p = spline(c, t); return unit([p[0] * 0.35, -1, 0.1]); }; const W = (t) => 0.95 + 0.22 * ss(0, 0.5, t);
    S.sweep(`scarf end ${s}`, { pts: c, seg: 14, sides: 8, round: 0.5, ao: 0.35, skin: w, up, width: W, thick: 0.26, whole: true, bump: (t, a) => 0.03 * Math.sin(t * 60), paint: ({ t, top, side }) => { const b = t > 0.72 && t < 0.79 || t > 0.86 && t < 0.93; return { m: b ? 'cream' : 'teal', s: (b ? 0.72 : 0.62) + 0.14 * top - 0.2 * Math.abs(side) ** 3 + 0.05 * Math.sin(t * 40) }; } });
    const e = c[c.length - 1]; for (let i = 0; i < 5; i++) { const q = add(e, [(i - 2) * 0.46, 0, 0]); T.tube(`fringe ${s}${i}`, [add(q, [0, 0, 0.1]), add(q, [0, -0.05, -0.6]), add(q, [0.1 * j(1), 0, -1.15 - 0.2 * j(1)])], { r: (t) => 0.2 * (1 - 0.5 * t), seg: 3, sides: 4, m: 'teal', s: 0.66, skin: only(`scarf${s}`) }); }
  }
}

// ---- the tube of rolled maps across her back, on a strap ------------------------------------------------------------------------------------------
function maps(S, T, E, g) {
  const sk = only('chest'); const a = [2.9, 5.0, 19.6]; const b = [-3.4, 4.6, 29.4]; const d = unit(sub(b, a)); const X = across([0, 1, 0], d); const Y = cross(d, X); const at = (t, u = 0, v = 0) => add(lerp3(a, b, t), add(mul(X, u), mul(Y, v)));
  T.tube('tube', [at(0), at(0.33), at(0.66), at(1)], { r: 1.5, seg: 6, sides: 12, up: X, m: 'leather', s: 0.52, skin: sk });
  for (const [i, t] of [0.03, 0.3, 0.78, 0.99].entries()) T.cuff(`tube band ${i}`, at(t), d, 1.55, { w: i === 1 || i === 2 ? 0.34 : 0.42, t: 0.2, n: 16, sides: 5, m: i === 1 || i === 2 ? 'mustard' : 'leather', s: i === 1 || i === 2 ? 0.6 : 0.72, skin: sk });
  for (const [i, [u, v, l, r, m]] of [[0.35, -0.55, 4.2, 0.62, 'paper'], [-0.3, 0.5, 5.4, 0.66, 'paper'], [0.62, 0.62, 3.0, 0.52, 'teal'], [-0.75, -0.35, 2.6, 0.5, 'paper']].entries()) {
    const p0 = at(0.92, u, v); const p1 = add(at(1, u * 1.5, v * 1.5), mul(d, l)); const e = unit(sub(p1, p0));
    T.tube(`roll ${i}`, [p0, lerp3(p0, p1, 0.5), p1], { r, seg: 2, sides: 9, up: X, m, s: m === 'teal' ? 0.6 : 0.8, skin: sk, ao: 0.4 });
    T.ball(`roll end ${i}`, add(p1, mul(e, 0.03)), r * 0.72, { out: e, flat: 0.1, m: m === 'teal' ? 'teal' : 'tweed', s: 0.4, seg: 8, rings: 2, skin: sk });
    if (i === 1) T.cuff('ribbon', lerp3(p0, p1, 0.7), e, r + 0.02, { w: 0.24, t: 0.1, n: 10, sides: 4, m: 'sock', s: 0.6, skin: sk });
  }
  const over = T.garment('over', { build: false, lo: [-6, -5, 16], hi: [6, 5.4, 32], h: 0.26, add: [[bell([[17, 4.7, 3.7, 0.2], [WAIST, 4.0, 3.05, 0.05], [25.4, 4.2, 3.2, 0], [28, 4.3, 3.0, 0.15], [29.6, 4.1, 2.5, 0.3], [31.4, 2.6, 2.1, 0.4]]), 0]] });
  T.strap('strap front', over, [[-3.2, 0.5, 30.6], [-2.6, -2.2, 28.6], [-0.4, -3, 25.4], [2.2, -2.8, 22.6], [3.9, -1, 20.4], [3.8, 2.0, 19.4]], { w: 0.44, t: 0.13, off: 0.12, m: 'leather', s: 0.6, seg: 24, skin: T.near(['root', 'chest']) });
  T.strap('strap back', over, [[-3.2, 0.5, 30.6], [-3.4, 2.2, 29.4], [-3.0, 3.6, 28]], { w: 0.44, t: 0.13, off: 0.12, m: 'leather', s: 0.6, seg: 8, skin: T.near(['chest']) });
}

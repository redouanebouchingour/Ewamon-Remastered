// The Drifter (Sable of Cinderhold, the town under the ash): eighteen, walked out with a coat that was not theirs and a token nobody
// at home will look at. Always one road ahead of you, and tired of it.
//
// Reads as: ash-black hair cut with a knife, half of it tied back, one strand still burning; a long dove-grey travel coat worn open, its
// rust lining flashing when the tails swing; pushed-up sleeves; a field lens as big as a hand mirror strapped to the left wrist; a brass
// token with a hole on a cord; slim dark legs, scuffed boots with ember laces.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, SKIN, SIDES, across, add, cloth, cone, cross, dot, ell, mix, mul, only, onto, person, plan, rbox, rng, sg, ss, sub, unit } from './_human.mjs';
import { road } from './_road.mjs';

export const P = plan({ legs: 1.1, torso: 1.02, head: 1.03, limb: 0.93, wide: 0.97 });
const { J } = P;
export const RAMPS = {
  ...BASE, skin: SKIN.pale.map(([t, c], i) => [t, ['#7d4438', '#c07c6c', '#e09c88', '#f0bca4', '#ffdcc8'][i] ?? c]),   // the kit's pale, warmer: the noon light turns it to chalk
  hair: [[0, '#0e0a0d'], [0.25, '#241c20'], [0.5, '#40353a'], [0.75, '#685a5e'], [1, '#a5959a']],
  ember: [[0, '#7a1408'], [0.3, '#c8300e'], [0.6, '#ff5a1c'], [0.85, '#ff944a'], [1, '#ffd09a']],
  iris: [[0, '#1e2c2a'], [0.35, '#626c50'], [0.7, '#a6b088'], [1, '#e8ecc4']],
  lip: [[0, '#4a2230'], [0.5, '#96585c'], [1, '#cc8a86']],
  coat: [[0, '#43302c'], [0.28, '#755c52'], [0.55, '#a5897a'], [0.8, '#ccb09c'], [1, '#f2dcc8']],
  lining: [[0, '#4a0e0a'], [0.28, '#8a2210'], [0.55, '#be3c18'], [0.8, '#e2663a'], [1, '#ffae84']],
  vest: [[0, '#4a120c'], [0.28, '#842612'], [0.55, '#b0421c'], [0.8, '#d46a3c'], [1, '#f6aa7e']],
  top: [[0, '#171114'], [0.35, '#2e2428'], [0.65, '#4c3e42'], [1, '#85747a']],
  pants: [[0, '#1c1518'], [0.35, '#36292e'], [0.65, '#57464a'], [1, '#927d80']],
  boot: [[0, '#241814'], [0.3, '#46302a'], [0.55, '#6c4c40'], [0.8, '#97735f'], [1, '#cba890']],
  lace: [[0, '#7a1408'], [0.4, '#e2400e'], [0.75, '#ff7a34'], [1, '#ffc48c']],
  iron: [[0, '#1c1a1e'], [0.35, '#423c42'], [0.65, '#776e72'], [0.85, '#b4a8a8'], [1, '#efe4de']],
  glass: [[0, '#10282c'], [0.4, '#2c6464'], [0.7, '#7cc0ae'], [1, '#f0fff0']],
  copper: [[0, '#4a1f16'], [0.4, '#a4532c'], [0.7, '#db8c4e'], [1, '#ffd3a0']],
  gem: [[0, '#8a1c08'], [0.5, '#f04a1c'], [0.8, '#ff8a4a'], [1, '#ffe0c0']],
  gem2: [[0, '#3a3844'], [0.5, '#8c8a9c'], [0.8, '#c8c6d2'], [1, '#ffffff']],
};
const H = P.hipZ;
/** Pivots the rig shares. */
export const TAILS = { FL: [2.7, -1.6, H + 1.6], FR: [-2.7, -1.6, H + 1.6], BL: [1.6, 2.3, H + 1.6], BR: [-1.6, 2.3, H + 1.6] };
export const KNOT = P.h([0, 5.3, 2.7]);
export const TOKEN = [0.1, -2.3, H + 9.2];

export function make({ ramps = {} } = {}) {
  const R0 = { ...RAMPS, ...ramps }; const S = sculpture(R0); const T = person(S, P, R0); const G = road(S, T); const K = T.M; const R = rng(17); const j = (a) => (R() * 2 - 1) * a;
  const root = only('root'); const chest = only('chest'); const head = only('head'); const trunk = T.near(['root', 'chest']);

  // ---- face: heavy lids, a shadow that sleep would mend, one brow low, a mouth that gives nothing away
  T.head({ jaw: 0.88, chin: 0.98, cheek: 0.82, nose: 1.0, blush: 0.22, neckR: 0.98, long: 0.12, tris: 2000 });
  for (const s of SIDES) { const o = sg(s); T.eye(s, { w: 1.14, h: 1.24, lid: s === 'R' ? 0.3 : 0.22, shut: true, lash: 0.28, wing: 0.3, tilt: 0.17, irisR: [0.78, 1.02], look: [-0.06, 0.02] });
    T.strip(`tired ${s}`, { joint: 'head', lift: 0.035 * P.k, m: 'skin', s: 0.34, n: 8, edge: (t) => { const u = mix(-0.92, 0.72, t); const z = -0.5 - 1.24 * 0.84 * Math.max(0, 1 - Math.abs(u / 1.14) ** 2.7) ** 0.72 + 0.17 * u - 0.12; const q = 0.17 * Math.sin(Math.PI * mix(0.05, 0.98, t)); return [[o * (1.86 + u), z - q], [o * (1.86 + u), z]]; } }); }
  T.brow('R', { z: 1.36, tilt: 0.24, arch: 0.06, w: 0.23, tone: 0.3, from: 0.7, to: 2.95 }); T.brow('L', { z: 1.7, tilt: 0.16, arch: 0.2, w: 0.22, tone: 0.3, from: 0.75, to: 3.0 });
  T.mouth({ w: 0.74, z: -2.66, curve: -0.05, skew: 0.035, th: 0.08, lower: true, s: 0.08 });
  for (const [i, dz] of [0, 0.42].entries()) T.ball(`ear ring ${i}`, P.h([-4.3, 0.15 + i * 0.12, -1.6 + dz]), 0.2, { m: 'brass', s: 0.7, out: [-1, 0, 0], skin: head, seg: 6, rings: 4 });

  // ---- hair: long uneven locks round the neck, the crown dragged back into a knot, a fringe that keeps falling out of it
  T.scalp({ th: 0.26, front: 2.75, temple: 0.6, nape: -3.7, tris: 340, s: 0.3 });
  const hairW = (p) => { const z = (p[2] - P.C[2]) / P.k; const t = ss(-1.6, -5, z); const a = Math.atan2(p[0], -(p[1] - P.C[1] - 0.6)) * 57.3; const b = ss(95, 140, Math.abs(a)); return [['head', 1 - t], [a > 0 ? 'hairL' : 'hairR', t * (1 - b)], ['hairB', t * b]]; };
  const L = (n, path, o = {}) => T.lock(`hair ${n}`, { path, tone: j(0.05), T: 0.32, full: 0.45, base: 0.34, end: 0.56, skin: hairW, shine: 0.32, ...o });
  const fall = (a, z, r = 4.0, twist = 0, kick = 0.25) => { const q = (deg, rr, zz) => ({ p: [Math.sin(deg / 57.3) * rr, 0.5 - Math.cos(deg / 57.3) * rr, zz], n: [Math.sin(deg / 57.3), -Math.cos(deg / 57.3), 0.1] }); return [[a, 32, 0.45], [a, 8, 0.95], [a + twist * 0.3, -14, 1.0], q(a + twist * 0.7, r * 0.99, mix(-3.2, z, 0.35)), q(a + twist, r + kick, z)]; };
  // the under layer: blunt ends, no two the same length
  for (const [i, [a, z, w, tw]] of [[96, -7.0, 1.15, -5], [116, -5.9, 1.25, 6], [137, -7.5, 1.3, 4], [158, -6.4, 1.3, -6], [180, -7.7, 1.35, 5], [202, -6.3, 1.3, 7], [222, -7.3, 1.3, -5], [243, -6.0, 1.25, -7], [263, -7.1, 1.15, 5]].entries()) L(`long${i}`, fall(a, z, 4.0, tw, [1.1, 0.5, 0.9, 0.35, 0.8, 1.0, 0.4, 0.9, 1.2][i]), { W: w * 1.06, tip: 4, seg: 10, sides: 5, root: 0.75, tone: [0.03, -0.06, 0.02, -0.03, 0.05, -0.04, 0.03, -0.05, 0.02][i] });
  // a shorter layer over it, hacked off and kicking out
  for (const [i, [a, z, w]] of [[106, -4.3, 0.75], [128, -3.6, 0.85], [150, -4.7, 0.8], [172, -3.9, 0.7], [192, -4.9, 0.85], [213, -3.7, 0.8], [234, -4.6, 0.85], [254, -3.7, 0.75]].entries()) L(`short${i}`, [[a, 28, 0.55], [a, 8, 1.2], [a + (i % 2 ? 4 : -4), -14, 1.35], { p: [Math.sin(a / 57.3) * 4.4, 0.5 - Math.cos(a / 57.3) * 4.4, mix(-2.8, z, 0.4)], n: [Math.sin(a / 57.3), -Math.cos(a / 57.3), 0.2] }, { p: [Math.sin((a + (i % 2 ? 9 : -8)) / 57.3) * 5.4, 0.5 - Math.cos((a + (i % 2 ? 9 : -8)) / 57.3) * 5.4, z] }], { W: w, tip: 2.4, seg: 8, sides: 5, tone: i % 2 ? 0.07 : 0.0 });
  // before the ears: a long one on the right, the burning one on the left
  L('front R', [[-30, 46, 0.5], [-52, 26, 1.05], [-66, 2, 1.05], [-68, -22, 1.05], { p: [-3.55, -2.35, -5.0], n: [-0.8, -0.6, 0] }, { p: [-3.9, -2.7, -6.7], n: [-0.8, -0.6, 0] }], { W: 1.02, tip: 2.6, seg: 14 });
  L('front R2', [[-50, 40, 0.4], [-72, 18, 0.95], [-82, -8, 1.05], { p: [-4.35, -0.9, -4.0], n: [-1, -0.2, 0] }, { p: [-5.3, -0.7, -5.5], n: [-1, -0.2, 0] }], { W: 1.05, tip: 3, seg: 12, tone: -0.04 });
  L('front L2', [[52, 40, 0.4], [73, 18, 0.95], [83, -8, 1.05], { p: [4.35, -0.9, -4.3], n: [1, -0.2, 0] }, { p: [5.3, -0.4, -6.2], n: [1, -0.2, 0] }], { W: 1.08, tip: 3, seg: 12, tone: -0.02 });
  L('ember', [[10, 62, 0.5], [32, 46, 1.35], [52, 24, 1.45], [62, -2, 1.35], [62, -26, 1.2], { p: [3.55, -2.7, -5.2], n: [0.8, -0.6, 0] }, { p: [3.75, -2.5, -7.0], n: [0.8, -0.6, 0] }], { W: 0.8, tip: 3, seg: 16, m: 'ember', base: 0.42, end: 0.68, tone: 0.02, glow: (t) => 0.1 + 0.12 * t });
  // the crown, dragged back
  for (const [i, [a, e]] of [[-72, 20], [-57, 32], [-40, 41], [-22, 47], [0, 49], [22, 47], [40, 41], [57, 32], [72, 20]].entries()) { const o = Math.sign(a); const m = Math.abs(a) / 72; const l = (i % 2 ? 0.84 : 0.62) - 0.14 * m; L(`crown${i}`, [[a, e, 0.36], [a + o * mix(4, 26, m), mix(e, 72, mix(1, 0.32, m)), l], [o ? o * mix(150, 122, m) : 180, mix(72, 38, m), l], [o ? o * mix(172, 156, m) : 180, mix(46, 32, m), l], [180, 30, 0.75]].map((q) => (q[0] > 180 ? [q[0] - 360, q[1], q[2]] : q)), { W: mix(0.98, 0.86, m), seg: 12, sides: 5, tip: 3.4, root: 0.72, skin: head, tone: i % 2 ? 0.06 : -0.05, ring: 0.4 }); }
  { const kw = only('knot'); T.cuff('hair tie', add(KNOT, [0, 0.05, 0]), unit([0, 1, 0.35]), 0.72, { w: 0.36, t: 0.26, m: 'lining', s: 0.6, n: 12, sides: 5, skin: head });
    const k0 = [0, 5.35, 2.75]; for (const [i, [dx, dy, dz, w]] of [[0.2, 2.5, -2.9, 1.1], [1.6, 2.1, -1.5, 0.85], [-1.6, 2.2, -1.2, 0.85], [1.1, 2.3, 0.9, 0.7], [-0.8, 2.1, 1.5, 0.65], [-0.7, 2.9, -1.9, 0.7]].entries()) L(`knot${i}`, [{ p: k0, n: [0, 0.4, 1] }, { p: add(k0, [dx * 0.5, dy * 0.55, dz > 0 ? dz * 0.8 : 0.35]), n: [dx * 0.4, 0.4, 1] }, { p: add(k0, [dx, dy, dz]), n: [dx * 0.4, 1, 0.5] }], { W: w, T: 0.42, seg: 7, tip: 3, skin: kw, base: 0.42, end: 0.6 }); }
  // the fringe: parted left of the middle, hacked short on one side
  const F = (n, path, o) => T.lock(`fringe ${n}`, { path, tone: j(0.04), T: 0.36, seg: 12, full: 0.4, tip: 1.9, root: 0.5, base: 0.36, end: 0.6, ...o });
  F('a', [[8, 64, 0.5], [-10, 49, 1.45], [-27, 32, 1.5], [-46, 6, 1.35]], { W: 1.1 }); F('b', [[10, 62, 0.45], [0, 46, 1.4], [-10, 31, 1.45], [-27, 12, 1.25]], { W: 0.92, tone: -0.05 });
  F('c', [[10, 62, 0.4], [8, 46, 1.3], [4, 31, 1.35], [-8, 14, 1.15]], { W: 0.8, tone: 0.05 }); F('c2', [[12, 62, 0.4], [15, 45, 1.25], [15, 32, 1.3], [8, 19, 1.1]], { W: 0.62, tone: -0.03 });
  F('d', [[12, 64, 0.4], [24, 48, 1.15], [35, 33, 1.2], [47, 14, 1.15]], { W: 0.85 }); F('e', [[4, 64, 0.5], [-22, 50, 1.2], [-44, 34, 1.2], [-62, 4, 1.15]], { W: 1.0, tone: 0.03 });

  // ---- the top: black to the throat, a rust layer over it cut on the slant
  const B0 = [ell([2.55, 1.8, 3.0], [0, 0.05, H + 2.8]), 0]; const B1 = [ell([2.95, 1.95, 3.0], [0, 0.05, H + 7]), 1.6]; const B2 = [cone([-2.8, 0.35, P.shZ - 0.45], [2.8, 0.35, P.shZ - 0.45], 1.15), 1.2];
  const topF = T.garment('top', { lo: [-4.4, -3.2, H - 1.4], hi: [4.4, 3.2, 33.4], tris: 700, m: 'top', skin: T.near(['root', 'chest', 'neck']), add: [B0, B1, B2, [cone([0, 0.35, 30], [0, 0.2, 32.4], 1.5, 1.24), 0.8]],
    folds: (x, y, z) => 0.07 * ss(H + 6, H + 1, z) * Math.sin(z * 2.6 + Math.abs(x) * 1.5) + 0.06 * ss(30.6, 31.2, z) * Math.sin(z * 7), cut: (x, y, z) => Math.max(z - 32.0 - 0.1 * y, H - 0.7 - z), paint: cloth('top', { s: 0.6 }) });
  T.panel('vest', topF, { lo: [-4.2, -3.4, H - 1], hi: [4.2, 3.2, 31.4], h: 0.19, th: 0.26, tris: 620, m: 'vest', skin: trunk, cut: (x, y, z) => Math.max(H + 2.9 - 0.42 * x + (y > 0 ? 0 : 0) - z, z - 30.6 + 0.32 * Math.max(0, x + 1.6) * (y < 0 ? 1 : 0), Math.abs(x) - 3.3), paint: cloth('vest', { s: 0.6 }) });
  T.strap('vest edge', topF, [[-3.2, -0.6, H + 4.2], [-2.2, -2, H + 3.85], [-0.4, -2.4, H + 3.05], [1.6, -2.2, H + 2.25], [2.9, -0.8, H + 1.7]], { w: 0.2, t: 0.12, off: 0.2, m: 'vest', s: 0.8, seg: 16, sides: 5, skin: trunk });
  T.strap('vest neck', topF, [[-1.7, -1.2, 30.55], [-0.6, -2, 30.1], [1.0, -2.2, 29.75], [2.6, -1.4, 29.25]], { w: 0.18, t: 0.12, off: 0.2, m: 'vest', s: 0.8, seg: 12, sides: 5, skin: trunk });
  for (const i of [0, 1, 2]) { const t = i / 2; const c = [mix(-1.5, -1.05, t), -3.4, H + 8.6 - i * 1.7]; const q = onto(topF, c, [0, 1, 0], 0.32); T.tube(`vest stitch ${i}`, [add(q, [-0.5, 0.06, 0.25]), q, add(q, [0.5, 0, -0.25])], { r: 0.1, seg: 3, sides: 4, m: 'top', s: 0.4, skin: trunk }); }
  // two belts, one of them for show
  const hipF = T.garment('hipF', { build: false, lo: [-5, -4.2, H - 3], hi: [5, 4.4, H + 4], h: 0.24, add: [[ell([2.95, 2.1, 2.5], [0, 0.1, H + 0.6]), 0]] });
  T.ring('belt', hipF, { z: H + 0.95, w: 0.48, t: 0.2, off: 0.14, m: 'leather', s: 0.5, n: 20, sides: 4, skin: root }); T.ring('belt 2', hipF, { z: (a) => H - 0.35 - 0.75 * Math.sin((a - 20) / 57.3), w: 0.34, t: 0.16, off: 0.22, m: 'boot', s: 0.6, n: 20, sides: 4, skin: root });
  T.garment('buckle', { lo: [-1.3, -3.6, H - 0.2], hi: [1.3, -1.6, H + 2.1], h: 0.13, tris: 130, m: 'iron', skin: root, add: [[rbox([0.76, 0.22, 0.64], [0, -2.42, H + 0.95], 0.14), 0]], sub: [[rbox([0.4, 0.6, 0.3], [0, -2.8, H + 0.95], 0.08), 0.04]], paint: cloth('iron', { s: 0.75 }) });
  T.orb('orb1', [-1.75, -2.55, H - 0.55], 1.05, { out: [-0.3, -0.95, 0.12], metal: 'iron', gem: 'gem', skin: root }); T.orb('orb2', [1.85, -2.5, H - 0.75], 1.05, { out: [0.34, -0.94, 0.12], metal: 'copper', gem: 'gem2', skin: root });

  // ---- the coat, above the waist: open from collar to hem, broad lapels turned out on the lining
  const gap = (z) => 1.35 + 0.35 * ss(H + 4, H + 8, z);
  const C0 = [ell([3.05, 2.4, 3.2], [0, 0.2, H + 2.9]), 0]; const C1 = [ell([3.5, 2.5, 3.2], [0, 0.22, H + 7.1]), 1.8]; const C2 = [cone([-3.15, 0.35, P.shZ - 0.4], [3.15, 0.35, P.shZ - 0.4], 1.45), 1.6]; const topZ = H + 1.7;
  const coatW = T.near(['root', 'chest', 'neck', 'arm*', 'fore*']); const cuffAt = Object.fromEntries(SIDES.map((s) => [s, G.armAt(s, 1.28)]));
  const jf = T.garment('coat', { lo: [-9, -3.8, topZ - 0.6], hi: [9, 4.2, 32.4], h: 0.2, tris: 2500, m: 'coat', hollow: 0.42, whole: true, skin: coatW, crease: 1.1,
    add: [C0, C1, C2, ...SIDES.map((s) => [cone(J.shoulder[s], J.elbow[s], 1.5, 1.38), 1.1]), ...SIDES.map((s) => [cone(J.elbow[s], G.armAt(s, 1.4), 1.38, 1.46), 0.5]), [cone([0, 0.5, 29.8], [0, 0.5, 31.6], 2.0, 2.0), 0.8]],
    folds: (x, y, z) => { const e = J.elbow.L[2]; const arm = ss(4.2, 5.2, Math.abs(x)); const t = ss(e + 3.4, e - 0.3, z); return (1 - arm) * 0.1 * ss(H + 8, H + 3, z) * Math.sin(z * 1.9 + Math.abs(x) * 1.5 + Math.sin(y * 1.6)) + arm * (0.22 * t * Math.sin(z * 4.3 + y * 0.9 + Math.abs(x) * 0.8) + 0.06 * (1 - t) * Math.sin(z * 2.1 + y * 1.8)); },
    cut: (x, y, z) => { const s = x > 0 ? 'L' : 'R'; const d = G.lower(s); const e = cuffAt[s]; return Math.max(topZ - z, z - 31.0 - 0.25 * y, Math.min(gap(z) - Math.abs(x), -0.4 - y), Math.min((x - e[0]) * d[0] + (y - e[1]) * d[1] + (z - e[2]) * d[2], Math.abs(x) - 4.2)); },
    paint: (p, n, q) => { const inside = Math.abs(p[0]) < 3.2 && dot(n, [p[0], p[1] - 0.2, 0]) < -0.2; return cloth(inside ? 'lining' : 'coat', { s: inside ? 0.45 : 0.52 })(p, n, q); } });
  // lapels: rust, from the collar to a point on the breast
  for (const s of SIDES) { const o = sg(s); T.panel(`lapel ${s}`, jf, { lo: [o > 0 ? 0.8 : -4.4, -4, H + 4], hi: [o > 0 ? 4.4 : -0.8, 1.2, 31.6], h: 0.17, th: 0.3, tris: 200, m: 'lining', skin: T.near(['chest', 'neck']), paint: cloth('lining', { s: 0.62 }), cut: (x, y, z) => { const w = 1.65 * ss(H + 4.6, H + 8.2, z); return Math.max(gap(z) - 0.12 - o * x, o * x - gap(z) - w + 0.9 * ss(H + 8.4, H + 8.7, z) * ss(H + 9.4, H + 9.1, z), y + 0.3, H + 4.7 - z, z - 30.6); } }); }
  // the collar stands up at the back
  const ringOf = (r, z, rad, n = 18, from = 40, to = 320) => Array.from({ length: n }, (_, i) => { const at = (q) => { const a = mix(from, to, q / n) / 57.3; return [Math.sin(a) * r[0], 0.45 - Math.cos(a) * r[1], z(a)]; }; return [cone(at(i), at(i + 1), rad, rad), 0.1]; });
  const cz = (a) => 31.3 - 0.75 * Math.cos(a); { const f = []; for (const [i, q] of [0, 0.62, 1.24, 1.9].entries()) f.push(...ringOf([2.42 + 0.16 * i, 2.15 + 0.18 * i], (a) => cz(a) - 0.9 + q * 1.15 * (0.55 + 0.45 * ss(0.6, -0.6, Math.cos(a))), 0.4, 18));
    const cf = T.garment('collar', { lo: [-4, -3.4, 28.4], hi: [4, 4.4, 34.8], h: 0.18, tris: 500, m: 'coat', whole: true, skin: T.near(['chest', 'neck']), add: f, paint: cloth('coat', { s: 0.66 }) });
    T.panel('collar lining', cf, { lo: [-4, -3.4, 28.4], hi: [4, 4.4, 34.8], h: 0.18, th: 0.13, tris: 420, m: 'lining', whole: true, skin: T.near(['chest', 'neck']), paint: cloth('lining', { s: 0.6 }), cut: (x, y, z) => { const a2 = Math.atan2(x, -(y - 0.45)); return (Math.hypot(x / 2.42, (y - 0.45) / 2.15) - 1 - 0.085 * (z - cz(a2) + 0.9)) * 2.3 - 0.02; } }); }
  // shoulder straps with a stud, a storm flap across the back, a half belt
  for (const s of SIDES) { const o = sg(s); T.strap(`epaulette ${s}`, jf, [[o * 2.3, 0.4, 31.4], [o * 3.4, 0.4, 31], [o * 4.7, 0.4, 30.4]], { w: 0.62, t: 0.18, off: 0.16, m: 'coat', s: 0.8, seg: 6, skin: T.near(['chest', `arm${s}`]) }); T.ball(`epaulette stud ${s}`, onto(jf, [o * 3.1, 0.4, 35], [0, 0, -1], 0.24), 0.28, { m: 'brass', s: 0.6, out: [0, 0, 1], flat: 0.6, seg: 7, rings: 4, skin: chest }); }
  T.panel('storm flap', jf, { lo: [-5.4, 0, H + 5], hi: [5.4, 4, 31], th: 0.26, h: 0.2, tris: 420, m: 'coat', skin: coatW, paint: cloth('coat', { s: 0.76 }), cut: (x, y, z) => Math.max(H + 6.7 + 0.075 * x * x - z, 0.9 - y, z - 30.6, Math.abs(x) - 4.4) });
  T.ring('half belt', jf, { z: topZ + 0.55, from: 96, to: 264, n: 18, w: 0.6, t: 0.2, off: 0.1, m: 'coat', s: 0.5, sides: 5, skin: trunk }); for (const o of [1, -1]) T.ball(`half belt stud ${o}`, onto(jf, [o * 1.6, 8, topZ + 0.55], [0, -1, 0], 0.3), 0.36, { m: 'brass', s: 0.6, out: [o * 0.3, 1, 0], flat: 0.5, seg: 8, rings: 4, skin: trunk });
  T.line('coat seam', jf, [[0, 4, H + 6.2], [0, 4, H + 4], [0, 4, H + 2.6]], { m: 'coat', s: 0.2, w: 0.07, seg: 8, skin: trunk });

  // ---- the tails: two sheets with a vent behind, the lining on their inside
  const V = { top: topZ + 0.25, rx: [3.1, 6.8], ry: [2.42, 5.1], folds: 0.9, pw: 0.84, back: 1.7, openAt: 0.1 }; const hem = (a) => 6.6 - 1.6 * ss(0.2, -1, Math.cos(a / 57.3)) + 0.5 * Math.sin(a / 11);
  const tailL = G.skirt({ ...V, a0: 31, a1: 183, open: 8, hem, n: 6, ph: 0.4 }); const tailR = G.skirt({ ...V, a0: 177, a1: 329, open: 8, hem, n: 6, ph: 2.1 });
  const tailW = (s) => (p) => { const h = ss(topZ + 0.3, topZ - 4.5, p[2]); const a = Math.abs(Math.atan2(p[0], -(p[1] - 0.12)) * 57.3); const b = ss(72, 142, a); return [['root', 1 - h], [`tailF${s}`, h * (1 - b)], [`tailB${s}`, h * b]]; };
  for (const [s, at, inner] of [['L', tailL, 0], ['R', tailR, 1]]) { const w = tailW(s); const [a0, a1] = s === 'L' ? [31, 183] : [177, 329]; const ph = s === 'L' ? 0.4 : 2.1;
    K.sheet(`tail ${s}`, { nu: 44, nv: 20, at, thick: (u, v) => mix(0.34, 0.2, ss(0.92, 1, v)), tris: 860, out: (p) => [p[0], p[1], 0], rim: 0, ao: 0.4, whole: true, colour: 0.6, skin: w, paint: ({ u, v, back }) => { const a = mix(a0, a1, u); const f = Math.sin(a * 6 / 57.3 + ph); return back ? { m: 'lining', s: 0.56 - 0.08 * f * v } : { m: 'coat', s: 0.68 + 0.24 * f * v - 0.26 * ss(0.8, 1, v + 0.04 * Math.sin(a * 0.4)) }; } });
    G.band(`tail hem ${s}`, at, (t) => [t, 0.995], { w: 0.26, t: 0.32, lift: 0, m: 'coat', s: 0.42, n: 26, sides: 4, skin: w });
    // the front edge, turned out on the rust
    G.band(`tail edge ${s}`, at, (t) => [inner ? 0.975 : 0.025, mix(0.0, 0.985, t)], { w: (t) => mix(0.42, 0.62, t), t: 0.34, lift: 0.02, m: 'lining', s: 0.62, n: 15, sides: 5, skin: w });
    G.band(`tail vent ${s}`, at, (t) => [inner ? 0.01 : 0.99, mix(0.12, 0.985, t)], { w: 0.2, t: 0.3, lift: 0, m: 'coat', s: 0.46, n: 12, sides: 4, skin: w });
    // a pocket flap on each hip
    const pu = inner ? [0.6, 0.83] : [0.17, 0.4]; G.band(`pocket ${s}`, at, (t) => [mix(pu[0], pu[1], t), 0.23 + 0.02 * t], { w: 0.75, t: 0.16, lift: 0.22, m: 'coat', s: 0.76, n: 7, sides: 5, round: 0.35, skin: w }); }

  // ---- sleeves pushed up over the elbow, bare forearms
  for (const s of SIDES) { const o = sg(s); const d2 = G.lower(s); const end = cuffAt[s];
    T.cuff(`sleeve cuff ${s}`, add(end, mul(d2, -0.05)), d2, 1.42, { w: 0.5, t: 0.32, m: 'lining', s: 0.64, n: 16, sides: 6, wave: 0.08, skin: only(`fore${s}`) });
    G.forearm(s, { r: 0.9, tris: 260 });
    T.hand(s, { size: 1, curl: s === 'L' ? [0.5, 0.56, 0.62, 0.66] : [0.36, 0.44, 0.52, 0.58], tris: 460, ...(s === 'R' ? { paint: (p, n, { cav, ridge }) => (p[2] < 2.25 && !(p[0] > 0.95 && p[2] > 1.35) ? { m: 'top', s: 0.62 - 0.6 * cav + 0.3 * (ridge - 0.3) } : { m: 'skin', s: 0.8 - 0.7 * cav }) } : {}) });
  }
  T.cuff('glove R', G.armAt('R', 1.9), G.lower('R'), 0.82, { w: 0.42, t: 0.16, m: 'top', s: 0.7, n: 13, sides: 5, skin: only('foreR') });
  // ---- the field lens on the left wrist
  { const d = G.lower('L'); const O = unit(sub([0.62, -0.8, 0.1], mul(d, dot([0.62, -0.8, 0.1], d)))); const w = only('foreL'); const c = add(G.armAt('L', 1.66), mul(O, 1.2)); const Y = across(mul(d, -1), O); const X = cross(Y, O);
    for (const k of [1.5, 1.84]) T.cuff(`lens strap ${k}`, G.armAt('L', k), d, k < 1.6 ? 0.98 : 0.86, { w: 0.34, t: 0.2, m: 'leather', s: 0.54, n: 13, sides: 5, skin: w });
    T.ball('lens back', add(c, mul(O, -0.22)), 1.62, { m: 'iron', s: 0.5, out: O, flat: 0.28, seg: 16, rings: 5, skin: w });
    T.cuff('lens ring', c, O, 1.72, { w: 0.36, t: 0.32, m: 'iron', s: 0.66, n: 24, sides: 7, fwd: mul(d, -1), skin: w }); T.cuff('lens rim', add(c, mul(O, 0.3)), O, 1.46, { w: 0.13, t: 0.14, m: 'brass', s: 0.7, n: 22, sides: 5, fwd: mul(d, -1), skin: w });
    T.ball('lens glass', c, 1.44, { out: O, flat: 0.32, skin: w, seg: 16, rings: 8, ao: 0.1, paint: (q) => { const r = Math.hypot(q[0], q[1]); const u = 0.7 * q[0] + 0.7 * q[1]; return { m: 'glass', s: 0.3 + 0.24 * (1 - r) + (Math.abs(u - 0.28) < 0.17 ? 0.42 : 0) + (r > 0.86 ? -0.12 : 0), glow: 0.16 }; } });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.785; T.ball(`lens screw ${i}`, add(c, add(mul(X, Math.cos(a) * 1.76), add(mul(Y, Math.sin(a) * 1.76), mul(O, 0.22)))), 0.24, { m: 'brass', s: 0.65, out: O, seg: 6, rings: 4, skin: w }); } 
    // the focus lever
    T.tube('lens lever', [add(c, mul(X, 1.8)), add(c, add(mul(X, 2.35), mul(O, 0.12)))], { r: 0.17, seg: 2, sides: 5, m: 'brass', s: 0.6, skin: w }); T.ball('lens knob', add(c, add(mul(X, 2.45), mul(O, 0.12))), 0.28, { m: 'lace', s: 0.6, seg: 6, rings: 4, skin: w }); }
  // ---- the assay token
  { const tw = only('token'); const at = [0.12, -2.86, H + 5.9]; const over = topF; const cw = (p) => { const t = ss(TOKEN[2] + 0.6, TOKEN[2] - 1.6, p[2]); return [['chest', 1 - t], ['token', t]]; };
    for (const o of [1, -1]) T.strap(`token cord ${o}`, over, [[o * 1.35, -0.9, 30.9], [o * 1.05, -1.9, 29.6], [o * 0.42 + 0.1, -2.4, H + 7.9], [0.12, -2.4, H + 6.7]], { w: 0.1, t: 0.1, off: 0.42, m: 'leather', s: 0.4, seg: 12, sides: 5, skin: cw });
    T.cuff('token', at, [0, -1, 0.1], 0.62, { w: 0.15, t: 0.4, m: 'brass', s: 0.72, n: 20, sides: 6, round: 0.4, fwd: [0, 0, 1], skin: tw, paint: ({ side, top }) => ({ m: 'brass', s: 0.62 + 0.24 * Math.abs(side) - 0.14 * (Math.abs(top) < 0.5 ? 1 : 0) }) }); }

  // ---- slim trousers, a strap round the thigh, scuffed boots
  T.garment('trousers', { lo: [-4.8, -2.8, 5], hi: [4.8, 3.2, H + 2.2], h: 0.2, tris: 760, m: 'pants', crease: 1.1, add: [[ell([2.75, 1.95, 2.0], [0, 0.1, H + 0.2]), 0], ...SIDES.map((s) => [cone(J.hip[s], J.knee[s], 1.62, 1.2), 0.7]), ...SIDES.map((s) => [cone(J.knee[s], add(J.ankle[s], [0, 0, 2.6]), 1.16, 1.02), 0.4]), ...SIDES.map((s) => [ell([1.06, 1.12, 2.1], add(J.knee[s], [sg(s) * 0.1, 0.55, -2.7])), 0.8])],
    folds: (x, y, z) => 0.1 * Math.exp(-(((z - P.kneeZ) / 1.6) ** 2)) * Math.sin(z * 5 + y) + 0.07 * ss(H - 1, H - 4, z) * Math.sin(z * 2 + Math.abs(x) * 2), paint: cloth('pants', { s: 0.6 }) });
  { const c = add(J.hip.R, mul(sub(J.knee.R, J.hip.R), 0.42)); for (const i of [0, 1]) T.cuff(`thigh strap ${i}`, add(c, [0, 0, -i * 0.95]), sub(J.knee.R, J.hip.R), 1.52 - i * 0.05, { w: 0.24, t: 0.16, m: 'leather', s: 0.55, n: 14, sides: 5, skin: only('legR') }); }
  for (const s of SIDES) {
    const b = T.boot(s, { top: 7.2, r: 1.5, r0: 1.24, toe: 1.0, wide: 0.98, len: 1.04, tris: 520, m: 'boot', folds: (x, y, z) => 0.11 * ss(1.8, 3, z) * ss(6.6, 4.6, z) * Math.sin(z * 4.2 + y + sg(s)), paint: (p, n, q) => { const c = cloth('boot', { s: 0.52, ridge: 0.8 })(p, n, q); const scuff = p[1] < -2.7 && p[2] < 1.9 ? 0.26 : 0; return { ...c, s: c.s + scuff }; } });
    const w = (q) => b.place.p(q); const sk = only(`shin${s}`); T.cuff(`boot top ${s}`, w([0, 0.1, 7.05]), [0, 0, 1], 1.5, { w: 0.4, t: 0.24, m: 'boot', s: 0.42, n: 16, sides: 6, skin: sk });
    for (let i = 0; i < 5; i++) { const z = 2.3 + i * 0.86; const y = [-1.75, -1.32, -1.22, -1.24, -1.3][i]; const o = i % 2 ? 1 : -1; T.tube(`lace ${s}${i}`, [w([-0.62, y + 0.2, z - 0.16 * o]), w([0, y - 0.07, z]), w([0.62, y + 0.2, z + 0.16 * o])], { r: 0.14, seg: 4, sides: 5, m: 'lace', s: 0.66, skin: i ? sk : only(`foot${s}`) }); }
    T.cuff(`boot strap ${s}`, w([0, 0.1, 6.0]), [0, 0.1, 1], 1.46, { w: 0.26, t: 0.18, m: 'leather', s: 0.34, n: 14, sides: 5, skin: sk });
  }
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}
export const build = () => make();

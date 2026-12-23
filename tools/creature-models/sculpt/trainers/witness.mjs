// The Witness (Mirevale): the one who keeps asking why the light through the canopy is grey. Seventeen, off to walk every
// road with a device on their chest that remembers what the world forgets.
//
// Reads as: a wind-blown chestnut mop with one lock gone pale (the thinning took its colour), a sunset-orange scarf with two
// flying ends, a cream field jacket with teal shoulders and rolled sleeves, the Attestor (a brass lens) on the satchel strap,
// two orbs at the belt, cropped teal trousers, sturdy walking boots.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, SKIN, SIDES, add, cloth, cone, cross, ell, mix, mul, only, person, plan, rbox, rng, sg, spline, ss, sub, unit } from './_human.mjs';

export const P = plan({ head: 1.09 });
export const RAMPS = {
  ...BASE, skin: SKIN.fair,
  hair: [[0, '#2a130f'], [0.25, '#56281a'], [0.5, '#8a4526'], [0.75, '#bf7038'], [1, '#f0b066']],
  pale: [[0, '#7a6660'], [0.3, '#b8a290'], [0.6, '#e8d8bf'], [1, '#fff6e2']],
  iris: [[0, '#0d2b30'], [0.35, '#1f6f70'], [0.7, '#4fc0a8'], [1, '#c4f5d2']],
  cream: [[0, '#6a4c3e'], [0.28, '#a98a6c'], [0.55, '#dcc198'], [0.8, '#f6e3bd'], [1, '#fff3d8']],
  teal: [[0, '#0d2a30'], [0.3, '#17525a'], [0.55, '#25807f'], [0.8, '#48aa9f'], [1, '#93dcc6']],
  slate: [[0, '#141b30'], [0.3, '#27375a'], [0.55, '#3f5682'], [0.8, '#6680a8'], [1, '#a3b9d2']],
  navy: [[0, '#141625'], [0.4, '#2a3048'], [0.75, '#465070'], [1, '#7a86a6']],
  scarf: [[0, '#96290f'], [0.28, '#c94a18'], [0.55, '#ea6a22'], [0.8, '#ff9a3f'], [1, '#ffcf82']],
  copper: [[0, '#4a1f16'], [0.4, '#a4532c'], [0.7, '#db8c4e'], [1, '#ffd3a0']],
  gem: [[0, '#8a2f0c'], [0.5, '#f08a24'], [0.8, '#ffc65a'], [1, '#fff3c4']],
  gem2: [[0, '#0f4a5a'], [0.5, '#2fa8b8'], [0.8, '#7be4e0'], [1, '#e8fffb']],
  lens: [[0, '#0f3a4a'], [0.4, '#1f7f8c'], [0.75, '#6fdcd0'], [1, '#eafff6']],
  leaf: [[0, '#1f3f14'], [0.5, '#5c9a2c'], [1, '#c2e06a']],
  sock: [[0, '#6e5a58'], [0.5, '#cdbda6'], [1, '#fff6e6']],
};

export function make({ ramps = {} } = {}) {
  const RP = { ...RAMPS, ...ramps };
  const S = sculpture(RP); const T = person(S, P, RP); const { J } = P; const R = rng(11); const j = (a) => (R() * 2 - 1) * a;

  // ---- face
  T.head({ blush: 0.7, jaw: 0.96 });
  for (const s of SIDES) { T.eye(s, { shut: true }); T.brow(s, { tilt: 0.06, tone: 0.28 }); }
  T.mouth({ skew: 0.05 });
  for (const [x, z] of [[-2.0, -1.75], [-1.45, -1.95], [-2.45, -2.05], [1.5, -1.8], [2.05, -2.0], [2.5, -1.75], [0.35, -1.0], [-0.4, -1.15]]) T.fan(`freckle ${x}`, { cx: x, cz: z, n: 6, rings: 1, R: 0.4, lift: 0.035, joint: 'head', inside: (a, b) => Math.hypot(a - x, b - z) < 0.105, paint: () => ({ m: 'skin', s: 0.42 }) });

  // ---- hair: everything is blown to their left, the crown stands up, one pale lock in the fringe
  T.scalp({});
  const L = (n, path, o = {}) => T.lock(`hair ${n}`, { path, tone: j(0.05), ...o });
  // the back: three rows like shingles, the lowest flicking out over the scarf
  for (let i = 0; i < 9; i++) { const a = 100 + i * 20; L(`nape${i}`, [[a, 12, 0.1], [a + j(4), -16, 0.35], [a + 5 + j(5), -38, 0.7], [a + 10 + j(8), -52 + j(4), 1.7]], { W: 1.12, tone: -0.08 }); }
  for (let i = 0; i < 8; i++) { const a = 96 + i * 24; L(`mid${i}`, [[a, 44, 0.2], [a + 3, 18, 0.6], [a + 8 + j(6), -8, 1.0], [a + 16 + j(8), -24 + j(6), 2.0]], { W: 1.3 }); }
  for (let i = 0; i < 7; i++) { const a = 84 + i * 32; L(`top${i}`, [[a, 76, 0.3], [a + 4, 52, 0.95], [a + 10 + j(6), 26, 1.4], [a + 20 + j(8), 8 + j(6), 2.5]], { W: 1.42, tone: 0.04 }); }
  // the sides, in front of and over the ears
  for (const [o, a0] of [[1, 62], [-1, -62]]) for (let i = 0; i < 4; i++) { const a = a0 + o * i * 13; L(`side${o}${i}`, [[a, 40, 0.3], [a + 2, 16, 0.75], [a + o * 1 + 3, -8, 0.9], [a - o * 5 + 4, -27 + i * 3 + j(3), 1.0 + 0.25 * i]], { W: 0.98 }); }
  // the fringe: parted right of the middle, big soft hooks across the brow
  const F = [[-46, 6, -22, 1.0], [-30, 8, -4, 1.02], [-13, 11, 12, 1.05], [6, 14, 30, 1.1], [24, 16, 47, 1.05], [42, 12, 62, 0.95]];
  F.forEach(([a, z, b, w], i) => L(`fringe${i}`, [[-16 + i * 5, 74, 0.35], [mix(-16 + i * 5, a, 0.7), 50, 1.25], [a, 28, 1.25], [b - (i < 1 ? 26 : 6), z, 0.85]], { W: w * 1.14, tone: 0.03 + j(0.03), m: i === 2 ? 'pale' : 'hair', full: 0.42, seg: 14, tip: 1.9 }));
  L('pale2', [[24, 72, 0.5], [32, 50, 1.35], [45, 29, 1.45], [57, 13, 1.25]], { W: 0.42, m: 'pale', full: 0.4, seg: 12, T: 0.5 });
  // the crown: broad tufts rooted all over the top of the head, each lifting off the scalp and breaking over to the left
  for (const [i, [a, e, up, out, w, y]] of [[178, 40, 0.75, 2.3, 1.5, 0.9], [120, 50, 0.7, 2.5, 1.45, 0.5], [-150, 52, 1.0, 2.4, 1.5, 0.7], [-105, 48, 0.95, 2.0, 1.4, 0.35], [75, 62, 0.9, 2.7, 1.45, 0.1], [-60, 58, 1.25, 2.4, 1.5, -0.1], [150, 76, 1.35, 2.7, 1.5, 0.5], [-20, 66, 1.35, 2.7, 1.5, -0.35], [20, 84, 1.75, 2.9, 1.4, 0.05]].entries()) {
    const b = T.scalpAt(a, e, 0.15); const q = mul(sub(b.p, P.C), 1 / P.k); const n = b.n; const go = (r, s, z) => add(q, add(mul(n, r), [s, y * s * 0.4, z]));
    const side = unit(add(n, [-0.25, 0, 0.35]));
    L(`crown${i}`, [{ p: add(q, [-0.9, -y * 0.3, -0.35]), n: side }, { p: go(0.55, 0.1, 0.1), n: side }, { p: go(up, out * 0.45, 0.35), n: unit([-0.1, n[1] * 0.6, 1]) }, { p: go(up * 0.95, out * 0.85, 0.2), n: unit([0.3, n[1] * 0.6, 1]) }, { p: go(up * 0.6, out * 1.2, -0.25), n: unit([0.6, n[1] * 0.5, 0.8]) }], { W: w, T: 0.4, tone: 0.05, full: 0.4, seg: 12, root: 0.7, ring: 0.45 });
  }

  // ---- shirt: a dark high-necked top under the jacket
  const chestZ = P.hipZ + 7;
  T.garment('shirt', { lo: [-4.4, -3.2, 18], hi: [4.4, 3.2, 31], tris: 600, m: 'navy', skin: T.near(['root', 'chest', 'neck']),
    add: [[ell([2.55, 1.75, 2.6], [0, 0, 21.6]), 0], [ell([3.1, 1.95, 3.0], [0, 0.05, chestZ]), 1.5], [cone([-3, 0.35, 27.4], [3, 0.35, 27.4], 1.15), 1.2], [cone([0, 0.35, 28], [0, 0.15, 30.3], 1.55, 1.35), 0.8]], cut: (x, y, z) => z - 30.2 - 0.12 * y });

  // ---- jacket: cropped and boxy, open at the front, sleeves rolled above the elbow
  const sleeveEnd = {}; const sleeveDir = {};
  for (const s of SIDES) { sleeveDir[s] = unit(sub(J.elbow[s], J.shoulder[s])); sleeveEnd[s] = add(J.elbow[s], mul(sleeveDir[s], -0.55)); }
  const armCut = (x, y, z, at, d) => { const s = x > 0 ? 'L' : 'R'; const q = [x - at[s][0], y - at[s][1], z - at[s][2]]; return Math.min(q[0] * d[s][0] + q[1] * d[s][1] + q[2] * d[s][2], Math.abs(x) - 4.1); };
  const gap = (z) => 0.5 + 1.1 * ss(22, 28.6, z) - 0.25 * ss(21, 19, z);
  const jf = T.garment('jacket', {
    lo: [-8, -4, 18], hi: [8, 4, 30.4], h: 0.2, tris: 2100, m: 'cream', hollow: 0.42, skin: T.near(['root', 'chest', 'neck', 'arm*']), crease: 1.1,
    add: [[ell([3.35, 2.55, 3.4], [0, 0.15, 21.4]), 0], [ell([3.75, 2.55, 3.3], [0, 0.2, 25.8]), 2], [cone([-3.3, 0.35, P.shZ - 0.45], [3.3, 0.35, P.shZ - 0.45], 1.45), 1.6],
      ...SIDES.map((s) => [cone(J.shoulder[s], add(J.elbow[s], mul(sleeveDir[s], 0.6)), 1.55, 1.72), 1.2]), [cone([0, 0.5, 28], [0, 0.45, 30.2], 2.1, 2.2), 0.8]],
    folds: (x, y, z) => { const a = Math.abs(x); const arm = ss(4.4, 5.4, a); return 0.13 * arm * ss(27, 25.6, z) * Math.sin(z * 3.1 + a * 2.2 + y * 1.3) + 0.1 * (1 - arm) * ss(24, 20, z) * Math.sin(z * 2.6 + a * 1.4 + Math.sin(y * 1.7)) ; },
    cut: (x, y, z) => Math.max(19.15 + 0.12 * y - z, z - 29.1 - 0.35 * y, Math.min(gap(z) - Math.abs(x), -0.4 - y), armCut(x, y, z, sleeveEnd, sleeveDir)),
    paint: (p, n, q) => cloth('cream', { s: 0.74 })(p, n, q),
  });
  // teal yoke over the shoulders, coming to a point on the back and stopping at a clean line on the chest
  T.panel('yoke', jf, { lo: [-7, -3.6, 24.4], hi: [7, 3.8, 30], th: 0.22, tris: 1000, h: 0.16, m: 'teal', cut: (x, y, z) => Math.max((Math.abs(x) < 3.6 ? (y > 0 ? 25.0 + 0.46 * Math.abs(x) : 26.3 + 0.1 * Math.abs(x)) - z : (Math.abs(x) - J.shoulder.L[0]) * sleeveDir.L[0] + (y - J.shoulder.L[1]) * sleeveDir.L[1] + (z - J.shoulder.L[2]) * sleeveDir.L[2] - 0.9), Math.min(gap(z) + 0.05 - Math.abs(x), -0.4 - y)) });
  for (const o of [1, -1]) T.strap(`placket ${o}`, jf, [[o * 1.55, -2.0, 28.0], [o * 1.3, -2.6, 26], [o * 0.95, -2.7, 23], [o * 0.62, -2.5, 19.9]], { w: 0.2, t: 0.1, off: 0.03, m: 'teal', s: 0.62, seg: 14 });
  T.line('back seam', jf, [[0, 3, 24.6], [0, 3, 22], [0, 3, 20.2]], { m: 'cream', s: 0.28, w: 0.07, seg: 10 });
  // hem and front edges in teal, two chest pockets
  T.ring('hem', jf, { z: (a) => 19.65 - 0.12 * Math.cos(a / 57.3), from: 16, to: 344, n: 32, w: 0.36, t: 0.13, m: 'teal', s: 0.6 });
  for (const s of SIDES) {
    const o = sg(s);
    T.panel(`pocket ${s}`, jf, { lo: [o > 0 ? 0.8 : -3.4, -4, 21], hi: [o > 0 ? 3.4 : -0.8, 0, 24.6], th: 0.24, tris: 130, m: 'cream', paint: cloth('cream', { s: 0.68 }), cut: (x, y, z) => Math.max(Math.abs(o * x - 2.15) - 0.78, Math.abs(z - 22.6) - 0.95, y + 0.5) });
    T.panel(`flap ${s}`, jf, { lo: [o > 0 ? 0.8 : -3.6, -4, 22.4], hi: [o > 0 ? 3.6 : -0.8, 0, 24.6], th: 0.36, tris: 110, m: 'teal', cut: (x, y, z) => Math.max(Math.abs(o * x - 2.15) - 0.9, z - 23.75, 23.0 - z + 0.25 * Math.abs(o * x - 2.15) - 0.1, y + 0.5) });
    T.cuff(`cuff ${s}`, add(sleeveEnd[s], mul(sleeveDir[s], -0.1)), sleeveDir[s], 1.62, { w: 0.55, t: 0.26, m: 'teal', s: 0.62, skin: T.near([`arm${s}`]) });
  }

  // ---- arms, fingerless gloves
  for (const s of SIDES) {
    T.garment(`forearm ${s}`, { lo: [Math.min(sg(s) * 4.6, sg(s) * 9), -2.6, 16.6], hi: [Math.max(sg(s) * 4.6, sg(s) * 9), 2.8, 25], h: 0.18, tris: 320, m: 'skin', ao: 0.4, skin: T.near([`arm${s}`, `fore${s}`]),
      add: [[cone(add(J.elbow[s], mul(sleeveDir[s], -1.6)), J.elbow[s], 0.98, 0.9), 0], [cone(J.elbow[s], J.wrist[s], 0.92, 0.66), 0.4], [ell([0.95, 0.95, 1.5], add(J.elbow[s], mul(sub(J.wrist[s], J.elbow[s]), 0.28))), 0.6]],
      paint: (p, n, { cav }) => ({ m: 'skin', s: 0.76 - 0.6 * cav + 0.05 * n[2] }) });
    T.hand(s, { curl: [0.34, 0.42, 0.5, 0.56], paint: (p, n, { cav, ridge }) => (p[2] < 2.25 && !(p[0] > 0.95 && p[2] > 1.35) ? { m: 'leather', s: 0.6 - 0.6 * cav + 0.3 * (ridge - 0.3) } : { m: 'skin', s: 0.8 - 0.7 * cav }) });
    const d = unit(sub(J.wrist[s], J.elbow[s]));
    T.cuff(`glove ${s}`, add(J.wrist[s], mul(d, -0.45)), d, 0.8, { w: 0.42, t: 0.16, m: 'leather', s: 0.55, n: 14, skin: only(`fore${s}`) });
  }

  // ---- trousers: loose, gathered under the knee
  const tf = T.garment('trousers', { lo: [-5.6, -3.4, 7.2], hi: [5.6, 3.4, 21], h: 0.21, tris: 1800, m: 'slate', crease: 1.1,
    add: [[ell([3.05, 2.1, 2.1], [0, 0.1, 19.0]), 0], ...SIDES.map((s) => [cone(J.hip[s], add(J.knee[s], [0, 0, 0.6]), 1.95, 1.72), 1.0]), ...SIDES.map((s) => [ell([1.8, 1.75, 1.7], add(J.knee[s], [0, 0.1, -0.7])), 1.2]), ...SIDES.map((s) => [cone(add(J.knee[s], [0, 0.2, -1.6]), add(J.knee[s], [sg(s) * 0.08, 0.3, -3]), 1.35, 1.2), 0.5])],
    folds: (x, y, z) => { const a = Math.abs(x); return 0.17 * ss(13.8, 10.5, z) * Math.sin(z * 3.0 + Math.sin(a * 2 + y) * 1.5) + 0.1 * ss(12, 17, z) * Math.sin(z * 1.8 + a * 2.2 + y * 1.2); },
    cut: (x, y, z) => 7.9 - z, paint: cloth('slate', { s: 0.6, cav: 0.85 }) });
  T.panel('knee patch', tf, { lo: [-4.6, -3.6, 9.2], hi: [-0.6, 0, 13.6], th: 0.16, tris: 170, m: 'scarf', cut: (x, y, z) => Math.max(Math.abs(x + 2.45 + 0.06 * (z - 11)) - 1.02, Math.abs(z - 11.35 - 0.08 * x) - 1.05, y + 0.6), paint: cloth('scarf', { s: 0.56 }) });
  for (const s of SIDES) { const o = sg(s);
    T.panel(`cargo ${s}`, tf, { lo: [o > 0 ? 2 : -5.4, -2.4, 11.6], hi: [o > 0 ? 5.4 : -2, 2.8, 16.2], th: 0.34, tris: 150, m: 'slate', cut: (x, y, z) => Math.max(Math.abs(y - 0.25) - 1.15, Math.abs(z - 13.7) - 1.3, 2.6 - o * x), paint: cloth('slate', { s: 0.68 }) });
    T.panel(`cargo flap ${s}`, tf, { lo: [o > 0 ? 2 : -5.6, -2.6, 13.6], hi: [o > 0 ? 5.6 : -2, 3, 16.4], th: 0.48, tris: 120, m: 'slate', cut: (x, y, z) => Math.max(Math.abs(y - 0.25) - 1.3, z - 15.2, 14.45 - z, 2.6 - o * x), paint: cloth('slate', { s: 0.78 }) });
  }
  T.ring('belt', T.garment('hip', { build: false, lo: [-5, -4, 17], hi: [5, 4, 22], h: 0.25, add: [[ell([3.15, 2.2, 2.6], [0, 0.1, 19.2]), 0]] }), { z: 19.2, w: 0.42, t: 0.18, off: 0.16, m: 'leather', s: 0.6, skin: only('root') });
  T.M.push && T.ball('buckle', [0, -2.35, 19.2], 0.62, { m: 'brass', flat: 0.35, seg: 6, rings: 4, skin: only('root') });

  // ---- calves, socks, boots
  for (const s of SIDES) {
    const k = J.knee[s]; const a = J.ankle[s];
    T.garment(`calf ${s}`, { lo: [k[0] - 2, -2, 3.6], hi: [k[0] + 2.2, 2.4, 9], h: 0.19, tris: 220, m: 'sock', skin: T.near([`shin${s}`]), add: [[cone(add(k, [0, 0.35, -1.4]), add(a, [0, 0, 1.6]), 1.12, 1.4), 0]],
      paint: (p, n, { cav }) => ({ m: 'sock', s: 0.72 - 0.5 * cav + 0.08 * Math.sin(p[2] * 7) }) });
    const b = T.boot(s, { top: 5.7, r: 1.5, r0: 1.3, toe: 1.08, wide: 1.06, tris: 760, folds: (x, y, z) => 0.1 * ss(1.8, 3, z) * ss(5.4, 4, z) * Math.sin(z * 4.4 + y), paint: (p, n, q) => { const cap = p[1] < -2.55 && p[2] < 1.75; return cap ? { m: 'leather', s: 0.34 - 0.5 * q.cav + 0.2 * n[2] } : cloth('leather', { s: 0.6, ridge: 0.5 })(p, n, q); } });
    const w = (q) => b.place.p(q); const sk = only(`shin${s}`);
    T.cuff(`boot cuff ${s}`, w([0, 0.1, 5.55]), [0, 0, 1], 1.52, { w: 0.5, t: 0.24, m: 'cream', s: 0.7, skin: sk });
    for (let i = 0; i < 3; i++) { const z = 2.35 + i * 0.85; const y = [-1.72, -1.3, -1.28][i]; T.tube(`lace ${s}${i}`, [w([-0.6, y + 0.2, z]), w([0, y - 0.05, z + 0.1]), w([0.6, y + 0.2, z])], { r: 0.13, seg: 5, sides: 5, m: 'scarf', s: 0.65, skin: i ? sk : only(`foot${s}`) }); }
  }

  // ---- scarf: two fat turns and two ends that stream over the shoulder
  T.garment('scarf', { lo: [-4.4, -4.2, 27], hi: [4.4, 4.4, 32.2], h: 0.19, tris: 1100, m: 'scarf', skin: T.near(['chest', 'neck']), crease: 0.8,
    add: Array.from({ length: 20 }, (_, i) => { const at = (a, r, z) => [Math.sin(a) * r * 1.06, -Math.cos(a) * r * 0.98 + 0.25, z]; const a = (i / 20) * Math.PI * 2; const b = ((i + 1) / 20) * Math.PI * 2; const z = (q) => 28.75 + 0.55 * Math.cos(q + 2.6) - 0.35 * Math.max(0, Math.cos(q)); return [cone(at(a, 2.35, z(a)), at(b, 2.35, z(b)), 0.92), 0.12]; })
      .concat(Array.from({ length: 20 }, (_, i) => { const at = (a, r, z) => [Math.sin(a) * r, -Math.cos(a) * r * 0.95 + 0.3, z]; const a = (i / 20) * Math.PI * 2; const b = ((i + 1) / 20) * Math.PI * 2; const z = (q) => 29.85 + 0.4 * Math.cos(q - 2.2) - 0.35 * Math.max(0, Math.cos(q)); return [cone(at(a, 1.95, z(a)), at(b, 1.95, z(b)), 0.74), 0.1]; })),
    folds: (x, y, z) => 0.08 * Math.sin(Math.atan2(x, -y) * 7 + z * 2.4), paint: cloth('scarf', { s: 0.7, cav: 0.55 }) });
  T.garment('scarf core', { lo: [-3, -3, 27.6], hi: [3, 3.2, 30.6], h: 0.24, tris: 160, skin: T.near(['chest', 'neck']), add: [[ell([2.2, 2.1, 1.15], [0, 0.25, 29.2]), 0]], paint: () => ({ m: 'scarf', s: 0.34 }) });
  const tail = (n, pts, w, ph) => {
    const skin = (p, { t }) => { const a = ss(0.05, 0.35, t); const b = ss(0.4, 0.75, t); return [['chest', 1 - a], [`scarf${n}1`, a * (1 - b)], [`scarf${n}2`, a * b]]; };
    const up = (t) => unit([-0.25, 0.9, 0.35 + 0.3 * Math.sin(t * 5 + ph)]); const W = (t) => w * (0.62 + 0.45 * ss(0, 0.5, t));
    S.sweep(`scarf ${n}`, { pts, seg: 16, sides: 8, up, round: 0.45, ao: 0.4, skin, width: W, thick: 0.2, bump: (t, a) => 0.05 * Math.sin(a * 5 + t * 7), paint: ({ t, top, side }) => ({ m: 'scarf', s: 0.7 + 0.1 * top - 0.16 * Math.abs(side) ** 2 + 0.08 * Math.sin(t * 13 + ph + side * 2) }) });
    const band = (k, a, b) => S.sweep(`scarf ${n} band${k}`, { pts: Array.from({ length: 5 }, (_, i) => spline(pts, mix(a, b, i / 4))), seg: 3, sides: 8, up: (q) => up(mix(a, b, q)), round: 0.45, ao: 0.3, skin: (p, { t }) => skin(p, { t: mix(a, b, t) }), width: (q) => W(mix(a, b, q)) * 1.03 + 0.02, thick: 0.26, paint: ({ top }) => ({ m: 'cream', s: 0.76 + 0.1 * top }) });
    band(1, 0.8, 0.86); band(2, 0.9, 0.93);
    // the frayed end: six short tassels
    const e = spline(pts, 1); const d = unit(sub(e, spline(pts, 0.94))); const x = unit(cross(d, up(1)));
    for (let i = 0; i < 6; i++) { const q = add(e, mul(x, (i - 2.5) * W(1) * 0.34)); T.tube(`scarf ${n} fringe${i}`, [add(q, mul(d, -0.15)), add(q, mul(d, 0.55)), add(q, add(mul(d, 1.05 + 0.2 * j(1)), [0, 0, -0.15]))], { r: (t) => 0.17 * (1 - 0.6 * t), seg: 3, sides: 5, m: 'scarf', s: 0.72, skin: only(`scarf${n}2`) }); }
  };
  tail('A', [[1.6, 2.4, 29.2], [2.8, 4.0, 28.4], [4.6, 5.6, 26.6], [6.6, 6.8, 25.8], [8.8, 7.6, 24.0]], 1.15, 0);
  tail('B', [[0.6, 2.6, 29.0], [1.2, 4.2, 27.2], [2.4, 5.4, 24.6], [4.2, 6.2, 22.8], [5.4, 6.4, 20.0]], 1.05, 2);

  // ---- the strap, the satchel, the Attestor
  const over = T.garment('over', { build: false, lo: [-5.5, -4.6, 17], hi: [5.5, 5, 30.5], h: 0.24, add: [[ell([3.4, 2.6, 3.4], [0, 0.15, 21.4]), 0], [ell([3.8, 2.6, 3.3], [0, 0.2, 25.8]), 2], [cone([-3.6, 0.35, 27.55], [3.6, 0.35, 27.55], 1.55), 1.4]] });
  T.strap('strap front', over, [[2.7, -0.6, 29.2], [2.0, -2.6, 27], [0.3, -2.9, 24.4], [-1.8, -2.6, 21.6], [-3.3, -0.9, 19.4]], { w: 0.46, t: 0.13, off: 0.16, s: 0.56 });
  T.strap('strap back', over, [[2.7, -0.6, 29.2], [2.6, 1.8, 28.0], [0.6, 3.0, 25], [-1.8, 2.6, 21.6], [-3.3, 1.4, 19.4]], { w: 0.46, t: 0.13, off: 0.16, s: 0.56 });
  const bag = [unit([0.98, 0.2, 0]), unit([-0.2, 0.98, 0]), [0, 0, 1]]; const bagAt = [-4.2, 1.0, 17.4]; const hipW = only('bag');
  T.garment('satchel', { lo: [-6.6, -2.4, 14.6], hi: [-2, 4.4, 20.2], h: 0.17, tris: 380, m: 'leather', skin: hipW, add: [[rbox([0.95, 2.1, 1.75], bagAt, 0.55, bag), 0]], paint: cloth('leather', { s: 0.52, ridge: 0.6 }) });
  T.garment('satchel flap', { lo: [-6.9, -2.6, 15.6], hi: [-2, 4.6, 20.4], h: 0.16, tris: 320, m: 'leather', skin: hipW, add: [[rbox([1.13, 2.24, 1.8], add(bagAt, [0, 0, 0.14]), 0.6, bag), 0]], cut: (x, y, z) => 17.2 + 0.09 * (y - 1.4) ** 2 - z, paint: cloth('leather', { s: 0.68, ridge: 0.6 }) });
  T.ball('satchel stud', add(bagAt, [-1.2, -0.05, 0.05]), 0.4, { out: [-0.98, -0.2, 0], flat: 0.5, m: 'brass', skin: hipW });

  const at = [0.62, -3.25, 24.9]; const out = unit([0.12, -1, 0.2]); const skA = only('chest');
  T.cuff('attestor ring', at, out, 1.12, { w: 0.34, t: 0.3, m: 'brass', s: 0.62, n: 24, fwd: [0, 0, 1], skin: skA });
  T.ball('attestor lens', at, 1.0, { out, flat: 0.42, skin: skA, seg: 18, rings: 8, ao: 0.1, paint: (c) => { const r = Math.hypot(c[0], c[1]); return { m: 'lens', s: r > 0.72 ? 0.2 : 0.42 + 0.5 * Math.max(0, 0.7 * -c[0] + 0.7 * c[1]) + (r < 0.28 ? 0.35 : 0), glow: r < 0.7 ? 0.28 : 0 }; } });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; T.ball(`attestor lug${i}`, add(at, [Math.cos(a) * 1.35, 0.05, Math.sin(a) * 1.32]), 0.25, { m: 'brass', out, skin: skA, seg: 6, rings: 4 }); }

  for (const [i, [x, z, r]] of [[-2.35, 25.6, 40], [-2.0, 25.9, -5]].entries()) { const c = Math.cos(r / 57.3); const q = Math.sin(r / 57.3); S.sweep(`sprig ${i}`, { pts: [[x, -2.95, z], [x - 0.45 * q, -3.12, z + 0.5 * c], [x - 0.95 * q, -3.0, z + 1.1 * c]], seg: 6, sides: 4, up: [0, -1, 0.2], round: 0.3, caps: false, ao: 0.2, skin: skA, width: (t) => 0.36 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t)) + 0.01, thick: 0.1, paint: ({ side }) => ({ m: 'leaf', s: 0.6 + 0.25 * side }) }); }
  // ---- two orbs on the belt
  T.orb('orb1', [2.6, -1.95, 18.0], 1.15, { out: [0.62, -0.78, 0.1], skin: only('root') });
  T.orb('orb2', [3.75, 0.1, 17.8], 1.15, { out: [0.99, 0, 0.1], metal: 'steel', gem: 'gem2', skin: only('root') });
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}
export const build = () => make();

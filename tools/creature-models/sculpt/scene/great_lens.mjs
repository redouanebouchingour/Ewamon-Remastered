// The great lens of the Umbral Observatory: a mirror four metres across, ground flat until it sees nothing. It hangs on two trunnions in an iron
// yoke on a turntable. The joint `disc` (glass, brass ring, the iron cross behind it) turns about the trunnions: rotation.x 0 = upright,
// facing +Z; -PI / 2 = facing the sky, PI / 2 = the floor. The joint `yoke` turns the whole mount about the upright axis.
import { RAMPS, add, kit, mul, unit } from './_kit.mjs';

const U = 13;
const ramps = {
  ...RAMPS,
  mirror: [[0, '#0a1626'], [0.25, '#16384f'], [0.5, '#2f7488'], [0.72, '#7cc0c6'], [0.88, '#cdeee8'], [1, '#ffffff']],
  rim: [[0, '#2a8ea0'], [0.6, '#8ff0ea'], [1, '#f0fffa']],
  stone: [[0, '#26201c'], [0.3, '#4c4238'], [0.6, '#7c6e5c'], [0.85, '#a8987e'], [1, '#d2c2a0']],
};
const Z = 2.55;                                    // height of the trunnions (m)
const R0 = 1.86;                                   // radius of the glass

export function build() {
  const K = kit({ unit: U, ramps, gloss: { mirror: 1, rim: 1 } }); const V = (x, y, z) => [x * U, y * U, z * U]; const q = (list) => list.map(([a, b, ...o]) => [a * U, b * U, ...o]);
  // ---- the turntable: a stone drum, a brass track, an iron plate
  K.lathe('drum', { at: V(0, 0, 0), n: 28, m: 'stone', s: 0.55, prof: q([[1.12, 0, 0.35], [1.12, 0.14, 0.55], [1.07, 0.19, 0.85], [0.96, 0.2, 0.6], [0.94, 0.3, 0.5], [0.9, 0.33, 0.8], [0, 0.33, 0.55]]), paint: (a) => (Math.round((a / 6.2832) * 28) % 4 === 0 ? -0.16 : 0.05 * Math.sin(a * 5)) });
  K.lathe('track', { at: V(0, 0, 0.31), n: 28, m: 'brass', s: 0.6, sheen: 0.14, closed: true, prof: q([[0.72, 0, 0.4], [0.82, 0, 0.5], [0.82, 0.045, 0.85], [0.72, 0.045, 0.8]]) });
  K.joint('yoke', V(0, 0, 0.33)); K.on('yoke');
  K.lathe('plate', { at: V(0, 0, 0.35), n: 20, m: 'iron', s: 0.5, sheen: 0.08, prof: q([[0.86, 0, 0.35], [0.86, 0.05, 0.62], [0.8, 0.075, 0.75], [0.3, 0.075, 0.5], [0.26, 0.16, 0.6], [0, 0.18, 0.65]]) });
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; K.ball(`bolt ${i}`, { at: V(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0.425), r: 0.62, seg: 6, rings: 2, cut: 0, m: 'brass', s: 0.7 }); }
  // ---- the yoke: a riveted iron U, broad at its foot, its arms swelling into the bearings
  const X = 2.2; const arc = []; for (let i = 0; i <= 18; i++) { const t = i / 18; const a = Math.PI * (1 + t); arc.push([Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.62 * X, 0, Z - Math.abs(Math.sin(a)) ** 0.72 * (Z - 0.5)]); }
  const wide = (t) => 0.13 + 0.12 * Math.sin(Math.PI * t) ** 2;
  K.tube('yoke', arc.map((p) => V(...p)), { r: (t) => wide(t) * U, flat: 0.5, round: 0.35, seg: 34, sides: 8, m: 'iron', s: 0.5, up: (t, tan) => unit([tan[2], 0, -tan[0]]), paint: ({ side, top }) => 0.2 * Math.abs(side) ** 6 + 0.06 * top });
  for (const g of [-1, 1]) {
    K.lathe(`bearing ${g}`, { at: V(g * (X - 0.17), 0, Z), axis: [g, 0, 0], n: 16, m: 'brass', s: 0.6, sheen: 0.16, prof: q([[0.2, 0, 0.4], [0.25, 0.02, 0.6], [0.25, 0.3, 0.7], [0.19, 0.35, 0.9], [0.12, 0.35, 0.5], [0.1, 0.44, 0.7], [0, 0.46, 0.85]]) });
  }
  // the hand wheel on the right arm, with its worm
  { const c = V(X + 0.4, 0, Z); const ax = [1, 0, 0]; K.tube('axle', [V(X + 0.2, 0, Z), V(X + 0.46, 0, Z)], { r: 0.05 * U, seg: 1, sides: 7, m: 'iron', s: 0.6 }); K.lathe('wheel', { at: c, axis: ax, n: 20, m: 'brass', s: 0.62, sheen: 0.14, closed: true, prof: q([[0.3, -0.025, 0.45], [0.345, 0, 0.7], [0.3, 0.025, 0.85], [0.27, 0, 0.5]]) }); for (let i = 0; i < 3; i++) { const a = i * 1.047; K.tube(`spoke ${i}`, [add(c, mul([0, Math.cos(a), Math.sin(a)], 0.29 * U)), add(c, mul([0, Math.cos(a), Math.sin(a)], -0.29 * U))], { r: 0.026 * U, seg: 1, sides: 5, m: 'brass', s: 0.55 }); } K.tube('grip', [add(c, V(0, 0.2, 0.24)), add(c, V(0.16, 0.2, 0.24))], { r: 0.034 * U, seg: 2, sides: 6, m: 'oak', s: 0.6 }); }

  // ---- the disc
  K.joint('disc', V(0, 0, Z), { parent: 'yoke' }); K.on('disc');
  // the ring: a heavy brass moulding, notched like a clock's edge, with an inner bead that burns blue
  K.lathe('ring', { at: V(0, 0, Z), axis: [0, -1, 0], n: 56, m: 'brass', s: 0.58, sheen: 0.13, closed: true, prof: q([[1.84, -0.12, 0.3], [2.0, -0.12, 0.42], [2.04, -0.06, 0.62], [2.04, 0.05, 0.72], [1.99, 0.11, 0.95], [1.93, 0.115, 0.72], [1.9, 0.075, 0.45], [1.86, 0.07, 0.4]]) });
  K.lathe('rim', { at: V(0, 0, Z), axis: [0, -1, 0], n: 56, m: 'rim', s: 0.7, prof: q([[1.89, 0.06, 0.55, 'rim', 1], [1.865, 0.085, 0.95, 'rim', 1], [1.835, 0.06, 0.6, 'rim', 0.85]]) });
  const tick = []; for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; const d = [Math.cos(a), 0, Math.sin(a)]; const big = i % 6 === 0; tick.push({ p: add(V(0, -0.1165, Z), mul(d, 1.957 * U)), x: mul(d, (big ? 0.026 : 0.014) * U), y: mul([-d[2], 0, d[0]], (big ? 0.011 : 0.006) * U), n: [0, -1, 0], m: 'brass', s: 0.06 }); } K.strokes('ticks', tick, { m: 'brass' });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.262; const c = add(V(0, 0, Z), mul([Math.cos(a), 0, Math.sin(a)], 2.0 * U)); K.box(`clamp ${i}`, { at: c, half: [0.085 * U, 0.075 * U, 0.145 * U], r: 0.25, basis: [[Math.cos(a), 0, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)], [0, -1, 0]], m: 'iron', s: 0.55, edge: 0.24 }); }
  // the glass: nearly flat, a mirror of a sky that is not there: a tone from night at the foot to dusk at the top, three hard gleams across it
  const tone = (x, z) => { const k = Math.hypot(x, z); return 0.4 + 0.25 * z - 0.2 * k ** 5 + 0.05 * Math.cos(k * 9); }; const skin = (x, z, up) => ({ p: V(x * R0, -0.05 - 0.055 * (1 - x * x - z * z) - up, Z + z * R0), n: [x * 0.14, -1, z * 0.14], m: 'mirror', ao: 0.15 });
  { const v = []; const T = []; const rings = [0, 0.3, 0.55, 0.75, 0.9, 1]; const N = 40;
    for (const k of rings) for (let j = 0; j <= N; j++) { const a = (j / N) * Math.PI * 2; const x = k * Math.cos(a); const z = k * Math.sin(a); v.push({ ...skin(x, z, 0), s: tone(x, z) }); }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j; const b = a + N + 1; if (i > 0) T.push(a, b, a + 1); T.push(a + 1, b, b + 1); }
    K.mesh('glass', v, T); }
  for (const [i, [w0, w1, up]] of [[0.16, 0.4, 0.24], [0.47, 0.53, 0.2], [-0.42, -0.36, 0.13]].entries()) {                        // w: how far across the gleam's direction
    const d = [0.77, 0.638]; const v = []; const T = []; const N = 10;
    for (let j = 0; j <= N; j++) for (const w of [w0, w1]) { const l = Math.sqrt(0.985 - w * w) * (2 * j / N - 1); const x = d[0] * w - d[1] * l; const z = d[1] * w + d[0] * l; v.push({ ...skin(x, z, 0.004), s: tone(x, z) + up * (0.75 + 0.25 * (j / N)) }); }
    for (let j = 0; j < N; j++) { const a = j * 2; T.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    K.mesh(`gleam ${i}`, v, T, { ghost: true });
  }
  // behind it: a dished iron back, a cross of ribs to the trunnions, a boss
  K.lathe('back', { at: V(0, 0, Z), axis: [0, 1, 0], n: 32, m: 'iron', s: 0.4, sheen: 0.05, prof: q([[1.88, 0.06, 0.35], [1.4, 0.15, 0.46], [0.7, 0.21, 0.52], [0, 0.23, 0.55]]) });
  for (let i = 0; i < 4; i++) { const a = i * 0.785; const d = [Math.cos(a), 0, Math.sin(a)]; const P = (t) => add(V(0, 0.09 + 0.17 * (1 - t * t), Z), mul(d, t * 1.94 * U)); K.tube(`rib ${i}`, [P(-1), P(-0.6), P(0), P(0.6), P(1)], { r: 0.06 * U, seg: 8, sides: 5, m: i === 0 ? 'brass' : 'iron', s: 0.55 }); }
  K.lathe('boss', { at: V(0, 0.2, Z), axis: [0, 1, 0], n: 14, m: 'brass', s: 0.6, sheen: 0.15, prof: q([[0.34, 0, 0.4], [0.34, 0.07, 0.7], [0.24, 0.12, 0.9], [0.1, 0.13, 0.6], [0, 0.17, 0.85]]) });
  for (const g of [-1, 1]) K.lathe(`trunnion ${g}`, { at: V(g * 1.98, 0, Z), axis: [g, 0, 0], n: 12, m: 'iron', s: 0.6, sheen: 0.12, prof: q([[0.17, 0, 0.4], [0.17, 0.06, 0.75], [0.1, 0.07, 0.5], [0.1, 0.24, 0.6]]) });
  return K.finish({ aoGain: 0.55, cull: 0 });
}

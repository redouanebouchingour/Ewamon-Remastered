// The Grove-Stone: a man-high standing stone at Mirevale's north edge. In its face a brass noon meter (a glass bead on a bracket catches the
// noon light, the dial under it says how much) and beside it one groove with twenty notches, a year each: they get shorter, two-thirds
// of the first by the last. Moss and small stones at the foot. The hand of the dial is the joint `needle` (it turns about its own z, `rotateZ`).
import { RAMPS, add, cone, ell, field, frame, inFrame, kit, mix, mul, rbox, rng, ss, sub, unit } from './_kit.mjs';

const U = 22;
const ramps = {
  ...RAMPS,
  stone: [[0, '#2a2420'], [0.25, '#544a40'], [0.5, '#8a7c6a'], [0.75, '#b8a88c'], [1, '#e4d6b4']],
  moss: [[0, '#1c3214'], [0.35, '#3a5a20'], [0.65, '#61822e'], [0.88, '#8ca648'], [1, '#bcca7c']],
  face: [[0, '#8a6a46'], [0.5, '#e6cf9e'], [1, '#fff6dc']],
  red: [[0, '#5a1210'], [0.6, '#c8402a'], [1, '#ff9a78']],
};

export function build() {
  const K = kit({ unit: U, ramps }); const R = rng(3); const V = (x, y, z) => [x * U, y * U, z * U];
  // ---- the stone: broad at the foot, a sloping shoulder, the front dressed flat, the rest as it was found
  const f = field(V(-0.75, -0.6, -0.12), V(0.75, 0.6, 1.98), 0.72);
  f.add(cone(V(0, 0.02, 0.32), V(-0.03, 0.03, 1.42), 0.44 * U, 0.33 * U), 0);
  f.add(rbox([0.42 * U, 0.24 * U, 0.72 * U], V(0, 0.04, 0.66), 3.4), 5); f.add(ell([0.3 * U, 0.24 * U, 0.42 * U], V(-0.08, 0.03, 1.4)), 5); f.add(ell([0.5 * U, 0.4 * U, 0.3 * U], V(0.02, 0.03, 0.12)), 4);
  for (const [n, d] of [[[0, -1, 0.05], 0.235], [[0.93, -0.2, 0.34], 0.72], [[-0.95, -0.1, 0.14], 0.5], [[0.62, 0.1, 0.8], 1.38], [[-0.5, 0.2, 0.95], 1.68], [[0.5, 0.9, 0.1], 0.42], [[-0.6, 0.9, 0.2], 0.55], [[0.8, 0.7, -0.1], 0.46]]) {
    const u = unit(n); f.and({ d: (x, y, z) => x * u[0] + y * u[1] + z * u[2] - d * U }, 1.1);
  }
  f.warp(f.lo, f.hi, (x, y, z) => { const front = ss(-3.6, -4.9, y); return (0.42 * Math.sin(x * 0.42 + z * 0.21) * Math.sin(z * 0.37 + 1.7) * Math.sin(y * 0.5) + 0.1 * Math.sin(x * 0.9 + 2) * Math.sin(z * 0.8 + y * 0.6)) * (1 - 0.75 * front); });
  const mossy = (p, n) => ss(0.42, 0.62, (0.55 - p[2] / U) * 0.75 + 0.45 * n[2] + 0.16 * Math.sin(p[0] * 0.8 + 1) * Math.sin(p[1] * 0.7) + 0.12 * Math.sin(p[2] * 1.4 + p[0] * 0.5) + (p[1] > 0 ? 0.1 : 0));
  K.surface('stone', f, { tris: 1900, crease: 1.6, colour: 1.6, error: 0.03, paint: (p, n, { cav, ridge }) => (mossy(p, n) > 0.5 ? { m: 'moss', s: 0.62 + 0.2 * n[2] - 0.5 * cav + 0.16 * Math.sin(p[0] * 2.1 + p[2] * 1.7) } : { m: 'stone', s: 0.6 - 0.75 * cav + 0.3 * ridge + 0.14 * n[2] + 0.08 * Math.sin(p[0] * 0.6 + p[2] * 0.9) + 0.05 * Math.sin(p[2] * 3.1) }) });
  /** A point on the dressed face at (x, z) metres, and its frame: z out of the stone. */
  const on = (x, z, lift = 0.05) => { let p = V(x, -0.5, z); for (let i = 0; i < 40; i++) p[1] += Math.max(0.02, f.at(...p) * 0.9) * (f.at(...p) > 0.03 ? 1 : 0); const n = unit(add(mul(f.grad(...p, 2.5), 0.6), [0, -1, 0])); return { p: add(p, mul(n, lift)), n, B: frame(n, [1, 0, 0]) }; };
  /** A chisel cut from a to b on the face: a dark groove, its lower lip catching the light. */
  const cut = (list, a, b, w) => { const A = on(...a); const Z = on(...b); const d = sub(Z.p, A.p); const n = A.n; const side = unit([d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]]); const c = mul(add(A.p, Z.p), 0.5); const low = side[2] > 0 ? mul(side, -1) : side;
    list.push({ p: c, x: mul(d, 0.5), y: mul(side, w), n: add(n, mul(low, -0.5)), m: 'stone', s: 0.02 }, { p: add(add(c, mul(low, w * 1.35)), mul(n, 0.02)), x: mul(d, 0.5), y: mul(side, w * 0.45), n: add(n, [0, 0, 0.8]), m: 'stone', s: 0.78 }); };
  // ---- twenty years: one long groove, a notch per year, the last ones a third shorter
  const cuts = []; const gx = 0.255; for (let i = 0; i < 5; i++) cut(cuts, [gx, 0.34 + i * 0.178, 0.06], [gx + 0.004, 0.34 + (i + 1.03) * 0.178, 0.06], 0.17);
  for (let i = 0; i < 20; i++) { const z = 1.21 - i * 0.0435; const l = 0.165 * mix(1, 0.62, (i / 19) ** 1.3) * r(0.96, 1.04); cut(cuts, [gx - 0.012, z, 0.07], [gx - 0.012 - l, z + 0.012, 0.07], 0.19); }
  function r(a, b) { return a + (b - a) * R(); }
  // the Wardens' ring of leaves over the dial: seven short cuts in a fan
  for (let i = 0; i < 7; i++) { const a = -1.15 + i * 0.383; const c = [-0.05, 1.34]; cut(cuts, [c[0] + Math.sin(a) * 0.13, c[1] + Math.cos(a) * 0.13, 0.05], [c[0] + Math.sin(a) * (i % 2 ? 0.18 : 0.215), c[1] + Math.cos(a) * (i % 2 ? 0.18 : 0.215), 0.05], 0.17); }
  K.strokes('cuts', cuts, { m: 'stone' });

  // ---- the noon meter
  const D = on(-0.13, 0.93, 0); const B = D.B; const r0 = 0.2 * U; const at = (x, y, z) => inFrame(D.p, B, [x, y, z]);
  K.lathe('dial', { at: D.p, axis: B[2], fwd: B[0], n: 28, m: 'brass', s: 0.6, sheen: 0.12, prof: [[r0 * 1.1, -0.8, 0.3], [r0 * 1.12, 0.35, 0.5], [r0 * 1.06, 0.95, 0.85], [r0 * 0.95, 1.0, 0.95], [r0 * 0.88, 0.55, 0.45]] });
  K.lathe('face', { at: D.p, axis: B[2], fwd: B[0], n: 28, m: 'face', s: 0.78, prof: [[r0 * 0.9, 0.5, 0.62], [r0 * 0.62, 0.52, 0.86], [0, 0.54, 0.92]], paint: (a, l) => (l[1] < -r0 * 0.3 ? -0.1 : 0) });
  const ink = []; const angle = (u) => Math.PI * (1.2 - 1.4 * u);                                   // 0 .. 1 of the scale, left to right over the top
  for (let i = 0; i <= 12; i++) { const a = angle(i / 12); const big = i % 3 === 0; const d = [Math.cos(a), Math.sin(a), 0]; const l = big ? 0.62 : 0.36; ink.push({ p: at(d[0] * (r0 * 0.8 - l * 0.5), d[1] * (r0 * 0.8 - l * 0.5), 0.6), x: mul(add(mul(B[0], d[0]), mul(B[1], d[1])), l * 0.5), y: mul(add(mul(B[0], -d[1]), mul(B[1], d[0])), big ? 0.11 : 0.07), n: B[2], m: 'ink', s: 0.25 }); }
  // the red mark: what the noon should be
  { const a = angle(1); const d = [Math.cos(a), Math.sin(a), 0]; ink.push({ p: at(d[0] * r0 * 0.62, d[1] * r0 * 0.62, 0.62), x: mul(add(mul(B[0], d[0]), mul(B[1], d[1])), 0.55), y: mul(add(mul(B[0], -d[1]), mul(B[1], d[0])), 0.2), n: B[2], m: 'red', s: 0.7 }); }
  K.strokes('scale', ink, { m: 'ink' });
  for (let i = 0; i < 4; i++) { const a = 0.785 + i * 1.571; K.ball(`rivet ${i}`, { at: at(Math.cos(a) * r0 * 1.27, Math.sin(a) * r0 * 1.27, 0), r: [0.36, 0.36, 0.3], axis: B[2], seg: 7, rings: 3, cut: 0, m: 'brass', s: 0.72 }); K.box(`ear ${i}`, { at: at(Math.cos(a) * r0 * 1.16, Math.sin(a) * r0 * 1.16, 0.02), half: [0.62, 0.5, 0.16], r: 0.1, basis: frame(B[2], add(mul(B[0], Math.cos(a)), mul(B[1], Math.sin(a)))), m: 'brass', s: 0.5, skip: '-z' }); }
  // the bead of glass over it, on a bracket, and the pipe that leads its light into the dial
  const g = at(0, r0 * 1.62, 1.9); K.tube('arm', [at(0, r0 * 1.02, 0.3), at(0, r0 * 1.3, 0.7), at(0, r0 * 1.48, 1.2)], { r: 0.26, seg: 5, sides: 7, m: 'brass', s: 0.6 });
  K.lathe('cup', { at: g, axis: unit(add(mul(B[1], 0.75), mul(B[2], 0.65))), n: 14, m: 'brass', s: 0.6, sheen: 0.14, prof: [[0.2, -1.05, 0.4], [0.75, -0.7, 0.5], [1.12, -0.1, 0.62], [1.16, 0.18, 0.95], [0.98, 0.2, 0.7], [0.9, 0, 0.3]] });
  K.ball('bead', { at: g, r: 0.95, axis: unit(add(mul(B[1], 0.75), mul(B[2], 0.65))), seg: 14, rings: 7, m: 'glass', paint: (c) => ({ m: 'glass', s: 0.42 + 0.3 * c[2] + (Math.hypot(c[0] - 0.35, c[1] + 0.3) < 0.36 ? 0.35 : 0), glow: 0.22 }) });
  // the hand, at two-thirds
  K.joint('needle', at(0, 0, 0.8), { basis: [B[0], mul(B[2], -1), B[1]] }); K.on('needle');
  { const a = angle(0.66); const d = [Math.cos(a), Math.sin(a), 0]; const q = [-d[1], d[0], 0]; const P = (k, w, z) => at(d[0] * k + q[0] * w, d[1] * k + q[1] * w, z); const v = [P(-1.1, 0, 0.75), P(0, 0.34, 0.78), P(0, -0.34, 0.78), P(r0 * 0.74, 0, 0.8), P(0, 0, 1.0)].map((p, i) => ({ p, n: B[2], m: 'red', s: i === 4 ? 0.8 : 0.5, ao: 0.2 })); K.mesh('hand', v, [0, 1, 4, 1, 3, 4, 3, 2, 4, 2, 0, 4]); }
  K.lathe('pin', { at: at(0, 0, 0.6), axis: B[2], n: 10, m: 'brass', s: 0.75, prof: [[0.42, 0, 0.5], [0.42, 0.45, 0.7], [0, 0.62, 0.95]] });
  K.on('body');

  // ---- the foot: cushions of moss, a few stones, blades of grass
  const c = field(V(-0.95, -0.85, -0.12), V(0.95, 0.75, 0.45), 0.8);
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + r(-0.1, 0.1); const x = Math.cos(a) * r(0.42, 0.6); const y = Math.sin(a) * r(0.3, 0.46) + 0.02; const q = r(0.09, 0.17); c.add(ell([q * U * 1.15, q * U, q * U * r(0.45, 0.75)], V(x, y, 0.01)), 1.2); }
  K.surface('cushions', c, { tris: 620, crease: 1.4, paint: (p, n, { cav }) => ({ m: 'moss', s: 0.56 - 0.5 * cav + 0.28 * n[2] + 0.12 * Math.sin(p[0] * 1.7) * Math.sin(p[1] * 1.9) }), keep: (p) => p[2] > -0.4 });
  for (const [i, [x, y, s]] of [[-0.6, -0.42, 0.13], [0.52, -0.5, 0.1], [0.72, -0.18, 0.15], [-0.38, -0.58, 0.07], [0.3, 0.5, 0.12]].entries()) K.ball(`pebble ${i}`, { at: V(x, y, s * 0.35), r: [s * U, s * U * 0.8, s * U * 0.62], fwd: [Math.cos(i * 2), Math.sin(i * 2), 0], seg: 8, rings: 5, m: 'stone', s: 0.6, paint: (q) => 0.22 * q[2] + 0.08 * Math.sin(q[0] * 5 + i) });
  const v = []; const T = [];
  for (let i = 0; i < 70; i++) { const a = r(0, 6.283); const o = V(Math.cos(a) * r(0.5, 0.74), Math.sin(a) * r(0.38, 0.62), 0); const q = [Math.cos(a) * 0.5 + r(-0.4, 0.4), Math.sin(a) * 0.5 + r(-0.4, 0.4), 0]; const h = r(0.12, 0.3) * U; const w = unit([-q[1], q[0], 0]); const b = v.length; const n = unit([q[0] * 0.4, q[1] * 0.4 - 0.2, 0.7]); const s = r(0.3, 0.5);
    v.push({ p: sub(o, mul(w, 0.3)), n, m: 'moss', s }, { p: add(o, mul(w, 0.3)), n, m: 'moss', s }, { p: add(add(o, mul(q, h * 0.18)), [0, 0, h * 0.6]), n, m: 'moss', s: s + 0.25 }, { p: add(add(o, mul(q, h * 0.55)), [0, 0, h]), n, m: 'moss', s: s + 0.48 }); T.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  K.mesh('grass', v, T, { whole: true });
  return K.finish({ aoGain: 0.7 });
}

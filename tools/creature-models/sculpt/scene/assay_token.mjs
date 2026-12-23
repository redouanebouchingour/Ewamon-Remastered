// The Provision's assay token: a flat brass disc with a hole through it, the eye, on a grey cord. Upright, its face to the front; the origin is the
// middle of the disc. The cord is the joint `cord` (it hangs the disc, or lies beside it on a page); lay the token down by turning the
// whole piece about x.
import { RAMPS, add, kit, mul, rng } from './_kit.mjs';

const U = 480; const cm = U / 100;

export function build() {
  const K = kit({ unit: U, ramps: { ...RAMPS, cord: [[0, '#2c2824'], [0.4, '#5e564e'], [0.75, '#948a7c'], [1, '#c8beac']] } }); const R = rng(2); const q = (l) => l.map(([a, b, ...o]) => [a * cm, b * cm, ...o]); const V = (x, y, z) => [x * cm, y * cm, z * cm]; const N = [0, -1, 0];
  // ---- the disc: a raised rim, a milled field, a second rim round the hole; the same on the back
  K.lathe('disc', { at: V(0, 0, 0), axis: N, n: 28, m: 'brass', s: 0.6, sheen: 0.12, closed: true, paint: (a, l, n) => (Math.abs(n[2]) > 0.5 ? 0.05 * Math.sin(a * 11 + l[0]) + 0.04 * Math.sin(a * 5 + 1) : 0),
    prof: q([[0.95, -0.24, 0.3], [1.3, -0.26, 0.7], [1.45, -0.16, 0.42], [2.9, -0.16, 0.55], [3.05, -0.28, 0.85], [3.4, -0.26, 0.75], [3.52, -0.12, 0.5], [3.52, 0.12, 0.62], [3.4, 0.26, 0.92], [3.05, 0.28, 0.9], [2.9, 0.16, 0.42], [1.45, 0.16, 0.55], [1.3, 0.26, 0.92], [0.95, 0.24, 0.8]]) });
  // the stamp: sixteen rays round the eye, scratches of twelve years
  const cuts = []; for (const g of [1, -1]) for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832; const d = [Math.cos(a), 0, Math.sin(a)]; const l = i % 2 ? 0.24 : 0.46; const m = i % 2 ? 2.4 : 2.18; cuts.push({ p: add(mul(d, m * cm), V(0, -g * 0.168, 0)), x: mul(d, l * cm), y: mul([-d[2], 0, d[0]], 0.075 * cm), n: [0, -g, 0], m: 'brass', s: 0.1 }, { p: add(add(mul(d, m * cm), mul([-d[2], 0, d[0]], 0.11 * cm)), V(0, -g * 0.17, 0)), x: mul(d, l * cm), y: mul([-d[2], 0, d[0]], 0.035 * cm), n: [0, -g, 0], m: 'brass', s: 1 }); }
  for (let i = 0; i < 9; i++) { const a = R() * 6.28; const d = [Math.cos(a), 0, Math.sin(a)]; const b = R() * 6.28; cuts.push({ p: add(mul(d, (1.7 + R()) * cm), V(0, -0.172, 0)), x: mul([Math.cos(b), 0, Math.sin(b)], (0.2 + 0.3 * R()) * cm), y: mul([-Math.sin(b), 0, Math.cos(b)], 0.018 * cm), n: N, m: 'brass', s: 0.96 }); }
  K.strokes('stamp', cuts, { m: 'brass', ao: 0.2 });
  // the lug the cord runs through
  const lug = []; for (let i = 0; i <= 12; i++) { const a = (i / 11) * 6.2832; lug.push(V(0, Math.cos(a) * 0.42, 3.86 + Math.sin(a) * 0.42)); } K.tube('lug', lug, { r: 0.15 * cm, seg: 14, sides: 6, m: 'brass', s: 0.68, caps: false });
  // ---- the cord: two strands twisted into one, a knot, a long drop
  K.joint('cord', V(0, 0, 4.0)); K.on('cord');
  const twist = ({ t, a }) => 0.2 * Math.sin(a * 2 + t * 150);
  for (const g of [-1, 1]) K.tube(`cord ${g}`, [V(0, 0, 4.0), V(g * 0.16, 0, 4.6), V(g * 0.2, 0, 5.4), V(g * 1.5, 0.05, 8.4), V(g * 2.7, 0, 12.8), V(g * 2.3, -0.05, 17.4), V(g * 0.9, 0, 20.2), V(0, 0, 20.7)], { r: 0.16 * cm, seg: 22, sides: 5, m: 'cord', s: 0.58, caps: false, paint: twist });
  K.ball('knot', { at: V(0, 0, 5.15), r: [0.52 * cm, 0.42 * cm, 0.42 * cm], seg: 10, rings: 6, m: 'cord', s: 0.6, paint: (c) => 0.22 * Math.sin(Math.atan2(c[1], c[0]) * 2 + c[2] * 6) });
  return K.finish({ aoGain: 0.45 });
}

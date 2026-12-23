// Sacks of grain from the Provision: seven, stacked as carriers stack them, stuffed hard, tied with cord, the office's eye stamped on some. One at
// the front stands open and full to the brim.
import { RAMPS, add, cone, cross, ell, field, inFrame, kit, mix, mul, rbox, rng, ss, sub, unit } from './_kit.mjs';

const U = 28;
const ramps = {
  ...RAMPS,
  jute: [[0, '#3e2612'], [0.28, '#744c26'], [0.55, '#a87c44'], [0.8, '#cfa668'], [1, '#ecd09a']],
  cord: [[0, '#3c2412'], [0.5, '#8a5a2c'], [1, '#d8a860']],
  stamp: [[0, '#20405a'], [1, '#5a86a0']],
  grain: [[0, '#7a3e0a'], [0.4, '#c87c1c'], [0.75, '#f0ac38'], [1, '#ffdc86']],
};
const turnZ = (a) => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]];

export function build() {
  const K = kit({ unit: U, ramps }); const R = rng(12); const r = (a, b) => a + (b - a) * R(); const V = (x, y, z) => [x * U, y * U, z * U];
  const stampAt = (put, k) => { const list = []; const N = 14; for (let i = 0; i < N; i++) { const a = (i / N) * 6.283; const b = ((i + 1) / N) * 6.283; const A = put(Math.cos(a) * 1.9 * k, Math.sin(a) * 1.9 * k); const B = put(Math.cos(b) * 1.9 * k, Math.sin(b) * 1.9 * k); const d = sub(B.p, A.p); const y = unit(cross(A.n, d)); list.push({ p: mul(add(A.p, B.p), 0.5), x: mul(d, 0.56), y: mul(y, 0.24 * k), n: A.n, m: 'stamp', s: 0.45 + 0.3 * R() }); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; const A = put(Math.cos(a) * 0.42 * k, Math.sin(a) * 0.42 * k); const B = put(Math.cos(a) * 0.95 * k, Math.sin(a) * 0.95 * k); const d = sub(B.p, A.p); list.push({ p: mul(add(A.p, B.p), 0.5), x: mul(d, 0.5), y: mul(unit(cross(A.n, d)), 0.24 * k), n: A.n, m: 'stamp', s: 0.4 + 0.3 * R() }); }
    K.strokes('stamp', list, { m: 'stamp', ao: 0.4 }); };
  /** A lying sack: built along x (its tied neck at +x), then turned by `a` and set down at `at`; `sag` how far it hangs over what is under it. */
  const lying = (id, at, a, { l = 0.4, w = 0.235, h = 0.145, tone = 0, stamp = false, sag = 0, roll = 0 }) => {
    const L = l * U; const W = w * U; const H = h * U; const f = field([-L * 1.3, -W * 1.35, -H * 1.5], [L * 1.75, W * 1.35, H * 1.5], 0.62);
    f.add(rbox([L * 0.86, W * 0.86, H * 0.84], [0, 0, 0], H * 0.8), 0); f.add(ell([L * 1.02, W * 1.02, H * 1.02], [0, 0, 0]), 2.6);
    f.add(cone([L * 0.8, 0, 0.1 * H], [L * 1.16, 0, 0.12 * H], H * 0.62, H * 0.2), 1.6); f.add(cone([L * 1.17, 0, 0.12 * H], [L * 1.42, 0, 0.3 * H], H * 0.2, H * 0.48), 0.7);
    for (const g of [1, -1]) f.add(ell([1.6, 1.3, 1.3], [-L * 0.93, g * W * 0.78, -0.1 * H]), 1.2);                                            // the sewn corners
    const k0 = r(0, 6); f.warp(f.lo, f.hi, (x, y, z) => { const neck = ss(L * 0.35, L * 1.0, x); return 0.42 * neck * Math.sin(Math.atan2(z, y) * 9 + x * 0.1) + 0.24 * Math.sin(x * 0.5 + k0) * Math.sin(y * 0.55 + z * 0.4) + 0.16 * Math.sin(x * 1.1 + y * 0.8 + k0); });
    const B = turnZ(a); const place = { p: (p) => { const q = inFrame(at, B, [p[0], p[1] * Math.cos(roll) - p[2] * Math.sin(roll), p[2] * Math.cos(roll) + p[1] * Math.sin(roll)]); return [q[0], q[1], q[2] - sag * Math.max(0, Math.abs(p[0]) / L - 0.55) * 4]; }, n: (n) => inFrame([0, 0, 0], B, [n[0], n[1] * Math.cos(roll) - n[2] * Math.sin(roll), n[2] * Math.cos(roll) + n[1] * Math.sin(roll)]), mirrored: false };
    K.surface(`sack ${id}`, f, { tris: 640, crease: 1.7, colour: 0.9, place, paint: (p, n, { cav, ridge }) => { const seam = Math.abs(Math.abs(p[1]) - W * 0.97) < 0.5 && Math.abs(p[2]) < 0.8 ? -0.12 : 0; return { m: 'jute', s: 0.62 + tone - 0.62 * cav + 0.26 * ridge + 0.1 * n[2] + 0.05 * Math.sin(p[0] * 1.4) * Math.sin(p[1] * 1.6) + seam }; } });
    const cord = []; for (let i = 0; i <= 10; i++) { const q = (i / 10) * 6.283; cord.push(place.p([L * 1.16 + 0.12 * Math.sin(q * 2), Math.cos(q) * H * 0.3, 0.12 * H + Math.sin(q) * H * 0.3])); } K.tube(`cord ${id}`, cord, { r: 0.3, seg: 12, sides: 4, m: 'cord', s: 0.55, caps: false });
    for (const g of [1, -1]) K.tube(`tail ${id}${g}`, [place.p([L * 1.17, g * 0.2, H * 0.42]), place.p([L * 1.22, g * 1.2, H * 0.3]), place.p([L * 1.2, g * 2.0, -H * 0.3])], { r: 0.18, seg: 3, sides: 4, m: 'cord', s: 0.6 });
    if (stamp) stampAt((x, y) => { const p = [x * 1.1 - 1, y, H]; for (let i = 0; i < 12; i++) p[2] -= f.at(...p) * 0.8; const n = f.grad(...p, 1.5); return { p: place.p(add(p, mul(n, 0.09))), n: place.n(n) }; }, 1.55);
  };
  lying('a', V(-0.4, 0.12, 0.145), 0.06, { tone: 0.02 });
  lying('b', V(0.42, 0.2, 0.15), Math.PI + 0.1, { tone: -0.06, h: 0.15 });
  lying('c', V(-0.02, -0.3, 0.14), Math.PI - 0.12, { tone: 0.06, l: 0.42, stamp: true });
  lying('d', V(-0.24, -0.02, 0.405), 0.24, { tone: -0.03, sag: 0.9, stamp: true });
  lying('e', V(0.36, 0.1, 0.41), Math.PI - 0.2, { tone: 0.05, sag: 0.9 });
  lying('f', V(0.04, 0.05, 0.66), 0.42, { tone: 0.0, sag: 1.2, h: 0.15, stamp: true });
  // ---- the open one, standing: a rolled hem, grain heaped in it, a scoop
  { const o = V(0.69, -0.36, 0); const f = field([-9, -9, -1], [9, 9, 19], 0.6); const H = 14.4;
    f.add(cone([0, 0, 5], [0.2, 0, 10], 6.0, 5.3), 0); f.add(ell([6.6, 6.2, 4], [0, 0, 3.4]), 2.4); f.add(cone([0.2, 0, 10], [0.2, 0, 13], 5.2, 5.2), 1); f.and({ d: (_x, _y, z) => z - H }, 0.4); f.and({ d: (_x, _y, z) => -z }, 1.2);
    f.sub(cone([0.2, 0, 14.6], [0.2, 0, 20], 4.0, 4.4), 0.3); for (const g of [1, -1]) f.add(ell([1.5, 1.2, 1.3], [g * 6, -1, 0.9]), 1);
    f.warp(f.lo, f.hi, (x, y, z) => 0.3 * ss(6, 13, z) * Math.sin(Math.atan2(y, x) * 8 + z * 0.12) + 0.26 * Math.sin(z * 0.55 + x * 0.3) * Math.sin(Math.atan2(y, x) * 3 + 1));
    const place = { p: (p) => add(o, p), n: (n) => n, mirrored: false };
    K.surface('open sack', f, { tris: 760, crease: 1.7, colour: 0.9, place, paint: (p, n, { cav, ridge }) => ({ m: 'jute', s: 0.62 - 0.6 * cav + 0.26 * ridge + 0.1 * n[2] + 0.05 * Math.sin(p[2] * 1.3) }) });
    const hem = []; for (let i = 0; i <= 17; i++) { const a = (i / 16) * 6.283; hem.push(add(o, [0.2 + Math.cos(a) * (5.0 + 0.25 * Math.sin(a * 5)), Math.sin(a) * (5.0 + 0.25 * Math.sin(a * 4)), H - 0.2 + 0.3 * Math.sin(a * 3)])); } K.tube('hem', hem, { r: 0.85, seg: 30, sides: 6, m: 'jute', s: 0.7, caps: false, paint: ({ t }) => 0.08 * Math.sin(t * 60) });
    K.ball('heap', { at: add(o, [0.2, 0, H - 0.9]), r: [4.8, 4.8, 2.7], seg: 16, rings: 5, cut: 0, m: 'grain', s: 0.62, paint: (c) => 0.16 * Math.sin(c[0] * 17 + c[1] * 9) * Math.sin(c[1] * 19 - c[0] * 5) + 0.1 * c[2] });
    for (let i = 0; i < 34; i++) { const a = r(0, 6.283); const k = Math.sqrt(R()) * 4.0; const spill = i > 27; const p = spill ? add(o, [r(-7.5, -1), r(-9.5, -7.4), 0.25]) : add(o, [0.2 + Math.cos(a) * k, Math.sin(a) * k, H - 0.75 + 2.7 * Math.sqrt(Math.max(0, 1 - (k / 4.7) ** 2))]); K.ball(`corn ${i}`, { at: p, r: [0.24, 0.24, 0.52], axis: [r(-1, 1), r(-1, 1), 0.3], seg: 4, rings: 2, m: 'grain', s: r(0.6, 0.95) }); }
    stampAt((x, y) => { const p = [x, -8, y * 1.05 + 6]; for (let i = 0; i < 14; i++) p[1] += f.at(...p) * 0.8; const n = f.grad(...p, 1.5); return { p: place.p(add(p, mul(n, 0.09))), n }; }, 1.35);
  }
  void mix;
  return K.finish({ aoGain: 0.72, lift: 0.16 });
}

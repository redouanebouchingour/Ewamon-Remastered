// The Bloom Badge (Verdant): five leaves of green enamel that make a flower round a brass heart, and under it the two roots that held.
import { RIM, T, any, bench, inset, path } from './_badge.mjs';

const C = 4.3; const turn = (i) => ((90 + 72 * i) * Math.PI) / 180;
const LEAF = [[0.2, -0.3], [0.95, -0.86], [1.8, -0.98], [2.6, -0.56], [3.4, 0, 1], [2.6, 0.56], [1.8, 0.98], [0.95, 0.86], [0.2, 0.3]];

export function build() {
  const B = bench({ bow: (x, z) => 0.05 * Math.min(9, x * x + (z - C) ** 2), gloss: { leaf: 0.85, bud: 0.7 }, ramps: { leaf: [[0, '#0a2c18'], [0.3, '#14612c'], [0.55, '#2c9a3c'], [0.78, '#7ccb4a'], [1, '#e6f7a0']], bud: [[0, '#8a6a10'], [0.5, '#f2d24a'], [1, '#fffbd0']], root: [[0, '#2a120a'], [0.4, '#6a3a1c'], [0.75, '#a8683a'], [1, '#e0a868']] } });
  const at = (i, u, v) => { const a = turn(i); return [u * Math.cos(a) - v * Math.sin(a), C + u * Math.sin(a) + v * Math.cos(a)]; };
  const leaf = [0, 1, 2, 3, 4].map((i) => path(LEAF.map(([u, v, c]) => [...at(i, u, v), c])));
  B.cast(any(...leaf), leaf.map((f) => inset(f, RIM * 0.85)), { tris: 660 });
  leaf.forEach((f, i) => {
    const a = turn(i); const u = (x, z) => x * Math.cos(a) + (z - C) * Math.sin(a);
    const on = B.fill(`leaf ${i}`, inset(f, RIM * 0.85), { m: 'leaf', tris: 96, swell: 0.34, paint: (x, z) => -0.3 + 0.26 * u(x, z) });
    // the midrib and two pairs of veins
    B.draw(`veins ${i}`, on, [{ pts: [at(i, 0.7, 0), at(i, 2.8, 0)], w: (t) => 0.075 * (1 - 0.7 * t), n: 3, s: 0.92 }, ...[1.2, 1.8].flatMap((q) => [-1, 1].map((g) => ({ pts: [at(i, q, 0), at(i, q + 0.38, g * 0.46)], w: (t) => 0.045 * (1 - 0.7 * t), n: 1, s: 0.8 })))]);
  });
  // ---- the heart: a turned brass ring, seeds round it, and the bud, which shines
  B.lathe('heart', 0, -T / 2 + 0.3, C, [[1.02, -0.3, 0.3], [1.0, 0.28, 0.6], [0.84, 0.44, 1], [0.66, 0.36, 0.5], [0.6, 0.2, 0.15]], { n: 16, sheen: 0.12 });
  B.lathe('bud', 0, -T / 2 + 0.3, C, [[0.6, 0.16, 0.35, 'bud', 0.35], [0.5, 0.42, 0.7, 'bud', 0.8], [0.26, 0.6, 0.95, 'bud', 1], [0, 0.65, 1, 'bud', 1]], { n: 10, m: 'bud', crease: 80 });
  // ---- the roots, out of the notch between the two lower leaves
  for (const g of [-1, 1]) {
    B.tube(`root ${g}`, [[g * 0.1, 0, 3.3], [g * 0.3, -0.05, 2.0], [g * 0.42, -0.1, 1.0], [g * 1.05, -0.12, 0.34], [g * 1.8, -0.1, 0.42], [g * 2.05, -0.08, 0.95]], { r: (t) => 0.36 - 0.25 * t, seg: 12, sides: 6, m: 'root', s: 0.6 });
    B.tube(`rootlet ${g}`, [[g * 0.44, -0.08, 0.95], [g * 0.36, -0.1, 0.4], [g * 0.5, -0.05, 0.05]], { r: (t) => 0.19 - 0.1 * t, seg: 4, sides: 5, m: 'root', s: 0.5 });
  }
  B.pin(-1.3, 1.3, C + 0.5);
  return B.finish();
}

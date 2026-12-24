// The Ascend Badge (Draco): a dragon's wing going up, the sun at its root, and between the bones the colours of the prayer flags on the pass.
import { RIM, T, any, bench, both, disc, inset, path } from './_badge.mjs';

const SUN = [-1.75, 1.45];
/** Where each bone ends, and how far it bows on the way. */
const TIP = [[-2.5, 4.6, 0], [2.3, 7.75, 1], [3.75, 5.55, 0.42], [3.75, 3.25, 0.25], [2.7, 1.1, 0.1]];
const DIP = [null, [2.1, 6.1], [2.75, 4.35], [2.35, 2.35]];

export function build() {
  const flag = (d, a, b, c, e) => [[0, d], [0.3, a], [0.55, b], [0.8, c], [1, e]];
  const B = bench({ gloss: { blue: 0.8, cream: 0.6, red: 0.8, green: 0.8, sun: 0.7 }, ramps: { blue: flag('#0a1c48', '#17408e', '#2a6cc4', '#6aa8e8', '#d0ecff'), cream: flag('#7a5c3c', '#bc9c70', '#e4cfa4', '#f8ecd0', '#ffffff'), red: flag('#3c0810', '#8c1822', '#c83430', '#ee7050', '#ffd0b0'), green: flag('#08301e', '#146040', '#2a9460', '#74c88c', '#dcf8d0'), sun: [[0, '#e07a10'], [0.5, '#ffc832'], [1, '#fffcd0']] } });
  const bone = (i, t) => { const [x, z, b] = TIP[i]; const k = 4 * t * (1 - t) * b; return [SUN[0] + (x - SUN[0]) * t - 0.95 * k, SUN[1] + (z - SUN[1]) * t + 1.05 * k]; };
  const run = (i) => [0.3, 0.55, 0.8].map((t) => bone(i, t));
  const wing = any(disc(...SUN, 1.17), path([[-2.75, 1.4], [-2.95, 3.2], [-2.35, 5.2], [-0.4, 6.95], [2.3, 7.75, 1], DIP[1], [3.75, 5.55, 1], DIP[2], [3.75, 3.25, 1], DIP[3], [2.7, 1.1, 1], [1.2, 0.95], [-0.2, 0.5], [-1.75, 0.15]]));
  const body = inset(wing, RIM * 0.9);
  // a cell between two bones, half a bone's width clear of each
  const cell = (i, dip) => both(body, inset(path([[...SUN, 1], ...run(i), [TIP[i][0] + 0.6, TIP[i][1] + 0.2, 1], [dip[0] + 1.6, dip[1], 1], [TIP[i + 1][0] + 0.6, TIP[i + 1][1] - 0.1, 1], ...run(i + 1).reverse()]), 0.13));
  const cells = [cell(1, DIP[1]), cell(2, DIP[2]), cell(3, DIP[3])];
  // before the first bone: the arm, in scales
  const arm = both(body, inset(path([[...SUN, 1], ...run(1), [2.3, 7.75, 1], [-1, 9, 1], [-4, 6, 1], [-4, 1.2, 1]]), 0.13));
  B.cast(wing, [...cells, arm], { tris: 740 });
  // each row of scales leaves a step; row = how far along the arm, the scale's round end toward the tip
  const row = (x, z) => { const a = Math.atan2(z - 1.45, x - 2.6); const r = Math.hypot(x - 2.6, z - 1.45); return (Math.PI - a) * 5.2 + 0.32 * Math.abs(Math.sin(r * 3.4)); };
  const step = (x, z) => { const k = row(x, z); return k - Math.floor(k); };
  B.fill('arm', arm, { m: 'green', tris: 300, relief: (x, z, q) => 0.22 * (1 - Math.exp(-q / 0.15)) + 0.12 * step(x, z), paint: (x, z) => -0.22 + 0.42 * step(x, z) });
  const hue = ['blue', 'cream', 'red']; const far = (x, z) => Math.hypot(x - SUN[0], z - SUN[1]);
  cells.forEach((c, i) => B.fill(`web ${i}`, c, { m: hue[i], tris: 130, relief: (x, z, q) => 0.3 * (1 - Math.exp(-q / 0.22)) - 0.08 * Math.min(1, q / 0.6), paint: (x, z) => -0.2 + 0.07 * far(x, z) + 0.05 * Math.sin(far(x, z) * 4) }));
  // ---- the bones stand over the casting, thick at the root
  for (const i of [1, 2, 3, 4]) B.tube(`bone ${i}`, [0.12, 0.35, 0.6, 0.85, 1].map((t) => { const [x, z] = bone(i, t); return [x, -T / 2 - 0.02, z]; }), { r: (t) => 0.24 - 0.15 * t, seg: 6, sides: 5, s: 0.66 });
  // ---- the sun
  B.lathe('ring', SUN[0], -T / 2, SUN[1], [[1.12, -0.2, 0.3], [1.1, 0.26, 0.65], [0.95, 0.38, 1], [0.8, 0.26, 0.4]], { n: 16, sheen: 0.12 });
  B.lathe('sun', SUN[0], -T / 2, SUN[1], [[0.82, 0.2, 0.3, 'sun', 0.5], [0.66, 0.44, 0.65, 'sun', 0.8], [0.34, 0.6, 0.9, 'sun', 1], [0, 0.65, 1, 'sun', 1]], { n: 12, m: 'sun', crease: 80 });
  B.pin(-1.5, 0.9, 4.2);
  return B.finish();
}

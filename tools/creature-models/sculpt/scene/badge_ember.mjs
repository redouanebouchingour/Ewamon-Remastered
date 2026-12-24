// The Ember Badge (Blaze): a flame beaten out of dark iron, three tongues, and in the middle of it the coal that is still hot.
import { RIM, T, bench, inset, less, path } from './_badge.mjs';

export function build() {
  const B = bench({ gloss: { flame: 0.6 }, ramps: { black: [[0, '#0d0b10'], [0.3, '#261f26'], [0.55, '#43383c'], [0.8, '#75635e'], [1, '#bca28e']], flame: [[0, '#b81c08'], [0.35, '#ff5a10'], [0.65, '#ffa726'], [1, '#fff6b8']] } });
  const flame = path([[0, 0], [1.6, 0.35], [2.65, 1.6], [2.75, 3.1], [2.95, 5.2, 1], [1.95, 4.25], [1.65, 4.5, 1], [1.55, 5.7], [0.35, 7.7, 1], [-0.35, 6.6], [-0.4, 5.5], [-1.15, 4.7, 1], [-1.6, 5.05], [-2.45, 6.15, 1], [-2.75, 4.2], [-2.8, 2.3], [-1.7, 0.4]]);
  const coal = path([[0, 0.95], [0.95, 1.3], [1.25, 2.25], [0.8, 3.3], [0.45, 4.95, 1], [-0.25, 3.95], [-1.0, 3.0], [-1.2, 2.0], [-0.85, 1.25]]);
  const plate = less(inset(flame, RIM), inset(coal, -0.2));
  B.cast(flame, [plate, coal], { tris: 760 });
  // the iron: beaten, so every blow left a dish; hot where it lies near the coal
  const dish = (x, z) => 0.05 * Math.sin(x * 4.4 + 0.7 * Math.sin(z * 2)) * Math.sin(z * 4.1 + 0.9);
  const on = B.fill('iron', plate, { m: 'black', tris: 520, relief: (x, z, q) => 0.26 * (1 - Math.exp(-q / 0.2)) + dish(x, z), paint: (x, z) => 0.02 + 3 * dish(x, z) + 0.035 * z - 0.1 });
  B.fill('coal', coal, { m: 'flame', tris: 150, swell: 0.42, soft: 0.45, ao: 0.2, paint: (x, z, q) => ({ s: 0.24 + 0.85 * Math.min(1, q / 0.85), glow: 0.55 + 0.45 * Math.min(1, q / 0.7) }) });
  // cracks the heat has opened
  const crack = (pts, w) => ({ pts, w: (t) => w * (1 - 0.8 * t), n: 4, m: 'flame', s: 0.5, glow: 0.7 });
  B.draw('cracks', on, [crack([[1.45, 2.4], [1.85, 2.75], [1.9, 3.3], [2.3, 3.9]], 0.07), crack([[-1.4, 2.1], [-1.85, 2.6], [-1.8, 3.4], [-2.2, 4.2]], 0.07), crack([[0.62, 5.1], [0.5, 5.6], [0.72, 6.1], [0.45, 6.7]], 0.06), crack([[0.9, 1.0], [1.4, 0.95], [1.8, 1.4]], 0.05)]);
  for (const [x, z] of [[-1.55, 1.05], [1.9, 2.0], [-2.05, 3.2]]) B.rivet(x, z, 0.19, { y: -T / 2 + 0.06 });
  B.pin(-1.4, 1.4, 3.2);
  return B.finish();
}

// The Current Badge (Tidal): a wave about to break, blue enamel with its foam in white, the pearl it is closing over, two drops thrown off behind.
import { RIM, any, bench, both, cm, disc, inset, less, path, stroke } from './_badge.mjs';

export function build() {
  const B = bench({ gloss: { sea: 0.95, foam: 0.7, pearl: 1 }, ramps: { sea: [[0, '#06183c'], [0.3, '#0c3f86'], [0.55, '#1674bc'], [0.8, '#3cb8dc'], [1, '#c2f6f4']], foam: [[0, '#6a9ab4'], [0.4, '#c4e2e8'], [0.8, '#f4fcfa'], [1, '#ffffff']], pearl: [[0, '#4c8aa8'], [0.4, '#b4e8f0'], [0.8, '#f2ffff'], [1, '#ffffff']] } });
  const wave = path([[-3.7, 0.2, 1], [0, 0], [3.7, 0.35, 1], [2.3, 0.95], [1.2, 1.75], [0.72, 2.9], [1.0, 4.0], [1.8, 4.45], [2.35, 4.05], [2.15, 3.05, 1], [3.15, 3.35], [3.55, 4.6], [2.7, 6.1], [1.1, 6.85], [-0.75, 6.4], [-2.1, 4.8], [-2.75, 2.7]]);
  const body = inset(wave, RIM);
  // the foam: a cap along the crest, scalloped where it runs down the wave
  const crest = [[-1.35, 5.65], [0.1, 6.35], [1.6, 6.25], [2.85, 5.25], [3.05, 4.2], [2.6, 3.4]];
  const cap = any(stroke(crest, (t) => 0.42 + 0.14 * Math.sin(t * 3.1)), ...[[-0.75, 5.35, 0.42], [0.3, 5.6, 0.5], [1.3, 5.45, 0.46], [2.15, 4.95, 0.4]].map((c) => disc(...c)));
  const foam = both(body, cap); const sea = less(body, inset(cap, -0.17));
  B.cast(wave, [foam, sea], { tris: 760 });
  // the water: bands that climb the back of the wave and go over with it
  const flow = (x, z) => Math.hypot(x - 1.9, (z - 3.1) * 0.95);
  const on = B.fill('sea', sea, { m: 'sea', tris: 360, swell: 0.32, paint: (x, z) => -0.2 + 0.1 * z - 0.13 * Math.max(0, x) + 0.1 * Math.sin(flow(x, z) * 5) });
  B.fill('foam', foam, { m: 'foam', tris: 230, relief: (x, z, q) => 0.46 * (1 - Math.exp(-q / 0.22)), s: 0.6, paint: (x, z, q) => 0.35 * Math.min(1, q / 0.35) - 0.06 });
  const line = (pts, w, s, m = 'sea') => ({ pts, w: (t) => w * Math.sin(Math.PI * (0.12 + 0.86 * t)), n: 7, m, s });
  B.draw('runs', on, [line([[-2.7, 0.75], [-1.75, 2.4], [-1.1, 3.9], [-0.35, 4.75]], 0.1, 0.98), line([[-1.75, 0.65], [-0.95, 2.0], [-0.45, 3.4], [0.2, 4.6]], 0.085, 0.92), line([[-0.55, 0.55], [-0.1, 1.6], [0.12, 2.9], [0.6, 4.35]], 0.075, 0.88), line([[0.4, 0.6], [1.2, 0.95], [2.4, 0.62]], 0.07, 0.95)]);
  // ---- the pearl in the hollow, in a little brass cup
  B.lathe('cup', 1.55, -0.05, 2.2, [[0, -0.3, 0.45], [0.66, -0.3, 0.25], [0.7, 0.15, 0.6], [0.56, 0.3, 0.95], [0.4, 0.1, 0.3]], { n: 12, sheen: 0.1 });
  B.K.ball('pearl', { at: B.V(1.55, -0.38, 2.2), r: 0.55 * cm, axis: [0, -1, 0], seg: 12, rings: 5, cut: -0.1, m: 'pearl', paint: (c) => ({ m: 'pearl', s: 0.62 + 0.3 * c[1] + 0.2 * c[2], glow: 0.45 }) });
  for (const [x, z, r] of [[-1.62, 6.0, 0.36], [-2.2, 5.0, 0.27]]) B.K.ball('drop', { at: B.V(x, 0, z), r: r * cm, seg: 9, rings: 5, m: 'brass', s: 0.62 });
  B.pin(-1.6, 0.0, 2.7);
  return B.finish();
}

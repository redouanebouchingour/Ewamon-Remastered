// The Anvil Badge (Iron): a shield whose upper edge is an anvil's, horn and heel; four plates of steel riveted under brass straps, and on the boss in
// the middle the billet, still hot from the last blow.
import { RIM, T, bench, both, inset, path } from './_badge.mjs';

export function build() {
  const B = bench({ gloss: { steel: 0.75, black: 0.45, hot: 0.4 }, ramps: { steel: [[0, '#1c2430'], [0.3, '#46566a'], [0.55, '#7a8ea2'], [0.8, '#b2c2ce'], [1, '#f2f8fa']], black: [[0, '#0d0f16'], [0.35, '#282c38'], [0.65, '#4c525e'], [1, '#a4aab0']], hot: [[0, '#d8300a'], [0.5, '#ff8a1e'], [1, '#ffeea0']] } });
  const shield = path([[-4.0, 6.75, 1], [-2.9, 7.0], [-1.9, 7.35, 1], [3.35, 7.35, 1], [3.35, 6.1, 1], [2.6, 5.75, 1], [2.55, 3.9], [1.75, 1.75], [0, 0, 1], [-1.75, 1.75], [-2.55, 3.9], [-2.6, 5.35, 1], [-3.2, 6.1]]);
  const body = inset(shield, RIM); const X = 0; const Z = 4.15; const S = 0.27;
  const quad = (gx, gz) => both(body, (x, z) => Math.max(S - gx * (x - X), S - gz * (z - Z)));
  const cells = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => quad(a, b));
  B.cast(shield, cells, { tris: 560 });
  cells.forEach((c, i) => B.fill(`plate ${i}`, c, { m: 'steel', tris: 90, swell: 0.24, soft: 0.1, paint: (x, z) => 0.02 + [0.06, -0.06, -0.08, 0.04][i] + 0.07 * (z - Z) + 0.05 * x }));
  for (const [x, z] of [[0, 6.7], [0, 1.35], [-2.0, Z], [2.0, Z], [2.75, 6.75], [-2.15, 6.75]]) B.rivet(x, z, 0.25);
  // ---- the boss: a small black anvil standing out of the crossing
  const y = -T / 2;
  const small = path([[-2.05, 5.0, 1], [-1.0, 5.08, 1], [1.35, 5.08, 1], [1.35, 4.55, 1], [0.75, 4.2], [0.5, 3.7], [0.72, 3.25], [1.2, 3.05, 1], [1.2, 2.6, 1], [-1.0, 2.6, 1], [-1.0, 3.05, 1], [-0.52, 3.25], [-0.32, 3.7], [-0.6, 4.2], [-1.2, 4.6]]);
  B.slab('boss', small, { y0: y + 0.1, y1: y - 0.42, m: 'black', s: 0.6, tris: 230, round: 0.1 });
  B.slab('billet', path([[-0.55, 5.0, 1], [0.85, 5.0, 1], [0.85, 5.48, 1], [-0.55, 5.48, 1]]), { y0: y + 0.05, y1: y - 0.38, m: 'hot', s: 0.6, tris: 60, round: 0.1, glow: 1 });
  B.pin(-1.3, 1.3, 5.2);
  return B.finish();
}

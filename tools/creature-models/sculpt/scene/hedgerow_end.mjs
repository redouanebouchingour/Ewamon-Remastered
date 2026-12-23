// The end of the hedge: joins `hedgerow` at its left (its middle 3.7 m from the other's) and is down to waist height and thin at its right.
import { hedge } from './_hedge.mjs';

const ease = (t) => t * t * (3 - 2 * t);
export const build = () => hedge({
  from: -0.88, to: 0.62, seed: 5, core: 300, leaves: 300, under: 290, roses: 16, stems: [-0.65, -0.05, 0.5],
  holes: [[-0.4, 1.0, 0.22, 0.32], [0.22, 0.74, 0.15, 0.18]],
  fade: (x) => 1 - ease(Math.min(1, Math.max(0, (x + 0.8) / 1.4))), at: (x) => x + 3.7,
});

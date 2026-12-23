// Six metres of the old hedge, about 2.4 m high. Set the next one 5.8 m along: the outline runs on.
import { hedge } from './_hedge.mjs';

export const build = () => hedge({
  from: -2.7, to: 2.7, seed: 11, core: 700, leaves: 790, under: 760, roses: 40, stems: [-2.5, -1.85, -1.25, -0.55, 0.2, 0.85, 1.55, 2.3],
  holes: [[-2.2, 1.28, 0.2, 0.3], [-1.05, 0.9, 0.27, 0.44], [-0.4, 1.62, 0.16, 0.2], [0.5, 1.2, 0.24, 0.34], [1.25, 1.66, 0.17, 0.2], [1.95, 0.88, 0.28, 0.42], [2.5, 1.5, 0.15, 0.2]],
});

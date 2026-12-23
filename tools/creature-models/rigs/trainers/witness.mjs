import { P } from '../../sculpt/trainers/witness.mjs';
import { people } from './_people.mjs';

// one hand on the satchel strap, the head tipped back to look at the light
export default people(P, {
  sinkEyes: true,
  extra: [
    { name: 'scarfA1', parent: 'chest', at: [2.0, 3.0, 28.8], sway: [5, 5, 6], wind: [26, 0, 8] }, { name: 'scarfA2', parent: 'scarfA1', at: [4.6, 5.6, 26.6], sway: [7, 7, 9], lag: 0.12, wind: [14, 0, 6] },
    { name: 'scarfB1', parent: 'chest', at: [0.8, 3.2, 28.4], sway: [6, 5, 5], lag: 0.05, wind: [34, 0, 0] }, { name: 'scarfB2', parent: 'scarfB1', at: [2.4, 5.4, 24.6], sway: [8, 7, 7], lag: 0.2, wind: [18, 0, 0] },
    { name: 'bag', parent: 'root', at: [-3.6, 1.0, 19.2], sway: [1.5, 1.5, 0], wind: [6, -3, 0] },
  ],
  arms: { L: [[0.34, -0.12, -1], [-0.62, -0.75, 0.62]], R: [[0.36, 0.12, -1], [0.16, -0.32, -1]] },
  stand: { shift: 0.6, turn: 4, tilt: 2.4, head: [-3, 1, 2] },
});

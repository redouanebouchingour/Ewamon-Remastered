import { BRAID, P, TUBE } from '../../sculpt/trainers/wayfinder.mjs';
import { people } from './_people.mjs';

// upright and in no hurry: a hand on the hip, the weight on one leg, the chin level
export default people(P, {
  sinkEyes: true,
  extra: [
    { name: 'braid1', parent: 'chest', at: BRAID[2], sway: [1, 1.2, 0.8], wind: [5, -2, 0] }, { name: 'braid2', parent: 'braid1', at: [3.75, -3.2, 26.4], sway: [2, 2.6, 1], lag: 0.14, wind: [-9, 7, 0] },
    { name: 'tube', parent: 'chest', at: [-1.8, 4.3, 26.2], sway: [0.8, 1, 0], lag: 0.08, wind: [2, 0, 0] },
    { name: 'compass', parent: 'chest', at: [-0.2, -2.6, 28.2], sway: [1, 3, 0], lag: 0.1, wind: [-7, 0, 0] },
  ],
  arms: { L: [[0.34, 0.02, -1], [0.14, -0.3, -1]], R: [[0.78, 0.4, -0.62], [-0.62, -0.56, -0.66]] },
  stand: { shift: 0.75, turn: 5, tilt: 2.8, head: [-1.5, -2, 2], feet: { L: { p: [0.45, -0.8, 0], r: [0, 0, 9] } } },
  wave: 'L',
});

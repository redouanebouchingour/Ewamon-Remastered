import { CARAB, CHARM, COIL, GLOVES, HELMET, P } from '../../sculpt/trainers/lineman.mjs';
import { people } from './_people.mjs';

// all his weight on one long leg, a hand on the belt, the head on one side: he has a story about that
export default people(P, {
  sinkEyes: true,
  extra: [
    { name: 'helmet', parent: 'chest', at: HELMET, sway: [1.2, 1, 1.5], wind: [5, 0, 3] },
    { name: 'charm', parent: 'chest', at: CHARM, sway: [1.5, 4, 0], lag: 0.1, wind: [-9, 5, 0] },
    { name: 'gloves', parent: 'root', at: GLOVES, sway: [2, 1.5, 0], lag: 0.05, wind: [-8, 0, 0] },
    { name: 'carab', parent: 'root', at: CARAB, sway: [2, 2.5, 0], lag: 0.15, wind: [-7, 4, 0] },
    { name: 'coil', parent: 'root', at: COIL, sway: [2.5, 1.5, 0], lag: 0.1, wind: [9, 5, 0] },
  ],
  arms: { L: [[0.85, 0.42, -0.8], [-0.72, -0.12, -0.7]], R: [[0.34, 0.08, -1], [0.14, -0.3, -1]] },
  stand: { shift: 0.85, turn: 7, lean: -1, tilt: 3.4, head: [-2, 4, 3], feet: { L: { p: [0.9, -1.1, 0], r: [0, 0, 12] } } },
});

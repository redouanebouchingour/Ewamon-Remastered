import { KNOT, MALLET, P, TAIL } from '../../sculpt/trainers/stonewright.mjs';
import { people } from './_people.mjs';

// planted square, a thumb in the belt, the armoured arm hanging: she is waiting for you to finish talking
export default people(P, {
  sinkEyes: true,
  extra: [
    { name: 'tail', parent: 'head', at: TAIL, sway: [1.5, 2, 0], wind: [16, 0, 0] }, { name: 'tail2', parent: 'tail', at: [TAIL[0], TAIL[1] + 2.4, TAIL[2] - 1.6], sway: [3, 3, 0], lag: 0.12, wind: [14, 0, 0] },
    { name: 'knot', parent: 'head', at: KNOT, sway: [4, 5, 4], lag: 0.08, wind: [10, 8, 14] },
    { name: 'mallet', parent: 'root', at: [MALLET[0], MALLET[1], MALLET[2]], sway: [1.5, 1.2, 0], wind: [7, 0, 0] },
  ],
  arms: { L: [[0.46, 0.02, -1], [0.14, -0.36, -1]], R: [[0.62, 0.22, -1], [-0.72, -0.72, -0.8]] },
  stand: { shift: 0.4, turn: 4, lean: -1, tilt: 1.8, head: [1, -2, 3], feet: { L: { p: [0.65, -0.5, 0], r: [0, 0, 9] }, R: { p: [-0.45, 0.35, 0], r: [0, 0, -8] } } },
  clips: { poses: { salute: [[0.95, -0.42, 0.0], [-0.2, -0.3, 0.95]] } },   // short arms, a big head: the hand goes beside the lamp, not before the nose
  gait: { narrow: 0.35, walk: { reach: 2.9, lift: 1.4, heel: 30, drop: 0.7, bob: 0.28, lean: 2, twist: 6 }, run: { reach: 5.4, lift: 3.6, heel: 54, drop: 1.4, bob: 0.6, lean: 10, twist: 9 } },
});

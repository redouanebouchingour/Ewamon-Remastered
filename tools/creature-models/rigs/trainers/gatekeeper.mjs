import { HANG, P } from '../../sculpt/trainers/gatekeeper.mjs';
import { people } from './_people.mjs';

// planted wide, one fist on the belt, the chin up: nobody passes without a good evening
export default people(P, {
  sinkEyes: true,
  extra: [
    { name: 'lamp', parent: 'root', at: HANG.lamp, sway: [3, 4, 0], lag: 0.1, wind: [10, 3, 0] },
    { name: 'keys', parent: 'root', at: HANG.keys, sway: [3, 4, 0], lag: 0.25, wind: [12, -4, 0] },
  ],
  arms: { L: [[0.92, 0.32, -0.8], [-0.72, -0.62, -0.42]], R: [[0.46, 0.06, -1], [0.2, -0.3, -1]] },
  stand: { shift: 0.4, turn: 4, lean: -1.5, tilt: 1.8, head: [-2.5, 2, 2], feet: { L: { p: [0.7, -0.6, 0], r: [0, 0, 9] }, R: { p: [-0.5, 0.35, 0], r: [0, 0, -8] } } },
  gait: { narrow: 0.35, walk: { reach: 3.0, lift: 1.5, heel: 30, drop: 0.7, bob: 0.28, lean: 1.5, twist: 5.5 }, run: { reach: 5.6, lift: 3.8, heel: 56, drop: 1.5, bob: 0.6, lean: 9, twist: 8 } },
});

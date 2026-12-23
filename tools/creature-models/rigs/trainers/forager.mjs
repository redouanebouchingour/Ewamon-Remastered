import { AT, P } from '../../sculpt/trainers/forager.mjs';
import { people } from './_people.mjs';

// a thumb behind the strap of the pack, the weight on one leg: he has stood like this at a thousand forks in the road
export default people(P, {
  sinkEyes: true,
  extra: [
    { name: 'pack', parent: 'chest', at: [0, 3.2, 27.5], sway: [0.7, 0.9, 0.5], lag: 0.12, wind: [2.5, 0, 0] },
    { name: 'pan', parent: 'pack', at: AT.pan, sway: [1.5, 5, 0], lag: 0.1, wind: [6, 0, 0] },
    { name: 'herbs', parent: 'pack', at: AT.herbs, sway: [4, 4, 0], lag: 0.2, wind: [16, 0, 0] },
    { name: 'hat', parent: 'head', at: AT.hat, sway: [2.5, 0, 0], lag: 0.1, wind: [-9, 0, 0] },
    { name: 'feather', parent: 'head', at: AT.feather, sway: [3, 3, 2], lag: 0.05, wind: [12, 5, 0] },
  ],
  arms: { L: [[0.4, -0.05, -1], [-0.6, -0.6, 0.66]], R: [[0.36, 0.1, -1], [0.16, -0.32, -1]] },
  stand: { shift: 0.65, turn: 5, lean: 1.5, tilt: 2.4, head: [-2, 2.5, 3] },
  gait: { walk: { reach: 3.2, lift: 1.6, heel: 32, drop: 0.8, bob: 0.26, lean: 4.5, twist: 4.5 }, run: { lean: 13 } },
});

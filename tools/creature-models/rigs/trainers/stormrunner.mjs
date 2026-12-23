import { P, RODS, TAIL } from '../../sculpt/trainers/stormrunner.mjs';
import { spline } from '../../src/sculpt.mjs';
import { people } from './_people.mjs';

const on = (pts, u) => spline(pts, u);

// all the weight on one leg, a thumb behind the sling, the gauntlet on the hip: waiting is not their strong side
export default people(P, {
  sinkEyes: true,
  extra: [
    { name: 'hairF', parent: 'head', at: P.h([1.5, -2.0, 4.6]), sway: [1.5, 2.2, 1], lag: 0.05, wind: [4, -3, 13] },
    { name: 'hairB', parent: 'head', at: P.h([1.5, 3.0, 3.0]), sway: [2, 2, 1.5], lag: 0.14, wind: [19, -5, 9] },
    { name: 'rodA1', parent: 'chest', at: on(RODS.A, 0.06), sway: [2, 2.5, 0], lag: 0.1, wind: [-13, 0, 0] }, { name: 'rodA2', parent: 'rodA1', at: on(RODS.A, 0.55), sway: [4, 5, 0], lag: 0.22, wind: [-18, 0, 0] },
    { name: 'rodB1', parent: 'chest', at: on(RODS.B, 0.06), sway: [2.5, 2.5, 0], lag: 0.18, wind: [-12, 0, 0] }, { name: 'rodB2', parent: 'rodB1', at: on(RODS.B, 0.55), sway: [5, 5, 0], lag: 0.3, wind: [-20, 0, 0] },
    { name: 'tail1', parent: 'chest', at: on(TAIL, 0.06), sway: [4, 4, 2], wind: [38, 0, 6] }, { name: 'tail2', parent: 'tail1', at: on(TAIL, 0.4), sway: [6, 6, 3], lag: 0.14, wind: [20, 0, 6] }, { name: 'tail3', parent: 'tail2', at: on(TAIL, 0.72), sway: [9, 8, 4], lag: 0.28, wind: [8, 0, 4] },
  ],
  arms: { L: [[0.74, 0.3, -0.62], [-0.56, -0.32, -0.78]], R: [[0.42, 0.1, -1], [-0.3, -0.62, 0.75]] },
  clips: { poses: { up: [[0.95, -0.42, 0.42], [0.42, -0.3, 1]] } },   // wider than the shared one: a raised left arm must clear the hair
  stand: { shift: 1.0, turn: 7, tilt: 3.6, head: [-3, 4, 3], feet: { L: { p: [0.9, -0.9, 0], r: [0, 0, 12] } } },
  gait: { run: { reach: 5.9, lift: 4.8, heel: 70, drop: 1.5, bob: 0.7, lean: 17, twist: 9 }, walk: { lean: 3.5, twist: 5.5, bob: 0.28 } },
});

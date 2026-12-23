import { P } from '../../sculpt/trainers/professor.mjs';
import { drapes } from '../../sculpt/trainers/_elders.mjs';
import { merge } from '../lib/anim.mjs';
import { people } from './_people.mjs';

// one finger up, the head a little to the side: "ah, but". The coat's tails follow her stride
const POINT = [[0.32, -0.12, -1], [0.42, -0.72, 0.78]];
const rig = people(P, {
  sinkEyes: true,
  extra: [
    { name: 'coatFL', parent: 'root', at: [2.8, -2.0, 20.6], sway: [1.0, 0.6, 0], wind: [-2, 0, 0] }, { name: 'coatFR', parent: 'root', at: [-2.8, -2.0, 20.6], sway: [1.0, 0.6, 0], lag: 0.1, wind: [-2, 0, 0] },
    { name: 'coatBL', parent: 'root', at: [2.6, 2.2, 20.6], sway: [1.4, 0.8, 0], lag: 0.05, wind: [12, 0, 0] }, { name: 'coatBR', parent: 'root', at: [-2.6, 2.2, 20.6], sway: [1.4, 0.8, 0], lag: 0.15, wind: [12, 0, 0] },
    { name: 'scarfL', parent: 'chest', at: [2.2, -2.8, 27.4], sway: [1.2, 1.6, 0], lag: 0.1, wind: [-4, 2, 0] }, { name: 'scarfR', parent: 'chest', at: [-2.2, -2.8, 27.4], sway: [1.2, 1.6, 0], lag: 0.2, wind: [-4, -2, 0] },
  ],
  arms: { L: [[0.34, 0.08, -1], [0.16, -0.36, -1]], R: POINT },
  stand: { shift: 0.5, turn: 5, tilt: 2.0, head: [2, 3.5, -3] },
  gait: { narrow: 0.6, walk: { reach: 2.7, lift: 1.4, heel: 30, drop: 0.55, bob: 0.2, lean: 2, twist: 4, wind: 0.45 }, run: { reach: 4.6, lift: 3.2, heel: 52, drop: 1.2, bob: 0.5, lean: 8, twist: 7, wind: 1 } },
});
export default drapes(rig, merge, { n: 'coat', front: 0.85, back: 0.8, slack: [2, 1] });

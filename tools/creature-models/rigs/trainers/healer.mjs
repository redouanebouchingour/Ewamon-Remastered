import { BAG, P } from '../../sculpt/trainers/healer.mjs';
import { coatJoints, followLegs } from '../../sculpt/trainers/_livery.mjs';
import { merge } from '../lib/anim.mjs';
import { people } from './_people.mjs';

// one hand on the strap of the bag, ready to go, the head tipped to the patient
export default followLegs(people(P, {
  sinkEyes: true,
  extra: [...coatJoints(P, { wind: 10 }), { name: 'bag', parent: 'root', at: BAG, sway: [2, 1.5, 0], lag: 0.1, wind: [9, 3, 0] }],
  arms: { L: [[0.46, 0.0, -1], [0.3, -0.75, -0.8]], R: [[0.36, -0.1, -1], [-0.6, -0.85, 0.62]] },
  stand: { shift: 0.65, turn: 5, tilt: 2.6, head: [-1, 4, 2] },
  gait: { reach: 0.92, lift: 0.92, lean: -1 },
}), merge);

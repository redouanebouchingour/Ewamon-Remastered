import { P } from '../../sculpt/trainers/provisioner.mjs';
import { coatJoints, followLegs } from '../../sculpt/trainers/_livery.mjs';
import { merge } from '../lib/anim.mjs';
import { people } from './_people.mjs';

// upright and attentive, one forearm held before the waist, the head a little bowed to listen
export default followLegs(people(P, {
  sinkEyes: true,
  extra: [...coatJoints(P, { wind: 11 }), { name: 'case', parent: 'root', at: [4.7, 0.6, P.hipZ - 0.8], sway: [1.5, 1.5, 0], lag: 0.1, wind: [6, 3, 0] }],
  arms: { L: [[0.42, -0.16, -1], [-0.62, -1, 0.08]], R: [[0.34, 0.1, -1], [0.14, -0.26, -1]] },
  stand: { shift: 0.4, turn: 3, tilt: 1.6, head: [2.5, -2.5, 1] },
  gait: { walk: { reach: 2.9, lift: 1.4, heel: 30, drop: 0.65, bob: 0.2, lean: 2, twist: 3.5 }, run: { reach: 4.8, lift: 3.4, heel: 55, drop: 1.4, bob: 0.5, lean: 9, twist: 6 } },
}), merge);

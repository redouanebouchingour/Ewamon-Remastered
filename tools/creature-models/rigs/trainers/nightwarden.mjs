// The Nightwarden: narrow, still, the weight on one leg and the head a little to one side, listening. The left arm stays under the mantle; the right one does
// the talking. The two wings of the cloak hang from the shoulders and open when they turn or run.
import { HANG, P } from '../../sculpt/trainers/nightwarden.mjs';
import { merge } from '../lib/anim.mjs';
import { people } from './_people.mjs';

const REST = { L: [[0.42, 0.06, -1], [0.14, -0.4, -1]], R: [[0.34, 0.12, -1], [0.1, -0.42, -1]] };
const rig = people(P, {
  extra: [
    { name: 'wingL1', parent: 'chest', at: HANG.wingL1, sway: [0.7, 0.9, 0], wind: [13, -7, 0] }, { name: 'wingL2', parent: 'wingL1', at: HANG.wingL2, sway: [1.6, 1.6, 0], lag: 0.16, wind: [15, -6, 0] },
    { name: 'wingR1', parent: 'chest', at: HANG.wingR1, sway: [0.7, 0.9, 0], lag: 0.1, wind: [13, 7, 0] }, { name: 'wingR2', parent: 'wingR1', at: HANG.wingR2, sway: [1.6, 1.6, 0], lag: 0.28, wind: [17, 6, 0] },
    { name: 'scarf1', parent: 'chest', at: HANG.scarf1, sway: [0.6, 1.2, 0], lag: 0.05, wind: [-3, -4, 0] }, { name: 'scarf2', parent: 'scarf1', at: HANG.scarf2, sway: [1.2, 2.6, 0], lag: 0.2, wind: [-5, -8, 0] },
    { name: 'lamp', parent: 'root', at: HANG.lamp, sway: [2.5, 3.5, 0], lag: 0.12, wind: [9, -3, 0] }, { name: 'orbs', parent: 'root', at: HANG.orbs, sway: [2, 2.5, 0], lag: 0.15, wind: [11, 3, 0] },
  ],
  sinkEyes: true, arms: REST, wave: 'R', throwArm: 'R',
  stand: { shift: 0.6, turn: 5, tilt: 2.4, head: [1, 4, 1], feet: { L: { p: [0.2, -0.8, 0], r: [0, 0, 8] }, R: { p: [0, 0.3, 0], r: [0, 0, -6] } } },
  gait: { narrow: 0.95, walk: { reach: 3.0, lift: 1.3, heel: 30, drop: 0.7, bob: 0.13, lean: 2, twist: 3.5, wind: 0.4 }, run: { reach: 6.2, lift: 4.0, heel: 58, drop: 1.6, bob: 0.45, lean: 12, twist: 6, wind: 1.1 } },
  clips: { poses: { swingF: [[0.26, -0.36, -1], [0.0, -1, -0.8]], swingB: [[0.3, 0.42, -1], [0.18, 0, -1]], runF: [[0.32, -0.3, -1], [-0.1, -1, -0.35]], runB: [[0.42, 0.75, -0.85], [0.15, 0.1, -1]], up: [[0.8, -0.35, 0.42], [0.1, -0.25, 1]] } },
});
const SLOW = { walk: 1.08, run: 0.68 };
/** The chest leans, the cloth does not: wings, scarf end and lantern hang from the world's vertical; what the legs throw back lifts the hems. */
const hangTrue = (q) => {
  const rx = (j, i = 0) => q[j]?.r?.[i] ?? 0; const up = [0, 1].map((i) => rx('root', i) + rx('chest', i)); const out = {};
  for (const s of ['L', 'R']) { out[`wing${s}1`] = { r: [Math.max(-0.5, -0.45 * up[0]), -0.45 * up[1], 0] }; out[`wing${s}2`] = { r: [Math.max(0, 0.32 * rx(`leg${s}`) - 1), 0, 0] }; }
  out.scarf1 = { r: [Math.min(1, -0.8 * up[0]), -0.7 * up[1], 0] };
  out.lamp = { r: [Math.min(3, 0.6 * rx('legL') - 0.7 * rx('root')), -0.7 * rx('root', 1), 0] }; out.orbs = { r: [Math.min(3, 0.6 * rx('legR') - 0.7 * rx('root')), -0.7 * rx('root', 1), 0] };
  return merge(q, out);
};
export default { ...rig, clips: Object.fromEntries(Object.entries(rig.clips).map(([n, c]) => { const seconds = SLOW[n] ?? c.seconds; return [n, { ...c, seconds, pose: (t, u) => hangTrue(c.pose((t * c.seconds) / seconds, u)) }]; })) };

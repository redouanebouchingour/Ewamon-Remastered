// Caldermole's rig: Coalette grown into the volcano kaiju. The model is a sculpt (sculpt/caldermole.mjs) with its own skin weights; skeleton and manner are `saurianRig` (rigs/tidespine.mjs),
// slow and heavy, its fire moves like Coalette's (`blazing`). It strikes with a fist of coal. Its fidgets are the old rig's: a roar with every flame flaring, and a sweep of the great tail
// that it watches over its shoulder.
import { EYES, J, TAIL_JOINTS } from '../sculpt/caldermole.mjs';
import { blazing } from './coalette.mjs';
import { eyesOf } from './gnashfin.mjs';
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { saurianRig } from './tidespine.mjs';

const lids = eyesOf();
const face = (kind, blink = 0, mouth = 0) => ({ ...lids(kind, blink), jaw: { r: [Math.max(0, 25 * mouth - 1), 0, 0] } });
const HOT = { windup: 0.5, lunge: 0.9, celebrate: 1, enter: 0.6 };
const R = saurianRig({
  J, E: EYES, tailN: TAIL_JOINTS, face, tail: 2.8, neck: 0.45, air: blazing(0.8), sail: 0, extra: [{ name: 'crest', parent: 'head', at: J.crest }, { name: 'plume', parent: 'fan', at: J.plume }],
  critter: { h: 1.0, soft: 0.012, quick: 0.05, stride: { x: 1.0, A: 3.4, H: 2.3, t: 0.92, toe: 8.2, heel: 3.0 }, attack: 'punch', faintZ: 3.3, nod: 0.65, z0: 0.3, swing: 0.18, extra: (n, u) => (n === 'faint' ? { crest: { s: 1 - 0.4 * win(u, 0.3, 2, 0.5) }, plume: { s: 1 - 0.4 * win(u, 0.3, 2, 0.5) }, sail: { s: 1 - 0.3 * win(u, 0.3, 2, 0.5) } } : HOT[n] ? { crest: { s: 1 + 0.12 * HOT[n] * win(u, 0.05, 0.98, 0.3) }, plume: { s: 1 + 0.12 * HOT[n] * win(u, 0.05, 0.98, 0.3) }, sail: { s: 1 + 0.08 * HOT[n] * win(u, 0.05, 0.98, 0.3) } } : null) },
});
const { stance, trunk, arms, loose } = R;

const fidgets = {
  // fidget: it draws breath and roars at the sky, a rumble through the whole body
  idle_roar: { seconds: 2.8, pose: (t, u) => {
    const pre = win(u, 0.02, 0.26, 0.1); const on = K(u, [[0.2, 0], [0.34, 1], [0.72, 1], [0.9, 0]]); const q = Math.sin(TAU * 14 * u) * win(u, 0.34, 0.76, 0.06);
    return merge(stance([0, 0.5 * pre + 0.2 * on, -0.8 * pre + 0.1 * on]), trunk([4 * pre - 4 * on, 0, 0.5 * q], [4 * pre - 5 * on, 0, 0.6 * q], [5 * pre - 9 * on, 0.8 * q, 0]), face('open', 0.4 * pre + 0.25 * on, 1.0 * on), arms(u, [[0, 'guard'], [0.18, 'low'], [0.36, 'wide'], [0.72, 'wide'], [0.92, 'guard']], [0, 0, 0.02 * q]), loose(u, { g: 1.2, c: 2, up: 4 * on, hot: 1.3 * on - 0.5 * pre }));
  } },
  // fidget: the tail sweeps from side to side and it looks round at the blaze on its end
  idle_swish: { seconds: 3, pose: (t, u) => {
    const on = win(u, 0.05, 0.95, 0.16); const s = osc(u, 2) * on; const look = K(u, [[0.08, 0], [0.26, 1], [0.7, 1], [0.9, 0]]);
    return merge(stance([0.4 * look, 0, -0.2 * on], [0, 0, 0]), trunk([0, 0, 5 * look], [0, 0, 8 * look], [0, 5 * look, 18 * look]), face('open', win(u, 0.42, 0.5, 0.03), 0.1 * look), arms(on, [[0, 'guard'], [1, 'guard']], [0, -0.06 * s, 0.04 * s]), loose(u, { g: 1 + 1.6 * on, c: 2 }), { tail1: { r: [0, 0, 3 * s] } });
  } },
};
export default rigDef({ joints: R.joints, clips: R.finish(fidgets) });

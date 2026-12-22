// Tsunamite's rig: Tidespine grown into the great wave lizard. The model is a sculpt (sculpt/tsunamite.mjs) with its own skin weights; skeleton and manner come from
// `saurianRig` (rigs/tidespine.mjs), slower and heavier: it strikes with a block of crystal on its fist and roars while it does. It keeps the old rig's fidgets, the
// crocodile's double snap and the great sail flared and shaken down.
import { EYES, J, TAIL_JOINTS } from '../sculpt/tsunamite.mjs';
import { eyesOf } from './gnashfin.mjs';
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { saurianRig } from './tidespine.mjs';

const lids = eyesOf();
const face = (kind, blink = 0, mouth = 0) => ({ ...lids(kind, blink), jaw: { r: [Math.max(0, 27 * mouth - 0.6), 0, 0] } });
const R = saurianRig({ J, E: EYES, tailN: TAIL_JOINTS, face, tail: 3.2, neck: 0.5, critter: { h: 1.05, soft: 0.014, quick: 0.12, stride: { x: 0.9, A: 3.6, H: 2.4, t: 0.86, toe: 7.6, heel: 2.8 }, attack: 'punch', faintZ: 3.4, nod: 0.85, z0: 0.3, swing: 0.2 } });
const { stance, trunk, arms, loose } = R;

const fidgets = {
  // fidget: it eyes something, leans in, and the jaws clap shut twice
  idle_snap: { seconds: 2.4, pose: (t, u) => {
    const on = K(u, [[0.02, 0], [0.18, 1], [0.78, 1], [0.95, 0]]); const bite = Math.max(K(u, [[0.2, 0], [0.33, 1], [0.375, 0]]), K(u, [[0.42, 0], [0.52, 1], [0.565, 0]])); const snap = win(u, 0.36, 0.45, 0.025) + win(u, 0.55, 0.64, 0.025);
    return merge(stance([0.4 * on, -0.5 * on - 0.7 * snap, -0.4 * on - 0.3 * snap]), trunk([2 * on + 2 * snap, 0, 4 * on], [2 * on + 3 * snap, 0, 6 * on], [-7 * bite + 5 * snap - 2 * on, 0, 12 * on]), face('open', 0.3 * on * (1 - bite), bite), arms(on, [[0, 'guard'], [1, 'low']]), loose(u, { g: 1.1, c: 2, back: 4 * snap }));
  } },
  // fidget: it rears up, spreads its sail to the full and shakes it down with a rattle
  idle_flare: { seconds: 3, pose: (t, u) => {
    const pre = win(u, 0.02, 0.22, 0.09); const k = K(u, [[0.16, 0], [0.32, 1], [0.68, 1], [0.86, 0]]); const sh = Math.sin(TAU * 11 * u) * win(u, 0.42, 0.8, 0.08);
    return merge(stance([0, 0.4 * k, -0.9 * pre + 0.2 * k]), trunk([4 * pre - 5 * k, 0, 0.6 * sh], [5 * pre - 8 * k, 0, 0.8 * sh], [4 * pre - 3 * k, 0, 1.2 * sh]), face('open', 0.3 * pre, 0.75 * k), arms(u, [[0, 'guard'], [0.16, 'low'], [0.36, 'wide'], [0.68, 'wide'], [0.9, 'guard']]), loose(u, { g: 1.2, c: 2, up: 5 * k }), { sail: { r: [-3 * k, 2.4 * sh, 0], s: 1 + 0.09 * k }, fan: { r: [0, 0, 6 * osc(u, 4) * k] } });
  } },
};
export default rigDef({ joints: R.joints, clips: R.finish(fidgets) });

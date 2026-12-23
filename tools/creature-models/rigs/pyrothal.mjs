// Pyrothal's rig: Serpyre with legs under it, a fighter. The model is a sculpt (sculpt/pyrothal.mjs) with its own skin weights; skeleton and manner are the two-legged saurians'
// (`saurianRig` in rigs/tidespine.mjs): it stands with the right claw raised, rakes with it, and lashes its tail. The mane of spikes stands up with its temper and lies back when
// it is hit. Its fidgets are the old rig's: a roar at the sky with the claws spread, and a long look at the ice on its own forearm.
import { EYES, J, TAIL_JOINTS } from '../sculpt/pyrothal.mjs';
import { SIDES, eyesOf } from './gnashfin.mjs';
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { SAUR_ARMS, saurianRig } from './tidespine.mjs';

const lids = eyesOf();
const face = (kind, blink = 0, mouth = 0) => ({ ...lids(kind, blink), jaw: { r: [Math.max(0, 26 * mouth - 0.8), 0, 0] } });
/** The spikes: they rise with `up` and lie down as it speeds along. */
const spikes = (u, { g = 1, c = 1, back = 0, up = 0 } = {}) => { const k = 0.7 * up - 0.55 * back; return { crest: { r: [-0.9 * k + 1.0 * g * osc(u, 2 * c, 0.1), 0, 0] }, frillL: { r: [0, 0, -1.2 * k + 1.4 * g * osc(u, 2 * c, 0.3)] }, frillR: { r: [0, 0, 1.2 * k - 1.4 * g * osc(u, 2 * c, 0.5)] } }; };
const R = saurianRig({
  J, E: EYES, tailN: TAIL_JOINTS, face, tail: 4.0, neck: 0.45, air: spikes, sail: 0, extra: [{ name: 'crest', parent: 'head', at: J.crest }, ...SIDES.map((s) => ({ name: `frill${s}`, parent: 'head', at: J.frill[s] }))],
  critter: { poses: { ...SAUR_ARMS, admire: [[0.75, -0.6, -0.2], [0.1, -0.55, 0.85]] }, h: 1.05, soft: 0.01, quick: 0.35, stride: { x: 0.9, A: 3.8, H: 2.7, t: 0.76, toe: 8.0, heel: 4.4 }, attack: 'punch', faintZ: 3.6, nod: 0.65, z0: 0.35, swing: 0.2 },
});
const { stance, trunk, arm, arms, loose } = R;

const fidgets = {
  // fidget: it rears back, claws spread, and roars at the sky, the tail lashing
  idle_roar: { seconds: 2.6, pose: (t, u) => {
    const pre = win(u, 0.02, 0.24, 0.1); const on = K(u, [[0.18, 0], [0.32, 1], [0.7, 1], [0.9, 0]]); const q = Math.sin(TAU * 13 * u) * win(u, 0.32, 0.74, 0.06);
    return merge(stance([0, 0.4 * pre + 0.3 * on, -0.8 * pre + 0.1 * on]), trunk([4 * pre - 5 * on, 0, 0.4 * q], [5 * pre - 7 * on, 0, 0.5 * q], [5 * pre - 10 * on, 0.8 * q, 0]), face('open', 0.4 * pre + 0.3 * on, on), arms(u, [[0, 'guard'], [0.16, 'low'], [0.34, 'wide'], [0.7, 'wide'], [0.92, 'guard']], [0, 0, 0.02 * q]), loose(u, { g: 1 + 1.2 * on, c: 2, up: 8 * on }));
  } },
  // fidget: it holds its left forearm up to the light and turns it, well pleased with the ice there
  idle_admire: { seconds: 3, pose: (t, u) => {
    const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]); const turn = osc(u, 2) * on;
    return merge(stance([0.4 * on, 0.2 * on, -0.2 * on]), trunk([0, 0, 4 * on], [1 * on, 0, 6 * on], [3 * on, 7 * on + 2 * turn, 17 * on]), face(on > 0.8 && u > 0.5 && u < 0.72 ? 'happy' : 'open', win(u, 0.36, 0.42, 0.02), 0.05 * on), arm('L', on, [[0, 'guard'], [1, 'admire']], [0.05 * turn, 0, 0.05 * turn]), { foreL: { r: [0, 0, 14 * turn] }, handL: { r: [-10 * on + 8 * turn, 0, 0] } }, loose(u, { g: 1.1, c: 2, up: 2 * on }));
  } },
};
export default rigDef({ joints: R.joints, clips: R.finish(fidgets) });

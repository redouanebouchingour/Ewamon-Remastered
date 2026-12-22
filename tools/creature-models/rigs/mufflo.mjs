// Mufflo's rig: the lamb in the great fleece. The model is a sculpt (sculpt/mufflo.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips. Four stubs planted by IK under a ball of wool, on Shiveruff's four-legged clips (`beast`) at a lamb's size: tiny quick steps, everything springs. The
// fleece squashes and swells on `body` and `chest`, the mop on its crown lags behind the head, the ears flop.
import { EYES, J, JAW, LEG, PIVOT } from '../sculpt/mufflo.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { beast, eyeJoints, faceOf, legJoints } from './shiveruff.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(LEG), { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES),
  ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })), { name: 'cap', parent: 'head', at: J.cap }, { name: 'tail1', parent: 'body', at: J.tail[0] }, { name: 'tail2', parent: 'tail1', at: J.tail[1] },
];
const face = faceOf(JAW.open, 0.85);
/** Ears that hang sideways: `up` lifts them (< 0 lets them droop), `turn` swings both forward or back. */
export const flop = (up, turn = 0) => ({ earL: { r: [0, -13 * up, turn] }, earR: { r: [0, 13 * up, turn] } });
const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => ({ cap: { r: [1.6 * g * osc(u, cycles * 2, 0.2) - 3 * back + 2 * up, 1.6 * g * osc(u, cycles, 0.3), 0], s: 1 + 0.02 * up }, tail1: { r: [3 * g * osc(u, cycles * 2, 0.1) + 6 * up - 8 * down, 0, 8 * g * osc(u, cycles * 2, 0.35)] }, tail2: { r: [4 * g * osc(u, cycles * 2, 0) + 6 * up, 0, 7 * g * osc(u, cycles * 2, 0.2)] } });
const { clips, stand } = beast({ LEG, PIVOT, face, ears: flop, air, A: 1.7, lift: 1.1, pace: 0.42, sink: 2.1, rest: 0, bounce: 1, narrow: 0.4, look: 15, toe: 1.6, low: 0.1 });
/** The fleece as a spring: `k` > 0 flattens it, < 0 stretches it, its volume kept. */
const spring = (k) => ({ body: { s: [1 + 0.5 * k, 1 + 0.35 * k, 1 - k] }, chest: { s: [1 + 0.2 * k, 1 + 0.15 * k, 1 - 0.4 * k] } });

Object.assign(clips, {
  // fidget: boing: it sinks into its own wool and springs up again, wobbling, delighted
  idle_boing: { seconds: 1.8, pose: (t, u) => {
    const c = win(u, 0.04, 0.34, 0.12); const w = u > 0.32 ? Math.exp(-(u - 0.32) * 6) * Math.sin(Math.PI * 2 * 4.4 * (u - 0.32)) * win(u, 0.3, 0.98, 0.05) : 0; const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.32) / 0.2)))); const feet = { p: [0, 0, 2.0 * h] };
    return merge(stand([0, 0, -1.4 * c + 2.6 * h], [-3 * h, 0, 0], { FL: feet, FR: feet, BL: feet, BR: feet }), spring(0.12 * c - 0.13 * w), air(u, { up: h, cycles: 2 }), { head: { r: [6 * c - 8 * h, 4 * w, 0] } }, face(c > 0.6 ? 'shut' : u > 0.3 && u < 0.9 ? 'happy' : 'open', 0, 0.9 * win(u, 0.32, 0.8, 0.08)), flop(-0.8 * c + 1.6 * h + 0.8 * w));
  } },
  // fidget: it nods off on its feet, lower and lower, then wakes with a start
  idle_doze: { seconds: 3.4, pose: (t, u) => {
    const d = K(u, [[0, 0], [0.2, 0.3], [0.3, 0.2], [0.5, 0.75], [0.58, 0.62], [0.76, 1], [0.8, -0.35], [0.9, 0]]); const z = Math.max(0, d); const jump = win(u, 0.78, 0.9, 0.04);
    return merge(stand([0.3 * osc(u, 1) * z, 0, -0.7 * z + 0.8 * jump], [2 * z, 0, 0]), air(u, { g: 0.6 }), { chest: { r: [2 * z, 0, 0], s: 1 + 0.012 * osc(u, 3) }, head: { r: [13 * d, 5 * z, 0] } }, face(u > 0.26 && u < 0.785 ? 'shut' : 'open', u < 0.26 ? 1.2 * u : 0, 0.6 * jump), flop(-0.9 * z + 1.6 * jump));
  } },
});

export default rigDef({ joints, clips });

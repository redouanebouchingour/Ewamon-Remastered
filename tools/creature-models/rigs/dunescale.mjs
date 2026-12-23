// Dunescale's rig: a walking rock garden with a temper. The model is a sculpt (sculpt/dunescale.mjs) with its own skin weights; this file has the skeleton (its
// pivots) and the clips. Four pillars planted by IK (the beast of rigs/shiveruff.mjs, heavy), a head that butts with its horn, two frills that say what it feels,
// a tail whose crystal rattles. Fidgets: `idle_frill` (frills up and wide, the tail tip rattling: a threat display), `idle_bask` (it settles in the sun, eyes shut).
import { EYES, J, JAW, LEG, PIVOT } from '../sculpt/dunescale.mjs';
import { K, TAU, merge, osc, rigDef, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { beast, eyeJoints, faceOf, legJoints } from './shiveruff.mjs';

const tails = ['tail1', 'tail2', 'tail3'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(LEG), { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES),
  ...['L', 'R'].map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })), ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })),
];
const face = faceOf(JAW.open, 0.75);
/** The frills: `up` spreads them forward and wide, below 0 they fold back along the neck. */
const ears = (up, turn = 0) => ({ earL: { r: [-4 * up, 4 * up, (up > 0 ? -7 : -15) * up + 0.4 * turn] }, earR: { r: [-4 * up, -4 * up, (up > 0 ? 7 : 15) * up + 0.4 * turn] } });
const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => merge(wave(tails, u, { cycles, lag: 0.14, amp: [0.5 * g, 0, 4.5 * g], grow: 0.4 }), { tail1: { r: [5 * up - 2 * back + 1 * down, 0, 0] }, tail2: { r: [4 * up - back, 0, 0] }, tail3: { r: [4 * up, 0, 0] } });
const { clips, stand, each } = beast({ LEG, PIVOT, face, ears, air, A: 2.6, lift: 1.5, pace: 0.7, sink: 3.0, rest: 0, bounce: 0.3, narrow: 0.4, look: 13, low: 0.15, calm: 0, glare: 0.35, toe: 5, rear: 13 });

const layer = (n, fn) => { const c = clips[n]; clips[n] = { ...c, pose: (t, u) => merge(c.pose(t, u), fn(t, u)) }; };
// the horn does the work: head low, then up
layer('windup', (t, u) => ({ head: { r: [14 * Math.min(1, u / 0.8), 0, 0] }, chest: { r: [3 * Math.min(1, u / 0.8), 0, 0] } }));
layer('lunge', (t, u) => { const pre = K(u, [[0, 1], [0.22, 0.6], [0.32, 0]]); const toss = K(u, [[0.26, 0], [0.4, 1], [0.64, 1], [1, 0]]); return { head: { r: [14 * pre - 15 * toss, 0, 0] }, chest: { r: [3 * pre - 4 * toss, 0, 0] } }; });
layer('celebrate', (t, u) => ({ earL: { r: [0, 0, -8 * win(u, 0.1, 0.9, 0.1)] }, earR: { r: [0, 0, 8 * win(u, 0.1, 0.9, 0.1)] } }));

Object.assign(clips, {
  // fidget: frills up and wide, head high, and the crystal on its tail rattles
  idle_frill: { seconds: 2.4, pose: (t, u) => {
    const on = K(u, [[0, 0], [0.14, 1], [0.74, 1], [0.9, 0]]); const rat = Math.sin(TAU * 13 * u) * win(u, 0.2, 0.72, 0.05); const s = osc(u, 5) * win(u, 0.18, 0.74, 0.06);
    return merge(stand([0, 0.8 * on, 0.1 * on], [-3 * on, 0, 0], { FL: { p: [0, -0.8 * on, 0] }, FR: { p: [0, -0.8 * on, 0] } }), air(u, { up: 1.6 * on, g: 0.3 }), { chest: { r: [-3 * on, 0, 0] }, head: { r: [-3 * on, 0, 3 * s] }, tail3: { r: [0, 0, 7 * rat] } }, face('open', 0.25 * on, 0.45 * on + 0.1 * s), ears(1.7 * on + 0.25 * s));
  } },
  // fidget: it settles on its belly in the sun, eyes shut, frills loose, and breathes
  idle_bask: { seconds: 3.6, pose: (t, u) => {
    const low = K(u, [[0, 0], [0.18, 1], [0.8, 1], [0.95, 0]]); const br = osc(u, 3) * low;
    return merge(stand([0, 0, -2.5 * low + 0.15 * br], [0, 0, 0], each((n) => ({ p: [(n[1] === 'L' ? 1 : -1) * 1.0 * low, (n[0] === 'F' ? -1.0 : 0.8) * low, 0], r: [0, 0, (n[1] === 'L' ? 1 : -1) * 8 * low] }))), air(u, { g: 1 - 0.6 * low, down: 0.6 * low }), { body: { s: [1 + 0.02 * br, 1, 1 + 0.02 * br] }, chest: { r: [-1 * low, 0, 0], s: [1 + 0.02 * br, 1, 1] }, head: { r: [5 * low - 1.5 * br, 6 * low, 6 * low] } }, face(low > 0.5 ? 'shut' : 'open', blinks(u, [[0.1, 0.16], [0.9, 0.94]]), 0), ears(-0.7 * low + 0.12 * br));
  } },
});
export default rigDef({ joints, clips });

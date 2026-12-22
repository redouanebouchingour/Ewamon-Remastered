// Wooltug's rig: the shaggy ram. The model is a sculpt (sculpt/wooltug.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips. Four hooves planted by IK on Shiveruff's four-legged clips (`beast`), but heavy: a slow, stubborn tread, little bounce, everything led by the horns. The bell
// swings under the strap on a joint of its own, a beat behind every move, and the ears flop as Mufflo's do.
import { EYES, J, JAW, LEG, PIVOT } from '../sculpt/wooltug.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { flop } from './mufflo.mjs';
import { beast, eyeJoints, faceOf, legJoints } from './shiveruff.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(LEG), { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES),
  ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })), { name: 'bell', parent: 'chest', at: J.bell }, { name: 'tail1', parent: 'body', at: J.tail },
];
const face = faceOf(JAW.open, 0.8);
const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => ({ bell: { r: [5 * g * osc(u, cycles * 2, 0.1) - 14 * back + 8 * up + 6 * down, 9 * g * osc(u, cycles, 0.3), 0] }, tail1: { r: [2 * g * osc(u, cycles * 2, 0.2) + 7 * up, 8 * g * osc(u, cycles * 2, 0.35), 0] } });
const { clips, stand } = beast({ LEG, PIVOT, face, ears: flop, air, A: 3.4, lift: 1.9, pace: 0.74, sink: 4.2, rest: 0, bounce: 0.35, narrow: 0.5, look: 13, calm: 0.2, glare: 0.35, toe: 2.4, rear: 17 });

/** What is this one's own in battle: the head goes down, horns first. */
const horns = { windup: (u) => ({ head: { r: [15 * win(u, 0, 1.6, 0.8), 0, 0] }, chest: { r: [4 * win(u, 0, 1.6, 0.8), 0, 0] } }), lunge: (u) => ({ head: { r: [K(u, [[0, 15], [0.38, 24], [0.55, 12], [1, 0]]), 0, 0] } }) };
for (const [n, over] of Object.entries(horns)) { const c = clips[n]; clips[n] = { ...c, pose: (t, u) => merge(c.pose(t, u), over(u)) }; }

Object.assign(clips, {
  // fidget: it nods off on its feet, sinks lower and lower, and starts awake with a jangle
  idle_doze: { seconds: 3.6, pose: (t, u) => {
    const d = K(u, [[0, 0], [0.22, 0.35], [0.32, 0.22], [0.54, 0.8], [0.62, 0.66], [0.77, 1], [0.81, -0.3], [0.9, 0]]); const z = Math.max(0, d); const jump = win(u, 0.78, 0.9, 0.04); const ring = win(u, 0.78, 1, 0.03) * osc(u, 11);
    return merge(stand([0.3 * osc(u, 1) * z, 0, -1.2 * z + 0.4 * jump], [2 * z, 0, 0]), air(u, { g: 0.4 }), { bell: { r: [10 * ring, 16 * ring, 0] }, chest: { r: [2 * z, 0, 0], s: 1 + 0.012 * osc(u, 3) }, head: { r: [12 * d, 5 * z, 2 * ring] } }, face(u > 0.28 && u < 0.795 ? 'shut' : 'open', 0.3 * jump + (u < 0.28 ? 1.4 * u : 0), 0.7 * jump), flop(-0.9 * z + 1.4 * jump));
  } },
  // fidget: it paws the ground, lowers its horns and shakes its fleece from the shoulders to the tail, the bell clattering
  idle_shake: { seconds: 2.4, pose: (t, u) => {
    const on = win(u, 0.04, 0.5, 0.08); const v = ((u - 0.08) / 0.2) % 1; const act = u > 0.08 && u < 0.48; const q = act ? v : 0; const sh = win(u, 0.54, 0.88, 0.08); const w = (l) => osc(u, 14, -l) * sh;
    const p = act ? [0, K(q, [[0, 0], [0.35, -2.6], [0.45, -2.6], [0.85, 1.6], [1, 0]]), K(q, [[0, 0], [0.2, 2.2], [0.42, 0.3], [0.85, 0.8], [1, 0]])] : [0, 0, 0];
    return merge(stand([-0.7 * on, 0.4 * on, -0.7 * on - 0.7 * sh], [2 * on, 3 * w(0.25), 0], { FL: { p, r: [act ? K(q, [[0, 0], [0.2, 26], [0.42, -6], [0.8, 18], [1, 0]]) : 0, 0, 0] } }), air(u, { g: 0.5 }), { bell: { r: [6 * w(0.2), 24 * w(0.3), 0] }, chest: { r: [2 * on, 5 * w(0.1), 0] }, head: { r: [11 * on + 5 * sh, 13 * w(0), 0] }, tail1: { r: [0, 16 * w(0.4), 0] } }, face(sh > 0.4 ? 'shut' : 'open', 0.4 * on, 0), flop(-0.6 * on + 1.3 * w(0.15)));
  } },
});

export default rigDef({ joints, clips });

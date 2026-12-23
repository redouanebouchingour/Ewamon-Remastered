// Moflame's rig: the fire pup. The model is a sculpt (sculpt/moflame.mjs) with its own skin weights; this file has the skeleton (its pivots) and what is its own. Four legs planted
// by IK and every contract clip come from `beast` (rigs/shiveruff.mjs), quick and full of bounce; the mouth is sculpted open and the clips shut it. Two trails of fire stream behind it,
// each a chain that waves like a flag and flares when it is excited. Its fidgets: a good shake from nose to tail, and a turn after its own burning tail.
//
// `burning` moves such trails; Moblaze uses it too.
import { EYES, J, JAW, LEG, PIVOT } from '../sculpt/moflame.mjs';
import { K, merge, osc, rigDef, wave, win } from './lib/anim.mjs';
import { beast, eyeJoints, faceOf, legJoints } from './shiveruff.mjs';

/** Trails of fire as chains of joints: they wave from side to side, their ends late, and flicker in length. `lift` degrees the root link takes per unit of `up`. */
export const burning = (names, { amp = 5, lift = 7, flat = 4 } = {}) => (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => {
  const c = cycles; const k = 1 + 0.1 * Math.max(0, up) - 0.3 * down; const f = 0.05 * osc(u, 3 * c, 0.1) + 0.03 * osc(u, 5 * c, 0.4);
  return merge(wave(names, u, { cycles: c, lag: 0.16, amp: [0.45 * amp * g, 0, amp * g], grow: 0.3 }), wave(names, u, { cycles: 2 * c, lag: 0.2, amp: [0.35 * amp * g, 0, 0.3 * amp * g], grow: 0.3 }), { [names[0]]: { r: [lift * up - flat * back - 6 * down, 0, 0], s: [1 + 0.4 * (k - 1) - 0.4 * f, 1 + 0.4 * (k - 1) - 0.4 * f, k + f] }, [names[1]]: { r: [0.5 * lift * up - 0.5 * flat * back + 2 * down, 0, 0] } });
};

const tails = ['tail1', 'tail2', 'tail3', 'tail4']; const manes = ['mane1', 'mane2', 'mane3'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(LEG), { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES),
  ...['L', 'R'].map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })), { name: 'tuft', parent: 'head', at: J.tuft }, { name: 'ruffC', parent: 'chest', at: J.ruffC },
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })), ...manes.map((n, i) => ({ name: n, parent: i ? manes[i - 1] : 'head', at: J.mane[i] })),
];
const face = faceOf(JAW.open, 0.75);
const ears = (up, turn = 0) => ({ earL: { r: [3 * up, -9 * up, turn] }, earR: { r: [3 * up, 9 * up, turn] } });
const tailFire = burning(tails); const maneFire = burning(manes, { amp: 5, lift: 5, flat: 5 });
const air = (u, o = {}) => { const { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = o; return merge(tailFire(u, o), maneFire(u, o), { ruffC: { r: [2 * g * osc(u, cycles * 2, 0.1) + 5 * back - 6 * up - 9 * down, 0, 1.4 * g * osc(u, cycles, 0.2)] }, tuft: { r: [-2.5 * back + 1.6 * g * osc(u, 2 * cycles, 0.3) + 4 * up, 1.2 * g * osc(u, cycles), 0] } }); };
const { clips, stand } = beast({ LEG, PIVOT, face, ears, air, A: 3.0, lift: 2.1, pace: 0.5, sink: 3.0, rest: 0.1, bounce: 0.9, toe: 5 });

Object.assign(clips, {
  // fidget: a good shake that starts at the nose and ends as a crack of the burning tail
  idle_shake: { seconds: 2, pose: (t, u) => {
    const on = win(u, 0.12, 0.72, 0.07); const q = (l) => osc(u, 11, -l) * on; const glad = win(u, 0.76, 0.97, 0.06);
    return merge(stand([0.25 * q(0.2), 0.3 * on, -0.6 * on], [1 * on, 3 * q(0.25), 0]), air(u, { up: 0.6 * on + 0.5 * glad, g: 1 + 1.4 * on, cycles: 2 }), { chest: { r: [0, 5 * q(0.12), 2 * q(0.1)] }, head: { r: [6 * on - 4 * glad, 12 * q(0), 5 * q(0.05)] }, ruffC: { r: [0, 5 * q(0.3), 0] } }, face(on > 0.4 ? 'shut' : glad > 0.4 ? 'happy' : 'open', 0, 0.1 + 0.7 * glad), ears(0.8 * q(0.15)));
  } },
  // fidget: something warm behind it: it turns after its own tail, bows, and pants, pleased with itself
  idle_chase: { seconds: 2.6, pose: (t, u) => {
    const k = K(u, [[0, 0], [0.16, 1], [0.38, 1], [0.52, 0]]); const bow = win(u, 0.52, 0.94, 0.1); const wag = osc(u, 5) * (0.4 * k + bow); const pant = 0.5 + 0.5 * osc(u, 9);
    return merge(stand([-0.8 * k, 0.6 * k + 0.5 * bow, -0.3 * k - 0.8 * bow], [5 * bow, 0, 6 * k], { FL: { p: [0.3 * k, -0.5 * bow, 0] }, FR: { p: [0, -0.5 * bow, 0] } }), air(u, { up: 0.4 * k + 0.9 * bow, g: 1.4, cycles: 2 }), { chest: { r: [0, 0, 12 * k] }, head: { r: [2 * k - 6 * bow, 6 * k, 32 * k + 4 * osc(u, 2) * bow] }, tail1: { r: [0, 0, 8 * wag] } }, face(bow > 0.6 ? 'happy' : 'open', 0, 0.1 + 0.3 * k + bow * (0.5 + 0.3 * pant)), ears(0.7 * k + 0.5 * bow));
  } },
});
export default rigDef({ joints, clips });

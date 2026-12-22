// Frofloe's rig: the wolf of ice. The model is a sculpt (sculpt/frofloe.mjs) with its own skin weights; this file has the skeleton (its pivots) and the clips.
// It stands on the snow foxes' four-legged clips (`beast`), heavier and quieter; what is its own is the mane, four fans of shards round a head that turns
// inside them: they bristle when it is roused and lie back when it runs. The tail is a plume that follows, and frost drifts about it, never before its face.
import { EYES, J, JAW, LEG, PIVOT } from '../sculpt/frofloe.mjs';
import { K, TAU, merge, osc, rigDef, wave, win } from './lib/anim.mjs';
import { beast, eyeJoints, faceOf, legJoints } from './shiveruff.mjs';

const SIDES = ['L', 'R']; const tails = ['tail1', 'tail2', 'tail3', 'tail4'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(LEG), { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES, 'head', false),
  ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })), { name: 'maneT', parent: 'chest', at: J.maneT }, { name: 'maneB', parent: 'chest', at: J.maneB }, ...SIDES.flatMap((s) => [{ name: `mane${s}`, parent: 'chest', at: J.maneS[s] }, { name: `plate${s}`, parent: 'chest', at: J.plate[s] }]),
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })), ...SIDES.map((s) => ({ name: `bits${s}`, parent: 'body', at: J.bits[s] })),
];
const face = faceOf(JAW.open, 0.6, false);
const ears = (up, turn = 0) => ({ earL: { r: [-8 * up, -6 * up, turn] }, earR: { r: [-8 * up, 6 * up, turn] } });
/** The mane: `up` spreads it wide and forward, < 0 lays it back; `tr` a tremble. */
const mane = (up = 0, tr = 0) => { const s = 1 + 0.05 * Math.max(0, up); return { maneT: { r: [9 * up + tr, 0, 0], s }, maneB: { r: [-7 * up + tr, 0, 0], s }, maneL: { r: [0, 0, -8 * up + tr], s }, maneR: { r: [0, 0, 8 * up - tr], s }, plateL: { r: [3 * up, -6 * up - tr, 0] }, plateR: { r: [3 * up, 6 * up + tr, 0] } }; };
/** What hangs and drifts: the plume (`up` lifts it, `back` streams it out, `down` lets it sink), the mane's breath, the frost. */
const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => merge(wave(tails, u, { cycles, lag: 0.13, amp: [1.6 * g, 0, 4.6 * g], grow: 0.45 }), mane(0.14 * g * osc(u, cycles * 2, 0.1) - 0.55 * back + 0.7 * up - 0.5 * down), {
  tail1: { r: [4 * up - 10 * back - 14 * down, 0, 0] }, tail2: { r: [2 * up - 8 * back - 10 * down, 0, 0] }, tail3: { r: [4 * up - 5 * back - 8 * down, 0, 0] }, tail4: { r: [6 * up - 2 * back - 4 * down, 0, 0] },
  bitsL: { p: [0.5 * osc(u, 1, 0.2), 0.8 * osc(u, 1) + 1.5 * back, 1.1 * osc(u, cycles, 0.1)], r: [0, 7 * osc(u, 1, 0.3), 9 * osc(u, 1)] }, bitsR: { p: [-0.5 * osc(u, 1, 0.45), 0.8 * osc(u, 1, 0.3) + 1.5 * back, 1.1 * osc(u, cycles, 0.6)], r: [0, -7 * osc(u, 1, 0.1), -9 * osc(u, 1, 0.4)] },
});
const { clips, stand } = beast({ LEG, PIVOT, face, ears, air, A: 4.2, lift: 2.5, pace: 0.62, sink: 5.0, rest: 0, bounce: 0.3, look: 15, rear: 0, toe: 5, narrow: 1.4, glare: 0.4, low: 0.5 });

Object.assign(clips, {
  // fidget: head down, a growl works in its throat and the mane rises shard by shard, trembling
  idle_growl: { seconds: 2.4, pose: (t, u) => {
    const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.93, 0]]); const tr = Math.sin(TAU * 20 * u) * win(u, 0.18, 0.74, 0.04);
    return merge(stand([0, 0.8 * on, -1.9 * on], [3 * on, 0, 0]), air(u, { g: 0.6, cycles: 1 }), mane(1.1 * on, 1.1 * tr), { chest: { r: [3 * on, 0, 0] }, head: { r: [-1 * on + 0.4 * tr, 0, 5 * osc(u, 1) * on] } }, face('open', 0.4 * on, 0.42 * on + 0.05 * tr), ears(-1.1 * on), { tail2: { r: [-8 * on, 0, 0] } });
  } },
  // fidget: the howl: it rears its chest, the muzzle goes up, the mane opens like a flower of ice
  idle_howl: { seconds: 2.8, pose: (t, u) => {
    const g = win(u, 0.02, 0.24, 0.1); const k = K(u, [[0.14, 0], [0.3, 1], [0.72, 1], [0.9, 0]]); const q = osc(u, 18) * k;
    return merge(stand([0, 1.0 * k - 0.4 * g, -1.0 * g - 0.9 * k], [2 * g - 8 * k, 0, 0]), air(u, { g: 1 + 0.5 * k, cycles: 2 }), mane(0.75 * k, 0.6 * q), { chest: { r: [3 * g - 7 * k, 0, 0], s: [1 + 0.03 * k, 1, 1 + 0.03 * k] }, head: { r: [9 * g - 19 * k, 0, 0.7 * q] } }, face(k > 0.4 ? 'shut' : 'open', 0.3 * g, (0.85 + 0.1 * osc(u, 9)) * k), ears(-1.2 * k - 0.4 * g));
  } },
});
// the win: no hop for a wolf this size: it squares its feet, bristles and roars
clips.celebrate = { seconds: 0.6, pose: (t, u) => {
  const g = win(u, 0, 0.24, 0.1); const k = K(u, [[0.14, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr = osc(u, 7) * k;
  return merge(stand([0, -0.6 * k + 0.6 * g, -1.7 * g + 0.4 * k], [3 * g - 9 * k, 0, 0], { FL: { p: [1.0 * k, -1.2 * k, 0] }, FR: { p: [-1.0 * k, -1.2 * k, 0] } }), air(u, { up: 0.4 * k, g: 1.3, cycles: 2 }), mane(1.0 * k, 0.9 * tr), { chest: { r: [4 * g - 5 * k, 0, 0] }, head: { r: [5 * g - 5 * k, 0, 2.5 * tr] } }, face('open', 0.35 * k, 1.1 * k), ears(-1.0 * k));
} };

export default rigDef({ joints, clips });

// Tuskling's rig: the mammoth calf. The model is a sculpt (sculpt/tuskling.mjs) with its own skin weights; this file has the skeleton (its pivots) and the clips. Four pillars planted by IK on
// Shiveruff's four-legged clips (`beast`), at the pace of a calf that has not quite learned its own weight: the head leads, the trunk swings after it on four joints, the snow on its crown sits loose,
// the round ears flap.
//
// `tusker` puts a mammoth together from a sculpt's numbers; Shagtusk and Rimetusk stand on it too.
import { EYES, J, LEG, PIVOT, TRUNK } from '../sculpt/tuskling.mjs';
import { K, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { beast, eyeJoints, faceOf, legJoints } from './shiveruff.mjs';

const SIDES = ['L', 'R'];
/**
 * A mammoth's skeleton, face and moving parts. `open` how far the jaw drops, `ear` how far an ear flaps. A trunk that hangs (`hangs`) lifts the other way from one that is curled up.
 * `curl(up, side)` poses the trunk alone: up 1 raised, 0 at rest, < 0 tucked under.
 */
export function tusker({ LEG: L, J: P, EYES: E, TRUNK: T, open = 16, squint = 0.8, ear = 1, hangs = false, lift = null, extra = [], air: more = () => ({}), glad = true }) {
  const n = T.pivots.length; const names = Array.from({ length: n }, (_, i) => `trunk${i + 1}`);
  const joints = [
    { name: 'root', at: [0, 0, 0] }, ...legJoints(L), { name: 'body', parent: 'root', at: P.body }, { name: 'chest', parent: 'body', at: P.chest }, { name: 'head', parent: 'chest', at: P.head }, { name: 'jaw', parent: 'head', at: P.jaw }, ...eyeJoints(E, 'head', glad),
    ...names.map((name, i) => ({ name, parent: i ? names[i - 1] : 'head', at: T.pivots[i] })), ...(P.ear ? SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: P.ear[s] })) : []), ...P.tail.map((at, i) => ({ name: `tail${i + 1}`, parent: i ? `tail${i}` : 'body', at })), ...extra,
  ];
  const f0 = faceOf(0, squint, glad); const face = (kind, blink, o = 0) => ({ ...f0(kind, blink, 0), jaw: { r: [open * o, 0, 0] } });
  const ears = (up, turn = 0) => (P.ear ? { earL: { r: [0, -4 * up * ear, 16 * up * ear + turn] }, earR: { r: [0, 4 * up * ear, -16 * up * ear + turn] } } : {});
  const UP = lift ?? (hangs ? [-34, -26, -20, -14, -10] : [-12, -8, -3, 4, 4]);
  const curl = (up, side = 0, roll = 0) => Object.fromEntries(names.map((m, i) => [m, { r: [UP[i] * up + roll * (i + 1), 0, side * (i + 1) * 0.5] }]));
  const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => merge(
    Object.fromEntries(names.map((m, i) => { const w = 0.6 + 0.5 * i; return [m, { r: [w * (1.7 * g * osc(u, cycles * 2, 0.1 - 0.1 * i) + 1.5 * back) + UP[i] * up * 0.8 + UP[i] * (hangs ? 0.55 : -0.35) * down, 0, w * 3.0 * g * osc(u, cycles, 0.2 - 0.1 * i)] }]; })),
    { tail1: { r: [2 * g * osc(u, cycles * 2, 0.1) + 14 * up + 6 * back - 6 * down, 0, 9 * g * osc(u, cycles * 2, 0.35)] }, tail2: { r: [4 * up, 0, 9 * g * osc(u, cycles * 2, 0.2)] } }, more(u, { g, back, up, down, cycles }));
  return { joints, face, ears, air, curl, names };
}

const M = tusker({
  LEG, J, EYES, TRUNK, open: 17, squint: 0.85, extra: [{ name: 'cap', parent: 'head', at: J.cap }],
  air: (u, { g, back, up, cycles }) => ({ cap: { r: [1.3 * g * osc(u, cycles * 2, 0.15) - 2 * back + 1.5 * up, 1.5 * g * osc(u, cycles, 0.3), 0], s: 1 + 0.02 * up } }),
});
const { joints, face, ears, air, curl } = M;
const { clips, stand } = beast({ LEG, PIVOT, face, ears, air, A: 2.3, lift: 1.7, pace: 0.5, sink: 2.4, rest: 0, bounce: 0.85, narrow: 0.4, look: 14, toe: 2.4, low: 0.1 });

/** A clip with the trunk swung out of the face. */
export const aside = (clip, more) => ({ ...clip, pose: (t, u) => merge(clip.pose(t, u), more(u)) });
clips.celebrate = aside(clips.celebrate, (u) => { const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]); return curl(-0.9 * k, -7 * k); });
clips.hurt = aside(clips.hurt, (u) => curl(-2.4 * K(u, [[0, 0], [0.18, 1], [1, 0.5]]), -6 * K(u, [[0, 0], [0.18, 1], [1, 0.5]])));

Object.assign(clips, {
  // fidget: it takes a deep breath, throws up its trunk and toots; the snow hops on its head
  idle_toot: { seconds: 2.2, pose: (t, u) => {
    const breath = win(u, 0.05, 0.36, 0.1); const k = K(u, [[0.3, 0], [0.42, 1], [0.72, 1], [0.9, 0]]); const buzz = osc(u, 14) * win(u, 0.42, 0.72, 0.04);
    return merge(stand([0, 0.7 * breath - 0.5 * k, -0.6 * breath + 0.3 * k], [2 * breath - 5 * k, 0, 0]), air(u, { up: 0.5 * k, g: 0.6 }), curl(0.9 * k - 0.7 * breath, 0, 0.5 * buzz), { chest: { s: 1 + 0.035 * breath }, head: { r: [4 * breath - 7 * k, 2 * buzz * 0.3, 0] }, cap: { p: [0, 0, 0.35 * Math.max(0, buzz)] } }, face(k > 0.5 ? 'happy' : 'open', 0.3 * breath, 0.9 * k), ears(-0.6 * breath + 1.1 * k + 0.2 * buzz));
  } },
  // fidget: it flaps its ears faster and faster and lifts its front feet, sure that it will fly
  idle_ears: { seconds: 2.4, pose: (t, u) => {
    const on = win(u, 0.08, 0.86, 0.12); const flap = Math.sin(Math.PI * 2 * (3 * u + 7 * u * u)) * on; const hop = Math.max(0, Math.sin(Math.PI * smooth((u - 0.6) / 0.2))); const paw = { p: [0, -0.5 * hop, 2.6 * hop], r: [14 * hop, 0, 0] };
    return merge(stand([0, 0.4 * hop, -0.4 * on + 0.9 * hop], [-6 * hop, 0, 0], { FL: paw, FR: paw }), air(u, { cycles: 2, up: 0.3 * on }), { head: { r: [-3 * on, 2 * osc(u, 2) * on, 0] } }, face(u > 0.78 && u < 0.95 ? 'happy' : 'open', 0, 0.45 * hop), ears(0.4 * on + 1.1 * flap));
  } },
});

export default rigDef({ joints, clips });

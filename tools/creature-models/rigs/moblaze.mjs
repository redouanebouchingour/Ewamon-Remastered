// Moblaze's rig: the blazing hound, Moflame grown up. The model is a sculpt (sculpt/moblaze.mjs) with its own skin weights; this file has the skeleton (its pivots) and what is its own.
// Legs, trunk and every contract clip come from `beast` (rigs/shiveruff.mjs), calmer and prouder than the pup's; the mouth is sculpted open and the clips shut it. The great fan
// of flame spreads and folds in three parts, the blaze on the brow roars, the trail off the head waves (`burning`, rigs/moflame.mjs) and the balls of fire drift round the fan.
// Its fidgets: every flame flares while it squares up, and a long howl with the fan laid wide.
import { EMBERS, EYES, J, JAW, LEG, PIVOT } from '../sculpt/moblaze.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { burning } from './moflame.mjs';
import { beast, eyeJoints, faceOf, legJoints } from './shiveruff.mjs';

const manes = ['mane1', 'mane2', 'mane3'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(LEG), { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES),
  ...['L', 'R'].flatMap((s) => [{ name: `ear${s}`, parent: 'head', at: J.ear[s] }, { name: `ruff${s}`, parent: 'chest', at: J.ruffS[s] }]), { name: 'ruffC', parent: 'chest', at: J.ruffC }, { name: 'crown1', parent: 'head', at: J.crown }, { name: 'crown2', parent: 'crown1', at: J.crown2 },
  ...manes.map((n, i) => ({ name: n, parent: i ? manes[i - 1] : 'head', at: J.mane[i] })), { name: 'fan', parent: 'body', at: J.fan }, { name: 'fanU', parent: 'fan', at: J.fanU }, { name: 'fanM', parent: 'fan', at: J.fanM }, { name: 'fanD', parent: 'fan', at: J.fanD },
  ...EMBERS.map((e, i) => ({ name: `ember${i + 1}`, parent: 'fan', at: e.at })),
];
const face = faceOf(JAW.open, 0.75);
const ears = (up, turn = 0) => ({ earL: { r: [3 * up, -9 * up, turn] }, earR: { r: [3 * up, 9 * up, turn] } });
const maneFire = burning(manes, { amp: 4.5, lift: 4, flat: 4 });
/** The fan opens (`up`) and folds (`down`) in its own plane: its upper feathers rise as the lower ones sink; it lags behind the body and sways. */
const air = (u, o = {}) => {
  const { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = o; const c = cycles; const open = 5 * up - 7 * down - 2 * back; const w = (p, a) => a * g * osc(u, c, p); const f = 0.05 * osc(u, 3 * c, 0.2) + 0.035 * osc(u, 5 * c, 0.6);
  const lick = (k, p) => 1 + k * (0.05 * osc(u, 3 * c, p) + 0.03 * osc(u, 5 * c, p * 2)) + 0.06 * Math.max(0, up) - 0.2 * down;
  return merge(maneFire(u, o), {
    fan: { r: [3 * up - 5 * back - 8 * down + w(0, 1.6), 0, w(-0.1, 3)] }, fanU: { r: [open + w(-0.18, 2), 0, w(-0.22, 3.2)], s: lick(0.5, 0) }, fanM: { r: [w(-0.26, 1.6), 0, w(-0.3, 3.4)], s: lick(0.5, 0.35) }, fanD: { r: [-open + w(-0.34, 2), 0, w(-0.36, 3.2)], s: lick(0.5, 0.7) },
    crown1: { r: [-4 * back + w(0.2, 1.6), 1.6 * g * osc(u, 2 * c, 0.1), 0], s: [1, 1, 1 + f + 0.1 * Math.max(0, up) - 0.3 * down] }, crown2: { r: [-5 * back + w(0.1, 2), 3 * g * osc(u, 2 * c, -0.05), 0], s: [1, 1, 1 + 1.4 * f] },
    ruffC: { r: [1.8 * g * osc(u, c * 2, 0.1) + 5 * back - 6 * up - 10 * down, 0, w(0.2, 1.2)] }, ruffL: { r: [0, 1.5 * g * osc(u, c * 2, 0.3) - 4 * up, 3 * back] }, ruffR: { r: [0, -1.5 * g * osc(u, c * 2, 0.4) + 4 * up, -3 * back] },
    ...Object.fromEntries(EMBERS.map((e, i) => [`ember${i + 1}`, { p: [0.7 * g * osc(u, c, 0.3 * i), 0.5 * osc(u, c, 0.3 * i + 0.25), 0.9 * osc(u, c, 0.37 * i + 0.1) + 1.0 * up], r: [0, 10 * osc(u, c, 0.2 * i), 0], s: 1 + 0.1 * osc(u, 3 * c, 0.3 * i) - 0.5 * down }])),
  });
};
const { clips, stand } = beast({ LEG, PIVOT, face, ears, air, A: 3.6, lift: 2.3, pace: 0.62, sink: 3.3, rest: 0, bounce: 0.35, calm: 0.3, look: 12, toe: 5.4, idle: 4.4, glare: 0.35 });

Object.assign(clips, {
  // fidget: it squares up, and crown, fan and embers roar up at once
  idle_flare: { seconds: 2.4, pose: (t, u) => {
    const pre = win(u, 0.02, 0.26, 0.1); const k = K(u, [[0.2, 0], [0.34, 1], [0.7, 1], [0.92, 0]]); const q = osc(u, 16) * win(u, 0.34, 0.72, 0.06);
    return merge(stand([0, 0.5 * pre, -0.7 * pre + 0.2 * k], [2 * pre - 3 * k, 0.4 * q, 0]), air(u, { up: 1.5 * k - 0.5 * pre, g: 1.4, cycles: 2 }), { chest: { r: [1 * pre - 3 * k, 0, 0] }, head: { r: [6 * pre - 3 * k, 0.8 * q, 0] }, crown1: { s: [1 + 0.14 * k, 1 + 0.14 * k, 1 + 0.3 * k] } }, face('open', 0.4 * k + 0.3 * pre, 0.75 * k), ears(-0.8 * pre + 0.6 * k));
  } },
  // fidget: a long howl, the fan laid wide
  idle_howl: { seconds: 3, pose: (t, u) => {
    const k = K(u, [[0, 0], [0.22, 1], [0.72, 1], [0.92, 0]]); const v = win(u, 0.24, 0.74, 0.08); const s = osc(u, 3) * v;
    return merge(stand([0, 0.4 * k, -0.3 * k], [-3 * k, 0, 0]), air(u, { up: 0.9 * k, g: 1.1 }), { chest: { r: [-7 * k, 0, 0] }, head: { r: [-20 * k + 0.8 * s, 0, 4 * s] } }, face(v > 0.4 ? 'shut' : 'open', 0, 0.62 * v), ears(-0.9 * k));
  } },
});
export default rigDef({ joints, clips });

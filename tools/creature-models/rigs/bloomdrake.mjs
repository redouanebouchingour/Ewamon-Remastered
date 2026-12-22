// Bloomdrake's rig: the grove dragon half grown. The model is a sculpt (sculpt/bloomdrake.mjs) with its own skin weights, the engine is
// Budwing's drake(). The same six stumps, but it has learnt to carry itself: a tall chest, an unhurried rolling walk, great wings that open and
// settle like a swan's, and a flower at the end of the tail that turns after whatever it looks at.
import { EYES, J, LEG, TAIL_JOINTS } from '../sculpt/bloomdrake.mjs';
import { drake } from './budwing.mjs';
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';

const PH = { FL: 0, MR: 0, BL: 0, FR: 0.5, ML: 0.5, BR: 0.5 };
const D = drake({
  J, LEG, E: EYES, tailN: TAIL_JOINTS, phase: (n) => PH[n], z0: 0.1, sink: 2.4, step: 2.1, foot: 1.6, trot: 0.76, leap: 2.8, rear: 14, roar: 26, flap: 12, quick: 0.5, tailAmp: 4.5,
  extra: [{ name: 'flower', parent: 'tail3', at: J.flower }, ...['L', 'R'].map((s) => ({ name: `twig${s}`, parent: 'head', at: J.twig[s] }))],
});
const { eyes, jaw, stand, tail, wings } = D;
/** The flower nods on its stem; `turn` faces it round, `k` opens it. */
const flower = (u, g = 1, c = 2, k = 0, turn = 0) => ({ flower: { r: [4 * g * osc(u, c, -0.3), 4 * g * osc(u, c, -0.1) + turn, 0], s: 1 + k } });
const g = { idle: [1, 1], walk: [1.4, 2], idle_look: [1.2, 2], windup: [0.6, 1], lunge: [2, 1], hurt: [2.4, 2], recoil: [1.2, 1], faint: [1, 1], celebrate: [2, 3, 0.12], enter: [2, 1], exit: [1, 1] };

const fidgets = {
  // fidget: the flower opens wide, spins slowly to and fro and lets its scent go; it breathes it in with its eyes shut
  idle_bloom: {
    seconds: 3.2,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.76, 1], [0.95, 0]]); const p = Math.max(0, osc(u, 2, -0.15)) * on;
      return merge(stand([0, 0.2 * on, -0.15 * on], [-1.5 * on, 0, 0]), { chest: { r: [-3 * on - 2 * p, 0, 7 * on], s: [1 + 0.03 * p, 1 + 0.02 * p, 1 + 0.02 * p] }, head: { r: [-7 * on, 4 * on, 13 * on] } }, eyes(win(u, 0.24, 0.72, 0.03) > 0.5 ? 'happy' : 'open', blinks(u, [[0.86, 0.9]])), jaw(1),
        wings(u, { g: 3, up: 9 * on, back: -5 * on }), tail(u, { amp: 2.5, lift: 8 * on, curl: -4 * on }), flower(u, 0.6, 2, 0.2 * on + 0.06 * p, 24 * Math.sin(TAU * 1.5 * u) * on));
    },
  },
  // fidget: it spreads its wings to the sun, holds them, and shakes the leaves back into place
  idle_spread: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = win(u, 0.08, 0.68, 0.14); const sh = Math.sin(TAU * 9 * u) * win(u, 0.7, 0.9, 0.05);
      return merge(stand([0, 0, 0.1 * on], [-2 * on, 0, 0]), { chest: { r: [-6 * on, 0, 2 * sh] }, head: { r: [-3 * on, 4 * sh, 5 * sh] } }, eyes(on > 0.7 || Math.abs(sh) > 0.2 ? 'shut' : 'open', on), jaw(3 * on),
        wings(u, { g: 1.5, up: 20 * on + 7 * sh, back: -12 * on + 3 * sh }), tail(u, { amp: 4, lift: 7 * on }), flower(u, 1 + 1.5 * Math.abs(sh), 3));
    },
  },
};
export default rigDef({ joints: D.joints, clips: { ...D.layered(Object.fromEntries(Object.entries(g).map(([n, a]) => [n, (t, u) => flower(u, ...a)]))), ...fidgets } });

// Miscarmen's rig: a sulky little ghost, all hair and temper. The model is a sculpt (sculpt/miscarmen.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips, on the ghosts' shared engine spirit() (rigs/darkone.mjs). It has no arms: head, hair and tail do the talking. Each lock
// of hair is a joint and lags behind the head; the two stars nod on their stalks and whip round for a blow; the grin and the open mouth are two parts that
// swap. Fidgets: every tuft bristles (idle_bristle), as before, and a hop and spin of spite (idle_twirl).
import { EYES, J } from '../sculpt/miscarmen.mjs';
import { skirtOf, spirit } from './darkone.mjs';
import { HIDE, K, merge, osc, rigDef, shake, win } from './lib/anim.mjs';

const LOCKS = ['lockA', 'lockB', 'lockC', 'lockD', 'lockE', 'lockF', 'curl'];
const parts = [
  ...LOCKS.map((n) => ({ name: n, parent: 'head', at: J[n] })), { name: 'grin', parent: 'head', at: J.grin }, { name: 'maw', parent: 'head', at: J.maw, scale: HIDE },
  ...['F', 'B', 'L', 'R'].map((k) => ({ name: `hem${k}`, parent: 'body', at: J[`hem${k}`] })), { name: 'tail1', parent: 'body', at: J.tail1 }, { name: 'tail2', parent: 'tail1', at: J.tail2 }, { name: 'tail3', parent: 'tail2', at: J.tail3 }, { name: 'twig', parent: 'tail1', at: J.twig },
];
/** The swap of the mouths: read off how far the pose opens the jaw. */
export const mouths = (pose) => { const o = Math.max(0, pose.jaw?.r?.[0] ?? 0); const open = o > 0.16; return merge(pose, { grin: { s: open ? HIDE : [1 + 0.5 * o, 1, 1 + 0.6 * o] }, maw: { s: open ? [0.72 + 0.3 * Math.min(1, o), 1, 0.35 + 0.65 * Math.min(1, o)] : HIDE } }); };
/** The stalks, [raise, swing forward, curl]: the stars whip round for the blow. */
const LASH = {
  windup: (u) => [10 * u, 24 * K(u, [[0, 0], [0.85, 1]]), 8 * u], lunge: (u) => { const h = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const p = K(u, [[0, 1], [0.24, 0]]); return [10 * p + 16 * h, 24 * p - 62 * h, 8 * p - 14 * h]; }, hurt: (u) => [14 * win(u, 0, 1.3, 0.2), 10 * shake(u, 3), 0],
  faint: (u) => [-7 * K(u, [[0.15, 0], [0.7, 1]]), 12 * u, 0], celebrate: (u) => [22 * win(u, 0.05, 1, 0.2), 12 * osc(u, 2), 10 * osc(u, 3)], enter: (u) => [K(u, [[0, -6], [0.6, 14], [1, 0]]), 0, 0], idle_bristle: (u) => [10 * win(u, 0.24, 0.86, 0.1), 3 * osc(u, 12) * win(u, 0.24, 0.8, 0.1), 0], idle_twirl: (u) => [16 * win(u, 0.2, 0.86, 0.15), -26 * win(u, 0.22, 0.8, 0.16), 0],
};
function layer(u, fx, clip) {
  const { back, up, g, n, out, sink } = fx; const f = (c, p) => g * osc(u, c, p); const [w, s, c] = (LASH[clip] ?? (() => [0, 0, 0]))(u); const m = clip === 'idle' ? 2 : 1;
  // hair: thrown back when it moves, standing up when it bristles (up), hanging when it is out cold
  const lock = (i, side) => { const lag = 0.12 * i; const stand = 1 + 0.012 * up - 0.06 * sink; return { r: [-back * 0.7 + 3.0 * f(m, 0.1 + lag) - 0.25 * up + 10 * sink, side * (0.5 * up + 6 * sink) + 2.2 * f(m, 0.35 + lag), 2 * f(n, lag)], s: [1, 1, stand] }; };
  return {
    lockA: lock(0, 1), lockB: lock(1, 0.3), lockC: lock(2, -1), lockD: lock(3, 1), lockE: lock(4, 1.2), lockF: lock(5, -1), curl: lock(6, -0.5), ...skirtOf('hem', u, { ...fx, out: out * 1.4 }, 3),
    tail1: { r: [2 * f(n, 0.2), -w * 0.5 - 2.5 * f(n, 0.1), s * 0.5 + 0.8 * back + 3 * f(n, 0.4)] }, tail2: { r: [0, -w * 0.4 - 3 * f(n, 0), s * 0.35 + 3 * f(n, 0.25)] }, tail3: { r: [4 * f(n, 0.5), -c - 4 * f(n, 0.85), s * 0.3 + 5 * f(n, 0.1)] }, twig: { r: [3 * f(n, 0.3), c + 5 * f(n, 0.6), s * 0.4 + 5 * f(n, 0.8)] },
  };
}

const { joints, clips } = spirit({
  J, E: EYES, parts, layer, after: mouths, bob: 1.1, pep: 1.3, lean: 9, dip: 1.4, open: 1, nod: 0.25, bow: 0.3, chin: -5, spin: 360,
  fidgets: ({ say, hover }) => ({
    // fidget: something displeases it: every lock stands on end, it hisses, and shakes itself flat again
    idle_bristle: { seconds: 2.2, pose: (t, u) => { const g = win(u, 0.02, 0.28, 0.1); const k = K(u, [[0.2, 0], [0.32, 1], [0.68, 1], [0.86, 0]]); const tr = osc(u, 22) * k; const wag = osc(u, 5) * win(u, 0.74, 0.98, 0.06); return say(u, 'idle_bristle', { p: [0.15 * tr, 0, hover(u, 1) + 1.2 * k - 0.4 * g], r: [6 * g - 6 * k, 0, 0], h: [4 * g - 4 * k, 4 * wag, 1.2 * tr + 16 * wag], eye: ['open', 0.5 * g, 1.3 * k], jaw: 0.85 * k, fx: { up: 34 * k - 8 * g, out: 7 * k, g: 1 + 1.2 * Math.abs(wag), n: 2 } }); } },
    // fidget: a hop and a spin, very pleased with itself
    idle_twirl: { seconds: 2, pose: (t, u) => { const o = win(u, 0.05, 0.92, 0.1); const j = Math.sin(Math.PI * K(u, [[0.2, 0], [0.8, 1]])); return say(u, 'idle_twirl', { p: [0, 0, hover(u, 1) + 2.4 * j], r: [0, 5 * osc(u, 1) * o, K(u, [[0.18, 0], [0.28, -14], [0.76, 372], [0.88, 360]])], h: [-4 * j, 0, 0], eye: [j > 0.2 ? 'happy' : 'open', 0], jaw: 0.12 * o, fx: { out: 9 * j, up: 8 * j, g: 1.5 } }); } },
  }),
});
export default rigDef({ joints, clips });

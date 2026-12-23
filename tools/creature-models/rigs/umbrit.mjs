// Umbrit's rig: a small hood with nobody in it, adrift on its smoke. The model is a sculpt (sculpt/umbrit.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips, which are the hovering ghost's (spirit() in rigs/darkone.mjs). The tip of the hood follows in two links, the cloak swings in
// four parts, the smoke trails in two. Small and shy: it bobs more than its elders and shrinks into its hood. Fidget: it hides and peeps out, then waves
// (idle_shy), as before.
import { EYES, HANDS, J } from '../sculpt/umbrit.mjs';
import { K, TAU, osc, rigDef, win } from './lib/anim.mjs';
import { skirtOf, spirit } from './darkone.mjs';

const parts = [
  { name: 'tip1', parent: 'head', at: J.tip1 }, { name: 'tip2', parent: 'tip1', at: J.tip2 }, ...['F', 'B', 'L', 'R'].map((k) => ({ name: `cloak${k}`, parent: 'chest', at: J[`cloak${k}`] })),
  { name: 'smoke1', parent: 'body', at: J.smoke1 }, { name: 'smoke2', parent: 'smoke1', at: J.smoke2 },
];
/** The hood's tip, the cloak and the smoke, a beat behind the body. */
function layer(u, fx, clip) {
  const { back, up, g, n, sink } = fx;
  return {
    root: { p: [0, 0, clip === 'faint' ? 0.6 * Math.max(0, up) / 5 : 0] }, tip1: { r: [-back * 0.4 - up * 0.5 + 2 * g * osc(u, n, 0.2), 2.4 * g * osc(u, n, 0.45), 0] }, tip2: { r: [-back * 0.7 - up * 0.9 + 4 * g * osc(u, n, 0.05), 4 * g * osc(u, n, 0.3), 0] },
    ...skirtOf('cloak', u, { ...fx, out: fx.out * 0.7 }, 1.6),
    smoke1: { r: [(back > 0 ? 0.35 : 0) * back, 2.4 * g * osc(u, n, 0.3), 3 * g * osc(u, n, 0.1)], s: [1 + 0.16 * sink, 1 + 0.16 * sink, 1 - 0.25 * sink] }, smoke2: { r: [(back > 0 ? 0.25 : -0.6) * back, 2 * g * osc(u, n, 0.05), 6 * g * osc(u, n, 0.85)] },
  };
}

const { joints, clips } = spirit({
  J, E: EYES, hands: HANDS, parts, layer, bob: 1.1, pep: 1.2, dip: 0.6, nod: 0.45, bow: 0.8, bend: 1.4,
  poses: { limp: [[0.8, -0.15, -0.6], [0.45, -0.35, -0.8]], up: [[0.9, -0.15, 0.5], [0.5, -0.3, 1]], ward: [[0.8, -0.75, 0.1], [-0.25, -0.75, 0.6]], shy: [[0.55, -0.85, 0.05], [-0.5, -0.7, 0.55]], wave: [[0.95, -0.2, 0.3], [0.35, -0.3, 1]] },
  fidgets: ({ say, hover }) => ({
    // fidget: it shrinks down into its hood with both hands before its face, peeps, and waves
    idle_shy: {
      seconds: 2.8,
      pose: (t, u) => {
        const h = K(u, [[0, 0], [0.13, 1], [0.44, 1], [0.56, 0]]); const w = K(u, [[0.5, 0], [0.62, 1], [0.86, 1], [0.97, 0]]); const wv = Math.sin(TAU * 5 * u) * win(u, 0.58, 0.9, 0.06);
        return say(u, 'idle_shy', { p: [0, 0.6 * h, hover(u, 1) * (1 - h) - 0.2 * h], s: [1 + 0.03 * h, 1 + 0.03 * h, 1 - 0.05 * h], r: [0, 3 * w, 0], c: [4 * h, 0, 6 * w], h: [5 * h, 9 * w, -7 * h * osc(u, 2) + 8 * w], eye: [w > 0.4 ? 'happy' : h > 0.7 && u < 0.3 ? 'shut' : 'open', 0.25 * h, w], ...arms(h, w, wv), grip: [20 * h - 10 * w, 20 * h], fx: { out: -2 * h, up: 4 * h - 3 * w } });
      },
    },
  }),
});
/** Both hands to its face by `h`; the left one up in a wave by `w`. */
function arms(h, w, wv) { return h > 0 ? { k: h, L: [[0, 'guard'], [1, 'shy']] } : { k: w, L: [[0, 'guard'], [1, 'wave']], R: [[0, 'guard']], sL: [0.35 * wv, 0, 0] }; }

export default rigDef({ joints, clips });

// Hyoryu Majin's rig: Hyoryu's skeleton and clips (rigs/hyoryu.mjs) gone mad: the jaw never quite shuts, the head twitches,
// everything it carries shakes harder. It keeps the wing-spreading fidget, trades the gentle play with the frost for a
// fit of rage, and has no `fly`: a battle form is never ridden.
import { TAU, K, merge, osc, win } from './lib/anim.mjs';
import { CLIPS, SIGNATURE, arms, chilled, coil, eyes, frost, make, rear, wings } from './hyoryu.mjs';

const GAPE = 21;
/** The base clip with an open jaw and a shiver in the head, the claws and the wing tips; `still` clips hold their last pose. */
const mad = (c, { still = false, gape = GAPE } = {}) => ({ ...c, pose: (t, u) => {
  const k = still ? 1 - u : 1; const n = Math.max(1, Math.round(c.seconds * 7));
  return merge(c.pose(t, u), {
    jaw: { r: [gape + 1.6 * osc(u, n) * k, 0, 0] }, head: { r: [0.7 * osc(u, n, 0.3) * k, 0, 0.9 * osc(u, n, 0.6) * k] },
    handL: { r: [2.4 * osc(u, n, 0.2) * k, 0, 0] }, handR: { r: [2.4 * osc(u, n, 0.7) * k, 0, 0] }, wing2L: { r: [0, 0.9 * osc(u, n, 0.1) * k, 0] }, wing2R: { r: [0, -0.9 * osc(u, n, 0.5) * k, 0] },
  });
} });

const { idle_frost: _calm, ...rest } = CLIPS;
const clips = Object.fromEntries(Object.entries(rest).map(([n, c]) => [n, mad(c, { still: n === 'faint' || n === 'windup', gape: n === 'celebrate' || n === 'lunge' ? 6 : GAPE })]));

// fidget: the cold in it boils over: it doubles up shaking, claws at its own head, and throws itself back with a scream
clips.idle_rage = {
  seconds: 3,
  pose: (t, u) => {
    const a = K(u, [[0, 0], [0.18, 1], [0.48, 1], [0.6, 0]]); const b = K(u, [[0.48, 0], [0.62, 1], [0.8, 1], [0.97, 0]]);
    const sh = Math.sin(TAU * 21 * u) * Math.max(a, b);
    return merge(rear(u, { lean: 34 * a - 22 * b, twist: 2.4 * sh, sway: 1 }), coil(u, { amp: 1.6 + 1.4 * b, cycles: 1, lift: 3 * b }), frost(u, { g: 1.2, flare: 16 * b, up: 7 * a - 8 * b, swirl: 40 * b }), wings(1.4 * b, -14 * a + 2 * sh, -20 * a + 4 * sh), {
      head: { r: [10 * a - 9 * b, 2 * sh, 2.5 * sh] }, jaw: { r: [GAPE - 6 * a + 22 * b * win(u, 0.5, 0.9, 0.08), 0, 0] }, ...eyes(0.12 + 0.7 * a),
      ...arms(u, [[0, 'guard'], [0.18, 'ward'], [0.48, 'ward'], [0.63, 'raise'], [0.8, 'raise'], [0.97, 'guard']], [0, 0, 0.03 * sh]),
    });
  },
};
// the film's own, with the shiver in it; the roars already have the jaw open
clips.signature = mad(SIGNATURE, { gape: 9 });
export default chilled(make({ clips, only: true }));

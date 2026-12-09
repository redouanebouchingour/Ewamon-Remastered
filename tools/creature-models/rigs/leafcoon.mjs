// Leafcoon's rig: a leaf cocoon hanging by a twine knot from a twig. The twig, the knot and the leaf on the twig are the
// body; the cocoon is the head, pivoting at the knot, so the floater's head turns swing it like a pendulum and its spin
// twirls it on its string. The right side leaf and the upper left one are the arms, the leaf tips at the bottom a tail,
// the eyes in the slit one decal. Numbers are scad/leafcoon.scad's.
import { K, TAU, both, merge, osc, rigDef, win } from './lib/anim.mjs';
import { floaterClips } from './lib/floater.mjs';
import { near } from './lib/geo.mjs';

const EX = -0.4;
const LEAF = [[0.5, 0.68, 0.13], [0.36, 0.52, 0.12]];
const TWINE = [0.85, 0.81, 0.44];
const BARK = [0.56, 0.33, 0.14];
const EYES = [[0.85, 0.55, 0.1], [0.94, 0.79, 0.09], [0.97, 0.92, 0.56]];
// the side leaves' bases: armL (right, +X), armR (upper left), the lower left one stays on the cocoon
const SIDE = [['armL', [6.9, -2, 15.5]], ['armR', [-7.3, -2, 22.8]], ['head', [-5.2, -3, 12.4]]];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [EX, 0, 35.8] },
  { name: 'head', parent: 'body', at: [EX, 0, 32.6] },
  { name: 'eyes', parent: 'head', at: [-1.3, -7.6, 23] },
  { name: 'armL', parent: 'head', at: [6.9, -2, 15.5] },
  { name: 'armR', parent: 'head', at: [-7.3, -2, 22.8] },
  { name: 'tail1', parent: 'head', at: [-1.85, -2, 8.2] },
];

function assign(c, rgb) {
  if (EYES.some((e) => near(rgb, e, 0.03)) && c[1] < -5) return 'eyes';
  if (near(rgb, BARK, 0.04)) return 'body';
  if (near(rgb, TWINE, 0.04)) return c[2] > 30.8 && Math.hypot(c[0] - EX, c[1]) < 3.6 ? 'body' : 'head';
  if (LEAF.some((l) => near(rgb, l, 0.025))) {
    if (c[2] > 28.5) return 'body';                                      // the leaf on the twig
    if (c[2] < 8.6) return 'tail1';                                      // the leaf tips at the bottom
    let best = 'head', d = Infinity;
    for (const [name, p] of SIDE) {
      const e = Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]);
      if (e < d) { d = e; best = name; }
    }
    return best;
  }
  return 'head';
}

const clips = floaterClips({ tail: ['tail1'], bob: 0.6 });
delete clips.idle_cackle;

// fidget: squirms inside its wrappings, twisting one way and the other, the leaves flapping, the eyes squeezing
clips.idle_wriggle = {
  seconds: 2.2,
  pose: (t, u) => {
    const on = win(u, 0.1, 0.85, 0.08);
    const w = Math.sin(TAU * 5 * u) * on;
    return merge({
      body: { p: [0, 0, 0.3 * on] },
      head: { r: [3 * w, 6 * w, 14 * Math.sin(TAU * 2.5 * u) * on], s: [1 - 0.04 * on, 1 - 0.04 * on, 1 + 0.05 * Math.abs(w)] },
      eyes: { s: [1, 1, 1 - 0.25 * on] },
      ...both('arm', { r: [0, -20 * w, 0] }),
      tail1: { r: [0, 0, 18 * w] },
    });
  },
};

// fidget: peeks out: the eyes widen and the cocoon leans forward on its string, then it pulls back, shy
clips.idle_peek = {
  seconds: 2.4,
  pose: (t, u) => {
    const lean = K(u, [[0, 0], [0.25, 1], [0.6, 1], [0.7, -0.4], [0.85, 0]]);
    return {
      head: { r: [10 * lean, 0, 6 * osc(u, 1) * win(u, 0.25, 0.6, 0.08)] },
      eyes: { s: [1 + 0.12 * Math.max(0, lean), 1, 1 + 0.2 * Math.max(0, lean)] },
      ...both('arm', { r: [0, 10 * Math.min(0, lean), 0] }),
    };
  },
};

export default rigDef({ joints, assign, clips });

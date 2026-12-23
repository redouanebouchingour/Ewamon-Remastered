// Leafcoon's rig: a cocoon on a string. The model is a sculpt (sculpt/leafcoon.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips. The twig hangs in the air above it, as if somebody held it, and the cocoon swings from it: whatever the twig does, the cocoon does a beat later, its
// lower half later still, the leaves last. Two eyes in the dark that narrow, widen and shut to a line. Knocked out, the string goes slack and it is all
// lying on the ground. Fidgets: `idle_wriggle` (something squirms in there), `idle_peek`, `idle_twirl` (it winds itself up and spins back).
import { EYES, J } from '../sculpt/leafcoon.mjs';
import { faceRig } from './grubolt.mjs';
import { K, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';

const { joints: faceJoints, face } = faceRig(EYES, null, 'cocoon');
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'twig', parent: 'root', at: J.twig }, { name: 'twigLeaf', parent: 'twig', at: J.twigLeaf }, { name: 'cocoon', parent: 'twig', at: J.cocoon }, { name: 'belly', parent: 'cocoon', at: J.belly }, ...faceJoints,
  ...['L', 'R'].map((s) => ({ name: `leaf${s}`, parent: 'cocoon', at: J.leaf[s] })), { name: 'leafB', parent: 'belly', at: J.leaf.B }, { name: 'tail1', parent: 'belly', at: J.tail }, { name: 'tail2', parent: 'belly', at: J.tailB },
];
/** The twig: where and how it tilts; the cocoon under it: swung by `sw` (forward and back, to the side, twisted), bent by `bend`, stretched by `q`. */
const hang = ({ p = [0, 0, 1], twig = [0, 0, 0], sw = [0, 0, 0], bend = [0, 0, 0], q = 0 } = {}) => ({ twig: { p, r: twig }, cocoon: { r: sw, s: [1 - 0.5 * q, 1 - 0.5 * q, 1 + q] }, belly: { r: bend, s: [1 - 0.3 * q, 1 - 0.3 * q, 1] } });
/** The leaves: raised by `up`, beating by `fl` n times a clip; the lowest trail by `tr`. */
const leaves = (u, { up = 0, fl = 3, n = 2, tr = [0, 0, 0] } = {}) => ({
  leafL: { r: [0, -up - fl * osc(u, n, 0.1), 0] }, leafR: { r: [0, up + fl * osc(u, n, 0.3), 0] }, leafB: { r: [0, up + fl * osc(u, n, 0.55), 0] }, tail1: { r: [tr[0] + 0.7 * fl * osc(u, n, 0.4), tr[1], tr[2]] }, tail2: { r: [tr[0] - 0.6 * fl * osc(u, n, 0.65), tr[1] * 1.2, tr[2]] },
  twigLeaf: { r: [1.2 * fl * osc(u, n, 0.2), 1.5 * fl * osc(u, n, 0.05), 0] },
});

const clips = {
  // it hangs there, turning a little on its string, first one way and then the other; the eyes follow you
  idle: {
    seconds: 4,
    pose: (t, u) => ({ ...hang({ p: [0, 0, 1.0 + 0.45 * osc(u, 2)], twig: [0, 0.8 * osc(u, 1, 0.1), 0], sw: [1.4 * osc(u, 2, 0.2), 2.2 * osc(u, 1, -0.05), 9 * osc(u, 1, -0.2)], bend: [1.2 * osc(u, 2, 0.05), 1.8 * osc(u, 1, -0.2), 2 * osc(u, 1, -0.3)], q: 0.008 * osc(u, 2, 0.2) }), ...face('open', blinks(u, [[0.3, 0.335], [0.72, 0.75], [0.77, 0.8]])), ...leaves(u, { fl: 4 }) }),
  },
  // carried along: the twig ahead, the cocoon swinging out behind it
  walk: {
    seconds: 0.8,
    pose: (t, u) => ({ ...hang({ p: [0, -0.8, 2.0 + 0.7 * osc(u, 2)], twig: [2, 3 * osc(u, 1), 0], sw: [9 + 3 * osc(u, 2, -0.1), 7 * osc(u, 1, -0.2), 5 * osc(u, 1, -0.25)], bend: [5 + 3 * osc(u, 2, -0.25), 5 * osc(u, 1, -0.34), 0], q: 0.02 * osc(u, 2, -0.15) }), ...face('open'), ...leaves(u, { up: -6, fl: 9, n: 2, tr: [14, 7 * osc(u, 1, -0.45), 0] }) }),
  },
  // fidget: it turns on its string to look at something, and slowly lets itself turn back
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.2, 1.15], [0.3, 1], [0.7, 1], [0.92, -0.15], [1, 0]]); return { ...hang({ p: [0, 0, 1 + 0.3 * osc(u, 2)], sw: [3 * on, 5 * on, 28 * on], bend: [0, 2 * on, 9 * on - 3 * win(u, 0.1, 0.3, 0.06)] }), ...face('open', 0.35 * win(u, 0.34, 0.66, 0.05) + blinks(u, [[0.24, 0.28], [0.78, 0.82]])), ...leaves(u, { up: 6 * on, fl: 4 }) }; },
  },
  // fidget: something squirms in there; the eyes squeeze, the leaves flap, and it hangs still again
  idle_wriggle: {
    seconds: 2.2,
    pose: (t, u) => { const on = win(u, 0.08, 0.8, 0.1); const w = osc(u, 5) * on; const v = osc(u, 5, -0.2) * on; return { ...hang({ p: [0.2 * w, 0, 1 + 0.5 * on], twig: [0, 2.5 * w, 0], sw: [2 * v, 6 * w, 12 * osc(u, 5, 0.25) * on], bend: [3 * w, -13 * v, 9 * w], q: 0.035 * osc(u, 10) * on }), ...face(on > 0.5 ? 'shut' : 'open', on), ...leaves(u, { up: 10 * on, fl: 3 + 13 * on, n: 10, tr: [0, 12 * v, 0] }) }; },
  },
  // fidget: it leans out on its string to see better, eyes wide, thinks better of it and draws back
  idle_peek: {
    seconds: 2.4,
    pose: (t, u) => { const l = K(u, [[0, 0], [0.24, 1], [0.58, 1], [0.68, -0.5], [0.86, 0.1], [1, 0]]); const w = Math.max(0, l); return { ...hang({ p: [0, 0, 1 + 0.4 * w], sw: [-11 * l, 0, 8 * osc(u, 2) * win(u, 0.26, 0.58, 0.07)], bend: [-5 * l, 0, 0], q: 0.03 * w }), ...face('open', Math.max(-0.35 * w, blinks(u, [[0.4, 0.44]]), 0.8 * win(u, 0.6, 0.78, 0.05))), ...leaves(u, { up: 12 * w - 14 * Math.max(0, -l), fl: 3, tr: [5 * l, 0, 0] }) }; },
  },
  // fidget: it winds itself up on the string and spins back, once round, a little dizzy
  idle_twirl: {
    seconds: 3,
    pose: (t, u) => { const z = K(u, [[0, 0], [0.3, -85], [0.38, -85], [0.72, 392], [0.86, 352], [1, 360]]); const sp = win(u, 0.4, 0.74, 0.1); const diz = win(u, 0.72, 0.96, 0.07); return { ...hang({ p: [0, 0, 1 + 0.7 * sp], sw: [0, 3 * osc(u, 6) * diz, z >= 359.9 ? 0 : z], bend: [0, 4 * osc(u, 6, -0.15) * diz, -14 * sp], q: 0.03 * sp }), ...face(sp > 0.4 || diz > 0.6 ? 'shut' : 'open', Math.max(sp, diz)), ...leaves(u, { up: 24 * sp, fl: 3 + 4 * diz, n: 6 }) }; },
  },
  // battle: it swings back on the string
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { ...hang({ p: [0, 0.8 * w, 1 + 1.6 * w], twig: [4 * w, 0, 0], sw: [21 * w, 0, -8 * w], bend: [8 * w, 0, 0], q: -0.03 * w }), ...face('open', 0.45 * w), ...leaves(u, { up: 14 * w, fl: 2, tr: [12 * w, 0, 0] }) }; } },
  // battle: and comes through like a wrecking ball; it hits at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.26, 0]]); const hit = K(u, [[0.08, 0], [0.38, 1], [0.58, 0.95], [1, 0]]); return { ...hang({ p: [0, 0.8 * pre - 2.4 * hit, 1 + 1.6 * pre + 1.4 * hit], twig: [4 * pre - 5 * hit, 0, 0], sw: [21 * pre - 40 * hit, 0, -8 * pre], bend: [8 * pre - 13 * hit, 0, 0], q: 0.05 * hit - 0.03 * pre }), ...face('open', 0.45), ...leaves(u, { up: 14 * pre - 16 * hit, fl: 3, tr: [12 * pre - 22 * hit, 0, 0] }) }; },
  },
  // battle: hit: it flies up on the string, spinning
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 4); return { ...hang({ p: [0.5 * sh, 0.6 * k, 1 + 1.2 * k], twig: [5 * k, 7 * sh, 0], sw: [13 * k, 12 * sh, 16 * sh], bend: [7 * k, -12 * sh, 0], q: -0.05 * k }), ...face(u > 0.05 ? 'shut' : 'open', k), ...leaves(u, { up: 26 * k, fl: 10, n: 4, tr: [10 * k, 10 * sh, 0] }) }; } },
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...hang({ p: [0, 0.6 * k, 1 + 0.6 * k], sw: [8 * k, 0, 10 * k], bend: [-12 * k, 0, 0], q: -0.05 * k }), ...face(k > 0.5 ? 'shut' : 'open', k), ...leaves(u, { up: -14 * k, fl: 2, tr: [-16 * k, 0, 0] }) }; } },
  // battle: knocked out: the string goes slack; it sits down on the ground, tips, and the twig comes to rest on its head
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.26, 0.07); const d = K(u, [[0.2, 0], [0.52, 1], [0.62, 0.86], [0.72, 1]]); const e = smooth((u - 0.4) / 0.5); const sway = shake(u, 2) * (1 - e);
      return { root: { r: [0, 0, 0] }, ...hang({ p: [1.6 * e, 0.6 * e, 1 + 1.2 * jolt - 5.6 * d], twig: [6 * e, 15 * e, 0], sw: [-12 * jolt - 3 * e, 10 * sway - 3 * e, 8 * e], bend: [-6 * jolt + 2 * e, -9 * sway + 8 * e, 0], q: -0.03 * d }), ...face(u > 0.05 ? 'shut' : 'open', 1), ...leaves(u, { up: 20 * jolt - 34 * e, fl: 4 * (1 - e), tr: [-52 * d, 0, 0] }), tail2: { r: [44 * d, -30 * d, 0] } };
    },
  },
  // battle: won: it bounces on the string and swings from side to side
  celebrate: { seconds: 0.6, pose: (t, u) => { const k = K(u, [[0.06, 0], [0.24, 1], [0.84, 1], [1, 0]]); const b = Math.abs(osc(u, 2)) * k; return { ...hang({ p: [0, 0, 1 + 3.2 * b], twig: [0, 5 * osc(u, 2) * k, 0], sw: [0, 13 * osc(u, 2, -0.08) * k, 10 * osc(u, 2) * k], bend: [0, 9 * osc(u, 2, -0.2) * k, 0], q: 0.05 * osc(u, 4, 0.1) * k }), ...face(k > 0.35 ? 'happy' : 'open'), ...leaves(u, { up: 20 * k, fl: 4 + 12 * k, n: 4, tr: [0, 10 * osc(u, 2, -0.3) * k, 0] }) }; } },
  // battle: let down on its string: a drop, a bounce, and it opens its eyes
  enter: { seconds: 0.45, pose: (t, u) => { const z = K(u, [[0, 7], [0.34, -0.6], [0.56, 2.4], [0.78, 0.5], [1, 1]]); const c = 1 - smooth(u / 0.5); const s = shake(u, 2); return { ...hang({ p: [0, 0, Math.max(0.4, z)], sw: [4 * s, 6 * s, 60 * c], bend: [0, -6 * s, 14 * c], q: 0.06 * osc(u, 1.6) * (1 - u) }), ...face(u < 0.4 ? 'shut' : 'open', u < 0.4 ? 1 : 0), ...leaves(u, { up: 26 * c, fl: 5, n: 3 }) }; } },
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...hang({ p: [0, 0, 1 + 3.4 * k], sw: [0, 0, -40 * k], bend: [0, 0, -12 * k], q: -0.03 * k }), ...face(k > 0.4 ? 'shut' : 'open', k), ...leaves(u, { up: -12 * k, fl: 2 }) }; } },
};
export default rigDef({ joints, clips });

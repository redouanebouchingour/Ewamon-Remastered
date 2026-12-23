// Pyremoth's rig: a plush moth that hangs in the air on four wings of flame. The model is a sculpt (sculpt/pyremoth.mjs) with its own skin weights; this file has the skeleton (its
// pivots) and what is its own. Every contract clip comes from `spirit` (rigs/darkone.mjs): it hovers, glides, claws and bows. The wings open and close about the upright axis, the lower
// pair late, so they always show their faces; the feelers bend in two links, the feet dangle, the plum wisp trails, and scales of fire sift down below. Fidgets as before: it basks with
// its wings fanned slowly wide, and sneezes a shower of sparks.
import { EYES, HANDS, J } from '../sculpt/pyremoth.mjs';
import { SIDES, pair, spirit } from './darkone.mjs';
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';

const parts = [
  ...SIDES.flatMap((s) => [{ name: `wing${s}`, parent: 'chest', at: J.wing[s] }, { name: `wing2${s}`, parent: 'body', at: J.wing2[s] }, { name: `ant${s}`, parent: 'head', at: J.ant[s] }, { name: `ant2${s}`, parent: `ant${s}`, at: J.ant2[s] }, { name: `leg${s}`, parent: 'body', at: J.leg[s] }]),
  { name: 'tail', parent: 'body', at: J.tail }, ...J.flakes.map((at, i) => ({ name: `flake${i + 1}`, parent: 'root', at })),
];
/** How often the wings beat in each clip (whole beats, so loops close) and how far, in degrees; the rest is a flutter. */
const BEATS = { idle: [6, 11], walk: [3, 15], idle_look: [4, 11], windup: [1, 6], lunge: [1, 14], hurt: [1, 10], recoil: [1, 6], faint: [2, 12], celebrate: [4, 18], enter: [2, 20], exit: [2, 14] };
/** Wings swept back by `back` degrees (below 0 brought forward), raised by `up`. */
export const wings = (back, up = 0, back2 = back, up2 = up) => merge(pair('wing', [0, -up, back]), pair('wing2', [0, up2 * 0.7, back2]));
function layer(u, fx, clip) {
  const { back, out, up, g, sw, sink = 0 } = fx; const [n, a0] = BEATS[clip] ?? [4, 10]; const a = a0 * (1 - 0.85 * sink); const b = (p) => osc(u, n, p);
  return merge(wings(a * b(0) + 0.35 * back - 0.5 * out + 8 * sink, 0.35 * a * b(-0.2) + 0.5 * up - 13 * sink, 0.8 * a * b(-0.14) + 0.5 * back - 0.4 * out + 6 * sink, 0.3 * a * b(-0.32) + 0.3 * up - 2 * sink), {
    antL: { r: [-0.8 * back + 0.4 * up + 3 * g * osc(u, 2, 0.1), 2 * osc(u, 1, 0.2) + 10 * sink, 0] }, antR: { r: [-0.8 * back + 0.4 * up + 3 * g * osc(u, 2, 0.35), 2 * osc(u, 1, 0.45) - 10 * sink, 0] }, ant2L: { r: [-0.9 * back + 5 * g * osc(u, 2, -0.05) + 12 * sink, 5 * sink, 0] }, ant2R: { r: [-0.9 * back + 5 * g * osc(u, 2, 0.2) + 12 * sink, -5 * sink, 0] },
    legL: { r: [1.1 * back + 4 * osc(u, 2, 0.1) - 20 * sink, 0, sw] }, legR: { r: [1.1 * back + 4 * osc(u, 2, 0.45) - 20 * sink, 0, sw] }, tail: { r: [1.2 * back + 5 * osc(u, 2, 0.3), 0, 6 * osc(u, 1, 0.1) + sw] },
    ...Object.fromEntries(J.flakes.map((p, i) => [`flake${i + 1}`, { p: [0.8 * osc(u, 1, 0.27 * i), 0.15 * back, 0.9 * osc(u, 1, 0.31 * i + 0.1) + 0.12 * up], r: [0, 22 * osc(u, 1, 0.23 * i), 30 * osc(u, 1, 0.4 * i)], s: Math.max(0.05, 1 - 0.95 * sink) }])),
  });
}
const { joints, clips } = spirit({
  J, E: EYES, hands: HANDS, parts, layer, bob: 1.1, lean: 10, dip: 3.2, nod: 0.6, bow: 0.7, bend: 1.9, pep: 0.9,
  poses: { back: [[0.85, 0.1, 0.4], [0.5, -0.4, 0.85]], up: [[0.85, -0.3, 0.45], [0.3, -0.45, 0.95]], wide: [[0.95, -0.2, 0.1], [0.8, -0.5, 0.4]], trail: [[0.75, 0.0, -0.65], [0.5, -0.4, -0.75]], limp: [[0.6, -0.2, -0.75], [0.15, -0.5, -0.85]] },
  fidgets: ({ say, hover }) => ({
    // fidget: it basks: the wings fan open wide, slowly, and close, and open again
    idle_bask: { seconds: 3.2, pose: (t, u) => { const k = K(u, [[0, 0], [0.22, 1], [0.44, 0.25], [0.66, 1], [0.92, 0]]); return merge(say(u, 'idle_bask', { p: [0, 0, hover(u, 1) + 0.9 * k], r: [-3 * k, 0, 0], c: [-3 * k, 0, 2 * osc(u, 1)], h: [-3 * k, 0, 4 * osc(u, 1, 0.1)], eye: [k > 0.85 ? 'happy' : 'open', 0.2 * k], k, L: [[0, 'guard'], [1, 'wide']], sL: [0, 0, -0.35], sR: [0, 0, -0.35], grip: [-6 * k, -6 * k], fx: { up: 5 * k, g: 0.6 } }), wings(-15 * k, 9 * k, -10 * k, 12 * k)); } },
    // fidget: a tickle, a breath held, and a sneeze that shakes every scale off its wings
    idle_sneeze: { seconds: 2, pose: (t, u) => { const pre = K(u, [[0, 0], [0.4, 1], [0.47, 0]]); const go = win(u, 0.45, 0.66, 0.035); const q = Math.sin(TAU * 12 * u) * win(u, 0.48, 0.86, 0.05); return merge(say(u, 'idle_sneeze', { p: [0, 0.6 * pre - 0.9 * go, hover(u, 1) + 0.5 * pre - 0.7 * go], r: [-4 * pre + 6 * go, 0, 0], c: [-5 * pre + 8 * go, 0, 0.8 * q], h: [-6 * pre + 6 * go, 1.4 * q, 0], eye: [pre > 0.55 || go > 0.4 ? 'shut' : 'open', 0.5 * pre], k: Math.max(pre, go), L: [[0, 'guard'], [1, 'ward']], grip: [12 * go, 12 * go], fx: { back: -6 * pre + 9 * go, g: 1 + go } }), wings(12 * go + 4 * q, 3 * q), Object.fromEntries(J.flakes.map((p, i) => [`flake${i + 1}`, { p: [p[0] * 0.25 * go, 0, -0.5 * go], s: 1 + 0.35 * go }]))); } },
  }),
});
export default rigDef({ joints, clips });

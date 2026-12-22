// Luxtrik's rig: a mantis that sits in the undergrowth and is part of it. The model is a sculpt (sculpt/luxtrik.mjs) with its own skin weights; the skeleton and
// the contract clips come from `bug()` (rigs/ironcarab.mjs), six feet planted by IK, unhurried. Here: the four leaf wings ride a joint each, sway in the wind and
// buzz when it means it; the twig feelers bob; the front pair are gauntlets that strike. Fidgets: `idle_clack` (it clacks its prongs together twice, proud of
// them), `idle_buzz` (the leaves blur, it lifts onto its toes, leaves settle).
import { EYES, J, LEGS, MOUTH } from '../sculpt/luxtrik.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { bug } from './ironcarab.mjs';

const SIDES = ['L', 'R'];
/** The wings: raised by `up` degrees (below 0 they droop), swept back by `back`, beating by `beat` degrees `n` times a clip, the hind pair a step behind; a sway in the wind on top. */
const wings = (u, { up = 0, back = 0, beat = 0, n = 2, sway = 1.6, m = 2 } = {}) => Object.fromEntries(SIDES.flatMap((s, i) => { const k = s === 'L' ? -1 : 1; return [['wing', 1, 0], ['wing2', 0.8, 0.18]].map(([w, a, ph]) => [`${w}${s}`, { r: [-back * a * 0.6 + sway * osc(u, m, ph + 0.3 * i), k * (up * a + beat * a * osc(u, n, -ph)) + sway * 0.6 * osc(u, m, ph + 0.2 + 0.3 * i), -k * -back * a] }]); }));
const AIR = { idle: { m: 4 }, walk: { up: -6, back: 10, sway: 3, m: 1 }, hurt: { up: 16, back: 10, beat: 7, n: 2 }, recoil: { up: -10, back: 22 } };

const rig = bug({
  legs: LEGS, eyes: EYES, mouth: MOUTH, head: J.head, abdomen: J.abdomen, mand: J.mand, ant: J.ant, pivot: [0, 3, 12], drop: 3.8, walk: { A: 2.8, lift: 2.2, seconds: 0.7 },
  extra: SIDES.flatMap((s) => [{ name: `wing${s}`, parent: 'root', at: J.wing[s] }, { name: `wing2${s}`, parent: 'root', at: J.wing2[s] }]),
  every: (name, t, u) => (AIR[name] ? wings(u, name === 'recoil' ? { up: -10 * win(u, 0.05, 0.95, 0.3), back: 22 * win(u, 0.05, 0.95, 0.3) } : name === 'hurt' ? { up: 16 * win(u, 0, 1.3, 0.2), beat: 7 * (1 - u), n: 2 } : AIR[name]) : null),
  add: {
    idle_look: (t, u) => wings(u, {}), enter: (t, u) => wings(u, { up: -26 * (1 - smooth((u - 0.2) / 0.35)) + 12 * win(u, 0.45, 0.98, 0.2), back: 26 * (1 - smooth((u - 0.2) / 0.35)), m: 1 }), exit: (t, u) => wings(u, { up: 6 * win(u, 0, 1.2, 0.3), m: 1 }),
    faint: (t, u) => { const d = smooth((u - 0.3) / 0.55); return wings(u, { up: 14 * win(u, 0, 0.3, 0.08) - 34 * d, back: 16 * d, sway: 2 * (1 - d) }); },
    celebrate: (t, u) => wings(u, { up: 8 * win(u, 0, 1, 0.2), beat: 15 * win(u, 0.05, 0.97, 0.12), n: 6, sway: 0 }),
  },
  clips: {
    // battle: a mantis's guard: both gauntlets drawn up, leaves flared
    windup: { seconds: 0.25, pose: (t, u, { stand, head, mand, ant, face, abd, sgn }) => { const w = smooth(u / 0.85); return merge(stand([0, 2.4 * w, 0.8 * w], [-14 * w, 0, 0], Object.fromEntries(SIDES.map((s) => [`1${s}`, { p: [sgn(s) * -3.0 * w, 1.5 * w, 13 * w], r: [-64 * w, 0, 0] }]))), head(9 * w), mand(18 * w), ant(u, { amp: 2, back: 14 * w }), abd(0, 3 * w), wings(u, { up: 13 * w, sway: 0 }), face('open', 0.1 * w, 0.4 * w)); } },
    // battle: both shoot out; they land at u = 0.4
    lunge: {
      seconds: 0.3,
      pose: (t, u, { stand, head, mand, ant, face, abd, sgn }) => {
        const pre = K(u, [[0, 1], [0.18, 1], [0.38, 0]]); const go = K(u, [[0.06, 0], [0.38, 1], [0.6, 1], [1, 0]]);
        return merge(stand([0, 2.4 * pre - 3.8 * go, 0.8 * pre], [-14 * pre + 4 * go, 0, 0], Object.fromEntries(SIDES.map((s) => [`1${s}`, { p: [sgn(s) * (-3.0 * pre - 4.6 * go), 1.5 * pre - 6.0 * go, 13 * pre + 3.4 * go], r: [-64 * pre - 14 * go, 0, 0] }]))), head(9 * pre - 5 * go), mand(18 * pre + 6 * go), ant(u, { amp: 2, back: 14 * pre + 16 * go }), abd(0, 3 * pre), wings(u, { up: 13 * pre - 12 * go, back: 18 * go, sway: 0 }), face('open', 0.15, 0.6 * go));
      },
    },
    // fidget: it brings the prongs together, clack, clack
    idle_clack: { seconds: 2.4, pose: (t, u, { stand, head, mand, ant, face, abd, sgn }) => { const on = K(u, [[0, 0], [0.2, 1], [0.72, 1], [0.92, 0]]); const c = Math.max(win(u, 0.32, 0.4, 0.035), win(u, 0.5, 0.58, 0.035)); const glad = u > 0.6 && u < 0.88; return merge(stand([0, 1.4 * on, 0.7 * on], [-10 * on, 0, 0], Object.fromEntries(SIDES.map((s) => [`1${s}`, { p: [sgn(s) * (-2.4 - 5.4 * c) * on, -1.0 * on, (10.5 + 0.8 * c) * on], r: [-48 * on, 0, 0] }]))), head(5 * on + 3 * c), mand(6 * on + 8 * c), ant(u, { amp: 5, n: 3 }), abd(on), wings(u, { up: 5 * on + 5 * c }), face(glad ? 'happy' : 'open', 0.3 * c)); } },
    // fidget: the leaves blur, it rises onto its toes, and lets itself down again
    idle_buzz: { seconds: 2, pose: (t, u, { stand, head, mand, ant, face, abd }) => { const on = K(u, [[0, 0], [0.18, 1], [0.68, 1], [0.86, 0]]); return merge(stand([0, 0, 1.6 * on], [2 * on, 0, 0]), head(-4 * on), mand(4 * on), ant(u, { amp: 4, n: 6, back: 10 * on }), abd(on), wings(u, { up: 6 * on, beat: 13 * on, n: 14, sway: 1.2 * (1 - on) }), face(on > 0.6 ? 'happy' : 'open')); } },
  },
});

export default rigDef({ joints: rig.joints, clips: rig.clips });

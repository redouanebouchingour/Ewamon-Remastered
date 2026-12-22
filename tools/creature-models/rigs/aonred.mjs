// Aonred's rig: a crowned shadow riding its own whirlwind of fire. The model is a sculpt (sculpt/aonred.mjs) with its own skin weights; this file has the skeleton
// (its pivots) and the clips, on the ghosts' shared engine spirit() (rigs/darkone.mjs). The phoenix out of its crown has a neck, a head and two links of plume and
// looks about on its own; the wings beat in two bones; each ball of fire keeps upright under its claw; plates swing in four parts, the sash in two; the pool
// rocks to and fro on the ground, the whirl over it wrings. Fidgets: the wings thrown open (idle_spread), as before, and the phoenix's cry (idle_cry).
import { EYES, HANDS, J } from '../sculpt/aonred.mjs';
import { SIDES, lick, pair, skirtOf, spirit, upright } from './darkone.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';

const parts = [
  { name: 'neck', parent: 'head', at: J.neck }, { name: 'bird', parent: 'neck', at: J.bird }, { name: 'plume1', parent: 'bird', at: J.plume1 }, { name: 'plume2', parent: 'plume1', at: J.plume2 },
  ...SIDES.flatMap((s) => [{ name: `wing${s}`, parent: 'chest', at: J.wing[s] }, { name: `wing2${s}`, parent: `wing${s}`, at: J.wing2[s] }, { name: `orb${s}`, parent: `fore${s}`, at: J.orb[s] }, { name: `torch${s}`, parent: 'chest', at: J.torch[s] }]),
  ...['F', 'B', 'L', 'R'].map((k) => ({ name: `skirt${k}`, parent: 'body', at: J[`skirt${k}`] })), { name: 'sash1', parent: 'body', at: J.sash1 }, { name: 'sash2', parent: 'sash1', at: J.sash2 }, { name: 'whirl', parent: 'root', at: J.whirl }, { name: 'pool', parent: 'root', at: J.pool },
];
/** How far the wings are raised and thrown back in each clip, at u. */
const WINGS = {
  idle: (u) => [4 * osc(u, 2), 0], walk: (u) => [6 + 13 * osc(u, 1, 0.1), 10], windup: (u) => [22 * K(u, [[0, 0], [0.8, 1]]), -8 * u], lunge: (u) => [22 * K(u, [[0, 1], [0.3, 0]]) - 16 * win(u, 0.2, 0.9, 0.18), 14 * win(u, 0.2, 0.95, 0.18)], hurt: (u) => [16 * win(u, 0, 1.4, 0.2), 10],
  faint: (u) => [-26 * K(u, [[0.15, 0], [0.75, 1]]), 6 * u], celebrate: (u) => [win(u, 0.05, 1, 0.14) * (16 + 16 * osc(u, 3)), 0], enter: (u) => [K(u, [[0, -26], [0.3, -20], [0.62, 20], [1, 0]]), 0], exit: (u) => [-10 * K(u, [[0, 0], [0.6, 1]]), 0], idle_spread: (u) => [K(u, [[0, 0], [0.2, -14], [0.38, 26], [0.72, 22], [1, 0]]) + 3 * osc(u, 10) * win(u, 0.36, 0.76, 0.08), 0], idle_cry: (u) => [K(u, [[0, 0], [0.3, 12], [0.7, 12], [1, 0]]), 0],
};
function layer(u, fx, clip) {
  const { back, up, n, fl, g, sink } = fx; const q = clip === 'idle' ? 10 : clip.startsWith('idle') ? 8 : 4; const f = (p) => osc(u, q / 2, p); const [w, b] = (WINGS[clip] ?? (() => [2 * osc(u, 1), 0]))(u); const w2 = (WINGS[clip] ?? (() => [2 * osc(u, 1), 0]))(Math.max(0, u - 0.05))[0];
  const loop = clip === 'idle' ? [4 * osc(u, 2, -0.12), 0] : clip === 'walk' ? [6 + 13 * osc(u, 1, -0.08), 10] : [w2, b]; const turn = clip === 'idle' ? K(u, [[0, 0], [0.2, -16], [0.42, -16], [0.6, 14], [0.82, 14], [1, 0]]) : 0; const s = 0.35 + 0.65 * fl;
  return {
    neck: { r: [-back * 0.4 + 2 * osc(u, n, 0.15) + 14 * sink, 2.5 * osc(u, n, 0.4) + 10 * sink, turn * 0.5], s: 0.62 + 0.38 * Math.min(1.1, fl) }, bird: { r: [back * 0.5 + 2.4 * osc(u, n, 0) + 16 * sink, 0, turn] }, plume1: { r: [-back * 0.3 + 2.4 * f(0.1), 3 * f(0.35), 3 * osc(u, n, 0.3)] }, plume2: { r: [2 * f(0.6), 4.5 * f(0.2), 4 * osc(u, n, 0.15)] },
    ...pair('wing', [-0.2 * loop[0], -w, loop[1] + 0.3 * w]), ...pair('wing2', [0, -0.55 * loop[0], 0.6 * loop[1]]), torchL: { s: lick(u, q, 0.1, s) }, torchR: { s: lick(u, q, 0.6, s) }, orbL: { s: lick(u, q, 0.35, 0.5 + 0.5 * fl, 0.04) }, orbR: { s: lick(u, q, 0.85, 0.5 + 0.5 * fl, 0.04) },
    ...skirtOf('skirt', u, { ...fx, back: back * 0.6, out: fx.out * 0.7 }, 1.6), sash1: { r: [back * 0.4, 3 * g * osc(u, n, 0.2) - up * 0.3 + 12 * sink, 3 * g * osc(u, n, 0.45)] }, sash2: { r: [0, 6 * g * osc(u, n, 0.05) + 14 * sink, 5 * g * osc(u, n, 0.3)] },
    whirl: { r: [0, 0, 16 * osc(u, 1, 0.1)], s: [1 + 0.03 * f(0.2) + 0.1 * sink, 1 + 0.03 * f(0.2) + 0.1 * sink, 1] }, pool: { r: [0, 0, 9 * osc(u, 1)], s: [1, 1, 0.75 + 0.25 * fl + 0.03 * f(0.4)] },
  };
}
const after = (pose) => SIDES.reduce((q, s) => upright(q, `orb${s}`, ['body', 'chest', `arm${s}`, `fore${s}`]), pose);

const { joints, clips } = spirit({
  J, E: EYES, one: true, hands: HANDS, parts, layer, after, bob: 0.7, lean: 7, dip: 1.6, pep: 0.7, nod: 0.4, bow: 0.6, chin: -2, joy: 'open',
  poses: { up: [[0.95, -0.35, 0.1], [0.6, -0.5, 0.75]], limp: [[0.7, -0.1, -0.75], [0.45, -0.4, -0.7]], trail: [[0.85, 0.2, -0.45], [0.8, 0.2, -0.3]], wide: [[1, -0.1, 0], [0.95, -0.35, 0.2]], back: [[0.95, 0.25, 0.1], [0.75, 0.1, 0.65]] },
  fidgets: ({ say, hover }) => ({
    // fidget: the wings draw in, then snap open to their full span, every fire standing up
    idle_spread: { seconds: 2.2, pose: (t, u) => { const g = win(u, 0.02, 0.32, 0.1); const k = K(u, [[0.24, 0], [0.38, 1], [0.72, 1], [0.95, 0]]); return say(u, 'idle_spread', { p: [0, 0, hover(u, 1) + 1.0 * k - 0.4 * g], r: [4 * g - 3 * k, 0, 0], c: [7 * g - 6 * k, 0, 0], h: [3 * g - 3 * k, 0, 0], eye: ['open', 0.6 * g, 1.4 * k], L: [[0, 'guard'], [0.2, 'limp'], [0.4, 'wide'], [0.72, 'wide'], [1, 'guard']], grip: [16 * g - 12 * k, 16 * g - 12 * k], fx: { out: 5 * k, up: 6 * k, fl: 1 - 0.25 * g + 0.3 * k, n: 2 } }); } },
    // fidget: the phoenix stretches its neck, looks left and right and cries to the sky; the shadow below rolls its eye
    idle_cry: { seconds: 2.4, pose: (t, u) => { const o = win(u, 0.04, 0.95, 0.12); const cry = win(u, 0.42, 0.78, 0.08); const q = say(u, 'idle_cry', { p: [0, 0, hover(u, 1)], c: [-2 * o, 0, 0], h: [2 * o, 0, 5 * osc(u, 1) * o], eye: ['open', 0.55 * cry], grip: [8 * o, 8 * o], fx: { fl: 1 + 0.12 * cry, n: 2 } }); return merge(q, { neck: { r: [-8 * cry, 0, 14 * osc(u, 2) * o * (1 - cry)], s: [1, 1, 1 + 0.1 * o] }, bird: { r: [-24 * cry + 3 * osc(u, 12) * cry, 0, 20 * osc(u, 2) * o * (1 - cry)] } }); } },
  }),
});
export default rigDef({ joints, clips });

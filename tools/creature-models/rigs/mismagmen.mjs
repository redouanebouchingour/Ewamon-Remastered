// Mismagmen's rig: a ghost witch drifting on a skirt of ribbons. The model is a sculpt (sculpt/mismagmen.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips, on the ghosts' shared engine spirit() (rigs/darkone.mjs). Every ribbon is a joint of its own: they ripple round the hem in a
// wave and stay level with the ground; the lifted one is her arm: it beckons, slaps, tips the hat. The brim flaps at both ends and behind, the bent crown nods
// in two links. Fidgets: the tip of the hat (idle_hattip), as before, and a hex (idle_hex).
import { EYES, J, RIBBONS } from '../sculpt/mismagmen.mjs';
import { skirtOf, spirit, upright } from './darkone.mjs';
import { HIDE, K, merge, osc, rigDef, shake, win } from './lib/anim.mjs';
import { mouths } from './miscarmen.mjs';

const RIBS = RIBBONS.map((r, i) => [`rib${i}`, (r[0] * Math.PI) / 180]);
const parts = [
  { name: 'hat', parent: 'head', at: J.hat }, { name: 'crown1', parent: 'hat', at: J.crown1 }, { name: 'crown2', parent: 'crown1', at: J.crown2 }, { name: 'brimL', parent: 'hat', at: J.brimL }, { name: 'brimR', parent: 'hat', at: J.brimR }, { name: 'brimB', parent: 'hat', at: J.brimB }, { name: 'drop', parent: 'brimR', at: J.drop },
  { name: 'grin', parent: 'head', at: J.grin }, { name: 'maw', parent: 'head', at: J.maw, scale: HIDE }, ...['F', 'B', 'L', 'R'].map((k) => ({ name: `gown${k}`, parent: 'body', at: J[`gown${k}`] })), { name: 'collar', parent: 'chest', at: J.collar },
  ...RIBS.map(([n], i) => ({ name: n, parent: 'body', at: J.rib[i] })), { name: 'arm1', parent: 'body', at: J.arm1 }, { name: 'arm2', parent: 'arm1', at: J.arm2 },
];
/** The lifted ribbon, [raise, bring forward, curl] in each clip; and how far all the others flare. */
const ARM = {
  windup: (u) => [34 * K(u, [[0, 0], [0.85, 1]]), 26 * u, 20 * u], lunge: (u) => { const h = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const p = K(u, [[0, 1], [0.24, 0]]); return [34 * p + 6 * h, 26 * p - 78 * h, 20 * p - 20 * h]; }, hurt: (u) => [22 * win(u, 0, 1.3, 0.2), 8 * shake(u, 3), 12], recoil: (u) => [20 * win(u, 0, 1, 0.3), -60 * win(u, 0, 1, 0.3), 14],
  faint: (u) => [10 * win(u, 0, 0.3, 0.1) - 14 * K(u, [[0.2, 0], [0.7, 1]]), 0, -26 * K(u, [[0.2, 0], [0.7, 1]])], celebrate: (u) => [win(u, 0.06, 1, 0.16) * (40 + 10 * osc(u, 3)), 0, 18 * osc(u, 3)], enter: (u) => [K(u, [[0, -12], [0.3, -10], [0.64, 34], [1, 0]]), 0, K(u, [[0, -26], [0.6, 14], [1, 0]])], exit: (u) => [K(u, [[0, 0], [0.5, 34], [1, 30]]), -24 * u, 16 * osc(u, 2)],
  idle_hattip: (u) => { const o = K(u, [[0, 0], [0.24, 1], [0.7, 1], [0.94, 0]]); return [56 * o, -16 * o, 34 * o]; }, idle_hex: (u) => { const o = win(u, 0.06, 0.94, 0.12); return [(24 + 10 * osc(u, 3)) * o, (-46 + 16 * osc(u, 3, 0.25)) * o, 14 * osc(u, 3, 0.1) * o]; },
};
const FLARE = { windup: (u) => 6 * u, lunge: (u) => 12 * win(u, 0.1, 1, 0.25), hurt: (u) => 20 * win(u, 0, 1.3, 0.15), faint: (u) => 9 * win(u, 0, 0.3, 0.1), celebrate: (u) => 26 * win(u, 0.05, 1, 0.2), enter: (u) => 14 * win(u, 0.35, 1, 0.24), idle_hex: (u) => 9 * win(u, 0.06, 0.94, 0.12) };
const TIP = (u) => K(u, [[0, 0], [0.26, 0], [0.4, 1], [0.64, 1], [0.82, 0]]);
function layer(u, fx, clip) {
  const { back, up, g, n, sink } = fx; const f = (c, p) => g * osc(u, c, p); const loop = clip === 'idle' ? 2 : 1; const [w, s, c] = (ARM[clip] ?? (() => [0, 0, 0]))(u); const flare = (FLARE[clip] ?? (() => 0))(u); const o = clip === 'idle_hattip' ? TIP(u) : 0;
  return {
    hat: { p: [0, -0.3 * o, 1.1 * o], r: [-0.12 * up + 14 * o, -4 * o, 0] }, crown1: { r: [-back * 0.35 + 1.4 * f(loop, 0.1), 1.6 * f(n, 0.3) + 5 * sink, 0] }, crown2: { r: [-back * 0.4 + 3 * f(loop, 0), 3.5 * f(n, 0.15) + 12 * sink, 0] }, drop: { r: [4 * f(loop, 0.4), 6 * f(n, 0.2), 0] },
    brimL: { r: [0, -0.4 * up - 2.4 * f(loop, 0.15) + 5 * sink, 0] }, brimR: { r: [0, 0.4 * up + 2.4 * f(loop, 0.25) - 5 * sink, 0] }, brimB: { r: [0.35 * up + 0.4 * back + 2.4 * f(loop, 0.5) - 4 * sink, 0, 0] },
    ...skirtOf('gown', u, { ...fx, back: back * 0.6 }, 2), collar: { r: [0.5 * back + up * 0.8 + 2 * f(n, 0.4), 0, 0] },
    // a wave runs round the hem; when she glides those ahead fold under and those behind stream out
    ...Object.fromEntries(RIBS.map(([name, a], i) => { const k = 1 - i / RIBS.length; const out = flare + 3.4 * Math.max(0, f(loop, k)) + (clip === 'walk' ? 6 + 5 * f(1, k) - 8 * Math.cos(a) : 0); const sx = Math.sin(a); const sy = -Math.cos(a); return [name, { r: [out * sy, -out * sx, 5 * f(n, k + 0.2) + (clip === 'walk' ? -14 * sx * Math.max(0, -sy) - 10 * sx : 0)] }]; })),
    arm1: { r: [0.4 * back, -w * 0.6 - 4 * f(n, 0.1), s * 0.7 + 5 * f(n, 0.35)] }, arm2: { r: [0, -w * 0.4 - c - 7 * f(n, 0), s * 0.4 + 6 * f(n, 0.2)] },
  };
}
const after = (pose) => mouths(RIBS.reduce((q, [name]) => upright(q, name, ['body'], 0.9), pose));

const { joints, clips } = spirit({
  J, E: EYES, parts, layer, after, bob: 0.5, pep: 0.7, lean: 7, dip: 0.5, open: 1, nod: 0.05, bow: 0.3, chin: -5, joy: 'happy',
  fidgets: ({ say, hover }) => ({
    // fidget: the lifted ribbon goes up to the brim and tips the hat, one slow, knowing look
    idle_hattip: { seconds: 2.6, pose: (t, u) => { const o = TIP(u); return say(u, 'idle_hattip', { p: [0, 0, hover(u, 1) - 0.3 * o], r: [3 * o, 3 * o, 6 * o], c: [6 * o, 0, 4 * o], h: [0, 6 * o, 8 * o], eye: ['open', 0.62 * o], fx: { g: 1.1 } }); } },
    // fidget: a hex: the ribbon draws rings in the air, her ribbons ripple out and she sings it with a wide mouth
    idle_hex: { seconds: 2.4, pose: (t, u) => { const o = win(u, 0.06, 0.94, 0.12); return say(u, 'idle_hex', { p: [0, 0, hover(u, 1) + 1.1 * o], r: [-3 * o, 4 * osc(u, 1) * o, 8 * osc(u, 1, 0.2) * o], c: [-3 * o, 0, 5 * osc(u, 2) * o], h: [-3 * o, 6 * osc(u, 2, 0.1) * o, 0], eye: ['open', 0, 1.2 * o], jaw: (0.45 + 0.35 * osc(u, 4)) * o, fx: { g: 1.5, up: 8 * o, n: 2 } }); } },
  }),
});
export default rigDef({ joints, clips });

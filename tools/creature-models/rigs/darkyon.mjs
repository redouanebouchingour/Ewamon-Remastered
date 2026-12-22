// Darkyon's rig: a tall lady of smoke gliding on her own burning hem. The model is a sculpt (sculpt/darkyon.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips, on the ghosts' shared engine spirit() (rigs/darkone.mjs). The gown swings in four parts, the fire at its hem
// licks on a joint of its own and draws in under the skirt when it burns low, the crown burns in three, the ball of fire stands upright in her claw. Fidget: she tosses
// the ball and catches it (idle_toss), as before, and smooths her gown in a slow turn (idle_sway).
import { EYES, HANDS, J } from '../sculpt/darkyon.mjs';
import { lick, skirtOf, spirit, upright } from './darkone.mjs';
import { K, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';

const parts = [
  { name: 'crown1', parent: 'head', at: J.crown1 }, { name: 'crownL', parent: 'crown1', at: J.crownL }, { name: 'crownR', parent: 'crown1', at: J.crownR }, { name: 'point', parent: 'head', at: J.point },
  ...['F', 'B', 'L', 'R'].map((k) => ({ name: `gown${k}`, parent: 'body', at: J[`gown${k}`] })), { name: 'fire1', parent: 'root', at: J.fire1 }, { name: 'wispL', parent: 'chest', at: J.wispL }, { name: 'wispR', parent: 'chest', at: J.wispR },
  { name: 'ball', parent: 'foreR', at: J.ball }, { name: 'shard', parent: 'root', at: J.shard },
];
function layer(u, fx, clip) {
  const { back, up, n, fl, g } = fx; const q = clip === 'idle' ? 10 : clip.startsWith('idle') ? 8 : 4; const f = (p) => osc(u, q / 2, p); const low = 1 - 0.36 * Math.max(0, 1 - fl);   // a dying fire draws in under the skirt, it never lies flat
  return {
    crown1: { r: [-back * 0.9 - up * 0.2 + 1.2 * f(0.1), 1.2 * f(0.4), 0], s: 0.55 + 0.45 * fl }, crownL: { r: [-back * 0.8 + 4 * f(0.05), 4 * f(0.3), 0], s: lick(u, q, 0.2, 1, 0.1) }, crownR: { r: [-back * 0.8 + 4 * f(0.55), 4 * f(0.8), 0], s: lick(u, q, 0.7, 1, 0.1) }, point: { r: [-up * 0.4 + 1.5 * osc(u, n, 0.2), 0, 2 * osc(u, n, 0.4)] },
    ...skirtOf('gown', u, { ...fx, back: back * 0.55, out: fx.out * 0.5, g: g * 0.8 }, 1.5), fire1: { s: [low * (1 + 0.012 * f(0.2)), low * (1 + 0.012 * f(0.6)), (fl < 1 ? 0.45 + 0.55 * fl : fl) * (1 + 0.06 * f(0.1))], r: [back * 0.06 + 0.4 * f(0.4), 0.4 * f(0.65), 0] },
    wispL: { s: lick(u, q, 0.1, fl), r: [-back * 0.8, 3 * f(0.2), 0] }, wispR: { s: lick(u, q, 0.6, fl), r: [-back * 0.8, 3 * f(0.7), 0] }, ball: { s: lick(u, q, 0.35, 0.45 + 0.55 * fl, 0.05) }, shard: { p: [0.6 * osc(u, 1, 0.2), 0, 1.2 * osc(u, 1)], r: [0, 5 * osc(u, 1, 0.4), 0], s: Math.max(1e-3, fl) },
  };
}
const after = (pose) => upright(pose, 'ball', ['body', 'chest', 'armR', 'foreR']);

const { joints, clips } = spirit({
  J, E: EYES, one: true, hands: HANDS, parts, layer, after, bob: 0.35, lean: 5, dip: 0.5, pep: 0.5, joy: 'happy', nod: 0.1, bow: 0.45, chin: -5, bend: 1.6,
  poses: { limp: [[0.7, -0.1, -0.85], [0.35, -0.45, -0.85]], wide: [[1, 0, 0.05], [0.85, -0.25, 0.6]], trail: [[0.8, 0.35, -0.6], [0.7, 0.2, -0.5]], hold: [[0.6, -0.5, -0.6], [0.5, -1, 0.1]], swipe: [[0.4, -0.95, -0.1], [-0.3, -0.95, 0]], ward: [[0.7, -0.75, -0.2], [-0.4, -0.75, 0.75]] },
  fidgets: ({ say, hover }) => ({
    // fidget: she tosses the ball of fire up, watches it hang, and catches it
    idle_toss: { seconds: 2.2, pose: (t, u) => { const o = win(u, 0.02, 0.97, 0.12); const dipIt = win(u, 0.14, 0.3, 0.07) + 0.7 * win(u, 0.66, 0.8, 0.06); const fly = K(u, [[0.26, 0], [0.48, 1], [0.7, 0]]); const q = say(u, 'idle_toss', { p: [0, 0, hover(u, 1) - 0.2 * dipIt], c: [2 * o - 4 * fly, 0, -5 * o], h: [4 * dipIt - 9 * fly, -3 * o, -16 * o], eye: ['open', 0, fly], R: [[0, 'guard'], [0.1, 'hold'], [0.9, 'hold'], [1, 'guard']], sR: [0, 0, -0.35 * dipIt + 0.12 * fly], grip: [5, -14 * fly + 6 * dipIt], fx: { g: 1.2 } }); return merge(q, { ball: { p: [0, 0, 8.5 * fly], r: [0, 0, 360 * smooth((u - 0.26) / 0.44)] } }); } },
    // fidget: a slow half turn from side to side, the gown swinging after
    idle_sway: { seconds: 3, pose: (t, u) => { const o = win(u, 0.03, 0.97, 0.15); const a = osc(u, 1) * o; const b = osc(u, 1, -0.12) * o; return say(u, 'idle_sway', { p: [0.8 * a, 0, hover(u, 1)], r: [0, 3 * a, 14 * a], c: [-2 * o, 2 * a, 6 * a], h: [-3 * o, 5 * a, 4 * a], eye: ['open', 0.45 * o], k: o, L: [[0, 'guard'], [1, 'trail']], R: [[0, 'guard'], [1, 'hold']], grip: [6 * o, 0], fx: { sw: -6 * b, out: 3 * o, g: 1.4 } }); } },
  }),
});
export default rigDef({ joints, clips });

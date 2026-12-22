// Fedoraith's rig: a pumpkin-grinned head flying in an open shroud. The model is a sculpt (sculpt/fedoraith.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips, on the ghosts' shared engine spirit() (rigs/darkone.mjs). As with Nerohat the head is hinged at the back: `jaw` is its
// upper half with eyes and hat. The shroud swings in four parts with three tails of streamers after it, its two wings of rags beat in two links each. Fidgets: the
// tip of the hat (idle_tiphat), as before, and a cackle (idle_cackle).
import { EYES, HANDS, J } from '../sculpt/fedoraith.mjs';
import { SIDES, pair, skirtOf, spirit, upright } from './darkone.mjs';
import { K, merge, osc, rigDef, shake, win } from './lib/anim.mjs';

const parts = [
  { name: 'hat', parent: 'jaw', at: J.hat }, ...['F', 'B', 'L', 'R'].map((k) => ({ name: `shroud${k}`, parent: 'body', at: J[`shroud${k}`] })), { name: 'tailL', parent: 'shroudL', at: J.tailL }, { name: 'tailR', parent: 'shroudR', at: J.tailR }, { name: 'tailB', parent: 'shroudB', at: J.tailB },
  ...SIDES.flatMap((s) => [{ name: `cape1${s}`, parent: 'body', at: J.cape1[s] }, { name: `cape2${s}`, parent: `cape1${s}`, at: J.cape2[s] }]),
];
/** The hat (hop, tip back, lean) and the wings of rags (raise, throw back) in each clip. */
const HAT = {
  idle: (u) => [0.15 * Math.max(0, osc(u, 2, -0.2)), 1 * osc(u, 2, -0.15), 1 * osc(u, 1, 0.1)], walk: (u) => [0.2 * Math.max(0, osc(u, 1, -0.15)), -4 + 2 * osc(u, 1, 0.3), 2 * osc(u, 1, 0.1)], lunge: (u) => [1.4 * win(u, 0.25, 1, 0.22), -8 * win(u, 0.2, 1, 0.2), 0],
  hurt: (u) => [2.6 * win(u, 0, 1, 0.3), 6 * shake(u, 3), 10 * win(u, 0, 1.2, 0.2)], faint: (u) => [2 * win(u, 0.02, 0.4, 0.16) + 0.5 * K(u, [[0.3, 0], [0.7, 1]]), -6 * K(u, [[0.3, 0], [0.7, 1]]), 7 * K(u, [[0.3, 0], [0.7, 1]])], celebrate: (u) => [3.6 * Math.sin(Math.PI * K(u, [[0.2, 0], [0.8, 1]])), 0, 10 * osc(u, 1)],
};
const CAPE = {
  idle: (u) => [5 * osc(u, 2), 3 * osc(u, 1, 0.2)], walk: (u) => [4 + 11 * osc(u, 1), 14], windup: (u) => [20 * u, 8 * u], lunge: (u) => [20 * K(u, [[0, 1], [0.25, 0]]) - 14 * win(u, 0.15, 1, 0.2), -10 * win(u, 0.15, 1, 0.2)], hurt: (u) => [14 * win(u, 0, 1.4, 0.2), 14], faint: (u) => [-34 * K(u, [[0.15, 0], [0.75, 1]]), 10 * u],
  celebrate: (u) => [win(u, 0.05, 1, 0.14) * (14 + 14 * osc(u, 3)), 0], enter: (u) => [K(u, [[0, -40], [0.25, -34], [0.62, 18], [1, 0]]), K(u, [[0, 24], [0.6, 0]])], exit: (u) => [-26 * K(u, [[0, 0], [0.7, 1]]), 14 * u], idle_cackle: (u) => [6 * Math.abs(osc(u, 5)) * win(u, 0.06, 0.92, 0.1), 0],
};
function layer(u, fx, clip) {
  const { back, g, n, sw, out, sink } = fx; const [up, tip, side] = (HAT[clip] ?? (() => [0, 0, 0]))(u); const cape = CAPE[clip] ?? (() => [3 * osc(u, 1), 0]); const [w, b] = cape(u); const loop = clip === 'idle' || clip === 'walk'; const late = loop ? cape(u - 0.1)[0] : cape(Math.max(0, u - 0.08))[0];
  const f = (c, p) => g * osc(u, c, p); const low = clip === 'idle' ? 0 : clip === 'enter' || clip === 'faint' ? 7 * sink + 1 : clip === 'exit' ? 4 * u : 4;
  return {
    hat: { p: [0, 0, up], r: [tip, side, 0] }, ...skirtOf('shroud', u, { ...fx, back: back * 0.8, out: out * 0.7 }, 2),
    tailL: { r: [2 * f(n, 0.2), -3 * f(n, 0.1) + sw - low, 6 * f(n, 0.35)] }, tailR: { r: [2 * f(n, 0.7), -3 * f(n, 0.6) + sw + low, 6 * f(n, 0.85)] }, tailB: { r: [3 * f(n, 0.45) + low * 0.8, sw - 0.4 * low, 6 * f(n, 0.6)] },
    ...pair('cape1', [0, -w, b]), ...pair('cape2', [2 * f(n, 0.3), -0.8 * late, 0.7 * b + 3 * f(n, 0.15)]),
  };
}
/** The streamers lie on the ground: they stay level whatever the body does above them. */
const after = (pose) => ['L', 'R', 'B'].reduce((q, k) => upright(q, `tail${k}`, ['body', `shroud${k}`], 0.95), pose);
const TILT = (u) => K(u, [[0, 0], [0.2, 0], [0.36, 1], [0.62, 1], [0.82, 0]]);

const { joints, clips } = spirit({
  J, E: EYES, faceOn: 'jaw', hands: HANDS, parts, layer, after, bend: 2.4, bob: 0.9, pep: 0.9, lean: 8, dip: 0.5, open: -23, nod: 0.1, bow: 0.15, chin: -3, joy: 'open',
  poses: { up: [[1, -0.2, 0.4], [0.55, -0.3, 1]], limp: [[1, -0.1, -0.35], [0.85, -0.25, -0.05]], wide: [[1, -0.05, 0.2], [1, -0.2, 0.35]], trail: [[0.95, 0.3, -0.35], [0.9, 0.25, 0.3]], ward: [[0.75, -0.75, 0], [-0.1, -0.9, 0.85]], back: [[0.95, 0.15, 0.3], [0.7, 0, 0.9]], swipe: [[0.65, -0.85, 0], [-0.25, -1, 0.3]], brim: [[0.55, -0.35, 0.95], [-0.38, -0.05, 1]], claw: [[0.9, -0.45, 0.1], [0.35, -0.8, 0.7]] },
  fidgets: ({ say, hover }) => ({
    // fidget: a spider's hand goes up to the brim: a tip of the hat, one long grin
    idle_tiphat: { seconds: 2.6, pose: (t, u) => { const o = TILT(u); const q = say(u, 'idle_tiphat', { p: [0, 0, hover(u, 1) - 0.3 * o], r: [6 * o, -3 * o, 6 * o], h: [0, 0, 0], eye: ['open', 0.7 * o], jaw: 0.08 * o, L: [[0, 'guard'], [0.2, 'brim'], [0.72, 'brim'], [0.95, 'guard']], R: [[0, 'guard'], [0.3, 'trail'], [0.7, 'trail'], [1, 'guard']], grip: [18 * win(u, 0.16, 0.74, 0.08), 6], wrist: [-20 * win(u, 0.12, 0.8, 0.12), 0], fx: { g: 1.2 } }); return merge(q, { hat: { p: [0.4 * o, 0.3 * o, 1.5 * o], r: [-13 * o, 7 * o, 0] } }); } },
    // fidget: a cackle: the grin claps open and shut, claws working, all its rags shaking
    idle_cackle: { seconds: 2, pose: (t, u) => { const o = win(u, 0.06, 0.92, 0.1); const ha = Math.abs(osc(u, 5)) * o; const q = say(u, 'idle_cackle', { p: [0, 0, hover(u, 1) + 0.7 * ha], r: [-5 * o, 3 * osc(u, 2) * o, 0], h: [-3 * o, 5 * osc(u, 5, 0.1) * o, 0], eye: ['open', 0.45 * o], jaw: 0.12 * o + 0.75 * ha, k: o, L: [[0, 'guard'], [1, 'claw']], sL: [0, 0, 0.12 * ha], sR: [0, 0, 0.12 * ha], grip: [18 * osc(u, 5, 0.2) * o, 18 * osc(u, 5) * o], fx: { up: 5 * ha, out: 3 * ha, n: 2, g: 1.4 } }); return merge(q, { hat: { p: [0, 0, 0.7 * ha] } }); } },
  }),
});
export default rigDef({ joints, clips });

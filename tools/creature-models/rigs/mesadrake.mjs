// Mesadrake's rig: a landscape on the move. The model is a sculpt (sculpt/mesadrake.mjs) with its own skin weights; this file has the skeleton (its pivots) and
// the clips. Four sprawling legs planted by IK (the beast of rigs/shiveruff.mjs, as heavy as it goes), a broad head that swings slowly, a tail that rests on the
// ground whatever the body does, sand that stirs round its feet. Fidgets: `idle_stomp` (two stamps that send the sand flying, and a satisfied snort),
// `idle_doze` (it lies down and becomes a hill).
import { EYES, J, JAW, LEG, PIVOT, TAIL_JOINTS } from '../sculpt/mesadrake.mjs';
import { K, merge, osc, rigDef, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler, matR, mv, tr } from './lib/limbs.mjs';
import { lying, wrapped } from './budwing.mjs';
import { beast, eyeJoints, faceOf, legJoints } from './shiveruff.mjs';

const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(LEG), { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES),
  ...['L', 'R'].map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })), ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })), ...J.gust.map((p, i) => ({ name: `gust${i}`, parent: 'ground', at: p })),
];
joints.splice(1, 0, { name: 'ground', parent: 'root', at: [0, 0, 0] });
/** The sand lies on the ground: its joint takes back whatever the root does. */
const grounded = (pose) => { const { p, r } = pose.root; const M = tr(matR(r)); return { ...pose, ground: { p: mv(M, p).map((v) => -v), r: euler(M) } }; };
const face = faceOf(JAW.open, 0.75);
const ears = () => ({});
/** The sand round its feet: `k` how high it blows. */
const sand = (u, k = 1, n = 1) => Object.fromEntries(J.gust.map((_, i) => { const q = osc(u, n, i * 0.31); return [`gust${i}`, { p: [0.7 * q, 0.6 * osc(u, n, i * 0.31 + 0.25), 0.15 + 0.15 * q], r: [0, 0, 5 * q], s: [Math.max(0.01, k * (0.94 + 0.06 * q)), Math.max(0.01, k * (0.94 + 0.06 * q)), Math.max(0.01, k * (1 + 0.2 * q))] }]; }));
const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => merge(wave(tails, u, { cycles, lag: 0.13, amp: [0, 0, 2.6 * g], grow: 0.5 }), { tail1: { r: [2 * up, 0, 0] }, tail2: { r: [2.4 * up - back, 0, 0] } }, sand(u, 1 + 0.25 * up - 0.4 * down, cycles));
const { clips, stand, each } = beast({ LEG, PIVOT, face, ears, air, A: 2.8, lift: 1.7, pace: 1.0, sink: 3.6, rest: 0, bounce: 0.12, narrow: 0.4, idle: 5, look: 13, low: 0.15, calm: 0, glare: 0.3, toe: 6, rear: 7 });

Object.assign(clips, {
  // fidget: a front foot comes up and down, twice; the ground shakes, the sand jumps, and it snorts
  idle_stomp: { seconds: 2.6, pose: (t, u) => {
    const up = (a) => K(u, [[a, 0], [a + 0.09, 1], [a + 0.13, 0]]); const s = up(0.1) + up(0.32); const hit = (a) => win(u, a, a + 0.12, 0.02); const h = hit(0.225) + hit(0.445); const sn = win(u, 0.62, 0.84, 0.05); const q = osc(u, 16) * sn;
    return merge(stand([-0.9 * s, 0.5 * s, -0.7 * h], [-2.2 * s + 1.0 * h, 2.5 * s, 0], { FL: { p: [0.6 * s, -1.0 * s, 4.4 * s], r: [-8 * s, 0, 0] } }), air(u, { cycles: 2 }), { chest: { r: [-1.5 * s, 0, 0] }, head: { r: [3 * s - 5 * sn + 1.2 * q + 3 * h, 0, 5 * sn] } }, sand(u, 1 + 0.7 * h, 2), face(sn > 0.5 ? 'shut' : 'open', 0.3 * s, 0.25 * sn + 0.1 * Math.abs(q)));
  } },
  // fidget: it lies down, shuts its eyes, and is a hill with three rocks on it
  idle_doze: { seconds: 4.4, pose: (t, u) => {
    const d = K(u, [[0, 0], [0.16, 1], [0.8, 1], [0.95, 0]]); const br = osc(u, 3) * d;
    return merge(stand([0, 0, -3.3 * d + 0.2 * br], [0, 0, 0], each((n) => ({ p: [(n[1] === 'L' ? 1 : -1) * 1.2 * d, (n[0] === 'F' ? -1.0 : 0.8) * d, 0], r: [0, 0, (n[1] === 'L' ? 1 : -1) * 7 * d] }))), air(u, { g: 1 - 0.5 * d, down: 0.4 * d }), { body: { s: [1 + 0.018 * br, 1, 1 + 0.018 * br] }, chest: { r: [0, 0, 0], s: [1 + 0.015 * br, 1, 1 + 0.015 * br] }, head: { r: [1.5 * d - 1.2 * br, 3 * d, 6 * d] } }, face(d > 0.5 ? 'shut' : 'open', blinks(u, [[0.06, 0.12], [0.88, 0.93]]), 0.12 * smooth(d) * (0.5 + 0.5 * osc(u, 3))));
  } },
});
export default rigDef({ joints, clips: wrapped(wrapped(clips, lying(J.tail[0])), grounded) });

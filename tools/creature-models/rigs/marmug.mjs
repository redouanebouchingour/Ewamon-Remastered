// Marmug's rig: a marmot pup in an enamel mug. The model is a sculpt (sculpt/marmug.mjs) with its own skin weights; this file has the skeleton and the clips.
// The mug is the body: it rocks, hops and falls over; the pup inside goes up and down in it, and its feet, which stick out underneath, have to keep up. Whatever
// happens to it, its answer is the same: down into the mug. Its fidgets: falling asleep on the rim, and a look round with nothing but its eyes above it.
import { E, FLOOR, J } from '../sculpt/marmug.mjs';
import { eyeJointsOf } from '../sculpt/lib/snail.mjs';
import { HIDE, K, both, merge, osc, rigDef, shake, win } from './lib/anim.mjs';
import { blinkAt, ears, eyes, gaze, mouth, steps, tail } from './lib/marmot.mjs';

const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'mug', parent: 'root', at: J.mug }, { name: 'neck', parent: 'mug', at: J.neck }, { name: 'ruff', parent: 'mug', at: J.ruff }, { name: 'head', parent: 'neck', at: J.head },
  ...['L', 'R'].flatMap((s) => [{ name: `foot${s}`, parent: 'root', at: J.foot[s] }, { name: `arm${s}`, parent: 'mug', at: J.arm[s] }, { name: `ear${s}`, parent: 'head', at: J.ear[s] }, { name: `stalk${s}`, parent: 'head', at: E[s] }]), ...eyeJointsOf(E, true),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  ...J.tail.map((at, i) => ({ name: `tail${i + 1}`, parent: i ? `tail${i}` : 'mug', at })),
];
const SHUT = 74;
/** The mug: rocking to a side, forward, squashed. `sq` above 0 is flat. */
const mug = ({ side = 0, fwd = 0, turn = 0, up = 0, y = 0, sq = 0 } = {}) => ({ mug: { r: [fwd, side, turn], p: [0, y, up], s: [1 + 0.5 * sq, 1 + 0.5 * sq, 1 - sq] } });
/** The pup in it: `down` 0 up, 1 only the eyes, 1.6 gone. */
const pup = ({ down = 0, nod = 0, tilt = 0, look = 0, fwd = 0 } = {}) => ({ neck: { p: [0, 0.6 * Math.min(1, down), -8.6 * down], r: [fwd, 0, look * 0.2] }, head: { r: [nod, tilt, look * 0.8], s: 1 - 0.09 * Math.min(1.6, down) }, ruff: { p: [0, 0, -1.5 * down], s: [1 - 0.03 * down, 1 - 0.03 * down, 1 - 0.12 * down] } });
/** Paws: `lift` off the rim, `grip` how hard they hold on. */
const paws = (lift = 0, grip = 0, sw = 0) => both('arm', { r: [-lift - 5 * grip, -0.5 * lift, 0], p: [0, 0, -0.4 * grip] }, { r: [-lift - 5 * grip + sw, -0.5 * lift, 0], p: [0, 0, -0.4 * grip] });
/** Rolling over its lower edge on its own right: `a` degrees, 84 is on its side. */
const topple = (a, slide = 0) => { const t = (-a * Math.PI) / 180; const c = [-10.5, 0, FLOOR]; const k = a / 84; return { root: { r: [0, -a, 0], p: [c[0] + slide - (c[0] * Math.cos(t) + c[2] * Math.sin(t)), 0, FLOOR * (1 - k) + 0.5 * k - (-c[0] * Math.sin(t) + c[2] * Math.cos(t))] } }; };

const clips = {
  idle: { seconds: 4, pose: (t, u) => merge(mug({ side: 0.7 * osc(u, 1), sq: 0.006 * osc(u, 2) }), pup({ down: 0.05 + 0.035 * osc(u, 2, 0.1), nod: 1.5 * osc(u, 2, 0.3), tilt: 2.4 * osc(u, 1, 0.2), look: 3 * osc(u, 1, 0.45) }), paws(0, 0.2 * osc(u, 2)), ears(0.12 * osc(u, 2, 0.4), 16 * win(u, 0.6, 0.68, 0.025) * osc(u, 14)), tail(u, { wave: 6 }), eyes('open', 14 + 8 * osc(u, 1, 0.55) + 60 * blinkAt(u, 0.3, 0.82)), mouth(0)) },
  // it wears the mug like a barrel: the feet do the work, the mug rocks from one to the other
  walk: { seconds: 0.6, pose: (t, u) => { const s = osc(u, 1); return merge({ root: { p: [0, 0, 0.7 * Math.abs(s)] } }, steps(u, 3.0, 2.2), mug({ side: -6.5 * s, fwd: 4, turn: 5 * osc(u, 1, 0.25), up: 0.9 * Math.abs(osc(u, 1, 0.02)) }), pup({ down: 0.08 + 0.08 * osc(u, 2, 0.1), nod: -4 + 2 * osc(u, 2, 0.2), tilt: 4 * s, look: -3 * osc(u, 1, 0.25) }), paws(0, 1), ears(-0.2 + 0.35 * osc(u, 2, -0.1)), tail(u, { wave: 13, lift: 14 + 6 * osc(u, 2) }), eyes('open', -6), mouth(0)); } },
  idle_look: { seconds: 3.2, pose: (t, u) => { const a = K(u, [[0, 0], [0.16, 1], [0.42, 1], [0.58, -1], [0.84, -1], [1, 0]]); const h = win(u, 0.05, 0.95, 0.1); return merge(mug({ side: 1.2 * a }), pup({ down: -0.12 * h, look: 34 * a, tilt: 6 * a, nod: -3 * h }), gaze(0, 8 * a), paws(0, 0.6 * h), ears(0.4 * h), tail(u, { wave: 5, cycles: 2 }), eyes('open', -10 * h + 8 * (1 - h) + 66 * blinkAt(u, 0.5, 0.9)), mouth(0)); } },
  windup: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.85, 1]]); return merge(mug({ fwd: -9 * k, y: 1.2 * k, sq: 0.09 * k }), pup({ down: 0.55 * k, nod: 5 * k }), paws(0, k), ears(-0.7 * k), tail(u, { lift: 16 * k }), eyes('open', 6 * k), mouth(0)); } },
  // mug first: it throws itself forward and the rim does the rest
  lunge: { seconds: 0.3, pose: (t, u) => { const k = K(u, [[0, -0.5], [0.4, 1], [0.6, 0.8], [1, 0]]); const h = win(u, 0.06, 0.66, 0.16); return merge({ root: { p: [0, -4.6 * Math.max(0, k), 3.4 * h] } }, both('foot', { r: [30 * h, 0, 0], p: [0, 1.2 * h, 0] }), mug({ fwd: 27 * k, sq: 0.08 * win(u, 0.36, 0.56, 0.06) }), pup({ down: K(u, [[0, 0.55], [0.36, 0.1], [0.5, -0.12], [1, 0.05]]), nod: -12 * Math.max(0, k) }), paws(0, 1), ears(-0.6 * Math.max(0, k)), tail(u, { lift: 40 * h, wave: 0 }), eyes('open', -10 * h), mouth(K(u, [[0, 0], [0.28, 1], [0.62, 0.9], [0.92, 0]]))); } },
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.22, 1], [0.6, 0.7], [1, 0]]); const q = shake(u, 3) * k; return merge(mug({ fwd: -9 * k, side: 9 * q, y: 1.1 * k }), pup({ down: 0.75 * k, tilt: 8 * q }), paws(0, 1.4 * k), ears(-1 * k), tail(u, { wave: 14 * k, cycles: 3, lift: 20 * k }), eyes(k > 0.25 ? 'shut' : 'open'), mouth(0.6 * k)); } },
  // nobody home: only the ears and the paws are left
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.4, 1], [0.66, 1], [1, 0]]); return merge(mug({ sq: 0.05 * k, side: 2 * osc(u, 4) * k }), pup({ down: 1.45 * k }), paws(0, 0.8 * k), ears(0.5 * k), tail(u, { lift: -8 * k, wave: 2 }), eyes(k > 0.4 ? 'shut' : 'open'), mouth(0)); } },
  faint: { seconds: 0.9, pose: (t, u) => {
    // rocks once to its left, once further to its right, and that was too far; it is asleep before it stops rolling
    const a = K(u, [[0, 0], [0.13, -9], [0.27, 13], [0.36, 10], [0.62, 86], [0.70, 78], [0.78, 84], [1, 84]]); const d = K(u, [[0.36, 0], [0.62, 1]]); const out = K(u, [[0.5, 0], [0.74, 1]]);
    const tip = a > 0 ? topple(a, 10 * d) : { root: { r: [0, -a, 0], p: [0, 0, Math.abs(a) * 0.13] } };
    return merge(tip, both('foot', { r: [0, 0, 0] }), { footL: { r: [24 * d + 8 * osc(u, 5) * win(u, 0.6, 0.9, 0.06), 0, 0] }, footR: { r: [14 * d, 0, 0] } }, mug({ turn: 16 * K(u, [[0.62, 0], [0.76, 1], [0.9, 0.55], [1, 0.7]]) }), pup({ down: 0.4 * win(u, 0, 0.5, 0.1) - 0.2 * out, tilt: 9 * K(u, [[0, 0], [0.13, 1], [0.27, -1], [0.5, 0], [0.7, -1.4], [1, -1.2]]), nod: 12 * out }), paws(26 * out, 0), ears(-0.9 * d), tail(u, { wave: 4, lift: 18 * out, side: -20 * out }), eyes(u > 0.5 ? 'shut' : 'open', 0, 1 + 0.12 * win(u, 0.1, 0.5, 0.08)), mouth(u > 0.4 && u < 0.62 ? 0.5 : 0));
  } },
  celebrate: { seconds: 0.6, pose: (t, u) => { const h = Math.abs(osc(u, 1)); const k = win(u, 0, 1, 0.14); return merge({ root: { p: [0, 0, 5.4 * h * k] } }, both('foot', { r: [26 * h * k, 0, 0] }), mug({ side: 7 * osc(u, 1) * k, sq: 0.07 * (1 - h) * k }), pup({ down: -0.3 * k * h, nod: -12 * k, tilt: 6 * osc(u, 1, 0.1) * k }), both('arm', { r: [-62 * k + 16 * osc(u, 2) * k, 0, 0], p: [3.4 * k, -1.4 * k, 1.6 * k] }), ears(0.7 * k), tail(u, { wave: 22, cycles: 2, lift: 30 * k }), eyes(k > 0.4 ? 'happy' : 'open'), mouth(0.95 * k)); } },
  // the mug lands first, then somebody looks out
  enter: { seconds: 0.45, pose: (t, u) => { const d = K(u, [[0, 1.6], [0.44, 1.6], [0.68, -0.22], [0.84, 0.12], [1, 0.05]]); const f = 1 - K(u, [[0, 0], [0.32, 1]]); return merge({ root: { p: [0, 0, 7 * f] } }, mug({ side: 7 * shake(u, 3) * win(u, 0.28, 1, 0.06), sq: 0.12 * win(u, 0.28, 0.46, 0.06) }), pup({ down: d, nod: -8 * win(u, 0.56, 0.95, 0.12) }), paws(26 * K(u, [[0, 1], [0.44, 1], [0.6, 0]]), 0.5), ears(0.6 * win(u, 0.5, 0.96, 0.12)), tail(u, { lift: 26 * win(u, 0.1, 0.9, 0.2), wave: 6 }), eyes(d > 0.8 ? 'shut' : 'open', -14 * win(u, 0.55, 0.96, 0.1)), mouth(0)); } },
  exit: { seconds: 0.35, pose: (t, u) => { const k = K(u, [[0, 0], [0.65, 1]]); return merge(mug({ sq: 0.05 * win(u, 0.4, 0.8, 0.12) }), pup({ down: 1.6 * k }), paws(20 * k, 0), ears(-0.4 * k), tail(u, { wave: 2, lift: -8 * k }), eyes(k > 0.5 ? 'shut' : 'open', 30 * k), mouth(0)); } },
  // falls asleep on the rim, slides down it, and was not asleep
  idle_doze: { seconds: 5.6, pose: (t, u) => {
    const s = K(u, [[0.04, 0], [0.16, 0.45], [0.2, 0.3], [0.34, 1], [0.66, 1.06], [0.7, -0.35], [0.76, -0.2], [0.9, 0]]); const z = win(u, 0.34, 0.67, 0.04); const w = win(u, 0.69, 0.93, 0.025); const br = osc((u - 0.34) * 5.6, 0.42);
    return merge(mug({ side: 1.6 * Math.max(0, s), sq: -0.04 * w * (1 - w) }), pup({ down: 0.42 * s + 0.05 * br * z, nod: 9 * Math.max(0, s) - 5 * w, tilt: 10 * Math.max(0, s), look: 30 * K(u, [[0.71, 0], [0.76, 1], [0.8, 1], [0.86, -1], [0.92, 0]]) }), paws(0, 0.7 * w), ears(-0.45 * Math.max(0, s) + 0.7 * w), tail(u, { wave: 4, lift: 24 * w }), eyes(z > 0.5 ? 'shut' : 'open', Math.min(SHUT, 10 + 66 * Math.max(0, s)) - 22 * w, 1 + 0.08 * w), mouth(z * 0.34 * (0.5 + 0.5 * br)));
  } },
  // asleep (render `setAsleep`): chin on the rim, a breath of four seconds, and once in it an ear that dreams
  sleep: { seconds: 4, pose: (t, u) => { const b = osc(u, 1); return merge(mug({ side: 1.6 + 0.3 * b, sq: 0.008 * b }), pup({ down: 0.46 - 0.05 * b, nod: 10 + 1.2 * b, tilt: 11 }), paws(0, 0.12 * b), ears(-0.5 + 0.05 * b, 15 * win(u, 0.55, 0.65, 0.03) * osc(u, 15)), tail(u, { wave: 2.5, lift: -4 }), eyes('shut'), mouth(0.2 + 0.12 * b)); } },
  // only the eyes over the rim: left, right; all clear
  idle_peek: { seconds: 4, pose: (t, u) => {
    const d = K(u, [[0.04, 0], [0.16, 1.02], [0.7, 0.98], [0.78, -0.2], [0.86, 0.1], [0.96, 0]]); const a = K(u, [[0.2, 0], [0.28, 1], [0.42, 1], [0.52, -1], [0.66, -1], [0.72, 0]]); const k = Math.max(0, Math.min(1, d));
    return merge(mug({ side: 1.5 * a * k }), pup({ down: d, look: 16 * a, nod: -6 * k }), gaze(-4 * k, 20 * a), paws(0, 0.9 * k), ears(0.5 * k, 10 * osc(u, 9) * win(u, 0.3, 0.4, 0.03)), tail(u, { wave: 5, cycles: 2, lift: 14 * win(u, 0.74, 0.94, 0.06) }), eyes(u > 0.77 && u < 0.92 ? 'happy' : 'open', -12 * k + 60 * blinkAt(u, 0.47)), mouth(0));
  } },
};

export default rigDef({ joints, clips });

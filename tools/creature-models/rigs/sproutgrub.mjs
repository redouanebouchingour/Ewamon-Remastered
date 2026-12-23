// Sproutgrub's rig: a grub asleep in a bag of leaves, and it would like to stay that way. The model is a sculpt (sculpt/sproutgrub.mjs) with its own skin
// weights; this file has the skeleton (its pivots) and the clips. No legs: it inches along in its sleep, front half up and out, hind half drawn in after it.
// The bag breathes, the hood follows a beat late, the sprout nods on its stem. Its eyes are shut in everything it does of its own accord; only a blow
// wakes it. Fidgets: `idle_snore`, `idle_roll` (the old ones) and `idle_wake` (one look at the world, a yawn, and back to sleep).
import { EYES, J, MOUTH } from '../sculpt/sproutgrub.mjs';
import { faceRig } from './grubolt.mjs';
import { K, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';

const SIDES = ['L', 'R'];
const { joints: faceJoints, face } = faceRig(EYES, MOUTH);
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'root', at: J.chest }, { name: 'hood', parent: 'chest', at: J.hood }, { name: 'head', parent: 'chest', at: J.head }, ...faceJoints,
  { name: 'stem', parent: 'head', at: J.stem }, ...SIDES.flatMap((s) => [{ name: `leaf${s}`, parent: 'stem', at: J.leaf[s] }, { name: `arm${s}`, parent: 'chest', at: J.arm[s] }]), { name: 'tail1', parent: 'body', at: J.tail },
];

/** The bag: `br` how full of breath, `front` / `rear` [y, z] shifts of its halves, `lean`, `turn` and `bow` of the front half, `sq` squashed. */
const bag = ({ br = 0, front = [0, 0], rear = [0, 0], bow = 0, lean = 0, turn = 0, sq = 0, x = 0, roll = 0 } = {}) => ({
  root: { r: [0, roll, 0] },
  body: { p: [x, rear[0], rear[1]], r: [0.25 * bow, 0.6 * lean, 0.3 * turn], s: [1 + 0.028 * br + 0.05 * sq, 1 + 0.018 * br + 0.03 * sq, 1 + 0.034 * br - 0.08 * sq] },
  chest: { p: [x, front[0], front[1]], r: [bow, lean, turn], s: [1 + 0.02 * br + 0.04 * sq, 1 + 0.015 * br, 1 + 0.02 * br - 0.07 * sq] },
  hood: { r: [-0.35 * bow - 1.5 * br, -0.4 * lean, 0], s: [1 + 0.012 * br, 1, 1 + 0.01 * br] },
});
/** The sprout: nods by `nod`, sways by `sway`, its leaves lifted by `up`, flapping by `fl`. */
const sprout = (u, { nod = 0, sway = 0, up = 0, fl = 0, n = 2, back = 0 } = {}) => ({ stem: { r: [nod - back, sway, 0] }, leafL: { r: [0.6 * nod, -up - fl * osc(u, n, 0.1), 0] }, leafR: { r: [0.6 * nod, up + fl * osc(u, n, 0.2), 0] } });
const tail = (lift = 0, wag = 0) => ({ tail1: { r: [lift, 0, wag] } });
const paws = (l = 0, r = l, out = 0) => ({ armL: { r: [-l, 0, 6 * out] }, armR: { r: [-r, 0, -6 * out] } });

const clips = {
  // asleep: a deep, slow breath, the chin sinking a little with each
  idle: {
    seconds: 4,
    pose: (t, u) => { const br = osc(u, 2); return { ...bag({ br, bow: 0.8 * osc(u, 2, 0.45), lean: 0.6 * osc(u, 1) }), head: { r: [2.4 * osc(u, 2, 0.4), 2 * osc(u, 1, 0.1), 1.5 * osc(u, 1)] }, ...face('shut'), ...sprout(u, { nod: 2.5 * osc(u, 2, 0.25), sway: 3 * osc(u, 1, 0.1), up: 3 * osc(u, 2, 0.1), fl: 2 }), ...tail(1.5 * osc(u, 2, 0.3), 2 * osc(u, 1)), ...paws(1.5 * osc(u, 2, 0.3)) }; },
  },
  // it walks in its sleep: the front half humps up and forward, the hind half slides in behind it
  walk: {
    seconds: 0.8,
    pose: (t, u) => {
      const f = osc(u, 1); const r = osc(u, 1, -0.28); const up = 0.5 + 0.5 * osc(u, 1, 0.22); const hump = 0.5 + 0.5 * osc(u, 1, -0.06);
      return { ...bag({ front: [-1.3 * f, 1.5 * up], rear: [-1.2 * r, 0.9 * hump], bow: 3 - 5 * up, lean: 2.2 * osc(u, 1, 0.1), br: 0.8 * hump, sq: 0.5 * (1 - up) }), head: { r: [2 + 4 * osc(u, 1, 0.02), 2.5 * osc(u, 1, 0.3), 0] }, ...face('shut'), ...sprout(u, { nod: 9 * osc(u, 1, 0.1), back: 6, fl: 7, n: 1, up: 4 }), ...tail(6 * hump, 5 * f), ...paws(8 * up) };
    },
  },
  // fidget: it turns over towards a sound, sniffs, and does not wake
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.18, 1], [0.74, 1], [0.95, 0]]); const sn = Math.max(0, osc(u, 7)) * win(u, 0.28, 0.62, 0.05); return { ...bag({ br: osc(u, 1), turn: 6 * on, lean: 2 * on }), head: { r: [-3 * on - 2.5 * sn, 5 * on, 15 * on] }, ...face('shut'), ...sprout(u, { nod: 4 * sn, sway: -5 * on, up: 6 * on, fl: 3 }), ...tail(2 * on, -6 * on), ...paws(4 * on) }; },
  },
  // fidget: a big snore: the bag swells, the sprout stands up on the breath; out it goes through a round mouth, and it smacks its lips
  idle_snore: {
    seconds: 3,
    pose: (t, u) => {
      const br = K(u, [[0, 0], [0.4, 2.6], [0.52, 2.6], [0.8, -0.4], [1, 0]]); const out = win(u, 0.5, 0.78, 0.06); const smack = osc(u, 8) * win(u, 0.82, 0.98, 0.04);
      return { ...bag({ br, bow: -1.4 * Math.max(0, br) + 2 * out }), head: { r: [-4 * Math.max(0, br) + 5 * out + 1.5 * smack, 0, 0] }, ...face('shut', 0, 0.75 * out + 0.25 * Math.max(0, smack)), ...sprout(u, { up: 10 * Math.max(0, br) - 12 * out, nod: -3 * br + 8 * out * osc(u, 8), fl: 5 * out, n: 8 }), ...tail(3 * br, 0), ...paws(2 * br) };
    },
  },
  // fidget: it rolls a little in its bed and settles
  idle_roll: {
    seconds: 2.4,
    pose: (t, u) => { const r = K(u, [[0, 0], [0.28, 1], [0.58, 1], [0.86, -0.12], [1, 0]]); return { ...bag({ roll: 6 * r, x: 0.8 * r, lean: 4 * r, br: 0.8 * osc(u, 1) }), head: { r: [2 * r, 9 * r, 7 * r] }, ...face('shut', 0, 0.35 * win(u, 0.24, 0.5, 0.06)), ...sprout(u, { sway: -9 * r, fl: 3 }), ...tail(0, -6 * r), ...paws(6 * r, -2 * r) }; },
  },
  // fidget: it wakes, has one look at the world, blinks at it, yawns, and has seen enough
  idle_wake: {
    seconds: 3.4,
    pose: (t, u) => {
      const on = K(u, [[0.04, 0], [0.16, 1], [0.52, 1], [0.66, 0]]); const look = K(u, [[0.16, 0], [0.24, 14], [0.33, 14], [0.42, -12], [0.52, 0]]); const yawn = win(u, 0.54, 0.8, 0.08); const lid = K(u, [[0.05, 1], [0.12, 0.35], [0.15, 1], [0.2, 0], [0.34, 0], [0.36, 1], [0.385, 0], [0.48, 0.25], [0.56, 1]]);
      return { ...bag({ br: 1.6 * yawn + 0.4 * osc(u, 1), bow: -3 * on, turn: 0.3 * look, front: [0, 0.5 * on] }), head: { r: [-6 * on - 10 * yawn + 3 * win(u, 0.82, 0.97, 0.06), 0.4 * look, look] }, ...face(lid > 0.7 ? 'shut' : 'open', lid, 0.95 * yawn), ...sprout(u, { up: 9 * on, nod: -4 * on, sway: -0.3 * look, fl: 3, n: 3 }), ...tail(5 * on, 0), ...paws(8 * on + 10 * yawn, 8 * on, 0.5 * yawn) };
    },
  },
  // battle: the bag rears up, half awake, one cross look over the blanket
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { ...bag({ front: [2.2 * w, 1.8 * w], rear: [0.3 * w, 0], bow: -13 * w, br: 1.4 * w }), head: { r: [5 * w, 0, 0] }, ...face(u > 0.2 ? 'open' : 'shut', 0.45), ...sprout(u, { back: 12 * w, up: 8 * w }), ...tail(9 * w, 0), ...paws(12 * w) }; } },
  // battle: it throws itself forward, head first; the thump lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.2, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.6, 1], [1, 0]]); const air = win(u, 0.04, 0.42, 0.14); return { ...bag({ front: [2.2 * pre - 3.6 * hit, 1.8 * pre + 1.2 * air], rear: [0.3 * pre - 2.6 * hit, 0.8 * air], bow: -13 * pre + 8 * hit, br: 1.4 * pre, sq: 0.8 * hit * (1 - air) }), head: { r: [5 * pre - 3 * hit, 0, 0] }, ...face(hit > 0.5 ? 'shut' : 'open', 0.45), ...sprout(u, { back: 12 * pre + 24 * hit, up: 8 * pre - 6 * hit }), ...tail(9 * pre + 12 * hit, 0), ...paws(12 * pre + 10 * hit) }; },
  },
  // battle: hit: wide awake
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...bag({ front: [1.6 * k, 0.5 * k], rear: [1.0 * k, 0], bow: -8 * k, lean: 3 * sh, sq: 0.8 * k * Math.max(0, sh) }), head: { r: [-5 * k, 6 * sh, 6 * sh] }, ...face(u > 0.05 ? 'open' : 'shut', 0, 0.9 * k), ...sprout(u, { back: 14 * k, sway: 16 * sh, up: 16 * k }), ...tail(8 * k, 8 * sh), ...paws(26 * k, 26 * k, k) }; } },
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...bag({ front: [1.4 * k, -0.4 * k], bow: 3 * k, sq: 0.9 * k }), head: { r: [5 * k, 0, 4 * k], p: [0, 1.0 * k, -1.0 * k] }, ...face('shut'), ...sprout(u, { nod: 12 * k, up: -8 * k }), ...tail(-2 * k, 0), ...paws(6 * k) }; } },
  // battle: knocked out: a sway, and it tips over on its left; what it always wanted
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.2) / 0.5); const thud = win(u, 0.62, 0.84, 0.07); const sway = osc(u, 1.5) * (1 - d); return { ...bag({ roll: 9 * d + 4 * sway, x: 1.5 * d, bow: -7 * jolt + 6 * d, lean: 3 * d, sq: 0.9 * d + 0.7 * thud }), head: { r: [-6 * jolt + 8 * d + 3 * thud, 10 * d + 4 * sway, 6 * d], p: [0, 0.5 * d, -0.8 * d] }, ...face(u < 0.03 || d > 0.35 ? 'shut' : 'open', 0.8 * d, 0.7 * jolt + 0.35 * d), ...sprout(u, { nod: 16 * d + 6 * thud, sway: 14 * d, up: -20 * d }), ...tail(-2 * d, 0), ...paws(20 * jolt - 4 * d) }; },
  },
  // battle: won, awake for once: three hops of the bag and both paws up
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const g = win(u, 0, 0.2, 0.08) + win(u, 0.86, 1, 0.07); const k = K(u, [[0.12, 0], [0.28, 1], [0.84, 1], [1, 0]]); const hop = Math.abs(Math.sin(Math.PI * 2 * smooth((u - 0.16) / 0.68))) * win(u, 0.14, 0.88, 0.04); return { ...bag({ front: [0, 3.2 * hop], rear: [0, 2.6 * hop], bow: -6 * k, lean: 5 * osc(u, 2) * k, sq: 0.9 * g - 0.5 * hop }), head: { r: [-3 * k, 6 * osc(u, 2) * k, 0] }, ...face(k > 0.3 ? 'happy' : 'shut', 0, 0.9 * k), ...sprout(u, { up: 18 * k * hop, fl: 14 * k, n: 4, nod: -6 * hop }), ...tail(10 * k, 12 * osc(u, 3) * k), ...paws(38 * k, 38 * k, k) }; },
  },
  // battle: it unrolls out of a ball, and yawns at you
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.45); const over = win(u, 0.52, 0.98, 0.16); return { ...bag({ bow: 8 * c - 3 * over, sq: 1.6 * c - 0.9 * over, front: [1.5 * c, 0], rear: [-1 * c, 0] }), head: { r: [9 * c - 7 * over, 0, 0], p: [0, 1.6 * c, -1.4 * c] }, ...face('shut', 0, 0.75 * over), ...sprout(u, { nod: 20 * c - 8 * over, up: 12 * over - 20 * c }), ...tail(4 * c, 0), ...paws(14 * over) }; } },
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...bag({ bow: 5 * k, sq: 0.8 * k }), head: { r: [9 * k, 0, 0] }, ...face('shut'), ...sprout(u, { nod: 14 * k, up: -6 * k }), ...tail(2 * k, 0), ...paws(4 * k) }; } },
};
export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

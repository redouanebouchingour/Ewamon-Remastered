// Yahit's rig: a grub, a gentleman, a boxer. The model is a sculpt (sculpt/yahit.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips. It stands on its tail, a spine of two under a heavy head, and gets about in dignified little hops; the gloves never come down for long, the hat
// rides a beat behind the head. Both eyes shut on their own: the left one is always half way there. Fidgets: `idle_shadowbox` and `idle_hattip`, the old
// ones, and `idle_look`, through the monocle.
import { EYES, J, MOUTH } from '../sculpt/yahit.mjs';
import { faceRig } from './grubolt.mjs';
import { K, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const { joints: faceJoints, face } = faceRig(EYES, MOUTH);
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'spine1', parent: 'root', at: J.spine[0] }, { name: 'spine2', parent: 'spine1', at: J.spine[1] }, { name: 'head', parent: 'spine2', at: J.head }, ...faceJoints, { name: 'hat', parent: 'head', at: J.hat },
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'head', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
];
const { arm, arms } = armPoser(J, {
  high: [[0.9, -0.35, -0.2], [0.05, -0.35, 1]], back: [[0.85, 0.5, -0.4], [0.35, -0.35, 0.9]], punch: [[0.35, -1, 0.1], [-0.25, -1, 0.1]], jab: [[0.4, -1, 0.05], [-0.1, -1, 0.1]], block: [[0.6, -0.8, -0.1], [-0.3, -0.5, 1]], wide: [[1, 0, -0.1], [0.8, -0.2, 0.55]], sky: [[0.85, -0.2, 0.55], [0.2, -0.1, 1]],
  low: [[0.75, -0.35, -0.75], [0.5, -0.75, -0.1]], hat: [[0.8, -0.5, 0.5], [-0.35, -0.2, 1]], bow: [[0.7, -0.6, -0.45], [-0.85, -0.6, 0.1]], open: [[0.95, -0.3, -0.35], [0.75, -0.45, 0.5]],
});
/** The column: root lifted by `z`, set back by `y`; bent by `bow`, `lean`, `turn` (shared out), squashed by `sq`, the head by `h` on top of that. */
const column = ({ x = 0, y = 0, z = 0, bow = 0, lean = 0, turn = 0, sq = 0, h = [0, 0, 0] } = {}) => ({
  root: { p: [x, y, z], s: [1 + 0.45 * sq, 1 + 0.45 * sq, 1 - sq] }, spine1: { r: [bow * 0.3, lean * 0.3, turn * 0.25] }, spine2: { r: [bow * 0.4, lean * 0.4, turn * 0.4], s: [1 + 0.3 * sq, 1 + 0.3 * sq, 1 - 0.5 * sq] }, head: { r: [bow * 0.3 + h[0], lean * 0.3 + h[1], turn * 0.35 + h[2]] },
});
const hat = (nod = 0, tip = 0, up = 0) => ({ hat: { r: [nod, tip, 0], p: [0, 0, up] } });
const fists = (l = [0, 0, 0], r = l) => ({ handL: { r: l }, handR: { r: [r[0], -r[1], -r[2]] } });

const clips = {
  // on guard, breathing through its nose; it looks you over, one eye at a time
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const sw = osc(u, 1); const look = K(u, [[0, 0], [0.16, 0], [0.24, 13], [0.46, 13], [0.55, -12], [0.8, -12], [0.9, 0]]);
      return merge(column({ bow: 0.8 * br, lean: 2.2 * sw, turn: 0.4 * look, sq: -0.008 * br, h: [1.0 * osc(u, 2, 0.3), -1.2 * sw, 0.6 * look] }), face('open', blinks(u, [[0.2, 0.23], [0.5, 0.53], [0.86, 0.89]])), hat(1.2 * osc(u, 2, 0.12), 1.2 * osc(u, 1, -0.12)), arm('L', 0, [[0, 'guard']], [0.04 * osc(u, 2, 0.1), 0.05 * osc(u, 4, 0.2), 0.07 * osc(u, 4, 0.45)]), arm('R', 0, [[0, 'guard']], [-0.04 * osc(u, 2, 0.4), 0.05 * osc(u, 4, 0.6), 0.07 * osc(u, 4, 0.85)]), fists([2 * osc(u, 4, 0.1), 0, 0]));
    },
  },
  // it hops, and lands as if nothing had happened
  walk: {
    seconds: 0.62,
    pose: (t, u) => { const a = Math.max(0, Math.sin(Math.PI * smooth((u - 0.2) / 0.66))) * (u > 0.2 && u < 0.86 ? 1 : 0); const sq = win(u, -0.2, 0.22, 0.14) * 0.5 + win(u, 0.84, 1.2, 0.12) * 0.5; return merge(column({ z: 3.4 * a, bow: 7 + 5 * osc(u, 1, 0.05), sq: 0.14 * sq - 0.05 * a, h: [-6 - 4 * osc(u, 1, -0.05), 0, 0] }), face('open'), hat(-4 * osc(u, 1, 0.1), 0, 0.7 * win(u, 0.55, 0.92, 0.12)), arms(0, [[0, 'guard']], [0, 0.1 * osc(u, 1), 0.16 * osc(u, 1, -0.1)]), fists([5 * osc(u, 1, -0.15), 0, 0])); },
  },
  // fidget: it leans over and has a long look at you through the monocle
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.18, 1], [0.78, 1], [0.95, 0]]); const nod = win(u, 0.46, 0.56, 0.04) + win(u, 0.6, 0.7, 0.04); return merge(column({ bow: 7 * on, lean: -5 * on, turn: -8 * on, h: [-4 * on - 3 * nod, -4 * on, -14 * on] }), face('open', blinks(u, [[0.36, 0.4]])), on > 0.2 ? { eyeR: { s: [1, 1, 1 - 0.55 * on] }, eyeL: { s: [1 + 0.08 * on, 1, 1 + 0.12 * on] } } : {}, hat(2 * nod, 2 * on), arm('L', on, [[0, 'guard'], [1, 'low']]), arm('R', on, [[0, 'guard'], [1, 'low']]), fists([10 * on, 0, 0])); },
  },
  // fidget: left, right, left at nobody, the head weaving behind the gloves
  idle_shadowbox: {
    seconds: 2.4,
    pose: (t, u) => {
      const j = (a) => K(u, [[a, 0], [a + 0.055, 1], [a + 0.09, 1], [a + 0.17, 0]]); const l1 = j(0.12); const r1 = j(0.3); const l2 = j(0.48); const l = l1 + l2; const tw = -20 * l + 22 * r1; const on = win(u, 0.03, 0.78, 0.07); const huff = win(u, 0.76, 0.96, 0.07);
      return merge(column({ y: -0.6 * (l + r1), turn: tw, bow: 5 * on + 3 * (l + r1) - 4 * huff, lean: 5 * osc(u, 4) * on, h: [-3 * on, 0, -0.5 * tw] }), face('open', 0.25 * on, 0.4 * huff), hat(-4 * (l + r1), 3 * osc(u, 4, -0.1) * on), arm('L', u, [[0, 'guard'], [0.1, 'block'], [0.175, 'jab'], [0.21, 'jab'], [0.3, 'block'], [0.46, 'block'], [0.535, 'jab'], [0.57, 'jab'], [0.68, 'block'], [0.86, 'guard']]), arm('R', u, [[0, 'guard'], [0.1, 'block'], [0.28, 'block'], [0.355, 'punch'], [0.39, 'punch'], [0.5, 'block'], [0.68, 'block'], [0.86, 'guard']]), fists([70 * l, 0, 0], [70 * r1, 0, 0]));
    },
  },
  // fidget: how do you do: the left glove goes to the brim, up comes the hat, a small bow, and down it goes again
  idle_hattip: {
    seconds: 2.8,
    pose: (t, u) => { const go = K(u, [[0, 0], [0.18, 1], [0.8, 1], [0.96, 0]]); const up = K(u, [[0.2, 0], [0.34, 1], [0.64, 1], [0.76, 0]]); const bow = win(u, 0.34, 0.66, 0.1); const land = win(u, 0.74, 0.86, 0.04); return merge(column({ bow: 11 * bow, turn: 3 * go, sq: 0.03 * land, h: [3 * bow, 3 * go, 2 * go] }), face(bow > 0.55 ? 'shut' : 'open', bow), { hat: { p: [2.6 * up, -0.6 * up, 5.2 * up], r: [-14 * up, 16 * up, 0], s: [1 + 0.05 * land, 1 + 0.05 * land, 1 - 0.1 * land] } }, arm('L', u, [[0, 'guard'], [0.2, 'hat'], [0.76, 'hat'], [0.98, 'guard']], [0.1 * up, 0, 0.35 * up]), arm('R', go, [[0, 'guard'], [1, 'bow']]), fists([-10 * go, 0, 0], [30 * go, 0, 0])); },
  },
  // battle: it winds itself up from the tail
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(column({ y: 1.0 * w, bow: -6 * w, turn: -30 * w, sq: 0.09 * w, h: [5 * w, 0, 22 * w] }), face('open', 0.25 * w), hat(4 * w, 0), arm('R', u, [[0, 'guard'], [0.85, 'back']]), arm('L', u, [[0, 'guard'], [0.85, 'low']]), fists([10 * w, 0, 0], [-16 * w, 0, 0])); } },
  // battle: a big straight right with the whole grub behind it; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.06, 0], [0.37, 1], [0.62, 1], [1, 0]]); return merge(column({ y: 1.0 * pre - 2.6 * hit, z: 0.9 * win(u, 0.04, 0.38, 0.12), bow: -6 * pre + 16 * hit, turn: -30 * pre + 36 * hit, sq: 0.09 * pre - 0.03 * hit, h: [5 * pre - 13 * hit, 0, 22 * pre - 26 * hit] }), face('open', 0.25, 0.6 * hit), hat(4 * pre - 14 * hit, 0, 0.8 * hit), arm('R', u, [[0, 'back'], [0.08, 'back'], [0.36, 'punch'], [0.62, 'punch'], [1, 'guard']]), arm('L', u, [[0, 'low'], [0.36, 'high'], [0.62, 'high'], [1, 'guard']]), fists([10 * pre, 0, 0], [-16 * pre + 78 * hit, 0, 0])); },
  },
  // battle: hit: the hat jumps, the gloves fly out
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return merge(column({ y: 1.3 * k, bow: -15 * k, lean: 5 * sh, sq: 0.05 * k, h: [-5 * k, 5 * sh, 7 * sh] }), face(u > 0.05 ? 'shut' : 'open', 0, 0.85 * k), hat(-15 * k, 8 * sh, 2.6 * k), arms(k, [[0, 'guard'], [1, 'wide']]), fists([-12 * k, 0, 0])); } },
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(column({ y: 0.8 * k, bow: 4 * k, sq: 0.1 * k, h: [3 * k, 0, 5 * k] }), face('open', 0.6 * k), hat(3 * k, 0), arms(k, [[0, 'guard'], [1, 'block']]), fists([12 * k, 0, 0])); } },
  // battle: knocked out: it sways like a skittle, folds up on its tail and the hat comes down over its eyes
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.3) / 0.45); const sway = osc(u, 1.5) * (1 - d) * smooth(u / 0.2); const thud = win(u, 0.68, 0.88, 0.07); return merge(column({ y: 0.8 * jolt, bow: -9 * jolt + 16 * d, lean: 9 * sway + 13 * d, sq: 0.2 * d + 0.06 * thud, h: [-4 * jolt - 4 * d + 3 * thud, 6 * d, 5 * sway] }), face(u > 0.05 ? 'shut' : 'open', 0, 0.7 * jolt + 0.3 * d), { hat: { r: [11 * d - 8 * jolt, 7 * d - 4 * sway, 0], p: [0, -0.6 * d, 1.6 * jolt - 0.7 * d] } }, arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'open']], [0, 0, -0.45 * d]), fists([34 * d, 0, 0])); },
  },
  // battle: won: gloves up, two little jumps, the hat a beat behind
  celebrate: { seconds: 0.6, pose: (t, u) => { const g = win(u, 0, 0.2, 0.08) + win(u, 0.88, 1, 0.06); const k = K(u, [[0.12, 0], [0.28, 1], [0.86, 1], [1, 0]]); const hop = Math.abs(Math.sin(Math.PI * 2 * smooth((u - 0.16) / 0.7))) * win(u, 0.14, 0.88, 0.03); return merge(column({ z: 3.0 * hop, bow: 4 * g - 5 * k, lean: 5 * osc(u, 2) * k, sq: 0.11 * g - 0.05 * hop + 0.05 * k * (1 - hop), h: [-2 * k, 0, 0] }), face(k > 0.35 ? 'happy' : 'open', 0, 0.8 * k), hat(-4 * k, 4 * osc(u, 2, -0.1) * k, 1.8 * hop), arms(u, [[0, 'guard'], [0.12, 'low'], [0.3, 'sky'], [0.84, 'sky'], [1, 'guard']]), fists([-6 * k, 0, 0])); } },
  // battle: it comes up out of a heap of its own folds and settles its hat
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.16) / 0.42); const over = win(u, 0.5, 0.96, 0.18); return merge(column({ bow: 12 * c - 4 * over, sq: 0.3 * c - 0.05 * over, h: [-4 * c - 3 * over, 0, 0] }), face(u < 0.2 ? 'shut' : 'open', 0, 0.3 * over), hat(5 * c - 5 * over, 0, 1.4 * over - 0.3 * c), arms(u, [[0, 'low'], [0.2, 'low'], [0.6, 'wide'], [1, 'guard']]), fists([8 * c, 0, 0])); } },
  // battle: called back: good day to you, with a bow
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(column({ bow: 15 * k, sq: 0.03 * k, h: [-2 * k, 0, 0] }), face(k > 0.4 ? 'shut' : 'open', k), hat(-5 * k, 0, 0), arm('R', k, [[0, 'guard'], [1, 'bow']]), arm('L', k, [[0, 'guard'], [1, 'low']]), fists([0, 0, 0], [30 * k, 0, 0])); } },
};
export default rigDef({ joints, clips });

// Zaptus's rig: a plump egg that hops, its horn a live wire. The model is a sculpt (sculpt/zaptus.mjs) with its own skin weights; this file has
// the skeleton (its pivots) and the clips. Head and body are one, so it looks by turning all of itself and squashes and stretches like a ball
// full of water; the feet hang off the root and stay down; the flippers have two links, the horn two, and the lightning jumps on its own
// joints. The face swaps parts: eyes, shut and happy lines, the dot of a mouth and the open one, those not in use shrunk away. It keeps the old
// fidgets: the charge that builds up until it fizzes, and the wobble.
import { EYES, J } from '../sculpt/zaptus.mjs';
import { HIDE, K, TAU, hash, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'body', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'body', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'body', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `leg${s}`, parent: 'root', at: J.leg[s] }, { name: `foot${s}`, parent: `leg${s}`, at: J.foot[s] }, { name: `arm${s}`, parent: 'body', at: J.arm[s] }, { name: `arm2${s}`, parent: `arm${s}`, at: J.arm2[s] },
  ]),
  { name: 'dot', parent: 'body', at: J.mouth }, { name: 'mouth', parent: 'body', at: J.mouth, scale: HIDE },
  { name: 'horn1', parent: 'body', at: J.horn1 }, { name: 'horn2', parent: 'horn1', at: J.horn2 }, { name: 'bolt', parent: 'horn1', at: J.bolt }, { name: 'spark', parent: 'horn2', at: J.spark }, { name: 'spark2', parent: 'horn1', at: J.spark2 },
];

/** The face: eyes 'open' (`blink` 0..1 squashes them), 'shut' or 'happy'; the mouth open by `o`, `wide` the size of the eyes. */
function face(kind = 'open', blink = 0, o = 0, wide = 1) {
  const line = kind !== 'open' ? kind : blink > 0.7 ? 'shut' : null; const e = line ? HIDE : [wide, wide, wide * (1 - 0.75 * blink)]; const m = o > 0.12 ? [0.55 + 0.45 * o, 1, 0.3 + 0.75 * o] : HIDE;
  return { ...Object.fromEntries(SIDES.flatMap((s) => [[`eye${s}`, { s: e }], [`shut${s}`, { s: line === 'shut' ? 1 : HIDE }], [`happy${s}`, { s: line === 'happy' ? 1 : HIDE }]])), dot: { s: o > 0.12 ? HIDE : 1 }, mouth: { s: m } };
}
/** The flippers: `up` lifts them, `fwd` swings them ahead, `bend` lifts the tips, each side its own extra in `r`. */
const arms = (up = 0, fwd = 0, bend = 0, r = {}) => Object.fromEntries(SIDES.flatMap((s) => { const k = s === 'L' ? -1 : 1; const a = up + (r[s] ?? 0); return [[`arm${s}`, { r: [0, k * a, k * fwd] }], [`arm2${s}`, { r: [0, k * (bend + a * 0.25), k * fwd * 0.3] }]]; }));
/** The live wire: `n` jumps a clip, `k` how much charge there is (0 none, 1 as at rest), the horn swaying by `sway`. */
function wire(u, { n = 8, k = 1, sway = [0, 0], bend = 0 } = {}) {
  const f = (i) => { const b = Math.floor(u * n) % n; return hash(b * 3.1 + i * 7.7); }; const S = (x) => Math.max(1e-3, x);
  return {
    horn1: { r: [sway[1] + 1.5 * osc(u, 2, 0.1), sway[0] + 2 * osc(u, 1, 0.3), 0] }, horn2: { r: [sway[1] * 1.3, bend + sway[0] * 1.4 + 4 * osc(u, 2, 0.2), 0] },
    bolt: { s: S(k * (0.86 + 0.3 * f(1))), r: [0, 9 * (f(2) - 0.5), 0] }, spark: { s: S(k * (0.6 + 0.6 * f(3))), r: [0, 24 * (f(4) - 0.5), 0] }, spark2: { s: S(k * (0.5 + 0.8 * f(5))), r: [0, 40 * (f(6) - 0.5), 0] },
  };
}
/** The egg: moved by `p`, turned by `r`, stretched tall by `k` (squashed below 0), its volume kept. */
const roll = (p, r = [0, 0, 0], k = 0) => ({ body: { p, r, s: [1 - 0.5 * k, 1 - 0.5 * k, 1 + k] } });
/** Both feet off the ground by `up`, toes hanging by `toe`; `fwd` ahead of the body. */
const feet = (up = 0, toe = 0, fwd = 0) => Object.fromEntries(SIDES.flatMap((s) => [[`leg${s}`, { p: [0, -fwd, up] }], [`foot${s}`, { r: [toe, 0, 0] }]]));

const clips = {
  // breathing, a look to one side and to the other, a blink; the wire spits
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.16, 0], [0.24, 13], [0.46, 13], [0.55, -11], [0.8, -11], [0.9, 0]]);
      return { ...roll([0, 0, 0], [0.8 * osc(u, 2, 0.2), 1.6 * osc(u, 1), look], 0.016 * osc(u, 2)), ...face('open', blinks(u, [[0.19, 0.225], [0.5, 0.535], [0.9, 0.935]])), ...arms(3 * osc(u, 2, 0.05), 0, 4 * osc(u, 2, -0.1)), ...wire(u, { n: 26, sway: [-look * 0.1, 0] }), ...feet() };
    },
  },

  // it hops everywhere, both feet at once, flippers out for balance
  walk: {
    seconds: 0.5,
    pose: (t, u) => {
      const h = Math.max(0, Math.sin(Math.PI * clampU((u - 0.2) / 0.62))); const sq = win(u, -0.2, 0.24, 0.12) + win(u, 0.8, 1.2, 0.12);
      return { ...roll([0, 0, 2.6 * h], [7 - 7 * osc(u, 1, 0.05), 0, 0], 0.05 * h - 0.08 * sq), ...face('open'), ...arms(24 * h - 10 * sq, 0, 16 * h), ...wire(u, { n: 6, sway: [2 * osc(u, 1), -7 * osc(u, 1, -0.1)] }), ...feet(2.8 * h, 26 * h, 2.2 * osc(u, 1, -0.36) * h) };
    },
  },

  // fidget: it tips right over to one side to see round you, one flipper up
  idle_look: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); const b = K(u, [[0.4, 0], [0.5, 1], [0.78, 1], [0.92, 0]]);
      return { ...roll([0.8 * on, 0, 0.5 * on], [2 * on, 11 * on, 24 * on - 12 * b], 0.02 * osc(u, 2)), ...face('open', blinks(u, [[0.44, 0.48], [0.9, 0.94]]), 0, 1 + 0.05 * on), ...arms(4 * on, 0, 6 * on, { R: 34 * on }), ...wire(u, { n: 16, sway: [6 * on, 0] }), ...feet() };
    },
  },

  // fidget: the charge builds until it shakes and the sparks stand off the horn; then a pop, and a proud face
  idle_fizz: {
    seconds: 2.2,
    pose: (t, u) => {
      const c = K(u, [[0.04, 0], [0.5, 1], [0.56, 0]]); const pop = win(u, 0.54, 0.7, 0.05); const glad = win(u, 0.58, 0.94, 0.05); const tr = osc(u, 34) * c;
      return { ...roll([0.12 * tr, 0, 1.6 * pop], [-3 * c, 1.4 * tr, 0], -0.09 * c + 0.1 * pop), ...face(glad > 0.4 ? 'happy' : c > 0.35 ? 'shut' : 'open', 0, glad > 0.4 ? 0.7 : 0), ...arms(-14 * c + 60 * pop + 14 * glad, 10 * c, 20 * pop), ...wire(u, { n: 44, k: 1 + 0.7 * c + 0.8 * pop - 0.45 * glad, bend: -8 * c + 6 * pop }), ...feet(1.5 * pop, 20 * pop) };
    },
  },

  // fidget: it wobbles round on its base like a skittle that will not fall
  idle_wobble: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = win(u, 0.05, 0.94, 0.22); const a = TAU * 3 * u;
      return { ...roll([0.7 * Math.sin(a) * on, 0.5 * Math.cos(a) * on, 0.3 * on], [6 * Math.cos(a) * on, 9 * Math.sin(a) * on, 5 * osc(u, 3, 0.2) * on]), ...face(on > 0.8 ? 'happy' : 'open', 0, on > 0.8 ? 0.45 : 0), ...arms(26 * on, 0, 10 * on, { L: 18 * Math.sin(a) * on, R: -18 * Math.sin(a) * on }), ...wire(u, { n: 16, sway: [-9 * Math.sin(a - 0.6) * on, -6 * Math.cos(a - 0.6) * on] }), ...feet() };
    },
  },

  // battle: sinks into a squat, eyes narrow, the wire crackling
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return { ...roll([0, 1.4 * w, -0.2 * w], [-6 * w, 0, 0], -0.11 * w), ...face('open', 0.45 * w), ...arms(16 * w, -26 * w, 8 * w), ...wire(u, { n: 8, k: 1 + 0.5 * w, sway: [0, -8 * w] }), ...feet() }; },
  },

  // battle: launches itself, belly first; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.2, 0]]); const h = win(u, 0.06, 0.62, 0.2); const hit = K(u, [[0.1, 0], [0.38, 1], [0.6, 1], [1, 0]]);
      return { ...roll([0, 1.4 * pre - 3.4 * hit, 2.0 * h - 0.2 * pre], [-6 * pre + 15 * hit, 0, 0], -0.11 * pre + 0.09 * h), ...face(hit > 0.4 ? 'shut' : 'open', 0.4), ...arms(16 * pre + 34 * hit, -26 * pre - 20 * hit, 12 * hit), ...wire(u, { n: 9, k: 1.5 + 0.4 * hit, sway: [0, 12 * hit - 8 * pre] }), ...feet(2.0 * h, 34 * h, 1.4 * hit) };
    },
  },

  // battle: hit: it rocks back on its heels, eyes screwed up, the charge knocked out of it
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...roll([0.5 * sh, 1.8 * k, 0.3 * k], [-14 * k, 6 * sh, 5 * sh], -0.05 * k + 0.05 * sh), ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * k), ...arms(44 * k, 0, 18 * k), ...wire(u, { n: 8, k: 1 - 0.6 * k, sway: [6 * sh, 14 * k] }), ...feet() };
    },
  },

  // battle: a smaller blow: it hunches with its flippers up
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...roll([0, 1.0 * k, 0], [-5 * k, 0, 6 * k], -0.07 * k), ...face('open', 0.95 * k), ...arms(20 * k, 34 * k, 16 * k), ...wire(u, { n: 6, k: 1 - 0.3 * k, sway: [0, 6 * k] }), ...feet() }; },
  },

  // battle: knocked out: it rocks, tips back on its seat and the wire goes dead
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.18) / 0.5); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return { ...roll([0.5 * sway, 1.6 * d, -1.0 * d + 0.4 * jolt], [-6 * jolt - 15 * d, 8 * sway + 7 * d, 4 * sway], -0.1 * d), ...face(u > 0.05 ? 'shut' : 'open', 0, 0.7 * jolt + 0.3 * d), ...arms(30 * jolt - 12 * d, 0, -14 * d), ...wire(u, { n: 14, k: 1 - 0.98 * d, sway: [6 * sway, 10 * jolt], bend: 26 * d }), legL: { p: [0, -1.2 * d, 0] }, legR: { p: [0, -1.2 * d, 0] }, footL: { r: [-24 * d, 0, 0] }, footR: { r: [-24 * d, 0, 0] } };
    },
  },

  // battle / evolution: a jump for joy, flippers up, everything crackling
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1); const h = Math.sin(Math.PI * clampU((u - 0.16) / 0.66)); const land = win(u, 0.8, 1, 0.1);
      return { ...roll([0, 0, 5.0 * h], [-6 * h + 4 * g, 6 * osc(u, 2) * h, 0], -0.13 * g + 0.08 * h - 0.09 * land), ...face('happy', 0, 0.35 + 0.65 * h), ...arms(74 * h - 14 * g + 10 * osc(u, 5) * h, 0, 22 * h), ...wire(u, { n: 14, k: 1 + 0.8 * h, sway: [6 * osc(u, 2), -6 * h] }), ...feet(4.4 * h, 30 * h) };
    },
  },

  // sent out: it lands flat as a cushion and springs up
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.16) / 0.34); const over = win(u, 0.42, 0.9, 0.18); return { ...roll([0, 0, 0.8 * over], [4 * c - 3 * over, 0, 0], -0.26 * c + 0.09 * over), ...face(u < 0.22 ? 'shut' : 'open', 0, 0.6 * over, 1 + 0.05 * over), ...arms(24 * c + 34 * over, 0, 14 * over), ...wire(u, { n: 12, k: 1 + 0.9 * c, bend: 14 * c - 8 * over }), ...feet() }; },
  },

  // recalled: a wave of one flipper
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = smooth(u / 0.6); return { ...roll([0, 0, 0.3 * k], [-3 * k, -5 * k, 8 * k], 0.03 * k), ...face(k > 0.5 ? 'happy' : 'open', 0, 0.5 * k), ...arms(0, 0, 4 * k, { L: 66 * k + 16 * osc(u, 3) * k }), ...wire(u, { n: 8 }), ...feet() }; },
  },
};
function clampU(x) { return Math.min(1, Math.max(0, x)); }

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

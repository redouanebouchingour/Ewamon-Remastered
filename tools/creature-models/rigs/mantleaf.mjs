// Mantleaf's rig: a mantis that is a plant until it is not. The model is a sculpt (sculpt/mantleaf.mjs) with its own skin weights; this file has the skeleton
// (its pivots) and the clips. Four feet stay put by IK (fourPaws), it sways on them like a leaf on a stem; the scythes hang folded and snap open from the
// wrist; leaf wings in two pairs, a lotus that closes and flares, two-jointed feelers, an abdomen of two. Everything it does is slow, but for the strike.
// Fidgets: `idle_sway` (the praying sway and a snatch out of nowhere, the old one), `idle_groom` (a feeler drawn through the scythe) and `idle_look`.
import { EYES, J, LEG, MOUTH } from '../sculpt/mantleaf.mjs';
import { faceRig, legJoints, stepOf } from './grubolt.mjs';
import { K, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, fourPaws } from './lib/kit.mjs';

const SIDES = ['L', 'R']; const FEET = Object.keys(LEG);
const { joints: faceJoints, face } = faceRig(EYES, MOUTH);
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(FEET, (n) => LEG[n]), { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, ...faceJoints,
  ...['C', 'L', 'R'].map((s) => ({ name: `crown${s}`, parent: 'head', at: J.crown })), { name: 'tail1', parent: 'body', at: J.tail[0] }, { name: 'tail2', parent: 'tail1', at: J.tail[1] },
  ...SIDES.flatMap((s) => [
    { name: `ant1${s}`, parent: 'head', at: J.ant1[s] }, { name: `ant2${s}`, parent: `ant1${s}`, at: J.ant2[s] }, { name: `wing${s}`, parent: 'chest', at: J.wing[s] }, { name: `wing2${s}`, parent: 'chest', at: J.wing2[s] },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `blade${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
];
const stand = fourPaws(LEG, J.body);
const { arm, arms } = armPoser(J, {
  high: [[0.9, -0.25, 0.25], [0.35, -0.1, 1]], reach: [[0.3, -1, 0.15], [0.05, -1, 0.3]], pray: [[0.45, -0.75, -0.4], [-0.1, -0.35, 1]], wide: [[1, -0.1, 0.05], [0.7, -0.2, 0.75]], low: [[0.75, -0.4, -0.65], [0.6, -0.45, 0.65]], block: [[0.4, -0.95, -0.1], [-0.45, -0.35, 0.95]], groom: [[0.75, -0.65, 0.15], [0.12, -0.3, 1]],
});
const lr = (nm, r) => ({ [`${nm}L`]: { r }, [`${nm}R`]: { r: [r[0], -r[1], -r[2]] } });
/** Both scythes: opened by `a` degrees (0 folded), the points turned out by `o`. */
const blades = (a, b = a, o = 0) => ({ bladeL: { r: [-a, -o, 0] }, bladeR: { r: [-b, o, 0] } });
/** The wings: `up` raises them, `back` folds them along the abdomen, `b` beats, `c` times a clip. */
const wings = (u, { up = 0, back = 0, b = 1.5, c = 2 } = {}) => merge(lr('wing', [0, -up - b * osc(u, c), back]), lr('wing2', [0, -0.7 * up - 0.9 * b * osc(u, c, -0.14), 0.8 * back]));
/** The lotus: opened by `o` (below 0 it closes round the head), nodding by `n`. */
const lotus = (u, { o = 0, n = 0, b = 1.2, c = 2 } = {}) => { const k = o + b * osc(u, c, 0.2); return { crownC: { r: [-0.7 * k + n, 0, 0] }, crownL: { r: [n - 0.35 * k, 0.55 * k, -0.7 * k] }, crownR: { r: [n - 0.35 * k, -0.55 * k, 0.7 * k] } }; };
const feel = (u, { amp = 5, c = 2, back = 0, out = 0 } = {}) => Object.assign({}, ...SIDES.map((s, i) => ({ [`ant1${s}`]: { r: [-back + amp * osc(u, c, 0.1 + 0.3 * i), (i ? -1 : 1) * out, 0] }, [`ant2${s}`]: { r: [-0.8 * back + 1.4 * amp * osc(u, c, -0.05 + 0.3 * i), (i ? -1 : 1) * out * 0.6, 0] } })));
const tail = (u, { lift = 0, side = 0, b = 1.2, c = 2 } = {}) => ({ tail1: { r: [0.5 * lift + b * osc(u, c, 0.1), 0, 0.5 * side] }, tail2: { r: [0.6 * lift + 1.4 * b * osc(u, c, -0.05), 0, 0.7 * side] } });
const trunk = (b = [0, 0, 0], c = [0, 0, 0], h = [0, 0, 0]) => ({ body: { r: b }, chest: { r: c }, head: { r: h } });
const front = (f) => ({ '1L': f(1), '1R': f(-1) }); const all = (f) => Object.fromEntries(FEET.map((n) => [n, f(n.endsWith('L') ? 1 : -1, n[0] === '1')]));

const clips = {
  // a leaf on a stem: it rocks, and only the head is awake
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const s = osc(u, 1); const look = K(u, [[0, 0], [0.14, 0], [0.2, 17], [0.44, 17], [0.51, -14], [0.8, -14], [0.87, 0]]); const tilt = K(u, [[0, 0], [0.24, 0], [0.31, 10], [0.42, 10], [0.52, 0], [1, 0]]);
      return merge(stand([0.6 * s, 0, -0.15 + 0.2 * osc(u, 2, 0.1)], [0.4 * osc(u, 2), 1.0 * s, 0]), trunk([0.8 * osc(u, 2, 0.2), 1.2 * osc(u, 1, -0.05), 0], [1.2 * osc(u, 2, 0.15), 1.6 * osc(u, 1, -0.1), 0.1 * look], [1.4 * osc(u, 2, 0.4), tilt - 2 * s, look]), face('open', blinks(u, [[0.17, 0.2], [0.62, 0.65], [0.84, 0.87]])),
        arm('L', 0, [[0, 'guard']], [0.05 * osc(u, 1, 0.1), 0, 0.05 * osc(u, 2, 0.1)]), arm('R', 0, [[0, 'guard']], [0.05 * osc(u, 1, 0.1), 0, 0.05 * osc(u, 2, 0.35)]), blades(3 * osc(u, 2, 0.05), 3 * osc(u, 2, 0.3)), wings(u, { b: 1.8 }), lotus(u), feel(u, { amp: 6 }), tail(u));
    },
  },
  // it steps as mantises do: rocks forward, seems to think, and steps
  walk: {
    seconds: 0.9,
    pose: (t, u) => {
      const s = osc(u, 1, 0.1); const ph = { '1L': 0, '2R': 0.12, '1R': 0.5, '2L': 0.62 };
      return merge(stand([0.6 * s, -0.4 + 0.5 * osc(u, 2, 0.1), -0.3 + 0.3 * osc(u, 2)], [2, 1.6 * s, 2 * osc(u, 1, 0.3)], Object.fromEntries(FEET.map((n) => [n, stepOf(u, ph[n], { A: 2.6, lift: 2.6, down: 0.62, tip: 8 })]))), trunk([1.5 + 1.4 * osc(u, 2, 0.2), 0, -1.5 * osc(u, 1, 0.3)], [2 + 1.6 * osc(u, 2, 0.1), 0, -1.5 * osc(u, 1, 0.3)], [-3 + 2.4 * osc(u, 2, -0.1), -1.5 * s, 2 * osc(u, 1, 0.3)]), face('open'),
        arm('L', 0, [[0, 'guard']], [0, -0.14 * osc(u, 1, 0.2), 0.08 * osc(u, 2, 0.1)]), arm('R', 0, [[0, 'guard']], [0, 0.14 * osc(u, 1, 0.2), 0.08 * osc(u, 2, 0.1)]), blades(8 * osc(u, 1, 0.1), -8 * osc(u, 1, 0.1)), wings(u, { back: 7, b: 3.5 }), lotus(u, { o: -4, b: 2 }), feel(u, { amp: 5, back: 9 }), tail(u, { b: 2.2, side: 5 * osc(u, 1, 0.1) }));
    },
  },
  // fidget: the head alone turns, right over on one side, and stares
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.12, 1], [0.8, 1], [0.92, 0]]); const f = K(u, [[0, 1], [0.44, 1], [0.5, -0.8], [1, -0.8]]); return merge(stand([0.8 * on * f, -0.6 * on, -0.4 * on]), trunk([2 * on, 0, 2 * on * f], [3 * on, 2 * on * f, 5 * on * f], [-3 * on, 19 * on * f, 13 * on * f]), face('open', blinks(u, [[0.24, 0.28], [0.46, 0.5], [0.7, 0.73]])), arms(0, [[0, 'guard']], [0, 0, 0.04 * osc(u, 2)]), blades(2 * osc(u, 2)), wings(u), lotus(u, { o: 5 * on }), feel(u, { amp: 8, c: 4, back: -8 * on }), tail(u, { side: -5 * on * f })); },
  },
  // fidget: hands together, rocking like a leaf in the wind; then a snatch at the air, too quick to see, and it goes on rocking
  idle_sway: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.12, 1], [0.86, 1], [1, 0]]); const calm = K(u, [[0.52, 1], [0.56, 0], [0.74, 0], [0.82, 1]]); const s = osc(u, 3) * on * calm; const hit = K(u, [[0.57, 0], [0.605, 1], [0.66, 1], [0.76, 0]]);
      return merge(stand([1.1 * s, -1.6 * hit, -0.3 * on - 0.4 * hit], [4 * hit, 2.4 * s, 0]), trunk([0, 2.6 * s, 0], [8 * hit - 2 * on, 3.2 * s, 0], [2 * on - 9 * hit, -7 * s, 0]), face('open', 0.3 * on - 0.3 * hit, 0.6 * hit), arm('L', u, [[0, 'guard'], [0.13, 'pray'], [0.57, 'pray'], [0.605, 'reach'], [0.66, 'reach'], [0.76, 'pray'], [0.86, 'pray'], [1, 'guard']]), arm('R', u, [[0, 'guard'], [0.13, 'pray'], [0.86, 'pray'], [1, 'guard']]), blades(105 * hit, 0), wings(u, { b: 2, c: 3, back: 8 * hit }), lotus(u, { o: 5 * hit, c: 3 }), feel(u, { amp: 4, c: 3, back: 6 * on }), tail(u, { side: -5 * s }));
    },
  },
  // fidget: it cleans a feeler, drawing it slowly down through the scythe, head on one side
  idle_groom: {
    seconds: 2.8,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.16, 1], [0.78, 1], [0.94, 0]]); const d = 0.5 + 0.5 * osc(u, 3, 0.1); return merge(stand([0.5 * on, 0, -0.2 * on]), trunk([0, 1 * on, 0], [1 * on, 2 * on, 4 * on], [(4 + 3 * d) * on, 13 * on, 8 * on]), face('open', 0.45 * on), arm('L', on, [[0, 'guard'], [1, 'groom']], [0, 0, 0.18 * (d - 0.5) * on]), arm('R', 0, [[0, 'guard']]), blades((16 + 16 * d) * on, 0), wings(u, { b: 1.4 }), lotus(u, { o: -3 * on }), merge(feel(u, { amp: 4 * (1 - on) }), { ant1L: { r: [(22 + 12 * d) * on, 8 * on, 0] }, ant2L: { r: [(18 + 22 * d) * on, 0, 0] } }), tail(u)); },
  },
  // battle: the show: up on its hind legs, scythes overhead, wings and lotus wide open
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(stand([0, 1.8 * w, 0.9 * w], [-9 * w, 0, 0], front((o) => ({ p: [0.6 * o * w, -0.6 * w, 1.6 * w] }))), trunk([-3 * w, 0, 0], [-6 * w, 0, 0], [15 * w, 0, 0]), face('open', 0.2 * w), arms(u, [[0, 'guard'], [0.85, 'high']]), blades(32 * w, 32 * w, 6 * w), wings(u, { up: 26 * w, b: 0 }), lotus(u, { o: 11 * w, b: 0 }), feel(u, { amp: 0, back: 16 * w }), tail(u, { lift: 9 * w, b: 0 })); } },
  // battle: both scythes come down and out at once; they land at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.08, 0], [0.38, 1], [0.6, 1], [1, 0]]); const air = Math.sin(Math.PI * Math.min(1, u / 0.4)) * (u < 0.4 ? 1 : 0); return merge(stand([0, 1.8 * pre - 3.6 * hit, 0.9 * pre - 0.8 * hit], [-9 * pre + 7 * hit, 0, 0], all((o, f) => ({ p: f ? [0.6 * o * pre, -0.6 * pre - 3 * hit, 1.6 * pre + 1.4 * air] : [0, -1.4 * hit, 0.8 * air] }))), trunk([-3 * pre + 4 * hit, 0, 0], [-6 * pre + 10 * hit, 0, 0], [15 * pre - 14 * hit, 0, 0]), face('open', 0.2, 0.8 * hit), arms(u, [[0, 'high'], [0.1, 'high'], [0.38, 'reach'], [0.6, 'reach'], [1, 'guard']]), blades(32 * pre + 112 * hit, 32 * pre + 112 * hit, 6 * pre + 9 * hit), wings(u, { up: 26 * pre - 6 * hit, back: 16 * hit, b: 0 }), lotus(u, { o: 11 * pre + 3 * hit, b: 0 }), feel(u, { amp: 0, back: 16 * pre + 22 * hit }), tail(u, { lift: 9 * pre + 12 * hit, b: 0 })); },
  },
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return merge(stand([0.5 * sh, 1.7 * k, -0.9 * k], [-6 * k, 3 * sh, 2 * sh]), trunk([-3 * k, 2 * sh, 0], [-6 * k, 0, 4 * sh], [-5 * k, 9 * sh, 6 * sh]), face(u > 0.05 ? 'shut' : 'open', 0, 0.9 * k), arms(k, [[0, 'guard'], [1, 'wide']]), blades(24 * k, 18 * k, 10 * k), wings(u, { up: 16 * k, b: 5 * k, c: 6 }), lotus(u, { o: 9 * k, n: -4 * k, b: 3 * k, c: 5 }), feel(u, { amp: 7, c: 4, back: 20 * k }), tail(u, { lift: -5 * k, side: 8 * sh })); } },
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(stand([0, 1.1 * k, -1.0 * k]), trunk([1 * k, 0, 0], [2 * k, 0, 0], [3 * k, 0, 5 * k]), face('open', 0.75 * k), arms(k, [[0, 'guard'], [1, 'block']]), blades(6 * k), wings(u, { back: 14 * k, up: -6 * k, b: 0 }), lotus(u, { o: -7 * k, b: 0 }), feel(u, { amp: 0, back: 14 * k }), tail(u, { lift: -3 * k, b: 0 })); } },
  // battle: knocked out: it folds up leg by leg, wings and petals last, a fallen leaf
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const jolt = win(u, 0, 0.22, 0.06); const d = smooth((u - 0.16) / 0.5); const l = smooth((u - 0.34) / 0.52); const thud = win(u, 0.62, 0.82, 0.07); return merge(stand([0.8 * d, 1.0 * jolt, -5.2 * d - 0.3 * thud], [-5 * jolt + 2 * d, 6 * d, 0], all((o) => ({ p: [o * 2.0 * d, 0, 0] }))), trunk([-3 * jolt + 3 * d, 2 * d, 0], [-6 * jolt + 9 * d + 2 * thud, 5 * d, 0], [-6 * jolt - 2 * d + 3 * thud, 11 * l, -6 * l]), face(u > 0.05 ? 'shut' : 'open', 0, 0.7 * jolt + 0.3 * d), arms(u, [[0, 'guard'], [0.14, 'wide'], [0.62, 'low']]), blades(12 * jolt + 104 * d, 12 * jolt + 98 * d, 14 * d), wings(u, { up: 14 * jolt - 17 * l, back: 8 * l, b: 0 }), lotus(u, { o: 8 * jolt - 9 * l, b: 0, n: 3 * l }), feel(u, { amp: 1, back: 16 * jolt - 26 * l, out: 14 * l }), tail(u, { lift: 4 * d, side: 9 * l, b: 0 })); },
  },
  // battle: won: wings whirring it lifts off, scythes crossed over its head, the lotus wide
  celebrate: { seconds: 0.6, pose: (t, u) => { const g = win(u, 0, 0.2, 0.09); const k = K(u, [[0.12, 0], [0.36, 1], [0.74, 1], [1, 0]]); return merge(stand([0, 0, -1.0 * g + 3.6 * k], [4 * g - 4 * k, 3 * osc(u, 2) * k, 0], all((o) => ({ p: [-0.8 * o * k, 0, 3.0 * k] }))), trunk([3 * g - 2 * k, 0, 0], [3 * g - 4 * k, 0, 0], [-1 * k, 7 * osc(u, 2) * k, 0]), face(k > 0.4 ? 'happy' : 'open', 0, 0.8 * k), arms(u, [[0, 'guard'], [0.14, 'low'], [0.36, 'high'], [0.76, 'high'], [1, 'guard']]), blades(118 * k, 118 * k, 4 * k), wings(u, { up: 16 * k, b: 22 * k, c: 6 }), lotus(u, { o: 11 * k, b: 3 * k, c: 4 }), feel(u, { amp: 9, c: 3 }), tail(u, { lift: 6 * k, b: 4, c: 2 })); } },
  // battle: a folded leaf on the ground that stands up and opens
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.16) / 0.44); const over = win(u, 0.5, 0.97, 0.18); return merge(stand([0, 0, -4.8 * c + 0.5 * over], [2 * c - 3 * over, 0, 0], all((o) => ({ p: [1.4 * o * c, 0, 0] }))), trunk([3 * c, 0, 0], [6 * c - 4 * over, 0, 0], [2 * c + 2 * over, 0, 0]), face(u < 0.2 ? 'shut' : 'open', 0, 0.5 * over), arms(u, [[0, 'pray'], [0.24, 'pray'], [0.62, 'wide'], [1, 'guard']]), blades(8 * c + 18 * over, 8 * c + 18 * over, 8 * over), wings(u, { up: -10 * c + 20 * over, back: 14 * c, b: 6 * over, c: 4 }), lotus(u, { o: -12 * c + 9 * over, b: 0 }), feel(u, { amp: 3, back: 18 * c }), tail(u, { lift: 5 * c, b: 0 })); } },
  // recalled: a deep, slow bow over both scythes
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(stand([0, 0.4 * k, -1.0 * k]), trunk([3 * k, 0, 0], [7 * k, 0, 0], [2 * k, 0, 0]), face(k > 0.4 ? 'shut' : 'open', k), arms(k, [[0, 'guard'], [1, 'pray']]), blades(6 * k), wings(u, { back: 10 * k, b: 0 }), lotus(u, { o: -8 * k, b: 0 }), feel(u, { amp: 1, back: 8 * k }), tail(u, { b: 0 })); } },
};
export default rigDef({ joints, clips });

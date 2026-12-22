// Gustling's rig: Puffinch in its awkward years, very proper about it. The model is a sculpt (sculpt/gustling.mjs) with its own skin weights;
// this file has the skeleton (its pivots) and the clips. The feet are planted by IK. The big wings rest wrapped round its sides; lifted, they
// open into flat fans of feathers, a second pair that waits inside the body (unfold); the plume on its head springs on three joints and gives away every mood; the two streamers float behind it.
// The face swaps parts: eyes, shut and happy lines; the lower half of the beak opens.
import { EYES, FAN, J } from '../sculpt/gustling.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { planted } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const TOE = 5.2; const HEEL = 3.0; const JAW = [-6, 24];   // the beak: shut, wide open (it is modelled ajar)
const SIDES = ['L', 'R'];
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** The whole bird moved by `p` and leaned by `r` over planted feet; a foot that tips onto its toes or heel is raised by as much as they swing down. */
function stance(p = [0, 0, 0], r = [0, 0, 0], feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? TOE : -HEEL) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}
/** Both feet in the air with the body: tucked up by `t`, trailing back by `b`. */
const airborne = (h, t = 0.8, b = 0) => Object.fromEntries(SIDES.map((s) => [s, { p: [0, b, h + t], r: [Math.min(1, h) * 24, 0, 0] }]));
/** One foot's step in a walk of stride `A`, lifted by `lift`: flat on the ground for `down` of the cycle. */
function step(u, s, { A = 2.6, lift = 2.0, down = 0.56, inn = 0.8 } = {}) {
  const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const x = (s === 'L' ? -1 : 1) * inn;
  if (v < down) { const q = v / down; return { p: [x, A * (2 * q - 1), 0.4 * smooth((q - 0.76) / 0.24)], r: [-6 * smooth(1 - q / 0.16) + 24 * smooth((q - 0.72) / 0.28), 0, 0] }; }
  const q = (v - down) / (1 - down); return { p: [x, A * (1 - 2 * smooth(q)), 0.4 * (1 - q) + lift * Math.sin(Math.PI * q)], r: [K(q, [[0, 24], [0.35, 42], [0.8, -4], [1, -6]]), 0, 0] };
}
/** The face: eyes 'open' (`blink` 0..1 squashes them), 'shut' or 'happy'; the beak open by `o` (0..1). */
function face(kind = 'open', blink = 0, o = 0) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null; const e = line ? HIDE : [1, 1, 1 - 0.75 * blink]; const on = (k) => ({ s: line === k ? 1 : HIDE });
  return { eyeL: { s: e }, eyeR: { s: e }, shutL: on('shut'), shutR: on('shut'), happyL: on('happy'), happyR: on('happy'), jaw: { r: [JAW[0] + (JAW[1] - JAW[0]) * o, 0, 0] } };
}
/** The wings: `up` lifts them (degrees), `back` sweeps them behind, `beat` a flap of that many degrees, `n` flaps a clip, the hand lagging; `fold` curls the hand down, `r` adds to one side. */
function wings(u, { up = 0, back = 0, beat = 0, n = 2, fold = 0, r = {} } = {}) {
  const out = {};
  for (const s of SIDES) { const k = s === 'L' ? -1 : 1; const a = up + (r[s] ?? 0) + beat * osc(u, n); const b = beat * 0.7 * osc(u, n, -0.14) - fold; out[`wing${s}`] = { r: [0, k * a, -k * back] }; out[`wing2${s}`] = { r: [0, k * b, -k * back * 0.5] }; }
  return out;
}
const legJoints = SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]);
const faceJoints = (parent) => [{ name: 'jaw', parent, at: J.jaw }, ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent, at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent, at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent, at: J.eye[s], rot: eyeRot(s), scale: HIDE }])];
const wingJoints = (parent) => SIDES.flatMap((s) => [{ name: `wing${s}`, parent, at: J.wing[s] }, { name: `wing2${s}`, parent: `wing${s}`, at: J.wing2[s] }]);

const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints, { name: 'body', parent: 'root', at: J.body }, { name: 'head', parent: 'body', at: J.head }, ...faceJoints('head'), ...wingJoints('body'),
  ...SIDES.flatMap((s) => [{ name: `fan${s}`, parent: 'body', at: J.fan[s] }, { name: `fan2${s}`, parent: `fan${s}`, at: J.fan2[s] }]),
  ...J.plume.map((at, i) => ({ name: `plume${i + 1}`, parent: i ? `plume${i}` : 'head', at })), ...['a', 'b'].flatMap((n) => J[n].map((at, i) => ({ name: `${n}${i + 1}`, parent: i ? `${n}${i}` : 'body', at }))),
];

const chest = (r = [0, 0, 0], puff = 0, sq = 0) => ({ body: { r, s: [1 + 0.04 * puff + 0.06 * sq, 1 + 0.05 * puff + 0.06 * sq, 1 - 0.07 * sq] } });
const head = (r = [0, 0, 0], p = [0, 0, 0]) => ({ head: { r, p } });
/** The plume (`tip` > 0 bends it forward, `up` < 1 lets it droop) and the streamers (`lift` raises them, `out` swings them further out). */
const trail = (u, { n = 2, g = 1, tip = 0, lift = 0, out = 0 } = {}) => {
  const q = { plume1: { r: [tip * 0.5 + 2.5 * g * osc(u, n, 0.1), 2 * g * osc(u, n, 0.3), 0] }, plume2: { r: [tip * 0.6 + 4 * g * osc(u, n, -0.04), 5 * g * osc(u, n, 0.16), 0] }, plume3: { r: [tip * 0.5, 8 * g * osc(u, n, 0.02), 0] } };
  for (const [k, c] of ['a', 'b'].entries()) for (let i = 0; i < 3; i++) q[`${c}${i + 1}`] = { r: [(i === 0 ? lift : lift * 0.3) + 2.4 * g * osc(u, n, 0.2 * k - 0.13 * i), 3.2 * g * osc(u, n, 0.35 * k - 0.15 * i), -out * (i ? 0.4 : 1) + 2.6 * g * osc(u, n / 2, 0.25 * k - 0.12 * i)] };
  return q;
};

/**
 * A folded wing lifted past 14 degrees opens: it shrinks into the shoulder while the fan inside the body grows out of it, level at 62, turned
 * and beaten the way the clip turns the folded one. Its feathers lie flat, so the band runs across all of them.
 */
function unfold(q) {
  const out = { ...q };
  for (const s of SIDES) {
    const k = s === 'L' ? 1 : -1; const [, a = 0, b = 0] = q[`wing${s}`]?.r ?? []; const [, c = 0, d = 0] = q[`wing2${s}`]?.r ?? []; const up = -k * a; const o = smooth((up - 14) / 14); const f = 1 - 0.98 * o;
    out[`wing${s}`] = { ...q[`wing${s}`], s: f }; out[`fan${s}`] = { r: [0, -k * (0.95 * up - 54) * o, b * o], s: 1 + (1 / FAN - 1) * o }; out[`fan2${s}`] = { r: [0, 0.6 * c * o, 0.8 * d * o] };
  }
  return out;
}

const clips = {
  // chest out, wings folded: a young gentleman surveying his meadow
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.15, 0], [0.2, 28], [0.42, 28], [0.47, -20], [0.74, -20], [0.8, 0]]); const tilt = K(u, [[0, 0], [0.26, 0], [0.31, 10], [0.4, 10], [0.45, 0]]); const br = osc(u, 2); const sh = win(u, 0.84, 0.94, 0.03) * osc(u, 26);
      return { ...stance([0.3 * osc(u, 1), 0, -0.3 - 0.15 * osc(u, 2, 0.25)], [0, 0.8 * osc(u, 1), 0]), ...chest([-1 + 0.8 * br, 0, look * 0.12], 0.5 * br), ...head([1 * osc(u, 2, 0.35), tilt, look * 0.88]), ...face('open', blinks(u, [[0.17, 0.2], [0.44, 0.47], [0.62, 0.65], [0.9, 0.93]])), ...wings(u, { beat: 1.2, up: 1.5 + 5 * Math.abs(sh), r: { L: 2 * sh, R: -2 * sh } }), ...trail(u) };
    },
  },

  // it strides, plume bobbing, wings a little open
  walk: {
    seconds: 0.65,
    pose: (t, u) => { const s = osc(u, 1, 0.22); const pump = osc(u, 2, 0.1); return { ...stance([0.5 * osc(u, 1, 0.02), 0, -0.5 + 0.3 * osc(u, 2, -0.05)], [3, 3.5 * s, 0], { L: step(u, 'L', { A: 2.6, lift: 2.0 }), R: step(u, 'R', { A: 2.6, lift: 2.0 }) }), ...chest([1, 2 * s, -5 * s]), ...head([-3 + 3.5 * pump, -4 * s, 5 * s], [0, -0.4 * pump, 0]), ...face('open', 0, 0.05), ...wings(u, { up: 9, beat: 4, n: 2, back: 6 }), ...trail(u, { tip: -10, g: 1.3 }) }; },
  },

  // fidget: one eye, then the other
  idle_look: {
    seconds: 2.4,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.12, 1], [0.78, 1], [0.92, 0]]); const flip = K(u, [[0, 1], [0.44, 1], [0.51, -1], [1, -1]]); return { ...stance([0.5 * k * flip, 0, -0.3 - 0.2 * k], [2 * k, 3 * k * flip, 0]), ...chest([2 * k, 2 * k * flip, 5 * k * flip]), ...head([4 * k, 17 * k * flip, 18 * k * flip], [0, -0.6 * k, 0]), ...face('open', blinks(u, [[0.24, 0.28], [0.46, 0.5], [0.7, 0.74]])), ...wings(u, { beat: 1, up: 3 * k }), ...trail(u, { tip: 5 * k }) }; },
  },

  // fidget: a bow, one wing across the breast, the other flung out behind
  idle_bow: {
    seconds: 2.4,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.08, -0.25], [0.24, 1], [0.6, 1], [0.78, 0]]); const w = Math.max(0, k); const pr = win(u, 0.8, 0.97, 0.06); return { ...stance([0, 0.5 * w, -0.3 - 0.5 * w], [5 * k, 0, 0]), ...chest([14 * k - 3 * pr, 0, -4 * w], 0.8 * pr), ...head([-1 * w - 4 * pr, 6 * w, 4 * w]), ...face(w > 0.4 || pr > 0.4 ? 'happy' : 'open', 0, 0.5 * pr), ...wings(u, { beat: 1, r: { L: 48 * w, R: 6 * w } }), wing2R: { r: [0, 0, 40 * w] }, ...trail(u, { tip: 26 * k - 12 * pr, lift: 10 * w }) }; },
  },

  // fidget: it tries its new wings: three slow, solemn beats that lift it off its heels
  idle_wings: {
    seconds: 2.6,
    pose: (t, u) => { const on = win(u, 0.06, 0.86, 0.08); const b = Math.max(0, osc(u, 3, -0.08)) * on; const d = Math.max(0, osc(u, 3, -0.34)) * on; return { ...stance([0, 0, -0.3 - 0.8 * b + 0.9 * d], [-2 * on, 0, 0], { L: { p: [0, 0, 0], r: [12 * d, 0, 0] }, R: { p: [0, 0, 0], r: [12 * d, 0, 0] } }), ...chest([-3 * on + 5 * d, 0, 0], 0.7 * b), ...head([-4 * on + 3 * d, 0, 0]), ...face(on > 0.5 ? 'shut' : 'open', 0, 0.15 * d), ...wings(u, { up: 10 * on + 62 * b, fold: 14 * b - 10 * d, back: 10 * b }), ...trail(u, { n: 3, g: 1.4, tip: -14 * d, lift: 6 * d }) }; },
  },

  // battle: wings up behind it, head drawn in
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0, 0.8 * w, -0.3 - 1.0 * w], [-6 * w, 0, 0]), ...chest([-5 * w, 0, 0], 0.7 * w), ...head([8 * w, 0, 0], [0, 0.6 * w, -0.4 * w]), ...face('open', 0.35 * w), ...wings(u, { up: 58 * w, back: 20 * w }), ...trail(u, { n: 1, g: 0.4, tip: -14 * w }) }; } },

  // battle: a hop and both wings clapped forward; they meet at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const air = K(u, [[0.04, 0], [0.28, 1], [0.55, 0.2], [0.9, 0]]); return { ...stance([0, 0.8 * pre - 2.4 * hit, -0.3 - 1.0 * pre + 1.7 * air], [-6 * pre + 9 * hit, 0, 0], { L: { p: [0, -2.0 * hit + 1.2 * air, 2.0 * air], r: [26 * air, 0, 0] }, R: { p: [0, -2.0 * hit + 1.8 * air, 1.6 * air], r: [26 * air, 0, 0] } }), ...chest([-5 * pre + 9 * hit, 0, 0], 0.7 * pre), ...head([8 * pre - 6 * hit, 0, 0], [0, 0.6 * pre - 0.8 * hit, -0.4 * pre]), ...face('open', 0.3, hit), ...wings(u, { up: 58 * pre + 40 * hit, back: 20 * pre - 52 * hit }), ...trail(u, { n: 1, g: 0.4, tip: -14 * pre + 26 * hit, lift: 12 * hit }) }; },
  },

  // battle: hit: the plume stands on end
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stance([0.5 * sh, 1.2 * k, -0.3 - 0.8 * k], [-7 * k, 2 * sh, 0]), ...chest([-5 * k, 2 * sh, 3 * sh], 0, 0.4 * k), ...head([-9 * k, 9 * sh, 8 * sh + 5 * k]), ...face(u > 0.06 ? 'shut' : 'open', 0, k), ...wings(u, { up: 38 * k, beat: 8, n: 3 }), ...trail(u, { n: 1, tip: -30 * k, g: 1.4, lift: 8 * k }) }; } },

  // battle: a smaller blow, taken on a wing
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 0.8 * k, -0.3 - 0.9 * k], [1 * k, 0, 0]), ...chest([4 * k, 0, 10 * k], 0, 0.3 * k), ...head([5 * k, 0, 6 * k], [0, 0.5 * k, -0.5 * k]), ...face(k > 0.3 ? 'shut' : 'open'), ...wings(u, { up: 30 * k, back: -34 * k }), ...trail(u, { n: 1, g: 0.5, tip: -10 * k }) }; } },

  // battle: knocked out: it sways, sits, and the plume goes down last
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.2) / 0.46); const late = smooth((u - 0.5) / 0.4); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return { ...stance([0.7 * sway, 0.6 * jolt + 0.4 * d, -0.3 - 2.6 * d], [-5 * jolt + 4 * d, 6 * sway + 4 * d, 0]), ...chest([-4 * jolt + 7 * d, 2 * d, 0], 0, 0.6 * d), ...head([-7 * jolt + 6 * d, 6 * sway + 12 * d, 6 * d], [0, -0.4 * d, -0.6 * d]), ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt + 0.25 * d), ...wings(u, { up: 20 * jolt + 39 * d, beat: 4 * (1 - d), n: 3, fold: -12 * d }), ...trail(u, { g: 1 - d, tip: -10 * jolt + 34 * late, lift: 6 * d }) }; },
  },

  // battle / evolution: up on its toes, wings wide, and a hop after all
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const h = Math.abs(Math.sin(TAU * u)) * win(u, 0, 1, 0.08); const k = win(u, 0.04, 0.96, 0.1); return { ...stance([0, 0, -0.3 - 0.6 * (k - h) + 3.0 * h], [-3 * k, 0, 0], airborne(2.8 * h, 0.4 * h)), ...chest([-4 * k, 4 * osc(u, 2) * k, 0], 0.6 * k, 0.3 * (k - h)), ...head([-5 * k, -5 * osc(u, 2) * k, 0]), ...face(k > 0.4 ? 'happy' : 'open', 0, k), ...wings(u, { up: 62 * k, beat: 20 * k, n: 4 }), ...trail(u, { n: 3, g: 1.5, tip: -12 * k, lift: 8 * h }) }; },
  },

  // sent out: wrapped in its wings, it unwraps with a flourish
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.4); const over = win(u, 0.46, 0.98, 0.16); return { ...stance([0, 0, -0.3 - 1.7 * c + 0.5 * over]), ...chest([8 * c - 4 * over, 0, 0], 0.6 * over, 0.4 * c), ...head([6 * c - 6 * over, 0, 0], [0, 0, -0.8 * c]), ...face(u < 0.34 ? 'shut' : 'open', 0, 0.7 * over), ...wings(u, { up: 56 * over, back: -16 * c }), ...trail(u, { tip: 30 * c - 14 * over }) }; } },

  // recalled: a correct little bow
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...stance([0, 0, -0.3 - 0.4 * k], [4 * k, 0, 0]), ...chest([10 * k, 0, 0]), ...head([0, 0, 0]), ...face(k > 0.4 ? 'shut' : 'open'), ...wings(u, { r: { L: 0, R: 0 }, up: 5 * k }), ...trail(u, { n: 1, g: 0.5, tip: 16 * k }) }; } },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => unfold(merge(c.pose(t, u))) }])) });

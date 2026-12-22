// Augurvane's rig: the raven that sees, and lights the way to it. The model is a sculpt (sculpt/augurvane.mjs) with its own skin weights; this
// file has the skeleton (its pivots) and the clips. The feet are planted by IK; chest, neck and head move one after another. The left wing hangs
// free; the right one is held out before it and never drops the lantern, which hangs plumb on a joint of its own and swings after everything.
// The third eye blinks, widens and shuts apart from the other two. `fly` is what a rider sees in the air.
// The face swaps parts: panes of light, shut and happy lines; the lower half of the beak opens.
import { EYES, J } from '../sculpt/augurvane.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { withFly } from './lib/fly.mjs';
import { planted } from './lib/kit.mjs';
import { euler, matR, mm, tr } from './lib/limbs.mjs';

const TOE = 6.4; const HEEL = 4.0; const JAW = [-9, 20];   // the beak: shut, wide open (it is modelled ajar)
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
/** The trunk: each a rotation; `br` a breath into the chest. */
const trunk = (body = [0, 0, 0], chest = [0, 0, 0], neck = [0, 0, 0], head = [0, 0, 0], br = 0) => ({ body: { r: body }, chest: { r: chest, s: [1 + 0.015 * br, 1 + 0.03 * br, 1] }, neck: { r: neck }, head: { r: head } });

const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints, { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'neck', parent: 'chest', at: J.neck }, { name: 'head', parent: 'neck', at: J.head }, ...faceJoints('head'), ...wingJoints('chest'),
  { name: 'eyeC', parent: 'head', at: J.eye.C, rot: eyeRot('C') }, { name: 'shutC', parent: 'head', at: J.eye.C, rot: eyeRot('C'), scale: HIDE }, { name: 'happyC', parent: 'head', at: J.eye.C, rot: eyeRot('C'), scale: HIDE },
  { name: 'crest1', parent: 'head', at: J.crest[0] }, { name: 'crest2', parent: 'crest1', at: J.crest[1] }, { name: 'lamp', parent: 'wing2R', at: J.lamp },
];

/** The third eye: `open` 1 at rest, more is wider, 0 shut. */
const third = (open = 1) => (open < 0.3 ? { eyeC: { s: HIDE }, shutC: { s: 1 }, happyC: { s: HIDE } } : { eyeC: { s: [Math.min(1.25, 0.25 + 0.75 * open), 1, Math.min(1.2, 0.6 + 0.4 * open)] }, shutC: { s: HIDE }, happyC: { s: HIDE } });
/** The left wing is wings()'s own; the right one follows `k` of it (it holds the lantern) and is raised by `lamp`, swung to the front by `fore`. */
const cloak = (u, o = {}, { k = 0.35, lamp = 0, fore = 0 } = {}) => { const q = wings(u, o); const part = (r) => r.map((v) => v * k); return { ...q, wingR: { r: part(q.wingR.r).map((v, i) => v + [-0.45 * lamp, 0.6 * lamp, -fore][i]) }, wing2R: { r: part(q.wing2R.r).map((v, i) => v + [-0.5 * lamp, 0, 0][i]) } }; };
const crest = (u, { n = 2, g = 1, tip = 0 } = {}) => ({ crest1: { r: [tip + 1.4 * g * osc(u, n, 0.1), 0, 1.2 * g * osc(u, n, 0.3)] }, crest2: { r: [tip * 1.2 + 2.6 * g * osc(u, n, -0.05), 0, 2 * g * osc(u, n, 0.15)] } });
/** The lantern hangs plumb: its joint undoes every turn above it but the one to the side, and swings by `sw` = [forward, sideways]. */
function plumb(q, sw = [0, 0]) {
  const o = [0, 0, 0]; const M = ['root', 'body', 'chest', 'wingR', 'wing2R'].map((n) => matR(q[n]?.r ?? o)).reduce(mm); const yaw = (Math.atan2(M[1][0], M[0][0]) * 180) / Math.PI;
  return { ...q, lamp: { ...q.lamp, r: euler(mm(tr(M), matR([sw[0], sw[1], yaw]))) } };
}

const clips = {
  // it stands with its light held out; two eyes look where it shines, the third where they do not
  idle: {
    seconds: 5, swing: (u) => [3 * osc(u, 2, -0.1), 4 * osc(u, 2, 0.1)],
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.12, 0], [0.19, -20], [0.42, -20], [0.5, 22], [0.76, 22], [0.86, 0]]); const tilt = K(u, [[0, 0], [0.54, 0], [0.6, 9], [0.7, 9], [0.76, 0]]);
      return { ...stance([0.4 * osc(u, 1), 0, -0.3 - 0.15 * osc(u, 2, 0.25)], [0, 0.8 * osc(u, 1), 0]), ...trunk([0.8 * br, 0, 0], [-0.8 * br, 0, look * 0.1], [1.2 * osc(u, 2, 0.3), 0, look * 0.35], [-1 * osc(u, 2, 0.3), tilt, look * 0.55], br), ...face('open', blinks(u, [[0.16, 0.19], [0.46, 0.49], [0.8, 0.83]])), ...third(1 - 1.1 * blinks(u, [[0.3, 0.34], [0.64, 0.68]]) + 0.06 * br), ...cloak(u, { beat: 1.4, up: 1 }, { lamp: 1.5 * br }), ...crest(u) };
    },
  },

  // a measured walk, the lantern going before
  walk: {
    seconds: 0.85, swing: (u) => [9 * osc(u, 2, -0.2) - 4, 7 * osc(u, 1, 0.1)],
    pose: (t, u) => { const s = osc(u, 1, 0.22); const pump = osc(u, 2, 0.1); return { ...stance([0.6 * osc(u, 1, 0.02), 0, -0.55 + 0.3 * osc(u, 2, -0.05)], [3, 2.2 * s, 0], { L: step(u, 'L', { A: 3.0, lift: 2.2 }), R: step(u, 'R', { A: 3.0, lift: 2.2 }) }), ...trunk([1, 1 * s, -3 * s], [1, 0, -3 * s], [3.5 * pump - 1, 0, 3 * s], [-2 - 3.5 * pump, -2 * s, 3 * s]), ...face('open'), ...third(1), ...cloak(u, { up: 6, beat: 3, n: 2, back: 8 }, { lamp: 6 + 2 * pump }), ...crest(u, { tip: -5, g: 1.3 }) }; },
  },

  // fidget: head over: the two eyes shut, and the third looks at you
  idle_look: {
    seconds: 3, swing: (u) => [0, 5 * osc(u, 3) * (1 - u)],
    pose: (t, u) => { const on = K(u, [[0, 0], [0.14, 1], [0.8, 1], [0.93, 0]]); const flip = K(u, [[0, 1], [0.44, 1], [0.54, -1], [1, -1]]); const see = win(u, 0.56, 0.8, 0.05); return { ...stance([0.4 * on * flip, -0.2 * on, -0.3 - 0.2 * on]), ...trunk([1 * on, 0, 0], [2 * on, 0, 3 * on * flip], [3 * on + 3 * see, 0, 8 * on * flip], [1 * on + 4 * see, 19 * on * flip, 10 * on * flip]), ...face(see > 0.4 ? 'shut' : 'open', blinks(u, [[0.24, 0.27]])), ...third(1 + 0.35 * see), ...cloak(u, { beat: 1, up: 2 * on }), ...crest(u, { tip: 4 * see }) }; },
  },

  // fidget: it lifts the lantern and looks into what is not there yet: the light flares, the third eye wide
  idle_augur: {
    seconds: 3.4, swing: (u) => [4 * osc(u, 4), 6 * osc(u, 4, 0.2) * win(u, 0.2, 0.9, 0.1)],
    pose: (t, u) => { const k = K(u, [[0.04, 0], [0.24, 1], [0.7, 1], [0.9, 0]]); const see = win(u, 0.26, 0.68, 0.05); const fl = see * (1 + 0.35 * osc(u, 11)); return { ...stance([-0.4 * k, 0, -0.3 - 0.2 * k]), ...trunk([-1 * k, 0, -3 * k], [-3 * k, 0, -5 * k], [-1 * k, 0, -6 * k], [3 * k, -5 * k, -7 * k], 1.4 * k), ...face(see > 0.4 ? 'shut' : 'open', 0.4 * k, 0), ...third(1 + 0.6 * fl), ...cloak(u, { beat: 1.2, up: 22 * k, back: 8 * k }, { k: 0, lamp: 44 * k, fore: 6 * k }), lamp: { s: 1 + 0.1 * fl }, ...crest(u, { tip: -9 * see, g: 1 + 0.6 * see, n: 4 }) }; },
  },

  // fidget: it draws its blades out one wing at a time and folds them home
  idle_fan: {
    seconds: 2.8, swing: (u) => [6 * osc(u, 3), 4 * osc(u, 3, 0.2)],
    pose: (t, u) => { const k = K(u, [[0.05, 0], [0.24, 1], [0.6, 1], [0.8, 0]]); const sh = osc(u, 14) * win(u, 0.3, 0.56, 0.06); return { ...stance([-0.5 * k, 0, -0.3 - 0.2 * k], [0, -2 * k, 0]), ...trunk([0, 0, 2 * k], [-2 * k, 0, 4 * k], [2 * k, 0, 9 * k], [3 * k, 6 * k, 12 * k], k), ...face('open', 0.3 * k), ...third(1), ...cloak(u, { up: 66 * k + 1.5 * sh, fold: -20 * k + 2 * sh }, { k: 0.05, lamp: 4 * k }), ...crest(u, { tip: -4 * k }) }; },
  },

  // battle: the lantern swings back, the free wing up
  windup: { seconds: 0.25, swing: (u) => [18 * smooth(u), 0], pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0, 1.0 * w, -0.3 - 1.4 * w], [-3 * w, 0, 0]), ...trunk([-3 * w, 0, 4 * w], [-3 * w, 0, 8 * w], [-4 * w, 0, -5 * w], [10 * w, 0, -5 * w]), ...face('open', 0.2 * w), ...third(1 + 0.3 * w), ...cloak(u, { up: 66 * w, back: 22 * w, fold: -8 * w }, { k: 0, lamp: 12 * w, fore: -26 * w }), ...crest(u, { n: 1, g: 0.4, tip: -6 * w }) }; } },

  // battle: beak and blades together, the light thrown forward; it lands at u = 0.4
  lunge: {
    seconds: 0.3, swing: (u) => [18 * (1 - smooth(u / 0.24)) - 34 * win(u, 0.1, 0.9, 0.2), 0],
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const air = K(u, [[0.04, 0], [0.26, 1], [0.5, 0.2], [0.9, 0]]); return { ...stance([0, 1.0 * pre - 2.6 * hit, -0.3 - 1.4 * pre + 1.4 * air - 0.4 * hit], [-3 * pre + 7 * hit, 0, 0], { L: { p: [0, -2.2 * hit + 0.8 * air, 2.0 * air], r: [22 * air, 0, 0] }, R: { p: [0, -2.2 * hit + 1.4 * air, 1.6 * air], r: [22 * air, 0, 0] } }), ...trunk([-3 * pre + 5 * hit, 0, 4 * pre - 5 * hit], [-3 * pre + 5 * hit, 0, 8 * pre - 9 * hit], [-4 * pre + 9 * hit, 0, -5 * pre + 7 * hit], [10 * pre - 8 * hit, 0, -5 * pre + 5 * hit]), ...face('open', 0.2, 0.8 * hit), ...third(1.3), ...cloak(u, { up: 66 * pre + 30 * hit, back: 22 * pre - 56 * hit, fold: -8 * pre }, { k: 0, lamp: 12 * pre + 16 * hit, fore: -26 * pre + 12 * hit }), ...crest(u, { n: 1, g: 0.4, tip: -6 * pre - 12 * hit }) }; },
  },

  // battle: hit: all three eyes shut, the lantern flung
  hurt: { seconds: 0.26, swing: (u) => [-20 * win(u, 0, 1.4, 0.2), 26 * shake(u, 3)], pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stance([0.4 * sh, 1.4 * k, -0.3 - 0.9 * k], [-5 * k, 0, 2 * sh]), ...trunk([-4 * k, 2 * sh, 0], [-3 * k, 0, 3 * sh], [-8 * k, 0, 5 * sh], [-4 * k, 8 * sh, 7 * sh + 6 * k]), ...face(u > 0.06 ? 'shut' : 'open', 0, k), ...third(u > 0.06 ? 0 : 1), ...cloak(u, { up: 40 * k, beat: 6, n: 2 }, { lamp: 10 * k }), ...crest(u, { n: 1, tip: 14 * k }) }; } },

  // battle: a smaller blow, taken on the blades of the free wing
  recoil: { seconds: 0.25, swing: (u) => [0, 9 * osc(u, 1)], pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 0.8 * k, -0.3 - 0.9 * k]), ...trunk([1 * k, 0, -4 * k], [3 * k, 0, -8 * k], [3 * k, 0, 0], [4 * k, 0, 0]), ...face(k > 0.4 ? 'shut' : 'open'), ...third(1 - 0.4 * k), ...cloak(u, { up: 22 * k, back: -54 * k }, { k: 0, lamp: -4 * k, fore: -14 * k }), ...crest(u, { n: 1, g: 0.5, tip: 4 * k }) }; } },

  // battle: knocked out: it sinks down and sets the lantern on the ground; the third eye is the last to close
  faint: {
    seconds: 0.9, swing: (u) => [0, 12 * osc(u, 2) * (1 - smooth(u / 0.7))],
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return { ...stance([0.6 * sway, 0.7 * jolt + 0.8 * d, -0.3 - 3.0 * d], [-4 * jolt + 4 * d, 3 * sway + 3 * d, 0]), ...trunk([-3 * jolt + 6 * d, 0, 0], [6 * d, 0, 3 * sway], [-7 * jolt + 6 * d, 0, 5 * sway + 5 * d], [-4 * jolt - 1 * d, 10 * d, 5 * sway + 5 * d]), ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt + 0.15 * d), ...third(1 - 1.1 * smooth((u - 0.62) / 0.2)), ...cloak(u, { up: 20 * jolt + 26 * d, beat: 3 * (1 - d), fold: -16 * d, back: 4 * d }, { k: 0, lamp: 7 * d }), lamp: { s: 1 - 0.06 * d }, ...crest(u, { g: 1 - d, tip: 10 * d }) }; },
  },

  // battle / evolution: as it was foretold: the lantern high, the blades spread
  celebrate: {
    seconds: 0.6, swing: (u) => [8 * osc(u, 3), 14 * osc(u, 3, 0.25)],
    pose: (t, u) => { const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr0 = Math.sin(TAU * 6 * u) * k; return { ...stance([0, 0, -0.3 - 1.2 * g + 0.5 * k]), ...trunk([3 * g - 4 * k, 0, 0.5 * tr0], [4 * g - 4 * k, 0, 0.6 * tr0], [6 * g - 7 * k, 0, 0], [5 * g - 5 * k, 0, 1.2 * tr0], 1.5 * k), ...face(k > 0.5 ? 'happy' : 'open', 0.4 * g, k), ...third(1 + 0.6 * k), ...cloak(u, { up: 84 * k - 3 * g, beat: 7 * k, n: 4, fold: -14 * k }, { k: 0, lamp: 52 * k + 3 * tr0 }), lamp: { s: 1 + 0.08 * k }, ...crest(u, { n: 3, g: 1.5, tip: -10 * k }) }; },
  },

  // sent out: a dark shape round a light; the third eye opens first
  enter: { seconds: 0.45, swing: (u) => [12 * osc(u, 1.5), 0], pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.45); const over = win(u, 0.5, 0.98, 0.18); return { ...stance([0, 0, -0.3 - 2.0 * c + 0.4 * over]), ...trunk([5 * c, 0, 0], [5 * c - 3 * over, 0, 0], [6 * c - 5 * over, 0, 0], [-1 * c - 2 * over, 0, 0]), ...face(u < 0.42 ? 'shut' : 'open', 0, 0.3 * over), ...third(u < 0.12 ? 0 : 1 + 0.4 * c), ...cloak(u, { up: 58 * over, back: -44 * c, fold: -8 * over }, { k: 0, lamp: 16 * over, fore: 10 * c }), ...crest(u, { n: 1, tip: 8 * c - 8 * over }) }; } },

  // recalled: a bow over the light
  exit: { seconds: 0.35, swing: (u) => [-4 * osc(u, 1), 0], pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...stance([0, 0.3 * k, -0.3 - 0.5 * k]), ...trunk([5 * k, 0, 0], [5 * k, 0, 0], [6 * k, 0, 0], [2 * k, 0, 0]), ...face(k > 0.4 ? 'shut' : 'open'), ...third(1), ...cloak(u, { up: 4 * k, back: -30 * k }, { k: 0, lamp: 6 * k }), ...crest(u, { n: 1, g: 0.5, tip: 4 * k }) }; } },
};

const def = rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, { swing, ...c }]) => [n, { ...c, pose: (t, u) => plumb(merge(c.pose(t, u)), swing(u)) }])) });
// free flight: both wings turn level and the hands open out, then beat; the lantern hangs from the right one all the same
const flying = withFly(def, { wingRest: [58, -26, -8], up: 32, down: 28, beats: 2, seconds: 1.3, pitch: 22, tuck: 42, tail: [] });
const air = flying.clips.fly.pose;
export default { ...flying, clips: { ...flying.clips, fly: { ...flying.clips.fly, pose: (t, u) => plumb(merge(air(t, u), { wing2L: { r: [0, -46, 0] }, wing2R: { r: [0, 10, -46] }, shinL: { r: [44, 0, 0] }, shinR: { r: [44, 0, 0] }, footL: { r: [30, 0, 0] }, footR: { r: [30, 0, 0] }, jaw: { r: [JAW[0], 0, 0] } }, crest(u, { tip: -12 })), [20 + 8 * osc(u, 2, -0.1), 6 * osc(u, 1)]) } } };

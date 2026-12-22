// Stormchick's rig: the chick that is scared of its own static. The model is a sculpt (sculpt/stormchick.mjs) with its own skin weights; this
// file has the skeleton (its pivots) and the clips. Head and body are one ball: it looks by turning all of itself, in jerks, and never quite
// stops trembling. The feet are planted by IK, the stub wings jerk up at every fright, the two tail bolts buzz, and the sparks round it blink on
// and off on beats of their own. The face swaps parts: eyes, shut and happy lines; the beak hangs open at rest and the clips close it.
import { EYES, J } from '../sculpt/stormchick.mjs';
import { HIDE, K, TAU, hash, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { planted } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const TOE = 5.4; const HEEL = 2.4; const JAW = [-22, 20];   // the beak: shut, wide open (it is modelled ajar)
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
  { name: 'root', at: [0, 0, 0] }, ...legJoints, { name: 'body', parent: 'root', at: J.body }, ...faceJoints('body'), ...wingJoints('body'),
  { name: 'tail1', parent: 'body', at: J.tail[0] }, { name: 'tail2', parent: 'tail1', at: J.tail[1] }, { name: 'tail3', parent: 'tail1', at: J.tail[2] },
  ...J.spark.map((at, i) => ({ name: `spark${i + 1}`, parent: 'body', at })),
];

/** The ball itself: turned by `r`, puffed up by `puff` (its down on end), squashed by `sq`. */
const ball = (r = [0, 0, 0], puff = 0, sq = 0) => ({ body: { r, s: [1 + 0.07 * puff + 0.09 * sq, 1 + 0.07 * puff + 0.09 * sq, 1 + 0.07 * puff - 0.12 * sq] } });
/** The static: the tail bolts buzz `g` strong, the sparks blink on `steps` beats a clip and burn `k` as big. */
function charge(u, { g = 1, n = 4, steps = 16, k = 1, lift = 0 } = {}) {
  const b = Math.floor(u * steps) % steps; const out = { tail1: { r: [0, -lift + 3 * g * osc(u, n), 3 * g * osc(u, n, 0.3)] }, tail2: { r: [0, 5 * g * osc(u, n * 2, 0.1), 0] }, tail3: { r: [0, 5 * g * osc(u, n * 2, 0.6), 0] } };
  for (let i = 0; i < 5; i++) { const h = hash(b * 3.7 + i * 11.3); const a = hash(b * 1.9 + i * 5.1) - 0.5; out[`spark${i + 1}`] = { s: Math.max(1e-3, (h < 0.3 ? 0 : 0.6 + 0.6 * h) * k), r: [0, 60 * a, 0], p: [2 * a, 0, 2 * (h - 0.5)] }; }
  return out;
}

const clips = {
  // it stands there shivering, snapping round at sounds that are not there
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.16, 0], [0.19, 24], [0.4, 24], [0.43, -20], [0.7, -20], [0.74, 0]]); const jump = win(u, 0.15, 0.22, 0.03) + win(u, 0.39, 0.46, 0.03); const tr = osc(u, 40) * (0.5 + 0.5 * osc(u, 2)); const br = osc(u, 4);
      return { ...stance([0.25 * osc(u, 1), 0, -0.3 - 0.25 * osc(u, 4, 0.25) + 0.5 * jump]), ...ball([1 * br, 0.7 * tr + 2 * osc(u, 1, 0.1), look], 0.25 * br + 0.5 * jump), ...face('open', blinks(u, [[0.3, 0.33], [0.56, 0.58], [0.6, 0.62], [0.88, 0.91]]), 0.35 + 0.35 * jump), ...wings(u, { beat: 3, n: 4, up: 16 * jump }), ...charge(u, { steps: 32, n: 8 }) };
    },
  },

  // a panicky scuttle, wings out, rocking from foot to foot
  walk: {
    seconds: 0.5,
    pose: (t, u) => { const s = osc(u, 1, 0.22); return { ...stance([0.5 * osc(u, 1, 0.02), 0, -0.5 + 0.35 * osc(u, 2, -0.05)], [6, 5 * s, 0], { L: step(u, 'L', { A: 2.6, lift: 2.2 }), R: step(u, 'R', { A: 2.6, lift: 2.2 }) }), ...ball([0, 3 * s, 5 * s], 0.15 * osc(u, 2)), ...face('open', 0, 0.55), ...wings(u, { beat: 14, n: 2, up: 16, back: 6 }), ...charge(u, { steps: 8, n: 2, lift: 6 }) }; },
  },

  // fidget: right over on one side: did that rock move?
  idle_look: {
    seconds: 2.4,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.1, 1], [0.8, 1], [0.92, 0]]); const flip = K(u, [[0, 1], [0.44, 1], [0.49, -1], [1, -1]]); const gulp = win(u, 0.6, 0.72, 0.05); return { ...stance([0.7 * k * flip, 0, -0.3 - 0.4 * k], [2 * k, 7 * k * flip, 0]), ...ball([4 * k, 6 * k * flip, 16 * k * flip], -0.2 * gulp), ...face('open', blinks(u, [[0.26, 0.3], [0.46, 0.5], [0.64, 0.69]]), 0.4 - 0.4 * gulp), ...wings(u, { beat: 2, n: 4, r: { L: 10 * k * flip, R: -10 * k * flip } }), ...charge(u, { steps: 20 }) }; },
  },

  // fidget: the charge builds until it cannot hold it: every feather on end, a crackle, a yelp, and it is over
  idle_charge: {
    seconds: 2.6,
    pose: (t, u) => { const b = K(u, [[0, 0], [0.44, 1], [0.5, 0]]); const pop = win(u, 0.5, 0.74, 0.05); const after = win(u, 0.74, 0.97, 0.06); const tr = osc(u, 26) * b; const hop = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.49) / 0.2))); return { ...stance([0.25 * tr, 0, -0.3 - 1.2 * b + 3.2 * hop - 0.5 * after], [0, 0, 0], airborne(3.0 * hop, 0.4 * hop)), ...ball([-4 * pop + 5 * after, 2.5 * tr, 0], 0.7 * b + 1.6 * pop - 0.5 * after, 0.5 * b), ...face(b > 0.35 ? 'shut' : after > 0.4 ? 'shut' : 'open', 0, pop > 0.2 ? 1 : 0.35 * (1 - b)), ...wings(u, { beat: 4 * b + 22 * pop, n: 10, up: 34 * pop - 10 * b }), ...charge(u, { steps: 26, n: 6, g: 1 + 2 * b, k: 0.8 + 0.5 * b + 1.1 * pop - 0.7 * after }) }; },
  },

  // battle: cowers back, every feather up
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0, 1.0 * w, -0.3 - 1.3 * w], [-8 * w, 0, 0]), ...ball([-5 * w, 0, 0], 0.7 * w, 0.4 * w), ...face('open', 0, 0.35 - 0.35 * w), ...wings(u, { up: 34 * w, back: 14 * w }), ...charge(u, { steps: 4, n: 1, g: 0.5, k: 1 + 0.4 * w }) }; } },

  // battle: eyes shut and headlong, a crackling cannonball; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const air = K(u, [[0.04, 0], [0.28, 1], [0.55, 0.2], [0.9, 0]]); return { ...stance([0, 1.0 * pre - 2.6 * hit, -0.3 - 1.3 * pre + 2.0 * air], [-8 * pre + 11 * hit, 0, 0], { L: { p: [0, -2.0 * hit + 1.4 * air, 2.4 * air], r: [30 * air, 0, 0] }, R: { p: [0, -2.0 * hit + 2.0 * air, 2.0 * air], r: [30 * air, 0, 0] } }), ...ball([-5 * pre + 6 * hit, 0, 0], 0.7 * pre + 0.8 * hit), ...face(hit > 0.3 ? 'shut' : 'open', 0, hit), ...wings(u, { up: 34 * pre + 8 * hit, back: 14 * pre + 30 * hit }), ...charge(u, { steps: 5, n: 1, k: 1.2 + 0.6 * hit }) }; },
  },

  // battle: hit: it goes off like a squib
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stance([0.5 * sh, 1.5 * k, -0.3 - 0.8 * k], [-10 * k, 3 * sh, 0]), ...ball([-5 * k, 5 * sh, 8 * sh], 0.4 * k, 0.6 * k), ...face(u > 0.06 ? 'shut' : 'open', 0, 0.35 + 0.65 * k), ...wings(u, { up: 46 * k, beat: 10, n: 3 }), ...charge(u, { steps: 6, n: 1, g: 2, k: 1 + 0.5 * k }) }; } },

  // battle: a smaller blow: it pulls its wings over its face
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 0.9 * k, -0.3 - 1.1 * k], [3 * k, 0, 0]), ...ball([4 * k, 0, 0], -0.2 * k, 0.6 * k), ...face(k > 0.3 ? 'shut' : 'open', 0, 0.35 - 0.35 * k), ...wings(u, { up: 12 * k, back: -56 * k }), ...charge(u, { steps: 4, n: 1, k: 1 - 0.5 * k }) }; } },

  // battle: knocked out: it goes stiff, sways, and settles in a flat puff with its battery dead
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const jolt = win(u, 0, 0.26, 0.06); const d = smooth((u - 0.26) / 0.42); const bump = win(u, 0.64, 0.9, 0.09); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return { ...stance([0.7 * sway, 0.6 * jolt, -0.3 - 3.4 * d + 0.4 * bump], [-7 * jolt - 3 * d, 8 * sway + 7 * d, 0]), ...ball([-4 * jolt, 4 * d, 6 * d], 0.6 * jolt - 0.3 * d, 0.9 * d - 0.3 * bump), ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt + 0.4 * d), ...wings(u, { up: 30 * jolt - 16 * d, beat: 6 * (1 - d), n: 4 }), ...charge(u, { steps: 14, n: 3, g: 1 - d, k: Math.max(0, 1.2 - 1.6 * d), lift: -8 * d }) }; },
  },

  // battle / evolution: it made it! two hops, wings going
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const h = Math.abs(Math.sin(TAU * u)) * win(u, 0, 1, 0.08); const k = win(u, 0.04, 0.96, 0.1); return { ...stance([0, 0, -0.3 - 0.8 * (k - h) + 3.6 * h], [-3 * k, 0, 0], airborne(3.4 * h, 0.5 * h)), ...ball([-4 * k, 5 * osc(u, 2) * k, 0], 0.5 * k + 0.4 * h, 0.4 * (k - h)), ...face(k > 0.4 ? 'happy' : 'open', 0, 0.35 + 0.65 * k), ...wings(u, { up: 30 * k, beat: 24 * k, n: 5 }), ...charge(u, { steps: 12, n: 3, g: 1.6, k: 1 + 0.7 * k }) }; },
  },

  // sent out: drops in as a tight ball, down plastered flat, and goes off
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.22) / 0.36); const over = win(u, 0.46, 0.98, 0.16); return { ...stance([0, 0, -0.3 - 2.0 * c + 0.7 * over]), ...ball([8 * c - 4 * over, 0, 0], -0.8 * c + 1.1 * over, 0.7 * c), ...face(u < 0.34 ? 'shut' : 'open', 0, 0.35 - 0.35 * c + 0.65 * over), ...wings(u, { up: 36 * over - 6 * c, back: -30 * c }), ...charge(u, { steps: 8, n: 2, k: 1.4 * (1 - c) + 0.5 * over }) }; } },

  // recalled: a quick bob, and hurry
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...stance([0, 0, -0.3 - 0.9 * k], [5 * k, 0, 0]), ...ball([5 * k, 0, 0], 0, 0.5 * k), ...face(k > 0.4 ? 'shut' : 'open', 0, 0.35 - 0.35 * k), ...wings(u, { up: 10 * k, back: -20 * k }), ...charge(u, { steps: 5, n: 1, k: 1 - 0.4 * k }) }; } },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

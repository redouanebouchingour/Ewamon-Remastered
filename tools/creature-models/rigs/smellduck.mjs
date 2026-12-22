// Smellduck's rig: the duckling with the headache, and it suspects that it is the smell. The model is a sculpt (sculpt/smellduck.mjs) with its own
// skin weights; this file has the skeleton (its pivots) and the clips. Head and body are one pear; the feet are planted by IK. Its arms rest up at
// its temples and come down only for something important; the bud on its head bobs a beat late, the leaf of a tail flops, and the drool has a joint of
// its own: it stretches, swings, is sucked back up and drips again. The face swaps parts: eyes, shut and happy lines; the lower bill opens.
import { EYES, J } from '../sculpt/smellduck.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { planted } from './lib/kit.mjs';
import { euler, matR, mm, tr } from './lib/limbs.mjs';

const TOE = 6.6; const HEEL = 1.8; const JAW = [-5, 20];   // the bill: as good as shut, wide open (it is modelled ajar)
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
  { name: 'bud1', parent: 'body', at: J.bud }, { name: 'bud2', parent: 'bud1', at: [0, 0.6, 33] }, { name: 'drool', parent: 'body', at: J.drool }, { name: 'tail1', parent: 'body', at: J.tail[0] }, { name: 'tail2', parent: 'tail1', at: J.tail[1] },
];

const pear = (r = [0, 0, 0], puff = 0, sq = 0) => ({ body: { r, s: [1 + 0.05 * puff + 0.08 * sq, 1 + 0.05 * puff + 0.08 * sq, 1 + 0.02 * puff - 0.1 * sq] } });
/** The arms from the temples: `down` lowers them (degrees; 100 hangs them at its sides), `open` turns the forearms out, `squeeze` presses the head. */
const arms = (u, { down = 0, open = 0, squeeze = 0, beat = 0, n = 2, back = 0, r = {} } = {}) => wings(u, { up: -down + 4 * squeeze, fold: open - 9 * squeeze, beat, n, back, r });
/** The bud (`tip` back) and the tail (`lift` it, `wag` it). */
const flop = (u, { n = 2, g = 1, tip = 0, lift = 0, wag = 4 } = {}) => ({ bud1: { r: [-tip * 0.6 + 1.6 * g * osc(u, n, 0.1), 2 * g * osc(u, n / 2, 0.2), 0] }, bud2: { r: [-tip + 2.6 * g * osc(u, n, -0.06), 3 * g * osc(u, n / 2, 0.08), 0] }, tail1: { r: [lift + 2 * osc(u, n, 0.2), 0, wag * osc(u, n, 0.1)] }, tail2: { r: [lift * 0.6 + 3 * osc(u, n, 0.05), 0, wag * 1.3 * osc(u, n, -0.05)] } });
/** The drool: `len` as long as it is modelled, `sw` its swing; it hangs plumb whatever the head does. */
function drip(q, len = 1, sw = [0, 0]) { const o = [0, 0, 0]; const M = mm(matR(q.root?.r ?? o), matR(q.body?.r ?? o)); const k = Math.max(1e-3, len); const w = Math.min(1.15, 0.35 + 0.65 * Math.min(1, k)) * (k < 0.05 ? k * 20 : 1); return { ...q, drool: { r: euler(mm(tr(M), matR([sw[0], sw[1], 0]))), s: [Math.max(1e-3, w), Math.max(1e-3, w), k] } }; }

const clips = {
  // it stands there holding its head. the drool gets longer
  idle: {
    seconds: 5, drool: (u) => [K(u, [[0, 0.85], [0.7, 1.3], [0.76, 0.72], [0.82, 0.9], [1, 0.85]]), [3 * osc(u, 2, 0.1), 4 * osc(u, 1)]],
    pose: (t, u) => { const look = K(u, [[0, 0], [0.2, 0], [0.32, 12], [0.5, 12], [0.62, -9], [0.82, -9], [0.94, 0]]); const br = osc(u, 2); return { ...stance([0.5 * osc(u, 1), 0, -0.2 - 0.2 * osc(u, 2, 0.25)], [0, 2.4 * osc(u, 1), 0]), ...pear([1.4 * br, 1.6 * osc(u, 1, 0.1), look], 0.5 * br), ...face('open', Math.max(0.12, blinks(u, [[0.16, 0.2], [0.44, 0.48], [0.7, 0.74], [0.9, 0.94]])), 0.12 + 0.1 * br), ...arms(u, { squeeze: 0.5 + 0.5 * osc(u, 4) }), ...flop(u) }; },
  },

  // flat-footed, slap, slap, slap
  walk: {
    seconds: 0.75, drool: (u) => [1 + 0.12 * osc(u, 2), [-10 + 9 * osc(u, 2, -0.15), 12 * osc(u, 1, 0.05)]],
    pose: (t, u) => { const s = osc(u, 1, 0.22); return { ...stance([0.9 * osc(u, 1, 0.02), 0, -0.4 + 0.45 * osc(u, 2, -0.05)], [4, 8 * s, 0], { L: step(u, 'L', { A: 2.6, lift: 1.8, inn: 0.6 }), R: step(u, 'R', { A: 2.6, lift: 1.8, inn: 0.6 }) }), ...pear([0, 3 * s, 6 * s]), ...face('open', 0.12, 0.3), ...arms(u, { squeeze: 0.4, r: { L: 3 * s, R: -3 * s } }), ...flop(u, { tip: 6, g: 1.6, wag: 9 }) }; },
  },

  // fidget: a slow, slow tilt of the head: is it me?
  idle_look: {
    seconds: 3, drool: (u) => [1, [0, 10 * osc(u, 2)]],
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.92, 0]]); const flip = K(u, [[0, 1], [0.4, 1], [0.56, -1], [1, -1]]); return { ...stance([0.8 * k * flip, 0, -0.2 - 0.2 * k], [2 * k, 8 * k * flip, 0]), ...pear([3 * k, 8 * k * flip, 12 * k * flip]), ...face('open', Math.max(0.12, blinks(u, [[0.26, 0.31], [0.44, 0.5], [0.7, 0.75]])), 0.15), ...arms(u, { squeeze: 0.5, r: { L: 4 * k * flip, R: -4 * k * flip } }), ...flop(u) }; },
  },

  // fidget: its eyes fall shut, it leans, further, further, and jerks awake
  idle_doze: {
    seconds: 3.6, drool: (u) => [K(u, [[0, 1], [0.62, 1.7], [0.67, 0.5], [0.76, 1.1], [1, 1]]), [0, 14 * osc(u * 1, 5) * win(u, 0.64, 0.95, 0.03) * (1 - u)]],
    pose: (t, u) => { const lean = K(u, [[0.05, 0], [0.62, 1], [0.66, -0.35], [0.76, 0]]); const zz = win(u, 0.14, 0.64, 0.05); const wake = win(u, 0.64, 0.9, 0.03); return { ...stance([1.2 * lean, 0, -0.2 - 0.3 * Math.max(0, lean) + 0.5 * wake], [3 * lean, 9 * lean, 0]), ...pear([6 * lean - 4 * wake, 8 * lean, 0], 0.5 * osc(u, 5) * zz, 0.15 * Math.max(0, lean)), ...face(zz > 0.6 ? 'shut' : 'open', zz > 0.6 ? 0 : 0.12 * (1 - wake), 0.1 + 0.2 * zz * (0.5 + 0.5 * osc(u, 5)) + 0.5 * wake), ...arms(u, { squeeze: 0.5 * (1 - zz) + 0.3 * wake, down: 12 * zz * Math.max(0, lean), open: 10 * zz }), ...flop(u, { tip: 10 * lean - 10 * wake }) }; },
  },

  // fidget: slurrrp: up it goes, a shiver of satisfaction, and it drips again
  idle_slurp: {
    seconds: 2.6, drool: (u) => [K(u, [[0, 1], [0.12, 1.15], [0.34, 0.02], [0.62, 0.02], [0.8, 0.45], [1, 1]]), [0, 5 * osc(u, 3)]],
    pose: (t, u) => { const suck = win(u, 0.1, 0.4, 0.07); const glad = win(u, 0.4, 0.8, 0.06); const sh = osc(u, 22) * win(u, 0.42, 0.62, 0.04); return { ...stance([0, 0.4 * suck, -0.2 - 0.3 * glad], [-3 * suck, 0, 0]), ...pear([-7 * suck + 4 * glad, 2.4 * sh, 3 * sh], 0.9 * suck - 0.2 * glad, 0.2 * glad), ...face(glad > 0.4 ? 'happy' : 'open', 0.3 * suck, 0.35 * suck), ...arms(u, { squeeze: 1.0 * suck + 0.4 * glad }), ...flop(u, { n: 4, tip: 8 * suck, g: 1 + glad, wag: 4 + 8 * glad }) }; },
  },

  // battle: the arms come down. now it means it
  windup: { seconds: 0.25, drool: (u) => [1 - 0.3 * smooth(u), [12 * smooth(u), 0]], pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0, 1.0 * w, -0.2 - 0.9 * w], [-9 * w, 0, 0]), ...pear([-5 * w, 0, 0], 1.0 * w, 0.2 * w), ...face('open', 0.12 + 0.3 * w, 0.05), ...arms(u, { down: 52 * w, open: 26 * w, back: 30 * w }), ...flop(u, { n: 1, g: 0.4, tip: 14 * w }) }; } },

  // battle: a headbutt, bud first; it lands at u = 0.4
  lunge: {
    seconds: 0.3, drool: (u) => [1 + 0.5 * win(u, 0.1, 0.8, 0.2), [-40 * win(u, 0.1, 0.9, 0.2), 0]],
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const air = K(u, [[0.04, 0], [0.28, 1], [0.55, 0.2], [0.9, 0]]); return { ...stance([0, 1.0 * pre - 2.6 * hit, -0.2 - 0.9 * pre + 1.5 * air], [-9 * pre + 14 * hit, 0, 0], { L: { p: [0, -2.2 * hit + 1.2 * air, 1.8 * air], r: [22 * air, 0, 0] }, R: { p: [0, -2.2 * hit + 1.8 * air, 1.4 * air], r: [22 * air, 0, 0] } }), ...pear([-5 * pre + 9 * hit, 0, 0], 1.0 * pre), ...face(hit > 0.3 ? 'shut' : 'open', 0, 0.7 * hit), ...arms(u, { down: 52 * pre + 40 * hit, open: 26 * pre + 20 * hit, back: 30 * pre + 34 * hit }), ...flop(u, { n: 1, g: 0.4, tip: 14 * pre - 12 * hit, lift: 8 * hit }) }; },
  },

  // battle: hit: ow, its head
  hurt: { seconds: 0.26, drool: (u) => [1.4, [24 * win(u, 0, 1.4, 0.2), 26 * shake(u, 3)]], pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stance([0.5 * sh, 1.4 * k, -0.2 - 0.6 * k], [-9 * k, 3 * sh, 0]), ...pear([-5 * k, 5 * sh, 8 * sh], 0, 0.6 * k), ...face(u > 0.06 ? 'shut' : 'open', 0, k), ...arms(u, { squeeze: 1.4 * k, beat: 4 * k, n: 3 }), ...flop(u, { n: 1, tip: 20 * k }) }; } },

  // battle: a smaller blow: it pulls its elbows in and waits for it to be over
  recoil: { seconds: 0.25, drool: (u) => [1, [6 * osc(u, 1), 0]], pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 0.7 * k, -0.2 - 0.7 * k], [4 * k, 0, 0]), ...pear([4 * k, 0, 0], -0.2 * k, 0.6 * k), ...face(k > 0.3 ? 'shut' : 'open', 0.12, 0.05), ...arms(u, { squeeze: 1.0 * k, back: -26 * k }), ...flop(u, { n: 1, g: 0.5, tip: -6 * k }) }; } },

  // battle: knocked out: at last it may lie down
  faint: {
    seconds: 0.9, drool: (u) => [K(u, [[0, 1], [0.3, 1.3], [0.7, 0.42]]), [0, 14 * osc(u, 2) * (1 - smooth(u / 0.7))]],
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.2) / 0.46); const bump = win(u, 0.6, 0.86, 0.09); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return { ...stance([0.8 * sway, 0.6 * jolt, -0.2 - 1.6 * d + 0.4 * bump], [-7 * jolt + 4 * d, 9 * sway + 7 * d, 0]), ...pear([-4 * jolt + 4 * d, 5 * d, 6 * d], -0.3 * d, 0.8 * d - 0.3 * bump), ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt + 0.3 * d), ...arms(u, { down: 92 * d, open: 22 * d, squeeze: jolt }), ...flop(u, { g: 1 - d, tip: -22 * d, wag: 4 * (1 - d) }) }; },
  },

  // battle / evolution: it won? arms in the air, two hops. it won!
  celebrate: {
    seconds: 0.6, drool: (u) => [1 + 0.3 * osc(u, 2), [0, 26 * osc(u, 2, 0.2)]],
    pose: (t, u) => { const h = Math.abs(Math.sin(TAU * u)) * win(u, 0, 1, 0.08); const k = win(u, 0.04, 0.96, 0.1); return { ...stance([0, 0, -0.2 - 0.6 * (k - h) + 2.8 * h], [-3 * k, 0, 0], airborne(2.8 * h, 0.4 * h)), ...pear([-4 * k, 7 * osc(u, 2) * k, 0], 0.4 * h, 0.4 * (k - h)), ...face(k > 0.4 ? 'happy' : 'open', 0.12, k), ...arms(u, { down: 14 * k, open: 34 * k, beat: 9 * k, n: 4 }), ...flop(u, { n: 4, g: 1.8, tip: 8 * osc(u, 2), wag: 12 }) }; },
  },

  // sent out: plop. it looks about, late
  enter: { seconds: 0.45, drool: (u) => [K(u, [[0, 0.02], [0.5, 0.05], [0.9, 1.15], [1, 1]]), [0, 0]], pose: (t, u) => { const c = 1 - smooth((u - 0.16) / 0.32); const over = win(u, 0.4, 0.98, 0.16); return { ...stance([0, 0, -0.2 - 1.2 * c + 0.4 * over]), ...pear([6 * c - 3 * over, 0, 0], 0.5 * over, 1.0 * c - 0.3 * over), ...face(u < 0.5 ? 'shut' : 'open', 0.12, 0.4 * over), ...arms(u, { squeeze: 0.8 * c, open: 14 * over, down: 8 * over }), ...flop(u, { tip: -14 * c + 12 * over }) }; } },

  // recalled: a nod, thank you, goodbye
  exit: { seconds: 0.35, drool: (u) => [1, [-6 * osc(u, 1), 0]], pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...stance([0, 0, -0.2 - 0.6 * k], [6 * k, 0, 0]), ...pear([6 * k, 0, 0], 0, 0.3 * k), ...face(k > 0.4 ? 'shut' : 'open', 0.12, 0.1), ...arms(u, { squeeze: 0.6 * k }), ...flop(u, { n: 1, g: 0.5, tip: -6 * k }) }; } },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, { drool, ...c }]) => [n, { ...c, pose: (t, u) => drip(merge(c.pose(t, u)), ...drool(u)) }])) });

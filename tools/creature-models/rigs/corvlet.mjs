// Corvlet's rig: a small thief in a big hood. The model is a sculpt (sculpt/corvlet.mjs) with its own skin weights; this file has the skeleton
// (its pivots) and the clips. The feet are planted by IK; the head is most of it, so it leads and the body follows; the stolen ring swings from
// the beak on a joint of its own and always hangs plumb; the hood's points flop a beat late, and the loose feathers drift round it. It never lets
// go of the ring: it sulks, struts and faints with it. The face swaps parts: eyes, shut and happy lines; the lower half of the beak opens.
import { EYES, J } from '../sculpt/corvlet.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { planted } from './lib/kit.mjs';
import { euler, matR, mm, tr } from './lib/limbs.mjs';

const TOE = 5.8; const HEEL = 3.8; const JAW = [-4, 20];   // the beak: shut, wide open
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
  { name: 'charm', parent: 'head', at: J.charm }, { name: 'tip1', parent: 'head', at: J.tip[0] }, { name: 'tip2', parent: 'tip1', at: J.tip[1] }, { name: 'tail1', parent: 'body', at: J.tail },
  ...J.loose.map((at, i) => ({ name: `loose${i + 1}`, parent: 'root', at })),
];

const chick = (body = [0, 0, 0], head = [0, 0, 0], { puff = 0, sq = 0, p = [0, 0, 0] } = {}) => ({ body: { r: body, s: [1 + 0.05 * puff + 0.06 * sq, 1 + 0.05 * puff + 0.06 * sq, 1 - 0.07 * sq] }, head: { r: head, p } });
/** What hangs and drifts: the hood's points (`flop` > 0 forward), the tail, and the loose feathers: `n` slow swings a clip, thrown outwards by `burst`. */
const drift = (u, { n = 1, g = 1, flop = 0, burst = 0, tail = 0 } = {}) => {
  const q = { tip1: { r: [flop + 1.6 * g * osc(u, 2 * n, 0.1), 0, 1.5 * g * osc(u, 2 * n, 0.3)] }, tip2: { r: [flop * 1.4 + 3 * g * osc(u, 2 * n, -0.05), 0, 3 * g * osc(u, 2 * n, 0.15)] }, tail1: { r: [tail + 2 * g * osc(u, 2 * n, 0.2), 0, 3 * g * osc(u, n, 0.1)] } };
  J.loose.forEach(([x, y], i) => { const a = i * 0.27; const l = Math.hypot(x, y); q[`loose${i + 1}`] = { p: [1.1 * osc(u, n, a) + (burst * 4 * x) / l, 0.6 * osc(u, n, a + 0.25) + (burst * 3 * y) / l, 0.9 * osc(u, n * 2, a) - 0.3 + burst * 2.5], r: [8 * osc(u, n, a + 0.1), 14 * osc(u, n, a + 0.05) + burst * 50 * (i % 2 ? 1 : -1), 10 * osc(u, n, a + 0.4)] }; });
  return q;
};
/** The ring hangs plumb whatever the head does: its joint undoes the turns above it (all but the turn to the side), and swings by `sw` = [forward, sideways]. */
function plumb(q, sw = [0, 0]) {
  const o = [0, 0, 0]; const M = mm(mm(matR(q.root?.r ?? o), matR(q.body?.r ?? o)), matR(q.head?.r ?? o)); const yaw = (Math.atan2(M[1][0], M[0][0]) * 180) / Math.PI;
  return { ...q, charm: { r: euler(mm(tr(M), matR([sw[0], sw[1], yaw]))) } };
}

const clips = {
  // eyes everywhere: whoever dropped that ring may come back
  idle: {
    seconds: 4, swing: (u) => [3 * osc(u, 2, -0.1), 5 * osc(u, 2, 0.1)],
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.13, 0], [0.17, 22], [0.4, 22], [0.44, -20], [0.72, -20], [0.77, 0]]); const tilt = K(u, [[0, 0], [0.24, 0], [0.28, 10], [0.37, 10], [0.41, 0], [0.55, 0], [0.59, -8], [0.7, -8], [0.75, 0]]); const br = osc(u, 2);
      return { ...stance([0.3 * osc(u, 1), 0, -0.3 - 0.15 * osc(u, 2, 0.25)], [0, 1 * osc(u, 1), 0]), ...chick([1 * br, 0, look * 0.2], [1 * osc(u, 2, 0.35), tilt, look * 0.8], { puff: 0.4 * br }), ...face('open', blinks(u, [[0.15, 0.18], [0.42, 0.45], [0.62, 0.65], [0.86, 0.89]])), ...wings(u, { beat: 1.8 }), ...drift(u) };
    },
  },

  // a quick low strut, wings out behind, the ring swinging
  walk: {
    seconds: 0.55, swing: (u) => [10 * osc(u, 2, -0.15) - 6, 10 * osc(u, 1, 0.05)],
    pose: (t, u) => { const s = osc(u, 1, 0.22); const pump = osc(u, 2, 0.1); return { ...stance([0.5 * osc(u, 1, 0.02), 0, -0.6 + 0.35 * osc(u, 2, -0.05)], [5, 4 * s, 0], { L: step(u, 'L', { A: 2.6, lift: 2.0 }), R: step(u, 'R', { A: 2.6, lift: 2.0 }) }), ...chick([2, 2 * s, -5 * s], [-5 + 3 * pump, -4 * s, 5 * s], { p: [0, -0.4 * pump, 0] }), ...face('open'), ...wings(u, { up: 12, beat: 5, n: 2, back: 14 }), ...drift(u, { flop: -6, g: 1.4 }) }; },
  },

  // fidget: right over on one side, one huge eye
  idle_look: {
    seconds: 2.4, swing: (u) => [0, 9 * osc(u, 3) * (1 - u)],
    pose: (t, u) => { const k = K(u, [[0, 0], [0.12, 1], [0.78, 1], [0.92, 0]]); const flip = K(u, [[0, 1], [0.44, 1], [0.51, -1], [1, -1]]); return { ...stance([0.6 * k * flip, -0.2 * k, -0.3 - 0.3 * k], [2 * k, 3 * k * flip, 0]), ...chick([3 * k, 2 * k * flip, 5 * k * flip], [3 * k, 19 * k * flip, 14 * k * flip]), ...face('open', blinks(u, [[0.24, 0.28], [0.46, 0.5], [0.7, 0.74]])), ...wings(u, { beat: 1.5, r: { L: 6 * k * flip, R: -6 * k * flip } }), ...drift(u, { flop: 3 * k }) }; },
  },

  // fidget: it holds the ring up to the light, gives it a shake, and is very pleased
  idle_shiny: {
    seconds: 2.8, swing: (u) => [0, 30 * osc(u, 9) * win(u, 0.3, 0.52, 0.05)],
    pose: (t, u) => { const up = win(u, 0.08, 0.62, 0.1); const sh = osc(u, 9, 0.1) * win(u, 0.28, 0.5, 0.04); const glad = win(u, 0.56, 0.95, 0.07); const hop = Math.abs(Math.sin(TAU * 2 * (u - 0.6) / 0.6)) * win(u, 0.6, 0.9, 0.03); return { ...stance([0, 0.3 * up, -0.3 - 0.3 * up - 0.4 * glad + 1.8 * hop], [-3 * up, 0, 0], airborne(1.6 * hop, 0.2 * hop)), ...chick([-4 * up + 3 * glad, 5 * osc(u, 4) * glad, 0], [-12 * up + 3 * glad, 4 * sh, 9 * sh], { puff: 0.5 * glad }), ...face(glad > 0.45 ? 'happy' : 'open', 0.0, 0), ...wings(u, { beat: 2 + 8 * glad, n: 6, up: 6 * up + 14 * glad }), ...drift(u, { flop: -8 * up }) }; },
  },

  // fidget: heard something: it shrinks into its feathers, wings round the ring, and only the eyes move
  idle_hide: {
    seconds: 2.8, swing: (u) => [4 * osc(u, 2), 0],
    pose: (t, u) => { const k = K(u, [[0, 0], [0.12, 1], [0.76, 1], [0.86, 0]]); const e = K(u, [[0, 0], [0.24, 0], [0.28, 16], [0.42, 16], [0.47, -16], [0.62, -16], [0.67, 0]]); const sh = osc(u, 24) * win(u, 0.86, 0.98, 0.03); return { ...stance([0, 0.4 * k, -0.3 - 1.9 * k], [2 * k, 0, 0]), ...chick([4 * k, 3 * sh, 0], [-3 * k, 4 * sh, e], { p: [0, 0.4 * k, -1.4 * k], sq: 0.5 * k }), ...face('open', Math.max(0.35 * k, blinks(u, [[0.44, 0.47], [0.7, 0.73]]))), ...wings(u, { beat: 1, up: 4 * k + 10 * Math.abs(sh), back: -52 * k }), ...drift(u, { flop: 7 * k }) }; },
  },

  // battle: low, wings up behind the hood
  windup: { seconds: 0.25, swing: (u) => [-8 * smooth(u), 0], pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0, 0.9 * w, -0.3 - 1.4 * w], [-4 * w, 0, 0]), ...chick([-2 * w, 0, 0], [4 * w, 0, 0], { p: [0, 0.5 * w, -0.5 * w], sq: 0.3 * w }), ...face('open', 0.3 * w), ...wings(u, { up: 58 * w, back: 24 * w }), ...drift(u, { flop: -5 * w, burst: 0.2 * w }) }; } },

  // battle: a dart under your guard, beak first; it lands at u = 0.4
  lunge: {
    seconds: 0.3, swing: (u) => [30 * win(u, 0.1, 0.9, 0.2), 0],
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const air = K(u, [[0.04, 0], [0.28, 1], [0.55, 0.2], [0.9, 0]]); return { ...stance([0, 0.9 * pre - 2.8 * hit, -0.3 - 1.4 * pre + 1.5 * air], [-4 * pre + 11 * hit, 0, 0], { L: { p: [0, -2.2 * hit + 1.2 * air, 2.0 * air], r: [26 * air, 0, 0] }, R: { p: [0, -2.2 * hit + 1.8 * air, 1.6 * air], r: [26 * air, 0, 0] } }), ...chick([-2 * pre + 6 * hit, 0, 0], [4 * pre - 9 * hit, 0, 0], { p: [0, 0.5 * pre - 1.0 * hit, -0.5 * pre] }), ...face('open', 0.2, 0.6 * hit), ...wings(u, { up: 58 * pre + 10 * hit, back: 24 * pre + 34 * hit }), ...drift(u, { flop: -5 * pre - 16 * hit, burst: 0.2 * pre }) }; },
  },

  // battle: hit: feathers fly
  hurt: { seconds: 0.26, swing: (u) => [-24 * win(u, 0, 1.4, 0.2), 20 * shake(u, 3)], pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stance([0.5 * sh, 1.3 * k, -0.3 - 0.8 * k], [-7 * k, 2 * sh, 0]), ...chick([-4 * k, 2 * sh, 3 * sh], [-8 * k, 9 * sh, 8 * sh + 5 * k], { sq: 0.4 * k }), ...face(u > 0.06 ? 'shut' : 'open', 0, k), ...wings(u, { up: 44 * k, beat: 9, n: 3 }), ...drift(u, { flop: 16 * k, burst: k }) }; } },

  // battle: a smaller blow: into the hood, wings before the ring
  recoil: { seconds: 0.25, swing: (u) => [-8 * win(u, 0, 1, 0.3), 0], pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 0.8 * k, -0.3 - 1.1 * k], [2 * k, 0, 0]), ...chick([4 * k, 0, 0], [2 * k, 0, 4 * k], { p: [0, 0.6 * k, -0.9 * k], sq: 0.4 * k }), ...face(k > 0.3 ? 'shut' : 'open'), ...wings(u, { up: 8 * k, back: -50 * k }), ...drift(u, { flop: 6 * k }) }; } },

  // battle: knocked out: it goes down round its treasure
  faint: {
    seconds: 0.9, swing: (u) => [-16 * smooth((u - 0.3) / 0.5), 12 * osc(u, 2) * (1 - smooth(u / 0.7))],
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.2) / 0.46); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return { ...stance([0.7 * sway, 0.6 * jolt + 0.5 * d, -0.3 - 3.0 * d], [-5 * jolt + 3 * d, 6 * sway + 5 * d, 0]), ...chick([-3 * jolt + 4 * d, 2 * d, 0], [-7 * jolt + 1 * d, 6 * sway + 11 * d, 7 * d], { p: [0, 0, -0.8 * d], sq: 0.6 * d }), ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt + 0.15 * d), ...wings(u, { up: 24 * jolt - 2 * d, beat: 5 * (1 - d), n: 3, back: 6 * d }), ...merge(drift(u, { g: 1 - d, flop: 14 * d, burst: 0.7 * jolt }), Object.fromEntries(J.loose.map((q, i) => [`loose${i + 1}`, { p: [0, 0, -(q[2] - 8.5) * smooth((u - 0.25) / 0.7)] }]))) }; },
  },

  // battle / evolution: mine! two hops, wings up, the ring flying round
  celebrate: {
    seconds: 0.6, swing: (u) => [16 * osc(u, 2), 26 * osc(u, 2, 0.25)],
    pose: (t, u) => { const h = Math.abs(Math.sin(TAU * u)) * win(u, 0, 1, 0.08); const k = win(u, 0.04, 0.96, 0.1); return { ...stance([0, 0, -0.3 - 0.6 * (k - h) + 3.0 * h], [-3 * k, 0, 0], airborne(2.8 * h, 0.4 * h)), ...chick([-3 * k, 4 * osc(u, 2) * k, 0], [-5 * k, -6 * osc(u, 2) * k, 0], { puff: 0.5 * k, sq: 0.3 * (k - h) }), ...face(k > 0.4 ? 'happy' : 'open', 0, 0.8 * k), ...wings(u, { up: 52 * k, beat: 22 * k, n: 4 }), ...drift(u, { n: 2, flop: 8 * osc(u, 2), burst: 0.6 * k }) }; },
  },

  // sent out: a ball of black feathers that opens on two bright eyes
  enter: { seconds: 0.45, swing: (u) => [14 * osc(u, 1.5), 0], pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.4); const over = win(u, 0.46, 0.98, 0.16); return { ...stance([0, 0, -0.3 - 2.2 * c + 0.5 * over]), ...chick([6 * c - 3 * over, 0, 0], [2 * c - 5 * over, 0, 0], { p: [0, 0, -1.2 * c], sq: 0.7 * c, puff: 0.4 * over }), ...face(u < 0.3 ? 'shut' : 'open', 0, 0), ...wings(u, { up: 48 * over, back: -46 * c }), ...drift(u, { flop: 12 * c - 8 * over, burst: -0.6 * c + 0.8 * over }) }; } },

  // recalled: a nod, and off with the loot
  exit: { seconds: 0.35, swing: (u) => [8 * osc(u, 1), 0], pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...stance([0, 0, -0.3 - 0.8 * k], [4 * k, 0, 0]), ...chick([4 * k, 0, 0], [4 * k, 0, 0]), ...face(k > 0.4 ? 'happy' : 'open'), ...wings(u, { up: 4 * k, back: -30 * k }), ...drift(u, { flop: 5 * k, burst: -0.3 * k }) }; } },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, { swing, ...c }]) => [n, { ...c, pose: (t, u) => plumb(merge(c.pose(t, u)), swing(u)) }])) });

// Ravenmourne's rig: the mourner, slow and heavy in its cloak. The model is a sculpt (sculpt/ravenmourne.mjs) with its own skin weights; this
// file has the skeleton (its pivots) and the clips. The feet are planted by IK; chest, neck and head move one after another, so the long beak
// swings like a censer. The wings hang as a cape and are two joints each: thrown open, the whole cloak opens. Every charm on the chain hangs
// plumb on a joint of its own and swings after the body. `fly` is what a rider sees in the air.
// The face swaps parts: the panes of light, shut and happy lines on the bone; the lower half of the beak opens.
import { EYES, J } from '../sculpt/ravenmourne.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { withFly } from './lib/fly.mjs';
import { planted } from './lib/kit.mjs';
import { euler, matR, mm, tr } from './lib/limbs.mjs';

const TOE = 7.0; const HEEL = 5.0; const JAW = [-10, 14];   // the beak: shut, wide open (it is modelled ajar)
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
  { name: 'plume1', parent: 'head', at: J.plume[0] }, { name: 'plume2', parent: 'plume1', at: J.plume[1] }, { name: 'tail1', parent: 'body', at: J.tail }, ...['c1', 'c2', 'c3', 'c4'].map((n) => ({ name: n, parent: 'chest', at: J[n] })),
];

const plume = (u, { n = 2, g = 1, tip = 0, tail = 0 } = {}) => ({ plume1: { r: [tip + 1.2 * g * osc(u, n, 0.1), 0, 1.5 * g * osc(u, n, 0.3)] }, plume2: { r: [tip * 1.3 + 2.4 * g * osc(u, n, -0.05), 0, 2.5 * g * osc(u, n, 0.15)] }, tail1: { r: [tail + 1.2 * g * osc(u, n, 0.2), 0, 1.2 * g * osc(u, 1, 0.1)] } });
/** The charms hang plumb: each undoes the turns of the trunk above it and swings by `sw` = [out from the breast, sideways], one after another. */
function plumb(q, sw) {
  const o = [0, 0, 0]; const M = mm(mm(matR(q.root?.r ?? o), matR(q.body?.r ?? o)), matR(q.chest?.r ?? o)); const yaw = (Math.atan2(M[1][0], M[0][0]) * 180) / Math.PI; const out = { ...q };
  for (const [i, n] of ['c1', 'c2', 'c3', 'c4'].entries()) { const [f, s] = sw(i * 0.07); out[n] = { r: euler(mm(tr(M), matR([n === 'c4' ? Math.max(0, f) : Math.min(0, f), s, yaw]))) }; }
  return out;
}

const clips = {
  // it stands as if at a graveside, the lights in the mask turning slowly from one to another
  idle: {
    seconds: 5, swing: (u) => (l) => [2 * osc(u, 2, -l), 4 * osc(u, 2, -l)],
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.12, 0], [0.24, 20], [0.44, 20], [0.58, -18], [0.78, -18], [0.92, 0]]); const tilt = K(u, [[0, 0], [0.28, 0], [0.34, 8], [0.42, 8], [0.48, 0]]);
      return { ...stance([0.4 * osc(u, 1), 0, -0.3 - 0.15 * osc(u, 2, 0.25)], [0, 1 * osc(u, 1), 0]), ...trunk([1 * br, 0, 0], [0.8 * br, 0, look * 0.1], [1.5 * osc(u, 2, 0.3), 0, look * 0.35], [1 * osc(u, 2, 0.2), tilt, look * 0.55], br), ...face('open', blinks(u, [[0.2, 0.23], [0.5, 0.53], [0.86, 0.89]])), ...wings(u, { beat: 1.3, up: 1 }), ...plume(u) };
    },
  },

  // a slow, bowed walk, the cloak swaying
  walk: {
    seconds: 0.95, swing: (u) => (l) => [6 * osc(u, 2, -l), 8 * osc(u, 1, 0.1 - l)],
    pose: (t, u) => { const s = osc(u, 1, 0.22); const pump = osc(u, 2, 0.1); return { ...stance([0.7 * osc(u, 1, 0.02), 0, -0.55 + 0.3 * osc(u, 2, -0.05)], [4, 2.6 * s, 0], { L: step(u, 'L', { A: 3.0, lift: 2.2 }), R: step(u, 'R', { A: 3.0, lift: 2.2 }) }), ...trunk([1, 1 * s, -3 * s], [2, 0, -3 * s], [3 + 4 * pump, 0, 3 * s], [-5 - 4 * pump, -2 * s, 3 * s]), ...face('open'), ...wings(u, { up: 5, beat: 2.5, n: 2, back: 8, r: { L: 2 * s, R: -2 * s } }), ...plume(u, { tip: -5, g: 1.3 }) }; },
  },

  // fidget: the mask tips over, one light on you
  idle_look: {
    seconds: 3, swing: (u) => (l) => [0, 6 * osc(u, 3, -l) * (1 - u)],
    pose: (t, u) => { const on = K(u, [[0, 0], [0.14, 1], [0.78, 1], [0.93, 0]]); const flip = K(u, [[0, 1], [0.42, 1], [0.54, -1], [1, -1]]); return { ...stance([0.5 * on * flip, -0.3 * on, -0.3 - 0.3 * on]), ...trunk([2 * on, 0, 0], [3 * on, 0, 4 * on * flip], [5 * on, 0, 9 * on * flip], [1 * on, 23 * on * flip, 11 * on * flip]), ...face('open', blinks(u, [[0.24, 0.27], [0.48, 0.52], [0.7, 0.73]])), ...wings(u, { beat: 1, up: 2 * on }), ...plume(u) }; },
  },

  // fidget: it throws the cloak wide, holds it there, and folds it round itself again
  idle_cloak: {
    seconds: 3.2, swing: (u) => (l) => [-14 * win(u, 0.2, 0.4, 0.08) + 3 * osc(u, 4, -l), 8 * osc(u, 4, -l)],
    pose: (t, u) => { const g = win(u, 0.03, 0.22, 0.08); const k = K(u, [[0.18, 0], [0.32, 1], [0.6, 1], [0.78, 0]]); const wrap = win(u, 0.74, 0.97, 0.08); const tr0 = osc(u, 18) * win(u, 0.34, 0.58, 0.06); return { ...stance([0, 0.3 * k, -0.3 - 0.8 * g + 0.4 * k - 0.6 * wrap]), ...trunk([4 * g - 3 * k + 3 * wrap, 0, 0], [6 * g - 5 * k + 4 * wrap, 0, 0], [8 * g - 6 * k + 5 * wrap, 0, 0], [2 * g + 1 * k, 0, 1 * tr0], 1.6 * k), ...face('open', 0.5 * wrap, 0.7 * k), ...wings(u, { up: 76 * k + 1.5 * tr0 - 2 * wrap, fold: -12 * k, back: -8 * g - 6 * k - 24 * wrap }), ...plume(u, { tip: -10 * k }) }; },
  },

  // fidget: three deep, slow caws; the charms jolt at each
  idle_caw: {
    seconds: 3, swing: (u) => (l) => { const c = (a) => win(u - l * 0.3, a, a + 0.16, 0.04); return [-18 * (c(0.18) + c(0.4) + c(0.62)), 5 * osc(u, 5, -l)]; },
    pose: (t, u) => { const c = win(u, 0.16, 0.3, 0.05) + win(u, 0.38, 0.52, 0.05) + win(u, 0.6, 0.76, 0.05); const on = win(u, 0.06, 0.88, 0.08); return { ...stance([0, 0.3 * on, -0.3 - 0.5 * on + 0.5 * c]), ...trunk([4 * on - 5 * c, 0, 0], [4 * on - 5 * c, 0, 0], [9 * on - 13 * c, 0, 0], [2 * on - 6 * c, 0, 0], 1.4 * c), ...face('open', 0.35 * c, c), ...wings(u, { up: 5 * on + 9 * c, back: 6 * c }), ...plume(u, { tip: -8 * c }) }; },
  },

  // battle: it gathers the dark: low, cloak lifted behind
  windup: { seconds: 0.25, swing: (u) => () => [-8 * smooth(u), 0], pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0, 1.0 * w, -0.3 - 1.5 * w], [-3 * w, 0, 0]), ...trunk([-2 * w, 0, 0], [-3 * w, 0, 0], [-4 * w, 0, 0], [9 * w, 0, 0]), ...face('open', 0.25 * w, 0.1 * w), ...wings(u, { up: 66 * w, back: 22 * w, fold: -8 * w }), ...plume(u, { n: 1, g: 0.4, tip: -5 * w }) }; } },

  // battle: the beak comes down like a scythe behind the closing cloak; it lands at u = 0.4
  lunge: {
    seconds: 0.3, swing: (u) => () => [-30 * win(u, 0.1, 0.9, 0.2), 0],
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const air = K(u, [[0.04, 0], [0.26, 1], [0.5, 0.2], [0.9, 0]]); return { ...stance([0, 1.0 * pre - 2.8 * hit, -0.3 - 1.5 * pre + 1.4 * air - 0.5 * hit], [-3 * pre + 8 * hit, 0, 0], { L: { p: [0, -2.4 * hit + 0.8 * air, 2.0 * air], r: [22 * air, 0, 0] }, R: { p: [0, -2.4 * hit + 1.4 * air, 1.6 * air], r: [22 * air, 0, 0] } }), ...trunk([-2 * pre + 6 * hit, 0, 0], [-3 * pre + 6 * hit, 0, 0], [-4 * pre + 10 * hit, 0, 0], [9 * pre - 4 * hit, 0, 0]), ...face('open', 0.2, 0.1 * pre + 0.8 * hit), ...wings(u, { up: 66 * pre + 26 * hit, back: 22 * pre - 48 * hit, fold: -8 * pre }), ...plume(u, { n: 1, g: 0.4, tip: -5 * pre - 10 * hit }) }; },
  },

  // battle: hit: the hood snaps back, the cloak flies
  hurt: { seconds: 0.26, swing: (u) => (l) => [-26 * win(u, 0, 1.4, 0.2), 20 * shake(u, 3) * (1 - l)], pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stance([0.4 * sh, 1.4 * k, -0.3 - 0.9 * k], [-5 * k, 0, 2 * sh]), ...trunk([-4 * k, 2 * sh, 0], [-3 * k, 0, 3 * sh], [-9 * k, 0, 5 * sh], [-4 * k, 8 * sh, 7 * sh + 6 * k]), ...face(u > 0.06 ? 'shut' : 'open', 0, 0.9 * k), ...wings(u, { up: 38 * k, beat: 6, n: 2 }), ...plume(u, { n: 1, tip: 12 * k }) }; } },

  // battle: a smaller blow, taken in the folds of the cloak
  recoil: { seconds: 0.25, swing: (u) => () => [0, 8 * osc(u, 1)], pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 0.8 * k, -0.3 - 0.9 * k]), ...trunk([1 * k, 0, 5 * k], [3 * k, 0, 6 * k], [4 * k, 0, 0], [3 * k, 0, 4 * k]), ...face(k > 0.4 ? 'shut' : 'open'), ...wings(u, { up: 14 * k, back: -40 * k }), ...plume(u, { n: 1, g: 0.5, tip: 4 * k }) }; } },

  // battle: knocked out: it goes down on its knees and the cloak settles round it
  faint: {
    seconds: 0.9, swing: (u) => (l) => [-10 * smooth((u - 0.2) / 0.5), 10 * osc(u, 2, -l) * (1 - smooth(u / 0.8))],
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return { ...stance([0.7 * sway, 0.7 * jolt + 0.8 * d, -0.3 - 2.6 * d], [-4 * jolt + 4 * d, 3 * sway + 3 * d, 0]), ...trunk([-3 * jolt + 6 * d, 0, 0], [7 * d, 0, 3 * sway], [-8 * jolt + 7 * d, 0, 5 * sway + 5 * d], [-4 * jolt - 1 * d, 11 * d, 5 * sway + 5 * d]), ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt + 0.1 * d), ...wings(u, { up: 20 * jolt + 20 * d, beat: 3 * (1 - d), fold: -14 * d, back: 4 * d }), ...plume(u, { g: 1 - d, tip: 9 * d }) }; },
  },

  // battle / evolution: the cloak goes up like a storm cloud
  celebrate: {
    seconds: 0.6, swing: (u) => (l) => [-10 * win(u, 0.1, 0.9, 0.2), 14 * osc(u, 3, -l)],
    pose: (t, u) => { const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr0 = Math.sin(TAU * 6 * u) * k; return { ...stance([0, 0, -0.3 - 1.2 * g + 0.5 * k]), ...trunk([3 * g - 4 * k, 0, 0.5 * tr0], [4 * g - 5 * k, 0, 0.6 * tr0], [6 * g - 9 * k, 0, 0], [5 * g - 5 * k, 0, 1.2 * tr0], 1.6 * k), ...face(k > 0.5 ? 'happy' : 'open', 0.4 * g, k), ...wings(u, { up: 84 * k - 3 * g, beat: 7 * k, n: 4, fold: -14 * k }), ...plume(u, { n: 3, g: 1.5, tip: -10 * k }) }; },
  },

  // sent out: a dark bundle, two lights open in it, then the cloak
  enter: { seconds: 0.45, swing: (u) => (l) => [-12 * win(u, 0.3, 0.9, 0.2), 8 * osc(u, 2, -l)], pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.45); const over = win(u, 0.5, 0.98, 0.18); return { ...stance([0, 0, -0.3 - 2.0 * c + 0.4 * over]), ...trunk([5 * c, 0, 0], [6 * c - 3 * over, 0, 0], [7 * c - 5 * over, 0, 0], [-2 * c - 2 * over, 0, 0]), ...face(u < 0.26 ? 'shut' : 'open', 0, 0.4 * over), ...wings(u, { up: 58 * over, back: -34 * c, fold: -8 * over }), ...plume(u, { n: 1, tip: 8 * c - 8 * over }) }; } },

  // recalled: a slow bow into the dark
  exit: { seconds: 0.35, swing: (u) => () => [-8 * win(u, 0, 1.2, 0.38), 0], pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...stance([0, 0.3 * k, -0.3 - 0.5 * k]), ...trunk([6 * k, 0, 0], [6 * k, 0, 0], [7 * k, 0, 0], [2 * k, 0, 0]), ...face(k > 0.4 ? 'shut' : 'open'), ...wings(u, { up: 3 * k, back: -26 * k }), ...plume(u, { n: 1, g: 0.5, tip: 4 * k }) }; } },
};

const def = rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, { swing, ...c }]) => [n, { ...c, pose: (t, u) => plumb(merge(c.pose(t, u)), swing(u)) }])) });
// free flight: the cloak turns level and the hands open out, then it beats, slower than a smaller bird
const flying = withFly(def, { wingRest: [58, -26, -8], up: 32, down: 30, beats: 2, seconds: 1.4, pitch: 22, tuck: 42, tail: ['tail1'] });
const air = flying.clips.fly.pose;
export default { ...flying, clips: { ...flying.clips, fly: { ...flying.clips.fly, pose: (t, u) => plumb(merge(air(t, u), { wing2L: { r: [0, -46, 0] }, wing2R: { r: [0, 46, 0] }, shinL: { r: [44, 0, 0] }, shinR: { r: [44, 0, 0] }, footL: { r: [30, 0, 0] }, footR: { r: [30, 0, 0] }, jaw: { r: [JAW[0], 0, 0] }, plume1: { r: [-8 + 3 * osc(u, 2), 0, 0] } }), (l) => [16 + 6 * osc(u, 2, -l), 6 * osc(u, 1, -l)]) } } };

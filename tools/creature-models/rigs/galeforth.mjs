// Galeforth's rig: the wind raptor, standing as if the wind were its own idea. The model is a sculpt (sculpt/galeforth.mjs) with its own skin
// weights; this file has the skeleton (its pivots) and the clips. The feet are planted by IK, chest, neck and head each move on their own; the
// wings hang half open and are two joints each, so the feathers trail every beat. Everything the wind can catch is a chain of three: the crest
// blade, both ends of the scarf, both streamers; a gust runs down them one after another. `fly` is what a rider sees in the air.
// The face swaps parts: eyes, shut and happy lines; the beak is modelled ajar and the clips close it.
import { EYES, J } from '../sculpt/galeforth.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { withFly } from './lib/fly.mjs';
import { planted } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const TOE = 6.4; const HEEL = 4.4; const JAW = [-9, 22];   // the beak: shut, wide open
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
  ...[['crest', 'head'], ['s', 'neck'], ['t', 'neck'], ['a', 'body'], ['b', 'body']].flatMap(([n, p]) => J[n].map((at, i) => ({ name: `${n}${i + 1}`, parent: i ? `${n}${i}` : p, at }))),
];

/** The wind: `g` its strength, `n` gusts a clip; `up` lifts the scarf ends and streamers, `back` presses them behind, `tip` bends the crest (+ forward), `calm` lets all of it hang. */
function wind(u, { g = 1, n = 2, up = 0, back = 0, tip = 0, calm = 0 } = {}) {
  const out = {};
  for (let i = 0; i < 3; i++) {
    out[`crest${i + 1}`] = { r: [tip * (0.4 + 0.2 * i) + 1.6 * g * osc(u, n, 0.1 - 0.1 * i), 0, 2 * g * osc(u, n, 0.35 - 0.12 * i)] };
    for (const [j, ph] of [['s', 0], ['t', 0.4]]) out[`${j}${i + 1}`] = { r: [(i ? 0.5 : 1) * (up - 26 * calm) + 4 * g * osc(u, 2 * n, ph - 0.16 * i), 5 * g * osc(u, 2 * n, ph + 0.2 - 0.16 * i), (i ? 0.4 : 1) * back + 5 * g * osc(u, n, ph + 0.1 - 0.15 * i)] };
    for (const [j, ph] of [['a', 0.15], ['b', 0.6]]) out[`${j}${i + 1}`] = { r: [(i ? 0.4 : 1) * (up * 0.5) + 2.6 * g * osc(u, n, ph - 0.14 * i), 3 * g * osc(u, n, ph + 0.3 - 0.15 * i), (i ? 0.3 : 1) * back * 0.6 + 2.6 * g * osc(u, n, ph - 0.12 * i)] };
  }
  return out;
}

/** The crest stays down on a bowed head: what the trunk pitches forward, its last two links give back. */
function lie(q) { const o = [0, 0, 0]; const bow = Math.max(0, ['root', 'body', 'chest', 'neck', 'head'].reduce((a, n) => a + (q[n]?.r ?? o)[0], 0)); return merge(q, { crest1: { r: [-0.12 * bow, 0, 0] }, crest2: { r: [-0.42 * bow, 0, 0] }, crest3: { r: [-0.42 * bow, 0, 0] } }); }

const clips = {
  // it stands into the wind and watches the horizon
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.21, 26], [0.45, 26], [0.5, -18], [0.78, -18], [0.84, 0]]); const tilt = K(u, [[0, 0], [0.3, 0], [0.34, 8], [0.42, 8], [0.46, 0]]);
      return { ...stance([0.3 * osc(u, 1), 0, -0.3 - 0.15 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1), 0]), ...trunk([0.6 * br, 0, 1 * osc(u, 1, 0.1)], [-1.2 * br, 0, 0], [1.2 * osc(u, 2, 0.35), 0, look * 0.4], [-1 * osc(u, 2, 0.35), tilt, look * 0.6], br), ...face('open', blinks(u, [[0.18, 0.21], [0.47, 0.5], [0.8, 0.83]])), ...wings(u, { beat: 1.4, up: 1.5 }), ...wind(u) };
    },
  },

  // a stride, not a waddle
  walk: {
    seconds: 0.75,
    pose: (t, u) => { const s = osc(u, 1, 0.22); const pump = osc(u, 2, 0.1); return { ...stance([0.5 * osc(u, 1, 0.02), 0, -0.55 + 0.3 * osc(u, 2, -0.05)], [4, 2 * s, 0], { L: step(u, 'L', { A: 3.2, lift: 2.4 }), R: step(u, 'R', { A: 3.2, lift: 2.4 }) }), ...trunk([2, 0, -3 * s], [1, 0, -3 * s], [4 * pump - 2, 0, 3 * s], [-2 - 4 * pump, -2 * s, 3 * s]), ...face('open'), ...wings(u, { up: 7, beat: 3, n: 2, back: 8 }), ...wind(u, { g: 1.3, back: -8, up: 8, tip: -5 }) }; },
  },

  // fidget: head over, one hard orange eye
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.1, 1], [0.8, 1], [0.92, 0]]); const flip = K(u, [[0, 1], [0.45, 1], [0.51, -1], [1, -1]]); return { ...stance([0.4 * on * flip, -0.2 * on, -0.3 - 0.2 * on]), ...trunk([2 * on, 0, 0], [2 * on, 0, 5 * on * flip], [4 * on, 0, 10 * on * flip], [2 * on, 18 * on * flip, 13 * on * flip]), ...face('open', blinks(u, [[0.24, 0.28], [0.47, 0.51], [0.7, 0.74]])), ...wings(u, { beat: 1, up: 2 * on }), ...wind(u) }; },
  },

  // fidget: it calls a gale: wings thrown open, scarf and streamers cracking, and lets it blow past
  idle_gale: {
    seconds: 2.8,
    pose: (t, u) => { const g = win(u, 0.04, 0.26, 0.09); const k = win(u, 0.22, 0.8, 0.08); const tr = osc(u, 16) * k; return { ...stance([0, 0.4 * k, -0.3 - 0.9 * g + 0.3 * k], [-1.5 * k, 0, 0]), ...trunk([5 * g - 3 * k, 0, 0], [6 * g - 6 * k, 0, 0], [7 * g - 5 * k, 0, 0], [4 * g - 2 * k, 0, 1.2 * tr], 1.6 * k), ...face(k > 0.5 ? 'shut' : 'open', 0.4 * g, 0.1 * k), ...wings(u, { up: -4 * g + 74 * k + 2.5 * tr, fold: 6 * g - 14 * k, back: 10 * g - 6 * k }), ...wind(u, { n: 4, g: 1 + 1.4 * k, up: 26 * k, back: -16 * k, tip: -16 * k }) }; },
  },

  // fidget: it straightens its scarf with the hook of its beak and preens the wing under it
  idle_preen: {
    seconds: 3,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.16, 1], [0.8, 1], [0.95, 0]]); const nib = osc(u, 11) * win(u, 0.2, 0.76, 0.05); return { ...stance([0.3 * on, 0, -0.3 - 0.3 * on]), ...trunk([2 * on, 0, 3 * on], [2 * on, 0, 6 * on], [9 * on + 1.5 * nib, 4 * on, 26 * on], [10 * on + 3 * nib, 8 * on, 26 * on]), ...face(on > 0.6 ? 'shut' : 'open', 0, 0.15 * Math.max(0, nib)), ...wings(u, { beat: 1, r: { L: 24 * on, R: 2 * on }, fold: -6 * on }), ...wind(u) }; },
  },

  // battle: crouched, wings up and swept back
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0, 1.0 * w, -0.3 - 1.5 * w], [-3 * w, 0, 0]), ...trunk([-3 * w, 0, 0], [-4 * w, 0, 0], [-6 * w, 0, 0], [12 * w, 0, 0]), ...face('open', 0.2 * w, 0.15 * w), ...wings(u, { up: 72 * w, back: 24 * w, fold: -8 * w }), ...wind(u, { n: 1, g: 0.5, up: 6 * w, tip: -6 * w }) }; } },

  // battle: off the ground and beak first behind a slam of both wings; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const air = K(u, [[0.04, 0], [0.26, 1], [0.5, 0.2], [0.9, 0]]); const f = (d) => ({ p: [0, -2.4 * hit + d, 2.6 * air], r: [24 * air, 0, 0] }); return { ...stance([0, 1.0 * pre - 2.8 * hit, -0.3 - 1.5 * pre + 1.8 * air - 0.5 * hit], [-3 * pre + 8 * hit, 0, 0], { L: f(0.8 * air), R: f(1.6 * air) }), ...trunk([-3 * pre + 6 * hit, 0, 0], [-4 * pre + 5 * hit, 0, 0], [-6 * pre + 10 * hit, 0, 0], [12 * pre - 12 * hit, 0, 0]), ...face('open', 0.2, 0.15 * pre + 0.85 * hit), ...wings(u, { up: 72 * pre + 34 * hit, back: 24 * pre - 44 * hit, fold: -8 * pre }), ...wind(u, { n: 1, g: 0.5, up: 6 * pre + 26 * hit, back: -14 * hit, tip: -6 * pre - 14 * hit }) }; },
  },

  // battle: hit: head back, wings flung, the scarf over its shoulder
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stance([0.4 * sh, 1.4 * k, -0.3 - 0.9 * k], [-5 * k, 0, 2 * sh]), ...trunk([-4 * k, 2 * sh, 0], [-4 * k, 0, 3 * sh], [-7 * k, 0, 5 * sh], [-5 * k, 8 * sh, 7 * sh + 6 * k]), ...face(u > 0.06 ? 'shut' : 'open', 0, k), ...wings(u, { up: 44 * k, beat: 7, n: 2, back: -6 * k }), ...wind(u, { n: 1, g: 1.6, up: 34 * k, tip: 14 * k }) }; } },

  // battle: a smaller blow, taken behind a wing
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 0.9 * k, -0.3 - 1.0 * k]), ...trunk([1 * k, 0, 4 * k], [3 * k, 0, 6 * k], [3 * k, 0, 0], [6 * k, 0, 4 * k]), ...face(k > 0.4 ? 'shut' : 'open'), ...wings(u, { up: 24 * k, back: -40 * k }), ...wind(u, { n: 1, g: 0.6, up: 8 * k }) }; } },

  // battle: knocked out: the wind drops, and everything that flew comes down
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const late = smooth((u - 0.4) / 0.5); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return { ...stance([0.6 * sway, 0.8 * jolt + 0.5 * d, -0.3 - 3.2 * d], [-4 * jolt + 6 * d, 2 * sway - 4 * d, 0]), ...trunk([-3 * jolt + 6 * d, 0, 0], [6 * d, 0, 3 * sway], [-7 * jolt + 4 * d, 0, 5 * sway + 6 * d], [-5 * jolt - 2 * d, 9 * d, 5 * sway + 5 * d]), ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt + 0.2 * d), ...wings(u, { up: 24 * jolt + 30 * d, beat: 4 * (1 - d), fold: -10 * d, back: 4 * d }), ...wind(u, { g: 1 - d, up: 12 * jolt, calm: late, tip: 10 * late }) }; },
  },

  // battle / evolution: up on its toes, wings high, a cry down the wind
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr = Math.sin(TAU * 6 * u) * k; return { ...stance([0, 0, -0.3 - 1.3 * g + 0.6 * k]), ...trunk([3 * g - 4 * k, 0, 0.5 * tr], [4 * g - 5 * k, 0, 0.6 * tr], [6 * g - 7 * k, 0, 0], [6 * g - 7 * k, 0, 1.2 * tr], 1.5 * k), ...face(k > 0.5 ? 'happy' : 'open', 0.5 * g, k), ...wings(u, { up: 86 * k - 4 * g, beat: 7 * k, n: 4, fold: -16 * k }), ...wind(u, { n: 3, g: 1.6, up: 18 * k, tip: -8 * k }) }; },
  },

  // sent out: wrapped in its wings against the wind it came on, it throws them open
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.45); const over = win(u, 0.5, 0.98, 0.18); return { ...stance([0, 0, -0.3 - 2.0 * c + 0.4 * over]), ...trunk([5 * c, 0, 0], [5 * c - 3 * over, 0, 0], [5 * c - 5 * over, 0, 0], [2 * c - 3 * over, 0, 0]), ...face(u < 0.28 ? 'shut' : 'open', 0, 0.6 * over), ...wings(u, { up: 62 * over + 2 * c, back: -34 * c, fold: 8 * c - 10 * over }), ...wind(u, { n: 1, g: 1.4, up: 20 * over + 26 * c, back: -10 * c, tip: -10 * c }) }; } },

  // recalled: a short bow, one wing across
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...stance([0, 0.3 * k, -0.3 - 0.6 * k]), ...trunk([6 * k, 0, 0], [6 * k, 0, 0], [6 * k, 0, 0], [3 * k, 0, 0]), ...face(k > 0.4 ? 'shut' : 'open'), ...wings(u, { r: { L: 8 * k, R: 2 * k }, back: -14 * k }), ...wind(u, { n: 1, g: 0.8 }) }; } },
};

const def = rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => lie(merge(c.pose(t, u))) }])) });
// free flight: the hanging wings turn level, the hand opened out, then beat; the scarf and the streamers blow out behind
const flying = withFly(def, { wingRest: [58, -26, -8], up: 34, down: 30, beats: 2, seconds: 1.2, pitch: 24, tuck: 46, tail: [] });
const air = flying.clips.fly.pose;
export default { ...flying, clips: { ...flying.clips, fly: { ...flying.clips.fly, pose: (t, u) => merge(air(t, u), { wing2L: { r: [0, -46, 0] }, wing2R: { r: [0, 46, 0] }, shinL: { r: [44, 0, 0] }, shinR: { r: [44, 0, 0] }, footL: { r: [30, 0, 0] }, footR: { r: [30, 0, 0] }, jaw: { r: [JAW[0], 0, 0] } }, wind(u, { n: 2, g: 1.2, up: -14, back: -20, tip: -10 })) } } };

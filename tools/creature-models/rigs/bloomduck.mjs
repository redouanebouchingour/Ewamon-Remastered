// Bloomduck's rig: the duck that knows exactly how it smells and dares you to say it. The model is a sculpt (sculpt/bloomduck.mjs) with its own
// skin weights; this file has the skeleton (its pivots) and the clips. The feet are planted by IK; it leads with the bill and the body follows.
// The hibiscus on its head flops a beat late, the stamens after it; the wings are two joints each, the tail fan two links; the four lines of stink
// stand in the air on joints of their own and climb, thicken and get blown about. The face swaps parts: eyes, shut and happy lines; the bill opens.
import { EYES, J } from '../sculpt/bloomduck.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { planted } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const TOE = 6.4; const HEEL = 1.8; const JAW = [0, 24];   // the bill: shut, wide open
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
  { name: 'bloom', parent: 'head', at: J.bloom }, { name: 'stamen', parent: 'bloom', at: J.bloom }, { name: 'tail1', parent: 'body', at: J.tail[0] }, { name: 'tail2', parent: 'tail1', at: J.tail[1] }, ...J.stink.map((at, i) => ({ name: `stink${i + 1}`, parent: 'root', at })),
];

const duck = (body = [0, 0, 0], head = [0, 0, 0], { puff = 0, sq = 0, p = [0, 0, 0] } = {}) => ({ body: { r: body, s: [1 + 0.05 * puff + 0.06 * sq, 1 + 0.04 * puff + 0.06 * sq, 1 + 0.02 * puff - 0.08 * sq] }, head: { r: head, p } });
/** The flower (`tip` back, `open` spreads or closes it), its stamens, and the tail fan (`lift`, `wag`). */
const petals = (u, { n = 2, g = 1, tip = 0, open = 0, lift = 0, wag = 3 } = {}) => ({ bloom: { r: [-tip + 1.6 * g * osc(u, n, 0.05), 1.8 * g * osc(u, n / 2, 0.2), 0], s: [1 + 0.1 * open, 1 + 0.1 * open, 1 + 0.12 * open * 0.5] }, stamen: { r: [-tip * 0.8 + 4 * g * osc(u, n, -0.08), 3 * g * osc(u, n, 0.2), 0] }, tail1: { r: [lift + 1.6 * osc(u, n, 0.2), 0, wag * osc(u, n, 0.1)] }, tail2: { r: [lift * 0.6 + 2.6 * osc(u, n, 0.05), 0, wag * 1.4 * osc(u, n, -0.05)] } });
/** The stink: `n` slow climbs a clip, `k` how thick it stands, `blow` pushes it aside (+X) and lays it over. */
const reek = (u, { n = 1, k = 1, blow = 0, rise = 0 } = {}) => Object.fromEntries(J.stink.map((_, i) => { const a = i * 0.29; return [`stink${i + 1}`, { p: [0.5 * osc(u, n, a) + blow * (4 + i), 0, 0.8 * osc(u, n, a + 0.2) + rise], r: [0, 9 * osc(u, n, a + 0.1) + blow * 34, 0], s: [Math.max(1e-3, k * (1 + 0.16 * osc(u, 2 * n, a))), 1, Math.max(1e-3, k * (1 + 0.14 * osc(u, 2 * n, a + 0.3)))] }]; }));

const clips = {
  // it stands its ground and gives everybody the eye
  idle: {
    seconds: 4,
    pose: (t, u) => { const look = K(u, [[0, 0], [0.14, 0], [0.2, 24], [0.44, 24], [0.5, -18], [0.76, -18], [0.83, 0]]); const br = osc(u, 2); return { ...stance([0.4 * osc(u, 1), 0, -0.2 - 0.18 * osc(u, 2, 0.25)], [0, 1.4 * osc(u, 1), 0]), ...duck([1 * br, 0, look * 0.15], [1 * osc(u, 2, 0.35), 4 * osc(u, 1, 0.1), look * 0.8], { puff: 0.5 * br }), ...face('open', blinks(u, [[0.17, 0.2], [0.47, 0.5], [0.66, 0.69], [0.88, 0.91]])), ...wings(u, { beat: 2 }), ...petals(u), ...reek(u) }; },
  },

  // a waddle with intent
  walk: {
    seconds: 0.65,
    pose: (t, u) => { const s = osc(u, 1, 0.22); const pump = osc(u, 2, 0.1); return { ...stance([0.9 * osc(u, 1, 0.02), 0, -0.45 + 0.4 * osc(u, 2, -0.05)], [3, 6.5 * s, 0], { L: step(u, 'L', { A: 2.6, lift: 1.8, inn: 0.6 }), R: step(u, 'R', { A: 2.6, lift: 1.8, inn: 0.6 }) }), ...duck([0, 2 * s, -5 * s], [-2 + 3 * pump, -6 * s, 5 * s], { p: [0, -0.5 * pump, 0] }), ...face('open'), ...wings(u, { up: 7, beat: 6, n: 2, back: 8 }), ...petals(u, { tip: 5, g: 1.7, wag: 9 }), ...reek(u, { blow: -0.12 }) }; },
  },

  // fidget: did you say something?
  idle_look: {
    seconds: 2.4,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.12, 1], [0.78, 1], [0.92, 0]]); const flip = K(u, [[0, 1], [0.44, 1], [0.51, -1], [1, -1]]); return { ...stance([0.6 * k * flip, -0.3 * k, -0.2 - 0.2 * k], [3 * k, 3 * k * flip, 0]), ...duck([2 * k, 2 * k * flip, 5 * k * flip], [3 * k, 16 * k * flip, 16 * k * flip], { p: [0, -0.7 * k, 0] }), ...face('open', Math.max(0.3 * k, blinks(u, [[0.26, 0.3], [0.46, 0.5], [0.7, 0.74]]))), ...wings(u, { beat: 1.5, up: 4 * k }), ...petals(u), ...reek(u) }; },
  },

  // fidget: a huff: chest out, bill in the air and turned away, and the smell gets worse
  idle_huff: {
    seconds: 2.8,
    pose: (t, u) => { const inn = win(u, 0.04, 0.24, 0.08); const k = K(u, [[0.18, 0], [0.28, 1], [0.76, 1], [0.92, 0]]); const h = win(u, 0.26, 0.4, 0.04); return { ...stance([0, 0.2 * k, -0.2 - 0.6 * inn + 0.2 * k], [-2 * k, 0, 0]), ...duck([4 * inn - 5 * k, 0, 0], [6 * inn - 8 * k, -5 * k, 30 * k], { puff: 1.5 * k, sq: 0.3 * inn }), ...face(k > 0.5 ? 'shut' : 'open', 0.3 * inn, 0.55 * h), ...wings(u, { up: 5 * k, beat: 1.5, back: -14 * k }), ...petals(u, { tip: 6 * h, open: 0.8 * h, lift: 6 * k }), ...reek(u, { n: 2, k: 1 + 0.55 * k, rise: 1.6 * k }) }; },
  },

  // fidget: all right, all right: it fans the air with one wing, eyes screwed shut, and shoos the smell off to one side
  idle_fan: {
    seconds: 2.6,
    pose: (t, u) => { const k = K(u, [[0.04, 0], [0.18, 1], [0.7, 1], [0.86, 0]]); const f = osc(u, 9) * win(u, 0.14, 0.72, 0.05); return { ...stance([-0.6 * k, 0, -0.2 - 0.2 * k], [0, -3 * k, 0]), ...duck([0, -2 * k + 0.8 * f, 4 * k], [3 * k, -9 * k, -14 * k]), ...face(k > 0.5 ? 'shut' : 'open', 0, 0), ...wings(u, { beat: 1, r: { L: 62 * k + 24 * f, R: 3 * k } }), ...petals(u, { n: 4, tip: 3 * k, g: 1 + 0.6 * k }), ...reek(u, { n: 2, blow: -0.9 * K(u, [[0.2, 0], [0.6, 1], [0.74, 1], [0.97, 0]]), k: K(u, [[0.3, 1], [0.66, 0.35], [0.78, 0.35], [1, 1]]) }) }; },
  },

  // battle: head down, wings up, a deep breath
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0, 1.0 * w, -0.2 - 1.0 * w], [-5 * w, 0, 0]), ...duck([-4 * w, 0, 0], [3 * w, 0, 0], { puff: 1.0 * w, p: [0, 0.7 * w, -0.3 * w] }), ...face('open', 0.25 * w), ...wings(u, { up: 44 * w, back: 22 * w }), ...petals(u, { n: 1, g: 0.4, tip: 6 * w, open: -0.6 * w, lift: 13 * w }), ...reek(u, { k: 1 + 0.3 * w }) }; } },

  // battle: it charges, bill wide, the flower blowing open; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const air = K(u, [[0.04, 0], [0.28, 1], [0.55, 0.2], [0.9, 0]]); return { ...stance([0, 1.0 * pre - 2.6 * hit, -0.2 - 1.0 * pre + 1.4 * air], [-5 * pre + 11 * hit, 0, 0], { L: { p: [0, -2.2 * hit + 1.2 * air, 1.8 * air], r: [22 * air, 0, 0] }, R: { p: [0, -2.2 * hit + 1.8 * air, 1.4 * air], r: [22 * air, 0, 0] } }), ...duck([-4 * pre + 6 * hit, 0, 0], [3 * pre - 12 * hit, 0, 0], { puff: 1.0 * pre, p: [0, 0.7 * pre - 1.4 * hit, -0.3 * pre] }), ...face('open', 0.2, hit), ...wings(u, { up: 44 * pre + 14 * hit, back: 22 * pre + 30 * hit }), ...petals(u, { n: 1, g: 0.4, tip: 6 * pre + 12 * hit, open: -0.6 * pre + 1.2 * hit, lift: 13 * pre + 8 * hit }), ...reek(u, { k: 1.3, rise: -1 * hit }) }; },
  },

  // battle: hit: petals over its eyes
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stance([0.5 * sh, 1.3 * k, -0.2 - 0.7 * k], [-7 * k, 2 * sh, 0]), ...duck([-4 * k, 2 * sh, 3 * sh], [-6 * k, 9 * sh, 8 * sh + 5 * k], { sq: 0.5 * k }), ...face(u > 0.06 ? 'shut' : 'open', 0, k), ...wings(u, { up: 46 * k, beat: 9, n: 3 }), ...petals(u, { n: 1, tip: 7 * k, g: 1.5, lift: 13 * k }), ...reek(u, { k: 1 - 0.4 * k, blow: 0.3 * sh }) }; } },

  // battle: a smaller blow, taken on a wing with contempt
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 0.8 * k, -0.2 - 0.8 * k], [2 * k, 0, 0]), ...duck([3 * k, 0, 6 * k], [3 * k, 0, 4 * k], { p: [0, 0.6 * k, -0.5 * k], sq: 0.3 * k }), ...face(k > 0.4 ? 'shut' : 'open'), ...wings(u, { up: 12 * k, back: -48 * k }), ...petals(u, { n: 1, g: 0.5, tip: -4 * k }), ...reek(u, { k: 1 - 0.2 * k }) }; } },

  // battle: knocked out: down it sits, the flower closes over it, the smell lingers and goes
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.2) / 0.46); const late = smooth((u - 0.45) / 0.45); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return { ...stance([0.8 * sway, 0.6 * jolt + 0.3 * d, -0.2 - 1.8 * d], [-5 * jolt + 3 * d, 7 * sway + 5 * d, 0]), ...duck([-3 * jolt + 3 * d, 3 * d, 0], [-6 * jolt + 6 * d, 6 * sway + 11 * d, 8 * d], { sq: 0.7 * d, p: [0, -0.4 * d, -0.5 * d] }), ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt + 0.15 * d), ...wings(u, { up: 24 * jolt - 7 * d, beat: 5 * (1 - d), n: 3 }), ...petals(u, { g: 1 - d, tip: 8 * jolt - 5 * late, open: -1.6 * late, lift: 3 * d, wag: 3 * (1 - d) }), ...reek(u, { k: Math.max(0, 1.1 - 1.25 * late), rise: 2 * late }) }; },
  },

  // battle / evolution: a bray of triumph
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const h = Math.abs(Math.sin(TAU * u)) * win(u, 0, 1, 0.08); const k = win(u, 0.04, 0.96, 0.1); return { ...stance([0, 0, -0.2 - 0.6 * (k - h) + 2.6 * h], [-3 * k, 0, 0], airborne(2.6 * h, 0.4 * h)), ...duck([-4 * k, 3 * osc(u, 2) * k, 0], [-6 * k, -5 * osc(u, 2) * k, 0], { puff: 0.8 * k, sq: 0.3 * (k - h) }), ...face(k > 0.4 ? 'happy' : 'open', 0, k), ...wings(u, { up: 46 * k, beat: 24 * k, n: 4 }), ...petals(u, { n: 4, g: 1.8, tip: 5 * k, open: k, wag: 10, lift: 6 * h }), ...reek(u, { n: 2, k: 1 + 0.6 * k, rise: 1.5 * k }) }; },
  },

  // sent out: shut tight as a bud; it opens, and there goes the air
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.18) / 0.4); const over = win(u, 0.44, 0.98, 0.16); return { ...stance([0, 0, -0.2 - 1.5 * c + 0.4 * over]), ...duck([6 * c - 4 * over, 0, 0], [6 * c - 7 * over, 0, 0], { sq: 0.9 * c, puff: 0.8 * over, p: [0, 0, -0.8 * c] }), ...face(u < 0.34 ? 'shut' : 'open', 0, 0.7 * over), ...wings(u, { up: 42 * over, back: -40 * c }), ...petals(u, { tip: 6 * over - 3 * c, open: -1.8 * c + 1.2 * over }), ...reek(u, { k: Math.max(0, 1 - 1.3 * c) + 0.5 * over }) }; } },

  // recalled: a curt nod
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...stance([0, 0, -0.2 - 0.6 * k], [4 * k, 0, 0]), ...duck([4 * k, 0, 0], [3 * k, 0, 0]), ...face(k > 0.4 ? 'shut' : 'open'), ...wings(u, { up: 3 * k, back: -22 * k }), ...petals(u, { n: 1, g: 0.5, tip: -3 * k }), ...reek(u, { k: 1 - 0.4 * k }) }; } },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

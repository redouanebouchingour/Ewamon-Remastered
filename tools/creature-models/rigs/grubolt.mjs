// Grubolt's rig: a grub that stands on its rolled-up tail. The model is a sculpt (sculpt/grubolt.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips. The plates each ride one joint, so a bend slides them over each other; two stubby feet are planted by IK and
// it walks like a wind-up toy, the tail wagging behind; four short arms that never quite agree. Fidgets: `idle_drill` (it spins the drill up and
// shivers along), `idle_peek` (the hood comes down over its eyes, and it looks out from under it).
// `faceRig` and `stepOf` are shared with the other insects of this batch.
import { DRILL, EYES, J, MOUTH } from '../sculpt/grubolt.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { fourPaws } from './lib/kit.mjs';
import { cross, euler, unit } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const rotOf = (axes) => euler([0, 1, 2].map((i) => axes.map((a) => a[i])));

/**
 * The face of a sculpt with `buttonEyes` (or dragonEyes) and `mouthDisc`: its joints under `parent`, and face(kind, blink, open): the eyes 'open' (squashed by
 * `blink` 0..1), 'shut' or 'happy', the mouth open by `open` (0..1).
 */
export function faceRig(E, M = null, parent = 'head') {
  const joints = SIDES.flatMap((s) => [{ name: `eye${s}`, parent, at: E[s].at, rot: rotOf(E[s].axes) }, { name: `shut${s}`, parent, at: E[s].at, rot: rotOf(E[s].axes), scale: HIDE }, { name: `happy${s}`, parent, at: E[s].at, rot: rotOf(E[s].axes), scale: HIDE }]);
  if (M) joints.push({ name: 'mouth', parent, at: M.at, rot: rotOf(M.axes), scale: HIDE });
  const face = (kind = 'open', blink = 0, open = 0) => {
    const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null; const e = line ? HIDE : [1, 1, 1 - 0.75 * blink]; const on = (k) => ({ s: line === k ? 1 : HIDE });
    return { eyeL: { s: e }, eyeR: { s: e }, shutL: on('shut'), shutR: on('shut'), happyL: on('happy'), happyR: on('happy'), ...(M ? { mouth: { s: open < 0.06 ? HIDE : [0.7 + 0.3 * open, 1, open] } } : {}) };
  };
  return { joints, face };
}
/** One foot's step at the phase `ph` of a walk of stride `A`, lifted by `lift`, on the ground for `down` of the cycle: a foot target for fourPaws. */
export function stepOf(u, ph, { A = 1.6, lift = 1.4, down = 0.56, tip = 14 } = {}) {
  const v = (((u + ph) % 1) + 1) % 1;
  if (v < down) return { p: [0, A * (2 * (v / down) - 1), 0], r: [0, 0, 0] };
  const q = (v - down) / (1 - down); return { p: [0, A * (1 - 2 * smooth(q)), lift * Math.sin(Math.PI * q)], r: [tip * Math.sin(Math.PI * q) * (q < 0.5 ? 1 : 0.4), 0, 0] };
}
/** The joints of the legs `names` off the root. */
export const legJoints = (names, at) => names.flatMap((n) => [{ name: `leg${n}`, parent: 'root', at: at(n).hip }, { name: `shin${n}`, parent: `leg${n}`, at: at(n).knee }, { name: `foot${n}`, parent: `shin${n}`, at: at(n).ankle }]);

const at = (s) => ({ hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] });
const stand = fourPaws({ L: at('L'), R: at('R') }, [0, 4, 6]);
const { joints: faceJoints, face } = faceRig(EYES, MOUTH);
const D = DRILL.dir; const drillX = unit([D[2], 0, -D[0]]); const drillRot = rotOf([drillX, cross(D, drillX), D]);

const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(SIDES, at), { name: 'spine1', parent: 'root', at: J.spine[0] }, { name: 'spine2', parent: 'spine1', at: J.spine[1] }, { name: 'spine3', parent: 'spine2', at: J.spine[2] },
  { name: 'head', parent: 'spine3', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...faceJoints,
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'spine2', at: J.arm[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.fore[s] }, { name: `low${s}`, parent: 'spine1', at: J.low[s] }, { name: `lowFore${s}`, parent: `low${s}`, at: J.lowFore[s] }]),
  { name: 'tail1', parent: 'root', at: J.tail[0] }, { name: 'tail2', parent: 'tail1', at: J.tail[1] }, { name: 'drill', parent: 'tail2', at: J.drill, rot: drillRot },
];

/** The column: `bow` forward (degrees, shared out), `lean` to its left, `turn` round, the head on top of that, breathing `br`. */
const column = ({ bow = 0, lean = 0, turn = 0, head = [0, 0, 0], br = 0 } = {}) => ({ spine1: { r: [bow * 0.3, lean * 0.3, turn * 0.3], s: [1 + 0.012 * br, 1 + 0.02 * br, 1] }, spine2: { r: [bow * 0.35, lean * 0.35, turn * 0.35], s: [1 + 0.01 * br, 1 + 0.012 * br, 1] }, spine3: { r: [bow * 0.35, lean * 0.35, turn * 0.35] }, head: { r: head } });
/** Four arms: raised by `up` (degrees), spread by `out`, the hands curled by `curl`; `beat` swings each on its own. */
function arms(u, { up = 0, out = 0, curl = 0, beat = 0, n = 2, low = 0.8 } = {}) {
  const q = {}; SIDES.forEach((s, i) => { const o = s === 'L' ? 1 : -1; [['arm', 'fore', 1, 0], ['low', 'lowFore', low, 0.3]].forEach(([a, f, k, ph]) => { const w = beat * osc(u, n, ph + 0.5 * i); q[`${a}${s}`] = { r: [-up * k + w, -o * out * k, 0] }; q[`${f}${s}`] = { r: [-curl * k + 0.8 * beat * osc(u, n, ph + 0.5 * i - 0.12), 0, 0] }; }); }); return q;
}
/** The tail: `lift` raises it, `wag` swings it, `spin` turns the drill (whole turns), `jab` points the drill back. */
const tail = (u, { lift = 0, wag = 0, n = 1, spin = 0, jab = 0 } = {}) => ({ tail1: { r: [lift * 0.5, 0, wag * osc(u, n)] }, tail2: { r: [lift * 0.5 + 1, 0, wag * 1.2 * osc(u, n, -0.14)] }, drill: { r: [-jab, 0, 360 * spin] } });

const clips = {
  // it breathes, looks about, works its fangs; the arms fiddle
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.2, 16], [0.42, 16], [0.48, -13], [0.76, -13], [0.82, 0]]); const chew = Math.max(0, osc(u, 8)) * win(u, 0.5, 0.75, 0.04);
      return { ...stand([0, 0, 0], [0, 0.6 * osc(u, 1), 0]), ...column({ bow: 0.8 * br, lean: 0.8 * osc(u, 1, 0.1), turn: look * 0.3, head: [1.2 * osc(u, 2, 0.3), look * 0.35, look * 0.55], br }), jaw: { r: [8 * chew, 0, 0] }, ...face('open', blinks(u, [[0.17, 0.2], [0.45, 0.48], [0.79, 0.82], [0.85, 0.88]])), ...arms(u, { beat: 5 }), ...tail(u, { wag: 4, lift: 1.5 * osc(u, 2, 0.4) }) };
    },
  },

  // a toddle: side to side, the tail wagging against it
  walk: {
    seconds: 0.7,
    pose: (t, u) => { const s = osc(u, 1); return { ...stand([0.5 * s, 0, 0.35 * Math.abs(s)], [3, 3.5 * s, 3 * osc(u, 1, 0.2)], { L: stepOf(u, 0.02, { A: 1.9, lift: 1.7 }), R: stepOf(u, 0.52, { A: 1.9, lift: 1.7 }) }), ...column({ bow: 3 + 1.5 * osc(u, 2, 0.1), lean: -4 * osc(u, 1, -0.08), head: [-3 + 2 * osc(u, 2, 0.3), -2 * s, 3 * s] }), ...face('open'), ...arms(u, { up: 12, curl: 10, beat: 11, n: 1 }), ...tail(u, { wag: -9, lift: 3 }) }; },
  },

  // fidget: head over on one side, then the other
  idle_look: {
    seconds: 2.4,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.12, 1], [0.8, 1], [0.94, 0]]); const f = K(u, [[0, 1], [0.44, 1], [0.52, -1], [1, -1]]); return { ...stand([0, 0, 0], [0, 1.5 * on * f, 0]), ...column({ bow: 3 * on, lean: 3 * on * f, turn: 9 * on * f, head: [-2 * on, 13 * on * f, 10 * on * f] }), ...face('open', blinks(u, [[0.24, 0.28], [0.46, 0.5], [0.7, 0.74]])), ...arms(u, { beat: 4, up: 16 * on, curl: 14 * on }), ...tail(u, { wag: 5, n: 2 }) }; },
  },

  // fidget: the drill spins up, and it shivers along with it; then a proud stretch
  idle_drill: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = win(u, 0.08, 0.7, 0.1); const tr = Math.sin(TAU * 22 * u) * on; const st = win(u, 0.72, 0.97, 0.09);
      return { ...stand([0.08 * tr, 0, 0], [2.5 * on, 0, 0.6 * tr]), ...column({ bow: 7 * on - 7 * st, turn: 10 * on, lean: 0.6 * tr, head: [2 * on - 6 * st, 0, 10 * on + 0.8 * tr] }), jaw: { r: [6 * Math.abs(tr), 0, 0] }, ...face(st > 0.5 ? 'happy' : 'open', 0.4 * on, 0.7 * st), ...arms(u, { up: 24 * on + 60 * st, out: 24 * st, curl: 26 * on, beat: 2, n: 4 }), ...tail(u, { lift: 9 * on, spin: K(u, [[0.06, 0], [0.76, 6]]), wag: 1.2 * tr }) };
    },
  },

  // fidget: it ducks under its hood, waits, and looks out
  idle_peek: {
    seconds: 3,
    pose: (t, u) => { const d = K(u, [[0, 0], [0.1, 1], [0.36, 1], [0.44, 0.45], [0.66, 0.45], [0.78, 0]]); const look = K(u, [[0.42, 0], [0.48, 14], [0.56, 14], [0.62, -12], [0.68, 0]]); return { ...stand([0, 0, -0.4 * d], [3 * d, 0, 0]), ...column({ bow: 16 * d, head: [6 * d, 0, look] }), ...face(d > 0.7 ? 'shut' : 'open', blinks(u, [[0.5, 0.54]])), ...arms(u, { up: 34 * d, curl: 40 * d, beat: 2 * (1 - d) }), ...tail(u, { lift: 10 * d, wag: 3 * (1 - d) }) }; },
  },

  // battle: it rears back, all four arms wide, the drill running
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { ...stand([0, 0.6 * w, -0.4 * w], [-2 * w, 0, 0]), ...column({ bow: -16 * w, head: [10 * w, 0, 0] }), jaw: { r: [16 * w, 0, 0] }, ...face('open', 0.2 * w), ...arms(u, { up: 30 * w, out: 26 * w, curl: 10 * w }), ...tail(u, { lift: 6 * w, spin: w }) }; } },

  // battle: a butt with the steel hood; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.2, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.6, 1], [1, 0]]); return { ...stand([0, 0.6 * pre - 1.8 * hit, -0.4 * pre + 0.5 * hit], [-2 * pre + 6 * hit, 0, 0], { L: { p: [0, -1.0 * hit, 0] }, R: { p: [0, 0.2 * hit, 0] } }), ...column({ bow: -16 * pre + 13 * hit, head: [10 * pre - 13 * hit, 0, 0] }), jaw: { r: [16 * pre + 6 * hit, 0, 0] }, ...face('open', 0.35), ...arms(u, { up: 30 * pre - 26 * hit, out: 26 * pre + 12 * hit, curl: 10 * pre }), ...tail(u, { lift: 6 * pre + 10 * hit, spin: 1 + K(u, [[0, 0], [1, 2]]) }) }; },
  },

  // battle: hit: the head snaps back, all arms out
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stand([0.3 * sh, 0.8 * k, 0], [-4 * k, 0, 2 * sh]), ...column({ bow: -12 * k, lean: 4 * sh, head: [-8 * k, 5 * sh, 5 * sh] }), jaw: { r: [14 * k, 0, 0] }, ...face(u > 0.06 ? 'shut' : 'open', 0, k), ...arms(u, { up: 24 * k, out: 38 * k, beat: 6 * k }), ...tail(u, { lift: -4 * k, wag: 6 * k, n: 2 }) }; } },

  // battle: it tucks its face under the hood
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.4, 1], [0.6, 1], [1, 0]]); return { ...stand([0, 0.6 * k, -0.2 * k], [2 * k, 0, 0]), ...column({ bow: 10 * k, turn: 7 * k, head: [2 * k, 0, 0] }), ...face(k > 0.35 ? 'shut' : 'open'), ...arms(u, { up: 26 * k, curl: 34 * k }), ...tail(u, { lift: 7 * k }) }; } },

  // battle: knocked out: it sways, and rolls up over its own belly, the drill running down
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.07); const d = smooth((u - 0.18) / 0.55); const sway = Math.sin(TAU * 1.4 * u) * (1 - d); return { ...stand([0.5 * sway, 0.6 * jolt, -0.9 * d], [-3 * jolt - 2 * d, 2 * sway + 6 * d, 0]), ...column({ bow: -10 * jolt + 9 * d, lean: 7 * sway + 17 * d, head: [-8 * jolt - 6 * d, 9 * d, 8 * d] }), jaw: { r: [10 * d, 0, 0] }, ...face(u > 0.05 ? 'shut' : 'open', 0, 0.7 * jolt + 0.35 * d), ...arms(u, { up: 20 * jolt - 14 * d, out: 24 * jolt }), ...tail(u, { lift: 4 * d, spin: K(u, [[0, 0], [0.9, 1]]) }) }; },
  },

  // battle / evolution: two hops, four arms in the air
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const h = Math.abs(Math.sin(TAU * u)); const up = win(u, 0, 1, 0.16); const f = { p: [0, 0, 1.9 * h], r: [16 * h, 0, 0] }; return { ...stand([0, 0, 1.7 * h], [-2 * h, 0, 3 * osc(u, 1)], { L: f, R: f }), ...column({ bow: -7 * up, lean: 4 * osc(u, 2), head: [2 * up, 5 * osc(u, 2), 0] }), jaw: { r: [6 * up, 0, 0] }, ...face('happy', 0, up), ...arms(u, { up: 74 * up, out: 26 * up, beat: 12 * up, n: 4, low: 0.75 }), ...tail(u, { lift: 7 * h, wag: 10, n: 2, spin: K(u, [[0, 0], [1, 2]]) }) }; },
  },

  // sent out: it lands rolled up behind its hood, and pops up
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.18) / 0.4); const over = win(u, 0.48, 0.98, 0.18); return { ...stand([0, 0, -1.0 * c], [2 * c, 0, 0]), ...column({ bow: 20 * c - 7 * over, head: [-4 * c, 0, 0] }), ...face(u < 0.3 ? 'shut' : 'open', 0, 0.7 * over), ...arms(u, { up: 30 * c + 34 * over, curl: 36 * c, out: 20 * over }), ...tail(u, { lift: 12 * c, spin: K(u, [[0.1, 0], [1, 1]]) }) }; } },

  // recalled: a wave with both left arms
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.35); const w = osc(u, 2) * k; return merge({ ...stand(), ...column({ bow: -2 * k, turn: 5 * k, lean: -4 * k, head: [0, -7 * k, 5 * k] }), ...face(k > 0.3 ? 'happy' : 'open', 0, 0.6 * k), ...arms(u, {}), ...tail(u, { wag: 6, n: 1 }) }, { armL: { r: [-46 * k, (-26 - 14 * w) * k, 0] }, lowL: { r: [-30 * k, (-20 - 12 * w) * k, 0] } }); } },
};

export default rigDef({ joints, clips });

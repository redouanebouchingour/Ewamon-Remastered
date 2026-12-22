// Hoarfrowl's rig: the watchman of the snow. The model is a sculpt (sculpt/hoarfrowl.mjs) with its own skin weights; this file has the skeleton (its pivots)
// and the clips. The feet are planted by IK. It does everything with its head, which turns on its collar nearly all the way round while the body stands like a
// post; the folded wings are two joints each and open sideways into broad fans; the brow tufts speak for it; the frost at its bill comes and goes with its
// breath. `fly` is what a rider sees in the air. The face swaps parts: golden eyes, shut and happy lines; the lower half of the bill opens.
import { EYES, J } from '../sculpt/hoarfrowl.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { withFly } from './lib/fly.mjs';
import { planted } from './lib/kit.mjs';
import { euler, matR, mm } from './lib/limbs.mjs';

const SIDES = ['L', 'R']; const TOE = 5.6; const HEEL = 4.4;
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** The whole bird moved by `p` and leaned by `r` over planted feet; a foot that tips onto toes or heel is raised by as much as they swing down. */
function stance(p = [0, 0, 0], r = [0, 0, 0], feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? TOE : -HEEL) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand([p[0], p[1], p[2] - 0.15], r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, { name: 'breath', parent: 'head', at: J.breath },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }]),
  ...SIDES.flatMap((s) => [{ name: `ear${s}`, parent: 'head', at: J.ear[s] }, { name: `ear2${s}`, parent: `ear${s}`, at: J.ear2[s] }, { name: `wing${s}`, parent: 'chest', at: J.wing[s] }, { name: `wing2${s}`, parent: `wing${s}`, at: J.wing2[s] }]), { name: 'tail', parent: 'body', at: J.tail },
];
function face(kind = 'open', blink = 0, o = 0) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null; const e = line ? HIDE : [1, 1, 1 - 0.75 * blink]; const on = (k) => ({ s: line === k ? 1 : HIDE });
  return { eyeL: { s: e }, eyeR: { s: e }, shutL: on('shut'), shutR: on('shut'), happyL: on('happy'), happyR: on('happy'), jaw: { r: [26 * o, 0, 0] } };
}
/** A wing swung sideways by `a` degrees, first turned about its own length by `tw`, so that spread it shows its broad face to front and back. */
const swing = (a, tw, fwd, k) => euler(mm(matR([-0.5 * fwd, a, k * fwd * 0.6]), matR([0, 0, k * tw])));
/** The wings: `up` lifts them sideways (degrees; about 85 is spread), `beat` a flap of that many, `n` flaps a clip, the hand lagging; `fwd` swings them forward; `hand` opens (> 0) the outer half further. */
const wings = (u, { up = 0, beat = 0, n = 2, fwd = 0, hand = 0, r = {} } = {}) => Object.assign({}, ...SIDES.map((s) => { const k = s === 'L' ? -1 : 1; return { [`wing${s}`]: { r: swing(k * (up + (r[s] ?? 0) + beat * osc(u, n)), 48 * smooth(up / 85), fwd, k) }, [`wing2${s}`]: { r: [-0.3 * fwd, k * (hand + 0.12 * up + 0.7 * beat * osc(u, n, -0.14)), 0] } }; }));
/** The tufts: `up` pricks them, < 0 lays them out flat. */
const tufts = (u, { up = 0, n = 2, g = 1 } = {}) => ({ earL: { r: [-5 * up + 1.2 * g * osc(u, n, 0.1), -7 * up + 1.5 * g * osc(u, n), 0] }, earR: { r: [-5 * up + 1.2 * g * osc(u, n, 0.2), 7 * up - 1.5 * g * osc(u, n, 0.1), 0] }, ear2L: { r: [-3 * up, -5 * up + 2.4 * g * osc(u, n, -0.12), 0] }, ear2R: { r: [-3 * up, 5 * up - 2.4 * g * osc(u, n, -0.02), 0] } });
/** The frost, `n` breaths a loop: it curls out of the bill, hangs, and is gone. */
const breath = (u, n = 2, size = 1, from = 0) => { const v = (((u * n - from) % 1) + 1) % 1; const g = K(v, [[0, 0], [0.3, 1], [0.7, 1.08], [1, 0]]); const d = smooth((v - 0.3) / 0.7); return { breath: { s: Math.max(HIDE, size * g), p: [-0.9 * d, -0.5 * d, 1.4 * d], r: [0, 5 * osc(v, 1), 0] } }; };
const none = { breath: { s: HIDE } };
const trunk = (body, chest, head, br = 0) => ({ body: { r: body }, chest: { r: chest, s: [1 + 0.018 * br, 1 + 0.025 * br, 1 + 0.008 * br] }, head: { r: head } });
const tail = (up = 0, side = 0) => ({ tail: { r: [up, 0, side] } });
function step(u, s) {
  const A = 2.6; const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const x = (s === 'L' ? -1 : 1) * 0.7; const down = 0.56;
  if (v < down) { const q = v / down; return { p: [x, A * (2 * q - 1), 0], r: [18 * smooth((q - 0.74) / 0.26), 0, 0] }; }
  const q = (v - down) / (1 - down); return { p: [x, A * (1 - 2 * smooth(q)), 1.9 * Math.sin(Math.PI * q)], r: [K(q, [[0, 18], [0.35, 30], [0.8, -4], [1, 0]]), 0, 0] };
}

const clips = {
  // it stands like a post; only the head goes from one side to the other, slowly, and the frost comes and goes
  idle: { seconds: 5, pose: (t, u) => {
    const br = osc(u, 2); const look = K(u, [[0, 0], [0.12, 0], [0.22, 32], [0.44, 32], [0.56, -28], [0.78, -28], [0.9, 0]]); const tilt = K(u, [[0, 0], [0.28, 0], [0.33, 9], [0.4, 9], [0.45, 0]]);
    return merge(stance([0.25 * osc(u, 1), 0, -0.12 * osc(u, 2, 0.25)], [0, 0.7 * osc(u, 1), 0]), trunk([0.6 * br, 0, 0], [0.8 * br, 0, look * 0.06], [0.8 * osc(u, 2, 0.2), tilt, look], br), face('open', blinks(u, [[0.17, 0.195], [0.49, 0.52], [0.84, 0.865]])), wings(u, { up: 1.5, beat: 1.2 }), tufts(u, { up: 0.8 * win(u, 0.24, 0.34, 0.03) }), breath(u, 2), tail(1.5 * osc(u, 2, 0.1)));
  } },
  walk: { seconds: 0.8, pose: (t, u) => {
    const s = osc(u, 1, 0.22);
    return merge(stance([0.8 * osc(u, 1, 0.02), 0, -0.45 + 0.3 * osc(u, 2, -0.05)], [3, 4 * s, 0], { L: step(u, 'L'), R: step(u, 'R') }), trunk([1, 1.5 * s, -3 * s], [1.5, 0, -2 * s], [-3 - 2 * osc(u, 2, 0.1), -4 * s, 4 * s]), face('open'), wings(u, { up: 7, beat: 3, r: { L: 3 * s, R: -3 * s } }), tufts(u, { up: -0.4, g: 1.6 }), breath(u, 1, 0.8), tail(3, 6 * s));
  } },
  // the head tips over on its collar until the eyes stand one above the other
  idle_look: { seconds: 2.8, pose: (t, u) => {
    const k = K(u, [[0, 0], [0.14, 1], [0.44, 1], [0.58, -1], [0.84, -1], [1, 0]]);
    return merge(stance([-0.4 * k, 0, -0.2 * Math.abs(k)]), trunk([1, 0, 2 * k], [2 * Math.abs(k), 3 * k, 3 * k], [1, 30 * k, 12 * k]), face('open', blinks(u, [[0.25, 0.29], [0.49, 0.54]])), wings(u, { up: 2, beat: 1 }), tufts(u, { up: 1.0 * Math.abs(k) }), breath(u, 1, 0.8, 0.1), tail(0, 3 * k));
  } },
  // fidget: the head goes round to one side, all the way round to the other, and back with a blink; the body never moves
  idle_swivel: { seconds: 3.2, pose: (t, u) => {
    const turn = K(u, [[0, 0], [0.1, 0], [0.28, 84], [0.46, 84], [0.7, -84], [0.84, -84], [0.97, 0]]);
    return merge(stance([0, 0, -0.1]), trunk([0, 0, 0], [0, 0, turn * 0.05], [0, 0, turn]), face('open', blinks(u, [[0.36, 0.4], [0.56, 0.61], [0.9, 0.94]])), wings(u, { up: 1.5, beat: 1 }), tufts(u, { up: 0.5, g: 0.7 }), breath(u, 2, 0.85), tail(0));
  } },
  // fidget: a deep breath, and a long, long sigh of frost, the eyes half shut
  idle_sigh: { seconds: 3, pose: (t, u) => {
    const inh = K(u, [[0, 0], [0.32, 1], [0.42, 1], [0.7, 0]]); const out = win(u, 0.4, 0.92, 0.1); const g = K(u, [[0.4, 0], [0.6, 1.5], [0.8, 1.6], [0.98, 0]]);
    return merge(stance([0, 0, 0.1 * inh - 0.5 * out]), trunk([-1 * inh + 1.5 * out, 0, 0], [-3 * inh + 4 * out, 0, 0], [-4 * inh + 3 * out, 0, 4 * out], 2.4 * inh), face('open', 0.62 * out + 0.3 * inh, 0.35 * out), wings(u, { up: 7 * inh - 1 * out }), tufts(u, { up: 0.6 * inh - 1.1 * out }), { breath: { s: Math.max(HIDE, g), p: [-1.2 * smooth((u - 0.6) / 0.4), -0.8 * out, -0.4 * out + 2 * smooth((u - 0.7) / 0.3)] } }, tail(2 * inh - 3 * out));
  } },
  // battle: it leans back, the wings half open like a drawn cloak, the eyes narrow
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(stance([0, 1.0 * w, -1.1 * w], [-4 * w, 0, 0]), trunk([-2 * w, 0, 0], [-3 * w, 0, 0], [8 * w, 0, 0]), face('open', 0.35 * w), wings(u, { up: 58 * w, hand: 8 * w }), tufts(u, { up: -1.1 * w, g: 0.3 }), none, tail(-5 * w)); } },
  // battle: the talons leave the ground, the wings clap shut before it and the bill comes down; it lands at u = 0.4
  lunge: { seconds: 0.3, pose: (t, u) => {
    const pre = K(u, [[0, 1], [0.24, 0]]); const h = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const air = K(u, [[0.04, 0], [0.26, 1], [0.5, 0.2], [0.9, 0]]);
    return merge(stance([0, 1.0 * pre - 2.8 * h, -1.1 * pre + 1.6 * air - 0.4 * h], [-4 * pre + 8 * h, 0, 0], { L: { p: [0, -2.4 * h - 0.6 * air, 2.4 * air], r: [-18 * air, 0, 0] }, R: { p: [0, -2.4 * h - 0.2 * air, 1.9 * air], r: [-18 * air, 0, 0] } }), trunk([-2 * pre + 5 * h, 0, 0], [-3 * pre + 6 * h, 0, 0], [8 * pre + 2 * h, 0, 0]), face('open', 0.25, 0.9 * h), wings(u, { up: 58 * pre + 34 * h, fwd: 34 * h, hand: 8 * pre }), tufts(u, { up: -1.2, g: 0.3 }), none, tail(-5 * pre + 10 * h));
  } },
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge(stance([0.4 * q, 1.3 * k, -0.8 * k], [-4 * k, 0, 2 * q]), trunk([-3 * k, 2 * q, 0], [-4 * k, 0, 3 * q], [-7 * k, 9 * q, 8 * q + 8 * k]), face(u > 0.06 ? 'shut' : 'open', 0, 0.9 * k), wings(u, { up: 40 * k, beat: 7, n: 2 }), tufts(u, { up: -1.5 * k, n: 3 }), none, tail(6 * k)); } },
  // battle: a lighter blow, taken on a raised wing
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(stance([0, 0.8 * k, -0.7 * k]), trunk([1 * k, 0, 5 * k], [2 * k, 0, 6 * k], [3 * k, 0, 5 * k]), face(k > 0.4 ? 'shut' : 'open'), wings(u, { up: 12 * k, fwd: 22 * k, r: { R: 14 * k } }), tufts(u, { up: -1.2 * k }), none, tail(2 * k)); } },
  // battle: it sways, folds at the knees and sinks into its own feathers, the head on its breast
  faint: { seconds: 0.9, pose: (t, u) => {
    const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const w = Math.sin(TAU * 1.5 * u) * (1 - d);
    return merge(stance([0.8 * w, 0.7 * j + 0.5 * d, -2.0 * d], [-4 * j + 4 * d, 4 * w + 3 * d, 0]), trunk([-2 * j + 4 * d, 0, 0], [5 * d, 0, 3 * w], [-6 * j + 7 * d, 14 * d + 5 * w, 6 * w + 8 * d]), face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * j + 0.1 * d), wings(u, { up: 24 * j + 26 * d, beat: 4 * (1 - d), hand: -6 * d }), tufts(u, { up: -1.7 * d - 0.6 * j, g: 1 - d }), none, tail(8 * d));
  } },
  // battle / evolution: both wings thrown open, the head up, one long cry
  celebrate: { seconds: 0.6, pose: (t, u) => {
    const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.14, 0], [0.34, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 5 * u) * k;
    return merge(stance([0, 0, -1.2 * g + 0.4 * k]), trunk([3 * g - 3 * k, 0, 0], [3 * g - 4 * k, 0, 0.6 * q], [5 * g - 5 * k, 0, 1.5 * q], 1.6 * k), face(k > 0.5 ? 'happy' : 'open', 0.3 * g, 1.0 * k), wings(u, { up: 88 * k, beat: 8 * k, n: 4, hand: 6 * k }), tufts(u, { up: 1.3 * k, n: 4, g: 1.4 }), none, tail(-4 * k));
  } },
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.45); const over = win(u, 0.5, 0.98, 0.18); return merge(stance([0, 0, -1.7 * c + 0.3 * over]), trunk([3 * c, 0, 0], [4 * c - 2 * over, 0, 0], [3 * c - 3 * over, 0, 0], over), face(u < 0.3 ? 'shut' : 'open', 0, 0.6 * over), wings(u, { up: 44 * over, fwd: 14 * c }), tufts(u, { up: -1.4 * c + 1.2 * over }), none, tail(4 * c)); } },
  // recalled: a slow bow of the head behind one lifted wing
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(stance([0, 0.4 * k, -0.4 * k]), trunk([2 * k, 0, 0], [4 * k, 0, 2 * k], [4 * k, 0, 3 * k]), face(k > 0.4 ? 'shut' : 'open'), wings(u, { up: 5 * k, r: { L: 22 * k } }), tufts(u, { up: -0.7 * k }), none, tail(0)); } },
};

const def = withFly(rigDef({ joints, clips }), { wingRest: [0, -84, 0], up: 36, down: 36, beats: 3, seconds: 1.2, pitch: 14, tuck: 40, tail: ['tail'] });
const fly = def.clips.fly.pose;
def.clips.fly.pose = (t, u) => { const q = merge(fly(t, u), { root: { p: [0, 0, 1.2] }, breath: { s: HIDE }, footL: { r: [6, 0, 0] }, footR: { r: [6, 0, 0] } }, tufts(u, { up: -1.2, n: 3 }), face('open', 0.15)); for (const s of SIDES) q[`wing2${s}`] = { r: q[`wing2${s}`].r.map((v, i) => (i === 1 ? v + (s === 'L' ? -8 : 8) : v)) }; return q; };
export default def;

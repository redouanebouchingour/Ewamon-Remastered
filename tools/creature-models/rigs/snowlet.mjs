// Snowlet's rig: a snowball with eyes. The model is a sculpt (sculpt/snowlet.mjs) with its own skin weights; this file has the skeleton (its pivots) and the clips.
// Head and body are one ball without feet: everything is squash and stretch about the point it sits on, and rolling. It hops where others walk, the wings row
// the air, the tuft on its crown lags a beat behind. The face swaps parts: eyes, shut and happy lines; the lower half of the beak opens.
import { EYES, J } from '../sculpt/snowlet.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler, matR, mv, sub } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, { name: 'jaw', parent: 'body', at: J.jaw },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'body', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'body', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'body', at: J.eye[s], rot: eyeRot(s), scale: HIDE }]),
  ...SIDES.flatMap((s) => [{ name: `wing${s}`, parent: 'body', at: J.wing[s] }, { name: `wing2${s}`, parent: `wing${s}`, at: J.wing2[s] }]), { name: 'crest1', parent: 'body', at: J.crest[0] }, { name: 'crest2', parent: 'crest1', at: J.crest[1] },
];

const MID = [0, 0, 16.4]; const RAD = 14.8;
/** The ball: turned by `r` and rolling on the ground as it does (its middle travels with the turn), lifted by `up`, moved by `p`, squashed by `sq` (< 0 stretches it), breathing out by `puff`. */
function ball({ r = [0, 0, 0], up = 0, p = [0, 0, 0], sq = 0, puff = 0 } = {}) {
  const lean = Math.hypot(r[0], r[1]); const c = sub(MID, J.body); const back = sub(c, mv(matR(r), c));   // turn about the middle, then let it roll
  const roll = [(RAD * r[1] * Math.PI) / 180, (-RAD * r[0] * Math.PI) / 180, 0]; const k = lean > 0 ? 1 : 0;
  return { root: { p: [p[0] + roll[0] * k, p[1] + roll[1] * k, p[2] + up] }, body: { p: back, r, s: [1 + 0.05 * puff + 0.11 * sq, 1 + 0.05 * puff + 0.11 * sq, 1 + 0.04 * puff - 0.15 * sq] } };
}
/** Eyes 'open' (`blink` 0..1 squashes them), 'shut' or 'happy'; the beak open by `o`. */
function face(kind = 'open', blink = 0, o = 0) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null; const e = line ? HIDE : [1, 1, 1 - 0.75 * blink]; const on = (k) => ({ s: line === k ? 1 : HIDE });
  return { eyeL: { s: e }, eyeR: { s: e }, shutL: on('shut'), shutR: on('shut'), happyL: on('happy'), happyR: on('happy'), jaw: { r: [30 * o, 0, 0] } };
}
/** `up` lifts both wings (degrees), `beat` a flap of that many, `n` flaps a clip, the hand lagging; `back` sweeps them, `r` adds to one side. */
function wings(u, { up = 0, beat = 0, n = 2, back = 0, r = {} } = {}) {
  return Object.assign({}, ...SIDES.map((s) => { const k = s === 'L' ? -1 : 1; return { [`wing${s}`]: { r: [0, k * (up + (r[s] ?? 0) + beat * osc(u, n)), -k * back] }, [`wing2${s}`]: { r: [0, k * (0.3 * up + 0.8 * beat * osc(u, n, -0.14)), -k * back * 0.5] } }; }));
}
const tuft = (u, { n = 2, g = 1, tip = 0, side = 0 } = {}) => ({ crest1: { r: [-0.5 * tip + 3 * g * osc(u, n, 0.1), side + 3 * g * osc(u, n, 0.3), 0] }, crest2: { r: [-0.8 * tip + 5 * g * osc(u, n, -0.05), 1.4 * side + 5 * g * osc(u, n, 0.15), 0] } });

const clips = {
  // it sits and marvels; the great eyes go round to one side and then the other, the wings twitch
  idle: { seconds: 4, pose: (t, u) => {
    const look = K(u, [[0, 0], [0.14, 0], [0.21, 18], [0.42, 18], [0.5, -16], [0.74, -16], [0.82, 0]]); const tilt = K(u, [[0, 0], [0.25, 0], [0.3, 7], [0.38, 7], [0.43, 0]]); const tw = win(u, 0.55, 0.7, 0.04); const br = osc(u, 2);
    return merge(ball({ r: [0.8 * br, tilt + 1.2 * osc(u, 1), look], puff: 0.35 * br }), face('open', blinks(u, [[0.17, 0.2], [0.45, 0.48], [0.5, 0.53], [0.86, 0.89]])), wings(u, { up: 2 + 9 * tw, beat: 3 + 12 * tw, n: 10 }), tuft(u));
  } },
  // two quick hops a loop, a wingbeat in each
  walk: { seconds: 0.66, pose: (t, u) => {
    const v = (u * 2) % 1; const h = v < 0.7 ? Math.sin((Math.PI * v) / 0.7) : 0; const land = v >= 0.7 ? Math.sin((Math.PI * (v - 0.7)) / 0.3) : 0; const s = osc(u, 1);
    return merge(ball({ up: 3.4 * h, sq: 0.75 * land - 0.3 * h, r: [3 * osc(u, 2, 0.1), 5 * s, 3 * s] }), face('open', 0, 0.15 + 0.2 * h), wings(u, { up: 8, beat: 22, n: 2, back: 6 }), tuft(u, { tip: 8, g: 1.8 }));
  } },
  // it tips over until it is looking at you nearly upside down
  idle_look: { seconds: 2.4, pose: (t, u) => {
    const k = K(u, [[0, 0], [0.14, 1], [0.44, 1], [0.58, -1], [0.84, -1], [1, 0]]);
    return merge(ball({ r: [0, 26 * k, 8 * k], p: [-5.2 * k, 0, 0] }), face('open', blinks(u, [[0.24, 0.28], [0.49, 0.54]]), 0.15 * Math.abs(k)), wings(u, { beat: 3, r: { L: 16 * k, R: -16 * k } }), tuft(u, { side: -5 * k }));
  } },
  // fidget: it rolls from side to side like a snowball, delighted
  idle_roll: { seconds: 2.4, pose: (t, u) => {
    const on = win(u, 0.04, 0.96, 0.14); const s = osc(u, 2) * on;
    return merge(ball({ r: [0, 34 * s, 0] }), face(on > 0.5 ? 'happy' : 'open', 0, 0.7 * on), wings(u, { up: 14 * on, beat: 8 * on, n: 8, r: { L: -10 * s, R: 10 * s } }), tuft(u, { side: -14 * osc(u, 2, -0.08) * on }));
  } },
  // fidget: the lids sink, the ball sags, and it wakes with a start, every feather on end
  idle_doze: { seconds: 3, pose: (t, u) => {
    const z = K(u, [[0, 0], [0.36, 1], [0.68, 1], [0.72, 0]]); const st = win(u, 0.7, 0.94, 0.03); const q = Math.sin(TAU * 14 * u) * st; const h = Math.max(0, Math.sin((Math.PI * (u - 0.7)) / 0.12)) * (u > 0.7 && u < 0.82 ? 1 : 0);
    return merge(ball({ r: [7 * z, 2.5 * q, 0], up: 2.6 * h, sq: 0.45 * z - 0.2 * h, puff: 0.9 * st + 0.2 * osc(u, 3) * z }), face(z > 0.75 ? 'shut' : 'open', 0.68 * z + blinks(u, [[0.86, 0.89]]), 0.5 * h), wings(u, { up: -10 * z + 26 * st, beat: 4 * st, n: 14 }), tuft(u, { tip: 10 * z - 10 * st, g: 1 + st }));
  } },
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(ball({ r: [-9 * w, 0, 0], p: [0, -0.6 * w, 0], sq: 0.5 * w, puff: 0.4 * w }), face('open', 0.4 * w), wings(u, { up: 30 * w, back: 20 * w }), tuft(u, { n: 1, g: 0.4, tip: -8 * w })); } },
  // it throws all of itself, beak first
  lunge: { seconds: 0.3, pose: (t, u) => {
    const pre = K(u, [[0, 1], [0.24, 0]]); const h = K(u, [[0.05, 0], [0.38, 1], [0.6, 1], [1, 0]]); const fly = win(u, 0.02, 0.5, 0.2);
    return merge(ball({ r: [-9 * pre + 13 * h, 0, 0], p: [0, -0.6 * pre - 1.2 * h, 0], up: 3.6 * fly, sq: 0.5 * pre - 0.55 * fly }), face('open', 0.3, 0.9 * h), wings(u, { up: 30 * pre + 8 * h, back: 20 * pre + 26 * h }), tuft(u, { n: 1, g: 0.4, tip: -8 * pre + 18 * h }));
  } },
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge(ball({ r: [-9 * k, 7 * q, 5 * q], sq: 0.4 * k }), face(u > 0.06 ? 'shut' : 'open', 0, 0.9 * k), wings(u, { up: 24 * k, beat: 12 * k, n: 3 }), tuft(u, { n: 3, g: 1 + k, tip: 12 * k })); } },
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(ball({ r: [-4 * k, 0, 4 * k], sq: 0.6 * k }), face(k > 0.4 ? 'shut' : 'open'), wings(u, { up: -14 * k, back: -14 * k }), tuft(u, { n: 1, g: 0.5, tip: 8 * k })); } },
  // it wobbles like a top that runs down, and rolls onto its side
  faint: { seconds: 0.9, pose: (t, u) => {
    const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.2) / 0.6); const w = Math.sin(TAU * 1.5 * u) * (1 - d);
    return merge(ball({ r: [-7 * j + 5 * d, 12 * w + 30 * d, 5 * w], p: [-6 * d, 0, 0], sq: 0.25 * j + 0.3 * d }), face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * j + 0.1 * d), wings(u, { up: 22 * j - 14 * d, beat: 8 * (1 - d), n: 4, r: { L: 24 * d } }), tuft(u, { g: 1 - d, side: 10 * d }));
  } },
  celebrate: { seconds: 0.6, pose: (t, u) => {
    const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.08, 0], [0.3, 1], [0.84, 1], [1, 0]]);
    return merge(ball({ up: 7.5 * h, r: [-6 * k, 7 * osc(u, 2) * k, 0], sq: 0.6 * g - 0.3 * h }), face(k > 0.3 ? 'happy' : 'open', 0, 1.0 * k), wings(u, { up: 20 * k, beat: 26 * k, n: 6 }), tuft(u, { n: 3, g: 1 + k, tip: -8 * h }));
  } },
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.4); const over = win(u, 0.48, 0.98, 0.16); return merge(ball({ sq: 0.9 * c - 0.35 * over, up: 1.6 * over }), face(u < 0.3 ? 'shut' : 'open', 0, 0.7 * over), wings(u, { up: -20 * c + 24 * over }), tuft(u, { tip: 16 * c - 8 * over })); } },
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(ball({ r: [-6 * k, 0, 0], sq: 0.25 * k }), face(k > 0.4 ? 'happy' : 'open', 0, 0.4 * k), wings(u, { up: 12 * k }), tuft(u, { g: 0.5 })); } },
};

export default rigDef({ joints, clips });

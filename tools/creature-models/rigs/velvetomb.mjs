// Velvetomb's rig: a wraith that never walks. The model is a sculpt (sculpt/velvetomb.mjs) with its own skin weights; this file has the skeleton (its pivots) and
// the clips. It hangs a little off the ground and drifts: four hems swing under it one after another, the pale feet dangle, the smoke off its crown and
// shoulders trails and curls, the globe keeps its own slow orbit before the breast. The arms move through named poses, slowly, like a conductor's.
// The mask is stiff: narrow eyes, a line for shut and one for pleased; the head and the hands do the rest.
import { EYES, J, STREAM_AT } from '../sculpt/velvetomb.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R']; const HEMS = ['F', 'L', 'B', 'R'];
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'orb', parent: 'body', at: J.orb },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }]),
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `fing${s}`, parent: `hand${s}`, at: J.fing[s] }, { name: `foot${s}`, parent: 'body', at: J.foot[s] }]),
  ...HEMS.map((h) => ({ name: `hem${h}`, parent: 'body', at: J.hem[h] })),
  ...Object.keys(STREAM_AT).flatMap((k) => J.stream[k].map((at, i) => ({ name: `${k}${i + 1}`, parent: i ? `${k}${i}` : k === 's' ? 'hemL' : k === 'c' || k === 'd' ? 'chest' : 'head', at }))),
];
/** [upper arm, forearm] of the left arm; the right one mirrors x. */
const { arm, arms } = armPoser(J, {
  high: [[0.85, -0.2, 0.55], [0.4, -0.35, 0.95]], wide: [[1, -0.1, 0.05], [0.9, -0.35, 0.3]], low: [[0.75, -0.2, -0.75], [0.4, -0.8, -0.45]], orb: [[0.65, -0.65, -0.45], [-0.55, -0.85, 0.0]], over: [[0.6, -0.75, 0.05], [-0.5, -0.8, 0.12]], cast: [[0.5, -0.9, 0.05], [0.1, -1, 0.05]], back: [[0.8, 0.45, 0.1], [0.6, -0.3, 0.6]], breast: [[0.5, -0.7, -0.5], [-0.85, -0.5, 0.35]], veil: [[0.5, -0.85, 0.15], [-0.65, -0.55, 0.55]], sweep: [[0.95, 0.1, -0.3], [0.85, -0.2, -0.45]],
});
const hands = (L = [0, 0], R = L) => ({ handL: { r: [-L[0], 0, 0] }, handR: { r: [-R[0], 0, 0] }, fingL: { r: [L[1], 0, 0] }, fingR: { r: [R[1], 0, 0] } });
function face(kind = 'open', blink = 0) { const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null; const on = (k) => ({ s: line === k ? 1 : HIDE }); const e = { s: line ? HIDE : [1, 1, 1 - 0.75 * blink] }; return { eyeL: e, eyeR: e, shutL: on('shut'), shutR: on('shut'), happyL: on('happy'), happyR: on('happy') }; }
/** The trunk hung at `p`, leaned by `r`; the head turned by `head`. The hem never sinks: `p` z is measured up from where it rests. */
const hover = (p, r, chest, head, br = 0) => ({ body: { p, r }, chest: { r: chest, s: [1 + 0.012 * br, 1 + 0.02 * br, 1] }, head: { r: head } });
/** Robe, feet and smoke: `g` how lively, `n` waves a clip; `back` streams it all behind, `flare` opens the hems, `up` lifts the smoke, `down` lets it sink. */
function drift(u, { g = 1, n = 1, back = 0, flare = 0, up = 0, down = 0 } = {}) {
  const o = (p, c = n) => osc(u, c, p); const out = {
    hemF: { r: [2.6 * g * o(0) - 7 * flare + 6 * back, 0, 1.2 * g * o(0.2)] }, hemB: { r: [2.6 * g * o(0.12) + 7 * flare + 8 * back, 0, 1.2 * g * o(0.3)] }, hemL: { r: [4 * back, -2.4 * g * o(0.3) - 7 * flare, 0] }, hemR: { r: [4 * back, 2.4 * g * o(0.55) + 7 * flare, 0] },
    footL: { r: [6 * g * o(0.35) + 3 * Math.max(-1, Math.min(1, back)), 0, 3 * g * o(0.1)] }, footR: { r: [6 * g * o(0.6) + 3 * Math.max(-1, Math.min(1, back)), 0, 3 * g * o(0.4)] },
  };
  for (const [q, k] of Object.keys(STREAM_AT).entries()) for (let i = 0; i < STREAM_AT[k].length; i++) { const w = o(-0.13 * i + 0.21 * q); const v = o(0.25 - 0.13 * i + 0.21 * q); const e = 1 + 0.45 * i; const low = k === 's' ? 0.45 : 1; const t = k === 'd' ? -1 : 1; out[`${k}${i + 1}`] = { r: [2.0 * g * e * v * low + 4 * back * low, t * (3.0 * g * e * w * low - 3.5 * up * e * low + 5 * down * e * (k === 's' ? 0 : 1)), t * (2.2 * g * e * v * low + 6 * back * low)] }; }
  return out;
}
/** The globe: `p` moves it, `s` swells it; it bobs on its own and its sparks turn to and fro. */
const globe = (u, { p = [0, 0, 0], s = 1, n = 2 } = {}) => ({ orb: { p: [p[0] + 0.5 * osc(u, 1, 0.1), p[1], p[2] + 0.6 * osc(u, n, 0.2)], r: [0, 34 * osc(u, 1), 0], s: s * (1 + 0.05 * osc(u, n * 2)) } });
const bob = (u, n = 2, a = 0.55, base = 0.7) => base + a * osc(u, n, 0.25);

const clips = {
  // it hangs in the air, one hand always half over the globe, the mask turning as slowly as a clock
  idle: { seconds: 5, pose: (t, u) => {
    const br = osc(u, 2); const look = K(u, [[0, 0], [0.12, 0], [0.24, 15], [0.45, 15], [0.58, -14], [0.79, -14], [0.92, 0]]); const tilt = K(u, [[0, 0], [0.28, 0], [0.34, 6], [0.42, 6], [0.48, 0]]);
    return merge(hover([0.5 * osc(u, 1), 0, bob(u)], [1 * osc(u, 2, 0.1), 1.2 * osc(u, 1), 1.5 * osc(u, 1, 0.2)], [1 * osc(u, 2, 0.2), 0, look * 0.12], [1 * osc(u, 2, 0.35), tilt, look], br), face('open', blinks(u, [[0.2, 0.225], [0.52, 0.545], [0.86, 0.88]])), arm('L', u, [[0, 'guard']], [0, 0, 0.09 * osc(u, 1, 0.1)]), arm('R', u, [[0, 'guard']], [0, 0, 0.09 * osc(u, 1, 0.6)]), hands([6 * osc(u, 2, 0.1), 7 * osc(u, 2, 0.35)], [6 * osc(u, 2, 0.6), 7 * osc(u, 2, 0.85)]), globe(u), drift(u, { n: 1 }));
  } },
  // gliding: leaning into it, robe and smoke drawn out behind
  walk: { seconds: 1.2, pose: (t, u) => merge(hover([0.4 * osc(u, 1), 0, bob(u, 1, 0.4, 1.6)], [8, 1.5 * osc(u, 1, 0.1), 1.5 * osc(u, 1, 0.3)], [2, 0, 0], [-7 + 1 * osc(u, 1, 0.3), 1.5 * osc(u, 1), 0]), face('open'), arm('L', u, [[0, 'guard']], [0, 0.35 + 0.05 * osc(u, 1), 0]), arm('R', u, [[0, 'guard']], [0, 0.35 + 0.05 * osc(u, 1, 0.5), 0]), hands([4, 6 * osc(u, 1)]), globe(u, { p: [0, 0.5, 0], n: 1 }), drift(u, { n: 1, g: 1.2, back: 1 })) },
  // the mask leans over, one way and then the other, weighing you
  idle_look: { seconds: 3, pose: (t, u) => {
    const k = K(u, [[0, 0], [0.16, 1], [0.44, 1], [0.6, -1], [0.84, -1], [1, 0]]);
    return merge(hover([-0.9 * k, -0.4 * Math.abs(k), 0.7], [2, 0, 3 * k], [2, 2 * k, 4 * k], [2, 17 * k, 9 * k]), face('open', Math.max(0.3 * Math.abs(k), blinks(u, [[0.26, 0.3], [0.5, 0.54]]))), arms(u, [[0, 'guard']], [0.05 * k, 0, 0]), hands([10 * Math.max(0, k), 8 * Math.abs(k)], [10 * Math.max(0, -k), 8 * Math.abs(k)]), globe(u, { p: [1.2 * k, 0, 0] }), drift(u, { n: 1 }));
  } },
  // fidget: it bows over the globe and reads it, both hands about it; the light swells
  idle_scry: { seconds: 3.4, pose: (t, u) => {
    const on = K(u, [[0, 0], [0.2, 1], [0.8, 1], [0.98, 0]]); const c = osc(u, 3) * on; const q = osc(u, 3, 0.25) * on;
    return merge(hover([0, 0.4 * on, 0.7 - 0.2 * on], [3 * on, 0, 0], [6 * on, 0, 2 * c], [3 * on, 3 * c, 4 * q]), face('open', 0.45 * on), arms(u, [[0, 'guard'], [0.2, 'orb'], [0.8, 'orb'], [0.98, 'guard']], [0.1 * q, 0, 0.18 * c]), hands([14 * on + 8 * c, 6 * q], [14 * on - 8 * c, -6 * q]), globe(u, { p: [0, -1.4 * on, 1.2 * on], s: 1 + 0.42 * on + 0.08 * c, n: 3 }), drift(u, { n: 2, g: 0.8, flare: 0.3 * on }));
  } },
  // fidget: a slow bow, the left sleeve swept wide, the smoke tumbling forward after it
  idle_bow: { seconds: 3, pose: (t, u) => {
    const k = K(u, [[0, 0], [0.3, 1], [0.62, 1], [0.9, 0]]);
    return merge(hover([0, 0.9 * k, 0.7 - 0.1 * k], [7 * k, 0, 4 * k], [13 * k, 0, 6 * k], [-3 * k, 0, 0]), face(k > 0.6 ? 'shut' : 'open', 0.5 * k), arm('L', u, [[0, 'guard'], [0.3, 'sweep'], [0.62, 'sweep'], [0.92, 'guard']]), arm('R', u, [[0, 'guard'], [0.3, 'breast'], [0.62, 'breast'], [0.92, 'guard']]), hands([14 * k, -6 * k], [6 * k, 12 * k]), globe(u, { p: [-1.5 * k, -2.4 * k, -1.2 * k], s: 1 - 0.15 * k }), drift(u, { n: 1, g: 1.2, back: -0.35 * k }));
  } },
  // battle: it draws up and back, the globe called up between raised hands
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(hover([0, 1.5 * w, 0.7 + 1.1 * w], [-5 * w, 0, 0], [-5 * w, 0, 0], [8 * w, 0, 0]), face('open', 0.35 * w), arms(u, [[0, 'guard'], [0.9, 'high']]), hands([26 * w, -10 * w]), globe(u, { p: [0, -0.6 * w, 4.4 * w], s: 1 + 0.35 * w, n: 1 }), drift(u, { n: 1, g: 0.4, flare: 0.6 * w, up: 0.8 * w })); } },
  // battle: the globe goes out ahead of both hands; it lands at u = 0.4
  lunge: { seconds: 0.3, pose: (t, u) => {
    const pre = K(u, [[0, 1], [0.24, 0]]); const h = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]);
    return merge(hover([0, 1.5 * pre - 3.4 * h, 0.7 + 1.1 * pre + 1.1 * h], [-5 * pre + 9 * h, 0, 0], [-5 * pre + 7 * h, 0, 0], [8 * pre - 9 * h, 0, 0]), face('open', 0.25), arms(u, [[0, 'high'], [0.14, 'high'], [0.4, 'cast'], [0.62, 'cast'], [1, 'guard']]), hands([26 * pre + 10 * h, -10 * pre - 12 * h]), globe(u, { p: [0, -0.6 * pre - 7.5 * h, 4.4 * pre + 3.6 * h], s: 1 + 0.35 * pre + 0.6 * h, n: 1 }), drift(u, { n: 1, g: 0.4, flare: 0.6 * pre, up: 0.8 * pre, back: 1.7 * h }));
  } },
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge(hover([0.6 * q, 1.8 * k, 0.7 + 0.5 * k], [-7 * k, 3 * q, 2 * q], [-5 * k, 0, 4 * q], [-6 * k, 8 * q, 7 * q + 6 * k]), face(u > 0.06 ? 'shut' : 'open'), arms(u, [[0, 'guard'], [0.24, 'wide'], [0.7, 'wide'], [1, 'low']]), hands([24 * k, -12 * k]), globe(u, { p: [1.4 * q, 0.8 * k, -0.6 * k], s: 1 - 0.3 * k, n: 3 }), drift(u, { n: 2, g: 1.3, back: -0.9 * k, up: 0.4 * k })); } },
  // battle: a lighter blow, taken behind a sleeve
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(hover([0, 1.0 * k, 0.7], [-1 * k, 0, 5 * k], [2 * k, 0, 6 * k], [2 * k, 0, 4 * k]), face(k > 0.4 ? 'shut' : 'open'), arm('L', u, [[0, 'guard'], [0.35, 'breast'], [0.6, 'breast'], [1, 'guard']]), arm('R', u, [[0, 'guard'], [0.35, 'wide'], [0.6, 'wide'], [1, 'guard']]), hands([10 * k, 6 * k]), globe(u, { s: 1 - 0.15 * k, n: 1 }), drift(u, { n: 1, g: 0.6, back: -0.4 * k })); } },
  // battle: the light goes out; it sinks into its own smoke, the mask on one side
  faint: { seconds: 0.9, pose: (t, u) => {
    const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const w = Math.sin(TAU * 1.5 * u) * (1 - d);
    return merge(hover([0.9 * w, 0.9 * j + 0.3 * d, 0.7 * (1 - d) + 0.6 * j], [-4 * j + 3 * d, 4 * w + 2 * d, 0], [-2 * j + 12 * d, 0, 3 * w], [-6 * j + 5 * d, 16 * d + 6 * w, 6 * d]), { body: { s: [1 + 0.05 * d, 1 + 0.05 * d, 1 - 0.11 * d] } }, face(u > 0.05 ? 'shut' : 'open'), arms(u, [[0, 'guard'], [0.14, 'wide'], [0.4, 'wide'], [0.88, 'low']]), hands([22 * j + 10 * d, 6 * d]), globe(u, { p: [0, 0, -2.0 * d], s: Math.max(HIDE, 1 - d), n: 1 }), drift(u, { n: 1, g: 1 - 0.75 * d, flare: 0.8 * d, down: 0.9 * d }));
  } },
  // battle / evolution: the arms go up, the globe over its head, all the smoke rises
  celebrate: { seconds: 0.6, pose: (t, u) => {
    const g = win(u, 0, 0.24, 0.1); const k = K(u, [[0.1, 0], [0.34, 1], [0.86, 1], [1, 0]]); const c = osc(u, 2) * k;
    return merge(hover([0, 0, 0.7 - 0.5 * g + 3.0 * k], [-3 * k, 0, 4 * c], [-4 * k + 3 * g, 0, 3 * c], [-2 * k, 5 * c, 0], k), face(k > 0.3 ? 'happy' : 'open'), arms(u, [[0, 'guard'], [0.32, 'high'], [0.84, 'high'], [1, 'guard']], [0.08 * osc(u, 4) * k, 0, 0]), hands([30 * k, -12 * k]), globe(u, { p: [0, -1.4 * k, 4.2 * k], s: 1 + 0.6 * k + 0.1 * osc(u, 4) * k, n: 2 }), drift(u, { n: 2, g: 1.3, flare: 0.9 * k, up: 1.0 * k }));
  } },
  // sent out: a heap of smoke, a light in it, and it rises
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.45); const over = win(u, 0.5, 0.98, 0.18); return merge(hover([0, 0, 0.7 * (1 - c) + 0.9 * over], [3 * c, 0, 0], [9 * c - 3 * over, 0, 0], [4 * c - 3 * over, 0, 0]), { body: { s: [1 + 0.05 * c, 1 + 0.05 * c, 1 - 0.12 * c] } }, face(u < 0.3 ? 'shut' : 'open'), arms(u, [[0, 'breast'], [0.25, 'breast'], [0.62, 'wide'], [1, 'guard']]), hands([18 * over, 8 * c]), globe(u, { s: Math.max(HIDE, 1 - c + 0.4 * over), n: 1 }), drift(u, { n: 1, g: 0.8, flare: 0.9 * c, up: 0.7 * over, down: 0.6 * c })); } },
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(hover([0, 0.6 * k, 0.7], [2 * k, 0, 0], [7 * k, 0, 0], [1 * k, 0, 0]), face(k > 0.4 ? 'shut' : 'open'), arms(u, [[0, 'guard'], [0.5, 'breast']]), hands([6 * k, 10 * k]), globe(u, { s: 1 - 0.45 * k, n: 1 }), drift(u, { n: 1, g: 0.6, up: 0.3 * k })); } },
};

export default rigDef({ joints, clips });

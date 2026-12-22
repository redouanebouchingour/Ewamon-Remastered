// Rimeidol's rig: a little idol of rime that shuffles, claws dangling before it. The model is a sculpt (sculpt/rimeidol.mjs) with its own skin weights; this
// file has the skeleton (its pivots) and the clips. Stub feet planted by IK under a skirt that swings after them, arms through named poses, hands that hang from
// the wrist and rake with the fingers alone; the streamers of the hood trail one after another and the torn hem drags after the body. The mask cannot move: what looks
// is the head, and the two small glints in it, which swap for a dash (shut) and an arch (pleased).
import { BANDS, BAND_AT, J } from '../sculpt/rimeidol.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R']; const chain = (k) => [1, 2, 3].map((i) => `${k}${i}`);
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'train', parent: 'body', at: J.train }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s] }, { name: `shut${s}`, parent: 'head', at: J.eye[s], scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], scale: HIDE }]),
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `fing${s}`, parent: `hand${s}`, at: J.fing[s] }]),
  ...Object.keys(BANDS).flatMap((k) => chain(k).map((n, i) => ({ name: n, parent: i ? `${k}${i}` : 'head', at: BANDS[k][BAND_AT[k][i]] }))),
  { name: 'speckL', parent: 'body', at: [17, 10, 16] }, { name: 'speckR', parent: 'body', at: [-14, 13, 9] },
];
const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] of the left arm; the right one mirrors x. */
const { arm, arms } = armPoser(J, {
  reach: [[0.5, -0.85, 0.25], [0.02, -1, 0.3]], up: [[1, -0.05, 0.42], [0.6, -0.15, 0.95]], wide: [[1, -0.1, 0.1], [0.75, -0.55, 0.35]], low: [[0.9, -0.5, -0.05], [0.55, -0.75, 0.3]],
  hug: [[0.45, -0.9, -0.1], [-0.75, -0.7, 0.2]], back: [[0.9, 0.35, 0.1], [0.5, -0.6, 0.5]], rake: [[0.35, -0.95, 0.05], [-0.4, -0.95, 0.12]], beck: [[0.55, -0.8, 0.35], [0.0, -0.7, 0.75]], swept: [[0.8, 0.35, -0.25], [0.55, 0.2, -0.3]],
});
/** Hands: `lift` raises them from the wrist (degrees), `curl` closes the claws. */
const hands = (L, R = L) => ({ handL: { r: [-(L[0] ?? 0), 0, 0] }, handR: { r: [-(R[0] ?? 0), 0, 0] }, fingL: { r: [L[1] ?? 0, 0, 0] }, fingR: { r: [R[1] ?? 0, 0, 0] } });
function face(kind = 'open', blink = 0) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null; const on = (k) => ({ s: line === k ? 1 : HIDE }); const e = { s: line ? HIDE : [1, 1, 1 - 0.75 * blink] };
  return { eyeL: e, eyeR: e, shutL: on('shut'), shutR: on('shut'), happyL: on('happy'), happyR: on('happy') };
}
/** Everything that streams: `g` how much, `n` waves a clip, `up` lifts the streamers, `back` blows them straight, `down` lets them sink; the skirt lags by `lag`. */
function flow(u, { g = 1, n = 1, up = 0, back = 0, down = 0, lag = 0 } = {}) {
  const out = { train: { r: [1.6 * g * osc(u, n, 0.1) + 6 * back - lag, 0, 2 * g * osc(u, n, 0.35)] }, speckL: { p: [0.6 * osc(u, 1, 0.2), 0.5 * osc(u, 1), 1.2 * osc(u, n, 0.4)], r: [0, 8 * osc(u, 1), 0] }, speckR: { p: [0.6 * osc(u, 1, 0.6), 0.5 * osc(u, 1, 0.3), 1.0 * osc(u, n, 0.8)], r: [0, 8 * osc(u, 1, 0.5), 0] } };
  for (const [q, k] of ['a', 'b'].entries()) for (let i = 0; i < 3; i++) {
    const w = osc(u, n, -0.13 * i + 0.22 * q); const v = osc(u, n, 0.25 - 0.13 * i + 0.22 * q);
    out[`${k}${i + 1}`] = { r: [2.2 * g * v, (3.4 + 1.6 * i) * g * w - (3 + 2 * i) * up - 3 * back + (4 + 2 * i) * down, 3 * back] };
  }
  return out;
}
const trunk = (body, chest, head, br = 0) => ({ body: { r: body }, chest: { r: chest, s: [1 + 0.02 * br, 1 + 0.02 * br, 1] }, head: { r: head } });
const step = (u, s) => {
  const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const A = 2.3; const down = 0.56; const x = s === 'L' ? -0.5 : 0.5;
  if (v < down) { const q = v / down; return { p: [x, A * (2 * q - 1), 0.5 * smooth((q - 0.74) / 0.26)], r: [16 * smooth((q - 0.74) / 0.26), 0, 0] }; }
  const q = (v - down) / (1 - down); return { p: [x, A * (1 - 2 * smooth(q)), 0.5 * (1 - q) + 1.9 * Math.sin(Math.PI * q)], r: [K(q, [[0, 16], [0.35, 24], [0.8, -6], [1, 0]]), 0, 0] };
};

const clips = {
  // it stands there swaying, claws dangling, and turns the mask on you by degrees
  idle: { seconds: 4, pose: (t, u) => {
    const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.24, 15], [0.46, 15], [0.57, -14], [0.8, -14], [0.92, 0]]); const tilt = K(u, [[0, 0], [0.28, 0], [0.33, 8], [0.42, 8], [0.47, 0]]);
    return merge(stance([0.4 * osc(u, 1), 0, -0.2 - 0.18 * osc(u, 2, 0.25)], [0, 1.4 * osc(u, 1), 0]), trunk([1 * br, 0, 2 * osc(u, 1, 0.1)], [1 * osc(u, 2, 0.1), 0, look * 0.15], [1.2 * osc(u, 2, 0.35), look * 0.2 + tilt, look], br), face('open', blinks(u, [[0.2, 0.235], [0.52, 0.55], [0.86, 0.89]])), arms(u, [[0, 'guard']], [0, 0, 0.07 * osc(u, 1, 0.2)]), hands([5 * osc(u, 2, 0.1), 6 * osc(u, 2, 0.35)], [5 * osc(u, 2, 0.5), 6 * osc(u, 2, 0.75)]), flow(u));
  } },
  // a shuffle, tipping from foot to foot, everything streaming behind
  walk: { seconds: 0.62, pose: (t, u) => {
    const s = osc(u, 1, 0.22);
    return merge(stance([0.8 * osc(u, 1, 0.02), 0, -0.55 + 0.45 * osc(u, 2, -0.05)], [5, 6 * s, 0], { L: step(u, 'L'), R: step(u, 'R') }), trunk([3, 0, -4 * s], [2, 0, -3 * s], [-5 + 2 * osc(u, 2, 0.2), -5 * s, 5 * s]), face(), arm('L', u, [[0, 'guard']], [0, 0.16 * s, 0.14 * osc(u, 2)]), arm('R', u, [[0, 'guard']], [0, -0.16 * s, 0.14 * osc(u, 2, 0.5)]), hands([10 * osc(u, 2, 0.2), 8 * osc(u, 2)], [10 * osc(u, 2, 0.7), 8 * osc(u, 2, 0.5)]), flow(u, { g: 1.4, back: 1 }));
  } },
  // the mask tips over to one side and to the other, as if it had never seen the like
  idle_look: { seconds: 2.6, pose: (t, u) => {
    const k = K(u, [[0, 0], [0.14, 1], [0.44, 1], [0.58, -1], [0.84, -1], [1, 0]]);
    return merge(stance([-0.8 * k, 0, -0.3 * Math.abs(k)]), trunk([2, 0, 3 * k], [1, 2 * k, 3 * k], [2, 22 * k, 8 * k]), face('open', blinks(u, [[0.25, 0.3], [0.49, 0.54]])), arms(u, [[0, 'guard']]), hands([18 * Math.max(0, k), 10 * Math.max(0, k)], [18 * Math.max(0, -k), 10 * Math.max(0, -k)]), flow(u, { n: 2 }));
  } },
  // fidget: a chill runs through it from the feet to the horns; frost flies
  idle_shiver: { seconds: 2.2, pose: (t, u) => {
    const on = win(u, 0.08, 0.74, 0.08); const q = (l) => osc(u, 18, -l) * on; const sh = win(u, 0.76, 0.96, 0.06);
    return merge(stance([0.12 * q(0), 0, -0.2 - 0.9 * on]), trunk([3 * on, 1.2 * q(0.1), 0], [4 * on, 1.6 * q(0.2), 1.5 * q(0.25)], [2 * on - 5 * sh, 2.4 * q(0.35), 2 * q(0.4)]), face(on > 0.5 ? 'shut' : 'open'), arms(u, [[0, 'guard'], [0.16, 'hug'], [0.7, 'hug'], [0.9, 'guard']], [0.03 * q(0.3), 0, 0.03 * q(0.2)]), hands([4 * q(0.4), 16 * on]), flow(u, { g: 1 + on, n: 3, up: 0.6 * on + 0.8 * sh }));
  } },
  // fidget: one long claw beckons, twice: come closer
  idle_beckon: { seconds: 2.8, pose: (t, u) => {
    const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.95, 0]]); const c = (0.5 - 0.5 * osc(u, 5, 0.25 - 1.1)) * win(u, 0.22, 0.76, 0.06);
    return merge(stance([-0.4 * on, -0.2 * on, -0.3 * on]), trunk([3 * on, 0, 5 * on], [3 * on, 0, 5 * on], [0, -10 * on, -7 * on]), face('open', 0.35 * on), arm('L', u, [[0, 'guard'], [0.2, 'low'], [0.8, 'low'], [0.96, 'guard']]), arm('R', u, [[0, 'guard'], [0.2, 'beck'], [0.78, 'beck'], [0.96, 'guard']]), hands([0, 10 * on], [48 * on - 10 * c, 52 * c - 14 * on]), flow(u, { n: 2 }));
  } },
  // battle: it hunches, claws lifted behind the ears
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(stance([0, 1.1 * w, -0.6 * w], [-2.5 * w, 0, 0]), trunk([-3 * w, 0, -6 * w], [-4 * w, 0, -8 * w], [6 * w, 0, 12 * w]), face('open', 0.35 * w), arms(u, [[0, 'guard'], [0.9, 'up']]), hands([52 * w, -14 * w]), flow(u, { n: 1, g: 0.4, up: 0.8 * w, lag: -8 * w })); } },
  // battle: both hands rake down and in; they land at u = 0.4
  lunge: { seconds: 0.3, pose: (t, u) => {
    const pre = K(u, [[0, 1], [0.24, 0]]); const h = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const air = K(u, [[0.04, 0], [0.24, 1], [0.44, 0]]);
    return merge(stance([0, 1.1 * pre - 2.8 * h, -0.6 * pre + 1.0 * air - 0.5 * h], [-2.5 * pre + 7 * h, 0, 0], { L: { p: [0, -2.6 * h, 1.6 * air], r: [-12 * air, 0, 0] }, R: { p: [0, -1.4 * h, 1.0 * air], r: [-12 * air, 0, 0] } }), trunk([-3 * pre + 5 * h, 0, -6 * pre + 6 * h], [-4 * pre + 6 * h, 0, -8 * pre + 8 * h], [6 * pre - 6 * h, 0, 12 * pre - 10 * h]), face('open', 0.3), arms(u, [[0, 'up'], [0.18, 'up'], [0.4, 'rake'], [0.62, 'rake'], [1, 'guard']]), hands([52 * pre - 6 * h, -14 * pre + 26 * h]), flow(u, { n: 1, g: 0.4, up: 0.8 * pre, back: 1.6 * h, lag: -8 * pre }));
  } },
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge(stance([0.5 * q, 1.5 * k, -0.2 * k], [-2.5 * k, 0, 2 * q]), trunk([-2.5 * k, 3 * q, 0], [-4 * k, 0, 4 * q], [-8 * k, 9 * q, 8 * q + 6 * k]), face(u > 0.06 ? 'shut' : 'open'), arms(u, [[0, 'guard'], [0.24, 'wide'], [0.7, 'wide'], [1, 'low']]), hands([24 * k, -10 * k]), flow(u, { n: 2, g: 1.2, up: 0.6 * k, back: -0.8 * k, lag: -16 * k })); } },
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(stance([0, 0.9 * k, -0.8 * k]), trunk([2 * k, 0, 4 * k], [4 * k, 0, 5 * k], [2 * k, 0, 4 * k]), face(k > 0.4 ? 'shut' : 'open'), arms(u, [[0, 'guard'], [0.35, 'hug'], [0.6, 'hug'], [1, 'guard']]), hands([26 * k, 10 * k]), flow(u, { g: 0.5, back: -0.5 * k })); } },
  // battle: the rime gives way: it sinks into its own rags, the mask on one side
  faint: { seconds: 0.9, pose: (t, u) => {
    const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const w = Math.sin(TAU * 1.5 * u) * (1 - d);
    return merge(stance([0.8 * w, 0.8 * j + 0.6 * d, -1.7 * d], [-2 * j + 3 * d, 2.5 * w + 2 * d, 0], { L: { p: [0.8 * d, 0, 0], r: [0, 0, 10 * d] }, R: { p: [-0.8 * d, 0, 0], r: [0, 0, -10 * d] } }), trunk([-2 * j + 5 * d, 0, 0], [7 * d, 0, 3 * w], [-6 * j + 4 * d, 15 * d + 6 * w, 5 * w + 7 * d]), face(u > 0.05 ? 'shut' : 'open'), arms(u, [[0, 'guard'], [0.14, 'wide'], [0.4, 'wide'], [0.85, 'low']]), hands([26 * j + 44 * d, -4 * d]), flow(u, { g: 1 - 0.8 * d, down: 1.1 * d, lag: -8 * d }));
  } },
  // battle / evolution: claws to the sky, the mask up, the streamers flying
  celebrate: { seconds: 0.6, pose: (t, u) => {
    const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.08, 0], [0.3, 1], [0.84, 1], [1, 0]]); const f = { p: [0, 0.4 * h, 3.6 * h], r: [22 * h, 0, 0] };
    return merge(stance([0, 0, -1.2 * g + 3.2 * h], [0, 0, 0], { L: f, R: f }), trunk([-2 * k, 5 * osc(u, 2) * k, 0], [-4 * k, 0, 3 * osc(u, 2) * k], [-2 * k, 7 * osc(u, 2, 0.1) * k, 0]), face(k > 0.3 ? 'happy' : 'open'), arms(u, [[0, 'guard'], [0.3, 'up'], [0.84, 'up'], [1, 'guard']], [0.08 * osc(u, 4) * k, 0, 0]), hands([44 * k + 14 * osc(u, 4) * k, -10 * k]), flow(u, { n: 2, g: 1.5, up: 1.2 * k }));
  } },
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.45); const over = win(u, 0.5, 0.98, 0.18); return merge(stance([0, 0, -1.7 * c + 0.3 * over]), trunk([4 * c, 0, 0], [6 * c - 3 * over, 0, 0], [2 * c - 3 * over, 0, 0]), face(u < 0.3 ? 'shut' : 'open'), arms(u, [[0, 'hug'], [0.25, 'hug'], [0.62, 'wide'], [1, 'guard']]), hands([20 * c + 20 * over, 12 * c]), flow(u, { g: 0.8, up: over, down: 0.7 * c })); } },
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(stance([0, 0.5 * k, -0.5 * k]), trunk([3 * k, 0, 0], [5 * k, 0, 0], [3 * k, 0, 0]), face(k > 0.4 ? 'shut' : 'open'), arms(u, [[0, 'guard'], [0.5, 'hug']]), hands([14 * k, 14 * k]), flow(u, { g: 0.5, up: 0.3 * k })); } },
};

export default rigDef({ joints, clips });

// Murmink's rig: a crouching weaver of threads. The model is a sculpt (sculpt/murmink.mjs) with its own skin weights; this file has the skeleton (its pivots) and
// the clips. Long hind feet planted by IK under a low, restless trunk; the arms go through named poses, and the threads hang plumb from the hooked fingers
// whatever the arms do, swinging a beat behind. Flames on the brow, the nape, the shoulder and the rump each burn on joints of their own. The mask is stiff:
// eyes, shut and happy lines are its whole face, the ears and the tilt of the head do the rest.
import { EYES, J } from '../sculpt/murmink.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';
import { euler, matR, mm, tr } from './lib/limbs.mjs';

const SIDES = ['L', 'R']; const tails = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5']; const TOE = 7.8;
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'neck', parent: 'chest', at: J.neck }, { name: 'head', parent: 'neck', at: J.head },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `ear${s}`, parent: 'head', at: J.ear[s] }]),
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `fing${s}`, parent: `hand${s}`, at: J.fing[s] }, { name: `web1${s}`, parent: `fing${s}`, at: J.web[s][0] }, { name: `web2${s}`, parent: `web1${s}`, at: J.web[s][1] }]),
  { name: 'flame1', parent: 'head', at: J.flame[0] }, { name: 'flame2', parent: 'flame1', at: J.flame[1] }, { name: 'flame3', parent: 'flame2', at: J.flame[2] }, { name: 'nape', parent: 'neck', at: J.nape }, { name: 'lick1', parent: 'chest', at: J.lick[0] }, { name: 'lick2', parent: 'lick1', at: J.lick[1] }, { name: 'rump', parent: 'body', at: J.rump },
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })),
];
const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** The trunk moved by `p`, leaned by `r` over planted feet; a foot that tips onto its long toes is raised by as much as they swing down. */
const stance = (p = [0, 0, 0], r = [0, 0, 0], feet = {}) => stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const need = a > 0 ? TOE * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)) : -2 * Math.sin(a); return [s, { ...f, p: [q[0], q[1], Math.max(q[2], need)] }]; })));
/** [upper arm, forearm] of the left arm; the right one mirrors x. */
const { arm, arms } = armPoser(J, {
  high: [[0.95, 0.1, 0.45], [0.55, -0.35, 0.9]], wide: [[1, 0.1, 0.1], [0.85, -0.45, 0.3]], low: [[0.85, 0.0, -0.75], [0.5, -0.8, -0.2]], rake: [[0.55, -0.85, 0.1], [-0.35, -0.95, -0.1]], cocked: [[0.85, 0.6, 0.35], [0.5, -0.35, 0.85]],
  weaveA: [[0.7, -0.55, -0.5], [-0.35, -0.8, 0.45]], weaveB: [[0.7, -0.45, -0.75], [-0.35, -0.9, 0.05]], guardUp: [[0.6, -0.75, 0.0], [-0.35, -0.7, 0.65]], back: [[0.75, 0.55, -0.5], [0.6, -0.2, -0.2]],
});
/** Hands: `lift` raises them from the wrist (degrees), `curl` hooks the fingers further (< 0 spreads them). */
const hands = (L = [0, 0], R = L) => ({ handL: { r: [-L[0], 0, 0] }, handR: { r: [-R[0], 0, 0] }, fingL: { r: [L[1], 0, 0] }, fingR: { r: [R[1], 0, 0] } });
function face(kind = 'open', blink = 0) { const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null; const on = (k) => ({ s: line === k ? 1 : HIDE }); const e = { s: line ? HIDE : [1, 1, 1 - 0.75 * blink] }; return { eyeL: e, eyeR: e, shutL: on('shut'), shutR: on('shut'), happyL: on('happy'), happyR: on('happy') }; }
const ears = (up, turn = 0) => ({ earL: { r: [-7 * up, -7 * up, turn] }, earR: { r: [-7 * up, 7 * up, turn] } });
/** The fires: `g` how lively, `n` licks a clip, `flare` makes them stand taller, `back` blows them behind. */
const fire = (u, { g = 1, n = 2, flare = 0, back = 0 } = {}) => { const o = (p, c = n) => osc(u, c, p); const f = (k, p) => 1 + 0.05 * g * o(p, n * 2) + k * flare; return {
  flame1: { r: [-3 * back + 2 * g * o(0.1), 3 * g * o(0), 0], s: [1 - 0.02 * g * o(0.2, n * 2), 1, f(0.12, 0.2)] }, flame2: { r: [-7 * back + 3 * g * o(0), 5 * g * o(-0.14), 0], s: [1, 1, f(0.12, 0)] }, flame3: { r: [-9 * back + 4 * g * o(-0.1), 8 * g * o(-0.28), 0], s: [1, 1, f(0.2, -0.2)] },
  nape: { r: [3 * back + 1.6 * g * o(0.3), 0, 2 * g * o(0.05)], s: [1 + 0.03 * g * o(0.4, n * 2), 1 + 0.1 * flare, 1] }, lick1: { r: [4 * g * o(0.2) + 4 * back, 5 * g * o(0.45), 0], s: f(0.15, 0.4) }, lick2: { r: [5 * g * o(0.05), 8 * g * o(0.3), 0] }, rump: { r: [4 * g * o(0.6) - 6 * back, 4 * g * o(0.35), 0], s: [1, 1, f(0.25, 0.7)] },
}; };
const tail = (u, { g = 1, n = 1, lift = 0, curl = 0 } = {}) => merge(wave(tails, u, { cycles: n, lag: 0.11, amp: [1.4 * g, 0, 4 * g], grow: 0.3 }), { tail1: { r: [lift, 0, 0] }, tail2: { r: [0.6 * lift, 0, 0] }, tail3: { r: [0, 0, curl] }, tail4: { r: [0, 0, curl] } });
const trunk = (body, chest, neck, head, br = 0) => ({ body: { r: body }, chest: { r: chest, s: [1 + 0.02 * br, 1 + 0.03 * br, 1] }, neck: { r: neck }, head: { r: head } });
/** The threads hang plumb, gathered up to `len` of their length where a hand comes low: each undoes the turns of everything above it, and swings by `sw(lag)` = [ahead, sideways] in the world's frame. */
function plumb(q, sw, len = 1) {
  const o = [0, 0, 0]; const out = { ...q };
  for (const [k, s] of SIDES.entries()) { let M = matR(q.root?.r ?? o); for (const j of ['body', 'chest', `arm${s}`, `fore${s}`, `hand${s}`, `fing${s}`]) M = mm(M, matR(q[j]?.r ?? o)); const [a, b] = sw(0.3 * k); const [c, d] = sw(0.3 * k + 0.12); out[`web1${s}`] = { r: euler(mm(tr(M), matR([a, b, 0]))), s: [1, 1, len] }; out[`web2${s}`] = { r: [c * 0.8, d * 0.8, 0] }; }
  return out;
}
const hang = (clips) => Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { seconds: c.seconds, pose: (t, u) => plumb(c.pose(t, u), c.swing(u), c.len?.(u)) }]));
const step = (u, s) => {
  const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const A = 3.4; const down = 0.54; const x = s === 'L' ? -1.6 : 1.6;
  if (v < down) { const q = v / down; return { p: [x, A * (2 * q - 1), 0], r: [18 * smooth((q - 0.74) / 0.26), 0, 0] }; }
  const q = (v - down) / (1 - down); return { p: [x, A * (1 - 2 * smooth(q)), 2.2 * Math.sin(Math.PI * q)], r: [K(q, [[0, 18], [0.35, 24], [0.8, -8], [1, 0]]), 0, 0] };
};

const clips = hang({
  // it crouches, weight going from foot to foot, the fingers never still in the threads
  idle: { seconds: 4, swing: (u) => (l) => [4 * osc(u, 2, -l), 5 * osc(u, 1, 0.2 - l)], pose: (t, u) => {
    const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.22, 16], [0.45, 16], [0.54, -15], [0.8, -15], [0.9, 0]]); const tilt = K(u, [[0, 0], [0.26, 0], [0.31, 9], [0.41, 9], [0.46, 0]]);
    return merge(stance([0.6 * osc(u, 1), 0, -0.35 - 0.3 * osc(u, 2, 0.25)], [0, 1.6 * osc(u, 1), 0]), trunk([1 * br, 0, 2 * osc(u, 1, 0.1)], [1.2 * osc(u, 2, 0.1), 0, look * 0.1], [1 * br, 0, look * 0.35], [1.2 * osc(u, 2, 0.3), tilt, look * 0.6], br), face('open', blinks(u, [[0.17, 0.2], [0.49, 0.52], [0.86, 0.885]])), arm('L', u, [[0, 'guard']], [0, 0, 0.12 * osc(u, 1, 0.1)]), arm('R', u, [[0, 'guard']], [0, 0, 0.12 * osc(u, 1, 0.55)]), hands([6 * osc(u, 2, 0.1), 8 * osc(u, 4)], [6 * osc(u, 2, 0.6), 8 * osc(u, 4, 0.3)]), ears(0.4 * osc(u, 2, 0.1) + 1.0 * win(u, 0.56, 0.64, 0.03), 0.3 * look), fire(u, { n: 4 }), tail(u));
  } },
  // a low, quick prowl
  walk: { seconds: 0.62, swing: (u) => (l) => [16 + 9 * osc(u, 2, -l), 7 * osc(u, 1, 0.2 - l)], pose: (t, u) => {
    const s = osc(u, 1, 0.22);
    return merge(stance([0.7 * osc(u, 1, 0.02), 0, -0.9 + 0.4 * osc(u, 2, -0.05)], [5, 3 * s, 0], { L: step(u, 'L'), R: step(u, 'R') }), trunk([5, 0, -5 * s], [3, 0, -4 * s], [-4, 0, 4 * s], [-5 + 1.5 * osc(u, 2, 0.2), -2 * s, 4 * s]), face('open', 0.12), arm('L', u, [[0, 'guard']], [0, 0.22 * s, 0.05 * osc(u, 2)]), arm('R', u, [[0, 'guard']], [0, -0.22 * s, 0.05 * osc(u, 2)]), hands([4, 6]), ears(-0.6), fire(u, { n: 2, back: 1.2, g: 1.3 }), tail(u, { g: 1.5, lift: 4 }));
  } },
  // the mask tips over, one ear to you
  idle_look: { seconds: 2.4, swing: (u) => (l) => [2 * osc(u, 2, -l), 8 * osc(u, 1, -l)], pose: (t, u) => {
    const k = K(u, [[0, 0], [0.12, 1], [0.44, 1], [0.56, -1], [0.86, -1], [1, 0]]);
    return merge(stance([-1.0 * k, 0, -0.5 * Math.abs(k)], [0, -2 * k, 0]), trunk([2, 0, 5 * k], [2, 3 * k, 5 * k], [0, 10 * k, 5 * k], [2, 20 * k, 7 * k]), face('open', blinks(u, [[0.24, 0.28], [0.48, 0.53]])), arms(u, [[0, 'guard']]), hands([10 * Math.max(0, k), 8], [10 * Math.max(0, -k), 8]), ears(0.8 * Math.abs(k), 6 * k), fire(u, { n: 2 }), tail(u, { g: 1.3 }));
  } },
  // fidget: it weaves: the hands circle one another before its belly and the threads wind together
  idle_weave: { seconds: 2.8, swing: (u) => (l) => { const on = win(u, 0.14, 0.86, 0.08); return [10 * osc(u, 4, -l) * on, 14 * osc(u, 4, 0.25 - l) * on]; }, pose: (t, u) => {
    const on = K(u, [[0, 0], [0.16, 1], [0.84, 1], [1, 0]]); const c = osc(u, 4) * on; const q = osc(u, 4, 0.25) * on; const w = (s, k) => arm(s, u, [[0, 'guard'], [0.16, 'weaveA'], [0.84, 'weaveA'], [1, 'guard']], [0.12 * k * q, 0.05 * q, 0.3 * k * c]);
    return merge(stance([0.3 * q, 0, -0.9 * on]), trunk([4 * on, 0, 2 * c], [6 * on, 0, 2 * c], [3 * on, 0, 0], [3 * on, 4 * q, 3 * c]), face('open', 0.42 * on), w('L', 1), w('R', -1), hands([8 * on + 8 * c, 14 * q], [8 * on - 8 * c, -14 * q]), ears(-0.4 * on + 0.3 * c), fire(u, { n: 3, g: 1.2 }), tail(u, { g: 1.6 }));
  } },
  // fidget: a laugh without a sound: the shoulders shake, the head goes back, the fires leap
  idle_cackle: { seconds: 2.2, swing: (u) => (l) => [8 * osc(u, 9, -l) * win(u, 0.2, 0.8, 0.06), 4 * osc(u, 3, -l)], pose: (t, u) => {
    const on = K(u, [[0, 0], [0.18, 1], [0.78, 1], [0.96, 0]]); const h = Math.abs(osc(u, 4.5)) * win(u, 0.18, 0.8, 0.05);
    return merge(stance([0, 0.5 * on, -0.3 - 0.4 * on + 0.5 * h], [-2 * on, 0, 0]), trunk([-2 * on, 0, 0], [-4 * on + 3 * h, 0, 0], [-6 * on + 3 * h, 0, 0], [-3 * on + 4 * h, 5 * osc(u, 2) * on, 0], h), face(on > 0.5 ? 'happy' : 'open'), arms(u, [[0, 'guard'], [0.2, 'low'], [0.78, 'low'], [0.96, 'guard']], [0, 0, 0.12 * h]), hands([20 * on, 10 * h]), ears(0.8 * on - 0.8 * h), fire(u, { n: 5, g: 1.2, flare: 0.8 * on }), tail(u, { n: 2, g: 1.2 }));
  } },
  // battle: it coils, one hand drawn back past the ear, the other feeling ahead
  windup: { seconds: 0.25, len: (u) => 1 - 0.36 * smooth(u / 0.7), swing: (u) => () => [-14 * smooth(u), 0], pose: (t, u) => { const w = smooth(u / 0.85); return merge(stance([-0.4 * w, 1.6 * w, -1.7 * w], [0, 0, 0]), trunk([3 * w, 0, -9 * w], [2 * w, 0, -14 * w], [-2 * w, 0, 10 * w], [-1 * w, 0, 12 * w]), face('open', 0.35 * w), arm('R', u, [[0, 'guard'], [0.9, 'cocked']]), arm('L', u, [[0, 'guard'], [0.9, 'low']]), hands([10 * w, 0], [40 * w, -16 * w]), ears(-1.4 * w), fire(u, { n: 1, g: 0.4, flare: 0.5 * w }), tail(u, { g: 0.4, lift: 5 * w })); } },
  // battle: it springs, the claws come over and down across; they land at u = 0.4
  lunge: { seconds: 0.3, len: (u) => K(u, [[0, 0.64], [0.3, 1], [0.5, 0.7], [1, 1]]), swing: (u) => () => [-40 * win(u, 0.14, 0.8, 0.2), 0], pose: (t, u) => {
    const pre = K(u, [[0, 1], [0.24, 0]]); const h = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const air = K(u, [[0.04, 0], [0.24, 1], [0.46, 0]]);
    return merge(stance([-0.4 * pre, 1.6 * pre - 3.8 * h, -1.7 * pre + 1.4 * air - 0.9 * h], [6 * h, 0, 0], { L: { p: [0, -3.4 * h, 2.0 * air], r: [-14 * air, 0, 0] }, R: { p: [0, -0.6 * h, 0], r: [16 * h, 0, 0] } }), trunk([3 * pre + 4 * h, 0, -9 * pre + 12 * h], [2 * pre + 6 * h, 0, -14 * pre + 18 * h], [-2 * pre - 4 * h, 0, 10 * pre - 12 * h], [-1 * pre - 6 * h, 0, 12 * pre - 14 * h]), face('open', 0.25), arm('R', u, [[0, 'cocked'], [0.18, 'cocked'], [0.4, 'rake'], [0.62, 'rake'], [1, 'guard']]), arm('L', u, [[0, 'low'], [0.4, 'back'], [0.62, 'back'], [1, 'guard']]), hands([10 * pre, 0], [40 * pre - 10 * h, -16 * pre + 14 * h]), ears(-1.6), fire(u, { n: 1, g: 0.4, back: 2.2 * h, flare: 0.5 * pre }), tail(u, { g: 0.4, lift: 5 * pre + 10 * h }));
  } },
  hurt: { seconds: 0.26, swing: (u) => (l) => [24 * win(u, 0, 1.4, 0.2), 18 * shake(u, 3) * (1 - l)], pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge(stance([0.5 * q, 1.7 * k, -0.9 * k], [-4 * k, 0, 2 * q]), trunk([-4 * k, 3 * q, 0], [-5 * k, 0, 4 * q], [-8 * k, 0, 5 * q], [-6 * k, 9 * q, 7 * q + 6 * k]), face(u > 0.06 ? 'shut' : 'open'), arms(u, [[0, 'guard'], [0.24, 'wide'], [0.7, 'wide'], [1, 'low']]), hands([26 * k, -14 * k]), ears(-1.9 * k), fire(u, { n: 3, g: 1.4, back: -1.4 * k }), tail(u, { n: 2, g: 1.4, lift: 5 * k })); } },
  recoil: { seconds: 0.25, swing: (u) => () => [10 * osc(u, 1), 0], pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(stance([0, 1.0 * k, -1.2 * k]), trunk([2 * k, 0, 5 * k], [4 * k, 0, 6 * k], [2 * k, 0, 0], [1 * k, 0, 4 * k]), face(k > 0.4 ? 'shut' : 'open'), arms(u, [[0, 'guard'], [0.35, 'guardUp'], [0.6, 'guardUp'], [1, 'guard']]), hands([18 * k, 4]), ears(-1.4 * k), fire(u, { n: 1, g: 0.6 }), tail(u, { g: 0.5, lift: 3 * k })); } },
  // battle: the fires gutter; it folds down over its own knees
  faint: { seconds: 0.9, len: (u) => 1 - 0.34 * smooth((u - 0.2) / 0.4), swing: (u) => (l) => [6 * osc(u, 2, -l) * (1 - u), 8 * osc(u, 2, -l) * (1 - smooth(u / 0.8))], pose: (t, u) => {
    const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const w = Math.sin(TAU * 1.5 * u) * (1 - d);
    return merge(stance([0.9 * w, 0.9 * j + 0.4 * d, -4.2 * d], [-4 * j + 3 * d, 4 * w, 0]), trunk([-2 * j + 8 * d, 0, 0], [10 * d, 0, 3 * w], [-6 * j + 4 * d, 6 * d, 4 * w], [-4 * j - 4 * d, 12 * d + 6 * w, 5 * w + 6 * d]), face(u > 0.05 ? 'shut' : 'open'), arms(u, [[0, 'guard'], [0.14, 'wide'], [0.4, 'wide'], [0.85, 'guard']]), hands([26 * j + 24 * d, 0]), ears(-1.9 * d - 0.8 * j), { ...fire(u, { n: 2, g: 1 - 0.7 * d, back: 0.8 * d }), flame2: { r: [-6 * d, 0, 0], s: 1 - 0.3 * d }, flame3: { r: [-12 * d, 0, 0], s: 1 - 0.35 * d }, rump: { r: [0, 0, 0], s: 1 - 0.35 * d } }, tail(u, { g: 1 - d, lift: 6 * d }));
  } },
  // battle / evolution: claws and fires go up together
  celebrate: { seconds: 0.6, swing: (u) => (l) => [6 * osc(u, 4, -l), 18 * osc(u, 2, -l) * win(u, 0.1, 0.95, 0.15)], pose: (t, u) => {
    const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.08, 0], [0.3, 1], [0.84, 1], [1, 0]]); const f = { p: [0, 0.8 * h, 4.4 * h], r: [24 * h, 0, 0] };
    return merge(stance([0, 0, -1.8 * g + 4.6 * h], [0, 0, 0], { L: f, R: f }), trunk([-2 * k, 0, 4 * osc(u, 2) * k], [-5 * k, 0, 4 * osc(u, 2) * k], [-2 * k, 0, 0], [-1 * k, 7 * osc(u, 2, 0.1) * k, 0]), face(k > 0.3 ? 'happy' : 'open'), arms(u, [[0, 'guard'], [0.3, 'high'], [0.84, 'high'], [1, 'guard']], [0.08 * osc(u, 4) * k, 0, 0]), hands([34 * k, -12 * k]), ears(1.0 * h - 0.5 * g), fire(u, { n: 3, g: 1.3, flare: 1.2 * k }), tail(u, { n: 2, g: 1.6, lift: 6 * k }));
  } },
  enter: { seconds: 0.45, swing: (u) => (l) => [14 * osc(u, 1, -l), 0], pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.45); const over = win(u, 0.5, 0.98, 0.18); return merge(stance([0, 0, -3.4 * c + 0.4 * over]), trunk([6 * c, 0, 0], [8 * c - 4 * over, 0, 0], [2 * c, 0, 0], [-4 * c - 3 * over, 0, 0]), face(u < 0.3 ? 'shut' : 'open'), arms(u, [[0, 'guardUp'], [0.25, 'guardUp'], [0.6, 'wide'], [1, 'guard']]), hands([24 * over + 14 * c, 0]), ears(-1.4 * c + 0.9 * over), fire(u, { n: 2, flare: 1.2 * over - 0.6 * c }), tail(u, { lift: 5 * c })); } },
  // recalled: a bow, one hand to the breast
  exit: { seconds: 0.35, len: (u) => 1 - 0.3 * smooth(u / 0.4), swing: (u) => () => [8 * smooth(u), 0], pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(stance([0, 0.5 * k, -0.9 * k]), trunk([4 * k, 0, 0], [7 * k, 0, 3 * k], [2 * k, 0, 0], [-1 * k, 0, 4 * k]), face(k > 0.4 ? 'shut' : 'open'), arm('R', u, [[0, 'guard'], [0.5, 'guardUp']]), arm('L', u, [[0, 'guard'], [0.5, 'back']]), hands([10 * k, 0], [12 * k, 8]), ears(-0.6 * k), fire(u, { n: 1, g: 0.5 }), tail(u, { g: 0.5, lift: 3 * k })); } },
});

export default rigDef({ joints, clips });

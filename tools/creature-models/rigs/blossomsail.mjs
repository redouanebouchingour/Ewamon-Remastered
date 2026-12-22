// Blossomsail's rig: a dove in blossom that never lands. The model is a sculpt (sculpt/blossomsail.mjs) with its own skin weights; this file has the skeleton
// (its pivots) and the clips. It sails on slow, wide beats of two-jointed wings, the hand after the arm, the body rising on every downstroke; the neck gives back
// what the body rocks, so the eye stays calm; the willow tail follows in three sheaves, the wreath nods, petals drift by.
// Its fidgets are the old ones: preening, and a slow beat with its eyes shut that sheds petals.
import { EYES, GROUPS, J } from '../sculpt/blossomsail.mjs';
import { eyeJoints, eyes } from './glowtent.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { beat } from './lib/fly.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'neck', parent: 'chest', at: J.neck }, { name: 'head', parent: 'neck', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...eyeJoints(EYES), { name: 'wreath', parent: 'head', at: J.wreath },
  ...SIDES.flatMap((s) => [{ name: `wing${s}`, parent: 'chest', at: J.wing[s] }, { name: `wing2${s}`, parent: `wing${s}`, at: J.wing2[s] }, { name: `leg${s}`, parent: 'body', at: J.leg[s] }, { name: `foot${s}`, parent: `leg${s}`, at: J.foot[s] }]),
  { name: 'tail', parent: 'body', at: J.tail }, ...GROUPS.map((g) => ({ name: `fan${g}`, parent: 'tail', at: J.fan[g] })), ...J.drift.map((at, i) => ({ name: `drift${i + 1}`, parent: 'root', at })),
];
/** The wings from their raised rest: `low` lowers them (45 is level), `bend` folds the hand down, `back` sweeps them to the rear. */
const wings = ({ low = 0, bend = 0, back = 0 } = {}) => Object.assign({}, ...SIDES.map((s, i) => { const k = i ? -1 : 1; return { [`wing${s}`]: { r: [0, k * low, k * back] }, [`wing2${s}`]: { r: [0, k * bend, k * 0.6 * back] } }; }));
/** `n` beats a clip, `deep` degrees down, the hand lagging behind the arm. */
const flap = (u, n, deep) => { const w = (1 - beat(u, n)) / 2; const w2 = (1 - beat(u, n, 0.1)) / 2; return wings({ low: deep * w, bend: 0.85 * deep * (w2 - w) + 0.12 * deep * w, back: -0.12 * deep * w }); };
const rise = (u, n) => 0.5 - 0.5 * beat(u, n, -0.12);   // 1 just after the downstroke, 0 at the top
/** Body, neck and head: the body leans by `b`, the head keeps level but for `h` [nod, tilt, turn]. */
const pose = (p, b = [0, 0, 0], h = [0, 0, 0], beak = 0) => ({ root: { p }, body: { r: b.map((v) => v * 0.7) }, chest: { r: b.map((v) => v * 0.3) }, neck: { r: [-0.45 * b[0] + 0.35 * h[0], 0.3 * h[1], 0.45 * h[2] - 0.4 * b[2]] }, head: { r: [-0.45 * b[0] + 0.65 * h[0], 0.7 * h[1] - 0.6 * b[1], 0.55 * h[2] - 0.4 * b[2]] }, jaw: { r: [beak * 24, 0, 0] } });
/** What trails: `lift` raises the tail, `sw` swings it, `open` spreads its three sheaves, `tuck` draws the feet up, `b` trails them. */
const trail = (u, { n = 2, g = 1, lift = 0, sw = 0, open = 0, tuck = 0, b = 0, nod = 0, d = 1 } = {}) => ({
  tail: { r: [lift + 2.5 * g * osc(u, n, 0.05), 1.5 * g * osc(u, 1, 0.1), sw + 2.5 * g * osc(u, 1)] }, fanL: { r: [0.6 * lift + 4 * g * osc(u, n, -0.1), -open, 0.7 * sw + 3 * g * osc(u, 1, -0.12)] }, fanM: { r: [0.6 * lift + 4 * g * osc(u, n, -0.16), 0, 0.7 * sw + 3 * g * osc(u, 1, -0.18)] }, fanR: { r: [0.6 * lift + 4 * g * osc(u, n, -0.22), open, 0.7 * sw + 3 * g * osc(u, 1, -0.24)] },
  legL: { r: [b - 20 * tuck + 3 * g * osc(u, n, 0.1), 0, 0] }, legR: { r: [b - 20 * tuck + 3 * g * osc(u, n, 0.3), 0, 0] }, footL: { r: [b * 0.6 + 24 * tuck + 4 * g * osc(u, n), 0, 0] }, footR: { r: [b * 0.6 + 24 * tuck + 4 * g * osc(u, n, 0.2), 0, 0] },
  wreath: { r: [nod + 1.6 * g * osc(u, n, 0.2), 1.2 * g * osc(u, 1, 0.3), 0], s: 1 + 0.01 * osc(u, n) },
  drift1: { p: [0.7 * d * osc(u, 1), 0, 1.1 * d * osc(u, 1, 0.2)], r: [0, 5 * d * osc(u, 1, 0.1), 0] }, drift2: { p: [0.7 * d * osc(u, 1, 0.5), 0, 1.1 * d * osc(u, 1, 0.75)], r: [0, 5 * d * osc(u, 1, 0.6), 0] },
});

const clips = {
  // sailing on the spot: slow beats, a calm look round
  idle: {
    seconds: 4.4,
    pose: (t, u) => { const h = rise(u, 3); const q = K(u, [[0, 0], [0.14, 0], [0.24, 20], [0.46, 20], [0.57, -18], [0.8, -18], [0.92, 0]]); return { ...pose([0.5 * osc(u, 1), 0, -0.6 + 1.6 * h], [2 - 3 * h, 1.5 * osc(u, 1), 1.5 * osc(u, 1, 0.1)], [1.5 * osc(u, 3, 0.2), 0.2 * q, q]), ...eyes('open', blinks(u, [[0.18, 0.21], [0.51, 0.54], [0.86, 0.89]])), ...flap(u, 3, 40), ...trail(u, { n: 3 }) }; },
  },
  // on its way: tipped forward, tail and feet streaming
  walk: {
    seconds: 1,
    pose: (t, u) => { const h = rise(u, 2); return { ...pose([0, 0, -0.4 + 1.4 * h], [22 - 3 * h, 2 * osc(u, 1), 0], [-2, 0, 2 * osc(u, 1)]), ...eyes('open', 0.1), ...flap(u, 2, 56), ...trail(u, { n: 2, lift: 16, b: 26, tuck: 0.2, nod: 4 }) }; },
  },
  // fidget: head right over on one side, then the other
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.12, 1], [0.8, 1], [0.94, 0]]); const f = K(u, [[0, 1], [0.44, 1], [0.54, -1], [1, -1]]); const h = rise(u, 2); return { ...pose([0.5 * on * f, -0.5 * on, -0.5 + 1.5 * h], [3 * on, 0, 4 * on * f], [3 * on, 22 * on * f, 20 * on * f]), ...eyes('open', blinks(u, [[0.24, 0.28], [0.47, 0.51], [0.7, 0.74]])), ...flap(u, 2, 40), ...trail(u, { n: 2 }) }; },
  },
  // fidget: it brings its left wing round and runs its bill through the petals
  idle_preen: {
    seconds: 3,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.95, 0]]); const h = rise(u, 2); const nib = Math.max(0, osc(u, 9)) * win(u, 0.24, 0.74, 0.05); return { ...pose([0, 0, -0.5 + 1.5 * h * (1 - 0.5 * on)], [2 * on, -3 * on, 4 * on], [11 * on + 5 * nib, 12 * on, 52 * on], 0.7 * nib), ...eyes(on > 0.6 ? 'shut' : 'open'), ...merge(Object.fromEntries(Object.entries(flap(u, 2, 40)).map(([n, q]) => [n, { r: q.r.map((v) => v * (1 - 0.7 * on)) }])), { wingL: { r: [0, 24 * on, -20 * on] }, wing2L: { r: [0, 6 * on, -30 * on] }, wingR: { r: [0, -8 * on, 0] } }), ...trail(u, { n: 2, g: 0.7 }) }; },
  },
  // fidget: one slow, blissful beat after another with its eyes shut; the wreath and the tail shed petals
  idle_bloom: {
    seconds: 3,
    pose: (t, u) => { const on = win(u, 0.06, 0.92, 0.1); const h = rise(u, 2); return merge({ ...pose([0, 0, -0.5 + 2.4 * h], [-5 * on, 0, 6 * Math.sin(TAU * u) * on], [-6 * on, 6 * Math.sin(TAU * u) * on, 0]), ...eyes(on > 0.6 ? 'happy' : 'open'), ...flap(u, 2, 54), ...trail(u, { n: 2, g: 1.2, open: 10 * on, d: 1.5 }) }, { wreath: { s: 1 + 0.08 * on }, drift1: { p: [0, 0, 1.8 * Math.sin(Math.PI * u)], s: 1 + 0.25 * on }, drift2: { p: [0, 0, 1.8 * Math.sin(Math.PI * u)], s: 1 + 0.25 * on } }); },
  },
  // battle: it rears up, wings high and back
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { ...pose([0, 1.4 * w, 1.8 * w], [-16 * w, 0, 0], [4 * w, 0, 0], 0.3 * w), ...eyes('open', 0.4 * w), ...wings({ low: -8 * w, bend: -8 * w, back: 18 * w }), ...trail(u, { n: 1, g: 0.3, lift: -8 * w, tuck: 0.8 * w, d: 0.3 }) }; } },
  // battle: a stoop on a storm of petals, both wings slammed down and forward; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.22, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); return merge({ ...pose([0, 1.4 * pre - 3.0 * hit, 1.8 * pre - 0.2 * hit], [-16 * pre + 24 * hit, 0, 0], [4 * pre - 4 * hit, 0, 0], 0.3 * pre + 0.9 * hit), ...eyes('open', 0.4), ...wings({ low: -8 * pre + 62 * hit, bend: -8 * pre + 14 * hit, back: 18 * pre - 34 * hit }), ...trail(u, { n: 1, g: 0.3, lift: -8 * pre + 24 * hit, tuck: 0.8 * pre, b: 24 * hit, open: 8 * hit, d: 0.3 }) }, { drift1: { p: [2 * hit, -6 * hit, 3 * hit] }, drift2: { p: [-2 * hit, -6 * hit, 3 * hit] } }); },
  },
  // battle: hit: thrown back, wings open, a cry
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return { ...pose([0.5 * q, 1.8 * k, -0.6 * k], [-15 * k, 4 * q, 3 * q], [-14 * k, 9 * q, 10 * q + 6 * k], 0.9 * k), ...eyes(u > 0.06 ? 'shut' : 'open'), ...wings({ low: 26 * k, bend: -12 * k + 6 * q, back: -10 * k }), ...trail(u, { n: 1, lift: 4 * k, open: 12 * k, tuck: 0.6 * k, nod: -8 * k }) }; } },
  // battle: a smaller blow, taken behind its wings
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...pose([0, 1.0 * k, -0.6 * k], [6 * k, 0, 0], [8 * k, 0, 10 * k]), ...eyes(k > 0.4 ? 'shut' : 'open'), ...wings({ low: 40 * k, bend: 14 * k, back: -40 * k }), ...trail(u, { n: 1, g: 0.3, tuck: 0.7 * k }) }; } },
  // battle: knocked out: it glides down and settles on the ground, wings spread like a fallen branch
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.62); const w = Math.sin(TAU * 1.5 * u) * (1 - d); return merge({ ...pose([0.8 * w, 0.8 * j, 0.8 * j - 12.6 * d], [-10 * j + 20 * d, 4 * w + 4 * d, 0], [-8 * j - 4 * d, 6 * w + 12 * d, 7 * w + 12 * d], 0.7 * j + 0.15 * d), ...eyes(u > 0.05 ? 'shut' : 'open'), ...wings({ low: 12 * j + 50 * d, bend: 14 * d, back: 2 * d }), ...trail(u, { n: 2, g: 1 - d, lift: 58 * d, open: 14 * d, tuck: 1.2 * d, nod: -10 * d, d: 1 - d }) }, { drift1: { p: [0, 0, 11 * d] }, drift2: { p: [0, 0, 11 * d] } }); },
  },
  // battle / evolution: up on two great beats, singing
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const k = K(u, [[0.12, 0], [0.32, 1], [0.86, 1], [1, 0]]); const h = rise(u, 2); return merge({ ...pose([0, 0, 2.6 * k + 1.2 * h - 0.2], [-8 * k, 5 * osc(u, 1) * k, 6 * osc(u, 1) * k], [-8 * k, 6 * osc(u, 2) * k, 0], 0.9 * k), ...eyes(k > 0.3 ? 'happy' : 'open'), ...flap(u, 2, 58), ...trail(u, { n: 2, g: 1.3, open: 14 * k, tuck: 0.5 * k, d: 1.6 }) }, { wreath: { s: 1 + 0.1 * k } }); },
  },
  // sent out: wrapped in its own wings, it opens like a flower
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.18) / 0.44); const over = win(u, 0.5, 0.98, 0.18); return { ...pose([0, 0, 1.8 * c + 0.8 * over], [8 * c - 5 * over, 0, 14 * c], [-7 * c - 6 * over, 0, 0], 0.8 * over), ...eyes(u < 0.28 ? 'shut' : over > 0.5 ? 'happy' : 'open'), ...wings({ low: 62 * c - 6 * over, bend: 22 * c - 6 * over, back: -46 * c }), ...trail(u, { n: 1, g: 0.5, open: -10 * c + 12 * over, tuck: 1.0 * c, nod: -9 * c }) }; },
  },
  // recalled: a bow over its breast, wings swept low
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...pose([0, 0.3 * k, -0.4 * k], [15 * k, 0, 0], [0, 0, 0]), ...eyes(k > 0.4 ? 'happy' : 'open'), ...wings({ low: 46 * k, bend: 10 * k, back: -16 * k }), ...trail(u, { n: 1, g: 0.4, tuck: 0.6 * k, lift: 6 * k, nod: -11 * k }) }; } },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

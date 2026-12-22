// Thundrix's rig: the thunder eagle that never lands. The model is a sculpt (sculpt/thundrix.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips. It hangs in the air on slow, heavy beats of its wings (two joints each, the hand after the arm), the body
// rising on every downstroke, the legs and the tail fan swinging after it; the right talon never lets go of its bolt. The small bolts round it
// blink on beats of their own. `fly` is what a rider sees in the air.
import { EYES, J } from '../sculpt/thundrix.mjs';
import { K, TAU, hash, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { beat, withFly } from './lib/fly.mjs';
import { eyeSlits as eyes } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (s) => { const a = EYES[s].axes; const m = s === 'L' ? a : [a[0].map((v) => -v), a[1], a[2]]; return euler([0, 1, 2].map((i) => m.map((q) => q[i]))); };

const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'neck', parent: 'chest', at: J.neck }, { name: 'head', parent: 'neck', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) })), { name: 'crest', parent: 'head', at: J.crest },
  ...SIDES.flatMap((s) => [{ name: `wing${s}`, parent: 'chest', at: J.wing[s] }, { name: `wing2${s}`, parent: `wing${s}`, at: J.wing2[s] }, { name: `leg${s}`, parent: 'body', at: J.leg[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.shin[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.foot[s] }]),
  { name: 'tail1', parent: 'body', at: J.tail[0] }, { name: 'tail2', parent: 'tail1', at: J.tail[1] }, ...J.spark.map((at, i) => ({ name: `spark${i + 1}`, parent: 'body', at })),
];

/**
 * The wings from their raised rest: `low` lowers them (degrees; 45 is level), `bend` folds the hand down and in, `back` sweeps them behind (+) or
 * forward (-). flap(u, n, deep) is `n` real beats a clip, `deep` degrees down, the hand lagging.
 */
function wings({ low = 0, bend = 0, back = 0, r = {} } = {}) {
  const out = {}; for (const s of SIDES) { const k = s === 'L' ? 1 : -1; const e = r[s] ?? 0; out[`wing${s}`] = { r: [0, k * (low + e), k * back] }; out[`wing2${s}`] = { r: [0, k * bend, k * 0.6 * back] }; } return out;
}
const flap = (u, n, deep, lag = 0) => { const w = (1 - beat(u, n, lag)) / 2; const w2 = (1 - beat(u, n, lag + 0.09)) / 2; return { ...wings({ low: deep * w, bend: 0.75 * deep * (w2 - w) + 0.1 * deep * w, back: -0.16 * deep * w }) }; };
const rise = (u, n, lag = 0) => 0.5 - 0.5 * beat(u, n, lag - 0.12);   // 1 just after the downstroke, 0 at the top

/** What hangs: the legs (`tuck` draws them up, `b` trails them back) and the tail fan (`lift` raises it, `swing` to the side). */
const hang = (u, { n = 2, g = 1, tuck = 0, b = 0, lift = 0, swing = 0 } = {}) => ({
  legL: { r: [b - 18 * tuck + 3 * g * osc(u, n, 0.1), 0, 0] }, legR: { r: [b - 18 * tuck + 3 * g * osc(u, n, 0.25), 0, 0] }, shinL: { r: [b * 0.6 + 26 * tuck + 4 * g * osc(u, n, 0), 0, 0] }, shinR: { r: [b * 0.3 + 14 * tuck + 3 * g * osc(u, n, 0.15), 0, 0] },
  footL: { r: [b * 0.5 + 12 * tuck, 0, 0] }, footR: { r: [-4 * g * osc(u, n, 0.1), 0, 0] }, tail1: { r: [lift + 3 * g * osc(u, n, 0.05), 0, swing + 2 * g * osc(u, 1)] }, tail2: { r: [lift * 0.7 + 4 * g * osc(u, n, -0.08), 0, swing * 0.7 + 3 * g * osc(u, 1, -0.12)] },
});
const sparks = (u, steps = 16, k = 1) => { const b = Math.floor(u * steps) % steps; return Object.fromEntries([1, 2, 3, 4].map((i) => { const h = hash(b * 3.1 + i * 9.7); return [`spark${i}`, { s: Math.max(1e-3, (h < 0.28 ? 0 : 0.6 + 0.55 * h) * k), r: [0, 50 * (hash(b + i * 4.4) - 0.5), 0] }]; })); };
const crest = (r) => ({ crest: { r: [r, 0, 0] } });

const clips = {
  // it hangs on slow beats, turning its head like a hunter
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const h = rise(u, 4); const look = K(u, [[0, 0], [0.16, 0], [0.21, 24], [0.46, 24], [0.5, -20], [0.78, -20], [0.84, 0]]); const tilt = K(u, [[0, 0], [0.28, 0], [0.32, 9], [0.42, 9], [0.46, 0]]);
      return { root: { p: [0.5 * osc(u, 1), 0.3 * osc(u, 1, 0.25), -0.7 + 1.7 * h] }, body: { r: [2 - 3 * h, 1.2 * osc(u, 1), 1.5 * osc(u, 1, 0.1)] }, chest: { r: [1 - 2 * h, 0, 0], s: [1 + 0.02 * h, 1 + 0.03 * h, 1] }, neck: { r: [-2 + 4 * h, 0, look * 0.4] }, head: { r: [-1 + 2 * h, tilt, look * 0.6] }, jaw: { r: [2, 0, 0] }, ...eyes(blinks(u, [[0.33, 0.36], [0.62, 0.65]])), ...flap(u, 4, 46), ...hang(u, { n: 4 }), ...sparks(u, 32), ...crest(3 * osc(u, 4, 0.2)) };
    },
  },

  // on it comes: tipped into its flight, legs and tail trailing
  walk: {
    seconds: 0.9,
    pose: (t, u) => { const h = rise(u, 2); return { root: { p: [0, 0, -0.4 + 1.4 * h] }, body: { r: [20 - 3 * h, 1.5 * osc(u, 1), 0] }, chest: { r: [4 - 2 * h, 0, 0] }, neck: { r: [-10 + 3 * h, 0, 0] }, head: { r: [-10 + 1 * h, 0, 2 * osc(u, 1)] }, jaw: { r: [2, 0, 0] }, ...eyes(0.12), ...flap(u, 2, 62), ...hang(u, { n: 2, tuck: 0.4, b: 16, lift: 14 }), ...sparks(u, 9), ...crest(8 + 3 * osc(u, 2)) }; },
  },

  // fidget: head right over, one blue eye on you
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.1, 1], [0.8, 1], [0.92, 0]]); const flip = K(u, [[0, 1], [0.46, 1], [0.52, -1], [1, -1]]); const h = rise(u, 3); return { root: { p: [0.4 * on * flip, 0, -0.6 + 1.5 * h] }, body: { r: [2 + 2 * on, 0, 4 * on * flip] }, chest: { r: [2 * on, 0, 4 * on * flip] }, neck: { r: [3 * on, 0, 11 * on * flip] }, head: { r: [2 * on, 24 * on * flip, 15 * on * flip] }, jaw: { r: [2, 0, 0] }, ...eyes(blinks(u, [[0.24, 0.28], [0.48, 0.52], [0.7, 0.74]])), ...flap(u, 3, 46), ...hang(u, { n: 3 }), ...sparks(u, 20) }; },
  },

  // fidget: a scream that sets the whole sky off: wings locked high, every bolt at once
  idle_screech: {
    seconds: 2.4,
    pose: (t, u) => { const g = win(u, 0.04, 0.3, 0.1); const k = win(u, 0.28, 0.78, 0.07); const tr = Math.sin(TAU * 18 * u) * k; const h = rise(u, 3); return { root: { p: [0, 0, -0.6 + 1.4 * h * (1 - k) - 1.0 * g + 1.6 * k] }, body: { r: [2 + 5 * g - 7 * k, 0, 0.6 * tr] }, chest: { r: [5 * g - 7 * k, 0, 0.6 * tr], s: [1 + 0.03 * k, 1 + 0.05 * k, 1] }, neck: { r: [9 * g - 8 * k, 0, 0] }, head: { r: [6 * g - 7 * k, 0, 1.2 * tr] }, jaw: { r: [2 + 27 * k + 2 * tr, 0, 0] }, ...eyes(0.6 * g + 0.2 * k), ...merge(Object.fromEntries(Object.entries(flap(u, 3, 46)).map(([n, q]) => [n, { r: q.r.map((v) => v * (1 - k)) }])), wings({ low: -6 * k + 1.5 * tr, bend: -8 * k, back: 6 * k })), ...hang(u, { n: 3, g: 1 - 0.6 * k, tuck: 0.6 * k, lift: -4 * k }), ...sparks(u, 24, 1 + 0.9 * k), ...crest(-14 * k) }; },
  },

  // fidget: every feather up and a shake, from the head down to the tail
  idle_rouse: {
    seconds: 2.4,
    pose: (t, u) => { const a = win(u, 0.18, 0.5, 0.08); const b = win(u, 0.28, 0.62, 0.08); const c = win(u, 0.4, 0.76, 0.08); const f = (p) => Math.sin(TAU * 14 * u + p); const h = rise(u, 3); return { root: { p: [0, 0, -0.6 + 1.5 * h - 0.6 * b] }, body: { r: [2, 5 * f(1) * b, 0], s: 1 + 0.03 * b }, chest: { r: [0, 5 * f(0.5) * b, 0], s: 1 + 0.05 * b }, neck: { r: [4 * a, 9 * f(0) * a, 0] }, head: { r: [2 * a, 12 * f(-0.6) * a, 0] }, jaw: { r: [2 + 5 * a, 0, 0] }, ...eyes(Math.max(a, 0.5 * b)), ...flap(u, 3, 46), ...merge(hang(u, { n: 3 }), { tail1: { r: [0, 0, 8 * f(1.6) * c] }, tail2: { r: [0, 0, 10 * f(2.2) * c] } }), ...sparks(u, 18, 1 + 0.4 * b), ...crest(-10 * a) }; },
  },

  // battle: it rears up, wings high and back, talons forward
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { root: { p: [0, 1.4 * w, 1.6 * w] }, body: { r: [-14 * w, 0, 0] }, chest: { r: [-5 * w, 0, 0] }, neck: { r: [5 * w, 0, 0] }, head: { r: [12 * w, 0, 0] }, jaw: { r: [2 + 9 * w, 0, 0] }, ...eyes(0.25 * w), ...wings({ low: -10 * w, bend: -10 * w, back: 16 * w }), ...hang(u, { n: 1, g: 0.3, tuck: 1.0 * w, b: -14 * w, lift: 10 * w }), ...sparks(u, 4, 1 + 0.4 * w), ...crest(-8 * w) }; } },

  // battle: down it stoops behind its talons, the wings slamming down; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); return { root: { p: [0, 1.4 * pre - 2.8 * hit, 1.6 * pre - 0.4 * hit] }, body: { r: [-14 * pre + 14 * hit, 0, 0] }, chest: { r: [-5 * pre + 8 * hit, 0, 0] }, neck: { r: [5 * pre + 4 * hit, 0, 0] }, head: { r: [12 * pre - 12 * hit, 0, 0] }, jaw: { r: [2 + 9 * pre + 24 * hit, 0, 0] }, ...eyes(0.2), ...wings({ low: -10 * pre + 66 * hit, bend: -10 * pre + 16 * hit, back: 16 * pre - 14 * hit }), ...hang(u, { n: 1, g: 0.3, tuck: 1.0 * pre + 0.4 * hit, b: -14 * pre - 34 * hit, lift: 10 * pre + 18 * hit }), ...sparks(u, 5, 1.2 + 0.7 * hit), ...crest(-8 * pre + 14 * hit) }; },
  },

  // battle: hit: thrown back, wings open
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { root: { p: [0.5 * sh, 2.0 * k, -0.6 * k] }, body: { r: [-12 * k, 3 * sh, 2 * sh] }, chest: { r: [-4 * k, 0, 3 * sh] }, neck: { r: [-10 * k, 0, 5 * sh] }, head: { r: [-6 * k, 9 * sh, 8 * sh + 6 * k] }, jaw: { r: [2 + 24 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0), ...wings({ low: 28 * k, bend: -14 * k + 6 * sh, back: -12 * k }), ...hang(u, { n: 1, b: -16 * k, lift: -8 * k }), ...sparks(u, 6, 1 + 0.6 * k), ...crest(-14 * k) }; } },

  // battle: a smaller blow, taken behind its wings
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { root: { p: [0, 1.0 * k, -0.7 * k] }, body: { r: [3 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, neck: { r: [4 * k, 0, 0] }, head: { r: [8 * k, 0, 6 * k] }, jaw: { r: [2, 0, 0] }, ...eyes(k), ...wings({ low: 40 * k, bend: 16 * k, back: -40 * k }), ...hang(u, { n: 1, g: 0.3, tuck: 0.7 * k }), ...sparks(u, 4, 1 - 0.4 * k) }; } },

  // battle: knocked out: the wings go slack and it comes down, the sky gone quiet
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return { root: { p: [0.7 * sway, 1.0 * jolt - 1.0 * d, -2.0 * d] }, body: { r: [-8 * jolt + 24 * d, 3 * sway - 5 * d, 0] }, chest: { r: [10 * d, 0, 3 * sway] }, neck: { r: [-8 * jolt - 2 * d, 0, 5 * sway + 6 * d] }, head: { r: [-6 * jolt - 4 * d, 12 * d, 5 * sway + 6 * d] }, jaw: { r: [2 + 18 * jolt + 4 * d, 0, 0] }, ...eyes(Math.max(jolt, d * 1.6)), ...wings({ low: 14 * jolt + 70 * d, bend: 16 * d, back: -6 * d }), ...hang(u, { n: 2, g: 1 - d, tuck: 1.4 * d, b: 0, lift: 46 * d }), ...sparks(u, 14, Math.max(0, 1 - 1.5 * d)), ...crest(8 * d) }; },
  },

  // battle / evolution: it climbs on two great beats and cries out
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const k = K(u, [[0.14, 0], [0.34, 1], [0.86, 1], [1, 0]]); const h = rise(u, 2); return { root: { p: [0, 0, 2.6 * k + 1.0 * h] }, body: { r: [-6 * k, 0, 0] }, chest: { r: [-5 * k, 0, 0], s: [1 + 0.03 * k, 1 + 0.04 * k, 1] }, neck: { r: [-7 * k, 0, 0] }, head: { r: [-5 * k, 0, 1.4 * osc(u, 6) * k] }, jaw: { r: [2 + 26 * k, 0, 0] }, ...eyes(0.2 * k), ...flap(u, 2, 58), ...hang(u, { n: 2, tuck: 0.5 * k, lift: -4 * k }), ...sparks(u, 12, 1 + 0.9 * k), ...crest(-12 * k) }; },
  },

  // sent out: folded round itself, it breaks open like a thunderclap
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.42); const over = win(u, 0.5, 0.98, 0.18); return { root: { p: [0, 0, 1.6 * c + 0.8 * over] }, body: { r: [6 * c - 4 * over, 0, 0] }, chest: { r: [6 * c - 4 * over, 0, 0] }, neck: { r: [6 * c - 6 * over, 0, 0] }, head: { r: [2 * c - 4 * over, 0, 0] }, jaw: { r: [2 + 22 * over, 0, 0] }, ...eyes(u < 0.26 ? 1 : 0), ...wings({ low: 66 * c - 8 * over, bend: 24 * c - 8 * over, back: -44 * c }), ...hang(u, { n: 1, g: 0.4, tuck: 1.2 * c, lift: 12 * c }), ...sparks(u, 9, 0.2 + 1.5 * over + 0.8 * (1 - c)), ...crest(6 * c - 10 * over) }; },
  },

  // recalled: a bow over one swept wing
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { root: { p: [0, 0.3 * k, -0.4 * k] }, body: { r: [9 * k, 0, 0] }, chest: { r: [7 * k, 0, 0] }, neck: { r: [6 * k, 0, 0] }, head: { r: [6 * k, 0, 0] }, jaw: { r: [2, 0, 0] }, ...eyes(k), ...wings({ low: 48 * k, bend: 12 * k, back: -18 * k }), ...hang(u, { n: 1, g: 0.4, tuck: 0.6 * k }), ...sparks(u, 6, 1 - 0.5 * k) }; } },
};

const def = rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });
// free flight: the raised wings come down to level first, then beat
export default withFly(def, { wingRest: [0, 40, 0], up: 34, down: 32, beats: 2, seconds: 1.2, pitch: 26, tuck: 40, tail: ['tail1', 'tail2'] });

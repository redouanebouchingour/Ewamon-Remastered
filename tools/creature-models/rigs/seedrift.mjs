// Seedrift's rig: a dandelion clock afloat. The model is a sculpt (sculpt/seedrift.mjs) with its own skin weights; this file has the skeleton (its pivots) and
// the clips. The ball is body and head in one: it bobs, tips and turns; its down swells and shivers in four quarters round the rim a beat behind; two
// handfuls of feathers flutter, the legs dangle and trail, the seeds drift on their own. It fights with pollen: a green puff under it, folded away until it blows.
// Its fidget is the old one: a big breath in, all its down on end, and out with a puff.
import { EYES, J } from '../sculpt/seedrift.mjs';
import { eyeJoints, eyes } from './glowtent.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, ...eyeJoints(EYES, 'body'), ...['T', 'L', 'R', 'B'].map((k) => ({ name: `fluff${k}`, parent: 'body', at: J.fluff })),
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'body', at: J.arm[s] }, { name: `leg${s}`, parent: 'body', at: J.hip[s] }, { name: `foot${s}`, parent: `leg${s}`, at: J.knee[s] }]),
  ...J.seeds.map((at, i) => ({ name: `seed${i + 1}`, parent: 'root', at })), { name: 'grains', parent: 'root', at: J.grains }, { name: 'puff', parent: 'root', at: J.puff, scale: HIDE },
];
/** The ball: where, how it leans, how full its down stands (`f` 0 at rest). */
const ball = (p, r = [0, 0, 0], f = 0, sq = 0) => ({ body: { p, r, s: [1 + 0.035 * f + 0.05 * sq, 1 + 0.035 * f + 0.05 * sq, 1 + 0.035 * f - 0.07 * sq] } });
/** The down: `f` swells it, `lag` [x, z] leaves it behind, `sh` shivers it. */
const fluff = (u, { f = 0, x = 0, z = 0, sh = 0, g = 1 } = {}) => Object.fromEntries(['T', 'L', 'R', 'B'].map((k, i) => [`fluff${k}`, { p: [x + 0.12 * g * osc(u, 2, i * 0.25) + 0.35 * sh * osc(u, 11, i * 0.3), 0, z + 0.12 * g * osc(u, 2, i * 0.25 + 0.3)], r: [0, 1.4 * g * osc(u, 1, i * 0.25) + 3 * sh * osc(u, 12, i * 0.27), 0], s: 1 + 0.07 * f + 0.014 * g * osc(u, 2, i * 0.22) }]));
/** The wings: `up` degrees raised, `fl` how hard they flutter, `n` how often a clip, `back` swept to the rear. */
const wings = (u, { up = 0, fl = 6, n = 4, back = 0 } = {}) => { const a = up + fl * osc(u, n); return { armL: { r: [0, -a, back] }, armR: { r: [0, a, -back] } }; };
/** The legs: they swing `back`, `apart`, kick by `k`. */
const legs = (u, { back = 0, apart = 0, k = 3, n = 1, tuck = 0 } = {}) => Object.assign({}, ...SIDES.map((s, i) => { const o = i ? -1 : 1; return { [`leg${s}`]: { r: [back + k * osc(u, n, 0.5 * i) - 30 * tuck, -o * apart, 0] }, [`foot${s}`]: { r: [back * 0.7 + k * 1.4 * osc(u, n, 0.5 * i - 0.16) + 55 * tuck, -o * apart * 0.6, 0] } }; }));
/** Seeds and pollen grains drifting; `a` how far, `out` blown away from the middle. */
const seeds = (u, { a = 1, n = 1, out = 0 } = {}) => ({ ...Object.fromEntries(J.seeds.map((at, i) => { const o = Math.sign(at[0]); const z = Math.sign(at[2] - 20); return [`seed${i + 1}`, { p: [0.6 * a * osc(u, n, i * 0.23) + 2.6 * o * out, 0, 1.1 * a * osc(u, n, i * 0.23 + 0.25) + 1.6 * z * out], r: [0, 8 * a * osc(u, n, i * 0.23 + 0.1) + 10 * o * out, 0] }]; })), grains: { p: [0, 0, 0.8 * a * osc(u, n, 0.4)], r: [0, 5 * a * osc(u, n, 0.15), 0], s: 1 + 0.05 * out } });
const puff = (k, z = 0) => ({ puff: { s: k > 0.03 ? [0.3 + 0.7 * k, 0.3 + 0.7 * k, 0.25 + 0.75 * k] : HIDE, p: [0, 0, z] } });

const clips = {
  // afloat: it rises and sinks on the air, looks to one side and the other, its down breathing
  idle: {
    seconds: 4,
    pose: (t, u) => { const z = osc(u, 2); const look = K(u, [[0, 0], [0.15, 0], [0.26, 15], [0.46, 15], [0.58, -13], [0.8, -13], [0.93, 0]]); return merge(ball([0.6 * osc(u, 1), 0, 0.9 + 0.9 * z], [1.6 * osc(u, 2, 0.3), 2.4 * osc(u, 1, 0.1) + 0.2 * look, look], 0.3 * osc(u, 2, 0.4)), fluff(u, { z: -0.35 * osc(u, 2, 0.25) }), eyes('open', blinks(u, [[0.2, 0.235], [0.51, 0.545], [0.86, 0.895], [0.905, 0.94]])), wings(u, { up: 4, fl: 8, n: 6 }), legs(u, { k: 4, n: 2 }), seeds(u)); },
  },
  // blown along: tipped into the wind, legs trailing, wings whirring
  walk: {
    seconds: 0.8,
    pose: (t, u) => merge(ball([0.5 * osc(u, 1), 0, 1.1 + 0.8 * osc(u, 2)], [13 + 2 * osc(u, 2, 0.2), 3 * osc(u, 1), 2 * osc(u, 1, 0.2)]), fluff(u, { z: -0.4 * osc(u, 2, 0.25), g: 1.4 }), eyes(), wings(u, { up: 6, fl: 20, n: 4, back: 14 }), legs(u, { back: 20, k: 9, n: 1 }), seeds(u, { a: 0.7 })),
  },
  // fidget: it drifts nearer and tips right over to look
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.95, 0]]); return merge(ball([1.6 * on, -1.6 * on, 0.9 + 0.6 * osc(u, 2)], [5 * on, 19 * on, 15 * on], 0.4 * on), fluff(u, { x: -0.3 * on }), eyes('open', blinks(u, [[0.34, 0.375], [0.42, 0.455], [0.86, 0.9]])), wings(u, { up: 10 * on, fl: 9, n: 5 }), legs(u, { k: 4, n: 2, apart: 6 * on }), seeds(u)); },
  },
  // fidget: a big breath in, all its down standing on end, then out with a puff of pollen that throws it up in the air
  idle_puff: {
    seconds: 2.4,
    pose: (t, u) => {
      const i = K(u, [[0, 0], [0.36, 1], [0.46, 1.08], [0.52, -0.7], [0.72, 0.1], [1, 0]]); const blow = win(u, 0.46, 0.92, 0.05); const up = K(u, [[0.46, 0], [0.62, 1], [1, 0]]); const sh = win(u, 0.5, 0.8, 0.05);
      return merge(ball([0, 0, 0.9 - 0.6 * Math.max(0, i) + 3.4 * up], [0, 3 * osc(u, 2) * up, 0], 1.6 * i), fluff(u, { f: 1.5 * i, sh: 0.8 * sh }), eyes(u > 0.24 && u < 0.5 ? 'shut' : u > 0.54 && u < 0.86 ? 'happy' : 'open'), wings(u, { up: 24 * Math.max(0, i), fl: 6 + 16 * up, n: 9 }), legs(u, { apart: 14 * Math.max(0, i) + 10 * up, k: 4, n: 2 }), seeds(u, { out: up }), puff(blow * (1 - 0.5 * smooth((u - 0.6) / 0.3)), 0.8 * up));
    },
  },
  // battle: it draws back and fills up
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(ball([0, 1.8 * w, 0.9 + 1.4 * w], [-12 * w, 0, -5 * w], 1.5 * w), fluff(u, { f: 1.3 * w }), eyes('open', 0.35 * w), wings(u, { up: 30 * w, fl: 5, n: 3, back: -14 * w }), legs(u, { back: 16 * w, k: 2 }), seeds(u, { a: 0.4 })); } },
  // battle: a head-first swoop, all wind; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.22, 0]]); const hit = K(u, [[0.08, 0], [0.38, 1], [0.6, 1], [1, 0]]); return merge(ball([0, 1.8 * pre - 3.8 * hit, 0.9 + 1.4 * pre - 0.4 * hit], [-12 * pre + 16 * hit, 0, 0], 1.5 * pre - 0.7 * hit, -0.5 * hit), fluff(u, { f: 1.3 * pre + 0.9 * hit, sh: hit }), eyes('open', 0.4), wings(u, { up: 30 * pre - 8 * hit, fl: 8, n: 3, back: -14 * pre + 34 * hit }), legs(u, { back: 16 * pre + 38 * hit, k: 2 }), seeds(u, { a: 0.4, out: 1.3 * hit }), puff(0.9 * win(u, 0.24, 0.94, 0.14))); },
  },
  // battle: hit: squashed, down flying, eyes screwed shut
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.45]]); const q = shake(u, 5); return merge(ball([0.7 * q, 1.4 * k, 0.6], [-13 * k, 6 * q, 5 * q], 0, 1.4 * k), fluff(u, { f: 1.1 * k, sh: k }), eyes(u > 0.06 ? 'shut' : 'open'), wings(u, { up: 38 * k, fl: 8, n: 4 }), legs(u, { apart: 20 * k, back: -14 * k, k: 6 }), seeds(u, { out: 0.8 * k })); } },
  // battle: a flinch behind its wings
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.38, 1], [0.6, 1], [1, 0]]); return merge(ball([0, 1.0 * k, 0.9 - 0.3 * k], [-6 * k, 0, 8 * k], -0.8 * k), fluff(u, { f: -0.6 * k }), eyes(k > 0.4 ? 'shut' : 'open'), wings(u, { up: 10 * k, fl: 4, n: 2, back: -36 * k }), legs(u, { k: 2, tuck: 0.5 * k }), seeds(u, { a: 0.5 })); } },
  // battle: out of wind: it sinks like a tuft on a still day and settles on the ground, legs folded under
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const j = win(u, 0, 0.22, 0.06); const d = smooth((u - 0.16) / 0.62); const w = Math.sin(TAU * 1.5 * u) * (1 - d); return merge(ball([1.3 * w, 0, 0.9 + 0.8 * j - 11.6 * d], [-8 * j - 4 * d, 7 * w + 8 * d, 4 * w], -0.4 * d, 0.7 * d), fluff(u, { f: 0.9 * j - 0.3 * d, sh: j, g: 1 - d }), eyes(u > 0.06 ? 'shut' : 'open'), wings(u, { up: 24 * j - 34 * d, fl: 4 * (1 - d), n: 4 }), { legL: { r: [-78 * d, -14 * d, 0] }, legR: { r: [-78 * d, 14 * d, 0] }, footL: { r: [-8 * d, 0, 0] }, footR: { r: [-8 * d, 0, 0] } }, seeds(u, { a: 1 - 0.7 * d }), Object.fromEntries([1, 2].map((i) => [`seed${i}`, { p: [0, 0, -5 * d] }]))); },
  },
  // battle / evolution: up in the air with a puff, once round, everything flying
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const g = win(u, 0, 0.2, 0.09); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.14) / 0.74)))); return merge(ball([0, 0, 0.9 - 0.9 * g + 5.4 * h], [-6 * h, 11 * osc(u, 1.5) * h, 12 * osc(u, 1) * h], 0.8 * h, 0.8 * g), fluff(u, { f: 1.2 * h, sh: 0.5 * h }), eyes(h > 0.3 ? 'happy' : 'open'), wings(u, { up: 26 * h, fl: 24 * h, n: 6 }), legs(u, { apart: 16 * h, k: 16 * h, n: 3 }), seeds(u, { out: 1.2 * h }), puff(win(u, 0.14, 0.86, 0.12))); },
  },
  // sent out: it falls in like a ball and bursts open
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.16) / 0.4); const over = win(u, 0.44, 0.98, 0.18); return merge(ball([0, 0, 0.9 + 4.6 * c], [10 * c, 0, 26 * c], -1.8 * c + 1.2 * over), fluff(u, { f: -1.6 * c + 1.5 * over, sh: 0.6 * over }), eyes(u < 0.3 ? 'shut' : over > 0.5 ? 'happy' : 'open'), wings(u, { up: 30 * over, fl: 10, n: 3, back: -30 * c }), legs(u, { tuck: 0.8 * c, apart: 10 * over }), seeds(u, { out: over - 0.8 * c })); } },
  // recalled: a nod, wings waving, and off
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.36); return merge(ball([0, 0, 0.9 + 1.0 * k], [11 * k, 0, 0], -0.4 * k), fluff(u, { f: 0.3 * k }), eyes(k > 0.4 ? 'happy' : 'open'), wings(u, { up: 26 * k, fl: 16 * k, n: 3 }), legs(u, { back: 12 * k, k: 3 }), seeds(u)); } },
};

export default rigDef({ joints, clips });

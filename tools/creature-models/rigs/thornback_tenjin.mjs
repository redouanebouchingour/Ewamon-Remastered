// Thornback Tenjin's rig: the bark bear in its heavenly form. The model is a sculpt (sculpt/thornback_tenjin.mjs) with its own skin
// weights; this file has the skeleton (its pivots) and the clips. Everything about it is heavy and slow: feet planted by IK, great
// arms posed by direction. The leaves live: the mantle in three parts, the tuft, the train down the back a chain of three, the loose
// leaves drifting; both heart-stones beat, and the halo hangs behind the antlers.
import { HEAD, J } from '../sculpt/thornback_tenjin.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';

const SIDES = ['L', 'R'];
const trains = ['train1', 'train2', 'train3'];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
  ]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [HEAD.pitch, s === 'L' ? -15 : 15, 0] })), ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })),
  { name: 'tuft', parent: 'head', at: J.tuft },
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `man${s}`, parent: 'chest', at: J.man[s] },
  ]),
  { name: 'manB', parent: 'chest', at: J.manB }, ...trains.map((n, i) => ({ name: n, parent: i === 0 ? 'chest' : trains[i - 1], at: J.train[i] })),
  { name: 'heart', parent: 'chest', at: J.heart }, { name: 'heartB', parent: 'chest', at: J.heartB }, { name: 'halo', parent: 'chest', at: J.halo },
  { name: 'loose1', parent: 'root', at: [0, 0, 20] }, { name: 'loose2', parent: 'root', at: [0, 0, 20] },
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const ARMS = {
  down: [[0.8, -0.6, -0.35], [0.15, -0.95, 0.15]],   // fainted: the hands lie on the floor, not in it
  cocked: [[0.95, 0.4, 0.35], [0.3, -0.45, 0.95]],
  swipe: [[0.35, -1, -0.25], [-0.45, -1, -0.35]],
  block: [[0.7, -0.75, -0.1], [-0.6, -0.6, 0.55]],
  high: [[0.95, -0.1, 0.55], [0.25, -0.25, 1]],
  wide: [[1, 0.05, 0.05], [0.8, -0.35, 0.35]],
  low: [[0.6, -0.2, -1], [0.05, -0.65, -0.8]],
  slam: [[0.55, -0.8, -0.55], [-0.1, -0.8, -0.65]],
  heart: [[0.6, -0.65, -0.55], [-0.95, -0.55, 0.42]],
};
const { arm, arms } = armPoser(J, ARMS);
const ears = (a, b = a) => ({ earL: { r: [a, 0, 0] }, earR: { r: [b, 0, 0] } });

/** Wind in the leaves: `g` how strong, `back` how far everything streams behind, `puff` the mantle standing up. */
function leaves(u, { g = 1, back = 0, cycles = 2, puff = 0, swing = 0 } = {}) {
  const o = (c, p) => osc(u, c, p); const c1 = cycles / 2 === Math.floor(cycles / 2) ? cycles / 2 : cycles;
  return {
    manL: { r: [2 * g * o(cycles, 0) + back * 0.4, -2 * g * o(cycles, 0.2) - puff, 1.5 * g * o(c1, 0.1)] }, manR: { r: [2 * g * o(cycles, 0.5) + back * 0.4, 2 * g * o(cycles, 0.7) + puff, -1.5 * g * o(c1, 0.6)] },
    manB: { r: [2 * g * o(cycles, 0.3) + back * 0.5 + puff, 0, g * o(c1, 0)] }, tuft: { r: [3 * g * o(cycles, 0.15) - back * 0.8 + puff * 0.4, 2.5 * g * o(c1, 0.3), 0] },
    ...merge(wave(trains, u, { cycles: c1, lag: 0.13, amp: [1.4 * g, 0, 3 * g], grow: 0.35 }), Object.fromEntries(trains.map((n, i) => [n, { r: [(Math.abs(back) + 0.7 * puff) * (0.4 + 0.25 * i), 0, swing * (0.6 + 0.3 * i)] }]))),
    halo: { p: [0, 0, 0.3 * o(c1, 0.1)], r: [1.4 * g * o(c1, 0.3), 1.6 * g * o(c1, 0), 0] },
    loose1: { p: [0.8 * o(c1, 0), 0.6 * o(c1, 0.25), 0.9 * o(cycles, 0)], r: [0, 5 * o(c1, 0.1), 5 * o(c1, 0.2)] }, loose2: { p: [0.8 * o(c1, 0.5), 0.6 * o(c1, 0.75), 0.9 * o(cycles, 0.5)], r: [0, 5 * o(c1, 0.6), 5 * o(c1, 0.7)] },
  };
}
/** Both stones beat twice, close together, `n` times a clip: lub-dub. */
const beat = (u, n, a = 0.07) => { const x = (((u * n) % 1) + 1) % 1; const b = Math.max(0, 1 - Math.abs(x - 0.1) / 0.09) + 0.6 * Math.max(0, 1 - Math.abs(x - 0.34) / 0.1); return { heart: { s: 1 + a * b }, heartB: { s: 1 + a * b } }; };

const clips = {
  // a slow giant: long breaths, the leaves stirring, the stones beating
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 1); const look = K(u, [[0, 0], [0.16, 0], [0.3, 11], [0.48, 11], [0.62, -10], [0.82, -10], [0.94, 0]]);
      return {
        ...stance([0.5 * osc(u, 1, 0.1), 0.2 * osc(u, 1, 0.25), -0.35 - 0.25 * osc(u, 1, 0.25)], [0, 0.5 * osc(u, 1, 0.1), 0]), body: { r: [0.8 * br, -0.6 * osc(u, 1, 0.1), 1.0 * osc(u, 1, 0.2)] }, chest: { r: [-1.8 * osc(u, 1, 0.08), 0, look * 0.12], s: [1 + 0.016 * br, 1 + 0.026 * br, 1 + 0.006 * br] },
        head: { r: [1.6 * osc(u, 1, 0.3), look * 0.2, look] }, jaw: { r: [0.6 + 0.6 * osc(u, 1, 0.4), 0, 0] }, ...eyes(blinks(u, [[0.38, 0.42], [0.86, 0.9]])), ...ears(-10 * win(u, 0.64, 0.7, 0.025), -10 * win(u, 0.22, 0.28, 0.025)),
        ...arm('L', u, [[0, 'guard']], [0.02 * br, 0, 0.04 * osc(u, 1, 0.12)]), ...arm('R', u, [[0, 'guard']], [0.02 * br, 0, 0.04 * osc(u, 1, 0.2)]), ...leaves(u), ...beat(u, 4),
      };
    },
  },

  // a ponderous walk, rolling from side to side, the train dragging after
  walk: {
    seconds: 0.96,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.6; const A = 3.5; const x = (s === 'L' ? -1 : 1) * 1.1; const y0 = -(s === 'L' ? -0.7 : 0.7);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.4 * smooth((q - 0.8) / 0.2)], r: [-8 * smooth(1 - q / 0.14) + 14 * smooth((q - 0.76) / 0.24), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x * (1 - 0.4 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.4 * (1 - q) + 2.1 * Math.sin(Math.PI * q)], r: [K(q, [[0, 14], [0.35, 20], [0.8, -6], [1, -8]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([1.3 * osc(u, 1, 0.04), -0.2, -0.75 + 0.4 * osc(u, 2, -0.05)], [3, 3.6 * s, 2.5 * s], { L: foot('L'), R: foot('R') }), body: { r: [3, -2.4 * s, -2.5 * s] }, chest: { r: [3, -1 * s, -5 * s] }, head: { r: [-6 + 1.4 * osc(u, 2, 0.1), 1.5 * s, 5 * s] }, jaw: { r: [1, 0, 0] }, ...eyes(0.05), ...ears(-4),
        ...arm('L', u, [[0, 'guard']], [0, -0.34 * s, 0.05 * osc(u, 2, 0.2)]), ...arm('R', u, [[0, 'guard']], [0, 0.34 * s, 0.05 * osc(u, 2, 0.3)]), ...leaves(u, { g: 1.4, back: 6, swing: -4 * s }), ...beat(u, 1),
      };
    },
  },

  // fidget: the great head comes slowly round, ears first
  idle_look: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.24, 1], [0.72, 1], [0.94, 0]]); const e = win(u, 0.04, 0.7, 0.08);
      return {
        ...stance([0.7 * on, -0.3 * on, -0.35 - 0.3 * on + 0.12 * osc(u, 1)]), body: { r: [1 * on, 0, 4 * on] }, chest: { r: [2 * on, 0, 7 * on] }, head: { r: [4 * on, 6 * on, 19 * on] }, jaw: { r: [0.6, 0, 0] }, ...eyes(blinks(u, [[0.34, 0.38], [0.88, 0.92]])), ...ears(-6 * e, -16 * e),
        ...arms(0, [[0, 'guard']], [0, -0.05 * on, 0]), ...leaves(u), ...beat(u, 3),
      };
    },
  },

  // fidget: a paw over the stone on its breast, eyes closed: it listens to the heartbeat, and every leaf listens too
  idle_heartbeat: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.95, 0]]); const x = (((u * 4) % 1) + 1) % 1; const b = Math.max(0, 1 - Math.abs(x - 0.14) / 0.12) * win(u, 0.2, 0.8, 0.06);
      return {
        ...stance([0, 0, -0.35 - 0.5 * on]), body: { r: [2 * on, 0, 0] }, chest: { r: [3 * on, 0, 0], s: [1 + 0.012 * b, 1 + 0.02 * b, 1] }, head: { r: [11 * on, -3 * on, -4 * on] }, jaw: { r: [0.5, 0, 0] }, ...eyes(1.1 * on), ...ears(-5 * on),
        ...arm('R', u, [[0, 'guard'], [0.2, 'heart'], [0.78, 'heart'], [0.96, 'guard']]), ...arm('L', u, [[0, 'guard']], [0, 0, 0.03 * on]), ...leaves(u, { g: 1 - 0.4 * on, puff: 7 * b, cycles: 2 }), ...beat(u, 4, 0.07 + 0.14 * on),
      };
    },
  },

  // fidget: a long stretch, both arms up to the light, a yawn, and the leaves shaken out
  idle_stretch: {
    seconds: 3.2,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.26, 1], [0.6, 1], [0.76, 0]]); const y = win(u, 0.22, 0.62, 0.12); const sh = osc(u, 14) * win(u, 0.76, 0.96, 0.05);
      return {
        ...stance([0.2 * sh, 0.2 * on, -0.35 + 0.35 * on - 0.3 * win(u, 0.74, 0.98, 0.08)]), body: { r: [-4 * on, 0, 1.5 * sh] }, chest: { r: [-7 * on, 0, 3 * sh], s: [1 + 0.02 * on, 1 + 0.03 * on, 1] }, head: { r: [-9 * on, 4 * sh, 5 * sh] }, jaw: { r: [24 * y, 0, 0] }, ...eyes(1.1 * on), ...ears(-14 * on),
        ...arms(u, [[0, 'guard'], [0.26, 'high'], [0.6, 'high'], [0.8, 'guard']], [0, 0, 0.04 * sh]), ...leaves(u, { g: 1 + 2 * Math.abs(sh), cycles: 2, puff: 8 * on }), ...beat(u, 3, 0.09),
      };
    },
  },

  // battle: rears back, one great paw lifted
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([0.8 * w, 1.2 * w, -0.35 - 0.7 * w], [0, 0, -4 * w]), body: { r: [-4 * w, 0, -9 * w] }, chest: { r: [-4 * w, 0, -16 * w] }, head: { r: [6 * w, 0, 25 * w] }, jaw: { r: [6 * w, 0, 0] }, ...eyes(0.4 * w), ...ears(-14 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'block']]), ...leaves(u, { g: 0.4, cycles: 1, back: -5 * w }), ...beat(u, 1, 0.12) };
    },
  },

  // battle: the swipe, down and across with everything it weighs; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 36 * hit - 25 * pre;
      return {
        ...stance([0.8 * pre - 0.4 * hit, 1.2 * pre - 2.6 * hit, -0.35 - 0.7 * pre - 1.4 * hit], [4 * hit, 0, 0], { R: { p: [0, -3.2 * step, 1.1 * air], r: [-9 * air, 0, 0] } }), body: { r: [6 * hit - 4 * pre, 0, 0.35 * tw] }, chest: { r: [8 * hit - 4 * pre, 0, 0.65 * tw] }, head: { r: [-11 * hit + 6 * pre, 0, -0.85 * tw] }, jaw: { r: [6 * pre + 24 * hit, 0, 0] }, ...eyes(0.35), ...ears(-18),
        ...arm('R', u, [[0, 'cocked'], [0.1, 'cocked'], [0.38, 'swipe'], [0.62, 'swipe'], [1, 'guard']]), ...arm('L', u, [[0, 'block'], [0.38, 'wide'], [0.62, 'wide'], [1, 'guard']]), handR: { s: 1 + 0.14 * hit }, ...leaves(u, { g: 0.6, cycles: 1, back: 13 * hit, puff: 5 * hit }), ...beat(u, 1, 0.12),
      };
    },
  },

  // battle: hit: it rocks on its heels, leaves flying
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.5 * sh, 1.4 * k, -0.35 - 0.9 * k], [-3 * k, 0, 2 * sh]), body: { r: [-6 * k, 2 * sh, 0] }, chest: { r: [-6 * k, 0, 4 * sh - 6 * k] }, head: { r: [-12 * k, 5 * sh, 6 * sh + 6 * k] }, jaw: { r: [18 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0), ...ears(-24 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]),
        ...merge(leaves(u, { g: 1.6, back: -10 * k, puff: 9 * k }), { loose1: { p: [2.4 * k, 1.5 * k, 2 * k] }, loose2: { p: [3 * k, 2 * k, -1 * k] } }), heart: { s: 1 - 0.1 * k }, heartB: { s: 1 - 0.1 * k },
      };
    },
  },

  // battle: a smaller blow, taken on the thorns of both forearms
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.0 * k, -0.35 - 0.9 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [8 * k, 0, 0] }, jaw: { r: [0.6, 0, 0] }, ...eyes(0.8 * k), ...ears(-10 * k), ...arms(k, [[0, 'guard'], [1, 'block']]), ...leaves(u, { g: 0.7, cycles: 1, back: -5 * k, puff: 5 * k }), ...beat(u, 1) };
    },
  },

  // battle: knocked out: it sways like a felled tree, goes down on its forearms and the stones dim down
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([1.0 * sway, 1.0 * jolt + 0.6 * d, -0.35 - 2.9 * d], [2 * d, 3.5 * sway - 3 * d, 0], { R: { p: [-0.6 * d, 1.2 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.6 * d, -0.4 * d, 0], r: [0, 0, 8 * d] } }), body: { r: [-5 * jolt + 10 * d, 0, 0] }, chest: { r: [-5 * jolt + 14 * d, -3 * d, 4 * sway] }, head: { r: [-11 * jolt + 16 * d, 9 * d, 6 * sway] }, jaw: { r: [14 * jolt + 4 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)), ...ears(-14 * jolt + 14 * d),
        ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'down']]), ...merge(leaves(u, { g: 1 - d, back: -6 * jolt }), { manL: { r: [0, 5 * d, 0] }, manR: { r: [0, -5 * d, 0] }, tuft: { r: [14 * d, 0, 0] }, halo: { p: [0, 0, -3.4 * d], r: [-8 * d, 12 * d, 0] }, loose1: { p: [0, 0, -7 * d] }, loose2: { p: [0, 0, -5 * d] } }), heart: { s: 1 - 0.14 * d }, heartB: { s: 1 - 0.14 * d },
      };
    },
  },

  // battle / evolution: arms flung up, a roar out of the forest, every leaf on end
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr = Math.sin(TAU * 6 * u) * k;
      return {
        ...stance([0.1 * tr, 0, -0.35 - 1.2 * g - 0.1 * k]), body: { r: [4 * g - 4 * k, 0, 0.5 * tr] }, chest: { r: [7 * g - 8 * k, 0, 0.7 * tr], s: [1 + 0.03 * k, 1 + 0.04 * k, 1] }, head: { r: [8 * g - 11 * k, 0, 1.2 * tr] }, jaw: { r: [27 * k + 2 * tr, 0, 0] }, ...eyes(0.6 * g + 0.2 * k), ...ears(-12 * k), ...arms(u, [[0, 'guard'], [0.18, 'low'], [0.36, 'high'], [0.84, 'high'], [1, 'guard']]),
        ...merge(leaves(u, { g: 1.5, cycles: 3, puff: 13 * k }), { halo: { s: 1 + 0.1 * k }, loose1: { p: [1.5 * k, 0, 3 * k] }, loose2: { p: [2 * k, 0, 4 * k] } }), ...beat(u, 3, 0.18),
      };
    },
  },

  // sent out: comes down on all fours with a thud and rises, leaves settling after
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return {
        ...stance([0, -0.4 * c, -0.35 - 2.6 * c + 0.3 * over]), body: { r: [9 * c - 2 * over, 0, 0] }, chest: { r: [12 * c - 4 * over, 0, 0] }, head: { r: [-2 * c - 4 * over, 0, 0] }, jaw: { r: [1 + 8 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0), ...ears(-14 * c), ...arms(u, [[0, 'slam'], [0.3, 'slam'], [0.8, 'guard']]),
        ...merge(leaves(u, { g: 0.8, cycles: 1, back: 4 * c, puff: 14 * c }), { halo: { s: Math.max(1e-3, smooth(u / 0.45) * (1 + 0.08 * over)) }, loose1: { p: [0, 0, 5 * c] }, loose2: { p: [0, 0, 7 * c] } }), ...beat(u, 1, 0.12),
      };
    },
  },

  // recalled: a paw to the heart and a slow bow
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return { ...stance([0, 0.3 * k, -0.35 - 0.4 * k]), body: { r: [5 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, head: { r: [10 * k, 0, 0] }, jaw: { r: [0.6, 0, 0] }, ...eyes(k), ...ears(-5 * k), ...arm('R', u, [[0, 'guard'], [0.5, 'heart']]), ...arm('L', u, [[0, 'guard']], [0.05 * k, 0, 0]), ...leaves(u, { g: 0.6, cycles: 1, back: -3 * k }), ...beat(u, 1, 0.12) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

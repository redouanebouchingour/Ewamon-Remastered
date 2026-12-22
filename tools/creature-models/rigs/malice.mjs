// Malice's rig: the gleeful little ghost. The model is a sculpt (sculpt/malice.mjs) with its own skin weights; this file has the skeleton (its
// pivots) and the clips. It floats: no feet, the tail a chain of six that rows it along, the lick of its head four links that lag behind every
// move, soft noodle arms posed by direction, the core beating in its belly. The face is light and changes by swapping parts: the laughing
// crescents, round startled eyes, eyes squeezed shut, the grin and the open laugh, the ones not in use shrunk away. It keeps the old fidgets:
// the head that spins right round, and the cackle.
import { J, LICK_JOINTS, TAIL_JOINTS } from '../sculpt/malice.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { armPoser } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const licks = Array.from({ length: LICK_JOINTS }, (_, i) => `lick${i + 1}`);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: J.body }, { name: 'head', parent: 'body', at: J.head }, { name: 'core', parent: 'body', at: J.core },
  ...SIDES.flatMap((s) => [{ name: `glee${s}`, parent: 'head', at: J.eye[s] }, { name: `eye${s}`, parent: 'head', at: J.eye[s], scale: HIDE }, { name: `shut${s}`, parent: 'head', at: J.eye[s], scale: HIDE }]),
  { name: 'grin', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'body', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
  ...licks.map((n, i) => ({ name: n, parent: i === 0 ? 'head' : licks[i - 1], at: J.lick[i] })),
];

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const ARMS = {
  boo: [[0.8, -0.65, 0.35], [0.0, -0.8, 0.75]],            // both mitts up beside the face
  poke: [[0.35, -1, 0.0], [-0.15, -1, 0.0]],
  cocked: [[0.95, 0.35, 0.2], [0.45, -0.3, 0.85]],
  up: [[0.8, -0.1, 0.65], [0.35, -0.1, 1]],
  hide: [[0.6, -0.85, 0.25], [-0.75, -0.45, 0.75]],        // over its eyes
  belly: [[0.75, -0.65, -0.5], [-0.8, -0.6, -0.1]],        // holding its sides
  wide: [[1, 0, 0.15], [0.85, -0.2, 0.55]],
  back: [[0.75, 0.7, -0.25], [0.5, 0.75, -0.35]],
  low: [[0.65, -0.1, -0.85], [0.35, -0.25, -0.95]],
};
const { arm, arms } = armPoser(J, ARMS);

/** The face: eyes 'glee' (crescents), 'round' (startled) or 'shut' (squeezed); `o` how far the laugh opens; `k` stretches the crescents. */
const face = (kind = 'glee', o = 0, k = 1) => ({
  gleeL: { s: kind === 'glee' ? [1, 1, k] : HIDE }, gleeR: { s: kind === 'glee' ? [1, 1, k] : HIDE }, eyeL: { s: kind === 'round' ? k : HIDE }, eyeR: { s: kind === 'round' ? k : HIDE }, shutL: { s: kind === 'shut' ? 1 : HIDE }, shutR: { s: kind === 'shut' ? 1 : HIDE },
  grin: { s: o > 0.15 ? HIDE : 1 }, mouth: { s: o > 0.15 ? [0.62 + 0.38 * o, 1, 0.3 + 0.75 * o] : HIDE },
});
const tail = (u, { amp = 9, cycles = 1, back = 0, curl = 0 } = {}) => merge(wave(tails, u, { cycles, lag: 0.12, amp: [amp * 0.4, amp * 0.3, amp], grow: 0.16 }), Object.fromEntries(tails.map((n, i) => [n, { r: [back * (0.6 + 0.12 * i), curl * (0.4 + 0.2 * i), 0] }])));
const lick = (u, { amp = 6, cycles = 2, back = 0, side = 0 } = {}) => merge(wave(licks, u, { cycles, lag: 0.13, amp: [amp * 0.5, amp, 0], grow: 0.25 }), Object.fromEntries(licks.map((n) => [n, { r: [-back, side, 0] }])));
const core = (u, beats, a = 0.07, s = 1) => { const b = Math.max(0, osc(u, beats)) ** 2; return { core: { s: [s * (1 + a * b), 1 + 1.6 * a * b, s * (1 + a * b)] } }; };
const hover = (u, cycles = 2, a = 1.1) => a * (0.5 + 0.5 * osc(u, cycles, -0.1));
/** Squash and stretch of the whole drop: k > 0 stretches. */
const jelly = (k) => ({ s: [1 - 0.5 * k, 1 - 0.5 * k, 1 + k] });

const clips = {
  // bobbing on the spot, up to something: it looks one way, then the other, and its grin never leaves you
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.16, 0], [0.26, 14], [0.46, 14], [0.58, -12], [0.8, -12], [0.92, 0]]); const b = 1 - 0.85 * Math.max(win(u, 0.3, 0.35, 0.02), win(u, 0.84, 0.89, 0.02));
      return {
        body: { p: [0.5 * osc(u, 1), 0, hover(u)], r: [2 * osc(u, 2, 0.2), 3 * osc(u, 1), 2 * osc(u, 1, 0.4)], ...jelly(0.018 * osc(u, 2, 0.15)) }, head: { r: [2 * osc(u, 2, 0.4), look * 0.45, look * 0.8] }, ...face('glee', 0, b), ...core(u, 4),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.16 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.16 * osc(u, 2, 0.45)]), handL: { r: [10 * osc(u, 2, -0.1), 0, 0] }, handR: { r: [10 * osc(u, 2, 0.25), 0, 0] }, ...tail(u), ...lick(u),
      };
    },
  },

  // gliding along leaning into it, arms trailing, the tail rowing
  walk: {
    seconds: 0.8,
    pose: (t, u) => ({
      body: { p: [0, 0, hover(u, 1, 1.2)], r: [15, 4 * osc(u, 1), 4 * osc(u, 1, 0.25)] }, head: { r: [-12 + 2 * osc(u, 1, 0.3), -3 * osc(u, 1), -3 * osc(u, 1)] }, ...face('glee'), ...core(u, 2),
      ...arm('L', u, [[0, 'back']], [0, 0, 0.16 * osc(u, 1)]), ...arm('R', u, [[0, 'back']], [0, 0, 0.16 * osc(u, 1, 0.4)]), ...tail(u, { amp: 12, back: 12 }), ...lick(u, { cycles: 1, amp: 7, back: 10 }),
    }),
  },

  // fidget: oh? The eyes pop round and it leans right over to see
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); const r = u > 0.1 && u < 0.8;
      return {
        body: { p: [0.8 * on, 0, hover(u, 1) + 0.6 * on], r: [3 * on, 9 * on, 7 * on] }, head: { r: [2 * on, 13 * on, 20 * on] }, ...face(r ? 'round' : 'glee', 0, r ? smooth((u - 0.1) / 0.06) * (1 - 0.9 * win(u, 0.5, 0.55, 0.02)) + 0.02 : 1), ...core(u, 3),
        ...arm('L', on, [[0, 'guard'], [1, 'wide']]), ...arm('R', on, [[0, 'guard'], [1, 'boo']]), ...tail(u), ...lick(u, { side: -5 * on }),
      };
    },
  },

  // fidget: the head turns right round on its neck, the body not at all, and it is very proud of that
  idle_spin: {
    seconds: 2.2,
    pose: (t, u) => {
      const pre = win(u, 0.02, 0.24, 0.1); const a = 360 * K(u, [[0.18, 0], [0.62, 1]]); const mid = win(u, 0.2, 0.64, 0.1); const ta = win(u, 0.62, 0.94, 0.08);
      return {
        body: { p: [0, 0, hover(u, 1) + 0.5 * ta], r: [0, 0, 10 * pre - 5 * mid], ...jelly(0.05 * mid) }, head: { p: [0, 0, 0.8 * mid], r: [-4 * ta, 0, a - 16 * pre * (u < 0.2 ? 1 : 0)] }, ...face('glee', ta > 0.3 ? 0.8 : 0), ...core(u, 4),
        ...arms(u, [[0, 'guard'], [0.6, 'guard'], [0.72, 'up'], [0.88, 'up'], [1, 'guard']]), ...tail(u, { cycles: 2 }), ...lick(u, { side: -13 * mid }),
      };
    },
  },

  // fidget: a cackle, holding its belly, bouncing on the air
  idle_cackle: {
    seconds: 1.8,
    pose: (t, u) => {
      const on = win(u, 0.06, 0.9, 0.1); const b = Math.abs(osc(u, 4)) * on;
      return {
        body: { p: [0, 0, hover(u, 1) + 1.1 * b], r: [-9 * on, 5 * osc(u, 4) * on, 0], ...jelly(0.05 * b - 0.02 * on) }, head: { r: [-8 * on + 8 * b, 7 * osc(u, 4, 0.1) * on, 0] }, ...face('glee', on > 0.3 ? 0.45 + 0.55 * b : 0), ...core(u, 8, 0.12),
        ...arms(u, [[0, 'guard'], [0.16, 'belly'], [0.84, 'belly'], [1, 'guard']], [0, 0, 0.12 * b]), ...tail(u, { cycles: 2, amp: 11 }), ...lick(u, { cycles: 4, amp: 7 }),
      };
    },
  },

  // battle: it sucks itself in and up, one mitt behind its head
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { body: { p: [0, 1.4 * w, 1.0 * w], r: [-10 * w, 0, -13 * w], ...jelly(0.07 * w) }, head: { r: [5 * w, 0, 16 * w] }, ...face('glee', 0, 1 - 0.35 * w), ...core(u, 1, 0, 1 + 0.16 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'boo']]), ...tail(u, { amp: 3, back: -9 * w }), ...lick(u, { amp: 2, back: -6 * w }) };
    },
  },

  // battle: BOO, mitt and all; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]);
      return {
        body: { p: [0, 1.4 * pre - 3.4 * hit, 1.0 * pre + 0.2 * hit], r: [-10 * pre + 20 * hit, 0, -13 * pre + 15 * hit], ...jelly(0.07 * pre + 0.04 * hit) }, head: { r: [5 * pre - 19 * hit, 0, 16 * pre - 11 * hit], s: 1 + 0.08 * hit }, ...face('glee', hit), ...core(u, 2, 0.1, 1.16 + 0.1 * hit),
        ...arm('R', u, [[0, 'cocked'], [0.1, 'cocked'], [0.38, 'poke'], [0.62, 'poke'], [1, 'guard']]), ...arm('L', u, [[0, 'boo'], [0.38, 'back'], [0.62, 'back'], [1, 'guard']]), handR: { s: 1 + 0.35 * hit }, ...tail(u, { amp: 3, back: -9 * pre + 17 * hit }), ...lick(u, { amp: 3, back: 15 * hit - 6 * pre }),
      };
    },
  },

  // battle: hit: it wobbles like a pudding, eyes screwed shut
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { body: { p: [0.6 * sh, 1.8 * k, 0.4], r: [-15 * k, 6 * sh, 6 * sh], ...jelly(-0.08 * k + 0.06 * sh) }, head: { r: [-9 * k, 9 * sh, 7 * sh] }, ...face(u > 0.05 ? 'shut' : 'glee', 0.6 * k), ...core(u, 3, 0.2, 1 - 0.25 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]), ...tail(u, { cycles: 2, amp: 10, back: -14 * k }), ...lick(u, { cycles: 3, amp: 10, back: -10 * k }) };
    },
  },

  // battle: a smaller blow: both mitts over its eyes
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { body: { p: [0, 1.2 * k, 0], r: [4 * k, 0, 0], ...jelly(-0.05 * k) }, head: { r: [4 * k, 0, 0] }, ...face(k > 0.4 ? 'shut' : 'glee'), ...core(u, 1, 0, 1 - 0.12 * k), ...arms(k, [[0, 'guard'], [1, 'hide']]), ...tail(u, { amp: 3, back: -8 * k }), ...lick(u, { amp: 3, back: -5 * k }) };
    },
  },

  // battle: knocked out: the light goes low, it slumps over its own tail like a sock
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        body: { p: [0, 1.0 * jolt + 0.4 * d, 0.7 * (1 - d)], r: [-10 * jolt + 14 * d, 7 * sway - 11 * d, 5 * sway], ...jelly(0.05 * jolt - 0.1 * d) }, head: { r: [-8 * jolt + 3 * d, -10 * d, 7 * sway] }, ...face(u > 0.05 ? 'shut' : 'glee', 0.8 * jolt), ...core(u, 3, 0.1 * (1 - d), 1 - 0.5 * d),
        ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'low']]), ...tail(u, { amp: 9 * (1 - d) }), ...lick(u, { amp: 6 * (1 - d), back: -9 * d, side: 13 * d }),
      };
    },
  },

  // battle / evolution: a loop of glee: up it goes, mitts in the air, laughing its head off
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.24, 0.12); const k = K(u, [[0.14, 0], [0.34, 1], [0.84, 1], [1, 0]]);
      return { body: { p: [0, 0, 3.0 * k], r: [6 * g - 6 * k, 7 * osc(u, 2) * k, 360 * smooth((u - 0.2) / 0.6)], ...jelly(-0.1 * g + 0.07 * k) }, head: { r: [5 * g - 6 * k, 0, 0] }, ...face('glee', k), ...core(u, 4, 0.2 * k, 1 + 0.15 * k), ...arms(u, [[0, 'guard'], [0.16, 'low'], [0.34, 'up'], [0.84, 'up'], [1, 'guard']]), ...tail(u, { cycles: 2, amp: 12 }), ...lick(u, { cycles: 2, amp: 9, side: -8 * k }) };
    },
  },

  // sent out: it pops up out of a puddle of itself
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.16) / 0.42); const over = win(u, 0.5, 0.98, 0.18);
      return { body: { p: [0, 0, -1.0 * c + 0.9 * over], r: [9 * c - 5 * over, 0, 0], ...jelly(-0.24 * c + 0.09 * over) }, head: { r: [-2 * c - 6 * over, 0, 0] }, ...face(u < 0.24 ? 'shut' : 'glee', over), ...core(u, 2, 0.1, 1 - 0.3 * c + 0.12 * over), ...arms(u, [[0, 'low'], [0.26, 'low'], [0.6, 'boo'], [0.76, 'boo'], [1, 'guard']]), ...tail(u, { amp: 6, back: 5 * c }), ...lick(u, { amp: 6, back: 8 * c - 6 * over }) };
    },
  },

  // recalled: a wave, and it thins out upwards
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = smooth(u / 0.7);
      return { body: { p: [0, 0, 0.8 * k], r: [-3 * k, 0, 0], ...jelly(0.09 * k) }, head: { r: [2 * k, 6 * k, 0] }, ...face('glee', 0.7 * k), ...core(u, 1), ...arm('L', u, [[0, 'guard'], [0.5, 'up']], [0.3 * osc(u, 2) * k, 0, 0]), ...arm('R', u, [[0, 'guard'], [0.5, 'belly']]), ...tail(u, { amp: 6 }), ...lick(u, { amp: 5 }) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

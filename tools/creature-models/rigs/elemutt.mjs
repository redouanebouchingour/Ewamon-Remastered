// Elemutt's rig: the pup of the four elements. The model is a sculpt (sculpt/elemutt.mjs) with its own skin weights; this file
// has the skeleton (its pivots) and the clips. Feet planted by IK, arms posed by direction: it moves like a small, very
// earnest bender. The face swaps parts: eyes, shut (∪) and happy (∩) lines, the smile and the open mouth, each on a joint, the
// ones not in use shrunk away.
import { EYES, J, TAIL_JOINTS } from '../sculpt/elemutt.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/pose.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const eyeRot = (s) => [EYES[s].pitch, 0, -EYES[s].yaw];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
  ]),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) },
    { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `ear${s}a`, parent: 'head', at: J.ear[s] }, { name: `ear${s}b`, parent: `ear${s}a`, at: [J.ear[s][0] * 1.72, -0.3, 30.6] },
  ]),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  { name: 'bun', parent: 'head', at: J.bun },
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));

/** [upper arm, forearm] directions for the left arm; the right mirrors x. Short arms, a big head: hands stay below the chin or wide of it. */
const ARMS = {
  push: [[0.35, -0.95, -0.1], [-0.05, -1, 0.05]],      // an air palm straight out
  cocked: [[0.75, 0.6, -0.35], [0.2, -0.75, -0.1]],
  circle: [[0.6, -0.75, -0.25], [-0.45, -0.75, -0.35]], // hands round a ball of air before the belly
  up: [[0.75, -0.25, 0.6], [0.5, -0.1, 0.9]],
  wide: [[1, -0.1, 0.1], [0.9, -0.2, 0.4]],
  low: [[0.75, -0.05, -0.8], [0.45, -0.3, -0.9]],
  block: [[0.6, -0.8, 0.0], [-0.35, -0.75, 0.55]],
};
const { arm, arms } = armPoser(J, ARMS);

/** The face: eyes open (`blink` 0..1 squashes them shut), 'shut' or 'happy'; the mouth open by `o`. */
function face(kind = 'open', blink = 0, o = 0) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null;
  const e = line ? HIDE : [1, 1, 1 - 0.75 * blink];
  return {
    eyeL: { s: e }, eyeR: { s: e }, shutL: { s: line === 'shut' ? 1 : HIDE }, shutR: { s: line === 'shut' ? 1 : HIDE }, happyL: { s: line === 'happy' ? 1 : HIDE }, happyR: { s: line === 'happy' ? 1 : HIDE },
    smile: { s: o > 0.15 ? HIDE : 1 }, mouth: { s: o > 0.15 ? [0.7 + 0.3 * o, 1, 0.35 + 0.7 * o] : HIDE },
  };
}
/** Ears by lift (+ flung up and out) and swing; the tips trail. */
const ears = (lift, swing = 0, lag = lift) => ({ earLa: { r: [swing, -lift, 0] }, earRa: { r: [swing, lift, 0] }, earLb: { r: [swing * 0.6, -lag, 0] }, earRb: { r: [swing * 0.6, lag, 0] } });
const wag = (u, { amp = 7, cycles = 2, lift = 0 } = {}) => merge(wave(tails, u, { cycles, amp: [0, 0, amp], lag: 0.1, grow: 0.25 }), { tail1: { r: [lift, 0, 0] } });
const bun = (u, cycles = 2, a = 1) => ({ bun: { r: [2 * a * osc(u, cycles, 0.1), 2 * a * osc(u, cycles, 0.35), 0], s: [1 - 0.012 * a * osc(u, cycles), 1 - 0.012 * a * osc(u, cycles), 1 + 0.02 * a * osc(u, cycles)] } });

const clips = {
  // the bender's stance: hands floating up and down in turn as if resting on the air
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.25, 14], [0.46, 14], [0.57, -12], [0.8, -12], [0.92, 0]]);
      return {
        ...stance([0.45 * osc(u, 1), 0.2 * osc(u, 1, 0.25), -0.25 - 0.22 * osc(u, 2, 0.25)], [0, 1.0 * osc(u, 1), 0]),
        body: { r: [0.6 * br, -0.8 * osc(u, 1), 1.6 * osc(u, 1, 0.1)] }, chest: { r: [-1.2 * osc(u, 2, 0.1), 0, look * 0.12], s: [1 + 0.014 * br, 1 + 0.02 * br, 1] },
        head: { r: [1.5 * osc(u, 2, 0.4), look * 0.3, look] }, ...face('open', blinks(u, [[0.3, 0.34], [0.84, 0.87], [0.89, 0.92]])),
        ...ears(2 * osc(u, 2, 0.2), 0, 4 * osc(u, 2, 0.05)), ...bun(u),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.13 * osc(u, 1, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.13 * osc(u, 1, 0.6)]), ...wag(u),
      };
    },
  },

  // a bouncy trot on short legs, arms pumping, ears flapping
  walk: {
    seconds: 0.6,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.54; const A = 2.9; const x = (s === 'L' ? -1 : 1) * 1.5; const y0 = -(s === 'L' ? -0.5 : 0.5);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.6 * smooth((q - 0.75) / 0.25)], r: [-10 * smooth(1 - q / 0.16) + 20 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down);
        return { p: [x * (1 - 0.2 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.6 * (1 - q) + 2.0 * Math.sin(Math.PI * q)], r: [K(q, [[0, 20], [0.35, 28], [0.8, -8], [1, -10]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([0.55 * osc(u, 1, 0.02), -0.2, -0.45 + 0.4 * osc(u, 2, -0.05)], [3, 2.6 * s, 3 * s], { L: foot('L'), R: foot('R') }),
        body: { r: [3, -2 * s, -3 * s] }, chest: { r: [2, 0, -5 * s] }, head: { r: [-5 + 1.8 * osc(u, 2, 0.1), 2 * s, 5 * s] }, ...face('open'), ...ears(7 * osc(u, 2, 0.15) - 2, 5, 12 * osc(u, 2, -0.02)), ...bun(u, 2, 1.8),
        ...arm('L', u, [[0, 'low']], [0, -0.75 * s - 0.2, 0.2]), ...arm('R', u, [[0, 'low']], [0, 0.75 * s - 0.2, 0.2]), ...wag(u, { cycles: 1, amp: 9, lift: 8 }),
      };
    },
  },

  // fidget: a curious look, head tipped to one side, one ear up
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return {
        ...stance([0.5 * on, -0.2 * on, -0.25 - 0.2 * on + 0.12 * osc(u, 2)]), body: { r: [2 * on, 0, 4 * on] }, chest: { r: [2 * on, 0, 6 * on] }, head: { r: [2 * on, 15 * on, 20 * on] },
        ...face('open', blinks(u, [[0.4, 0.44], [0.47, 0.51], [0.88, 0.92]])), ...merge(ears(0, 0, 3 * osc(u, 2)), { earRa: { r: [0, 26 * on, 0] }, earRb: { r: [0, 14 * on, 0] } }), ...bun(u),
        ...arms(0, [[0, 'guard']], [0, -0.1 * on, -0.12 * on]), ...wag(u, { amp: 7 + 5 * on, cycles: 3 }),
      };
    },
  },

  // fidget: a happy wag, the whole rear swinging with it
  idle_wag: {
    seconds: 1.6,
    pose: (t, u) => {
      const on = win(u, 0.05, 0.92, 0.1); const hop = Math.max(0, osc(u, 4, -0.1)) * on;
      return {
        ...stance([0.4 * osc(u, 4) * on, 0, -0.25 - 0.35 * on + 0.35 * hop]), body: { r: [2 * on, 0, 6 * osc(u, 4) * on] }, chest: { r: [-3 * on, 0, -5 * osc(u, 4) * on] }, head: { r: [-6 * on, 6 * osc(u, 2) * on, 0] },
        ...face(on > 0.4 ? 'happy' : 'open', 0, on > 0.4 ? 0.7 : 0), ...ears(9 * hop, 0, 16 * hop), ...bun(u, 4, 1.6), ...arms(u, [[0, 'guard'], [0.16, 'low'], [0.84, 'low'], [1, 'guard']], [0, -0.35 * on, 0.25 * hop]), ...wag(u, { cycles: 4, amp: 7 + 11 * on, lift: 12 * on }),
      };
    },
  },

  // fidget: a wet-dog shake from the ears down, the bun wobbling
  idle_shake: {
    seconds: 1.4,
    pose: (t, u) => {
      const on = win(u, 0.1, 0.75, 0.08); const sh = osc(u, 7) * on; const sl = osc(u, 7, -0.12) * on;
      return {
        ...stance([0, 0, -0.25 - 0.4 * on]), body: { r: [2 * on, 0, -5 * sh] }, chest: { r: [0, 0, 4 * sl] }, head: { r: [3 * on, 7 * sh, 20 * sh] }, ...face(on > 0.3 ? 'shut' : 'open', blinks(u, [[0.82, 0.9]])),
        earLa: { r: [0, -30 * on + 14 * sl, 0] }, earRa: { r: [0, 30 * on + 14 * sl, 0] }, earLb: { r: [0, -16 * on + 18 * sl, 0] }, earRb: { r: [0, 16 * on + 18 * sl, 0] }, bun: { r: [8 * sl, 11 * sl, 0] },
        ...arms(on, [[0, 'guard'], [1, 'low']]), ...wave(tails, u, { cycles: 7, amp: [0, 0, 12 * on], lag: 0.14 }),
      };
    },
  },

  // fidget: it bends a little ball of air round and round before its belly, very serious, then lets it go
  idle_bend: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.7, 1], [0.92, 0]]); const c = win(u, 0.14, 0.68, 0.08); const out = win(u, 0.68, 0.84, 0.05); const a = TAU * 3 * u;
      const sway = (k) => [0.12 * c * Math.sin(a + k), 0.1 * c * Math.sin(a + k), 0.34 * c * Math.cos(a + k)];
      return {
        ...stance([0.5 * c * Math.sin(a), 0, -0.25 - 0.8 * c + 0.3 * out]), body: { r: [2 * c, 0, 3 * c * Math.sin(a)] }, chest: { r: [3 * c - 4 * out, 0, 4 * c * Math.sin(a - 0.5)] }, head: { r: [7 * c - 6 * out, 3 * c * Math.sin(a), 0] },
        ...face(out > 0.4 ? 'happy' : 'open', 0.4 * c, out > 0.4 ? 0.6 : 0), ...ears(5 * osc(u, 6) * c + 16 * out, 0, 24 * out), ...bun(u, 3),
        ...arm('L', u, [[0, 'guard'], [0.16, 'circle'], [0.68, 'circle'], [0.76, 'push'], [0.82, 'push'], [0.96, 'guard']], sway(0)), ...arm('R', u, [[0, 'guard'], [0.16, 'circle'], [0.68, 'circle'], [0.76, 'push'], [0.82, 'push'], [0.96, 'guard']], sway(Math.PI)), ...wag(u, { cycles: 3, lift: 8 * on }),
      };
    },
  },

  // battle: drops into its stance, one palm drawn back
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return {
        ...stance([0.5 * w, 0.9 * w, -0.25 - 0.95 * w], [0, 0, -5 * w]), body: { r: [2 * w, 0, -10 * w] }, chest: { r: [3 * w, 0, -16 * w] }, head: { r: [2 * w, 0, 25 * w] }, ...face('open', 0.35 * w), ...ears(-5 * w, 8 * w), ...bun(u, 1),
        ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'circle']]), ...wag(u, { cycles: 1, amp: 4, lift: 16 * w }),
      };
    },
  },

  // battle: a palm of air, its whole weight behind it; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 34 * hit - 26 * pre;
      return {
        ...stance([0.5 * pre, 0.9 * pre - 2.2 * hit, -0.25 - 0.95 * pre - 0.7 * hit], [6 * hit, 0, 0], { R: { p: [0, -2.8 * step, 1.1 * air], r: [-10 * air, 0, 0] } }),
        body: { r: [5 * hit + 2 * pre, 0, 0.35 * tw] }, chest: { r: [4 * hit + 3 * pre, 0, 0.65 * tw] }, head: { r: [-9 * hit, 0, -0.85 * tw] }, ...face('open', 0.3, hit), ...ears(20 * hit, 14 * hit, 26 * hit), bun: { r: [12 * hit, 0, 0] },
        ...arm('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.38, 'push'], [0.62, 'push'], [1, 'guard']]), ...arm('L', u, [[0, 'circle'], [0.36, 'cocked'], [0.62, 'cocked'], [1, 'guard']]), handR: { s: 1 + 0.18 * hit }, ...wag(u, { cycles: 1, amp: 4, lift: 14 }),
      };
    },
  },

  // battle: hit: eyes screwed shut, a yelp, ears and arms flung up
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.4 * sh, 1.1 * k, -0.25 - 0.8 * k], [-4 * k, 0, 2 * sh]), body: { r: [-7 * k, 3 * sh, 0] }, chest: { r: [-5 * k, 0, 4 * sh] }, head: { r: [-13 * k, 7 * sh, 6 * sh + 5 * k] }, ...face(u > 0.06 ? 'shut' : 'open', 0, k * 0.9),
        ...ears(34 * k, 0, 24 * k), bun: { r: [-10 * k, 8 * sh, 0] }, ...arms(k, [[0, 'guard'], [1, 'wide']]), ...wag(u, { cycles: 2, amp: 5, lift: -14 * k }),
      };
    },
  },

  // battle: a smaller blow, both paws up
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return {
        ...stance([0, 0.8 * k, -0.25 - 0.8 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [6 * k, 0, 4 * k] }, ...face(k > 0.4 ? 'shut' : 'open'), ...ears(-7 * k, 6 * k), ...bun(u, 1, 2),
        ...arms(k, [[0, 'guard'], [1, 'block']]), ...wag(u, { cycles: 1, amp: 3, lift: -10 * k }),
      };
    },
  },

  // battle: knocked out: it wobbles, sits down on its heels and nods off, ears hanging
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.7 * sway, 0.8 * jolt + 0.6 * d, -0.25 - 2.9 * d], [2 * d, 3 * sway - 3 * d, 0], { L: { p: [0.7 * d, -0.4 * d, 0], r: [0, 0, 10 * d] }, R: { p: [-0.7 * d, -0.2 * d, 0], r: [0, 0, -10 * d] } }),
        body: { r: [-6 * jolt + 6 * d, 0, 0] }, chest: { r: [-5 * jolt + 8 * d, -3 * d, 4 * sway] }, head: { r: [-10 * jolt + 15 * d, 12 * d, 6 * sway] }, ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt), ...ears(24 * jolt - 7 * d, 10 * d), bun: { r: [14 * d - 8 * jolt, 8 * d, 0] },
        ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'low']]), ...wag(u, { cycles: 1, amp: 5 * (1 - d), lift: -12 * d }),
      };
    },
  },

  // battle / evolution: a hop of joy with both paws in the air
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]);
      const f = (s) => ({ p: [s === 'L' ? 0.4 * h : -0.4 * h, -0.6 * h, 3.4 * h], r: [24 * h, 0, 0] });
      return {
        ...stance([0, 0, -0.25 - 0.8 * g + 3.9 * h], [0, 4 * osc(u, 1), 0], { L: f('L'), R: f('R') }), body: { r: [4 * g - 4 * k, 0, 0] }, chest: { r: [4 * g - 6 * k, 0, 0] }, head: { r: [5 * g - 8 * k, 6 * osc(u, 2) * k, 0] }, ...face(k > 0.3 ? 'happy' : 'open', 0, k),
        ...ears(24 * h, 0, 30 * h - 14 * g), bun: { r: [0, 0, 0], s: [1 - 0.06 * h, 1 - 0.06 * h, 1 + 0.1 * h] }, ...arms(u, [[0, 'guard'], [0.14, 'low'], [0.36, 'up'], [0.82, 'up'], [1, 'guard']]), ...wag(u, { cycles: 4, amp: 13, lift: 14 * k }),
      };
    },
  },

  // sent out: plops down in a crouch and pops up smiling
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.4); const over = win(u, 0.5, 0.98, 0.16);
      return {
        ...stance([0, -0.2 * c, -0.25 - 2.4 * c + 0.35 * over]), body: { r: [7 * c - 2 * over, 0, 0], s: [1 + 0.04 * c, 1 + 0.04 * c, 1 - 0.06 * c + 0.03 * over] }, chest: { r: [6 * c - 4 * over, 0, 0] }, head: { r: [8 * c - 6 * over, 0, 0] }, ...face(u < 0.3 ? 'shut' : over > 0.5 ? 'happy' : 'open', 0, over * 0.7),
        ...ears(14 * over - 6 * c, 0, 22 * over), ...bun(u, 1, 3), ...arms(u, [[0, 'low'], [0.3, 'low'], [0.62, 'up'], [1, 'guard']]), ...wag(u, { cycles: 2, amp: 9 }),
      };
    },
  },

  // recalled: palms together in a bow
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return {
        ...stance([0, 0.2 * k, -0.25 - 0.3 * k]), body: { r: [7 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, head: { r: [9 * k, 0, 0] }, ...face(k > 0.4 ? 'happy' : 'open'), ...ears(-4 * k, 7 * k), ...bun(u, 1),
        ...arms(u, [[0, 'guard'], [0.5, 'circle']], [-0.1 * k, 0, 0.1 * k]), ...wag(u, { cycles: 2, amp: 9 }),
      };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

// Nettlewisp's rig: a forest cat on two feet, half creature and half undergrowth. The model is a sculpt (sculpt/nettlewisp.mjs) with its own skin
// weights; this file has the skeleton (its pivots) and the clips. The feet are planted by IK, the arms go through named poses, and all that grows on it
// follows after: the cloak's hem in four parts, vines off the elbows and the hip, the twig tail in four links with its torch of leaves, the lights that
// pulse, the loose leaves adrift. The face swaps parts: eyes, shut and happy lines, the w and the open mouth. It keeps its cat's fidgets: batting at
// a drifting leaf, and the ear that twitches a leaf off.
import { EYES, J, LEG, TAIL_JOINTS } from '../sculpt/nettlewisp.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (axes) => euler([0, 1, 2].map((i) => axes.map((a) => a[i])));
const both2 = (fn) => Object.assign({}, ...SIDES.map((s) => fn(s, s === 'L' ? 1 : -1)));
/** The eyes: 'open' (`blink` 0..1 squashes them, `wide` their size), or the drawn 'shut' / 'happy' line; what is not in use is shrunk away. */
const eyes = (kind = 'open', blink = 0, wide = 1) => { const l = kind !== 'open' ? kind : blink > 0.7 ? 'shut' : null; return both2((s) => ({ [`eye${s}`]: { s: l ? HIDE : [wide, wide, wide * (1 - 0.75 * blink)] }, [`shut${s}`]: { s: l === 'shut' ? 1 : HIDE }, [`happy${s}`]: { s: l === 'happy' ? 1 : HIDE } })); };
/** One lip line `shut` and one open mouth `mouth`, open by `o`. */
const lips = (shut, o = 0) => ({ [shut]: { s: o > 0.12 ? HIDE : 1 }, mouth: { s: o > 0.12 ? [0.6 + 0.4 * o, 1, 0.3 + 0.75 * o] : HIDE } });
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: LEG[s].hip }, { name: `shin${s}`, parent: `leg${s}`, at: LEG[s].knee }, { name: `foot${s}`, parent: `shin${s}`, at: LEG[s].ankle },
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(EYES[s].axes) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], scale: HIDE }, { name: `ear${s}`, parent: 'head', at: J.ear[s] },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `vine${s}`, parent: `fore${s}`, at: J.vine[s] },
  ]),
  { name: 'w', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  ...['F', 'B', 'L', 'R'].map((k) => ({ name: `cloak${k}`, parent: 'chest', at: J[`cloak${k}`] })), { name: 'trail', parent: 'body', at: J.trail }, { name: 'glow', parent: 'chest', at: J.glow },
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })), { name: 'tuft', parent: tails[TAIL_JOINTS - 1], at: J.tuft }, { name: 'drift', parent: 'root', at: J.drift },
];
const stance = planted(LEG);
/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const { arm, arms } = armPoser(J, {
  up: [[0.85, -0.3, 0.6], [0.35, -0.4, 1]], bat: [[0.5, -0.9, 0.35], [0.05, -0.9, 0.55]], cocked: [[0.8, 0.1, 0.3], [0.5, -0.5, 0.8]], swipe: [[0.3, -1, -0.05], [-0.35, -0.9, -0.15]], wide: [[1, -0.1, 0.05], [0.85, -0.4, 0.2]],
  hug: [[0.6, -0.75, -0.55], [-0.7, -0.7, 0.35]], limp: [[0.55, -0.35, -0.85], [0.35, -0.75, -0.35]], back: [[0.75, 0.45, -0.6], [0.55, 0.1, -0.7]], chin: [[0.5, -0.7, -0.45], [-0.45, -0.55, 0.8]],
});
/** All that hangs and grows: `sw` sway to its left, `back` streaming behind, `puff` standing off, `g` the breeze. */
function growth(u, { sw = 0, back = 0, puff = 0, g = 1, n = 2, wag = 7, lift = 0, glow = 0 } = {}) {
  const o = (c, p) => osc(u, c, p);
  return {
    cloakF: { r: [-puff + 1.5 * g * o(n, 0.2) + back * 0.25, sw * 0.4, 0] }, cloakB: { r: [puff + back * 0.9 + 2 * g * o(n, 0.7), sw * 0.4, 0] }, cloakL: { r: [back * 0.5, -puff + sw * 0.5 + 1.8 * g * o(n, 0.45), 0] }, cloakR: { r: [back * 0.5, puff + sw * 0.5 + 1.8 * g * o(n, 0.95), 0] },
    vineL: { r: [back * 1.2 + 4 * g * o(n, 0.3), sw - puff * 0.7 + 3 * g * o(n, 0.05), 0] }, vineR: { r: [back * 1.2 + 4 * g * o(n, 0.8), sw + puff * 0.7 + 3 * g * o(n, 0.55), 0] }, trail: { r: [lift * 0.3 + 1.5 * g * o(n, 0.1), sw * 0.6, 4 * g * o(1, 0.2)] },
    ...merge(wave(tails, u, { cycles: 1, lag: 0.12, amp: [1, wag * 0.35, wag], grow: 0.1 }), { tail1: { r: [lift, 0, 0] }, tail2: { r: [lift * 0.4, 0, 0] } }), tuft: { r: [2 * g * o(n, 0.4) + back * 0.4, 4 * g * o(1, 0.6) + sw, 0], s: 1 + 0.015 * o(n, 0.2) + puff * 0.008 },
    glow: { s: 1 + 0.07 * (0.5 + 0.5 * o(2, 0.1)) + glow }, drift: { p: [0.8 * o(1, 0.1), 0.6 * o(1, 0.4), 1.0 * o(1, 0.25)], r: [0, 2.5 * o(1, 0.05), 9 * o(1, 0) + sw * 0.5] },
  };
}
const ears = (l = 0, r = l, tilt = 0) => ({ earL: { r: [l, tilt - l * 0.4, 0] }, earR: { r: [r, -tilt + r * 0.4, 0] } });
const paws = (a, b = a) => ({ handL: { r: [a, 0, 0] }, handR: { r: [b, 0, 0] } });

const clips = {
  // standing at its ease, smug; the head goes to one side, then the other, an ear flicks, the lights breathe
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const b = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.26, 15], [0.46, 15], [0.57, -12], [0.8, -12], [0.92, 0]]); const fl = win(u, 0.3, 0.34, 0.015) + win(u, 0.36, 0.4, 0.015);
      return { ...stance([0.45 * osc(u, 1), 0, -0.2 - 0.1 * b], [0, 0.8 * osc(u, 1), 0]), body: { r: [0, 0, 1.2 * osc(u, 1, 0.2)] }, chest: { r: [0.8 * b, 0, look * 0.15], s: [1 + 0.012 * b, 1 + 0.012 * b, 1 + 0.014 * b] }, head: { r: [1.4 * osc(u, 2, 0.3), look * 0.35, look * 0.8] }, ...eyes('open', blinks(u, [[0.19, 0.225], [0.5, 0.535], [0.87, 0.905]])), ...lips('w'), ...ears(-14 * fl, 2 * b), ...arm('L', u, [[0, 'guard']], [0, 0, 0.05 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.05 * osc(u, 2, 0.35)]), ...paws(4 * osc(u, 2, 0.4)), ...growth(u) };
    },
  },

  // a rolling little stride, the cloak swishing, the torch of a tail nodding behind
  walk: {
    seconds: 0.72,
    pose: (t, u) => {
      const foot = (v0) => { const v = ((v0 % 1) + 1) % 1; const A = 2.5; if (v < 0.55) { const q = v / 0.55; return { p: [0, A * (2 * q - 1), 0.5 * smooth((q - 0.8) / 0.2)], r: [12 * smooth((q - 0.7) / 0.3) - 8 * smooth(1 - q / 0.2), 0, 0] }; } const q = (v - 0.55) / 0.45; return { p: [0, A * (1 - 2 * smooth(q)), 0.5 * (1 - q) + 1.7 * Math.sin(Math.PI * q)], r: [K(q, [[0, 12], [0.4, 18], [1, -8]]), 0, 0] }; };
      const s = osc(u, 1, 0.05);
      return { ...stance([0.5 * s, 0, -0.5 + 0.3 * osc(u, 2, 0.1)], [3, 2.4 * s, 0], { L: foot(u), R: foot(u + 0.5) }), body: { r: [0, 0, 5 * osc(u, 1, 0.3)] }, chest: { r: [2, -2 * s, -7 * osc(u, 1, 0.3)] }, head: { r: [-4 + 1.8 * osc(u, 2, 0.3), -1.6 * s, 2 * osc(u, 1, 0.3)] }, ...eyes(), ...lips('w'), ...ears(-4 + 3 * osc(u, 2, 0.2)), ...arm('L', 0.5 + 0.5 * osc(u, 1, 0.3), [[0, 'back'], [1, 'guard']], [0, -0.1, 0]), ...arm('R', 0.5 - 0.5 * osc(u, 1, 0.3), [[0, 'back'], [1, 'guard']], [0, -0.1, 0]), ...paws(6), ...growth(u, { back: 8, g: 1.5, wag: 9, lift: 5, sw: 3 * s }) };
    },
  },

  // fidget: it peers round, leaning, chin on a paw
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]);
      return { ...stance([1.2 * on, -0.3 * on, -0.3 - 0.5 * on], [3 * on, 3 * on, 0]), body: { r: [0, 0, 4 * on] }, chest: { r: [3 * on, 2 * on, 7 * on] }, head: { r: [0, 11 * on, 17 * on] }, ...eyes('open', 0.35 * on + blinks(u, [[0.5, 0.54]])), ...lips('w'), ...ears(-6 * on, 5 * on), ...arm('L', on, [[0, 'guard'], [1, 'back']]), ...arm('R', on, [[0, 'guard'], [1, 'chin']]), ...paws(0, 10 * on), ...growth(u, { sw: 4 * on, wag: 9 }) };
    },
  },

  // fidget: a leaf drifts by, and it is a cat after all: pat, pat
  idle_bat: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = win(u, 0.06, 0.9, 0.12); const h = Math.max(win(u, 0.28, 0.42, 0.06), win(u, 0.46, 0.6, 0.06), win(u, 0.64, 0.78, 0.06)); const mad = win(u, 0.7, 0.96, 0.06);
      return { ...stance([0.9 * on, -0.6 * on, -0.6 * on + 0.4 * h], [2 * on, 2 * on, 0]), body: { r: [0, 0, -5 * on] }, chest: { r: [2 * on, 0, -8 * on + 6 * h] }, head: { r: [-5 * on, 4 * on, 12 * on - 3 * h] }, ...eyes(mad > 0.5 ? 'happy' : 'open', 0, 1 + 0.07 * on), ...lips('w', mad > 0.5 ? 0.6 : 0), ...ears(8 * on), ...armBlend(on, h), ...arm('R', on, [[0, 'guard'], [1, 'hug']]), ...paws(-14 * on + 34 * h, 0), ...growth(u, { sw: -3 * on, wag: 12, puff: 2 * on }) };
    },
  },

  // fidget: an itch: one ear twitches and twitches; it shakes its head and leaves fly
  idle_twitch: {
    seconds: 2.2,
    pose: (t, u) => {
      const tw = win(u, 0.06, 0.34, 0.03) * osc(u, 14); const sh = win(u, 0.4, 0.8, 0.07); const a = osc(u, 11) * sh;
      return { ...stance([0, 0.3 * sh, -0.2 - 0.6 * sh], [2 * sh, 0, 0]), body: { r: [0, 0, 2 * osc(u, 11, -0.1) * sh] }, chest: { r: [3 * sh, 0, -4 * osc(u, 11, -0.05) * sh] }, head: { r: [3 * sh, 8 * win(u, 0.04, 0.38, 0.05), 17 * a] }, ...eyes(sh > 0.3 ? 'shut' : 'open', 0.5 * Math.max(0, tw)), ...lips('w'), ...ears(-16 * tw - 8 * sh, -8 * sh, 5 * a), ...arms(sh, [[0, 'guard'], [1, 'wide']], [0, 0, -0.3]), ...paws(6 * sh), ...growth(u, { sw: 7 * osc(u, 11, -0.12) * sh, puff: 14 * sh, g: 1 + sh, wag: 10 }) };
    },
  },

  // battle: a crouch, one paw back, everything on it bristling
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0, 1.4 * w, -1.3 * w], [2 * w, 0, -5 * w]), chest: { r: [3 * w, 0, -16 * w] }, head: { r: [-2 * w, 0, 18 * w] }, ...eyes('open', 0.45 * w), ...lips('w'), ...ears(-18 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']], [0, 0.2 * w, 0]), ...arm('L', u, [[0, 'guard'], [0.85, 'hug']]), ...paws(0, -20 * w), ...growth(u, { puff: 9 * w, back: -5 * w, wag: 3, lift: 10 * w, glow: 0.15 * w }) }; },
  },

  // battle: a swipe with a pawful of thorns; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.22, 0]]); const hit = K(u, [[0.08, 0], [0.38, 1], [0.62, 1], [1, 0]]); const st = K(u, [[0.05, 0], [0.34, 1], [0.66, 1], [1, 0]]);
      return { ...stance([0, 1.4 * pre - 2.6 * hit, -1.3 * pre - 0.6 * hit], [2 * pre + 7 * hit, 0, -5 * pre + 6 * hit], { R: { p: [0, -2.6 * st, 1.2 * Math.sin(Math.PI * st)] } }), chest: { r: [3 * pre + 4 * hit, 0, -16 * pre + 22 * hit] }, head: { r: [-2 * pre - 9 * hit, 0, 18 * pre - 20 * hit] }, ...eyes('open', 0.25), ...lips('w', hit), ...ears(-18), ...arm('R', u, [[0, 'cocked'], [0.12, 'cocked'], [0.38, 'swipe'], [0.62, 'swipe'], [1, 'guard']]), ...arm('L', u, [[0, 'hug'], [0.38, 'back'], [0.62, 'back'], [1, 'guard']]), ...paws(0, -20 * pre + 30 * hit), ...growth(u, { puff: 9 * pre, back: 16 * hit - 5 * pre, sw: -7 * hit, wag: 4, lift: 8, glow: 0.2 * hit }) };
    },
  },

  // battle: hit: rocked back on its heels, eyes shut, leaves flying
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stance([0.4 * sh, 1.6 * k, -0.7 * k], [-7 * k, 3 * sh, 3 * sh]), chest: { r: [-6 * k, 0, 4 * sh] }, head: { r: [-6 * k, 7 * sh, 7 * sh] }, ...eyes(u > 0.05 ? 'shut' : 'open'), ...lips('w', 0.8 * k), ...ears(-24 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]), ...paws(-18 * k), ...growth(u, { puff: 14 * k, back: -8 * k, sw: 5 * sh, n: 3, glow: -0.3 * k }) }; },
  },

  // battle: a smaller blow: it ducks into its own moss
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 1.0 * k, -1.1 * k], [1 * k, 0, 5 * k]), chest: { r: [4 * k, 0, 0] }, head: { r: [3 * k, 0, 4 * k], p: [0, 0, -0.8 * k] }, ...eyes('open', 0.95 * k), ...lips('w'), ...ears(-20 * k), ...arms(k, [[0, 'guard'], [1, 'hug']]), ...paws(0), ...growth(u, { puff: 8 * k, back: -4 * k, wag: 4, glow: -0.15 * k }) }; },
  },

  // battle: knocked out: it sits down in a heap of leaves and the lights go dim
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.55); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const f = (k) => ({ p: [0.8 * k * d, -2.2 * d, 0], r: [-10 * d, 0, 14 * k * d] });
      return { ...stance([0.5 * sway, 0.8 * jolt + 0.8 * d, -3.0 * d], [-4 * jolt - 2 * d, 3 * sway - 2 * d, 0], { L: f(1), R: f(-1) }), chest: { r: [-4 * jolt + 8 * d, 0, 3 * sway] }, head: { r: [-5 * jolt + 9 * d, 9 * d + 4 * sway, -5 * d] }, ...eyes(u > 0.05 ? 'shut' : 'open'), ...lips('w', 0.8 * jolt), ...ears(-12 * jolt + 16 * d), ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.7, 'limp']]), ...paws(-16 * d), ...growth(u, { puff: 8 * jolt + 10 * d, g: 1 - 0.9 * d, wag: 6 * (1 - d), lift: 15 * d, glow: -0.55 * d }), cloakF: { r: [-26 * d, 0, 0] }, trail: { r: [8 * d, -15 * d, 0] }, vineL: { r: [-10 * d, -24 * d, 0] }, vineR: { r: [-10 * d, 24 * d, 0] } };
    },
  },

  // battle / evolution: a hop with both paws up, every leaf on it flung out
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1); const h = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.62))); const f = { p: [0, 0.4 * h, 3.4 * h], r: [26 * h, 0, 0] };
      return { ...stance([0, 0, -1.4 * g + 3.6 * h - 0.6 * win(u, 0.8, 1, 0.1)], [2 * g - 3 * h, 0, 0], { L: f, R: f }), chest: { r: [4 * g - 4 * h, 0, 6 * osc(u, 2) * h] }, head: { r: [3 * g - 5 * h, 5 * osc(u, 2) * h, 0] }, ...eyes('happy'), ...lips('w', 0.3 + 0.7 * h), ...ears(-10 * h), ...arms(u, [[0, 'guard'], [0.16, 'hug'], [0.36, 'up'], [0.76, 'up'], [1, 'guard']]), ...paws(-10 * h), ...growth(u, { puff: 18 * h - 4 * g, wag: 12, lift: 10 * h, glow: 0.35 * h, n: 2 }) };
    },
  },

  // sent out: a heap of leaves stands up and shakes itself into a cat
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.16) / 0.44); const over = win(u, 0.5, 0.96, 0.18); return { ...stance([0, 0, -3.2 * c + 0.3 * over], [3 * c - 2 * over, 0, 0]), chest: { r: [8 * c - 3 * over, 0, 7 * osc(u, 4) * over] }, head: { r: [5 * c - 4 * over, 0, -9 * osc(u, 4) * over] }, ...eyes(u < 0.24 ? 'shut' : 'open'), ...lips('w', 0.5 * over), ...ears(-14 * c), ...arms(u, [[0, 'hug'], [0.24, 'hug'], [0.6, 'wide'], [0.76, 'wide'], [1, 'guard']]), ...paws(0), ...growth(u, { puff: 14 * c + 8 * over, wag: 5, lift: 12 * c, glow: -0.5 * c + 0.25 * over }), cloakF: { r: [-42 * c, 0, 0] }, trail: { r: [6 * c, -16 * c, 0] } }; },
  },

  // recalled: a small bow, a paw to its breast
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = smooth(u / 0.65); return { ...stance([0, 0.3 * k, -0.7 * k], [4 * k, 0, 0]), chest: { r: [6 * k, 0, 0] }, head: { r: [1 * k, 4 * k, 0] }, ...eyes(k > 0.5 ? 'happy' : 'open'), ...lips('w'), ...ears(-6 * k), ...arm('L', u, [[0, 'guard'], [0.65, 'hug']]), ...arm('R', u, [[0, 'guard'], [0.65, 'back']]), ...paws(0), ...growth(u, { wag: 5 }) }; },
  },
};
/** The batting arm: up from its rest into the cocked paw, and out from there. */
function armBlend(on, h) { return h > 0 ? arm('L', h, [[0, 'cocked'], [1, 'bat']]) : arm('L', on, [[0, 'guard'], [1, 'cocked']]); }

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

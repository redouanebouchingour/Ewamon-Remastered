// Toxshade Majin's rig: the corrupted rat, crouched on its haunches. The model is a sculpt (sculpt/toxshade_majin.mjs) with its own
// skin weights; this file has the skeleton (its pivots) and the clips. The long bare feet are planted by IK, the thin arms posed by
// direction. The hackles rise on their own joint, the burning core in its chest beats, the drool swings, the smoke curls off the hump in three
// tongues, and the ringed tail is a chain of seven with its hook at the end.
import { HEAD, J, TAIL_JOINTS } from '../sculpt/toxshade_majin.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
  ]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, { name: 'drool', parent: 'head', at: J.drool },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [HEAD.pitch, s === 'L' ? -28 : 28, 0] })), ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })),
  { name: 'hackle', parent: 'chest', at: J.hump }, { name: 'core', parent: 'chest', at: J.core },
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
  ...J.wisp.map((at, i) => ({ name: `wisp${i + 1}`, parent: 'chest', at })),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const ARMS = {
  cocked: [[0.95, 0.2, 0.1], [0.35, -0.6, 0.9]],
  rake: [[0.35, -1, -0.35], [-0.35, -1, -0.45]],
  clutch: [[0.55, -0.35, -0.9], [-0.85, -0.55, 0.1]],     // both hands to the burning core
  block: [[0.65, -0.75, -0.45], [-0.5, -0.85, 0.3]],
  wide: [[1, -0.1, 0.0], [0.75, -0.4, 0.55]],
  high: [[0.9, -0.2, 0.5], [0.3, -0.35, 1]],
  low: [[0.55, -0.4, -1], [0.1, -0.85, -0.75]],
  ground: [[0.8, -0.6, -0.3], [0.1, -1, 0.1]],            // on its hands, for when the body is down: the claws rest on the floor, not in it
  wash: [[0.5, -1, -0.45], [-0.75, -0.75, 0.2]],      // rubbing its muzzle
};
const { arm, arms } = armPoser(J, ARMS);
const ears = (a, b = a) => ({ earL: { r: [a, 0, 0] }, earR: { r: [b, 0, 0] } });

/** Smoke, hackles and drool: `g` the wind, `back` how far all streams behind, `up` the hackles rising. */
function shade(u, { g = 1, back = 0, cycles = 2, up = 0, drip = 1 } = {}) {
  const o = (c, p) => osc(u, c, p); const c1 = cycles / 2 === Math.floor(cycles / 2) ? cycles / 2 : cycles;
  return {
    hackle: { r: [1.2 * g * o(cycles, 0.2) - back * 0.35 + up * 0.5, 0, 0], s: 1 + 0.012 * up }, drool: { r: [4 * g * o(cycles, 0.3) - back, 3 * g * o(c1, 0.1), 0], s: [1, 1, 1 + 0.1 * drip * o(c1, 0.4)] },
    wisp1: { r: [5 * g * o(cycles, 0) - back, 5 * g * o(c1, 0.2), 0], s: [1, 1, 1 + 0.12 * o(cycles, 0.35) + 0.02 * up] }, wisp2: { r: [4 * g * o(cycles, 0.3) - back * 0.7, 6 * g * o(cycles, 0.1), 5 * g * o(c1, 0)], s: 1 + 0.08 * o(cycles, 0.6) + 0.02 * up }, wisp3: { r: [4 * g * o(cycles, 0.8) - back * 0.7, -6 * g * o(cycles, 0.6), -5 * g * o(c1, 0.5)], s: 1 + 0.08 * o(cycles, 0.1) + 0.02 * up },
  };
}
const tail = (u, { amp = 5, cycles = 1, lift = 0, curl = 0 } = {}) => merge(wave(tails, u, { cycles, lag: 0.1, amp: [amp * 0.3, amp * 0.35, amp], grow: 0.08 }), Object.fromEntries(tails.map((n, i) => [n, { r: [lift * (i === 0 ? 1 : 0.25), curl, 0] }])));
/** The core beats `n` times a clip, `a` how hard. */
const core = (u, n, a = 0.12, s = 1) => ({ core: { s: s * (1 + a * Math.max(0, osc(u, n)) ** 2) } });

const clips = {
  // hunched and twitching: quick sniffs, an ear turning, the fingers never still
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.22, 13], [0.44, 13], [0.52, -11], [0.78, -11], [0.88, 0]]); const sn = osc(u, 20) * (win(u, 0.24, 0.36, 0.03) + win(u, 0.56, 0.68, 0.03));
      return {
        ...stance([0.4 * osc(u, 1), 0.2 * osc(u, 1, 0.25), -0.25 - 0.22 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1), 0]), body: { r: [0.8 * br, 0, 1.0 * osc(u, 1, 0.1)] }, chest: { r: [-1.6 * osc(u, 2, 0.1), 0, look * 0.12], s: [1 + 0.016 * br, 1 + 0.022 * br, 1] },
        head: { r: [1.6 * osc(u, 2, 0.4) + 1.2 * sn, look * 0.25, look] }, jaw: { r: [1.4 + 1.2 * osc(u, 2, 0.5), 0, 0] }, ...eyes(blinks(u, [[0.4, 0.43], [0.84, 0.87]])), ...ears(2 * osc(u, 2) - 16 * win(u, 0.6, 0.66, 0.02), 2 * osc(u, 2, 0.3) - 16 * win(u, 0.12, 0.18, 0.02)),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.05 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0.03 * osc(u, 1), 0, 0.07 * osc(u, 2, 0.4)]), handL: { r: [5 * osc(u, 4, 0.2), 0, 0] }, handR: { r: [7 * osc(u, 4), 0, 4 * osc(u, 2)] },
        ...shade(u), ...tail(u), ...core(u, 4),
      };
    },
  },

  // a low, scuttling creep, belly down, hands paddling
  walk: {
    seconds: 0.6,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.55; const A = 3.6; const x = (s === 'L' ? -1 : 1) * 1.0; const y0 = -(s === 'L' ? -0.7 : 0.8);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 1.7 * smooth((q - 0.74) / 0.26)], r: [-6 * smooth(1 - q / 0.16) + 24 * smooth((q - 0.7) / 0.3), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x, y0 + A * (1 - 2 * smooth(q)), 1.7 * (1 - q) + 1.9 * Math.sin(Math.PI * q)], r: [K(q, [[0, 24], [0.35, 30], [0.8, -4], [1, -6]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([0.7 * osc(u, 1, 0.02), -0.3, -0.7 + 0.35 * osc(u, 2, -0.05)], [5, 2.2 * s, 4 * s], { L: foot('L'), R: foot('R') }), body: { r: [4, -1.6 * s, -3 * s] }, chest: { r: [3, 0, -6 * s] }, head: { r: [-10 + 2 * osc(u, 2, 0.1), 0, 6 * s] }, jaw: { r: [2, 0, 0] }, ...eyes(0.1), ...ears(-10 + 3 * osc(u, 2)),
        ...arm('L', u, [[0, 'low']], [0, -0.55 * s, 0.22 * osc(u, 1, 0.47)]), ...arm('R', u, [[0, 'low']], [0, 0.55 * s, -0.22 * osc(u, 1, 0.47)]), ...shade(u, { g: 1.3, back: 14, cycles: 2 }), ...tail(u, { amp: 7, cycles: 1, lift: 3 }), ...core(u, 2),
      };
    },
  },

  // fidget: a sound: it freezes, one ear, then the whole muzzle swings to it, sniffing
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.14, 1], [0.76, 1], [0.92, 0]]); const sn = osc(u, 16) * win(u, 0.24, 0.7, 0.05);
      return {
        ...stance([0.6 * on, -0.3 * on, -0.25 + 0.4 * on]), body: { r: [-2 * on, 0, 4 * on] }, chest: { r: [-3 * on, 0, 7 * on] }, head: { r: [-5 * on + 1.6 * sn, 6 * on, 20 * on + 1.5 * sn] }, jaw: { r: [1, 0, 0] }, ...eyes(0.3 * on + blinks(u, [[0.86, 0.9]])), ...ears(6 * on, -22 * on),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.1 * on]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.14 * on]), ...shade(u, { g: 1 - 0.4 * on }), ...tail(u, { amp: 5 }), ...core(u, 3),
      };
    },
  },

  // fidget: the core burns up: it clutches at it, shuddering, then throws its head back and howls
  idle_burn: {
    seconds: 2.6,
    pose: (t, u) => {
      const h = K(u, [[0, 0], [0.16, 1], [0.48, 1], [0.58, 0]]); const w = K(u, [[0.48, 0], [0.6, 1], [0.82, 1], [0.96, 0]]); const tr = Math.sin(TAU * 34 * u) * (h + 0.4 * w);
      return {
        ...stance([0.08 * tr, 0.3 * w, -0.25 - 1.4 * h + 0.5 * w]), body: { r: [5 * h - 5 * w, 0, 0.4 * tr] }, chest: { r: [9 * h - 12 * w, 0, 0.8 * tr] }, head: { r: [10 * h - 26 * w, 0, 1.4 * tr] }, jaw: { r: [4 * h + 32 * w, 0, 0] }, ...eyes(0.9 * h), ...ears(-20 * h - 10 * w),
        ...arms(u, [[0, 'guard'], [0.16, 'clutch'], [0.48, 'clutch'], [0.62, 'wide'], [0.82, 'wide'], [0.98, 'guard']], [0, 0, 0.03 * tr]), ...shade(u, { g: 1.4, cycles: 4, up: 14 * w }), ...tail(u, { amp: 7, cycles: 2, curl: 2 * h }), ...core(u, 10, 0.25, 1 + 0.35 * h + 0.2 * w),
      };
    },
  },

  // fidget: rats wash: both hands rub down its muzzle, quick, quick, and the drool is wiped off for a moment
  idle_wash: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.92, 0]]); const r = osc(u, 9) * win(u, 0.16, 0.76, 0.05);
      return {
        ...stance([0, 0, -0.25 + 0.3 * on]), body: { r: [-2 * on, 0, 0] }, chest: { r: [-1 * on, 0, 1.5 * r] }, head: { r: [12 * on + 3 * r, 2.5 * r, 0] }, jaw: { r: [1, 0, 0] }, ...eyes(1.1 * on), ...ears(-10 * on + 4 * r),
        ...arm('L', u, [[0, 'guard'], [0.16, 'wash'], [0.76, 'wash'], [0.93, 'guard']], [0, 0.05 * r, 0.2 * r]), ...arm('R', u, [[0, 'guard'], [0.16, 'wash'], [0.76, 'wash'], [0.93, 'guard']], [0, 0.05 * r, 0.2 * r]), ...merge(shade(u), { drool: { s: [1, 1, 1 - 0.7 * on] } }), ...tail(u), ...core(u, 3),
      };
    },
  },

  // battle: hackles up, one clawed hand drawn back over the shoulder
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([0.7 * w, 1.4 * w, -0.25 - 1.4 * w], [0, 0, -4 * w]), body: { r: [2 * w, 0, -10 * w] }, chest: { r: [3 * w, 0, -16 * w] }, head: { r: [-2 * w, 0, 26 * w] }, jaw: { r: [10 * w, 0, 0] }, ...eyes(0.3 * w), ...ears(-22 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'block']]), ...shade(u, { g: 0.5, cycles: 1, back: -7 * w, up: 12 * w }), ...tail(u, { amp: 2, lift: 10 * w, curl: 3 * w }), ...core(u, 1, 0.1, 1 + 0.25 * w) };
    },
  },

  // battle: the rake: claws and teeth together; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 34 * hit - 26 * pre;
      return {
        ...stance([0.7 * pre - 0.3 * hit, 1.4 * pre - 3.0 * hit, -0.25 - 1.4 * pre - 0.6 * hit], [6 * hit, 0, 0], { R: { p: [0, -3.6 * step, 1.2 * air], r: [-9 * air, 0, 0] } }), body: { r: [6 * hit + 2 * pre, 0, 0.35 * tw] }, chest: { r: [6 * hit + 3 * pre, 0, 0.65 * tw] }, head: { r: [-14 * hit - 2 * pre, 0, -0.85 * tw] }, jaw: { r: [10 * pre + 30 * hit, 0, 0] }, ...eyes(0.2), ...ears(-26),
        ...arm('R', u, [[0, 'cocked'], [0.1, 'cocked'], [0.38, 'rake'], [0.62, 'rake'], [1, 'guard']]), ...arm('L', u, [[0, 'block'], [0.38, 'wide'], [0.62, 'wide'], [1, 'guard']]), handR: { s: 1 + 0.16 * hit }, ...shade(u, { g: 0.7, cycles: 1, back: 22 * hit, up: 8 }), ...tail(u, { amp: 3, lift: 10 * pre - 8 * hit }), ...core(u, 1, 0.1, 1.25),
      };
    },
  },

  // battle: hit: it screeches, ears flat, thrown back on its tail
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.5 * sh, 1.8 * k, -0.25 - 0.9 * k], [-4 * k, 0, 2 * sh]), body: { r: [-6 * k, 2 * sh, 0] }, chest: { r: [-7 * k, 0, 4 * sh - 7 * k] }, head: { r: [-15 * k, 7 * sh, 7 * sh + 7 * k] }, jaw: { r: [28 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0), ...ears(-34 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]),
        ...shade(u, { g: 1.5, back: -16 * k, up: 10 * k }), ...tail(u, { amp: 8, cycles: 2, lift: 7 * k }), ...core(u, 3, 0.3, 1 - 0.2 * k),
      };
    },
  },

  // battle: a smaller blow, taken on its forearms, curled round the core
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.2 * k, -0.25 - 1.2 * k]), body: { r: [3 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, head: { r: [9 * k, 0, 4 * k] }, jaw: { r: [2, 0, 0] }, ...eyes(0.8 * k), ...ears(-24 * k), ...arms(k, [[0, 'guard'], [1, 'block']]), ...shade(u, { g: 0.7, cycles: 1, back: -7 * k, up: 8 * k }), ...tail(u, { amp: 3, curl: 3 * k }), ...core(u, 1) };
    },
  },

  // battle: knocked out: it crumples over its haunches, the core gutters down and the smoke sinks
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.8 * sway, 1.2 * jolt + 0.8 * d, -0.25 - 2.6 * d], [2 * d, 3 * sway - 4 * d, 0]), body: { r: [-6 * jolt + 9 * d, 0, 0] }, chest: { r: [-6 * jolt + 17 * d, -4 * d, 4 * sway] }, head: { r: [-14 * jolt + 9 * d, 14 * d, 6 * sway + 6 * d] }, jaw: { r: [20 * jolt + 8 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)), ...ears(-20 * jolt + 18 * d),
        ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'ground']]), ...merge(shade(u, { g: 1 - d, back: -8 * jolt }), { wisp1: { s: 1 - 0.75 * d }, wisp2: { s: 1 - 0.75 * d }, wisp3: { s: 1 - 0.75 * d } }), ...tail(u, { amp: 5 * (1 - d), curl: 5 * d }), ...core(u, 5, 0.2 * (1 - d), 1 - 0.55 * d),
      };
    },
  },

  // battle / evolution: up off its haunches, claws spread, screaming, every hackle and flame on end
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr = Math.sin(TAU * 6 * u) * k;
      return {
        ...stance([0.1 * tr, 0.4 * k, -0.25 - 1.4 * g + 0.9 * k]), body: { r: [5 * g - 7 * k, 0, 0.6 * tr] }, chest: { r: [9 * g - 11 * k, 0, 0.8 * tr] }, head: { r: [6 * g - 14 * k, 0, 1.5 * tr] }, jaw: { r: [34 * k + 2 * tr, 0, 0] }, ...eyes(0.6 * g), ...ears(-14 * k), ...arms(u, [[0, 'guard'], [0.18, 'clutch'], [0.36, 'high'], [0.84, 'high'], [1, 'guard']]),
        ...shade(u, { g: 1.6, cycles: 3, up: 18 * k }), ...tail(u, { amp: 9, cycles: 2, lift: 6 * k }), ...core(u, 6, 0.25, 1 + 0.45 * k),
      };
    },
  },

  // sent out: it uncurls out of its own smoke
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return {
        ...stance([0, -0.3 * c, -0.25 - 2.4 * c + 0.4 * over]), body: { r: [8 * c - 2 * over, 0, 0] }, chest: { r: [13 * c - 4 * over, 0, 0] }, head: { r: [6 * c - 6 * over, 0, 0] }, jaw: { r: [1.4 + 14 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0), ...ears(-26 * c), ...arms(u, [[0, 'ground'], [0.3, 'ground'], [0.8, 'guard']]),
        ...merge(shade(u, { g: 1, cycles: 1, back: 4 * c, up: 10 * c }), { wisp1: { s: 1 + 0.7 * c }, wisp2: { s: 1 + 0.7 * c }, wisp3: { s: 1 + 0.7 * c } }), ...tail(u, { amp: 5, curl: 6 * c }), ...core(u, 2, 0.2, 1 + 0.4 * c),
      };
    },
  },

  // recalled: sinks back into itself, hands to the core
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return { ...stance([0, 0.4 * k, -0.25 - 0.9 * k]), body: { r: [5 * k, 0, 0] }, chest: { r: [8 * k, 0, 0] }, head: { r: [9 * k, 0, 0] }, jaw: { r: [1, 0, 0] }, ...eyes(k), ...ears(-14 * k), ...arms(u, [[0, 'guard'], [0.5, 'clutch']]), ...shade(u, { g: 0.7, cycles: 1, up: 5 * k }), ...tail(u, { amp: 4, curl: 3 * k }), ...core(u, 1, 0.1, 1 - 0.2 * k) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

// Murkrat's rig: a sly little rat sat up on its haunches under its own smoke. The model is a sculpt (sculpt/murkrat.mjs) with its own skin
// weights; this file has the skeleton (its pivots) and the clips. It is built like Toxshade (long feet planted by IK, thin arms posed by
// direction, a chain of a tail, drool that swings), but it moves like a pup of the line: quick, nosy, easily startled. The smoke has four
// joints, two up its middle and one for the tongues at either side; it never stands still. The old rig's fidgets stay: the skulk and the cough.
import { EYE_AXES, J, TAIL_JOINTS } from '../sculpt/murkrat.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const rotOf = ([x, y, z]) => euler([0, 1, 2].map((i) => [x[i], y[i], z[i]]));

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, { name: 'drool', parent: 'head', at: J.drool },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: rotOf(EYE_AXES[s]) })), ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })),
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
  { name: 'smoke1', parent: 'chest', at: J.smoke[0] }, { name: 'smoke2', parent: 'smoke1', at: J.smoke[1] }, { name: 'curl1', parent: 'smoke1', at: J.curl[0] }, { name: 'curl2', parent: 'smoke1', at: J.curl[1] },
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const ARMS = {
  cocked: [[0.95, 0.15, 0.15], [0.35, -0.55, 0.9]],
  rake: [[0.35, -1, -0.2], [-0.25, -1, -0.35]],
  rub: [[0.5, -0.9, -0.55], [-0.85, -0.6, 0.15]],         // hands together before its breast
  block: [[0.6, -0.8, -0.2], [-0.45, -0.75, 0.6]],
  wide: [[1, -0.1, 0.05], [0.7, -0.35, 0.65]],
  high: [[0.9, -0.2, 0.45], [0.35, -0.3, 1]],
  low: [[0.6, -0.45, -0.85], [0.15, -0.8, -0.65]],
  ground: [[0.8, -0.6, -0.35], [0.1, -1, 0.0]],         // on its hands, for when the body is down or running low
};
const { arm, arms } = armPoser(J, ARMS);
/** The lids: the big lens flattens to a slit and sinks back into its socket, or its bulge would still show from above. */
const eyes = (shut = 0) => { const k = Math.min(1, Math.max(0, shut)); const s = { s: [1 - 0.1 * k, 1 - 0.8 * k, 1 - 0.93 * k] }; return { eyeL: s, eyeR: s }; };
const ears = (a, b = a, out = 0) => ({ earL: { r: [a, out, 0] }, earR: { r: [b, -out, 0] } });

/** The smoke and the drool: `g` the wind, `back` how far it streams behind, `s` its size, `up` stretches it. Whole cycles per loop. */
function murk(u, { g = 1, back = 0, cycles = 2, s = 1, up = 0 } = {}) {
  const o = (c, p) => osc(u, c, p); const c1 = Math.max(1, Math.round(cycles / 2));
  return {
    smoke1: { r: [1.6 * g * o(cycles, 0.1) - back * 0.5, 2.2 * g * o(c1, 0.0), 0], s: [s * (1 + 0.02 * g * o(cycles, 0.3)), s, s * (1 + 0.03 * g * o(cycles, 0.05) + up)] },
    smoke2: { r: [2.4 * g * o(cycles, -0.1) - back * 0.7, 4.5 * g * o(c1, -0.18), 0], s: [1 + 0.04 * g * o(cycles, 0.75), 1, 1 + 0.05 * g * o(cycles, 0.25) + up * 0.5] },
    curl1: { r: [2 * g * o(cycles, 0.4) - back * 0.4, 5 * g * o(c1, 0.3), 4 * g * o(c1, 0.1)], s: 1 + 0.05 * g * o(cycles, 0.5) }, curl2: { r: [2 * g * o(cycles, 0.9) - back * 0.4, 5 * g * o(c1, 0.6), -4 * g * o(c1, 0.55)], s: 1 + 0.05 * g * o(cycles, 0.0) },
    drool: { r: [4 * g * o(cycles, 0.3) - back, 4 * g * o(c1, 0.1), 0], s: [1, 1, 1 + 0.12 * o(c1, 0.4)] },
  };
}
const tail = (u, { amp = 6, cycles = 1, lift = 0, curl = 0 } = {}) => merge(wave(tails, u, { cycles, lag: 0.1, amp: [amp * 0.3, amp * 0.35, amp], grow: 0.08 }), Object.fromEntries(tails.map((n, i) => [n, { r: [lift * (i === 0 ? 1 : 0.2), curl, 0] }])));

const clips = {
  // never quite still: the nose going, an ear turning, the fingers working
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.19, 15], [0.42, 15], [0.48, -13], [0.76, -13], [0.83, 0]]); const sn = osc(u, 24) * (win(u, 0.22, 0.36, 0.03) + win(u, 0.52, 0.68, 0.03));
      return {
        ...stance([0.35 * osc(u, 1), 0, -0.2 - 0.18 * osc(u, 2, 0.25)], [0, 0.8 * osc(u, 1), 0]), body: { r: [0.8 * br, 0, 1.0 * osc(u, 1, 0.1)], s: [1 + 0.01 * br, 1 + 0.012 * br, 1] }, chest: { r: [-1.6 * osc(u, 2, 0.1), 0, look * 0.12], s: [1 + 0.014 * br, 1 + 0.02 * br, 1] },
        head: { r: [1.6 * osc(u, 2, 0.4) + 1.3 * sn, look * 0.4, look] }, jaw: { r: [1.5 + 1.2 * osc(u, 2, 0.5), 0, 0] }, ...eyes(blinks(u, [[0.17, 0.2], [0.46, 0.49], [0.86, 0.89]])), ...ears(2 * osc(u, 2) - 18 * win(u, 0.58, 0.64, 0.02), 2 * osc(u, 2, 0.3) - 18 * win(u, 0.1, 0.16, 0.02)),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.06 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0.03 * osc(u, 1), 0, 0.08 * osc(u, 2, 0.4)]), handL: { r: [6 * osc(u, 4, 0.2), 0, 0] }, handR: { r: [8 * osc(u, 4), 0, 4 * osc(u, 2)] },
        ...murk(u), ...tail(u),
      };
    },
  },

  // a quick low scurry, nose first, the smoke streaming behind
  walk: {
    seconds: 0.48,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.54; const A = 2.9; const x = (s === 'L' ? -1 : 1) * 1.1; const y0 = -(s === 'L' ? -0.4 : 0.4);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.6 * smooth((q - 0.74) / 0.26)], r: [-6 * smooth(1 - q / 0.16) + 22 * smooth((q - 0.7) / 0.3), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x, y0 + A * (1 - 2 * smooth(q)), 0.6 * (1 - q) + 1.6 * Math.sin(Math.PI * q)], r: [K(q, [[0, 22], [0.35, 28], [0.8, -4], [1, -6]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([0.5 * osc(u, 1, 0.02), -0.2, -0.45 + 0.35 * osc(u, 2, -0.05)], [6, 2.4 * s, 4 * s], { L: foot('L'), R: foot('R') }), body: { r: [4, -1.6 * s, -3 * s] }, chest: { r: [4, 0, -6 * s] }, head: { r: [-12 + 2 * osc(u, 2, 0.1), 0, 6 * s] }, jaw: { r: [2, 0, 0] }, ...eyes(0.05), ...ears(-12 + 4 * osc(u, 2)),
        ...arm('L', u, [[0, 'ground']], [0, -0.55 * s, 0.2 * osc(u, 1, 0.47)]), ...arm('R', u, [[0, 'ground']], [0, 0.55 * s, -0.2 * osc(u, 1, 0.47)]), ...murk(u, { g: 1.2, back: 14 }), ...tail(u, { amp: 8, lift: 4 }),
      };
    },
  },

  // fidget: a noise. It shoots up straight, freezes, one ear and then the whole nose swinging round to it
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.1, 1], [0.78, 1], [0.92, 0]]); const sn = osc(u, 20) * win(u, 0.26, 0.72, 0.05);
      return {
        ...stance([0.5 * on, -0.2 * on, -0.2 + 0.7 * on]), body: { r: [-3 * on, 0, 4 * on] }, chest: { r: [-5 * on, 0, 7 * on] }, head: { r: [1 * on + 1.8 * sn, 9 * on, 21 * on + 1.5 * sn] }, jaw: { r: [1, 0, 0] }, ...eyes(0.35 * win(u, 0.4, 0.72, 0.08) + blinks(u, [[0.86, 0.9]])), ...ears(8 * on, -24 * on, 6 * on),
        ...arms(0, [[0, 'guard']], [0, 0.1 * on, 0.22 * on]), ...murk(u, { g: 1 - 0.4 * on, up: 0.05 * on }), ...tail(u, { amp: 4 }),
      };
    },
  },

  // fidget: a furtive look over each shoulder, hunched low, then it rubs its hands together, pleased with itself
  idle_skulk: {
    seconds: 3,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.1, 0], [0.18, 30], [0.32, 30], [0.42, -28], [0.56, -28], [0.64, 0]]); const low = K(u, [[0, 0], [0.12, 1], [0.86, 1], [0.97, 0]]); const on = K(u, [[0.56, 0], [0.66, 1], [0.86, 1], [0.97, 0]]); const r = osc(u, 15) * win(u, 0.66, 0.88, 0.04);
      return {
        ...stance([0, 0, -0.2 - 1.0 * low]), body: { r: [3 * low, 0, look * 0.15] }, chest: { r: [6 * low, 0, look * 0.2] }, head: { r: [-7 * low + 4 * on, 0, look * 0.75] }, jaw: { r: [2 + 9 * on + 2 * r * on, 0, 0] }, ...eyes(0.35 * low + 0.25 * on + blinks(u, [[0.34, 0.38], [0.58, 0.62]])), ...ears(-14 * low),
        ...arm('L', on, [[0, 'guard'], [1, 'rub']], [0, 0.16 * r, 0.07 * r]), ...arm('R', on, [[0, 'guard'], [1, 'rub']], [0, -0.16 * r, 0.07 * r]), ...murk(u, { cycles: 2, s: 1 - 0.05 * low }), ...tail(u, { amp: 5 + 3 * on, cycles: 2 }),
      };
    },
  },

  // fidget: a tickle, two coughs, and the smoke belches up behind it; it looks surprised every time
  idle_cough: {
    seconds: 2.2,
    pose: (t, u) => {
      const pre = win(u, 0.04, 0.28, 0.12); const c1 = win(u, 0.28, 0.4, 0.04); const c2 = win(u, 0.46, 0.6, 0.04); const c = c1 + c2; const swell = K(u, [[0.26, 0], [0.4, 0.6], [0.6, 1], [0.95, 0]]);
      return {
        ...stance([0, 0, -0.2 + 0.4 * pre - 0.7 * c]), body: { r: [-2 * pre + 5 * c, 0, 0] }, chest: { r: [-5 * pre + 8 * c, 0, 0] }, head: { r: [-8 * pre + 4 * c, 0, 0] }, jaw: { r: [5 * pre + 24 * c, 0, 0] }, ...eyes(0.5 * pre + c), ...ears(6 * pre - 26 * c),
        ...arms(Math.min(1, pre + c), [[0, 'guard'], [1, 'block']], [0, 0, -0.2]), ...murk(u, { g: 1 + swell, cycles: 2, s: 1 + 0.13 * swell, up: 0.1 * swell }), ...tail(u, { amp: 5, lift: 6 * c }),
      };
    },
  },

  // battle: it gathers under its smoke, one hand drawn back
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([0.5 * w, 1.0 * w, -0.2 - 1.0 * w], [0, 0, -4 * w]), body: { r: [2 * w, 0, -9 * w] }, chest: { r: [3 * w, 0, -15 * w] }, head: { r: [-3 * w, 0, 24 * w] }, jaw: { r: [10 * w, 0, 0] }, ...eyes(0.3 * w), ...ears(-24 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'block']]), ...murk(u, { g: 0.5, cycles: 1, back: -6 * w, s: 1 + 0.1 * w }), ...tail(u, { amp: 2, lift: 10 * w }) };
    },
  },

  // battle: a pounce: teeth and claws together; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.36, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 28 * hit - 24 * pre;
      const f = (k) => ({ p: [0, -k * step, 1.4 * air], r: [-9 * air, 0, 0] });
      return {
        ...stance([0.5 * pre - 0.2 * hit, 1.0 * pre - 3.4 * hit, -0.2 - 1.0 * pre + 0.9 * air], [6 * hit, 0, 0], { R: f(3.6), L: f(2.0) }), body: { r: [5 * hit + 2 * pre, 0, 0.35 * tw] }, chest: { r: [6 * hit + 3 * pre, 0, 0.65 * tw] }, head: { r: [-15 * hit - 3 * pre, 0, -0.85 * tw] }, jaw: { r: [10 * pre + 28 * hit, 0, 0] }, ...eyes(0.15), ...ears(-28),
        ...arm('R', u, [[0, 'cocked'], [0.1, 'cocked'], [0.38, 'rake'], [0.62, 'rake'], [1, 'guard']]), ...arm('L', u, [[0, 'block'], [0.38, 'wide'], [0.62, 'wide'], [1, 'guard']]), ...murk(u, { g: 0.7, cycles: 1, back: 22 * hit, s: 1.1 }), ...tail(u, { amp: 3, lift: 10 * pre - 6 * hit }),
      };
    },
  },

  // battle: hit: a squeal, ears flat, all four thrown up
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...stance([0.5 * sh, 1.5 * k, -0.2 - 0.6 * k], [-5 * k, 0, 2 * sh]), body: { r: [-6 * k, 2 * sh, 0] }, chest: { r: [-7 * k, 0, 4 * sh - 6 * k] }, head: { r: [-13 * k, 8 * sh, 7 * sh + 7 * k] }, jaw: { r: [26 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0), ...ears(-36 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]), ...murk(u, { g: 1.6, back: -14 * k, s: 1 - 0.12 * k }), ...tail(u, { amp: 9, cycles: 2, lift: 6 * k }) };
    },
  },

  // battle: a smaller blow, curled up behind its hands
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.0 * k, -0.2 - 0.9 * k]), body: { r: [3 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, head: { r: [6 * k, 0, 4 * k] }, jaw: { r: [2, 0, 0] }, ...eyes(0.9 * k), ...ears(-26 * k), ...arms(k, [[0, 'guard'], [1, 'block']]), ...murk(u, { g: 0.7, cycles: 1, back: -6 * k, s: 1 - 0.06 * k }), ...tail(u, { amp: 3, curl: 3 * k }) };
    },
  },

  // battle: knocked out: it wobbles, folds up over its haunches, and its fire goes out
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.7 * sway, 1.0 * jolt + 0.6 * d, -0.2 - 1.7 * d], [2 * d, 3 * sway - 5 * d, 0]), body: { r: [-6 * jolt + 8 * d, 0, 0] }, chest: { r: [-6 * jolt + 13 * d, -4 * d, 4 * sway] }, head: { r: [-13 * jolt - 4 * d, 16 * d, 6 * sway + 8 * d] }, jaw: { r: [20 * jolt + 9 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)), ...ears(-20 * jolt - 22 * d, -20 * jolt - 30 * d),
        ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'ground']]), ...murk(u, { g: 1 - d, back: -8 * jolt, s: 1 + 0.08 * jolt - 0.55 * d }), ...tail(u, { amp: 6 * (1 - d), lift: 5 * d }),
      };
    },
  },

  // battle / evolution: up on its toes, both hands in the air, squeaking, the smoke roaring up
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.24, 0.12); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.18) / 0.64)))); const k = K(u, [[0.14, 0], [0.32, 1], [0.86, 1], [1, 0]]);
      const f = { p: [0, 0, 2.4 * h], r: [16 * h, 0, 0] };
      return { ...stance([0, 0, -0.2 - 1.0 * g + 2.9 * h], [0, 0, 0], { L: f, R: f }), body: { r: [4 * g - 4 * k, 0, 0] }, chest: { r: [6 * g - 7 * k, 0, 0] }, head: { r: [2 * g - 6 * k, 6 * osc(u, 2) * k, 0] }, jaw: { r: [26 * k, 0, 0] }, ...eyes(0.55 * k), ...ears(8 * k, 8 * k, 8 * k), ...arms(u, [[0, 'guard'], [0.16, 'low'], [0.34, 'high'], [0.84, 'high'], [1, 'guard']]), ...murk(u, { g: 1.6, cycles: 3, s: 1 + 0.1 * k, up: 0.14 * k }), ...tail(u, { amp: 10, cycles: 2, lift: 6 * k }) };
    },
  },

  // sent out: it steps out of its own puff of smoke
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.45); const over = win(u, 0.52, 0.98, 0.16);
      return { ...stance([0, -0.2 * c, -0.2 - 1.6 * c + 0.4 * over]), body: { r: [6 * c - 2 * over, 0, 0] }, chest: { r: [9 * c - 4 * over, 0, 0] }, head: { r: [-4 * c - 5 * over, 0, 0] }, jaw: { r: [1.5 + 14 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0), ...ears(-28 * c + 6 * over), ...arms(u, [[0, 'ground'], [0.3, 'ground'], [0.62, 'wide'], [1, 'guard']]), ...murk(u, { g: 1, cycles: 1, s: 1 + 0.35 * c, back: -12 * c }), ...tail(u, { amp: 5, lift: 5 * c }) };
    },
  },

  // recalled: it ducks back under the smoke
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return { ...stance([0, 0.3 * k, -0.2 - 1.0 * k]), body: { r: [5 * k, 0, 0] }, chest: { r: [9 * k, 0, 0] }, head: { r: [4 * k, 0, 0] }, jaw: { r: [1, 0, 0] }, ...eyes(k), ...ears(-20 * k), ...arms(u, [[0, 'guard'], [0.5, 'rub']]), ...murk(u, { g: 0.7, cycles: 1, s: 1 + 0.22 * k, back: -8 * k }), ...tail(u, { amp: 4, curl: 3 * k }) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

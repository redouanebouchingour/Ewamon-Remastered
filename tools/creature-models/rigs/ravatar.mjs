// Ravatar's rig: the tattooed beast warrior. The model is a sculpt (sculpt/ravatar.mjs) that brings its own smooth skin
// weights, so this file only has the skeleton (the pivots come from the sculpt) and the clips.
//
// The feet are planted by IK, the arms go through named poses (rigs/lib/pose.mjs); the rest pose is its brawler's stance,
// arms wide, claws open. What hangs follows through: the topknot (two links), seven tail links, the ears, the skirt.
// makeRig() is what the five relic forms build on: they add joints, a layer per clip and a fidget of their own.
import { EYE_AXES, HAND_AXES, J, TAIL_JOINTS } from '../sculpt/ravatar.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler, matR, mm, tr } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';
import { KEYS, TT, atHome, strainOf, swell, trailing } from './lib/signature.mjs';

const SIDES = ['L', 'R'];
export const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const rotOf = ([x, y, z]) => euler([0, 1, 2].map((i) => [x[i], y[i], z[i]]));

export const baseJoints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: J.hip[s] },
    { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] },
    { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
  ]),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head },
  { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: rotOf(EYE_AXES[s]) })),
  ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })),
  { name: 'hair1', parent: 'head', at: J.hair[0] },
  { name: 'hair2', parent: 'hair1', at: J.hair[1] },
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] },
    { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] },
    { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
    { name: `fing${s}`, parent: `hand${s}`, at: J.fing[s], rot: rotOf(HAND_AXES[s]) },
  ]),
  { name: 'skirtF', parent: 'body', at: [0, -3.2, 14.6] },
  { name: 'skirtB', parent: 'body', at: [0, 4.4, 14.6] },
];
/** The tail's links on a form's own path (make()'s J.tail). */
export const tailPivotJoints = (at) => tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: at[i] }));
const tailJoints = tailPivotJoints(J.tail);

// ---- pieces ---------------------------------------------------------------------------------------------------------

const LEG = Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }]));
export const stance = planted(LEG);

/** Arm poses as [upper arm, forearm] directions, written for the left arm; the right one mirrors x. */
export const ARMS = {
  high: [[0.72, 0.35, 0.6], [0.25, -0.35, 0.95]],       // claws drawn back over the shoulder
  rake: [[0.05, -0.98, -0.1], [-0.42, -0.9, -0.12]],    // torn down across the front
  low: [[0.55, -0.25, -0.85], [0.1, -0.45, -0.95]],
  block: [[0.42, -0.85, 0.05], [-0.62, -0.42, 0.75]],   // both forearms before the face
  wide: [[0.93, 0.12, -0.12], [0.62, -0.45, 0.68]],     // the roar: arms flung wide, claws up
  flung: [[0.85, 0.1, -0.1], [0.75, -0.55, 0.35]],
  salute: [[0.5, -0.72, -0.5], [-0.8, -0.55, 0.22]],    // fist to palm
  open: [[0.72, -0.35, -0.6], [0.35, -0.9, 0.12]],      // palms forward
  span: [[1, -0.2, 0.05], [0.9, -0.35, 0.5]],           // the signature: all four quarters called in, ...
  bear: [[0.62, -0.35, 0.8], [0.02, -0.2, 1]],          // ... borne over its head on both hands, ...
  cast: [[0.3, -1, 0.12], [0.05, -1, 0.1]],             // ... and cast with the whole body
};
export const { arm, arms } = armPoser(J, ARMS);
/** The fingers: 1 a fist, 0 as modelled, negative spreads the claws. */
export const grip = (l, r = l) => ({ fingL: { r: [-62 * l, 0, 0] }, fingR: { r: [-62 * r, 0, 0] } });

/** Hair, tail, ears and skirt: `g` how lively, `back` how far everything streams behind. Whole cycles per loop. */
export function loose(u, { g = 1, back = 0, cycles = 2, tail = 4, tailCycles = 1, lift = 0 } = {}) {
  return {
    hair1: { r: [-back * 0.6 + 1.6 * g * osc(u, cycles), 2.2 * g * osc(u, cycles, 0.2) - lift * 0.3, 0] },
    hair2: { r: [-back * 0.7 + 2.4 * g * osc(u, cycles, -0.16), 3.2 * g * osc(u, cycles, 0.04), 0] },
    earL: { r: [0, 0, 5 * g * osc(u, cycles, 0.3) - back * 0.6] }, earR: { r: [0, 0, -5 * g * osc(u, cycles, 0.7) + back * 0.6] },
    ...wave(tails, u, { cycles: tailCycles, lag: 0.1, amp: [0.7 * g, 0, tail], grow: 0.1 }),
    skirtF: { r: [2.4 * g * osc(u, cycles, 0.1) + back * 0.5, 0, 0] }, skirtB: { r: [2.4 * g * osc(u, cycles, 0.45) + back * 0.7, 0, 0] },
  };
}
/** Lifts (> 0) or drops the whole tail, more at the root. */
export const tailUp = (k) => Object.fromEntries(tails.map((n, i) => [n, { r: [0, -k * (1 - 0.09 * i), 0] }]));

// ---- clips ----------------------------------------------------------------------------------------------------------

/**
 * The clips of a standing brawler, for any body that brings its own pieces: `J` the pivots (shoulder, elbow, wrist, ankle), planted() as `stance`,
 * `arm` / `arms` with the poses named in ARMS, `grip` for the fingers and `loose` for what hangs. `h` scales the crouches and steps.
 */
export function fighter({ J, stance: stand, arm, arms, grip, loose, h = 1, tailUp: lift = tailUp }) {
  const stance = (p, r, feet) => stand([p[0] * h, p[1] * h, p[2] * h], r, feet);
  return {
  // it looms: slow heavy breaths, the weight rolling from foot to foot, claws opening and closing, eyes on you
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2);
      const look = K(u, [[0, 0], [0.14, 0], [0.24, 13], [0.46, 13], [0.58, -9], [0.78, -9], [0.92, 0]]);
      return {
        ...stance([0.6 * osc(u, 1), 0.2 * osc(u, 1, 0.25), -0.55 - 0.35 * osc(u, 2, 0.25)], [0, 0.7 * osc(u, 1), 0]),
        body: { r: [1.5 + 0.8 * br, -0.8 * osc(u, 1), 1.2 * osc(u, 1, 0.1)] },
        chest: { r: [-1.8 * osc(u, 2, 0.1), 0, 1.6 * osc(u, 1, 0.1) + look * 0.15], s: [1 + 0.012 * br, 1 + 0.022 * br, 1] },
        head: { r: [1.6 * osc(u, 2, 0.4), look * 0.25, look] },
        jaw: { r: [1.2 + 1.2 * osc(u, 2, 0.5), 0, 0] },
        ...eyes(Math.max(blinks(u, [[0.36, 0.39], [0.86, 0.89]]), 0.08)),
        ...arm('L', u, [[0, 'guard']], [0.05 * osc(u, 2, 0.15), 0, 0.045 * osc(u, 2, 0.15)]),
        ...arm('R', u, [[0, 'guard']], [-0.05 * osc(u, 2, 0.2), 0, 0.045 * osc(u, 2, 0.2)]),
        ...grip(0.14 + 0.2 * osc(u, 1, 0.1), 0.14 + 0.2 * osc(u, 1, 0.6)),
        ...loose(u),
      };
    },
  },

  // a heavy, rolling prowl
  walk: {
    seconds: 0.8,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1;
        const down = 0.56; const A = 5.0; const x = (s === 'L' ? -1 : 1) * 2.0;
        const y0 = 0.6 - J.ankle[s][1];
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.8 * smooth((q - 0.75) / 0.25)], r: [-12 * smooth(1 - q / 0.16) + 20 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down);
        return { p: [x * (1 - 0.25 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.8 * (1 - q) + 2.5 * Math.sin(Math.PI * q)], r: [K(q, [[0, 20], [0.35, 30], [0.8, -10], [1, -12]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([0.7 * osc(u, 1, 0.02), -0.4, -0.95 + 0.4 * osc(u, 2, -0.05)], [3, 1.8 * s, 3 * s], { L: foot('L'), R: foot('R') }),
        body: { r: [5, -1.5 * s, -3 * s] }, chest: { r: [3, 0, -6 * s] }, head: { r: [-7 + 1.2 * osc(u, 2, 0.1), 0, 6 * s] },
        jaw: { r: [2, 0, 0] }, ...eyes(0.12),
        ...arm('L', u, [[0, 'guard']], [0, 0.42 * s, 0.06 * osc(u, 2, 0.2)]), ...arm('R', u, [[0, 'guard']], [0, -0.42 * s, 0.06 * osc(u, 2, 0.2)]),
        ...grip(0.3),
        ...loose(u, { g: 1.5, back: 9, tail: 4.5 }),
      };
    },
  },

  // fidget: it has caught a scent: the head goes up, sniffs twice, the ears turn, the eyes narrow
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      const sniff = win(u, 0.24, 0.34, 0.04) + win(u, 0.38, 0.48, 0.04);
      return {
        ...stance([0.9 * on, -0.5 * on, -0.55 - 0.3 * on + 0.2 * osc(u, 2)]),
        body: { r: [3 * on, 0, 5 * on] }, chest: { r: [1 * on, 0, 8 * on] },
        head: { r: [-7 * on - 4 * sniff, 6 * on, 20 * on] }, jaw: { r: [1, 0, 0] },
        earL: { r: [0, 0, 16 * on] }, earR: { r: [0, 0, 12 * on] },
        ...eyes(0.08 + 0.4 * win(u, 0.5, 0.78, 0.06) + blinks(u, [[0.86, 0.9]])),
        ...arms(0, [[0, 'guard']], [0, -0.06 * on, 0]), ...grip(0.1 + 0.4 * on),
        ...loose(u, { cycles: 2 }),
      };
    },
  },

  // fidget: a roar. It gathers, then rears up with its arms flung wide and its claws spread, the tail bristling
  idle_roar: {
    seconds: 2.4,
    pose: (t, u) => {
      const pre = win(u, 0.02, 0.24, 0.1);
      const on = K(u, [[0.18, 0], [0.3, 1], [0.7, 1], [0.9, 0]]);
      const tr = Math.sin(TAU * 12 * u) * win(u, 0.28, 0.72, 0.05);
      return {
        ...stance([0.1 * tr, 0.8 * pre - 0.6 * on, -0.55 - 2.0 * pre - 0.9 * on]),
        body: { r: [9 * pre - 5 * on, 0, 0.5 * tr] }, chest: { r: [9 * pre - 11 * on, 0, 0.8 * tr], s: [1 + 0.04 * on, 1 + 0.05 * on, 1] },
        head: { r: [8 * pre + 5 * on, 0, 1.2 * tr] }, jaw: { r: [30 * on + 2 * tr, 0, 0] }, ...eyes(0.1 + 0.6 * pre + 0.3 * on),
        ...arms(u, [[0, 'guard'], [0.16, 'low'], [0.32, 'wide'], [0.7, 'wide'], [0.94, 'guard']]), ...grip(0.9 * pre - 0.3 * on),
        ...loose(u, { g: 1.4, cycles: 3, back: -6 * on, tail: 6, tailCycles: 2 }),
      };
    },
  },

  // fidget: it looks back over its shoulder at its own tail, which swishes, and gives it a lazy swat
  idle_swish: {
    seconds: 2.8,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.18, 1], [0.74, 1], [0.92, 0]]);
      const swat = win(u, 0.42, 0.6, 0.08);
      return {
        ...stance([-0.5 * look, 0, -0.55 - 0.3 * look], [0, 0, 4 * look]),
        body: { r: [0, 0, 7 * look] }, chest: { r: [-1 * look, 0, 15 * look] }, head: { r: [6 * look, 4 * look, 34 * look] }, jaw: { r: [2, 0, 0] },
        ...eyes(0.08 + 0.35 * look + blinks(u, [[0.3, 0.34], [0.8, 0.84]])),
        ...arm('L', u, [[0, 'guard']], [0.3 * swat, 0.55 * swat, 0.25 * swat]), ...arm('R', u, [[0, 'guard']]), ...grip(0.1 + 0.5 * swat, 0.2),
        ...loose(u, { cycles: 2, tail: 4 + 5 * look, tailCycles: 2 }),
      };
    },
  },

  // battle: it coils back, the right claws drawn up over the shoulder, the left hand low
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return {
        ...stance([0.9 * w, 1.8 * w, -0.55 - 1.9 * w], [0, 0, -4 * w]),
        body: { r: [1 * w, 0, -12 * w] }, chest: { r: [5 * w, 0, -20 * w] }, head: { r: [1 * w, 0, 30 * w] }, jaw: { r: [7 * w, 0, 0] }, ...eyes(0.08 + 0.35 * w),
        ...arm('R', u, [[0, 'guard'], [0.85, 'high']]), ...arm('L', u, [[0, 'guard'], [0.85, 'open']]), ...grip(0.4 * w, -0.15 * w),
        ...loose(u, { g: 0.4, cycles: 1, back: -6 * w, tail: 3 }),
      };
    },
  },

  // battle: the rake, stepping in; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]);
      const pre = K(u, [[0, 1], [0.3, 0]]);
      const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]);
      const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14);
      const tw = 34 * hit - 28 * pre;
      return {
        ...stance([0.9 * pre - 0.6 * hit, 1.8 * pre - 4.0 * hit, -0.55 - 1.9 * pre - 1.9 * hit], [5 * hit, 0, 0], { R: { p: [0, -4.4 * step, 1.3 * air], r: [-10 * air, 0, 0] } }),
        body: { r: [8 * hit + pre, 0, 0.35 * tw] }, chest: { r: [9 * hit + 5 * pre, 0, 0.65 * tw] }, head: { r: [-12 * hit, 0, -0.85 * tw] },
        jaw: { r: [7 * pre + 27 * hit, 0, 0] }, ...eyes(0.3),
        ...arm('R', u, [[0, 'high'], [0.06, 'high'], [0.38, 'rake'], [0.62, 'rake'], [1, 'guard']]), ...arm('L', u, [[0, 'open'], [0.36, 'low'], [0.62, 'low'], [1, 'guard']]),
        ...grip(0.4, 0.35 * hit - 0.15 * pre), handR: { s: 1 + 0.12 * hit },
        ...loose(u, { g: 0.5, cycles: 1, back: 18 * hit, tail: 4 }),
      };
    },
  },

  // battle: hit. The head snaps back, the arms are knocked wide, it skids over its heels
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.5 * sh, 2.1 * k, -0.55 - 1.5 * k], [-3 * k, 0, 2 * sh]),
        body: { r: [-9 * k, 2 * sh, 0] }, chest: { r: [-8 * k, 0, 4 * sh - 8 * k] }, head: { r: [-1 * k, 5 * sh, 6 * sh + 8 * k] },
        jaw: { r: [20 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0),
        ...arms(k, [[0, 'guard'], [1, 'flung']]), ...grip(-0.2 * k), earL: { r: [0, 0, 20 * k] }, earR: { r: [0, 0, -20 * k] },
        ...merge(loose(u, { g: 1, cycles: 2, back: -12 * k, tail: 4 })),
      };
    },
  },

  // battle: a smaller blow, taken on both forearms
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return {
        ...stance([0, 1.4 * k, -0.55 - 1.5 * k]),
        body: { r: [3 * k, 0, 0] }, chest: { r: [5 * k, 0, 0] }, head: { r: [9 * k, 0, 0] }, jaw: { r: [1 + 3 * k, 0, 0] }, ...eyes(0.08 + 0.6 * k),
        ...arms(k, [[0, 'guard'], [1, 'block']]), ...grip(0.8 * k),
        ...loose(u, { g: 0.6, cycles: 1, back: -8 * k, tail: 3 }),
      };
    },
  },

  // battle: knocked out. A jolt, the knees go, and it sinks with its head bowed and its hands on the ground
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.8 * sway, 1.6 * jolt + 1.0 * d, -0.55 - 5.6 * d], [2 * d, 2 * sway - 3 * d, 0], { R: { p: [-0.6 * d, 2.4 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.8 * d, -0.6 * d, 0], r: [0, 0, 8 * d] } }),
        body: { r: [-7 * jolt + 15 * d, 0, 0] }, chest: { r: [-7 * jolt + 17 * d, -3 * d, 4 * sway] }, head: { r: [-14 * jolt + 9 * d, 10 * d, 6 * sway + 14 * d] },
        jaw: { r: [16 * jolt + 9 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)),
        ...arms(u, [[0, 'guard'], [0.14, 'flung'], [0.72, 'low']]), ...grip(-0.2 * jolt + 0.35 * d),
        ...merge(loose(u, { g: 1 - d, cycles: 2, back: -9 * jolt, tail: 4 * (1 - d) }), { hair1: { r: [-12 * d, 16 * d, 0] }, hair2: { r: [-8 * d, 14 * d, 0] } }, lift(-4 * d)),
      };
    },
  },

  // battle / evolution: it rears up and roars, arms wide
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr = Math.sin(TAU * 6 * u) * k;
      return {
        ...stance([0.12 * tr, 0, -0.55 - 1.8 * g - 0.9 * k]),
        body: { r: [6 * g - 5 * k, 0, 0.6 * tr] }, chest: { r: [8 * g - 11 * k, 0, 0.8 * tr], s: [1 + 0.05 * k, 1 + 0.05 * k, 1] }, head: { r: [8 * g + 5 * k, 0, 1.2 * tr] },
        jaw: { r: [32 * k + 2 * tr, 0, 0] }, ...eyes(0.6 * g + 0.2 * k),
        ...arms(u, [[0, 'guard'], [0.18, 'low'], [0.36, 'wide'], [0.84, 'wide'], [1, 'guard']]), ...grip(0.9 * g - 0.3 * k),
        ...loose(u, { g: 1.4, cycles: 3, back: -6 * k, tail: 6 }),
      };
    },
  },

  // sent out: it lands in a deep crouch on its claws and rises
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return {
        ...stance([0, -0.6 * c, -0.55 - 4.9 * c + 0.4 * over]),
        body: { r: [16 * c - 2 * over, 0, 0] }, chest: { r: [14 * c - 4 * over, 0, 0] }, head: { r: [-6 * c - 4 * over, 0, 0] },
        jaw: { r: [2 + 9 * over, 0, 0] }, ...eyes(u < 0.2 ? 1 : 0.1),
        ...arms(u, [[0, 'low'], [0.3, 'low'], [0.8, 'guard']]), ...grip(0.3 * c - 0.2 * over),
        ...merge(loose(u, { g: 0.8, cycles: 1, back: 6 * c, tail: 5 }), lift(5 * c)),
      };
    },
  },

  // recalled: fist to palm and a short bow
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return {
        ...stance([0, 0.4 * k, -0.55 - 0.5 * k]),
        body: { r: [10 * k, 0, 0] }, chest: { r: [8 * k, 0, 0] }, head: { r: [9 * k, 0, 0] }, jaw: { r: [1, 0, 0] }, ...eyes(k),
        ...arms(u, [[0, 'guard'], [0.5, 'salute']]), ...grip(0.4 * k, 1.1 * k),
        ...loose(u, { g: 0.5, cycles: 1, back: -4 * k, tail: 3 }),
      };
    },
  },
  };
}
export const clips = fighter({ J, stance, arm, arms, grip, loose });

/**
 * Cosmic Convergence, the film (3.6 s): fist to palm, then a slow circle of the open hands from one side to the other; the arms go wide and call
 * the four in, lift them over its head and bear them there without a breath; at 1.60 it casts them with a stamping step.
 */
clips.signature = {
  seconds: TT, at: KEYS,
  pose: (t, u) => {
    const bow = swell(t, 0.02, 0.26, 0.3, 0.5); const form = swell(t, 0.3, 0.46, 0.62, 0.86); const call = swell(t, 0.62, 0.84, 0.92, 1.24); const bear = swell(t, 0.94, 1.28, 1.585, 1.62); const strain = swell(t, 0.8, 1.1, 1.38, 1.44); const hit = swell(t, 1.585, 1.655, 2.5, 3.05);
    const x = form * Math.sin(((t - 0.3) / 0.56) * TAU); const z = form * Math.cos(((t - 0.3) / 0.56) * TAU); const q = strain * strainOf(t); const w = strain * strainOf(t, 2); const rock = hit * Math.exp(-Math.max(0, t - 1.69) * 5) * Math.sin(Math.max(0, t - 1.69) * 16);
    const step = swell(t, 1.57, 1.65, 2.6, 3.0); const air = win(t, 1.55, 1.66, 0.035) + 0.8 * win(t, 2.6, 3.0, 0.16);
    return {
      ...stance([1.6 * x + 0.06 * q, 1.1 * bear - 3.8 * hit, -0.55 - 0.5 * bow - 1.5 * form - 1.2 * call - 0.5 * bear - 2.6 * hit - 0.4 * rock], [-2 * bear + 5 * hit, 0, 4 * x], { R: { p: [0, -4.4 * step, 1.7 * air], r: [-10 * air, 0, 0] } }),
      body: { r: [6 * bow + 2 * form - 3 * call - 5 * bear + 8 * hit, 0, 5 * x + 0.4 * w] }, chest: { r: [7 * bow + 2 * form - 7 * call - 7 * bear + 10 * hit + 1.4 * rock + 0.4 * q, 1.5 * x, 11 * x + 0.6 * w], s: [1 + 0.03 * call + 0.03 * bear, 1 + 0.04 * call + 0.03 * bear, 1] },
      head: { r: [9 * bow + 2 * form - 4 * call - 9 * bear - 13 * hit + 0.7 * w, 0, -5 * x + 0.8 * q] }, jaw: { r: [2 + 7 * strain + 26 * swell(t, 1.585, 1.63, 2.0, 2.5), 0, 0] },
      ...eyes(0.08 + 0.92 * win(t, 0.02, 0.34, 0.1) + 0.45 * form - 0.08 * bear + 0.9 * win(t, 2.66, 2.78, 0.05)),
      ...arms(t, [[0, 'guard'], [0.24, 'salute'], [0.32, 'salute'], [0.48, 'open'], [0.62, 'open'], [0.84, 'span'], [0.94, 'span'], [1.28, 'bear'], [1.585, 'bear'], [1.645, 'cast'], [2.4, 'cast'], [2.8, 'open'], [3.25, 'guard']], [0.4 * x + 0.012 * q, 0, 0.45 * z + 0.015 * w]),
      ...grip(0.3 * bow - 0.15 * form - 0.3 * call - 0.25 * bear - 0.3 * hit, 0.9 * bow - 0.15 * form - 0.3 * call - 0.25 * bear - 0.3 * hit),
      ...loose(u, { g: 1.1 + 0.6 * strain, cycles: 6, back: -5 * bear, tail: 4, tailCycles: 2 }),
    };
  },
};

/**
 * A rig on this body: `joints` go behind the base's, `layer(name, t, u, seconds)` is laid over every clip, `more` are extra or
 * replacing clips, `tail: false` leaves the fur tail's links out for a form that brings its own, `skip` are
 * clips it goes without (a form trades the swat at its tail for its own fidget).
 */
export function makeRig({ joints = [], layer = null, more = {}, tail = true, drop = [], upright = [], skip = [] } = {}) {
  const all = Object.fromEntries(Object.entries({ ...clips, ...more }).filter(([n]) => !skip.includes(n)));
  const over = Object.fromEntries([...baseJoints, ...joints].map((j) => [j.name, j.parent]));
  // `upright` joints (flames) take back every turn above them, so they keep pointing at the sky
  const stand = (pose) => {
    for (const n of upright) {
      let M = null;
      for (let j = over[n]; j; j = over[j]) { const r = pose[j]?.r; if (r) M = M ? mm(matR(r), M) : matR(r); }
      if (M) { const q = (pose[n] ??= {}); q.r = euler(q.r ? mm(tr(M), matR(q.r)) : tr(M)); }
    }
    return pose;
  };
  return atHome(trailing(rigDef({
    joints: [...baseJoints.filter((j) => !drop.includes(j.name)), ...(tail ? tailJoints : []), ...joints],
    clips: Object.fromEntries(Object.entries(all).map(([n, c]) => [n, { ...c, pose: (t, u) => stand(merge(c.pose(t, u), layer?.(n, t, u, c.seconds))) }])),
  }), [[tails, { k: 260, c: 19, most: 9, floor: 5.5 }], [['hair1', 'hair2'], { k: 200, c: 11, most: 24 }], [['skirtF'], { k: 150, c: 10, most: 26, end: [0, -1, -7] }], [['skirtB'], { k: 150, c: 10, most: 26, end: [0, 1, -7] }]],
  { wind: (t, n) => { if (n.startsWith('tail')) return [0, 40 * swell(t, 1.6, 1.68, 1.85, 2.1), 10 * swell(t, 0.95, 1.25, 1.4, 1.45)]; const k = 160 * swell(t, 0.95, 1.25, 1.4, 1.45); return [12 * Math.sin(t * 23 + n.length), 200 * swell(t, 1.6, 1.68, 1.85, 2.1), k * (0.7 + 0.3 * Math.sin(t * 37 + n.length))]; } }));
}

export default makeRig();

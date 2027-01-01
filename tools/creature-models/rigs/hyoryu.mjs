// Hyoryu's rig: a frost serpent rearing up out of a figure eight. The model is a sculpt (sculpt/hyoryu.mjs) that brings its
// own skin weights; the pivots come from there. The coil stays on the ground (root), the body rises out of it in four
// links (spine1..3, neck), the rest of the coil is a chain of eight to the blade (tail1..8).
//
// Hyoryu Majin (hyoryu_majin.mjs) shares this skeleton: make({ clips }) lets a form change or add clips.
import { J, TAIL_JOINTS, eyeFrame } from '../sculpt/hyoryu.mjs';
import { K, TAU, both, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { beat } from './lib/fly.mjs';
import { euler, tr } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes } from './lib/pose.mjs';
import { KEYS, TT, atHome, strainOf, swell, trailing } from './lib/signature.mjs';

const SIDES = ['L', 'R'];
const spine = ['spine1', 'spine2', 'spine3', 'neck'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const mane = ['mane1', 'mane2', 'mane3'];

const joints = [
  { name: 'root', at: J.root },
  ...spine.map((n, i) => ({ name: n, parent: i ? spine[i - 1] : 'root', at: J[n] })),
  { name: 'head', parent: 'neck', at: J.head },
  { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: euler(tr(eyeFrame(s))) })),
  ...SIDES.map((s) => ({ name: `fin${s}`, parent: 'head', at: J.fin[s] })),
  { name: 'crest', parent: 'head', at: J.crest },
  ...mane.map((n, i) => ({ name: n, parent: i ? mane[i - 1] : 'head', at: J.mane[i] })),
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'spine3', at: J.shoulder[s] },
    { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] },
    { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
    { name: `wing${s}`, parent: 'spine3', at: J.wing[s] },
    { name: `wing2${s}`, parent: `wing${s}`, at: J.wing2[s] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'root', at: J.tail[i] })),
  { name: 'ice1', parent: 'root', at: J.ice[0] },
  { name: 'ice2', parent: 'root', at: J.ice[1] },
];

// ---- pieces ---------------------------------------------------------------------------------------------------------

/** Arm poses as [upper arm, forearm] directions for the left arm; 'guard' is the rest: right claw raised, left one low. */
export const ARMS = {
  open: [[0.8, -0.1, -0.5], [0.45, -0.8, 0.4]],
  back: [[0.62, 0.62, -0.5], [0.3, -0.7, 0.2]],
  strike: [[0.3, -0.95, 0.35], [-0.16, -1, 0.42]],
  raise: [[0.72, -0.3, 0.42], [0.35, -0.45, 0.85]],
  ward: [[0.45, -0.85, -0.05], [-0.62, -0.45, 0.72]],
  limp: [[0.62, -0.62, -0.5], [0.2, -0.95, 0.1]],
  offer: [[0.5, -0.75, -0.3], [0.05, -0.8, 0.55]],
  fly: [[0.5, 0.35, -0.8], [0.1, -0.1, -0.95]],
  hold: [[0.85, -0.55, 0.3], [-0.1, -0.85, 0.75]],        // the signature: the flower held open between two claws ...
  shut: [[0.42, -0.95, 0.1], [-0.75, -0.8, 0.3]],         // ... and closed
};
const { arm, arms } = armPoser(J, ARMS);

/** The upright body: a lean shared over the links (rx > 0 forward) plus an S running up it. */
function rear(u, { lean = 0, tilt = 0, twist = 0, sway = 0, roll = 0, cycles = 1, lag = 0.14 } = {}) {
  return Object.fromEntries(spine.map((n, i) => [n, { r: [lean / 4, tilt / 4 + roll * osc(u, cycles, -lag * i), twist / 4 + sway * osc(u, cycles, -lag * i)] }]));
}
/** The coil behind it: hardly any play where it lies on the ground, a lash at the blade. `lift` raises the blade's end. */
function coil(u, { amp = 1, cycles = 1, lag = 0.09, lift = 0, curl = 0 } = {}) {
  return merge(
    wave(tails, u, { cycles, lag, amp: [0.45 * amp, 0.35 * amp, 0.9 * amp], grow: 0.55 }),
    Object.fromEntries(tails.slice(4).map((n, i) => [n, { r: [curl * 0.3, lift * (0.4 + 0.3 * i), curl] }])),
  );
}
/** Hair, fins and the ice in the air. `back` streams the mane behind, `up` lifts it, `swirl` turns the splinters round. */
function frost(u, { g = 1, back = 0, up = 0, cycles = 2, ice = 1, swirl = 0, flare = 0 } = {}) {
  return {
    crest: { r: [2.6 * g * osc(u, cycles) - back * 0.6 - up, 1.5 * g * osc(u, cycles, 0.3), 0] },
    ...Object.fromEntries(mane.map((n, i) => [n, { r: [back * 0.7 + up * 0.8 + (1.3 + 0.8 * i) * g * osc(u, cycles, -0.13 * i), 0, (1.1 + 0.7 * i) * g * osc(u, Math.max(1, Math.round(cycles / 2)), -0.12 * i)] }])),
    finL: { r: [0, -flare * 0.6 - 1.5 * g * osc(u, cycles, 0.2), -flare] }, finR: { r: [0, flare * 0.6 + 1.5 * g * osc(u, cycles, 0.2), flare] },
    ice1: { p: [0, 0, 0.7 * osc(u, 1, 0.1)], r: [0, 0, 7 * osc(u, 1) + swirl], s: Math.max(1e-3, ice) },
    ice2: { p: [0, 0, 0.8 * osc(u, 1, 0.55)], r: [0, 0, 8 * osc(u, 1, 0.4) - swirl * 0.7], s: Math.max(1e-3, ice) },
  };
}
/** Both wings: `open` spreads them wide and high (1) or folds them back (-1); `flap` beats, the tips lag. */
function wings(open = 0, flap = 0, tip = flap) {
  const shut = Math.max(0, -open); const wide = Math.max(0, open);
  return merge(both('wing', { r: [0, -9 * wide - flap, -10 * wide + 34 * shut] }), both('wing2', { r: [0, -7 * wide - tip * 0.6 + 16 * shut, -6 * wide + 20 * shut] }));
}
const breath = (u, k = 0.014) => ({ spine3: { s: [1 + k * osc(u, 2), 1 + 1.5 * k * osc(u, 2), 1] } });

// ---- clips ----------------------------------------------------------------------------------------------------------

export const CLIPS = {
  // it hangs in its own cold air: a slow S climbs the body, the wings breathe with it, the blade drifts
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.14, 0], [0.25, 15], [0.46, 15], [0.58, -12], [0.8, -12], [0.92, 0]]);
      return merge(rear(u, { lean: 2 * osc(u, 2, 0.1), sway: 1.7, roll: 1.1 }), breath(u), coil(u, { amp: 1.5 }), frost(u), wings(0.06 + 0.06 * osc(u, 2, 0.2), 4.5 * osc(u, 2), 7 * osc(u, 2, -0.12)), {
        head: { r: [2 * osc(u, 2, 0.45) - 1, look * 0.3, look] }, jaw: { r: [1.4 + 1.4 * osc(u, 2, 0.5), 0, 0] },
        ...eyes(Math.max(blinks(u, [[0.33, 0.36], [0.84, 0.87]]), 0.14)),
        ...arm('L', u, [[0, 'guard']], [0.03 * osc(u, 1), 0, 0.07 * osc(u, 2, 0.15)]), ...arm('R', u, [[0, 'guard']], [0.04 * osc(u, 1, 0.3), 0, 0.07 * osc(u, 2, 0.4)]),
        handL: { r: [5 * osc(u, 2, 0.1), 0, 3 * osc(u, 1)] }, handR: { r: [-6 * osc(u, 2, 0.3), 0, 4 * osc(u, 1, 0.4)] },
      });
    },
  },

  // slithering: the wave runs the whole length, the head stays level and looks ahead
  walk: {
    seconds: 0.9,
    pose: (t, u) => merge(rear(u, { lean: 13, sway: 5, roll: 3.4, lag: 0.13 }), coil(u, { amp: 4.2, lag: 0.12 }), frost(u, { g: 1.4, back: -9 }), wings(-0.24, 7 * osc(u, 1), 10 * osc(u, 1, -0.14)), {
      root: { p: [0.9 * osc(u, 1, 0.1), 0, 0.25 + 0.25 * osc(u, 2)], r: [0, 0, 3.5 * osc(u, 1, 0.2)] },
      head: { r: [-9 + 1.5 * osc(u, 2), -3 * osc(u, 1, -0.4), -13 * osc(u, 1, -0.32)] }, jaw: { r: [2, 0, 0] }, ...eyes(0.18),
      ...arm('L', u, [[0, 'guard']], [0, -0.2 * osc(u, 1), 0.05]), ...arm('R', u, [[0, 'guard']], [0, 0.2 * osc(u, 1), 0.05]),
    }),
  },

  // fidget: something moved; the neck cranes round after it, the fins stand up
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => {
      const a = K(u, [[0, 0], [0.16, 1], [0.44, 1], [0.6, -0.8], [0.8, -0.8], [0.96, 0]]);
      const on = win(u, 0.02, 0.96, 0.14);
      return merge(rear(u, { lean: 5 * on, twist: 14 * a, tilt: 5 * a, sway: 0.8 }), coil(u, { amp: 1.4 }), frost(u, { flare: 13 * on }), wings(0.2 * on, 3 * osc(u, 2)), {
        head: { r: [4 * on, 8 * a, 20 * a] }, jaw: { r: [2, 0, 0] }, ...eyes(0.12 + 0.35 * on + blinks(u, [[0.5, 0.54]])),
        ...arms(0, [[0, 'guard']], [0.05 * on, 0, 0.12 * on]),
      });
    },
  },

  // fidget: it spreads the crystal wings, holds them up to the light, and folds them again with a shiver
  idle_spread: {
    seconds: 3,
    pose: (t, u) => {
      const open = win(u, 0.1, 0.74, 0.16);
      const sh = Math.sin(TAU * 9 * u) * win(u, 0.74, 0.93, 0.05);
      return merge(rear(u, { lean: -15 * open, sway: 1 }), coil(u, { amp: 1.6, lift: 3 * open }), frost(u, { up: -6 * open, flare: 12 * open, swirl: 24 * open }), wings(1.35 * open, 5 * sh, 9 * sh), {
        head: { r: [-3 * open + 2 * sh, 0, 3 * sh] }, jaw: { r: [3 * open, 0, 0] }, ...eyes(0.14 + 0.85 * win(u, 0.3, 0.68, 0.08)),
        ...arms(u, [[0, 'guard'], [0.24, 'open'], [0.66, 'open'], [0.86, 'guard']]),
      });
    },
  },

  // fidget: it calls the frost: a claw turns over, and the splinters in the air wheel round after it
  idle_frost: {
    seconds: 3.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.76, 1], [0.95, 0]]);
      const w = Math.sin(TAU * 1.5 * u) * on;
      return merge(rear(u, { lean: 6 * on, twist: -7 * on, sway: 1 }), coil(u, { amp: 1.6 }), frost(u, { flare: 7 * on, swirl: 62 * K(u, [[0, 0], [0.4, 1], [0.6, 1], [1, 0]]), ice: 1 + 0.55 * on }), wings(0.35 * on, 4 * osc(u, 2)), {
        ice1: { p: [0, 0, 3.4 * on] }, ice2: { p: [0, 0, -2.6 * on] },
        head: { r: [7 * on, -5 * on, -15 * on] }, jaw: { r: [3 + 4 * on, 0, 0] }, ...eyes(0.16 + 0.28 * on + blinks(u, [[0.82, 0.86]])),
        ...arm('R', u, [[0, 'guard'], [0.22, 'offer'], [0.74, 'offer'], [0.94, 'guard']], [0.12 * w, 0, 0.1 * w]), ...arm('L', u, [[0, 'guard'], [0.24, 'open'], [0.74, 'open'], [0.94, 'guard']]),
        handR: { r: [18 * w, 0, 20 * w] },
      });
    },
  },

  // battle: it draws back into a tight S, wings up, the right claw cocked
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return merge(rear(u, { lean: -26 * w, twist: -12 * w }), coil(u, { amp: 1.2, lift: 4 * w }), frost(u, { g: 0.4, up: -5 * w, flare: 12 * w, cycles: 1, ice: 1 - 0.2 * w }), wings(1.0 * w), {
        head: { r: [23 * w, 0, 10 * w] }, jaw: { r: [9 * w, 0, 0] }, ...eyes(0.14 + 0.3 * w),
        ...arm('R', u, [[0, 'guard'], [0.85, 'back']]), ...arm('L', u, [[0, 'guard'], [0.85, 'offer']]),
      });
    },
  },

  // battle: the strike: the whole body whips forward, claw first, jaws wide, the wings slamming down; lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.28, 0]]); const hit = K(u, [[0.06, 0], [0.38, 1], [0.62, 1], [1, 0]]);
      return merge(rear(u, { lean: -26 * pre + 42 * hit, twist: -12 * pre + 16 * hit }), coil(u, { amp: 1.5, lift: 6 * hit }), frost(u, { g: 0.4, back: -16 * hit, cycles: 1, flare: 14 * hit, swirl: 26 * hit }), wings(1.0 * pre - 0.15 * hit, -26 * hit, -34 * hit), {
        head: { r: [23 * pre - 27 * hit, 0, 10 * pre - 13 * hit] }, jaw: { r: [30 * hit + 6 * pre, 0, 0] }, ...eyes(0.34),
        ...arm('R', u, [[0, 'back'], [0.08, 'back'], [0.38, 'strike'], [0.62, 'strike'], [1, 'guard']]), ...arm('L', u, [[0, 'offer'], [0.36, 'back'], [0.62, 'back'], [1, 'guard']]),
        handR: { s: 1 + 0.18 * hit, r: [-16 * hit, 0, 0] },
      });
    },
  },

  // battle: hit. The neck snaps back, the wings and the claws are thrown open, the blade whips
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return merge(rear(u, { lean: -24 * k, tilt: 10 * sh, twist: 8 * sh }), coil(u, { amp: 3, cycles: 2 }), frost(u, { up: 7 * k, flare: 18 * k, swirl: -20 * k }), wings(0.4 * k, 9 * sh, 14 * sh), {
        head: { r: [-14 * k, 6 * sh, 8 * sh + 8 * k] }, jaw: { r: [21 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0.1), ...arms(k, [[0, 'guard'], [1, 'open']]),
      });
    },
  },

  // battle: a smaller blow, taken behind crossed claws and lowered wings
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return merge(rear(u, { lean: -13 * k }), coil(u, { amp: 1.2 }), frost(u, { g: 0.6, cycles: 1, flare: -8 * k }), wings(0, -18 * k, -26 * k), {
        head: { r: [17 * k, 0, 0] }, jaw: { r: [1, 0, 0] }, ...eyes(0.14 + 0.6 * k), ...arms(k, [[0, 'guard'], [1, 'ward']]),
      });
    },
  },

  // battle: knocked out. A jolt, then the body folds forward over its own coil, the wings slide down, the ice falls
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.62); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return merge(rear(u, { lean: -18 * jolt + 58 * d, tilt: 9 * sway - 34 * d, twist: -10 * d }), coil(u, { amp: 1.6 * (1 - d), lift: -1.5 * d, curl: 3 * d }), frost(u, { g: 1 - d, up: 6 * jolt, ice: 1 - smooth((u - 0.1) / 0.5) }), both('wing', { r: [12 * d, 22 * d, -22 * d] }), both('wing2', { r: [0, 16 * d, -8 * d] }), {
        ice1: { p: [0, 0, -6 * d] }, ice2: { p: [0, 0, -8 * d] },
        head: { r: [-14 * jolt - 4 * d, 6 * d, 6 * sway + 24 * d] }, jaw: { r: [16 * jolt + 9 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)),
        ...arms(u, [[0, 'guard'], [0.14, 'open'], [0.74, 'limp']]),
      });
    },
  },

  // battle / evolution: it gathers, then rears to its full height and roars, wings and claws flung wide
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr2 = Math.sin(TAU * 6 * u) * k;
      return merge(rear(u, { lean: 22 * g - 20 * k, twist: 1.5 * tr2 }), coil(u, { amp: 2, cycles: 2, lift: 6 * k }), frost(u, { g: 1.3, cycles: 3, up: -9 * k, flare: 18 * k, swirl: 46 * k, ice: 1 + 0.4 * k }), wings(-0.4 * g + 1.5 * k, 2.5 * tr2, 5 * tr2), {
        head: { r: [14 * g - 7 * k, 0, 1.4 * tr2] }, jaw: { r: [33 * k + 2 * tr2, 0, 0] }, ...eyes(0.6 * g + 0.12),
        ...arms(u, [[0, 'guard'], [0.18, 'ward'], [0.36, 'raise'], [0.84, 'raise'], [1, 'guard']]),
      });
    },
  },

  // sent out: it comes down folded over its coil, then unrolls upwards and the wings burst open
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.16) / 0.5); const over = win(u, 0.5, 0.98, 0.16);
      return merge(rear(u, { lean: 46 * c - 13 * over }), coil(u, { amp: 1.6, curl: 3 * c }), frost(u, { g: 0.7, cycles: 1, up: 6 * c, flare: 10 * over, swirl: -50 * c, ice: smooth(u / 0.5) }), wings(0.9 * over), both('wing', { r: [12 * c, 20 * c, -26 * c] }), both('wing2', { r: [0, 12 * c, 0] }), {
        head: { r: [-6 * c - 6 * over, 0, 0] }, jaw: { r: [2 + 12 * over, 0, 0] }, ...eyes(u < 0.26 ? 1 : 0.14), ...arms(u, [[0, 'limp'], [0.3, 'limp'], [0.62, 'open'], [1, 'guard']]),
      });
    },
  },

  // recalled: a long bow, the wings folding shut behind it
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return merge(rear(u, { lean: 26 * k }), coil(u, { amp: 1.2 }), frost(u, { g: 0.5, cycles: 1, swirl: 30 * k }), wings(-0.85 * k), {
        head: { r: [10 * k, 0, 0] }, jaw: { r: [1, 0, 0] }, ...eyes(k), ...arms(u, [[0, 'guard'], [0.5, 'ward']]),
      });
    },
  },
};

/** Ewa Utopia's free flight (lib/fly.mjs has the plain version): slow, wide beats, the body stretched ahead, the coil trailing. */
export const FLY = {
  seconds: 1.8,
  pose: (t, u) => {
    const w = beat(u, 2); const w2 = beat(u, 2, 0.1); const flap = (x) => (x > 0 ? 30 * x : 26 * x);
    const rise = 0.9 * (1 - smooth((w + 1) / 2));
    return merge(rear(u, { lean: 30 + 3 * osc(u, 2), sway: 2, roll: 1.2 }), coil(u, { amp: 3, lag: 0.1, lift: 4 }), frost(u, { g: 1.4, back: -12, ice: 0.7 }), wings(0.3, flap(w), flap(w2) * 0.9), {
      root: { p: [0, 0, rise], r: [6, 0, 0] }, head: { r: [-27 - 2 * osc(u, 2), 0, 2 * osc(u, 1)] }, jaw: { r: [2, 0, 0] }, ...eyes(0.2),
      ...arms(0, [[0, 'fly']], [0, 0.05 * osc(u, 2), 0]),
    });
  },
};

/**
 * Crimson Lotus Prison, the film (3.6 s): the head comes down and it lets one long breath go; it rears to its full height, wings wide, and
 * roars the cold out over the lake; it holds the flower open between its claws, without a tremor. At 1.60 the claws come together and the
 * petals with them; at 2.10 the right one is a fist, and the heart of the flower turns red; at 2.45 it throws it open again and the ice bursts.
 */
export const SIGNATURE = {
  seconds: TT, at: [...KEYS, 2.07, 2.1, 2.13, 2.42, 2.46],
  pose: (t, u) => {
    const low = swell(t, 0.02, 0.2, 0.34, 0.66); const tall = swell(t, 0.36, 0.76, 1.0, 1.34); const roar = swell(t, 0.62, 0.76, 1.02, 1.2); const hold = swell(t, 1.04, 1.36, 1.585, 1.63);
    const shut = swell(t, 1.585, 1.66, 2.4, 2.46); const fist = swell(t, 2.05, 2.1, 2.38, 2.44); const free = swell(t, 2.41, 2.5, 2.8, 3.2); const strain = Math.max(0.9 * swell(t, 0.72, 0.84, 1.0, 1.1), 0.7 * swell(t, 2.1, 2.2, 2.36, 2.42)); const hush = swell(t, 1.36, 1.44, 1.585, 1.6);
    const q = strain * strainOf(t); const w = strain * strainOf(t, 2); const live = 1 - hush;
    return merge(rear(u, { lean: 24 * low - 36 * tall - 9 * hold + 17 * shut + 7 * fist - 17 * free, twist: 3 * low + 6 * shut - 5 * free + 1.4 * q, sway: 1.8 * live, roll: 1.2 * live, cycles: 3 }),
      coil(u, { amp: 1.5 * live, cycles: 3, lift: 4 * tall + 5 * free, curl: 1.4 * shut }), frost(u, { g: 0.8 * live, up: -8 * tall, back: -8 * shut, flare: 16 * tall + 8 * hold + 14 * free, swirl: 60 * tall + 30 * hold - 40 * free, cycles: 4, ice: 1 + 0.4 * tall }),
      wings(-0.55 * low + 1.8 * tall + 0.9 * hold - 0.25 * shut + 1.4 * free, -12 * shut + 2 * q, -20 * shut + 4 * q), {
        head: { r: [-10 * low - 12 * tall + 10 * hold - 7 * shut - 4 * fist - 4 * free + 1.2 * q, 0, 1.4 * w] }, jaw: { r: [1.4 + 15 * swell(t, 0.08, 0.2, 0.4, 0.56) + 33 * roar + 5 * hold + 12 * fist + 26 * free + 1.6 * q, 0, 0] },
        ...eyes(0.14 + 0.36 * low - 0.1 * tall + 0.3 * hold + 0.22 * shut + 0.7 * win(t, 2.86, 2.98, 0.05)),
        ...arm('L', t, [[0, 'guard'], [0.24, 'offer'], [0.42, 'offer'], [0.76, 'raise'], [1.02, 'raise'], [1.36, 'hold'], [1.585, 'hold'], [1.65, 'shut'], [2.4, 'shut'], [2.48, 'open'], [2.8, 'open'], [3.3, 'guard']], [0, 0.015 * q, 0.02 * w]),
        ...arm('R', t, [[0, 'guard'], [0.24, 'open'], [0.42, 'open'], [0.76, 'raise'], [1.02, 'raise'], [1.36, 'hold'], [1.585, 'hold'], [1.65, 'shut'], [2.04, 'shut'], [2.1, 'strike'], [2.38, 'strike'], [2.48, 'raise'], [2.8, 'raise'], [3.3, 'guard']], [0, 0.015 * w, 0.02 * q]),
        handL: { r: [-22 * tall - 30 * hold + 20 * shut, 0, 0] }, handR: { r: [-22 * tall - 30 * hold + 20 * shut + 26 * fist - 30 * free, 0, 0], s: 1 + 0.12 * fist },
      });
  },
};
/** The mane follows by itself in it, and comes and goes from the idle. */
export const chilled = (def) => atHome(trailing(def, [
  [mane, { k: 120, c: 9, most: 24, end: [0, 2, -7] }], [['crest'], { k: 260, c: 12, most: 16, end: [0, 3, 4] }],
], { wind: (t) => [14 * Math.sin(t * 8), 120 * swell(t, 0.62, 0.76, 1.0, 1.2) + 160 * swell(t, 2.42, 2.48, 2.6, 2.9), 90 * swell(t, 0.62, 0.8, 1.0, 1.2) - 100 * swell(t, 1.6, 1.65, 1.72, 1.9)] }));

/** `only`: just these clips; otherwise they come on top of the base ones. */
export const make = ({ clips = {}, only = false } = {}) => rigDef({ joints, clips: only ? clips : { ...CLIPS, ...clips } });
export { arm, arms, coil, eyes, frost, rear, wings };

// Hyoryu Majin is a battle form and never flies, so only the base has `fly`.
export default chilled(make({ clips: { fly: FLY, signature: SIGNATURE } }));

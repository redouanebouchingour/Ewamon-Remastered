// Voidraxis's rig: a serpent-dragon standing up out of its own coil. The model is a sculpt (sculpt/voidraxis.mjs) with its
// own skin weights; this file has the skeleton and the clips.
//
// The bottom of the coil is the root and stays on the ground. From it the neck goes up (neck1..neck4, then the head), and
// the loops run the other way to the tail (loop1..3, tail1..4): a wave down either chain bends the body where it
// lies. A turn low in a chain carries everything after it, so the loops' turns stay at a degree or two. The mane, the
// whiskers and the claws (rx > 0 closes them) have their own joints; the arms go through named poses.
import { HANDS, HEAD, J as VOID_J, SPINE } from '../sculpt/voidraxis.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes } from './lib/pose.mjs';
import { KEYS, TT, atHome, strainOf, swell, trailing } from './lib/signature.mjs';

const SIDES = ['L', 'R'];
const names = SPINE.map((s) => s[0]);
const ROOT = names.indexOf('root');
const necks = ['neck1', 'neck2', 'neck3', 'neck4'];
const loops = names.slice(ROOT + 1);
const handRot = (s) => euler([0, 1, 2].map((i) => HANDS[s].map((a) => a[i])));

/**
 * The rig as a form may change it (rigs/voidraxis_tenjin.mjs): `J` its pivots, `joints` more of them, `arms` more arm poses, `jaw` how far the mouth
 * opens for each angle asked, `clips(tools, clips)` clips of its own, `add(name, t, u, pose)` a layer over every clip, `wind` the signature's own wind.
 */
export function makeRig(o = {}) {
const J = o.J ?? VOID_J;
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...necks.map((n, i) => ({ name: n, parent: i ? necks[i - 1] : 'root', at: J[n] })),
  { name: 'head', parent: 'neck4', at: J.head },
  { name: 'jaw', parent: 'head', at: J.jaw },
  ...loops.map((n, i) => ({ name: n, parent: i ? loops[i - 1] : 'root', at: J[n] })),
  { name: 'maneT', parent: 'head', at: J.maneT }, { name: 'maneL', parent: 'head', at: J.maneL }, { name: 'maneR', parent: 'head', at: J.maneR },
  { name: 'mane1', parent: 'neck4', at: J.mane1 }, { name: 'mane2', parent: 'neck3', at: J.mane2 },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [HEAD.pitch, s === 'L' ? -20 : 20, 0] },
    { name: `whis${s}1`, parent: 'jaw', at: J.whis[`${s}1`] }, { name: `whis${s}2`, parent: `whis${s}1`, at: J.whis[`${s}2`] },
    { name: `arm${s}`, parent: 'neck2', at: J.shoulder[s] },
    { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] },
    { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s], rot: handRot(s) },
    { name: `claw${s}`, parent: `hand${s}`, at: J.claw[s], rot: handRot(s) },
  ]),
  ...(o.joints ?? []),
];

// ---- pieces ---------------------------------------------------------------------------------------------------------

const ARMS = {
  rake: [[0.8, -0.35, 0.5], [0.3, -0.45, 1]],              // drawn up to strike
  strike: [[0.45, -1, 0.05], [0.0, -1, -0.12]],
  wide: [[1, -0.25, 0.2], [0.6, -0.55, 0.75]],
  limp: [[0.55, -0.35, -0.8], [0.1, -0.5, -0.9]],
  tuck: [[0.55, -0.5, -0.65], [-0.25, -1, 0.45]],
  flung: [[1, 0.1, 0.1], [0.75, -0.3, 0.7]],
  hook: [[0.35, -0.8, 0.45], [-0.25, -1, 0.35]],           // the signature: both claws in the crack ...
  tear: [[1, -0.35, 0.3], [0.95, -0.5, 0.4]],              // ... and the crack torn open
  ...o.arms,
};
const { arm, arms } = armPoser(J, ARMS);
/** The neck, bottom to top, each [rx, ry, rz], and the head. */
const neck = (a, b, c, d, h) => ({ neck1: { r: a }, neck2: { r: b }, neck3: { r: c }, neck4: { r: d }, head: { r: h } });
const nod = (a, b, c, d, h) => neck([a, 0, 0], [b, 0, 0], [c, 0, 0], [d, 0, 0], [h, 0, 0]);
const jaw = (a) => ({ jaw: { r: [o.jaw ? o.jaw(a) : a, 0, 0] } });
const claws = (l, r = l) => ({ clawL: { r: [l, 0, 0] }, clawR: { r: [r, 0, 0] } });
/** A slow wave through the coil, tail last. */
const coil = (u, g = 1, c = 1) => Object.fromEntries(loops.map((n, i) => { const k = [0.35, 0.5, 0.7, 1.0, 1.6, 3, 6][i]; return [n, { r: [0.5 * k * g * osc(u, c, -0.09 * i), k * g * osc(u, c, 0.1 - 0.09 * i), 0.8 * k * g * osc(u, c, 0.3 - 0.09 * i)] }]; }));
/** The mane and the whiskers in a wind of their own: `back` streams them behind, `up` lifts them. */
const windy = (u, { g = 1, c = 2, back = 0, up = 0 } = {}) => ({
  maneT: { r: [2.4 * g * osc(u, c) - back * 0.7 + up * 0.6, 2 * g * osc(u, c, 0.3), 0] },
  maneL: { r: [1.4 * g * osc(u, c, 0.2), -2.4 * g * osc(u, c, 0.1) - up * 0.8, 2.4 * g * osc(u, c, 0.4) + back * 0.7] },
  maneR: { r: [1.4 * g * osc(u, c, 0.7), 2.4 * g * osc(u, c, 0.6) + up * 0.8, -2.4 * g * osc(u, c, 0.9) - back * 0.7] },
  mane1: { r: [2.4 * g * osc(u, c, -0.15) + up * 0.7 - back * 0.2, 0, 2 * g * osc(u, c, 0.2)] },
  mane2: { r: [2.8 * g * osc(u, c, -0.3) + back * 0.8 + up * 0.5, 0, 2 * g * osc(u, c, 0.05)] },
  whisL1: { r: [3 * g * osc(u, c, 0.1), -4 * g * osc(u, c, 0.2) - up * 0.6, 4 * g * osc(u, c, 0.3) + back * 0.9] }, whisL2: { r: [5 * g * osc(u, c, -0.1), -8 * g * osc(u, c, 0) - up * 0.6, 6 * g * osc(u, c, 0.1) + back] },
  whisR1: { r: [3 * g * osc(u, c, 0.6), 4 * g * osc(u, c, 0.7) + up * 0.6, -4 * g * osc(u, c, 0.8) - back * 0.9] }, whisR2: { r: [5 * g * osc(u, c, 0.4), 8 * g * osc(u, c, 0.5) + up * 0.6, -6 * g * osc(u, c, 0.6) - back] },
});
const J0 = 13;   // the mouth hangs open, as drawn

// ---- clips ----------------------------------------------------------------------------------------------------------

const clips = {
  // the neck weaves like a cobra's, a wave runs down through the coil, the claws knead the air
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const s = osc(u, 1); const c = osc(u, 1, 0.25); const look = K(u, [[0, 0], [0.18, 0], [0.32, 9], [0.48, 9], [0.62, -9], [0.82, -9], [0.95, 0]]);
      return {
        ...neck([0.8 * c, 1.2 * s, 0], [-1.2 * c, 1.2 * s, 0], [1 * osc(u, 2, 0.1), -1.2 * s, 1.5 * s], [0.8 * osc(u, 2, 0.3), -1.2 * s, look * 0.35], [1.2 * osc(u, 2, 0.45), look * 0.2, look * 0.65]),
        ...jaw(J0 + 3 * osc(u, 2, 0.2)), ...eyes(blinks(u, [[0.36, 0.4], [0.88, 0.92]])), ...coil(u), ...windy(u),
        ...arm('L', u, [[0, 'guard']], [0.06 * osc(u, 1, 0.1), 0, 0.09 * osc(u, 2, 0.2)]), ...arm('R', u, [[0, 'guard']], [0.06 * osc(u, 1, 0.4), 0, 0.09 * osc(u, 2, 0.55)]), ...claws(4 + 14 * osc(u, 2, 0.1), 4 + 14 * osc(u, 2, 0.5)),
      };
    },
  },

  // it pours itself forward: the wave runs hard through the loops, the head holds level over it
  walk: {
    seconds: 1.1,
    pose: (t, u) => {
      const s = osc(u, 1); const c = osc(u, 1, 0.25);
      return {
        root: { p: [0.7 * s, -0.5, 0.35 * (0.5 + 0.5 * osc(u, 2))], r: [0, 0, 2 * c] }, ...neck([6, 2.6 * s, 2 * c], [3, 1.6 * s, 2 * c], [-3, -2.4 * s, -2 * c], [-3, -2.4 * s, -2 * c], [-4, 0, -2.5 * c]),
        ...jaw(J0 - 3), ...eyes(0), ...coil(u, 2.2), ...windy(u, { g: 1.3, back: 10 }),
        ...arm('L', u, [[0, 'guard']], [0, 0.22 * c, 0.1 * s]), ...arm('R', u, [[0, 'guard']], [0, -0.22 * c, -0.1 * s]), ...claws(10),
      };
    },
  },

  // fidget: the head swings round on the long neck to look past its own coil
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.74, 1], [0.95, 0]]);
      return {
        ...neck([0, 2 * on, 2 * on], [2 * on, 2 * on, 3 * on], [0, 3 * on, 6 * on], [0, 3 * on, 10 * on], [3 * on + osc(u, 2), 7 * on, 16 * on]), ...jaw(J0 - 6 * on), ...eyes(0.35 * on + blinks(u, [[0.88, 0.92]])),
        ...coil(u), ...windy(u), ...arm('L', u, [[0, 'guard']]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.12 * on]), ...claws(4, 4 + 16 * on),
      };
    },
  },

  // fidget: it draws its claws through the air, one hand after the other, and hisses
  idle_rake: {
    seconds: 2.6,
    pose: (t, u) => {
      const a = K(u, [[0.12, 0], [0.24, 1], [0.32, 1], [0.44, 0]]); const b = K(u, [[0.42, 0], [0.54, 1], [0.62, 1], [0.76, 0]]);
      return {
        ...neck([2 * (a + b), 0, 0], [3 * (a + b), 0, 3 * (a - b)], [0, 0, 4 * (a - b)], [-2 * (a + b), 0, -3 * (a - b)], [-3 * (a + b), 0, -4 * (a - b)]), ...jaw(J0 + 14 * win(u, 0.14, 0.72, 0.1)), ...eyes(0.25 * (a + b)), ...coil(u, 1.2), ...windy(u, { g: 1.3 }),
        ...arm('R', u, [[0, 'guard'], [0.14, 'rake'], [0.26, 'strike'], [0.34, 'strike'], [0.52, 'guard']]), ...arm('L', u, [[0, 'guard'], [0.3, 'guard'], [0.44, 'rake'], [0.56, 'strike'], [0.64, 'strike'], [0.9, 'guard']]),
        ...claws(4 - 14 * win(u, 0.36, 0.52, 0.06) + 40 * b, 4 - 14 * win(u, 0.06, 0.22, 0.06) + 40 * a),
      };
    },
  },

  // battle: the neck coils back over the body, jaws opening, both claws up
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { root: { p: [0, 0.8 * w, 0] }, ...nod(-7 * w, -9 * w, 3 * w, 8 * w, 9 * w), ...jaw(J0 + 8 * w), ...eyes(0.2 * w), ...coil(0, 0), ...windy(u, { g: 0.3, c: 1, back: -7 * w, up: 5 * w }), ...arms(u, [[0, 'guard'], [0.85, 'rake']]), ...claws(4 - 14 * w) };
    },
  },

  // battle: it strikes like a snake, the whole neck thrown at the foe; the jaws shut at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.3, 0]]); const hit = K(u, [[0.08, 0], [0.4, 1], [0.62, 1], [1, 0]]); const open = K(u, [[0, 8], [0.28, 26], [0.42, -8], [0.62, -8], [1, 0]]);
      return {
        root: { p: [0, 0.8 * pre - 3.0 * hit, 0] }, ...nod(-7 * pre + 15 * hit, -9 * pre + 17 * hit, 3 * pre - 4 * hit, 8 * pre - 12 * hit, 9 * pre - 12 * hit), ...jaw(J0 + open), ...eyes(0.15), ...coil(u, 0),
        ...windy(u, { g: 0.4, c: 1, back: -7 * pre + 20 * hit, up: 5 * pre }), ...arms(u, [[0, 'rake'], [0.12, 'rake'], [0.4, 'strike'], [0.62, 'strike'], [1, 'guard']]), ...claws(-10 * pre + 34 * hit),
      };
    },
  },

  // battle: hit. The neck whips back, the coil takes the shock
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5);
      return { root: { p: [0.4 * q, 1.6 * k, 0], r: [0, 0, 1.5 * q] }, ...neck([-6 * k, 2 * q, 0], [-8 * k, 2 * q, 0], [-6 * k, 3 * q, 0], [-5 * k, 3 * q, 4 * k], [-9 * k, 5 * q, 8 * k]), ...jaw(J0 + 16 * k), ...eyes(u > 0.06 ? 1 : 0), ...coil(u, 1.2, 2), ...windy(u, { g: 1.2, back: -13 * k }), ...arms(k, [[0, 'guard'], [1, 'flung']]), ...claws(4 - 16 * k) };
    },
  },

  // battle: a smaller blow, the head ducked behind its claws
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { root: { p: [0, 1 * k, 0] }, ...nod(-4 * k, 2 * k, 5 * k, 5 * k, 3 * k), ...jaw(J0 - 11 * k), ...eyes(0.7 * k), ...coil(u, 0), ...windy(u, { g: 0.5, c: 1, back: -7 * k }), ...arms(k, [[0, 'guard'], [1, 'tuck']]), ...claws(4 + 26 * k) };
    },
  },

  // battle: knocked out. The neck sways, gives way link by link, and the head comes down before its coil
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.22, 0.05); const d = smooth((u - 0.14) / 0.6); const e = smooth((u - 0.24) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        root: { p: [0, 1.2 * j + 2.4 * d, 0] }, ...neck([-5 * j + 27 * d, 3 * sway, 0], [-6 * j + 30 * d, 2 * sway + 2 * d, 4 * d], [-4 * j + 15 * e, 0, 5 * d], [-2 * j - 6 * e, 0, 5 * d], [-8 * j - 26 * e, 12 * e, 6 * d]),
        ...jaw(J0 + 12 * j - 5 * d), ...eyes(Math.max(j, 1.5 * d)), ...coil(u, 1 - d), ...windy(u, { g: 1 - 0.8 * d, back: -8 * j, up: -8 * d }), ...arms(u, [[0, 'guard'], [0.14, 'flung'], [0.74, 'limp']]), ...claws(4 + 24 * d),
      };
    },
  },

  // battle / evolution: it rears to its full height and roars at the sky, the mane on end
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.36, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k;
      return {
        root: { p: [0, 0, 0] }, ...neck([5 * g - 3 * k, 0, 0], [6 * g - 5 * k, 0, 0.4 * q], [5 * g - 4 * k, 0, 0.6 * q], [4 * g - 4 * k, 0, 0.8 * q], [6 * g - 7 * k, 0, 1.2 * q]), ...jaw(J0 - 8 * g + 20 * k + 2 * q), ...eyes(0.7 * g), ...coil(u, 1.6, 1),
        ...windy(u, { g: 1.6, c: 3, up: 8 * k }), ...arms(u, [[0, 'guard'], [0.18, 'tuck'], [0.38, 'wide'], [0.84, 'wide'], [1, 'guard']], [0, 0, 0.03 * q]), ...claws(4 + 26 * g - 18 * k),
      };
    },
  },

  // sent out: coiled tight with its head down, then it unwinds and stands
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.18) / 0.54); const over = win(u, 0.55, 0.98, 0.16);
      return { root: { p: [0, 1.6 * c, 0], r: [0, 0, -16 * c] }, ...nod(19 * c - 2 * over, 24 * c - 3 * over, 16 * c - 2 * over, 2 * c, -14 * c - 4 * over), ...jaw(J0 - 10 * c + 12 * over), ...eyes(u < 0.3 ? 1 : 0), ...coil(u, 1.5), ...windy(u, { g: 1.2, c: 1, up: 9 * over - 6 * c }), ...arms(u, [[0, 'tuck'], [0.35, 'tuck'], [0.6, 'wide'], [1, 'guard']]), ...claws(4 + 24 * c) };
    },
  },

  // recalled: a slow bow of the long neck
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.4);
      return { root: { p: [0, 0.6 * k, 0] }, ...nod(5 * k, 7 * k, 7 * k, 6 * k, 5 * k), ...jaw(J0 - 11 * k), ...eyes(k), ...coil(u, 0.6), ...windy(u, { g: 0.7, c: 1 }), ...arms(u, [[0, 'guard'], [0.5, 'tuck']]), ...claws(4 + 14 * k) };
    },
  },
};

/**
 * Rift Collapse, the film (3.6 s): it sinks into its own coil, rears to its full height and roars, hooks both claws into the air before it and drags
 * them apart; nothing moves; at 1.60 the neck goes through the hole like a whip, and at 2.1 jaws and claws shut on what was there.
 */
clips.signature = {
  seconds: TT, at: KEYS,
  pose: (t, u) => {
    const low = swell(t, 0.02, 0.32, 0.36, 0.66); const rear = swell(t, 0.36, 0.7, 0.98, 1.24); const roar = swell(t, 0.44, 0.6, 0.86, 1.02); const tear = swell(t, 0.98, 1.36, 1.585, 1.62); const strain = swell(t, 0.96, 1.1, 1.38, 1.44); const hit = swell(t, 1.585, 1.655, 2.12, 2.7); const shut = swell(t, 2.04, 2.1, 2.4, 2.8);
    const q = strain * strainOf(t); const w = strain * strainOf(t, 2); const r = roar * Math.sin(t * TAU * 11); const rock = hit * Math.exp(-Math.max(0, t - 1.68) * 4.5) * Math.sin(Math.max(0, t - 1.68) * 15);
    return {
      root: { p: [0.1 * q, 1.0 * low + 1.2 * tear - 3.0 * hit, 0], r: [0, 0, -7 * low] },
      ...neck([12 * low - 5 * rear - 6 * tear + 13 * hit + rock, 0.8 * w, 0], [14 * low - 6 * rear - 8 * tear + 16 * hit + rock, 0.6 * q, 0.5 * r], [9 * low - 4 * rear + 1 * tear - 3 * hit + rock, 0, 0.7 * r], [2 * low - 3 * rear + 7 * tear - 11 * hit, 0, 0.8 * r + 0.5 * q], [-9 * low - 7 * rear + 8 * tear - 11 * hit + 0.6 * w, 0, 1.2 * r + 0.8 * w]),
      ...jaw(J0 - 11 * low + 23 * roar + 1.5 * r + 6 * strain + 24 * swell(t, 1.585, 1.63, 2.04, 2.09) - 11 * shut), ...eyes(0.95 * win(t, 0.02, 0.27, 0.08) + 0.1 * tear + 0.9 * win(t, 2.7, 2.82, 0.05)),
      ...coil(u, 1.4 + strain - 0.8 * hit, 3), ...windy(u, { g: 0.7, c: 6, up: 9 * rear + 5 * tear, back: 6 * hit }),
      ...arms(t, [[0, 'guard'], [0.3, 'tuck'], [0.4, 'tuck'], [0.62, 'wide'], [0.84, 'wide'], [1.0, 'hook'], [1.06, 'hook'], [1.36, 'tear'], [1.585, 'tear'], [1.65, 'strike'], [2.04, 'strike'], [2.1, 'tuck'], [2.44, 'tuck'], [2.8, 'wide'], [3.25, 'guard']], [0.02 * q, 0, 0.02 * w]),
      ...claws(4 + 24 * low - 14 * rear + 34 * swell(t, 0.94, 1.02, 1.5, 1.6) + 30 * shut + 2 * q - 14 * swell(t, 1.585, 1.64, 1.98, 2.06)),
    };
  },
};

/**
 * The mane hangs: when the neck goes down, the hair would go up with the back of the head like a fan. Each part of it is
 * turned back by how far everything above it has nodded, so that it falls along the neck instead,
 * the locks at the sides parting to either side of it.
 */
const LAY = { maneT: ['neck1', 'neck2', 'neck3', 'neck4', 'head'], maneL: ['neck1', 'neck2', 'neck3', 'neck4', 'head'], maneR: ['neck1', 'neck2', 'neck3', 'neck4', 'head'], mane1: necks, mane2: necks.slice(0, 3) };
function lay(pose) {
  const out = {};
  for (const [j, above] of Object.entries(LAY)) { const nod = above.reduce((a, n) => a + (pose[n]?.r?.[0] ?? 0), pose.root?.r?.[0] ?? 0); const k = Math.max(0, nod - 6); const s = j === 'maneL' ? 1 : j === 'maneR' ? -1 : 0; out[j] = { r: [-(s ? 0.95 : 1.2) * k, s * 0.7 * k, 0] }; }
  return merge(pose, out);
}

if (o.clips) Object.assign(clips, o.clips({ J0, arm, arms, neck, nod, jaw, claws, coil, windy, eyes }));
const def = rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => { const q = lay(merge(c.pose(t, u))); return o.add ? merge(q, o.add(n, t, u, q)) : q; } }])) });
return atHome(trailing(def, [
  [['maneT'], { k: 230, c: 13, most: 26, end: [0, 6, 2] }], [['maneL'], { k: 210, c: 12, most: 26, end: [3, 6, -1] }], [['maneR'], { k: 210, c: 12, most: 26, end: [-3, 6, -1] }], [['mane1'], { k: 180, c: 11, most: 26, end: [0, 6, -3] }], [['mane2'], { k: 160, c: 10, most: 26, end: [0, 5, -5] }],
  [['whisL1', 'whisL2'], { k: 90, c: 10, most: 30 }], [['whisR1', 'whisR2'], { k: 90, c: 10, most: 30 }],
], { wind: o.wind ?? ((t, n) => { const k = 190 * swell(t, 0.4, 0.62, 0.9, 1.1) + 120 * swell(t, 1.0, 1.25, 1.4, 1.45); const b = 380 * swell(t, 1.6, 1.68, 1.85, 2.1); const g = n.startsWith('whis') ? 1.2 : 0.8; return [g * 30 * Math.sin(t * 27 + n.length * 3), g * b, g * k * (0.75 + 0.25 * Math.sin(t * 41 + n.charCodeAt(4)))]; }) }));
}
export default makeRig();

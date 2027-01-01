// Necrion's rig: a crowned flame spirit still chained to its four rings. The model is a sculpt (sculpt/necrion.mjs) with its
// own skin weights; this file has the skeleton and the clips.
//
// It hovers. Everything that burns has joints and lags: two for each flame horn (hair, hair2), the plume, two for each
// ribbon (ribU / ribM / ribD), four down the wisp (tail). The rings (ringU / ringM) bob on their own beat; the chain links
// are weighted between the two things they hang from, so they follow both. Arms go through named poses (armPoser), the
// fingers curl about the hand's own x (claw, rx > 0 closes them). `signature` is Soulchain's film clip (render stage/films/soulchain.ts):
// 3.6 s at its own speed; a toll every quarter second from 0.4 s, the chains are thrown at 1.61 s and snap taut at 2.1 s.
import { HAND, J, TAIL_JOINTS } from '../sculpt/necrion.mjs';
import { K, TAU, both, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { cross, euler } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes } from './lib/pose.mjs';
import { homeward } from './hollowmane_rage.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const HB = [cross(HAND.y, HAND.z), HAND.y, HAND.z];
const HR = euler([0, 1, 2].map((i) => HB.map((a) => a[i])));
const handRot = (s) => (s === 'L' ? HR : [HR[0], -HR[1], -HR[2]]);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'core', parent: 'chest', at: J.core },
  { name: 'head', parent: 'chest', at: J.head },
  { name: 'plume', parent: 'head', at: J.plume },
  { name: 'front', parent: 'body', at: J.front },
  { name: 'backT', parent: 'body', at: J.backT },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [0, s === 'L' ? -24 : 24, 0] },
    { name: `hair${s}`, parent: 'head', at: J.hair[s] },
    { name: `hair2${s}`, parent: `hair${s}`, at: J.hair2[s] },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] },
    { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] },
    { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s], rot: handRot(s) },
    { name: `claw${s}`, parent: `hand${s}`, at: J.claw[s], rot: handRot(s) },
    { name: `side${s}`, parent: 'body', at: J.side[s] },
    ...['U', 'M', 'D'].flatMap((k) => [{ name: `rib${k}${s}1`, parent: 'chest', at: J[`rib${k}1`][s] }, { name: `rib${k}${s}2`, parent: `rib${k}${s}1`, at: J[`rib${k}2`][s] }]),
    { name: `ringU${s}`, parent: 'chest', at: J.ringU[s] },
    { name: `ringM${s}`, parent: 'chest', at: J.ringM[s] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
];

// ---- pieces ---------------------------------------------------------------------------------------------------------

/** Arm poses as [upper arm, forearm] directions, written for the left arm; the right one mirrors x. */
const ARMS = {
  high: [[0.96, -0.25, 0.02], [0.82, -0.5, 0.36]],        // thrown up and wide
  back: [[0.95, 0.28, -0.28], [0.88, 0.05, 0.22]],            // drawn back to strike
  reach: [[0.5, -0.9, 0.05], [0.02, -1, 0.12]],           // both hands at the foe
  block: [[0.6, -0.8, -0.2], [-0.6, -0.65, 0.5]],
  flung: [[0.9, 0.2, -0.05], [0.8, -0.3, 0.45]],
  limp: [[0.42, -0.2, -0.95], [0.16, -0.4, -0.95]],
  gather: [[0.6, -0.65, -0.5], [-0.62, -0.75, 0.2]],      // hands cupped before the diamond
  show: [[0.8, -0.5, -0.45], [0.68, -0.68, 0.3]],
  // the film's (signature): hands before the heart, arms spread like a conductor's, a hand held out to raise a soul, the chains thrown up, and hauled in
  heart: [[0.62, -0.42, -0.8], [-0.66, -0.72, -0.16]],
  wheel: [[0.98, -0.1, -0.12], [0.86, -0.42, 0.3]],
  call: [[0.34, -0.92, -0.16], [0.06, -0.97, 0.24]],
  cast: [[0.72, -0.42, 0.62], [0.42, -0.55, 0.8]],
  haul: [[0.82, 0.5, -0.4], [0.2, -0.95, 0.26]],
};
const { arm, arms } = armPoser(J, ARMS);
const claws = (l, r = l) => ({ clawL: { r: [l, 0, 0] }, clawR: { r: [r, 0, 0] } });
const lift = (x = 0, y = 0, z = 0, r = [0, 0, 0]) => ({ root: { p: [x, y, z], r } });
const glow = (e, c = e) => ({ core: { s: 1 + c }, eyeL: { s: 1 + e }, eyeR: { s: 1 + e } });

/**
 * The fire: `g` how hard it burns, `c` its beats per loop, `back` how far everything streams behind, `up` how far it rises.
 * Whole beats, so loops close.
 */
function fire(u, { g = 1, c = 2, back = 0, up = 0, tail = 6 } = {}) {
  const w = (a, ph, k = c) => a * g * osc(u, k, ph);
  return {
    ...both('hair', { r: [w(2.4, 0.1) - back * 0.5, w(3, 0) - up * 0.4, 0] }, { r: [w(2.4, 0.4) - back * 0.5, w(3, 0.55) - up * 0.4, 0] }),
    ...both('hair2', { r: [w(4, -0.1) - back * 0.6, w(7, -0.18) - up * 0.4, 0] }, { r: [w(4, 0.2) - back * 0.6, w(7, 0.35) - up * 0.4, 0] }),
    plume: { r: [w(4, 0.3) - back * 0.8, w(5, 0.15), 0], s: [1, 1, 1 + 0.05 * w(1, 0.2) + 0.02 * up] },
    ...Object.fromEntries(SIDES.flatMap((s) => { const k = s === 'L' ? 1 : -1; const o = s === 'L' ? 0 : 0.5; return [
      [`ribU${s}1`, { r: [w(1.2, o), k * (w(1.6, o + 0.1) - up * 0.18), k * (w(1.4, o + 0.3) + back * 0.35)] }], [`ribU${s}2`, { r: [w(4, o - 0.15), k * (w(4.5, o - 0.1) - up * 0.3), k * (w(4, o + 0.1) + back * 0.9)] }],
      [`ribM${s}1`, { r: [w(1, o + 0.2), k * (w(1.6, o + 0.35) - up * 0.25), k * (w(1.6, o + 0.5) + back * 0.45)] }], [`ribM${s}2`, { r: [w(4, o), k * (w(5, o + 0.15) - up * 0.5), k * (w(4, o + 0.35) + back * 1.0)] }],
      [`ribD${s}1`, { r: [w(1.5, o + 0.5) + back * 0.5, k * (w(2.4, o + 0.6) - up * 0.9), k * w(1.5, o + 0.7)] }], [`ribD${s}2`, { r: [w(3.5, o + 0.35) + back * 0.7, k * (w(6, o + 0.42) - up * 1.0), k * (w(4, o + 0.5) + back * 0.6)] }],
    ]; })),
    ...wave(tails, u, { cycles: c / 2 === Math.floor(c / 2) ? c / 2 : c, lag: 0.13, amp: [2.4 * g, tail * 0.7 * g, tail * 0.6 * g], grow: 0.25 }),
    front: { r: [w(1.6, 0.2) + back * 0.3, 0, w(0.8, 0.4)] }, backT: { r: [w(1.6, 0.6) + back * 0.6, 0, 0] },
    ...both('side', { r: [w(1.2, 0.1) + back * 0.45, w(1.6, 0.3) - up * 0.4, 0] }, { r: [w(1.2, 0.5) + back * 0.45, w(1.6, 0.7) - up * 0.4, 0] }),
  };
}
const stream = (a) => Object.fromEntries(tails.map((n, i) => [n, { r: [a * (0.7 + 0.2 * i), 0, 0] }]));
/** The rings hang in the air: a bob and a slow tilt, never far from the ribbon that runs through them. */
const rings = (u, { g = 1, c = 1, z = 0, x = 0, r = 0 } = {}) => Object.fromEntries(SIDES.flatMap((s) => ['U', 'M'].map((q, i) => { const k = s === 'L' ? 1 : -1; const o = (s === 'L' ? 0 : 0.5) + 0.27 * i; return [`ring${q}${s}`, { p: [k * (x + 0.15 * g * osc(u, c, o + 0.2)), 0.15 * g * osc(u, c, o + 0.4), z + 0.45 * g * osc(u, c, o)], r: [5 * g * osc(u, c, o + 0.1) + r, k * 5 * g * osc(u, c, o + 0.35), 0] }]; })));

// ---- clips ----------------------------------------------------------------------------------------------------------

const clips = {
  // it hangs there burning; the hands turn a little, the fingers close and open, the mask looks slowly about
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.3, 11], [0.48, 11], [0.62, -9], [0.82, -9], [0.95, 0]]);
      return {
        ...lift(0, 0, 0.6 * osc(u, 1)), body: { r: [0.8 * osc(u, 1, 0.3), 0, 1 * osc(u, 1)] }, chest: { r: [-1.2 * osc(u, 2, 0.1), 0, look * 0.15], s: [1 + 0.01 * br, 1 + 0.015 * br, 1] }, head: { r: [1.4 * osc(u, 2, 0.4), look * 0.2, look] },
        ...glow(0.04 + 0.04 * br, 0.05 + 0.05 * osc(u, 2, 0.1)), ...eyes(blinks(u, [[0.88, 0.92]])),
        ...arm('L', u, [[0, 'guard']], [0.03 * osc(u, 1), 0, 0.05 * osc(u, 2, 0.15)]), ...arm('R', u, [[0, 'guard']], [-0.03 * osc(u, 1, 0.4), 0, 0.05 * osc(u, 2, 0.4)]),
        handL: { r: [6 * osc(u, 1, 0.2), 0, 0] }, handR: { r: [6 * osc(u, 1, 0.55), 0, 0] }, ...claws(4 + 12 * osc(u, 2, 0.1), 4 + 12 * osc(u, 2, 0.45)), ...fire(u), ...rings(u),
      };
    },
  },

  // it glides, leaning in, everything that burns streaming behind
  walk: {
    seconds: 1.2,
    pose: (t, u) => ({
      ...lift(0, 0, 0.35 * osc(u, 1), [9, 0, 0]), body: { r: [2, 0, 1.5 * osc(u, 1)] }, chest: { r: [0, 0, -1.5 * osc(u, 1)] }, head: { r: [-9 + osc(u, 1, 0.3), 0, 0] }, ...glow(0.04),
      ...arm('L', u, [[0, 'guard']], [0, 0.12 + 0.04 * osc(u, 1), 0]), ...arm('R', u, [[0, 'guard']], [0, 0.12 + 0.04 * osc(u, 1, 0.5), 0]), ...claws(10 + 5 * osc(u, 1), 10 + 5 * osc(u, 1, 0.5)),
      ...merge(fire(u, { g: 1.2, back: 12 }), stream(10)), ...rings(u, { g: 0.8, r: -5 }),
    }),
  },

  // fidget: the mask turns to look at the rings on its left, and that hand gives the chain a tug
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]); const tug = win(u, 0.36, 0.5, 0.05) + win(u, 0.52, 0.64, 0.05);
      return {
        ...lift(0, 0, 0.5 * osc(u, 1)), body: { r: [0, 0, 4 * on] }, chest: { r: [0, 0, 6 * on] }, head: { r: [-4 * on, 6 * on, 24 * on] }, ...glow(0.04), ...eyes(0.25 * on),
        ...arm('L', u, [[0, 'guard'], [0.22, 'show'], [0.74, 'show'], [0.96, 'guard']], [0, 0.12 * tug, -0.16 * tug]), ...arm('R', u, [[0, 'guard']]), ...claws(4 + 34 * tug, 4), ...fire(u),
        ...merge(rings(u), { ringUL: { p: [-0.5 * tug, 0, -0.7 * tug], r: [10 * tug, 8 * tug, 0] } }),
      };
    },
  },

  // fidget: it cups its hands before the diamond; the fire climbs, then sinks back
  idle_flare: {
    seconds: 3.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.22, 1], [0.74, 1], [0.95, 0]]); const f = win(u, 0.34, 0.76, 0.14) * (0.85 + 0.15 * Math.sin(TAU * 5 * u));
      return {
        ...lift(0, 0, 0.4 * osc(u, 1) + 1.2 * f), body: { r: [1 * on, 0, 0] }, chest: { r: [4 * on - 8 * f, 0, 0], s: [1 + 0.03 * f, 1 + 0.04 * f, 1] }, head: { r: [12 * on - 18 * f, 0, 0] }, ...glow(0.25 * f, 0.3 * f), ...eyes(0.8 * on * (1 - f)),
        ...arms(u, [[0, 'guard'], [0.22, 'gather'], [0.46, 'gather'], [0.6, 'show'], [0.76, 'show'], [0.97, 'guard']]), ...claws(4 + 14 * on - 24 * f), ...fire(u, { g: 1 + 0.5 * f, c: 2, up: 12 * f }), ...rings(u, { c: 2, z: 0.9 * f }),
      };
    },
  },

  // fidget: it hauls on its chains with both arms; the rings judder
  idle_rattle: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.96, 0]]); const pull = win(u, 0.28, 0.46, 0.06) + win(u, 0.52, 0.74, 0.06); const q = Math.sin(TAU * 16 * u) * pull;
      return {
        ...lift(0, 0, 0.4 * osc(u, 1) - 0.8 * pull), body: { r: [3 * on, 0, 0] }, chest: { r: [5 * pull, 0, 0.7 * q] }, head: { r: [8 * on - 4 * pull, 0, 1.2 * q] }, ...glow(0.1 * pull), ...eyes(0.3 * on),
        ...arms(u, [[0, 'guard'], [0.2, 'show'], [0.78, 'show'], [0.97, 'guard']], [0.02 * q, 0.1 * pull, -0.28 * pull]), ...claws(4 + 40 * on), ...fire(u, { g: 1.2 }), ...merge(rings(u, { c: 2 }), rings(0, { g: 0, z: -0.7 * pull + 0.16 * q, x: -0.3 * pull, r: 4 * q })),
      };
    },
  },

  // battle: it rears back, claws open behind it, the fire drawn in
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.82);
      return { ...lift(0, 1.6 * w, 0.9 * w, [-5 * w, 0, 0]), body: { r: [-3 * w, 0, 0] }, chest: { r: [-7 * w, 0, 0] }, head: { r: [9 * w, 0, 0] }, ...glow(0.2 * w), ...arms(u, [[0, 'guard'], [0.82, 'back']]), ...claws(4 - 16 * w), ...fire(u, { g: 0.3, c: 1, back: -10 * w, up: 5 * w }), ...rings(u, { g: 0.2, z: 0.5 * w }) };
    },
  },

  // battle: both claws at the foe, the whole fire behind them; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.32, 0]]); const hit = K(u, [[0.08, 0], [0.4, 1], [0.64, 1], [1, 0]]);
      return {
        ...lift(0, 1.6 * pre - 3.6 * hit, 0.9 * pre - 0.8 * hit, [-5 * pre + 11 * hit, 0, 0]), body: { r: [-3 * pre + 4 * hit, 0, 0] }, chest: { r: [-7 * pre + 9 * hit, 0, 0] }, head: { r: [9 * pre - 17 * hit, 0, 0] }, ...glow(0.2 * pre + 0.3 * hit),
        ...arms(u, [[0, 'back'], [0.1, 'back'], [0.4, 'reach'], [0.64, 'reach'], [1, 'guard']]), ...claws(-12 * pre + 26 * hit), ...merge(fire(u, { g: 0.4, c: 1, back: -10 * pre + 26 * hit }), stream(14 * hit)), ...rings(u, { g: 0.3, r: -9 * hit }),
      };
    },
  },

  // battle: hit. It is blown back, the fire gutters forwards
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5);
      return {
        ...lift(0.5 * q, 2.2 * k, 0.3 * k, [-9 * k, 3 * q, 0]), body: { r: [4 * k, 0, 3 * q] }, chest: { r: [5 * k, 0, 4 * q] }, head: { r: [-13 * k, 6 * q, 8 * k] }, ...eyes(u > 0.06 ? 0.9 : 0), core: { s: 1 - 0.2 * k },
        ...arms(k, [[0, 'guard'], [1, 'flung']]), ...claws(4 - 18 * k), ...merge(fire(u, { g: 1.2, c: 2, back: -18 * k }), stream(-9 * k)), ...rings(u, { g: 1.4, c: 2, x: 0.5 * k, r: 8 * q }),
      };
    },
  },

  // battle: a smaller blow, taken on the bracers
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...lift(0, 1.3 * k, 0, [-3 * k, 0, 0]), chest: { r: [6 * k, 0, 0] }, head: { r: [8 * k, 0, 0] }, ...eyes(0.55 * k), ...arms(k, [[0, 'guard'], [1, 'block']]), ...claws(4 + 30 * k), ...fire(u, { g: 0.6, c: 1, back: -8 * k }), ...rings(u, { g: 0.6 }) };
    },
  },

  // battle: knocked out. The fire goes low, the chains drag it down, the mask bows
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.22, 0.05); const d = smooth((u - 0.16) / 0.62);
      return {
        ...lift(0, 1.4 * j + 0.6 * d, 0.5 * j - 4.2 * d, [-6 * j + 3 * d, 0, -4 * d]), body: { r: [9 * d, 0, 0] }, chest: { r: [15 * d - 5 * j, 0, 3 * d] }, head: { r: [-12 * j + 7 * d, 10 * d, 0] }, ...eyes(Math.max(j, 1.5 * d)), core: { s: 1 - 0.45 * d },
        ...arms(u, [[0, 'guard'], [0.14, 'flung'], [0.74, 'limp']]), ...claws(4 + 24 * d),
        ...merge(fire(u, { g: 1 - 0.8 * d, c: 2, up: -16 * d }), Object.fromEntries(tails.map((n, i) => [n, { r: [(i === 0 ? -14 : -10) * d, 0, 0], s: i === 0 ? 1 - 0.08 * d : 1 }])), { plume: { s: 1 - 0.35 * d }, hairL: { s: 1 - 0.18 * d }, hairR: { s: 1 - 0.18 * d } }),
        ...rings(u, { g: 1 - d, z: -3.2 * d }),
      };
    },
  },

  // battle / evolution: it throws its arms up and the fire roars
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.36, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k;
      return {
        ...lift(0, 0, -1.4 * g + 2.4 * k), body: { r: [4 * g - 3 * k, 0, 0.5 * q] }, chest: { r: [7 * g - 9 * k, 0, 0.6 * q], s: [1 + 0.04 * k, 1 + 0.05 * k, 1] }, head: { r: [9 * g - 9 * k, 0, 0.8 * q] }, ...glow(0.25 * k, 0.35 * k),
        ...arms(u, [[0, 'guard'], [0.18, 'gather'], [0.38, 'high'], [0.84, 'high'], [1, 'guard']], [0, 0, 0.02 * q]), ...claws(4 + 26 * g - 16 * k), ...fire(u, { g: 1.6, c: 2, up: 16 * k }), ...rings(u, { g: 1.2, c: 2, z: 1.6 * k }),
      };
    },
  },

  // sent out: a low flame that stands up into a king
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.16) / 0.52); const over = win(u, 0.52, 0.96, 0.14);
      return {
        ...lift(0, 0, -3.4 * c + 0.9 * over), body: { r: [12 * c, 0, 0] }, chest: { r: [16 * c - 4 * over, 0, 0] }, head: { r: [2 * c - 6 * over, 0, 0] }, ...eyes(u < 0.34 ? 1 : 0), core: { s: 1 + 0.3 * over - 0.3 * c },
        ...arms(u, [[0, 'gather'], [0.28, 'gather'], [0.6, 'show'], [1, 'guard']]), ...claws(4 + 26 * c), ...fire(u, { g: 1 + over, c: 2, up: 12 * over - 12 * c }), ...rings(u - 1, { g: 1, z: -3 * c + 0.6 * over, x: -1.5 * c }),
      };
    },
  },

  // recalled: a hand to its heart and a slow bow
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.4);
      return { ...lift(0, 0.4 * k, 0.3 * k), body: { r: [7 * k, 0, 0] }, chest: { r: [9 * k, 0, 0] }, head: { r: [11 * k, 0, 0] }, ...eyes(k), ...arm('R', u, [[0, 'guard'], [0.5, 'gather']]), ...arm('L', u, [[0, 'guard'], [0.5, 'show']]), ...claws(4 + 10 * k), ...fire(u, { g: 0.7, c: 1, up: 4 * k }), ...rings(u, { g: 0.6 }) };
    },
  },
};

// ---- signature: Soulchain ---------------------------------------------------------------------------------------------

/** Rises to 1 over [a, b] and falls over [c, d] (seconds). */
const swell = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
const TT = 3.6;
const TOLLS = [0.4, 0.65, 0.9, 1.15];
/** What a bell does to the one who rings it: a knock, and its tremble after. */
const rung = (t) => TOLLS.reduce((a, q) => (t < q ? a : a + Math.exp(-(t - q) * 9) * Math.cos((t - q) * 34)), 0);

const signature = {
  seconds: TT, at: [...Array.from({ length: 9 }, (_, i) => 1.59 + i / 120), ...Array.from({ length: 7 }, (_, i) => 2.08 + i / 120)],
  pose: (t) => {
    const bow = 1 - smooth((t - 0.1) / 0.24); const spread = swell(t, 0.36, 0.95, 1.12, 1.3); const call = swell(t, 1.14, 1.4, 1.59, 1.62); const cast = swell(t, 1.6, 1.64, 1.8, 1.96); const reach = swell(t, 1.84, 2.0, 2.075, 2.1); const haul = swell(t, 2.085, 2.125, 2.7, 3.15);
    const bell = rung(t) * (t < 1.45 ? 1 : 0); const still = swell(t, 1.42, 1.46, 1.59, 1.61); const since = Math.max(0, t - 2.12); const give = haul * Math.exp(-since * 5) * Math.sin(since * 24); const strain = haul * (0.6 * Math.sin(t * TAU * 13) + 0.4 * Math.sin(t * TAU * 21.3 + 1)); const got = swell(t, 2.55, 2.72, 2.85, 3.2);
    const hover = 0.6 * Math.sin(t * 3.1) * (1 - still);
    const keys = (own) => [[0, 'heart'], [0.34, 'heart'], [0.7, 'show'], [1.0, 'wheel'], [1.14, 'wheel'], [1.38, own], [1.595, own], [1.645, 'cast'], [1.8, 'cast'], [2.0, 'reach'], [2.08, 'reach'], [2.125, 'haul'], [2.7, 'haul'], [3.2, 'guard']];
    const sway = [0, -0.05 * bell, 0.05 * bell + 0.012 * strain];
    return {
      ...lift(0, 0.8 * spread + 0.6 * call - 2.4 * cast - 1.4 * reach + 4.4 * haul + 0.7 * give, hover + 1.6 * spread + 0.8 * call + 3.4 * cast + 1.0 * reach - 0.6 * haul, [-2 * spread + 7 * reach - 3 * cast - 13 * haul - 2.5 * give, 0, 0]),
      body: { r: [3 * bow - 2 * spread + 3 * reach - 3 * haul + 0.4 * strain, 0, -5 * call + 0.5 * strain] },
      chest: { r: [8 * bow - 7 * spread - 1.6 * bell - 10 * cast + 9 * reach - 11 * haul - 2.6 * give + 0.5 * strain, 0, -9 * call + 0.6 * strain], s: [1 + 0.03 * spread + 0.03 * haul, 1 + 0.04 * spread + 0.04 * haul, 1] },
      head: { r: [18 * bow - 5 * spread + 1.6 * bell + 4 * call - 6 * cast - 14 * reach + 17 * haul + 2 * give, -5 * call + 4 * bow, 11 * call + 0.8 * strain] },
      ...glow(0.1 * spread + 0.1 * Math.max(0, bell) + 0.3 * cast + 0.2 * haul, 0.15 * spread + 0.12 * Math.max(0, bell) + 0.5 * cast + 0.9 * got), ...eyes(Math.max(0, 0.97 * bow - 0.1 * spread + 0.35 * call + 0.45 * haul * (1 - got))),
      ...arm('L', t, keys('wheel'), sway), ...arm('R', t, keys('call'), [sway[0], sway[1], sway[2] + 0.22 * smooth((t - 1.3) / 0.14) * (t < 1.6 ? 1 : 0)]),
      handR: { r: [-22 * call, 0, 0] }, ...claws(4 + 12 * bow - 14 * spread - 18 * cast + 40 * reach + 48 * haul - 16 * got, 4 + 12 * bow - 14 * spread + 26 * still - 18 * cast + 40 * reach + 48 * haul - 16 * got),
      ...merge(fire(t / TT, { g: 1.1 - 0.9 * still, c: 8, back: 9 * cast + 16 * reach - 20 * haul, up: 9 * spread + 12 * cast - 6 * haul + 9 * got }), stream(6 * reach + 7 * cast - 12 * haul)),
      ...merge(rings(t / TT, { g: 1 - still, c: 4, z: 0.9 * spread + 1.6 * cast - 1.2 * haul, x: 0.5 * spread }), rings(0, { g: 0, z: 0.35 * bell + 0.12 * strain, r: 9 * bell + 4 * strain })),
    };
  },
};
const film = homeward({ ...signature, pose: (t, u) => merge(signature.pose(t, u)) }, () => merge(clips.idle.pose(0, 0)));

export default rigDef({ joints, clips: { ...Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])), signature: { seconds: TT, at: signature.at, pose: film.pose } } });

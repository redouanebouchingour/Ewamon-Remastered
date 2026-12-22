// Abysspark Tenjin's rig: a leviathan swimming through the air. The model is a sculpt (sculpt/abysspark_tenjin.mjs) with
// its own skin weights; this file has the skeleton and the clips.
//
// It swims with its whole length: a yaw wave from the head down the plated tail to the fan (tail1..4, forkU / forkD), wings
// that beat slowly (wing1, wing2: ry > 0 on the left lowers it), pectoral arms that row (pec1, pec2) with their feathers
// trailing (feat), and the sun on its stalk swinging behind every move (lure1..3).
import { J, TAIL_JOINTS } from '../sculpt/abysspark_tenjin.mjs';
import { K, TAU, both, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { eyeSlits as eyes } from './lib/pose.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: J.body },
  { name: 'head', parent: 'body', at: J.head },
  { name: 'jaw', parent: 'head', at: J.jaw },
  { name: 'halo', parent: 'head', at: J.halo },
  { name: 'lure1', parent: 'head', at: J.lure[0] }, { name: 'lure2', parent: 'lure1', at: J.lure[1] }, { name: 'lure3', parent: 'lure2', at: J.lure[2] },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [0, s === 'L' ? -22 : 22, 0] },
    { name: `wing${s}1`, parent: 'body', at: J.wing[s] }, { name: `wing${s}2`, parent: `wing${s}1`, at: J.wing2[s] },
    { name: `pec${s}1`, parent: 'body', at: J.pec[s] }, { name: `pec${s}2`, parent: `pec${s}1`, at: J.pec2[s] },
    { name: `feat${s}`, parent: `pec${s}2`, at: J.feat[s] }, { name: `pel${s}`, parent: 'body', at: J.pel[s] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })),
  { name: 'forkU', parent: tails[TAIL_JOINTS - 1], at: J.forkU }, { name: 'forkD', parent: tails[TAIL_JOINTS - 1], at: J.forkD },
];

// ---- pieces ---------------------------------------------------------------------------------------------------------

/** Left and right written as the left one: [rx, ry, rz], the right mirrored. */
const two = (n, l, r = l) => { const q = both('x', { r: l }, { r }); const [a, b] = n.split('#'); return { [`${a}L${b ?? ''}`]: q.xL, [`${a}R${b ?? ''}`]: q.xR }; };
/** The swimming wave: `g` its strength, `c` its beats, `bend` a steady curl of the tail to one side, `up` its lift. */
const swim = (u, { g = 1, c = 1, bend = 0, up = 0 } = {}) => ({
  body: { r: [0, 1.4 * g * osc(u, c, 0.1), 1.8 * g * osc(u, c)] }, head: { r: [0, 0, -3 * g * osc(u, c, 0.08)] },
  ...Object.fromEntries(tails.map((n, i) => [n, { r: [-up * (0.6 + 0.2 * i), 0, (3.5 + 1.8 * i) * g * osc(u, c, -0.1 - 0.1 * i) + bend] }])),
  forkU: { r: [2 * g * osc(u, 2 * c, 0.1), 0, 9 * g * osc(u, c, -0.55)] }, forkD: { r: [-2 * g * osc(u, 2 * c, 0.3), 0, 9 * g * osc(u, c, -0.62)] },
});
/** A wing beat: `at` where the wings are held (degrees down), `back` swept, `g` the beat. */
const wings = (u, { g = 1, c = 1, at = 0, back = 0 } = {}) => ({
  ...two('wing#1', [0, at + 7 * g * osc(u, c), back + 2 * g * osc(u, c, 0.25)]), ...two('wing#2', [0, 0.7 * at + 9 * g * osc(u, c, -0.16), back * 0.8 + 3 * g * osc(u, c, 0.1)]),
});
/** The arms: `row` their stroke, `at` [forward, lifted, drawn in]. */
const pecs = (u, { g = 1, c = 1, at = [0, 0, 0], lag = 0 } = {}) => {
  const q = (o) => [at[0] + 6 * g * osc(u, c, o), at[1] - 6 * g * osc(u, c, o + 0.25), at[2]]; const e = (o) => [0.6 * at[0] + 7 * g * osc(u, c, o - 0.14), 0.7 * at[1] - 7 * g * osc(u, c, o + 0.1), 0.5 * at[2]]; const f = (o) => [lag + 6 * g * osc(u, c, o - 0.3), -5 * g * osc(u, c, o - 0.1), 0];
  return { ...two('pec#1', q(0), q(0.12)), ...two('pec#2', e(0), e(0.12)), ...two('feat', f(0), f(0.12)), ...two('pel', [lag * 0.7 + 4 * g * osc(u, c, 0.4), -4 * g * osc(u, c, 0.55), 0]) };
};
const lure = (u, { g = 1, c = 1, r = [0, 0, 0] } = {}) => ({
  lure1: { r: [r[0] * 0.5 + 1.6 * g * osc(u, c, 0.1), r[1] * 0.5 + 1.8 * g * osc(u, c, 0.35), r[2] * 0.5 + 2 * g * osc(u, c, 0.6)] }, lure2: { r: [r[0] + 3 * g * osc(u, c, -0.06), r[1] + 3.4 * g * osc(u, c, 0.2), r[2] + 3 * g * osc(u, c, 0.45)] }, lure3: { r: [-r[0] + 5 * g * osc(u, c, -0.2), 5 * g * osc(u, c, 0.05), 0] },
});
const sun = (k) => ({ lure3: { s: 1 + k } });
const jaw = (a) => ({ jaw: { r: [a, 0, 0] } });
const at = (y = 0, z = 0, r = [0, 0, 0], x = 0) => ({ root: { p: [x, y, z], r } });

// ---- clips ----------------------------------------------------------------------------------------------------------

const clips = {
  // it hangs in a current of its own, the wave running down it, the sun swaying
  idle: {
    seconds: 4,
    pose: (t, u) => merge(
      at(0, 0.7 * osc(u, 1), [1 * osc(u, 1, 0.25), 0, 0]), swim(u), wings(u), pecs(u), lure(u), sun(0.04 * osc(u, 2)), jaw(1 + 1 * osc(u, 2, 0.2)), eyes(blinks(u, [[0.4, 0.44], [0.88, 0.92]])),
      { head: { r: [1.4 * osc(u, 1, 0.4), 0, K(u, [[0, 0], [0.2, 0], [0.34, 6], [0.5, 6], [0.66, -5], [0.84, -5], [0.96, 0]])] }, halo: { p: [0, 0, 0.15 * osc(u, 2, 0.3)], r: [1 * osc(u, 1, 0.6), 0, 0] } },
    ),
  },

  // it swims: the wave runs hard, the arms sweep back, the wings trim
  walk: {
    seconds: 1.1,
    pose: (t, u) => merge(at(0, 0.35 * osc(u, 1), [2, 0, 0]), swim(u, { g: 2.2 }), wings(u, { g: 0.7, at: 8, back: 9 }), pecs(u, { g: 0.8, at: [16, -4, 5], lag: 10 }), lure(u, { r: [-5, 0, 0] }), jaw(1), eyes(0), { head: { r: [-3, 0, 0] } }),
  },

  // fidget: it swings its great head round to look, and the sun swings after
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.74, 1], [0.95, 0]]); const late = K(u, [[0.06, 0], [0.32, 1], [0.8, 1], [1, 0]]);
      return merge(at(0, 0.5 * osc(u, 1), [0, 4 * on, 0]), swim(u, { bend: 5 * on }), wings(u, { c: 1 }), pecs(u), lure(u, { r: [0, 0, -9 * (on - late) - 4 * on] }), jaw(1 + 5 * win(u, 0.4, 0.62, 0.08)), eyes(0.3 * on + blinks(u, [[0.86, 0.9]])), { body: { r: [0, 0, 6 * on] }, head: { r: [2 * on, 0, 14 * on] } });
    },
  },

  // fidget: it lets the sun hang before its face, and gazes at it; the light swells
  idle_lure: {
    seconds: 3.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.22, 1], [0.74, 1], [0.95, 0]]); const g = win(u, 0.3, 0.72, 0.12) * (0.75 + 0.25 * Math.sin(TAU * 4 * u));
      return merge(at(0, 0.4 * osc(u, 1), [0, 0, 0]), swim(u, { g: 0.7 }), wings(u, { g: 0.6, at: -4 * on }), pecs(u, { g: 0.6, at: [-7 * on, 0, 0] }), lure(u, { g: 0.5, r: [3 * on, 0, 13 * on] }), sun(0.22 * g), jaw(1 + 7 * g), eyes(0.35 * on), { head: { r: [5 * on, 0, -7 * on] } });
    },
  },

  // fidget: it spreads everything it has and shakes the lightning out of its feathers
  idle_spread: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.24, 1], [0.7, 1], [0.94, 0]]); const q = Math.sin(TAU * 18 * u) * win(u, 0.32, 0.62, 0.06);
      return merge(at(0, 1.4 * on + 0.3 * osc(u, 1), [-7 * on, 0, 0]), swim(u, { g: 1, up: -3 * on }), wings(u, { g: 0.6, at: -9 * on + 1.6 * q, back: -10 * on }), pecs(u, { g: 0.6, at: [-10 * on, -15 * on + 1.4 * q, 0] }), lure(u, { g: 1.4, r: [-5 * on, 0, 0] }), jaw(1 + 9 * win(u, 0.34, 0.66, 0.08)), eyes(0.5 * win(u, 0.1, 0.34, 0.08)), { body: { r: [0, 1.2 * q, 0] }, head: { r: [-3 * on, 0, 1.5 * q] } });
    },
  },

  // battle: it draws back like a wave, wings high, jaws parting, the sun drawn in
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return merge(at(3.2 * w, 1.6 * w, [-8 * w, 0, 0]), swim(u, { g: 0, bend: 6 * w }), wings(u, { g: 0, at: -10 * w, back: -8 * w }), pecs(u, { g: 0, at: [-16 * w, -10 * w, 0] }), lure(u, { g: 0, r: [-13 * w, 0, 0] }), sun(0.12 * w), jaw(1 + 11 * w), eyes(0.2 * w), { head: { r: [-3 * w, 0, -4 * w] } }); },
  },

  // battle: it rams, jaws wide, everything swept back; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const p = K(u, [[0, 1], [0.3, 0]]); const h = K(u, [[0.08, 0], [0.4, 1], [0.62, 1], [1, 0]]); const open = K(u, [[0, 11], [0.3, 30], [0.44, 3], [0.62, 3], [1, 0]]);
      return merge(at(3.2 * p - 7 * h, 1.6 * p - 0.6 * h, [-8 * p + 7 * h, 0, 0]), swim(u, { g: 0.6, c: 2, bend: 6 * p - 5 * h }), wings(u, { g: 0, at: -10 * p + 16 * h, back: -8 * p + 20 * h }), pecs(u, { g: 0, at: [-16 * p + 30 * h, -10 * p, 8 * h], lag: 14 * h }), lure(u, { g: 0, r: [-13 * p - 11 * h, 0, 0] }), sun(0.12 * p + 0.25 * h), jaw(1 + open), eyes(0.15), { head: { r: [-3 * p - 5 * h, 0, -4 * p] } });
    },
  },

  // battle: hit. It is knocked back and rolls, the sun whips round
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge(at(2.4 * k, 0.4 * k, [-7 * k, 5 * k + 3 * q, 3 * q], 0.4 * q), swim(u, { g: 1, c: 2, bend: -5 * k }), wings(u, { g: 1, c: 2, at: 12 * k }), pecs(u, { g: 0.6, c: 2, at: [-12 * k, -9 * k, 0] }), lure(u, { g: 2, c: 2, r: [9 * k, 0, 10 * k] }), jaw(1 + 15 * k), eyes(u > 0.06 ? 1 : 0), { head: { r: [-6 * k, 4 * q, 6 * k] } }); },
  },

  // battle: a smaller blow: the head ducks, the arms close before it
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(at(1.6 * k, 0, [3 * k, 0, 0]), swim(u, { g: 0.4 }), wings(u, { g: 0, at: 8 * k, back: 6 * k }), pecs(u, { g: 0, at: [-14 * k, 6 * k, -10 * k] }), lure(u, { g: 0.4, r: [-7 * k, 0, -9 * k] }), jaw(1), eyes(0.75 * k), { head: { r: [7 * k, 0, 0] } }); },
  },

  // battle: knocked out. It lists over, the light goes low, and it settles on its side
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.22, 0.05); const d = smooth((u - 0.16) / 0.64);
      return merge(at(1.6 * j, 0.6 * j - 8.6 * d, [-6 * j + 5 * d, 20 * d, 4 * d]), swim(u, { g: 1 - d, bend: 7 * d, up: -5 * d }), wings(u, { g: 0, at: 26 * d - 6 * j, back: 10 * d }), pecs(u, { g: 0, at: [-6 * j + 10 * d, -46 * d, 0], lag: 40 * d }), lure(u, { g: 1 - d, r: [16 * d, 0, 0] }), sun(-0.4 * d), jaw(1 + 14 * j + 7 * d), eyes(Math.max(j, 1.5 * d)), { head: { r: [-5 * j + 6 * d, 0, 4 * d] }, halo: { r: [5 * d, 5 * d, 0] } });
    },
  },

  // battle / evolution: it breaches: the nose goes up, the wings open, the sun blazes over it
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.36, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k; return merge(at(1 * k, -1.2 * g + 2.8 * k, [5 * g - 15 * k, 0, 0]), swim(u, { g: 1.6, c: 2, up: -6 * k }), wings(u, { g: 0.8, c: 2, at: 12 * g - 8 * k, back: -8 * k }), pecs(u, { g: 0.6, c: 2, at: [8 * g - 8 * k, 6 * g - 18 * k, 0] }), lure(u, { g: 1, c: 2, r: [-8 * k, 0, 0] }), sun(0.35 * k), jaw(1 + 20 * k + 1.5 * q), eyes(0.7 * g), { head: { r: [4 * g - 5 * k, 0, 1 * q] } }); },
  },

  // sent out: the sun comes first, then the rest of it out of the dark
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.14) / 0.54); const o = win(u, 0.52, 0.96, 0.14); return merge(at(7 * c, -2.6 * c + 0.9 * o, [9 * c - 3 * o, -12 * c, -14 * c]), swim(u, { g: 1.4, bend: -7 * c }), wings(u, { g: 0.4, at: 30 * c - 8 * o, back: 16 * c }), pecs(u, { g: 0.4, at: [26 * c - 6 * o, 0, 6 * c], lag: 8 * c }), lure(u, { g: 0.6, r: [-9 * c, 0, 0] }), sun(0.45 * win(u, 0, 0.5, 0.12) + 0.15 * o), jaw(1 + 9 * o), eyes(u < 0.32 ? 1 : 0), { head: { r: [6 * c - 3 * o, 0, 0] } }); },
  },

  // recalled: it dips its head, the sun with it
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = win(u, 0, 1.2, 0.4); return merge(at(0.6 * k, 0.3 * k, [6 * k, 0, 0]), swim(u, { g: 0.7 }), wings(u, { g: 0.3, at: 7 * k }), pecs(u, { g: 0.3, at: [-5 * k, 4 * k, -4 * k] }), lure(u, { g: 0.4, r: [8 * k, 0, 0] }), sun(0.12 * k), jaw(1), eyes(k), { head: { r: [8 * k, 0, 0] } }); },
  },
};

export default rigDef({ joints, clips });

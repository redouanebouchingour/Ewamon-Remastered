// Abysspark's rig: the deep-sea leviathan. The model is a sculpt (sculpt/abysspark.mjs) with its own smooth weights; the pivots come
// from it. It swims through the air the way its Tenjin does: a yaw wave from the head down the tail to the fork (tail1..4, forkU /
// forkD), but heavier and hungrier. The mouth hangs open (GAPE) and works at every breath, the blades on its back bristle (crest), the
// great wings row and drag their tips (pec1, pec2), the throat claws grab, and the lamp swings behind every move (lure1..3), its
// flares flickering on joints of their own.
import { J, TAIL_JOINTS } from '../sculpt/abysspark.mjs';
import { HIDE, K, TAU, both, hash, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { eyeSlits as eyes } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: J.body },
  { name: 'head', parent: 'body', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  { name: 'lure1', parent: 'head', at: J.lure[0] }, { name: 'lure2', parent: 'lure1', at: J.lure[1] }, { name: 'lure3', parent: 'lure2', at: J.lure[2] },
  { name: 'sparkA', parent: 'lure3', at: J.bulb }, { name: 'sparkB', parent: 'lure3', at: J.bulb },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [0, s === 'L' ? -22 : 22, 0] }, { name: `crest${s}`, parent: 'body', at: J.crest[s] },
    { name: `pec${s}1`, parent: 'body', at: J.pec[s] }, { name: `pec${s}2`, parent: `pec${s}1`, at: J.pec2[s] },
    { name: `claw${s}`, parent: 'body', at: J.claw[s] }, { name: `pel${s}`, parent: 'body', at: J.pel[s] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })),
  { name: 'forkU', parent: tails[TAIL_JOINTS - 1], at: J.forkU }, { name: 'forkD', parent: tails[TAIL_JOINTS - 1], at: J.forkD },
];

// ---- pieces ---------------------------------------------------------------------------------------------------------

/** Left and right written as the left one: [rx, ry, rz], the right mirrored. */
const two = (n, l, r = l) => { const q = both('x', { r: l }, { r }); const [a, b] = n.split('#'); return { [`${a}L${b ?? ''}`]: q.xL, [`${a}R${b ?? ''}`]: q.xR }; };
/** The swimming wave: `g` its strength, `c` its beats, `bend` a steady curl of the tail to one side, `up` its lift. */
const swim = (u, { g = 1, c = 1, bend = 0, up = 0 } = {}) => ({
  body: { r: [0, 1.6 * g * osc(u, c, 0.1), 2 * g * osc(u, c)] }, head: { r: [0, 0, -3.2 * g * osc(u, c, 0.08)] },
  ...Object.fromEntries(tails.map((n, i) => [n, { r: [up * (0.6 + 0.2 * i), 0, (3.5 + 1.9 * i) * g * osc(u, c, -0.1 - 0.1 * i) + bend] }])),
  forkU: { r: [2 * g * osc(u, 2 * c, 0.1), 0, 9 * g * osc(u, c, -0.55)] }, forkD: { r: [-2 * g * osc(u, 2 * c, 0.3), 0, 9 * g * osc(u, c, -0.62)] },
});
/** The blades on its back: `up` bristles them, `g` × `c` their sway. */
const crest = (u, { g = 1, c = 1, up = 0 } = {}) => two('crest', [-0.7 * up + 1.6 * g * osc(u, c, 0.2), 0.7 * up + 1.8 * g * osc(u, c, 0.45), -0.3 * up]);
/** The great wings: `at` [swept back, raised, drawn in], `g` × `c` their row; claws and hind fins trail by `lag`. */
const wings = (u, { g = 1, c = 1, at = [0, 0, 0], lag = 0, grab = 0 } = {}) => {
  const q = (o) => [at[0] + 5 * g * osc(u, c, o), -at[1] - 6 * g * (osc(u, c, o + 0.25) * 0.5 + 0.5), at[2]]; const e = (o) => [0.4 * at[0] + 6 * g * osc(u, c, o - 0.14), -0.7 * at[1] - 8 * g * (osc(u, c, o + 0.1) * 0.5 + 0.5), 0.5 * at[2]];
  return { ...two('pec#1', q(0), q(0.1)), ...two('pec#2', e(0), e(0.1)), ...two('claw', [lag * 0.8 + 5 * g * osc(u, c, 0.4) - grab, 0.3 * grab, 0], [lag * 0.8 + 5 * g * osc(u, c, 0.7) - grab, 0.3 * grab, 0]), ...two('pel', [lag + 4 * g * osc(u, c, 0.5), -4 * g * osc(u, c, 0.65), 0]) };
};
/** The lamp: `r` bends its stalk, `k` swells it, `z` how wildly its flares flicker. */
const lamp = (u, { g = 1, c = 1, r = [0, 0, 0], k = 0, z = 0.5 } = {}) => {
  const j = (n) => hash((Math.floor(u * 20) % 20) + n) - 0.5;
  return {
    lure1: { r: [r[0] * 0.5 + 1.8 * g * osc(u, c, 0.1), r[1] * 0.5 + 1.8 * g * osc(u, c, 0.35), r[2] * 0.5 + 2 * g * osc(u, c, 0.6)] }, lure2: { r: [r[0] + 3.2 * g * osc(u, c, -0.06), r[1] + 3.4 * g * osc(u, c, 0.2), r[2] + 3 * g * osc(u, c, 0.45)] },
    lure3: { r: [-r[0] + 5 * g * osc(u, c, -0.2), 5 * g * osc(u, c, 0.05), 0], s: 1 + k },
    sparkA: { s: Math.max(HIDE, 1 + 0.1 * osc(u, 3 * c) + 0.34 * z * j(5) + k), r: [0, 6 * osc(u, c), 0] }, sparkB: { s: Math.max(HIDE, 1 - 0.1 * osc(u, 3 * c) + 0.34 * z * j(13) + k), r: [0, -6 * osc(u, c, 0.3), 0] },
  };
};
const GAPE = 17;   // the mouth of the art hangs open
const jaw = (a) => ({ jaw: { r: [Math.max(0, GAPE + a), 0, 0] } });
const at = (y = 0, z = 0, r = [0, 0, 0], x = 0) => ({ root: { p: [x, y, z], r } });

// ---- clips ----------------------------------------------------------------------------------------------------------

const clips = {
  // it hangs before you, breathing through its teeth, one long wave running down it
  idle: {
    seconds: 4,
    pose: (t, u) => merge(at(0, 0.6 + 0.6 * osc(u, 1), [1 * osc(u, 1, 0.25), 0, 0]), swim(u), crest(u), wings(u), lamp(u, { k: 0.03 * osc(u, 2) }), jaw(4 * osc(u, 2, 0.2)), eyes(blinks(u, [[0.4, 0.44], [0.88, 0.92]])), { head: { r: [1.6 * osc(u, 1, 0.4), 0, K(u, [[0, 0], [0.2, 0], [0.34, 7], [0.5, 7], [0.66, -6], [0.84, -6], [0.96, 0]])] } }),
  },

  // it swims: the wave runs hard, the wings row, the claws trail
  walk: { seconds: 1.0, pose: (t, u) => merge(at(0, 0.9 + 0.4 * osc(u, 1), [2, 0, 0]), swim(u, { g: 2.3 }), crest(u, { up: -8 }), wings(u, { g: 2.2, at: [14, 2, 4], lag: 14 }), lamp(u, { r: [-6, 0, 0] }), jaw(-6), eyes(0), { head: { r: [-3, 0, 0] } }) },

  // fidget: the great head swings round after a sound, the lamp following
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.2, 1], [0.74, 1], [0.95, 0]]); const late = K(u, [[0.06, 0], [0.32, 1], [0.8, 1], [1, 0]]); return merge(at(0, 0.6 + 0.5 * osc(u, 1), [0, 4 * on, 0]), swim(u, { bend: 5 * on }), crest(u, { up: 5 * on }), wings(u), lamp(u, { r: [0, 0, -9 * (on - late) - 4 * on] }), jaw(-11 * on + 7 * win(u, 0.42, 0.62, 0.08)), eyes(0.25 * on + blinks(u, [[0.86, 0.9]])), { body: { r: [0, 0, 6 * on] }, head: { r: [1 * on, 0, 16 * on] } }); },
  },

  // fidget: the maw: it closes its jaws, holds still, then opens them as wide as they go
  idle_maw: {
    seconds: 2.8,
    pose: (t, u) => {
      const shut = K(u, [[0, 0], [0.2, 1], [0.38, 1], [0.5, 0]]); const wide = K(u, [[0.38, 0], [0.52, 1], [0.76, 1], [0.94, 0]]); const q = Math.sin(TAU * 14 * u) * win(u, 0.5, 0.78, 0.06);
      return merge(at(-1.2 * wide, 0.6 + 0.4 * osc(u, 1) + 0.5 * wide, [3 * shut - 5 * wide, 0, 0]), swim(u, { g: 0.7, up: 2 * wide }), crest(u, { up: 15 * wide - 7 * shut + 1.2 * q }), wings(u, { g: 0.7, at: [6 * shut - 9 * wide, 15 * wide, 0], grab: 16 * wide }), lamp(u, { r: [-7 * wide, 0, 0], k: 0.16 * wide, z: 0.5 + wide }), jaw(-15 * shut + 20 * wide + 1.4 * q), eyes(0.6 * shut), { head: { r: [6 * shut - 8 * wide, 0, 1.1 * q] } });
    },
  },

  // fidget: it lets the lamp hang before its teeth, and watches it, and you
  idle_lure: {
    seconds: 3.4,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.22, 1], [0.74, 1], [0.95, 0]]); const g = win(u, 0.3, 0.72, 0.12) * (0.75 + 0.25 * Math.sin(TAU * 4 * u)); return merge(at(0, 0.6 + 0.4 * osc(u, 1)), swim(u, { g: 0.7 }), crest(u, { up: -6 * on }), wings(u, { g: 0.7, at: [-7 * on, 0, 0], grab: 10 * on }), lamp(u, { g: 0.5, r: [4 * on, 0, 14 * on], k: 0.2 * g }), jaw(-12 * on + 8 * g), eyes(0.35 * on), { head: { r: [4 * on, 0, -7 * on] } }); },
  },

  // battle: it draws back like a wave, wings spread, the maw opening
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(at(3.2 * w, 0.6 + 1.6 * w, [-8 * w, 0, 0]), swim(u, { g: 0, bend: 6 * w }), crest(u, { g: 0, up: 14 * w }), wings(u, { g: 0, at: [-14 * w, 17 * w, 0], grab: 18 * w }), lamp(u, { g: 0, r: [-13 * w, 0, 0], k: 0.12 * w, z: 1 }), jaw(9 * w), eyes(0.2 * w), { head: { r: [-3 * w, 0, -4 * w] } }); } },

  // battle: it surges and bites, everything swept back; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const p = K(u, [[0, 1], [0.3, 0]]); const h = K(u, [[0.08, 0], [0.4, 1], [0.62, 1], [1, 0]]); const open = K(u, [[0, 9], [0.28, 26], [0.42, -16], [0.62, -16], [1, 0]]);
      return merge(at(3.2 * p - 7 * h, 0.6 + 1.6 * p - 0.4 * h, [-8 * p + 6 * h, 0, 0]), swim(u, { g: 0.6, c: 2, bend: 6 * p - 5 * h }), crest(u, { g: 0, up: 14 * p - 14 * h }), wings(u, { g: 0, at: [-14 * p + 30 * h, 17 * p + 6 * h, 8 * h], lag: 20 * h, grab: 18 * p }), lamp(u, { g: 0, r: [-13 * p - 11 * h, 0, 0], k: 0.12 * p + 0.22 * h, z: 1.4 }), jaw(open), eyes(0.15), { head: { r: [-3 * p - 6 * h, 0, -4 * p] } });
    },
  },

  // battle: hit. It is knocked back and rolls, the lamp whips round
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge(at(2.4 * k, 0.6 + 0.6 * k, [-7 * k, 5 * k + 3 * q, 3 * q], 0.4 * q), swim(u, { g: 1, c: 2, bend: -5 * k }), crest(u, { g: 1, c: 2, up: 12 * k }), wings(u, { g: 0.8, c: 2, at: [-10 * k, 16 * k, 0], grab: 14 * k }), lamp(u, { g: 2, c: 2, r: [9 * k, 0, 10 * k], z: 1.4 }), jaw(9 * k), eyes(u > 0.06 ? 1 : 0), { head: { r: [-6 * k, 4 * q, 6 * k] } }); } },

  // battle: a smaller blow: the head ducks behind its wings
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(at(1.6 * k, 0.6, [3 * k, 0, 0]), swim(u, { g: 0.4 }), crest(u, { g: 0, up: -8 * k }), wings(u, { g: 0, at: [-13 * k, 7 * k, -13 * k], grab: 8 * k }), lamp(u, { g: 0.4, r: [-7 * k, 0, -9 * k] }), jaw(-14 * k), eyes(0.75 * k), { head: { r: [7 * k, 0, 0] } }); } },

  // battle: knocked out. It lists over, the light gutters, and it settles across its own wings
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.22, 0.05); const d = smooth((u - 0.16) / 0.64);
      return merge(at(1.6 * j, 0.6 + 0.6 * j - 8.2 * d, [-6 * j + 4 * d, 11 * d, 4 * d]), swim(u, { g: 1 - d, bend: 7 * d, up: 3 * d }), crest(u, { g: 1 - d, up: 8 * j - 16 * d }), wings(u, { g: 1 - d, at: [-6 * j + 4 * d, 12 * j + 34 * d, 0], lag: 46 * d }), lamp(u, { g: 1 - d, r: [13 * d, 0, 0], k: -0.3 * d, z: 1 - d }), jaw(8 * j - 6 * d), eyes(Math.max(j, 1.5 * d)), { head: { r: [-5 * j + 7 * d, 0, 4 * d] }, ...two('claw', [34 * d, 0, 0]), sparkA: { s: Math.max(HIDE, 1 - 1.1 * d) }, sparkB: { s: Math.max(HIDE, 1 - 1.1 * d) } });
    },
  },

  // battle / evolution: it breaches: the nose goes up, the wings open, the lamp blazes over it
  celebrate: { seconds: 0.6, pose: (t, u) => { const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.36, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k; return merge(at(1 * k, 0.6 - 1.0 * g + 3.0 * k, [5 * g - 14 * k, 0, 0]), swim(u, { g: 1.6, c: 2, up: 5 * k }), crest(u, { c: 2, up: 17 * k - 8 * g }), wings(u, { g: 1, c: 2, at: [8 * g - 10 * k, 26 * k, 0], grab: 20 * k }), lamp(u, { g: 1, c: 2, r: [-8 * k, 0, 0], k: 0.3 * k, z: 1.4 }), jaw(15 * k + 1.5 * q), eyes(0.7 * g), { head: { r: [4 * g - 5 * k, 0, 1 * q] } }); } },

  // sent out: the lamp comes first, then the teeth behind it
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.14) / 0.54); const o = win(u, 0.52, 0.96, 0.14); return merge(at(7 * c, 0.6 - 0.9 * c + 0.9 * o, [7 * c - 3 * o, -10 * c, -14 * c]), swim(u, { g: 1.4, bend: -7 * c }), crest(u, { g: 0.4, up: 12 * o - 14 * c }), wings(u, { g: 0.4, at: [20 * c - 6 * o, 10 * c + 12 * o, 6 * c], lag: 8 * c, grab: 12 * o }), lamp(u, { g: 0.6, r: [-9 * c, 0, 0], k: 0.4 * win(u, 0, 0.5, 0.12) + 0.12 * o, z: 1.4 }), jaw(-14 * c + 12 * o), eyes(u < 0.32 ? 1 : 0), { head: { r: [6 * c - 3 * o, 0, 0] } }); } },

  // recalled: it shuts its jaws and dips its head, the lamp with it
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.4); return merge(at(0.6 * k, 0.6 + 0.3 * k, [6 * k, 0, 0]), swim(u, { g: 0.7 }), crest(u, { up: -8 * k }), wings(u, { g: 0.4, at: [-5 * k, 6 * k, -4 * k] }), lamp(u, { g: 0.4, r: [8 * k, 0, 0], k: 0.1 * k }), jaw(-15 * k), eyes(k), { head: { r: [8 * k, 0, 0] } }); } },
};

export default rigDef({ joints, clips });

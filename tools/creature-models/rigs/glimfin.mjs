// Glimfin's rig: the anglerfish pup. The model is a sculpt (sculpt/glimfin.mjs) with its own smooth weights; the pivots come from it.
//
// A ball on two flippers: the body squashes and stretches over its feet, the pectoral fins flap with their tips coming late, the tail
// wags its fan, the two lobes on the back follow, and the lamp on its stalk swings behind every move (lure1..3). The mouth is one
// skin: `jaw` lifts the lower lip until the laugh is a smile. Eyes swap for shut (∪), happy (∩) and wincing (> <) lines.
import { EYES, GAP, J } from '../sculpt/glimfin.mjs';
import { HIDE, K, TAU, both, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.map((s) => ({ name: `leg${s}`, parent: 'root', at: J.leg[s] })),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'jaw', parent: 'body', at: J.jaw }, { name: 'tongue', parent: 'jaw', at: J.tongue },
  ...SIDES.flatMap((s) => ['eye', 'shut', 'happy', 'wince'].map((n) => ({ name: `${n}${s}`, parent: 'body', at: J.eye[s], rot: [EYES[s].pitch, 0, -EYES[s].yaw], ...(n === 'eye' ? {} : { scale: HIDE }) }))),
  ...SIDES.flatMap((s) => [{ name: `fin${s}`, parent: 'body', at: J.fin[s] }, { name: `tip${s}`, parent: `fin${s}`, at: J.tip[s] }]),
  { name: 'dorsal1', parent: 'body', at: J.dorsal[0] }, { name: 'dorsal2', parent: 'body', at: J.dorsal[1] },
  { name: 'tail1', parent: 'body', at: J.tail[0] }, { name: 'tail2', parent: 'tail1', at: J.tail[1] }, { name: 'fan', parent: 'tail2', at: J.tail[2] },
  { name: 'lure1', parent: 'body', at: J.lure[0] }, { name: 'lure2', parent: 'lure1', at: J.lure[1] }, { name: 'lure3', parent: 'lure2', at: J.lure[2] },
  { name: 'sparkA', parent: 'lure3', at: J.spark.A }, { name: 'sparkB', parent: 'lure3', at: J.spark.B }, { name: 'sparkC', parent: 'root', at: J.spark.C },
];

// ---- pieces ---------------------------------------------------------------------------------------------------------------

/** Eyes 'open' (with a blink 0..1), 'shut', 'happy' or 'wince'; the mouth open by `m` (1 the laugh of the art, 0 a closed smile). */
const face = (kind = 'open', m = 1, blink = 0) => {
  const line = kind === 'open' && blink > 0.72 ? 'shut' : kind; const e = {};
  for (const s of SIDES) { e[`eye${s}`] = { s: line === 'open' ? [1, 1, 1 - 0.8 * blink] : HIDE }; for (const n of ['shut', 'happy', 'wince']) e[`${n}${s}`] = { s: line === n ? 1 : HIDE }; }
  const c = Math.min(0.97, 1 - m);
  return { ...e, jaw: { p: [0, -0.9 * Math.max(0, c), GAP * c] }, tongue: { p: [0, 1.6 * Math.max(0, c), -0.6 * Math.max(0, c)], s: [1, 1, 1 - 0.75 * Math.max(0, c)] } };
};
/** The body as a soft ball: `q` > 0 squashes it, < 0 stretches it. */
const soft = (q, r = [0, 0, 0], p = [0, 0, 0]) => ({ body: { s: [1 + 0.5 * q, 1 + 0.5 * q, 1 - q], r, p } });
/** The fins: `up` raises them, `fwd` brings them forward, `g` × `c` beats; the tips trail. */
const fins = (u, { g = 6, c = 2, up = 0, fwd = 0 } = {}) => merge(both('fin', { r: [0, -up - g * osc(u, c), -fwd + 0.6 * g * osc(u, c, 0.25)] }), both('tip', { r: [0, -0.5 * up - 1.3 * g * osc(u, c, -0.14), -0.4 * fwd + 0.7 * g * osc(u, c, 0.1)] }));
const wag = (u, { g = 7, c = 2, up = 0, side = 0 } = {}) => ({
  tail1: { r: [up, 0, side + g * osc(u, c)] }, tail2: { r: [up * 0.6, 0, side + 1.3 * g * osc(u, c, -0.12)] }, fan: { r: [0, 0, side * 0.6 + 1.7 * g * osc(u, c, -0.24)] },
  dorsal1: { r: [2 * osc(u, c, 0.1), 0.35 * g * osc(u, c, -0.05), 0] }, dorsal2: { r: [2 * osc(u, c, 0.2), 0.5 * g * osc(u, c, -0.15), 0] },
});
/** The lamp: `r` bends its stalk ([forward, to its left, round]), `g` × `c` its own sway, `k` how much brighter it swells. */
const lamp = (u, { g = 1, c = 1, r = [0, 0, 0], k = 0 } = {}) => ({
  lure1: { r: [0.6 * r[0] + 2.4 * g * osc(u, c, 0.1), 0.6 * r[1] + 2.4 * g * osc(u, c, 0.35), 0.6 * r[2] + 3 * g * osc(u, c, 0.55)] }, lure2: { r: [r[0] + 4 * g * osc(u, c, -0.05), r[1] + 4 * g * osc(u, c, 0.2), r[2] + 4 * g * osc(u, c, 0.4)] },
  lure3: { r: [-0.5 * r[0] + 7 * g * osc(u, c, -0.2), -0.5 * r[1] + 7 * g * osc(u, c, 0.05), 0], s: 1 + k },
  sparkA: { s: Math.max(0.05, 0.75 + 0.35 * osc(u, 2 * c) + k), r: [0, 14 * osc(u, c), 0] }, sparkB: { s: Math.max(0.05, 0.75 + 0.35 * osc(u, 2 * c, 0.5) + k), r: [0, -14 * osc(u, c), 0] }, sparkC: { s: Math.max(0.05, 0.75 + 0.35 * osc(u, 2 * c, 0.25) + k), p: [0, 0, 0.7 * osc(u, c, 0.3)] },
});
const leg = (s, r, p = [0, 0, 0]) => ({ [`leg${s}`]: { r, p } });

// ---- clips ------------------------------------------------------------------------------------------------------------------

const clips = {
  // it breathes with its whole body, looks from side to side and cannot stop smiling
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.24, 1], [0.44, 1], [0.55, -0.8], [0.8, -0.8], [0.92, 0]]);
      return merge(soft(0.026 * br, [1.2 * osc(u, 2, 0.2), 2.5 * look, 9 * look]), fins(u, { g: 7, c: 4, up: 3 }), wag(u), lamp(u, { r: [0, 0, -4 * look] }), face('open', 0.86 + 0.14 * osc(u, 2, 0.1), blinks(u, [[0.3, 0.34], [0.84, 0.87], [0.89, 0.92]])));
    },
  },

  // a rocking waddle, flipper by flipper, a hop in every step
  walk: {
    seconds: 0.64,
    pose: (t, u) => {
      const s = osc(u, 1); const hop = Math.abs(Math.sin(TAU * u));
      const step = (ph) => { const v = (((u + ph) % 1) + 1) % 1; const up = Math.max(0, Math.sin(TAU * v)); return [[-16 * up, 0, 0], [0, 2.7 * Math.cos(TAU * v), 1.7 * up]]; };
      return merge(leg('L', ...step(0)), leg('R', ...step(0.5)), soft(0.05 - 0.09 * hop, [6, 7 * s, 5 * s], [0, 0, 1.0 * hop]), fins(u, { g: 17, c: 2, up: 8 }), wag(u, { g: 12, c: 1 }), lamp(u, { g: 1.6, c: 2, r: [-5, 0, 0] }), face('open', 0.9));
    },
  },

  // fidget: something over there! It leans to see, one fin up, blinking hard
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); return merge(soft(0.02 * osc(u, 2) - 0.03 * on, [3 * on, 9 * on, 22 * on]), leg('R', [0, 0, 6 * on]), fins(u, { g: 5, c: 3, up: 4 }), { finL: { r: [0, -34 * on, 0] }, tipL: { r: [0, -12 * on, 0] } }, wag(u, { g: 9, c: 3 }), lamp(u, { r: [-4 * on, -6 * on, -9 * on] }), face('open', 1 - 0.75 * on, blinks(u, [[0.36, 0.41], [0.45, 0.5], [0.88, 0.92]]))); },
  },

  // fidget: it giggles until the whole ball shakes, fins over its belly
  idle_giggle: {
    seconds: 1.8,
    pose: (t, u) => { const on = win(u, 0.08, 0.86, 0.09); const sh = osc(u, 11) * on; return merge(soft(0.05 * sh + 0.03 * on, [-6 * on, 2 * osc(u, 5) * on, 0], [0, 0, 0.5 * Math.abs(sh)]), fins(u, { g: 6 + 9 * on, c: 6, up: 10 * on, fwd: 26 * on }), wag(u, { g: 7 + 8 * on, c: 6 }), lamp(u, { g: 1 + 1.4 * on, c: 3, k: 0.1 * on }), face(on > 0.4 ? 'happy' : 'open', 1 + 0.1 * sh)); },
  },

  // fidget: the lamp swings down before its nose; it gazes, leans in, snaps at it and misses
  idle_lure: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.62, 1], [0.74, 0]]); const snap = K(u, [[0.56, 0], [0.62, 1], [0.68, 0.2], [0.84, 0]]); const away = win(u, 0.6, 0.86, 0.06);
      return merge(soft(0.03 * on - 0.07 * snap, [7 * on + 6 * snap, 0, -9 * on], [0, -1.2 * snap, 0.9 * snap]), fins(u, { g: 5, c: 4, up: 14 * snap }), wag(u, { g: 6 + 5 * on, c: 3 }), lamp(u, { g: 0.7, r: [14 * on - 24 * away, 0, 9 * on], k: 0.12 * on }), face(away > 0.6 ? 'shut' : 'open', 0.35 + 0.65 * (1 - on) + 0.8 * snap * (u < 0.62 ? 1 : 0), blinks(u, [[0.34, 0.38], [0.9, 0.94]])));
    },
  },

  // battle: it sinks down on its flippers, fins back, the lamp drawn in
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(soft(0.17 * w, [-9 * w, 0, 0], [0, 1.2 * w, 0]), fins(u, { g: 0, up: 18 * w, fwd: -26 * w }), wag(u, { g: 0, up: 8 * w }), lamp(u, { g: 0, r: [-17 * w, 0, 0], k: 0.12 * w }), face('open', 1 - 0.7 * w)); } },

  // battle: the whole pup goes off like a cork, head first; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.22, 0]]); const go = K(u, [[0.04, 0], [0.28, 1], [0.42, 0]]); const hit = K(u, [[0.3, 0], [0.42, 1], [0.6, 0.7], [1, 0]]); const f = Math.max(go, hit); const lg = [30 * go - 12 * hit, 0, 0];
      return merge({ root: { p: [0, -4.8 * f, 2.8 * go + 0.9 * hit], r: [12 * go, 0, 0] } }, leg('L', lg), leg('R', lg), soft(0.17 * pre - 0.15 * go + 0.17 * hit, [-9 * pre + 9 * hit, 0, 0]), fins(u, { g: 0, up: 18 * pre + 12 * hit, fwd: -26 * pre - 30 * go + 34 * hit }), wag(u, { g: 6 * f, c: 2, up: 8 * pre }), lamp(u, { g: 0, r: [-17 * pre - 12 * go + 20 * hit, 0, 0], k: 0.28 * hit }), face(hit > 0.5 ? 'wince' : 'open', 0.3 + 0.7 * f));
    },
  },

  // battle: hit. It wobbles like a jelly, eyes > <, the lamp whipping round
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.16, 1], [0.6, 0.7], [1, 0.35]]); const sh = shake(u, 4); return merge({ root: { p: [0, 1.8 * k, 0.7 * k], r: [-7 * k, 0, 0] } }, soft(0.14 * sh, [-9 * k, 6 * sh, 5 * sh]), fins(u, { g: 8 * k, c: 3, up: 36 * k }), wag(u, { g: 13 * k, c: 3 }), lamp(u, { g: 1.5, c: 3, r: [-14 * k, 8 * sh, 0], k: -0.1 * k }), face(u > 0.05 ? 'wince' : 'open', 1.1)); } },

  // battle: a smaller blow, taken behind its fins
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(soft(0.11 * k, [6 * k, 0, 6 * k], [0, 1.2 * k, 0]), fins(u, { g: 0, up: 6 * k, fwd: 44 * k }), wag(u, { g: 4, c: 1 }), lamp(u, { g: 0.4, r: [-9 * k, 0, 0] }), face(k > 0.35 ? 'shut' : 'open', 1 - 0.85 * k)); } },

  // battle: knocked out. A hop, a plop, and it keels over against its own fin, the lamp going out on the ground
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.07); const d = smooth((u - 0.2) / 0.46); const plop = win(u, 0.52, 0.8, 0.1); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return merge({ root: { p: [0, 1.0 * jolt, 1.6 * jolt] } }, leg('L', [0, -10 * d, 24 * d], [1.8 * d, -1.0 * d, 0]), leg('R', [0, 10 * d, -24 * d], [-1.8 * d, -1.0 * d, 0]), soft(-0.08 * jolt + 0.07 * d + 0.07 * plop, [-8 * jolt + 9 * d, 6 * sway + 9 * d, 4 * d], [0, 0, -1.9 * d]), fins(u, { g: 5 * (1 - d), c: 3, up: 30 * jolt - 34 * d }), wag(u, { g: 6 * (1 - d), up: -10 * d, side: 5 * d }), lamp(u, { g: 1 - d, r: [15 * d - 10 * jolt, 0, 0], k: -0.24 * d }), face(u > 0.05 ? (d > 0.5 ? 'shut' : 'wince') : 'open', 1 - 0.65 * d), { sparkA: { s: Math.max(HIDE, 1 - 1.2 * d) }, sparkB: { s: Math.max(HIDE, 1 - 1.2 * d) }, sparkC: { s: Math.max(HIDE, 1 - 1.2 * d) } });
    },
  },

  // battle / evolution: up it goes, fins whirring, the lamp blazing
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const g = win(u, 0, 0.22, 0.1) + win(u, 0.84, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.15) / 0.71)))); const k = K(u, [[0.12, 0], [0.3, 1], [0.84, 1], [1, 0]]); return merge({ root: { p: [0, 0, 5.4 * h] } }, leg('L', [16 * h, -14 * h, 0]), leg('R', [16 * h, 14 * h, 0]), soft(0.15 * g - 0.1 * h, [-8 * k, 5 * osc(u, 2) * k, 0]), fins(u, { g: 22 * k, c: 5, up: 30 * k }), wag(u, { g: 6 + 10 * k, c: 4 }), lamp(u, { g: 1.2, c: 2, r: [-9 * k, 0, 0], k: 0.28 * k }), face(k > 0.35 ? 'happy' : 'open', 1 + 0.12 * k)); },
  },

  // sent out: it drops in like a water drop, flattens, and pops up beaming
  enter: { seconds: 0.45, pose: (t, u) => { const a = 1 - smooth(u / 0.36); const land = win(u, 0.3, 0.66, 0.12); const over = win(u, 0.62, 0.98, 0.12); return merge({ root: { p: [0, 0, 7 * a + 1.2 * over] } }, soft(-0.1 * a + 0.24 * land - 0.09 * over, [-4 * over, 0, 0]), fins(u, { g: 0, up: 40 * a + 26 * over - 14 * land }), wag(u, { g: 9 * over, c: 3, up: 8 * a }), lamp(u, { g: 0.8, c: 2, r: [-16 * a + 14 * land - 8 * over, 0, 0], k: 0.25 * over }), face(u < 0.5 ? 'shut' : over > 0.5 ? 'happy' : 'open', 0.2 + 0.8 * smooth((u - 0.45) / 0.2))); } },

  // recalled: one fin waves goodbye
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.36); return merge(soft(0.03 * k, [4 * k, 5 * k, 8 * k]), fins(u, { g: 3, c: 1 }), { finL: { r: [0, (-46 - 18 * osc(u, 2)) * k, 0] }, tipL: { r: [0, (-14 - 14 * osc(u, 2, -0.1)) * k, 0] } }, wag(u, { g: 9, c: 2 }), lamp(u, { g: 0.6, r: [6 * k, 0, 0] }), face(k > 0.4 ? 'happy' : 'open', 1)); } },
};

export default rigDef({ joints, clips });

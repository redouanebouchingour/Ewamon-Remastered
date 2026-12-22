// Glimp's rig: the soap bubble. The model is a sculpt (sculpt/glimp.mjs); the pivots come from it.
//
// Everything about it wobbles: the ball squashes and stretches over its feet and rings on after each move, the stubby arms paddle, the
// three bubbles on its crown jiggle each in their own time, the wisp bends behind (wisp1, wisp2), and the drop that got away hops along
// beside it. Eyes swap for shut (∪), happy (∩) and wincing (> <) lines, the smile for an open mouth.
import { EYES, J } from '../sculpt/glimp.mjs';
import { HIDE, K, TAU, both, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.map((s) => ({ name: `leg${s}`, parent: 'root', at: J.leg[s] })),
  { name: 'body', parent: 'root', at: J.body },
  ...SIDES.map((s) => ({ name: `arm${s}`, parent: 'body', at: J.arm[s] })),
  ...SIDES.flatMap((s) => ['eye', 'shut', 'happy', 'wince'].map((n) => ({ name: `${n}${s}`, parent: 'body', at: J.eye[s], rot: [EYES[s].pitch, 0, -EYES[s].yaw], ...(n === 'eye' ? {} : { scale: HIDE }) }))),
  { name: 'smile', parent: 'body', at: J.mouth }, { name: 'mouth', parent: 'body', at: J.mouth, scale: HIDE },
  { name: 'wisp1', parent: 'body', at: J.wisp[0] }, { name: 'wisp2', parent: 'wisp1', at: J.wisp[1] },
  ...J.bubble.map((at, i) => ({ name: `bubble${i + 1}`, parent: 'body', at })), { name: 'drop', parent: 'root', at: J.drop },
];

// ---- pieces ---------------------------------------------------------------------------------------------------------------

const face = (kind = 'open', o = 0, blink = 0) => {
  const line = kind === 'open' && blink > 0.72 ? 'shut' : kind; const e = {};
  for (const s of SIDES) { e[`eye${s}`] = { s: line === 'open' ? [1, 1, 1 - 0.8 * blink] : HIDE }; for (const n of ['shut', 'happy', 'wince']) e[`${n}${s}`] = { s: line === n ? 1 : HIDE }; }
  return { ...e, smile: { s: o > 0.15 ? HIDE : 1 }, mouth: { s: o > 0.15 ? [0.65 + 0.35 * o, 1, 0.35 + 0.7 * o] : HIDE } };
};
/** The body as a soft ball: `q` > 0 squashes it, < 0 stretches it; `x` widens it one way as a bubble does when it rings. */
const soft = (q, r = [0, 0, 0], p = [0, 0, 0], x = 0) => ({ body: { s: [1 + 0.5 * q + x, 1 + 0.5 * q - x, 1 - q], r, p } });
/** Wisp, bubbles and drop: `g` × `c` the sway, `lag` how far the wisp is thrown back, `side` to its left, `pop` how the bubbles jump. */
const dress = (u, { g = 1, c = 1, lag = 0, side = 0, pop = 0, hop = 0 } = {}) => ({
  wisp1: { r: [0.6 * lag + 3 * g * osc(u, c, 0.1), 0.6 * side + 4 * g * osc(u, c, 0.35), 0] }, wisp2: { r: [lag + 6 * g * osc(u, c, -0.05), side + 8 * g * osc(u, c, 0.18), 3 * g * osc(u, c, 0.5)] },
  ...Object.fromEntries([0, 1, 2].map((i) => { const w = osc(u, 2 * c, 0.33 * i); return [`bubble${i + 1}`, { p: [0, 0, pop * (1 + 0.25 * i)], r: [1.5 * g * w, 2 * g * osc(u, 2 * c, 0.33 * i + 0.25), 0], s: [1 + 0.025 * g * w, 1 + 0.025 * g * w, 1 - 0.04 * g * w + 0.05 * pop] }]; })),
  drop: { p: [0, 0, hop + 0.9 * Math.abs(osc(u, c, 0.2))], s: [1 + 0.05 * osc(u, 2 * c), 1 + 0.05 * osc(u, 2 * c), 1 - 0.07 * osc(u, 2 * c)] },
});
const hands = (l, r = l) => both('arm', { r: l }, { r });
const leg = (s, r, p = [0, 0, 0]) => ({ [`leg${s}`]: { r, p } });

// ---- clips ------------------------------------------------------------------------------------------------------------------

const clips = {
  // it breathes, and every breath goes round it like a ripple
  idle: {
    seconds: 4,
    pose: (t, u) => { const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.24, 1], [0.44, 1], [0.55, -0.8], [0.8, -0.8], [0.92, 0]]); return merge(soft(0.024 * br, [1.2 * osc(u, 2, 0.2), 3 * look, 9 * look], [0, 0, 0], 0.012 * osc(u, 3)), hands([5 * osc(u, 2, 0.1), 6 * osc(u, 2, 0.15) - 2, 0], [5 * osc(u, 2, 0.55), 6 * osc(u, 2, 0.6) - 2, 0]), dress(u, { side: -3 * look }), face('open', 0, blinks(u, [[0.3, 0.34], [0.84, 0.87], [0.89, 0.92]]))); },
  },

  // a bouncing toddle, the drop hopping after
  walk: {
    seconds: 0.68,
    pose: (t, u) => {
      const s = osc(u, 1); const hop = Math.abs(Math.sin(TAU * u)); const step = (ph) => { const v = (((u + ph) % 1) + 1) % 1; const up = Math.max(0, Math.sin(TAU * v)); return [[-14 * up, 0, 0], [0, 2.6 * Math.cos(TAU * v), 1.6 * up]]; };
      return merge(leg('L', ...step(0)), leg('R', ...step(0.5)), soft(0.05 - 0.1 * hop, [5, 7 * s, 5 * s], [0, 0, 1.0 * hop]), hands([-20 * s, -10 - 8 * hop, 0], [20 * s, -10 - 8 * hop, 0]), dress(u, { g: 1.3, c: 2, lag: -9, pop: 0.35 * hop }), face('open'));
    },
  },

  // fidget: something shiny over there? It leans until it nearly rolls
  idle_look: { seconds: 2.6, pose: (t, u) => { const on = K(u, [[0, 0], [0.16, 1], [0.74, 1], [0.92, 0]]); const q = Math.sin(TAU * 5 * u) * win(u, 0.7, 0.98, 0.1); return merge(soft(0.02 * osc(u, 2) + 0.03 * q, [2 * on, 11 * on, 21 * on], [0, 0, 0], 0.02 * q), leg('R', [0, 0, 5 * on]), hands([0, -32 * on, 0], [0, -6 * on, 0]), dress(u, { c: 2, side: -9 * on }), face('open', 0, blinks(u, [[0.34, 0.39], [0.43, 0.48], [0.86, 0.9]]))); } },

  // fidget: it puffs itself up and blows at its own wisp, which bends away and springs back in its face
  idle_blow: {
    seconds: 2.4,
    pose: (t, u) => {
      const in1 = win(u, 0.06, 0.34, 0.12); const blow = win(u, 0.34, 0.62, 0.06); const back = u > 0.6 ? Math.sin(TAU * 4 * (u - 0.6)) * Math.max(0, 1 - (u - 0.6) / 0.36) : 0;
      return merge(soft(-0.09 * in1 + 0.05 * blow, [-9 * in1 - 7 * blow, 0, 0], [0, 0, 0], 0.02 * in1), hands([-8 * blow, -26 * in1 - 10 * blow, 0]), dress(u, { g: 0.6, c: 2, lag: 16 * in1 - 46 * blow + 34 * back, side: -14 * in1 - 10 * blow, pop: 0.4 * in1 }), face(u > 0.63 && u < 0.86 ? 'wince' : blow > 0.4 ? 'shut' : 'open', blow > 0.3 ? 0.35 : in1 > 0.5 ? 0.5 : 0, blinks(u, [[0.9, 0.95]])));
    },
  },

  // fidget: a wobble as if it were about to pop, hands out, very still, and then a happy bounce because it did not
  idle_wobble: {
    seconds: 2.2,
    pose: (t, u) => { const w = osc(u, 11) * win(u, 0.06, 0.58, 0.1); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.62) / 0.26)))); const land = win(u, 0.86, 1, 0.06); return merge({ root: { p: [0, 0, 2.8 * h] } }, soft(0.045 * w - 0.08 * h + 0.09 * land, [0, 2 * osc(u, 5) * win(u, 0.06, 0.58, 0.1), 0], [0, 0, 0], 0.06 * w), hands([0, -34 * win(u, 0.04, 0.9, 0.1) + 10 * w, 0]), leg('L', [12 * h, -8 * h, 0]), leg('R', [12 * h, 8 * h, 0]), dress(u, { g: 1.6, c: 4, lag: 6 * w, pop: 0.9 * h + 0.2 * Math.abs(w), hop: 2 * h }), face(u > 0.6 ? 'happy' : u > 0.08 && u < 0.56 ? 'open' : 'open', u > 0.62 && u < 0.94 ? 0.9 : 0)); },
  },

  // battle: it flattens itself against the ground, the film stretched tight
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(soft(0.2 * w, [-8 * w, 0, 0], [0, 1.0 * w, 0]), hands([24 * w, -24 * w, 0]), dress(u, { g: 0.3, lag: -20 * w, pop: -0.3 * w }), face('open', 0, 0.35 * w)); } },

  // battle: it bounces into the foe with its whole self; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.22, 0]]); const go = K(u, [[0.04, 0], [0.28, 1], [0.42, 0]]); const hit = K(u, [[0.3, 0], [0.42, 1], [0.6, 0.7], [1, 0]]); const f = Math.max(go, hit); const l = [32 * go - 12 * hit, 0, 0]; return merge({ root: { p: [0, -4.8 * f, 3.0 * go + 0.8 * hit], r: [12 * go, 0, 0] } }, leg('L', l), leg('R', l), soft(0.2 * pre - 0.16 * go + 0.2 * hit, [-8 * pre + 7 * hit, 0, 0]), hands([24 * pre + 30 * go - 56 * hit, -24 * pre - 16 * hit, 0]), dress(u, { g: 0.4, lag: -20 * pre - 34 * go + 30 * hit, pop: 0.9 * hit }), face(hit > 0.5 ? 'wince' : 'open', f > 0.3 ? 0.7 : 0)); },
  },

  // battle: hit. It rings like a struck bowl
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.16, 1], [0.6, 0.7], [1, 0.35]]); const q = shake(u, 4); return merge({ root: { p: [0, 1.8 * k, 0.7 * k], r: [-7 * k, 0, 0] } }, soft(0.16 * q, [-8 * k, 6 * q, 4 * q], [0, 0, 0], 0.07 * q), hands([0, -52 * k + 12 * q, 0]), dress(u, { g: 2, c: 3, lag: -24 * k, pop: 0.9 * k }), face(u > 0.05 ? 'wince' : 'open', 0.9 * k)); } },

  // battle: a smaller blow; it dents, and the dent comes out again
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(soft(0.12 * k, [6 * k, 0, 6 * k], [0, 1.2 * k, 0], 0.05 * k), hands([-52 * k, 14 * k, 0]), dress(u, { g: 0.6, lag: -10 * k }), face(k > 0.35 ? 'shut' : 'open')); } },

  // battle: knocked out. It sags like a bubble losing its breath, the wisp drooping over
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.24, 0.07); const d = smooth((u - 0.2) / 0.46); const plop = win(u, 0.52, 0.8, 0.1); const q = Math.sin(TAU * 1.5 * u) * (1 - d);
      return merge({ root: { p: [0, 1.0 * j, 1.6 * j] } }, leg('L', [-46 * d, 0, 22 * d], [1.6 * d, -1.4 * d, -1.2 * d]), leg('R', [-46 * d, 0, -22 * d], [-1.6 * d, -1.4 * d, -1.2 * d]), soft(-0.08 * j + 0.17 * d + 0.07 * plop, [-8 * j + 7 * d, 6 * q + 8 * d, 3 * d], [0, 0, -4.6 * d]), hands([0, -40 * j + 20 * d, 0]), dress(u, { g: 1 - d, lag: -10 * j + 30 * d, side: 46 * d, pop: 0.8 * j - 0.2 * d }), face(u > 0.05 ? (d > 0.5 ? 'shut' : 'wince') : 'open', 0.8 * j), { drop: { p: [0, 0, 0], s: [1 + 0.5 * d, 1 + 0.5 * d, 1 - 0.55 * d] } });
    },
  },

  // battle / evolution: up, up, arms whirling, the bubbles leaving its head for a moment
  celebrate: { seconds: 0.6, pose: (t, u) => { const g = win(u, 0, 0.22, 0.1) + win(u, 0.84, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.15) / 0.71)))); const k = K(u, [[0.12, 0], [0.3, 1], [0.84, 1], [1, 0]]); return merge({ root: { p: [0, 0, 5.4 * h] } }, leg('L', [16 * h, -14 * h, 0]), leg('R', [16 * h, 14 * h, 0]), soft(0.17 * g - 0.11 * h, [-7 * k, 5 * osc(u, 2) * k, 0]), hands([0, -72 * k + 16 * osc(u, 4) * k, 0]), dress(u, { g: 1.6, c: 2, lag: -14 * h + 10 * g, pop: 1.9 * h, hop: 4.5 * h }), face(k > 0.35 ? 'happy' : 'open', k)); } },

  // sent out: it floats down, touches, spreads, and rounds itself up again
  enter: { seconds: 0.45, pose: (t, u) => { const a = 1 - smooth(u / 0.4); const land = win(u, 0.34, 0.68, 0.12); const over = win(u, 0.64, 0.98, 0.12); return merge({ root: { p: [0, 0, 8 * a + 1.0 * over] } }, soft(-0.08 * a + 0.25 * land - 0.1 * over, [-4 * over, 0, 0], [0, 0, 0], 0.03 * osc(u, 6) * (1 - u)), leg('L', [14 * a, 0, 0]), leg('R', [14 * a, 0, 0]), hands([0, -50 * a - 34 * over + 10 * land, 0]), dress(u, { g: 1, c: 2, lag: -18 * a + 18 * land - 10 * over, pop: 0.9 * a + 0.7 * over - 0.2 * land, hop: 3 * a }), face(u < 0.5 ? 'shut' : over > 0.5 ? 'happy' : 'open', over > 0.4 ? 0.8 : 0)); } },

  // recalled: one stubby arm waves
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.36); return merge(soft(0.03 * k, [3 * k, 5 * k, 8 * k]), hands([0, (-62 - 18 * osc(u, 2)) * k, 0], [0, -4 * k, 0]), dress(u, { g: 1 }), face(k > 0.4 ? 'happy' : 'open')); } },
};

export default rigDef({ joints, clips });

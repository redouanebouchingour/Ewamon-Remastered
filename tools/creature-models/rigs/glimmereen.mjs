// Glimmereen's rig: the pearl fairy. The model is a sculpt (sculpt/glimmereen.mjs) with its own smooth weights; the pivots come from it.
// It moves as Glimmereen Tenjin does, lighter and quicker, and awake: the body squashes and stretches over its feet, the paddles row, the
// bow's loops flop, the bead nods on its feeler (ant1, ant2), and four wings beat with their tips late. Eyes swap for shut (∪), happy (∩)
// and wincing (> <) lines, the smile for an open mouth. It keeps the old rig's fidgets: the twirl, and the look at its own bead that ends
// in a sneeze.
import { EYES, J } from '../sculpt/glimmereen.mjs';
import { HIDE, K, TAU, both, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.map((s) => ({ name: `leg${s}`, parent: 'root', at: J.leg[s] })), { name: 'body', parent: 'root', at: J.body },
  ...SIDES.map((s) => ({ name: `arm${s}`, parent: 'body', at: J.arm[s] })),
  ...SIDES.flatMap((s) => ['eye', 'shut', 'happy', 'wince'].map((n) => ({ name: `${n}${s}`, parent: 'body', at: J.eye[s], rot: [EYES[s].pitch, 0, -EYES[s].yaw], ...(n === 'eye' ? {} : { scale: HIDE }) }))),
  { name: 'smile', parent: 'body', at: J.mouth }, { name: 'mouth', parent: 'body', at: J.mouth, scale: HIDE },
  { name: 'bow', parent: 'body', at: J.bow }, ...SIDES.map((s) => ({ name: `loop${s}`, parent: 'bow', at: J.loop[s] })), { name: 'ant1', parent: 'bow', at: J.ant[0] }, { name: 'ant2', parent: 'ant1', at: J.ant[1] },
  ...SIDES.flatMap((s) => [{ name: `wing${s}`, parent: 'body', at: J.wing[s] }, { name: `tip${s}`, parent: `wing${s}`, at: J.tip[s] }, { name: `low${s}`, parent: 'body', at: J.low[s] }]),
];

// ---- pieces ---------------------------------------------------------------------------------------------------------------

const face = (kind = 'open', o = 0, blink = 0) => {
  const line = kind === 'open' && blink > 0.72 ? 'shut' : kind; const e = {};
  for (const s of SIDES) { e[`eye${s}`] = { s: line === 'open' ? [1, 1, 1 - 0.8 * blink] : HIDE }; for (const n of ['shut', 'happy', 'wince']) e[`${n}${s}`] = { s: line === n ? 1 : HIDE }; }
  return { ...e, smile: { s: o > 0.15 ? HIDE : 1 }, mouth: { s: o > 0.15 ? [0.65 + 0.35 * o, 1, 0.35 + 0.7 * o] : HIDE } };
};
/** The body as a soft ball: `q` > 0 squashes it, < 0 stretches it. */
const soft = (q, r = [0, 0, 0], p = [0, 0, 0]) => ({ body: { s: [1 + 0.5 * q, 1 + 0.5 * q, 1 - q], r, p } });
/** Wings: `up` raises them, `back` folds them behind, `amp` × `cycles` beats; the tips and the lower pair come late. */
const wings = (u, { amp = 6, cycles = 2, up = 0, back = 0 } = {}) => merge(
  both('wing', { r: [0, -up - amp * 0.35 * osc(u, cycles), back + amp * osc(u, cycles)] }), both('tip', { r: [0, -up * 0.25 - amp * 0.2 * osc(u, cycles, -0.12), back * 0.35 + amp * 0.7 * osc(u, cycles, -0.12)] }),
  both('low', { r: [0, -Math.abs(up) * 0.3 + amp * 0.25 * osc(u, cycles, -0.1), back * 0.9 + amp * 0.85 * osc(u, cycles, -0.1)] }));
/** The bow and the bead: `g` × `c` the sway, `lag` how far they are thrown back, `flop` the loops up or down. */
const dress = (u, { g = 1, c = 2, lag = 0, flop = 0, side = 0 } = {}) => ({
  bow: { r: [lag * 0.2 + 1.4 * g * osc(u, c, -0.05), 0, 1.4 * g * osc(u, Math.max(1, c / 2))] }, loopL: { r: [0, 5 * g * osc(u, c, -0.1) + flop, 0] }, loopR: { r: [0, -5 * g * osc(u, c, -0.1) - flop, 0] },
  ant1: { r: [lag * 0.6 + 3 * g * osc(u, c, -0.12), side * 0.6 + 2.5 * g * osc(u, c, 0.15), 0] }, ant2: { r: [lag + 6 * g * osc(u, c, -0.24), side + 6 * g * osc(u, c, 0.02), 0] },
});
const hands = (l, r = l) => both('arm', { r: l }, { r });
const legs = (r, p = [0, 0, 0]) => ({ legL: { r, p }, legR: { r: [r[0], -r[1], -r[2]], p: [-p[0], p[1], p[2]] } });

// ---- clips ----------------------------------------------------------------------------------------------------------------

const clips = {
  // a light breath, wings opening and closing, a look to either side
  idle: {
    seconds: 4,
    pose: (t, u) => { const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.26, 1], [0.46, 1], [0.58, -0.9], [0.8, -0.9], [0.93, 0]]); return merge(soft(0.022 * br, [1.2 * osc(u, 2, 0.2), 3.5 * look, 9 * look]), hands([5 * osc(u, 2, 0.5), 6 * osc(u, 2, 0.55), 0], [5 * osc(u, 2, 0.1), 6 * osc(u, 2, 0.15), 0]), face('open', 0, blinks(u, [[0.32, 0.36], [0.84, 0.87], [0.89, 0.92]])), wings(u, { amp: 9, cycles: 4 }), dress(u, { side: -3 * look })); },
  },

  // a skip on the points of its toes, half carried by its wings
  walk: {
    seconds: 0.66,
    pose: (t, u) => {
      const s = osc(u, 1); const hop = Math.abs(Math.sin(TAU * u)); const step = (ph) => { const v = (((u + ph) % 1) + 1) % 1; return { r: [-19 * Math.cos(TAU * v), 0, 0], p: [0, 0, 1.2 * Math.max(0, Math.sin(TAU * v)) + 0.4 * Math.abs(Math.cos(TAU * v))] }; };
      return merge({ legL: step(0), legR: step(0.5) }, soft(0.03 - 0.055 * hop, [6, 6 * s, 4 * s], [0, 0, 1.0 * hop]), hands([-20 * s, 0, 0], [20 * s, 0, 0]), hands([0, -12 * hop, 0]), face('open'), wings(u, { amp: 15, cycles: 2, up: 5, back: 6 }), dress(u, { g: 1.2, lag: -8 }));
    },
  },

  // fidget: it leans to one side to see better, a paddle to its mouth, and nods
  idle_look: { seconds: 2.6, pose: (t, u) => { const on = K(u, [[0, 0], [0.16, 1], [0.64, 1], [0.8, 0]]); const nod = win(u, 0.72, 0.96, 0.08) * Math.sin((TAU * 2 * (u - 0.72)) / 0.24); return merge(soft(0.02 * osc(u, 1) + 0.03 * Math.abs(nod), [2 * on + 5 * nod, 11 * on, 20 * on]), hands([0, -36 * on, 0], [0, 4 * on, 0]), face('open', 0, blinks(u, [[0.34, 0.38], [0.42, 0.46]])), wings(u, { amp: 7, cycles: 3, up: 4 * on }), dress(u, { flop: 6 * on, side: -8 * on })); } },

  // fidget: a happy little twirl on the spot, the wings buzzing
  idle_twirl: {
    seconds: 2,
    pose: (t, u) => { const q = Math.min(1, Math.max(0, (u - 0.12) / 0.72)); const on = Math.sin(Math.PI * q); const dip = win(u, 0, 0.18, 0.08) + win(u, 0.82, 0.99, 0.07); return merge({ root: { r: [0, 0, 720 * smooth(q)], p: [0, 0, 3.6 * on] } }, { legL: { r: [10 * on, -8 * on, 0] }, legR: { r: [14 * on, 8 * on, 0] } }, soft(0.1 * dip - 0.07 * on, [0, 4 * on, 0]), hands([0, -52 * on, 0]), face(on > 0.25 ? 'happy' : 'open', on > 0.25 ? 0.8 : 0), wings(u, { amp: 13 * on + 4, cycles: 9, up: 9 * on, back: 8 * on }), dress(u, { g: 1 + on, c: 4, flop: -12 * on, lag: 8 * on, side: -14 * on })); },
  },

  // fidget: the feeler droops till the bead hangs before its nose, it goes to touch it, it tickles, and a sneeze shakes everything back up
  idle_bead: {
    seconds: 2.8,
    pose: (t, u) => {
      const down = K(u, [[0.06, 0], [0.3, 1], [0.6, 1], [0.66, 0]]); const wind = win(u, 0.46, 0.62, 0.07); const sn = K(u, [[0.62, 0], [0.655, 1], [0.74, 0.3], [0.9, 0]]); const wob = Math.sin(TAU * 7 * u) * K(u, [[0.64, 0], [0.68, 1], [0.94, 0]]);
      return merge(soft(-0.06 * wind + 0.12 * sn, [-3 * down - 9 * wind + 15 * sn, 0, 0], [0, -0.6 * sn, 0]), legs([-4 * sn, 0, 0]), hands([-20 * wind - 30 * sn, -24 * wind, 0]), hands([-22 * down * (1 - wind), 0, 0], [0, 0, 0]), face(sn > 0.2 ? 'wince' : wind > 0.4 ? 'shut' : 'open', sn > 0.25 ? 1 : wind > 0.3 ? 0.6 : 0, blinks(u, [[0.34, 0.38], [0.92, 0.96]])), wings(u, { amp: 7 + 6 * sn, cycles: 3, up: 12 * sn, back: -6 * wind }), dress(u, { flop: 9 * wob }), { ant1: { r: [66 * down - 14 * sn + 10 * wob, 24 * down, 0] }, ant2: { r: [72 * down - 20 * sn + 16 * wob, 40 * down, 0], p: [1.0 * down, 0, 3.8 * down] } });
    },
  },

  // battle: it sinks into itself, wings folding back like a drawn bow
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(soft(0.15 * w, [-9 * w, 0, 0], [0, 0.8 * w, 0]), hands([24 * w, -26 * w, 0]), face('open', 0, 0.35 * w), wings(u, { amp: 0, up: 10 * w, back: 24 * w }), dress(u, { g: 0.4, c: 1, lag: -14 * w })); } },

  // battle: the whole pearl springs at the foe; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const go = K(u, [[0.05, 0], [0.3, 1], [0.42, 0]]); const hit = K(u, [[0.32, 0], [0.42, 1], [0.6, 0.7], [1, 0]]); const f = Math.max(go, hit); return merge({ root: { p: [0, -4.8 * f, 3.0 * go + 1.0 * hit], r: [13 * go, 0, 0] } }, legs([20 * go - 8 * hit, 0, 0]), soft(0.15 * pre - 0.14 * go + 0.17 * hit, [-9 * pre + 8 * hit, 0, 0]), hands([24 * pre - 60 * hit, -26 * pre - 14 * hit, 0]), face(hit > 0.5 ? 'wince' : 'open', f > 0.3 ? 0.8 : 0), wings(u, { amp: 0, up: 10 * pre - 4 * hit, back: 24 * pre + 16 * go - 18 * hit }), dress(u, { g: 0.6, c: 1, lag: -14 * pre - 26 * go + 24 * hit })); },
  },

  // battle: hit. It wobbles like a dropped jelly, > <
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.16, 1], [0.6, 0.7], [1, 0.35]]); const q = shake(u, 4); return merge({ root: { p: [0, 1.7 * k, 0.6 * k], r: [-6 * k, 0, 0] } }, soft(0.14 * q, [-9 * k, 6 * q, 4 * q]), hands([0, -54 * k + 14 * q, 0]), face(u > 0.05 ? 'wince' : 'open', 0.9 * k), wings(u, { amp: 12 * k, cycles: 3, up: -9 * k, back: 11 * k }), dress(u, { g: 1.6, c: 3, lag: -22 * k, flop: 13 * q })); } },

  // battle: a smaller blow, taken behind its paddles
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(soft(0.1 * k, [7 * k, 0, 5 * k], [0, 0.8 * k, 0]), hands([-56 * k, 20 * k, 0]), face(k > 0.35 ? 'shut' : 'open'), wings(u, { amp: 0, up: 3 * k, back: 20 * k }), dress(u, { g: 0.6, c: 1, lag: -8 * k })); } },

  // battle: knocked out. It plumps down on its bottom and nods off, the wings folding over it
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.22, 0.06); const d = smooth((u - 0.18) / 0.5); const plop = win(u, 0.5, 0.8, 0.1); const q = Math.sin(TAU * 1.5 * u) * (1 - d);
      return merge({ root: { p: [0, 0.6 * j, 1.2 * j] } }, legs([-40 * d, -9 * d, 0], [0, -1.4 * d, -1.4 * d]), soft(-0.06 * j + 0.08 * d + 0.07 * plop, [-7 * j + 8 * d, 6 * q + 7 * d, 0], [0, 0, -4.4 * d]), hands([0, 16 * d - 42 * j, 0]), face(u > 0.05 ? (d > 0.5 ? 'shut' : 'wince') : 'open', 0.8 * j), wings(u, { amp: 3 * (1 - d), up: 5 * j - 15 * d, back: 13 * d }), both('low', { r: [0, -32 * d, 0] }), dress(u, { g: 1 - d, lag: 26 * d, flop: 9 * d, side: -16 * d }));
    },
  },

  // battle / evolution: up on its wings with both paddles high, a whole turn in the air
  celebrate: { seconds: 0.6, pose: (t, u) => { const g = win(u, 0, 0.22, 0.1) + win(u, 0.86, 1, 0.07); const k = K(u, [[0.14, 0], [0.34, 1], [0.76, 1], [0.94, 0]]); return merge({ root: { p: [0, 0, 5.2 * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.14) / 0.76)))], r: [0, 0, 360 * smooth((u - 0.16) / 0.68)] } }, legs([16 * k, -9 * k, 0]), soft(0.13 * g - 0.08 * k, [-6 * k, 0, 0]), hands([0, -78 * k + 12 * osc(u, 3) * k, 0]), face(k > 0.35 ? 'happy' : 'open', k), wings(u, { amp: 16 * k, cycles: 4, up: 14 * k }), dress(u, { g: 1 + 0.6 * k, c: 3, flop: -13 * k })); } },

  // sent out: it drifts down like a petal and gives as it lands
  enter: { seconds: 0.45, pose: (t, u) => { const a = 1 - smooth(u / 0.5); const land = win(u, 0.44, 0.76, 0.1); const over = win(u, 0.7, 0.98, 0.1); return merge({ root: { p: [0, 0, 9 * a + 0.6 * over], r: [0, 0, 120 * a] } }, legs([18 * a, 0, 0]), soft(-0.06 * a + 0.17 * land - 0.06 * over), hands([0, -58 * a - 18 * land - 30 * over, 0]), face(u < 0.48 ? 'shut' : over > 0.5 ? 'happy' : 'open', over > 0.4 ? 0.8 : 0), wings(u, { amp: 9 * a, cycles: 3, up: 15 * a - 5 * land + 6 * over, back: 4 * land }), dress(u, { g: 0.8, lag: -14 * a + 14 * land, flop: -9 * a + 9 * land })); } },

  // recalled: a curtsey with a wave of one paddle
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(soft(0.06 * k, [8 * k, 4 * k, 5 * k]), hands([0, (-66 + 18 * osc(u, 2)) * k, 0], [-20 * k, 0, 0]), face(k > 0.4 ? 'happy' : 'open'), wings(u, { amp: 6, up: 4 * k, back: 10 * k }), dress(u, { g: 0.8, lag: 6 * k })); } },
};

export default rigDef({ joints, clips });

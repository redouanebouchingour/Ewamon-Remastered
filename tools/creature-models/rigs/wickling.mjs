// Wickling's rig: a candle ghost, soft as warm wax. The model is a sculpt (sculpt/wickling.mjs) with its own skin weights; this file has the skeleton
// (its pivots) and the clips. The whole blob squashes and stretches about its middle, its hem swings in four parts, a drip hangs off it; the one great
// eye looks about with a pupil that slides on its own joint, and shuts to a lid of wax with a drawn line, and joy is a wide pupil; the flame on the wick leans, flickers and flares with its
// temper in three links; the ice and the drops of wax rock round it on two joints. It keeps the old fidgets: the flare that startles it, and the wobble.
import { EYE, J } from '../sculpt/wickling.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler } from './lib/limbs.mjs';

const rot = euler([0, 1, 2].map((i) => EYE.axes.map((a) => a[i]))); const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, ...SIDES.map((s) => ({ name: `arm${s}`, parent: 'body', at: J.arm[s] })), ...['F', 'B', 'L', 'R'].map((k) => ({ name: `hem${k}`, parent: 'body', at: J[`hem${k}`] })), { name: 'drip', parent: 'hemF', at: J.drip },
  { name: 'eye', parent: 'body', at: J.eye, rot }, { name: 'pupil', parent: 'eye', at: J.eye }, { name: 'shut', parent: 'body', at: J.eye, scale: HIDE },
  { name: 'flame1', parent: 'body', at: J.flame1 }, { name: 'flame2', parent: 'flame1', at: J.flame2 }, { name: 'flame3', parent: 'flame2', at: J.flame3 }, { name: 'sparks', parent: 'flame1', at: J.sparks }, { name: 'orbitA', parent: 'root', at: J.orbitA }, { name: 'orbitB', parent: 'root', at: J.orbitB },
];

/** The eye: 'open' (`blink` 0..1 narrows it), 'shut' or 'happy' (all pupil); the pupil at `at` ([across, up], -1..1), `wide` its size (small when startled). */
function eye(kind = 'open', blink = 0, at = [0, 0], wide = 1) {
  if (kind === 'happy') return eye('open', 0, [0, 0.45], 1.24);
  const l = kind !== 'open' ? kind : blink > 0.72 ? 'shut' : null;
  return { eye: { s: l ? HIDE : [1, 1, 1 - 0.8 * blink] }, pupil: { p: [1.0 * at[0], 0.12 * Math.hypot(...at), 0.9 * at[1]], s: [wide, 1, wide] }, shut: { s: l === 'shut' ? 1 : HIDE } };
}
/** The blob: moved by `p`, turned by `r`, stretched by `k` (squashed below 0), its volume kept. */
const blob = (p, r = [0, 0, 0], k = 0) => ({ body: { p, r, s: [1 - 0.5 * k, 1 - 0.5 * k, 1 + k] } });
const arms = (up = 0, fwd = 0, each = {}) => Object.fromEntries(SIDES.map((s) => { const k = s === 'L' ? -1 : 1; return [`arm${s}`, { r: [0, k * (up + (each[s] ?? 0)), k * fwd] }]; }));
/** The hem: `out` flares it, `back` streams it behind, `g` how much it ripples. */
const hem = (u, { out = 0, back = 0, g = 1, n = 2 } = {}) => ({ hemF: { r: [-out + back * 0.4 + 3 * g * osc(u, n, 0.1), 2 * g * osc(u, 1, 0.2), 0] }, hemB: { r: [out + back + 3 * g * osc(u, n, 0.6), -2 * g * osc(u, 1, 0.5), 0] }, hemL: { r: [back * 0.6, -out + 3 * g * osc(u, n, 0.35), 0] }, hemR: { r: [back * 0.6, out + 3 * g * osc(u, n, 0.85), 0] }, drip: { s: [1, 1, 1 + 0.1 * osc(u, 1, 0.4)], r: [back * 0.3 + 2 * osc(u, n, 0.4), 0, 0] } });
/** The flame: `k` how high it burns (near 0 is out), `lean` to its left, `back` blown behind, `n` flickers a clip. */
function flame(u, { k = 1, lean = 0, back = 0, n = 12, g = 1 } = {}) {
  const S = (x) => Math.max(1e-3, x); const f = (p, a) => g * a * (0.6 * osc(u, n, p) + 0.4 * osc(u, n * 2, p * 1.7 + 0.3)); const w = Math.min(1.15, 0.45 + 0.55 * k) * smooth(k / 0.2);
  return {
    flame1: { s: [S(w * (1 + f(0.1, 0.03))), S(w * (1 + f(0.5, 0.03))), S(k * (1 + f(0, 0.05)))], r: [-back * 0.35, lean * 0.3 + 1.5 * g * osc(u, n / 2, 0.2), 0] }, flame2: { s: [1, 1, S(1 + f(0.35, 0.08))], r: [-back * 0.6, lean * 0.6 + 4 * g * osc(u, n / 2, 0.05), 0] }, flame3: { s: [S(1 + f(0.6, 0.06)), 1, S(1 + f(0.8, 0.14))], r: [-back * 0.4, lean * 0.5 + 8 * g * osc(u, n / 2, -0.1), 0] },
    sparks: { p: [0.6 * osc(u, 1, 0.1), 0, 0.9 * osc(u, 2, 0.3)], r: [0, 6 * osc(u, 1), 0], s: S(k * (1 + f(0.2, 0.06))) },
  };
}
/** Ice and wax adrift round it: rocked to and fro, never across the eye; `out` flung wide, `drop` sinking. */
const orbit = (u, { out = 0, drop = 0, turn = 0, n = 1 } = {}) => ({ orbitA: { r: [0, 1.5 * osc(u, n, 0.2), 8 * osc(u, n) + turn], p: [0, 0, 0.7 * osc(u, n, 0.3) + 0.7 + 0.4 * out - drop], s: 1 + 0.09 * out }, orbitB: { r: [0, -1.5 * osc(u, n, 0.4), -8 * osc(u, n, 0.1) - turn], p: [0, 0, 0.7 * osc(u, n, 0.8) + 0.7 + 0.4 * out - drop], s: 1 + 0.09 * out } });
const hover = (u, n = 2, a = 1) => a * (0.5 + 0.5 * osc(u, n, -0.1));

const clips = {
  // bobbing, wide awake, the eye going everywhere first and the rest of it after
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const lx = K(u, [[0, 0], [0.14, 0], [0.17, 0.9], [0.4, 0.9], [0.44, -0.9], [0.68, -0.9], [0.72, 0], [1, 0]]); const lz = K(u, [[0, 0], [0.52, 0], [0.55, 0.7], [0.7, 0.7], [0.74, 0]]); const turn = K(u, [[0, 0], [0.16, 0], [0.28, 13], [0.42, 13], [0.56, -13], [0.7, -13], [0.84, 0]]);
      return { ...blob([0.4 * osc(u, 1), 0, hover(u)], [1.2 * osc(u, 2, 0.2), 1.8 * osc(u, 1), turn], 0.02 * osc(u, 2, 0.1)), ...eye('open', blinks(u, [[0.41, 0.45], [0.88, 0.92]]), [lx, lz]), ...arms(5 * osc(u, 2, 0.05), 4 * osc(u, 1)), ...hem(u), ...flame(u, { n: 16, lean: -turn * 0.25 }), ...orbit(u) };
    },
  },

  // drifting along, leaning, its sheet and its flame blown back
  walk: {
    seconds: 0.8,
    pose: (t, u) => ({ ...blob([0, 0, hover(u, 1, 1.4)], [13, 3 * osc(u, 1), 3 * osc(u, 1, 0.25)], 0.03 * osc(u, 1, 0.1)), ...eye('open', 0, [0, 0.35]), ...arms(10 + 6 * osc(u, 1, 0.1), -26), ...hem(u, { back: 16, out: 3, n: 1, g: 1.6 }), ...flame(u, { back: 30, n: 4 }), ...orbit(u) }),
  },

  // fidget: something over there? it leans right out, pupil first
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.18, 1], [0.74, 1], [0.94, 0]]); const e = K(u, [[0, 0], [0.08, 1], [0.7, 1], [0.8, 0]]); return { ...blob([1.0 * on, 0, hover(u, 1) + 0.6 * on], [2 * on, 11 * on, 21 * on], 0.05 * on), ...eye('open', 0.35 * win(u, 0.36, 0.64, 0.04) + blinks(u, [[0.86, 0.9]]), [e, 0.4 * e], 1 - 0.08 * on), ...arms(6 * on, 0, { R: 26 * on }), ...hem(u, { n: 1, out: 2 * on }), ...flame(u, { n: 10, lean: -10 * on }), ...orbit(u) }; },
  },

  // fidget: it holds its breath till the flame shoots up; that frightens nobody more than itself
  idle_flare: {
    seconds: 2.4,
    pose: (t, u) => {
      const c = K(u, [[0.04, 0], [0.36, 1], [0.42, 0]]); const fl = K(u, [[0.36, 0], [0.42, 1], [0.6, 1], [0.8, 0]]); const oh = win(u, 0.4, 0.72, 0.04); const rl = win(u, 0.74, 0.96, 0.05);
      return { ...blob([0.12 * osc(u, 30) * c, 0, hover(u, 1) + 1.4 * oh], [-4 * oh, 0, 0], -0.09 * c + 0.09 * oh), ...eye(c > 0.3 && u < 0.4 ? 'shut' : rl > 0.4 ? 'happy' : 'open', 0, [0, oh * 0.9], 1 - 0.42 * oh), ...arms(-10 * c + 52 * oh + 6 * osc(u, 16) * oh), ...hem(u, { out: 12 * oh - 5 * c }), ...flame(u, { n: 14, k: 1 - 0.35 * c + 0.7 * fl, lean: -12 * fl }), ...orbit(u, { out: fl }) };
    },
  },

  // fidget: it wobbles like a pudding, for the fun of it
  idle_wobble: {
    seconds: 2,
    pose: (t, u) => { const on = win(u, 0.05, 0.95, 0.24); const a = osc(u, 5) * on; return { ...blob([0.5 * osc(u, 5, 0.25) * on, 0, hover(u, 1)], [0, 9 * osc(u, 5, 0.1) * on, 0], 0.1 * a), ...eye(on > 0.75 ? 'happy' : 'open'), ...arms(24 * on, 0, { L: 20 * osc(u, 5) * on, R: -20 * osc(u, 5) * on }), ...hem(u, { out: 5 * on + 5 * a, n: 5 }), ...flame(u, { n: 10, lean: -15 * osc(u, 5, -0.05) * on }), ...orbit(u) }; },
  },

  // battle: it shrinks into itself, the flame drawn low and hot
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return { ...blob([0, 1.3 * w, 0.6 * w], [-9 * w, 0, 0], -0.1 * w), ...eye('open', 0.42 * w), ...arms(18 * w, -30 * w), ...hem(u, { out: -4 * w, n: 1 }), ...flame(u, { k: 1 - 0.3 * w, n: 4, back: 14 * w }), ...orbit(u, { turn: 14 * w }) }; },
  },

  // battle: it throws itself at you, blazing: the flame stands tall and trails a little, for bowed at the camera it is only a blob; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.08, 0], [0.38, 1], [0.62, 1], [1, 0]]); return { ...blob([0, 1.3 * pre - 2.8 * hit, 0.6 + 0.4 * hit], [-9 * pre + 24 * hit, 0, 0], -0.1 * pre + 0.09 * hit), ...eye('open', 0.3, [0, 0.8 * hit]), ...arms(18 * pre + 30 * hit, -30 * pre - 14 * hit), ...hem(u, { back: 14 * hit, out: -4 * pre + 6 * hit, n: 1 }), ...flame(u, { k: 0.7 * pre + (1 - pre) * (1 + 0.45 * hit), n: 5, back: 14 * pre + 17 * hit, lean: 5 * hit }), ...orbit(u, { turn: 14 * pre - 16 * hit, out: hit }) }; },
  },

  // battle: hit: it splats and quivers, the flame nearly blown out
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...blob([0.5 * sh, 1.7 * k, 0.5], [-13 * k, 5 * sh, 4 * sh], -0.08 * k + 0.07 * sh), ...eye(u > 0.05 ? 'shut' : 'open'), ...arms(38 * k, 0), ...hem(u, { out: 9 * k, n: 3 }), ...flame(u, { k: 1 - 0.55 * k, back: 34 * k, n: 5 }), ...orbit(u, { out: 1.4 * k }) }; },
  },

  // battle: a smaller blow
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...blob([0, 1.1 * k, 0.4], [-3 * k, 0, 8 * k], -0.07 * k), ...eye('open', 0.95 * k), ...arms(8 * k, 36 * k), ...hem(u, { out: 3 * k, n: 1 }), ...flame(u, { k: 1 - 0.25 * k, back: 14 * k, n: 4 }), ...orbit(u) }; },
  },

  // battle: knocked out: it sags like a candle left in the sun; the flame gutters and goes out
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return { ...blob([0.4 * sway, 0.6 * jolt, 0.6 * jolt - 2.2 * d], [-7 * jolt + 6 * d, 6 * sway - 8 * d, 4 * sway], 0.04 * jolt - 0.17 * d), ...eye(u > 0.05 ? 'shut' : 'open'), ...arms(26 * jolt - 14 * d), ...hem(u, { out: 7 * jolt + 15 * d, g: 1 - 0.9 * d }), ...flame(u, { k: Math.max(0.001, 1 - 0.4 * jolt - d * 1.02), back: 14 * jolt, lean: 10 * d, n: 14 }), ...orbit(u, { drop: 0.5 * d, out: 0.4 * jolt }) }; },
  },

  // battle / evolution: up it goes with a spin, blazing
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const g = win(u, 0, 0.22, 0.1); const k = K(u, [[0.12, 0], [0.36, 1], [0.78, 1], [1, 0]]); return { ...blob([0, 0, 3.2 * k - 0.2 * g], [3 * g - 4 * k, 0, 360 * smooth((u - 0.16) / 0.66)], -0.14 * g + 0.08 * k), ...eye('happy'), ...arms(58 * k + 14 * osc(u, 5) * k - 10 * g), ...hem(u, { out: 15 * k, n: 2 }), ...flame(u, { k: 1 + 0.45 * k - 0.2 * g, n: 8 }), ...orbit(u, { out: 1.2 * k, turn: 20 * k }) }; },
  },

  // sent out: a puddle of wax gathers itself up; then the wick catches
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.14) / 0.4); const over = win(u, 0.48, 0.96, 0.18); return { ...blob([0, 0, -1.4 * c + 1.2 * over], [0, 0, -30 * c], -0.28 * c + 0.09 * over), ...eye(u < 0.3 ? 'shut' : 'open', 0, [0, 0.7 * over], 1 - 0.2 * over), ...arms(10 * c + 34 * over), ...hem(u, { out: 14 * c + 4 * over, n: 1 }), ...flame(u, { k: Math.max(0.001, smooth((u - 0.3) / 0.25) * (1 + 0.35 * over)), n: 6 }), ...orbit(u, { out: 0.8 * c }) }; },
  },

  // recalled: a little bow, and the flame pinched low
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = smooth(u / 0.65); return { ...blob([0, 0, 0.4 * k], [10 * k, 0, 0], -0.03 * k), ...eye(k > 0.5 ? 'happy' : 'open'), ...arms(0, 0, { L: 46 * k + 12 * osc(u, 3) * k }), ...hem(u, { n: 1 }), ...flame(u, { k: 1 - 0.35 * k, n: 5 }), ...orbit(u) }; },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

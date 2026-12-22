// Necrogeist's rig: the wraith with a star in its chest. The model is a sculpt (sculpt/necrogeist.mjs) with its own skin weights; this file has
// the skeleton (its pivots) and the clips. It hangs in the air on torn wings: the great pair in two joints each, so the tips trail the beat, the
// flaps at its hips half a beat behind; the back curls over a chest joint; long clawed arms posed by direction; the star burns and flares; the
// halo floats over the horns on its own and lags, tilts and drops. The face is light: eyes that narrow, a grin that swaps for the open maw.
// Its Majin moves on the same bones, wilder. It keeps the old rig's fidget, the display of its wings.
import { J, TAIL_JOINTS } from '../sculpt/necrogeist.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s] }, { name: `horn${s}`, parent: 'head', at: J.horn[s] }]), { name: 'grin', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  { name: 'core', parent: 'chest', at: J.core }, { name: 'halo', parent: 'head', at: J.halo },
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
    { name: `hind${s}`, parent: 'body', at: J.hind[s] }, { name: `wing${s}`, parent: 'chest', at: J.wing[s] }, { name: `wing${s}2`, parent: `wing${s}`, at: J.wing2[s] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
];

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const ARMS = {
  claw: [[0.75, -0.55, 0.3], [0.05, -0.85, 0.65]],        // both hands up, claws hanging: boo
  swipe: [[0.15, -1, -0.05], [-0.45, -0.9, -0.15]],
  cocked: [[0.95, 0.35, 0.35], [0.45, -0.3, 0.9]],
  wide: [[1, -0.05, 0.1], [0.85, -0.3, 0.35]],
  low: [[0.55, -0.1, -0.95], [0.2, -0.2, -1]],
  guard2: [[0.7, -0.75, -0.2], [-0.7, -0.7, 0.3]],
  back: [[0.65, 0.7, -0.45], [0.5, 0.75, -0.5]],
  up: [[0.8, -0.1, 0.65], [0.45, -0.1, 0.95]],
};
const { arm, arms } = armPoser(J, ARMS);

/** The wings: `up` lifts them (degrees), `close` folds them back behind it, `beat` a flap of that many degrees, `cycles` per clip, the tips behind the beat. */
function wings(u, { beat = 9, cycles = 2, up = 0, close = 0, phase = 0, shiver = 0 } = {}) {
  const f = (lag) => beat * osc(u, cycles, phase - lag); const sh = shiver * osc(u, 22); const out = {};
  for (const s of SIDES) {
    const k = s === 'L' ? 1 : -1;
    out[`wing${s}`] = { r: [0, k * (-up - f(0) - sh), k * (close - 0.5 * f(0.12))] };
    out[`wing${s}2`] = { r: [0, k * (-0.3 * up - 0.8 * f(0.14) + sh), k * (0.7 * close - 0.7 * f(0.22))] };
    out[`hind${s}`] = { r: [2 * f(0.3), k * (-0.45 * up - 0.7 * f(0.28)), k * (0.5 * close - 0.4 * f(0.34))] };
  }
  return out;
}
const tailFx = (u, { amp = 8, cycles = 1, back = 0 } = {}) => merge(wave(tails, u, { cycles, amp: [amp * 0.4, 0, amp * 0.8], lag: 0.1, grow: 0.1 }), Object.fromEntries(tails.map((n, i) => [n, { r: [back * (0.5 + 0.2 * i), 0, 0] }])));
/** The face: `shut` 0..1 narrows the eyes, `o` how far the maw is open. */
const eyes = (shut = 0) => { const v = 1 - 0.92 * Math.min(1, Math.max(0, shut)); const q = { s: [1, 1, v] }; return { eyeL: q, eyeR: q }; };
const maw = (o) => ({ grin: { s: o > 0.28 ? HIDE : [1 + 0.1 * o, 1, 1 + 0.4 * o] }, mouth: { s: o > 0.28 ? [0.72 + 0.28 * o, 1, 0.45 + 0.6 * o] : HIDE } });
/** The halo hovers: `tilt` is how far a move of the head leaves it behind, `z` how high it jumps. */
const halo = (u, { cycles = 2, z = 0, tilt = 0, g = 1, s = 1 } = {}) => ({ halo: { p: [0, 0, 0.35 * g * osc(u, cycles, 0.3) + z], r: [2 * g * osc(u, cycles, 0.1) - tilt, 3 * g * osc(u, cycles, 0.35), 0], s } });
/** The horns give: `g` in time with the hover, `back` when it rushes. */
const horns = (u, { cycles = 2, g = 1, back = 0 } = {}) => ({ hornL: { r: [2 * g * osc(u, cycles, 0.1) - back, 2.5 * g * osc(u, cycles, 0.3), 0] }, hornR: { r: [2 * g * osc(u, cycles, 0.15) - back, -2.5 * g * osc(u, cycles, 0.35), 0] } });
const core = (u, beats, a = 0.07, s = 1) => { const k = s * (1 + a * Math.max(0, osc(u, beats))); return { core: { s: [k, 1, k], p: [0, -1.4 * Math.max(0, 1 - k), 0] } }; };
const hover = (u, cycles = 2, a = 0.7) => a * (0.5 + 0.5 * osc(u, cycles, -0.1));

const clips = {
  // hanging on slow wing beats, hands dangling, the grin following you
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.16, 0], [0.26, 13], [0.46, 13], [0.58, -11], [0.8, -11], [0.92, 0]]);
      return {
        body: { p: [0.5 * osc(u, 1), 0, hover(u)], r: [2 * osc(u, 2, 0.2), 2 * osc(u, 1), 2.5 * osc(u, 1, 0.4)] }, head: { r: [1.6 * osc(u, 2, 0.45), look * 0.25, look * 0.8] },
        ...maw(0.12 + 0.12 * osc(u, 2, 0.3)), ...eyes(blinks(u, [[0.36, 0.39], [0.86, 0.89]])), ...core(u, 4),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.12 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.12 * osc(u, 2, 0.6)]), handL: { r: [6 * osc(u, 2, 0.5), 0, 0] }, handR: { r: [6 * osc(u, 2, 0), 0, 0] },
        ...wings(u), ...tailFx(u), ...horns(u), ...halo(u),
      };
    },
  },

  // gliding: leaning into it, wings pulling, everything streaming
  walk: {
    seconds: 0.8,
    pose: (t, u) => ({
      body: { p: [0, 0, hover(u, 1, 1.0)], r: [9, 2 * osc(u, 1), 3 * osc(u, 1, 0.25)] }, head: { r: [-9 + 1.5 * osc(u, 1, 0.3), 0, -2 * osc(u, 1)] }, ...maw(0.2), ...eyes(0.12), ...core(u, 2),
      ...arm('L', u, [[0, 'back']], [0, 0, 0.1 * osc(u, 1)]), ...arm('R', u, [[0, 'back']], [0, 0, 0.1 * osc(u, 1, 0.3)]),
      ...wings(u, { beat: 17, cycles: 1, close: 12 }), ...tailFx(u, { amp: 7, cycles: 1, back: 7 }), ...horns(u), ...halo(u, { cycles: 1, tilt: 8 }),
    }),
  },

  // fidget: something moved: it tips over towards it, one eye narrowing
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]);
      return {
        body: { p: [0.6 * on, 0, hover(u, 1)], r: [3 * on, 6 * on, 8 * on] }, head: { r: [2 * on, 7 * on, 18 * on] }, ...maw(0.1), ...merge(eyes(blinks(u, [[0.88, 0.92]])), { eyeR: { s: [1, 1, 1 - 0.55 * on] } }), ...core(u, 3),
        ...arm('L', u, [[0, 'guard']]), ...arm('R', u, [[0, 'guard'], [0.22, 'guard2'], [0.74, 'guard2'], [0.95, 'guard']]), ...wings(u, { cycles: 2, beat: 7 }), ...tailFx(u), ...horns(u), ...halo(u, { tilt: -3 * on }),
      };
    },
  },

  // fidget: the display: it draws itself in, then throws the wings wide, all their marks to you, and the star flares
  idle_display: {
    seconds: 3,
    pose: (t, u) => {
      const pre = win(u, 0.02, 0.28, 0.12); const k = K(u, [[0.2, 0], [0.36, 1], [0.74, 1], [0.95, 0]]);
      return {
        body: { p: [0, 0.4 * k, hover(u, 1) + 1.3 * k - 0.4 * pre], r: [9 * pre - 6 * k, 0, 0] }, head: { r: [8 * pre + 2 * k, 0, 5 * osc(u, 1) * k] }, ...maw(0.8 * k), ...eyes(0.8 * pre + 0.25 * k), ...core(u, 9, 0.1 * k + 0.04, 1 - 0.1 * pre + 0.28 * k),
        ...arms(u, [[0, 'guard'], [0.18, 'guard2'], [0.38, 'wide'], [0.74, 'wide'], [0.96, 'guard']], [0, 0, 0.05 * osc(u, 6) * k]), ...wings(u, { beat: 4, cycles: 3, up: 13 * k - 10 * pre, close: 20 * pre - 11 * k }), ...tailFx(u, { amp: 8 + 3 * k }), ...horns(u), ...halo(u, { z: 0.9 * k, tilt: -4 * pre }),
      };
    },
  },

  // fidget: a cackle, bouncing on the air, wings and all
  idle_cackle: {
    seconds: 1.8,
    pose: (t, u) => {
      const on = win(u, 0.08, 0.88, 0.1); const b = Math.abs(osc(u, 4)) * on; const b2 = Math.abs(osc(u, 4, -0.07)) * on;
      return {
        body: { p: [0, 0, hover(u, 1) + 0.9 * b], r: [-7 * on, 3 * osc(u, 4) * on, 0] }, head: { r: [-7 * on + 5 * b, 4 * osc(u, 4, 0.1) * on, 0] }, ...maw(0.3 + 0.55 * b), ...eyes(0.55 * on), ...core(u, 8, 0.12),
        ...arms(u, [[0, 'guard'], [0.16, 'guard2'], [0.82, 'guard2'], [1, 'guard']], [0, 0, 0.14 * b]), ...wings(u, { beat: 8, cycles: 4 }), ...tailFx(u, { cycles: 2, amp: 10 }), ...horns(u), ...halo(u, { cycles: 4, z: 1.1 * b }),
      };
    },
  },

  // battle: rears back with the wings thrown up, one claw behind the horns
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return {
        body: { p: [0, 1.4 * w, 0.7 * w], r: [-9 * w, 0, -12 * w] }, head: { r: [6 * w, 0, 14 * w] }, ...maw(0.35 * w), ...eyes(0.4 * w), ...core(u, 1, 0.1, 1 + 0.15 * w),
        ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'claw']]), ...wings(u, { beat: 0, up: 22 * w, close: 6 * w }), ...tailFx(u, { amp: 3, back: -9 * w }), ...horns(u), ...halo(u, { cycles: 1, tilt: -7 * w }),
      };
    },
  },

  // battle: it lunges maw first, claw raking, wings slamming down; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]);
      return {
        body: { p: [0, 1.4 * pre - 3.0 * hit, 0.7 * pre - 0.1 * hit], r: [-9 * pre + 17 * hit, 0, -12 * pre + 14 * hit] }, head: { r: [6 * pre - 13 * hit, 0, 14 * pre - 10 * hit] }, ...maw(0.35 * pre + hit), ...eyes(0.3), ...core(u, 2, 0.1, 1.15),
        ...arm('R', u, [[0, 'cocked'], [0.1, 'cocked'], [0.38, 'swipe'], [0.62, 'swipe'], [1, 'guard']]), ...arm('L', u, [[0, 'claw'], [0.38, 'back'], [0.62, 'back'], [1, 'guard']]), handR: { s: 1 + 0.2 * hit },
        ...wings(u, { beat: 0, up: 22 * pre - 16 * hit, close: 6 * pre + 14 * hit }), ...tailFx(u, { amp: 3, back: -9 * pre + 16 * hit }), ...horns(u), ...halo(u, { cycles: 1, tilt: 13 * hit - 7 * pre }),
      };
    },
  },

  // battle: hit: it folds round the blow
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        body: { p: [0.5 * sh, 1.6 * k, 0.3], r: [-14 * k, 5 * sh, 5 * sh - 6 * k] }, head: { r: [-10 * k, 6 * sh, 7 * sh] }, ...maw(0.85 * k), ...eyes(u > 0.06 ? 1 : 0), ...core(u, 3, 0.2, 1 - 0.12 * k),
        ...arms(k, [[0, 'guard'], [1, 'wide']]), ...wings(u, { beat: 6, cycles: 2, up: -8 * k, close: -10 * k }), ...tailFx(u, { cycles: 2, amp: 9, back: -14 * k }), ...horns(u), ...halo(u, { z: 0.8 * k, tilt: -12 * k }),
      };
    },
  },

  // battle: a smaller blow: the wings snap shut behind it, claws crossed over the star
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return {
        body: { p: [0, 1.1 * k, 0], r: [6 * k, 0, 0] }, head: { r: [6 * k, 0, 0] }, ...maw(0), ...eyes(0.7 * k), ...core(u, 1, 0, 1 - 0.1 * k), ...arms(k, [[0, 'guard'], [1, 'guard2']]), ...wings(u, { beat: 0, up: -6 * k, close: 20 * k }), ...tailFx(u, { amp: 3, back: -8 * k }), ...horns(u), ...halo(u, { cycles: 1, tilt: 6 * k }),
      };
    },
  },

  // battle: knocked out: the wings give, it tips over its tail, the halo comes down with it
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        body: { p: [0, 1.0 * jolt + 0.6 * d, 0.8 * (1 - d)], r: [-9 * jolt + 15 * d, 6 * sway - 13 * d, 4 * sway] }, head: { r: [-8 * jolt + 13 * d, -8 * d, 6 * sway] }, ...maw(0.8 * jolt + 0.25 * d), ...eyes(Math.max(jolt, d * 1.6)), ...core(u, 3, 0.1 * (1 - d), 1 - 0.18 * d),
        ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'low']]), ...wings(u, { beat: 5 * (1 - d), cycles: 2, up: -30 * d, close: 26 * d }), ...tailFx(u, { amp: 8 * (1 - d), back: -6 * d }), ...horns(u), ...halo(u, { g: 1 - d, z: -3.0 * d, tilt: 16 * d }),
      };
    },
  },

  // battle / evolution: maw wide, wings and claws flung up, the star blazing
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr = Math.sin(TAU * 6 * u) * k;
      return {
        body: { p: [0, 0, 1.6 * k], r: [7 * g - 9 * k, 0, 0.8 * tr] }, head: { r: [7 * g - 11 * k, 0, 1.4 * tr] }, ...maw(k + 0.06 * tr), ...eyes(0.5 * g + 0.15 * k), ...core(u, 6, 0.2 * k, 1 + 0.12 * k),
        ...arms(u, [[0, 'guard'], [0.18, 'low'], [0.36, 'cocked'], [0.84, 'cocked'], [1, 'guard']]), ...wings(u, { beat: 0, up: 18 * k - 14 * g, close: 14 * g - 10 * k, shiver: 1.4 * k }), ...tailFx(u, { cycles: 2, amp: 12 }), ...horns(u), ...halo(u, { z: 1.5 * k, s: 1 + 0.14 * k }),
      };
    },
  },

  // sent out: it unwraps itself out of its own wings
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.2) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return {
        body: { p: [0, 0, 0.5 * over], r: [14 * c - 4 * over, 0, 0] }, head: { r: [10 * c - 6 * over, 0, 0] }, ...maw(0.8 * over), ...eyes(u < 0.24 ? 1 : 0), ...core(u, 2, 0.1, 1 - 0.2 * c + 0.1 * over), ...arms(u, [[0, 'guard2'], [0.3, 'guard2'], [0.62, 'wide'], [1, 'guard']]),
        ...wings(u, { beat: 0, up: -14 * c + 12 * over, close: 30 * c - 6 * over }), ...tailFx(u, { amp: 6, back: 8 * c }), ...horns(u), ...halo(u, { cycles: 1, z: 0.9 * over, s: Math.max(1e-3, smooth((u - 0.2) / 0.4)) }),
      };
    },
  },

  // recalled: a mocking bow, wings folding
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return {
        body: { p: [0, 0.3 * k, 0], r: [12 * k, 0, 0] }, head: { r: [11 * k, 0, 0] }, ...maw(0.2 * k), ...eyes(k), ...core(u, 1), ...arm('L', u, [[0, 'guard'], [0.5, 'guard2']]), ...arm('R', u, [[0, 'guard'], [0.5, 'back']]), ...wings(u, { beat: 0, close: 22 * k, up: -5 * k }), ...tailFx(u, { amp: 4 }), ...horns(u), ...halo(u, { cycles: 1, tilt: -6 * k }),
      };
    },
  },
};

// the back follows the hips: the chest curls on by a share of whatever the body does
const curl = (q) => ({ chest: { r: (q.body?.r ?? [0, 0, 0]).map((v, i) => v * [0.45, 0.3, 0.5][i]) } });

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => { const q = c.pose(t, u); return merge(q, curl(q)); } }])) });

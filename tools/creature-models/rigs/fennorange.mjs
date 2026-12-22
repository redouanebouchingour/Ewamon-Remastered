// Fennorange's rig: the fennec kit and its orange. The model is a sculpt (sculpt/fennorange.mjs) with its own skin weights; this file has
// the skeleton and the clips. Feet planted by IK, arms posed by direction ('guard' is the hug round the orange), the orange on a joint of
// its own so it can be hoisted, tossed and swung. Ears in two links, the scarf's ends, the tail and the fez's tassel all come after.
// The face swaps parts: eyes, shut (∪) and happy (∩) lines, the smirk and an open mouth, the ones not in use shrunk away.
import { EYES, J, TAIL_JOINTS } from '../sculpt/fennorange.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const eyeRot = (s) => [EYES[s].pitch, 0, -EYES[s].yaw];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `ear${s}a`, parent: 'head', at: J.ear[s] }, { name: `ear${s}b`, parent: `ear${s}a`, at: J.earTip[s] },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  { name: 'fez', parent: 'head', at: J.fez }, { name: 'tassel', parent: 'fez', at: J.tassel },
  { name: 'orange', parent: 'chest', at: J.orange },
  { name: 'scarfA', parent: 'chest', at: J.scarf[0] }, { name: 'scarfB', parent: 'scarfA', at: J.scarf[1] }, { name: 'scarfC', parent: 'chest', at: J.scarfC },
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })),
];

// ---- pieces ---------------------------------------------------------------------------------------------------------------

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const { arm, arms } = armPoser(J, {
  up: [[0.8, -0.25, 0.55], [0.1, -0.25, 1]],          // hands under an orange held over the fez
  front: [[0.5, -0.9, 0.05], [-0.25, -1, 0.15]],      // pushing it out before the chest
  cock: [[0.9, 0.35, -0.25], [0.2, -0.4, 0.85]],
  wide: [[1, -0.1, 0.05], [0.9, -0.15, 0.45]],
  low: [[0.6, -0.15, -0.8], [0.35, -0.5, -0.8]],
  hip: [[0.9, 0.35, -0.3], [-0.5, -0.8, -0.4]],
  wave: [[0.9, -0.2, 0.35], [0.45, -0.1, 1]],
});
const face = (kind = 'open', blink = 0, o = 0) => {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null; const e = line ? HIDE : [1, 1, 1 - 0.75 * blink];
  return { eyeL: { s: e }, eyeR: { s: e }, shutL: { s: line === 'shut' ? 1 : HIDE }, shutR: { s: line === 'shut' ? 1 : HIDE }, happyL: { s: line === 'happy' ? 1 : HIDE }, happyR: { s: line === 'happy' ? 1 : HIDE }, smile: { s: o > 0.15 ? HIDE : 1 }, mouth: { s: o > 0.15 ? [0.7 + 0.3 * o, 1, 0.35 + 0.7 * o] : HIDE } };
};
/** Ears: `down` folds them out to the sides, `back` lays them back, the tips trail by `tip`. */
const ears = (down, back = 0, tip = down * 0.7) => ({ earLa: { r: [-back, down, 0] }, earRa: { r: [-back, -down, 0] }, earLb: { r: [-back * 0.5, tip, 0] }, earRb: { r: [-back * 0.5, -tip, 0] } });
/** Everything that hangs: the scarf (`fly` streams it out behind), the tail (`lift`, wagging by `amp`) and the tassel. */
const loose = (u, { c = 2, g = 1, fly = 0, lift = 0, amp = 6, wagc = c } = {}) => merge(wave(tails, u, { cycles: wagc, amp: [0, 0, amp], lag: 0.1, grow: 0.25 }), {
  tail1: { r: [lift, 0, 0] }, tail2: { r: [lift * 0.5, 0, 0] },
  scarfA: { r: [4 * g * osc(u, c, 0.1) - 0.3 * fly, -4 * g * osc(u, c, 0.35) - 0.5 * fly, fly] }, scarfB: { r: [6 * g * osc(u, c, -0.05) - 0.3 * fly, -7 * g * osc(u, c, 0.18) - 0.6 * fly, 0.6 * fly] }, scarfC: { r: [2 * g * osc(u, c, 0.2) - fly * 0.7, 3 * g * osc(u, c, 0.5), 0] },
  tassel: { r: [5 * g * osc(u, c, 0.15) - 0.6 * fly, 6 * g * osc(u, c, 0.4), 0] },
});
const fruit = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => ({ orange: { p, r, s } });

// ---- clips ----------------------------------------------------------------------------------------------------------------

const clips = {
  // it rocks from foot to foot with its prize, a cheek against it, ears turning
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const w = osc(u, 1, 0.05); const look = K(u, [[0, 0], [0.16, 0], [0.25, 1], [0.46, 1], [0.57, -0.8], [0.8, -0.8], [0.92, 0]]);
      return merge(stance([0.5 * w, 0.15 * osc(u, 1, 0.25), -0.22 - 0.18 * osc(u, 2, 0.25)], [0, 1.1 * w, 0]), loose(u), ears(2 * osc(u, 2, 0.2), 0, 3 * osc(u, 2, 0.05)), face('open', blinks(u, [[0.34, 0.38], [0.84, 0.87], [0.89, 0.92]])), arms(0, [[0, 'guard']], [0, 0, 0.04 * br]), fruit([0, 0, 0.16 * br], [2 * osc(u, 1, 0.3), 3 * w, 0]), {
        body: { r: [0.8 * br, -1.2 * w, 1.6 * osc(u, 1, 0.1)] }, chest: { r: [-1.2 * osc(u, 2, 0.1), 0, 1.5 * look], s: [1 + 0.014 * br, 1 + 0.02 * br, 1] }, head: { r: [1.5 * osc(u, 2, 0.4), 4 * look, 11 * look] }, earLa: { r: [0, 0, 8 * look] }, earRa: { r: [0, 0, 8 * look] },
      });
    },
  },

  // a jaunty trot, the orange bouncing in its arms
  walk: {
    seconds: 0.6,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.54; const A = 2.6; const x = (s === 'L' ? -1 : 1) * 1.2;
        if (v < down) { const q = v / down; return { p: [x, A * (2 * q - 1), 0.5 * smooth((q - 0.75) / 0.25)], r: [-10 * smooth(1 - q / 0.16) + 20 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x * (1 - 0.2 * Math.sin(Math.PI * q)), A * (1 - 2 * smooth(q)), 0.5 * (1 - q) + 1.7 * Math.sin(Math.PI * q)], r: [K(q, [[0, 20], [0.35, 28], [0.8, -8], [1, -10]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22); const b = osc(u, 2, -0.05);
      return merge(stance([0.5 * osc(u, 1, 0.02), -0.2, -0.4 + 0.36 * b], [2, 2.4 * s, 3 * s], { L: foot('L'), R: foot('R') }), loose(u, { c: 2, wagc: 1, amp: 8, fly: 16, lift: 5 }), ears(3 * osc(u, 2, 0.15), 9, 7 * osc(u, 2, -0.02)), face('open'), arms(0, [[0, 'guard']], [0, 0, 0.07 * osc(u, 2, 0.12)]), fruit([0, 0, 0.35 * osc(u, 2, 0.1)], [0, 4 * s, 0]), { body: { r: [2, -2 * s, -3 * s] }, chest: { r: [2, 0, -4 * s] }, head: { r: [-3 + 1.6 * osc(u, 2, 0.1), 3 * s, 5 * s] } });
    },
  },

  // fidget: the great ears turn first, one and then the other, and the head follows
  idle_look: {
    seconds: 2.7,
    pose: (t, u) => { const e = K(u, [[0, 0], [0.08, 1], [0.46, 1], [0.56, -1], [0.82, -1], [0.95, 0]]); const a = K(u, [[0.06, 0], [0.22, 1], [0.5, 1], [0.66, -0.9], [0.84, -0.9], [0.97, 0]]); const on = win(u, 0.03, 0.96, 0.12); return merge(stance([0.5 * a, 0, -0.22 - 0.3 * on]), loose(u, { c: 2 }), ears(-3 * on), face('open', blinks(u, [[0.3, 0.34], [0.7, 0.74]])), arms(0, [[0, 'guard']], [0, 0, 0.05 * on]), fruit([0.2 * a, 0, 0.1 * on]), { earLa: { r: [0, 0, 24 * e] }, earRa: { r: [0, 0, 24 * e] }, body: { r: [0, 0, 3 * a] }, chest: { r: [1 * on, 0, 5 * a] }, head: { r: [1 * on, 9 * a, 19 * a] } }); },
  },

  // fidget: it tosses the orange up, watches it turn, and catches it on its belly with a grunt
  idle_toss: {
    seconds: 2,
    pose: (t, u) => {
      const dip = win(u, 0.08, 0.3, 0.09); const f = Math.min(1, Math.max(0, (u - 0.26) / 0.44)); const h = 4 * f * (1 - f); const got = win(u, 0.66, 0.92, 0.08);
      return merge(stance([0, 0, -0.22 - 1.1 * dip + 0.4 * h - 1.2 * got]), loose(u, { c: 2, g: 1 + h, amp: 6 + 5 * h }), ears(-4 * h + 9 * got, 0), face(got > 0.4 ? 'happy' : 'open', 0, got > 0.4 ? 0.7 : 0), arms(u, [[0, 'guard'], [0.24, 'guard'], [0.34, 'front'], [0.58, 'front'], [0.7, 'guard']], [0, 0, 0.25 * h - 0.12 * dip]), fruit([-4.6 * h, -2.6 * h, 15.5 * h - 0.9 * dip - 0.5 * got], [0, 360 * smooth(f), 0]), { body: { r: [2 * dip - 3 * h + 3 * got, 0, 0] }, chest: { r: [3 * dip - 5 * h + 5 * got, 0, 0] }, head: { r: [5 * dip - 17 * h + 3 * got, 0, -4 * h] } });
    },
  },

  // fidget: a paw on its hip and a smirk, the tail swishing: admire me
  idle_swagger: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.16, 1], [0.78, 1], [0.95, 0]]); const nod = win(u, 0.34, 0.66, 0.08) * Math.sin(TAU * 2 * (u - 0.34) / 0.32); return merge(stance([-0.8 * on, 0, -0.22 - 0.1 * on], [0, -2.5 * on, 0]), loose(u, { c: 2, amp: 6 + 9 * on, lift: 4 * on }), ears(-3 * on + 3 * nod), face('open', Math.max(0.45 * on, blinks(u, [[0.86, 0.9]]))), arm('R', u, [[0, 'guard']]), arm('L', u, [[0, 'guard'], [0.18, 'hip'], [0.76, 'hip'], [0.95, 'guard']]), fruit(), { body: { r: [-2 * on, 3 * on, 3 * on] }, chest: { r: [-4 * on, 0, 6 * on] }, head: { r: [-2 * on + 4 * nod, 8 * on, 9 * on] } }); },
  },

  // battle: it winds the orange up over its shoulder
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(stance([-0.5 * w, 0.9 * w, -0.22 - 0.9 * w], [0, 0, -4 * w]), loose(u, { c: 1, g: 0.5, amp: 3, lift: 9 * w }), ears(0, 16 * w), face('open', 0.3 * w), arm('R', u, [[0, 'guard'], [0.85, 'cock']]), arm('L', u, [[0, 'guard'], [0.85, 'front']]), fruit([-7.4 * w, 3.0 * w, 8.6 * w], [-30 * w, 0, 0]), { body: { r: [-3 * w, 0, -7 * w] }, chest: { r: [-5 * w, 0, -9 * w] }, head: { r: [4 * w, 0, 14 * w] } }); } },

  // battle: a whole orange, two-handed, into the foe; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.3, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14);
      return merge(stance([-0.5 * pre, 0.9 * pre - 2.4 * hit, -0.22 - 0.9 * pre - 0.8 * hit], [6 * hit, 0, -4 * pre], { R: { p: [0, -2.8 * step, 1.0 * air], r: [-10 * air, 0, 0] } }), loose(u, { c: 1, g: 0.5, amp: 3, lift: 9 * pre + 6 * hit, fly: 24 * hit }), ears(3 * hit, 16 * pre + 14 * hit), face('open', 0.2, hit), arm('R', u, [[0, 'cock'], [0.06, 'cock'], [0.38, 'front'], [0.62, 'front'], [1, 'guard']]), arm('L', u, [[0, 'front'], [0.62, 'front'], [1, 'guard']]), fruit([-7.4 * pre + 2.6 * hit, 3.0 * pre - 4.6 * hit, 8.6 * pre + 1.8 * hit], [-30 * pre + 60 * hit, 0, 0], 1 + 0.12 * hit), { body: { r: [-3 * pre + 6 * hit, 0, -7 * pre] }, chest: { r: [-5 * pre + 7 * hit, 0, -9 * pre] }, head: { r: [4 * pre - 9 * hit, 0, 14 * pre] } });
    },
  },

  // battle: hit. It yelps, ears flat, but does not let go of the orange
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge(stance([0.4 * q, 1.0 * k, -0.22 - 0.7 * k], [-4 * k, 0, 2 * q]), loose(u, { g: 1.6, fly: -16 * k, lift: 10 * k }), ears(34 * k, 14 * k, 22 * k), face(u > 0.06 ? 'shut' : 'open', 0, k * 0.9), arms(0, [[0, 'guard']], [0, 0.05 * k, 0.1 * k]), fruit([0, 0.3 * k, 0.5 * k + 0.3 * q], [8 * k, 6 * q, 0]), { body: { r: [-7 * k, 3 * q, 0] }, chest: { r: [-5 * k, 0, 4 * q] }, head: { r: [-11 * k, 7 * q, 6 * q + 5 * k] } }); } },

  // battle: a smaller blow, taken behind the orange
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(stance([0, 0.7 * k, -0.22 - 1.0 * k]), loose(u, { c: 1, g: 0.6 }), ears(8 * k, 18 * k), face(k > 0.4 ? 'shut' : 'open'), arms(k, [[0, 'guard'], [1, 'guard']], [0, 0, 0.16 * k]), fruit([1.8 * k, -0.4 * k, 1.4 * k]), { body: { r: [3 * k, 0, 0] }, chest: { r: [5 * k, 0, 0] }, head: { r: [8 * k, 0, 4 * k] } }); } },

  // battle: knocked out. The orange drops and rolls to its feet; it sits down beside it and nods off
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const q = Math.sin(TAU * 1.5 * u) * (1 - d); const fall = smooth((u - 0.1) / 0.3) ** 1.6; const roll = smooth((u - 0.3) / 0.5);
      return merge(stance([0.6 * q, 0.7 * j + 0.8 * d, -0.22 - 2.0 * d], [2 * d, 3 * q + 3 * d, 0], { L: { p: [0.6 * d, -0.4 * d, 0], r: [0, 0, 10 * d] }, R: { p: [-0.6 * d, -0.2 * d, 0], r: [0, 0, -10 * d] } }), loose(u, { c: 1, g: 1 - d, amp: 5 * (1 - d), lift: 2 * d }), ears(20 * j + 30 * d, 16 * d, 18 * d), face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * j), arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'low']]), {
        orange: { p: [-2.6 * roll, -3.4 * roll - 1.0 * d, -4.8 * fall], r: [40 * roll, -70 * roll, 0] }, body: { r: [-6 * j + 6 * d, 0, 0] }, chest: { r: [-5 * j + 7 * d, 3 * d, 4 * q] }, head: { r: [-10 * j + 13 * d, 11 * d, 6 * q] }, tassel: { r: [-14 * d, 0, 0] },
      });
    },
  },

  // battle / evolution: it hoists the orange over its fez and leaps
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.84, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.84, 1], [1, 0]]); const f = (s) => ({ p: [s === 'L' ? 0.4 * h : -0.4 * h, -0.5 * h, 3.0 * h], r: [24 * h, 0, 0] });
      return merge(stance([0, 0, -0.22 - 0.8 * g + 3.5 * h], [0, 4 * osc(u, 1), 0], { L: f('L'), R: f('R') }), loose(u, { c: 3, g: 1.5, amp: 13, lift: 8 * k }), ears(20 * h - 8 * g, 0, 26 * h - 12 * g), face(k > 0.3 ? 'happy' : 'open', 0, k), arms(u, [[0, 'guard'], [0.12, 'guard'], [0.34, 'up'], [0.8, 'up'], [1, 'guard']]), fruit([3.5 * k, 3.4 * k, 19 * k + 7 * h], [0, 0, 20 * osc(u, 1) * k]), { body: { r: [4 * g - 3 * k, 0, 0] }, chest: { r: [4 * g - 5 * k, 0, 0] }, head: { r: [4 * g - 4 * k, 5 * osc(u, 2) * k, 0] } });
    },
  },

  // sent out: it drops in curled round the orange and pops up, ears last
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.22) / 0.4); const o = win(u, 0.5, 0.98, 0.16); return merge(stance([0, -0.2 * c, -0.22 - 2.2 * c + 0.35 * o]), loose(u, { c: 2, amp: 8, g: 1 + o }), ears(36 * c - 7 * o, 12 * c, 30 * c - 14 * o), face(u < 0.3 ? 'shut' : o > 0.5 ? 'happy' : 'open', 0, o * 0.7), arms(0, [[0, 'guard']], [0, 0, 0.12 * o]), fruit([0, 0, 0.7 * o]), { body: { r: [6 * c - 2 * o, 0, 0], s: [1 + 0.04 * c, 1 + 0.04 * c, 1 - 0.05 * c + 0.03 * o] }, chest: { r: [6 * c - 4 * o, 0, 0] }, head: { r: [8 * c - 6 * o, 0, 0] } }); } },

  // recalled: a wave of the free paw
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(stance([-0.4 * k, 0, -0.22 - 0.2 * k]), loose(u, { c: 2, amp: 9 }), ears(-3 * k + 4 * osc(u, 2) * k), face(k > 0.4 ? 'happy' : 'open'), arm('R', u, [[0, 'guard']]), arm('L', u, [[0, 'guard'], [0.4, 'wave']], [0.28 * osc(u, 2) * k, 0, 0]), fruit(), { body: { r: [0, 2 * k, 3 * k] }, chest: { r: [0, 0, 4 * k] }, head: { r: [2 * k, 8 * k, 4 * k] } }); } },
};

export default rigDef({ joints, clips });

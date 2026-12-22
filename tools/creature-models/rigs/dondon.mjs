// Dondon's rig: a chubby thunder imp with a drum on its belly. The model is a sculpt (sculpt/dondon.mjs) with its own skin weights.
// Feet planted by IK, arms posed by direction; it bounces to a beat only it can hear. The drum is a joint of its own that jumps when it
// is struck, the feelers spring in two links each, the bow and the tail hang, little bolts crackle in and out round it. The face swaps
// parts: eyes, shut and happy lines, the smile and the open mouth, the ones not in use shrunk away.
// Its attack is a belly bump that booms the drum out at the foe; its fidgets a drum roll, a buzz of the feelers and a look round.
import { BOLTS, EYES, J, TAIL_JOINTS } from '../sculpt/dondon.mjs';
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
    { name: `ear${s}`, parent: 'head', at: J.ear[s] }, { name: `feel${s}1`, parent: 'head', at: J.feel[s][0] }, { name: `feel${s}2`, parent: `feel${s}1`, at: J.feel[s][1] },
  ]),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
  { name: 'drum', parent: 'body', at: J.drum }, { name: 'bow', parent: 'body', at: J.bow }, ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
  ...BOLTS.map(([at], i) => ({ name: `bolt${i + 1}`, parent: 'root', at, scale: HIDE })),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const { arm, arms } = armPoser(J, {
  raised: [[0.8, -0.55, 0.3], [0.05, -0.55, 0.85]], beat: [[0.62, -0.85, -0.2], [-0.35, -0.95, -0.2]],         // over the drum, and down on its rim
  back: [[0.8, 0.6, -0.3], [0.35, 0.2, 0.95]], up: [[0.85, -0.1, 0.55], [0.3, -0.05, 1]], wide: [[1, -0.05, 0.1], [0.85, -0.2, 0.55]],
  low: [[0.75, -0.1, -0.75], [0.6, -0.5, -0.55]], block: [[0.6, -0.8, 0.15], [-0.35, -0.6, 0.75]], hips: [[0.95, 0.2, -0.45], [-0.55, -0.6, -0.55]],
});

/** The face: 'open' (`blink` 0..1 squashes the eyes shut), 'shut' or 'happy'; the mouth open by `o`. */
function face(kind = 'open', blink = 0, o = 0) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null; const e = line ? HIDE : [1, 1, 1 - 0.75 * blink];
  return {
    eyeL: { s: e }, eyeR: { s: e }, shutL: { s: line === 'shut' ? 1 : HIDE }, shutR: { s: line === 'shut' ? 1 : HIDE }, happyL: { s: line === 'happy' ? 1 : HIDE }, happyR: { s: line === 'happy' ? 1 : HIDE },
    smile: { s: o > 0.15 ? HIDE : 1 }, mouth: { s: o > 0.15 ? [0.75 + 0.3 * o, 1, 0.35 + 0.7 * o] : HIDE },
  };
}
/** Feelers, ears, bow and tail: `g` how lively, `back` how far the feelers are bent back (+) or thrown forward. */
const loose = (u, { g = 1, cycles = 2, back = 0, ear = 0, wag = 7, wags = cycles } = {}) => ({
  ...Object.fromEntries(SIDES.flatMap((s, i) => { const k = i ? -1 : 1; return [
    [`feel${s}1`, { r: [-back + 3 * g * osc(u, cycles, 0.05 + 0.12 * i), 2.4 * k * g * osc(u, cycles, 0.3), 0] }], [`feel${s}2`, { r: [-1.3 * back + 6 * g * osc(u, cycles, -0.1 + 0.12 * i), 4 * k * g * osc(u, cycles, 0.15), 0] }],
    [`ear${s}`, { r: [0, -k * (ear + 2.5 * g * osc(u, cycles, 0.2)), 0] }],
  ]; })),
  bow: { r: [2 * g * osc(u, cycles, 0.4) + 0.4 * back, 0, 3 * g * osc(u, cycles, 0.15)] }, ...wave(tails, u, { cycles: wags, amp: [0, 0, wag], lag: 0.12, grow: 0.3 }),
});
/** The drum struck: `b` 0..1 swells the skin forwards. */
const boom = (b, out = 0) => ({ drum: { p: [0, -0.7 * b - out, 0], s: [1 + 0.06 * b, 1 + 0.22 * b, 1 + 0.06 * b] } });
/** Bolts crackling in turn, `n` flickers a clip, `on` 0..1. Whole flickers, so a loop closes. */
const crackle = (u, on = 1, n = 6, reach = 1) => Object.fromEntries(BOLTS.map((_, i) => { const q = Math.floor(u * n * 2 + i * 0.5) % (n * 2); const lit = on > 0.05 && (q * 5 + i * 3) % 4 === 0; return [`bolt${i + 1}`, { s: lit ? Math.max(HIDE, on * (0.8 + 0.25 * reach)) : HIDE }]; }));

const clips = {
  // it bounces on its heels, fists pumping in turn, to a beat only it can hear
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const b = Math.abs(osc(u, 4)); const look = K(u, [[0, 0], [0.18, 0], [0.26, 13], [0.46, 13], [0.56, -12], [0.8, -12], [0.9, 0]]); const br = osc(u, 4, 0.25);
      return {
        ...stance([0.45 * osc(u, 2), 0, -0.5 + 0.3 * b], [0, 1.3 * osc(u, 2), 0]), body: { r: [0.6 * br, -1.2 * osc(u, 2), 1.4 * osc(u, 2, 0.1)] }, chest: { r: [-0.8 * br, 0, look * 0.12], s: [1 + 0.012 * br, 1 + 0.012 * br, 1] },
        head: { r: [1.2 * br, 2.2 * osc(u, 2, 0.08) + look * 0.2, look] }, ...face('open', blinks(u, [[0.24, 0.28], [0.54, 0.57], [0.59, 0.62]])),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.16 * osc(u, 2)]), ...arm('R', u, [[0, 'guard']], [0, 0, -0.16 * osc(u, 2)]), ...loose(u, { cycles: 4, wags: 2 }), ...boom(0.12 * b), ...crackle(u, win(u, 0.62, 0.8, 0.03), 14),
      };
    },
  },

  // a waddle: stump legs, the belly drum swinging from side to side
  walk: {
    seconds: 0.56,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.54; const A = 2.5; const x = (s === 'L' ? -1 : 1) * 0.9;
        if (v < down) { const q = v / down; return { p: [x, A * (2 * q - 1), 0.5 * smooth((q - 0.75) / 0.25)], r: [-9 * smooth(1 - q / 0.16) + 15 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x * (1 - 0.3 * Math.sin(Math.PI * q)), A * (1 - 2 * smooth(q)), 0.5 * (1 - q) + 1.8 * Math.sin(Math.PI * q)], r: [K(q, [[0, 15], [0.35, 20], [0.8, -8], [1, -9]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([1.0 * osc(u, 1, 0.02), -0.2, -0.5 + 0.45 * osc(u, 2, -0.05)], [2, 5 * osc(u, 1, 0.02), 4 * s], { L: foot('L'), R: foot('R') }), body: { r: [2, -2 * s, -3 * s] }, chest: { r: [2, 0, -5 * s] }, head: { r: [-3 + 2 * osc(u, 2, 0.1), -3 * osc(u, 1, 0.05), 5 * s] }, ...face('open'),
        ...arm('L', u, [[0, 'guard']], [0, -0.45 * s, 0.1 * osc(u, 2)]), ...arm('R', u, [[0, 'guard']], [0, 0.45 * s, 0.1 * osc(u, 2)]), ...loose(u, { g: 2, back: 6, wags: 1, wag: 9 }), drum: { r: [0, 3 * osc(u, 1, -0.1), 0] }, ...crackle(u, 0),
      };
    },
  },

  // fidget: what was that? One ear up, a lean, a narrowed look
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return {
        ...stance([0.7 * on, -0.2 * on, -0.5 - 0.2 * on + 0.15 * osc(u, 2)]), body: { r: [2 * on, 0, 5 * on] }, chest: { r: [2 * on, 0, 6 * on] }, head: { r: [2 * on, 13 * on, 20 * on] }, ...face('open', Math.max(0.35 * win(u, 0.4, 0.74, 0.06), blinks(u, [[0.3, 0.34], [0.86, 0.9]]))),
        ...arms(u, [[0, 'guard'], [0.2, 'hips'], [0.76, 'hips'], [0.96, 'guard']]), ...merge(loose(u, { wag: 8 }), { earR: { r: [0, 20 * on, 0] }, feelL1: { r: [-8 * on, 0, 0] }, feelR1: { r: [-8 * on, 0, 0] } }), ...crackle(u, 0),
      };
    },
  },

  // fidget: a roll on its own belly, faster and faster, then both fists down and a bolt or two
  idle_drumroll: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.1, 1], [0.84, 1], [0.97, 0]]); const slow = win(u, 0.12, 0.42, 0.02); const fast = win(u, 0.42, 0.68, 0.02); const end = win(u, 0.72, 0.86, 0.035);
      const ph = u < 0.42 ? (u - 0.12) / 0.3 * 2 : 2 + (u - 0.42) / 0.26 * 4; const hit = (k) => (slow || fast ? Math.max(0, Math.sin(TAU * (ph + k))) : 0) * Math.max(slow, fast); const l = hit(0); const r = hit(0.5); const b = Math.max(l, r, end);
      const down = (s, x) => { const keys = [[0, 'raised'], [1, 'beat']]; return arm(s, Math.min(1, Math.max(x, end)), keys); };
      const at = (s, x) => (u < 0.12 ? arm(s, u, [[0, 'guard'], [0.1, 'raised']]) : u > 0.88 ? arm(s, u, [[0.88, 'raised'], [0.98, 'guard']]) : down(s, x));
      return {
        ...stance([0.3 * (l - r), 0, -0.5 - 0.5 * on + 0.35 * b]), body: { r: [-2 * on, 0, 2 * (l - r)] }, chest: { r: [2 * on - 5 * end, 0, 3 * (l - r)] }, head: { r: [2 * on - 5 * end, 5 * (l - r), 0] }, ...face(fast > 0.4 || end > 0.3 ? 'happy' : 'open', 0, end > 0.3 ? 0.9 : fast > 0.4 ? 0.4 : 0),
        ...at('L', l), ...at('R', r), ...loose(u, { g: 1 + 0.8 * fast, cycles: 6, wags: 3, wag: 9, ear: 6 * on }), ...boom(b), ...crackle(u, Math.max(end, 0.8 * fast), 14),
      };
    },
  },

  // fidget: the feelers buzz together, spit a spark, and make it jump
  idle_buzz: {
    seconds: 2.2,
    pose: (t, u) => {
      const on = win(u, 0.08, 0.6, 0.1); const q = osc(u, 22) * on; const pop = win(u, 0.56, 0.78, 0.05);
      return {
        ...stance([0.08 * q, 0, -0.5 - 0.6 * on + 0.5 * pop]), body: { r: [0, 0, 0.6 * q] }, chest: { r: [2 * on - 4 * pop, 0, 0] }, head: { r: [6 * on - 9 * pop, 0, 0.8 * q] }, ...face(on > 0.4 && pop < 0.3 ? 'shut' : pop > 0.3 ? 'happy' : 'open', 0, pop > 0.3 ? 0.8 : 0),
        ...arms(u, [[0, 'guard'], [0.14, 'hips'], [0.52, 'hips'], [0.6, 'up'], [0.76, 'up'], [0.96, 'guard']]), ...merge(loose(u, { wag: 6 }), { feelL1: { r: [0, -9 * on, 0] }, feelR1: { r: [0, 9 * on, 0] }, feelL2: { r: [3 * q, -22 * on + 5 * q, 0] }, feelR2: { r: [-3 * q, 22 * on + 5 * q, 0] } }), ...boom(0.6 * pop), ...crackle(u, Math.max(pop, 0.7 * on), 11),
      };
    },
  },

  // battle: it leans right back, belly drawn in, fists behind
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0, 1.7 * w, -0.5 - 0.9 * w], [-7 * w, 0, 0]), body: { r: [-4 * w, 0, 0] }, chest: { r: [7 * w, 0, 0] }, head: { r: [6 * w, 0, 0] }, ...face('open', 0.4 * w), ...arms(u, [[0, 'guard'], [0.85, 'back']]), ...loose(u, { g: 0.4, cycles: 1, back: -10 * w, ear: -8 * w }), drum: { p: [0, 0.8 * w, 0], s: [1 - 0.05 * w, 1 - 0.18 * w, 1 - 0.05 * w] }, ...crackle(u, w, 2) }; },
  },

  // battle: the belly bump: the whole imp behind its drum; it booms at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const h = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const p = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.36, 0.14) + win(u, 0.66, 0.98, 0.14); const b = win(u, 0.32, 0.62, 0.07);
      const f = { p: [0, -2.4 * step, 1.3 * air], r: [-8 * air, 0, 0] };
      return {
        ...stance([0, 1.7 * p - 3.2 * h, -0.5 - 0.9 * p + 0.9 * air - 0.3 * h], [-7 * p - 11 * h, 0, 0], { L: f, R: f }), body: { r: [-4 * p - 7 * h, 0, 0] }, chest: { r: [7 * p + 9 * h, 0, 0] }, head: { r: [6 * p + 7 * h, 0, 0] }, ...face(h > 0.5 ? 'happy' : 'open', 0.3, h),
        ...arms(u, [[0, 'back'], [0.12, 'back'], [0.4, 'wide'], [0.62, 'wide'], [1, 'guard']]), ...loose(u, { g: 0.6, cycles: 1, back: 20 * h - 10 * p, ear: 12 * h }), ...boom(b * 1.3, 0.8 * h), ...crackle(u, b, 3, 1.6),
      };
    },
  },

  // battle: hit: eyes screwed shut, feelers whipping
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stance([0.5 * sh, 1.2 * k, -0.5 - 0.7 * k], [-4 * k, 0, 2 * sh]), body: { r: [-7 * k, 3 * sh, 0] }, chest: { r: [-4 * k, 0, 4 * sh] }, head: { r: [-11 * k, 7 * sh, 6 * sh + 5 * k] }, ...face(u > 0.06 ? 'shut' : 'open', 0, 0.8 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]), ...loose(u, { back: -18 * k, ear: 9 * k, g: 2 }), drum: { r: [5 * sh, 6 * sh, 0] }, ...crackle(u, 0) }; },
  },

  // battle: a smaller blow, rung off the drum
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 0.9 * k, -0.5 - 0.7 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [5 * k, 0, 4 * k] }, ...face(k > 0.4 ? 'shut' : 'open'), ...arms(k, [[0, 'guard'], [1, 'block']]), ...loose(u, { cycles: 1, back: -7 * k, ear: -6 * k }), ...boom(0.5 * win(u, 0.1, 0.5, 0.1)), ...crackle(u, 0) }; },
  },

  // battle: knocked out: it reels and sinks down behind its drum, feelers drooping
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.9 * sway, 0.9 * j + 0.5 * d, -0.5 - 1.9 * d], [2 * d, 4 * sway - 4 * d, 0], { L: { p: [0.8 * d, -0.6 * d, 0], r: [0, 0, 12 * d] }, R: { p: [-0.8 * d, -0.4 * d, 0], r: [0, 0, -12 * d] } }), body: { r: [-6 * j + 4 * d, 0, 0] }, chest: { r: [-5 * j + 6 * d, -4 * d, 4 * sway] }, head: { r: [-10 * j + 9 * d, 15 * d, 6 * sway] },
        ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * j), ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'low']]), ...loose(u, { g: 1 - d, back: -10 * j - 26 * d, ear: -18 * d, wag: 5 * (1 - d) }), ...crackle(u, u < 0.4 ? 0.8 : 0, 5),
      };
    },
  },

  // battle / evolution: a jump for joy, both fists up, thunder all round
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]); const f = (s) => ({ p: [(s === 'L' ? 0.6 : -0.6) * h, -0.4 * h, 3.2 * h], r: [18 * h, 0, 0] });
      return {
        ...stance([0, 0, -0.5 - 0.8 * g + 3.7 * h], [0, 4 * osc(u, 1), 0], { L: f('L'), R: f('R') }), body: { r: [3 * g - 4 * k, 0, 0] }, chest: { r: [4 * g - 6 * k, 0, 0] }, head: { r: [5 * g - 7 * k, 6 * osc(u, 2) * k, 0] }, ...face(k > 0.3 ? 'happy' : 'open', 0, k),
        ...arms(u, [[0, 'guard'], [0.14, 'low'], [0.36, 'up'], [0.82, 'up'], [1, 'guard']]), ...loose(u, { g: 1.8, cycles: 3, back: 14 * h - 8 * g, ear: 14 * h, wag: 12 }), ...boom(k * Math.abs(osc(u, 2))), ...crackle(u, k, 6, 1.6),
      };
    },
  },

  // sent out: it drops in behind its drum and pops up with a boom
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.22) / 0.4); const o = win(u, 0.5, 0.98, 0.16); return { ...stance([0, -0.2 * c, -0.5 - 1.8 * c + 0.4 * o]), body: { r: [5 * c - 2 * o, 0, 0], s: [1 + 0.05 * c, 1 + 0.05 * c, 1 - 0.07 * c + 0.03 * o] }, chest: { r: [5 * c - 4 * o, 0, 0] }, head: { r: [5 * c - 6 * o, 0, 0] }, ...face(u < 0.3 ? 'shut' : o > 0.5 ? 'happy' : 'open', 0, 0.8 * o), ...arms(u, [[0, 'low'], [0.3, 'low'], [0.62, 'up'], [1, 'guard']]), ...loose(u, { g: 1.6, back: 12 * o - 14 * c, ear: 10 * o - 8 * c, wag: 9 }), ...boom(o), ...crackle(u, o, 4) }; },
  },

  // recalled: fists on hips and a proud nod
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...stance([0, 0.2 * k, -0.5 - 0.3 * k]), body: { r: [3 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [8 * k, 0, 0] }, ...face(k > 0.4 ? 'happy' : 'open'), ...arms(u, [[0, 'guard'], [0.5, 'hips']]), ...loose(u, { cycles: 1, back: -6 * k }), ...crackle(u, 0) }; },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

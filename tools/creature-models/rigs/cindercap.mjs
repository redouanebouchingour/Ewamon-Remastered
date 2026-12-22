// Cindercap's rig: the charcoal pup under its great glowing cap. The model is a sculpt (sculpt/cindercap.mjs) with its own skin weights; this
// file has the skeleton (its pivots) and the clips. Feet planted by IK, arms posed by direction: a mild little thing whose hat is a size
// too big: the cap lags behind every move, the flame on its tail stands up whatever the tail does and leans from the wind. The face swaps parts:
// eyes, shut and happy lines, the smile and the open mouth, each on a joint, the ones not in use shrunk away.
import { EYES, J, TAIL_JOINTS } from '../sculpt/cindercap.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';
import { euler, matR, mm, tr } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
  ]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) },
    { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
  ]),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE }, { name: 'cap', parent: 'head', at: J.cap },
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })), { name: 'flame', parent: tails[TAIL_JOINTS - 1], at: J.flame }, { name: 'flame2', parent: 'flame', at: [J.flame[0], J.flame[1], J.flame[2] + 4] },
];

const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** The same, but a foot that tips onto its toes or heel is raised by as much as they swing down, so nothing sinks into the ground. */
function stance(p, r, feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 5.8 : -2.6) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}

/** [upper arm, forearm] directions for the left arm; the right mirrors x. Short arms, a big head: hands stay below the chin or wide of it. */
const ARMS = {
  cocked: [[0.98, 0.1, 0.0], [0.45, -0.6, 0.75]],
  swat: [[0.35, -0.95, -0.2], [-0.45, -1, -0.1]],
  swept: [[0.2, -0.85, -0.5], [-0.75, -0.6, -0.25]],
  up: [[1, -0.25, 0.15], [0.75, -0.3, 0.8]],                 // wide of the cap
  reach: [[0.95, 0.1, -0.35], [0.8, 0.35, 0.3]],
  cross: [[-0.1, -0.95, -0.35], [0.85, -0.6, 0.1]],
  wide: [[1, -0.05, 0.1], [0.9, -0.25, 0.45]],
  low: [[0.75, -0.25, -0.75], [0.35, -0.55, -0.85]],
  block: [[0.7, -0.75, -0.15], [-0.35, -0.7, 0.5]],
  hug: [[0.55, -0.7, -0.5], [-0.75, -0.65, -0.1]],
};
const { arm, arms } = armPoser(J, ARMS);

/** The face: eyes open (`blink` 0..1 squashes them shut), 'shut' or 'happy'; the mouth open by `o`. */
function face(kind = 'open', blink = 0, o = 0) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null; const e = line ? HIDE : [1, 1, 1 - 0.75 * blink];
  return {
    eyeL: { s: e }, eyeR: { s: e }, shutL: { s: line === 'shut' ? 1 : HIDE }, shutR: { s: line === 'shut' ? 1 : HIDE }, happyL: { s: line === 'happy' ? 1 : HIDE }, happyR: { s: line === 'happy' ? 1 : HIDE },
    smile: { s: o > 0.15 ? HIDE : 1 }, mouth: { s: o > 0.15 ? [0.75 + 0.25 * o, 1, 0.4 + 0.65 * o] : HIDE },
  };
}
/** The cap: `nod` tips it forward, `roll` sideways, `hop` lifts it off the head a touch. */
const cap = (nod = 0, roll = 0, hop = 0) => ({ cap: { r: [nod, roll, 0], p: [0, 0, hop] } });
/** What moves by itself: the tail (`lift` raises its root), the cap's own wobble, and the flame: `n` flickers a clip, `k` how high it burns, `lean` how far it streams back. */
function loose(u, { amp = 5, cycles = 1, lift = 0, wob = 1, n = 3, k = 1, lean = 0 } = {}) {
  const f = (p, a) => a * (0.6 * osc(u, n, p) + 0.4 * osc(u, n * 2, p * 1.7 + 0.3)); const S = (x) => Math.max(1e-3, x);
  return merge(wave(tails, u, { cycles, amp: [amp * 0.3, 0, amp], lag: 0.12, grow: 0.25 }), { tail1: { r: [lift, 0, 0] }, tail2: { r: [lift * 0.5, 0, 0] } }, cap(1.1 * wob * osc(u, cycles * 2, 0.1), 1.1 * wob * osc(u, cycles * 2, 0.35)), {
    flame: { s: [S(0.4 + 0.6 * k + f(0.1, 0.05)), S(0.4 + 0.6 * k + f(0.45, 0.05)), S(k * (1 + f(0, 0.11)))], r: [-lean * 0.5 + 3 * osc(u, n, 0.2), 4 * osc(u, n, 0.55), 0] },
    flame2: { s: [1, 1, S(1 + f(0.35, 0.12))], r: [-lean * 0.8 + 4 * osc(u, n, -0.1), 8 * osc(u, n, 0.3), 0] },
  });
}

const clips = {
  // stands there a little shyly, shifting its weight, the cap following a moment later
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.25, 13], [0.46, 13], [0.57, -11], [0.8, -11], [0.92, 0]]); 
      return {
        ...stance([0.4 * osc(u, 1), 0.15 * osc(u, 1, 0.25), -0.2 - 0.18 * osc(u, 2, 0.25)], [0, 0.9 * osc(u, 1), 0]),
        body: { r: [0.6 * br, -0.8 * osc(u, 1), 1.4 * osc(u, 1, 0.1)] }, chest: { r: [-1.2 * osc(u, 2, 0.1), 0, look * 0.12], s: [1 + 0.014 * br, 1 + 0.02 * br, 1] },
        head: { r: [1.4 * osc(u, 2, 0.4), look * 0.25, look] }, ...face('open', blinks(u, [[0.3, 0.34], [0.84, 0.87], [0.89, 0.92]])),
       
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.07 * osc(u, 1, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.1 * osc(u, 1, 0.6)]), ...merge(loose(u, { n: 6 }), cap(0, -look * 0.16)),
      };
    },
  },

  // a determined little waddle-trot, arms out for balance under the cap
  walk: {
    seconds: 0.56,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.54; const A = 2.3; const x = (s === 'L' ? -1 : 1) * 1.6; const y0 = -(s === 'L' ? -0.5 : 0.5);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.4 * smooth((q - 0.75) / 0.25)], r: [-8 * smooth(1 - q / 0.16) + 16 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down);
        return { p: [x * (1 - 0.2 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.4 * (1 - q) + 1.7 * Math.sin(Math.PI * q)], r: [K(q, [[0, 16], [0.35, 22], [0.8, -6], [1, -8]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([0.7 * osc(u, 1, 0.02), -0.2, -0.3 + 0.35 * osc(u, 2, -0.05)], [3, 3.4 * s, 3 * s], { L: foot('L'), R: foot('R') }),
        body: { r: [3, -2.4 * s, -3 * s] }, chest: { r: [2, 0, -5 * s] }, head: { r: [-5 + 1.6 * osc(u, 2, 0.1), 2 * s, 5 * s] }, ...face('open'),
        ...arm('L', u, [[0, 'low']], [0, -0.7 * s - 0.15, 0.25]), ...arm('R', u, [[0, 'low']], [0, 0.7 * s - 0.15, 0.25]), ...merge(loose(u, { cycles: 1, amp: 5, lift: 4, n: 1, lean: 16, wob: 1.8 }), cap(0, -3.5 * s, 0.25 * Math.max(0, osc(u, 2, 0.2)))),
      };
    },
  },

  // fidget: a puzzled look, head tipped to one side, the cap sliding with it
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return {
        ...stance([0.5 * on, -0.2 * on, -0.2 - 0.2 * on + 0.1 * osc(u, 2)]), body: { r: [2 * on, 0, 4 * on] }, chest: { r: [2 * on, 0, 6 * on] }, head: { r: [2 * on, 13 * on, 19 * on] },
        ...face('open', blinks(u, [[0.4, 0.44], [0.47, 0.51], [0.88, 0.92]])),
        ...arms(0, [[0, 'guard']], [0, -0.1 * on, -0.1 * on]), ...loose(u, { amp: 6, cycles: 2 }),
      };
    },
  },

  // fidget: the cap has slipped: a shake of the head from side to side, both hands up to it, and it is straight again
  idle_capshake: {
    seconds: 2.2,
    pose: (t, u) => {
      const on = win(u, 0.08, 0.5, 0.08); const sh = osc(u, 7) * on; const sl = osc(u, 7, -0.16) * on; const fix = win(u, 0.5, 0.86, 0.1); const slip = K(u, [[0, 0], [0.1, 0], [0.46, 1], [0.58, 1], [0.7, 0]]);
      return {
        ...stance([0, 0, -0.2 - 0.3 * on - 0.2 * fix]), body: { r: [0, 0, -4 * sh] }, chest: { r: [-3 * fix, 0, 3 * sl] }, head: { r: [2 * on - 5 * fix, 5 * sh, 17 * sh] }, ...face(on > 0.3 ? 'shut' : fix > 0.6 ? 'happy' : 'open', blinks(u, [[0.88, 0.93]])),
        ...arms(u, [[0, 'guard'], [0.14, 'low'], [0.46, 'low'], [0.6, 'cocked'], [0.74, 'cocked'], [0.94, 'guard']]), ...merge(loose(u, { n: 4, amp: 4, cycles: 2 }), cap(5 * slip, 7 * sl + 9 * slip, 0.3 * Math.abs(sl))),
      };
    },
  },

  // fidget: it turns to the flame on its own tail and warms its hands at it
  idle_warm: {
    seconds: 3.2,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]); const rub = osc(u, 9) * win(u, 0.22, 0.72, 0.06);
      return {
        ...stance([-0.3 * on, 0, -0.2 - 0.3 * on], [0, 0, 5 * on]), body: { r: [2 * on, 0, 8 * on] }, chest: { r: [2 * on, 0, 14 * on] }, head: { r: [2 * on, 5 * on, 18 * on] }, ...face(on > 0.8 && u > 0.34 ? 'happy' : 'open', blinks(u, [[0.12, 0.16]])),
        ...arm('L', on, [[0, 'guard'], [1, 'reach']], [0.05 * rub, 0, 0.05 * rub]), ...arm('R', on, [[0, 'guard'], [1, 'cross']], [-0.05 * rub, 0, -0.05 * rub]),
        ...merge(loose(u, { n: 5, amp: 3 }), cap(0, -2 * on), { tail1: { r: [0, 0, -9 * on] }, tail2: { r: [0, 0, -9 * on] }, tail3: { r: [0, 0, -7 * on] } }),
      };
    },
  },

  // battle: winds up, claws spread, the flame ducking low
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return {
        ...stance([-0.5 * w, 0.8 * w, -0.2 - 0.7 * w], [0, 0, -4 * w]), body: { r: [-1 * w, 0, -10 * w] }, chest: { r: [-2 * w, 0, -17 * w] }, head: { r: [3 * w, 0, 25 * w] }, ...face('open', 0.35 * w),
        ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'block']]), handR: { s: 1 + 0.12 * w }, ...merge(loose(u, { amp: 3, lift: 8 * w, n: 1, k: 1 - 0.3 * w }), cap(-3 * w, 4 * w)),
      };
    },
  },

  // battle: the swat, its whole round weight behind it; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 36 * hit - 27 * pre;
      return {
        ...stance([-0.5 * pre, 0.8 * pre - 2.0 * hit, -0.2 - 0.7 * pre - 0.5 * hit], [6 * hit, 0, 0], { R: { p: [0, -2.4 * step, 1.0 * air], r: [-10 * air, 0, 0] } }),
        body: { r: [5 * hit - pre, 0, 0.35 * tw] }, chest: { r: [4 * hit - 2 * pre, 0, 0.65 * tw] }, head: { r: [-9 * hit + 3 * pre, 0, -0.85 * tw] }, ...face('open', 0.3, hit),
        ...arm('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.36, 'swat'], [0.62, 'swept'], [1, 'guard']]), ...arm('L', u, [[0, 'block'], [0.36, 'wide'], [0.62, 'wide'], [1, 'guard']]), handR: { s: 1 + 0.22 * hit + 0.12 * pre }, ...merge(loose(u, { amp: 3, lift: 8, n: 1, k: 0.7 + 0.8 * hit + 0.3 * u, lean: 24 * hit }), cap(7 * hit - 4 * pre, -5 * hit)),
      };
    },
  },

  // battle: hit: eyes screwed shut, a yelp, hands flung up, the cap jumping
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.4 * sh, 1.0 * k, -0.2 - 0.6 * k], [-4 * k, 0, 2 * sh]), body: { r: [-7 * k, 3 * sh, 0] }, chest: { r: [-5 * k, 0, 4 * sh] }, head: { r: [-10 * k, 7 * sh, 6 * sh + 5 * k] }, ...face(u > 0.06 ? 'shut' : 'open', 0, k * 0.9),
        ...arms(k, [[0, 'guard'], [1, 'wide']]), ...merge(loose(u, { cycles: 2, amp: 4, lift: 6 * k, n: 1, k: 1 - 0.35 * k, lean: -14 * k }), cap(-9 * k, 8 * sh, 0.9 * k)),
      };
    },
  },

  // battle: a smaller blow, ducked under the cap
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return {
        ...stance([0, 0.7 * k, -0.2 - 0.7 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [5 * k, 0, 4 * k] }, ...face(k > 0.4 ? 'shut' : 'open'),
        ...arms(k, [[0, 'guard'], [1, 'block']]), ...merge(loose(u, { amp: 3, lift: 4 * k, n: 1, k: 1 - 0.2 * k }), cap(9 * k)),
      };
    },
  },

  // battle: knocked out: it wobbles, sits down hard and nods off, its flame burning low
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.7 * sway, 0.7 * jolt + 0.6 * d, -0.2 - 2.1 * d], [2 * d, 3 * sway - 3 * d, 0], { L: { p: [0.7 * d, -0.4 * d, 0], r: [0, 0, 10 * d] }, R: { p: [-0.7 * d, -0.2 * d, 0], r: [0, 0, -10 * d] } }),
        body: { r: [-6 * jolt + 4 * d, 0, 0] }, chest: { r: [-5 * jolt + 4 * d, -3 * d, 4 * sway] }, head: { r: [-9 * jolt - 6 * d, 11 * d, 6 * sway] }, ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt),
        ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'low']]), ...merge(loose(u, { cycles: 1, amp: 4 * (1 - d), lift: 11 * d, n: 2, k: 1 - 0.55 * d }), cap(-7 * jolt - 4 * d, 7 * d, 0.6 * jolt)),
      };
    },
  },

  // battle / evolution: a hop of joy, hands in the air, the cap left behind for a moment
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]);
      const f = (s) => ({ p: [s === 'L' ? 0.4 * h : -0.4 * h, -0.5 * h, 3.4 * h], r: [22 * h, 0, 0] });
      return {
        ...stance([0, 0, -0.2 - 0.7 * g + 3.8 * h], [0, 4 * osc(u, 1), 0], { L: f('L'), R: f('R') }), body: { r: [4 * g - 4 * k, 0, 0] }, chest: { r: [4 * g - 6 * k, 0, 0] }, head: { r: [5 * g - 7 * k, 6 * osc(u, 2) * k, 0] }, ...face(k > 0.3 ? 'happy' : 'open', 0, k),
        ...arms(u, [[0, 'guard'], [0.14, 'low'], [0.36, 'up'], [0.82, 'up'], [1, 'guard']]), ...merge(loose(u, { cycles: 3, amp: 7, lift: 8 * k, n: 2, k: 1 + 0.35 * k }), cap(-2 * k, 4 * osc(u, 2) * k, 1.1 * win(u, 0.42, 0.86, 0.14))),
      };
    },
  },

  // sent out: plops down in a crouch and pops up, the cap dropping back on last
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.4); const over = win(u, 0.5, 0.98, 0.16);
      return {
        ...stance([0, -0.2 * c, -0.2 - 1.9 * c + 0.3 * over]), body: { r: [6 * c - 2 * over, 0, 0], s: [1 + 0.04 * c, 1 + 0.04 * c, 1 - 0.06 * c + 0.03 * over] }, chest: { r: [3 * c - 4 * over, 0, 0] }, head: { r: [-10 * c - 5 * over, 0, 0] },
        ...face(u < 0.3 ? 'shut' : 'open', 0, over * 0.8), ...arms(u, [[0, 'low'], [0.3, 'low'], [0.62, 'wide'], [1, 'guard']]), ...merge(loose(u, { cycles: 2, amp: 6, lift: 9 * c, n: 1, k: 0.5 + 0.5 * smooth(u / 0.5) + 0.25 * over }), cap(-4 * over, 0, 1.4 * win(u, 0.24, 0.62, 0.14))),
      };
    },
  },

  // recalled: tips its cap and grins
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return {
        ...stance([0, 0.2 * k, -0.2 - 0.3 * k]), body: { r: [5 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [5 * k, 4 * k, 0] }, ...face(k > 0.4 ? 'happy' : 'open'),
        ...arm('R', u, [[0, 'guard'], [0.5, 'hug']]), ...arm('L', u, [[0, 'guard'], [0.5, 'cocked']]), ...merge(loose(u, { cycles: 2, amp: 4, n: 1 }), cap(9 * k)),
      };
    },
  },
};

// the flame takes back every turn above it, so it keeps burning upwards
const over = Object.fromEntries(joints.map((j) => [j.name, j.parent]));
function upright(pose, n) {
  let M = null; for (let j = over[n]; j; j = over[j]) { const r = pose[j]?.r; if (r) M = M ? mm(matR(r), M) : matR(r); }
  if (M) { const q = (pose[n] ??= {}); q.r = euler(q.r ? mm(tr(M), matR(q.r)) : tr(M)); }
  return pose;
}

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => upright(merge(c.pose(t, u)), 'flame') }])) });

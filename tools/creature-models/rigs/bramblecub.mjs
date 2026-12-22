// Bramblecub's rig: the mossy bear cub. The model is a sculpt (sculpt/bramblecub.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips. Feet planted by IK, arms posed by direction: a very small bear that is sure it is a big one. One
// paw is always up, ready to swat; the leaf ears turn, the twigs wobble, the vine tail bobs its leaf. The face swaps parts: eyes, shut and
// happy lines, the smirk and the open mouth, each on a joint, the ones not in use shrunk away.
import { EYES, J, TAIL_JOINTS } from '../sculpt/bramblecub.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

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
    { name: `ear${s}`, parent: 'head', at: J.ear[s] },
  ]),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE }, { name: 'twigs', parent: 'head', at: J.twigs },
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
];

const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** The same, but a foot that tips onto its toes or heel is raised by as much as they swing down, so nothing sinks into the ground. */
function stance(p, r, feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 6.0 : -3.0) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}

/** [upper arm, forearm] directions for the left arm; the right mirrors x. Short arms, a big head: paws stay below the chin or wide of it. */
const ARMS = {
  cocked: [[0.95, 0.15, 0.15], [0.35, -0.35, 0.95]],
  swat: [[0.35, -0.95, -0.2], [-0.45, -1, -0.1]],
  swept: [[0.2, -0.85, -0.5], [-0.75, -0.6, -0.25]],
  up: [[0.95, -0.2, 0.3], [0.55, -0.2, 0.95]],
  wide: [[1, -0.05, 0.1], [0.9, -0.25, 0.45]],
  low: [[0.75, -0.25, -0.75], [0.35, -0.55, -0.85]],
  down: [[0.8, -0.5, -0.35], [0.3, -0.95, 0.05]],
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
/** Ears: `lift` tips them up, `back` lays them back, `turn` twists them round their own stems. */
const ears = (lift, back = 0, turn = 0) => ({ earL: { r: [-back, -lift, turn] }, earR: { r: [-back, lift, -turn] } });
/** What hangs: the tail with its leaf (`lift` raises its root) and the crown of twigs. */
const loose = (u, { amp = 5, cycles = 1, lift = 0, twig = 1 } = {}) => merge(
  wave(tails, u, { cycles, amp: [amp * 0.35, 0, amp], lag: 0.12, grow: 0.25 }), { tail1: { r: [lift, 0, 0] }, tail2: { r: [lift * 0.5, 0, 0] }, twigs: { r: [1.4 * twig * osc(u, cycles * 2, 0.1), 1.4 * twig * osc(u, cycles * 2, 0.35), 0] } },
);

const clips = {
  // squares up to you: a bouncy weight on short legs, the raised paw twitching
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.25, 13], [0.46, 13], [0.57, -11], [0.8, -11], [0.92, 0]]); const tw = win(u, 0.32, 0.4, 0.03) + win(u, 0.62, 0.7, 0.03);
      return {
        ...stance([0.4 * osc(u, 1), 0.15 * osc(u, 1, 0.25), -0.2 - 0.18 * osc(u, 2, 0.25)], [0, 0.9 * osc(u, 1), 0]),
        body: { r: [0.6 * br, -0.8 * osc(u, 1), 1.4 * osc(u, 1, 0.1)] }, chest: { r: [-1.2 * osc(u, 2, 0.1), 0, look * 0.12], s: [1 + 0.014 * br, 1 + 0.02 * br, 1] },
        head: { r: [1.4 * osc(u, 2, 0.4), look * 0.25, look] }, ...face('open', blinks(u, [[0.3, 0.34], [0.84, 0.87], [0.89, 0.92]])),
        ...merge(ears(2 * osc(u, 2, 0.2)), { earL: { r: [0, -9 * win(u, 0.2, 0.27, 0.025), 0] }, earR: { r: [0, 9 * win(u, 0.52, 0.59, 0.025), 0] } }),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.07 * osc(u, 1, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, -0.12 * tw, 0.1 * osc(u, 1, 0.6)]), handR: { r: [-10 * tw, 0, 0] }, ...loose(u),
      };
    },
  },

  // a determined little waddle-trot, arms pumping, ears flapping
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
        body: { r: [3, -2.4 * s, -3 * s] }, chest: { r: [2, 0, -5 * s] }, head: { r: [-5 + 1.6 * osc(u, 2, 0.1), 2 * s, 5 * s] }, ...face('open'), ...ears(6 * osc(u, 2, 0.1), 6),
        ...arm('L', u, [[0, 'low']], [0, -0.7 * s - 0.15, 0.25]), ...arm('R', u, [[0, 'low']], [0, 0.7 * s - 0.15, 0.25]), ...loose(u, { cycles: 1, amp: 6, lift: 6, twig: 1.6 }),
      };
    },
  },

  // fidget: a puzzled look, head tipped to one side, one leaf ear up
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return {
        ...stance([0.5 * on, -0.2 * on, -0.2 - 0.2 * on + 0.1 * osc(u, 2)]), body: { r: [2 * on, 0, 4 * on] }, chest: { r: [2 * on, 0, 6 * on] }, head: { r: [2 * on, 13 * on, 19 * on] },
        ...face('open', blinks(u, [[0.4, 0.44], [0.47, 0.51], [0.88, 0.92]])), ...merge(ears(2 * osc(u, 2)), { earR: { r: [0, 20 * on, -14 * on] }, earL: { r: [0, 10 * on, 0] } }),
        ...arms(0, [[0, 'guard']], [0, -0.1 * on, -0.1 * on]), ...loose(u, { amp: 6, cycles: 2 }),
      };
    },
  },

  // fidget: three swats at something nobody else can see, a proud chest after the last
  idle_swat: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.1, 1], [0.6, 1], [0.74, 0]]); const proud = win(u, 0.66, 0.94, 0.08); const hit = [0.2, 0.36, 0.52].reduce((a, c) => a + win(u, c - 0.05, c + 0.06, 0.045), 0);
      return {
        ...stance([0.3 * hit, -0.7 * hit, -0.2 - 0.5 * on + 0.3 * proud]), body: { r: [3 * on - 3 * proud, 0, 8 * hit - 4 * on] }, chest: { r: [2 * on - 5 * proud, 0, 15 * hit - 8 * on], s: [1 + 0.03 * proud, 1 + 0.04 * proud, 1] },
        head: { r: [-3 * on - 7 * proud, 0, 10 * on - 17 * hit] }, ...face(proud > 0.5 ? 'happy' : 'open', 0.25 * on, hit > 0.4 ? 0.7 : 0), ...ears(9 * hit + 9 * proud, 8 * on),
        ...arm('R', u, [[0, 'guard'], [0.13, 'cocked'], [0.2, 'swat'], [0.28, 'cocked'], [0.36, 'swat'], [0.44, 'cocked'], [0.52, 'swept'], [0.66, 'low'], [0.84, 'low'], [1, 'guard']]),
        ...arm('L', u, [[0, 'guard'], [0.13, 'block'], [0.56, 'block'], [0.68, 'low'], [0.84, 'low'], [1, 'guard']]), ...loose(u, { amp: 5 + 3 * on, cycles: 2, lift: 8 * proud, twig: 1 + 2 * hit }),
      };
    },
  },

  // fidget: it catches sight of its own leaf waving behind it, and wags it faster
  idle_tail: {
    seconds: 2.8,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.18, 1], [0.7, 1], [0.9, 0]]); const wag = win(u, 0.28, 0.74, 0.1);
      return {
        ...stance([-0.4 * look, 0, -0.2 - 0.2 * look], [0, 0, 5 * look]), body: { r: [0, 0, 7 * look + 2.5 * osc(u, 6) * wag] }, chest: { r: [-1 * look, 0, 13 * look] }, head: { r: [-4 * look, 5 * look, 28 * look] },
        ...face(wag > 0.6 ? 'happy' : 'open', blinks(u, [[0.2, 0.24], [0.86, 0.9]]), wag > 0.6 ? 0.6 : 0), ...ears(8 * wag * Math.abs(osc(u, 3)), 0, 6 * look),
        ...arm('L', u, [[0, 'guard']], [0, 0.3 * look, 0.1 * look]), ...arm('R', u, [[0, 'guard']], [0, 0, -0.15 * look]), ...loose(u, { amp: 4 + 6 * wag, cycles: 6, lift: 8 * look }),
      };
    },
  },

  // battle: winds the paw right up behind its ear
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return {
        ...stance([-0.5 * w, 0.8 * w, -0.2 - 0.7 * w], [0, 0, -4 * w]), body: { r: [-1 * w, 0, -10 * w] }, chest: { r: [-2 * w, 0, -17 * w] }, head: { r: [3 * w, 0, 25 * w] }, ...face('open', 0.35 * w), ...ears(-4 * w, 14 * w),
        ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'block']]), handR: { s: 1 + 0.12 * w }, ...loose(u, { amp: 3, lift: 14 * w }),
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
        body: { r: [5 * hit - pre, 0, 0.35 * tw] }, chest: { r: [4 * hit - 2 * pre, 0, 0.65 * tw] }, head: { r: [-9 * hit + 3 * pre, 0, -0.85 * tw] }, ...face('open', 0.3, hit), ...ears(10 * hit, 14),
        ...arm('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.36, 'swat'], [0.62, 'swept'], [1, 'guard']]), ...arm('L', u, [[0, 'block'], [0.36, 'wide'], [0.62, 'wide'], [1, 'guard']]), handR: { s: 1 + 0.22 * hit + 0.12 * pre }, ...loose(u, { amp: 3, lift: 12, twig: 2 }),
      };
    },
  },

  // battle: hit: eyes screwed shut, a yelp, paws and ears flung up
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.4 * sh, 1.0 * k, -0.2 - 0.6 * k], [-4 * k, 0, 2 * sh]), body: { r: [-7 * k, 3 * sh, 0] }, chest: { r: [-5 * k, 0, 4 * sh] }, head: { r: [-10 * k, 7 * sh, 6 * sh + 5 * k] }, ...face(u > 0.06 ? 'shut' : 'open', 0, k * 0.9),
        ...ears(-16 * k, 16 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]), ...merge(loose(u, { cycles: 2, amp: 4, lift: 8 * k }), { twigs: { r: [-9 * k, 8 * sh, 0] } }),
      };
    },
  },

  // battle: a smaller blow, both paws before its nose
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return {
        ...stance([0, 0.7 * k, -0.2 - 0.7 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [5 * k, 0, 4 * k] }, ...face(k > 0.4 ? 'shut' : 'open'), ...ears(-8 * k, 12 * k),
        ...arms(k, [[0, 'guard'], [1, 'block']]), ...loose(u, { amp: 3, lift: 6 * k }),
      };
    },
  },

  // battle: knocked out: it wobbles, sits down hard and nods off, ears hanging
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.7 * sway, 0.7 * jolt + 0.6 * d, -0.2 - 2.1 * d], [2 * d, 3 * sway - 3 * d, 0], { L: { p: [0.7 * d, -0.4 * d, 0], r: [0, 0, 10 * d] }, R: { p: [-0.7 * d, -0.2 * d, 0], r: [0, 0, -10 * d] } }),
        body: { r: [-6 * jolt + 4 * d, 0, 0] }, chest: { r: [-5 * jolt + 4 * d, -3 * d, 4 * sway] }, head: { r: [-9 * jolt - 6 * d, 11 * d, 6 * sway] }, ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt),
        ...ears(-10 * jolt - 24 * d, 8 * jolt), ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'down']]), ...merge(loose(u, { cycles: 1, amp: 4 * (1 - d), lift: 12 * d }), { twigs: { r: [-7 * jolt, 5 * d, 0] }, tail4: { r: [0, 0, -18 * d] } }),
      };
    },
  },

  // battle / evolution: a hop of joy with both paws in the air
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]);
      const f = (s) => ({ p: [s === 'L' ? 0.4 * h : -0.4 * h, -0.5 * h, 3.4 * h], r: [22 * h, 0, 0] });
      return {
        ...stance([0, 0, -0.2 - 0.7 * g + 3.8 * h], [0, 4 * osc(u, 1), 0], { L: f('L'), R: f('R') }), body: { r: [4 * g - 4 * k, 0, 0] }, chest: { r: [4 * g - 6 * k, 0, 0] }, head: { r: [5 * g - 7 * k, 6 * osc(u, 2) * k, 0] }, ...face(k > 0.3 ? 'happy' : 'open', 0, k),
        ...ears(16 * h - 6 * g), ...arms(u, [[0, 'guard'], [0.14, 'low'], [0.36, 'up'], [0.82, 'up'], [1, 'guard']]), ...loose(u, { cycles: 3, amp: 8, lift: 12 * k, twig: 2.4 }),
      };
    },
  },

  // sent out: plops down in a crouch and pops up with its paws ready
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.4); const over = win(u, 0.5, 0.98, 0.16);
      return {
        ...stance([0, -0.2 * c, -0.2 - 1.9 * c + 0.3 * over]), body: { r: [6 * c - 2 * over, 0, 0], s: [1 + 0.04 * c, 1 + 0.04 * c, 1 - 0.06 * c + 0.03 * over] }, chest: { r: [3 * c - 4 * over, 0, 0] }, head: { r: [-10 * c - 5 * over, 0, 0] },
        ...face(u < 0.3 ? 'shut' : 'open', 0, over * 0.8), ...ears(12 * over - 12 * c, 6 * c), ...arms(u, [[0, 'low'], [0.3, 'low'], [0.62, 'cocked'], [1, 'guard']]), ...loose(u, { cycles: 2, amp: 6, lift: 10 * c, twig: 2.4 }),
      };
    },
  },

  // recalled: hugs itself and grins
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return {
        ...stance([0, 0.2 * k, -0.2 - 0.3 * k]), body: { r: [5 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [5 * k, 4 * k, 0] }, ...face(k > 0.4 ? 'happy' : 'open'), ...ears(-5 * k),
        ...arms(u, [[0, 'guard'], [0.5, 'hug']]), ...loose(u, { cycles: 2, amp: 5 }),
      };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

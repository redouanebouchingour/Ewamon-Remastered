// Pebfist's rig: the very small, very cross boxer. The model is a sculpt (sculpt/pebfist.mjs) with its own weights; the pivots come from it.
// Feet planted by IK, arms by direction. It never stands still: it bobs on bent knees, gloves working, chin down behind them. The face swaps
// parts: glaring eyes, shut and happy lines, the frown, the grin and the open mouth, the ones not in use shrunk away. It keeps the old rig's
// fidgets, the bump of the gloves and the jab at nobody.
import { EYES, J } from '../sculpt/pebfist.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
  { name: 'frown', parent: 'head', at: J.mouth }, { name: 'grin', parent: 'head', at: J.mouth, scale: HIDE }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
];

const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** A foot that tips is raised by as much as its toes or heel swing down. */
function stance(p, r, feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 5.4 : -2.6) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const { arm, arms } = armPoser(J, {
  high: [[0.85, -0.2, -0.6], [0.15, -0.55, 0.95]],
  cocked: [[0.75, 0.65, -0.3], [0.5, -0.45, 0.75]],
  punch: [[0.35, -1, 0.05], [-0.2, -1, 0.05]],
  hook: [[0.6, -0.85, 0.1], [-0.7, -0.75, 0.1]],
  jab: [[0.35, -1, 0.1], [-0.15, -1, 0.15]],
  block: [[0.65, -0.75, -0.35], [-0.35, -0.55, 0.95]],
  bump: [[0.8, -0.55, -0.45], [-0.75, -0.8, 0.35]],
  open: [[0.9, -0.3, -0.45], [0.4, -0.9, 0.35]],
  wide: [[1, -0.05, 0.05], [0.8, -0.4, 0.5]],
  up: [[0.9, -0.15, 0.55], [0.35, -0.15, 1]],
  low: [[0.75, -0.2, -0.85], [0.5, -0.65, -0.55]],
});

/** The face: eyes open (`blink` 0..1 squashes them), 'shut' or 'happy'; the mouth open by `o`, a grin with `grin`. */
function face(kind = 'open', blink = 0, o = 0, grin = false) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null; const e = line ? HIDE : [1, 1, 1 - 0.75 * blink]; const op = o > 0.12;
  return {
    eyeL: { s: e }, eyeR: { s: e }, shutL: { s: line === 'shut' ? 1 : HIDE }, shutR: { s: line === 'shut' ? 1 : HIDE }, happyL: { s: line === 'happy' ? 1 : HIDE }, happyR: { s: line === 'happy' ? 1 : HIDE },
    frown: { s: op || grin ? HIDE : 1 }, grin: { s: grin && !op ? 1 : HIDE }, mouth: { s: op ? [0.6 + 0.4 * o, 1, 0.3 + 0.75 * o] : HIDE },
  };
}

const clips = {
  // bobbing in the guard, twice a breath; the gloves circle, the glare never leaves you
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const bob = osc(u, 4); const sw = osc(u, 2); const look = K(u, [[0, 0], [0.2, 0], [0.28, 10], [0.46, 10], [0.56, -10], [0.8, -10], [0.9, 0]]);
      return {
        ...stance([0.8 * sw, 0, -0.55 - 0.45 * bob], [0, 1.4 * sw, 0]), body: { r: [1.2 * bob, -1.2 * sw, 1.5 * sw] }, chest: { r: [1.0 * osc(u, 4, 0.12), 0, 2.4 * sw + look * 0.1], s: [1 + 0.012 * bob, 1 + 0.014 * bob, 1] }, head: { r: [-1 * bob, -1.6 * sw, look - 2 * sw] },
        ...face('open', blinks(u, [[0.3, 0.33], [0.84, 0.87]])), ...arm('L', 0, [[0, 'guard']], [0.05 * osc(u, 2, 0.1), 0.06 * osc(u, 4, 0.2), 0.09 * osc(u, 4, 0.45)]), ...arm('R', 0, [[0, 'guard']], [-0.05 * osc(u, 2, 0.4), 0.06 * osc(u, 4, 0.6), 0.09 * osc(u, 4, 0.85)]),
      };
    },
  },

  // a stomp of a march behind the gloves, shoulders rolling
  walk: {
    seconds: 0.6,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.55; const A = 3.4; const x = (s === 'L' ? -1 : 1) * 2.8; const y0 = -(s === 'L' ? -0.6 : 0.6);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.5 * smooth((q - 0.75) / 0.25)], r: [-9 * smooth(1 - q / 0.16) + 18 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x * (1 - 0.15 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.5 * (1 - q) + 2.3 * Math.sin(Math.PI * q)], r: [K(q, [[0, 18], [0.35, 26], [0.8, -8], [1, -9]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22); const c = osc(u, 1, 0);
      return {
        ...stance([0.7 * c, -0.2, -0.5 + 0.45 * osc(u, 2, -0.05)], [2, 2 * c, 4 * s], { L: foot('L'), R: foot('R') }), body: { r: [2, -1 * c, -4 * s] }, chest: { r: [2, 0, -8 * s] }, head: { r: [-3 + 1.4 * osc(u, 2, 0.1), -1 * c, 8 * s] }, ...face('open'),
        ...arm('L', 0, [[0, 'guard']], [0, -0.3 * s, 0.07 * osc(u, 2, 0.2)]), ...arm('R', 0, [[0, 'guard']], [0, 0.3 * s, 0.07 * osc(u, 2, 0.2)]),
      };
    },
  },

  // fidget: you looking at me? It leans in, one glove lowered
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); const nod = win(u, 0.4, 0.5, 0.04) + win(u, 0.56, 0.66, 0.04);
      return { ...stance([0.9 * on, -1.0 * on, -0.6 - 0.5 * on + 0.12 * osc(u, 4)]), body: { r: [4 * on, 0, 5 * on] }, chest: { r: [4 * on, 0, 7 * on] }, head: { r: [-6 * on - 4 * nod, 8 * on, 16 * on] }, ...face('open', 0.35 * win(u, 0.34, 0.72, 0.05)), ...arm('L', on, [[0, 'guard'], [1, 'open']]), ...arm('R', on, [[0, 'guard'], [1, 'high']]) };
    },
  },

  // fidget: it bumps its gloves together twice, harder the second time, and rolls its neck
  idle_bump: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.12, 1], [0.56, 1], [0.72, 0]]); const hit = win(u, 0.22, 0.28, 0.03) + 1.3 * win(u, 0.4, 0.47, 0.03); const roll = win(u, 0.6, 0.96, 0.08); const a = TAU * smooth((u - 0.6) / 0.36);
      return { ...stance([0, 0, -0.6 - 0.5 * on - 0.2 * hit]), body: { r: [2 * on, 0, 0] }, chest: { r: [3 * on + 2 * hit, 0, 0] }, head: { r: [3 * hit - 7 * roll * Math.cos(a), 9 * roll * Math.sin(a), 0] }, ...face(roll > 0.5 ? 'shut' : 'open', 0, hit > 0.9 ? 0.5 : 0), ...arms(u, [[0, 'guard'], [0.12, 'open'], [0.23, 'bump'], [0.32, 'open'], [0.41, 'bump'], [0.52, 'bump'], [0.72, 'guard']]) };
    },
  },

  // fidget: jab, jab, hook at somebody only it can see, and a grin when he goes down
  idle_jab: {
    seconds: 2.4,
    pose: (t, u) => {
      const j1 = K(u, [[0.1, 0], [0.16, 1], [0.24, 0]]); const j2 = K(u, [[0.26, 0], [0.32, 1], [0.4, 0]]); const h = K(u, [[0.42, 0], [0.52, 1], [0.6, 1], [0.72, 0]]); const won = win(u, 0.66, 0.94, 0.06); const tw = -16 * (j1 + j2) + 26 * h;
      return {
        ...stance([0.2 * tw * 0.05, -0.7 * (j1 + j2 + h), -0.6 - 0.35 * (j1 + j2 + h) + 0.3 * won]), body: { r: [2 * h, 0, 0.35 * tw] }, chest: { r: [2 * h - 4 * won, 0, 0.65 * tw] }, head: { r: [-5 * won, 0, -0.85 * tw] }, ...face(won > 0.5 ? 'happy' : 'open', 0, 0, won > 0.5),
        ...arm('L', u, [[0, 'guard'], [0.1, 'guard'], [0.16, 'jab'], [0.24, 'block'], [0.32, 'jab'], [0.42, 'block'], [0.62, 'block'], [0.74, 'open'], [0.92, 'open'], [1, 'guard']]), ...arm('R', u, [[0, 'guard'], [0.4, 'guard'], [0.45, 'cocked'], [0.53, 'hook'], [0.61, 'hook'], [0.74, 'open'], [0.92, 'open'], [1, 'guard']]),
      };
    },
  },

  // battle: everything it has goes back with the right glove
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([-0.9 * w, 1.2 * w, -0.6 - 1.2 * w], [-2 * w, 0, -6 * w]), body: { r: [0, 0, -11 * w] }, chest: { r: [1 * w, 0, -21 * w] }, head: { r: [2 * w, 0, 33 * w] }, ...face('open', 0.2 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'block']]), handR: { s: 1 + 0.14 * w } };
    },
  },

  // battle: a straight right with a shout; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 42 * hit - 32 * pre;
      return {
        ...stance([-0.9 * pre, 1.2 * pre - 2.8 * hit, -0.6 - 1.2 * pre - 0.6 * hit], [-2 * pre + 5 * hit, 0, 0], { R: { p: [0, -3.6 * step, 1.3 * air], r: [-10 * air, 0, 0] } }), body: { r: [4 * hit, 0, 0.35 * tw] }, chest: { r: [4 * hit, 0, 0.65 * tw] }, head: { r: [2 * pre - 8 * hit, 0, -0.85 * tw] }, ...face('open', 0.1, hit),
        ...arm('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.36, 'punch'], [0.62, 'punch'], [1, 'guard']]), ...arm('L', u, [[0, 'block'], [0.36, 'open'], [0.62, 'open'], [1, 'guard']]), handR: { s: 1 + 0.14 * pre + 0.28 * hit },
      };
    },
  },

  // battle: hit on the chin
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...stance([0.5 * sh, 1.5 * k, -0.6 - 0.6 * k], [-4 * k, 0, 2 * sh]), body: { r: [-6 * k, 3 * sh, 0] }, chest: { r: [-7 * k, 0, 4 * sh] }, head: { r: [-9 * k, 8 * sh, 6 * sh + 7 * k] }, ...face(u > 0.06 ? 'shut' : 'open', 0, 0.85 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]) };
    },
  },

  // battle: a smaller blow, on the gloves
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.0 * k, -0.6 - 1.1 * k]), body: { r: [3 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [5 * k, 0, 4 * k] }, ...face(k > 0.4 ? 'shut' : 'open'), ...arms(k, [[0, 'guard'], [1, 'block']]) };
    },
  },

  // battle: knocked out. Rubber knees, one last swing at the air, and down on them between its gloves
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.22) / 0.5); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const bump = win(u, 0.68, 0.86, 0.06);
      return {
        ...stance([1.0 * sway, 1.0 * jolt + 0.6 * d, -0.6 - 4.6 * d - 0.3 * bump], [-4 * jolt + 2 * d, 3 * sway, 0], { L: { p: [0.8 * d, 1.6 * d, 0.2 * d], r: [8 * d, 0, 8 * d] }, R: { p: [-0.8 * d, 1.8 * d, 0.2 * d], r: [8 * d, 0, -8 * d] } }),
        body: { r: [-5 * jolt + 6 * d, 0, 0] }, chest: { r: [-5 * jolt + 9 * d + 2 * bump, 0, 5 * sway] }, head: { r: [-7 * jolt + 1 * d + 4 * bump, 12 * d, 7 * sway + 5 * d] }, ...face(u > 0.05 ? 'shut' : 'open', 0, Math.max(0.8 * jolt, 0.3 * d)), ...arm('L', u, [[0, 'guard'], [0.14, 'wide'], [0.7, 'low']], [0.1 * d, 0, 0.2 * d]), ...arm('R', u, [[0, 'guard'], [0.14, 'wide'], [0.34, 'hook'], [0.72, 'low']], [-0.1 * d, 0, 0.12 * d]),
      };
    },
  },

  // battle / evolution: the winner, both gloves up, bouncing
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]);
      const f = (s) => ({ p: [s === 'L' ? -0.8 * h : 0.8 * h, -0.4 * h, 3.4 * h], r: [20 * h, 0, 0] });
      return { ...stance([0, 0, -0.6 - 0.9 * g + 4.0 * h], [0, 4 * osc(u, 1), 0], { L: f('L'), R: f('R') }), body: { r: [3 * g - 3 * k, 0, 0] }, chest: { r: [3 * g - 6 * k, 0, 0] }, head: { r: [3 * g - 5 * k, 7 * osc(u, 2) * k, 0] }, ...face(k > 0.3 ? 'happy' : 'open', 0, k), ...arms(u, [[0, 'guard'], [0.14, 'open'], [0.36, 'up'], [0.82, 'up'], [1, 'guard']]) };
    },
  },

  // sent out: it lands in a crouch, punches its gloves together and comes up
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.4); const over = win(u, 0.5, 0.98, 0.16);
      return { ...stance([0, -0.2 * c, -0.6 - 2.4 * c + 0.4 * over]), body: { r: [6 * c, 0, 0] }, chest: { r: [8 * c - 3 * over, 0, 0] }, head: { r: [-6 * c - 3 * over, 0, 0] }, ...face(u < 0.24 ? 'shut' : 'open', 0, 0.8 * over), ...arms(u, [[0, 'low'], [0.2, 'low'], [0.42, 'bump'], [0.6, 'bump'], [1, 'guard']], [0, 0, 0.2 * c]) };
    },
  },

  // recalled: gloves together, a curt bow
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = smooth(u / 0.6);
      return { ...stance([0, 0.2 * k, -0.6 + 0.2 * k]), body: { r: [4 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, head: { r: [4 * k, 0, 0] }, ...face(k > 0.45 ? 'shut' : 'open'), ...arms(k, [[0, 'guard'], [1, 'bump']]) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

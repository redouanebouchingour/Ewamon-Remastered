// Geoboxer's rig: the boxer whose fists turned to boulders. The model is a sculpt (sculpt/geoboxer.mjs) with its own weights; the pivots come
// from it. Feet planted by IK, arms by direction (`striker`): a pose is [upper arm, forearm, where the knuckles point, which way the thumb
// is up]. Pebfist's crouch and Pebfist's temper, but the bounce is gone: this one rolls its weight, and when a fist lands the whole body has
// gone with it. The eyes shut to a line, the gritted teeth give way to a roar. It keeps the old rig's fidgets, the stomp and the flex.
import { EYES, FIST, J } from '../sculpt/geoboxer.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { planted, striker } from './lib/kit.mjs';
import { euler, sub, unit } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
  { name: 'grit', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
];

const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** A foot that tips is raised by as much as its toes or heel swing down. */
function stance(p, r, feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 6.4 : -3.2) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}

const REST = Object.fromEntries(SIDES.map((s) => [s, [unit(sub(J.elbow[s], J.shoulder[s])), unit(sub(J.wrist[s], J.elbow[s])), FIST[s][1], [0, 0, 1]]]));
const POSES = {
  high: [[0.85, -0.2, -0.5], [-0.1, -0.5, 1], [-0.5, -1, 0.1], [0, 0, 1]],
  cocked: [[0.75, 0.7, -0.3], [0.55, -0.35, 0.8], [-0.2, -1, 0.15], [0.1, 0, 1]],
  punch: [[0.4, -1, 0.0], [-0.15, -1, 0.0], [-0.12, -1, -0.02], [0.35, 0, 1]],
  smash: [[0.45, -0.95, -0.15], [-0.1, -0.95, -0.4], [-0.1, -0.95, -0.4], [0.35, -0.3, 1]],
  block: [[0.7, -0.75, -0.3], [-0.45, -0.55, 0.95], [-0.85, -0.6, 0.1], [0, 0, 1]],
  wide: [[1, 0.0, 0.0], [0.85, -0.4, 0.45], [0.2, -1, 0.2], [0, 0.1, 1]],
  open: [[0.9, -0.2, -0.45], [0.5, -0.75, 0.6], [-0.1, -1, 0.1], [0, 0, 1]],
  flex: [[1, 0.0, 0.12], [-0.12, -0.12, 1], [-0.9, -0.45, 0.0], [0, 0, 1]],
  low: [[0.75, -0.2, -0.75], [0.6, -0.7, -0.25], [0.35, -0.95, -0.1], [0, 0, 1]],
  sky: [[0.85, -0.15, 0.6], [0.3, -0.15, 1], [-0.5, -0.9, 0.2], [0, 0, 1]],
  bump: [[0.75, -0.7, -0.35], [-0.95, -0.65, 0.2], [-0.95, -0.35, 0.05], [0, 0, 1]],
};
const mir = (l) => l.map(([x, y, z]) => [-x, y, z]);
const strike = striker(J, REST, { L: { guard: REST.L, ...POSES }, R: { guard: REST.R, ...Object.fromEntries(Object.entries(POSES).map(([k, v]) => [k, mir(v)])) } });
const both = (u, r, l = r, sway = [0, 0, 0]) => ({ ...strike('R', u, r, [-sway[0], sway[1], sway[2]]), ...strike('L', u, l, sway) });

/** The face: `shut` 0..1 narrows the eyes to a line; `o` opens the gritted teeth into a roar. */
const face = (shut = 0, o = 0) => { const line = shut > 0.75; const e = line ? HIDE : [1, 1, 1 - 0.75 * shut]; const l = line ? 1 : HIDE; const op = o > 0.15; return { eyeL: { s: e }, eyeR: { s: e }, shutL: { s: l }, shutR: { s: l }, grit: { s: op ? HIDE : 1 }, mouth: { s: op ? [0.75 + 0.3 * o, 1, 0.35 + 0.75 * o] : HIDE } }; };

const clips = {
  // the guard, rolling slowly from hip to hip, the boulders rising and sinking out of step
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const sw = osc(u, 1); const look = K(u, [[0, 0], [0.18, 0], [0.28, 12], [0.47, 12], [0.6, -12], [0.82, -12], [0.94, 0]]);
      return {
        ...stance([0.9 * sw, 0, -0.5 - 0.35 * osc(u, 2, 0.25)], [0, 1.2 * sw, 0]), body: { r: [0.8 * br, -1.2 * sw, 1.4 * sw] }, chest: { r: [-1.4 * osc(u, 2, 0.1), 0, 2.2 * sw + look * 0.12], s: [1 + 0.013 * br, 1 + 0.018 * br, 1] }, head: { r: [1.2 * osc(u, 2, 0.35), -1 * sw, look - 1.6 * sw] },
        ...face(blinks(u, [[0.33, 0.36], [0.86, 0.89]])), ...strike('L', 0, [[0, 'guard']], [0, 0.04 * osc(u, 2, 0.1), 0.07 * osc(u, 2, 0.3)]), ...strike('R', 0, [[0, 'guard']], [0, 0.04 * osc(u, 2, 0.6), 0.07 * osc(u, 2, 0.8)]),
      };
    },
  },

  // it comes on like a wall, fists up, each step a small stomp
  walk: {
    seconds: 0.76,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.57; const A = 4.2; const x = (s === 'L' ? -1 : 1) * 2.8; const y0 = -(s === 'L' ? -0.8 : 0.8);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.5 * smooth((q - 0.76) / 0.24)], r: [-9 * smooth(1 - q / 0.16) + 17 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x * (1 - 0.15 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.5 * (1 - q) + 2.5 * Math.sin(Math.PI * q)], r: [K(q, [[0, 17], [0.35, 25], [0.8, -8], [1, -9]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22); const c = osc(u, 1, 0);
      return {
        ...stance([0.9 * c, -0.3, -0.7 + 0.42 * osc(u, 2, -0.05)], [2, 2.4 * c, 4 * s], { L: foot('L'), R: foot('R') }), body: { r: [2, -1.4 * c, -4 * s] }, chest: { r: [2, 0, -8 * s] }, head: { r: [-3 + 1.2 * osc(u, 2, 0.1), -1 * c, 8 * s] }, ...face(0.1),
        ...strike('L', 0, [[0, 'guard']], [0, -0.22 * s, 0.05 * osc(u, 2, 0.2)]), ...strike('R', 0, [[0, 'guard']], [0, 0.22 * s, 0.05 * osc(u, 2, 0.2)]),
      };
    },
  },

  // fidget: it drops one fist and leans over it at you
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return { ...stance([1.0 * on, -0.8 * on, -0.5 - 0.7 * on + 0.12 * osc(u, 2)]), body: { r: [3 * on, 0, 5 * on] }, chest: { r: [3 * on, 0, 8 * on] }, head: { r: [-3 * on, 6 * on, 17 * on] }, ...face(0.45 * win(u, 0.34, 0.74, 0.06) + blinks(u, [[0.86, 0.9]])), ...strike('L', on, [[0, 'guard'], [1, 'open']], [0, 0, -0.1 * on]), ...strike('R', on, [[0, 'guard'], [1, 'high']]) };
    },
  },

  // fidget: a stomp, the way wrestlers do, slow up, hard down, and the ground answers
  idle_stomp: {
    seconds: 2.4,
    pose: (t, u) => {
      const lift = K(u, [[0.08, 0], [0.34, 1], [0.44, 1], [0.5, 0]]); const thud = win(u, 0.5, 0.7, 0.03); const sh = Math.sin(TAU * 10 * u) * win(u, 0.5, 0.74, 0.04);
      return {
        ...stance([-2.0 * lift, 0, -0.5 - 1.3 * thud + 0.2 * lift], [0, -7 * lift, 0], { L: { p: [2.6 * lift, -0.4 * lift, 5.4 * lift], r: [-6 * lift, 14 * lift, 0] } }), body: { r: [2 * thud, -2 * lift, 0.8 * sh] }, chest: { r: [3 * thud, 3 * lift, 1.0 * sh] }, head: { r: [-2 * thud, 4 * lift, 1.0 * sh] }, ...face(0, 0.75 * thud),
        ...both(u, [[0, 'guard'], [0.32, 'wide'], [0.44, 'wide'], [0.53, 'open'], [0.74, 'open'], [0.96, 'guard']]),
      };
    },
  },

  // fidget: the flex. Both boulders curled in, chest out, and the snarl for whoever is watching
  idle_flex: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.95, 0]]); const sq = win(u, 0.3, 0.42, 0.05) + win(u, 0.52, 0.66, 0.05); const tr = Math.sin(TAU * 14 * u) * sq;
      return { ...stance([0, 0, -0.5 + 0.4 * on - 0.2 * sq]), body: { r: [-2 * on, 0, 0] }, chest: { r: [-6 * on - 1 * sq, 0, 0.5 * tr], s: [1 + 0.03 * on + 0.015 * sq, 1 + 0.04 * on, 1] }, head: { r: [2 * on, 0, 8 * win(u, 0.28, 0.46, 0.06) - 8 * win(u, 0.5, 0.7, 0.06)] }, ...face(0.3 * on, 0), ...both(on, [[0, 'guard'], [1, 'flex']], undefined, [-0.05 * sq, 0, 0.06 * sq]) };
    },
  },

  // battle: the right boulder goes back until the whole trunk is wound round
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([-1.0 * w, 1.5 * w, -0.5 - 1.6 * w], [-2 * w, 0, -6 * w]), body: { r: [0, 0, -11 * w] }, chest: { r: [0, 0, -22 * w] }, head: { r: [2 * w, 0, 35 * w] }, ...face(0.2 * w), ...both(u, [[0, 'guard'], [0.9, 'cocked']], [[0, 'guard'], [0.9, 'block']]) };
    },
  },

  // battle: the rockfall; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.06, 0], [0.4, 1], [0.64, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.68, 1], [1, 0]]); const air = win(u, 0.02, 0.36, 0.14) + win(u, 0.7, 0.98, 0.14); const tw = 42 * hit - 34 * pre;
      const R = strike('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.36, 'punch'], [0.62, 'smash'], [1, 'guard']]);
      return {
        ...stance([-1.0 * pre, 1.5 * pre - 3.6 * hit, -0.5 - 1.6 * pre - 1.0 * hit], [-2 * pre + 5 * hit, 0, 0], { R: { p: [0, -4.4 * step, 1.4 * air], r: [-9 * air, 0, 0] } }), body: { r: [4 * hit, 0, 0.35 * tw] }, chest: { r: [4 * hit, 0, 0.65 * tw] }, head: { r: [2 * pre - 7 * hit, 0, -0.85 * tw] }, ...face(0.15, hit),
        ...R, handR: { ...R.handR, s: 1 + 0.18 * hit }, ...strike('L', u, [[0, 'block'], [0.36, 'open'], [0.62, 'open'], [1, 'guard']]),
      };
    },
  },

  // battle: hit. It gives a step and no more
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.26, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...stance([0.5 * sh, 1.7 * k, -0.5 - 0.9 * k], [-4 * k, 0, 2 * sh]), body: { r: [-6 * k, 2 * sh, 0] }, chest: { r: [-7 * k, 0, 4 * sh] }, head: { r: [-7 * k, 7 * sh, 5 * sh + 6 * k] }, ...face(u > 0.06 ? 0.9 : 0, 0.85 * k), ...both(k, [[0, 'guard'], [1, 'wide']]) };
    },
  },

  // battle: a smaller blow, on the backs of the fists
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.3 * k, -0.5 - 1.4 * k]), body: { r: [3 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [4 * k, 0, 4 * k] }, ...face(0.6 * k), ...both(k, [[0, 'guard'], [1, 'block']]) };
    },
  },

  // battle: knocked out. It sways, goes to its knees and props itself on its fists
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.18) / 0.56); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const thud = win(u, 0.68, 0.86, 0.06);
      return {
        ...stance([0.9 * sway, 1.2 * jolt + 0.8 * d, -0.5 - 5.0 * d - 0.3 * thud], [-4 * jolt + 2 * d, 3 * sway, 0], { L: { p: [0.9 * d, 1.6 * d, 0.2 * d], r: [8 * d, 0, 9 * d] }, R: { p: [-0.9 * d, 2.0 * d, 0.2 * d], r: [8 * d, 0, -9 * d] } }),
        body: { r: [-5 * jolt + 6 * d, 0, 0] }, chest: { r: [-5 * jolt + 10 * d + 2 * thud, 0, 4 * sway] }, head: { r: [-6 * jolt + 6 * d + 4 * thud, 9 * d, 6 * sway + 4 * d] }, ...face(u > 0.05 ? 0.95 : 0, Math.max(0.8 * jolt, 0.3 * d)), ...both(u, [[0, 'guard'], [0.14, 'wide'], [0.7, 'low']], undefined, [0.05 * d, 0, 0.12 * d]),
      };
    },
  },

  // battle / evolution: both boulders to the sky and a roar
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.24, 0.12) + win(u, 0.86, 1, 0.08); const k = K(u, [[0.14, 0], [0.34, 1], [0.84, 1], [1, 0]]);
      return { ...stance([0, 0, -0.5 - 1.3 * g + 0.5 * k], [0, 2 * osc(u, 1) * k, 0]), body: { r: [3 * g - 3 * k, 0, 0] }, chest: { r: [4 * g - 8 * k, 0, 0], s: [1 + 0.03 * k, 1 + 0.04 * k, 1] }, head: { r: [3 * g - 4 * k, 0, 4 * osc(u, 2) * k] }, ...face(0.3 * k, k), ...both(u, [[0, 'guard'], [0.14, 'open'], [0.36, 'sky'], [0.84, 'sky'], [1, 'guard']], undefined, [0, 0, 0.06 * osc(u, 3) * k]) };
    },
  },

  // sent out: it lands on its fists, knocks them together and comes up
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.2) / 0.45); const over = win(u, 0.52, 0.98, 0.16);
      return { ...stance([0, 0, -0.5 - 3.2 * c + 0.3 * over]), body: { r: [6 * c, 0, 0] }, chest: { r: [8 * c - 4 * over, 0, 0] }, head: { r: [-3 * c - 2 * over, 0, 0] }, ...face(u < 0.22 ? 0.9 : 0, 0.85 * over), ...both(u, [[0, 'low'], [0.2, 'low'], [0.44, 'bump'], [0.6, 'bump'], [1, 'guard']], undefined, [0, 0, 0.12 * c]) };
    },
  },

  // recalled: fists together, a nod
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = smooth(u / 0.6);
      return { ...stance([0, 0.2 * k, -0.5 + 0.1 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [6 * k, 0, 0] }, ...face(0.95 * k), ...both(k, [[0, 'guard'], [1, 'bump']]) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

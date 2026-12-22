// Raikoni Majin's rig: the cracked thunder oni. The model is a sculpt (sculpt/raikoni_majin.mjs) with its own skin weights; this
// file has the skeleton (its pivots) and the clips. The feet are planted by IK, the huge arms posed by direction. It is modelled
// roaring, so the jaw rests open and shut() closes it. The hair swings in four parts and a beard, the paper streamers and the
// loincloth's flap hang, and the eight drums ride a ring that rolls round behind it, each on a joint of its own so they can beat in turn.
import { DRUMS, HEAD, J } from '../sculpt/raikoni_majin.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';

const SIDES = ['L', 'R'];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
  ]),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head },
  { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [HEAD.pitch, s === 'L' ? -26 : 26, 0] })),
  { name: 'maneT', parent: 'head', at: J.maneT }, ...SIDES.map((s) => ({ name: `mane${s}`, parent: 'head', at: J.maneS[s] })), { name: 'maneB', parent: 'chest', at: J.maneB }, { name: 'beard', parent: 'jaw', at: J.beard },
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
  { name: 'flap', parent: 'body', at: J.flap }, ...SIDES.map((s) => ({ name: `shide${s}`, parent: 'body', at: J.shide[s] })),
  { name: 'ring', parent: 'chest', at: J.ring },
  ...DRUMS.map((at, i) => ({ name: `drum${i + 1}`, parent: 'ring', at })),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const ARMS = {
  chamber: [[0.8, 0.6, -0.35], [0.25, -0.85, 0.05]],
  punch: [[0.25, -1, -0.1], [-0.3, -1, -0.12]],
  block: [[0.7, -0.7, -0.05], [-0.55, -0.55, 0.65]],
  flex: [[1, -0.1, 0.12], [0.3, -0.35, 1]],
  flung: [[1, 0.2, 0.05], [0.8, -0.4, 0.4]],
  low: [[0.6, -0.1, -1], [0.1, -0.6, -0.8]],
  overhead: [[0.75, 0.1, 0.9], [-0.1, -0.1, 1]],
  slam: [[0.5, -0.85, -0.5], [-0.1, -0.85, -0.5]],
  point: [[0.55, -0.95, 0.15], [0.1, -1, 0.1]],
  hip: [[0.85, 0.35, -0.7], [-0.5, -0.8, -0.3]],
};
const { arm, arms } = armPoser(J, ARMS);

/** The jaw, from the roar it is modelled in (0) to shut (1). */
const shut = (k) => ({ jaw: { r: [-23 * k, 0, 0] } });
function windy(u, { g = 1, back = 0, cycles = 2, lift = 0 } = {}) {
  const o = (c, p) => osc(u, c, p);
  return {
    maneT: { r: [2 * g * o(cycles, 0) - back * 0.7 + lift, 1.4 * g * o(cycles, 0.3), 0] }, maneL: { r: [0, -1.6 * g * o(cycles, 0.15) - lift * 0.5, 2 * g * o(cycles, 0.4) + back * 0.6] }, maneR: { r: [0, 1.6 * g * o(cycles, 0.65) + lift * 0.5, -2 * g * o(cycles, 0.9) - back * 0.6] },
    maneB: { r: [back * 0.6 + 1.6 * g * o(cycles, 0.1), 0, 1.3 * g * o(1, 0)] }, beard: { r: [back * 0.5 + 2.6 * g * o(cycles, 0.5), 0, 2 * g * o(1, 0.2)] },
    flap: { r: [back * 0.8 + 2.4 * g * o(cycles, 0.25), 1.5 * g * o(1, 0.3), 0] }, shideL: { r: [back * 1.2 + 4 * g * o(cycles, 0.1), 5 * g * o(cycles, 0.35), 0] }, shideR: { r: [back * 1.2 + 4 * g * o(cycles, 0.6), 5 * g * o(cycles, 0.85), 0] },
  };
}
/** The drum ring: `turn` degrees round (a loop needs a multiple of 45), `beat(i)` how hard drum i is struck, 0..1. */
const ring = (u, { turn = 0, sway = 1, cycles = 2, s = 1, beat = () => 0, z = 0 } = {}) => ({
  ring: { r: [1.4 * sway * osc(u, cycles, 0.2), turn, 1.4 * sway * osc(u, 1, 0.1)], p: [0, 0, 0.3 * sway * osc(u, cycles, 0) + z], s },
  ...Object.fromEntries(DRUMS.map((_, i) => { const b = beat(i); return [`drum${i + 1}`, { s: 1 + 0.2 * b, p: [0, -1.0 * b, 0] }]; })),
});
/** Drums struck one after another, `n` rounds a clip. */
const roll = (u, n, on = 1) => (i) => { const x = (((u * n - i / 8) % 1) + 1) % 1; return on * Math.max(0, 1 - x * 4) ** 1.5; };

const clips = {
  // breathing like a bull: the shoulders heave, the jaw works, the drums murmur one after another
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.27, 12], [0.46, 12], [0.58, -10], [0.8, -10], [0.92, 0]]);
      return {
        ...stance([0.5 * osc(u, 1), 0.2 * osc(u, 1, 0.25), -0.35 - 0.25 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1), 0]), body: { r: [1 + 0.8 * br, -0.7 * osc(u, 1), 1.2 * osc(u, 1, 0.1)] }, chest: { r: [-1.8 * osc(u, 2, 0.1), 0, 1.4 * osc(u, 1, 0.1) + look * 0.12], s: [1 + 0.014 * br, 1 + 0.022 * br, 1] },
        head: { r: [1.8 * osc(u, 2, 0.4), look * 0.25, look] }, ...shut(0.48 + 0.16 * osc(u, 2, 0.45)), ...eyes(blinks(u, [[0.36, 0.39], [0.86, 0.89]])),
        ...arm('L', u, [[0, 'guard']], [0.03 * br, 0, 0.05 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0.03 * br, 0, 0.05 * osc(u, 2, 0.2)]), ...windy(u), ...ring(u, { turn: 45 * smooth(u), beat: roll(u, 2, 0.45) }),
      };
    },
  },

  // a stomp: the whole mass thrown from leg to leg, fists swinging like buckets
  walk: {
    seconds: 0.88,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.58; const A = 3.8; const x = (s === 'L' ? -1 : 1) * 1.1; const y0 = -(s === 'L' ? -0.5 : 0.7);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.5 * smooth((q - 0.78) / 0.22)], r: [-9 * smooth(1 - q / 0.14) + 16 * smooth((q - 0.75) / 0.25), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x * (1 - 0.4 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.5 * (1 - q) + 2.3 * Math.sin(Math.PI * q)], r: [K(q, [[0, 16], [0.35, 24], [0.8, -7], [1, -9]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([1.3 * osc(u, 1, 0.04), -0.3, -0.8 + 0.45 * osc(u, 2, -0.05)], [4, 3.6 * s, 3 * s], { L: foot('L'), R: foot('R') }), body: { r: [4, -2.4 * s, -3 * s] }, chest: { r: [3, -1 * s, -7 * s] }, head: { r: [-7 + 1.6 * osc(u, 2, 0.1), 1.5 * s, 7 * s] }, ...shut(0.42), ...eyes(0.1),
        ...arm('L', u, [[0, 'guard']], [0, -0.42 * s, 0.06 * osc(u, 2, 0.2)]), ...arm('R', u, [[0, 'guard']], [0, 0.42 * s, 0.06 * osc(u, 2, 0.3)]), ...windy(u, { g: 1.4, back: 7 }), ...ring(u, { sway: 2, beat: (i) => (i % 4 === 0 ? 0.5 * Math.max(0, osc(u, 2, 0.3)) : 0) }),
      };
    },
  },

  // fidget: it swings its head round and glowers
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]);
      return {
        ...stance([0.8 * on, -0.3 * on, -0.35 - 0.4 * on + 0.15 * osc(u, 2)]), body: { r: [2 * on, 0, 5 * on] }, chest: { r: [3 * on, 0, 9 * on] }, head: { r: [3 * on, 5 * on, 19 * on] }, ...shut(0.5 + 0.35 * on), ...eyes(0.5 * on * win(u, 0.22, 0.75, 0.08) + blinks(u, [[0.86, 0.9]])),
        ...arms(0, [[0, 'guard']], [0.05 * on, 0.1 * on, 0]), ...windy(u), ...ring(u, { beat: roll(u, 1, 0.4) }),
      };
    },
  },

  // fidget: the drum roll: fists up, it beats time and the thunder runs round the ring twice, faster and faster
  idle_drumroll: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.93, 0]]); const b = osc(u, 10) * win(u, 0.16, 0.76, 0.05); const end = win(u, 0.7, 0.84, 0.04);
      return {
        ...stance([0.25 * b, 0, -0.35 - 0.7 * on + 0.25 * Math.abs(b) + 0.4 * end]), body: { r: [-2 * on, 0, 1.2 * b] }, chest: { r: [-4 * on - 3 * end, 0, 2.6 * b] }, head: { r: [-3 * on - 6 * end, 2 * b, 0] }, ...shut(0.45 - 0.45 * end + 0.1 * b), ...eyes(0.35 * on),
        ...arm('L', u, [[0, 'guard'], [0.16, 'flex'], [0.76, 'flex'], [0.95, 'guard']], [0, 0, 0.16 * b]), ...arm('R', u, [[0, 'guard'], [0.16, 'flex'], [0.76, 'flex'], [0.95, 'guard']], [0, 0, -0.16 * b]),
        ...windy(u, { g: 1.3, cycles: 5, lift: -6 * end }), ...ring(u, { turn: 90 * smooth((u - 0.1) / 0.75), s: 1 + 0.05 * on, sway: 1.5, beat: (i) => Math.max(roll(u, 5, on)(i), end) }),
      };
    },
  },

  // fidget: you. It levels a fist at you, weighs it up, and laughs
  idle_point: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.8, 1], [0.95, 0]]); const h = Math.abs(osc(u, 5)) * win(u, 0.42, 0.8, 0.06);
      return {
        ...stance([0, -0.4 * on, -0.35 - 0.5 * on + 0.35 * h]), body: { r: [2 * on, 0, 6 * on] }, chest: { r: [2 * on - 5 * h, 0, 10 * on] }, head: { r: [3 * on - 7 * h, 5 * on, -9 * on] }, ...shut(0.5 + 0.2 * on - 0.6 * h), ...eyes(0.4 * on + 0.2 * h),
        ...arm('R', u, [[0, 'guard'], [0.2, 'point'], [0.8, 'point'], [0.96, 'guard']], [0, 0, 0.05 * h]), ...arm('L', u, [[0, 'guard'], [0.2, 'hip'], [0.8, 'hip'], [0.96, 'guard']]), ...windy(u, { g: 1.1 }), ...ring(u, { beat: roll(u, 2, 0.6) }),
      };
    },
  },

  // battle: winds right back, the fist behind its shoulder
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([1.0 * w, 1.4 * w, -0.35 - 1.3 * w], [0, 0, -4 * w]), body: { r: [-2 * w, 0, -12 * w] }, chest: { r: [3 * w, 0, -22 * w] }, head: { r: [3 * w, 0, 32 * w] }, ...shut(0.5 + 0.35 * w), ...eyes(0.3 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'chamber']]), ...arm('L', u, [[0, 'guard'], [0.85, 'point']]), ...windy(u, { g: 0.4, cycles: 1, back: -6 * w }), ...ring(u, { cycles: 1, turn: -14 * w }) };
    },
  },

  // battle: the haymaker, roaring; it lands at u = 0.4 and every drum sounds
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 40 * hit - 34 * pre;
      return {
        ...stance([1.0 * pre - 0.5 * hit, 1.4 * pre - 3.0 * hit, -0.35 - 1.3 * pre - 1.1 * hit], [5 * hit, 0, 0], { R: { p: [0, -3.6 * step, 1.2 * air], r: [-9 * air, 0, 0] } }), body: { r: [6 * hit - 2 * pre, 0, 0.35 * tw] }, chest: { r: [6 * hit + 3 * pre, 0, 0.65 * tw] }, head: { r: [-10 * hit + 3 * pre, 0, -0.85 * tw] }, ...shut(0.85 * pre * (1 - hit)), ...eyes(0.2),
        ...arm('R', u, [[0, 'chamber'], [0.08, 'chamber'], [0.38, 'punch'], [0.62, 'punch'], [1, 'guard']]), ...arm('L', u, [[0, 'point'], [0.36, 'chamber'], [0.62, 'chamber'], [1, 'guard']]), handR: { s: 1 + 0.14 * hit }, ...windy(u, { g: 0.5, cycles: 1, back: 16 * hit }), ...ring(u, { cycles: 1, turn: -14 * pre + 16 * hit, beat: () => win(u, 0.34, 0.6, 0.07) }),
      };
    },
  },

  // battle: hit: the head snaps back, the drums rattle out of line
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.5 * sh, 1.6 * k, -0.35 - 1.0 * k], [-3 * k, 0, 2 * sh]), body: { r: [-7 * k, 2 * sh, 0] }, chest: { r: [-7 * k, 0, 4 * sh - 7 * k] }, head: { r: [-14 * k, 5 * sh, 6 * sh + 7 * k] }, ...shut(0.5 - 0.5 * k), ...eyes(u > 0.06 ? 1 : 0), ...arms(k, [[0, 'guard'], [1, 'flung']]), ...windy(u, { back: -11 * k }),
        ...merge(ring(u, { turn: 5 * sh, sway: 2 }), { ring: { r: [-8 * k, 0, 6 * sh] } }, Object.fromEntries(DRUMS.map((_, i) => [`drum${i + 1}`, { p: [0, 0.6 * sh * (i % 2 ? 1 : -1), 0], r: [9 * sh * (i % 3 - 1), 0, 0] }]))),
      };
    },
  },

  // battle: a smaller blow, taken on two forearms like tree trunks
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.2 * k, -0.35 - 1.1 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [7 * k, 0, 0] }, ...shut(0.5 + 0.45 * k), ...eyes(0.7 * k), ...arms(k, [[0, 'guard'], [1, 'block']]), ...windy(u, { g: 0.6, cycles: 1, back: -7 * k }), ...ring(u, { cycles: 1 }) };
    },
  },

  // battle: knocked out: it totters, drops onto its fists, and the ring of drums sags behind it
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([1.0 * sway, 1.2 * jolt + 0.7 * d, -0.35 - 3.2 * d], [2 * d, 3 * sway - 3 * d, 0], { R: { p: [-0.6 * d, 1.4 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.6 * d, -0.6 * d, 0], r: [0, 0, 8 * d] } }), body: { r: [-6 * jolt + 11 * d, 0, 0] }, chest: { r: [-6 * jolt + 15 * d, -3 * d, 4 * sway] }, head: { r: [-13 * jolt + 15 * d, 8 * d, 6 * sway] }, ...shut(0.5 - 0.5 * jolt + 0.15 * d), ...eyes(Math.max(d * 1.6, jolt)),
        ...arms(u, [[0, 'guard'], [0.14, 'flung'], [0.72, 'low']], [0, 0, 0.62 * d]), ...windy(u, { g: 1 - d, back: -8 * jolt + 3 * d }), ...merge(ring(u, { sway: 1 - d }), { ring: { p: [0, 0.6 * d, -4.6 * d], r: [-10 * d, 24 * d, 0] } }),
      };
    },
  },

  // battle / evolution: both fists at the sky, the ring whirling, every drum thundering
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr = Math.sin(TAU * 6 * u) * k;
      return {
        ...stance([0.12 * tr, 0, -0.35 - 1.4 * g - 0.3 * k]), body: { r: [5 * g - 4 * k, 0, 0.6 * tr] }, chest: { r: [8 * g - 9 * k, 0, 0.8 * tr], s: [1 + 0.03 * k, 1 + 0.04 * k, 1] }, head: { r: [8 * g - 12 * k, 0, 1.2 * tr] }, ...shut(0.6 * g + 0.5 * (1 - k) * (1 - g) - 0.12 * k), ...eyes(0.5 * g), ...arms(u, [[0, 'guard'], [0.18, 'low'], [0.36, 'flex'], [0.84, 'flex'], [1, 'guard']]),
        ...windy(u, { g: 1.4, cycles: 3, lift: -10 * k }), ...ring(u, { turn: 180 * smooth((u - 0.15) / 0.8), s: 1 + 0.08 * k, beat: (i) => k * Math.max(0, osc(u, 6, i * 0.5)) }),
      };
    },
  },

  // sent out: comes down on both fists like a thunderclap, and rises
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return {
        ...stance([0, -0.5 * c, -0.35 - 3.0 * c + 0.3 * over]), body: { r: [10 * c - 2 * over, 0, 0] }, chest: { r: [12 * c - 5 * over, 0, 0] }, head: { r: [-3 * c - 5 * over, 0, 0] }, ...shut(0.8 * c + 0.45 * (1 - over) * (1 - c)), ...eyes(u < 0.24 ? 1 : 0), ...arms(u, [[0, 'slam'], [0.3, 'slam'], [0.8, 'guard']]), ...windy(u, { g: 0.8, cycles: 1, back: 5 * c, lift: -9 * c }),
        ...ring(u, { cycles: 1, turn: -90 * c, s: Math.max(1e-3, smooth(u / 0.45) * (1 + 0.06 * over)), beat: () => over * 0.8 }),
      };
    },
  },

  // recalled: fists on hips, a grunt and a nod
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return { ...stance([0, 0.3 * k, -0.35 - 0.4 * k]), body: { r: [5 * k, 0, 0] }, chest: { r: [5 * k, 0, 0] }, head: { r: [11 * k, 0, 0] }, ...shut(0.5 + 0.45 * k), ...eyes(k), ...arms(u, [[0, 'guard'], [0.5, 'hip']]), ...windy(u, { g: 0.5, cycles: 1, back: -3 * k }), ...ring(u, { cycles: 1 }) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

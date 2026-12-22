// Clementar Majin's rig: the orchard keeper turned fiend. The model is a sculpt of its own (sculpt/clementar_majin.mjs) with
// its own skin weights; Clementar itself is still a scad with its own rig (clementar.mjs), which this one never used.
// Feet planted by IK; the arms go through named poses that keep the palms under the fruit; ears, sleeves, the skirt's front
// and back, the sash's two ends and the tail all hang on joints of their own and come after.
import { J, SASH, TAIL_JOINTS, eyeFrame } from '../sculpt/clementar_majin.mjs';
import { K, TAU, both, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler, tr } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head },
  { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: euler(tr(eyeFrame(s))) }, { name: `ear${s}`, parent: 'head', at: J.ear[s] },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `cuff${s}`, parent: `fore${s}`, at: J.cuff[s] },
  ]),
  { name: 'skirtF', parent: 'body', at: J.skirtF }, { name: 'skirtB', parent: 'body', at: J.skirtB },
  ...SASH.flatMap((P, i) => [{ name: `sash${i + 1}a`, parent: 'body', at: P[0] }, { name: `sash${i + 1}b`, parent: `sash${i + 1}a`, at: P[2] }]),
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })),
];

// ---- pieces ---------------------------------------------------------------------------------------------------------------

const GAPE = 21;
const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] for the left arm; 'guard' is the rest: both hands out and up, offering the fruit. */
const { arm, arms } = armPoser(J, {
  cock: [[0.75, 0.55, -0.2], [0.35, -0.3, 1]],
  smash: [[0.35, -0.95, -0.1], [-0.2, -1, 0.1]],
  sky: [[0.85, -0.15, 0.4], [0.3, -0.3, 1]],
  near: [[0.55, -0.55, -0.62], [-0.25, -0.75, 0.75]],   // the fruit under its own nose
  flung: [[0.95, 0.05, 0.05], [0.75, -0.3, 0.6]],
  ward: [[0.62, -0.85, -0.35], [-0.16, -0.85, 0.62]],
  lead: [[0.95, -0.35, -0.3], [0.5, -0.55, 0.75]],
  limp: [[0.7, -0.55, -0.45], [0.35, -0.85, 0.35]],   // sunk, but still under the fruit
});
/** Everything that hangs: `back` streams it behind, `up` lifts the hems, `ear` lays the ears back. */
const cloth = (u, { g = 1, back = 0, up = 0, cycles = 2, ear = 0, tail = 3.4, lift = 0 } = {}) => merge(wave(tails, u, { cycles: Math.max(1, Math.round(cycles / 2)), lag: 0.11, amp: [1.1 * g, 0, tail], grow: 0.2 }), Object.fromEntries(tails.map((n) => [n, { r: [lift, 0, 0] }])), {
  skirtF: { r: [1.8 * g * osc(u, cycles, 0.1) + back * 0.8 - up * 0.6, 1.2 * g * osc(u, cycles, 0.35), 0] }, skirtB: { r: [1.8 * g * osc(u, cycles, 0.3) + back + up, 1.2 * g * osc(u, cycles, 0.6), 0] },
  ...both('cuff', { r: [3 * g * osc(u, cycles, 0.2) + back * 1.2, -3 * g * osc(u, cycles, 0.45) - up, 0] }, { r: [3 * g * osc(u, cycles, 0.7) + back * 1.2, -3 * g * osc(u, cycles, 0.95) - up, 0] }),
  sash1a: { r: [back + 3 * g * osc(u, cycles, 0.05), up + 4 * g * osc(u, cycles, 0.3), 0] }, sash1b: { r: [back + 5 * g * osc(u, cycles, -0.12), up + 7 * g * osc(u, cycles, 0.12), 5 * g * osc(u, cycles, 0.2)] },
  sash2a: { r: [back + 3 * g * osc(u, cycles, 0.45), up * 0.8 + 4 * g * osc(u, cycles, 0.7), 0] }, sash2b: { r: [back + 5 * g * osc(u, cycles, 0.28), up + 7 * g * osc(u, cycles, 0.52), 5 * g * osc(u, cycles, 0.6)] },
  earL: { r: [26 * ear + 1.6 * g * osc(u, cycles, 0.1), 16 * ear + 1.4 * g * osc(u, cycles, 0.4), 0] }, earR: { r: [26 * ear + 1.6 * g * osc(u, cycles, 0.55), -16 * ear - 1.4 * g * osc(u, cycles, 0.85), 0] },
});
const snarl = (u, n, k = 1) => ({ head: { r: [0.4 * k * osc(u, n), 0.6 * k * osc(u, n, 0.4), 0] }, jaw: { r: [1.4 * k * osc(u, n, 0.15), 0, 0] } });

/** How far the ankle must rise for toes that point down by `r` degrees to stay on the ground. */
const rise = (r) => (r > 0 ? 5.0 * Math.sin(r * Math.PI / 180) - 3.0 * (1 - Math.cos(r * Math.PI / 180)) : 0);

// ---- clips ----------------------------------------------------------------------------------------------------------------

const clips = {
  // it sways over bent knees with its harvest held up, weighing one hand against the other, never taking its eyes off you
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.25, 11], [0.45, 11], [0.58, -11], [0.8, -11], [0.92, 0]]); const w = osc(u, 1, 0.05);
      return merge(stance([0.6 * w, 0.2 * osc(u, 1, 0.25), -0.5 - 0.3 * osc(u, 2, 0.25)], [0, 0.9 * w, 0]), cloth(u), snarl(u, 26), {
        body: { r: [1.5 + 0.8 * br, -1.2 * w, 1.4 * osc(u, 1, 0.15)] }, chest: { r: [-1.6 * osc(u, 2, 0.1), 0, 1.6 * osc(u, 1, 0.15) + 0.12 * look], s: [1 + 0.014 * br, 1 + 0.02 * br, 1] },
        head: { r: [2 * osc(u, 2, 0.4), look * 0.35, look] }, jaw: { r: [GAPE + 3 * osc(u, 2, 0.5), 0, 0] }, ...eyes(Math.max(0.08, blinks(u, [[0.36, 0.39], [0.86, 0.89]]))),
        ...arm('L', u, [[0, 'guard']], [0, 0.04 * osc(u, 2, 0.2), 0.1 * w]), ...arm('R', u, [[0, 'guard']], [0, 0.04 * osc(u, 2, 0.3), -0.1 * w]), handL: { r: [2 * osc(u, 2, 0.3), 0, 4 * osc(u, 1, 0.2)] }, handR: { r: [2 * osc(u, 2, 0.45), 0, 4 * osc(u, 1, 0.6)] },
      });
    },
  },

  // a crouching, stalking gait, hips rolling, everything it wears flying behind
  walk: {
    seconds: 0.8,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.56; const A = 4.6; const x = (s === 'L' ? -1 : 1) * 2.6; const y0 = 0.7 - J.ankle[s][1];
        if (v < down) { const q = v / down; const r = -9 * smooth(1 - q / 0.18) + 20 * smooth((q - 0.7) / 0.3); return { p: [x, y0 + A * (2 * q - 1), rise(r)], r: [r, 0, 0] }; }
        const q = (v - down) / (1 - down); const r = K(q, [[0, 20], [0.35, 30], [0.8, -8], [1, -9]]); return { p: [x, y0 + A * (1 - 2 * smooth(q)), rise(r) + 1.5 * Math.sin(Math.PI * q)], r: [r, 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return merge(stance([0.7 * osc(u, 1, 0.02), -0.4, -1.1 + 0.4 * osc(u, 2, -0.05)], [4, 2 * osc(u, 1, 0.02), 4 * s], { L: foot('L'), R: foot('R') }), cloth(u, { g: 1.8, back: 8, ear: 0.45, tail: 6 }), snarl(u, 6, 0.6), {
        body: { r: [6, -1.6 * s, -4 * s] }, chest: { r: [3, 0, -5 * s] }, head: { r: [-9 + 1.5 * osc(u, 2, 0.1), 0, 5 * s] }, jaw: { r: [GAPE - 5, 0, 0] }, ...eyes(0.15),
        ...arm('L', u, [[0, 'guard']], [0, -0.16 * s, 0.09 * osc(u, 2, 0.2)]), ...arm('R', u, [[0, 'guard']], [0, 0.16 * s, 0.09 * osc(u, 2, 0.3)]),
      });
    },
  },

  // fidget: the great ears turn first, one and then the other; the head follows
  idle_look: {
    seconds: 2.7,
    pose: (t, u) => {
      const e = K(u, [[0, 0], [0.08, 1], [0.44, 1], [0.54, -1], [0.82, -1], [0.95, 0]]); const a = K(u, [[0.06, 0], [0.22, 1], [0.48, 1], [0.64, -0.9], [0.82, -0.9], [0.97, 0]]); const on = win(u, 0.03, 0.96, 0.12);
      return merge(stance([0.6 * a, 0, -0.5 - 0.7 * on]), cloth(u, { g: 0.9, ear: -0.12 * on }), {
        earL: { r: [0, 0, 22 * e] }, earR: { r: [0, 0, 22 * e] }, body: { r: [3 * on, 0, 4 * a] }, chest: { r: [2 * on, 0, 7 * a] }, head: { r: [2 * on, 8 * a, 21 * a] }, jaw: { r: [GAPE - 14 * on, 0, 0] }, ...eyes(0.1 + 0.38 * on), ...arms(0, [[0, 'guard']], [0.03 * on, 0, -0.12 * on]),
      });
    },
  },

  // fidget: it bends over the fruit in its right hand and squeezes until the hand shakes, grinning
  idle_crush: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.96, 0]]); const sq = win(u, 0.32, 0.68, 0.08); const q = Math.sin(TAU * 15 * u) * sq;
      return merge(stance([-0.5 * on, 0, -0.5 - 0.8 * on]), cloth(u, { ear: 0.6 * on }), {
        body: { r: [4 * on, 0, -5 * on] }, chest: { r: [5 * on, 0, -9 * on + 0.8 * q] }, head: { r: [10 * on, 6 * on, -17 * on + q] }, jaw: { r: [GAPE - 6 * on + 8 * sq, 0, 0] }, ...eyes(0.08 + 0.4 * on),
        ...arm('R', u, [[0, 'guard'], [0.22, 'near'], [0.76, 'near'], [0.96, 'guard']], [0.03 * q, 0, 0.03 * q]), ...arm('L', u, [[0, 'guard'], [0.24, 'cock'], [0.76, 'cock'], [0.96, 'guard']]), handR: { r: [3 * q, 0, 2 * q], s: 1 - 0.07 * sq },
      });
    },
  },

  // fidget: a slow turn to the one who is watching, ears flattening, lids sinking, the jaw closing tooth on tooth
  idle_glare: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.26, 1], [0.76, 1], [0.95, 0]]); const twitch = win(u, 0.5, 0.58, 0.02);
      return merge(stance([0.5 * on, -0.6 * on, -0.5 - 1.0 * on]), cloth(u, { g: 1 - 0.4 * on, ear: 0.9 * on - 0.2 * twitch, tail: 3.4 + 2 * on }), snarl(u, 20, on), {
        body: { r: [5 * on, 0, 5 * on] }, chest: { r: [5 * on, 0, 8 * on] }, head: { r: [-2 * on, 5 * on, 14 * on + 4 * twitch] }, jaw: { r: [GAPE * (1 - 0.8 * on), 0, 0] }, ...eyes(0.08 + 0.52 * on), ...arms(0, [[0, 'guard']], [0.06 * on, 0.1 * on, -0.1 * on]),
      });
    },
  },

  // battle: it sinks and winds up, the right handful of fruit drawn back over the shoulder
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return merge(stance([-0.8 * w, 1.6 * w, -0.5 - 1.4 * w], [0, 0, -4 * w]), cloth(u, { g: 0.5, cycles: 1, back: -5 * w, ear: 0.8 * w }), {
        body: { r: [-2 * w, 0, -12 * w] }, chest: { r: [2 * w, 0, -18 * w] }, head: { r: [4 * w, 0, 27 * w] }, jaw: { r: [GAPE - 12 * w, 0, 0] }, ...eyes(0.08 + 0.35 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cock']]), ...arm('L', u, [[0, 'guard'], [0.85, 'lead']]),
      });
    },
  },

  // battle: it steps through and smashes the fruit into the foe; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.28, 0]]); const hit = K(u, [[0.06, 0], [0.38, 1], [0.62, 1], [1, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 36 * hit - 30 * pre;
      return merge(stance([-0.8 * pre + 0.4 * hit, 1.6 * pre - 4.0 * hit, -0.5 - 1.4 * pre - 1.7 * hit], [6 * hit, 0, 0], { R: { p: [0, -4.4 * step, 1.2 * air], r: [-9 * air, 0, 0] } }), cloth(u, { g: 0.6, cycles: 1, back: 20 * hit - 5 * pre, ear: 0.9 }), {
        body: { r: [8 * hit - 2 * pre, 0, 0.38 * tw] }, chest: { r: [6 * hit + 2 * pre, 0, 0.62 * tw] }, head: { r: [-11 * hit, 0, -0.85 * tw] }, jaw: { r: [GAPE - 10 * pre + 15 * hit, 0, 0] }, ...eyes(0.3),
        ...arm('R', u, [[0, 'cock'], [0.08, 'cock'], [0.38, 'smash'], [0.62, 'smash'], [1, 'guard']]), ...arm('L', u, [[0, 'lead'], [0.38, 'cock'], [0.62, 'cock'], [1, 'guard']]), handR: { r: [-40 * hit, 0, 0], s: 1 + 0.14 * hit },
      });
    },
  },

  // battle: hit. Snapped back on its heels, the ears flying, the harvest nearly lost
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return merge(stance([0.5 * sh, 2.0 * k, -0.5 - 1.3 * k], [-4 * k, 0, 2 * sh]), cloth(u, { g: 1.8, cycles: 2, back: -14 * k, up: 6 * k, ear: 1.1 * k }), {
        body: { r: [-8 * k, 2 * sh, 0] }, chest: { r: [-8 * k, 0, 5 * sh - 8 * k] }, head: { r: [-15 * k, 7 * sh, 7 * sh + 9 * k] }, jaw: { r: [GAPE + 7 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0), ...arms(k, [[0, 'guard'], [1, 'flung']]),
      });
    },
  },

  // battle: a smaller blow, taken with the forearms crossed before the face
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return merge(stance([0, 1.3 * k, -0.5 - 1.4 * k]), cloth(u, { g: 0.9, cycles: 1, back: -7 * k, ear: 0.8 * k }), { body: { r: [2 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [10 * k, 0, 0] }, jaw: { r: [GAPE - 14 * k, 0, 0] }, ...eyes(0.08 + 0.6 * k), ...arms(k, [[0, 'guard'], [1, 'ward']]) });
    },
  },

  // battle: knocked out. A jolt, the knees go, the arms sink with the fruit, the ears fall
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return merge(stance([0.8 * sway, 1.5 * jolt + 0.8 * d, -0.5 - 3.6 * d], [2 * d, 2 * sway + 2 * d, 0], { L: { p: [0.9 * d, 0.4 * d, 0], r: [0, 0, 8 * d] }, R: { p: [-0.9 * d, -0.4 * d, 0], r: [0, 0, -8 * d] } }), cloth(u, { g: 1 - d, back: -8 * jolt, ear: 1.2 * d, tail: 3 * (1 - d), lift: 1.6 * d }), {
        body: { r: [-6 * jolt + 16 * d, 0, 0] }, chest: { r: [-6 * jolt + 18 * d, 3 * d, 4 * sway] }, head: { r: [-13 * jolt + 18 * d, -8 * d, 6 * sway] }, jaw: { r: [GAPE + 6 * jolt - 8 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)), ...arms(u, [[0, 'guard'], [0.14, 'flung'], [0.74, 'limp']]),
      });
    },
  },

  // battle / evolution: it draws in, then flings the whole harvest up to the sky with a howl
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k;
      return merge(stance([0.13 * q, 0, -0.5 - 1.8 * g + 0.3 * k]), cloth(u, { g: 1.5, cycles: 3, up: 8 * k, ear: 0.5 * g - 0.15 * k, tail: 8, lift: 2 * k }), {
        body: { r: [7 * g - 5 * k, 0, 0.7 * q] }, chest: { r: [9 * g - 12 * k, 0, 0.9 * q], s: [1 + 0.03 * k, 1 + 0.04 * k, 1] }, head: { r: [11 * g - 13 * k, 0, 1.3 * q] }, jaw: { r: [GAPE - 8 * g + 14 * k + 2 * q, 0, 0] }, ...eyes(0.6 * g + 0.08), ...arms(u, [[0, 'guard'], [0.18, 'near'], [0.36, 'sky'], [0.84, 'sky'], [1, 'guard']]),
      });
    },
  },

  // sent out: it drops into a crouch over its fruit and unfolds, ears last
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return merge(stance([0, -0.4 * c, -0.5 - 3.4 * c + 0.3 * over]), cloth(u, { g: 1, cycles: 1, up: 11 * c, ear: 1.1 * c - 0.2 * over, lift: 1.4 * c }), {
        body: { r: [14 * c - 2 * over, 0, 0] }, chest: { r: [13 * c - 4 * over, 0, 0] }, head: { r: [6 * c - 6 * over, 0, 0] }, jaw: { r: [GAPE - 15 * c + 9 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0.08), ...arms(u, [[0, 'near'], [0.3, 'near'], [0.66, 'flung'], [1, 'guard']]),
      });
    },
  },

  // recalled: a mocking bow over the fruit
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return merge(stance([0, 0.5 * k, -0.5 - 0.6 * k]), cloth(u, { g: 0.7, cycles: 1, ear: 0.5 * k }), { body: { r: [9 * k, 0, 0] }, chest: { r: [9 * k, 0, 0] }, head: { r: [9 * k, 0, 0] }, jaw: { r: [GAPE * (1 - 0.7 * k), 0, 0] }, ...eyes(k), ...arms(u, [[0, 'guard'], [0.5, 'near']]) });
    },
  },
};

export default rigDef({ joints, clips });

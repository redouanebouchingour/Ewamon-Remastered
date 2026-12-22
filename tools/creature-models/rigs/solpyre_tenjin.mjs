// Solpyre Tenjin's rig: the phoenix in its heavenly form. The model is a sculpt (sculpt/solpyre_tenjin.mjs) with its own skin
// weights; this file has the skeleton (its pivots) and the clips. It stands with its wings thrown up: each wing is two joints (arm and
// hand), so the flight feathers trail every beat. The feet are planted by IK. The neck, the crown of fire, the tail fan, the
// curls of fire behind it, the wisps under the wings, the halo and the sparks each move on their own joints.
import { HEAD, J } from '../sculpt/solpyre_tenjin.mjs';
import { K, TAU, hash, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { withFly } from './lib/fly.mjs';
import { eyeSlits as eyes, planted } from './lib/pose.mjs';

const SIDES = ['L', 'R'];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
  ]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'neck', parent: 'chest', at: J.neck }, { name: 'head', parent: 'neck', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [HEAD.pitch, s === 'L' ? -18 : 18, 0] })),
  { name: 'crest', parent: 'head', at: J.crest },
  ...SIDES.flatMap((s) => [{ name: `wing${s}`, parent: 'chest', at: J.wing[s] }, { name: `wing2${s}`, parent: `wing${s}`, at: J.wing2[s] }, { name: `wisp${s}`, parent: 'body', at: J.wisp[s] }]),
  { name: 'tail1', parent: 'body', at: J.tail[0] }, { name: 'tail2', parent: 'tail1', at: J.tail[1] }, { name: 'plume1', parent: 'tail2', at: J.plume[0] }, { name: 'plume2', parent: 'plume1', at: J.plume[1] },
  { name: 'halo', parent: 'chest', at: J.halo }, { name: 'spark1', parent: 'root', at: [0, 0, 18] }, { name: 'spark2', parent: 'root', at: [0, 0, 18] },
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));

/**
 * The wings from their raised rest: `low` lowers them (degrees; 45 is level, 95 hangs them at the sides), `bend` folds the hand down
 * and in, `back` sweeps them behind (+) or forward (-), `beat` a flap of that many degrees, the hand behind the arm.
 */
function wings(u, { low = 0, bend = 0, back = 0, beat = 3, cycles = 2, phase = 0, r = {} } = {}) {
  const out = {};
  for (const s of SIDES) {
    const k = s === 'L' ? 1 : -1; const e = r[s] ?? 0; const f = beat * osc(u, cycles, phase); const f2 = beat * osc(u, cycles, phase - 0.13);
    out[`wing${s}`] = { r: [0, k * (low + e - f), k * (back + 0.25 * f)] }; out[`wing2${s}`] = { r: [0, k * (bend - 0.9 * f2), k * (0.6 * back + 0.35 * f2)] };
  }
  return out;
}
/** Fire and light: the crown flickers on `steps` beats, the curls of fire coil, the halo hangs, the sparks drift. */
const blaze = (u, { g = 1, cycles = 2, steps = 24, up = 0, back = 0, halo = 1 } = {}) => {
  const n = Math.floor(u * steps) % steps;
  return {
    crest: { r: [2.5 * g * osc(u, cycles, 0.2) - back * 0.7, 2 * g * osc(u, cycles, 0.45), 0], s: [1 + 0.03 * g * (hash(n * 3.1) - 0.5) + 0.1 * up, 1, 1 + 0.09 * g * (hash(n * 7.7) - 0.5) + 0.26 * up] },
    plume1: { r: [3 * g * osc(u, cycles, 0), 5 * g * osc(u, cycles, 0.3), 3 * g * osc(u, 1, 0.1)] }, plume2: { r: [2 * g * osc(u, cycles, 0.4), 11 * g * osc(u, cycles, 0.12), 0], s: 1 + 0.05 * g * osc(u, cycles, 0.3) },
    wispL: { r: [0, -4 * g * osc(u, cycles, 0.1), 0], p: [0, 0, 0.4 * osc(u, cycles, 0.3)], s: 1 + 0.05 * osc(u, cycles * 2, 0.2) }, wispR: { r: [0, 4 * g * osc(u, cycles, 0.6), 0], p: [0, 0, 0.4 * osc(u, cycles, 0.8)], s: 1 + 0.05 * osc(u, cycles * 2, 0.7) },
    halo: { p: [0, 0, 0.25 * osc(u, 1, 0.1)], r: [1.4 * g * osc(u, 1, 0.3), 5 * osc(u, 1), 0], s: halo }, spark1: { p: [0, 0, 0.8 * osc(u, cycles, 0)], r: [0, 0, 4 * osc(u, 1, 0.2)] }, spark2: { p: [0, 0, 0.8 * osc(u, cycles, 0.5)], r: [0, 0, 4 * osc(u, 1, 0.7)] },
  };
};
const fan = (u, { g = 1, cycles = 2, lift = 0, swing = 0 } = {}) => ({ tail1: { r: [lift + 2 * g * osc(u, cycles, 0.1), 0, swing + 2.5 * g * osc(u, 1, 0)] }, tail2: { r: [lift * 0.7 + 3 * g * osc(u, cycles, -0.05), 0, swing * 0.7 + 3.5 * g * osc(u, 1, -0.12)] } });

const clips = {
  // wings held high, breathing with the fire: quick bird's looks from side to side
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.18, 20], [0.42, 20], [0.46, -4], [0.56, -4], [0.6, -22], [0.84, -22], [0.89, 0]]); const tilt = K(u, [[0, 0], [0.24, 0], [0.28, 9], [0.4, 9], [0.45, 0], [0.66, 0], [0.7, -8], [0.82, -8], [0.88, 0]]);
      return {
        ...stance([0.3 * osc(u, 1), 0.2 * osc(u, 1, 0.25), -0.25 - 0.18 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1), 0]), body: { r: [0.6 * br, 0, 1 * osc(u, 1, 0.1)] }, chest: { r: [-1.2 * osc(u, 2, 0.1), 0, 0], s: [1 + 0.014 * br, 1 + 0.022 * br, 1] }, neck: { r: [1.5 * osc(u, 2, 0.35), 0, look * 0.35] }, head: { r: [-1 * osc(u, 2, 0.35), tilt, look * 0.65] },
        jaw: { r: [0.5, 0, 0] }, ...eyes(blinks(u, [[0.3, 0.33], [0.74, 0.77]])), ...wings(u, { beat: 3.5, low: 3 }), ...fan(u), ...blaze(u, { steps: 48 }),
      };
    },
  },

  // a proud strut: the neck pumping, wings half lowered for balance
  walk: {
    seconds: 0.8,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.56; const A = 3.0; const x = (s === 'L' ? -1 : 1) * 1.4; const y0 = -(s === 'L' ? -0.5 : 0.6);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.6 * smooth((q - 0.76) / 0.24)], r: [-6 * smooth(1 - q / 0.16) + 26 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x, y0 + A * (1 - 2 * smooth(q)), 0.6 * (1 - q) + 2.4 * Math.sin(Math.PI * q)], r: [K(q, [[0, 26], [0.35, 46], [0.8, -4], [1, -6]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22); const pump = osc(u, 2, 0.1);
      return {
        ...stance([0.5 * osc(u, 1, 0.02), 0, -0.55 + 0.3 * osc(u, 2, -0.05)], [2, 1.6 * s, 2 * s], { L: foot('L'), R: foot('R') }), body: { r: [2, 0, -2 * s] }, chest: { r: [0, 0, -2 * s] }, neck: { r: [5 * pump, 0, 1.5 * s] }, head: { r: [-3 - 5 * pump, 0, 1.5 * s] }, jaw: { r: [0.5, 0, 0] }, ...eyes(0.08),
        ...wings(u, { low: 34, bend: 14, back: 14, beat: 5, cycles: 2 }), ...fan(u, { cycles: 2, g: 1.4, lift: 3 }), ...blaze(u, { cycles: 2, steps: 10, back: 9 }),
      };
    },
  },

  // fidget: head right over on one side, one eye on you
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.08, 1], [0.8, 1], [0.9, 0]]); const flip = K(u, [[0, 1], [0.44, 1], [0.5, -1], [1, -1]]);
      return {
        ...stance([0, -0.2 * on, -0.25 - 0.25 * on]), body: { r: [2 * on, 0, 0] }, chest: { r: [1 * on, 0, 5 * on * flip] }, neck: { r: [5 * on, 0, 9 * on * flip] }, head: { r: [2 * on, 21 * on * flip, 13 * on * flip] }, jaw: { r: [0.5, 0, 0] }, ...eyes(blinks(u, [[0.24, 0.28], [0.46, 0.5], [0.7, 0.74]])),
        ...wings(u, { low: 8 * on, beat: 3 }), ...fan(u), ...blaze(u, { steps: 30 }),
      };
    },
  },

  // fidget: two great beats that fan the fire, the crown flaring with each
  idle_blaze: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = win(u, 0.04, 0.94, 0.08); const low = K(u, [[0, 0], [0.12, -8], [0.26, 62], [0.46, -8], [0.6, 62], [0.8, -6], [0.95, 0]]); const lag = K(Math.max(0, u - 0.045), [[0, 0], [0.12, -8], [0.26, 62], [0.46, -8], [0.6, 62], [0.8, -6], [0.95, 0]]); const push = win(u, 0.16, 0.34, 0.07) + win(u, 0.5, 0.68, 0.07);
      return {
        ...stance([0, 0, -0.25 - 0.5 * on + 1.1 * push], [0, 0, 0], {}), body: { r: [-3 * on + 4 * push, 0, 0] }, chest: { r: [-3 * on + 3 * push, 0, 0] }, neck: { r: [-4 * on - 4 * push, 0, 0] }, head: { r: [2 * on - 4 * push, 0, 0] }, jaw: { r: [14 * push + 2 * on, 0, 0] }, ...eyes(0.3 * push),
        ...wings(u, { low, bend: (lag - low) * 0.9 + 6 * push, beat: 0, back: -7 * push }), ...fan(u, { lift: -5 * push, g: 1.4 }), ...blaze(u, { g: 1.5, steps: 36, up: push, halo: 1 + 0.05 * push }),
      };
    },
  },

  // fidget: it folds one wing in and preens under it
  idle_preen: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.8, 1], [0.95, 0]]); const nib = osc(u, 11) * win(u, 0.2, 0.76, 0.05);
      return {
        ...stance([0.3 * on, 0, -0.25 - 0.3 * on]), body: { r: [2 * on, 0, 4 * on] }, chest: { r: [2 * on, 0, 8 * on] }, neck: { r: [15 * on + 1.5 * nib, 6 * on, 34 * on] }, head: { r: [14 * on + 4 * nib, 10 * on, 26 * on] }, jaw: { r: [3 * on + 4 * Math.max(0, nib), 0, 0] }, ...eyes(0.75 * on),
        ...wings(u, { low: 4 * on, beat: 2, r: { L: 24 * on, R: -2 * on } }), ...fan(u, { swing: 4 * on }), ...blaze(u, { g: 0.8, steps: 36 }),
      };
    },
  },

  // battle: crouches, wings swept up and back, beak open
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([0, 1.0 * w, -0.25 - 1.5 * w], [-3 * w, 0, 0]), body: { r: [-3 * w, 0, 0] }, chest: { r: [-3 * w, 0, 0] }, neck: { r: [-9 * w, 0, 0] }, head: { r: [11 * w, 0, 0] }, jaw: { r: [9 * w, 0, 0] }, ...eyes(0.35 * w), ...wings(u, { low: -12 * w, bend: -8 * w, back: 12 * w, beat: 0 }), ...fan(u, { g: 0.4, cycles: 1, lift: -8 * w }), ...blaze(u, { cycles: 1, steps: 6, up: 0.3 * w, back: -5 * w }) };
    },
  },

  // battle: it hurls itself forward, wings slamming down, the beak striking at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const air = K(u, [[0.04, 0], [0.26, 1], [0.5, 0.2], [0.9, 0]]);
      const f = (d) => ({ p: [0, -2.6 * hit + d, 2.6 * air], r: [-24 * air, 0, 0] });
      return {
        ...stance([0, 1.0 * pre - 2.6 * hit, -0.25 - 1.5 * pre + 1.8 * air - 0.5 * hit], [-3 * pre + 9 * hit, 0, 0], { L: f(0), R: f(0.5 * air) }), body: { r: [-3 * pre + 7 * hit, 0, 0] }, chest: { r: [-3 * pre + 5 * hit, 0, 0] }, neck: { r: [-9 * pre + 19 * hit, 0, 0] }, head: { r: [11 * pre - 13 * hit, 0, 0] }, jaw: { r: [9 * pre + 20 * hit, 0, 0] }, ...eyes(0.3),
        ...wings(u, { low: -12 * pre + 56 * hit, bend: -8 * pre + 14 * hit, back: 12 * pre - 12 * hit, beat: 0 }), ...fan(u, { g: 0.5, cycles: 1, lift: 9 * hit }), ...blaze(u, { cycles: 1, steps: 8, up: 0.5 * hit, back: 20 * hit }),
      };
    },
  },

  // battle: hit: head back, wings thrown open, sparks of itself knocked loose
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.4 * sh, 1.4 * k, -0.25 - 0.9 * k], [-5 * k, 0, 2 * sh]), body: { r: [-5 * k, 2 * sh, 0] }, chest: { r: [-4 * k, 0, 3 * sh] }, neck: { r: [-13 * k, 0, 5 * sh] }, head: { r: [-6 * k, 9 * sh, 8 * sh + 6 * k] }, jaw: { r: [22 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0),
        ...wings(u, { low: 24 * k, bend: -10 * k, back: -9 * k, beat: 7, cycles: 2 }), ...fan(u, { lift: -8 * k }), ...blaze(u, { g: 1.6, steps: 9, back: -14 * k, up: -0.5 * k, halo: 1 - 0.06 * k }),
      };
    },
  },

  // battle: a smaller blow, taken behind a wing
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.0 * k, -0.25 - 1.0 * k]), body: { r: [1 * k, 0, 0] }, chest: { r: [2 * k, 0, 0] }, neck: { r: [3 * k, 0, 0] }, head: { r: [13 * k, 0, 6 * k] }, jaw: { r: [0.5, 0, 0] }, ...eyes(0.8 * k), ...wings(u, { low: 34 * k, bend: 12 * k, back: -30 * k, beat: 0 }), ...fan(u, { cycles: 1, lift: -4 * k }), ...blaze(u, { cycles: 1, steps: 6, up: -0.4 * k }) };
    },
  },

  // battle: knocked out: the fire gutters, the wings come down and it folds over its feet
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.6 * sway, 0.8 * jolt + 0.4 * d, -0.25 - 3.0 * d], [-4 * jolt + 8 * d, 2 * sway - 4 * d, 0]), body: { r: [-4 * jolt + 6 * d, 0, 0] }, chest: { r: [6 * d, 0, 3 * sway] }, neck: { r: [-10 * jolt + 26 * d, 0, 5 * sway + 8 * d] }, head: { r: [-6 * jolt + 24 * d, 10 * d, 5 * sway + 6 * d] }, jaw: { r: [18 * jolt + 5 * d, 0, 0] }, ...eyes(Math.max(jolt, d * 1.6)),
        ...wings(u, { low: 12 * jolt + 58 * d, bend: 8 * d, back: 4 * d, beat: 4 * (1 - d), cycles: 2 }), ...fan(u, { g: 1 - d, lift: 5 * d }),
        ...merge(blaze(u, { g: 1 - 0.7 * d, steps: 18, up: -1.6 * d }), { halo: { p: [0, 0, -5.5 * d], r: [-12 * d, 9 * d, 0] }, plume1: { s: 1 - 0.55 * d }, wispL: { s: Math.max(1e-3, 1 - d) }, wispR: { s: Math.max(1e-3, 1 - d) }, spark1: { s: Math.max(1e-3, 1 - d) }, spark2: { s: Math.max(1e-3, 1 - d) } }),
      };
    },
  },

  // battle / evolution: up on its toes, a cry at the sky, the crown a torch
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr = Math.sin(TAU * 6 * u) * k;
      return {
        ...stance([0, 0, -0.25 - 1.3 * g + 0.7 * k]), body: { r: [3 * g - 4 * k, 0, 0.5 * tr] }, chest: { r: [4 * g - 6 * k, 0, 0.7 * tr], s: [1 + 0.03 * k, 1 + 0.04 * k, 1] }, neck: { r: [8 * g - 12 * k, 0, 0] }, head: { r: [8 * g - 12 * k, 0, 1.4 * tr] }, jaw: { r: [26 * k + 2 * tr, 0, 0] }, ...eyes(0.6 * g + 0.25 * k),
        ...wings(u, { low: 58 * g - 8 * k, bend: 14 * g - 6 * k, beat: 6 * k, cycles: 4 }), ...fan(u, { g: 1.5, lift: -6 * k }), ...merge(blaze(u, { g: 1.6, cycles: 3, steps: 12, up: 1.1 * k, halo: 1 + 0.12 * k }), { spark1: { s: 1 + 0.7 * k }, spark2: { s: 1 + 0.7 * k } }),
      };
    },
  },

  // sent out: folded in its own wings, it bursts open
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.2) / 0.45); const over = win(u, 0.5, 0.98, 0.18);
      return {
        ...stance([0, 0, -0.25 - 2.2 * c + 0.4 * over]), body: { r: [5 * c, 0, 0] }, chest: { r: [5 * c - 3 * over, 0, 0] }, neck: { r: [16 * c - 7 * over, 0, 0] }, head: { r: [16 * c - 5 * over, 0, 0] }, jaw: { r: [14 * over, 0, 0] }, ...eyes(u < 0.26 ? 1 : 0), ...wings(u, { low: 84 * c - 8 * over, bend: 14 * c - 5 * over, back: -20 * c, beat: 0 }), ...fan(u, { cycles: 1, lift: 6 * c }),
        ...merge(blaze(u, { g: 1.3, cycles: 1, steps: 12, up: -0.9 * c + 0.8 * over }), { halo: { s: Math.max(1e-3, smooth((u - 0.1) / 0.45) * (1 + 0.1 * over)) }, spark1: { s: 1 + 0.8 * over }, spark2: { s: 1 + 0.8 * over } }),
      };
    },
  },

  // recalled: a deep bow over one swept wing
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return { ...stance([0, 0.3 * k, -0.25 - 0.6 * k]), body: { r: [6 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, neck: { r: [14 * k, 0, 0] }, head: { r: [10 * k, 0, 0] }, jaw: { r: [0.5, 0, 0] }, ...eyes(k), ...wings(u, { low: 50 * k, bend: 12 * k, back: -16 * k, beat: 0 }), ...fan(u, { cycles: 1 }), ...blaze(u, { g: 0.6, cycles: 1, steps: 8, up: -0.3 * k }) };
    },
  },
};

const def = rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });
// free flight, like its base: the raised wings come down to level first, then beat
export default withFly(def, { wingRest: [0, 40, 0], up: 32, down: 30, beats: 2, seconds: 1.2, pitch: 18, tuck: 40, tail: ['tail1', 'tail2', 'plume1', 'plume2'] });

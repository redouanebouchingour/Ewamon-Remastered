// Bankaiser's rig: the reaper in feathers. The model is a sculpt (sculpt/bankaiser.mjs) with its own smooth weights; the pivots come from
// it. Planted feet by IK, arms and scythe posed by direction (`striker`, astaroth.mjs): a pose is [upper arm, forearm, where the crescent's
// upper horn points]; for the bone claw the third is where the fingers point. The mantle hangs in three drops of two links (back, left,
// right) that lag behind every move and flare like wings when it is angry; the hood bristles; five tongues of red fire never rest.
import { BLADE, J } from '../sculpt/bankaiser.mjs';
import { striker } from './astaroth.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { sub, unit } from './lib/limbs.mjs';
import { eyeSlits as eyes, planted } from './lib/pose.mjs';

const SIDES = ['L', 'R'];
const FLAMES = J.flame.length;

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, { name: 'hood', parent: 'head', at: J.hood },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [12, s === 'L' ? -30 : 30, 0] })),
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
  { name: 'blade', parent: 'handR', at: J.grip.R },
  ...['capeB', 'capeL', 'capeR'].flatMap((n) => [{ name: `${n}1`, parent: 'chest', at: J[n][0] }, { name: `${n}2`, parent: `${n}1`, at: J[n][1] }]),
  ...J.flame.map((at, i) => ({ name: `flame${i + 1}`, parent: ['chest', 'chest', 'capeR2', 'capeL2', 'capeB2'][i], at })),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
const REST = Object.fromEntries(SIDES.map((s) => { const f = unit(sub(J.wrist[s], J.elbow[s])); return [s, [unit(sub(J.elbow[s], J.shoulder[s])), f, s === 'R' ? BLADE : f]]; }));
const strike = striker(J, REST, {
  R: {
    guard: REST.R,
    drawn: [[-0.8, 0.45, 0.05], [-0.5, -0.1, 0.85], [0.25, 0.6, 0.75]],     // swung right back
    high: [[-0.65, -0.35, 0.65], [0.05, -0.45, 0.9], [0.45, 0.25, 0.85]],
    reap: [[-0.1, -0.98, -0.1], [0.75, -0.66, 0.0], [0.5, -0.45, 0.72]],    // through and across
    ward: [[-0.35, -0.9, 0.1], [0.55, -0.6, 0.55], [0.35, 0.05, 0.93]],     // the moon before its face
    flung: [[-0.85, 0.15, -0.3], [-0.75, -0.3, 0.35], [-0.6, 0.1, 0.8]],
    limp: [[-0.3, -0.3, -1], [0.0, -0.7, -0.75], [-0.35, 0.3, 0.9]],
    sky: [[-0.7, -0.2, 0.7], [-0.25, -0.15, 1], [0.1, 0.1, 1]],
    plant: [[-0.35, -0.75, -0.55], [0.1, -0.85, 0.35], [0.05, 0.1, 1]],     // stood on the ground before it
  },
  L: {
    guard: REST.L,
    drawn: [[0.75, 0.55, 0.05], [0.6, -0.25, 0.75], [0.3, -0.5, 0.8]],
    rake: [[0.25, -0.95, -0.15], [-0.45, -0.9, -0.1], [-0.4, -0.85, -0.4]],
    reach: [[0.4, -0.9, 0.05], [0.0, -0.98, 0.2], [-0.05, -1, 0.05]],
    ward: [[0.45, -0.9, 0.1], [-0.6, -0.5, 0.65], [-0.5, -0.35, 0.8]],
    flung: [[0.85, 0.15, -0.2], [0.75, -0.35, 0.35], [0.7, -0.4, 0.55]],
    limp: [[0.3, -0.3, -1], [0.0, -0.6, -0.85], [-0.05, -0.4, -1]],
    sky: [[0.8, -0.25, 0.4], [0.35, -0.35, 0.9], [0.2, -0.5, 0.85]],
    study: [[0.4, -0.75, -0.4], [-0.3, -0.75, 0.75], [-0.25, -0.35, 0.95]],  // the claw turned before its eyes
  },
});
const both = (u, r, l, sway) => ({ ...strike('R', u, r, sway), ...strike('L', u, l, sway) });

/** Mantle, hood and fire: `g` strength, `back` streams them behind, `flare` opens the mantle like wings, `bristle` lifts the hood. */
const trail = (u, { g = 1, back = 0, flare = 0, cycles = 2, bristle = 0, fire = 2, burn = 1 } = {}) => ({
  hood: { r: [-bristle + 1.4 * g * osc(u, cycles) + back * 0.3, 0, 1.1 * g * osc(u, cycles, 0.3)] },
  capeB1: { r: [back * 0.5 + flare * 0.45 + 1.2 * g * osc(u, cycles, 0.05), 0, 0.8 * g * osc(u, cycles, 0.2)] }, capeB2: { r: [back * 0.7 + flare * 0.35 + 2.2 * g * osc(u, cycles, -0.12), 0, 1.4 * g * osc(u, cycles, 0.05)] },
  ...Object.fromEntries(SIDES.flatMap((s, i) => { const m = s === 'L' ? 1 : -1; return [
    [`cape${s}1`, { r: [back * 0.4 + 0.9 * g * osc(u, cycles, 0.15 + 0.2 * i), m * (-flare - 1.3 * g * osc(u, cycles, 0.1 + 0.25 * i)), m * back * 0.25] }],
    [`cape${s}2`, { r: [back * 0.5 + 1.3 * g * osc(u, cycles, 0.2 * i), m * (-flare * 0.6 - 2.4 * g * osc(u, cycles, -0.08 + 0.25 * i)), 0] }]]; })),
  ...Object.fromEntries(Array.from({ length: FLAMES }, (_, i) => [`flame${i + 1}`, { r: [back * 0.5 + 6 * osc(u, fire, i * 0.23), 7 * osc(u, fire, 0.3 + i * 0.19), 4 * osc(u, fire, 0.6 + i * 0.27)], s: Math.max(1e-3, burn * (1 + 0.12 * osc(u, fire * 2, i * 0.31))) }])),
});

const clips = {
  // a mountain of feathers breathing; the skull moves before the body does
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.24, 13], [0.5, 13], [0.58, -11], [0.84, -11], [0.93, 0]]);
      return {
        ...stance([0.5 * osc(u, 1), 0, -0.4 - 0.3 * osc(u, 2, 0.25)], [0, 0.5 * osc(u, 1), 0]),
        body: { r: [0.8 * br, -0.6 * osc(u, 1), 1.2 * osc(u, 1, 0.1)] }, chest: { r: [-1.5 * osc(u, 2, 0.08), 0, 1.4 * osc(u, 1, 0.1)], s: [1 + 0.015 * br, 1 + 0.02 * br, 1 + 0.006 * br] },
        head: { r: [1.6 * osc(u, 2, 0.35), look * 0.35, look] }, jaw: { r: [1.5 + 1.5 * osc(u, 2, 0.45), 0, 0] }, ...eyes(blinks(u, [[0.36, 0.39], [0.88, 0.91]])),
        ...both(0, [[0, 'guard']], [[0, 'guard']], [0.02 * osc(u, 1, 0.3), 0, 0.04 * osc(u, 2, 0.2)]), ...trail(u),
      };
    },
  },

  // it does not walk, it advances: the shoulders roll, the mantle drags
  walk: {
    seconds: 0.9,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.6; const A = 4.6; const x = (s === 'L' ? -1 : 1) * 1.8; const y0 = (J.ankle.L[1] + J.ankle.R[1]) / 2 - J.ankle[s][1];
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.7 * smooth((q - 0.8) / 0.2)], r: [-9 * smooth(1 - q / 0.16) + 16 * smooth((q - 0.76) / 0.24), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x * (1 - 0.3 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.7 * (1 - q) + 2.4 * Math.sin(Math.PI * q)], r: [K(q, [[0, 16], [0.4, 26], [0.85, -7], [1, -9]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([0.9 * osc(u, 1, 0.02), -0.4, -0.7 + 0.4 * osc(u, 2, -0.05)], [3, 1.8 * s, 2.5 * s], { L: foot('L'), R: foot('R') }),
        body: { r: [2, -1.4 * s, -3 * s] }, chest: { r: [2, 0, -5 * s] }, head: { r: [-3 + 1.4 * osc(u, 2, 0.1), 0, 6 * s] }, jaw: { r: [3, 0, 0] }, ...eyes(0.1),
        ...strike('R', 0, [[0, 'guard']], [0, 0.14 * s, 0.04 * osc(u, 2, 0.2)]), ...strike('L', 0, [[0, 'guard']], [0, -0.2 * s, 0.05 * osc(u, 2, 0.3)]), ...trail(u, { g: 1.5, back: 8 }),
      };
    },
  },

  // fidget: the skull tilts, birdlike, one way and the other
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.12, 1], [0.8, 1], [0.94, 0]]); const tilt = K(u, [[0.12, 0], [0.2, 1], [0.44, 1], [0.52, -1], [0.78, -1], [0.88, 0]]);
      return {
        ...stance([0.7 * tilt, -0.5 * on, -0.4 - 0.5 * on + 0.15 * osc(u, 2)]), body: { r: [1.5 * on, 0, 3 * tilt] }, chest: { r: [2 * on, 0, 4 * tilt] }, head: { r: [2 * on, 19 * tilt, 12 * tilt] }, jaw: { r: [1 + 5 * win(u, 0.5, 0.6, 0.03), 0, 0] }, ...eyes(0.3 * on),
        ...both(0, [[0, 'guard']], [[0, 'guard']], [0, 0, 0.04 * osc(u, 1)]), ...trail(u, { bristle: 4 * on }),
      };
    },
  },

  // fidget: it plants the crescent and turns its bone claw before its eyes, finger by finger, then snaps it shut
  idle_claw: {
    seconds: 3.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.82, 1], [0.96, 0]]); const snap = win(u, 0.66, 0.8, 0.03); const turn = osc(u, 2) * win(u, 0.2, 0.62, 0.08); const l = strike('L', on, [[0, 'guard'], [1, 'study']]);
      return {
        ...stance([0.4 * on, 0.3 * on, -0.4 - 0.3 * on + 0.15 * osc(u, 2)]), body: { r: [1 * on, 0, 5 * on] }, chest: { r: [2 * on, 0, 5 * on] }, head: { r: [5 * on, 6 * on + 4 * turn, 12 * on - 4 * snap] }, jaw: { r: [2 + 12 * snap, 0, 0] }, ...eyes(0.4 * on * (1 - snap)),
        ...strike('R', on, [[0, 'guard'], [1, 'plant']]), ...l, handL: { r: l.handL.r.map((v, i) => v + [0, 26, 0][i] * turn), s: [1 - 0.12 * snap, 1 - 0.2 * snap, 1 - 0.05 * snap] }, ...trail(u, { bristle: 3 * snap }),
      };
    },
  },

  // fidget: the mantle lifts and shakes out like a great bird's
  idle_ruffle: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.24, 1], [0.7, 1], [0.92, 0]]); const sh = Math.sin(TAU * 9 * u) * win(u, 0.26, 0.72, 0.1);
      return {
        ...stance([0.15 * sh, 0, -0.4 - 0.9 * win(u, 0, 0.3, 0.12) + 0.6 * on]), body: { r: [-3 * on, 0, 1.2 * sh] }, chest: { r: [-5 * on, 0, 2.2 * sh] }, head: { r: [-3 * on, 2.5 * sh, -3 * sh] }, jaw: { r: [2 + 8 * on, 0, 0] }, ...eyes(0.8 * win(u, 0.28, 0.7, 0.06)),
        ...both(on, [[0, 'guard'], [1, 'flung']], [[0, 'guard'], [1, 'flung']], [0, 0, -0.25 * on]), ...trail(u, { g: 1.4, flare: 15 * on + 3 * sh, bristle: 8 * on, cycles: 3 }),
      };
    },
  },

  // battle: the crescent swings right back, the claw marks the distance
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([-0.9 * w, 1.6 * w, -0.4 - 1.2 * w], [-2 * w, 0, -4 * w]), body: { r: [-2 * w, 0, -12 * w] }, chest: { r: [2 * w, 0, -22 * w] }, head: { r: [1 * w, 0, 30 * w] }, jaw: { r: [2 + 5 * w, 0, 0] }, ...eyes(0.3 * w), ...both(u, [[0, 'guard'], [0.9, 'drawn']], [[0, 'guard'], [0.9, 'reach']]), ...trail(u, { g: 0.4, back: -4 * w, flare: 6 * w, bristle: 5 * w, cycles: 1 }) };
    },
  },

  // battle: the harvest, right through the foe; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.08, 0], [0.4, 1], [0.66, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.32, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.68, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.7, 0.98, 0.14); const tw = 34 * hit - 34 * pre;
      return {
        ...stance([-0.9 * pre, 1.6 * pre - 3.6 * hit, -0.4 - 1.2 * pre - 1.5 * hit], [-2 * pre + 6 * hit, 0, 0], { R: { p: [0, -4.4 * step, 1.3 * air], r: [-10 * air, 0, 0] } }),
        body: { r: [-2 * pre + 6 * hit, 0, 0.35 * tw] }, chest: { r: [2 * pre + 7 * hit, 0, 0.65 * tw] }, head: { r: [1 * pre - 11 * hit, 0, -0.85 * tw] }, jaw: { r: [7 + 20 * hit, 0, 0] }, ...eyes(0.15),
        ...both(u, [[0, 'drawn'], [0.08, 'drawn'], [0.24, 'high'], [0.42, 'reap'], [0.66, 'reap'], [1, 'guard']], [[0, 'reach'], [0.4, 'drawn'], [0.66, 'drawn'], [1, 'guard']]), ...trail(u, { g: 0.6, back: 15 * hit, flare: 6 * pre + 7 * hit, cycles: 1 }), blade: { s: 1 + 0.08 * hit },
      };
    },
  },

  // battle: hit. The mantle bursts open, the skull snaps aside
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...stance([0.5 * sh, 1.9 * k, -0.4 - 1.2 * k], [-4 * k, 0, 2 * sh]), body: { r: [-7 * k, 2 * sh, 0] }, chest: { r: [-8 * k, 0, 5 * sh] }, head: { r: [-12 * k, 14 * k + 5 * sh, 6 * sh - 12 * k] }, jaw: { r: [20 * k, 0, 0] }, ...eyes(u > 0.06 ? 0.85 : 0), ...both(k, [[0, 'guard'], [1, 'flung']], [[0, 'guard'], [1, 'flung']]), ...trail(u, { back: -10 * k, flare: 13 * k, bristle: 7 * k, burn: 1 - 0.3 * k }) };
    },
  },

  // battle: a smaller blow, caught behind the moon and the closed mantle
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.3 * k, -0.4 - 1.2 * k]), body: { r: [3 * k, 0, 0] }, chest: { r: [5 * k, 0, 0] }, head: { r: [8 * k, 0, 0] }, jaw: { r: [1, 0, 0] }, ...eyes(0.55 * k), ...both(k, [[0, 'guard'], [1, 'ward']], [[0, 'guard'], [1, 'ward']]), ...trail(u, { g: 0.6, back: -5 * k, flare: -6 * k, cycles: 1 }) };
    },
  },

  // battle: knocked out. The fire gutters, and it sinks into its own feathers
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.8 * sway, 1.3 * jolt + 0.9 * d, -0.4 - 4.4 * d], [3 * d, 2 * sway + 3 * d, 0], { R: { p: [-0.7 * d, 1.2 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.7 * d, -0.4 * d, 0], r: [0, 0, 8 * d] } }),
        body: { r: [-5 * jolt + 9 * d, 0, 0] }, chest: { r: [-6 * jolt + 11 * d, 3 * d, 4 * sway] }, head: { r: [-11 * jolt + 13 * d, -14 * d, 6 * sway] }, jaw: { r: [16 * jolt + 13 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)),
        ...both(u, [[0, 'guard'], [0.16, 'flung'], [0.74, 'limp']], [[0, 'guard'], [0.16, 'flung'], [0.74, 'limp']]), ...trail(u, { g: 1 - d, back: -6 * jolt, flare: 10 * jolt + 5 * d, burn: 1 - 0.95 * smooth((u - 0.2) / 0.5) }),
      };
    },
  },

  // battle / evolution: the crescent to the sky, the mantle thrown open like wings, the fire tall
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.36, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k;
      return {
        ...stance([0.12 * q, 0, -0.4 - 1.4 * g + 0.2 * k]), body: { r: [5 * g - 6 * k, 0, 0.6 * q] }, chest: { r: [8 * g - 11 * k, 0, 0.8 * q], s: [1 + 0.04 * k, 1 + 0.04 * k, 1] }, head: { r: [8 * g - 11 * k, 0, 1.2 * q] }, jaw: { r: [27 * k + 2 * q, 0, 0] }, ...eyes(0.5 * g),
        ...both(u, [[0, 'guard'], [0.38, 'sky'], [0.84, 'sky'], [1, 'guard']], [[0, 'guard'], [0.36, 'sky'], [0.84, 'sky'], [1, 'guard']]), ...trail(u, { g: 1.4, cycles: 3, flare: 22 * k - 5 * g, bristle: 11 * k, burn: 1 + 0.35 * k, fire: 3 }),
      };
    },
  },

  // sent out: a heap of feathers on the ground that stands up
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.5, 0.98, 0.18);
      return {
        ...stance([0, -0.3 * c, -0.4 - 4.0 * c + 0.4 * over]), body: { r: [11 * c - 2 * over, 0, 0] }, chest: { r: [12 * c - 4 * over, 0, 0] }, head: { r: [11 * c - 5 * over, 0, 0] }, jaw: { r: [2 + 10 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0),
        ...both(u, [[0, 'ward'], [0.3, 'ward'], [0.85, 'guard']], [[0, 'ward'], [0.3, 'ward'], [0.85, 'guard']]), ...trail(u, { g: 0.8, cycles: 1, flare: -7 * c + 13 * over, bristle: 7 * over, burn: smooth(u / 0.6) }),
      };
    },
  },

  // recalled: it draws the mantle shut and turns away behind the moon
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = smooth(u / 0.6);
      return { ...stance([0, 0.4 * k, -0.4 - 0.5 * k]), body: { r: [2 * k, 0, 7 * k] }, chest: { r: [4 * k, 0, 7 * k] }, head: { r: [7 * k, 0, 8 * k] }, jaw: { r: [1, 0, 0] }, ...eyes(0.7 * k), ...both(k, [[0, 'guard'], [1, 'ward']], [[0, 'guard'], [1, 'ward']]), ...trail(u, { g: 0.6, cycles: 1, flare: -7 * k, burn: 1 - 0.7 * k }) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

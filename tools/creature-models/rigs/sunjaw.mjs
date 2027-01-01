// Sunjaw's rig: a golden lion brawler with two enormous iron gauntlets. The model is a sculpt (sculpt/sunjaw.mjs) with its own
// skin weights; this file has the skeleton (its pivots) and the clips. The feet are planted by IK, the arms posed by
// direction. Beyond the biped: a jaw that roars, eyes that narrow to a slit, a mane in five parts and a beard, the sash ends, a
// smoke scarf that streams (scarfL1..3 the cloud, scarfR1..2 the curl by the face) and the flame off each gauntlet (wispL / R).
import { HEAD, J, SASH, TAIL_JOINTS } from '../sculpt/sunjaw.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
  ]),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head },
  { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [HEAD.pitch, s === 'L' ? -20 : 20, 0] })),
  { name: 'crest', parent: 'head', at: J.crest },
  ...SIDES.map((s) => ({ name: `mane${s}`, parent: 'head', at: J.maneSide[s] })),
  { name: 'beard', parent: 'head', at: J.beard },
  { name: 'mane1', parent: 'chest', at: J.mane[0] }, { name: 'mane2', parent: 'mane1', at: J.mane[1] },
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
    { name: `wisp${s}`, parent: `hand${s}`, at: J.wisp[s] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
  { name: 'sash1', parent: 'body', at: SASH[0][0] }, { name: 'sash2', parent: 'sash1', at: SASH[0][2] },
  ...J.scarfL.map((at, i) => ({ name: `scarfL${i + 1}`, parent: i === 0 ? 'chest' : `scarfL${i}`, at })),
  ...J.scarfR.map((at, i) => ({ name: `scarfR${i + 1}`, parent: i === 0 ? 'chest' : `scarfR${i}`, at })),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));

/** [upper arm, forearm] directions for the left arm; the right mirrors x. The gauntlets are as big as its head: keep them off the face. */
const ARMS = {
  chamber: [[0.72, 0.68, -0.42], [0.18, -0.9, -0.25]],   // drawn back beside the hip
  hook: [[0.55, -0.75, -0.12], [-0.42, -0.9, 0.05]],      // the punch: through and across
  ready: [[0.75, -0.2, -0.6], [0.05, -0.95, 0.3]],
  block: [[0.62, -0.55, -0.35], [-0.35, -0.6, 0.75]],     // both plates up before the chest
  flex: [[0.95, 0.05, 0.1], [0.42, -0.25, 0.95]],         // the roar: gauntlets overhead, wide
  flung: [[0.95, 0.15, -0.1], [0.75, -0.45, 0.45]],
  low: [[0.6, 0.0, -0.95], [0.35, -0.55, -0.75]],
  knock: [[0.7, -0.45, -0.55], [-0.36, -0.95, 0.12]],     // knuckles together before the chest
  cocked: [[0.8, 0.25, -0.45], [0.25, -0.75, 0.55]],
  hips: [[0.95, 0.2, -0.4], [0.05, -0.8, -0.62]],         // the film: fists on the hips, laughing
  embrace: [[0.95, 0.2, 0.1], [0.85, -0.12, 0.62]],       // arms thrown wide before the sun
  clash: [[0.72, -0.58, -0.42], [-0.62, -0.84, -0.04]],   // knuckle on knuckle before the chest, the face over them
  lead: [[0.66, -0.35, -0.72], [-0.02, -0.98, 0.08]],     // the other fist, low and in front
  jab: [[0.42, -0.92, -0.1], [-0.2, -1, 0.04]],           // straight out
  far: [[0.62, 0.78, -0.1], [0.5, -0.55, 0.12]],          // drawn back as far as it goes
};
const { arm, arms } = armPoser(J, ARMS);

/** Everything that trails: `g` the wind's strength, `back` how far it streams behind, `lift` the mane standing up. */
function windy(u, { g = 1, back = 0, cycles = 2, tail = 5, lift = 0 } = {}) {
  const o = (c, p) => osc(u, c, p);
  return {
    crest: { r: [2.2 * g * o(cycles, 0) - back * 0.7 + lift, 1.4 * g * o(cycles, 0.3), 0] },
    maneL: { r: [0, -1.8 * g * o(cycles, 0.15) - lift * 0.5, 2 * g * o(cycles, 0.4) + back * 0.6] },
    maneR: { r: [0, 1.8 * g * o(cycles, 0.65) + lift * 0.5, -2 * g * o(cycles, 0.9) - back * 0.6] },
    beard: { r: [2.4 * g * o(cycles, 0.55) + back * 0.5, 0, 1.6 * g * o(1, 0.2)] },
    mane1: { r: [back * 0.5 + 1.3 * g * o(cycles, 0.1), 0, 1.2 * g * o(1, 0)] }, mane2: { r: [back * 0.6 + 2.2 * g * o(cycles, -0.05), 0, 1.8 * g * o(1, -0.12)] },
    scarfL1: { r: [2.5 * g * o(1, 0.1), 2 * g * o(1, 0.3) - back * 0.4, 4 * g * o(1, 0) + back * 0.6] },
    scarfL2: { r: [4 * g * o(cycles, 0), 3 * g * o(1, 0.15), 6 * g * o(1, -0.15) + back * 0.6] },
    scarfL3: { r: [5 * g * o(cycles, -0.2), 9 * g * o(1, 0.0), 5 * g * o(cycles, 0.3)], s: 1 + 0.04 * o(cycles, 0.2) },
    scarfR1: { r: [3 * g * o(1, 0.5), -3 * g * o(1, 0.2), -4 * g * o(1, 0.4) - back * 0.6] },
    scarfR2: { r: [5 * g * o(cycles, 0.4), -10 * g * o(1, 0.05), -5 * g * o(cycles, 0.1)] },
    wispL: { r: [6 * g * o(cycles, 0.2) - back, 6 * g * o(cycles * 2, 0), 8 * g * o(cycles, 0.6)], s: 1 + 0.09 * o(cycles * 2, 0.1) },
    wispR: { r: [6 * g * o(cycles, 0.7) - back, 6 * g * o(cycles * 2, 0.4), 8 * g * o(cycles, 0.1)], s: 1 + 0.09 * o(cycles * 2, 0.55) },
    sash1: { r: [back * 0.9 + 3 * g * o(cycles, 0.2), 3 * g * o(cycles, 0.35), 0] }, sash2: { r: [back + 4 * g * o(cycles, 0), 5 * g * o(cycles, 0.15), 0] },
    ...wave(tails, u, { cycles: 1, lag: 0.1, amp: [1.2 * g, 0, tail], grow: 0.12 }),
  };
}

const clips = {
  // the brawler waits: weight rolling from foot to foot, the chest heaving, the gauntlets bobbing with their own weight
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.26, 12], [0.46, 12], [0.58, -10], [0.8, -10], [0.92, 0]]);
      return {
        ...stance([0.6 * osc(u, 1), 0.3 * osc(u, 1, 0.25), -0.5 - 0.3 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1), 0]),
        body: { r: [1 + 0.8 * br, -0.8 * osc(u, 1), 1.4 * osc(u, 1, 0.1)] },
        chest: { r: [-1.7 * osc(u, 2, 0.1), 0, 1.6 * osc(u, 1, 0.1) + look * 0.15], s: [1 + 0.012 * br, 1 + 0.02 * br, 1] },
        head: { r: [1.4 * osc(u, 2, 0.4), look * 0.25, look] }, jaw: { r: [1 + 1.2 * osc(u, 2, 0.5), 0, 0] },
        ...eyes(blinks(u, [[0.36, 0.39], [0.86, 0.89]])),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.045 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.045 * osc(u, 2, 0.35)]),
        ...windy(u),
      };
    },
  },

  // a heavy, rolling stride; the gauntlets swing against the legs
  walk: {
    seconds: 0.8,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.56; const A = 5.0;
        const x = (s === 'L' ? -1 : 1) * 2.0; const y0 = (J.ankle.L[1] + J.ankle.R[1]) / 2 + 0.3 - J.ankle[s][1];
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.8 * smooth((q - 0.75) / 0.25)], r: [-12 * smooth(1 - q / 0.16) + 20 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down);
        return { p: [x * (1 - 0.25 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.8 * (1 - q) + 2.6 * Math.sin(Math.PI * q)], r: [K(q, [[0, 20], [0.35, 30], [0.8, -10], [1, -12]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([0.7 * osc(u, 1, 0.02), -0.4, -0.9 + 0.4 * osc(u, 2, -0.05)], [3, 1.6 * s, 3 * s], { L: foot('L'), R: foot('R') }),
        body: { r: [4, -1.4 * s, -3 * s] }, chest: { r: [3, 0, -6 * s] }, head: { r: [-7 + 1.2 * osc(u, 2, 0.1), 0, 6 * s] }, jaw: { r: [2, 0, 0] }, ...eyes(0.1),
        ...arm('L', u, [[0, 'guard']], [0, -0.24 * s, 0.07 * osc(u, 2, 0.2)]), ...arm('R', u, [[0, 'guard']], [0, 0.24 * s, 0.07 * osc(u, 2, 0.3)]),
        ...windy(u, { g: 1.3, back: 9, cycles: 2, tail: 5 }),
      };
    },
  },

  // fidget: something over there; the brow comes down
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return {
        ...stance([0.8 * on, -0.3 * on, -0.5 - 0.4 * on + 0.2 * osc(u, 2)]), body: { r: [2 * on, 0, 5 * on] }, chest: { r: [2 * on, 0, 8 * on] }, head: { r: [3 * on, 5 * on, 20 * on] },
        jaw: { r: [1 + 5 * on * win(u, 0.3, 0.7, 0.1), 0, 0] }, ...eyes(0.5 * on * win(u, 0.2, 0.75, 0.08) + blinks(u, [[0.86, 0.9]])),
        ...arms(0, [[0, 'guard']], [0, -0.1 * on, 0.06 * on]), ...windy(u),
      };
    },
  },

  // fidget: a mighty roar: it gathers, rears back with the mane on end, and settles with a snort
  idle_roar: {
    seconds: 2.4,
    pose: (t, u) => {
      const g = win(u, 0.04, 0.26, 0.1); const k = K(u, [[0.18, 0], [0.32, 1], [0.64, 1], [0.8, 0]]); const tr = Math.sin(TAU * 26 * u) * k;
      return {
        ...stance([0.08 * tr, 0.3 * k, -0.5 - 1.3 * g - 0.5 * k]), body: { r: [5 * g - 4 * k, 0, 0.4 * tr] }, chest: { r: [7 * g - 9 * k, 0, 0.6 * tr], s: [1 + 0.04 * k, 1 + 0.05 * k, 1] },
        head: { r: [9 * g - 13 * k, 0, 1.0 * tr] }, jaw: { r: [30 * k + 2 * tr, 0, 0] }, ...eyes(0.6 * g + 0.35 * k + blinks(u, [[0.86, 0.9]])),
        ...arms(u, [[0, 'guard'], [0.18, 'low'], [0.34, 'cocked'], [0.62, 'cocked'], [0.84, 'guard']], [0, 0, 0.02 * tr]),
        ...windy(u, { g: 1.3, cycles: 4, lift: -11 * k, tail: 7 }),
      };
    },
  },

  // fidget: it knocks its gauntlets together twice before its chest and shakes the sparks off
  idle_knuckles: {
    seconds: 2,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.14, 1], [0.66, 1], [0.84, 0]]);
      const hit = win(u, 0.24, 0.34, 0.045) + win(u, 0.46, 0.56, 0.045); const sh = Math.sin(TAU * 8 * u) * win(u, 0.7, 0.96, 0.06);
      const keys = [[0, 'guard'], [0.16, 'ready'], [0.28, 'knock'], [0.36, 'ready'], [0.5, 'knock'], [0.58, 'ready'], [0.68, 'ready'], [0.88, 'guard']];
      return {
        ...stance([0, -0.3 * k, -0.5 - 0.7 * k - 0.3 * hit]), body: { r: [3 * k, 0, 0] }, chest: { r: [3 * k + 2 * hit, 0, 0] }, head: { r: [-2 * k + 3 * hit, 0, 3 * sh] }, jaw: { r: [2 + 5 * hit, 0, 0] },
        ...eyes(0.35 * k), ...arms(u, keys, [0.03 * sh, 0, 0.05 * sh]),
        ...merge(windy(u, { g: 1.1 }), { wispL: { s: 1 + 0.5 * hit }, wispR: { s: 1 + 0.5 * hit } }),
      };
    },
  },

  // battle: sinks onto the back leg, the right gauntlet drawn far back
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return {
        ...stance([0.9 * w, 1.6 * w, -0.5 - 1.5 * w], [0, 0, -4 * w]), body: { r: [-2 * w, 0, -12 * w] }, chest: { r: [4 * w, 0, -20 * w] }, head: { r: [2 * w, 0, 30 * w] }, jaw: { r: [4 * w, 0, 0] }, ...eyes(0.35 * w),
        ...arm('R', u, [[0, 'guard'], [0.85, 'chamber']]), ...arm('L', u, [[0, 'guard'], [0.85, 'ready']]), ...windy(u, { g: 0.4, cycles: 1, back: -7 * w, tail: 3 }),
      };
    },
  },

  // battle: the hook, its whole body behind it; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]);
      const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 36 * hit - 28 * pre;
      return {
        ...stance([0.9 * pre - 0.4 * hit, 1.6 * pre - 3.8 * hit, -0.5 - 1.5 * pre - 1.7 * hit], [5 * hit, 0, 0], { R: { p: [0, -4.4 * step, 1.3 * air], r: [-10 * air, 0, 0] } }),
        body: { r: [6 * hit - 2 * pre, 0, 0.35 * tw] }, chest: { r: [5 * hit + 4 * pre, 0, 0.65 * tw] }, head: { r: [-10 * hit, 0, -0.85 * tw] }, jaw: { r: [26 * hit, 0, 0] }, ...eyes(0.3),
        ...arm('R', u, [[0, 'chamber'], [0.08, 'chamber'], [0.38, 'hook'], [0.62, 'hook'], [1, 'guard']]), ...arm('L', u, [[0, 'ready'], [0.36, 'chamber'], [0.62, 'chamber'], [1, 'guard']]),
        ...merge(windy(u, { g: 0.5, cycles: 1, back: 18 * hit, tail: 4 }), { wispR: { s: 1 + 0.6 * hit } }), handR: { s: 1 + 0.1 * hit },
      };
    },
  },

  // battle: hit. The head snaps back, the gauntlets fly wide
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.5 * sh, 2.0 * k, -0.5 - 1.3 * k], [-3 * k, 0, 2 * sh]), body: { r: [-8 * k, 2 * sh, 0] }, chest: { r: [-7 * k, 0, 4 * sh - 8 * k] }, head: { r: [-15 * k, 5 * sh, 6 * sh + 8 * k] },
        jaw: { r: [16 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0), ...arms(k, [[0, 'guard'], [1, 'flung']]), ...windy(u, { g: 1, cycles: 2, back: -12 * k, tail: 4 }),
      };
    },
  },

  // battle: a smaller blow, taken on the plates
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return {
        ...stance([0, 1.4 * k, -0.5 - 1.3 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [6 * k, 0, 0] }, jaw: { r: [1, 0, 0] }, ...eyes(0.7 * k),
        ...arms(k, [[0, 'guard'], [1, 'block']]), ...windy(u, { g: 0.6, cycles: 1, back: -8 * k, tail: 3 }),
      };
    },
  },

  // battle: knocked out. A jolt, the knees go, the gauntlets drag it down and the head bows
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.8 * sway, 1.4 * jolt + 1.0 * d, -0.5 - 5.0 * d], [2 * d, 2 * sway - 3 * d, 0], { R: { p: [-0.6 * d, 2.2 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.8 * d, -0.6 * d, 0], r: [0, 0, 8 * d] } }),
        body: { r: [-7 * jolt + 12 * d, 0, 0] }, chest: { r: [-7 * jolt + 13 * d, -3 * d, 4 * sway] }, head: { r: [-14 * jolt + 20 * d, 8 * d, 6 * sway] }, jaw: { r: [14 * jolt + 8 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)),
        ...arms(u, [[0, 'guard'], [0.14, 'flung'], [0.72, 'low']]), ...merge(windy(u, { g: 1 - d, cycles: 2, back: -8 * jolt, tail: 4 * (1 - d) }), { wispL: { s: 1 - 0.7 * d }, wispR: { s: 1 - 0.7 * d } }),
      };
    },
  },

  // battle / evolution: the victory roar, both gauntlets thrown up
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr = Math.sin(TAU * 6 * u) * k;
      return {
        ...stance([0.1 * tr, 0, -0.5 - 1.6 * g - 0.7 * k]), body: { r: [5 * g - 5 * k, 0, 0.6 * tr] }, chest: { r: [7 * g - 9 * k, 0, 0.8 * tr], s: [1 + 0.04 * k, 1 + 0.05 * k, 1] }, head: { r: [8 * g - 12 * k, 0, 1.2 * tr] },
        jaw: { r: [32 * k + 2 * tr, 0, 0] }, ...eyes(0.6 * g + 0.15 * k), ...arms(u, [[0, 'guard'], [0.18, 'low'], [0.36, 'flex'], [0.84, 'flex'], [1, 'guard']]),
        ...merge(windy(u, { g: 1.4, cycles: 3, lift: -11 * k, tail: 7 }), { wispL: { s: 1 + 0.5 * k }, wispR: { s: 1 + 0.5 * k } }),
      };
    },
  },

  // sent out: lands on bent knees with both gauntlets low, and rises into its stance
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return {
        ...stance([0, -0.5 * c, -0.5 - 4.4 * c + 0.4 * over]), body: { r: [11 * c - 2 * over, 0, 0] }, chest: { r: [9 * c - 4 * over, 0, 0] }, head: { r: [2 * c - 4 * over, 0, 0] }, jaw: { r: [2 + 9 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0),
        ...arms(u, [[0, 'low'], [0.3, 'low'], [0.8, 'guard']]), ...windy(u, { g: 0.8, cycles: 1, back: 6 * c, lift: -9 * c, tail: 5 }),
      };
    },
  },

  // recalled: knuckles together and a nod
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return {
        ...stance([0, 0.4 * k, -0.5 - 0.5 * k]), body: { r: [7 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, head: { r: [9 * k, 0, 0] }, jaw: { r: [1, 0, 0] }, ...eyes(k),
        ...arms(u, [[0, 'guard'], [0.5, 'knock']]), ...windy(u, { g: 0.5, cycles: 1, back: -4 * k, tail: 3 }),
      };
    },
  },
};

// ---- the film's clip ------------------------------------------------------------------------------------------------

/** Rises to 1 over [a, b] and falls over [c, d] (seconds). */
const swell = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
/** Its first and last moment are the idle's own, joint by joint, so the film goes in and out without a jump. */
function atRest(clip, idle) {
  const T = clip.seconds; let home = null; const v3 = (s) => (Array.isArray(s) ? s : [s, s, s]);
  const mix = (a, b, k, d) => v3(a ?? d).map((v, i) => v + (v3(b ?? d)[i] - v) * k);
  return { ...clip, pose: (t, u) => {
    home ??= idle.pose(0, 0); const k = Math.max(1 - smooth(t / 0.14), smooth((t - T + 0.3) / 0.28)); const p = clip.pose(t, u);
    if (k <= 0) return p;
    return Object.fromEntries(Object.keys({ ...home, ...p }).map((j) => { const a = p[j] ?? {}; const b = home[j] ?? {}; return [j, { r: mix(a.r, b.r, k, 0), ...(a.p || b.p ? { p: mix(a.p, b.p, k, 0) } : {}), ...(a.s !== undefined || b.s !== undefined ? { s: mix(a.s, b.s, k, 1) } : {}) }]; }));
  } };
}

/** When the six fists land (s; the film's 2900 to 3200 ms), left and right in turn. */
const BLOWS = [1.8, 1.86, 1.92, 1.98, 2.04, 2.1];
const signature = {
  seconds: 3.6, at: [1.86, 1.89, 1.92, 1.95, 1.98, 2.01, 2.04, 2.085],
  pose: (t) => {
    const T = 3.6; const u = t / T; const k = (x) => x / T;
    const laugh = swell(t, 0.02, 0.12, 0.34, 0.46); const ha = Math.max(0, Math.sin(TAU * 7.5 * t)); const wide = swell(t, 0.34, 0.54, 0.58, 0.7);
    const press = swell(t, 0.66, 0.74, 1.26, 1.38); const heat = smooth((t - 0.74) / 0.5) * (1 - smooth((t - 1.26) / 0.1)); const clash = win(t, 0.69, 0.86, 0.03);
    const wind = swell(t, 1.26, 1.44, 1.585, 1.625); const dash = swell(t, 1.585, 1.63, 1.72, 1.79); const storm = swell(t, 1.74, 1.79, 2.0, 2.06);
    const last = swell(t, 2.055, 2.098, 2.42, 2.54); const cock = swell(t, 1.985, 2.045, 2.06, 2.095); const land = swell(t, 2.46, 2.54, 2.62, 3.1); const grin = swell(t, 2.8, 2.95, 3.1, 3.3);
    const q = heat * (0.6 * Math.sin(t * TAU * 17) + 0.4 * Math.sin(t * TAU * 26 + 1)); const settle = last * Math.exp(-Math.max(0, t - 2.1) * 9) * Math.sin(Math.max(0, t - 2.1) * 34);
    // which shoulder leads: -1 the left fist is out, 1 the right
    const tw = storm * K(t, [[1.74, 0.4], ...BLOWS.slice(0, 5).map((b, i) => [b, i % 2 === 0 ? -1 : 1])]) - cock * 0.9 + last * 1.55; const jolt = BLOWS.reduce((a, b) => a + win(t, b - 0.012, b + 0.03, 0.014), 0);
    const L = [[0, 'guard'], [0.1, 'hips'], [0.36, 'hips'], [0.54, 'embrace'], [0.6, 'embrace'], [0.7, 'clash'], [1.26, 'clash'], [1.43, 'lead'], [1.6, 'lead'], [1.72, 'chamber'], [1.8, 'jab'], [1.86, 'chamber'], [1.92, 'jab'], [1.98, 'chamber'], [2.04, 'jab'], [2.1, 'chamber'], [2.42, 'chamber'], [2.54, 'low'], [2.72, 'low'], [3.2, 'guard']];
    const R = [[0, 'guard'], [0.1, 'hips'], [0.36, 'hips'], [0.54, 'embrace'], [0.6, 'embrace'], [0.7, 'clash'], [1.26, 'clash'], [1.43, 'far'], [1.62, 'far'], [1.8, 'chamber'], [1.86, 'jab'], [1.92, 'chamber'], [1.98, 'jab'], [2.05, 'far'], [2.1, 'hook'], [2.42, 'hook'], [2.54, 'flung'], [2.7, 'flung'], [3.2, 'guard']];
    const key = (list) => list.map(([a, n]) => [k(a), n]);
    const air = win(t, 1.6, 1.79, 0.05) + 0.8 * win(t, 2.44, 2.56, 0.05); const step = swell(t, 2.0, 2.09, 2.42, 2.54); const split = swell(t, 1.3, 1.44, 1.6, 1.66) + 0.8 * land;
    return {
      ...stance(
        [0.1 * q + 0.8 * wind, 0.5 * laugh + 2.2 * wind - 2.6 * dash - 1.2 * storm - 3.2 * last + 2.2 * land, -0.5 - 0.35 * laugh * ha - 1.4 * press - 0.8 * clash - 4.2 * wind - 1.5 * storm - 1.8 * last - 4.6 * land - 0.3 * jolt],
        [-3 * laugh - 2 * wind + 16 * dash + 5 * storm + 6 * last - 0.5 * settle, 0, -6 * wind],
        { L: { p: [1.0 * split, -1.6 * split - 2.0 * dash, 1.6 * air], r: [-14 * air, 0, 5 * split] }, R: { p: [-1.0 * split, 1.8 * split * (1 - step) - 4.6 * step + 3.6 * dash, 0.9 * air + 1.6 * win(t, 2.0, 2.1, 0.04)], r: [24 * dash, 0, -8 * split] } },
      ),
      body: { r: [-3 * laugh - 5 * wide + 5 * press + 4 * wind + 8 * dash + 4 * storm + 6 * last + 9 * land, 0, 0.35 * (26 * tw) - 13 * wind + 0.4 * q] },
      chest: { r: [-6 * laugh + 2.5 * laugh * ha - 9 * wide + 8 * press + 4 * clash + 5 * wind + 6 * dash + 5 * storm + 5 * last + 9 * land - settle, 0, 0.65 * (28 * tw) - 21 * wind + 0.6 * q], s: [1 + 0.03 * wide + 0.02 * laugh * ha, 1 + 0.05 * wide + 0.03 * laugh * ha, 1] },
      head: { r: [-15 * laugh + 4 * laugh * ha - 8 * wide + 9 * press + 2 * wind - 18 * dash - 10 * storm - 12 * last - 8 * land - 6 * grin, 4 * laugh, 32 * wind - 0.8 * (26 * tw) + 1.2 * q] },
      jaw: { r: [2 + laugh * (13 + 17 * ha) + 22 * wide + 7 * press + 3 * q + 30 * dash + 24 * storm + 34 * last + 10 * land + 18 * grin * (0.5 + 0.5 * Math.sin(TAU * 7 * t)), 0, 0] }, ...eyes(0.45 * laugh * (1 - 0.4 * ha) + 0.2 * press + 0.5 * wind - 0.1 * last + 0.5 * grin),
      ...arm('L', u, key(L), [0.03 * q, 0, 0.04 * q]), ...arm('R', u, key(R), [-0.03 * q, 0, 0.04 * q]),
      ...merge(windy(u, { g: 1.1 + 0.8 * press + storm, cycles: 7, back: 26 * dash + 14 * storm + 20 * last - 8 * land, lift: -8 * laugh - 12 * wide - 16 * press - 8 * wind, tail: 5 }), { wispL: { s: 1 + 0.5 * clash + 0.7 * heat + 0.9 * wind + 0.8 * storm }, wispR: { s: 1 + 0.5 * clash + 0.7 * heat + 0.9 * wind + 0.8 * storm + 0.25 * last } }),
      handL: { s: 1 + 0.05 * heat + 0.08 * storm * Math.max(0, -tw) }, handR: { s: 1 + 0.05 * heat + 0.08 * storm * Math.max(0, tw) + 0.2 * last },
    };
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }]).concat([['signature', atRest(signature, clips.idle)]])) });

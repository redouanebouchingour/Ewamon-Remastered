// Toxshade's rig: the great poisoned rat, crouched on its haunches. The model is a sculpt (sculpt/toxshade.mjs) with its own skin weights; this
// file has the skeleton (its pivots) and the clips. The long bare feet are planted by IK, the thin arms posed by direction, the hackles rise on
// their own joint, the slaver swings, the smoke curls off the hump in three bundles and the ringed tail is a chain of seven. It moves like its
// Majin form without the fire in its chest: slower, heavier, patient. It keeps the old rig's fidgets: the sniff with a grin, the claw on the ground.
import { HEAD, J, TAIL_JOINTS } from '../sculpt/toxshade.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
  ]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, { name: 'drool', parent: 'head', at: J.drool },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [HEAD.pitch, s === 'L' ? -28 : 28, 0] })), ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })),
  { name: 'hackle', parent: 'chest', at: J.hump },
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `drip${s}`, parent: `hand${s}`, at: J.wrist[s] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
  ...J.wisp.map((at, i) => ({ name: `wisp${i + 1}`, parent: 'chest', at })),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const ARMS = {
  cocked: [[0.95, 0.2, 0.1], [0.35, -0.6, 0.9]],
  rake: [[0.35, -1, -0.35], [-0.35, -1, -0.45]],
  clutch: [[0.55, -0.35, -0.9], [-0.85, -0.55, 0.1]],     // both hands to its chest
  scrape: [[0.5, -0.95, -0.75], [0.0, -0.75, -0.95]], reach: [[0.55, -1, -0.45], [0.1, -1, -0.6]],
  block: [[0.65, -0.75, -0.45], [-0.5, -0.85, 0.3]],
  wide: [[1, -0.1, 0.0], [0.75, -0.4, 0.55]],
  high: [[0.9, -0.2, 0.5], [0.3, -0.35, 1]],
  low: [[0.55, -0.4, -1], [0.1, -0.85, -0.75]],
  ground: [[0.8, -0.6, -0.3], [0.1, -1, 0.1]],            // on its hands, for when the body is down: the claws rest on the floor, not in it
};
const { arm, arms } = armPoser(J, ARMS);
const ears = (a, b = a) => ({ earL: { r: [a, 0, 0] }, earR: { r: [b, 0, 0] } });

/** Smoke, hackles and drool: `g` the wind, `back` how far all streams behind, `up` the hackles rising. */
function shade(u, { g = 1, back = 0, cycles = 2, up = 0, drip = 1 } = {}) {
  const o = (c, p) => osc(u, c, p); const c1 = cycles / 2 === Math.floor(cycles / 2) ? cycles / 2 : cycles;
  return {
    hackle: { r: [1.2 * g * o(cycles, 0.2) - back * 0.35 + up * 0.5, 0, 0], s: 1 + 0.012 * up }, drool: { r: [4 * g * o(cycles, 0.3) - back, 3 * g * o(c1, 0.1), 0], s: [1, 1, 1 + 0.1 * drip * o(c1, 0.4)] },
    wisp1: { r: [5 * g * o(cycles, 0) - back, 5 * g * o(c1, 0.2), 0], s: [1, 1, 1 + 0.12 * o(cycles, 0.35) + 0.02 * up] }, wisp2: { r: [4 * g * o(cycles, 0.3) - back * 0.7, 6 * g * o(cycles, 0.1), 5 * g * o(c1, 0)], s: 1 + 0.08 * o(cycles, 0.6) + 0.02 * up }, wisp3: { r: [4 * g * o(cycles, 0.8) - back * 0.7, -6 * g * o(cycles, 0.6), -5 * g * o(c1, 0.5)], s: 1 + 0.08 * o(cycles, 0.1) + 0.02 * up },
  };
}
const tail = (u, { amp = 5, cycles = 1, lift = 0, curl = 0 } = {}) => merge(wave(tails, u, { cycles, lag: 0.1, amp: [amp * 0.3, amp * 0.35, amp], grow: 0.08 }), Object.fromEntries(tails.map((n, i) => [n, { r: [lift * (i === 0 ? 1 : 0.25), curl, 0] }])));
/** The lids: the lens flattens and sinks back, so nothing of its bulge shows from above. */
const eyes = (shut = 0) => { const k = Math.min(1, Math.max(0, shut)); const q = { s: [1, 1 - 0.6 * k, 1 - 0.93 * k] }; return { eyeL: q, eyeR: q }; };

const clips = {
  // hunched and twitching: quick sniffs, an ear turning, the fingers never still
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.22, 13], [0.44, 13], [0.52, -11], [0.78, -11], [0.88, 0]]); const sn = osc(u, 20) * (win(u, 0.24, 0.36, 0.03) + win(u, 0.56, 0.68, 0.03));
      return {
        ...stance([0.4 * osc(u, 1), 0.2 * osc(u, 1, 0.25), -0.25 - 0.22 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1), 0]), body: { r: [0.8 * br, 0, 1.0 * osc(u, 1, 0.1)] }, chest: { r: [-1.6 * osc(u, 2, 0.1), 0, look * 0.12], s: [1 + 0.016 * br, 1 + 0.022 * br, 1] },
        head: { r: [1.6 * osc(u, 2, 0.4) + 1.2 * sn, look * 0.25, look] }, jaw: { r: [1.4 + 1.2 * osc(u, 2, 0.5), 0, 0] }, ...eyes(blinks(u, [[0.4, 0.43], [0.84, 0.87]])), ...ears(2 * osc(u, 2) - 16 * win(u, 0.6, 0.66, 0.02), 2 * osc(u, 2, 0.3) - 16 * win(u, 0.12, 0.18, 0.02)),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.05 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0.03 * osc(u, 1), 0, 0.07 * osc(u, 2, 0.4)]), handL: { r: [5 * osc(u, 4, 0.2), 0, 0] }, handR: { r: [7 * osc(u, 4), 0, 4 * osc(u, 2)] },
        ...shade(u), ...tail(u),
      };
    },
  },

  // a low, scuttling creep, belly down, hands paddling
  walk: {
    seconds: 0.6,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.55; const A = 3.6; const x = (s === 'L' ? -1 : 1) * 1.0; const y0 = -(s === 'L' ? -0.7 : 0.8);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 1.7 * smooth((q - 0.7) / 0.3)], r: [-6 * smooth(1 - q / 0.16) + 24 * smooth((q - 0.7) / 0.3), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x, y0 + A * (1 - 2 * smooth(q)), 1.7 * (1 - q) + 1.9 * Math.sin(Math.PI * q)], r: [K(q, [[0, 24], [0.35, 30], [0.8, -4], [1, -6]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([0.7 * osc(u, 1, 0.02), -0.3, -0.7 + 0.35 * osc(u, 2, -0.05)], [5, 2.2 * s, 4 * s], { L: foot('L'), R: foot('R') }), body: { r: [4, -1.6 * s, -3 * s] }, chest: { r: [3, 0, -6 * s] }, head: { r: [-10 + 2 * osc(u, 2, 0.1), 0, 6 * s] }, jaw: { r: [2, 0, 0] }, ...eyes(0.1), ...ears(-10 + 3 * osc(u, 2)),
        ...arm('L', u, [[0, 'low']], [0, -0.55 * s, 0.12 + 0.22 * osc(u, 1, 0.47)]), ...arm('R', u, [[0, 'low']], [0, 0.55 * s, 0.12 - 0.22 * osc(u, 1, 0.47)]), ...shade(u, { g: 1.3, back: 14, cycles: 2 }), ...tail(u, { amp: 7, cycles: 1, lift: 3 }),
      };
    },
  },

  // fidget: a sound: it freezes, one ear, then the whole muzzle swings to it, sniffing
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.14, 1], [0.76, 1], [0.92, 0]]); const sn = osc(u, 16) * win(u, 0.24, 0.7, 0.05);
      return {
        ...stance([0.6 * on, -0.3 * on, -0.25 + 0.4 * on]), body: { r: [-2 * on, 0, 4 * on] }, chest: { r: [-3 * on, 0, 7 * on] }, head: { r: [-5 * on + 1.6 * sn, 6 * on, 20 * on + 1.5 * sn] }, jaw: { r: [1, 0, 0] }, ...eyes(0.3 * on + blinks(u, [[0.86, 0.9]])), ...ears(6 * on, -22 * on),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.1 * on]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.14 * on]), ...shade(u, { g: 1 - 0.4 * on }), ...tail(u, { amp: 5 }),
      };
    },
  },

  // fidget: up goes the muzzle, sniff, sniff, sniff; whatever it is, it likes it: a slow wide grin, and it drools
  idle_sniff: {
    seconds: 2.8,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.12, 1], [0.48, 1], [0.6, 0]]); const sn = osc(u, 24) * win(u, 0.12, 0.48, 0.03); const grin = K(u, [[0.5, 0], [0.64, 1], [0.84, 1], [0.97, 0]]);
      return {
        ...stance([0, -0.3 * up, -0.25 + 0.5 * up - 0.9 * grin]), body: { r: [-2 * up + 2 * grin, 0, 0] }, chest: { r: [-5 * up + 5 * grin, 0, 3 * up] }, head: { r: [-9 * up + 1.6 * sn - 3 * grin, 7 * grin, 6 * osc(u, 1) * up + 1.2 * sn] }, jaw: { r: [1 + 17 * grin, 0, 0] }, ...eyes(0.45 * grin + blinks(u, [[0.3, 0.34]])), ...ears(6 * up - 14 * grin),
        ...arms(0, [[0, 'guard']], [0, 0, 0.12 * up]), ...merge(shade(u, { up: 4 * grin }), { drool: { s: [1, 1, 1 + 0.7 * grin] } }), ...tail(u, { amp: 5 + 3 * grin }),
      };
    },
  },

  // fidget: one hand goes down and drags its claws through the dirt, twice, and it never looks away from you
  idle_rake: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.14, 1], [0.8, 1], [0.95, 0]]);
      return {
        ...stance([0.4 * on, -0.4 * on, -0.25 - 1.5 * on], [2 * on, 2 * on, 0]), body: { r: [4 * on, 0, 5 * on] }, chest: { r: [7 * on, 0, 5 * on] }, head: { r: [-9 * on, 0, 4 * on] }, jaw: { r: [4 * on, 0, 0] }, ...eyes(0.4 * on), ...ears(-18 * on),
        ...arm('L', u, [[0, 'guard'], [0.14, 'reach'], [0.3, 'reach'], [0.42, 'scrape'], [0.54, 'reach'], [0.66, 'scrape'], [0.8, 'scrape'], [0.96, 'guard']]), ...arm('R', on, [[0, 'guard'], [1, 'clutch']], [0.1, 0, 0]), ...shade(u, { up: 8 * on }), ...tail(u, { amp: 7, cycles: 2 }),
      };
    },
  },

  // battle: hackles up, one clawed hand drawn back over the shoulder
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([0.7 * w, 1.4 * w, -0.25 - 1.4 * w], [0, 0, -4 * w]), body: { r: [2 * w, 0, -10 * w] }, chest: { r: [3 * w, 0, -16 * w] }, head: { r: [-2 * w, 0, 26 * w] }, jaw: { r: [10 * w, 0, 0] }, ...eyes(0.3 * w), ...ears(-22 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'block']]), ...shade(u, { g: 0.5, cycles: 1, back: -7 * w, up: 12 * w }), ...tail(u, { amp: 2, lift: 10 * w, curl: 3 * w }) };
    },
  },

  // battle: the rake: claws and teeth together; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 34 * hit - 26 * pre;
      return {
        ...stance([0.7 * pre - 0.3 * hit, 1.4 * pre - 3.0 * hit, -0.25 - 1.4 * pre - 0.6 * hit], [6 * hit, 0, 0], { R: { p: [0, -3.6 * step, 1.2 * air], r: [-9 * air, 0, 0] } }), body: { r: [6 * hit + 2 * pre, 0, 0.35 * tw] }, chest: { r: [6 * hit + 3 * pre, 0, 0.65 * tw] }, head: { r: [-14 * hit - 2 * pre, 0, -0.85 * tw] }, jaw: { r: [10 * pre + 30 * hit, 0, 0] }, ...eyes(0.2), ...ears(-26),
        ...arm('R', u, [[0, 'cocked'], [0.1, 'cocked'], [0.38, 'rake'], [0.62, 'rake'], [1, 'guard']]), ...arm('L', u, [[0, 'block'], [0.38, 'wide'], [0.62, 'wide'], [1, 'guard']]), handR: { s: 1 + 0.16 * hit }, ...shade(u, { g: 0.7, cycles: 1, back: 22 * hit, up: 8 }), ...tail(u, { amp: 3, lift: 10 * pre - 8 * hit }),
      };
    },
  },

  // battle: hit: it screeches, ears flat, thrown back on its tail
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.5 * sh, 1.8 * k, -0.25 - 0.9 * k], [-4 * k, 0, 2 * sh]), body: { r: [-6 * k, 2 * sh, 0] }, chest: { r: [-7 * k, 0, 4 * sh - 7 * k] }, head: { r: [-15 * k, 7 * sh, 7 * sh + 7 * k] }, jaw: { r: [28 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0), ...ears(-34 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]),
        ...shade(u, { g: 1.5, back: -16 * k, up: 10 * k }), ...tail(u, { amp: 8, cycles: 2, lift: 7 * k }),
      };
    },
  },

  // battle: a smaller blow, taken on its forearms
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.2 * k, -0.25 - 1.2 * k]), body: { r: [3 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, head: { r: [9 * k, 0, 4 * k] }, jaw: { r: [2, 0, 0] }, ...eyes(0.8 * k), ...ears(-24 * k), ...arms(k, [[0, 'guard'], [1, 'block']]), ...shade(u, { g: 0.7, cycles: 1, back: -7 * k, up: 8 * k }), ...tail(u, { amp: 3, curl: 3 * k }) };
    },
  },

  // battle: knocked out: it crumples over its haunches and the smoke sinks
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.8 * sway, 1.2 * jolt + 0.8 * d, -0.25 - 2.6 * d], [2 * d, 3 * sway - 4 * d, 0]), body: { r: [-6 * jolt + 9 * d, 0, 0] }, chest: { r: [-6 * jolt + 17 * d, -4 * d, 4 * sway] }, head: { r: [-14 * jolt - 4 * d, 14 * d, 6 * sway + 6 * d] }, jaw: { r: [20 * jolt + 8 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)), ...ears(-20 * jolt + 18 * d),
        ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'ground']]), ...merge(shade(u, { g: 1 - d, back: -8 * jolt }), { wisp1: { s: 1 - 0.75 * d }, wisp2: { s: 1 - 0.75 * d }, wisp3: { s: 1 - 0.75 * d } }), ...tail(u, { amp: 5 * (1 - d), curl: 5 * d }),
      };
    },
  },

  // battle / evolution: up off its haunches, claws spread, screaming, every hackle and flame on end
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr = Math.sin(TAU * 6 * u) * k;
      return {
        ...stance([0.1 * tr, 0.4 * k, -0.25 - 1.4 * g + 0.9 * k]), body: { r: [5 * g - 7 * k, 0, 0.6 * tr] }, chest: { r: [9 * g - 11 * k, 0, 0.8 * tr] }, head: { r: [6 * g - 14 * k, 0, 1.5 * tr] }, jaw: { r: [34 * k + 2 * tr, 0, 0] }, ...eyes(0.6 * g), ...ears(-14 * k), ...arms(u, [[0, 'guard'], [0.18, 'clutch'], [0.36, 'high'], [0.84, 'high'], [1, 'guard']]),
        ...shade(u, { g: 1.6, cycles: 3, up: 18 * k }), ...tail(u, { amp: 9, cycles: 2, lift: 6 * k }),
      };
    },
  },

  // sent out: it uncurls out of its own smoke
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return {
        ...stance([0, -0.3 * c, -0.25 - 2.4 * c + 0.4 * over]), body: { r: [8 * c - 2 * over, 0, 0] }, chest: { r: [13 * c - 4 * over, 0, 0] }, head: { r: [-7 * c - 6 * over, 0, 0] }, jaw: { r: [1.4 + 14 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0), ...ears(-26 * c), ...arms(u, [[0, 'ground'], [0.3, 'ground'], [0.8, 'guard']]),
        ...merge(shade(u, { g: 1, cycles: 1, back: 4 * c, up: 10 * c }), { wisp1: { s: 1 + 0.7 * c }, wisp2: { s: 1 + 0.7 * c }, wisp3: { s: 1 + 0.7 * c } }), ...tail(u, { amp: 5, curl: 6 * c }),
      };
    },
  },

  // recalled: it sinks back into itself, hands drawn in
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return { ...stance([0, 0.4 * k, -0.25 - 0.9 * k]), body: { r: [5 * k, 0, 0] }, chest: { r: [8 * k, 0, 0] }, head: { r: [9 * k, 0, 0] }, jaw: { r: [1, 0, 0] }, ...eyes(k), ...ears(-14 * k), ...arms(u, [[0, 'guard'], [0.5, 'clutch']]), ...shade(u, { g: 0.7, cycles: 1, up: 5 * k }), ...tail(u, { amp: 4, curl: 3 * k }) };
    },
  },
};

// what hangs off the claws cannot hang when the arms go up: it is shaken off (shrunk into the hand) and wells up again afterwards
const drips = (n, u) => { const off = { windup: smooth(u / 0.3), lunge: 1 - smooth((u - 0.75) / 0.25), hurt: smooth(u / 0.12), recoil: win(u, 0, 1, 0.15), celebrate: win(u, 0.02, 1, 0.16), faint: smooth(u / 0.1), enter: 1 - smooth((u - 0.7) / 0.3) }[n] ?? 0; const q = { s: 1 - 0.98 * off }; return { dripL: q, dripR: q }; };

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u), drips(n, u)) }])) });

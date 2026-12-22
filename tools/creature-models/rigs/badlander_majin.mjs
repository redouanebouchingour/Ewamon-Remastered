// Badlander Majin's rig: the outlaw beast gone to embers. The model is a sculpt (sculpt/badlander_majin.mjs) with its own
// skin weights; this file has the skeleton and the clips.
//
// Hunched and heavy: feet planted by IK, arms that swing like an ape's and rake with the claws (claw, rx > 0 curls them).
// The duster (cape1, cape2, capeL / R), the rags of the shirt (strip), the rope at its hip and the burning tails of
// the scarf (fire0, fire1: three links each) all follow through.
import { HEAD, J, PAW } from '../sculpt/badlander_majin.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';

const SIDES = ['L', 'R'];
const PR = euler([0, 1, 2].map((i) => PAW.map((a) => a[i])));
const pawRot = (s) => (s === 'L' ? PR : [PR[0], -PR[1], -PR[2]]);
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head },
  { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [HEAD.pitch, s === 'L' ? -26 : 26, 0] })),
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] },
    { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s], rot: pawRot(s) }, { name: `claw${s}`, parent: `hand${s}`, at: J.claw[s], rot: pawRot(s) },
    { name: `strip${s}`, parent: 'body', at: J.strip[s] },
  ]),
  { name: 'cape1', parent: 'chest', at: J.cape1 }, { name: 'cape2', parent: 'cape1', at: J.cape2 }, { name: 'capeL', parent: 'cape1', at: J.capeL }, { name: 'capeR', parent: 'cape1', at: J.capeR },
  { name: 'rope', parent: 'body', at: J.rope },
  ...[0, 1].flatMap((i) => [1, 2, 3].map((k) => ({ name: `fire${i}${k}`, parent: k === 1 ? 'chest' : `fire${i}${k - 1}`, at: J.fire[i][k - 1] }))),
];

// ---- pieces ---------------------------------------------------------------------------------------------------------

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] directions, written for the left arm; the right one mirrors x. */
const ARMS = {
  raise: [[0.95, -0.15, 0.55], [0.1, -0.35, 1]],        // the paw thrown up to rake
  rake: [[0.5, -1, -0.15], [-0.45, -0.85, -0.45]],      // and down across the foe
  back: [[0.7, 0.55, -0.7], [0.45, -0.35, -0.9]],
  spread: [[1, -0.1, -0.05], [0.72, -0.55, 0.6]],       // the snarl: claws wide
  block: [[0.5, -0.95, 0.05], [-0.55, -0.45, 0.8]],
  flung: [[1, 0.05, -0.1], [0.75, -0.45, 0.5]],
  low: [[0.55, -0.45, -0.85], [0.1, -0.5, -0.9]],       // knuckles on the ground
  hat: [[0.62, -0.72, 0.42], [-0.85, -0.02, 0.78]],      // two claws to the brim
  reach: [[0.8, -0.8, -0.25], [0.15, -0.95, 0.12]],
  hip: [[0.75, 0.2, -0.75], [-0.35, -0.55, -0.7]],      // hanging by the holster
};
const { arm, arms } = armPoser(J, ARMS);
const G = [[0, 'guard']];
const sway = (u, g = 1, c = 1) => ({ ...arm('L', u, G, [0.03 * g * osc(u, c, 0.1), 0.05 * g * osc(u, c, 0.2), 0.03 * g * osc(u, 2 * c, 0.1)]), ...arm('R', u, G, [-0.03 * g * osc(u, c, 0.35), 0.05 * g * osc(u, c, 0.55), 0.03 * g * osc(u, 2 * c, 0.3)]) });
const claws = (l, r = l) => ({ clawL: { r: [l, 0, 0] }, clawR: { r: [r, 0, 0] } });
const jaw = (a) => ({ jaw: { r: [a, 0, 0] } });
/** Everything that hangs or burns: `g` how hard it moves, `back` how far it streams behind, `up` how high the fire stands. */
const cloth = (u, { g = 1, c = 2, back = 0, up = 0 } = {}) => {
  const w = (a, ph, k = c) => a * g * osc(u, k, ph);
  return {
    cape1: { r: [w(1.2, 0.1) + back * 0.35, 0, w(1, 0.4)] }, cape2: { r: [w(2.6, -0.1) + back * 0.6, 0, w(1.6, 0.2)] }, capeL: { r: [w(2.4, 0.05) + back * 0.6, w(1.8, 0.3), w(2.2, 0.15) + back * 0.25] }, capeR: { r: [w(2.4, 0.55) + back * 0.6, w(1.8, 0.8), w(2.2, 0.65) - back * 0.25] },
    stripL: { r: [w(2.4, 0.2) + back * 0.5, w(2, 0.45), 0] }, stripR: { r: [w(2.4, 0.6) + back * 0.5, w(2, 0.85), 0] }, rope: { r: [w(2.4, 0.3) + back * 0.4, w(2.2, 0.55), 0] },
    ...Object.fromEntries([0, 1].flatMap((i) => [1, 2, 3].map((k) => [`fire${i}${k}`, { r: [w(2 + 1.8 * k, 0.4 * i - 0.14 * k) + back * 0.45, w(2.4 + 2.2 * k, 0.25 + 0.4 * i - 0.14 * k) - up * 0.5, w(1.6 + 1.6 * k, 0.6 + 0.4 * i - 0.14 * k)] }]))),
  };
};

// ---- clips ----------------------------------------------------------------------------------------------------------

const clips = {
  // it breathes like a forge; the claws open and close, the fire at its neck never still
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.3, 13], [0.46, 13], [0.6, -11], [0.8, -11], [0.94, 0]]);
      return { ...stance([0.5 * osc(u, 1), 0.2 * osc(u, 1, 0.25), -0.45 - 0.3 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1), 0]), body: { r: [1 + 0.7 * br, -0.8 * osc(u, 1), 1 * osc(u, 1, 0.1)] }, chest: { r: [-1.6 * osc(u, 2, 0.1), 0, look * 0.12], s: [1 + 0.012 * br, 1 + 0.018 * br, 1] }, head: { r: [1.4 * osc(u, 2, 0.4), look * 0.2, look] },
        ...jaw(1 + 1.5 * osc(u, 2, 0.5) + 5 * win(u, 0.62, 0.76, 0.05)), ...eyes(blinks(u, [[0.36, 0.39], [0.86, 0.89]])), ...sway(u), ...claws(4 + 12 * osc(u, 2, 0.15), 4 + 12 * osc(u, 2, 0.5)), ...cloth(u) };
    },
  },

  // a prowl: the weight rolls over each boot, the arms swing low
  walk: {
    seconds: 0.96,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.57; const Q = 4.4; const x = (s === 'L' ? -1 : 1) * 1.2;
        if (v < down) { const q = v / down; return { p: [x, Q * (2 * q - 1), 0.7 * smooth((q - 0.78) / 0.22)], r: [-12 * smooth(1 - q / 0.15) + 18 * smooth((q - 0.74) / 0.26), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x, Q * (1 - 2 * smooth(q)), 0.7 * (1 - q) + 2.5 * Math.sin(Math.PI * q)], r: [K(q, [[0, 18], [0.35, 26], [0.8, -10], [1, -12]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return { ...stance([0.9 * osc(u, 1, 0.02), -0.4, -0.95 + 0.4 * osc(u, 2, -0.05)], [3, 1.8 * osc(u, 1, 0.02), 3 * s], { L: foot('L'), R: foot('R') }), body: { r: [4, -2.2 * osc(u, 1, 0.02), -3 * s] }, chest: { r: [2, 0, -6 * s] }, head: { r: [-6 + 1.2 * osc(u, 2, 0.1), 0, 6 * s] },
        ...jaw(1), ...eyes(0.1), ...arm('L', u, G, [0, 0.4 * s, 0.03 * osc(u, 2)]), ...arm('R', u, G, [0, -0.4 * s, 0.03 * osc(u, 2)]), ...claws(12), ...cloth(u, { g: 1.5, back: 9 }) };
    },
  },

  // fidget: the head swings round, the eyes narrow, the left paw drifts to the holster
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.95, 0]]);
      return { ...stance([0.7 * on, 0, -0.45 - 0.4 * on + 0.2 * osc(u, 2)]), body: { r: [2 * on, 0, 5 * on] }, chest: { r: [2 * on, 0, 7 * on] }, head: { r: [3 * on, 4 * on, 20 * on] }, ...jaw(1 + 4 * win(u, 0.4, 0.62, 0.08)), ...eyes(0.45 * on * win(u, 0.2, 0.74, 0.08) + blinks(u, [[0.86, 0.9]])), ...arm('R', u, G), ...arm('L', u, [[0, 'guard'], [0.24, 'hip'], [0.72, 'hip'], [0.96, 'guard']]), ...claws(4 + 16 * on * Math.max(0, osc(u, 5)), 4), ...cloth(u) };
    },
  },

  // fidget: two claws to the brim, and a slow nod
  idle_tiphat: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.26, 1], [0.64, 1], [0.92, 0]]); const nod = win(u, 0.34, 0.6, 0.1);
      return { ...stance([-0.4 * on, 0, -0.45 - 0.3 * nod]), body: { r: [1 * on, 0, -3 * on] }, chest: { r: [3 * nod, 0, -4 * on] }, head: { r: [2 * on + 8 * nod, -5 * on, 4 * on] }, ...jaw(1), ...eyes(0.25 * on + 0.5 * nod), ...arm('L', u, [[0, 'guard'], [0.28, 'hat'], [0.62, 'hat'], [0.94, 'guard']]), ...arm('R', u, G), ...claws(4 + 22 * on, 4), ...cloth(u) };
    },
  },

  // fidget: it hunches, claws out, and snarls; the fire roars up
  idle_snarl: {
    seconds: 2.6,
    pose: (t, u) => {
      const g = win(u, 0.02, 0.24, 0.1); const on = K(u, [[0.14, 0], [0.28, 1], [0.7, 1], [0.9, 0]]); const q = Math.sin(TAU * 18 * u) * win(u, 0.26, 0.7, 0.06);
      return { ...stance([0.07 * q, -0.4 * on, -0.45 - 0.8 * g - 1.5 * on]), body: { r: [4 * g + 5 * on, 0, 0.4 * q] }, chest: { r: [4 * g + 2 * on, 0, 0.6 * q], s: [1 + 0.03 * on, 1 + 0.04 * on, 1] }, head: { r: [6 * g - 9 * on, 0, 1 * q + 5 * Math.sin(TAU * 2 * u) * on] }, ...jaw(1 + 24 * on + 1.5 * q), ...eyes(0.4 * g), ...arms(u, [[0, 'guard'], [0.3, 'spread'], [0.7, 'spread'], [0.94, 'guard']], [0, 0, 0.012 * q]), ...claws(4 - 14 * on), ...cloth(u, { g: 1 + 0.8 * on, up: 14 * on }) };
    },
  },

  // battle: the right paw goes up and back, the left one reaches
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0.7 * w, 1.6 * w, -0.45 - 1.2 * w], [0, 0, -3 * w]), body: { r: [-3 * w, 0, -9 * w] }, chest: { r: [-4 * w, 0, -15 * w] }, head: { r: [3 * w, 0, 22 * w] }, ...jaw(1 + 8 * w), ...eyes(0.2 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'raise']]), ...arm('L', u, [[0, 'guard'], [0.85, 'reach']]), ...claws(4 + 10 * w, 4 - 16 * w), ...cloth(u, { g: 0.4, c: 1, back: -8 * w }) }; },
  },

  // battle: the rake, the whole shoulder behind it; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const p = K(u, [[0, 1], [0.3, 0]]); const h = K(u, [[0.06, 0], [0.4, 1], [0.64, 1], [1, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 30 * h - 24 * p;
      return { ...stance([0.7 * p - 0.5 * h, 1.6 * p - 3.6 * h, -0.45 - 1.2 * p - 2.0 * h], [4 * h, 0, 0], { R: { p: [0, -4.2 * step, 1.3 * air], r: [-9 * air, 0, 0] } }), body: { r: [-3 * p + 8 * h, 0, 0.36 * tw] }, chest: { r: [-4 * p + 8 * h, 0, 0.64 * tw] }, head: { r: [3 * p - 13 * h, 0, -0.85 * tw] },
        ...jaw(9 * p + 24 * h), ...eyes(0.2), ...arm('R', u, [[0, 'raise'], [0.1, 'raise'], [0.4, 'rake'], [0.64, 'rake'], [1, 'guard']]), ...arm('L', u, [[0, 'reach'], [0.38, 'back'], [0.64, 'back'], [1, 'guard']]), ...claws(14, -12 * p + 34 * h), ...cloth(u, { g: 0.5, c: 1, back: -8 * p + 24 * h }) };
    },
  },

  // battle: hit. The head snaps round, the arms fly
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return { ...stance([0.5 * q, 1.9 * k, -0.45 - 1.2 * k], [-3 * k, 0, 2 * q]), body: { r: [-7 * k, 2 * q, 0] }, chest: { r: [-8 * k, 0, 4 * q - 7 * k] }, head: { r: [-14 * k, 4 * q, 6 * q + 8 * k] }, ...jaw(1 + 18 * k), ...eyes(u > 0.06 ? 1 : 0), ...arms(k, [[0, 'guard'], [1, 'flung']]), ...claws(4 - 14 * k), ...cloth(u, { g: 1.4, back: -13 * k }) }; },
  },

  // battle: a smaller blow, taken behind both forearms
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 1.3 * k, -0.45 - 1.4 * k]), body: { r: [3 * k, 0, 0] }, chest: { r: [5 * k, 0, 0] }, head: { r: [7 * k, 0, 0] }, ...jaw(1), ...eyes(0.7 * k), ...arms(k, [[0, 'guard'], [1, 'block']]), ...claws(4 + 26 * k), ...cloth(u, { g: 0.6, c: 1, back: -8 * k }) }; },
  },

  // battle: knocked out. The knees go, it comes down on its knuckles, the hat over its eyes and the fire low
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const s = Math.sin(TAU * 1.5 * u) * (1 - d);
      return { ...stance([0.8 * s, 1.4 * j + 1.0 * d, -0.45 - 4.4 * d], [2 * d, 2 * s - 2 * d, 0], { R: { p: [-0.5 * d, 2.0 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.6 * d, -0.6 * d, 0], r: [0, 0, 8 * d] } }), body: { r: [-6 * j + 12 * d, 0, 0] }, chest: { r: [-6 * j + 13 * d, -3 * d, 3 * s] }, head: { r: [-12 * j + 6 * d, 7 * d, 5 * s] }, ...jaw(1 + 14 * j + 6 * d), ...eyes(Math.max(j, 1.6 * d)), ...arms(u, [[0, 'guard'], [0.14, 'flung'], [0.74, 'low']]), ...claws(4 + 18 * d), ...cloth(u, { g: 1 - 0.8 * d, back: -8 * j, up: -22 * d }) };
    },
  },

  // battle / evolution: it gathers, then throws its claws wide and howls
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.36, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k; return { ...stance([0.1 * q, 0, -0.45 - 1.8 * g - 0.6 * k]), body: { r: [6 * g - 4 * k, 0, 0.5 * q] }, chest: { r: [8 * g - 9 * k, 0, 0.7 * q], s: [1 + 0.04 * k, 1 + 0.05 * k, 1] }, head: { r: [9 * g - 13 * k, 0, 1 * q] }, ...jaw(1 + 30 * k + 2 * q), ...eyes(0.7 * g), ...arms(u, [[0, 'guard'], [0.18, 'block'], [0.38, 'spread'], [0.84, 'spread'], [1, 'guard']], [0, 0, 0.02 * q]), ...claws(4 + 24 * g - 16 * k), ...cloth(u, { g: 1.8, c: 3, up: 18 * k }) }; },
  },

  // sent out: it drops in on its knuckles, and rises under the brim
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.22) / 0.5); const o = win(u, 0.55, 0.98, 0.16); return { ...stance([0, -0.4 * c, -0.45 - 4.4 * c + 0.5 * o]), body: { r: [13 * c - 2 * o, 0, 0] }, chest: { r: [11 * c - 5 * o, 0, 0] }, head: { r: [-4 * c - 6 * o, 0, 0] }, ...jaw(1 + 14 * o), ...eyes(u < 0.24 ? 1 : 0), ...arms(u, [[0, 'low'], [0.3, 'low'], [0.82, 'guard']]), ...claws(4 + 14 * c - 8 * o), ...cloth(u, { g: 1.4, c: 1, back: 8 * c, up: 10 * o }) }; },
  },

  // recalled: a claw to the brim
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = win(u, 0, 1.2, 0.4); return { ...stance([0, 0.2 * k, -0.45 - 0.3 * k]), body: { r: [3 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [9 * k, -3 * k, 0] }, ...jaw(1), ...eyes(k), ...arm('L', u, [[0, 'guard'], [0.5, 'hat']]), ...arm('R', u, G), ...claws(4 + 18 * k, 4), ...cloth(u, { g: 0.8, c: 1 }) }; },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

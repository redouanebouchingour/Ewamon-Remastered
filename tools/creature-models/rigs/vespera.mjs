// Vespera's rig: the Mind. It hovers with its feet dangling and never touches what it moves: the body stays calm while four
// floating hands drift, orbit, flex and fling. The model is a sculpt (sculpt/vespera.mjs) with its own skin weights.
//
// Each floating arm is three joints: halo<U|L><L|R> (off the root, in the creature's axes, so an offset moves it), its
// hand turning about the forearm inside the ring (rz), and the fingers (claw, rx > 0 curls them). Ears, the fins under
// them, the sigil on the brow (sigil) and the diamond (core) have joints of their own. `signature` is the body of its film.
import { J, TAIL_JOINTS, armFrame } from '../sculpt/vespera.mjs';
import { K, TAU, both, merge, mirror, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler } from './lib/limbs.mjs';
import { eyeSlits } from './lib/pose.mjs';
import { KEYS, TT, atHome, strainOf, swell, trailing } from './lib/signature.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const turned = (w, s) => { const B = armFrame(w); const [x, y, z] = euler([0, 1, 2].map((i) => B.map((a) => a[i]))); return s === 'L' ? [x, y, z] : [x, -y, -z]; };

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'core', parent: 'chest', at: J.core },
  { name: 'head', parent: 'chest', at: J.head },
  { name: 'sigil', parent: 'head', at: J.sigil },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [0, s === 'L' ? -26 : 26, 0] },
    { name: `ear${s}`, parent: 'head', at: J.ear[s] },
    { name: `fin${s}`, parent: 'head', at: J.fin[s] },
    { name: `leg${s}`, parent: 'body', at: J.hip[s] },
    { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] },
    { name: `foot${s}`, parent: `shin${s}`, at: J.hock[s] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
  ...['U', 'L'].flatMap((w) => SIDES.flatMap((s) => [
    { name: `halo${w}${s}`, parent: 'root', at: J[`halo${w}`][s] },
    { name: `hand${w}${s}`, parent: `halo${w}${s}`, at: J[`halo${w}`][s], rot: turned(w, s) },
    { name: `claw${w}${s}`, parent: `hand${w}${s}`, at: J[`claw${w}`][s], rot: turned(w, s) },
  ])),
];

// ---- pieces ---------------------------------------------------------------------------------------------------------

/** fn(w, phase, s) => { halo, hand, claw } written for the left arm; the right one is mirrored, half a beat behind. */
function arms(fn) {
  const out = {};
  for (const [w, ph] of [['U', 0], ['L', 0.25]]) for (const s of SIDES) {
    const q = fn(w, ph + (s === 'R' ? 0.5 : 0), s); const m = s === 'R' ? mirror : (x) => x;
    for (const k of ['halo', 'hand', 'claw']) if (q[k]) out[`${k}${w}${s}`] = m(q[k]);
  }
  return out;
}
/** The hands' slow drift: a loop, a bob, the hand turning in its ring, the fingers never quite still. */
const drift = (u, g = 1, c = 1) => arms((w, ph) => ({
  halo: { p: [0.3 * g * osc(u, c, ph + 0.1), 0.6 * g * osc(u, c, ph + 0.25), 0.75 * g * osc(u, c, ph)], r: [3 * g * osc(u, c, ph + 0.3), 4 * g * osc(u, c, ph), 4 * g * osc(u, c, ph + 0.6)] },
  hand: { r: [0, 0, 12 * g * osc(u, c, ph + 0.15)] }, claw: { r: [6 + 10 * g * osc(u, 2 * c, ph + 0.4), 0, 0] },
}));
/** The legs dangle: the left one straight, the right one drawn up; `back` trails both, `g` how much they swing. */
const legs = (u, { g = 1, c = 1, back = 0, tuck = 0 } = {}) => ({
  legL: { r: [3 + back - 16 * tuck + 2.5 * g * osc(u, c, 0.1), 0, 0] }, shinL: { r: [4 + 0.5 * back + 24 * tuck + 4 * g * osc(u, c, -0.05), 0, 0] }, footL: { r: [2 + 0.3 * back + 5 * g * osc(u, c, -0.2), 0, 0] },
  legR: { r: [-17 + back - 14 * tuck + 2.5 * g * osc(u, c, 0.45), 0, 0] }, shinR: { r: [30 + 0.4 * back + 18 * tuck + 4 * g * osc(u, c, 0.3), 0, 0] }, footR: { r: [6 + 0.3 * back + 5 * g * osc(u, c, 0.15), 0, 0] },
});
const swish = (u, { g = 1, c = 1, lift = 0 } = {}) => merge(wave(tails, u, { cycles: c, lag: 0.1, amp: [2 * g, 0, 5 * g], grow: 0.15 }), Object.fromEntries(tails.map((n) => [n, { r: [lift, 0, 0] }])));
const ears = (back = 0, out = 0) => ({ ...both('ear', { r: [back, out, 0] }), ...both('fin', { r: [0, out * 0.6, back * 0.5] }) });
const glow = (sig, core = sig * 0.5) => ({ sigil: { s: 1 + sig }, core: { s: 1 + core } });
const eyes = (shut) => eyeSlits(shut);
const lift = (x = 0, y = 0, z = 0, r = [0, 0, 0]) => ({ root: { p: [x, y, z], r } });

// ---- clips ----------------------------------------------------------------------------------------------------------

const windArms = (w) => arms((k) => ({ halo: { p: [0.6 * w, 3.4 * w, (k === 'U' ? 2.2 : 3.6) * w], r: [0, -14 * w, 26 * w] }, hand: { r: [0, 0, -30 * w] }, claw: { r: [6 + 34 * w, 0, 0] } }));
const flingArms = (h) => arms((k) => ({ halo: { p: [-4.6 * h, (k === 'U' ? -10.5 : -8.5) * h, (k === 'U' ? 0.4 : 3.6) * h], r: [0, (k === 'U' ? 16 : -18) * h, -58 * h] }, hand: { r: [0, 0, 26 * h] }, claw: { r: [-14 * h, 0, 0] } }));

const clips = {
  // it hangs in the air, breathing slowly, the hands drifting each on their own beat
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.2, 0], [0.32, 10], [0.5, 10], [0.62, -7], [0.82, -7], [0.94, 0]]);
      return {
        ...lift(0.2 * osc(u, 1, 0.2), 0, 0.55 * osc(u, 1)), body: { r: [0.8 * osc(u, 1, 0.3), 0, 1.2 * osc(u, 1)] }, chest: { r: [-1.2 * osc(u, 2, 0.1), 0, look * 0.12], s: [1 + 0.01 * br, 1 + 0.015 * br, 1] },
        head: { r: [1.4 * osc(u, 2, 0.4), look * 0.25, look] }, ...eyes(0.06 + blinks(u, [[0.3, 0.34], [0.84, 0.88]])), ...ears(1.5 * osc(u, 2, 0.2) - 9 * win(u, 0.5, 0.56, 0.02), 1.2 * osc(u, 1)),
        ...legs(u), ...swish(u), ...drift(u), ...glow(0.05 * (0.5 + 0.5 * br)),
      };
    },
  },

  // it glides: the body leans in, the legs trail, the hands keep station a little behind
  walk: {
    seconds: 1.2,
    pose: (t, u) => ({
      ...lift(0, 0, 0.35 * osc(u, 1), [9, 0, 0]), body: { r: [2, 0, 2 * osc(u, 1)] }, chest: { r: [-1, 0, -1.5 * osc(u, 1)] }, head: { r: [-9 + osc(u, 1, 0.3), 0, 0] }, ...eyes(0.1), ...ears(9 + 1.5 * osc(u, 2), 2),
      ...legs(u, { back: 13, g: 1.6 }), ...swish(u, { g: 1.2, lift: 3 }),
      ...merge(drift(u, 0.7), arms(() => ({ halo: { p: [-0.4, 1.6, 0], r: [0, 0, 10] } }))), ...glow(0.05),
    }),
  },

  // fidget: a glance aside; one hand beckons what it sees
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]); const beckon = win(u, 0.3, 0.7, 0.1) * Math.max(0, osc(u, 4));
      return {
        ...lift(0, 0, 0.5 * osc(u, 1)), body: { r: [0, 0, 4 * on] }, chest: { r: [0, 0, 6 * on] }, head: { r: [2 * on, 9 * on, 20 * on] }, ...eyes(0.3 * on + blinks(u, [[0.86, 0.9]])),
        ...ears(-4 * on, 0), ...legs(u), ...swish(u, { c: 2 }),
        ...merge(drift(u, 0.8), { haloUL: { p: [-0.8 * on, -2.6 * on, 0.6 * on], r: [0, 0, -14 * on] }, clawUL: { r: [46 * beckon, 0, 0] } }), ...glow(0.06 * on),
      };
    },
  },

  // fidget: the four hands go once round it, the upper pair one way and the lower pair the other, wide of the face
  idle_ring: {
    seconds: 3.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.12, 1], [0.88, 1], [1, 0]]); const th = 360 * smooth((u - 0.06) / 0.88); const out = {};
      for (const [w, dir] of [['U', 1], ['L', -1]]) for (const s of SIDES) {
        const c = J[`halo${w}`][s]; const a = (dir * th * Math.PI) / 180; const k = 1 + 0.18 * on;
        const x = (c[0] * Math.cos(a) - c[1] * Math.sin(a)) * k; const y = (c[0] * Math.sin(a) + c[1] * Math.cos(a)) * k; const ph = (w === 'U' ? 0 : 0.25) + (s === 'R' ? 0.5 : 0);
        out[`halo${w}${s}`] = { p: [x - c[0], y - c[1], (w === 'U' ? 1.6 : -2.2) * on + 0.5 * osc(u, 2, ph) * on], r: [0, 0, dir * th] };
        out[`hand${w}${s}`] = { r: [0, 0, (s === 'L' ? 1 : -1) * 26 * osc(u, 1, ph) * on] }; out[`claw${w}${s}`] = { r: [6 + 10 * osc(u, 3, ph) * on, 0, 0] };
      }
      return {
        ...lift(0, 0, 1.6 * on + 0.4 * osc(u, 2)), body: { r: [-2 * on, 0, 0] }, chest: { r: [-3 * on, 0, 0] }, head: { r: [-6 * on, 0, 4 * osc(u, 1) * on] }, ...eyes(0.06 + 0.45 * on), ...ears(4 * on, 3 * on),
        ...legs(u, { tuck: 0.4 * on }), ...swish(u, { g: 1.3 }), ...out, ...glow(0.14 * on + 0.08 * on * osc(u, 4)),
      };
    },
  },

  // fidget: the upper hands steeple before its chest, the lower ones open; the eyes close and the sigil flares
  idle_steeple: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.24, 1], [0.76, 1], [1, 0]]); const flare = win(u, 0.32, 0.7, 0.1) * (0.75 + 0.25 * Math.sin(TAU * 3 * u));
      return {
        ...lift(0, 0, 0.5 * osc(u, 1) + 0.9 * on), body: { r: [-1 * on, 0, 0] }, chest: { r: [2 * on, 0, 0] }, head: { r: [6 * on, 0, 0] }, ...eyes(0.06 + 1.1 * on), ...ears(6 * on, 0), ...legs(u, { tuck: 0.9 * on }), ...swish(u),
        ...merge(drift(u, 1 - 0.8 * on), arms((w) => (w === 'U'
          ? { halo: { p: [-4.6 * on, -7.6 * on, -5.4 * on], r: [0, 0, -100 * on] }, hand: { r: [0, 0, 60 * on] }, claw: { r: [8 * on, 0, 0] } }
          : { halo: { p: [0.6 * on, -0.6 * on, 0.8 * on], r: [0, -14 * on, 0] }, hand: { r: [0, 0, 70 * on] }, claw: { r: [14 * on, 0, 0] } }))),
        ...glow(0.35 * flare, 0.2 * flare),
      };
    },
  },

  // battle: all four hands draw back and clench; the body only settles a hair
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.8);
      return { ...lift(0, 0.8 * w, 0.8 * w), body: { r: [-3 * w, 0, 0] }, chest: { r: [-3 * w, 0, 0] }, head: { r: [6 * w, 0, 0] }, ...eyes(0.06 + 0.3 * w), ...ears(12 * w, 0), ...legs(u, { g: 0, tuck: 0.6 * w }), ...swish(u, { g: 0, lift: -5 * w }), ...windArms(w), ...glow(0.25 * w) };
    },
  },

  // battle: the hands shoot at the foe, palms open, converging; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const back = K(u, [[0, 1], [0.1, 1], [0.32, 0]]); const hit = K(u, [[0.08, 0], [0.4, 1], [0.64, 1], [1, 0]]);
      const A = windArms(1); const B = flingArms(1); const out = {};
      for (const j of Object.keys(A)) { out[j] = {}; for (const k of ['p', 'r']) if (A[j][k]) out[j][k] = A[j][k].map((v, i) => v * back + B[j][k][i] * hit); }
      return {
        ...lift(0, 0.8 * back - 1.6 * hit, 0.8 * back, [5 * hit, 0, 0]), body: { r: [-3 * back + 3 * hit, 0, 0] }, chest: { r: [-3 * back + 5 * hit, 0, 0] }, head: { r: [6 * back - 8 * hit, 0, 0] }, ...eyes(0.3 * back), ...ears(14, 0),
        ...legs(u, { g: 0, back: 16 * hit, tuck: 0.6 * back }), ...swish(u, { g: 0, lift: -5 * back + 7 * hit }), ...out, ...glow(0.25 * back + 0.35 * hit),
      };
    },
  },

  // battle: hit. It is knocked back through the air, the halos rattle outwards
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...lift(0.5 * sh, 2 * k, 0.4 * k, [-9 * k, 3 * sh, 0]), body: { r: [4 * k, 0, 3 * sh] }, chest: { r: [6 * k, 0, 4 * sh] }, head: { r: [-12 * k, 6 * sh, 8 * k] }, ...eyes(u > 0.06 ? 1 : 0), ...ears(22 * k, 6 * k),
        ...legs(u, { g: 0, back: -20 * k }), ...swish(u, { g: 0.6, lift: -8 * k }), ...glow(-0.15 * k),
        ...arms((w, ph) => ({ halo: { p: [1.4 * k, 1.8 * k, (ph > 0.5 ? 0.9 : -0.9) * sh], r: [8 * sh, 0, 18 * k] }, hand: { r: [0, 0, 25 * sh] }, claw: { r: [6 - 20 * k, 0, 0] } })),
      };
    },
  },

  // battle: a smaller blow: the upper hands snap up before it
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.4, 1], [0.6, 1], [1, 0]]);
      return {
        ...lift(0, 1.2 * k, 0, [-3 * k, 0, 0]), chest: { r: [4 * k, 0, 0] }, head: { r: [6 * k, 0, 0] }, ...eyes(0.6 * k), ...ears(14 * k, 0), ...legs(u, { g: 0, back: -8 * k }), ...swish(u, { g: 0 }), ...glow(0.1 * k),
        ...arms((w) => ({ halo: w === 'U' ? { p: [-3.4 * k, -4.6 * k, -1.8 * k], r: [0, -20 * k, -30 * k] } : { p: [0.8 * k, 1 * k, 0], r: [0, 0, 10 * k] }, claw: { r: [6 - 12 * k, 0, 0] } })),
      };
    },
  },

  // battle: knocked out. The hands go limp and sink with their halos, and it folds up onto the ground
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.22, 0.05); const d = smooth((u - 0.16) / 0.62);
      return {
        ...lift(0, 1.4 * j + 0.8 * d, 0.6 * j - 7.2 * d, [-6 * j + 8 * d, 0, -7 * d]), body: { r: [8 * d, 0, 0] }, chest: { r: [16 * d - 5 * j, 0, 0] }, head: { r: [-12 * j + 24 * d, 12 * d, 0] }, ...eyes(Math.max(j, 1.6 * d)), ...ears(20 * d + 14 * j, -8 * d),
        legL: { r: [3 - 58 * d, 0, -6 * d] }, shinL: { r: [4 + 102 * d, 0, 0] }, footL: { r: [2 + 12 * d, 0, 0] }, legR: { r: [-17 - 40 * d, 0, 6 * d] }, shinR: { r: [30 + 78 * d, 0, 0] }, footR: { r: [6 + 10 * d, 0, 0] },
        ...swish(u, { g: 1 - d, lift: 3 * d }), ...glow(-0.35 * d),
        ...arms((w) => ({ halo: { p: [1.4 * j - 0.6 * d, 0.6 * d, -(w === 'U' ? 8.1 : 4.6) * d], r: [0, (w === 'U' ? 34 : 14) * d, 8 * d] }, hand: { r: [0, 0, 18 * d] }, claw: { r: [6 + 34 * d, 0, 0] } })),
      };
    },
  },

  // battle / evolution: it rises, the hands thrown high and wide, everything that glows flaring
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.24, 0.1); const k = K(u, [[0.14, 0], [0.34, 1], [0.86, 1], [1, 0]]);
      return {
        ...lift(0, 0, -1.4 * g + 3 * k), body: { r: [4 * g - 4 * k, 0, 0] }, chest: { r: [5 * g - 9 * k, 0, 0] }, head: { r: [6 * g - 8 * k, 0, 0] }, ...eyes(0.9 * g), ...ears(8 * g - 5 * k, 4 * k), ...legs(u, { g: 0, back: 8 * k, tuck: 0.7 * g }), ...swish(u, { g: 1.6 }), ...glow(0.3 * k),
        ...arms((w, ph) => ({ halo: { p: [(-2.4 * g + 0.6 * k), -1.5 * g, (w === 'U' ? 3 : 1.6) * k + 0.3 * osc(u, 3, ph)], r: [0, (w === 'U' ? -26 : -34) * k, 0] }, hand: { r: [0, 0, 360 * smooth((u - 0.1) / 0.75)] }, claw: { r: [6 + 30 * g - 20 * k, 0, 0] } })),
      };
    },
  },

  // sent out: the halos flare open round it and it unfolds
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const on = smooth((u - 0.12) / 0.5); const over = win(u, 0.5, 0.95, 0.12);
      return {
        ...lift(0, 0, -2 * (1 - on) + 0.8 * over), body: { r: [10 * (1 - on), 0, 0] }, chest: { r: [14 * (1 - on) - 3 * over, 0, 0] }, head: { r: [14 * (1 - on) - 4 * over, 0, 0] }, ...eyes(u < 0.4 ? 1 : 0), ...ears(14 * (1 - on), 0), ...legs(u, { g: 0, tuck: 1.6 * (1 - on) }), ...swish(u, { g: 0.6 }), ...glow(0.25 * over),
        ...arms((w) => ({ halo: { p: [-3.4 * (1 - on), 0, (w === 'U' ? -3 : 3) * (1 - on)], r: [0, 0, 60 * (1 - on)], s: 0.12 + 0.88 * on + 0.06 * over }, hand: { r: [0, 0, -120 * (1 - on)] }, claw: { r: [6 + 30 * (1 - on) - 10 * over, 0, 0] } })),
      };
    },
  },

  // recalled: the hands draw in, the upper left one waves
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.34); const wv = Math.sin(TAU * 2 * u) * k;
      return {
        ...lift(0, 0, 0.6 * k), chest: { r: [3 * k, 0, 0] }, head: { r: [7 * k, 0, 0] }, ...eyes(k), ...ears(4 * k, 0), ...legs(u, { g: 0, tuck: 0.7 * k }), ...swish(u, { g: 0.6 }), ...glow(0.1 * k),
        ...arms((w, ph, s) => ({ halo: { p: [-1.8 * k, -1 * k, 0.8 * k], r: [0, w === 'U' && s === 'L' ? -26 * k + 14 * wv : 0, 0] }, claw: { r: [6 - 8 * k, 0, 0] } })),
      };
    },
  },
};

// ---- the signature: Fourfold Halo -------------------------------------------------------------------------------------

/** The four hands as a clock face round its middle: where each stands at rest (angle, radius) and where it locks. */
const DIAL = { mid: [0, -1.2, 22.7], r: 18, slot: { UL: 45, LL: -45, UR: 135, LR: 225 } };
const D2R = Math.PI / 180;
/** When each hand strikes (seconds): the four hits of the move, 220 ms apart. The last one is all four closing at once. */
const BLOWS = { UL: 2.1, LR: 2.32, UR: 2.54, LL: 2.76 };
/**
 * Fourfold Halo, the film (3.6 s): it bows its head and shuts its eyes; the eye on its brow opens; it draws its legs up and rises while the
 * four hands turn once round it like the hands of a clock, and lock in a perfect cross. Nothing moves. At 1.60 all four are flung open at
 * the foe, then each hand strikes in its turn, and the last blow is all of them closing.
 */
clips.signature = {
  seconds: TT, at: [...KEYS, 2.07, 2.1, 2.29, 2.32, 2.51, 2.54, 2.73, 2.76],
  pose: (t) => {
    const u = t / TT; const bow = swell(t, 0.02, 0.2, 0.26, 0.52); const rise = swell(t, 0.4, 1.05, 2.86, 3.4); const third = swell(t, 0.26, 0.4, 2.9, 3.3);
    const lock = swell(t, 0.42, 1.38, 1.585, 1.66); const strain = swell(t, 1.0, 1.2, 1.36, 1.42); const fling = swell(t, 1.585, 1.64, 1.84, 2.02); const close = swell(t, 2.68, 2.76, 2.96, 3.24);
    const sit = swell(t, 0.42, 0.95, 1.585, 1.8); const q = strain * strainOf(t); const w = strain * strainOf(t, 2); const turnBy = 360 * smooth((t - 0.44) / 0.92);
    const spring = Math.exp(-Math.max(0, t - 1.36) * 16) * Math.sin(Math.max(0, t - 1.36) * 60) * (t > 1.36 ? 1 : 0);   // the last tick of the clock
    const hands = {}; let jolt = 0; let side = 0;
    for (const k of Object.keys(DIAL.slot)) {
      const s = k[1]; const m = s === 'L' ? 1 : -1; const c = J[`halo${k[0]}`][s]; const up = k[0] === 'U' ? 1 : -1;
      const a0 = Math.atan2(c[2] - DIAL.mid[2], c[0] - DIAL.mid[0]) / D2R; const r0 = Math.hypot(c[0] - DIAL.mid[0], c[2] - DIAL.mid[2]);
      let own = DIAL.slot[k] - a0; own = ((own + 540) % 360) - 180;
      const a = (a0 + own * lock + turnBy + 3 * spring) * D2R; const r = r0 + (DIAL.r - r0) * lock;
      const p = [DIAL.mid[0] + r * Math.cos(a) - c[0], -1.4 * lock, DIAL.mid[2] + r * Math.sin(a) - c[2]];
      const hitAt = BLOWS[k]; const cock = swell(t, hitAt - 0.26, hitAt - 0.09, hitAt - 0.07, hitAt - 0.01); const blow = swell(t, hitAt - 0.07, hitAt, hitAt + 0.06, hitAt + 0.3);
      jolt += blow; side += blow * m;
      const push = 9 * fling - 3.4 * cock + 13 * blow + 9 * close;
      hands[`halo${k}`] = { p: [p[0] - m * (3 * fling + 5 * blow + 7.5 * close) + 0.12 * q, p[1] - push, p[2] - up * (1.4 * blow + 3.6 * close) + 0.12 * w], r: [0, -(own * lock + turnBy), m * (-46 * fling + 16 * cock - 62 * blow - 72 * close)], s: 1 + 0.12 * lock + 0.16 * blow };
      hands[`hand${k}`] = { r: [0, 0, m * (24 * lock + 30 * cock - 34 * blow)] };
      hands[`claw${k}`] = { r: [6 + 30 * bow - 14 * lock - 12 * fling + 52 * cock + 44 * blow + 34 * close + 2 * q, 0, 0] };
    }
    return {
      ...lift(-0.5 * side, 1.4 * rise - 2.2 * fling - 0.8 * jolt, 6.4 * rise - 0.8 * bow + 0.2 * osc(u, 3) * rise, [-3 * rise + 6 * fling + 2.4 * jolt, 0, 2.6 * side]),
      body: { r: [3 * bow - 2 * rise + 1.6 * jolt, 0, 1.6 * side] }, chest: { r: [7 * bow - 6 * rise + 6 * fling + 3 * jolt + 0.4 * q, 0, 3.4 * side + 0.4 * w] },
      head: { r: [19 * bow - 5 * rise * (1 - fling) + 0.6 * w - 3 * jolt, 0, -3 * side + 0.5 * q] },
      ...eyes(0.06 + Math.max(1.05 * swell(t, 0.02, 0.16, 1.585, 1.62), 0.3 * swell(t, 1.62, 1.7, 2.8, 3.1))), ...ears(12 * bow - 8 * rise + 14 * fling, 4 * rise),
      ...merge(legs(u, { g: 0.8, c: 2, tuck: 0.4 * bow, back: 9 * fling }), both('leg', { r: [-58 * sit, 0, 30 * sit] }), both('shin', { r: [84 * sit, 0, 0] }), both('foot', { r: [16 * sit, 0, 0] })), ...swish(u, { g: 1.3, c: 3, lift: 6 * rise }), ...hands,
      ...glow(0.5 * third + 0.35 * swell(t, 0.28, 0.38, 0.44, 0.7) + 0.06 * q, 0.3 * rise + 0.35 * fling + 0.2 * jolt),
    };
  },
};

const def = rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });
export default atHome(trailing(def, [
  [tails, { k: 80, c: 13, most: 13 }],
], { wind: (t) => [0, 40 * swell(t, 1.6, 1.68, 1.9, 2.3), 60 * swell(t, 0.5, 1.0, 1.3, 1.4)] }));

// Raikitsune's rig: the nine-tailed thunder fox. The model is a sculpt (sculpt/raikitsune.mjs) with its own skin weights; this
// file has the skeleton (its pivots) and the clips. The feet are planted by IK, the arms posed by direction; the right paw keeps
// the crackling orb (its own joint: it spins, swells and can be tossed). Every tail has two joints, so the fan sways, spreads and
// folds with its tips trailing; the scarf's two ribbons have two each.
import { HEAD, J, ORB, RIBBON, TAILS } from '../sculpt/raikitsune.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';
import { KEYS, TT, atHome, strainOf, swell, trailing } from './lib/signature.mjs';

const SIDES = ['L', 'R'];
const ears = (r, r2 = r) => ({ earL: { r }, earR: { r: [r2[0], -r2[1], -r2[2]] } });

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
  ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })),
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
  { name: 'orb', parent: 'handR', at: ORB.at },
  ...J.tail.flatMap((t, i) => [{ name: `tail${i + 1}a`, parent: 'body', at: t[0] }, { name: `tail${i + 1}b`, parent: `tail${i + 1}a`, at: t[1] }]),
  ...RIBBON.flatMap((pts, i) => [{ name: `rib${i + 1}a`, parent: 'chest', at: pts[0] }, { name: `rib${i + 1}b`, parent: `rib${i + 1}a`, at: pts[3] }]),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));

/** [upper arm, forearm] directions for the left arm; the right mirrors x. The right paw stays level under the orb (level()). */
const ARMS = {
  cast: [[0.35, -0.95, 0.0], [0.05, -1, 0.15]],        // the orb thrust out in front
  cocked: [[0.75, 0.55, -0.4], [0.35, -0.45, 0.35]],   // drawn back beside the shoulder
  claw: [[0.7, -0.6, -0.1], [0.1, -0.9, 0.55]],
  block: [[0.55, -0.8, -0.1], [-0.6, -0.45, 0.6]],
  high: [[0.8, -0.2, 0.55], [0.45, -0.3, 0.95]],
  wide: [[0.95, 0.05, 0.05], [0.7, -0.4, 0.6]],
  low: [[0.45, 0.05, -1], [0.25, -0.35, -0.9]],
  flung: [[0.9, 0.2, 0.0], [0.8, -0.3, 0.5]],
  // the signature: the orb held before the chest, drawn back for the leap, thrown forward into it, a paw on the ground
  hold: [[0.34, -0.86, -0.42], [-0.34, -0.8, 0.5]],
  spring: [[0.72, 0.62, -0.42], [0.5, 0.1, -0.86]],
  dive: [[0.3, -0.95, 0.1], [0.1, -1, -0.05]],
  prop: [[0.42, -0.62, -0.7], [0.06, -0.42, -0.95]],
  swept: [[0.85, 0.5, 0.12], [0.8, 0.45, 0.35]],
};
const { arm } = armPoser(J, ARMS);

/**
 * The nine tails: each sways on its own beat, its tip behind; `spread` fans them out (degrees at the ends of the row), `lift` swings the
 * whole fan back (+) or forward over the head (-), `curl` bends the tips.
 */
function fan(u, { cycles = 1, g = 1, spread = 0, lift = 0, curl = 0 } = {}) {
  return Object.assign({}, ...TAILS.map((t, i) => {
    const a = Math.sin((t.deg * Math.PI) / 180) || 0.02; const k = Math.max(-1, Math.min(1, t.deg / 100)); const ph = -0.09 * i; const c = Math.cos((t.deg * Math.PI) / 180);
    // out of the fan's plane: up-pointing tails tip about x, the side ones about z
    const out = (v) => [v * c, 0, -v * a];
    const add3 = (p, q) => p.map((x, j) => x + q[j]);
    return {
      [`tail${i + 1}a`]: { r: add3(out(-lift + 2.6 * g * osc(u, cycles, ph)), [0, spread * k + 2.2 * g * osc(u, cycles, 0.27 + ph), 0]) },
      [`tail${i + 1}b`]: { r: add3(out(-curl + 4.6 * g * osc(u, cycles, ph - 0.16)), [0, spread * 0.4 * k + 4.2 * g * osc(u, cycles, 0.11 + ph), 0]) },
    };
  }));
}
/** The scarf's ribbons: `back` how far they stream behind. */
const ribbons = (u, { g = 1, cycles = 2, back = 0 } = {}) => Object.assign({}, ...[1, 2].map((i) => ({
  [`rib${i}a`]: { r: [3 * g * osc(u, cycles, 0.2 * i), 4 * g * osc(u, cycles, 0.3 * i), 5 * g * osc(u, cycles, 0.4 * i) + back] },
  [`rib${i}b`]: { r: [6 * g * osc(u, cycles, 0.2 * i - 0.2), 6 * g * osc(u, cycles, 0.3 * i - 0.2), 8 * g * osc(u, cycles, 0.4 * i - 0.2) + back * 0.8] },
})));
/** The orb turning on itself, crackling (quick small beats), `s` its size, `p` off the paw. */
const orb = (u, { turns = 1, s = 1, p = [0, 0, 0], beats = 8 } = {}) => ({ orb: { r: [0, 0, 360 * turns * u], s: s * (1 + 0.035 * osc(u, beats)), p } });

const clips = {
  // light on its feet: the weight shifts, the ears flick, the tails breathe one after another
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.25, 13], [0.46, 13], [0.57, -11], [0.8, -11], [0.92, 0]]);
      return {
        ...stance([0.5 * osc(u, 1), 0.3 * osc(u, 1, 0.25), -0.4 - 0.28 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1), 0]),
        body: { r: [1 + 0.7 * br, -0.8 * osc(u, 1), 1.4 * osc(u, 1, 0.1)] }, chest: { r: [-1.5 * osc(u, 2, 0.1), 0, 1.6 * osc(u, 1, 0.1) + look * 0.15], s: [1 + 0.012 * br, 1 + 0.02 * br, 1] },
        head: { r: [1.4 * osc(u, 2, 0.4), look * 0.25, look] }, jaw: { r: [0.8 + 0.8 * osc(u, 2, 0.5), 0, 0] }, ...eyes(blinks(u, [[0.34, 0.37], [0.85, 0.88]])),
        ...ears([2 * osc(u, 2) - 14 * win(u, 0.62, 0.68, 0.02), 0, 0], [2 * osc(u, 2, 0.3) - 14 * win(u, 0.2, 0.26, 0.02), 0, 0]),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.05 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.05 * osc(u, 2, 0.35)]),
        ...fan(u), ...ribbons(u, { g: 0.8 }), ...orb(u, { turns: 1, beats: 16 }),
      };
    },
  },

  // a loping prowl, low, the fan folded back by the wind
  walk: {
    seconds: 0.72,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.55; const A = 4.6;
        const x = (s === 'L' ? -1 : 1) * 2.2; const y0 = (J.ankle.L[1] + J.ankle.R[1]) / 2 + 0.2 - J.ankle[s][1];
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.9 * smooth((q - 0.75) / 0.25)], r: [-10 * smooth(1 - q / 0.16) + 22 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down);
        return { p: [x * (1 - 0.25 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.9 * (1 - q) + 2.6 * Math.sin(Math.PI * q)], r: [K(q, [[0, 22], [0.35, 32], [0.8, -8], [1, -10]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([0.5 * osc(u, 1, 0.02), -0.4, -0.9 + 0.35 * osc(u, 2, -0.05)], [5, 1.2 * s, 3 * s], { L: foot('L'), R: foot('R') }),
        body: { r: [5, -1.2 * s, -3 * s] }, chest: { r: [3, 0, -5 * s] }, head: { r: [-11 + 1.4 * osc(u, 2, 0.1), 0, 5 * s] }, jaw: { r: [1, 0, 0] }, ...eyes(0.1), ...ears([-12 + 3 * osc(u, 2), 0, 0]),
        ...arm('L', u, [[0, 'guard']], [0, -0.35 * s, 0.06 * osc(u, 2, 0.2)]), ...arm('R', u, [[0, 'guard']], [0, 0.1 * s, 0.05 * osc(u, 2, 0.3)]),
        ...fan(u, { g: 1.3, lift: 9, curl: 8 }), ...ribbons(u, { g: 1.2, back: 16 }), ...orb(u, { beats: 4 }),
      };
    },
  },

  // fidget: one ear, then the head, goes to something over there
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]);
      return {
        ...stance([0.7 * on, -0.2 * on, -0.4 - 0.5 * on + 0.15 * osc(u, 2)]), body: { r: [2 * on, 0, 5 * on] }, chest: { r: [2 * on, 0, 8 * on] }, head: { r: [2 * on, 8 * on, 22 * on] }, jaw: { r: [0.8, 0, 0] },
        ...eyes(0.45 * on * win(u, 0.22, 0.75, 0.08) + blinks(u, [[0.86, 0.9]])), ...ears([-8 * on, 14 * win(u, 0.06, 0.6, 0.06), 0], [-18 * on, 0, 0]),
        ...arm('L', u, [[0, 'guard']], [0, -0.12 * on, 0]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.05 * on]), ...fan(u, { cycles: 1 }), ...ribbons(u), ...orb(u, { beats: 10 }),
      };
    },
  },

  // fidget: the nine tails open wide one after another like a peacock's, crackle, and fold back
  idle_fan: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.12, -0.35], [0.34, 1], [0.68, 1], [0.88, 0]]); const k = Math.max(0, on); const tr = osc(u, 26) * win(u, 0.36, 0.66, 0.05);
      return {
        ...stance([0, 0.2 * k, -0.4 - 0.9 * Math.max(0, -on) + 0.35 * k]), body: { r: [-3 * on, 0, 0] }, chest: { r: [-5 * on, 0, 0], s: [1 + 0.03 * k, 1 + 0.04 * k, 1] }, head: { r: [-6 * on, 0, 0] }, jaw: { r: [7 * k, 0, 0] },
        ...eyes(0.55 * k), ...ears([-8 * k, 0, 0]), ...arm('L', u, [[0, 'guard'], [0.34, 'claw'], [0.7, 'claw'], [0.9, 'guard']]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.18 * k]),
        ...merge(fan(u, { cycles: 1, g: 0.8, spread: 9 * on, lift: -5 * on, curl: 9 * on }), Object.fromEntries(TAILS.map((_, i) => [`tail${i + 1}b`, { r: [0, 1.1 * tr * (i % 2 ? 1 : -1), 0] }]))),
        ...ribbons(u, { g: 1.2 }), ...orb(u, { s: 1 + 0.2 * k, beats: 20 }),
      };
    },
  },

  // fidget: it tosses the orb up out of its paw, watches it hang, and catches it
  idle_toss: {
    seconds: 1.8,
    pose: (t, u) => {
      const up = u > 0.2 && u < 0.7 ? Math.sin((Math.PI * (u - 0.2)) / 0.5) : 0; const dip = win(u, 0.06, 0.24, 0.07) + win(u, 0.68, 0.86, 0.06);
      return {
        ...stance([0, 0, -0.4 - 0.5 * dip + 0.3 * up]), body: { r: [0, 0, -2 * up] }, chest: { r: [-3 * up, 0, -4 * up] }, head: { r: [-13 * up, 0, -14 * win(u, 0.1, 0.85, 0.12)] }, jaw: { r: [5 * up, 0, 0] },
        ...eyes(blinks(u, [[0.88, 0.93]])), ...ears([-7 * up, 0, 0]), ...arm('L', u, [[0, 'guard']], [0.05 * up, 0, 0]), ...arm('R', u, [[0, 'guard']], [0, 0, -0.16 * dip + 0.16 * up]),
        ...fan(u, { g: 1.1 }), ...ribbons(u), ...orb(u, { turns: 2, p: [0, 0, 7.5 * up], s: 1 + 0.08 * up }),
      };
    },
  },

  // battle: coils down and back, the orb drawn behind the shoulder and swelling, the fan closing
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return {
        ...stance([0.7 * w, 1.6 * w, -0.4 - 1.6 * w], [0, 0, -4 * w]), body: { r: [3 * w, 0, -10 * w] }, chest: { r: [5 * w, 0, -16 * w] }, head: { r: [-3 * w, 0, 25 * w] }, jaw: { r: [4 * w, 0, 0] }, ...eyes(0.4 * w), ...ears([-20 * w, 0, 0]),
        ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'claw']]), ...fan(u, { g: 0.3, spread: 5 * w, lift: -6 * w, curl: 10 * w }), ...ribbons(u, { g: 0.5, cycles: 1, back: -8 * w }), ...orb(u, { s: 1 + 0.2 * w, beats: 2 }),
      };
    },
  },

  // battle: the orb thrust out at the end of the arm; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]);
      const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 34 * hit - 24 * pre;
      return {
        ...stance([0.7 * pre - 0.3 * hit, 1.6 * pre - 3.6 * hit, -0.4 - 1.6 * pre - 1.4 * hit], [6 * hit, 0, 0], { R: { p: [0, -4.2 * step, 1.4 * air], r: [-10 * air, 0, 0] } }),
        body: { r: [6 * hit + 3 * pre, 0, 0.35 * tw] }, chest: { r: [5 * hit + 5 * pre, 0, 0.65 * tw] }, head: { r: [-12 * hit - 3 * pre, 0, -0.85 * tw] }, jaw: { r: [26 * hit, 0, 0] }, ...eyes(0.35), ...ears([-24, 0, 0]),
        ...arm('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.38, 'cast'], [0.62, 'cast'], [1, 'guard']]), ...arm('L', u, [[0, 'claw'], [0.36, 'low'], [0.62, 'low'], [1, 'guard']]),
        ...fan(u, { g: 0.5, spread: 5 * pre + 3 * hit, lift: 14 * hit - 6 * pre, curl: 16 * hit }), ...ribbons(u, { g: 0.8, cycles: 1, back: 30 * hit }), ...orb(u, { s: 1.2 + 0.2 * hit - 0.2 * smooth((u - 0.7) / 0.3), beats: 3 }),
      };
    },
  },

  // battle: hit. The head snaps back, ears flat, every tail thrown its own way
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.5 * sh, 1.8 * k, -0.4 - 1.2 * k], [-3 * k, 0, 2 * sh]), body: { r: [-7 * k, 2 * sh, 0] }, chest: { r: [-6 * k, 0, 4 * sh - 8 * k] }, head: { r: [-14 * k, 6 * sh, 6 * sh + 8 * k] }, jaw: { r: [18 * k, 0, 0] },
        ...eyes(u > 0.06 ? 1 : 0), ...ears([-34 * k, 0, 0]), ...arm('L', k, [[0, 'guard'], [1, 'flung']]), ...arm('R', k, [[0, 'guard'], [1, 'wide']]),
        ...fan(u, { cycles: 2, g: 2, spread: -5 * k, lift: -9 * k }), ...ribbons(u, { g: 1.4, back: -14 * k }), ...orb(u, { s: 1 - 0.3 * k, beats: 4 }),
      };
    },
  },

  // battle: a smaller blow, taken on the bracer
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return {
        ...stance([0, 1.3 * k, -0.4 - 1.3 * k]), body: { r: [2 * k, 0, -5 * k] }, chest: { r: [4 * k, 0, -10 * k] }, head: { r: [7 * k, 0, 10 * k] }, jaw: { r: [1, 0, 0] }, ...eyes(0.75 * k), ...ears([-22 * k, 0, 0]),
        ...arm('L', k, [[0, 'guard'], [1, 'block']]), ...arm('R', k, [[0, 'guard'], [1, 'cocked']]), ...fan(u, { g: 0.8, spread: -4 * k, lift: -7 * k }), ...ribbons(u, { cycles: 1, back: -8 * k }), ...orb(u, { s: 1 - 0.12 * k, beats: 2 }),
      };
    },
  },

  // battle: knocked out. A jolt, the orb gutters out, the knees go and the fan sinks round it
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.7 * sway, 1.2 * jolt + 0.8 * d, -0.4 - 4.2 * d], [2 * d, 2 * sway - 3 * d, 0], { R: { p: [-0.6 * d, 1.8 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.8 * d, -0.4 * d, 0], r: [0, 0, 8 * d] } }),
        body: { r: [-6 * jolt + 13 * d, 0, 0] }, chest: { r: [-6 * jolt + 15 * d, -3 * d, 4 * sway] }, head: { r: [-13 * jolt + 22 * d, 10 * d, 6 * sway] }, jaw: { r: [14 * jolt + 6 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)), ...ears([-20 * jolt - 26 * d, -10 * d, 0]),
        ...arm('L', u, [[0, 'guard'], [0.14, 'flung'], [0.72, 'low']]), ...arm('R', u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'low']]),
        ...fan(u, { cycles: 1, g: 1 - d, spread: 11 * d, lift: 13 * d, curl: 16 * d }), ...ribbons(u, { g: 1 - d }), ...orb(u, { s: Math.max(1e-3, 1 - 1.05 * smooth(u / 0.55)), beats: 9 }),
      };
    },
  },

  // battle / evolution: orb overhead, the whole fan flung open
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr = Math.sin(TAU * 6 * u) * k;
      return {
        ...stance([0.1 * tr, 0, -0.4 - 1.5 * g + 0.2 * k]), body: { r: [5 * g - 4 * k, 0, 0.6 * tr] }, chest: { r: [7 * g - 8 * k, 0, 0.8 * tr] }, head: { r: [8 * g - 11 * k, 0, 1.2 * tr] }, jaw: { r: [28 * k + 2 * tr, 0, 0] }, ...eyes(0.6 * g + 0.4 * k), ...ears([-14 * k, 0, 0]),
        ...arm('L', u, [[0, 'guard'], [0.18, 'low'], [0.36, 'wide'], [0.84, 'wide'], [1, 'guard']]), ...arm('R', u, [[0, 'guard'], [0.18, 'low'], [0.36, 'high'], [0.84, 'high'], [1, 'guard']]),
        ...fan(u, { cycles: 2, g: 1.2, spread: 8 * k - 5 * g, lift: -7 * k, curl: 8 * k }), ...ribbons(u, { g: 1.6, cycles: 3 }), ...orb(u, { s: 1 + 0.35 * k, beats: 6 }),
      };
    },
  },

  // sent out: lands coiled with the fan folded round it, and springs open
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return {
        ...stance([0, -0.4 * c, -0.4 - 3.8 * c + 0.4 * over]), body: { r: [11 * c - 2 * over, 0, 0] }, chest: { r: [9 * c - 4 * over, 0, 0] }, head: { r: [4 * c - 5 * over, 0, 0] }, jaw: { r: [1 + 8 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0), ...ears([-24 * c, 0, 0]),
        ...arm('L', u, [[0, 'low'], [0.3, 'low'], [0.8, 'guard']]), ...arm('R', u, [[0, 'low'], [0.3, 'low'], [0.8, 'guard']]), ...fan(u, { g: 0.6, spread: -15 * c + 6 * over, lift: 10 * c - 5 * over, curl: 8 * c }), ...ribbons(u, { cycles: 1, back: 10 * c }), ...orb(u, { s: Math.max(1e-3, smooth((u - 0.2) / 0.5) * (1 + 0.2 * over)), beats: 4 }),
      };
    },
  },

  // recalled: a bow of the head, the fan closing
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return {
        ...stance([0, 0.3 * k, -0.4 - 0.5 * k]), body: { r: [7 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, head: { r: [10 * k, 0, 0] }, jaw: { r: [0.8, 0, 0] }, ...eyes(k), ...ears([-10 * k, 0, 0]), ...arm('L', u, [[0, 'guard'], [0.5, 'block']]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.1 * k]),
        ...fan(u, { g: 0.6, spread: -6 * k }), ...ribbons(u, { cycles: 1 }), ...orb(u, { s: 1 - 0.4 * k, beats: 3 }),
      };
    },
  },
};

// ---- the signature: Foxfire Voltage ---------------------------------------------------------------------------------------

/** The order the tails rise in, the outer ones first and the middle one last; the film lights a fire on each (films/foxfire.ts holds the same beats). */
const RISING = [0, 8, 1, 7, 2, 6, 3, 5, 4];
const riseAt = (i) => 0.36 + 0.092 * RISING.indexOf(i);
/** One tail: `up` 0 folded low behind it … 1 standing, above 1 thrown wide. */
function tailOf(i, up, wag, back = 0) {
  const t = TAILS[i]; const a = Math.sin((t.deg * Math.PI) / 180) || 0.02; const c = Math.cos((t.deg * Math.PI) / 180); const k = Math.max(-1, Math.min(1, t.deg / 100)); const low = 1 - up;
  const out = (v) => [v * c, 0, -v * a];
  return { [`tail${i + 1}a`]: { r: out(-26 * low - back).map((x, j) => x + (j === 1 ? -20 * k * low + wag : 0)) }, [`tail${i + 1}b`]: { r: out(-34 * low - back * 1.3).map((x, j) => x + (j === 1 ? -10 * k * low + wag * 1.5 : 0)) } };
}
// 0 it lowers its head and the fan folds; from 0.36 the tails rise one after another; 1.2 it coils, stands dead still, and is gone at 1.6;
// at 2.1 it is back on its spot, low, one paw on the ground, and gets up as the rain returns
clips.signature = {
  seconds: TT, at: KEYS,
  pose: (t) => {
    const low = swell(t, 0.02, 0.24, 0.4, 0.9); const tall = swell(t, 0.5, 1.0, 1.12, 1.4); const coil = swell(t, 1.12, 1.4, 1.585, 1.62); const dash = swell(t, 1.585, 1.63, 1.8, 2.05); const land = swell(t, 1.8, 2.05, 2.75, 3.3);
    const slide = Math.max(0, t - 2.05); const skid = land * Math.exp(-slide * 5); const strain = swell(t, 0.8, 1.2, 1.38, 1.43); const sh = (k, s) => k * strain * strainOf(t, s);
    const wideL = coil + 0.9 * land; const run = t < 1.42 ? t : t < 1.6 ? 1.42 : t - 0.18; const u = run / TT; const glow = swell(t, 0.4, 1.1, 1.2, 1.5);
    const p = {
      ...stance([0.5 * low - 0.3 * land, 0.8 * low - 0.3 * tall + 1.4 * coil - 3.4 * dash - 1.0 * land + 0.8 * skid, -0.4 - 1.1 * low + 0.5 * tall - 3.0 * coil - 1.6 * dash - 5.0 * land], [6 * coil + 14 * dash + 13 * land, 0, -4 * coil + 7 * land],
        { L: { p: [1.0 * wideL, -1.6 * coil - 2.4 * land, 0], r: [0, 0, 8 * wideL] }, R: { p: [-1.0 * wideL, 1.4 * coil + 2.0 * land, 0], r: [0, 0, -8 * wideL] } }),
      body: { r: [4 * low - 2 * tall + 6 * coil + 9 * dash + 8 * land, sh(0.4, 1), -6 * coil + 7 * land + sh(0.4, 2)] },
      chest: { r: [5 * low - 6 * tall + 7 * coil + 10 * dash + 10 * land + sh(0.6, 3), 0, -9 * coil + 9 * land + sh(0.4, 4)], s: [1 + 0.03 * tall, 1 + 0.04 * tall, 1] },
      head: { r: [8 * low - 4 * tall - 13 * coil - 22 * dash - 22 * land + sh(0.7, 5), 0, 14 * coil - 15 * land + sh(0.5, 6)] }, jaw: { r: [0.8 + 5 * tall + 14 * coil + sh(1.4, 7) + 24 * dash + 9 * swell(t, 2.1, 2.3, 2.5, 2.9), 0, 0] },
      ...eyes(0.55 * win(t, 0.04, 0.2, 0.06) + 0.2 * tall), ...ears([-12 * low + 4 * tall - 26 * coil - 26 * dash - 16 * land, 0, 0]),
      ...arm('R', t, [[0, 'guard'], [0.1, 'guard'], [0.5, 'hold'], [1.1, 'hold'], [1.4, 'spring'], [1.584, 'spring'], [1.63, 'dive'], [1.8, 'dive'], [2.05, 'swept'], [2.6, 'swept'], [3.15, 'guard']], [0, 0, sh(0.03, 8)]),
      ...arm('L', t, [[0, 'guard'], [0.1, 'guard'], [0.5, 'hold'], [1.1, 'hold'], [1.4, 'claw'], [1.584, 'claw'], [1.63, 'spring'], [1.8, 'spring'], [2.05, 'prop'], [2.7, 'prop'], [3.2, 'guard']], [0, 0, sh(0.03, 9)]),
      ...ribbons(u, { g: 0.6 + 0.6 * glow, cycles: 5, back: -10 * tall + 30 * dash + 16 * skid }), ...orb(run / (TT - 0.18), { turns: 5, beats: 24, s: 1 + 0.3 * swell(t, 0.3, 0.6, 0.9, 1.4) - 0.35 * coil - 0.3 * dash }),
    };
    return merge(p, ...TAILS.map((_, i) => {
      const at = riseAt(i); const x = Math.max(0, t - at); const up = smooth(x / 0.16) * (1 + 0.34 * Math.exp(-x * 9) * Math.sin(x * 26 + 0.5)); const fold = smooth(t / 0.24);
      const k = 1 - fold * (1 - up);
      return tailOf(i, k + 0.16 * coil, 0, 22 * dash + 9 * land);
    }));
  },
  // the storm lifts its fur, lets go for the held breath, and the leap tears everything back
  wind: (t, n) => { const p = n.charCodeAt(4) * 1.7 + n.length; const up = 420 * swell(t, 0.5, 1.1, 1.41, 1.45); const back = 1200 * swell(t, 1.6, 1.64, 1.75, 2.0) + 620 * swell(t, 2.02, 2.08, 2.15, 2.6); const k = n.startsWith('rib') ? 1.1 : 0.4; return [k * (0.4 * up * Math.sin(t * 29 + p) + 0.25 * back * Math.sin(t * 37 + p)), k * (back + 0.2 * up * Math.sin(t * 23 + p)), k * (up * (0.6 + 0.4 * Math.sin(t * 33 + p)) + 0.2 * back)]; },
  stiff: (t) => 1 + 30 * swell(t, 1.42, 1.45, 1.575, 1.59), drag: (t) => 1 + 9 * swell(t, 1.42, 1.45, 1.575, 1.59),
};

const def = rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { seconds: c.seconds, ...(c.at ? { at: c.at } : {}), pose: (t, u) => merge(c.pose(t, u)) }])) });
const { wind, stiff, drag } = clips.signature;
export default atHome(trailing(def, [
  ...TAILS.map((_, i) => [[`tail${i + 1}a`, `tail${i + 1}b`], { k: 330, c: 19, most: 20 }]),
  [['rib1a', 'rib1b'], { k: 120, c: 9, most: 42 }], [['rib2a', 'rib2b'], { k: 120, c: 9, most: 42 }],
], { wind, stiff, drag }));

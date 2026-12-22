// Castlemaw's rig: the siege badger. The model is a sculpt (sculpt/castlemaw.mjs) with its own skin weights; this file has the skeleton and the clips.
// Feet planted by IK, a heavy trunk, arms that point where the clip says and end in cannons: the barrels slide back in their seats when they fire (barrelL/R) and
// flash at the muzzle (blastL/R, shrunk away until then). The cloak hangs in links down the back and at the sides, the coat's front edges swing.
// Where its Rage form (rigs/castlemaw_rage.mjs) boils over, it stands like a wall and grinds its teeth.
import { J, eyeFrame } from '../sculpt/castlemaw.mjs';
import { HIDE, K, TAU, both, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler, sub, tr, unit } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head },
  { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: euler(tr(eyeFrame(s))) }, { name: `ear${s}`, parent: 'head', at: J.ear[s] },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
    { name: `barrel${s}`, parent: `fore${s}`, at: J.barrel[s] }, { name: `blast${s}`, parent: `barrel${s}`, at: J.muzzle[s], scale: HIDE }, { name: `lapel${s}`, parent: 'chest', at: J.lapel[s] },
  ]),
  { name: 'cloak1', parent: 'chest', at: J.cloak[0] }, { name: 'cloak2', parent: 'cloak1', at: J.cloak[1] }, { name: 'cloak3', parent: 'cloak2', at: J.cloak[2] },
  ...SIDES.map((s) => ({ name: `cloak${s}`, parent: 'chest', at: J.cloakSide[s] })),
];

// ---- pieces ---------------------------------------------------------------------------------------------------------------

const GAPE = 24;   // the clips are written for a jaw that hangs this far open; `calm` below turns that into clenched teeth
const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] for the left arm; 'guard' is the rest: both cannons hanging, a little forward. */
const { arm, arms } = armPoser(J, {
  aim: [[0.42, -0.85, -0.3], [0.04, -1, 0.1]],        // levelled at the foe
  brace: [[0.62, -0.45, -0.7], [-0.45, -0.95, 0.1]],  // the other fist across the body
  cock: [[0.62, 0.5, -0.55], [0.1, -0.95, 0.12]],     // drawn back, the barrel already level
  sky: [[0.78, -0.2, 0.5], [0.25, -0.25, 1]],         // both to the heavens
  flung: [[0.95, 0.05, -0.2], [0.7, -0.6, -0.1]],
  guardUp: [[0.42, -0.95, 0.05], [-0.42, -0.5, 0.85]],
  limp: [[0.62, -0.62, -0.5], [0.2, -1, -0.12]],   // the guns laid down before it, claws on the ground
  hunch: [[0.72, -0.35, -0.62], [-0.1, -0.85, -0.55]],
});
const along = Object.fromEntries(SIDES.map((s) => [s, unit(sub(J.wrist[s], J.elbow[s]))]));
/** The shot: the barrel jumps back `k` in its seat; the flash shows only where `flash` rises over 1. */
const gun = (s, u, n, { k = 0, flash = 1 } = {}) => {
  const f = 0.55 * osc(u, n, s === 'L' ? 0 : 0.4) + 0.45 * osc(u, n * 2, 0.3); const b = Math.max(HIDE, (flash - 1.1) * 0.6);
  return { [`barrel${s}`]: { p: along[s].map((v) => -2.0 * k * v) }, [`blast${s}`]: { s: [b * (1 - 0.06 * f), b * (1 - 0.05 * f), b * (1 + 0.14 * f)], r: [5 * f, 6 * osc(u, n, 0.7), 0] } };
};
const guns = (u, n, o) => ({ ...gun('L', u, n, o), ...gun('R', u, n, o) });
/** Cloak, coat and ears. `back` streams them behind, `up` lifts the hem. */
const heavy = (u, { g = 1, back = 0, up = 0, cycles = 2, ear = 0 } = {}) => ({
  cloak1: { r: [0.8 * g * osc(u, cycles) + back * 0.35 + up * 0.3, 0, 0.6 * g * osc(u, 1)] }, cloak2: { r: [1.5 * g * osc(u, cycles, -0.13) + back * 0.6 + up * 0.5, 0, 1.1 * g * osc(u, 1, -0.12)] }, cloak3: { r: [2.4 * g * osc(u, cycles, -0.26) + back * 0.8 + up * 0.7, 0, 1.7 * g * osc(u, 1, -0.24)] },
  ...both('cloak', { r: [1.2 * g * osc(u, cycles, -0.1) + back * 0.8, -1.4 * g * osc(u, cycles, 0.2) - up, 0] }), ...both('lapel', { r: [1.6 * g * osc(u, cycles, -0.15) + back * 1.1, -1.3 * g * osc(u, cycles, 0.1) - up * 0.5, 0] }),
  ...both('ear', { r: [16 * ear, -10 * ear + 2 * osc(u, cycles, 0.3), 0] }),
});
/** The anger under its skin: a low tremor of `n` whole beats. */
const tremble = (u, n, k0 = 1, k = 0.3 * k0) => ({ chest: { r: [0, 0.25 * k * osc(u, n, 0.2), 0.4 * k * osc(u, n)] }, head: { r: [0.5 * k * osc(u, n, 0.4), 0.7 * k * osc(u, n, 0.7), 0] }, jaw: { r: [1.2 * k * osc(u, n, 0.1), 0, 0] } });

/** How far the ankle must rise for toes that point down by `r` degrees to stay on the ground. */
const rise = (r) => (r > 0 ? 5.4 * Math.sin(r * Math.PI / 180) - 3.4 * (1 - Math.cos(r * Math.PI / 180)) : 0);

// ---- clips ----------------------------------------------------------------------------------------------------------------

const clips = {
  // it stands like a wall: great slow breaths through clenched teeth, the head turning from side to side for something to hit
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.25, 11], [0.45, 11], [0.58, -11], [0.8, -11], [0.92, 0]]);
      return merge(stance([0.55 * osc(u, 1), 0.2 * osc(u, 1, 0.25), -0.5 - 0.35 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1), 0]), heavy(u), guns(u, 9), tremble(u, 30), {
        body: { r: [1.5 + br, -0.8 * osc(u, 1), 1 * osc(u, 1, 0.1)] }, chest: { r: [-2.4 * osc(u, 2, 0.1), 0, 1.2 * osc(u, 1, 0.1) + 0.12 * look], s: [1 + 0.022 * br, 1 + 0.03 * br, 1 + 0.008 * br] },
        head: { r: [2.4 * osc(u, 2, 0.35), look * 0.3, look] }, jaw: { r: [GAPE + 4 * osc(u, 2, 0.45), 0, 0] }, ...eyes(Math.max(0.05, blinks(u, [[0.86, 0.89]]))),
        ...arm('L', u, [[0, 'guard']], [0.03 * osc(u, 2, 0.2), 0.05 * osc(u, 1), 0.05 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0.03 * osc(u, 2, 0.3), -0.05 * osc(u, 1), 0.05 * osc(u, 2, 0.2)]),
      });
    },
  },

  // a stamping, rolling march: the whole bulk swings over each foot
  walk: {
    seconds: 0.9,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.6; const A = 4.6; const x = (s === 'L' ? -1 : 1) * 1.6; const y0 = 0.6 - J.ankle[s][1];
        if (v < down) { const q = v / down; const r = -8 * smooth(1 - q / 0.18) + 16 * smooth((q - 0.75) / 0.25); return { p: [x, y0 + A * (2 * q - 1), rise(r)], r: [r, 0, 0] }; }
        const q = (v - down) / (1 - down); const r = K(q, [[0, 16], [0.35, 24], [0.8, -7], [1, -8]]); return { p: [x, y0 + A * (1 - 2 * smooth(q)), rise(r) + 1.5 * Math.sin(Math.PI * q)], r: [r, 0, 0] };
      };
      const s = osc(u, 1, 0.2); const thud = Math.max(0, osc(u, 2, 0.1));
      return merge(stance([1.1 * osc(u, 1, 0.02), -0.4, -0.9 + 0.5 * osc(u, 2, -0.05)], [3, 3.2 * osc(u, 1, 0.02), 4 * s], { L: foot('L'), R: foot('R') }), heavy(u, { g: 2, back: 7, ear: 0.5 }), guns(u, 3), tremble(u, 7, 0.6), {
        body: { r: [5, -2 * s, -3 * s] }, chest: { r: [3 + 1.5 * thud, 0, -6 * s] }, head: { r: [-8 + 2.5 * thud, 0, 6 * s] }, jaw: { r: [GAPE - 6 + 5 * thud, 0, 0] }, ...eyes(0.1),
        ...arm('L', u, [[0, 'guard']], [0, -0.42 * s, 0.04]), ...arm('R', u, [[0, 'guard']], [0, 0.42 * s, 0.04]),
      });
    },
  },

  // fidget: it stops breathing; the head comes up and round, slowly, then snaps to the other side
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => {
      const a = K(u, [[0, 0], [0.22, 1], [0.48, 1], [0.55, -0.9], [0.8, -0.9], [0.95, 0]]); const on = win(u, 0.03, 0.95, 0.14);
      return merge(stance([0.7 * a, 0, -0.5 - 0.7 * on]), heavy(u, { g: 0.8, ear: -0.3 * on }), guns(u, 6), tremble(u, 18, 1 - 0.5 * on), {
        body: { r: [3 * on, 0, 4 * a] }, chest: { r: [2 * on, 0, 8 * a] }, head: { r: [-2 * on, 6 * a, 19 * a] }, jaw: { r: [GAPE - 14 * on, 0, 0] }, ...eyes(0.05 + 0.4 * on), ...arms(0, [[0, 'guard']], [0.04 * on, -0.12 * on, 0.05 * on]),
      });
    },
  },

  // fidget: it levels the right cannon, sweeps it across the horizon, and fires at nothing
  idle_aim: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.8, 1], [0.97, 0]]); const sweep = K(u, [[0.18, 0], [0.34, -1], [0.54, 0.9], [0.6, 0.9], [0.84, 0]]);
      const shot = K(u, [[0.6, 0], [0.625, 1], [0.78, 0]]); const charge = K(u, [[0.44, 0], [0.59, 1], [0.62, 0]]);
      return merge(stance([-0.5 * on, 0.3 * on + 1.1 * shot, -0.5 - 0.8 * on - 0.4 * shot]), heavy(u, { back: -7 * shot, ear: 0.5 * on }), gun('L', u, 9), gun('R', u, 9, { k: shot, flash: 1 + 0.5 * charge + 2.4 * shot }), tremble(u, 22, 0.7 + charge), {
        body: { r: [2 * on - 3 * shot, 0, 2 * sweep] }, chest: { r: [2 * on - 5 * shot, 0, 8 * on + 7 * sweep] }, head: { r: [4 * on - 7 * shot, 0, -6 * on + 5 * sweep] }, jaw: { r: [GAPE - 12 * on + 20 * shot, 0, 0] }, ...eyes(0.05 + 0.45 * on * (1 - shot)),
        ...arm('R', u, [[0, 'guard'], [0.2, 'aim'], [0.78, 'aim'], [0.97, 'guard']], [-0.28 * sweep, 0, 0.42 * shot]), ...arm('L', u, [[0, 'guard'], [0.22, 'brace'], [0.76, 'brace'], [0.96, 'guard']]),
      });
    },
  },

  // fidget: it seethes: hunches over its guns until the whole of it shakes, then rears back and bellows
  idle_seethe: {
    seconds: 3,
    pose: (t, u) => {
      const a = K(u, [[0, 0], [0.2, 1], [0.5, 1], [0.62, 0]]); const b = K(u, [[0.5, 0], [0.64, 1], [0.84, 1], [0.98, 0]]); const q = Math.sin(TAU * 20 * u) * Math.max(a, b);
      return merge(stance([0.16 * q, 0.3 * b, -0.5 - 2.0 * a - 0.3 * b]), heavy(u, { g: 1.2, up: 7 * b, back: 3 * b, cycles: 3, ear: a + 0.4 * b }), guns(u, 9, { flash: 1 + 0.4 * a + 0.8 * b }), {
        body: { r: [8 * a - 5 * b, 0, 0.8 * q] }, chest: { r: [11 * a - 11 * b, 0, 1.4 * q], s: [1 + 0.035 * b, 1 + 0.05 * b, 1] }, head: { r: [8 * a - 11 * b, 2 * q, 2 * q] }, jaw: { r: [GAPE - 16 * a + 13 * b + 2 * q * b, 0, 0] }, ...eyes(0.05 + 0.5 * a),
        ...arms(u, [[0, 'guard'], [0.22, 'hunch'], [0.5, 'hunch'], [0.66, 'flung'], [0.84, 'flung'], [0.99, 'guard']], [0.03 * q, 0, 0.04 * q]),
      });
    },
  },

  // battle: it plants itself, draws the right cannon back level, and the muzzle whitens
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return merge(stance([-0.6 * w, 1.5 * w, -0.5 - 1.6 * w], [0, 0, -4 * w]), heavy(u, { g: 0.4, cycles: 1, back: -3 * w, ear: w }), gun('L', u, 2), gun('R', u, 2, { flash: 1 + 0.9 * w }), {
        body: { r: [3 * w, 0, -9 * w] }, chest: { r: [4 * w, 0, -13 * w] }, head: { r: [2 * w, 0, 21 * w] }, jaw: { r: [GAPE - 14 * w, 0, 0] }, ...eyes(0.05 + 0.35 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cock']]), ...arm('L', u, [[0, 'guard'], [0.85, 'brace']]),
      });
    },
  },

  // battle: the shot. It steps in, rams the barrel at the foe and fires at u = 0.4; the recoil rides up through it
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.28, 0]]); const hit = K(u, [[0.06, 0], [0.36, 1], [0.62, 1], [1, 0]]); const shot = K(u, [[0.34, 0], [0.42, 1], [0.8, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 26 * hit - 22 * pre;
      return merge(stance([-0.6 * pre + 0.3 * hit, 1.5 * pre - 3.4 * hit + 1.2 * shot, -0.5 - 1.6 * pre - 1.5 * hit], [4 * hit, 0, 0], { R: { p: [0, -3.8 * step, 1.0 * air], r: [-7 * air, 0, 0] } }), heavy(u, { g: 0.5, cycles: 1, back: 10 * hit - 12 * shot, ear: 1 }), gun('L', u, 2), gun('R', u, 2, { k: shot, flash: 1.6 * pre + 1 + 3.2 * shot }), {
        body: { r: [6 * hit + 3 * pre - 5 * shot, 0, 0.36 * tw] }, chest: { r: [4 * hit + 4 * pre - 6 * shot, 0, 0.64 * tw] }, head: { r: [-7 * hit, 0, -0.85 * tw] }, jaw: { r: [GAPE - 14 * pre + 14 * hit, 0, 0] }, ...eyes(0.25),
        ...arm('R', u, [[0, 'cock'], [0.08, 'cock'], [0.36, 'aim'], [0.62, 'aim'], [1, 'guard']], [0, 0, 0.45 * shot]), ...arm('L', u, [[0, 'brace'], [0.62, 'brace'], [1, 'guard']]),
      });
    },
  },

  // battle: hit. It takes a lot to move it: the head is slapped aside, the arms fly open, it grinds back a step
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return merge(stance([0.4 * sh, 1.8 * k, -0.5 - 1.2 * k], [-3 * k, 0, 2 * sh]), heavy(u, { g: 1.4, cycles: 2, back: -8 * k, up: 4 * k, ear: k }), guns(u, 3, { flash: 1 - 0.4 * k }), {
        body: { r: [-6 * k, 2 * sh, 0] }, chest: { r: [-7 * k, 0, 4 * sh - 7 * k] }, head: { r: [-13 * k, 7 * sh, 6 * sh + 12 * k] }, jaw: { r: [GAPE + 9 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0), ...arms(k, [[0, 'guard'], [1, 'flung']]),
      });
    },
  },

  // battle: a smaller blow, taken on both gauntlets
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return merge(stance([0, 1.1 * k, -0.5 - 1.2 * k]), heavy(u, { g: 0.8, cycles: 1, back: -4 * k, ear: k }), guns(u, 2, { flash: 1 - 0.3 * k }), {
        body: { r: [3 * k, 0, 0] }, chest: { r: [5 * k, 0, 0] }, head: { r: [8 * k, 0, 0] }, jaw: { r: [GAPE - 17 * k, 0, 0] }, ...eyes(0.05 + 0.6 * k), ...arms(k, [[0, 'guard'], [1, 'guardUp']]),
      });
    },
  },

  // battle: knocked out. A jolt, the knees give, and the mountain comes down over its own guns; the fires go out
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.18) / 0.58); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const out = 1 - 0.96 * smooth((u - 0.1) / 0.6);
      return merge(stance([0.8 * sway, 1.4 * jolt + 0.4 * d, -0.5 - 4.4 * d], [2 * d, 2 * sway - 2 * d, 0], { L: { p: [0.8 * d, 0.4 * d, 0], r: [0, 0, 8 * d] }, R: { p: [-0.8 * d, -0.4 * d, 0], r: [0, 0, -8 * d] } }), heavy(u, { g: 1 - d, back: -5 * jolt, up: 3 * d, ear: 0.4 + 0.7 * d }), guns(u, 4, { flash: out }), {
        body: { r: [-5 * jolt + 15 * d, 0, 0] }, chest: { r: [-6 * jolt + 17 * d, -3 * d, 3 * sway] }, head: { r: [-12 * jolt + 14 * d, 7 * d, 5 * sway] }, jaw: { r: [GAPE + 8 * jolt - 10 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)), ...arms(u, [[0, 'guard'], [0.16, 'flung'], [0.76, 'limp']]),
      });
    },
  },

  // battle / evolution: both cannons to the sky, and it lets go with everything it has
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k; const fireL = K(u, [[0.36, 0], [0.42, 1], [0.56, 0]]); const fireR = K(u, [[0.58, 0], [0.64, 1], [0.8, 0]]);
      return merge(stance([0.14 * q, 0, -0.5 - 1.8 * g + 0.2 * k - 0.5 * (fireL + fireR)]), heavy(u, { g: 1.3, cycles: 3, up: 7 * k, back: 2 * k, ear: 0.6 * k }), gun('L', u, 4, { k: fireL, flash: 1 + 2.4 * fireL }), gun('R', u, 4, { k: fireR, flash: 1 + 2.4 * fireR }), {
        body: { r: [7 * g - 5 * k, 0, 0.8 * q] }, chest: { r: [9 * g - 11 * k, 0, 1 * q], s: [1 + 0.04 * k, 1 + 0.05 * k, 1] }, head: { r: [10 * g - 11 * k, 0, 1.4 * q] }, jaw: { r: [GAPE - 10 * g + 15 * k + 2 * q, 0, 0] }, ...eyes(0.5 * g + 0.05), ...arms(u, [[0, 'guard'], [0.18, 'hunch'], [0.36, 'sky'], [0.84, 'sky'], [1, 'guard']]),
      });
    },
  },

  // sent out: it hits the ground like a shell, fists down, and straightens with a roar
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return merge(stance([0, -0.3 * c, -0.5 - 4.0 * c + 0.3 * over]), heavy(u, { g: 0.9, cycles: 1, up: 9 * c, ear: c }), guns(u, 2, { flash: 1 }), {
        body: { r: [13 * c - 2 * over, 0, 0] }, chest: { r: [13 * c - 5 * over, 0, 0] }, head: { r: [4 * c - 7 * over, 0, 0] }, jaw: { r: [GAPE - 18 * c + 10 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0.05), ...arms(u, [[0, 'limp'], [0.3, 'limp'], [0.62, 'flung'], [1, 'guard']]),
      });
    },
  },

  // recalled: it snorts, turns its head away and lets the guns drop
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return merge(stance([0, 0.4 * k, -0.5 - 0.7 * k]), heavy(u, { g: 0.6, cycles: 1, ear: 0.6 * k }), guns(u, 2, { flash: Math.max(0.05, 1 - 0.8 * k) }), {
        body: { r: [6 * k, 0, 0] }, chest: { r: [7 * k, 0, -5 * k] }, head: { r: [8 * k, 0, -13 * k] }, jaw: { r: [GAPE * (1 - 0.8 * k), 0, 0] }, ...eyes(k), ...arms(u, [[0, 'guard'], [0.5, 'limp']]),
      });
    },
  },
};

/** Shut eyes also sink into their sockets, or a camera that looks down sees their upper side. */
const sink = (q) => ({ ...q, ...Object.fromEntries(SIDES.map((s) => { const z = q[`eye${s}`]?.s; return [`eye${s}`, z ? { s: [z[0], 0.25 + 0.75 * Math.min(1, z[2] / 0.6), z[2]] } : undefined]; })) });
/** Its teeth stay clenched where the Rage's jaw hangs, and part only as far as the clip goes beyond that. */
const calm = (q) => ({ ...q, jaw: { r: [Math.max(0, 1.25 * ((q.jaw?.r[0] ?? GAPE) - GAPE - 1)), 0, 0] } });
export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => sink(calm(c.pose(t, u))) }])) });

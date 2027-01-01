// Castlemaw (Rage)'s rig: the siege badger at boiling point. The model is a sculpt of its own (sculpt/castlemaw_rage.mjs)
// with its own skin weights; Castlemaw itself is still a scad with its own rig (castlemaw.mjs), which this one no longer uses.
// Feet planted by IK, a heavy trunk, arms that point where the clip says and end in cannons: the barrels slide back in their
// seats when they fire (barrelL/R) and carry a flame at the muzzle (blastL/R). The cloak hangs in links down the back and
// at the sides, the coat's front edges swing, and it never stops trembling.
import { J, eyeFrame } from '../sculpt/castlemaw_rage.mjs';
import { K, TAU, both, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler, sub, tr, unit } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head },
  { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: euler(tr(eyeFrame(s))) }, { name: `wisp${s}`, parent: 'head', at: J.eye[s] }, { name: `ear${s}`, parent: 'head', at: J.ear[s] },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
    { name: `barrel${s}`, parent: `fore${s}`, at: J.barrel[s] }, { name: `blast${s}`, parent: `barrel${s}`, at: J.muzzle[s] }, { name: `lapel${s}`, parent: 'chest', at: J.lapel[s] },
  ]),
  { name: 'cloak1', parent: 'chest', at: J.cloak[0] }, { name: 'cloak2', parent: 'cloak1', at: J.cloak[1] }, { name: 'cloak3', parent: 'cloak2', at: J.cloak[2] },
  ...SIDES.map((s) => ({ name: `cloak${s}`, parent: 'chest', at: J.cloakSide[s] })),
  { name: 'ember', parent: 'root', at: J.ember },
];

// ---- pieces ---------------------------------------------------------------------------------------------------------------

const GAPE = 24;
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
  hoist: [[0.72, -0.62, 0.28], [0.12, -0.42, 0.95]],      // the film: both guns up beside its head
  level: [[0.58, -0.8, -0.14], [-0.02, -1, 0.0]],        // and down on the line, elbows locked
  thrown: [[0.72, -0.3, 0.34], [0.2, -0.86, 0.72]],       // kicked up by the last round
});
const along = Object.fromEntries(SIDES.map((s) => [s, unit(sub(J.wrist[s], J.elbow[s]))]));
/** The shot: the barrel jumps back `k` in its seat, the flame bursts to `flash` times its size. At rest it only licks. */
const gun = (s, u, n, { k = 0, flash = 1 } = {}) => {
  const f = 0.55 * osc(u, n, s === 'L' ? 0 : 0.4) + 0.45 * osc(u, n * 2, 0.3); const b = Math.max(0.02, flash);
  return { [`barrel${s}`]: { p: along[s].map((v) => -2.0 * k * v) }, [`blast${s}`]: { s: [b * (1 - 0.06 * f), b * (1 - 0.05 * f), b * (1 + 0.14 * f)], r: [5 * f, 6 * osc(u, n, 0.7), 0] } };
};
const guns = (u, n, o) => ({ ...gun('L', u, n, o), ...gun('R', u, n, o) });
/** Cloak, coat, ears and the red smoke of its eyes. `back` streams them behind, `up` lifts the hem. */
const heavy = (u, { g = 1, back = 0, up = 0, cycles = 2, ear = 0, fury = 1 } = {}) => ({
  cloak1: { r: [0.8 * g * osc(u, cycles) + back * 0.35 + up * 0.3, 0, 0.6 * g * osc(u, 1)] }, cloak2: { r: [1.5 * g * osc(u, cycles, -0.13) + back * 0.6 + up * 0.5, 0, 1.1 * g * osc(u, 1, -0.12)] }, cloak3: { r: [2.4 * g * osc(u, cycles, -0.26) + back * 0.8 + up * 0.7, 0, 1.7 * g * osc(u, 1, -0.24)] },
  ...both('cloak', { r: [1.2 * g * osc(u, cycles, -0.1) + back * 0.8, -1.4 * g * osc(u, cycles, 0.2) - up, 0] }), ...both('lapel', { r: [1.6 * g * osc(u, cycles, -0.15) + back * 1.1, -1.3 * g * osc(u, cycles, 0.1) - up * 0.5, 0] }),
  ...both('ear', { r: [16 * ear, -10 * ear + 2 * osc(u, cycles, 0.3), 0] }), ...both('wisp', { r: [-back * 1.2 + 6 * osc(u, cycles * 2, 0.1), 7 * osc(u, cycles * 2, 0.4), 0], s: fury * (1 + 0.12 * osc(u, cycles * 3, 0.2)) }),
  ember: { p: [0, 0, 1.4 * osc(u, 1, 0.15)], r: [0, 0, 6 * osc(u, 1)] },
});
/** The fury that shakes it: `n` whole beats. */
const tremble = (u, n, k = 1) => ({ chest: { r: [0, 0.25 * k * osc(u, n, 0.2), 0.4 * k * osc(u, n)] }, head: { r: [0.5 * k * osc(u, n, 0.4), 0.7 * k * osc(u, n, 0.7), 0] }, jaw: { r: [1.2 * k * osc(u, n, 0.1), 0, 0] } });

/** How far the ankle must rise for toes that point down by `r` degrees to stay on the ground. */
const rise = (r) => (r > 0 ? 5.4 * Math.sin(r * Math.PI / 180) - 3.4 * (1 - Math.cos(r * Math.PI / 180)) : 0);

// ---- clips ----------------------------------------------------------------------------------------------------------------

const clips = {
  // it stands and boils: great heaving breaths, the jaw hanging, the head swinging from side to side for something to hit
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
      return merge(stance([0.16 * q, 0.3 * b, -0.5 - 2.0 * a - 0.3 * b]), heavy(u, { g: 1.2, up: 7 * b, back: 3 * b, cycles: 3, ear: a + 0.4 * b, fury: 1 + 0.5 * b }), guns(u, 9, { flash: 1 + 0.4 * a + 0.8 * b }), {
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
      return merge(stance([0.4 * sh, 1.8 * k, -0.5 - 1.2 * k], [-3 * k, 0, 2 * sh]), heavy(u, { g: 1.4, cycles: 2, back: -8 * k, up: 4 * k, ear: k, fury: 1 - 0.4 * k }), guns(u, 3, { flash: 1 - 0.4 * k }), {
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
      return merge(stance([0.8 * sway, 1.4 * jolt + 0.4 * d, -0.5 - 4.4 * d], [2 * d, 2 * sway - 2 * d, 0], { L: { p: [0.8 * d, 0.4 * d, 0], r: [0, 0, 8 * d] }, R: { p: [-0.8 * d, -0.4 * d, 0], r: [0, 0, -8 * d] } }), heavy(u, { g: 1 - d, back: -5 * jolt, up: 3 * d, ear: 0.4 + 0.7 * d, fury: out }), guns(u, 4, { flash: out }), {
        body: { r: [-5 * jolt + 15 * d, 0, 0] }, chest: { r: [-6 * jolt + 17 * d, -3 * d, 3 * sway] }, head: { r: [-12 * jolt + 14 * d, 7 * d, 5 * sway] }, jaw: { r: [GAPE + 8 * jolt - 10 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)), ...arms(u, [[0, 'guard'], [0.16, 'flung'], [0.76, 'limp']]), ember: { p: [0, 0, -5 * d], s: Math.max(1e-3, out) },
      });
    },
  },

  // battle / evolution: both cannons to the sky, and it lets go with everything it has
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k; const fireL = K(u, [[0.36, 0], [0.42, 1], [0.56, 0]]); const fireR = K(u, [[0.58, 0], [0.64, 1], [0.8, 0]]);
      return merge(stance([0.14 * q, 0, -0.5 - 1.8 * g + 0.2 * k - 0.5 * (fireL + fireR)]), heavy(u, { g: 1.3, cycles: 3, up: 7 * k, back: 2 * k, ear: 0.6 * k, fury: 1 + 0.5 * k }), gun('L', u, 4, { k: fireL, flash: 1 + 2.4 * fireL }), gun('R', u, 4, { k: fireR, flash: 1 + 2.4 * fireR }), {
        body: { r: [7 * g - 5 * k, 0, 0.8 * q] }, chest: { r: [9 * g - 11 * k, 0, 1 * q], s: [1 + 0.04 * k, 1 + 0.05 * k, 1] }, head: { r: [10 * g - 11 * k, 0, 1.4 * q] }, jaw: { r: [GAPE - 10 * g + 15 * k + 2 * q, 0, 0] }, ...eyes(0.5 * g + 0.05), ...arms(u, [[0, 'guard'], [0.18, 'hunch'], [0.36, 'sky'], [0.84, 'sky'], [1, 'guard']]),
      });
    },
  },

  // sent out: it hits the ground like a shell, fists down, and straightens with a roar
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16); const lit = K(u, [[0.15, 0.05], [0.65, 1.5], [1, 1]]);
      return merge(stance([0, -0.3 * c, -0.5 - 4.0 * c + 0.3 * over]), heavy(u, { g: 0.9, cycles: 1, up: 9 * c, ear: c }), guns(u, 2, { flash: lit }), {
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

/** When the barrels fire (s): ten rounds each in turn, then both at once: the heavy one. */
const SALVO = { L: [1.6, 1.665, 1.73, 1.795, 1.86, 1.925], R: [1.632, 1.697, 1.762, 1.827, 1.892] }; const HEAVY = 1.99;
const kick = (t, at, fall) => at.reduce((a, b) => a + (t < b ? 0 : t < b + 0.012 ? (t - b) / 0.012 : Math.max(0, 1 - (t - b - 0.012) / fall)), 0);
const signature = {
  seconds: 3.6, at: [...SALVO.L, ...SALVO.R, HEAVY].map((b) => b + 0.012),
  pose: (t) => {
    const T = 3.6; const u = t / T; const k = (list) => list.map(([a, n]) => [a / T, n]);
    const snarl = swell(t, 0.02, 0.16, 0.3, 0.42); const lift = swell(t, 0.34, 0.54, 0.58, 0.7); const lock = swell(t, 0.62, 0.7, 2.0, 2.06); const slam = win(t, 0.69, 0.86, 0.03); const clickL = win(t, 0.8, 0.92, 0.02); const clickR = win(t, 0.9, 1.02, 0.02);
    const charge = smooth((t - 0.95) / 0.42) * (1 - smooth((t - 1.4) / 0.06)); const still = swell(t, 1.42, 1.46, 1.58, 1.6); const fire = swell(t, 1.595, 1.63, 1.94, 1.97); const heavy = kick(t, [HEAVY], 0.9); const thrown = swell(t, 1.985, 2.04, 2.2, 2.6);
    const roar = swell(t, 2.3, 2.46, 2.86, 3.1); const q = (0.35 + charge + 0.5 * roar) * (1 - still) * swell(t, 0.05, 0.2, 3.0, 3.3) * (0.6 * Math.sin(t * TAU * 16) + 0.4 * Math.sin(t * TAU * 25 + 0.7)); const rattle = fire * Math.sin(t * TAU * 15.4);
    const kL = kick(t, SALVO.L, 0.05); const kR = kick(t, SALVO.R, 0.05); const big = kick(t, [HEAVY], 0.35); const out = lock * 0.75;
    const step = swell(t, 1.99, 2.08, 2.6, 3.0); const wide = swell(t, 0.36, 0.68, 2.6, 3.05);
    const keys = [[0, 'guard'], [0.16, 'hunch'], [0.32, 'hunch'], [0.54, 'hoist'], [0.59, 'hoist'], [0.7, 'level'], [1.98, 'level'], [2.05, 'thrown'], [2.2, 'thrown'], [2.5, 'flung'], [2.84, 'flung'], [3.25, 'guard']];
    return merge(
      stance(
        [0.12 * q + 0.2 * rattle, -0.4 * lock + 1.0 * fire + 3.4 * thrown, -0.5 - 1.0 * snarl + 0.5 * lift - 2.0 * lock - 0.9 * slam - 0.5 * still - 1.2 * thrown],
        [3 * lock - 3 * fire - 6 * thrown, 0, 0.5 * rattle],
        { L: { p: [1.5 * wide, -1.8 * wide + 1.2 * step, 0], r: [0, 0, 7 * wide] }, R: { p: [-1.5 * wide, 1.4 * wide + 2.6 * step, 1.2 * win(t, 1.99, 2.12, 0.05)], r: [0, 0, -8 * wide] } },
      ),
      heavy2(t, { fire, thrown, lock, roar, charge }),
      gun('L', u, 33, { k: kL + big - out - 0.4 * clickL, flash: (1 + 0.7 * charge) * (1 - 0.75 * still) + 1.5 * kL + 2.6 * big }), gun('R', u, 33, { k: kR + big - out - 0.4 * clickR, flash: (1 + 0.7 * charge) * (1 - 0.75 * still) + 1.5 * kR + 2.6 * big }),
      {
        body: { r: [6 * snarl - 4 * lift + 5 * lock + 3 * slam - 3 * fire - 8 * heavy + 4 * roar * 0, 0, 1.4 * rattle + 0.5 * q] },
        chest: { r: [8 * snarl - 9 * lift + 6 * lock + 4 * slam - 3 * fire - 11 * heavy - 9 * roar, 0, 3 * (clickL - clickR) + 2.4 * rattle + 0.8 * q], s: [1 + 0.03 * roar, 1 + 0.05 * roar, 1] },
        head: { r: [4 * snarl - 8 * lift - 6 * lock + 6 * still - 7 * fire - 5 * heavy - 13 * roar, 5 * snarl * Math.sin(t * 9), 5 * (clickL - clickR) + 1.6 * rattle + 1.6 * q] },
        jaw: { r: [GAPE - 13 * snarl + 8 * lift - 12 * lock * (1 - fire) - 6 * still + 8 * fire + 14 * heavy + 14 * roar + 2 * q, 0, 0] }, ...eyes(0.05 + 0.4 * snarl + 0.35 * lock * (1 - fire) + 0.25 * still),
        ...arms(u, k(keys), [0.02 * q, 0, 0.03 * q + 0.1 * slam * -1]),
      },
      { armL: { r: [-4 * kL, 0, 0] }, armR: { r: [-4 * kR, 0, 0] } },
    );
  },
};
/** The cloak and the red smoke in the film: laid flat by the salvo, thrown up by the last round. */
function heavy2(t, { fire, thrown, lock, roar, charge }) { return heavy(t / 3.6, { g: 1.2 + 1.5 * fire + thrown, cycles: 6, back: 3 * lock + 9 * fire - 6 * thrown, up: 3 * charge + 6 * fire + 9 * thrown + 5 * roar, ear: 0.4 + 0.6 * lock, fury: 1 + 0.5 * charge + 0.6 * roar + 0.4 * fire }); }

export default rigDef({ joints, clips: { ...clips, signature: atRest(signature, clips.idle) } });

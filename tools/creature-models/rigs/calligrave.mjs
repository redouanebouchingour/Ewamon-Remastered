// Calligrave's rig: the ink weasel, a master now. The model is a sculpt (sculpt/calligrave.mjs) with its own skin weights; this file has the
// skeleton and the clips. The coil lies on the ground (root), the body rises out of it in three links, the loose end of the coil is a chain of five. Everything it
// does is one unhurried stroke: it sways, it does not shake (that is its Majin form, rigs/calligrave_majin.mjs). The three brushes and the scarf's ends follow.
import { BRUSHES, J, SCARF, TAIL_JOINTS, eyeFrame } from '../sculpt/calligrave.mjs';
import { K, TAU, both, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler, tr } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const spine = ['spine1', 'spine2', 'spine3'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);

const joints = [
  { name: 'root', at: J.root },
  ...spine.map((n, i) => ({ name: n, parent: i ? spine[i - 1] : 'root', at: J[n] })),
  { name: 'head', parent: 'spine3', at: J.head },
  { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: euler(tr(eyeFrame(s))) }, { name: `ear${s}`, parent: 'head', at: J.ear[s] },
    { name: `arm${s}`, parent: 'spine3', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
  ...['A', 'B'].flatMap((k) => [{ name: `scarf${k}1`, parent: 'spine3', at: SCARF[k][0] }, { name: `scarf${k}2`, parent: `scarf${k}1`, at: SCARF[k][2] }]),
  ...BRUSHES.flatMap((b) => [{ name: `brush${b}1`, parent: 'root', at: J.brush[b][0] }, { name: `brush${b}2`, parent: `brush${b}1`, at: J.brush[b][1] }]),
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'root', at: J.tail[i] })),
];

// ---- pieces ---------------------------------------------------------------------------------------------------------------

const GAPE = 25;   // the clips are written for a jaw that hangs this far open; `calm` below turns that into a shut mouth
/** [upper arm, forearm] for the left arm; 'guard' is the rest: one claw reaching out, the other hanging ready. */
const { arm, arms } = armPoser(J, {
  cock: [[0.72, 0.5, 0.2], [0.35, -0.75, 0.75]],
  rake: [[0.12, -0.95, -0.15], [-0.35, -0.9, -0.5]],
  flung: [[0.95, 0.15, 0.1], [0.75, -0.35, 0.55]],
  raise: [[0.88, -0.2, 0.42], [0.4, -0.35, 1]],
  ward: [[0.42, -0.9, 0.05], [-0.55, -0.5, 0.75]],
  limp: [[0.55, -0.6, -0.7], [0.3, -0.9, -0.45]],
  clutch: [[0.6, -0.55, 0.1], [-0.35, -0.35, 1]],
  write: [[0.45, -0.85, 0.1], [0.05, -0.85, 0.5]],
  reach: [[0.72, -0.75, -0.45], [0.12, -1, 0.05]],
});

const rear = (u, { lean = 0, tilt = 0, twist = 0, sway = 0, roll = 0, cycles = 1, lag = 0.14 } = {}) => Object.fromEntries(spine.map((n, i) => [n, { r: [lean / 3, tilt / 3 + roll * osc(u, cycles, -lag * i), twist / 3 + sway * osc(u, cycles, -lag * i)] }]));
const coil = (u, { amp = 1, cycles = 1 } = {}) => wave(tails, u, { cycles, lag: 0.1, amp: [0, 0.3 * amp, 2.2 * amp], grow: 0.5 });
/** The scarf's ends: `back` lifts them on the wind of a move, `g` how hard they flutter. */
function scarf(u, { g = 1, back = 0, cycles = 2 } = {}) {
  const f = (ph, a) => a * g * osc(u, cycles, ph);
  return {
    scarfA1: { r: [back + f(0, 5), f(0.2, 3), f(0.35, 6)] }, scarfA2: { r: [back * 0.6 + f(-0.2, 9), f(0, 7), f(0.1, 10)] },
    scarfB1: { r: [back * 0.8 + f(0.45, 5), f(0.6, 3), f(0.75, 6)] }, scarfB2: { r: [back * 0.5 + f(0.25, 9), f(0.4, 7), f(0.5, 10)] },
  };
}
/** The brushes: each bends at its foot and whips at the binding, never two alike. `lash` harder, `droop` lets them hang. */
function brushes(u, { g = 1, cycles = 1, lean = 0, droop = 0 } = {}) {
  return Object.fromEntries(BRUSHES.flatMap((b, i) => {
    const ph = 0.31 * i; const side = b === 'R' ? -1 : 1;
    return [[`brush${b}1`, { r: [lean + 30 * droop + 3.2 * g * osc(u, cycles, ph), side * 24 * droop + 3 * g * osc(u, cycles, ph + 0.25), 0] }],
      [`brush${b}2`, { r: [lean * 0.8 + 34 * droop + 6 * g * osc(u, cycles, ph - 0.16), side * 20 * droop + 6.5 * g * osc(u, cycles, ph + 0.08), 0], s: [1, 1, 1 + 0.05 * g * osc(u, cycles * 2, ph)] }]];
  }));
}
const ears = (back, u = 0, n = 0) => both('ear', { r: [18 * back, -12 * back + 2 * osc(u, n), 8 * back] });
/** The breath in its hands: next to nothing. */
const shiver = (u, n0, k0 = 1, n = 2, k = 0.5 * k0) => ({ head: { r: [0.5 * k * osc(u, n), 0.7 * k * osc(u, n, 0.37), 0] }, jaw: { r: [1.3 * k * osc(u, n, 0.6), 0, 0] }, handL: { r: [2.2 * k * osc(u, n, 0.2), 0, 0] }, handR: { r: [2.2 * k * osc(u, n, 0.7), 0, 0] } });

// ---- clips ----------------------------------------------------------------------------------------------------------------

const clips = {
  // it sways over its coil like a brush over paper, thinking; the head stays level
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.24, 14], [0.46, 14], [0.56, -13], [0.8, -13], [0.9, 0]]);
      return merge(rear(u, { lean: 2 + 2 * osc(u, 2, 0.1), sway: 1.9, roll: 1.5 }), coil(u, { amp: 1.4 }), scarf(u), brushes(u, { g: 1.1, cycles: 1 }), ears(0.35 + 0.1 * br, u, 2), shiver(u, 26), {
        spine3: { s: [1 + 0.014 * br, 1 + 0.02 * br, 1] }, head: { r: [2 * osc(u, 2, 0.45), look * 0.35, look] }, jaw: { r: [GAPE + 3 * br, 0, 0] }, ...eyes(Math.max(0.08, blinks(u, [[0.34, 0.37], [0.83, 0.86]]))),
        ...arm('L', u, [[0, 'guard']], [0.04 * osc(u, 1), 0.05 * osc(u, 1, 0.3), 0.07 * osc(u, 2, 0.15)]), ...arm('R', u, [[0, 'guard']], [0.05 * osc(u, 1, 0.3), 0, 0.09 * osc(u, 2, 0.4)]),
      });
    },
  },

  // it pours forward, the wave running through the whole of it, claws pulling at the air
  walk: {
    seconds: 0.86,
    pose: (t, u) => merge(rear(u, { lean: 16, sway: 5.5, roll: 4.4, lag: 0.13 }), coil(u, { amp: 4.5 }), scarf(u, { g: 1.6, back: -6 }), brushes(u, { g: 2, cycles: 1, lean: -9 }), ears(0.8), shiver(u, 6, 0.6), {
      root: { p: [0.8 * osc(u, 1, 0.1), 0, 0.15 + 0.15 * osc(u, 2)], r: [0, 0, 3 * osc(u, 1, 0.2)] },
      head: { r: [-11 + 2 * osc(u, 2), -4 * osc(u, 1, -0.3), -13 * osc(u, 1, -0.28)] }, jaw: { r: [GAPE - 4, 0, 0] }, ...eyes(0.15),
      ...arm('L', u, [[0, 'guard']], [0, -0.4 * osc(u, 1), 0.22 * osc(u, 1, 0.25)]), ...arm('R', u, [[0, 'guard']], [0, 0.4 * osc(u, 1), -0.22 * osc(u, 1, 0.25)]),
    }),
  },

  // fidget: it freezes, then its head snaps round, and round again, ears up, listening
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const a = K(u, [[0, 0], [0.12, 1], [0.42, 1], [0.5, -0.9], [0.78, -0.9], [0.92, 0]]); const on = win(u, 0.02, 0.94, 0.1); const sniff = Math.max(0, osc(u, 14)) * on;
      return merge(rear(u, { lean: 7 * on, twist: 15 * a, tilt: 6 * a, sway: 0.6 }), coil(u, { amp: 1 }), scarf(u, { g: 1.1 }), brushes(u, { g: 1.2, cycles: 1 }), ears(0.35 - 0.6 * on), shiver(u, 16, 0.6), {
        head: { r: [6 * on - 2.5 * sniff, 10 * a, 24 * a] }, jaw: { r: [GAPE - 15 * on, 0, 0] }, ...eyes(0.1 + 0.4 * on), ...arms(0, [[0, 'guard']], [0.06 * on, 0, 0.14 * on]),
      });
    },
  },

  // fidget: the three brushes write in the air behind it, a stroke each, while its own claw follows them, eyes narrowed
  idle_write: {
    seconds: 3.2,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.14, 1], [0.82, 1], [0.96, 0]]);
      const pen = (b, u0) => { const k = win(u, u0, u0 + 0.24, 0.06); const x = Math.sin(TAU * 6 * u) * k; const y = Math.cos(TAU * 6 * u) * k; return { [`brush${b}1`]: { r: [-11 * k + 6 * y, 14 * x, 0] }, [`brush${b}2`]: { r: [16 * y, 22 * x, 0] } }; };
      const s = Math.sin(TAU * 6 * u) * on; const c = Math.cos(TAU * 6 * u) * on;
      return merge(rear(u, { lean: 5 * on, twist: -7 * on, sway: 0.9 }), coil(u, { amp: 1.2 }), scarf(u, { g: 1 }), brushes(u, { g: 0.7, cycles: 2 }), pen('R', 0.12), pen('M', 0.37), pen('L', 0.62), ears(0.3), shiver(u, 20, 0.5), {
        head: { r: [9 * on, -7 * on, -12 * on + 3 * s] }, jaw: { r: [GAPE - 8 * on, 0, 0] }, ...eyes(0.1 + 0.42 * on),
        ...arm('R', u, [[0, 'guard'], [0.16, 'write'], [0.8, 'write'], [0.96, 'guard']], [0.13 * s, 0, 0.13 * c]), ...arm('L', u, [[0, 'guard']], [0.05 * on, 0, 0]), handR: { r: [16 * c, 0, 14 * s] },
      });
    },
  },

  // fidget: it draws the scarf straight with one claw, flicks the end back over its shoulder and closes its eyes a moment, satisfied
  idle_scarf: {
    seconds: 2.8,
    pose: (t, u) => {
      const a = K(u, [[0, 0], [0.2, 1], [0.48, 1], [0.62, 0]]); const flick = win(u, 0.5, 0.82, 0.08); const calm_ = win(u, 0.62, 0.92, 0.08);
      return merge(rear(u, { lean: 4 * a - 5 * calm_, twist: 6 * a, sway: 0.9 }), coil(u, { amp: 1.2 }), scarf(u, { g: 1, back: -12 * a + 20 * flick }), brushes(u, { g: 0.9 }), ears(0.1 + 0.3 * calm_, u, 2), {
        head: { r: [10 * a - 6 * calm_, 5 * a, 12 * a] }, jaw: { r: [GAPE, 0, 0] }, ...eyes(0.3 * a + calm_),
        ...arm('L', u, [[0, 'guard'], [0.2, 'clutch'], [0.46, 'clutch'], [0.58, 'flung'], [0.68, 'flung'], [0.95, 'guard']], [0, 0, 0.1 * a * osc(u, 5)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.05 * osc(u, 2)]),
      });
    },
  },

  // battle: it sways back out of reach, a claw cocked behind its ear, the brushes bending with it
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return merge(rear(u, { lean: -26 * w, twist: -16 * w }), coil(u, { amp: 1 }), scarf(u, { g: 0.6, back: -6 * w, cycles: 1 }), brushes(u, { g: 0.5, lean: 9 * w }), ears(0.35 + 0.65 * w), {
        head: { r: [23 * w, 0, 14 * w] }, jaw: { r: [GAPE - 12 * w, 0, 0] }, ...eyes(0.08 + 0.35 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cock']]), ...arm('L', u, [[0, 'guard'], [0.85, 'reach']]),
      });
    },
  },

  // battle: the lunge: it whips out over its coil, raking down across the foe with jaws wide; lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.28, 0]]); const hit = K(u, [[0.06, 0], [0.38, 1], [0.62, 1], [1, 0]]);
      return merge(rear(u, { lean: -26 * pre + 44 * hit, twist: -16 * pre + 20 * hit }), coil(u, { amp: 1.5 }), scarf(u, { g: 0.6, back: 8 * pre - 30 * hit, cycles: 1 }), brushes(u, { g: 0.6, lean: 9 * pre - 16 * hit }), ears(1), {
        head: { r: [23 * pre - 30 * hit, 0, 14 * pre - 17 * hit] }, jaw: { r: [GAPE - 12 * pre + 14 * hit, 0, 0] }, ...eyes(0.35),
        ...arm('R', u, [[0, 'cock'], [0.1, 'cock'], [0.4, 'rake'], [0.64, 'rake'], [1, 'guard']]), ...arm('L', u, [[0, 'reach'], [0.36, 'cock'], [0.62, 'cock'], [1, 'guard']]), handR: { s: 1 + 0.18 * hit, r: [10 * hit, 0, 0] },
      });
    },
  },

  // battle: hit. The long neck cracks back like a whip, the claws fly wide
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return merge(rear(u, { lean: -24 * k, tilt: 9 * sh, twist: 9 * sh }), coil(u, { amp: 2.6, cycles: 2 }), scarf(u, { g: 1.6, back: -14 * k }), brushes(u, { g: 2.4, cycles: 2, lean: 8 * k }), ears(1.1 * k + 0.2), {
        head: { r: [9 * k, 7 * sh, 8 * sh + 8 * k] }, jaw: { r: [GAPE + 15 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0.08), ...arms(k, [[0, 'guard'], [1, 'flung']]),
      });
    },
  },

  // battle: a smaller blow, taken on crossed forearms
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return merge(rear(u, { lean: -12 * k }), coil(u, { amp: 1.2 }), scarf(u, { g: 0.8, back: -6 * k, cycles: 1 }), brushes(u, { g: 1, lean: 5 * k }), ears(0.35 + 0.7 * k), {
        head: { r: [15 * k, 0, 0] }, jaw: { r: [GAPE - 16 * k, 0, 0] }, ...eyes(0.08 + 0.6 * k), ...arms(k, [[0, 'guard'], [1, 'ward']]),
      });
    },
  },

  // battle: knocked out. A jolt, then it pours down sideways over its own coil; the brushes wilt
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.62); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return merge(rear(u, { lean: -18 * jolt + 46 * d, tilt: 9 * sway - 30 * d, twist: -8 * d }), coil(u, { amp: 1.5 * (1 - d) }), scarf(u, { g: 1 - 0.8 * d, back: -8 * jolt - 64 * d }), brushes(u, { g: 1 - d, droop: 0.8 * d }), ears(0.35 + 0.8 * d), {
        head: { r: [-6 * jolt - 20 * d, 10 * d, 6 * sway + 26 * d] }, jaw: { r: [GAPE + 6 * jolt - 9 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)), ...arms(u, [[0, 'guard'], [0.14, 'flung'], [0.74, 'limp']]),
      });
    },
  },

  // battle / evolution: it gathers, then rears up to its full height, arms and brushes spread
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k;
      return merge(rear(u, { lean: 20 * g - 20 * k, twist: 1.6 * q }), coil(u, { amp: 2.2, cycles: 2 }), scarf(u, { g: 1.4, cycles: 3, back: 12 * k }), brushes(u, { g: 1.8, cycles: 3, lean: -7 * k }), ears(0.35 + 0.5 * k), {
        head: { r: [14 * g - 8 * k, 0, 1.5 * q] }, jaw: { r: [GAPE - 10 * g + 13 * k + 2 * q, 0, 0] }, ...eyes(0.6 * g + 0.08), ...arms(u, [[0, 'guard'], [0.18, 'clutch'], [0.36, 'raise'], [0.84, 'raise'], [1, 'guard']]),
      });
    },
  },

  // sent out: it uncoils upwards out of a crouch over its own ring, the brushes springing up behind it
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.16) / 0.5); const over = win(u, 0.5, 0.98, 0.16);
      return merge(rear(u, { lean: 48 * c - 13 * over }), coil(u, { amp: 1.6 }), scarf(u, { g: 1, back: -50 * c + 8 * over, cycles: 1 }), brushes(u, { g: 0.8, droop: 0.7 * c, lean: -5 * over }), ears(0.35 + 0.6 * c), {
        head: { r: [-4 * c - 6 * over, 0, 0] }, jaw: { r: [GAPE - 20 * c + 8 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0.08), ...arms(u, [[0, 'limp'], [0.3, 'limp'], [0.66, 'flung'], [1, 'guard']]),
      });
    },
  },

  // recalled: it hides its face behind its claws and sinks
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return merge(rear(u, { lean: 24 * k }), coil(u, { amp: 1.2 }), scarf(u, { g: 0.6, back: -24 * k, cycles: 1 }), brushes(u, { g: 0.6, droop: 0.3 * k }), ears(0.35 + 0.6 * k), {
        head: { r: [10 * k, 0, 0] }, jaw: { r: [GAPE * (1 - 0.9 * k), 0, 0] }, ...eyes(k), ...arms(u, [[0, 'guard'], [0.5, 'ward']]),
      });
    },
  },
};

/** Its mouth stays shut where the Majin's hangs, and opens only as far as a clip goes beyond that. Shut eyes sink into their sockets: the camera looks down. */
const calm = (q) => ({ ...q, jaw: { r: [Math.max(0, 1.1 * ((q.jaw?.r[0] ?? GAPE) - GAPE - 3)), 0, 0] }, ...Object.fromEntries(SIDES.map((s) => { const z = q[`eye${s}`]?.s; return [`eye${s}`, z ? { s: [z[0], 0.25 + 0.75 * Math.min(1, z[2] / 0.6), Math.min(0.88, z[2])] } : undefined]; })) });
export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => calm(c.pose(t, u)) }])) });

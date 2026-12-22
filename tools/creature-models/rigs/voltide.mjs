// Voltide's rig: the young electric anglerfish. The model is a sculpt (sculpt/voltide.mjs) with its own smooth weights; the pivots
// come from it.
//
// It stands on its pelvic fins (legL / legR, off the root) and moves like a mudskipper with a temper: the head leads, a wave runs down
// the tail to the fork, the great pectorals beat with their tips late, the sail leans after, and the lamp swings behind everything
// (lure1..3), its sparks jumping on joints of their own. The jaw hangs a little open whenever it is up to something.
import { J, TAIL_JOINTS, eyeFrame } from '../sculpt/voltide.mjs';
import { HIDE, K, TAU, both, hash, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { eyeSlits as eyes } from './lib/kit.mjs';
import { euler, tr } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.map((s) => ({ name: `leg${s}`, parent: 'root', at: J.leg[s] })),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'head', parent: 'body', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: euler(tr(eyeFrame(s))) })),
  ...SIDES.flatMap((s) => [{ name: `fin${s}`, parent: 'body', at: J.fin[s] }, { name: `tip${s}`, parent: `fin${s}`, at: J.tip[s] }]),
  { name: 'sail', parent: 'body', at: J.sail },
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })), { name: 'fork', parent: tails[TAIL_JOINTS - 1], at: J.fork },
  { name: 'lure1', parent: 'head', at: J.lure[0] }, { name: 'lure2', parent: 'lure1', at: J.lure[1] }, { name: 'lure3', parent: 'lure2', at: J.lure[2] },
  { name: 'sparkA', parent: 'lure3', at: J.lamp }, { name: 'sparkB', parent: 'lure3', at: J.lamp },
];

// ---- pieces ---------------------------------------------------------------------------------------------------------------

/** The wave down its length: `g` × `c`; `side` curls the tail, `up` lifts it. */
const swim = (u, { g = 1, c = 1, side = 0, up = 0 } = {}) => ({
  ...Object.fromEntries(tails.map((n, i) => [n, { r: [up * (0.7 + 0.2 * i), 0, side + (5 + 2.4 * i) * g * osc(u, c, -0.08 - 0.1 * i)] }])),
  fork: { r: [2 * g * osc(u, 2 * c, 0.2), 0, side * 0.6 + 13 * g * osc(u, c, -0.42)] }, sail: { r: [1.2 * g * osc(u, c, 0.3), 3 * g * osc(u, c, -0.1), 0] },
});
/** The pectorals: `up` raises them, `back` folds them along the flanks (minus spreads them forward), `g` × `c` beats. */
const fins = (u, { g = 5, c = 2, up = 0, back = 0 } = {}) => merge(both('fin', { r: [0, -up - g * osc(u, c), back + 0.5 * g * osc(u, c, 0.25)] }), both('tip', { r: [0, -0.4 * up - 1.4 * g * osc(u, c, -0.14), 0.4 * back + 0.6 * g * osc(u, c, 0.1)] }));
/** The lamp: `r` bends the stalk, `k` swells it, `z` how wildly the sparks jump. */
const lamp = (u, { g = 1, c = 1, r = [0, 0, 0], k = 0, z = 0 } = {}) => {
  const j = (n) => (hash(Math.floor(u * 24) % 24 + n) - 0.5) * z;
  return {
    lure1: { r: [0.6 * r[0] + 2 * g * osc(u, c, 0.1), 0.6 * r[1] + 2 * g * osc(u, c, 0.35), 0.6 * r[2] + 2.4 * g * osc(u, c, 0.55)] }, lure2: { r: [r[0] + 3.4 * g * osc(u, c, -0.05), r[1] + 3.4 * g * osc(u, c, 0.2), r[2] + 3.4 * g * osc(u, c, 0.4)] },
    lure3: { r: [-0.6 * r[0] + 6 * g * osc(u, c, -0.2), -0.6 * r[1] + 6 * g * osc(u, c, 0.05), 0], s: 1 + k },
    sparkA: { r: [0, 14 * osc(u, c) + 40 * j(3), 0], s: Math.max(0.05, 0.92 + 0.14 * osc(u, 4 * c) + 0.5 * z * Math.abs(j(7)) + k) }, sparkB: { r: [0, -14 * osc(u, c) + 40 * j(11), 0], s: Math.max(0.05, 0.92 - 0.14 * osc(u, 4 * c) + 0.5 * z * Math.abs(j(17)) + k) },
  };
};
const legs = (l, r = l) => ({ legL: { r: l[0], p: l[1] ?? [0, 0, 0] }, legR: { r: [r[0][0], -r[0][1], -r[0][2]], p: r[1] ? [-r[1][0], r[1][1], r[1][2]] : [0, 0, 0] } });
const jaw = (a) => ({ jaw: { r: [a, 0, 0] } });

// ---- clips ------------------------------------------------------------------------------------------------------------------

const clips = {
  // propped on its fins, breathing through its gills, the tail idling, a hard look to either side
  idle: {
    seconds: 4,
    pose: (t, u) => { const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.25, 1], [0.46, 1], [0.57, -0.9], [0.8, -0.9], [0.92, 0]]); return merge({ body: { p: [0, 0, 0.35 * br], r: [1 * br, 1.2 * osc(u, 1), 3 * look], s: [1 + 0.014 * br, 1, 1 + 0.01 * br] }, head: { r: [-1.4 * osc(u, 2, 0.2), 3 * look, 11 * look] } }, jaw(2.5 + 2 * osc(u, 2, 0.1)), eyes(blinks(u, [[0.32, 0.36], [0.86, 0.9]])), fins(u, { g: 4.5, c: 2 }), swim(u, { g: 0.9, side: -2 * look }), lamp(u, { r: [0, 0, -5 * look], z: 0.35 })); },
  },

  // it rows itself along, fin over fin, the whole body snaking
  walk: {
    seconds: 0.72,
    pose: (t, u) => {
      const s = osc(u, 1, 0.2); const step = (ph) => { const v = (((u + ph) % 1) + 1) % 1; const up = Math.max(0, Math.sin(TAU * v)); return [[-8 * up, -7 * up, 20 * Math.cos(TAU * v)], [0, 1.3 * Math.cos(TAU * v), 1.8 * up]]; };
      return merge(legs(step(0), step(0.5)), { body: { p: [0.5 * s, 0, 0.5 * Math.abs(osc(u, 1, 0.1))], r: [-2, 4 * s, 7 * s] }, head: { r: [1, -2 * s, -9 * s] } }, jaw(4), eyes(0.1), fins(u, { g: 13, c: 1, up: 4, back: 8 }), swim(u, { g: 2.1 }), lamp(u, { g: 1.6, r: [-6, 0, 0], z: 0.5 }));
    },
  },

  // fidget: it cranes round at a sound, one fin flaring
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); return merge({ body: { r: [-1 * on, 3 * on, 8 * on], p: [0, 0, 0.4 * on] }, head: { r: [-3 * on, 10 * on, 19 * on] } }, jaw(3 + 4 * win(u, 0.4, 0.62, 0.08)), eyes(0.15 * on + blinks(u, [[0.3, 0.34], [0.86, 0.9]])), fins(u, { g: 4, c: 2 }), { finL: { r: [0, -16 * on, -10 * on] }, tipL: { r: [0, -9 * on, 0] } }, swim(u, { g: 0.9, side: -5 * on }), lamp(u, { r: [-3 * on, 0, -9 * on], z: 0.4 })); },
  },

  // fidget: a charge builds, the fins shiver, the lamp jitters, then it cracks through the whole fish and the jaw snaps
  idle_charge: {
    seconds: 2.4,
    pose: (t, u) => {
      const build = K(u, [[0, 0], [0.5, 1], [0.6, 1], [0.7, 0]]); const zap = win(u, 0.58, 0.8, 0.035); const j = osc(u, 26) * build; const q = osc(u, 30) * zap;
      return merge({ body: { r: [-4 * build + 3 * zap, 2.4 * q, 0], p: [0, 0, -0.7 * build + 1.2 * zap], s: 1 + 0.02 * zap }, head: { r: [5 * build - 13 * zap, 2 * q, 0] } }, jaw(2 + 25 * zap), eyes(0.4 * build * (1 - zap)), fins(u, { g: 3 + 2 * build, c: 2, up: 4 * build + 16 * zap + 1.6 * j, back: 14 * build - 24 * zap }), swim(u, { g: 0.8, up: 5 * zap, side: 3 * q }), lamp(u, { g: 0.7, r: [-8 * build + 1.4 * j, 0, 1.4 * j], k: 0.2 * build + 0.18 * zap, z: 0.4 + 1.6 * build }));
    },
  },

  // fidget: it dangles the lamp before its nose to tempt something, and snaps
  idle_lure: {
    seconds: 2.8,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.2, 1], [0.6, 1], [0.7, 0]]); const sw = osc(u, 4) * win(u, 0.18, 0.6, 0.06); const snap = K(u, [[0.56, 0], [0.63, 1], [0.69, 0.1], [0.84, 0]]); return merge({ body: { r: [4 * on, 0, -3 * sw], p: [0, -1.4 * snap, -0.5 * on] }, head: { r: [5 * on - 11 * snap, 0, -5 * on + 4 * sw] } }, jaw(2 + 28 * snap), eyes(0.35 * on), fins(u, { g: 3, c: 3, back: 8 * on - 18 * snap }), swim(u, { g: 0.7 + 0.7 * on, c: 2 }), lamp(u, { g: 0.6, r: [9 * on - 10 * snap, 0, 9 * on + 7 * sw], k: 0.12 * on, z: 0.4 })); },
  },

  // battle: it coils back on its fins, everything swept up, the jaw parting
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge({ root: { p: [0, 1.6 * w, 0] }, body: { r: [-10 * w, 0, -7 * w], p: [0, 0, -0.6 * w] }, head: { r: [6 * w, 0, 5 * w] } }, legs([[-10 * w, 0, 0]]), jaw(3 + 13 * w), eyes(0.3 * w), fins(u, { g: 0, up: 17 * w, back: -16 * w }), swim(u, { g: 0, side: 9 * w, up: 4 * w }), lamp(u, { g: 0, r: [-15 * w, 0, 0], k: 0.15 * w, z: 1.2 * w })); } },

  // battle: a leaping bite, the tail whipped straight behind it; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.24, 0]]); const go = K(u, [[0.04, 0], [0.32, 1], [0.6, 0.9], [1, 0]]); const air = win(u, 0.06, 0.5, 0.16); const open = K(u, [[0, 16], [0.26, 34], [0.42, 1], [0.62, 1], [1, 2]]); const l = [[26 * go, 0, 0]];
      return merge({ root: { p: [0, 1.6 * pre - 6 * go, 2.2 * air] }, body: { r: [-10 * pre + 8 * go, 0, -7 * pre], p: [0, 0, -0.6 * pre] }, head: { r: [6 * pre - 5 * go, 0, 5 * pre] } }, legs(l), jaw(open), eyes(0.2), fins(u, { g: 0, up: 17 * pre - 6 * go, back: -16 * pre + 24 * go }), swim(u, { g: 1.4 * go, c: 2, side: 9 * pre - 5 * go }), lamp(u, { g: 0, r: [-15 * pre - 14 * go, 0, 0], k: 0.15 * pre + 0.2 * go, z: 1.6 }));
    },
  },

  // battle: hit. The head snaps back, the fins fly out, the lamp whips round
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge({ root: { p: [0.4 * q, 2.0 * k, 0.3 * k] }, body: { r: [-6 * k, 6 * k + 4 * q, 4 * q] }, head: { r: [-13 * k, 5 * q, 8 * k + 5 * q] } }, legs([[-9 * k, -8 * k, 0]]), jaw(3 + 20 * k), eyes(u > 0.06 ? 1 : 0), fins(u, { g: 5 * k, c: 3, up: 22 * k, back: -12 * k }), swim(u, { g: 1.6, c: 2, side: -7 * k }), lamp(u, { g: 1.6, c: 2, r: [12 * k, 0, 13 * k], k: -0.1 * k, z: 1.4 })); } },

  // battle: a smaller blow; it ducks behind its fins
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge({ root: { p: [0, 1.4 * k, 0] }, body: { r: [2 * k, 0, 5 * k], p: [0, 0, -0.8 * k] }, head: { r: [8 * k, 0, 4 * k] } }, jaw(2), eyes(0.8 * k), fins(u, { g: 0, up: 5 * k, back: -34 * k }), swim(u, { g: 0.6, side: 5 * k }), lamp(u, { g: 0.4, r: [-8 * k, 0, -5 * k], z: 0.4 })); } },

  // battle: knocked out. It heels over, the fins spread flat, and the lamp goes dim on the ground
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.22, 0.06); const d = smooth((u - 0.16) / 0.56); const q = Math.sin(TAU * 1.5 * u) * (1 - d);
      return merge({ root: { p: [0, 0.8 * j, 1.4 * j] }, body: { r: [-5 * j + 3 * d, 13 * d + 4 * q, 5 * d], p: [0, 0, -3.4 * d] }, head: { r: [-9 * j + 9 * d, 6 * d, 5 * q + 6 * d] } }, legs([[0, -22 * d, 10 * d]]), jaw(3 + 14 * j + 7 * d), eyes(Math.max(j, 1.5 * d)), fins(u, { g: 3 * (1 - d), up: 16 * j - 26 * d, back: 12 * d }), swim(u, { g: 1 - d, side: 7 * d, up: 1.5 * d }), lamp(u, { g: 1 - d, r: [10 * d - 6 * j, 0, 0], k: -0.24 * d, z: 1 - d }), { sparkA: { s: Math.max(HIDE, 1 - 1.3 * d) }, sparkB: { s: Math.max(HIDE, 1 - 1.3 * d) } });
    },
  },

  // battle / evolution: it rears, fins wide, the lamp blazing, jaws open to the sky
  celebrate: { seconds: 0.6, pose: (t, u) => { const g = win(u, 0, 0.24, 0.1); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.7)))); const k = K(u, [[0.14, 0], [0.34, 1], [0.84, 1], [1, 0]]); return merge({ root: { p: [0, 0, 4.0 * h] }, body: { r: [5 * g - 13 * k, 0, 3 * osc(u, 2) * k], p: [0, 0, -1.0 * g] }, head: { r: [4 * g - 9 * k, 0, 0] } }, legs([[18 * h, -10 * h, 0]]), jaw(3 + 18 * k), eyes(0.5 * g), fins(u, { g: 11 * k, c: 3, up: 12 * k, back: -14 * k }), swim(u, { g: 1 + k, c: 3, up: 7 * k }), lamp(u, { g: 1, c: 2, r: [-9 * k, 0, 0], k: 0.28 * k, z: 0.6 + 1.6 * k })); } },

  // sent out: a flash, it slaps down on its belly and pushes itself up
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.42); const o = win(u, 0.52, 0.98, 0.16); return merge({ body: { r: [4 * c - 4 * o, 0, -8 * c], p: [0, 0, -3.0 * c + 0.5 * o] }, head: { r: [9 * c - 8 * o, 0, -5 * c] } }, legs([[0, -20 * c, 6 * c]]), jaw(3 + 12 * o), eyes(u < 0.28 ? 1 : 0), fins(u, { g: 0, up: -16 * c + 15 * o, back: 14 * c - 10 * o }), swim(u, { g: 1.2, c: 2, side: 7 * c, up: 2 * c }), lamp(u, { g: 0.8, r: [-9 * c - 4 * o, 0, 0], k: 0.35 * win(u, 0, 0.5, 0.12) + 0.12 * o, z: 1.6 * (1 - u) })); } },

  // recalled: a dip of the head, the lamp with it, and one fin flicked
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge({ body: { r: [3 * k, 0, 3 * k], p: [0, 0, -0.6 * k] }, head: { r: [8 * k, 0, 4 * k] } }, jaw(2), eyes(k), fins(u, { g: 3, c: 1 }), { finL: { r: [0, (-15 - 8 * osc(u, 2)) * k, 0] } }, swim(u, { g: 1 }), lamp(u, { g: 0.5, r: [5 * k, 0, 0], z: 0.4 })); } },
};

// the game looks down on it: the head is carried a little high in every clip
export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u), { head: { r: [-6, 0, 0] } }) }])) });

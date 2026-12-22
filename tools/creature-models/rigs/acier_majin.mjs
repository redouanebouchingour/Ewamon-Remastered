// Acier Majin's rig: a golem with a sword in each of its four fists. The model is a sculpt (sculpt/acier_majin.mjs) with
// its own skin weights; this file has the skeleton and the clips.
//
// Two arm posers, one per pair: arm / fore / hand are the upper arms, arm2 / fore2 / hand2 the lower. A sword is part of its
// hand, so a pose is judged by where the blade goes; the hands add a turn of their own where a cut needs it. The stone is
// slow to start and hard to stop: planted feet, short stomps, weight behind every blow.
import { A, J, SWORD } from '../sculpt/acier_majin.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { add, cross, dot, euler, matR, mm, mul, mv, sub, tr, turn, unit } from './lib/limbs.mjs';
import { armPoser, planted } from './lib/pose.mjs';

const SIDES = ['L', 'R'];
const across = (v, t) => unit(sub(v, mul(t, dot(v, t))));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head },
  ...[['U', ''], ['D', '2']].flatMap(([w, t]) => SIDES.flatMap((s) => [
    { name: `arm${t}${s}`, parent: 'chest', at: A[w].shoulder[s] }, { name: `fore${t}${s}`, parent: `arm${t}${s}`, at: A[w].elbow[s] }, { name: `hand${t}${s}`, parent: `fore${t}${s}`, at: A[w].wrist[s] },
  ])),
  { name: 'cloth1', parent: 'handR', at: J.cloth }, { name: 'cloth2', parent: 'cloth1', at: J.cloth2 },
  { name: 'beads', parent: 'handL', at: J.beads },
];

// ---- pieces ---------------------------------------------------------------------------------------------------------

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] directions, written for the left arms; the right ones mirror x. */
const UP = {
  high: [[0.75, 0.1, 0.62], [0.12, 0.15, 1]],            // both blades raised to fall
  chop: [[0.72, -0.82, 0.12], [0.22, -1, 0.08]],             // and down at the foe
  cross: [[0.72, -0.55, 0.42], [-0.42, -0.4, 0.85]],     // crossed before the helm
  wide: [[1, 0.05, 0.25], [0.75, -0.1, 0.66]],
  hang: [[0.72, -0.3, -0.62], [0.35, -0.7, -0.55]],
};
const LOW = {
  back: [[0.92, 0.3, -0.35], [0.85, 0.1, -0.1]],
  cut: [[0.95, -0.55, -0.12], [0.6, -0.9, 0.12]],
  guard2: [[0.8, -0.5, -0.4], [0.25, -0.75, 0.5]],
  wide: [[1, -0.1, -0.05], [0.85, -0.35, 0.3]],
  prop: [[0.92, -0.3, -0.2], [0.82, -0.55, 0.12]],        // beaten: the lower fists held off the ground, wide
};
const U = armPoser(A.U, UP); const D = armPoser(A.D, LOW);
const low = (q) => Object.fromEntries(Object.entries(q).map(([k, v]) => [k.replace(/^(arm|fore)/, '$12'), v]));
const up1 = U.arm; const lo1 = (...a) => low(D.arm(...a));
const ups = (u, keys, sway) => U.arms(u, keys, sway); const los = (u, keys, sway) => low(D.arms(u, keys, sway));
const G = [[0, 'guard']];
/** The arms at rest: each sword weighed on its own beat. */
const weigh = (u, g = 1, c = 1) => ({
  ...up1('L', u, G, [0.05 * g * osc(u, c, 0.1), 0, 0.06 * g * osc(u, 2 * c, 0.1)]), ...up1('R', u, G, [-0.05 * g * osc(u, c, 0.35), 0, 0.06 * g * osc(u, 2 * c, 0.3)]),
  ...lo1('L', u, G, [0.04 * g * osc(u, c, 0.6), 0, 0.06 * g * osc(u, 2 * c, 0.5)]), ...lo1('R', u, G, [-0.04 * g * osc(u, c, 0.8), 0, 0.06 * g * osc(u, 2 * c, 0.7)]),
});
const hang = (u, { g = 1, c = 2, back = 0, side = 0 } = {}) => ({
  cloth1: { r: [6 * g * osc(u, c) + back, 5 * g * osc(u, c, 0.25) + side, 0] }, cloth2: { r: [9 * g * osc(u, c, -0.15) + back * 1.2, 7 * g * osc(u, c, 0.1) + side, 0] }, beads: { r: [5 * g * osc(u, c, 0.4) + back * 0.8, 4 * g * osc(u, c, 0.6), 0] },
});
const PARENT = new Map(joints.map((j) => [j.name, j.parent]));
/** How a joint is turned in the world in this pose. */
const facing = (pose, n) => { const R = matR(pose[n]?.r ?? [0, 0, 0]); return PARENT.get(n) ? mm(facing(pose, PARENT.get(n)), R) : R; };
/** Turns the wrists so that the blades point where a clip wants them, `k` of the way: { UL: [x, y, z], … } in the world. */
function aim(pose, k, dirs) {
  const out = { ...pose };
  for (const [w, d] of Object.entries(dirs)) { const t = w[0] === 'U' ? '' : '2'; const s = w[1]; out[`hand${t}${s}`] = { r: euler(turn(SWORD[w].dir, mv(tr(facing(pose, `fore${t}${s}`)), unit(d)), k)) }; }
  return out;
}
/** Rolls the lower right sword about its own blade, `deg` degrees: the long crossbar lies flat instead of digging in. */
function roll(pose, deg) {
  const q = across([0, 0, 1], SWORD.DR.dir); const e = cross(SWORD.DR.dir, q); const a = (deg * Math.PI) / 180; const f = [q, e, SWORD.DR.dir]; const g = [add(mul(q, Math.cos(a)), mul(e, Math.sin(a))), add(mul(e, Math.cos(a)), mul(q, -Math.sin(a))), SWORD.DR.dir];
  return { ...pose, hand2R: { ...pose.hand2R, r: euler(mm(matR(pose.hand2R.r), mm(tr(g), f))) } };
}
const AT = new Map(joints.map((j) => [j.name, j.at]));
/** Where a joint's pivot is in the world in this pose. */
function pivot(pose, n) {
  const up = PARENT.get(n); const at = add(sub(AT.get(n), up ? AT.get(up) : [0, 0, 0]), pose[n]?.p ?? [0, 0, 0]);
  return up ? add(pivot(pose, up), mv(facing(pose, up), at)) : at;
}
/** The ground under the claws, and how far each lower sword reaches from the wrist: to its point, and back to its pommel. */
const FLOOR = 4.35; const REACH = { DL: [14.2, 5.6], DR: [18.8, 6.0] };
/** No sword goes through the floor: a lower wrist gives just enough to keep the point above it, and the pommel if it can. */
function clear(pose) {
  const out = { ...pose };
  for (const [w, [tip, back]] of Object.entries(REACH)) {
    const n = `hand2${w[1]}`; const R = facing(pose, n); const d = mv(R, SWORD[w].dir); const h = pivot(pose, n)[2] - FLOOR - 0.6;
    const z = Math.min(0.98, Math.max(-0.98, Math.max(Math.min(d[2], h / back), -h / tip))); if (Math.abs(z - d[2]) < 1e-4) continue;
    const goal = add(mul(unit([d[0], d[1], 0]), Math.sqrt(1 - z * z)), [0, 0, z]);
    out[n] = { ...pose[n], r: euler(mm(tr(facing(pose, PARENT.get(n))), mm(turn(d, goal), R))) };
  }
  return out;
}
const hands = (l, r, l2 = [0, 0, 0], r2 = [0, 0, 0]) => ({ handL: { r: l }, handR: { r }, hand2L: { r: l2 }, hand2R: { r: r2 } });

// ---- clips ----------------------------------------------------------------------------------------------------------

const clips = {
  // it stands like a cliff; the four swords rise and settle in turn
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.18, 0], [0.32, 14], [0.48, 14], [0.62, -12], [0.82, -12], [0.95, 0]]);
      return { ...stance([0.3 * osc(u, 1), 0, -0.3 - 0.2 * osc(u, 2, 0.25)], [0, 0.5 * osc(u, 1), 0]), body: { r: [0.6 + 0.6 * osc(u, 2), 0, 0.8 * osc(u, 1)] }, chest: { r: [-1.2 * osc(u, 2, 0.1), 0, look * 0.1], s: [1 + 0.008 * osc(u, 2), 1 + 0.012 * osc(u, 2), 1] }, head: { r: [1.2 * osc(u, 2, 0.4), 0, look] }, ...weigh(u), ...hang(u) };
    },
  },

  // a stomp: short, square strides, the whole block rolling over them
  walk: {
    seconds: 1,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.58; const Q = 3.2;
        if (v < down) { const q = v / down; return { p: [0, Q * (2 * q - 1), 0.4 * smooth((q - 0.8) / 0.2)], r: [-8 * smooth(1 - q / 0.14) + 12 * smooth((q - 0.76) / 0.24), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [0, Q * (1 - 2 * smooth(q)), 0.4 * (1 - q) + 2.1 * Math.sin(Math.PI * q)], r: [K(q, [[0, 12], [0.35, 18], [0.8, -6], [1, -8]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return { ...stance([0.9 * osc(u, 1, 0.02), -0.2, -0.7 + 0.32 * osc(u, 2, -0.05)], [2, 2.4 * osc(u, 1, 0.02), 2 * s], { L: foot('L'), R: foot('R') }), body: { r: [2, -3 * osc(u, 1, 0.02), -2 * s] }, chest: { r: [2, 0, -5 * s] }, head: { r: [-3, 0, 5 * s] }, ...weigh(u, 1.4), ...hang(u, { back: 6 }) };
    },
  },

  // fidget: the helm grinds round; the near swords swing up between it and whatever that was
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.95, 0]]);
      return { ...stance([0.4 * on, 0, -0.4 - 0.2 * on]), body: { r: [0, 0, 5 * on] }, chest: { r: [1 * on, 0, 7 * on] }, head: { r: [2 * on, 0, 24 * on] }, ...weigh(u), ...lo1('L', u, [[0, 'guard'], [0.24, 'guard2'], [0.72, 'guard2'], [0.96, 'guard']]), ...hang(u) };
    },
  },

  // fidget: it hunches, head low, every fist shaking with rage, until the shoulders roll it off
  idle_seethe: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.7, 1], [0.88, 0]]); const q = Math.sin(TAU * 18 * u) * win(u, 0.14, 0.7, 0.1); const roll = win(u, 0.74, 0.98, 0.1);
      return aim({ ...stance([0.05 * q, 0, -0.4 - 1.3 * on]), body: { r: [6 * on, 0, 0.4 * q] }, chest: { r: [8 * on - 5 * roll, 0, 0.5 * q] }, head: { r: [5 * on, 0, 1.2 * q] }, ...ups(u, [[0, 'guard'], [0.2, 'wide'], [0.7, 'wide'], [0.92, 'guard']], [0.01 * q, 0, 0.02 * q - 0.12 * roll]), ...los(u, [[0, 'guard'], [0.2, 'back'], [0.7, 'back'], [0.94, 'guard']], [0.012 * q, 0, 0.02 * q]), ...hang(u, { g: 1.5 }) }, on, { DL: [0.7, -0.5, -0.35], DR: [-0.7, -0.4, 0.6] });
    },
  },

  // fidget: it rings the upper blades together over its head, twice
  idle_clash: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.74, 1], [0.95, 0]]); const hit = win(u, 0.28, 0.4, 0.05) + win(u, 0.5, 0.62, 0.05);
      return { ...stance([0, 0, -0.4 - 0.4 * hit]), body: { r: [-1 * on, 0, 0] }, chest: { r: [-3 * on + 3 * hit, 0, 0] }, head: { r: [-4 * on, 0, 0] }, ...ups(u, [[0, 'guard'], [0.2, 'high'], [0.72, 'high'], [0.95, 'guard']], [0, 0, 0]), ...hands([0, -10 * on - 16 * hit, 0], [0, -6 * on + 12 * hit, 0]), ...los(u, [[0, 'guard'], [0.2, 'wide'], [0.72, 'wide'], [0.95, 'guard']]), ...hang(u, { g: 1.6 }) };
    },
  },

  // battle: the upper swords go up, the lower ones back
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0, 1.0 * w, -0.3 - 0.9 * w]), body: { r: [-3 * w, 0, 0] }, chest: { r: [-9 * w, 0, 0] }, head: { r: [7 * w, 0, 0] }, ...ups(u, [[0, 'guard'], [0.85, 'high']]), ...hands([-14 * w, 0, 0], [-14 * w, 0, 0]), ...los(u, [[0, 'guard'], [0.85, 'back']]), ...hang(u, { g: 0.3, c: 1, back: -8 * w }) }; },
  },

  // battle: all four at once: the upper pair falls, the lower pair closes; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const p = K(u, [[0, 1], [0.3, 0]]); const h = K(u, [[0.08, 0], [0.4, 1], [0.64, 1], [1, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14);
      return aim({ ...stance([0, 1.0 * p - 3.0 * h, -0.3 - 0.9 * p - 1.3 * h], [3 * h, 0, 0], { L: { p: [0, -3.2 * step, 1.2 * air], r: [-8 * air, 0, 0] } }), body: { r: [-3 * p + 7 * h, 0, 0] }, chest: { r: [-9 * p + 12 * h, 0, 0] }, head: { r: [7 * p - 9 * h, 0, 0] },
        ...ups(u, [[0, 'high'], [0.12, 'high'], [0.4, 'chop'], [0.64, 'chop'], [1, 'guard']]), ...hands([-14 * p, 0, 0], [-14 * p, 0, 0]), ...los(u, [[0, 'back'], [0.12, 'back'], [0.4, 'cut'], [0.64, 'cut'], [1, 'guard']]), ...hang(u, { g: 0.4, c: 1, back: -8 * p + 24 * h }) }, h, { UL: [0.12, -1, -0.28], UR: [-0.12, -1, -0.28], DL: [0.42, -1, -0.02], DR: [-0.42, -1, 0.02] });
    },
  },

  // battle: hit. Stone gives half a step, the swords jump
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return { ...stance([0.4 * q, 1.5 * k, -0.3 - 0.8 * k], [-2 * k, 0, 1.5 * q]), body: { r: [-6 * k, 1.5 * q, 0] }, chest: { r: [-7 * k, 0, 3 * q - 5 * k] }, head: { r: [-10 * k, 4 * q, 5 * k] }, ...ups(k, [[0, 'guard'], [1, 'wide']], [0, 0, 0.05 * q]), ...los(k, [[0, 'guard'], [1, 'wide']], [0, 0, 0.05 * q]), ...hang(u, { g: 1.6, back: -12 * k }) }; },
  },

  // battle: a smaller blow, caught on crossed blades
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 0.9 * k, -0.3 - 0.9 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [5 * k, 0, 0] }, ...ups(k, [[0, 'guard'], [1, 'cross']]), ...los(k, [[0, 'guard'], [1, 'guard2']]), ...hang(u, { g: 0.7, c: 1, back: -6 * k }) }; },
  },

  // battle: knocked out. The fire goes out of its knees; the points of the swords find the ground
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return roll(aim({ ...stance([0.6 * sway, 1.1 * j + 0.8 * d, -0.3 - 2.9 * d], [2 * d, 2 * sway - 3 * d, 0], { R: { p: [-0.4 * d, 1.6 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.5 * d, -0.6 * d, 0], r: [0, 0, 8 * d] } }), body: { r: [-5 * j + 13 * d, 0, 0] }, chest: { r: [-5 * j + 13 * d, -3 * d, 3 * sway] }, head: { r: [-10 * j + 19 * d, 7 * d, 4 * sway] },
        ...ups(u, [[0, 'guard'], [0.14, 'wide'], [0.74, 'hang']]),  ...los(u, [[0, 'guard'], [0.14, 'wide'], [0.74, 'prop']]), ...hang(u, { g: 1 - 0.7 * d }) }, d, { UL: [0.75, -0.75, -0.16], UR: [-0.75, -0.75, -0.16], DL: [1, -0.1, -0.02], DR: [-1, -0.1, 0.02] }), -35 * d);
    },
  },

  // battle / evolution: four swords thrown wide
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.36, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k; return { ...stance([0.08 * q, 0, -0.3 - 1.4 * g - 0.4 * k]), body: { r: [5 * g - 3 * k, 0, 0.4 * q] }, chest: { r: [7 * g - 8 * k, 0, 0.6 * q], s: [1 + 0.04 * k, 1 + 0.04 * k, 1] }, head: { r: [8 * g - 7 * k, 0, 0.8 * q] }, ...ups(u, [[0, 'guard'], [0.18, 'cross'], [0.38, 'wide'], [0.84, 'wide'], [1, 'guard']], [0, 0, 0.02 * q]), ...los(u, [[0, 'guard'], [0.18, 'guard2'], [0.38, 'wide'], [0.84, 'wide'], [1, 'guard']], [0, 0, 0.02 * q]), ...hang(u, { g: 2, c: 3 }) }; },
  },

  // sent out: it lands like a boulder, blades crossed over it, and opens
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.22) / 0.5); const o = win(u, 0.55, 0.98, 0.16); return { ...stance([0, -0.2 * c, -0.3 - 3.0 * c + 0.4 * o]), body: { r: [12 * c - 2 * o, 0, 0] }, chest: { r: [10 * c - 4 * o, 0, 0] }, head: { r: [8 * c - 4 * o, 0, 0] }, ...ups(u, [[0, 'cross'], [0.3, 'cross'], [0.62, 'wide'], [1, 'guard']]), ...los(u, [[0, 'guard2'], [0.3, 'guard2'], [0.62, 'wide'], [1, 'guard']], [0, 0, 0.35 * c]), ...hang(u, { g: 1.4, c: 1, back: 8 * c }) }; },
  },

  // recalled: the upper blades cross in salute
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = win(u, 0, 1.2, 0.4); return { ...stance([0, 0.2 * k, -0.3 - 0.4 * k]), body: { r: [4 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [9 * k, 0, 0] }, ...ups(u, [[0, 'guard'], [0.5, 'cross']]), ...los(u, [[0, 'guard'], [0.5, 'guard2']]), ...hang(u, { g: 0.8, c: 1 }) }; },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => clear(merge(c.pose(t, u))) }])) });

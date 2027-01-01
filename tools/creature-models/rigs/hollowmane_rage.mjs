// Hollowmane Rage's rig: the beast torn open by fury. The model is a sculpt (sculpt/hollowmane_rage.mjs) with its own smooth weights; the
// pivots come from it. Planted feet by IK, the arms by direction (`armPoser`): each scythe is part of its forearm, so a pose is the upper
// arm and the way the blade falls. The jaw hangs GAPE degrees open in the model and the rig closes it from there. The mane has a crest, two
// sides and three links down the back; the blades behind the shoulders rake and flare; the fire licks on four joints of its own.
// It keeps what the old rigs did: the blades drawn past each other, and the fury that boils over. `signature` is Hollow Crescent's film clip
// (render stage/films/crescent.ts): 3.6 s at its own speed; the scythe tears across at 1.61 s.
import { EDGE, GAPE, J } from '../sculpt/hollowmane_rage.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { add, aimArm, euler, matR, mm, mul, mv, sub, tr, turn, unit } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';
import { springs } from './lib/spring.mjs';

const SIDES = ['L', 'R'];
const FIRES = { footL: 'footL', footR: 'footR', bladeL: 'foreL', bladeR: 'foreR' };
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [13, s === 'L' ? -28 : 28, 0] })),
  { name: 'crest', parent: 'head', at: J.crest }, ...SIDES.map((s) => ({ name: `mane${s}`, parent: 'head', at: J.maneSide[s] })), ...J.mane.map((at, i) => ({ name: `mane${i + 1}`, parent: i ? `mane${i}` : 'chest', at })),
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `spine${s}`, parent: 'chest', at: J.spine[s] }]),
  ...Object.entries(FIRES).map(([k, parent]) => ({ name: `fire_${k}`, parent, at: J.flame[k] })),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
const { arm, arms } = armPoser(J, {
  drawn: [[0.85, 0.5, 0.15], [0.35, -0.25, 0.9]],       // the blade hauled up behind
  high: [[0.7, -0.2, 0.7], [0.1, -0.35, 0.95]],
  rake: [[0.15, -0.95, -0.25], [-0.75, -0.65, -0.1]],   // torn across in front
  cross: [[0.3, -0.92, -0.25], [-0.74, -0.64, -0.2]],     // both blades hung before the heart, the hands out of the face
  wide: [[0.95, -0.1, -0.1], [0.7, -0.45, 0.5]],
  roar: [[0.95, 0.12, -0.25], [0.55, -0.55, 0.62]],
  limp: [[0.35, -0.35, -1], [0.05, -0.75, -0.55]],
  low: [[0.6, -0.55, -0.6], [0.15, -0.9, -0.45]],
  whetA: [[0.28, -0.9, -0.4], [-0.86, -0.5, -0.12]], whetB: [[0.34, -0.93, -0.1], [-0.6, -0.78, -0.12]],
});
const AT = new Map(joints.map((j) => [j.name, j]));
/** How a joint is turned and where its pivot is in this pose: { R, p }. */
function world(pose, n) {
  const j = AT.get(n); const q = pose[n] ?? {}; const up = j.parent ? world(pose, j.parent) : { R: matR([0, 0, 0]), p: [0, 0, 0] }; const from = j.parent ? AT.get(j.parent).at : [0, 0, 0];
  return { R: mm(up.R, matR(q.r ?? [0, 0, 0])), p: add(up.p, mv(up.R, add(sub(j.at, from), q.p ?? [0, 0, 0]))) };
}
/** No scythe goes through the floor: the forearm it grows from swings up just enough, the way the blade already leans. */
function clear(pose) {
  const out = { ...pose };
  for (const s of SIDES) {
    const n = `fore${s}`; const m = s === 'L' ? 1 : -1; const { R, p } = world(pose, n); const v = mv(R, sub([EDGE.at(-1)[0] * m, ...EDGE.at(-1).slice(1)], J.elbow[s])); const L = Math.hypot(...v); const d = mul(v, 1 / L);
    const z = Math.max(-0.98, Math.min(0.98, -(p[2] - 0.3) / L)); if (d[2] >= z) continue;
    const goal = add(mul(unit([d[0], d[1], 0]), Math.sqrt(1 - z * z)), [0, 0, z]);
    out[n] = { ...pose[n], r: euler(mm(tr(world(pose, `arm${s}`).R), mm(turn(d, goal), R))) };
  }
  return out;
}
/** The jaw: 0 shut, 1 as wide as it hangs in the model, a little more in a roar. */
const jaw = (open) => ({ jaw: { r: [GAPE * (open - 1), 0, 0] } });
/** Mane, spines and fire: `g` strength, `back` streams it behind, `rise` bristles it, `rake` flares the spines, `burn` the fire. */
const wild = (u, { g = 1, back = 0, cycles = 2, rise = 0, rake = 0, burn = 1, fire = 4 } = {}) => ({
  crest: { r: [1.8 * g * osc(u, cycles) - rise + back * 0.3, 0, 1.2 * g * osc(u, cycles, 0.3)] }, maneL: { r: [back * 0.3, -1.8 * g * osc(u, cycles, 0.15) - rise * 0.5, 2 * g * osc(u, cycles, 0.4)] }, maneR: { r: [back * 0.3, 1.8 * g * osc(u, cycles, 0.65) + rise * 0.5, -2 * g * osc(u, cycles, 0.9)] },
  mane1: { r: [back * 0.4 - rise * 0.35 + 1.1 * g * osc(u, cycles, 0.02), 0, 0.9 * g * osc(u, cycles, 0.2)] }, mane2: { r: [back * 0.6 - rise * 0.2 + 1.8 * g * osc(u, cycles, -0.12), 0, 1.4 * g * osc(u, cycles, 0.05)] }, mane3: { r: [back * 0.7 + 2.6 * g * osc(u, cycles, -0.26), 0, 2.2 * g * osc(u, cycles, -0.08)] },
  spineL: { r: [0, -rake - 0.8 * g * osc(u, cycles, 0.1), rake * 0.5] }, spineR: { r: [0, rake + 0.8 * g * osc(u, cycles, 0.35), -rake * 0.5] },
  ...Object.fromEntries(Object.keys(FIRES).map((k, i) => { const f = osc(u, fire, i * 0.27); const q = osc(u, fire, 0.4 + i * 0.19); const b = k.startsWith('blade') ? Math.min(burn, 1.12) : burn; return [`fire_${k}`, { r: [5 * q, 6 * f, 0], s: [Math.max(1e-3, b * (1 + 0.06 * q)), Math.max(1e-3, b * (1 + 0.06 * q)), Math.max(1e-3, b * (1 + (k.startsWith('blade') ? 0.05 : 0.22) * f + 0.08 * osc(u, fire * 2, i * 0.13)))] }]; })),
});
const pant = (u, n = 4) => 0.58 + 0.14 * osc(u, n, 0.2);

const clips = {
  // it cannot stand still: heaving breath, a twitch in the skull, the blades creeping
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 4); const look = K(u, [[0, 0], [0.14, 0], [0.2, 13], [0.42, 13], [0.48, -11], [0.72, -11], [0.8, 0]]); const tw = win(u, 0.5, 0.58, 0.02) * Math.sin(TAU * 30 * u) + win(u, 0.86, 0.92, 0.02) * Math.sin(TAU * 32 * u);
      return {
        ...stance([0.7 * osc(u, 1), 0, -0.6 - 0.35 * osc(u, 4, 0.25)], [0, 0.6 * osc(u, 1), 0]), body: { r: [1.0 * br, -0.8 * osc(u, 1), 1.4 * osc(u, 1, 0.1)] }, chest: { r: [-2.2 * osc(u, 4, 0.08), 0, 1.8 * osc(u, 1, 0.1)], s: [1 + 0.016 * br, 1 + 0.026 * br, 1] },
        head: { r: [2 * osc(u, 4, 0.35), look * 0.3 + 4 * tw, look] }, ...jaw(pant(u)), ...eyes(blinks(u, [[0.3, 0.32], [0.62, 0.64]])),
        ...arm('L', 0, [[0, 'guard']], [0.05 * osc(u, 1, 0.2), 0, 0.05 * osc(u, 4, 0.2)]), ...arm('R', 0, [[0, 'guard']], [-0.05 * osc(u, 1, 0.5), 0, 0.05 * osc(u, 4, 0.35)]), ...wild(u, { g: 1.1, rake: 1.5 * osc(u, 2) }),
      };
    },
  },

  // a stalking lope, the blades swinging low
  walk: {
    seconds: 0.74,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.55; const A = 5.6; const x = (s === 'L' ? -1 : 1) * 2.2; const y0 = (J.ankle.L[1] + J.ankle.R[1]) / 2 - J.ankle[s][1];
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.9 * smooth((q - 0.76) / 0.24)], r: [-11 * smooth(1 - q / 0.16) + 20 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x * (1 - 0.3 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.9 * (1 - q) + 2.9 * Math.sin(Math.PI * q)], r: [K(q, [[0, 20], [0.35, 34], [0.8, -9], [1, -11]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([0.7 * osc(u, 1, 0.02), -0.5, -1.2 + 0.5 * osc(u, 2, -0.05)], [4, 1.6 * s, 3.5 * s], { L: foot('L'), R: foot('R') }), body: { r: [3, -1.4 * s, -4 * s] }, chest: { r: [2, 0, -7 * s] }, head: { r: [-7 + 1.8 * osc(u, 2, 0.1), 0, 8 * s] }, ...jaw(0.62 + 0.1 * osc(u, 2)), ...eyes(0.05),
        ...arm('L', 0, [[0, 'guard']], [0.06, -0.3 * s, 0.05 * osc(u, 2, 0.2)]), ...arm('R', 0, [[0, 'guard']], [-0.06, 0.3 * s, 0.05 * osc(u, 2, 0.3)]), ...wild(u, { g: 1.5, back: 6, rake: 2 * s, fire: 3 }),
      };
    },
  },

  // fidget: a sound; the skull snaps round, stops dead, and tilts
  idle_look: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.07, 1], [0.8, 1], [0.94, 0]]); const tilt = K(u, [[0.3, 0], [0.38, 1], [0.62, 1], [0.7, -0.6], [0.82, 0]]);
      return { ...stance([0.8 * on, -0.7 * on, -0.6 - 0.8 * on]), body: { r: [2 * on, 0, 5 * on] }, chest: { r: [3 * on, 0, 8 * on] }, head: { r: [-3 * on, 17 * tilt, 20 * on] }, ...jaw(K(u, [[0, 0.6], [0.08, 0.12], [0.62, 0.12], [0.72, 0.8], [1, 0.6]])), ...eyes(0.35 * on), ...arm('L', on, [[0, 'guard'], [1, 'low']]), ...arm('R', 0, [[0, 'guard']], [0, 0, 0.08 * on]), ...wild(u, { rise: 7 * on, rake: 5 * on }) };
    },
  },

  // fidget: it draws its scythes past each other, close enough to whet them
  idle_whet: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.82, 1], [0.96, 0]]); const sl = 0.5 + 0.5 * osc(u, 5) * win(u, 0.16, 0.84, 0.08);
      const mixd = (s, a, b) => { const A = arm(s, on, [[0, 'guard'], [1, a]]); const B = arm(s, on, [[0, 'guard'], [1, b]]); const k = s === 'L' ? sl : 1 - sl; return Object.fromEntries(Object.keys(A).map((n) => [n, { r: A[n].r.map((v, i) => v + (B[n].r[i] - v) * k) }])); };
      return { ...stance([0.3 * osc(u, 5) * on * 0.5, 0, -0.6 - 0.9 * on]), body: { r: [2 * on, 0, 0] }, chest: { r: [4 * on, 0, 3 * osc(u, 5) * on] }, head: { r: [9 * on, 5 * osc(u, 5, 0.1) * on, -4 * osc(u, 5, 0.1) * on] }, ...jaw(0.6 - 0.35 * on + 0.08 * osc(u, 5)), ...eyes(0.4 * on), ...mixd('L', 'whetA', 'whetB'), ...mixd('R', 'whetA', 'whetB'), ...wild(u, { g: 1.1, rise: 3 * on, burn: 1 + 0.35 * on, fire: 5 }) };
    },
  },

  // fidget: the fury boils over: it trembles, folds round the burning heart, then flings itself open and roars
  idle_fury: {
    seconds: 3,
    pose: (t, u) => {
      const g = K(u, [[0, 0], [0.16, 1], [0.36, 1], [0.44, 0]]); const k = K(u, [[0.36, 0], [0.46, 1], [0.76, 1], [0.94, 0]]); const tr = Math.sin(TAU * 26 * u) * (0.6 * g + k);
      return {
        ...stance([0.12 * tr, 0, -0.6 - 1.9 * g - 0.4 * k]), body: { r: [7 * g - 7 * k, 0, 0.7 * tr] }, chest: { r: [12 * g - 13 * k, 0, 0.9 * tr], s: [1 + 0.05 * k, 1 + 0.05 * k, 1] }, head: { r: [12 * g - 13 * k, 0, 1.6 * tr] }, ...jaw(0.6 - 0.45 * g + 0.75 * k + 0.05 * tr), ...eyes(0.7 * g),
        ...arms(u, [[0, 'guard'], [0.16, 'cross'], [0.36, 'cross'], [0.47, 'roar'], [0.76, 'roar'], [0.95, 'guard']], [0, 0, 0.025 * tr]), ...wild(u, { g: 1.5, cycles: 3, rise: 14 * k - 3 * g, rake: 13 * k - 4 * g, burn: 1 - 0.25 * g + 0.55 * k, fire: 6 }),
      };
    },
  },

  // battle: it coils, one scythe hauled back, the other across its throat
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([-0.9 * w, 1.8 * w, -0.6 - 1.8 * w], [-2 * w, 0, -4 * w]), body: { r: [-1 * w, 0, -12 * w] }, chest: { r: [4 * w, 0, -22 * w] }, head: { r: [-1 * w, 0, 30 * w] }, ...jaw(0.6 - 0.35 * w), ...eyes(0.35 * w), ...arm('R', u, [[0, 'guard'], [0.9, 'drawn']]), ...arm('L', u, [[0, 'guard'], [0.9, 'cross']]), ...wild(u, { g: 0.4, back: -5 * w, cycles: 1, rise: 7 * w, rake: 7 * w, burn: 1 + 0.2 * w }) }; } },

  // battle: it hurls itself in and tears the scythe across; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.08, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.68, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.7, 0.98, 0.14); const tw = 34 * hit - 34 * pre;
      return {
        ...stance([-0.9 * pre, 1.8 * pre - 4.4 * hit, -0.6 - 1.8 * pre - 1.6 * hit], [-2 * pre + 8 * hit, 0, 0], { R: { p: [0, -5.2 * step, 1.6 * air], r: [-12 * air, 0, 0] } }), body: { r: [-1 * pre + 7 * hit, 0, 0.35 * tw] }, chest: { r: [4 * pre + 8 * hit, 0, 0.65 * tw] }, head: { r: [-1 * pre - 18 * hit, 0, -0.85 * tw] }, ...jaw(0.25 + 1.0 * hit), ...eyes(0.1),
        ...arm('R', u, [[0, 'drawn'], [0.06, 'drawn'], [0.2, 'high'], [0.38, 'rake'], [0.64, 'rake'], [1, 'guard']]), ...arm('L', u, [[0, 'cross'], [0.38, 'wide'], [0.64, 'wide'], [1, 'guard']]), ...wild(u, { g: 0.6, back: 15 * hit, cycles: 1, rake: 8 * pre + 4 * hit, burn: 1.2 + 0.4 * hit, fire: 3 }),
      };
    },
  },

  // battle: hit. It screams
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stance([0.6 * sh, 2.1 * k, -0.6 - 1.3 * k], [-4 * k, 0, 2 * sh]), body: { r: [-9 * k, 2 * sh, 0] }, chest: { r: [-9 * k, 0, 6 * sh] }, head: { r: [-14 * k, 9 * sh, 7 * sh + 10 * k] }, ...jaw(0.6 + 0.6 * k), ...eyes(u > 0.06 ? 0.9 : 0), ...arms(k, [[0, 'guard'], [1, 'wide']], [0, 0, 0.12 * sh]), ...wild(u, { g: 1.6, back: -10 * k, rise: 6 * k, rake: 9 * k, burn: 1 - 0.35 * k }) }; } },

  // battle: a smaller blow, caught in the crossed scythes
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 1.4 * k, -0.6 - 1.4 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [5 * k, 0, 0] }, head: { r: [5 * k, 0, 0] }, ...jaw(0.6 - 0.45 * k), ...eyes(0.5 * k), ...arms(k, [[0, 'guard'], [1, 'cross']]), ...wild(u, { g: 0.6, back: -6 * k, cycles: 1, rake: -4 * k }) }; } },

  // battle: knocked out. The fire goes first, then the knees, then the skull drops into its own mane
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.9 * sway, 1.4 * jolt + 0.9 * d, -0.6 - 4.4 * d], [2 * d, 2 * sway - 3 * d, 0], { R: { p: [-0.8 * d, 1.4 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.8 * d, -0.4 * d, 0], r: [0, 0, 8 * d] } }), body: { r: [-6 * jolt + 9 * d, 0, 0] }, chest: { r: [-8 * jolt + 11 * d, -3 * d, 5 * sway] }, head: { r: [-14 * jolt + 9 * d, 13 * d, 7 * sway] }, ...jaw(0.6 + 0.6 * jolt + 0.2 * d), ...eyes(Math.max(d * 1.6, jolt)),
        ...arms(u, [[0, 'guard'], [0.16, 'wide'], [0.74, 'limp']]), ...wild(u, { g: 1 - d, back: -7 * jolt, rake: 6 * jolt - 8 * d, burn: Math.max(0.001, 1 - 1.1 * smooth((u - 0.15) / 0.45)) }),
      };
    },
  },

  // battle / evolution: blades wide, spines wide, everything burning
  celebrate: { seconds: 0.6, pose: (t, u) => { const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 7 * u) * k; return { ...stance([0.12 * q, 0, -0.6 - 1.8 * g + 0.1 * k]), body: { r: [6 * g - 7 * k, 0, 0.8 * q] }, chest: { r: [9 * g - 13 * k, 0, 1.0 * q], s: [1 + 0.05 * k, 1 + 0.05 * k, 1] }, head: { r: [9 * g - 14 * k, 0, 1.6 * q] }, ...jaw(0.6 - 0.4 * g + 0.75 * k + 0.05 * q), ...eyes(0.5 * g), ...arms(u, [[0, 'guard'], [0.17, 'cross'], [0.36, 'high'], [0.84, 'high'], [1, 'guard']]), ...wild(u, { g: 1.6, cycles: 3, rise: 15 * k, rake: 14 * k, burn: 1 + 0.7 * k, fire: 4 }) }; } },

  // sent out: it lands on all its blades and unfolds
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.5, 0.98, 0.18); return { ...stance([0, -0.5 * c, -0.6 - 4.2 * c + 0.4 * over]), body: { r: [12 * c - 2 * over, 0, 0] }, chest: { r: [12 * c - 5 * over, 0, 0] }, head: { r: [2 * c - 6 * over, 0, 0] }, ...jaw(0.2 + 0.4 * smooth(u / 0.5) + 0.6 * over), ...eyes(u < 0.24 ? 1 : 0), ...arms(u, [[0, 'low'], [0.3, 'low'], [0.62, 'wide'], [1, 'guard']]), ...wild(u, { g: 0.8, cycles: 1, rise: 9 * over - 5 * c, rake: 9 * over - 9 * c, burn: smooth(u / 0.5) * (1 + 0.5 * over) }) }; } },

  // recalled: the jaw shuts, the blades fold, the fire sinks
  exit: { seconds: 0.35, pose: (t, u) => { const k = smooth(u / 0.6); return { ...stance([0, 0.4 * k, -0.6 - 0.8 * k]), body: { r: [4 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, head: { r: [8 * k, 0, 0] }, ...jaw(0.6 * (1 - k) + 0.04), ...eyes(0.8 * k), ...arms(k, [[0, 'guard'], [1, 'cross']]), ...wild(u, { g: 0.6, cycles: 1, rake: -6 * k, burn: 1 - 0.8 * k }) }; } },
};

// ---- signature: Hollow Crescent ---------------------------------------------------------------------------------------------------------------

/** Rises to 1 over [a, b] and falls over [c, d] (seconds). */
const swell = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
const TT = 3.6;
/** An arm by the ways its two bones point in the world, whatever the chest does: right-handed, `x` counts outwards on either side. */
const armTo = (pose, s, up, fore) => {
  const m = s === 'L' ? 1 : -1; const Rt = tr(world(pose, 'chest').R); const d = [up, fore].map((v) => mv(Rt, unit([v[0] * m, v[1], v[2]])));
  const q = aimArm({ sh: J.shoulder[s], el: J.elbow[s], wr: J.wrist[s] }, d[0], d[1]); return { [`arm${s}`]: { r: q.arm }, [`fore${s}`]: { r: q.fore } };
};
/** What follows by itself: the mane streams, whips and settles (lib/spring.mjs). */
const LOOSE = { crest: { tip: [0, 1.5, 37.5], k: 420, c: 15, most: 38 }, ...Object.fromEntries(SIDES.map((s) => [`mane${s}`, { tip: add(J.maneSide[s], [s === 'L' ? 3.5 : -3.5, 2.5, -4]), k: 380, c: 14, most: 30 }])), mane1: { tip: J.mane[1], k: 420, c: 16, most: 26 }, mane2: { tip: J.mane[2], k: 260, c: 12, most: 34 }, mane3: { tip: add(J.mane[2], [0, 1.5, -7]), k: 170, c: 9, most: 46 } };
const RUN = [0.96, 1.42]; const BEAT = 0.23;

const signature = {
  // the breath that paints lifts it, the run streams it back, the held breath hangs still, the cut takes it all along
  seconds: TT, at: Array.from({ length: 17 }, (_, i) => 1.57 + i / 120),
  wind: (t, n) => { const w = n.length * 1.3; const run = 520 * swell(t, 0.96, 1.08, 1.4, 1.45); const cut = 1500 * swell(t, 1.6, 1.64, 1.72, 1.95); const up = 170 * swell(t, 0.4, 0.52, 0.58, 0.66) + 330 * swell(t, 0.66, 0.8, 0.88, 0.96); const f = 0.75 + 0.3 * Math.sin(t * 43 + w); return [cut * 0.8 + run * 0.12 * Math.sin(t * 37 + w), run * 3 * f + cut * 0.35, up * f - run * 1.3 * f + cut * 0.2]; },
  drag: (t) => 1 + 7 * swell(t, 1.43, 1.46, 1.585, 1.6), stiff: (t) => 1 - 0.4 * swell(t, 1.0, 1.1, 1.38, 1.44),
  pose: (t) => {
    const run = swell(t, 0.9, 1.0, 1.4, 1.46); const ph = TAU * (t - RUN[0]) / BEAT; const low = swell(t, 1.4, 1.47, 1.595, 1.625); const cut = swell(t, 1.595, 1.64, 2.45, 3.1); const over = cut * Math.exp(-Math.max(0, t - 1.68) * 4.5) * Math.sin(Math.max(0, t - 1.68) * 15);
    const bow = swell(t, 0.02, 0.14, 0.16, 0.34); const in1 = swell(t, 0.36, 0.5, 0.54, 0.66); const out1 = swell(t, 0.54, 0.65, 0.66, 0.78); const in2 = swell(t, 0.66, 0.82, 0.86, 0.95); const heave = swell(t, 1.9, 2.1, 2.5, 3.1) * Math.sin((t - 1.9) * 9.5);
    const shiver = (k, q) => (in2 + 0.35 * bow) * k * Math.sin(t * TAU * 17 + q);
    // four beats to a bound: the hands reach as the legs push away, the back closes and opens
    const reach = Math.cos(ph); const lift = Math.sin(ph);
    const foot = (s) => { const q = ph + (s === 'L' ? 0.35 : -0.35) + Math.PI; const m = s === 'L' ? 1 : -1; const wide = swell(t, 0.36, 0.5, 2.6, 3.1);
      return { p: [m * (1.2 * wide * (1 - run) - 3.6 * run) + (s === 'R' ? -1.5 : 1.0) * low + (s === 'R' ? 3.0 : -0.5) * cut, run * (2.2 - 6.4 * Math.cos(q)) + (s === 'R' ? 5.6 : -4.8) * low + (s === 'R' ? -8.4 : 2.6) * cut, run * (0.4 + 2.6 * Math.max(0, Math.sin(q))) + 2.4 * win(t, 1.595, 1.65, 0.026) * (s === 'R' ? 1 : 0) + 1.3 * win(t, 2.6, 3.05, 0.16)], r: [run * (20 * Math.sin(q - 0.6)) - 8 * win(t, 1.595, 1.65, 0.026), 0, m * 5 * wide] }; };
    const pose = {
      ...stance([-1.4 * low + 1.6 * cut, 0.6 * bow + 1.0 * in2 - 1.0 * run + 1.8 * low - 6.2 * cut, -0.6 - 1.8 * bow + 0.5 * in1 - 1.2 * out1 + 0.7 * in2 - run * (3.0 - 1.5 * lift) - 5.0 * low - 3.4 * cut - 0.5 * over - 0.35 * heave], [3 * bow - 2 * in2 + run * (6 * lift), 0, -10 * low + 8 * cut], { L: foot('L'), R: foot('R') }),
      body: { r: [4 * bow - 4 * in1 + 5 * out1 - 7 * in2 + run * (42 - 7 * reach) + 22 * low + 13 * cut + shiver(0.4, 1), 0, -16 * low + 15 * cut] },
      chest: { r: [9 * bow - 9 * in1 + 9 * out1 - 14 * in2 + run * (17 - 9 * reach) + 16 * low + 10 * cut + 1.4 * over - 1.5 * heave + shiver(0.8, 2), 0, -26 * low + 34 * cut + 3 * over], s: [1 + 0.05 * in1 + 0.07 * in2 + 0.012 * heave, 1 + 0.06 * in1 + 0.09 * in2 + 0.02 * heave, 1] },
    };
    // where the arms go, in the world: x out, y back, z up
    const D = (keys) => K(t, keys); const G = (s, i) => { const v = i ? sub(J.wrist[s], J.elbow[s]) : sub(J.elbow[s], J.shoulder[s]); const q = unit(v); return [q[0] * (s === 'L' ? 1 : -1), q[1], q[2]]; };
    const gait = (s, i) => { const q = ph + (s === 'L' ? 0.3 : -0.3); const f = Math.cos(q); const l = Math.max(0, Math.sin(q)); return i ? [0.05, -0.55 * f - 0.1 + 0.35 * l, -0.8 + 0.5 * l] : [0.34, -0.78 * f, -0.72 + 0.3 * l]; };
    const armOf = (s) => [0, 1].map((i) => {
      const own = s === 'R'
        ? D([[0, G(s, i)], [0.36, G(s, i)], [0.5, i ? [0.45, -0.5, -0.7] : [0.85, 0.05, -0.45]], [0.65, i ? [0.0, -0.75, -0.6] : [0.45, -0.5, -0.7]], [0.82, i ? [0.6, -0.45, 0.62] : [0.95, 0.12, -0.2]], [0.97, gait(s, i)], [1.4, gait(s, i)],
          [1.47, i ? [0.45, 0.62, 0.62] : [0.62, 0.78, 0.12]], [1.598, i ? [0.47, 0.66, 0.6] : [0.62, 0.8, 0.14]], [1.615, i ? [0.6, -0.62, 0.3] : [0.7, -0.45, 0.05]], [1.64, i ? [-0.8, -0.55, -0.35] : [0.05, -0.92, -0.45]], [1.72, i ? [-0.95, -0.1, 0.02] : [-0.2, -0.85, -0.45]], [2.45, i ? [-0.94, -0.12, -0.04] : [-0.16, -0.86, -0.48]], [2.75, i ? [-0.1, -0.7, -0.6] : [0.3, -0.75, -0.6]], [3.15, G(s, i)]])
        : D([[0, G(s, i)], [0.36, G(s, i)], [0.5, i ? [0.4, -0.55, -0.7] : [0.85, 0.05, -0.45]], [0.65, i ? [0.05, -0.75, -0.6] : [0.45, -0.5, -0.7]], [0.82, i ? [0.66, -0.4, 0.55] : [0.95, 0.12, -0.2]], [0.97, gait(s, i)], [1.4, gait(s, i)],
          [1.47, i ? [0.12, -0.55, -0.8] : [0.35, -0.72, -0.6]], [1.598, i ? [0.12, -0.55, -0.8] : [0.35, -0.72, -0.6]], [1.64, i ? [0.7, 0.5, 0.35] : [0.85, 0.5, -0.1]], [2.45, i ? [0.6, 0.35, 0.3] : [0.85, 0.45, -0.2]], [2.8, i ? [0.4, -0.5, -0.6] : [0.7, -0.1, -0.7]], [3.15, G(s, i)]]);
      return own;
    });
    const arms2 = Object.assign({}, ...SIDES.map((s) => { const [a, b] = armOf(s); return armTo(pose, s, a, b); }));
    const rake = 6 * in1 + 15 * in2 - 7 * run + 10 * low + 9 * cut; const burn = 1 + 0.15 * in1 + 0.5 * in2 + 0.35 * low + 0.6 * swell(t, 1.6, 1.63, 1.9, 2.5);
    return {
      ...pose, ...arms2,
      head: { r: [13 * bow - 9 * in1 + 4 * out1 - 16 * in2 - run * (68 - 12 * reach) - 30 * low - 20 * cut - 1.2 * over + shiver(1.6, 3), 5 * low, 34 * low - 40 * cut] }, ...jaw(0.5 - 0.34 * bow + 0.55 * swell(t, 0.18, 0.28, 0.36, 0.44) - 0.2 * in1 + 0.35 * out1 + 0.8 * in2 + 0.2 * run - 0.4 * low + 0.75 * swell(t, 1.6, 1.63, 2.3, 2.7) + 0.08 * heave), ...eyes(0.75 * bow - 0.2 * run + 0.35 * low),
      ...wild(t / TT, { g: 0, rake, burn, fire: 14 }), crest: { r: [-10 * in2 - 4 * in1, 0, 0] }, maneL: { r: [0, -6 * in2, 0] }, maneR: { r: [0, 6 * in2, 0] }, mane1: { r: [-3 * in2, 0, 0] }, mane2: {}, mane3: {},
    };
  },
};
const v3 = (s) => { const a = s ?? 1; return Array.isArray(a) ? a : [a, a, a]; };
/** `k` of the turn that the rotation matrix M is. */
function turnBy(M, k) {
  const a = Math.acos(Math.max(-1, Math.min(1, (M[0][0] + M[1][1] + M[2][2] - 1) / 2))); if (a < 1e-5) return M;
  const n = 1 / (2 * Math.sin(a)); const [x, y, z] = [(M[2][1] - M[1][2]) * n, (M[0][2] - M[2][0]) * n, (M[1][0] - M[0][1]) * n]; const C = Math.cos(a * k); const S = Math.sin(a * k); const T = 1 - C;
  return [[C + x * x * T, x * y * T - z * S, x * z * T + y * S], [y * x * T + z * S, C + y * y * T, y * z * T - x * S], [z * x * T - y * S, z * y * T + x * S, C + z * z * T]];
}
/** A film clip whose last `over` seconds go home: joint by joint into `rest()`, the idle's first moment. Astaroth's and Necrion's use it too. */
export function homeward(clip, rest, over = 0.5) {
  let home = null; const I0 = [0, 0, 0];
  return { ...clip, pose: (t, u) => {
    home ??= rest(); const k = smooth((t - clip.seconds + over) / over); const p = clip.pose(t, u); if (k <= 0) return p;
    const mix = (x, y) => x.map((v, i) => v + (y[i] - v) * k);
    return Object.fromEntries(Object.keys({ ...home, ...p }).map((j) => {
      const a = p[j] ?? {}; const b = home[j] ?? {}; const A = matR(a.r ?? I0);
      return [j, { r: euler(mm(A, turnBy(mm(tr(A), matR(b.r ?? I0)), k))), ...(a.p || b.p ? { p: mix(a.p ?? I0, b.p ?? I0) } : {}), ...(a.s !== undefined || b.s !== undefined ? { s: mix(v3(a.s), v3(b.s)) } : {}) }];
    }));
  } };
}

const follow = springs(joints, LOOSE);
const loosed = homeward(follow({ ...signature, pose: (t, u) => clear(merge(signature.pose(t, u))) }), () => clear(merge(clips.idle.pose(0, 0))));

export default rigDef({ joints, clips: { ...Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => clear(merge(c.pose(t, u))) }])), signature: { seconds: TT, at: signature.at, pose: loosed.pose } } });

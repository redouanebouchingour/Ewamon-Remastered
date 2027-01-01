// Astaroth's rig: the demon swordsman. The model is a sculpt (sculpt/astaroth.mjs) with its own smooth weights; the pivots come from
// it. The feet are planted by IK (pose.mjs), the arms and the weapons are posed by direction: a pose is [upper arm, forearm, where the
// weapon points], and `strike` turns the hand so that it does. Beyond that: a jaw, eyes that narrow, the mane (crest, two links down
// the back), two-part bat wings, a seven-link tail and the dark fire that crawls on the greatsword. `signature` is Demon Lord's Descent's
// film clip (render stage/films/descent.ts): 3.6 s at its own speed; it lets go of the vault at 1.61 s and lands on both blades at 2.1 s.
import { J, KATANA, SWORD, TAIL_JOINTS } from '../sculpt/astaroth.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { aimArm, cross, dot, euler, lerp, matR, mm, mv, sub, tr, turn, unit } from './lib/limbs.mjs';
import { homeward } from './hollowmane_rage.mjs';
import { eyeSlits as eyes, planted } from './lib/pose.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [24, s === 'L' ? -28 : 28, 0] })),
  { name: 'crest', parent: 'head', at: J.crest }, { name: 'mane1', parent: 'chest', at: J.mane[0] }, { name: 'mane2', parent: 'mane1', at: J.mane[1] },
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
    { name: `wing${s}`, parent: 'chest', at: J.wing[s] }, { name: `wing2${s}`, parent: `wing${s}`, at: J.wing2[s] },
  ]),
  { name: 'sword', parent: 'handR', at: J.grip.R }, { name: 'fire', parent: 'sword', at: J.grip.R.map((v, i) => v + SWORD[i] * 11) }, { name: 'katana', parent: 'handL', at: J.grip.L },
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));

// ---- the arms and what they hold (chest frame) ----------------------------------------------------------------------------------------

const REST = Object.fromEntries(SIDES.map((s) => [s, [unit(sub(J.elbow[s], J.shoulder[s])), unit(sub(J.wrist[s], J.elbow[s])), s === 'L' ? KATANA : SWORD]]));
const POSES = {
  R: {
    guard: REST.R,
    drawn: [[-0.75, 0.5, -0.1], [-0.35, -0.2, 0.9], [-0.35, 0.72, 0.6]],      // hauled up behind the shoulder
    high: [[-0.6, -0.25, 0.75], [0.25, -0.3, 0.95], [0.15, 0.6, 0.8]],        // over the head
    chop: [[-0.1, -0.95, -0.35], [0.25, -0.95, -0.3], [0.1, -0.95, -0.12]],    // come down in front
    sweep: [[-0.2, -0.95, -0.2], [0.75, -0.65, -0.1], [0.92, -0.38, -0.06]],  // swung across
    ward: [[-0.5, -0.85, 0.1], [0.7, -0.55, 0.45], [0.5, -0.25, 0.85]],       // the slab held up before it
    flung: [[-0.85, 0.1, -0.35], [-0.7, -0.4, 0.3], [-0.85, -0.1, 0.5]],
    limp: [[-0.3, -0.35, -1], [0.1, -0.6, -0.8], [-0.7, -0.75, 0.12]],
    sky: [[-0.62, -0.2, 0.8], [-0.12, -0.15, 1], [-0.22, 0.05, 1]],
    shoulder: [[-0.45, -0.55, -0.65], [0.05, -0.5, 0.9], [-0.1, 0.82, 0.5]],  // laid on the shoulder
  },
  L: {
    guard: REST.L,
    drawn: [[0.8, 0.45, -0.3], [0.6, 0.1, 0.5], [0.7, 0.55, 0.45]],
    cross: [[0.4, -0.85, -0.3], [-0.6, -0.75, 0.25], [-0.85, -0.35, 0.4]],    // the blade across the throat
    slash: [[0.75, -0.6, -0.2], [0.55, -0.8, -0.1], [0.72, -0.68, 0.1]],
    ward: [[0.5, -0.85, 0.15], [-0.45, -0.7, 0.55], [-0.75, -0.3, 0.6]],
    flung: [[0.85, 0.1, -0.35], [0.7, -0.4, 0.3], [0.8, -0.2, 0.55]],
    limp: [[0.3, -0.35, -1], [-0.1, -0.6, -0.8], [0.35, -0.95, 0.12]],
    sky: [[0.8, -0.25, 0.45], [0.45, -0.3, 0.85], [0.75, -0.1, 0.65]],
    point: [[0.35, -0.92, 0.0], [0.05, -1, 0.05], [0.0, -1, 0.06]],           // levelled at the foe
  },
};
/**
 * striker(J, rest, poses): one arm through its poses, `poses[side][name]` = [upper arm, forearm, weapon] directions; the hand turns so the
 * weapon points where the pose says. A fourth direction in `rest[side]` is which way is up on what the hand holds (a shield): it then
 * stays up, or goes where a pose's own fourth says. Bankaiser's scythe and Gemknight Tenjin's shield use the same.
 */
export const striker = (P, rest, poses) => function strike(s, u, keys, sway = [0, 0, 0]) {
  let a = poses[s][keys[0][1]]; let b = a; let t = 0;
  for (let i = 1; i < keys.length; i++) if (u > keys[i - 1][0]) { a = poses[s][keys[i - 1][1]]; b = poses[s][keys[i][1]]; t = smooth((u - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); }
  if (!a || !b) throw new Error(`no pose in ${JSON.stringify(keys)}`);
  const d = [0, 1, 2].map((i) => { let v = lerp(a[i], b[i], t); if (Math.hypot(...v) < 0.2) v = [v[0] + 0.3, v[1] - 0.5, v[2] + 0.4]; return unit(v.map((x, k) => x + sway[k] * (i < 2 ? 1 : 1.4))); });
  const q = aimArm({ sh: P.shoulder[s], el: P.elbow[s], wr: P.wrist[s] }, d[0], d[1]);
  const M = mm(matR(q.arm), matR(q.fore));
  let H = turn(rest[s][2], mv(tr(M), d[2]));
  if (rest[s][3]) H = mm(tr(M), mm(frame(d[2], lerp(a[3] ?? [0, 0, 1], b[3] ?? [0, 0, 1], t)), tr(frame(rest[s][2], rest[s][3]))));
  return { [`arm${s}`]: { r: q.arm }, [`fore${s}`]: { r: q.fore }, [`hand${s}`]: { r: euler(H) } };
};
/** The rotation whose y runs along `d` and whose z leans to `up`. */
function frame(d, up) { const y = unit(d); const k = dot(up, y); const z = unit(up.map((v, i) => v - y[i] * k)); const x = cross(y, z); return [0, 1, 2].map((i) => [x[i], y[i], z[i]]); }
const strike = striker(J, REST, POSES);
const both = (u, r, l, sway) => ({ ...strike('R', u, r, sway), ...strike('L', u, l, sway) });

/** The wings: `open` spreads and lifts them (−1 folds them in), `beat` swings them. */
const wings = (open = 0, beat = 0, tip = beat) => Object.fromEntries(SIDES.flatMap((s) => { const m = s === 'L' ? 1 : -1; return [[`wing${s}`, { r: [0, m * (-13 * open - beat), m * (-10 * open)] }], [`wing2${s}`, { r: [0, m * (-24 * open - tip * 0.8), m * (-8 * open)] }]]; }));
/** Mane, tail and the sword's fire: `g` strength, `back` streams them behind, `lash` curls the tail. */
const trail = (u, { g = 1, back = 0, cycles = 2, tail = 4, tailCycles = 1, bristle = 0, lash = 0, fire = 3 } = {}) => ({
  crest: { r: [1.6 * g * osc(u, cycles) - bristle + back * 0.3, 0, 1.2 * g * osc(u, cycles, 0.3)] },
  mane1: { r: [-bristle * 0.7 + back * 0.3 + 1.2 * g * osc(u, cycles, -0.1), 0, 0] }, mane2: { r: [-bristle * 0.6 - back * 0.4 + 1.8 * g * osc(u, cycles, -0.25), 0, 1.5 * g * osc(u, cycles, 0.1)] },
  ...merge(wave(tails, u, { cycles: tailCycles, lag: 0.09, amp: [1.2, 0, tail], grow: 0.14 }), Object.fromEntries(tails.map((n, i) => [n, { r: [-lash * (i > 2 ? 1 : 0.2), 0, back * 0.2] }]))),
  fire: { s: [1 + 0.05 * osc(u, fire), 1 + 0.12 * osc(u, fire, 0.2), 1 + 0.12 * osc(u, fire, 0.45)], r: [4 * osc(u, fire, 0.6), 0, 3 * osc(u, fire, 0.1)] },
});

const clips = {
  // breathing like a bellows, the weight rolling from foot to foot, the swords never still
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.18, 0], [0.28, 11], [0.48, 11], [0.6, -9], [0.82, -9], [0.94, 0]]);
      return {
        ...stance([0.6 * osc(u, 1), 0, -0.4 - 0.32 * osc(u, 2, 0.25)], [0, 0.5 * osc(u, 1), 0]),
        body: { r: [0.8 * br, -0.8 * osc(u, 1), 1.2 * osc(u, 1, 0.1)] }, chest: { r: [-1.8 * osc(u, 2, 0.08), 0, 1.5 * osc(u, 1, 0.1)], s: [1 + 0.014 * br, 1 + 0.022 * br, 1] },
        head: { r: [1.8 * osc(u, 2, 0.35), look * 0.2, look] }, jaw: { r: [2.5 + 2 * osc(u, 2, 0.45), 0, 0] }, ...eyes(Math.max(0.05, blinks(u, [[0.38, 0.41], [0.88, 0.91]]))),
        ...strike('R', u, [[0, 'guard']], [0, 0, 0.035 * osc(u, 2, 0.15)]), ...strike('L', u, [[0, 'guard']], [0.03 * osc(u, 1, 0.3), 0, 0.05 * osc(u, 2, 0.35)]),
        ...wings(0.06 * osc(u, 1, 0.2), 1.8 * osc(u, 2, 0.1)), ...trail(u),
      };
    },
  },

  // a heavy prowl: the shoulders roll over each planted foot, the greatsword trails
  walk: {
    seconds: 0.86,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.58; const A = 5.0; const x = (s === 'L' ? -1 : 1) * 2.2; const y0 = (J.ankle.L[1] + J.ankle.R[1]) / 2 - J.ankle[s][1];
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.8 * smooth((q - 0.78) / 0.22)], r: [-10 * smooth(1 - q / 0.16) + 18 * smooth((q - 0.74) / 0.26), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x * (1 - 0.3 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.8 * (1 - q) + 2.6 * Math.sin(Math.PI * q)], r: [K(q, [[0, 18], [0.4, 30], [0.85, -8], [1, -10]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([0.8 * osc(u, 1, 0.02), -0.4, -0.9 + 0.4 * osc(u, 2, -0.05)], [3, 1.6 * s, 3 * s], { L: foot('L'), R: foot('R') }),
        body: { r: [3, -1.4 * s, -4 * s] }, chest: { r: [2, 0, -6 * s] }, head: { r: [-3 + 1.4 * osc(u, 2, 0.1), 0, 7 * s] }, jaw: { r: [4, 0, 0] }, ...eyes(0.15),
        ...strike('R', u, [[0, 'guard']], [0, 0.18 * s, 0.05 * osc(u, 2, 0.2)]), ...strike('L', u, [[0, 'guard']], [0, -0.18 * s, 0.05 * osc(u, 2, 0.3)]),
        ...wings(-0.15, 3 * osc(u, 2, 0.1)), ...trail(u, { g: 1.4, back: 7, tail: 5, cycles: 2 }),
      };
    },
  },

  // fidget: it scents something; the head snakes round, the mane rises, a growl
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); const gr = win(u, 0.4, 0.72, 0.06);
      return {
        ...stance([0.9 * on, -0.8 * on, -0.4 - 0.7 * on + 0.15 * osc(u, 2)]), body: { r: [2 * on, 0, 6 * on] }, chest: { r: [3 * on, 0, 8 * on] },
        head: { r: [-5 * on, 6 * on + 0.8 * Math.sin(TAU * 12 * u) * gr, 20 * on] }, jaw: { r: [2 + 9 * gr, 0, 0] }, ...eyes(0.1 + 0.4 * on),
        ...strike('R', u, [[0, 'guard']]), ...strike('L', u, [[0, 'guard'], [0.3, 'cross'], [0.7, 'cross'], [0.94, 'guard']]),
        ...wings(0.25 * on, 1.5 * osc(u, 2)), ...trail(u, { bristle: 7 * on, tail: 6 }),
      };
    },
  },

  // fidget: the wings unfurl wide and give two slow beats, the greatsword laid over the shoulder
  idle_wingstretch: {
    seconds: 3.2,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.22, 1], [0.76, 1], [0.95, 0]]); const beat = Math.sin(TAU * 2 * smooth((u - 0.24) / 0.5)) * on;
      return {
        ...stance([0, 0.3 * on, -0.4 + 0.9 * on]), body: { r: [-5 * on, 0, 0] }, chest: { r: [-8 * on + 2 * beat, 0, 0], s: [1 + 0.03 * on, 1 + 0.03 * on, 1] }, head: { r: [-10 * on, 0, 6 * osc(u, 1) * on] }, jaw: { r: [3 + 9 * win(u, 0.3, 0.55, 0.08), 0, 0] }, ...eyes(0.55 * on),
        ...both(u, [[0, 'guard'], [0.26, 'shoulder'], [0.74, 'shoulder'], [0.96, 'guard']], [[0, 'guard'], [0.28, 'slash'], [0.72, 'slash'], [0.95, 'guard']]),
        ...wings(1.15 * on, 13 * beat, 9 * beat), ...trail(u, { g: 1.3, bristle: 4 * on, tail: 6 }),
      };
    },
  },

  // fidget: a threat: the katana is levelled at you, then drawn slowly past its own throat; the tail cracks
  idle_menace: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.8, 1], [0.96, 0]]); const cut = K(u, [[0.42, 0], [0.7, 1]]); const crack = win(u, 0.66, 0.82, 0.05);
      return {
        ...stance([-0.7 * on, 0.5 * on, -0.4 - 0.8 * on]), body: { r: [1 * on, 0, -8 * on] }, chest: { r: [2 * on, 0, -9 * on + 10 * cut * on] }, head: { r: [4 * on - 7 * cut * on, -9 * on, 14 * on] }, jaw: { r: [3 + 8 * cut * on, 0, 0] }, ...eyes(0.45 * on),
        ...strike('R', u, [[0, 'guard']], [0, 0.1 * on, -0.05 * on]), ...strike('L', u, [[0, 'guard'], [0.2, 'point'], [0.42, 'point'], [0.6, 'cross'], [0.76, 'cross'], [0.96, 'guard']]),
        ...wings(0.2 * on, 2 * osc(u, 2)), ...trail(u, { tail: 7, lash: 13 * crack, bristle: 5 * on }),
      };
    },
  },

  // battle: it sinks and hauls the greatsword up behind its shoulder
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return {
        ...stance([-1.0 * w, 1.8 * w, -0.4 - 1.3 * w], [-3 * w, 0, -4 * w]), body: { r: [-4 * w, 0, -12 * w] }, chest: { r: [-3 * w, 0, -20 * w] }, head: { r: [3 * w, 0, 28 * w] }, jaw: { r: [3 + 4 * w, 0, 0] }, ...eyes(0.4 * w),
        ...both(u, [[0, 'guard'], [0.9, 'drawn']], [[0, 'guard'], [0.9, 'point']]), ...wings(0.5 * w), ...trail(u, { g: 0.4, back: -6 * w, bristle: 5 * w, cycles: 1 }),
      };
    },
  },

  // battle: the slab comes down with everything behind it; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.08, 0], [0.4, 1], [0.64, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.68, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.7, 0.98, 0.14); const tw = 24 * hit - 32 * pre;
      return {
        ...stance([-1.0 * pre, 1.8 * pre - 3.6 * hit, -0.4 - 1.3 * pre - 1.8 * hit], [-3 * pre + 7 * hit, 0, 0], { R: { p: [0, -4.6 * step, 1.4 * air], r: [-10 * air, 0, 0] } }),
        body: { r: [-4 * pre + 9 * hit, 0, 0.35 * tw] }, chest: { r: [-3 * pre + 11 * hit, 0, 0.65 * tw] }, head: { r: [3 * pre - 17 * hit, 0, -0.85 * tw] }, jaw: { r: [7 + 22 * hit, 0, 0] }, ...eyes(0.25),
        ...both(u, [[0, 'drawn'], [0.1, 'drawn'], [0.24, 'high'], [0.4, 'chop'], [0.66, 'chop'], [1, 'guard']], [[0, 'point'], [0.4, 'drawn'], [0.66, 'drawn'], [1, 'guard']]),
        ...wings(0.5 * pre - 0.4 * hit, 14 * hit), ...trail(u, { g: 0.6, back: 16 * hit, cycles: 1, tail: 5 }), sword: { s: 1 + 0.06 * hit },
      };
    },
  },

  // battle: hit. The head snaps round, the blades fly wide, it is driven back over its heels
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.5 * sh, 2.0 * k, -0.4 - 1.4 * k], [-4 * k, 0, 2 * sh]), body: { r: [-8 * k, 2 * sh, 0] }, chest: { r: [-9 * k, 0, 5 * sh + 6 * k] }, head: { r: [-14 * k, 6 * sh, 6 * sh - 10 * k] }, jaw: { r: [20 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0),
        ...both(k, [[0, 'guard'], [1, 'flung']], [[0, 'guard'], [1, 'flung']]), ...wings(0.5 * k, 8 * sh), ...trail(u, { back: -12 * k, cycles: 2, tail: 6 }),
      };
    },
  },

  // battle: a smaller blow, taken on the flat of the greatsword
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return {
        ...stance([0, 1.4 * k, -0.4 - 1.3 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [6 * k, 0, 0] }, jaw: { r: [2, 0, 0] }, ...eyes(0.65 * k),
        ...both(k, [[0, 'guard'], [1, 'ward']], [[0, 'guard'], [1, 'ward']]), ...wings(-0.45 * k), ...trail(u, { g: 0.6, back: -7 * k, cycles: 1 }),
      };
    },
  },

  // battle: knocked out. The knees go, the points drop to the ground, the wings close over it
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.8 * sway, 1.4 * jolt + 1.0 * d, -0.4 - 5.0 * d], [3 * d, 2 * sway - 3 * d, 0], { R: { p: [-0.8 * d, 1.6 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.8 * d, -0.6 * d, 0], r: [0, 0, 8 * d] } }),
        body: { r: [-6 * jolt + 11 * d, 0, 0] }, chest: { r: [-7 * jolt + 13 * d, -3 * d, 4 * sway] }, head: { r: [-13 * jolt + 14 * d, 10 * d, 6 * sway] }, jaw: { r: [16 * jolt + 9 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)),
        ...both(u, [[0, 'guard'], [0.16, 'flung'], [0.74, 'limp']], [[0, 'guard'], [0.16, 'flung'], [0.74, 'limp']]), ...wings(0.5 * jolt - 0.75 * d, 4 * sway), ...trail(u, { g: 1 - d, back: -8 * jolt, tail: 4 * (1 - d) }), 
      };
    },
  },

  // battle / evolution: the roar. Both blades to the sky, the wings thrown open
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.36, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k;
      return {
        ...stance([0.12 * q, 0, -0.4 - 1.6 * g - 0.3 * k]), body: { r: [5 * g - 7 * k, 0, 0.6 * q] }, chest: { r: [8 * g - 13 * k, 0, 0.8 * q], s: [1 + 0.04 * k, 1 + 0.04 * k, 1] }, head: { r: [9 * g - 13 * k, 0, 1.2 * q] }, jaw: { r: [30 * k + 2 * q, 0, 0] }, ...eyes(0.5 * g),
        ...both(u, [[0, 'guard'], [0.38, 'sky'], [0.84, 'sky'], [1, 'guard']], [[0, 'guard'], [0.36, 'sky'], [0.84, 'sky'], [1, 'guard']]),
        ...wings(1.1 * k - 0.4 * g, 5 * osc(u, 3) * k), ...trail(u, { g: 1.5, cycles: 3, bristle: 10 * k, tail: 7 }),
      };
    },
  },

  // sent out: it drops out of the dark on folded wings, and they open as it rises
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.5, 0.98, 0.18);
      return {
        ...stance([0, -0.4 * c, -0.4 - 4.6 * c + 0.4 * over]), body: { r: [12 * c - 2 * over, 0, 0] }, chest: { r: [12 * c - 4 * over, 0, 0] }, head: { r: [6 * c - 5 * over, 0, 0] }, jaw: { r: [2 + 12 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0.1),
        ...both(u, [[0, 'limp'], [0.3, 'limp'], [0.85, 'guard']], [[0, 'cross'], [0.3, 'cross'], [0.85, 'guard']]), ...wings(-0.7 * c + 0.7 * over), ...trail(u, { g: 0.8, cycles: 1, bristle: 6 * over, back: 5 * c, tail: 5 }),
      };
    },
  },

  // recalled: the greatsword goes over the shoulder and it turns its head away
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = smooth(u / 0.6);
      return {
        ...stance([0, 0.4 * k, -0.4 + 0.3 * k]), body: { r: [-2 * k, 0, 8 * k] }, chest: { r: [-3 * k, 0, 8 * k] }, head: { r: [-4 * k, 0, 16 * k] }, jaw: { r: [1, 0, 0] }, ...eyes(0.4 * k),
        ...both(u, [[0, 'guard'], [0.7, 'shoulder']], [[0, 'guard'], [0.7, 'slash']]), ...wings(-0.5 * k), ...trail(u, { g: 0.6, cycles: 1 }),
      };
    },
  },
};

// ---- signature: Demon Lord's Descent ----------------------------------------------------------------------------------------------------

/** Rises to 1 over [a, b] and falls over [c, d] (seconds). */
const swell = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
const TT = 3.6;
/** How high it hangs under the vault (scad units: 40 are its own height), and how small it is up there: it looks as far away as the vault is. */
export const ALOFT = { up: 78, size: 0.8 };
const heldAt = (s, name) => (Array.isArray(name) ? name : POSES[s][name]);
/** An arm through keys [t, pose name or [upper arm, forearm, weapon]]; `air` > 0: the directions are the world's, whatever the chest does. */
function wield(pose, s, t, keys, air) {
  let a = heldAt(s, keys[0][1]); let b = a; let k = 0;
  for (let i = 1; i < keys.length; i++) if (t > keys[i - 1][0]) { a = heldAt(s, keys[i - 1][1]); b = heldAt(s, keys[i][1]); k = smooth((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); }
  const Rt = tr(mm(mm(matR(pose.root.r), matR(pose.body.r)), matR(pose.chest.r)));
  const d = [0, 1, 2].map((i) => { let v = lerp(a[i], b[i], k); if (Math.hypot(...v) < 0.25) v = [v[0] + 0.3, v[1] - 0.5, v[2] + 0.4]; v = unit(v); return air > 0 ? unit(lerp(v, mv(Rt, v), air)) : v; });
  const q = aimArm({ sh: J.shoulder[s], el: J.elbow[s], wr: J.wrist[s] }, d[0], d[1]); const M = mm(matR(q.arm), matR(q.fore));
  return { [`arm${s}`]: { r: q.arm }, [`fore${s}`]: { r: q.fore }, [`hand${s}`]: { r: euler(turn(REST[s][2], mv(tr(M), d[2]))) } };
}
const SEAT = {
  R: [[-0.5, -0.45, -0.72], [-0.32, -0.92, 0.22], [-0.42, -0.62, -0.66]],   // the hand on the pommel, the slab leaning on the floor before the throne
  L: [[0.62, -0.1, -0.75], [0.25, -0.95, 0.12], [0.72, -0.42, -0.52]],
};
const DIVE = { R: [[-0.62, 0.55, 0.55], [0.1, 0.35, 0.92], [0.3, 0.75, 0.58]], L: [[0.62, 0.55, 0.55], [-0.1, 0.35, 0.92], [-0.3, 0.75, 0.58]] };   // both blades hauled back over the head
const HANG = { R: [[-0.86, -0.1, 0.1], [-0.55, -0.45, -0.2], [-0.6, -0.42, -0.66]], L: [[0.86, -0.1, 0.1], [0.55, -0.45, -0.2], [0.6, -0.42, -0.66]] };
const CUT = { R: [[0.15, -0.88, -0.45], [0.45, -0.85, -0.25], [0.72, -0.66, -0.12]], L: [[-0.1, -0.9, -0.4], [-0.5, -0.82, -0.2], [-0.78, -0.6, -0.1]] };
const PAST = { R: [[0.05, -0.75, -0.7], [0.55, -0.72, -0.4], [0.86, -0.3, -0.32]], L: [[0.0, -0.78, -0.65], [-0.55, -0.7, -0.35], [-0.88, -0.22, -0.3]] };
const LEVEL = [[-0.5, -0.72, -0.28], [-0.3, -0.94, 0.12], [-0.42, -0.9, 0.02]];   // the slab clears the floor on its way back

const signature = {
  seconds: TT, at: Array.from({ length: 13 }, (_, i) => 2.03 + i / 120),
  pose: (t) => {
    const sit = 1 - smooth((t - 0.4) / 0.24); const bowed = 1 - smooth((t - 0.14) / 0.2); const proud = swell(t, 0.42, 0.62, 0.68, 0.82); const fold = swell(t, 0.68, 0.84, 1.2, 1.3);
    const sky = t > 1.0 && t < 2.1; const hang = sky ? 1 - smooth((t - 1.6) / 0.1) : 0; const q = Math.max(0, Math.min(1, (t - 1.61) / 0.49)); const drop = sky ? 1 - q * (0.45 + 0.55 * q) : 0; const dive = swell(t, 1.6, 1.74, 2.0, 2.1);
    const land = t < 2.1 ? 0 : 1 - smooth((t - 2.72) / 0.5); const hitS = Math.max(0, t - 2.1); const jolt = land * Math.exp(-hitS * 5.5) * Math.sin(hitS * 19); const breath = swell(t, 2.3, 2.5, 2.8, 3.1) * Math.sin((t - 2.3) * 8);
    const open = swell(t, 1.2, 1.58, 1.6, 1.66);
    const legs = (s) => { const m = s === 'L' ? 1 : -1; const air = sky ? 1 : 0;
      return { p: [m * (0.8 * sit + 1.6 * land - 2.4 * air), -5.2 * sit + (s === 'R' ? -6.4 : 2.2) * land + (s === 'R' ? 3.4 : 1.6) * air + 1.5 * dive, 0.9 * win(t, 0.42, 0.66, 0.1) + 1.4 * win(t, 2.8, 3.2, 0.16) * (s === 'R' ? 1 : 0) - 1.2 * air * (s === 'R' ? 0.4 : 1)], r: [34 * air, 0, m * 6 * land] }; };
    // aloft the root carries it; its legs hang from the same place, so they are asked for under it
    const lift = [0, 0, ALOFT.up * drop]; const size = 1 - (1 - ALOFT.size) * drop;
    const near = stance([0, 4.6 * sit + 0.6 * proud - 3.6 * land, -0.4 - 5.0 * sit + 0.8 * proud - 1.6 * fold - 5.2 * land - 0.9 * jolt - 0.3 * breath], [-3 * sit + 6 * land, 0, 0], { L: legs('L'), R: legs('R') });
    const pose = {
      ...near, root: { p: [near.root.p[0], near.root.p[1], near.root.p[2] + lift[2]], r: [near.root.r[0] + 62 * dive - 8 * hang, 0, 0], s: size },
      body: { r: [-5 * sit - 5 * proud + 9 * fold + 10 * land - 5 * hang + 6 * dive, 0, 0] },
      chest: { r: [9 * sit * bowed - 2 * sit - 9 * proud + 15 * fold + 13 * land + 2.2 * jolt - 1.6 * breath - 11 * hang + 4 * dive, 0, 0], s: [1 + 0.05 * proud + 0.015 * breath, 1 + 0.06 * proud + 0.03 * breath, 1] },
    };
    const air = sky ? 1 : land > 0 && t < 2.8 ? 1 - smooth((t - 2.6) / 0.2) : t < 0.66 ? 1 - smooth((t - 0.42) / 0.2) : 0;
    const wing = -0.55 * sit + 1.25 * proud - 1.0 * fold + 2.1 * open - 1.1 * dive + 1.15 * land * smooth(hitS / 0.09); const beat = 5 * jolt + 3 * breath - 5 * open;
    return {
      ...pose,
      ...wield(pose, 'R', t, [[0, SEAT.R], [0.42, SEAT.R], [0.62, 'flung'], [0.72, 'flung'], [0.86, 'ward'], [1.0, HANG.R], [1.6, HANG.R], [1.74, DIVE.R], [2.055, DIVE.R], [2.1, CUT.R], [2.2, PAST.R], [2.62, PAST.R], [2.88, LEVEL], [3.18, 'guard']], air),
      ...wield(pose, 'L', t, [[0, SEAT.L], [0.42, SEAT.L], [0.62, 'flung'], [0.72, 'flung'], [0.86, 'ward'], [1.0, HANG.L], [1.6, HANG.L], [1.74, DIVE.L], [2.065, DIVE.L], [2.115, CUT.L], [2.22, PAST.L], [2.62, PAST.L], [3.15, 'guard']], air),
      head: { r: [24 * sit * bowed - 4 * sit * (1 - bowed) - 14 * proud + 16 * fold + 16 * hang - 40 * dive - 24 * land - 1.4 * jolt + 1.5 * breath, 3 * sit * bowed, 5 * sit * (1 - bowed)] },
      jaw: { r: [2 + 14 * proud + 5 * hang + 24 * swell(t, 2.02, 2.1, 2.35, 2.7) + 4 * dive, 0, 0] }, ...eyes(0.95 * bowed * sit + 0.8 * fold - 0.2 * open),
      ...wings(wing, beat, beat * 0.8), ...trail(t / TT, { g: 1.2, cycles: 4, tailCycles: 3, tail: 6, bristle: 7 * proud + 9 * land, back: 34 * dive - 16 * jolt + 6 * hang, lash: 8 * land - 10 * dive, fire: 16 }), sword: { s: 1 + 0.08 * swell(t, 2.0, 2.1, 2.3, 2.8) },
    };
  },
};
const film = homeward({ ...signature, pose: (t, u) => merge(signature.pose(t, u)) }, () => merge(clips.idle.pose(0, 0)), 0.45);

export default rigDef({ joints, clips: { ...Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])), signature: { seconds: TT, at: signature.at, pose: film.pose } } });

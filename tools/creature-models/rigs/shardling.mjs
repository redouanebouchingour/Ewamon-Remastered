// Shardling's rig: the little crystal golem who would be a knight. The model is a sculpt (sculpt/shardling.mjs), every block on one joint;
// the pivots come from it. Feet planted by IK, arms by direction (`striker`): the sword arm's third direction is where the blade points.
// It swaggers: heavy waddling steps, a chin that comes up, a sword a size too big. Eyes and brows sit on joints of their own; the
// happy lines and the open mouth are shrunk away until they are wanted. It keeps the old rig's fidgets, the sword flip and the gleam.
import { EYES, J, SWORD } from '../sculpt/shardling.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { planted, striker } from './lib/kit.mjs';
import { sub, unit } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const rot = (s) => [0, 0, -EYES[s].yaw];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: rot(s) }, { name: `brow${s}`, parent: 'head', at: J.eye[s], rot: rot(s) }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: rot(s), scale: HIDE }]),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
  { name: 'sword', parent: 'handR', at: J.grip.R },
  ...J.motes.map((at, i) => ({ name: `motes${i + 1}`, parent: 'root', at })),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
const REST = Object.fromEntries(SIDES.map((s) => { const f = unit(sub(J.wrist[s], J.elbow[s])); return [s, [unit(sub(J.elbow[s], J.shoulder[s])), f, s === 'R' ? SWORD : f]]; }));
const two = (a, b) => [a, b, b];
const strike = striker(J, REST, {
  R: {
    guard: REST.R,
    back: [[-0.95, 0.4, 0.1], [-0.55, 0.0, 0.85], [-0.35, 0.65, 0.65]],       // over the shoulder
    high: [[-0.9, -0.2, 0.55], [-0.2, -0.45, 0.9], [-0.1, 0.1, 1]],
    cut: [[-0.6, -0.95, -0.1], [0.1, -1, -0.2], [0.05, -0.95, -0.2]],
    sky: [[-0.85, -0.1, 0.6], [-0.35, -0.1, 0.95], [-0.2, -0.02, 1]],
    show: [[-0.8, -0.5, -0.3], [-0.45, -0.75, 0.55], [-0.35, -0.2, 0.92]],
    flung: [[-1, 0.1, -0.05], [-0.85, -0.3, 0.4], [-0.75, 0.2, 0.6]],
    limp: [[-0.8, -0.1, -0.85], [-0.5, -0.7, -0.6], [-0.75, -0.65, -0.12]],
    block: [[-0.75, -0.7, -0.3], [0.0, -0.95, 0.2], [0.8, -0.3, 0.12]],
    salute: [[-0.65, -0.65, -0.35], [0.05, -0.85, 0.55], [0.0, -0.1, 1]],
  },
  L: {
    guard: REST.L,
    fist: two([0.75, 0.3, -0.6], [0.4, -0.95, 0.05]),
    pump: two([0.95, -0.1, 0.35], [0.45, -0.15, 0.95]),
    wide: two([1, 0.05, -0.15], [0.85, -0.4, 0.25]),
    hip: two([0.95, 0.15, -0.5], [-0.15, -0.55, -0.75]),
    low: two([0.75, -0.1, -0.85], [0.35, -0.6, -0.85]),
    block: two([0.7, -0.8, 0.0], [-0.2, -0.65, 0.8]),
    trail: two([0.8, 0.45, -0.5], [0.6, 0.0, -0.9]),
  },
});
const both = (u, r, l, sway) => ({ ...strike('R', u, r, sway), ...strike('L', u, l, sway) });

/** The face: 'open' or 'happy' eyes, `shut` 0..1 flattens the glow, `o` opens the mouth, `brow` > 0 lifts them, < 0 presses them down. */
const face = (kind = 'open', shut = 0, o = 0, brow = 0) => {
  const h = kind === 'happy'; const e = h ? HIDE : [1, 1, 1 - 0.9 * Math.min(1, shut)]; const lift = 0.9 * brow - 1.5 * shut * (h ? 0 : 1);
  return {
    eyeL: { s: e, p: [0, 0, h ? 0 : -0.5 * shut] }, eyeR: { s: e, p: [0, 0, h ? 0 : -0.5 * shut] }, happyL: { s: h ? 1 : HIDE }, happyR: { s: h ? 1 : HIDE },
    browL: { p: [0, 0, h ? 1.3 : lift], r: [0, h ? 22 : 4 * brow, 0], s: h ? 0.72 : 1 }, browR: { p: [0, 0, h ? 1.3 : lift], r: [0, h ? -22 : -4 * brow, 0], s: h ? 0.72 : 1 },
    smile: { s: o > 0.12 ? HIDE : 1 }, mouth: { s: o > 0.12 ? [0.65 + 0.35 * o, 1, 0.3 + 0.75 * o] : HIDE },
  };
};
/** The slivers in the air: two swarms that swing to and fro, `z` lifts them, `out` throws them wide. */
const motes = (u, { cycles = 1, z = 0, out = 0, s = 1 } = {}) => ({
  motes1: { p: [0.7 * osc(u, cycles, 0.1) - out, 0, 0.9 * osc(u, cycles * 2, 0.15) + z], r: [0, 7 * osc(u, cycles, 0.3), 0], s: Math.max(HIDE, s * (1 + 0.06 * osc(u, cycles * 2))) },
  motes2: { p: [0.7 * osc(u, cycles, 0.6) + out, 0, 0.9 * osc(u, cycles * 2, 0.6) + z], r: [0, 7 * osc(u, cycles, 0.8), 0], s: Math.max(HIDE, s * (1 + 0.06 * osc(u, cycles * 2, 0.5))) },
});

const clips = {
  // it stands its ground, chest out, rocking from foot to foot; the gauntlet flexes and the point of the sword draws little circles
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.26, 13], [0.46, 13], [0.58, -11], [0.8, -11], [0.92, 0]]);
      return {
        ...stance([0.55 * osc(u, 1), 0, -0.25 - 0.18 * osc(u, 2, 0.25)], [0, 1.2 * osc(u, 1), 0]), body: { r: [0.6 * br, -0.8 * osc(u, 1), 0] }, chest: { r: [-1.4 * osc(u, 2, 0.1), 0, look * 0.12], s: [1 + 0.012 * br, 1 + 0.018 * br, 1] },
        head: { r: [1.4 * osc(u, 2, 0.4), look * 0.25, look] }, ...face('open', blinks(u, [[0.3, 0.34], [0.84, 0.88]])),
        ...strike('R', 0, [[0, 'guard']], [0.05 * osc(u, 1, 0.2), 0, 0.05 * osc(u, 2, 0.1)]), ...strike('L', 0, [[0, 'guard']], [0.04 * osc(u, 1, 0.5), 0.05 * osc(u, 1, 0.3), 0]), ...motes(u),
      };
    },
  },

  // a stomping waddle on short legs, the whole barrel of it swinging
  walk: {
    seconds: 0.7,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.56; const A = 2.9; const x = (s === 'L' ? -1 : 1) * 1.6; const y0 = -(s === 'L' ? -0.4 : 0.4);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.5 * smooth((q - 0.78) / 0.22)], r: [-8 * smooth(1 - q / 0.16) + 14 * smooth((q - 0.74) / 0.26), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x, y0 + A * (1 - 2 * smooth(q)), 0.5 * (1 - q) + 1.9 * Math.sin(Math.PI * q)], r: [K(q, [[0, 14], [0.35, 20], [0.8, -7], [1, -8]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22); const c = osc(u, 1, 0.0);
      return {
        ...stance([0.8 * c, -0.2, -0.4 + 0.35 * osc(u, 2, -0.05)], [2, 4 * c, 4 * s], { L: foot('L'), R: foot('R') }), body: { r: [2, -2 * c, -4 * s] }, chest: { r: [1, 0, -5 * s] }, head: { r: [-3 + 1.4 * osc(u, 2, 0.1), -1.5 * c, 5 * s] }, ...face('open'),
        ...strike('R', 0, [[0, 'guard']], [0, 0.22 * s, 0.07 * osc(u, 2, 0.1)]), ...strike('L', 0, [[0, 'guard']], [0, -0.5 * s - 0.05, 0]), ...motes(u, { cycles: 1 }),
      };
    },
  },

  // fidget: was that a challenger? It leans out, one brow up, and squints
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); const sq = win(u, 0.42, 0.72, 0.06);
      return {
        ...stance([0.8 * on, -0.4 * on, -0.25 - 0.3 * on + 0.1 * osc(u, 2)], [0, 2 * on, 0]), body: { r: [2 * on, 0, 5 * on] }, chest: { r: [3 * on, 0, 8 * on] }, head: { r: [3 * on, 11 * on, 20 * on] },
        ...merge(face('open', 0.45 * sq + blinks(u, [[0.84, 0.88]])), { browL: { p: [0, 0, 0.9 * on], r: [0, -5 * on, 0] } }), ...both(on, [[0, 'guard'], [1, 'show']], [[0, 'guard'], [1, 'hip']]), ...motes(u),
      };
    },
  },

  // fidget: it flips the sword forward over its fist, catches it, and grins
  idle_twirl: {
    seconds: 2.2,
    pose: (t, u) => {
      const up = win(u, 0.06, 0.88, 0.12); const flip = K(u, [[0.2, 0], [0.56, 1]]); const got = win(u, 0.56, 0.9, 0.05);
      return {
        ...stance([-0.3 * up, 0, -0.25 - 0.5 * win(u, 0.1, 0.28, 0.08) + 0.15 * got]), body: { r: [0, 0, -4 * up] }, chest: { r: [-2 * got, 0, -5 * up] }, head: { r: [-3 * got, 5 * up, -9 * up] }, ...face(got > 0.5 ? 'happy' : 'open', 0, got > 0.5 ? 0.75 : 0, 0.4 * up),
        ...strike('R', up, [[0, 'guard'], [1, 'show']]), ...strike('L', up, [[0, 'guard'], [1, 'hip']]), sword: { r: [360 * flip, 0, 0] }, ...motes(u),
      };
    },
  },

  // fidget: chin up, chest out, it holds the prism to the light and the slivers rise round it
  idle_gleam: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.95, 0]]);
      return {
        ...stance([0, 0, -0.25 + 0.1 * on]), body: { r: [-3 * on, 0, 0] }, chest: { r: [-5 * on, 0, 0], s: [1 + 0.03 * on, 1 + 0.03 * on, 1] }, head: { r: [-7 * on, 0, -7 * on + 4 * osc(u, 1) * on] }, ...face('open', 0.85 * win(u, 0.42, 0.62, 0.07), 0, 0.5 * on),
        ...strike('R', on, [[0, 'guard'], [1, 'sky']], [0.08 * osc(u, 2) * on, 0, 0]), ...strike('L', on, [[0, 'guard'], [1, 'hip']]), ...motes(u, { z: 2 * on, s: 1 + 0.4 * on }),
      };
    },
  },

  // battle: the sword goes back over its shoulder, almost pulling it along
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return {
        ...stance([-0.5 * w, 1.2 * w, -0.25 - 0.9 * w], [-3 * w, 0, -5 * w]), body: { r: [-1 * w, 0, -9 * w] }, chest: { r: [-1 * w, 0, -15 * w] }, head: { r: [3 * w, 0, 25 * w] }, ...face('open', 0.25 * w, 0, -0.3 * w),
        ...both(u, [[0, 'guard'], [0.9, 'back']], [[0, 'guard'], [0.9, 'fist']]), ...motes(u, { z: 0.6 * w, out: -1.4 * w }),
      };
    },
  },

  // battle: one great overhead chop with a hop in it; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.08, 0], [0.4, 1], [0.64, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.68, 1], [1, 0]]); const air = win(u, 0.02, 0.36, 0.14) + win(u, 0.7, 0.98, 0.14); const tw = 24 * hit - 24 * pre;
      return {
        ...stance([-0.5 * pre, 1.2 * pre - 2.4 * hit, -0.25 - 0.9 * pre - 1.0 * hit], [-3 * pre + 6 * hit, 0, 0], { R: { p: [0, -3.0 * step, 1.2 * air], r: [-8 * air, 0, 0] } }), body: { r: [-1 * pre + 6 * hit, 0, 0.35 * tw] }, chest: { r: [-1 * pre + 7 * hit, 0, 0.65 * tw] }, head: { r: [3 * pre - 11 * hit, 0, -0.85 * tw] }, ...face('open', 0.2, hit, -0.3),
        ...both(u, [[0, 'back'], [0.06, 'back'], [0.2, 'high'], [0.4, 'cut'], [0.64, 'cut'], [1, 'guard']], [[0, 'fist'], [0.4, 'trail'], [0.64, 'trail'], [1, 'guard']]), sword: { s: 1 + 0.12 * hit }, ...motes(u, { out: 2 * hit, z: 0.6 * pre }),
      };
    },
  },

  // battle: hit. It rings like a glass: head back, eyes squeezed, the slivers thrown wide
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.5 * sh, 1.4 * k, -0.25 - 0.8 * k], [-5 * k, 0, 2 * sh]), body: { r: [-6 * k, 3 * sh, 0] }, chest: { r: [-6 * k, 0, 4 * sh] }, head: { r: [-8 * k, 7 * sh, 6 * sh + 5 * k] }, ...face('open', u > 0.06 ? 0.95 : 0, 0.8 * k),
        ...both(k, [[0, 'guard'], [1, 'flung']], [[0, 'guard'], [1, 'wide']]), ...motes(u, { out: 3 * k, z: 1.2 * k }),
      };
    },
  },

  // battle: a smaller blow, caught on the flat of the sword and the gauntlet
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.0 * k, -0.25 - 0.9 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [5 * k, 0, 4 * k] }, ...face('open', 0.75 * k), ...both(k, [[0, 'guard'], [1, 'block']], [[0, 'guard'], [1, 'block']]), ...motes(u, { out: 1 * k }) };
    },
  },

  // battle: knocked out. It teeters, sits down hard and the light in its eyes goes out
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.2) / 0.46); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const thud = win(u, 0.62, 0.8, 0.06);
      return {
        ...stance([0.9 * sway, 1.0 * jolt + 2.4 * d, -0.25 - 4.3 * d - 0.3 * thud], [-6 * jolt - 4 * d, 3 * sway, 0], { L: { p: [1.6 * d, -2.6 * d, 0.9 * d], r: [-32 * d, 0, 10 * d] }, R: { p: [-1.6 * d, -2.8 * d, 0.9 * d], r: [-32 * d, 0, -10 * d] } }),
        body: { r: [-4 * jolt + 7 * d, 0, 0] }, chest: { r: [-4 * jolt + 9 * d + 2 * thud, 0, 4 * sway] }, head: { r: [-8 * jolt - 7 * d + 4 * thud, 10 * d, 6 * sway + 6 * d] }, ...face('open', Math.max(jolt * 0.8, 1.05 * smooth((u - 0.4) / 0.3)), 0.7 * jolt),
        ...both(u, [[0, 'guard'], [0.14, 'flung'], [0.66, 'limp']], [[0, 'guard'], [0.14, 'wide'], [0.66, 'low']]), ...motes(u, { z: -5 * d, s: 1 - smooth((u - 0.4) / 0.45) }),
      };
    },
  },

  // battle / evolution: a hop with sword and gauntlet in the air
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]);
      const f = (s) => ({ p: [s === 'L' ? 0.5 * h : -0.5 * h, -0.5 * h, 2.8 * h], r: [18 * h, 0, 0] });
      return {
        ...stance([0, 0, -0.25 - 0.9 * g + 3.2 * h], [0, 3 * osc(u, 1), 0], { L: f('L'), R: f('R') }), body: { r: [4 * g - 3 * k, 0, 0] }, chest: { r: [4 * g - 5 * k, 0, 0] }, head: { r: [4 * g - 5 * k, 5 * osc(u, 2) * k, 0] }, ...face(k > 0.3 ? 'happy' : 'open', 0, k),
        ...both(u, [[0, 'guard'], [0.34, 'sky'], [0.84, 'sky'], [1, 'guard']], [[0, 'guard'], [0.12, 'low'], [0.34, 'pump'], [0.84, 'pump'], [1, 'guard']]), ...motes(u, { z: 3 * k, out: 1.5 * k, s: 1 + 0.4 * k }),
      };
    },
  },

  // sent out: it lands in a squat with a thump and springs up, sword first
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.4); const over = win(u, 0.5, 0.98, 0.16);
      return {
        ...stance([0, -0.2 * c, -0.25 - 2.3 * c + 0.3 * over]), body: { r: [7 * c - 2 * over, 0, 0] }, chest: { r: [7 * c - 4 * over, 0, 0] }, head: { r: [-7 * c - 5 * over, 0, 0] }, ...face('open', u < 0.22 ? 0.9 : 0, over * 0.7, 0.4 * over),
        ...both(u, [[0, 'limp'], [0.26, 'limp'], [0.6, 'sky'], [1, 'guard']], [[0, 'low'], [0.26, 'low'], [0.6, 'fist'], [1, 'guard']]), ...motes(u, { z: -3 * c, s: 1 - 0.9 * c }),
      };
    },
  },

  // recalled: the sword upright before its nose, a stiff little salute
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = smooth(u / 0.6);
      return { ...stance([0, 0.1 * k, -0.25]), body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [4 * k, 0, 0] }, ...face('open', 0.8 * k), ...both(k, [[0, 'guard'], [1, 'salute']], [[0, 'guard'], [1, 'hip']]), ...motes(u) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

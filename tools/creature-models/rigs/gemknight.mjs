// Gemknight's rig: the crystal knight. The model is a sculpt (sculpt/gemknight.mjs) with its own smooth weights; the pivots come from it.
// Planted feet by IK, arms by direction (`striker`): a pose is [upper arm, forearm, where the blade points], for the shield arm the third
// is where the shield's face looks. The form (rigs/gemknight_tenjin.mjs) moves the same way, calmer; this one is the younger knight:
// quicker, on its toes, its cape bigger in the wind. The burst of light behind the helm breathes and flares, the two glints in the visor
// blink and narrow, slivers of colour drift at its sides. It keeps the old rig's fidgets: the raised shield and the flourish.
import { FACE, J, SWORD } from '../sculpt/gemknight.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { planted, striker } from './lib/kit.mjs';
import { sub, unit } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'halo', parent: 'chest', at: J.halo }, { name: 'eyes', parent: 'head', at: J.eyes },
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
  { name: 'sword', parent: 'handR', at: J.grip.R }, { name: 'shield', parent: 'handL', at: J.grip.L },
  { name: 'cape1', parent: 'chest', at: J.cape }, { name: 'cape2', parent: 'cape1', at: J.cape2 }, ...SIDES.map((s) => ({ name: `cape${s}`, parent: 'cape1', at: J[`cape${s}`] })),
  ...J.motes.map((at, i) => ({ name: `motes${i + 1}`, parent: 'root', at })),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
const REST = Object.fromEntries(SIDES.map((s) => [s, [unit(sub(J.elbow[s], J.shoulder[s])), unit(sub(J.wrist[s], J.elbow[s])), ...(s === 'R' ? [SWORD] : [FACE, [0, 0, 1]])]]));
const strike = striker(J, REST, {
  R: {
    guard: REST.R,
    drawn: [[-0.75, 0.55, 0.1], [-0.35, -0.3, 0.9], [-0.1, 0.6, 0.8]],
    high: [[-0.6, -0.3, 0.7], [0.1, -0.5, 0.85], [0.1, 0.25, 1]],
    cut: [[-0.1, -0.98, -0.15], [0.45, -0.9, -0.05], [0.3, -0.92, -0.05]],
    salute: [[-0.35, -0.55, -0.75], [0.6, -0.55, 0.6], [0.1, -0.12, 1]],       // the blade upright before the visor
    arc: [[-0.75, -0.55, 0.2], [-0.4, -0.75, 0.6], [-0.75, -0.35, 0.65]],
    low: [[-0.35, -0.2, -1], [-0.15, -0.6, -0.75], [-0.35, -0.85, -0.15]],
    flung: [[-0.85, 0.2, -0.25], [-0.75, -0.3, 0.35], [-0.8, 0.1, 0.55]],
    plant: [[-0.35, -0.7, -0.6], [0.55, -0.75, -0.2], [-0.1, -0.9, -0.7]],     // point down before it, both hands' worth of calm
    sky: [[-0.5, -0.2, 0.85], [-0.05, -0.15, 1], [0.0, 0.05, 1]],
  },
  L: {
    guard: REST.L,
    raised: [[0.3, -0.85, 0.05], [-0.35, -0.6, 0.6], [0.12, -1, 0.1]],        // up before the helm
    brace: [[0.25, -0.95, -0.1], [-0.4, -0.8, 0.35], [0.05, -1, 0.02]],
    open: [[0.7, 0.05, -0.6], [0.5, -0.75, 0.2], [0.85, -0.6, 0.05]],
    flung: [[0.85, 0.0, -0.1], [0.7, -0.6, 0.3], [0.9, -0.35, 0.3]],
    low: [[0.4, -0.3, -1], [0.1, -0.9, -0.35], [0.35, -0.9, 0.3], [-0.2, 0.3, 1]],
    lift: [[0.75, -0.35, 0.3], [0.45, -0.6, 0.6], [0.4, -0.9, 0.1], [0.25, 0, 1]],
  },
});
const both = (u, r, l, sway) => ({ ...strike('R', u, r, sway), ...strike('L', u, l, sway) });

/** The cape: `g` its strength, `back` streams it behind, `blow` lifts its right side like the art's, `flare` spreads both. */
const cape = (u, { g = 1, back = 0, blow = 0, flare = 0, cycles = 2 } = {}) => ({
  cape1: { r: [back * 0.5 + flare * 0.25 + 1.4 * g * osc(u, cycles, 0.05), 0, 1.0 * g * osc(u, cycles, 0.2)] }, cape2: { r: [back * 0.9 + flare * 0.3 + 3 * g * osc(u, cycles, -0.12), 1.2 * g * osc(u, cycles, 0.1), 0] },
  capeL: { r: [back * 0.8 + 2.4 * g * osc(u, cycles, 0.3), -flare - 3.2 * g * osc(u, cycles, 0.12), back * 0.3] }, capeR: { r: [back * 0.8 + 3 * g * osc(u, cycles, 0.05), flare + blow + 4.2 * g * osc(u, cycles, -0.1), -back * 0.3] },
});
/** The burst behind the helm (`s` its size, `z` lifts it), the glints (`eye` 1 open, 0 shut) and the slivers in the air. */
const light = (u, { cycles = 2, s = 1, z = 0, tip = 0, turn = 0, motes = 1, eye = 1 } = {}) => ({
  halo: { p: [0, 0, z], r: [tip, 5 * osc(u, cycles / 2, 0.25), 0], s: s * (1 + 0.045 * osc(u, cycles)) }, eyes: { s: [0.9 + 0.1 * eye, 1, Math.max(0.12, eye)] },
  motes1: { p: [0.6 * osc(u, 1, 0.1), 0.6 * osc(u, 1, 0.35), 0.9 * osc(u, cycles, 0.15) + z], r: [0, 0, 14 * osc(u, 1) + turn], s: Math.max(1e-3, motes * (1 + 0.1 * osc(u, cycles * 2))) },
  motes2: { p: [0.6 * osc(u, 1, 0.6), 0.6 * osc(u, 1, 0.85), 0.9 * osc(u, cycles, 0.65) + z], r: [0, 0, -14 * osc(u, 1, 0.3) - turn], s: Math.max(1e-3, motes * (1 + 0.1 * osc(u, cycles * 2, 0.5))) },
});

const clips = {
  // the watch: still, upright, breathing inside the plate; only the visor and the cape move
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.2, 0], [0.3, 12], [0.48, 12], [0.6, -14], [0.82, -14], [0.94, 0]]);
      return {
        ...stance([0.5 * osc(u, 1), 0, -0.4 - 0.24 * osc(u, 2, 0.25)], [0, 0.4 * osc(u, 1), 0]), body: { r: [0.5 * br, -0.5 * osc(u, 1), 0.8 * osc(u, 1, 0.1)] }, chest: { r: [-1.1 * osc(u, 2, 0.08), 0, 1.0 * osc(u, 1, 0.1)] }, head: { r: [1.0 * osc(u, 2, 0.35), 0, look] },
        ...both(0, [[0, 'guard']], [[0, 'guard']], [0.012 * osc(u, 1, 0.3), 0, 0.03 * osc(u, 2, 0.2)]), ...cape(u, { g: 1.5, blow: 4 }), ...light(u, { eye: 1 - 0.9 * blinks(u, [[0.24, 0.28], [0.7, 0.74]]) }),
      };
    },
  },

  // a measured march behind the shield
  walk: {
    seconds: 0.8,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.58; const A = 4.8; const x = (s === 'L' ? -1 : 1) * 1.9; const y0 = (J.ankle.L[1] + J.ankle.R[1]) / 2 - J.ankle[s][1];
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.7 * smooth((q - 0.78) / 0.22)], r: [-11 * smooth(1 - q / 0.16) + 18 * smooth((q - 0.74) / 0.26), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x * (1 - 0.3 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.7 * (1 - q) + 2.4 * Math.sin(Math.PI * q)], r: [K(q, [[0, 18], [0.4, 28], [0.85, -9], [1, -11]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([0.45 * osc(u, 1, 0.02), -0.3, -0.6 + 0.35 * osc(u, 2, -0.05)], [2, 1.0 * s, 2.5 * s], { L: foot('L'), R: foot('R') }), body: { r: [1.5, -0.8 * s, -2.5 * s] }, chest: { r: [1.5, 0, -4 * s] }, head: { r: [-3 + 1.0 * osc(u, 2, 0.1), 0, 4 * s] },
        ...strike('R', 0, [[0, 'guard']], [0, 0.16 * s, 0.04 * osc(u, 2, 0.2)]), ...strike('L', 0, [[0, 'guard']], [0, -0.07 * s, 0.03 * osc(u, 2, 0.3)]), ...cape(u, { g: 1.3, back: 9, blow: 4 }), ...light(u, { tip: -3 }),
      };
    },
  },

  // fidget: the visor turns to a sound; the shield comes half up
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return { ...stance([0.5 * on, -0.3 * on, -0.25 - 0.45 * on + 0.1 * osc(u, 2)]), body: { r: [1 * on, 0, 5 * on] }, chest: { r: [1.5 * on, 0, 7 * on] }, head: { r: [2 * on, 5 * on, 22 * on] }, ...strike('R', 0, [[0, 'guard']], [0, 0, 0.05 * on]), ...strike('L', 0.45 * on, [[0, 'guard'], [1, 'raised']]), ...cape(u, { blow: 2 }), ...light(u) };
    },
  },

  // fidget: the shield goes up before the helm; the knight waits, looks over the rim, and lowers it
  idle_shield: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.78, 1], [0.94, 0]]); const peek = win(u, 0.4, 0.7, 0.08);
      return { ...stance([0.3 * on, 0.5 * on, -0.25 - 1.3 * on + 0.7 * peek]), body: { r: [2 * on, 0, 5 * on] }, chest: { r: [3 * on - 3 * peek, 0, 4 * on] }, head: { r: [5 * on - 9 * peek, -9 * peek, -7 * on + 14 * peek] }, ...both(on, [[0, 'guard'], [1, 'arc']], [[0, 'guard'], [1, 'raised']], [0, 0, -0.12 * peek]), ...cape(u, { blow: 2 * on }), ...light(u, { s: 1 + 0.05 * on }) };
    },
  },

  // fidget: the blade rises to a salute before the visor, circles once in the light, and comes back to its side
  idle_flourish: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.82, 1], [0.96, 0]]); const spin = 360 * smooth((u - 0.46) / 0.26);
      const r = strike('R', u, [[0, 'guard'], [0.2, 'salute'], [0.44, 'salute'], [0.54, 'arc'], [0.72, 'arc'], [0.95, 'guard']]);
      return { ...stance([-0.2 * on, 0, -0.25 + 0.2 * on]), body: { r: [-1 * on, 0, -4 * on] }, chest: { r: [-2 * on, 0, -4 * on] }, head: { r: [8 * win(u, 0.14, 0.46, 0.08), 0, -4 * on] }, ...r, sword: { r: [spin, 0, 0] }, ...strike('L', on, [[0, 'guard'], [1, 'open']]), ...cape(u, { flare: 6 * on, blow: 3 }), ...light(u, { s: 1 + 0.06 * on, turn: 90 * smooth(u) * on }) };
    },
  },

  // battle: it sinks behind the shield, the blade drawn back over the shoulder
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([-0.6 * w, 1.5 * w, -0.25 - 1.5 * w], [-2 * w, 0, -4 * w]), body: { r: [-1 * w, 0, -10 * w] }, chest: { r: [1 * w, 0, -18 * w] }, head: { r: [2 * w, 0, 26 * w] }, ...both(u, [[0, 'guard'], [0.9, 'drawn']], [[0, 'guard'], [0.9, 'brace']]), ...cape(u, { g: 0.4, back: -4 * w, cycles: 1 }), ...light(u, { s: 1 + 0.12 * w, eye: 1 + 0.35 * w }) };
    },
  },

  // battle: the shield sweeps aside and the light comes down; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.08, 0], [0.4, 1], [0.64, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.68, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.7, 0.98, 0.14); const tw = 26 * hit - 28 * pre;
      return {
        ...stance([-0.6 * pre, 1.5 * pre - 3.6 * hit, -0.25 - 1.5 * pre - 1.8 * hit], [-2 * pre + 6 * hit, 0, 0], { R: { p: [0, -4.8 * step, 1.3 * air], r: [-10 * air, 0, 0] } }), body: { r: [-1 * pre + 6 * hit, 0, 0.35 * tw] }, chest: { r: [1 * pre + 7 * hit, 0, 0.65 * tw] }, head: { r: [2 * pre - 12 * hit, 0, -0.85 * tw] },
        ...both(u, [[0, 'drawn'], [0.08, 'drawn'], [0.22, 'high'], [0.4, 'cut'], [0.64, 'cut'], [1, 'guard']], [[0, 'brace'], [0.4, 'open'], [0.64, 'open'], [1, 'guard']]), ...cape(u, { g: 0.6, back: 18 * hit, blow: 8 * hit, cycles: 1 }), ...light(u, { s: 1.08 + 0.06 * hit, tip: -6 * hit }), sword: { s: 1 + 0.08 * hit },
      };
    },
  },

  // battle: hit. The guard is broken open, the halo rings like a struck bell
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...stance([0.4 * sh, 1.9 * k, -0.25 - 1.3 * k], [-4 * k, 0, 2 * sh]), body: { r: [-7 * k, 2 * sh, 0] }, chest: { r: [-7 * k, 0, 4 * sh + 6 * k] }, head: { r: [-13 * k, 6 * sh, 5 * sh - 9 * k] }, ...both(k, [[0, 'guard'], [1, 'flung']], [[0, 'guard'], [1, 'flung']]), ...cape(u, { back: -9 * k, flare: 6 * k }), halo: { r: [0, 9 * sh, 0], p: [0, 0.8 * k, 0], s: 1 - 0.3 * k }, eyes: { s: [1, 1, 1 - 0.8 * k] }, motes1: { p: [-1.5 * k, 1.5 * k, 1 * k] }, motes2: { p: [1.5 * k, 1.5 * k, 1 * k] } };
    },
  },

  // battle: a smaller blow, dead on the pearl
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.4 * k, -0.25 - 1.6 * k]), body: { r: [3 * k, 0, 0] }, chest: { r: [4 * k, 0, 6 * k] }, head: { r: [8 * k, 0, -4 * k] }, ...both(k, [[0, 'guard'], [1, 'low']], [[0, 'guard'], [1, 'raised']]), ...cape(u, { g: 0.6, back: -6 * k, cycles: 1 }), ...light(u, { s: 1 - 0.1 * k, eye: 1 - 0.7 * k }) };
    },
  },

  // battle: knocked out. It goes down on both knees over blade and shield, and the light leaves the ring
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.7 * sway, 1.2 * jolt + 1.2 * d, -0.25 - 6.0 * d], [2 * d, 2 * sway, 0], { R: { p: [-0.5 * d, 2.2 * d, 0.2 * d], r: [10 * d, 0, -8 * d] }, L: { p: [0.6 * d, 0.4 * d, 0], r: [0, 0, 8 * d] } }),
        body: { r: [-5 * jolt + 9 * d, 0, 0] }, chest: { r: [-6 * jolt + 13 * d, 0, 3 * sway] }, head: { r: [-11 * jolt + 21 * d, 7 * d, 5 * sway] }, ...both(u, [[0, 'guard'], [0.16, 'flung'], [0.74, 'low']], [[0, 'guard'], [0.16, 'flung'], [0.74, 'low']]), ...cape(u, { g: 1 - d, back: -6 * jolt - 3 * d }),
        halo: { r: [0, 12 * d, 0], s: Math.max(1e-3, 1 + 0.15 * jolt - smooth((u - 0.2) / 0.55)) }, eyes: { s: [1, 1, Math.max(0.1, 1 - 1.1 * smooth((u - 0.3) / 0.4))] }, motes1: { p: [0, 0, -6 * d], s: Math.max(1e-3, 1 - d) }, motes2: { p: [0, 0, -7 * d], s: Math.max(1e-3, 1 - d) },
      };
    },
  },

  // battle / evolution: the blade to the sky, the ring wide, the motes rising
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.36, 1], [0.86, 1], [1, 0]]);
      return { ...stance([0, 0, -0.25 - 1.6 * g + 0.25 * k]), body: { r: [4 * g - 3 * k, 0, 0] }, chest: { r: [6 * g - 7 * k, 0, -3 * k] }, head: { r: [9 * g - 11 * k, 0, 0] }, ...both(u, [[0, 'guard'], [0.17, 'salute'], [0.38, 'sky'], [0.84, 'sky'], [1, 'guard']], [[0, 'guard'], [0.36, 'lift'], [0.84, 'lift'], [1, 'guard']]), ...cape(u, { g: 1.4, cycles: 3, flare: 14 * k, blow: 7 * k }), ...light(u, { s: 1 + 0.32 * k, z: 0.4 * k, eye: 1 + 0.3 * k, turn: 110 * smooth(u) * k, motes: 1 + 0.4 * k }) };
    },
  },

  // sent out: it rises from one knee as the ring lights behind its helm
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.2) / 0.52); const over = win(u, 0.52, 0.98, 0.18); const lit = smooth((u - 0.15) / 0.5);
      return { ...stance([0, 0.4 * c, -0.25 - 5.0 * c + 0.25 * over]), body: { r: [8 * c - 1 * over, 0, 0] }, chest: { r: [10 * c - 3 * over, 0, 0] }, head: { r: [16 * c - 4 * over, 0, 0] }, ...both(u, [[0, 'plant'], [0.3, 'plant'], [0.88, 'guard']], [[0, 'brace'], [0.3, 'brace'], [0.88, 'guard']]), ...cape(u, { g: 0.8, cycles: 1, flare: 9 * over - 4 * c, blow: 5 * over }), ...light(u, { s: Math.max(0.05, lit * (1 + 0.12 * over)), motes: lit, eye: lit }) };
    },
  },

  // recalled: a salute
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = smooth(u / 0.6);
      return { ...stance([0, 0.2 * k, -0.25]), body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [11 * k, 0, 0] }, ...both(k, [[0, 'guard'], [1, 'salute']], [[0, 'guard'], [1, 'brace']]), ...cape(u, { g: 0.6, cycles: 1 }), ...light(u, { s: 1 + 0.05 * k }) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

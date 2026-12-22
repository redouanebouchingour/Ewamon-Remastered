// Ignispectre's rig: a burning skeleton that sways over its own hem. The model is a sculpt (sculpt/ignispectre.mjs) with its own skin weights; this
// file has the skeleton (its pivots) and the clips. Its long arms go through named poses, the claws closing on a joint of their own; the jaw chatters;
// the fires in its sockets are its eyes: they narrow, flare and go out; the blaze behind the skull burns in two links, the heart beats in the ribs; mantle and robe
// swing in parts and the wind's strips on their own; lone flames drift about it on two joints. Fidgets: the flare (idle_flare), as before, and a dry rattle
// of a laugh.
import { HANDS, J } from '../sculpt/ignispectre.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { armPoser } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R']; const eyeRot = (axes) => euler([0, 1, 2].map((i) => axes.map((a) => a[i])));
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, { name: 'core', parent: 'chest', at: J.core },
  { name: 'halo1', parent: 'head', at: J.halo1 }, { name: 'halo2', parent: 'halo1', at: J.halo2 }, ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s] })),
  ...SIDES.flatMap((s) => [{ name: `mantle${s}`, parent: 'chest', at: J.mantle[s] }, { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s], rot: eyeRot(s === 'L' ? HANDS.L : [HANDS.R[0].map((v) => -v), HANDS.R[1], HANDS.R[2]]) }, { name: `claw${s}`, parent: `hand${s}`, at: J.wrist[s].map((v, i) => v + 2.7 * HANDS[s][1][i]), rot: [0, 0, 0] }]),
  { name: 'mantleB', parent: 'chest', at: J.mantleB }, ...['F', 'B', 'L', 'R'].map((k) => ({ name: `robe${k}`, parent: 'body', at: J[`robe${k}`] })), { name: 'hemL', parent: 'robeL', at: J.hemL }, { name: 'hemR', parent: 'robeR', at: J.hemR }, { name: 'wispA', parent: 'root', at: J.wispA }, { name: 'wispB', parent: 'root', at: J.wispB },
];
/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const { arm, arms } = armPoser(J, {
  loom: [[0.9, -0.2, 0.35], [0.45, -0.5, 1]], reach: [[0.55, -1, 0.1], [0.1, -1, 0.1]], back: [[0.85, 0.5, 0.1], [0.6, 0.1, 0.9]], swipe: [[0.35, -0.95, -0.25], [-0.4, -0.9, -0.2]], wide: [[1, 0.1, 0.1], [0.95, -0.1, 0.5]], low: [[0.85, -0.1, -0.6], [0.6, -0.4, -0.75]],
  ward: [[0.7, -0.75, 0], [-0.4, -0.8, 0.6]], limp: [[0.55, -0.25, -0.85], [0.3, -0.55, -0.8]], trail: [[0.8, 0.55, -0.35], [0.7, 0.4, -0.35]],
});
/** The fingers: `L` / `R` how far they close (below 0 they spread), `bend` at the wrist. */
const grip = (L = 0, R = L, bend = 0) => ({ handL: { r: [-bend, 0, 0] }, handR: { r: [-bend, 0, 0] }, clawL: { r: turn(HANDS.L[0], -L) }, clawR: { r: turn(HANDS.R[0], R) } });
/** `deg` about an axis, as rotate([rx, ry, rz]) angles. */
function turn(a, deg) { const t = (deg * Math.PI) / 180; const c = Math.cos(t); const s = Math.sin(t); const [x, y, z] = a; const k = 1 - c; return euler([[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]]); }
/** The fires: `eye` how wide the sockets burn (0 out), `k` the blaze behind the skull, `heart` the core, `n` flickers a clip, `back` blown behind. */
function burn(u, { eye = 1, k = 1, heart = 1, n = 10, back = 0, lean = 0 } = {}) {
  const S = (x) => Math.max(1e-3, x); const f = (p, a) => a * (0.6 * osc(u, n, p) + 0.4 * osc(u, n * 2, p * 1.7 + 0.3)); const lid = Math.min(1, 0.3 + 0.7 * eye);
  return {
    eyeL: { s: [S(lid * (1 + f(0.2, 0.05))), S(lid), S(eye * (1 + f(0, 0.12)))] }, eyeR: { s: [S(lid * (1 + f(0.6, 0.05))), S(lid), S(eye * (1 + f(0.45, 0.12)))] }, core: { s: S(heart * (1 + 0.1 * Math.max(0, osc(u, 2, 0.1)) + f(0.3, 0.04))) },
    halo1: { s: [S((0.4 + 0.6 * k) * (1 + f(0.1, 0.02))), S(0.4 + 0.6 * k), S(k * (1 + f(0, 0.04)))], r: [-back * 0.5 + 1.2 * osc(u, n / 2, 0.2), lean * 0.4 + 1.2 * osc(u, n / 2, 0.55), 0] }, halo2: { s: [1, 1, S(1 + f(0.35, 0.12))], r: [-back * 0.7 + 3 * osc(u, n / 2, 0.05), lean + 5 * osc(u, n / 2, 0.4), 0] },
  };
}
/** Cloth and stray flames: `back` streams them, `out` flares the hem, `g` the breeze, `up` lifts the mantle. */
function rags(u, { back = 0, out = 0, g = 1, n = 2, up = 0, sw = 0, drift = 1 } = {}) {
  const o = (c, p) => osc(u, c, p); const S = Math.max(1e-3, drift);
  return {
    mantleL: { r: [back * 0.3 + 1.6 * g * o(n, 0.1), -up + 1.6 * g * o(n, 0.3), 0] }, mantleR: { r: [back * 0.3 + 1.6 * g * o(n, 0.6), up - 1.6 * g * o(n, 0.8), 0] }, mantleB: { r: [back * 0.6 + up + 2.2 * g * o(n, 0.45), 0, 0] },
    robeF: { r: [back * 0.6 - out + 2 * g * o(n, 0.15), 1.4 * g * o(1, 0.2) + sw, 0] }, robeB: { r: [back + out + 2 * g * o(n, 0.65), 1.4 * g * o(1, 0.6) + sw, 0] }, robeL: { r: [back * 0.8, -out + 2 * g * o(n, 0.4) + sw, 0] }, robeR: { r: [back * 0.8, out + 2 * g * o(n, 0.9) + sw, 0] },
    hemL: { r: [back * 0.5, -out * 0.4 + 4 * g * o(n, 0.2) + sw * 0.6, 5 * g * o(1, 0.1)] }, hemR: { r: [back * 0.5, out * 0.4 + 3 * g * o(n, 0.7) + sw * 0.6, -4 * g * o(1, 0.4)] },
    wispA: { p: [0.7 * o(1, 0.1), 0.5 * o(1, 0.4), 1.2 * o(1, 0)], r: [0, 0, 5 * o(1, 0.2)], s: S }, wispB: { p: [-0.6 * o(1, 0.3), 0.5 * o(1, 0.7), 1.2 * o(1, 0.5)], r: [0, 0, -5 * o(1, 0.05)], s: S },
  };
}
const jaw = (o = 0) => ({ jaw: { r: [24 * o, 0, 0] } });
const hover = (u, n = 2, a = 0.7) => a * (0.5 + 0.5 * osc(u, n, -0.1));

const clips = {
  // swaying on its flames, one claw raised, the skull turning slowly to follow you
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.14, 0], [0.26, 15], [0.46, 15], [0.6, -13], [0.82, -13], [0.95, 0]]);
      return { body: { p: [0.5 * osc(u, 1), 0, hover(u)], r: [1 * osc(u, 2, 0.2), 1.5 * osc(u, 1), 1.5 * osc(u, 1, 0.3)] }, chest: { r: [1.4 * osc(u, 2, 0.35), 1 * osc(u, 1, 0.2), look * 0.16] }, head: { r: [2 * osc(u, 2, 0.5), look * 0.3, look] }, ...jaw(0.05 + 0.05 * osc(u, 2)), ...burn(u, { eye: 1 - 0.75 * Math.max(win(u, 0.2, 0.235, 0.012), win(u, 0.52, 0.555, 0.012)), n: 14 }), ...arm('L', u, [[0, 'guard']], [0.04 * osc(u, 1), 0, 0.07 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.07 * osc(u, 2, 0.4)]), ...grip(6 + 9 * osc(u, 2, 0.2), 6 + 9 * osc(u, 2, 0.6), 4 * osc(u, 1)), ...rags(u) };
    },
  },

  // it comes gliding, arms trailing, all its rags and fire streaming behind
  walk: {
    seconds: 0.9,
    pose: (t, u) => ({ body: { p: [0, 0, 0.3 + hover(u, 1)], r: [13, 2 * osc(u, 1), 2 * osc(u, 1, 0.25)] }, chest: { r: [6, 0, -3 * osc(u, 1, 0.2)] }, head: { r: [-14 + 1.5 * osc(u, 1, 0.3), 0, 2 * osc(u, 1, 0.2)] }, ...jaw(0.12), ...burn(u, { n: 6, back: 26 }), ...arm('L', u, [[0, 'trail']], [0, 0, 0.1 * osc(u, 1)]), ...arm('R', u, [[0, 'trail']], [0, 0, 0.1 * osc(u, 1, 0.5)]), ...grip(4, 4, 6), ...rags(u, { back: 11, n: 1, g: 1.6, up: 4 }) }),
  },

  // fidget: the skull tilts right over, the way a crow looks at something shiny
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); return { body: { p: [0.6 * on, 0, hover(u, 1)], r: [4 * on, 3 * on, 3 * on] }, chest: { r: [6 * on, 0, 6 * on] }, head: { r: [-3 * on, 24 * on, 15 * on] }, ...jaw(0.1 + 0.15 * win(u, 0.4, 0.6, 0.05)), ...burn(u, { eye: 1 - 0.35 * on, lean: -9 * on }), ...arm('L', on, [[0, 'guard'], [1, 'low']]), ...arm('R', on, [[0, 'guard'], [1, 'ward']]), ...grip(8 * on, 14 * on + 8 * osc(u, 4) * on), ...rags(u, { n: 1 }) }; },
  },

  // fidget: it spreads its arms and lets the fire up: skull, heart and sockets all at once
  idle_flare: {
    seconds: 2.4,
    pose: (t, u) => { const g = win(u, 0.02, 0.3, 0.12); const k = K(u, [[0.24, 0], [0.4, 1], [0.7, 1], [0.94, 0]]); const tr = osc(u, 20) * k; return { body: { p: [0, 0, hover(u, 1) + 1.0 * k], r: [5 * g - 4 * k, 0, 0] }, chest: { r: [10 * g - 8 * k, 0, 0.5 * tr] }, head: { r: [6 * g - 6 * k, 0, 1 * tr] }, ...jaw(0.75 * k), ...burn(u, { eye: 1 - 0.6 * g + 0.35 * k, k: 1 - 0.25 * g + 0.4 * k, heart: 1 - 0.2 * g + 0.35 * k, n: 14 }), ...arms(u, [[0, 'guard'], [0.2, 'ward'], [0.4, 'wide'], [0.7, 'wide'], [1, 'guard']]), ...grip(24 * g - 14 * k), ...rags(u, { out: 5 * k, up: 12 * k, g: 1 + 0.6 * k, drift: 1 + 0.3 * k }) }; },
  },

  // fidget: a dry rattle of a laugh, jaw clacking, ribs shaking
  idle_rattle: {
    seconds: 1.8,
    pose: (t, u) => { const on = win(u, 0.06, 0.88, 0.1); const b = Math.abs(osc(u, 5)) * on; return { body: { p: [0, 0, hover(u, 1) + 0.6 * b], r: [-3 * on, 0, 0] }, chest: { r: [-5 * on + 3 * b, 1.5 * osc(u, 5) * on, 0] }, head: { r: [-6 * on + 7 * b, 5 * osc(u, 5, 0.1) * on, 0] }, ...jaw(0.1 + 0.7 * b), ...burn(u, { eye: 1 - 0.4 * on, heart: 1 + 0.15 * b }), ...arm('L', u, [[0, 'guard'], [0.2, 'loom'], [0.8, 'loom'], [1, 'guard']], [0, 0, 0.12 * b]), ...arm('R', u, [[0, 'guard'], [0.2, 'ward'], [0.8, 'ward'], [1, 'guard']], [0, 0, -0.3 * on + 0.1 * b]), ...grip(10 * on, 20 * on), ...rags(u, { up: 4 * b }) }; },
  },

  // battle: it rears up and back, one claw behind its head
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return { body: { p: [0, 1.3 * w, 0.5 + 0.8 * w], r: [-8 * w, 0, -8 * w] }, chest: { r: [-7 * w, 0, -14 * w] }, head: { r: [9 * w, 0, 18 * w] }, ...jaw(0.3 * w), ...burn(u, { eye: 1 - 0.35 * w, k: 1 + 0.12 * w, heart: 1 + 0.15 * w, n: 4 }), ...arm('R', u, [[0, 'guard'], [0.85, 'back']]), ...arm('L', u, [[0, 'guard'], [0.85, 'loom']]), ...grip(6 * w, -12 * w), ...rags(u, { back: -6 * w, up: 5 * w, n: 1 }) }; },
  },

  // battle: the great claw comes round, trailing fire; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.08, 0], [0.38, 1], [0.62, 1], [1, 0]]); return { body: { p: [0, 1.3 * pre - 2.6 * hit, 0.5 + 0.8 * pre], r: [-8 * pre + 13 * hit, 0, -8 * pre + 7 * hit] }, chest: { r: [-7 * pre + 9 * hit, 0, -14 * pre + 20 * hit] }, head: { r: [9 * pre - 17 * hit, 0, 18 * pre - 22 * hit] }, ...jaw(0.3 * pre + 1.0 * hit), ...burn(u, { eye: 1 + 0.2 * hit, k: 1.12 + 0.15 * hit, heart: 1.2, n: 4, back: 20 * hit }), ...arm('R', u, [[0, 'back'], [0.1, 'back'], [0.38, 'swipe'], [0.62, 'swipe'], [1, 'guard']]), ...arm('L', u, [[0, 'loom'], [0.38, 'trail'], [0.62, 'trail'], [1, 'guard']]), ...grip(0, -12 * pre + 26 * hit), ...rags(u, { back: -6 * pre + 13 * hit, up: 6 * hit, n: 1 }) }; },
  },

  // battle: hit: the bones jump, the jaw flies open, the fires gutter
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { body: { p: [0.5 * sh, 1.6 * k, 0.5], r: [-10 * k, 4 * sh, 4 * sh] }, chest: { r: [-9 * k, 3 * sh, 5 * sh] }, head: { r: [-9 * k, 9 * sh, 8 * sh] }, ...jaw(0.9 * k), ...burn(u, { eye: 1 - 0.85 * k, k: 1 - 0.35 * k, heart: 1 - 0.35 * k, n: 5, back: 14 * k }), ...arms(k, [[0, 'guard'], [1, 'wide']]), ...grip(-16 * k), ...rags(u, { back: -8 * k, out: 5 * k, up: 8 * k, n: 3 }) }; },
  },

  // battle: a smaller blow: a forearm of bone before its face
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { body: { p: [0, 1.0 * k, 0.4], r: [-2 * k, 0, 6 * k] }, chest: { r: [4 * k, 0, 5 * k] }, head: { r: [2 * k, 0, 4 * k] }, ...jaw(0), ...burn(u, { eye: 1 - 0.6 * k, k: 1 - 0.12 * k, n: 4 }), ...arm('L', k, [[0, 'guard'], [1, 'ward']]), ...arm('R', k, [[0, 'guard'], [1, 'low']]), ...grip(24 * k), ...rags(u, { back: -4 * k, n: 1 }) }; },
  },

  // battle: knocked out: the fires go one by one and what is left settles on its robe
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.58); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const out = 1 - smooth((u - 0.2) / 0.45); return { body: { p: [0.4 * sway, 0.8 * jolt + 0.4 * d, 0.5 * jolt - 0.75 * d], r: [-6 * jolt + 6 * d, 4 * sway - 4 * d, 3 * sway] }, chest: { r: [-6 * jolt + 17 * d, 3 * sway, 0] }, head: { r: [-7 * jolt + 13 * d, 13 * d + 4 * sway, -6 * d] }, ...jaw(0.8 * jolt + 0.55 * d), ...burn(u, { eye: out, k: 1 - 0.72 * d, heart: 1 - 0.7 * d, n: 12 }), ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.7, 'limp']]), ...grip(-10 * jolt + 6 * d), ...rags(u, { out: 5 * d, g: 1 - 0.9 * d, up: 5 * jolt - 3 * d, drift: 1 - 0.95 * d }) }; },
  },

  // battle / evolution: both claws flung up, the whole of it ablaze
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const g = win(u, 0, 0.22, 0.1); const k = K(u, [[0.12, 0], [0.36, 1], [0.78, 1], [1, 0]]); return { body: { p: [0, 0, 0.4 + 2.0 * k - 0.4 * g], r: [4 * g - 4 * k, 0, 0] }, chest: { r: [8 * g - 7 * k, 0, 6 * osc(u, 2) * k] }, head: { r: [4 * g - 3 * k, 5 * osc(u, 2) * k, 0] }, ...jaw(0.4 * k + 0.5 * Math.abs(osc(u, 3)) * k), ...burn(u, { eye: 1 + 0.3 * k, k: 1 + 0.35 * k, heart: 1 + 0.3 * k, n: 8 }), ...arms(u, [[0, 'guard'], [0.16, 'ward'], [0.36, 'loom'], [0.78, 'loom'], [1, 'guard']], [0, 0, 0.15 * k]), ...grip(20 * g - 8 * k + 8 * osc(u, 4) * k), ...rags(u, { out: 7 * k, up: 12 * k, g: 1.5, drift: 1 + 0.35 * k }) }; },
  },

  // sent out: a heap of rags; the heart lights, then the sockets, then it rises
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.18) / 0.44); const over = win(u, 0.52, 0.96, 0.18); return { body: { p: [0, 0, -0.9 * c + 0.7 * over], r: [6 * c - 3 * over, 0, 0] }, chest: { r: [19 * c - 5 * over, 0, 0] }, head: { r: [13 * c - 7 * over, 0, 0] }, ...jaw(0.5 * over), ...burn(u, { eye: smooth((u - 0.2) / 0.2) * (1 + 0.25 * over), k: 0.35 + 0.65 * (1 - c) + 0.2 * over, heart: 0.5 + 0.5 * smooth(u / 0.25) + 0.2 * over, n: 6 }), ...arms(u, [[0, 'limp'], [0.2, 'limp'], [0.6, 'loom'], [0.76, 'loom'], [1, 'guard']]), ...grip(20 * c - 10 * over), ...rags(u, { out: 4 * c, up: -3 * c + 7 * over, n: 1, drift: 1 - c }) }; },
  },

  // recalled: a slow bow, and the eyes burn down to a point
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = smooth(u / 0.65); return { body: { p: [0, 0.3 * k, 0.2], r: [6 * k, 0, 0] }, chest: { r: [10 * k, 0, 0] }, head: { r: [-2 * k, 0, 0] }, ...jaw(0.05), ...burn(u, { eye: 1 - 0.8 * k, k: 1 - 0.2 * k, n: 4 }), ...arm('L', u, [[0, 'guard'], [0.65, 'wide']]), ...arm('R', u, [[0, 'guard'], [0.65, 'ward']], [0, 0, -0.4 * k]), ...grip(12 * k), ...rags(u, { up: 3 * k }) }; },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

// Voidraxis Tenjin's rig: Voidraxis' skeleton and battle clips (voidraxis.mjs `makeRig`) on the form of light, with what floats added to it: two wings of
// five shards (wingL/R carry the big one and its arm, shardA..D the others), the ring (`halo`, the lens stays at its top while `dial` turns its
// ticks) and `spark`, a bare point before the chest between both claws: the heart of Big Bang, for the film to hang its light on.
//
// He is calm: the mouth is shut unless a clip opens it, he rises where Voidraxis crouched, and the wings answer everything he does. They
// and the ring hang off neck2 and are turned back by most of what the neck below them nods, so they stay upright behind him.
import { J, RING, SHARDS, SWEEP, mid, plane } from '../sculpt/voidraxis_tenjin.mjs';
import { K, TAU, merge, osc, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { add, euler, matR, mm, mul, mv, sub, tr, unit } from './lib/limbs.mjs';
import { KEYS, TT, swell } from './lib/signature.mjs';
import { skeleton } from './lib/spring.mjs';
import { makeRig } from './voidraxis.mjs';

const SIDES = [['L', 1], ['R', -1]];
const LOOSE = SHARDS.slice(1).map((q) => q.j);
const AWAY = Object.fromEntries(SIDES.flatMap(([s]) => LOOSE.map((n) => [`${n}${s}`, unit(sub(J[`${n}${s}`], J[`wing${s}`]))])));
const SHUT = -5;   // the jaw's angle with the lips together

/**
 * The wings: `up` lifts the tips, `back` sweeps them behind him (under 0: round to the front), `tip` leans them over, `out` how far the shards drift apart,
`drop` lowers them whole,
 * `close` how far the lower shards fold up under the big one; `bob` is the phase of their own slow float.
 */
function wings({ up = 0, back = 0, tip = 0, out = 0, close = 0, drop = 0, bob = 0, g = 1 } = {}) {
  const pose = {};
  for (const [s, m] of SIDES) {
    pose[`wing${s}`] = { r: [tip, -up * m, back * m], p: [0, 0, -drop] };
    LOOSE.forEach((n, i) => { const f = 0.28 * g * Math.sin(TAU * (bob - 0.13 * (i + 1) + (m < 0 ? 0.07 : 0))); pose[`${n}${s}`] = { p: mul(AWAY[`${n}${s}`], out * (0.7 + 0.25 * i) + f), r: [0, (1.5 * f - close * (0.5 + 0.35 * i)) * m, 2 * f * m] }; });
  }
  return pose;
}
/** The ring: `turn` its ticks, `tip` it back, `yaw` how far it stands turned to the side (the battle sees him from there, and a ring edge-on is a stick). */
const ring = ({ turn = 0, tip = 0, yaw = 30, p = [0, 0, 0], s = 1 } = {}) => ({ halo: { r: [tip, 0, yaw], p, s }, dial: { r: [0, turn, 0] } });

/** What floats, clip by clip. */
const AIR = {
  idle: (t, u) => merge(wings({ up: 2.2 * osc(u, 1), back: 2 * osc(u, 1, 0.2), out: 0.25 + 0.2 * osc(u, 1, 0.4), bob: u }), ring({ turn: 30 * u, yaw: 30 + 9 * osc(u, 1), tip: 1.2 * osc(u, 1, 0.1), p: [0, 0, 0.3 * osc(u, 1, 0.3)] })),
  walk: (t, u) => merge(wings({ up: 3 + 3.5 * osc(u, 1), back: 2 + 3 * osc(u, 1, 0.25), out: 0.3, bob: u }), ring({ turn: 30 * u, yaw: 30 + 9 * osc(u, 1), tip: 3 + 1.5 * osc(u, 1, 0.1), p: [0, 0.5, 0.25 * osc(u, 1, 0.3)] })),
  idle_look: (t, u) => { const on = K(u, [[0, 0], [0.22, 1], [0.74, 1], [0.95, 0]]); return merge(wings({ up: 2.2 * osc(u, 1) + 4 * on, back: 3 * on, out: 0.25 + 0.2 * osc(u, 1, 0.4) + 0.3 * on, bob: u }), ring({ turn: 30 * u, p: [0, 0, 0.3 * osc(u, 1, 0.3)] })); },
  windup: (t, u) => { const w = smooth(u / 0.85); return merge(wings({ up: 13 * w, back: -3 * w, out: -0.3 * w, close: 5 * w, g: 0.4, bob: u }), ring({ turn: 20 * w, tip: -3 * w, p: [0, 0.6 * w, 0.4 * w] })); },
  lunge: (t, u) => { const pre = K(u, [[0, 1], [0.3, 0]]); const hit = K(u, [[0.08, 0], [0.4, 1], [0.62, 1], [1, 0]]); return merge(wings({ up: 13 * pre - 10 * hit, back: -3 * pre + 7 * hit, out: -0.3 * pre + 1.1 * hit, close: 5 * pre, g: 0.4, bob: u }), ring({ turn: 20 + 40 * smooth(u), tip: -3 * pre + 6 * hit, p: [0, 0.6 * pre - 1.5 * hit, 0.4 * pre] })); },
  hurt: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); return merge(wings({ up: -6 * k, back: -12 * k, out: 1.3 * k, g: 1 + 1.5 * k, bob: 3 * u }), ring({ turn: -16 * k, tip: -7 * k, p: [0, 1.2 * k, 0] })); },
  recoil: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(wings({ up: -3 * k, back: 12 * k, out: -0.3 * k, close: 4 * k, g: 0.5, bob: u }), ring({ turn: 10 * k, p: [0, 0.4 * k, 0] })); },
  // the light goes out of them: they lose their hold, and `fall` lays them on the ground round him
  faint: (t, u) => { const j = win(u, 0, 0.22, 0.05); return merge(wings({ up: -5 * j, back: -6 * j, out: 1.0 * j, bob: 2 * u }), ring({ turn: -14 * j, tip: -4 * j, p: [0, 1.0 * j, 0] })); },
  celebrate: (t, u) => { const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.36, 1], [0.86, 1], [1, 0]]); return merge(wings({ up: -8 * g + 9 * k, back: -34 * g - 8 * k, out: -0.4 * g + 1.6 * k, close: 5 * g, bob: 2 * u }), ring({ turn: 60 * smooth(u), p: [0, 0, 1.2 * k] })); },
  enter: (t, u) => { const c = 1 - smooth((u - 0.18) / 0.54); const over = win(u, 0.55, 0.98, 0.16); return merge(wings({ up: -30 * c + 6 * over, back: 22 * c - 4 * over, out: -0.8 * c + 1.0 * over, close: 9 * c, bob: u }), ring({ turn: -60 * c, tip: -6 * c, p: [0, 1 * c, -3 * c + 0.8 * over] })); },
  exit: (t, u) => { const k = win(u, 0, 1.2, 0.4); return merge(wings({ up: -7 * k, back: 16 * k, out: -0.3 * k, close: 4 * k, g: 0.6, bob: u }), ring({ turn: 20 * u, tip: 3 * k, p: [0, 0, -0.8 * k] })); },
  // one claw draws through the air and the wing on that side follows it
  idle_rake: (t, u) => { const a = K(u, [[0.1, 0], [0.3, 1], [0.5, 1], [0.8, 0]]); return merge(wings({ up: 2.2 * osc(u, 1) + 5 * a, back: -5 * a, out: 0.25 + 0.2 * osc(u, 1, 0.4) + 0.7 * a, bob: u }), ring({ turn: 30 * u, p: [0, 0, 0.3 * osc(u, 1, 0.3)] })); },
  idle_unfold: (t, u) => {
    const shut = K(u, [[0.02, 0], [0.26, 1], [0.38, 1], [0.58, 0]]); const open = K(u, [[0.4, 0], [0.64, 1], [0.78, 1], [0.98, 0]]);
    return merge(wings({ up: -7 * shut + 7 * open, back: -64 * shut - 8 * open, out: -0.5 * shut + 2.3 * open + 0.25, close: -5 * shut, drop: -1.5 * shut, bob: u }), ring({ turn: 90 * smooth(u), p: [0, 0, -0.8 * shut + 1.1 * open] }));
  },
  signature: (t) => {
    const g = swell(t, 0.1, 1.15, 1.59, 1.625); const hit = swell(t, 1.595, 1.66, 2.15, 3.0); const ride = hit * Math.exp(-Math.max(0, t - 1.66) * 3.2) * Math.sin(Math.max(0, t - 1.66) * 13);
    return merge(wings({ up: -6 * g + 11 * hit + 3 * ride, back: -74 * g - 14 * hit + 4 * ride, tip: 5 * g - 3 * hit, out: -0.7 * g + 3.2 * hit - 0.5 * ride, close: -6 * g, drop: -2.2 * g, g: 1 - 0.95 * swell(t, 1.1, 1.4, 1.6, 1.9), bob: t / 3.6 }), ring({ turn: -90 * smooth(t / 1.4) + 90 * smooth((t - 1.6) / 1.7), tip: 3 * g - 5 * hit, s: 1 - 0.16 * g + 0.16 * hit, p: [0, 0, -2.2 * g + 1.5 * hit] }));
  },
};

/** The hands rolled so that both palms look at the point between them. */
const palms = (k) => ({ handL: { r: [-14 * k, 0, 74 * k] }, handR: { r: [-14 * k, 0, -74 * k] } });

/** Most of what the neck nods and leans below the wings, turned back. */
function level(pose) {
  const sum = (k) => ['root', 'neck1', 'neck2'].reduce((a, n) => a + (pose[n]?.r?.[k] ?? 0), 0);
  const r = [-0.72 * sum(0), -0.8 * sum(1), -0.8 * sum(2)];
  return { wingL: { r }, wingR: { r }, halo: { r } };
}

const clips = ({ arm, arms, neck, nod, claws, coil, windy, eyes, jaw }) => ({
  // he stands over his own coil and breathes light: a slow weave, the claws hardly moving
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const s = osc(u, 1); const c = osc(u, 1, 0.25); const look = K(u, [[0, 0], [0.2, 0], [0.36, 6], [0.5, 6], [0.66, -6], [0.82, -6], [0.96, 0]]);
      return {
        root: { p: [0, 0, 0] }, ...neck([0.7 * c - 1, 0.9 * s, 0], [-1 * c - 1, 0.9 * s, 0], [0.8 * osc(u, 1, 0.1), -0.9 * s, 1 * s], [0.7 * osc(u, 1, 0.3) + 1, -0.9 * s, look * 0.35], [1 * osc(u, 1, 0.45) + 2, look * 0.15, look * 0.65]),
        ...jaw(0), ...eyes(blinks(u, [[0.38, 0.43], [0.9, 0.94]])), ...coil(u, 0.9), ...windy(u, { g: 0.9, c: 1 }),
        ...arm('L', u, [[0, 'guard']], [0.05 * osc(u, 1, 0.1), 0, 0.08 * osc(u, 1, 0.2)]), ...arm('R', u, [[0, 'guard']], [0.05 * osc(u, 1, 0.4), 0, 0.08 * osc(u, 1, 0.55)]), ...claws(2 + 8 * osc(u, 1, 0.1), 2 + 8 * osc(u, 1, 0.5)),
      };
    },
  },
  // he does not pour himself along the ground: he glides over it, the coil rolling under him, the claws held low and open
  walk: {
    seconds: 1.4,
    pose: (t, u) => {
      const s = osc(u, 1); const c = osc(u, 1, 0.25);
      return {
        root: { p: [0.5 * s, -0.4, 0.9 + 0.35 * osc(u, 1, 0.1)], r: [0, 0, 1.4 * c] }, ...neck([4, 1.8 * s, 1.4 * c], [2, 1.1 * s, 1.4 * c], [-2, -1.6 * s, -1.4 * c], [-2, -1.6 * s, -1.4 * c], [-1, 0, -1.8 * c]),
        ...jaw(0), ...eyes(0), ...coil(u, 1.9), ...windy(u, { g: 1.2, c: 1, back: 9 }), ...arms(u, [[0, 'glide']], [0, 0.08 * c, 0.05 * s]), ...claws(6),
      };
    },
  },
  // fidget: one claw raised and drawn slowly across the air, his eyes going with it
  idle_rake: {
    seconds: 3,
    pose: (t, u) => {
      const a = K(u, [[0.06, 0], [0.26, 1], [0.66, 1], [0.92, 0]]); const go = K(u, [[0.28, -1], [0.6, 1]]) * a;
      return {
        ...neck([-2 * a, 0, 0], [-2 * a, 0, 2 * go], [0, 0, 4 * go], [1 * a, 0, 5 * go], [3 * a, 2 * go, 7 * go]), ...jaw(0), ...eyes(0.25 * a), ...coil(u, 1), ...windy(u, { g: 1, c: 1 }),
        ...arm('L', u, [[0, 'guard'], [0.24, 'lift'], [0.34, 'lift'], [0.6, 'sweep'], [0.68, 'sweep'], [0.94, 'guard']]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.1 * a]), ...claws(4 - 10 * a, 4 + 8 * a),
      };
    },
  },
  // fidget: he folds the night round himself with his eyes shut, then opens it, and the shards drift wide
  idle_unfold: {
    seconds: 4,
    pose: (t, u) => {
      const shut = K(u, [[0.02, 0], [0.26, 1], [0.38, 1], [0.58, 0]]); const open = K(u, [[0.4, 0], [0.64, 1], [0.78, 1], [0.98, 0]]);
      return {
        root: { p: [0, 0, 0] }, ...palms(shut), ...nod(-1 * shut - 3 * open, -1 * shut - 4 * open, 4 * shut - 3 * open, 5 * shut - 1 * open, 4 * shut - 1 * open), ...jaw(0), ...eyes(Math.max(smooth((shut - 0.35) / 0.4), 0.2 * open)), ...coil(u, 1 + 0.5 * open), ...windy(u, { g: 1, c: 1, up: 6 * open, back: -3 * shut }),
        ...arms(u, [[0, 'guard'], [0.26, 'orb'], [0.38, 'orb'], [0.64, 'bless'], [0.78, 'bless'], [0.98, 'guard']]), ...claws(4 + 12 * shut - 12 * open),
      };
    },
  },
  // battle / evolution: he rises to his full height and opens everything
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.36, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 5 * u) * k;
      return { root: { p: [0, 0, 0] }, ...neck([4 * g - 4 * k, 0, 0], [5 * g - 5 * k, 0, 0.3 * q], [4 * g - 4 * k, 0, 0.4 * q], [3 * g - 3 * k, 0, 0.5 * q], [5 * g - 5 * k, 0, 0.7 * q]), ...jaw(13 + 16 * k), ...eyes(0.7 * g), ...coil(u, 1.4, 1), ...windy(u, { g: 1.3, c: 2, up: 8 * k }), ...arms(u, [[0, 'guard'], [0.18, 'orb'], [0.38, 'bless'], [0.84, 'bless'], [1, 'guard']]), ...claws(4 + 20 * g - 16 * k) };
    },
  },
  /**
   * Big Bang, the film (3.6 s): he draws everything in, neck, claws, wings and coil, round one point before his chest (`spark`); from 1.45 nothing moves at
   * all; at 1.60 it goes off and throws him open, head back, mouth wide; he rides it out and lets the wings come home.
   */
  signature: {
    seconds: TT, at: KEYS,
    pose: (t, u) => {
      const g = swell(t, 0.06, 1.05, 1.592, 1.625); const deep = swell(t, 0.75, 1.3, 1.592, 1.62); const hit = swell(t, 1.595, 1.655, 2.1, 2.85); const still = swell(t, 1.28, 1.42, 1.6, 1.75);
      const alive = 1 - still; const ride = hit * Math.exp(-Math.max(0, t - 1.66) * 3.6) * Math.sin(Math.max(0, t - 1.66) * 14); const roar = swell(t, 1.595, 1.64, 2.2, 2.6); const q = roar * Math.sin(t * TAU * 10);
      return {
        root: { p: [0, 0.6 * deep + 1.6 * hit, 0], r: [0, 0, 0] },
        ...neck([-3 * g - 2 * deep - 8 * hit + ride, 0, 0], [-4 * g - 2 * deep - 9 * hit + ride, 0, 0.3 * q], [4 * g + 2 * deep - 5 * hit + ride, 0, 0.4 * q], [6 * g + 3 * deep - 5 * hit, 0, 0.5 * q], [5 * g + 3 * deep - 9 * hit + 0.8 * ride, 0, 0.8 * q]), ...palms(swell(t, 0.5, 1.1, 1.592, 1.64)),
        ...jaw(13 * roar + 20 * roar + 1.2 * q), ...eyes(0.35 * g + 0.6 * win(t, 1.3, 1.6, 0.03) * 0 + 0.9 * win(t, 2.78, 2.92, 0.05)),
        ...coil(u, (0.9 + 1.2 * swell(t, 0.1, 0.6, 1.0, 1.35)) * alive + 1.2 * hit, 2), ...windy(u, { g: 0.9 * alive, c: 4, back: 7 * g - 12 * hit, up: 10 * hit - 2 * g }),
        ...arms(t, [[0, 'guard'], [0.35, 'gather'], [0.5, 'gather'], [1.15, 'orb'], [1.595, 'orb'], [1.655, 'burst'], [2.15, 'burst'], [2.7, 'bless'], [3.25, 'guard']], [0, 0, 0.02 * ride]), ...claws(4 - 12 * swell(t, 0.1, 0.35, 0.5, 1.0) + 16 * g - 20 * hit),
      };
    },
  },
});

const own = [
    { name: 'halo', parent: 'neck2', at: J.halo, rot: [-6, 0, 0] }, { name: 'dial', parent: 'halo', at: J.dial },
    ...SIDES.flatMap(([s]) => [{ name: `wing${s}`, parent: 'neck2', at: J[`wing${s}`] }, ...LOOSE.map((n) => ({ name: `${n}${s}`, parent: `wing${s}`, at: J[`${n}${s}`] }))]),
    { name: 'spark', parent: 'neck2', at: J.spark, leaf: true },
  ];

/**
 * Where each piece comes to lie when he falls, his left side (the right one mirrors): the middle of it on the ground, how far it is turned there, the
 * tilt that keeps it from lying dead flat, when it lets go, and how far out it swings on its way down, clear of the coil.
 */
const LIES = {
  wing: { at: [19, 19, 1.15], yaw: -8, tilt: [0, 2], from: 0.2, out: 2 }, shardA: { at: [27.5, 4.5, 0.75], yaw: -34, tilt: [3, -2], from: 0.15, out: 3 }, shardB: { at: [24.5, -6, 0.7], yaw: -74, tilt: [-3, 2], from: 0.11, out: 9 },
  shardC: { at: [31.5, 12.5, 0.7], yaw: 30, tilt: [2, 3], from: 0.08, out: 4 }, shardD: { at: [31.5, -3.5, 0.6], yaw: -50, tilt: [-4, 3], from: 0.05, out: 7 },
};
/** A turn `M`, `k` of the way from no turn at all. */
function part(M, k) {
  const a = Math.acos(Math.max(-1, Math.min(1, (M[0][0] + M[1][1] + M[2][2] - 1) / 2))); if (a < 1e-6) return matR([0, 0, 0]);
  const [x, y, z] = mul([M[2][1] - M[1][2], M[0][2] - M[2][0], M[1][0] - M[0][1]], 1 / (2 * Math.sin(a))); const c = Math.cos(a * k); const s = Math.sin(a * k); const t = 1 - c;
  return [[c + x * x * t, x * y * t - z * s, x * z * t + y * s], [y * x * t + z * s, c + y * y * t, y * z * t - x * s], [z * x * t - y * s, z * y * t + x * s, c + z * z * t]];
}
let frame = null;
/** What floats, falling in the world and not with the neck: every piece goes from where the pose has it to its place in LIES, lands, and gives once. */
function fall(pose, u) {
  frame ??= skeleton(joints()); const memo = {}; const at = (n) => frame.world(pose, n, memo); const out = {}; const now = { neck2: at('neck2') };
  const settle = (name, parent, R0, C, c0, { at: to, tilt: [a, b], yaw, from, out: swing }, m, flat) => {
    const k = Math.min(1, Math.max(0, (u - from) / 0.5)); const w = at(name); const c = add(w.p, mv(w.R, mv(tr(R0), sub(c0, C)))); const T = mm(matR([a, b * m, yaw * m]), flat);
    const side = smooth(k * 1.5); const q = [c[0] + (to[0] * m - c[0]) * side + m * swing * Math.sin(Math.PI * Math.min(1, k * 1.25)), c[1] + (to[1] - c[1]) * side, to[2] + Math.max(0, c[2] - to[2]) * (1 - k * k) + 0.7 * win(u, from + 0.5, from + 0.68, 0.08)];
    const R = mm(part(mm(T, tr(w.R)), smooth(k * 1.15)), w.R); const p = sub(q, mv(R, mv(tr(R0), sub(c0, C)))); const up = now[parent]; const W0 = frame.at.get(parent).W0;
    const rel = mv(tr(W0), sub(C, frame.at.get(parent).at)); const J0 = mm(tr(W0), R0);
    out[name] = { r: euler(mm(tr(J0), mm(tr(up.R), R))), p: mv(tr(J0), sub(mv(tr(up.R), sub(p, up.p)), rel)) }; now[name] = { R, p };
  };
  const I = matR([0, 0, 0]);
  for (const [s, m] of SIDES) for (const q of SHARDS) { const big = q.j === 'wing'; settle(`${q.j}${s}`, big ? 'neck2' : `wing${s}`, I, J[`${q.j}${s}`], plane(m, q).p(mid(q.pts), q.d), LIES[q.j], m, mm(matR([-90, 0, 0]), matR([0, 0, -(SWEEP + (q.fan ?? 0)) * m]))); }
  settle('halo', 'neck2', frame.at.get('halo').W0, J.halo, J.halo, { at: [0, 21, 1.05], yaw: 14, tilt: [2, 1], from: 0.24, out: 0 }, 1, mm(matR([-90, 0, 0]), I));
  return out;
}

const def = makeRig({
  J, clips, joints: own,
  arms: {
    orb: [[0.8, -0.55, -0.15], [-0.42, -0.85, 0.42]], gather: [[1, -0.3, 0.05], [0.5, -0.9, 0.35]], burst: [[0.95, 0.05, 0.6], [0.7, -0.05, 0.9]], bless: [[0.95, -0.3, 0.0], [0.7, -0.65, 0.5]],
    glide: [[0.8, 0.0, -0.55], [0.55, -0.7, -0.15]], lift: [[0.7, -0.5, 0.35], [-0.1, -0.7, 0.9]], sweep: [[1, -0.45, 0.25], [0.95, -0.55, 0.35]],
  },
  jaw: (a) => (a <= 13 ? SHUT : SHUT + (a - 13) * 1.35),
  add: (n, t, u, pose) => { const q = merge(AIR[n](t, u), level(pose)); return n === 'faint' ? { ...q, ...fall(merge(pose, q), u) } : q; },
  wind: (t, n) => { const g = 90 * swell(t, 0.3, 0.8, 1.1, 1.35); const b = 520 * swell(t, 1.6, 1.66, 1.9, 2.3); const k = n.startsWith('whis') ? 1.2 : 0.8; return [k * 0.2 * b * Math.sin(t * 27 + n.length * 3) * (n.endsWith('R') || n.includes('R') ? -1 : 1), k * (b - 0.9 * g), k * 0.45 * b * (0.75 + 0.25 * Math.sin(t * 41 + n.charCodeAt(4)))]; },
});
function joints() { return def.joints; }
export default def;

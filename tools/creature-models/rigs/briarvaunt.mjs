// Briarvaunt's rig: a great forest lion with a stag's crown. The model is a sculpt (sculpt/briarvaunt.mjs) with its own skin weights; this file has
// the skeleton (its pivots) and the clips. All four paws are planted by IK (fourPaws): a clip moves the trunk and says where the feet are. It is heavy and
// slow to move, and what it wears moves after it: the ruff in four parts, the lights hanging in the crown on two joints that stay plumb, the wisp, the star in the
// shield, the plume of a tail in six links, the spirit lights adrift. The jaw opens. It keeps the old fidgets: the shake that sets every light swinging,
// the crown lowered and tossed, the nose at the ground.
import { EYES, J, LEG, TAIL_JOINTS } from '../sculpt/briarvaunt.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { fourPaws } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (axes) => euler([0, 1, 2].map((i) => axes.map((a) => a[i])));
const both2 = (fn) => Object.assign({}, ...SIDES.map((s) => fn(s, s === 'L' ? 1 : -1)));
/** The eyes: 'open' (`blink` 0..1 squashes them, `wide` their size), or the drawn 'shut' / 'happy' line; what is not in use is shrunk away. */
const eyes = (kind = 'open', blink = 0, wide = 1) => { const l = kind !== 'open' ? kind : blink > 0.7 ? 'shut' : null; return both2((s) => ({ [`eye${s}`]: { s: l ? HIDE : [wide, wide, wide * (1 - 0.75 * blink)] }, [`shut${s}`]: { s: l === 'shut' ? 1 : HIDE }, [`happy${s}`]: { s: l === 'happy' ? 1 : HIDE } })); };
const LEGS = Object.keys(LEG); const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...LEGS.flatMap((n) => [{ name: `leg${n}`, parent: 'root', at: LEG[n].hip }, { name: `shin${n}`, parent: `leg${n}`, at: LEG[n].knee }, { name: `foot${n}`, parent: `shin${n}`, at: LEG[n].ankle }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(EYES[s].axes) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], scale: HIDE }, { name: `ear${s}`, parent: 'head', at: J.ear[s] }, { name: `mane${s}`, parent: 'chest', at: J.mane[s] }, { name: `hang${s}`, parent: 'head', at: J.hang[s] }]),
  { name: 'maneT', parent: 'chest', at: J.maneT }, { name: 'maneC', parent: 'chest', at: J.maneC }, { name: 'wisp', parent: 'head', at: J.wisp }, { name: 'core', parent: 'chest', at: J.core },
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })), { name: 'motes', parent: 'root', at: J.motes }, { name: 'motes2', parent: 'root', at: J.motes },
];
const stand0 = fourPaws(LEG, J.body);
/** The trunk always hangs a hair low, so the elbows never lock. */
const stand = (p = [0, 0, 0], r = [0, 0, 0], feet = {}) => stand0([p[0], p[1], p[2] - 0.35], r, feet);
/** Ruff, crown lights, tail and motes: `g` the breeze, `back` streams them, `puff` the ruff on end, `sw` a swing sideways, `lift` the tail, `glow` the star. */
function wild(u, { g = 1, back = 0, puff = 0, sw = 0, lift = 0, wag = 6, n = 2, glow = 0, nod = 0, motes = 1 } = {}) {
  const o = (c, p) => osc(u, c, p);
  return {
    maneL: { r: [back * 0.3 + 1.2 * g * o(n, 0.1), -puff + 1.4 * g * o(n, 0.4), back + 1.8 * g * o(n, 0) + sw * 0.3] }, maneR: { r: [back * 0.3 + 1.2 * g * o(n, 0.6), puff - 1.4 * g * o(n, 0.9), -back - 1.8 * g * o(n, 0.5) + sw * 0.3] }, maneT: { r: [-back * 0.6 - puff * 0.6 + 1.5 * g * o(n, 0.25), sw * 0.4, 0] }, maneC: { r: [back * 0.5 - puff * 0.5 + 1.8 * g * o(n, 0.7), 0, sw * 0.4] },
    hangL: { r: [-nod + 4 * g * o(n, 0.15), sw + 3 * g * o(1, 0.3), 0] }, hangR: { r: [-nod + 4 * g * o(n, 0.45), sw + 3 * g * o(1, 0.7), 0] }, wisp: { r: [-back * 0.6 + 4 * g * o(n, 0.2), 6 * g * o(n, 0.45), 0], s: [1, 1, 1 + 0.06 * o(n * 2, 0.1)] },
    core: { s: 1 + 0.05 * (0.5 + 0.5 * o(2, 0.1)) + glow },
    ...merge(wave(tails, u, { cycles: 1, lag: 0.12, amp: [1.5 * g, wag * 0.5, wag], grow: 0.12 }), Object.fromEntries(tails.map((t, i) => [t, { r: [lift * (i === 0 ? 1 : 0.18), 0, 0] }]))),
    motes: { p: [0.7 * o(1, 0.2), 0.5 * o(1, 0.5), 1.0 * o(1, 0)], r: [0, 0, 5 * o(1, 0.1)], s: motes }, motes2: { p: [-0.6 * o(1, 0.45), 0.4 * o(1, 0.1), 1.0 * o(1, 0.5)], r: [0, 0, -5 * o(1, 0.3)], s: motes },
  };
}
const ears = (l = 0, r = l) => ({ earL: { r: [l, -l * 0.3, 0] }, earR: { r: [r, r * 0.3, 0] } });
const jaw = (o = 0) => ({ jaw: { r: [27 * o, 0, 0] } });

const clips = {
  // standing like a hill: the ribs fill, the head turns slowly, the lights sway in the crown
  idle: {
    seconds: 5,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.26, 13], [0.46, 13], [0.6, -12], [0.82, -12], [0.95, 0]]);
      return { ...stand([0.4 * osc(u, 1), 0.15 * osc(u, 1, 0.25), -0.15 * br], [0.4 * osc(u, 1, 0.2), 0.6 * osc(u, 1), 0]), body: { r: [0, 0, 1 * osc(u, 1, 0.1)] }, chest: { r: [-0.7 * osc(u, 2, 0.1), 0, look * 0.12], s: [1 + 0.014 * br, 1, 1 + 0.018 * br] }, head: { r: [1.2 * osc(u, 2, 0.35), look * 0.12, look] }, ...jaw(0.02 + 0.02 * br), ...eyes('open', blinks(u, [[0.19, 0.22], [0.52, 0.55], [0.88, 0.91]])), ...ears(-10 * win(u, 0.62, 0.68, 0.02), -10 * win(u, 0.3, 0.36, 0.02)), ...wild(u, { sw: 2 * osc(u, 1, -0.1) }) };
    },
  },

  // a heavy, rolling pace, the head low and level, the plume swaying
  walk: {
    seconds: 1,
    pose: (t, u) => {
      const foot = (n) => {
        const F = n[0] === 'F'; const v = (((u + { FL: 0, BR: 0.06, FR: 0.5, BL: 0.56 }[n]) % 1) + 1) % 1; const down = 0.58; const A = 3.8; const y0 = -({ FL: -0.9, FR: 0.9, BL: 0.9, BR: -0.9 }[n]); const x = -Math.sign(LEG[n].hip[0]) * 0.8;
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.6 * smooth((q - 0.78) / 0.22)], r: [-6 * smooth(1 - q / 0.16) + 20 * smooth((q - 0.74) / 0.26), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x, y0 + A * (1 - 2 * smooth(q)), 0.6 * (1 - q) + (F ? 2.4 : 1.9) * Math.sin(Math.PI * q)], r: [K(q, [[0, 20], [0.35, F ? 40 : 26], [0.8, -4], [1, -6]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return { ...stand([0.4 * s, 0, -0.7 + 0.35 * osc(u, 2, 0.05)], [0.6 * osc(u, 2, 0.3), 1.8 * s, 0], Object.fromEntries(LEGS.map((n) => [n, foot(n)]))), body: { r: [0, 0, 2.5 * s] }, chest: { r: [1.2 * osc(u, 2, 0.2), 0, -4 * s] }, head: { r: [2 + 1.8 * osc(u, 2, 0.35), 0, 2 * s] }, ...jaw(0.05), ...eyes(), ...ears(-5 + 2 * osc(u, 2)), ...wild(u, { g: 1.4, back: 5, sw: 3 * osc(u, 1, 0.05), lift: 4, wag: 7, nod: 3 }) };
    },
  },

  // fidget: the great head comes round and down to you, unhurried
  idle_look: {
    seconds: 3,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.2, 1], [0.76, 1], [0.95, 0]]); return { ...stand([0.8 * on, -0.3 * on, -0.4 * on], [1.2 * on, 0, 2 * on]), body: { r: [0, 0, 3 * on] }, chest: { r: [2 * on, 0, 8 * on], s: [1 + 0.01 * osc(u, 2), 1, 1] }, head: { r: [5 * on, 7 * on, 19 * on] }, ...jaw(0.04), ...eyes('open', blinks(u, [[0.34, 0.38], [0.62, 0.66]])), ...ears(-4 * on, 6 * on), ...wild(u, { sw: -7 * on + 2 * osc(u, 2) * on, wag: 8, nod: 5 * on }) }; },
  },

  // fidget: a shake from nose to tail; every light in the crown swings
  idle_shake: {
    seconds: 2.4,
    pose: (t, u) => { const on = win(u, 0.1, 0.74, 0.1); const w = (d) => osc(u, 12, -d) * on; return { ...stand([0.3 * w(0.05), 0, -0.6 * on], [1 * on, 2 * w(0.12), 0]), body: { r: [0, 1.5 * w(0.2), 3 * w(0.2)] }, chest: { r: [1 * on, 3 * w(0.1), 5 * w(0.1)] }, head: { r: [6 * on, 9 * w(0), 13 * w(0)] }, ...jaw(0.1 * on), ...eyes(on > 0.4 ? 'shut' : 'open', blinks(u, [[0.86, 0.9]])), ...ears(-14 * on), ...wild(u, { sw: 20 * osc(u, 12, -0.18) * on, puff: 9 * on, wag: 9, g: 1 + on, nod: 6 * on, glow: 0.05 * on }) }; },
  },

  // fidget: lowers the crown as if to show you the lights in it, then tosses it up; they flare
  idle_antlers: {
    seconds: 2.8,
    pose: (t, u) => { const d = win(u, 0.05, 0.52, 0.16); const up = win(u, 0.5, 0.9, 0.1); return { ...stand([0, -0.4 * d + 0.5 * up, -0.9 * d], [3 * d - 2 * up, 0, 0]), chest: { r: [4 * d - 3 * up, 0, 4 * osc(u, 2) * d] }, head: { r: [17 * d - 14 * up, 0, 6 * osc(u, 2, 0.05) * d] }, ...jaw(0.4 * up), ...eyes('open', 0.5 * d), ...ears(-10 * d - 6 * up), ...wild(u, { puff: 9 * up, nod: 17 * d - 14 * up, sw: 6 * osc(u, 3) * up, lift: 10 * up, wag: 7, glow: 0.25 * up, motes: 1 + 0.25 * up }) }; },
  },

  // fidget: nose to the ground, reading who went by
  idle_sniff: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.22, 1], [0.74, 1], [0.95, 0]]); const sn = Math.max(0, osc(u, 9)) * on; return { ...stand([0.5 * osc(u, 1) * on, -0.6 * on, -2.6 * on], [9 * on, 0, 0], { FL: { p: [0, -1.6 * on, 0] } }), chest: { r: [13 * on, 0, 6 * osc(u, 1) * on] }, head: { r: [23 * on - 2 * sn, 0, 9 * osc(u, 1, 0.05) * on] }, ...jaw(0.03), ...eyes('open', 0.35 * on), ...ears(4 * on), ...wild(u, { nod: 44 * on, wag: 9, lift: 5 * on, sw: 3 * osc(u, 1) * on }) }; },
  },

  // battle: sinks on its haunches, crown lowered, the ruff on end
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return { ...stand([0, 2.2 * w, -1.7 * w], [4 * w, 0, 0]), chest: { r: [3 * w, 0, 0] }, head: { r: [7 * w, 0, 0] }, ...jaw(0.12 * w), ...eyes('open', 0.35 * w), ...ears(-16 * w), ...wild(u, { g: 0.4, n: 1, puff: 9 * w, back: -4 * w, wag: 2, lift: 8 * w, nod: 13 * w, glow: 0.2 * w }) }; },
  },

  // battle: the charge: up off the forelegs and down with all its weight, crown first; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.22, 0]]); const air = K(u, [[0.04, 0], [0.22, 1], [0.42, 0]]); const hit = K(u, [[0.12, 0], [0.38, 1], [0.62, 1], [1, 0]]); const fp = (d) => ({ p: [0, -3.8 * hit, 3.6 * air + d], r: [-20 * air, 0, 0] });
      return { ...stand([0, 2.2 * pre - 3.0 * hit, -1.7 * pre + 1.6 * air - 0.9 * hit], [4 * pre - 9 * air + 5 * hit, 0, 0], { FL: fp(0), FR: fp(0.5 * air) }), chest: { r: [3 * pre + 3 * hit, 0, 0] }, head: { r: [7 * pre - 12 * air + 8 * hit, 0, 0] }, ...jaw(0.12 * pre + 1.0 * K(u, [[0.05, 0], [0.26, 1], [0.5, 0.6], [1, 0]])), ...eyes('open', 0.25), ...ears(-18), ...wild(u, { g: 0.6, n: 1, puff: 9 * pre, back: 12 * hit, wag: 3, lift: 8, nod: 8 * hit, sw: 0, glow: 0.3 * hit }) };
    },
  },

  // battle: hit: the head is thrown up, it gives ground on all fours
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stand([0.4 * sh, 1.7 * k, -1.0 * k], [-3 * k, 2 * sh, 2 * sh]), chest: { r: [-4 * k, 0, 3 * sh] }, head: { r: [-10 * k, 6 * sh, 6 * sh + 5 * k] }, ...jaw(0.75 * k), ...eyes(u > 0.05 ? 'shut' : 'open'), ...ears(-22 * k), ...wild(u, { g: 1.2, puff: 8 * k, back: -6 * k, sw: 12 * sh, wag: 4, lift: -5 * k, nod: -10 * k, glow: -0.3 * k }) }; },
  },

  // battle: a flinch behind its own crown
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stand([0, 1.2 * k, -0.9 * k], [1 * k, 0, 0]), chest: { r: [2 * k, 0, 0] }, head: { r: [9 * k, 0, 6 * k] }, ...jaw(0), ...eyes('open', 0.95 * k), ...ears(-14 * k), ...wild(u, { g: 0.6, n: 1, puff: 6 * k, back: -3 * k, wag: 2, nod: 9 * k, glow: -0.1 * k }) }; },
  },

  // battle: knocked out: the forelegs fold, then the rest; the crown sinks, the lights go dim
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.55); const e = smooth((u - 0.3) / 0.5); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const f = (n) => ({ p: [Math.sign(LEG[n].hip[0]) * 1.8 * d, n[0] === 'F' ? -2.4 * d : 1.2 * e, 0], r: [0, 0, Math.sign(LEG[n].hip[0]) * 12 * d] });
      return { ...stand([0.5 * sway, 0.8 * jolt, -4.4 * d - 1.2 * e], [-3 * jolt + 6 * d - 4 * e, 2 * sway - 3 * e, 0], Object.fromEntries(LEGS.map((n) => [n, f(n)]))), chest: { r: [-3 * jolt + 3 * d, 0, 2 * sway] }, head: { r: [-9 * jolt + 13 * d, 9 * d + 4 * sway, -6 * d] }, ...jaw(0.6 * jolt + 0.15 * d), ...eyes(u > 0.05 ? 'shut' : 'open'), ...ears(-10 * jolt + 14 * d), ...wild(u, { g: 1 - 0.9 * d, puff: 5 * jolt - 3 * d, sw: 5 * sway - 5 * d, wag: 5 * (1 - d), lift: 10 * d, nod: 16 * d, glow: -0.55 * d, motes: 1 - 0.65 * d }), maneC: { r: [-12 * d, 0, 0] } };
    },
  },

  // battle / evolution: it rears, roaring, the whole crown alight
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.24, 0.1); const k = K(u, [[0.14, 0], [0.36, 1], [0.76, 1], [0.98, 0]]); const tr = Math.sin(TAU * 6 * u) * k; const fp = (o) => ({ p: [0.4 * o * k, -1.4 * k, 7.8 * k + 0.6 * o * tr], r: [34 * k, 0, 0] });
      return { ...stand([0, 1.8 * k, -1.4 * g + 1.1 * k], [3 * g - 21 * k, 0, 0], { FL: fp(1), FR: fp(-1) }), chest: { r: [2 * g - 2 * k, 0, 0.6 * tr] }, head: { r: [6 * g + 7 * k, 0, 1.2 * tr] }, ...jaw(0.95 * k), ...eyes('open', 0.3 * g), ...ears(-10 * k), ...wild(u, { g: 1.2, puff: 11 * k, wag: 8, lift: 12 * k, nod: -12 * k, sw: 5 * tr, glow: 0.35 * k, motes: 1 + 0.4 * k }) };
    },
  },

  // sent out: it lands like a felled tree and rises, shaking its ruff
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.5); const over = win(u, 0.55, 0.98, 0.16); return { ...stand([0, -0.3 * c, -3.4 * c + 0.3 * over], [2 * c - 2 * over, 0, 0]), chest: { r: [3 * c - 2 * over, 0, 0] }, head: { r: [8 * c - 7 * over, 0, 0] }, ...jaw(0.35 * over), ...eyes(u < 0.24 ? 'shut' : 'open'), ...ears(-10 * c), ...wild(u, { g: 0.8, n: 1, puff: 9 * c, wag: 4, lift: 9 * c, nod: 11 * c - 9 * over, glow: -0.5 * c + 0.25 * over, motes: 1 - 0.6 * c }) }; },
  },

  // recalled: a stately bow of the crown, one foreleg out
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = smooth(u / 0.7); return { ...stand([0, 0.6 * k, -1.2 * k], [5 * k, 0, 0], { FL: { p: [0, -1.6 * k, 0] } }), chest: { r: [3 * k, 0, 0] }, head: { r: [9 * k, 0, 0] }, ...jaw(0), ...eyes(k > 0.6 ? 'shut' : 'open'), ...ears(-6 * k), ...wild(u, { g: 0.6, wag: 4, lift: 5 * k, nod: 15 * k }) }; },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

// Starwhim's rig: a deer of evening sky, light as a breath. The model is a sculpt (sculpt/starwhim.mjs) with its own skin weights; this file has
// the skeleton (its pivots) and the clips. All four legs are planted by IK (fourPaws), the last bone the long foot from wrist or hock to hoof: `step`
// says where the hoof is and how the foot leans, and puts the joint above it. The neck bends in two; the mane streams back in three links as if there
// were always a wind, the curls by the face hang; sparkles drift on two joints, the stars it kicks up lie behind on one. The jaw opens. It keeps its
// fidgets: it rears and paws the air, and it stands gazing up at the stars.
import { EYES, J, LEG } from '../sculpt/starwhim.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { fourPaws } from './lib/kit.mjs';
import { add, euler, matR, mm, mv, sub, tr } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (axes) => euler([0, 1, 2].map((i) => axes.map((a) => a[i])));
const both2 = (fn) => Object.assign({}, ...SIDES.map((s) => fn(s, s === 'L' ? 1 : -1)));
/** The eyes: 'open' (`blink` 0..1 squashes them, `wide` their size), or the drawn 'shut' / 'happy' line; what is not in use is shrunk away. */
const eyes = (kind = 'open', blink = 0, wide = 1) => { const l = kind !== 'open' ? kind : blink > 0.7 ? 'shut' : null; return both2((s) => ({ [`eye${s}`]: { s: l ? HIDE : [wide, wide, wide * (1 - 0.75 * blink)] }, [`shut${s}`]: { s: l === 'shut' ? 1 : HIDE }, [`happy${s}`]: { s: l === 'happy' ? 1 : HIDE } })); };
const LEGS = Object.keys(LEG); const DEG = Math.PI / 180;
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...LEGS.flatMap((n) => [{ name: `leg${n}`, parent: 'root', at: LEG[n].hip }, { name: `shin${n}`, parent: `leg${n}`, at: LEG[n].knee }, { name: `foot${n}`, parent: `shin${n}`, at: LEG[n].ankle }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'neck', parent: 'chest', at: J.neck }, { name: 'head', parent: 'neck', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(EYES[s].axes) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], scale: HIDE }, { name: `ear${s}`, parent: 'head', at: J.ear[s] }, { name: `curl${s}`, parent: 'head', at: J[`curl${s}`] }]),
  { name: 'mane1', parent: 'neck', at: J.mane1 }, { name: 'mane2', parent: 'mane1', at: J.mane2 }, { name: 'mane3', parent: 'mane2', at: J.mane3 }, { name: 'tail', parent: 'body', at: J.tail }, { name: 'skyA', parent: 'root', at: J.skyA }, { name: 'skyB', parent: 'root', at: J.skyB }, { name: 'trail', parent: 'root', at: J.trail },
];
const stand0 = fourPaws(LEG, J.body);
/** A hoof moved by `p`, its long foot leaning back by `a` degrees: the goal for the joint at its top. */
const step = (n, p = [0, 0, 0], a = 0) => { const H = LEG[n].ankle[2]; return { p: [p[0], p[1] - H * Math.sin(a * DEG), p[2] - H * (1 - Math.cos(a * DEG))], r: [a, 0, 0] }; };
const stand = (p = [0, 0, 0], r = [0, 0, 0], feet = {}) => stand0([p[0], p[1], p[2] - 0.3], r, feet);
/** The wind: mane, curls, tail and stars. `back` streams the mane, `up` lifts it, `g` its strength, `sw` a swing to its left, `n` waves a clip. */
function wind(u, { back = 0, up = 0, g = 1, sw = 0, n = 2, tail = 0, tw = 1, wake = 1 } = {}) {
  const o = (c, p) => osc(u, c, p); const S = (x) => Math.max(1e-3, x);
  return {
    mane1: { r: [up * 0.6 - back * 0.3 + 1.8 * g * o(n, 0.2), 0, -sw * 0.5 + 2 * g * o(n, 0)] }, mane2: { r: [up * 0.8 + 3.4 * g * o(n, 0.02), 0, -sw * 0.8 + 3.2 * g * o(n, -0.16)] }, mane3: { r: [up + 5.5 * g * o(n, -0.16), 0, -sw + 5 * g * o(n, -0.32)] },
    curlL: { r: [back * 0.7 + 3 * g * o(n, 0.3), -sw * 0.3 + 2.5 * g * o(n, 0.1), 0] }, curlR: { r: [back * 0.7 + 3 * g * o(n, 0.7), -sw * 0.3 + 2.5 * g * o(n, 0.5), 0] }, tail: { r: [tail + 4 * g * o(n, 0.4), 0, 9 * g * o(n, 0.1)] },
    skyA: { p: [0.5 * o(1, 0.1), 0, 0.9 * o(1, 0)], r: [0, 0, 4 * o(1, 0.2)], s: S(tw * (1 + 0.02 * o(2, 0.1))) }, skyB: { p: [-0.5 * o(1, 0.3), 0, 0.9 * o(1, 0.5)], r: [0, 0, -4 * o(1, 0.6)], s: S(tw * (1 + 0.02 * o(2, 0.6))) }, trail: { p: [0, 0, 0.4 * o(1, 0.25) + 0.4], r: [0, 0, 3 * o(1, 0)], s: S(wake) },
  };
}
/** Sparkles and wake belong to the air, not to the deer: whatever the root does under a pose is taken back out of them. */
function free(pose) {
  const { p = [0, 0, 0], r = [0, 0, 0] } = pose.root ?? {}; const back = tr(matR(r));
  for (const n of ['skyA', 'skyB', 'trail']) { const q = pose[n]; q.p = sub(mv(back, sub(add(J[n], q.p), p)), J[n]); q.r = euler(mm(back, matR(q.r))); }
  return pose;
}
const ears = (l = 0, r = l) => ({ earL: { r: [0, l, 0.4 * l] }, earR: { r: [0, -r, -0.4 * r] } });
const jaw = (o = 0) => ({ jaw: { r: [20 * o, 0, 0] } });

const clips = {
  // quite still but for its breath and the wind in its mane; the head turns, an ear turns after
  idle: {
    seconds: 5,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.24, 15], [0.46, 15], [0.58, -13], [0.8, -13], [0.93, 0]]);
      return { ...stand([0.35 * osc(u, 1), 0.1 * osc(u, 1, 0.25), -0.1 * br], [0.3 * osc(u, 1, 0.2), 0.5 * osc(u, 1), 0]), chest: { r: [-0.6 * osc(u, 2, 0.1), 0, look * 0.08], s: [1 + 0.014 * br, 1, 1 + 0.016 * br] }, neck: { r: [1.0 * osc(u, 2, 0.25), look * 0.08, look * 0.35] }, head: { r: [1.0 * osc(u, 2, 0.4), look * 0.15, look * 0.62] }, ...jaw(0), ...eyes('open', blinks(u, [[0.16, 0.2], [0.5, 0.54], [0.84, 0.88]])), ...ears(16 * win(u, 0.3, 0.36, 0.02) + 2 * br, 16 * win(u, 0.64, 0.7, 0.02) + 2 * br), ...wind(u) };
    },
  },

  // a dancing trot, knees high, hardly touching the ground
  walk: {
    seconds: 0.76,
    pose: (t, u) => {
      const foot = (n) => {
        const F = n[0] === 'F'; const v = (((u + (n === 'FL' || n === 'BR' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.5; const A = 4.0; const y0 = -({ FL: -0.8, FR: 0.8, BL: 0.8, BR: -0.7 }[n]); const x = -Math.sign(LEG[n].hip[0]) * 0.8;
        if (v < down) { const q = v / down; return step(n, [x, y0 + A * (2 * q - 1), 0], mix(-13, F ? 17 : 14, q)); }
        const q = (v - down) / (1 - down); return step(n, [x, y0 + A * (1 - 2 * smooth(q)) - (F ? 0.8 : 0) * Math.sin(Math.PI * q), (F ? 3.6 : 2.6) * Math.sin(Math.PI * q)], K(q, [[0, F ? 17 : 14], [0.4, F ? 58 : 44], [0.85, -8], [1, -13]]));
      };
      const s = osc(u, 1, 0.22);
      return { ...stand([0.2 * s, 0, 0.1 + 0.55 * osc(u, 2, 0.05)], [0.8 * osc(u, 2, 0.3), 1.0 * s, 0], Object.fromEntries(LEGS.map((n) => [n, foot(n)]))), chest: { r: [1 * osc(u, 2, 0.2), 0, -2 * s] }, neck: { r: [2 + 2.4 * osc(u, 2, 0.35), 0, 1 * s] }, head: { r: [1 - 2 * osc(u, 2, 0.3), 0, 1 * s] }, ...jaw(0), ...eyes(), ...ears(6 + 3 * osc(u, 2)), ...wind(u, { back: 6, up: 5, g: 1.4, tail: 14, wake: 1.05 }) };
    },
  },

  // fidget: something in the grass; it lowers its head to you, ears forward
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.2, 1], [0.76, 1], [0.95, 0]]); return { ...stand([0.6 * on, -0.4 * on, -0.5 * on], [1.5 * on, 0, 1.5 * on]), body: { r: [0, 0, 2 * on] }, chest: { r: [2 * on, 0, 5 * on] }, neck: { r: [11 * on, 0, 11 * on] }, head: { r: [-6 * on, 8 * on, 13 * on] }, ...jaw(0), ...eyes('open', blinks(u, [[0.4, 0.44], [0.62, 0.66]]), 1 + 0.05 * on), ...ears(-10 * on, -16 * on), ...wind(u, { sw: 5 * on, up: 4 * on }) }; },
  },

  // fidget: up on its hind legs, forehooves treading the air, stars scattering
  idle_rear: {
    seconds: 2.4,
    pose: (t, u) => {
      const g = win(u, 0.02, 0.24, 0.1); const k = K(u, [[0.16, 0], [0.34, 1], [0.66, 1], [0.86, 0]]); const pw = osc(u, 4) * k; const fp = (o, n) => step(n, [0, -1.6 * k, 11.5 * k + 2.0 * o * pw], 46 * k + 16 * o * pw);
      return { ...stand([0, 2.2 * k - 0.2 * g, -0.9 * g + 1.9 * k], [2 * g - 25 * k, 0, 0], { FL: fp(1, 'FL'), FR: fp(-1, 'FR') }), chest: { r: [1 * g - 3 * k, 0, 0] }, neck: { r: [6 * g + 5 * k, 0, 0] }, head: { r: [3 * g + 9 * k, 0, 3 * pw] }, ...jaw(0.5 * k), ...eyes('open'), ...ears(-8 * k), ...wind(u, { up: -8 * k, g: 1.5, n: 3, tail: 20 * k, tw: 1 + 0.12 * k, wake: 1 + 0.2 * k }) };
    },
  },

  // fidget: it lifts its head and gazes at the sky, and the sparkles come nearer
  idle_stargaze: {
    seconds: 3.4,
    pose: (t, u) => { const on = K(u, [[0.02, 0], [0.24, 1], [0.76, 1], [0.97, 0]]); return { ...stand([0, 0.3 * on, 0.1 * on], [-1.5 * on, 0, 0]), chest: { r: [-2 * on, 0, 0], s: [1 + 0.015 * osc(u, 2), 1, 1] }, neck: { r: [-9 * on, 0, 5 * osc(u, 1) * on] }, head: { r: [-13 * on, 5 * on, 6 * osc(u, 1, -0.05) * on] }, ...jaw(0), ...eyes('open', blinks(u, [[0.42, 0.52]])), ...ears(8 * osc(u, 2) * on), ...wind(u, { up: 6 * on, tw: 1 - 0.1 * on, g: 0.8 }) }; },
  },

  // battle: gathers itself, antlers lowered
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return { ...stand([0, 2.2 * w, -1.7 * w], [3 * w, 0, 0]), chest: { r: [2 * w, 0, 0] }, neck: { r: [9 * w, 0, 0] }, head: { r: [7 * w, 0, 0] }, ...jaw(0), ...eyes('open', 0.35 * w), ...ears(16 * w), ...wind(u, { g: 0.5, n: 1, back: -4 * w, up: -4 * w, tail: 10 * w, tw: 1 + 0.06 * w }) }; },
  },

  // battle: a leap with the two moons before it; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.2, 0]]); const air = K(u, [[0.04, 0], [0.22, 1], [0.44, 0]]); const hit = K(u, [[0.1, 0], [0.38, 1], [0.62, 1], [1, 0]]); const fp = (n, d) => step(n, [0, -4.4 * hit, 4.6 * air + d], 46 * air - 14 * hit * (1 - air)); const bp = (n) => step(n, [0, -1.0 * hit, 0.6 * air], 22 * air);
      return { ...stand([0, 2.2 * pre - 3.4 * hit, -1.7 * pre + 1.9 * air - 0.9 * hit], [3 * pre - 9 * air + 6 * hit, 0, 0], { FL: fp('FL', 0), FR: fp('FR', 0.8 * air), BL: bp('BL'), BR: bp('BR') }), chest: { r: [2 * pre + 2 * hit, 0, 0] }, neck: { r: [9 * pre - 6 * air + 13 * hit, 0, 0] }, head: { r: [7 * pre + 12 * hit, 0, 0] }, ...jaw(0.3 * hit), ...eyes('open', 0.3), ...ears(18), ...wind(u, { g: 0.7, n: 1, back: 12 * hit, up: 6 * hit - 4 * pre, tail: 16, tw: 1 + 0.12 * hit, wake: 1 + 0.25 * hit }) };
    },
  },

  // battle: hit: head thrown up, hooves scrambling
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stand([0.4 * sh, 1.8 * k, -0.9 * k], [-4 * k, 2 * sh, 2 * sh]), chest: { r: [-3 * k, 0, 3 * sh] }, neck: { r: [-10 * k, 3 * sh, 4 * sh + 5 * k] }, head: { r: [-3 * k, 6 * sh, 6 * sh] }, ...jaw(0.9 * k), ...eyes(u > 0.05 ? 'shut' : 'open'), ...ears(24 * k), ...wind(u, { g: 1.6, n: 3, back: -8 * k, up: 8 * k, sw: 8 * sh, tail: -8 * k, tw: 1 + 0.15 * k }) }; },
  },

  // battle: a smaller blow: it shies
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stand([0.5 * k, 1.4 * k, -0.8 * k], [0, 0, 2 * k]), chest: { r: [0, 0, 3 * k] }, neck: { r: [-2 * k, 0, 10 * k] }, head: { r: [6 * k, 0, 8 * k] }, ...jaw(0), ...eyes('open', 0.95 * k), ...ears(18 * k), ...wind(u, { g: 0.8, n: 1, back: -4 * k, sw: 5 * k }) }; },
  },

  // battle: knocked out: it folds its legs like a fawn and lays its head low; the stars go out
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.55); const e = smooth((u - 0.28) / 0.5); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const f = (n) => (n[0] === 'F' ? { p: [Math.sign(LEG[n].hip[0]) * 0.8 * d, -1.8 * d, -(LEG[n].ankle[2] - 1.5) * d + 1.8 * Math.sin(Math.PI * d)], r: [80 * d, 0, 0] } : { p: [Math.sign(LEG[n].hip[0]) * 1.4 * e, -0.8 * e, -(LEG[n].ankle[2] - 2.0) * e + 1.4 * Math.sin(Math.PI * e)], r: [-76 * e, 0, 0] });
      return { ...stand([0.5 * sway, 1.0 * jolt + 0.4 * d, -6.2 * d - 1.6 * e], [-3 * jolt + 6 * d - 5 * e, 2 * sway - 3 * e, 0], Object.fromEntries(LEGS.map((n) => [n, f(n)]))), chest: { r: [-2 * jolt + 2 * d, 0, 2 * sway] }, neck: { r: [-7 * jolt + 15 * d, 5 * d, 4 * sway + 5 * d] }, head: { r: [-3 * jolt + 6 * d, 10 * d, 3 * sway] }, ...jaw(0.6 * jolt), ...eyes(u > 0.05 ? 'shut' : 'open'), ...ears(12 * jolt + 22 * d), ...wind(u, { g: 1 - 0.85 * d, up: 6 * jolt + 2 * d, tail: 4 * d, tw: 1 - 0.98 * d, wake: 1 - 0.98 * d }) };
    },
  },

  // battle / evolution: a bound straight up, all four hooves off the ground, mane flying
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1); const h = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.64))); const ld = win(u, 0.8, 1, 0.09); const fp = (n, o) => step(n, [0, (n[0] === 'F' ? -1.2 : 1.4) * h, (5.6 + 0.6 * o) * h], (n[0] === 'F' ? 62 : 30) * h);
      return { ...stand([0, 0, -1.6 * g + 5.2 * h - 0.9 * ld], [2 * g - 7 * h + 3 * ld, 0, 0], { FL: fp('FL', 1), FR: fp('FR', -1), BL: fp('BL', 0), BR: fp('BR', 1) }), chest: { r: [1 * g - 2 * h, 0, 0] }, neck: { r: [6 * g - 4 * h, 0, 5 * osc(u, 2) * h] }, head: { r: [4 * g - 4 * h, 0, 5 * osc(u, 2, -0.05) * h] }, ...jaw(0.5 * h), ...eyes('happy'), ...ears(-8 * h + 6 * g), ...wind(u, { g: 1.5, up: 12 * h - 6 * g, back: -6 * h, tail: 26 * h, tw: 1 + 0.18 * h, wake: 1 + 0.4 * h }) };
    },
  },

  // sent out: it alights, bows to the landing and lifts its crown
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.18) / 0.5); const over = win(u, 0.55, 0.98, 0.16); return { ...stand([0, -0.2 * c, -3.0 * c + 0.3 * over], [2 * c - 2 * over, 0, 0]), chest: { r: [2 * c - 1 * over, 0, 0] }, neck: { r: [13 * c - 6 * over, 0, 0] }, head: { r: [8 * c - 5 * over, 0, 0] }, ...jaw(0.2 * over), ...eyes(u < 0.24 ? 'shut' : 'open'), ...ears(16 * c - 6 * over), ...wind(u, { g: 1, n: 1, up: 13 * c, back: -5 * c, tail: 16 * c, tw: 1 - 0.7 * c + 0.1 * over, wake: 1 + 0.2 * c }) }; },
  },

  // recalled: a curtsey, one foreleg stretched
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = smooth(u / 0.7); return { ...stand([0, 0.8 * k, -1.6 * k], [6 * k, 0, 0], { FL: step('FL', [0, -2.6 * k, 0], -16 * k), FR: step('FR', [0, 0.8 * k, 0], 14 * k) }), chest: { r: [2 * k, 0, 0] }, neck: { r: [9 * k, 0, 0] }, head: { r: [6 * k, 0, 0] }, ...jaw(0), ...eyes(k > 0.6 ? 'shut' : 'open'), ...ears(8 * k), ...wind(u, { g: 0.8, tail: 8 * k }) }; },
  },
};
function mix(a, b, t) { return a + (b - a) * t; }

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => free(merge(c.pose(t, u))) }])) });

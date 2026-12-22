// Abyssrake's rig: the abyssal serpent, reared up out of its own loops. The model is a sculpt (sculpt/abyssrake.mjs) with its own skin weights;
// the pivots come from there. The loops lie on the ground (root) with a slow swell running through them, the neck rises out of them in four
// links (spine1..3, neck) that strike like a snake's, the rest of the body is a chain of eight. The jaw hangs open whenever it looks at anyone.
import { EYES, J, SPINE, TAIL_JOINTS } from '../sculpt/abyssrake.mjs';
import { eyeJoints, eyes } from './budwing.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const joints = [
  { name: 'root', at: J.root },
  ...SPINE.map((n, i) => ({ name: n, parent: i ? SPINE[i - 1] : 'root', at: J[n] })),
  { name: 'head', parent: 'neck', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES, false),
  ...SIDES.map((s) => ({ name: `frill${s}`, parent: 'head', at: J.frill[s] })),
  { name: 'fin1', parent: 'neck', at: J.fin1 }, { name: 'fin2', parent: 'spine2', at: J.fin2 },
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'root', at: J.tail[i] })),
];

/** The upright neck: a lean shared over the lower links (rx > 0 forward), `curl` drawing the upper ones back into the S, a swell running up it. */
function rear(u, { lean = 0, curl = 0, tilt = 0, twist = 0, sway = 0, roll = 0, cycles = 1, lag = 0.14 } = {}) {
  return Object.fromEntries(SPINE.map((n, i) => [n, { r: [lean / 4 + curl * [0.22, 0.22, -0.04, -0.4][i], tilt / 4 + roll * osc(u, cycles, -lag * i), twist / 4 + sway * osc(u, cycles, -lag * i)] }]));
}
/** The loops: they hardly move where they lie; the last links stir. */
const coil = (u, { amp = 1, cycles = 1, lag = 0.09, lift = 0 } = {}) => merge(wave(tails, u, { cycles, lag, amp: [0.2 * amp, 0.35 * amp, 0.5 * amp], grow: 0.4 }), Object.fromEntries(tails.slice(5).map((n, i) => [n, { r: [0, lift * (0.4 + 0.3 * i), 0] }])));
/** Fin and frills: `flare` spreads them, `back` streams the fin behind, `z` a shiver. */
const fins = (u, { g = 1, c = 2, flare = 0, back = 0, z = 0 } = {}) => {
  const sh = z * Math.sin(TAU * 13 * u);
  return {
    fin1: { r: [1.8 * g * osc(u, c, 0.05) - back + 0.4 * flare, 2.6 * g * osc(u, c, 0.3) + sh, 0], s: 1 + 0.007 * flare }, fin2: { r: [2.2 * g * osc(u, c, -0.12) - 0.7 * back, 3 * g * osc(u, c, 0.12) + sh, 0], s: 1 + 0.007 * flare },
    frillL: { r: [0, -flare - 2.4 * g * osc(u, c, 0.2) + 2 * sh, -0.7 * flare], s: 1 + 0.01 * flare }, frillR: { r: [0, flare + 2.4 * g * osc(u, c, 0.2) + 2 * sh, 0.7 * flare], s: 1 + 0.01 * flare },
  };
};
const jaw = (a) => ({ jaw: { r: [a, 0, 0] } });
const head = (x, y = 0, z = 0) => ({ head: { r: [x, y, z] } });
const breath = (u, k = 0.012) => ({ spine2: { s: [1 + k * osc(u, 2), 1 + 1.4 * k * osc(u, 2), 1] } });

const clips = {
  // it hangs there swaying, the jaw a hand's width open, watching one way and then the other
  idle: {
    seconds: 4.4,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.14, 0], [0.26, 15], [0.46, 15], [0.59, -13], [0.8, -13], [0.93, 0]]);
      return merge(rear(u, { lean: 1.5 * osc(u, 2, 0.1), curl: 3 * osc(u, 2, 0.2), sway: 1.5, roll: 1.3 }), breath(u), coil(u, { amp: 1.4 }), fins(u), head(2 * osc(u, 2, 0.45) - 3, look * 0.25, look), jaw(11 + 3 * osc(u, 2, 0.5)), eyes('open', blinks(u, [[0.34, 0.37], [0.85, 0.88]])));
    },
  },
  // slithering: the wave runs from the loops up to the nape, the head stays level
  walk: {
    seconds: 1,
    pose: (t, u) => merge({ root: { p: [0.8 * osc(u, 1, 0.1), 0, 0.2 + 0.2 * osc(u, 2)], r: [0, 0, 2.4 * osc(u, 1, 0.2)] } }, rear(u, { lean: 12, curl: 5, sway: 4.4, roll: 3, lag: 0.13 }), coil(u, { amp: 2.6, lag: 0.12 }), fins(u, { g: 1.6, back: 7 }), head(-13 + 1.5 * osc(u, 2), -3 * osc(u, 1, -0.4), -11 * osc(u, 1, -0.32)), jaw(8), eyes('open', 0.1)),
  },
  // fidget: something moved: the neck draws back, the frills stand up, the head comes round after it
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => {
      const a = K(u, [[0, 0], [0.16, 1], [0.44, 1], [0.6, -0.8], [0.8, -0.8], [0.96, 0]]); const on = win(u, 0.02, 0.96, 0.14);
      return merge(rear(u, { lean: -4 * on, curl: 9 * on, twist: 15 * a, tilt: 5 * a, sway: 0.8 }), coil(u, { amp: 1.4 }), fins(u, { flare: 11 * on }), head(1 * on - 3, 8 * a, 19 * a), jaw(6 + 4 * osc(u, 3)), eyes('open', 0.3 * on * win(u, 0.2, 0.42, 0.05) + blinks(u, [[0.5, 0.54]])));
    },
  },
  // fidget: the roar of the deep: it gathers, then the whole neck goes up, jaws at their widest, every light and fin shivering
  idle_roar: {
    seconds: 2.8,
    pose: (t, u) => {
      const g = win(u, 0.02, 0.28, 0.11); const k = K(u, [[0.2, 0], [0.34, 1], [0.7, 1], [0.88, 0]]); const z = Math.sin(TAU * 15 * u) * k;
      return merge(rear(u, { lean: 12 * g - 11 * k, curl: 14 * g - 6 * k, twist: 0.8 * z }), breath(u, 0.012 + 0.02 * k), coil(u, { amp: 1.6, lift: 5 * k }), fins(u, { g: 1.2, flare: 20 * k, z: 1.4 * k }), head(8 * g - 9 * k, 0, 1.2 * z - 3), jaw(9 - 6 * g + 31 * k + 1.5 * z), eyes('open', 0.4 * g + 0.1 * k));
    },
  },
  // battle: drawn back into a tight S, frills up
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return merge(rear(u, { lean: -20 * w, curl: 26 * w, twist: -6 * w }), coil(u, { amp: 1.2, lift: 4 * w }), fins(u, { g: 0.4, c: 1, flare: 14 * w }), head(-3 + 6 * w, 0, 5 * w), jaw(11 + 9 * w), eyes('open', 0.25 * w)); },
  },
  // battle: the strike: the S goes straight, jaws first; it snaps shut at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.26, 0]]); const hit = K(u, [[0.06, 0], [0.38, 1], [0.62, 1], [1, 0]]); const open = K(u, [[0, 20], [0.24, 42], [0.4, 8], [0.62, 6], [1, 11]]);
      return merge(rear(u, { lean: -20 * pre + 40 * hit, curl: 26 * pre - 14 * hit, twist: -6 * pre + 8 * hit }), coil(u, { amp: 1.5, lift: 6 * hit }), fins(u, { g: 0.4, c: 1, back: 14 * hit, flare: 14 * pre - 6 * hit }), head(-3 + 6 * pre - 24 * hit, 0, 5 * pre - 7 * hit), jaw(open), eyes('open', 0.2));
    },
  },
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return merge(rear(u, { lean: -20 * k, curl: -8 * k, tilt: 10 * sh, twist: 8 * sh }), coil(u, { amp: 2.4, cycles: 2 }), fins(u, { g: 2, flare: 16 * k, z: 1 }), head(-3 - 8 * k, 6 * sh, 8 * sh + 8 * k), jaw(11 + 17 * k), eyes(u > 0.06 ? 'shut' : 'open')); },
  },
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(rear(u, { lean: -12 * k, curl: 14 * k }), coil(u, { amp: 1.2 }), fins(u, { g: 0.6, c: 1, flare: -12 * k }), head(-3 + 9 * k, 0, 7 * k), jaw(11 - 9 * k), eyes(k > 0.5 ? 'shut' : 'open', k)); },
  },
  // battle: knocked out: a jolt, then the neck folds sideways over its own loop, the fin going flat
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.62); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return merge(rear(u, { lean: -16 * jolt + 44 * d, curl: 10 * d, tilt: 8 * sway + 34 * d, twist: 8 * d }), coil(u, { amp: 1.6 * (1 - d) }), fins(u, { g: 1 - d, flare: 10 * jolt - 20 * d, back: 8 * d }), head(-3 - 10 * jolt - 14 * d, 10 * d, 6 * sway - 6 * d), jaw(11 + 14 * jolt + 6 * d), eyes(u > 0.05 ? 'shut' : 'open'));
    },
  },
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const z = Math.sin(TAU * 6 * u) * k;
      return merge(rear(u, { lean: 16 * g - 13 * k, curl: 16 * g - 8 * k, twist: 2 * z }), coil(u, { amp: 2, cycles: 2, lift: 6 * k }), fins(u, { g: 1.3, c: 3, flare: 22 * k, z: k }), head(8 * g - 7 * k - 3, 0, 1.6 * z), jaw(11 + 27 * k + 2 * z), eyes('open', 0.4 * g));
    },
  },
  // sent out: it comes down coiled and shoots up out of the loops
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.16) / 0.5); const over = win(u, 0.5, 0.98, 0.16); return merge(rear(u, { lean: 30 * c - 11 * over, curl: 26 * c - 6 * over }), coil(u, { amp: 1.6 }), fins(u, { g: 0.7, c: 1, flare: 16 * over - 12 * c }), head(-3 - 6 * c - 4 * over), jaw(6 + 20 * over), eyes(u < 0.26 ? 'shut' : 'open')); },
  },
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(rear(u, { lean: 20 * k, curl: 14 * k }), coil(u, { amp: 1.2 }), fins(u, { g: 0.5, c: 1, flare: -10 * k }), head(-3 + 3 * k), jaw(11 - 9 * k), eyes(k > 0.5 ? 'shut' : 'open', k)); },
  },
};
export default rigDef({ joints, clips });

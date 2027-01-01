// Kelvyre's rig: a lean digitigrade biped, fire on its right, ice on its left. The model is a sculpt (sculpt/kelvyre.mjs)
// with its own skin weights; the pivots come from there. The feet are planted by IK, the arms go through named poses. The
// two halves never quite agree: the fire arm is quick and restless, the ice arm slow and stiff, and the ice arm shields
// what the fire arm starts. Every flame has its own joint (the one over the hand two), so they lick and flare.
//
// Kelvyre Majin and Tenjin (kelvyre_majin.mjs, kelvyre_tenjin.mjs) share this skeleton through make().
import { J, TAIL_JOINTS, eyeFrame } from '../sculpt/kelvyre.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler, tr } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';
import { KEYS, TT, atHome, strainOf, swell, trailing } from './lib/signature.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
  ]),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: euler(tr(eyeFrame(s))) })),
  { name: 'crown', parent: 'head', at: J.crown },
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
  { name: 'flameH', parent: 'handR', at: J.flameH },
  { name: 'flameH2', parent: 'flameH', at: [J.flameH[0], J.flameH[1], J.flameH[2] + 2.6] },
  { name: 'flameS', parent: 'armR', at: J.flameS },
  { name: 'flameF', parent: 'foreR', at: J.flameF },
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })),
  { name: 'flameT', parent: tails[TAIL_JOINTS - 1], at: J.flameT },
];

// ---- pieces ---------------------------------------------------------------------------------------------------------------

export const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] for the left arm; 'guard' is the rest: the flame held out on the right, the ice arm hanging. */
const ARMS = {
  cock: [[0.62, 0.7, -0.35], [0.1, -0.85, 0.5]],
  thrust: [[0.22, -0.97, 0.05], [-0.12, -1, 0.1]],
  shield: [[0.5, -0.85, 0.1], [-0.72, -0.35, 0.62]],
  wide: [[0.9, -0.1, 0.25], [0.45, -0.25, 1]],
  flung: [[0.95, 0.1, -0.05], [0.7, -0.5, 0.4]],
  limp: [[0.4, -0.25, -0.95], [0.1, -0.35, -1]],
  study: [[0.35, -0.75, -0.55], [-0.3, -0.75, 0.72]],
  claw: [[0.55, -0.5, -0.65], [0.1, -1, 0.15]],
  apart: [[1, -0.12, 0.12], [1, -0.3, 0.42]],              // the two halves of the world held off at arm's length ...
  press: [[0.75, -0.75, -0.25], [-0.55, -0.9, 0.2]],       // ... and forced together before the chest
  drive: [[0.28, -1, 0.02], [-0.3, -1, 0.06]],
};
export const { arm, arms } = armPoser(J, ARMS);

/** Fire: quick, uneven, whole beats per clip. `big` swells the flame in the hand, `all` every one of them; `drag` leans them back. */
export function flicker(u, n, { k = 1, big = 1, all = 1, drag = 0 } = {}) {
  const f = (ph) => 0.55 * osc(u, n, ph) + 0.45 * osc(u, n * 2, ph * 1.7 + 0.3);
  const one = (ph, s, a = 1) => ({ s: [s * (1 - 0.07 * k * f(ph)), s * (1 - 0.05 * k * f(ph + 0.4)), s * (1 + 0.15 * k * f(ph + 0.1))], r: [-drag + 5 * a * k * f(ph + 0.55), 7 * a * k * f(ph + 0.25), 0] });
  const h = one(0, big * all);
  return {
    flameH: { ...h, p: [0, 0, 0.3 * osc(u, Math.max(1, Math.round(n / 4)))] }, flameH2: { r: [-drag * 0.7 + 9 * k * f(0.05), 11 * k * f(0.85), 0] },
    crown: one(0.35, all), flameS: one(0.6, all), flameF: one(0.15, all, 0.6), flameT: one(0.8, all),
  };
}
export const lash = (u, { amp = 1, cycles = 1, lift = 0, side = 0 } = {}) => merge(
  wave(tails, u, { cycles, lag: 0.1, amp: [1.1 * amp, 0, 3.6 * amp], grow: 0.16 }),
  Object.fromEntries(tails.map((n, i) => [n, { r: [i < 2 ? 2.2 * lift : -0.6 * lift, 0, side] }])),   // it rises from the root; the burning end stays upright
);

// ---- clips ----------------------------------------------------------------------------------------------------------------

/** How far the ankle must rise for toes that point down by `r` degrees to stay on the ground. */
const rise = (r) => (r > 0 ? 5.6 * Math.sin(r * Math.PI / 180) - 4.4 * (1 - Math.cos(r * Math.PI / 180)) : 0);

export const CLIPS = {
  // the weight rolls slowly from the hot foot to the cold one; the flame bobs, the ice claw hardly moves
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.25, 13], [0.45, 13], [0.58, -14], [0.8, -14], [0.92, 0]]);
      return merge(stance([0.55 * osc(u, 1), 0.2 * osc(u, 1, 0.25), -0.45 - 0.26 * osc(u, 2, 0.25)], [0, 0.8 * osc(u, 1), 0]), lash(u, { amp: 1.1 }), flicker(u, 8), {
        body: { r: [1 + 0.7 * br, -1.2 * osc(u, 1), 1.4 * osc(u, 1, 0.1)] }, chest: { r: [-1.4 * osc(u, 2, 0.1), 1 * osc(u, 1), 1.4 * osc(u, 1, 0.12) + 0.15 * look], s: [1 + 0.012 * br, 1 + 0.018 * br, 1] },
        head: { r: [1.6 * osc(u, 2, 0.4), look * 0.25, look] }, ...eyes(Math.max(0.06, blinks(u, [[0.36, 0.39], [0.84, 0.87]]))),
        ...arm('R', u, [[0, 'guard']], [0.05 * osc(u, 1, 0.2), 0.03 * osc(u, 2), 0.07 * osc(u, 2, 0.1)]), ...arm('L', u, [[0, 'guard']], [0.025 * osc(u, 1), 0.04 * osc(u, 1, 0.3), 0]),
        handR: { r: [3 * osc(u, 2, 0.3), 0, 6 * osc(u, 1, 0.4)] }, handL: { r: [2 * osc(u, 1, 0.6), 0, 2 * osc(u, 2)] },
      });
    },
  },

  // a light, springy stalk on its toes, the flames streaming back
  walk: {
    seconds: 0.72,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.54; const A = 5.0;
        const x = (s === 'L' ? -1 : 1) * 2.0; const y0 = 1.0 - J.ankle[s][1];
        if (v < down) { const q = v / down; const r = -8 * smooth(1 - q / 0.2) + 24 * smooth((q - 0.65) / 0.35); return { p: [x, y0 + A * (2 * q - 1), rise(r)], r: [r, 0, 0] }; }
        const q = (v - down) / (1 - down);
        const r = K(q, [[0, 24], [0.3, 32], [0.8, -6], [1, -8]]); return { p: [x * (1 - 0.2 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), rise(r) + 1.4 * Math.sin(Math.PI * q)], r: [r, 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return merge(stance([0.45 * osc(u, 1, 0.02), -0.4, -1.0 + 0.45 * osc(u, 2, -0.05)], [4, 1.2 * s, 4 * s], { L: foot('L'), R: foot('R') }), lash(u, { amp: 2.2, cycles: 1 }), flicker(u, 3, { drag: 16, k: 1.2 }), {
        body: { r: [5, -1.4 * s, -4 * s] }, chest: { r: [2, 0, -6 * s] }, head: { r: [-8 + 1.4 * osc(u, 2, 0.1), 0, 6 * s] }, ...eyes(0.12),
        ...arm('R', u, [[0, 'guard']], [0, 0.14 * s, 0.07 * osc(u, 2, 0.2)]), ...arm('L', u, [[0, 'guard']], [0, -0.45 * s, 0]),
      });
    },
  },

  // fidget: a sound; it drops lower and turns its whole mask to it, one eye narrowing before the other
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const a = K(u, [[0, 0], [0.15, 1], [0.44, 1], [0.58, -0.9], [0.8, -0.9], [0.95, 0]]); const on = win(u, 0.02, 0.95, 0.13);
      const e = eyes(0.1 + 0.4 * on); const e2 = eyes(0.1 + 0.4 * win(u, 0.16, 0.95, 0.13));
      return merge(stance([0.7 * a, -0.4 * on, -0.5 - 0.9 * on], [2 * on, 0, 0]), lash(u, { amp: 1.4 }), flicker(u, 6), {
        body: { r: [3 * on, 0, 5 * a] }, chest: { r: [2 * on, 0, 8 * a] }, head: { r: [4 * on, 9 * a, 22 * a] }, eyeR: e.eyeR, eyeL: e2.eyeL,
        ...arm('R', u, [[0, 'guard']], [0, -0.06 * on, 0.1 * on]), ...arm('L', u, [[0, 'guard']], [0.12 * on, -0.16 * on, 0]),
      });
    },
  },

  // fidget: it brings the flame up before its face, feeds it, watches it swell, and lets it sink again
  idle_flare: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.95, 0]]); const swell = K(u, [[0.18, 0], [0.32, 0.2], [0.52, 1], [0.66, 0.85], [0.84, 0]]);
      return merge(stance([-0.5 * on, 0, -0.5 - 0.3 * on]), lash(u, { amp: 1.2 }), flicker(u, 8, { big: 1 + 0.75 * swell, all: 1 + 0.12 * swell, k: 1 + 0.5 * swell }), {
        body: { r: [1, 0, -4 * on] }, chest: { r: [-3 * swell, 0, -5 * on] }, head: { r: [5 * on - 6 * swell, 0, -20 * on] }, ...eyes(0.08 + 0.3 * swell + blinks(u, [[0.86, 0.9]])),
        ...arm('R', u, [[0, 'guard'], [0.22, 'study'], [0.76, 'study'], [0.95, 'guard']], [0, 0, 0.05 * osc(u, 3)]), ...arm('L', u, [[0, 'guard']], [0.05 * on, -0.12 * on, 0.05 * swell]),
        handR: { r: [0, 0, 10 * on + 5 * osc(u, 2) * on] }, flameH: { p: [0, 0, 1.0 * swell] },
      });
    },
  },

  // fidget: the halves disagree: a shudder runs down the seam, the fire hand clenches, the ice arm stiffens, it shakes both out
  idle_shake: {
    seconds: 2.2,
    pose: (t, u) => {
      const a = win(u, 0.08, 0.52, 0.09); const b = win(u, 0.54, 0.9, 0.07); const q = Math.sin(TAU * 11 * u); const r = Math.sin(TAU * 8 * u);
      return merge(stance([0.12 * q * a, 0, -0.5 - 1.1 * a + 0.3 * b]), lash(u, { amp: 1 + b, cycles: 2 }), flicker(u, 6, { all: 1 - 0.3 * a + 0.2 * b, big: 1 - 0.35 * a + 0.3 * b, k: 1.4 }), {
        body: { r: [5 * a, 0, 0] }, chest: { r: [6 * a - 3 * b, 0, 1.6 * q * a + 5 * r * b] }, head: { r: [10 * a - 3 * b, 10 * a * -1, 1.6 * q * a - 9 * r * b] }, ...eyes(0.1 + 0.75 * a),
        ...arm('R', u, [[0, 'guard'], [0.14, 'claw'], [0.5, 'claw'], [0.66, 'flung'], [0.8, 'flung'], [0.98, 'guard']], [0.05 * r * b, 0, 0.08 * r * b]),
        ...arm('L', u, [[0, 'guard'], [0.16, 'claw'], [0.5, 'claw'], [0.68, 'flung'], [0.82, 'flung'], [0.98, 'guard']], [0.05 * r * b, 0, -0.08 * r * b]),
      });
    },
  },

  // battle: it coils over the back leg, the fire hand drawn behind it and swelling, the ice claw forward
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return merge(stance([-0.7 * w, 1.9 * w, -0.5 - 1.9 * w], [0, 0, -5 * w]), lash(u, { amp: 1, lift: 4 * w }), { tail1: { r: [9 * w, 0, 0] } }, flicker(u, 2, { big: 1 + 0.45 * w, drag: -8 * w }), {
        body: { r: [2 * w, 0, -14 * w] }, chest: { r: [5 * w, 0, -20 * w] }, head: { r: [-2 * w, 0, 32 * w] }, ...eyes(0.1 + 0.4 * w),
        ...arm('R', u, [[0, 'guard'], [0.85, 'cock']]), ...arm('L', u, [[0, 'guard'], [0.85, 'claw']]),
      });
    },
  },

  // battle: it steps through and drives the fire palm out; the flame bursts at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.3, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]);
      const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 38 * hit - 34 * pre;
      return merge(stance([-0.7 * pre + 0.4 * hit, 1.9 * pre - 4.4 * hit, -0.5 - 1.9 * pre - 1.9 * hit], [6 * hit, 0, 0], { R: { p: [0, -4.6 * step, 1.2 * air], r: [-10 * air, 0, 0] } }), lash(u, { amp: 1.5, lift: 3 * hit }), flicker(u, 2, { big: 1 + 0.45 * pre + 0.62 * hit, all: 1 + 0.2 * hit, drag: 26 * hit }), {
        body: { r: [8 * hit + 2 * pre, 0, 0.38 * tw] }, chest: { r: [5 * hit + 5 * pre, 0, 0.62 * tw] }, head: { r: [-10 * hit - 2 * pre, 0, -0.85 * tw] }, ...eyes(0.4),
        ...arm('R', u, [[0, 'cock'], [0.08, 'cock'], [0.38, 'thrust'], [0.62, 'thrust'], [1, 'guard']]), ...arm('L', u, [[0, 'claw'], [0.36, 'cock'], [0.62, 'cock'], [1, 'guard']]),
        handR: { r: [-58 * hit, 0, 0] }, flameH: { p: [0.4 * hit, -2.4 * hit, -1.2 * hit] },
      });
    },
  },

  // battle: hit. It is thrown back on its heels, the fires gutter, the arms fly out
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return merge(stance([0.5 * sh, 2.2 * k, -0.5 - 1.4 * k], [-4 * k, 0, 2 * sh]), lash(u, { amp: 2.4, cycles: 2, lift: 3 * k }), flicker(u, 3, { all: 1 - 0.35 * k, drag: -20 * k, k: 2 }), {
        body: { r: [-9 * k, 2 * sh, 0] }, chest: { r: [-9 * k, 0, 5 * sh - 8 * k] }, head: { r: [-16 * k, 8 * sh, 7 * sh + 8 * k] }, ...eyes(u > 0.06 ? 1 : 0), ...arms(k, [[0, 'guard'], [1, 'flung']]),
      });
    },
  },

  // battle: a smaller blow, taken on the ice arm; the fire hand shelters behind it
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return merge(stance([0, 1.4 * k, -0.5 - 1.5 * k]), lash(u, { amp: 1 }), flicker(u, 2, { all: 1 - 0.15 * k, k: 1.4 }), {
        body: { r: [3 * k, 0, -7 * k] }, chest: { r: [5 * k, 0, -11 * k] }, head: { r: [9 * k, 0, 12 * k] }, ...eyes(0.1 + 0.65 * k), ...arm('L', k, [[0, 'guard'], [1, 'shield']]), ...arm('R', k, [[0, 'guard'], [1, 'cock']]),
      });
    },
  },

  // battle: knocked out. A jolt, the knees go, and the fires burn down to embers
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return merge(stance([0.8 * sway, 1.6 * jolt + 0.8 * d, -0.5 - 6.4 * d], [3 * d, 2 * sway + 3 * d, 0], { L: { p: [0.9 * d, 0.6 * d, 0], r: [0, 0, 8 * d] }, R: { p: [-0.9 * d, -0.4 * d, 0], r: [0, 0, -8 * d] } }), lash(u, { amp: 1.4 * (1 - d), lift: 1.6 * d }), { tail1: { r: [9 * d, 0, 0] } }, flicker(u, 4, { all: Math.max(0.02, 1 - 1.1 * d) }), {
        body: { r: [-7 * jolt + 16 * d, 0, 0] }, chest: { r: [-7 * jolt + 20 * d, 4 * d, 4 * sway] }, head: { r: [-14 * jolt + 24 * d, -9 * d, 6 * sway] }, ...eyes(Math.max(d * 1.6, jolt)), ...arms(u, [[0, 'guard'], [0.14, 'flung'], [0.74, 'limp']]),
      });
    },
  },

  // battle / evolution: it crouches, then throws both arms up; every fire on it roars
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k;
      return merge(stance([0.12 * q, 0, -0.5 - 2.2 * g + 0.5 * k]), lash(u, { amp: 2, cycles: 2, lift: 3 * k }), flicker(u, 4, { big: 1 - 0.3 * g + 0.75 * k, all: 1 - 0.2 * g + 0.4 * k, k: 1.4 }), {
        body: { r: [8 * g - 5 * k, 0, 0.6 * q] }, chest: { r: [10 * g - 12 * k, 0, 0.8 * q], s: [1 + 0.04 * k, 1 + 0.04 * k, 1] }, head: { r: [12 * g - 12 * k, 0, 1.2 * q] }, ...eyes(0.6 * g + 0.06),
        ...arms(u, [[0, 'guard'], [0.18, 'claw'], [0.36, 'wide'], [0.84, 'wide'], [1, 'guard']]),
      });
    },
  },

  // sent out: it lands in a crouch with its fires out; they catch as it rises
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16); const lit = K(u, [[0.12, 0.05], [0.62, 1.35], [1, 1]]);
      return merge(stance([0, -0.4 * c, -0.5 - 5.2 * c + 0.4 * over]), lash(u, { amp: 1.4, lift: 2 * over + 1.4 * c }), { tail1: { r: [7 * c, 0, 0] } }, flicker(u, 2, { all: Math.min(1.15, lit), big: lit }), {
        body: { r: [16 * c - 2 * over, 0, 0] }, chest: { r: [14 * c - 4 * over, 0, 0] }, head: { r: [8 * c - 5 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0.08), ...arms(u, [[0, 'limp'], [0.3, 'claw'], [0.85, 'guard']]),
      });
    },
  },

  // recalled: it closes the fire hand, bows its head, and the flame goes out
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return merge(stance([0, 0.4 * k, -0.5 - 0.6 * k]), lash(u, { amp: 1 }), flicker(u, 2, { big: Math.max(0.03, 1 - k), all: 1 - 0.3 * k }), {
        body: { r: [8 * k, 0, 0] }, chest: { r: [8 * k, 0, 0] }, head: { r: [12 * k, 0, 0] }, ...eyes(k), ...arm('R', u, [[0, 'guard'], [0.5, 'study']]),
      });
    },
  },
};

/**
 * Thermal Shock, the film (3.6 s): the halves shudder and it opens its arms, a world in each hand; it presses them together against a force that
 * pushes back, stands dead still with its palms a hair apart, and at 1.60 drives both through the seam with one long step.
 */
CLIPS.signature = {
  seconds: TT, at: KEYS,
  pose: (t, u) => {
    const sink = swell(t, 0.03, 0.3, 0.36, 0.7); const open = swell(t, 0.36, 0.74, 0.86, 1.3); const press = swell(t, 0.86, 1.36, 1.585, 1.62); const strain = swell(t, 0.7, 1.0, 1.38, 1.44); const hit = swell(t, 1.585, 1.65, 2.5, 3.05);
    const q = strain * strainOf(t); const w = strain * strainOf(t, 2); const rock = hit * Math.exp(-Math.max(0, t - 1.68) * 5) * Math.sin(Math.max(0, t - 1.68) * 17);
    const step = swell(t, 1.57, 1.64, 2.6, 3.0); const air = win(t, 1.56, 1.65, 0.035) + 0.8 * win(t, 2.6, 3.0, 0.16); const wide = swell(t, 0.05, 0.36, 2.6, 3.1);
    return merge(stance([0.08 * q, 1.0 * press - 3.8 * hit, -0.5 - 1.9 * sink - 0.2 * open - 1.7 * press - 2.6 * hit - 0.3 * rock], [-2 * open + 5 * hit, 0, 0], { L: { p: [0.8 * wide, 0.6 * wide, 0] }, R: { p: [-0.8 * wide, 0.4 * wide * (1 - step) - 4.6 * step, 1.3 * air], r: [-9 * air, 0, 0] } }),
      lash(u, { amp: 1.2 + 0.5 * strain, cycles: 3, lift: 0.8 * sink + 1.5 * hit }), flicker(u, 30, { big: 1 - 0.3 * sink + 0.5 * open - 0.25 * press + 0.7 * swell(t, 1.6, 1.7, 2.3, 2.8), all: 1 - 0.2 * sink + 0.35 * open + 0.2 * press + 0.25 * hit, k: 1 + 0.5 * strain, drag: 20 * swell(t, 1.6, 1.68, 2.0, 2.5) }), {
        body: { r: [6 * sink - 4 * open + 4 * press + 8 * hit, 0, 0.5 * w] }, chest: { r: [9 * sink - 9 * open + 7 * press + 7 * hit + 1.4 * rock + 0.5 * q, 0, 0.9 * w + 2.2 * Math.sin(TAU * 9 * t) * sink] },
        head: { r: [12 * sink - 7 * open + 4 * press - 13 * hit + 0.8 * w, 0.7 * q, 1.2 * q + 3 * Math.sin(TAU * 9 * t + 1) * sink] }, ...eyes(0.95 * win(t, 0.03, 0.24, 0.08) + 0.35 * press + 0.2 * hit + 0.9 * win(t, 2.6, 2.72, 0.05)),
        ...arms(t, [[0, 'guard'], [0.28, 'claw'], [0.4, 'claw'], [0.74, 'apart'], [0.88, 'apart'], [1.38, 'press'], [1.585, 'press'], [1.64, 'drive'], [2.4, 'drive'], [2.8, 'claw'], [3.25, 'guard']], [0, 0.02 * q, 0.025 * w]),
        handR: { r: [-20 * open - 34 * press - 60 * hit, 0, 0] }, handL: { r: [-20 * open - 34 * press - 60 * hit, 0, 0] }, flameH: { p: [0.3 * hit, -1.6 * hit, -0.8 * hit - 0.6 * press] },
      });
  },
};

/** `extra`: a form's own joints; `clips` replace or add; `layer(name, t, u)`: a pose laid over every clip. */
export const make = ({ extra = [], clips = {}, layer = null } = {}) => atHome(trailing(rigDef({
  joints: [...joints, ...extra],
  clips: Object.fromEntries(Object.entries({ ...CLIPS, ...clips }).map(([n, c]) => [n, layer ? { ...c, pose: (t, u) => merge(c.pose(t, u), layer(n, t, u)) } : c])),
}), [[tails, { k: 240, c: 15, most: 12, floor: 4.6 }]]));
export { eyes };
export default make();

// Dustcub's rig: the badger cub that plays outlaw. The model is a sculpt (sculpt/dustcub.mjs) with its own skin weights; this
// file has the skeleton (its pivots) and the clips. Feet planted by IK, arms posed by direction. It greets you with its right
// paw up and never stops chewing its straw; the hat is a size too big and lags behind every move. The face swaps parts, each on a joint:
// eyes, shut (∪) and happy (∩) lines, the smile and the open mouth, the ones not in use shrunk away.
import { EYES, J } from '../sculpt/dustcub.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (s) => [EYES[s].pitch, 0, -EYES[s].yaw];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `ear${s}`, parent: 'head', at: J.ear[s] },
  ]),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE }, { name: 'wheat', parent: 'head', at: J.wheat },
  { name: 'hat', parent: 'head', at: J.hat }, { name: 'knot', parent: 'chest', at: J.knot }, { name: 'rope', parent: 'body', at: J.rope },
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
  { name: 'tail1', parent: 'body', at: J.tail[0] }, { name: 'tail2', parent: 'tail1', at: J.tail[1] },
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] directions for the left arm; the right mirrors x. Short arms, a big head and a wide hat: paws stay low or wide. */
const { arm, arms } = armPoser(J, {
  punch: [[0.3, -1, 0.05], [-0.1, -1, 0.05]],
  cocked: [[0.8, 0.55, -0.35], [0.25, -0.8, 0.1]],
  fists: [[0.75, -0.6, -0.45], [-0.2, -0.75, 0.6]],     // dukes up
  up: [[0.9, -0.15, 0.4], [0.5, -0.15, 0.9]],
  wide: [[1, -0.05, 0.1], [0.9, -0.2, 0.4]],
  low: [[0.75, -0.05, -0.8], [0.4, -0.3, -0.9]],
  block: [[0.65, -0.8, -0.05], [-0.3, -0.65, 0.65]],
  brim: [[0.95, -0.3, 0.35], [0.05, -0.35, 1]],          // two claws to the brim
  belt: [[0.85, 0.15, -0.7], [-0.25, -0.7, -0.25]],      // thumbs in the belt
  holster: [[0.8, 0.35, -0.75], [0.1, -0.45, -0.9]],
  aim: [[0.45, -0.95, -0.1], [-0.05, -1, 0.12]],         // a finger pistol
  blow: [[0.6, -0.8, -0.1], [-0.45, -0.55, 0.8]],
});

/** The face: eyes open (`blink` 0..1), 'shut' or 'happy'; the mouth open by `o`. `wink` shuts the left eye only. */
function face(kind = 'open', blink = 0, o = 0, wink = false) {
  const of = (s) => (kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 || (wink && s === 'L') ? 'shut' : null);
  return {
    ...Object.fromEntries(SIDES.flatMap((s) => { const l = of(s); return [[`eye${s}`, { s: l ? HIDE : [1, 1, 1 - 0.75 * blink] }], [`shut${s}`, { s: l === 'shut' ? 1 : HIDE }], [`happy${s}`, { s: l === 'happy' ? 1 : HIDE }]]; })),
    smile: { s: o > 0.15 ? HIDE : 1 }, mouth: { s: o > 0.15 ? [0.7 + 0.3 * o, 1, 0.35 + 0.7 * o] : HIDE },
  };
}
/** What hangs and wobbles: hat, knot, rope, tail, ears, and the straw it chews (`chew` beats a loop). */
const loose = (u, { g = 1, back = 0, cycles = 2, chew = 4, wag = 5 } = {}) => ({
  hat: { r: [1.1 * g * osc(u, cycles, 0.35) - back * 0.35, 0.7 * g * osc(u, cycles, 0.1), 0] }, knot: { r: [back * 0.8 + 4 * g * osc(u, cycles, 0.2), 6 * g * osc(u, cycles, 0.45), 5 * g * osc(u, cycles, 0.1)] },
  rope: { r: [back * 0.7 + 4 * g * osc(u, cycles, 0.3), 3 * g * osc(u, cycles, 0.05), 0] }, tail1: { r: [back * 0.3 + 1.5 * g * osc(u, cycles, 0.2), 0, wag * osc(u, cycles)] }, tail2: { r: [0, 0, wag * 1.3 * osc(u, cycles, -0.12)] },
  earL: { r: [0, 4 * g * osc(u, cycles, 0.6), 0] }, earR: { r: [0, -4 * g * osc(u, cycles, 0.8), 0] }, wheat: { r: [2.5 * osc(u, chew, 0.3), 5 * osc(u, chew), 0] },
});

const clips = {
  // howdy: a rock from foot to foot with the paw up, a little wave now and then, chewing
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.26, 13], [0.46, 13], [0.58, -11], [0.8, -11], [0.92, 0]]); const hi = win(u, 0.24, 0.48, 0.06) * osc(u, 10);
      return merge(stance([0.5 * osc(u, 1), 0.15 * osc(u, 1, 0.25), -0.3 - 0.22 * osc(u, 2, 0.25)], [0, 1.2 * osc(u, 1), 0]), loose(u, { chew: 6 }), {
        body: { r: [0.6 * br, -1 * osc(u, 1), 1.6 * osc(u, 1, 0.1)] }, chest: { r: [-1.2 * osc(u, 2, 0.1), 0, look * 0.12], s: [1 + 0.012 * br, 1 + 0.02 * br, 1] },
        head: { r: [1.4 * osc(u, 2, 0.4), look * 0.35, look] }, ...face('open', blinks(u, [[0.34, 0.38], [0.84, 0.87], [0.89, 0.92]])),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.05 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0.1 * hi, 0, 0.05 * osc(u, 2, 0.3)]), handR: { r: [0, 13 * hi, 0] },
      });
    },
  },

  // a swagger on short legs, elbows out, the hat bouncing
  walk: {
    seconds: 0.62,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.54; const A = 3.0; const x = (s === 'L' ? -1 : 1) * 1.7; const y0 = 0.2 - J.ankle[s][1];
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.6 * smooth((q - 0.75) / 0.25)], r: [-10 * smooth(1 - q / 0.16) + 18 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down);
        return { p: [x * (1 - 0.2 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.6 * (1 - q) + 1.9 * Math.sin(Math.PI * q)], r: [K(q, [[0, 18], [0.35, 26], [0.8, -8], [1, -10]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22); const b = osc(u, 2, -0.05);
      return merge(stance([0.7 * osc(u, 1, 0.02), -0.2, -0.55 + 0.4 * b], [3, 3.4 * s, 3 * s], { L: foot('L'), R: foot('R') }), loose(u, { g: 2, back: 6, chew: 2, wag: 9 }), {
        body: { r: [3, -2.4 * s, -3 * s] }, chest: { r: [1, 0, -6 * s] }, head: { r: [-4 + 1.8 * osc(u, 2, 0.1), 2 * s, 6 * s] }, hat: { p: [0, 0, 0.12 + 0.12 * osc(u, 2, -0.25)] }, ...face('open'),
        ...arm('L', u, [[0, 'low']], [0, -0.7 * s - 0.2, 0.15]), ...arm('R', u, [[0, 'low']], [0, 0.7 * s - 0.2, 0.15]),
      });
    },
  },

  // fidget: squints off to its left, thumbs in the belt, very much the gunslinger; a sniff
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); const sq = win(u, 0.26, 0.66, 0.06);
      return merge(stance([0.6 * on, 0, -0.3 - 0.2 * on + 0.12 * osc(u, 2)]), loose(u, { chew: 5 }), {
        body: { r: [-2 * on, 0, 4 * on] }, chest: { r: [-3 * on, 0, 6 * on] }, head: { r: [1 * on, 5 * on, 19 * on] }, ...face('open', 0.45 * sq + blinks(u, [[0.86, 0.9]])),
        ...arms(u, [[0, 'guard'], [0.2, 'belt'], [0.74, 'belt'], [0.96, 'guard']]), wheat: { r: [0, 12 * win(u, 0.36, 0.6, 0.08), 0] },
      });
    },
  },

  // fidget: tips the hat with the right paw, and winks
  idle_hattip: {
    seconds: 2.4,
    pose: (t, u) => {
      const up = K(u, [[0.02, 0], [0.22, 1], [0.7, 1], [0.92, 0]]); const tip = win(u, 0.28, 0.66, 0.1); const wink = win(u, 0.36, 0.58, 0.03) > 0.5;
      return merge(stance([-0.4 * up, 0, -0.3 - 0.35 * tip]), loose(u, { chew: 4 }), {
        body: { r: [2 * tip, 0, 0] }, chest: { r: [3 * tip, 0, 4 * up] }, head: { r: [5 * tip, 3 * up, 5 * up] }, ...face('open', 0, 0, wink), hat: { r: [11 * tip, 0, 0], p: [0, -0.2 * tip, 0.2 * tip] },
        ...arm('R', u, [[0, 'guard'], [0.24, 'brim'], [0.68, 'brim'], [0.94, 'guard']], [0, 0, -0.08 * tip]), ...arm('L', u, [[0, 'guard'], [0.24, 'belt'], [0.72, 'belt'], [0.96, 'guard']]),
      });
    },
  },

  // fidget: the quick draw. It reaches for the empty holster, whips out a finger pistol, bang, and blows the smoke off
  idle_draw: {
    seconds: 3,
    pose: (t, u) => {
      const down = win(u, 0.04, 0.3, 0.07); const bang = K(u, [[0.36, 0], [0.385, 1], [0.52, 0]]); const aim = win(u, 0.3, 0.6, 0.05); const blow = win(u, 0.62, 0.84, 0.07);
      return merge(stance([-0.5 * (down + aim), 0.3 * aim + 0.6 * bang, -0.3 - 0.9 * down - 0.6 * aim]), loose(u, { chew: 3, back: -8 * bang }), {
        body: { r: [2 * down - 2 * bang, 0, 3 * aim] }, chest: { r: [2 * down - 5 * bang, 0, -4 * down + 12 * aim] }, head: { r: [2 * down - 6 * bang + 3 * blow, 0, 4 * down - 9 * aim - 6 * blow] },
        ...face(blow > 0.5 ? 'happy' : 'open', 0.5 * down + 0.45 * aim * (1 - bang), blow > 0.5 ? 0.3 : bang > 0.4 ? 0.6 : 0),
        ...arm('R', u, [[0, 'guard'], [0.1, 'holster'], [0.27, 'holster'], [0.33, 'aim'], [0.56, 'aim'], [0.66, 'blow'], [0.82, 'blow'], [0.97, 'guard']], [0, 0, 0.5 * bang]), ...arm('L', u, [[0, 'guard'], [0.14, 'belt'], [0.84, 'belt'], [0.98, 'guard']]),
      });
    },
  },

  // battle: dukes up, the right one drawn back, spurs dug in
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return merge(stance([0.5 * w, 1.0 * w, -0.3 - 0.95 * w], [0, 0, -5 * w]), loose(u, { g: 0.4, cycles: 1, chew: 1, back: -5 * w }), {
        body: { r: [2 * w, 0, -10 * w] }, chest: { r: [2 * w, 0, -17 * w] }, head: { r: [2 * w, 0, 26 * w] }, ...face('open', 0.4 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'fists']]),
      });
    },
  },

  // battle: a haymaker with everything it has, the hat left behind; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 34 * hit - 27 * pre;
      return merge(stance([0.5 * pre, 1.0 * pre - 2.4 * hit, -0.3 - 0.95 * pre - 0.7 * hit], [6 * hit, 0, 0], { R: { p: [0, -2.8 * step, 1.1 * air], r: [-10 * air, 0, 0] } }), loose(u, { g: 0.5, cycles: 1, chew: 1, back: 18 * hit }), {
        body: { r: [5 * hit + 2 * pre, 0, 0.35 * tw] }, chest: { r: [4 * hit + 2 * pre, 0, 0.65 * tw] }, head: { r: [-8 * hit, 0, -0.85 * tw] }, ...face('open', 0.35, hit),
        ...arm('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.38, 'punch'], [0.62, 'punch'], [1, 'guard']]), ...arm('L', u, [[0, 'fists'], [0.36, 'cocked'], [0.62, 'cocked'], [1, 'guard']]), handR: { s: 1 + 0.18 * hit },
      });
    },
  },

  // battle: hit: eyes screwed shut, a yelp, arms up, the hat hopping off its head
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return merge(stance([0.4 * sh, 1.2 * k, -0.3 - 0.8 * k], [-4 * k, 0, 2 * sh]), loose(u, { g: 1.4, chew: 2, back: -8 * k }), {
        body: { r: [-7 * k, 3 * sh, 0] }, chest: { r: [-5 * k, 0, 4 * sh] }, head: { r: [-11 * k, 6 * sh, 6 * sh + 5 * k] }, ...face(u > 0.06 ? 'shut' : 'open', 0, k * 0.9), ...arms(k, [[0, 'guard'], [1, 'wide']]),
        hat: { p: [0, 0.3 * k, 1.5 * k], r: [-9 * k, 8 * k, 0] }, wheat: { r: [0, 0, 14 * k] },
      });
    },
  },

  // battle: a smaller blow, both paws up, the hat pulled down
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return merge(stance([0, 0.9 * k, -0.3 - 0.8 * k]), loose(u, { cycles: 1, chew: 1, back: -5 * k }), {
        body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [5 * k, 0, 4 * k] }, ...face(k > 0.4 ? 'shut' : 'open'), hat: { r: [7 * k, 0, 0] }, ...arms(k, [[0, 'guard'], [1, 'block']]),
      });
    },
  },

  // battle: knocked out: it wobbles, sits down hard, and the hat tips askew
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return merge(stance([0.8 * sway, 0.9 * jolt + 0.8 * d, -0.3 - 2.9 * d], [1 * d, 3 * sway - 3 * d, 0], { L: { p: [0.8 * d, -0.6 * d, 0], r: [0, 0, 10 * d] }, R: { p: [-0.8 * d, -0.4 * d, 0], r: [0, 0, -10 * d] } }), loose(u, { g: 1 - d, chew: 2 }), {
        body: { r: [-6 * jolt + 5 * d, 0, 0] }, chest: { r: [-5 * jolt + 7 * d, -3 * d, 4 * sway] }, head: { r: [-9 * jolt + 9 * d, 11 * d, 6 * sway] }, ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt),
        ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'low']]), hat: { p: [0.4 * d, -0.4 * d, 0.7 * jolt], r: [-8 * jolt + 5 * d, 11 * d, 0] }, tail1: { r: [22 * d, 0, 0] }, tail2: { r: [26 * d, 0, 0] }, wheat: { r: [0, -26 * d, 0] },
      });
    },
  },

  // battle / evolution: yee-haw: a jump with both paws up and the hat in the air
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]);
      const f = (s) => ({ p: [s === 'L' ? 0.4 * h : -0.4 * h, -0.4 * h, 3.4 * h], r: [22 * h, 0, 0] });
      return merge(stance([0, 0, -0.3 - 0.8 * g + 3.9 * h], [0, 4 * osc(u, 1), 0], { L: f('L'), R: f('R') }), loose(u, { g: 1.6, chew: 2, wag: 12 }), {
        body: { r: [4 * g - 4 * k, 0, 0] }, chest: { r: [4 * g - 5 * k, 0, 0] }, head: { r: [4 * g - 6 * k, 5 * osc(u, 2) * k, 0] }, ...face(k > 0.3 ? 'happy' : 'open', 0, k), hat: { p: [0, 0, 1.9 * h ** 2], r: [-5 * h, 9 * h, 0] },
        ...arms(u, [[0, 'guard'], [0.14, 'low'], [0.36, 'up'], [0.82, 'up'], [1, 'guard']]),
      });
    },
  },

  // sent out: plops down in a crouch, the hat over its eyes, and pops up beaming
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.4); const over = win(u, 0.5, 0.98, 0.16);
      return merge(stance([0, -0.2 * c, -0.3 - 2.2 * c + 0.35 * over]), loose(u, { cycles: 1, chew: 2 }), {
        body: { r: [7 * c - 2 * over, 0, 0], s: [1 + 0.03 * c, 1 + 0.03 * c, 1 - 0.05 * c + 0.02 * over] }, chest: { r: [6 * c - 4 * over, 0, 0] }, head: { r: [4 * c - 5 * over, 0, 0] }, ...face(u < 0.3 ? 'shut' : over > 0.5 ? 'happy' : 'open', 0, over * 0.7),
        hat: { r: [9 * c - 6 * over, 0, 0], p: [0, 0, 0.5 * over] }, tail1: { r: [22 * c, 0, 0] }, tail2: { r: [22 * c, 0, 0] }, ...arms(u, [[0, 'low'], [0.3, 'low'], [0.62, 'up'], [1, 'guard']]),
      });
    },
  },

  // recalled: hat off, near enough: a paw to the brim and a bow
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return merge(stance([0, 0.2 * k, -0.3 - 0.3 * k]), loose(u, { cycles: 1, chew: 1 }), {
        body: { r: [6 * k, 0, 0] }, chest: { r: [5 * k, 0, 0] }, head: { r: [6 * k, 0, 0] }, ...face(k > 0.4 ? 'happy' : 'open'), hat: { r: [8 * k, 0, 0] }, ...arm('R', u, [[0, 'guard'], [0.5, 'brim']]), ...arm('L', u, [[0, 'guard'], [0.5, 'belt']]),
      });
    },
  },
};

export default rigDef({ joints, clips });

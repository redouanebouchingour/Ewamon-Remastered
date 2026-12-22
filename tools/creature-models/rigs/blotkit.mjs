// Blotkit's rig: the ink weasel kit. The model is a sculpt (sculpt/blotkit.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips. Four stubby legs planted by IK under a trunk that turns about its middle, a head that leads every move, and a tail of five links that ends in a brush: it is a
// kitten with a pen. The drop swings under the tip on a joint of its own. The face swaps parts: eyes, shut (∪) and happy (∩) lines, the small mouth and
// the open one, the ones not in use shrunk away.
import { EYES, FEET, J, LEG, PIVOT, TAIL_JOINTS } from '../sculpt/blotkit.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { fourPaws } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const eyeRot = (s) => [EYES[s].pitch, 0, -EYES[s].yaw];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...FEET.flatMap((n) => [{ name: `leg${n}`, parent: 'root', at: LEG[n].hip }, { name: `shin${n}`, parent: `leg${n}`, at: LEG[n].knee }, { name: `foot${n}`, parent: `shin${n}`, at: LEG[n].ankle }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `ear${s}`, parent: 'head', at: J.ear[s] },
  ]),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })), { name: 'drop', parent: tails[TAIL_JOINTS - 1], at: J.drop },
];
const stand = fourPaws(LEG, PIVOT);

/** The face: eyes open (`blink` 0..1), 'shut' or 'happy'; the mouth open by `o`. */
function face(kind = 'open', blink = 0, o = 0) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null;
  return {
    ...Object.fromEntries(SIDES.flatMap((s) => [[`eye${s}`, { s: line ? HIDE : [1, 1, 1 - 0.75 * blink] }], [`shut${s}`, { s: line === 'shut' ? 1 : HIDE }], [`happy${s}`, { s: line === 'happy' ? 1 : HIDE }]])),
    smile: { s: o > 0.15 ? HIDE : 1 }, mouth: { s: o > 0.15 ? [0.7 + 0.3 * o, 1, 0.35 + 0.7 * o] : HIDE },
  };
}
/** Ears: `up` pricks them (< 0 lays them flat), `turn` swivels both to one side. */
const ears = (up, turn = 0) => ({ earL: { r: [-6 * up, -8 * up, turn] }, earR: { r: [-6 * up, 8 * up, turn] } });
/** The tail sways, slower at the root; `curl` tips it over its back (> 0) or down behind (< 0); the drop lags behind. */
const brush = (u, { amp = 4, cycles = 1, curl = 0, drip = 6 } = {}) => merge(
  wave(tails, u, { cycles, lag: 0.1, amp: [0.6 * amp, amp, 0], grow: 0.12 }), Object.fromEntries(tails.map((n) => [n, { r: [curl, 0, 0] }])),
  { drop: { r: [drip * osc(u, cycles, -0.6), drip * 1.4 * osc(u, cycles, -0.75), 0] } },
);
/** The trunk sits back by `k`: the rump down, the forelegs straight. */
const sit = (k) => stand([0, 1.4 * k, -1.5 * k], [-15 * k, 0, 0]);

const clips = {
  // it stands and looks at everything, the tail writing slow loops in the air
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.24, 15], [0.46, 15], [0.57, -13], [0.8, -13], [0.92, 0]]);
      return merge(stand([0.35 * osc(u, 1), 0, -0.2 - 0.18 * osc(u, 2, 0.25)], [0, 0.8 * osc(u, 1), 0]), brush(u, { amp: 4.5 }), {
        body: { s: [1 + 0.012 * br, 1, 1 + 0.012 * br] }, chest: { r: [0.8 * br, 0, look * 0.15], s: [1 + 0.012 * br, 1, 1 + 0.012 * br] }, head: { r: [1.5 * osc(u, 2, 0.35), look * 0.3, look] },
        ...face('open', blinks(u, [[0.34, 0.375], [0.82, 0.85], [0.87, 0.9]])), ...ears(0.3 * osc(u, 2, 0.1), 0.25 * look),
      });
    },
  },

  // a quick, bouncing trot on the diagonals, the head nodding, the tail held high
  walk: {
    seconds: 0.5,
    pose: (t, u) => {
      const feet = Object.fromEntries(FEET.map((n) => {
        const v = (((u + (n === 'FL' || n === 'BR' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.52; const A = 2.7; const y0 = { FL: 0.6, FR: -0.6, BL: -0.7, BR: 0.7 }[n]; const x = n[1] === 'L' ? -0.7 : 0.7;
        if (v < down) { const q = v / down; return [n, { p: [x, y0 + A * (2 * q - 1), 0.4 * smooth((q - 0.8) / 0.2)], r: [14 * smooth((q - 0.74) / 0.26), 0, 0] }]; }
        const q = (v - down) / (1 - down); return [n, { p: [x, y0 + A * (1 - 2 * smooth(q)), 0.4 * (1 - q) + 1.9 * Math.sin(Math.PI * q)], r: [K(q, [[0, 14], [0.35, 24], [0.8, -6], [1, 0]]), 0, 0] }];
      }));
      const b = osc(u, 2, -0.05); const s = osc(u, 1, 0.2);
      return merge(stand([0, 0, -0.15 + 0.45 * b], [1.6 * osc(u, 2, 0.15), 2 * s, 1.5 * s], feet), brush(u, { amp: 4, curl: 2, drip: 12 }), {
        chest: { r: [0, 0, -3 * s] }, head: { r: [-2 + 2.4 * osc(u, 2, 0.2), -2 * s, 1.5 * s] }, ...face('open'), ...ears(0.5 * osc(u, 2, 0.3)), tail1: { r: [3 * osc(u, 2, 0.1), 0, 0] },
      });
    },
  },

  // fidget: a big round-eyed tilt of the head, one way and then the other, a paw off the ground
  idle_look: {
    seconds: 2.4,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.14, 1], [0.44, 1], [0.58, -1], [0.84, -1], [1, 0]]); const a = Math.max(0, k); const b = Math.max(0, -k);
      return merge(stand([-0.7 * k, 0.3 * Math.abs(k), -0.2], [0, 0, 0], { FL: { p: [0, -0.7 * a, 2.4 * a], r: [14 * a, 0, 0] }, FR: { p: [0, -0.7 * b, 2.4 * b], r: [14 * b, 0, 0] } }), brush(u, { amp: 5, cycles: 2 }), {
        chest: { r: [0, 0, 3 * k] }, head: { r: [1, 19 * k, 7 * k] }, ...face('open', blinks(u, [[0.49, 0.54]])), ...ears(0.5 * Math.abs(k), 5 * k),
      });
    },
  },

  // fidget: it dips the brush over its shoulder and writes one very careful word in the air, eyes narrowed, then admires it
  idle_blot: {
    seconds: 3.2,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.66, 1], [0.8, 0]]); const w = win(u, 0.18, 0.62, 0.06); const x = Math.sin(TAU * 5 * u) * w; const y = Math.cos(TAU * 5 * u) * w; const proud = win(u, 0.7, 0.96, 0.05);
      return merge(sit(0.75 * on), brush(u, { amp: 2, curl: 5 * on, drip: 10 }), {
        tail2: { r: [2 * y, 4 * x, 0] }, tail3: { r: [4 * y, 7 * x, 0] }, tail4: { r: [6 * y, 10 * x, 0] }, tail5: { r: [7 * y, 12 * x, 0] },
        chest: { r: [2 * on, 0, 5 * on] }, head: { r: [9 * on - 5 * proud, -5 * on, 21 * on + 2.5 * x + 10 * proud] }, ...face(proud > 0.4 ? 'happy' : 'open', 0.45 * w, proud > 0.5 ? 0.6 : 0), ...ears(-0.3 * on + 0.8 * proud, 4 * on),
      });
    },
  },

  // fidget: a wet-dog shake from the nose to the brush, ink flying
  idle_shake: {
    seconds: 1.4,
    pose: (t, u) => {
      const on = win(u, 0.1, 0.78, 0.08); const q = (lag) => osc(u, 7, -lag) * on;
      return merge(stand([0, 0, -0.2 - 0.6 * on], [0, 4 * q(0.2), 0]), wave(tails, u, { cycles: 7, lag: 0.13, amp: [0, 7 * on, 4 * on] }), {
        chest: { r: [0, 6 * q(0.1), 0] }, head: { r: [4 * on, 15 * q(0), 5 * q(0)] }, ...face(on > 0.3 ? 'shut' : 'open', blinks(u, [[0.84, 0.92]])), earL: { r: [0, -14 * on + 14 * q(0.12), 0] }, earR: { r: [0, 14 * on + 14 * q(0.12), 0] }, drop: { s: Math.max(HIDE, 1 - 1 * win(u, 0.24, 0.9, 0.1)) },
      });
    },
  },

  // battle: it crouches on its forepaws, rump and brush in the air
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return merge(stand([0, 1.9 * w, -0.2 - 1.3 * w], [6 * w, 0, 0]), brush(u, { amp: 2, curl: -3 * w }), { chest: { r: [2 * w, 0, 0] }, head: { r: [-5 * w, 0, 0] }, ...face('open', 0.4 * w), ...ears(-1.3 * w), tail4: { r: [0, 8 * osc(u, 2) * w, 0] } });
    },
  },

  // battle: a pounce, and the brush comes over its head and slaps down a blot; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.24, 0]]); const h = K(u, [[0.05, 0], [0.38, 1], [0.6, 1], [1, 0]]); const air = win(u, 0.02, 0.42, 0.2);
      const f = (n) => ({ p: [0, (n[0] === 'F' ? -3.2 : -1.2) * h, (n[0] === 'F' ? 2.6 : 0.5) * air], r: [(n[0] === 'F' ? -14 : 20) * air, 0, 0] });
      return merge(stand([0, 1.9 * pre - 3.2 * h, -0.2 - 1.3 * pre + 1.6 * air - 0.5 * h], [6 * pre - 9 * air + 5 * h, 0, 0], Object.fromEntries(FEET.map((n) => [n, f(n)]))), brush(u, { amp: 1, curl: -3 * pre + 14 * h, drip: 16 }), {
        chest: { r: [2 * pre + 3 * h, 0, 0] }, head: { r: [-5 * pre - 5 * h, 0, 0] }, ...face('open', 0.3, h), ...ears(-1.3 * pre - 0.8 * h),
      });
    },
  },

  // battle: hit: it squeaks, eyes screwed shut, ears flat, the tail like a bottle brush
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5);
      return merge(stand([0.4 * q, 1.5 * k, -0.2 - 1.0 * k], [-4 * k, 3 * q, 2 * q]), brush(u, { amp: 5, cycles: 2, curl: -5 * k, drip: 18 }), {
        chest: { r: [-3 * k, 0, 3 * q] }, head: { r: [-11 * k, 9 * q, 7 * q + 6 * k] }, ...face(u > 0.06 ? 'shut' : 'open', 0, 0.8 * k), ...ears(-1.8 * k), tail2: { s: 1 + 0.12 * k },
      });
    },
  },

  // battle: a smaller blow: it ducks
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return merge(stand([0, 1.2 * k, -0.2 - 1.5 * k], [2 * k, 0, 0]), brush(u, { amp: 2, curl: 2 * k }), { chest: { r: [2 * k, 0, 0] }, head: { r: [6 * k, 0, 3 * k] }, ...face(k > 0.4 ? 'shut' : 'open'), ...ears(-1.5 * k) });
    },
  },

  // battle: knocked out: it wobbles, its legs slide away, and it lies down flat with its tail over it
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const w = Math.sin(TAU * 1.5 * u) * (1 - d); const o = (n) => (n[1] === 'L' ? 1 : -1);
      return merge(stand([0.8 * w, 0.8 * j, -0.2 - 3.4 * d], [-2 * j + 1 * d, 5 * w, 0], Object.fromEntries(FEET.map((n) => [n, { p: [1.5 * o(n) * d, (n[0] === 'F' ? -1.9 : 1.6) * d, 0], r: [0, 0, 16 * o(n) * d] }]))), brush(u, { amp: 4 * (1 - d), cycles: 2, drip: 8 * (1 - d) }), {
        chest: { r: [-3 * j + 3 * d, 0, 3 * w] }, head: { r: [-9 * j + 9 * d, 10 * d + 6 * w, 6 * d], p: [0, 0, -0.6 * d] }, ...face(u > 0.05 ? 'shut' : 'open', 0, 0.7 * j), ...ears(-1.7 * d - 0.8 * j),
        tail1: { r: [-9 * d, 9 * d, 0] }, tail2: { r: [-9 * d, 11 * d, 0] }, tail3: { r: [-8 * d, 11 * d, 0] }, tail4: { r: [-4 * d, 9 * d, 0] },
      });
    },
  },

  // battle / evolution: it hops straight up, all four feet off the ground, beaming, the brush drawing a circle
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]); const a = TAU * u;
      return merge(stand([0, 0, -0.2 - 0.9 * g + 4.2 * h], [-7 * h, 3 * osc(u, 1), 0], Object.fromEntries(FEET.map((n) => [n, { p: [0, (n[0] === 'F' ? -0.6 : 0.6) * h, 3.7 * h], r: [(n[0] === 'F' ? 12 : 26) * h, 0, 0] }]))), brush(u, { amp: 1, drip: 20 }), {
        chest: { r: [-3 * k, 0, 0] }, head: { r: [2 * g - 5 * k, 7 * osc(u, 2) * k, 0] }, ...face(k > 0.3 ? 'happy' : 'open', 0, k), ...ears(1.2 * h - 0.5 * g), ...Object.fromEntries(tails.slice(1).map((n, i) => [n, { r: [(3 + i) * Math.sin(a) * k, (5 + 2 * i) * Math.cos(a) * k, 0] }])),
      });
    },
  },

  // sent out: it plops down in a heap like a spilled blot, and pops up
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.2) / 0.4); const over = win(u, 0.48, 0.98, 0.16);
      return merge(stand([0, 0, -0.2 - 3.0 * c + 0.5 * over], [0, 0, 0], Object.fromEntries(FEET.map((n) => [n, { p: [(n[1] === 'L' ? 1 : -1) * c, (n[0] === 'F' ? -1 : 1) * c, 0] }]))), brush(u, { amp: 3, curl: 3 * over, drip: 14 }), {
        body: { s: [1 + 0.06 * c, 1 + 0.04 * c, 1 - 0.1 * c + 0.03 * over] }, head: { r: [6 * c - 5 * over, 0, 0] }, ...face(u < 0.3 ? 'shut' : over > 0.5 ? 'happy' : 'open', 0, 0.7 * over), ...ears(-1.6 * c + 0.9 * over), tail1: { r: [-5 * c, 0, 0] },
      });
    },
  },

  // recalled: it sits down and bows its head
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(sit(0.8 * k), brush(u, { amp: 3, curl: 2 * k }), { chest: { r: [5 * k, 0, 0] }, head: { r: [14 * k, 0, 0] }, ...face(k > 0.4 ? 'happy' : 'open'), ...ears(-0.5 * k) }); },
  },
};

export default rigDef({ joints, clips });

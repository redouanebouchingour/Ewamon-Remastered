// Sumistoat's rig: the apprentice scribe. The model is a sculpt (sculpt/sumistoat.mjs) with its own skin weights; this file has the skeleton (its
// pivots) and the clips. Upright on planted feet (IK), a long supple back in three links (body, chest, neck), short arms held before it, and a tail of seven links that
// is its real writing hand. Seal, scroll, the sash's loose end and the falling drops each follow on a joint of their own. The face swaps parts:
// eyes, shut (∪) and happy (∩) lines, the smile and the open mouth, the ones not in use shrunk away.
import { EYES, J, TAIL_JOINTS } from '../sculpt/sumistoat.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const eyeRot = (s) => [EYES[s].pitch, 0, -EYES[s].yaw];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'neck', parent: 'chest', at: J.neck }, { name: 'head', parent: 'neck', at: J.head },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `ear${s}`, parent: 'head', at: J.ear[s] },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  { name: 'seal', parent: 'chest', at: J.seal }, { name: 'scroll', parent: 'body', at: J.scroll }, { name: 'ribbon', parent: 'chest', at: J.ribbon },
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })), { name: 'drop', parent: tails[TAIL_JOINTS - 1], at: J.drop },
];
const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const { arm, arms } = armPoser(J, {
  strike: [[0.35, -1, 0.1], [-0.1, -1, 0.0]],
  cocked: [[0.75, 0.5, -0.3], [0.1, -0.7, 0.55]],
  block: [[0.5, -0.85, 0.1], [-0.35, -0.4, 0.95]],
  wide: [[1, -0.1, 0.05], [0.75, -0.4, 0.45]],
  up: [[0.75, -0.3, 0.6], [0.35, -0.2, 0.95]],
  low: [[0.55, -0.2, -0.85], [0.2, -0.45, -0.95]],
  seal: [[0.6, -0.65, -0.55], [-0.75, -0.6, 0.45]],      // a paw on the seal
  scroll: [[0.55, 0.0, -0.9], [0.1, -0.5, -0.65]],       // down to the scroll at its hip
  palms: [[0.55, -0.6, -0.6], [-0.65, -0.65, 0.4]],
});

/** The face: eyes open (`blink` 0..1), 'shut' or 'happy'; the mouth open by `o`. */
function face(kind = 'open', blink = 0, o = 0) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null;
  return {
    ...Object.fromEntries(SIDES.flatMap((s) => [[`eye${s}`, { s: line ? HIDE : [1, 1, 1 - 0.75 * blink] }], [`shut${s}`, { s: line === 'shut' ? 1 : HIDE }], [`happy${s}`, { s: line === 'happy' ? 1 : HIDE }]])),
    smile: { s: o > 0.15 ? HIDE : 1 }, mouth: { s: o > 0.15 ? [0.7 + 0.3 * o, 1, 0.35 + 0.7 * o] : HIDE },
  };
}
const ears = (up, turn = 0) => ({ earL: { r: [-6 * up, -8 * up, turn] }, earR: { r: [-6 * up, 8 * up, turn] } });
/** Tail and trappings. The tail swings about the upright, more towards the brush; `curl` winds it in (> 0, towards the creature); `back` streams the paper behind. */
const loose = (u, { amp = 3, cycles = 1, curl = 0, back = 0, g = 1, drip = 6 } = {}) => merge(
  wave(tails, u, { cycles, lag: 0.09, amp: [0.4 * amp, 0.8 * amp, 0.7 * amp], grow: 0.1 }), Object.fromEntries(tails.slice(2).map((n) => [n, { r: [0, -curl, 0] }])),
  { seal: { r: [2 * g * osc(u, cycles * 2, 0.2) - back * 0.3, 0, 3 * g * osc(u, cycles * 2, 0.45)] }, scroll: { r: [2 * g * osc(u, cycles * 2, 0.3) + back * 0.4, 1.5 * g * osc(u, cycles * 2, 0.6), 0] }, ribbon: { r: [back + 5 * g * osc(u, cycles * 2, 0.15), 6 * g * osc(u, cycles * 2, 0.4), 0] },
    drop: { r: [drip * osc(u, cycles, -0.6), drip * 1.4 * osc(u, cycles, -0.75), 0] } },
);

const clips = {
  // straight-backed and attentive, the tail tracing slow curves; it looks up from its thoughts to either side
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.15, 0], [0.25, 14], [0.46, 14], [0.58, -12], [0.8, -12], [0.92, 0]]);
      return merge(stance([0.4 * osc(u, 1), 0.1 * osc(u, 1, 0.25), -0.25 - 0.2 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1), 0]), loose(u), {
        body: { r: [0.6 * br, -0.6 * osc(u, 1), 1.2 * osc(u, 1, 0.1)] }, chest: { r: [-1.0 * osc(u, 2, 0.1), 0.6 * osc(u, 1, 0.2), look * 0.12], s: [1 + 0.012 * br, 1 + 0.02 * br, 1] }, neck: { r: [1.0 * osc(u, 2, 0.3), look * 0.12, look * 0.3] }, head: { r: [1.2 * osc(u, 2, 0.45), look * 0.2, look * 0.65] },
        ...face('open', blinks(u, [[0.34, 0.37], [0.84, 0.87]])), ...ears(0.25 * osc(u, 2, 0.1), 0.2 * look), ...arm('L', u, [[0, 'guard']], [0, 0, 0.07 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.07 * osc(u, 2, 0.35)]),
      });
    },
  },

  // a light, quick step on its long feet, the back rippling
  walk: {
    seconds: 0.62,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.55; const A = 3.5; const x = (s === 'L' ? -1 : 1) * 1.7; const y0 = 1.3 - J.ankle[s][1];
        // toes down lifts the heel: the ankle rises with them
        const rise = (r) => (r > 0 ? 5.6 * Math.sin(r * Math.PI / 180) : 0);
        if (v < down) { const q = v / down; const r = -7 * smooth(1 - q / 0.16) + 18 * smooth((q - 0.7) / 0.3); return { p: [x, y0 + A * (2 * q - 1), rise(r) * 0.8], r: [r, 0, 0] }; }
        const q = (v - down) / (1 - down); const r = K(q, [[0, 18], [0.35, 24], [0.8, -6], [1, -7]]);
        return { p: [x * (1 - 0.2 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), rise(r) * 0.8 + 1.6 * Math.sin(Math.PI * q)], r: [r, 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return merge(stance([0.6 * osc(u, 1, 0.02), -0.2, -0.6 + 0.35 * osc(u, 2, -0.05)], [3, 1.8 * s, 3 * s], { L: foot('L'), R: foot('R') }), loose(u, { amp: 4, back: 9, g: 1.5, drip: 10 }), {
        body: { r: [4, -1.5 * s, -3 * s] }, chest: { r: [2, 1.2 * osc(u, 1, 0.05), -4 * s] }, neck: { r: [-4 + 1.2 * osc(u, 2, 0.15), 0, 2 * s] }, head: { r: [-5 + 1.4 * osc(u, 2, 0.3), 0, 3 * s] }, ...face('open'), ...ears(0.3 * osc(u, 2, 0.2)),
        ...arm('L', u, [[0, 'guard']], [0, 0.3 * s, 0.05 * osc(u, 2)]), ...arm('R', u, [[0, 'guard']], [0, -0.3 * s, 0.05 * osc(u, 2)]),
      });
    },
  },

  // fidget: it stretches up to its full height to look over something, ears pricked, sniffing
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); const sniff = Math.max(0, osc(u, 10)) * win(u, 0.24, 0.66, 0.06); const side = K(u, [[0.16, 0.6], [0.4, 1], [0.52, -0.7], [0.74, -0.7], [0.94, 0]]) * on;
      return merge(stance([0, -0.2 * on, -0.25 + 0.7 * on]), loose(u, { cycles: 2 }), {
        body: { r: [-3 * on, 0, 0] }, chest: { r: [-2 * on, 0, 5 * side] }, neck: { r: [3 * on, 0, 7 * side], p: [0, 0, 0.5 * on] }, head: { r: [2 * on - 3 * sniff, 5 * side, 14 * side], p: [0, 0, 0.4 * on] }, ...face('open', blinks(u, [[0.45, 0.49], [0.86, 0.9]])), ...ears(1.2 * on, 3 * side),
        ...arms(u, [[0, 'guard'], [0.2, 'low'], [0.76, 'low'], [0.96, 'guard']], [0, -0.5 * on, 0.35 * on]),
      });
    },
  },

  // fidget: the brush comes round before it and writes a line of characters in the air; it watches the tip, eyes narrowed, and nods
  idle_write: {
    seconds: 3.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.95, 0]]); const w = win(u, 0.2, 0.7, 0.05); const x = Math.sin(TAU * 7 * u) * w; const y = Math.cos(TAU * 7 * u) * w; const go = K(u, [[0.18, -1], [0.7, 1]]) * on; const nod = win(u, 0.72, 0.9, 0.06);
      return merge(stance([-0.5 * on, 0, -0.25 - 0.3 * on]), loose(u, { amp: 1.5, drip: 10 }), {
        tail1: { r: [0, 0, 5 * on] }, tail2: { r: [0, 0, 6 * on] }, tail4: { r: [5 * on, 2 * x - 2 * go, 0] }, tail5: { r: [7 * on + 3 * y, 4 * x - 3 * go, 0] }, tail6: { r: [6 * on + 5 * y, 7 * x - 3 * go, 0] }, tail7: { r: [8 * y, 10 * x, 0] },
        body: { r: [1 * on, 0, 3 * on] }, chest: { r: [2 * on, 0, 5 * on] }, neck: { r: [2 * on, 0, 7 * on] }, head: { r: [3 * on + 1.5 * y + 9 * nod, -4 * on, 17 * on + 2 * x] }, ...face(nod > 0.6 ? 'happy' : 'open', 0.4 * w), ...ears(0.4 * on, 3 * on),
        ...arm('R', u, [[0, 'guard'], [0.2, 'seal'], [0.76, 'seal'], [0.97, 'guard']]), ...arm('L', u, [[0, 'guard'], [0.2, 'scroll'], [0.76, 'scroll'], [0.97, 'guard']]),
      });
    },
  },

  // fidget: it pats the scroll (still there), then the seal, and lifts its chin, proud
  idle_scroll: {
    seconds: 2.8,
    pose: (t, u) => {
      const a = win(u, 0.06, 0.44, 0.1); const b = win(u, 0.44, 0.9, 0.1); const pat = Math.max(0, osc(u, 9)) * win(u, 0.16, 0.38, 0.04); const pat2 = Math.max(0, osc(u, 9)) * win(u, 0.52, 0.66, 0.03);
      return merge(stance([0.4 * a, 0, -0.25]), loose(u, { cycles: 2 }), {
        body: { r: [1 * a, 0, 3 * a] }, chest: { r: [3 * a - 4 * b, 0, 5 * a] }, neck: { r: [4 * a - 2 * b, 0, 6 * a] }, head: { r: [9 * a - 4 * b, 5 * a, 12 * a] }, ...face(b > 0.5 ? 'happy' : 'open', blinks(u, [[0.42, 0.47]])), ...ears(0.8 * b - 0.3 * a),
        ...arm('L', u, [[0, 'guard'], [0.16, 'scroll'], [0.38, 'scroll'], [0.52, 'guard']], [0, 0, 0.2 * pat]), ...arm('R', u, [[0, 'guard'], [0.42, 'guard'], [0.52, 'seal'], [0.82, 'seal'], [0.97, 'guard']], [0, 0, 0.12 * pat2]), scroll: { r: [0, 5 * pat, 0] }, seal: { s: 1 - 0.06 * pat2 },
      });
    },
  },

  // battle: it winds itself up like a spring, the brush drawn back behind it
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return merge(stance([0.5 * w, 1.0 * w, -0.25 - 1.0 * w], [0, 0, 4 * w]), loose(u, { amp: 1, back: -5 * w, curl: -3 * w }), {
        body: { r: [-3 * w, 0, 8 * w] }, chest: { r: [-3 * w, 0, 13 * w] }, neck: { r: [4 * w, 0, -9 * w] }, head: { r: [5 * w, 0, -14 * w] }, ...face('open', 0.35 * w), ...ears(-0.8 * w), tail1: { r: [0, 0, 9 * w] }, tail2: { r: [0, 0, 8 * w] }, ...arm('R', u, [[0, 'guard'], [0.85, 'block']]), ...arm('L', u, [[0, 'guard'], [0.85, 'cocked']]),
      });
    },
  },

  // battle: one stroke: the whole body whips round and the left paw goes out, the brush sweeping after it; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const h = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 21 * pre - 34 * h;
      return merge(stance([0.5 * pre, 1.0 * pre - 2.8 * h, -0.25 - 1.0 * pre - 0.8 * h], [5 * h, 0, 0], { L: { p: [0, -3.2 * step, 1.1 * air], r: [-9 * air, 0, 0] } }), loose(u, { amp: 1, back: 16 * h, curl: -3 * pre + 3 * h, drip: 14 }), {
        body: { r: [7 * h - 3 * pre, 0, 0.38 * tw] }, chest: { r: [6 * h - 3 * pre, 0, 0.62 * tw] }, neck: { r: [4 * pre - 3 * h, 0, -0.4 * tw] }, head: { r: [5 * pre - 7 * h, 0, -0.5 * tw] }, ...face('open', 0.35, h), ...ears(-0.8), tail1: { r: [0, 0, 9 * pre - 10 * h] }, tail2: { r: [0, 0, 8 * pre - 10 * h] }, tail3: { r: [0, 0, -9 * h] },
        ...arm('L', u, [[0, 'cocked'], [0.08, 'cocked'], [0.38, 'strike'], [0.62, 'strike'], [1, 'guard']]), ...arm('R', u, [[0, 'block'], [0.36, 'cocked'], [0.62, 'cocked'], [1, 'guard']]), handL: { s: 1 + 0.18 * h },
      });
    },
  },

  // battle: hit: the long back whips, a squeak, eyes screwed shut
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5);
      return merge(stance([0.4 * q, 1.4 * k, -0.25 - 0.9 * k], [-3 * k, 0, 2 * q]), loose(u, { amp: 5, cycles: 2, back: -8 * k, g: 2, drip: 18 }), {
        body: { r: [-6 * k, 3 * q, 0] }, chest: { r: [-6 * k, 0, 4 * q] }, neck: { r: [-7 * k, 4 * q, 4 * k] }, head: { r: [-7 * k, 6 * q, 6 * q + 5 * k] }, ...face(u > 0.06 ? 'shut' : 'open', 0, 0.8 * k), ...ears(-1.7 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]),
      });
    },
  },

  // battle: a smaller blow, both paws up
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return merge(stance([0, 1.0 * k, -0.25 - 1.0 * k]), loose(u, { amp: 2, back: -5 * k, curl: 2 * k }), { body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, neck: { r: [4 * k, 0, 0] }, head: { r: [5 * k, 0, 4 * k] }, ...face(k > 0.4 ? 'shut' : 'open'), ...ears(-1.4 * k), ...arms(k, [[0, 'guard'], [1, 'block']]) });
    },
  },

  // battle: knocked out: it sways, sinks on its haunches and nods off over its own seal
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const w = Math.sin(TAU * 1.5 * u) * (1 - d);
      return merge(stance([0.8 * w, 1.0 * j + 0.8 * d, -0.25 - 2.4 * d], [1 * d, 3 * w - 3 * d, 0], { L: { p: [0.8 * d, -0.8 * d, 0], r: [0, 0, 10 * d] }, R: { p: [-0.8 * d, -0.5 * d, 0], r: [0, 0, -10 * d] } }), loose(u, { amp: 3 * (1 - d), g: 1 - d, drip: 8 * (1 - d) }), {
        body: { r: [-6 * j + 9 * d, 0, 0] }, chest: { r: [-5 * j + 11 * d, -4 * d, 4 * w] }, neck: { r: [-5 * j + 8 * d, 2 * d, 2 * w] }, head: { r: [-6 * j + 5 * d, 12 * d, 5 * w + 6 * d] }, ...face(u > 0.05 ? 'shut' : 'open', 0, 0.7 * j), ...ears(-0.8 * j - 1.6 * d), ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'low']]),
        tail1: { r: [2 * d, -3 * d, 0] }, tail3: { r: [0, 9 * d, 0] }, tail4: { r: [0, 13 * d, 0] }, tail5: { r: [0, 13 * d, 0] }, tail6: { r: [0, 9 * d, 0] },
      });
    },
  },

  // battle / evolution: a leap of joy, paws up, the brush drawing a ring
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]); const a = TAU * u; const f = (o) => ({ p: [0.4 * o * h, -0.3 * h, 3.6 * h], r: [26 * h, 0, 0] });
      return merge(stance([0, 0, -0.25 - 0.9 * g + 4.0 * h], [0, 3 * osc(u, 1), 0], { L: f(1), R: f(-1) }), loose(u, { amp: 1, g: 2, drip: 18 }), {
        body: { r: [4 * g - 4 * k, 0, 0] }, chest: { r: [4 * g - 6 * k, 0, 0] }, neck: { r: [3 * g - 3 * k, 0, 0] }, head: { r: [3 * g - 2 * k, 5 * osc(u, 2) * k, 0] }, ...face(k > 0.3 ? 'happy' : 'open', 0, k), ...ears(1.1 * h - 0.4 * g), ...arms(u, [[0, 'guard'], [0.14, 'low'], [0.36, 'up'], [0.82, 'up'], [1, 'guard']]),
        ...Object.fromEntries(tails.slice(2).map((n, i) => [n, { r: [(2 + i) * Math.sin(a) * k, (3 + 1.5 * i) * Math.cos(a) * k, 0] }])),
      });
    },
  },

  // sent out: it uncurls from a crouch, up to its full height
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.2) / 0.42); const over = win(u, 0.5, 0.98, 0.16);
      return merge(stance([0, 0.4 * c, -0.25 - 2.2 * c + 0.5 * over]), loose(u, { amp: 2, curl: 5 * c, g: 1.5 }), {
        body: { r: [10 * c - 2 * over, 0, 0] }, chest: { r: [12 * c - 4 * over, 0, 0] }, neck: { r: [9 * c - 2 * over, 0, 0] }, head: { r: [-3 * c - 3 * over, 0, 0] }, ...face(u < 0.3 ? 'shut' : over > 0.5 ? 'happy' : 'open', 0, 0.6 * over), ...ears(-1.2 * c + 0.9 * over), ...arms(u, [[0, 'low'], [0.3, 'low'], [0.62, 'wide'], [1, 'guard']]),
      });
    },
  },

  // recalled: paws together and a scholar's bow
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(stance([0, 0.4 * k, -0.25 - 0.2 * k]), loose(u, { amp: 1.5 }), { body: { r: [8 * k, 0, 0] }, chest: { r: [9 * k, 0, 0] }, neck: { r: [6 * k, 0, 0] }, head: { r: [2 * k, 0, 0] }, ...face(k > 0.4 ? 'shut' : 'open'), ...ears(-0.4 * k), ...arms(u, [[0, 'guard'], [0.5, 'palms']]) }); },
  },
};

export default rigDef({ joints, clips });

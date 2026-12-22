// Dreambud's rig: a cloud that would rather be asleep. The model is a sculpt (sculpt/dreambud.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips. It is all vapour: it squashes, stretches and yawns as one, and crown, flanks, back and belt each lag behind on
// a joint; the stub feet dangle. The moon on its brow rocks like a cradle, the star pins turn, the stars about it drift on two joints. The face swaps parts: the
// weary eyes, their shut and happy lines, the mouth. Fidgets: the doze it falls into and starts out of (idle_doze), as before, and a yawn.
import { EYES, J } from '../sculpt/dreambud.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (axes) => euler([0, 1, 2].map((i) => axes.map((a) => a[i])));
const both2 = (fn) => Object.assign({}, ...SIDES.map((s) => fn(s, s === 'L' ? 1 : -1)));
/** The eyes: 'open' (`blink` 0..1 squashes them, `wide` their size), or the drawn 'shut' / 'happy' line; what is not in use is shrunk away. */
const eyes = (kind = 'open', blink = 0, wide = 1) => { const l = kind !== 'open' ? kind : blink > 0.7 ? 'shut' : null; return both2((s) => ({ [`eye${s}`]: { s: l ? HIDE : [wide, wide, wide * (1 - 0.75 * blink)] }, [`shut${s}`]: { s: l === 'shut' ? 1 : HIDE }, [`happy${s}`]: { s: l === 'happy' ? 1 : HIDE } })); };
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, ...['puffT', 'puffL', 'puffR', 'puffB', 'belt'].map((n) => ({ name: n, parent: 'body', at: J[n] })),
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'body', at: J.eye[s], rot: eyeRot(EYES[s].axes) }, { name: `shut${s}`, parent: 'body', at: J.eye[s], scale: HIDE }, { name: `happy${s}`, parent: 'body', at: J.eye[s], scale: HIDE }, { name: `star${s}`, parent: 'body', at: J.star[s] }, { name: `foot${s}`, parent: 'body', at: J.foot[s] }]),
  { name: 'moon', parent: 'body', at: J.moon }, { name: 'mouth', parent: 'body', at: J.mouth, scale: HIDE }, { name: 'drool', parent: 'belt', at: J.drool }, { name: 'skyA', parent: 'root', at: J.skyA }, { name: 'skyB', parent: 'root', at: J.skyB },
];
/** The mouth, open by `o` (0 is no mouth at all), `w` how wide. */
const mouth = (o = 0, w = 1) => ({ mouth: { s: o < 0.06 ? HIDE : [(0.35 + 0.65 * o) * w, 1, 0.2 + 0.85 * o] } });
/** The cloud: moved by `p`, turned by `r`, stretched by `k` (squashed below 0), `puff` swelling out. */
const cloud = (p, r = [0, 0, 0], k = 0, puff = 0) => ({ body: { p, r, s: [1 - 0.5 * k + 0.06 * puff, 1 - 0.5 * k + 0.06 * puff, 1 + k + 0.05 * puff] } });
/** The vapour trailing after: `lag` (its lean to the left), `back`, `out` swelling, `n` its rhythm. */
function vapour(u, { lag = 0, back = 0, out = 0, n = 2, g = 1 } = {}) {
  const b = (p) => 1 + 0.022 * g * osc(u, n, p) + 0.07 * out;
  return { puffT: { p: [lag * 0.12, back * 0.08, 0.25 * g * osc(u, n, -0.15) + 0.4 * out], r: [-back * 0.5, lag * 0.6, 0], s: b(0.1) }, puffL: { p: [0.3 * out, back * 0.05, 0.2 * g * osc(u, n, -0.05)], r: [0, lag * 0.4, 0], s: b(0.35) }, puffR: { p: [-0.3 * out, back * 0.05, 0.2 * g * osc(u, n, 0.1)], r: [0, lag * 0.4, 0], s: b(0.6) }, puffB: { p: [0, back * 0.08, 0.2 * g * osc(u, n, -0.2)], s: b(0.8) }, belt: { p: [-lag * 0.05, back * 0.06, -0.2 * g * osc(u, n, -0.1)], r: [back * 0.4, -lag * 0.3, 0], s: b(0.5) } };
}
/** What it wears and what floats by: moon and pins rocking, stars adrift; `out` flung wide, `tw` a twirl of the pins. */
function trinkets(u, { rock = 5, out = 0, tw = 0, n = 1, drip = 0, s = 1 } = {}) {
  const S = Math.max(1e-3, s + 0.12 * out);
  return { moon: { r: [0, rock * osc(u, n * 2, 0.1), 0], s: 1 + 0.04 * out }, starL: { r: [0, 5 * osc(u, n, 0.2) + tw, 0], s: 1 + 0.05 * out }, starR: { r: [0, -5 * osc(u, n, 0.5) - tw, 0], s: 1 + 0.05 * out }, drool: { s: [1 - 0.1 * drip, 1, 1 + 0.12 * osc(u, n, 0.3) + 0.5 * drip], r: [0, 3 * osc(u, n, 0.1), 0] }, skyA: { p: [0.6 * osc(u, 1, 0.2), 0, 1.0 * osc(u, 1) + 0.6 + 1.2 * Math.max(0, out)], r: [0, 3 * osc(u, 1, 0.1), 5 * osc(u, 1, 0.3)], s: S }, skyB: { p: [-0.6 * osc(u, 1, 0.4), 0, 1.0 * osc(u, 1, 0.5) + 0.6 + 1.2 * Math.max(0, out)], r: [0, -3 * osc(u, 1, 0.3), -5 * osc(u, 1, 0.05)], s: S } };
}
const feet = (u, { b = 0, tuck = 0, n = 2, sw = 6 } = {}) => ({ footL: { r: [b + sw * osc(u, n, -0.1), 0, 0], p: [0, 0, 1.0 * tuck] }, footR: { r: [b + sw * osc(u, n, 0.2), 0, 0], p: [0, 0, 1.0 * tuck] } });
const hover = (u, n = 2, a = 1.0) => a * (0.5 + 0.5 * osc(u, n, -0.1));

const clips = {
  // bobbing, blinking slowly; it looks one way, thinks better of it
  idle: {
    seconds: 5,
    pose: (t, u) => { const look = K(u, [[0, 0], [0.2, 0], [0.34, 11], [0.5, 11], [0.64, -9], [0.82, -9], [0.96, 0]]); return { ...cloud([0.5 * osc(u, 1), 0, hover(u)], [1.4 * osc(u, 2, 0.2), 2 * osc(u, 1), look], 0.018 * osc(u, 2, 0.1), 0.35 * osc(u, 2, 0.05)), ...eyes('open', Math.max(blinks(u, [[0.1, 0.2], [0.54, 0.62], [0.86, 0.96]]), 0.1 + 0.1 * osc(u, 1))), ...mouth(0), ...vapour(u, { lag: -look * 0.12 }), ...trinkets(u), ...feet(u) }; },
  },

  // it lets itself be carried along, all its vapour trailing
  walk: {
    seconds: 1,
    pose: (t, u) => ({ ...cloud([0, 0, hover(u, 1, 1.4)], [9, 3 * osc(u, 1), 3 * osc(u, 1, 0.25)], 0.03 * osc(u, 1, 0.1)), ...eyes('open', 0.12), ...mouth(0), ...vapour(u, { back: 12, n: 1, g: 1.8 }), ...trinkets(u, { rock: 8 }), ...feet(u, { b: 26, n: 1 }) }),
  },

  // fidget: one long sidelong look, unimpressed
  idle_look: {
    seconds: 3,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.24, 1], [0.74, 1], [0.95, 0]]); return { ...cloud([0.9 * on, 0, hover(u, 1)], [3 * on, 7 * on, 20 * on], -0.02 * on), ...eyes('open', 0.4 * on + blinks(u, [[0.44, 0.56]])), ...mouth(0), ...vapour(u, { lag: -9 * on, n: 1 }), ...trinkets(u), ...feet(u, { n: 1 }) }; },
  },

  // fidget: a yawn that takes all of it
  idle_yawn: {
    seconds: 3,
    pose: (t, u) => { const k = K(u, [[0.06, 0], [0.36, 1], [0.58, 1], [0.76, 0]]); const sag = win(u, 0.72, 0.98, 0.1); return { ...cloud([0, 0.3 * k, hover(u, 1) + 1.0 * k], [-9 * k + 3 * sag, 0, 0], 0.08 * k - 0.05 * sag, 1.1 * k), ...eyes(k > 0.4 ? 'shut' : 'open', Math.max(k, 0.5 * sag)), ...mouth(k + 0.05 * osc(u, 10) * k, 1.25), ...vapour(u, { out: 1.1 * k, back: -6 * k, n: 1 }), ...trinkets(u, { rock: 6, out: 0.7 * k }), ...feet(u, { tuck: 0.6 * k, n: 1 }) }; },
  },

  // fidget: it nods off, sinks, blows a little... and starts awake, denying everything
  idle_doze: {
    seconds: 3.6,
    pose: (t, u) => { const d = K(u, [[0.04, 0], [0.34, 1], [0.7, 1], [0.735, 0]]); const wake = win(u, 0.7, 0.92, 0.04); const z = 0.5 + 0.5 * osc(u, 6); return { ...cloud([0, 0, hover(u, 1) - 0.9 * d + 1.6 * wake], [10 * d - 5 * wake, 6 * d, 0], -0.05 * d + 0.08 * wake, 0.6 * z * d), ...eyes(d > 0.5 ? 'shut' : 'open', Math.max(d, 0), 1 + 0.12 * wake), ...mouth(d > 0.6 ? 0.12 + 0.2 * z : 0.45 * wake, 0.7), ...vapour(u, { out: 0.5 * z * d + 0.8 * wake, lag: 5 * d, n: 1 }), ...trinkets(u, { rock: 5 + 6 * wake, out: wake, drip: d }), ...feet(u, { n: 1, tuck: wake }) }; },
  },

  // battle: it gathers itself, darkly
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return { ...cloud([0, 1.4 * w, 1.0 * w], [-9 * w, 0, 0], -0.05 * w, 1.3 * w), ...eyes('open', 0.42 * w), ...mouth(0), ...vapour(u, { out: 1.2 * w, back: -6 * w, n: 1 }), ...trinkets(u, { out: -0.6 * w }), ...feet(u, { tuck: 0.7 * w, n: 1, sw: 2 }) }; },
  },

  // battle: and flops on you, all of it; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.08, 0], [0.38, 1], [0.6, 1], [1, 0]]); const sq = win(u, 0.36, 0.66, 0.08); return { ...cloud([0, 1.4 * pre - 3.2 * hit, 1.0 * pre + 0.5 * hit], [-9 * pre + 21 * hit, 0, 0], -0.05 * pre + 0.07 * hit - 0.12 * sq, 1.3 * pre), ...eyes('open', 0.35), ...mouth(0.5 * hit, 0.9), ...vapour(u, { out: 1.2 * pre + 0.8 * sq, back: 16 * hit - 6 * pre, n: 1 }), ...trinkets(u, { out: hit, tw: 20 * hit }), ...feet(u, { b: 24 * hit, n: 1, sw: 2 }) }; },
  },

  // battle: hit: it wobbles like a pillow that was punched
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...cloud([0.5 * sh, 1.8 * k, 0.4], [-13 * k, 5 * sh, 4 * sh], -0.11 * k + 0.07 * sh), ...eyes(u > 0.05 ? 'shut' : 'open'), ...mouth(0.5 * k, 0.8), ...vapour(u, { out: 1.3 * k, lag: 12 * sh, back: -9 * k, n: 3 }), ...trinkets(u, { out: 1.4 * k, tw: 14 * sh, rock: 10 }), ...feet(u, { b: -20 * k, n: 3 }) }; },
  },

  // battle: a smaller blow, taken with bad grace
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...cloud([0, 1.2 * k, 0.2], [-5 * k, 0, 7 * k], -0.07 * k), ...eyes('open', 0.95 * k), ...mouth(0), ...vapour(u, { out: 0.7 * k, back: -5 * k, n: 1 }), ...trinkets(u, { out: 0.4 * k }), ...feet(u, { tuck: 0.5 * k, n: 1, sw: 3 }) }; },
  },

  // battle: knocked out, which suits it: down it settles, fast asleep
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return { ...cloud([0.5 * sway, 0.6 * jolt, 0.6 * jolt - 1.6 * d], [-7 * jolt + 8 * d, 5 * sway + 9 * d, 3 * sway], 0.03 * jolt - 0.15 * d, 0.5 * d), ...eyes(u > 0.05 ? 'shut' : 'open'), ...mouth(0.6 * jolt + 0.22 * d, 0.7), ...vapour(u, { out: 0.8 * d, lag: 6 * sway + 4 * d, g: 1 - 0.8 * d }), ...trinkets(u, { rock: 5 * (1 - d), out: 0.4 * jolt - 0.6 * d, drip: d }), ...feet(u, { tuck: 1.2 * d, sw: 6 * (1 - d) }) }; },
  },

  // battle / evolution: awake for once: a spin among its own stars
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const g = win(u, 0, 0.22, 0.1); const k = K(u, [[0.12, 0], [0.36, 1], [0.78, 1], [1, 0]]); return { ...cloud([0, 0, 3.2 * k - 0.3 * g], [3 * g - 4 * k, 6 * osc(u, 2) * k, 360 * smooth((u - 0.16) / 0.66)], -0.12 * g + 0.07 * k, 0.6 * k), ...eyes('happy'), ...mouth(0.3 + 0.5 * k, 0.9), ...vapour(u, { out: 1.2 * k, n: 2, g: 1.6 }), ...trinkets(u, { out: 1.5 * k, tw: 72 * smooth(u), rock: 9 }), ...feet(u, { tuck: 0.4 * k, n: 2, sw: 10 }) }; },
  },

  // sent out: it billows up out of a wisp
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.12) / 0.42); const over = win(u, 0.48, 0.96, 0.18); return { ...cloud([0, 0, -1.0 * c + 1.0 * over], [0, 0, -40 * c], -0.24 * c + 0.07 * over, -2.4 * c + 0.9 * over), ...eyes(u < 0.3 ? 'shut' : 'open', 0.3 * (1 - over)), ...mouth(0.4 * over, 0.7), ...vapour(u, { out: 1.4 * over - 1.0 * c, n: 1 }), ...trinkets(u, { out: over, s: 1 - 0.8 * c, tw: -40 * c }), ...feet(u, { tuck: c, n: 1 }) }; },
  },

  // recalled: at last
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = smooth(u / 0.65); return { ...cloud([0, 0, 0.4 * k], [5 * k, 0, 0], -0.02 * k, 0.4 * k), ...eyes(k > 0.5 ? 'happy' : 'open'), ...mouth(0), ...vapour(u, { out: 0.5 * k, n: 1 }), ...trinkets(u, { rock: 6 }), ...feet(u, { n: 1 }) }; },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

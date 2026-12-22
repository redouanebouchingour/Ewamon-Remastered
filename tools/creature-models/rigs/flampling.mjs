// Flampling's rig: the fire chick that hangs in the air and is furious about it. The model is a sculpt (sculpt/flampling.mjs) with its own skin
// weights; this file has the skeleton (its pivots) and the clips. Head and body are one ball: it looks by turning all of itself. The stub wings
// whirr to hold it up, the feet dangle and swing after it, and four fires (the crest in two links, both wingtips, the tail) lick and flare with
// its temper. The face swaps parts: eyes, shut and happy lines, each on a joint, the ones not in use shrunk away; the lower beak opens.
import { EYES, J } from '../sculpt/flampling.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, { name: 'jaw', parent: 'body', at: J.jaw },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'body', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'body', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'body', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `leg${s}`, parent: 'body', at: J.leg[s] }, { name: `foot${s}`, parent: `leg${s}`, at: J.foot[s] },
    { name: `wing${s}`, parent: 'body', at: J.wing[s] }, { name: `wing2${s}`, parent: `wing${s}`, at: J.wing2[s] }, { name: `tip${s}`, parent: `wing2${s}`, at: J.tip[s] },
  ]),
  { name: 'crest1', parent: 'body', at: J.crest }, { name: 'crest2', parent: 'crest1', at: J.crest2 }, { name: 'tail1', parent: 'body', at: J.tail },
];

/** The face: eyes open (`blink` 0..1 squashes them shut), 'shut' or 'happy'; the beak open by `o`. */
function face(kind = 'open', blink = 0, o = 0) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null; const e = line ? HIDE : [1, 1, 1 - 0.75 * blink];
  return { eyeL: { s: e }, eyeR: { s: e }, shutL: { s: line === 'shut' ? 1 : HIDE }, shutR: { s: line === 'shut' ? 1 : HIDE }, happyL: { s: line === 'happy' ? 1 : HIDE }, happyR: { s: line === 'happy' ? 1 : HIDE }, jaw: { r: [26 * o, 0, 0] } };
}
/** The wings: `up` lifts them (degrees), `back` sweeps them behind, `beat` a flap of that many degrees, `n` flaps a clip, the hand lagging. The tips' fires stay upright. */
function wings(u, { up = 0, back = 0, beat = 13, n = 8, fold = 0, r = {} } = {}) {
  const out = {};
  for (const s of SIDES) {
    const k = s === 'L' ? -1 : 1; const a = up + (r[s] ?? 0) + beat * osc(u, n); const b = beat * 0.7 * osc(u, n, -0.14) - fold;
    out[`wing${s}`] = { r: [0, k * a, -k * back] }; out[`wing2${s}`] = { r: [0, k * b, -k * back * 0.5] }; out[`tip${s}`] = { r: [0, -k * (a + b), 0] };
  }
  return out;
}
/** The fires: `n` flickers a clip, `k` how high they burn, `back` how far they stream behind. */
function fire(u, { n = 6, k = 1, back = 0 } = {}) {
  const f = (p, a) => a * (0.6 * osc(u, n, p) + 0.4 * osc(u, n * 2, p * 1.7 + 0.3)); const S = (x) => Math.max(1e-3, x); const w = Math.min(1.1, 0.5 + 0.5 * k);
  const tip = (p) => ({ s: [S(w * (1 + f(p, 0.06))), S(w * (1 + f(p + 0.4, 0.06))), S(k * (1 + f(p + 0.2, 0.14)))], r: [-back * 0.6, 5 * osc(u, n, p + 0.5), 0] });
  return {
    crest1: { s: [S(w + f(0.1, 0.03)), S(w + f(0.5, 0.03)), S(k * (1 + f(0, 0.06)))], r: [-back * 0.35 + 1.5 * osc(u, n, 0.3), 2 * osc(u, n, 0.6), 0] }, crest2: { s: [1, 1, S(1 + f(0.35, 0.1))], r: [-back * 0.65 + 3 * osc(u, n, 0.05), 6 * osc(u, n, 0.4), 0] },
    tail1: { s: [S(w * (1 + f(0.7, 0.05))), S(w * (1 + f(0.2, 0.05))), S(k * (1 + f(0.9, 0.12)))], r: [-back * 0.4 + 3 * osc(u, n, 0.8), 5 * osc(u, n, 0.2), 0] }, tipL: tip(0.15), tipR: tip(0.65),
  };
}
/** The feet swing after the body: `b` back (+) or forward, `tuck` drawn up. */
const feet = (u, { b = 0, tuck = 0, sw = 5, n = 2 } = {}) => ({ legL: { r: [b + sw * osc(u, n, -0.1), 0, 0], p: [0, 0, 0.9 * tuck] }, legR: { r: [b + sw * osc(u, n, 0.15), 0, 0], p: [0, 0, 0.9 * tuck] }, footL: { r: [b * 0.8 + sw * 1.4 * osc(u, n, -0.25) + 26 * tuck, 0, 0] }, footR: { r: [b * 0.8 + sw * 1.4 * osc(u, n, 0) + 26 * tuck, 0, 0] } });
/** The whole ball: moved by `p`, turned by `r`, breathing out by `puff`. */
const hang = (p, r = [0, 0, 0], puff = 0) => ({ body: { p, r, s: [1 + 0.07 * puff, 1 + 0.07 * puff, 1 + 0.045 * puff] } });

const clips = {
  // it hangs there bobbing on whirring wings, glaring to one side and then to the other
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.16, 0], [0.22, 17], [0.44, 17], [0.51, -14], [0.78, -14], [0.86, 0]]);
      return { ...hang([0.5 * osc(u, 1), 0.3 * osc(u, 1, 0.25), 0.9 * osc(u, 2)], [1.5 * osc(u, 2, 0.2), 2.5 * osc(u, 1, 0.1) + look * 0.15, look], 0.15 * osc(u, 2, 0.3)), ...face('open', blinks(u, [[0.18, 0.21], [0.47, 0.5], [0.9, 0.93]])), ...wings(u, { n: 16 }), ...fire(u, { n: 10 }), ...feet(u) };
    },
  },

  // off it goes: tipped forward, wings a blur, everything streaming behind
  walk: {
    seconds: 0.6,
    pose: (t, u) => ({ ...hang([0.5 * osc(u, 1), 0, 0.8 * osc(u, 2)], [13, 3 * osc(u, 1, 0.1), 2.5 * osc(u, 1, 0.3)]), ...face('open'), ...wings(u, { n: 4, beat: 20, back: 16, up: 4 }), ...fire(u, { n: 2, back: 26 }), ...feet(u, { b: 26, sw: 6 }) }),
  },

  // fidget: right over on one side: what are YOU looking at
  idle_look: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.12, 1], [0.76, 1], [0.92, 0]]); const flip = K(u, [[0, 1], [0.42, 1], [0.5, -1], [1, -1]]);
      return { ...hang([0.8 * on * flip, -0.8 * on, 0.5 * osc(u, 2)], [3 * on, 17 * on * flip, 13 * on * flip]), ...face('open', Math.max(0.35 * on, blinks(u, [[0.24, 0.28], [0.44, 0.48], [0.7, 0.74]]))), ...wings(u, { n: 10, r: { L: 9 * on * flip, R: -9 * on * flip } }), ...fire(u, { n: 6 }), ...feet(u) };
    },
  },

  // fidget: a tantrum: it swells up, shakes from side to side, all its fires roaring, then lets it go with a sulk
  idle_huff: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.62, 1], [0.74, 0]]); const sh = osc(u, 12) * win(u, 0.18, 0.62, 0.05); const sulk = win(u, 0.68, 0.96, 0.08);
      return { ...hang([0.5 * sh, 0, 1.6 * on - 1.2 * sulk + 0.3 * Math.abs(sh)], [-5 * on + 6 * sulk, 3 * sh, 7 * sh], 1.1 * on - 0.6 * sulk), ...face(on > 0.5 ? 'shut' : 'open', 0.45 * sulk, on > 0.5 ? 0.9 : 0), ...wings(u, { n: 16, beat: 13 + 18 * on, up: 9 * on - 12 * sulk }), ...fire(u, { n: 8, k: 1 + 0.45 * on - 0.25 * sulk }), ...feet(u, { tuck: 0.8 * on, sw: 4 }) };
    },
  },

  // fidget: pleased with itself: a full loop round its own middle, and a chirp
  idle_spin: {
    seconds: 1.8,
    pose: (t, u) => {
      const dip = win(u, 0.04, 0.26, 0.09); const spin = 360 * smooth((u - 0.2) / 0.44); const hop = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.2) / 0.44))); const glad = win(u, 0.6, 0.94, 0.07);
      return { ...hang([0, 0, -1.6 * dip + 4.2 * hop + 0.5 * glad], [4 * dip - 5 * glad, 7 * glad * osc(u, 6), spin >= 360 ? 0 : spin], 0.3 * glad), ...face(glad > 0.4 || hop > 0.3 ? 'happy' : 'open', 0, glad), ...wings(u, { n: 9, beat: 11 + 7 * glad, up: 13 * hop - 9 * dip }), ...fire(u, { n: 6, k: 1 + 0.2 * hop, back: 12 * hop }), ...feet(u, { tuck: 0.7 * hop, sw: 5 }) };
    },
  },

  // battle: draws back and swells, fires low, beak shut tight
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return { ...hang([0, 1.8 * w, 1.0 * w], [-15 * w, 0, 0], 0.7 * w), ...face('open', 0.35 * w), ...wings(u, { n: 2, beat: 5, up: 24 * w, back: 18 * w }), ...fire(u, { n: 1, k: 1 - 0.25 * w, back: -6 * w }), ...feet(u, { b: -10 * w, tuck: 0.6 * w, n: 1, sw: 2 }) }; },
  },

  // battle: beak first, a little cannonball; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]);
      return { ...hang([0, 1.8 * pre - 3.4 * hit, 1.0 * pre - 1.2 * hit], [-15 * pre + 27 * hit, 0, 0], 0.7 * pre), ...face('open', 0.3, hit), ...wings(u, { n: 1, beat: 4, up: 24 * pre - 22 * hit, back: 18 * pre + 26 * hit }), ...fire(u, { n: 1, k: 0.75 + 0.6 * win(u, 0.1, 1.2, 0.3), back: 34 * hit }), ...feet(u, { b: -10 * pre + 36 * hit, n: 1, sw: 2 }) };
    },
  },

  // battle: hit: it tumbles back, eyes screwed shut
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...hang([0.5 * sh, 2.2 * k, -0.6 * k], [-15 * k, 9 * sh, 8 * sh + 5 * k], -0.6 * k), ...face(u > 0.06 ? 'shut' : 'open', 0, 0.9 * k), ...wings(u, { n: 3, beat: 14, up: 26 * k }), ...fire(u, { n: 1, k: 1 - 0.35 * k, back: -18 * k }), ...feet(u, { b: -24 * k, n: 1 }) }; },
  },

  // battle: a smaller blow, both wings before its face
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...hang([0, 1.2 * k, -0.4 * k], [5 * k, 0, 0], -0.4 * k), ...face(k > 0.4 ? 'shut' : 'open'), ...wings(u, { n: 1, beat: 3, up: 6 * k, back: -48 * k }), ...fire(u, { n: 1, k: 1 - 0.2 * k }), ...feet(u, { tuck: k, n: 1, sw: 2 }) }; },
  },

  // battle: knocked out: the wings give up, it sinks to the ground, rolls onto its side a little, its fires down to embers
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.2) / 0.55); const bump = win(u, 0.7, 0.94, 0.1); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return { ...hang([0.8 * sway, 1.0 * jolt, -6.1 * d + 0.5 * bump], [-9 * jolt - 7 * d, 6 * sway + 11 * d, 6 * sway + 5 * d], -0.4 * d), ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt), ...wings(u, { n: 6, beat: 14 * (1 - d), up: 12 * jolt - 40 * d, fold: 14 * d }), ...fire(u, { n: 3, k: 1 - 0.6 * d }), ...merge(feet(u, { sw: 4 * (1 - d), b: -40 * d }), { legL: { p: [0.5 * d, 0, 2.6 * d] }, legR: { p: [-0.5 * d, 0, 2.6 * d] } }) };
    },
  },

  // battle / evolution: up it shoots, wings high, every fire at full blaze
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.24, 0.1); const k = K(u, [[0.14, 0], [0.34, 1], [0.84, 1], [1, 0]]);
      return { ...hang([0, 0, -1.4 * g + 3.4 * k], [5 * g - 8 * k, 7 * osc(u, 3) * k, 0], 0.7 * k - 0.4 * g), ...face(k > 0.3 ? 'happy' : 'open', 0, k), ...wings(u, { n: 5, beat: 18, up: 24 * k - 12 * g }), ...fire(u, { n: 3, k: 1 + 0.5 * k - 0.2 * g }), ...feet(u, { b: 8 * k, tuck: 0.5 * g }) };
    },
  },

  // sent out: drops in as a tight ball of fluff, bursts open and shakes itself up to height
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.2) / 0.4); const over = win(u, 0.48, 0.98, 0.16);
      return { ...hang([0, 0, -3.0 * c + 1.0 * over], [10 * c - 6 * over, 0, 0], -0.5 * c + 0.7 * over), ...face(u < 0.3 ? 'shut' : 'open', 0, over), ...wings(u, { n: 4, beat: 5 + 15 * (1 - c), up: 16 * over - 10 * c, back: -36 * c }), ...fire(u, { n: 2, k: K(u, [[0, 0.4], [0.55, 1.45], [1, 1]]) }), ...feet(u, { tuck: 1.3 * c, n: 1 }) };
    },
  },

  // recalled: a stiff little bow, still cross
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...hang([0, 0.3 * k, -0.4 * k], [10 * k, 0, 0]), ...face(k > 0.4 ? 'shut' : 'open'), ...wings(u, { n: 3, beat: 8, up: -6 * k, back: -14 * k }), ...fire(u, { n: 1, k: 1 - 0.15 * k }), ...feet(u, { tuck: 0.4 * k, n: 1, sw: 2 }) }; },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

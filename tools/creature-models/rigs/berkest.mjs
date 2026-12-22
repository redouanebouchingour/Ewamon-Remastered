// Berkest's rig: the fennec trickster. The model is a sculpt (sculpt/berkest.mjs) with its own skin weights; this file has the skeleton
// and the clips. Feet planted by IK, arms posed by direction ('guard' is the rest: palms up at its sides). The three oranges (fruit1..3)
// never touch a hand: they ride on joints off the root, two circling over the right palm and one over the left, inside arcs of light
// (swirlL / swirlR). They swing round their own side and never cross the face. Ears in two links, both scarf ends, the waistcoat's
// tails, the tassel and the brush all come after. Each eye has its own slit, for a wink.
import { EYES, FRUIT, J, TAIL_JOINTS } from '../sculpt/berkest.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const eyeRot = (s) => [EYES[s].pitch, 0, -EYES[s].yaw];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `ear${s}a`, parent: 'head', at: J.ear[s] }, { name: `ear${s}b`, parent: `ear${s}a`, at: J.earTip[s] },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
    { name: `swirl${s}`, parent: 'root', at: J.swirl[s] },
  ]),
  { name: 'fez', parent: 'head', at: J.fez }, { name: 'tassel', parent: 'fez', at: J.tassel },
  { name: 'scarfA', parent: 'chest', at: J.scarf[0] }, { name: 'scarfB', parent: 'scarfA', at: J.scarf[1] }, { name: 'sashA', parent: 'chest', at: J.sash[0] }, { name: 'sashB', parent: 'sashA', at: J.sash[1] },
  { name: 'flapF', parent: 'body', at: J.flapF }, { name: 'flapB', parent: 'body', at: J.flapB },
  ...FRUIT.map((at, i) => ({ name: `fruit${i + 1}`, parent: 'root', at })),
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })),
];

// ---- pieces ---------------------------------------------------------------------------------------------------------------

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const { arm, arms } = armPoser(J, {
  cast: [[0.55, -0.9, 0.05], [0.1, -1, 0.15]],        // both palms thrown at the foe
  cock: [[0.8, 0.6, -0.15], [0.45, -0.25, 0.9]],
  high: [[0.85, -0.15, 0.45], [0.45, -0.2, 1]],
  wide: [[1, -0.05, 0.1], [0.9, -0.2, 0.45]],
  low: [[0.6, -0.1, -0.85], [0.3, -0.45, -0.85]],
  ward: [[0.55, -0.85, -0.2], [-0.45, -0.7, 0.6]],
  bow: [[0.5, -0.5, -0.7], [-0.75, -0.6, -0.05]],     // a hand laid on the belt
});
/** Eyes: 'open' with a blink 0..1, 'shut' or 'happy', the left and the right apart; the jaw by `o` degrees. */
const face = (l = 'open', blink = 0, o = 0, r = l) => {
  const e = { jaw: { r: [o, 0, 0] } }; for (const [s, kind] of [['L', l], ['R', r]]) { const k = kind === 'open' && blink > 0.7 ? 'shut' : kind; e[`eye${s}`] = { s: k === 'open' ? [1, 1, 1 - 0.75 * blink] : HIDE }; e[`shut${s}`] = { s: k === 'shut' ? 1 : HIDE }; e[`happy${s}`] = { s: k === 'happy' ? 1 : HIDE }; }
  return e;
};
const ears = (down, back = 0, tip = down * 0.7) => ({ earLa: { r: [-back, down, 0] }, earRa: { r: [-back, -down, 0] }, earLb: { r: [-back * 0.5, tip, 0] }, earRb: { r: [-back * 0.5, -tip, 0] } });
/** Everything that hangs: `fly` streams the scarf and the waistcoat behind, `lift` raises the brush, `amp` its wag. */
const loose = (u, { c = 2, g = 1, fly = 0, lift = 0, amp = 4.5, wagc = Math.max(1, Math.round(c / 2)) } = {}) => merge(wave(tails, u, { cycles: wagc, amp: [0.6 * amp * 0.3, 0, amp], lag: 0.11, grow: 0.22 }), {
  tail1: { r: [lift, 0, 0] }, tail2: { r: [lift * 0.6, 0, 0] },
  scarfA: { r: [3 * g * osc(u, c, 0.1), -4 * g * osc(u, c, 0.35) - 0.4 * fly, 0.8 * fly] }, scarfB: { r: [5 * g * osc(u, c, -0.05), -7 * g * osc(u, c, 0.18) - 0.3 * fly, 0.6 * fly + 4 * g * osc(u, c, 0)] },
  sashA: { r: [2 * g * osc(u, c, 0.3) - fly * 0.6, 3 * g * osc(u, c, 0.55), 0] }, sashB: { r: [4 * g * osc(u, c, 0.15) - fly, 5 * g * osc(u, c, 0.4), 0] },
  flapF: { r: [2 * g * osc(u, c, 0.2) + 0.2 * fly, 0, 0] }, flapB: { r: [2 * g * osc(u, c, 0.45) - 0.8 * fly, 0, 0] }, tassel: { r: [5 * g * osc(u, c, 0.15) - 0.6 * fly, 5 * g * osc(u, c, 0.4), 0] },
});
/** The oranges: `turns` round their own circles, `r` how wide; `p1..p3` push each one, `s` their size. */
const juggle = (u, { turns = 1, r = 1, phase = 0, p = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], s = 1, spin = 1 } = {}) => {
  const C = [[-13.2, -4.0, 25.7], [-13.2, -4.0, 25.7], [13.0, -3.6, 25.2]]; const out = {}; const a = TAU * (turns * u + phase);
  FRUIT.forEach((f, i) => { const at = i === 2 ? [1.3 * r * Math.sin(-a), -1.0 * r * Math.sin(a), 2.4 * r * (Math.cos(a) - 1) * 0.5 + 0] : (() => { const b = a + (i ? Math.PI : 0); const R = 3.9 * r; return [C[i][0] + 1.7 * r * Math.sin(b) - f[0], C[i][1] - 0.9 * r * Math.sin(b) - f[1], C[i][2] + R * Math.cos(b) - f[2]]; })(); out[`fruit${i + 1}`] = { p: at.map((v, k) => v + p[i][k]), r: [0, 0, 360 * spin * turns * u], s }; });
  return out;
};
const light = (u, { g = 1, s = 1, c = 1, p = [0, 0, 0] } = {}) => ({ swirlL: { r: [0, 16 * g * osc(u, c), 9 * g * osc(u, c, 0.3)], s: Math.max(HIDE, s * (1 + 0.05 * osc(u, 2 * c))), p }, swirlR: { r: [0, 16 * g * osc(u, c, 0.4), 9 * g * osc(u, c, 0.7)], s: Math.max(HIDE, s * (1 + 0.05 * osc(u, 2 * c, 0.5))), p: [-p[0], p[1], p[2]] } });
const Z = -0.45;

// ---- clips ----------------------------------------------------------------------------------------------------------------

const clips = {
  // it sways on bent knees, one hand and then the other lifting as the oranges go round
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const w = osc(u, 1, 0.05); const look = K(u, [[0, 0], [0.16, 0], [0.25, 1], [0.46, 1], [0.57, -0.9], [0.8, -0.9], [0.92, 0]]);
      return merge(stance([0.7 * w, 0.2 * osc(u, 1, 0.25), Z - 0.25 * osc(u, 2, 0.25)], [0, 1.0 * w, 0]), loose(u), ears(2 * osc(u, 2, 0.2), 0, 3 * osc(u, 2, 0.05)), face('open', blinks(u, [[0.34, 0.37], [0.86, 0.89]]), 2 + 1.5 * osc(u, 2, 0.3)), juggle(u), light(u), arm('L', u, [[0, 'guard']], [0, 0, 0.12 * osc(u, 1, 0.1)]), arm('R', u, [[0, 'guard']], [0, 0, 0.12 * osc(u, 2, 0.3)]), {
        body: { r: [1 + 0.8 * br, -1.2 * w, 1.6 * osc(u, 1, 0.12)] }, chest: { r: [-1.4 * osc(u, 2, 0.1), 0, 2 * osc(u, 1, 0.15)], s: [1 + 0.012 * br, 1 + 0.02 * br, 1] }, head: { r: [1.6 * osc(u, 2, 0.4), 4 * look, 11 * look] }, earLa: { r: [0, 0, 7 * look] }, earRa: { r: [0, 0, 7 * look] }, handL: { r: [4 * osc(u, 1, 0.3), 0, 0] }, handR: { r: [4 * osc(u, 2, 0.5), 0, 0] },
      });
    },
  },

  // a prowling strut, the oranges floating along at its sides
  walk: {
    seconds: 0.74,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.56; const A = 4.2; const x = (s === 'L' ? -1 : 1) * 2.6; const y0 = 0.6 - J.ankle[s][1]; const rise = (r) => (r > 0 ? 4.4 * Math.sin((r * Math.PI) / 180) : 0);
        if (v < down) { const q = v / down; const r = -9 * smooth(1 - q / 0.18) + 20 * smooth((q - 0.7) / 0.3); return { p: [x, y0 + A * (2 * q - 1), rise(r)], r: [r, 0, 0] }; }
        const q = (v - down) / (1 - down); const r = K(q, [[0, 20], [0.35, 30], [0.8, -8], [1, -9]]); return { p: [x, y0 + A * (1 - 2 * smooth(q)), rise(r) + 1.5 * Math.sin(Math.PI * q)], r: [r, 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return merge(stance([0.6 * osc(u, 1, 0.02), -0.3, Z - 0.5 + 0.4 * osc(u, 2, -0.05)], [3, 2 * s, 4 * s], { L: foot('L'), R: foot('R') }), loose(u, { c: 2, g: 1.3, fly: 12, amp: 7, wagc: 1, lift: 3 }), ears(2 * osc(u, 2, 0.15), 12, 5 * osc(u, 2, -0.02)), face('open', 0, 3), juggle(u, { turns: 1, p: [[1, 2, -1], [1, 2, -1], [-1, 2, -1]] }), light(u, { p: [-1, 2, -1] }), arm('L', u, [[0, 'guard']], [0, 0.3 * s, 0.1 * osc(u, 2, 0.2)]), arm('R', u, [[0, 'guard']], [0, -0.3 * s, 0.1 * osc(u, 2, 0.3)]), { body: { r: [3, -2 * s, -4 * s] }, chest: { r: [2, 0, -5 * s] }, head: { r: [-5 + 1.6 * osc(u, 2, 0.1), 2 * s, 5 * s] } });
    },
  },

  // fidget: the ears hear it first; the head follows, one brow of an eye half shut
  idle_look: {
    seconds: 2.7,
    pose: (t, u) => { const e = K(u, [[0, 0], [0.08, 1], [0.46, 1], [0.56, -1], [0.82, -1], [0.95, 0]]); const a = K(u, [[0.06, 0], [0.22, 1], [0.5, 1], [0.66, -0.9], [0.84, -0.9], [0.97, 0]]); const on = win(u, 0.03, 0.96, 0.12); return merge(stance([0.7 * a, 0, Z - 0.5 * on]), loose(u), ears(-3 * on), face('open', Math.max(0.35 * on, blinks(u, [[0.3, 0.34]])), 2), juggle(u), light(u), arms(0, [[0, 'guard']], [0, 0, 0.08 * on]), { earLa: { r: [0, 0, 24 * e] }, earRa: { r: [0, 0, 24 * e] }, body: { r: [1 * on, 0, 4 * a] }, chest: { r: [2 * on, 0, 7 * a] }, head: { r: [1 * on, 9 * a, 20 * a] } }); },
  },

  // fidget: a showman's bow, one hand on the belt, the other flung wide with the oranges over it, and a wink on the way up
  idle_bow: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.24, 1], [0.52, 1], [0.76, 0]]); const wink = win(u, 0.66, 0.92, 0.05); const out = win(u, 0.06, 0.62, 0.12);
      return merge(stance([-0.5 * on, 1.0 * on, Z - 0.7 * on], [2 * on, 0, 0]), loose(u, { c: 2, amp: 5 + 4 * on, lift: -5 * on }), ears(4 * on, -5 * on), face(wink > 0.5 ? 'happy' : on > 0.6 ? 'shut' : 'open', 0, 2 + 5 * wink, on > 0.6 ? 'shut' : 'open'), juggle(u, { turns: 1, p: [[-1.6 * out, 0, 0.8 * out], [-1.6 * out, 0, 0.8 * out], [0, 0, 1.6 * out]] }), light(u, { p: [0, 0, 0.8 * out] }), arm('L', u, [[0, 'guard'], [0.2, 'bow'], [0.56, 'bow'], [0.78, 'guard']]), arm('R', u, [[0, 'guard'], [0.2, 'wide'], [0.56, 'wide'], [0.78, 'guard']]), { body: { r: [11 * on, 0, 0] }, chest: { r: [12 * on, 0, -5 * on] }, head: { r: [3 * on, 7 * wink, 9 * wink] } });
    },
  },

  // fidget: one orange hops up onto the fez and balances there, wobbling, while it dares not breathe
  idle_balance: {
    seconds: 3.4,
    pose: (t, u) => {
      const up = K(u, [[0.06, 0], [0.24, 1], [0.76, 1], [0.92, 0]]); const arcUp = win(u, 0.06, 0.25, 0.09) + win(u, 0.75, 0.93, 0.09); const w = osc(u, 5) * win(u, 0.24, 0.76, 0.06);
      // from over the left hand, out and up beside the ear, onto the crown
      const to = [-13.0 + 0.4 + 0.9 * w, 3.0, 13.0]; const a = TAU * u; const rest = [1.3 * Math.sin(-a), -1.0 * Math.sin(a), 1.2 * (Math.cos(a) - 1)];
      return merge(stance([0.5 * w, 0, Z - 0.3 * up], [0, 1.4 * w, 0]), loose(u, { c: 4, amp: 4 + 2 * up }), ears(10 * up + 3 * w, 0, 8 * up), face('open', blinks(u, [[0.44, 0.47], [0.95, 0.98]]), 2 + 4 * up), juggle(u, { turns: 1, p: [[0, 0, 0], [0, 0, 0], [0, 0, 0]] }), light(u, { s: 1 }), arm('L', u, [[0, 'guard'], [0.24, 'wide'], [0.76, 'wide'], [0.94, 'guard']], [0, 0, 0.2 * w]), arm('R', u, [[0, 'guard']], [0, 0, -0.2 * w]), {
        fruit3: { p: rest.map((v, k) => -v * up + to[k] * up + [0.8, -1.5, 5.5][k] * arcUp * (k === 2 ? 0.7 : 1)), r: [0, 0, 0] }, body: { r: [0, -1.2 * w, 0] }, chest: { r: [-2 * up, -1.5 * w, 0] }, head: { r: [-3 * up, -2.5 * w, 0] },
      });
    },
  },

  // battle: it drops back, both hands cocked, the oranges gathering and swelling behind them
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(stance([0, 1.6 * w, Z - 1.3 * w], [0, 0, -4 * w]), loose(u, { c: 1, g: 0.5, amp: 3, lift: 5 * w }), ears(0, 20 * w), face('open', 0.3 * w, 2), juggle(u, { turns: 0, r: 1 - 0.35 * w, p: [[1.5 * w, 4 * w, 0.5 * w], [1.5 * w, 4 * w, 1.5 * w], [-1.5 * w, 4 * w, 1.5 * w]], s: 1 + 0.12 * w }), light(u, { g: 0.3, s: 1 - 0.1 * w, p: [-1.5 * w, 4 * w, 0.5 * w] }), arms(u, [[0, 'guard'], [0.85, 'cock']]), { body: { r: [-3 * w, 0, -5 * w] }, chest: { r: [-4 * w, 0, -8 * w] }, head: { r: [4 * w, 0, 12 * w] } }); } },

  // battle: palms out, and the oranges go like shot; they land at u = 0.4 and curve home
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.05, 0], [0.34, 1], [0.62, 1], [1, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const go = K(u, [[0.08, 0], [0.4, 1], [0.52, 1], [1, 0]]);
      return merge(stance([0, 1.6 * pre - 3.2 * hit, Z - 1.3 * pre - 1.2 * hit], [6 * hit, 0, -4 * pre], { R: { p: [0, -4.0 * step, 1.2 * air], r: [-9 * air, 0, 0] } }), loose(u, { c: 1, g: 0.5, amp: 3, fly: 26 * hit, lift: 5 * pre + 2 * hit }), ears(0, 20 * pre + 18 * hit), face('open', 0.2, 2 + 16 * hit), juggle(u, { turns: 0, r: 1 - 0.35 * pre - 0.2 * go, p: [[1.5 * pre + 7 * go, 4 * pre - 13 * go, 0.5 * pre - 5 * go], [1.5 * pre + 9 * go, 4 * pre - 14 * go, 1.5 * pre - 3 * go], [-1.5 * pre - 8 * go, 4 * pre - 13 * go, 1.5 * pre - 5 * go]], s: 1.12 + 0.1 * go }), light(u, { g: 0.3, s: 0.9 - 0.2 * go, p: [-1.5 * pre - 5 * go, 4 * pre - 6 * go, -3 * go] }), arms(u, [[0, 'cock'], [0.06, 'cock'], [0.32, 'cast'], [0.62, 'cast'], [1, 'guard']]), { body: { r: [-3 * pre + 7 * hit, 0, -5 * pre] }, chest: { r: [-4 * pre + 6 * hit, 0, -8 * pre] }, head: { r: [4 * pre - 10 * hit, 0, 12 * pre] } });
    },
  },

  // battle: hit. Thrown back on its heels, the oranges scattering
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge(stance([0.5 * q, 1.8 * k, Z - 1.0 * k], [-4 * k, 0, 2 * q]), loose(u, { g: 1.6, fly: -16 * k, lift: 4 * k }), ears(26 * k, 12 * k, 18 * k), face(u > 0.06 ? 'shut' : 'open', 0, 2 + 17 * k), juggle(u, { turns: 0, r: 1 + 0.35 * k, p: [[-1.6 * k, 1.5 * k, 2 * k + q], [-2.4 * k, 1 * k, -1.5 * k], [2.4 * k, 1.5 * k, 2 * k - q]] }), light(u, { s: 1 - 0.5 * k }), arms(k, [[0, 'guard'], [1, 'wide']]), { body: { r: [-7 * k, 2 * q, 0] }, chest: { r: [-7 * k, 0, 5 * q] }, head: { r: [-12 * k, 6 * q, 6 * q + 6 * k] } }); } },

  // battle: a smaller blow, taken on crossed forearms
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(stance([0, 1.2 * k, Z - 1.2 * k]), loose(u, { c: 1, g: 0.6, fly: -5 * k }), ears(6 * k, 20 * k), face('open', 0.6 * k, 2), juggle(u, { turns: 0, r: 1 - 0.2 * k, p: [[0, 1.5 * k, -1 * k], [0, 1.5 * k, 0], [0, 1.5 * k, -1 * k]] }), light(u, { g: 0.4 }), arms(k, [[0, 'guard'], [1, 'ward']]), { body: { r: [2 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [8 * k, 0, 4 * k] } }); } },

  // battle: knocked out. The light goes out, the oranges drop and roll, and it sinks onto its heels
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const q = Math.sin(TAU * 1.5 * u) * (1 - d); const drop = (a, z, b) => { const f = Math.min(1, Math.max(0, (u - a) / 0.26)); const g = Math.min(1, Math.max(0, (u - a - 0.26) / 0.2)); return z * f * f + b * 4 * g * (1 - g); };
      const roll = smooth((u - 0.4) / 0.5);   // the root sinks with it: the oranges are lifted back by as much
      return merge(stance([0.8 * q, 1.2 * j + 0.8 * d, Z - 3.6 * d], [2 * d, 2 * q + 2 * d, 0], { L: { p: [0.6 * d, 0.3 * d, 0], r: [0, 0, 8 * d] }, R: { p: [-0.6 * d, -0.3 * d, 0], r: [0, 0, -8 * d] } }), loose(u, { c: 1, g: 1 - d, amp: 4 * (1 - d), lift: 5 * d }), ears(14 * j + 24 * d, 20 * d, 16 * d), face(u > 0.05 ? 'shut' : 'open', 0, 2 + 12 * j + 3 * d), { fruit1: { p: [-1.4 * roll, -2 * roll, -drop(0.12, 27.7, -2) + 0.45 + 3.6 * d], r: [40 * roll, -90 * roll, 0] }, fruit2: { p: [1.6 * roll, -3.4 * roll, -drop(0.08, 19.9, -2.4) + 0.45 + 3.6 * d], r: [60 * roll, 80 * roll, 0] }, fruit3: { p: [0.6 * roll, -3.0 * roll, -drop(0.16, 23.3, -2.2) + 0.45 + 3.6 * d], r: [70 * roll, 40 * roll, 0] } }, light(u, { s: Math.max(0, 1 - 2.4 * d) }), arms(u, [[0, 'guard'], [0.14, 'wide'], [0.74, 'low']]), {
        body: { r: [-6 * j + 12 * d, 0, 0] }, chest: { r: [-6 * j + 13 * d, 3 * d, 4 * q] }, head: { r: [-11 * j + 13 * d, 9 * d, 6 * q] }, tassel: { r: [-14 * d, 0, 0] },
      });
    },
  },

  // battle / evolution: a leap with both hands high, the oranges whirling round them
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.84, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.84, 1], [1, 0]]); const f = (s) => ({ p: [s === 'L' ? -0.6 * h : 0.6 * h, -0.5 * h, 4.4 * h], r: [26 * h, 0, 0] });
      return merge(stance([0, 0, Z - 1.4 * g + 5.0 * h], [0, 3 * osc(u, 1), 0], { L: f('L'), R: f('R') }), loose(u, { c: 3, g: 1.5, amp: 9, lift: 2 * k }), ears(12 * h - 6 * g, 0, 16 * h - 8 * g), face(k > 0.3 ? 'happy' : 'open', 0, 2 + 15 * k), juggle(u, { turns: 2, r: 1, p: [[-0.6 * k, 0, 7.5 * k], [-0.6 * k, 0, 7.5 * k], [0.6 * k, 0, 7.5 * k]], s: 1 + 0.12 * k }), light(u, { g: 2, c: 2, s: 1 + 0.14 * k, p: [0.6 * k, 0, 7.5 * k] }), arms(u, [[0, 'guard'], [0.14, 'guard'], [0.34, 'high'], [0.82, 'high'], [1, 'guard']]), { body: { r: [5 * g - 4 * k, 0, 0] }, chest: { r: [5 * g - 7 * k, 0, 0] }, head: { r: [4 * g - 6 * k, 4 * osc(u, 2) * k, 0] } });
    },
  },

  // sent out: it lands in a crouch with nothing in its hands, and up spring the oranges
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.22) / 0.44); const o = win(u, 0.55, 0.98, 0.16); const pop = smooth((u - 0.3) / 0.36); return merge(stance([0, -0.3 * c, Z - 3.4 * c + 0.4 * o]), loose(u, { c: 2, amp: 7, g: 1 + o, fly: 10 * c }), ears(14 * c - 5 * o, 22 * c, 12 * c - 8 * o), face(u < 0.26 ? 'shut' : 'open', 0, 2 + 11 * o), juggle(u, { turns: 0, r: 0.3 + 0.7 * pop, p: [[3 * (1 - pop), 0, -7 * (1 - pop) + 1.6 * o], [3 * (1 - pop), 0, -5 * (1 - pop) + 0.6 * o], [-3 * (1 - pop), 0, -8 * (1 - pop) + 1.6 * o]], s: Math.max(HIDE, pop + 0.12 * o) }), light(u, { s: Math.max(HIDE, pop + 0.15 * o) }), arms(u, [[0, 'low'], [0.26, 'low'], [0.6, 'high'], [1, 'guard']]), { body: { r: [12 * c - 2 * o, 0, 0] }, chest: { r: [10 * c - 4 * o, 0, 0] }, head: { r: [5 * c - 5 * o, 0, 0] } }); } },

  // recalled: a small bow and a wink
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(stance([0, 0.4 * k, Z - 0.4 * k]), loose(u, { c: 2, amp: 5 }), ears(2 * k), face(k > 0.5 ? 'happy' : 'open', 0, 2 + 4 * k, 'open'), juggle(u, { turns: 0, r: 1 }), light(u), arm('L', u, [[0, 'guard'], [0.5, 'bow']]), arm('R', u, [[0, 'guard']]), { body: { r: [6 * k, 0, 0] }, chest: { r: [7 * k, 0, 0] }, head: { r: [3 * k, 7 * k, 6 * k] } }); } },
};

export default rigDef({ joints, clips });

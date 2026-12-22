// Archonosis's rig: a sorcerer who drifts rather than walks, and never hurries. The model is a sculpt (sculpt/archonosis.mjs) with its own skin
// weights; this file has the skeleton (its pivots) and the clips. The orb rides over its right hand on a joint of its own, off the chest, turning once
// a loop while the flames round it rock; the robe swings in four parts, the sleeves' bells stay plumb, the ghost's tail
// is a chain of seven. Its mask cannot move, so the five eyes do the acting: they blink one after another, narrow and flare. Fidget: it
// draws the storm out between both hands (idle_conjure), as before.
import { EYES, FIVE, HANDS, J, TAIL_JOINTS } from '../sculpt/archonosis.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { armPoser } from './lib/kit.mjs';
import { add, euler, matR, mm, mv, sub, tr, unit } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (axes) => euler([0, 1, 2].map((i) => axes.map((a) => a[i])));
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const NAMES = FIVE.map((f) => f[0]);
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'fan', parent: 'head', at: J.fan },
  ...NAMES.map((n) => ({ name: `eye${n}`, parent: 'head', at: EYES[n].at, rot: eyeRot(EYES[n].axes) })), { name: 'shut', parent: 'head', at: EYES.C.at, scale: HIDE },
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s], rot: eyeRot(s === 'L' ? HANDS.L : [HANDS.R[0].map((v) => -v), HANDS.R[1], HANDS.R[2]]) }, { name: `cuff${s}`, parent: `fore${s}`, at: J.cuff[s] }]),
  { name: 'orb', parent: 'chest', at: J.orb }, { name: 'licks', parent: 'orb', at: J.orb },
  { name: 'robe', parent: 'chest', at: J.robe }, { name: 'robeB', parent: 'robe', at: J.robeB }, { name: 'robeL', parent: 'robe', at: J.robeL }, { name: 'robeR', parent: 'robe', at: J.robeR },
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })), { name: 'wisps', parent: 'body', at: J.wisps },
];

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const { arm: aim } = armPoser(J, {
  open: [[0.85, -0.2, -0.35], [0.5, -0.85, 0.35]], cast: [[0.6, -0.8, 0.1], [0.05, -1, 0.35]], high: [[0.9, -0.2, 0.3], [0.3, -0.35, 1]], back: [[0.8, 0.5, -0.4], [0.6, 0.2, 0.6]], ward: [[0.6, -0.75, -0.1], [-0.55, -0.7, 0.55]], limp: [[0.5, -0.1, -0.9], [0.25, -0.4, -0.85]], gather: [[0.45, -0.75, -0.45], [-0.3, -0.95, 0.15]],
});
const REST = Object.fromEntries(SIDES.map((s) => [s, sub(J.wrist[s], J.elbow[s])]));
const HOLD = sub(J.orb, J.wrist.R);   // from the wrist up to the orb
/** An arm with its bell hanging plumb: the cuff undoes most of what arm and forearm did, `lag` swinging it. */
function arm(s, u, keys, sway = [0, 0, 0], lag = 0) {
  const p = aim(s, u, keys, sway); const M = mm(matR(p[`arm${s}`].r), matR(p[`fore${s}`].r)); const back = euler(tr(M));
  return { ...p, [`cuff${s}`]: { r: [back[0] * 0.55 + lag, back[1] * 0.55, back[2] * 0.4] } };
}
/** Where the orb goes to stay over the right hand in this pose, `up` lifting it off. */
function carry(pose, up = 0, more = [0, 0, 0]) {
  const A = matR(pose.armR.r); const F = mm(A, matR(pose.foreR.r)); const el = add(J.shoulder.R, mv(A, sub(J.elbow.R, J.shoulder.R))); const wr = add(el, mv(F, REST.R));
  return { p: sub(add(add(wr, HOLD), add(more, [0, 0, up])), J.orb) };
}
/** Both arms and the orb: `L` / `R` key lists, `o` { up, more, s, spin }. */
function hands(u, L, R, { sway = 0.05, n = 2, lag = 0, o = {}, flexL = 0, flexR = 0 } = {}) {
  const a = arm('L', u, L, [0, 0, sway * osc(u, n, 0.1)], lag + 3 * osc(u, n, -0.1)); const b = arm('R', u, R, [0, 0, sway * osc(u, n, 0.3)], lag + 3 * osc(u, n, 0.1));
  const spin = o.spin ?? 0; const ax = unit([0.12, -1, 0.3]);
  return { ...a, ...b, handL: { r: [flexL + 5 * osc(u, n, 0), 0, 0] }, handR: { r: [flexR + 3 * osc(u, n, 0.3), 0, 0] }, orb: { ...carry(b, o.up ?? 0.25 * osc(u, n, 0.15), o.more), r: turnAbout(ax, spin), s: o.s ?? 1 }, licks: { r: turnAbout(ax, (o.rock ?? 14) * osc(u, 1, 0.2) - spin), s: o.fire ?? 1 + 0.05 * osc(u, 4) } };
}
/** `deg` about the unit axis `a`, as rotate([rx, ry, rz]) angles. */
function turnAbout(a, deg) {
  const t = (deg * Math.PI) / 180; const c = Math.cos(t); const s = Math.sin(t); const [x, y, z] = a; const k = 1 - c;
  return euler([[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]]);
}
/** The five eyes: `open(n, i)` 0..1 for each, `k` how wide; all at 0 they give way to five dark lines. */
function gaze(open = 1, k = 1) {
  const f = typeof open === 'function' ? open : () => open; const v = NAMES.map((n, i) => f(n, i)); const all = Math.max(...v) < 0.14;
  return { ...Object.fromEntries(NAMES.map((n, i) => [`eye${n}`, { s: all ? HIDE : n === 'C' ? [k * Math.max(0.1, v[i]), 1, k] : [k, 1, k * Math.max(0.1, v[i])] }])), shut: { s: all ? 1 : HIDE } };
}
/** A blink that runs from eye to eye. */
const ripple = (u, at, len = 0.05, step = 0.012) => (n, i) => Math.min(...at.map((a) => 1 - win(u, a + i * step, a + i * step + len, 0.014)));
/** Robe and tail: `back` streams them, `lift` blows the hem out, `g` the sway, `drag` the tail's trail. */
function drift(u, { back = 0, lift = 0, g = 1, n = 1, drag = back, amp = 4, curl = 0 } = {}) {
  return {
    robe: { r: [back * 0.3 + 0.8 * g * osc(u, n, 0.2), 0, 1.0 * g * osc(u, n, 0.4)] }, robeB: { r: [back * 0.7 + lift + 2.2 * g * osc(u, n, 0), 0, 0] }, robeL: { r: [back * 0.5 + 1.4 * g * osc(u, n, 0.3), -lift * 0.8 - 2 * g * osc(u, n, 0.55), 0] }, robeR: { r: [back * 0.5 + 1.4 * g * osc(u, n, 0.8), lift * 0.8 + 2 * g * osc(u, n, 0.05), 0] },
    ...merge(wave(tails, u, { cycles: n, lag: 0.13, amp: [amp * 0.4, amp, amp * 0.5], grow: 0.1 }), Object.fromEntries(tails.map((t, i) => [t, { r: [i === 0 ? drag : drag * 0.12, curl * (i > 1 ? 1 : 0), 0] }]))), wisps: { p: [0.4 * osc(u, n, 0.3), 0, 0.5 * osc(u, n)], r: [0, 5 * osc(u, n, 0.1), 0] },
  };
}
const hover = (u, n = 1, a = 0.9) => a * (0.5 + 0.5 * osc(u, n, -0.1));

const clips = {
  // adrift and unblinking; well, almost: a blink runs from eye to eye
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.14, 0], [0.26, 13], [0.48, 13], [0.6, -12], [0.82, -12], [0.95, 0]]);
      return { body: { p: [0.4 * osc(u, 1), 0, hover(u, 2)], r: [1.2 * osc(u, 1, 0.2), 1.4 * osc(u, 1), 0] }, chest: { r: [1 * osc(u, 2, 0.2), 0, look * 0.15], s: [1 + 0.01 * osc(u, 2), 1, 1 + 0.01 * osc(u, 2)] }, head: { r: [1.2 * osc(u, 2, 0.4), look * 0.15, look] }, fan: { r: [1.2 * osc(u, 2, 0.3), 0, 0] }, ...gaze(ripple(u, [0.3, 0.72])), ...hands(u, [[0, 'guard']], [[0, 'guard']], { o: { spin: 360 * u } }), ...drift(u) };
    },
  },

  // it glides, robe and tail streaming, the storm carried before it like a lantern
  walk: {
    seconds: 2,
    pose: (t, u) => ({ body: { p: [0, 0, 0.6 + hover(u, 2)], r: [11, 1.5 * osc(u, 2), 0] }, chest: { r: [2, 0, 2 * osc(u, 2, 0.2)] }, head: { r: [-10 + osc(u, 2, 0.3), 0, -1.5 * osc(u, 2)] }, fan: { r: [2 * osc(u, 2), 0, 0] }, ...gaze(0.85), ...hands(u, [[0, 'back']], [[0, 'guard']], { n: 2, lag: 14, o: { spin: 360 * u, rock: 8 } }), ...drift(u, { back: 13, drag: 24, g: 1.5, amp: 6, n: 2 }) }),
  },

  // fidget: it leans in and looks you over, two eyes at a time
  idle_look: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.78, 1], [0.95, 0]]);
      return { body: { p: [0.8 * on, 0, hover(u, 1)], r: [3 * on, 3 * on, 2 * on] }, chest: { r: [4 * on, 0, 6 * on] }, head: { r: [1 * on, 9 * on, 15 * on] }, ...gaze((n) => 1 - on * (n === 'AL' || n === 'BR' ? 0.75 * win(u, 0.22, 0.48, 0.05) : n === 'AR' || n === 'BL' ? 0.75 * win(u, 0.5, 0.76, 0.05) : 0), 1 + 0.06 * on), ...hands(u, [[0, 'guard'], [0.2, 'ward'], [0.76, 'ward'], [1, 'guard']], [[0, 'guard']], { n: 1, flexL: -16 * on, o: { spin: 360 * u } }), ...drift(u) };
    },
  },

  // fidget: both hands at the storm: it draws it out, and it swells and whirls between them
  idle_conjure: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0.02, 0], [0.24, 1], [0.76, 1], [0.97, 0]]); const beat = Math.max(0, osc(u, 4)) * on; const spin = 360 * 2 * smooth((u - 0.06) / 0.88);
      return { body: { p: [0, 0, hover(u, 1) + 1.0 * on], r: [-2 * on, 0, -5 * on] }, chest: { r: [-1 * on, 0, -9 * on] }, head: { r: [3 * on, 0, -6 * on] }, fan: { r: [-4 * beat, 0, 0] }, ...gaze(1 - 0.35 * on + 0.35 * beat, 1 + 0.08 * beat), ...hands(u, [[0, 'guard'], [0.24, 'cast'], [0.76, 'cast'], [1, 'guard']], [[0, 'guard']], { sway: 0.05 + 0.07 * on, o: { spin, s: 1 + 0.2 * on + 0.08 * beat, up: 0.9 * on, more: [1.0 * on, 0, 0], fire: 1 + 0.12 * on, rock: 14 + 30 * on } }), ...drift(u, { lift: 10 * on, g: 1 + on, amp: 6, n: 2 }) };
    },
  },

  // battle: the storm is drawn back, all five eyes narrow
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return { body: { p: [0, 1.4 * w, 0.4 + 1.0 * w], r: [-8 * w, 0, -10 * w] }, chest: { r: [-3 * w, 0, -12 * w] }, head: { r: [8 * w, 0, 19 * w] }, ...gaze(1 - 0.5 * w), ...hands(u, [[0, 'guard'], [0.85, 'ward']], [[0, 'guard'], [0.85, 'back']], { n: 1, sway: 0, lag: -8 * w, o: { spin: 90 * w, s: 1 + 0.12 * w, up: 0.3 * w } }), ...drift(u, { back: -8 * w, drag: -8 * w, lift: 4 * w, amp: 2 }) }; },
  },

  // battle: it is hurled; it lands at u = 0.4 and comes back to the hand
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.08, 0], [0.38, 1], [0.6, 1], [1, 0]]);
      return { body: { p: [0, 1.4 * pre - 2.0 * hit, 0.4 + 1.0 * pre], r: [-8 * pre + 13 * hit, 0, -10 * pre + 8 * hit] }, chest: { r: [-3 * pre + 4 * hit, 0, -12 * pre + 14 * hit] }, head: { r: [8 * pre - 14 * hit, 0, 19 * pre - 16 * hit] }, ...gaze(0.5 + 0.5 * hit, 1 + 0.15 * hit), ...hands(u, [[0, 'ward'], [0.36, 'back'], [0.62, 'back'], [1, 'guard']], [[0, 'back'], [0.08, 'back'], [0.36, 'cast'], [0.62, 'cast'], [1, 'guard']], { n: 1, sway: 0, lag: 16 * hit, flexR: 30 * hit, o: { spin: 90 + 270 * smooth(u), s: 1.12 + 0.35 * hit, more: [2.0 * hit, -4.6 * hit, -0.6 * hit], fire: 1 + 0.2 * hit } }), ...drift(u, { back: -8 * pre + 15 * hit, drag: -8 * pre + 20 * hit, lift: 6 * hit, amp: 3 }) };
    },
  },

  // battle: hit: thrown back, every eye shut, the storm nearly out
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { body: { p: [0.5 * sh, 1.6 * k, 0.4], r: [-12 * k, 4 * sh, 4 * sh] }, chest: { r: [-5 * k, 0, 4 * sh] }, head: { r: [-7 * k, 7 * sh, 6 * sh] }, fan: { r: [-5 * k, 0, 0] }, ...gaze(u > 0.05 ? 0 : 1), ...hands(u, [[0, 'guard'], [0.2, 'back']], [[0, 'guard'], [0.2, 'open']], { sway: 0.04, lag: -14 * k, o: { spin: 60 * k, s: 1 - 0.3 * k, up: 0.8 * k, more: [-0.6 * k + 0.4 * sh, 0, 0] } }), ...drift(u, { back: -10 * k, drag: -12 * k, lift: 8 * k, n: 2 }) }; },
  },

  // battle: a smaller blow: a sleeve before its face
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { body: { p: [0, 1.1 * k, 0.4], r: [-3 * k, 0, -7 * k] }, chest: { r: [2 * k, 0, -5 * k] }, head: { r: [3 * k, 0, 5 * k] }, ...gaze(1 - 0.75 * k), ...hands(u, [[0, 'guard'], [0.35, 'ward'], [0.6, 'ward'], [1, 'guard']], [[0, 'guard']], { n: 1, sway: 0, flexL: -20 * k, lag: -5 * k, o: { spin: 20 * k, s: 1 - 0.1 * k } }), ...drift(u, { back: -6 * k, drag: -5 * k, amp: 2 }) }; },
  },

  // battle: knocked out: the storm goes out like a lamp, the robe settles over the coils
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.58); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const out = Math.max(1e-3, 1 - smooth((u - 0.2) / 0.4));
      return { body: { p: [0.4 * sway, 0.8 * jolt + 0.6 * d, 0.4 * jolt - 0.9 * d], r: [-8 * jolt + 9 * d, 5 * sway - 5 * d, 3 * sway] }, chest: { r: [-3 * jolt + 13 * d, 0, 0] }, head: { r: [-6 * jolt + 9 * d, 10 * d + 3 * sway, -6 * d] }, fan: { r: [3 * d, 0, 0] }, ...gaze((n, i) => 1 - smooth((u - 0.04 - i * 0.05) / 0.08)), ...hands(u, [[0, 'guard'], [0.14, 'back'], [0.7, 'limp']], [[0, 'guard'], [0.14, 'open'], [0.7, 'limp']], { sway: 0, o: { spin: 200 * d, s: out, more: [0, 0, -3 * d] } }), ...drift(u, { back: -4 * d, drag: -8 * d, g: 1 - d, amp: 4 * (1 - d), curl: 0 }), wisps: { s: out } };
    },
  },

  // battle / evolution: it rises, arms thrown up, the storm blazing over its head
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const g = win(u, 0, 0.22, 0.1); const k = K(u, [[0.12, 0], [0.36, 1], [0.78, 1], [1, 0]]); return { body: { p: [0, 0, 0.4 + 2.6 * k - 0.4 * g], r: [4 * g - 5 * k, 0, 0] }, chest: { r: [5 * g - 5 * k, 0, 5 * osc(u, 2) * k] }, head: { r: [4 * g - 5 * k, 0, 0] }, fan: { r: [-5 * k, 0, 0] }, ...gaze(1, 1 + 0.18 * k), ...hands(u, [[0, 'guard'], [0.16, 'gather'], [0.36, 'high'], [0.78, 'high'], [1, 'guard']], [[0, 'guard'], [0.16, 'gather'], [0.36, 'high'], [0.78, 'high'], [1, 'guard']], { sway: 0.05, lag: 6 * k, o: { spin: 360 * smooth(u), s: 1 + 0.25 * k, up: 1.6 * k, more: [-1.6 * k, 0, 0], fire: 1 + 0.2 * k } }), ...drift(u, { lift: 20 * k, g: 1.4, n: 2, amp: 6 }) }; },
  },

  // sent out: folded in its sleeves; then the eyes open, one by one
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.16) / 0.44); const over = win(u, 0.5, 0.96, 0.18); return { body: { p: [0, 0, 0.8 * over], r: [7 * c - 3 * over, 0, -50 * c] }, chest: { r: [10 * c - 3 * over, 0, 0] }, head: { r: [6 * c - 4 * over, 0, 0] }, ...gaze((n, i) => smooth((u - 0.22 - i * 0.07) / 0.08), 1 + 0.1 * over), ...hands(u, [[0, 'gather'], [0.22, 'gather'], [0.6, 'open'], [0.76, 'open'], [1, 'guard']], [[0, 'gather'], [0.22, 'gather'], [0.6, 'guard']], { n: 1, sway: 0, o: { spin: 240 * smooth(u), s: Math.max(1e-3, smooth((u - 0.2) / 0.4) * (1 + 0.15 * over)) } }), ...drift(u, { lift: -4 * c + 10 * over, amp: 3 }) }; },
  },

  // recalled: a slow bow, the storm snuffed between its fingers
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = smooth(u / 0.65); return { body: { p: [0, 0.4 * k, 0.3 * k], r: [7 * k, 0, 0] }, chest: { r: [8 * k, 0, 0] }, head: { r: [-3 * k, 0, 0] }, ...gaze(1 - k), ...hands(u, [[0, 'guard'], [0.65, 'ward']], [[0, 'guard']], { n: 1, sway: 0, o: { spin: 120 * k, s: 1 - 0.5 * k } }), ...drift(u, { amp: 3, lift: 3 * k }) }; },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

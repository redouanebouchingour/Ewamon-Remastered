// Nebucloak's rig: a hooded imp that hangs on its own wind. The model is a sculpt (sculpt/nebucloak.mjs) with its own skin weights; this file has
// the skeleton (its pivots) and the clips. Nothing touches the ground, so no feet are planted: the legs dangle and swing after the body, the
// arms go through named poses, the hood's tip trails in two links, the cape in four, the crescents of wind rock to and fro on two joints. The
// face swaps parts: the almond eyes, their shut and happy lines, the smirk and the open mouth. It keeps the old fidgets: the gust it calls up, and the
// peek from behind its hands.
import { EYES, HANDS, J } from '../sculpt/nebucloak.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (axes) => euler([0, 1, 2].map((i) => axes.map((a) => a[i])));
const both2 = (fn) => Object.assign({}, ...SIDES.map((s) => fn(s, s === 'L' ? 1 : -1)));
/** The eyes: 'open' (`blink` 0..1 squashes them, `wide` their size), or the drawn 'shut' / 'happy' line; what is not in use is shrunk away. */
const eyes = (kind = 'open', blink = 0, wide = 1) => { const l = kind !== 'open' ? kind : blink > 0.7 ? 'shut' : null; return both2((s) => ({ [`eye${s}`]: { s: l ? HIDE : [wide, wide, wide * (1 - 0.75 * blink)] }, [`shut${s}`]: { s: l === 'shut' ? 1 : HIDE }, [`happy${s}`]: { s: l === 'happy' ? 1 : HIDE } })); };
/** One lip line `shut` and one open mouth `mouth`, open by `o`. */
const lips = (shut, o = 0) => ({ [shut]: { s: o > 0.12 ? HIDE : 1 }, mouth: { s: o > 0.12 ? [0.6 + 0.4 * o, 1, 0.3 + 0.75 * o] : HIDE } });
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head },
  { name: 'tip1', parent: 'head', at: J.tip1 }, { name: 'tip2', parent: 'tip1', at: J.tip2 },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(EYES[s].axes) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], scale: HIDE },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s], rot: eyeRot(s === 'L' ? HANDS.L : [HANDS.R[0].map((v) => -v), HANDS.R[1], HANDS.R[2]]) },
    { name: `leg${s}`, parent: 'body', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
  ]),
  { name: 'smirk', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  { name: 'cape', parent: 'chest', at: J.cape }, { name: 'capeB', parent: 'cape', at: J.capeB }, { name: 'capeL', parent: 'cape', at: J.capeL }, { name: 'capeR', parent: 'cape', at: J.capeR },
  { name: 'wind', parent: 'root', at: J.wind }, { name: 'wind2', parent: 'root', at: J.wind2 },
];

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const { arm, arms } = armPoser(J, {
  hide: [[0.55, -0.8, 0.2], [-0.62, -0.75, 0.95]], up: [[0.85, -0.1, 0.55], [0.3, -0.1, 1]], wide: [[1, 0.1, 0.1], [0.9, -0.2, 0.5]], back: [[0.7, 0.75, -0.25], [0.6, 0.7, 0.2]],
  push: [[0.4, -1, 0.15], [0.05, -1, 0.35]], low: [[0.55, -0.1, -0.85], [0.35, -0.3, -0.9]], cast: [[0.95, -0.4, 0.3], [0.55, -0.45, 1]],
});
/** The hands' own turn: `flex` back at the wrist, `twist` waving. */
const hands = (flex = 0, twist = 0) => both2((s, k) => ({ [`hand${s}`]: { r: [flex, k * twist, 0] } }));
/** The legs dangle: `b` how far they trail behind, `sw` their swing, `tuck` drawn up. */
const legs = (u, { b = 0, sw = 5, n = 2, tuck = 0, part = 0 } = {}) => both2((s, k) => { const p = s === 'L' ? 0 : 0.42; return { [`leg${s}`]: { r: [b + sw * osc(u, n, p) - 38 * tuck, -k * part, 0] }, [`shin${s}`]: { r: [b * 0.7 + sw * 1.3 * osc(u, n, p - 0.14) + 52 * tuck, 0, 0] }, [`foot${s}`]: { r: [sw * osc(u, n, p - 0.25) + 14 * tuck, 0, 0] } }; });
/** Everything the wind has hold of: hood tip, cape, crescents. `back` streams it behind, `lift` blows the cape up, `g` the flutter, `gust` the size of the crescents. */
function air(u, { back = 0, lift = 0, g = 1, n = 2, gust = 1, turn = 0, tip = 0 } = {}) {
  const S = Math.max(1e-3, gust);
  return {
    tip1: { r: [-back * 0.4 + 2 * g * osc(u, n, 0.1), tip + 4 * g * osc(u, n, 0.3), 0] }, tip2: { r: [-back * 0.6 + 3 * g * osc(u, n, 0), tip * 1.2 + 7 * g * osc(u, n, 0.15), 0] },
    cape: { r: [back * 0.35 + lift * 0.4 + 1.2 * g * osc(u, n, 0.2), 0, 1.5 * g * osc(u, 1, 0.3)] }, capeB: { r: [back * 0.8 + lift + 3 * g * osc(u, n, 0), 0, 0] },
    capeL: { r: [back * 0.6 + 2 * g * osc(u, n, 0.4), -lift * 0.9 - 3 * g * osc(u, n, 0.65), 0] }, capeR: { r: [back * 0.6 + 2 * g * osc(u, n, 0.9), lift * 0.9 + 3 * g * osc(u, n, 0.15), 0] },
    wind: { r: [0, 2 * osc(u, 1, 0.1), 9 * osc(u, 1) + turn], p: [0, 0, 0.5 * osc(u, 2, 0.2)], s: S }, wind2: { r: [0, -2 * osc(u, 1, 0.3), -11 * osc(u, 1, 0.12) - turn], p: [0, 0, 0.4 * osc(u, 2, 0.6)], s: S },
  };
}
const hover = (u, n = 2, a = 1.0) => a * (0.5 + 0.5 * osc(u, n, -0.1));

const clips = {
  // it hangs there with its hands up like a conjurer, sizing you up out of the corner of an eye
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.16, 0], [0.25, 16], [0.46, 16], [0.56, -13], [0.8, -13], [0.92, 0]]);
      return {
        body: { p: [0.4 * osc(u, 1), 0, hover(u)], r: [1.5 * osc(u, 2, 0.2), 2.2 * osc(u, 1), 2 * osc(u, 1, 0.3)] }, chest: { r: [1.2 * osc(u, 2, 0.35), 0, look * 0.2], s: [1 + 0.01 * osc(u, 2), 1, 1 + 0.012 * osc(u, 2)] }, head: { r: [1.5 * osc(u, 2, 0.5), look * 0.28, look * 0.8] },
        ...eyes('open', blinks(u, [[0.2, 0.235], [0.51, 0.545], [0.87, 0.9]])), ...lips('smirk'), ...arm('L', u, [[0, 'guard']], [0, 0, 0.12 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.12 * osc(u, 2, 0.4)]), ...hands(6 * osc(u, 2, -0.1), 7 * osc(u, 1, 0.2)), ...legs(u), ...air(u),
      };
    },
  },

  // it glides, leaning on the wind, everything streaming behind
  walk: {
    seconds: 0.8,
    pose: (t, u) => ({
      body: { p: [0, 0, hover(u, 1, 1.2)], r: [17, 3 * osc(u, 1), 3 * osc(u, 1, 0.25)] }, chest: { r: [2, 0, 0] }, head: { r: [-14 + 1.5 * osc(u, 1, 0.3), -2 * osc(u, 1), -2 * osc(u, 1)] }, ...eyes(), ...lips('smirk'),
      ...arm('L', u, [[0, 'back']], [0, 0, 0.12 * osc(u, 1)]), ...arm('R', u, [[0, 'back']], [0, 0, 0.12 * osc(u, 1, 0.4)]), ...hands(-20 + 6 * osc(u, 1)), ...legs(u, { b: 20, n: 1, sw: 7 }), ...air(u, { back: 16, lift: 6, n: 1, g: 1.6 }),
    }),
  },

  // fidget: it leans over and squints, one claw to its chin
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]);
      return {
        body: { p: [0.6 * on, 0, hover(u, 1) + 0.4 * on], r: [5 * on, 6 * on, 4 * on] }, chest: { r: [3 * on, 0, 6 * on] }, head: { r: [2 * on, 10 * on, 17 * on] }, ...eyes('open', 0.45 * on + blinks(u, [[0.52, 0.56]])), ...lips('smirk'),
        ...arm('L', on, [[0, 'guard'], [1, 'low']]), ...arm('R', on, [[0, 'guard'], [1, 'hide']], [-0.15 * on, 0, -0.25 * on]), ...hands(12 * on), ...legs(u, { n: 1 }), ...air(u, { n: 1, tip: 5 * on }),
      };
    },
  },

  // fidget: it stirs the air round itself; cape and crescents swell, and it is lifted off
  idle_gust: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = win(u, 0.04, 0.94, 0.2); const a = TAU * 2 * u; const c = [0.35 * Math.cos(a) * on, 0.3 * Math.sin(a) * on, 0.2 * Math.sin(a) * on];
      return {
        body: { p: [0, 0, hover(u, 1) + 2.4 * on], r: [-5 * on, 5 * Math.sin(a) * on, 0] }, chest: { r: [-3 * on, 0, 5 * Math.cos(a) * on] }, head: { r: [-3 * on, 0, 0] }, ...eyes('open', 0.35 * on), ...lips('smirk', on > 0.6 ? 0.4 : 0),
        ...arms(u, [[0, 'guard'], [0.2, 'cast'], [0.8, 'cast'], [1, 'guard']], c), ...hands(14 * Math.sin(a) * on, 14 * Math.cos(a) * on), ...legs(u, { b: 6 * on, sw: 7 }), ...air(u, { lift: 17 * on, n: 4, g: 1.3, gust: 1 + 0.22 * on, turn: 26 * Math.sin(a) * on }),
      };
    },
  },

  // fidget: hides behind its hands... and peeks out to see whether you are still there
  idle_peek: {
    seconds: 2.4,
    pose: (t, u) => {
      const h = win(u, 0.06, 0.8, 0.1); const pk = win(u, 0.36, 0.62, 0.05); const boo = win(u, 0.76, 0.96, 0.05);
      return {
        body: { p: [0, 0, hover(u, 1) - 0.6 * h + 1.0 * boo], r: [4 * h - 5 * boo, 0, 0] }, chest: { r: [4 * h - 3 * boo, 0, 0] }, head: { r: [3 * h - 4 * boo, 11 * pk, 9 * pk] }, ...eyes(h > 0.7 && pk < 0.3 && boo < 0.3 ? 'shut' : boo > 0.4 ? 'happy' : 'open'), ...lips('smirk', boo),
        ...arm('L', u, [[0, 'guard'], [0.14, 'hide'], [0.34, 'hide'], [0.42, 'cast'], [0.58, 'cast'], [0.66, 'hide'], [0.75, 'hide'], [0.83, 'up'], [0.9, 'up'], [1, 'guard']]), ...arm('R', u, [[0, 'guard'], [0.14, 'hide'], [0.75, 'hide'], [0.83, 'up'], [0.9, 'up'], [1, 'guard']]), ...hands(4 * h), ...legs(u, { tuck: 0.35 * h }), ...air(u, { n: 2, lift: -4 * h + 10 * boo, tip: 6 * h }),
      };
    },
  },

  // battle: it draws back and up, gathering the air behind one hand
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return { body: { p: [0, 1.4 * w, 1.2 * w], r: [-10 * w, 0, -10 * w] }, chest: { r: [-5 * w, 0, -8 * w] }, head: { r: [9 * w, 0, 15 * w] }, ...eyes('open', 0.4 * w), ...lips('smirk'), ...arm('R', u, [[0, 'guard'], [0.85, 'back']], [0, 0, 0.5 * w]), ...arm('L', u, [[0, 'guard'], [0.85, 'cast']]), ...hands(-18 * w), ...legs(u, { b: -8 * w, tuck: 0.3 * w, sw: 2, n: 1 }), ...air(u, { back: -10 * w, lift: 8 * w, n: 1, gust: 1 + 0.15 * w, turn: -20 * w }) }; },
  },

  // battle: both hands shove a gale at you; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.26, 0]]); const hit = K(u, [[0.08, 0], [0.38, 1], [0.62, 1], [1, 0]]);
      return {
        body: { p: [0, 1.4 * pre - 2.8 * hit, 1.2 * pre], r: [-10 * pre + 17 * hit, 0, -10 * pre] }, chest: { r: [-5 * pre + 6 * hit, 0, -8 * pre] }, head: { r: [9 * pre - 18 * hit, 0, 15 * pre] }, ...eyes('open', 0.3), ...lips('smirk', hit),
        ...arm('R', u, [[0, 'back'], [0.1, 'back'], [0.36, 'push'], [0.62, 'push'], [1, 'guard']]), ...arm('L', u, [[0, 'cast'], [0.1, 'cast'], [0.36, 'push'], [0.62, 'push'], [1, 'guard']]), ...hands(-18 * pre - 10 * hit), ...legs(u, { b: -8 * pre + 24 * hit, tuck: 0.3 * pre, sw: 2, n: 1 }), ...air(u, { back: -10 * pre + 22 * hit, lift: 8 * pre + 10 * hit, n: 1, gust: 1.15 + 0.3 * hit, turn: -20 * pre + 34 * hit }),
      };
    },
  },

  // battle: hit: flung back, eyes shut, hands wide
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { body: { p: [0.5 * sh, 1.8 * k, 0.4 * k], r: [-15 * k, 5 * sh, 5 * sh] }, chest: { r: [-6 * k, 0, 4 * sh] }, head: { r: [-4 * k, 8 * sh, 7 * sh] }, ...eyes(u > 0.05 ? 'shut' : 'open'), ...lips('smirk', 0.8 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]), ...hands(-20 * k), ...legs(u, { b: -20 * k, sw: 4, n: 3 }), ...air(u, { back: -14 * k, lift: 10 * k, n: 3, gust: 1 - 0.4 * k }) };
    },
  },

  // battle: a smaller blow: behind its hands
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { body: { p: [0, 1.2 * k, 0], r: [3 * k, 0, 6 * k] }, chest: { r: [5 * k, 0, 0] }, head: { r: [-4 * k, 0, 0] }, ...eyes('open', 0.95 * k), ...lips('smirk'), ...arms(k, [[0, 'guard'], [1, 'hide']]), ...hands(4 * k), ...legs(u, { tuck: 0.4 * k, sw: 2, n: 1 }), ...air(u, { back: -7 * k, lift: 4 * k, n: 1 }) }; },
  },

  // battle: knocked out: the wind drops it: it sinks, folds up under its hood
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.58); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        body: { p: [0.4 * sway, 1.0 * jolt + 0.6 * d, 0.6 * jolt - 1.2 * d], r: [-9 * jolt + 9 * d, 6 * sway - 5 * d, 4 * sway] }, chest: { r: [-4 * jolt + 12 * d, 0, 0] }, head: { r: [-4 * jolt - 7 * d, 9 * d + 4 * sway, 0] }, ...eyes(u > 0.05 ? 'shut' : 'open'), ...lips('smirk', 0.8 * jolt),
        ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.7, 'low']]), ...hands(18 * d), ...legs(u, { tuck: 0.42 * d, sw: 4 * (1 - d) }), ...air(u, { lift: 12 * jolt - 5 * d, g: 1 - 0.9 * d, gust: 1 - 0.99 * d, tip: 24 * d }),
      };
    },
  },

  // battle / evolution: a pirouette in the air, cape out like a dancer's
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1); const k = K(u, [[0.12, 0], [0.34, 1], [0.8, 1], [1, 0]]);
      return { body: { p: [0, 0, 3.4 * k - 0.6 * g], r: [5 * g - 5 * k, 0, 360 * smooth((u - 0.14) / 0.7)] }, chest: { r: [5 * g - 4 * k, 0, 0] }, head: { r: [4 * g - 5 * k, 0, 0] }, ...eyes('happy'), ...lips('smirk', 0.3 + 0.7 * k), ...arms(u, [[0, 'guard'], [0.16, 'low'], [0.36, 'up'], [0.8, 'up'], [1, 'guard']]), ...hands(-8 * k), ...legs(u, { tuck: 0.3 * g + 0.25 * k, sw: 4 }), ...air(u, { lift: 26 * k, n: 2, gust: 1 + 0.2 * k, tip: -12 * k }) };
    },
  },

  // sent out: it unfolds out of its own cape
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.16) / 0.42); const over = win(u, 0.5, 0.96, 0.18);
      return { body: { p: [0, 0, -0.8 * c + 1.2 * over], r: [8 * c - 5 * over, 0, -70 * c] }, chest: { r: [10 * c - 4 * over, 0, 0] }, head: { r: [4 * c - 5 * over, 0, 0] }, ...eyes(u < 0.24 ? 'shut' : 'open'), ...lips('smirk', 0.6 * over), ...arms(u, [[0, 'hide'], [0.24, 'hide'], [0.58, 'up'], [0.74, 'up'], [1, 'guard']]), ...hands(-8 * over), ...legs(u, { tuck: 0.8 * c, sw: 3 }), ...air(u, { lift: -6 * c + 16 * over, n: 1, gust: 1 - 0.9 * c + 0.2 * over, tip: 10 * c }) };
    },
  },

  // recalled: a bow in the air, one hand swept aside
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = smooth(u / 0.65); return { body: { p: [0, 0.4 * k, 0.5 * k], r: [9 * k, 0, 0] }, chest: { r: [8 * k, 0, 0] }, head: { r: [-9 * k, 0, 0] }, ...eyes(k > 0.6 ? 'shut' : 'open'), ...lips('smirk'), ...arm('L', u, [[0, 'guard'], [0.65, 'wide']]), ...arm('R', u, [[0, 'guard'], [0.65, 'hide']], [0, 0, -0.5 * k]), ...hands(6 * k), ...legs(u, { b: 8 * k, sw: 3 }), ...air(u, { back: -4 * k, lift: 6 * k }) }; },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

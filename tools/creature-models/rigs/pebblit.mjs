// Pebblit's rig: the little boulder with a face. The model is a sculpt (sculpt/pebblit.mjs) with its own weights; the pivots come from it.
// Feet planted by IK, arms by direction. It is all one ball, so it moves like one: it rocks, it tips, it rolls its weight round, and its
// crystal clusters twitch like ears. The face swaps parts: eyes, shut and happy lines, smile and open mouth, the ones not in use shrunk
// away. It keeps the old rig's fidgets, the rock from foot to foot and the tingle in its crystals.
import { EYES, J } from '../sculpt/pebblit.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'head', parent: 'body', at: J.head },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `brow${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) },
    { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `ear${s}`, parent: 'head', at: J.ear[s] },
    { name: `arm${s}`, parent: 'head', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
];

const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** A foot that tips is raised by as much as its toes or heel swing down. */
function stance(p, r, feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 7.0 : -3.6) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}

/** [upper arm, forearm] directions for the left arm; the right mirrors x. The ball is wide, so the arms stay clear of it. */
const ARMS = {
  cocked: [[0.85, 0.6, 0.25], [0.75, 0.25, 0.75]],
  punch: [[0.55, -0.9, -0.05], [-0.3, -1, 0.1]],
  up: [[0.95, -0.2, 0.55], [0.45, -0.2, 1]],
  wide: [[1, -0.05, 0.25], [0.95, -0.2, 0.45]],
  low: [[0.95, -0.15, -0.5], [0.6, -0.55, -0.45]],
  block: [[0.65, -0.85, 0.1], [-0.55, -0.75, 0.5]],
  hug: [[0.6, -0.85, -0.25], [-0.75, -0.7, 0.05]],
  balance: [[1, 0.1, 0.05], [1, -0.1, 0.0]],
};
const { arm, arms } = armPoser(J, ARMS);

/** The face: eyes open (`blink` 0..1 squashes them), 'shut', 'happy' or 'pain' (shut, the lines slanting); the mouth open by `o`; `brow` lifts the brows. */
function face(kind = 'open', blink = 0, o = 0, brow = 0) {
  const ow = kind === 'pain'; const line = kind === 'happy' ? 'happy' : kind === 'shut' || ow || blink > 0.7 ? 'shut' : null; const e = line ? HIDE : [1, 1, 1 - 0.75 * blink];
  const b = (m) => ({ p: [0, 0, brow - 0.7 * blink - (line === 'shut' ? 0.6 : 0)], r: [0, ow ? m * 16 : 0, 0] }); const l = (m) => ({ s: line === 'shut' ? 1 : HIDE, r: [0, ow ? m * 20 : 0, 0] });
  return {
    eyeL: { s: e }, eyeR: { s: e }, browL: b(1), browR: b(-1), shutL: l(1), shutR: l(-1), happyL: { s: line === 'happy' ? 1 : HIDE }, happyR: { s: line === 'happy' ? 1 : HIDE },
    smile: { s: o > 0.15 ? HIDE : 1 }, mouth: { s: o > 0.15 ? [0.5 + 0.5 * o, 1, 0.3 + 0.7 * o] : HIDE },
  };
}
/** The crystal clusters: `lift` spreads them, `back` lays them back, `shine` makes them swell in turn. */
const ears = (lift = 0, back = 0, shine = [0, 0]) => ({ earL: { r: [-back, lift, 0], s: 1 + 0.16 * shine[0] }, earR: { r: [-back, -lift, 0], s: 1 + 0.16 * shine[1] } });

const clips = {
  // it stands there beaming, rolling its weight from foot to foot; a crystal twitches
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.25, 12], [0.46, 12], [0.57, -11], [0.8, -11], [0.92, 0]]);
      return {
        ...stance([0.7 * osc(u, 1), 0, -0.25 - 0.2 * osc(u, 2, 0.25)], [0, 1.2 * osc(u, 1), 0]), body: { r: [0.6 * br, 1.4 * osc(u, 1), 0], s: [1 - 0.008 * br, 1 - 0.008 * br, 1 + 0.014 * br] }, head: { r: [1.3 * osc(u, 2, 0.35), look * 0.2, look] },
        ...face('open', blinks(u, [[0.3, 0.34], [0.84, 0.87], [0.89, 0.92]])), ...ears(-9 * win(u, 0.2, 0.27, 0.025) + 1.5 * osc(u, 2, 0.2)),
        ...arm('L', u, [[0, 'guard']], [0, 0.06 * osc(u, 1, 0.3), 0.08 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.12 * osc(u, 1, 0.6)]), handR: { r: [0, 0, 7 * osc(u, 1, 0.55)] },
      };
    },
  },

  // a rolling waddle: the ball tips over the foot it stands on
  walk: {
    seconds: 0.6,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.55; const A = 2.5; const x = (s === 'L' ? -1 : 1) * 1.5; const y0 = -(s === 'L' ? -0.4 : 0.4);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.4 * smooth((q - 0.75) / 0.25)], r: [-8 * smooth(1 - q / 0.16) + 14 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x, y0 + A * (1 - 2 * smooth(q)), 0.4 * (1 - q) + 1.9 * Math.sin(Math.PI * q)], r: [K(q, [[0, 14], [0.35, 20], [0.8, -6], [1, -8]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22); const c = osc(u, 1, 0);
      return {
        ...stance([0.9 * c, -0.2, -0.35 + 0.35 * osc(u, 2, -0.05)], [0, 3 * c, 3 * s], { L: foot('L'), R: foot('R') }), body: { r: [2, 4 * c, -2 * s] }, head: { r: [-2 + 1.5 * osc(u, 2, 0.1), 1.5 * c, -3 * s] }, ...face('open'), ...ears(3 * osc(u, 2, 0.2), 4),
        ...arm('L', u, [[0, 'balance']], [0, -0.45 * s, 0.14 * c]), ...arm('R', u, [[0, 'balance']], [0, 0.45 * s, 0.1 - 0.14 * c]),
      };
    },
  },

  // fidget: what was that? The whole ball tips to one side
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return {
        ...stance([0.7 * on, -0.2 * on, -0.25 - 0.2 * on + 0.1 * osc(u, 2)], [0, 2 * on, 0]), body: { r: [1 * on, 4 * on, 6 * on] }, head: { r: [2 * on, 9 * on, 17 * on] }, ...face('open', blinks(u, [[0.4, 0.44], [0.47, 0.51], [0.88, 0.92]]), 0, 0.5 * on),
        ...merge(ears(1.5 * osc(u, 2)), { earR: { r: [0, 12 * on, 0] } }), ...arm('L', on, [[0, 'guard'], [1, 'low']]), ...arm('R', on, [[0, 'guard'], [1, 'balance']], [0, 0, 0.2 * on]),
      };
    },
  },

  // fidget: it rocks like a boulder settling, wider and wider, then plonks down happily
  idle_rock: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = win(u, 0.05, 0.74, 0.12); const sw = Math.sin(TAU * 2 * (u - 0.05) / 0.69) * on; const plonk = win(u, 0.74, 0.96, 0.05);
      const f = (s) => { const k = Math.max(0, (s === 'L' ? -1 : 1) * sw); return { p: [0, 0, 1.5 * k], r: [0, 0, 0] }; };
      return {
        ...stance([1.3 * sw, 0, -0.25 - 0.8 * plonk + 0.3 * Math.abs(sw)], [0, 4 * sw, 0], { L: f('L'), R: f('R') }), body: { r: [0, 7 * sw, 0], s: [1 + 0.03 * plonk, 1 + 0.03 * plonk, 1 - 0.04 * plonk] }, head: { r: [-3 * plonk, 3 * sw, 0] }, ...face(plonk > 0.5 ? 'happy' : 'open', 0, plonk > 0.5 ? 0.6 : 0),
        ...ears(-5 * sw + 5 * plonk), ...arms(on, [[0, 'guard'], [1, 'balance']], [0, 0, 0.12 * Math.abs(sw)]),
      };
    },
  },

  // fidget: its crystals tingle and swell; it rolls its eyes up at them and giggles
  idle_shine: {
    seconds: 2.4,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.95, 0]]); const tw = (ph) => Math.max(0, Math.sin(TAU * (3 * u + ph))) * up; const g = win(u, 0.5, 0.8, 0.06);
      return { ...stance([0, 0, -0.25 + 0.1 * up]), body: { r: [-3 * up, 0, 0] }, head: { r: [-6 * up, 2.5 * osc(u, 3) * up, 0] }, ...face(g > 0.5 ? 'happy' : 'open', blinks(u, [[0.3, 0.34], [0.38, 0.42]]), g > 0.5 ? 0.5 : 0, 0.6 * up), ...ears(3 * osc(u, 5) * up, 0, [tw(0), tw(0.5)]), ...arms(up, [[0, 'guard'], [1, 'wide']], [0, 0, 0.06 * osc(u, 4) * up]) };
    },
  },

  // battle: the big fist goes back, the whole ball turns after it
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([-0.6 * w, 0.8 * w, -0.25 - 0.9 * w], [0, -2 * w, -4 * w]), body: { r: [-2 * w, 0, -9 * w] }, head: { r: [2 * w, 0, -15 * w] }, ...face('open', 0.3 * w), ...ears(2 * w, 10 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'block']]), handR: { s: 1 + 0.12 * w } };
    },
  },

  // battle: a cannonball of a punch with everything it weighs behind it; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 34 * hit - 24 * pre;
      return {
        ...stance([-0.6 * pre, 0.8 * pre - 2.0 * hit, -0.25 - 0.9 * pre - 0.4 * hit], [5 * hit, -2 * pre, 0], { R: { p: [0, -2.4 * step, 1.0 * air], r: [-10 * air, 0, 0] } }), body: { r: [4 * hit - 2 * pre, 0, 0.35 * tw] }, head: { r: [-3 * hit + 2 * pre, 0, 0.55 * tw] }, ...face('open', 0.2, hit), ...ears(4 * hit, 10 - 16 * hit),
        ...arm('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.36, 'punch'], [0.62, 'punch'], [1, 'guard']]), ...arm('L', u, [[0, 'block'], [0.36, 'wide'], [0.62, 'wide'], [1, 'guard']]), handR: { s: 1 + 0.12 * pre + 0.25 * hit },
      };
    },
  },

  // battle: hit. It rattles on its feet, eyes screwed shut
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...stance([0.5 * sh, 1.0 * k, -0.25 - 0.5 * k], [-4 * k, 0, 2 * sh]), body: { r: [-7 * k, 4 * sh, 0] }, head: { r: [-6 * k, 5 * sh, 6 * sh] }, ...face(u > 0.06 ? 'pain' : 'open', 0, 0.85 * k), ...ears(8 * sh, 14 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]) };
    },
  },

  // battle: a smaller blow, both hands up before its face
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 0.8 * k, -0.25 - 0.8 * k]), body: { r: [2 * k, 0, 0] }, head: { r: [3 * k, 0, 4 * k] }, ...face(k > 0.4 ? 'pain' : 'open', 0, 0.2), ...ears(-3 * k, 8 * k), ...arms(k, [[0, 'guard'], [1, 'block']]) };
    },
  },

  // battle: knocked out. It teeters, sits down with a bump and tips over onto its back, feet in the air
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.18) / 0.5); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const bump = win(u, 0.62, 0.82, 0.07);
      return {
        ...stance([0.8 * sway, 0.8 * jolt + 1.4 * d, -0.25 - 4.6 * d + 0.35 * bump], [-4 * jolt, 3 * sway, 0], { L: { p: [0.9 * d, -1.8 * d, 0.6 * d], r: [-34 * d, 0, 8 * d] }, R: { p: [-0.9 * d, -1.8 * d, 0.6 * d], r: [-34 * d, 0, -8 * d] } }),
        body: { r: [-5 * jolt - 10 * d - 3 * bump, 0, 0] }, head: { r: [-6 * jolt - 3 * d, 5 * d + 2 * sway, 4 * sway] }, ...face(u > 0.05 ? (d > 0.5 ? 'shut' : 'pain') : 'open', 0, 0.22 + 0.6 * jolt), ...ears(-5 * jolt + 9 * d, 8 * jolt), ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.7, 'low']]),
      };
    },
  },

  // battle / evolution: a bounce with both fists in the air
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]);
      const f = (s) => ({ p: [s === 'L' ? 0.4 * h : -0.4 * h, -0.4 * h, 3.4 * h], r: [16 * h, 0, 0] });
      return { ...stance([0, 0, -0.25 - 0.8 * g + 3.8 * h], [0, 4 * osc(u, 1), 0], { L: f('L'), R: f('R') }), body: { r: [2 * g - 3 * k, 0, 0], s: [1 + 0.03 * g, 1 + 0.03 * g, 1 - 0.04 * g + 0.02 * h] }, head: { r: [-3 * k, 4 * osc(u, 2) * k, 0] }, ...face(k > 0.3 ? 'happy' : 'open', 0, k), ...ears(9 * h - 4 * g, 0, [k, k]), ...arms(u, [[0, 'guard'], [0.14, 'low'], [0.36, 'up'], [0.82, 'up'], [1, 'guard']]) };
    },
  },

  // sent out: it drops in like a stone and pops up
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.4); const over = win(u, 0.5, 0.98, 0.16);
      return { ...stance([0, 0, -0.25 - 2.6 * c + 0.4 * over]), body: { r: [3 * c, 0, 0], s: [1 + 0.05 * c, 1 + 0.05 * c, 1 - 0.07 * c + 0.03 * over] }, head: { r: [-2 * c - 4 * over, 0, 0] }, ...face(u < 0.3 ? 'shut' : 'open', 0, over * 0.8), ...ears(8 * over - 8 * c), ...arms(u, [[0, 'balance'], [0.3, 'balance'], [0.62, 'up'], [1, 'guard']]) };
    },
  },

  // recalled: hugs itself and beams
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return { ...stance([0, 0.2 * k, -0.25 - 0.4 * k]), body: { r: [3 * k, 0, 0] }, head: { r: [2 * k, 4 * k, 0] }, ...face(k > 0.4 ? 'happy' : 'open'), ...ears(-4 * k), ...arms(u, [[0, 'guard'], [0.5, 'hug']]) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

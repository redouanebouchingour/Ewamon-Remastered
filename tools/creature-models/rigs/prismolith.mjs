// Prismolith's rig: the hill with the amethyst mane. The model is a sculpt (sculpt/prismolith.mjs) with its own weights; the pivots come from it.
// Feet planted by IK, arms by direction (`striker`): a pose is [upper arm, forearm, where the claws point]. An ape made of rock: it hangs in its
// shoulders, rolls from foot to foot, and lets its fists do the work. The mane shivers after every blow. It keeps the old rig's fidgets, the
// shrug that sets its crystals ringing and the knuckles knocked together.
import { CLAW, EYES, J } from '../sculpt/prismolith.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { planted, striker } from './lib/kit.mjs';
import { euler, sub, unit } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'mane', parent: 'chest', at: J.mane }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
];

const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** A foot that tips is raised by as much as its claws or heel swing down. */
function stance(p, r, feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 7.6 : -3.4) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}

const REST = Object.fromEntries(SIDES.map((s) => [s, [unit(sub(J.elbow[s], J.shoulder[s])), unit(sub(J.wrist[s], J.elbow[s])), CLAW[s]]]));
const POSES = {
  cocked: [[0.8, 0.75, 0.1], [0.75, -0.15, 0.6], [0.4, -0.7, 0.55]],
  smash: [[0.35, -1, 0.05], [-0.25, -1, -0.25], [-0.1, -1, -0.3]],
  over: [[0.6, -0.35, 0.85], [0.0, -0.4, 1], [0, -0.8, 0.6]],
  block: [[0.7, -0.85, -0.05], [-0.5, -0.6, 0.65], [-0.4, -0.45, 0.8]],
  wide: [[1, -0.05, 0.05], [0.9, -0.45, 0.1], [0.75, -0.7, -0.05]],
  up: [[0.9, -0.3, 0.55], [0.4, -0.25, 1], [0.15, -0.5, 0.9]],
  knock: [[0.7, -0.75, -0.35], [-1, -0.55, 0.15], [-0.9, -0.5, 0.0]],
  open: [[0.8, -0.4, -0.55], [0.35, -0.95, -0.1], [0.1, -1, 0.05]],
  prop: [[0.75, -0.6, -0.4], [0.35, -0.5, -0.8], [0.2, -0.95, -0.2]],
  low: [[0.9, -0.3, -0.45], [0.8, -0.6, -0.3], [0.7, -0.75, 0.0]],
};
const mir = (l) => l.map(([x, y, z]) => [-x, y, z]);
const strike = striker(J, REST, { L: { guard: REST.L, ...POSES }, R: { guard: REST.R, ...Object.fromEntries(Object.entries(POSES).map(([k, v]) => [k, mir(v)])) } });
const both = (u, r, l = r, sway = [0, 0, 0]) => ({ ...strike('R', u, r, [-sway[0], sway[1], sway[2]]), ...strike('L', u, l, sway) });

/** The face: `shut` 0..1 narrows the eyes to a line, `o` drops the jaw (degrees). */
const face = (shut = 0, o = 0) => { const line = shut > 0.75; const e = line ? HIDE : [1, 1, 1 - 0.8 * shut]; const l = line ? 1 : HIDE; return { eyeL: { s: e }, eyeR: { s: e }, shutL: { s: l }, shutR: { s: l }, jaw: { r: [o, 0, 0] } }; };
/** The mane on the back: `up` bristles it, `ring` shakes it. */
const mane = (up = 0, ring = 0) => ({ mane: { r: [-up, 0, 1.6 * ring], s: 1 + 0.05 * (up / 8) } });

const clips = {
  // it hangs in its shoulders and breathes; its fists swing a little, the head turns with the weight of a boulder
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.28, 13], [0.48, 13], [0.6, -12], [0.82, -12], [0.94, 0]]);
      return {
        ...stance([0.5 * osc(u, 1), 0, -0.35 - 0.25 * osc(u, 2, 0.25)], [0, 0.7 * osc(u, 1), 0]), body: { r: [1 * br, -0.8 * osc(u, 1), 0.8 * osc(u, 1, 0.1)] }, chest: { r: [-1.6 * osc(u, 2, 0.1), 0, look * 0.14], s: [1 + 0.013 * br, 1 + 0.018 * br, 1] }, head: { r: [1.4 * osc(u, 2, 0.35), look * 0.15, look] },
        ...face(blinks(u, [[0.34, 0.38], [0.86, 0.9]]), 0.8 + 0.8 * osc(u, 2, 0.5)), ...mane(0.8 * br), ...both(0, [[0, 'guard']], undefined, [0.05 * osc(u, 2, 0.15), 0.03 * osc(u, 1, 0.3), 0]),
      };
    },
  },

  // it rolls along like a landslide in no hurry, fists swinging low
  walk: {
    seconds: 0.86,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.58; const A = 3.8; const x = (s === 'L' ? -1 : 1) * 1.6; const y0 = -(s === 'L' ? -0.9 : 0.9);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.3 * smooth((q - 0.78) / 0.22)], r: [-7 * smooth(1 - q / 0.16) + 12 * smooth((q - 0.74) / 0.26), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x, y0 + A * (1 - 2 * smooth(q)), 0.3 * (1 - q) + 2.2 * Math.sin(Math.PI * q)], r: [K(q, [[0, 12], [0.35, 18], [0.8, -6], [1, -7]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22); const c = osc(u, 1, 0);
      return {
        ...stance([0.9 * c, -0.2, -0.45 + 0.35 * osc(u, 2, -0.05)], [1, 2.8 * c, 3.5 * s], { L: foot('L'), R: foot('R') }), body: { r: [1, -1.5 * c, -3 * s] }, chest: { r: [1, 0, -7 * s] }, head: { r: [-2 + 1.2 * osc(u, 2, 0.1), -1 * c, 6 * s] }, ...face(0, 1.5), ...mane(1.5 * osc(u, 2, 0.1)),
        ...strike('L', 0, [[0, 'guard']], [0.12, -0.32 * s - 0.1, 0.05]), ...strike('R', 0, [[0, 'guard']], [-0.12, 0.32 * s - 0.1, 0.05]),
      };
    },
  },

  // fidget: something moved over there. It leans out on one fist, eyes narrowed
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return {
        ...stance([0.9 * on, -0.4 * on, -0.35 - 0.5 * on + 0.1 * osc(u, 2)]), body: { r: [2 * on, 0, 5 * on] }, chest: { r: [2 * on, 2 * on, 8 * on] }, head: { r: [-1 * on, 7 * on, 19 * on] }, ...face(0.4 * win(u, 0.36, 0.74, 0.06) + blinks(u, [[0.86, 0.9]]), 1), ...mane(2 * on),
        ...both(on, [[0, 'guard'], [1, 'open']], [[0, 'guard'], [1, 'wide']], [0, 0, -0.12 * on]),
      };
    },
  },

  // fidget: a great shrug; the whole mane rings with it
  idle_shrug: {
    seconds: 2.4,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.2, 1], [0.36, 1], [0.46, 0]]); const ring = Math.sin(TAU * 12 * u) * win(u, 0.42, 0.82, 0.08); const drop = win(u, 0.44, 0.7, 0.05);
      return {
        ...stance([0, 0, -0.35 + 0.3 * up - 0.7 * drop]), body: { r: [-2 * up + 2 * drop, 0, 0] }, chest: { r: [-4 * up + 3 * drop, 0, 1.0 * ring], s: [1 + 0.02 * up, 1 + 0.03 * up, 1 + 0.02 * up] }, head: { r: [4 * up - 2 * drop, 0, -1.2 * ring] }, ...face(0.85 * up, 6 * drop), ...mane(5 * up, 2.4 * ring),
        ...both(u, [[0, 'guard'], [0.2, 'wide'], [0.36, 'wide'], [0.5, 'guard']], undefined, [0.02 * ring, 0, -0.25 * up]),
      };
    },
  },

  // fidget: it knocks its fists together, twice, and grunts
  idle_knock: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.7, 1], [0.92, 0]]); const hit = win(u, 0.28, 0.35, 0.03) + win(u, 0.46, 0.53, 0.03); const ring = Math.sin(TAU * 12 * u) * win(u, 0.3, 0.72, 0.06);
      return {
        ...stance([0, 0, -0.35 - 0.6 * on]), body: { r: [2 * on, 0, 0] }, chest: { r: [3 * on + 2 * hit, 0, 0] }, head: { r: [-4 * on - 2 * hit, 0, 0] }, ...face(0.4 * on, 12 * win(u, 0.52, 0.72, 0.06)), ...mane(3 * on, 0.9 * ring),
        ...both(u, [[0, 'guard'], [0.16, 'open'], [0.29, 'knock'], [0.38, 'open'], [0.47, 'knock'], [0.6, 'knock'], [0.92, 'guard']]),
      };
    },
  },

  // battle: the right fist goes back like a wrecking ball
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([-0.7 * w, 1.4 * w, -0.35 - 1.0 * w], [-2 * w, 0, -5 * w]), body: { r: [0, 0, -10 * w] }, chest: { r: [0, 0, -19 * w] }, head: { r: [2 * w, 0, 29 * w] }, ...face(0.3 * w, 3 * w), ...mane(5 * w), ...both(u, [[0, 'guard'], [0.9, 'cocked']], [[0, 'guard'], [0.9, 'block']]) };
    },
  },

  // battle: the wrecking ball. It lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.06, 0], [0.4, 1], [0.64, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.68, 1], [1, 0]]); const air = win(u, 0.02, 0.36, 0.14) + win(u, 0.7, 0.98, 0.14); const tw = 36 * hit - 30 * pre;
      return {
        ...stance([-0.7 * pre, 1.4 * pre - 3.0 * hit, -0.35 - 1.0 * pre - 0.8 * hit], [-2 * pre + 4 * hit, 0, 0], { R: { p: [0, -3.6 * step, 1.3 * air], r: [-8 * air, 0, 0] } }), body: { r: [3 * hit, 0, 0.35 * tw] }, chest: { r: [4 * hit, 0, 0.65 * tw] }, head: { r: [2 * pre - 7 * hit, 0, -0.85 * tw] }, ...face(0.2, 24 * hit), ...mane(5 + 4 * hit),
        ...both(u, [[0, 'cocked'], [0.08, 'cocked'], [0.36, 'smash'], [0.64, 'smash'], [1, 'guard']], [[0, 'block'], [0.36, 'wide'], [0.64, 'wide'], [1, 'guard']]), handR: { ...strike('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.36, 'smash'], [0.64, 'smash'], [1, 'guard']]).handR, s: 1 + 0.16 * hit },
      };
    },
  },

  // battle: hit. It rocks back with a bellow, the mane ringing
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...stance([0.5 * sh, 1.6 * k, -0.35 - 0.9 * k], [-4 * k, 0, 2 * sh]), body: { r: [-6 * k, 2 * sh, 0] }, chest: { r: [-7 * k, 0, 4 * sh] }, head: { r: [-3 * k, 6 * sh, 5 * sh + 5 * k] }, ...face(u > 0.06 ? 0.9 : 0, 24 * k), ...mane(8 * k, 3 * sh), ...both(k, [[0, 'guard'], [1, 'wide']]) };
    },
  },

  // battle: a smaller blow, taken on the forearms
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.2 * k, -0.35 - 0.9 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [2 * k, 0, 4 * k] }, ...face(0.65 * k, 2 * k), ...mane(5 * k), ...both(k, [[0, 'guard'], [1, 'block']]) };
    },
  },

  // battle: knocked out. It sways, goes down on its fists, and the fists give way too
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.18) / 0.54); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const thud = win(u, 0.66, 0.84, 0.06);
      return {
        ...stance([0.9 * sway, 1.2 * jolt + 0.8 * d, -0.35 - 4.4 * d - 0.3 * thud], [-4 * jolt, 3 * sway, 0], { L: { p: [1.4 * d, -0.6 * d, 0], r: [0, 0, 12 * d] }, R: { p: [-1.4 * d, -0.2 * d, 0], r: [0, 0, -12 * d] } }),
        body: { r: [-5 * jolt + 6 * d, 0, 0] }, chest: { r: [-5 * jolt + 7 * d + 2 * thud, 0, 3 * sway] }, head: { r: [-3 * jolt - 1 * d + 4 * thud, 9 * d, 5 * sway] }, ...face(u > 0.05 ? 0.95 : 0, 20 * jolt + 8 * d), ...mane(6 * jolt - 3 * d, 2 * sway), ...both(u, [[0, 'guard'], [0.14, 'wide'], [0.7, 'low']]),
      };
    },
  },

  // battle / evolution: both fists to the sky and a roar
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.24, 0.12) + win(u, 0.84, 1, 0.08); const k = K(u, [[0.14, 0], [0.34, 1], [0.84, 1], [1, 0]]);
      return { ...stance([0, 0, -0.35 - 1.0 * g + 0.25 * k], [0, 1.6 * osc(u, 1) * k, 0]), body: { r: [3 * g - 3 * k, 0, 0] }, chest: { r: [4 * g - 7 * k, 0, 0], s: [1 + 0.03 * k, 1 + 0.04 * k, 1] }, head: { r: [2 * g - 2 * k, 0, 3 * osc(u, 2) * k] }, ...face(0.35 * k, 26 * k), ...mane(9 * k, 1.2 * osc(u, 6) * k), ...both(u, [[0, 'guard'], [0.14, 'open'], [0.36, 'up'], [0.82, 'up'], [1, 'guard']], undefined, [0, 0, 0.06 * osc(u, 3) * k]) };
    },
  },

  // sent out: it lands on its fists and rears up
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.45); const over = win(u, 0.52, 0.98, 0.16);
      return { ...stance([0, 0, -0.35 - 2.6 * c + 0.2 * over]), body: { r: [5 * c, 0, 0] }, chest: { r: [6 * c - 4 * over, 0, 0] }, head: { r: [-7 * c - 1 * over, 0, 0] }, ...face(u < 0.25 ? 0.5 : 0, 18 * over), ...mane(7 * over), ...both(u, [[0, 'open'], [0.28, 'open'], [0.64, 'wide'], [1, 'guard']], undefined, [0, 0, 0.12 * c]) };
    },
  },

  // recalled: it pulls its arms in and becomes a rock again
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = smooth(u / 0.6);
      return { ...stance([0, 0.2 * k, -0.35 - 0.6 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [3 * k, 0, 0] }, ...face(0.95 * k, 0), ...mane(-2 * k), ...both(k, [[0, 'guard'], [1, 'knock']]) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

// Briarbear's rig: the young bramble bear. The model is a sculpt (sculpt/briarbear.mjs) with its own skin weights; this file has the skeleton
// (its pivots) and the clips. Heavy but not yet slow: feet planted by IK, forearms in their bark swung by direction. The slabs on its
// shoulders ride half with the arms, the bib and the wreath flutter, and the berry at the end of its tail bobs about on its own account.
import { HEAD, J, TAIL_JOINTS } from '../sculpt/briarbear.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
  ]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [HEAD.pitch, s === 'L' ? -17 : 17, 0] })), ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })),
  ...SIDES.flatMap((s) => [
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `pad${s}`, parent: 'chest', at: J.pad[s] },
  ]),
  { name: 'bib', parent: 'chest', at: J.bib }, { name: 'wreath', parent: 'chest', at: J.wreath }, ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
];

const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** The same, but a foot that tips onto its toes or heel is raised by as much as they swing down, so nothing sinks into the ground. */
function stance(p, r, feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 7.8 : -3.8) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const ARMS = {
  cocked: [[0.95, 0.4, 0.3], [0.35, -0.45, 0.95]],
  swipe: [[0.35, -1, -0.25], [-0.45, -1, -0.3]],
  block: [[0.6, -0.85, -0.15], [-0.55, -0.6, 0.6]],
  ready: [[0.75, -0.6, -0.6], [0.0, -0.95, 0.05]],
  high: [[0.95, -0.1, 0.5], [0.35, -0.25, 1]],
  wide: [[1, 0.05, 0.0], [0.85, -0.35, 0.3]],
  low: [[0.65, -0.2, -1], [0.1, -0.6, -0.8]],
  down: [[0.8, -0.6, -0.4], [0.15, -0.95, 0.1]],
  slam: [[0.6, -0.8, -0.5], [-0.05, -0.8, -0.7]],
  thump: [[0.75, -0.6, -0.5], [-0.95, -0.75, 0.3]],
};
/** How far each pose tips the slab on that shoulder up. */
const LIFT = { guard: 0, cocked: 24, swipe: 8, block: 10, ready: 4, high: 30, wide: 20, low: 0, down: 0, slam: 4, thump: 6 };
const poser = armPoser(J, ARMS);
/** An arm through its poses, the slab on its shoulder tipping up out of the way. */
function arm(s, u, keys, sway) {
  const up = K(u, keys.map(([t, n]) => [t, LIFT[n]]).concat([[1e9, LIFT[keys[keys.length - 1][1]]]])); const o = s === 'L' ? -1 : 1;
  return { ...poser.arm(s, u, keys, sway), [`pad${s}`]: { r: [0, o * up, 0], p: [o * 0.02 * up, 0, 0.03 * up] } };
}
const arms = (u, keys, sway) => ({ ...arm('L', u, keys, sway), ...arm('R', u, keys, sway) });
/** The white eyes: 0 open, 1 shut. Shut they also sink into their sockets, or their depth shows as an open eye from the game's camera above. */
const eyes = (shut = 0) => { const k = Math.min(1, Math.max(0, shut)); const e = { s: [1, 1 - 0.55 * k * k, 1 - 0.92 * k] }; return { eyeL: e, eyeR: e }; };
const ears = (a, b = a) => ({ earL: { r: [a, 0, 0] }, earR: { r: [b, 0, 0] } });

/** Leaves and tail: `g` how strong, `back` how far they stream behind, `puff` the wreath standing up, `lift` raises the tail's root. */
function loose(u, { g = 1, back = 0, cycles = 2, puff = 0, tail = 4, tc = 1, lift = 0 } = {}) {
  const o = (c, p) => osc(u, c, p);
  return {
    bib: { r: [1.8 * g * o(cycles, 0) + back * 0.5 - puff * 0.5, 0, 1.2 * g * o(cycles, 0.3)] }, wreath: { r: [2 * g * o(cycles, 0.3) + back * 0.5 + puff, 0, 1.2 * g * o(cycles, 0)] },
    ...merge(wave(tails, u, { cycles: tc, lag: 0.13, amp: [0.6 * tail, 0, tail], grow: 0.3 }), { tail1: { r: [lift, 0, 0] }, tail2: { r: [lift * 0.5, 0, 0] } }),
  };
}

const clips = {
  // squares its shoulders, breathes, looks you over
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.28, 12], [0.46, 12], [0.6, -10], [0.8, -10], [0.93, 0]]);
      return {
        ...stance([0.5 * osc(u, 1, 0.1), 0.2 * osc(u, 1, 0.25), -0.35 - 0.25 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1, 0.1), 0]), body: { r: [0.8 * br, -0.7 * osc(u, 1, 0.1), 1.1 * osc(u, 1, 0.2)] }, chest: { r: [-1.7 * osc(u, 2, 0.1), 0, look * 0.14], s: [1 + 0.014 * br, 1 + 0.024 * br, 1 + 0.004 * br] },
        head: { r: [1.6 * osc(u, 2, 0.35), look * 0.2, look] }, jaw: { r: [-1 + 0.8 * osc(u, 2, 0.4), 0, 0] }, ...eyes(blinks(u, [[0.36, 0.39], [0.86, 0.89]])), ...ears(-12 * win(u, 0.62, 0.68, 0.025), -12 * win(u, 0.2, 0.26, 0.025)),
        ...arm('L', u, [[0, 'guard']], [0.02 * br, 0, 0.05 * osc(u, 2, 0.12)]), ...arm('R', u, [[0, 'guard']], [0.02 * br, 0, 0.05 * osc(u, 2, 0.2)]), ...loose(u),
      };
    },
  },

  // a rolling, shouldering walk
  walk: {
    seconds: 0.84,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.58; const A = 3.8; const x = (s === 'L' ? -1 : 1) * 1.4; const y0 = -(s === 'L' ? -0.7 : 0.7);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.5 * smooth((q - 0.78) / 0.22)], r: [-9 * smooth(1 - q / 0.14) + 16 * smooth((q - 0.75) / 0.25), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x * (1 - 0.4 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.5 * (1 - q) + 2.2 * Math.sin(Math.PI * q)], r: [K(q, [[0, 16], [0.35, 22], [0.8, -7], [1, -9]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([1.1 * osc(u, 1, 0.04), -0.2, -0.75 + 0.4 * osc(u, 2, -0.05)], [3, 3 * s, 2.5 * s], { L: foot('L'), R: foot('R') }), body: { r: [3, -2.2 * s, -2.5 * s] }, chest: { r: [3, -0.8 * s, -5.5 * s] }, head: { r: [-6 + 1.4 * osc(u, 2, 0.1), 1.2 * s, 5.5 * s] }, jaw: { r: [0, 0, 0] }, ...eyes(0.05), ...ears(-4),
        ...arm('L', u, [[0, 'guard']], [0, -0.4 * s, 0.05 * osc(u, 2, 0.2)]), ...arm('R', u, [[0, 'guard']], [0, 0.4 * s, 0.05 * osc(u, 2, 0.3)]), ...loose(u, { g: 1.6, back: 6, tail: 5, lift: 4 }),
      };
    },
  },

  // fidget: something in the bushes: the head comes round, ears first
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.74, 1], [0.94, 0]]); const e = win(u, 0.04, 0.7, 0.08);
      return {
        ...stance([0.7 * on, -0.3 * on, -0.35 - 0.3 * on + 0.12 * osc(u, 2)]), body: { r: [1 * on, 0, 4 * on] }, chest: { r: [2 * on, 0, 8 * on] }, head: { r: [2 * on, 7 * on, 20 * on] }, jaw: { r: [-1, 0, 0] }, ...eyes(blinks(u, [[0.34, 0.38], [0.88, 0.92]])), ...ears(-8 * e, -18 * e),
        ...arms(0, [[0, 'guard']], [0, -0.06 * on, 0]), ...loose(u),
      };
    },
  },

  // fidget: it has a sniff at the berries on its own shoulder, and is pleased with them
  idle_sniff: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.6, 1], [0.76, 0]]); const sn = win(u, 0.22, 0.3, 0.03) + win(u, 0.36, 0.44, 0.03) + win(u, 0.5, 0.58, 0.03); const glad = win(u, 0.56, 0.94, 0.1);
      return {
        ...stance([0.4 * on, 0, -0.35 - 0.2 * on]), body: { r: [0, 0, -3 * on] }, chest: { r: [0, 1 * on, -4 * on] }, head: { r: [9 * on - 4 * sn - 5 * glad, 9 * on, 36 * on], p: [0, 0, 0.25 * sn] }, jaw: { r: [-1 + 5 * glad, 0, 0] }, ...eyes(0.45 * on + 1.1 * glad), ...ears(-8 * sn, -8 * sn),
        ...merge(arm('L', u, [[0, 'guard']], [0, 0, 0.12 * on]), { padL: { r: [0, -7 * on, 0], p: [-0.3 * on, 0, 0.7 * on] } }), ...arm('R', u, [[0, 'guard']], [0, 0, 0.03 * on]), ...loose(u, { g: 1 + glad, puff: 5 * glad, tail: 4 + 4 * glad, tc: 3 }),
      };
    },
  },

  // fidget: a stretch, both cased arms up, a yawn, and the leaves shaken out
  idle_stretch: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.26, 1], [0.6, 1], [0.76, 0]]); const y = win(u, 0.22, 0.62, 0.12); const sh = osc(u, 14) * win(u, 0.76, 0.96, 0.05);
      return {
        ...stance([0.2 * sh, 0.2 * on, -0.35 + 0.35 * on - 0.3 * win(u, 0.74, 0.98, 0.08)]), body: { r: [-4 * on, 0, 1.5 * sh] }, chest: { r: [-7 * on, 0, 3 * sh], s: [1 + 0.02 * on, 1 + 0.03 * on, 1] }, head: { r: [-7 * on, 4 * sh, 6 * sh] }, jaw: { r: [25 * y, 0, 0] }, ...eyes(1.1 * on), ...ears(-14 * on),
        ...arms(u, [[0, 'guard'], [0.26, 'high'], [0.6, 'high'], [0.8, 'guard']], [0, 0, 0.04 * sh]), ...loose(u, { g: 1 + 2 * Math.abs(sh), puff: 8 * on, tail: 5, tc: 2, lift: 6 * on }),
      };
    },
  },

  // battle: rears back, one bark arm lifted
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([0.8 * w, 1.2 * w, -0.35 - 0.8 * w], [0, 0, -4 * w]), body: { r: [-4 * w, 0, -10 * w] }, chest: { r: [-4 * w, 0, -17 * w] }, head: { r: [6 * w, 0, 26 * w] }, jaw: { r: [7 * w, 0, 0] }, ...eyes(0.35 * w), ...ears(-16 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'ready']]), ...loose(u, { g: 0.4, cycles: 1, back: -5 * w, tail: 2, lift: 6 * w }) };
    },
  },

  // battle: the swipe, down and across; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 36 * hit - 27 * pre;
      return {
        ...stance([0.8 * pre - 0.4 * hit, 1.2 * pre - 2.8 * hit, -0.35 - 0.8 * pre - 1.4 * hit], [4 * hit, 0, 0], { R: { p: [0, -3.4 * step, 1.2 * air], r: [-9 * air, 0, 0] } }), body: { r: [6 * hit - 4 * pre, 0, 0.35 * tw] }, chest: { r: [8 * hit - 4 * pre, 0, 0.65 * tw] }, head: { r: [-11 * hit + 6 * pre, 0, -0.85 * tw] }, jaw: { r: [7 * pre + 25 * hit, 0, 0] }, ...eyes(0.3), ...ears(-18),
        ...arm('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.38, 'swipe'], [0.62, 'swipe'], [1, 'guard']]), ...arm('L', u, [[0, 'ready'], [0.38, 'wide'], [0.62, 'wide'], [1, 'guard']]), handR: { s: 1 + 0.14 * hit }, ...loose(u, { g: 0.6, cycles: 1, back: 13 * hit, puff: 5 * hit, tail: 3, lift: 6 }),
      };
    },
  },

  // battle: hit: it rocks on its heels
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.5 * sh, 1.4 * k, -0.35 - 0.9 * k], [-3 * k, 0, 2 * sh]), body: { r: [-6 * k, 2 * sh, 0] }, chest: { r: [-6 * k, 0, 4 * sh - 6 * k] }, head: { r: [-9 * k, 5 * sh, 6 * sh + 6 * k] }, jaw: { r: [19 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0), ...ears(-26 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]),
        ...loose(u, { g: 1.6, back: -10 * k, puff: 10 * k, tail: 4, lift: 8 * k }),
      };
    },
  },

  // battle: a smaller blow, taken on the bark of both forearms
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.0 * k, -0.35 - 0.9 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [7 * k, 0, 0] }, jaw: { r: [0, 0, 0] }, ...eyes(0.7 * k), ...ears(-12 * k), ...arms(k, [[0, 'guard'], [1, 'block']]), ...loose(u, { g: 0.7, cycles: 1, back: -5 * k, puff: 6 * k, tail: 3, lift: 4 * k }) };
    },
  },

  // battle: knocked out: it sways, goes down on its forearms and lets its head hang
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([1.0 * sway, 1.0 * jolt + 0.6 * d, -0.35 - 3.3 * d], [2 * d, 3.5 * sway - 3 * d, 0], { R: { p: [-0.6 * d, 1.2 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.6 * d, -0.4 * d, 0], r: [0, 0, 8 * d] } }), body: { r: [-5 * jolt + 9 * d, 0, 0] }, chest: { r: [-5 * jolt + 11 * d, -3 * d, 4 * sway] }, head: { r: [-11 * jolt + 1 * d, 10 * d, 6 * sway] }, jaw: { r: [14 * jolt + 5 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)), ...ears(-14 * jolt + 14 * d),
        ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'down']]), ...merge(loose(u, { g: 1 - d, back: -6 * jolt, tail: 4 * (1 - d), lift: 13 * d }), { wreath: { r: [-6 * d, 0, 0] }, tail4: { r: [0, 20 * d, 0] } }),
      };
    },
  },

  // battle / evolution: arms flung up and a roar, every leaf on end
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr = Math.sin(TAU * 6 * u) * k;
      return {
        ...stance([0.1 * tr, 0, -0.35 - 1.2 * g - 0.1 * k]), body: { r: [4 * g - 4 * k, 0, 0.5 * tr] }, chest: { r: [7 * g - 8 * k, 0, 0.7 * tr], s: [1 + 0.03 * k, 1 + 0.04 * k, 1] }, head: { r: [6 * g - 8 * k, 0, 1.2 * tr] }, jaw: { r: [28 * k + 2 * tr, 0, 0] }, ...eyes(0.6 * g + 0.15 * k), ...ears(-12 * k), ...arms(u, [[0, 'guard'], [0.18, 'low'], [0.36, 'high'], [0.84, 'high'], [1, 'guard']]),
        ...loose(u, { g: 1.5, cycles: 3, puff: 13 * k, tail: 7, tc: 2, lift: 8 * k }),
      };
    },
  },

  // sent out: comes down on all fours with a thud and rises
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return {
        ...stance([0, -0.4 * c, -0.35 - 3.0 * c + 0.3 * over]), body: { r: [9 * c - 2 * over, 0, 0] }, chest: { r: [11 * c - 4 * over, 0, 0] }, head: { r: [-10 * c - 4 * over, 0, 0] }, jaw: { r: [9 * over, 0, 0] }, ...eyes(u < 0.2 ? 1 : 0), ...ears(-14 * c), ...arms(u, [[0, 'slam'], [0.3, 'slam'], [0.8, 'guard']]),
        ...loose(u, { g: 0.8, cycles: 1, back: 4 * c, puff: 12 * c, tail: 4, lift: 12 * c }),
      };
    },
  },

  // recalled: a fist to its leafy chest and a nod
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return { ...stance([0, 0.3 * k, -0.35 - 0.4 * k]), body: { r: [4 * k, 0, 0] }, chest: { r: [5 * k, 0, 0] }, head: { r: [5 * k, 0, 0] }, jaw: { r: [-1 * k, 0, 0] }, ...eyes(k), ...ears(-5 * k), ...arm('R', u, [[0, 'guard'], [0.5, 'thump']]), ...arm('L', u, [[0, 'guard']], [0.05 * k, 0, 0]), ...loose(u, { g: 0.6, cycles: 1, back: -3 * k, tail: 3 }) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

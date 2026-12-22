// Clementar's rig: the keeper of the orchard. The model is a sculpt (sculpt/clementar.mjs) with its own skin weights; this file has the
// skeleton and the clips. It is the elder of its line and moves like one: feet planted by IK, never a wasted step, both palms kept under
// their fruit through named arm poses. The two lower oranges of a heap ride on fruitL / fruitR, the crown orange with its leaves on
// topL / topR, so the hands can toss them. Sleeves (cuff), the robe's front and back (skirtF / skirtB), the belt's ends (sash1, sash2),
// ears, tassel and brush all come after. Each eye has its own slit, for the wink.
import { EYES, J, SASH, TAIL_JOINTS } from '../sculpt/clementar.mjs';
import { HIDE, K, TAU, both, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const eyeRot = (s) => [EYES[s].pitch, 0, -EYES[s].yaw];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, { name: 'tassel', parent: 'head', at: J.tassel },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `ear${s}a`, parent: 'head', at: J.ear[s] }, { name: `ear${s}b`, parent: `ear${s}a`, at: J.earTip[s] },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `cuff${s}`, parent: `arm${s}`, at: J.cuff[s] },
    { name: `fruit${s}`, parent: `hand${s}`, at: J.fruit[s] }, { name: `top${s}`, parent: `fruit${s}`, at: J.fruitTop[s] },
  ]),
  { name: 'skirtF', parent: 'body', at: J.skirtF }, { name: 'skirtB', parent: 'body', at: J.skirtB },
  ...SASH.flatMap((P, i) => [{ name: `sash${i + 1}a`, parent: 'body', at: P[0] }, { name: `sash${i + 1}b`, parent: `sash${i + 1}a`, at: P[2] }]),
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })),
];

// ---- pieces ---------------------------------------------------------------------------------------------------------------

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] for the left arm, the right mirrors x; 'guard' is the rest: both hands out, offering the fruit. */
const { arm, arms } = armPoser(J, {
  cock: [[0.8, 0.5, -0.25], [0.45, -0.25, 0.9]],
  give: [[0.4, -0.95, -0.15], [-0.05, -1, 0.2]],      // the harvest pushed out before it
  sky: [[0.9, -0.15, 0.3], [0.35, -0.25, 1]],
  near: [[0.6, -0.5, -0.65], [-0.1, -0.8, 0.65]],     // a heap under its own nose
  flung: [[0.95, 0, -0.05], [0.8, -0.3, 0.5]],
  ward: [[0.65, -0.8, -0.4], [-0.1, -0.85, 0.6]],
  limp: [[0.7, -0.5, -0.6], [0.45, -0.85, 0.15]],
});
const face = (l = 'open', blink = 0, o = 0, r = l) => {
  const e = { jaw: { r: [o, 0, 0] } }; for (const [s, kind] of [['L', l], ['R', r]]) { const k = kind === 'open' && blink > 0.7 ? 'shut' : kind; e[`eye${s}`] = { s: k === 'open' ? [1, 1, 1 - 0.75 * blink] : HIDE }; e[`shut${s}`] = { s: k === 'shut' ? 1 : HIDE }; e[`happy${s}`] = { s: k === 'happy' ? 1 : HIDE }; }
  return e;
};
const ears = (down, back = 0, tip = down * 0.7) => ({ earLa: { r: [-back, down, 0] }, earRa: { r: [-back, -down, 0] }, earLb: { r: [-back * 0.5, tip, 0] }, earRb: { r: [-back * 0.5, -tip, 0] } });
/** Everything that hangs: `back` streams it behind, `up` lifts the hems, `amp` the brush's wag, `lift` how high it is carried. */
const cloth = (u, { g = 1, back = 0, up = 0, cycles = 2, amp = 3.6, lift = 0 } = {}) => merge(wave(tails, u, { cycles: Math.max(1, Math.round(cycles / 2)), lag: 0.11, amp: [0.9 * g, 0, amp], grow: 0.2 }), {
  tail1: { r: [lift, 0, 0] }, tail2: { r: [lift * 0.6, 0, 0] },
  skirtF: { r: [1.6 * g * osc(u, cycles, 0.1) + back * 0.5 - up * 0.6, 1.1 * g * osc(u, cycles, 0.35), 0] }, skirtB: { r: [1.6 * g * osc(u, cycles, 0.3) + back + up, 1.1 * g * osc(u, cycles, 0.6), 0] },
  ...both('cuff', { r: [2.4 * g * osc(u, cycles, 0.2) + back * 0.8, -2.4 * g * osc(u, cycles, 0.45) - up * 0.6, 0] }, { r: [2.4 * g * osc(u, cycles, 0.7) + back * 0.8, -2.4 * g * osc(u, cycles, 0.95) - up * 0.6, 0] }),
  sash1a: { r: [back + 2.6 * g * osc(u, cycles, 0.05), up + 3.6 * g * osc(u, cycles, 0.3), 0] }, sash1b: { r: [back + 4.4 * g * osc(u, cycles, -0.12), up + 6 * g * osc(u, cycles, 0.12), 4 * g * osc(u, cycles, 0.2)] },
  sash2a: { r: [back + 2.6 * g * osc(u, cycles, 0.45), up * 0.8 + 3.6 * g * osc(u, cycles, 0.7), 0] }, sash2b: { r: [back + 4.4 * g * osc(u, cycles, 0.28), up + 6 * g * osc(u, cycles, 0.52), 4 * g * osc(u, cycles, 0.6)] },
  tassel: { r: [4 * g * osc(u, cycles, 0.15) - 0.6 * back, 4.5 * g * osc(u, cycles, 0.4), 0] },
});
const Z = -0.4;
/** How far the ankle must rise for toes that point down by `r` degrees to stay on the ground. */
const rise = (r) => (r > 0 ? 4.8 * Math.sin((r * Math.PI) / 180) - 2.6 * (1 - Math.cos((r * Math.PI) / 180)) : 0);

// ---- clips ----------------------------------------------------------------------------------------------------------------

const clips = {
  // it stands as a tree stands, weighing one handful against the other, a slow look to either side
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const w = osc(u, 1, 0.05); const look = K(u, [[0, 0], [0.16, 0], [0.27, 1], [0.46, 1], [0.6, -0.9], [0.8, -0.9], [0.94, 0]]);
      return merge(stance([0.5 * w, 0.15 * osc(u, 1, 0.25), Z - 0.18 * osc(u, 2, 0.25)], [0, 0.8 * w, 0]), cloth(u), ears(1.6 * osc(u, 2, 0.2), 0, 2.4 * osc(u, 2, 0.05)), face('open', blinks(u, [[0.35, 0.39], [0.86, 0.9]]), 0), {
        body: { r: [0.6 * br, -1.0 * w, 1.0 * osc(u, 1, 0.15)] }, chest: { r: [-1.3 * osc(u, 2, 0.1), 0, 1.2 * osc(u, 1, 0.15)], s: [1 + 0.012 * br, 1 + 0.018 * br, 1] }, head: { r: [1.4 * osc(u, 2, 0.4), 3 * look, 10 * look] }, earLa: { r: [0, 0, 6 * look] }, earRa: { r: [0, 0, 6 * look] },
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.09 * w]), ...arm('R', u, [[0, 'guard']], [0, 0, -0.09 * w]), handL: { r: [2 * osc(u, 2, 0.3), 0, 3 * osc(u, 1, 0.2)] }, handR: { r: [2 * osc(u, 2, 0.45), 0, 3 * osc(u, 1, 0.6)] },
      });
    },
  },

  // an unhurried stride under the robe, the hands level as if carrying water
  walk: {
    seconds: 0.86,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.56; const A = 3.9; const x = (s === 'L' ? -1 : 1) * 1.7; const y0 = 0.6 - J.ankle[s][1];
        if (v < down) { const q = v / down; const r = -9 * smooth(1 - q / 0.18) + 18 * smooth((q - 0.7) / 0.3); return { p: [x, y0 + A * (2 * q - 1), rise(r)], r: [r, 0, 0] }; }
        const q = (v - down) / (1 - down); const r = K(q, [[0, 18], [0.35, 27], [0.8, -8], [1, -9]]); return { p: [x, y0 + A * (1 - 2 * smooth(q)), rise(r) + 1.2 * Math.sin(Math.PI * q)], r: [r, 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return merge(stance([0.5 * osc(u, 1, 0.02), -0.2, Z - 0.4 + 0.3 * osc(u, 2, -0.05)], [2, 1.6 * s, 3 * s], { L: foot('L'), R: foot('R') }), cloth(u, { g: 1.5, back: 6, amp: 5.5 }), ears(1.5 * osc(u, 2, 0.15), 6, 3 * osc(u, 2, -0.02)), face('open'), { body: { r: [2, -1.4 * s, -3 * s] }, chest: { r: [1, 0, -3 * s] }, head: { r: [-3 + 1.2 * osc(u, 2, 0.1), 0, 3 * s] }, ...arm('L', u, [[0, 'guard']], [0, 0.08 * s, 0.05 * osc(u, 2, 0.2)]), ...arm('R', u, [[0, 'guard']], [0, -0.08 * s, 0.05 * osc(u, 2, 0.3)]) });
    },
  },

  // fidget: the ears turn first, one side and then the other; the head follows in its own time
  idle_look: {
    seconds: 3,
    pose: (t, u) => { const e = K(u, [[0, 0], [0.08, 1], [0.46, 1], [0.56, -1], [0.82, -1], [0.95, 0]]); const a = K(u, [[0.08, 0], [0.26, 1], [0.5, 1], [0.68, -0.9], [0.84, -0.9], [0.98, 0]]); const on = win(u, 0.03, 0.96, 0.12); return merge(stance([0.5 * a, 0, Z - 0.2 * on]), cloth(u, { g: 0.9 }), ears(-2 * on), face('open', blinks(u, [[0.32, 0.36], [0.72, 0.76]])), arms(0, [[0, 'guard']], [0, 0, -0.05 * on]), { earLa: { r: [0, 0, 22 * e] }, earRa: { r: [0, 0, 22 * e] }, body: { r: [0, 0, 3 * a] }, chest: { r: [1 * on, 0, 5 * a] }, head: { r: [1 * on, 6 * a, 19 * a] } }); },
  },

  // fidget: it tosses the crown orange off each heap in turn, lets it spin, and catches it without looking
  idle_juggle: {
    seconds: 2.8,
    pose: (t, u) => {
      const toss = (a, b) => { const f = Math.min(1, Math.max(0, (u - a) / (b - a))); return { h: 4 * f * (1 - f), f, dip: win(u, a - 0.09, a + 0.03, 0.05) + win(u, b - 0.02, b + 0.1, 0.05) }; };
      const l = toss(0.14, 0.44); const r = toss(0.52, 0.82); const side = l.h - r.h;
      return merge(stance([0.4 * side, 0, Z - 0.3 * (l.dip + r.dip)]), cloth(u, { g: 1.2 }), ears(-2 * (l.h + r.h)), face('open', blinks(u, [[0.9, 0.94]]), 0), arm('L', u, [[0, 'guard']], [0, 0, 0.12 * l.h - 0.12 * l.dip]), arm('R', u, [[0, 'guard']], [0, 0, 0.12 * r.h - 0.12 * r.dip]), {
        topL: { p: [0.6 * l.h, 0, 10.5 * l.h], r: [0, 360 * smooth(l.f), 0] }, topR: { p: [-0.6 * r.h, 0, 10.5 * r.h], r: [0, -360 * smooth(r.f), 0] }, chest: { r: [-2 * (l.h + r.h), 0, 3 * side] }, head: { r: [-7 * (l.h + r.h), 4 * side, 13 * side] },
      });
    },
  },

  // fidget: the sly one. A slow tilt of the head and a wink: the near eye shuts to a smile, the far one never leaves you
  idle_wink: {
    seconds: 2.4,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.24, 1], [0.74, 1], [0.95, 0]]); const wink = win(u, 0.38, 0.62, 0.03); const nod = win(u, 0.36, 0.66, 0.1); return merge(stance([0.6 * on, 0, Z - 0.2 * on], [0, 1.2 * on, 0]), cloth(u, { amp: 3.6 + 3 * on }), ears(2 * on + 3 * wink), face(wink > 0.5 ? 'happy' : 'open', 0.25 * on, 4 * nod, 'open'), arm('L', u, [[0, 'guard']], [0.05 * on, -0.12 * on, 0.1 * on]), arm('R', u, [[0, 'guard']], [0, 0, -0.06 * on]), { body: { r: [0, 0, 4 * on] }, chest: { r: [-1 * on, 0, 5 * on] }, head: { r: [2 * on + 3 * nod, 12 * on, 9 * on] } }); },
  },

  // battle: it draws the right handful back over the shoulder, eyes narrowing
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(stance([-0.5 * w, 1.3 * w, Z - 1.0 * w], [0, 0, -4 * w]), cloth(u, { g: 0.5, cycles: 1, back: -4 * w, lift: 3 * w }), ears(0, 16 * w), face('open', 0.35 * w), arm('R', u, [[0, 'guard'], [0.85, 'cock']]), arm('L', u, [[0, 'guard'], [0.85, 'guard']], [-0.1 * w, -0.3 * w, 0]), { body: { r: [-2 * w, 0, -9 * w] }, chest: { r: [-1 * w, 0, -14 * w] }, head: { r: [3 * w, 0, 21 * w] }, topR: { p: [0, 0, 0.8 * w] } }); } },

  // battle: it steps through and gives the foe the whole harvest; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.28, 0]]); const hit = K(u, [[0.06, 0], [0.38, 1], [0.62, 1], [1, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 28 * hit - 23 * pre;
      return merge(stance([-0.5 * pre + 0.4 * hit, 1.3 * pre - 3.2 * hit, Z - 1.0 * pre - 1.2 * hit], [5 * hit, 0, 0], { R: { p: [0, -3.6 * step, 1.1 * air], r: [-9 * air, 0, 0] } }), cloth(u, { g: 0.6, cycles: 1, back: 18 * hit - 4 * pre, lift: 3 * pre }), ears(0, 16 * pre + 14 * hit), face('open', 0.3, 13 * hit), arm('R', u, [[0, 'cock'], [0.08, 'cock'], [0.38, 'give'], [0.62, 'give'], [1, 'guard']]), arm('L', u, [[0, 'guard'], [0.38, 'cock'], [0.62, 'cock'], [1, 'guard']]), {
        body: { r: [6 * hit - 2 * pre, 0, 0.38 * tw] }, chest: { r: [5 * hit - 1 * pre, 0, 0.62 * tw] }, head: { r: [-8 * hit, 0, -0.85 * tw] }, handR: { r: [-46 * hit, 0, 0] }, fruitR: { p: [0, -2.4 * hit, 0.6 * hit], s: 1 + 0.16 * hit }, topR: { p: [0, -1.4 * hit, 0.4 * hit] },
      });
    },
  },

  // battle: hit. Rocked back on its heels, the fruit jumping off its palms
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge(stance([0.4 * q, 1.6 * k, Z - 0.8 * k], [-4 * k, 0, 2 * q]), cloth(u, { g: 1.7, back: -12 * k, up: 5 * k, lift: 3 * k }), ears(24 * k, 10 * k, 16 * k), face(u > 0.06 ? 'shut' : 'open', 0, 14 * k), arms(k, [[0, 'guard'], [1, 'flung']]), { body: { r: [-6 * k, 2 * q, 0] }, chest: { r: [-6 * k, 0, 4 * q] }, head: { r: [-10 * k, 6 * q, 6 * q + 6 * k] }, fruitL: { p: [0, 0, 0.8 * k] }, fruitR: { p: [0, 0, 0.8 * k] }, topL: { p: [0.6 * k, 0, 2.6 * k], r: [0, 20 * q, 0] }, topR: { p: [-0.6 * k, 0, 2.6 * k], r: [0, -20 * q, 0] } }); } },

  // battle: a smaller blow, met with both sleeves
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(stance([0, 1.0 * k, Z - 0.9 * k]), cloth(u, { g: 0.8, cycles: 1, back: -5 * k }), ears(4 * k, 16 * k), face(k > 0.5 ? 'shut' : 'open'), arms(k, [[0, 'guard'], [1, 'ward']]), { body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [6 * k, 0, 5 * k] } }); } },

  // battle: knocked out. The knees go, the robe spreads, and it sinks with its fruit still in its hands
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const q = Math.sin(TAU * 1.5 * u) * (1 - d);
      return merge(stance([0.6 * q, 1.0 * j + 0.8 * d, Z - 3.0 * d], [2 * d, 2 * q + 2 * d, 0], { L: { p: [0.5 * d, 0.3 * d, 0], r: [0, 0, 8 * d] }, R: { p: [-0.5 * d, -0.3 * d, 0], r: [0, 0, -8 * d] } }), cloth(u, { g: 1 - d, back: -6 * j, up: 3 * d, amp: 3 * (1 - d), lift: 5 * d }), ears(10 * j + 24 * d, 18 * d, 15 * d), face(u > 0.05 ? 'shut' : 'open', 0, 11 * j + 2 * d), arms(u, [[0, 'guard'], [0.14, 'flung'], [0.74, 'limp']]), {
        body: { r: [-5 * j + 9 * d, 0, 0] }, chest: { r: [-5 * j + 11 * d, 3 * d, 3 * q] }, head: { r: [-10 * j + 13 * d, -8 * d, 5 * q] }, tassel: { r: [-14 * d, 0, 0] }, skirtF: { r: [-24 * d, 0, 0] }, topL: { p: [0, 0, 2 * j] }, topR: { p: [0, 0, 2 * j] },
      });
    },
  },

  // battle / evolution: both hands to the sky, and the crown of each heap flies higher still
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.24, 0.11); const k = K(u, [[0.14, 0], [0.34, 1], [0.84, 1], [1, 0]]); const f = Math.min(1, Math.max(0, (u - 0.26) / 0.54)); const h = 4 * f * (1 - f);
      return merge(stance([0, 0, Z - 1.1 * g + 0.3 * k]), cloth(u, { g: 1.4, cycles: 3, up: 6 * k, amp: 7, lift: 2 * k }), ears(5 * g - 3 * k), face(k > 0.3 ? 'happy' : 'open', 0, 14 * k), arms(u, [[0, 'guard'], [0.16, 'near'], [0.36, 'sky'], [0.82, 'sky'], [1, 'guard']]), { body: { r: [4 * g - 3 * k, 0, 0] }, chest: { r: [5 * g - 7 * k, 0, 0] }, head: { r: [5 * g - 7 * k, 3 * osc(u, 2) * k, 0] }, topL: { p: [0, 0, 9 * h], r: [0, 360 * smooth(f), 0] }, topR: { p: [0, 0, 9 * h], r: [0, -360 * smooth(f), 0] } });
    },
  },

  // sent out: a deep bow over its fruit, unfolding to its full height, ears last
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.5); const o = win(u, 0.56, 0.98, 0.16); return merge(stance([0, -0.3 * c, Z - 2.6 * c + 0.2 * o]), cloth(u, { g: 1, cycles: 1, up: 9 * c, lift: 3 * c }), ears(16 * c - 4 * o, 14 * c, 14 * c - 7 * o), face(u < 0.3 ? 'shut' : 'open', 0, 5 * o), arms(u, [[0, 'near'], [0.28, 'near'], [0.66, 'flung'], [1, 'guard']]), { body: { r: [10 * c - 2 * o, 0, 0] }, chest: { r: [10 * c - 4 * o, 0, 0] }, head: { r: [6 * c - 4 * o, 0, 0] }, skirtF: { r: [-14 * c, 0, 0] }, topL: { p: [0, 0, 1.6 * o] }, topR: { p: [0, 0, 1.6 * o] } }); } },

  // recalled: it bows its head and offers the left hand
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(stance([0, 0.4 * k, Z - 0.3 * k]), cloth(u, { g: 0.7, cycles: 1 }), ears(3 * k, 5 * k), face(k > 0.45 ? 'shut' : 'open'), arm('L', u, [[0, 'guard'], [0.5, 'give']]), arm('R', u, [[0, 'guard']]), { body: { r: [5 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, head: { r: [7 * k, 0, 4 * k] } }); } },
};

export default rigDef({ joints, clips });

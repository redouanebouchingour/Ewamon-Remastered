// Thundrum's rig: a thunder ape on its knuckles, three drums on its back. The model is a sculpt (sculpt/thundrum.mjs) with its own skin
// weights. Four planted limbs: the feet hold by IK under the root (planted()), the fists by IK under the chest (fists()), so it can
// breathe, sink and lunge over knuckles that stay on the ground, and walks on all fours. When it lets go the arms go through named
// poses. The drums jounce and beat, the loincloth's flap and the ears follow.
// Its attack is both fists brought down from over its head; its fidgets a gorilla's chest beat, answered by the drums, a scratch, a look.
import { DRUMS, EYE_AXES, J } from '../sculpt/thundrum.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { aimArm, armPoser, eyeSlits, legIk, planted } from './lib/kit.mjs';
import { add, euler, lerp, matR, mm, mv, sub } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const rotOf = ([x, y, z]) => euler([0, 1, 2].map((i) => [x[i], y[i], z[i]]));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: rotOf(EYE_AXES[s]) }, { name: `ear${s}`, parent: 'head', at: J.ear[s] }]),
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
  { name: 'flap', parent: 'body', at: J.flap }, ...DRUMS.map(([at], i) => ({ name: `drum${i + 1}`, parent: 'chest', at })),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const { arm, arms } = armPoser(J, {
  over: [[0.5, -0.25, 0.9], [-0.25, -0.1, 1]], slam: [[0.3, -0.8, -0.6], [-0.1, -0.5, -0.9]], thump: [[0.75, -0.55, -0.4], [-0.95, -0.55, 0.15]], off: [[0.95, -0.5, -0.05], [-0.3, -0.95, 0.35]],
  flex: [[1, -0.1, 0.1], [0.25, -0.3, 1]], block: [[0.6, -0.8, 0.0], [-0.45, -0.5, 0.75]], flung: [[1, 0.1, -0.1], [0.75, -0.4, 0.3]], scratch: [[0.95, 0.15, -0.05], [-0.8, -0.3, -0.5]],
});

/** Eyes shut by 0..1; shut for good they are put away, and the drawn lash under them shows. */
const eyes = (shut = 0) => (shut > 0.82 ? { eyeL: { s: HIDE }, eyeR: { s: HIDE } } : eyeSlits(shut));

/** Where the chest joint carries its points in this pose: x -> R x + t. */
function chestAt(pose) {
  let R = matR([0, 0, 0]); let t = [0, 0, 0];
  for (const [n, at] of [['root', [0, 0, 0]], ['body', J.body], ['chest', J.chest]]) { const q = pose[n] ?? {}; const r = matR(q.r ?? [0, 0, 0]); t = add(mv(R, add(add(at, q.p ?? [0, 0, 0]), mv(r, at.map((v) => -v)))), t); R = mm(R, r); }
  return { R, t };
}
/**
 * The arms of a pose, planted: each fist where it was modelled, moved by `at[s].p` and tipped by `at[s].r`; `free` 0..1 eases the arm over to
 * the pose `to` (a result of arm / arms).
 */
function fists(pose, at = {}, free = {}, to = {}) {
  const { R, t } = chestAt(pose); const out = { ...pose }; const r = euler(R);
  for (const s of SIDES) {
    const f = at[s] ?? {}; const q = legIk({ hip: J.shoulder[s], knee: J.elbow[s], ankle: J.wrist[s] }, { p: t, r }, add(J.wrist[s], f.p ?? [0, 0, 0]), f.r ?? [0, 0, 0]);
    const k = free[s] ?? 0; const names = [[`arm${s}`, q.leg], [`fore${s}`, q.shin], [`hand${s}`, q.foot]];
    if (k <= 0) for (const [n, v] of names) out[n] = { r: v };
    else {
      // blend by direction, not by angle, so the arm swings the short way
      const dirs = (a, b) => { const A = matR(a); const u = mv(A, sub(J.elbow[s], J.shoulder[s])); return [u, mv(mm(A, matR(b)), sub(J.wrist[s], J.elbow[s]))]; };
      const d0 = dirs(q.leg, q.shin); const g = to[`arm${s}`] ? dirs(to[`arm${s}`].r, to[`fore${s}`].r) : dirs([0, 0, 0], [0, 0, 0]);
      const m = aimArm({ sh: J.shoulder[s], el: J.elbow[s], wr: J.wrist[s] }, lerp(d0[0], g[0], k), lerp(d0[1], g[1], k));
      out[`arm${s}`] = { r: m.arm }; out[`fore${s}`] = { r: m.fore }; out[`hand${s}`] = { r: q.foot.map((v) => v * (1 - k)) };
    }
  }
  return out;
}
/** The drums: `beat(i)` how hard each is struck, `j` how they jounce. */
const drums = (u, { g = 1, cycles = 2, beat = () => 0, back = 0 } = {}) => Object.fromEntries(DRUMS.map(([, d], i) => { const b = beat(i); return [`drum${i + 1}`, { p: [d[0] * 0.8 * b, d[1] * 0.8 * b, d[2] * 0.8 * b + 0.18 * g * osc(u, cycles, 0.12 * i)], r: [2.5 * g * osc(u, cycles, 0.1 + 0.13 * i) + back, 1.5 * g * osc(u, cycles, 0.3 + 0.1 * i), 0], s: 1 + 0.16 * b }]; }));
const hangs = (u, { g = 1, cycles = 2, back = 0, ear = 0 } = {}) => ({ flap: { r: [2.5 * g * osc(u, cycles, 0.25) + back, 1.5 * g * osc(u, cycles, 0.4), 0] }, earL: { r: [0, -ear - 1.5 * g * osc(u, cycles, 0.3), 2 * g * osc(u, cycles)] }, earR: { r: [0, ear + 1.5 * g * osc(u, cycles, 0.6), -2 * g * osc(u, cycles, 0.3)] } });

const clips = {
  // it rocks on its knuckles, breathing through its teeth, eyes going round
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.26, 15], [0.46, 15], [0.58, -13], [0.8, -13], [0.92, 0]]);
      return fists({
        ...stance([0.5 * osc(u, 1), 0.25 * osc(u, 1, 0.25), -0.35 - 0.25 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1), 0]), body: { r: [0.8 * br, -0.8 * osc(u, 1), 1.2 * osc(u, 1, 0.1)] }, chest: { r: [-1.4 * osc(u, 2, 0.1), 0, look * 0.1], s: [1 + 0.012 * br, 1 + 0.02 * br, 1] },
        head: { r: [1.8 * osc(u, 2, 0.4), look * 0.3, look] }, jaw: { r: [2 + 2.5 * osc(u, 2, 0.5), 0, 0] }, ...eyes(blinks(u, [[0.34, 0.37], [0.86, 0.89]])), ...drums(u, { g: 0.6 }), ...hangs(u, { ear: 3 * osc(u, 1, 0.2) }),
      });
    },
  },

  // on all fours: each fist goes with the foot across from it, the shoulders rolling over the arms
  walk: {
    seconds: 0.84,
    pose: (t, u) => {
      const step = (ph, A, lift, tip) => { const v = (((u + ph) % 1) + 1) % 1; const down = 0.6; if (v < down) { const q = v / down; return { p: [0, A * (2 * q - 1), 0.35 * smooth((q - 0.8) / 0.2)], r: [-tip * 0.6 * smooth(1 - q / 0.14) + tip * smooth((q - 0.75) / 0.25), 0, 0] }; } const q = (v - down) / (1 - down); return { p: [0, A * (1 - 2 * smooth(q)), 0.35 * (1 - q) + lift * Math.sin(Math.PI * q)], r: [K(q, [[0, tip], [0.4, tip * 1.5], [0.85, -tip * 0.5], [1, -tip * 0.6]]), 0, 0] }; };
      const s = osc(u, 1, 0.22);
      return fists({
        ...stance([0.9 * osc(u, 1, 0.03), -0.2, -0.8 + 0.35 * osc(u, 2, -0.05)], [3, 2 * s, 2 * s], { L: step(0, 3.0, 1.9, 13), R: step(0.5, 3.0, 1.9, 13) }), body: { r: [2, -2 * s, -3 * s] }, chest: { r: [1, 2.6 * s, 5 * s] }, head: { r: [-6 + 1.6 * osc(u, 2, 0.1), -2 * s, -5 * s] }, jaw: { r: [2, 0, 0] }, ...eyes(0.1),
        ...drums(u, { g: 2.2 }), ...hangs(u, { g: 1.8, back: 6 }),
      }, { L: step(0.54, 3.2, 2.2, 9), R: step(0.04, 3.2, 2.2, 9) });
    },
  },

  // fidget: ears up, it swings its big head round and leans on one arm
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]);
      return fists({
        ...stance([0.9 * on, -0.3 * on, -0.35 - 0.5 * on + 0.15 * osc(u, 2)]), body: { r: [1 * on, 0, 5 * on] }, chest: { r: [1 * on, 2 * on, 7 * on] }, head: { r: [-2 * on, 11 * on, 24 * on] }, jaw: { r: [1, 0, 0] }, ...eyes(0.35 * win(u, 0.36, 0.72, 0.06) + blinks(u, [[0.28, 0.32], [0.86, 0.9]])), ...drums(u, { g: 0.6 }), ...hangs(u, { ear: 12 * on }),
      });
    },
  },

  // fidget: up on its hind legs, it beats its chest, faster and faster, and the drums answer every blow
  idle_chestbeat: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.78, 1], [0.96, 0]]); const w = win(u, 0.2, 0.74, 0.03); const l = Math.max(0, osc(u, 7)) * w; const r = Math.max(0, osc(u, 7, 0.5)) * w; const b = Math.max(l, r); const shout = win(u, 0.22, 0.8, 0.06);
      const p = { ...stance([0.3 * (r - l), 1.0 * on, -0.35 - 0.2 * on]), body: { r: [-13 * on, 0, 1.5 * (l - r)] }, chest: { r: [-15 * on, 0, 2.5 * (l - r)], s: 1 + 0.03 * on }, head: { r: [16 * on - 5 * shout, 3 * (l - r), 0] }, jaw: { r: [2 + 20 * shout, 0, 0] }, ...eyes(0.4 * shout), ...drums(u, { g: 1, cycles: 7, beat: (i) => (i === 0 ? l : i === 1 ? r : 0.6 * b) }), ...hangs(u, { g: 1.5, cycles: 7, ear: 8 * on }) };
      const k = K(u, [[0, 0], [0.17, 1], [0.78, 1], [0.95, 0]]); const beat = (x) => [[0, 'off'], [1, 'thump']].map(([q, n]) => [q, n, x]);
      return fists(p, {}, { L: k, R: k }, { ...arm('L', l, beat(l)), ...arm('R', r, beat(r)) });
    },
  },

  // fidget: three fists down, it has a good scratch at its ribs, and enjoys it
  idle_scratch: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.76, 1], [0.95, 0]]); const q = osc(u, 10) * win(u, 0.22, 0.74, 0.04);
      return fists({ ...stance([-1.0 * on, 0.2 * on, -0.35 - 0.3 * on]), body: { r: [0, -3 * on, 0] }, chest: { r: [-2 * on, -5 * on, 5 * on] }, head: { r: [2 * on, 12 * on, 8 * on + q] }, jaw: { r: [2 + 5 * on + 1.5 * q, 0, 0] }, ...eyes(0.75 * on), ...drums(u, { g: 0.8 }), ...hangs(u, { ear: -6 * on }) }, {}, { L: K(u, [[0, 0], [0.2, 1], [0.76, 1], [0.96, 0]]) }, arm('L', 1, [[0, 'guard'], [1, 'scratch']], [0, 0, 0.2 * q]));
    },
  },

  // battle: it rears up, both fists over its head
  windup: {
    seconds: 0.25,
    pose: (t, u) => { const w = smooth(u / 0.85); return fists({ ...stance([0, 1.6 * w, -0.35 - 0.3 * w]), body: { r: [-10 * w, 0, 0] }, chest: { r: [-16 * w, 0, 0] }, head: { r: [14 * w, 0, 0] }, jaw: { r: [2 + 12 * w, 0, 0] }, ...eyes(0.3 * w), ...drums(u, { g: 0.4, cycles: 1, back: -6 * w }), ...hangs(u, { g: 0.4, cycles: 1, back: -6 * w, ear: -8 * w }) }, {}, { L: w, R: w }, arms(1, [[0, 'over'], [1, 'over']])); },
  },

  // battle: and down, the whole ape behind them; the ground booms at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const p = K(u, [[0, 1], [0.14, 1], [0.38, 0]]); const h = K(u, [[0.16, 0], [0.39, 1], [0.62, 1], [1, 0]]); const b = win(u, 0.36, 0.64, 0.06); const step = K(u, [[0.06, 0], [0.36, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.06, 0.38, 0.14) + win(u, 0.68, 0.98, 0.14); const f = { p: [0, -2.0 * step, 1.0 * air], r: [-6 * air, 0, 0] };
      return fists({ ...stance([0, 1.6 * p - 3.4 * h, -0.35 - 0.3 * p - 1.2 * h], [3 * h, 0, 0], { L: f, R: f }), body: { r: [-10 * p + 7 * h, 0, 0] }, chest: { r: [-16 * p + 9 * h, 0, 0] }, head: { r: [14 * p - 14 * h, 0, 0] }, jaw: { r: [14 + 10 * h, 0, 0] }, ...eyes(0.25), ...drums(u, { g: 0.5, cycles: 1, beat: () => b, back: 9 * h }), ...hangs(u, { g: 0.5, cycles: 1, back: 14 * h, ear: 10 * h }) },
        { L: { p: [-1.6 * h, -5.4 * h, 0] }, R: { p: [1.6 * h, -5.4 * h, 0] } }, { L: p, R: p }, arms(1, [[0, 'over'], [1, 'over']]));
    },
  },

  // battle: hit: knocked up off its fists
  hurt: {
    seconds: 0.26,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return fists({ ...stance([0.5 * sh, 1.6 * k, -0.35 - 0.5 * k], [-2 * k, 0, 2 * sh]), body: { r: [-7 * k, 2 * sh, 0] }, chest: { r: [-8 * k, 0, 4 * sh - 6 * k] }, head: { r: [-6 * k, 5 * sh, 6 * sh + 7 * k] }, jaw: { r: [2 + 18 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0), ...drums(u, { g: 3, cycles: 3, back: -8 * k }), ...hangs(u, { back: -9 * k, ear: -14 * k }) }, {}, { L: 0.75 * k, R: 0.75 * k }, arms(1, [[0, 'flung'], [1, 'flung']])); },
  },

  // battle: a smaller blow, taken on two crossed forearms
  recoil: {
    seconds: 0.25,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return fists({ ...stance([0, 1.2 * k, -0.35 - 0.8 * k]), body: { r: [-3 * k, 0, 0] }, chest: { r: [-5 * k, 0, 0] }, head: { r: [9 * k, 0, 0] }, jaw: { r: [2 - 2 * k, 0, 0] }, ...eyes(0.7 * k), ...drums(u, { cycles: 1 }), ...hangs(u, { g: 0.6, cycles: 1, back: -5 * k, ear: -8 * k }) }, {}, { L: k, R: k }, arms(1, [[0, 'block'], [1, 'block']])); },
  },

  // battle: knocked out: the arms give way, the chin comes down between the fists, the drums slide
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return fists({ ...stance([0.9 * sway, 1.0 * j + 1.6 * d, -0.35 - 3.0 * d], [2 * d, 2 * sway - 3 * d, 0], { L: { p: [0.8 * d, 0, 0], r: [0, 0, 8 * d] }, R: { p: [-0.8 * d, 0.6 * d, 0], r: [0, 0, -8 * d] } }), body: { r: [-5 * j + 10 * d, 0, 0] }, chest: { r: [-6 * j + 13 * d, -3 * d, 4 * sway] }, head: { r: [-10 * j - 9 * d, 9 * d, 6 * sway] }, jaw: { r: [2 + 14 * j + 5 * d, 0, 0] }, ...eyes(Math.max(1.6 * d, j)), ...drums(u, { g: 1.5 * (1 - d), back: 12 * d }), ...hangs(u, { g: 1 - d, back: -4 * d, ear: -16 * d }) },
        { L: { p: [3.4 * d, -2.2 * d, 0], r: [0, 0, 16 * d] }, R: { p: [-3.4 * d, -1.4 * d, 0], r: [0, 0, -16 * d] } }, { L: 0.5 * j, R: 0.5 * j }, arms(1, [[0, 'flung'], [1, 'flung']]));
    },
  },

  // battle / evolution: up on its hind legs, both fists at the sky, bellowing, the drums rolling
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.24, 0.1); const k = K(u, [[0.12, 0], [0.34, 1], [0.74, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k;
      return fists({ ...stance([0.1 * q, 0.9 * k, -0.35 - 1.2 * g]), body: { r: [4 * g - 12 * k, 0, 0.6 * q] }, chest: { r: [4 * g - 16 * k, 0, 0.8 * q], s: 1 + 0.03 * k }, head: { r: [6 * k, 0, 1.4 * q] }, jaw: { r: [2 + 24 * k, 0, 0] }, ...eyes(0.4 * k), ...drums(u, { g: 1.2, cycles: 3, beat: (i) => k * Math.max(0, osc(u, 5, i / 3)) }), ...hangs(u, { g: 1.6, cycles: 3, ear: 10 * k }) }, {}, { L: k, R: k }, arms(1, [[0, 'flex'], [1, 'flex']], [0, 0, 0.04 * q]));
    },
  },

  // sent out: it drops onto its fists like a thunderclap and pushes itself up
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.22) / 0.5); const o = win(u, 0.55, 0.98, 0.16); return fists({ ...stance([0, -0.6 * c, -0.35 - 2.4 * c + 0.4 * o]), body: { r: [4 * c - 2 * o, 0, 0] }, chest: { r: [6 * c - 4 * o, 0, 0] }, head: { r: [-10 * c - 2 * o, 0, 0] }, jaw: { r: [2 + 14 * o, 0, 0] }, ...eyes(u < 0.2 ? 1 : 0), ...drums(u, { cycles: 1, beat: () => 0.8 * o, back: 6 * c }), ...hangs(u, { cycles: 1, back: 5 * c, ear: 8 * o - 10 * c }) }, { L: { p: [1.4 * c, -0.8 * c, 0] }, R: { p: [-1.4 * c, -0.8 * c, 0] } }); },
  },

  // recalled: a grunt and a nod
  exit: {
    seconds: 0.35,
    pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return fists({ ...stance([0, 0.2 * k, -0.35 - 0.9 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [8 * k, 0, 0] }, jaw: { r: [2 - k, 0, 0] }, ...eyes(k), ...drums(u, { g: 0.5, cycles: 1 }), ...hangs(u, { g: 0.5, cycles: 1, ear: -5 * k }) }); },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

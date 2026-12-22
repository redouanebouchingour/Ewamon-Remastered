// Kykaiser Tenjin's rig: a dragon knight with a broad sword in each hand. The model is a sculpt (sculpt/kykaiser_tenjin.mjs) with its
// own skin weights; the clips are the shared fighter's (rigs/ravatar.mjs) through a swordsman's arm poses, so its strike is a
// cut from over the shoulder. The mane streams in three links, the tail in seven, the coat-tails swing, the halo hovers behind the crest
// and turns. Its fidgets: an imperial survey over raised blades, and a flourish that ends with both swords crossed.
import { EYE_AXES, J } from '../sculpt/kykaiser_tenjin.mjs';
import { K, merge, osc, rigDef, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';
import { fighter, tailPivotJoints, tails } from './ravatar.mjs';

const SIDES = ['L', 'R'];
const manes = ['mane1', 'mane2', 'mane3'];
const rotOf = ([x, y, z]) => euler([0, 1, 2].map((i) => [x[i], y[i], z[i]]));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: rotOf(EYE_AXES[s]) })),
  ...manes.map((n, i) => ({ name: n, parent: i === 0 ? 'head' : manes[i - 1], at: J.mane[i] })), { name: 'halo', parent: 'head', at: J.halo },
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
  ...SIDES.map((s) => ({ name: `coat${s}`, parent: 'body', at: J.coat[s] })),
  ...tailPivotJoints(J.tail),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
const { arm, arms } = armPoser(J, {
  high: [[0.6, 0.2, 0.78], [0.1, 0.2, 0.98]],         // the sword drawn back over the shoulder
  rake: [[0.12, -0.96, -0.12], [-0.3, -0.95, -0.02]], // and brought down across the front
  low: [[0.7, 0.25, -0.65], [0.5, -0.45, -0.72]], block: [[0.35, -0.85, 0.05], [-0.62, -0.4, 0.68]], wide: [[0.92, 0.1, 0.18], [0.7, -0.25, 0.66]], flung: [[0.88, 0.2, -0.05], [0.8, -0.4, 0.35]],
  salute: [[0.3, -0.82, -0.3], [-0.5, -0.45, 0.78]], open: [[0.4, -0.85, -0.2], [0.1, -0.98, 0.1]], cross: [[0.42, -0.8, -0.1], [-0.72, -0.55, 0.45]],
});
/** Mane, tail, coat-tails and halo: `g` how lively, `back` how far they stream behind. */
function loose(u, { g = 1, back = 0, cycles = 2, tail = 4, tailCycles = 1 } = {}) {
  return merge(
    { ...wave(manes, u, { cycles, lag: 0.15, amp: [1.4 * g, 2.6 * g, 2 * g], grow: 0.4 }), ...wave(tails, u, { cycles: tailCycles, lag: 0.1, amp: [0.7 * g, 0, tail], grow: 0.1 }) },
    Object.fromEntries(manes.map((n, i) => [n, { r: [-back * (0.45 + 0.15 * i), 0, 0] }])),
    { coatL: { r: [2.5 * g * osc(u, cycles, 0.2) + back * 0.9, -2 * g * osc(u, cycles, 0.35), 0] }, coatR: { r: [2.5 * g * osc(u, cycles, 0.65) + back * 0.9, 2 * g * osc(u, cycles, 0.8), 0] } },
    { halo: { p: [0, 0.2 * osc(u, 1, 0.2), 0.35 * osc(u, cycles, 0.1)], r: [2 * osc(u, 1, 0.3), 7 * osc(u, 1), 0] } },
  );
}
const base = fighter({ J, stance, arm, arms, grip: () => ({}), loose, h: 0.85 });
delete base.idle_swish; delete base.idle_roar;

// the wrists turn the blades: level and forwards in the cut, upright in the guard, off the ground when it kneels
const wrists = {
  windup: (u) => ({ handR: { r: [-30 * smooth(u / 0.85), 0, 0] } }),
  lunge: (u) => ({ handR: { r: [K(u, [[0, -30], [0.38, 22], [0.62, 22], [1, 0]]), 0, 0] } }),
  faint: (u) => { const d = smooth((u - 0.16) / 0.6); return { handL: { r: [-56 * d, 0, 16 * d] }, handR: { r: [-56 * d, 0, -16 * d] } }; },
  enter: (u) => { const c = 1 - smooth((u - 0.22) / 0.5); return { handL: { r: [-50 * c, 0, 16 * c] }, handR: { r: [-50 * c, 0, -16 * c] } }; },
  celebrate: (u) => { const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); return { handL: { r: [-52 * k, 0, 0] }, handR: { r: [-52 * k, 0, 0] }, halo: { r: [0, 180 * smooth((u - 0.1) / 0.8), 0], s: 1 + 0.12 * k } }; },
  recoil: (u) => { const k = win(u, 0, 1, 0.35); return { handL: { r: [-40 * k, 0, 0] }, handR: { r: [-40 * k, 0, 0] } }; },
  exit: (u) => { const k = win(u, 0, 1.2, 0.38); return { handL: { r: [-46 * k, 0, 0] }, handR: { r: [-46 * k, 0, 0] } }; },
};

const clips = {
  ...base,
  // fidget: an imperial survey: chin up, one blade raised to rest against the shoulder, a slow look across its court
  idle_survey: {
    seconds: 3.2,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.8, 1], [0.97, 0]]); const look = K(u, [[0.18, 0], [0.34, 24], [0.5, 24], [0.66, -20], [0.78, -20], [0.94, 0]]);
      return {
        ...stance([0, 0.3 * on, -0.45 + 0.35 * on]), body: { r: [-2 * on, 0, 0] }, chest: { r: [-4 * on, 0, look * 0.2] }, head: { r: [-7 * on, 0, look] }, jaw: { r: [1, 0, 0] }, ...eyes(0.1 + 0.35 * on + blinks(u, [[0.57, 0.6]])),
        ...arm('L', on, [[0, 'guard'], [1, 'salute']]), ...arm('R', on, [[0, 'guard'], [1, 'low']], [0, 0.1 * on, 0]), handL: { r: [-52 * on, 0, 0] },
        ...loose(u, { cycles: 2, tail: 4.5 }),
      };
    },
  },
  // fidget: a flourish: both blades sweep out wide, spin once in the wrist and come together crossed before it
  idle_flourish: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.14, 1], [0.84, 1], [0.98, 0]]); const spin = 360 * smooth((u - 0.2) / 0.3); const x = win(u, 0.54, 0.86, 0.12);
      return {
        ...stance([0, -0.3 * x, -0.45 - 0.9 * on + 0.3 * x]), body: { r: [2 * on, 0, 5 * osc(u, 1) * on] }, chest: { r: [3 * x, 0, 7 * osc(u, 1) * on] }, head: { r: [4 * x, 0, -9 * osc(u, 1) * on] }, jaw: { r: [2 + 10 * x, 0, 0] }, ...eyes(0.1 + 0.4 * x),
        ...arms(u, [[0, 'guard'], [0.18, 'wide'], [0.48, 'wide'], [0.62, 'cross'], [0.8, 'cross'], [0.98, 'guard']]),
        handL: { r: [spin - 34 * x, 0, 0] }, handR: { r: [spin - 34 * x, 0, 0] },
        ...loose(u, { g: 1.3, cycles: 2, tail: 5, tailCycles: 2 }),
      };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u), wrists[n]?.(u)) }])) });

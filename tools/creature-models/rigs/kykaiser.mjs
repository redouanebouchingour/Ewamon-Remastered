// Kykaiser's rig: a dragon knight whose arms end in blades. The model is a sculpt (sculpt/kykaiser.mjs) with its own skin weights;
// the clips are the shared fighter's (rigs/ravatar.mjs) through a swordsman's arm poses, like its Tenjin form's: the strike is a cut
// from over the shoulder. There are no hands, so a pose is judged by where a blade points. The mane streams in three links, the plume of
// a tail in six, the feathers on the hips swing. Its fidgets: an imperial survey, and a flare: blades crossed, then thrown wide as mane and tail bristle.
import { EYE_AXES, J } from '../sculpt/kykaiser.mjs';
import { K, TAU, merge, osc, rigDef, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, eyeSlits as eyes, fighter, planted } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const manes = ['mane1', 'mane2', 'mane3'];
const tails = J.tail.map((_, i) => `tail${i + 1}`);
const rotOf = ([x, y, z]) => euler([0, 1, 2].map((i) => [x[i], y[i], z[i]]));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: rotOf(EYE_AXES[s]) })),
  ...manes.map((n, i) => ({ name: n, parent: i === 0 ? 'head' : manes[i - 1], at: J.mane[i] })),
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
  ...SIDES.map((s) => ({ name: `coat${s}`, parent: 'body', at: J.coat[s] })),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] directions for the left arm; the blade carries on along the forearm. */
const { arm, arms } = armPoser(J, {
  high: [[0.75, 0.2, 0.6], [0.5, 0.35, 0.8]], rake: [[0.2, -0.96, -0.02], [-0.3, -0.95, -0.12]],
  low: [[0.9, 0.2, -0.4], [0.94, -0.05, -0.12]], block: [[0.55, -0.8, 0.1], [-0.3, -0.6, 0.74]], wide: [[0.95, 0.1, 0.2], [0.82, -0.1, 0.56]], flung: [[0.92, 0.2, 0.02], [0.92, 0.1, 0.25]],
  salute: [[0.45, -0.85, -0.1], [-0.4, -0.55, 0.74]], open: [[0.65, -0.72, -0.15], [0.35, -0.92, 0.1]],
  back: [[0.8, 0.5, -0.35], [0.66, 0.7, -0.22]], cross: [[0.45, -0.86, 0.05], [-0.6, -0.6, 0.5]],
});
/** Mane, tail and hip feathers: `g` how lively, `back` how far they stream behind. */
function loose(u, { g = 1, back = 0, cycles = 2, tail = 4, tailCycles = 1 } = {}) {
  return merge(
    { ...wave(manes, u, { cycles, lag: 0.15, amp: [1.4 * g, 2.6 * g, 2 * g], grow: 0.4 }), ...wave(tails, u, { cycles: tailCycles, lag: 0.1, amp: [0.7 * g, 0, tail], grow: 0.1 }) },
    Object.fromEntries(manes.map((n, i) => [n, { r: [-back * (0.45 + 0.15 * i), 0, 0] }])),
    { coatL: { r: [2.5 * g * osc(u, cycles, 0.2) + back * 0.9, -2 * g * osc(u, cycles, 0.35), 0] }, coatR: { r: [2.5 * g * osc(u, cycles, 0.65) + back * 0.9, 2 * g * osc(u, cycles, 0.8), 0] } },
  );
}
/** Lifts (> 0) or drops the tail: turns its first links about the way it runs. */
const tailUp = (k) => ({ tail1: { r: [k, -0.4 * k, 0] }, tail2: { r: [0.5 * k, -0.4 * k, 0] } });
const base = fighter({ J, stance, arm, arms, grip: () => ({}), loose, h: 0.85, tailUp });
delete base.idle_swish; delete base.idle_roar;

/** Laid over the shared clips: the crest hides the face when the head bows, and the tail must clear the ground when it sinks. */
const over = {
  enter: (u) => { const c = 1 - smooth((u - 0.22) / 0.5); return { head: { r: [-10 * c, 0, 0] }, ...tailUp(9 * c) }; },
  faint: (u) => { const d = smooth((u - 0.16) / 0.6); return { head: { r: [-14 * d, 0, 0] }, ...tailUp(18 * d) }; },
  hurt: (u) => tailUp(5 * win(u, 0, 1.4, 0.2)), lunge: (u) => tailUp(6 * win(u, 0.1, 0.95, 0.2)),
};
/** Replaces the shared clip's arms: the running blades trail, the off hand sweeps back in the cut. */
const instead = {
  walk: (u) => { const s = osc(u, 1, 0.22); return { ...arm('L', 0, [[0, 'back']], [0, 0.26 * s, 0.05 * osc(u, 2, 0.2)]), ...arm('R', 0, [[0, 'back']], [0, -0.26 * s, 0.05 * osc(u, 2, 0.2)]) }; },
  lunge: (u) => arm('L', u, [[0, 'open'], [0.36, 'back'], [0.62, 'back'], [1, 'guard']]),
};

const clips = {
  ...base,
  // fidget: an imperial survey: chin up, one blade raised before it, a slow look across its court
  idle_survey: {
    seconds: 3.2,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.8, 1], [0.97, 0]]); const look = K(u, [[0.18, 0], [0.34, 24], [0.5, 24], [0.66, -20], [0.78, -20], [0.94, 0]]);
      return {
        ...stance([0, 0.3 * on, -0.45 + 0.35 * on]), body: { r: [-2 * on, 0, 0] }, chest: { r: [-4 * on, 0, look * 0.2] }, head: { r: [-7 * on, 0, look] }, jaw: { r: [1, 0, 0] }, ...eyes(0.1 + 0.35 * on + blinks(u, [[0.57, 0.6]])),
        ...arm('L', on, [[0, 'guard'], [1, 'salute']]), ...arm('R', on, [[0, 'guard'], [1, 'back']], [0, 0.1 * on, 0]), ...loose(u, { cycles: 2, tail: 4.5 }),
      };
    },
  },
  // fidget: a flare: it gathers behind crossed blades, then throws them wide, chest out, mane and tail bristling
  idle_flare: {
    seconds: 2.6,
    pose: (t, u) => {
      const pre = win(u, 0.02, 0.34, 0.14); const on = K(u, [[0.28, 0], [0.42, 1], [0.74, 1], [0.94, 0]]); const sh = Math.sin(TAU * 9 * u) * win(u, 0.4, 0.74, 0.06);
      return {
        ...stance([0, 0.4 * pre - 0.3 * on, -0.45 - 1.4 * pre - 0.3 * on]), body: { r: [5 * pre - 4 * on, 0, 0.4 * sh] }, chest: { r: [6 * pre - 8 * on, 0, 0.6 * sh], s: [1 + 0.03 * on, 1 + 0.04 * on, 1] }, head: { r: [4 * pre + 1 * on, 0, 0.8 * sh] }, jaw: { r: [1 + 20 * on, 0, 0] }, ...eyes(0.1 + 0.4 * pre + 0.2 * on),
        ...arms(u, [[0, 'guard'], [0.18, 'cross'], [0.3, 'cross'], [0.44, 'wide'], [0.74, 'wide'], [0.97, 'guard']], [0, 0, 0.02 * sh]),
        ...merge(loose(u, { g: 1.5, cycles: 3, back: -8 * on, tail: 6, tailCycles: 2 }), { mane1: { r: [0, -7 * on, 0], s: 1 + 0.05 * on } }, tailUp(7 * on)),
      };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => ({ ...merge(c.pose(t, u), over[n]?.(u)), ...instead[n]?.(u) }) }])) });

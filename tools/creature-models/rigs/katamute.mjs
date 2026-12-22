// Katamute's rig: the puppy that thinks it is a prizefighter. The model is a sculpt (sculpt/katamute.mjs) with its own skin
// weights; the clips are the shared brawler's (rigs/ravatar.mjs fighter()) through its own arm poses: the rest pose holds both fists
// up beside the head, it leads with a straight right, and its fidgets pump the biceps and toss the topknot. The plume (pony1..3),
// seven tail links and the folded ears follow through.
import { EYE_AXES, J } from '../sculpt/katamute.mjs';
import { K, TAU, merge, osc, rigDef, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';
import { fighter, tailPivotJoints, tails } from './ravatar.mjs';

const SIDES = ['L', 'R'];
const ponies = ['pony1', 'pony2', 'pony3'];
const rotOf = ([x, y, z]) => euler([0, 1, 2].map((i) => [x[i], y[i], z[i]]));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: rotOf(EYE_AXES[s]) })), ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })),
  ...ponies.map((n, i) => ({ name: n, parent: i === 0 ? 'head' : ponies[i - 1], at: J.plume[i] })),
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
  ...tailPivotJoints(J.tail),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** Arm poses (left arm; the right mirrors x); the names are fighter()'s, so `rake` is its straight punch. */
const { arm, arms } = armPoser(J, {
  high: [[0.6, 0.78, -0.12], [0.02, -0.75, 0.66]], rake: [[0.04, -1, 0.08], [-0.16, -1, 0.06]], low: [[0.62, -0.25, -0.75], [0.1, -0.55, -0.8]], block: [[0.4, -0.85, 0.1], [-0.55, -0.3, 0.85]],
  wide: [[0.95, -0.1, 0.22], [-0.22, -0.1, 1]], flung: [[0.88, 0.1, 0.05], [0.7, -0.5, 0.5]], salute: [[0.5, -0.72, -0.4], [-0.8, -0.55, 0.3]], open: [[0.45, -0.85, -0.3], [0.25, -0.95, 0.2]],
  pump: [[0.92, -0.2, -0.05], [-0.35, -0.12, 1]],
});
/** Plume, ears and tail: `g` how lively, `back` how far they stream behind. */
function loose(u, { g = 1, back = 0, cycles = 2, tail = 4.5, tailCycles = 1 } = {}) {
  return {
    ...wave(ponies, u, { cycles, lag: 0.15, amp: [1.6 * g, 3.4 * g, 3 * g], grow: 0.35 }), ...(back ? merge(Object.fromEntries(ponies.map((n, i) => [n, { r: [-back * (0.55 + 0.2 * i), 0, 0] }]))) : {}),
    earL: { r: [-back * 0.5, -3 * g * osc(u, cycles, 0.3) - Math.abs(back) * 0.35, 0] }, earR: { r: [-back * 0.5, 3 * g * osc(u, cycles, 0.7) + Math.abs(back) * 0.35, 0] },
    ...wave(tails, u, { cycles: tailCycles, lag: 0.1, amp: [0.8 * g, 0, tail], grow: 0.12 }),
  };
}
const grip = () => ({});
const base = fighter({ J, stance, arm, arms, grip, loose, h: 0.82 });
delete base.idle_swish;

const clips = {
  ...base,
  // fidget: a double-biceps pump, pump, hold, chin up, a smug squint at whoever is watching
  idle_flex: {
    seconds: 2.6,
    pose: (t, u) => {
      const p = win(u, 0.1, 0.28, 0.08) + win(u, 0.32, 0.5, 0.08); const hold = K(u, [[0.54, 0], [0.63, 1], [0.86, 1], [0.97, 0]]); const all = Math.max(p, hold); const tr = Math.sin(TAU * 14 * u) * hold;
      return {
        ...stance([0, 0, -0.45 - 0.9 * p + 0.35 * hold]), body: { r: [2 * p - 4 * hold, 0, 0.4 * tr] }, chest: { r: [3 * p - 7 * hold, 0, 0], s: [1 + 0.04 * all, 1 + 0.04 * all, 1] }, head: { r: [2 * p - 9 * hold, 4 * hold, 14 * hold] }, jaw: { r: [3 * p, 0, 0] },
        ...eyes(0.08 + 0.5 * hold + 0.25 * p), ...arms(all, [[0, 'guard'], [1, 'pump']], [0, 0, 0.02 * tr]),
        handL: { s: 1 + 0.14 * all }, handR: { s: 1 + 0.14 * all }, armL: { s: 1 + 0.07 * all }, armR: { s: 1 + 0.07 * all },
        ...loose(u, { cycles: 2, tail: 5 + 4 * hold, tailCycles: 2 }),
      };
    },
  },
  // fidget: a flick of the head that tosses the topknot over and back, the ears flopping after it
  idle_toss: {
    seconds: 1.9,
    pose: (t, u) => {
      const fl = K(u, [[0, 0], [0.18, -1], [0.32, 1], [0.56, 0]]); const sw = (d) => (u > 0.3 + d ? Math.sin(TAU * 2 * (u - 0.3 - d)) * Math.max(0, 1 - (u - 0.3 - d) / 0.55) : 0);
      return {
        ...stance([0.5 * fl, 0, -0.5 - 0.3 * Math.abs(fl)]), chest: { r: [0, 0, 4 * fl] }, head: { r: [-7 * Math.abs(fl), 6 * fl, 18 * fl] }, jaw: { r: [1, 0, 0] }, ...eyes(Math.max(0.08, blinks(u, [[0.12, 0.34], [0.72, 0.77]]))),
        ...arms(0, [[0, 'guard']], [0, 0, 0.05 * fl]),
        pony1: { r: [0, 10 * fl + 7 * sw(0), -12 * fl] }, pony2: { r: [0, 8 * fl + 9 * sw(0.03), -10 * fl] }, pony3: { r: [0, 6 * fl + 12 * sw(0.06), -8 * fl] },
        earL: { r: [0, -20 * Math.max(0, fl) + 11 * sw(0), 0] }, earR: { r: [0, 20 * Math.max(0, -fl) + 11 * sw(0), 0] },
        ...wave(tails, u, { cycles: 2, lag: 0.1, amp: [0.8, 0, 5], grow: 0.12 }),
      };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });

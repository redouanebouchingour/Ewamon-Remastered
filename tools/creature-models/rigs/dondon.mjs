// Dondon's rig: a chubby blue imp with a taiko drum on its belly, antennae with gold balls, fists up in a flex.
// Biped template: a waddle with the fists bobbing in their flex, the antennae springing on every step. Its attack is
// a belly bump that thumps the drum out at the foe; it celebrates by pounding its chest drum-fashion and hopping, and
// fidgets by playing a drum roll on its belly (the drum jumps under each beat) or buzzing its antennae. Numbers are
// scad/dondon.scad's.
import { K, TAU, both, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, blob, box, ell, limb, mx, pick } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { isAny, near } from './lib/geo.mjs';

const SKIN = [0.29, 0.32, 0.64];
const GOLD = [0.98, 0.82, 0.25];
const STALK = [0.82, 0.63, 0.32];
const DRUM = [[0.99, 0.85, 0.32], [0.96, 0.91, 0.78], [0.52, 0.3, 0.21], [0.3, 0.2, 0.19]];
const ROPE = [0.82, 0.75, 0.63];
const INK = [0.1, 0.1, 0.18];

// ---- the scad's numbers
const HC = [0, -1.2, 28.2];
const HR = [10.2, 7.6, 7.7];
const S = [6.8, 0, 18.4];
const E = [12.2, -0.4, 15.2];
const F = [15, -1.4, 19.6];
const HP = [6.2, 0.4, 6.4];
const DC = [0, -7.3, 11.8];
const add = (a, b) => a.map((v, i) => v + b[i]);
const headY = (x, z, o = 0) => HC[1] - (HR[1] + o) * Math.sqrt(Math.max(0.02, 1 - (x / HR[0]) ** 2 - ((z - HC[2]) / HR[2]) ** 2));
const TAIL = [[0.6, 5.6, 7.2], [2.4, 8.8, 6.6], [4.8, 10.8, 7.8], [6.2, 11.6, 9.8], [6.8, 11.6, 11.2]];
const TAIL_R = [1.4, 1.05, 0.8, 0.5, 0.2];

// ---- the face: dEye() in the scad, at onHead(4.7, 27.4, -0.7), size 2.15, yaw 14; its pupil pokes out ~0.72 x size
const eyeL = { side: 'L', at: [4.7, headY(4.7, 27.4, -0.7), 27.4], size: 2.15, yaw: 14, flat: 0.2 };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: SKIN });

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: HP },
  { name: 'legR', parent: 'root', at: [-HP[0], HP[1], HP[2]] },
  { name: 'body', parent: 'root', at: [0, 0.4, 6.4] },
  { name: 'drum', parent: 'body', at: add(DC, [0, 2.2, 0]) },
  { name: 'head', parent: 'body', at: [0, -0.6, 21] },
  { name: 'earL', parent: 'head', at: [9, -0.6, 28.4] },
  { name: 'earR', parent: 'head', at: [-9, -0.6, 28.4] },
  { name: 'antL', parent: 'head', at: [3.8, -0.8, 34.2] },
  { name: 'antR', parent: 'head', at: [-3.8, -0.8, 34.2] },
  ...['L', 'R'].flatMap((sd) => {
    const m = (p) => (sd === 'L' ? p : [-p[0], p[1], p[2]]);
    return [
      { name: `arm${sd}`, parent: 'body', at: m(S) },
      { name: `fore${sd}`, parent: `arm${sd}`, at: m(E) },
      { name: `hand${sd}`, parent: `fore${sd}`, at: m([14.6, -1.2, 17.6]) },
    ];
  }),
  { name: 'tail1', parent: 'body', at: TAIL[0] },
  { name: 'tail2', parent: 'tail1', at: TAIL[2] },
  ...face.joints,
];

// ---- assign: colour for the drum, the rope and the antennae; the nearest scad primitive for the rest
const body = [[[8.8, 7.2, 6.6], [0, 0.6, 13.2]], [[7.4, 6.2, 4.2], [0, 0.4, 7.6]], [[6, 5.6, 3], [0, -0.4, 19.2]]];
const parts = [
  ['body', any(blob(body), ell([8.3, 7.6, 1.3], [0, 0.5, 10.8]))],
  ['head', any(ell(HR, HC), mx(ell([4.6, 4.4, 3.4], [4.4, -1.6, 23.4])), box([10, 3, 3], [0, headY(0, 23.5), 23.5]))],
  ['ear*', limb([9, -0.6, 28.4], [14.2, 0.2, 31.6], 2.6, 0.35)],
  ['arm*', any(ell([2.6, 2.6, 2.6], S), limb(S, E, 2.4, 2.1))],
  ['fore*', limb(E, add(F, [0, 0, -1.6]), 2.1, 2.3)],
  ['hand*', any(ell([3, 2.7, 3], F), ell([1.6, 1.4, 1.5], add(F, [-0.2, -2.4, 1])), ell([0.9, 1.1, 1.5], add(F, [-2.2, -1.6, 0.2])))],
  ['leg*', any(ell([3.4, 3.4, 3.4], HP), blob([[[3.1, 3.7, 1.7], [6.8, -1.2, 1.7]], [[2.7, 2.7, 2], [6.5, 0.4, 3.2]]]),
    limb([5.3, -4.5, 0.8], [8.3, -4.5, 0.8], 0.9))],
  ['tail1', any(limb(TAIL[0], TAIL[1], 1.4, 1.05), limb(TAIL[1], TAIL[2], 1.05, 0.8))],
  ['tail2', any(limb(TAIL[2], TAIL[3], 0.8, 0.5), limb(TAIL[3], TAIL[4], 0.5, 0.2))],
];

function assign(c, rgb) {
  const sd = c[0] >= 0 ? 'L' : 'R';
  if (near(rgb, GOLD, 0.05) || near(rgb, STALK, 0.05)) return `ant${sd}`;
  if (isAny(rgb, DRUM)) return 'drum';
  if (near(rgb, INK, 0.05) && c[2] < 20.5) return 'drum';         // the mitsudomoe
  if (near(rgb, ROPE, 0.05)) return 'body';                         // the belt, the bow and the drum's cords
  if (!isAny(rgb, [SKIN, [0.21, 0.22, 0.46]]) && c[2] > 20) return 'head';   // eyes, grin, fang, the crown's shine
  return pick(c, parts);
}

// ---- the clips
const Fc = (kind, blink = 0) => face.pose(kind, blink);
const ants = (rx, rz = 0, rzR = rz) => ({ antL: { r: [rx, 0, -rz] }, antR: { r: [rx, 0, rzR] } });
const thump = (k) => ({ drum: { s: [1 + 0.06 * k, 1 - 0.1 * k, 1 + 0.06 * k], p: [0, -0.5 * k, 0] } });

const base = bipedClips({
  face, tail: ['tail1', 'tail2'], hipH: 6.4, stride: 24, guard: true, hopH: 3, lift: 40,
  cheer: { arm: [0, -40, 0], fore: [0, 0, 0] },
  add: {
    idle: (t, u) => merge(ants(3 * osc(u, 2, 0.3), 4 * osc(u, 1, 0.1), 4 * osc(u, 1, 0.6)), thump(0.15 * win(u, 0.62, 0.7, 0.03))),
    // a waddle: it rocks over each foot, the antennae lag and spring
    walk: (t, u) => merge(ants(6 * osc(u, 2, 0.2), 8 * osc(u, 1, 0.25), -8 * osc(u, 1, 0.25)), { root: { r: [0, 6 * osc(u, 1), 0] } }),
    hurt: (t, u) => ants(-20 * K(u, [[0, 0], [0.2, 1], [1, 0.4]]), 14 * K(u, [[0, 0], [0.2, 1], [1, 0.4]])),
    faint: (t, u) => ants(30 * smooth((u - 0.2) / 0.6), 20 * smooth((u - 0.2) / 0.6)),
    enter: (t, u) => ants(-14 * win(u, 0.45, 0.9, 0.1), 12 * win(u, 0.45, 0.9, 0.1)),
  },
});

const clips = {
  ...base,

  // battle: it leans back and puffs the drum out, fists pulled back, eyes narrowed
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.8);
      return {
        root: { r: [-4 * w, 0, 0] },
        body: { r: [-12 * w, 0, 0], s: [1 + 0.04 * w, 1, 1] },
        head: { r: [8 * w, 0, 0] },
        ...Fc('open', 0.4 * w),
        ...both('arm', { r: [-30 * w, 10 * w, 0] }),
        ...both('fore', { r: [-20 * w, 0, 0] }),
        ...ants(-12 * w, 6 * w),
        ...thump(-0.4 * w),
        ...both('ear', { r: [-12 * w, 0, 0] }),
      };
    },
  },

  // battle: the belly bump, the drum slammed forward at u = 0.4, the fists flung back
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const back = K(u, [[0, 1], [0.15, 1], [0.32, 0]]);
      const hit = K(u, [[0.12, 0], [0.4, 1], [0.62, 1], [1, 0]]);
      const jolt = win(u, 0.38, 0.52, 0.03);
      return {
        root: { r: [-4 * back + 8 * hit, 0, 0] },
        body: { r: [-12 * back + 18 * hit, 0, 0], s: [1 + 0.04 * back, 1, 1] },
        head: { r: [8 * back - 14 * hit, 0, 0] },
        ...Fc('open', 0.45),
        ...both('arm', { r: [-30 * back - 25 * hit, 10 * back + 15 * hit, 0] }),
        ...both('fore', { r: [-20 * back, 0, 0] }),
        ...ants(-12 * back + 24 * hit, 6 * back + 10 * jolt),
        ...thump(-0.4 * back + 1.4 * jolt),
        ...both('ear', { r: [-12, 0, 0] }),
        tail1: { r: [12 * hit, 0, 0] },
      };
    },
  },

  // battle: victory, it pounds its fists on its chest by turns and hops, the drum booming
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const up = win(u, 0, 1, 0.15);
      const hp = Math.abs(Math.sin(TAU * u));
      const bl = Math.max(0, Math.sin(TAU * 2 * u));
      const br = Math.max(0, -Math.sin(TAU * 2 * u));
      return {
        root: { p: [0, 0, 1.6 * hp] },
        body: { r: [-4 * hp, 0, 0] },
        head: { r: [-10 * up, 0, 6 * osc(u, 2) * up] },
        armL: { r: [40 * bl * up, -10 * up, -50 * bl * up] },
        armR: { r: [40 * br * up, 10 * up, 50 * br * up] },
        ...both('leg', { r: [-8 * hp, -4 * hp, 0] }),
        ...both('ear', { r: [-12 * hp, -8 * hp, 0] }),
        ...Fc('happy'),
        ...thump(Math.max(bl, br) * up),
        ...ants(-10 * Math.abs(Math.sin(TAU * 2 * u)), 10 * osc(u, 2)),
        tail1: { r: [0, 0, 16 * osc(u, 2)] },
      };
    },
  },

  // fidget: a drum roll on its belly, both fists hammering by turns, the drum jumping under each beat, eyes squeezed
  idle_drumroll: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.12, 1], [0.82, 1], [0.95, 0]]);
      const beat = Math.sin(TAU * 12 * u);
      const l = Math.max(0, beat) * on;
      const r = Math.max(0, -beat) * on;
      const tilt = Math.sin(TAU * 2 * u) * on;
      return {
        body: { r: [6 * on, 0, 3 * tilt] },
        head: { r: [-6 * on, 4 * tilt, 6 * tilt] },
        ...Fc(on > 0.5 ? 'squeeze' : 'open', blinks(u, [[0.96, 0.99]])),
        armL: { r: [30 * on + 25 * l, 0, -40 * on - 15 * l] },
        armR: { r: [30 * on + 25 * r, 0, 40 * on + 15 * r] },
        ...both('fore', { r: [40 * on, 0, 0] }),
        ...thump(0.8 * Math.max(l, r)),
        ...ants(4 * beat * on, 6 * tilt),
        ...both('ear', { r: [-6 * on, 0, 0] }),
      };
    },
  },

  // fidget: static in its antennae: they buzz and wobble, it shivers and blinks hard, then shakes it off
  idle_buzz: {
    seconds: 2,
    pose: (t, u) => {
      const on = win(u, 0.1, 0.6, 0.05);
      const bz = Math.sin(TAU * 24 * u) * on;
      const shk = win(u, 0.62, 0.9, 0.04) * Math.sin(TAU * 10 * u);
      return {
        body: { r: [0, 0, 1.2 * bz + 6 * shk] },
        head: { r: [-6 * on, 0, 10 * shk] },
        ...Fc(on > 0.3 ? 'squeeze' : 'open', blinks(u, [[0.92, 0.96]])),
        ...ants(-10 * on + 6 * bz, 8 * bz + 10 * on, -8 * bz + 10 * on),
        ...both('ear', { r: [-14 * on + 10 * shk, 0, 0] }),
        ...both('arm', { r: [0, 4 * bz, 0] }),
        tail1: { r: [0, 0, 20 * shk] },
      };
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

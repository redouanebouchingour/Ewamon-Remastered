// Tsunamite's rig: Tidespine grown into a crocodile-dragon, in the game stance (2026-12-09). Built like Tidespine's:
// it stands along Y facing -Y, a thick neck into a head looking straight ahead (the scad's headFrame, authored with
// S()) whose cream lower jaw opens, a mirrored pair of arms in purple gauntlets with a crystal on each shoulder, the
// legs under the hips, a tail trailing behind and curling up into the broadside paddle, and the great purple sail (a
// mirrored pair in a shallow V along the spine since 2026-12-10) on its own joint (it flares). Numbers are scad/tsunamite.scad's.
import { K, TAU, both, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, blob, chain, ell, inFrame, limb, pick, slab, spike } from './lib/biped.mjs';
import { blinks, eyeKit } from './lib/face.mjs';
import { fold, isAny, near, plateD, subFrame } from './lib/geo.mjs';

const TEAL = [0.27, 0.55, 0.64];
const CREAM = [0.94, 0.89, 0.64];
const TOOTH = [0.98, 0.97, 0.9];
const BUBBLE = [0.75, 0.93, 0.97];
const GEM = [0.35, 0.8, 1];
const PURPLES = [[0.55, 0.45, 0.7], [0.56, 0.45, 0.72], [0.25, 0.21, 0.36], [0.3, 0.55, 0.56]];
const PADDLE = [[0.56, 0.67, 0.67], [0.4, 0.5, 0.56]];

// ---- the head frame (scad headFrame(): translate([0, HY, 0]), no turn)
const HY = -11;
const HS = -11.38;
const EYAW = 52;
const HF = subFrame([0, HY, 0], [0, 0, 0], 1);
const S = (sx, z, x = 0) => [x, (sx - HS) / 0.985, z];
const H = (sx, z, x = 0) => HF.world(S(sx, z, x));

const eyes = [1, -1].map((k) => ({ side: k > 0 ? 'L' : 'R', at: S(-11.5, 31.3, 2.85 * k), size: 1.1, yaw: EYAW * k, flat: 0.55, frame: HF }));
const face = eyeKit({ eyes, skin: TEAL });

const NECK = [[0, -5, 22], [0, -7, 26.5], [0, -8.2, 29.6], [0, -9.2, 31.2]];
const NECK_R = [6, 5.2, 4.2, 3.4];
const TAIL = [[0, 5.5, 11], [0, 9.6, 9.6], [0, 14.3, 9], [0, 18.4, 10.4], [0, 20.3, 13.6], [0, 21, 17.8], [0, 21.6, 21.6], [0, 22.1, 25.4]];
const TAIL_R = [5, 4.2, 3.6, 3, 2.4, 1.9, 1.5, 1.1];
const mx = (p, k) => [p[0] * k, p[1], p[2]];
const LEG = { thigh: [5.2, 2.4, 12], tr: [4.2, 5.2, 6.4], knee: [5.8, 4.4, 6.4], ankle: [6, 4.8, 2.4], foot: [6, 2.4, 1.3] };
const legOf = (k) => Object.fromEntries(Object.entries(LEG).map(([n, p]) => [n, n === 'tr' ? p : mx(p, k)]));
const LEGS = { L: legOf(1), R: legOf(-1) };
const ARM = [[3.4, -6.2, 21], [5.4, -9.8, 17.6], [6.2, -13.4, 14.6]];
const ARMS = { L: ARM.map((p) => mx(p, 1)), R: ARM.map((p) => mx(p, -1)) };
const ARM_R = [2.6, 2.3, 2];
const PADDLE_PTS = Array.from({ length: 18 }, (_, i) => [4.5 * Math.cos((i * 20 * Math.PI) / 180), 24.5 + 7 * Math.sin((i * 20 * Math.PI) / 180)]);
const SAIL_PTS = [[-1.2, 21.6], [-3.2, 25], [-3.6, 30], [-2.6, 34.4], [-1.4, 37.8], [0, 40], [2.2, 40], [3.4, 38.8], [4.6, 38.2],
  [5.4, 36.8], [6.4, 35.2], [7, 33.8], [7.8, 32.8], [8.4, 31], [9.2, 29.4], [9.6, 27.4], [9.8, 24], [10, 19.6],
  [9.6, 15], [9.2, 12.4], [8, 10.6], [5.6, 12.4], [2.6, 16.6]];
// the sail is a mirrored pair in a shallow V: scad mirror_x() translate([SAIL_X, SAIL_PY, 0]) rotate([0, 0, 90 - SAIL_YAW])
// scale([SAIL_K, 1, 1]) translate([3.6, 0, 0]); the paddle faces +-Y: translate([0, PADDLE_Y, 0])
const SAILF = subFrame([0.6, -5, 0], [0, 0, 90 - 24], [0.97, 1, 1]);
const SAIL = (c) => { const q = SAILF.local(fold(c)); return plateD([q[0] - 3.6, q[1], q[2]], SAIL_PTS, 2); };
const PADF = subFrame([0, 22.6, 0], [0, 0, 0], 1);
const add = (a, b) => a.map((v, i) => v + b[i]);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: LEGS.L.thigh },
  { name: 'legR', parent: 'root', at: LEGS.R.thigh },
  { name: 'body', parent: 'root', at: [0, 1.5, 11] },
  { name: 'sail', parent: 'body', at: [0, 1, 20] },
  { name: 'head', parent: 'body', at: NECK[1] },
  { name: 'jaw', parent: 'head', at: H(-8.6, 27.6) },
  { name: 'armL', parent: 'body', at: ARMS.L[0] },
  { name: 'foreL', parent: 'armL', at: ARMS.L[1] },
  { name: 'armR', parent: 'body', at: ARMS.R[0] },
  { name: 'foreR', parent: 'armR', at: ARMS.R[1] },
  { name: 'tail1', parent: 'body', at: TAIL[1] },
  { name: 'tail2', parent: 'tail1', at: TAIL[3] },
  { name: 'tail3', parent: 'tail2', at: TAIL[5] },
  ...face.joints,
];

const legTest = ({ thigh, tr, knee, ankle, foot }) => any(
  ell(tr, thigh), limb(add(thigh, [0.2, 0.6, -3]), knee, 3.4, 2.6), limb(knee, ankle, 2.6, 2.2), limb(ankle, foot, 2.2, 1.8),
  ell([2.6, 2.8, 1.3], foot), limb(add(foot, [-2, -2.1, -0.2]), add(foot, [2, -2.1, -0.2]), 1.3),
  ...[-1, 0, 1].map((k) => spike(add(foot, [k * 2, -2.6 - Math.abs(k) * 0.3, -0.1]), [k * 0.4, -1.5, -0.8], 0.9)));
const handOf = (k) => any(ell([2.3, 2.1, 1.9], mx([6.4, -14.8, 13.4], k)), limb(mx([5.2, -16, 13], k), mx([7.8, -16.8, 9.6], k), 1),
  ell([3.6, 3.8, 3.6], mx([5.8, -11.6, 16], k)), limb(mx([6.6, -10.8, 17.4], k), mx([8.8, -11, 21.4], k), 1.5),
  limb(mx([7.2, -12.4, 15.6], k), mx([10, -13.8, 17.4], k), 1.3), limb(mx([5, -10.4, 18.2], k), mx([5.2, -11.4, 21.4], k), 1.1));
const HAND = { L: handOf(1), R: handOf(-1) };
// the shoulder crystal rides the upper arm
const shoulderOf = (k) => any(ell([3.4, 2.8, 3.4], mx([6, -5.6, 22.6], k)), limb(mx([6.2, -6.2, 24], k), mx([7.2, -7.6, 27.4], k), 1.2));

const parts = [
  ['body', any(ell([5.6, 5.6, 6.8], [0, -4, 19]), ell([7, 7, 7.4], [0, 2.6, 13.5]), limb(NECK[0], NECK[1], NECK_R[0], NECK_R[1]))],
  ['sail', SAIL],
  ['head', any(limb(NECK[1], NECK[2], NECK_R[1], NECK_R[2]), limb(NECK[2], NECK[3], NECK_R[2], NECK_R[3]),
    inFrame(HF, any(blob([[[3.3, 3.6, 2.9], S(-11.2, 31.4)], [[3.3, 2.6, 3.2], S(-7.8, 30.8)], [[2.4, 2.6, 1.7], S(-15.4, 28.6)], [[1.8, 1.6, 1.1], S(-19.6, 27.4)]]),
      limb(S(-13.4, 33.2, 1.4), S(-12.2, 36.8, 1.8), 1.1), limb(S(-13.4, 33.2, -1.4), S(-12.2, 36.8, -1.8), 1.1),
      limb(S(-9.8, 33.6, 1.5), S(-7.6, 36.8, 1.9), 1.2), limb(S(-9.8, 33.6, -1.5), S(-7.6, 36.8, -1.9), 1.2))))],
  ['jaw', inFrame(HF, blob([[[1.6, 1.6, 0.75], S(-19.4, 25.2)], [[2.9, 3.2, 1.6], S(-10.6, 26.4)]]))],
  ...['L', 'R'].flatMap((s) => [
    [`arm${s}`, any(limb(ARMS[s][0], ARMS[s][1], ARM_R[0], ARM_R[1]), shoulderOf(s === 'L' ? 1 : -1))],
    [`fore${s}`, any(limb(ARMS[s][1], ARMS[s][2], ARM_R[1], ARM_R[2]), HAND[s])],
    [`leg${s}`, legTest(LEGS[s])],
  ]),
  ...chain(['body', 'tail1', 'tail1', 'tail2', 'tail2', 'tail3', 'tail3'], TAIL, TAIL_R.map((r) => r * 1.15)),
  ['tail3', slab(PADDLE_PTS, 2.4, 1.4, PADF)],
];
const only = (...names) => parts.filter(([n]) => names.includes(n));

function assign(c, rgb) {
  if (near(rgb, BUBBLE) || near(rgb, GEM)) return 'body';
  if (isAny(rgb, PADDLE) && c[1] > 13 && c[2] > 16) return 'tail3';
  if (isAny(rgb, PURPLES)) return pick(c, only('sail', 'armL', 'armR', 'foreL', 'foreR', 'tail3'));
  if (near(rgb, TOOTH)) return HF.local(c)[2] < 26.2 ? 'jaw' : 'head';
  if (near(rgb, CREAM)) {
    if (pick(c, only('head', 'jaw')) === 'jaw' && HF.local(c)[2] < 27.4) return 'jaw';
    return pick(c, only('body', 'head', 'tail1', 'tail2'));
  }
  return pick(c, parts.filter(([n]) => n !== 'sail'));
}

const jawK = (k) => ({ jaw: { r: [k, 0, 0] } });

const base = bipedClips({
  face, tail: ['tail1', 'tail2', 'tail3'], hipH: 12, stride: 13, armSwing: 10, hopScale: 0.3, droop: 0.6,
  // a crystal-gauntlet hammer blow, jaws wide
  punch: { arm: [-75, 10, 0], fore: [-25, 0, 0] },
  cheer: { arm: [-20, -95, 0], fore: [-30, 0, 0] },
  add: {
    idle: (t, u) => ({ sail: { r: [1.5 * osc(u, 2, 0.4), 0, 0] } }),
    walk: (t, u) => ({ sail: { r: [2 * osc(u, 2, 0.2), 0, 1.5 * osc(u, 1)] } }),
    windup: (t, u) => merge(jawK(14 * Math.min(1, u / 0.8)), { sail: { s: 1 + 0.05 * Math.min(1, u / 0.8) } }),
    lunge: (t, u) => merge(jawK(22 * K(u, [[0, 0.6], [0.3, 1], [0.45, 0], [1, 0]])), { sail: { s: 1.05 - 0.05 * u } }),
    hurt: (t, u) => jawK(10 * K(u, [[0, 0], [0.2, 1], [1, 0.3]])),
    celebrate: (t, u) => merge(jawK(18 * win(u, 0, 1, 0.15)), { sail: { s: 1 + 0.06 * Math.abs(Math.sin(TAU * u)) } }),
  },
});

const clips = {
  ...base,

  // fidget: the croc snap. It eyes something, then the jaws clap shut twice, hard
  idle_snap: {
    seconds: 2.2,
    pose: (t, u) => {
      const eye = K(u, [[0, 0], [0.15, 1], [0.8, 1], [0.95, 0]]);
      const snap = (u0) => K(u, [[u0, 0], [u0 + 0.08, 1], [u0 + 0.12, 0]]);
      const s = snap(0.35) + snap(0.55);
      return {
        body: { r: [4 * eye, 0, 0] },
        head: { r: [6 * eye - 4 * s, 0, 8 * eye] },
        ...jawK(26 * s),
        ...face.pose('open', 0.35 * eye),
        ...both('arm', { r: [-8 * eye, 0, 0] }),
      };
    },
  },

  // fidget: it rears up and flares its great sail, then shakes it down with a rattle
  idle_flare: {
    seconds: 2.8,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.25, 1], [0.55, 1], [0.7, 0]]);
      const rat = Math.sin(TAU * 9 * u) * win(u, 0.65, 0.95, 0.04);
      return {
        root: { r: [-2 * up, 0, 0] },
        body: { r: [-7 * up, 0, 2 * rat] },
        head: { r: [-10 * up, 0, 0] },
        sail: { s: 1 + 0.08 * up, r: [3 * rat, 0, 2 * rat] },
        ...jawK(14 * up),
        ...face.pose(up > 0.6 ? 'squeeze' : 'open', blinks(u, [[0.88, 0.93]])),
        ...both('arm', { r: [-20 * up, -25 * up, 0] }),
        ...both('fore', { r: [-30 * up, 0, 0] }),
      };
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

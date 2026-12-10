// Tidespine's rig: a small blue dinosaur in the game stance (2026-12-09): it stands along Y facing -Y, an ice-crystal
// sail along its spine (two fans in a shallow V, 2026-12-10), a long thick neck into a head looking straight ahead (the scad's headFrame, authored with S())
// whose cream lower jaw opens, a mirrored pair of short arms with stone-and-crystal hands held forward, the legs under
// the hips and a thick tail trailing behind, curling up into a grey fan fin turned broadside (it faces +-Y). Numbers are
// scad/tidespine.scad's.
import { K, TAU, both, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, blob, chain, ell, inFrame, limb, pick, slab, spike } from './lib/biped.mjs';
import { blinks, eyeKit } from './lib/face.mjs';
import { isAny, near, subFrame } from './lib/geo.mjs';

const BLUE = [0.24, 0.49, 0.62];
const CREAM = [0.89, 0.85, 0.63];
const CREAM_DK = [0.74, 0.69, 0.5];
const STONES = [[0.34, 0.37, 0.37], [0.46, 0.5, 0.48], [0.2, 0.25, 0.27]];
const CRYSTALS = [[0.73, 0.85, 0.86], [0.87, 0.97, 0.97], [0.57, 0.68, 0.7]];
const FAN = [0.5, 0.54, 0.53];
const EYES = [[0.07, 0.13, 0.19], [0.45, 0.78, 0.95], [0.03, 0.07, 0.1], [1, 1, 1]];

// ---- the head frame (scad headFrame(): translate([0, HY, 0]), no turn)
const HY = -10.6;
const HS = -11.38;
const EYAW = 42;
const HF = subFrame([0, HY, 0], [0, 0, 0], 1);
const S = (sx, z, x = 0) => [x, (sx - HS) / 0.985, z];
const H = (sx, z, x = 0) => HF.world(S(sx, z, x));

const eyes = [1, -1].map((k) => ({ side: k > 0 ? 'L' : 'R', at: S(-14, 33.7, 2.65 * k), size: 1.9, yaw: EYAW * k, flat: 0.55, frame: HF }));
const face = eyeKit({ eyes, skin: BLUE });

const NECK = [[0, -4, 23], [0, -6, 27.5], [0, -7.4, 31], [0, -8.4, 33.4]];
const NECK_R = [5.6, 5, 4.2, 3.4];
const TAIL = [[0, 5, 12], [0, 8.6, 10.4], [0, 13.2, 9.8], [0, 17, 11.2], [0, 19.1, 14.4], [0, 20.2, 18.6], [0, 20.8, 22.6], [0, 21.3, 26.6]];
const TAIL_R = [4.4, 3.7, 3.2, 2.7, 2.2, 1.8, 1.4, 1];
const mx = (p, k) => [p[0] * k, p[1], p[2]];
const LEG = { thigh: [4.8, 2.4, 12.8], tr: [3.8, 4.8, 6.2], knee: [5.3, 4.4, 6.8], ankle: [5.5, 4.8, 2.4], foot: [5.6, 2.4, 1.1] };
const legOf = (k) => Object.fromEntries(Object.entries(LEG).map(([n, p]) => [n, n === 'tr' ? p : mx(p, k)]));
const LEGS = { L: legOf(1), R: legOf(-1) };
const ARM = [[3.4, -5.8, 21.2], [5, -8.8, 18.8], [5.6, -11.8, 17.2]];
const ARMS = { L: ARM.map((p) => mx(p, 1)), R: ARM.map((p) => mx(p, -1)) };
const ARM_R = [2.3, 2, 1.8];
// the fan fin faces +-Y, centred on the tail tip (scad translate([0, FAN_Y, 0]) slab(fanPts, 1.9))
const FAN_PTS = [[14.6, 19.4], [13.4, 22.6], [13.3, 26.6], [14.4, 29.4], [16.4, 31], [18.6, 31.2], [20.5, 29.6], [21.4, 26.6], [21.2, 22.6], [20, 19.6], [18.2, 17.8], [16.2, 18]]
  .map(([x, z]) => [(x - 17.4) * 1.3, 17.6 + (z - 17.8) * 1.12]);
const FANF = subFrame([0, 21.7, 0], [0, 0, 0], 1);
const add = (a, b) => a.map((v, i) => v + b[i]);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: LEGS.L.thigh },
  { name: 'legR', parent: 'root', at: LEGS.R.thigh },
  { name: 'body', parent: 'root', at: [0, 1.5, 12] },
  { name: 'head', parent: 'body', at: NECK[1] },
  { name: 'jaw', parent: 'head', at: H(-10.4, 30.8) },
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
  ell(tr, thigh), limb(add(thigh, [0, 0.6, -2.6]), knee, 3, 2.3), limb(knee, ankle, 2.3, 1.9), limb(ankle, foot, 1.9, 1.6),
  ell([2.3, 2.5, 1.2], foot), limb(add(foot, [-1.7, -1.9, -0.2]), add(foot, [1.7, -1.9, -0.2]), 1.2), ell([1.3, 1.1, 0.7], add(ankle, [0, 0.9, -1.1])),
  ...[-1, 0, 1].map((k) => spike(add(foot, [k * 1.7, -2.3 - Math.abs(k) * 0.3, -0.1]), [k * 0.4, -1.3, -0.7], 0.7)));
const handOf = (k) => any(ell([2, 2, 2], mx([5.8, -12.8, 17], k)), ell([1.7, 1.5, 1.5], mx([5.8, -14.4, 15.6], k)), ell([1.3, 1.3, 1.3], mx([6.8, -13, 18.6], k)),
  ell([1.2, 0.8, 1.2], mx([4.6, -14, 16.6], k)), limb(mx([6.6, -14, 17.8], k), mx([7.6, -16.4, 20], k), 0.9),
  limb(mx([4.9, -14.9, 15], k), mx([6.7, -14.9, 15], k), 0.6), limb(mx([5.8, -14.8, 15], k), mx([5.8, -15.4, 13.2], k), 0.6));
const HAND = { L: handOf(1), R: handOf(-1) };

const parts = [
  ['body', any(ell([5, 5.2, 6.2], [0, -3, 20]), ell([6.2, 6.4, 7.4], [0, 2.5, 15]), limb(NECK[0], NECK[1], NECK_R[0], NECK_R[1]),
    ell([3.6, 2.2, 3.6], [0, -9.4, 21.6]), ell([2.6, 2, 2.6], [0, 8.6, 15.8]),
    spike([0, 5.8, 21.4], [0, 1.6, 2], 1), spike([0, 7.4, 19.2], [0, 1.6, 2], 1))],
  ['head', any(limb(NECK[1], NECK[2], NECK_R[1], NECK_R[2]), limb(NECK[2], NECK[3], NECK_R[2], NECK_R[3]),
    inFrame(HF, blob([[[3.6, 4.6, 4], S(-12, 34.8)], [[3.2, 2.8, 3.6], S(-8.4, 34)], [[2.3, 2.4, 2.1], S(-19.4, 31.3)]])))],
  ['jaw', inFrame(HF, blob([[[1.85, 1.9, 0.9], S(-19.2, 29.6)], [[2.7, 3.2, 1.5], S(-12, 30)]]))],
  ...['L', 'R'].flatMap((s) => [
    [`arm${s}`, limb(ARMS[s][0], ARMS[s][1], ARM_R[0], ARM_R[1])],
    [`fore${s}`, any(limb(ARMS[s][1], ARMS[s][2], ARM_R[1], ARM_R[2]), HAND[s])],
    [`leg${s}`, legTest(LEGS[s])],
  ]),
  ...chain(['body', 'tail1', 'tail1', 'tail2', 'tail2', 'tail3', 'tail3'], TAIL, TAIL_R.map((r) => r * 1.15)),
  ['tail1', spike([0, 11, 13.6], [0, 1.6, 2], 1)],
  ['tail1', spike([0, 15.4, 12.8], [0, 1.6, 2], 1)],
  ['tail3', slab(FAN_PTS, 1.9, 1.2, FANF)],
];
const only = (...names) => parts.filter(([n]) => names.includes(n));

function assign(c, rgb) {
  const crystalOrStone = isAny(rgb, CRYSTALS) || isAny(rgb, STONES);
  // the fan fin's veins and crystal cluster
  if (crystalOrStone && c[1] > 18 && c[2] > 16.5) return 'tail3';
  // the sail: the V of crystal fans and its stones standing on the back
  if (crystalOrStone && c[2] > 20.5 && c[1] > -4.5 && c[1] < 12 && Math.abs(c[0]) < 10) return 'body';
  if (near(rgb, FAN)) return 'tail3';
  if (isAny(rgb, EYES, 0.03) && c[2] > 29) return 'head';
  if (near(rgb, CREAM)) {
    const h = pick(c, only('head', 'jaw'));
    if (h === 'jaw' && HF.local(c)[2] < 31) return 'jaw';
    return pick(c, only('body', 'head', 'tail1', 'tail2'));
  }
  if (near(rgb, CREAM_DK)) return pick(c, only('body', 'head'));
  return pick(c, parts);
}

const base = bipedClips({
  face, tail: ['tail1', 'tail2', 'tail3'], hipH: 12, stride: 14, armSwing: 10, hopScale: 0.7, droop: 0.7,
  // a little claw swipe with the jaw snapping
  punch: { arm: [-60, 10, 0], fore: [-30, 0, 0] },
  cheer: { arm: [-20, -90, 0], fore: [-30, 0, 0] },
  add: {
    lunge: (t, u) => ({ jaw: { r: [22 * K(u, [[0.1, 0], [0.3, 1], [0.45, 0], [1, 0]]), 0, 0] } }),
    celebrate: (t, u) => ({ jaw: { r: [14 * win(u, 0, 1, 0.15), 0, 0] } }),
  },
});

const clips = {
  ...base,

  // fidget: snout up, three quick sniffs, a sneeze that jolts the whole body
  idle_sniff: {
    seconds: 2.4,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.12, 1], [0.6, 1], [0.7, 0]]);
      const sn = 2 * Math.max(0, Math.sin(TAU * 6 * u)) * win(u, 0.15, 0.5, 0.03);
      const ah = K(u, [[0.5, 0], [0.62, 1], [0.66, -1], [0.78, 0]]);
      return {
        body: { r: [-3 * up + 6 * Math.max(0, -ah), 0, 0] },
        head: { r: [-16 * up + sn - 6 * Math.max(0, ah) + 18 * Math.max(0, -ah), 0, 0] },
        jaw: { r: [6 * Math.max(0, ah), 0, 0] },
        ...face.pose(Math.max(0, ah) > 0.5 || -ah > 0.3 ? 'squeeze' : 'open', blinks(u, [[0.85, 0.9]])),
        ...both('arm', { r: [-10 * up, 0, 0] }),
      };
    },
  },

  // fidget: a happy tail swish from side to side, the head bobbing along
  idle_swish: {
    seconds: 2,
    pose: (t, u) => {
      const on = win(u, 0.05, 0.95, 0.15);
      const sw = Math.sin(TAU * 2 * u) * on;
      return merge({
        body: { r: [0, 0, 3 * sw] },
        head: { r: [3 * Math.abs(sw), 0, -5 * sw] },
        tail1: { r: [0, 0, 12 * sw] }, tail2: { r: [0, 0, 9 * sw] }, tail3: { r: [0, 0, 7 * sw] },
        ...face.pose('happy'),
      }, both('arm', { r: [4 * osc(u, 4), 0, 0] }));
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

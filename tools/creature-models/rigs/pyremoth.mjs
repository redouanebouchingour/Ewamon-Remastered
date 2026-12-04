// Pyremoth's rig: a fluffy moth hovering on one pair of short legs, two little clawed arms held at the chest (the
// claws), four layered flame wings spread sideways from the flanks (wing = the upper pair, wing2 = the lower pair),
// feathered antennae, the dark V mask and glowing eyes on the head (eyeKit lids in the mask's colour). The falling
// embers stay on the root. Numbers are scad/pyremoth.scad's (the sprite-match model, 2026-12).
import { K, TAU, merge, rigDef, win } from './lib/anim.mjs';
import { pick } from './lib/biped.mjs';
import { eyeKit, mirrorEye } from './lib/face.mjs';
import { capD, ellD, fold, isAny, near, side, subFrame, unrot } from './lib/geo.mjs';
import { insectClips } from './lib/insect.mjs';

const OFF = 2.7;
const BODY = [0.4, 0, 15];
const HEAD = [0, -0.6, 26.3];
const HF = subFrame(HEAD, [0, 0, 6]);
const EYE = [3.25, -5.05, -0.3];
const ANT = [2.0, -1.2, 31.0];
const WING_ROOT = [5.2, 2.0];
const WING_SWEEP = 10.4;
const SHOULDER = [6.4, -2.4, 20.6]; const HAND = [6.2, -4.6, 17.0];
const HIP = [2.3, -3.2, 11.0]; const FOOT = [2.5, -4.0, 7.2];
// the falling flakes: flake(sx, z, y) at fromSheet(sx + OFF, z, y)
const FLAKES = [[-9.5, 7.0, -1], [-6.9, 3.3, -3], [-3.3, 1.6, -4], [-0.2, 4.1, -3], [6.9, 6.7, 0], [10.5, 4.0, 1]]
  .map(([sx, z, y]) => [(sx + OFF - 0.5 * y) / 0.866, y, z]);

const WING = [[0.86, 0.32, 0.20], [0.91, 0.41, 0.18], [0.98, 0.60, 0.17], [0.46, 0.23, 0.18], [0.99, 0.76, 0.21]];
const GREY = [0.36, 0.35, 0.36];
const DARK = [0.26, 0.23, 0.27];
const ORANGE = [[0.97, 0.50, 0.15], [0.99, 0.80, 0.25]];
const PLUM = [0.55, 0.28, 0.38];

const face = eyeKit({
  eyes: [{ side: 'L', at: EYE, size: 1.9, yaw: 29, flat: 0.45, squash: 0.5, frame: HF }].flatMap((e) => [e, mirrorEye(e)]),
  parent: 'head', skin: DARK, lid: [0.9, 1, 1.05],
});

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'leg1L', parent: 'root', at: HIP },
  { name: 'leg1R', parent: 'root', at: [-HIP[0], HIP[1], HIP[2]] },
  { name: 'body', parent: 'root', at: [0, 0, 9] },
  { name: 'head', parent: 'body', at: [0, -0.4, 21.5] },
  { name: 'antL1', parent: 'head', at: ANT },
  { name: 'antR1', parent: 'head', at: [-ANT[0], ANT[1], ANT[2]] },
  { name: 'wingL', parent: 'body', at: [WING_ROOT[0], WING_ROOT[1], 22] },
  { name: 'wingR', parent: 'body', at: [-WING_ROOT[0], WING_ROOT[1], 22] },
  { name: 'wing2L', parent: 'body', at: [WING_ROOT[0], WING_ROOT[1], 18.5] },
  { name: 'wing2R', parent: 'body', at: [-WING_ROOT[0], WING_ROOT[1], 18.5] },
  { name: 'clawL', parent: 'body', at: SHOULDER },
  { name: 'clawR', parent: 'body', at: [-SHOULDER[0], SHOULDER[1], SHOULDER[2]] },
  ...face.joints,
];

// a point in the near wing's span frame (u along the span, y through the wing, z up)
const wingLocal = (f) => {
  const q = unrot([0, 0, WING_SWEEP], [f[0] - WING_ROOT[0], f[1] - WING_ROOT[1], f[2]]);
  return [q[0] / 0.919, q[1], q[2]];
};

function assign(c, rgb) {
  const f = fold(c);
  const S = side(c);
  if (FLAKES.some((p) => Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) < 1.8)) return 'root';
  const w = wingLocal(f);
  if (isAny(rgb, WING, 0.025) && w[0] > -1.6 && Math.abs(w[1]) < 1.6) return w[2] > 20.2 ? `wing${S}` : `wing2${S}`;
  if (near(rgb, PLUM, 0.03)) return 'body';
  if (isAny(rgb, ORANGE, 0.03) || near(rgb, DARK, 0.03)) {
    // eyes and the mask on the head; arms, legs and their claws; the chest stripe and the antenna ribs
    if (c[2] > 30.5) return `ant${S}1`;
    const arm = capD(f, SHOULDER, [HAND[0], HAND[1] - 0.6, HAND[2] - 1.4], 1.6, 1.0);
    const leg = capD(f, HIP, [FOOT[0], FOOT[1] - 0.5, FOOT[2] - 1.4], 1.4, 0.9);
    if (arm < 1.25) return `claw${S}`;
    if (leg < 1.3 && c[2] < 10) return `leg1${S}`;
    return c[2] > 22.3 ? 'head' : 'body';
  }
  if (near(rgb, GREY, 0.03)) return `ant${S}1`;
  return pick(c, [
    ['head', () => ellD(HF.local(c), [6.7, 5.8, 6.4]) * (c[2] > 22 ? 0.9 : 1.2)],
    ['body', () => Math.min(ellD(c, [7.6, 6.4, 7.0], BODY), ellD(c, [6.2, 5.6, 5.4], [BODY[0], 0.6, BODY[2] - 1.4]))],
  ]);
}

const base = insectClips({ face, ant: 1, legs: 1, stride: 10, lift: 10, buzz: 24 });

const clips = {
  ...base,
  // fidget: fans its big wings slowly open and shut, basking, then blinks
  idle_bask: {
    seconds: 3,
    pose: (t, u) => {
      const open = K(u, [[0, 0], [0.25, 1], [0.45, 0.6], [0.65, 1], [0.9, 0]]);
      return merge(base.idle.pose(t, u), {
        body: { r: [-4 * open, 0, 0] },
        head: { r: [-6 * open, 0, 0] },
        wingL: { r: [0, 0, 18 * open] }, wingR: { r: [0, 0, -18 * open] },
        wing2L: { r: [0, 0, 12 * open] }, wing2R: { r: [0, 0, -12 * open] },
        ...face.pose(open > 0.95 ? 'happy' : 'open'),
      });
    },
  },
  // fidget: a sneeze of sparks: the antennae flick back, the body jolts, eyes squeezed, wings flutter
  idle_sneeze: {
    seconds: 1.6,
    pose: (t, u) => {
      const in_ = K(u, [[0, 0], [0.4, 1], [0.48, 0]]);
      const jolt = win(u, 0.46, 0.6, 0.03);
      const fl = Math.sin(TAU * 10 * u) * win(u, 0.5, 0.85, 0.04);
      return merge(base.idle.pose(t, u), {
        head: { r: [-12 * in_ + 18 * jolt, 0, 0] },
        body: { r: [-4 * in_ + 6 * jolt, 0, 0] },
        antL1: { r: [-20 * in_ + 25 * jolt, 0, 0] }, antR1: { r: [-20 * in_ + 25 * jolt, 0, 0] },
        wingL: { r: [0, -10 * fl, 0] }, wingR: { r: [0, 10 * fl, 0] },
        ...face.pose(in_ > 0.6 || jolt > 0.5 ? 'squeeze' : 'open'),
      });
    },
  },
};

export default rigDef({ joints, assign, clips, extras: face.extras });

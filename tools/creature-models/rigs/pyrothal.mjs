// Pyrothal's rig: a blue dragon on two legs in a fighting crouch, its head in profile (the scad's
// translate(HEAD_P) rotate([0, 0, HEAD_RZ]) block, H) with a gold horn, a blue crest and a gold lower jaw; the far arm
// raised in a big clawed fist, the near one down in front of the hip; ice shards along its shoulder, spine, limbs and a long curled tail.
// Numbers are scad/pyrothal.scad's.
import { K, TAU, both, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, blob, chain, ell, inFrame, limb, pick, spike } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { isAny, plateD, subFrame } from './lib/geo.mjs';

const BLUES = [[0.15, 0.33, 0.56], [0.1, 0.21, 0.41], [0.22, 0.42, 0.66]];
const EYES = [[0.96, 0.62, 0.16], [0.03, 0.05, 0.12]];   // amber, ink
const H = subFrame([-1.15, -1, 30.2], [0, 0, -55], 1);
const SKULL = [[[2.8, 3.0, 3.0], [0, 0.3, 0.3]], [[2.1, 2.2, 2.0], [0, -3.3, -1.0]], [[1.5, 1.4, 1.0], [0, -5.9, -2.3]]];
const JAW = [[[1.8, 2.2, 1.0], [0, -1.4, -3.7]], [[1.1, 1.4, 0.6], [0, -5.0, -3.6]]];
const HORN = [[-8.6, 28.6], [-8.5, 31.4], [-7.9, 32.4], [-7.4, 32.0], [-6.8, 33.6], [-5.8, 35.6], [-4.8, 37.6], [-3.4, 40.1],
  [-3.1, 39.9], [-3.2, 37.0], [-3.5, 35.1], [-3.3, 34.0], [-5.0, 31.0], [-7.0, 28.2]].map(([x, z]) => [x + 1.5, z - 30.2]);
const CREST = [[-0.4, 2.0, 4.1, 9.1, 2.0], [1.0, 1.0, 5.8, 4.7, 1.7], [1.6, -0.2, 5.0, 0.9, 1.3], [1.9, -1.8, 4.1, -2.2, 1.0], [-1.6, 2.4, -0.5, 5.9, 1.1]];

const ARM_R = [[-5.0, -0.5, 24], [-12.2, -1.5, 16.4], [-15.8, -2.5, 21.6]];
const ARM_L = [[5.0, 0, 23.5], [6.9, -1, 17.5], [5.2, -4, 13.8]];
const LEG_L = [[4.6, -0.2, 10], [6.6, -2.2, 6.2], [6.2, -0.6, 2.2]];
const LEG_R = [[-5.4, 0, 10.6], [-11.4, -1.5, 10.0], [-10.4, -0.8, 3.6]];
const TAIL = [[2.9, 3, 11.5], [8.0, 4, 9.0], [11.8, 4, 9.6], [13.3, 3.5, 13.6], [13.4, 3, 18], [14.8, 2.5, 21.6], [17.6, 2, 23.3]];
const TAIL_R = [3.7, 3.3, 3.0, 2.6, 2.2, 1.5, 0.45];
const TORSO = [[[5.0, 4.4, 5.6], [-0.5, 0.3, 15]], [[4.6, 4.0, 4.6], [-0.6, -0.2, 21]]];
const NECK = [[[2.9, 2.9, 2.6], [-0.8, -0.4, 25.5]], [[2.3, 2.3, 2.2], [-1.0, -0.5, 27.5]]];
const tail = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'];
const SHOULDER = [4.0, 2, 24];

const eyeL = { side: 'L', at: [2.4, -1.7, 0.0], size: 0.82, yaw: 90, squash: 0.75, frame: H };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: BLUES[0] });

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [4.4, 0.2, 10.6] },
  { name: 'legR', parent: 'root', at: [-5.2, 0.2, 11] },
  { name: 'body', parent: 'root', at: [0, 0.5, 12] },
  { name: 'head', parent: 'body', at: [-0.9, -0.45, 26.5], rot: [0, 0, -55] },
  { name: 'jaw', parent: 'head', at: H.world([0, 0.4, -3.1]), rot: [0, 0, -55] },
  { name: 'armL', parent: 'body', at: ARM_L[0] }, { name: 'foreL', parent: 'armL', at: ARM_L[1] }, { name: 'handL', parent: 'foreL', at: ARM_L[2] },
  { name: 'armR', parent: 'body', at: ARM_R[0] }, { name: 'foreR', parent: 'armR', at: ARM_R[1] }, { name: 'handR', parent: 'foreR', at: ARM_R[2] },
  ...tail.map((name, i) => ({ name, parent: i === 0 ? 'body' : tail[i - 1], at: TAIL[i] })),
  ...face.joints,
];

// shard(p, d, r): a crystal from p along d; tested as one tapering capsule
const shard = (p, d, r) => spike(p, d, r * 1.2);
const add = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
const horn = (h) => plateD([h[1], h[0], h[2]], HORN, 2.1);

// hook(p, d1, d2, r): a curled claw, tested as its first leg
const hook = (p, d1, r) => spike(p, d1, r * 1.3);
const parts = [
  ['body', any(blob(TORSO), blob(NECK.slice(0, 1)),
    shard(SHOULDER, [3.2, 1.0, 6.0], 1.4), shard(add(SHOULDER, [-0.8, 0.6, 0.5]), [0.8, 1.2, 5.0], 1.1),
    shard(add(SHOULDER, [0.6, -0.2, -0.8]), [3.8, 0.2, 1.0], 0.9), shard(add(SHOULDER, [0.2, 1.4, -1.6]), [2.4, 1.6, 2.6], 0.8),
    shard([-6.2, -2.6, 22.5], [-0.8, -0.6, 1.6], 0.45),
    ...[0, 1, 2, 3].flatMap((i) => [1, -1].map((k) => shard([1.7 * k, 4.3 + i * 0.2, 28 - i * 4.4], [1.2 * k, 2.6, 2.0 - i * 0.3], 1.0 - i * 0.08))))],
  ['head', any(blob(NECK.slice(1)), inFrame(H, any(blob(SKULL), horn,
    ...CREST.map(([by, bz, ty, tz, w]) => limb([0, by, bz], [0, ty, tz], w, 0.3)))))],
  ['jaw', inFrame(H, blob(JAW))],
  ['armL', limb(ARM_L[0], ARM_L[1], 2.3, 2.0)],
  ['foreL', any(limb(ARM_L[1], ARM_L[2], 2.0, 1.7), shard(add(ARM_L[1], [1.0, 0.8, 0]), [1.6, 0.8, -1.2], 0.55))],
  ['handL', any(ell([1.8, 1.9, 1.8], ARM_L[2]), hook(add(ARM_L[2], [-1.4, -0.9, 0.4]), [-0.9, -0.5, -0.6], 0.55),
    hook(add(ARM_L[2], [-0.6, -1.3, -0.9]), [-0.5, -0.5, -1.0], 0.55), hook(add(ARM_L[2], [0.4, -1.0, -1.4]), [-0.1, -0.4, -1.1], 0.5),
    shard(add(ARM_L[2], [-0.6, -0.6, -2.0]), [-0.3, -0.4, -2.2], 0.5))],
  ['armR', limb(ARM_R[0], ARM_R[1], 2.4, 2.1)],
  ['foreR', any(limb(ARM_R[1], ARM_R[2], 2.1, 1.8), shard(add(ARM_R[1], [-0.4, 0.6, -1.4]), [-0.4, 0.4, -1.8], 1.0))],
  ['handR', any(ell([2.3, 2.1, 2.2], ARM_R[2]), hook(add(ARM_R[2], [-1.6, -0.5, 1.0]), [-1.0, -0.3, 0.5], 0.62),
    hook(add(ARM_R[2], [-0.2, -0.9, 1.9]), [-0.4, -0.3, 1.2], 0.62), hook(add(ARM_R[2], [1.2, -0.6, 1.6]), [0.2, -0.3, 1.1], 0.52))],
  ['legL', any(ell([3.4, 3.6, 3.8], [4.4, 0.2, 10.6]), limb(LEG_L[0], LEG_L[1], 3.3, 2.5), limb(LEG_L[1], LEG_L[2], 2.5, 1.7),
    blob([[[3.0, 3.6, 1.5], [6.0, -2.6, 1.5]], [[2.3, 2.1, 1.6], [6.2, 0.4, 1.6]]]), spike([6.0, -5.2, 1.3], [0, -1.2, -0.6], 2.2),
    shard([7.6, -2.6, 6.5], [1.4, -0.9, 0.9], 0.6))],
  ['legR', any(ell([3.4, 3.6, 3.8], [-5.2, 0.2, 11]), limb(LEG_R[0], LEG_R[1], 3.4, 2.5), limb(LEG_R[1], LEG_R[2], 2.5, 1.7),
    blob([[[3.8, 2.6, 1.6], [-12.0, -1.0, 1.6]], [[2.3, 2.3, 1.7], [-10.4, -0.4, 1.8]]]), spike([-15.2, -1.0, 1.3], [-1.2, 0, -0.6], 2.2),
    spike([-9.0, 1.4, 1.2], [0.3, 1.2, -0.6], 0.6), shard([-12.4, -2.6, 11.0], [-1.4, -0.6, 0.8], 0.6))],
  ...chain(tail, TAIL, TAIL_R.map((r) => r + 0.25)),
  ...[1, 2, 3, 4].map((i) => [tail[Math.min(4, i)], shard(add(TAIL[i], [-0.5, 0.8, TAIL_R[i] * 0.75]), [-0.6, 1.4, 1.9], TAIL_R[i] * 0.4)]),
];

function assign(c, rgb) {
  if (isAny(rgb, [[0.9, 0.93, 0.95]], 0.03)) return 'head';   // the fangs ride the upper jaw
  if (isAny(rgb, EYES, 0.03)) return blob(JAW)(H.local(c)) < 1.2 ? 'jaw' : 'head';   // eyes, sockets, brow lines, mouth
  return pick(c, parts);
}

const base = bipedClips({
  face, tail, hipH: 10, stride: 18, guard: true, hopScale: 0.6, droop: 0.8,
  // a raking slash: the right claw sweeps forward and across
  punch: { arm: [-50, 0, 25], fore: [45, 0, 0] },
  cheer: { arm: [-20, -110, 0], fore: [-10, 20, 0] },
  add: {
    idle: (t, u) => both('hand', { r: [0, 0, 5 * osc(u, 2)] }),
  },
});

const clips = {
  ...base,

  // fidget: a roar at the sky: it rears back, claws spread, head thrown up, tail lashing
  idle_roar: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.65, 1], [0.85, 0]]);
      const tr = Math.sin(TAU * 12 * u) * win(u, 0.25, 0.65, 0.05);
      return {
        root: { r: [-3 * on, 0, 0] },
        body: { r: [-8 * on, 0, 0] },
        head: { r: [-22 * on + 1.5 * tr, 0, 0] },
        ...face.pose(on > 0.5 ? 'squeeze' : 'open'),
        ...both('arm', { r: [-10 * on, -25 * on, 0] }),
        ...both('fore', { r: [0, 0, 0] }),
        ...both('hand', { s: 1 + 0.1 * on }),
        ...Object.fromEntries(tail.map((n, i) => [n, { r: [-6 * on, 0, 10 * Math.sin(TAU * 2 * u - i * 0.6) * on] }])),
      };
    },
  },

  // fidget: it flexes its claws one by one and admires the ice crystals on its forearm
  idle_admire: {
    seconds: 2.6,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.15, 1], [0.75, 1], [0.9, 0]]);
      return merge({
        body: { r: [0, 0, 8 * look] },
        head: { r: [14 * look, 0, 26 * look] },
        ...face.pose('open', blinks(u, [[0.45, 0.5]])),
        armL: { r: [-20 * look, 0, -20 * look] }, foreL: { r: [0, 0, -30 * look] },
        handL: { r: [12 * osc(u, 3) * look, 0, 20 * look] },
      }, Object.fromEntries(tail.map((n, i) => [n, { r: [0, 0, 4 * osc(u, 1, -0.1 * i)] }])));
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

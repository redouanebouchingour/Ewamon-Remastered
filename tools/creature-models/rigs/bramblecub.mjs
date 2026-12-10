// Bramblecub's rig: a mossy bear cub on four short legs, a huge round head looking straight ahead, leaf ears, a twig
// crown and a curling vine tail ending in a leaf. Game stance since 2026-12-09: the art's raised swat is a clip now
// (the front right leg lifts for it). Numbers are scad/bramblecub.scad's.
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, blob, chain, ell, inFrame, limb, pick, plate, spike } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { subFrame } from './lib/geo.mjs';
import { quadrupedClips } from './lib/quadruped.mjs';

const GREEN_DK = [0.24, 0.45, 0.12];

// the head: translate(H), straight
const H = [0, -8, 24.5];
const HEAD = subFrame(H);
const TWIGS = subFrame([H[0], H[1] + 0.5, H[2]]);
// the ears: headT() mirror_x() translate([10.5, 0.5, 0]) rotate([0, 16, 0])
const EARL = subFrame([H[0] + 10.5, H[1] + 0.5, H[2]], [0, 16, 0]);
const mirr = (test) => (c) => test([-c[0], c[1], c[2]]);
const ear = [[-5, 8.5], [-4.2, 11.3], [-2.5, 12.9], [0, 13.6], [3, 13.7], [4.7, 13.1], [5.1, 10.5], [4.8, 7.5], [3.5, 5], [1, 3.3],
  [-2, 3], [-4.2, 4.8]];
const twigPts = [[-4.5, 14.6], [-2.6, 14], [-2.6, 13.2], [-3.4, 13.2], [-4.5, 12.2], [-3.4, 11.9], [-3.2, 10.9], [-2.1, 11.7], [-0.8, 11.7], [-0.2, 10.6], [1.4, 10.6], [1.9, 12.5], [1.1, 12.7], [1.1, 13.8], [3.2, 13], [3.5, 14.3], [5.1, 14.6], [4.8, 14], [5.6, 13.8], [5.6, 13], [4.3, 12.7], [3.7, 11.9], [6.7, 11.4], [7.4, 10.6], [4, 10.3], [2.9, 9.8], [1.6, 8], [-0.5, 10.3], [-2.4, 10.3], [-4.5, 7.7], [-5, 10.1], [-5.8, 10.9], [-7.4, 13], [-7.1, 14.3], [-6.1, 14.3], [-5, 13]];
// the tail leaf: translate([8.6, 17.6, 26.4]) rotate([0, 0, 50]), its outline moved to its root corner and scaled 1.25
const LEAF = subFrame([8.6, 17.6, 26.4], [0, 0, 50]);
const leaf = [[27.6, 29], [29.2, 28.7], [28.2, 27.9], [28.7, 26.9], [27.4, 25.8], [27.6, 24.5], [27.1, 23.4], [24.2, 23.2], [23.7, 24.8], [22.4, 25], [22.1, 27.4], [24.5, 27.2], [25.5, 28.2], [26.1, 28.5]]
  .map(([x, z]) => [(x - 22.1) * 1.25, (z - 25) * 1.25]);
const T = [[1.0, 8.0, 8.5], [1.9, 13.0, 10.2], [2.8, 14.6, 13.0], [3.7, 14.8, 15.8], [4.6, 13.5, 18.6], [5.5, 13.0, 21.4],
  [6.4, 13.4, 24.2], [7.3, 14.6, 26.2], [8.1, 16.5, 27.1], [8.8, 18.5, 26.2], [9.3, 19.8, 24.2], [9.6, 20.4, 21.8]];
const TR = [2.6, 2.4, 2.2, 2.1, 2.0, 1.95, 1.9, 1.85, 1.8, 1.75, 1.7, 1.7];
const tails = ['tail1', 'tail2', 'tail3', 'tail4'];
const TAIL_AT = [0, 3, 6, 9];     // the T point each tail joint pivots on
const SHOULDER = [6.5, -5, 13];
const HIP = [8.6, 5.2, 6.4];

// the black eyes (not lib.scad eye()s): ellipsoids [2.7, 1.1, 3.1] at [±6, -8.6, -1.4] turned 18 deg, in the head
const eyeL = { side: 'L', at: [6, -8.6, -1.4], size: 2.5, yaw: 18, squash: 0.6, frame: HEAD };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: GREEN_DK });

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legFL', parent: 'root', at: SHOULDER },
  { name: 'legFR', parent: 'root', at: [-SHOULDER[0], SHOULDER[1], SHOULDER[2]] },
  { name: 'legBL', parent: 'root', at: HIP },
  { name: 'legBR', parent: 'root', at: [-HIP[0], HIP[1], HIP[2]] },
  { name: 'body', parent: 'root', at: [0, 1, 10] },
  { name: 'head', parent: 'body', at: HEAD.world([0, 2, -8]) },
  { name: 'earL', parent: 'head', at: EARL.world([0, 0, 4]) },
  { name: 'earR', parent: 'head', at: (([x, y, z]) => [-x, y, z])(EARL.world([0, 0, 4])) },
  ...tails.map((name, i) => ({ name, parent: i === 0 ? 'body' : tails[i - 1], at: T[TAIL_AT[i]] })),
  ...face.joints,
];

const parts = [
  ['body', blob([[[11, 7.5, 9.6], [0, -3, 11.5]], [[11.5, 7.8, 9.6], [0, 2.5, 11.2]]])],
  ['head', any(inFrame(HEAD, any(ell([14, 10, 10.5]), ell([6.5, 4, 4.5], [5, -6.3, -5.2]), ell([6.5, 4, 4.5], [-5, -6.3, -5.2]),
    ell([1.7, 1, 1.1], [0, -10.4, -3.9]))), plate(twigPts, 2.0, TWIGS))],
  ['earL', plate(ear, 1.8, EARL)],
  ['earR', mirr(plate(ear, 1.8, EARL))],
  // the front legs (folded: the left numbers), the wrist band, the paw and its three claws
  ['legF*', any(limb(SHOULDER, [6.8, -9, 4.5], 4.0, 3.3), ell([3.5, 3.5, 1.4], [6.8, -9.2, 5.6]),
    blob([[[3.3, 3.3, 2], [6.8, -9.5, 2]], [[2.8, 2.4, 1.6], [6.8, -12, 1.6]]]),
    ...[-1, 0, 1].map((k) => spike([6.8 + k * 1.3, -13.6, 1.4], [k * 0.3, -1.8, -0.2], 0.7)))],
  ['legB*', any(ell([4.6, 5.2, 5.4], HIP), blob([[[3.2, 3.5, 2], [8.6, 4.2, 2]], [[2.8, 2.5, 1.6], [8.6, 0.8, 1.6]]]))],
  ...chain(['tail1', 'tail1', 'tail1', 'tail2', 'tail2', 'tail2', 'tail3', 'tail3', 'tail3', 'tail4'], T, TR),
  ['tail4', any(ell([1.9, 2.3, 2.3], [9.7, 20.5, 20.9]), plate(leaf, 1.0, LEAF))],
];

const leafy = (u, cycles, amp = 1) => ({
  earL: { r: [0, -6 * amp * osc(u, cycles), 4 * amp * osc(u, cycles, 0.3)] },
  earR: { r: [0, 6 * amp * osc(u, cycles, 0.15), -4 * amp * osc(u, cycles, 0.45)] },
});
// the swat: the front right leg lifts forward off the ground (rx < 0) and swings in front of the face (rz > 0)
const paw = (lift, swing = 0) => ({ legFR: { r: [-lift, 0, swing] } });

const base = quadrupedClips({
  face, tail: tails, hipH: 8, stride: 16,
  add: {
    idle: (t, u) => leafy(u, 2, 0.5),
    walk: (t, u) => leafy(u, 2, 1.2),
    idle_wag: (t, u) => paw(18 * win(u, 0.1, 0.9, 0.1)),
    windup: (t, u) => paw(45 * smooth(u / 0.8), -8 * smooth(u / 0.8)),
    lunge: (t, u) => { const k = K(u, [[0, 1], [0.2, 1.1], [0.4, 0.3], [0.7, 0.2], [1, 0]]); return paw(45 * k, -8 * k + 14 * win(u, 0.25, 0.5, 0.08)); },
    hurt: (t, u) => leafy(u, 3, 2),
    recoil: (t, u) => paw(25 * K(u, [[0, 0], [0.4, 1], [1, 0]])),
    celebrate: (t, u) => merge(leafy(u, 2, 2), paw(40 + 12 * osc(u, 2))),
    enter: (t, u) => paw(30 * win(u, 0.4, 0.9, 0.12)),
    exit: (t, u) => paw(40 * win(u, 0, 0.85, 0.2), 10 * Math.sin(TAU * 2 * u)),
  },
});

const clips = {
  ...base,

  // fidget: it rears its front right paw and swats the air three times, then lifts its head proudly
  idle_swat: {
    seconds: 2.4,
    pose: (t, u) => {
      const s = (u0) => win(u, u0, u0 + 0.08, 0.025);
      const swat = s(0.12) + s(0.27) + s(0.42);
      const ready = win(u, 0.05, 0.55, 0.06);
      const proud = win(u, 0.6, 0.92, 0.08);
      return merge({
        body: { r: [-3 * ready - 3 * proud, 0, 0] },
        head: { r: [-8 * proud, 0, 0] },
        ...face.pose('open', 0.4 * ready * (1 - proud)),
        ...paw(35 * ready + 15 * swat, 14 * swat),
      }, leafy(u, 2, 0.5 + swat));
    },
  },

  // fidget: it spots its own tail leaf, turns to look and the vine curls up to wave back
  idle_tail: {
    seconds: 2.6,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.2, 1], [0.75, 1], [0.92, 0]]);
      const wv = Math.sin(TAU * 3 * u) * look;
      return merge({
        body: { r: [0, 0, 8 * look] },
        head: { r: [-4 * look, 0, 24 * look] },
        ...face.pose('open', blinks(u, [[0.5, 0.55]])),
        ...Object.fromEntries(tails.map((n, i) => [n, { r: [0, 0, 6 * wv * (1 + 0.3 * i)] }])),
      }, leafy(u, 3, look));
    },
  },
};

export default rigDef({ joints, assign: (c) => pick(c, parts), extras: face.extras, clips });

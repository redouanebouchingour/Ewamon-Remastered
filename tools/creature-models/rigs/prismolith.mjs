// Prismolith's rig: a hunched golem of gold plates with a lilac crystal starburst on its back (body), a wedge reptile
// head under a crown of gold and lilac spikes, round plated shoulders with a silver shield disc each, the near arm
// (L, +X) hanging down the side and the far arm (R) held out as a guard. Numbers are scad/prismolith.scad's; the head
// block is translate([0, -6, 26]) scale(1.2) translate([0, 6, -26]), so world = 1.2 p + [0, 1.2, -5.2].
import { K, TAU, both, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, ell, inFrame, limb, petal, pick, spike } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { subFrame } from './lib/geo.mjs';

const HEAD = subFrame([0, 1.2, -5.2], [0, 0, 0], 1.2);
const eyeL = { side: 'L', at: [2.3, -10.95, 26.4], size: 0.82, yaw: 28, flat: 0.5, frame: HEAD };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: [0.79, 0.64, 0.41] });

// A plated limb (rockL): its dark core capsule, grown a little for the plates on it.
const rock = (a, b, r1, r2) => limb(a, b, r1 * 1.15, r2 * 1.15);
// _dir_rot(d) for the tilted ellipsoids: rotate([0, acos(dz / |d|), atan2(dy, dx)]).
const tilt = (d) => [0, (Math.acos(d[2] / Math.hypot(...d)) * 180) / Math.PI, (Math.atan2(d[1], d[0]) * 180) / Math.PI];

const SHOULDER_L = [11, -0.2, 22];
const SHOULDER_R = [-11, -0.2, 22];
const ELBOW_L = [14.6, -2.6, 11.5];
const ELBOW_R = [-14.4, -3, 19.5];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [5.8, 1, 10.5] },
  { name: 'legR', parent: 'root', at: [-5.8, 1, 10.5] },
  { name: 'body', parent: 'root', at: [0, 1.5, 11] },
  { name: 'head', parent: 'body', at: [0, -6, 26] },
  { name: 'armL', parent: 'body', at: SHOULDER_L },
  { name: 'armR', parent: 'body', at: SHOULDER_R },
  { name: 'foreL', parent: 'armL', at: ELBOW_L },
  { name: 'foreR', parent: 'armR', at: ELBOW_R },
  ...face.joints,
];

// The back starburst (crystals from BC), as in the scad.
const BC = [1, 6, 24.5];
const BURST = [[0, 15, 0.45], [24, 14, 0.42], [-24, 14, 0.42], [50, 12, 0.4], [-50, 13.5, 0.4], [76, 11, 0.4], [-76, 13, 0.4],
  [102, 10.5, 0.45], [-102, 12, 0.45], [128, 10.5, 0.6], [-128, 10.5, 0.6], [154, 9, 0.75], [-154, 9, 0.75], [180, 8, 0.85]];
const D = Math.PI / 180;
const ray = (a, k, l) => { const d = [Math.sin(a * D), k, Math.cos(a * D)]; const n = Math.hypot(...d); return d.map((x) => (x / n) * l); };
const burst = [
  ...BURST.map(([a, l, k]) => spike(BC, ray(a, k, l), 1.8)),
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => spike([BC[0], BC[1] + 0.5, BC[2]], ray(22.5 + i * 45, 1.1, 8), 1.4)),
  ell([2.2, 2.9, 2.2], [BC[0], BC[1] + 2.6, BC[2] + 0.4]),
];

// The head's own parts (in the head block's numbers) and the crown (world numbers).
const headTest = any(
  inFrame(HEAD, any(ell([3.6, 3.2, 2.4], [0, -8, 28.4]), ell([3, 2.4, 1.8], [0, -9.6, 25.8]), ell([1.5, 1.5, 1.1], [0, -11.6, 23.6]),
    ell([2.1, 1.7, 1.1], [0, -10.6, 23]))),
  spike([0, -7, 30.2], [1.2, 1.5, 9.8], 1.4), spike([-2, -8, 30], [-3, 0.6, 7.8], 1.3), spike([2.2, -6.6, 30], [5, 2.2, 8.6], 1.3),
  spike([-1, -7.4, 30.4], [-1.6, 1.4, 6.4], 1.1), spike([1.2, -7.8, 30.4], [1.6, 0.4, 6.2], 1.1), spike([-3.2, -8, 29.4], [-5, 0, 5.4], 1.15),
  spike([-3.6, -8.6, 27.8], [-4.6, 0, 3.4], 0.95), spike([3.4, -6, 29.2], [5.6, 1.6, 4.6], 1.1), spike([-0.6, -5.6, 30], [-2.6, 1.2, 7.2], 1),
);

const bodyTest = any(
  petal([9.2 * 1.1, 7.6 * 1.1, 8.8 * 1.1], [0, 1.5, 17.5], tilt([0, -0.25, 1])),
  petal([6.8 * 1.1, 5.6 * 1.1, 4.6 * 1.1], [0, -2.5, 25.5], tilt([0, -0.35, 1])),
  spike([-1.5, -6.6, 13], [0.4, -2.2, 1.2], 1.5), spike([4.5, -5.8, 21.5], [0.6, -2, 0.8], 1.1),
  ...burst,
);

// Shoulders: the plated pauldron, its crystal and the disc (near one facing the viewer, far one turned outwards).
const shoulder = (k, disc, n) => any(ell([6.6, 6.4, 6.8], [11 * k, -0.2, 22]), spike([12 * k, 1, 26.5], [2.5 * k, 1.5, 4], 1.2),
  ell([6, 6, 6], [disc[0] + n[0] * 1, disc[1] + n[1] * 1, disc[2] + n[2] * 1]));

const parts = [
  ['body', bodyTest],
  ['head', headTest],
  ['armL', any(shoulder(1, [13.9, -3.9, 22.4], [0.6, -0.78, 0.15]), rock([13, -1, 18], ELBOW_L, 3.7, 3.6),
    spike([17.4, -2, 12.5], [4.6, 1.2, 0.6], 1.3), spike([16, -0.5, 15], [3.2, 1.5, 0.8], 1.1))],
  ['foreL', any(rock(ELBOW_L, [14.6, -4.2, 6.5], 3.6, 3.4), ell([3, 2, 1.6], [14.6, -7, 4.6]),
    spike([17.6, -3.2, 9], [4.8, 0.8, -1.6], 1.3), spike([16.8, -3, 6], [3.2, 0.6, -3.4], 1.2), spike([15.5, -5.5, 5], [1.5, -1.5, -3.6], 1))],
  ['armR', any(shoulder(-1, [-16, -1.6, 22.4], [-0.9, -0.25, 0.2]), rock([-12.5, -1, 20.5], ELBOW_R, 3.8, 3.7),
    spike([-15.5, -3, 23], [-1.5, 0.5, 4.8], 1.3), spike([-17.5, -3, 20], [-4.2, 0.5, 2.4], 1.3))],
  ['foreR', any(rock(ELBOW_R, [-14, -7, 13.5], 3.8, 3.5), ell([3, 2, 1.6], [-14, -10, 12.4]),
    spike([-17.5, -5, 16], [-4.5, 0, -0.5], 1.3), spike([-16.8, -6.5, 13], [-3.4, -0.5, -2.6], 1.1), spike([-15.5, -1.5, 15.5], [-1, 4, 1], 1))],
  ['legL', any(rock([5.8, 1, 10.5], [8.6, -1.4, 6], 3.9, 3.5), rock([8.6, -1.4, 6], [9.2, -2.6, 2.6], 3.5, 3.1),
    ell([3.4, 5.2, 2], [9.4, -4, 1.7]), spike([11.8, -1.5, 5], [3.2, 0.5, -2.8], 1.1), spike([11.5, 0.5, 8], [3.4, 1.5, -0.2], 1))],
  ['legR', any(rock([-5.8, 1, 10.5], [-9.4, -2, 7], 3.9, 3.5), rock([-9.4, -2, 7], [-10.2, -3.6, 2.6], 3.5, 3.1),
    ell([3.4, 5.2, 2], [-10.4, -5.6, 1.7]), spike([-8.6, -4.8, 10.5], [-1.5, -3.2, 3], 1.7), spike([-12.6, -3.5, 5], [-3.4, 0, -1.4], 1.1),
    spike([-11.5, -1, 8], [-2, 3.4, 0.5], 1))],
];

const base = bipedClips({
  face, hipH: 10.5, stride: 11, armSwing: 10, hopScale: 0, droop: 0.5,
  punch: { arm: [-55, 0, 0], fore: [-35, 0, 0] },
  cheer: { arm: [-20, -80, 0], fore: [-20, 0, 0] },
});

const clips = {
  ...base,

  // fidget: a hunched shrug that makes the back burst shiver, then a slow blink
  idle_shrug: {
    seconds: 2.4,
    pose: (t, u) => {
      const up = win(u, 0.1, 0.5, 0.12);
      const sh = Math.sin(TAU * 9 * u) * win(u, 0.2, 0.55, 0.05);
      return {
        body: { r: [-4 * up + 0.8 * sh, 0, 0.8 * sh], p: [0, 0, 0.4 * up] },
        head: { r: [6 * up, 0, 0], p: [0, 0, -0.6 * up] },
        ...face.pose('open', blinks(u, [[0.7, 0.8]])),
        ...both('arm', { r: [0, -6 * up, 0] }),
      };
    },
  },

  // fidget: it knocks the knuckles of its hanging arm on the ground twice, as if testing the rock, and peers at it
  idle_knock: {
    seconds: 2.2,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.15, 1], [0.75, 1], [0.92, 0]]);
      const knock = Math.max(0, Math.sin(TAU * 4 * (u - 0.2))) * win(u, 0.2, 0.7, 0.04);
      return {
        body: { r: [6 * on, 0, 4 * on] },
        head: { r: [12 * on, 0, 14 * on] },
        ...face.pose('open', 0.3 * on),
        armL: { r: [-10 * on + 8 * knock, 0, 0] },
        foreL: { r: [-6 * knock, 0, 0] },
        armR: { r: [2 * osc(u, 1), 0, 0] },
      };
    },
  },
};

export default rigDef({ joints, assign: (c) => pick(c, parts), extras: face.extras, clips });

// Tidalfang's rig: a slender teal sea dragon standing upright in the game stance (2026-12-09), facing -Y. An S of neck
// and chest into a head that looks straight ahead (the scad's headFrame), a big pale sail along the back, little arms,
// legs off the root, and the tail along +Y: its arch up behind the back carries the sail, so it rides with the body;
// one joint for the low run along the ground and one for the spiral at the tip. The scad is authored in the art's
// sheet z and lowered G = 5 (the rock it stands on in the art is not modelled), so every number here goes through W().
// Numbers are scad/tidalfang.scad's.
import { K, TAU, both, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, blob, chain, ell, inFrame, limb, pick } from './lib/biped.mjs';
import { blinks, eyeKit } from './lib/face.mjs';
import { isAny, near, plateD, subFrame } from './lib/geo.mjs';

const G = 5;
const TEAL = [0.14, 0.6, 0.66];
const DROP = [0.35, 0.62, 0.93];
const EYES = [[0.04, 0.06, 0.08], [0.7, 0.7, 0.82], [0.02, 0.03, 0.04], [1, 1, 1]];
const W = (p) => [p[0], p[1], p[2] - G];
const add = (a, b) => a.map((v, i) => v + b[i]);

// the head frame: translate(HC) rotate([15, 0, 0]) scale(1.3), lowered
const HF = subFrame(W([0, -3.9, 28.6]), [15, 0, 0], 1.3);
const eyeL = { side: 'L', at: [2.5, -2.3, 0.1], size: 1.4, yaw: 38, flat: 0.55, frame: HF };
const face = eyeKit({ eyes: [eyeL, { ...eyeL, side: 'R', at: [-2.5, -2.3, 0.1], yaw: -38 }], skin: TEAL });

// the sail: two mirrored leaves (the scad's sailLeaf(s)): each is rotate([0, 0, 90]) translate([SY, 0, 0])
// scale([0.75, 1, 1]), leaned s * 12 deg about z = 20 and swung -s * 22 deg about y = -0.5, then lowered (its
// outline's x is depth y)
const SAIL_PTS = [[-8.4, 26], [-8.2, 33], [-7.2, 37], [-6, 39.6], [-4.2, 39.8], [-1.6, 38.2], [1.8, 39.2], [3.4, 35.8], [6.4, 36.6],
  [7.9, 32.6], [10.9, 32.2], [11.4, 29.2], [12.9, 27.2], [13.2, 23.6], [10, 21], [4, 19.6], [-2, 19.6], [-6.4, 22]];
const SAIL_LEAF = subFrame([0, 5.4, -20], [0, 0, 90], [0.75, 1, 1]);
const sailLeaf = (s) => {
  const lean = subFrame([0, 0, 20], [0, s * 12, 0]);
  const swing = subFrame([0, -0.5, -G], [0, 0, -s * 22]);
  return (c) => plateD(SAIL_LEAF.local(lean.local(add(swing.local(c), [0, -0.5, 0]))), SAIL_PTS, 1.6);
};
const SAIL = any(sailLeaf(-1), sailLeaf(1));
const SAIL_C = [[0.78, 0.97, 0.93], [0.68, 0.7, 0.84], [0.1, 0.52, 0.6]];
// the tail's fins: rotate([0, 0, 90]) plate([[y, z], ...]), lowered
const YZ = subFrame([0, 0, -G], [0, 0, 90], 1);
const ARCH_FIN = inFrame(YZ, (c) => plateD(c, [[7.4, 17.8], [10.6, 19.2], [14, 18.2], [15.6, 15.2], [14, 12.2], [11.4, 11.6], [9.2, 13.6]], 1.2));
const TIP_FIN = inFrame(YZ, (c) => plateD(c, [[25.9, 11.9], [25.8, 13.6], [27.2, 14.4], [28.5, 13.6], [28.4, 11.8], [27.2, 11.1]], 1.2));

// the scad's Catmull-Rom spline, so the tail test follows the same path
const cr = (a, b, c, d, t) => a.map((_, i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t));
const spline = (P, n) => [...P.slice(0, -1).flatMap((_, i) => Array.from({ length: n }, (_, k) => cr(P[Math.max(i - 1, 0)], P[i], P[i + 1], P[Math.min(i + 2, P.length - 1)], k / n))), P[P.length - 1]];
const lerpR = (R, n) => [...R.slice(0, -1).flatMap((r, i) => Array.from({ length: n }, (_, k) => r + ((R[i + 1] - r) * k) / n)), R[R.length - 1]];
const TAIL_C = [[0, 2.5, 10], [0, 5.5, 14.5], [0, 8, 19.5], [0, 11.5, 21.8], [0, 15, 20.5], [0, 17.5, 16.5], [0, 18.8, 12.4],
  [0, 20, 9.2], [0, 22.4, 7.6], [0, 25.2, 7.4], [0, 27.8, 8.2], [0, 29.6, 10.4], [0, 29.8, 13.4], [0, 28.2, 15.6],
  [0, 25.8, 15.2], [0, 25, 13.2], [0, 26.2, 11.8], [0, 27.4, 12.4]].map(W);
const TAIL = spline(TAIL_C, 2);
const TAIL_R = lerpR([3.4, 3.2, 3.1, 3.1, 3, 2.9, 2.8, 2.6, 2.4, 2.3, 2.2, 2, 1.9, 1.7, 1.4, 1.1, 0.85, 0.6], 2);
const LOW = 12;     // the arch (body) ends at control point 6, coming down to the ground
const SPIRAL = 20;  // the spiral starts at control point 10

const SPINE = [[0, 1.6, 11], [0, 0.3, 16.5], [0, -1.2, 21], [0, -2.5, 24.4], [0, -3.4, 27.4]].map(W);
const SPINE_R = [4.6, 4.4, 3.6, 2.9, 2.6];
const mir = (p) => [-p[0], p[1], p[2]];
const ARM = [[3.2, -1.8, 19.6], [5, -3.2, 17.2], [5.6, -4.6, 18.4]];
const ARMS = { L: ARM.map(W), R: ARM.map(mir).map(W) };
const FIN = { L: [[5, -2.6, 17.6], [4.4, -1.6, 19.2], [7.6, -0.8, 19.4]].map(W) };
FIN.R = FIN.L.map(mir);
const LEG = { thigh: [3.8, 0.4, 12.2], tr: [2.8, 3.4, 3], knee: [4.8, 1.2, 8.8], ankle: [5.2, -0.8, 6.2] };
const LEGS = {
  L: { thigh: W(LEG.thigh), tr: LEG.tr, knee: W(LEG.knee), ankle: W(LEG.ankle) },
  R: { thigh: W(mir(LEG.thigh)), tr: LEG.tr, knee: W(mir(LEG.knee)), ankle: W(mir(LEG.ankle)) },
};

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: LEGS.L.thigh },
  { name: 'legR', parent: 'root', at: LEGS.R.thigh },
  { name: 'body', parent: 'root', at: SPINE[0] },
  { name: 'head', parent: 'body', at: SPINE[2] },
  { name: 'armL', parent: 'body', at: ARMS.L[0] },
  { name: 'foreL', parent: 'armL', at: ARMS.L[1] },
  { name: 'armR', parent: 'body', at: ARMS.R[0] },
  { name: 'foreR', parent: 'armR', at: ARMS.R[1] },
  { name: 'tail1', parent: 'body', at: TAIL[LOW] },
  { name: 'tail2', parent: 'tail1', at: TAIL[SPIRAL] },
  ...face.joints,
];

const legTest = ({ thigh, tr, knee, ankle }) => any(ell(tr, thigh), limb(add(thigh, [0, 0.4, -2]), knee, 2, 1.5), limb(knee, ankle, 1.5, 1.2),
  limb(add(ankle, [-1.8, -2.4, -1]), add(ankle, [1.8, -2.4, -1]), 1.1), limb(ankle, add(ankle, [0, -3.2, -1.3]), 1),
  limb(add(knee, [0, 1, 0]), add(knee, [Math.sign(knee[0]), 2.8, -1.6]), 0.8));
const HEAD = inFrame(HF, any(
  blob([[[3.9, 3.4, 3.1], [0, 0.2, 0.4]], [[3, 2.6, 2.4], [0, -2.6, -1.3]], [[1.9, 1.6, 1.5], [0, -4.6, -2.6]]]),
  limb([1.7, 0.6, 2.4], [2.5, 1.6, 7.2], 1.1, 0.4), limb([-1.7, 0.6, 2.4], [-2.5, 1.6, 7.2], 1.1, 0.4),
  limb([3, 1, 0.4], [7, 1, 0.4], 1.6), limb([-3, 1, 0.4], [-7, 1, 0.4], 1.6)));

const parts = [
  ['body', any(limb(SPINE[0], SPINE[1], SPINE_R[0], SPINE_R[1]), limb(SPINE[1], SPINE[2], SPINE_R[1], SPINE_R[2]), SAIL, ARCH_FIN)],
  ['head', any(limb(SPINE[2], SPINE[3], SPINE_R[2], SPINE_R[3]), limb(SPINE[3], SPINE[4], SPINE_R[3], SPINE_R[4]), HEAD)],
  ...['L', 'R'].flatMap((s) => [
    [`arm${s}`, limb(ARMS[s][0], ARMS[s][1], 1.4, 1.1)],
    [`fore${s}`, any(limb(ARMS[s][1], ARMS[s][2], 1.1, 1), limb(ARMS[s][2], add(ARMS[s][2], [0, -1.6, 0.9]), 0.9),
      limb(FIN[s][0], FIN[s][2], 0.8), limb(FIN[s][1], FIN[s][2], 0.8))],
    [`leg${s}`, legTest(LEGS[s])],
  ]),
  ...chain(TAIL.slice(1).map((_, i) => (i < LOW ? 'body' : i < SPIRAL ? 'tail1' : 'tail2')), TAIL, TAIL_R.map((r) => r * 1.12)),
  ['tail2', TIP_FIN],
];

function assign(c, rgb) {
  if (near(rgb, DROP)) return 'body';
  // the sail's leaves ride the body whole (their front edges stand right behind the head; the lilac is within the
  // eye test's reach of the iris colour, so this comes first)
  if (isAny(rgb, SAIL_C, 0.03) && SAIL(c) < 1.2) return 'body';
  if (isAny(rgb, EYES, 0.03) && c[2] > 18 && c[1] < -2) return 'head';
  return pick(c, parts);
}

// the low run sways a little side to side on the ground; the spiral at the tip curls and sways more
const tailK = (u, amp = 1) => ({ tail1: { r: [0, 0, 2 * amp * osc(u, 1)] }, tail2: { r: [3 * amp * osc(u, 1, 0.3), 0, 4 * amp * osc(u, 1, 0.15)] } });
// the long neck sways like a swan's
const neck = (u, amp = 1, cycles = 1) => ({ head: { r: [2 * amp * osc(u, cycles, 0.2), 0, 3 * amp * osc(u, cycles, 0.45)] } });

const base = bipedClips({
  face, hipH: 7, stride: 10, armSwing: 6, hopScale: 0.4, droop: 0.6,
  // a quick snap of the head forward with the claws out
  punch: { arm: [-40, 0, 0], fore: [-20, 0, 0] },
  cheer: { arm: [-20, -70, 0], fore: [-30, 0, 0] },
  add: {
    idle: (t, u) => merge(tailK(u), neck(u, 1, 1)),
    walk: (t, u) => merge(tailK(u, 0.6), neck(u, 0.8, 2)),
    lunge: (t, u) => ({ head: { r: [24 * K(u, [[0.1, 0], [0.4, 1], [0.65, 1], [1, 0]]), 0, 0] } }),
    hurt: (t, u) => tailK(u, 2),
    celebrate: (t, u) => merge(tailK(u, 2), neck(u, 1.5, 2)),
  },
});

const clips = {
  ...base,

  // fidget: it shakes the water off its head, ear frills flapping, then blinks happily
  idle_shake: {
    seconds: 2,
    pose: (t, u) => {
      const sh = Math.sin(TAU * 7 * u) * win(u, 0.1, 0.55, 0.06);
      const happy = win(u, 0.6, 0.9, 0.03);
      return merge({
        body: { r: [0, 0, 3 * sh] },
        head: { r: [-4 * happy, 4 * sh, 18 * sh] },
        ...face.pose(happy > 0.5 ? 'happy' : 'open', blinks(u, [[0.05, 0.1]])),
        ...both('arm', { r: [0, -6 * Math.abs(sh), 0] }),
      }, tailK(u, 1.5));
    },
  },

  // fidget: it looks back over its shoulder at its sail, then turns to the camera side
  idle_preen: {
    seconds: 2.8,
    pose: (t, u) => {
      const back = K(u, [[0, 0], [0.18, 1], [0.45, 1], [0.6, 0]]);
      const look = K(u, [[0.5, 0], [0.65, 1], [0.85, 1], [1, 0]]);
      return merge({
        body: { r: [0, 0, -10 * back + 5 * look] },
        head: { r: [-6 * back, 10 * back, -40 * back + 22 * look] },
        ...face.pose('open', blinks(u, [[0.48, 0.53]])),
      }, tailK(u));
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

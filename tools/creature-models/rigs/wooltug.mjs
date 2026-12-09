// Wooltug's rig: a sturdy shaggy ram on four splayed legs; its head is turned a little to the viewer's left (the
// scad's head block, read here through headF): a broad pale face in a wool hood and ruff, stern half-lidded eyes under
// dark brows, grey ram horns, a leather collar and a bell under it (its own joint, so it swings). Numbers are
// scad/wooltug.scad's.
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, chain, ell, limb, pick } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { capD, ellD, isAny, near, subFrame, unrot } from './lib/geo.mjs';
import { quadrupedClips } from './lib/quadruped.mjs';

const FACE = [0.96, 0.87, 0.77];
const LEG = [0.86, 0.7, 0.6];
const HOOF = [0.4, 0.3, 0.23];
const BELL = [[0.68, 0.46, 0.27], [0.36, 0.23, 0.14]];
const LEATHER = [0.5, 0.32, 0.19];
const BC = [0, 2, 16.5];
const BR = [15.5, 19, 13.2];
const LEGS = [[9, -11, 9.4, -10], [-9, -11, 9.8, -14], [9, 11, 9.6, 12], [-9, 11, 9.4, 9.5]];
// the head block: translate(HC) rotate([0, 0, HT]) scale(HS)
const HC = [0, -12, 27];
const HT = -12;
const HS = 1.12;
const headF = subFrame(HC, [0, 0, HT], HS);
const W = (p) => headF.world(p);
const TAIL = [[0, 18.5, 24], [0, 21.2, 22.4], [0, 21.4, 18.6]];

const eyeL = { side: 'L', at: [4.4, -4.3, 1.25], size: 1.0, yaw: 22, flat: 0.5, frame: headF };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: FACE });

const joints = [
  { name: 'root', at: [0, 2, 0] },
  { name: 'legFL', parent: 'root', at: [9, -11, 8.5] },
  { name: 'legFR', parent: 'root', at: [-9, -11, 8.5] },
  { name: 'legBL', parent: 'root', at: [9, 11, 8.5] },
  { name: 'legBR', parent: 'root', at: [-9, 11, 8.5] },
  { name: 'body', parent: 'root', at: [0, 2, 9] },
  { name: 'bell', parent: 'body', at: [0, -17.6, 17.4] },
  { name: 'head', parent: 'body', at: W([0, 3, -4]), rot: [0, 0, HT] },
  { name: 'earL', parent: 'head', at: W([5.8, -0.4, 1.4]), rot: [0, 0, HT] },
  { name: 'earR', parent: 'head', at: W([-5.8, -2.2, 1.6]), rot: [0, 0, HT] },
  { name: 'tail1', parent: 'body', at: TAIL[0] },
  ...face.joints,
];

const inHead = (test) => (c) => test(headF.local(c));
// an ear: translate(t) rotate(r) { petal([3.8, 1.9, 1], [0, 0, 0], [90, 0, 0]) } inside the head block
const earT = (t, r) => inHead((c) => ellD(unrot([90, 0, 0], unrot(r, [c[0] - t[0], c[1] - t[1], c[2] - t[2]])), [3.8, 1.9, 1]));
const horn = (k) => inHead((c) => chainD([k * c[0], c[1], c[2]]));
const HORN = [[5, -3, 6.5], [7, -2.6, 9.6], [9.6, -1.4, 10.2], [12.4, 0, 8.4]];
const HORN_R = [1.7, 1.5, 1.05, 0.4];
const FRINGE = [[-4.4, 2.3], [-1.4, 2.4], [1.6, 3.1], [4.6, 3.3]];
const CROWN = [[0, -2, 9.4], [0, 2.6, 9.8], [0, 6.4, 7.6], [4.6, 2.6, 8.4], [-4.6, 2.6, 8.4]];
const chainD = (c) => Math.min(...HORN.slice(1).map((p, i) => capD(c, HORN[i], p, HORN_R[i], HORN_R[i + 1])));
const parts = [
  ['body', any(ell(BR.map((r) => r * 1.08), BC))],
  ['head', any(inHead(any(ell([7.4, 7.2, 6.4], [0, 1.6, 4.4]), ell([8.7, 7.3, 9.3], [0, 1.8, -3.4]),
    ...FRINGE.map(([x, z]) => ell([2.3, 1.6, 1.8], [x, -4.9 + 0.075 * x * x, z + 1.8])), ...CROWN.map((p) => ell([3.2, 3, 1.6], p)),
    ell([1.6, 2.4, 4], [7.4, -1.2, -2.2]), ell([1.6, 2.4, 4], [-7.4, -1.2, -2.2]),
    ell([5.6, 3.4, 3.6], [0, -2.6, 1.0]), ell([3.4, 2.8, 2.6], [0, -4.9, -3.6]))), horn(1), horn(-1))],
  ['earL', earT([9, -0.6, 1.4], [0, 4, 6])],
  ['earR', earT([-8.8, -3.2, 1.6], [0, -4, 200])],
  ...chain(['tail1'], TAIL, [2.7, 2.6, 2]),
];

function assign(c, rgb) {
  if (near(rgb, HOOF) || near(rgb, LEG)) {
    // nearest leg capsule
    const d = LEGS.map((l) => capD(c, [l[0], l[1], 8.5], [Math.sign(l[0]) * l[2], l[3], 2.6], 2.5, 2));
    return ['legFL', 'legFR', 'legBL', 'legBR'][d.indexOf(Math.min(...d))];
  }
  if (isAny(rgb, BELL, 0.03) && c[2] < 18) return 'bell';
  if (near(rgb, LEATHER, 0.03)) return 'head';   // the collar is a band of the head's ruff
  return pick(c, parts);
}

const bellSwing = (amp, cycles, u, ph = 0) => ({ bell: { r: [amp * osc(u, cycles, ph), 0.6 * amp * osc(u, cycles, ph + 0.25), 0] } });

const clips = quadrupedClips({
  face, tail: ['tail1'], hipH: 9, stride: 14,
  add: {
    idle: (t, u) => bellSwing(2, 2, u),
    walk: (t, u) => bellSwing(10, 2, u, 0.1),
    idle_shake: (t, u) => bellSwing(18, 8, u),
    lunge: (t, u) => bellSwing(16, 1, u),
    hurt: (t, u) => bellSwing(20, 3, u),
    celebrate: (t, u) => bellSwing(16, 2, u),
    faint: (t, u) => bellSwing(10 * (1 - u), 2, u),
  },
});

// fidget: nods off standing up, the head sinking slowly, then jerks awake with a jingle
clips.idle_doze = {
  seconds: 3.2,
  pose: (t, u) => {
    const sink = K(u, [[0, 0], [0.15, 0], [0.7, 1], [0.74, 1], [0.8, -0.25], [0.95, 0]]);
    const jolt = win(u, 0.72, 0.9, 0.03);
    return merge({
      head: { r: [16 * sink, 0, 3 * sink] },
      body: { r: [2 * sink, 0, 0] },
      earL: { r: [12 * sink, 0, 0] },
      earR: { r: [12 * sink, 0, 0] },
      ...face.pose(sink > 0.4 ? 'shut' : 'open', sink > 0.4 ? 0 : blinks(u, [[0.9, 0.95]]) + sink * 1.5),
    }, bellSwing(18 * jolt, 6, u));
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

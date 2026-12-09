// Mufflo's rig: a round lamb that is almost all fleece, on four short pink legs; its head is turned to the viewer's left
// (the scad's head block, read here through headF), a pink face under a wool hood, floppy ears, a curled tail.
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, chain, ell, limb, pick } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { ellD, subFrame, unrot } from './lib/geo.mjs';
import { quadrupedClips } from './lib/quadruped.mjs';

const FACE = [0.98, 0.86, 0.79];
const BC = [0, 2, 16];
const BR = [17, 20, 13.3];
// the head block: translate(HC) rotate([0, 0, HT]) scale(HS), facing the viewer's left
const HC = [-1.5, -13, 27.5];
const HT = -40;
const HS = 1.2;
const headF = subFrame(HC, [0, 0, HT], HS);
const W = (p) => headF.world(p);
const TAIL = [[8, 16, 20], [9, 19, 23.6], [9, 18.8, 27], [9, 16.8, 28.2]];
// the hood's brim locks [angle, z] and crown lobes, as in the scad
const LOCKS = [[-84, 4.6], [-52, 5.0], [-22, 4.8], [6, 5.4], [34, 4.85], [62, 5.5], [90, 4.3]];
const CROWN = [[0, -5.2, 8.2], [0, -0.8, 9.0], [0, 3.6, 8.2], [0, 6.8, 6.0]];
const sind = (a) => Math.sin((a * Math.PI) / 180);
const cosd = (a) => Math.cos((a * Math.PI) / 180);

// eye() is turned a quarter about its view axis in the scad (wider than tall); the lid covers that too
const eyeL = { side: 'L', at: [5.75, -2.5, 1.25], size: 1.3, yaw: 70, flat: 0.55, frame: headF };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: FACE, lid: [1.3, 1.1, 1.0] });

const joints = [
  { name: 'root', at: [0, 2, 0] },
  { name: 'legFL', parent: 'root', at: [7, -9, 7] },
  { name: 'legFR', parent: 'root', at: [-7, -9, 7] },
  { name: 'legBL', parent: 'root', at: [7, 9, 7] },
  { name: 'legBR', parent: 'root', at: [-7, 9, 7] },
  { name: 'body', parent: 'root', at: [0, 2, 7] },
  { name: 'head', parent: 'body', at: W([0, 4, -4]), rot: [0, 0, HT] },
  { name: 'earL', parent: 'head', at: W([6.4, 2.6, 0.6]), rot: [0, 0, HT] },
  { name: 'earR', parent: 'head', at: W([-5.4, -4.6, 2.4]), rot: [0, 0, HT] },
  { name: 'tail1', parent: 'body', at: TAIL[0] },
  ...face.joints,
];

// a part inside the head block (numbers as written in the scad's head block)
const inHead = (test) => (c) => test(headF.local(c));
// an ear: translate(t) rotate(r) { petal(r0, [0, 0, 0], [90, 0, 0]) } inside the head block
const earT = (t, r) => inHead((c) => ellD(unrot([90, 0, 0], unrot(r, [c[0] - t[0], c[1] - t[1], c[2] - t[2]])), [4.6, 1.5, 0.8]));
const leg = (x, y) => any(limb([x, y, 7], [x, y, 1.5], 2.6, 2.4), ell([2.4, 2.5, 1.4], [x, y, 1.4]));
const parts = [
  ['legFL', leg(7, -9)], ['legFR', leg(-7, -9)], ['legBL', leg(7, 9)], ['legBR', leg(-7, 9)],
  ['body', any(ell(BR.map((r) => r * 1.06), BC), ell([13.5, 10, 11.5], [-3, -9, 15]))],
  ['head', inHead(any(ell([6, 7.2, 5.4], [0, -3, 0]), ell([6.6, 8.2, 4.8], [0, 0, 5.4]), ell([6.4, 6, 7], [0, 5.6, -2.4]),
    ell([7.2, 5.6, 7.4], [0, 3.8, 0.8]), ...LOCKS.map(([a, z]) => ell([2.6, 2.6, 1.7], [6 * sind(a), -7.5 * cosd(a), z])),
    ...CROWN.map((p) => ell([3.8, 3.4, 1.7], p)), ell([1.6, 1.6, 1.6], [0.9, -10, 0.7]),
    ell([2.6, 2, 1.4], [2.5, -9, -2.6]), ell([2, 2, 2], [6.6, -2.6, 1.3]), ell([2, 2, 2], [-6.6, -2.6, 1.3])))],
  ['earL', earT([9.4, 4.0, 0.5], [0, 12, 16])],
  ['earR', earT([-7.6, -7, 2.0], [0, 22, -140])],
  ...chain(['tail1'], TAIL, [2.8, 3.1, 2.8, 2.3]),
];

const assign = (c) => pick(c, parts);

const base = quadrupedClips({
  face, tail: ['tail1'], hipH: 5, stride: 18,
  add: {
    // the ears flop: they lag the head and swing down
    walk: (t, u) => ({ earL: { r: [0, 8 * osc(u, 2, 0.2), 0] }, earR: { r: [0, -8 * osc(u, 2, 0.2), 0] } }),
    celebrate: (t, u) => ({ earL: { r: [0, 14 * osc(u, 2, 0.2), 0] }, earR: { r: [0, -14 * osc(u, 2, 0.2), 0] } }),
  },
});

const clips = {
  ...base,
  // fidget: a boing: the fleece squashes down onto the legs and springs back up with a wobble
  idle_boing: {
    seconds: 1.6,
    pose: (t, u) => {
      const sq = K(u, [[0, 0], [0.2, 1], [0.32, -0.6], [0.46, 0.35], [0.6, -0.15], [0.75, 0]]);
      return merge({
        body: { s: [1 + 0.07 * sq, 1 + 0.07 * sq, 1 - 0.1 * sq] },
        head: { p: [0, 0, -1.2 * sq] },
        earL: { r: [0, -12 * sq, 0] },
        earR: { r: [0, 12 * sq, 0] },
        ...face.pose(sq > 0.5 ? 'happy' : 'open'),
      });
    },
  },
  // fidget: dozes off standing, head nodding lower and lower, then a startled blink awake
  idle_doze: {
    seconds: 3,
    pose: (t, u) => {
      const nod = K(u, [[0, 0], [0.3, 0.5], [0.4, 0.3], [0.7, 1], [0.76, 0]]);
      const sway = Math.sin(TAU * 2 * u) * win(u, 0.05, 0.7, 0.1);
      return merge({
        head: { r: [14 * nod, 0, 3 * sway] },
        body: { r: [0, 1.5 * sway, 0] },
        ...face.pose(nod > 0.4 && u < 0.72 ? 'shut' : 'open', blinks(u, [[0.8, 0.85], [0.87, 0.91]])),
      });
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

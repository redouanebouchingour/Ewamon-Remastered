// Mossling's rig: a sleepy little tortoise under a tall mossy shell (the body, moss, seedlings and plastron), a round
// head on a neck that can pull back into the shell, two leaf clusters on its cheeks as ears, four sprawling flipper
// legs with muddy pads and a little tail. Numbers are scad/mossling.scad's, less its ground shift (GROUND 2.2).
// The head is built turned 8 degrees (HY); its painted eyes sit symmetric in that frame (H below).
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { ell, limb, pick } from './lib/biped.mjs';
import { blinks, eyeKit } from './lib/face.mjs';
import { isAny, near, subFrame } from './lib/geo.mjs';
import { quadrupedClips } from './lib/quadruped.mjs';

const G = 2.2;
const down = (p) => [p[0], p[1], p[2] - G];
const SHELL = [[0.3, 0.43, 0.25], [0.2, 0.29, 0.22], [0.09, 0.12, 0.07], [0.7, 0.81, 0.44], [0.52, 0.45, 0.3],
  [0.18, 0.22, 0.15]];   // ... and the shell's dark underside
const LEAVES = [[0.45, 0.6, 0.27], [0.52, 0.61, 0.32]];   // leafC, moss: seedlings on the shell, the cheek leaves
const MUD = [[0.45, 0.36, 0.25], [0.33, 0.26, 0.17]];
const CREAM = [0.92, 0.88, 0.72];
const SKIN = [0.46, 0.59, 0.28];
const FACE = [[0.33, 0.44, 0.24], [0.55, 0.66, 0.34], [0.06, 0.07, 0.04], [0.45, 0.33, 0.2], [0.1, 0.08, 0.06]];

const HC = down([-1.1, -19, 16.6]);
const HR = [8.2, 6.8, 7];
const H = subFrame(HC, [0, 0, 8]);

// The painted eyes: the near one (L) and the far one (R) on the head at local (+-5.1, -5.05), lids flush (flat 0).
const face = eyeKit({
  eyes: [
    { side: 'L', at: [4.42, -4.17, 0.2], size: 2.3, yaw: 39.5, flat: 0, frame: H },
    { side: 'R', at: [-4.3, -4.25, 0], size: 2.0, yaw: -37.9, flat: 0, frame: H },
  ],
  skin: SKIN,
});

// Legs: shoulder, knee, foot pad (scad leg() calls).
const LEGS = {
  legFL: [[6, -9, 11], [12, -12.5, 8], [17, -15, 3.8]],
  legFR: [[-6, -9, 11], [-11.5, -11.5, 8], [-14.5, -13, 4]],
  legBL: [[12, 9, 11], [15.5, 10.5, 8], [17.5, 11, 4]],
  legBR: [[-12, 9, 11], [-15, 10.5, 8], [-16, 11.5, 4]],
};
const legT = ([S, Kn, F]) => (c) => Math.min(limb(down(S), down(Kn), 4.8, 5.8)(c), limb(down(Kn), down(F), 5.2, 5.6)(c));

const EAR_L = [4.8, -16.7, 14.7];   // the near cheek leaves' base, pp(HD - 1)
const EAR_R = [-7.35, -20.9, 15.2]; // the far ones, pp(HD + 1.5)

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...Object.entries(LEGS).map(([name, l]) => ({ name, parent: 'root', at: down(l[0]) })),
  { name: 'body', parent: 'root', at: [0, 2, 8.8] },
  { name: 'head', parent: 'body', at: down([-0.5, -8, 12]) },
  { name: 'earL', parent: 'head', at: EAR_L },
  { name: 'earR', parent: 'head', at: EAR_R },
  { name: 'tail1', parent: 'body', at: down([0, 23, 11]) },
  ...face.joints,
];

const parts = [
  ...Object.entries(LEGS).map(([name, l]) => [name, legT(l)]),
  ['head', (c) => Math.min(ell(HR, HC)(c), limb(down([-0.5, -8, 12]), down([-1, -16, 15.5]), 4.8, 5.4)(c))],
  ['tail1', limb(down([0, 23, 11]), down([0, 27, 9]), 1.5, 0.4)],
];
const legOf = (c) => `leg${c[1] < 0 ? 'F' : 'B'}${c[0] >= 0 ? 'L' : 'R'}`;

function assign(c, rgb) {
  if (isAny(rgb, SHELL, 0.02)) return 'body';
  if (isAny(rgb, LEAVES, 0.02)) {
    const dL = Math.hypot(...EAR_L.map((v, i) => c[i] - v));
    const dR = Math.hypot(...EAR_R.map((v, i) => c[i] - v));
    return Math.min(dL, dR) < 4.6 ? (dL < dR ? 'earL' : 'earR') : 'body';
  }
  if (isAny(rgb, MUD, 0.02)) return legOf(c);
  if (near(rgb, CREAM, 0.03)) return c[2] > 8 ? 'head' : legOf(c);   // the eyes' whites, the claws
  // the face paint, and the dark scale plates on the legs (skinDk is both): the nearest of head and legs
  if (isAny(rgb, FACE, 0.02)) { const j = pick(c, parts); return j === 'tail1' ? 'head' : j; }
  if (c[1] > 20 && Math.abs(c[0]) < 4) return 'tail1';
  return pick(c, parts);
}

const clips = quadrupedClips({ face, tail: ['tail1'], hipH: 8.8, stride: 10 });

// fidget: pulls its head into the shell for a nap, then peeks out again
clips.idle_tuck = {
  seconds: 3.4,
  pose: (t, u) => {
    const tuck = K(u, [[0, 0], [0.18, 1], [0.7, 1], [0.86, 0]]);
    const peek = win(u, 0.7, 0.8, 0.03);
    return merge({
      head: { p: [0, 5.5 * tuck, -1 * tuck], r: [-4 * peek, 0, 10 * peek] },
      earL: { r: [0, 0, 30 * tuck] },
      earR: { r: [0, 0, -30 * tuck] },
      body: { p: [0, 0, -0.4 * tuck] },
      ...face.pose(tuck > 0.3 ? 'shut' : 'open', blinks(u, [[0.9, 0.95]])),
    });
  },
};

// fidget: a slow, enormous yawn
clips.idle_yawn = {
  seconds: 2.6,
  pose: (t, u) => {
    const y = K(u, [[0, 0], [0.3, 1], [0.6, 1], [0.8, 0]]);
    return {
      head: { r: [-14 * y + 2 * osc(u, 2), 0, 0], s: [1, 1, 1 + 0.06 * y] },
      ...face.pose(y > 0.4 ? 'shut' : 'open', y * 2),
    };
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

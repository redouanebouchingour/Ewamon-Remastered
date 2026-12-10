// Blotkit's rig: a round ink-weasel kit on four stubby legs (the quadruped template), a big round head with round
// ears, and one thick tail standing up off the rump with a brush tip and a hanging ink drop. The tail links get a rest
// tilt so the template's wag (rz) swings the upright tail from side to side; the drop has its own joint and swings
// like a pendulum under the tip. Numbers are scad/blotkit.scad's (new model, 2026-12-10).
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, chain, ell, limb, pick } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { blobD, ellD, isAny, near } from './lib/geo.mjs';
import { legs, quadrupedClips } from './lib/quadruped.mjs';

export const FUR = [0.26, 0.27, 0.41];
const CREAM = [0.92, 0.87, 0.77];
const EAR_IN = [0.62, 0.47, 0.42];
const BRUSH = [0.19, 0.17, 0.23];
const INK = [0.1, 0.08, 0.14];

const HC = [0, -10, 30.5];
const HR = [13, 9.5, 9];
const CH = [[13.4, 8.5, 6], [0, -10.5, 26]];
const BODY = [[[10.5, 9, 8.2], [0, -2, 13]], [[10.8, 10, 8.4], [0, 11, 12.4]]];
const NECK = [[7.5, 6, 6], [0, -7, 21]];
const EAR = [9, -8.5, 37.4];
const FL = [[5.8, -5, 8], [5.8, -6, 2.6]];
const FOOT_F = [[3, 3.6, 1.9], [5.8, -6.8, 1.9]];
const HAUNCH = [[4.6, 6, 5.2], [6.8, 13.5, 8]];
const BL = [[6.4, 14.5, 6], [6.2, 14.9, 2.6]];
const FOOT_B = [[3, 3.6, 1.9], [6.2, 14.1, 1.9]];
const TAIL = [[0, 19, 14], [0, 22.5, 18], [0, 24, 23], [0, 24.2, 28], [0, 23.8, 31.5], [0, 25.4, 35], [0, 28.4, 37], [0, 30.6, 37.1], [0, 32.4, 36.1]];
const TAIL_R = [2.7, 3, 3.1, 3, 2.9, 3.1, 2.3, 1.3, 0.35];
const DROP = [0, 32.2, 35.9];
const tail = ['tail1', 'tail2', 'tail3', 'tail4'];

const eyeL = { side: 'L', at: [5.8, -17.8, 28.8], size: 3, yaw: 22, flat: 0.5 };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: FUR });

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legFL', parent: 'root', at: [5.8, -5, 8.5] },
  { name: 'legFR', parent: 'root', at: [-5.8, -5, 8.5] },
  { name: 'legBL', parent: 'root', at: [6.8, 13.5, 8.5] },
  { name: 'legBR', parent: 'root', at: [-6.8, 13.5, 8.5] },
  { name: 'body', parent: 'root', at: [0, 3, 7] },
  { name: 'head', parent: 'body', at: [0, -8, 22.5] },
  { name: 'earL', parent: 'head', at: [8.4, -8.5, 35.6] },
  { name: 'earR', parent: 'head', at: [-8.4, -8.5, 35.6] },
  // the tail stands up: a rest tilt turns each link's frame so its local +Y runs up the tail (rz then wags it)
  { name: 'tail1', parent: 'body', at: TAIL[0], rot: [62, 0, 0] },
  { name: 'tail2', parent: 'tail1', at: TAIL[2] },
  { name: 'tail3', parent: 'tail2', at: TAIL[4] },
  { name: 'tail4', parent: 'tail3', at: TAIL[6] },
  { name: 'drop', parent: 'tail4', at: DROP },
  ...face.joints,
];

const parts = [
  ['head', any(ell(HR, HC), ell(...CH))],
  ['body', (c) => Math.min(blobD(c, BODY), ellD(c, ...NECK))],
  ['legF*', any(limb(FL[0], FL[1], 3, 2.9), ell(...FOOT_F))],
  ['legB*', any(ell(...HAUNCH), limb(BL[0], BL[1], 3.1, 2.9), ell(...FOOT_B))],
  ...chain(['tail1', 'tail1', 'tail2', 'tail2', 'tail3', 'tail3', 'tail4', 'tail4'], TAIL, TAIL_R),
];

function assign(c, rgb) {
  const S = c[0] >= 0 ? 'L' : 'R';
  if (near(rgb, INK, 0.03) && c[2] < 35.6 && c[1] > 30) return 'drop';
  if (isAny(rgb, [BRUSH, INK], 0.03) && c[1] > 18) return c[1] > 27.5 ? 'tail4' : 'tail3';
  if (near(rgb, EAR_IN, 0.03) || (near(rgb, CREAM, 0.03) && c[2] > 33.5)) return `ear${S}`;
  if (c[2] > 34 && Math.abs(c[0]) > 6.5 && ellD(c, HR, HC) > 1.02) return `ear${S}`;
  if (!near(rgb, FUR, 0.03) && !near(rgb, CREAM, 0.03)) return 'head';   // eyes, seal, nose, mouth, dashes
  if (near(rgb, CREAM, 0.03)) {
    // the mask and cheek tufts are head; the bib and belly are body
    if (c[2] > 22.5 && c[1] < -6) return 'head';
    return 'body';
  }
  const j = pick(c, parts);
  if (j === 'body' && c[2] > 23 && c[1] < -5) return 'head';
  return j;
}

// the ink drop swings under the brush tip, lagging the tail
const drop = (u, cycles, amp) => ({ drop: { r: [amp * 0.5 * osc(u, cycles, 0.3), 0, -amp * osc(u, cycles, 0.2)] } });

const clips = {
  ...quadrupedClips({
    face, tail, hipH: 7, stride: 18,
    add: {
      idle: (t, u) => drop(u, 2, 8),
      walk: (t, u) => drop(u, 2, 14),
      idle_sniff: (t, u) => drop(u, 2, 6),
      idle_shake: (t, u) => drop(u, 7, 24 * win(u, 0.1, 0.8, 0.06)),
      idle_wag: (t, u) => drop(u, 8, 18),
      lunge: (t, u) => drop(u, 1, 20),
      hurt: (t, u) => drop(u, 2, 22),
      celebrate: (t, u) => drop(u, 4, 20),
      faint: (t, u) => drop(u, 1, 10),
    },
  }),

  // fidget: it dabs the brush tip down behind itself and writes a little blot, looks back at it, pleased ^ ^
  idle_blot: {
    seconds: 2.8,
    pose: (t, u) => {
      const dab = K(u, [[0, 0], [0.18, 1], [0.32, 1], [0.38, 0.7], [0.44, 1], [0.5, 0.7], [0.56, 1], [0.7, 1], [0.86, 0]]);
      const look = K(u, [[0, 0], [0.1, 1], [0.72, 1], [0.86, 0.3], [1, 0]]);
      const proud = win(u, 0.6, 0.92, 0.05);
      return merge({
        body: { r: [-2 * dab, 0, 0] },
        head: { r: [-6 * look, 0, 34 * look * (1 - proud) + 8 * proud] },
        tail1: { r: [-38 * dab, 0, 0] },
        tail2: { r: [-24 * dab, 0, 0] },
        tail3: { r: [30 * dab, 0, 0] },
        tail4: { r: [24 * dab, 0, 0] },
        drop: { s: 1 - 0.9 * win(u, 0.3, 0.86, 0.04) },
        earL: { r: [-10 * proud, 0, 0] },
        earR: { r: [-10 * proud, 0, 0] },
        ...face.pose(proud > 0.4 ? 'happy' : 'open', blinks(u, [[0.12, 0.17]])),
      });
    },
  },

  // fidget: a big round-eyed head tilt, one way then the other, the ears swivelling
  idle_tilt: {
    seconds: 2.4,
    pose: (t, u) => {
      const tilt = K(u, [[0, 0], [0.15, 1], [0.45, 1], [0.6, -1], [0.85, -1], [1, 0]]);
      return merge({
        head: { r: [-3 * Math.abs(tilt), 18 * tilt, 6 * tilt] },
        earL: { r: [0, 0, 10 * tilt] },
        earR: { r: [0, 0, 10 * tilt] },
        ...legs({ r: [-6 * Math.max(0, tilt), 0, 0] }, { r: [0, 0, 0] }, { r: [-6 * Math.max(0, -tilt), 0, 0] }, { r: [0, 0, 0] }),
        ...face.pose('open', blinks(u, [[0.5, 0.55]])),
      }, drop(u, 2, 10), { tail1: { r: [0, 0, 6 * osc(u, 2)] } });
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

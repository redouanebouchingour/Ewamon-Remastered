// Glimfin's rig: a round anglerfish pup on little feet (the body is its head, its face turned 15 deg to the viewer
// as drawn), a near fin low by the tail and a far fin sticking out, a two-spike crest, a three-pronged tail fan and an
// angler stalk arching forward to a glowing lure. Numbers are scad/glimfin.scad's.
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, ell, inFrame, limb, pick, plate, ppFrame } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { fishClips } from './lib/fish.mjs';
import { chainHit, near, rot, subFrame } from './lib/geo.mjs';

const LURE_C = [0.96, 0.8, 0.28];
const LURE_HI = [1, 0.98, 0.9];

// the body block: translate(C) rotate([0, 0, 15])
const C = [0, -8, 15.8];
const FISH = subFrame(C, [0, 0, 15]);
// a picture-plane point (sheet x, depth, z) in the scad frame
const ppAt = (sx, z, d) => { const q = rot([0, 0, 30], [sx, d, 0]); return [q[0], q[1], z]; };

const STALK_SHEET = [[-1.8, 29.5], [-2.3, 32.5], [-3.8, 35.6], [-6.3, 38], [-9.5, 39.3], [-12.8, 39.2], [-15.5, 37.6], [-17.6, 35.6], [-19.4, 33.6]];
const STALK = STALK_SHEET.map(([sx, z], i) => ppAt(sx, z, -6 - (6 * i) / (STALK_SHEET.length - 1)));
const STALK_R = STALK.map((_, i) => 1.05 - 0.02 * i);
const lure = ['lure1', 'lure2', 'lure3'];
const LURE_AT = [STALK[0], STALK[4], STALK[7]];

const eyeL = { side: 'L', at: [6.5, -11, 3.5], size: 4.1, yaw: 30, flat: 0.36, frame: FISH };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], parent: 'body', skin: [0.27, 0.8, 0.84] });

const CREST = [[-1.5, 27], [-0.5, 30], [1.5, 32.5], [4.5, 35], [8, 36.6], [11.6, 37.3], [12, 36], [10.5, 33.5], [8.6, 31.4], [11, 30.4], [14, 29], [14.2, 27.8], [12, 26.5], [9.5, 24.5], [7.5, 22], [3, 23]];
const TAIL = [[10, 21.5], [14.5, 23.5], [18, 25.2], [21.5, 26.3], [23.9, 26.1], [24.4, 24.4], [22.5, 21.8], [20, 20.2], [23, 19.9], [25.7, 18.9], [26, 17.2], [24.5, 15.8], [21.2, 15.3], [20.4, 14.4], [22.4, 12], [22.9, 9.8], [21.5, 8.2], [19.5, 9], [17, 11.5], [14, 13], [10, 14]];
const FAR_FIN = [[-17.5, 22], [-21, 22.7], [-25, 22.6], [-26.2, 21.5], [-25.6, 19.5], [-26.4, 17.8], [-26.3, 13.5], [-24.5, 12.3], [-22, 11.8], [-19.5, 11.5], [-17, 12.8], [-16.5, 15]];
const NEAR_FIN = [[8.3, 16.2], [10.5, 16.4], [13.5, 16.2], [16.5, 15.8], [18.3, 14.6], [18.4, 12.4], [17, 11], [16.8, 8.2], [15.2, 8], [13.5, 9.5], [11.5, 9], [9.5, 10.5], [8.3, 12.5]];
const FOOT = [8.5, -3, 2 - C[2]];
const foot = (k) => inFrame(subFrame(FISH.world([k * FOOT[0], FOOT[1], FOOT[2]]), [0, 0, 15 + k * 50]), ell([2.8, 4.8, 2]));

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [...FISH.world([FOOT[0], FOOT[1], 0]).slice(0, 2), 3] },
  { name: 'legR', parent: 'root', at: [...FISH.world([-FOOT[0], FOOT[1], 0]).slice(0, 2), 3] },
  { name: 'body', parent: 'root', at: [C[0], C[1], 6] },
  { name: 'finL', parent: 'body', at: ppAt(8.5, 13, -8) },
  { name: 'finR', parent: 'body', at: ppAt(-17, 17, -3) },
  { name: 'dorsal1', parent: 'body', at: ppAt(3, 26.5, -4) },
  { name: 'tail1', parent: 'body', at: [2, 3, 16.5] },
  { name: 'tail2', parent: 'tail1', at: [10, 7, 16.5] },
  ...lure.map((name, i) => ({ name, parent: i === 0 ? 'body' : lure[i - 1], at: LURE_AT[i] })),
  ...face.joints,
];

const parts = [
  ['legL', foot(1)],
  ['legR', foot(-1)],
  ['body', inFrame(FISH, ell([14.5, 14, 14]))],
  ['finL', plate(NEAR_FIN, 1.6, ppFrame(-8))],
  ['finR', plate(FAR_FIN, 1.4, ppFrame(-3))],
  ['dorsal1', plate(CREST, 1.8, ppFrame(-4))],
  ['tail1', limb([2, 3, 16.5], [10, 7, 16.5], 3.6, 2.4)],
  ['tail2', plate(TAIL, 1.6, ppFrame(1))],
];

function assign(c, rgb) {
  if (near(rgb, LURE_C, 0.06) || near(rgb, LURE_HI, 0.06)) return 'lure3';
  const h = chainHit(c, STALK, STALK_R);
  if (h.d < 1.3) return lure[h.i < 4 ? 0 : h.i < 7 ? 1 : 2];
  return pick(c, parts);
}

const clips = fishClips({
  face, tail: ['tail1', 'tail2'], dorsal: ['dorsal1'], lure, sweep: 12,
});

// fidget: spots something, the lure lights up bobbing, then it giggles (the whole body shakes, ^ ^)
clips.idle_giggle = {
  seconds: 1.8,
  pose: (t, u) => {
    const on = win(u, 0.1, 0.85, 0.08);
    const sh = osc(u, 12) * on;
    return merge({
      body: { r: [-4 * on, 3 * sh, 0], s: [1, 1, 1 + 0.03 * Math.abs(sh)] },
      ...face.pose(on > 0.4 ? 'happy' : 'open', blinks(u, [[0.9, 0.95]])),
      ...Object.fromEntries(['finL', 'finR'].map((n, i) => [n, { r: [0, (i ? 1 : -1) * 18 * on * (osc(u, 6) * 0.5 + 0.5), 0] }])),
      lure3: { r: [0, 0, 20 * osc(u, 4) * on], s: 1 + 0.2 * K(u, [[0, 0], [0.2, 1], [0.7, 1], [0.85, 0]]) },
    }, { tail1: { r: [0, 0, 14 * osc(u, 6) * on] } });
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

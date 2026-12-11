// Glimfin's rig: a round anglerfish pup on little feet, built along Y facing -Y: a big round head running back into a
// tapering body (body), the narrow tail root (tail1) and a three-pronged upright tail fan (tail2), a rayed pectoral
// fin on each flank (finL / finR), two swept-back dorsal spikes (dorsal1, dorsal2) and an angler stalk arching forward
// over the face to a glowing lure (lure1..3). Numbers are scad/glimfin.scad's.
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, ell, inFrame, limb, pair, pick } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { fishClips } from './lib/fish.mjs';
import { chainHit, near, subFrame } from './lib/geo.mjs';

const LURE_C = [0.96, 0.8, 0.28];
const LURE_HI = [1, 0.98, 0.9];

const HEAD = [[12.2, 11, 12.8], [0, -6, 15.2]];
const TRUNK = [[9.8, 10, 10.6], [0, 6, 15.8]];
const ROOT = [[3.6, 3.4, 5], [0, 16, 16.6]];

const STALK = [[0, -10.5, 26.5], [0, -10.4, 31.5], [0, -11.8, 35.6], [0, -14.6, 38.4], [0, -18.2, 39.2], [0, -21.4, 38], [0, -23.4, 35.8], [0, -24.2, 34.2]];
const STALK_R = STALK.map((_, i) => 1.05 - 0.03 * i);
const lure = ['lure1', 'lure2', 'lure3'];
const LURE_AT = [STALK[0], STALK[3], STALK[6]];

const eyeL = { side: 'L', at: [5.6, -15.1, 18.6], size: 3.7, yaw: 22, flat: 0.36 };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], parent: 'body', skin: [0.27, 0.8, 0.84] });

// the dorsal spikes: root, mid, tip
const D1 = [[0, -2.5, 25.4], [0, 4.6, 30.4], [0, 11.0, 35.0]];
const D2 = [[0, 8.0, 23.2], [0, 13.2, 26.2], [0, 18.6, 28.6]];
// the tail fan: the root and three prongs (inner point, tip)
const TROOT = [0, 17.2, 16.8];
const PRONGS = [[[0, 24.2, 24.4], [0, 30.4, 31.6]], [[0, 27.2, 17.6], [0, 35.4, 18.2]], [[0, 23.8, 10.4], [0, 29.8, 5.8]]];
// the left pectoral fin's frame (translate(FIN) rotate([0, -6, 24])): the root at its origin, reaching along +X
const FIN = [9.4, -1.5, 14.4];
const FIN_FRAME = subFrame(FIN, [0, -6, 24]);
const FIN_RAYS = [[10.2, 44], [12.4, 14], [11.6, -16], [9.2, -44]];
const rayTip = ([l, a]) => [l * Math.cos((a * Math.PI) / 180), 0, l * Math.sin((a * Math.PI) / 180)];
// the left foot: translate([5.6, -8, 1.9]) rotate([0, 0, -25]) scale([2.6, 4.4, 1.9])
const FOOT = [5.6, -8, 1.9];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...pair('leg*', 'root', [FOOT[0], FOOT[1], 3]),
  { name: 'body', parent: 'root', at: [0, -2, 8] },
  ...pair('fin*', 'body', FIN),
  { name: 'dorsal1', parent: 'body', at: D1[0] },
  { name: 'dorsal2', parent: 'body', at: D2[0] },
  { name: 'tail1', parent: 'body', at: [0, 12, 16.4] },
  { name: 'tail2', parent: 'tail1', at: TROOT },
  ...lure.map((name, i) => ({ name, parent: i === 0 ? 'body' : lure[i - 1], at: LURE_AT[i] })),
  ...face.joints,
];

const parts = [
  ['leg*', inFrame(subFrame(FOOT, [0, 0, -25]), ell([2.6, 4.4, 1.9]))],
  ['body', any(ell(HEAD[0], HEAD[1]), ell(TRUNK[0], TRUNK[1]))],
  ['tail1', ell(ROOT[0], ROOT[1])],
  ['tail2', any(...PRONGS.flatMap(([m, t]) => [limb(TROOT, m, 2.6, 2.0), limb(m, t, 2.0, 0.6)]))],
  ['dorsal1', any(limb(D1[0], D1[1], 2.4, 2.2), limb(D1[1], D1[2], 2.2, 0.5))],
  ['dorsal2', any(limb(D2[0], D2[1], 2.2, 1.9), limb(D2[1], D2[2], 1.9, 0.5))],
  ['fin*', inFrame(FIN_FRAME, any(...FIN_RAYS.map((r) => limb([0, 0, 0], rayTip(r), 2.0, 0.8))))],
];

function assign(c, rgb) {
  if (near(rgb, LURE_C, 0.06) || near(rgb, LURE_HI, 0.06)) return 'lure3';
  const h = chainHit(c, STALK, STALK_R);
  if (h.d < 1.3) return lure[h.i < 3 ? 0 : h.i < 6 ? 1 : 2];
  const j = pick(c, parts);
  // the hull's narrow back end, behind the trunk, is the tail root
  return j === 'body' && c[1] > 11.5 ? 'tail1' : j;
}

const clips = fishClips({
  face, tail: ['tail1', 'tail2'], dorsal: ['dorsal1', 'dorsal2'], lure, sweep: 12,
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

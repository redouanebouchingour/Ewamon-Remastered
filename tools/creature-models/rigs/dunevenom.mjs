// Dunevenom's rig: Scorpit grown up, on two pairs of thick banded legs crouched low. The face is its own block turned 27 deg
// to look at the viewer (the head joint, read through the same turn), the carapace and banded abdomen, two heavy C
// pincers as the claws (the low moving finger its own pinch joint), and an eight-link tail arching over to the venom
// bulb (the insect template's stinger). Numbers are scad/dunevenom.scad's (the sprite-match model, 2026-12).
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, ell, limb } from './lib/biped.mjs';
import { eyeKit, mirrorEye } from './lib/face.mjs';
import { chainHit, ellD, fold, side, subFrame } from './lib/geo.mjs';
import { insectClips } from './lib/insect.mjs';

const GOLD = [0.92, 0.71, 0.32];
const SPINE = [[0.5, 4.2, 15.6], [1.2, 7.4, 16.6], [2, 10.4, 17.9], [2.5, 13, 19.6]];
const SEG_R = [[6.6, 3.6, 5.6], [6.0, 3.4, 5.2], [5.2, 3.2, 4.7], [4.3, 3.0, 4.1]];

// the head block: translate(HEAD_T) rotate([0, 0, 27]) headLocal()
const HF = subFrame([1.5, -7.5, 14.6], [0, 0, 27]);
const eyeL = { side: 'L', at: [4.0, -5.1, 1.2], size: 1.85, yaw: 16, flat: 0.5, frame: HF };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], parent: 'head', skin: GOLD });
const headTest = (c) => {
  const q = HF.local(c);
  const f = [Math.abs(q[0]), q[1], q[2]];
  return Math.min(ell([6.0, 4.5, 5.2], [0, -1.5, -0.5])(q), ell([4.6, 3.6, 3], [0, -2.6, -2.8])(q),
    ell([2.4, 1.6, 2.6], [4.0, -5.1, 1.2])(f), ell([2.9, 1.1, 0.8], [2.4, -5.5, 3.1])(f),
    limb([3.4, -4.4, -3.4], [3.7, -5.4, -5.8], 1.15, 0.8)(f), limb([3.7, -5.4, -5.8], [2.8, -5.6, -7.8], 0.8, 0.25)(f),
    limb([1.3, -5.4, -3.8], [1.1, -6.0, -6.6], 0.6, 0.45)(f));
};

// legs (mirror_x): [hip, knee, ankle, foot]
const LEGS = [[[5.6, -1.2, 12.6], [12.6, -3.0, 14.6], [17.4, -5.0, 6.4], [19.6, -6.2, 0.6]],
  [[5.6, 5.0, 12.8], [11.4, 8.2, 14.2], [15.4, 11.2, 6.2], [16.8, 12.8, 0.6]]];
const LEG_R = [2.8, 2.7, 2.3, 0.9];
const legT = (i) => {
  const [h, k, a, f] = LEGS[i];
  return any(limb(h, k, LEG_R[0], LEG_R[1]), limb(k, a, LEG_R[1], LEG_R[2]), limb(a, f, LEG_R[2], LEG_R[3]));
};

// the claws (mirror_x): arm, palm, the fixed finger and the venom ride the claw; the low moving finger is the pinch
const SHO = [6.5, -6.5, 12.5];
const ELB = [11.5, -7.8, 15.6];
const PALM = [17.0, -10.0, 8.2];
const FIX = [[15.4, -11.4, 10.6], [12.5, -12.6, 10.9], [9.8, -13.4, 9.0], [8.8, -13.8, 6.2], [9.2, -13.6, 4.2]];
const FIX_R = [2.6, 2.4, 2.0, 1.3, 0.35];
const MOV = [[15.4, -11.2, 5.4], [12.8, -12.4, 3.6], [10.6, -13.2, 2.0], [9.7, -13.4, 1.0]];
const MOV_R = [2.3, 1.9, 1.2, 0.35];
const chainT = (P, R) => any(...P.slice(1).map((q, i) => limb(P[i], q, R[i], R[i + 1])));
const clawT = any(limb(SHO, ELB, 2.1), limb(ELB, PALM, 2.1, 2.4), ell([3.5, 3.5, 4.0], PALM), chainT(FIX, FIX_R),
  ell([2.4, 1.2, 1.8], [12.6, -12.4, 6.6]), ell([1.3, 1.0, 1.5], [10.6, -13.1, 3.8]),
  limb(FIX[4], [9.2, -13.6, 0.4], 0.8));
const pinchT = any(chainT(MOV, MOV_R), limb(MOV[3], [9.9, -13.4, 0.2], 0.6));

// the tail's plane (scad tp())
const tp = (sx, sz) => { const a = (8.7 - sx) / 0.61; return [2.5 - 0.13 * a, 13 - 0.99 * a, sz - 1.7 + 0.135 * a]; };
const TAIL = [[8.4, 21.6], [10.6, 26], [12.2, 30.2], [12.6, 33.8], [11.4, 36.4], [8.8, 37.4], [5.6, 37.2], [2.8, 35.8], [1.0, 33.8]].map(([x, z]) => tp(x, z));
const TAIL_R = [3.3, 3.4, 3.5, 3.5, 3.4, 3.3, 3.1, 2.9, 2.6];
const BULB = tp(-0.2, 31.2);
const tail = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6', 'tail7', 'tail8'];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...[0, 1].flatMap((i) => [
    { name: `leg${i + 1}L`, parent: 'root', at: LEGS[i][0] },
    { name: `leg${i + 1}R`, parent: 'root', at: [-LEGS[i][0][0], LEGS[i][0][1], LEGS[i][0][2]] },
  ]),
  { name: 'body', parent: 'root', at: [0, -2, 9] },
  { name: 'head', parent: 'body', at: [0.6, -5.5, 13.5] },
  { name: 'abdomen', parent: 'body', at: [0.4, 2.2, 15] },
  { name: 'clawL', parent: 'body', at: SHO },
  { name: 'clawR', parent: 'body', at: [-SHO[0], SHO[1], SHO[2]] },
  { name: 'pinchL', parent: 'clawL', at: MOV[0] },
  { name: 'pinchR', parent: 'clawR', at: [-MOV[0][0], MOV[0][1], MOV[0][2]] },
  ...tail.map((name, i) => ({ name, parent: i === 0 ? 'abdomen' : tail[i - 1], at: TAIL[i] })),
  ...face.joints,
];

const parts = [
  ['head', headTest],
  ['body', any(ell([7.8, 8.5, 6.2], [0, -2.5, 15.5]), limb([0, -6.2, 20.2], [0, -7.6, 24.2], 1.5, 0.25))],
  ['abdomen', any(...SPINE.map((p, i) => ell(SEG_R[i], p)))],
  ...[0, 1].map((i) => [`leg${i + 1}*`, legT(i)]),
  ['claw*', clawT],
  ['pinch*', pinchT],
];

function assign(c) {
  // the bulb, its lime crown and the drip ride the last tail link
  if (ellD(c, [4.9, 4.9, 5.6], [BULB[0], BULB[1], BULB[2] - 0.8]) < 1
    || limb(BULB, [BULB[0], BULB[1], BULB[2] - 8.8], 1.3)(c) < 1) return 'tail8';
  // the nearest body part (sided parts tested folded onto +X), unless a tail link is nearer
  let own = null;
  let ownD = Infinity;
  for (const [n, test] of parts) {
    const sided = n.endsWith('*');
    const d = test(sided ? fold(c) : c);
    if (d < ownD) { ownD = d; own = sided ? `${n.slice(0, -1)}${side(c)}` : n; }
  }
  const t = chainHit(c, TAIL, TAIL_R);
  if (t.d < ownD && t.d < 1.3) return tail[t.i];
  return own;
}

const clips = insectClips({ face, legs: 2, tail, stinger: true, stride: 12, lift: 12 });

// fidget: raises both pincers high and clacks them together over its head, the tail swaying like a cobra
clips.idle_clack = {
  seconds: 2.4,
  pose: (t, u) => {
    const up = K(u, [[0, 0], [0.2, 1], [0.7, 1], [0.85, 0]]);
    const clack = Math.max(0, osc(u, 4)) * win(u, 0.25, 0.68, 0.04);
    return merge({
      ...face.pose('open', clack > 0.8 ? 0.6 : 0),
      body: { r: [-4 * up, 0, 0] },
      head: { r: [-6 * up, 0, 0] },
      clawL: { r: [-28 * up, -10 * up, -10 * clack] },
      clawR: { r: [-28 * up, 10 * up, 10 * clack] },
    }, Object.fromEntries(tail.map((n, i) => [n, { r: [0, 0, 4 * osc(u, 2, -0.1 * i) * (1 + 0.15 * i)] }])));
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

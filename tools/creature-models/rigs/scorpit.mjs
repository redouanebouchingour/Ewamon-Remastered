// Scorpit's rig: a small scorpion on four pairs of crystal-tipped stumps, the round head shell carrying the big slanted
// eyes, the gem and the horn, the thorax and a swinging abdomen, two unlike pincers (the right one reaching forward, the
// left one held low by the cheek) and a seven-link tail arching over to the venom bulb (the insect template's
// stinger). Numbers are scad/scorpit.scad's (the sprite-match model, 2026-12).
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, ell, limb, pick } from './lib/biped.mjs';
import { eyeKit } from './lib/face.mjs';
import { chainHit, ellD, isAny, subFrame } from './lib/geo.mjs';
import { insectClips } from './lib/insect.mjs';

const VENOM = [0.75, 0.95, 0.28];
const H = [0, -8, 13.4];
const SPINE = [[0.5, 3.4, 11], [2, 7.5, 10.7], [4.2, 11.3, 10.3], [6.4, 14.2, 9.9]];
const SEG_R = [[6.0, 4.4, 5.5], [5.5, 4.0, 5.2], [4.9, 3.7, 4.8], [4.3, 3.4, 4.4]];
const BACKC = [[0, -1.5, 15.6], [1.0, 3.6, 14.9], [2.4, 7.6, 14.4], [4.4, 11.4, 13.6]];
const crystalUp = (b) => limb(b, [b[0], b[1] - 1.2, b[2] + 3.4], 1.55, 0.3);
// [hip, foot] per leg: left 1..4, then right 1..4
const LEGS = [
  [[4.2, -9.5, 8], [8.6, -11, 0]], [[4.6, -3, 7.5], [9.2, -3.5, 0]], [[5.5, 4.5, 7.5], [10, 4.5, 0]], [[8, 10.5, 7.2], [11.6, 11.5, 0]],
  [[-4.2, -9.5, 8], [-8.6, -11, 0]], [[-4.6, -3, 7.5], [-9.2, -3.5, 0]], [[-3.5, 4.5, 7.5], [-7.6, 4, 0]], [[0, 10.5, 7.2], [-4.6, 11, 0]],
];
const legName = (k) => `leg${(k % 4) + 1}${k < 4 ? 'L' : 'R'}`;
const knee = ([hip, foot]) => [foot[0] * 0.84 + hip[0] * 0.16, foot[1], 3.9];

// the tail's plane (scad tp()): a sheet reading (sx, sz) to the scad point
const tp = (sx, sz) => { const a = (13.3 - sx) / 0.735; return [7 - 0.297 * a, 14.5 - 0.955 * a, sz - 1.54 + 0.115 * a]; };
const TAIL = [[12.8, 10.6], [14.9, 15.2], [16.5, 20.2], [17.1, 25.2], [16.7, 29.8], [15.0, 33.6], [12.4, 36.0], [9.4, 36.4]].map(([x, z]) => tp(x, z));
const TAIL_R = [3.0, 3.1, 3.3, 3.5, 3.7, 3.8, 3.6, 3.3];
const BULB = tp(6.2, 30.6);
const tail = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6', 'tail7'];

// the pincers: translate(P) rotate([0, 0, 30]) scale(k) { fingers in the claw's plane, x along the sheet, z up }
const FAR = subFrame([-8, -14.6, 10.2], [0, 0, 30], 1.12);
const NEAR = subFrame([8.8, -7.4, 7.6], [0, 0, 30], 1.25);
const fin = (pts, rs) => any(...pts.slice(1).map((p, i) => limb([pts[i][0], 0, pts[i][1]], [p[0], 0, p[1]], rs[i], rs[i + 1])));
const farClaw = (c) => any(
  fin([[0.2, 0], [0.5, 2.5], [0.1, 5], [-1.2, 7.5], [-2.8, 9.2], [-4.5, 10.0]], [2.3, 2.2, 2.0, 1.6, 1.0, 0.35]),
  fin([[-0.8, -0.2], [-3.4, 0.5], [-5.3, 2.3], [-6.5, 4.4]], [1.7, 1.3, 0.95, 0.3]),
)(FAR.local(c));
const nearClaw = (c) => any(
  fin([[0, 0], [0, 1.4], [0.8, 3.1], [2.6, 3.9], [4.6, 4], [6.3, 3.6]], [2.0, 1.8, 1.6, 1.3, 1.0, 0.4]),
  fin([[0, 0], [0, -1.2], [1.4, -2.6], [3.6, -3], [5.6, -2.6]], [2.0, 1.8, 1.5, 1.1, 0.4]),
  ell([2.7, 0.7, 2.3], [2.6, 0.5, 0.3]),
)(NEAR.local(c));

// the eyes: mirror_x() translate(EYE) rotate(EYE_ROT) scale([1, 1, 1.35]) eye([0, 0, 0], 2.15, flat = 0.5)
const eyeAt = (k) => ({ side: k > 0 ? 'L' : 'R', at: [0, 0, 0], size: 2.15, flat: 0.5,
  frame: subFrame([4.6 * k, -12.7, 12.2], [0, 22 * k, 42 * k], [1, 1, 1.35]) });
const face = eyeKit({ eyes: [eyeAt(1), eyeAt(-1)], parent: 'head', skin: [0.85, 0.68, 0.35], lid: [1.2, 1.05, 1.6] });

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...LEGS.map((l, k) => ({ name: legName(k), parent: 'root', at: l[0] })),
  { name: 'body', parent: 'root', at: [0, -1.5, 6] },
  { name: 'head', parent: 'body', at: [0, -5.5, 11] },
  { name: 'abdomen', parent: 'body', at: [0.4, 2.6, 10.5] },
  { name: 'clawL', parent: 'body', at: [4.8, -3, 9] },
  { name: 'clawR', parent: 'body', at: [-4.8, -3, 9.5] },
  ...tail.map((name, i) => ({ name, parent: i === 0 ? 'abdomen' : tail[i - 1], at: TAIL[i] })),
  ...face.joints,
];

const parts = [
  ['head', any(ell([7.4, 6.8, 6.4], H), ell([4.2, 4.4, 3.8], [H[0], H[1] - 0.5, H[2] + 3]),
    ell([3.1, 1.6, 3.6], [4.6, -12.7, 12.2]), ell([3.1, 1.6, 3.6], [-4.6, -12.7, 12.2]),
    limb([0, -13.6, 15.6], [0, -15.6, 16.1], 1.75, 0.3), limb([0, -8.4, 18.6], [0, -10, 22], 1.35, 0.3))],
  ['body', any(ell([6.4, 6.4, 5.6], [0, -1.2, 11.2]), crystalUp(BACKC[0]))],
  ['abdomen', any(...SPINE.map((p, i) => ell(SEG_R[i], p)), ...BACKC.slice(1).map(crystalUp))],
  ...LEGS.map((l, k) => [legName(k), any(limb(l[0], knee(l), 1.8, 1.5), limb([knee(l)[0], knee(l)[1], 4.3], l[1], 1.75, 0.3))]),
  ['clawL', any(limb([4.8, -3, 9], [7.6, -4.6, 7.2], 1.8, 1.6), limb([7.6, -4.6, 7.2], [8.5, -6.4, 7.2], 1.6, 1.8), nearClaw)],
  ['clawR', any(limb([-4.8, -3, 9.5], [-7.2, -7.5, 8.2], 1.9, 1.7), limb([-7.2, -7.5, 8.2], [-7.4, -10.6, 9.4], 1.7, 2.0), farClaw)],
];

function assign(c, rgb) {
  // the bulb and its venom ride the last tail link
  if (isAny(rgb, [VENOM], 0.05) || ellD(c, [6.3, 6.3, 6.3], BULB) < 1.05) return 'tail7';
  const t = chainHit(c, TAIL, TAIL_R);
  if (t.d < 1.15) {
    const own = pick(c, parts);
    const d = own ? parts.find(([n]) => n === own)[1](c) : Infinity;
    if (t.d < d) return tail[t.i];
  }
  return pick(c, parts);
}

const clips = insectClips({ face, legs: 4, tail, stinger: true, stride: 12, lift: 12 });

// fidget: snaps both pincers twice and waggles the bulb, pleased with itself
clips.idle_snap = {
  seconds: 2,
  pose: (t, u) => {
    const snap = Math.max(0, Math.sin(Math.PI * 2 * 2 * ((u - 0.1) / 0.5))) * win(u, 0.1, 0.6, 0.03);
    const wag = osc(u, 3) * win(u, 0.55, 0.95, 0.08);
    return merge({
      ...face.pose(snap > 0.5 ? 'happy' : 'open'),
      clawL: { r: [-14 * snap, -10 * snap, -12 * snap] },
      clawR: { r: [-14 * snap, 10 * snap, 12 * snap] },
      head: { r: [0, -6 * snap, 0] },
      body: { r: [-3 * K(u, [[0, 0], [0.2, 1], [0.6, 1], [0.8, 0]]), 0, 0] },
    }, Object.fromEntries(tail.map((n, i) => [n, { r: [0, 0, 5 * wag * (1 + 0.2 * i)] }])));
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

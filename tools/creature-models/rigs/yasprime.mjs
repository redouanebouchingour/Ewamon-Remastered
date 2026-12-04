// Yasprime's rig: Yaschamp's (the same body() numbers, its own head frame) plus the champion's kit. The cape (the roll
// round the neck, the end blowing over the near shoulder and the two halves hanging at the sides) is one joint, cape1,
// that trails and sways; the red headband tails go with `band`, the arm bands with the arms, the gold cuffs and Y
// medallions with the gloves, the belt and chain with the body, the boots with the legs. Numbers are
// scad/yasprime.scad's.
import { rigDef } from './lib/anim.mjs';
import { ell, limb } from './lib/biped.mjs';
import { capD, fold, isAny, unrot } from './lib/geo.mjs';
import { clipsFor, yas } from './yaschamp.mjs';

const FUR = [0.38, 0.27, 0.15];
const GLOVE = [0.74, 0.15, 0.16];
const STAR = [0.1, 0.4, 0.15];
const GOLD = [0.86, 0.68, 0.32];
// the cape's colours: only these can go to cape1 (its shell test also passes through the forearms' space)
const CAPEY = [[0.55, 0.12, 0.12], [0.65, 0.2, 0.19], [0.32, 0.04, 0.07], GOLD, [0.6, 0.42, 0.14]];
const plain = (list) => list.filter(([n]) => n !== 'cape1');

const Y = yas({ HP: [-2.3, -2.6, 32.4], HR: [10, 0, -28], HS: 1.6, L: 8.4, EAR: [-14, 18, 0], earH: 4.6, earR: 1.35, eyeSize: 1, skin: FUR });
const joints = [...Y.joints, { name: 'cape1', parent: 'body', at: [0, 2.5, 28.3] }];

const mx = (test) => (c) => test(fold(c));
// lib.scad-style ribbon(pts, hs, th): capsules through pts, flattened to th × the half-height across
const ribbon = (pts, hs, th) => (c) => {
  const s = (p) => [p[0] / th, p[1] / th, p[2]];
  const q = s(c);
  return Math.min(...pts.slice(1).map((p, i) => capD(q, s(pts[i]), s(p), hs[i], hs[i + 1])));
};
// the cape halves: a conical shell (0.7 thick, inside r) round [0, 3.5], r 20.5 at z 4 to r 12.5 at z 27, 50 to 140 degrees from -Y
const capeR = (z) => 20.5 - ((z - 4) * 8) / 23;
const shell = (c) => {
  const a = (Math.atan2(Math.abs(c[0]), -(c[1] - 3.5)) * 180) / Math.PI;
  if (c[2] < 2.4 || c[2] > 27.6 || a < 50 || a > 140) return Infinity;
  return 1 + Math.max(0, Math.abs(Math.hypot(c[0], c[1] - 3.5) - capeR(Math.max(4, c[2])) + 0.35) - 0.35) / 0.5;
};
// a fold down the cape: from the hem at angle a to the shoulders at a + 15
const D = Math.PI / 180;
const fold2 = (a) => limb([20.6 * Math.sin(a * D), 3.5 - 20.6 * Math.cos(a * D), 5.2], [13.3 * Math.sin((a + 15) * D), 3.5 - 13.3 * Math.cos((a + 15) * D), 24], 0.9, 0.5);
const torus = (centre, r, R, tube, k = 1) => (c) => {
  const l = unrot(r, [c[0] - centre[0], c[1] - centre[1], c[2] - centre[2]]);
  return Math.hypot(Math.hypot(l[0], l[1]) - R, l[2] / k) / tube;
};

const parts = [
  ...Y.parts,
  ['cape1', (c) => Math.min(
    shell(c),
    torus([0, 1, 28.3], [-25, 0, 0], 6.2, 1.4, 1.25)(c),
    ribbon([[3, 2.5, 29], [7, 2.8, 30.3], [11.5, 3.6, 29.8], [15, 4.4, 27.2], [17.6, 5, 23.6], [18.4, 5.2, 22.6]], [2.4, 3, 3.3, 3.1, 2.7, 2.6], 0.43)(c),
    ribbon([[7, 2.4, 31.8], [11.5, 3.2, 31.4], [15, 4, 28.9]], [0.5, 0.6, 0.55], 0.6)(c),
    mx(ell([2.2, 1.6, 1.2], [8.8, 5, 27.8]))(c), mx(ell([1, 2.2, 1], [11.6, 6.6, 26.6]))(c),
    ...[105, 125].map((a) => mx(fold2(a))(c)),
  )],
  ['band', (c) => Math.min(
    ribbon([[0.9, 1.8, 36], [3.5, 3.5, 37.4], [6, 5, 38], [7.8, 6, 37.6], [8.6, 6.5, 37.4]], [1.1, 1.3, 1.5, 1.6, 1.55], 0.41)(c),
    ribbon([[0.9, 1.6, 35.2], [4, 3, 34.5], [7.5, 4.5, 34.1], [10.8, 6, 33.1], [11.7, 6.4, 32.9]], [1.1, 1.5, 1.65, 1.75, 1.7], 0.41)(c),
    ell([0.9, 0.9, 1.1], [0.8, 1.7, 35.6])(c),
  )],
  ['body', (c) => Math.min(
    ell([8.1, 5.9, 1.4], [0, 0.5, 16.6])(c), ell([3.4, 0.9, 2.8], [0.2, -5.5, 16.6])(c), ell([1.6, 0.6, 1.2], [0, 6.4, 16.6])(c),
    torus([-0.3, -2.2, 27.6], [-35, 0, 0], 5.8, 0.5)(c), ell([0.85, 0.55, 0.95], [-0.3, -7.3, 23.9])(c),
    mx(ell([3.8, 2.6, 3.1], [3.7, 4.4, 12.2]))(c),
  )],
  ['arm*', mx(limb([12.1, 0.43, 25.2], [13.9, 0.65, 22.8], 3.85, 3.6))],
  ['leg*', (c) => Math.min(mx(limb([10.5, 0.5, 2.4], [10.75, 0.5, 7.4], 2.75, 3.15))(c),
    mx(ell([2.2, 1.4, 1.1], [10.6, -4, 1.3]))(c), mx(ell([2.3, 1.2, 1], [10.4, 3.2, 1.4]))(c))],
];

function assign(c, rgb) {
  if (isAny(rgb, [STAR])) return 'band';
  // the gold glove cuffs and Y medallions (by colour: a cuff test alone takes forearm skin too)
  if (isAny(rgb, [GOLD]) && Math.abs(c[0]) > 9 && c[2] > 14 && c[2] < 21) {
    const f = fold(c);
    const hand = Math.min(capD(f, [11.85, -0.6, 17.6], [12.05, -0.55, 17.7], 2.5, 2.5), ell([1.3, 0.7, 1.3], [12.2, -3.85, 16.8])(f));
    const trim = capD(f, [12.1, 0.43, 25.2], [13.9, 0.65, 22.8], 3.85, 3.6);
    if (hand < trim) return c[0] >= 0 ? 'handL' : 'handR';
  }
  // the belt's red gems are glove-coloured
  if (isAny(rgb, [GLOVE]) && Math.abs(c[0]) < 6.2 && c[2] > 15.5 && c[2] < 17.8) return 'body';
  return Y.pick(c, isAny(rgb, CAPEY) ? parts : plain(parts));
}

const clips = clipsFor({ face: Y.face, cape: ['cape1'] });

export default rigDef({
  joints, assign, extras: Y.face.extras, clips,
  // the cape only touches the arms, legs and head: blending would stretch a web between them when they move
  seams: { deny: ['armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'legL', 'legR', 'head', 'band'].map((n) => ['cape1', n]) },
});

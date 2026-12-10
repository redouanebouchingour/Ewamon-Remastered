// Brookrawl's rig: a crouching stone turtle boxer in a top hat (its own joint), the -X glove raised high beside its
// head, the +X one guarding the belly, a plated shell round its back, a wide symmetric crouch. The head is centred and
// faces -Y (scad headFrame(), HY = 0). Numbers are scad/brookrawl.scad's.
import { TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, blob, ell, inFrame, limb } from './lib/biped.mjs';
import { closest, isAny, subFrame } from './lib/geo.mjs';

const GLOVE = [[0.70, 0.17, 0.23], [0.84, 0.27, 0.28], [0.27, 0.07, 0.11], [0.19, 0.20, 0.27]];
const HAT = [[0.17, 0.18, 0.24], [0.29, 0.31, 0.38], [0.78, 0.21, 0.24]];
const HEAD = subFrame([0, -6.0, 0], [0, 0, 0]);
const GL_R = [-17.2, -4.0, 27.2];
const GL_L = [10.6, -10.4, 18.6];
const shF = [-9.0, -0.5, 25.0];
const elF = [-12.2, -2.0, 19.0];
const shI = [9.0, 1.0, 24.0];
const elI = [14.6, -2.0, 16.4];
const hipF = [-4.4, 0.5, 12.2];
const kneeF = [-10.6, -2.0, 11.6];
const ankleF = [-12.4, -1.0, 4.1];
const toeF = [-15.6, -4.6, 1.1];
const hipI = [4.4, 0.5, 12.2];
const kneeI = [10.6, -2.0, 11.6];
const ankleI = [12.4, -1.0, 4.1];
const toeI = [15.6, -4.6, 1.1];
const add3 = (a, b) => a.map((v, i) => v + b[i]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: hipI },
  { name: 'legR', parent: 'root', at: hipF },
  { name: 'body', parent: 'root', at: [0.5, 0, 11] },
  { name: 'head', parent: 'body', at: HEAD.world([0, 0.6, 29.0]) },
  { name: 'hat', parent: 'head', at: HEAD.world([0.4, 0.9, 32.6]) },
  { name: 'armL', parent: 'body', at: shI },
  { name: 'foreL', parent: 'armL', at: elI },
  { name: 'handL', parent: 'foreL', at: GL_L },
  { name: 'armR', parent: 'body', at: shF },
  { name: 'foreR', parent: 'armR', at: elF },
  { name: 'handR', parent: 'foreR', at: GL_R },
  { name: 'tail1', parent: 'body', at: [0, 9, 10] },
];

const leg = (hip, knee, ankle, toe) => any(limb(hip, knee, 4.2, 3.4), ell([3.5, 3.4, 3.2], knee), limb(knee, ankle, 3.2, 2.6),
  limb(add3(ankle, [0, 0, -1.6]), toe, 2.4, 1.7));
const parts = [
  // the torso (a hull of three ellipsoids) and the carapace (a hull of two), each grown by its plates
  ['body', any(blob([[[12.8, 8.6, 6.2], [0.5, -0.5, 26.4]], [[10.6, 8.8, 6.8], [0.5, -1.4, 18.6]], [[8.2, 7.4, 4.0], [0.5, 0, 12.6]]]),
    blob([[[14.7, 9.7, 10.5], [0, 3.6, 24.4]], [[13.3, 8.9, 8.5], [0, 3.4, 14.8]]]))],
  ['head', inFrame(HEAD, any(ell([4.5, 3.4, 2.0], [0, 0, 31.4]), ell([2.4, 2.6, 1.0], [-0.5, -0.6, 29.5])))],
  ['armL', limb(shI, elI, 3.0, 2.6)],
  ['foreL', limb(elI, [13.8, -7.0, 16.6], 2.6, 2.4)],
  ['armR', limb(shF, elF, 3.0, 2.6)],
  ['foreR', limb(elF, [-15.4, -3.4, 22.2], 2.6, 2.4)],
  ['legL', leg(hipI, kneeI, ankleI, toeI)],
  ['legR', leg(hipF, kneeF, ankleF, toeF)],
  ['tail1', limb([0, 9, 10], [0, 13.5, 6], 2.2, 1.1)],
];

function assign(c, rgb) {
  if (isAny(rgb, HAT, 0.03) && c[2] > 32 && dist(c, HEAD.world([0.4, 0.9, 35])) < 8) return 'hat';
  if (isAny(rgb, GLOVE, 0.03) && Math.min(dist(c, GL_R), dist(c, GL_L)) < 8.5) return dist(c, GL_R) < dist(c, GL_L) ? 'handR' : 'handL';
  return closest(parts.map(([n, t]) => [n, t(c)]));
}

const base = bipedClips({
  hipH: 11, stride: 14, guard: true, hopScale: 0.5, droop: 0.7,
  punch: { arm: [-55, 0, 0], fore: [45, 0, 0] },
  cheer: { arm: [-35, -30, 0], fore: [-20, 0, 0] },
  add: {
    idle: (t, u) => ({ hat: { r: [1.5 * osc(u, 2, 0.3), 0, 0] } }),
    walk: (t, u) => ({ hat: { r: [3 * osc(u, 2, 0.2), 0, 2 * osc(u, 1)] } }),
    hurt: (t, u) => ({ hat: { p: [0, 0, 2.5 * Math.sin(Math.PI * u)], r: [-14 * Math.sin(Math.PI * u), 0, 10 * Math.sin(Math.PI * u)] } }),
    faint: (t, u) => ({ hat: { r: [0, 0, 0], p: [0, -2 * smooth((u - 0.4) / 0.4), -1 * smooth((u - 0.4) / 0.4)] } }),
    celebrate: (t, u) => ({ hat: { p: [0, 0, 3 * Math.abs(Math.sin(TAU * u))], r: [0, 0, 180 * smooth(u)] } }),
  },
});

const clips = {
  ...base,

  // fidget: the top hat pops off its head, spins a full turn in the air and lands back with a little squash
  idle_hat: {
    seconds: 2,
    pose: (t, u) => {
      const air = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.15) / 0.55))));
      const land = win(u, 0.7, 0.85, 0.03);
      return {
        body: { r: [-3 * air, 0, 0] },
        head: { r: [-12 * air + 6 * land, 0, 0] },
        hat: { p: [0, 0, 8 * air], r: [0, 0, 360 * smooth((u - 0.15) / 0.55)], s: [1, 1, 1 - 0.15 * land] },
        foreR: { r: [10 * air, 0, 0] },
      };
    },
  },

  // fidget: shadowboxing, two low jabs from the belly glove and a big cross from the high one
  idle_shadowbox: {
    seconds: 2.2,
    pose: (t, u) => {
      const jab = (u0) => win(u, u0, u0 + 0.12, 0.04);
      const j = jab(0.15) + jab(0.35);
      const cross = win(u, 0.55, 0.72, 0.05);
      const on = win(u, 0.06, 0.86, 0.08);
      return merge({
        root: { p: [0, 0, 0.4 * Math.abs(osc(u, 6)) * on] },
        body: { r: [4 * on, 0, 10 * j - 16 * cross] },
        head: { r: [3 * on, 0, -6 * j + 8 * cross] },
        armL: { r: [-30 * j, 0, 0] }, foreL: { r: [0, 0, 40 * j] },
        armR: { r: [-55 * cross, 0, 0] }, foreR: { r: [45 * cross, 0, 0] },
        hat: { r: [2 * osc(u, 6), 0, 0] },
      });
    },
  },
};

export default rigDef({ joints, assign, clips });

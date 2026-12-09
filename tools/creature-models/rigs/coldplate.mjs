// Coldplate's rig: a squat bronze-and-ice golem, stone fists hanging low, a round helmet (facing -Y) between big ice
// pauldrons that ride on the arms.
// Numbers are scad/coldplate.scad's.
import { K, TAU, both, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, blob, ell, limb, pair, pick } from './lib/biped.mjs';

// Pivots sit in balls: the shoulder in the pauldron dome, the elbow in the bronze band, the wrist in the wrist ring.
const H = [0, -2.6, 34.9];
const PA = [10.6, -0.6, 31.2];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...pair('leg*', 'root', [6.8, -1.0, 16.5]),
  { name: 'body', parent: 'root', at: [0, 0, 16] },
  { name: 'head', parent: 'body', at: [0, -2.6, 30.6] },
  ...pair('arm*', 'body', PA),
  ...pair('fore*', 'arm*', [14.2, -0.8, 21.8]),
  ...pair('hand*', 'fore*', [14.6, -1.2, 20.4]),
];

const parts = [
  ['body', any(ell([9.8, 8.5, 9.4].map((r) => r + 0.8), [0, 0, 22.2]), ell([9.6, 8.6, 4.2], [0, 0, 15.8]), ell([9.4, 8.3, 1.8], [0, -0.2, 16.4]))],
  ['head', any(ell([5.4, 5.4, 5.4], H), ell([4.8, 4.8, 1.2], [0, -2.6, 30.6]))],
  ['arm*', any(ell([5.7, 5.5, 5.4], PA), limb([10.8, -0.6, 28], [14.0, -0.8, 23.4], 3.4, 3.1))],
  ['fore*', any(ell([3.7, 3.7, 1.5], [14.2, -0.8, 21.8]), limb([14.0, -0.8, 22.6], [14.1, -0.8, 21.2], 3.0))],
  ['hand*', any(blob([[[4.2, 4.0, 3.4], [14.6, -1.2, 18.6]], [[3.8, 3.6, 2.6], [14.7, -1.6, 15.8]]]), ell([4.1, 3.9, 1.1], [14.6, -1.2, 20.4]),
    ell([3.4, 1.3, 1.7], [14.6, -4.6, 17.2]), ell([2.0, 1.6, 1.8], [18.4, -1.2, 18.6]))],
  ['leg*', any(limb([6.8, -1.0, 16.5], [8.6, -1.4, 9.4], 3.8, 3.6), ell([3.0, 2.7, 2.9], [8.8, -3.4, 12.6]), ell([1.8, 0.7, 1.6], [8.4, -4.6, 15.2]),
    blob([[[4.6, 4.4, 2.0], [9.2, -2, 6.9]], [[3.8, 2.6, 1.8], [9.2, -4.8, 6.7]]]), ell([4.0, 1.5, 1.1], [9.2, -6.2, 6.4]))],
];

const base = bipedClips({
  hipH: 11, stride: 14, armSwing: 14, hopScale: 0.3,
  punch: { arm: [-80, 0, -10], fore: [-20, 0, 0] },
  cheer: { arm: [-20, -75, 0], fore: [-30, 0, 0] },
});

const clips = {
  ...base,

  // fidget: knocks its stone fists together twice in front of its chest, a little shake of ice on each clack
  idle_knock: {
    seconds: 2.2,
    pose: (t, u) => {
      const on = win(u, 0.08, 0.86, 0.12);
      const knock = win(u, 0.3, 0.4, 0.04) + win(u, 0.52, 0.62, 0.04);
      const sh = Math.sin(TAU * 10 * u) * (win(u, 0.36, 0.48, 0.03) + win(u, 0.58, 0.7, 0.03));
      return {
        body: { r: [3 * on, 0, 1.5 * sh] },
        head: { r: [8 * on, 0, 0] },
        ...both('arm', { r: [-42 * on, 0, (-14 - 10 * knock) * on] }),
        ...both('fore', { r: [-38 * on, 0, 0] }),
        ...both('hand', { r: [0, 0, 2 * sh] }),
      };
    },
  },

  // fidget: a cold shudder runs through the plating, the helmet rattles, then it settles with a huff
  idle_shiver: {
    seconds: 1.8,
    pose: (t, u) => {
      const sh = Math.sin(TAU * 12 * u) * win(u, 0.1, 0.6, 0.05);
      const huff = K(u, [[0, 0], [0.6, 0], [0.72, 1], [1, 0]]);
      return {
        body: { p: [0, 0, 0.3 * huff], r: [-3 * huff, 0, 1.6 * sh] },
        head: { r: [-6 * huff, 2 * sh, 3 * sh] },
        ...both('arm', { r: [0, -4 * win(u, 0.1, 0.6, 0.05) + 1.5 * sh, 0] }),
        ...both('fore', { r: [-6 * win(u, 0.1, 0.6, 0.05), 0, 0] }),
        ...both('hand', { r: [0, 0, 0] }),
      };
    },
  },
};

// the flung shards (far from every part) ride on the body; everything else goes to the nearest part
const assign = (c) => pick(c, parts, 1.6) ?? 'body';

export default rigDef({ joints, assign, clips });

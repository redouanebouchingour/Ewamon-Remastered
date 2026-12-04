// Craterhulk's rig: a golem of stacked meteor boulders with huge molten fists and pebbles orbiting beside its
// shoulders on aqua trails. The fist is the forearm joint (fore), so the template's punch bends it. Numbers are
// scad/craterhulk.scad's.
import { K, both, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, blob, ell, limb, mx, pair, pick } from './lib/biped.mjs';
import { near } from './lib/geo.mjs';

const TRAIL = [0.55, 0.8, 0.8];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...pair('leg*', 'root', [7.2, -1.5, 12.5]),
  { name: 'body', parent: 'root', at: [0, 0.3, 13] },
  { name: 'head', parent: 'body', at: [0, -1.2, 30] },
  ...pair('arm*', 'body', [11.5, 1, 27.8]),
  ...pair('fore*', 'arm*', [16.2, -0.6, 16]),
  ...pair('orbit*', 'body', [16, 1.5, 29.5]),
];

const parts = [
  ['body', any(ell([10, 7, 6.8], [0, 0, 22]), ell([6.2, 5.5, 3.6], [0, 0.5, 14.2]), mx(ell([3.4, 3.4, 3.2], [7.2, -2.5, 16.5])),
    mx(ell([3.6, 3.6, 3.4], [8.4, 0, 24.5])), ell([3.8, 3.8, 3.6], [0, -2, 27.2]), mx(ell([4.6, 4.2, 3.8], [6.5, -1, 13.5])),
    mx(ell([4.2, 4, 4], [11.5, 1, 27.8])), ell([6.6, 8, 6.6], [0, 0, 20.9]))],
  ['head', any(ell([6.3, 5.8, 5.8], [0, -1.5, 34.2]), ell([4.4, 2.8, 2.1], [0, -4.6, 29.4]), ell([5.6, 1.6, 2.4], [0, -5.9, 32]))],
  ['arm*', any(limb([11.5, 1, 27.8], [16, -0.5, 19], 3, 2.8), ell([4, 3.8, 4], [16, -0.5, 19]))],
  ['fore*', ell([4.3, 4.5, 4.8], [17.5, -1, 11.3])],
  ['leg*', any(blob([[[4.3, 4.3, 4.0], [7.3, -1.6, 10.6]], [[4.6, 5.0, 2.8], [8.0, -2.4, 3.2]]]), ell([4.7, 4.5, 3.2], [7.2, -1.5, 11.2]),
    ell([4.5, 4.6, 2.8], [7.6, -2, 7]), ell([5.1, 5.6, 2.6], [8, -2.6, 2.6]))],
  ['orbit*', any(ell([1.5, 1.5, 1.5], [15.8, 1.5, 35]), ell([1.2, 1.2, 1.2], [20.2, 1.5, 29.6]), ell([1, 1, 1], [18, 1.5, 24.2]))],
];

const assign = (c, rgb) => (near(rgb, TRAIL) ? `orbit${c[0] >= 0 ? 'L' : 'R'}` : pick(c, parts));

// the pebbles drift round their arcs (ry turns them in the arc's plane), never fully round: the shoulder is in the way
const drift = (u, amp, cycles = 1) => both('orbit', { r: [0, amp * osc(u, cycles), 0] }, { r: [0, amp * osc(u, cycles, 0.5), 0] });

const base = bipedClips({
  hipH: 12.5, stride: 14, armSwing: 10, hopScale: 0.2,
  punch: { arm: [-60, 0, 0], fore: [-40, 0, 0] },
  cheer: { arm: [-6, -100, 0], fore: [-8, 10, 0] },
  add: {
    idle: (t, u) => drift(u, 14),
    walk: (t, u) => drift(u, 8, 2),
    idle_look: (t, u) => drift(u, 10),
    celebrate: (t, u) => drift(u, 22, 2),
    hurt: (t, u) => both('orbit', { r: [10 * K(u, [[0, 0], [0.2, 1], [1, 0]]), -18 * K(u, [[0, 0], [0.2, 1], [1, 0]]), 0] }),
    faint: (t, u) => both('orbit', { r: [0, 30 * smooth((u - 0.2) / 0.6), 0] }),
  },
});

const clips = {
  ...base,

  // fidget: it watches one pebble swing the long way round its arc and back, head turning after it
  idle_orbit: {
    seconds: 2.6,
    pose: (t, u) => {
      const a = K(u, [[0, 0], [0.1, 0], [0.45, -55], [0.6, -55], [0.85, 20], [1, 0]]);
      return merge({
        body: { r: [0, 0, 0.08 * a] },
        head: { r: [-0.15 * Math.abs(a), 0, -0.3 * a] },
        orbitL: { r: [0, a, 0] },
        orbitR: { r: [0, 6 * osc(u, 1), 0] },
        ...both('arm', { r: [0, -3 * win(u, 0.1, 0.9, 0.1), 0] }),
      });
    },
  },

  // fidget: rolls its neck one way and the other, a shrug of the boulder shoulders, a grinding nod
  idle_crack: {
    seconds: 2.4,
    pose: (t, u) => {
      const roll = K(u, [[0, 0], [0.12, 0], [0.32, 1], [0.52, -1], [0.66, 0]]);
      const shrug = win(u, 0.66, 0.86, 0.06);
      return {
        body: { r: [0, 2 * roll, 0] },
        head: { r: [-6 * Math.abs(roll) + 6 * win(u, 0.86, 0.96, 0.03), 14 * roll, 8 * roll] },
        ...both('arm', { p: [0, 0, 0.9 * shrug], r: [0, -4 * shrug, 0] }),
        ...drift(u, 8),
      };
    },
  },
};

export default rigDef({ joints, assign, clips });

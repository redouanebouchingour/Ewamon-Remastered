// Infernomorel Majin's rig: Infernomorel's clips on the Majin form's own skeleton (its scad is its own model, lower
// and squatter than the base), the rock crown as the `cap`, the bonfire of tongues as `flame`, plus the black smoke off the
// top of the fire (the `smoke` joint), drifting in every clip. Numbers are scad/infernomorel_majin.scad's.
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, blob, ell, limb, pair, pick } from './lib/biped.mjs';
import { isAny, subFrame } from './lib/geo.mjs';
import { baseClips, fidgets, fire } from './infernomorel.mjs';

const CAP = subFrame([0, -1, 21.2], [-16, 0, 0]);
const HEAD = subFrame([0, -3, 0], [0, 0, 20]);
// the blaze: dark crimson, red, bright red, the magma core and its light heart
const FLAMES = [[0.36, 0.03, 0.04], [0.66, 0.03, 0.02], [0.87, 0.05, 0.02], [0.95, 0.27, 0.04], [0.98, 0.43, 0.08]];
const SMOKE = [0.13, 0.05, 0.05];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...pair('leg*', 'root', [5, 0.5, 8.5]),
  { name: 'body', parent: 'root', at: [0, 0, 8.5] },
  { name: 'head', parent: 'body', at: [0, -3, 17] },
  { name: 'cap', parent: 'head', at: CAP.world([0, 0, 0]), rot: [-16, 0, 0] },
  { name: 'flame', parent: 'cap', at: CAP.world([0, -2, 3.5]), rot: [-16, 0, 0] },
  { name: 'smoke', parent: 'flame', at: [9.9, -4, 33] },
  ...pair('arm*', 'body', [9, -1, 18]),
  ...pair('fore*', 'arm*', [13, -2, 12]),
  ...pair('hand*', 'fore*', [15.5, -2.5, 8.5]),
];

// the crown in its own (tilted) frame: the pillow, grown a unit for the rock tiles on it
const crownD = (c) => { const q = CAP.local(c); return Math.min(ell([14.9, 12.4, 3.3])(q), ell([11.4, 9.4, 3.9], [0, 0, 2])(q)); };
// the head in its own (turned) frame, with the brow spikes
const headD = (c) => {
  const q = HEAD.local(c);
  return Math.min(ell([7.2, 6.2, 4.8], [0, 0, 16])(q), ell([6, 5.2, 2.6], [0, -1, 13])(q),
    limb([0, -5.5, 19.5], [0, -7, 24], 1.3, 0.3)(q), limb([-4, -4.5, 19], [-5.8, -5.5, 22.8], 1.3, 0.3)(q), limb([4, -4.5, 19], [5.8, -5.5, 22.8], 1.3, 0.3)(q),
    limb([-6.5, -2, 18], [-8.5, -2, 21], 1.3, 0.3)(q), limb([6.5, -2, 18], [8.5, -2, 21], 1.3, 0.3)(q));
};
// the top of the crown's surface (crown frame) at a point's x, y
const crownTop = (q) => 2 + 3 * Math.sqrt(Math.max(0, 1 - (q[0] / 10.5) ** 2 - (q[1] / 8.5) ** 2));

const parts = [
  ['body', blob([[[9.2, 7.5, 4.5], [0, 0, 8]], [[10.2, 7.6, 4.6], [0, 0.5, 17]]])],
  ['head', headD],
  ['cap', crownD],
  ['arm*', limb([9, -1, 18], [13, -2, 12], 3.6, 3.2)],
  ['fore*', limb([13, -2, 12], [15.5, -2.5, 8.5], 3.2, 3.5)],
  ['hand*', any(ell([4.4, 4.2, 4], [16, -3, 8.5]), limb([16.5, -4, 6.8], [18, -6.6, 1.2], 1.4, 0.4), limb([19, -4.5, 6.8], [21, -6.5, 1.2], 1.4, 0.4), limb([13.5, -4.5, 6.8], [12.5, -6.5, 1.2], 1.4, 0.4))],
  ['leg*', any(limb([5, 0.5, 8.5], [9.5, 2, 4.5], 3.8, 3.4), blob([[[3.8, 3.4, 2.8], [10, 2.5, 2.8]], [[3.2, 2.6, 2], [10.5, -3.2, 2]]]), limb([10.5, -5.6, 1.4], [10.5, -8, 0.7], 2.4, 0.6))],
];

function assign(c, rgb) {
  if (c[2] > 30 && isAny(rgb, [SMOKE], 0.025)) return 'smoke';
  if (c[2] > 22 && isAny(rgb, FLAMES, 0.03)) {
    const q = CAP.local(c);
    if (q[2] > crownTop(q) + 0.25) return 'flame';
  }
  return pick(c, parts);
}

const clips = {
  ...baseClips(),
  ...fidgets,

  // fidget: a sullen glare down, then it belches a great gout of smoke off the blaze
  idle_smoulder: {
    seconds: 2.6,
    pose: (t, u) => {
      const glare = K(u, [[0, 0], [0.15, 1], [0.45, 1], [0.55, 0]]);
      const puff = win(u, 0.5, 0.9, 0.1);
      return {
        body: { r: [4 * glare - 4 * puff, 0, 0] },
        head: { r: [12 * glare - 10 * puff, 0, -10 * glare] },
        cap: { r: [-4 * puff, 0, 0] },
        ...fire(u, 1 + 5 * puff, [4, 9, 13]),
        smoke: { r: [-14 * puff, 0, 10 * puff], s: 1 + 0.35 * puff },
      };
    },
  },
};
// the smoke drifts in every clip: whole cycles per clip so the loops close
for (const [name, c] of Object.entries(clips)) {
  const pose = c.pose;
  const n = Math.max(1, Math.round(c.seconds / 2));
  clips[name] = { ...c, pose: (t, u) => merge(pose(t, u), { smoke: { r: [4 * osc(u, n, 0.1), 3 * osc(u, n, 0.4), 6 * osc(u, n)] } }, name === 'lunge' ? { smoke: { r: [12 * Math.sin(TAU * Math.min(u, 0.5)), 0, 0] } } : null) };
}

export default rigDef({ joints, assign, clips });

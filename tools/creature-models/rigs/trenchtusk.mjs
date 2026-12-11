// Trenchtusk's rig: an armoured war-mammoth on four heavy plated legs straight under its body, a low-poly shell of
// riveted plates, a battlement turret on its front top (its own joint: it swivels), a plated head set low and looking
// straight ahead (-Y) with two great thick crescent tusks, two cheek blades and a plated trunk, and a stub
// exhaust tail. Its eyes are glowing slits, not lib.scad eye(), so it has no lids. Numbers are
// scad/trenchtusk.scad's.
import { K, TAU, merge, rigDef, win } from './lib/anim.mjs';
import { any, box, ell, limb, pick } from './lib/biped.mjs';
import { isAny, near, subFrame } from './lib/geo.mjs';
import { quadrupedClips } from './lib/quadruped.mjs';

const TUSKC = [[0.61, 0.59, 0.56], [0.84, 0.82, 0.78]];
const CLAW = [0.72, 0.7, 0.66];
const DARK = [0.16, 0.16, 0.16];
const GLOW = [1, 0.85, 0.2];
const BC = [0, 10, 21];
const BR = [12, 17, 11.5];
const TC = [0, 2.5, 30];
const LEGS = [['legFL', 8, -1], ['legFR', -8, -1], ['legBL', 8, 21], ['legBR', -8, 21]];
// the head block: translate(HC) scale(HS), no turn
const HC = [0, -12.2, 20];
const HS = 1.45;
const headF = subFrame(HC, [0, 0, 0], HS);
const W = (p) => headF.world(p);

const joints = [
  { name: 'root', at: [0, 10, 0] },
  ...LEGS.map(([name, x, y]) => ({ name, parent: 'root', at: [x, y, 13] })),
  { name: 'body', parent: 'root', at: [0, 10, 12] },
  { name: 'turret', parent: 'body', at: TC },
  { name: 'head', parent: 'body', at: W([0, 4.5, -1]) },
  { name: 'tail1', parent: 'body', at: [0, 26.5, 17.5] },
];

const inHead = (test) => (c) => test(headF.local(c));
const legParts = LEGS.map(([name, x, y]) => [name, limb([x, y, 0.5], [x, y, 12], 5.6, 5.6)]);
const parts = [
  ...legParts,
  ['body', any(ell(BR.map((r) => r * 1.07), BC), box([4, 11, 10], [9.4, -2.5, 16.5]), box([4, 11, 10], [-9.4, -2.5, 16.5]),
    box([11, 22, 3], [0, 10, 10]))],
  ['turret', limb([TC[0], TC[1], TC[2] + 0.5], [TC[0], TC[1], TC[2] + 8], 6, 6)],
  ['head', inHead(any(box([11, 9.6, 10.4], [0, 0.2, 0.2]), box([11.6, 8.6, 3.4], [0, -0.8, 5]), box([10.4, 11.2, 6.4], [0, 1.8, 5.4]),
    box([8, 5, 5.4], [0, -5.8, -3]), box([4.6, 4, 8], [0, -8.6, -6.4]), box([4.8, 7, 6.4], [5.4, -1, -1.6]),
    box([4.8, 7, 6.4], [-5.4, -1, -1.6]), box([5, 6, 6], [6.2, -5.6, -3.6]), box([5, 6, 6], [-6.2, -5.6, -3.6])))],
  ['tail1', limb([0, 26.5, 17.5], [0, 30, 16], 2.2, 2.2)],
];

function assign(c, rgb) {
  if (isAny(rgb, TUSKC, 0.03)) return 'head';
  if (near(rgb, GLOW, 0.03)) return c[2] > 26 ? 'turret' : 'head';
  if (near(rgb, CLAW, 0.03)) return pick(c, legParts);
  if (near(rgb, DARK, 0.02)) {
    if (c[2] < 4.5) return pick(c, legParts);
    if (c[2] < 12.5) return 'body';
  }
  return pick(c, parts);
}

const clips = {
  ...quadrupedClips({ tail: ['tail1'], hipH: 13, stride: 10 }),

  // fidget: the turret scans the field in servo steps, left, then right, then snaps back
  idle_scan: {
    seconds: 3,
    pose: (t, u) => {
      const raw = K(u, [[0, 0], [0.12, 0], [0.3, 40], [0.5, 40], [0.7, -40], [0.85, -40], [0.95, 0]]);
      const step = Math.round(raw / 8) * 8;
      return merge({
        turret: { r: [0, 0, step] },
        head: { r: [0, 0, step * 0.15] },
      });
    },
  },

  // fidget: vents the piston tail with a shudder of the whole frame
  idle_vent: {
    seconds: 1.8,
    pose: (t, u) => {
      const v = win(u, 0.2, 0.6, 0.05);
      const sh = Math.sin(TAU * 12 * u) * v;
      return merge({
        body: { r: [0, 1.2 * sh, 0], p: [0, 0, 0.15 * sh] },
        tail1: { r: [24 * v, 0, 0], s: 1 + 0.1 * v },
        turret: { r: [0, 0, 2 * sh], p: [0, 0, 0.3 * v] },
        head: { r: [-4 * v, 0, 0] },
      });
    },
  },
};

export default rigDef({ joints, assign, clips });

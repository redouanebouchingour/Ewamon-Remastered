// Gravelwisp's rig: an empty hooded cloak floating on a golden sand wisp. The cloak, its scarf and the ragged hem are
// the body, the hood (with its lining and the dark void) the head, its floppy point the wisp chain, the two glowing
// amber eyes a decal, the trailing sand wisp the tail and the purple squiggles at its sides the "arms" (pivots at
// their middles, so they tilt in place). Floater template. Numbers are scad/gravelwisp.scad's.
import { merge, osc, rigDef, wave } from './lib/anim.mjs';
import { floaterClips } from './lib/floater.mjs';
import { chainHit, closest, ellD, isAny, near } from './lib/geo.mjs';

const SAND = [0.87, 0.74, 0.52];
const INSIDE = [[0.45, 0.33, 0.46], [0.19, 0.17, 0.22]];
const AMBER = [[0.89, 0.72, 0.31], [0.98, 0.87, 0.53]];
const GOLD = [0.85, 0.62, 0.3];
const SQUIGGLE = [0.51, 0.26, 0.63];

const TAIL = [[0, 1, 12.5], [-0.3, 0.8, 8], [-1, 0.5, 4.6], [-1.6, 0.3, 2], [-1.8, 0.2, 0.5]];
const TAIL_R = [3.4, 2.3, 1.3, 0.55, 0.15];
const POINT = [[2, 0.4, 36], [4.2, 0.9, 38.6], [6.9, 1.4, 38], [8.9, 1.8, 36], [9.5, 2, 33.6]];
const POINT_R = [3.4, 2.0, 1.4, 0.85, 0.35];
const tail = TAIL.slice(0, -1).map((_, i) => `tail${i + 1}`);
const wisp = POINT.slice(0, -1).map((_, i) => `wisp${i + 1}`);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [0, 0.5, 15] },
  { name: 'head', parent: 'body', at: [0, -0.5, 22] },
  { name: 'eyes', parent: 'head', at: [0, -7.2, 26.7] },
  { name: 'armL', parent: 'body', at: [14.6, 0, 21.3] },
  { name: 'armR', parent: 'body', at: [-14.6, 0, 21.3] },
  ...tail.map((name, i) => ({ name, parent: i === 0 ? 'body' : tail[i - 1], at: TAIL[i] })),
  ...wisp.map((name, i) => ({ name, parent: i === 0 ? 'head' : wisp[i - 1], at: POINT[i] })),
];

// the cloak's bell: a frustum from r (7.8, 7.4) at z 19 to (12, 10) at z 11.6; the hem flaps hang below it
const bell = (c) => {
  const k = Math.min(1, Math.max(0, (19 - c[2]) / 7.4));
  const rx = 7.8 + (12 - 7.8) * k;
  const ry = 7.4 + (10 - 7.4) * k;
  const out = Math.max(0, c[2] - 20) / 2;
  return Math.hypot(c[0] / rx, (c[1] - 0.2 - k) / ry) + out;
};

function assign(c, rgb) {
  const S = c[0] >= 0 ? 'L' : 'R';
  if (isAny(rgb, AMBER, 0.03)) return 'eyes';
  if (near(rgb, SQUIGGLE, 0.03)) return `arm${S}`;
  if (near(rgb, GOLD, 0.03)) return tail[Math.min(tail.length - 1, chainHit(c, TAIL, TAIL_R).i)];
  if (near(rgb, SAND, 0.03) && c[2] < 4) return 'root';   // dust motes on the ground
  if (isAny(rgb, INSIDE, 0.03)) return 'head';           // the hood's lining and the dark void
  const p = chainHit(c, POINT, POINT_R);
  return closest([
    // the scarf's wrapped bands (and its loose end) are the body; the cowl is the head
    ['body', Math.min(bell(c), ellD(c, [10.4, 9.8, 2.6], [0, -0.4, 21.8]), ellD(c, [10.2, 9.6, 2.4], [0, -0.2, 18.8]),
      ellD(c, [2.2, 1.2, 3.2], [6, -7.2, 15.8]))],
    ['head', Math.min(ellD(c, [9.7, 8.9, 1.5], [0, -0.4, 23.4]), ellD(c, [10.6, 9.4, 4.2], [0, -1, 28.2]),
      ellD(c, [7.6, 7, 3], [0.6, -0.4, 33.6]), ellD(c, [2.8, 3, 1.8], [2.4, 0.4, 37.6]))],
    [wisp[Math.min(wisp.length - 1, p.i)], p.d],
  ]);
}

const base = floaterClips({ tail, wisp, bob: 1 });

const clips = {
  ...base,

  // fidget: the eyes narrow (a decal: never shrunk far) as the hood dips, then flare wide, the hood point twitching
  idle_squint: {
    seconds: 2.4,
    pose: (t, u) => {
      const off = u > 0.3 && u < 0.62 ? 1 : 0;
      const flare = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.62) / 0.2)));
      return merge({
        body: { p: [0, 0, 0.6 + 0.4 * osc(u, 2)] },
        head: { r: [4 * off, 0, 0] },
        eyes: { s: [1 + 0.2 * flare, 1, 1 - 0.25 * off + 0.3 * flare] },
      }, wave(wisp, u, { cycles: 3, amp: [6, 0, 4], lag: 0.15, grow: 0.3 }));
    },
  },
};

export default rigDef({ joints, assign, clips });

// Starwhim's rig: a sky deer standing in the game's stance (facing -Y, the body along Y; the walk swings the legs
// along Y), four long legs off the root, the neck and head one joint looking straight ahead, golden crescent antlers
// on the head, the mane's ribbon locks falling from the poll down both sides of the neck and streaming back over the
// withers in two links (mane1 on the head, mane2 for the tips past the rump), sparkles in the air and a star trail on
// the ground behind (both on the root, so they stay where they float or lie). Numbers are scad/starwhim.scad's (the
// game-stance rebuild, 2026-12-09).
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { pick } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { capD, chainHit, closest, ellD, isAny, near, petalD, plateD, subFrame } from './lib/geo.mjs';
import { legs, quadrupedClips } from './lib/quadruped.mjs';

const BLUE = [0.5, 0.68, 0.9];
const GOLD = [0.97, 0.82, 0.48];
const AQUA = [0.62, 0.9, 0.9];
const CYAN = [0.67, 0.89, 0.96];
const LILAC = [0.76, 0.65, 0.9];
const PERI = [0.68, 0.74, 0.95];
const CREAM = [0.98, 0.9, 0.7];
const MANE = [LILAC, PERI, AQUA, CREAM];
const SPARK = [[0.96, 0.74, 0.86], [0.78, 0.68, 0.95], [0.62, 0.76, 0.98], [1, 0.88, 0.55]];
const TRAIL = [GOLD, LILAC, [0.6, 0.78, 0.96], [0.3, 0.42, 0.68], AQUA, [0.62, 0.76, 0.98]];

// ---- the body frame (bodyF(), no turn now), numbers as the scad writes them
const BF = subFrame([0, 0, 0], [0, 0, 0]);
const BODY = [[[3.7, 4.0, 4.3], [0, -4.6, 13.2]], [[3.3, 4.2, 3.2], [0, 1, 12.9]], [[3.8, 3.8, 3.9], [0, 6.4, 13.4]]];
const mixE = (a, b, t) => [a[0].map((v, i) => v * (1 - t) + b[0][i] * t), a[1].map((v, i) => v * (1 - t) + b[1][i] * t)];
const bodyE = (ly) => {
  const [a, b, c] = BODY;
  if (ly <= a[1][1]) return a;
  if (ly >= c[1][1]) return c;
  return ly < b[1][1] ? mixE(a, b, (ly - a[1][1]) / (b[1][1] - a[1][1])) : mixE(b, c, (ly - b[1][1]) / (c[1][1] - b[1][1]));
};
const FRONT = [[1.9, -4.6, 10.8], [2.0, -4.9, 7.6], [2.0, -5.2, 5.2], [2.0, -5.1, 2.0], [2.0, -5.0, 0.7]];
const HIND = [[1.8, 6.2, 11.2], [1.95, 7.4, 7.8], [1.95, 8.0, 5.2], [1.95, 7.3, 2.0], [1.95, 7.0, 0.7]];
const mx = (pts) => pts.map(([x, y, z]) => [-x, y, z]);
const LEGS = { legFL: FRONT, legFR: mx(FRONT), legBL: HIND, legBR: mx(HIND) };
const FRONT_R = [2.0, 1.15, 0.8, 0.6, 0.66];
const HIND_R = [2.4, 1.35, 0.8, 0.6, 0.66];
const LEG_R = { legFL: FRONT_R, legFR: FRONT_R, legBL: HIND_R, legBR: HIND_R };
const NECK = [[0, -5.2, 14.2], [0, -3.6, 19.5]];
const TAIL = [[0, 9.4, 15.6], [0, 10.5, 17.4]];
const local = (test) => (c) => test(BF.local(c));
const bodyD = local((q) => { const e = bodyE(q[1]); return Math.min(ellD(q, e[0], e[1]), ellD(q, [2.5, 4.4, 1.5], [0, 1, 10.7])); });
const legD = (name) => local((q) => {
  const pts = LEGS[name];
  const f = pts[pts.length - 1];
  const hoof = ellD(q, [0.82, 0.9, 0.62], [f[0], f[1], f[2] - 0.15]);
  return Math.min(chainHit(q, pts, LEG_R[name]).d, hoof);
});
const neckD = local((q) => capD(q, NECK[0], NECK[1], 3.1, 2.4));
const tailD = local((q) => capD(q, TAIL[0], TAIL[1], 0.95, 0.45));

// ---- the head (head(): translate(H)), facing -Y
const H = [0, -4.0, 21.4];
const HF = subFrame(H, [0, 0, 0]);
const head = (test) => (c) => test(HF.local(c));
// the antlers: one traced crescent, mirrored, scaled 1.1
const ANT = [[2.5, 39.6], [1.6, 39.9], [0.67, 39.65], [-0.4, 38.9], [-1.36, 37.8], [-2.0, 37.1], [-2.33, 36.0], [-2.33, 35.1],
  [-2.15, 34.4], [-1.7, 33.7], [-1.2, 33.0], [-0.5, 32.4], [0.2, 31.8], [0.9, 31.3], [1.6, 30.7], [1.8, 30.3],
  [2.9, 30.3], [2.9, 33.9], [2.85, 35.0], [1.8, 35.0], [1.4, 34.0], [0.67, 34.3], [0.14, 35.1], [0.05, 36.3],
  [0.2, 37.4], [0.67, 38.1], [1.3, 38.7], [2.16, 39.1]].map(([x, z]) => [x - 4.2, z - 30.3]);
const AF = subFrame([H[0], H[1] + 0.6, H[2] + 1.9], [0, 0, 0], 1.1);
const antlerD = (c) => { const q = AF.local(c); return plateD([Math.abs(q[0]) - 0.25, q[1], q[2]], ANT, 1.6); };
// the mane: the scad's MANE_LOCKS (points and half-widths; left side, mirrored), each a ribbon round its centre line:
// the lock beside the neck and the top lock
const LOCKS = [
  [[[1.4, -2.0, 24.0], [2.9, -2.2, 22.0], [3.5, -3.0, 19.6], [3.25, -3.8, 17.4], [3.7, -3.9, 15.4], [4.2, -3.0, 14.3], [4.3, -2.0, 15.0]],
    [1.6, 2.1, 2.2, 2.0, 1.6, 1.0, 0.5]],
  [[[0.4, -1.4, 24.8], [1.0, 0.8, 23.6], [1.4, 3.4, 21.8], [1.6, 6.2, 20.6], [1.8, 9.0, 20.6], [1.8, 11.4, 21.6],
    [1.5, 12.6, 23.2], [1.2, 12.0, 24.4], [1.0, 10.8, 24.2]], [1.8, 2.1, 2.1, 1.8, 1.5, 1.2, 0.8, 0.5, 0.35]],
];
// the scad's MANE_MASS: the broad lilac mass under the locks, a hull of flat ellipsoids along the spine (sampled
// between the stations)
const MASS = [[[0, -1.6, 23.6], 2.0, 1.5], [[0, 0.6, 22.2], 3.0, 1.9], [[0, 3.3, 20.4], 3.3, 2.1], [[0, 6.2, 19.4], 3.4, 2.0],
  [[0, 9.0, 19.6], 3.2, 1.8], [[0, 11.2, 20.6], 2.5, 1.4], [[0, 12.4, 22.2], 1.6, 1.0], [[0, 12.0, 23.8], 0.9, 0.6]];
const MASS_S = MASS.slice(1).flatMap((m, i) => [0, 0.25, 0.5, 0.75].map((t) => {
  const a = MASS[i]; const l = (u, v) => u * (1 - t) + v * t;
  return [[l(a[1], m[1]), 1.3, l(a[2], m[2])], a[0].map((v, k) => l(v, m[0][k]))];
})).concat([[[0.9, 1.3, 0.6], MASS[MASS.length - 1][0]]]);
const massD = (q) => Math.min(...MASS_S.map(([r, p]) => ellD(q, r, p)));
const maneD = (c) => {
  const q = [Math.abs(c[0]), c[1], c[2]];
  return Math.min(massD(q), ...LOCKS.map(([pts, w]) => chainHit(q, pts, w).d));
};
const MR = [0, -1.85, 22.5];   // the poll, where the locks start
const MANE_SPLIT = 7.5;   // world y where the locks' tips (mane2) start, past the middle of the back

const eyeL = { side: 'L', at: [2.4, -1.9, 0.3], size: 0.82, yaw: 42, flat: 0.4, frame: HF };
const face = eyeKit({ eyes: [eyeL, { ...mirrorEye(eyeL), frame: HF }], skin: BLUE });

const earAt = (k) => HF.world([3 * k, 0.4, 1.8]);
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...Object.entries(LEGS).map(([name, pts]) => ({ name, parent: 'root', at: BF.world(pts[0]) })),
  { name: 'body', parent: 'root', at: BF.world([0, 1, 12.85]) },
  // the neck base
  { name: 'head', parent: 'body', at: BF.world(NECK[0]) },
  { name: 'earL', parent: 'head', at: earAt(1) },
  { name: 'earR', parent: 'head', at: earAt(-1) },
  { name: 'mane1', parent: 'head', at: MR },
  { name: 'mane2', parent: 'mane1', at: [0, MANE_SPLIT, 19.5] },
  { name: 'tail1', parent: 'body', at: BF.world(TAIL[0]) },
  ...face.joints,
];

const headD = (c) => Math.min(neckD(c),
  head((q) => Math.min(ellD(q, [3, 3.2, 3]), capD(q, [0, -1.6, -0.8], [0, -4.2, -2.4], 1.9, 1.2), ellD([Math.abs(q[0]), q[1], q[2]], [1.6, 1.6, 1.4], [1.1, -1.6, -1.2]),
    ellD(q, [2.2, 1.8, 2.6], [0, 0.3, 3.6])))(c));
const earD = (c) => { const q = HF.local(c); return petalD([Math.abs(q[0]), q[1], q[2]], [2, 0.5, 0.85], [3, 0.4, 1.8], [0, -20, -15]); };
const parts = [
  ...Object.keys(LEGS).map((name) => [name, legD(name)]),
  ['body', bodyD],
  ['head', headD],
  ['ear', earD],
  ['tail1', tailD],
];
const sideOfHead = (c) => (HF.local(c)[0] >= 0 ? 'L' : 'R');
const partOf = (c) => { const n = pick(c, parts); return n === 'ear' ? `ear${sideOfHead(c)}` : n; };
const maneLink = (c) => (c[1] < MANE_SPLIT ? 'mane1' : 'mane2');

function assign(c, rgb) {
  // the star trail lies on the ground behind the hind hooves
  if (c[2] < 3 && c[1] > 8 && isAny(rgb, TRAIL, 0.03)) return 'root';
  // the mane's ribbon locks (lilac or periwinkle, a cyan and a cream stripe)
  if (isAny(rgb, MANE, 0.02) && maneD(c) < 1.2) return maneLink(c);
  // the constellations on the flanks: gold stars, cyan lines, cyan and lilac dots
  if ((isAny(rgb, SPARK, 0.02) || near(rgb, CYAN, 0.02) || near(rgb, LILAC, 0.02)) && bodyD(c) < 1.35) return 'body';
  // gold: the antlers and the brow mark; lilac and aqua on the forelock
  if (near(rgb, GOLD, 0.02) || isAny(rgb, MANE, 0.02)) {
    if (closest([['antler', antlerD(c)], ['head', headD(c) + 0.3]], 2.2)) return 'head';
    if (near(rgb, AQUA, 0.02)) return 'root';   // the aqua sparkle in the air
  }
  if (isAny(rgb, SPARK, 0.02)) {
    if (headD(c) < 1.6) return 'head';
    return 'root';   // floating sparkles
  }
  return partOf(c);
}

const clips = {
  ...quadrupedClips({ face, tail: ['tail1'], mane: ['mane1', 'mane2'], hipH: 11, stride: 12 }),

  // fidget: rears up on the hind legs and paws at the sky, the mane flying, ^ ^
  idle_rear: {
    seconds: 2.4,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.25, 1], [0.65, 1], [0.85, 0]]);
      const paw = osc(u, 4) * win(u, 0.25, 0.65, 0.05);
      return merge({
        body: { r: [-22 * up, 0, 0] },
        head: { r: [10 * up, 0, 0] },
        ...legs({ r: [-40 * up + 14 * paw, 0, 0] }, { r: [22 * up, 0, 0] }, { r: [-40 * up - 14 * paw, 0, 0] }),
        mane1: { r: [-8 * up, 0, 6 * osc(u, 3)] },
        mane2: { r: [-10 * up, 0, 10 * osc(u, 3, 0.2)] },
        ...face.pose(up > 0.5 ? 'happy' : 'open'),
      });
    },
  },

  // fidget: lifts its head to the stars, the ears turning, a slow blink
  idle_stargaze: {
    seconds: 3,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.2, 1], [0.75, 1], [0.92, 0]]);
      const ear = osc(u, 3) * win(u, 0.2, 0.75, 0.06);
      return merge({
        head: { r: [-14 * up, 0, 8 * Math.sin(TAU * u) * up] },
        earL: { r: [0, 0, 20 * ear] },
        earR: { r: [0, 0, -20 * ear] },
        mane1: { r: [0, 0, 4 * osc(u, 2)] },
        ...face.pose('open', blinks(u, [[0.42, 0.56]])),
      });
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

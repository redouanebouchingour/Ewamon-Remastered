// Gustling's rig: Puffinch grown upright. A round head with a curled cream plume, a red ruff, folded wings wrapping
// the sides and two tail streamers ending in red tufts. Numbers are scad/gustling.scad's.
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { birdClips } from './lib/bird.mjs';
import { any, chain, ell, inFrame, limb, pair, petal, pick } from './lib/biped.mjs';
import { blinks, eyeKit } from './lib/face.mjs';
import { isAny, near, rot, subFrame } from './lib/geo.mjs';

const TAN = [0.84, 0.66, 0.33];
const CREAM = [0.96, 0.9, 0.72];
const RED = [0.79, 0.32, 0.19];
const BAND = [0.63, 0.27, 0.19];
const ORANGE = [0.94, 0.54, 0.19];

const OX = 3.7;
// pp(0) translate([OX, 0, 0]) [scale(s)]: points authored on the sheet.
const sheet = (s = 1) => subFrame(rot([0, 0, 30], [OX, 0, 0]), [0, 0, 30], s);
const SHEET = sheet();
const PLUME_F = sheet([1, 0.6, 1]);

const PLUME = [[-3.2, 32.4], [-2.0, 34.3], [-0.3, 36], [0.4, 37.8], [-0.6, 39.3], [-2.8, 39.9], [-5.5, 39.6], [-7.6, 38.4],
  [-8.4, 36.6], [-7.6, 35.2]].map(([x, z]) => [x, 0, z]);
const PLUME_R = [1.0, 1.1, 1.2, 1.3, 1.3, 1.3, 1.2, 1.1, 0.9, 0.55];
const st = (pts) => pts.map(([x, y, z]) => [x, y, z - 0.17 * y]);
const STRA = st([[4.5, 3, 15.2], [6.5, 4, 16.6], [8.5, 5, 17.2], [10.5, 6, 17], [12.3, 6.5, 15.8]]);
const STRB = st([[4.8, 3, 13.5], [6.5, 4, 12.7], [8.3, 5, 11.6], [9.8, 6, 10.2], [10.9, 6.5, 8.8]]);
const TUFTA = [[12.3, 6.5, 14.7], [15.9, 7, 9.6], 1.25];
const TUFTB = [[10.9, 6.5, 7.7], [12.6, 7, 4.1], 1.05];
const trail = [['trailA1', 'trailA2', 'trailA3'], ['trailB1', 'trailB2', 'trailB3']];

const WING_P = [9.4, -2.0, 12.6];
// the wing frame (translate(WING_P) rotate([0, -6, -20])): a covert ell and four teardrop flight feathers below it
const WING_F = subFrame(WING_P, [0, -6, -20]);
const COVERT = [[2.5, 6.6, 7.9], [0, 0, 0.5]];
const FEATHERS = [[-4.2, 3.9, -7], [-1.4, 3.7, -2], [1.4, 3.4, 2], [4.2, 3.0, 7]];
const featherAt = ([y]) => [2.5 * Math.sqrt(Math.max(0.05, 1 - (y / 6.6) ** 2 - (5 / 8.4) ** 2)) - 0.45, y, -5.0];
const BODY = [[3, 4.5], [6, 5.5], [7.8, 7], [9, 10], [9.2, 13], [8.6, 16], [7.2, 19], [6, 21], [4.5, 22.5]];
// the lathe: radial distance over the profile's radius at that height (1 on the surface)
function bodyD([x, y, z]) {
  if (z <= BODY[0][1]) return 1 + (BODY[0][1] - z) / 2 + Math.hypot(x, y) / 9;
  if (z >= BODY[BODY.length - 1][1]) return 1 + (z - BODY[BODY.length - 1][1]) / 2;
  let i = 0;
  while (BODY[i + 1][1] < z) i++;
  const [r0, z0] = BODY[i]; const [r1, z1] = BODY[i + 1];
  return Math.hypot(x, y) / (r0 + ((r1 - r0) * (z - z0)) / (z1 - z0));
}
// the ruff's twelve points (as the scad's loop)
const RUFF = Array.from({ length: 12 }, (_, k) => {
  const a = (k * 30 * Math.PI) / 180; const s = Math.abs(Math.sin(a));
  const droop = ((58 - 75 * s * s + (Math.cos(a) > 0 ? 0 : 20) * (1 - s)) * Math.PI) / 180;
  const L = Math.cos(a) < -0.9 ? 5.2 : 3.6; const r0 = 6.2;
  return limb([r0 * Math.sin(a), -r0 * Math.cos(a), 20.8],
    [(r0 + L * Math.cos(droop)) * Math.sin(a), -(r0 + L * Math.cos(droop)) * Math.cos(a), 20.8 - L * Math.sin(droop)], 1.4, 0.4);
});

// eyes inside rotate([0, 0, 5]): rim 2.2 x 1.0 x 2.55
const FACE = subFrame([0, 0, 0], [0, 0, 5]);
const face = eyeKit({
  eyes: [
    { side: 'L', at: [3.55, -5.45, 24.7], size: 2.2, yaw: 16, flat: 0.45, squash: 0.7, frame: FACE },
    { side: 'R', at: [-3.55, -5.45, 24.7], size: 2.2, yaw: -16, flat: 0.45, squash: 0.7, frame: FACE },
  ],
  skin: CREAM,
});

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...pair('leg*', 'root', [4.4, -0.1, 6]),
  { name: 'body', parent: 'root', at: [0, 0, 5] },
  { name: 'head', parent: 'body', at: [0, 0, 21] },
  { name: 'crest1', parent: 'head', at: PLUME_F.world(PLUME[0]) },
  { name: 'crest2', parent: 'crest1', at: PLUME_F.world(PLUME[3]) },
  { name: 'crest3', parent: 'crest2', at: PLUME_F.world(PLUME[6]) },
  ...pair('wing*', 'body', [8.8, -2, 19]),
  ...[STRA, STRB].flatMap((pts, k) => trail[k].map((name, i) => ({ name, parent: i === 0 ? 'body' : trail[k][i - 1], at: SHEET.world(pts[2 * i]) }))),
  ...face.joints,
];

const parts = [
  ['body', any(bodyD, ell([7, 6.6, 1.7], [0, 0, 20.8]), ...RUFF)],
  ['head', any(ell([7.9, 7, 6.6], [0, 0, 26.3]), inFrame(FACE, limb([0, -5, 22.3], [0, -7.9, 21.3], 1.9, 0.35)))],
  ['wing*', inFrame(WING_F, any(ell(COVERT[0], COVERT[1]),
    ...FEATHERS.map((f) => petal([1.0, 2.3, f[1] + 0.4], featherAt(f), [f[2], 0, 0]))))],
  ...chain(['crest1', 'crest1', 'crest1', 'crest2', 'crest2', 'crest2', 'crest3', 'crest3', 'crest3'], PLUME, PLUME_R)
    .map(([n, t]) => [n, inFrame(PLUME_F, t)]),
  ...chain(['trailA1', 'trailA1', 'trailA2', 'trailA2'], STRA, [0.85, 0.8, 0.75, 0.75, 0.7]).map(([n, t]) => [n, inFrame(SHEET, t)]),
  ['trailA3', inFrame(SHEET, limb(TUFTA[0], TUFTA[1], TUFTA[2], 0.4))],
  ...chain(['trailB1', 'trailB1', 'trailB2', 'trailB2'], STRB, [0.85, 0.8, 0.75, 0.7, 0.65]).map(([n, t]) => [n, inFrame(SHEET, t)]),
  ['trailB3', inFrame(SHEET, limb(TUFTB[0], TUFTB[1], TUFTB[2], 0.4))],
];

function assign(c, rgb) {
  if (near(rgb, ORANGE) && c[2] < 8) return c[0] >= 0 ? 'legL' : 'legR';
  if (!isAny(rgb, [TAN, CREAM, RED, BAND])) return 'head';          // eyes and beak
  return pick(c, parts);
}

// the wings are folded (pivot at the shoulder, hanging): ry < 0 swings them out from the sides
const clips = birdClips({ face, crest: ['crest1', 'crest2', 'crest3'], trail, flapUp: 50 });

// fidget: puffs up its ruff and chirps, the plume bobbing, then shakes it all down
clips.idle_puff = {
  seconds: 2.2,
  pose: (t, u) => {
    const puff = K(u, [[0, 0], [0.2, 1], [0.6, 1], [0.72, 0]]);
    const chirp = Math.max(0, Math.sin(TAU * 3 * ((u - 0.22) / 0.36))) * win(u, 0.22, 0.58, 0.03);
    const sh = Math.sin(TAU * 9 * u) * win(u, 0.72, 0.95, 0.03);
    return merge({
      body: { r: [-3 * puff, 4 * sh, 0], s: [1 + 0.05 * puff, 1 + 0.05 * puff, 1 + 0.02 * puff] },
      head: { r: [-10 * chirp, 6 * sh, 0] },
      crest1: { r: [6 * chirp + 4 * sh, 0, 0] },
      crest2: { r: [8 * chirp, 0, 0] },
      ...face.pose(chirp > 0.3 ? 'happy' : 'open', blinks(u, [[0.12, 0.16]])),
      wingL: { r: [0, -10 * puff + 10 * sh, 0] },
      wingR: { r: [0, 10 * puff - 10 * sh, 0] },
    }, ...trail.map((ch) => Object.fromEntries(ch.map((n, i) => [n, { r: [0, 0, 8 * sh * (1 + 0.3 * i) + 3 * osc(u, 2)] }]))));
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

// Moflame's rig: a fire pup on four legs in the game stance, the body along Y with the legs under it, a round head
// facing -Y with ears out to the sides, a flame streaming back off the crown (mane chain) and a long flame off the
// rump (tail chain). Numbers are scad/moflame.scad's. The clips are the quadruped template's.
import { rigDef } from './lib/anim.mjs';
import { eyeKit, mirrorEye } from './lib/face.mjs';
import { blobD, capD, chainHit, closest, ellD, isAny, near, subFrame } from './lib/geo.mjs';
import { quadrupedClips } from './lib/quadruped.mjs';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mx = (p) => [-p[0], p[1], p[2]];

const COAT = [0.71, 0.4, 0.25];
const HEAD_ONLY = [[0.88, 0.81, 0.72], [0.96, 0.95, 0.92], [0.62, 0.62, 0.62], [1, 1, 1], [0.58, 0.45, 0.15]];   // jaw band, teeth, eyes, hair
const EAR = [[0.55, 0.37, 0.17], [0.37, 0.3, 0.1]];   // the ear and its dark tip (the dark one is also hair)
const INK = [0.06, 0.06, 0.06];
const FLAMES = [[0.84, 0.09, 0.07], [0.97, 0.58, 0.11], [0.97, 0.81, 0.29]];

const TORSO = [[[5.4, 6.0, 6.4], [0, -4.5, 17.6]], [[5.2, 5.0, 5.8], [0, 2.0, 16.8]], [[5.6, 5.5, 5.8], [0, 8.0, 16.6]]];
const TAIL_ROOT = [0, 12.4, 19.8];
const NECK = [0, -8.5, 22];
const RUFF = [0, -10.5, 17.6];
const LEGF = [[3.6, -5.5, 13.0], [3.6, -6.0, 6.0], [3.6, -7.2, 1.4]];
const LEGH = [[4.2, 8.5, 13.6], [3.9, 10.4, 5.6], [3.9, 8.8, 1.4]];
const RF = [2.8, 3.2, 3.6];
const RH = [3.0, 4.2, 4.6];
const LEGS = [['legFL', LEGF, RF], ['legFR', LEGF.map(mx), RF], ['legBL', LEGH, RH], ['legBR', LEGH.map(mx), RH]];
const HEAD = [0, -12, 27];
const H = subFrame(HEAD, [0, 0, 0], 1.15);

// the flames' centre lines, as fc() / fw() in the scad: root, length L, height H, rise, width B
const fc = (L, rise, t) => [0, L * t, rise * (1 - (1 - t) * (1 - t))];
const fw = (Hh, t) => (Hh / 2) * (0.7 + 0.5 * Math.sin(Math.PI * t)) * (1 - t ** 1.6) + 0.3;
const flameLine = (root, L, Hh, rise, k) => {
  const ts = Array.from({ length: k + 1 }, (_, i) => (i / k) * 1.1);
  return { pts: ts.map((t) => add(root, fc(L, rise, Math.min(t, 1)).map((v, j) => (j === 1 ? L * t : v)))), rs: ts.map((t) => Math.max(fw(Hh, Math.min(t, 0.95)) * 1.9, 2.5)) };
};
const MANE = flameLine([0, -8.6, 32.4], 21, 9.0, 2.8, 4);
const TAIL = flameLine([0, 12.6, 21.0], 29, 11.5, 5.0, 5);
const mane = ['mane1', 'mane2', 'mane3', 'mane4'];
const tail = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'];

const eyeL = { side: 'L', at: [3.4, -5.05, -2.3], size: 1.5, squash: 0.75, frame: H };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: COAT });

const joints = [
  { name: 'root', at: [0, 1.5, 0] },
  ...LEGS.map(([name, L]) => ({ name, parent: 'root', at: L[0] })),
  { name: 'body', parent: 'root', at: TORSO[1][1] },
  { name: 'head', parent: 'body', at: H.world([0, 2.0, -4.5]) },
  { name: 'earL', parent: 'head', at: H.world([5.4, 0.4, 2.0]) },
  { name: 'earR', parent: 'head', at: H.world([-5.4, 0.4, 2.0]) },
  ...mane.map((name, i) => ({ name, parent: i === 0 ? 'head' : mane[i - 1], at: MANE.pts[i] })),
  ...tail.map((name, i) => ({ name, parent: i === 0 ? 'body' : tail[i - 1], at: TAIL.pts[i] })),
  ...face.joints,
];

// the head: the scad's round skull (an ellipsoid, the cheeks and a face disc) and the muzzle, as ellipsoids a little past their surface
const headD = (h) => Math.min(ellD(h, [6.8, 5.8, 7.0], [0, -0.3, 0.1]), ellD(h, [3.8, 2.6, 2.6], [0, -3.4, -4.0]));
const earD = (h) => capD([Math.abs(h[0]), h[1], h[2]], [5.4, 0.4, 2.0], [10.0, 0.6, 3.4], 2.4, 0.8);

function assign(c, rgb) {
  const h = H.local(c);
  if (isAny(rgb, FLAMES, 0.05)) {
    const m = chainHit(c, MANE.pts, MANE.rs);
    const t = chainHit(c, TAIL.pts, TAIL.rs);
    return m.d < t.d ? mane[Math.min(3, m.i)] : tail[Math.min(4, t.i)];
  }
  if (isAny(rgb, EAR, 0.03) && Math.abs(h[0]) > 5.8 && h[2] < 4.8 && earD(h) < 1.3) return h[0] > 0 ? 'earL' : 'earR';
  if (isAny(rgb, EAR, 0.03) || isAny(rgb, HEAD_ONLY, 0.03)) return 'head';
  if (near(rgb, INK, 0.03) && headD(h) < 1.2) return 'head';   // eye rings, nose, mouth; the stripes are the body's
  return closest([
    ['body', Math.min(blobD(c, TORSO), ellD(c, [4.4, 4.0, 5.0], NECK), ellD(c, [5.8, 3.8, 5.4], RUFF) * 0.9, ellD(c, [2.8, 3.0, 2.8], TAIL_ROOT))],
    ...LEGS.map(([name, L, r]) => [name, Math.min(
      ellD(c, r, L[0]) * 1.05,
      capD(c, add(L[0], [0, 0, -1]), L[1], 2.6, 2.3),
      capD(c, L[1], add(L[2], [0, 0.4, 0.9]), 2.3, 2.0),
      ellD(c, [2.3, 2.7, 1.4], L[2]),
      ellD(c, [3.4, 1.4, 1.0], add(L[2], [0, -2.1, -0.5])),
    )]),
    ['head', headD(h)],
  ]);
}

const clips = quadrupedClips({ face, tail, mane, hipH: 13, stride: 14, flicker: 0.16 });

export default rigDef({ joints, assign, extras: face.extras, clips });

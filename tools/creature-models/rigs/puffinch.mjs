// Puffinch's rig: a round chick (the egg body is its head too), stubby wings held out sideways, a crest of four flat
// feathers and two ribbon tail feathers looping down to the ground. Numbers are scad/puffinch.scad's.
import { rigDef } from './lib/anim.mjs';
import { birdClips } from './lib/bird.mjs';
import { eyeKit } from './lib/face.mjs';
import { capD, chainHit, closest, fold, isAny, near, plateD, side } from './lib/geo.mjs';

const TAN = [0.83, 0.64, 0.33];
const CREAM = [0.95, 0.88, 0.71];
const CHEV = [0.85, 0.73, 0.51];
const ORANGE = [0.95, 0.55, 0.18];

const OX = 3.25;
const BZ = 19.2;
const C30 = Math.cos(Math.PI / 6);
const S30 = 0.5;
// pp(0) translate([OX, 0, 0]): sheet x, depth, z -> scad.
const pp = ([x, y, z]) => [x * C30 - y * S30, x * S30 + y * C30, z];

// The egg (lathe of a superellipse): 1 on its surface.
function bodyD([x, y, z]) {
  const t = (z - BZ) / 14.6;
  const e = t < 0 ? 2.5 : 2.1;
  return ((Math.hypot(x, y) / 13.5) ** e + Math.abs(t) ** e) ** (1 / e);
}

const CREST = [[[-4.2, 0, 32], [-6.5, 0, 37.2], 1.3], [[-3.2, 0, 32.5], [-3.0, 0, 39.3], 1.45],
  [[-2.5, 0, 32.5], [-0.2, 0, 37.4], 1.3], [[-1.8, 0, 32], [2.4, 0, 36.4], 1.25]]
  .map(([a, b, w]) => [pp([a[0] + OX, a[1], a[2]]), pp([b[0] + OX, b[1], b[2]]), w]);

const WING = [[9, 22.5], [14.7, 21.8], [16.5, 22.3], [20.8, 22.7], [21.3, 21.3], [20.3, 20], [20.3, 17.6], [18.4, 16.2],
  [16.6, 14.9], [14.8, 13.3], [12.5, 13.6], [9, 15]];

const RIBA = [[7.3, 3, 10.8], [11, 5, 11.6], [14.5, 7, 11.6], [17, 8, 10.3], [16.3, 9, 8], [15, 10, 6.5], [17.5, 11, 4.6],
  [20, 12, 4.4], [22.6, 13, 4.0]];
const RIBB = [[6.6, 3, 8], [9, 5, 7], [12.5, 7, 6.6], [12, 8, 4.5], [11.8, 9, 2.3], [13, 10, 1.4], [15.5, 11, 1.1]];
// Half-widths of the flat ribbon bands (scad RIBAW / RIBBW).
const RIBW = [[1.55, 1.5, 1.5, 1.55, 1.5, 1.5, 1.6, 1.75, 1.9], [1.55, 1.5, 1.5, 1.5, 1.7, 2.0, 1.9]];
const RIBBONS = [RIBA, RIBB].map((pts) => pts.map((p) => pp([p[0] + OX, p[1], Math.max(0.6, p[2] - 0.17 * p[1])])));
// One joint per two links.
const trail = RIBBONS.map((pts, k) => Array.from({ length: Math.ceil((pts.length - 1) / 2) }, (_, i) => `trail${'AB'[k]}${i + 1}`));

// The eyes sit in the face frame, turned 7 deg towards +X: (+-5.2, -11.3, 23), yaw 7 +- 16; rim 3.2 x 1.4 x 3.7.
const FACE = (7 * Math.PI) / 180;
const faceAt = (x, y, z) => [x * Math.cos(FACE) - y * Math.sin(FACE), x * Math.sin(FACE) + y * Math.cos(FACE), z];
const face = eyeKit({
  eyes: [
    { side: 'L', at: faceAt(5.2, -11.3, 23), size: 3.2, yaw: 23, flat: 0.44, squash: 0.63 },
    { side: 'R', at: faceAt(-5.2, -11.3, 23), size: 3.2, yaw: -9, flat: 0.44, squash: 0.63 },
  ],
  parent: 'body',
  skin: CREAM,
});

const A25 = (25 * Math.PI) / 180;   // the feet are turned 25 deg; the foot ball sits 0.3 behind the foot point
const FOOT_L = [6.5 - 0.3 * Math.sin(A25), -3.8 + 0.3 * Math.cos(A25), 4];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [FOOT_L[0], FOOT_L[1], 5] },
  { name: 'legR', parent: 'root', at: [-FOOT_L[0], FOOT_L[1], 5] },
  { name: 'body', parent: 'root', at: [0, -1, 5] },
  { name: 'wingL', parent: 'body', at: [11.5, 1, 18.5] },
  { name: 'wingR', parent: 'body', at: [-11.5, 1, 18.5] },
  { name: 'crest1', parent: 'body', at: CREST[1][0] },
  ...RIBBONS.flatMap((pts, k) => trail[k].map((name, i) => ({ name, parent: i === 0 ? 'root' : trail[k][i - 1], at: pts[2 * i] }))),
  ...face.joints,
];

function assign(c, rgb) {
  const f = fold(c);
  const S = side(c);
  if (near(rgb, ORANGE) && c[2] < 8) return `leg${S}`;
  if (!isAny(rgb, [TAN, CREAM, CHEV])) return 'body';          // eyes, beak, mouth
  const rib = RIBBONS.map((pts, k) => chainHit(c, pts, RIBW[k]));
  return closest([
    ['body', bodyD(c) / 1.012],
    [`wing${S}`, plateD([f[0], f[1] - 1, f[2]], WING, 1.7)],
    ['crest1', Math.min(...CREST.map(([a, b, w]) => capD(c, a, b, w, 0.7)))],
    ...rib.map((h, k) => [trail[k][Math.floor(h.i / 2)], h.d]),
  ]);
}

const clips = birdClips({ face, crest: ['crest1'], trail, flapUp: 85 });

export default rigDef({ joints, assign, extras: face.extras, clips });

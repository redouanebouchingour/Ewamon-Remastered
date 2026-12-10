// Tuskling's rig: a baby woolly mammoth on four short legs straight under its body, its big head looking straight
// ahead (-Y): a lumpy snow cap, big cream eyes with blue irises, round ears, a trunk curling up in front of the face
// (a three-link chain passed as the template's mane), ice tusks, a shaggy coat with a hem of soft round tufts round
// the belly, fur on the legs, a tufted tail. Numbers are scad/tuskling.scad's; the fur locks are rebuilt here with the scad's own jitter.
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, chain, ell, limb, pick } from './lib/biped.mjs';
import { eyeKit, mirrorEye } from './lib/face.mjs';
import { capD, isAny, near, petalD, subFrame } from './lib/geo.mjs';
import { legs, quadrupedClips } from './lib/quadruped.mjs';

const FUR = [0.64, 0.39, 0.24];
const FEET = [[0.36, 0.37, 0.4], [0.5, 0.51, 0.54]];
const HEADCOL = [[0.76, 0.9, 0.95], [0.65, 0.82, 0.89], [0.72, 0.88, 0.96], [0.48, 0.73, 0.85], [0.95, 0.87, 0.68],
  [0.3, 0.56, 0.74], [0.45, 0.74, 0.88], [0.09, 0.28, 0.47], [1, 1, 1]];
const NOSTRIL = [0.26, 0.17, 0.12];
const CHEST = [[9.8, 9, 9], [0, -4, 13.2]];
const RUMP = [[9.2, 8.5, 8.2], [0, 11.5, 12.6]];
const HC = [0, -2, 26.5];
const HR = [12.5, 11.5, 11];
const NECK = [[10, 8, 6], [HC[0], HC[1] + 2, HC[2] - 5]];
const LEGS = [['legFL', 5.8, -7], ['legFR', -5.8, -7], ['legBL', 5.8, 12.5], ['legBR', -5.8, 12.5]];
const TAIL = [[0, 19, 14.6], [0, 21.9, 14], [0, 23.3, 12]];
// the head block: translate(HC), no turn
const headF = subFrame(HC, [0, 0, 0], 1);
const W = (p) => headF.world(p);
const EYE = [7.95, -8.4, -2.7];
const EYE_S = 1.12;
const TRUNK = [[0, -10.2, -4.6], [0, -14.6, -6.2], [-0.8, -18.6, -5.2], [-1.6, -20.4, -1.4], [-2.2, -20.1, 2.6], [-2.4, -18.6, 5.8]];
const TRUNK_R = [3.4, 3.1, 2.8, 2.6, 2.35, 2.15];
const TUSK = [[4.4, -10.8, -8.4], [5.5, -13.8, -10.6], [6.6, -16.4, -10.5], [7.1, -18, -8.7]];
const TUSK_R = [1.95, 1.85, 1.55, 1.05];
const trunk = ['trunk1', 'trunk2', 'trunk3'];

// lib's lock(p, az, len, w, tilt): a soft round tuft from p reaching `len` down (its end a ball 0.72 w round, centred
// 0.24 w above that), flaring out by `tilt`, as a capsule test
const D = Math.PI / 180;
const sind = (a) => Math.sin(a * D);
const cosd = (a) => Math.cos(a * D);
const rnd = (i) => { const v = sind(i * 127.1 + 31.7) * 437.585; return v - Math.floor(v); };
const pick3 = (i, a, b, c) => [a, b, c][((i % 3) + 3) % 3];
const lock = (p, az, len, w, tilt = 14) => {
  const L = len - 0.24 * w;
  const e = [p[0] + L * sind(tilt) * sind(az), p[1] - L * sind(tilt) * cosd(az), p[2] - L * cosd(tilt)];
  return (c) => capD(c, p, e, w, w * 0.72);
};
// the coat's hem (a ring of tufts round the belly) and the flank shag, as in the scad
const COAT = [[[10.2, 9.6, 4.4], [0, -4, 11.4]], [[9.6, 9, 4.2], [0, 11.5, 11]]];
const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
const ringP = (t, rx, ry, cy, e = 0.55) => [rx * sgn(sind(t)) * Math.abs(sind(t)) ** e, cy - ry * sgn(cosd(t)) * Math.abs(cosd(t)) ** e];
const bodyLocks = [];
const HEM_N = 20;
for (let i = 0; i < HEM_N; i++) {
  const t = (i * 360) / HEM_N + 4 * (rnd(i + 40) - 0.5);
  const q = ringP(t, 8.4, 14.8, 3.6);
  bodyLocks.push(lock([q[0], q[1], 10.6], t, 3.4 + 1.6 * rnd(i + 3), 3.2 + 0.5 * rnd(i + 2), 18 + 8 * rnd(i + 4)));
}
for (const s of [-1, 1]) {
  for (let r = 0; r <= 1; r++) {
    for (let i = 0; i <= 3; i++) {
      const j = i * 3 + r * 13 + (s > 0 ? 0 : 29);
      const y = -7 + i * 5.6 + r * 2.8 + 1.2 * (rnd(j) - 0.5);
      bodyLocks.push(lock([s * (r === 0 ? 7.9 : 6.6), y, (r === 0 ? 15.4 : 18.6) + rnd(j + 1)], s * (90 + 10 * (rnd(j + 2) - 0.5)), 2.4 + rnd(j + 3), 2.5, 12));
    }
  }
}
const headLocks = [];
for (const s of [-1, 1]) {
  for (let k = 0; k <= 2; k++) {
    const a = 60 + k * 38;
    headLocks.push(lock([HC[0] + s * 9.6 * sind(a), HC[1] - 8.8 * cosd(a), HC[2] - 5.8], s * a, pick3(k + (s > 0 ? 0 : 1), 3.6, 4.4, 3), 3.2, 18));
  }
}
const legLocks = (x, y) => [0, 1, 2].map((k) => {
  const az = (x > 0 ? 1 : -1) * [90, 25, 155][k];
  return lock([x + 3 * sind(az), y - 3 * cosd(az), 7.6], az, pick3(k, 3.2, 2.6, 3.4), 2.3);
});

// the scad's eye is a cream disc [2.9, 1.5, 4.05] x 1.12 with the iris on its front edge; the lid covers both
const eyeL = { side: 'L', at: EYE, size: 3 * EYE_S, yaw: 40, flat: 0.45, frame: headF };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: FUR, lid: [1.4, 1, 1.2] });

const joints = [
  { name: 'root', at: [0, 3, 0] },
  ...LEGS.map(([name, x, y]) => ({ name, parent: 'root', at: [x, y, 9] })),
  { name: 'body', parent: 'root', at: [0, 3, 9] },
  { name: 'head', parent: 'body', at: W([0, 4, -8]) },
  { name: 'earL', parent: 'head', at: W([11.4, 1, -4.6]) },
  { name: 'earR', parent: 'head', at: W([-11.4, 1, -4.6]) },
  ...trunk.map((name, i) => ({ name, parent: i === 0 ? 'head' : trunk[i - 1], at: W(TRUNK[[0, 2, 3][i]]) })),
  { name: 'tail1', parent: 'body', at: TAIL[0] },
  ...face.joints,
];

const inHead = (test) => (c) => test(headF.local(c));
const leg = (x, y) => any(limb([x, y, 9], [x, y, 3], 3.5, 3.3), ell([3.4, 3.4, 1.6], [x, y, 1.4]), ...legLocks(x, y));
const parts = [
  ...LEGS.map(([name, x, y]) => [name, leg(x, y)]),
  ['body', any(ell(...CHEST), ell(...RUMP), ell([9.6, 9, 8.7], [0, 3.75, 12.9]), ell(...NECK), ell(...COAT[0]),
    ell(...COAT[1]), ell([9.9, 9.3, 4.3], [0, 3.75, 11.2]), ...bodyLocks)],
  ['head', any(ell(HR, HC), ell([7, 5.5, 4.5], W([0, -10.5, -7.5])), ...headLocks,
    inHead(any(...TUSK.slice(1).flatMap((p, i) => [limb(TUSK[i], p, TUSK_R[i], TUSK_R[i + 1]),
      limb([-TUSK[i][0], TUSK[i][1], TUSK[i][2]], [-p[0], p[1], p[2]], TUSK_R[i], TUSK_R[i + 1])]))))],
  ['earL', inHead((c) => petalD(c, [1.4, 4.4, 5.2], [12.2, 0.6, -4.6], [0, 0, -35]))],
  ['earR', inHead((c) => petalD(c, [1.4, 4.4, 5.2], [-12.2, 0.6, -4.6], [0, 0, 35]))],
  ...TRUNK.slice(1).map((p, i) => [trunk[[0, 0, 1, 2, 2][i]], inHead(limb(TRUNK[i], p, TRUNK_R[i], TRUNK_R[i + 1]))]),
  ...chain(['tail1'], TAIL, [1.9, 1.6, 1.35]),
  ['tail1', lock([0, 23.5, 12.2], 180, 3.2, 1.6, 20)],
];

function assign(c, rgb) {
  if (isAny(rgb, FEET, 0.03)) return pick(c, parts.slice(0, 4));
  if (near(rgb, NOSTRIL, 0.03)) return 'trunk3';
  if (isAny(rgb, HEADCOL, 0.03)) return 'head';
  return pick(c, parts);
}

const clips = {
  ...quadrupedClips({ face, tail: ['tail1'], mane: trunk, hipH: 9, stride: 16 }),

  // fidget: swings its trunk up and gives a tiny trumpet, bouncing on its front feet, ^ ^
  idle_toot: {
    seconds: 2.2,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.2, 1], [0.62, 1], [0.8, 0]]);
      const bnc = Math.abs(Math.sin(TAU * 3 * u)) * win(u, 0.22, 0.6, 0.04);
      return merge({
        body: { r: [-4 * bnc, 0, 0] },
        head: { r: [-8 * up, 0, 0] },
        ...Object.fromEntries(trunk.map((n, i) => [n, { r: [-20 * up * (1 + 0.3 * i), 0, 0] }])),
        ...legs({ r: [-10 * bnc, 0, 0] }, { r: [0, 0, 0] }),
        ...face.pose(up > 0.5 ? 'happy' : 'open'),
        earL: { r: [0, 0, -20 * up + 6 * osc(u, 6) * up] },
        earR: { r: [0, 0, 20 * up - 6 * osc(u, 6) * up] },
      });
    },
  },

  // fidget: flaps its round ears like fans and shakes the snow cap
  idle_ears: {
    seconds: 1.6,
    pose: (t, u) => {
      const on = win(u, 0.08, 0.84, 0.06);
      const fl = Math.sin(TAU * 5 * u) * on;
      return merge({
        head: { r: [0, 3 * fl, 0] },
        earL: { r: [0, 0, -26 * on - 14 * fl] },
        earR: { r: [0, 0, 26 * on + 14 * fl] },
        ...face.pose(on > 0.4 ? 'shut' : 'open'),
      });
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

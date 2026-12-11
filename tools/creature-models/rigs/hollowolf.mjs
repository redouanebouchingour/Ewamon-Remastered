// Hollowolf's rig: a lean upright werewolf. Both arms held a little out: the +X hand curled (L), the -X hand open
// (R) with three orbs floating over it that circle it (the `orbit` joint), the mane's cascade down the back as a
// two-link cape, a big brush tail trailing behind and two glowing eyes in the blindfold. Numbers are
// scad/hollowolf.scad's (sprite-match remodel, 2026-11-04; game stance 2026-12-09: head straight, limbs, ears and
// mane mirrored, the tail along +Y; soft layered mane 2026-12-10).
import { K, TAU, both, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, blob, chain, ell, inFrame, limb, pick, spike } from './lib/biped.mjs';
import { subFrame } from './lib/geo.mjs';
import { eyeKit, blinks } from './lib/face.mjs';

const MASK = [0.06, 0.06, 0.13];
const add = (a, b) => a.map((v, i) => v + b[i]);
// the tail's numbers as read off the side-on sheet; the scad's tailFrame() turns them TAIL_TURN about z round the rump
// and moves the rump to x = 0, so the brush runs along +Y
const TAIL_TURN = (57 * Math.PI) / 180;
const tf = (p) => {
  const x = p[0] - 2.6; const y = p[1] - 3.5;
  return [x * Math.cos(TAIL_TURN) - y * Math.sin(TAIL_TURN), 3.5 + x * Math.sin(TAIL_TURN) + y * Math.cos(TAIL_TURN), p[2]];
};
const TAIL = [[2.6, 3.5, 10.5], [6.5, 7.5, 6.8], [10.5, 9.5, 7.2], [13, 10, 11], [13.2, 9.8, 15.5]].map(tf);
const TAIL_R = [2.4, 3.0, 3.4, 3.1, 2.7];
const tails = ['tail1', 'tail2', 'tail3', 'tail4'];
const ORB_R = [-12.4, -7.0, 20.0]; const ORB_V = [-8.6, -7.8, 22.0]; const ORB_B = [-5.0, -8.2, 19.6];
const ORBIT = [-8.6, -7.4, 20.4];

// the head block: translate(HC)
const HC = [0, -4.5, 27.3];
const hf = subFrame(HC, [0, 0, 0]);
const EYE = [2.3, -2.75, -0.1];
const EAR = [[2.4, 0.8, 2.4], [4.0, 2.4, 9.2]];
const face = eyeKit({
  eyes: [
    { side: 'L', at: EYE, size: 1.0, yaw: 26, frame: hf },
    { side: 'R', at: [-EYE[0], EYE[1], EYE[2]], size: 1.0, yaw: -26, frame: hf },
  ],
  skin: MASK,
});
const earAt = (s) => hf.world([s * EAR[0][0], EAR[0][1], EAR[0][2]]);

const mx = (p, s) => [p[0] * s, p[1], p[2]];
// arms, mirrored: shoulder, elbow, wrist (+X); the +X hand curled, the -X one open, palm up
const ARM = [[4.6, -1.5, 21], [8.0, -0.6, 16.6], [8.4, -4.4, 15.4]];
const [SN, EN, WN] = ARM.map((p) => mx(p, 1));
const [SF, EF, WF] = ARM.map((p) => mx(p, -1));
const HAND_N = [8.4, -5.4, 15.2];
const PALM = [-8.4, -5.6, 15.8];
const FINGERS = [[[-9.8, -6.2, 16.4], [-11.2, -6.8, 18.0]], [[-9.0, -6.8, 16.6], [-9.6, -7.6, 18.6]],
  [[-8.0, -6.8, 16.6], [-7.6, -7.6, 18.6]], [[-7.0, -6.0, 16.2], [-5.8, -6.6, 17.6]]];
const LEG = [[3.4, 1, 11], [6.0, -2.0, 7.0], [6.6, 1.3, 3.4], [7.0, -1.3, 1.0], [0.2, -1]];
const legOf = (s) => [...LEG.slice(0, 4).map((p) => mx(p, s)), [LEG[4][0] * s, LEG[4][1]]];
const LEGS = { L: legOf(1), R: legOf(-1) };

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: LEGS.L[0] },
  { name: 'legR', parent: 'root', at: LEGS.R[0] },
  { name: 'body', parent: 'root', at: [0, 0.5, 12] },
  { name: 'head', parent: 'body', at: [0, -3.4, 25] },
  { name: 'earL', parent: 'head', at: earAt(1) },
  { name: 'earR', parent: 'head', at: earAt(-1) },
  { name: 'armL', parent: 'body', at: SN },
  { name: 'foreL', parent: 'armL', at: EN },
  { name: 'armR', parent: 'body', at: SF },
  { name: 'foreR', parent: 'armR', at: EF },
  { name: 'handR', parent: 'foreR', at: WF },
  { name: 'orbit', parent: 'foreR', at: ORBIT },
  { name: 'cape1', parent: 'body', at: [0, 4.5, 29] },
  { name: 'cape2', parent: 'cape1', at: [0, 6, 22] },
  { name: 'tail1', parent: 'body', at: TAIL[0] },
  { name: 'tail2', parent: 'tail1', at: TAIL[1] },
  { name: 'tail3', parent: 'tail2', at: TAIL[2] },
  { name: 'tail4', parent: 'tail3', at: TAIL[3] },
  ...face.joints,
];

// a tail plume lock (p0, p1, p2, w) as two tapering capsules
const lock = (m) => any(limb(m[0], m[1], m[3] * 0.45, m[3] * 0.36), limb(m[1], m[2], m[3] * 0.36, 0.3));
// the mane (polish 2026-12-10): lockAt() of the scad, each lock a ribbon over one of three shells: the crown mass
// (0), the skull (1, the fringe) and the tall back (2, the cascade)
const SHELL_C = [[0, 1.8, 32.2], [0, -3.5, 27.9], [0, 2.6, 23.5]];
const SHELL_R = [[6.6, 5.4, 6.0], [3.4, 3.8, 3.5], [3.8, 4.0, 9.0]];
const SHELL_S0 = [0.8, 0.97, 0.85];
const D2R = Math.PI / 180;
const lockAt = ([az0, el0, az1, el1, , , sT, sh, sM], t) => {
  const s0 = SHELL_S0[sh];
  const s = s0 * (1 - t) * (1 - t) + sM * 2 * t * (1 - t) + sT * t * t;
  const az = (az0 + (az1 - az0) * t) * D2R;
  const el = (el0 + (el1 - el0) * t) * D2R;
  const R = SHELL_R[sh];
  return SHELL_C[sh].map((v, i) => v + [R[0] * Math.sin(az) * Math.cos(el), R[1] * Math.cos(az) * Math.cos(el), R[2] * Math.sin(el)][i] * s);
};
// a lock as tapering capsules between its points at t = 0, 0.3, 0.6, 0.95
const lockPts = (m) => [0, 0.3, 0.6, 0.95].map((t) => lockAt(m, t));
const lockSegs = (q, w) => [limb(q[0], q[1], w * 0.6, w * 0.55), limb(q[1], q[2], w * 0.55, w * 0.4), limb(q[2], q[3], w * 0.4, 0.3)];
// [root az, el, tip az, el, half width, colour, tip scale, shell, middle scale]
const MANE_MID = [
  [180, 22, 180, 125, 2.8, 0, 2.5, 1, 1.15], [0, 74, 0, 40, 3.6, 1, 1.65, 0, 1.08], [0, 40, 0, 0, 3.8, 0, 1.65, 0, 1.08],
  [0, 55, 0, -80, 3.4, 0, 1.24, 2, 1.16],
];
const MANE_SIDE = [
  [156, 24, 140, 115, 2.6, 1, 2.5, 1, 1.15], [150, 58, 100, 85, 3.0, 0, 1.8, 0, 1.08], [125, 30, 85, 50, 3.6, 0, 2.2, 0, 1.1],
  [110, 50, 70, 62, 3.6, 1, 2.0, 0, 1.08], [100, 20, 70, 20, 3.6, 0, 2.1, 0, 1.1], [95, -2, 65, -20, 3.2, 1, 2.0, 0, 1.1],
  [80, 54, 45, 50, 3.6, 0, 1.9, 0, 1.08], [56, 66, 25, 50, 3.6, 0, 1.7, 0, 1.08], [70, 30, 40, 10, 3.4, 1, 1.9, 0, 1.08],
  [26, 58, 30, -68, 3.2, 2, 1.22, 2, 1.16], [14, 30, 22, -84, 2.6, 1, 1.26, 2, 1.18], [50, 50, 62, -60, 3.0, 0, 1.24, 2, 1.16],
  [76, 42, 90, -44, 2.8, 2, 1.2, 2, 1.16],
];
const MANE = [...MANE_MID, ...MANE_SIDE, ...MANE_SIDE.map((m) => [-m[0], m[1], -m[2], ...m.slice(3)])];
// crown and fringe locks ride the head; the cascade's segments are the cape, cape2 below z 22
const maneParts = (m) => {
  const q = lockPts(m);
  if (m[7] !== 2) return [['head', any(...lockSegs(q, m[4]))]];
  return lockSegs(q, m[4]).map((seg, i) => [(q[i][2] + q[i + 1][2]) / 2 > 22 ? 'cape1' : 'cape2', seg]);
};
// tail flame locks and fluff, in the sheet's numbers (tf() places them)
const TIP = [
  [[13, 9.8, 14.5], [12.8, 9.8, 17.5], [12, 9.8, 19.5], 4.4], [[14.4, 9.8, 14.5], [15.2, 9.8, 17], [15.6, 9.8, 18.6], 3.0],
  [[13, 8.3, 14.5], [12.8, 7.9, 17.5], [12.2, 7.7, 19.2], 3.4],
  [[13, 9.8, 16], [13.4, 9.8, 20.5], [11.6, 9.8, 25], 5.0], [[14.4, 9.8, 15.5], [15.8, 9.8, 19], [15.4, 9.8, 22.5], 3.4],
  [[11.8, 9.8, 16], [10.6, 9.8, 19.5], [9.6, 9.8, 21.5], 3.2], [[13, 11.4, 16.5], [13.2, 11.8, 20.5], [12.2, 11.8, 23.5], 3.6],
  [[13, 8.2, 16.5], [13, 7.9, 20], [11.8, 7.8, 23], 3.6],
];
const FLUFF = [
  [[5.5, 7, 4.6], [0.6, 0.8, -2.4]], [[8.5, 8.6, 4.2], [0.5, 0.8, -2.4]], [[11.5, 10, 4.8], [1.2, 0.6, -2.2]],
  [[15.2, 10.2, 8.5], [1.6, 0.4, -0.8]], [[15.4, 10.2, 12], [1.6, 0.3, 0.2]],
  [[8, 11, 8], [0, 2.4, -0.6]], [[12, 12.6, 9.5], [0.5, 2.4, 0]],
];
const fluffJoint = (p) => (p[0] < 7 ? 'tail1' : p[2] > 10 ? 'tail4' : p[0] < 11 ? 'tail2' : 'tail3');
const hemRing = (n0, n1, step, rx, ry, cy, z) => {
  const out = [];
  for (let a = n0; a <= n1; a += step) {
    const r = (a * Math.PI) / 180;
    out.push([rx * Math.sin(r), cy - ry * Math.cos(r), z]);
  }
  return out;
};
const HEM = hemRing(-130, 130, 26, 4.7, 4.1, -2.2, 19.6);
const CHEST = hemRing(-110, 110, 22, 4.6, 3.8, -1.5, 16.0);

const leg = (L) => any(limb(L[0], L[1], 2.7, 2.3), limb(L[1], L[2], 2.2, 1.6), limb(L[2], L[3], 1.6, 1.4),
  ell([2.6, 3.2, 1.4], [L[3][0], L[3][1], L[3][2] + 0.3]), limb(L[3], [L[3][0] + L[4][0] * 4.6, L[3][1] + L[4][1] * 4.6, 0.4], 1.4, 0.5));

const parts = [
  ['body', any(ell([4.4, 3.8, 3.4], [0, 0, 14]), ell([5.3, 4.3, 3.6], [0, -1.5, 17.8]), limb([0, -1.5, 19], [0, -3.5, 24], 2.8, 2.4),
    blob([[[3.2, 3.2, 0.9], [0, -3.4, 25]], [[5.1, 4.5, 1.4], [0, -2.2, 19.6]]]), ell([1.0, 0.7, 1.0], [0, -7.0, 18.9]))],
  ...HEM.map((p) => ['body', limb(p, [p[0] * 1.2, -2.2 + (p[1] + 2.2) * 1.2, p[2] - 3.8], 1.2, 0.4)]),
  ...CHEST.map((p) => ['body', limb(p, [p[0] * 1.15, -1.5 + (p[1] + 1.5) * 1.2, p[2] - 3.4], 1.15, 0.4)]),
  ['legL', leg(LEGS.L)],
  ['legR', leg(LEGS.R)],
  ['body', ell([4.6, 4.0, 3.0], [0, 1, 11.6])],
  ['head', inFrame(hf, any(ell([3.2, 3.6, 3.3], [0, 1, 0.6]), blob([[[2.6, 2.6, 2.2], [0, -2.5, 0.6]], [[1.8, 1.6, 1.6], [0, -4.8, 0.4]]]),
    blob([[[2.2, 2.4, 1.8], [0, -3, -1.5]], [[1.3, 1.3, 1.2], [0, -5.8, -1.9]]]), blob([[[1.9, 2.2, 1.1], [0, -2, -3]], [[0.9, 1, 0.6], [0, -5.2, -2.9]]]),
    ell([0.75, 0.6, 0.55], [0, -6.6, -1.75]), ell([1.1, 0.6, 1.2], EYE), ell([1.1, 0.6, 1.2], [-EYE[0], EYE[1], EYE[2]])))],
  ['earL', inFrame(hf, spike(EAR[0], EAR[1], 1.6))],
  ['earR', inFrame(hf, spike([-EAR[0][0], EAR[0][1], EAR[0][2]], [-EAR[1][0], EAR[1][1], EAR[1][2]], 1.6))],
  // the mane: the white crown mass and the fringe ride the head, the lilac fill and the cascade down the back are
  // the cape
  ['head', ell(SHELL_R[0], SHELL_C[0])],
  ['cape1', ell([3.6, 2.8, 3.6], [0, 4.0, 26])],
  ['cape2', ell([2.6, 2.0, 2.6], [0, 4.6, 19.5])],
  ...MANE.flatMap(maneParts),
  // +X arm, the hand curled
  ['armL', any(ell([2.1, 2.1, 2.1], SN), limb(SN, EN, 1.9, 1.6))],
  ['foreL', any(limb(EN, WN, 1.6, 1.3), ell([1.5, 1.6, 1.4], HAND_N),
    ...[-1, 0, 1].map((k) => limb([8.4 + 0.7 * k, -6.4, 14.8], [8.55 + 0.85 * k, -7.1, 13.5], 0.5, 0.3)),
    limb(add(EN, [0.6, 0.6, -0.4]), add(EN, [1.8, 1.6, -2.6]), 1.2, 0.4))],
  // -X arm, the hand open with the claws fanned
  ['armR', any(ell([2.1, 2.1, 2.1], SF), limb(SF, EF, 1.9, 1.6))],
  ['foreR', any(limb(EF, WF, 1.6, 1.3), limb(add(EF, [-0.6, 0.6, -0.4]), add(EF, [-1.8, 1.6, -2.6]), 1.2, 0.4))],
  ['handR', any(ell([1.7, 1.8, 1.0], PALM), ...FINGERS.map(([a, b]) => limb(a, b, 0.6, 0.3)))],
  ['orbit', any(ell([1.5, 1.5, 1.5], ORB_R), ell([2.3, 1.8, 2.3], ORB_V), ell([1.4, 1.4, 1.4], ORB_B))],
  // tail
  ...chain(tails, TAIL, TAIL_R),
  ...FLUFF.map(([p, d]) => [fluffJoint(p), limb(tf(p), tf([p[0] + d[0], p[1] + d[1], p[2] + d[2]]), 1.6, 0.4)]),
  ...TIP.map((m) => ['tail4', lock([tf(m[0]), tf(m[1]), tf(m[2]), m[3]])]),
];

// the orbs circle the claw: one turn per idle loop, faster when it shows off
const orbit = (deg) => ({ orbit: { r: [0, 0, deg] } });

const base = bipedClips({
  face, tail: tails, hipH: 11, stride: 20, armSwing: 14, hopScale: 0.7, hopH: 3.5, cape: ['cape1', 'cape2'],
  punch: { arm: [-30, 10, 0], fore: [70, 0, 0] },
  cheer: { arm: [-6, -60, 0], fore: [-8, 16, 0] },
  add: {
    idle: (t, u) => ({ ...orbit(360 * u), ...both('ear', { r: [2 * osc(u, 2, 0.3), 0, 0] }) }),
    idle_look: (t, u) => orbit(360 * u),
    celebrate: (t, u) => ({ ...orbit(720 * u), handR: { r: [0, 0, 20 * osc(u, 2)] } }),
    faint: (t, u) => orbit(-60 * smooth(u)),
    // the template flicks the tail forward on a hit; this brush curls up at the tip, so keep it behind
    hurt: (t, u) => Object.fromEntries(tails.map((n, i) => [n, { r: [-12 * K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.45]]) * (1 + 0.3 * i), 0, 0] }])),
    recoil: (t, u) => Object.fromEntries(tails.map((n, i) => [n, { r: [-7 * K(u, [[0, 0], [0.4, 1], [1, 0]]) * (1 + 0.3 * i), 0, 0] }])),
  },
});

const clips = {
  ...base,

  // fidget: it juggles the orbs round its claw faster and faster, watching them, then a flick and they settle
  idle_orbs: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = win(u, 0.05, 0.85, 0.12);
      return {
        body: { r: [0, 0, -6 * on] },
        head: { r: [-8 * on, -8 * on, -16 * on] },
        armR: { r: [-10 * on, -10 * on, 0] },
        handR: { r: [0, 0, 25 * osc(u, 3) * on] },
        ...orbit(720 * smooth(u)),
        ...face.pose('open', blinks(u, [[0.9, 0.95]])),
        ...both('ear', { r: [-8 * on, 0, 0] }),
        ...Object.fromEntries(tails.map((n, i) => [n, { r: [0, 0, 6 * osc(u, 2, -0.12 * i) * (1 + 0.3 * i)] }])),
      };
    },
  },
  // fidget: muzzle to the sky, a long silent howl, the brush tail curling up
  idle_howl: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.22, 1], [0.75, 1], [0.95, 0]]);
      const tr = Math.sin(TAU * 12 * u) * win(u, 0.25, 0.75, 0.05);
      return {
        body: { r: [-7 * on, 0, 0] },
        head: { r: [-30 * on + tr, 0, 0] },
        ...face.pose('open', 0.6 * on),
        ...both('ear', { r: [12 * on, 0, 0] }),
        ...orbit(360 * u),
        cape1: { r: [6 * on, 0, 0] },
        ...Object.fromEntries(tails.map((n, i) => [n, { r: [-5 * on, 0, 3 * tr] }])),
      };
    },
  },
};

export default rigDef({ joints, assign: (c) => pick(c, parts), extras: face.extras, clips });

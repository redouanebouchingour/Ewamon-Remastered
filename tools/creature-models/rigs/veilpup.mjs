// Veilpup's rig: a chubby navy wolf pup standing on two short legs, the far arm reaching out with red and blue wisps
// over its claws, the near paw at its chest by a cyan spark, a big white mane over a blindfolded head with two glowing
// eyes, tall ears and a dark brush tail with a white flame tip. The mane's lilac cascade down the back is a one-link
// cape. Numbers are scad/veilpup.scad's (sprite-match remodel, 2026-11-06; swept-lock mane 2026-11-11; game stance
// 2026-12-09: head straight, arms, legs, ears and mane mirrored, the tail trailing behind along +Y; soft layered mane
// 2026-12-10).
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, chain, ell, inFrame, limb, pick } from './lib/biped.mjs';
import { blinks, eyeKit } from './lib/face.mjs';
import { subFrame } from './lib/geo.mjs';

const MASK = [0.06, 0.06, 0.13];
const D2R = Math.PI / 180;
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);

// the head block: translate(HC) scale(HEAD_S)
const HC = [0, -3.4, 24.0];
const hf = subFrame(HC, [0, 0, 0], 1.18);
const EYE = [3.0, -3.75, -0.9];
const EAR = [[4.1, -0.2, 2.8], [4.0, 0.8, 8.4]];
const face = eyeKit({
  eyes: [
    { side: 'L', at: EYE, size: 1.25, yaw: 32, frame: hf },
    { side: 'R', at: [-EYE[0], EYE[1], EYE[2]], size: 1.25, yaw: -32, frame: hf },
  ],
  skin: MASK,
});
const earAt = (s) => hf.world([s * EAR[0][0], EAR[0][1], EAR[0][2]]);
const ear = (s) => {
  const b = [s * EAR[0][0], EAR[0][1], EAR[0][2]];
  const d = [s * EAR[1][0], EAR[1][1], EAR[1][2]];
  return inFrame(hf, any(limb(b, add(b, d, 0.5), 2.0, 1.2), limb(add(b, d, 0.5), add(b, d), 1.2, 0.3)));
};

const mx = (p, s) => [p[0] * s, p[1], p[2]];
const LEG = [[4.7, 0.4, 7.2], [6.2, -0.4, 2.2], [6.6, -1.8, 1.3], [0.25, -0.97]];
const legOf = (s) => [mx(LEG[0], s), mx(LEG[1], s), mx(LEG[2], s), [LEG[3][0] * s, LEG[3][1]]];
const LEGS = { L: legOf(1), R: legOf(-1) };
const leg = (L) => any(ell([3.6, 4.0, 4.2], L[0]), limb(add(L[0], [0, -0.4, -1.5]), L[1], 2.6, 2.1), ell([2.6, 3.4, 1.5], L[2]),
  limb(L[2], [L[2][0] + L[3][0] * 4.2, L[2][1] + L[3][1] * 4.2, 0.6], 1.4, 0.4));

// arms, mirrored: shoulder, elbow, wrist, paw (+X; the -X one mirrored), claws curled up; the wisps over the -X paw
const ARM = [[5.6, -0.6, 16.8], [8.2, -1.4, 13.0], [8.6, -4.4, 12.4], [8.4, -5.4, 12.6]];
const FING = [[[-1.0, -1.3, 0.4], [-0.2, -1.1, 1.2]], [[0, -1.5, 0.5], [0, -1.2, 1.3]], [[1.0, -1.3, 0.4], [0.2, -1.1, 1.2]],
  [[-1.6, -0.4, 0.9], [-0.6, -0.9, 1.1]]];
const [SN, EN, WN, PN] = ARM.map((p) => mx(p, 1));
const [SF, EF, WF, PF] = ARM.map((p) => mx(p, -1));
const claws = (s) => FING.map(([o, d]) => {
  const a = add(mx(ARM[3], s), mx(o, s));
  const dd = mx(d, s);
  return limb(add(a, dd, -0.4), add(a, dd, 1.2), 0.6, 0.2);
});
const WISPS = [[[-10.2, -8.0, 15.4], 3.2, 0.7, -0.7], [[-11.0, -7.2, 14.4], 2.2, 0.5, 0.5], [[-8.2, -8.4, 15.8], 2.8, 0.6, 0.4],
  [[-7.1, -8.0, 14.8], 2.0, 0.45, -0.4]];

// the ruff's hem rings
const ring = (a0, a1, step, cx, rx, cy, ry, z) => {
  const out = [];
  for (let a = a0; a <= a1; a += step) out.push([cx + rx * Math.sin(a * D2R), cy - ry * Math.cos(a * D2R), z]);
  return out;
};
const HEM = ring(-150, 150, 25, 0, 5.6, -1.0, 5.1, 16.2);
const UPPER = ring(-120, 120, 30, 0, 4.4, -1.5, 4.2, 19.6);

// the mane (polish 2026-12-10): lockAt() of the scad, each lock a ribbon laid over the skull (the fringe) or the
// soft mass behind it
const SK = [0, -2.8, 24.7];
const SKR = [6.4, 5.8, 5.8];
const MC = [0, 2.6, 30.6];
const MR = [8.4, 6.6, 7.2];
const lockAt = ([az0, el0, az1, el1, , , sT, onSk, sM], t) => {
  const s0 = onSk ? 0.97 : 0.8;
  const s = s0 * (1 - t) * (1 - t) + sM * 2 * t * (1 - t) + sT * t * t;
  const az = (az0 + (az1 - az0) * t) * D2R;
  const el = (el0 + (el1 - el0) * t) * D2R;
  const [C, R] = onSk ? [SK, SKR] : [MC, MR];
  return add(C, [R[0] * Math.sin(az) * Math.cos(el), R[1] * Math.cos(az) * Math.cos(el), R[2] * Math.sin(el)], s);
};
const maneLock = (m) => {
  const q = [0, 0.3, 0.6, 0.95].map((t) => lockAt(m, t));
  const w = m[4];
  return any(limb(q[0], q[1], w * 0.55, w * 0.5), limb(q[1], q[2], w * 0.5, w * 0.36), limb(q[2], q[3], w * 0.36, 0.3));
};
// [root az, el, tip az, el, half width, colour, tip scale, on the skull, middle scale]
const MANE_MID = [
  [180, 4, 180, 92, 3.6, 0, 1.9, 1, 1.2], [0, 74, 0, 40, 4.2, 1, 1.4, 0, 1.08], [0, 42, 0, -2, 4.4, 0, 1.4, 0, 1.08],
  [0, 10, 0, -76, 4.4, 1, 1.5, 0, 1.08],
];
const MANE_SIDE = [
  [158, 6, 132, 72, 3.6, 0, 1.95, 1, 1.2], [136, 12, 114, 44, 3.4, 1, 2.0, 1, 1.2], [150, 58, 125, 88, 3.8, 0, 1.4, 0, 1.08],
  [128, 30, 118, 44, 3.8, 0, 1.7, 0, 1.08], [112, 50, 104, 60, 4.0, 1, 1.6, 0, 1.08], [104, 22, 98, 28, 4.0, 0, 1.8, 0, 1.08],
  [98, 0, 94, 8, 3.8, 1, 1.75, 0, 1.08], [94, -16, 86, -24, 3.4, 2, 1.4, 0, 1.08], [80, 54, 70, 46, 4.0, 0, 1.45, 0, 1.08],
  [56, 66, 34, 52, 4.2, 0, 1.4, 0, 1.08], [70, 30, 56, 16, 4.0, 1, 1.5, 0, 1.08], [60, -2, 46, -50, 3.8, 2, 1.45, 0, 1.08],
  [40, 22, 30, -14, 4.2, 0, 1.45, 0, 1.08], [28, 44, 16, 14, 4.2, 0, 1.4, 0, 1.08], [24, 6, 16, -74, 4.0, 2, 1.5, 0, 1.08],
];
const mirLock = (m) => [-m[0], m[1], -m[2], ...m.slice(3)];
const MANE = [...MANE_MID, ...MANE_SIDE, ...MANE_SIDE.map(mirLock)];
// the locks combed down the back are the cape
const isCape = (m) => m[3] < -40;

// the tail: a fluffy brush, soft dark fur locks, a white tip of long tapered locks. The scad lists its numbers as read
// off the side-on sheet and turns them in tailFrame(): TAIL_TURN about z round the rump, the rump moved to x = 0.
const TAIL_TURN = 62 * D2R;
const tf = (p) => {
  const x = p[0] - 2.6; const y = p[1] - 4.2;
  return [x * Math.cos(TAIL_TURN) - y * Math.sin(TAIL_TURN), 4.2 + x * Math.sin(TAIL_TURN) + y * Math.cos(TAIL_TURN), p[2]];
};
const TAIL0 = [[2.6, 4.2, 8.4], [7.0, 7.2, 6.4], [11.4, 8.6, 7.4], [12.4, 8.4, 11.0]];
const TAIL = TAIL0.map(tf);
const TAIL_R = [2.4, 3.3, 3.6, 3.0];
const tails = ['tail1', 'tail2', 'tail3'];
const FUR = [
  [[5.2, 6.2, 5.0], [7.6, 6.8, 3.4], [10.0, 8.2, 3.6], 4.0], [[8.8, 8.2, 4.8], [11.6, 9.4, 3.6], [14.0, 9.4, 5.0], 4.0],
  [[12.4, 9.2, 6.4], [14.8, 9.4, 7.2], [16.4, 9.0, 9.4], 4.0], [[13.0, 9.0, 9.0], [15.4, 8.8, 10.6], [16.4, 8.6, 12.8], 3.6],
  [[7.0, 9.6, 8.2], [9.6, 11.4, 8.0], [11.8, 12.4, 9.0], 3.8], [[10.4, 10.6, 9.4], [12.4, 12.0, 10.4], [13.8, 12.0, 12.4], 3.6],
];
const furJoint = (p) => (p[0] < 6 ? 'tail1' : p[0] < 10 ? 'tail2' : 'tail3');
// a tip lock along its four points, as tapering capsules
const lock = (q, w) => any(limb(q[0], q[1], w * 0.45, w * 0.43), limb(q[1], q[2], w * 0.43, w * 0.32), limb(q[2], q[3], w * 0.32, 0.2));
const TIP = [
  [[[12.2, 8.4, 11.2], [12.6, 8.4, 13.8], [11.8, 8.3, 16.0], [9.8, 8.2, 17.4]], 4.6],
  [[[13.2, 8.6, 11.0], [14.2, 8.7, 13.4], [14.2, 8.8, 15.6], [13.0, 8.8, 17.4]], 4.0],
  [[[11.4, 8.2, 11.6], [10.4, 8.0, 13.4], [8.8, 7.8, 14.6], [7.0, 7.6, 15.2]], 3.6],
  [[[12.4, 10.0, 11.4], [12.8, 10.8, 14.0], [12.0, 11.2, 16.0], [10.6, 11.4, 17.0]], 4.0],
];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: LEGS.L[0] },
  { name: 'legR', parent: 'root', at: LEGS.R[0] },
  { name: 'body', parent: 'root', at: [0, 0.4, 9] },
  { name: 'head', parent: 'body', at: [0, -2.6, 20] },
  { name: 'earL', parent: 'head', at: earAt(1) },
  { name: 'earR', parent: 'head', at: earAt(-1) },
  { name: 'armL', parent: 'body', at: SN },
  { name: 'foreL', parent: 'armL', at: EN },
  { name: 'armR', parent: 'body', at: SF },
  { name: 'foreR', parent: 'armR', at: EF },
  { name: 'cape1', parent: 'body', at: [0, 2.6, 27] },
  ...tails.map((name, i) => ({ name, parent: i === 0 ? 'body' : tails[i - 1], at: TAIL[i] })),
  ...face.joints,
];

const parts = [
  // torso, ruff and gem
  ['body', any(ell([5.6, 4.8, 3.6], [0, 0.8, 8.6]), ell([6.2, 5.2, 5.4], [0, -0.2, 12]), ell([5.4, 4.6, 4.2], [0, -0.4, 16.2]),
    ell([4.6, 4.4, 1.2], [0, -1.6, 19.4]), ell([6.0, 5.4, 1.4], [0, -1.0, 16.4]), ell([1.15, 0.8, 1.15], [0, -7.0, 15.9]))],
  ...HEM.map((p) => ['body', limb(p, [p[0] * 1.2, p[1] + (p[1] + 1.0) * 0.2, p[2] - 3.2], 1.3, 0.4)]),
  ...UPPER.map((p) => ['body', limb(p, [p[0] * 1.2, p[1] + (p[1] + 1.5) * 0.2, p[2] - 2.1], 1.1, 0.4)]),
  // legs
  ['legL', leg(LEGS.L)],
  ['legR', leg(LEGS.R)],
  // +X arm, with the cyan spark by its paw
  ['armL', any(ell([2.2, 2.2, 2.2], SN), limb(SN, EN, 2.1, 1.8), limb(add(EN, [0.6, 0.6, -0.6]), add(EN, [1.6, 1.5, -2.6]), 0.75, 0.3))],
  ['foreL', any(limb(EN, WN, 1.8, 1.4), ell([1.8, 1.5, 1.5], PN), ...claws(1),
    limb([7.8, -9.0, 17.4], [7.2, -8.7, 14.0], 0.4), limb([9.6, -8.7, 16.6], [9.2, -8.6, 15.4], 0.3))],
  // -X arm, the wisps over its claws
  ['armR', any(ell([2.2, 2.2, 2.2], SF), limb(SF, EF, 2.1, 1.8), limb(add(EF, [-0.6, 0.6, -0.6]), add(EF, [-1.6, 1.5, -2.6]), 0.75, 0.3))],
  ['foreR', any(limb(EF, WF, 1.8, 1.4), ell([1.8, 1.5, 1.5], PF), ...claws(-1),
    ...WISPS.map(([p, h, w, lean]) => limb(p, add(p, [lean, 0, h]), w, 0.15)))],
  // head: skull, cheeks, muzzle, jaw, nose, eyes, cap and bangs in the head frame
  ['head', inFrame(hf, any(ell([5.6, 5.0, 5.0], [0, 0.5, 0.6]), ell([4.8, 4.0, 3.0], [0, -1.2, -2.6]),
    limb([0, -3.4, -2.6], [0, -5.9, -3.0], 2.4, 1.5), limb([0, -2.6, -4.4], [0, -5.0, -4.5], 1.6, 1.0), ell([0.75, 0.55, 0.55], [0, -7.25, -2.7]),
    ell([1.3, 0.7, 1.4], EYE), ell([1.3, 0.7, 1.4], [-EYE[0], EYE[1], EYE[2]]),
    ...[1, -1].flatMap((s) => [[4.6, -0.4, -1.6, 2.0, 0.8, -0.6], [4.4, -1.2, -3.4, 1.8, 0.6, -1.6], [3.8, -0.4, -4.8, 1.0, 0.8, -2.0]]
      .map((c) => limb([c[0] * s, c[1], c[2]], [(c[0] + c[3]) * s, c[1] + c[4], c[2] + c[5]], 1.0, 0.3)))))],
  ['earL', ear(1)],
  ['earR', ear(-1)],
  // the mane: its soft mass rides the head, the lilac fill and the locks combed down the back are the cape
  ['head', ell(MR, MC)],
  ['cape1', limb(add(MC, [0, 1.6, -4.5]), [0, 3.6, 19.6], 3.6, 2.4)],
  ...MANE.map((m) => [isCape(m) ? 'cape1' : 'head', maneLock(m)]),
  // tail
  ...chain(tails, TAIL, TAIL_R),
  ...FUR.map(([a, b, c, w]) => [furJoint(a), any(limb(tf(a), tf(b), w * 0.45, w * 0.36), limb(tf(b), tf(c), w * 0.36, 0.2))]),
  ['tail3', ell([2.0, 1.9, 1.7], tf([12.4, 8.4, 11.8]))],
  ...TIP.map(([q, w]) => ['tail3', lock(q.map(tf), w)]),
];

const base = bipedClips({ face, tail: tails, hipH: 7, stride: 18, armSwing: 14, cape: ['cape1'] });

const clips = {
  ...base,

  // fidget: howls at the sky, the mane bristling, the tail stiff
  idle_howl: {
    seconds: 2.6,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.2, 1], [0.72, 1], [0.88, 0]]);
      const tr = osc(u, 16) * win(u, 0.22, 0.72, 0.05);
      return merge({
        body: { r: [-6 * up, 0, 0] },
        head: { r: [-28 * up + tr, 0, 0], s: 1 + 0.02 * up },
        ...face.pose(up > 0.5 ? 'shut' : 'open'),
        armL: { r: [0, 10 * up, 0] },
        armR: { r: [0, -10 * up, 0] },
        earL: { r: [-12 * up, 0, 0] },
        earR: { r: [-12 * up, 0, 0] },
        cape1: { r: [6 * up, 0, 0] },
      }, Object.fromEntries(tails.map((n, i) => [n, { r: [8 * up, 0, 3 * tr * (i + 1)] }])));
    },
  },

  // fidget: the wisps at its claws flare, it flexes its paws open and shut, grinning
  idle_wisps: {
    seconds: 2,
    pose: (t, u) => {
      const on = win(u, 0.1, 0.85, 0.08);
      const fl = Math.sin(TAU * 4 * u) * on;
      return merge({
        armL: { r: [-12 * on, -10 * on, 0] },
        armR: { r: [-12 * on, -10 * on, 0] },
        foreL: { r: [0, 0, 18 * fl], s: 1 + 0.06 * on },
        foreR: { r: [0, 0, -18 * fl], s: 1 + 0.06 * on },
        head: { r: [4 * on, 0, 6 * osc(u, 2) * on] },
        ...face.pose('open', blinks(u, [[0.88, 0.93]])),
      });
    },
  },
};

export default rigDef({ joints, assign: (c) => pick(c, parts), extras: face.extras, clips });

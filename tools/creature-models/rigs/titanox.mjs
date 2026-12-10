// Titanox's rig: a hunched titan of bare muscle in a black horned helm, spiked pauldrons with an eye each, broken gold
// shackles on its wrists and ankles. Biped template, heavy: it stomps instead of hopping, swings its arms like an ape,
// and attacks with a two-fisted hammer blow from overhead. The torn wrist chains are their own joints (wchainL / R)
// and hang plumb whatever the arm does (hang() undoes the chain above them), lagging behind the arm's swing. The
// pauldron eyes blink on their own lids (plidL / R), the diamond core pulses (core), the jaw opens on a roar.
// Numbers are scad/titanox.scad's.
import { DEG, HIDE, K, TAU, both, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, blob, box, ell, inFrame, limb, mx, petal, pick, spike } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { near, rot, subFrame } from './lib/geo.mjs';

const GOLD = [0.86, 0.68, 0.33];
const ARMOR = [0.26, 0.21, 0.26];
const CORE = [[1, 0.2, 0.18], [1, 0.58, 0.52], [0.45, 0.04, 0.05]];

// ---- the scad's numbers
const H = [0, -4.9, 31.5];
const HS = 1.25;
const S = [12, 0.5, 28.5];
const E = [16.6, 1, 20.5];
const W = [18.2, -0.5, 15.5];
const F = [18.8, -1.4, 11.6];
const HP = [5, 0.8, 15.6];
const KN = [7.2, -1.2, 9.2];
const AN = [7.6, 0.3, 4.6];
const PD = [12, 0.5, 31.6];
const add = (a, b) => a.map((v, i) => v + b[i]);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const headF = subFrame(H, [0, 0, 0], HS);
const hw = (p) => headF.world(p);
const CHAIN_TOP = add(W, [2.6, 0.4, 1.4]);
const PEYE = add(PD, [0.8, -4.55, -0.3]);   // the pauldron eye's centre (left), turned 14 degrees about Z

// ---- the face: the amber eyes under the helm's brow, and lids for the pauldron eyes
const eyeL = { side: 'L', at: [1.45, -2.95, 0.3], size: 0.62, flat: 0.55, frame: headF };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: [0.72, 0.24, 0.24] });
const LID = [2.05, 1.25, 1.15];
const plids = ['L', 'R'].map((sd) => {
  const k = sd === 'L' ? 1 : -1;
  const yaw = 14 * k;
  const top = rot([0, 0, yaw], [0, 0, LID[2]]);
  return { name: `plid${sd}`, parent: 'body', at: [PEYE[0] * k + top[0], PEYE[1] + top[1], PEYE[2] + top[2]], rot: [0, 0, yaw], scale: HIDE };
});
const extras = [
  ...face.extras,
  ...plids.map((j) => ({ joint: j.name, color: ARMOR, shape: 'ell', at: [0, 0, -LID[2]], size: LID.map((x) => 2 * x) })),
];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: HP },
  { name: 'legR', parent: 'root', at: [-HP[0], HP[1], HP[2]] },
  { name: 'body', parent: 'root', at: [0, 0.6, 16.4] },
  { name: 'core', parent: 'body', at: [0, -5.85, 24.7] },
  { name: 'head', parent: 'body', at: [0, -3.2, 29.6] },
  { name: 'jaw', parent: 'head', at: hw([0, -0.4, -1.3]) },
  ...['L', 'R'].flatMap((sd) => {
    const m = (p) => (sd === 'L' ? p : [-p[0], p[1], p[2]]);
    return [
      { name: `arm${sd}`, parent: 'body', at: m(S) },
      { name: `fore${sd}`, parent: `arm${sd}`, at: m(E) },
      { name: `hand${sd}`, parent: `fore${sd}`, at: m(W) },
      { name: `wchain${sd}`, parent: `fore${sd}`, at: m(CHAIN_TOP) },
    ];
  }),
  ...plids,
  ...face.joints,
];

// ---- assign: the nearest of the scad's primitives; gold goes to the shackle's limb or the hanging chain
const inHead = (test) => inFrame(headF, test);
const torso = [[[8.6, 6, 5.6], [0, 0.5, 25.6]], [[6.8, 5.1, 4], [0, 0.5, 20.4]], [[5.8, 4.6, 2.6], [0, 0.6, 17.6]]];
const parts = [
  ['body', any(blob(torso), mx(ell([4.4, 2.6, 3.4], [3.9, -4.2, 26.4])), mx(ell([3, 4.2, 5], [6.6, 0, 22.6])),
    mx(ell([4.1, 4.2, 4.4], [4.6, 0.6, 31.3])), ell([3.3, 2.3, 4.2], [0, -3.9, 20.6]), ell([8.6, 3.4, 3.3], [0, 3.6, 32.3]),
    blob([[[6.5, 5.2, 1.8], [0, 0.6, 17.4]], [[2.2, 3.4, 1], [0, -0.4, 13.7]]]),
    spike([0, 5, 33.6], [0, 1.6, 4.2], 1.15), mx(spike([3.6, 5.3, 33.2], [0.9, 1.6, 3.4], 1)), mx(spike([6.8, 4.6, 32.6], [1.4, 1.3, 2.6], 0.9)),
    ...[29.4, 26.8, 24.2].map((z) => spike([0, 7.6, z], [0, 1.6, 1.1], 0.6)),
    mx(petal([5.4, 5.5, 4.1], add(PD, [0.2, 0, -0.4]), [0, -14, 0])), mx(petal([5.6, 5.7, 0.7], add(PD, [0.9, 0, -2.75]), [0, -14, 0])),
    mx(spike(add(PD, [-0.8, 0.5, 3]), [0.6, 0.2, 4.4], 1.3)), mx(spike(add(PD, [3.4, 0.8, 1.4]), [3.4, 0.4, 2.6], 1.1)),
    mx(petal([1.9, 0.6, 0.95], PEYE, [0, 0, 14])))],
  ['head', inHead(any(ell([3.2, 3.1, 3]), ell([2.5, 1.9, 1.6], [0, -2.35, -0.9]), ell([2.3, 0.75, 0.5], [0, -3.85, -1.15]),
    box([3.6, 0.5, 0.36], [0, -4.15, -0.88]), mx(spike([1.6, -4.2, -0.8], [0, -0.1, -0.95], 0.34)),
    ell([3.75, 3.8, 3.55], [0, 0.5, 0.6]), ell([3.6, 2.7, 2.9], [0, 1.3, -0.3]), mx(petal([1.05, 2.3, 2.3], [2.85, -1, -0.7], [0, -8, 12])),
    mx(limb([0.15, -3.15, 0.55], [3.2, -2.25, 1.95], 0.72, 0.6)), mx(spike([3.2, 0.9, 0.6], [1.3, 1.9, 0.7], 0.65)),
    mx(limb([2.4, 0.3, 2], [3.6, 0.5, 3.8], 1.3, 1.05)), mx(limb([3.6, 0.5, 3.8], [4.3, 0.2, 5.6], 1.05, 0.7)), mx(limb([4.3, 0.2, 5.6], [4, -0.5, 7], 0.7, 0.2)),
    limb([0, -2.9, 2.6], [0, 1.6, 3.7], 0.55, 0.4)))],
  ['jaw', inHead(any(ell([2.5, 2.1, 1.3], [0, -2.4, -2.5]), box([3.2, 0.45, 0.34], [0, -4.1, -1.45]), mx(spike([1.3, -4.15, -1.55], [0, -0.1, 0.85], 0.3))))],
  ['arm*', any(ell([3.4, 3.4, 3.4], S), limb(S, E, 3.3, 2.9), ell([2.6, 2.4, 3.6], add(lerp(S, E, 0.5), [0.2, -1.5, 0])),
    ell([2.5, 2.4, 3.6], add(lerp(S, E, 0.45), [0.4, 1.6, 0])))],
  ['fore*', any(ell([3, 3, 3], E), limb(E, W, 3, 2.5), ell([3, 2.8, 3.4], add(lerp(E, W, 0.3), [0.7, -0.2, 0])),
    spike(add(E, [1.6, 1.4, 0.4]), [1, 0.4, 6.4], 1.15), spike(add(E, [0.6, 2, -0.4]), [0.2, 1.2, 4], 0.8),
    ell([1.3, 0.8, 1.1], add(E, [-0.4, -2.7, -0.6])))],
  ['hand*', any(blob([[[2.8, 3, 3.1], F], [[2.5, 2.6, 2.2], add(F, [0, -0.6, -1.6])]]),
    ...[0, 1, 2, 3].map((k) => ell([0.62, 1.05, 0.9], add(F, [-1.6 + k * 1.07, -2.7, -1.6]))),
    ell([1.1, 1.4, 1.6], add(F, [-2.4, -1.4, 0.2])))],
  ['leg*', any(ell([4.1, 4.1, 4.1], HP), limb(HP, KN, 4.1, 3.3), ell([3, 2.6, 3.8], add(lerp(HP, KN, 0.5), [0.4, -1.8, 0])),
    ell([3.3, 3.3, 3.2], KN), ell([1.6, 1.05, 1.7], add(KN, [0, -2.75, 0.3])), limb(KN, AN, 3.2, 2.3),
    ell([2.7, 2.5, 3.1], add(lerp(KN, AN, 0.35), [0.2, 1.3, 0])),
    blob([[[2.9, 3.8, 1.6], [7.9, -1.8, 1.6]], [[2.3, 2.3, 1.7], add(AN, [0, 0.4, -2.8])]]),
    ...[-1.6, 0, 1.6].map((dx) => limb([7.9 + dx, -4.7, 1.05], [7.9 + dx, -7.1, 0.4], 0.95, 0.3)),
    limb(add(AN, [0, 0, -0.4]), add(AN, [0, 0, 2.2]), 3.4), limb(add(AN, [2.7, 0.8, 0.4]), add(AN, [7.4, 3.2, -3.75]), 1))],
];
const goldParts = [
  ['fore*', limb(lerp(E, W, 0.66), lerp(E, W, 0.99), 3.7)],
  ['wchain*', limb(CHAIN_TOP, add(W, [3.3, 0.8, -7.8]), 1)],
  ['leg*', any(limb(add(AN, [0, 0, -0.4]), add(AN, [0, 0, 2.2]), 3.4), limb(add(AN, [2.7, 0.8, 0.4]), add(AN, [7.4, 3.2, -3.75]), 1))],
];

function assign(c, rgb) {
  if (near(rgb, GOLD, 0.06)) return pick(c, goldParts);
  if (CORE.some((k) => near(rgb, k, 0.05)) && Math.abs(c[0]) < 2.8 && c[1] < -4 && c[2] > 20.5 && c[2] < 29) return 'core';
  return pick(c, parts);
}

// ---- the chains hang plumb: a 3x3 rotation for scad rotate([rx, ry, rz]), its transpose, and back to angles
const R3 = ([rx, ry, rz]) => {
  const [a, b, c] = [rx * DEG, ry * DEG, rz * DEG];
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  // Rz(c) * Ry(b) * Rx(a)
  return [
    [cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa],
    [sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa],
    [-sb, cb * sa, cb * ca],
  ];
};
const mul = (A, B) => A.map((row) => [0, 1, 2].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j]));
const T = (A) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => A[j][i]));
const euler = (M) => [Math.atan2(M[2][1], M[2][2]) / DEG, -Math.asin(Math.max(-1, Math.min(1, M[2][0]))) / DEG, Math.atan2(M[1][0], M[0][0]) / DEG];
/** The chain joint's rotation that undoes root, body, arm and fore (so it hangs straight down), then swings it. */
function hang(p, sd, swing) {
  const r = (j) => R3(p[j]?.r ?? [0, 0, 0]);
  const above = mul(mul(mul(r('root'), r('body')), r(`arm${sd}`)), r(`fore${sd}`));
  return euler(mul(T(above), R3(swing)));
}
/** Adds the hanging chains to a clip: plumb, plus a lag against the arm's swing (its speed, from a step back). */
function withChains(clip, loop) {
  const pose = clip.pose;
  const dt = 1 / 30;
  clip.pose = (t, u) => {
    const p = pose(t, u);
    const u0 = loop ? (u - dt / clip.seconds + 1) % 1 : Math.max(0, u - dt / clip.seconds);
    const p0 = pose(u0 * clip.seconds, u0);
    const out = { ...p };
    for (const sd of ['L', 'R']) {
      const k = sd === 'L' ? 1 : -1;
      const v = (j, i) => ((p[j]?.r?.[i] ?? 0) - (p0[j]?.r?.[i] ?? 0)) / dt;
      // swinging the arm forward (rx falling) leaves the chain trailing back (rx > 0), outwards the same way
      const sx = Math.max(-35, Math.min(35, -0.05 * (v(`arm${sd}`, 0) + v(`fore${sd}`, 0) + v('body', 0))));
      const sy = Math.max(-25, Math.min(25, -0.04 * (v(`arm${sd}`, 1) + v('body', 1))));
      out[`wchain${sd}`] = { r: hang(p, sd, [sx, sy + 2 * k, 0]) };
    }
    return out;
  };
  return clip;
}

// ---- the clips
const F_ = (kind, blink = 0) => face.pose(kind, blink);
const P_ = (b) => ({ plidL: { s: b < 0.02 ? HIDE : [1, 1, Math.min(1, b)] }, plidR: { s: b < 0.02 ? HIDE : [1, 1, Math.min(1, b)] } });
const PL = (bl, br) => ({ plidL: { s: bl < 0.02 ? HIDE : [1, 1, Math.min(1, bl)] }, plidR: { s: br < 0.02 ? HIDE : [1, 1, Math.min(1, br)] } });
const pulse = (u, n, amp = 0.08) => ({ core: { s: 1 + amp * (0.5 + 0.5 * osc(u, n)) } });

const base = bipedClips({
  face, hipH: 15.6, stride: 15, armSwing: 13, hopScale: 0.1, droop: 0.65,
  cheer: { arm: [-8, -105, 0], fore: [-55, 10, 0] },
  add: {
    // the pauldron eyes blink out of step with the face; the core beats; a low growl in the jaw
    idle: (t, u) => merge(PL(blinks(u, [[0.12, 0.16], [0.66, 0.7]]), blinks(u, [[0.5, 0.54], [0.9, 0.94]])), pulse(u, 4, 0.07),
      { jaw: { r: [2.5 * win(u, 0.6, 0.8, 0.06), 0, 0] }, body: { p: [0, 0, 0.18 * (0.5 + 0.5 * osc(u, 2, 0.75))] },
        ...both('hand', { s: 1 + 0.04 * win(u, 0.25, 0.4, 0.05) }) }),
    // heavy: it rolls side to side over each planted foot, shoulders leading, head low
    walk: (t, u) => merge(pulse(u, 2, 0.05), {
      root: { r: [0, 0, 0] }, body: { r: [3, 0, 5 * osc(u, 1)] }, head: { r: [3, 0, -3 * osc(u, 1)] },
      ...both('arm', { r: [0, -4, 0] }),
    }),
    hurt: (t, u) => merge(P_(K(u, [[0, 0], [0.15, 1], [0.7, 1], [1, 0]])), { core: { s: 1 - 0.12 * K(u, [[0, 0], [0.2, 1], [1, 0.3]]) } }),
    recoil: (t, u) => P_(K(u, [[0, 0], [0.3, 1], [0.8, 1], [1, 0]])),
    faint: (t, u) => merge(P_(smooth((u - 0.2) / 0.5)), { core: { s: 1 - 0.3 * smooth((u - 0.2) / 0.6) } }),
    enter: (t, u) => merge(P_(1 - smooth((u - 0.5) / 0.2)), { core: { s: 1 + 0.3 * win(u, 0.45, 0.85, 0.1) }, jaw: { r: [12 * win(u, 0.45, 0.9, 0.1), 0, 0] } }),
  },
});

const clips = {
  ...base,

  // a slow, deliberate stomp: the template's stride, the walk dip from a 15.6 hip
  walk: { ...base.walk, seconds: 1 },

  // battle: both fists go up overhead, it rears back with the jaw open, the core flares
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return {
        root: { r: [-4 * w, 0, 0] },
        body: { p: [0, 0, 0.3 * w], r: [-12 * w, 0, 0] },
        head: { r: [-10 * w, 0, 0] },
        jaw: { r: [14 * w, 0, 0] },
        core: { s: 1 + 0.3 * w },
        ...F_('open', 0.3 * w),
        ...P_(0),
        ...both('arm', { r: [-158 * w, -14 * w, 0] }),
        ...both('fore', { r: [-38 * w, 0, 0] }),
        ...both('hand', { s: 1 + 0.08 * w }),
      };
    },
  },

  // battle: the double-fisted hammer blow, from overhead down in front of it, landing at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const up = K(u, [[0, 1], [0.12, 1.06], [0.4, 0], [0.7, 0], [1, 0]]);
      const hit = K(u, [[0.12, 0], [0.4, 1], [0.62, 1], [1, 0]]);
      const k = K(u, [[0, 1], [0.4, 1], [0.75, 1], [1, 0]]);
      const jolt = win(u, 0.38, 0.5, 0.03);
      return {
        root: { r: [-4 * up + 6 * hit, 0, 0] },
        body: { p: [0, 0, 0.3 * up - 0.4 * hit], r: [-12 * up + 20 * hit, 0, 0] },
        head: { r: [-10 * up - 6 * hit + 4 * jolt, 0, 0] },
        jaw: { r: [14 * up + 10 * hit, 0, 0] },
        core: { s: 1 + 0.3 * k },
        ...F_('open', 0.3),
        ...P_(0),
        ...both('arm', { r: [(-158 * up - 62 * hit) * k, (-14 * up - 22 * hit) * k, 0] }),
        ...both('fore', { r: [(-38 * up - 18 * hit) * k, 0, 0] }),
        ...both('hand', { s: 1 + 0.12 * hit }),
      };
    },
  },

  // victory: a double-biceps flex with a roar, the core blazing, a heavy bounce in the knees
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const up = win(u, 0, 1, 0.18);
      const pump = Math.abs(Math.sin(TAU * u));
      return {
        root: { p: [0, 0, -0.3 * pump * up] },
        body: { r: [-6 * up, 0, 0], p: [0, 0, 0.25 * pump * up] },
        head: { r: [-14 * up, 0, 0] },
        jaw: { r: [18 * up, 0, 0] },
        core: { s: 1 + 0.35 * up },
        ...F_('squeeze'),
        ...P_(0),
        ...both('arm', { r: [-8 * up, -100 * up + 8 * pump * up, 0] }),
        ...both('fore', { r: [-60 * up - 12 * pump * up, 12 * up, 0] }),
        ...both('hand', { s: 1 + 0.1 * pump * up }),
      };
    },
  },

  // recalled: a fist to the chest and a nod
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 0.9, 0.25);
      const thump = win(u, 0.35, 0.55, 0.06);
      return {
        body: { r: [4 * thump, 0, 0] },
        head: { r: [10 * thump, 0, 0] },
        core: { s: 1 + 0.25 * thump },
        ...F_(u < 0.8 ? 'open' : 'shut', 0.4 * k),
        armR: { r: [-62 * k, 30 * k, 0] },
        foreR: { r: [-75 * k, 0, 0] },
      };
    },
  },

  // fidget: it throws its head back and roars at the sky, fists balled out at its sides, the core flaring
  idle_roar: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.7, 1], [0.88, 0]]);
      const tr = Math.sin(TAU * 18 * u) * win(u, 0.22, 0.7, 0.05);
      return {
        body: { p: [0, 0, 0.3 * on], r: [-8 * on, 0, 0.6 * tr] },
        head: { r: [-22 * on + 0.8 * tr, 0, 0] },
        jaw: { r: [20 * on, 0, 0] },
        core: { s: 1 + 0.3 * on + 0.04 * tr },
        ...F_(on > 0.4 ? 'squeeze' : 'open'),
        ...P_(0),
        ...both('arm', { r: [-10 * on, -28 * on, 0] }),
        ...both('fore', { r: [-35 * on, 0, 0] }),
        ...both('hand', { s: 1 + 0.08 * on }),
      };
    },
  },

  // fidget: it brings its wrists together as if still bound, then wrenches them apart, the chains jumping, and
  // glares at the broken cuffs
  idle_strain: {
    seconds: 3,
    pose: (t, u) => {
      const meet = K(u, [[0, 0], [0.2, 1], [0.5, 1], [0.6, 0.2], [0.85, 0.2], [1, 0]]);
      const rip = K(u, [[0.5, 0], [0.58, 1], [0.8, 1], [0.95, 0]]);
      const tr = Math.sin(TAU * 20 * u) * win(u, 0.22, 0.5, 0.04);
      const look = K(u, [[0, 0], [0.2, 1], [0.85, 1], [1, 0]]);
      return {
        body: { r: [5 * meet - 3 * rip, 0, 0.5 * tr] },
        head: { r: [14 * look - 6 * rip, 0, 0] },
        jaw: { r: [6 * win(u, 0.5, 0.75, 0.05), 0, 0] },
        core: { s: 1 + 0.06 * Math.abs(tr) + 0.2 * rip },
        ...F_('open', 0.35 * look),
        ...PL(blinks(u, [[0.9, 0.94]]), 0),
        ...both('arm', { r: [-48 * meet - 22 * rip, 22 * meet - 34 * rip + 1.5 * tr, 0] }),
        ...both('fore', { r: [-30 * meet - 10 * rip, 0, 0] }),
        ...both('hand', { s: 1 + 0.06 * meet }),
      };
    },
  },
};

const LOOPS = new Set(['idle', 'walk']);
for (const [name, c] of Object.entries(clips)) withChains(c, LOOPS.has(name));

export default rigDef({ joints, assign, extras, clips, rigid: ['core'] });

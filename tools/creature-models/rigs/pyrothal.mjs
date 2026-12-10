// Pyrothal's rig: a blue dragon on two legs in the game stance, its head facing -Y (the scad's translate(HEAD_P) block,
// H, no turn) with a gold horn, a blue crest splayed to both sides and a gold lower jaw; both arms relaxed and mirrored,
// the hands in front of the hips; ice shards on the shoulders, spine, limbs and a long tail curling up behind.
// Numbers are scad/pyrothal.scad's.
import { K, TAU, both, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, blob, chain, ell, inFrame, limb, pair, pick, spike } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { isAny, plateD, subFrame } from './lib/geo.mjs';

const BLUES = [[0.15, 0.33, 0.56], [0.1, 0.21, 0.41], [0.22, 0.42, 0.66]];
const EYES = [[0.96, 0.62, 0.16], [0.03, 0.05, 0.12]];   // amber, ink
const H = subFrame([0, -1.2, 30.2], [0, 0, 0], 1);
const SKULL = [[[2.8, 3.0, 3.0], [0, 0.3, 0.3]], [[2.1, 2.2, 2.0], [0, -3.3, -1.0]], [[1.5, 1.4, 1.0], [0, -5.9, -2.3]]];
const JAW = [[[1.8, 2.2, 1.0], [0, -1.4, -3.7]], [[1.1, 1.4, 0.6], [0, -5.0, -3.6]]];
const HORN = [[-8.6, 28.6], [-8.5, 31.4], [-7.9, 32.4], [-7.4, 32.0], [-6.8, 33.6], [-5.8, 35.6], [-4.8, 37.6], [-3.4, 40.1],
  [-3.1, 39.9], [-3.2, 37.0], [-3.5, 35.1], [-3.3, 34.0], [-5.0, 31.0], [-7.0, 28.2]].map(([x, z]) => [x + 1.5, z - 30.2]);
const CREST = [[-0.4, 2.0, 4.1, 9.1, 2.0], [1.0, 1.0, 5.8, 4.7, 1.7], [1.6, -0.2, 5.0, 0.9, 1.3], [1.9, -1.8, 4.1, -2.2, 1.0], [-1.6, 2.4, -0.5, 5.9, 1.1]];
const CREST_SPLAY = [0, 32, 45, 55];

// the left (+X) side of each mirrored part; pick() folds the right side onto it
const ARM = [[5.8, 0, 23.2], [8.0, -0.6, 17.6], [7.2, -3.4, 13.8]];
const DELTOID = [6.2, 0, 23.5];
const FORE_B = [7.9, -1.5, 16.4];
const CALF = [6.6, -0.5, 4.8];
const LEG = [[4.6, -0.2, 10], [6.8, -2.2, 6.2], [6.2, -0.6, 2.2]];
const THIGH = [4.6, 0.0, 10.6];
const TAIL = [[0, 3.0, 11.5], [1.6, 8.6, 8.4], [3.8, 12.4, 8.2], [6.0, 14.6, 11.4], [7.2, 15.4, 16], [8.2, 16.4, 20.2], [10.2, 18.6, 22.6]];
const TAIL_R = [3.7, 3.3, 3.0, 2.6, 2.2, 1.5, 0.45];
const TAIL_OUT = [[0, 0.2, -1], [0, 0.1, -1], [0, 0.6, -0.8], [0, 1, -0.2], [0, 1, 0], [0, 0.9, 0.4], [0, 0.6, 0.8]];
const TORSO = [[[5.6, 4.8, 5.6], [0, 0.3, 15]], [[6.0, 4.6, 4.8], [0, -0.2, 21]]];
const NECK = [[[2.9, 2.9, 2.6], [0, -0.4, 25.5]], [[2.3, 2.3, 2.2], [0, -0.5, 27.5]]];
const tail = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'];
const SHOULDER = [4.8, 2, 24];

const eyeL = { side: 'L', at: [2.4, -1.7, 0.0], size: 0.82, yaw: 60, squash: 0.75, frame: H };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: BLUES[0] });

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...pair('leg*', 'root', THIGH),
  { name: 'body', parent: 'root', at: [0, 0.5, 12] },
  { name: 'head', parent: 'body', at: [0, -0.45, 26.5] },
  { name: 'jaw', parent: 'head', at: H.world([0, 0.4, -3.1]) },
  ...pair('arm*', 'body', ARM[0]), ...pair('fore*', 'arm*', ARM[1]), ...pair('hand*', 'fore*', ARM[2]),
  ...tail.map((name, i) => ({ name, parent: i === 0 ? 'body' : tail[i - 1], at: TAIL[i] })),
  ...face.joints,
];

// shard(p, d, r): a crystal from p along d; tested as one tapering capsule
const shard = (p, d, r) => spike(p, d, r * 1.2);
const add = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
const horn = (h) => plateD([h[1], h[0], h[2]], HORN, 2.1);
// a crest blade, splayed by a degrees about the head's Y axis
const crest = ([by, bz, ty, tz, w], a) => {
  const k = (a * Math.PI) / 180;
  const sp = ([y, z]) => [z * Math.sin(k), y, z * Math.cos(k)];
  return limb(sp([by, bz]), sp([ty, tz]), w, 0.3);
};
const unit = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); };

// hook(p, d1, d2, r): a curled claw, tested as its first leg
const hook = (p, d1, r) => spike(p, d1, r * 1.3);
const parts = [
  ['body', any(blob(TORSO), blob(NECK.slice(0, 1)), ...[0, 1, 2, 3].map((i) => shard([1.7, 4.3 + i * 0.2, 28 - i * 4.4], [1.2, 2.6, 2.0 - i * 0.3], 1.0 - i * 0.08)))],
  // the shoulder ice rides the body (folded: one test for both sides)
  ['body', (c) => any(shard(SHOULDER, [3.2, 1.0, 6.0], 1.4), shard(add(SHOULDER, [-0.8, 0.6, 0.5]), [0.8, 1.2, 5.0], 1.1),
    shard(add(SHOULDER, [0.6, -0.2, -0.8]), [3.8, 0.2, 1.0], 0.9), shard(add(SHOULDER, [0.2, 1.4, -1.6]), [2.4, 1.6, 2.6], 0.8))([Math.abs(c[0]), c[1], c[2]])],
  ['head', any(blob(NECK.slice(1)), inFrame(H, any(blob(SKULL), horn,
    ...CREST.flatMap((b, i) => (i === 0 || i === 4 ? [crest(b, 0)] : [-1, 0, 1].map((s) => crest(b, s * CREST_SPLAY[i])))))))],
  ['jaw', inFrame(H, blob(JAW))],
  ['arm*', any(ell([2.8, 2.7, 2.7], DELTOID), limb(DELTOID, ARM[1], 2.7, 1.7))],
  ['fore*', any(limb(ARM[1], FORE_B, 1.7, 2.25), limb(FORE_B, ARM[2], 2.25, 1.35), ell([2.2, 2.25, 2.3], FORE_B), shard(add(ARM[1], [1.0, 0.8, 0]), [1.6, 0.8, -1.2], 0.55))],
  ['hand*', any(ell([1.8, 1.9, 1.8], ARM[2]), hook(add(ARM[2], [-1.4, -0.9, 0.4]), [-0.9, -0.5, -0.6], 0.55),
    hook(add(ARM[2], [-0.6, -1.3, -0.9]), [-0.5, -0.5, -1.0], 0.55), hook(add(ARM[2], [0.4, -1.0, -1.4]), [-0.1, -0.4, -1.1], 0.5),
    shard(add(ARM[2], [-0.6, -0.6, -2.0]), [-0.3, -0.4, -2.2], 0.5))],
  ['leg*', any(ell([3.9, 4.2, 4.2], THIGH), limb(THIGH, LEG[1], 4.0, 2.1), limb(LEG[1], CALF, 2.1, 2.3), limb(CALF, LEG[2], 2.3, 1.4),
    blob([[[3.0, 3.6, 1.5], [6.2, -2.6, 1.5]], [[2.3, 2.1, 1.6], [6.2, 0.4, 1.6]]]), spike([6.2, -5.2, 1.3], [0, -1.2, -0.6], 2.2),
    spike([6.0, 2.0, 1.2], [0.1, 1.2, -0.6], 0.6), shard([7.8, -2.6, 6.5], [1.4, -0.9, 0.9], 0.6))],
  ...chain(tail, TAIL, TAIL_R.map((r) => r + 0.25)),
  ...[1, 2, 3, 4].map((i) => {
    const o = unit(TAIL_OUT[i]);
    const p = TAIL[i].map((v, k) => v - o[k] * TAIL_R[i] * 0.75);
    return [tail[Math.min(4, i)], shard(p, [-o[0] * 1.9, -o[1] * 1.9 + 1.0, -o[2] * 1.9 + 0.6], TAIL_R[i] * 0.4)];
  }),
];

function assign(c, rgb) {
  if (isAny(rgb, [[0.9, 0.93, 0.95]], 0.03)) return 'head';   // the fangs ride the upper jaw
  if (isAny(rgb, EYES, 0.03)) return blob(JAW)(H.local(c)) < 1.2 ? 'jaw' : 'head';   // eyes, sockets, brow lines, mouth
  return pick(c, parts);
}

const base = bipedClips({
  face, tail, hipH: 10, stride: 18, guard: true, hopScale: 0.6, droop: 0.8,
  // a raking slash: the right claw sweeps forward and across
  punch: { arm: [-50, 0, 25], fore: [45, 0, 0] },
  cheer: { arm: [-20, -110, 0], fore: [-10, 20, 0] },
  add: {
    idle: (t, u) => both('hand', { r: [0, 0, 5 * osc(u, 2)] }),
  },
});

const clips = {
  ...base,

  // fidget: a roar at the sky: it rears back, claws spread, head thrown up, tail lashing
  idle_roar: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.65, 1], [0.85, 0]]);
      const tr = Math.sin(TAU * 12 * u) * win(u, 0.25, 0.65, 0.05);
      return {
        root: { r: [-3 * on, 0, 0] },
        body: { r: [-8 * on, 0, 0] },
        head: { r: [-22 * on + 1.5 * tr, 0, 0] },
        ...face.pose(on > 0.5 ? 'squeeze' : 'open'),
        ...both('arm', { r: [-10 * on, -25 * on, 0] }),
        ...both('fore', { r: [0, 0, 0] }),
        ...both('hand', { s: 1 + 0.1 * on }),
        ...Object.fromEntries(tail.map((n, i) => [n, { r: [-6 * on, 0, 10 * Math.sin(TAU * 2 * u - i * 0.6) * on] }])),
      };
    },
  },

  // fidget: it flexes its claws one by one and admires the ice crystals on its forearm
  idle_admire: {
    seconds: 2.6,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.15, 1], [0.75, 1], [0.9, 0]]);
      return merge({
        body: { r: [0, 0, 8 * look] },
        head: { r: [14 * look, 0, 26 * look] },
        ...face.pose('open', blinks(u, [[0.45, 0.5]])),
        armL: { r: [-20 * look, 0, -20 * look] }, foreL: { r: [0, 0, -30 * look] },
        handL: { r: [12 * osc(u, 3) * look, 0, 20 * look] },
      }, Object.fromEntries(tail.map((n, i) => [n, { r: [0, 0, 4 * osc(u, 1, -0.1 * i)] }])));
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

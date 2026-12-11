// Smellduck's rig: a round duckling (head and body one egg, so the body is the head), a scallop-shell crest across the
// crown, a thick leaf tail trailing behind, a drool drip under the bill and flat webbed feet. It has no wings to flap
// (only folded-wing bulges), so the bird template's flap and preen give way to its own sleepy fidgets. Game stance
// (2026-12-09): it faces -Y with the egg on the Z axis, the bill straight ahead, the eyes mirrored at +-31 deg.
// Numbers are scad/smellduck.scad's.
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { birdClips } from './lib/bird.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { isAny, near } from './lib/geo.mjs';

const GREEN = [0.60, 0.87, 0.31];
const PINKS = [[0.78, 0.27, 0.46], [0.52, 0.15, 0.30]];
const TAILS = [[0.17, 0.51, 0.40], [0.18, 0.21, 0.18]];
const DROOL = [0.55, 0.78, 0.86];

// the egg's radius per height (the scad's prof, smoothed as its lathe is)
const PROF = [[1.8, 0], [2.2, 6.5], [2.6, 8.4], [3.5, 9.6], [5, 10.4], [7, 10.8], [10, 10.9], [12, 10.8], [14, 10.3],
  [16, 9.7], [17.5, 9.7], [19, 10.1], [21, 10.9], [23, 11.3], [25, 11.2], [26.5, 10.6], [27.5, 9.6],
  [28.5, 8], [29.3, 5.5], [29.8, 2.5], [30, 0]];
const lookup = (z) => {
  if (z <= PROF[0][0]) return PROF[0][1];
  for (let i = 1; i < PROF.length; i++) {
    const [z1, r1] = PROF[i];
    const [z0, r0] = PROF[i - 1];
    if (z <= z1) return r0 + ((r1 - r0) * (z - z0)) / (z1 - z0);
  }
  return 0;
};
const rS = (z) => (lookup(z - 0.7) + 2 * lookup(z) + lookup(z + 0.7)) / 4;
const FOOT_X = 7.6;

// the sleepy dome eyes (not lib.scad eye()): a white half-ellipsoid 2.4 x 0.75 x 1.25 sunk 0.35 into the head at
// +-31 deg round the egg, z 25.3 (the scad's EYES echo)
const eyeL = { side: 'L', size: 2, flat: 0.45, yaw: 31, at: [5.53, -9.20, 25.3] };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], parent: 'body', skin: GREEN, lid: [1.3, 0.6, 0.6] });

// the tail outline's root (sheet 4.6, 9) scaled 1.12, moved 5.5 along the outline and 1.4 down, turned 69 deg about Z
const TA = (69 * Math.PI) / 180;
const TAIL_ROOT = [(5.5 + 4.6 * 1.12) * Math.cos(TA), (5.5 + 4.6 * 1.12) * Math.sin(TA), 9 * 1.12 - 1.4];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...[['L', 1], ['R', -1]].map(([S, s]) => ({ name: `leg${S}`, parent: 'root', at: [FOOT_X * s, -1.5, 2] })),
  { name: 'body', parent: 'root', at: [0, 0, 2.5] },
  { name: 'crest1', parent: 'body', at: [-0.3, 1.5, 28.6] },
  { name: 'tail1', parent: 'body', at: TAIL_ROOT },
  { name: 'drool', parent: 'body', at: [-1.3, -14.8, 16.4] },
  ...face.joints,
];

function assign(c, rgb) {
  if (isAny(rgb, PINKS)) return 'crest1';
  if (isAny(rgb, TAILS)) return 'tail1';
  if (near(rgb, DROOL)) return 'drool';
  // the feet: everything low that is outside the egg's surface (or under its flat bottom)
  if (c[2] < 2.7 && (c[2] < 1.75 || Math.hypot(c[0], c[1]) > rS(c[2]) + 0.3)) return c[0] > 0 ? 'legL' : 'legR';
  return 'body';
}

const drool = (rx, rz = 0, s = 1) => ({ drool: { r: [rx, 0, rz], s: [1, 1, s] } });

const base = birdClips({
  face, crest: ['crest1'], tail: ['tail1'],
  add: {
    idle: (t, u) => drool(4 * osc(u, 2, 0.4), 3 * osc(u, 1, 0.2), 1 + 0.08 * osc(u, 2)),
    walk: (t, u) => drool(10 * osc(u, 2, 0.3), 14 * osc(u, 1, 0.25)),
    idle_peck: (t, u) => drool(-12 * win(u, 0.15, 0.75, 0.1), 6 * osc(u, 3)),
    windup: (t, u) => drool(-8 * smooth(u / 0.8)),
    lunge: (t, u) => { const hit = K(u, [[0.12, 0], [0.4, 1], [0.62, 1], [1, 0]]); return drool(-30 * hit, 0, 1 + 0.3 * hit); },
    hurt: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.45]]); return drool(30 * k, 18 * shake(u, 4)); },
    recoil: (t, u) => drool(12 * K(u, [[0, 0], [0.4, 1], [1, 0]])),
    faint: (t, u) => { const d = smooth((u - 0.2) / 0.55); return drool(-12 * d, 0, 1 + 0.5 * d); },
    celebrate: (t, u) => drool(18 * osc(u, 2), 10 * osc(u, 2, 0.25)),
    enter: (t, u) => drool(10 * win(u, 0.4, 0.9, 0.12)),
    exit: (t, u) => drool(6 * osc(u, 2)),
  },
});
const { idle_flap: _flap, idle_preen: _preen, ...clips0 } = base;

const clips = {
  ...clips0,

  // fidget: dozes off standing: the eyes close, the body nods forward, the drool stretches towards the ground, then
  // it jerks awake (the drool snaps back) and blinks
  idle_doze: {
    seconds: 3.4,
    pose: (t, u) => {
      const nod = K(u, [[0, 0], [0.2, 0.4], [0.3, 0.3], [0.62, 1], [0.7, 1]]);
      const jolt = win(u, 0.7, 0.8, 0.02);
      const after = smooth((u - 0.7) / 0.25);
      const n = nod * (1 - after);
      return merge({
        root: { p: [0, 0, 0.6 * jolt] },
        body: { r: [8 * n - 6 * jolt, 0, 3 * n], s: [1, 1, 1 + 0.04 * jolt] },
        ...face.pose(u > 0.12 && u < 0.72 ? 'shut' : 'open', blinks(u, [[0.82, 0.87], [0.9, 0.94]])),
        crest1: { r: [6 * n - 14 * jolt, 0, 0] },
        tail1: { r: [-4 * n, 0, 8 * jolt] },
      }, drool(-6 * n + 20 * jolt, 0, 1 + 0.9 * n - 0.4 * jolt));
    },
  },

  // fidget: slurps the drool back up (it shrinks into the bill), a shiver of satisfaction, then it drips again
  idle_slurp: {
    seconds: 2,
    pose: (t, u) => {
      const sl = K(u, [[0, 0], [0.2, 1], [0.55, 1], [0.95, 0]]);
      const sh = Math.sin(TAU * 9 * u) * win(u, 0.25, 0.5, 0.04);
      return merge({
        body: { r: [-4 * sl, 3 * sh, 0], s: [1 + 0.02 * sh, 1 + 0.02 * sh, 1 - 0.03 * sl] },
        ...face.pose(sl > 0.6 && u < 0.5 ? 'happy' : 'open'),
        crest1: { r: [4 * sh, 0, 4 * sh] },
        tail1: { r: [0, 0, 10 * sh] },
      }, drool(4 * sh, 0, 1 - 0.65 * sl));
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

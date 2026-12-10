// Zaptus's rig: a purple egg on two stubby feet (the egg is the head too), drooping flipper arms, a dark tuft with a
// curling horn on the crown and the lightning beside it (`spark`: the zigzag bolt and the specks, `spark2`: the thin
// squiggle over the horn). Big painted-on oval eyes get eyeKit lids. It hops instead of walking. Numbers are
// scad/zaptus.scad's (sprite-match rebuild).
import { K, TAU, both, hash, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { bipedClips } from './lib/biped.mjs';
import { blinks, eyeKit } from './lib/face.mjs';
import { fold, isAny, near, petalD, side } from './lib/geo.mjs';

const BODY = [0.41, 0.28, 0.6];
const FOOT = [0.3, 0.17, 0.46];
const TUFT = [[0.24, 0.15, 0.35], [0.33, 0.22, 0.5], [0.44, 0.32, 0.62]];
const BOLT = [0.67, 0.77, 0.92];
const BOLT_DK = [0.55, 0.62, 0.75];

// the lathe profile [radius, z] of the egg
const PROF = [[4.5, 2.4], [7.5, 3.8], [9.6, 6.4], [10.8, 9.5], [11.2, 13], [11, 16.5], [10.3, 20], [9.1, 23.5], [7.3, 26.2],
  [4.6, 28], [0.01, 28.8]];
const rAt = (z) => {
  if (z <= PROF[0][1]) return PROF[0][0];
  for (let i = 0; i < PROF.length - 1; i++) {
    const [r0, z0] = PROF[i]; const [r1, z1] = PROF[i + 1];
    if (z <= z1) return r0 + ((z - z0) / (z1 - z0)) * (r1 - r0);
  }
  return 0;
};

const face = eyeKit({
  eyes: [
    { side: 'L', at: [7.18, -7.7, 17.6], size: 2.6, yaw: 43, flat: 0.3 },
    { side: 'R', at: [-2.18, -10.26, 17.8], size: 2.6, yaw: -12, flat: 0.3 },
  ],
  parent: 'body', skin: BODY,
});
const FLIP = { r: [4.5, 1.8, 2.3], p: [11.6, -0.5, 11.8], rot: [0, 26, -8] };

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [2.7, -1.6, 2.4] },
  { name: 'legR', parent: 'root', at: [-2.7, -1.6, 2.4] },
  { name: 'body', parent: 'root', at: [0, 0, 3] },
  { name: 'armL', parent: 'body', at: [8.4, -0.5, 12.8] },
  { name: 'armR', parent: 'body', at: [-8.4, -0.5, 12.8] },
  { name: 'wick', parent: 'body', at: [0, 0.4, 28.4] },
  { name: 'spark', parent: 'wick', at: [6.47, 0, 30.6] },
  { name: 'spark2', parent: 'wick', at: [4.16, 0, 37.1] },
  ...face.joints,
];

function assign(c, rgb) {
  if (near(rgb, BOLT, 0.03)) return 'spark';
  if (near(rgb, BOLT_DK, 0.03)) return c[2] > 36 ? 'spark2' : 'spark';
  if (near(rgb, FOOT, 0.03) && c[2] < 4.6) return `leg${side(c)}`;
  if (isAny(rgb, TUFT, 0.03) && c[2] > 27) return 'wick';
  if (near(rgb, BODY, 0.03) && Math.hypot(c[0], c[1]) > rAt(c[2]) + 0.05 && petalD(fold(c), FLIP.r, FLIP.p, FLIP.rot) < 1.2) {
    return `arm${side(c)}`;
  }
  return 'body';
}

// the wick sways and the sparks crackle (scale flicker on a beat that closes the loop)
const crackle = (u, steps, amp = 0.35) => {
  const k = Math.floor(u * steps) % steps;
  return { spark: { s: 1 - amp + 2 * amp * hash(k) }, spark2: { s: 1 - amp + 2 * amp * hash(k + 37) } };
};
const wick = (u, amp = 4, cycles = 2) => ({ wick: { r: [amp * osc(u, cycles), 0, amp * 0.8 * osc(u, cycles, 0.25)] } });

const base = bipedClips({
  face, hop: true, hopH: 2.4, hipH: 3, armSwing: 18, droop: 0.4, hopScale: 1,
  add: {
    idle: (t, u) => merge(wick(u, 3, 2), crackle(u, 16)),
    walk: (t, u) => merge(wick(u, 8, 2), crackle(u, 6)),
    idle_look: (t, u) => merge(wick(u, 3, 2), crackle(u, 12)),
    windup: (t, u) => ({ wick: { r: [-10 * smooth(u / 0.8), 0, 0] }, spark: { s: 1 + 0.5 * smooth(u / 0.8) }, spark2: { s: 1 + 0.5 * smooth(u / 0.8) } }),
    lunge: (t, u) => { const hit = K(u, [[0.12, 0], [0.4, 1], [0.62, 1], [1, 0]]); return { wick: { r: [14 * hit, 0, 0] }, spark: { s: 1 + 0.8 * hit }, spark2: { s: 1 + 0.6 * hit } }; },
    hurt: (t, u) => merge(wick(u, 12, 3), crackle(u, 8, 0.6)),
    recoil: (t, u) => wick(u, 6, 1),
    faint: (t, u) => { const d = smooth((u - 0.2) / 0.5); return { wick: { r: [30 * d, 0, -10 * d] }, spark: { s: 1 - 0.7 * d }, spark2: { s: 1 - 0.7 * d } }; },
    celebrate: (t, u) => merge(wick(u, 10, 3), crackle(u, 6, 0.5)),
    enter: (t, u) => ({ spark: { s: 0.3 + 0.9 * win(u, 0.3, 1, 0.1) }, spark2: { s: 0.3 + 0.9 * win(u, 0.3, 1, 0.1) } }),
    exit: (t, u) => wick(u, 6, 2),
  },
});

const clips = {
  ...base,

  // fidget: the wick fizzes up into a big spark, the egg shudders and squeezes its eyes, then a little pop
  idle_fizz: {
    seconds: 2.2,
    pose: (t, u) => {
      const on = win(u, 0.15, 0.7, 0.08);
      const pop = win(u, 0.7, 0.82, 0.04);
      const sh = Math.sin(TAU * 14 * u) * on;
      return merge({
        root: { p: [0, 0, 1.4 * pop] },
        body: { r: [0, 2 * sh, 0], s: [1 + 0.04 * on - 0.05 * pop, 1 + 0.04 * on - 0.05 * pop, 1 - 0.05 * on + 0.08 * pop] },
        ...face.pose(on > 0.4 ? 'squeeze' : pop > 0.3 ? 'happy' : 'open'),
        ...both('arm', { r: [0, -30 * pop - 10 * on, 0] }),
        wick: { r: [0, 0, 6 * sh] },
        spark: { s: 1 + 0.9 * on + 0.5 * pop },
        spark2: { s: 1 + 0.9 * on + 0.5 * pop },
      }, crackle(u, 22, 0.3 * on));
    },
  },

  // fidget: rocks from foot to foot like a wobbling egg, flippers out for balance
  idle_wobble: {
    seconds: 2,
    pose: (t, u) => {
      const on = win(u, 0.05, 0.9, 0.12);
      const s = osc(u, 2);
      return merge({
        body: { r: [0, 10 * s * on, 3 * s * on] },
        legL: { p: [0, 0, 0.5 * Math.max(0, -s) * on] },
        legR: { p: [0, 0, 0.5 * Math.max(0, s) * on] },
        ...face.pose('open', blinks(u, [[0.5, 0.55]])),
        ...both('arm', { r: [0, -25 * on, 0] }),
      }, wick(u, 8 * on, 2), crackle(u, 10));
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

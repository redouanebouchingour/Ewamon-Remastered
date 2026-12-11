// Yahit's rig: a gentleman grub standing on its segmented tail, the wide upper lump is its head, a top hat on top, a
// gold monocle on the near eye and two thin arms bent low into huge boxing gloves; the near glove (+X) is held 2.6
// higher in the scad. Numbers are scad/yahit.scad's (sprite-match rebuild).
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { eyeKit } from './lib/face.mjs';
import { blobD, capD, closest, isAny, near } from './lib/geo.mjs';
import { serpentClips } from './lib/serpent.mjs';

const SKIN = [0.6, 0.47, 0.43];
const SEGS = [[0.6, 0.58, 0.51], [0.42, 0.39, 0.34]];
const HAT = [[0.2, 0.2, 0.2], [0.15, 0.14, 0.14], [0.44, 0.18, 0.19]];
const GLOVE = [[0.84, 0.2, 0.2], [0.62, 0.13, 0.13], [0.92, 0.55, 0.5], [0.93, 0.91, 0.89]];

const face = eyeKit({
  eyes: [
    { side: 'R', at: [-2.84, -6.77, 25.3], size: 1.25, yaw: 8, flat: 0.5 },
    { side: 'L', at: [4.99, -5.52, 25.4], size: 1.15, yaw: 34, flat: 0.5 },
  ],
  skin: SKIN,
});
const spine = ['spine1', 'spine2'];
const DZ = { L: 2.6, R: -0.6 };
const ARM = (S) => { const s = S === 'L' ? 1 : -1; return [[s * 8.6, -0.5, 18.6], [s * 11.4, -1.6, 13.6], [s * 14.8, -1.6, 17 + DZ[S]]]; };
const LUMP = [[[9.6, 8, 2.6], [0, 0, 17.6]], [[10.2, 8.5, 4], [0, 0, 21.2]], [[7.4, 6.8, 2.4], [-0.4, 0, 27.4]]];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'spine1', parent: 'root', at: [0.9, 0, 5.5] },
  { name: 'spine2', parent: 'spine1', at: [0.5, 0, 11] },
  { name: 'head', parent: 'spine2', at: [0, 0, 16.5] },
  { name: 'hat', parent: 'head', at: [-1.4, 0, 29.6] },
  { name: 'armL', parent: 'head', at: ARM('L')[0] },
  { name: 'foreL', parent: 'armL', at: ARM('L')[1] },
  { name: 'armR', parent: 'head', at: ARM('R')[0] },
  { name: 'foreR', parent: 'armR', at: ARM('R')[1] },
  ...face.joints,
];

const byZ = (z) => (z < 5.5 ? 'root' : z < 11 ? 'spine1' : 'spine2');

function assign(c, rgb) {
  const S = c[0] >= 0 ? 'L' : 'R';
  if (isAny(rgb, HAT, 0.03) && c[2] > 29.2) return 'hat';
  if (isAny(rgb, GLOVE, 0.03)) return `fore${S}`;
  if (isAny(rgb, SEGS, 0.03) && c[2] < 15.5) return byZ(c[2]);
  const a = ARM(S);
  return closest([
    ['head', blobD(c, LUMP)],
    [`arm${S}`, near(rgb, SKIN, 0.03) ? capD(c, a[0], a[1], 2.7, 2.6) : 9],
    [`fore${S}`, near(rgb, SKIN, 0.03) ? capD(c, a[1], a[2], 2.6, 2.5) : 9],
  ]);
}

const hatBob = (amp, cycles, u) => ({ hat: { r: [amp * osc(u, cycles, 0.2), 0, 0.5 * amp * osc(u, cycles / 2, 0.4)] } });

const base = serpentClips({
  face, spine,
  add: {
    idle: (t, u) => hatBob(1.5, 2, u),
    walk: (t, u) => hatBob(4, 2, u),
    hurt: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.3]]); return { hat: { p: [0, 0, 2 * k], r: [-16 * k, 0, 10 * k] } }; },
    celebrate: (t, u) => hatBob(8, 2, u),
    // a straight right jab on the hit
    lunge: (t, u) => { const hit = K(u, [[0.12, 0], [0.4, 1], [0.62, 1], [1, 0]]); return { armR: { r: [-40 * hit, 0, -30 * hit] }, foreR: { r: [-30 * hit, 0, 0] } }; },
  },
});

const clips = {
  ...base,

  // fidget: shadowboxing, a left-right-left of quick jabs, the head bobbing
  idle_shadowbox: {
    seconds: 2,
    pose: (t, u) => {
      const jab = (a, b) => K(u, [[a, 0], [a + 0.06, 1], [b, 0]]);
      const l1 = jab(0.15, 0.3); const r1 = jab(0.35, 0.5); const l2 = jab(0.55, 0.7);
      return merge({
        head: { r: [3 * osc(u, 4), 0, 6 * (r1 - l1 - l2)] },
        armL: { r: [-40 * (l1 + l2), 0, 30 * (l1 + l2)] },
        foreL: { r: [-30 * (l1 + l2), 0, 0] },
        armR: { r: [-40 * r1, 0, -30 * r1] },
        foreR: { r: [-30 * r1, 0, 0] },
        ...face.pose('open', 0.3 * win(u, 0.12, 0.75, 0.05)),
      }, hatBob(2, 4, u));
    },
  },

  // fidget: lifts its hat with the left glove, a polite bow, and sets it back down
  idle_hattip: {
    seconds: 2.4,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.22, 1], [0.7, 1], [0.88, 0]]);
      const bow = win(u, 0.3, 0.66, 0.08);
      return {
        spine2: { r: [8 * bow, 0, 0] },
        head: { r: [10 * bow, 0, 0] },
        armL: { r: [-30 * up, -40 * up, 0] },
        foreL: { r: [-20 * up, 0, 0] },
        hat: { p: [0, 0, 3 * up], r: [-10 * bow, 0, 0] },
        ...face.pose(bow > 0.5 ? 'happy' : 'open'),
      };
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

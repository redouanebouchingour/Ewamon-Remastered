// Kygra's rig: a hunched penguin-knight with two flipper blades half spread and mirrored, a big helm with a gold
// trident over the face and a crown of five forked plumes (each side's front and back plume move as an ear, the short
// centre one stays on the head). Numbers are scad/kygra.scad's (game stance 2026-12-09: everything along the axes,
// mirrored about x = 0).
import { K, TAU, both, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, blob, ell, inFrame, limb, pick, slab } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { subFrame } from './lib/geo.mjs';

// ---- the head (the scad widens the whole helm about the neck: HP, HK, HT and headScale())
const HP = [0, -2.6, 22];
const HK = [1.45, 1.25, 1.1];
const HT = (p) => p.map((v, i) => HP[i] + HK[i] * (v - HP[i]));
const HF = subFrame(HP.map((v, i) => v - HK[i] * v), [0, 0, 0], HK);
const FACE = [0, -3.6, 25.2];
const FACEF = subFrame(FACE);
const FACE_ELLS = [[[3.6, 2.6, 2.2], [0, 0.4, 4.4]], [[5.0, 3, 2.6], [0, 0, 2.0]], [[4.8, 3, 2.6], [0, -0.2, -0.6]],
  [[4.0, 2.6, 2], [0, -0.8, -3.4]], [[1.4, 1.6, 1.2], [0, -1.6, -5.4]]];
const SKULL = [[4.8, 4.4, 4.6], [0, 0.4, 26.5]];
const CREST = [[[2.8, 3.4, 2.6], [0, 4, 28.4]], [[1.4, 2.4, 1.4], [0, 8.2, 29.6]]];

const eyeL = { side: 'L', at: HT([1.9, -6.35, 23.3]), size: 1.1, yaw: 14 };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: [0.17, 0.33, 0.58] });

// plume(h, w * 1.1) at translate(HT([x, y, z0])) rotate([0, tilt, turn]): tested as the slab of its whole box
const plumeT = (p) => slab([[-p[4] * 0.55, 0], [p[4] * 0.55, 0], [p[4] * 0.55, p[3] - p[2]], [-p[4] * 0.55, p[3] - p[2]]], 1.7, 0.7,
  subFrame(HT([p[0], p[1], p[2]]), [0, p[5], p[6]]));
const PLUME_FRONT = [2.1, -0.6, 28, 39.4, 3.0, 7, 12];
const PLUME_BACK = [3.4, 3.6, 28, 38.3, 3.2, 16, 28];
const PLUME_MID = [0, 1.6, 29, 35, 2.3, 0, 0];

// ---- the arms and blades (+X numbers; the '*' parts are mirrored by pick())
const SH = [3.6, 0.4, 20.2];
const ROOT = [4.4, 0.6, 18.8];
const BLF = subFrame(ROOT, [0, 20, 18]);
const BLADE = [[2.4, 19.8], [4.6, 21.6], [6.4, 22.2], [7.6, 23.8], [10, 23.4], [12, 24], [15, 24.4], [18.3, 24.9], [18.3, 22.4],
  [16.2, 19.6], [14, 16.4], [13.2, 13.2], [10.6, 12.5], [8.6, 13.1], [5, 13.1], [3.3, 15.8]].map(([x, z]) => [x - 3, z - 19]);

// ---- the legs
const HIP = [2.4, 0.6, 14.4]; const KNEE = [3.4, -2.4, 10.8]; const ANK = [3.9, 0.8, 5.6]; const FOOT = [4.1, -0.4, 1.0];
const TOES = [[[5.6, -3.8, 0.3], 0.8], [[2.8, -3.6, 0.3], 0.75], [[4.4, 2.6, 0.4], 0.5]];
const legT = any(limb(HIP, KNEE, 2.1, 1.4), limb(KNEE, ANK, 1.4, 0.95), limb(ANK, FOOT, 0.95, 0.9), ell([1.3, 1.3, 1], FOOT),
  ...TOES.map(([tip, r]) => limb(FOOT, tip, r, 0.3)));

const TORSO = [[[4, 3.6, 4.4], [0, 0.6, 16.2]], [[3.6, 3.2, 2.8], [0, -0.6, 19.4]]];
const NECK = [0, -2.6, 23];
const mirrorX = ([x, y, z]) => [-x, y, z];

export const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: HIP },
  { name: 'legR', parent: 'root', at: mirrorX(HIP) },
  { name: 'body', parent: 'root', at: [0, 0.6, 14] },
  { name: 'head', parent: 'body', at: [0, -1.8, 22.4] },
  // each side's front and back plume pivot where they leave the head
  { name: 'earL', parent: 'head', at: HT([2.8, 1.4, 29.6]) },
  { name: 'earR', parent: 'head', at: HT([-2.8, 1.4, 29.6]) },
  { name: 'armL', parent: 'body', at: SH },
  { name: 'foreL', parent: 'armL', at: ROOT },
  { name: 'armR', parent: 'body', at: mirrorX(SH) },
  { name: 'foreR', parent: 'armR', at: mirrorX(ROOT) },
  ...face.joints,
];

export const parts = [
  ['body', any(blob(TORSO), limb([0, -0.6, 20], NECK, 2.4, 2.2),
    ...[-1, 0, 1, 2].map((i) => ell([1, 0.5, 3], [(i - 0.5) * 2.3, 3.8 - Math.abs(i - 0.5) * 0.3, 18.6])))],
  ['head', any(inFrame(HF, any(inFrame(FACEF, blob(FACE_ELLS)), blob([SKULL, ...CREST]),
    inFrame(FACEF, limb([0, -2.5, -4.4], [0, -2.1, -6.8], 1, 0.35)))), plumeT(PLUME_MID))],
  ['ear*', any(plumeT(PLUME_FRONT), plumeT(PLUME_BACK))],
  ['arm*', any(ell([1.7, 1.7, 1.5], SH), limb(SH, ROOT, 1.5, 1.4))],
  ['fore*', slab(BLADE, 1.95, 0.6, BLF)],
  ['leg*', legT],
];

function assign(c) {
  return pick(c, parts);
}

/** Layers several `add` maps ({ clip: (t, u) => pose }) into one. */
export const addAll = (...maps) => Object.fromEntries([...new Set(maps.flatMap((m) => Object.keys(m)))]
  .map((k) => [k, (t, u) => merge(...maps.map((m) => m[k]?.(t, u)))]));

export const clipsFor = (extra = {}) => {
  const base = bipedClips({
    face, hipH: 13, stride: 18, armSwing: 8, hopScale: 0.7, droop: 0.6,
    // the right blade slashes down and across
    punch: { arm: [-55, 0, -20], fore: [-25, 0, 0] },
    cheer: { arm: [-20, -45, 0], fore: [0, 0, 0] },
    add: addAll({ idle: (t, u) => both('ear', { r: [0, -3 * osc(u, 2), 0] }) }, extra),
  });
  return {
    ...base,

    // fidget: it lifts the right blade and inspects its edge, turning it in the light, then flicks it clean
    idle_inspect: {
      seconds: 2.6,
      pose: (t, u) => {
        const up = K(u, [[0, 0], [0.2, 1], [0.7, 1], [0.85, 0]]);
        const turn = Math.sin(TAU * 2 * (u - 0.2)) * win(u, 0.2, 0.7, 0.08);
        const flick = win(u, 0.78, 0.92, 0.04);
        return {
          body: { r: [0, 0, -8 * up] },
          head: { r: [10 * up, 0, -18 * up] },
          ...face.pose('open', 0.3 * up + blinks(u, [[0.5, 0.56]])),
          armR: { r: [-50 * up - 15 * flick, 0, -10 * up] },
          foreR: { r: [-30 * up, 25 * turn, 0] },
          ...both('ear', { r: [-6 * up, 0, 0] }),
        };
      },
    },

    // fidget: a proud crest flare, the plumes fanning out and back while it stretches tall
    idle_crest: {
      seconds: 2,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.25, 1], [0.6, 1], [0.9, 0]]);
        const sh = Math.sin(TAU * 6 * u) * win(u, 0.3, 0.6, 0.05);
        return {
          body: { r: [-5 * on, 0, 0], s: [1, 1, 1 + 0.03 * on] },
          head: { r: [-10 * on, 0, 0] },
          ...face.pose('open', 0.4 * on),
          ...both('ear', { r: [-6 * on, 12 * on + 3 * sh, 0] }),
          ...both('arm', { r: [0, -6 * on, 0] }),
        };
      },
    },
  };
};

export default rigDef({ joints, assign, extras: face.extras, clips: clipsFor() });

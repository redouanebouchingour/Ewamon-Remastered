// Lithokrysm's rig: a hunched stone warrior, its helm visor (gold-seamed, red eyes under its rim) on a cobbled skull
// under a crystal crown, and two big layered-rock shields on short sandstone arms (fore*, pivot at the elbow). The
// shields are not mirror images: the far one (R) hangs a little lower and further in, as do the legs. Numbers are
// scad/lithokrysm.scad's.
import { K, TAU, both, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, blob, ell, limb, pick, slab } from './lib/biped.mjs';
import { eyeKit, mirrorEye } from './lib/face.mjs';
import { isAny, near, subFrame } from './lib/geo.mjs';

const VISOR = [0.38, 0.33, 0.31];
const SHIELDC = [[0.22, 0.17, 0.17], [0.80, 0.44, 0.20], [0.28, 0.22, 0.21], [0.45, 0.40, 0.37]];
const DARKHI = [0.35, 0.29, 0.28];                       // a shield layer, and the boots' top rims
const FRINGE = [[0.84, 0.78, 0.80], [0.56, 0.42, 0.54]];  // the shields' crystals
const HEADC = [VISOR, [0.93, 0.72, 0.20], [0.42, 0.30, 0.40], [0.92, 0.30, 0.08], [0.52, 0.07, 0.04],
  [1, 1, 1], [0.14, 0.09, 0.08]];                        // visor, gold, amethyst crystals, eyes, glint, sockets
// the smoky crown crystals are within a hair of the stoneA cobbles (thighs, knees, spine), so only above the skull
const SMOKY = [0.68, 0.64, 0.62];
const STONE = [[0.59, 0.55, 0.53], [0.68, 0.64, 0.61], [0.51, 0.46, 0.45], [0.72, 0.68, 0.66]];
const SAND = [[0.70, 0.50, 0.34], [0.47, 0.28, 0.19]];
const LEGC = [[0.30, 0.24, 0.22], [0.19, 0.14, 0.14], [0.58, 0.30, 0.17]];   // boots, ridges, claws

const eyeL = { side: 'L', at: [4.1, -9.0, 23.8], size: 1.05, yaw: 45 };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: VISOR });

// legs: [hip, knee, boot top, boot bottom, foot, side]
const LEG = {
  L: [[3.6, 0.5, 14], [7, 0.5, 9.8], [7.6, 1, 9.4], [8, 1, 1.4], [8.1, 0, 1.2], 1],
  R: [[-3.6, 0.5, 14], [-7.4, -1, 10.8], [-5.6, -1, 10], [-4.8, -1, 1.4], [-4.8, -2, 1.2], -1],
};
const SH_AT = { L: [12.9, 2, 14.7], R: [-11.8, 2, 13.4] };
const SHIELD = [[-3.1, 6.6], [-1, 6.5], [1.5, 4.8], [4, 2.5], [5.5, -0.6], [5.2, -4.5], [3.9, -7.6], [2, -6.7], [-1, -5],
  [-3.5, -4], [-5.5, -2.6], [-6.3, 0.4], [-5.7, 3.6], [-4.5, 5.8]];
const ELBOW = [7.6, 2, 19.8];

const add = (a, b) => a.map((v, i) => v + b[i]);
const rad = (d) => (d * Math.PI) / 180;
const SKULL = [[6.2, 5.2, 4.8], [0, -0.8, 28]];
const HUMP = [[6.6, 4.4, 4.2], [0, 2.2, 25.5]];
const on = ([r, p], az, el, k = 0.93) => add(p, [r[0] * Math.sin(rad(az)) * Math.cos(rad(el)) * k, -r[1] * Math.cos(rad(az)) * Math.cos(rad(el)) * k, r[2] * Math.sin(rad(el)) * k]);
const skullStones = [];
for (let az = -165; az <= 165; az += 30) for (const el of [10, 40]) if (Math.abs(az) > 45 || (el > 35 && Math.abs(az) > 30)) skullStones.push(ell([1.7, 1.7, 1.2], on(SKULL, az, el)));
for (let az = -150; az <= 150; az += 50) skullStones.push(ell([1.6, 1.6, 1.1], on(SKULL, az, 68)));
for (const az of [-25, 25]) skullStones.push(ell([1.6, 1.5, 1.2], on(SKULL, az, 58)));
const humpStones = [];
for (const az of [-125, -95, -65, 65, 95, 125]) for (const el of [-5, 30]) humpStones.push(ell([1.6, 1.6, 1.3], on(HUMP, az, el)));
const spine = [[-1.4, 21.4, 1.6], [1.4, 21.2, 1.5], [-1.7, 19, 1.4], [1.3, 18.9, 1.5], [0, 17.2, 1.4], [-1, 15.2, 1.3], [1.2, 15.3, 1.2], [0, 13.4, 1.2]]
  .map(([x, z, r]) => ell([r, 1, r * 0.85], [x, (z > 18 ? 4.5 : z > 16 ? 3.6 : 3.4) - Math.abs(x) * 0.3, z]));
const shoulderStones = [1, -1].flatMap((k) => [ell([2, 1.8, 1.8], [5.2 * k, -1.2, 23.8]), ell([1.6, 1.4, 1.4], [4.4 * k, -2.8, 21.8]), ell([1.7, 1.6, 1.5], [6.6 * k, 0.4, 26.4])]);

const VISOR_F = subFrame([0, -7.6, 26.2], [-41, 0, 0]);
const visor = (c) => { const q = VISOR_F.local(c); return Math.min(ell([4.3, 2.9, 4.9], [0, 0, 1.5])(q), ell([1.6, 1.6, 1.5], [0, -0.3, -5.2])(q)) / 1.15; };
const head = any(ell(...SKULL), ...skullStones, ell([4.4, 3.6, 2.4], [0, -5.6, 21.6]), ell([1.5, 1.1, 1], [-1.6, -8.6, 20.6]),
  ell([1.5, 1.1, 1], [1.8, -8.4, 20.6]), ell([1.9, 2, 1.9], [3.5, -7.6, 23.8]), ell([1.9, 2, 1.9], [-3.5, -7.6, 23.8]), visor);
const TORSO = [[[4.4, 3.8, 3.6], [0, 1, 20.5]], [[3.2, 2.8, 2.4], [0, 1, 16.5]], [[4.2, 3.2, 2.4], [0, 0.8, 14]]];
const body = any(blob(TORSO), ell(...HUMP), ...humpStones, ...spine, ...shoulderStones);
const arm = (k) => any(ell([1.6, 1.6, 1.6], [5 * k, 1.5, 22]), limb([5 * k, 1.5, 22], [ELBOW[0] * k, ELBOW[1], ELBOW[2]], 1.4, 1.3));
const legTest = (S) => {
  const [hip, knee] = LEG[S];
  const mid = hip.map((v, i) => (v + knee[i]) / 2);
  return any(ell([2.6, 2.6, 2.6], hip), limb(hip, knee, 2.5, 2.1), ell([1.3, 0.9, 1.2], add(mid, [0, -1.9, 0.4])),
    ell([1.1, 1, 1], add(mid, [LEG[S][5] * 1.6, -0.6, -0.8])), ell([2.1, 2.1, 2.1], knee));
};
// the shields' slabs, in their own (stretched) frame; the far one is mirrored in x first
const SHF = { L: subFrame(SH_AT.L, [0, 0, 0], [1 / 0.866, 1, 1]), R: subFrame([11.8, 2, 13.4], [0, 0, 0], [1 / 0.866, 1, 1]) };
const shield = (S) => (c) => slab(SHIELD, 4.6, 0.8, SHF[S])(S === 'L' ? c : [-c[0], c[1], c[2]]);

const side = (c) => (c[0] >= 0 ? 'L' : 'R');
const stoneParts = [['head', head], ['body', body], ['legL', legTest('L')], ['legR', legTest('R')]];

function assign(c, rgb) {
  const S = side(c);
  if (isAny(rgb, FRINGE, 0.02)) return `fore${S}`;
  if (near(rgb, DARKHI, 0.02)) {
    const top = LEG[S][2];
    if (Math.hypot(c[0] - top[0], c[1] - top[1]) < 2.7 && c[2] > top[2] - 0.6 && c[2] < top[2] + 0.5) return `leg${S}`;
    return `fore${S}`;
  }
  if (isAny(rgb, SHIELDC, 0.02)) return `fore${S}`;
  if (isAny(rgb, HEADC, 0.02) || (near(rgb, SMOKY, 0.02) && c[2] > 29)) return 'head';
  if (isAny(rgb, LEGC, 0.02)) return `leg${S}`;
  if (isAny(rgb, SAND, 0.02)) return pick(c, [['body', any(blob(TORSO), ell(...HUMP))], ['armL', arm(1)], ['armR', arm(-1)]]);
  if (isAny(rgb, STONE, 0.02)) return pick(c, stoneParts);
  return 'body';
}

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: LEG.L[0] },
  { name: 'legR', parent: 'root', at: LEG.R[0] },
  { name: 'body', parent: 'root', at: [0, 0.8, 14] },
  { name: 'head', parent: 'body', at: [0, 0, 25.5] },
  { name: 'armL', parent: 'body', at: [5, 1.5, 22] },
  { name: 'armR', parent: 'body', at: [-5, 1.5, 22] },
  { name: 'foreL', parent: 'armL', at: ELBOW },
  { name: 'foreR', parent: 'armR', at: [-ELBOW[0], ELBOW[1], ELBOW[2]] },
  ...face.joints,
];

const base = bipedClips({
  face, hipH: 14, stride: 14, armSwing: 8, hopScale: 0, droop: 0.6,
  // a shield bash: the right shield swings forward and in
  punch: { arm: [-55, 0, 15], fore: [-15, 0, 0] },
  cheer: { arm: [-10, -55, 0], fore: [0, 0, 0] },
});

const clips = {
  ...base,

  // fidget: it clashes its two shields together in front of it, the crystals ringing with a shiver
  idle_clash: {
    seconds: 2.2,
    pose: (t, u) => {
      const shut = K(u, [[0, 0], [0.25, 1], [0.32, 0.85], [0.4, 1], [0.6, 1], [0.85, 0]]);
      const ring = Math.sin(TAU * 10 * u) * win(u, 0.25, 0.6, 0.05);
      return {
        body: { r: [5 * shut, 0, 0] },
        head: { r: [4 * shut + 1.5 * ring, 0, 1.5 * ring] },
        ...both('arm', { r: [-30 * shut, 0, -25 * shut] }),
        ...both('fore', { r: [0, 0, -15 * shut] }),
      };
    },
  },

  // fidget: a heavy stomp of one boot, a shake of dust off the shields
  idle_stomp: {
    seconds: 2,
    pose: (t, u) => {
      const lift = win(u, 0.1, 0.4, 0.12);
      const sh = Math.sin(TAU * 8 * u) * win(u, 0.4, 0.7, 0.04);
      return {
        root: { r: [0, -3 * lift, 0] },
        legL: { r: [-18 * lift, 3 * lift, 0] },
        body: { r: [0, 2 * lift, 2 * sh] },
        head: { r: [3 * sh, 0, 0] },
        ...both('fore', { r: [2 * sh, 3 * sh, 0] }),
        ...both('arm', { r: [0, -4 * osc(u, 1), 0] }),
      };
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

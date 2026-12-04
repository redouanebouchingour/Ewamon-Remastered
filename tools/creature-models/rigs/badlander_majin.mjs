// Badlander Majin's rig: Badlander's body and joints (scad/badlander_majin.scad is a copy of Badlander's with its
// numbers), without the wheat stalk, plus the bandana tails that stream up as flames (flame1 to flame3) and flicker in
// every clip, and a snarl fidget. The fur, the paws and the mantle are all one black, so the fur is cut by the scad's
// primitives (the nearest wins), the shoulder sprays of spiky fur go with the upper arms.
import { K, TAU, both, hash, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, blob, chain, ell, fromSheet, inFrame, limb, pick } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { chainHit, isAny, near, subFrame } from './lib/geo.mjs';

const FUR = [0.18, 0.15, 0.15];      // the fur, the mantle and the paws
const HEADC = [[0.28, 0.24, 0.23], [0.28, 0.25, 0.22], [0.46, 0.42, 0.38], [0.75, 0.63, 0.51], [0.25, 0.02, 0.03],
  [0.11, 0.07, 0.07], [0.08, 0.05, 0.05], [0.95, 0.30, 0.18]];   // muzzle, hat, hat band, teeth, mouth, nose, ink, eyes
const CRACK = [0.85, 0.12, 0.15];
const EMBER = [0.88, 0.33, 0.20];
const STRAP = [0.72, 0.15, 0.17];
const ROPE = [0.56, 0.50, 0.38];
const CAPE = [0.47, 0.39, 0.30];
const GREY = [0.43, 0.41, 0.39];     // the cape's patches
const LEATHER = [0.40, 0.33, 0.27];
const PANTS = [0.53, 0.43, 0.33];    // the trousers and the belt
const BOOT = [[0.17, 0.13, 0.13], [0.52, 0.47, 0.43], [0.33, 0.26, 0.23]];   // boots, spurs, cuffs
const CLAW = [0.42, 0.39, 0.36];
const SHIRT = [0.25, 0.27, 0.30];

// translate(fs(-5, 31, -8)) rotate([0, 0, -48]) scale(1.1): the head's own frame
const HEAD = subFrame(fromSheet(-2.5, 31, -8), [0, 0, -48], 1.1);
const H = (p) => HEAD.world(p);

const eyeL = { side: 'L', at: [2.15, -3.6, 1.4], size: 0.8, yaw: 50, frame: HEAD };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: FUR });

const SHOULDER = { L: [12.0, 0.0, 26.4], R: [-12.5, 0.5, 25.6] };
const ELBOW = { L: [16.0, -2.0, 22.5], R: [-10.4, -4.0, 20.0] };
const WRIST = { L: [14.0, -8.0, 19.4], R: [-11.5, -6.5, 16.0] };
const PAW = { L: [13.4, -9.8, 18.2], R: [-11.4, -7.0, 13.6] };
// paw(p, yaw, down): the fingers and claws run along this direction for about 5.3 units
const pawDir = (yaw, down) => { const r = Math.PI / 180, cd = Math.cos(down * r); return [cd * Math.sin(yaw * r), -cd * Math.cos(yaw * r), -Math.sin(down * r)]; };
const CLAWS = { L: pawDir(20, 40), R: pawDir(-10, 62) };
const along = (p, d, k) => p.map((v, i) => v + d[i] * k);
// tuft(p, a, len, w, c, tilt): its tip, for a capsule from the root to the tip
const D = Math.PI / 180;
const tuft = (p, a, len, tilt, r = 1.4) => {
  const st = Math.sin(tilt * D);
  return limb(p, [p[0] + len * st * Math.sin(a * D), p[1] - len * st * Math.cos(a * D), p[2] - len * Math.cos(tilt * D)], r, r * 0.55);
};

// the flame tongues out of the knot: one chain along the main tongue, the others follow its links
const FLAME_COLS = [STRAP, EMBER];
const FLAME = [[5.5, -2.5, 33.6], [8.2, -1.6, 35.4], [10.4, -0.8, 37.0], [14.0, 0.6, 39.6]];
const flames = ['flame1', 'flame2', 'flame3'];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [4.5, -0.5, 12.5] },
  { name: 'legR', parent: 'root', at: [-4.5, -1.0, 12.5] },
  { name: 'body', parent: 'root', at: [0, 0, 14.5] },
  { name: 'head', parent: 'body', at: H([0, 1.5, -3]) },
  ...['L', 'R'].flatMap((S) => [
    { name: `arm${S}`, parent: 'body', at: SHOULDER[S] },
    { name: `fore${S}`, parent: `arm${S}`, at: ELBOW[S] },
    { name: `hand${S}`, parent: `fore${S}`, at: WRIST[S] },
  ]),
  { name: 'cape1', parent: 'body', at: [0, 3, 25] },
  { name: 'flame1', parent: 'body', at: FLAME[0] },
  { name: 'flame2', parent: 'flame1', at: FLAME[1] },
  { name: 'flame3', parent: 'flame2', at: FLAME[2] },
  ...face.joints,
];

const torso = blob([[[8.0, 6.5, 3.5], [0, 0, 14.5]], [[9.6, 7.2, 5.0], [0, -2.0, 26]]]);
// the black mantle: its dome, the chest fur, the yoke and the lobes round its edge
const mantleLobes = [];
for (let a = 44, k = 0; a <= 316; a += 15, k++) {
  mantleLobes.push(tuft([0.5 + 15.0 * Math.sin(a * D), 2.0 - 8.5 * Math.cos(a * D), 22.4 + 0.6 * (k % 2)], a, 3.4 + 2.0 * (k % 2) + (k % 3 === 2 ? 1.6 : 0), 16));
}
const mantle = any(ell([15.6, 8.8, 8.0], [0.5, 2.0, 23.6]), blob([[[8.4, 6.8, 3.5], [0, -0.3, 14.5]], [[10.0, 7.6, 5.0], [0, -2.3, 26]]]),
  ell([10.0, 6.4, 3.2], [0, -0.5, 28.4]), ...mantleLobes);
const sprays = {
  L: any(...[[13.5, -2.5, 29.0, 60, 6.0, 55], [15.5, -1.0, 27.0, 85, 6.5, 50], [15.0, -3.5, 25.5, 70, 6.0, 40], [16.0, 0.5, 24.0, 100, 5.5, 45]]
    .map((q) => tuft([q[0], q[1], q[2]], q[3], q[4], q[5]))),
  R: any(...[[-14.0, -1.5, 28.0, -75, 5.0, 50], [-15.0, 0.5, 25.5, -95, 5.0, 45]].map((q) => tuft([q[0], q[1], q[2]], q[3], q[4], q[5]))),
};
const legs = [
  ...chain(['legL'], [[4.5, -0.5, 12.5], [2.6, -3.4, 7.6], [7.4, -1.2, 4.6]], [3.9, 3.4, 2.8]),
  ['legR', limb([-4.5, -1.0, 12.5], [-7.6, -4.0, 6.0], 3.9, 3.2)],
];
const sleeves = ['L', 'R'].map((S) => [`arm${S}`, limb(SHOULDER[S], ELBOW[S], 3.3, 3.0)]);
// the black forearms with the spiky tufts at the elbows
const elbowTufts = {
  L: [[0.1, 60], [0.3, 100], [0.5, 140], [0.2, 20]].map((q) => tuft(along(along(ELBOW.L, [-2.0, -6.0, -3.1], q[0]), [1.6, 0.8, 0.8], 1), q[1], 3.0, 70, 1.0)),
  R: [[0.1, -70], [0.4, -100], [0.2, -130]].map((q) => tuft(along(along(ELBOW.R, [-1.1, -2.5, -4.0], q[0]), [-1.8, 0.5, 0.6], 1), q[1], 3.0, 70, 1.0)),
};
const fores = ['L', 'R'].map((S) => [`fore${S}`, any(limb(ELBOW[S], WRIST[S], 3.1, 2.6), ...elbowTufts[S])]);
const hands = ['L', 'R'].map((S) => [`hand${S}`, any(ell([2.9, 2.4, 2.5], PAW[S]), limb(PAW[S], along(PAW[S], CLAWS[S], 4.6), 2.6, 1.2))]);
// the head's parts in its own frame: skull, muzzle, nose, chin, the hat over them
const inHead = inFrame(HEAD, any(ell([4.8, 5.2, 4.6], [0, 0.5, 0.2]), blob([[[2.7, 3.0, 2.5], [0, -3.0, -0.9]], [[2.0, 1.8, 1.7], [0, -6.0, -0.5]]]),
  ell([1.45, 1.05, 1.05], [0, -7.0, -0.1]), blob([[[2.6, 2.4, 1.6], [0, -2.0, -3.3]], [[1.4, 1.3, 1.0], [0, -3.8, -3.5]]]),
  ell([9.0, 10.0, 3.8], [0, -2.6, 5.0])));

function assign(c, rgb) {
  const S = c[0] >= 0 ? 'L' : 'R';
  if (isAny(rgb, FLAME_COLS, 0.03) && c[2] > 32.4 && c[0] > 5) return flames[Math.min(2, chainHit(c, FLAME, [1.1, 0.9, 0.7, 0.15]).i)];
  if (near(rgb, ROPE, 0.03)) return 'body';                                  // the lasso
  if (near(rgb, EMBER, 0.03)) return c[2] > 25 && inHead(c) < 1.2 ? 'head' : 'body';   // hat ring, else straps, lasso
  if (isAny(rgb, HEADC, 0.02)) return 'head';
  if (near(rgb, BOOT[0], 0.01) && c[2] < 8) return `leg${S}`;              // the boots: a hair off the fur's black
  if (near(rgb, FUR, 0.02)) return pick(c, [['head', inHead], ['body', mantle], ...sleeves.map(([n]) => [n, sprays[n.slice(-1)]]), ...fores, ...hands]);
  if (near(rgb, CRACK, 0.03)) return pick(c, [['head', inHead], ...fores]);  // the face's cracks, the veins
  if (near(rgb, CAPE, 0.03)) return 'cape1';
  if (near(rgb, CLAW, 0.02)) return pick(c, hands);
  if (near(rgb, GREY, 0.02)) return 'cape1';                                 // the patches
  if (isAny(rgb, BOOT, 0.03)) return c[2] < 8 ? `leg${S}` : 'body';          // boots and spurs; the buckle's steel
  if (near(rgb, LEATHER, 0.03)) return c[1] > 7 && c[2] < 23 ? 'cape1' : 'body';   // the cape's fold lines, else straps
  if (near(rgb, PANTS, 0.03)) return pick(c, [...legs, ['body', ell([8.6, 7.0, 1.6], [0, -0.2, 14.2])]]);
  if (near(rgb, SHIRT, 0.03)) return c[2] < 18 ? 'body' : pick(c, [['body', torso], ...sleeves]);  // the strips round the belt
  return 'body';                                                             // knot, neck band, bandolier, holster, buckle
}

// the flames lick upwards: a fast wave plus a beat of hashed flicker, counted in whole steps per loop
const lick = (u, cycles, amp = 1) => {
  const steps = Math.max(2, Math.round(cycles * 6));
  const k = Math.floor(u * steps) % steps;
  return Object.fromEntries(flames.map((n, i) => [n, {
    r: [amp * (5 * osc(u, cycles, -0.15 * i) + 3 * (hash(k * 7 + i) - 0.5)), 0, amp * 7 * osc(u, cycles, 0.25 - 0.15 * i)],
    s: 1 + 0.1 * amp * (hash(k * 13 + i) - 0.5),
  }]));
};

const base = bipedClips({
  face, cape: ['cape1'], hipH: 12.5, stride: 18, armSwing: 14, hopScale: 0.2,
  punch: { arm: [-80, 0, 0], fore: [-15, 0, 0] },
  cheer: { arm: [-20, -115, 0], fore: [-10, 25, 0] },
  add: {
    idle: (t, u) => lick(u, 4),
    walk: (t, u) => merge(lick(u, 1, 1.2), { flame1: { r: [12, 0, 0] } }),
    windup: (t, u) => lick(u, 1, 1.3),
    lunge: (t, u) => merge(lick(u, 1, 1.5), { flame1: { r: [18 * win(u, 0.3, 0.8, 0.1), 0, 0] } }),
    hurt: (t, u) => lick(u, 2, 1.6),
    recoil: (t, u) => lick(u, 1, 1.2),
    faint: (t, u) => merge(lick(u, 2, 1), Object.fromEntries(flames.map((n) => [n, { s: 1 - 0.5 * Math.min(1, u * 1.4) }]))),
    celebrate: (t, u) => lick(u, 2, 1.8),
    enter: (t, u) => merge(lick(u, 1, 1.4), { flame1: { s: 0.4 + 0.6 * Math.min(1, u * 2) } }),
    exit: (t, u) => lick(u, 1, 1.2),
  },
});

const clips = {
  ...base,

  // fidget: tips the hat brim with its left paw and a slow nod, then lets the arm swing back down
  idle_tiphat: {
    seconds: 2.2,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.3, 1], [0.65, 1], [0.9, 0]]);
      const nod = win(u, 0.35, 0.62, 0.08);
      return merge({
        body: { r: [0, 0, 4 * up] },
        head: { r: [12 * nod, 0, 8 * up] },
        armL: { r: [-70 * up, 18 * up, -10 * up] },
        foreL: { r: [-60 * up, 0, 0] },
        handL: { r: [-20 * up, 0, 0] },
        ...face.pose('open', blinks(u, [[0.45, 0.55]])),
      }, lick(u, 4));
    },
  },

  // fidget: a snarl. It hunches, the head drops and shakes, the paws curl and the flames roar up
  idle_snarl: {
    seconds: 2.2,
    pose: (t, u) => {
      const on = win(u, 0.1, 0.8, 0.12);
      const sh = Math.sin(TAU * 10 * u) * on;
      return merge({
        body: { r: [6 * on, 0, 0] },
        head: { r: [8 * on, 2 * sh, 3 * sh] },
        ...face.pose('open', 0.3 * on),
        ...both('fore', { r: [-35 * on, 0, 0] }),
        ...both('hand', { r: [-30 * on, 0, 0] }),
      }, lick(u, 6, 1 + on));
    },
  },
};
for (const name of ['idle_look']) {
  const c = clips[name];
  clips[name] = { ...c, pose: (t, u) => merge(c.pose(t, u), lick(u, Math.round(c.seconds * 1.5))) };
}

export default rigDef({ joints, assign, extras: face.extras, clips });

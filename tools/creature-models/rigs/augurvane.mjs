// Augurvane's rig: a standing raven seer (game stance: the head looks straight ahead) under a swept-back crest, a third
// eye on the forehead, big low mirrored wings (navy coverts over cream blades) and a gold lantern held out by the right
// (-X) wing-hand. Numbers are scad/augurvane.scad's (the sprite-match model, 2026-12).
import { withFly } from './lib/fly.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { birdClips } from './lib/bird.mjs';
import { any, blob, ell, inFrame, limb, petal, pick } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { isAny, plateD, subFrame } from './lib/geo.mjs';

const NAVY = [0.17, 0.15, 0.24];
const LANTERN = [[0.88, 0.66, 0.22], [0.50, 0.33, 0.12], [0.98, 0.87, 0.44], [1.0, 0.98, 0.9]];

// the head block: translate(H) rotate([0, 0, HR]) headLocal(), HR = 0 since the game-stance pass
const HF = subFrame([0, 1.5, 29], [0, 0, 0]);
const eyeL = { side: 'L', at: [3.3, -4.4, -0.2], size: 1.75, yaw: 38, frame: HF };
const third = { side: 'M', at: [0, -5.3, 3.2], size: 2.0, yaw: 0, frame: HF };   // drawn 1.8 x 1.22 tall: the lid covers it
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL), third], skin: NAVY });

// crest feathers as written in headLocal(): [base, tip, width]
const CREST = [[[0, -3.0, 3.8], [0, -5.4, 9.2], 2.2], [[0, -1.0, 4.4], [0, -2.6, 10.6], 2.6], [[1.4, 1.0, 4.2], [1.0, 2.0, 10.2], 2.6],
  [[-1.4, 1.0, 4.2], [-1.0, 1.4, 9.4], 2.3], [[0, 2.6, 3.0], [0, 8.6, 6.2], 2.6], [[2.4, 2.4, 2.2], [2.8, 7.4, 4.6], 1.9],
  [[-2.4, 2.4, 2.2], [-2.8, 7.4, 4.6], 1.9], [[0, 3.0, 0.4], [0, 7.6, 0.8], 2.0], [[0, 2.6, -2.0], [0, 6.6, -2.8], 1.8],
  [[3.0, 2.0, -0.6], [4.4, 5.4, -2.0], 1.5], [[-3.0, 2.0, -0.6], [-4.4, 5.4, -2.0], 1.5],
  [[2.4, -0.6, 3.6], [5.6, -1.4, 8.0], 2.1], [[-2.4, -0.6, 3.6], [-5.6, -1.4, 8.0], 2.1]];

// the wing outlines (sheet x + 2, divided by 0.866; NEAR_F is the old cream plate's outline, kept as a catch-all), the near wing's on both sides,
// mirror_x() translate([3, 0.6, 0]) rotate([0, 0, 18]) translate([-3, 0, 0]) plate(...)
const wx = (pts) => pts.map(([x, z]) => [(x + 2) / 0.866, z]);
const NEAR_F = wx([[0, 18.7], [0.7, 16.5], [2.2, 14.3], [5.4, 13.8], [8, 14], [9.3, 16.7], [10.5, 16.7], [11.4, 15],
  [11.6, 13.9], [14.2, 12.3], [11.1, 12.3], [13.4, 11.8], [12.9, 10.5], [14.5, 7.8], [14.7, 5.9], [15.8, 5.4],
  [14.2, 5], [11.4, 6.7], [10, 6.7], [10.5, 3.4], [8.2, 4.1], [6.7, 5], [6, 5.9], [4.4, 8.9], [2.4, 9.9], [1.6, 12.1],
  [0.4, 13.9], [0, 16.3]]);
const NEAR_C = wx([[0, 23], [3, 24.4], [6.5, 21.5], [10.5, 17], [8, 15.6], [6, 17.2], [5.8, 14], [4.4, 15.4], [1.8, 15.4], [0, 18]]);
// the feathered layers (polish 2026-12-10) in the wing's frame: [root [x, z], tip [x, z], half-width, y]
const PRIM = [[[12.6, 16.8], [19.8, 12.8], 1.9, 0.75], [[11.6, 15.8], [20.8, 9.2], 2.1, 0.5], [[10.6, 15.2], [21, 5.4], 2.2, 0.25],
  [[9.6, 14.8], [17.6, 3.6], 2.2, 0], [[8.4, 14.8], [13.2, 2.9], 2.1, -0.25], [[6.8, 15.2], [9, 4.4], 1.9, -0.5],
  [[5, 15.8], [5, 8.2], 1.6, -0.75]];
const COV = [[[13.4, 19], [16.8, 13.4], 1.8], [[11.2, 17.8], [13.4, 11.6], 1.9], [[8.8, 17], [9.8, 10.8], 1.9], [[6.4, 17.2], [6.4, 11.6], 1.8],
  [[4.2, 17.6], [3.8, 12.8], 1.5]];
const BLADES = [...PRIM, ...COV.map(([b, t, w]) => [b, t, w, -1.05])].map(([b, t, w, y]) => limb([b[0], y, b[1]], [t[0], y, t[1]], w, 0.4));
const SWEEP = (18 * Math.PI) / 180;
const wingAt = (sx) => (c) => {
  const x = sx * c[0] - 3, y = c[1] - 0.6;
  const q = [x * Math.cos(SWEEP) + y * Math.sin(SWEEP) + 3, -x * Math.sin(SWEEP) + y * Math.cos(SWEEP), c[2]];
  return Math.min(plateD(q, NEAR_F, 2.1), plateD(q, NEAR_C, 2.8), ...BLADES.map((t) => t(q)));
};

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [3.0, 0.5, 8.5] },
  { name: 'legR', parent: 'root', at: [-3.0, 0.5, 8.5] },
  { name: 'body', parent: 'root', at: [0, 0, 8] },
  { name: 'head', parent: 'body', at: [0, 1.2, 24] },
  { name: 'crest1', parent: 'head', at: HF.world([0, 1, 4]) },
  { name: 'wingL', parent: 'body', at: [3.0, 0.6, 21] },
  { name: 'wingR', parent: 'body', at: [-3.0, 0.6, 21] },
  { name: 'armR', parent: 'body', at: [-4.6, -0.8, 21.5] },
  { name: 'handR', parent: 'armR', at: [-7.8, -3.9, 19.3] },
  { name: 'lantern', parent: 'handR', at: [-7.9, -4.4, 19.3] },
  { name: 'tail1', parent: 'body', at: [0, 5.4, 12] },
  ...face.joints,
];

const footTest = (p, turn) => ell([4, 4, 1.4], [p[0] - Math.sin((turn * Math.PI) / 180) * 1.2, p[1] - Math.cos((turn * Math.PI) / 180) * 1.2, 0.7]);
const parts = [
  ['legL', any(limb([3.0, 0.5, 8.5], [4.4, 0, 1.2], 1.8, 1.3), footTest([4.4, 0], 10))],
  ['legR', any(limb([-3.0, 0.5, 8.5], [-4.4, 0, 1.2], 1.8, 1.3), footTest([-4.4, 0], -10))],
  ['body', any(blob([[[6.2, 6, 8], [0, 0.5, 15]], [[5, 5, 4.5], [0, 0.2, 8.5]], [[4.6, 4.6, 3.6], [0, 0.8, 22]]]),
    ell([6, 6, 1.6], [0, 0.6, 22.6]), ell([1.0, 0.6, 1.8], [0, -6.1, 18.8]))],
  ['head', inFrame(HF, any(blob([[[5.4, 5.8, 6.0], [0, -0.4, 0.2]], [[4.2, 4.6, 4.2], [0, -2.2, -2.2]]]),
    limb([0, -5.9, -1.6], [0, -10.6, -7.8], 2.8, 0.45), limb([0, -5.6, -3.6], [0, -7.8, -6.2], 2.0, 0.5)))],
  ['crest1', inFrame(HF, any(...CREST.map(([b, t, w]) => limb(b, t, w * 0.9, 0.3))))],
  ['wingL', wingAt(1)],
  ['wingR', wingAt(-1)],
  ['armR', limb([-4.6, -0.8, 21.5], [-7.6, -3.6, 19.4], 1.6, 1.2)],
  ['handR', ell([1.8, 1.4, 1.4], [-7.8, -4.3, 18.6])],
  ['tail1', any(ell([3, 2.2, 3.4], [0, 5.4, 11]), ...[-18, 0, 18].map((a) => petal([1.5, 0.7, 5.2], [Math.sin((a * Math.PI) / 180) * 2.2, 6.6, 11.5], [-18, a, 0])))],
];

function assign(c, rgb) {
  if (isAny(rgb, LANTERN, 0.03)) return 'lantern';
  return pick(c, parts);
}

// the lantern hangs plumb and swings a little on its ring; the right arm holds it out
const swing = (amp, cycles, u, phase = 0) => ({ lantern: { r: [amp * osc(u, cycles, phase), 0, 0.5 * amp * osc(u, cycles, phase + 0.25)] } });
const clips = birdClips({
  face, crest: ['crest1'], tail: ['tail1'], flapUp: 45,
  add: {
    idle: (t, u) => merge(swing(3, 1, u), { armR: { r: [2 * osc(u, 2), 0, 0] } }),
    walk: (t, u) => merge(swing(10, 1, u, 0.2), { armR: { r: [4 * osc(u, 1), 0, 0] } }),
    idle_flap: (t, u) => swing(8, 3, u),
    idle_preen: (t, u) => swing(4, 1, u),
    idle_peck: (t, u) => swing(6, 2, u),
    windup: (t, u) => ({ armR: { r: [-30 * smooth(u / 0.8), 10 * smooth(u / 0.8), 0] }, lantern: { r: [-14 * smooth(u / 0.8), 0, 0] } }),
    lunge: (t, u) => { const hit = K(u, [[0.12, 0], [0.4, 1], [0.62, 1], [1, 0]]); return { armR: { r: [-30 - 30 * hit, 10, 0] }, lantern: { r: [-14 + 30 * hit, 0, 0] } }; },
    hurt: (t, u) => merge(swing(14, 3, u), { armR: { r: [10 * K(u, [[0, 0], [0.2, 1], [1, 0.4]]), 0, 0] } }),
    faint: (t, u) => ({ armR: { r: [20 * smooth((u - 0.2) / 0.5), 0, 0] }, lantern: { r: [-10 * smooth((u - 0.2) / 0.5), 0, 0] } }),
    celebrate: (t, u) => merge(swing(10, 2, u), { armR: { r: [-60 * win(u, 0, 1, 0.15), 20 * win(u, 0, 1, 0.15), 0] } }),
  },
});

// fidget: raises the lantern and peers into its flame, the third eye opening wide, then a slow knowing blink
clips.idle_divine = {
  seconds: 3,
  pose: (t, u) => {
    const up = K(u, [[0, 0], [0.2, 1], [0.75, 1], [0.92, 0]]);
    const blink = win(u, 0.62, 0.7, 0.03);
    return merge({
      body: { r: [4 * up, 0, -10 * up] },
      head: { r: [10 * up, 0, -20 * up] },
      armR: { r: [-55 * up, 10 * up, 0] },
      lantern: { r: [-25 * up + 2 * osc(u, 3), 0, 0] },
      ...face.pose('open', blink),
      lidM: { s: 1e-4 },
    }, { crest1: { r: [-6 * up, 0, 0] } });
  },
};

// fidget: ruffles its long wings and settles them, the crest spikes shivering
clips.idle_ruffle = {
  seconds: 1.8,
  pose: (t, u) => {
    const sh = Math.sin(TAU * 10 * u) * win(u, 0.15, 0.7, 0.04);
    return merge({
      body: { r: [0, 4 * sh, 0], s: [1 + 0.03 * Math.abs(sh), 1 + 0.03 * Math.abs(sh), 1] },
      ...face.pose('open', blinks(u, [[0.8, 0.85]])),
      wingL: { r: [0, -16 * Math.abs(sh), 0] },
      wingR: { r: [0, 16 * Math.abs(sh), 0] },
      crest1: { r: [4 * sh, 0, 3 * sh] },
    }, swing(6, 4, u));
  },
};

// Ewa Utopia's free flight: the wing beat it loops in the air (lib/fly.mjs)
export default withFly(rigDef({ joints, assign, extras: face.extras, clips }), { wingRest: [0, -45, 0], up: 32, down: 38, beats: 3, seconds: 1.2, pitch: 14 });

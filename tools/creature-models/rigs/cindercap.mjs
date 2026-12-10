// Cindercap's rig: a charcoal lizard under a glowing mushroom cap that wobbles, a flame flickering on its tail tip.
// The hand is the forearm joint (fore). Numbers are scad/cindercap.scad's.
import { K, TAU, both, hash, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, blob, chain, ell, inFrame, limb, pair, pick, spike } from './lib/biped.mjs';
import { eyeKit, mirrorEye, blinks } from './lib/face.mjs';
import { isAny, subFrame } from './lib/geo.mjs';

// the cap: red dome, dark red rim, orange splotches, yellow hearts, the tan gill skirt and its shadow line
const CAP = [[0.96, 0.38, 0.01], [0.99, 0.83, 0.26], [1, 0.93, 0.49], [0.92, 0.24, 0.03], [0.72, 0.05, 0.04], [0.99, 0.6, 0.04], [1, 0.88, 0.4], [0.66, 0.49, 0.3], [0.24, 0.13, 0.08]];
const GILL = [[0.66, 0.49, 0.3], [0.24, 0.13, 0.08]];
const FLAME = [[0.82, 0.13, 0.04], [0.98, 0.5, 0.02], [0.99, 0.87, 0.43]];
const TAIL = [[3, 2, 5.2], [10, 2.5, 4.6], [15, 2, 6.8], [18, 1.5, 11]];
const TAIL_R = [3.6, 3.3, 2.8, 2.1];
const tails = ['tail1', 'tail2', 'tail3'];

// the head is turned 12 degrees about its centre in the scad; the eyes sit inside that turn
const HEAD_C = [0, -10, 22.5];
const headFrame = subFrame(HEAD_C, [0, 0, 12]);
const eyeL = { side: 'L', at: [5.3, -7.05, -0.1], size: 2.35, yaw: 24, frame: headFrame };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: [0.34, 0.34, 0.39] });

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...pair('leg*', 'root', [8.8, -4.5, 5.2]),
  { name: 'body', parent: 'root', at: [0, -3, 7] },
  { name: 'head', parent: 'body', at: [0, -6, 18] },
  { name: 'cap', parent: 'head', at: [0, -7, 26.5] },
  ...pair('arm*', 'body', [7.5, -7, 17]),
  ...pair('fore*', 'arm*', [10.8, -11.2, 10.8]),
  { name: 'tail1', parent: 'body', at: TAIL[0] },
  { name: 'tail2', parent: 'tail1', at: TAIL[1] },
  { name: 'tail3', parent: 'tail2', at: TAIL[2] },
  { name: 'flame', parent: 'tail3', at: [18, 1.5, 11.5] },
  ...face.joints,
];

const parts = [
  ['body', blob([[[9, 8.3, 6.5], [0, -3, 9.5]], [[7.2, 6.6, 5.2], [0, -3.5, 16]]])],
  ['head', inFrame(headFrame, blob([[[11, 9, 6.8], [0, 0, 0]], [[8, 7, 3], [0, -1.5, -3.5]]]))],
  ['arm*', limb([7.5, -7, 17], [11, -11.5, 10.5], 2.3, 1.9)],
  ['fore*', any(ell([2.4, 2.7, 1.9], [11, -12.5, 10]), spike([11, -14.2, 9.6], [0, -1.4, -0.5], 0.6), ell([1, 2.2, 2], [12.2, -12.8, 10.6]))],
  ['leg*', any(ell([4.2, 4.3, 4.4], [8.8, -4.5, 5.2]), blob([[[3.5, 3.2, 2.4], [8.6, -5, 2.4]], [[3, 2.4, 1.6], [8.6, -10, 1.6]]]), spike([8.5, -12, 1.2], [0, -1.4, -0.5], 0.6))],
  ...chain(tails, TAIL, TAIL_R),
];

const assign = (c, rgb) => {
  if (isAny(rgb, GILL) || (isAny(rgb, CAP) && c[2] > 25.5)) return 'cap';
  if (isAny(rgb, FLAME) && c[0] > 10) return 'flame';
  return pick(c, parts);
};

// the tail flame flickers on 12 beats a second (whole beats per clip, so loops close); the cap jiggles on top
const flick = (u, secs, k = 1) => {
  const n = Math.round(secs * 12);
  const h = hash(Math.floor(u * n) % n + 1);
  return { flame: { s: [1 + 0.1 * k * (h - 0.5), 1 + 0.1 * k * (hash(h * 7) - 0.5), 1 + 0.22 * k * (h - 0.3)], r: [0, 0, 8 * k * (hash(h * 3) - 0.5)] } };
};
const jiggle = (u, cycles, amp) => ({ cap: { r: [amp * osc(u, cycles, 0.2), 0, 0.7 * amp * osc(u, cycles / 2, 0.1)], s: [1, 1, 1 + 0.02 * amp * osc(u, cycles)] } });

const base = bipedClips({
  face, tail: tails, hipH: 5.2, stride: 20, armSwing: 18,
  punch: { arm: [-60, 0, 0], fore: [-20, 0, 0] },
  add: {
    idle: (t, u) => merge(flick(u, 4), jiggle(u, 2, 1.5)),
    walk: (t, u) => merge(flick(u, 0.8, 1.3), jiggle(u, 2, 3)),
    idle_look: (t, u) => merge(flick(u, 2.4), jiggle(u, 2, 1.5)),
    windup: (t, u) => flick(u, 0.25, 1.5),
    lunge: (t, u) => merge(flick(u, 0.3, 1.8), jiggle(u, 1, 5)),
    hurt: (t, u) => merge(flick(u, 0.26, 2), jiggle(u, 2, 6)),
    recoil: (t, u) => merge(flick(u, 0.25), jiggle(u, 1, 3)),
    faint: (t, u) => ({ flame: { s: Math.max(0.2, 1 - 0.8 * Math.max(0, (u - 0.3) / 0.7)) }, cap: { r: [10 * win(u, 0.2, 1, 0.3), 0, 0] } }),
    celebrate: (t, u) => merge(flick(u, 0.6, 2), jiggle(u, 2, 5)),
    enter: (t, u) => merge(flick(u, 0.45, 1.5), jiggle(u, 1, 4)),
    exit: (t, u) => flick(u, 0.35),
  },
});

const clips = {
  ...base,

  // fidget: shakes its cap like a wet dog, the ember spots flashing round, eyes squeezed, then a pleased blink
  idle_capshake: {
    seconds: 1.8,
    pose: (t, u) => {
      const on = win(u, 0.1, 0.6, 0.05);
      const sh = Math.sin(TAU * 8 * u) * on;
      return merge({
        body: { r: [0, 0, 3 * sh] },
        head: { r: [-4 * on, 4 * sh, 14 * sh] },
        cap: { r: [0, 6 * sh, 10 * sh] },
        ...(u < 0.6 ? face.pose(on > 0.3 ? 'squeeze' : 'open') : face.pose('open', blinks(u, [[0.75, 0.82]]))),
        ...both('arm', { r: [0, -10 * on, 0] }),
      }, flick(u, 1.8, 1 + on));
    },
  },

  // fidget: curls its tail round to the front and warms its claws at the flame
  idle_warm: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.8, 1], [0.95, 0]]);
      const rub = osc(u, 6) * win(u, 0.25, 0.75, 0.06);
      return merge({
        body: { r: [4 * on, 0, -4 * on] },
        head: { r: [10 * on, -6 * on, 16 * on] },
        tail1: { r: [0, 0, -22 * on] }, tail2: { r: [0, 0, -18 * on] }, tail3: { r: [-10 * on, 0, -16 * on] },
        armL: { r: [-20 * on, -10 * on + 4 * rub, -10 * on] }, foreL: { r: [-20 * on, 0, 0] },
        armR: { r: [-20 * on, 10 * on - 4 * rub, 20 * on] }, foreR: { r: [-25 * on, 0, 0] },
        ...face.pose('open', 0.5 * on + blinks(u, [[0.5, 0.56]])),
      }, flick(u, 3, 1.3));
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

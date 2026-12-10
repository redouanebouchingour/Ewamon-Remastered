// Coalette's rig: a baby coal kaiju crouched on big haunches, hunched forward, facing -Y in the game stance (both
// arms hanging a little out with open claws), an ember core on its belly, a ridge of soft flames from its brow down
// its back and tail, and a thick plated tail trailing behind along +Y and rising into a tall flame plume. Biped
// template (it stands on its hind feet), the tail a three-link chain rising in an S, the plume and the flames on its
// upper half riding the last links. Numbers are scad/coalette.scad's.
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, blob, chain, ell, limb } from './lib/biped.mjs';
import { eyeKit } from './lib/face.mjs';
import { capD, isAny, near } from './lib/geo.mjs';

const COAL_DK = [0.22, 0.15, 0.19];
const FLAMES = [[0.8, 0.23, 0.05], [0.93, 0.5, 0.06], [0.98, 0.76, 0.24], [0.96, 0.59, 0.12], [0.57, 0.17, 0.1]];
const CLAW = [0.7, 0.53, 0.4];

const H = [0, -9.5, 20.6];
const add = (a, b) => a.map((v, i) => v + b[i]);
// the scad grows the head HS about H and lifts it HUP (headT()): hp() maps a head-frame offset to the world
const HS = 1.22;
const HUP = [0, -0.3, 0.6];
const hp = (d) => add(add(H, HUP), d.map((v) => v * HS));
const eyeL = { side: 'L', at: hp([2.9, -5.1, 0.9]), size: 1.35 * HS, yaw: 18 };
const eyeR = { side: 'R', at: hp([-2.9, -5.1, 0.9]), size: 1.35 * HS, yaw: -18 };
const face = eyeKit({ eyes: [eyeL, eyeR], skin: COAL_DK });

const TAIL = [[0, 7, 7], [0, 11.5, 6.5], [0, 15.5, 8.5], [0, 17.8, 13], [0, 17.8, 18], [0, 16.8, 22.5], [0, 16, 25]];
const TAIL_R = [4, 3.6, 3.3, 3.0, 2.7, 2.3, 1.9].map((r) => r * 1.03);
const TAIL_J = ['tail1', 'tail1', 'tail2', 'tail2', 'tail3', 'tail3'];
const tail = ['tail1', 'tail2', 'tail3'];

// the ridge flames: base, height and the joint each rides
const RIDGE = [
  [hp([-1.8, -2.7, 3.6]), 9 * HS, 'head'], [hp([1.8, -2.7, 3.6]), 9 * HS, 'head'], [hp([0, 0.9, 5]), 10 * HS, 'head'],
  [[0, -4.2, 22], 7, 'body'], [[0, 1.5, 19.8], 8, 'body'], [[0, 5.5, 16.5], 5.5, 'body'],
  [[0, 15, 11.4], 6, 'tail2'], [[2.3, 18.4, 14.5], 7, 'tail2'], [[-2.3, 18.4, 14.5], 7, 'tail2'],
  [[2, 17.6, 20], 8, 'tail3'], [[-2, 17.6, 20], 8, 'tail3'], [[0, 17.6, 23.5], 9, 'tail3'],
  [add(TAIL[6], [0, 0, -1]), 15, 'tail3'],
];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [8.6, 2.5, 8.5] },
  { name: 'legR', parent: 'root', at: [-8.6, 2.5, 8.5] },
  { name: 'body', parent: 'root', at: [0, 0, 8] },
  { name: 'head', parent: 'body', at: [0, -7.3, 19.3] },
  { name: 'armL', parent: 'body', at: [6, -3.5, 14] },
  { name: 'foreL', parent: 'armL', at: [8.8, -6.5, 10.5] },
  { name: 'handL', parent: 'foreL', at: [8.4, -9.4, 7] },
  { name: 'armR', parent: 'body', at: [-6, -3.5, 14] },
  { name: 'foreR', parent: 'armR', at: [-8.8, -6.5, 10.5] },
  { name: 'handR', parent: 'foreR', at: [-8.4, -9.4, 7] },
  { name: 'tail1', parent: 'body', at: TAIL[0] },
  { name: 'tail2', parent: 'tail1', at: TAIL[2] },
  { name: 'tail3', parent: 'tail2', at: TAIL[4] },
  ...face.joints,
];

const torso = [[[8, 7.5, 6.6], [0, -0.5, 8]], [[6.6, 6, 6.2], [0, 0.5, 14.5]], [[4.6, 4.4, 4.4], [0, -5, 17.5]]];
const head = [[[4.6, 4.6, 4.8], hp([0, 0.8, 0.6])], [[4.6, 3.4, 3.6], hp([0, -3, -0.8])], [[3.4, 3.2, 2.6], hp([0, -5.6, -1.6])]].map(([r, p]) => [r.map((v) => v * HS), p]);

// both sides spelled out (pick() folds '*' names, so these use plain names)
const parts = [
  ['body', blob(torso)],
  ['head', any(blob(head), ell([3.0 * HS, 3.0 * HS, 1.3 * HS], hp([0, -3.6, -3.7])), ell([2.9, 2.9, 2.9], eyeL.at), ell([2.9, 2.9, 2.9], eyeR.at))],
  ['legL', any(ell([4.4, 5, 4.6], [8.6, 2.5, 8.5]), limb([8.2, 0, 5.5], [6.3, -6, 2], 2.9, 2.3), blob([[[2.6, 3.4, 1.7], [6.2, -8, 1.7]], [[2.2, 2, 1.5], [6.2, -5.5, 1.6]]]))],
  ['legR', any(ell([4.4, 5, 4.6], [-8.6, 2.5, 8.5]), limb([-8.2, 0, 5.5], [-6.3, -6, 2], 2.9, 2.3), blob([[[2.6, 3.4, 1.7], [-6.2, -8, 1.7]], [[2.2, 2, 1.5], [-6.2, -5.5, 1.6]]]))],
  ['armL', limb([6, -3.5, 14], [8.8, -6.5, 10.5], 2.4, 2.1)],
  ['foreL', limb([8.8, -6.5, 10.5], [8.4, -9, 7.6], 2.1, 1.8)],
  ['handL', ell([1.9, 1.9, 1.6], [8.4, -9.4, 7])],
  ['armR', limb([-6, -3.5, 14], [-8.8, -6.5, 10.5], 2.4, 2.1)],
  ['foreR', limb([-8.8, -6.5, 10.5], [-8.4, -9, 7.6], 2.1, 1.8)],
  ['handR', ell([1.9, 1.9, 1.6], [-8.4, -9.4, 7])],
  ...chain(TAIL_J, TAIL, TAIL_R),
];
const closestOf = (c) => { let best = null; let bd = Infinity; for (const [n, t] of parts) { const d = t(c); if (d < bd) { bd = d; best = n; } } return best; };

function assign(c, rgb) {
  if (isAny(rgb, FLAMES, 0.04)) {
    // the ember core rings on the belly stay on the body
    if (c[1] < -2 && c[2] < 14 && Math.abs(c[0]) < 5.6) return 'body';
    let best = 'body'; let bd = Infinity;
    for (const [b, h, j] of RIDGE) { const d = capD(c, b, add(b, [0, 0, h]), 1.5); if (d < bd) { bd = d; best = j; } }
    return best;
  }
  if (near(rgb, CLAW, 0.04)) {
    if (c[2] > 4) return c[0] >= 0 ? 'handL' : 'handR';
    return c[0] >= 0 ? 'legL' : 'legR';
  }
  return closestOf(c);
}

const base = bipedClips({ face, tail, hipH: 8.5, stride: 16, armSwing: 16, hopH: 2, hopScale: 0.5 });

const clips = {
  ...base,

  // fidget: puffs itself up, the ember core and the flames flaring, then a contented sigh
  idle_flare: {
    seconds: 2.2,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.3, 1], [0.6, 1], [0.8, 0]]);
      const sigh = win(u, 0.7, 0.95, 0.06);
      return merge({
        body: { s: [1 + 0.06 * up, 1 + 0.06 * up, 1 + 0.03 * up], r: [-4 * up + 3 * sigh, 0, 0] },
        head: { r: [-8 * up + 6 * sigh, 0, 0] },
        ...{ armL: { r: [0, -30 * up, 0] }, armR: { r: [0, 30 * up, 0] } },
        ...face.pose(up > 0.5 ? 'happy' : sigh > 0.4 ? 'shut' : 'open'),
      }, Object.fromEntries(tail.map((n, i) => [n, { r: [6 * up, 0, 0], s: 1 + 0.06 * up * (i + 1) }])));
    },
  },

  // fidget: warms its stubby claws over its own tail flame, rubbing them together
  idle_warm: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.15, 1], [0.8, 1], [0.95, 0]]);
      const rub = osc(u, 8) * win(u, 0.18, 0.78, 0.05);
      return merge({
        body: { r: [0, 0, 18 * on] },
        head: { r: [6 * on, 0, 20 * on] },
        armL: { r: [-30 * on, 20 * on, 30 * on + 6 * rub] },
        armR: { r: [-30 * on, -40 * on, 30 * on - 6 * rub] },
        ...face.pose(on > 0.5 ? 'happy' : 'open'),
      }, Object.fromEntries(tail.map((n, i) => [n, { r: [0, 0, -10 * on * (1 + 0.3 * i)] }])));
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

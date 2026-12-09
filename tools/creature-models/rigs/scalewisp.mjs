// Scalewisp's rig: a teal wyvern pup crouched on all fours, the head turned to its right, two bat wings in the
// picture plane (the right one raised high, the left one spread low) and a tail looping out behind the left wing up
// into a spined frond (a shaft with spines). Numbers are scad/scalewisp.scad's; the whole creature sits in its translate([0, 0, -FOOT])
// block (dz()). The quadruped template has no wings: they are wingL / wingR here, moved by the `add` layers.
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { any, ell, inFrame, limb, pick, plate, ppFrame } from './lib/biped.mjs';
import { eyeKit } from './lib/face.mjs';
import { chainHit, isAny, subFrame } from './lib/geo.mjs';
import { quadrupedClips } from './lib/quadruped.mjs';

const FOOT = 6.4;
const dz = ([x, y, z]) => [x, y, z - FOOT];
const up = (c) => [c[0], c[1], c[2] + FOOT];

const TEAL = [0.11, 0.53, 0.51];
const TEAL_MID = [0.18, 0.63, 0.58];
const PURPLES = [[0.43, 0.23, 0.48], [0.62, 0.35, 0.62], [0.26, 0.14, 0.31]];

// head(): translate([-3, -4, 0]) rotate([0, 0, -50]); both wings and the frond stand in the picture plane (pp(2.5),
// pp(2.3)), the membranes cupped on a sphere: wp() lifts a sheet point onto the cup the way the scad does.
const HEAD = subFrame([-3, -4, 0], [0, 0, -50]);
const HEAD_EYES = subFrame([-3, -4, -FOOT], [0, 0, -50]);
const WING = ppFrame(2.5);
const FRONDF = ppFrame(2.3);
const WT = 0.45;
const WR = [-11, 31]; const RR = 36;
const WL = [13, 20]; const RL = 36;
const wp = (ctr, R, [x, z]) => [x, -R + Math.sqrt(R * R - (x - ctr[0]) ** 2 - (z - ctr[1]) ** 2) - WT / 2, z];
const bone = (ctr, R, pts, rs) => any(...pts.slice(1).map((p, i) => limb(wp(ctr, R, pts[i]), wp(ctr, R, p), rs[i], rs[i + 1])));

const T = [[2, 7, 13.5], [5, 10, 12.5], [8, 11.5, 13.5], [10, 11.5, 16.5], [11, 11.5, 19.5], [9.5, 10, 21.5], [7.5, 8.2, 22.5],
  [6, 6.5, 23.5], [4.3, 5.0, 26.5]];
const TR = [2.3, 1.9, 1.6, 1.4, 1.3, 1.3, 1.4, 1.6, 1.3];
const FROND = [[0.0, 35.6], [0.6, 35.2], [1.1, 34.0], [2.1, 34.3], [2.5, 33.0], [3.5, 33.6], [4.3, 32.3], [5.5, 32.8], [5.7, 31.2],
  [6.6, 31.5], [7.1, 30.2], [8.0, 30.2], [8.4, 28.6], [8.7, 27.6], [9.5, 26.9], [9.4, 25.0], [8.9, 24.2], [8.9, 22.4],
  [5.4, 22.4], [4.6, 24.6], [4.6, 26.4], [3.4, 28.4], [2.1, 29.8], [1.3, 31.0], [0.6, 32.0], [-0.3, 33.3], [-0.4, 35.0]];
const tail = ['tail1', 'tail2', 'tail3'];
const tailOf = (i) => (i < 4 ? 'tail1' : i < 7 ? 'tail2' : 'tail3');

const eyes = [1, -1].map((s) => ({ side: s > 0 ? 'L' : 'R', at: [1.85 * s, -3.45, 13.75], size: 1.0, yaw: 70 * s, flat: 0.5, frame: HEAD_EYES }));
const face = eyeKit({ eyes, skin: TEAL });

const joints = [
  { name: 'root', at: dz([1, 1, 6.4]) },
  { name: 'legFL', parent: 'root', at: dz([4.2, -1, 13.5]) },
  { name: 'legFR', parent: 'root', at: dz([-1.8, -1.8, 13.5]) },
  { name: 'legBL', parent: 'root', at: dz([4, 5.2, 13.5]) },
  { name: 'legBR', parent: 'root', at: dz([-2.6, 5, 14.2]) },
  { name: 'body', parent: 'root', at: dz([1, 1, 13]) },
  { name: 'head', parent: 'body', at: dz([-0.5, -4.5, 16]) },
  { name: 'wingR', parent: 'body', at: dz(WING.world(wp(WR, RR, [-3.3, 19.8]))), rot: [0, 0, 30] },
  { name: 'wingL', parent: 'body', at: dz(WING.world(wp(WL, RL, [7.9, 22.6]))), rot: [0, 0, 30] },
  { name: 'tail1', parent: 'body', at: dz(T[0]) },
  { name: 'tail2', parent: 'tail1', at: dz(T[4]) },
  { name: 'tail3', parent: 'tail2', at: dz(T[7]) },
  ...face.joints,
];

const legParts = [
  ['legFL', any(limb([4.2, -1, 13.5], [4.4, -1.8, 10], 1.9, 1.4), limb([4.4, -1.8, 10], [4.2, -2.4, 7.6], 1.4, 1.2),
    limb([4.2, -2.8, 7.1], [4.2, -4.8, 6.9], 1.1, 0.9), ell([1.5, 1.6, 0.8], [4.2, -5.8, 6.5]))],
  ['legFR', any(limb([-1.8, -1.8, 13.5], [-2.2, -2.6, 10], 1.9, 1.4), limb([-2.2, -2.6, 10], [-1.8, -3, 7.6], 1.4, 1.2),
    limb([-1.8, -3.4, 7.1], [-2.2, -5.8, 6.9], 1.1, 0.9), ell([1.5, 1.6, 0.8], [-2.3, -6.8, 6.5]))],
  ['legBL', any(ell([2.3, 3.2, 3.6], [4, 5.2, 13.5]), limb([4.3, 6.8, 10.8], [3.2, 7.6, 8.3], 1.6, 1.2), limb([3.2, 7.6, 8.3], [2.8, 7.6, 7], 1.2, 1.1),
    limb([2.8, 7.4, 6.9], [6.5, 6.2, 6.7], 1.0, 0.85), ell([1.6, 1.5, 0.8], [7.6, 5.8, 6.5]))],
  ['legBR', any(ell([2.3, 3.2, 3.2], [-2.6, 5, 14.2]), limb([-1.5, 7.2, 11.5], [-1.3, 8.8, 8.5], 1.5, 1.2), limb([-1.3, 8.8, 8.5], [-1.2, 9.2, 7], 1.2, 1.1),
    limb([-1.2, 9, 6.9], [-1.5, 6.8, 6.7], 1.0, 0.85), ell([1.5, 1.6, 0.8], [-1.5, 5.8, 6.5]))],
];
const spikes = [[-0.4, -3.2, 18.6], [0.8, -1.2, 20.2], [0.8, 1.2, 20.6], [1.0, 3.5, 20.2]].map((q) => limb(q, [q[0], q[1] + 0.6, q[2] + 2], 0.55, 0.2));
const parts = [
  ...legParts,
  ['body', any(ell([3.6, 4, 4.5], [0.5, -3, 14.8]), ell([3.6, 3.8, 4.1], [1, 1.5, 15.2]), ell([3.8, 3.4, 3.7], [2, 6.5, 14.5]),
    ell([1.5, 2.1, 1.3], [2.7, 0.4, 18.5]), ell([1.5, 2.1, 1.3], [-2.7, 0.4, 18.5]), ell([2.5, 2.8, 1.5], [0.5, 0.8, 19.3]),
    limb([2.5, 1.5, 20], [3.5, 4.5, 25], 1.7, 1.5), ...spikes,
    // the folded wing arm across the near flank
    limb([1.6, -1.6, 18.4], [4.0, 3.5, 21.3], 0.75, 0.75), limb([4.0, 3.5, 21.3], [5.6, 6.0, 22.6], 0.75, 0.65))],
  ['head', any(limb([-0.5, -4.5, 16], [-3, -5, 15.3], 2.8, 2.5), inFrame(HEAD, any(
    ell([1.6, 1.0, 3.0], [0, -7.3, 12.5]), ell([1.5, 2.6, 0.8], [0, -5.3, 10.35]), ell([1.6, 1.3, 1.2], [0, -5.4, 17.3]),
    ell([2.0, 1.8, 1.3], [0, -2.5, 17.0]), ell([2.3, 2.2, 2.3], [0, -2.6, 13.0]), ell([2.0, 1.6, 2.6], [0, -0.6, 15.0]),
    ell([1.4, 1.4, 1.6], [1.85, -3.45, 13.75]), ell([1.4, 1.4, 1.6], [-1.85, -3.45, 13.75]),
    limb([1.1, -5.6, 17.6], [1.4, -5.2, 20.9], 0.9, 0.2), limb([-1.1, -5.6, 17.6], [-1.4, -5.2, 20.9], 0.9, 0.2),
    limb([2.0, -0.3, 14.8], [2.5, 1.3, 15.4], 0.7, 0.15), limb([-2.0, -0.3, 14.8], [-2.5, 1.3, 15.4], 0.7, 0.15))))],
  // the wing bones, on the cupped membranes in the picture plane
  ['wingR', inFrame(WING, any(bone(WR, RR, [[-3.3, 19.8], [-7.0, 19.9], [-5.9, 24.5], [-4.5, 31.3]], [0.9, 0.85, 0.8, 0.75]),
    bone(WR, RR, [[-4.5, 31.4], [-6.5, 33.6], [-9, 35.9], [-12, 37.7], [-15, 38.9], [-17.5, 39.5], [-19.5, 39.7]], [0.75, 0.6, 0.55, 0.5, 0.45, 0.4, 0.3]),
    bone(WR, RR, [[-4.5, 30.2], [-10, 29.9], [-16, 29.6], [-19.5, 28.8]], [0.5, 0.45, 0.4, 0.25]),
    bone(WR, RR, [[-4.7, 27.6], [-10, 26.3], [-16.4, 24.1]], [0.45, 0.4, 0.25]),
    bone(WR, RR, [[-4.3, 31.5], [-3.4, 32.9]], [0.5, 0.2])))],
  ['wingL', inFrame(WING, any(bone(WL, RL, [[8.2, 22.8], [8.0, 16], [8.3, 12], [9.6, 9.8]], [0.6, 0.5, 0.45, 0.3]),
    bone(WL, RL, [[12.3, 28.6], [12.6, 22], [12.3, 18], [11.2, 13.5], [10.2, 10.4]], [0.45, 0.45, 0.4, 0.35, 0.25]),
    bone(WL, RL, [[18.9, 31.2], [19.0, 25], [17.9, 21], [16.1, 17.6], [13.6, 14.4], [10.6, 10.4]], [0.45, 0.5, 0.5, 0.45, 0.4, 0.3]),
    bone(WL, RL, [[12.3, 28.4], [12.1, 29.4]], [0.38, 0.2])))],
  ['tail3', any(plate(FROND, 1.2, FRONDF), inFrame(FRONDF, limb([7.0, 0, 23.6], [0.3, 0, 34.8], 0.9, 0.35)))],
];

function assign(c0, rgb) {
  const c = up(c0);
  if (isAny(rgb, PURPLES)) {
    const x = WING.local(c)[0];
    // the purple patch on the near flank is paint on the body; the low wing's membrane starts at sheet x 7.1
    return x < -1 ? 'wingR' : x < 7.0 ? 'body' : 'wingL';
  }
  if (isAny(rgb, [TEAL_MID])) return 'tail3';
  const t = chainHit(c, T, TR);
  const best = pick(c, parts);
  const bd = parts.find(([n]) => n === best)?.[1](c) ?? Infinity;
  return t.d < bd ? tailOf(t.i) : best;
}

// the wings: `lift` raises both (ry, mirrored), `beat` sways them out of the plane; the low left wing moves less
const W = (lift, beat = 0, liftR = lift) => ({
  wingL: { r: [beat * 0.6, -lift * 0.6, 0] },
  wingR: { r: [beat, liftR, 0] },
});

const base = quadrupedClips({
  face, tail, hipH: 7, stride: 14,
  add: {
    idle: (t, u) => W(2 * osc(u, 2), 2 * osc(u, 1, 0.3)),
    walk: (t, u) => W(4 * osc(u, 2, 0.1), 3 * osc(u, 1)),
    idle_sniff: (t, u) => W(-3 * win(u, 0.14, 0.6, 0.1), 0),
    idle_shake: (t, u) => { const k = win(u, 0.1, 0.8, 0.06); return W(8 * k * Math.sin(TAU * 7 * u), 6 * k * Math.sin(TAU * 7 * u + 1)); },
    windup: (t, u) => { const w = smooth(u / 0.8); return W(14 * w, -8 * w); },
    lunge: (t, u) => { const hit = K(u, [[0.12, 0], [0.4, 1], [0.62, 1], [1, 0]]); return W(14 - 26 * hit, -8 + 16 * hit); },
    hurt: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.45]]); return W(18 * k + 4 * shake(u, 5), -10 * k); },
    recoil: (t, u) => { const k = K(u, [[0, 0], [0.4, 1], [1, 0]]); return W(-8 * k, 4 * k); },
    faint: (t, u) => { const d = smooth((u - 0.2) / 0.55); return W(-22 * d, 6 * d); },
    celebrate: (t, u) => W(10 + 16 * Math.sin(TAU * 3 * u), 6 * osc(u, 3, 0.25)),
    enter: (t, u) => { const over = win(u, 0.4, 0.9, 0.12); const on = smooth((u - 0.1) / 0.4); return W(-14 * (1 - on) + 20 * over, 0); },
    exit: (t, u) => { const k = win(u, 0, 0.85, 0.2); return { ...W(0, 0), wingR: { r: [0, (14 + 14 * Math.sin(TAU * 2 * u)) * k, 0] } }; },
  },
});
const { idle_wag: _wag, ...clips0 } = base;

const clips = {
  ...clips0,
  // fidget: a big stretch: the wings spread wide and quiver, the back arches, the front paws push forward, a slow
  // blink at the end
  idle_stretch: {
    seconds: 2.8,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.25, 1], [0.6, 1], [0.8, 0]]);
      const q = Math.sin(TAU * 10 * u) * win(u, 0.3, 0.6, 0.05);
      return merge({
        root: { p: [0, 0, -0.4 * k] },
        body: { r: [8 * k, 0, 0] },
        head: { r: [-14 * k, 0, 10 * k] },
        legFL: { r: [-18 * k, 0, 0] },
        legFR: { r: [-18 * k, 0, 0] },
        ...face.pose(k > 0.5 ? 'shut' : 'open'),
      }, W(22 * k + 2 * q, -6 * k), Object.fromEntries(tail.map((n, i) => [n, { r: [6 * k * (1 + 0.3 * i), 0, 0] }])));
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });


// Scalewisp's rig: a teal wyvern pup crouched on all fours in the game stance (the body along Y, the head straight
// ahead), the two bat wings raised and mirrored on the shoulders, and the tail trailing straight back and curling up
// into a spined frond (tail3). Numbers are scad/scalewisp.scad's: the whole creature sits in its
// translate([0, 0, -FOOT]) block (dz()); the head is translate([0, -5.8, 15.6]) scale(HS) translate([0, 0, -15.6]);
// each wing is the art's raised wing in its sheet frame, stood on the shoulder by wingFrame(). The quadruped template
// has no wings: they are wingL / wingR here, moved by the `add` layers.
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { any, ell, inFrame, limb, pick } from './lib/biped.mjs';
import { eyeKit, mirrorEye } from './lib/face.mjs';
import { chainHit, fold, isAny, subFrame } from './lib/geo.mjs';
import { quadrupedClips } from './lib/quadruped.mjs';

const FOOT = 6.4;
const dz = ([x, y, z]) => [x, y, z - FOOT];
const up = (c) => [c[0], c[1], c[2] + FOOT];

const TEAL = [0.11, 0.53, 0.51];
const TEAL_MID = [0.18, 0.63, 0.58];
const PURPLES = [[0.43, 0.23, 0.48], [0.62, 0.35, 0.62], [0.26, 0.14, 0.31]];

const HS = 1.12;
const HEAD = subFrame([0, -5.8, 15.6 * (1 - HS)], [0, 0, 0], HS);
const HEAD_EYES = subFrame([0, -5.8, 15.6 * (1 - HS) - FOOT], [0, 0, 0], HS);

// the wing: the art's raised wing cupped on a sphere (wp() lifts a sheet point onto the cup the way the scad does),
// its root moved to the shoulder SH, swept WSWEEP back and leaned WLEAN out (the right one; the left mirrors)
const WT = 0.45;
const WR = [-11, 31]; const RR = 36;
const wp = (ctr, R, [x, z]) => [x, -R + Math.sqrt(R * R - (x - ctr[0]) ** 2 - (z - ctr[1]) ** 2) - WT / 2, z];
const WROOT = wp(WR, RR, [-3.3, 19.8]);
const SH = [-2.4, 0.8, 19.6];
const SWEEP = subFrame([0, 0, 0], [0, 0, -25]);
const LEAN = subFrame(SH, [0, -8, 0]);
const wingWorld = (p) => LEAN.world(SWEEP.world([p[0] - WROOT[0], p[1] - WROOT[1], p[2] - WROOT[2]]));
const wingLocal = (c) => { const q = SWEEP.local(LEAN.local(c)); return [q[0] + WROOT[0], q[1] + WROOT[1], q[2] + WROOT[2]]; };
const bone = (pts, rs) => any(...pts.slice(1).map((p, i) => limb(wp(WR, RR, pts[i]), wp(WR, RR, p), rs[i], rs[i + 1])));
// the right wing's bones in its sheet frame; the left wing is tested on the point folded to -X
const wingBones = any(
  bone([[-3.3, 19.8], [-7.0, 19.9], [-5.9, 24.5], [-4.5, 31.3]], [0.9, 0.85, 0.8, 0.75]),
  bone([[-4.5, 31.4], [-6.5, 33.6], [-9, 35.9], [-12, 37.7], [-15, 38.9], [-17.5, 39.5], [-19.5, 39.7]], [0.75, 0.6, 0.55, 0.5, 0.45, 0.4, 0.3]),
  bone([[-4.5, 30.2], [-10, 29.9], [-16, 29.6], [-19.5, 28.8]], [0.5, 0.45, 0.4, 0.25]),
  bone([[-4.7, 27.6], [-10, 26.3], [-16.4, 24.1]], [0.45, 0.4, 0.25]),
  bone([[-4.3, 31.5], [-3.4, 32.9]], [0.5, 0.2]),
);
const wingD = (c) => wingBones(wingLocal([-Math.abs(c[0]), c[1], c[2]]));

const T = [[0, 7.5, 13.8], [0, 11.5, 12.4], [0, 15.5, 11.6], [0, 19.5, 12.2], [0, 22.5, 14.2], [0, 24.2, 17.4], [0, 24.6, 21]];
const TR = [2.3, 1.9, 1.6, 1.45, 1.4, 1.4, 1.45];
const tail = ['tail1', 'tail2', 'tail3'];
const tailOf = (i) => (i < 2 ? 'tail1' : i < 4 ? 'tail2' : 'tail3');

const eyeL = { side: 'L', at: [1.9, -3.6, 13.75], size: 1.1, yaw: 50, flat: 0.5, frame: HEAD_EYES };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: TEAL });

const joints = [
  { name: 'root', at: dz([0, 1, 6.4]) },
  { name: 'legFL', parent: 'root', at: dz([2.5, -2.6, 13.5]) },
  { name: 'legFR', parent: 'root', at: dz([-2.5, -2.6, 13.5]) },
  { name: 'legBL', parent: 'root', at: dz([3.3, 5.6, 13.5]) },
  { name: 'legBR', parent: 'root', at: dz([-3.3, 5.6, 13.5]) },
  { name: 'body', parent: 'root', at: dz([0, 1, 13]) },
  { name: 'head', parent: 'body', at: dz([0, -4.0, 16.2]) },
  { name: 'wingR', parent: 'body', at: dz(SH) },
  { name: 'wingL', parent: 'body', at: dz([-SH[0], SH[1], SH[2]]) },
  { name: 'tail1', parent: 'body', at: dz(T[0]) },
  { name: 'tail2', parent: 'tail1', at: dz(T[2]) },
  { name: 'tail3', parent: 'tail2', at: dz(T[4]) },
  ...face.joints,
];

// the left side's numbers; pick() folds the point to +X and names the side ('*')
const parts = [
  ['legF*', any(limb([2.5, -2.6, 13.5], [2.8, -3.2, 10], 1.9, 1.4), limb([2.8, -3.2, 10], [2.7, -3.6, 7.6], 1.4, 1.2),
    limb([2.7, -4.0, 7.1], [2.8, -6.2, 6.9], 1.1, 0.9), ell([1.5, 1.6, 0.8], [2.8, -7.2, 6.5]))],
  ['legB*', any(ell([2.3, 3.2, 3.6], [3.3, 5.6, 13.5]), limb([3.5, 7.2, 10.8], [3.4, 8.0, 8.3], 1.6, 1.2), limb([3.4, 8.0, 8.3], [3.3, 7.8, 7], 1.2, 1.1),
    limb([3.3, 7.6, 6.9], [3.5, 5.0, 6.7], 1.0, 0.85), ell([1.6, 1.6, 0.8], [3.5, 4.2, 6.5]))],
  ['body', any(ell([3.4, 4, 4.3], [0, -3, 14.8]), ell([3.4, 3.8, 4.0], [0, 1.5, 15.2]), ell([3.6, 3.4, 3.7], [0, 6, 14.5]),
    ell([1.5, 2.1, 1.3], [2.4, 0.4, 18.5]), ell([2.5, 2.8, 1.5], [0, 0.8, 19.3]),
    ...[[0, -3.4, 18.6], [0, -1.0, 20.3], [0, 1.6, 20.5], [0, 4.2, 19.5], [0, 6.8, 18.2]].map((q) => limb(q, [q[0], q[1] + 0.8, q[2] + 2], 0.55, 0.2)))],
  ['head', any(limb([0, -4.0, 16.2], [0, -6.4, 15.6], 2.8, 2.5), inFrame(HEAD, any(
    ell([1.6, 1.0, 3.0], [0, -7.3, 12.5]), ell([1.5, 2.6, 0.8], [0, -5.3, 10.35]), ell([1.6, 1.3, 1.2], [0, -5.4, 17.3]),
    ell([2.0, 1.8, 1.3], [0, -2.5, 17.0]), ell([2.3, 2.2, 2.3], [0, -2.6, 13.0]), ell([2.0, 1.6, 2.6], [0, -0.6, 15.0]),
    ell([1.4, 1.4, 1.6], [1.9, -3.6, 13.75]), limb([1.1, -5.6, 17.6], [1.5, -4.5, 20.8], 0.9, 0.2),
    limb([2.0, -0.3, 14.8], [2.5, 1.3, 15.4], 0.7, 0.15))))],
];

function assign(c0, rgb) {
  const c = up(c0);
  if (isAny(rgb, PURPLES)) return c[0] >= 0 ? 'wingL' : 'wingR';
  if (isAny(rgb, [TEAL_MID])) return 'tail3';
  const t = chainHit(c, T, TR);
  const best = pick(c, parts);
  const f = fold(c);
  const list = parts.map(([n, d]) => d(n.endsWith('*') ? f : c));
  const bd = Math.min(...list);
  const wd = wingD(c);
  if (wd < bd && wd < t.d) return c[0] >= 0 ? 'wingL' : 'wingR';
  return t.d < bd ? tailOf(t.i) : best;
}

// the wings: `lift` raises both (ry, mirrored), `beat` sways them forward and back
const W = (lift, beat = 0, liftR = lift) => ({
  wingL: { r: [beat, -lift, 0] },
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


// Rexaloft's rig: an upright emerald dragon in the game stance (facing -Y, the head straight ahead) with a frilled fan
// behind its head, a horn arcing back over the skull, clawed arms held in front, a tail trailing straight back and two
// huge bat wings mirrored on the shoulders that reach the ground. Numbers are scad/rexaloft.scad's, written in
// creature() terms (the scad drops the whole model by FOOT, the rig's joints too): the head is translate([0, -1.4, 0]),
// the frill translate([0, FY, FH[1]]) scale([FS, 1, FS]) translate([0, 0, -FH[1]]), each wing the art's +X wing in its
// sheet frame stood on the shoulder by wingFrame() (the right one mirrored).
import { withFly } from './lib/fly.mjs';
import { K, TAU, both, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, blob, ell, inFrame, limb, mx, pick, spike } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { isAny, near, subFrame } from './lib/geo.mjs';

const FOOT = 3.2;
const S = (p) => [p[0], p[1], p[2] - FOOT];

const GREEN_LT = [0.10, 0.52, 0.32];
const PALE = [0.20, 0.67, 0.41];
const HI = [0.38, 0.82, 0.54];   // the frill's light streaks
const RIB = [0.03, 0.28, 0.22];
const WING = [[0.08, 0.22, 0.52], [0.08, 0.12, 0.36], [0.14, 0.28, 0.68]];
const INK = [0.08, 0.10, 0.13];
const CLAW = [0.26, 0.24, 0.24];
const EYE = [[1, 0.9, 0.2], [0.03, 0.17, 0.17]];

const HEAD0 = subFrame([0, -1.4, 0]);
const WT = 0.45;
const wp = (ctr, R, [x, z]) => [x, -R + Math.sqrt(R * R - (x - ctr[0]) ** 2 - (z - ctr[1]) ** 2) - WT / 2, z];
// the frill: a cup of radius 12 round the hub FH, FY behind the head's plane, scaled FS round the hub
const FY = 1.0; const FS = 1.3;
const FH = [0, 27.8];
const FRILLF = subFrame([0, FY, FH[1] * (1 - FS)], [0, 0, 0], [FS, 1, FS]);
// the wing: the art's +X wing on its cup (WLc, RW), its root moved to the shoulder SH, swept and leaned
const WLc = [12, 20]; const RW = 40;
const WROOT = wp(WLc, RW, [3, 22]);
const SH = [2.6, 1.6, 22];
const SWEEP = subFrame([0, 0, 0], [0, 0, 10]);
const LEAN = subFrame(SH, [0, 4, 0]);
const wingLocal = (c) => { const q = SWEEP.local(LEAN.local(c)); return [q[0] + WROOT[0], q[1] + WROOT[1], q[2] + WROOT[2]]; };
const bone = (pts, rs) => any(...pts.slice(1).map((p, i) => limb(wp(WLc, RW, pts[i]), wp(WLc, RW, p), rs[i], rs[i + 1])));
const wingBones = any(
  bone([[3, 22], [7.3, 23], [8.2, 30], [7.0, 35]], [1.2, 0.95, 0.85, 0.85]),
  bone([[7.6, 34.9], [10.6, 32.9]], [0.85, 0.65]),
  bone([[8.0, 34.2], [11, 31], [14.4, 20], [14.2, 12], [11.5, 4.3]], [0.85, 0.85, 0.75, 0.5, 0.2]),
  (q) => ell([1.0, 0.9, 1.0], wp(WLc, RW, [7.2, 35.1]))(q),
);
// the left wing's test on a point folded to +X (pick() folds for the 'wing*' entry)
const wingD = (f) => wingBones(wingLocal(f));

const eyeL = { side: 'L', at: [1.6, -2.2, 26.5], size: 0.6, yaw: 45, flat: 0.5, frame: subFrame([0, -1.4, -FOOT]) };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: GREEN_LT });

const TAIL = [[0, 2.5, 11.2], [0, 6, 10], [0, 9.5, 9.4], [0, 12.6, 10.0], [0, 14.6, 12.0], [0, 15.0, 14.6], [0, 14.0, 16.6]];
const TAIL_R = [3.3, 2.9, 2.4, 2.0, 1.6, 1.3, 0.6];
const TAIL_J = ['body', 'tail1', 'tail1', 'tail2', 'tail3', 'tail3'];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: S([3.3, 0.8, 12.2]) },
  { name: 'legR', parent: 'root', at: S([-3.3, 0.8, 12.2]) },
  { name: 'body', parent: 'root', at: S([0, 0.4, 12]) },
  { name: 'head', parent: 'body', at: S([0, -1.1, 24.6]) },
  { name: 'frill', parent: 'head', at: S(FRILLF.world(wp(FH, 12, FH))) },
  { name: 'armL', parent: 'body', at: S([2.9, -0.8, 22.5]) },
  { name: 'foreL', parent: 'armL', at: S([4.8, -1.6, 17.6]) },
  { name: 'handL', parent: 'foreL', at: S([3.9, -4.8, 13.8]) },
  { name: 'armR', parent: 'body', at: S([-2.9, -0.8, 22.5]) },
  { name: 'foreR', parent: 'armR', at: S([-4.8, -1.6, 17.6]) },
  { name: 'handR', parent: 'foreR', at: S([-3.9, -4.8, 13.8]) },
  { name: 'wingL', parent: 'body', at: S(SH) },
  { name: 'wingR', parent: 'body', at: S([-SH[0], SH[1], SH[2]]) },
  { name: 'tail1', parent: 'body', at: S(TAIL[1]) },
  { name: 'tail2', parent: 'tail1', at: S(TAIL[3]) },
  { name: 'tail3', parent: 'tail2', at: S(TAIL[4]) },
  ...face.joints,
];

const H = [[0, -3.6, 29.2], [0, -4.9, 32.6], [0, -4.8, 36.2], [0, -2.8, 38.9], [0, 0.4, 39.8], [0, 3.6, 39.0], [0, 5.8, 37.4], [0, 6.6, 35.9]];
const HR = [0.9, 0.82, 0.76, 0.72, 0.7, 0.66, 0.6, 0.46];
const chainAny = (pts, rs) => any(...pts.slice(1).map((p, i) => limb(pts[i], p, rs[i], rs[i + 1])));

// tests in creature() numbers (the centroid is lifted by FOOT before they run); '*' entries are the left side's
// numbers, tested on the point folded to +X
const TORSO = [[[3.6, 3.4, 3.8], [0, 0.4, 12]], [[3.3, 3.2, 4.0], [0, -0.2, 16.5]], [[3.9, 3.5, 4.2], [0, -0.4, 20.6]]];
const DORSAL = [[0, 2.9, 14.5], [0, 2.9, 17], [0, 2.9, 19.5], [0, 2.4, 22], [0, 1.2, 24.3], [0, 0.5, 26.6]];
const parts = [
  ['body', any(blob(TORSO), mx(ell([1.9, 2.0, 1.8], [3.0, 0.2, 23])), ...DORSAL.map((q) => spike(q, [0, 1.1, 1.1], 0.5)),
    limb([0, -0.8, 22.5], [0, -1.4, 26.4], 2.8, 2.3))],
  ['head', any(inFrame(HEAD0, any(ell([1.6, 0.9, 1.6], [0, -3.1, 25.9]), ell([2.6, 2.1, 3.0], [0, -0.6, 27.6]),
    ell([1.95, 1.3, 1.5], [0, -1.9, 29.3]), limb([0, -0.4, 24.8], [0, -3.2, 24.55], 2.1, 1.25),
    mx(limb([1.3, -3.0, 27.35], [2.15, -1.0, 27.25], 0.34, 0.36)), mx(spike([1.0, -2.6, 29.1], [0.2, -1.7, 0.45], 0.45)),
    spike([0, -1.0, 29.6], [0, 0.3, 3.0], 0.55))),
    chainAny(H, HR), spike([0, 6.6, 35.9], [0, 0.5, -1.6], 0.42), spike([0, 0.4, 39.9], [0, -0.3, 1.2], 0.4))],
  ['arm*', limb([2.9, -0.8, 22.5], [4.8, -1.6, 17.6], 1.9, 1.6)],
  ['fore*', limb([4.8, -1.6, 17.6], [3.9, -4.8, 13.8], 1.6, 1.3)],
  ['hand*', ell([1.35, 1.35, 1.2], [3.8, -5.1, 13.1])],
  ['leg*', any(ell([2.8, 3.2, 4.0], [3.3, 0.8, 12.2]), chainAny([[3.7, 2.2, 9.2], [3.9, 3.2, 6.2], [3.9, 2.9, 4.6]], [2.0, 1.4, 1.3]),
    limb([3.9, 2.4, 4.4], [4.1, -1.4, 4.1], 1.25, 0.95), limb([4.1, -1.7, 4.0], [4.1, -3.7, 3.7], 0.5))],
  ...TAIL.slice(1).map((p, i) => [TAIL_J[i], any(limb(TAIL[i], p, TAIL_R[i], TAIL_R[i + 1]), i > 0 && i < 5 ? spike([p[0], p[1], p[2] + TAIL_R[i] * 0.8], [0, 0.4, 1.4], 0.45) : () => 9)]),
  // the wing bones on the cupped membrane
  ['wing*', wingD],
];

const near0 = (c, p, r) => Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) < r;
// inside the frill's fan (its own frame, within the tips' radius)
const inFrill = (c) => { const q = FRILLF.local(c); return Math.hypot(q[0] - FH[0], q[2] - FH[1]) < 6.4 && q[1] > -3.5 && q[1] < 1.2; };

function assign(c, rgb) {
  const c0 = [c[0], c[1], c[2] + FOOT];
  if (near(rgb, PALE) || near(rgb, HI) || (near(rgb, RIB) && inFrill(c0))) return 'frill';
  if (near(rgb, RIB)) return 'body';                                                   // the chevrons on the belly
  if (isAny(rgb, EYE, 0.06)) return 'head';
  if (near(rgb, INK) && near0(c0, [0, -3.4, 25], 3.5)) return 'head';                  // the mouth line
  if (isAny(rgb, WING) || near(rgb, INK)) return c0[0] > 0 ? 'wingL' : 'wingR';
  if (near(rgb, CLAW)) {
    const ends = [['handL', [3.8, -5.4, 12.4]], ['handR', [-3.8, -5.4, 12.4]], ['legL', [4.1, -1.7, 4.0]], ['legR', [-4.1, -1.7, 4.0]]];
    return ends.reduce((b, e) => (Math.hypot(...e[1].map((v, i) => v - c0[i])) < Math.hypot(...b[1].map((v, i) => v - c0[i])) ? e : b))[0];
  }
  // the frill's hub disc
  if (near(rgb, GREEN_LT) && inFrill(c0) && Math.hypot(FRILLF.local(c0)[0] - FH[0], FRILLF.local(c0)[2] - FH[1]) < 1.8
    && FRILLF.local(c0)[1] > -0.95) return 'frill';
  return pick(c0, parts);
}

const base = bipedClips({
  face, tail: ['tail1', 'tail2', 'tail3'], hipH: 9, stride: 14, armSwing: 12, droop: 0.6, hopScale: 0.4,
  wing: { open: [0, -9, -6], flap: 6 },
  // a raking swipe of the near claw
  punch: { arm: [-70, 10, 0], fore: [-25, 0, 0] },
  cheer: { arm: [-110, 20, 0], fore: [-30, 0, 0] },
  add: {
    idle: (t, u) => ({ frill: { s: [1 + 0.03 * osc(u, 2), 1, 1 + 0.03 * osc(u, 2)] } }),
    windup: (t, u) => ({ frill: { s: 1 + 0.18 * smooth(u / 0.8) } }),
    lunge: (t, u) => ({ frill: { s: 1 + 0.18 * K(u, [[0, 1], [0.4, 1], [1, 0]]) } }),
    hurt: (t, u) => ({ frill: { s: [1 - 0.12 * K(u, [[0, 0], [0.2, 1], [1, 0.4]]), 1, 1 - 0.12 * K(u, [[0, 0], [0.2, 1], [1, 0.4]])] } }),
    faint: (t, u) => ({ frill: { s: 1 - 0.2 * smooth((u - 0.2) / 0.6) } }),
    celebrate: (t, u) => ({ frill: { s: 1 + 0.12 * Math.abs(Math.sin(TAU * u)) } }),
  },
});

const clips = {
  ...base,

  // fidget: it flares the frill wide, lifts its head and both wings, holds the display, then folds back
  idle_display: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.7, 1], [0.9, 0]]);
      const tr = Math.sin(TAU * 10 * u) * win(u, 0.25, 0.65, 0.05);
      return {
        body: { r: [-4 * on, 0, 0] },
        head: { r: [-14 * on, 0, 10 * on] },
        frill: { s: 1 + 0.22 * on, r: [0, 2 * tr, 0] },
        ...face.pose('open', blinks(u, [[0.78, 0.84]])),
        ...both('wing', { r: [0, -16 * on, -6 * on] }),
        ...both('arm', { r: [-14 * on, 0, 0] }),
        tail1: { r: [-6 * on, 0, 0] }, tail2: { r: [-8 * on, 0, 0] }, tail3: { r: [-10 * on, 0, 0] },
      };
    },
  },

  // fidget: a slow stretch of one wing then the other, the tail swishing
  idle_stretch: {
    seconds: 3,
    pose: (t, u) => {
      const l = win(u, 0.05, 0.45, 0.12);
      const r = win(u, 0.5, 0.9, 0.12);
      return {
        body: { r: [0, 3 * (r - l), 0] },
        head: { r: [-5 * (l + r), 0, 14 * l - 14 * r] },
        ...face.pose('open', blinks(u, [[0.46, 0.5]])),
        wingL: { r: [0, -18 * l, -10 * l] },
        wingR: { r: [0, 18 * r, 10 * r] },
        tail1: { r: [0, 0, 6 * osc(u, 1)] }, tail2: { r: [0, 0, 8 * osc(u, 1, 0.1)] }, tail3: { r: [0, 0, 10 * osc(u, 1, 0.2)] },
      };
    },
  },
};

// Ewa Utopia's free flight: the wing beat it loops in the air (lib/fly.mjs)
export default withFly(rigDef({ joints, assign, extras: face.extras, clips }), { up: 34, down: 26, beats: 2, seconds: 1.6, pitch: 14, tuck: 30 });

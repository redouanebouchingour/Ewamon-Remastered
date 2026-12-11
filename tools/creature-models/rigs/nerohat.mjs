// Nerohat's rig: a big round charcoal ghost-pot (the body is the head), a blue cowboy hat, long thin arms reaching
// out to the sides (mirrored) and down to huge spidery hands standing on four planted fingers each, facing forward. Numbers are
// scad/nerohat.scad's.
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { eyeKit, mirrorEye } from './lib/face.mjs';
import { floaterClips } from './lib/floater.mjs';
import { isAny, near } from './lib/geo.mjs';

const BODY = [0.25, 0.23, 0.24];
const HAT = [[0.22, 0.34, 0.58], [0.17, 0.18, 0.30], [0.12, 0.10, 0.15]];
const ARM = [0.24, 0.24, 0.28];

// the egg (scad BC / BR) and a point on it at angle a from the front, height z, pushed out by o (scad onBody())
const BC = [0, 0, 16.6];
const BR = [16.0, 14.6, 15.0];
const onBody = (a, z, o = 0) => {
  const k = Math.sqrt(Math.max(0.01, 1 - ((z - BC[2]) / BR[2]) ** 2));
  const r = (a * Math.PI) / 180;
  return [(BR[0] * k + o) * Math.sin(r), -(BR[1] * k + o) * Math.cos(r), z];
};
// the painted eyes (flush discs, gold ring 3.1 x 2.6) get lids sunk into the egg so they stand just proud of it
const eyeL = { side: 'L', at: onBody(41, 13.1, -1.9), size: 3.1, yaw: 41, flat: 0.1 };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], parent: 'body', skin: BODY, lid: [1.15, 1.2, 1.0] });

const S = (sx, z) => [sx / 0.866, 0, z];   // scad fromSheet(sx, z) at y = 0

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [0, 0, 2] },
  { name: 'hat', parent: 'body', at: [0, 0.6, 32.0] },
  { name: 'armL', parent: 'body', at: S(12.5, 10.3) },
  { name: 'handL', parent: 'armL', at: S(29, 8.8) },
  { name: 'armR', parent: 'body', at: S(-12.5, 10.3) },
  { name: 'handR', parent: 'armR', at: S(-29, 8.8) },
  ...face.joints,
];

function assign(c, rgb) {
  if (isAny(rgb, HAT, 0.03) && c[2] > 30) return 'hat';
  if (near(rgb, ARM, 0.02)) {
    const s = c[0] >= 0 ? 'L' : 'R';
    // the hand: the palm ball (scad RP = S(29, 8.8)), its fingers out past x 31 and the planted fingers below z 6.5
    const dx = Math.abs(c[0]) - 29 / 0.866;
    const inPalm = Math.hypot(dx, c[2] - 8.8) < 3.6;
    return inPalm || Math.abs(c[0]) > 31 || c[2] < 6.5 ? `hand${s}` : `arm${s}`;
  }
  return 'body';
}

// the hat jiggles on top; the long fingers drum on the ground
const hat = (amp, cycles, u) => ({ hat: { r: [amp * osc(u, cycles, 0.2), 0.6 * amp * osc(u, cycles, 0.45), 0] } });
const drum = (u, cycles, amp = 1) => ({
  handL: { r: [0, -6 * amp * Math.max(0, osc(u, cycles)), 0] },
  handR: { r: [0, 6 * amp * Math.max(0, osc(u, cycles, 0.5)), 0] },
});

const base = floaterClips({
  face, bob: 0.35,
  add: {
    idle: (t, u) => merge(hat(2, 2, u), drum(u, 4, 0.6)),
    walk: (t, u) => hat(4, 2, u),
    idle_cackle: (t, u) => hat(6, 8, u),
    lunge: (t, u) => ({ hat: { r: [-10 * win(u, 0.3, 0.8, 0.1), 0, 0] } }),
    hurt: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.3]]); return { hat: { p: [0, 0, 2 * k], r: [-16 * k, 12 * k, 0] } }; },
    faint: (t, u) => { const d = win(u, 0.2, 1, 0.3); return { hat: { r: [18 * d, -14 * d, 0], p: [0, -0.5 * d, -0.4 * d] } }; },
    celebrate: (t, u) => hat(8, 2, u),
  },
});
delete base.idle_spin;   // no head to spin; the hat does the tricks instead

const clips = {
  ...base,

  // fidget: lifts its hat clean off, gives it a twirl, plonks it back with a wink
  idle_tiphat: {
    seconds: 2.2,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.15, 1], [0.7, 1], [0.85, 0]]);
      const spin = K(u, [[0.2, 0], [0.62, 360]]);
      const wink = win(u, 0.7, 0.86, 0.04);
      return {
        ...face.pose('open'),
        lidL: { s: wink < 0.02 ? 1e-4 : [1, 1, wink] },
        body: { r: [0, 0, 6 * up] },
        hat: { p: [0, 0, 3.5 * up], r: [0, 0, spin] },
      };
    },
  },

  // fidget: drums its long fingers on the ground, impatient, eyes half shut
  idle_drum: {
    seconds: 2,
    pose: (t, u) => {
      const on = win(u, 0.08, 0.9, 0.08);
      return merge({ ...face.pose('open', 0.4 * on), body: { r: [0, 0, 3 * osc(u, 2) * on] } }, drum(u, 8, 1.6 * on), hat(1.5, 4, u));
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

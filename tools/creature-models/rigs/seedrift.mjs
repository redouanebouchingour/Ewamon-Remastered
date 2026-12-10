// Seedrift's rig: a fluffy dandelion puffball (the body is the head) on twig legs, little feather wings as its arms,
// big plum eyes, seed parachutes drifting with it. The legs hang off the root so the puff bobs over planted feet.
// The scad builds the puff, face, wings and legs round the puff's centre F, facing -Y (game stance: the face no longer
// turns 30 degrees to the camera), eyes and legs mirrored; the tests below work in F. Numbers are scad/seedrift.scad's.
import { K, TAU, both, merge, osc, rigDef, win } from './lib/anim.mjs';
import { eyeKit } from './lib/face.mjs';
import { floaterClips } from './lib/floater.mjs';
import { near, subFrame } from './lib/geo.mjs';

const WHITE = [1, 1, 0.97];
const BARK = [[0.45, 0.33, 0.25], [0.75, 0.6, 0.42]];
const F = subFrame([0, 0, 17.7], [0, 0, 0]);          // PC after the ground shift
const LEG_X = 0;                                       // between the two legs, in F

// the eyes sit on the puff at radius 12.6 in F (bigEye: front(x, 0, R + 0.9), R = 11.7)
const face = eyeKit({
  eyes: [
    { side: 'R', at: [-4.1, -11.91, 0], size: 2.3, yaw: -19, frame: F },
    { side: 'L', at: [4.1, -11.91, 0], size: 2.3, yaw: 19, frame: F },
  ],
  parent: 'body', skin: WHITE,
});

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: F.world([3.2, -1, -12.4]) },
  { name: 'legR', parent: 'root', at: F.world([-3.2, -1, -12.4]) },
  { name: 'body', parent: 'root', at: F.world([0, 0, -12.4]) },
  { name: 'armL', parent: 'body', at: F.world([11.8, 0.6, 0.6]) },
  { name: 'armR', parent: 'body', at: F.world([-11.8, 0.6, 0.6]) },
  ...face.joints,
];

function assign(c, rgb) {
  const l = F.local(c);
  const r = Math.hypot(l[0], l[1], l[2]);
  if (r > 16.5) return 'body';                                           // the drifting seeds and sparkles
  if (BARK.some((b) => near(rgb, b, 0.04)) && l[2] < -12) return l[0] > LEG_X ? 'legL' : 'legR';
  // the feather fans stand out past the fluff tufts (which end at radius 12.7)
  if (Math.abs(l[0]) > 11.5 && r > 13.5 && l[2] > -4 && l[2] < 8) return l[0] > 0 ? 'armL' : 'armR';
  return 'body';
}

// the puff breathes in and out
const puff = (k) => ({ body: { s: [1 + 0.04 * k, 1 + 0.04 * k, 1 + 0.04 * k] } });

const base = floaterClips({
  face, bob: 0.5,
  add: {
    idle: (t, u) => merge(puff(osc(u, 2) * 0.5 + 0.5), { body: { r: [0, 0, 8 * K(u, [[0, 0], [0.2, 0], [0.3, 1], [0.5, 1], [0.6, -1], [0.82, -1], [0.92, 0]])] } }),
    walk: (t, u) => ({ legL: { r: [-18 * osc(u, 1), 0, 0] }, legR: { r: [18 * osc(u, 1), 0, 0] } }),
  },
});
delete base.idle_spin;   // the puff is the head: no head to spin

const clips = {
  ...base,

  // fidget: a big breath in, the fluff swelling, then a puff out that ruffles everything, eyes ^ ^
  idle_puff: {
    seconds: 2.2,
    pose: (t, u) => {
      const inh = K(u, [[0, 0], [0.4, 1], [0.55, 1], [0.7, -0.4], [0.9, 0]]);
      const ruff = Math.sin(TAU * 10 * u) * win(u, 0.55, 0.9, 0.04);
      return merge({
        ...face.pose(inh > 0.6 ? 'happy' : 'open'),
        body: { p: [0, 0, 0.5 + 0.8 * Math.max(0, inh)], r: [0, 2 * ruff, 0] },
        ...both('arm', { r: [0, -20 * Math.max(0, inh) + 10 * ruff, 0] }),
      }, puff(1.6 * inh));
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

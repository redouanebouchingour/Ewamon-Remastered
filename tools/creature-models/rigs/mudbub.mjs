// Mudbub's rig: a fat, squat mud toad, body and head one lump (the body joint carries the face), the near hand resting on
// its belly, big haunches with flat feet and a stubby paddle tail. Biped template with the hopping walk: a toad sitting
// up hops on its haunches rather than trotting. Numbers are scad/mudbub.scad's.
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { any, bipedClips, chain, ell, limb, pair, pick } from './lib/biped.mjs';
import { eyeKit, mirrorEye } from './lib/face.mjs';

// the eyes are scad toadEye(): a cream ring 3.1 x 1.7 x 3.2 at (+-8.5, -25.9, 35.2), turned 15 deg outwards
const eyeL = { side: 'L', at: [8.5, -25.9, 35.2], size: 3.1, yaw: 15, flat: 0.55 };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], parent: 'body', skin: [0.62, 0.46, 0.34], lid: [1.08, 0.75, 0.92] });

const TAIL = [[8, 7, 6.5], [14.5, 9.5, 11.5], [16, 11, 17]];
const tail = ['tail1', 'tail2'];
// the arms are posed as drawn, not mirrored: the near (left, +X) one lies across the belly, the far one hangs
const ARM_L = [[12.5, -12.5, 20.5], [12, -19.5, 15.2], [6.2, -24.6, 14.4]];   // shoulder, elbow, wrist
const ARM_R = [[-12.5, -16.5, 20], [-14.2, -20, 13.5], [-13.9, -22.2, 7.6]];

const joints = [
  { name: 'root', at: [0, -6, 0] },
  ...pair('leg*', 'root', [11.5, -6, 9]),
  { name: 'body', parent: 'root', at: [0, -7, 6] },
  { name: 'armL', parent: 'body', at: ARM_L[0] },
  { name: 'armR', parent: 'body', at: ARM_R[0] },
  { name: 'tail1', parent: 'body', at: TAIL[0] },
  { name: 'tail2', parent: 'tail1', at: TAIL[1] },
  ...face.joints,
];

const parts = [
  ['leg*', any(ell([7, 8.5, 7.8], [11.5, -6, 8.4]), ell([3.4, 4.6, 1.3], [9.5, -12.5, 1.3]), limb([9.5, -14, 1], [9.5, -18.6, 0.8], 3))],
  ['body', any(ell([15, 17, 12.5], [0, -8, 13]), ell([12.5, 12.5, 10.5], [0, -6, 22.5]), ell([13.5, 9, 6.5], [0, -21.5, 31.5]),
    ell([12, 7, 4.6], [0, -22, 25.6]), ell([4.2, 4.0, 4.3], [8.5, -23, 35.2]), ell([4.2, 4.0, 4.3], [-8.5, -23, 35.2]))],
  // the arms are hulls of ellipsoids in the scad (a fat upper arm, a swelling forearm, a thin wrist): capsules along them
  ['armL', any(limb([12.5, -12.5, 20.5], [12.8, -16, 17.8], 4.6, 4.0), limb([12.8, -16, 17.8], ARM_L[1], 4.0, 3.2),
    limb(ARM_L[1], [9.6, -22.2, 15], 3.1, 2.7), limb([9.6, -22.2, 15], ARM_L[2], 2.7, 1.8), ell([2.8, 1.6, 2.0], [4.4, -26, 14.2]),
    limb([4.2, -26.2, 14.2], [1.0, -27.2, 14], 1.6))],
  ['armR', any(limb([-12.5, -16.5, 20], [-13.4, -18.4, 16.8], 4.6, 3.9), limb([-13.4, -18.4, 16.8], ARM_R[1], 3.9, 3.1),
    limb(ARM_R[1], [-14.3, -21.2, 10.6], 3.0, 2.6), limb([-14.3, -21.2, 10.6], ARM_R[2], 2.6, 1.8), ell([2.6, 2.2, 1.4], [-14, -23.2, 5.6]),
    limb([-14, -23, 5.2], [-14, -25.4, 4], 2.2))],
  ...chain(['tail1', 'tail2'], TAIL, [4, 3.4, 2.7]),
];

// the olive patches lie a hair outside the skin they were cut from, so the nearest primitive still finds them
const assign = (c) => pick(c, parts);

const base = bipedClips({
  face, tail, hipH: 9, hop: true, hopH: 4, armSwing: 8, lift: 30,
  punch: { arm: [-70, 0, 0] }, cheer: { arm: [-40, -70, 0] },
});

const clips = {
  ...base,

  // fidget: the throat bulges in a croak, the whole lump swelling, twice
  idle_croak: {
    seconds: 2.2,
    pose: (t, u) => {
      const sw = (u0) => K(u, [[u0, 0], [u0 + 0.14, 1], [u0 + 0.24, 1], [u0 + 0.32, 0]]);
      const s = sw(0.1) + sw(0.52);
      return merge({
        body: { s: [1 + 0.06 * s, 1 + 0.08 * s, 1 - 0.03 * s], r: [-3 * s, 0, 0] },
        ...face.pose(s > 0.5 ? 'happy' : 'open'),
      }, Object.fromEntries(tail.map((n, i) => [n, { r: [0, 0, 6 * (1 + 0.3 * i) * osc(u, 2)] }])));
    },
  },

  // fidget: wriggles itself deeper into the mud, then blinks contentedly
  idle_wriggle: {
    seconds: 1.8,
    pose: (t, u) => {
      const on = win(u, 0.08, 0.7, 0.08);
      return {
        body: { r: [0, 5 * osc(u, 6) * on, 4 * osc(u, 6, 0.25) * on], p: [0, 0, -0.4 * on] },
        ...face.pose(u > 0.75 && u < 0.85 ? 'shut' : 'open'),
        tail1: { r: [0, 0, 14 * osc(u, 6) * on] },
        tail2: { r: [0, 0, 18 * osc(u, 6, 0.1) * on] },
      };
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });

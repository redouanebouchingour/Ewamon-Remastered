// Kykaiser Tenjin's rig: Kykaiser's head, body, legs and tail (scad/kykaiser_tenjin.scad keeps those numbers), with
// its own arms (wingL / wingR, the template's wing layer) that end in hands holding two long swords, and the gold halo
// with its pearl behind the head, which floats on a joint of its own and turns slowly. Numbers are
// scad/kykaiser_tenjin.scad's (sprite-match remodel 2026-12-04).
import { K, TAU, osc, rigDef, win } from './lib/anim.mjs';
import { any, ell, inFrame, limb, plate, ppFrame } from './lib/biped.mjs';
import { assign, clipsFor, face, joints as base, parts as baseParts } from './kykaiser.mjs';

// the halo: pp(3) { a ring of radius 6 round (-4.6, 32.4) in the picture plane, a pearl in its setting on top }
const HALO = ppFrame(3);
const ring = (c) => Math.hypot(Math.hypot(c[0] + 4.6, c[2] - 32.4) - 6.0, c[1]) / 0.35;

// arms: shoulder, elbow, hand (scad arm()); a sword in its picture plane, shifted by translate([dx, 0, dz])
const shift = (pts, dx, dz) => pts.map(([x, z]) => [x + dx, z + dz]);
const sword = (d, dx, dz, blade, guard, grip) => {
  const F = ppFrame(d);
  const g = grip.map(([x, z]) => [x + dx, 0, z + dz]);
  return inFrame(F, any(plate(shift(blade, dx, dz), 1.0), plate(shift(guard, dx, dz), 1.5), limb(g[0], g[1], 0.45, 0.4), ell([0.6, 0.6, 0.6], g[1])));
};
const arm = (a) => any(limb(a[0], a[1], 1.9, 1.7), ell([1.75, 1.75, 1.75], a[1]), limb(a[1], a[2], 1.75, 1.45), ell([1.55, 1.55, 1.45], a[2]));
const NEAR_ARM = [[6.0, -0.6, 21.2], [7.4, -0.6, 16.4], [7.85, -2.4, 12.4]];
const FAR_ARM = [[-6.0, -0.6, 21.2], [-8.6, -0.4, 16.4], [-8.95, -2.05, 12.4]];
const NEAR_SW = [[-9.9, 0.5], [-4.0, 7.2], [2.1, 14.3], [3.6, 13.0], [4.6, 10.6], [4.4, 8.4], [-2.0, 4.2], [-9.4, 0.4]];
const NEAR_GUARD = [[2.0, 15.0], [3.0, 15.0], [5.6, 9.4], [5.2, 8.2], [4.4, 8.6], [1.4, 14.2]];
const FAR_SW = [[-19.7, 1.2], [-15.5, 7.8], [-11.7, 14.3], [-10.4, 14.0], [-9.3, 12.0], [-9.2, 9.4], [-14.0, 5.0], [-19.2, 0.9]];
const FAR_GUARD = [[-12.4, 14.9], [-11.6, 15.2], [-8.4, 9.0], [-8.8, 8.2], [-9.6, 8.6], [-12.6, 14.2]];
const NEAR_FIN = [[5.0, 13.6], [6.2, 13.4], [7.9, 19.6], [7.0, 18.6], [4.9, 15.2]];
const FAR_FIN = [[-8.4, 13.6], [-9.6, 13.8], [-9.8, 19.5], [-8.3, 17.2]];

const wingLT = any(arm(NEAR_ARM), plate(NEAR_FIN, 0.8, ppFrame(-5)), sword(-6, 0, -0.6, NEAR_SW, NEAR_GUARD, [[3.8, 11.6], [7.0, 13.6]]));
const wingRT = any(arm(FAR_ARM), plate(FAR_FIN, 0.8, ppFrame(3.4)), sword(2.7, 0.4, -0.9, FAR_SW, FAR_GUARD, [[-10.4, 11.6], [-7.4, 13.4]]));

const haloAt = HALO.world([-4.6, 0, 32.4]);
const joints = [...base, { name: 'halo', parent: 'head', at: haloAt, rot: [0, 0, 30] }];
const parts = [
  ...baseParts.filter(([name]) => name !== 'wingL' && name !== 'wingR'),
  ['wingL', wingLT],
  ['wingR', wingRT],
  ['halo', inFrame(HALO, any(ring, ell([1.0, 0.45, 1.0], [-4.6, 0, 38.4])))],
];

// the halo hovers on a slow bob and sways; it spins up on the celebration
const halo = {
  idle: (t, u) => ({ halo: { p: [0, 0, 0.3 * osc(u, 2)], r: [0, 4 * osc(u, 1), 0] } }),
  walk: (t, u) => ({ halo: { p: [0, 0, 0.2 * osc(u, 2, 0.2)] } }),
  hurt: (t, u) => ({ halo: { r: [0, 10 * Math.sin(TAU * 3 * u) * (1 - u), 0] } }),
  faint: (t, u) => ({ halo: { r: [0, 0, 0], p: [0, 0, -0.6 * K(u, [[0.2, 0], [0.8, 1]])] } }),
  celebrate: (t, u) => ({ halo: { r: [0, 360 * u, 0], p: [0, 0, 0.6 * win(u, 0, 1, 0.2)] } }),
};

const clips = clipsFor(halo);
export default rigDef({ joints, assign: assign(parts), extras: face.extras, clips });

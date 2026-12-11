// Noxmyth Majin's rig: Noxmyth's body (noxmyth.mjs) in its raging colours. The cracked crimson rings take the place
// of the eclipse suns (the `gold` colour: on the wings with the wing, on the hood with the head, the chest crescent
// with the body); the wings' crimson veins are a wing colour; the glowing cracks on hood, armour, arms, tail and orb
// fall to the part they lie on; the longer claws are the hands' colour. Numbers are scad/noxmyth_majin.scad's.
import { NOXMYTH, noxmythRig } from './noxmyth.mjs';

export default noxmythRig({
  ...NOXMYTH,
  face: [0.15, 0.17, 0.3],
  crown: [[0.2, 0.2, 0.26], [0.86, 0.08, 0.14]],
  eye: [[1, 0.22, 0.12], [0.9, 0.08, 0.1], [1, 0.72, 0.42], [1, 1, 1]],
  gold: [1, 0.28, 0.2],
  void: [0.2, 0.05, 0.085],   // the rings' dark heart (channels that survive the GLB's colour quantisation)
  hand: [0.22, 0.2, 0.4],
  robe: [0.42, 0.04, 0.1],
  wing: [[0.08, 0.09, 0.22], [0.52, 0.06, 0.11], [0.78, 0.1, 0.13]],
});

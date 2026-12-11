// Lumyth Tenjin's rig: Lumyth's body (lumyth.mjs) in its dawn colours. The halo ring, its ticks and lens are the
// halo's gold and ride the head; the wings' gold edges and crescents are wing colours; the drape's gold hem goes with
// the drape (body); the gold seams and the gold disc fall to the part they lie on. Numbers are scad/lumyth_tenjin.scad's.
import { LUMYTH, lumythRig } from './lumyth.mjs';

export default lumythRig({
  ...LUMYTH,
  skin: [0.95, 0.89, 1],
  rim: [0.86, 0.8, 0.98],
  paint: [[0.98, 0.74, 0.9], [0.76, 0.58, 0.98], [1, 0.97, 0.94], [0.62, 0.5, 0.86]],
  cape: [[0.7, 0.58, 0.9], [0.54, 0.42, 0.78], [0.84, 0.6, 0.22]],
  wing: [[0.97, 0.95, 0.99], [1, 0.9, 0.96], [0.99, 0.86, 0.52]],
  star: [1, 0.98, 0.9],
  gold: [[0.98, 0.82, 0.42], [0.78, 0.58, 0.28], [1, 0.95, 0.72]],
  tendril: [0.88, 0.84, 1],
  face: [[0.36, 0.22, 0.5], [1, 0.8, 0.3], [1, 0.97, 0.8], [1, 1, 1]],
  lock: [[0.9, 0.74, 0.96], [0.74, 0.64, 0.93]],
});

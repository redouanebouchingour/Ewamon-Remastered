// Raikoni Majin's rig: Raikoni's body (raikoni.mjs) in its cracked colours. The crimson cracks on the skin go with
// the body part they lie on (the nearest primitive), the cracked stars and the crimson rims with their drum; the
// roaring mouth's tongue and lower fangs ride the jaw. Numbers are scad/raikoni.scad's (raikoni(majin = true)).
import { raikoniRig } from './raikoni.mjs';

export default raikoniRig({
  skins: [[0.21, 0.19, 0.31], [0.15, 0.13, 0.21], [0.29, 0.26, 0.4]],
  horn: [[0.26, 0.21, 0.34], [0.17, 0.14, 0.23]],
  drum: [[0.99, 0.81, 0.26], [0.56, 0.16, 0.26], [0.45, 0.2, 0.22], [0.26, 0.19, 0.2]],
});

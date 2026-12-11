// Kelvyre Tenjin's rig: Kelvyre's body (kelvyre.mjs) in its ascended colours. The gold seam and the gold kintsugi lie
// on the skin and go with the part under them; there is no neck ring; the halo behind the head, its ticks and its lens
// ride the head. Numbers are scad/kelvyre_tenjin.scad's.
import { kelvyreRig } from './kelvyre.mjs';
import { near } from './lib/geo.mjs';

const HALO = [0.95, 0.76, 0.30];
const LENS = [1.0, 0.97, 0.84];
const HC = [0, 5.0, 34.6];   // the halo's centre: a ring of radius 7.2 in the XZ plane, the lens on top at r 7.75

const tenjin = (c, rgb) => {
  if (near(rgb, HALO, 0.02) || near(rgb, LENS, 0.02)) {
    const r = Math.hypot(c[0] - HC[0], c[2] - HC[2]);
    if (Math.abs(c[1] - HC[1]) < 1.2 && r > 6.5 && r < 9.2) return 'head';
  }
  return null;
};

export default kelvyreRig({
  fire: [0.60, 0.20, 0.14],
  fireDk: [0.40, 0.13, 0.11],
  flame: [[0.98, 0.80, 0.33], [1.0, 0.93, 0.62], [1.0, 0.99, 0.93], [0.93, 0.56, 0.17], [0.92, 0.70, 0.24], [0.99, 0.86, 0.42]],
  ice: [0.62, 0.86, 0.97],
  iceHi: [0.80, 0.93, 0.99],
  ring: [],
}, { extra: tenjin });

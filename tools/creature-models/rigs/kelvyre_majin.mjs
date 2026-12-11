// Kelvyre Majin's rig: Kelvyre's body (kelvyre.mjs) in its corrupted colours, with flames 1.25 times as big (the scad's
// FK). The crimson rift, the red cracks and the fault lines lie on the skin and go with the part under them; the
// crimson neck ring rides the body; the horn, fangs and mouth are the head's; the dark claws go with the hand or the
// leg they grow from. Numbers are scad/kelvyre_majin.scad's.
import { kelvyreRig } from './kelvyre.mjs';
import { near } from './lib/geo.mjs';

// the claws: the toes' (low) with their leg, the rest with the hand on their side (the fire hand's hooked claws reach
// up past the body's shoulder ellipsoid, which would otherwise win them)
const CLAW = [0.12, 0.03, 0.05];
const majin = (c, rgb) => {
  if (!near(rgb, CLAW, 0.03)) return null;
  if (c[2] < 6) return c[0] > 0 ? 'legL' : 'legR';
  return c[0] > 0 ? 'handL' : 'handR';
};

export default kelvyreRig({
  fire: [0.42, 0.08, 0.13],
  fireDk: [0.22, 0.05, 0.08],
  flame: [[0.86, 0.10, 0.10], [0.97, 0.45, 0.08], [0.99, 0.80, 0.42], [0.50, 0.04, 0.07], [0.95, 0.36, 0.07],
    [0.88, 0.06, 0.10], [0.98, 0.14, 0.12], [1.0, 0.62, 0.36]],
  ice: [0.53, 0.78, 0.95],
  iceHi: [0.70, 0.87, 0.96],
  ring: [[0.76, 0.06, 0.14]],
}, { fk: 1.25, extra: majin });

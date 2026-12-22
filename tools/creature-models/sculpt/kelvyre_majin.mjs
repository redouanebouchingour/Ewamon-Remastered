// Kelvyre Majin: Kelvyre (sculpt/kelvyre.mjs, the same body and skeleton) with the hatred of its two halves let out.
//
// From the sprite: charred maroon flesh with red-hot cracks, fires gone red, blood-red fault lines breaking up through the ice as
// well, a horn drawn out into a black point, both eyes burning red under the scowl, a mouth full of fangs torn open across the
// seam, dark hooked claws on every hand and foot, and the ring round its neck closed into a crimson collar.
import { cone, field, lerp3, mix } from '../src/sculpt.mjs';
import { headPlace, make } from './kelvyre.mjs';

const RAMPS = {
  lava: [[0, '#240614'], [0.3, '#581024'], [0.6, '#981c30'], [0.85, '#c43038'], [1, '#e85848']],
  crack: [[0, '#c81808'], [0.5, '#fa4a0a'], [1, '#ffa030']],
  rift: [[0, '#8c0414'], [0.5, '#e01024'], [1, '#ff4a40']],
  seam: [[0, '#d01410'], [0.5, '#ff4a14'], [1, '#ffb050']],
  flame: [[0, '#ffd05a'], [0.24, '#ff8a1c'], [0.48, '#f83c10'], [0.76, '#d4101c'], [1, '#8a0820']],
  claw: [[0, '#14040c'], [0.5, '#3a0c1c'], [1, '#8a2838']],
  blood: [[0, '#38040c'], [0.4, '#900c1c'], [0.75, '#d82034'], [1, '#ff7070']],
  tooth: [[0, '#a87858'], [1, '#fff4d8']],
  eyeF: [[0, '#c80808'], [0.6, '#ff2c10'], [1, '#ff9a40']],
  eyeI: [[0, '#c80808'], [0.6, '#ff2010'], [1, '#ff8038']],
};

export const build = () => make({
  ramps: RAMPS, claws: true, grin: true, blank: true, horn: 1.6, fires: 1.12, shards: 1.08, ringRamp: 'blood', crack: { glow: 0.65 }, riftIce: { glow: 0.35 },
  extra: (S) => {
    // the fangs, following the grin from corner to corner
    const t = field([-2.8, -5.2, -3.4], [2.8, -2, -0.4], 0.09);
    for (const m of [1, -1]) for (let i = 0; i < 5; i++) {
      const p = lerp3([0.2, -4.12, -2.1], [2.1, -2.98, -1.3], i / 4.6); const q = [p[0] * m, p[1] - 0.12, p[2]]; const L = mix(0.6, 0.34, i / 4) * (i === 1 ? 1.35 : 1);
      t.add(cone([q[0], q[1], q[2] + 0.4], [q[0], q[1] - 0.05, q[2] + 0.4 - L], 0.17, 0.02));
      if (i < 4) t.add(cone([q[0] + 0.24 * m, q[1] + 0.08, q[2] - 0.32], [q[0] + 0.24 * m, q[1] + 0.02, q[2] - 0.3 + L * 0.75], 0.15, 0.02));
    }
    S.surface('fangs', t, { place: headPlace, whole: true, skin: () => [['head', 1]], tris: 520, ao: 0.15, paint: () => ({ m: 'tooth', s: 1 }) });
  },
});

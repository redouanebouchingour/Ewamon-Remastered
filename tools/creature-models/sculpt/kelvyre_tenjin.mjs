// Kelvyre Tenjin: Kelvyre (sculpt/kelvyre.mjs, the same body and skeleton) ascended: the two halves reconciled.
//
// From the sprite: the seam and every crack mended with gold, on the ice as well (kintsugi), clearer reds and blues, pale golden
// fires, eyes of white gold, golden claw tips on the fire side, no ring round the neck, and behind the head a slender golden
// halo with a lens at the top and fine rays standing off it.
import { add } from '../src/sculpt.mjs';
import { make } from './kelvyre.mjs';

const RAMPS = {
  lava: [[0, '#320e12'], [0.3, '#6e221e'], [0.6, '#b04028'], [0.85, '#d86038'], [1, '#f09058']],
  crack: [[0, '#d88410'], [0.5, '#fab828'], [1, '#fff0a0']],
  rift: [[0, '#d89014'], [0.5, '#f8bc34'], [1, '#fff0a0']],
  seam: [[0, '#eca020'], [0.5, '#ffd45c'], [1, '#fffbe0']],
  flame: [[0, '#fffbe4'], [0.3, '#ffeea0'], [0.55, '#ffcc50'], [0.8, '#fba428'], [1, '#e88416']],
  ice: [[0, '#1448a0'], [0.25, '#2a8ce0'], [0.5, '#6cbef6'], [0.75, '#b4e6fd'], [1, '#ffffff']],
  claw: [[0, '#6e221e'], [0.5, '#eca020'], [1, '#fff0a0']],
  halo: [[0, '#b87418'], [0.4, '#ecb038'], [0.75, '#ffdc78'], [1, '#fffce8']],
  eyeF: [[0, '#f8b830'], [0.6, '#ffe890'], [1, '#ffffff']],
  eyeI: [[0, '#f0a828'], [0.6, '#ffe48c'], [1, '#ffffff']],
};
/** The halo's middle, behind the head; the rig hangs it on a joint of its own. */
export const HALO = [0, 5.8, 34.6];
const R0 = 8.0;

export const build = () => make({
  ramps: RAMPS, ring: false, blank: true, crack: { glow: 0.45, w: 0.22 }, riftIce: { glow: 0.35, w: 0.19 },
  extra: (S) => {
    const skin = () => [['halo', 1]]; const on = (a, r, y = 0) => add(HALO, [Math.sin(a) * r, y, Math.cos(a) * r]);
    const hoop = (name, r, w, d, seg, y = 0) => S.sweep(name, {
      pts: Array.from({ length: 33 }, (_, i) => on((i / 32) * Math.PI * 2, r, y)), seg, sides: 6, caps: false, occludes: false, ao: 0, whole: true, up: [0, -1, 0], width: () => w, thick: () => d, skin,
      bump: (t) => 0.12 * Math.sin(t * Math.PI * 2 * 28), paint: ({ t, side: x }) => ({ m: 'halo', s: 0.62 - 0.3 * x + 0.1 * Math.sin(t * Math.PI * 2 * 28), glow: 0.3 }),
    });
    hoop('halo', R0, 0.42, 0.34, 56); hoop('halo inner', R0 - 0.75, 0.13, 0.13, 40, -0.05);
    for (let i = 0; i < 16; i++) {                                                         // rays, a long one every other time
      const a = (i / 16) * Math.PI * 2; if (i === 0) continue; const L = i % 4 === 0 ? 1.2 : i % 2 ? 0.4 : 0.65;
      S.sweep(`ray ${i}`, { pts: [on(a, R0 + 0.2), on(a, R0 + 0.3 + L * 0.5), on(a, R0 + 0.3 + L)], seg: 3, sides: 4, up: [0, -1, 0], occludes: false, ao: 0, width: (t) => 0.15 * (1 - 0.95 * t), skin, paint: ({ t }) => ({ m: 'halo', s: 0.6 + 0.4 * t, glow: 0.35 }) });
    }
    // the lens at the top: a rim, a dark-gold iris, a white heart
    const c = on(0, R0 + 0.35);
    const disc = (name, r, y0, y1, s, glow) => S.sweep(name, { pts: [add(c, [0, y0, 0]), add(c, [0, (y0 + y1) / 2, 0]), add(c, [0, y1, 0])], seg: 3, sides: 16, up: [0, 0, 1], occludes: false, ao: 0, width: () => r, skin, paint: ({ t }) => ({ m: 'halo', s: s - 0.2 * Math.abs(t - 0.5), glow }) });
    S.sweep('lens rim', { pts: Array.from({ length: 17 }, (_, i) => add(c, [Math.sin((i / 16) * Math.PI * 2) * 1.2, 0, Math.cos((i / 16) * Math.PI * 2) * 1.2])), seg: 18, sides: 6, caps: false, occludes: false, ao: 0, up: [0, -1, 0], width: () => 0.4, thick: () => 0.46, skin, paint: ({ side: x }) => ({ m: 'halo', s: 0.68 - 0.25 * x, glow: 0.25 }) });
    disc('lens iris', 0.95, 0.06, -0.06, 0.12, 0); disc('lens heart', 0.52, 0.3, -0.3, 1.05, 0.7);
    for (const m of [1, -1]) S.sweep(`lens wing ${m}`, { pts: [on(0.13 * m, R0 + 0.1), on(0.2 * m, R0 + 0.55), on(0.33 * m, R0 + 0.45)], seg: 5, sides: 6, up: [0, -1, 0], occludes: false, ao: 0, width: (t) => 0.42 * (1 - 0.95 * t), skin, paint: ({ t }) => ({ m: 'halo', s: 0.6 + 0.3 * t, glow: 0.25 }) });
  },
});

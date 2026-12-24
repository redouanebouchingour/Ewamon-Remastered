// The Circuit Badge (Volt): a bolt of yellow enamel through three turns of copper, a lit filament down the middle of it.
import { RIM, bench, inset, path } from './_badge.mjs';

export function build() {
  const B = bench({ gloss: { volt: 0.9, copper: 0.8, white: 0.8 }, ramps: { volt: [[0, '#6a3a04'], [0.3, '#c47a08'], [0.55, '#f4b414'], [0.8, '#ffdc3c'], [1, '#fff8b4']], copper: [[0, '#34100c'], [0.3, '#7c2c18'], [0.55, '#bc542c'], [0.8, '#e88c5a'], [1, '#ffd0a8']], white: [[0, '#8a7c70'], [0.5, '#e4dcd0'], [1, '#ffffff']], arc: [[0, '#9adcff'], [1, '#ffffff']] } });
  const bolt = path([[0.0, 7.6, 1], [2.45, 7.6, 1], [1.2, 4.85, 1], [2.45, 4.85, 1], [-1.35, 0.0, 1], [-0.45, 3.2, 1], [-1.95, 3.2, 1]]);
  const cell = inset(bolt, RIM);
  B.cast(bolt, [cell], { tris: 300 });
  const on = B.fill('bolt', cell, { m: 'volt', tris: 190, swell: 0.32, soft: 0.25, paint: (x, z, q) => -0.1 + 0.05 * z + 0.1 * Math.min(1, q / 0.5) });
  // the filament, with the kink a filament has
  const wire = [[1.1, 7.0], [0.55, 5.55], [0.15, 4.35], [0.62, 4.1], [0.2, 3.3], [-0.2, 2.3], [-0.75, 1.1]];
  B.draw('groove', on, [{ pts: wire, w: 0.16, n: 18, m: 'volt', s: 0.12 }], { up: 0.05 });
  B.draw('filament', on, [{ pts: wire, w: (t) => 0.08 - 0.02 * t, n: 18, m: 'arc', s: 1, glow: 1 }], { up: 0.08 });
  // ---- the coil: three turns, each end in a white bead
  const mid = (z) => 0.28 + 0.12 * (z - 3.9); const coil = []; const turns = 3.0; for (let i = 0; i <= 42; i++) { const t = i / 42; const a = -0.35 + t * turns * 2 * Math.PI; const z = 2.35 + 3.15 * t; coil.push([mid(z) + 2.15 * Math.cos(a), -1.0 * Math.sin(a), z]); }
  B.tube('coil', coil, { r: 0.19, seg: 45, sides: 6, m: 'copper', s: 0.56 });
  for (const p of [coil[0], coil[42]]) { B.K.ball('bead', { at: B.V(...p), r: [4.6, 4.6, 4.6], seg: 8, rings: 5, m: 'white', s: 0.7 }); }
  B.pin(-0.4, 1.3, 6.3);
  return B.finish();
}

// The Wraith Badge (Phantom): a thin moon in violet enamel with a torn veil hanging from it, and one candle left burning in the bend.
import { RIM, any, bench, cm, disc, inset, less, path } from './_badge.mjs';

const Z = 4.35;

export function build() {
  const B = bench({ gloss: { night: 0.9, veil: 0.5 }, ramps: { night: [[0, '#150a34'], [0.3, '#37207a'], [0.55, '#6340b4'], [0.8, '#a07ce4'], [1, '#e8d8ff']], veil: [[0, '#3c3060'], [0.35, '#7868a4'], [0.7, '#bcb0dc'], [1, '#f2ecff']], ghost: [[0, '#5a2cf0'], [0.35, '#8c58ff'], [0.7, '#c49cff'], [1, '#fbeeff']] } });
  const moon = less(disc(0, Z, 3.25), disc(0.72, Z + 1.18, 2.62));
  // the veil: one torn cloth, longer on the left, blown a little to the side
  const veil = path([[-2.9, 3.6, 1], [2.3, 2.6, 1], [2.55, 1.5], [2.35, 0.55, 1], [1.75, 1.15], [1.35, 1.1], [0.75, 0.1, 1], [0.1, 0.95], [-0.45, 0.85], [-1.5, -0.4, 1], [-1.75, 0.65], [-2.25, 0.8], [-3.15, 0.35, 1], [-2.95, 1.6]]);
  const m = inset(moon, RIM * 0.95);
  const cloth = less(inset(veil, RIM * 0.75), inset(disc(0, Z, 3.25), -0.02));
  B.cast(any(moon, veil), [m, cloth], { tris: 700 });
  const on = B.fill('moon', m, { m: 'night', tris: 300, swell: 0.36, paint: (x, z) => -0.1 + 0.07 * (z - Z) - 0.05 * x + 0.05 * Math.sin(x * 3 + z * 2) });
  const fold = (x, z) => Math.sin((x + 0.35 * (z - 1)) * 7.2);
  B.fill('veil', cloth, { m: 'veil', tris: 240, relief: (x, z, q) => 0.2 * (1 - Math.exp(-q / 0.15)) + 0.07 * fold(x, z), paint: (x, z) => 0.12 + 0.2 * fold(x, z) - 0.1 * (1.5 - z) });
  // stars pricked into the enamel, and a face you may or may not see
  const star = (x, z, r) => [[1, 0], [0, 1]].map(([a, b]) => ({ pts: [[x - a * r, z - b * r], [x, z], [x + a * r, z + b * r]], w: (t) => 0.055 * Math.sin(Math.PI * t), n: 2, s: 1 }));
  B.draw('stars', on, [...star(-2.55, 4.9, 0.3), ...star(-1.95, 3.1, 0.38), ...star(2.35, 3.0, 0.27), ...star(-0.2, 2.05, 0.24)]);
  // ---- the candle: a brass dish, wax that has run, the flame
  const V = B.V; const x = 0.55; const z0 = 2.95; const up = [0, 0, 1]; const q = (l) => l.map(([a, b, ...o]) => [a * cm, b * cm, ...o]);
  B.K.lathe('dish', { at: V(x, -0.1, z0), axis: up, n: 12, m: 'brass', s: 0.6, sheen: 0.1, prof: q([[0.3, -0.35, 0.3], [0.95, -0.05, 0.5], [1.0, 0.12, 0.95], [0.85, 0.08, 0.6], [0, 0.04, 0.35]]) });
  B.K.lathe('wax', { at: V(x, -0.1, z0), axis: up, n: 9, m: 'wax', s: 0.7, prof: q([[0.62, 0.02, 0.35], [0.54, 0.3, 0.55], [0.5, 1.15, 0.8], [0.4, 1.3, 1], [0, 1.2, 0.9]]), crease: 60, paint: (a) => 0.08 * Math.sin(a * 3) });
  for (const [a, h, r] of [[-0.9, 0.45, 0.15], [0.35, 0.7, 0.13]]) B.K.ball('run', { at: V(x + Math.sin(a) * 0.5, -0.1 - Math.cos(a) * 0.5, z0 + 1.2 - h / 2), r: [r * cm, r * cm, h * cm], seg: 6, rings: 4, m: 'wax', s: 0.82 });
  const flame = [[0.1, 0, 0], [0.34, 0.3, 0.3], [0.36, 0.55, 0.5], [0.22, 1.0, 0.8], [0.08, 1.42, 0.95], [0, 1.62, 1]].map(([a, b, s]) => [a, b, 1 - 0.95 * (b / 1.62) ** 0.8 - 0.1 * s, 'ghost', 1]);
  B.K.lathe('flame', { at: V(x, -0.1, z0 + 1.3), axis: up, n: 8, m: 'ghost', prof: q(flame), crease: 80, ghost: true });
  B.pin(-1.9, -0.6, 2.7);
  return B.finish();
}

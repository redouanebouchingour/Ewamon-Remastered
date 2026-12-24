// The Fault Badge (Stone): a slab that broke across, slipped, and was set again with gold. The seam is the strongest part of it.
import { RIM, bench, inset, less, path, stroke } from './_badge.mjs';

const CRACK = [[-3.4, 1.35], [-1.85, 3.2], [-1.05, 2.6], [0.3, 4.85], [1.15, 4.2], [3.4, 6.45]];

export function build() {
  const B = bench({ gloss: { stone: 0.12, gold: 0.95 }, ramps: { stone: [[0, '#2a2322'], [0.3, '#5c4f4a'], [0.55, '#8d7d70'], [0.8, '#beac96'], [1, '#f0e4cc']], gold: [[0, '#9a5408'], [0.35, '#eaa41e'], [0.7, '#ffd850'], [1, '#fff8c8']] } });
  const crack = CRACK.map((p) => [...p, 1]);
  // the upper half has gone up along the crack: its left side stands in, its right side stands out
  const low = path([...crack.slice(0, -1), [2.7, 5.75, 1], [2.95, 3.6, 1], [2.75, 1.1, 1], [1.9, 0, 1], [-1.9, 0, 1], [-3.35, 0.5, 1]]);
  const high = path([[-2.55, 2.36, 1], ...crack.slice(1), [3.3, 7.4, 1], [1.7, 8.0, 1], [-1.2, 7.75, 1], [-2.55, 6.7, 1], [-2.8, 4.4, 1]]);
  const whole = path([[-3.4, 1.35, 1], [-2.55, 2.36, 1], [-2.8, 4.4, 1], [-2.55, 6.7, 1], [-1.2, 7.75, 1], [1.7, 8.0, 1], [3.3, 7.4, 1], [3.4, 6.45, 1], [2.7, 5.75, 1], [2.95, 3.6, 1], [2.75, 1.1, 1], [1.9, 0, 1], [-1.9, 0, 1], [-3.35, 0.5, 1]]);
  const vein = (r) => stroke(CRACK, (t) => r * (1 + 0.28 * Math.sin(t * 15 + 1)), 5);
  const cells = [low, high].map((f) => less(inset(f, RIM * 0.72), vein(0.3))); const seam = (x, z) => Math.max(whole(x, z) + 0.06, vein(0.34)(x, z));
  B.cast(whole, [...cells, seam], { tris: 640 });
  // broken stone: a few flat faces to each half, each with its own light, and the beds it was laid down in
  const chip = (list) => { const h = (x, z) => list.map(([a, b, c]) => c + a * x + b * z); return { relief: (x, z, q) => Math.min(0.06 + q * 2, ...h(x, z)), paint: (x, z) => { const all = h(x, z); const i = all.indexOf(Math.min(...all)); return list[i][3] + 0.06 * Math.sin((z - 0.28 * x) * 5.4) + 0.03 * Math.sin(x * 9 + z * 4); } }; };
  B.fill('low', cells[0], { m: 'stone', tris: 270, ...chip([[0.24, 0.12, 0.82, -0.08], [-0.34, 0.06, 1.12, -0.18], [0.04, -0.3, 1.5, 0.16], [0.0, 0.42, -0.02, -0.26]]) });
  B.fill('high', cells[1], { m: 'stone', tris: 270, ...chip([[0.32, -0.04, 1.15, -0.02], [-0.3, 0.04, 0.72, -0.14], [0.0, -0.42, 3.5, 0.2], [-0.16, 0.24, -0.62, 0.06]]) });
  // ---- the gold: poured full, standing proud, a little light in it
  B.fill('seam', seam, { m: 'gold', tris: 200, ao: 0.3, relief: (x, z, q) => 0.62 * (1 - Math.exp(-q / 0.16)), paint: (x, z, q) => ({ s: 0.42 + 0.5 * Math.min(1, q / 0.24), glow: 0.5 * Math.min(1, q / 0.24) }) });
  B.pin(-1.3, 1.3, 5.9);
  return B.finish();
}

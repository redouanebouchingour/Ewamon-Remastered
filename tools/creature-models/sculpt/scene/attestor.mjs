// The Attestor, Wynn's device: an Assessor's lens turned round so that it records. A palm-sized brass case, plum leather where the hand goes, a blue
// glass under a guard ring with a needle that finds a recollection, and below it a little teal screen with the register's three lines (species,
// place, count). A crown on top, two keys, a lanyard ring. Upright, facing the front; the origin is the middle of the case's lower half, where
// the hand holds it. The joint `needle` turns about the glass's axis (rotation.z).
import { RAMPS, add, field, kit, mul, rbox } from './_kit.mjs';

const U = 260; const cm = U / 100;

export function build() {
  const K = kit({ unit: U, gloss: { screen: 0.9 }, ramps: { ...RAMPS, plum: [[0, '#30081a'], [0.3, '#661436'], [0.55, '#a02456'], [0.8, '#c84a7a'], [1, '#f09ab4']], screen: [[0, '#04222a'], [0.35, '#0b4e58'], [0.65, '#27b3ab'], [0.85, '#8ff5e2'], [1, '#f2fff8']], white: [[0, '#c8b48c'], [1, '#fffdf0']], red: [[0, '#6a1410'], [0.6, '#e04a2c'], [1, '#ffb08a']] } });
  const V = (x, y, z) => [x * cm, y * cm, z * cm]; const q = (l) => l.map(([a, b, ...o]) => [a * cm, b * cm, ...o]); const N = [0, -1, 0]; const C = V(0, -1.75, 5.6);
  // ---- the case: a round head flowing into a waisted body, 3.6 cm thick
  const f = field(V(-6.5, -3, -5.8), V(6.5, 3, 12), 0.82);
  f.add(rbox([3.9 * cm, 1.55 * cm, 4.6 * cm], V(0, 0, -0.4), 1.2 * cm), 0); f.add(rbox([3.2 * cm, 1.4 * cm, 1.4 * cm], V(0, 0, -4), 1.1 * cm), 2.4);
  { const c = V(0, 0, 5.6); f.add({ d: (x, y, z) => { const a = Math.hypot(x - c[0], z - c[2]) - 4.5 * cm; const b = Math.abs(y) - 0.75 * cm; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - 0.95 * cm; }, lo: V(-5.6, -1.8, 0), hi: V(5.6, 1.8, 11.2) }, 3.2); }
  f.sub({ d: (x, y, z) => Math.max(Math.hypot(x - C[0], z - C[2]) - 3.95 * cm, y + 1.35 * cm), lo: V(-5, -4, 0.5), hi: V(5, -1.2, 10.7) }, 0.3);
  K.surface('case', f, { tris: 640, crease: 2, error: 0.02, paint: (p, n, { cav, ridge }) => ({ m: 'brass', s: 0.56 - 0.5 * cav + 0.36 * ridge + 0.1 * n[2] - 0.12 * n[0] + (n[1] > 0.6 ? -0.05 : 0) }) });
  // leather round the lower half, a stitched edge
  { const g = field(V(-6, -3, -6), V(6, 3, 1), 0.82); g.add({ d: (x, y, z) => f.at(x, y, z) - 0.32, lo: V(-6, -3, -6), hi: V(6, 3, 1) }, 0); g.and({ d: (_x, _y, z) => z - (-0.35 * cm) }, 0.35); g.and({ d: (x, y, z) => (y < 0 ? 0.6 * cm - Math.abs(x) + 2.35 * cm - 0 * z : -9) }, 0.3); K.surface('leather', g, { tris: 460, crease: 1.6, paint: (p, n, { cav, ridge }) => ({ m: 'plum', s: 0.54 - 0.45 * cav + 0.3 * ridge + 0.1 * n[2] + 0.05 * Math.sin(p[0] * 1.9) * Math.sin(p[2] * 1.7) }) }); }
  // ---- the glass: guard ring, dark dial, an inner ring of light, the scale
  K.lathe('ring', { at: C, axis: N, n: 26, m: 'brass', s: 0.62, sheen: 0.15, closed: true, prof: q([[3.7, -0.4, 0.35], [4.55, -0.3, 0.5], [4.6, 0.25, 0.75], [4.25, 0.62, 1], [3.85, 0.6, 0.8], [3.7, 0.2, 0.4]]) });
  K.lathe('dial', { at: C, axis: N, n: 24, m: 'glass', s: 0.25, prof: q([[3.75, 0.02, 0.1], [2.6, 0.06, 0.3], [0, 0.1, 0.5]]), paint: (_a, l) => 0.07 * (l[1] / cm) });
  K.lathe('light', { at: C, axis: N, n: 24, m: 'screen', s: 0.8, prof: [[3.72, 0.1, 0.7], [3.58, 0.24, 0.95], [3.42, 0.09, 0.7]].map(([a, b, s]) => [a * cm, b * cm, s, 'screen', 0.9]) });
  const marks = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832; const d = [Math.cos(a), 0, Math.sin(a)]; const big = i % 4 === 0; marks.push({ p: add(add(C, mul(d, (big ? 2.98 : 3.1) * cm)), V(0, -0.1, 0)), x: mul(d, (big ? 0.27 : 0.14) * cm), y: mul([-d[2], 0, d[0]], (big ? 0.075 : 0.045) * cm), n: N, m: 'glass', s: 0.98 }); } K.strokes('marks', marks, { m: 'glass' });
  K.joint('needle', add(C, V(0, -0.3, 0))); K.on('needle');
  { const a = 0.95; const d = [Math.cos(a), 0, Math.sin(a)]; const w = [-d[2], 0, d[0]]; const P = (l, k, h) => add(add(C, add(mul(d, l * cm), mul(w, k * cm))), V(0, -h, 0)); for (const [g, m] of [[1, 'red'], [-1, 'white']]) { const v = [P(0, 0.42, 0.3), P(0, -0.42, 0.3), P(g * 2.75, 0, 0.3), P(0, 0, 0.48)]; for (const [i, [x, y, z, s]] of [[0, 2, 3, 0.85], [2, 1, 3, 0.45]].entries()) K.mesh(`needle ${m}${i}`, [x, y, z].map((k) => ({ p: v[k], n: add(N, mul(w, i ? -0.5 : 0.5)), m, s, ao: 0.2, glow: 0.15 })), [0, 1, 2]); } }
  K.lathe('hub', { at: add(C, V(0, -0.28, 0)), axis: N, n: 10, m: 'brass', s: 0.8, prof: q([[0.5, 0, 0.5], [0.45, 0.2, 0.85], [0, 0.32, 1]]) }); K.on('body');
  // the dome over it cannot be seen through, so it is only its two gleams
  for (const [i, [a0, a1, r0, r1]] of [[1.75, 2.75, 2.35, 3.05], [2.9, 3.15, 2.5, 3.0]].entries()) { const v = []; const T = []; for (let j = 0; j <= 6; j++) { const t = j / 6; const a = a0 + (a1 - a0) * t; const w = Math.sin(Math.PI * t) ** 0.5; const m = (r0 + r1) / 2; for (const g of [-1, 1]) { const r = m + g * w * (r1 - r0) / 2; v.push({ p: add(C, V(Math.cos(a) * r, -0.62, Math.sin(a) * r)), n: N, m: 'glass', s: 0.9 + 0.1 * g, ao: 0, glow: 0.12 }); } } for (let j = 0; j < 6; j++) T.push(j * 2, j * 2 + 1, j * 2 + 3, j * 2, j * 2 + 3, j * 2 + 2); K.mesh(`gleam ${i}`, v, T, { ghost: true }); }
  // ---- the screen: a brass bezel, a lit face, three lines and a mark
  const S = V(0, -1.62, -1.9); const AX = [[1, 0, 0], [0, 0, 1], N];
  K.box('bezel', { at: S, half: [2.75 * cm, 1.95 * cm, 0.3 * cm], r: 0.22 * cm, basis: AX, m: 'brass', s: 0.58, edge: 0.26 });
  K.box('screen', { at: add(S, V(0, -0.24, 0)), half: [2.3 * cm, 1.5 * cm, 0.14 * cm], r: 0.12 * cm, basis: AX, m: 'screen', s: 0.3, edge: -0.12, skip: '-z', div: [3, 2, 1], paint: (p) => 0.1 * (p[1] / cm) / 1.5 });
  const ink = []; const on = (x, z, w, h, s) => ink.push({ p: add(S, V(x, -0.395, z)), x: [w * cm, 0, 0], y: [0, 0, h * cm], n: N, m: 'screen', s, glow: 1 });
  for (const [z, x0, ws] of [[0.85, -1.9, [0.5, 0.28, 0.4]], [0.2, -1.9, [0.32, 0.52]], [-0.45, -1.9, [0.2, 0.2]]]) { let x = x0; for (const w of ws) { on(x + w, z, w, 0.13, 0.82); x += w * 2 + 0.22; } }
  for (let i = 0; i < 9; i++) on(-1.8 + i * 0.27, -1.0, 0.08, 0.06 + 0.2 * Math.abs(Math.sin(i * 1.3)), 0.72); for (let i = 0; i < 6; i++) { const a = i * 1.047; on(1.45 + Math.cos(a) * 0.42, -0.25 + Math.sin(a) * 0.42, 0.13, 0.13, i === 1 ? 1 : 0.8); } K.strokes('register', ink, { m: 'screen', ao: 0 });
  for (const [i, x] of [-1.5, 1.5].entries()) K.lathe(`key ${i}`, { at: V(x, -1.55, -4.55), axis: N, n: 9, m: i ? 'red' : 'glass', s: 0.6, prof: q([[0.52, 0, 0.35], [0.5, 0.35, 0.65], [0.34, 0.52, 0.9], [0, 0.55, 0.8]]) });
  // ---- the back: a plate over the works, the Wardens' feather cut into it
  K.lathe('plate', { at: V(0, 1.98, 5.6), axis: [0, 1, 0], n: 20, m: 'brass', s: 0.6, sheen: 0.12, prof: q([[3.4, -0.6, 0.35], [3.4, 0.05, 0.75], [3.15, 0.16, 0.95], [2.95, 0.08, 0.5], [0, 0.12, 0.62]]) });
  { const cut = []; const line = (x0, z0, x1, z1, w) => { const dx = (x1 - x0) / 2; const dz = (z1 - z0) / 2; const l = Math.hypot(dx, dz); cut.push({ p: V((x0 + x1) / 2, 2.12, 5.6 + (z0 + z1) / 2), x: V(dx, 0, dz), y: V((-dz / l) * w, 0, (dx / l) * w), n: [0, 1, 0], m: 'brass', s: 0.08 }); }; line(-0.9, -2.0, 0.7, 2.0, 0.08); for (let i = 0; i < 6; i++) { const t = i / 6; const x = -0.55 + 1.15 * t; const z = -1.1 + 2.9 * t; const l = 1.25 * Math.sin(0.7 + t * 1.9); line(x, z, x - l * 0.55, z + l * 0.75, 0.07); line(x, z, x + l * 0.95, z + l * 0.32, 0.07); } K.strokes('feather', cut, { m: 'brass' }); }
  // ---- the crown and the ring on top, a screw on each cheek
  K.lathe('crown', { at: V(0, 0, 11.0), n: 14, m: 'brass', s: 0.62, prof: q([[0.6, 0, 0.4], [0.6, 0.35, 0.5], [1.15, 0.42, 0.55], [1.15, 1.25, 0.75], [0.85, 1.55, 0.95], [0, 1.6, 0.85]]), paint: (a, l) => (Math.hypot(l[0], l[1]) > 1.0 * cm && l[2] > 0.4 * cm ? 0.16 * Math.cos(a * 14) : 0) });
  for (const g of [-1, 1]) K.lathe(`cheek ${g}`, { at: V(g * 5.25, 0, 5.6), axis: [g, 0, 0], n: 9, m: 'brass', s: 0.65, prof: q([[0.75, 0, 0.45], [0.75, 0.3, 0.8], [0.4, 0.45, 0.95], [0, 0.45, 0.7]]) });
  const ring = []; for (let i = 0; i <= 12; i++) { const a = (i / 11) * 6.2832; ring.push(V(3.9 + Math.cos(a) * 0.75, 0, 9.75 + Math.sin(a) * 0.75)); } K.tube('lanyard', ring, { r: 0.17 * cm, seg: 13, sides: 5, m: 'brass', s: 0.66, caps: false });
  return K.finish({ aoGain: 0.5 });
}

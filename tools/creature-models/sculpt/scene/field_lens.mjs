// The Assessors' field lens, the size of a hand mirror: a flattened glass in a brass ring with its scale, a leather-wound handle, and the strap that
// goes round the wrist. Upright, the glass facing the front; the origin is the middle of the handle, where the hand holds it. The strap
// is the joint `strap` (it swings from the pommel).
import { RAMPS, add, kit, mul, unit } from './_kit.mjs';

const U = 190; const cm = U / 100;

export function build() {
  const K = kit({ unit: U, ramps: { ...RAMPS, rim: [[0, '#2a8ea0'], [0.6, '#8ff0ea'], [1, '#f0fffa']] }, gloss: { rim: 1 } }); const q = (l) => l.map(([a, b, ...o]) => [a * cm, b * cm, ...o]); const V = (x, y, z) => [x * cm, y * cm, z * cm];
  const c = V(0, 0, 13.4); const N = [0, -1, 0];
  // ---- the head: a deep brass ring, a bead of light in it, the glass a shallow dome with two gleams
  K.lathe('ring', { at: c, axis: N, n: 26, m: 'brass', s: 0.6, sheen: 0.14, closed: true, prof: q([[6.4, -1.0, 0.3], [7.4, -0.95, 0.45], [7.75, -0.4, 0.62], [7.75, 0.35, 0.78], [7.3, 0.85, 0.98], [6.75, 0.85, 0.78], [6.5, 0.45, 0.42]]) });
  K.lathe('bead', { at: c, axis: N, n: 26, m: 'rim', s: 0.7, prof: q([[6.6, 0.42, 0.55, 'rim', 0.8], [6.35, 0.6, 0.95, 'rim', 1], [6.1, 0.4, 0.5, 'rim', 0.7]]) });
  const tone = (x, z) => 0.36 + 0.24 * z - 0.16 * (x * x + z * z) ** 2; const at = (x, z, up) => add(c, V(x * 6.2, -(0.4 + 0.75 * (1 - x * x - z * z) + up), z * 6.2)); const R = [0, 0.4, 0.72, 1];
  { const v = []; const T = []; const n = 24; for (const k of R) for (let j = 0; j <= n; j++) { const a = (j / n) * 6.2832; const x = k * Math.cos(a); const z = k * Math.sin(a); v.push({ p: at(x, z, 0), n: [x * 0.4, -1, z * 0.4], m: 'glass', s: tone(x, z), ao: 0.2 }); } for (let i = 0; i < 3; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; const b = a + n + 1; if (i) T.push(a, b, a + 1); T.push(a + 1, b, b + 1); } K.mesh('glass', v, T); }
  for (const [i, [w0, w1, s]] of [[0.2, 0.46, 0.26], [0.55, 0.63, 0.2]].entries()) { const v = []; const T = []; for (let j = 0; j <= 6; j++) for (const w of [w0, w1]) { const l = Math.sqrt(0.96 - w * w) * (j / 3 - 1); const x = 0.77 * w - 0.638 * l; const z = 0.638 * w + 0.77 * l; v.push({ p: at(x, z, 0.03), n: [x * 0.4, -1, z * 0.4], m: 'glass', s: tone(x, z) + s, ao: 0.1 }); } for (let j = 0; j < 6; j++) { const a = j * 2; T.push(a, a + 1, a + 3, a, a + 3, a + 2); } K.mesh(`gleam ${i}`, v, T, { ghost: true }); }
  K.lathe('back', { at: c, axis: [0, 1, 0], n: 20, m: 'brass', s: 0.5, sheen: 0.1, prof: q([[6.6, 0.9, 0.42], [5.4, 1.15, 0.7], [5.1, 1.0, 0.4], [2.2, 1.25, 0.6], [1.9, 1.5, 0.85], [0, 1.6, 0.8]]) });
  const tick = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832; const d = [Math.cos(a), 0, Math.sin(a)]; const big = i % 6 === 0; tick.push({ p: add(add(c, mul(d, 7.02 * cm)), V(0, -0.875, 0)), x: mul(d, (big ? 0.2 : 0.12) * cm), y: mul([-d[2], 0, d[0]], (big ? 0.1 : 0.05) * cm), n: N, m: 'brass', s: 0.06 }); } K.strokes('scale', tick, { m: 'brass' });
  for (const a of [0.35, 2.79, 1.571]) { const d = [Math.cos(a), 0, Math.sin(a)]; K.lathe(`screw ${a}`, { at: add(c, mul(d, 7.5 * cm)), axis: d, n: 8, m: 'brass', s: 0.65, prof: q([[0.55, 0, 0.45], [0.55, 0.7, 0.8], [0.35, 0.95, 0.95], [0, 0.95, 0.8]]) }); }
  // ---- the handle: a collar, leather wound in a spiral, a pommel with an eye
  K.lathe('collar', { at: V(0, 0, 4.6), n: 12, m: 'brass', s: 0.6, sheen: 0.14, prof: q([[1.0, 0, 0.4], [1.35, 0.15, 0.7], [1.35, 0.7, 0.8], [0.95, 0.95, 0.5], [0.85, 1.6, 0.55], [1.25, 2.1, 0.8], [0.9, 2.6, 0.6]]) });
  const turn = (t, a) => { const x = t * 7 + a / 6.2832; return x - Math.floor(x); };
  K.tube('grip', [V(0, 0, -4.7), V(0, 0, -2), V(0, 0, 1.6), V(0, 0, 4.8)], { r: (t) => (1.12 + 0.16 * Math.sin(t * 3.14)) * cm, seg: 16, sides: 8, m: 'leather', s: 0.55, caps: false, bump: (t, a) => 0.07 * Math.sin(turn(t, a) * 3.14), paint: ({ t, a }) => 0.3 * Math.sin(turn(t, a) * 3.14) - 0.2 });
  K.lathe('pommel', { at: V(0, 0, -6.1), n: 12, m: 'brass', s: 0.6, sheen: 0.14, prof: q([[0, 0, 0.35], [0.8, 0.1, 0.45], [1.45, 0.7, 0.7], [1.35, 1.2, 0.85], [1.0, 1.45, 0.6]]) });
  const eye = []; for (let i = 0; i <= 12; i++) { const a = (i / 11) * 6.2832; eye.push(V(Math.cos(a) * 0.75, 0, -6.7 + Math.sin(a) * 0.75)); } K.tube('eye', eye, { r: 0.2 * cm, seg: 11, sides: 4, m: 'brass', s: 0.66, caps: false });
  // ---- the strap: a flat leather loop wide enough for a sleeve, a buckle, a loose end
  K.joint('strap', V(0, 0, -7.1)); K.on('strap');
  const loop = []; for (let i = 0; i <= 14; i++) { const a = (i / 13) * 6.2832 + Math.PI / 2; const y = Math.sin(a); loop.push(V(Math.cos(a) * 4.5 * (1 - 0.32 * y) + 0.5 * (1 - y), 0.6 * Math.sin(a * 2) + 0.5 * (1 - y), -13.1 + y * 6.0)); }
  const edge = ({ side }) => (Math.abs(side) > 0.6 ? 0.14 : -0.06);
  K.tube('strap', loop, { r: 0.85 * cm, flat: 0.2, round: 0.6, seg: 20, sides: 6, m: 'leather', s: 0.56, caps: false, up: (_t, tan) => unit([tan[2], 0, -tan[0]]), paint: edge });
  const bu = V(3.9, 0.55, -16.4); const bx = unit([-0.8, 0, -0.6]); const bz = unit([0.6, 0, -0.8]);
  for (const g of [-1, 1]) { K.box(`buckle ${g}`, { at: add(bu, add(mul(bx, g * 0.95 * cm), mul(bz, 0.3 * cm))), half: [0.18 * cm, 1.2 * cm, 0.22 * cm], r: 0.08 * cm, basis: [bx, [0, 1, 0], bz], m: 'brass', s: 0.66 }); K.box(`buckle bar ${g}`, { at: add(bu, add([0, g * 1.08 * cm, 0], mul(bz, 0.3 * cm))), half: [1.05 * cm, 0.18 * cm, 0.22 * cm], r: 0.08 * cm, basis: [bx, [0, 1, 0], bz], m: 'brass', s: 0.66 }); }
  K.tube('tongue', [add(bu, mul(bz, 0.4 * cm)), add(bu, add(mul(bx, 1.8 * cm), mul(bz, 0.7 * cm))), add(bu, add(mul(bx, 3.6 * cm), mul(bz, 0.95 * cm)))], { r: (t) => 0.8 * cm * (t > 0.95 ? 0.5 : 1), flat: 0.2, round: 0.6, seg: 5, sides: 6, m: 'leather', s: 0.64, up: () => bz, paint: edge });
  return K.finish({ aoGain: 0.5 });
}

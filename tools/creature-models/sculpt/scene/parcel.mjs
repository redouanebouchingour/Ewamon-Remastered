// A small parcel: a box in brown paper with string round it both ways and a bow, a letter under the string with a wax seal. Origin at the middle
// of its underside.
import { RAMPS, add, cross, frame, inFrame, kit, mul, sub, unit } from './_kit.mjs';

const U = 170; const cm = U / 100; const A = [11, 8, 5.5];                      // half length, half depth, half height (cm)

export function build() {
  const K = kit({ unit: U, ramps: { ...RAMPS, kraft: [[0, '#4e2c14'], [0.3, '#8e5a2c'], [0.58, '#c48a4c'], [0.82, '#e6b87a'], [1, '#fadfae']], string: [[0, '#5a4630'], [0.45, '#c0a476'], [1, '#fff2d0']], seal: [[0, '#4a0a14'], [0.4, '#a81c28'], [0.75, '#dc4640'], [1, '#ffa694']] } });
  const V = (x, y, z) => [x * cm, y * cm, z * cm]; const mid = V(0, 0, A[2]);
  // ---- the box in its paper: soft corners, the paper drawn in under the string, folds at the ends
  const pinch = (x, y) => 0.4 * Math.exp(-(x * x) * 0.9) + 0.4 * Math.exp(-(y * y) * 0.9);
  const bend = (p) => { const [x, y, z] = p.map((c) => c / cm); const k = 0.16 * Math.sin(x * 0.9 + y * 0.5) * Math.sin(z * 0.8 + 1) + 0.1 * Math.sin(y * 1.3 + z); const near = (c, h) => Math.max(0, 1 - Math.abs(Math.abs(c) - h) / 0.6); return [(x - Math.sign(x) * (pinch(9, y) * near(x, A[0]) - k * near(x, A[0]))) * cm, (y - Math.sign(y) * (pinch(x, 9) * near(y, A[1]) - k * near(y, A[1]))) * cm, (z - Math.sign(z) * (pinch(x, y) * near(z, A[2]) - k * near(z, A[2]))) * cm]; };
  K.box('box', { at: mid, half: A.map((h) => h * cm), r: 0.75 * cm, m: 'kraft', s: 0.56, edge: 0.18, div: [8, 6, 3], shape: bend, paint: (p, n) => { const [x, y, z] = p.map((c) => c / cm); return 0.07 * Math.sin(x * 1.1 + z) * Math.sin(y * 0.9 + z * 1.4) - 0.2 * pinch(Math.abs(n[0]) > 0.7 ? 9 : x, Math.abs(n[1]) > 0.7 ? 9 : y); } });
  for (const g of [1, -1]) for (const h of [1, -1]) { const x = g * (A[0] + 0.05); const P = (y, z, o = 0) => V(x + g * o, y * h, z + A[2]); const v = [P(7.6, 4.9, 0.02), P(7.6, -4.9, 0.02), P(0.7, 0.2, 0.22), P(7.5, 4.4, 0.02), P(7.5, -4.4, 0.02), P(1.3, 0.2, 0.28)].map((p, i) => ({ p, n: [g, 0, 0.1], m: 'kraft', s: i < 3 ? 0.24 : 0.6 + 0.12 * (i === 5 ? 1 : 0) + 0.05 * h })); K.mesh(`fold ${g}${h}`, v, [0, 1, 2, 3, 4, 5]); }
  // ---- the string
  const cord = { r: 0.24 * cm, sides: 5, m: 'string', s: 0.6, caps: false, paint: ({ t, a }) => 0.18 * Math.sin(a * 2 + t * 130) }; const o = 0.12;
  const loop = (a, b) => { const c = []; for (const [x, z] of [[0, 1], [0.6, 1], [0.93, 1], [1, 0.86], [1, 0], [1, -0.86], [0.93, -1], [0, -1], [-0.93, -1], [-1, -0.86], [-1, 0], [-1, 0.86], [-0.93, 1], [-0.6, 1], [0, 1]]) c.push([x * (a - 0.18 + o), z * (b - 0.3 + o)]); return c; };
  K.tube('string x', loop(A[0], A[2]).map(([x, z]) => V(x, 0, z + A[2])), { ...cord, seg: 36, up: (_t, tan) => cross([0, 1, 0], tan) }); K.tube('string y', loop(A[1], A[2]).map(([y, z]) => V(0, y, z + A[2])), { ...cord, seg: 32, up: (_t, tan) => cross([1, 0, 0], tan) });
  const top = A[2] * 2; K.ball('knot', { at: V(0, 0, top + 0.15), r: [0.62 * cm, 0.55 * cm, 0.45 * cm], seg: 8, rings: 5, m: 'string', s: 0.6, paint: (c) => 0.2 * Math.sin(c[0] * 6 + c[1] * 4) });
  for (const [i, a] of [0.5, 2.5].entries()) { const d = [Math.cos(a), Math.sin(a)]; const w = [-d[1], d[0]]; const P = (l, k, z) => V(d[0] * l + w[0] * k, d[1] * l + w[1] * k, top + z); K.tube(`bow ${i}`, [P(0, 0, 0.3), P(1.6, 0.9, 1.3), P(3.6, 1.0, 1.0), P(4.1, 0, 0.45), P(3.3, -0.9, 0.35), P(1.4, -0.6, 0.6), P(0, 0, 0.3)], { ...cord, seg: 16 }); }
  for (const [i, a] of [-0.6, 3.9].entries()) { const d = [Math.cos(a), Math.sin(a)]; K.tube(`end ${i}`, [V(0, 0, top + 0.3), V(d[0] * 1.6, d[1] * 1.6, top + 0.5), V(d[0] * 3.4 + 0.4, d[1] * 3.2, top + 0.12)], { ...cord, seg: 7, caps: true }); }
  // ---- the letter, tucked under the string at the front corner: an envelope, its flap, the seal, an address nobody can read
  const E = frame([0.02, -0.03, 1], [0.93, 0.36, 0]); const L = V(-4.3, -1.9, top - 0.02); const at = (x, y, z = 0) => inFrame(L, E, [x * cm, y * cm, z * cm]);
  K.sheet('letter', { nu: 6, nv: 4, thick: 0.1 * cm, m: 'paper', s: 0.88, f: (u, v) => { const x = (u - 0.5) * 9.4; const y = (v - 0.5) * 6.2; const q = Math.hypot(x - 4.6, y - 0.9); return at(x, y, 0.2 + 0.035 * (x * x * 0.4 + y * y * 0.35) - 0.35 * Math.exp(-q * q * 0.06)); }, paint: (u, v) => -0.2 * Math.max(0, Math.abs(u - 0.5) * 2 - 0.85) * 4 - 0.12 * Math.max(0, Math.abs(v - 0.5) * 2 - 0.85) * 4 });
  const h = (x, y) => 0.2 + 0.035 * (x * x * 0.4 + y * y * 0.35) - 0.35 * Math.exp(-((x - 4.6) ** 2 + (y - 0.9) ** 2) * 0.06) + 0.05; const list = [];
  const line = (x0, y0, x1, y1, w, m, s, z = 0) => { const a = at(x0, y0, h(x0, y0) + z); const b = at(x1, y1, h(x1, y1) + z); const d = sub(b, a); list.push({ p: mul(add(a, b), 0.5), x: mul(d, 0.52), y: mul(unit(cross(E[2], d)), w * cm), n: E[2], m, s }); };
  for (const g of [-1, 1]) for (let i = 0; i < 4; i++) line(g * 4.6 * (1 - i / 4), 3.0 - 2.8 * (i / 4), g * 4.6 * (1 - (i + 1) / 4), 3.0 - 2.8 * ((i + 1) / 4), 0.055, 'paper', 0.12);
  for (const [y, x0, x1] of [[-1.5, -3.2, 1.0], [-2.2, -3.2, -0.4]]) for (let x = x0; x < x1; x += 0.62) line(x, y, x + 0.42, y + 0.05 * Math.sin(x * 9), 0.075, 'ink', 0.25);
  K.strokes('letter lines', list, { m: 'ink', ao: 0.1 });
  K.lathe('seal', { at: at(0, 0.2, h(0, 0.2) - 0.02), axis: E[2], n: 14, m: 'seal', s: 0.55, prof: [[1.05, 0, 0.35], [1.0, 0.2, 0.7], [0.75, 0.3, 0.9], [0.66, 0.2, 0.45], [0, 0.22, 0.6]].map(([a, b, s]) => [a * cm, b * cm, s]), paint: (a, l) => (Math.hypot(l[0], l[1]) > 0.7 * cm ? 0.1 * Math.sin(a * 3 + 1) : 0) });
  return K.finish({ aoGain: 0.5 });
}

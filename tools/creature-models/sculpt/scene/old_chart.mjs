// Maren's grandfather's chart: Saltmourn's coast before the harbour. Lies flat (its middle on the origin, its lower edge to the front), 1.3 m wide,
// both ends still wanting to roll up, held down by a stone, a shell-white weight and a brass divider. A coast with a mudflat where the harbour
// is today, a tide race, rhumb lines, a compass rose, soundings as dots. No writing.
import { RAMPS, add, cross, kit, mul, rng, sub, unit } from './_kit.mjs';

const U = 46; const W = 1.24; const H = 0.84;

export function build() {
  const K = kit({ unit: U, ramps: { ...RAMPS, chart: [[0, '#6e4a26'], [0.35, '#b88a52'], [0.68, '#e6c68c'], [1, '#fbeac0']], sea: [[0, '#3c6e74'], [0.5, '#7fae9e'], [1, '#c4d6b0']], land: [[0, '#6e5a22'], [0.5, '#a88c3e'], [1, '#d8c070']], mud: [[0, '#7a5230'], [1, '#c89a62']], line: [[0, '#3a2016'], [0.6, '#7a4c30'], [1, '#b08058']], red: [[0, '#6c1a12'], [0.6, '#b83c26'], [1, '#e88a68']], stone: [[0, '#3a3a44'], [0.5, '#84828a'], [1, '#d4cec2']] } }); const R = rng(8); const r = (a, b) => a + (b - a) * R();
  // ---- the sheet: arc length along x, the ends rolling up and in
  const flat = W / 2 - 0.13;
  const shape = (x, y) => {                                                        // metres on the paper -> metres in the world
    const a = Math.abs(x) - flat; const wave = 0.004 + 0.004 * Math.sin(x * 9 + y * 5) + 0.012 * Math.max(0, Math.abs(y) / (H / 2) - 0.72) ** 2 * 10 * (0.6 + 0.4 * Math.sin(x * 6));
    if (a <= 0) return [x, y, wave];
    const q = 0.036 + 0.006 * Math.sin(y * 7 + (x > 0 ? 0 : 2)); const th = Math.min(4.3, a / q) ; const rr = q * (1 - 0.05 * th); return [Math.sign(x) * (flat + rr * Math.sin(th)), y, wave + rr * (1 - Math.cos(th))];
  };
  const P = (x, y, up = 0) => { const e = 0.004; const p = shape(x, y); const n = unit(cross(sub(shape(x + e, y), shape(x - e, y)), sub(shape(x, y + e), shape(x, y - e)))); return { p: add(p, mul(n, up)).map((c) => c * U), n }; };
  const xs = []; for (let i = 0; i <= 9; i++) xs.push(-W / 2 + 0.13 * (i / 9)); for (let i = 1; i < 12; i++) xs.push(-flat + (2 * flat * i) / 12); for (let i = 0; i <= 9; i++) xs.push(flat + 0.13 * (i / 9));
  const tear = (x, y) => 0.006 * Math.sin(x * 31) + 0.004 * Math.sin(x * 73 + 1) + (Math.abs(x - 0.31) < 0.05 && y > 0 ? -0.05 * (1 - Math.abs(x - 0.31) / 0.05) : 0);
  const age = (x, y) => 0.84 - 0.5 * Math.max(0, Math.abs(y) / (H / 2) - 0.86) * 4 - 0.3 * Math.max(0, Math.abs(x) - flat) / 0.13 + 0.05 * Math.sin(x * 9 + 1) * Math.sin(y * 11) - 0.1 * Math.exp(-(Math.abs(Math.abs(x) - 0.2)) * 70) - 0.09 * Math.exp(-Math.abs(y + 0.01) * 70) - 0.18 * Math.exp(-(((Math.hypot(x + 0.33, y + 0.24) - 0.055) / 0.007) ** 2));
  K.sheet('paper', { nu: 1, nv: 8, us: xs.map((x) => x / W + 0.5), thick: 0.12, m: 'chart', f: (u, v) => { const x = (u - 0.5) * W; const y0 = (v - 0.5) * H; return P(x, y0 + tear(x, y0) * Math.max(0, Math.abs(y0) / (H / 2) - 0.8) * 5).p; }, paint: (u, v, g) => age((u - 0.5) * W, (v - 0.5) * H) - 0.8 - (g < 0 ? 0.1 : 0) });
  // ---- what is drawn on it
  const X = 0.44; const Y = 0.345; const list = [];
  const seg = (x0, y0, x1, y1, w, m, s, up = 0.0032) => { const a = P(x0, y0, up); const b = P(x1, y1, up); const d = sub(b.p, a.p); list.push({ p: mul(add(a.p, b.p), 0.5), x: mul(d, 0.52), y: mul(unit(cross(a.n, d)), w * U), n: a.n, m, s }); };
  const run = (x0, y0, x1, y1, w, m, s, n, up) => { for (let i = 0; i < n; i++) seg(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n, y0 + ((y1 - y0) * (i + 1)) / n, w, m, s, up); };
  // the coast, west to east: a headland, the wide shallow bay (today's harbour), a spit
  const coast = (x) => 0.08 + 0.1 * Math.sin(x * 5.2 + 2.6) + 0.035 * Math.sin(x * 14 + 1) + 0.014 * Math.sin(x * 33) + 0.13 * Math.exp(-(((x + 0.02) / 0.13) ** 2)) - 0.1 * Math.exp(-(((x - 0.3) / 0.05) ** 2));
  const area = (name, lo, hi, m, s, up, from = -X, to = X, n = 44) => { const v = []; const T = []; for (let i = 0; i <= n; i++) { const x = from + ((to - from) * i) / n; const a = lo(x); const b = hi(x); for (let j = 0; j <= 3; j++) { const y = a + ((b - a) * j) / 3; const q = P(x, y, up); v.push({ ...q, m, s: s + (j === 0 ? 0.14 : 0) + 0.06 * Math.sin(x * 21 + y * 17), ao: 0.3 }); } } for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j; T.push(a, a + 4, a + 5, a, a + 5, a + 1); } K.mesh(name, v, T, { ghost: true }); };
  area('sea', () => -Y, coast, 'sea', 0.5, 0.0016); area('land', coast, () => Y, 'land', 0.5, 0.0016);
  area('mud', (x) => coast(x) - 0.13 * Math.max(0, 1 - (x / 0.2) ** 2) ** 0.7, (x) => coast(x), 'mud', 0.62, 0.0022, -0.198, 0.198, 20);
  for (let i = 0; i < 40; i++) { const f = (k) => -X + (2 * X * k) / 40; seg(f(i), coast(f(i)), f(i + 1), coast(f(i + 1)), 0.0028, 'line', 0.12, 0.0036); }
  for (let i = 0; i < 26; i++) { const x = r(-0.17, 0.17); const y = coast(x) - r(0.012, 0.12) * Math.max(0, 1 - (x / 0.2) ** 2) ** 0.7; seg(x - 0.004, y, x + 0.004, y, 0.002, 'line', 0.3); }
  for (let i = 0; i < 46; i++) { const x = r(-X + 0.02, X - 0.02); const y = r(-Y + 0.03, coast(x) - 0.05); if (Math.abs(x) < 0.2 && y > coast(x) - 0.15) continue; seg(x - 0.0024, y, x + 0.0024, y, 0.0022, 'line', 0.4); }      // soundings
  for (let k = 0; k < 4; k++) for (let i = 0; i < 7; i++) { const x = 0.25 + i * 0.022; const y = -0.1 - k * 0.022; seg(x, y + 0.006 * Math.sin(i * 1.5 + k), x + 0.022, y + 0.006 * Math.sin((i + 1) * 1.5 + k), 0.0016, 'line', 0.3); }                              // the tide race
  const C = [-0.27, -0.17];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.05; const d = [Math.cos(a), Math.sin(a)]; let l = 0.09; while (l < 1 && Math.abs(C[0] + d[0] * l) < X && Math.abs(C[1] + d[1] * l) < Y) l += 0.02; run(C[0] + d[0] * 0.09, C[1] + d[1] * 0.09, C[0] + d[0] * (l - 0.02), C[1] + d[1] * (l - 0.02), 0.0008, 'line', 0.62, 4); }                      // rhumb lines
  for (const [a, b, c, d] of [[-X, -Y, X, -Y], [X, -Y, X, Y], [X, Y, -X, Y], [-X, Y, -X, -Y]]) { run(a, b, c, d, 0.0024, 'line', 0.2, 12, 0.0034); run(a * 1.022, b * 1.028, c * 1.022, d * 1.028, 0.001, 'line', 0.35, 12, 0.0034); }
  K.strokes('drawing', list, { m: 'line', ao: 0.1 });
  { const v = []; const T = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832 + Math.PI / 2; const big = i % 4 === 0; const l = big ? 0.082 : i % 2 === 0 ? 0.05 : 0.026; const q = (b, k) => P(C[0] + Math.cos(b) * k, C[1] + Math.sin(b) * k, 0.0042); if (i % 2 && l < 0.03) { continue; } for (const g of [-1, 1]) { const b = v.length; const m = i === 0 ? 'red' : 'line'; const s = g > 0 ? 0.1 : i === 0 ? 0.6 : 0.95; v.push({ ...q(a, 0), m, s, ao: 0 }, { ...q(a, l), m, s, ao: 0 }, { ...q(a + g * 0.3927, l * 0.27), m, s, ao: 0 }); T.push(b, b + 1, b + 2); } } K.mesh('rose', v, T, { ghost: true }); }
  // ---- what keeps it open
  const on = (x, y, z) => add(P(x, y).p, [0, 0, z * U]);
  K.ball('stone', { at: on(-0.42, 0.27, 0.016), r: [0.055 * U, 0.042 * U, 0.03 * U], fwd: [0.8, 0.5, 0], seg: 12, rings: 7, m: 'stone', s: 0.58, paint: (c) => 0.26 * c[2] + (Math.abs(c[0] * 0.8 + c[2] * 0.4 - 0.1) < 0.12 ? 0.26 : 0) });
  K.lathe('weight', { at: on(0.42, 0.28, 0), n: 16, m: 'brass', s: 0.6, sheen: 0.14, prof: [[0.036, 0, 0.35], [0.038, 0.012, 0.65], [0.03, 0.02, 0.85], [0.014, 0.024, 0.45], [0.011, 0.036, 0.55], [0.018, 0.046, 0.85], [0.012, 0.056, 0.95], [0, 0.058, 0.9]].map(([a, b, s]) => [a * U, b * U, s]) });
  const hinge = on(0.36, -0.12, 0.012); for (const [i, [x, y]] of [[0.17, -0.24], [0.2, -0.13]].entries()) K.tube(`divider ${i}`, [hinge, add(mul(add(hinge, on(x, y, 0.004)), 0.5), [0, 0, 0.12]), on(x, y, 0.004)], { r: (t) => 0.0062 * U * (1 - 0.75 * t), seg: 5, sides: 5, m: i ? 'brass' : 'brass', s: 0.62 }); K.ball('hinge', { at: hinge, r: [0.013 * U, 0.013 * U, 0.01 * U], seg: 9, rings: 5, m: 'brass', s: 0.7, paint: (c) => 0.25 * c[2] });
  return K.finish({ aoGain: 0.45, lift: 0.08 });
}

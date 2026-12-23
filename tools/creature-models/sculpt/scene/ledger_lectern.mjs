// The Provision's ledger, open on its lectern. The reader stands at the front (+Z of the GLB) and the desk leans towards them. A book as
// wide as a table: leather boards with brass corners, two thick blocks of paper that arch into the gutter, ruled columns (every draw beside its
// purchase), a red ribbon over the edge. The right-hand page is the joint `page`: its origin is the middle of the page, +Y straight up out of the
// paper and +Z down the page, so a token put there lies on the lines.
import { RAMPS, add, inFrame, kit, lean, mix, mul, rng, sub, unit } from './_kit.mjs';

const U = 32;
const ramps = {
  ...RAMPS,
  ribbon: [[0, '#4a0812'], [0.4, '#a01a2a'], [0.75, '#dc3c44'], [1, '#ff9a90']],
  rule: [[0, '#8a2c2c'], [1, '#d87a68']],
  blue: [[0, '#4a6a8a'], [1, '#9ab8c8']],
  edge: [[0, '#6a4526'], [0.45, '#b98c58'], [1, '#f0d6a2']],
};
const TILT = 24;                                  // degrees the desk leans to the reader
const W = 0.47; const H = 0.31;                    // half width of the open book, half height of a page (m)

export function build() {
  const K = kit({ unit: U, ramps }); const R = rng(9); const r = (a, b) => a + (b - a) * R(); const V = (x, y, z) => [x * U, y * U, z * U];
  const grain = (k, a = 0) => (p) => 0.07 * Math.sin(p[a] * 1.3 + p[(a + 1) % 3] * 2.1 + k) + 0.05 * Math.sin(p[(a + 1) % 3] * 4.3 + k * 2);
  // ---- the lectern: a crossed foot, a turned post with iron bands, brackets, a thick desk with a lip
  for (const [i, q] of [[1, 0, 0], [0, 1, 0]].entries()) K.box(`foot ${i}`, { at: V(0, 0, 0.055 + 0.004 * i), half: [0.33 * U, 0.075 * U, 0.05 * U], r: 0.35, basis: [q, i ? [-1, 0, 0] : [0, 1, 0], [0, 0, 1]], m: 'oak', s: 0.46, edge: 0.2, div: [6, 1, 1], shape: (p) => [p[0], p[1] * (1 - 0.18 * Math.abs(p[0]) / (0.33 * U)), p[2] - (p[2] > 0 ? 0.045 * U * Math.max(0, Math.abs(p[0]) / (0.33 * U) - 0.35) : 0)], paint: grain(i) });
  for (const [i, [x, y]] of [[0.29, 0], [-0.29, 0], [0, 0.29], [0, -0.29]].entries()) K.lathe(`bun ${i}`, { at: V(x, y, -0.012), n: 8, m: 'oak', s: 0.36, prof: [[1.6, 0], [2.1, 0.5], [1.9, 0.9]] });
  K.lathe('post', { at: V(0, 0, 0.1), n: 12, m: 'oak', s: 0.56, paint: (a, l) => 0.07 * Math.sin(a * 3 + l[2] * 0.12) + 0.05 * Math.sin(a * 7 + 1), prof: [[4.6, 0, 0.4], [4.6, 0.9, 0.66], [3.5, 1.5, 0.45], [2.8, 3.4, 0.55], [3.5, 9, 0.62], [3.1, 14, 0.58], [2.3, 19, 0.5], [2.6, 20, 0.72], [3.7, 21, 0.75], [3.7, 22, 0.5], [2.7, 22.8, 0.45], [3.4, 26, 0.5]].map(([a, b, s]) => [a, b, s]) });
  for (const [i, [z, q]] of [[0.285, 2.95], [0.52, 2.85]].entries()) K.lathe(`band ${i}`, { at: V(0, 0, z), n: 12, m: 'iron', s: 0.55, sheen: 0.12, closed: true, prof: [[q, 0, 0.4], [q + 0.42, 0.12, 0.6], [q + 0.42, 1.2, 0.8], [q, 1.35, 0.7]] });
  const B = lean(TILT); const C = V(0, 0.01, 0.97); const D = (x, y, z) => inFrame(C, B, [x * U, y * U, z * U]);           // the desk's top: x across, y up the page, z out of it
  for (const g of [1, -1]) K.box(`bracket ${g}`, { at: V(g * 0.17, 0, 0.83), half: [0.15 * U, 0.6, 0.85], r: 0.25, basis: [unit([0.8 * g, 0, 0.6]), [0, 1, 0], unit([-0.6 * g, 0, 0.8])].map((q, i) => (i === 0 && g < 0 ? q : q)), m: 'oak', s: 0.4, paint: grain(3) });
  K.box('desk', { at: D(0, 0, -0.03), half: [0.52 * U, 0.35 * U, 0.03 * U], r: 0.4, basis: B, m: 'oak', s: 0.5, edge: 0.22, div: [8, 5, 1], paint: grain(1) });
  K.box('desk under', { at: D(0, 0, -0.085), half: [0.3 * U, 0.2 * U, 0.028 * U], r: 0.3, basis: B, m: 'oak', s: 0.36, paint: grain(5) });
  K.box('lip', { at: D(0, -0.352, 0.012), half: [0.53 * U, 0.022 * U, 0.05 * U], r: 0.3, basis: B, m: 'oak', s: 0.62, edge: 0.2, div: [6, 1, 1], paint: grain(2) });
  for (const x of [-1, 1]) K.box(`desk shoe ${x}`, { at: D(x * 0.512, 0.3, -0.03), half: [0.55, 1.7, 1.2], r: 0.2, basis: B, m: 'brass', s: 0.52 });

  // ---- the book: boards, then two blocks whose tops arch from the fore edge into the gutter
  for (const g of [1, -1]) {
    K.box(`board ${g}`, { at: D(g * W * 0.52, 0.004, 0.012), half: [W * 0.53 * U, (H + 0.022) * U, 0.011 * U], r: 0.14, basis: B, m: 'leather', s: 0.5, edge: 0.24 });
    for (const y of [1, -1]) K.box(`corner ${g}${y}`, { at: D(g * (W * 1.05 - 0.035), y * (H + 0.022 - 0.03), 0.012), half: [0.046 * U, 0.042 * U, 0.0155 * U], r: 0.12, basis: B, m: 'brass', s: 0.62 });
  }
  const top = (u) => 0.052 + 0.066 * Math.sin(Math.PI * Math.min(1, 0.1 + u * 0.78)) ** 0.8 * (1 - 0.32 * u) - 0.045 * Math.exp(-u * 16);     // metres above the desk; u 0 gutter .. 1 fore edge
  const P = (g, u, y, up = 0) => D(g * u * W, y, top(u) + up);
  const us = [0, 0.03, 0.08, 0.16, 0.28, 0.42, 0.56, 0.7, 0.84, 0.94, 1];
  const age = (u, y) => 0.8 - 0.34 * Math.exp(-u * 14) - 0.14 * Math.max(0, Math.abs(y) / H - 0.8) * 5 - 0.12 * Math.max(0, u - 0.9) * 10 + 0.05 * Math.sin(u * 9 + y * 13) * Math.sin(y * 21);
  /** One page: its top sheet (`g` 1 the right one), lying `up` metres over the block. */
  const leaf = (name, g, up, s = 0) => K.sheet(name, { nu: 10, nv: 6, us, thick: 0, m: 'paper', f: g > 0 ? (u, w) => P(1, u, (w * 2 - 1) * H, up) : (u, w) => P(-1, u, (1 - w * 2) * H, up), paint: (u, w) => age(u, (w * 2 - 1) * H) - 0.8 + s });
  for (const g of [1, -1]) {                                                       // the block's three outer sides, drawn as a stack of sheets
    const v = []; const T = []; const ring = [...us.map((u) => [u, -1]), ...us.slice().reverse().map((u) => [u, 1])]; const lines = 6;
    for (const [i, [u, y]] of ring.entries()) for (let k = 0; k <= lines; k++) for (const e of [0, 1]) { if ((k === 0 && e === 0) || (k === lines && e === 1)) continue; const h = mix(0.022, top(u), k / lines); const fan = 0.012 * (1 - k / lines) * u; const n = u > 0.99 && (i === us.length - 1 || i === us.length) ? add(mul(B[0], g), mul(B[1], y * 0.5)) : mul(B[1], y); v.push({ p: D(g * (u * W + fan), y * H, h), n, m: 'edge', s: 0.5 + 0.12 * ((k + e) % 2 ? 1 : -1) + 0.2 * (k / lines), ao: 0.6 }); }
    const S = lines * 2; for (let i = 0; i < ring.length - 1; i++) for (let k = 0; k < lines; k++) { const a = i * S + k * 2; T.push(a, a + S, a + S + 1, a, a + S + 1, a + 1); }
    K.mesh(`block ${g}`, v, T);
  }
  leaf('left page', -1, 0.0012); leaf('page below', 1, 0.0008, -0.12);
  // the right page is loose: a hair above the block, its fore edge just lifting
  const pageAt = P(1, 0.52, 0, 0.006); const e = 0.01; const px = unit(sub(P(1, 0.52 + e, 0), P(1, 0.52 - e, 0))); const py = B[1]; const pz = unit([px[1] * py[2] - px[2] * py[1], px[2] * py[0] - px[0] * py[2], px[0] * py[1] - px[1] * py[0]]);
  // sculpt axes [x, y, z] of the joint: the build turns Z up into Y up, so its z (out of the paper) becomes +Y and its -y (down the page) +Z
  K.joint('page', pageAt, { basis: [px, py, pz] });
  const lift = (u) => 0.006 + 0.007 * Math.max(0, u - 0.6) ** 2 * 6;
  const Q = (g, u, y, up) => P(g, u, y, (g > 0 ? lift(u) : 0.0012) + up);

  /** The rules and the entries of a page: a head line, two money columns, a line per draw. */
  const write = (g) => {
    const list = []; const at = g > 0 ? (u) => u : (u) => 1.05 - u; const flat = (u0, y, du, dy, m, s, up = 0.0016) => { const u = at(u0); const a = Q(g, u - du, y, up); const b = Q(g, u + du, y, up); const X = mul(sub(b, a), 0.5); const Y = mul(B[1], dy * U); list.push({ p: mul(add(a, b), 0.5), x: X, y: Y, n: B[2], m, s }); };
    for (const u of [0.15, 0.6, 0.8]) flat(u, -0.012, 0.0028, H * 0.88, u < 0.2 ? 'rule' : 'blue', 0.45);
    flat(0.615, -0.012, 0.002, H * 0.88, 'blue', 0.45);
    for (const [a, b] of [[0.1, 0.32], [0.32, 0.54], [0.54, 0.74], [0.74, 0.95]]) for (const y of [0.238, 0.231]) flat((a + b) / 2, y, (b - a) / 2, y > 0.235 ? 0.0016 : 0.0009, 'rule', 0.3);
    flat(0.33, 0.266, 0.12, 0.0042, 'ink', 0.3); flat(0.7, 0.262, 0.05, 0.003, 'ink', 0.4);                       // the heading
    for (let k = 0; k < 13; k++) {                                                   // a hand that never hurries: words of ink, sums in both columns
      const y = 0.205 - k * 0.0355; let u = 0.18; const end = r(0.42, 0.57);
      while (u < end) { const w = Math.min(r(0.022, 0.06), (end - u) / 2 + 0.01); const s = r(0.15, 0.6); flat(u + w, y + r(-0.0008, 0.0008), w, r(0.0018, 0.0028), 'ink', s); for (let q = r(0.004, 0.02); q < w * 2; q += r(0.018, 0.034)) flat(u + q, y + r(-0.002, 0.004), 0.0032, r(0.0035, 0.0062), 'ink', s); u += w * 2 + 0.024; }
      for (const [c, w] of [[0.7, r(0.03, 0.055)], [0.885, r(0.03, 0.055)]]) { const n = Math.round(w / 0.009); for (let q = 0; q < n; q++) flat(c + 0.055 - q * 0.021, y, 0.0062, r(0.0042, 0.0056), g > 0 && k === 6 ? 'rule' : 'ink', r(0.15, 0.5)); }
      if (g > 0 && k === 6) flat(0.1, y, 0.022, 0.006, 'rule', 0.2);
    }
    K.strokes(`writing ${g}`, list, { m: 'ink', ao: 0.15 });
  };
  write(-1); K.on('page');
  K.sheet('page', { nu: 10, nv: 6, us, thick: 0, m: 'paper', f: (u, w) => Q(1, u, (w * 2 - 1) * H, 0), paint: (u, w) => age(u, (w * 2 - 1) * H) - 0.78 });
  K.sheet('page back', { nu: 3, nv: 2, us: [0.5, 0.75, 1], thick: 0, m: 'paper', s: 0.5, f: (u, w) => Q(1, u, (1 - w * 2) * H, -0.0008) });
  write(1); K.on('body');

  // ---- the ribbon: up the gutter, over the lip, two tails hanging
  for (const [i, x] of [0.012].entries()) {
    const line = [D(x, 0.31, 0.05), D(x, 0.1, 0.042), D(x + 0.01, -0.15, 0.043), D(x + 0.012, -0.31, 0.052), D(x + 0.014, -0.35, 0.078), D(x + 0.015, -0.386, 0.07), add(D(x + 0.016, -0.397, 0.02), [0, -0.3, 0]), add(D(x + 0.02, -0.395, -0.06), [0.4, -0.5, -1.6]), add(D(x + 0.03, -0.395, -0.12), [0.9, -0.1, -3.6])];
    K.tube(`ribbon ${i}`, line, { r: (t) => 0.55 * (t > 0.97 ? 0.75 : 1), flat: 0.09, seg: 22, sides: 4, m: 'ribbon', s: 0.62, up: (t) => (t < 0.55 ? B[2] : [0, -1, 0.1]), paint: ({ t }) => 0.1 * Math.sin(t * 24) });
  }
  // a pen in the groove, its nib dark
  K.tube('pen', [D(-0.33, -0.322, 0.024), D(-0.2, -0.322, 0.026), D(-0.09, -0.32, 0.024)], { r: (t) => 0.2 * (t > 0.85 ? 0.55 : 1), seg: 6, sides: 5, m: 'ink', s: 0.35 }); K.tube('nib', [D(-0.09, -0.32, 0.024), D(-0.065, -0.32, 0.022)], { r: (t) => 0.13 * (1 - 0.8 * t), seg: 1, sides: 4, m: 'brass', s: 0.7 });
  return K.finish({ aoGain: 0.6 });
}

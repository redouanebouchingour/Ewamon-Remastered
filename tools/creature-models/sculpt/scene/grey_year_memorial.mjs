// The Grey Year memorial: a wall of names in three columns, one slab each, on a step. The carving is rows of strokes that read as names from
// anywhere and as no name up close. Forty years of rain on it: a lost corner, a crack, streaks, patches worn smooth where hands rest. Candles
// on the step, wax run down it, a sheaf of wheat in bronze over the middle slab (they counted the hungry in grain).
import { RAMPS, add, ell, field, kit, mul, rbox, rng, ss, unit } from './_kit.mjs';

const U = 20;
const ramps = {
  ...RAMPS,
  stone: [[0, '#24201e'], [0.25, '#4a423a'], [0.5, '#7e7264'], [0.75, '#ac9e86'], [1, '#dccdac']],
  dark: [[0, '#18181f'], [0.5, '#34343d'], [1, '#5c5a60']],
  moss: [[0, '#1e3014'], [0.5, '#526c2c'], [1, '#94a656']],
  petal: [[0, '#7a4a1a'], [0.5, '#e0a83c'], [1, '#ffeaa6']],
};
/** The slabs: middle x, half width, height at its shoulders, extra height of its rounded top. */
const SLABS = [[-1.1, 0.5, 1.72, 0.14], [0, 0.54, 1.98, 0.2], [1.1, 0.5, 1.72, 0.14]];
const FOOT = 0.3; const FACE = -0.155;

export function build() {
  const K = kit({ unit: U, ramps }); const R = rng(17); const r = (a, b) => a + (b - a) * R(); const V = (x, y, z) => [x * U, y * U, z * U];
  const wob = (x, y, z) => 0.1 * Math.sin(x * 0.7 + z * 0.3) * Math.sin(z * 0.6 + 1) + 0.06 * Math.sin(x * 1.9) * Math.sin(z * 1.6 + y);
  // ---- three slabs, each dressed by another hand
  for (const [i, [x, w, h, arch]] of SLABS.entries()) {
    const f = field(V(x - w - 0.1, -0.3, 0.1), V(x + w + 0.1, 0.32, h + arch + 0.12), 0.78); const mid = (FOOT + h) / 2;
    f.add(rbox([w * U, 0.15 * U, (h - FOOT + 0.3) * 0.5 * U], V(x, 0, mid - 0.05), 0.75), 0);
    f.add({ ...rbox([w * U, 0.15 * U, arch * 1.4 * U], V(x, 0, h - arch * 0.4), 0.75) }, 0);
    const Rr = (w * w + arch * arch) / (2 * arch); f.and({ d: (a, _b, c) => Math.hypot(a - x * U, Math.max(0, c - (h + arch - Rr) * U)) - Rr * U }, 0.7);
    if (i === 2) { f.sub(ell([0.24 * U, 0.4 * U, 0.17 * U], V(x + 0.55, -0.02, h + 0.06)), 0.5); f.sub(ell([0.1 * U, 0.2 * U, 0.09 * U], V(x + 0.36, -0.2, h + 0.1)), 0.4); }
    if (i === 0) f.sub(ell([0.09 * U, 0.2 * U, 0.12 * U], V(x - 0.53, -0.14, 0.95)), 0.5);
    f.warp(f.lo, f.hi, wob);
    K.surface(`slab ${i}`, f, { tris: i === 1 ? 480 : 430, crease: 1.4, colour: 1.3, error: 0.02, paint: (p, n, { cav, ridge }) => {
      const top = p[2] / U > h - 0.12 && n[2] > 0.35 && Math.sin(p[0] * 0.9 + i) > -0.2; const streak = Math.max(0, Math.sin(p[0] * 1.15 + i * 2) * Math.sin(p[0] * 0.37 + 2)) * ss(h * U - 22, h * U, p[2]);
      return top ? { m: 'moss', s: 0.5 + 0.3 * n[2] - 0.4 * cav } : { m: 'stone', s: 0.62 + [0.02, 0.06, -0.03][i] - 0.6 * cav + 0.42 * ridge + 0.16 * n[2] - 0.24 * streak + 0.1 * Math.sin(p[0] * 0.33 + i * 2) * Math.sin(p[2] * 0.21 + i) - 0.1 * ss(0.5 * U, 0.3 * U, p[2]) };
    } });
  }
  // ---- the step they stand on, and the ledge for the candles
  const bend = (k) => (p) => [p[0] + 0.05 * Math.sin(p[1] * 0.8 + k), p[1] + 0.12 * Math.sin(p[0] * 0.16 + k), p[2] + 0.1 * Math.sin(p[0] * 0.23 + k * 2)]; const grain = (k) => (p) => 0.05 * Math.sin(p[0] * 0.9 + k) + 0.04 * Math.sin(p[0] * 2.3 + p[2] * 3 + k);
  for (const [i, [x, w]] of [[-1.22, 0.63], [0.03, 0.6], [1.24, 0.59]].entries()) K.box(`plinth ${i}`, { at: V(x, 0.02, 0.19), half: [w * U, 0.3 * U, 0.125 * U], r: 0.55, m: 'stone', s: 0.5 + 0.05 * i - 0.04 * i * i, edge: 0.2, div: [5, 3, 1], shape: bend(i), paint: grain(i), skip: '-z' });
  for (const [i, [x, w]] of [[-1.46, 0.5], [-0.46, 0.48], [0.5, 0.47], [1.47, 0.48]].entries()) K.box(`step ${i}`, { at: V(x, -0.08, 0.02), half: [w * U, 0.55 * U, 0.085 * U], r: 0.5, m: 'stone', s: 0.42 + 0.06 * (i % 2), edge: 0.2, div: [4, 3, 1], shape: bend(i + 3), paint: grain(i + 4), skip: '-z' });

  // ---- the names
  const cut = []; const pitch = 0.074; const face = (x, z) => V(x, FACE - 0.004, z);
  const deep = (x, z, i) => { const worn = 0.5 + 0.5 * Math.sin(x * 5.1 + i * 2.2) * Math.sin(z * 4.3 + i); const hand = ss(0.42, 0.1, Math.hypot(x - 0.22, z - 1.02)); return 0.06 + 0.2 * worn + 0.34 * hand; };
  const stroke = (x, z, dx, dz, w, s) => { const d = Math.hypot(dx, dz) || 1; const X = [dx / 2 * U, 0, dz / 2 * U]; const Y = [-dz / d * w * U, 0, dx / d * w * U]; cut.push({ p: face(x + dx / 2, z + dz / 2), x: X, y: Y, n: [0, -1, 0.1], m: 'stone', s }); };
  for (const [i, [x, w, h]] of SLABS.entries()) {
    const top = h - 0.02 - (i === 1 ? 0.3 : 0.06); const rows = Math.floor((top - FOOT - 0.12) / pitch);
    for (let k = 0; k < rows; k++) {
      const z = top - k * pitch; let c = x - w + 0.1; const end = x + w - 0.1 - r(0, 0.24); const cap = 0.041;
      if (i === 2 && k < 2) continue;                                             // the lost corner took these
      const gap = c + (end - c) * r(0.3, 0.5); let spaced = false;
      while (c < end) {                                                           // a first name and a last name, letters of one to two strokes
        if (!spaced && c > gap) { spaced = true; c += 0.045; continue; }
        const lw = r(0.027, 0.046); const s = deep(c, z, i); const big = c === x - w + 0.1 || (spaced && c < gap + 0.05); const q = big ? cap * 1.25 : cap * r(0.72, 1);
        const kind = R(); stroke(c, z, r(-0.004, 0.004), q, 0.0056, s); if (kind < 0.42) stroke(c + 0.003, z + q * r(0.35, 1), lw * 0.7, r(-0.008, 0.008), 0.0042, s + 0.04); else if (kind < 0.6) stroke(c + lw * 0.7, z, -lw * 0.5, q, 0.0042, s + 0.03);
        c += lw + 0.011;
      }
    }
  }
  K.strokes('names', cut, { m: 'stone', ao: 0.25 });
  // the crack through the left slab
  const line = [[-1.33, 1.77], [-1.27, 1.5], [-1.34, 1.33], [-1.2, 1.12], [-1.25, 0.96], [-1.14, 0.8]]; const cr = [];
  for (let i = 0; i < line.length - 1; i++) { const [a, b] = line[i]; const [c, d] = line[i + 1]; const w = 0.2 * (1 - i / 6); const D = [(c - a) / 2 * U, 0, (d - b) / 2 * U]; const s = unit([-D[2], 0, D[0]]); cr.push({ p: V((a + c) / 2, FACE - 0.0065, (b + d) / 2), x: mul(D, 1.04), y: mul(s, w), n: [0, -1, 0], m: 'dark', s: 0.05 }, { p: add(V((a + c) / 2, FACE - 0.006, (b + d) / 2), mul(s, w * (s[0] > 0 ? 1.4 : -1.4))), x: mul(D, 1.02), y: mul(s, w * 0.4), n: [0, -1, 0.4], m: 'stone', s: 0.95 }); }
  K.strokes('crack', cr, { m: 'dark', ao: 0.1 });

  // ---- the sheaf over the middle column: bronze ears bound with a band
  const sheaf = V(0, FACE - 0.012, 1.83); const M = 'brass';
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.36; const d = [Math.sin(a), 0, Math.cos(a)]; const P = (t, y = 0) => add(sheaf, [d[0] * t * U * 0.24 + (i - 2) * 0.12, y, d[2] * t * U * 0.24 - 0.8]);
    K.tube(`stalk ${i}`, [add(sheaf, [-(i - 2) * 0.5, 0, -2.9]), P(0, -0.1), P(0.55, -0.15)], { r: 0.13, seg: 3, sides: 4, m: M, s: 0.42 });
    for (let k = 0; k < 4; k++) for (const g of [1, -1]) { const o = P(0.42 + k * 0.13, -0.22); const q = unit([d[0] + g * d[2] * 0.75, -0.25, d[2] - g * d[0] * 0.75]); K.ball(`grain ${i}${k}${g}`, { at: add(o, mul(q, 0.32)), r: [0.2, 0.2, 0.46], axis: q, seg: 4, rings: 2, m: M, s: 0.55, paint: (c) => 0.2 * c[2] }); }
  }
  K.box('band', { at: add(sheaf, [0, -0.12, -1.0]), half: [0.75, 0.22, 0.26], r: 0.1, m: M, s: 0.6 });

  // ---- candles: stubs and tall ones, wax down the ledge, three of them out
  const C = [[-1.45, 0.17, 0.033, 1], [-1.3, 0.09, 0.04, 1], [-0.72, 0.2, 0.032, 1], [-0.58, 0.06, 0.045, 0], [0.12, 0.13, 0.036, 1], [0.27, 0.24, 0.03, 1], [0.38, 0.075, 0.042, 1], [0.98, 0.15, 0.034, 0], [1.12, 0.1, 0.04, 1], [1.5, 0.19, 0.032, 1]];
  for (const [i, [x, h, q, lit]] of C.entries()) {
    const y = -0.235 + 0.035 * Math.sin(i * 2.4); const o = V(x, y, 0.315); const w = q * U; const H = h * U;
    K.lathe(`candle ${i}`, { at: add(o, [0, 0, -0.1]), n: 6, m: 'wax', s: 0.6, prof: [[w * 2.1, 0, 0.45], [w * 1.7, 0.14, 0.6], [w * 1.06, 0.4, 0.5], [w * 0.98, H * 0.6, 0.62], [w, H, 0.95], [w * 0.7, H - 0.14, 0.8], [0, H - 0.2, lit ? 0.95 : 0.6]], paint: (a, l) => 0.12 * Math.sin(a * 2 + i) + (l[2] < 0.3 ? -0.1 : 0) });
    K.tube(`run ${i}`, [add(o, [Math.cos(i * 2) * w, Math.sin(i * 2) * w * -1, H * 0.98]), add(o, [Math.cos(i * 2) * w * 1.1, -Math.sin(i * 2) * w * 1.1, H * 0.55]), add(o, [Math.cos(i * 2) * w * 1.2, -Math.sin(i * 2) * w * 1.2, H * 0.3])], { r: (t) => 0.15 * (0.7 + 0.8 * t), seg: 2, sides: 4, m: 'wax', s: 0.7 });
    K.tube(`wick ${i}`, [add(o, [0, 0, H - 0.25]), add(o, [0.04, 0, H + 0.22])], { r: 0.05, seg: 1, sides: 3, m: 'dark', s: 0.1, caps: false });
    if (lit) K.ball(`flame ${i}`, { at: add(o, [0.03, 0, H + 0.66]), r: [0.24, 0.24, 0.62], seg: 5, rings: 4, m: 'flame', paint: (c) => ({ m: 'flame', s: 0.55 - 0.5 * c[2] + 0.1, glow: 1 }), ghost: true });
  }
  // dried flowers somebody lays every fall
  for (let i = 0; i < 6; i++) { const o = V(-0.24 + i * 0.045, -0.255 + 0.012 * (i % 3), 0.325); const e = add(o, [-1.6 + i * 0.32, -1.2 - 0.3 * (i % 2), 0.5 + 0.25 * (i % 3)]); K.tube(`stem ${i}`, [add(o, [1.4 - i * 0.3, 0.7, 0]), o, e], { r: 0.07, seg: 2, sides: 3, m: 'moss', s: 0.35 }); K.ball(`bloom ${i}`, { at: e, r: [0.42, 0.42, 0.26], axis: [-0.3, -0.6, 0.7], seg: 7, rings: 3, cut: -0.2, m: 'petal', s: 0.7, paint: (c) => (c[2] > 0.9 ? -0.45 : 0.14 * Math.cos(Math.atan2(c[1], c[0]) * 7)) }); }
  return K.finish({ aoGain: 0.62 });
}

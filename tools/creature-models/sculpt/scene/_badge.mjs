// What the eight badges of the gyms share (badge_<id>.mjs): one maker's hand. A thick little casting of old brass, its rim worn bright, cells sunk into
// the front and filled with enamel (or iron, or stone) that stands up out of them, a pin behind. What differs is the outline: every badge has its own.
//
// Outlines are flat distance functions in centimetres, x to the viewer's right and z up, less than 0 inside: `path`, `disc`, `stroke`, joined with `min`,
// cut with `Math.max(a, -b)`. Upright, facing the front; the origin is the middle of the lower edge, where the palm is.
import { RAMPS, add, clamp, cross, field, kit, mul, spline, sub, unit } from './_kit.mjs';

export { RAMPS, add, clamp, mul, spline, sub };
export const U = 1200; export const cm = U / 100;
/** How thick the casting is, how wide its rim, how deep its cells (cm). */
export const T = 1.15; export const RIM = 0.26; const DEEP = 0.34;
const N = [0, -1, 0];

/** A closed outline through `pts`, smooth but for the points marked 1 ([x, z, 1]), which are corners. */
export function path(pts, per = 7) {
  const at = pts.findIndex((p) => p[2]); const ring = at < 0 ? pts : [...pts.slice(at), ...pts.slice(0, at)]; const P = [];
  if (at < 0) { const n = ring.length; const g = (i) => ring[(i + n) % n]; for (let i = 0; i < n; i++) for (let j = 0; j < per; j++) P.push(spline([g(i - 1), g(i), g(i + 1), g(i + 2)].map((p) => [p[0], p[1]]), (1 + j / per) / 3)); } else {
    let run = [ring[0]]; for (const p of [...ring.slice(1), ring[0]]) { run.push(p); if (!p[2]) continue; const k = run.length === 2 ? 1 : (run.length - 1) * per; for (let j = 0; j < k; j++) P.push(spline(run.map((q) => [q[0], q[1]]), j / k)); run = [p]; }
  }
  return (x, z) => {
    let d = 1e9; let s = 1;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [ax, az] = P[i]; const ex = P[j][0] - ax; const ez = P[j][1] - az; const wx = x - ax; const wz = z - az; const t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez || 1)); d = Math.min(d, (wx - ex * t) ** 2 + (wz - ez * t) ** 2);
      const a = z >= az; const b = z < P[j][1]; const c = ex * wz > ez * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
    }
    return s * Math.sqrt(d);
  };
}
export const disc = (x0, z0, r) => (x, z) => Math.hypot(x - x0, z - z0) - r;
/** A band along a curve, `r` its half width (a number or t => cm). */
export function stroke(pts, r, n = 20) {
  const R = typeof r === 'function' ? r : () => r; const P = Array.from({ length: n + 1 }, (_, i) => [...spline(pts, i / n), R(i / n)]);
  return (x, z) => { let d = 1e9; for (let i = 0; i < n; i++) { const [a, b, ra] = P[i]; const ex = P[i + 1][0] - a; const ez = P[i + 1][1] - b; const t = clamp(((x - a) * ex + (z - b) * ez) / (ex * ex + ez * ez || 1)); d = Math.min(d, Math.hypot(x - a - ex * t, z - b - ez * t) - ra - (P[i + 1][2] - ra) * t); } return d; };
}
export const any = (...f) => (x, z) => Math.min(...f.map((g) => g(x, z)));
export const both = (a, b) => (x, z) => Math.max(a(x, z), b(x, z));
export const less = (a, b) => (x, z) => Math.max(a(x, z), -b(x, z));
export const inset = (f, by) => (x, z) => f(x, z) + by;

/** An outline read once onto a fine grid: a field asks for it a million times. */
const LO = -4.8; const HI = 8.6; const STEP = 0.05; const W = Math.round((HI - LO) / STEP) + 1;
function bake(f) {
  const v = new Float32Array(W * W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) v[j * W + i] = f(LO + i * STEP, LO + j * STEP);
  return (x, z) => { const a = clamp((x - LO) / STEP, 0, W - 1.001); const b = clamp((z - LO) / STEP, 0, W - 1.001); const i = a | 0; const j = b | 0; const s = a - i; const t = b - j; const o = j * W + i; return (v[o] * (1 - s) + v[o + 1] * s) * (1 - t) + (v[o + W] * (1 - s) + v[o + W + 1] * s) * t; };
}

/** The bench: `ramps` and `gloss` of this badge on top of the shared brass; `bow(x, z)` bends the whole casting toward the lens (cm). */
export function bench({ ramps = {}, gloss = {}, bow = () => 0, box = [-4.2, -0.5, 4.2, 8.2] }) {
  const K = kit({ unit: U, ramps: { ...RAMPS, brass: [[0, '#38170a'], [0.25, '#74390f'], [0.5, '#b26a1c'], [0.74, '#dc9a35'], [1, '#ffdc8a']], ...ramps }, gloss });
  const V = (x, y, z) => [x * cm, (y - bow(x, z)) * cm, z * cm]; const lo = [box[0] * cm, -1.75 * cm, box[1] * cm]; const hi = [box[2] * cm, 1.05 * cm, box[3] * cm];
  /** Twenty years in a pocket: slow blotches and the marks of the hammer. */
  const wear = (x, z) => 0.05 * Math.sin(x * 3.1 + z * 1.7) * Math.sin(z * 2.6 - x) + 0.035 * Math.sin(x * 7.3 + 1) * Math.sin(z * 6.1);
  /** The front of what fills a cell, at a point. */
  const lie = (h) => (x, z, up = 0) => { const p = (a, b) => V(a, h(a, b), b); const e = 0.05; const n = unit(cross(sub(p(x + e, z), p(x - e, z)), sub(p(x, z + e), p(x, z - e)))); return { p: add(p(x, z), mul(n, up * cm)), n }; };
  const B = {
    K, V, wear,
    /** The casting: `outline` with the `cells` sunk into its front. */
    cast(outline, cells, { tris = 640, m = 'brass', thick = T, round = 0.17 } = {}) {
      const o = bake(outline); const c = cells.length ? bake(any(...cells)) : null; const f = field(lo, hi, 0.92); const r = round * cm; const y0 = (T - thick) / 2;
      f.add({ lo, hi, d: (x, y, z) => { const X = x / cm; const Z = z / cm; const a = o(X, Z) * cm + r; const b = Math.abs(y + bow(X, Z) * cm - y0 * cm) - (thick / 2) * cm + r; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - r; } });
      if (c) f.sub({ lo, hi, d: (x, y, z) => { const X = x / cm; const Z = z / cm; return Math.max(c(X, Z) * cm, y + bow(X, Z) * cm + (T / 2 - DEEP) * cm); } }, 1);
      K.surface('cast', f, { tris, crease: 1.8, error: 0.02, paint: (p, n, { cav, ridge }) => ({ m, s: 0.5 - 0.42 * cav + 0.42 * ridge + 0.1 * n[2] - 0.08 * n[0] + wear(p[0] / cm, p[2] / cm) }) });
    },
    /** A flat piece laid on: `outline` from `y0` to the front at `y1` (cm, the front is the smaller). */
    slab(name, outline, { y0, y1, m, s = 0.5, tris = 160, round = 0.09, paint = null, glow = 0 }) {
      const o = bake(outline); const f = field(lo, [hi[0], (y0 + 0.2) * cm, hi[2]], 0.8); const r = round * cm; const half = ((y0 - y1) / 2) * cm; const mid = ((y0 + y1) / 2) * cm;
      f.add({ lo, hi, d: (x, y, z) => { const a = o(x / cm, z / cm) * cm + r; const b = Math.abs(y - mid) - half + r; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - r; } });
      K.surface(name, f, { tris, crease: 1.4, error: 0.02, keep: (p) => p[1] / cm < y0 - 0.06, paint: (p, n, { cav, ridge }) => ({ m, glow, s: s - 0.35 * cav + 0.4 * ridge + 0.12 * n[2] + (paint ? paint(p[0] / cm, p[2] / cm) : 0) }) });
    },
    /**
     * What fills a cell. It swells by `swell` toward its middle (`soft` = how far in it is flat), or stands as `relief(x, z, depth)` says;
     * paint(x, z, depth) => shade on ramp `m` (or { m, s, glow }). Returns lie(x, z, up) => { p, n }, to draw on it.
     */
    fill(name, cell, { m, s = 0.58, swell = 0.3, soft = 0.3, relief = null, tris = 200, paint = null, glow = 0, ao = 0.75 }) {
      const c = bake(cell); const h = (x, z) => { const q = Math.max(0, -c(x, z)); return -(T / 2 - DEEP) - (relief ? relief(x, z, q) : swell * (1 - Math.exp(-q / soft))); }; const back = -(T / 2 - DEEP) + 0.3; const f = field(lo, hi, 0.92);
      f.add({ lo, hi, d: (x, y, z) => { const X = x / cm; const Z = z / cm; const Y = y / cm + bow(X, Z); return Math.max(c(X, Z) + 0.015, (h(X, Z) - Y) * 0.85, Y - back) * cm; } });
      const under = (p) => p[1] / cm + bow(p[0] / cm, p[2] / cm) < back - 0.12;
      K.surface(name, f, { tris, crease: 1.4, error: 0.03, ao, keep: under, paint: (p, n, { cav, ridge }) => { const x = p[0] / cm; const z = p[2] / cm; const q = paint ? paint(x, z, -c(x, z)) : 0; const e = typeof q === 'number' ? { s: s + q } : q; return { m, glow, ...e, s: (e.s ?? s) + 0.12 * n[2] - 0.05 * n[0] - 0.3 * cav + 0.12 * ridge }; } });
      return lie(h);
    },
    /** Lines drawn on a filling: each { pts: [[x, z], …], w (a number or t => half width, cm), m, s, glow }. */
    draw(name, on, list, { m = 'brass', up = 0.06 } = {}) {
      const v = []; const Q = [];
      for (const l of list) { const n = l.n ?? 6; const R = typeof l.w === 'function' ? l.w : () => l.w; const o = v.length;
        for (let i = 0; i <= n; i++) { const t = i / n; const c = spline(l.pts, t); const d = sub(spline(l.pts, Math.min(1, t + 0.01)), spline(l.pts, Math.max(0, t - 0.01))); const k = Math.hypot(d[0], d[1]) || 1; const r = R(t); for (const g of [-1, 1]) { const q = on(c[0] - (d[1] / k) * r * g, c[1] + (d[0] / k) * r * g, up); v.push({ ...q, m: l.m ?? m, s: l.s ?? 0.85, glow: l.glow ?? 0, ao: 0.1 }); } }
        for (let i = 0; i < n; i++) { const a = o + i * 2; Q.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
      K.mesh(name, v, Q, { ghost: true });
    },
    /** A rivet's head at x, z, standing on the plane `y` (the rim's front when absent). */
    rivet(x, z, r = 0.2, { y = -T / 2, m = 'brass', n = 7 } = {}) { K.lathe('rivet', { at: V(x, y, z), axis: N, n, m, s: 0.6, prof: [[r, -0.05, 0.2], [r * 0.92, r * 0.4, 0.62], [r * 0.45, r * 0.72, 0.95], [0, r * 0.76, 0.85]].map(([a, b, s]) => [a * cm, b * cm, s]), crease: 80 }); },
    lathe: (name, x, y, z, prof, o = {}) => K.lathe(name, { at: V(x, y, z), axis: N, m: 'brass', ...o, prof: prof.map(([a, b, ...r]) => [a * cm, b * cm, ...r]) }),
    tube: (name, pts, o) => K.tube(name, pts.map((p) => V(...p)), { m: 'brass', ...o, r: typeof o.r === 'function' ? (t) => o.r(t) * cm : o.r * cm }),
    /** The pin behind, from x0 to x1 at height z: how all eight are worn. */
    pin(x0, x1, z) { const y = T / 2; for (const x of [x0, x1]) K.lathe('hinge', { at: V(x, y - 0.05, z), axis: [0, 1, 0], n: 6, m: 'brass', s: 0.5, prof: [[0.24, 0, 0.3], [0.2, 0.34, 0.75], [0, 0.36, 0.85]].map(([a, b, s]) => [a * cm, b * cm, s]) }); B.tube('pin', [[x0, y + 0.22, z], [(x0 + x1) / 2, y + 0.26, z], [x1, y + 0.22, z]], { r: 0.075, seg: 3, sides: 4, m: 'iron', s: 0.85, caps: false }); },
    finish: () => K.finish({ aoGain: 0.5, lift: 0.1 }),
  };
  return B;
}

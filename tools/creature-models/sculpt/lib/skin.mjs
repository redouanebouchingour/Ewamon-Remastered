// Things that lie exactly on a creature's skin, worked out before anything is built: pivots for eyes and mouths, clean patches of colour.
import { DEG, across, add, clamp, cross, field, mul, ss, sub, unit } from '../../src/sculpt.mjs';

/** The smooth minimum the kernel blends masses with. */
export const sm = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Blended masses [[prim, k], …] as one function, so pivots can lie on the skin before anything is built: front(x, z, k) is the point ahead there, k out. */
export function skinOf(list) {
  const d = (p) => list.reduce((m, [q, k]) => sm(m, q.d(...p), k), 99);
  const grad = (p) => unit([0, 1, 2].map((i) => { const e = [0, 0, 0]; e[i] = 0.05; return d(add(p, e)) - d(sub(p, e)); }));
  return { d, grad, front: (x, z, k = 0, y0 = -18) => { const p = [x, y0, z]; for (let i = 0; i < 160; i++) { const v = d(p); if (v < 0.002) break; p[1] += clamp(v * 0.8, 0.004, 1); } const n = grad(p); return { p: add(p, mul(n, k)), n }; } };
}
/** An eye's own frame on such a point: x across, y into the head, z up along the face, the outer corner raised by `tilt` degrees; `flat` how far it leans with the brow. */
export function eyeOn(f, o, tilt = 0, flat = 0.6) {
  const y = mul(unit([f.n[0], f.n[1], f.n[2] * flat]), -1); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const c = Math.cos(o * tilt * DEG); const q = Math.sin(o * tilt * DEG);
  return { at: f.p, axes: [add(mul(x0, c), mul(z0, q)), y, add(mul(z0, c), mul(x0, -q))] };
}
/** A colour with a clean edge: the skin of `f` pushed out a hair inside the outline `sd` (below 0 inside). */
export function patch(S, name, f, lo, hi, sd, { h = 0.2, th = 0.13, ...o }) {
  const g = field(lo, hi, h); let i = 0; const [nx, ny, nz] = g.n;
  for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++, i++) { const p = [lo[0] + a * h, lo[1] + b * h, lo[2] + c * h]; const e = sd(p); g.v[i] = Math.max(f.at(...p) - 0.03 - th * ss(0, -0.7, e), e); }
  S.surface(name, g, { ao: 0.3, error: 0.012, colour: 1, keep: (p) => f.at(...p) > 0.012, ...o });
}

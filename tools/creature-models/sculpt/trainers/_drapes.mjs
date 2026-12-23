// Cloth shared by the pilgrim and the nightwarden: skirts and cloaks as one sheet, flat bands and thread lying on a sheet, crossed collars, spiral
// wrappings, faces with a few more years in them. Each takes the person's own T (and S) and knows nothing of either character.
import { DEG, SIDES, add, cross, dot, lerp3, mix, mul, sg, spline, ss, sub, unit, wind } from './_human.mjs';

/** A skirt round the hips: ang(u) from a0 to a1 (0 the front, 90 their left), v down from `top` to `hem(angle)`; `open` narrows it on the way down. */
export const skirt = ({ a0, a1, top, hem, rx, ry, back = 0, folds = 0.3, n = 9, ph = 0, open = [0, 0], pw = 1.15 }) => (u, v) => {
  const g = ss(0.05, 1, v); const a = mix(a0 + open[0] * g, a1 - open[1] * g, u); const c = Math.cos(a * DEG); const s = Math.sin(a * DEG);
  const f = v ** pw; const w = folds * (0.15 + 0.85 * v) * (Math.sin((a * n) * DEG + ph) * 0.6 + 0.4 * Math.sin(a * (n * 0.55 + 0.6) * DEG + ph * 2.1)) * ss(0, 0.2, v);
  const x = mix(rx[0], rx[1], f) + w; const y = mix(ry[0], ry[1], f) + w + back * f * ss(0.2, -1, c);
  return [s * x, -c * y + 0.12, mix(top, typeof hem === 'function' ? hem(a) : hem, v) + 0.12 * Math.sin(a * n * DEG + ph) * v];
};
/** The normal of a sheet at (u, v), facing away from `away` (a point or (p) => direction). */
export const normalOn = (at, u, v, away = [0, 0.1, 0]) => {
  const e = 0.004; const p = at(u, v); const n = unit(cross(sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v)), sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e)))));
  return dot(n, typeof away === 'function' ? away(p) : [p[0] - away[0], p[1] - away[1], 0]) < 0 ? mul(n, -1) : n;
};

export function drapes(S, T) {
  const K = T.M;
  /** A flat band along a line on a sheet: line(t) => [u, v], standing `lift` off it. */
  const band = (name, at, line, { w, t = 0.08, lift = 0.12, n = 30, sides = 4, m, s = 0.66, skin, round = 0.6, closed = false, away, paint = null }) => {
    const q = Array.from({ length: n + 1 }, (_, i) => { const [u, v] = line(i / n); const nn = normalOn(at, u, v, away); return { p: add(at(u, v), mul(nn, lift)), n: nn }; });
    S.sweep(name, { pts: q.map((x) => x.p), seg: n, sides, round, caps: !closed, ao: 0.25, skin, width: typeof w === 'function' ? w : () => w, thick: t, up: (x) => spline(q.map((y) => y.n), x), paint: paint ?? (({ top, side }) => ({ m, s: s + 0.1 * top - 0.1 * Math.abs(side) ** 3 })) });
  };
  /** Thread sewn into a sheet: segments [[[u, v], [u, v]], …], each a thin strip that leaves its ends free (`gap`). */
  const thread = (name, at, segs, { w = 0.075, m, s = 0.7, glow = 0, skin, lift = 0.2, N = 5, gap = 0.09, away }) => {
    const v = []; const I = [];
    for (const [a, b] of segs) { const o = v.length;
      for (let i = 0; i <= N; i++) { const t = mix(gap, 1 - gap, i / N); const f = (x) => at(mix(a[0], b[0], x), mix(a[1], b[1], x)); const n = normalOn(at, mix(a[0], b[0], t), mix(a[1], b[1], t), away); const c = cross(n, unit(sub(f(t + 0.01), f(t - 0.01)))); const p = add(f(t), mul(n, lift)); for (const k of [-1, 1]) { const q = add(p, mul(c, k * w)); v.push({ p: q, n, m, s, glow, skin: skin(q), ao: 0 }); } }
      for (let i = 0; i < N; i++) { const c = o + i * 2; I.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } }
    wind(v, I); K.push(name, v, I, { occludes: false });
  };
  /** Flat stars on a sheet: [[u, v, r, points], …]. */
  const stars = (name, at, list, { m = 'gold', s = 0.78, glow = 0.1, skin, lift = 0.2, h = 0.09, away }) => list.forEach(([u, v, r, n = 4], i) => { const nn = normalOn(at, u, v, away); K.star(`${name}${i}`, { at: add(at(u, v), mul(nn, lift)), out: nn, up: [0, 0, 1], r, inner: n === 4 ? 0.34 : 0.45, points: n, h, m, s, glow, back: false, skin }); });
  /** Points pulled onto a field's skin. */
  const pressOn = (f) => (p) => { let q = p; for (let i = 0; i < 9; i++) q = sub(q, mul(f.grad(...q), Math.max(-0.8, Math.min(0.8, f.at(...q))))); return { p: q, n: f.grad(...q, 0.4) }; };
  /**
   * A crossed collar on `f`: `line` for their left side, mirrored for the right; layers [[ramp, from, to, height, shade], …] from the edge outwards. `over(z)` lifts the left
   * side where it crosses the right one.
   */
  const collar = (name, f, { line, layers, over = () => 0, taper = () => 1, skin, N = 16, sides = [-1, 1] }) => {
    const press = pressOn(f);
    for (const o of sides) {
      const L = line.map(([x, y, z]) => [o * x, y, z]);
      const row = Array.from({ length: N + 1 }, (_, i) => { const c = press(spline(L, i / N)); const tan = unit(sub(spline(L, Math.min(1, i / N + 0.02)), spline(L, Math.max(0, i / N - 0.02)))); return { ...c, side: mul(unit(cross(tan, c.n)), o) }; });
      const sgn = dot(row[Math.round(N * 0.55)].side, [o, 0, 0]) < 0 ? -1 : 1;
      for (const [m, b0, b1, h, sh] of layers) {
        const v = []; const I = []; const prof = [[b0, h - 0.4], [b0, h], [(b0 + b1) / 2, h + 0.05], [b1, h - 0.02], [b1, h - 0.6]];
        row.forEach((c, i) => { const top = o > 0 ? over(c.p[2]) : 0; const w = taper(c.p[2]);
          prof.map(([x, y]) => { const e = press(add(c.p, mul(c.side, sgn * x * w))); return add(e.p, mul(e.n, Math.max(0.02, y + top))); })
            .forEach((p, k) => { const n = k === 0 ? mul(c.side, -sgn) : k === 4 ? mul(c.side, sgn) : c.n; const e = press(p); v.push({ p, n: k === 0 || k === 4 ? n : unit(add(e.n, mul(c.side, sgn * (k - 2) * 0.25))), m, s: sh + [-0.16, 0.08, 0.02, -0.06, -0.2][k] + 0.04 * Math.sin(i * 1.3), skin: skin(p), ao: 0.3 }); }); });
        for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const c = i * 5 + k; I.push(c, c + 1, c + 5, c + 1, c + 6, c + 5); }
        wind(v, I); K.push(`${name} ${m}${o}`, v, I, {});
      }
    }
  };
  /** A strip of cloth wound round a limb from a to b: radius r(t), `turns` times round. */
  const wrapped = (name, a, b, { r, turns = 5, w = 0.5, t = 0.14, m, s = 0.66, seg = 44, skin, ph = 0, fwd = [0, -1, 0], sides = 4, ao = 0.4, edge = 0.16 }) => {
    const Z = unit(sub(b, a)); const Y = unit(sub(fwd, mul(Z, dot(fwd, Z)))); const X = cross(Y, Z); const n = Math.round(turns * 10); const c = (q) => lerp3(a, b, q);
    S.sweep(name, { pts: Array.from({ length: n + 1 }, (_, i) => { const q = i / n; const g = q * turns * Math.PI * 2 + ph; return add(c(q), add(mul(X, Math.cos(g) * r(q)), mul(Y, Math.sin(g) * r(q)))); }), seg, sides, round: 0.5, ao, skin, width: () => w, thick: t,
      up: (q) => { const g = q * turns * Math.PI * 2 + ph; return add(mul(X, Math.cos(g)), mul(Y, Math.sin(g))); }, paint: ({ top, side }) => ({ m, s: s + 0.1 * top + edge * side }) });
  };
  /** Lines round the eyes: crow's feet and a soft fold under the eye. `x` the eye's outer corner. */
  const years = ({ x = 3.0, z = -0.35, len = 0.42, s = 0.4, bag = 0.07, n = 3, w = 0.055, under = -1.42 } = {}) => { for (const q of SIDES) { const o = sg(q);
    for (let i = 0; i < n; i++) { const d = i - (n - 1) / 2; const z0 = z - d * 0.26; T.strip(`crow ${q}${i}`, { joint: 'head', lift: 0.05, m: 'skin', s, n: 5, edge: (t) => { const X = mix(x, x + len * (1 - 0.18 * Math.abs(d)), t); const Z = mix(z0, z0 - d * 0.24 + 0.05, t); const h = w * Math.sin(Math.PI * mix(0.12, 1, t)) + 0.004; return [[o * X, Z - h], [o * X, Z + h]]; } }); }
    if (bag) T.strip(`bag ${q}`, { joint: 'head', lift: 0.04, m: 'skin', s, n: 8, edge: (t) => { const X = mix(1.05, 2.85, t); const Z = under - 0.24 * Math.sin(Math.PI * t) + 0.1 * t; const h = bag * Math.sin(Math.PI * t) + 0.004; return [[o * X, Z - h], [o * X, Z + h]]; } }); } };
  return { band, thread, stars, pressOn, collar, wrapped, years };
}

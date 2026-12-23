// What the wayfinder, the apprentice and the drifter share: cloth hung as sheets (tunic skirts, coat tails), a plaited rope of hair,
// bare forearms, legs in tights. Everything here is bound to one person's kit: const G = road(S, T).
import { DEG, SIDES, add, cloth, cone, cross, dot, ell, mix, mul, sg, spline, ss, sub, unit } from './_human.mjs';

export function road(S, T) {
  const { J, P } = T; const G = {};
  /** Cloth round the hips: at(u, v), u from angle a0 to a1 (0 the front, 90 their left), v down from `top` to `hem(a)`. */
  G.skirt = ({ a0, a1, top, hem, rx, ry, folds = 0.2, n = 9, ph = 0, pw = 1.1, back = 0, open = 0, openAt = 0.05, y0 = 0.12, wave = 0.12 }) => (u, v) => {
    const g = open * ss(openAt, 1, v); const a = mix(a0 + g, a1 - g, u); const c = Math.cos(a * DEG); const s = Math.sin(a * DEG); const f = Math.max(0, v) ** pw;
    const w = folds * (0.12 + 0.88 * v) * (Math.sin(a * n * DEG + ph) * 0.6 + 0.4 * Math.sin(a * (n * 0.55 + 0.6) * DEG + ph * 2.1)) * ss(0, 0.2, v);
    const x = mix(rx[0], rx[1], f) + w; const y = mix(ry[0], ry[1], f) + w + back * f * ss(0.2, -1, c); const zb = typeof hem === 'function' ? hem(a) : hem;
    return [s * x, -c * y + y0, mix(top, zb, v) + wave * Math.sin(a * n * DEG + ph) * v];
  };
  G.normal = (at, u, v, away = [0, 0.1, 0]) => { const e = 0.004; const p = at(u, v); const n = unit(cross(sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v)), sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e))))); return dot(n, [p[0] - away[0], p[1] - away[1], 0]) < 0 ? mul(n, -1) : n; };
  /** A flat band along line(t) => [u, v] on a sheet, `lift` off it. */
  G.band = (name, at, line, { w, t = 0.08, lift = 0.12, n = 30, sides = 5, m, s = 0.66, skin, round = 0.6, away }) => {
    const q = Array.from({ length: n + 1 }, (_, i) => { const [u, v] = line(i / n); const nn = G.normal(at, u, v, away); return { p: add(at(u, v), mul(nn, lift)), n: nn }; });
    S.sweep(name, { pts: q.map((x) => x.p), seg: n, sides, round, ao: 0.25, skin, width: typeof w === 'function' ? w : () => w, thick: t, up: (x) => spline(q.map((y) => y.n), x), paint: ({ top, side }) => ({ m, s: s + 0.1 * top - 0.1 * Math.abs(side) ** 3 }) });
  };
  /** Short stitches along line(t) on a sheet. */
  G.stitches = (name, at, line, { n, len = 0.5, w = 0.09, m, s = 0.8, lift = 0.16, skin }) => { for (let i = 0; i < n; i++) { const a = (i + 0.5 - len / 2) / n; const b = (i + 0.5 + len / 2) / n; G.band(`${name} ${i}`, at, (t) => line(mix(a, b, t)), { w, t: 0.06, lift, n: 1, sides: 4, m, s, skin }); } };
  /**
   * A plait as one carved rope: chevron lobes left and right of the line `pts`, `w(t)` half its width. `front` the way it faces.
   */
  G.plait = (name, pts, { w, n = 9, front = [0, -1, 0], m = 'hair', skin, tris = 900, s = 0.52, flat = 0.72 }) => {
    const W = typeof w === 'function' ? w : () => w; const masses = []; const mid = []; const lo = [1e9, 1e9, 1e9]; const hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i <= 24; i++) { const p = spline(pts, i / 24); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k] - W(i / 24) * 1.7); hi[k] = Math.max(hi[k], p[k] + W(i / 24) * 1.7); } }
    const frame = (t) => { const e = 0.01; const d = unit(sub(spline(pts, Math.min(1, t + e)), spline(pts, Math.max(0, t - e)))); const f = typeof front === 'function' ? front(t) : front; const x = unit(cross(d, f)); return { c: spline(pts, t), d, x, f: unit(cross(x, d)) }; };
    for (let i = 0; i < n * 2; i++) {
      const t = Math.min(0.985, (i + 0.3) / (n * 2)); const o = i % 2 ? 1 : -1; const F = frame(t); const r = W(t); const step = 0.95 * r;
      const at = (x, y, z) => add(F.c, add(add(mul(F.x, x * r * o), mul(F.d, y * step)), mul(F.f, z * r)));
      masses.push([[cone(at(0.62, -0.75, -0.02), at(0.5, 0.05, 0.12), r * 0.5, r * 0.56), cone(at(0.5, 0.05, 0.12), at(-0.12, 0.8, 0.16), r * 0.56, r * 0.34)], 0.05]);
    }
    for (let i = 0; i < 12; i++) mid.push(cone(spline(pts, i / 12), spline(pts, (i + 1) / 12), W(i / 12) * flat * 0.72, W((i + 1) / 12) * flat * 0.72));
    return T.garment(name, { lo, hi, h: 0.17, tris, ao: 0.55, crease: 0.9, skin, m, add: [[mid, 0], ...masses], paint: (p, nn, { cav, ridge }) => ({ m, s: s - 1.0 * cav + 0.5 * (ridge - 0.3) + 0.12 * nn[2] - 0.08 * nn[1] }) });
  };
  /**
   * Hair combed over the skull in one relief sheet, from the parting (on azimuth `part`) down and all of it bending in to `root` [azimuth, elevation]: `from` / `to` the
   * azimuths of its two edges, `strands` how many it falls into.
   */
  G.mane = (name, { from, to, root, strands, nu, nv, tris, skin, m = 'hair', part = -16, lift = 0.56, relief = 0.34, gather = 1.35 }) => {
    // what shows between two strands is hair, never the sky: the cap under it is dropped as buried, so this one stays
    const k = P.k; const lo = P.h([-5, -4.6, -4]); const hi = P.h([5, 5.8, 5.8]);
    T.garment(`${name} under`, { lo, hi, h: 0.3, tris: 260, whole: true, skin, m, ao: 0.2, add: [[ell([4.42 * k, 4.84 * k, 4.67 * k], P.h([0, 0.55, 0.75])), 0]], cut: (x, y, z) => Math.max(P.C[2] - 2.6 * k + 0.9 * (P.C[1] + 1.2 * k - y) - z, P.C[1] - 1.6 * k - y), paint: () => ({ m, s: 0.3 }) });
    const memo = new Map(); const mid = add(P.C, [0, 0.6, 0.2]);
    const pathOf = (u) => { let q = memo.get(u); if (q) return q; const a = mix(from, to, u); const far = Math.abs(a - root[0]) / 140;
      const w = Math.abs(u - 0.5) * 2; const e0 = mix(96, 58, w); const L = [[0, 0, 0], [0.04, 54, 1], [0.12 + 0.06 * far, 25, 1], [0.36 + 0.16 * far, -2 - 16 * far, 1], [0.68 + 0.16 * far, -21 - 17 * far, 1.1], [1, root[1], 0]];
      q = L.map(([k, e, l], i) => (i === 0 ? T.scalpAt(e0 < 90 ? part : part + 180, e0 < 90 ? e0 : 180 - e0, 0.25) : T.scalpAt(mix(a, root[0], k), e, i === 5 ? gather : l * lift)).p); memo.set(u, q); return q; };
    const strand = (u, v) => { const g = (u + 0.01 * Math.sin(v * 6 + u * 21)) * strands + 0.3 * Math.sin(u * 27); const k = g - Math.floor(g); return { r: Math.max(0, 1 - Math.abs(2 * k - 1) ** 2.4), id: Math.abs(Math.sin(Math.floor(g) * 12.9898 + 4.1) * 43758.5453) % 1 }; };
    const at = (u, v) => { const p = spline(pathOf(u), v); const q = strand(u, v); return add(p, mul(unit(sub(p, mid)), relief * q.r * (0.6 + 0.4 * q.id) * ss(0, 0.2, v) * (1 - 0.5 * ss(0.85, 1, v)))); };
    T.M.sheet(name, { nu, nv, at, tris, error: 0.02, colour: 0.4, rim: 0, back: false, whole: true, thick: () => 0.1, ao: 0.4, out: (p) => sub(p, mid), skin, paint: ({ u, v, back }) => { const q = strand(u, v); return { m, s: back ? 0.2 : 0.36 + 0.18 * q.r + 0.12 * (q.id - 0.5) + 0.2 * Math.exp(-(((v - 0.3 - 0.03 * q.id) / 0.07) ** 2)) * q.r - 0.08 * ss(0.6, 1, v) }; } });
  };
  /** Which way a sleeve runs, and the point `k` (0 shoulder .. 1 elbow .. 2 wrist) of an arm. */
  G.upper = (s) => unit(sub(J.elbow[s], J.shoulder[s])); G.lower = (s) => unit(sub(J.wrist[s], J.elbow[s]));
  G.armAt = (s, k) => (k <= 1 ? add(J.shoulder[s], mul(sub(J.elbow[s], J.shoulder[s]), k)) : add(J.elbow[s], mul(sub(J.wrist[s], J.elbow[s]), k - 1)));
  G.forearm = (s, { r = 1, m = 'skin', from = -1.6, tris = 300, paint } = {}) => T.garment(`forearm ${s}`, { lo: [Math.min(sg(s) * 4, sg(s) * 9.4), -3, J.wrist[s][2] - 0.8], hi: [Math.max(sg(s) * 4, sg(s) * 9.4), 3, J.elbow[s][2] + 2.4], h: 0.18, tris, m, ao: 0.4, skin: T.near([`arm${s}`, `fore${s}`]),
    add: [[cone(add(J.elbow[s], mul(G.upper(s), from)), J.elbow[s], 0.98 * r, 0.9 * r), 0], [cone(J.elbow[s], J.wrist[s], 0.92 * r, 0.66), 0.4], [ell([0.95 * r, 0.95 * r, 1.5], G.armAt(s, 1.28)), 0.6]],
    paint: paint ?? ((p, n, { cav }) => ({ m, s: 0.76 - 0.6 * cav + 0.05 * n[2] })) });
  return G;
}

// What the forager and the stonewright share: people who work outdoors with their hands. Patches sewn on by themselves, square buckles,
// lines laid on cloth, the small lines that years of sun leave round the eyes, boots with nails in them.
import { across, add, cloth, cross, dot, mix, mul, only, sg, spline, sub, unit, wind } from './_human.mjs';

/** The nearest point of a field's skin to p, for places a straight ray would graze. */
export const settle = (f, p, off = 0) => { let q = p; for (let i = 0; i < 12; i++) q = sub(q, mul(f.grad(...q), Math.max(-1.2, Math.min(1.2, f.at(...q))))); return off ? add(q, mul(f.grad(...q, 0.4), off)) : q; };
/** A cast square buckle at `at`, its face along `n`. */
export const buckle = (S, name, at, n, w, hh, skin, m = 'brass') => {
  const Y = across([0, 0, 1], n); const X = cross(Y, n); const e = (q) => Math.sign(q) * Math.abs(q) ** 0.45;
  const pts = Array.from({ length: 15 }, (_, i) => { const a = ((i - 0.5) / 12) * Math.PI * 2; return add(at, add(mul(X, e(Math.cos(a)) * w), mul(Y, e(Math.sin(a)) * hh))); });
  S.sweep(name, { pts, seg: 12, sides: 4, caps: false, round: 1, ao: 0.2, skin, up: () => n, width: () => 0.13, thick: 0.13, paint: ({ top }) => ({ m, s: 0.68 + 0.22 * top }) });
};

/** A patch on field `f`, seen from the front (`dir` -1) or the back (1): centre [x, z], half sizes, a slant, and big stitches over its edge. */
export const patch = (T, name, f, { at: [cx, cz], w = 1, h: hh = 1, slant = 0.1, m, s = 0.6, thread = 'thread', skin, dir = -1, th = 0.16, n = 3, tris = 130 }) => {
  const uv = (x, z) => { const a = x - cx; const b = z - cz; return [a - slant * b, b + slant * a]; };
  T.panel(name, f, { lo: [cx - w - 0.9, dir < 0 ? -9 : 0.3, cz - hh - 0.9], hi: [cx + w + 0.9, dir < 0 ? -0.3 : 9, cz + hh + 0.9], th, tris, m, skin, paint: cloth(m, { s }), cut: (x, y, z) => { const [u, v] = uv(x, z); return Math.max(Math.abs(u) - w, Math.abs(v) - hh, dir < 0 ? y + 0.4 : 0.4 - y); } });
  const pt = (u, v) => { const k = 1 / (1 + slant * slant); return settle(f, [cx + (u + slant * v) * k, dir * 2.6, cz + (v - slant * u) * k]); };
  for (let i = 0; i < n * 4; i++) { const e = (((i % n) + 0.5) / n) * 2 - 1; const side = Math.floor(i / n); const [u, v, du, dv] = [[e * w, hh, 0, 1], [w, e * hh, 1, 0], [e * w, -hh, 0, 1], [-w, e * hh, 1, 0]][side];
    T.line(`${name} stitch${i}`, f, [pt(u - du * 0.24, v - dv * 0.24), pt(u + du * 0.22, v + dv * 0.22)], { w: 0.075, m: thread, s: 0.8, seg: 1, lift: th + 0.07, skin, ao: 0 }); }
};

/** Crow's feet and a fold under each eye. `deep` 0..1 how many summers. */
export const sunLines = (T, k, s, { deep = 1, x = 3.0, z = -0.5 } = {}) => {
  const o = sg(s);
  for (const [i, [z0, z1, l]] of [[0.36, 0.62, 0.42], [0.08, 0.1, 0.52], [-0.2, -0.42, 0.4]].entries()) T.strip(`crow ${s}${i}`, { joint: 'head', lift: 0.045 * k, m: 'skin', s: 0.42, n: 5, edge: (t) => { const a = mix(x, x + l * deep, t); const b = z + mix(z0, z1, t); const w = 0.05 * Math.sin(Math.PI * mix(0.12, 1, t)) + 0.004; return [[o * a, b - w], [o * a, b + w]]; } });
  T.strip(`bag ${s}`, { joint: 'head', lift: 0.03 * k, m: 'skin', s: 0.5, n: 8, edge: (t) => { const a = mix(1.1, 2.75, t); const b = z - 1.12 - 0.22 * Math.sin(Math.PI * t) + 0.08 * t; const w = 0.06 * deep * Math.sin(Math.PI * t) + 0.004; return [[o * a, b - w], [o * a, b + w]]; } });
};

/** Laces up the front of a boot made by T.boot, and nails along the edge of its sole. */
export const laces = (T, b, s, { rows = 3, z0 = 2.35, dz = 0.85, m = 'thread', wide = 0.6, front }) => { const w = b.place.p; for (let i = 0; i < rows; i++) { const z = z0 + i * dz; const y = front(z); T.tube(`lace ${s}${i}`, [w([-wide, y + 0.25, z]), w([0, y - 0.05, z + 0.1]), w([wide, y + 0.25, z])], { r: 0.13, seg: 4, sides: 4, m, s: 0.65, skin: z > 2.6 ? only(`shin${s}`) : only(`foot${s}`) }); } };
export const studs = (T, b, s, list, { r = 0.17, m = 'steel' } = {}) => list.forEach(([x, y, z, out], i) => T.ball(`stud ${s}${i}`, b.place.p([x, y, z]), r, { m, s: 0.68, out: b.place.n(unit(out)), flat: 0.6, seg: 5, rings: 3, ao: 0.1, skin: only(`foot${s}`) }));

/** Leather round the armholes of a sleeveless garment `f0` (the uncut field) whose cut lies at |x| = hole(z). */
export const armholes = (S, f0, hole, { z, y = 0.25, m = 'leather', s = 0.58, skin, r = 0.2 }) => { for (const side of [1, -1]) {
  const c = [side * hole(z), y, z]; const pts = Array.from({ length: 19 }, (_, i) => { const a = ((i - 1) / 16) * Math.PI * 2; const e = [0, Math.cos(a), Math.sin(a)]; let p = c; for (let q = 0; q < 70; q++) { if (f0.at(...p) > -0.03) break; p = add(p, mul(e, 0.08)); p = [side * hole(p[2]), p[1], p[2]]; } return p; });
  S.sweep(`armhole ${side}`, { pts, seg: 18, sides: 5, caps: false, round: 1, ao: 0.35, skin, up: (t) => unit(sub(spline(pts, t), c)), width: () => r, paint: ({ top }) => ({ m, s: s + 0.2 * top }) }); } };

/** A sheet with thickness: at(u, v) its outer face, u across, v down; the rim is a band of its own, so an edge stays crisp. paint({ n, u, w, face: 'out' | 'in' | 'rim', dir }). */
export const slab = (T, name, { at, nu = 8, nv = 4, th = 0.3, out, paint, skin, ao = 0.45, inner = true, closed = false }) => {
  const v = []; const I = []; const n1 = nu + 1; const G = [];
  for (let c = 0; c <= nv; c++) for (let a = 0; a < n1; a++) {
    const u = a / nu; const w = c / nv; const e = 0.012; const p = at(u, w);
    const du = sub(at(closed ? u + e : Math.min(1, u + e), w), at(closed ? u - e : Math.max(0, u - e), w)); const dv = sub(at(u, Math.min(1, w + e)), at(u, Math.max(0, w - e)));
    let n = unit(cross(du, dv)); if (dot(n, out(p, u, w)) < 0) n = mul(n, -1);
    G.push({ p, n, u, w, b: sub(p, mul(n, th)) });
  }
  const quad = (o) => { for (let c = 0; c < nv; c++) for (let a = 0; a < nu; a++) { const q = o + c * n1 + a; I.push(q, q + n1, q + 1, q + 1, q + n1, q + n1 + 1); } };
  for (const g of G) v.push({ p: g.p, n: g.n, ...paint({ ...g, face: 'out' }), skin: skin(g.p) }); quad(0);
  if (inner) { const o = v.length; for (const g of G) v.push({ p: g.b, n: mul(g.n, -1), ...paint({ ...g, face: 'in' }), skin: skin(g.p) }); quad(o); }
  const edge = (list, dir) => { const o = v.length; for (const [i, i2] of list) { const g = G[i]; const n = unit(sub(g.p, G[i2].p)); for (const p of [g.p, g.b]) v.push({ p, n, ...paint({ ...g, face: 'rim', dir }), skin: skin(g.p) }); } for (let i = 0; i < list.length - 1; i++) { const a = o + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } };
  const row = (c, c2) => Array.from({ length: n1 }, (_, a) => [c * n1 + a, c2 * n1 + a]); const col = (a, a2) => Array.from({ length: nv + 1 }, (_, c) => [c * n1 + a, c * n1 + a2]);
  edge(row(0, 1), 'top'); edge(row(nv, nv - 1), 'hem'); if (!closed) { edge(col(0, 1), 'l'); edge(col(n1 - 1, n1 - 2), 'r'); }
  wind(v, I); T.M.push(name, v, I, { ao, whole: true });
};

/** A raw crystal: a six-sided prism with a crooked point, every facet flat. */
export const crystal = (T, name, at, dir, len, r, { m = 'crystal', skin, glow = 0.28, turn = 0 } = {}) => {
  const Z = unit(dir); const X = across(Math.abs(Z[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], Z); const Y = cross(Z, X); const L = unit([-0.4, -0.55, 0.75]); const v = []; const I = [];
  const pt = (a, q, z) => add(at, add(add(mul(X, Math.cos(a) * q), mul(Y, Math.sin(a) * q)), mul(Z, z))); const A = (i) => turn + (i / 6) * Math.PI * 2; const tip = add(pt(turn + 1, r * 0.25, len), [0, 0, 0]);
  const face = (ps, lift) => { let n = unit(cross(sub(ps[1], ps[0]), sub(ps[2], ps[0]))); if (dot(n, sub(ps[0], at)) < 0 && dot(n, sub(ps[2], at)) < 0) n = mul(n, -1); const o = v.length; ps.forEach((p, i) => v.push({ p, n, m, s: 0.5 + 0.34 * dot(n, L) + lift[i], glow, skin: skin(at), ao: 0.2 })); for (let i = 1; i < ps.length - 1; i++) I.push(o, o + i, o + i + 1); };
  for (let i = 0; i < 6; i++) { const [a, b] = [A(i), A(i + 1)]; const h = (q) => len * (0.62 + 0.08 * Math.sin(q * 2 + turn)); const [p, q] = [pt(a, r, h(a)), pt(b, r, h(b))]; face([pt(a, r * 0.8, -len * 0.15), pt(b, r * 0.8, -len * 0.15), q, p], [-0.25, -0.25, 0.02, 0.02]); face([p, q, tip], [0.06, 0.06, 0.26]); }
  wind(v, I); T.M.push(name, v, I, { ao: 0.2, whole: true });
};

// What the foreman and the lineman share: cloth as an ellipse per height, sheets with thickness, a grown man's eye.
import { across, add, cross, dot, field, mix, mul, rbox, sg, ss, sub, unit, wind } from './_human.mjs';

export const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
/** Values along z, eased between keys [[z, v…], …] (rising). */
export const keyed = (keys) => (z) => {
  if (z <= keys[0][0]) return keys[0].slice(1);
  for (let i = 1; i < keys.length; i++) if (z <= keys[i][0]) { const [a, b] = [keys[i - 1], keys[i]]; const t = (z - a[0]) / (b[0] - a[0]); const e = mix(t, t * t * (3 - 2 * t), 0.5); return a.slice(1).map((v, k) => mix(v, b[k + 1], e)); }
  return keys[keys.length - 1].slice(1);
};
/** Cloth hanging round the body: keys [[z, rx, ry, middle y], …]. */
export const bell = (keys) => {
  const at = keyed(keys); const lo = keys[0][0]; const hi = keys[keys.length - 1][0]; const R = Math.max(...keys.map((k) => Math.max(k[1], k[2] + Math.abs(k[3]))));
  return { lo: [-R, -R, lo], hi: [R, R, hi], d: (x, y, z) => { const [rx, ry, cy] = at(z); const b = y - cy; const k0 = Math.hypot(x / rx, b / ry); const k1 = Math.hypot(x / (rx * rx), b / (ry * ry)); return Math.max(k1 < 1e-5 ? -Math.min(rx, ry) : (0.9 * k0 * (k0 - 1)) / k1, lo - z, z - hi); } };
};
export const az = (x, y) => Math.atan2(x, -y);   // 0 the front, + their left

/** Where a ray first meets a field, or where it comes nearest to it. */
export const reach = (f, from, dir) => { let best = from; let m = 9; for (let t = 0; t < 9; t += 0.06) { const p = add(from, mul(dir, t)); const d = f.at(...p); if (d < 0) return p; if (d < m) { m = d; best = p; } } return best; };

/** A sheet with thickness: at(u, v) its outer face, u across, v down; the rim is a band of its own, so a worn edge stays crisp. */
export const slabs = (T) => (name, { at, nu = 8, nv = 8, th = 0.3, out, paint, skin, ao = 0.45, inner = true, closed = false }) => {
  const v = []; const I = []; const n1 = nu + 1; const G = [];
  for (let c = 0; c <= nv; c++) for (let a = 0; a < n1; a++) {
    const u = a / nu; const w = c / nv; const e = 0.012; const p = at(u, w);
    const du = sub(at(closed ? u + e : Math.min(1, u + e), w), at(closed ? u - e : Math.max(0, u - e), w)); const dv = sub(at(u, Math.min(1, w + e)), at(u, Math.max(0, w - e)));
    let n = unit(cross(du, dv)); if (dot(n, out(p, u, w)) < 0) n = mul(n, -1);
    G.push({ p, n, u, w, b: sub(p, mul(n, th)) });
  }
  const quad = (o) => { for (let c = 0; c < nv; c++) for (let a = 0; a < n1 - 1; a++) { const q = o + c * n1 + a; I.push(q, q + n1, q + 1, q + 1, q + n1, q + n1 + 1); } };
  for (const g of G) v.push({ p: g.p, n: g.n, ...paint({ ...g, face: 'out' }), skin: skin(g.p, g) }); quad(0);
  if (inner) { const o = v.length; for (const g of G) v.push({ p: g.b, n: mul(g.n, -1), ...paint({ ...g, face: 'in' }), skin: skin(g.p, g) }); quad(o); }
  const edge = (list, dir) => { const o = v.length; for (const [i, i2] of list) { const g = G[i]; const n = unit(sub(g.p, G[i2].p)); for (const p of [g.p, g.b]) v.push({ p, n, ...paint({ ...g, face: 'rim', dir }), skin: skin(g.p, g) }); } for (let i = 0; i < list.length - 1; i++) { const a = o + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } };
  const row = (c, c2) => Array.from({ length: n1 }, (_, a) => [c * n1 + a, c2 * n1 + a]); const col = (a, a2) => Array.from({ length: nv + 1 }, (_, c) => [c * n1 + a, c * n1 + a2]);
  edge(row(0, 1), 'top'); edge(row(nv, nv - 1), 'hem'); if (!closed) { edge(col(0, 1), 'l'); edge(col(n1 - 1, n1 - 2), 'r'); }
  wind(v, I); T.M.push(name, v, I, { ao });
};
/** A flaring hoop round a limb, from h0 to h1 along `z` from `at`. */
export const hoops = (slab) => (name, at, z, { h0, h1, r0, r1, belly = 0, nu = 16, nv = 3, th = 0.24, inner = true, skin, paint, ao = 0.4 }) => {
  const f = across([0, -1, 0], z); const c = cross(z, f);
  slab(name, { nu, nv, th, closed: true, ao, inner, skin, paint, out: (p) => { const q = sub(p, at); return sub(q, mul(z, dot(q, z))); }, at: (u, w) => { const a = u * Math.PI * 2; const r = mix(r0, r1, w) + belly * Math.sin(Math.PI * w); return add(add(at, mul(z, mix(h0, h1, w))), add(mul(f, Math.cos(a) * r), mul(c, Math.sin(a) * r))); } });
};

/** A grown man's eye: smaller than a child's, a heavier upper lid, a crisp iris both lids cut, and the lash line that waits for a blink. */
export function manEye(T, k, s, { X = 1.92, Z = -0.36, W = 1.02, up = 0.86, down = 0.68, tilt = 0.06, r = [0.68, 0.78], pupil = 0.33, lash = 0.19, fold = 0.32 } = {}) {
  const o = sg(s); const joint = `eye${s}`; const n = 24;
  const top = (u) => up * Math.max(0, 1 - Math.abs(u / W) ** 2.5) ** 0.62 + tilt * u; const bot = (u) => -down * Math.max(0, 1 - Math.abs(u / W) ** 2.3) ** 0.75 + tilt * u;
  const uv = (x, z) => [o * x - X, z - Z]; const at = (u, v) => [o * (X + u), Z + v]; const inEye = (x, z, m = 0) => { const [u, v] = uv(x, z); return Math.abs(u) < W - m && v < top(u) - m && v > bot(u) + m; };
  T.fan(`${joint} white`, { cx: at(0, 0)[0], cz: Z, inside: inEye, lift: 0.075 * k, rings: 3, joint, n, paint: (_, x, z) => { const [u, v] = uv(x, z); return { m: 'eyeW', s: 0.9 - 0.5 * ss(0.35, 1, v / Math.max(0.2, top(u))) }; } });
  const [ix, iz] = at(-0.06, 0.02); const disc = (rx, rz) => (x, z) => inEye(x, z, 0.02) && Math.hypot((x - ix) / rx, (z - iz) / rz) < 1;
  T.fan(`${joint} iris`, { cx: ix, cz: iz, rings: 3, n, lift: 0.11 * k, joint, inside: disc(...r), paint: (_, x, z) => { const q = Math.hypot((x - ix) / r[0], (z - iz) / r[1]); return { m: 'iris', s: q > 0.86 ? 0.04 : 0.56 - 0.42 * ((z - iz) / r[1]) - 0.1 * q, glow: 0.05 }; } });
  T.fan(`${joint} pupil`, { cx: ix, cz: iz, n: 14, rings: 1, lift: 0.14 * k, joint, inside: disc(pupil, pupil * 1.25), paint: () => ({ m: 'ink', s: 0.05 }) });
  T.fan(`${joint} glint`, { cx: ix - 0.22, cz: iz + 0.3, n: 10, rings: 1, R: 1, lift: 0.175 * k, joint, inside: (x, z) => Math.hypot((x - ix + 0.22) / 0.2, (z - iz - 0.3) / 0.22) < 1, paint: () => ({ m: 'shine', s: 1, glow: 0.3 }) });
  T.strip(`${joint} lash`, { joint, lift: 0.17 * k, m: 'ink', s: 0.14, n: 14, puff: 0.03, edge: (t) => { const u = mix(-W * 0.99, W * 0.99, t); const v = top(u); return [at(u, v - 0.06), at(u, v + lash * Math.sin(Math.PI * mix(0.12, 0.9, t)))]; } });
  T.strip(`${joint} low`, { joint, lift: 0.12 * k, m: 'skin', s: 0.16, n: 10, edge: (t) => { const u = mix(-W * 0.7, W * 0.97, t); const v = bot(u); const w = 0.08 * Math.sin(Math.PI * mix(0.05, 0.92, t)); return [at(u, v - w), at(u, v + 0.02)]; } });
  T.strip(`${joint} shut`, { joint: 'head', lift: 0.045 * k, m: 'ink', s: 0.15, n: 12, edge: (t) => { const u = mix(-W * 0.88, W, t); const v = -0.05 - 0.2 * (1 - (u / W) ** 2) + tilt * u; const q = 0.04 + 0.085 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.12)); return [at(u, v - q), at(u, v + q)]; } });
  if (fold) T.strip(`lid fold ${s}`, { joint: 'head', lift: 0.06 * k, m: 'skin', s: (t) => 0.62 - 0.1 * t, n: 12, puff: 0.14 * k, edge: (t) => { const u = mix(-W * 0.95, W * 1.2, t); const v = top(Math.min(u, W * 0.98)) + 0.17 - 0.1 * ss(0.7, 1, t); const w = fold * Math.sin(Math.PI * mix(0.08, 0.97, t)) ** 0.7; return [at(u, v), at(u, v + w)]; } });
}
export { field, rbox };

// The sculpting kernel for creatures authored as sculpt/<id>.mjs instead of scad/<id>.scad (sculpt-build.mjs builds them,
// README "Sculpted creatures"). Where OpenSCAD hulls hard-edged ellipsoids, a sculpt blends signed distance fields into
// one smooth skin, sweeps curved fur locks, cloth and horns along splines, and paints every vertex from a colour ramp
// that baked ambient occlusion and the surface's own creases shade.
//
// Same frame as the scads: Z up, the creature faces -Y, +X is its own left, about 40 units tall, feet on z = 0.
//
//   const f = field([lo], [hi], voxel);  f.add(ell([rx, ry, rz], at), k)   union, k = the blend radius
//                                        f.sub(prim, k) / f.and(prim, k)   carve / keep the overlap
//                                        f.warp(lo, hi, (x, y, z) => d)    push the surface out by d (folds, ridges)
//   S.surface(f, { tris, paint, skin })  the field's skin, cut to `tris` triangles
//   S.sweep({ pts, ... })                a tube, horn, ribbon or lock along a spline
//   paint(p, n, info) => { m: ramp name, s: 0..1 along it, glow? }     skin(p, info) => [[joint, weight], …]
import { MeshoptSimplifier } from 'meshoptimizer';

await MeshoptSimplifier.ready;

export const DEG = Math.PI / 180;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Smoothstep between two edges (e0 > e1 falls). */
export const ss = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
export const mirrorX = (p) => [-p[0], p[1], p[2]];
/** A seeded 0..1 generator (mulberry32): the same creature on every build. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/**
 * Puts a part built in its own frame into the creature's: `axes` are where its x, y and z axes point, `at` its origin.
 * Mirrored axes (a right hand from the left one's field) turn the triangles over.
 */
export function placeAt(at, axes, k = 1) {
  const [X, Y, Z] = axes.map(unit);
  const n = (v) => add(add(mul(X, v[0]), mul(Y, v[1])), mul(Z, v[2]));
  return { p: (v) => add(at, mul(n(v), k)), n, mirrored: dot(cross(X, Y), Z) < 0 };
}
/** The component of v at right angles to the unit vector t, normalised. */
export const across = (v, t) => unit(sub(v, mul(t, dot(v, t))));

// ---- distance primitives: { d(x, y, z), lo, hi } ---------------------------------------------------------------------

const boxOf = (pts, r) => ({
  lo: [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k])) - r),
  hi: [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])) + r),
});

/** An ellipsoid of radii r at p, optionally turned by the frame `basis` (rows: its own x, y, z axes). */
export function ell(r, p, basis = null) {
  const R = Math.max(...r);
  const [rx, ry, rz] = r;
  const d = (x, y, z) => {
    let a = x - p[0]; let b = y - p[1]; let c = z - p[2];
    if (basis) { const q = [a, b, c]; a = dot(basis[0], q); b = dot(basis[1], q); c = dot(basis[2], q); }
    const k0 = Math.hypot(a / rx, b / ry, c / rz);
    const k1 = Math.hypot(a / (rx * rx), b / (ry * ry), c / (rz * rz));
    return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  };
  return { d, ...(basis ? boxOf([p], R) : { lo: sub(p, r), hi: add(p, r) }) };
}

/** A capsule from a to b with end radii ra and rb. */
export function cone(a, b, ra, rb = ra) {
  const ba = sub(b, a);
  const l2 = Math.max(1e-9, dot(ba, ba));
  const rr = ra - rb;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const d = (x, y, z) => {
    const px = x - a[0]; const py = y - a[1]; const pz = z - a[2];
    const t = px * ba[0] + py * ba[1] + pz * ba[2];
    const w = t - l2;
    const qx = px * l2 - ba[0] * t; const qy = py * l2 - ba[1] * t; const qz = pz * l2 - ba[2] * t;
    const x2 = qx * qx + qy * qy + qz * qz;
    const y2 = t * t * l2;
    const z2 = w * w * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(w) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(t) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(x2 * a2 * il2) + t * rr) * il2 - ra;
  };
  return { d, ...boxOf([a, b], Math.max(ra, rb)) };
}

/** A box of half extents h, edges rounded by r, in the frame `basis` at p. */
export function rbox(h, p, r = 0.3, basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
  const d = (x, y, z) => {
    const q = [x - p[0], y - p[1], z - p[2]];
    const a = Math.abs(dot(basis[0], q)) - h[0] + r; const b = Math.abs(dot(basis[1], q)) - h[1] + r; const c = Math.abs(dot(basis[2], q)) - h[2] + r;
    return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r;
  };
  return { d, ...boxOf([p], len(h)) };
}

/** The same primitive on the other side of the body. */
export const flip = (q) => ({ d: (x, y, z) => q.d(-x, y, z), lo: [-q.hi[0], q.lo[1], q.lo[2]], hi: [-q.lo[0], q.hi[1], q.hi[2]] });
/** Both sides at once. */
export const both = (q) => [q, flip(q)];

const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** A sampled distance field over a box; primitives are blended into the samples near them. */
export function field(lo, hi, h) {
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / h) + 1);
  const [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz).fill(8);
  const each = (a, b, m, fn) => {
    const i0 = [0, 1, 2].map((k) => Math.max(0, Math.floor((a[k] - m - lo[k]) / h)));
    const i1 = [0, 1, 2].map((k) => Math.min(n[k] - 1, Math.ceil((b[k] + m - lo[k]) / h)));
    for (let z = i0[2]; z <= i1[2]; z++) for (let y = i0[1]; y <= i1[1]; y++) {
      let o = i0[0] + nx * (y + ny * z);
      for (let x = i0[0]; x <= i1[0]; x++, o++) v[o] = fn(v[o], lo[0] + x * h, lo[1] + y * h, lo[2] + z * h);
    }
  };
  const list = (q) => (Array.isArray(q) ? q : [q]);
  const at = (x, y, z) => {
    const gx = clamp((x - lo[0]) / h, 0, nx - 1.001); const gy = clamp((y - lo[1]) / h, 0, ny - 1.001); const gz = clamp((z - lo[2]) / h, 0, nz - 1.001);
    const ix = gx | 0; const iy = gy | 0; const iz = gz | 0;
    const fx = gx - ix; const fy = gy - iy; const fz = gz - iz;
    const o = ix + nx * (iy + ny * iz); const Z = nx * ny;
    const c = (p) => (v[p] * (1 - fx) + v[p + 1] * fx) * (1 - fy) + (v[p + nx] * (1 - fx) + v[p + nx + 1] * fx) * fy;
    return c(o) * (1 - fz) + c(o + Z) * fz;
  };
  const self = {
    lo, hi, h, n, v, at,
    add(q, k = 0) { for (const p of list(q)) each(p.lo, p.hi, k + 1.6, (d, x, y, z) => smin(d, p.d(x, y, z), k)); return self; },
    sub(q, k = 0) { for (const p of list(q)) each(p.lo, p.hi, k + 0.8, (d, x, y, z) => -smin(-d, p.d(x, y, z), k)); return self; },
    and(q, k = 0) { each(lo, hi, 0, (d, x, y, z) => -smin(-d, -q.d(x, y, z), k)); return self; },
    warp(a, b, fn) { each(a, b, 0, (d, x, y, z) => (Math.abs(d) < 3 ? d - fn(x, y, z, d) : d)); return self; },
    grad(x, y, z, e = h) {
      return unit([at(x + e, y, z) - at(x - e, y, z), at(x, y + e, z) - at(x, y - e, z), at(x, y, z + e) - at(x, y, z - e)]);
    },
  };
  return self;
}

/** Naive surface nets over a field, each vertex then pulled onto the surface. */
function extract(f) {
  const [nx, ny, nz] = f.n;
  const { v, lo, h } = f;
  const id = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const off = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const o = x + nx * (y + ny * z);
    let neg = 0;
    for (let c = 0; c < 8; c++) if (v[o + off[c]] < 0) neg++;
    if (neg === 0 || neg === 8) continue;
    let sx = 0; let sy = 0; let sz = 0; let m = 0;
    for (const [a, b] of E) {
      const da = v[o + off[a]]; const db = v[o + off[b]];
      if ((da < 0) === (db < 0)) continue;
      const t = da / (da - db);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t;
      sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
      m++;
    }
    const p = [lo[0] + (x + sx / m) * h, lo[1] + (y + sy / m) * h, lo[2] + (z + sz / m) * h];
    const g = f.grad(p[0], p[1], p[2]);
    const d = clamp(f.at(p[0], p[1], p[2]), -h * 0.5, h * 0.5);
    id[o] = pos.length / 3;
    pos.push(p[0] - g[0] * d, p[1] - g[1] * d, p[2] - g[2] * d);
  }
  const idx = [];
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (fl) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  const X = 1; const Y = nx; const Z = nx * ny;
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const o = x + nx * (y + ny * z);
    const s = v[o] < 0;
    if (s !== v[o + X] < 0) quad(id[o - Y - Z], id[o - Z], id[o], id[o - Y], !s);
    if (s !== v[o + Y] < 0) quad(id[o - X - Z], id[o - X], id[o], id[o - Z], !s);
    if (s !== v[o + Z] < 0) quad(id[o - X - Y], id[o - Y], id[o], id[o - X], !s);
  }
  return { pos, idx };
}

// ---- splines -----------------------------------------------------------------------------------------------------

/** Points on a centripetal-ish Catmull-Rom curve through `pts` (any dimension), `u` 0..1 over the whole curve. */
export function spline(pts, u) {
  const n = pts.length - 1;
  const t = clamp(u) * n;
  const i = Math.min(n - 1, Math.floor(t));
  const f = t - i;
  const g = (k) => pts[clamp(k, 0, n)];
  const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
  return b.map((_, k) => {
    const m1 = i === 0 ? c[k] - b[k] : (c[k] - a[k]) / 2;
    const m2 = i === n - 1 ? c[k] - b[k] : (d[k] - b[k]) / 2;
    const f2 = f * f; const f3 = f2 * f;
    return (2 * f3 - 3 * f2 + 1) * b[k] + (f3 - 2 * f2 + f) * m1 + (3 * f2 - 2 * f3) * c[k] + (f3 - f2) * m2;
  });
}
export const spline1 = (vals, u) => spline(vals.map((x) => [x]), u)[0];

// ---- the model -----------------------------------------------------------------------------------------------------

/**
 * Collects parts into one mesh. `ramps`: { name: [[at 0..1, '#hex'], …] }, dark to light. Each vertex keeps its ramp and
 * its place on it (`s`), so finish() can shade it with the occlusion of the whole creature before looking the colour up.
 */
export function sculpture(ramps) {
  const R = Object.fromEntries(Object.entries(ramps).map(([k, st]) => [k, st.map(([t, c]) => [t, hex(c)])]));
  const names = Object.keys(R);
  const M = { pos: [], nrm: [], idx: [], mat: [], s: [], glow: [], skin: [], ao: [], occ: [], keep: [], parts: [] };
  // each part's own vertices (`from`, `vertices`), also for the helpers that write into M themselves: whatever came in since the part before it
  let told = 0;
  M.parts.push = (p) => { const n = M.pos.length / 3; Array.prototype.push.call(M.parts, { ...p, from: told, vertices: n - told }); told = n; return M.parts.length; };
  const rgbOf = (m, s) => {
    const st = R[m];
    if (!st) throw new Error(`no ramp '${m}'`);
    const x = clamp(s);
    for (let i = 1; i < st.length; i++) if (x <= st[i][0]) { const t = (x - st[i - 1][0]) / (st[i][0] - st[i - 1][0] || 1); return lerp3(st[i - 1][1], st[i][1], clamp(t)); }
    return st[st.length - 1][1];
  };
  /** Adds an indexed mesh: v = [{ p, n, m, s, glow, skin }], tris = flat indices. `ao` 0..1: how much occlusion shades it. */
  const push = (name, v, tris, { ao = 1, occludes = true, whole = false } = {}) => {
    const base = M.pos.length / 3;
    for (const q of v) {
      M.pos.push(...q.p); M.nrm.push(...unit(q.n)); M.mat.push(names.indexOf(q.m)); M.s.push(q.s ?? 0.9); M.glow.push(q.glow ?? 0); M.ao.push(q.ao ?? ao);
      const all = q.skin.reduce((a, x) => a + x[1], 0);   // a filtered skin may hold slivers only: judge them by their share
      if (!(all > 0)) throw new Error(`${name}: a vertex without weights`);
      const w = q.skin.filter((x) => x[1] > 0.004 * all).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = w.reduce((a, x) => a + x[1], 0) || 1;
      M.skin.push(w.map(([j, x]) => [j, x / sum]));
    }
    for (const i of tris) M.idx.push(base + i);
    M.parts.push({ name, triangles: tris.length / 3 });
    if (!occludes) M.occ.push([M.idx.length - tris.length, M.idx.length]);
    if (whole || !occludes) M.keep.push([M.idx.length - tris.length, M.idx.length]);
    if (M.mat.includes(-1)) throw new Error(`${name}: unknown ramp`);
  };

  return {
    M,
    /** A field's skin, simplified to about `tris` triangles; the shading and the normals hold the detail. */
    surface(name, f, { tris = 2000, paint, skin, ao = 1, crease = 0.9, error = 0.05, keep = null, occludes = true, place = null, colour = 0.7, whole = false }) {
      const raw = extract(f);
      const n = raw.pos.length / 3;
      if (n === 0) throw new Error(`${name}: the field is empty`);
      const P = new Float32Array(raw.pos);
      const A = new Float32Array(n * 6);
      const verts = new Array(n);
      for (let i = 0; i < n; i++) {
        const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
        const g = f.grad(...p, f.h * 0.9);
        // how closed in the surface is (cavity) and how sharp it stands out (ridge), from the field round the point
        const probe = (r) => (r - f.at(p[0] + g[0] * r, p[1] + g[1] * r, p[2] + g[2] * r)) / r;
        const cav = clamp(probe(crease * 0.45) * 0.9 + probe(crease) * 0.9);
        const rr = crease * 0.5;
        const ridge = clamp((f.at(p[0] - g[0] * rr, p[1] - g[1] * rr, p[2] - g[2] * rr) + rr) / rr);
        const q = paint(p, g, { cav, ridge });
        verts[i] = { p, n: g, ...q };
        const c = rgbOf(q.m, q.s ?? 0.9);
        A.set([g[0], g[1], g[2], c[0], c[1], c[2]], i * 6);
      }
      let idx = new Uint32Array(raw.idx);
      if (keep) {
        const out = [];
        for (let t = 0; t < idx.length; t += 3) if ([0, 1, 2].some((k) => keep(verts[idx[t + k]].p))) out.push(idx[t], idx[t + 1], idx[t + 2]);
        idx = new Uint32Array(out);
      }
      const [out] = MeshoptSimplifier.simplifyWithAttributes(idx, P, 3, A, 6, [0.35, 0.35, 0.35, colour, colour, colour], null, tris * 3, error, []);
      const map = new Map();
      const v = [];
      const T = [];
      for (const i of out) {
        if (!map.has(i)) {
          map.set(i, v.length);
          const q = place ? { ...verts[i], p: place.p(verts[i].p), n: place.n(verts[i].n) } : verts[i];
          v.push({ ...q, skin: skin(q.p, q) });
        }
        T.push(map.get(i));
      }
      if (place?.mirrored) for (let t = 0; t < T.length; t += 3) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
      push(name, v, T, { ao, occludes, whole });
      return T.length / 3;
    },
    /**
     * A shape swept along a spline: `pts` its points, `seg` rings of `sides` vertices. `up` (vector or t => vector) is the
     * side that faces out; `width(t)` / `thick(t)` the half extents across and along `up`; `round` 0 (a lens with
     * edges) to 1 (an ellipse). paint({ t, a, side, top, p }) with `a` the angle round the section, `top` 1 on the out side to
     * -1 under it, `side` -1..1 across; skin(p, { t }).
     */
    sweep(name, { pts, seg = 10, sides = 8, up = [0, 0, 1], width, thick = width, round = 1, paint, skin, ao = 1, caps = true, ease = (u) => u, occludes = true, bump = null, weave = false, whole = false }) {
      const v = [];
      const T = [];
      let U = null;
      const rings = [];
      for (let i = 0; i <= seg; i++) {
        const t = ease(i / seg);
        const c = spline(pts, t);
        const e = 0.004;
        const tan = unit(sub(spline(pts, Math.min(1, t + e)), spline(pts, Math.max(0, t - e))));
        const want = typeof up === 'function' ? up(t, tan) : (U ?? up);
        U = across(want, tan);
        const B = cross(tan, U);
        rings.push({ t, c, tan, U, B });
      }
      const at = (r, a) => {
        const ca = Math.cos(a); const sa = Math.sin(a);
        const w = width(r.t); const h = typeof thick === 'function' ? thick(r.t, sa) : thick;
        // a lens: the thickness falls off to an edge at the sides
        const lens = round >= 1 ? sa : Math.sign(sa) * mix(Math.abs(sa) ** 1.6, Math.abs(sa), round);
        const k = bump ? 1 + bump(r.t, a) : 1;
        return add(r.c, add(mul(r.B, ca * w * k), mul(r.U, lens * h * k)));
      };
      for (const r of rings) for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2 + (sides % 2 ? Math.PI / 2 : 0);
        const p = at(r, a);
        const d = 0.02;
        const da = sub(at(r, a + d), at(r, a - d));
        const r2 = { ...r, t: Math.min(1, r.t + d), c: spline(pts, Math.min(1, r.t + d)) };
        const r1 = { ...r, t: Math.max(0, r.t - d), c: spline(pts, Math.max(0, r.t - d)) };
        let n = cross(da, sub(at(r2, a), at(r1, a)));
        if (len(n) < 1e-7) n = add(mul(r.B, Math.cos(a)), mul(r.U, Math.sin(a)));
        n = unit(n);
        const outw = add(mul(r.B, Math.cos(a)), mul(r.U, Math.sin(a)));
        if (dot(n, outw) < 0) n = mul(n, -1);
        const info = { t: r.t, a, top: Math.sin(a), side: Math.cos(a), p, n };
        v.push({ p, n, ...paint(info), skin: skin(p, info) });
      }
      for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) {
        const a = i * sides + j; const b = i * sides + ((j + 1) % sides); const c = a + sides; const d = b + sides;
        // `weave` turns every other quad's diagonal, so a chequered paint reads as scales and not as stripes
        if (weave && (i + j) % 2) T.push(a, b, c, b, d, c); else T.push(a, b, d, a, d, c);
      }
      if (caps) for (const [ring, s] of [[0, -1], [seg, 1]]) {
        const r = rings[ring];
        if (width(r.t) < 0.03) continue;
        const o = v.length;
        const info = { t: r.t, a: 0, top: 0, side: 0, p: r.c, n: mul(r.tan, s) };
        v.push({ p: add(r.c, mul(r.tan, s * 0.35 * width(r.t))), n: mul(r.tan, s), ...paint(info), skin: skin(r.c, info) });
        for (let j = 0; j < sides; j++) { const a = ring * sides + j; const b = ring * sides + ((j + 1) % sides); if (s < 0) T.push(o, b, a); else T.push(o, a, b); }
      }
      // the winding must agree with the normals whichever way `up` turned the section
      let agree = 0;
      for (let t = 0; t < T.length; t += 3) { const [a, b, c] = [v[T[t]], v[T[t + 1]], v[T[t + 2]]]; agree += dot(cross(sub(b.p, a.p), sub(c.p, a.p)), add(a.n, add(b.n, c.n))); }
      if (agree < 0) for (let t = 0; t < T.length; t += 3) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
      push(name, v, T, { ao, occludes, whole });
      return T.length / 3;
    },
    /** Occlusion over the finished creature, then the colours. `floor` darkens towards the ground side. */
    finish({ aoGain = 0.55, lift = 0.1, dirs = 110, res = 300, cull = 0 } = {}) {
      dropSlivers(M);
      const vis = occlusion(M, dirs, res);
      const n = M.pos.length / 3;
      const rgb = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const s = M.s[i] - aoGain * M.ao[i] * (1 - vis[i]) + lift * M.ao[i] * (M.nrm[i * 3 + 2] * 0.5);
        rgb.set(rgbOf(names[M.mat[i]], s), i * 3);
      }
      const buried = cull ? bury(M, vis, cull) : 0;
      return { buried, pos: M.pos, nrm: M.nrm, idx: M.idx, rgb, glow: M.glow, skin: M.skin, vis, parts: Array.from(M.parts), ramp: M.mat.map((m) => names[m]), at: M.s, triangles: M.idx.length / 3 };
    },
  };
}

function dropSlivers(M) {
  const out = [];
  const occ = [];
  const stay = [];
  const inside = (list, t) => list.some(([a, b]) => t >= a && t < b);
  const p = (i) => [M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]];
  for (let t = 0; t < M.idx.length; t += 3) {
    const [a, b, c] = [M.idx[t], M.idx[t + 1], M.idx[t + 2]];
    if (len(cross(sub(p(b), p(a)), sub(p(c), p(a)))) < 1e-5) continue;
    if (inside(M.occ, t)) occ.push(out.length);
    if (inside(M.keep, t)) stay.push(out.length);
    out.push(a, b, c);
  }
  M.idx = out;
  M.ghost = new Set(occ);
  M.stay = new Set(stay);
}

/**
 * Drops triangles no corner of which sees more than `cull` of the sky: roots and flesh deep inside the fur. Parts
 * marked `whole` (a mouth that opens) and those that cast no shadow (wind, which moves against the body) stay complete: what
 * hides them at rest does not hide them for long.
 */
function bury(M, vis, cull) {
  const before = M.idx.length;
  const out = [];
  for (let t = 0; t < before; t += 3) if (M.stay.has(t) || Math.max(vis[M.idx[t]], vis[M.idx[t + 1]], vis[M.idx[t + 2]]) > cull) out.push(M.idx[t], M.idx[t + 1], M.idx[t + 2]);
  M.idx = out;
  return (before - out.length) / 3;
}

/** The share of the sky each vertex sees (0..1): the creature's depth drawn from `dirs` directions, no ray tracing. */
function occlusion(M, dirs, res) {
  const n = M.pos.length / 3;
  const seen = new Float64Array(n);
  const all = new Float64Array(n);
  let R = 0;
  const c = [0, 0, 20];
  for (let i = 0; i < n; i++) R = Math.max(R, len(sub([M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]], c)));
  const k = (res / 2 - 2) / R;
  const X = new Float32Array(n); const Y = new Float32Array(n); const D = new Float32Array(n);
  const zb = new Float32Array(res * res);
  for (let q = 0; q < dirs; q++) {
    const z = 1 - (2 * (q + 0.5)) / dirs;
    const a = q * 2.399963;
    const s = Math.sqrt(1 - z * z);
    const d = [s * Math.cos(a), s * Math.sin(a), z];
    const w = z > 0 ? 1 : 1 + z * 0.75;   // the ground bounces some light back up
    const u = unit(Math.abs(z) > 0.9 ? cross(d, [1, 0, 0]) : cross(d, [0, 0, 1]));
    const v = cross(d, u);
    for (let i = 0; i < n; i++) {
      const p = [M.pos[i * 3] - c[0], M.pos[i * 3 + 1] - c[1], M.pos[i * 3 + 2] - c[2]];
      X[i] = dot(p, u) * k + res / 2; Y[i] = dot(p, v) * k + res / 2; D[i] = dot(p, d);
    }
    zb.fill(-1e9);
    for (let t = 0; t < M.idx.length; t += 3) if (!M.ghost.has(t)) rasterDepth(zb, res, X, Y, D, M.idx[t], M.idx[t + 1], M.idx[t + 2]);
    for (let i = 0; i < n; i++) {
      const c1 = M.nrm[i * 3] * d[0] + M.nrm[i * 3 + 1] * d[1] + M.nrm[i * 3 + 2] * d[2];
      if (c1 <= 0.05) continue;
      const g = c1 * w;
      all[i] += g;
      // step off the surface so it does not shade itself
      const ox = (M.nrm[i * 3] * u[0] + M.nrm[i * 3 + 1] * u[1] + M.nrm[i * 3 + 2] * u[2]) * 0.3 * k;
      const oy = (M.nrm[i * 3] * v[0] + M.nrm[i * 3 + 1] * v[1] + M.nrm[i * 3 + 2] * v[2]) * 0.3 * k;
      const px = clamp(Math.round(X[i] + ox), 0, res - 1); const py = clamp(Math.round(Y[i] + oy), 0, res - 1);
      if (zb[py * res + px] <= D[i] + 0.45 + 0.3 * c1) seen[i] += g;
    }
  }
  return Float32Array.from(seen, (x, i) => (all[i] > 0 ? x / all[i] : 1));
}

function rasterDepth(zb, S, X, Y, D, a, b, c) {
  const ax = X[a]; const ay = Y[a]; const bx = X[b]; const by = Y[b]; const cx = X[c]; const cy = Y[c];
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(area) < 1e-9) return;
  const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); const x1 = Math.min(S - 1, Math.floor(Math.max(ax, bx, cx)));
  const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))); const y1 = Math.min(S - 1, Math.floor(Math.max(ay, by, cy)));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const w0 = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area;
    const w1 = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area;
    const w2 = 1 - w0 - w1;
    if (w0 < 0 || w1 < 0 || w2 < 0) continue;
    const z = w0 * D[a] + w1 * D[b] + w2 * D[c];
    if (z > zb[y * S + x]) zb[y * S + x] = z;
  }
}

export function hex(h) { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); }

/**
 * A quick picture of a finished sculpt (no GPU): smooth normals, one key light, a sky and a rim, 2 x 2 supersampled.
 * `yaw` 30 is the sprites' three-quarter front, 210 their back. Returns raw rgb bytes, S x S.
 */
export function render(mesh, { yaw = 30, pitch = 10, S = 700, centre = [0, 0, 20], span = 46, bg = [0.47, 0.55, 0.5], unlit = false } = {}) {
  const Q = S * 2;
  const cy = Math.cos(yaw * DEG); const sy = Math.sin(yaw * DEG); const cp = Math.cos(pitch * DEG); const sp = Math.sin(pitch * DEG);
  const view = (x, y, z) => { const a = x * cy + y * sy; const b = -x * sy + y * cy; return [a, z * cp + b * sp, b * cp - z * sp]; };
  const n = mesh.pos.length / 3;
  const X = new Float32Array(n); const Y = new Float32Array(n); const D = new Float32Array(n); const N = new Float32Array(n * 3);
  const k = Q / span;
  for (let i = 0; i < n; i++) {
    const p = view(mesh.pos[i * 3] - centre[0], mesh.pos[i * 3 + 1] - centre[1], mesh.pos[i * 3 + 2] - centre[2]);
    X[i] = Q / 2 + p[0] * k; Y[i] = Q / 2 - p[1] * k; D[i] = p[2];
    N.set(view(mesh.nrm[i * 3], mesh.nrm[i * 3 + 1], mesh.nrm[i * 3 + 2]), i * 3);
  }
  const zb = new Float32Array(Q * Q).fill(1e9);
  const img = new Float32Array(Q * Q * 3);
  for (let i = 0; i < Q * Q; i++) img.set(bg, i * 3);
  const L = unit([-0.45, 0.75, -0.6]);
  for (let t = 0; t < mesh.idx.length; t += 3) {
    const a = mesh.idx[t]; const b = mesh.idx[t + 1]; const c = mesh.idx[t + 2];
    const ax = X[a]; const ay = Y[a]; const bx = X[b]; const by = Y[b]; const cx = X[c]; const cyy = Y[c];
    const area = (bx - ax) * (cyy - ay) - (by - ay) * (cx - ax);
    if (area >= -1e-9) continue;   // back faces are culled like in the game (FrontSide)
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); const x1 = Math.min(Q - 1, Math.floor(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cyy))); const y1 = Math.min(Q - 1, Math.floor(Math.max(ay, by, cyy)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const w0 = ((bx - x) * (cyy - y) - (by - y) * (cx - x)) / area;
      const w1 = ((cx - x) * (ay - y) - (cyy - y) * (ax - x)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * D[a] + w1 * D[b] + w2 * D[c];
      const o = y * Q + x;
      if (z >= zb[o]) continue;
      zb[o] = z;
      const m = unit([0, 1, 2].map((j) => w0 * N[a * 3 + j] + w1 * N[b * 3 + j] + w2 * N[c * 3 + j]));
      const gl = w0 * mesh.glow[a] + w1 * mesh.glow[b] + w2 * mesh.glow[c];
      const lit = 0.6 + 0.2 * m[1] + 0.42 * Math.max(0, dot(m, L));
      const rim = 0.16 * (1 - Math.min(1, Math.abs(m[2]))) ** 3;
      const e = unlit ? 1 : mix(lit, 1.12, gl);
      for (let j = 0; j < 3; j++) img[o * 3 + j] = Math.min(1, (w0 * mesh.rgb[a * 3 + j] + w1 * mesh.rgb[b * 3 + j] + w2 * mesh.rgb[c * 3 + j]) * e + (unlit ? 0 : rim));
    }
  }
  const out = Buffer.alloc(S * S * 3);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let j = 0; j < 3; j++) {
    const o = (y * 2 * Q + x * 2) * 3 + j;
    out[(y * S + x) * 3 + j] = Math.round(((img[o] + img[o + 3] + img[o + Q * 3] + img[o + Q * 3 + 3]) / 4) * 255);
  }
  return out;
}

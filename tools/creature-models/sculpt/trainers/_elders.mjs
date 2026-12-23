// Parts the professor, the archivist, the bastion and the champion share: cloth hanging in a bell or as a sheet, an aged eye and its lines,
// hair combed to one point, sleeves, and (for the rigs) cloth that follows the thighs. Cast parts first made for the emberwright and the tidewarden.
import { DEG, SIDES, add, cloth, cone, cross, dot, ell, field, lerp3, mix, mul, only, onto, sg, spline, ss, sub, unit, wind } from './_human.mjs';

/** Values along z, eased between keys [[z, v…], …] (rising). */
export const keyed = (keys) => (z) => {
  if (z <= keys[0][0]) return keys[0].slice(1);
  for (let i = 1; i < keys.length; i++) if (z <= keys[i][0]) { const [a, b] = [keys[i - 1], keys[i]]; const t = (z - a[0]) / (b[0] - a[0]); const e = mix(t, t * t * (3 - 2 * t), 0.5); return a.slice(1).map((v, k) => mix(v, b[k + 1], e)); }
  return keys[keys.length - 1].slice(1);
};
/** Cloth hanging round the body: an ellipse per height, keys [[z, rx, ry, middle y], …]. */
export const bell = (keys) => {
  const at = keyed(keys); const lo = keys[0][0]; const hi = keys[keys.length - 1][0]; const R = Math.max(...keys.map((k) => Math.max(k[1], k[2] + Math.abs(k[3]))));
  return { lo: [-R, -R, lo], hi: [R, R, hi], d: (x, y, z) => { const [rx, ry, cy] = at(z); const b = y - cy; const k0 = Math.hypot(x / rx, b / ry); const k1 = Math.hypot(x / (rx * rx), b / (ry * ry)); return Math.max(k1 < 1e-5 ? -Math.min(rx, ry) : (0.9 * k0 * (k0 - 1)) / k1, lo - z, z - hi); } };
};
/** The angle round the body: 0 the front, + their left. */
export const az = (x, y) => Math.atan2(x, -y);
export const flat = (p) => [p[0], p[1], 0];

/** Weights of hanging cloth: the trunk above `top`, below it four joints `${n}FL/FR/BL/BR`, fully at `low`. */
export const hangW = (trunk, n, top, low, k = 1) => (p) => {
  const t = k * ss(top, low, p[2]); const f = ss(2.6, -2.6, p[1]); const l = ss(-1.8, 1.8, p[0]);
  return [...trunk(p).map(([j, w]) => [j, w * (1 - t)]), [`${n}FL`, t * f * l], [`${n}FR`, t * f * (1 - l)], [`${n}BL`, t * (1 - f) * l], [`${n}BR`, t * (1 - f) * (1 - l)]];
};

export function elder(S, P, T) {
  const { J, k } = P; const E = { sleeves: {} };
  /** A sheet with thickness: at(u, v) its outer face, u across, v down; the rim is its own band. paint({ p, n, u, w, face, dir }). */
  E.slab = (name, { at, nu = 8, nv = 8, th = 0.3, out = flat, paint, skin, ao = 0.45, inner = true, closed = false, whole = false }) => {
    const v = []; const I = []; const n1 = nu + 1; const G = [];
    for (let c = 0; c <= nv; c++) for (let a = 0; a < n1; a++) {
      const u = a / nu; const w = c / nv; const e = 0.012; const p = at(u, w);
      const du = sub(at(closed ? u + e : Math.min(1, u + e), w), at(closed ? u - e : Math.max(0, u - e), w)); const dv = sub(at(u, Math.min(1, w + e)), at(u, Math.max(0, w - e)));
      let n = unit(cross(du, dv)); if (dot(n, out(p, u, w)) < 0) n = mul(n, -1);
      G.push({ p, n, u, w, b: sub(p, mul(n, typeof th === 'function' ? th(u, w) : th)) });
    }
    const quad = (o) => { for (let c = 0; c < nv; c++) for (let a = 0; a < n1 - 1; a++) { const q = o + c * n1 + a; I.push(q, q + n1, q + 1, q + 1, q + n1, q + n1 + 1); } };
    for (const g of G) v.push({ p: g.p, n: g.n, ...paint({ ...g, face: 'out' }), skin: skin(g.p, g) }); quad(0);
    if (inner) { const o = v.length; for (const g of G) v.push({ p: g.b, n: mul(g.n, -1), ...paint({ ...g, face: 'in' }), skin: skin(g.p, g) }); quad(o); }
    const edge = (list, dir) => { const o = v.length; for (const [i, i2] of list) { const g = G[i]; const n = unit(sub(g.p, G[i2].p)); for (const p of [g.p, g.b]) v.push({ p, n, ...paint({ ...g, face: 'rim', dir }), skin: skin(g.p, g) }); } for (let i = 0; i < list.length - 1; i++) { const a = o + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } };
    const row = (c, c2) => Array.from({ length: n1 }, (_, a) => [c * n1 + a, c2 * n1 + a]); const col = (a, a2) => Array.from({ length: nv + 1 }, (_, c) => [c * n1 + a, c * n1 + a2]);
    edge(row(0, 1), 'top'); edge(row(nv, nv - 1), 'hem'); if (!closed) { edge(col(0, 1), 'l'); edge(col(n1 - 1, n1 - 2), 'r'); }
    wind(v, I); T.M.push(name, v, I, { ao, whole });
  };

  /**
   * An aged eye: smaller, a thin lash line under a fold of skin that hangs lower outside, an iris both lids cut, one glint, and the lash line of
   * the shut eye waiting on the skin. `x` / `z` its place, `w` half its width, `up` / `dn` how far it opens, `fold` how heavy the lid.
   */
  E.eye = (s, { x: X = 1.9, z: Z = -0.36, w: W = 0.98, up = 0.78, dn = 0.66, tilt = -0.05, ir = [0.66, 0.76], look = [-0.05, 0], pupil = 1, lash = 0.17, wing = 0, fold = 0.34, foldS = 0.6, iris = 'iris', low = 0.09, glow = 0.05 } = {}) => {
    const o = sg(s); const joint = `eye${s}`; const n = 24;
    const top = (u) => up * Math.max(0, 1 - Math.abs(u / W) ** 2.5) ** 0.62 + tilt * u; const bot = (u) => -dn * Math.max(0, 1 - Math.abs(u / W) ** 2.3) ** 0.75 + tilt * u;
    const uv = (x, z) => [o * x - X, z - Z]; const at = (u, v) => [o * (X + u), Z + v]; const inEye = (x, z, m = 0) => { const [u, v] = uv(x, z); return Math.abs(u) < W - m && v < top(u) - m && v > bot(u) + m; };
    T.fan(`${joint} white`, { cx: at(0, 0)[0], cz: Z, inside: inEye, lift: 0.075 * k, rings: 3, joint, n, paint: (r, x, z) => { const [u, v] = uv(x, z); return { m: 'eyeW', s: 0.9 - 0.5 * ss(0.35, 1, v / Math.max(0.2, top(u))) }; } });
    const [ix, iz] = at(...look); const disc = (rx, rz) => (x, z) => inEye(x, z, 0.02) && Math.hypot((x - ix) / rx, (z - iz) / rz) < 1;
    T.fan(`${joint} iris`, { cx: ix, cz: iz, rings: 3, n, lift: 0.11 * k, joint, inside: disc(...ir), paint: (r, x, z) => { const q = Math.hypot((x - ix) / ir[0], (z - iz) / ir[1]); return { m: iris, s: q > 0.86 ? 0.04 : 0.56 - 0.42 * ((z - iz) / ir[1]) - 0.1 * q, glow }; } });
    T.fan(`${joint} pupil`, { cx: ix, cz: iz, n: 14, rings: 1, lift: 0.14 * k, joint, inside: disc(ir[0] * 0.5 * pupil, ir[1] * 0.52 * pupil), paint: () => ({ m: 'ink', s: 0.05 }) });
    const gx = ix - ir[0] * 0.34; const gz = iz + ir[1] * 0.36;
    T.fan(`${joint} glint`, { cx: gx, cz: gz, n: 10, rings: 1, R: 1, lift: 0.175 * k, joint, inside: (x, z) => Math.hypot((x - gx) / 0.2, (z - gz) / 0.22) < 1, paint: () => ({ m: 'shine', s: 1, glow: 0.3 }) });
    const top2 = (u) => (u <= W * 0.985 ? top(u) : top(W * 0.985) + (u - W * 0.985) * 0.3);
    T.strip(`${joint} lash`, { joint, lift: 0.17 * k, m: 'ink', s: 0.13, n: 16, puff: 0.03, edge: (t) => { const u = mix(-W * 0.99, W * 0.99 + wing, t); const v = top2(u); return [at(u, v - 0.06), at(u, v + lash * Math.sin(Math.PI * mix(0.12, wing ? 0.97 : 0.9, t ** (wing ? 0.75 : 1))))]; } });
    T.strip(`${joint} low`, { joint, lift: 0.12 * k, m: 'skin', s: 0.16, n: 10, edge: (t) => { const u = mix(-W * 0.7, W * 0.97, t); const v = bot(u); const w = low * Math.sin(Math.PI * mix(0.05, 0.92, t)); return [at(u, v - w), at(u, v + 0.02)]; } });
    if (fold) T.strip(`lid fold ${s}`, { joint: 'head', lift: 0.06 * k, m: 'skin', s: (t) => foldS - 0.1 * t, n: 12, puff: 0.5 * fold * k, edge: (t) => { const u = mix(-W * 0.95, W * 1.22, t); const v = top(Math.min(u, W * 0.98)) + lash - 0.02 - 0.12 * ss(0.7, 1, t); const w = fold * Math.sin(Math.PI * mix(0.08, 0.97, t)) ** 0.7; return [at(u, v), at(u, v + w)]; } });
    T.strip(`${joint} shut`, { joint: 'head', lift: 0.045 * k, m: 'ink', s: 0.15, n: 12, edge: (t) => { const u = mix(-W * 0.88, W, t); const v = -0.04 - 0.24 * (1 - (u / W) ** 2) + tilt * u; const q = 0.04 + 0.08 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.12)); return [at(u, v - q), at(u, v + q)]; } });
  };
  /** A fine line on the face through points [[x, z], …]. */
  E.crease = (name, pts, { w = 0.06, s = 0.42, m = 'skin', lift = 0.045, n = 8, joint = 'head' } = {}) => T.strip(name, { joint, lift: lift * k, m, s, n, edge: (t) => { const [x, z] = spline(pts, t); const q = w * Math.sin(Math.PI * mix(0.08, 0.94, t)) + 0.004; const d = Math.abs(pts[pts.length - 1][0] - pts[0][0]) < Math.abs(pts[pts.length - 1][1] - pts[0][1]); return d ? [[x - q, z], [x + q, z]] : [[x, z - q], [x, z + q]]; } });
  /** Crow's feet at the outer corner (x, z), the soft fold under the eye, the fold from the nose to the mouth. */
  E.lines = (s, { x = 3.14, z = -0.2, len: L = 0.38, bag = 0.075, bagZ = -1.42, nose = 0.075, tone = 0.42, noseZ = [-1.9, -2.85] } = {}) => {
    const o = sg(s);
    for (const [i, [z0, z1, l]] of [[0.22, 0.42, 0.9], [-0.06, -0.08, 1], [-0.34, -0.6, 0.85]].entries()) E.crease(`crow ${s}${i}`, [[o * x, z + z0], [o * (x + L * l), z + z1]], { w: 0.055, s: tone, n: 4 });
    if (bag) E.crease(`bag ${s}`, [[o * 1.15, bagZ], [o * 2.0, bagZ - 0.26], [o * 2.95, bagZ + 0.08]], { w: bag, s: tone });
    if (nose) E.crease(`fold ${s}`, [[o * 0.85, noseZ[0]], [o * 1.32, mix(...noseZ, 0.45)], [o * 1.5, noseZ[1]]], { w: nose, s: tone });
  };

  /**
   * A plate bent round a limb: from `h0` to `h1` along `z` from `at`, `from`..`to` degrees round it (0 outwards, 90 forwards; the whole way round is a
   * hoop), its hem dipping on the outer side. Edge in `trim`, dark inside.
   */
  E.plate = (name, at, z, { h0, h1, r0, r1, m, trim = m, sk, dip = 0.4, belly = 0.12, base = 0.5, nu = 14, nv = 3, inner = false, from = -180, to = 180, side = 1, flat: fl = 1, fwd = [0, -1, 0], th = 0.2 }) => {
    const f = unit(sub(fwd, mul(z, dot(fwd, z)))); const c = cross(z, f); const o = mul(c, c[0] * side < 0 ? -1 : 1); const closed = to - from >= 359.9;
    E.slab(name, { nu, nv, th, closed, ao: 0.4, inner, whole: true, skin: sk, out: (p) => { const q = sub(p, at); return sub(q, mul(z, dot(q, z))); },
      paint: ({ n, face, w, dir }) => (face === 'rim' ? { m: trim, s: dir === 'hem' ? 0.72 : 0.56 } : face === 'in' ? { m, s: 0.06 } : { m, s: base + 0.24 * n[2] - 0.12 * n[1] + 0.1 * Math.sin(3 * Math.atan2(n[1], n[0]) + 1) + 0.14 * ss(0.75, 1, w) - 0.12 * ss(0.3, 0, w) }),
      at: (u, w) => { const a = mix(from, to, u) * DEG; const q = Math.cos(a); const hh = mix(h0, h1 + dip * Math.max(0, q) ** 2, w); const r = mix(r0, r1, w) + belly * Math.sin(Math.PI * w); return add(add(at, mul(z, hh)), add(mul(f, Math.sin(a) * r * fl), mul(o, q * r))); } });
    if (trim !== m) { const pts = Array.from({ length: nu + 1 }, (_, i) => { const a = mix(from, to, i / nu) * DEG; const q = Math.cos(a); const r = r1 + 0.02; return add(add(at, mul(z, h1 + dip * Math.max(0, q) ** 2)), add(mul(f, Math.sin(a) * r * fl), mul(o, q * r))); }); if (closed) { pts.unshift(pts[nu - 1]); pts.push(pts[2]); }
      S.sweep(`${name} trim`, { pts, seg: nu + (closed ? 2 : 0), sides: 5, caps: !closed, up: (t) => unit(sub(spline(pts, t), at)), ao: 0.25, whole: true, skin: sk, width: () => 0.2, thick: 0.18, paint: ({ top }) => ({ m: trim, s: 0.6 + 0.2 * top }) }); }
  };
  /** Points of a lock combed over the skull from head-local `a` to `b`: `lift(t)` above the scalp. For T.lock's path. */
  E.comb = (a, b, { n = 5, lift = 0.4, bow = 0.4, via = null, end = 1 } = {}) => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n; const q = via ? spline([a, via, b], t) : lerp3(a, b, t); const c = [0, 0.55, 0.75]; const d = unit(sub(q, c)); const e = 1 / Math.hypot(d[0] / 4.3, d[1] / 4.72, d[2] / 4.55);
    const n0 = unit([d[0] / 4.3, d[1] / 4.72, d[2] / 4.55]); const on = add(c, mul(d, e + lift + bow * Math.sin(Math.PI * t)));
    return { p: t > end ? lerp3(on, b, (t - end) / (1 - end)) : on, n: n0 };
  });

  /** A set-in sleeve from the shoulder to `end` (a share of the forearm), closed at the shoulder with a ball. */
  E.dir = Object.fromEntries(SIDES.map((s) => [s, { up: unit(sub(J.elbow[s], J.shoulder[s])), fo: unit(sub(J.wrist[s], J.elbow[s])) }]));
  E.sleeve = (s, { r = [1.5, 1.35, 1.35, 1.45], end = 0.92, m, tris = 420, ball = [1.65, 1.65, 1.6], drop = -0.2, base = 0.58, folds = 0.16, grad = null, vox = 0.22, hollow = 0, paint = null, soft = 1.6 }) => {
    const o = sg(s); const sh = J.shoulder[s]; const el = J.elbow[s]; const wr = J.wrist[s]; const e = lerp3(el, wr, end); const R = Math.max(...r, ...ball) + 0.8; const all = [sh, el, wr];
    const lo = [0, 1, 2].map((i) => Math.min(...all.map((p) => p[i])) - R); const hi = [0, 1, 2].map((i) => Math.max(...all.map((p) => p[i])) + R);
    E.sleeves[s] = T.garment(`sleeve ${s}`, { lo, hi, h: vox, tris, whole: true, m, ao: 0.4, crease: 1.1, hollow, skin: T.near([`arm${s}`, `fore${s}`], soft),
      add: [[ell(ball, add(sh, [0, 0, drop])), 0], [cone(sh, el, r[0], r[1]), 0.5], [cone(el, add(e, mul(E.dir[s].fo, 0.5)), r[2], r[3]), 0.5]],
      folds: (x, y, z) => { const q = Math.exp(-(((z - el[2]) / 1.9) ** 2)); return folds * (1.3 * q * Math.sin(z * 3.4 + y * 1.1 + o) + 0.5 * Math.sin(z * 2.1 + x * 1.3 + y)); },
      cut: (x, y, z) => dot(sub([x, y, z], e), E.dir[s].fo), paint: paint ?? cloth(m, { s: base, ridge: 0.4, grad }) });
    return e;
  };
  return E;
}

/** Short paper, card or cloth strip: a small slab from a frame (at, across, down). */
export const card = (E, name, { at, x, d, w, l, m, s = 0.8, skin, th = 0.12, bow = 0, out }) => { const n = out ?? unit(cross(x, d)); E.slab(name, { nu: 2, nv: 2, th, out: () => n, ao: 0.3, skin, at: (u, v) => add(at, add(add(mul(x, (u - 0.5) * w), mul(d, v * l)), mul(n, bow * Math.sin(Math.PI * u)))), paint: ({ face }) => ({ m, s: face === 'rim' ? s - 0.2 : s }) }); };

/**
 * For a rig: what the thighs push, the cloth follows. Wraps every clip: `${n}F?` swings forward with its leg, `${n}B?` back with it.
 * `more(q, out, name, u)` may add joints; `slow` stretches clips { walk: seconds }.
 */
export const drapes = (rig, merge, { n = 'coat', front = 0.8, back = 0.75, slack = [3, 2], side = 0.5, slow = {}, more = null }) => {
  const f = (name) => (t, u, q) => {
    const rx = (j, i = 0) => q[j]?.r?.[i] ?? 0; const out = {};
    for (const s of SIDES) { const a = rx(`leg${s}`); out[`${n}F${s}`] = { r: [Math.min(0, front * (a + slack[0])), side * rx(`leg${s}`, 1), 0] }; out[`${n}B${s}`] = { r: [Math.max(0, back * (a - slack[1])), side * rx(`leg${s}`, 1), 0] }; }
    more?.(q, out, name, u); return merge(q, out);
  };
  return { ...rig, clips: Object.fromEntries(Object.entries(rig.clips).map(([name, c]) => { const g = f(name); const seconds = slow[name] ?? c.seconds; return [name, { ...c, seconds, pose: (t, u) => g(t, u, c.pose((t * c.seconds) / seconds, u)) }]; })) };
};
export { DEG, field, onto, only };

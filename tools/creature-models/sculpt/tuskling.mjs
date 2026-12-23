// Tuskling (Ice, the first of the mammoths): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a mammoth calf that is mostly head under a cap of snow: pale blue, thin, one soft peak, running down to the neck behind, its hem melting in drips of every length; huge round eyes,
// a cream patch with a blue iris; a trunk that comes out of the muzzle and curls up beside the face, its nostrils at the tip; two stubs of ice for tusks; small round ears, dark in the
// hollow; cheeks that end in tufts; a chestnut coat, smooth on top, hanging in a ragged hem round the belly; four pillars of legs with grey nails; a short tail with a tuft.
// The stance is the game's: facing -Y, square on its four feet, the head held up, the trunk curled up to its right so both eyes stay free.
//
// The line shares what makes a mammoth: `trunkOf` (a trunk on joints of its own), `chops` (a jaw that shuts into the head), `curtain` (hair that hangs in rows), `crust` (snow on a skin), `pillar` (the feet),
// `roundEar`, `layEye`. Shagtusk and Rimetusk import them.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, pushMesh, sideOf, skinBy, snap } from './lib/kit.mjs';
import { eyeFrame, glassEye, hair, headFrame, inkLine } from './shiveruff.mjs';

export const RAMPS = {
  fur: [[0, '#3c1c0e'], [0.22, '#66351c'], [0.45, '#8f4e2a'], [0.7, '#b0673a'], [0.88, '#c6804e'], [1, '#e0a06e']],
  snow: [[0, '#2f74a8'], [0.25, '#5499c6'], [0.5, '#7cbade'], [0.75, '#a0d4ee'], [0.92, '#bce4f6'], [1, '#e4f6ff']],
  ice: [[0, '#1f5f92'], [0.3, '#4c9ccc'], [0.55, '#82c8e8'], [0.8, '#c2ecfa'], [1, '#f6ffff']],
  nail: [[0, '#181512'], [0.35, '#3e3a36'], [0.65, '#6c6660'], [1, '#aaa49c']],
  cream: [[0, '#b08c5c'], [0.5, '#f0d8a4'], [1, '#fff0cc']],
  blue: [[0, '#0b2450'], [0.35, '#165088'], [0.65, '#3c92c4'], [1, '#84d4f0']],
  ink: [[0, '#0a0a14'], [0.6, '#1c1c2c'], [1, '#5a5c74']],
  white: [[0, '#a8b8d0'], [0.5, '#e8f2fa'], [1, '#ffffff']],
  mouth: [[0, '#5c1014'], [0.5, '#b0302c'], [1, '#ee7a64']],
};

// ---- what makes a mammoth ---------------------------------------------------------------------------------------------

/** A trunk along `pts` with radii `r`, on `n` joints trunk1… off the head: its masses, where a point lies along it (`u`), its weights and its pivots. */
export function trunkOf(pts, r, n) {
  const N = 26; const P = Array.from({ length: N + 1 }, (_, i) => spline(pts, i / N)); const W = P.map((_, i) => spline1(r, i / N)); const reach = 0.94;
  const u = (p) => { let m = 1e9; let b = 0; for (let i = 0; i < N; i++) { const e = sub(P[i + 1], P[i]); const t = clamp(dot(sub(p, P[i]), e) / dot(e, e)); const q = sub(p, add(P[i], mul(e, t))); const d = dot(q, q); if (d < m) { m = d; b = (i + t) / N; } } return b; };
  return { pts, u, r: (t) => spline1(r, t), prims: P.slice(1).map((b, i) => cone(P[i], b, W[i], W[i + 1])), root: (to) => { const c = Math.round(to * N); const k = (i) => 1.02 - 0.2 * (i / c) ** 2; return P.slice(1, 1 + c).map((b, i) => cone(P[i], b, W[i] * k(i), W[i + 1] * k(i + 1))); }, weights: (p) => chainW('trunk', n, 'head', u(p), reach), pivots: Array.from({ length: n }, (_, i) => spline(pts, (i / n) * reach)), box: (m) => [[0, 1, 2].map((k) => Math.min(...P.map((p) => p[k])) - m), [0, 1, 2].map((k) => Math.max(...P.map((p) => p[k])) + m)] };
}
/** The trunk's skin: wrinkled rings that fade out under it, a tip with two nostrils and a finger over them. `up` the side of the finger, `rings` how many, `m` its ramp. */
export function trunkSkin(S, T, { rings = 17, deep = 0.13, m = 'fur', tone = 0.7, tris = 1500, up = [0, 0, 1], h = 0.18, from = 0.12, hole = 0.3, extra = null, extraPaint = null }) {
  const [lo, hi] = T.box(Math.max(T.r(0), T.r(1)) + 1.6); const f = field(lo, hi, h); f.add(T.prims, 0.25);
  const end = spline(T.pts, 1); const tan = unit(sub(end, spline(T.pts, 0.95))); const U = across(up, tan); const X = cross(tan, U); const r = T.r(1); const at = (x, y, z) => add(end, add(add(mul(X, x * r), mul(U, y * r)), mul(tan, z * r)));
  f.add(ell([r * 0.5, r * 0.5, r * 0.5], at(0, 0.62, 0.95)), r * 0.5); f.add(both(cone(at(-0.7, 0, 0.35), at(0.7, 0, 0.35), r * 0.55, r * 0.55)).slice(0, 1), r * 0.4);
  for (const o of [1, -1]) f.sub(cone(at(o * 0.42, -0.08, 0.35), at(o * 0.42, -0.08, 1.8), r * hole * 0.8, r * hole * 1.1), 0.12);
  const ring = (p) => { const u = T.u(p); return [u, Math.sin(u * rings * Math.PI * 2 + 0.5 * Math.sin(p[0] * 1.3))]; };
  f.warp(lo, hi, (x, y, z) => { const [u, s] = ring([x, y, z]); return deep * Math.max(-0.4, -(Math.abs(s) ** 3) * Math.sign(s)) * ss(from, from + 0.1, u) * ss(1, 0.93, u); }); extra?.(f);
  S.surface('trunk', f, { tris: Math.round(tris), crease: 0.6, ao: 0.4, colour: 1.0, error: 0.03, whole: true, skin: T.weights, paint: (p, n, { cav }) => {
    const [u, s] = ring(p); const q = sub(p, end); const deepIn = dot(q, tan) > -r * 0.4 && Math.min(...[1, -1].map((o) => { const e = sub(p, at(o * 0.42, -0.08, 0.9)); return len2(sub(e, mul(tan, dot(e, tan)))); })) < (r * hole * 0.95) ** 2;
    if (deepIn && dot(n, tan) < 0.75) return { m, s: 0.05 };
    return extraPaint?.(p, n, u) ?? { m, s: tone - 0.55 * cav - 0.2 * ss(0.55, 1, s) * ss(from, from + 0.1, u) + 0.12 * n[2] - 0.12 * ss(0.2, -0.9, n[2]) };
  } });
  return f;
}
const len2 = (a) => dot(a, a);
/**
 * A mouth under a trunk: the lower jaw is a scoop on `jaw`, and the head has its very shape cut out of it, so shut it is one lip line. `at`, `r` the jaw's ellipsoid, `lip(x, y)` the height of its rim, `roof` how high the palate vaults over it.
 */
export function chops({ at, r, lip, roof = 1.0 }) {
  const inJaw = (x, y, z, k = 0) => ell(r.map((v) => v + k), at).d(x, y, z);
  const notch = { lo: sub(at, r.map((v) => v + 1)), hi: add(at, r.map((v) => v + 1.5)), d: (x, y, z) => Math.max(inJaw(x, y, z, 0.06), z - lip(x, y) - roof * clamp(1 - ((x - at[0]) / r[0]) ** 2) - 0.08) };
  return {
    cut: (f) => f.sub(notch, 0.14),
    inside: (p) => inJaw(...p) < 0.13 && p[2] < lip(p[0], p[1]) + roof + 0.3,
    build(S, { m = 'fur', tone = 0.6, tris = 520, tongue = 0.72, h = 0.16, tuft = null }) {
      const f = field(sub(at, r.map((v) => v + 1.2)).map((v, i) => (tuft && i === 2 ? v - 4 : v)), add(at, r.map((v) => v + 1.2)), h); f.add(ell(r, at)); tuft?.(f);
      f.and({ d: (x, y, z) => z - lip(x, y) }, 0.12); f.sub({ lo: sub(at, r), hi: add(at, r), d: (x, y, z) => Math.max(ell(r.map((v) => v - 0.42), at).d(x, y, z), lip(x, y) - 0.75 - z) }, 0.15);
      f.add(ell([r[0] * 0.5, r[1] * 0.62, 0.42], [at[0], at[1] - 0.1 * r[1], lip(0, at[1]) - 0.72]), 0.25);
      S.surface('jaw', f, { tris, crease: 0.6, ao: 0.2, colour: 1.4, error: 0.02, whole: true, skin: () => [['jaw', 1]], paint: (p, n, { cav }) => (n[2] > 0.1 && inJaw(...p) < -0.22 ? { m: 'mouth', s: tongue - 0.5 * cav } : { m, s: tone - 0.4 * cav + 0.12 * n[2] }) });
    },
  };
}
/** One lock combed over a skin: its root under the skin and flush with it, its body flat on it, its tip lifted by `lift`: no knob where it starts. */
export function hang(g, at, flow, L, W, { lift = 0.5, flat = 2.4, fine = 0.7, hug = 0.7, n = 6 } = {}) {
  let q = snap(g, at); const pts = []; let out = g.grad(...q, 0.9); const th = W / flat; let mid = out;
  for (let i = 0; i <= n; i++) {
    const t = i / n; const u = g.grad(...q, 0.9); if (t <= hug) out = u; if (i === Math.floor(n / 2)) mid = out; pts.push(add(q, mul(out, -th * 1.05 * (1 - ss(0, 0.55, t)) + 0.12 * th + lift * t * t)));
    if (i < n) { const d = unit(lerp3(across(unit(flow), out), unit(flow), ss(hug - 0.1, hug + 0.35, t))); q = t < hug ? snap(g, add(q, mul(across(d, out), L / n))) : add(q, mul(d, L / n)); }
  }
  return hair(pts, W, mid, flat, fine);
}
/** Hair that hangs over a field: `rows` of [height of the roots, locks all round, length, width, lift off the skin], round the trunk's middle `c` with radii `r` (or a function of the height). `keep(p, n)` leaves some out, `flow(p, n)` combs them. */
export function curtain(f, R, { c, r, rows, flow = (p, n) => [n[0] * 0.12, 0.12, -1], keep = () => true, k = 0.35, flat = 2.4, fine = 0.62, jag = 0.3, a0 = 0, hug = 0.75 }) {
  const g = field(f.lo, f.hi, f.h); g.v.set(f.v); const j = (a) => (R() * 2 - 1) * a;
  for (const [i, [z, n, L, W, lift = 0.5]] of rows.entries()) for (let q = 0; q < n; q++) {
    const a = ((q + 0.5 * (i % 2)) / n) * Math.PI * 2 + a0 + j(0.35 * Math.PI / n); const [rx, ry] = typeof r === 'function' ? r(z) : r; const p = snap(g, [c[0] + rx * Math.sin(a), c[1] - ry * Math.cos(a), z + j(0.06 * L)]); if (Math.abs(g.at(...p)) > 0.4) continue; const nn = g.grad(...p, 1.2); if (!keep(p, nn)) continue;
    const l = L * (1 + j(jag)); f.add(hang(g, p, add(flow(p, nn), [j(0.14), j(0.14), 0]), l, W * (1 + j(0.2)), { lift, flat, fine, hug }), k);
  }
  return f;
}
/** Snow lying on a skin: `f` pushed out by `th` (a number or a function of the point) wherever `sd(p)` is below 0, with a thick soft edge; `heap(g)` adds drifts of its own. */
export function crust(S, name, f, { lo, hi, sd, th = 0.8, h = 0.22, tris = 1200, skin, heap = null, m = 'snow', hi: top = 0.86, paint = null, edge = 0.45 }) {
  const g = field(lo, hi, h); let i = 0; const [nx, ny, nz] = g.n; const T = typeof th === 'function' ? th : () => th;
  for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++, i++) { const p = [lo[0] + a * h, lo[1] + b * h, lo[2] + c * h]; g.v[i] = f.at(...p) - T(p); }
  heap?.(g); g.and({ d: (x, y, z) => sd([x, y, z]) }, edge);
  S.surface(name, g, { tris, crease: 0.9, ao: 0.35, colour: 1.0, error: 0.03, whole: true, skin, keep: (p) => f.at(...p) > 0.04, paint: paint ?? ((p, n, { cav, ridge }) => ({ m, s: top - 0.6 * cav + 0.12 * (ridge - 0.25) + 0.1 * n[2] - 0.34 * ss(-0.2, -0.9, n[2]) - 0.26 * ss(-1.3, -0.1, sd(p)) })) });
  return g;
}
/** A mammoth's leg: a pillar on a broad round foot with `nails` in front, its own skin with the weights of hip, knee and ankle. `rows` hangs hair round it. */
export function pillar(S, R, n, q, { r = [3.4, 2.9, 2.9], foot = 3.3, m = 'fur', tone = 0.62, tris = 900, nails = 3, nail = 'nail', nailR = 0.95, nailTone = 0.55, rows = null, deep = 0.5, hz = 0.22, turn = 6, over = null }) {
  const o = Math.sign(q.hip[0]); const lo = [0, 1, 2].map((i) => Math.min(q.hip[i], q.knee[i], q.ankle[i]) - foot - 2); const hi = [0, 1, 2].map((i) => Math.max(q.hip[i], q.knee[i], q.ankle[i]) + foot + 1.6); lo[2] = -0.8;
  const f = field(lo, hi, hz); f.add(cone(q.hip, q.knee, r[0], r[1])); f.add(cone(q.knee, q.ankle, r[1], r[2]), 0.8); f.add(cone([q.ankle[0], q.ankle[1] - 0.3, foot * 0.42], q.ankle, foot, r[2]), 1.0);
  if (rows) curtain(f, R, { c: [q.ankle[0], q.ankle[1], 0], r: [r[1], r[1]], rows, flow: () => [0, 0.05, -1], k: 0.3, hug: 0.8 });
  f.sub(rbox([20, 20, 3], [q.ankle[0], q.ankle[1], -3], 0.05), 0.35);
  const near = skinBy([[`leg${n}`, cone(q.hip, q.knee, r[0], r[1])], [`shin${n}`, cone(q.knee, add(q.ankle, [0, 0, 0.8]), r[1], r[2])], [`foot${n}`, ell([foot, foot, 1.6], [q.ankle[0], q.ankle[1] - 0.3, 0.6])]], 1.6);
  S.surface(`leg ${n}`, f, { tris, crease: 0.9, ao: 0.5, colour: 1.0, error: 0.04, whole: true, skin: near, paint: (p, nn, { cav, ridge }) => over?.(p, nn, { cav, ridge }) ?? ({ m, s: tone - deep * cav + 0.14 * (ridge - 0.25) + 0.14 * nn[2] - 0.2 * ss(2.2, 0, p[2]) }) });
  for (let i = 0; i < nails; i++) {
    const a = ((i - (nails - 1) / 2) * 36 + o * turn) * DEG; const d = [Math.sin(a), -Math.cos(a), 0]; const c = add([q.ankle[0], q.ankle[1] - 0.3, nailR * 0.95], mul(d, foot * 0.86)); const X = [Math.cos(a), Math.sin(a), 0];
    const g = field(sub(c, [2.2, 2.2, nailR + 0.4]), add(c, [2.2, 2.2, 2.2]), 0.15); g.add(ell([nailR * 0.95, nailR * 1.0, nailR * 1.12], c, [X, mul(d, -1), [0, 0, 1]])); g.sub(rbox([9, 9, 2], [c[0], c[1], -2], 0.05), 0.15);
    S.surface(`nail ${n}.${i}`, g, { tris: 90, crease: 0.4, ao: 0.4, skin: () => [[`foot${n}`, 1]], paint: (p, nn) => ({ m: nail, s: nailTone + 0.3 * nn[2] - 0.14 * nn[0] }) });
  }
  return f;
}
/** A round ear on its joint: a soft shell `r` [half wide, half tall], hollow in front; `out` where its middle lies from the root, `face` where it looks. */
export function roundEar(S, s, { root, out, face: F0, r: [a, b], m = 'fur', tone = 0.7, inner = 'fur', innerTone = 0.16, thick = 0.9, tris = 620, locks = null, lining = false }) {
  const o = sideOf(s); const D = unit([out[0] * o, out[1], out[2]]); const F = across([F0[0] * o, F0[1], F0[2]], D); const X = cross(F, D); const L = Math.hypot(...out); const c = [0, 0, L];
  const e = field([-a - 1.6, -2.4, -2], [a + 1.6, 2.4, L + b + 1.8], 0.18); const wob = (x, z) => 1 + 0.04 * Math.sin(3 * Math.atan2(x, z - L) + o);
  e.add({ lo: [-a - 1.4, -2, -1.8], hi: [a + 1.4, 2, L + b + 1.6], d: (x, y, z) => { const q = Math.hypot(x / a, (z - L) / b) / wob(x, z); const bow = 0.5 * (x / a) ** 2; const t = thick * Math.sqrt(Math.max(0.03, 1.02 - q * q)) + 0.12; return Math.max((q - 1) * Math.min(a, b) * 0.9, Math.abs(y + 0.15 - bow) - t); } });
  e.add(cone([0, 0.2, -1], [0, 0.2, L * 0.5], thick * 1.5, thick * 1.1), 0.8); locks?.(e, L); e.sub(ell([a * 0.6, 0.95, b * 0.64], add(c, [0, 1.15, -0.1])), 0.4);
  S.surface(`ear ${s}`, e, { place: placeAt(root, [X, F, D]), tris, crease: 0.7, ao: 0.35, colour: 1.4, error: 0.03, whole: true, skin: (p) => { const u = ss(-0.6, 1.6, dot(sub(p, root), D)); return [['head', 1 - u], [`ear${s}`, u]]; }, paint: (p, n, { cav }) => { const q = Math.hypot(p[0] / (a * 0.62), (p[2] - L) / (b * 0.66)); return n[1] > 0.1 && q < 1 ? { m: inner, s: innerTone + 0.2 * ss(0.4, 1, q) } : { m, s: tone - 0.45 * cav - 0.12 * ss(0, -1, n[1]) }; } });
  if (!lining) return;
  // a pale hollow gets a skin of its own: painted, its edge would come out in saw teeth
  const P = placeAt(root, [X, F, D]); const v = []; const T = []; const n = 26; const rings = 5;
  for (let i = 0; i <= rings; i++) for (let j = 0; j < n; j++) { const t = (j / n) * Math.PI * 2; const q = i / rings; const x = Math.cos(t) * a * 0.67 * q; const z = L + Math.sin(t) * b * 0.72 * q; let y = 2.3; for (let k = 0; k < 60 && e.at(x, y, z) > 0.005; k++) y -= clamp(e.at(x, y, z) * 0.8, 0.005, 0.3); const g = e.grad(x, y, z, 0.5); v.push({ p: P.p([x, y + 0.07, z]), n: P.n(g), m: inner, s: innerTone + 0.12 - 0.16 * ss(0.5, 0, q), ao: 0.1, skin: [[`ear${s}`, 1]] }); if (i < rings) { const p0 = i * n + j; const p1 = i * n + ((j + 1) % n); T.push(p0, p0 + n, p1 + n, p0, p1 + n, p1); } }
  const w = (i) => dot(cross(sub(v[T[i + 1]].p, v[T[i]].p), sub(v[T[i + 2]].p, v[T[i]].p)), v[T[i + 1]].n); for (let i = 0; i < T.length; i += 3) if (w(i) < 0) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
  pushMesh(S, `lining ${s}`, v, T, 0.1); S.M.keep.push([S.M.idx.length - T.length, S.M.idx.length]);
}
/** Presses everything pushed since vertex `v0` onto a skin `f`, keeping how far each point stood off the eye's own plane times `k`: big flat eyes lie in a round head. */
export function layEye(S, v0, E, f, k = 1, lift = 0.05) {
  const { pos, nrm } = S.M; const y = E.axes[1];
  for (let i = v0 * 3; i < pos.length; i += 3) {
    const q = sub([pos[i], pos[i + 1], pos[i + 2]], E.at); const out = -dot(q, y) * k; let p = add(add(add(E.at, mul(E.axes[0], dot(q, E.axes[0]))), mul(E.axes[2], dot(q, E.axes[2]))), mul(y, -2.4)); for (let n = 0; n < 60 && f.at(...p) > 0.004; n++) p = add(p, mul(y, clamp(f.at(...p) * 0.8, 0.004, 0.4)));
    const g = f.grad(...p, 0.7); p = add(p, mul(y, -lift - Math.max(0, out))); const m = unit(add(mul(g, 0.8), mul([nrm[i], nrm[i + 1], nrm[i + 2]], 0.45))); for (let a = 0; a < 3; a++) { pos[i + a] = p[a]; nrm[i + a] = m[a]; }
  }
}
/** The lash lines of a shut and of a happy eye, `w` half as wide as the eye, pressed on the skin. */
export function lashes(S, s, E, f, w, { th = 0.32, m = 'ink', low = -0.25, slope = 0 } = {}) {
  if (process.argv[1]?.endsWith('look.mjs')) return;
  const o = sideOf(s); const y = E.axes[1]; const at = (x, z) => { let q = add(add(E.at, mul(E.axes[0], x * o)), add(mul(E.axes[2], z), mul(y, -2))); for (let i = 0; i < 60 && f.at(...q) > 0.01; i++) q = add(q, mul(y, clamp(f.at(...q) * 0.8, 0.005, 0.3))); return add(q, mul(y, -0.12)); };
  inkLine(S, `shut ${s}`, `shut${s}`, [[-1, 0.1 + slope], [-0.5, -0.12 + slope * 0.5], [0, -0.2], [0.5, -0.16 - slope * 0.5], [1, 0.02 - slope]].map(([x, z]) => at(x * w, (z + low) * w)), th, m); inkLine(S, `happy ${s}`, `happy${s}`, [[-1, -0.35], [-0.55, 0.16], [0, 0.36], [0.55, 0.16], [1, -0.35]].map(([x, z]) => at(x * w, (z + low) * w)), th * 1.1, m);
}
/** A mammoth's coat: one brown, darker in the partings, under the belly and at the roots, a fine grain down the hair. */
export const pelt = (z0, z1, { m = 'fur', hi = 0.7, deep = 0.6, dark = 0.22, grain = 0.05 } = {}) => (p, n, { cav, ridge }) => ({ m, s: hi - deep * cav + 0.2 * (ridge - 0.26) + 0.1 * n[2] - dark * ss(z0, z1, p[2]) - 0.1 * ss(-0.1, -0.9, n[2]) + grain * Math.sin((p[0] * 1.3 + p[1]) * 1.7 + 2.2 * Math.sin(p[2] * 0.5)) * Math.sin(p[2] * 0.9 + p[1]) });

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const FEET = ['FL', 'FR', 'BL', 'BR'];
/** Four legs from the numbers of a fore and a hind one; `d` staggers them a little, so it stands and does not pose. */
export const fourLegs = (F, B, d = 0.7) => Object.fromEntries(FEET.map((n) => { const o = n[1] === 'L' ? 1 : -1; const y = { FL: -d, FR: d, BL: d, BR: -d }[n]; const q = n[0] === 'F' ? F : B; return [n, Object.fromEntries(Object.entries(q).map(([k, p]) => [k, [o * p[0], p[1] + (k === 'hip' ? 0 : k === 'knee' ? y * 0.5 : y), p[2]]]))]; }));
export const LEG = fourLegs({ hip: [4.6, -3.2, 10.6], knee: [5.0, -3.5, 6.2], ankle: [5.2, -3.2, 2.6] }, { hip: [4.6, 10.0, 10.6], knee: [5.0, 9.6, 6.2], ankle: [5.2, 10.6, 2.6] });
export const PIVOT = [0, 4, 14];
const H = headFrame({ at: [0, 0, 0] });
const MOUTH = chops({ at: [0, -12.7, 17.0], r: [3.1, 3.4, 2.2], lip: (x) => 17.25 + 0.07 * x * x, roof: 1.0 });
const skull = () => {
  const f = field([-13, -18.5, 11], [13, 5, 39], 0.21);
  f.add(ell([9.4, 8.2, 8.8], [0, -5.2, 26.2])); f.add(both(ell([5.0, 5.0, 4.6], [4.6, -7.0, 21.0])), 2.4); f.add(ell([4.6, 4.0, 3.6], [0, -12.0, 20.2]), 2.6); return f;
};
const HF = skull();
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, 1, sideOf(s), [5.0, 25.4], { sink: 0, flat: 0.35, side: 0.8 })]));
/** The masses `root(to)` are the first stretch of the trunk for the head's own field, so the muzzle runs over into it without a seam. */
export const TRUNK = trunkOf([[0, -11.6, 20.2], [-0.5, -15.4, 18.0], [-2.2, -19.2, 16.6], [-4.6, -22.4, 17.2], [-6.4, -23.8, 19.8], [-7.4, -23.2, 22.6], [-8.4, -24.0, 24.6]], [3.5, 3.05, 2.75, 2.45, 2.15, 1.95, 1.95], 4);
export const J = { body: [0, 6, 14], chest: [0, -1, 15], head: [0, -3.0, 20.5], jaw: [0, -9.8, 17.4], ear: { L: [8.4, -4.6, 23.6], R: [-8.4, -4.6, 23.6] }, cap: [0, -5, 31], tail: [[0.4, 15.0, 15.4], [1.2, 17.6, 13.4]] };

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const trunkW = skinBy([['body', ell([8.4, 8, 7], [0, 9, 14.4])], ['chest', ell([7.8, 6.6, 7], [0, -3.0, 14.6])]], 5);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(1207);
  body(S, R); for (const n of FEET) pillar(S, R, n, LEG[n], { r: [2.9, 3.0, 2.9], foot: 3.25, tris: 620, nails: 3 });
  head(S, R); face(S); trunkSkin(S, TRUNK, { up: [0.3, 1, 0.4], tris: 1500, rings: 13, deep: 0.07, hole: 0.34 });
  for (const s of SIDES) roundEar(S, s, { root: J.ear[s], out: [2.5, 0.7, 0.3], face: [0.45, -1, 0.1], r: [3.3, 3.0] });
  tail(S, R);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

function body(S, R) {
  const f = field([-13, -13, 2], [13, 20, 25], 0.25); f.add(ell([8.2, 8.6, 7.6], [0, 7.2, 15.0])); f.add(ell([7.6, 6.6, 7.4], [0, -2.6, 15.0]), 4); f.add(ell([6.2, 5.0, 5.0], [0, -4.6, 18.4]), 3);
  // smooth on top; from half way down it hangs: two rows of soft long points, the lower one the hem
  for (const n of FEET) { const q = LEG[n]; f.add(ell([3.9, 4.6, 5.0], add(q.hip, [Math.sign(q.hip[0]) * 0.5, 0, -0.2])), 1.6); }
  curtain(f, R, { c: [0, 3.2, 0], r: [9.4, 13.4], rows: [[21.4, 12, 6.0, 1.9, 0.06], [18.4, 17, 6.2, 1.8, 0.12], [15.8, 20, 6.0, 1.7, 0.2]], k: 0.35 }); curtain(f, R, { c: [0, 3.2, 0], r: [9.4, 13.4], rows: [[14.0, 24, 6.0, 1.7, 0.4], [11.2, 26, 5.6, 1.5, 0.5]], k: 0.4, hug: 0.3 });
  S.surface('body', f, { tris: 5200, crease: 1.1, ao: 0.5, colour: 1.0, error: 0.05, whole: true, skin: trunkW, paint: pelt(13, 5.5, { hi: 0.72 }) });
}

function head(S, R) {
  const f = skull(); const g0 = field(f.lo, f.hi, f.h); g0.v.set(f.v);
  // the cheeks end in tufts, some short hair peeps out under the snow
  for (const o of [1, -1]) for (const [x, y, z, L, W] of [[8.0, -9.0, 20.6, 5.2, 1.7], [8.8, -5.6, 20.4, 5.8, 1.8], [8.2, -2.2, 20.6, 5.4, 1.7], [6.2, -10.8, 18.8, 3.6, 1.4]]) { f.add(hang(g0, [x * o, y, z], [0.15 * o, 0.12, -1], L * (0.9 + 0.2 * R()), W, { lift: 0.9, flat: 2, hug: 0.6 }), 0.4); }
  curtain(f, R, { c: [0, -5.0, 0], r: [9.4, 8.2], rows: [[27.0, 14, 5.0, 1.5, 0.1], [23.6, 15, 5.0, 1.5, 0.2]], keep: (p) => p[1] > -8.5 && !(Math.abs(p[0]) < 2), k: 0.35 });
  f.add(TRUNK.root(0.17), 1.6); MOUTH.cut(f);
  for (const s of SIDES) f.add(ell([2.9, 0.5, 3.5], EYES[s].at, EYES[s].axes), 0.8);
  S.surface('head', f, { tris: 3300, crease: 1.0, ao: 0.4, colour: 1.0, error: 0.04, whole: true, skin: (p) => { const w = ss(14.4, 18.2, p[2] + 0.5 * Math.max(0, p[1])); return p[1] > -9 ? [['chest', (1 - w) * 0.35], ['head', 1 - (1 - w) * 0.35]] : [['head', 1]]; }, paint: (p, n, q) => (MOUTH.inside(p) ? { m: 'mouth', s: 0.4 } : pelt(20, 14, { hi: 0.72, dark: 0.12, grain: 0.03 })(p, n, q)) });
  MOUTH.build(S, { tone: 0.62 });
  // the snow: a thin cap that follows the skull, one soft peak on it, the back of it running down to the neck; it ends in drips, no two of one length: [where round the head, how long, half how wide]
  const drips = [[-3.02, 7.2, 0.2], [-2.66, 3.0, 0.15], [-2.36, 6.0, 0.18], [-2.04, 2.2, 0.15], [-1.74, 4.6, 0.18], [-1.4, 1.3, 0.15], [-1.12, 3.4, 0.16], [-0.84, 1.0, 0.13], [-0.6, 2.4, 0.14], [-0.36, 0.7, 0.12], [-0.1, 3.0, 0.15], [0.18, 1.1, 0.13], [0.44, 1.9, 0.13], [0.74, 0.6, 0.13], [1.0, 3.2, 0.16], [1.3, 1.2, 0.15], [1.6, 4.4, 0.18], [1.94, 1.8, 0.16], [2.26, 6.6, 0.19], [2.58, 2.6, 0.15], [2.84, 4.4, 0.16]];
  const hem = (p) => { const a = Math.atan2(p[0], -(p[1] + 5)); const back = ss(1.2, 2.5, Math.abs(a)); let d = 0; for (const [q, l, w] of drips) { let t = Math.abs(a - q); t = Math.min(t, 2 * Math.PI - t) / w; if (t < 1) d = Math.max(d, l * (1 - t ** 1.7) ** 0.8); } return 31.2 - 0.05 * Math.min(8, Math.abs(p[0])) ** 1.7 * (1 - back) - 4.6 * back - d; };
  crust(S, 'snow', g0, { lo: [-12, -16.5, 16], hi: [12, 6, 40], h: 0.22, th: (p) => 0.62 + 0.45 * ss(27, 33, p[2]), tris: 2500, sd: (p) => (hem(p) - p[2]) * 0.6, edge: 0.55, skin: (p) => { const w = 0.6 * ss(31, 36, p[2]); return [['head', 1 - w], ['cap', w]]; }, heap: (g) => { g.add(ell([6.4, 5.6, 2.6], [0.4, -4.7, 33.4]), 2); g.add(ell([4.0, 3.4, 1.9], [-0.4, -4.8, 34.4]), 3); g.add(ell([2.2, 2.0, 1.9], [-1.1, -5.2, 35.7]), 3.4); g.add(ell([3.4, 3.0, 1.8], [3.2, -5.4, 33.8]), 2.4); g.add(ell([3.4, 3.0, 1.6], [-5.0, -4.6, 32.0]), 2); g.add(cone([-4.6, 1.0, 29.6], [4.6, 0.8, 31.4], 1.5, 1.1), 2.6); } });
}

function face(S) {
  const f = skull(); for (const s of SIDES) f.add(ell([2.9, 0.5, 3.5], EYES[s].at, EYES[s].axes), 0.8);
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const v0 = S.M.pos.length / 3; const ix = -0.75 * o;
    glassEye(S, `eye ${s}`, E, o, { r: [2.75, 3.4], depth: 0.4, k: 0.985, joint: `eye${s}`, rim: { m: 'cream', s: 0.3 }, layers: [
      { at: [0, 0], r: [2.75, 3.4], m: 'cream', s: (x, z) => 0.72 - 0.24 * ss(1, 3.4, z) }, { at: [ix, -0.15], r: [1.95, 2.6], m: 'ink', s: 0.1 }, { at: [ix, -0.2], r: [1.62, 2.24], m: 'blue', s: (x, z) => 0.72 - 0.75 * ss(-1.6, 1.2, z), glow: 0.12 },
      { at: [ix, 0.1], r: [0.8, 1.15], m: 'blue', s: 0.05 }, { at: [ix - 0.55, 0.95], r: [0.62, 0.8], m: 'white', s: 1, glow: 0.3 }, { at: [ix + 0.6, -1.15], r: [0.3, 0.38], m: 'white', s: 0.85, glow: 0.15 }] });
    layEye(S, v0, E, f, 1.0); lashes(S, s, E, f, 2.1, { th: 0.36 });
    // a stub of ice for a tusk
    const t = field([o * 4.4 - 3, -20, 14], [o * 4.4 + 3, -11, 21.5], 0.16); t.add(cone([o * 3.8, -13.4, 19.2], [o * 4.5, -15.6, 17.9], 1.25, 1.2)); t.add(cone([o * 4.5, -15.6, 17.9], [o * 4.9, -17.4, 17.8], 1.2, 0.72), 0.5);
    S.surface(`tusk ${s}`, t, { tris: 240, crease: 0.5, ao: 0.25, skin: only('head'), paint: (p, n) => ({ m: 'ice', s: 0.56 + 0.34 * n[2] - 0.16 * o * n[0] + 0.12 * ss(-15, -17.4, p[1]) }) });
  }
}

function tail(S, R) {
  const [a, b] = J.tail; const f = field([-3.4, 12, 6.5], [6, 22, 19], 0.2); f.add(cone(a, b, 1.35, 1.05)); f.add(cone(b, [1.7, 18.8, 11.2], 1.05, 1.3), 0.5);
  for (const [x, y] of [[0, 0], [0.9, 0.3], [-0.8, 0.4], [0.1, 1.0], [0.2, -0.7]]) f.add(hair([[1.6 + x * 0.5, 18.4 + y * 0.5, 12.2], [1.8 + x, 19.1 + y, 10.0], [1.9 + x * 1.1, 19.0 + y * 1.1, 8.0 + R()]], 0.95, [x || 0.2, y || 0.3, 0], 1.5, 0.7), 0.3);
  S.surface('tail', f, { tris: 420, crease: 0.8, ao: 0.45, whole: true, skin: (p) => { const w = ss(14.6, 16.6, p[1]); const v = ss(14.6, 12.4, p[2]) * w; return [['body', 1 - w], ['tail1', w - v], ['tail2', v]]; }, paint: pelt(13, 8, { hi: 0.66 }) });
}

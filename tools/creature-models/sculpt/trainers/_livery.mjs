// The Provision's livery (provisioner, healer, gatekeeper): a dove-grey coat, a brass assay token (a flat disc with a lens in a hole through
// it, "the eye"), a ledger case. A polite civil office that wears its colours openly; every branch has a trim colour of its own.
import { DEG, add, cloth, cone, cross, dot, ell, field, mix, mul, only, onto, rbox, sg, spline, ss, sub, unit } from './_human.mjs';

export const COLOURS = {
  // dove grey, painted well towards beige: the game's light is cool and turns a neutral grey blue
  coat: [[0, '#543a2e'], [0.26, '#967663'], [0.52, '#ccae96'], [0.78, '#edd3b9'], [1, '#fff1dc']],
  lining: [[0, '#33241f'], [0.4, '#6b554c'], [1, '#a88f80']],
  cream: [[0, '#80563c'], [0.28, '#c0966e'], [0.55, '#f0cf9e'], [0.8, '#ffe8be'], [1, '#fff4d8']],
  slate: [[0, '#141a2c'], [0.3, '#293858'], [0.55, '#42577f'], [0.8, '#6d86ac'], [1, '#a9bdd6']],
  wine: [[0, '#2e0612'], [0.28, '#5f0f22'], [0.55, '#941c34'], [0.8, '#c23a4e'], [1, '#e87e80']],
  brass: [[0, '#4a220e'], [0.3, '#96501a'], [0.55, '#d68628'], [0.78, '#ffb446'], [1, '#ffe29c']],
  glass: [[0, '#1c4a58'], [0.4, '#4a9aa4'], [0.75, '#a4e4dc'], [1, '#f2fff8']],
  page: [[0, '#a07c56'], [0.5, '#ecd2a4'], [1, '#fff6e0']],
};

/** Values along z, eased between keys [[z, v...], ...] (rising). */
export const keyed = (keys) => (z) => {
  if (z <= keys[0][0]) return keys[0].slice(1);
  for (let i = 1; i < keys.length; i++) if (z <= keys[i][0]) { const [a, b] = [keys[i - 1], keys[i]]; const t = (z - a[0]) / (b[0] - a[0]); const e = mix(t, t * t * (3 - 2 * t), 0.5); return a.slice(1).map((v, k) => mix(v, b[k + 1], e)); }
  return keys[keys.length - 1].slice(1);
};
/** Cloth round the body: an ellipse per height, keys [[z, rx, ry, middle y], ...]. */
export const bell = (keys) => {
  const at = keyed(keys); const lo = keys[0][0]; const hi = keys[keys.length - 1][0]; const R = Math.max(...keys.map((k) => Math.max(k[1], k[2] + Math.abs(k[3]))));
  return { lo: [-R, -R, lo], hi: [R, R, hi], d: (x, y, z) => { const [rx, ry, cy] = at(z); const b = y - cy; const k0 = Math.hypot(x / rx, b / ry); const k1 = Math.hypot(x / (rx * rx), b / (ry * ry)); return Math.max(k1 < 1e-5 ? -Math.min(rx, ry) : (0.9 * k0 * (k0 - 1)) / k1, lo - z, z - hi); } };
};
/** Round the body: 0 the front, + their left (radians). */
export const az = (x, y) => Math.atan2(x, -y);

/**
 * The coat's body, neck to hem, open in front: `keys` its shape, `gap(z)` half the opening, `hem(a)` where it ends, `vent` a slit behind from
 * that height down. Skirts hang on coatFL / FR / BL / BR below `hip`. Returns { f: the outside as a field, W: its weights, front(x, z, off): a point on its front }.
 */
export function coat(T, P, { keys, gap, hem, hip = P.hipZ, vent = 0, m = 'coat', lining = 'lining', folds = 0.35, n = 5, ph = 0.6, tris = 1700, h = 0.23, shR = 1.42, shIn = 0.7, neck = [1.95, 1.85], paint = null, skirts = true, thick = 0.42 }) {
  const { J } = P; const low = Math.min(...[0, 1, 2, 3, 4, 5].map((i) => hem(i)), hem(Math.PI));
  const R = Math.max(...keys.map((k) => k[1])); const D = Math.max(...keys.map((k) => k[2] + Math.abs(k[3])));
  const X = Math.max(R, J.shoulder.L[0] - shIn + shR) + 0.9; const lo = [-X, -D - 0.9, low - 0.8]; const hi = [X, D + 0.9, P.neckZ + 1.4];
  const fold = (x, y, z) => { const a = az(x, y); const d = ss(hip + 0.5, low, z); return d * folds * (Math.sin(a * n + ph + 0.4 * Math.sin(a * 2)) + 0.45 * Math.sin(a * (n * 1.8) + 2.1)) + 0.07 * ss(hip, hip + 2, z) * ss(P.shZ - 1.5, hip + 3, z) * Math.sin(z * 2.4 + Math.abs(x) * 1.7 + Math.sin(y * 1.6)); };
  const mass = [[bell(keys), 0], [cone([-J.shoulder.L[0] + shIn, 0.35, P.shZ - 0.45], [J.shoulder.L[0] - shIn, 0.35, P.shZ - 0.45], shR), 1.3]];
  const f = field(lo, hi, h); for (const [q, r] of mass) f.add(q, r); f.warp(lo, hi, fold);
  const lift = T.near(['root', 'chest', 'armL', 'armR'], 1.3); const trunk = (p) => lift(p).map(([j, w]) => [j, j.startsWith('arm') ? w * 0.22 : w]).concat([['chest', 1e-4]]); const flat = T.near(['root', 'chest']);
  const W = (p) => { const w0 = p[2] > P.shZ - 3 ? trunk(p) : flat(p); if (!skirts) return w0; const t = ss(hip + 0.4, hip - Math.min(3.4, (hip - low) * 0.42), p[2]); if (t <= 0) return w0; const q = ss(2.4, -2.4, p[1]); const l = ss(-1.6, 1.6, p[0]); const all = w0.reduce((a, x) => a + x[1], 0);
    return [...w0.map(([j, w]) => [j, (w / all) * (1 - t)]), ['coatFL', t * q * l], ['coatFR', t * q * (1 - l)], ['coatBL', t * (1 - q) * l], ['coatBR', t * (1 - q) * (1 - l)]]; };
  // (the sleeve's own shoulder covers the seam, so the coat hardly follows a lifted arm)
  const cutV = (x, y, z) => (vent && y > 0.4 ? 0.02 + 0.75 * ss(vent, low, z) - Math.abs(x) - 9 * ss(vent - 0.6, vent + 0.2, z) : -9);
  const cut = (x, y, z) => Math.max(hem(az(x, y)) - z, z > P.neckZ - 2 ? (1 - Math.hypot(x / neck[0], (y - 0.35) / neck[1])) * 2 : -9, z - P.neckZ - 1, Math.min(gap(z) - Math.abs(x), -0.4 - y), cutV(x, y, z));
  T.garment('coat', { lo, hi, h, tris, whole: true, hollow: thick, crease: 1.2, ao: 0.42, skin: W, add: mass, folds: fold, cut,
    paint: (p, n2, q) => (f.at(...p) < -thick * 0.55 ? { m: lining, s: 0.5 + 0.1 * n2[2] } : (paint ?? cloth(m, { s: 0.56, cav: 0.75, ridge: 0.05 }))(p, n2, q)) });
  const front = (x, z, off = 0) => onto(f, [x, -12, z], [0, 1, 0], off);
  return { f, W, front, gap, hem, low, cut };
}
/** Piping down both front edges: `z0`..`z1`. */
export function edging(T, C, { z0, z1, w = 0.24, t = 0.2, m, s = 0.62, n = 12, seg = 22, inset = 0.12, name = 'edge' }) {
  for (const o of [1, -1]) T.strap(`${name} ${o}`, null, Array.from({ length: n }, (_, i) => { const z = mix(z0, z1, i / (n - 1)); return C.front(o * (C.gap(z) + inset), z, 0.02); }), { w, t, seg, sides: 5, m, s, skin: C.W, dense: n * 2, ao: 0.3, edge: 0.15 });
}
/** A lapel folded back along the opening, from `z0` (a point) to its notch at `z1`: `w` how wide. */
export function lapels(T, C, { z0, z1, w = 0.9, t = 0.17, m = 'coat', s = 0.74, off = 0.16, seg = 12, name = 'lapel', notch = 0.8 }) {
  const W = (u) => w * mix(0.12, 1, ss(0, 0.85, u)) * (u > 0.9 ? mix(1, notch, (u - 0.9) / 0.1) : 1);
  for (const o of [1, -1]) T.strap(`${name} ${o}`, null, Array.from({ length: 11 }, (_, i) => { const u = i / 10; const z = mix(z0, z1, u); return C.front(o * (C.gap(z) + W(u) * 0.85), z, off * mix(0.5, 1, u)); }), { w: W, t, seg, sides: 7, m, s, skin: C.W, dense: 16, ao: 0.35, edge: 0.1 });
}
/** A standing, slightly opened collar. */
export function collar(T, P, { r = [2.35, 2.2], up = 1.7, front = 0.4, open = 1.3, flare = 0.55, m = 'coat', inner = 'lining', tris = 400, s = 0.68, low = 1.0, pipe = m }) {
  const z = P.neckZ; const k = [[z - low - 0.4, r[0] + 0.1, r[1] + 0.05, 0.35], [z, r[0], r[1], 0.4], [z + up, r[0] + flare, r[1] + flare, 0.6]]; const X = r[0] + flare + 0.7;
  T.garment('collar', { lo: [-X, -X, z - low - 0.8], hi: [X, X + 0.8, z + up + 0.8], h: 0.17, tris, hollow: 0.46, skin: T.near(['chest', 'neck']), add: [[bell(k), 0]], ao: 0.35,
    cut: (x, y, q) => Math.max(z - low - q, q - (z + mix(front, up, ss(-2.4, 1.6, y))), Math.min(open + 0.35 * (q - z) - Math.abs(x), -0.4 - y)), paint: (p, n) => ({ m: n[0] * p[0] + n[1] * (p[1] - 0.45) < -0.1 && n[2] < 0.75 ? inner : m, s: s + 0.1 * n[2] }) });
  // its rim, rolled: a clean line where the cut edge would be ragged
  const at = keyed(k); const rim = (a) => { let q = z + up; let p; for (let i = 0; i < 4; i++) { const [rx, ry, cy] = at(q); p = [Math.sin(a) * (rx - 0.2), cy - Math.cos(a) * (ry - 0.2), q]; q = z + mix(front, up, ss(-2.4, 1.6, p[1])); } return p; };
  const a0 = Math.asin(Math.min(0.9, (open + 0.35 * front) / r[0])); const pts = Array.from({ length: 21 }, (_, i) => rim(mix(a0, Math.PI * 2 - a0, i / 20)));
  T.tube('collar rim', pts, { r: 0.25, seg: 26, sides: 6, m: pipe, s: s + 0.02, skin: T.near(['chest', 'neck']), up: [0, 0, 1], ao: 0.15 });
}
/** A sleeve from the shoulder to the wrist in a field of its own, so a resting hand never sticks to the skirts. Returns { end, d }: its mouth and the way it points. */
export function sleeve(T, P, s, { r = [1.5, 1.4, 1.25], m = 'coat', tris = 460, stop = -0.6, folds = 1, tone = 0.62 } = {}) {
  const { J } = P; const o = sg(s); const d = unit(sub(J.wrist[s], J.elbow[s])); const end = add(J.wrist[s], mul(d, stop)); const x = [J.shoulder[s][0] - o * 2.4, J.wrist[s][0] + o * 2.6];
  T.garment(`sleeve ${s}`, { lo: [Math.min(...x), -4.2, J.wrist[s][2] - 1.2], hi: [Math.max(...x), 3.4, J.shoulder[s][2] + 2.4], h: 0.2, tris, whole: true, ao: 0.4, crease: 1.0, skin: T.near([`arm${s}`, `fore${s}`], 1.5),
    add: [[cone(add(J.shoulder[s], [-o * 0.3, 0, -0.35]), J.elbow[s], r[0], r[1]), 0], [cone(J.elbow[s], add(J.wrist[s], mul(d, 0.8)), r[1], r[2]), 0.45]],
    folds: (a, b, z) => { const e = Math.exp(-(((z - J.elbow[s][2]) / 1.7) ** 2)); return folds * (0.17 * e * Math.sin(z * 3.4 + b * 1.2) + 0.07 * Math.sin(z * 2.0 + a * 1.4 + b)); },
    cut: (a, b, z) => dot(sub([a, b, z], end), d), paint: cloth(m, { s: tone, ridge: 0.35 }) });
  return { end, d };
}
/** The assay token: a flat brass disc with a hole through it and a lens in the hole. */
export function token(T, name, at, r, { out = [0, -1, 0], skin, loop = true, up = [0, 0, 1] }) {
  const Z = unit(out);
  T.cuff(`${name} disc`, at, Z, r * 0.68, { w: r * 0.13, t: r * 0.3, m: 'brass', s: 0.66, n: 20, sides: 6, round: 0.3, fwd: up, skin, ao: 0.2 });
  T.cuff(`${name} rim`, add(at, mul(Z, 0.05)), Z, r * 0.95, { w: r * 0.2, t: r * 0.1, m: 'brass', s: 0.76, n: 20, sides: 5, fwd: up, skin, ao: 0.2 });
  T.ball(`${name} lens`, at, r * 0.44, { out: Z, flat: 0.5, skin, seg: 12, rings: 5, ao: 0.05, paint: (c) => { const q = Math.hypot(c[0], c[1]); return { m: 'glass', s: q > 0.75 ? 0.25 : 0.5 + 0.4 * Math.max(0, 0.7 * c[1] - 0.7 * c[0]) + (q < 0.25 ? 0.2 : 0), glow: q < 0.7 ? 0.2 : 0 }; } });
  if (loop) T.cuff(`${name} loop`, add(at, mul(unit(up), r * 1.2)), Z, r * 0.24, { w: 0.09, t: 0.09, m: 'brass', s: 0.7, n: 8, sides: 4, fwd: up, skin });
}
/** The ledger case: a stiff flat box in leather, brass corners, the eye stamped on its flap. `basis` [out, along, up]. */
export function ledger(T, at, basis, { skin, size = [0.8, 2.1, 1.75], m = 'leather' }) {
  const [X, Y, Z] = basis; const [a, b, c] = size; const w = (p) => add(at, add(add(mul(X, p[0]), mul(Y, p[1])), mul(Z, p[2]))); const e = Math.max(a, b, c) + 1.1; const lo = at.map((v) => v - e); const hi = at.map((v) => v + e);
  T.garment('ledger pages', { lo, hi, h: 0.2, tris: 60, skin, add: [[rbox([a * 0.62, b * 0.93, c * 1.02], w([0, 0, 0.12]), 0.1, basis), 0]], paint: (p, n) => ({ m: 'page', s: 0.6 + 0.2 * n[2] + 0.12 * Math.sin(dot(sub(p, at), X) * 14) }) });
  for (const o of [1, -1]) T.garment(`ledger board ${o}`, { lo, hi, h: 0.18, tris: 150, skin, add: [[rbox([0.2, b, c], w([o * (a - 0.18), 0, 0]), 0.18, basis), 0]], paint: cloth(m, { s: 0.6, ridge: 0.6 }) });
  T.garment('ledger spine', { lo, hi, h: 0.18, tris: 110, skin, add: [[rbox([a + 0.05, b, 0.26], w([0, 0, -c + 0.05]), 0.2, basis), 0]], paint: cloth(m, { s: 0.5, ridge: 0.6 }) });
  T.garment('ledger strap', { lo, hi, h: 0.16, tris: 130, skin, add: [[rbox([a + 0.2, 0.42, c + 0.32], w([0, 0, 0.12]), 0.24, basis), 0]], paint: cloth('wine', { s: 0.6, ridge: 0.5 }) });
  for (const y of [1, -1]) for (const z of [1, -1]) T.ball(`ledger corner ${y}${z}`, w([a - 0.02, y * (b - 0.2), z * (c - 0.2)]), 0.42, { m: 'brass', s: 0.6, out: X, flat: 0.55, seg: 6, rings: 3, skin });
  token(T, 'ledger eye', w([a + 0.3, 0, 0.1]), 0.72, { out: X, skin, loop: false, up: Z });
  return w;
}

/** The four joints the skirts hang on, close to the hips' own pivots: a thigh swings with its cloth and not through it. */
export const coatJoints = (P, { x = 2.1, y = 0.5, z = P.hipZ - 0.2, wind = 9 } = {}) => [['FL', 1, -1], ['FR', -1, -1], ['BL', 1, 1], ['BR', -1, 1]].map(([n, a, b], i) => ({ name: `coat${n}`, parent: 'root', at: [a * x, b * y, z], sway: [1.2, 0.6, 0], lag: i * 0.05, wind: [b > 0 ? wind : -2, 0, 0] }));
/** What the thighs push, the cloth follows: wraps every clip of a rig. */
export function followLegs(rig, merge, { front = 1.02, back = 0.8 } = {}) {
  for (const c of Object.values(rig.clips)) { const old = c.pose; c.pose = (t, u) => { const q = old(t, u); const rx = (j, i = 0) => q[j]?.r?.[i] ?? 0; const out = {};
    for (const s of ['L', 'R']) { const a = rx(`leg${s}`); const b = rx(`leg${s === 'L' ? 'R' : 'L'}`); out[`coatF${s}`] = { r: [Math.min(0, front * (Math.min(a, a * 0.7 + b * 0.3) + 0.5)), 0.5 * rx(`leg${s}`, 1), 0] }; out[`coatB${s}`] = { r: [Math.max(0, back * (Math.max(a, a * 0.7 + b * 0.3) - 2)), 0.5 * rx(`leg${s}`, 1), 0] }; }
    return merge(q, out); }; }
  return rig;
}
export { cross, ell, only, spline };

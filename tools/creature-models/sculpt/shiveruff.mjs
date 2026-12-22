// Shiveruff (Ice, the first of the snow foxes): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a snow-white fox pup, mostly head, on four stubby legs in navy socks with a ragged white edge and paler toes; big round blue
// eyes under two cyan flicks of brows, a navy button of a nose, a laughing red mouth with four little fangs; cheeks that burst into tufts; tall white
// ears lined with teal, sheathed in ice crystals down their outer edge, more crystals growing out of the crown; a great cyan ruff round
// the neck, longest on the chest; and a snowball of a tail, white above, its lower half dipped in cyan with a ragged edge.
// The stance is the game's: facing -Y on four planted paws, the snowball up behind it on its left.
//
// `hair`, `combed` and `sockOf` are the fur of the whole line (Blizzhowl and Auroracle import them).
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, lockOf, pushMesh, shard, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  fur: [[0, '#4a66b0'], [0.22, '#7f9fd8'], [0.45, '#b4cdf2'], [0.68, '#d6e6fa'], [0.86, '#f0f8fe'], [1, '#ffffff']],
  ruff: [[0, '#1d5a9c'], [0.25, '#3c93c8'], [0.5, '#5fc4e4'], [0.75, '#8ae9f7'], [1, '#d2fcff']],
  ice: [[0, '#1f5096'], [0.28, '#4390c8'], [0.52, '#6cd0e8'], [0.78, '#a6f4fa'], [1, '#f2ffff']],
  teal: [[0, '#256a8c'], [0.5, '#58b8c8'], [1, '#9cf0ee']],
  sock: [[0, '#0a1436'], [0.3, '#142a5c'], [0.55, '#23457f'], [0.8, '#3c6cab'], [1, '#6c9ed6']],
  ink: [[0, '#080a22'], [0.6, '#16204a'], [1, '#5878b0']],
  eye: [[0, '#0a1440'], [0.3, '#1c4c98'], [0.58, '#3a8cd0'], [0.8, '#74d2f0'], [1, '#d4faff']],
  white: [[0, '#8a9cd0'], [0.5, '#dce8fa'], [1, '#ffffff']],
  mouth: [[0, '#6e0814'], [0.5, '#cc1c26'], [1, '#ff5a48']],
  tongue: [[0, '#b42430'], [0.6, '#ff6054'], [1, '#ffa48c']],
};

// ---- the fur of this line ---------------------------------------------------------------------------------------------

/** A lock of fur to grow out of a field: a curve through `pts`, 2 `W` wide at its root, flat across `out`, ending in a point. */
export function hair(pts, W, out, flat = 1.7, fine = 0.8) {
  const n = 6; const c = Array.from({ length: n + 1 }, (_, i) => spline(pts, i / n)); const r = c.map((_, i) => W * (1 - i / n) ** fine);
  const seg = c.slice(1).map((b, i) => { const ab = sub(b, c[i]); return { a: c[i], ab, l2: Math.max(1e-6, dot(ab, ab)), N: across(out, unit(ab)), r0: r[i], r1: r[i + 1] }; });
  return {
    lo: [0, 1, 2].map((k) => Math.min(...c.map((p) => p[k])) - W), hi: [0, 1, 2].map((k) => Math.max(...c.map((p) => p[k])) + W),
    d: (x, y, z) => {
      let m = 1e9;
      for (const s of seg) { const q = [x - s.a[0], y - s.a[1], z - s.a[2]]; const t = clamp(dot(q, s.ab) / s.l2); const v = sub(q, mul(s.ab, t)); const h = dot(v, s.N); m = Math.min(m, Math.sqrt(dot(v, v) + h * h * (flat * flat - 1)) - mix(s.r0, s.r1, t)); }
      return m * 0.7;
    },
  };
}
/** The path of a lock combed over a field's skin: from `at` it runs `L` along `flow`, hugging the skin for `hug` of its length, then falls free along `end`, lifted off by `lift`. */
export function combed(f, at, flow, L, { lift = 0.5, hug = 0.5, end = flow, n = 4, sink = 0.35 } = {}) {
  let q = snap(f, at); const pts = []; const outs = []; let last = [0, 0, 1];
  for (let i = 0; i <= n; i++) {
    const t = i / n; const g = t <= hug ? f.grad(...q, 0.7) : last; last = g; outs.push(g); pts.push(add(q, mul(g, i === 0 ? -sink : 0.1 + lift * t * t)));
    if (i < n) { const d = unit(lerp3(unit(flow), unit(end), t)); q = t < hug ? snap(f, add(q, mul(across(d, g), L / n))) : add(q, mul(d, L / n)); }
  }
  return { pts, out: (t) => { const x = clamp(t) * n; const i = Math.min(n - 1, Math.floor(x)); return unit(lerp3(outs[i], outs[i + 1], x - i)); } };
}
/**
 * Swept fur grown out of a field itself: long flat locks that lie along the skin and only lift at their tips, so the coat stays one soft skin. `list`: [at, flow, L, W, lift?].
 */
export function pelt(f, list, { k = 0.4, flat = 4, hug = 0.6, lift = 0.5, sink = 0.2, bend = 0.15, fine = 0.9 } = {}) {
  const g = field(f.lo, f.hi, f.h); g.v.set(f.v);
  for (const [at, flow, L, W, up = lift] of list) { const c = combed(g, at, flow, L, { hug, lift: up, sink, end: add(unit(flow), [0, 0, bend]) }); f.add(hair(c.pts, W, c.out(0.6), flat, fine), k); }
}
/** Hair that hangs free of the coat: a clump of `n` strands off one root, combed over a field, their tips split. */
export function shag(S, name, f, { at, flow, L, W, n = 2, R, place = null, ...o }) {
  const c = combed(f, at, flow, L, o); lockOf(S, name, { seg: 5, full: 0.4, flank: 0.2, thick: 0.4, base: 0.8, tipS: 0.98, ao: 0.4, spread: 0.85, ...o, pts: place ? c.pts.map(place.p) : c.pts, out: place ? (t) => place.n(c.out(t)) : c.out, W }, R, n);
}
/**
 * A mouth sculpted open in one skin: the lower half of the muzzle in `f` (a head in its own frame, made with its mouth shut) is swung down by `open` degrees
 * about `hinge` [y, z], and one cavity is carved into both halves. Turning the jaw joint by -open shuts it again, lip on lip.
 * `lip(x, y)` the lip line's height, `w` how wide the jaw is cut out, `yc` how far back, `yb` the depth of the cavity, `dome` [palate, floor], `wall` the lips' thickness.
 */
export function openMouth(f, { hinge, open, lip, w, yc, yb = yc + 0.9, dome = [0.5, 0.45], wall = 0.32 }) {
  const F0 = field(f.lo, f.hi, f.h); F0.v.set(f.v); const A = open * DEG; const [hy, hz] = hinge;
  const back = (p, a) => { const c = Math.cos(a); const s = Math.sin(a); const y = p[1] - hy; const z = p[2] - hz; return [p[0], hy + y * c + z * s, hz - y * s + z * c]; };
  /** Where a point sat while the mouth was shut, and how far down the wedge between the lips it lies (0 the upper one, 1 the lower). */
  const shut = (p) => { if (p[2] >= lip(p[0], p[1]) || p[1] > hy) return [p, 0]; const q = back(p, A); if (q[2] <= lip(q[0], q[1])) return [q, 1]; let a = 0; let b = 1; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; const r = back(p, A * m); if (r[2] < lip(r[0], r[1])) a = m; else b = m; } return [back(p, A * a), a]; };
  const block = (q) => Math.max(q[2] - lip(q[0], q[1]), Math.abs(q[0]) - w, q[1] - yc);
  const each = (g, fn) => { let o = 0; for (let z = 0; z < g.n[2]; z++) for (let y = 0; y < g.n[1]; y++) for (let x = 0; x < g.n[0]; x++, o++) g.v[o] = fn([g.lo[0] + x * g.h, g.lo[1] + y * g.h, g.lo[2] + z * g.h], g.v[o]); };
  const cave = (q) => Math.max(F0.at(...q) + wall, q[2] - lip(q[0], q[1]) - dome[0], lip(q[0], q[1]) - q[2] - dome[1], Math.abs(q[0]) - w + 0.1, q[1] - yb);
  each(f, (p, d) => { if (p[1] > yc + 1.2 && p[1] > yb + 0.4) return d; const up = Math.max(d, -block(p)); const q = back(p, A); const lo = Math.max(F0.at(...q), q[2] - lip(q[0], q[1]) + 0.02, Math.abs(q[0]) - w, q[1] - yc - 0.9);   // it reaches back into the throat, or a notch opens under the cheek
    const [c] = shut(p); const k = 0.12; const h = Math.max(k - Math.abs(up - lo), 0) / k; return Math.max(Math.min(up, lo) - h * h * k * 0.25, -cave(c)); });
  const jawOf = (p) => { const [q, t] = shut(p); return ss(0.05, 0.95, t) * ss(yc + 0.9, yc - 0.5, q[1]) * ss(w + 0.8, w - 0.1, Math.abs(q[0])); };
  return {
    F0, shut, jaw: (p) => { const [q] = shut(p); return q; },
    /** The place on the open mouth of a point of the shut one that belongs to the lower jaw. */
    lower: (p) => back(p, -A),
    weights: (p) => { const j = jawOf(p); return [['head', 1 - j], ['jaw', j]]; },
    /** The point of the shut face straight ahead at (x, z). */
    front(x, z) { let y = f.lo[1] + 0.1; while (F0.at(x, y, z) > 0.01 && y < 2) y += clamp(F0.at(x, y, z) * 0.7, 0.01, 0.2); return [x, y, z]; },
    /** The tongue on the jaw, and teeth: [name, x, y, length, 1 upper or 0 lower, thickness]. */
    fill(S, H, k, { tongueAt: c, tongueR: r, teeth, lip: z0 }) {
      const O = back([0, 0, 0], -A); const low = placeAt(H.p(O), [[1, 0, 0], H.n(sub(back([0, 1, 0], -A), O)), H.n(sub(back([0, 0, 1], -A), O))], k); const one = (j) => () => [[j, 1]];
      if (r) { const g = field(add(c, mul(r, -1.5)), add(c, mul(r, 1.5)), 0.11); g.add(ell(r, c)); g.sub(cone(add(c, [0, -r[1], r[2] + 0.04]), add(c, [0, r[1], r[2] + 0.04]), 0.05, 0.05), 0.14); S.surface('tongue', g, { place: low, tris: 180, ao: 0.25, whole: true, skin: one('jaw'), paint: (p, n, { cav }) => ({ m: 'tongue', s: 0.72 - 0.4 * cav }) }); }
      for (const o of [1, -1]) for (const [nm, x, y, L, up, w] of teeth) { const z = z0(x, y) + (up ? 0.1 : -0.1); const e = up ? -1 : 1; S.sweep(`${nm} ${o}`, { pts: [[x * o, y, z], [x * o, y - 0.04, z + e * L * 0.6], [x * o * 0.98, y, z + e * L]].map((v) => (up ? H : low).p(v)), seg: 3, sides: 6, up: [0, -1, 0], caps: false, whole: true, ao: 0, width: (t) => w * (1 - t ** 1.6) + 0.03, paint: () => ({ m: 'white', s: 0.97 }), skin: one(up ? 'head' : 'jaw') }); }
    },
    /** A button of a nose with a light on it. */
    nose(S, H, { at: c, r, m = 'ink' }) { const n = field(add(c, mul(r, -2)), add(c, mul(r, 2)), 0.07); n.add(ell(r, c)); n.add(ell([r[0] * 0.5, r[1] * 0.8, r[2] * 0.75], add(c, [0, 0.02, -r[2] * 0.8])), 0.25); S.surface('nose', n, { place: H, tris: 240, ao: 0, skin: () => [['head', 1]], paint: (p, g) => ({ m, s: Math.hypot((p[0] - c[0] + 0.12) / (r[0] * 0.42), (p[2] - c[2] - 0.55 * r[2]) / (r[2] * 0.26)) < 1 ? 1 : 0.35 + 0.25 * g[2] }) }); },
    /** The paint of the lips and the inside, or null outside. `lit`: how light the cave is. */
inside(p, lit = 0.55) { const [q] = shut(p); const deep = F0.at(...q); if (Math.abs(p[0]) > w - 0.04 || q[1] > yc + 1 || deep > -wall * 0.5 || (deep > -wall * 1.15 && cave(q) > 0.12)) return null; return { m: 'mouth', s: lit - 0.3 * ss(yc - 0.4, yb, q[1]) }; },
    /** The line of the shut lips, drawn on the upper one from the middle to `reach` on either side. */
    seam(S, H, { reach, lip: z0, w: thick = 0.075, m = 'ink', s = 0.35, y: y0 = -4 }) { for (const o of [1, -1]) decal(S, `lip ${o}`, F0, { pts: [0.02, 0.3, 0.55, 0.8, 1].map((t) => { const x = t * reach * o; const [, y] = this.front(x, z0(x, y0)); return [x, y, z0(x, y) + 0.03]; }), w: (t) => thick * (1 - 0.5 * t), seg: 11, m, s, lift: 0.035, ao: 0, place: H, skin: () => [['head', 1]] }); },
  };
}
/** A ragged fur edge round a limb: uneven teeth, 0 where two of them meet. */
export const ragged = (a, n = 9, seed = 0) => { const x = (((a / (Math.PI * 2)) % 1) + 1) % 1 * n; const i = Math.floor(x); const r = x - i; const h = 0.72 + 0.28 * Math.sin((i % n) * 12.9 + seed); const p = 0.5 + 0.2 * Math.sin(i * 7.3 + seed); return h * (r < p ? r / p : (1 - r) / (1 - p)); };
/**
 * A sock and its paw as one skin over a leg of the body's field `f`: a hair wider than the leg, its top torn into points. `at` the ankle, `top` how high it reaches, `turn` degrees outwards.
 */
export function sockOf(S, name, f, { at, top, tooth = 1.3, turn = 0, size = 1, knee, skin, tris = 620, m = 'sock', tone = 0, seed = 0, claws = null }) {
  const t = turn * DEG; const X = [Math.cos(t), Math.sin(t), 0]; const Y = [-Math.sin(t), Math.cos(t), 0]; const k = size; const q = (x, y, z) => add([at[0], at[1], 0], add(add(mul(X, x * k), mul(Y, y * k)), [0, 0, z * k])); const B = [X, Y, [0, 0, 1]];
  const g = field([at[0] - 4.4 * k, Math.min(at[1], knee[1]) - 5.6 * k, -0.6], [at[0] + 4.4 * k, Math.max(at[1], knee[1]) + 3.8 * k, top + tooth + 1], 0.17); let o = 0;
  for (let z = 0; z < g.n[2]; z++) for (let y = 0; y < g.n[1]; y++) for (let x = 0; x < g.n[0]; x++, o++) { const p = [g.lo[0] + x * g.h, g.lo[1] + y * g.h, g.lo[2] + z * g.h]; g.v[o] = f.at(...p) - 0.26; }
  g.add(cone(at, q(0, -0.2, 1.7), 1.75 * k, 1.85 * k), 0.6); g.add(ell([2.1 * k, 2.4 * k, 1.5 * k], q(0, -0.9, 1.35), B), 0.8);
  const toes = [-1.32, 0, 1.32]; for (const x of toes) g.add(ell([0.84 * k, 1.2 * k, 1.0 * k], q(x, -2.75 + 0.16 * x * x, 1.0), B), 0.14);
  g.sub(rbox([9, 14, 3], [at[0], at[1], -3], 0.05), 0.2);
  const cut = (p) => { const c = lerp3(at, knee, clamp((p[2] - at[2]) / Math.max(0.5, knee[2] - at[2]))); return top + tooth * ragged(Math.atan2(p[0] - c[0], p[1] - c[1]), 9, seed); };
  g.and({ d: (x, y, z) => (z - cut([x, y, z])) * 0.75 }, 0.08);
  S.surface(name, g, {
    tris, crease: 0.7, ao: 0.4, colour: 1.0, error: 0.06, whole: true, skin,
    paint: (p, n, { cav }) => { const l = [dot(sub(p, [at[0], at[1], 0]), X) / k, dot(sub(p, [at[0], at[1], 0]), Y) / k]; const toe = l[1] < -1.4 && p[2] < 2.4 * k; return { m, s: (toe ? 0.72 : 0.4) + tone - 0.8 * cav + 0.2 * n[2] + 0.05 * Math.sin(p[2] * 3 + p[0] * 2) }; },
  });
  if (claws) for (const [i, x] of toes.entries()) S.sweep(`${name} claw ${i}`, { pts: [q(x, -3.6 + 0.16 * x * x, 1.1), q(x * 1.03, -4.4 + 0.16 * x * x, 0.9), q(x * 1.05, -4.9 + 0.16 * x * x, 0.2)], seg: 3, sides: 5, up: [0, 0, 1], caps: false, ao: 0.1, width: (u) => 0.36 * k * (1 - u ** 1.6) + 0.02, paint: () => ({ m: claws, s: 0.8 }), skin });
}
/** The back of a head: rows of split locks combed from the crown down over the nape, `spec` [how far back from the crown 0..1, how many, how wide the row, length, width]. */
export function nape(S, name, f, H, R, { rows = [[0.18, 5, 0.9, 1.7, 0.42], [0.42, 6, 1.15, 1.8, 0.45], [0.68, 6, 1.25, 1.6, 0.42]], c = [0, 0.6, 0.4], r = 5, joint = 'head', ...o } = {}) {
  let i = 0; const j = (a) => (R() * 2 - 1) * a;
  for (const [v, n, w, L, W] of rows) for (let q = 0; q < n; q++) { const az = mix(-w, w, (q + 0.5) / n) + j(0.12); const el = mix(1.5, -0.7, v) + j(0.08); const at = add(c, [Math.sin(az) * Math.cos(el) * r, Math.cos(az) * Math.cos(el) * r, Math.sin(el) * r]); shag(S, `${name} ${i++}`, f, { at, flow: [Math.sin(az) * 0.35 + j(0.25), 0.4, -1], L: L * 2 * (1 + j(0.22)), W: W * 1.7 * (1 + j(0.15)), n: 2, R, place: H, lift: 0.28, hug: 0.8, sink: 0.2, end: [Math.sin(az) * 0.5 + j(0.3), 0.6, -1], base: 0.7, tipS: 0.98, flank: 0.28, skin: () => [[joint, 1]], ...o }); }
}
/** Fur painted from the field alone: creases and undersides in the ramp's shade, a soft grain along the coat. */
export const coat = (m, hi = 0.93, g = 0.04) => (p, n, { cav, ridge }) => ({ m, s: hi - 0.62 * cav + 0.16 * (ridge - 0.25) - 0.26 * ss(0.1, -0.9, n[2]) + g * Math.sin(p[1] * 2.1 + 1.6 * Math.sin(p[2] * 0.9)) * Math.sin(p[2] * 1.7 + p[0] * 1.3) });
/**
 * An eye built of clean discs instead of paint on a mesh: a lens [rx, rz] of `depth` and, each a hair above the last, its `layers` { at: [x, z], r: [a, b], m, s | s(x, z), glow }.
 * Everything is cut off at the lens's own rim (`k` of it) and at the lid's edge `lid(x)`, x towards the outer corner. `o` the side.
 */
export function glassEye(S, name, E, o, { r: [rx, rz], depth = 0.7, k = 0.93, rim = { m: 'ink', s: 0.12 }, lid = () => 9, low = () => -9, layers, joint }) {
  const v = []; const T = []; const n = 22;
  const put = (cx, cz, a, b, lay, lift, edge, rings) => {
    const o0 = v.length; for (let i = 0; i <= rings; i++) for (let j = 0; j < n; j++) {
      const t = (j / n) * Math.PI * 2; const q = i / rings; let x = cx + Math.cos(t) * a * q; let z = cz + Math.sin(t) * b * q; const h = Math.hypot(x / rx, z / rz) / edge; if (h > 1) { x /= h; z /= h; }
      z = Math.max(low(x * o) + (edge < 1 ? 0.12 : 0), Math.min(z, lid(x * o) - (edge < 1 ? 0.24 : 0))); const y = -depth * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - (z / rz) ** 2)); const s = typeof lay.s === 'function' ? lay.s(x, z, q) : lay.s;
      const N = unit([x / rx ** 2, (y - 0.02) / depth ** 2, z / rz ** 2]); v.push({ p: add(add(E.at, mul(E.axes[1], y - lift)), add(mul(E.axes[0], x), mul(E.axes[2], z))), n: add(add(mul(E.axes[0], N[0]), mul(E.axes[1], N[1])), mul(E.axes[2], N[2])), m: lay.m, s, glow: typeof lay.glow === 'function' ? lay.glow(x, z) : lay.glow ?? 0, ao: 0, skin: [[joint, 1]] });
      if (i < rings) { const p0 = o0 + i * n + j; const p1 = o0 + i * n + ((j + 1) % n); T.push(p0, p0 + n, p1 + n, p0, p1 + n, p1); }
    }
  };
  put(0, 0, rx, rz, rim, 0, 1, 4); layers.forEach((l, i) => put(l.at[0], l.at[1], l.r[0], l.r[1], l, 0.045 * (i + 1), k, l.rings ?? (Math.max(l.r[0] / rx, l.r[1] / rz) > 0.5 ? 4 : 2)));
  const from = S.M.idx.length; pushMesh(S, name, v, T, 0); S.M.occ.push([from, S.M.idx.length]); S.M.keep.push([from, S.M.idx.length]);
}
/** Two fields as one, blended by `k`, sampled in the first one's box: what a collar is combed over. */
export function merged(f, g, k = 3) {
  const on = field(f.lo, f.hi, f.h); let o = 0;
  for (let z = 0; z < on.n[2]; z++) for (let y = 0; y < on.n[1]; y++) for (let x = 0; x < on.n[0]; x++, o++) { const p = [on.lo[0] + x * on.h, on.lo[1] + y * on.h, on.lo[2] + z * on.h]; const a = f.v[o]; const b = p.every((v, i) => v > g.lo[i] + 0.3 && v < g.hi[i] - 0.3) ? g.at(...p) : 8; const h = Math.max(k - Math.abs(a - b), 0) / k; on.v[o] = Math.min(a, b) - h * h * k * 0.25; }
  return on;
}
/**
 * One row of a collar: `n` clumps round the neck from azimuth `a0` to `a1` (0 ahead, 90 to its left), rooted on an ellipse `r` round `c` at height `z`, combed over `on`
 * down and outwards, back over the nape; each a little off from the last, some of three strands.
 */
export function collar(S, name, on, R, { c, r, z, dip = 0.8, n, L, W, a0 = -180, a1 = 180, front = 0.5, back = 0.28, lift = 0.9, splay = 0.45, m = 'ruff', tone = 0, jit = 0.07, skin, ...o }) {
  const j = (a) => (R() * 2 - 1) * a;
  for (let i = 0; i < n; i++) {
    const a = (mix(a0, a1, (i + 0.5) / n) + j(0.32 * (a1 - a0) / n)) * DEG; const cs = Math.cos(a); const s = Math.sin(a); const fr = ss(0.2, 0.95, cs); const bk = ss(0, -0.8, cs);
    const flow = add([s * (splay + 0.6 * (1 - fr)) + j(0.25), 0.2 - 0.6 * cs, 0], [0, 0, -1 + 0.8 * bk]);
    const { pts, out } = combed(on, [c[0] + s * r[0], c[1] - cs * r[1], z + j(0.5) - dip * fr], flow, L * (0.72 + front * fr + back * bk) * (1 + j(0.24)), { lift: lift + 0.8 * R(), hug: 0.42, end: add(flow, [s * 0.7 + j(0.3), -cs * 0.7, 0.1]), sink: 0.5 });
    lockOf(S, `${name} ${i}`, { pts, out, W: W * (1 + j(0.2)), seg: 7, m, base: 0.66, tipS: 0.88, flank: 0.26, full: 0.5, thick: 0.34, tone: j(jit) + tone, ao: 0.45, spread: 0.85, skin, ...o }, R, 2 + (i % 3 === 0 ? 1 : 0));
  }
}
/** A fox's ear on its own axes (x outwards across it, y the open side, z up it): a leaf `w` half wide and `h` tall, cupped round a lining of ramp `m`. Returns at(x, y, t) and its skin. */
export function foxEar(S, name, { root, D, F: f0, o, w = 3.5, h = 11.8, lining = 'teal', m = 'fur', joint, tris = 720, back = 0.93 }) {
  const F = across(f0, D); const X0 = cross(F, D); const X = dot(X0, [o, 0, 0]) > 0 ? X0 : mul(X0, -1); const k = w / 3.5; const q = h / 11.8; const hollow = (z) => 2.5 * k * Math.sin(Math.PI * clamp(0.22 + 0.76 * clamp((z / q - 0.4) / 9.0))) ** 0.8 + 0.01;
  const at = (x, y, t) => add(root, add(add(mul(X, x), mul(F, y)), mul(D, t))); const skin = (p) => { const u = ss(-0.6, 2.0, dot(sub(p, root), D)); return [['head', 1 - u], [joint, u]]; };
  const e = field([-4.6 * k, -2.4, -2.6], [4.6 * k, 2.6, h + 1.6], 0.17 + 0.03 * k);
  e.add({ lo: [-4.4 * k, -2.2, -2.4], hi: [4.4 * k, 2.4, h + 1.4], d: (x, y, z) => { const t = clamp(z / (h - 0.2)); const v = k * spline1([3.3, 3.5, 3.0, 2.0, 0.95, 0.02], t); const b = (1.15 * (1 - t) ** 0.7 + 0.12) * k ** 0.5; const c = (0.12 / k) * x * x * (1 - 0.6 * t); return Math.max((Math.hypot(x / v, (y + 0.2 - c * 0.5) / b) - 1) * Math.min(v, b) * 0.9, z - h, -z - 2.2); } });
  e.sub({ lo: [-3 * k, 0, 0.6 * q], hi: [3 * k, 2.6, 9.6 * q], d: (x, y, z) => (Math.hypot(x / hollow(z), (y - 1.3) / 1.25) - 1) * 0.8 * Math.min(1, k) }, 0.25);
  S.surface(name, e, { place: placeAt(root, [X, F, D]), tris, crease: 0.7, ao: 0.35, colour: 1.8, error: 0.02, whole: true, skin, paint: (p, n, { cav }) => (n[1] > 0.1 && p[2] > 0.5 * q && p[2] < 9.4 * q && Math.abs(p[0]) < hollow(p[2]) - 0.15 ? { m: lining, s: 0.62 - 0.3 * cav + 0.12 * Math.sin(p[0] * 3 + p[2] * 0.5) } : { m, s: back - 0.4 * cav - 0.14 * ss(0, -1, n[1]) }) });
  return { at, X, F, D, skin };
}
/** A thin line pressed on a face (a lash, a smile), on a joint of its own. */
export const inkLine = (S, name, joint, pts, w, m = 'ink', s = 0.2) => S.sweep(name, { pts, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s }), skin: () => [[joint, 1]] });
/** A head's own frame: `at`, pitched up by `pitch` degrees, scaled by `k`; and its mirror for the right-hand side's parts. */
export function headFrame({ at, pitch = 0, k = 1 }) { const c = Math.cos(pitch * DEG); const s = Math.sin(pitch * DEG); const B = [[1, 0, 0], [0, c, s], [0, -s, c]]; const F = placeAt(at, B, k); F.back = (p) => { const q = mul(sub(p, at), 1 / k); return B.map((v) => dot(v, q)); }; return F; }
/** The frame of an eye that lies on a head's field: x across, y into the head, z up along the skull, its outer corner raised by `tilt`. */
export function eyeFrame(f, H, k, o, [x, z], { sink = 0.05, flat = 0.4, side = 0.9, tilt = 0 } = {}) {
  let y = f.lo[1] + 0.1; while (f.at(o * x, y, z) > 0.005) { y += clamp(f.at(o * x, y, z) * 0.7, 0.01, 0.2); if (y > 2) throw new Error('no face there'); }
  const g = f.grad(o * x, y, z, 0.5); const Yv = mul(unit([g[0] * side, g[1], g[2] * flat]), -1); const Z0 = across([0, 0, 1], Yv); const X0 = cross(Yv, Z0); const c = Math.cos(o * tilt * DEG); const q = Math.sin(o * tilt * DEG);
  const L = [add(mul(X0, c), mul(Z0, q)), Yv, add(mul(Z0, c), mul(X0, -q))]; const W = L.map((v) => H.n(v)); const at = H.p(add([o * x, y, z], mul(Yv, sink)));
  // the same frame as rotate([rx, ry, rz]) for its joint
  return { at, axes: W, local: { at: [o * x, y, z], axes: L }, rot: [Math.atan2(W[1][2], W[2][2]) / DEG, Math.asin(clamp(-W[0][2], -1, 1)) / DEG, Math.atan2(W[0][1], W[0][0]) / DEG], on: (u, v, lift = 0.05) => { let q = add([o * x, y, z], add(add(mul(L[0], u / k), mul(L[2], v / k)), mul(Yv, -0.8))); for (let i = 0; i < 40 && f.at(...q) > 0.004; i++) q = add(q, mul(Yv, clamp(f.at(...q) * 0.8, 0.004, 0.2))); return H.p(add(q, mul(Yv, -lift))); } };
}

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const FEET = ['FL', 'FR', 'BL', 'BR'];
export const LEG = Object.fromEntries(FEET.map((n) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -0.7, FR: 0.7, BL: 0.8, BR: -0.8 }[n]; const q = n[0] === 'F' ? { hip: [4.5, -4.2, 10.6], knee: [5.4, -3.3 + d * 0.5, 6.4], ankle: [5.6, -4.6 + d, 2.8] } : { hip: [4.6, 7.4, 10.8], knee: [5.8, 5.9 + d * 0.5, 6.6], ankle: [5.8, 8.6 + d, 2.8] }; return [n, Object.fromEntries(Object.entries(q).map(([k, p]) => [k, [o * p[0], p[1], p[2]]]))]; }));
export const PIVOT = [0, 1.8, 12.6];
export const HEAD = { at: [0, -7.6, 25.0], pitch: 0, k: 2.35 };
const H = headFrame(HEAD);
const hl = H.back;
const HF = (() => {
  const f = field([-6.0, -6.4, -5.6], [6.0, 5.4, 5.2], 0.13);
  f.add(ell([4.2, 3.6, 3.45], [0, 0.6, 0.5])); f.add(both(ell([2.15, 2.0, 1.7], [2.15, -0.1, -0.8])), 1.0); f.add(ell([3.4, 3.0, 2.4], [0, 1.2, -1.2]), 1.0);
  f.add(cone([0, -1.6, -0.85], [0, -3.35, -1.05], 1.95, 1.25), 1.1); f.add(both(ell([0.85, 0.85, 0.6], [0.55, -3.7, -0.95])), 0.4);
  return f;
})();
const lipZ = (x, y) => -1.42 + 0.26 * Math.min(1.7, Math.abs(x)) ** 2 - 0.02 * (y + 4);
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [2.05, 0.5], { sink: 0.05 })]));
const ER = [2.55, 2.75];
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k * 0.9, 0.2, ER[1] / HEAD.k * 0.9], EYES[s].local.at, EYES[s].local.axes), 0.35);   // the ball of the eye under its lid
export const JAW = { hinge: [-0.9, -1.5], open: 25 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 1.45, yc: -2.2, yb: -1.6, dome: [0.45, 0.42], wall: 0.3 });
// the cheeks burst into tufts, bent back at their ends; more behind the ears and down the nape
for (const [a, b, c, w] of [
  [[2.8, -0.9, 0.5], [4.3, 0.1, 0.8], [5.3, 1.9, 1.5], 0.95], [[2.6, -1.1, -0.5], [4.6, -0.2, -0.5], [6.1, 1.6, -0.1], 1.2], [[2.4, -1.2, -1.4], [4.1, -0.5, -2.0], [5.3, 1.1, -2.3], 1.05], [[1.9, -1.0, -1.9], [2.9, -0.7, -2.8], [3.6, 0.1, -3.5], 0.8],
]) HF.add(both(hair([a, b, c], w, [0.75, -0.8, 0.15], 2.1, 0.95)), 0.3);
pelt(HF, [[3.7, 1.0, 1.3, 0.3, 0.55, -1, 4.4, 1.15], [-3.7, 1.1, 1.2, -0.3, 0.55, -1, 4.6, 1.15], [2.6, 2.6, 1.2, 0.35, 0.35, -1, 4.2, 1.15], [-2.7, 2.6, 0.9, -0.3, 0.35, -1, 4.0, 1.15], [0.9, 3.4, 1.7, 0.1, 0.3, -1, 4.4, 1.2], [-1.0, 3.5, 0.5, -0.14, 0.3, -1, 4.2, 1.2]].map(([x, y, z, dx, dy, dz, L, W]) => [[x, y, z], [dx, dy, dz], L, W, 0.45]), { k: 0.3, sink: 0.2, bend: 0.1, flat: 2.8 });
export const TAIL = [[0.4, 9.0, 15.0], [1.8, 11.4, 16.6], [4.0, 13.0, 18.6], [6.6, 14.2, 21.4]];
export const BALL = [7.2, 14.6, 23.0]; const BR = 7.4;
export const J = {
  body: [0, 3.4, 13.0], chest: [0, -3.0, 14.6], head: [0, -5.4, 19.4], jaw: H.p([0, ...JAW.hinge]), eye: { L: EYES.L.at, R: EYES.R.at }, ear: { L: H.p([2.5, 0.5, 2.8]), R: H.p([-2.5, 0.5, 2.8]) },
  ruffC: [0, -10.0, 17.4], ruffS: { L: [6.0, -5.6, 17.6], R: [-6.0, -5.6, 17.6] }, tail: [TAIL[0], TAIL[1], TAIL[2]],
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const bodyW = skinBy([
  ['body', ell([6.6, 6.2, 5.8], [0, 5.4, 13.2])], ['chest', ell([6.4, 6.0, 6.0], [0, -4.0, 14.2])],
  ...FEET.flatMap((n) => [[`leg${n}`, cone(add(LEG[n].hip, [0, 0, -1.0]), LEG[n].knee, 2.8, 2.6)], [`shin${n}`, cone(LEG[n].knee, add(LEG[n].ankle, [0, 0, 1.4]), 2.4, 2.1)], [`foot${n}`, ell([2.4, 2.6, 1.8], add(LEG[n].ankle, [0, -0.4, -1.4]))]]),
], 2.0);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(1204);
  const f = body(S); ruff(S, R, f); head(S, R); face(S); ears(S, R); tail(S);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

function body(S) {
  const f = field([-11, -13, 1.2], [11, 14, 24.6], 0.23);
  f.add(ell([6.9, 6.8, 6.3], [0, 4.8, 13.6])); f.add(ell([6.5, 6.0, 6.6], [0, -3.8, 14.0]), 2.6); f.add(cone([0, -4.0, 17], [0, -3.6, 20.8], 5.4, 4.4), 2);
  for (const n of FEET) { const q = LEG[n]; f.add(cone(q.hip, q.knee, n[0] === 'F' ? 3.4 : 4.1, 3.0), 1.4); f.add(cone(q.knee, q.ankle, 2.95, 2.5), 0.8); }
  // the coat breaks into licks at the elbows, the flanks, the haunches and the seat
  pelt(f, [1, -1].flatMap((o) => [[7.4, 1.2, 14.4, 0.1, 0.9, -0.7, 6.4, 2.3], [8.4, 7.0, 15.0, 0, 0.75, -1, 7.4, 2.7], [5.0, 10.4, 18.4, -0.05, 0.4, -1, 7.6, 2.7], [7.4, -2.4, 10.6, 0.1, 0.9, -0.8, 5.0, 2.0], ].map(([x, y, z, dx, dy, dz, L, W]) => [[x * o, y, z], [dx * o, dy, dz], L, W])), { k: 1.1, flat: 3, lift: 0.9 });
  S.surface('body', f, { tris: 2600, crease: 1.4, ao: 0.35, colour: 1.0, whole: true, skin: bodyW, paint: (p, n, q) => (p[2] < 4.6 ? { m: 'sock', s: 0.4 } : coat('fur', 0.95)(p, n, q)) });
  for (const [i, n] of FEET.entries()) { const q = LEG[n]; sockOf(S, `sock ${n}`, f, { at: q.ankle, knee: q.knee, top: n[0] === 'F' ? 4.9 : 5.2, tooth: 1.9, turn: Math.sign(q.hip[0]) * 9, size: 1.42, seed: i * 1.7, tris: 560, skin: (p) => { const w = ss(3.9, 2.2, p[2]); const u = ss(5.6, 7.4, p[2]) * 0.4; return [[`leg${n}`, u * (1 - w)], [`shin${n}`, (1 - u) * (1 - w)], [`foot${n}`, w]]; } }); }
  return f;
}

/** The collar: rows of split locks combed down and out over a hidden mass, longest on the chest, sweeping back over the nape. */
function ruff(S, R, bodyF) {
  const f = field([-11.6, -15.4, 6], [11.6, 9.4, 25], 0.3);
  f.add(ell([7.8, 6.4, 5.2], [0, -5.2, 17.4])); f.add(ell([5.2, 3.6, 5.2], [0, -8.6, 14.6]), 2.4); f.add(ell([7.4, 5.6, 3.4], [0, -4.0, 19.4]), 1.5);
  const on = merged(f, bodyF);   // combed over the body too, or the nape's locks would sink into the back
  const skin = (p) => { const front = ss(-8.0, -10.6, p[1]) * ss(19.5, 15.5, p[2]); const sd = ss(3.5, 7.6, Math.abs(p[0])) * (1 - front); const o = p[0] > 0 ? 'L' : 'R'; return [['ruffC', front], [`ruff${o}`, sd], ['chest', Math.max(0, 1 - front - sd)]]; };
  S.surface('ruff mass', f, { tris: 700, error: 0.1, crease: 1.2, ao: 0.4, skin, paint: (p, n, { cav }) => ({ m: 'ruff', s: 0.5 - 0.3 * cav + 0.08 * n[2] }) });
  const o = { c: [0, -5.4], r: [8.4, 7.4], skin };
  collar(S, 'ruff low', on, R, { ...o, z: 15.0, n: 9, L: 6.6, W: 1.9, a0: -118, a1: 118, tone: -0.12 }); collar(S, 'ruff mid', on, R, { ...o, z: 17.0, n: 12, L: 7.4, W: 2.0, tone: -0.03 }); collar(S, 'ruff top', on, R, { ...o, z: 19.8, n: 11, L: 6.6, W: 1.9, tone: 0.04 });
}

function head(S, R) {
  S.surface('head', HF, { place: H, tris: 4300, crease: 0.75, ao: 0.32, colour: 1.4, error: 0.022, whole: true, skin: (p, v) => MOUTH.weights(hl(p)), paint: (p, n, q) => MOUTH.inside(p) ?? { m: 'fur', s: Math.max(0.34, 0.97 - 0.62 * q.cav + 0.14 * (q.ridge - 0.25) - 0.26 * ss(-0.1, -0.95, n[2]) - 0.1 * ss(0.4, 1, n[1])) } });
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -2.75, -1.92], tongueR: [0.82, 1.3, 0.26], teeth: [['fang', 1.0, -3.4, 0.62, 1, 0.44], ['tooth', 0.8, -3.5, 0.5, 0, 0.44]], lip: lipZ });
  nape(S, 'nape', MOUTH.F0, H, R, { base: 0.78, flank: 0.22 });
  for (const o of [1, -1]) {
    decal(S, `brow ${o}`, MOUTH.F0, { pts: [[1.15, 2.08], [1.6, 2.35], [2.2, 2.3]].map(([x, z]) => MOUTH.front(x * o, z)), w: (t) => 0.32 * Math.sin(Math.PI * mix(0.12, 0.9, t)) ** 0.7, seg: 7, across: 2, m: 'ruff', s: 0.74, lift: 0.04, ao: 0, place: H, skin: only('head') });
  }
  MOUTH.seam(S, H, { reach: 1.45, lip: lipZ });
  MOUTH.nose(S, H, { at: [0, -4.47, -0.42], r: [0.62, 0.42, 0.4] });
}

function face(S) {
  const look = process.argv[1]?.endsWith('look.mjs');
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s);
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 1.05, k: 0.92, joint: `eye${s}`, layers: [
      { at: [0.05 * o, -0.42], r: [ER[0] * 0.95, ER[1] * 0.9], m: 'white', s: (x, z) => 0.94 - 0.4 * ss(0.4, 2.0, z) }, { at: [-0.18 * o, -0.16], r: [2.02, 2.36], m: 'eye', s: 0.14 },
      { at: [-0.18 * o, -0.16], r: [1.84, 2.18], m: 'eye', s: (x, z) => mix(0.44, 0.95, ss(1.0, -1.6, z)), glow: (x, z) => 0.12 * ss(0, -1.5, z), rings: 4 }, { at: [-0.18 * o, -0.06], r: [0.84, 1.08], m: 'eye', s: 0.02 },
      { at: [-0.7, 0.98], r: [0.62, 0.7], m: 'white', s: 1, glow: 0.35 }, { at: [0.78, -1.05], r: [0.28, 0.32], m: 'white', s: 1, glow: 0.2 },
    ] });
    if (look) continue;
    inkLine(S, `shut ${s}`, `shut${s}`, [[-1.9, 0.2], [-1.0, -0.7], [0, -1.0], [1.0, -0.7], [1.9, 0.2]].map(([x, z]) => E.on(x, z - 0.2)), 0.32); inkLine(S, `happy ${s}`, `happy${s}`, [[-1.9, -0.9], [-1.05, 0.5], [0, 1.05], [1.05, 0.5], [1.9, -0.9]].map(([x, z]) => E.on(x, z - 0.2)), 0.36);
  }
}

/** Tall ears: a white leaf cupped round a teal lining, plates of ice down the outer edge, crystals at the crown. */
function ears(S, R) {
  for (const s of SIDES) {
    const o = sideOf(s); const { at, X: Xo, F, D } = foxEar(S, `ear ${s}`, { root: J.ear[s], D: unit([o * 0.5, 0.06, 0.86]), F: [o * 0.34, -1, 0.1], o, joint: `ear${s}` });
    const ice = (nm, x, y, t, dx, dy, dz, L, W, k, tone = 0) => shard(S, `${nm} ${s}`, { at: at(x, y, t), dir: add(add(mul(Xo, dx), mul(F, dy)), mul(D, dz)), out: F, L, W, flat: 0.55, n: 5, m: 'ice', girdle: 0.34, neck: 0.72, tone, ao: 0.3, skin: k }, R);
    ice('plate a', 1.5, 0.1, 4.2, 0.34, 0, 1, 8.4, 2.3, only(`ear${s}`), 0.04); ice('plate b', 2.6, 0.2, 2.6, 0.95, 0.05, 0.75, 7.0, 1.9, only(`ear${s}`)); ice('plate c', 2.7, 0.3, 0.8, 1, 0.05, 0.3, 5.6, 1.6, only(`ear${s}`), 0.04);
    const crown = (nm, x, y, z, d, L, W) => { const q = snap(HF, [x * o, y, z], -0.25); shard(S, `${nm} ${s}`, { at: H.p(q), dir: [d[0] * o, d[1], d[2]], out: [0.2 * o, -1, 0.2], L, W, flat: 0.62, n: 5, m: 'ice', girdle: 0.42, neck: 0.74, ao: 0.3, skin: only('head') }, R); };
    crown('crown', 1.7, -1.5, 3.2, [0.26, -0.2, 1], 7.2, 2.1); if (o > 0) crown('crown small', 0.72, -1.7, 3.4, [0.0, -0.26, 1], 4.6, 1.35);
  }
}

/** The snowball: white fur in soft licks, its lower half dipped in cyan, the dip a skin of its own so the ragged edge stays clean. */
function tail(S) {
  const f = field([BALL[0] - 9.4, BALL[1] - 9.4, BALL[2] - 9.4], [BALL[0] + 9.4, BALL[1] + 9.4, BALL[2] + 9.4], 0.25);
  f.add(ell([BR, BR, BR * 0.98], BALL));
  f.warp(f.lo, f.hi, (x, y, z) => 0.16 * Math.sin(Math.atan2(x - BALL[0], y - BALL[1]) * 9 + 1.4 * Math.sin(z * 0.5)) * ss(-6, 0, z - BALL[2]) * ss(7, 4, z - BALL[2]));
  const skin = (p) => { const k = ss(BALL[2] - 7, BALL[2] - 3, p[2]); return [['tail2', 0.5 * (1 - k)], ['tail3', 1 - 0.5 * (1 - k)]]; };
  const edge = (x, y) => { const a = Math.atan2(x - BALL[0], y - BALL[1]); return BALL[2] - 1.8 + 1.0 * Math.sin(a + 0.6) + 4.4 * ragged(a, 9, 2.1) ** 1.3 + 1.6 * ragged(a, 23, 0.4); };
  S.surface('snowball', f, { tris: 900, crease: 1.0, ao: 0.3, colour: 1.2, whole: true, skin, paint: (p, n, { cav }) => (p[2] < edge(p[0], p[1]) - 1.2 ? { m: 'ruff', s: 0.55 } : { m: 'fur', s: 0.97 - 0.6 * cav - 0.12 * ss(0.3, 0.9, n[0]) - 0.05 * ss(4, -3, p[2] - BALL[2]) }) });
  const g = field(f.lo, [f.hi[0], f.hi[1], BALL[2] + 5], 0.22); { let o = 0; for (let z = 0; z < g.n[2]; z++) for (let y = 0; y < g.n[1]; y++) for (let x = 0; x < g.n[0]; x++, o++) g.v[o] = f.at(g.lo[0] + x * g.h, g.lo[1] + y * g.h, g.lo[2] + z * g.h) - 0.24; }
  g.and({ d: (x, y, z) => (z - edge(x, y)) * 0.6 }, 0.06);
  S.surface('dip', g, { tris: 1300, crease: 1.0, ao: 0.3, colour: 1.2, error: 0.03, whole: true, skin, paint: (p, n, { cav }) => ({ m: 'ruff', s: 0.7 - 0.5 * cav - 0.3 * ss(BALL[2] + 1, BALL[2] - 6.5, p[2]) + 0.05 * Math.sin(Math.atan2(p[0] - BALL[0], p[1] - BALL[1]) * 13) }) });
  S.sweep('stalk', { pts: TAIL, seg: 14, sides: 10, up: [0, 0, 1], width: (t) => mix(2.6, 3.0, t), ao: 0.4, paint: ({ n }) => ({ m: 'fur', s: 0.8 + 0.12 * n[2] }), skin: (p, { t }) => chainW('tail', 3, 'body', t) });
}

// Gustuff (Flying, the lamb that is half a cloud): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a lamb of cumulus: lavender puffs piled into a body, a ruff, a mop over the brow, a small round cluster of puffs for a tail, white where the light falls, violet in the folds; a head that sits low in a collar of wool wider than itself, which goes straight over into the back; a smooth lilac face with big indigo eyes, a
// dark wedge of a nose and a wide little smile; two brown horns rolled up like ammonites at its temples; four stout woolly legs on dark cloven hooves; and two pairs of small wings, pale blue feathers under a white
// edge: one pair standing up behind the head, one lying back over the haunches. The stance is the game's: facing -Y, square on its feet.
//
// `puffs`, `drifts`, `wisps`, `sky`, `cloudWing` and `coil` are the line's: Cirrileap is made of them.
import { DEG, add, across, cone, cross, ell, field, lerp3, mix, mul, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { dressRoo, rooHead } from './joeyjab.mjs';
import { SIDES, sideOf, skinBy, snap } from './lib/kit.mjs';
import { cloven, spread } from './mufflo.mjs';
import { hair } from './shiveruff.mjs';
import { fourLegs, hang } from './tuskling.mjs';

export const RAMPS = {
  cloud: [[0, '#56408a'], [0.2, '#8068b4'], [0.42, '#b29adc'], [0.62, '#d8c4f0'], [0.82, '#f2e4fa'], [1, '#fffafc']],
  fur: [[0, '#624a94'], [0.25, '#9a80c4'], [0.5, '#cab2e6'], [0.72, '#e8d6f6'], [0.9, '#f6eafc'], [1, '#ffffff']],
  cream: [[0, '#745aa0'], [0.25, '#a890cc'], [0.5, '#d4beec'], [0.75, '#f0e0fa'], [1, '#fff8ff']],
  quill: [[0, '#465a9c'], [0.25, '#6e8ac8'], [0.5, '#98b8e8'], [0.75, '#bcd8f8'], [1, '#ecf8ff']],
  horn: [[0, '#2a170e'], [0.25, '#573824'], [0.5, '#84604a'], [0.72, '#ac846a'], [0.9, '#d0ab90'], [1, '#f0d8c4']],
  hoof: [[0, '#140c08'], [0.35, '#382419'], [0.65, '#5e4232'], [0.88, '#8a6a56'], [1, '#b89a86']],
  indigo: [[0, '#1a1648'], [0.4, '#3a3488'], [0.75, '#6a62c4'], [1, '#a49cf0']],
  ink: [[0, '#0c0a10'], [0.6, '#2e2a34'], [1, '#7c7888']],
  white: [[0, '#b0a8d0'], [0.5, '#ece6fa'], [1, '#ffffff']],
  mouth: [[0, '#5a1428'], [0.5, '#b04058'], [1, '#f08c98']],
  tongue: [[0, '#b04c64'], [0.6, '#f4909c'], [1, '#ffc0c4']],
};

// ---- what a cloud with legs is made of --------------------------------------------------------------------------------

/**
 * Cumulus on a field's skin: `n` puffs spread over the ellipsoid `c`, `r`, their radius `size` give or take `vary`, sunk in by `sink` of it; big ones first, small ones in the gaps (`crumbs` as many again). `keep(p, n)` leaves some out.
 */
export function puffs(f, R, { c, r, n, size, vary = 0.35, sink = 0.5, k = 0.35, keep = () => true, crumbs = 0.6, squash = 0.86 }) {
  const g = field(f.lo, f.hi, f.h); g.v.set(f.v); const j = (a) => (R() * 2 - 1) * a;
  for (const [m, z] of [[n, 1], [Math.round(n * crumbs), 0.55]]) for (const d0 of spread(m)) {
    const e = 1.1 / Math.sqrt(m); const d = unit([d0[0] + j(e), d0[1] + j(e), d0[2] + j(e)]); const p = snap(g, [0, 1, 2].map((i) => c[i] + d[i] * r[i])); if (Math.abs(g.at(...p)) > 0.4) continue; const q = g.grad(...p, 1.2); if (!keep(p, q)) continue;
    const s = size * z * (1 + j(vary)); f.add(ell([s, s, s * squash], add(p, mul(q, -sink * s))), k);
  }
  return f;
}
/**
 * Fleece of weather: cumulus the way it grows. Over the ellipsoid `c`, `r` come `n` great puffs, no two of a size (up to `size`), and round the rim of each a cluster of `buds`, a third to two thirds as big, leaning on it: so there is
 * never a lone knob, nor a lattice of equal balls. `k` how softly they flow together. `keep(p, n)` leaves some out.
 */
export function drifts(f, R, { c, r, n = 18, size = 3.4, buds = 4, keep = () => true, k = 0.55, sink = 0.5 }) {
  const g = field(f.lo, f.hi, f.h); g.v.set(f.v); const j = (a) => (R() * 2 - 1) * a; const small = [];
  for (const d0 of spread(n)) {
    const e = 1.2 / Math.sqrt(n); const d = unit([d0[0] + j(e), d0[1] + j(e), d0[2] + j(e)]); const p = snap(g, [0, 1, 2].map((i) => c[i] + d[i] * r[i])); if (Math.abs(g.at(...p)) > 0.4) continue; const q = g.grad(...p, 1.4); if (!keep(p, q)) continue;
    const s = size * (0.62 + 0.38 * R()); f.add(ell([s, s, s * 0.8], add(p, mul(q, -sink * s))), k); const X = across([0.2, 0.3, 1], q); const Y = cross(q, X); const a0 = R() * 6.28;
    for (let i = 0; i < buds; i++) { const a = a0 + ((i + j(0.3)) / buds) * 6.28; const t = s * (0.32 + 0.34 * R()); const w = s * 0.92 + t * 0.15; small.push([add(p, add(mul(X, Math.cos(a) * w), mul(Y, Math.sin(a) * w))), t]); }
  }
  for (const [p0, t] of small) { const p = snap(g, p0); if (Math.abs(g.at(...p)) > 0.4) continue; const q = g.grad(...p, 1.2); if (keep(p, q)) f.add(ell([t, t, t * 0.85], add(p, mul(q, -0.28 * t))), k * 0.7); }
  return f;
}
/** Wisps swept over a fleece: `list` of [at, flow, length, width, lift]: flat tapered locks that lie on it and leave it only at their tips. */
export function wisps(f, list, { k = 0.55, flat = 2.2, fine = 0.75, hug = 0.55 } = {}) { const g = field(f.lo, f.hi, f.h); g.v.set(f.v); for (const [at, flow, L, W, lift = 0.6] of list) f.add(hang(g, at, flow, L, W, { lift, flat, fine, hug, n: 7 }), k); return f; }
/** The colour of a cloud: white where a puff turns to the light, one violet step down in the folds, darker under the belly (`z0` where the shade starts, `z1` where it is deepest). */
export const sky = (z0, z1, { m = 'cloud', hi = 0.72, deep = 0.75, dark = 0.26 } = {}) => (p, n, { cav, ridge }) => ({ m, s: hi - deep * cav + 0.12 * (ridge - 0.25) + 0.24 * n[2] - 0.05 * n[1] - dark * ss(z0, z1, p[2]) });
/**
 * A wing of feathers along an arm `pts`, flat to `N`: `rows` of { n, from, to (their place along the arm), d0, d1 (which way the first and the last point), L (lengths along the row), W, m, off (how far the row lies off the
 * arm along N, both faces alike when 0), up (how far up over the arm their roots go, so they cover it), tone }, a cloudy leading edge of radius `r` over their roots. `skin(u, p)` the weights by the share of the arm.
 */
export function cloudWing(S, name, { pts, N, rows, r, R, skin, edge = 'cloud', lumps = 7, seg = 6, woolly = false }) {
  const j = (a) => (R() * 2 - 1) * a; const F = unit(N);
  for (const [q, w] of rows.entries()) for (let i = 0; i < w.n; i++) {
    const v = w.n > 1 ? i / (w.n - 1) : 0.5; const u = mix(w.from ?? 0.05, w.to ?? 1, v); const root = w.up ? add(spline(pts, u), add(mul(F, w.off * (1 - 0.5 * u)), mul(unit(lerp3(unit(w.d0), unit(w.d1), v)), -w.up * (1 - 0.5 * u)))) : add(spline(pts, u), mul(F, w.off ?? 0)); const d = unit(add(lerp3(unit(w.d0), unit(w.d1), v), [j(0.05), j(0.05), j(0.05)])); const L = spline1(w.L, v) * (1 + j(0.05)); const bow = mul(across(unit(sub(spline(pts, Math.min(1, u + 0.05)), spline(pts, Math.max(0, u - 0.05)))), d), -0.09 * L);
    const W = (typeof w.W === 'function' ? w.W(v) : w.W); const face = unit(add(F, mul(across(d, F), 0.22 * (i % 2 ? 1 : -1) * 0.2))); const t0 = (w.tone ?? 0) + j(0.05) - 0.05 * (i % 2);
    S.sweep(`${name} ${q}.${i}`, { pts: [sub(root, mul(d, 0.04 * L)), add(add(root, mul(d, 0.36 * L)), mul(bow, 0.8)), add(add(root, mul(d, 0.7 * L)), bow), add(root, mul(d, L))], seg, sides: 6, up: face, round: 0.3, caps: false, whole: true, ao: 0.35, ease: (x) => 1 - (1 - x) ** 1.3, width: (t) => W * (0.5 + 0.5 * ss(0, 0.4, t)) * ((1 - t ** 3.4) ** 0.62 + 0.012), thick: (t) => 0.26 * W ** 0.5 * (1.3 - 0.8 * t) * ((1 - t ** 5) + 0.05), paint: ({ t, side: x }) => ({ m: w.m, s: 0.5 + 0.4 * t + t0 - 0.24 * ss(0.62, 1, Math.abs(x)) + 0.1 * ss(0.25, 0, Math.abs(x)) }), skin: (p) => skin(u, p) });
  }
  const lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])) - r * 1.9); const hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])) + r * 1.9); const f = field(lo, hi, 0.2); const M = 12; const w = (t) => r * (1 - 0.62 * t); for (let i = 0; i < M; i++) f.add(cone(spline(pts, i / M), spline(pts, (i + 1) / M), w(i / M), w((i + 1) / M)), 0.4);
  for (let i = 0; i < lumps; i++) { const t = (i + 0.4) / lumps; f.add(ell([w(t), w(t), w(t)].map((v) => v * (0.86 + 0.24 * R())), add(spline(pts, t), [j(0.22 * r), j(0.15 * r), j(0.22 * r)])), 0.9); }
  // short down over the arm, lapping towards the tip, or it is a bare pipe
  if (!woolly) { const lead = mul(unit(lerp3(unit(rows[0].d0), unit(rows[0].d1), 0.5)), -1); for (let i = 0; i < lumps * 3; i++) { const t = 0.02 + (0.8 * i) / (lumps * 3); const d = unit(sub(spline(pts, t + 0.04), spline(pts, t))); const n = unit(add(across(lead, d), mul(F, [0, 1.3, -1.3][i % 3] + j(0.3)))); const b = (v, k) => add(spline(pts, Math.min(1, t + v)), mul(n, k * w(t))); f.add(hair([b(-0.03, 0.35), b(0.07, 0.8), b(0.15, 1.05), b(0.22, 1.35)], w(t) * 0.8, n, 1.7, 0.6), 0.25); } }
  // or, `woolly`, uneven puffs all over it, their side and size left to chance: placed in turn round the arm they are a twisted rope
  else for (let i = 0; i < lumps * 7; i++) { const t = 0.01 + 0.95 * ((i + R()) / (lumps * 7)); const d = unit(sub(spline(pts, Math.min(1, t + 0.04)), spline(pts, Math.max(0, t - 0.04)))); const n = across([j(1), j(1), j(1)], d); const q = w(t) * (0.42 + 0.5 * R()); f.add(ell([q, q, q * 0.9], add(spline(pts, t), mul(n, w(t) * 0.95 - 0.35 * q))), 0.3); }
  const uOf = (p) => { let b = 0; let m = 1e9; for (let i = 0; i <= 20; i++) { const q = sub(p, spline(pts, i / 20)); const d = q[0] ** 2 + q[1] ** 2 + q[2] ** 2; if (d < m) { m = d; b = i / 20; } } return b; };
  S.surface(`${name} edge`, f, { tris: Math.round(90 * lumps), crease: 0.9, ao: 0.35, colour: 1.0, error: 0.04, whole: true, skin: (p) => skin(uOf(p), p), paint: sky(-9, -10, { m: edge, hi: 0.76, deep: 0.6 }) });
}
/** A ram's horn rolled up in the plane across `n` round `c`: `turns` of a spiral from radius `r0` to `r1` starting at angle `a0`, the tube from `w0` to a point; `rise` how far the roll climbs out along `n`, `flick` lets the tip run out of the curl. */
export function coil(S, name, { c, n, a0 = 130, turns = 1.35, r0, r1, w0, rise = 1.2, flick = 0, dir = -1, ribs = 30, m = 'horn', seg = 56, skin, deep = 0.16, tip = [0, 0, 0] }) {
  const N = unit(n); const U = across([0, 0, 1], N); const X = cross(U, N); const pts = Array.from({ length: 19 }, (_, i) => { const t = i / 18; const a = (a0 + dir * 360 * turns * t) * DEG; const r = mix(r0, r1, t ** 0.85) + flick * ss(0.8, 1, t); return add(add(add(c, add(mul(X, Math.cos(a) * r), mul(U, Math.sin(a) * r))), mul(N, mix(-rise * 0.5, rise * 0.5, t))), mul(tip, ss(0.78, 1, t))); });
  const w = (t) => w0 * spline1([0.96, 1, 0.92, 0.78, 0.6, 0.38, 0.05], t); S.sweep(name, { pts, seg, sides: 12, whole: true, ao: 0.45, up: (t, tan) => across(add(sub(spline(pts, t), c), mul(N, 0.4)), tan), width: w, thick: (t) => w(t) * 0.94, bump: (t) => deep * (Math.abs(Math.sin(t * ribs)) - 0.5) * (1 - 0.7 * t), paint: ({ t, top, n: q }) => ({ m, s: 0.26 + 0.38 * Math.abs(Math.sin(t * ribs)) ** 0.7 + 0.2 * q[2] - 0.08 * q[1] + 0.08 * top + 0.08 * t }), skin });
}

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export { FEET } from './tuskling.mjs';
export const LEG = fourLegs({ hip: [4.7, -3.8, 10.2], knee: [5.3, -4.0, 6.0], ankle: [5.6, -4.4, 2.5] }, { hip: [4.7, 9.6, 10.2], knee: [5.4, 9.0, 6.0], ankle: [5.7, 10.2, 2.5] }, 0.8);
export const PIVOT = [0, 2.6, 14];
/** How far the head sits down into its collar. */
const LOW = -4.4; const D0 = [0, -1.2, LOW];
const FACE = rooHead({ at: [0, -9.6, 26.2 + LOW], k: 2.05, long: -0.15, skull: [2.95, 2.8, 2.9], eye: [1.5, 0.05], tilt: 3, er: [1.0, 1.15], open: 22 }); export const { EYES, JAW } = FACE; const H = FACE.H;
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
/** The middle of the tail. */
const TAIL = [0, 15.9, 18.4];
export const J = { body: [0, 5, 14], chest: [0, -1.4, 15], head: [0, -4.8, 18.0], jaw: H.p([0, ...JAW.hinge]), wing: lr([5.4, 0.6, 19.4]), hind: lr([5.2, 7.0, 18.6]), cap: [0, -7.8, 31.6 + LOW], tail: [[0, 13.2, 18.2]] };

const only = (j) => () => [[j, 1]];
const trunkW = skinBy([['body', ell([8.4, 8, 7], [0, 8.0, 15])], ['chest', ell([8, 7, 8], [0, -3.0, 16])]], 5);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(616);
  body(S, R); for (const [i, n] of Object.keys(LEG).entries()) leg(S, R, n, i); hood(S, R); head(S); wings(S, R);
  for (const s of SIDES) { const o = sideOf(s); coil(S, `horn ${s}`, { c: [7.3 * o, -8.6, 30.0 + LOW], n: [0.8 * o, -0.6, 0.12], a0: o > 0 ? 125 : 55, dir: o > 0 ? -1 : 1, turns: 1.42, r0: 3.0, r1: 0.75, w0: 1.75, rise: 1.5, ribs: 28, skin: only('head') }); }
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

/** One round cloud: the collar stands out wider than the head and runs over the shoulders straight into the back; breast, back and rump all in the same uneven drifts. */
function body(S, R) {
  const f = field([-14.5, -16, 4], [14.5, 21.6, 27.5], 0.28); f.add(ell([8.4, 9.2, 7.4], [0, 5.6, 14.4])); f.add(ell([10.0, 7.0, 7.2], [0, -3.2, 15.6]), 4); f.add(ell([8.0, 6.4, 5.0], [0, 0.4, 19.6]), 3.5);
  drifts(f, R, { c: [0, 7.0, 14.8], r: [9.2, 10.0, 8.0], n: 26, size: 3.6, keep: (p) => p[1] > 1.0 });
  drifts(f, R, { c: [0, -2.6, 16.2], r: [10.8, 8.6, 7.4], n: 28, size: 3.8, keep: (p) => p[1] < 4.0 && p[2] > 8 });
  // the tail: a small round cluster of the same puffs, grown out of the rump in the same skin
  // its foot is filled first and puffs lie over the join underneath (all round it they would be a ring, with two ears on top), and the folds round it stay light: a dark pit under a tail reads as an opening
  f.add(ell([3.1, 1.9, 3.1], [TAIL[0], TAIL[1] - 2.0, TAIL[2] - 0.2]), 1.4); f.add(ell([2.2, 2.1, 2.2], TAIL), 1.4); drifts(f, R, { c: TAIL, r: [2.6, 2.6, 2.6], n: 17, size: 1.75, buds: 3, k: 0.3, sink: 0.35, keep: (p) => p[1] > 14.9 });
  for (let i = 0; i < 6; i++) { const a = (178 + ((i + 0.6 * R()) / 6) * 200) * DEG; const q = 1.1 + 0.8 * R(); const p = snap(f, [TAIL[0] + 4.0 * Math.cos(a), TAIL[1] - 1.6, TAIL[2] + 4.0 * Math.sin(a)]); f.add(ell([q, q, q * 0.9], add(p, [0, -0.25 * q, 0])), 0.35); }
  const wool = sky(13.5, 6, { hi: 0.74, deep: 0.62 }); const near = (p) => ss(6.4, 4.4, Math.hypot(p[0] - TAIL[0], p[1] - TAIL[1] + 1, p[2] - TAIL[2]));
  S.surface('body', f, { tris: 6550, crease: 1.2, ao: 0.4, colour: 1.0, error: 0.05, whole: true, skin: (p) => { const v = ss(4.6, 3.0, Math.hypot(p[0] - TAIL[0], p[1] - TAIL[1] - 0.6, p[2] - TAIL[2])); return v > 0 ? [...trunkW(p).map(([n, x]) => [n, x * (1 - v)]), ['tail1', v]] : trunkW(p); }, paint: (p, n, q) => { const v = wool(p, n, q); const w = near(p); return w > 0 ? { m: v.m, s: mix(v.s, Math.max(v.s, 0.47), w), ao: mix(0.4, 0.2, w) } : v; } });
}
/** A leg of wool, a puff at the knee, a dark cloven hoof. */
function leg(S, R, n, i) {
  const q = LEG[n]; const f = field([q.ankle[0] - 5, Math.min(q.hip[1], q.ankle[1]) - 4.6, 1.2], [q.ankle[0] + 5, Math.max(q.hip[1], q.ankle[1]) + 4.6, 14.4], 0.22); f.add(cone(q.hip, q.knee, 3.0, 2.5)); f.add(cone(q.knee, add(q.ankle, [0, 0, 0.4]), 2.4, 2.0), 0.8); puffs(f, R, { c: [q.knee[0], (q.knee[1] + q.ankle[1]) / 2, 6.6], r: [2.5, 2.5, 4.6], n: 12, size: 1.8, sink: 0.5, crumbs: 0.5, keep: (p) => p[2] > 3 }); f.and({ d: (x, y, z) => 2.5 + 0.3 * Math.sin(3 * Math.atan2(x - q.ankle[0], y - q.ankle[1]) + i) - z }, 0.4);
  const w = skinBy([[`leg${n}`, cone(q.hip, q.knee, 2.6, 2.2)], [`shin${n}`, cone(q.knee, q.ankle, 2.1, 1.9)]], 1.6); S.surface(`leg ${n}`, f, { tris: 700, crease: 1.0, ao: 0.42, colour: 1.0, error: 0.045, whole: true, skin: w, paint: sky(8, 2, { hi: 0.72, dark: 0.16 }) });
  cloven(S, `foot ${n}`, { knee: add(q.ankle, [0, 0, 0.5]), ankle: q.ankle, h: 2.4, w: 1.85, turn: Math.sign(q.hip[0]) * 8, tris: 560, skin: only(`foot${n}`) });
}

/** The mop over the crown and brow, puffs down the cheeks. */
function hood(S, R) {
  const at = (p) => add(p, D0); const f = field(at([-11, -17.5, 16.5]), at([11, 5, 41]), 0.24); f.add(ell([6.4, 5.8, 5.8], at([0, -5.6, 30.4]))); f.add(ell([7.4, 5.4, 6.0], at([0, -2.8, 24.8])), 2.5); const open = (x, y, z) => { const q = H.back([x, y, z]); return Math.hypot(q[0] / 2.75, (q[2] + 0.62) / 2.62); };
  drifts(f, R, { c: at([0, -4.6, 28.2]), r: [7.4, 6.6, 8.2], n: 20, size: 3.0, buds: 3, keep: (p) => open(...p) > 1.12 || p[1] > -8.2 });
  f.sub({ lo: f.lo, hi: at([11, -7.4, 33]), d: (x, y, z) => Math.max((open(x, y, z) - 1 + 0.05 * Math.sin(Math.atan2(x, z - 25 - LOW) * 7)) * 5, y + 9.2) }, 0.7);
  for (const [x, z, q] of [[0.2, 34.0, 2.7], [-2.9, 33.6, 2.1], [3.1, 33.4, 2.4], [-1.2, 31.8, 1.9], [1.5, 32.2, 1.4]]) f.add(ell([q, q, q * 0.9], at([x, -12.2 + 0.1 * x * x + (34 - z) * -0.25, z])), 0.5);   // the forelock
  S.surface('hood', f, { tris: 3000, crease: 1.1, ao: 0.4, colour: 1.0, error: 0.05, whole: true, skin: (p) => { const z = p[2] - LOW; const w = ss(18.6, 23.6, z); const c = 0.6 * ss(31.4, 35.4, z); return [['chest', 1 - w], ['head', w * (1 - c)], ['cap', w * c]]; }, paint: sky(24 + LOW, 17 + LOW, { hi: 0.74, dark: 0.1, deep: 0.65 }) });
}
const head = (S) => dressRoo(S, FACE, { r: [1.8, 2.2], tone: 0.84, tris: 2200, noseR: [0.56, 0.3, 0.32], lid: () => 9, layers: (o) => [{ at: [0, 0], r: [1.8, 2.2], m: 'white', s: 0.9 }, { at: [-0.18 * o, -0.05], r: [1.62, 2.08], m: 'indigo', s: (x, z) => 0.62 - 0.55 * ss(-1.3, 0.7, z), glow: 0.06 }, { at: [-0.3 * o, 0.1], r: [0.8, 1.1], m: 'indigo', s: 0.04 }, { at: [-0.72 * o, 0.78], r: [0.56, 0.62], m: 'white', s: 1, glow: 0.3 }, { at: [0.4 * o, -0.95], r: [0.3, 0.32], m: 'white', s: 0.85, glow: 0.15 }] });

/** Two pairs of little wings: one up behind the head, one back over the haunches. */
function wings(S, R) {
  for (const s of SIDES) {
    const o = sideOf(s); const M = ([x, y, z]) => [x * o, y, z]; const rigid = (joint, base) => (u) => { const w = ss(0.02, 0.2, u); return [[base, 1 - w], [joint, w]]; };
    cloudWing(S, `wing ${s}`, { pts: [[5.0, 0.6, 18.6], [8.2, 1.8, 22.8], [10.6, 2.8, 27.0], [11.6, 3.2, 30.6]].map(M), N: M([0.35, -1, 0.1]), r: 1.15, R, skin: rigid(`wing${s}`, 'chest'), woolly: true, lumps: 6, seg: 5, rows: [
      { n: 8, from: 0.08, to: 0.98, d0: M([0.95, 0.3, -0.35]), d1: M([0.3, 0.1, 1]), L: [4.6, 6.4, 7.4, 7.6, 7.0], W: 1.2, m: 'quill', off: 0, tone: -0.06 }, { n: 8, from: 0.06, to: 0.96, d0: M([0.9, 0.3, -0.15]), d1: M([0.45, 0.1, 0.9]), L: [3.9, 4.7, 4.9], W: 1.05, m: 'quill', off: 1.2, up: 0.9, tone: 0.16 }, { n: 8, from: 0.06, to: 0.96, d0: M([0.9, 0.3, -0.15]), d1: M([0.45, 0.1, 0.9]), L: [3.9, 4.7, 4.9], W: 1.05, m: 'quill', off: -1.2, up: 0.9, tone: 0.16 }] });
    cloudWing(S, `hind ${s}`, { pts: [[4.6, 6.0, 17.8], [8.4, 10.2, 21.2], [11.6, 14.8, 24.8], [13.2, 18.2, 28.0]].map(M), N: M([1, -0.55, 0.45]), r: 1.3, R, skin: rigid(`hind${s}`, 'body'), woolly: true, lumps: 6, seg: 5, rows: [
      { n: 8, from: 0.08, to: 0.98, d0: M([0.55, 0.4, -0.7]), d1: M([0.4, 0.85, 0.5]), L: [5.8, 7.7, 8.8, 9.0, 8.2], W: 1.5, m: 'quill', off: 0, tone: -0.06 }, { n: 8, from: 0.06, to: 0.96, d0: M([0.55, 0.45, -0.6]), d1: M([0.4, 0.85, 0.35]), L: [4.6, 5.6, 5.8], W: 1.3, m: 'quill', off: 1.35, up: 1.05, tone: 0.16 }, { n: 8, from: 0.06, to: 0.96, d0: M([0.55, 0.45, -0.6]), d1: M([0.4, 0.85, 0.35]), L: [4.6, 5.6, 5.8], W: 1.3, m: 'quill', off: -1.35, up: 1.05, tone: 0.16 }] });
  }
}

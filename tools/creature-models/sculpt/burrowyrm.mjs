// Burrowyrm (the first of the dune drakes): a sand wyrm's hatchling, sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a stout orange body that rises out of its burrow, wide at the foot and narrower at the neck; a cream belly in bands, with a brown crease
// under each; a big head, orange over the crown with a tongue of orange down between the eyes, cream round the eyes and all over a long, drooping shovel of a
// muzzle; two slits of nostrils; huge violet eyes, dark at the top, with a square light and a sparkle; two stubby crystals for horns, white where the light
// falls; crystal thorns down the back, flat on top and tapering downwards; round it the sand it has thrown up.
// The art's back is a plain orange column. In three dimensions that does not read as a dragon, so here the back departs from it on purpose: the neck bends in an
// S, broad pointed plates overlap down it, each hemmed in dune colour, the skull is flat and long with brow ridges and jaw corners that show from behind, and the
// crystals begin on the back of the head.
// The stance is the game's: facing -Y. The sand is no plinth: slabs of it lie about, loose, on joints of their own, and turn over as the wyrm ploughs along.
//
// Shared with the rest of this batch: `layEye` (an eye pressed onto a curved skin), `thorn` (a cut crystal), `lids` (the shut and the happy line).
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, mix, mul, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, decal, pushMesh, sideOf } from './lib/kit.mjs';
import { glassEye, openMouth } from './lib/kit2.mjs';
import { eyeFrame, hair, headFrame, inkLine } from './shiveruff.mjs';

// ---- shared by this batch ---------------------------------------------------------------------------------------------

export const on = (j) => () => [[j, 1]];
const LOOK = process.argv[1]?.endsWith('look.mjs');
/** Runs `draw` (an eye) and presses all it made onto a skin: `f` the field of the head in its own frame H, scaled by `k`. The lens [rx, rz, depth] keeps `keep` of its own bulge, the layers on it all of theirs. */
export function layEye(S, E, f, H, k, draw, { lens: [rx, rz, depth], keep = 0.5, off = 0.1 }) {
  const v0 = S.M.pos.length / 3; draw(); const { pos, nrm } = S.M; const Y = E.axes[1];
  for (let i = v0 * 3; i < pos.length; i += 3) {
    const q = sub([pos[i], pos[i + 1], pos[i + 2]], E.at); const bulge = depth * Math.sqrt(Math.max(0, 1 - (dot(q, E.axes[0]) / rx) ** 2 - (dot(q, E.axes[2]) / rz) ** 2)); const out = keep * bulge + Math.max(0, -dot(q, Y) - bulge); let p = add(add(E.at, mul(E.axes[0], dot(q, E.axes[0]))), add(mul(E.axes[2], dot(q, E.axes[2])), mul(Y, -1.6 * k)));
    for (let n = 0; n < 70; n++) { const d = f.at(...H.back(p)) * k; if (d < 0.01) break; p = add(p, mul(Y, clamp(d * 0.7, 0.01, 0.5))); }
    const g = H.n(f.grad(...H.back(p), 0.4)); p = add(p, mul(g, off + out)); const m = unit(add(mul(g, 0.7), mul([nrm[i], nrm[i + 1], nrm[i + 2]], 0.5)));
    for (let a = 0; a < 3; a++) { pos[i + a] = p[a]; nrm[i + a] = m[a]; }
  }
}
/** A colour with a clean edge: the skin of `f` a step `by` further out inside the outline `sd` (a true distance, below 0 inside), its rim a little wall instead of a feathered edge. */
export function skinPatch(S, name, f, lo, hi, sd, { h = 0.12, by = 0.07, round = 0.05, ...o }) {
  const g = field(lo, hi, h); let i = 0; const [nx, ny, nz] = g.n;
  for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++, i++) { const p = [lo[0] + a * h, lo[1] + b * h, lo[2] + c * h]; const d = f.at(...p); if (Math.abs(d) > 4 * h + by) { g.v[i] = Math.max(d, 4 * h); if (d < 0) g.v[i] = Math.max(d, sd(p)); continue; } const e = sd(p); g.v[i] = Math.max(d - by, e) + round * Math.max(0, 1 - Math.abs(d - by - e) / (4 * round)) ** 2; }
  S.surface(name, g, { ao: 0.3, error: 0.01, colour: 0.6, whole: true, keep: (p) => f.at(...p) > by * 0.25, ...o });
}
/** The two lines an eye shuts to, on joints shut<s> and happy<s>: short and flat, the outer corner lowest. `r` the lens. */
export function lids(S, s, E, [rx, rz], w = 0.3, m = 'ink', { drop = 0.16, lift = 0.05, tone = 0.2 } = {}) {
  if (LOOK) return; const o = sideOf(s); const at = (l) => l.map(([x, z]) => E.on(x * o * rx, z * rz, lift));
  inkLine(S, `shut ${s}`, `shut${s}`, at([[-0.72, 0.02 - drop], [-0.3, -0.12 - drop], [0.2, -0.2 - drop], [0.76, -0.22 - drop]]), w, m, tone);
  inkLine(S, `happy ${s}`, `happy${s}`, at([[-0.74, -0.34], [-0.4, 0.12], [0, 0.3], [0.42, 0.1], [0.78, -0.42]]), w * 1.1, m, tone);
}
/**
 * A cut crystal that grows out of a skin: `foot` its outline there [[x, y], …] (x across, y up) round `at`, `n` the way out, `up`, a girdle at `g` of its length and a tip.
 * Every facet has one tone: white where it looks up, violet below.
 */
export function thorn(S, name, { at, n, up = [0, 0, 1], foot, L, tip = [0, 0], g = 0.45, k = 0.82, slide = [0, 0], m = 'gem', skin, sink = 0.5, tone = 0, light = [-0.35, -0.25, 0.9] }) {
  const N = unit(n); const Y = across(up, N); const X = cross(Y, N); const P = (x, y, h) => add(at, add(add(mul(X, x), mul(Y, y)), mul(N, h)));
  const c = [0, 1].map((i) => foot.reduce((a, q) => a + q[i], 0) / foot.length); const r0 = foot.map(([x, y]) => P(x, y, -sink)); const r1 = foot.map(([x, y]) => P(c[0] + (x - c[0]) * k + slide[0], c[1] + (y - c[1]) * k + slide[1], L * g)); const T0 = P(c[0] + tip[0], c[1] + tip[1], L);
  const mid = P(c[0], c[1], L * 0.3); const v = []; const T = []; const li = unit(light);
  const face = (q, e) => { let f = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (dot(f, sub(q[0], mid)) < 0) f = mul(f, -1); const s = 0.42 + 0.46 * dot(f, li) + tone; const o = v.length; q.forEach((p, i) => v.push({ p, n: f, m, s: s + e[i], ao: 0.3, skin: skin(p) })); for (let i = 1; i + 1 < q.length; i++) T.push(o, o + i, o + i + 1); };
  foot.forEach((_, i) => { const j = (i + 1) % foot.length; face([r0[i], r0[j], r1[j], r1[i]], [-0.2, -0.2, 0.02, 0.02]); face([r1[i], r1[j], T0], [0.04, 0.04, 0.12]); });
  pushMesh(S, name, v, T, 0.3);
}
// ---- Burrowyrm --------------------------------------------------------------------------------------------------------

/** A slab of packed sand: a lump cut by flat planes, sharp-edged, lying on the ground. r = [x, y, z], `n` how many cuts. */
function slab(S, name, { at, r, seed, skin, tris = 90, tone = 0, turn = 0, tip = 0, n = 9 }) {
  const R = rng(seed * 97 + 5); const q = Math.max(...r); const c = Math.cos(turn * DEG); const s = Math.sin(turn * DEG); const ct = Math.cos(tip * DEG); const st = Math.sin(tip * DEG); const X = [c * ct, s * ct, st]; const Y = [-s, c, 0]; const B = [X, Y, cross(X, Y)];
  const f = field(add(at, [-q - 0.8, -q - 0.8, -q - 0.8]), add(at, [q + 0.8, q + 0.8, q + 0.8]), Math.max(0.16, q / 13)); f.add(ell(r.map((v) => v * 1.12), at, B));
  const P = Array.from({ length: n }, (_, i) => { const z = i === 0 ? 1 : 0.75 - (1.3 * i) / n + 0.3 * (R() - 0.5); const a = i * 2.4 + R(); const k = Math.sqrt(Math.max(0, 1 - z * z)); const l = [Math.cos(a) * k, Math.sin(a) * k, z]; const w = Math.hypot(l[0] * r[0], l[1] * r[1], l[2] * r[2]) * (0.62 + 0.16 * R()); return { d: add(add(mul(B[0], l[0]), mul(B[1], l[1])), mul(B[2], l[2])), w }; });
  for (const { d, w } of P) f.and({ d: (x, y, z) => dot(sub([x, y, z], at), d) - w }, 0.05 * q); f.and({ d: (x, y, z) => -z }, 0.05);
  S.surface(name, f, { tris, crease: 0.8, ao: 0.5, error: 0.05, colour: 0.5, whole: true, skin, paint: (p, m, { ridge }) => ({ m: 'sand', s: 0.56 + tone + 0.3 * m[2] - 0.14 * m[0] - 0.12 * m[1] + 0.3 * Math.max(0, ridge - 0.34) + 0.03 * Math.sin(p[0] * 2.3 + p[1] * 3.1 + seed) }) });
}

const RAMPS = {
  skin: [[0, '#5a1c0a'], [0.22, '#983c14'], [0.42, '#c4521c'], [0.6, '#de6a26'], [0.8, '#ee8438'], [1, '#ffa860']],
  cream: [[0, '#7c3c14'], [0.25, '#ba6624'], [0.48, '#e08a34'], [0.7, '#f8a63e'], [0.88, '#ffbc5a'], [1, '#ffd896']],
  sand: [[0, '#4a2610'], [0.22, '#824822'], [0.44, '#b8692e'], [0.64, '#de883a'], [0.84, '#f6a24a'], [1, '#ffc47c']],
  gem: [[0, '#38205a'], [0.25, '#5c3c86'], [0.5, '#8a5cb8'], [0.68, '#b886da'], [0.84, '#f0dcfa'], [1, '#fff8ff']],
  eye: [[0, '#1c1230'], [0.3, '#4a3070'], [0.55, '#6c4a9a'], [0.78, '#9a70c8'], [1, '#caa6f0']],
  ink: [[0, '#17121c'], [0.5, '#4a2414'], [1, '#8a4a20']],
  white: [[0, '#d8c8ea'], [1, '#ffffff']],
  mouth: [[0, '#4e0c10'], [0.5, '#a82a24'], [1, '#e8604a']],
  tongue: [[0, '#b04038'], [0.6, '#f07864'], [1, '#ffa890']],
};

/** The neck: up and back out of the ground, then forward again to carry the head. */
const COL = [[0, 4.0, -1], [0, 6.6, 5], [0, 7.4, 11.5], [0, 4.4, 18], [0, -1.6, 23.6]]; const RAD = [12.2, 10.4, 8.2, 6.4, 5.4];
export const HEAD = { at: [0, -6.2, 28.4], pitch: 0, k: 2.35 };
const H = headFrame(HEAD);
const hw = (p) => H.back(p);
const HF = (() => {
  const f = field([-6.0, -9.6, -7.2], [6.0, 6.4, 4.8], 0.135);
  // a flat, long skull that runs out behind in a ridge; broad cheeks that end in the corners of the jaw
  f.add(ell([3.8, 3.5, 2.75], [0, 0.0, 0.0])); f.add(both(ell([2.1, 2.0, 1.8], [2.0, -0.9, -1.5])), 1.0); f.add(cone([0, 0.6, 0.2], [0, 2.6, 0.5], 2.5, 1.75), 1.2); f.add(ell([2.6, 1.3, 1.1], [0, 2.4, 0.9]), 0.8);
  f.add(both(cone([2.6, 0.2, -1.5], [3.7, 2.2, -1.8], 1.5, 0.66)), 0.8); f.add(both(hair([[3.2, 1.0, -1.6], [3.8, 2.3, -1.6], [4.05, 3.5, -1.25], [4.1, 4.7, -0.7]], 1.25, [1, -0.1, 0], 3.2, 0.9)), 0.35);
  // the brow ridges, from over the eyes back to two free points; flat blades like the jaw's, so none of them is a knob from behind
  f.add(both(cone([1.7, -2.5, 1.55], [3.4, -0.5, 1.8], 0.5, 0.7)), 0.6); f.add(both(hair([[3.1, -0.4, 1.6], [3.7, 1.0, 1.95], [3.95, 2.5, 2.5], [3.9, 4.0, 3.3]], 1.15, [1, -0.1, -0.1], 3.0, 0.9)), 0.4);
  f.add(cone([0, -1.8, -2.1], [0, -5.8, -3.2], 2.2, 1.8), 1.2); f.add(both(ell([1.4, 1.2, 1.6], [0.95, -6.3, -3.0])), 0.8);          // the shovel of a muzzle, square at its end
  f.add(ell([1.8, 2.3, 1.2], [0, -5.0, -4.2]), 0.8); f.add(both(ell([0.6, 0.6, 0.42], [1.0, -7.0, -2.2])), 0.6);
  return f;
})();
const lipZ = (x, y) => -4.25 + 0.42 * Math.max(0, y + 5.0) - 0.05 * x * x + 0.24 * ss(-2.9, -2.1, y);
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [2.15, -0.7], { sink: 0, flat: 0.35, side: 0.9, tilt: -4 })]));
const ER = [2.75, 3.3];
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k * 0.95, 0.26, ER[1] / HEAD.k * 0.95], EYES[s].local.at, EYES[s].local.axes), 0.4);
export const JAW = { hinge: [-1.6, -2.9], open: 20 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 1.75, yc: -2.6, yb: -1.9, dome: [0.5, 0.4], wall: 0.32 });

/** The sand it lies in: one main slab to a joint, [degrees round (0 ahead, 90 its left), how far out, half sizes, turn, tip]: great ones and small ones, in no order. */
export const CLODS = [[10, 17.0, [3.4, 2.2, 1.7], 12, 8], [40, 17.0, [5.4, 3.4, 3.0], 58, -14], [71, 14.8, [2.4, 1.7, 1.3], 20, 10], [98, 15.6, [4.2, 3.0, 4.2], 96, 16], [126, 16.0, [6.0, 3.2, 2.6], 140, -12], [156, 14.6, [2.6, 2.0, 2.0], 170, 12], [187, 15.4, [4.6, 2.8, 1.8], 200, 10], [218, 15.8, [5.6, 3.8, 4.4], 236, -18], [252, 14.6, [2.2, 1.7, 1.2], 260, 6], [284, 15.6, [5.0, 3.0, 3.4], 288, 15], [330, 17.0, [4.0, 2.6, 2.4], 320, -9]];
const MID = 4.6;
export const clodAt = ([a, r, q]) => [Math.sin(a * DEG) * r, MID - Math.cos(a * DEG) * r * 0.92, q[2] * 0.42];
export const J = { spine1: [0, 6.8, 7], spine2: [0, 7.3, 12.4], neck: [0, 4.2, 18.2], head: [0, -1.8, 23.8], jaw: H.p([0, ...JAW.hinge]), clods: CLODS.map(clodAt), horn: { L: H.p([2.6, 1.0, 2.4]), R: H.p([-2.6, 1.0, 2.4]) } };

/** The column: the foot stays, what is above it takes over evenly, so it can duck into its burrow without going through the floor. */
const colW = (p) => { const z = p[2] - 0.35 * (p[1] - spline(COL, clamp((p[2] + 1) / 24.6))[1]); const a = clamp(p[2] / 11); const b = ss(9.5, 15.5, z); const c = ss(15.0, 20.5, z); return [['root', 1 - a], ['spine1', a * (1 - b)], ['spine2', a * b * (1 - c)], ['neck', a * b * c]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  column(S); head(S); eyes(S); burrow(S);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

/** Where a point lies along the neck (0 at the foot, 1 at the head) and round it (0 in front, pi behind). */
const LINE = Array.from({ length: 41 }, (_, i) => spline(COL, i / 40));
function along(p) {
  let m = 1e9; let u = 0; let c = LINE[0]; let t = [0, 0, 1];
  for (let i = 0; i < 40; i++) { const d = sub(LINE[i + 1], LINE[i]); const k = clamp(dot(sub(p, LINE[i]), d) / dot(d, d)); const q = add(LINE[i], mul(d, k)); const e = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (e < m) { m = e; u = (i + k) / 40; c = q; t = unit(d); } }
  const ahead = cross([1, 0, 0], t); const v = sub(p, c); return { u, az: Math.atan2(Math.abs(p[0]), dot(v, ahead)) };   // `ahead`: at right angles to the neck, on the belly's side
}
/** The plates down the back: which one a point lies on and how far down it (0 under the one above, 1 at its own hem). The hems run to a point over the spine. */
const HEMS = [0.0, 0.2, 0.4, 0.6, 0.79, 1.02];
const plateAt = ({ u, az }) => { const w = u + 0.055 * ss(1.0, Math.PI, az) - 0.012; let i = 0; while (i < HEMS.length - 2 && w > HEMS[i + 1]) i++; return { i, q: 1 - (w - HEMS[i]) / (HEMS[i + 1] - HEMS[i]) }; };
function column(S) {
  const f = field([-14, -12, -1.4], [14, 19.4, 29], 0.29);
  for (let i = 0; i < 40; i++) { const r = (u) => { const x = u * 4; const k = Math.min(3, Math.floor(x)); return mix(RAD[k], RAD[k + 1], x - k); }; f.add(cone(LINE[i], LINE[i + 1], r(i / 40), r((i + 1) / 40)), i ? 0.4 : 0); }
  f.and({ d: (x, y, z) => -0.9 - z }, 0.2);
  const back = (az) => ss(0.95, 1.35, az); const BANDS = [0.27, 0.48, 0.68, 0.87]; const line = (g) => g.u + 0.02 * (1 - Math.cos(g.az));
  // behind, every plate stands out over the next with a hard hem; in front, soft folds of baby fat
  f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 2.6) return 0; const g = along([x, y, z]); const b = back(g.az); let v = 0; if (b > 0) { const { q } = plateAt(g); v += b * (1.5 * ss(0, 0.94, q) ** 1.5 * ss(1.0, 0.965, q) - 0.45); } if (b < 1) for (const c of BANDS) { const e = (line(g) - c) * 27; v += (1 - b) * (0.34 * Math.exp(-(((e - 1.3) / 1.4) ** 2)) - 0.46 * Math.exp(-((e / 0.42) ** 2))); } return v; });
  const shade = (p, n, { cav }) => 0.6 + 0.16 * n[2] - 0.42 * cav - 0.2 * ss(7, 1, p[2]);
  const girth = (u) => mix(11.5, 5.6, u); const edge = (p) => { const g = along(p); return (g.az - (0.9 + 0.04 * Math.sin(p[2] * 0.8))) * girth(g.u) * 0.95; };
  // the skin under the belly wears the belly's own colours: when the neck ducks the two are squeezed into each other, and nothing may show
  const cream = (p, n, q) => { const e = BANDS.map((b) => (line(along(p)) - b) * 27).filter((x) => x > -5.4 && x < 0.2); const under = e.length ? ss(-1.8, -0.2, Math.max(...e)) : 0; return { m: 'cream', s: shade(p, n, q) + 0.16 - 0.24 * under }; };
  S.surface('column', f, { tris: 5200, crease: 1.1, ao: 0.4, whole: true, colour: 1.1, error: 0.025, skin: colW, paint: (p, n, q) => { if (edge(p) < -0.1) return cream(p, n, q); const g = along(p); const b = back(g.az); const h = plateAt(g); return { m: 'skin', s: shade(p, n, q) + b * (0.16 * ss(0.3, 0.95, h.q) - 0.34 * ss(0.3, 0, h.q) - 0.03 * (h.i % 2)) }; } });
  // the hems in dune colour, and a few scales of it on the flanks
  const hem = (p) => { const g = along(p); const h = plateAt(g); const L = (HEMS[h.i + 1] - HEMS[h.i]) * 27; return Math.max(Math.abs((h.q - 0.78) * L) - 0.36, (1.2 - g.az) * girth(g.u), g.u > 0.9 ? 1 : -1); };
  skinPatch(S, 'hem', f, [-13.6, -8, 0.4], [13.6, 19, 26], hem, { h: 0.27, by: 0.13, tris: 1900, skin: colW, paint: (p, n) => ({ m: 'cream', s: 0.5 + 0.18 * n[2] }) });
  skinPatch(S, 'belly', f, [-11, -11.6, -1.2], [11, 6, 27.6], edge, { h: 0.27, by: 0.17, tris: 1900, ao: 0.35, crease: 1.0, skin: colW, paint: cream });
  // the thorns: flat on top, a point below, each on the hem of its plate, each smaller than the last
  const foot = (a, h) => [[-0.95 * a, 0.45 * h], [-0.5 * a, 0.62 * h], [0.5 * a, 0.62 * h], [0.95 * a, 0.45 * h], [0.42 * a, -0.55 * h], [0, -0.95 * h], [-0.42 * a, -0.55 * h]];
  for (const [i, [u, a, h, L]] of [[0.86, 3.6, 3.7, 6.0], [0.66, 3.9, 3.9, 6.4], [0.46, 3.7, 3.7, 6.0], [0.27, 3.2, 3.2, 5.0]].entries()) { const c = spline(COL, u); const t = unit(sub(spline(COL, u + 0.02), spline(COL, u - 0.02))); const n = unit(mul(cross([1, 0, 0], t), -1)); let r = 0; while (f.at(...add(c, mul(n, r))) < 0 && r < 14) r += 0.05; const at = add(c, mul(n, r - 0.3)); thorn(S, `thorn ${i}`, { at, n: unit(add(n, [0, 0, 0.55])), foot: foot(a, h), L, tip: [0, 0.55 * h], g: 0.42, k: 0.86, slide: [0, 0.2 * h], skin: () => colW([0, c[1], c[2] - (u < 0.3 ? h : 0)]), sink: 1.6, light: [-0.25, 0.55, 0.8], tone: 0.08 }); }
}

const cap = (p) => {   // below 0 where the head is orange: the crown, the cheeks' backs and a tongue down between the eyes
  const E = [2.15, -0.7]; const a = Math.abs(p[0]); const ring = Math.hypot((a - E[0]) / (a < E[0] ? 0.92 : 1.05), (p[2] - E[1]) / 1.12) - 1.66; const muz = Math.min(p[2] + 2.0, 0.8 * (p[1] + 4.35)) + 0.3 * Math.max(0, 0.6 - a); const side = p[1] - 0.75 + 0.35 * (p[2] + 1.5);
  const k = 0.5; const h = Math.max(k - Math.abs(ring - muz), 0) / k; const cream = Math.max(Math.min(ring, muz) - h * h * k * 0.25, side); return -cream;
};
function head(S) {
  const sh = (p, n, { cav, ridge }) => 0.64 + 0.16 * n[2] - 0.55 * cav + 0.24 * (ridge - 0.28) - 0.08 * n[0];
  S.surface('head', HF, { place: H, tris: 4800, crease: 0.8, ao: 0.3, colour: 1.1, error: 0.02, whole: true, skin: (p) => MOUTH.weights(hw(p)), paint: (p, n, q) => { const inn = MOUTH.inside(p, 0.6); if (inn) return inn; if (cap(p) < -0.3) return { m: 'skin', s: 0.5 }; return { m: 'cream', s: sh(p, n, q) + 0.1 - 0.24 * ss(-3.4, -5.0, p[2]) }; } });
  // over the back of the skull a plate of its own, its hem running to a point like those down the neck
  skinPatch(S, 'cap', MOUTH.F0, [-5.6, -5.2, -5.6], [5.6, 5.9, 4.4], cap, { h: 0.12, by: 0.07, tris: 2300, place: H, crease: 0.8, skin: on('head'), paint: (p, n, q) => { const e = p[1] - 1.2 + 0.4 * Math.abs(p[0]); const up = ss(-1.4, -0.4, p[2]); return { m: 'skin', s: sh(p, n, q) - 0.02 - up * 0.26 * Math.exp(-(((e - 0.3) / 0.26) ** 2)) - 0.12 * ss(1.6, 3.4, p[1]) * ss(0.6, -1.4, p[2]) }; } });
  const skull = MOUTH.F0; const hemOn = (off, k, reach, nm) => { for (const o of [1, -1]) decal(S, `${nm} ${o}`, skull, { pts: [0, 0.35, 0.7, 1].map((t) => { const x = o * t * reach; const y = off + k * Math.abs(x); let z = 4.2; while (skull.at(x, y, z) > 0 && z > -3) z -= 0.03; return [x, y, z]; }), w: (t) => 0.15 * (1 - 0.6 * t), seg: 10, m: 'cream', s: 0.5, lift: 0.1, ao: 0, place: H, skin: on('head') }); }; hemOn(1.2, -0.4, 2.7, 'nape');
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -5.2, -4.72], tongueR: [0.95, 1.8, 0.2], teeth: [['nub', 1.05, -6.8, 0.34, 1, 0.42]], lip: lipZ });
  for (const o of [1, -1]) decal(S, `nostril ${o}`, MOUTH.F0, { pts: [[0.8, -2.05], [0.98, -2.55], [1.02, -3.0]].map(([x, z]) => MOUTH.front(x * o, z)), w: (t) => 0.24 * Math.sin(Math.PI * mix(0.1, 0.92, t)) ** 0.7, seg: 8, m: 'ink', s: 0.42, lift: 0.03, ao: 0, place: H, skin: on('head') });
  const X = (l, o) => l.map(([x, y]) => [x * o, y]);
  for (const s of SIDES) { const o = sideOf(s); thorn(S, `horn ${s}`, { at: H.p([2.45 * o, 0.7, 1.75]), n: [0.42 * o, 0.42, 1], up: [0, 1, 0], foot: X([[-2.1, -0.6], [-1.0, -1.9], [1.0, -1.9], [2.1, -0.5], [1.3, 1.7], [-1.2, 1.8]], o), L: 6.8, g: 0.46, k: 0.86, tip: [0.3 * o, 0.4], skin: on(`horn${s}`), sink: 1.4, light: [-0.75, -0.5, 0.45], tone: 0.12 }); }
  // the first of the row sits on the skull itself
  let z = 4; while (skull.at(0, 3.2, z) > 0) z -= 0.02; const a = 3.7; const h = 4.0; thorn(S, 'crown', { at: H.p([0, 3.2, z - 0.15]), n: [0, 0.74, 0.68], up: [0, -0.68, 0.74], foot: [[-0.95 * a, 0.45 * h], [-0.5 * a, 0.62 * h], [0.5 * a, 0.62 * h], [0.95 * a, 0.45 * h], [0.42 * a, -0.55 * h], [0, -0.95 * h], [-0.42 * a, -0.55 * h]], L: 6.0, tip: [0, 0.3 * h], g: 0.42, k: 0.86, slide: [0, 0.1 * h], skin: on('head'), sink: 1.4, light: [-0.25, 0.35, 0.9], tone: 0.08 });
}

function eyes(S) {
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const [rx, rz] = ER;
    layEye(S, E, MOUTH.F0, H, HEAD.k, () => glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.5, k: 0.9, joint: `eye${s}`, layers: [
      { at: [0, -0.05], r: [rx * 0.9, rz * 0.92], m: 'eye', s: (x, z) => mix(0.3, 0.86, ss(1.4, -2.6, z - 0.4 * x)), glow: (x, z) => 0.12 * ss(0.4, -2.2, z), rings: 5 }, { at: [-0.35, 0.1], r: [1.1, 1.65], m: 'eye', s: 0.02, rings: 3 },
      { at: [-0.75, 1.15], r: [0.8, 0.92], m: 'white', s: 1, glow: 0.35 }, { at: [0.95, -1.25], r: [0.46, 0.5], m: 'white', s: 1, glow: 0.25 }, { at: [0.2, -1.95], r: [0.24, 0.26], m: 'white', s: 0.95, glow: 0.2 },
    ] }), { lens: [...ER, 0.5] });
    lids(S, s, E, ER, 0.34);
  }
}

function burrow(S) {
  CLODS.forEach((c, i) => slab(S, `slab ${i}`, { at: clodAt(c), r: c[2], turn: c[3], tip: c[4], seed: i + 1, tone: 0.05 * Math.sin(i * 2.4), tris: 130, skin: on(`clod${i}`) }));
  // chips and smaller slabs, each with a slab near it: [joint, degrees, how far out, half sizes]
  for (const [i, [j, a, r, q]] of [[0, 23, 20.0, [1.5, 1.0, 0.7]], [1, 56, 20.6, [2.2, 1.4, 1.1]], [1, 30, 21.4, [0.9, 0.7, 0.6]], [3, 84, 19.6, [1.7, 1.2, 1.4]], [4, 138, 20.8, [1.3, 1.0, 0.7]], [4, 112, 20.2, [2.4, 1.6, 1.0]], [6, 176, 19.6, [1.8, 1.1, 0.8]], [7, 232, 20.6, [2.0, 1.5, 1.5]], [7, 204, 20.4, [1.0, 0.8, 0.6]], [9, 270, 19.8, [1.4, 1.0, 0.8]], [9, 300, 20.0, [2.1, 1.3, 1.2]], [10, 348, 19.6, [1.2, 0.9, 0.7]]].entries()) slab(S, `chip ${i}`, { at: [Math.sin(a * DEG) * r, MID - Math.cos(a * DEG) * r * 0.92, q[2] * 0.4], r: q, turn: a * 1.7, tip: 8, seed: 30 + i, tris: 40, n: 7, skin: on(`clod${j}`) });
}

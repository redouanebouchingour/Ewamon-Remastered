// Sproutgrub (Bug / Grass, the first of Mantleaf's line): a grub fast asleep, tucked up in leaves. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a round bag of overlapping green leaves, each with its own dark edge; one long leaf wound round the opening, crossed under the chin and
// standing up behind the head as a hood with a lighter lining; a big chestnut head, its face a pale lime heart with a brown peak, two shut eyes, two yellow
// spots on either temple; two brown paws over the edge of the blanket; a sprout of two lime leaves on top; yellow spots on the bag; the rolled hind end
// low at the back on its left.
// The stance is the game's: facing -Y, the bag straight behind the head.
//
// `leafOn`, `spotOn` and `GREENS` are the line's own: leaves wrapped round a body, clean round spots, the greens (Leafcoon and Mantleaf import them).
import { DEG, across, add, clamp, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { buttonEyes, eyesOn, mouthDisc } from './grubolt.mjs';
import { SIDES, decal, pushMesh, sideOf, snap } from './lib/kit.mjs';
import { eyeOn, patch, skinOf } from './lib/skin.mjs';
import { veinLeaf } from './snapling.mjs';

export const GREENS = {
  leaf: [[0, '#1c2606'], [0.2, '#3c4c0a'], [0.4, '#5e700c'], [0.6, '#829210'], [0.8, '#a6b01e'], [1, '#d2d454']],
  dark: [[0, '#14240a'], [0.3, '#2e460e'], [0.6, '#4c6a12'], [1, '#7c9a20']],
};
const RAMPS = {
  ...GREENS,
  lime: [[0, '#7c720a'], [0.3, '#b8aa1a'], [0.6, '#e2ce34'], [0.85, '#f8e456'], [1, '#fff29a']],
  brown: [[0, '#34160a'], [0.25, '#642f16'], [0.5, '#8f4e26'], [0.72, '#b0683a'], [0.9, '#cc8c56'], [1, '#e8b482']],
  spot: [[0, '#b06c08'], [0.5, '#f4a818'], [1, '#ffd050']],
  ink: [[0, '#0c1418'], [1, '#2c3c34']],
  white: [[0, '#c8d0b0'], [1, '#ffffff']],
  mouth: [[0, '#2c0c0c'], [0.5, '#8c3a34'], [1, '#e8948a']],
};
const LIGHT = unit([-0.4, -0.45, 0.8]);

// ---- leaves wrapped round a body ----------------------------------------------------------------------------------------

/**
 * One leaf laid on a round body: `base` its field, seen from the middle `C` with the radii `R`; it runs from the direction `root` to `tip`, half as wide as `W` (radians), its rim
 * standing `by` off the skin. The point of it is real: the outline cuts a shell. Lays the midrib and `veins` pairs of side veins on it (-1: none at all), and lowers `top` (a field
 * that keeps the uppermost skin) by it. shape: how full it is (1 a lens, 0.5 blunt).
 */
export function leafOn(S, name, base, { C, R, root, tip, W, by = 0.45, shape = 0.62, wide = 0.45, tris = 640, m = 'leaf', tone = 0, veins = 4, vein = 0.24, skin, top = null, bow = 0, lit = LIGHT, puff = 0.35 }) {
  const a = unit(root); const b = unit(tip); const N = unit(cross(a, b)); const U = cross(N, a); const all = Math.atan2(dot(b, U), dot(b, a)); const r = (R[0] + R[1] + R[2]) / 3;
  const at = (p) => { const d = unit([0, 1, 2].map((i) => (p[i] - C[i]) / R[i])); const t = Math.atan2(dot(d, U), dot(d, a)) / all; return [t, Math.asin(clamp(dot(d, N), -1, 1)) - bow * Math.sin(Math.PI * clamp(t))]; };
  const w = (t) => (t <= 0 ? t * all : t >= 1 ? (1 - t) * all : W * (t < wide ? Math.sin((t / wide) * Math.PI / 2) ** shape : Math.cos(((t - wide) / (1 - wide)) * Math.PI / 2) ** (shape * 1.25)));
  const sd = (p) => { const [t, l] = at(p); return r * 0.72 * (Math.abs(l) - w(t)); };
  const g = field(base.lo, base.hi, base.h); const [nx, ny, nz] = g.n; let o = 0;
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, o++) { const e = base.v[o]; if (e > 2.2 || e < -2.2) { g.v[o] = 8; if (e < -2.2) g.v[o] = 1; continue; } const p = [g.lo[0] + x * g.h, g.lo[1] + y * g.h, g.lo[2] + z * g.h]; const s = sd(p); const q = Math.max(e - by - puff * ss(0, -3.2, s), -p[2]); const k = 0.4; const h = Math.max(k - Math.abs(q - s), 0) / k; g.v[o] = Math.max(q, s) + h * h * k * 0.25; }
  S.surface(name, g, {
    tris, crease: 0.7, ao: 0.5, colour: 0.9, error: 0.03, whole: true, skin, keep: (p) => base.at(...p) > 0.02,
    paint: (p, n) => { const [t, l] = at(p); const e = sd(p); return { m, s: 0.53 + tone + 0.24 * dot(n, lit) + 0.12 * ss(-1.0, -0.25, e) - 0.55 * ss(by * 0.75, 0.05, base.at(...p)) - 0.1 * ss(0.3, 0, t) - 0.06 * ss(0.12, 0, Math.abs(l)) }; },
  });
  if (top) for (let i = 0; i < top.v.length; i++) top.v[i] = Math.min(top.v[i], g.v[i] > 7 ? top.v[i] : g.v[i]);
  const on = (t, l) => { const q = l + bow * Math.sin(Math.PI * clamp(t)); const d = add(mul(add(mul(a, Math.cos(t * all)), mul(U, Math.sin(t * all))), Math.cos(q)), mul(N, Math.sin(q))); return add(C, [d[0] * R[0], d[1] * R[1], d[2] * R[2]]); };
  const line = (nm, pts, wd, seg) => { const l = pts.map((p) => snap(g, snap(g, p))).filter((p) => p[2] > 0.25); if (l.length > 2) decal(S, `${name} ${nm}`, g, { pts: l, w: wd, seg, across: 1, m, s: 0.53 + tone - vein, lift: 0.05, ao: 0.4, skin }); };
  if (veins < 0) return g;
  line('rib', Array.from({ length: 9 }, (_, i) => on(mix(0.04, 0.93, i / 8), 0)), (t) => 0.3 * (1 - 0.7 * t), 16);
  for (let i = 0; i < veins; i++) for (const s of [1, -1]) { const t0 = mix(0.12, 0.7, i / Math.max(1, veins - 1)) + (s > 0 ? 0.03 : 0); line(`vein ${i}${s}`, [0, 0.35, 0.65, 0.88].map((k) => { const t = t0 + 0.2 * k * (1 - 0.3 * k); return on(t, s * k * w(t)); }), (t) => 0.17 * (1 - 0.6 * t), 6); }
  return g;
}
/** A round spot with a clean edge on the skin of `f`: rings of points settled on it. */
export function spotOn(S, name, f, c, r, { m = 'spot', s = 0.6, lift = 0.18, skin, n = 18, rings = 2, squash = 1, glow = 0 }) {
  const c0 = snap(f, c); const g = f.grad(...c0, 1.2); const x = across([1, 0.01, 0], g); const y = cross(g, x); const v = []; const T = [];
  for (let i = 0; i <= rings + 1; i++) for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2; const k = Math.min(1, i / rings) * r; const q = snap(f, add(c0, add(mul(x, Math.cos(a) * k), mul(y, Math.sin(a) * k * squash)))); const nn = f.grad(...q, 0.8); const rim = i > rings; v.push({ p: add(q, mul(nn, rim ? -0.05 : lift)), n: rim ? unit(add(nn, add(mul(x, Math.cos(a)), mul(y, Math.sin(a))))) : nn, m, s: rim ? s - 0.35 : s + 0.22 * dot(nn, LIGHT) - 0.12 * (i / rings) ** 3, glow, ao: 0.3, skin: skin(q) }); }
  for (let i = 0; i <= rings; i++) for (let j = 0; j < n; j++) { const a = i * n + j; const b = i * n + ((j + 1) % n); T.push(a, a + n, b + n, a, b + n, b); }
  for (let t = 0; t < T.length; t += 3) if (dot(cross(sub(v[T[t + 1]].p, v[T[t]].p), sub(v[T[t + 2]].p, v[T[t]].p)), g) < 0) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  pushMesh(S, name, v, T, 0.3);
}

// ---- Sproutgrub ---------------------------------------------------------------------------------------------------------

const C = [0, 4.0, 14.0]; const BR = [15.0, 16.6, 14.2];
const HC = [0, -11.0, 20.2];
const HEAD = [[ell([10.2, 9.4, 9.3], HC), 0], [ell([8.8, 7.4, 6.2], [0, -12.0, 17.4]), 2.5]];
const face = skinOf(HEAD);
export const EYES = eyesOn(face, 4.1, 19.4, { flat: 0.45, tilt: -4 });
export const MOUTH = eyeOn(face.front(0, 15.9, 0.05, -30), 1, 0, 0.5);
export const J = {
  body: [0, 6, 4], chest: [0, -2, 6], head: [0, -6.0, 15.5], stem: [0, -10.6, 29.0], leaf: { L: [0.4, -11.0, 33.4], R: [-0.4, -10.8, 33.0] }, eye: { L: EYES.L.at, R: EYES.R.at }, mouth: MOUTH.at,
  arm: { L: [4.8, -18.6, 9.4], R: [-4.8, -18.6, 9.4] }, tail: [7.6, 15.2, 6.6], hood: [0, -1.0, 24.5],
};
/** The bag bends in the middle: the front goes with the chest, the rear stays with the body. */
const bagW = (p) => { const k = ss(7, -7, p[1]); return [['body', 1 - k], ['chest', k]]; };
const one = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  bag(S); collar(S); head(S); paws(S); sprout(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

/** Where the collar runs: from under the chin up its left side, behind the head, down its right and across the front again. */
const COLLAR = [[-9.4, -16.6, 7.0], [-0.8, -20.8, 8.2], [7.8, -18.8, 10.2], [12.6, -13.4, 15.4], [13.0, -6.2, 22.8], [7.4, -1.0, 28.6], [-0.8, 0.5, 30.4], [-8.8, -1.8, 27.6], [-13.2, -8.0, 20.6], [-12.4, -14.6, 13.4], [-6.8, -20.0, 9.4], [2.4, -22.0, 7.4], [10.6, -19.0, 5.8]];
const OPEN = [0, -8.6, 17.4];
function bag(S) {
  const f = field([-18.6, -24.9, -0.4], [18.6, 23, 34], 0.3);
  f.add(ell(BR, C)); f.add(ell([12.8, 9.0, 7.0], [0, -9.6, 6.8]), 5);
  for (let i = 1; i < COLLAR.length - 2; i++) { const back = (p) => add(p, mul(unit(sub([0, 4, 9], p)), 3.9)); f.add(cone(back(COLLAR[i]), back(COLLAR[i + 1]), 2.3, 2.3), 3.5); }
  f.sub(ell([10.5, 9.8, 9.6], add(HC, [0, -0.2, 0.2])), 0.8); f.sub(cone([0, -13, 23], [0, -22, 38], 9, 12), 1.0);
  f.sub(rbox([24, 28, 3], [0, 0, -3], 0.05), 0.6);
  S.surface('bag', f, { tris: 1300, whole: true, crease: 1.2, ao: 0.5, error: 0.05, skin: bagW, paint: (p, n, { cav }) => ({ m: 'leaf', s: 0.44 + 0.2 * dot(n, LIGHT) - 0.3 * cav }) });
  const top = field(f.lo, f.hi, f.h); top.v.set(f.v); const o = { C, R: BR, skin: bagW, top }; const fr = { C: [0, -4, 9], R: [13, 15, 9], skin: bagW, top };
  // from the lowest to the uppermost, each over the edge of the last
  leafOn(S, 'leaf rump', f, { ...o, root: [0.1, 0.1, -1], tip: [0.05, 0.72, 0.8], W: 0.95, by: 0.3, tris: 760, tone: -0.02 });
  leafOn(S, 'leaf front L', f, { ...fr, root: [1, 0.5, 0.0], tip: [-0.62, -1, -0.1], W: 0.62, by: 0.45, tris: 620, tone: -0.09, veins: 0 });
  leafOn(S, 'leaf front R', f, { ...fr, root: [-1, 0.5, -0.1], tip: [0.6, -1, -0.32], W: 0.6, by: 0.8, tris: 620, tone: -0.05, veins: 0 });
  for (const q of [1, -1]) leafOn(S, `leaf shoulder ${q}`, f, { ...o, root: [q * 1, 0.7, -0.1], tip: [q * 0.25, -0.75, 1], W: 0.62, by: 0.25, puff: 0.05, tris: 460, tone: -0.06, veins: -1 });
  leafOn(S, 'leaf flank L', f, { ...o, root: [0.4, 1.0, -0.35], tip: [0.9, -0.95, 0.3], W: 0.92, by: 0.65, tris: 820, tone: -0.02, bow: -0.12 });
  leafOn(S, 'leaf flank R', f, { ...o, root: [-0.2, 1.0, -0.4], tip: [-0.95, -0.9, 0.1], W: 0.84, by: 0.65, tris: 820, tone: 0.01, bow: 0.06 });
  leafOn(S, 'leaf back', f, { ...o, root: [0.62, 1.0, 0.0], tip: [-0.72, -0.62, 1.0], W: 0.92, by: 1.0, tris: 820, tone: 0.03, bow: 0.05 });
  [[[14.6, -1.6, 17.6], 2.0], [[13.8, 5.4, 8.8], 1.9], [[-14.6, 0.4, 16.6], 2.0], [[-12.4, 11.0, 9.4], 1.9], [[1.6, 21, 9.6], 2.1], [[-7.0, 17.6, 19.6], 2.0], [[7.6, 15.4, 21.4], 1.7]].forEach(([p, r], i) => spotOn(S, `spot ${i}`, top, p, r, { skin: bagW }));
  // the rolled hind end: a bud of two leaves with a rib
  const D = unit([0.62, 0.72, -0.05]); const X = across([-0.3, 0.3, 1], D); const Y = cross(D, X); const P = placeAt(J.tail, [X, Y, D]); const t = field([-7.4, -6, -3.4], [7.4, 6, 8.4], 0.24);
  t.add(ell([6.2, 4.2, 5.6], [0, 0, 1.4])); t.warp(t.lo, t.hi, (x, y) => -0.5 * Math.exp(-(((y - 0.5 + 0.02 * x * x) / 0.42) ** 2)) + 0.25 * ss(0.2, 1.2, y)); t.and({ d: (x, y, z) => -(P.p([x, y, z])[2] - 0.1) }, 0.3);
  S.surface('tail', t, { tris: 700, place: P, crease: 0.7, ao: 0.5, whole: true, skin: (p) => { const k = ss(-1.6, 1.6, dot(sub(p, J.tail), D)); return [['body', 1 - k], ['tail1', k]]; }, paint: (p, n, { cav }) => ({ m: 'leaf', s: 0.46 + 0.24 * dot(P.n(n), LIGHT) - 0.6 * cav }) });
}

/** The one long leaf wound round the opening: a hood behind the head, a point across its front. */
function collar(S) {
  S.sweep('collar', {
    pts: COLLAR, seg: 78, sides: 14, round: 0.55, whole: true, ao: 0.5, up: (t, tan) => { const c = spline(COLLAR, t); return unit(add(across(sub(c, OPEN), tan), [0, -0.36, 0.2])); },
    width: (t) => spline1([0.6, 2.2, 3.0, 3.3, 3.6, 4.1, 4.3, 4.0, 3.5, 3.3, 3.2, 2.5, 0.05], t), thick: (t) => spline1([0.3, 0.9, 1.15, 1.2, 1.15, 1.1, 1.1, 1.1, 1.15, 1.2, 1.1, 0.8, 0.05], t),
    paint: ({ n, top, side, t }) => { const inn = ss(-0.1, -0.5, top) * ss(0.25, 0.34, t) * ss(0.78, 0.68, t); return inn > 0.5 ? { m: 'lime', s: 0.3 + 0.12 * Math.abs(side) } : { m: 'leaf', s: 0.58 + 0.24 * dot(n, LIGHT) - (top > 0.9 ? 0.2 : 0) + 0.12 * ss(0.75, 0.95, Math.abs(side)) - 0.3 * ss(-0.2, -0.8, top) }; },
    skin: (p, { t }) => { const h = ss(0.28, 0.45, t) * ss(0.78, 0.6, t); return [['chest', 1 - h], ['hood', h]]; },
  });
}

function head(S) {
  const f = field([-12, -23, 8.6], [12, 1, 31.4], 0.2); for (const [q, k] of HEAD) f.add(q, k);
  for (const s of SIDES) f.add(ell([2.6, 0.9, 2.3], add(EYES[s].at, mul(EYES[s].axes[1], 0.55)), EYES[s].axes), 0.8);
  S.surface('head', f, { tris: 2000, crease: 1.0, ao: 0.18, error: 0.02, colour: 1, whole: true, skin: one('head'), paint: (p, n, { cav }) => ({ m: 'brown', s: 0.62 + 0.22 * dot(n, LIGHT) - 0.5 * cav + 0.1 * ss(5, 1.5, Math.hypot(p[0] + 3.6, p[2] - 28.4)) }) });
  // the pale heart
  const heart = (p) => { const x = Math.abs(p[0]); const lobe = Math.hypot(x - 4.3, (p[2] - 21.0) / 1.08) - 4.1; const low = Math.max((Math.hypot(x / 8.1, (p[2] - 16.6) / 6.6) - 1) * 6.6, (p[2] - 20.4 - x * 1.7) * 0.5); return Math.max(p[1] + 11.6, Math.min(lobe, low)); };
  patch(S, 'heart', f, [-9.4, -22, 8.8], [9.4, -11, 28], heart, { h: 0.18, th: 0.16, tris: 1000, skin: one('head'), paint: (p, n) => ({ m: 'lime', s: 0.72 + 0.16 * dot(n, LIGHT) - 0.14 * ss(16, 12, p[2]) }) });
  for (const o of [1, -1]) { spotOn(S, `temple ${o}`, f, [o * 8.2, -15.0, 25.0], 1.6, { skin: one('head') }); spotOn(S, `temple low ${o}`, f, [o * 10.0, -12.8, 20.0], 1.3, { skin: one('head') }); }
  if (process.env.LOOK) return;
  buttonEyes(S, f, EYES, [2.15, 2.35], { depth: 0.75, rim: { m: 'ink', s: 0.05 }, lash: 0.52, drop: 0, layers: [
    { m: 'ink', s: (x, z) => 0.2 + 0.5 * ss(0.4, -2, z), at: [0, 0], r: [1.9, 2.1] }, { m: 'white', s: 1, glow: 0.25, at: [-0.55, 0.85], r: [0.68, 0.74], still: true }, { m: 'lime', s: 0.8, at: [0.7, -0.95], r: [0.36, 0.36], still: true },
  ] });
  mouthDisc(S, MOUTH, [1.25, 1.2]);
}

/** Two paws hooked over the edge of the blanket. */
function paws(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const f = field([o * 4.8 - 3, -26, 6.6], [o * 4.8 + 3, -15, 15], 0.15); f.add(cone([o * 4.8, -18.6, 8.8], [o * 4.8, -21.4, 12.2], 1.5, 1.7)); f.add(ell([1.8, 1.4, 1.6], [o * 4.8, -22.6, 11.4]), 0.5); for (const d of [-1, 0, 1]) f.add(ell([0.62, 0.6, 0.8], [o * 4.8 + d * 0.98, -23.6 + 0.2 * Math.abs(d), 10.7]), 0.15);
    S.surface(`paw ${s}`, f, { tris: 460, crease: 0.5, ao: 0.4, whole: true, skin: one(`arm${s}`), paint: (p, n, { cav }) => ({ m: 'brown', s: 0.6 + 0.22 * dot(n, LIGHT) - 0.6 * cav }) });
  }
}

function sprout(S) {
  S.sweep('stem', { pts: [[0.4, -10.8, 27.4], [0.1, -10.6, 29.6], [-0.3, -10.8, 31.6], [0, -11.0, 33.8]], seg: 10, sides: 9, up: [0, -1, 0], whole: true, ao: 0.4, width: (t) => spline1([1.25, 0.95, 0.8, 0.85], t), paint: ({ n, t }) => ({ m: 'lime', s: 0.4 + 0.2 * dot(n, LIGHT) + 0.1 * t }), skin: one('stem') });
  const leaf = (s, tip, W, bow, tone) => veinLeaf(S, `sprout ${s}`, { root: J.leaf[s], tip, W, face: unit([-0.1 * sideOf(s), -0.8, 0.6]), bow, cup: 0.24, n: 7, m: 'lime', tone, vein: -0.24, wide: 0.55, thick: 0.2, skin: one(`leaf${s}`) });
  leaf('L', [8.4, -10.2, 40.4], 3.4, [-0.7, -0.2, 0.9], 0.08); leaf('R', [-9.0, -10.4, 36.8], 3.1, [0.4, -0.2, 1.1], 0.04);
}

export default { build, J };

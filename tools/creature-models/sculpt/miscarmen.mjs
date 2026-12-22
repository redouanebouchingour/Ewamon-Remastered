// Miscarmen (Ghost, first of its line): a sulky little ghost under a great heap of hair. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: pale lavender, white where the light falls; a big head, its hair rolled into a fat curl over its right brow and swept up and back over a full round crown in thick
// locks, each ending in a ragged olive-gold tuft; two huge glaring eyes, black, with a yellow iris and magenta at the outer corner; a broad white grin under
// them; a short body, nipped below the chin, that ends in a ragged hem; from its left hip two thin stalks, a slate and a pale blue, each carrying a flat
// spiky star with a red fleck.
// The stance is the game's: facing -Y, hanging just off the ground (GROUND), not pitched forward as drawn.
//
// `tuft` and `grin` also make Mismagmen.
import { DEG, across, add, clamp, cone, cross, dot, ell, field, mix, mul, placeAt, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { eyePair, eyesOn, gown, licks, on, quarters } from './darkone.mjs';
import { SIDES } from './lib/kit.mjs';
import { patch, skinOf } from './lib/skin.mjs';

export const GROUND = -2.4;
export const RAMPS = {
  lav: [[0, '#4c4058'], [0.25, '#887690'], [0.5, '#c0aecc'], [0.7, '#dccee0'], [0.86, '#f8eef4'], [1, '#fffcf8']],
  olive: [[0, '#4a3c08'], [0.28, '#8a7416'], [0.52, '#c4a828'], [0.76, '#ecd048'], [1, '#fff08c']],
  pale: [[0, '#4e6494'], [0.4, '#86a4d8'], [0.75, '#b4d0f8'], [1, '#e4f2ff']],
  slate: [[0, '#38345a'], [0.4, '#6a6c98'], [0.75, '#969cc4'], [1, '#c0c6e4']],
  red: [[0, '#7a1020'], [0.6, '#e03038'], [1, '#ff7068']],
  ink: [[0, '#08060c'], [0.5, '#221c2c'], [1, '#4c4460']],
  yellow: [[0, '#b06c04'], [0.5, '#ffc814'], [1, '#fff28c']],
  pink: [[0, '#7a0c4c'], [0.5, '#d82a7e'], [1, '#ff6cb0']],
  white: [[0, '#8c88b0'], [0.5, '#dcdaf0'], [1, '#ffffff']],
  maw: [[0, '#38081c'], [0.5, '#8c1c38'], [1, '#e0506a']],
};

const HEAD = [[ell([9.4, 8.4, 8.0], [0, -1.6, 15.4]), 0], [ell([7.0, 5.6, 4.6], [0, -3.2, 10.8]), 3], [ell([10.6, 9.6, 7.0], [0, 0.6, 20.2]), 3]];
const EYE_R = [3.35, 1.55, 2.6];
export const EYES = eyesOn(HEAD, 4.1, 16.0, 17, -0.3);
const skinH = skinOf(HEAD);
export const J = {
  body: [0, 0, 8], head: [0, 0, 9.6], lockA: [5.4, 1.6, 28.4], lockB: [0.8, 2.6, 30.0], lockC: [-5.0, 1.6, 29.0], lockD: [2.8, -4.8, 28.2], lockE: [7.4, 7.0, 19.0], lockF: [-3.8, -4.4, 28.0], curl: [-3.4, -8.0, 22.2],
  hemF: [0, -2, 6], hemB: [0, 2.4, 6], hemL: [2.4, 0, 6], hemR: [-2.4, 0, 6], tail1: [3.6, 2.4, 4.0], tail2: [12.6, 3.4, 3.4], tail3: [18.6, 3.2, 8.6], twig: [11.4, 5.4, 7.0], grin: skinH.front(0, 11.0).p, maw: skinH.front(0, 10.6).p,
};

const lit = unit([-0.3, -0.42, 0.86]);
/** Pale skin: lavender, breaking into white where the light falls, as the sprite does it. */
export const pale = (n, cav, more = 0) => { const l = n[0] * lit[0] + n[1] * lit[1] + n[2] * lit[2]; return { m: 'lav', s: 0.55 + 0.34 * ss(0.42, 0.78, l) - 0.14 * ss(0, -0.8, l) - 0.55 * cav + more }; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  head(S); hair(S); body(S); tail(S);
  return S.finish({ aoGain: 0.42, lift: 0.1, cull: 0.003 });
}

function head(S) {
  const f = field([-12, -13, 4], [12, 11.4, 28.6], 0.3); for (const [q, k] of HEAD) f.add(q, k);
  for (const s of SIDES) f.add(ell([EYE_R[0] * 1.05, EYE_R[1] * 0.72, EYE_R[2] * 1.05], EYES[s].at, EYES[s].axes), 0.4);
  S.surface('head', f, { tris: 2300, crease: 1.6, ao: 0.35, whole: true, error: 0.015, skin: on('head'), paint: (p, n, { cav }) => pale(n, cav, -0.1 * ss(10, 6.4, p[2])) });
  eyePair(S, EYES, { r: EYE_R, lash: 0.34, glass: { depth: 1.5, k: 0.95, lid: (x) => 0.75 + 0.42 * x, layers: (o) => [
    { at: [-0.15 * o, -0.35], r: [2.15, 1.95], m: 'yellow', s: (x, z) => 0.62 - 0.26 * ss(-0.4, 1.4, z), glow: 0.24 }, { at: [1.35 * o, -0.5], r: [1.25, 1.7], m: 'pink', s: (x, z) => 0.62 - 0.4 * ss(-0.6, 0.8, z), glow: 0.16 },
    { at: [-0.1 * o, -0.2], r: [0.55, 1.15], m: 'ink', s: 0.05 }, { at: [0.55 * o, -0.95], r: [0.5, 0.44], m: 'white', s: 1, glow: 0.3 }, { at: [-0.9 * o, 0.42], r: [0.34, 0.32], m: 'white', s: 1, glow: 0.3 }] } });
  grin(S, skinH, f, { z: 11.0, w: 5.2, h: 0.95, bend: 1.3, teeth: 7 });
}

/**
 * A broad white grin lying on the skin (joint `grin`) and, folded away behind it, the open mouth (`maw`) a clip swaps in: dark, with the same teeth along its upper lip.
 * `sk` the head as skinOf(), `z` its height, `w` half its width, `h` half its height in the middle, `bend` how far the corners rise; `zig` peaks of a drawn zigzag line instead of the white band.
 */
export function grin(S, sk, f, { z, w, h, bend, teeth, line = 'lav', lineS = 0.12, open = 2.2, m = 'white', y0 = -18, joint = 'grin', zig = false }) {
  const mid = (x) => z + bend * (x / w) ** 2; const half = (x) => h * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) ** 0.8;
  if (zig) S.sweep('smirk', { pts: Array.from({ length: zig * 2 + 1 }, (_, i) => { const x = mix(-w, w, i / (zig * 2)); return sk.front(x, mid(x) + (i % 2 ? h : -h), 0.1, y0).p; }), seg: zig * 6, sides: 5, up: [0, -1, 0.1], caps: false, whole: true, occludes: false, ao: 0, width: (t) => 0.24 * (0.4 + 0.75 * Math.sin(Math.PI * t)), thick: 0.14, paint: () => ({ m: line, s: lineS }), skin: on(joint) });
  else patch(S, 'grin', f, [-w - 1, -16, z - 3], [w + 1, 0, z + bend + 3], ([x, y, q]) => Math.max((Math.abs(q - mid(x)) - half(x)) * 0.8, y + 0.5), { h: 0.2, th: 0.2, tris: 620, ao: 0, skin: on(joint), paint: () => ({ m, s: 0.95 }) });
  const at = (x, q, k) => sk.front(x, q, k, y0).p; const N = 16;
  if (!zig) for (const o of [1, -1]) S.sweep(`lip ${o}`, { pts: Array.from({ length: N + 1 }, (_, i) => { const x = mix(-w, w, i / N); return at(x, mid(x) + o * half(x), 0.14); }), seg: N, sides: 5, up: [0, -1, 0.1], caps: false, whole: true, occludes: false, ao: 0, width: (t) => 0.2 * (0.5 + 0.7 * Math.sin(Math.PI * t)), thick: 0.12, paint: () => ({ m: line, s: lineS }), skin: on(joint) });
  if (!zig) for (let i = 1; i < teeth; i++) { const x = mix(-w, w, i / teeth); const e = half(x); S.sweep(`tooth line ${i}`, { pts: [at(x, mid(x) + e, 0.2), at(x, mid(x), 0.22), at(x, mid(x) - e, 0.2)], seg: 2, sides: 4, up: [0, -1, 0], caps: false, whole: true, occludes: false, ao: 0, width: () => 0.09, thick: 0.08, paint: () => ({ m: line, s: lineS + 0.25 }), skin: on(joint) }); }
  if (process.env.LOOK) return;
  // the open mouth: a dark bowl a hair before the skin, teeth hanging from its upper lip, a tongue in it
  const c = sk.front(0, z - open * 0.5, 0, y0); const W = w * 0.9; const g = field([-W - 1, c.p[1] - 1.2, z - open * 2.4], [W + 1, c.p[1] + 6, z + bend + 1.6], 0.2);
  g.add({ lo: g.lo, hi: g.hi, d: (x, y, q) => { const top = mid(x) + 0.35; const low = mid(x) - 2 * open * Math.sqrt(Math.max(0, 1 - (x / W) ** 2)) + 0.3; return Math.max(Math.abs(sk.d([x, y, q])) - 0.22, (q - top) * 0.8, (low - q) * 0.8, Math.abs(x) - W); } });
  S.surface('maw', g, { tris: 420, ao: 0, occludes: false, whole: true, colour: 1.4, skin: on('maw'), paint: (p) => ({ m: 'maw', s: p[2] < mid(p[0]) - open * 1.25 && Math.abs(p[0]) < W * 0.62 ? 0.95 : 0.36 }) });
  for (let i = 0; i < teeth; i++) { const x = mix(-W * 0.9, W * 0.9, (i + 0.5) / teeth); const e = Math.sqrt(1 - (x / W) ** 2); S.sweep(`fang ${i}`, { pts: [at(x, mid(x) + 0.35, 0.3), at(x, mid(x) - 0.4 * open * e, 0.42), at(x, mid(x) - 0.95 * open * e, 0.34)], seg: 4, sides: 5, up: [0, -1, 0], caps: false, whole: true, occludes: false, ao: 0, width: (t) => (W / teeth) * 0.86 * (1 - 0.92 * t ** 1.6), thick: 0.2, paint: ({ side }) => ({ m, s: 0.96 - 0.2 * Math.abs(side) ** 3 }), skin: on('maw') }); }
}

/**
 * A ragged tuft that caps the end of a lock: `at` its middle, `dir` where the lock points, `r` the lock's radius there, `n` prongs fanned over `fan` degrees, `L` their
 * length; its foot is torn too, short prongs running back down the lock.
 */
export function tuft(S, name, { at, dir, r, L, n = 5, fan = 70, skin, tris = 420, flat = 1, back = 5, tone = 0, side = [0, 1, 0], bend = 0, m = 'olive', h = 0.24 }) {
  const D = unit(dir); const X = unit(cross(D, side)); const Y = cross(X, D); const list = [{ pts: [add(at, mul(D, -r * 0.5)), add(at, mul(D, r * 0.7))], r: [r * 1.12, r * 0.85], k: 0.5 }];
  for (let i = 0; i < n; i++) { const a = (n > 1 ? mix(-fan, fan, i / (n - 1)) : 0) * DEG; const e = flat * r * 0.55 * (i % 2 ? 1 : -1); const d = add(mul(D, Math.cos(a)), mul(X, Math.sin(a))); const q = 0.72 + 0.34 * Math.abs(Math.sin(i * 2.4 + 1)); const tip = add(add(at, mul(d, L * q + r * 0.4)), mul(Y, e * 1.6)); const m1 = add(add(at, mul(d, r * 0.9 + L * q * 0.4)), add(mul(Y, e), mul(D, -bend * Math.abs(a)))); list.push({ pts: [add(at, mul(d, r * 0.1)), m1, tip], r: [r * 0.8, r * 0.5, 0.05], k: 0.3 }); }
  for (let i = 0; i < back; i++) { const a = ((i + 0.4 * (i % 2)) / back) * Math.PI * 2; const d = add(mul(X, Math.cos(a)), mul(Y, Math.sin(a))); const q = 0.8 + 0.5 * Math.abs(Math.sin(i * 3.1)); list.push({ pts: [add(add(at, mul(d, r * 0.62)), mul(D, r * 0.1)), add(add(at, mul(d, r * 1.0)), mul(D, -r * 0.8 * q)), add(add(at, mul(d, r * 1.12)), mul(D, -r * 1.7 * q))], r: [r * 0.52, r * 0.4, 0.06], k: 0.3 }); }
  const { f, find } = licks(list, { h, soft: 0.5, N: 6 });
  S.surface(name, f, { tris, ao: 0.3, whole: true, colour: 1.1, error: 0.02, crease: 0.9, skin, paint: (p, nn, { cav, ridge }) => { const q = find(p); return { m, s: 0.6 + 0.16 * nn[2] - 0.55 * cav + 0.35 * (ridge - 0.3) - (q.w > n ? 0.12 : 0) + 0.12 * (q.w > 0 && q.w <= n ? q.t : 0) - 0.12 * ss(0.4, 0.9, Math.abs(q.c)) + tone }; } });
}

/** Where a point lies in a heap of locks { joint, pts, r }: the lock, how far along it, and the angle round it. */
export function lockAt(L) {
  const Q = L.map(({ pts }) => Array.from({ length: 13 }, (_, i) => spline(pts, i / 12)));
  return (p) => {
    let m = 1e9; let o = null; Q.forEach((q, w) => { for (let i = 0; i < 12; i++) { const d = sub(q[i + 1], q[i]); const k = clamp(dot(sub(p, q[i]), d) / (dot(d, d) || 1)); const v = sub(p, add(q[i], mul(d, k))); const e = Math.hypot(...v) / (0.5 + spline1(L[w].r, (i + k) / 12)); if (e < m) { m = e; o = { w, t: (i + k) / 12, v, d }; } } });
    const t = unit(o.d); const x = across([0.2, -1, 0.3], t); return { w: o.w, t: o.t, a: Math.atan2(dot(o.v, cross(t, x)), dot(o.v, x)) };
  };
}
/** Hair as a few fat locks, combed: fine grooves run along each, a crease parts them. `more` adds masses; the locks' joints take over from `root` along them. */
export function locks(S, name, L, { lo, hi, h = 0.34, tris, root = 'head', more = null, comb = 0.16, n = 5, soft = 1.2, from = 0.22, paint = null, crease = 1.5, m = 'lav' }) {
  const f = field(lo, hi, h); if (more) more(f); for (const { pts, r, k = 0.4 } of L) { const N = 10; for (let i = 0; i < N; i++) f.add(cone(spline(pts, i / N), spline(pts, (i + 1) / N), spline1(r, i / N), spline1(r, (i + 1) / N)), i < 3 ? soft : k); }
  const find = lockAt(L); const groove = (q) => Math.abs(Math.sin((q.a * n) / 2 + 1.6 * q.t + q.w * 1.3)); f.warp(lo, hi, (x, y, z) => { const q = find([x, y, z]); return comb * (L[q.w].comb ?? 1) * (groove(q) ** 0.6 - 0.75) * ss(0.05, 0.3, q.t); });
  const W = (p) => { const q = find(p); const k = 0.94 * ss(from, from + 0.36, q.t); return [[root, 1 - k], [L[q.w].joint, k]]; };
  S.surface(name, f, { tris, crease, ao: 0.4, whole: true, error: 0.012, colour: 1, skin: W, paint: (p, nn, { cav }) => { const q = find(p); const g = Math.exp(-((groove(q) / 0.2) ** 2)) * ss(0.08, 0.3, q.t); return paint ? paint(p, nn, cav, q, g) : { ...pale(nn, cav, -0.16 * g + (nn[2] > -0.2 ? 0.05 : 0)), m }; } });
  return { f, W };
}

function hair(S) {
  // one full crown; the locks run up over it from the brow and out to the back, a gold tuft on each, two of them forward on the crown as drawn
  const L = [
    { joint: 'lockA', pts: [[2.6, -0.6, 26.4], [6.8, 2.6, 29.6], [10.4, 5.8, 31.4], [14.2, 8.6, 33.4]], r: [5.2, 4.4, 3.2, 1.8], tip: { L: 6.0, n: 5, fan: 44 } },
    { joint: 'lockB', pts: [[0, 0.4, 27.0], [1.2, 3.6, 31.2], [3.0, 6.4, 34.0], [6.0, 8.4, 36.4]], r: [5.4, 4.4, 3.0, 1.7], tip: { L: 5.8, n: 4, fan: 34 } },
    { joint: 'lockC', pts: [[-3.2, 0, 26.6], [-6.0, 2.4, 30.2], [-6.8, 4.6, 32.8], [-5.2, 6.4, 35.4]], r: [5.0, 4.0, 2.8, 1.6], tip: { L: 5.0, n: 4, fan: 36 } },
    { joint: 'lockD', pts: [[0.6, -3.2, 26.6], [3.6, -5.4, 28.8], [6.8, -5.8, 30.4], [9.4, -4.4, 32.2]], r: [4.2, 3.6, 2.8, 1.7], tip: { L: 5.2, n: 5, fan: 46 } },
    { joint: 'lockE', pts: [[3.0, 4.4, 17.6], [7.8, 7.6, 19.0], [11.6, 9.4, 21.6], [15.0, 10.4, 25.2]], r: [5.2, 4.2, 2.9, 1.7], tip: { L: 5.4, n: 4, fan: 42 } },
    { joint: 'lockF', pts: [[-2.0, -3.4, 26.6], [-4.6, -5.0, 29.0], [-6.8, -4.8, 31.0], [-7.8, -3.4, 32.8]], r: [4.0, 3.2, 2.4, 1.5], tip: { L: 4.4, n: 4, fan: 40 } },
    // the forelock: it grows out of the crown on its left, lies over the brow, fullest in the middle, and rolls up into a curl at its right
    { joint: 'curl', pts: [[9.0, -4.6, 25.4], [4.4, -7.4, 23.4], [-1.4, -8.9, 22.2], [-7.0, -8.8, 22.0], [-11.4, -7.4, 23.4], [-13.0, -6.6, 26.2], [-11.0, -7.0, 28.2], [-8.6, -7.6, 27.0], [-9.0, -7.8, 25.6]], r: [0.8, 2.2, 3.0, 3.1, 2.7, 2.1, 1.6, 1.0, 0.5], k: 0.12, comb: 0.25 },
  ];
  locks(S, 'hair', L, { lo: [-18.4, -13.4, 9.8], hi: [18.4, 13.8, 39.4], tris: 5000, more: (f) => { f.add(ell([9.6, 8.4, 8.4], [0.2, 0.2, 22.8])); f.add(ell([8.8, 4.6, 5.6], [-0.4, -4.8, 24.6]), 2.5); f.add(ell([9.4, 6.4, 7.2], [0, 2.9, 15.8]), 1.5); } });
  for (const [i, { joint, pts, r, tip }] of L.entries()) { if (!tip) continue; const e = pts[pts.length - 1]; const d = unit(sub(e, spline(pts, 0.8))); tuft(S, `tuft ${i}`, { at: add(e, mul(d, -0.8)), dir: d, r: r[r.length - 1] * 1.25, skin: on(joint), side: [0.3, 1, 0], tris: 480, bend: 0.8, ...tip }); }
}

function body(S) {
  gown(S, 'hem', {
    z0: 0, z1: 11.0, R: [8.0, 7.7, 6.9, 5.9, 5.4], sy: 0.92, th: 0.9, depth: 0.4, h: 0.28, tris: 1700, lo: [-10, -9.4, -1.2], hi: [10, 9.4, 11.8], skin: quarters('hem', 'body', 7.4, 2.4), crease: 1.2,
    V: [[-26, 0.6], [16, 0.5], [62, 0.7], [100, 0.5], [146, 0.7], [190, 0.5], [232, 0.7], [276, 0.5], [312, 0.6]], cut: (i) => 2.2 + (i % 2) * 0.6, E: [[-26, -0.4], [4, 0.9], [30, -0.2], [64, 1.0], [88, 0], [122, 0.8], [146, -0.5], [180, 0.9], [204, 0], [238, 0.8], [262, -0.2], [300, 0.8]],
    paint: (p, n, q) => (q.inside ? { m: 'lav', s: 0.02 } : { ...pale(n, q.cav * 0.6), s: pale(n, q.cav * 0.6).s + 0.1 * q.k.lit - 0.26 * q.k.gap ** 2 - 0.08 * ss(5, 10, p[2]) }),
  });
  S.surface('inside', (() => { const f = field([-6, -6, 1], [6, 6, 10], 0.4); f.add(ell([4.6, 4.2, 3.6], [0, 0, 5.4])); return f; })(), { tris: 160, ao: 0, whole: true, skin: on('body'), paint: () => ({ m: 'lav', s: 0.02 }) });
}

/** Two thin stalks from its left hip, each with a flat spiky star. */
function tail(S) {
  const A = [[2.6, 3.0, 3.6], [8.0, 4.2, 2.0], [13.6, 3.8, 3.6], [18.4, 3.2, 8.4], [21.4, 2.7, 15.4]]; const B = [[2.6, 3.6, 3.8], [7.2, 5.2, 3.4], [11.2, 5.6, 6.6], [13.4, 5.6, 13.0]];
  const Wa = (p, { t }) => { const a = ss(0, 0.16, t); const b = ss(0.42, 0.62, t); const c = ss(0.76, 0.92, t); return [['body', 1 - a], ['tail1', a * (1 - b)], ['tail2', a * b * (1 - c)], ['tail3', a * b * c]]; }; const Wb = (p, { t }) => { const a = ss(0, 0.2, t); const b = ss(0.55, 0.85, t); return [['body', 1 - a], ['tail1', a * (1 - b)], ['twig', a * b]]; };
  const stalk = (name, pts, m, skin, r) => S.sweep(name, { pts, seg: 16, sides: 7, up: [0, 0, 1], whole: true, ao: 0.3, width: (t) => r * (1.15 - 0.3 * t), paint: ({ top }) => ({ m, s: 0.5 + 0.26 * top }), skin });
  stalk('stalk a', A, 'pale', Wa, 0.72); stalk('stalk b', B, 'slate', Wb, 0.66);
  const star = (name, at, axes, k, m, prongs, skin) => {
    const place = placeAt(at, axes, k); const f = field([-7.6, -1.6, -7.6], [7.6, 1.6, 8.6], 0.24); f.add(ell([3.2, 1.0, 3.2], [0, 0, 0.4]));
    for (const [a, L, w] of prongs) { const d = [Math.sin(a * DEG), 0, Math.cos(a * DEG)]; const N = 5; for (let i = 0; i < N; i++) { const q = (u) => add(add([0, 0, 0.4], mul(d, 1.4 + (L - 1.4) * u)), [0.5 * Math.sin(u * 3) * Math.sign(d[0] || 1) * 0.6, 0, 0.5 * u * u]); f.add(cone(q(i / N), q((i + 1) / N), w * (1 - (i / N) ** 1.4) + 0.05, w * (1 - ((i + 1) / N) ** 1.4) + 0.05), 0.45); } }
    f.and({ d: (x, y, z) => Math.abs(y) - 0.95 + 0.1 * Math.hypot(x, z) }, 0.4);
    S.surface(name, f, { tris: 620, place, ao: 0.2, whole: true, colour: 1, skin, paint: (p, n) => { const r = Math.hypot(p[0], p[2] - 0.4); return { m: r > 5.4 ? 'slate' : m, s: 0.66 + 0.16 * n[2] - 0.2 * ss(0.8, 0.2, Math.abs(n[1])) - 0.1 * ss(2, 5, r) }; } });
    for (const o of [1, -1]) S.sweep(`${name} fleck ${o}`, { pts: [[-0.5, o * 1.0, -1.1], [0.1, o * 1.08, 0.3], [1.1, o * 1.0, 1.8]].map(place.p), seg: 5, sides: 5, up: place.n([0, o, 0]), whole: true, occludes: false, ao: 0, caps: false, width: (t) => 0.7 * k * Math.sin(Math.PI * clamp(0.08 + 0.86 * t)) ** 0.7, thick: 0.16, paint: () => ({ m: 'red', s: 0.62 }), skin });
  };
  star('star a', [22.0, 2.6, 17.4], [[1, -0.35, -0.2], [0.35, 1, 0], [0.2, 0, 1]], 0.92, 'pale', [[-150, 4.6, 1.5], [-96, 5.4, 1.6], [-48, 5.8, 1.7], [-6, 6.6, 1.9], [38, 7.2, 2.0], [80, 7.4, 1.9], [124, 5.4, 1.6], [172, 4.2, 1.5]], on('tail3'));
  star('star b', [13.4, 5.6, 14.6], [[1, -0.2, 0.15], [0.2, 1, 0], [-0.15, 0, 1]], 0.76, 'slate', [[-160, 4.4, 1.5], [-104, 5.4, 1.6], [-58, 5.4, 1.6], [-14, 6.8, 1.9], [30, 6.2, 1.8], [78, 5.4, 1.7], [128, 5.0, 1.6], [176, 4.0, 1.4]], on('twig'));
}

export default { build, J, EYES };

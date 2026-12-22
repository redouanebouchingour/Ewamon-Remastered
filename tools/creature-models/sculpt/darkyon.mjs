// Darkyon (Dark / Ghost, the second of its line): the shadow grown into a tall lady of the wake. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a slim black gown, two torn tiers of it, falling wide to the ground, open in front over a panel of teal; its hem stands in a ring of deep
// blue fire whose tongues curl up pale; a wasp waist, a plain laced bodice, a teal ruff of ragged fur; shoulders drawn out into upswept black horns; a smooth
// blue hood like a drop, folded back to a point behind; under it a black face with a single red eye; blue flames standing off the hood on both sides, forked
// on its left; the right claw holds up a ball of fire, the left hangs open, a blue fin on each forearm.
// The stance is the game's: facing -Y, gliding on its own hem.
import { DEG, add, both, cone, ell, field, mul, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { RAMPS as BASE, clawHand, eyePair, eyesOn, fire, folded, gown, handAxes, limb, lr, on, quarters } from './darkone.mjs';
import { SIDES, flameLock, sideOf } from './lib/kit.mjs';
import { lidOf } from './lib/kit2.mjs';

const RAMPS = {
  ...BASE,
  dark: [[0, '#0b0d12'], [0.25, '#1e2228'], [0.5, '#363a40'], [0.75, '#53575c'], [1, '#7c8186']],
  hood: [[0, '#12305e'], [0.3, '#26568e'], [0.55, '#3a7ac2'], [0.8, '#4c92e0'], [1, '#84bcf4']],
  teal: [[0, '#0a3844'], [0.3, '#1a6a7a'], [0.55, '#2690a0'], [0.8, '#34a8d0'], [1, '#74d4ee']],
  fire: [[0, '#101878'], [0.25, '#2030c8'], [0.5, '#1c60ec'], [0.72, '#2aa0f2'], [0.88, '#54d2fa'], [1, '#c4f8ff']],
  nail: [[0, '#122844'], [0.5, '#2c5c94'], [1, '#6aa4dc']],
};

const HEAD = [[ell([3.2, 3.3, 3.4], [0, -1.1, 31.0]), 0], [cone([0, -2.6, 29.8], [0, -3.5, 28.3], 1.7, 0.8), 1.2]];
const EYE_R = [1.75, 0.75, 1.3];
export const EYES = eyesOn(HEAD, 0.9, 30.6, 20, 0);
const lean = (z) => [0.5 * ss(18, 2, z), 0.4 + 0.9 * ss(18, 2, z)];   // the gown trails a little behind it
export const J = {
  body: [0, 0, 19.6], chest: [0, 0, 23], head: [0, 0, 28.6], crown1: [0.4, 1.6, 33.4], crownL: [4.4, 2.2, 36], crownR: [-3.8, 2.1, 36], point: [2.4, 4.2, 33.8],
  shoulder: lr([4.7, 0.3, 26.0]), elbow: { L: [7.4, 0.8, 20.6], R: [-8.0, -0.4, 20.8] }, wrist: { L: [8.9, -1.4, 16.0], R: [-10.6, -3.4, 20.6] }, ball: [-12.0, -4.6, 24.2],
  gownF: [0, -2, 18], gownB: [0, 2.2, 18], gownL: [2.2, 0, 18], gownR: [-2.2, 0, 18], fire1: [0.4, 1, 0.4], wispL: [6.4, 1.6, 29.0], wispR: [-6.0, 1.6, 29.0], shard: [12.4, -0.6, 16.6],
};
export const HANDS = { L: handAxes([0.32, -0.3, -0.92], [0.85, -0.2, 0.3]), R: handAxes([-0.66, -0.7, 0.28], [-0.2, -0.34, -0.92]) };
const gownW = quarters('gown', 'body', 17.4, 7);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  dress(S); bodice(S); ruff(S); head(S); crown(S); arms(S); hem(S);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

function dress(S) {
  const V = [[-28, 0.4], [30, 0.45], [49, 0.9], [78, 0.35], [104, 0.9], [139, 0.4], [163, 0.9], [197, 0.35], [222, 0.9], [262, 0.4], [287, 0.9], [314, 0.4]];
  const open = (w0, z0) => (deg, z, r) => ((w0 * ss(z0, 5, z) ** 0.8 + 1.4 * Math.sin(z * 1.9 + (deg > 0 ? 1 : 0)) * ss(z0, z0 - 4, z) - Math.abs(deg)) * DEG) * Math.max(1, r) * 0.7;
  const G = { mid: lean, sy: 0.94, twist: 0.9, skin: gownW, V };
  // the under-dress of teal, seen where the gown parts
  gown(S, 'panel', { ...G, V: [[-30, 0.5], [-13, 0.7], [2, 0.8], [15, 0.7], [30, 0.5], [180, 0.2]], z0: 4.6, z1: 19.4, R: [9.6, 8.7, 7.4, 5.8, 3.9, 2.0], th: 0.5, depth: 0.55, twist: 0, h: 0.25, tris: 700, lo: [-6.4, -11, 3.6], hi: [6.8, 0, 20], cut: 6.4, E: [[-32, 5.0], [-12, 4.6], [6, 5.4], [20, 4.4], [40, 5.0]], slit: (deg, z, r) => (Math.abs(deg) - 34) * DEG * r, paint: (p, n, q) => (q.inside ? { m: 'teal', s: 0.1 } : { m: 'teal', s: 0.74 + 0.2 * q.k.h + 0.2 * q.k.lit - 0.5 * q.k.gap ** 2 - 0.3 * q.cav - 0.14 * ss(12, 17, p[2]) }) });
  gown(S, 'gown', {
    ...G, z0: 3.0, z1: 20.6, R: [10.9, 10.2, 9.0, 7.6, 5.9, 4.1, 2.4], th: 0.65, depth: 0.95, h: 0.27, tris: 4200, lo: [-13.4, -12.4, 1.6], hi: [14, 14, 21.4], cut: (i) => 6.6 + (i % 3) * 0.8, slit: open(27, 19.4),
    E: [[-34, 2.6], [24, 2.8], [40, 5.0], [60, 2.6], [86, 4.4], [104, 2.4], [132, 4.6], [150, 2.6], [184, 3.4], [204, 2.4], [232, 4.6], [250, 2.6], [282, 4.4], [298, 2.5]],
    paint: (p, n, q) => (q.inside ? { m: 'teal', s: 0.06 } : folded('dark', n, q, 0.1 + 0.08 * ss(1.4, 0.2, q.edge))),
  });
  gown(S, 'peplum', {
    ...G, V: [[-22, 0.4], [26, 0.7], [58, 0.35], [92, 0.8], [128, 0.4], [160, 0.7], [200, 0.4], [238, 0.8], [274, 0.35], [306, 0.7]], z0: 11.0, z1: 21.6, R: [8.9, 7.8, 6.0, 4.0, 2.4], th: 0.6, depth: 0.7, h: 0.25, tris: 2000, lo: [-11, -10, 9.6], hi: [11, 11, 22.4], skin: (p) => gownW([p[0], p[1], p[2] - 0.5]), cut: (i) => 13.6 + (i % 3) * 0.7, slit: open(36, 20.6),
    E: [[-40, 11.4], [22, 11.6], [44, 13.4], [66, 10.6], [92, 12.8], [112, 11.0], [146, 12.6], [166, 10.4], [196, 12.6], [218, 11.2], [250, 13.0], [270, 10.8], [300, 12.6]],
    paint: (p, n, q) => (q.inside ? { m: 'dark', s: 0.06 } : folded('dark', n, q, 0.17 + 0.1 * ss(1.3, 0.2, q.edge))),
  });
  // rags that stand off its flanks and break the line of the cloth
  [[72, 6.3, 15.2, 4.2, 1.5], [86, 7.4, 13.6, 4.6, 1.6], [118, 6.6, 14.8, 4.4, 1.5], [70, 8.9, 8.8, 4.6, 1.6], [104, 9.3, 8.2, 5.0, 1.7], [142, 8.8, 9.0, 4.4, 1.5], [84, 9.4, 6.4, 4.4, 1.5]].forEach(([a, r, z, L, w], i) => { for (const o of [1, -1]) { const g = (a + (o > 0 ? 0 : 7)) * o; const d = [Math.sin(g * DEG), -Math.cos(g * DEG), 0]; const c = lean(z); flameLock(S, `rag ${i}${o}`, { root: [c[0] + d[0] * (r - 1.0), c[1] + d[1] * (r - 1.0), z + 1.4], dir: unit([d[0], d[1], -0.9]), end: unit([d[0], d[1], -0.45]), out: unit([d[0], d[1], 0.9]), hook: [d[0] * 0.3, d[1] * 0.3, 0.5], L, W: w, T: 0.22, m: 'dark', base: 0.46, tone: -0.32, tipTone: 0.04, streak: 0.14, seg: 6, skin: (p) => gownW([p[0], p[1], p[2] - 0.5]) }); } });
}

function bodice(S) {
  const f = field([-7, -4.2, 18], [7, 4.4, 30], 0.2); f.add(ell([3.5, 2.5, 2.9], [0, 0.1, 25.4])); f.add(cone([0, 0.2, 23.6], [0, 0.2, 20.2], 2.5, 1.85), 1.4); f.add(cone([0, 0.2, 20.4], [0, 0.2, 18.8], 2.0, 2.8), 0.8); f.add(cone([0, 0, 27], [0, -0.2, 29.6], 1.8, 1.5), 1.0); f.add(both(cone([2.6, 0.2, 26.0], [4.9, 0.3, 26.0], 1.7, 1.4)), 1.0);
  const seam = (x, z) => Math.exp(-((Math.abs(Math.abs(x) - 1.35 - 0.12 * (z - 20)) / 0.13) ** 2)) + Math.exp(-((x / 0.1) ** 2)) * 0.8;
  f.warp([-3.6, -4, 19.6], [3.6, 0, 26], (x, y, z) => -0.1 * seam(x, z));
  S.surface('bodice', f, { tris: 1300, crease: 0.7, ao: 0.4, whole: true, colour: 1.2, skin: (p) => { const k = ss(20.4, 23.4, p[2]); return [['body', 1 - k], ['chest', k]]; }, paint: (p, n, { cav, ridge }) => ({ m: 'dark', s: 0.6 + 0.14 * n[2] - 0.5 * cav + 0.3 * (ridge - 0.3) - (p[1] < -0.4 ? 0.26 * Math.min(1, seam(p[0], p[2])) * ss(26, 25, p[2]) : 0) }) });
  // the shoulders, drawn out into horns
  for (const s of SIDES) {
    const o = sideOf(s); const h = [[2.6, 0.5, 26.6], [5.4, 0.4, 26.8], [8.0, 0.2, 27.6], [9.6, 0, 29.8], [9.3, -0.2, 32.6]].map(([x, y, z]) => [o * x, y, z]);
    S.sweep(`horn ${s}`, { pts: h, seg: 13, sides: 10, up: [0, 0, 1], whole: true, ao: 0.4, width: (t) => 1.95 * (1 - t ** 1.9) * (0.8 + 0.2 * ss(0, 0.3, t)) + 0.03, thick: (t) => 1.75 * (1 - t ** 1.9) + 0.03, bump: (t, a) => 0.05 * Math.sin(a * 5 + t * 6) * (1 - t), paint: ({ top, t }) => ({ m: 'dark', s: 0.5 + 0.18 * top + 0.2 * ss(0.6, 1, t) }), skin: () => [['chest', 0.75], [`arm${s}`, 0.25]] });
    [[0.3, -1.5, 3.0], [0.5, -0.4, 2.8], [0.62, 0.9, 2.2]].forEach(([t, y, L], i) => flameLock(S, `sleeve ${s}${i}`, { root: add(spline(h, t), [0, y * 0.5, -0.8]), dir: unit([o * 0.6, y * 0.4, -0.8]), end: unit([o * 1, y * 0.2, -0.5]), out: unit([o * 0.4, y, -0.2]), L, W: 1.1, m: 'dark', base: 0.24, tone: -0.3, tipTone: 0.1, seg: 6, skin: () => [['chest', 0.6], [`arm${s}`, 0.4]] }));
  }
}

/** The ruff: three rows of ragged tufts lying down over the shoulders, the lowest first. */
function ruff(S) {
  const rows = [[15, 3.0, 27.0, 4.4, 1.45, -0.1], [14, 2.6, 28.1, 3.8, 1.35, 0], [12, 2.1, 29.1, 2.8, 1.1, 0.06]];
  rows.forEach(([n, r, z, L, W, tone], i) => { for (let k = 0; k < n; k++) { const a = ((k + 0.5 * (i % 2)) / n) * 360 + 7 * Math.sin(k * 5 + i); const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; const j = 0.85 + 0.3 * Math.abs(Math.sin(k * 7.3 + i * 2)); flameLock(S, `ruff ${i}.${k}`, { root: [d[0] * r * 1.15, 0.1 + d[1] * r * 0.92, z], dir: unit([d[0] * 1.2, d[1], 0.1]), end: unit([d[0] * 0.75, d[1] * 0.75, -0.8]), out: unit([d[0], d[1], 0.9]), hook: [0.35 * Math.sin(k * 3), 0, 0.3], L: L * j, W, T: 0.42, m: 'teal', base: 0.3, tone: tone - 0.12 + 0.08 * Math.sin(k * 4 + i), streak: 0.32, seg: 6, ao: 0.45, skin: on('chest') }); } });
}

function head(S) {
  const f = field([-4.4, -6.4, 26.4], [4.4, 3.4, 35], 0.16); for (const [q, k] of HEAD) f.add(q, k); f.add(cone([0, 0, 30], [0, 0.2, 27], 1.6, 1.7), 0.8); f.add(lidOf(EYES, EYE_R, 1), 0.22);
  S.surface('face', f, { tris: 900, crease: 0.7, ao: 0.3, whole: true, skin: on('head'), paint: (p, n, { cav }) => ({ m: 'dark', s: 0.24 + 0.12 * n[2] - 0.4 * cav }) });
  eyePair(S, EYES, { one: true, lashes: true, r: EYE_R, brow: (x) => 0.5 + 0.4 * x, slit: 0.2, pupil: 'round', glow: 0.4, lash: 0.2, tris: 340, look: 0.05 });
  // the hood: one smooth drop, its front edge slanting over the brow, wound in broad folds towards the point behind
  const h = field([-5.4, -5.8, 27.4], [6.6, 8.4, 37.4], 0.19); h.add(ell([4.3, 4.75, 4.2], [0, -0.45, 32.3])); h.add(cone([0.4, 1.2, 33.0], [3.0, 4.6, 34.0], 3.0, 1.2), 1.4); h.add(cone([3.0, 4.6, 34.0], [5.4, 6.2, 34.9], 1.2, 0.2), 0.5);
  const edge = ([x, y, z]) => 32.7 + 0.4 * x - 1.9 * ss(-1.5, -3.4, x) + 0.05 * x * x - 1.6 * ss(-2.6, 0.6, y) - 1.8 * ss(0, 3, y) - z;   // above 0 is below the edge
  h.and({ d: (x, y, z) => edge([x, y, z]) * 0.8 }, 0.2); h.sub(ell([3.55, 3.75, 3.75], [0, -1.05, 30.9]), 0.08); h.sub(lidOf(EYES, [2.1, 1.3, 1.7], 1), 0.05);
  const wind = (p) => { const a = Math.atan2(p[0] + 1.6, p[2] - 30.2) / DEG; const x = (a + 9 * (p[1] - 1) + 14) / 72; const u = x - Math.floor(x); return u; };
  h.warp([-5.4, -5.8, 31], [6.6, 8.4, 37.4], (x, y, z) => 0.2 * ss(0, 0.2, wind([x, y, z])) * (1 - 0.8 * ss(0.2, 1, wind([x, y, z]))) - 0.06);
  S.surface('hood', h, { tris: 2100, crease: 0.8, ao: 0.32, whole: true, colour: 1.2, skin: (p) => { const k = ss(3.6, 5.6, p[1] * 0.7 + p[0] * 0.5); return [['head', 1 - k], ['point', k]]; }, paint: (p, n, { cav }) => { const u = wind(p); const inside = n[2] < -0.3 && p[2] < 32; return { m: 'hood', s: inside ? 0.1 : 0.56 + 0.18 * n[2] + 0.2 * Math.exp(-(((u - 0.2) / 0.16) ** 2)) - 0.2 * Math.exp(-((Math.min(u, 1 - u) / 0.05) ** 2)) - 0.4 * cav }; } });
  // a torn black collar standing up round the jaw
  for (let k = 0; k < 13; k++) { const a = 24 + (k / 12) * 312; const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; flameLock(S, `collar ${k}`, { root: [d[0] * 2.4, 0.1 + d[1] * 2.2, 28.0], dir: unit([d[0] * 0.8, d[1] * 0.8, 1]), end: unit([d[0] * 0.5, d[1] * 0.5, 1]), out: d, L: 2.5 + 0.7 * Math.sin(k * 5), W: 0.85, m: 'dark', base: 0.2, tone: -0.36, tipTone: 0.08, seg: 5, skin: () => [['chest', 0.5], ['head', 0.5]] }); }
}

const T = (pts, w, k = 0.4) => ({ pts, r: [w, w * 0.92, w * 0.6, 0.05], k });
/** The flames that stand off the hood, forked on its left, and the two that burn on its ruff. Deep blue at the root, pale at the tips. */
function crown(S) {
  const up = { top: 0.42, tip: -0.5, edge: 0.16, glow: 0.14, h: 0.22, soft: 0.9 };
  const W = (p) => { const k = ss(34.6, 37.0, p[2] + 0.3 * Math.max(0, Math.abs(p[0]) - 4)); const l = ss(-0.6, 1.2, p[0]); return [['crown1', 1 - k], ['crownL', k * l], ['crownR', k * (1 - l)]]; };
  fire(S, 'crown left', [T([[1.6, 2.0, 33.4], [3.6, 2.4, 35.4], [3.6, 2.3, 37.6], [6.2, 2.0, 41.2]], 1.6), T([[2.6, 2.2, 33.6], [5.6, 2.6, 35.0], [7.2, 2.4, 37.2], [10.4, 2.0, 39.4]], 1.4), T([[3.0, 2.4, 32.6], [6.0, 3.0, 33.0], [8.2, 3.0, 34.2], [9.6, 2.8, 36.4]], 1.2), T([[1.0, 3.0, 33.4], [2.0, 4.0, 36.2], [1.4, 4.4, 38.2], [2.4, 4.4, 40.4]], 1.3)], { ...up, tris: 1700, skin: W });
  fire(S, 'crown right', [T([[-1.6, 2.0, 33.6], [-3.6, 2.4, 35.6], [-3.0, 2.2, 37.6], [-1.2, 1.8, 40.6]], 1.5), T([[-2.4, 2.2, 33.4], [-4.8, 2.6, 35.2], [-5.0, 2.4, 37.0], [-3.8, 2.2, 39.2]], 1.2), T([[-2.4, 2.8, 32.4], [-4.8, 3.4, 33.2], [-6.2, 3.4, 34.6], [-6.0, 3.2, 36.4]], 1.0)], { ...up, tris: 1100, skin: W });
  for (const s of SIDES) { const o = sideOf(s); const k = o < 0 ? 1.15 : 0.8; const q = J[`wisp${s}`]; const P = (x, y, z) => add(q, [o * x * k, y, z * k]); fire(S, `wisp ${s}`, [T([P(-0.4, 0, -1.2), P(0.8, 0.2, 1.2), P(0.1, 0.2, 3.4), P(1.0, 0, 6.6)], 1.25 * k), T([P(0.2, 0, -0.8), P(1.8, 0.2, 0.6), P(2.0, 0.2, 2.6)], 0.8 * k)], { ...up, tris: 440, skin: on(`wisp${s}`) }); }
}

function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [a, b, c] = [J.shoulder[s], J.elbow[s], J.wrist[s]];
    limb(S, s, { a, b, c, r: [1.35, 0.95, 0.85], tris: 620, tone: 0.56, base: 'chest', inner: 4.4 });
    // the fin on the forearm
    const d = unit(sub(c, b)); const m = add(b, mul(d, 1.6)); const back = s === 'L' ? unit([0.8, 0.5, 0.2]) : unit([-0.2, 0.9, -0.2]); const up = s === 'L' ? 1 : -1;
    [[4.4, 1.0, 0], [3.0, 0.8, 1.4]].forEach(([L, w, x], i) => S.sweep(`fin ${s}${i}`, { pts: [add(m, mul(d, x)), add(add(m, mul(d, x)), add(mul(back, L * 0.42), mul(d, -L * 0.1))), add(add(m, mul(d, x)), add(mul(back, L * 0.55), mul(d, -L * 0.75 * up)))], seg: 7, sides: 6, up: [0.2, -1, 0], round: 0.4, whole: true, ao: 0.3, caps: false, width: (t) => w * (1 - t ** 1.7) + 0.02, thick: (t) => 0.36 * (1 - t ** 2) + 0.02, paint: ({ t, side }) => ({ m: 'hood', s: 0.36 + 0.36 * t - 0.16 * Math.abs(side) ** 2 }), skin: on(`fore${s}`) }));
    const F = s === 'L' ? [[[-1.0, 1.9, 0.1], [-1.7, 3.5, -0.1], [-1.6, 4.6, -0.9]], [[-0.3, 2.1, 0.2], [-0.4, 4.0, 0], [-0.3, 5.3, -0.8]], [[0.45, 2.0, 0.1], [0.8, 3.8, -0.1], [0.9, 5.0, -0.9]], [[1.0, 0.8, -0.4], [2.1, 1.9, -1.2], [2.2, 3.1, -2.0]]]
      : [[[-1.0, 1.7, 0], [-1.8, 3.1, -0.5], [-1.9, 3.7, -1.8]], [[-0.3, 1.9, 0.1], [-0.4, 3.6, -0.5], [-0.4, 4.2, -2.0]], [[0.5, 1.8, 0], [0.9, 3.4, -0.5], [1.0, 3.9, -1.9]], [[1.0, 0.6, -0.4], [2.2, 1.4, -1.0], [2.5, 2.2, -2.1]]];
    clawHand(S, s, { at: c, axes: HANDS[s], palm: [1.25, 1.5, 0.75], wrist: 0.85, tone: 0.5, claw: 'nail', clawS: 0.55, long: 1.4, r: [0.5, 0.42, 0.34], tris: 760, fingers: F, extra: (f) => f.warp(f.lo, f.hi, () => 0.02) });
    if (o > 0) continue;
    const q = J.ball; const P = (x, y, z) => add(q, [x, y, z]);
    // a bright heart and five tongues, all leaning away from her face
    const tongue = (pts, w) => T(pts.map(([x, y, z]) => P(x - 0.05 * Math.max(0, z) ** 1.7, y, z)), w, 0.16);
    fire(S, 'ball', [{ pts: [P(0, 0, -1.1), P(0, 0, -0.1)], r: [1.85, 1.75], k: 0.4 }, tongue([[0, 0, 0], [-0.5, 0, 2.2], [0.7, 0, 4.2], [0.2, 0, 7.6]], 1.45), tongue([[1.0, 0.2, -0.4], [2.3, 0.2, 1.1], [1.9, 0.2, 2.6], [3.3, 0.2, 5.0]], 1.05), tongue([[-1.0, 0.1, -0.6], [-2.3, 0.1, 0.8], [-1.7, 0, 2.3], [-2.3, 0, 4.4]], 1.0), tongue([[0.4, -1.0, -0.3], [1.0, -1.9, 1.1], [0.4, -1.7, 2.5], [1.1, -1.7, 4.4]], 0.9), tongue([[-0.4, 1.0, -0.3], [-0.6, 1.9, 1.2], [0.3, 1.9, 2.8], [-0.2, 1.8, 4.9]], 0.9)], { h: 0.2, soft: 0.6, soften: 0.3, tris: 1000, skin: on('ball'), top: 1.02, tip: 0.62, edge: 0.4, glow: 0.24 });
  }
  const k = J.shard; fire(S, 'shard', [T([add(k, [-0.2, 0, 1.6]), add(k, [-0.4, 0, 0.2]), add(k, [0.7, 0, -1.6]), add(k, [1.6, 0, -4.4])], 0.95), T([add(k, [-0.2, 0, 1.2]), add(k, [-0.9, 0, 2.2]), add(k, [-1.2, 0, 3.4])], 0.7)], { h: 0.18, tris: 200, soft: 0.5, skin: on('shard'), top: 0.4, tip: -0.4, edge: 0.1, glow: 0.12 });
}

/** The fire it stands in: a deep blue heap under the gown, lobes of it spilling out, tongues curling up against the cloth, never two alike. */
function hem(S) {
  const at = (a, r, z) => [0.5 + Math.sin(a * DEG) * r, 1.1 - Math.cos(a * DEG) * r * 0.94, z]; const L = [];
  for (const [a, r, w, h] of [[4, 8.2, 2.5, 1.9], [40, 9.6, 3.0, 2.2], [78, 9.8, 2.6, 2.1], [116, 8.8, 2.9, 2.0], [150, 9.6, 2.4, 2.2], [186, 8.6, 2.9, 1.9], [222, 9.8, 2.6, 2.2], [256, 9.4, 3.0, 2.0], [292, 9.9, 2.5, 2.2], [326, 8.8, 2.8, 1.9]]) L.push({ pts: [at(a, 2, 2.6), at(a, r * 0.6, h + 0.6), at(a, r, h)], r: [2.4, 2.6, w * 0.78], k: 1.4 });
  // [angle, height, thickness, which way it curls, how far out]
  const Q = [[-6, 4.8, 1.3, 1, 9.0], [16, 7.6, 1.2, -1, 10.6], [34, 5.4, 1.4, 1, 11.6], [48, 10.4, 1.5, -1, 11.8], [70, 6.6, 1.2, 1, 10.6], [86, 11.6, 1.6, 1, 11.6], [104, 5.6, 1.3, -1, 12.2], [122, 9.2, 1.4, 1, 10.8], [146, 6.0, 1.3, -1, 11.6], [163, 12.4, 1.4, 1, 10.2], [184, 5.8, 1.4, -1, 11.0], [204, 9.8, 1.4, 1, 10.4], [226, 6.4, 1.3, -1, 12.0], [246, 8.4, 1.4, -1, 10.8], [266, 11.8, 1.6, -1, 11.4], [286, 5.8, 1.2, 1, 12.0], [304, 9.6, 1.5, -1, 11.4], [324, 6.2, 1.3, 1, 11.2], [340, 7.4, 1.2, -1, 9.8]];
  for (const [a, h, w, d, r] of Q) L.push({ pts: [at(a, r * 0.78, 1.8), at(a + d * 5, r * 1.02, 1.2 + h * 0.26), at(a - d * 3, r * 1.06, h * 0.62), at(a + d * 9, r * 0.98 + 0.08 * h, h)], r: [1.9, w, w * 0.6, 0.05], k: 0.45 });
  fire(S, 'hem', L, { h: 0.32, soft: 1.2, N: 8, tris: 3300, top: 0.24, tip: -0.62, edge: 0.04, glow: 0.12, skin: on('fire1'), shade: (p) => 0.16 * Math.sin(p[0] * 1.1 + p[2] * 0.9) * Math.sin(p[1] * 1.2) + 0.12 * ss(0.4, 2.4, p[2]) });
}

export default { build, J, EYES };

// Cirrileap (Flying, Gustuff grown into a ram of the high clouds): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a proud ram whose fleece is weather: one full, almost white mane from the cheeks over neck, breast and shoulders, swept in soft strokes; drifts of cloud on back and thighs, pale on top and deep blue underneath, worn
// like breeches; slim bare blue shins on cloven hooves; a long, narrow, calm face, pale as sky, with small dark slanting eyes and a thin mouth; golden horns, ribbed, a full curl each with the point flicked out; a plume of cloud for a tail,
// wisps sweeping up over its rim; and two great wings, white at the leading edge, feathers in tiers that go from pale to deep blue. The drawings have one wing up and one down; the stance is the game's: facing -Y on four hooves,
// both wings half raised.
// Clouds, wings and horns are Gustuff's, the face is the sheep's (`longFace` in sculpt/wooltug.mjs).
import { DEG, add, across, cone, ell, field, mul, rng, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { cloudWing, coil, drifts, puffs, sky, wisps } from './gustuff.mjs';
import { SIDES, sideOf, skinBy, snap } from './lib/kit.mjs';
import { cloven } from './mufflo.mjs';
import { hair } from './shiveruff.mjs';
import { fourLegs } from './tuskling.mjs';
import { dressFace, longFace } from './wooltug.mjs';

const RAMPS = {
  cloud: [[0, '#16368e'], [0.18, '#3058b9'], [0.38, '#5480d8'], [0.56, '#86aef2'], [0.74, '#b2d0fa'], [0.9, '#dcebff'], [1, '#ffffff']],
  mane: [[0, '#4672cc'], [0.18, '#76a0e8'], [0.38, '#a6c8f8'], [0.56, '#cce0fd'], [0.74, '#e6f0ff'], [0.9, '#f6faff'], [1, '#ffffff']],
  skin: [[0, '#1c3a90'], [0.25, '#4a72c8'], [0.5, '#84aaec'], [0.75, '#bcd6fc'], [0.92, '#deecff'], [1, '#ffffff']],
  shin: [[0, '#0e2470'], [0.3, '#2c50ac'], [0.6, '#5680d4'], [0.85, '#8cb0f0'], [1, '#c2daff']],
  hoof: [[0, '#081a50'], [0.35, '#1c3a88'], [0.65, '#3c64b8'], [0.88, '#6c94dc'], [1, '#a4c4f6']],
  pale: [[0, '#5c84d4'], [0.3, '#8cb2f2'], [0.6, '#bad6fc'], [0.85, '#e2f0ff'], [1, '#ffffff']],
  mid: [[0, '#28509e'], [0.3, '#4a7ccc'], [0.6, '#78a6e8'], [0.85, '#a6c8f8'], [1, '#d2e6ff']],
  deep: [[0, '#122e80'], [0.3, '#2c54b4'], [0.6, '#4c7ad2'], [0.85, '#7aa4ea'], [1, '#aeccfa']],
  horn: [[0, '#35180a'], [0.25, '#6c3c1c'], [0.5, '#a66c3e'], [0.72, '#d0965e'], [0.9, '#eabb88'], [1, '#ffe0ba']],
  blush: [[0, '#1c3680'], [0.5, '#6a8cd4'], [1, '#a8c4f6']],
  ink: [[0, '#060818'], [0.6, '#182040'], [1, '#54649c']],
  white: [[0, '#a0b4dc'], [0.5, '#e4eefc'], [1, '#ffffff']],
  mouth: [[0, '#4a1430'], [0.5, '#a04468'], [1, '#ec94a8']],
  tongue: [[0, '#a84c6c'], [0.6, '#f094a4'], [1, '#ffc4cc']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export { FEET } from './tuskling.mjs';
export const LEG = fourLegs({ hip: [4.6, -4.8, 14.2], knee: [5.1, -3.8, 8.6], ankle: [5.4, -5.2, 3.1] }, { hip: [4.6, 10.0, 14.4], knee: [5.3, 7.8, 9.0], ankle: [5.6, 11.0, 3.4] }, 1.1);
export const PIVOT = [0, 3, 18];
const FACE = longFace([0, -12.4, 28.0], { k: 1.72, pitch: 4, lid: 0.3, slant: 0.16, tilt: 9, smirk: 0.12, open: 13 }); export const { EYES, JAW } = FACE; const H = FACE.H;
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const ARM = [[4.2, -1.6, 22.6], [8.4, 0.8, 26.6], [12.8, 3.0, 30.0], [16.6, 4.6, 33.4], [18.6, 5.2, 36.0]];
export const J = { body: [0, 6, 17], chest: [0, -2.0, 18], head: [0, -7.8, 24.4], jaw: H.p([0, ...JAW.hinge]), wing: lr(ARM[0]), wing2: lr([11.6, 2.4, 29.2]), tail: [[0.2, 12.6, 18.6], [0.8, 17.4, 22.0]] };

const only = (j) => () => [[j, 1]];
const trunkW = skinBy([['body', ell([7.4, 8, 7], [0, 9.0, 17.6])], ['chest', ell([7.4, 7, 8.4], [0, -4.0, 18.6])]], 5);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(909);
  body(S, R); for (const n of Object.keys(LEG)) leg(S, R, n); mane(S, R); dressFace(S, FACE, { r: [1.5, 1.2], tone: 0.8, iris: 0.6 }); tail(S, R);
  for (const s of SIDES) { const o = sideOf(s); coil(S, `horn ${s}`, { c: [6.6 * o, -9.4, 31.6], n: [0.74 * o, -0.66, 0.1], a0: o > 0 ? 130 : 50, dir: o > 0 ? -1 : 1, turns: 1.08, r0: 3.7, r1: 2.0, w0: 1.8, rise: 1.8, flick: 1.3, tip: [1.7 * o, -1.2, 0.5], ribs: 40, deep: 0.16, seg: 42, skin: only('head') }); wing(S, s, R); }
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.003 });
}

/** Back and rump in clusters of cloud of every size, light on top, deep blue under the belly; the breast is the mane's. */
function body(S, R) {
  const f = field([-11, -11.6, 7], [11, 17.6, 28], 0.27); f.add(ell([6.8, 8.0, 6.0], [0, 6.6, 18.0])); f.add(ell([6.4, 5.4, 6.4], [0, -3.6, 18.2]), 4); f.add(ell([4.4, 4.6, 4.6], [4.2, 9.6, 16.0]), 2); f.add(ell([4.4, 4.6, 4.6], [-4.2, 9.6, 16.0]), 2);
  drifts(f, R, { c: [0, 5.4, 17.6], r: [7.6, 10.2, 7.2], n: 28, size: 3.9, buds: 3, k: 0.8, keep: (p) => p[1] > -4 });
  S.surface('body', f, { tris: 4500, crease: 1.2, ao: 0.45, colour: 1.0, error: 0.05, whole: true, skin: trunkW, paint: sky(17.5, 9, { hi: 0.72, dark: 0.36, deep: 0.66 }) });
}
/** Breeches of cloud to the knee, a slim bare shin, a cloven hoof. */
function leg(S, R, n) {
  const q = LEG[n]; const lo = [0, 1, 2].map((i) => Math.min(q.hip[i], q.knee[i]) - 4.6); const hi = [0, 1, 2].map((i) => Math.max(q.hip[i], q.knee[i]) + 4.4); lo[2] = q.knee[2] - 3.4; const f = field(lo, hi, 0.23); const low = add(q.knee, [0, 0, 0.2]);
  f.add(cone(q.hip, low, 3.0, 2.2)); puffs(f, R, { c: [(q.hip[0] + q.knee[0]) / 2 + Math.sign(q.hip[0]) * 0.2, (q.hip[1] + q.knee[1]) / 2, (q.hip[2] + q.knee[2]) / 2 - 0.4], r: [2.9, 3.0, 4.2], n: 15, size: 1.75, sink: 0.45, crumbs: 0.7, k: 0.28 });
  const w = skinBy([[`leg${n}`, cone(q.hip, q.knee, 3.0, 2.4)], [`shin${n}`, ell([2.2, 2.2, 1.6], add(q.knee, [0, 0, -1.6]))]], 1.8); S.surface(`leg ${n}`, f, { tris: 760, crease: 1.0, ao: 0.45, colour: 1.0, error: 0.045, whole: true, skin: w, paint: sky(12, 5, { hi: 0.7, dark: 0.18 }) });
  cloven(S, `foot ${n}`, { knee: add(q.knee, [0, 0, -0.4]), ankle: q.ankle, r: [1.55, 1.15], h: 2.7, w: 1.55, pad: 1.35, m: 'shin', tone: 0.6, turn: Math.sign(q.hip[0]) * 8, tris: 460, skin: (p) => { const t = ss(q.ankle[2] + 0.9, q.ankle[2] - 0.8, p[2]); return [[`shin${n}`, 1 - t], [`foot${n}`, t]]; } });
}
/**
 * The mane: one full mass, almost white, from between the horns down the neck to a deep breast and out over the shoulders. No neck shows: it is widest where it meets the chest. It is laid in broad, soft strokes, each lapping over
 * the next, from the cheeks down to the breast and from the nape back over the shoulders; their tips are its ragged hem.
 */
function mane(S, R) {
  const f = field([-13.4, -19, 6.5], [13.4, 10, 38], 0.26); f.add(ell([4.6, 4.6, 4.4], [0, -8.8, 30.4])); f.add(cone([0, -7.6, 28.4], [0, -4.6, 21.4], 5.0, 7.0), 2.5); f.add(ell([8.0, 6.4, 6.4], [0, -5.4, 18.8]), 4); f.add(ell([8.6, 5.0, 4.4], [0, -0.6, 21.0]), 3);
  const open = (x, y, z) => { const q = H.back([x, y, z]); return Math.hypot(q[0] / 2.75, (q[2] + 0.9) / 3.35); }; const free = (p) => open(...p) > 1.12 || p[1] > -9.4;
  drifts(f, R, { c: [0, -6.4, 31.5], r: [5.4, 5.4, 4.6], n: 12, size: 2.2, buds: 3, keep: (p) => free(p) && p[2] > 28.5 });
  const w = []; const j = (a) => (R() * 2 - 1) * a; const put = (x, y, z, d, L, W, lift = 0.7) => w.push([[x + j(0.5), y, z + j(0.6)], d, L * (1 + j(0.2)), W * (1 + j(0.22)), lift]);
  // the lowest strokes first, so each course laps over the one under it
  for (const o of [1, -1]) {
    for (const [x, y, z, L, W] of [[2.0, -13.4, 16.4, 6.6, 2.6], [5.8, -11.8, 16.6, 6.4, 2.6], [8.6, -8.0, 17.4, 6.4, 2.4], [3.6, -14.0, 20.4, 7.6, 2.9], [7.4, -11.0, 20.8, 7.4, 2.7], [9.2, -6.4, 20.6, 6.6, 2.5], [2.2, -13.4, 24.0, 7.4, 2.6], [5.6, -11.6, 25.0, 7.6, 2.6], [6.8, -8.6, 26.0, 7.6, 2.5], [5.2, -9.4, 29.0, 6.8, 2.1]]) put(x * o, y, z, [0.2 * o, 0.12, -1], L, W);
    for (const [x, y, z, L, W] of [[8.6, 0.6, 18.6, 6.0, 2.3], [9.4, -3.4, 18.0, 6.2, 2.4], [5.8, 1.6, 22.6, 6.6, 2.6], [8.6, -2.0, 22.0, 7.0, 2.6], [2.4, 1.6, 24.0, 7.0, 2.7], [6.8, -3.4, 25.6, 7.4, 2.6], [3.2, -2.4, 27.6, 7.6, 2.6], [5.0, -5.4, 29.4, 6.8, 2.2]]) put(x * o, y, z, [0.35 * o, 1, -0.7], L, W);
  }
  put(0.4, -14.6, 18.6, [0.06, 0, -1], 7.6, 2.8); put(-0.5, -13.6, 22.6, [-0.05, 0, -1], 7.4, 2.6); put(0.3, -3.4, 29.6, [0, 1, -0.7], 7.4, 2.4); wisps(f, w.filter(([p]) => free(p)), { k: 0.45, flat: 2.0, fine: 0.52, hug: 0.62 });
  f.sub({ lo: f.lo, hi: [13.4, -10.4, 34], d: (x, y, z) => Math.max((open(x, y, z) - 1 + 0.05 * Math.sin(Math.atan2(x, z - 27) * 8)) * 4.6, y + 10.8) }, 0.6);
  for (const [x, z, q] of [[0, 34.0, 1.8], [-1.7, 33.4, 1.4], [1.8, 33.5, 1.45], [0.3, 32.4, 1.2]]) f.add(ell([q, q, q], [x, -13.2 + 0.1 * x * x + (34 - z) * -0.3, z]), 0.5);
  S.surface('mane', f, { tris: 5100, crease: 1.1, ao: 0.32, colour: 1.0, error: 0.05, whole: true, skin: (p) => { const u = ss(20.4, 27.0, p[2]); return [...trunkW(p).map(([n, x]) => [n, x * (1 - u)]), ['head', u]]; }, paint: sky(16, 8, { m: 'mane', hi: 0.76, dark: 0.2, deep: 0.62 }) });
}
/**
 * The tail: a cloud carried behind the haunches, uneven like the rest of it, and a handful of long wisps drawn up out of it, begun and ended at different heights: each lies on the cloud, then bends up and a little outwards to a soft point.
 * None points at the viewer, from any side.
 */
function tail(S, R) {
  const c = [0.6, 16.4, 17.8]; const f = field([-11, 9, 6.4], [12.4, 27, 36], 0.27); f.add(ell([4.6, 3.8, 5.0], c)); f.add(cone([0.2, 12.0, 18.8], c, 2.8, 3.6), 1.8); f.add(ell([3.2, 2.7, 3.4], [1.0, 16.6, 22.4]), 2.4); drifts(f, R, { c, r: [4.8, 3.9, 5.6], n: 22, size: 2.8, buds: 3, k: 0.6 });
  // none begins low on a side: seen from there its round root would be a ring. Azimuth round the cloud (0 behind, 90 to its left), height off its middle, how far it leans out, length, width, lift
  const w = []; for (const [a, z, out, L, W, lift] of [[-104, 1.2, 0.5, 7.4, 2.7, 1.1], [116, 1.6, 0.45, 7.6, 2.8, 1.1], [-56, 2.6, 0.45, 7.2, 2.6, 1.0], [68, 3.0, 0.5, 7.0, 2.6, 1.0], [8, 3.4, 0.25, 8.0, 3.0, 0.4], [-34, 1.6, 0.3, 6.6, 2.4, 0.4], [44, 0.6, 0.4, 6.4, 2.4, 0.5], [165, 3.0, 0.1, 6.4, 2.4, 0.4]]) { const q = a * DEG; const x = Math.sin(q); w.push([[c[0] + 0.12 * z + 5.6 * x, c[1] + 5.2 * Math.cos(q), c[2] + z], [out * Math.sign(x), -0.06, 1], L * (0.94 + 0.12 * R()), W, lift]); }
  wisps(f, w, { k: 0.9, flat: 1.9, fine: 0.52, hug: 0.5 });
  drifts(f, R, { c: [c[0], c[1] + 0.8, c[2] - 0.6], r: [5.4, 4.8, 6.0], n: 26, size: 2.9, buds: 3, k: 0.45, keep: (p) => p[1] > 14.5 && p[2] < 19.6 + 0.5 * p[0] });   // puffs over the lower hind face, higher on its left: strokes alone would part there in two halves
  S.surface('tail', f, { tris: 2200, crease: 1.1, ao: 0.28, colour: 1.0, error: 0.045, whole: true, skin: (p) => { const u = ss(11.4, 14.2, p[1]); const v = ss(20.5, 26.5, p[2]) * u; return [['body', 1 - u], ['tail1', u - v], ['tail2', v]]; }, paint: (p, n, q) => { const v = sky(16, 9, { hi: 0.74, dark: 0.26, deep: 0.55 })(p, n, q); return { m: v.m, s: v.s + 0.2 * ss(20, 27, p[2]) }; } });
}
/** A great wing: long deep-blue pinions, two tiers of paler coverts on either face, a white edge of cloud. */
function wing(S, s, R) {
  const o = sideOf(s); const M = ([x, y, z]) => [x * o, y, z]; const pts = ARM.map(M);
  const skin = (u) => { const a = ss(0.0, 0.16, u); const b = ss(0.34, 0.62, u); return [['chest', 1 - a], [`wing${s}`, a * (1 - b)], [`wing2${s}`, a * b]]; };
  // the hidden side makes do with the first tier
  const cover = (off, tone) => [{ n: 9, from: 0.06, to: 0.96, d0: M([0.5, 0.35, -0.85]), d1: M([0.6, 0.2, 0.7]), L: [4.4, 5.4, 6.0, 6.0, 5.6], W: 1.35, m: 'mid', off, tone }, { n: 8, from: 0.08, to: 0.9, d0: M([0.55, 0.35, -0.75]), d1: M([0.65, 0.2, 0.5]), L: [2.6, 3.2, 3.5, 3.3], W: 1.2, m: 'pale', off: off * 1.75, tone }].slice(0, off > 0 ? 2 : 1);
  cloudWing(S, `wing ${s}`, { pts, N: M([0.3, -1, 0.28]), r: 1.55, R, skin, lumps: 8, seg: 5, rows: [
    { n: 8, from: 0.04, to: 0.5, d0: M([0.4, 0.35, -0.95]), d1: M([0.8, 0.3, -0.5]), L: [6.6, 8.2, 9.2, 9.8], W: 1.4, m: 'deep', off: 0, tone: -0.1 }, { n: 8, from: 0.56, to: 1, d0: M([0.85, 0.3, -0.38]), d1: M([0.52, 0.12, 0.95]), L: [10.0, 10.6, 10.8, 10.2, 8.8], W: 1.45, m: 'deep', off: 0, tone: 0.02 },
    ...cover(0.42, 0.02), ...cover(-0.42, -0.04)] });
}

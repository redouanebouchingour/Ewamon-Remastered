// Vysion (Electric / Ghost, what Ultraze becomes when it wakes): a serene android, half machine, half spirit. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: tall, slender, all in fitted plates of red and green enamel over a dark frame; a smooth helmet, red with a green crown, a golden stone in its brow,
// narrow eyes of white gold, a green chin, a long green horn sweeping up and back from either cheek; two red breastplates over a white-gold diamond in a gold setting,
// green flanks, a green belly in blocks, stripes of gold at the waist, a red V at the hips; red shoulders, green upper arms, red forearms edged with gold, long pale
// claws; green thighs with red plates outside that grow into one, two red knees, and then no feet but a wisp of green and gold that curls to its left and
// thins out in sparks; a cape of gold satin, laid over the shoulders like a stole, thrown wide on either side in long pointed crescents. The back shows a green spine
// between red blades.
// The stance is the game's: facing -Y, afloat on the tip of its tail, hands low and open.
import { DEG, across, add, both, cone, cross, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { clawHand, handAxes, lr, on } from './darkone.mjs';
import { ball } from './ironcarab.mjs';
import { SIDES, chainW, kit, shard, sideOf } from './lib/kit.mjs';
import { patch } from './lib/skin.mjs';
import { groove, keep, lightOn, part } from './ultraze.mjs';

const RAMPS = {
  red: [[0, '#2c0610'], [0.2, '#5c101f'], [0.4, '#93192f'], [0.6, '#bd2b43'], [0.8, '#e25a68'], [1, '#ffb0a8']],
  green: [[0, '#101a0e'], [0.2, '#263a20'], [0.4, '#3f6034'], [0.6, '#5c8346'], [0.8, '#92b26e'], [1, '#d4e4ac']],
  gold: [[0, '#7a3e06'], [0.22, '#bc6c10'], [0.45, '#ee9e26'], [0.65, '#ffc444'], [0.84, '#ffde78'], [1, '#fff2c4']],
  frame: [[0, '#0a0a0c'], [0.5, '#26262a'], [1, '#5a5a60']],
  light: [[0, '#e0902c'], [0.4, '#ffc84a'], [0.7, '#ffec94'], [1, '#fffce8']],
  claw: [[0, '#283c36'], [0.4, '#5e7e70'], [0.7, '#9cbcaa'], [1, '#e8f8ea']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const TAIL = [[0, 0.4, 11.6], [0.5, 0.0, 9.0], [2.8, 0.2, 7.0], [5.8, 0.9, 6.6], [7.6, 1.2, 4.9], [6.6, 0.8, 2.6], [5.2, 0.4, 1.2], [5.8, 0.2, 0.0]]; const REACH = 0.94;
export const TAIL_JOINTS = 5;
const H = placeAt([0, -1.5, 35.0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 1.12); const hp = H.p;
export const J = {
  body: [0, 0.4, 19], chest: [0, 0.4, 23.6], head: [0, -0.4, 31.6], core: [0, -3.5, 27.0], shoulder: lr([6.0, 0.3, 28.6]), elbow: lr([9.8, 1.5, 22.8]), wrist: lr([11.8, -2.0, 17.4]),
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * REACH)), cape: lr([4.2, 2.6, 31.4]), cape2: lr([9.4, 6.8, 23.0]), motes: [5.6, 0.8, 4.6],
};
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit([-o * 0.46, 0.88, 0]); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const t = o * 17 * DEG; return [s, { at: hp([o * 1.04, -2.32, -0.18]), axes: [add(mul(x0, Math.cos(t)), mul(z0, Math.sin(t))), y, add(mul(z0, Math.cos(t)), mul(x0, -Math.sin(t)))] }]; }));
export const HANDS = Object.fromEntries(SIDES.map((s) => [s, handAxes(unit([sideOf(s) * 0.2, -0.5, -0.85]), [sideOf(s) * 0.7, -0.6, 0.3])]));

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS);
  head(S); trunk(S); hips(S); arms(S); cape(S, K);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

/** Enamel over steel: deep in the shade, a soft body colour, one clear light. */
const enamel = (m, tone = 0, lit = (n) => n) => (p, n0, { cav, ridge }) => { const l = lightOn(lit(n0)); return { m, s: 0.42 + tone + 0.22 * l + 0.12 * ss(0.62, 0.8, l) + 0.14 * ss(0.9, 0.95, l) - 0.8 * cav + 0.3 * (ridge - 0.28) }; };
const plate = (S, name, lo, hi, make, m, joint, tris, { tone = 0, h = 0.17, place = null, ...o } = {}) => part(S, name, lo, hi, h, make, { joint, tris: tris * 1.5, place, paint: enamel(m, tone, place ? place.n : undefined), ...o });
const RND = rng(77);
const spineW = (p) => { const k = ss(20.4, 24, p[2]); return [['body', 1 - k], ['chest', k]]; };

function head(S) {
  const W = 'head'; const o1 = { place: H };
  plate(S, 'helmet', [-3.2, -3.6, -3.6], [3.2, 3.6, 3.8], (f) => {
    f.add(ell([2.25, 2.75, 2.55], [0, 0.2, 0.7])); f.add(ell([1.75, 1.5, 2.1], [0, -1.1, -0.9]), 0.7); f.add(ell([1.0, 0.8, 0.8], [0, -1.7, -2.3]), 0.5);
    f.add(both(cone([0.35, -2.5, 0.3], [1.9, -1.55, 0.85], 0.26, 0.24)), 0.3); f.add(cone([0, -2.45, 0.2], [0, -2.72, -0.75], 0.2, 0.26), 0.25);                 // brow, nose
    f.sub(both(ell([0.8, 0.55, 0.36], [1.02, -2.5, -0.18], [unit([0.92, 0.3, 0.26]), unit([-0.3, 0.95, 0]), unit([-0.25, -0.05, 0.96])])), 0.14); f.sub(both(cone([1.9, -1.9, -0.9], [1.25, -2.4, -2.4], 0.14, 0.1)), 0.2);   // sockets, a cut down the cheek
    f.sub(rbox([0.62, 0.3, 0.07], [0, -2.5, -1.55], 0.03), 0.06);                                                                                               // the shut mouth
  }, 'red', W, 1500, { ...o1, h: 0.13, tone: 0.04, paint: (p, n, i) => (p[1] < -1.6 && Math.hypot((Math.abs(p[0]) - 1.04) / 0.8, (p[2] + 0.16 - 0.26 * (Math.abs(p[0]) - 1.04)) / 0.36) < 1.05 ? { m: 'frame', s: 0.05 } : enamel('red', 0.05)(p, n, i)) });
  // the crown, the cheeks and the chin in green
  plate(S, 'crown', [-1.9, -3.2, 0.6], [1.9, 3.4, 4.0], (f) => { f.add(ell([2.36, 2.86, 2.66], [0, 0.2, 0.7])); f.and({ d: (x, y, z) => Math.abs(x) - 0.42 - 0.75 * ss(-2.2, 0.4, y) }, 0.05); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => z - 1.75 - 0.4 * ss(0, 3, y) }, 0.05); }, 'green', W, 260, { ...o1, h: 0.12, tone: 0.02 });
  plate(S, 'chin', [-1.5, -3, -3.6], [1.5, -0.4, -1.4], (f) => { f.add(ell([0.98, 0.86, 0.78], [0, -1.78, -2.4])); f.and({ d: (x, y, z) => z + 1.9 + 0.35 * Math.abs(x) }, 0.05); }, 'green', W, 130, { ...o1, h: 0.12, tone: 0.08 });
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z];
    plate(S, `cheek ${s}`, [Math.min(o * 0.8, o * 3), -2.6, -3.4], [Math.max(o * 0.8, o * 3), 1.6, 1.6], (f) => { f.add(ell([0.62, 1.35, 1.7], X([1.85, -0.3, -0.7]), [unit(X([1, -0.12, 0])), unit(X([0.12, 1, 0.2])), unit([0, -0.2, 1])])); f.add(cone(X([1.7, -0.8, -1.4]), X([1.0, -1.7, -2.5]), 0.5, 0.36), 0.4); }, 'green', W, 170, { ...o1, h: 0.13 });
    // the horn: a leaf of green steel from the cheek, up and back, hollowed on its outer side
    S.sweep(`horn ${s}`, { pts: [[1.9, -1.1, -1.5], [2.7, -0.2, 0.1], [3.5, 1.1, 2.0], [4.1, 2.3, 3.9], [4.0, 3.0, 5.6]].map((p) => hp(X(p))), seg: 12, sides: 10, up: unit([o * 0.8, -0.62, 0.1]), round: 0.5, caps: false, whole: true, ao: 0.3, width: (t) => 1.35 * Math.sin(Math.PI * Math.min(1, 0.16 + 0.88 * t)) ** 0.85 * (1 - 0.5 * ss(0.55, 1, t)) + 0.02, thick: (t, sa) => (sa > 0 ? 0.28 : 0.5) * (1 - 0.8 * t), paint: ({ t, side, top, n }) => ({ m: 'green', s: 0.4 + 0.2 * lightOn(n) + 0.24 * ss(0.6, 0.95, Math.abs(side)) - (top > 0.3 ? 0.16 * ss(0.7, 0.2, Math.abs(side)) : 0) + 0.12 * t }), skin: on(W) });
    // the eye: a blade of white gold; shut it is a line of the same light
    const E = EYES[s]; const f = field([-1.0, -0.4, -0.5], [1.0, 0.4, 0.5], 0.07); f.add(ell([0.86, 0.26, 0.36], [0, 0, -0.04])); f.and({ d: (x, y, z) => z - 0.1 - 0.06 * o * x }, 0.03); S.surface(`eye ${s}`, f, { tris: 130, ao: 0, occludes: false, place: placeAt(E.at, E.axes), skin: on(`eye${s}`), paint: (p) => ({ m: 'light', s: 0.92 - 0.3 * Math.abs(p[0]), glow: 0.4 }) });
    const at = (x, z) => add(E.at, add(mul(E.axes[0], x * o), add(mul(E.axes[1], -0.2 + 0.12 * x * x), mul(E.axes[2], z)))); if (!process.env.LOOK) S.sweep(`shut ${s}`, { pts: [at(-0.72, -0.02), at(-0.2, -0.1), at(0.3, -0.12), at(0.8, -0.08)], seg: 6, sides: 5, up: mul(E.axes[1], -1), width: (t) => 0.1 * (0.4 + 0.6 * Math.sin(Math.PI * t)), thick: 0.06, ao: 0, occludes: false, paint: () => ({ m: 'light', s: 0.4, glow: 0.25 }), skin: on(`shut${s}`) });
  }
  // the stone in its brow
  const g = hp([0, -2.28, 1.35]); const n = unit([0, -0.9, 0.42]); jewel(S, 'brow stone', g, n, 0.62, 0.92, 'head');
}
/** A long eight-sided stone in a gold setting, facing `n`. */
function jewel(S, name, at, n, w, h, joint, glow = 0.42) {
  const Y = across([0, 0, 1], n); const X = cross(Y, n); const M = 8; const v = []; const T = []; const sk = [[joint, 1]]; const rows = [[1.34, -0.12, 0.35], [1.3, 0.1, 0.66], [1.04, 0.16, 0.86]];
  const P = (a, q, d) => { const e = Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)); return add(at, add(add(mul(X, (Math.cos(a) / e) * w * q), mul(Y, (Math.sin(a) / e) * h * q)), mul(n, d * w * 1.4))); };
  rows.forEach(([q, d, s], k) => { for (let j = 0; j < M; j++) { const a = (j / M) * Math.PI * 2; const p = P(a, q, d); v.push({ p, n: unit(add(sub(p, at), mul(n, 0.4 + k))), m: 'gold', s, ao: 0.2, skin: sk }); if (k) { const b = (k - 1) * M; const j2 = (j + 1) % M; T.push(b + j, b + j2, b + M + j2, b + j, b + M + j2, b + M + j); } } });
  const top = add(at, mul(n, 0.55 * w)); for (let j = 0; j < M; j++) { const [a, b] = [j, j + 1].map((q) => P((q / M) * Math.PI * 2, 1.04, 0.14)); const [a1, b1] = [j, j + 1].map((q) => add(P((q / M) * Math.PI * 2, 0.46, 0), mul(n, 0.52 * w))); const o = v.length; const N = unit(add(sub(lerp3(a, b, 0.5), at), mul(n, 1.2 * w))); const s = 0.6 + 0.24 * lightOn(N) + (j % 2 ? 0.08 : -0.04); for (const p of [a, b, b1, a1]) v.push({ p, n: N, m: 'light', s, glow: glow * 0.7, ao: 0, skin: sk }); T.push(o, o + 1, o + 2, o, o + 2, o + 3); const c = v.length; for (const p of [a1, b1, top]) v.push({ p, n, m: 'light', s: 0.96, glow, ao: 0, skin: sk }); T.push(c, c + 1, c + 2); }
  keep(S, name, v, T);
}

function trunk(S) {
  // the dark frame that shows in every joint
  part(S, 'frame', [-7.4, -4.6, 16.8], [7.4, 4.6, 34.4], 0.26, (f) => { f.add(ell([4.0, 2.5, 3.6], [0, 0.4, 27.0])); f.add(ell([2.6, 1.9, 3.6], [0, 0.3, 22.4]), 1.2); f.add(ell([3.0, 2.2, 1.9], [0, 0.4, 19.0]), 1.0); f.add(cone([0, 0.4, 29.6], [0, -0.7, 33.4], 1.35, 1.15), 0.6); f.add(both(cone([3.0, 0.4, 28.6], [6.2, 0.4, 28.6], 1.7, 1.5)), 0.7); }, { joint: (p) => { const q = ss(31, 33, p[2]); return [...spineW(p).map(([j, w]) => [j, w * (1 - q)]), ['head', q]]; }, tris: 1300, paint: (p, n, { cav, ridge }) => (p[2] < 25.4 && p[2] > 18.6 && Math.abs(Math.sin((p[2] - 0.5 * Math.abs(p[0])) * 1.5)) > 0.16 ? enamel('green', -0.06)(p, n, { cav, ridge }) : { m: 'frame', s: 0.5 + 0.16 * n[2] - 0.5 * cav + 0.08 * Math.sin(p[2] * 6) }) });
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const box = (a, b) => [[Math.min(o * a[0], o * b[0]), a[1], a[2]], [Math.max(o * a[0], o * b[0]), b[1], b[2]]]; const B = (x, y, z) => { const u = unit(X(x)); const w = across(X(z), u); return [u, unit(X(y)), w]; };
    // breast, the green plate under it, two ribs, the gold stripe
    { const [lo, hi] = box([-0.2, -4.6, 23], [7, 1, 31]); plate(S, `breast ${s}`, lo, hi, (f) => { f.add(ell([2.85, 1.55, 2.0], X([2.55, -1.55, 27.9]), B([0.94, 0.26, 0.3], [-0.26, 0.97, 0], [-0.3, 0, 0.94]))); f.add(ell([1.3, 1.1, 1.4], X([1.0, -2.0, 26.2])), 0.7); f.and({ d: (x) => 0.16 - o * x }, 0.1); groove(f, X([1.6, 0, 26.4]), unit(X([-0.35, 0, 0.93])), 0.09); }, 'red', 'chest', 420, { tone: 0.03 }); }
    { const [lo, hi] = box([0.6, -4, 21.6], [6.4, 3.4, 28]); plate(S, `flank ${s}`, lo, hi, (f) => { f.add(ell([1.7, 2.3, 1.5], X([3.5, 0.2, 25.6]), B([0.86, 0.1, 0.5], [-0.1, 1, 0], [-0.5, 0, 0.86]))); f.add(ell([1.2, 2.0, 0.8], X([2.9, 0.2, 23.4]), B([0.8, 0.1, 0.6], [-0.1, 1, 0], [-0.6, 0, 0.8])), 0.05); }, 'green', 'chest', 300); }
    { const [lo, hi] = box([0.6, -3.4, 19.6], [5, 3.4, 26]); plate(S, `rib ${s}`, lo, hi, (f) => { f.add(ell([0.8, 1.9, 0.62], X([3.1, 0.1, 24.5]), B([0.8, 0.1, 0.6], [-0.1, 1, 0], [-0.6, 0, 0.8]))); f.add(ell([0.8, 1.85, 0.6], X([2.7, 0.2, 21.9]), B([0.86, 0.1, 0.5], [-0.1, 1, 0], [-0.5, 0, 0.86]))); }, 'red', spineW, 200); }
    { const [lo, hi] = box([0.6, -3.4, 19], [4, 0.6, 26]); plate(S, `stripe ${s}`, lo, hi, (f) => { f.add(cone(X([2.6, -1.0, 24.4]), X([2.15, -1.05, 20.9]), 0.62, 0.42)); }, 'gold', spineW, 90, { tone: 0.08 }); }
    // the blades of its back
    { const [lo, hi] = box([0.2, 0, 22], [6.6, 4.6, 32]); plate(S, `back ${s}`, lo, hi, (f) => { f.add(ell([2.3, 1.2, 2.5], X([2.7, 1.75, 28.2]), B([0.9, -0.3, 0.3], [0.3, 0.95, 0], [-0.3, 0, 0.95]))); f.add(ell([1.6, 1.1, 2.4], X([1.9, 1.6, 24.8]), B([0.96, -0.1, -0.2], [0.1, 1, 0], [0.2, 0, 0.96])), 0.06); }, 'red', spineW, 320); }
    { const [lo, hi] = box([0.2, -1.6, 28.6], [5, 3, 32.6]); plate(S, `trapeze ${s}`, lo, hi, (f) => { f.add(ell([2.1, 1.3, 0.85], X([2.2, 0.6, 30.4]), B([0.9, 0, -0.42], [0, 1, 0], [0.42, 0, 0.9]))); }, 'green', 'chest', 110); }
  }
  // the belly: four rows of blocks, narrower as they go down
  for (const [i, [z, w, h]] of [[24.2, 1.75, 1.06], [22.5, 1.7, 1.02], [20.8, 1.5, 0.98], [19.3, 1.15, 0.9]].entries()) plate(S, `belly ${i}`, [-2.6, -3.2, z - 1.4], [2.6, -0.4, z + 1.4], (f) => { f.add(both(rbox([w * 0.52, 0.66, h * 0.86], [w * 0.53, -1.55 + 0.04 * i, z], 0.34)), 0); f.sub(rbox([0.05, 1, 2], [0, -2.4, z], 0.02), 0.06); }, 'green', spineW, 150, { h: 0.13, tone: 0.04 });
  // the jointed spine
  for (let i = 0; i < 7; i++) { const z = 30.6 - i * 1.75; const y = 2.75 - 0.55 * ss(28, 22, z); plate(S, `spine ${i}`, [-1.3, y - 1.2, z - 1.2], [1.3, y + 1.2, z + 1.2], (f) => f.add(rbox([0.72 - 0.03 * i, 0.52, 0.74], [0, y, z], 0.34)), 'green', spineW, 70, { h: 0.15, tone: 0.06 }); }
  // the red point under the diamond, the diamond itself
  plate(S, 'keel', [-1.8, -4, 23.6], [1.8, -1, 28.4], (f) => f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(Math.abs(y + 2.35) - 0.55 + 0.25 * Math.abs(x), 0.62 * (Math.abs(x) - 0.4 * (z - 24.2)), z - 27.6) }), 'red', 'chest', 130, { h: 0.14, tone: 0.06 });
  jewel(S, 'diamond', add(J.core, [0, 0.35, 0]), unit([0, -1, 0.08]), 1.35, 1.9, 'core', 0.46);
  // the stole: two bands of satin from the diamond over the shoulders
  for (const s of SIDES) { const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; S.sweep(`stole ${s}`, { pts: [[1.15, -3.25, 28.0], [2.2, -2.9, 29.8], [3.4, -1.7, 31.4], [4.2, 0.4, 32.3], [4.1, 2.8, 31.7], [4.0, 4.4, 29.4]].map(X), seg: 13, sides: 8, up: (t) => unit(X([0.35, -1 + 2.1 * t, 0.5 + 0.8 * t])), round: 0.6, whole: true, ao: 0.35, width: (t) => mix(0.55, 1.85, ss(0, 0.7, t)) * (1 - 0.6 * ss(0.8, 1, t)), thick: 0.42, paint: ({ side, top, n }) => ({ m: 'gold', s: 0.5 + 0.16 * lightOn(n) + 0.12 * Math.cos(side * 6) + 0.06 * top }), skin: on('chest') }); }
}

const tailW = (p) => { let u = 0; let m = 1e9; for (let i = 0; i <= 50; i++) { const q = spline(TAIL, i / 50); const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d < m) { m = d; u = i / 50; } } const k = ss(13.6, 11, p[2]); return [['body', 1 - k], ...chainW('tail', TAIL_JOINTS, 'body', u, REACH).map(([j, w]) => [j, w * k])]; };
function hips(S) {
  // the red V, broad, and the bands that run from it over the hips
  plate(S, 'hip plate', [-4.6, -3.2, 14.4], [4.6, 3.6, 21.2], (f) => { f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const a = Math.hypot(x / 3.35, (y - 0.4) / 2.35); const top = 18.4 + 0.5 * Math.abs(x); const low = 16.6 + 0.6 * Math.abs(x) + 0.5 * ss(0, 3, y); return Math.max((Math.abs(a - 1) - 0.1) * 2.4, z - top, low - z) * 0.75; } }); f.warp(f.lo, f.hi, () => 0.08); }, 'red', 'body', 420, { tone: 0.2 });
  // the thighs grow together and run out into the tail
  const f = field([-4.6, -3.6, -1.2], [9.8, 4.2, 19.4], 0.2);
  for (const o of [1, -1]) { f.add(cone([o * 1.65, 0.4, 17.6], [o * 1.15, 0.0, 10.8], 1.85, 1.35), 0.12); f.add(ell([1.5, 1.7, 2.8], [o * 1.85, 0.5, 15.6]), 0.5); }
  const R = (t) => mix(1.9, 0.1, t ** 0.85) + 0.5 * Math.sin(Math.PI * t) * (1 - t); for (let i = 0; i < 22; i++) { const a = i / 22; const b = (i + 1) / 22; f.add(cone(spline(TAIL, a), spline(TAIL, b), Math.max(0.1, R(a)), Math.max(0.1, R(b))), i < 5 ? 1.2 : 0.3); }
  S.surface('legs and tail', f, { tris: 2300, crease: 0.8, ao: 0.4, whole: true, colour: 1.1, error: 0.03, skin: tailW, paint: (p, n, { cav, ridge }) => { const w = Math.sin(p[2] * 1.1 + p[0] * 1.3 + p[1]); const low = ss(10.5, 7.5, p[2]); return { ...enamel('green', 0.02 - 0.12 * low + 0.1 * low * w)(p, n, { cav, ridge }) }; } });
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const lo = [Math.min(o * 0, o * 5), -3.4, 8.4]; const hi = [Math.max(o * 0, o * 5), 3.6, 19.4];
    plate(S, `thigh plate ${s}`, lo, hi, (g) => { g.add(ell([1.0, 1.55, 3.1], X([2.75, 0.4, 15.0]), [unit(X([0.98, 0, -0.16])), [0, 1, 0], unit(X([0.16, 0, 0.98]))])); }, 'red', tailW, 190);
    // the knee: a flat red shield let into the leg, pointed above and below
    const kx = o * 1.42; patch(S, `knee ${s}`, f, [kx - 2, -4, 8.4], [kx + 2, 0, 14.8], (p) => { const x = Math.abs(p[0] - kx - o * 0.06 * (p[2] - 11.4)); const z = p[2] - 11.5; return (x - 0.98 * (1 - (Math.abs(z) / (z > 0 ? 2.6 : 2.2)) ** 1.8)) * 0.8; }, { h: 0.14, th: 0.24, tris: 220, ao: 0.3, skin: tailW, paint: enamel('red', 0.02) });
  }
  // gold and green wisps along the tail, a crown of three where it begins
  const along = (u, side, up) => { const c = spline(TAIL, u); const t = unit(sub(spline(TAIL, Math.min(1, u + 0.02)), spline(TAIL, Math.max(0, u - 0.02)))); const n = across([0, -1, 0.2], t); const b = cross(t, n); const r = R(u); return add(c, add(mul(n, r * up), mul(b, r * side))); };
  for (const [i, [u0, u1, sd, up, w, m]] of [[0.2, 0.86, 1.0, 0.25, 0.42, 'gold'], [0.24, 0.97, -1.0, 0.3, 0.4, 'gold'], [0.3, 0.92, 0.95, -0.4, 0.34, 'gold'], [0.28, 0.8, 0.1, 1.0, 0.34, 'green']].entries()) S.sweep(`wisp ${i}`, { pts: Array.from({ length: 7 }, (_, k) => along(mix(u0, u1, k / 6), sd * (1 + 0.16 * Math.sin(k * 2 + i)), up)), seg: 14, sides: 6, up: [0, -1, 0.3], caps: false, whole: true, ao: 0.2, width: (t) => w * Math.sin(Math.PI * (0.06 + 0.9 * t)) ** 0.7, paint: ({ top }) => ({ m, s: (m === 'gold' ? 0.62 : 0.72) + 0.16 * top, glow: m === 'gold' ? 0.12 : 0 }), skin: tailW });
  for (const [i, [a, b, c, d]] of [[[1.6, -0.6, 9.8], [3.4, -0.8, 10.0], [5.0, -0.6, 9.4], [6.6, -0.4, 10.6]], [[1.4, 1.2, 9.6], [2.8, 1.8, 10.8], [4.4, 2.2, 10.6], [5.4, 2.4, 11.6]]].entries()) S.sweep(`stray ${i}`, { pts: [a, b, c, d], seg: 9, sides: 6, up: [0, 0, 1], caps: false, whole: true, ao: 0.2, width: (t) => 0.5 * (1 - t ** 1.5) + 0.02, paint: ({ top }) => ({ m: 'gold', s: 0.6 + 0.16 * top, glow: 0.1 }), skin: tailW });
  for (const [i, [x, y, z, r]] of [[3.6, -1.6, 4.0, 0.5], [9.2, -0.6, 7.2, 0.55], [8.6, 1.8, 2.2, 0.45], [3.2, 1.4, 2.0, 0.42], [7.8, -1.2, 0.8, 0.36], [10.2, 0.8, 4.4, 0.36], [2.0, -1.0, 5.6, 0.36]].entries()) shard(S, `spark ${i}`, { at: [x, y, z], dir: [0.1 * (i % 3 - 1), 0, 1], L: r * 2, W: r * 0.7, m: 'light', glow: 0.34, skin: on('motes') }, RND);
}

function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const frame = (p, q, out) => { const y = unit(sub(q, p)); const z = across(out, y); return placeAt(p, [mul(cross(y, z), o), y, z]); };
    ball(S, `joint ${s}`, a, 1.6, { m: 'frame', s: 0.4, n: 10, rows: 6, skin: on(`arm${s}`) }); ball(S, `elbow ${s}`, e, 1.12, { m: 'frame', s: 0.5, n: 11, rows: 6, skin: on(`fore${s}`) });
    plate(S, `shoulder ${s}`, [Math.min(o * 4, o * 9.6), -2.8, 24.8], [Math.max(o * 4, o * 9.6), 3.4, 32], (f) => { f.add(ell([2.15, 2.3, 2.35], X([6.7, 0.4, 28.9]))); f.add(cone(X([7.6, 0.9, 28.2]), X([8.5, 1.3, 26.0]), 1.5, 0.8), 0.5); f.sub(ell([1.7, 1.8, 1.7], X([6.2, 0.2, 27.2])), 0.1); f.sub(ell([1.5, 1.5, 1.7], X([5.9, -2.2, 27.5])), 0.12); }, 'red', `arm${s}`, 420, { tone: 0.03 });
    plate(S, `shoulder inlay ${s}`, [Math.min(o * 4, o * 8), -2.8, 25.4], [Math.max(o * 4, o * 8), 1, 30], (f) => f.add(ell([1.25, 1.1, 1.5], X([6.1, -1.0, 27.7]), [unit(X([0.9, 0.2, 0.3])), unit(X([-0.2, 1, 0])), unit(X([-0.3, 0, 0.95]))])), 'green', `arm${s}`, 110, { tone: 0.04 });
    const A = frame(a, e, [0, -1, 0.2]); const La = Math.hypot(...sub(e, a)); plate(S, `upper arm ${s}`, [-2.2, 1, -2.2], [2.2, La, 2.2], (f) => { f.add(ell([1.3, 2.5, 1.4], [-0.1, La * 0.58, 0.1])); }, 'green', `arm${s}`, 200, { place: A, tone: 0.03 }); plate(S, `arm back ${s}`, [-2.4, 1, -2.4], [2.4, La + 0.4, 2.2], (f) => { f.add(ell([0.8, 2.2, 1.0], [1.0, La * 0.66, -0.4])); }, 'red', `arm${s}`, 120, { place: A });
    // the forearm: red outside, green inside, a line of gold between, a gold cuff
    const F = frame(e, w, [o * 0.9, -0.3, 0.3]); const Lf = Math.hypot(...sub(w, e)); plate(S, `forearm ${s}`, [-2.4, -1.6, -2.4], [2.4, Lf + 0.6, 2.8], (f) => { f.add(cone([0, 0.8, 0.35], [0, Lf - 0.5, 0.1], 1.25, 0.95)); f.add(ell([0.9, 1.7, 0.7], [0, 0.2, 0.95]), 0.5); f.and({ d: (x, y, z) => -z - 0.18 }, 0.08); }, 'red', `fore${s}`, 260, { place: F, tone: 0.05 });
    plate(S, `forearm inner ${s}`, [-2.4, 0, -2.4], [2.4, Lf + 0.6, 1.2], (f) => { f.add(cone([0, 0.9, 0], [0, Lf - 0.7, 0.05], 1.2, 0.86)); f.and({ d: (x, y, z) => z + 0.34 }, 0.08); }, 'green', `fore${s}`, 150, { place: F, tone: 0.02 }); for (const q of [1, -1]) S.sweep(`gold line ${s}${q}`, { pts: [[q * 1.08, 1.1, -0.26], [q * 1.12, Lf * 0.5, -0.26], [q * 0.86, Lf - 0.9, -0.24]].map(F.p), seg: 5, sides: 5, up: F.n([q, 0, 0]), whole: true, ao: 0.15, width: () => 0.2, thick: 0.14, paint: ({ top }) => ({ m: 'gold', s: 0.6 + 0.2 * top }), skin: on(`fore${s}`) });
    plate(S, `cuff ${s}`, [-1.8, Lf - 1.4, -1.8], [1.8, Lf + 0.5, 1.8], (f) => f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(Math.hypot(x, z) - 1.02, Math.abs(y - Lf + 0.5) - 0.32) }, 0.1), 'gold', `fore${s}`, 90, { place: F, tone: 0.06 });
    clawHand(S, s, { at: add(w, mul(unit(sub(w, e)), 0.1)), axes: HANDS[s], k: 0.98, m: 'red', tone: 0.5, palm: [1.25, 1.5, 0.75], wrist: 0.85, r: [0.44, 0.42, 0.36], claw: 'claw', long: 2.1, clawS: 0.6, fat: 1.05, tris: 820, h: 0.12, bend: 1.6, fingers: [[[-1.05, 1.8, 0.2], [-1.5, 3.4, 0.2], [-1.6, 4.4, -0.7]], [[-0.35, 2.1, 0.25], [-0.5, 3.9, 0.35], [-0.55, 5.1, -0.6]], [[0.35, 2.1, 0.25], [0.5, 3.9, 0.35], [0.55, 5.0, -0.6]], [[1.0, 1.8, 0.2], [1.5, 3.3, 0.2], [1.65, 4.3, -0.7]], [[1.15, 0.4, -0.3], [2.0, 1.5, -0.9], [2.1, 2.5, -1.7]]] });
  }
}

/** The cape's own lines on the left side, from the spine (0) to the outer edge (1), each from the shoulder down. */
const LINES = [
  [[1.4, 2.8, 31.6], [1.8, 5.0, 27.4], [2.3, 6.4, 21.4], [3.2, 6.6, 15.4], [3.9, 5.8, 10.4]],
  [[3.8, 2.8, 32.0], [6.4, 6.0, 28.4], [8.6, 8.2, 22.0], [9.4, 8.6, 15.0], [8.4, 7.4, 8.4]],
  [[6.0, 1.2, 31.4], [11.2, 3.8, 29.8], [16.2, 6.0, 24.0], [18.0, 6.4, 15.6], [14.0, 5.0, 6.4]],
];
/** How far down each line the cloth reaches: three long points, deep cuts between them. */
const reach = (u) => { const T = [[0.1, 0.8, 0.16], [0.5, 0.92, 0.2], [0.93, 1, 0.24]]; let m = 0.44; for (const [c, h, w] of T) m = Math.max(m, mix(h, 0.44, Math.min(1, Math.abs(u - c) / w) ** 0.72)); return m; };
function cape(S, K) {
  for (const s of SIDES) {
    const o = sideOf(s); const line = (u, t) => { const p = spline(LINES.map((l) => spline(l, t)), u); const fold = 0.62 * Math.sin(u * 17 + 0.6) * ss(0, 0.35, t) * (1 - 0.4 * t); return [p[0], p[1] + fold, p[2] + 0.3 * fold]; };
    K.sheet(`cape ${s}`, { nu: 46, nv: 18, at: (u, v) => { const p = line(u, v * reach(u)); return [o * p[0], p[1], p[2]]; }, thick: () => 0.34, tris: 3300, error: 0.012, colour: 0.7, out: [0, 1, 0.1], rim: 0.04, ao: 0.35, whole: true,
      skin: (p) => { const d = Math.hypot(p[0] - J.cape[s][0], p[1] - J.cape[s][1], p[2] - J.cape[s][2]); const a = ss(0.6, 4, d); const b = ss(8, 15, d); return [['chest', 1 - a], [`cape${s}`, a * (1 - b)], [`cape2${s}`, a * b]]; },
      paint: ({ u, v, back }) => { const t = v * reach(u); const f = Math.sin(u * 17 + 0.6); const edge = Math.max(ss(0.93, 1, v) * ss(0.4, 0.6, t), ss(0.965, 1, u), ss(0.035, 0, u)); return { m: 'gold', s: (back ? 0.62 - 0.16 * f : 0.62 + 0.18 * f) + 0.1 * ss(0.3, 0.9, t) - 0.16 * ss(0.16, 0, t) + 0.05 * Math.sin(u * 41) + (edge > 0.5 ? -0.1 : 0) }; } });
  }
}
export default { build, J, EYES };

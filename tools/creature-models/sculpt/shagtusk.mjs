// Shagtusk (Ice, Tuskling grown up): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a low, heavy, sullen mammoth, all hair: ochre brown locks that hang in overlapping points from the hump to the feet, darker underneath; the back highest over the shoulders with four cones
// of ice along the spine, set in a saddle of snow whose edge runs down in points (and a bare patch in it); more snow caught in ragged bands on both flanks; a heap of snow on the brow, its longest point
// hanging between the eyes; narrow, angry blue eyes under it; a short trunk hanging straight down, ringed; two tusks that leave the cheeks as snowy stumps and end in points of ice; pale blue nails; a stub of a
// tail. No ears show. The stance is the game's: facing -Y on four pillars, the head low before the hump, trunk and tusks clear of one another.
import { add, both, clamp, cone, ell, field, lerp3, rng, sculpture, spline, spline1, ss, unit } from '../src/sculpt.mjs';
import { SIDES, shard, sideOf, skinBy } from './lib/kit.mjs';
import { eyeFrame, glassEye, headFrame, ragged } from './shiveruff.mjs';
import { FEET, RAMPS as CALF, chops, crust, curtain, fourLegs, hang, lashes, layEye, pelt, pillar, trunkOf, trunkSkin } from './tuskling.mjs';

const RAMPS = {
  ...CALF,
  fur: [[0, '#2e1b0c'], [0.22, '#553216'], [0.45, '#7f4e24'], [0.7, '#a26a34'], [0.88, '#b98146'], [1, '#d4a066']],
  snow: [[0, '#3c6e88'], [0.25, '#5e96ae'], [0.5, '#80b8c8'], [0.75, '#a0d0da'], [0.92, '#bce4e8'], [1, '#e2f8f6']],
  ice: [[0, '#125080'], [0.3, '#2f88ba'], [0.55, '#56b2da'], [0.8, '#8cd4ec'], [1, '#d4f6ff']],
  nail: [[0, '#4c6c78'], [0.35, '#7ca4b2'], [0.65, '#a8d0da'], [1, '#dcf6f6']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export { FEET };
export const LEG = fourLegs({ hip: [6.6, -3.6, 15.0], knee: [7.2, -4.0, 8.6], ankle: [7.6, -3.8, 3.2] }, { hip: [6.2, 13.4, 14.0], knee: [6.8, 13.0, 8.4], ankle: [7.0, 14.0, 3.2] }, 0.9);
export const PIVOT = [0, 5, 18];
const H = headFrame({ at: [0, 0, 0] });
const MOUTH = chops({ at: [0, -13.4, 12.9], r: [2.9, 3.4, 2.0], lip: (x) => 13.2 + 0.05 * x * x, roof: 0.8 });
export const TRUNK = trunkOf([[0, -16.2, 20.4], [0, -18.9, 18.4], [0, -20.0, 15.9], [0, -20.2, 13.2], [0.1, -20.6, 10.8], [0.3, -21.9, 9.0]], [3.5, 3.2, 2.85, 2.45, 2.05, 1.85], 4);
const skull = () => {
  const f = field([-13, -23, 9], [13, 1, 36], 0.22);
  f.add(ell([8.6, 8.0, 8.0], [0, -10.0, 23.0])); f.add(ell([6.8, 4.6, 6.0], [0, -13.0, 21.6]), 2.4); f.add(both(ell([4.2, 4.4, 4.8], [5.0, -11.6, 17.4])), 2.2); f.add(ell([3.8, 3.4, 3.2], [0, -15.6, 18.8]), 2.0);
  f.add(both(cone([1.4, -17.0, 24.6], [6.4, -14.6, 26.6], 1.3, 1.5)), 1.0);   // the brow: a heavy bar that climbs outwards
  f.add(TRUNK.root(0.2), 1.6); f.add(both(cone([5.2, -14.6, 17.6], [6.0, -17.4, 16.4], 2.3, 1.9)), 1.2); return f;
};
const HF = skull();
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, 1, sideOf(s), [4.5, 23.0], { sink: 0, flat: 0.3, side: 0.62, tilt: 8 })]));
export const J = { body: [0, 8, 18], chest: [0, -1, 20], head: [0, -5.0, 21], jaw: [0, -10.6, 13.6], tail: [[0.6, 20.4, 19.0], [1.4, 22.8, 16.4]], cap: [0, -11, 29] };

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const trunkW = skinBy([['body', ell([11, 9, 10], [0, 12, 18])], ['chest', ell([11, 8, 11], [0, -2.0, 20])]], 6);
/** A zigzag 0..1 with uneven teeth, for the hems of the snow. */
const jag = (x, seed = 0) => { const i = Math.floor(x); const r = x - i; const p = 0.5 + 0.2 * Math.sin(i * 7.3 + seed); return (0.62 + 0.38 * Math.sin(i * 12.9 + seed)) * (r < p ? r / p : (1 - r) / (1 - p)); };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(2217);
  body(S, R);
  for (const n of FEET) pillar(S, R, n, LEG[n], { r: [3.6, 3.9, 3.9], foot: 4.5, tris: 1150, nails: 3, nailR: 1.15, nailTone: 0.66, tone: 0.56, rows: [[12.4, 10, 4.6, 1.7, 0.3], [9.6, 11, 4.4, 1.6, 0.3], [6.8, 12, 4.2, 1.5, 0.5], [4.4, 12, 3.4, 1.4, 0.7]] });
  head(S, R); face(S); trunkSkin(S, TRUNK, { up: [0, -1, 0.3], tris: 1250, rings: 11, deep: 0.1, tone: 0.66 }); tusks(S, R); tail(S, R);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.003 });
}

/** The trunk's half width and half length at a height: where the rows of hair start. */
const girth = (z) => { const q = Math.sqrt(clamp(1 - ((z - 17.5) / 17.6) ** 2, 0.05, 1)); return [11.0 * q + 0.6, 14.4 * q + 0.8]; };
function body(S, R) {
  const f = field([-16.5, -14.5, 2.5], [16.5, 26, 40], 0.29);
  f.add(ell([10.4, 10.6, 10.0], [0, 10.0, 18.6])); f.add(ell([10.2, 8.4, 10.6], [0, -1.4, 19.6]), 5); f.add(ell([7.8, 8.2, 8.0], [0, 0.6, 26.8]), 4); f.add(both(ell([4.6, 5.4, 6.0], [6.4, -3.4, 15.4])), 2); f.add(both(ell([4.6, 5.6, 6.0], [6.0, 13.0, 15.0])), 2);
  curtain(f, R, { c: [0, 5.0, 0], r: girth, rows: [[32.4, 10, 7.0, 2.3, 0.5], [30.0, 14, 7.0, 2.3, 0.6], [27.2, 18, 7.0, 2.3, 0.7], [24.2, 21, 7.0, 2.2, 0.75], [21.2, 23, 7.0, 2.2, 0.8], [18.2, 25, 7.0, 2.2, 0.8]], k: 0.22, flat: 2.6, fine: 0.5, flow: (p, n) => [n[0] * 0.15, 0.25, -1], hug: 0.72 });
  curtain(f, R, { c: [0, 5.0, 0], r: girth, rows: [[15.4, 26, 7.0, 2.1, 0.8], [12.6, 25, 6.6, 2.0, 0.9]], k: 0.22, flat: 2.4, fine: 0.55, hug: 0.35, a0: 0.1 });
  S.surface('body', f, { tris: 9000, crease: 1.1, ao: 0.55, colour: 1.0, error: 0.05, whole: true, skin: trunkW, paint: pelt(20, 7, { hi: 0.76, deep: 0.78, dark: 0.26 }) });
  // the saddle of snow: down the spine and out over the flanks in points, a bare patch in it on either side
  const wide = (y) => 4.4 + 3.4 * ss(-4, 2, y) + 1.4 * Math.sin(y * 0.5) - 1.4 * ss(9, 19, y);
  crust(S, 'saddle', f, { lo: [-13.5, -8, 19], hi: [13.5, 24, 39], h: 0.27, th: (p) => 0.75 + 0.55 * ss(6, 1, Math.abs(p[0])), tris: 2100, edge: 0.6, skin: trunkW,
    sd: (p) => { const o = p[0] >= 0 ? 1 : -1; const reach = wide(p[1]) + 4.6 * jag((p[1] + 9 + o * 1.3) / 3.3, 2 + o) - 0.6; const down = Math.hypot(p[0], 0.55 * Math.max(0, 33.5 - p[2] - 0.32 * Math.max(0, p[1] - 4))); const hole = 1 - Math.abs(Math.abs(p[0]) - 5.6) / 2.0 - Math.abs(p[1] - (o > 0 ? 6.4 : 3.6)) / 3.2 + 0.4 * Math.sin(p[1] * 2.3) * Math.sin(p[2] * 1.7 + 1); return Math.max((down - reach) * 0.55, -6.2 - p[1], (p[1] + 0.9 * Math.max(0, 27 - p[2]) - 18.4 - 4.4 * jag(p[0] / 2.6 + 9, 1)) * 0.6, hole * 1.4); } });
  // the bands of snow caught on the flanks: a crooked one behind each shoulder, a short one on each haunch
  for (const s of SIDES) for (const [i, [y0, y1, z0, slope, th]] of [[-6.6, 4.6, 16.6, -0.42, 1.7], [11.0, 18.2, 17.4, 0.2, 1.9]].entries()) {
    const o = sideOf(s); crust(S, `band ${s}${i}`, f, { lo: [o > 0 ? 3 : -16, y0 - 1, z0 - 7], hi: [o > 0 ? 16 : -3, y1 + 1, z0 + 8], h: 0.27, th: 0.26, tris: 420, edge: 0.2, skin: trunkW,
      sd: (p) => { const y = p[1] + o * 0.8; const mid = z0 + slope * (y - (y0 + y1) / 2) + 1.7 * jag(y / 2.9 + 20, 3 + i); const w = th * (0.8 + 0.3 * Math.sin(y * 1.3 + i)); return Math.max(mid - w + 1.2 - 3.4 * jag(y / 2.1 + 30, i) - p[2], p[2] - mid - w + 1.8 * jag(y / 2.7 + 11, 2 * i), y0 - p[1], p[1] - y1) * 0.6; } });
  }
  // four cones of ice, the first the tallest, each a little askew
  for (const [i, [y, z, L, W, x]] of [[-1.6, 33.8, 7.0, 2.7, 0.2], [4.2, 33.8, 5.6, 2.4, -0.4], [9.8, 30.8, 5.0, 2.2, 0.5], [15.0, 26.9, 4.4, 1.9, -0.3]].entries()) shard(S, `cone ${i}`, { at: [x, y, z - 1.6], dir: [0.05 * (i % 2 ? 1 : -1), 0.06 + 0.1 * i, 1], out: [0, -1, 0], L: L + 1.6, W, flat: 0.95, n: 7, m: 'ice', tone: 0.12, girdle: 0.3, neck: 0.62, ao: 0.2, glow: 0.12, skin: trunkW }, R);
}

const headW = (p) => { const w = ss(12, 18, p[2] - 0.7 * Math.max(0, p[1] + 9)); const back = p[1] > -10 ? 1 - w : 0; return [['chest', back * 0.6], ['head', 1 - back * 0.6]]; };
function head(S, R) {
  const f = skull(); const g = field(f.lo, f.hi, f.h); g.v.set(f.v);
  // the mane round the face: rows that start at the crown and fall past the cheeks, longest behind them; short points over the brow
  curtain(f, R, { c: [0, -9.6, 0], r: (z) => { const q = Math.sqrt(clamp(1 - ((z - 22) / 10.4) ** 2, 0.08, 1)); return [9.4 * q, 8.4 * q]; }, rows: [[29.4, 13, 6.4, 2.0, 0.5], [26.6, 17, 6.6, 2.0, 0.7], [23.8, 19, 6.6, 2.0, 0.8], [20.8, 20, 6.4, 1.9, 0.9], [17.8, 19, 5.8, 1.8, 0.9]], keep: (p) => p[1] > -13.4 || Math.abs(p[0]) > 7.6, flow: (p, n) => [n[0] * 0.25, 0.2, -1], k: 0.22, flat: 2.5, fine: 0.5, hug: 0.6 });
  for (const o of [1, -1]) for (const [x, z, L, W, dx] of [[1.0, 26.6, 2.4, 1.0, -0.2], [2.7, 26.9, 2.7, 1.1, 0.1], [4.5, 27.2, 2.5, 1.1, 0.3], [6.4, 27.4, 2.7, 1.2, 0.5]]) f.add(hang(g, [x * o, -20, z], [dx * o, -0.15, -1], L, W, { lift: 0.7, flat: 1.8, hug: 0.5, n: 4 }), 0.3);
  for (const s of SIDES) f.add(ell([2.7, 0.5, 2.4], EYES[s].at, EYES[s].axes), 0.6);
  MOUTH.cut(f);
  S.surface('head', f, { tris: 5000, crease: 1.0, ao: 0.5, colour: 1.0, error: 0.045, whole: true, skin: headW, paint: (p, n, q) => (MOUTH.inside(p) ? { m: 'mouth', s: 0.36 } : pelt(18, 11, { hi: 0.76, deep: 0.74, dark: 0.18 })(p, n, q)) });
  MOUTH.build(S, { tone: 0.52, tuft: (j) => { for (const [x, L] of [[0, 3.4], [1.3, 2.6], [-1.2, 2.8]]) j.add(hang(j, [x, -18.0, 11.6], [0.1 * x, 0.1, -1], L, 0.9, { lift: 0.3, flat: 1.6, hug: 0.3 }), 0.3); } });
  // the heap of snow on the brow: a peak, a soft fall to either side, its hem in points, the longest between the eyes
  const hem = (p) => { const a = Math.atan2(p[0], -(p[1] + 10)); const front = ss(1.1, 0.1, Math.abs(a)); return 29.2 - 1.6 * ss(1.0, 2.4, Math.abs(a)) - 2.4 * ragged(a, 11, 1) - 3.4 * front * ss(1.5, 0, Math.abs(p[0] + 0.4)); };
  crust(S, 'cap', f, { lo: [-12, -22, 20], hi: [12, 0, 40], h: 0.24, th: 0.7, tris: 1500, edge: 0.6, sd: (p) => (hem(p) - p[2]) * 0.6, skin: (p) => { const w = 0.6 * ss(29, 34, p[2]); return [['head', 1 - w], ['cap', w]]; }, heap: (q) => { q.add(ell([7.4, 6.4, 3.0], [0, -10.4, 30.2]), 2.4); q.add(ell([4.0, 3.8, 3.0], [-0.2, -11.4, 32.6]), 2.4); q.add(ell([1.7, 1.7, 1.8], [-0.4, -11.6, 34.8]), 1.8); q.add(ell([2.6, 2.6, 1.7], [5.0, -9.4, 30.6]), 1.2); q.add(ell([2.4, 2.4, 1.6], [-4.8, -8.4, 30.8]), 1.2); } });
}

function face(S) {
  const f = skull(); for (const s of SIDES) f.add(ell([2.7, 0.5, 2.4], EYES[s].at, EYES[s].axes), 0.6);
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const v0 = S.M.pos.length / 3;
    glassEye(S, `eye ${s}`, E, o, { r: [2.7, 2.5], depth: 0.35, k: 0.92, joint: `eye${s}`, rim: { m: 'ink', s: 0.1 }, lid: (x) => 0.75 + 0.45 * x, layers: [
      { at: [0, 0], r: [2.7, 2.5], m: 'white', s: 0.86, glow: 0.1 }, { at: [-0.75 * o, -0.15], r: [1.5, 2.1], m: 'blue', s: (x, z) => 0.85 - 0.6 * ss(-1.4, 0.8, z), glow: 0.2 }, { at: [-0.9 * o, 0], r: [0.7, 1.15], m: 'blue', s: 0.02 }, { at: [-0.3 * o, 0.3], r: [0.32, 0.36], m: 'white', s: 1, glow: 0.3 }] });
    layEye(S, v0, E, f, 1.0); lashes(S, s, E, f, 2.1, { th: 0.32, low: -0.1, slope: -0.05 });
  }
}

/** A tusk: a stump of packed snow out of the cheek, then a facetted point of ice, swung forward, down and a little out. */
function tusks(S, R) {
  for (const s of SIDES) {
    const o = sideOf(s); const root = [5.6 * o, -16.2, 17.2]; const elbow = [7.5 * o, -21.6, 14.0]; const pts = [root, lerp3(root, elbow, 0.55), elbow];
    S.sweep(`stump ${s}`, { pts, seg: 8, sides: 12, up: [0, 0, 1], width: (t) => spline1([1.75, 1.65, 1.45], t), whole: true, ao: 0.3, paint: ({ n, t }) => ({ m: 'snow', s: 0.62 + 0.26 * n[2] - 0.12 * o * n[0] - 0.2 * ss(0.7, 1, t) }), skin: only('head') });
    shard(S, `point ${s}`, { at: add(elbow, [-0.3 * o, 0.9, 0.7]), dir: unit([0.22 * o, -0.86, -0.36]), out: [0, 0, 1], L: 8.8, W: 2.35, flat: 0.92, n: 8, m: 'ice', tone: 0.1, girdle: 0.34, neck: 0.7, bend: [0, 0, 0.05], ao: 0.15, glow: 0.12, skin: only('head') }, R);
  }
}

function tail(S, R) {
  const [a, b] = J.tail; const f = field([-3.6, 16, 6], [6.4, 28, 23], 0.22); f.add(cone(a, b, 1.7, 1.4)); f.add(cone(b, [1.8, 23.6, 13.0], 1.4, 1.2), 0.5); const g = field(f.lo, f.hi, f.h); g.v.set(f.v);
  for (let i = 0; i < 9; i++) { const t = i / 9; const q = i * 2.4; f.add(hang(g, add(spline([a, b, [1.8, 23.6, 13.0]], 0.25 + 0.7 * t), [1.4 * Math.sin(q), 1.4 * Math.cos(q), 0]), [0.1 * Math.sin(q), 0.1 * Math.cos(q), -1], 4.2 + R(), 1.1, { lift: 0.4, flat: 1.8, hug: 0.4 }), 0.25); }
  S.surface('tail', f, { tris: 520, crease: 0.9, ao: 0.45, whole: true, skin: (p) => { const w = ss(19.8, 21.8, p[1]); const v = ss(17.6, 15.0, p[2]) * w; return [['body', 1 - w], ['tail1', w - v], ['tail2', v]]; }, paint: pelt(18, 9, { hi: 0.7 }) });
}

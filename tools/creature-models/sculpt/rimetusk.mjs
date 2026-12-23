// Rimetusk (Ice, the last of the mammoths): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a mammoth so old that a glacier has settled on it: hewn blocks of ice piled on the hump, a chiselled one like a crest on the crown, a snowy brow drawn down in a V over pale, cold eyes; snow over
// the back with the brown showing through in patches, chunks of ice frozen into the hair of the flanks, cuffs of snow round the feet; long, dark brown hair to the ground; ragged ears; a long ringed trunk that hangs to its
// knees; and the tusks: each a great ring that sweeps down, out and up and hooks in at the point, ivory on the inside, ice on the outside, a few lumps of ice lying in its bowl.
// The stance is the game's: facing -Y on four pillars, the trunk hanging free between the rings of the tusks.
import { add, both, clamp, cone, cross, dot, ell, field, mul, rng, sculpture, spline, spline1, ss, sub, unit, across } from '../src/sculpt.mjs';
import { SIDES, pushMesh, sideOf, skinBy, snap } from './lib/kit.mjs';
import { eyeFrame, glassEye, headFrame } from './shiveruff.mjs';
import { FEET, RAMPS as CALF, chops, crust, curtain, fourLegs, hang, lashes, layEye, pelt, pillar, roundEar, trunkOf, trunkSkin } from './tuskling.mjs';

const RAMPS = {
  ...CALF,
  fur: [[0, '#1c0f0a'], [0.22, '#3a2116'], [0.45, '#5f3b26'], [0.7, '#825335'], [0.88, '#9c6a48'], [1, '#bd8c66']],
  snow: [[0, '#3a6288'], [0.25, '#5f90b4'], [0.5, '#86b6d0'], [0.75, '#acd4e2'], [0.92, '#caeaee'], [1, '#eefcfa']],
  ice: [[0, '#2a5278'], [0.25, '#4c7ea6'], [0.45, '#74a6c8'], [0.65, '#9ccade'], [0.85, '#cfecf0'], [1, '#f4fffc']],
  ivory: [[0, '#8a6844'], [0.35, '#c09c6c'], [0.65, '#e8cc98'], [0.88, '#f8e4b8'], [1, '#fff4d4']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export { FEET };
export const LEG = fourLegs({ hip: [7.0, -3.0, 15.0], knee: [7.6, -3.4, 8.6], ankle: [8.0, -3.2, 3.2] }, { hip: [6.6, 14.6, 14.4], knee: [7.2, 14.2, 8.4], ankle: [7.4, 15.2, 3.2] }, 0.9);
export const PIVOT = [0, 6, 18];
const H = headFrame({ at: [0, 0, 0] });
const MOUTH = chops({ at: [0, -13.8, 14.4], r: [2.9, 3.4, 2.1], lip: (x) => 14.7 + 0.05 * x * x, roof: 0.8 });
export const TRUNK = trunkOf([[0, -16.6, 22.4], [0, -19.4, 20.0], [0, -20.6, 16.6], [0, -20.5, 13.6], [0, -20.2, 10.8], [0.2, -20.5, 8.4], [0.5, -21.8, 6.6]], [3.5, 3.2, 2.85, 2.5, 2.15, 1.8, 1.6], 5);
const skull = () => {
  const f = field([-13, -23, 10], [13, 2, 37], 0.22);
  f.add(ell([8.4, 7.8, 8.0], [0, -9.6, 25.4])); f.add(ell([6.8, 4.8, 6.0], [0, -12.8, 23.6]), 2.4); f.add(both(ell([4.0, 4.4, 4.8], [4.8, -11.4, 19.4])), 2.2); f.add(ell([3.9, 3.5, 3.3], [0, -15.8, 21.0]), 2.0);
  f.add(both(cone([1.4, -17.0, 26.4], [6.4, -14.4, 28.4], 1.3, 1.5)), 1.0); f.add(TRUNK.root(0.17), 1.6); f.add(both(cone([5.0, -14.0, 20.0], [5.8, -16.8, 18.4], 2.7, 2.35)), 1.2); return f;
};
const HF = skull();
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, 1, sideOf(s), [4.5, 24.6], { sink: 0, flat: 0.3, side: 0.62, tilt: 9 })]));
export const J = { body: [0, 9, 18], chest: [0, -0.5, 20], head: [0, -4.6, 23], jaw: [0, -11.0, 15.2], ear: { L: [6.8, -8.2, 28.6], R: [-6.8, -8.2, 28.6] }, tail: [[-0.6, 22.6, 18.0], [-1.2, 24.6, 15.0]] };

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const trunkW = skinBy([['body', ell([11, 9, 11], [0, 13.6, 18])], ['chest', ell([11, 8, 12], [0, -1.0, 20])]], 6);
const jag = (x, seed = 0) => { const i = Math.floor(x); const r = x - i; const p = 0.5 + 0.2 * Math.sin(i * 7.3 + seed); return (0.62 + 0.38 * Math.sin(i * 12.9 + seed)) * (r < p ? r / p : (1 - r) / (1 - p)); };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(3319);
  body(S, R); glacier(S, R); feet(S, R); head(S, R); face(S); trunkSkin(S, TRUNK, { up: [0, -1, 0.3], tris: 1500, rings: 15, deep: 0.11, tone: 0.7 }); tusks(S, R); tail(S, R);
  for (const s of SIDES) roundEar(S, s, { root: J.ear[s], out: [3.2, 1.2, 3.4], face: [0.45, -1, 0.05], r: [2.9, 4.2], tone: 0.72, innerTone: 0.26, thick: 0.8, tris: 660, locks: (e, L) => { for (const [x, z, d, l, w] of [[-1.9, L - 2.6, [-0.7, 0, -0.8], 1.9, 1.2], [1.9, L - 2.6, [0.7, 0, -0.8], 1.9, 1.2], [0, L + 2.6, [0.12 * sideOf(s), 0, 1], 2.8, 1.8]]) { const a = [x, -0.1, z]; e.add(cone(a, add(a, mul(unit(d), l)), w, 0.2), 0.8); } } });
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.003 });
}

/**
 * A hewn block: the outline `out` (points [x, y] in its own frame) drawn out along `axes[2]` by `h` either way, its upper edge bevelled (`bevel` of its size, `inset` of its width). Every face is one flat tone: light on top, blue down the shaded sides.
 */
export function chunk(S, name, { at, axes, out, h, bevel = 0.3, inset = 0.74, m = 'ice', tone = 0, skin, R, ao = 0.25, glow = 0 }) {
  const [X, Y, Z] = axes; const P = (x, y, z) => add(at, add(add(mul(X, x), mul(Y, y)), mul(Z, z))); const n = out.length; const v = []; const T = []; const mid = P(0, 0, 0);
  const face = (pts, k) => { const c = pts.reduce((a, p) => add(a, p), [0, 0, 0]).map((q) => q / pts.length); let N = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); if (dot(N, sub(c, mid)) < 0) N = mul(N, -1); const s = 0.56 + 0.34 * N[2] - 0.12 * N[0] - 0.05 * N[1] + (R() - 0.5) * 0.12 + tone; const o = v.length; for (const [i, p] of pts.entries()) v.push({ p, n: N, m, s: s + (i < 2 ? -0.05 : 0.05) * k, glow, ao, skin: skin(p) }); for (let i = 1; i + 1 < pts.length; i++) T.push(o, o + i, o + i + 1); };
  const r0 = out.map(([x, y]) => P(x, y, -h)); const r1 = out.map(([x, y]) => P(x, y, h * (1 - 2 * bevel) + (R() - 0.5) * h * 0.12)); const r2 = out.map(([x, y]) => P(x * inset, y * inset, h));
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; face([r0[i], r0[j], r1[j], r1[i]], 1); face([r1[i], r1[j], r2[j], r2[i]], 0.4); } face(r2, 0); pushMesh(S, name, v, T, ao); const M = S.M; M.keep.push([M.idx.length - T.length, M.idx.length]);
}
/** The outline of a rough block: `n` corners, `a` by `b` half wide, each a little off. */
const rough = (R, n, a, b, turn = 0) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2 + turn + (R() - 0.5) * 0.35; const k = 0.88 + 0.24 * R(); return [Math.cos(t) * a * k, Math.sin(t) * b * k]; });
const frame = (up, spin) => { const Z = unit(up); const X0 = across([Math.cos(spin), Math.sin(spin), 0.01], Z); return [X0, cross(Z, X0), Z]; };

const girth = (z) => { const q = Math.sqrt(clamp(1 - ((z - 17.5) / 17.6) ** 2, 0.05, 1)); return [11.4 * q + 0.6, 14.8 * q + 0.8]; };
function body(S, R) {
  const f = field([-17.5, -14.5, 1.5], [17.5, 28, 38], 0.3);
  f.add(ell([10.8, 10.8, 10.4], [0, 11.4, 18.6])); f.add(ell([10.6, 8.6, 11.0], [0, -0.6, 19.6]), 5); f.add(ell([8.4, 8.4, 7.6], [0, 1.8, 26.4]), 4); f.add(both(ell([4.8, 5.6, 6.4], [6.8, -2.8, 15.4])), 2); f.add(both(ell([4.8, 5.8, 6.4], [6.4, 14.2, 15.0])), 2);
  curtain(f, R, { c: [0, 6.2, 0], r: girth, rows: [[31.6, 10, 8.0, 2.2, 0.5], [28.8, 14, 8.2, 2.2, 0.6], [25.8, 18, 8.2, 2.1, 0.75], [22.6, 21, 8.4, 2.1, 0.8], [19.4, 23, 8.4, 2.1, 0.85]], k: 0.2, flat: 2.4, fine: 0.62, jag: 0.36, flow: (p, n) => [n[0] * 0.12, 0.2, -1], hug: 0.7 });
  curtain(f, R, { c: [0, 6.2, 0], r: girth, rows: [[16.0, 25, 8.6, 2.0, 0.9], [12.8, 24, 7.8, 1.9, 1.0]], k: 0.2, flat: 2.2, fine: 0.62, jag: 0.36, hug: 0.32, a0: 0.1 });
  S.surface('body', f, { tris: 7800, crease: 1.1, ao: 0.55, colour: 1.0, error: 0.05, whole: true, skin: trunkW, paint: pelt(20, 5, { hi: 0.8, deep: 0.85, dark: 0.2 }) });
  // snow over the back, brown showing through in patches, its hem in long points
  crust(S, 'saddle', f, { lo: [-14, -4.5, 17], hi: [14, 27, 37.5], h: 0.29, th: (p) => 0.55 + 0.5 * ss(8, 1, Math.abs(p[0])), tris: 2300, edge: 0.5, skin: trunkW,
    sd: (p) => {
      const o = p[0] >= 0 ? 1 : -1; const down = Math.hypot(p[0], 0.6 * Math.max(0, 33 - p[2] - 0.3 * Math.max(0, p[1] - 5))); const reach = 8.4 + 1.2 * Math.sin(p[1] * 0.45 + o) + 5.6 * jag((p[1] + 12 + o * 1.7) / 3.2, 4 + o) - 2.0 * ss(4, -3, p[1]);
      let hole = -9; for (const [x, y, r] of [[5.4, 8.6, 1.9], [-4.4, 5.0, 1.7], [-6.4, 11.4, 2.1], [4.2, 14.6, 1.7], [-2.2, 16.4, 1.5], [7.8, 13.6, 1.5]]) hole = Math.max(hole, 1 - (Math.abs(p[0] - x) + Math.abs(p[1] - y)) / (r * 1.02) + 0.25 * Math.sin(p[1] * 2.3 + x) * Math.sin(p[2] * 1.9));
      return Math.max((down - reach) * 0.52, -3.4 - p[1], (p[1] + 0.8 * Math.max(0, 25 - p[2]) - 23.6 - 5.4 * jag(p[0] / 2.9 + 9, 1)) * 0.6, hole * 1.3);
    } });
  // chunks of ice frozen into the flanks, more on its right as in the art
  for (const [i, [o, y, z, r]] of [[-1, 4.0, 21.0, 1.7], [-1, 0.4, 17.2, 1.1], [-1, 8.8, 14.6, 1.8], [-1, 11.4, 12.6, 1.0], [-1, -2.6, 13.0, 1.6], [-1, 15.4, 20.0, 1.2], [1, 13.0, 16.4, 1.4], [1, 5.6, 19.6, 1.2], [1, 8.2, 12.8, 1.6], [1, -1.4, 15.4, 1.3]].entries()) { const p = snap(f, [o * 13, y, z]); const n = f.grad(...p, 1.4); chunk(S, `chip ${i}`, { at: add(p, mul(n, 0.1)), axes: frame(add(n, [0, -0.1, 0.35]), i * 1.3), out: rough(R, 6, r, r * 1.25), h: r * 0.62, bevel: 0.42, inset: 0.55, tone: 0.06, skin: trunkW, R }); }
}

/** The glacier: hewn blocks heaped on the hump, the great square one on top, smaller ones tumbling down behind. */
function glacier(S, R) {
  const B = [[0.4, -0.6, 35.4, 3.7, 3.4, 4.6, 0.05, -0.1, 0.5], [-3.6, 3.8, 33.0, 3.0, 2.8, 3.4, -0.35, 0.1, 1.1], [3.8, 3.4, 33.0, 3.2, 3.0, 3.3, 0.35, 0.1, 0.2], [0.4, 6.8, 32.6, 3.2, 2.9, 3.0, -0.05, 0.35, 0.8], [4.6, -2.6, 31.6, 2.2, 2.0, 2.4, 0.5, -0.2, 0.4], [-4.8, -1.2, 31.4, 2.4, 2.1, 2.6, -0.5, -0.1, 1.0], [-3.4, 9.6, 30.2, 2.3, 2.1, 2.3, -0.3, 0.5, 0.3], [3.6, 10.6, 29.8, 2.5, 2.2, 2.3, 0.3, 0.5, 0.9], [0.2, 13.6, 28.6, 2.1, 1.9, 2.0, 0.0, 0.6, 0.1], [6.6, 6.2, 29.6, 1.7, 1.6, 1.8, 0.7, 0.2, 0.6], [-6.6, 5.6, 29.2, 1.7, 1.6, 1.8, -0.7, 0.2, 0.6], [-1.6, 17.0, 26.4, 1.5, 1.4, 1.5, -0.2, 0.7, 0.4]];
  for (const [i, [x, y, z, a, b, h, tx, ty, spin]] of B.entries()) chunk(S, `block ${i}`, { at: [x, y, z], axes: frame([tx, ty, 1], spin), out: rough(R, i % 3 === 0 ? 4 : 5, a * 1.12, b * 1.12, Math.PI / 4), h, bevel: 0.2 + 0.06 * (i % 3), inset: 0.72 + 0.06 * (i % 2), tone: 0.02, skin: trunkW, R });
}

/** The feet: pillars in long hair, a cuff of snow round each with points up and down, the toes dark under it. */
function feet(S, R) {
  for (const [i, n] of FEET.entries()) {
    const q = LEG[n]; const f = pillar(S, R, n, q, { r: [3.7, 4.0, 4.0], foot: 4.6, tris: 940, nails: 3, nailR: 1.1, nail: 'fur', nailTone: 0.42, tone: 0.6, rows: [[12.6, 10, 5.4, 1.7, 0.3], [9.8, 11, 5.2, 1.6, 0.5]] });
    const near = skinBy([[`shin${n}`, ell([4, 4, 2], [q.ankle[0], q.ankle[1], 5.6])], [`foot${n}`, ell([4.4, 4.4, 1.6], [q.ankle[0], q.ankle[1] - 0.3, 1.6])]], 2);
    crust(S, `cuff ${n}`, f, { lo: [q.ankle[0] - 6.4, q.ankle[1] - 7, 0], hi: [q.ankle[0] + 6.4, q.ankle[1] + 6.4, 9], h: 0.24, th: 0.34, tris: 380, edge: 0.3, skin: near, sd: (p) => { const a = (Math.atan2(p[0] - q.ankle[0], p[1] - q.ankle[1]) / (Math.PI * 2) + 1) * 7; return Math.max(p[2] - 4.4 - 2.8 * jag(a, i), 3.2 - 3.0 * jag(a + 0.4, i + 3) - p[2]) * 0.7; } });
  }
}

const headW = (p) => { const w = ss(13, 19, p[2] - 0.7 * Math.max(0, p[1] + 9)); const back = p[1] > -10 ? 1 - w : 0; return [['chest', back * 0.6], ['head', 1 - back * 0.6]]; };
function head(S, R) {
  const f = skull(); const g = field(f.lo, f.hi, f.h); g.v.set(f.v);
  curtain(f, R, { c: [0, -9.2, 0], r: (z) => { const q = Math.sqrt(clamp(1 - ((z - 24.4) / 10.6) ** 2, 0.08, 1)); return [9.2 * q, 8.2 * q]; }, rows: [[31.8, 12, 6.6, 1.9, 0.4], [28.8, 16, 7.2, 1.9, 0.6], [25.8, 18, 7.4, 1.9, 0.8], [22.8, 19, 7.4, 1.8, 0.9], [19.8, 18, 6.8, 1.7, 1.0]], keep: (p) => p[1] > -13.0 || Math.abs(p[0]) > 7.4, flow: (p, n) => [n[0] * 0.2, 0.2, -1], k: 0.2, flat: 2.3, fine: 0.6, hug: 0.6 });
  for (const o of [1, -1]) for (const [x, y, z, L, W] of [[6.8, -13.2, 20.6, 4.6, 1.3], [5.8, -14.6, 18.4, 3.8, 1.1], [7.6, -11.6, 19.6, 5.4, 1.5]]) f.add(hang(g, [x * o, y, z], [0.15 * o, 0.05, -1], L * (0.9 + 0.2 * R()), W, { lift: 0.8, flat: 2, hug: 0.4 }), 0.25);
  for (const s of SIDES) f.add(ell([2.5, 0.5, 2.0], EYES[s].at, EYES[s].axes), 0.6);
  MOUTH.cut(f);
  S.surface('head', f, { tris: 4500, crease: 1.0, ao: 0.5, colour: 1.0, error: 0.045, whole: true, skin: headW, paint: (p, n, q) => (MOUTH.inside(p) ? { m: 'mouth', s: 0.34 } : pelt(20, 12, { hi: 0.78, deep: 0.78, dark: 0.14 })(p, n, q)) });
  MOUTH.build(S, { tone: 0.55, tris: 560, tuft: (j) => { for (const [x, L] of [[0, 4.4], [1.4, 3.2], [-1.3, 3.5]]) j.add(hang(j, [x, -18.0, 13.2], [0.1 * x, 0.1, -1], L, 0.9, { lift: 0.3, flat: 1.6, hug: 0.3 }), 0.3); } });
  // the brow of snow: a V over the eyes, its point on the bridge of the trunk
  crust(S, 'brow', f, { lo: [-9.5, -21, 22], hi: [9.5, -7, 35], h: 0.2, th: 0.42, tris: 560, edge: 0.35, skin: only('head'), sd: (p) => { const x = Math.abs(p[0]); const lo = 24.9 + 0.62 * x - 0.02 * x * x; return Math.max(lo + 0.5 * jag(p[0] / 1.7 + 20, 2) - p[2], p[2] - lo - 2.4 * ss(7.2, 4.6, x) - 1.4 * jag(p[0] / 2.1 + 20, 5) - 4 * ss(4.4, 1, x), x - 6.3 - 0.6 * jag(p[2] / 1.4, 1)) * 0.75; } });
  // the crest: one hewn block set on the crown, its point down the brow, a smaller one either side behind it
  const Z = unit([0, -0.9, 0.42]); const X = [1, 0, 0]; const Y = cross(Z, X);
  chunk(S, 'crest', { at: [0, -12.4, 33.0], axes: [X, Y, Z], out: [[0.2, -5.6], [3.6, -1.2], [4.0, 2.6], [0.6, 4.6], [-3.6, 3.0], [-3.8, -1.0]], h: 3.4, bevel: 0.24, inset: 0.62, tone: 0.08, skin: only('head'), R });
  chunk(S, 'crest 2', { at: [3.8, -8.6, 33.2], axes: frame([0.5, -0.1, 1], 0.4), out: rough(R, 5, 2.1, 1.9), h: 2.4, skin: only('head'), R }); chunk(S, 'crest 3', { at: [-3.6, -8.0, 33.0], axes: frame([-0.45, 0.1, 1], 1.4), out: rough(R, 5, 2.3, 2.0), h: 2.2, skin: only('head'), R });
}

function face(S) {
  const f = skull(); for (const s of SIDES) f.add(ell([2.5, 0.5, 2.0], EYES[s].at, EYES[s].axes), 0.6);
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const v0 = S.M.pos.length / 3;
    glassEye(S, `eye ${s}`, E, o, { r: [2.6, 2.1], depth: 0.35, k: 0.9, joint: `eye${s}`, rim: { m: 'ink', s: 0.1 }, lid: (x) => 0.5 + 0.42 * x, layers: [
      { at: [0, 0], r: [2.6, 2.1], m: 'blue', s: (x, z) => 0.92 - 0.42 * ss(-0.4, -1.6, z), glow: 0.4 }, { at: [-0.35 * o, -0.1], r: [1.25, 1.5], m: 'white', s: 0.95, glow: 0.35 }, { at: [-0.55 * o, -0.1], r: [0.34, 0.85], m: 'blue', s: 0.12 }] });
    layEye(S, v0, E, f, 1.0); lashes(S, s, E, f, 2.1, { th: 0.32, low: -0.1, slope: -0.05 });
  }
}

/** The tusks: a ring each, ivory inside, ice outside with a wandering edge, and lumps of ice lying in the bowl. */
const TUSK = [[5.4, -14.6, 19.8], [6.0, -17.4, 16.8], [8.2, -19.8, 13.0], [12.2, -20.8, 11.8], [15.8, -20.2, 14.4], [17.2, -19.0, 18.4], [15.8, -18.0, 21.8], [13.2, -18.0, 22.6], [11.6, -18.8, 21.0], [12.0, -19.4, 19.5]];
function tusks(S, R) {
  const r = [2.0, 2.15, 2.25, 2.2, 2.0, 1.8, 1.5, 1.15, 0.75, 0.06]; const c = [11.6, -18.9, 17.2];
  for (const s of SIDES) {
    const o = sideOf(s); const M = (p) => [p[0] * o, p[1], p[2]]; const pts = TUSK.map(M); const C = M(c);
    S.sweep(`tusk ${s}`, { pts, seg: 38, sides: 14, whole: true, ao: 0.3, up: (t, tan) => across(sub(spline(pts, t), C), tan), width: (t) => spline1(r, t), thick: (t) => spline1(r, t), bump: (t, a) => (Math.sin(a) > 0 ? 0.07 + 0.07 * Math.sin(t * 40 + 2 * Math.sin(a * 2)) * ss(0.02, 0.2, t) : 0),
      paint: ({ t, top, side: x, n }) => (top > -0.1 + 0.32 * Math.sin(t * 23) * ss(0, 0.1, t) - 0.9 * ss(0.62, 0.85, t) && t > 0.05 ? { m: 'snow', s: 0.62 + 0.3 * n[2] - 0.12 * o * n[0] + 0.08 * Math.sin(t * 31 + 3 * x) } : { m: 'ivory', s: 0.74 + 0.14 * n[2] - 0.16 * Math.abs(x) ** 3 }), skin: only('head') });
    for (const [i, [t, a, k]] of [[0.24, 0.3, 1.25], [0.34, -0.4, 0.85], [0.42, 0.5, 0.95]].entries()) { const p = spline(pts, t); const inn = unit(sub(C, p)); const side = [0, a, 0]; chunk(S, `lump ${s}${i}`, { at: add(add(p, mul(inn, spline1(r, t) + k * 0.35)), side), axes: frame(add(inn, [0.2 * o, 0, 0.4]), i + 0.5), out: rough(R, 5, k, k), h: k * 0.8, bevel: 0.34, inset: 0.6, tone: 0.06, skin: only('head'), R }); }
  }
}

function tail(S, R) {
  const [a, b] = J.tail; const c = [-1.6, 25.2, 11.4]; const f = field([-6.4, 18, 4.5], [4, 29, 22], 0.22); f.add(cone(a, b, 1.7, 1.4)); f.add(cone(b, c, 1.4, 1.2), 0.5); const g = field(f.lo, f.hi, f.h); g.v.set(f.v);
  for (let i = 0; i < 9; i++) { const q = i * 2.4; f.add(hang(g, add(spline([a, b, c], 0.25 + 0.08 * i), [1.4 * Math.sin(q), 1.4 * Math.cos(q), 0]), [0.1 * Math.sin(q), 0.1 * Math.cos(q), -1], 4.6 + R(), 1.1, { lift: 0.4, flat: 1.8, hug: 0.4 }), 0.25); }
  S.surface('tail', f, { tris: 480, crease: 0.9, ao: 0.45, whole: true, skin: (p) => { const w = ss(22.0, 24.0, p[1]); const v = ss(16.4, 13.6, p[2]) * w; return [['body', 1 - w], ['tail1', w - v], ['tail2', v]]; }, paint: pelt(18, 8, { hi: 0.72 }) });
}

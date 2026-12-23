// Yahit (Fighting, the first of Yaschamp's line): a grub, a gentleman, a boxer, in that order. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: one wide, pinkish brown lump for head and trunk, folded across the front like a sulking lower lip, a few wrinkles on its back; it stands on
// a grub's tail of grey-beige folds that taper to a stump; a small, sharp right eye, a heavy-lidded left one behind a gold monocle with a gold drop under it and a
// black cord to the side; a black top hat, wider at the top, with a dark red band; short, bent arms in two enormous red boxing gloves with white laces crossed
// on the cuffs.
// The stance is the game's: facing -Y, upright on its tail, gloves up on both sides.
//
// `mitt` is the glove of the whole line (Yaschamp and Yasprime import it).
import { DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { lashes, mouthDisc, snapTo } from './grubolt.mjs';
import { SIDES, decal, sideOf, skinBy, snap } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';

const RAMPS = {
  skin: [[0, '#2c1814'], [0.2, '#583a30'], [0.4, '#86604e'], [0.58, '#ac8070'], [0.76, '#cba08c'], [0.9, '#e4c0aa'], [1, '#f6dcca']],
  tail: [[0, '#2c2014'], [0.2, '#58462c'], [0.4, '#887452'], [0.6, '#b09a74'], [0.8, '#d0bc96'], [1, '#ecdcba']],
  red: [[0, '#38060a'], [0.2, '#78101a'], [0.42, '#b81e24'], [0.62, '#e23634'], [0.82, '#f65a4e'], [1, '#ffa494']],
  hat: [[0, '#05070a'], [0.25, '#12161c'], [0.5, '#22282e'], [0.75, '#3a4248'], [1, '#7c868c']],
  band: [[0, '#2e0c10'], [0.5, '#742a30'], [1, '#b05a58']],
  gold: [[0, '#4c2808'], [0.35, '#a0661a'], [0.65, '#dca03c'], [1, '#ffe09a']],
  white: [[0, '#8c8c80'], [0.5, '#dcdccc'], [1, '#ffffff']],
  iris: [[0, '#141a18'], [0.5, '#4c5c54'], [1, '#8ea89a']],
  ink: [[0, '#060406'], [1, '#322a28']],
  mouth: [[0, '#2c0c0e'], [0.5, '#8c3836'], [1, '#e8948a']],
};
const LIGHT = unit([-0.45, -0.5, 0.75]);

// ---- the glove of this line -------------------------------------------------------------------------------------------

/**
 * A boxing glove in its own frame: x across it, y on from the wrist (at the origin), z the back of the hand. A padded mitt whose fingers fold under, the thumb laid along
 * the side `th` (1 or -1), a laced cuff. `k` its size, `ramps` { red, lace, line }, `cuff` false leaves the cuff off.
 */
export function mitt(S, name, { place: P, k = 1, th = 1, joint, tris = 1500, red = 'red', lace = 'white', line = 'red', laces = true, cuff = true, tone = 0, light = LIGHT }) {
  const v = (a, b, c) => [a * k, b * k, c * k]; const skin = () => [[joint, 1]];
  const f = field(v(-7, -4.4, -6.4), v(7, 11.8, 6.2), 0.24 * k);
  f.add(ell(v(4.7, 4.9, 4.2), v(0, 5.6, 0.5))); f.add(ell(v(4.4, 3.6, 4.0), v(0, 3.0, 0)), 1.6 * k); f.add(ell(v(4.2, 3.1, 2.7), v(0, 6.6, -2.4)), 0.35 * k);   // the back, the wrist, the fingers rolled under
  f.add(cone(v(th * 3.4, 1.6, -1.6), v(th * 4.6, 4.8, -2.8), 1.75 * k, 1.75 * k), 0.4 * k); f.add(ell(v(1.7, 2.1, 1.7), v(th * 4.0, 6.2, -3.4)), 0.7 * k);           // the thumb
  if (cuff) { f.add(cone(v(0, -2.8, 0), v(0, 0.8, 0), 3.2 * k, 3.1 * k), 0.5 * k); f.add({ lo: v(-4.6, -3.8, -4.6), hi: v(4.6, -1.6, 4.6), d: (a, b, c) => Math.hypot(Math.hypot(a, c) - 3.15 * k, b + 2.8 * k) - 0.5 * k }, 0.12 * k); f.and({ d: (a, b) => -3.4 * k - b }, 0.2 * k); }
  S.surface(name, f, {
    tris, place: P, crease: 1.0 * k, ao: 0.38, error: 0.02, colour: 1.2, whole: true, skin,
    paint: (p, n, { cav, ridge }) => { const l = dot(P.n(n), light); const hem = cuff && p[1] < -2.1 * k; return { m: red, s: 0.46 + tone + 0.28 * l + 0.2 * ss(0.9, 0.97, l) - 0.75 * cav + 0.12 * (ridge - 0.25) + (hem ? 0.12 : 0) }; },
  });
  const sew = (nm, pts, w, m, s, lift = 0.1) => decal(S, `${name} ${nm}`, f, { pts: pts.map((q) => snap(f, v(...q))), w: w * k, seg: 26, across: 1, m, s, lift: lift * k, ao: 0, place: P, skin });
  sew('seam', [[-4.5, 1.0, 1.4], [-4.7, 3.6, 1.7], [-4.3, 6.6, 1.9], [-2.6, 9.2, 1.9], [0, 10.3, 1.9], [2.6, 9.2, 1.9], [4.3, 6.6, 1.9], [4.7, 3.6, 1.7], [4.5, 1.0, 1.4]], 0.13, line, 0.04); sew('seam cuff', [[-3.6, 0.2, 1.6], [-1.6, 0.0, 3.6], [1.6, 0.0, 3.6], [3.6, 0.2, 1.6]], 0.13, line, 0.04);
  if (!laces || !cuff) return f;
  // laces: two crosses over the back of the cuff
  for (const [i, b] of [-2.3, -0.7].entries()) for (const q of [1, -1]) S.sweep(`${name} lace ${i}${q}`, { pts: [[-1.9 * q, b - 0.5, 3], [0, b + 0.2, 3.4], [1.9 * q, b + 0.9, 3]].map((e) => { const c = snap(f, v(...e)); return P.p(add(c, mul(f.grad(...c), (0.12 + 0.06 * (q + 1)) * k))); }), seg: 5, sides: 5, up: P.n([0, 0, 1]), width: () => 0.26 * k, thick: 0.2 * k, ao: 0.1, paint: ({ top }) => ({ m: lace, s: 0.8 + 0.15 * top }), skin });
  return f;
}
/** A thing turned on a lathe: d(r, z) in its own frame. */
export const turned = (R, z0, z1, d) => ({ lo: [-R, -R, z0], hi: [R, R, z1], d: (x, y, z) => d(Math.hypot(x, y), z, x, y) });

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const MASS = [
  [ell([9.4, 7.8, 5.6], [0, 0.2, 19.6]), 0], [ell([7.9, 7.0, 5.4], [0, 0.3, 25.0]), 3.0], [ell([6.4, 3.4, 2.7], [0, -5.0, 18.6]), 2.2],                           // the lump, the brow, the sulking lower lip
  [ell([2.5, 1.9, 2.1], [-3.2, -5.4, 24.9]), 1.0], [ell([2.5, 1.9, 2.1], [3.2, -5.4, 24.9]), 1.0],
];
const face = skinOf(MASS);
export const EYES = { L: eyeOn(face.front(3.3, 24.7, -0.1, -20), 1, -4, 0.35), R: eyeOn(face.front(-3.3, 24.9, -0.1, -20), -1, 10, 0.35) };
const ER = { L: [1.95, 1.95], R: [1.75, 1.85] };
export const MOUTH = eyeOn(face.front(0.2, 20.6, 0.1, -20), 1, 0, 0.6);
const lr = (p, q = p) => ({ L: p, R: [-q[0], q[1], q[2]] });
export const J = {
  spine: [[0, 0.4, 3.6], [0, 0.3, 9.4]], head: [0, 0.3, 15.2], hat: [0, 0.4, 28.6], eye: { L: EYES.L.at, R: EYES.R.at }, mouth: MOUTH.at,
  shoulder: lr([7.6, -1.2, 18.8]), elbow: lr([12.6, -2.6, 13.8], [12.4, -2.4, 13.2]), wrist: lr([14.8, -4.0, 18.4], [15.0, -4.4, 17.4]),
};
const HOLD = { L: unit([0.28, -0.2, 1]), R: unit([-0.34, -0.25, 1]) };   // where the knuckles point
const one = (j) => () => [[j, 1]];
const bodyW = skinBy([['root', ell([4, 4, 2.4], [0, 0.4, 1.6])], ['spine1', ell([5.4, 5, 2.6], [0, 0.4, 6.4])], ['spine2', ell([6.4, 5.8, 2.6], [0, 0.4, 12.0])], ['head', ell([8.6, 7, 6.6], [0, 0.2, 21.4])]], 3.0);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); const f = lump(S); eyes(S, f); monocle(S, f); hat(S); for (const s of SIDES) arm(S, s);
  return S.finish({ aoGain: 0.58, lift: 0.12, cull: 0.003 });
}

/** The tail: folds of thick skin, each hanging over the next in its own uneven line, down to a stump. */
function body(S) {
  const f = field([-9, -8.4, -0.4], [9, 8.8, 17.4], 0.2); const F = [[1.7, 4.4, 2.6, 0.5], [5.0, 5.4, 2.7, -0.6], [8.6, 6.3, 2.8, 0.45], [12.4, 7.1, 3.0, -0.3], [15.6, 7.2, 2.4, 0.2]];
  F.forEach(([z, r, h, lean], i) => { const t = lean * 0.12; f.add(ell([r, r * 0.93, h], [lean * 0.4, 0.4, z], [unit([1, 0, t]), [0, 1, 0], unit([-t, 0, 1])]), i ? 0.35 : 0); });
  // each fold laps over the one below; smaller creases run slantwise across it
  f.warp(f.lo, f.hi, (x, y, z) => { const a = Math.atan2(x, -y); let g = 0; F.forEach(([zc, , h], i) => { const lip = zc - h * 0.62 + 0.35 * Math.sin(a * 2 + i * 2.1) + 0.2 * Math.sin(a * 5 + i); g += 0.34 * Math.exp(-(((z - lip - 0.45) / 0.55) ** 2)) - 0.3 * Math.exp(-(((z - lip + 0.35) / 0.32) ** 2)); }); return g - 0.12 * Math.max(0, Math.sin(z * 2.4 + 1.8 * Math.sin(a * 1.5 + 1) + a * 1.2)) ** 6; });
  f.sub(rbox([12, 12, 3], [0, 0, -3], 0.05), 0.4);
  S.surface('tail', f, { tris: 2600, crease: 0.8, ao: 0.45, colour: 0.9, error: 0.03, whole: true, skin: bodyW, paint: (p, n, { cav, ridge }) => ({ m: 'tail', s: 0.52 + 0.26 * dot(n, LIGHT) - 0.8 * cav + 0.35 * (ridge - 0.25) + 0.05 * Math.sin(p[2] * 2.4 + 1.8 * Math.sin(Math.atan2(p[0], -p[1]) * 1.5 + 1)) }) });
}

function lump(S) {
  const f = field([-11, -11, 12.4], [11, 9.4, 32], 0.2); for (const [q, k] of MASS) f.add(q, k);
  f.add(both(ell([2.6, 2.4, 2.6], [7.4, -1.0, 18.8])), 1.6);                                            // the roots of the arms
  f.add(cone([-5.0, -6.3, 26.5], [-1.5, -7.2, 26.2], 0.62, 0.72), 0.7); f.add(cone([1.4, -7.1, 26.9], [5.2, -5.9, 27.4], 0.7, 0.55), 0.8);   // brows, the left one raised
  f.add(ell([1.25, 1.2, 0.95], [0, -7.6, 23.6]), 0.9);                                                   // hardly a nose
  // the long fold across the front: the upper half hangs over the sulking lip
  const lip = (x) => 20.7 + 0.25 * x * 0.3 - 0.035 * (x + 1) ** 2; f.warp([-9, -11, 15], [9, -1, 24], (x, y, z) => { const e = z - lip(x); return ss(7.4, 5.6, Math.abs(x)) * (0.45 * Math.exp(-(((e - 0.6) / 0.6) ** 2)) - 0.62 * Math.exp(-((e / 0.3) ** 2))); });
  // wrinkles: under the lip, at the arms, across the back
  const cut = (pts, r = 0.2) => { const n = pts.length * 4; const q = Array.from({ length: n + 1 }, (_, i) => snap(f, spline(pts, i / n), 0.06)); for (let i = 0; i < n; i++) { const w = (t) => r * (0.25 + 0.75 * Math.sin(Math.PI * t)); f.sub(cone(q[i], q[i + 1], w(i / n), w((i + 1) / n)), 0.5); } };
  cut([[-5.2, -5.6, 16.0], [-2.0, -7.4, 15.6], [2.4, -7.4, 15.5], [5.4, -5.4, 16.2]], 0.14); cut([[6.6, -4.6, 22.4], [7.8, -3.2, 20.6]]); cut([[-6.6, -4.6, 22.6], [-7.8, -3.0, 21.0]]);
  cut([[-3.0, 7.2, 23.4], [-4.4, 7.0, 21.4], [-3.8, 7.6, 19.0], [-1.0, 7.8, 17.4], [1.2, 7.8, 17.2]]); cut([[3.4, 6.6, 21.6], [5.2, 6.0, 20.0], [6.6, 5.6, 17.6], [6.8, 5, 15.8]]); cut([[1.0, 7, 26.6], [3.4, 6.6, 26.0], [5.4, 5.4, 24.4]], 0.15); cut([[-5.6, 5, 26.0], [-7.2, 4, 24.0], [-7.8, 3, 21.6]], 0.15);
  S.surface('lump', f, { tris: 3800, crease: 0.9, ao: 0.32, colour: 1.0, error: 0.02, whole: true, skin: bodyW, paint: (p, n, { cav, ridge }) => { const mott = Math.sin(p[0] * 0.9 + 1.3 * Math.sin(p[2] * 0.8)) * Math.sin(p[2] * 1.1 + p[1] * 0.7); return { m: 'skin', s: 0.6 + 0.26 * dot(n, LIGHT) - 0.8 * cav + 0.25 * (ridge - 0.25) - 0.05 * ss(0.4, 0.9, mott) - 0.1 * ss(16.4, 14, p[2]) }; } });
  return f;
}

function eyes(S, f) {
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const [a, b] = ER[s]; const lid = s === 'L' ? (x) => 0.72 - 0.05 * x : (x) => 0.85 + 0.34 * x;   // the left one heavy, the right one sharp
    glassEye(S, `eye ${s}`, E, o, { r: ER[s], depth: 0.62, k: 0.9, rim: { m: 'ink', s: 0.05 }, lid, joint: `eye${s}`, layers: [
      { m: 'white', s: (x, z) => 0.92 - 0.3 * ss(0, 1, z), at: [0, 0], r: [a * 0.9, b * 0.9] }, { m: 'iris', s: 0.32, at: [0.12, -0.05], r: [a * 0.56, b * 0.6] }, { m: 'iris', s: (x, z) => 0.6 + 0.4 * ss(0, -0.9, z), at: [0.12, -0.05], r: [a * 0.46, b * 0.5] }, { m: 'ink', s: 0.02, at: [0.12, -0.02], r: [a * 0.25, b * 0.29] }, { m: 'white', s: 1, glow: 0.3, at: [-0.26, 0.28], r: [0.34, 0.32] },
    ] });
    lashes(S, f, { ...E, s }, ER[s], { w: 0.34 });
  }
  if (process.env.LOOK) return;
  // the open mouth takes the whole fold, bent round the lump point by point
  const from = S.M.pos.length; mouthDisc(S, MOUTH, [4.6, 1.5]); const y = MOUTH.axes[1];
  for (let i = from; i < S.M.pos.length; i += 3) { const p = [S.M.pos[i], S.M.pos[i + 1], S.M.pos[i + 2]]; const d = dot(sub(p, MOUTH.at), y); const q = add(snapTo(f, add(p, mul(y, -d - 3)), y), mul(y, 0.5 * d - 0.12)); S.M.pos[i] = q[0]; S.M.pos[i + 1] = q[1]; S.M.pos[i + 2] = q[2]; }
}

/** A gold ring in the folds round the left eye, a drop under it, and the cord. */
function monocle(S, f) {
  const E = EYES.L; const P = placeAt(add(E.at, mul(E.axes[1], -0.55)), E.axes); const skin = one('head');
  const ring = Array.from({ length: 19 }, (_, i) => { const a = ((i - 1) / 16) * Math.PI * 2; return P.p([Math.cos(a) * 2.6, 0.012 * (Math.cos(a) * 2.6) ** 2, Math.sin(a) * 2.6]); });
  S.sweep('monocle', { pts: ring, seg: 40, sides: 7, caps: false, whole: true, up: () => mul(E.axes[1], -1), width: () => 0.34, thick: 0.42, ao: 0.15, paint: ({ top, n }) => ({ m: 'gold', s: 0.55 + 0.2 * top + 0.25 * dot(n, LIGHT) }), skin });
  S.sweep('drop', { pts: [P.p([0.1, 0, -2.6]), P.p([0.1, -0.1, -3.2]), P.p([0.1, 0, -3.9])], seg: 6, sides: 8, up: mul(E.axes[1], -1), width: (t) => 0.62 * Math.sin(Math.PI * mix(0.12, 0.95, t)) ** 0.7, thick: (t) => 0.4 * Math.sin(Math.PI * mix(0.12, 0.95, t)) ** 0.7, ao: 0.1, paint: ({ n }) => ({ m: 'gold', s: 0.55 + 0.3 * dot(n, LIGHT) }), skin });
  const c = [P.p([2.6, 0.1, -0.4]), add(snap(f, P.p([4.0, 0.6, -2.0])), [0.35, -0.3, 0]), add(snap(f, [7.4, -4.4, 21.6]), [0.3, -0.35, 0]), add(snap(f, [8.6, -2.6, 22.2]), [0.1, -0.1, 0])];
  S.sweep('cord', { pts: c, seg: 14, sides: 5, up: [0, -1, 0], width: () => 0.17, ao: 0.1, paint: ({ top }) => ({ m: 'ink', s: 0.3 + 0.3 * top }), skin });
}

/** The top hat, tipped back a little: a brim curled at the sides, a crown that widens to a flat lid, a dark red band. */
function hat(S) {
  const t = -6 * DEG; const P = placeAt([0, 0.3, 28.6], [[1, 0, 0], [0, Math.cos(t), Math.sin(t)], [0, -Math.sin(t), Math.cos(t)]]); const R = (z) => mix(4.7, 5.3, ss(3, 9, z)); const skin = one('hat');
  const f = field([-8, -8, -1.6], [8, 8, 12.6], 0.21);
  f.add(turned(7.2, -1.2, 2.2, (r, z, x, y) => Math.max(r - 6.7, Math.abs(z - 0.014 * x * x + 0.006 * y * y) - 0.36 - 0.12 * ss(5.6, 6.6, r)) * 0.9)); f.add(turned(5.8, 0, 11.6, (r, z) => Math.max(r - R(z), Math.abs(z - 5.5) - 5.6) * 0.96), 0.4); f.add(turned(6.6, 7.8, 11.4, (r, z) => Math.max(r - 5.95, Math.abs(z - 9.7) - 1.35) * 0.95), 0.35); f.sub(ell([4.7, 4.7, 0.5], [0, 0, 11.3]), 0.25);
  S.surface('hat', f, { tris: 1500, place: P, crease: 0.7, ao: 0.36, error: 0.02, colour: 0.9, whole: true, skin, paint: (p, n, { cav, ridge }) => ({ m: 'hat', s: 0.5 + 0.28 * dot(P.n(n), LIGHT) - 0.5 * cav + 0.35 * (ridge - 0.25) + 0.14 * ss(0.95, 1, dot(unit([n[0], n[1], 0]), unit([-0.6, -0.8, 0]))) }) });
  const b = field([-6.2, -6.2, 0.2], [6.2, 6.2, 4.4], 0.18); b.add(turned(5.8, 0.5, 4, (r, z) => Math.max(Math.abs(r - R(z) - 0.04) - 0.3, Math.abs(z - 2.0) - 1.25) * 0.95));
  S.surface('hatband', b, { tris: 520, place: P, ao: 0.3, error: 0.02, whole: true, skin, paint: (p, n) => ({ m: 'band', s: 0.5 + 0.34 * dot(P.n(n), LIGHT) }) });
}

function arm(S, s) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const lo = [0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 3.4); const hi = [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 3.4);
  const f = field(lo, hi, 0.18); f.add(cone(lerp3(a, e, 0.1), e, 2.5, 2.1)); f.add(ell([2.2, 2.1, 2.0], e), 0.6); f.add(cone(e, w, 2.0, 1.95), 0.5); const u = unit(sub(w, e));
  f.sub(cone(add(e, [-o * 1.4, -2.0, 1.3]), add(e, [o * 1.2, -2.2, 0.8]), 0.16, 0.14), 0.4); f.sub(cone(add(a, [o * 1.8, -2.2, -2.6]), add(a, [o * 3.0, -1.4, -0.8]), 0.15, 0.13), 0.4);
  S.surface(`arm ${s}`, f, { tris: 760, crease: 0.8, ao: 0.4, colour: 1, error: 0.03, whole: true, skin: skinBy([['head', ell([2.0, 2.2, 2.4], add(a, [-o * 1.6, 0, 0.4]))], [`arm${s}`, cone(a, e, 2.2, 2.0)], [`fore${s}`, cone(e, w, 2.0, 1.9)]], 1.6), paint: (p, n, { cav }) => ({ m: 'skin', s: 0.5 + 0.28 * dot(n, LIGHT) - 0.8 * cav }) });
  const y = HOLD[s]; const z = across([o * 0.25, 1, 0.3], y); const x = cross(y, z);   // the back of the hand to the rear: you see the rolled fingers and the thumb
  mitt(S, `glove ${s}`, { place: placeAt(add(w, mul(u, 0.4)), [x, y, z]), k: 1.12, th: dot(x, [o, 0, 0]) > 0 ? -1 : 1, joint: `hand${s}` });
}
export default { build, J };

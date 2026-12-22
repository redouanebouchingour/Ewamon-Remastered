// Briarbear (Grass, the grown cub on its way to Thornback): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a broad-backed young bear in deep green fur, the brambles beginning to take it over: slabs of bark over the shoulders
// with lime sprouts and red-orange berries on them, forearms cased in bark planks, bark round the feet; blank white eyes under a scowl, a
// long cream muzzle and jaw, a dark nose; a bib of lime leaves over the breast and a cream belly; cream claws. From behind a wreath of
// leaves round the neck, a ragged cream band under it and cream on the back of the skull; a vine of a tail with a berry in a bud at its end.
// The stance is the game's: facing -Y, upright on short legs, the heavy forearms hanging before it (Thornback's stance, a size younger).
import {
  DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, chainW, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  fur: [[0, '#04140d'], [0.2, '#0b2c1a'], [0.4, '#13482a'], [0.6, '#1f663a'], [0.8, '#33864a'], [1, '#62b064']],
  cream: [[0, '#6e4c2a'], [0.32, '#c2924c'], [0.62, '#f0c87e'], [0.86, '#ffe3a0'], [1, '#fff0c4']],
  bark: [[0, '#1c0c06'], [0.22, '#43220f'], [0.45, '#724020'], [0.68, '#a4652e'], [0.86, '#c8874a'], [1, '#e4ae72']],
  leaf: [[0, '#1e3c10'], [0.22, '#3f6c1a'], [0.45, '#6c9c24'], [0.68, '#96c434'], [0.86, '#c2e04c'], [1, '#e4f488']],
  berry: [[0, '#6a0c0a'], [0.35, '#b8201a'], [0.62, '#e84c1c'], [0.85, '#ff9430'], [1, '#ffe0a0']],
  ink: [[0, '#050a07'], [0.6, '#12261a'], [1, '#4a6a54']],
  mouth: [[0, '#4a0e14'], [0.5, '#a8323a'], [1, '#f08c86']],
  bone: [[0, '#8a5c30'], [0.45, '#e2b878'], [1, '#ffe8b4']],
  eye: [[0, '#d8e4e0'], [1, '#ffffff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const STEP = { L: -0.7, R: 0.7 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.6, 11.2], chest: [0, 0.6, 17.4], head: [0, -2.6, 25.2],
  hip: legAt([4.8, 0.8, 10.6], 0), knee: legAt([7.6, -2.8, 7.2], 0.6), ankle: legAt([7.7, 0.4, 3.0], 1),
  shoulder: lr([8.4, 0.2, 22.8]), elbow: lr([13.2, 0.2, 17.0]), wrist: lr([13.2, -4.8, 11.4]),
  pad: lr([7.6, 0.4, 25.0]), bib: [0, -5.0, 23.6], wreath: [0, 4.6, 25.4],
};
export const HEAD = { at: [0, -6.0, 29.6], pitch: 4, k: 1.86 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
J.jaw = headPlace.p([0, -0.6, -1.4]);
const EYE = [1.42, -2.42, 0.5];
J.eye = lr(headPlace.p(EYE));
J.ear = lr(headPlace.p([2.25, 0.1, 1.95]));
export const TAIL = [[0.2, 1.0, 11.4], [3.2, 7.8, 9.4], [7.6, 10.4, 7.8], [13.6, 10.6, 7.8], [18.6, 9.4, 10.6], [19.6, 8.6, 15.4]];
export const TAIL_JOINTS = 4;
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92));

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([7.0, 5.8, 5.6], [0, 0.6, 12.0])], ['chest', ell([7.6, 5.4, 5.6], [0, 0.4, 21.2])],
  ...SIDES.flatMap((s) => [
    [`arm${s}`, cone(add(J.shoulder[s], [sideOf(s) * 0.9, 0, 0]), J.elbow[s], 3.3, 2.9)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 3.0, 2.9)],
    [`leg${s}`, cone(J.hip[s], J.knee[s], 3.5, 3.0)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.8, 2.3)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -0.6]), add(J.ankle[s], [0, -3, -1.8]), 2.1, 2.0)],
  ]),
];
const bodyW = skinBy(BONES, 2.1);
/** The body's weights for the joints a part may follow, made whole again: a sliver left alone would count as no weight at all. */
const only = (re) => (p) => { const w = bodyW(p).filter(([j]) => re.test(j)); const sum = w.reduce((a, x) => a + x[1], 0); return sum > 1e-6 ? w.map(([j, k]) => [j, k / sum]) : [['body', 1]]; };
const headW = () => [['head', 1]];
/** A ragged edge: the zigzag of fur tips along a, in [0, 1]. */
const tips = (a, f = 1) => { const q = a * f; const r = q - Math.floor(q); return (1 - Math.abs(2 * r - 1)) * (0.65 + 0.35 * Math.sin(Math.floor(q) * 12.9)); };
/** A flat lock of fur to grow out of a field where the outline should break: `at` on the skin, along `d`, its broad side facing `out`, `L` long and 2 `W` wide. */
function tuft(at, d, out, L, W) {
  const t = unit(d); const n = across(out, t); const a = cross(t, n); const k = 1.9;
  return {
    lo: at.map((v) => v - L - W), hi: at.map((v) => v + L + W),
    d: (x, y, z) => {
      const q = [x - at[0], y - at[1], z - at[2]]; const u = dot(q, t); const r = Math.hypot(dot(q, a), dot(q, n) * k);
      return (u < 0 ? Math.hypot(r, u) - W : u > L ? Math.hypot(r, u - L) : r - W * (1 - u / L) ** 0.8) * 0.62;
    },
  };
}
/** Planks of old bark run round an axis: `a` the angle, `t` along it. 0 in the splits between them, 1 on a plank's back. */
const plank = (a, t, n, seed = 0) => { const q = (a / (Math.PI * 2)) * n + 0.13 * Math.sin(t * 0.8 + seed) + seed; const r = q - Math.floor(q); return ss(0, 0.22, Math.min(r, 1 - r)) * (0.86 + 0.14 * Math.sin(r * 17 + t * 2.4 + Math.floor(q) * 5)); };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const R = rng(2424); const jit = (a) => (R() * 2 - 1) * a;
  const t = trunk(S); feet(S); paws(S); gauntlets(S); pads(S, jit); head(S); foliage(S, t, jit); tail(S);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.004 });
}

function trunk(S) {
  const f = field([-17.4, -9.4, 2.0], [17.4, 9.0, 29.6], 0.28);
  f.add(ell([8.6, 7.0, 7.0], [0, 0.4, 12.6])); f.add(ell([8.6, 6.4, 6.4], [0, 0.6, 20.6]), 3.2); f.add(cone([0, 0.6, 23], [0, -2.4, 28.0], 5.6, 5.0), 2.4);
  for (const s of SIDES) {
    const o = sideOf(s); f.add(ell([3.7, 4.0, 3.8], add(J.shoulder[s], [-o * 0.6, 0, 0])), 1.6);
    const h = J.hip[s]; const k = J.knee[s]; const n = J.ankle[s]; f.add(cone(h, k, 3.7, 3.2), 1.3); f.add(cone(k, add(n, [0, 0, 0.6]), 2.9, 2.4), 0.8);
    for (const [x, y, z, dx, dy, dz, L, W] of [[8.6, 2.0, 8.8, 0.8, 0.5, -0.8, 3.2, 1.6], [7.6, 3.4, 6.6, 0.4, 0.8, -0.9, 2.6, 1.4], [7.8, 1.6, 15.2, 0.7, 0.4, -0.8, 3.0, 1.6], [7.0, 5.0, 11.0, 0.4, 0.8, -0.8, 3.0, 1.7]]) f.add(tuft([o * x, y, z], [o * dx, dy, dz], [o, 0.6, 0.4], L, W), 0.7);
  }
  for (const [x, z] of [[0, 9.2], [2.6, 9.6], [-2.6, 9.6]]) f.add(tuft([x, -4.6, z], [x * 0.1, -0.12, -1], [0, -1, 0], 3.4, 1.7), 0.8);
  f.warp(f.lo, f.hi, (x, y, z) => 0.09 * Math.sin(Math.atan2(x, -y) * 15 + 2.2 * Math.sin(z * 0.7)) * ss(4, 7, z) * ss(26, 23, z));   // the lie of the fur
  S.surface('trunk', f, {
    tris: 4000, crease: 1.2, ao: 0.4, whole: true, colour: 1.4, skin: only(/^(body|chest|leg|shin)/),
    paint: (p, n, { cav, ridge }) => {
      const [x, y, z] = p; const a = Math.atan2(x, -y);
      if (y < 0.6 && Math.abs(x) < 6.8 && Math.hypot(x / 5.6, (z - 11.6) / 5.4) < 1 - 0.17 * tips(a, 6) - 0.25 * ss(-1.6, 0.6, y)) return { m: 'cream', s: 0.84 - 0.6 * cav + 0.08 * n[2] - 0.2 * ss(9, 6.6, z) };
      if (y > 0.4 && Math.abs(x) < 11 && z > 18.8 - 2.4 * tips(x, 0.38) + 0.12 * Math.abs(x) && z < 24.6) return { m: 'cream', s: 0.84 - 0.55 * cav - 0.14 * ss(22, 24, z) };
      const sun = ss(0.25, -0.25, Math.hypot((Math.abs(x) - 7.4) / 2.6, (y + 4.6) / 3.0, (z - 8.6) / 2.2) - 1 + 0.4 * tips(y - z, 0.6)) + 0.7 * ss(0.3, -0.3, Math.hypot(x / 5.4, (z - 14.8) / 3.2) - 1 + 0.4 * tips(x, 0.45)) * ss(2, 4, y);
      return { m: 'fur', s: 0.46 + 0.16 * sun - 0.6 * cav + 0.3 * (ridge - 0.3) + 0.16 * n[2] };
    },
  });
  // the arms on a field of their own: hanging this close, they would pull at the thighs when they lift
  for (const s of SIDES) {
    const o = sideOf(s); const a = J.shoulder[s]; const b = J.elbow[s]; const w = J.wrist[s]; const X = (x0, x1) => (o > 0 ? [x0, x1] : [-x1, -x0]); const [x0, x1] = X(3, 18);
    const g = field([x0, -8, 9], [x1, 6.6, 28.4], 0.28); g.add(ell([3.8, 4.0, 4.0], add(a, [o * 0.6, 0, 0.2]))); g.add(cone(a, b, 3.4, 2.9), 0.9); g.add(cone(b, lerp3(b, w, 0.8), 2.9, 2.6), 0.6);
    for (const [x, y, z, dx, dy, dz, L, W] of [[11.4, 1.8, 19.6, 0.7, 0.7, -0.8, 3.2, 1.5], [12.6, 2.0, 17.6, 0.5, 0.9, -0.8, 2.8, 1.5]]) g.add(tuft([o * x, y, z], [o * dx, dy, dz], [o, 0.6, 0.4], L, W), 0.7);
    S.surface(`arm ${s}`, g, { tris: 560, crease: 1.2, ao: 0.4, whole: true, skin: only(new RegExp(`^(arm|fore)${s}`)), paint: (p, n, { cav, ridge }) => (p[1] > 0.8 && p[2] > 18.6 - 1.6 * tips(p[0], 0.5) ? { m: 'cream', s: 0.8 - 0.5 * cav } : { m: 'fur', s: 0.46 - 0.6 * cav + 0.3 * (ridge - 0.3) + 0.16 * n[2] }) });
  }
  return f;
}

/** Bark grown over the feet, three cream claws. */
function feet(S) {
  const f = field([-4.4, -7.6, -0.6], [4.4, 4.2, 6.4], 0.2);
  f.add(cone([0, 0.4, 4.2], [0, 0.2, 1.8], 2.7, 2.6)); f.add(ell([3.2, 3.6, 2.2], [0, -1.5, 1.8]), 1.0); const T = [-1.9, 0, 1.9];
  for (const x of T) f.add(ell([1.2, 1.6, 1.4], [x, -4.2 + Math.abs(x) * 0.25, 1.35]), 0.16);
  f.warp(f.lo, f.hi, (x, y, z) => 0.5 * plank(Math.atan2(x, -y - 0.4), z, 11, 0.3) * ss(-3.6, -2.2, y) - 0.3);
  f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.25); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => 5.0 - 0.9 * tips(Math.atan2(x, -y), 1.6) - z }, 0.2);
  const c = field([-3.6, -8.4, -0.3], [3.6, -4, 3], 0.14); for (const x of T) { const y = -5.2 + Math.abs(x) * 0.25; c.add(cone([x, y, 1.7], [x * 1.06, y - 1.2, 1.2], 0.8, 0.62), 0.1); c.add(cone([x * 1.06, y - 1.2, 1.2], [x * 1.08, y - 2.1, 0.3], 0.62, 0.14), 0.12); }
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 18 * DEG; const place = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], 1.04); const skin = (p) => { const w = ss(5.0, 2.8, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; };
    S.surface(`foot ${s}`, f, { tris: 760, place, skin, crease: 0.7, ao: 0.5, paint: (p, n, { cav }) => ({ m: 'bark', s: 0.24 + 0.34 * plank(Math.atan2(p[0], -p[1] - 0.4), p[2], 11, 0.3) - 0.5 * cav + 0.2 * n[2] }) });
    S.surface(`toe claws ${s}`, c, { tris: 260, place, skin: () => [[`foot${s}`, 1]], ao: 0.2, paint: (p, n) => ({ m: 'bone', s: 0.6 + 0.2 * n[2] - 0.3 * ss(-5.4, -4.6, p[1]) }) });
  }
}

const armFrame = (s) => { const o = sideOf(s); const y = unit(sub(J.wrist[s], J.elbow[s])); const z = across([o * 0.5, -1, 0.3], y); return [mul(cross(y, z), o), y, z]; };
function paws(S) {
  // hanging, half curled: y along the arm, z the back of the paw
  const f = field([-4, -3, -3.4], [4, 5.4, 3], 0.19); f.add(cone([0, -1.6, 0], [0, 0.8, 0], 2.2, 2.4)); f.add(ell([2.8, 2.4, 1.95], [0, 1.6, 0]), 0.8);
  const T = [-1.85, 0, 1.85]; for (const x of T) f.add(ell([1.12, 1.5, 1.25], [x, 3.4 - Math.abs(x) * 0.25, -0.2]), 0.16); f.add(ell([0.95, 1.4, 1.0], [2.8, 1.0, -0.8], [unit([1, 0.5, 0]), unit([-0.5, 1, 0]), [0, 0, 1]]), 0.3);
  const c = field([-4.4, 2, -4.6], [4.8, 7.4, 1.8], 0.14); for (const x of T) { const y = 4.4 - Math.abs(x) * 0.25; c.add(cone([x, y, 0.05], [x * 1.05, y + 1.0, -0.6], 0.78, 0.62), 0.1); c.add(cone([x * 1.05, y + 1.0, -0.6], [x * 1.04, y + 1.4, -1.8], 0.62, 0.12), 0.14); }
  for (const s of SIDES) {
    const w = J.wrist[s]; const [x, y0, z0] = armFrame(s); const y = unit(add(y0, [0, 0, -0.2])); const place = placeAt(w, [x, y, across(z0, y)], 1.14);
    S.surface(`paw ${s}`, f, { tris: 640, place, crease: 0.7, ao: 0.45, whole: true, skin: (p) => { const h = ss(-1.8, 0.8, dot(sub(p, w), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, paint: (p, n, { cav }) => ({ m: 'fur', s: 0.6 - 0.8 * cav + 0.2 * place.n(n)[2] }) });
    S.surface(`claws ${s}`, c, { tris: 270, place, skin: () => [[`hand${s}`, 1]], ao: 0.2, paint: (p, n) => ({ m: 'bone', s: 0.74 + 0.16 * n[2] - 0.3 * ss(5.2, 4.4, p[1]) }) });
  }
}

/** Forearms cased in planks, splitting apart at the wrist: one field in the arm's own frame, y from the elbow to the hand. */
function gauntlets(S) {
  const L = 9.8; const f = field([-6, -3, -6], [6, 11.4, 6], 0.23); const A = (x, z) => Math.atan2(x, z);
  const end = (a) => { const q = (a / (Math.PI * 2)) * 10 + 0.4; return L - 0.4 - 2.8 * Math.abs(Math.sin(Math.floor(q) * 2.6)) - 0.8 * Math.abs(q - Math.floor(q) - 0.4); }; const top = (a) => -2.0 + 1.8 * Math.abs(Math.sin(Math.floor((a / (Math.PI * 2)) * 10 + 0.4) * 4.1));
  f.add(cone([0, -0.4, 0], [0, L - 0.8, 0.3], 3.4, 4.7)); f.add(ell([4.2, 5.0, 4.2], [0, 3.4, 0.6]), 1);
  f.warp(f.lo, f.hi, (x, y, z) => 0.95 * plank(A(x, z), y, 10, 0.4) - 0.5);
  f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => end(A(x, z)) - y }, 0.12); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => y - top(A(x, z)) }, 0.12); f.sub(cone([0, L - 3.4, 0], [0, L + 3, 0], 3.0, 4.5), 0.2);
  for (const s of SIDES) {
    const place = placeAt(J.elbow[s], armFrame(s), 1.0);
    S.surface(`gauntlet ${s}`, f, {
      tris: 1500, place, crease: 0.7, ao: 0.5, whole: true, colour: 1.0, skin: () => [[`fore${s}`, 1]],
      paint: (p, n, { cav, ridge }) => { const a = A(p[0], p[2]); const k = plank(a, p[1], 10, 0.4); const i = Math.floor((a / (Math.PI * 2)) * 10 + 0.4); return { m: 'bark', s: 0.22 + 0.42 * k + 0.1 * Math.sin(i * 2.7) - 0.5 * cav + 0.25 * (ridge - 0.25) + 0.12 * place.n(n)[2] + 0.05 * Math.sin(p[1] * 3 + a * 9) }; },
    });
  }
}

/** The slabs over the shoulders, with everything that sprouts from them. */
function pads(S, jit) {
  const f = field([-6.6, -6.8, -4.2], [7.6, 6.8, 5.6], 0.24); const A = (x, y) => Math.atan2(y, x + 1.2);
  f.add(ell([6.0, 5.8, 4.2], [0, 0, -0.4])); f.add(cone([-2.4, 0, 1.2], [4.0, 0, 1.6], 3.4, 2.4), 1.4); f.add(ell([2.4, 3.6, 1.6], [4.4, 0, 0.6]), 0.8);
  f.warp(f.lo, f.hi, (x, y, z) => 0.8 * plank(A(x, y), z * 0.8, 13, 0.7) * ss(3.8, 1.6, z) + 0.3 * Math.sin(z * 3.2 + 1.4 * Math.sin(A(x, y) * 4)) * ss(1, 3, z) - 0.4);
  f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => z + 1.9 - 1.8 * tips(A(x, y), 2.1) + 0.12 * x }, 0.15);
  for (const s of SIDES) {
    const o = sideOf(s); const z = unit([o * 0.42, -0.04, 1]); const y = across([0, 1, 0], z); const place = placeAt(add(J.shoulder[s], [o * 1.5, 0.1, 1.9]), [mul(cross(y, z), o), y, z], 1.0);
    const skin = () => [[`pad${s}`, 1]]; const P = (v) => place.p(snap(f, v, 0.05)); const N = (v) => place.n(f.grad(...snap(f, v)));
    S.surface(`pad ${s}`, f, {
      tris: 1300, place, crease: 0.8, ao: 0.5, whole: true, skin,
      paint: (p, n, { cav, ridge }) => ({ m: 'bark', s: 0.28 + 0.34 * plank(A(p[0], p[1]), p[2] * 0.8, 13, 0.7) - 0.5 * cav + 0.3 * (ridge - 0.25) + 0.2 * n[2] }),
    });
    // thorns of bark, lime sprouts, berries
    for (const [i, [x, yy, zz, dx, dy, dz, L, r]] of [[5.4, 0.6, 1.8, 1, 0.1, 0.9, 4.2, 1.15], [3.6, 3.6, 2.0, 0.6, 0.8, 0.9, 3.4, 1.0], [4.8, -3.0, 1.0, 0.9, -0.5, 0.6, 2.6, 0.85]].entries()) {
      const q = P([x, yy, zz]); const d = place.n(unit([dx, dy, dz])); S.sweep(`thorn ${s}${i}`, { pts: [sub(q, mul(d, 0.7)), add(q, mul(d, L * 0.5)), add(add(q, mul(d, L)), [0, 0, 0.7])], seg: 5, sides: 6, up: across([0, 0, 1], d), caps: false, width: (t) => r * (1 - t) ** 0.8 + 0.03, ao: 0.4, paint: ({ t, n }) => ({ m: 'bark', s: 0.42 + 0.4 * t + 0.18 * n[2] }), skin });
    }
    for (const [i, [x, yy, zz, dx, dy, dz, L, W]] of [[1.6, -3.2, 3.4, 0.2, -0.5, 1, 4.6, 1.15], [0.6, -2.6, 3.4, -0.7, -0.6, 0.5, 4.0, 1.05], [4.2, -1.4, 3.0, 0.9, -0.5, 0.9, 3.8, 1.0], [2.6, 2.4, 3.2, 0.5, 0.5, 1, 4.0, 1.05], [5.6, 2.0, 0.8, 1, 0.3, 0.1, 3.2, 0.95]].entries()) {
      const q = P([x, yy, zz]); const d = place.n(unit([dx, dy, dz])); leaf(S, `sprout ${s}${i}`, { root: sub(q, mul(d, 0.5)), tip: add(add(q, mul(d, L)), place.n([1.0 * dx, 0.4 * dy, -0.6])), W, bow: mul(N([x, yy, zz]), 0.7), face: across([0, -0.7, 0.7], d), tone: 0.06 + jit(0.06), ao: 0.3, seg: 5, skin });
    }
    const b = field([-1.7, -1.7, -1.7], [1.7, 1.7, 1.7], 0.17); b.add(ell([1.35, 1.35, 1.3], [0, 0, 0])); b.sub(ell([0.4, 0.4, 0.5], [0, 0, 1.5]), 0.3);
    for (const [i, [x, yy, zz, k]] of [[-1.8, -4.6, 1.6, 1.0], [3.4, -4.2, 1.2, 0.88], [-1.6, 4.4, 2.0, 1.0]].entries()) S.surface(`berry ${s}${i}`, b, { tris: 200, place: placeAt(add(P([x, yy, zz]), mul(N([x, yy, zz]), 0.7)), [[1, 0, 0], [0, 1, 0], [0, 0, 1]], k), ao: 0.25, colour: 1.4, skin, paint: berryPaint });
  }
}
const berryPaint = (p, n) => ({ m: 'berry', s: Math.hypot(n[0] + 0.35, n[1] + 0.5, n[2] - 0.72) < 0.3 ? 1 : 0.4 + 0.34 * n[2] - 0.14 * n[1], glow: 0.05 });

/** The eyes' axes: the inner corner low, a scowl. */
function tiltEye() { const x = unit([0.88, 0.4, 0.3]); const y = across([0.38, -0.92, 0], x); return [x, y, cross(x, y)]; }

function head(S) {
  const at = { place: headPlace, whole: true, skin: headW }; const M = both; const f = field([-4.8, -6.4, -3.6], [4.8, 5.2, 4.2], 0.12);
  f.add(ell([3.0, 2.9, 2.6], [0, 0.2, 0.5])); f.add(M(ell([1.7, 2.0, 1.75], [2.1, -0.4, -0.9])), 1.0); f.add(ell([1.75, 2.0, 1.2], [0, -3.0, -0.75]), 0.5); f.add(cone([0, -1.7, 1.1], [0, -3.9, -0.05], 0.95, 0.75), 0.7);
  f.add(M(cone([0.55, -2.55, 0.98], [2.4, -1.9, 1.75], 0.5, 0.6)), 0.4); f.add(ell([0.95, 0.55, 0.55], [0, -4.85, -0.1]), 0.15);
  f.sub(M(ell([0.92, 0.7, 0.55], [EYE[0], -2.7, EYE[2]], tiltEye())), 0.14); f.sub(cone([0, -5.25, -0.5], [0, -4.8, -1.5], 0.08, 0.08), 0.15); f.sub(rbox([4.4, 5, 1.2], [0, -4.6, -3.0], 0.1), 0.14);
  // the ruff at the jaw, the crest and the hackles
  for (const o of [1, -1]) for (const [x, y, z, dx, dy, dz, L, W] of [[2.9, -0.8, 0.2, 0.9, 0.35, -0.35, 1.7, 0.8], [3.0, -0.6, -1.0, 0.8, 0.3, -0.75, 1.9, 0.85], [2.6, -0.8, -1.9, 0.6, 0.2, -1, 1.6, 0.75], [2.7, 1.4, 1.2, 0.8, 0.8, -0.3, 1.9, 0.85], [2.5, 1.8, -0.4, 0.6, 0.8, -0.7, 2.0, 0.9]]) f.add(tuft([o * x, y, z], [o * dx, dy, dz], [o, -0.5, 0.2], L, W), 0.3);
  for (const [x, y, z, dx, dy, dz, L] of [[0, -1.6, 2.6, 0, 0.8, 0.75, 1.9], [0.8, -0.6, 2.8, 0.3, 1, 0.5, 1.9], [-0.8, -0.6, 2.8, -0.3, 1, 0.5, 1.9], [0, 1.0, 2.7, 0, 1, 0.1, 2.0], [1.4, 1.8, 1.8, 0.3, 0.6, -0.8, 1.5], [-1.4, 1.8, 1.8, -0.3, 0.6, -0.8, 1.5]]) f.add(tuft([x, y, z], [dx, dy, dz], [0, 0.5, 1], L, 0.8), 0.3);
  S.surface('head', f, {
    ...at, tris: 3300, crease: 0.55, error: 0.022, colour: 1.4,
    paint: (p, n, { cav, ridge }) => {
      const [x, y, z] = p; const T = tiltEye(); const q = [Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2]]; const e = Math.hypot(dot(T[0], q) / 1.12, dot(T[1], q) / 1.4, dot(T[2], q) / 0.7); if (e < 1) return { m: 'ink', s: 0.25 };
      if (y < -4.6 && z > -0.62 && Math.hypot(x / 1.0, (z + 0.1) / 0.58) < 1.06) return { m: 'ink', s: 0.4 + 0.5 * ss(0.4, 0.95, n[2]) }; if (z < -1.55 && n[2] < -0.6 && y < -0.8) return { m: 'mouth', s: 0.5 };
      const lip = 0.28 - 0.75 * ss(0.9, 1.9, Math.abs(x)) - 0.32 * tips(Math.abs(x) - y * 0.6, 1.5) + 0.35 * ss(1.0, 0.3, Math.abs(x)); if (y < 0.3 && z < lip) return { m: 'cream', s: 0.88 - 0.7 * cav + 0.1 * n[2] - 0.16 * ss(-0.9, -1.7, z) };
      if (y > 0.9 && Math.hypot(x / 2.9, (z - 1.0) / 2.3) < 1 - 0.22 * tips(Math.atan2(x, z - 1), 2.2)) return { m: 'cream', s: 0.84 - 0.5 * cav };
      const streak = ss(0.15, -0.1, Math.hypot((Math.abs(x) - 1.7) / 1.2, (z - 2.3 - 0.3 * (Math.abs(x) - 1.7)) / 0.34) - 1) * ss(-0.6, -1.2, y);
      return { m: 'fur', s: 0.52 + 0.34 * streak - 0.8 * cav + 0.34 * (ridge - 0.2) + 0.16 * n[2] - 0.2 * ss(1.4, 1, e) };
    },
  });
  const j = field([-3.4, -5.2, -4], [3.4, 1.6, -1], 0.14); j.add(cone([0, -0.4, -2.3], [0, -3.6, -2.35], 1.4, 1.0)); j.add(M(cone([2.0, 0, -1.9], [0.95, -3.6, -2.0], 0.85, 0.6)), 0.4); j.sub(rbox([4, 5, 1.0], [0, -3, -0.82], 0.1), 0.08); j.sub(cone([0, -0.8, -1.75], [0, -3.6, -1.8], 0.78, 0.54), 0.15);
  S.surface('jaw', j, { place: placeAt(headPlace.p([0, 0, 0.2]), HB, HEAD.k), whole: true, skin: () => [['jaw', 1]], tris: 400, crease: 0.5, paint: (p, n, { cav }) => (n[2] > 0.3 && Math.abs(p[0]) < 1.5 - 0.15 * Math.max(0, -p[1]) && p[1] > -3.9 ? { m: 'mouth', s: Math.abs(p[0]) < 0.75 && p[1] < -0.9 ? 0.95 : 0.45, glow: 0.18 } : p[1] < -0.4 ? { m: 'cream', s: 0.66 - 0.6 * cav } : { m: 'fur', s: 0.42 - 0.6 * cav }) });
  // what is behind the jaw when it drops
  const h = field([-2.2, -1.8, -3.4], [2.2, 1.2, 0], 0.18); h.add(ell([1.7, 0.7, 1.3], [0, -0.4, -1.7])); S.surface('throat', h, { place: headPlace, whole: true, occludes: false, tris: 100, ao: 0.2, skin: () => [['head', 0.5], ['jaw', 0.5]], paint: () => ({ m: 'mouth', s: 0.3 }) });
  const t = field([-1.6, -5, -2.9], [1.6, -2.4, -1.3], 0.09); t.add(M(cone([1.0, -4.05, -1.6], [1.0, -4.1, -2.22], 0.2, 0.04))); S.surface('fangs', t, { ...at, tris: 60, ao: 0.2, paint: () => ({ m: 'bone', s: 0.95 }) });
  for (const s of SIDES) {
    const o = sideOf(s); const e = field([0.2, -3.8, -0.8], [2.8, -1.2, 1.8], 0.07); e.add(ell([0.82, 0.44, 0.47], [EYE[0], EYE[1], EYE[2]], tiltEye()));
    S.surface(`eye ${s}`, e, { place: o > 0 ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 100, ao: 0, paint: () => ({ m: 'eye', s: 0.95, glow: 0.35 }) });
    const g = field([-1.7, -1.2, -1.6], [1.7, 1.2, 1.8], 0.13); g.add(ell([1.25, 0.62, 1.3], [0, 0, 0])); g.sub(ell([0.82, 0.6, 0.86], [0, -0.55, -0.05]), 0.18); const y = unit([-o * 0.35, 1, 0.05]); const z = across([o * 0.5, 0, 1], y);
    S.surface(`ear ${s}`, g, { place: placeAt(J.ear[s], [cross(y, z), y, z], 1.95), tris: 280, skin: () => [[`ear${s}`, 1]], ao: 0.4, whole: true, paint: (p, n) => (Math.hypot(p[0] / 0.76, p[2] / 0.8) < 1 && p[1] < 0.1 && n[1] < 0 ? { m: 'bark', s: 0.42 - 0.2 * ss(1, 0, Math.hypot(p[0], p[2])) } : n[1] > 0.45 ? { m: 'cream', s: 0.86 } : { m: 'fur', s: 0.58 + 0.12 * n[2] }) });
  }
}

/** One leaf: broad at a third of its length, drawn out to a point, its edges a little notched; lit on one side of the midrib. */
function leaf(S, name, { root, tip, W, bow = [0, 0, 0], face, skin, tone = 0, seg = 7, ao = 0.45 }) {
  S.sweep(name, {
    pts: [root, add(lerp3(root, tip, 0.33), mul(bow, 0.9)), add(lerp3(root, tip, 0.68), mul(bow, 0.8)), tip], seg, sides: 6, up: face, round: 0.3, caps: false, ao,
    width: (t) => W * (t < 0.36 ? mix(0.3, 1, ss(0, 0.36, t)) : (1 - ((t - 0.36) / 0.64) ** 1.55) * (1 + 0.09 * Math.sin(t * 34))) + 0.012, thick: (t) => 0.2 * W * (1 - 0.75 * t),
    paint: ({ t, side: x, top }) => ({ m: 'leaf', s: 0.44 + 0.34 * ss(0, 0.45, t) + (x > 0.1 ? 0.1 : x < -0.1 ? -0.1 : -0.02) - (Math.abs(x) > 0.9 ? 0.1 : 0) + 0.1 * t - (top < -0.2 ? 0.2 : 0) + tone }), skin,
  });
}

/** The bib over the breast and the wreath behind the neck. */
function foliage(S, t, jit) {
  const hang = (joint) => (p, { t: u }) => { const k = 0.85 * ss(0.05, 0.6, u); return [['chest', 1 - k], [joint, k]]; };
  // big pointed leaves under the jaw, no two alike: the long ones first, the short ones laid over their roots
  const B = [[-1.7, 20.8, -0.12, 7.4, 2.1, -0.1], [1.9, 20.6, 0.1, 7.0, 2.1, 0.02], [0.1, 21.4, 0, 6.6, 2.2, 0.12], [-4.4, 21.8, -0.4, 7.0, 2.0, 0.08], [4.5, 21.6, 0.42, 6.8, 2.0, -0.08], [-6.4, 23.2, -0.6, 5.6, 1.7, -0.12], [6.4, 23.2, 0.62, 5.8, 1.7, 0.08],
    [-2.6, 23.6, -0.3, 5.8, 1.9, 0.06], [2.7, 23.6, 0.32, 5.6, 1.9, 0.1], [0, 24.2, 0.04, 5.0, 1.8, -0.06], [-4.8, 24.4, -0.7, 5.0, 1.6, 0.12], [4.8, 24.4, 0.7, 4.8, 1.6, -0.04]];
  B.forEach(([x, z, lean, L, W, tone], i) => {
    const q = snap(t, [x, -7.4, z], 0.2 + 0.03 * i); const g = t.grad(...q, 0.8); const d = unit([lean, -0.12, -1]);
    leaf(S, `bib ${i}`, { root: sub(q, mul(d, 0.6)), tip: add(add(q, mul(d, L * (1 + jit(0.06)))), [0, -0.5, 0]), W, bow: add(mul(g, 0.9), [0, 0, 0.2]), face: across(add(g, [jit(0.3), 0, 0.2]), d), tone, ao: 0.45, skin: hang('bib') });
  });
  // the wreath: leaves standing off the nape in a fan, dark ones beneath, lime on top
  for (const [r, [n, a0, r0, L, W, lift, tone]] of [[14, 168, 3.2, 9.4, 2.1, 0.12, -0.3], [11, 146, 2.6, 8.2, 2.0, 0.36, -0.02], [8, 134, 1.4, 6.2, 1.7, 0.7, 0.12], [7, 154, 0.5, 4.2, 1.7, 1.15, 0.04]].entries()) for (let i = 0; i < n; i++) {
    const a = mix(-a0, a0, i / (n - 1)) * DEG + jit(0.06); const c = Math.cos(a); const root = snap(t, [Math.sin(a) * r0, 6.2, 26.6 - c * r0 * 0.8], 0.2);
    const d = unit([Math.sin(a), 0.3 + lift - 0.1 * c, -c * 0.95]); const len = L * (1 + jit(0.12)) * (1 - 0.22 * ss(0.2, -0.7, c));
    leaf(S, `wreath ${r}.${i}`, { root, tip: add(root, mul(d, len)), W: W * (1 + jit(0.1)), bow: [0, 0.8, 0.3], face: across([0, 1, 0.3], d), tone: tone + jit(0.05), ao: 0.45, skin: hang('wreath') });
  }
}

/** The vine, a bud of lime leaves round one more berry at its tip. */
function tail(S) {
  S.sweep('tail', {
    pts: TAIL, seg: 24, sides: 9, up: [0, 0.3, 1], width: (t) => spline1([2.2, 2.1, 1.7, 1.4, 1.2, 1.1], t), ao: 0.45,
    paint: ({ n, a, t }) => (Math.abs(((a / (Math.PI * 2) - t * 1.6) % 1 + 1) % 1 - 0.5) < 0.12 ? { m: 'leaf', s: 0.6 + 0.2 * n[2] } : { m: 'fur', s: 0.54 + 0.24 * n[2] }), skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t),
  });
  const skin = () => [[`tail${TAIL_JOINTS}`, 1]]; const c = [19.8, 8.4, 17.6]; const frame = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const b = field([-2, -2, -2], [2, 2, 2], 0.2); b.add(ell([1.6, 1.6, 1.7], [0, 0, 0])); S.surface('bud berry', b, { tris: 220, place: placeAt(add(c, [0, 0, 2.0]), frame, 1.0), ao: 0.25, colour: 1.4, skin, paint: berryPaint });
  const g = field([-2.4, -2.4, -2.4], [2.4, 2.4, 2.2], 0.22); g.add(ell([2.0, 2.0, 1.7], [0, 0, 0])); S.surface('bud cup', g, { tris: 200, place: placeAt(add(c, [0, 0, -1.0]), frame), ao: 0.4, skin, paint: (p, n) => ({ m: 'fur', s: 0.5 + 0.2 * n[2] }) });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; const o = [Math.cos(a), Math.sin(a), 0]; const root = add(c, add(mul(o, 1.3), [0, 0, -1.6])); leaf(S, `bud leaf ${i}`, { root, tip: add(c, add(mul(o, 1.9), [0, 0, 3.4])), W: 1.45, bow: mul(o, 1.3), face: o, tone: i % 2 ? 0.08 : -0.04, ao: 0.3, seg: 6, skin }); }
}

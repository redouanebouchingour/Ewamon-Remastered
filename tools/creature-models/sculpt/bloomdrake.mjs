// Bloomdrake (Dragon / Grass, the second of the grove dragons): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: Budwing half grown: the chest drawn up tall in broad green rings, rows of glowing square spirals across them; a wedge of a head
// with narrow orange eyes under hard brows, a single file of bark plates from between the eyes over the crown and down the neck, two red-tipped
// spines behind each cheek; big antlers with a dozen tines; a long back of cobbles, a spiral on nearly every one and on the stumpy legs; two
// great wings spread in a V, long leaves in two tiers, every leaf dipped in red; and on the end of the tail the bud has opened into an
// eight-petalled orange flower with a honeycomb heart.
// The stance is the game's: facing -Y, the body straight back, the tail swung out to its left with the flower turned to the front.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { RAMPS as BASE, RUNES, antler, claw, cobble, dragonEyes, eyeFrames, fangs, gums, halfAt, jawOf, lidOf, out, pair, patchOn, quill, runes } from './budwing.mjs';
import { SIDES, blade, chainW, mesh, mouthOf, sideOf, skinBy } from './lib/kit.mjs';

export const RAMPS = {
  ...BASE,
  skin: [[0, '#1a220c'], [0.2, '#38481a'], [0.4, '#586e2a'], [0.58, '#789238'], [0.76, '#9ab44e'], [0.9, '#bcd072'], [1, '#deeca8']],
  petal: [[0, '#5a0e0a'], [0.25, '#9a2410'], [0.5, '#e0600f'], [0.72, '#ff9018'], [0.9, '#ffb838'], [1, '#ffe08a']],
  seed: [[0, '#3a1608'], [0.4, '#7c4418'], [0.7, '#c48436'], [1, '#ffdc84']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const PAIRS = { F: [-4.0, 5.3], M: [3.2, 5.3], B: [9.6, 4.8] };
export const LEG = Object.fromEntries(Object.entries(PAIRS).flatMap(([n, [y, x]], i) => SIDES.map((s) => { const o = sideOf(s); const d = o * (i % 2 ? 0.6 : -0.6); return [`${n}${s}`, { hip: [o * (x - 1.1), y, 7.2], knee: [o * (x + 0.6), y - 0.6 + d * 0.5, 4.4], ankle: [o * (x + 0.8), y + d, 1.9] }]; })));
export const HEAD = { at: [0, -5.8, 23.4], pitch: 4, k: 1.86 };
const c0 = Math.cos(HEAD.pitch * DEG); const s0 = Math.sin(HEAD.pitch * DEG);
const headPlace = placeAt(HEAD.at, [[1, 0, 0], [0, c0, s0], [0, -s0, c0]], HEAD.k);
export const EYE_R = [2.45, 1.0, 1.7];
export const EYES = eyeFrames(headPlace, [2.05, -2.42, 0.3], [0.5, -0.86, 0.14], 19);
export const TAIL = [[0, 10.0, 6.8], [2.4, 14.6, 5.6], [6.8, 16.6, 5.4], [11.2, 16.2, 7.4], [13.8, 15.4, 10.6]];
const TAIL_R = [3.7, 3.0, 2.3, 1.6, 0.75];
export const TAIL_JOINTS = 3;
export const FLOWER = { at: [14.6, 14.6, 15.6], n: unit([0.12, -1, 0.3]), r: 6.0 };
const ARM = [[2.4, -0.2, 14.6], [5.4, 1.2, 17.0], [8.0, 2.8, 23.0], [12.4, 4.6, 28.4], [18.0, 6.8, 32.6]];
export const J = {
  body: [0, 3, 7.4], chest: [0, -3.0, 9.0], head: [0, -3.6, 18.4], jaw: headPlace.p([0, -0.6, -1.5]), eye: { L: EYES.L.at, R: EYES.R.at },
  wing: { L: [3.2, 0.2, 15.6], R: [-3.2, 0.2, 15.6] }, wing2: { L: [8.6, 3.2, 24.2], R: [-8.6, 3.2, 24.2] },
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92)), flower: TAIL[4], twig: { L: headPlace.p([1.7, -0.2, 2.6]), R: headPlace.p([-1.7, -0.2, 2.6]) },
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', cone([0, 1.5, 7.4], [0, 11, 7.2], 4.9, 3.8)], ['chest', cone([0, -3.6, 8.6], [0, -3.4, 18.4], 5.2, 4.0)],
  ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, 2.2, 2.1)], [`shin${n}`, cone(l.knee, l.ankle, 2.0, 1.8)], [`foot${n}`, cone(add(l.ankle, [0, 0, -0.4]), add(l.ankle, [0, -1.2, -0.8]), 1.7, 1.6)]]),
];
const bodyW = skinBy(BONES, 1.7);
const trunkOnly = (p) => { const c = ss(3.0, -1.4, p[1]); return [['body', 1 - c], ['chest', c]]; };
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(1313);
  const F = body(S); feet(S); stones(S, F, R); marks(S, F); const H = head(S); crown(S, H, R); antlers(S);
  for (const s of SIDES) wing(S, s);
  tail(S, R); flower(S, 'flower', { ...FLOWER, skin: () => [['flower', 1]] });
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

const RING = 3.3;
const ring = ([x, y, z]) => { const q = (z - 0.75 + 0.03 * x * x + 0.1 * Math.max(0, y + 6)) / RING; return 1 - (q - Math.floor(q)); };
function body(S) {
  const f = field([-9.4, -11.4, 0.4], [9.4, 17.0, 21.4], 0.23);
  f.add(cone([0, -3.8, 8.4], [0, -3.5, 19.2], 5.2, 3.7)); f.add(ell([5.8, 5.2, 5.0], [0, -3.8, 8.8]), 1.6);
  f.add(ell([5.1, 6.0, 4.4], [0, 3.2, 7.5]), 2.2); f.add(ell([4.5, 5.6, 4.0], [0, 9.0, 7.0]), 2.2);
  for (const l of Object.values(LEG)) { f.add(cone(l.hip, l.knee, 2.35, 2.2), 0.7); f.add(cone(l.knee, add(l.ankle, [0, 0, -0.2]), 2.2, 1.85), 0.5); }
  f.warp([-7, -10.6, 2.2], [7, 1.5, 20.4], (x, y, z) => { const w = ss(0.6, -3.6, y) * ss(6.6, 5.4, Math.abs(x)) * ss(2.4, 4.2, z); const r = ring([x, y, z]); return w * (0.5 * r ** 1.8 * ss(1.0, 0.92, r) - 0.12); });
  S.surface('body', f, {
    tris: 4000, crease: 0.9, ao: 0.42, whole: true, colour: 1.1, skin: bodyW,
    paint: (p, n, { cav, ridge }) => {
      const front = ss(0.2, -2.8, p[1]) * ss(5.8, 4.6, Math.abs(p[0])) * ss(2.4, 3.6, p[2]); const r = ring(p);
      if (Math.max(p[1] > 0.6 && p[1] < 14 && p[2] > 7.0 ? 1 : 0, p[1] > -2.4 && p[2] > 11.6 && Math.abs(p[0]) < 4 ? 1 : 0)) return { m: 'bark', s: 0.12 };
      if (front > 0.4) return { m: 'skin', s: 0.86 - 0.34 * r - 0.5 * ss(0.88, 0.96, r) * ss(1, 0.99, r) - 0.5 * ss(0.06, 0, r) - 0.16 * ss(5.5, 3.0, p[2]) - 0.3 * cav * (1 - ss(0.86, 1, r)) - 0.16 * ss(16.5, 19, p[2]) };
      return { m: 'skin', s: 0.6 + 0.2 * n[2] - 0.7 * cav + 0.18 * (ridge - 0.25) + 0.12 * ss(0.3, 0.9, Math.abs(n[0])) * ss(8.5, 4, p[2]) };
    },
  });
  return f;
}

function feet(S) {
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.ankle[0]); const a = o * 24 * DEG; const c = [l.ankle[0], l.ankle[1], 0]; const T = [-1.15, 0, 1.15];
    const f = field([-2.8, -3.2, -0.3], [2.8, 2.8, 3.2], 0.17); f.add(ell([2.1, 2.2, 1.5], [0, -0.2, 1.1])); for (const x of T) f.add(ell([0.78, 1.0, 0.85], [x, -1.7 + Math.abs(x) * 0.3, 0.8]), 0.2); f.sub(rbox([5, 5, 2], [0, 0, -2], 0.05), 0.15);
    const g = field([-2.8, -4.6, -0.2], [2.8, -0.8, 2], 0.12); for (const x of T) claw(g, [x, -2.2 + Math.abs(x) * 0.3, 0.85], unit([x * 0.18, -1, 0]), 1.7, 0.54);
    const place = placeAt(c, [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]]); const skin = (p) => { const w = ss(2.9, 1.5, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; };
    S.surface(`foot ${n}`, f, { tris: 190, place, skin, ao: 0.4, crease: 0.6, paint: (p, m, { cav }) => ({ m: 'skin', s: 0.5 - 0.7 * cav + 0.16 * m[2] }) });
    S.surface(`claws ${n}`, g, { tris: 90, place, skin, ao: 0.2, paint: (p, m) => ({ m: 'red', s: 0.74 + 0.2 * m[2] }) });
  }
}

function stones(S, f, R) {
  const jit = (a) => (R() * 2 - 1) * a; let k = 0;
  const lay = (c, d, up, a, b, h, rune = -1) => { const { p, n } = out(f, c, d); const i = k++; const q = cobble(S, `stone ${i}`, { at: add(p, mul(n, -0.18)), n, up, a: a * (1.05 + jit(0.05)), b: b * (1.08 + jit(0.05)), h: h * (1 + jit(0.12)), seed: i * 1.9, tone: jit(0.05) - 0.05, skin: trunkOnly }); if (rune >= 0) runes(S, `rune ${i}`, RUNES[rune], { at: (u, v) => q(d[0] < 0 ? -u : u, v), size: Math.abs(d[0]) > 0.8 ? 0.6 : 0.46, w: 0.11, skin: trunkOnly }); };
  const rows = [[1.8, [-88, -46, 0, 46, 88], 1.7], [5.0, [-92, -54, -18, 18, 54, 92], 1.6], [8.1, [-88, -44, 0, 44, 88], 1.6], [11.0, [-88, -48, -16, 16, 48, 88], 1.45], [13.4, [-62, 0, 62], 1.3]];
  rows.forEach(([y, as, b], r) => { const wide = [2.2, 2.0, 2.2, 1.75, 1.8][r]; as.forEach((a, i) => { const d = [Math.sin(a * DEG), 0, Math.cos(a * DEG)]; const flank = Math.abs(a) > 60; lay([0, y, 7.4], d, [0, -1, 0], wide, b, flank ? 0.95 : 1.05, r < 4 && (flank || (i + r) % 2 === 1) ? (r * 2 + i) % 5 : -1); }); });
  // up the neck: one file of plates down the middle, smaller ones with spirals to either side
  [[12.6, 1.5, 2.1], [15.2, 1.4, 1.95], [17.7, 1.35, 1.85], [19.6, 1.2, 1.8]].forEach(([z, b, a], r) => { lay([0, -3.6, z], [0, 1, 0], [0, 0, 1], a, b, 1.05); if (r < 3) for (const o of [1, -1]) lay([0, -3.6, z - 0.7], [o * Math.sin(66 * DEG), Math.cos(66 * DEG), 0], [0, 0, 1], 1.65, b, 0.9, (r + (o > 0 ? 1 : 3)) % 5); });
}

/** The rows of spirals across the rings of the chest, and one on each front and middle leg. */
function marks(S, f) {
  const sk = (p) => bodyW(p);
  [[16.15, [-23, 23], 1.32], [12.75, [-33, 0, 33], 1.4], [9.4, [-34, 0, 34], 1.4]].forEach(([z, as, r], i) => as.forEach((a, j) => { const { p } = out(f, [0, -3.8, z], [Math.sin(a * DEG), -Math.cos(a * DEG), 0]); const at = patchOn(f, p, [0, 0, 1], r); runes(S, `chest rune ${i}${j}`, RUNES[(i + j * 2) % 5], { at: (u, v) => at(a > 0 ? -u : u, v), size: 1, w: 0.17, lift: 0.1, skin: sk }); }));
  for (const [n, l] of Object.entries(LEG)) if (n[0] !== 'B') { const o = Math.sign(l.hip[0]); const { p } = out(f, add(l.knee, [0, 0, 0.4]), [o, -0.35, 0]); const at = patchOn(f, p, [0, 0, 1], 1.15); runes(S, `leg rune ${n}`, RUNES[n[0] === 'F' ? 2 : 1], { at, size: 1, w: 0.17, lift: 0.08, skin: sk }); }
}

const lipZ = (x) => -1.55 + 0.05 * x * x;
function head(S) {
  const f = field([-4.6, -7.0, -3.7], [4.6, 4.0, 4.0], 0.115);
  f.add(ell([3.05, 2.9, 2.65], [0, 0.4, 0.55])); f.add(ell([3.15, 2.4, 1.7], [0, -0.4, -0.8]), 0.9);
  f.add(ell([2.1, 2.2, 1.4], [0, -2.9, -0.95]), 1.2); f.add(ell([1.5, 1.2, 0.9], [0, -4.6, -0.7]), 0.9);
  f.add(cone([0, -1.6, 1.5], [0, -4.8, -0.05], 1.15, 0.72), 0.9);
  f.add(both(cone([0.7, -3.5, 0.75], [2.75, -1.3, 1.9], 0.34, 0.5)), 0.45);
  f.add(both(ell([0.38, 0.4, 0.28], [0.64, -5.35, -0.36])), 0.3);
  f.add(both(lidOf(EYES, EYE_R, HEAD.k)), 0.16);
  f.sub(both(ell([0.13, 0.3, 0.1], [0.68, -5.68, -0.32], [unit([1, 0.5, 0.5]), unit([-0.4, 1, 0]), unit([-0.5, -0.2, 1])])), 0.08);
  const yc = -1.9; const xc = halfAt(f, lipZ, yc) - 0.14;
  const mouth = mouthOf(f, { lipZ, xc, yc, yb: 0.1, deep: 1.3 }); mouth.carve(); const gum = gums(mouth, lipZ, 0.1);
  S.surface('head', f, {
    tris: 4200, place: headPlace, whole: true, crease: 0.55, ao: 0.32, error: 0.02, colour: 1.4, skin: headW,
    paint: (p, n, { cav, ridge }) => {
      const inn = gum(p, n); if (inn) return inn;
      const a = Math.abs(p[0]); if (Math.hypot((a - 0.69) / 0.18, (p[1] + 5.55) / 0.3, (p[2] + 0.33) / 0.11) < 1) return { m: 'ink', s: 0.2 };
      const brow = ss(1.0, 0.4, Math.hypot((a - 1.8) / 1.4, (p[2] - 1.5 - 0.5 * (a - 1.8)) / 0.5)) * ss(-0.6, -1.6, p[1]); const nose = ss(1.4, 0.3, Math.hypot(a / 1.3, (p[2] + 0.1) / 0.75)) * ss(-3.0, -4.0, p[1]);
      const fold = p[1] < -1.4 && p[2] > 0.1 && a < 1.7 ? 0.16 * ss(0.75, 1, Math.sin((p[2] - 0.45 * a) * 7)) : 0;
      return { m: 'skin', s: 0.58 + 0.17 * n[2] + 0.2 * brow + 0.2 * nose - 0.6 * cav + 0.22 * (ridge - 0.25) - fold - 0.1 * ss(-1.2, -2.6, p[2]) - 0.1 * ss(1.0, 3.0, p[1]) };
    },
  });
  jawOf(S, mouth, lipZ, { yc, deep: 1.3, place: headPlace, fur: 'skin', tone: 0.6, tris: 640, chin: [[ell([1.3, 1.1, 0.6], [0, -4.0, -2.2]), 0.5]] });
  fangs(S, mouth, lipZ, headPlace, HEAD.k, pair([[16, 0.6, 0.17, 1], [36, 0.85, 0.2, 1], [26, 0.6, 0.17, 0]]));
  dragonEyes(S, EYES, { r: EYE_R, brow: (x) => 0.42 + 0.34 * x, slit: 0.15, lash: 0.26 });
  // the spines behind the cheeks, dipped in red
  for (const s of SIDES) { const o = sideOf(s); [[[2.5, 0.7, 1.1], [1, 0.75, 0.62], 2.7, 0.62], [[2.75, 0.5, 0.0], [1, 0.7, 0.12], 2.6, 0.62], [[2.6, 0.5, -1.0], [1, 0.8, -0.35], 1.9, 0.5]].forEach(([a, d, L, r], i) => { const D = unit([d[0] * o, d[1], d[2]]); const q = [a[0] * o, a[1], a[2]]; S.sweep(`spine ${s}${i}`, { pts: [0, 0.5, 1].map((t) => headPlace.p(add(add(q, mul(D, L * t)), [0, 0, 0.3 * t * t]))), seg: 6, sides: 7, up: [0, -1, 0.3], width: (t) => HEAD.k * r * (1 - t ** 1.4) + 0.03, ease: (u) => [0, 0.3, 0.55, 0.57, 0.75, 0.9, 1][Math.round(u * 6)], ao: 0.35, paint: ({ t, top }) => (t > 0.56 ? { m: 'red', s: 0.7 + 0.2 * top } : { m: 'skin', s: 0.46 + 0.2 * top + 0.1 * t }), skin: headW }); }); }
  return f;
}

/** One file of bark plates from between the eyes over the crown, a spiral on each temple. */
function crown(S, f, R) {
  const H = headPlace; const c = [0, 0.4, 0.4]; const jit = (a) => (R() * 2 - 1) * a;
  [[-56, 1.0, 1.35, 0.5], [-27, 1.75, 1.7, 0.95], [6, 2.05, 1.75, 1.1], [38, 2.1, 1.75, 1.15], [70, 2.1, 1.75, 1.15], [101, 2.0, 1.6, 1.1], [128, 1.8, 1.4, 1.0]].forEach(([deg, a, b, h], i) => { const { p, n } = out(f, c, [0, Math.sin(deg * DEG), Math.cos(deg * DEG)]); cobble(S, `crown ${i}`, { at: H.p(add(p, mul(n, -0.08))), n: H.n(n), up: H.n([0, Math.cos(deg * DEG), -Math.sin(deg * DEG)]), a, b, h, square: i === 0 ? 2 : 3.2, seed: 50 + i * 2.3, tone: jit(0.05), skin: headW, sides: 14 }); });
  for (const o of [1, -1]) for (const [i, q] of [[2.95, 0.0, 1.35], [3.15, -0.25, 0.1]].entries()) { const at = patchOn(f, [o * q[0], q[1], q[2]], [0, 0, 1], 0.55); runes(S, `temple ${o}${i}`, RUNES[i ? 0 : 3], { at: (u, v) => { const g = at(o < 0 ? -u : u, v); return { p: H.p(g.p), n: H.n(g.n) }; }, size: 1, w: 0.17, lift: 0.08, skin: headW }); }
}

function antlers(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (l) => l.map((q) => [q[0] * o, q[1], q[2]]); const x1 = (q) => [q[0] * o, q[1], q[2]]; const sk = (p) => { const w = ss(27.6, 29.6, p[2]); return [['head', 1 - w], [`twig${s}`, w]]; };
    antler(S, `antler ${s}`, { beam: X([[2.8, -5.6, 26.6], [4.6, -5.2, 28.8], [7.4, -4.6, 30.6], [9.4, -4.2, 33.4], [9.0, -4.2, 38.4]]), r: 1.3, tip: 0.3, skin: sk, tines: [[0.22, x1([3.9, -5.6, 33.4]), x1([-0.5, 0, 0.3])], [0.44, x1([12.6, -4.0, 30.4]), [0, 0, -0.7]], [0.62, x1([6.4, -4.8, 36.4]), x1([-0.5, 0, -0.5])], [0.7, x1([13.0, -3.6, 36.6]), x1([0.7, 0, -0.8])], [0.86, x1([10.8, -4.0, 39.4]), [0, 0, 0]]] });
    // twigs off the tines
    for (const [i, [a, b]] of [[[11.0, -4.05, 29.9], [13.2, -3.8, 32.4]], [[7.2, -4.5, 34.6], [4.8, -5.0, 37.2]], [[11.8, -3.75, 34.2], [14.2, -3.4, 34.0]]].entries()) S.sweep(`antler twig ${s}${i}`, { pts: [x1(a), lerp3(x1(a), x1(b), 0.55), x1(b)], seg: 3, sides: 5, up: [0, -1, 0], width: (t) => mix(0.5, 0.28, t), ao: 0.4, paint: ({ t, n }) => ({ m: 'wood', s: 0.62 + 0.14 * t + 0.1 * n[2] }), skin: sk });
  }
}

/** The wing: an arm of stems and two tiers of leaves, the long ones behind. */
function wing(S, s) {
  const o = sideOf(s); const X = (p) => [p[0] * o, p[1], p[2]]; const face = X(unit([0.3, -1, 0.1])); const e = J.wing2.L;
  const sk = (p) => { const w = ss(2.6, 4.6, Math.abs(p[0])); const f = ss(-2.4, 2.8, (Math.abs(p[0]) - e[0]) * 0.72 + (p[2] - e[2]) * 0.7); return [['chest', 1 - w], [`wing${s}`, w * (1 - f)], [`wing2${s}`, w * f]]; };
  const L = [
    [0.8, [22.0, 9.0, 36.0], 2.3, 1.7, 0.76], [0.7, [23.0, 9.2, 31.6], 2.5, 1.2, 0.77], [0.58, [21.6, 8.8, 27.0], 2.5, 0.8, 0.78], [0.47, [19.6, 8.2, 22.8], 2.4, 0.4, 0.78], [0.37, [17.0, 7.4, 19.2], 2.25, 0.1, 0.78], [0.27, [14.0, 6.4, 16.2], 2.0, -0.2, 0.78], [0.18, [10.8, 5.2, 13.9], 1.7, -0.4, 0.8],
  ];
  L.forEach(([t, b, W, up, from], i) => quill(S, `quill ${s}${i}`, { root: X(add(spline(ARM, t), [0, 0.25, -0.2])), tip: X(b), bow: X([-0.3 * up, 0, 0.8 * up]), W, face, skin: sk, edge: o, from, seg: 7, tone: 0.02 - 0.03 * i, notch: 0.3, wide: 0.5 }));
  [[0.7, [16.4, 5.0, 31.0], 1.9, 0.9, 0.72], [0.6, [16.2, 5.2, 26.8], 2.0, 0.7, 0.72], [0.5, [14.8, 5.0, 23.0], 2.0, 0.4, 0.73], [0.4, [12.8, 4.4, 19.6], 1.85, 0.2, 0.74], [0.3, [10.4, 3.6, 16.8], 1.6, 0, 0.76],
    [0.66, [12.6, 3.0, 28.6], 1.3, 0.5, 0.9], [0.56, [11.8, 3.0, 25.0], 1.4, 0.4, 0.9], [0.46, [10.4, 2.6, 21.6], 1.35, 0.2, 0.9], [0.34, [8.6, 1.8, 18.4], 1.2, 0, 0.9]].forEach(([t, b, W, up, from], i) =>
    quill(S, `covert ${s}${i}`, { root: X(add(spline(ARM, t), [0, i < 5 ? -0.35 : -0.8, 0])), tip: X(b), bow: X([-0.2 * up, -0.5, 0.6 * up]), W, face, skin: sk, edge: o, from, seg: 6, tone: i < 5 ? -0.05 * i : 0.06, notch: 0.3, wide: 0.5 }));
  S.sweep(`wing arm ${s}`, { pts: ARM.map(X), seg: 14, sides: 8, up: face, width: (t) => spline1([1.4, 1.2, 0.95, 0.7, 0.1], t), ao: 0.45, paint: ({ t, n }) => ({ m: 'leaf', s: 0.4 + 0.24 * t + 0.2 * n[2] }), skin: sk });
}

function tail(S, R) {
  const w = (t) => chainW('tail', TAIL_JOINTS, 'body', t); const rad = (t) => spline1(TAIL_R, t);
  S.sweep('tail', {
    pts: TAIL, seg: 26, sides: 12, up: [0, 0, 1], width: rad, ao: 0.45, skin: (p, { t }) => w(t),
    bump: (t) => 0.1 * ss(0.5, 1, (t * 9) % 1), paint: ({ t, n }) => { const r = (t * 9) % 1; return { m: 'skin', s: 0.56 + 0.2 * n[2] - 0.16 * r - 0.22 * ss(0.14, 0, r) }; },
  });
  const st = add(FLOWER.at, mul(FLOWER.n, -0.5)); S.sweep('stem', { pts: [spline(TAIL, 0.93), add(TAIL[4], [0.4, 0.5, 0.6]), add(st, [-0.1, 1.4, -2.4]), st], seg: 10, sides: 8, up: [0, -1, 0], width: (t) => mix(1.15, 0.7, t), ao: 0.4, paint: ({ t, n }) => ({ m: 'skin', s: 0.46 + 0.16 * n[2] + 0.1 * t }), skin: (p, { t }) => { const f = ss(0.2, 0.55, t); return [['tail3', 1 - f], ['flower', f]]; } });
  for (let i = 0; i < 7; i++) for (const k of i < 6 ? [1, -1] : [0]) { const t = 0.16 + i * 0.115; const c = spline(TAIL, t); const tan = unit(sub(spline(TAIL, t + 0.02), spline(TAIL, t - 0.02))); const sd = unit(cross(tan, [0, 0, 1])); const n = unit(add(across([0, 0, 1], tan), mul(sd, k * 0.78))); const r = rad(t); const q = cobble(S, `tail stone ${i}${k}`, { at: add(c, mul(n, r * 0.86)), n, up: tan, a: r * (k ? 0.62 : 0.7), b: 1.5 - 0.08 * i, h: 0.8 - 0.04 * i, seed: 90 + i * 3 + k, tone: (R() - 0.5) * 0.1, sides: 10, skin: () => w(t) }); if (k && i < 5) runes(S, `tail rune ${i}${k}`, RUNES[(i + (k > 0 ? 0 : 2)) % 5], { at: q, size: 0.5, w: 0.11, skin: () => w(t) }); }
}

/**
 * An open flower with a face on both sides: `petals` pointed petals round a domed heart, a darker ring of them behind, `r` across.
 * Florasage's sunflowers are the same flower with other numbers.
 */
export function flower(S, name, { at, n, up = [0, 0, 1], r, petals = 8, heart = 0.27, cup = 0.1, W = 0.3, skin, second = true, seg = 5, both: two = true, m = 'petal', hm = 'seed', warm = 0 }) {
  const N = unit(n); const U = across(up, N); const V = cross(U, N); const dir = (a) => add(mul(U, Math.cos(a)), mul(V, Math.sin(a)));
  const ringOf = (nm, off, R0, w, back, tone) => { for (let i = 0; i < petals; i++) { const a = ((i + off) / petals) * Math.PI * 2; const d = dir(a); const p = (t) => add(add(at, mul(d, R0 * t)), mul(N, r * (cup * (t ** 2) * 1.6 - back)));
    blade(S, `${name} ${nm}${i}`, { pts: [0.16, 0.45, 0.75, 1].map(p), up: N, wl: (t) => w * (t < 0.42 ? mix(0.55, 1, ss(0, 0.42, t)) : 1 - ((t - 0.42) / 0.58) ** 1.6) + 0.01, thick: (t) => w * 0.22 * (1 - 0.7 * t), xs: [-1, -0.45, 0, 0.45, 1], hs: [0.5, 0.1, 1, 0.1, 0.5], seg, ao: 0.25, skin,
      paint: ({ t, k, face }) => ({ m, s: clamp((k === 1 || k === 2 ? 0.2 : 0.42) + 0.62 * ss(0.12, 0.85, t) - (k === 2 ? 0.07 : 0) - (face < 0 ? 0.08 : 0) + tone + warm), glow: 0.06 }) }); } };
  if (second) ringOf('under', 0.5, r * 0.8, r * W * 0.7, 0.05, -0.3);
  ringOf('petal', 0, r, r * W, 0, 0);
  // the heart: a dome of seeds in a honeycomb
  for (const sd of two ? [1, -1] : [1]) {
    const v = []; const T = []; const H = r * heart; const rows = [0, 0.3, 0.6, 0.85, 1]; const M = 2 * Math.max(5, Math.round(petals * 0.75)); const M2 = mul(N, sd);
    const pt = (q, i) => { const a = (i / M) * Math.PI * 2; return { p: add(add(at, mul(dir(a), H * q)), mul(M2, H * Math.sqrt(1 - q * q) * 0.5 + r * 0.02)), n: unit(add(M2, mul(dir(a), q * 0.9))) }; };
    for (let j = 1; j < rows.length; j++) for (let i = 0; i < M; i++) { const o = v.length; const s = j === 4 ? 0.18 : (i + j) % 2 ? 0.88 : 0.46; for (const g of [pt(rows[j - 1], i), pt(rows[j], i), pt(rows[j], i + 1), pt(rows[j - 1], i + 1)]) v.push({ ...g, m: hm, s, ao: 0.1, skin: skin(g.p) }); T.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    for (let t = 0; t < T.length; t += 3) if (dot(cross(sub(v[T[t + 1]].p, v[T[t]].p), sub(v[T[t + 2]].p, v[T[t]].p)), v[T[t]].n) < 0) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
    mesh(S, `${name} heart ${sd}`, v, T);
  }
}

// Umbrit (Dark / Ghost, first of its line): a hood with nobody in it but two round lights. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a big round hood of grey-plum cloth, its opening a shield, pointed above and below, with a rolled lighter hem; inside only a deep violet dark
// and two round white eyes, wide apart; the hood's tip flops over behind to its left; under a dark crease at the neck a bell of a cloak in long folds, blown back
// to its left, torn to points; grey smoke curls out from under the rags and trails the same way; two arms as thin as twigs. The back is hood and cloak, plain.
// The stance is the game's: facing -Y, afloat on its smoke.
//
// Voidraith grows out of it and borrows from here: hoodOf, polySd, twig, smoke.
import { DEG, add, clamp, cone, ell, field, lerp3, mix, mul, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { eyesOn, folded, gown, handAxes, limb, lr, on, quarters } from './darkone.mjs';
import { SIDES, sideOf } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';

const RAMPS = {
  cloth: [[0, '#140c14'], [0.2, '#2c212c'], [0.42, '#483b48'], [0.62, '#5e525f'], [0.82, '#7a7079'], [1, '#a29aa0']],
  robe: [[0, '#160c12'], [0.2, '#33232b'], [0.42, '#544249'], [0.62, '#6c5a61'], [0.82, '#867a7f'], [1, '#aca2a4']],   // the cloak hangs in the game's blue shade
  void: [[0, '#07050c'], [0.5, '#1a1322'], [1, '#33283f']],
  eye: [[0, '#8f979c'], [0.35, '#c4cfd0'], [0.7, '#e4eeec'], [1, '#ffffff']],
  twig: [[0, '#120d18'], [0.5, '#2f2637'], [1, '#5a5064']],
  smoke: [[0, '#2a212a'], [0.3, '#443b43'], [0.6, '#625a62'], [0.85, '#827a80'], [1, '#a09a9e']],
};

/** Signed distance to a closed outline [[x, z], …]: below 0 inside. */
export function polySd(P) {
  return (x, z) => {
    let d = 1e9; let s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[i]; const [bx, bz] = P[j]; const ex = bx - ax; const ez = bz - az; const wx = x - ax; const wz = z - az; const t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez)); d = Math.min(d, (wx - ex * t) ** 2 + (wz - ez * t) ** 2); const c = [z >= az, z < bz, ex * wz > ez * wx]; if (c.every(Boolean) || c.every((q) => !q)) s = -s; } return s * Math.sqrt(d);
  };
}
/** A closed outline from its left half, from top to bottom, rounded by a spline. */
export const outline = (half, n = 40) => { const P = [...half, ...half.slice(1, -1).reverse().map(([x, z]) => [-x, z])]; const L = [P[P.length - 2], P[P.length - 1], ...P, P[0], P[1]]; const m = L.length - 1; return Array.from({ length: n }, (_, i) => spline(L, (2 + (i / n) * P.length) / m)); };

/**
 * A hood over nobody: `masses` [[prim, k], …] its outside, `half` the left half of its opening [[x, z], …] top to bottom, `deep` the y the opening is cut back to, `rim` how thick
 * its rolled hem is, `tip` { pts, r } the point that flops over. crease(x, y, z) pushes folds. Everything on `skin`; returns its field and the outline's distance.
 */
export function hoodOf(S, { lo, hi, h = 0.24, masses, half, deep, rim = 0.62, tip, crease = () => 0, skin, tris = 3000, m = 'cloth', tone = 0, lining = 0.1 }) {
  const f = field(lo, hi, h); for (const [q, k] of masses) f.add(q, k);
  const O = outline(half); const sd = polySd(O); const N = 14; const P = Array.from({ length: N + 1 }, (_, i) => spline(tip.pts, i / N)); const r = (i) => { const x = (i / N) * (tip.r.length - 1); const a = Math.min(tip.r.length - 2, Math.floor(x)); return mix(tip.r[a], tip.r[a + 1], x - a); };
  for (let i = 0; i < N; i++) f.add(cone(P[i], P[i + 1], r(i), r(i + 1)), i < 3 ? 1.8 : 0.5);
  f.warp(lo, hi, (x, y, z) => crease(x, y, z));
  // the hem lies on the cloth itself, found before the hole is cut
  const R = O.map(([x, z]) => { let y = lo[1] + h; while (y < deep + 3 && f.at(x * 1.03, y, z) > 0) y += 0.08; return [x * 1.05, y + 0.1, z]; });
  f.sub({ lo, hi, d: (x, y, z) => Math.max(sd(x, z), y - deep) }, 0.3);
  for (let i = 0; i < R.length; i++) f.add(cone(R[i], R[(i + 1) % R.length], rim, rim), 0.35);
  S.surface('hood', f, {
    tris, crease: 1.1, ao: 0.45, whole: true, colour: 1.3, error: 0.025, skin,
    paint: (p, n, { cav, ridge }) => { const e = sd(p[0], p[2]); const front = p[1] < deep + 1; if (front && e < -0.12 && n[1] > -0.75 && ridge < 0.6) return { m, s: lining }; const hem = front ? Math.exp(-(((e - 0.35) / 0.55) ** 2)) : 0; return { m, s: 0.44 + tone + 0.17 * n[2] - 0.6 * cav + 0.5 * (ridge - 0.3) + 0.2 * hem + 0.16 * ss(0.35, 0.95, n[2]) - 0.22 * ss(0.9, 2.2, e) * ss(3.6, 2.2, e) * 0.6 * ss(deep + 1, deep - 1.5, p[1]) }; },
  });
  return { f, sd };
}

/** A twig: a thin crooked limb through `pts`, `r` thick at the root, sharp at the end. */
export const twig = (S, name, pts, r, skin, { m = 'twig', s = 0.45, seg = 9, end = 0.12 } = {}) => S.sweep(name, { pts, seg, sides: 6, up: [0, -1, 0.2], caps: false, whole: true, ao: 0.25, width: (t) => r * mix(1, end, t ** 1.3) * (1 + 0.14 * Math.sin(t * 17 + r * 9)), paint: ({ top, t }) => ({ m, s: s + 0.2 * top + 0.12 * t }), skin });

/**
 * A shred of smoke: thin, flat, it lies along the ground, thins, and hooks over at its end. `a` the angle it leaves the middle `c` at (0 ahead, 90 its left), from the radius `r0` at height
 * `z0`, `L` long, bending towards `wind`, down to `z1`; `hook` its last curl.
 */
export function shred(S, name, { a, r0, z0, L, z1, w = 1, hook = 1, c = [0, 0], wind = [0.45, 0.9], pull = 1.2, skin, m = 'smoke', s = 0.5, seg = 9 }) {
  const d = [Math.sin(a * DEG), -Math.cos(a * DEG)]; const g = unit([d[0] + pull * wind[0], d[1] + pull * wind[1], 0]); const q = [-g[1], g[0]]; const at = (u, v, z) => [c[0] + d[0] * r0 + g[0] * u + q[0] * v, c[1] + d[1] * r0 + g[1] * u + q[1] * v, z];
  const h = hook; const pts = [[c[0] + d[0] * r0 * 0.55, c[1] + d[1] * r0 * 0.55, z0 + 1.6], at(0, 0, z0), at(L * 0.35, 0.35 * h, mix(z0, z1, 0.75)), at(L * 0.7, -0.3 * h, z1), at(L * 0.95, 0.4 * h, z1 + 0.5 * Math.abs(h)), at(L * 0.92, 1.0 * h, z1 + 1.1 * Math.abs(h))];
  S.sweep(name, { pts, seg, sides: 6, up: (t) => unit([d[0] * (1 - t), d[1] * (1 - t), 0.4 + t]), round: 0.7, caps: false, whole: true, occludes: false, ao: 0.25, width: (t) => w * (0.75 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.5))) * (1 - t ** 2.4) * (1 + 0.16 * Math.sin(t * 19 + a)) + 0.03, thick: (t) => 0.55 * w * (1 - t ** 2) + 0.03, paint: ({ t, side, top }) => ({ m, s: s - 0.3 * ss(0.3, 0, t) + 0.14 * top - 0.12 * Math.abs(side) ** 2 + 0.1 * Math.sin(t * 13 + a) + 0.16 * t }), skin });
}

// ---- Umbrit -----------------------------------------------------------------------------------------------------------

const HC = [0, 0, 30.0]; const VOID = [[ell([16, 16, 16], [0, 10.3, 28.6]), 0]];
export const EYE_R = [1.85, 0.75, 1.9];
export const EYES = eyesOn(VOID, 3.05, 28.4, 0, -0.12);
const TIP = { pts: [[1.6, 2.4, 34.4], [3.8, 5.4, 36.4], [6.6, 8.8, 37.4], [9.8, 11.6, 35.2]], r: [5.0, 3.4, 1.9, 0.4] };
export const J = {
  body: [0, 0.8, 12], chest: [0, 0.8, 18], head: [0, 0.6, 22.4], tip1: [3.8, 5.4, 36.0], tip2: [6.6, 8.8, 37.2],
  shoulder: lr([6.0, 0.2, 18.4]), elbow: lr([10.8, -0.6, 16.4]), wrist: lr([12.6, -2.2, 12.4]),
  cloakF: [0, -3, 18], cloakB: [0, 3.4, 18], cloakL: [3.4, 0, 18], cloakR: [-3.4, 0, 18], smoke1: [0.6, 1.6, 8.4], smoke2: [2.4, 6.0, 4.0],
};
export const HANDS = Object.fromEntries(SIDES.map((s) => [s, handAxes([sideOf(s) * 0.1, -0.25, -1], [sideOf(s) * 0.8, -0.5, 0.1])]));
const mid = (z) => [1.5 * ss(18, 3, z), 0.6 + 3.4 * ss(20, 3, z) ** 1.3];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  hood(S); cloak(S); arms(S);
  return S.finish({ aoGain: 0.55, lift: 0.16, cull: 0.003 });
}

function hood(S) {
  const W = (p) => { const g = 0.6 * p[0] + 0.8 * p[1]; const u = ss(5.8, 9.2, g) * ss(32.6, 34.4, p[2]); const b = ss(9.6, 12.2, g) * u; return [['head', 1 - u], ['tip1', u - b], ['tip2', b]]; };
  hoodOf(S, {
    lo: [-11, -11.2, 18.6], hi: [12, 14, 42.4], masses: [[ell([9.4, 9.0, 9.2], HC), 0], [cone([0, 0.6, 25.4], [0, 0.8, 20.6], 7.4, 5.4), 2.0]], half: [[0, 35.6], [3.4, 33.6], [5.9, 30.8], [6.7, 28.0], [5.7, 25.0], [3.0, 22.6], [0, 21.5]], deep: -2.6, rim: 0.66, tip: TIP, skin: W, tris: 3300,
    // folds that run from the brow back over the crown, and up from the neck
    crease: (x, y, z) => { const a = Math.atan2(x, z - 27); const top = ss(28, 33, z) * ss(-7.5, -3, y); const low = ss(27.5, 23, z); const g = Math.atan2(x, -(y - 0.6)); return 0.3 * top * Math.sin(a * 6 + 0.45 * y) * ss(8, 3, y) + 0.34 * low * Math.sin(g * 8 + 0.7 * z) - 0.25 * ss(1.2, 0, Math.abs(z - 21.6)); },
  });
  const v = field([-9, -7.2, 19], [9, 1, 38.4], 0.4); v.add(ell([8.3, 8.0, 8.5], [0, 0, 29.0])); v.and(VOID[0][0], 0.3); v.and({ d: (x, y) => y - 0.2 });
  S.surface('void', v, { tris: 500, ao: 0.1, whole: true, occludes: false, colour: 1, skin: on('head'), paint: (p) => ({ m: 'void', s: 0.42 + 0.34 * Math.exp(-(((p[2] - 28.2) / 3.4) ** 2)) - 0.03 * Math.abs(p[0]) }) });
  roundEyes(S, EYES, EYE_R);
}
/** Two round lights in the dark, their lids the dark itself; shut they are a short line of the same light, happy an arch. */
export function roundEyes(S, E, r, { glow = 0.36, m = 'eye', w = 0.3 } = {}) {
  for (const s of SIDES) {
    const o = sideOf(s); const [rx, ry, rz] = r;
    glassEye(S, `eye ${s}`, E[s], o, { r: [rx, rz], depth: ry, joint: `eye${s}`, k: 0.99, rim: { m, s: 0.25, glow: glow * 0.5 }, layers: [{ at: [0, 0], r: [rx * 0.86, rz * 0.86], m, s: 0.8, glow }] });
    if (process.env.LOOK) continue;
    const at = ([x, z]) => add(add(E[s].at, mul(E[s].axes[1], -ry * 0.75)), add(mul(E[s].axes[0], x * o * rx), mul(E[s].axes[2], z * rz)));
    for (const [n, P] of [['shut', [[-0.9, -0.05], [-0.3, -0.22], [0.35, -0.28], [0.95, -0.24]]], ['happy', [[-1.0, -0.5], [-0.5, 0.15], [0, 0.38], [0.5, 0.15], [1.0, -0.5]]]]) S.sweep(`${n} ${s}`, { pts: P.map(at), seg: 9, sides: 6, up: mul(E[s].axes[1], -1), width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.6, ao: 0, occludes: false, paint: () => ({ m, s: 0.7, glow: glow * 0.8 }), skin: on(`${n}${s}`) });
  }
}

function cloak(S) {
  const four = quarters('cloak', 'chest', 18.6, 9.5, [0.6, 1.4]);
  gown(S, 'cloak', {
    z0: 2.6, z1: 22.4, R: [12.2, 11.2, 9.9, 8.7, 7.7, 6.9, 5.7], mid, sy: 0.92, twist: -2.2, th: 0.7, depth: 0.62, h: 0.27, tris: 4200, lo: [-13, -11, 1.4], hi: [16.4, 18.6, 23.4], skin: four, crease: 1.1,
    V: [[-34, 0.5], [26, 0.9], [58, 0.4], [120, 0.7], [152, 0.45], [214, 0.8], [248, 0.4], [292, 0.6]], cut: (i) => 6.6 + (i % 3) * 1.1,
    E: [[-28, 3.2], [2, 1.6], [26, 3.6], [54, 2.0], [84, 4.6], [112, 3.0], [140, 5.0], [168, 3.2], [196, 4.6], [222, 2.0], [250, 3.6], [276, 1.8], [304, 3.4]],
    paint: (p, n, q) => (q.inside ? { m: 'robe', s: 0.05 } : folded('robe', n, q, 0.04 - 0.16 * ss(19.4, 21.6, p[2]) + 0.1 * ss(1.0, 0.2, q.edge) - 0.08 * ss(6, 2, p[2]))),
  });
  // rags that stream off behind on its left
  [[104, 3.0, 6.6, 6.2, 0.05], [132, 3.4, 8.6, 7.6, 0], [158, 3.0, 6.8, 5.2, 0.04]].forEach(([a, w, L, z1, tone], i) => {
    const d = [Math.sin(a * DEG), -Math.cos(a * DEG)]; const g = unit([d[0] + 0.5, d[1] + 0.8, 0]); const c = mid(9); const root = quarters('cloak', 'chest', 18.6, 9.5, [0.6, 1.4]); const at = (r, u, z) => [c[0] + d[0] * r + g[0] * u, c[1] + d[1] * r + g[1] * u, z];
    S.sweep(`rag ${i}`, { pts: [at(3.2, 0, 17.0), at(7.7, 0.2, 11.6), at(9.4, L * 0.42, mix(11, z1, 0.7)), at(9.8, L, z1)], seg: 9, sides: 8, up: (t) => unit([d[0], d[1], 0.3 + 1.2 * t]), round: 0.5, whole: true, caps: false, ao: 0.4, width: (t) => w * (0.12 + 0.88 * ss(0.08, 0.42, t)) * (1 - t ** 2) * (1 + 0.16 * Math.sin(t * 17 + i)) + 0.03, thick: (t) => 0.7 * (1 - t ** 2) + 0.03, paint: ({ side, top, t }) => ({ m: 'robe', s: 0.36 + tone + 0.14 * top + 0.1 * Math.cos(side * 5 + i) - 0.12 * Math.abs(side) ** 3 + 0.08 * t }), skin: (p, { t }) => { const k = ss(0.3, 0.8, t); return [...root(p).map(([j, q]) => [j, q * (1 - k)]), ['cloakB', 0.5 * k], ['cloakL', 0.5 * k]]; } });
  });
  // the smoke it stands on
  const Ws = (p) => { const b = ss(3.5, 8.5, p[1]) * ss(6, 3.4, p[2]); const a = ss(9.4, 6.8, p[2]); return [['body', 1 - a], ['smoke1', a * (1 - b)], ['smoke2', a * b]]; };
  const g = field([-8.6, -7.4, -0.2], [13, 15.4, 9], 0.36); g.add(ell([6.6, 6.0, 2.8], [1.6, 2.8, 4.4])); g.add(ell([5.4, 5.4, 1.8], [3.2, 6.2, 2.8]), 1.6); g.warp(g.lo, g.hi, (x, y, z) => 0.5 * Math.sin(x * 0.9 + 0.8 * Math.sin(y * 0.8)) * Math.sin(y * 0.8 + z * 1.1 + 1));
  S.surface('mist', g, { tris: 700, ao: 0.3, whole: true, occludes: false, skin: Ws, paint: (p, n, { cav }) => ({ m: 'smoke', s: 0.22 + 0.14 * n[2] - 0.3 * cav + 0.12 * Math.sin(p[0] * 1.3 + p[1] * 0.7) }) });
  [[-14, 6.2, 5.0, 0.9, 1.1, 1.0], [-38, 7.0, 4.2, 2.2, 0.8, -0.9], [-64, 7.4, 6.4, 0.7, 1.1, 1.0], [14, 6.6, 5.4, 2.0, 0.8, 0.8], [36, 7.2, 6.8, 0.8, 1.2, -1.1], [60, 7.8, 5.6, 2.6, 0.9, 1.0], [80, 7.6, 8.2, 1.2, 1.25, 1.2], [104, 7.4, 6.6, 3.2, 0.85, -1.0], [122, 7.0, 9.4, 0.8, 1.3, 1.3], [142, 6.8, 7.4, 3.6, 0.9, 1.0], [160, 6.4, 9.2, 1.8, 1.2, -1.2], [180, 6.2, 6.8, 0.7, 1.1, 1.1], [-158, 6.6, 7.8, 3.0, 0.9, -1.0], [-134, 7.0, 6.0, 0.8, 1.15, 1.0], [-110, 7.4, 6.8, 2.4, 0.9, 1.0], [-86, 7.4, 4.6, 1.2, 1.0, -0.9]].forEach(([a, r0, L, z1, w, hook], i) => shred(S, `shred ${i}`, { a, r0, L, z1, w: w * 0.95, hook, z0: 5.0 + 0.6 * (i % 3), c: [1.2, 2.4], skin: Ws, s: 0.44 + 0.08 * (i % 3) }));
}

function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [a, b, c] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const F = HANDS[s]; const P = ([x, y, z]) => add(c, add(add(mul(F[0], x * o), mul(F[1], y)), mul(F[2], z)));
    limb(S, s, { a, b, c, r: [0.95, 0.68, 0.6], tris: 420, h: 0.17, soft: 0.8, base: 'chest', inner: 6.6, paint: (p, n, { cav }) => ({ m: 'twig', s: 0.5 + 0.2 * n[2] - 0.4 * cav + 0.1 * Math.sin(p[0] * 3 + p[2] * 2) }), prims: (f) => f.add(cone(lerp3(b, c, 0.02), add(b, [o * 0.7, 0.5, 0.7]), 0.6, 0.2), 0.3) });
    for (const [i, [x0, x1, y1, z1, x2, y2, z2]] of [[-0.35, -0.9, 1.7, 0.2, -0.8, 3.2, -0.5], [0.05, 0.1, 2.0, 0.3, 0.2, 3.8, -0.5], [0.4, 1.2, 1.3, -0.1, 1.5, 2.6, -0.9]].entries()) twig(S, `finger ${s}${i}`, [P([x0 * 0.6, -0.5, 0]), P([x0, 0.6, 0.05]), P([x1, y1, z1]), P([x2, y2, z2])], 0.46, (p) => { const g = ss(0.8, 2.2, sub(p, c).reduce((q, v, k) => q + v * F[1][k], 0)); return [[`hand${s}`, 1 - g], [`grip${s}`, g]]; }, { s: 0.5, seg: 6 });
  }
}

export default { build, J, EYES };

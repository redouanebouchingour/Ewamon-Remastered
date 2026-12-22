// Verdatide (Grass / Water, Mossling grown old and gone to sea): a turtle that carries a meadow. Sculpted, not a scad.
//
// From the sprite: a broad shell all overgrown, its plates only showing as furrows in the green, a thick rim that rises over the neck; tufts of
// grass along the whole ridge, flowers in little crowds, yellow, pink and blue, a few tall ones on stalks, grey stones lying about; under the hood an old,
// wrinkled sage-green head, plates drawn on the crown, dark stern eyes, a beak with a hooked point, and a beard of trailing weed down to the ground;
// four great flippers like leaves, mossy, crowds of barnacles on the front ones; a plastron like old wood; a small tail.
// The art turns the head to its left; the model looks ahead. The stance is the game's: facing -Y, propped up on its flippers.
import { DEG, across, add, cone, cross, ell, field, mix, mul, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { disk, line } from './glowtent.mjs';
import { SIDES, chainW, decal, mesh, rock, sideOf, skinBy, snap } from './lib/kit.mjs';
import { glassEye, openMouth } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';
import { RAMPS as MOSSLING, grass, onTop, shellOf, soft } from './mossling.mjs';
import { frameOf } from './snapling.mjs';
import { rayOut } from './venobulb.mjs';

const RAMPS = {
  moss: [[0, '#142210'], [0.2, '#2a4218'], [0.4, '#466424'], [0.6, '#668830'], [0.8, '#90ae44'], [1, '#c8d678']],
  grass: [[0, '#24421a'], [0.3, '#44702a'], [0.6, '#74a03a'], [0.85, '#a4c854'], [1, '#d8ee8c']],
  skin: [[0, '#1c2e1c'], [0.25, '#38543a'], [0.5, '#5c7c54'], [0.72, '#7e9e70'], [0.88, '#a0bc8c'], [1, '#ccdcb4']],
  fin: [[0, '#16280f'], [0.25, '#304c20'], [0.5, '#527234'], [0.72, '#78964a'], [0.88, '#9eb864'], [1, '#ccd894']],
  weed: [[0, '#26280e'], [0.3, '#4a5220'], [0.6, '#747c30'], [0.85, '#a0a44a'], [1, '#ccca78']],
  stone: [[0, '#34362f'], [0.35, '#64655c'], [0.65, '#92928a'], [1, '#c8c6ba']],
  shellfish: [[0, '#4a463c'], [0.35, '#867e6e'], [0.65, '#b8ae9a'], [1, '#ece2cc']],
  gold: [[0, '#a85c08'], [0.5, '#f4a81c'], [1, '#ffe06a']], rose: [[0, '#8c3074'], [0.5, '#dc78bc'], [1, '#ffbce4']], blue: [[0, '#2c509c'], [0.5, '#6496ec'], [1, '#b4d4ff']],
  wood: MOSSLING.wood, ink: [[0, '#060c08'], [0.6, '#142018'], [1, '#34483a']],
  eye: [[0, '#040806'], [0.4, '#14241c'], [0.7, '#34584a'], [1, '#7ca890']], white: [[0, '#a8b8a0'], [1, '#ffffff']], mouth: MOSSLING.mouth, tongue: MOSSLING.tongue,
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const limb = (n, [hx, hy, hz], [kx, ky, kz], [ax, ay, az]) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -0.8, FR: 0.8, BL: 0.7, BR: -0.7 }[n]; return [n, { hip: [o * hx, hy, hz], knee: [o * kx, ky + d * 0.4, kz], ankle: [o * ax, ay + d, az] }]; };
export const LEG = Object.fromEntries([...['FL', 'FR'].map((n) => limb(n, [11.6, -7.6, 11.4], [17.0, -11.4, 8.8], [21.0, -15.0, 3.6])), ...['BL', 'BR'].map((n) => limb(n, [11.0, 14.6, 10.8], [15.4, 17.6, 7.4], [18.0, 20.0, 3.0]))]);
const TIPS = { F: [27.0, -21.4, 0.9], B: [22.6, 25.6, 0.8] };
export const PIVOT = [0, 4, 15];
export const SHELL = shellOf({ c: [0, 4.0, 14.2], r: [18.2, 18.4, 16.6], flare: 1.5, thick: 4.8, rimZ: 4.0, rims: 18, hood: 4.2, hoodW: 8.0, puff: 0.95, seeds: [[0, -9.6, 1.2], [0, 0.6, 1.2], [0, 10.6, 1.2], [0, 18.8, 0.2], [10.8, -8.6, 0.2], [12.8, 1.8, 0.4], [11.0, 12.6, 0.2]] });
const HEAD = [[ell([5.7, 5.8, 5.1], [0, -21.4, 17.4]), 0], [ell([4.9, 4.4, 3.5], [0, -23.4, 15.2]), 2.2], [ell([2.7, 2.4, 2.1], [0, -26.6, 15.4]), 1.8]]; const skull = skinOf(HEAD);
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeOn(skull.front(sideOf(s) * 3.3, 17.9, -0.15, -40), sideOf(s), 0, 0.5)]));
const lipZ = (x) => 14.0 - 0.85 * Math.max(0, 1 - Math.abs(x) / 1.2) - 0.05 * x * x;
export const JAW = { hinge: [-20.8, 13.6], open: 22 };
/** Where a point of the shut jaw lies while the mouth is sculpted open. */
const swung = ([x, y, z]) => { const c = Math.cos(JAW.open * DEG); const s = Math.sin(JAW.open * DEG); const [hy, hz] = JAW.hinge; return [x, hy + (y - hy) * c - (z - hz) * s, hz + (y - hy) * s + (z - hz) * c]; };
export const J = { body: [0, 4, 15], head: [0, -14.0, 14.8], jaw: [0, ...JAW.hinge], garden: [0, 4, 30], beard: [swung([0, -25.0, 12.2]), swung([0, -25.4, 8.0])] };
const BONES = [['body', ell([12.6, 15.4, 4], [0, 4, 12.4])], ['head', ell([4.9, 4.8, 4.8], [0, -20.6, 16.4])], ...Object.entries(LEG).map(([n, l]) => [`leg${n}`, cone(l.hip, l.knee, 3.4, 3.0)])];
const bodyW = skinBy(BONES, 3.2); const B = () => [['body', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(909);
  const f = shell(S); trunk(S); flippers(S); beard(S, head(S), R); meadow(S, f, R);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

function shell(S) {
  const f = SHELL.field(0.4, [[ell([7.8, 9.6, 7.0], [0, -16.6, 13.4]), 0.8]]);
  f.warp(f.lo, f.hi, (x, y, z) => (z > 11 ? 0.2 * soft(x, y, z, 1.6) + 0.1 * soft(x, y, z, 3.2) : 0));
  S.surface('shell', f, {
    tris: 8200, crease: 1.1, ao: 0.45, whole: true, colour: 1.5, skin: B,
    paint: (p, n, { cav, ridge }) => {
      if (p[2] < 10.6 || (Math.hypot(p[0] / 7.9, (p[1] + 16.6) / 9.7, (p[2] - 13.4) / 7.1) < 1.05 && n[2] < 0.2)) return { m: 'moss', s: 0.06 };
      const { edge, id, up, rim } = SHELL.plate(p); const e = ss(0.05, 0.8, edge); const d = soft(...p, 3.0);
      return { m: 'moss', s: mix(0.08, (rim ? 0.44 : 0.52 + 0.12 * Math.max(-0.6, Math.min(0.9, up))) + 0.04 * Math.sin(id * 2.7) + 0.12 * n[2] + 0.07 * soft(...p, 0.9) + 0.08 * Math.sign(d) * ss(0.12, 0.4, Math.abs(d)), e) - 0.25 * cav + 0.14 * (ridge - 0.25) };
    },
  });
  const g = field([-16.6, -16.4, 5.2], [16.6, 24.4, 14.6], 0.4); g.add(ell([14.8, 18.0, 4.6], [0, 4, 10.6])); g.sub(rbox([18, 22, 2], [0, 4, 4.4], 0.1), 0.5); g.warp(g.lo, g.hi, (x, y, z) => 0.18 * Math.sin(z * 3.6 + 0.8 * Math.sin(x * 0.6 + y * 0.4)));
  S.surface('plastron', g, { tris: 900, crease: 0.7, ao: 0.4, skin: B, paint: (p, n, { cav }) => ({ m: 'wood', s: 0.42 + 0.16 * Math.sin(p[2] * 3.6 + 0.8 * Math.sin(p[0] * 0.6 + p[1] * 0.4)) - 0.4 * cav + 0.1 * n[2] }) });
  return f;
}

function trunk(S) {
  const f = field([-16, -19.4, 6], [16, 28.4, 21.4], 0.36); f.add(ell([12.4, 15.4, 3.4], [0, 4, 12.6])); f.add(cone([0, -6, 13.4], [0, -18.0, 15.4], 5.4, 4.8), 1.6); f.add(cone([0, 18, 11.4], [0, 26.4, 8.4], 2.6, 0.7), 1.2);
  for (const l of Object.values(LEG)) f.add(cone(mul([l.hip[0] * 0.7, l.hip[1], l.hip[2]], 1), l.hip, 3.6, 3.2), 1.2);
  f.warp([-7, -18.4, 7], [7, -9, 22], (x, y, z) => 0.16 * Math.sin(y * 3.4 + 0.8 * Math.sin(z * 0.9)));   // the folds of the neck
  S.surface('trunk', f, { tris: 1700, crease: 1.0, ao: 0.45, whole: true, skin: bodyW, paint: (p, n, { cav }) => ({ m: 'skin', s: 0.46 + 0.14 * n[2] - 0.6 * cav + 0.05 * soft(...p, 1.2) - 0.12 * ss(-0.1, -0.9, n[2]) }) });
}

/** A cone of lime with a dark mouth. */
function barnacle(S, name, { at, n, r, h, skin, turn = 0 }) {
  const N = unit(n); const x = across([1, 0.2, 0.1], N); const y = cross(N, x); const M = 9; const v = []; const T = []; const P = (q, z, i) => { const a = (i / M) * Math.PI * 2 + turn; const k = q * r * (1 + 0.07 * Math.sin(i * 2.4 + turn)); return add(at, add(add(mul(x, Math.cos(a) * k), mul(y, Math.sin(a) * k)), mul(N, z * h))); };
  const ring = (q0, z0, q1, z1, s, out) => { for (let i = 0; i < M; i++) { const o = v.length; const a = ((i + 0.5) / M) * Math.PI * 2 + turn; const d = add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); const nn = unit(add(mul(d, out), mul(N, 0.7))); for (const [q, z, k] of [[q0, z0, i], [q0, z0, i + 1], [q1, z1, i + 1], [q1, z1, i]]) { const p = P(q, z, k); v.push({ p, n: nn, m: s < 0.2 ? 'ink' : 'shellfish', s: s + (i % 2 ? -0.12 : 0.06) + 0.14 * nn[2], ao: 0.3, skin: skin(p) }); } T.push(o, o + 1, o + 2, o, o + 2, o + 3); } };
  ring(1, -0.15, 0.62, 1, 0.6, 1); ring(0.62, 1, 0.46, 0.9, 0.86, 0.1); ring(0.46, 0.9, 0.02, 0.5, 0.12, -0.6);
  for (let t = 0; t < T.length; t += 3) { const [a, b, c] = [v[T[t]], v[T[t + 1]], v[T[t + 2]]]; const g = cross(sub(b.p, a.p), sub(c.p, a.p)); if (g[0] * a.n[0] + g[1] * a.n[1] + g[2] * a.n[2] < 0) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]]; }
  mesh(S, name, v, T);
}

function flippers(S) {
  for (const [n, l] of Object.entries(LEG)) {
    const o = n[1] === 'L' ? 1 : -1; const F = n[0] === 'F'; const tip = [o * TIPS[n[0]][0], TIPS[n[0]][1] + (l.ankle[1] - (F ? -15 : 20)), TIPS[n[0]][2]]; const k = F ? 1 : 0.78;
    const pts = [add(l.hip, [-o * 2, 0, 0.4]), l.hip, l.knee, l.ankle, add(mul(add(l.ankle, tip), 0.5), [0, 0, -0.3]), tip]; const W = [3.8, 4.4, 4.9, 4.7, 3.4, 0.35].map((v) => v * k); const H = [3.4, 3.2, 2.7, 1.9, 1.15, 0.25].map((v) => v * k);
    const up = unit([o * (F ? 0.42 : 0.3), F ? -0.2 : 0.2, 1]); const w = (t) => { const a = ss(0.02, 0.14, t); const b = ss(0.3, 0.5, t); const c = ss(0.52, 0.68, t); return [['body', 1 - a], [`leg${n}`, a * (1 - b)], [`shin${n}`, a * b * (1 - c)], [`foot${n}`, a * b * c]]; };
    S.sweep(`flipper ${n}`, { pts, seg: 26, sides: 14, up, ao: 0.4, whole: true, width: (t) => spline1(W, t), thick: (t) => spline1(H, t), bump: (t, a) => 0.035 * Math.sin(t * 38 + 2.2 * Math.sin(a * 2)) * ss(0.1, 0.3, t), skin: (p, { t }) => w(t),
      paint: ({ t, side: x, top, p }) => { const v = Math.sin(t * 38 + 2.2 * x); const d = soft(p[0], p[1], p[2], 1.9); return { m: 'fin', s: 0.44 + 0.16 * top - 0.2 * Math.abs(x) ** 3 + 0.09 * v + 0.16 * Math.sign(d) * ss(0.05, 0.3, Math.abs(d)) - 0.1 * ss(0.85, 1, t) }; } });
    // a crowd of barnacles along the leading edge of the arms
    if (!F) continue; const B0 = [[0.4, -0.55, 1.35], [0.46, -0.25, 1.05], [0.47, -0.8, 1.0], [0.53, -0.5, 1.5], [0.59, -0.2, 1.05], [0.6, -0.78, 1.15], [0.65, -0.46, 1.2], [0.36, -0.2, 0.8], [0.71, -0.7, 0.85], [0.52, 0.02, 0.75]];
    B0.forEach(([t, x, r], i) => { const c = spline(pts, t); const tan = unit(sub(spline(pts, t + 0.01), spline(pts, t - 0.01))); const U = across(up, tan); const b = cross(tan, U); const q = x * (b[1] > 0 ? 1 : -1); const s2 = Math.sqrt(Math.max(0, 1 - x * x)); const at = add(c, add(mul(b, q * spline1(W, t)), mul(U, s2 * spline1(H, t) * 0.96))); const nn = unit(add(mul(b, (q / spline1(W, t)) * 2.4), mul(U, s2 / spline1(H, t) * 2.4))); barnacle(S, `barnacle ${n}${i}`, { at, n: nn, r: r * 1.32, h: 0.6 + 0.42 * r, turn: i * 1.3, skin: () => w(t) }); });
  }
}

function head(S) {
  const I = frameOf([0, 0, 0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]]); const on = () => [['head', 1]]; const look = !!process.env.LOOK;
  const f = field([-7.4, -30.8, 9.2], [7.4, -12.6, 24], 0.18); for (const [q, k] of HEAD) f.add(q, k); f.add(cone([0, -15, 15.4], [0, -19.6, 16.2], 4.6, 4.7), 1.5);
  f.add(cone([0, -28.4, 15.5], [0, -28.9, 14.0], 1.1, 0.35), 0.8);   // the hook of the beak
  for (const s of SIDES) { const E = EYES[s]; const o = sideOf(s); const X = (a, c, k) => skull.front(o * a, c, k, -40).p; f.add(cone(X(1.7, 19.7, 0.05), X(4.7, 19.7, 0.05), 0.7, 0.85), 0.7); f.add(ell([2.1, 0.7, 1.75], E.at, E.axes), 0.5); f.add(cone(X(2.0, 16.0, -0.2), X(4.6, 16.4, -0.25), 0.4, 0.5), 0.4); }
  f.warp(f.lo, f.hi, (x, y, z) => 0.05 * Math.sin(y * 4.4 + 1.2 * Math.sin(z * 1.3)) * ss(-22, -18, y) + 0.05 * Math.sin((z - 0.4 * Math.abs(x)) * 5.2) * ss(16.4, 15.4, z) * ss(2.4, 4, Math.abs(x)));
  const M = openMouth(f, { ...JAW, lip: lipZ, w: 4.2, yc: -22.8, yb: -21.8, dome: [0.8, 0.8], wall: 0.7 });
  S.surface('head', f, { tris: 4000, crease: 0.9, ao: 0.32, colour: 1.4, error: 0.022, whole: true, skin: M.weights, paint: (p, n, { cav, ridge }) => M.inside(p) ?? { m: 'skin', s: 0.6 + 0.14 * n[2] - 0.6 * cav + 0.2 * (ridge - 0.25) - 0.22 * ss(-0.1, -0.9, n[2]) + 0.04 * soft(...p, 1.8) } });
  M.fill(S, I, 1, { tongueAt: [0, -24.6, 12.8], tongueR: [1.8, 2.2, 0.45], teeth: [], lip: lipZ }); M.seam(S, I, { reach: 3.9, lip: lipZ, w: 0.15, y: -26 });
  for (const o of [1, -1]) disk(S, `nostril ${o}`, f, { at: [o * 0.7, -28.7, 16.6], r: [0.2, 0.3], n: 10, rows: 1, lift: 0.04, skin: on, bands: [[1, 'ink', 0.5]] });
  // the plates of the crown, wide apart, and the wrinkles round the eyes
  for (const [i, [x, y, z, a, b, r, k]] of [[0, -23.8, 21.8, 1.25, 1.0, 0.4, 5], [-1.9, -21.8, 22.4, 1.2, 1.1, 1.9, 5], [1.9, -21.8, 22.4, 1.2, 1.1, 2.6, 6], [0, -20.0, 22.6, 1.4, 1.2, 4.0, 6], [-3.4, -19.4, 21.6, 1.2, 1.2, 0.9, 5], [3.4, -19.4, 21.6, 1.2, 1.2, 5.0, 5], [0, -26.2, 19.8, 0.75, 0.6, 1, 5]].entries()) disk(S, `crown ${i}`, f, { at: [x, y, z], up: [0, 1, 0.3], r: [a, b], n: 18, rows: 2, lift: 0.1, shape: (g) => 1 + 0.12 * Math.cos(k * g + r), skin: on, bands: [[1, 'skin', 0.34]] });
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const place = frameOf(E.at, E.axes); const F = (x, z) => snap(f, place.p([x * o, -1.0, z]), 0);
    glassEye(S, `eye ${s}`, E, o, { r: [1.95, 1.6], depth: 1.0, joint: `eye${s}`, k: 0.94, lid: (x) => 0.76 - 0.02 * x, layers: [
      { at: [0, -0.05], r: [1.64, 1.44], m: 'eye', s: (x, z) => 0.5 + 0.4 * ss(0.3, -1.1, z) }, { at: [0, 0.02], r: [0.86, 0.98], m: 'eye', s: 0.02 }, { at: [-0.42, 0.28], r: [0.32, 0.26], m: 'white', s: 1, glow: 0.35 }, { at: [0.4, -0.4], r: [0.14, 0.13], m: 'white', s: 0.8, glow: 0.1 },
    ] });
    for (const [i, l] of [[[1.9, 0.5], [2.5, -0.3], [2.6, -1.3]], [[-1.6, -1.5], [0, -2.0], [1.7, -1.7]], [[-1.0, -2.3], [0.4, -2.6], [2.2, -2.3]], [[2.5, 0.6], [3.2, -0.4], [3.3, -1.6]]].entries()) decal(S, `wrinkle ${s}${i}`, f, { pts: l.map(([x, z]) => F(x, z)), w: (t) => 0.1 * Math.sin(Math.PI * mix(0.12, 0.88, t)), seg: 7, across: 1, m: 'skin', s: 0.2, lift: 0.05, ao: 0, skin: on });
    if (look) continue; const at = (x, z) => snap(f, place.p([x * o, -1.0, z]), 0.09);
    line(S, `shut ${s}`, `shut${s}`, [[-1.4, 0.0], [-0.6, -0.35], [0.5, -0.4], [1.6, -0.1]].map(([x, z]) => at(x, z)), 0.24, 'ink', 0.3); line(S, `happy ${s}`, `happy${s}`, [[-1.4, -0.45], [-0.6, 0.2], [0, 0.36], [0.7, 0.2], [1.5, -0.4]].map(([x, z]) => at(x, z)), 0.24, 'ink', 0.3);
  }
  return M.F0;
}

function beard(S, shut, R) {
  const jit = (a) => (R() * 2 - 1) * a;
  // strands of weed in three rows round the shut jaw, from under the lip down, the longest at the chin, then swung open along with it
  for (const [r, [n, a, z0, L, W]] of [[13, 84, 13.2, 6.4, 0.66], [13, 78, 12.7, 8.8, 0.7], [9, 60, 12.1, 10.2, 0.66]].entries()) for (let i = 0; i < n; i++) {
    const g = mix(-a, a, i / (n - 1)) * DEG + jit(0.05); const root = rayOut(shut, [0, -22.4, z0], [Math.sin(g), -Math.cos(g), 0], -0.15).p; const len = Math.min(root[2] - 2.2, L * (1 + jit(0.24)) * (1 - 0.3 * Math.abs(Math.sin(g)))); const o = [Math.sin(g), -Math.cos(g), 0]; const s = jit(0.9); const w0 = jit(0.5);
    const pts = [root, add(root, add(mul(o, 0.5), [w0, 0, -len * 0.3])), add(root, add(mul(o, 0.55), [s * 0.6 - w0 * 0.4, 0, -len * 0.62])), add(root, add(mul(o, 0.2), [s + w0 * 0.6, jit(0.4), -len]))].map(swung);
    S.sweep(`beard ${r}.${i}`, { pts, seg: 8, sides: 4, up: o, round: 0.4, caps: false, ao: 0.35, whole: true, width: (t) => W * (0.7 + 0.3 * Math.sin(t * 11 + i)) * (1 - ss(0.62, 1, t) * 0.94), thick: 0.2, paint: ({ t, side: x, top }) => ({ m: (i + r) % 4 === 0 ? 'grass' : 'weed', s: 0.34 + 0.36 * t - 0.12 * Math.abs(x) + 0.05 * top + (i % 3) * 0.05 }), skin: (p, { t }) => { const b = ss(0.05, 0.35, t); return chainW('beard', 2, 'jaw', Math.max(0, (0.25 + t * 0.75) * b)); } });
  }
}

function meadow(S, f, R) {
  const jit = (a) => (R() * 2 - 1) * a; const sway = (at, H) => (p) => { const k = 0.9 * ss(0.3, H + 1.4, p[2] - at[2]); return [['body', 1 - k], ['garden', k]]; };
  /** An open flower lying on the green: five petals and an eye. */
  const posy = (name, at, n, r, m, skin, hm = 'gold') => {
    const N = unit(n); const x = across([1, R() - 0.5, 0], N); const y = cross(N, x); const a0 = R() * 6; const v = []; const T = []; const sk = skin(at); const P = (a, q, z) => add(at, add(add(mul(x, Math.cos(a) * q), mul(y, Math.sin(a) * q)), mul(N, z)));
    for (let i = 0; i < 5; i++) { const a = a0 + (i / 5) * Math.PI * 2; const o = v.length; for (const [d, q, z, s] of [[0, 0.1, 0.06, 0.35], [-0.42, 0.72, 0.16, 0.7], [0, 1, 0.24, 0.96], [0.42, 0.72, 0.16, 0.78]]) v.push({ p: P(a + d, q * r, z * r), n: N, m, s, glow: 0.05, ao: 0.1, skin: sk }); T.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 2, o + 1, o, o + 3, o + 2); }
    const o = v.length; v.push({ p: P(0, 0, 0.34 * r), n: N, m: hm, s: hm === m ? 0.2 : 0.8, ao: 0, skin: sk }); for (let i = 0; i < 5; i++) v.push({ p: P(a0 + i * 1.2566 + 0.6, 0.26 * r, 0.14 * r), n: N, m: hm, s: hm === m ? 0.1 : 0.45, ao: 0, skin: sk }); for (let i = 0; i < 5; i++) T.push(o, o + 1 + i, o + 1 + ((i + 1) % 5)); mesh(S, name, v, T);
  };
  // crowds of flowers, a colour to a plate
  for (const [c, [x, y, m, k]] of [[-1.4, -9.4, 'gold', 7], [5.4, -9.0, 'rose', 4], [-9.6, -8.0, 'rose', 6], [10.8, -5.6, 'rose', 7], [13.4, 3.4, 'blue', 6], [-12.8, 2.0, 'gold', 5], [9.0, 0.6, 'blue', 3], [-6.4, 4.4, 'rose', 4], [2.8, 6.8, 'gold', 6], [-10.4, 11.8, 'blue', 5], [10.6, 12.4, 'rose', 6], [0.4, 17.2, 'gold', 6], [-3.4, 12.6, 'rose', 4], [6.4, 17.6, 'blue', 3]].entries()) for (let i = 0; i < k; i++) { const a = i * 2.399 + c; const r = 0.5 + 0.92 * Math.sqrt(i) * 1.05; const q = onTop(f, x + Math.cos(a) * r, y + Math.sin(a) * r); posy(`posy ${c}.${i}`, add(q.p, mul(q.n, 0.16)), unit(add(q.n, [jit(0.2), jit(0.2), 0.3])), 0.95 + jit(0.13), m, B, m === 'gold' ? 'gold' : 'white'); }
  // grass: thick along the outline, thinner between
  const T = [[-15.6, -5], [-14.8, 8.6], [15.4, -4], [15.0, 9.4], [-7.4, -12.8], [7.6, -12.6], [-4.4, -4.4], [3.8, -4.0], [0.6, -1.4], [-2.0, 2.6], [6.0, 3.4], [-8.4, 0.6], [-5.8, 8.8], [6.4, 9.8], [0.2, 11.8], [-8.0, 15.8], [8.4, 16.2], [2.8, 20.2], [-3.4, 19.6], [-12.0, -3.6], [12.6, -1.2], [-16.2, 2.0], [16.4, 3.0], [-11.4, 6.8], [11.6, 7.6], [3.0, -12.6], [-3.6, -13.0], [-1.6, 7.4]];
  T.forEach(([x, y], i) => { const q = onTop(f, x, y); grass(S, `tuft ${i}`, R, { at: q.p, up: unit(add(mul(q.n, 0.9), [0, 0, 0.7])), n: 5, H: 2.9 + jit(0.7), W: 0.42, m: 'grass', tone: jit(0.08), skin: sway(q.p, 2.6) }); });
  // a few tall ones on stalks
  for (const [i, [x, y, H, m]] of [[-6.6, -2.4, 4.6, 'gold'], [-8.0, -1.0, 3.8, 'gold'], [-5.4, -0.6, 5.2, 'gold'], [8.2, 5.4, 4.8, 'blue'], [6.8, 6.6, 4.0, 'blue'], [9.4, 7.2, 3.8, 'blue']].entries()) { const q = onTop(f, x, y); const u = unit([x * 0.03 + jit(0.12), jit(0.12), 1]); const top = add(q.p, mul(u, H)); const sk = sway(q.p, H); S.sweep(`stem ${i}`, { pts: [q.p, add(q.p, add(mul(u, H * 0.5), [0.2, 0, 0])), top], seg: 4, sides: 4, up: [0, -1, 0], caps: false, ao: 0.2, width: () => 0.17, paint: ({ t }) => ({ m: 'grass', s: 0.4 + 0.2 * t }), skin: sk }); posy(`tall ${i}`, top, unit([jit(0.3), -0.75, 0.7]), 1.05, m, sk, m === 'gold' ? 'gold' : 'white'); posy(`tall back ${i}`, top, unit([jit(0.3), 0.75, 0.6]), 1.0, m, sk, m === 'gold' ? 'gold' : 'white'); }
  // stones
  for (const [i, [x, y, r]] of [[7.6, -4.0, 2.0], [10.0, -1.6, 1.3], [-14.0, -1.6, 1.3], [8.8, 14.4, 1.5], [-5.6, 14.8, 1.9], [-3.8, 16.2, 1.1], [14.6, 6.2, 1.1]].entries()) { const q = onTop(f, x, y); rock(S, `stone ${i}`, { at: add(q.p, mul(q.n, 0.25 * r)), r: [r * 1.15, r, r * 0.72], R, split: r > 1.4 ? 1 : 0, m: 'stone', tone: 0.04, knock: 0.1, skin: B }); }
}

export default { build, J };

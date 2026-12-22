// Venobulb (Grass / Poison, Snapling grown into a brute): no head left at all, a mouth on legs. Sculpted, not a scad.
//
// From the sprite: a hulking body whose whole front is one maw: heavy green lips, a dark pink gum, rows of cream teeth, a slab of a tongue, black behind it, lime
// slime hanging from the teeth; a hump of knotted dark vines with purple veins crawling over it, down the arms and thighs; arms like a gorilla's, planted wide on
// splayed hands, short bent hind legs, patches of lighter scales on shoulders and thighs; on each shoulder a bush of leaves out of which small flytraps
// snap, green outside and plum inside; a long tail lying round its left side on the ground, set with purple thorns.
// The stance is the game's: facing -Y on all fours, the maw sculpted open: the clips shut it.
import { DEG, across, add, cone, cross, ell, field, lerp3, mix, mul, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, leaf, sideOf, skinBy } from './lib/kit.mjs';
import { coat } from './lib/kit2.mjs';
import { RAMPS as SPROUT, frameOf, trapOf } from './snapling.mjs';

const RAMPS = {
  skin: [[0, '#0a1818'], [0.2, '#15302a'], [0.4, '#22503a'], [0.6, '#33704a'], [0.8, '#4c9660'], [1, '#86c890']],
  lip: [[0, '#1c4430'], [0.4, '#37784a'], [0.7, '#55a062'], [1, '#98d898']],
  vine: [[0, '#081214'], [0.3, '#143028'], [0.6, '#285a3c'], [0.85, '#46885a'], [1, '#78b884']],
  vein: [[0, '#3a1656'], [0.35, '#6c3094'], [0.65, '#9c50c8'], [1, '#d88cf8']],
  gum: [[0, '#401838'], [0.5, '#883c68'], [1, '#c87098']],
  in: [[0, '#040a0c'], [0.2, '#0c2c28'], [0.45, '#17503c'], [0.7, '#2a7450'], [1, '#54a46c']],
  tongue: [[0, '#143c2c'], [0.4, '#2c7048'], [0.7, '#4c9c5c'], [1, '#90d490']],
  tooth: SPROUT.tooth, leaf: SPROUT.leaf, trap: SPROUT.skin,
  plum: [[0, '#1c0818'], [0.4, '#482038'], [0.7, '#7c3c58'], [1, '#b46c88']],
  slime: [[0, '#6ca018'], [0.5, '#b4e43c'], [1, '#ecffa0']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const limb = (n, [hx, hy, hz], [kx, ky, kz], [ax, ay, az]) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -0.8, FR: 0.8, BL: 0.7, BR: -0.7 }[n]; return [n, { hip: [o * hx, hy, hz], knee: [o * kx, ky + d * 0.4, kz], ankle: [o * ax, ay + d, az] }]; };
export const LEG = Object.fromEntries([...['FL', 'FR'].map((n) => limb(n, [9.8, 0.4, 24.4], [14.4, 0.6, 14.4], [14.8, -3.6, 3.4])), ...['BL', 'BR'].map((n) => limb(n, [6.0, 11.4, 13.6], [9.6, 8.6, 8.8], [9.2, 12.6, 3.2]))]);
export const PIVOT = [0, 5.0, 17];
export const HINGE = [0, -1.6, 21.4];
export const MAW = trapOf({ r: [10.4, 10.8, 9.2], c: 7.0, up: 38, low: 36, web: 4.2, wall: 1.3 });
export const TAIL = [[0.6, 15.0, 13.6], [4.4, 21.0, 8.8], [11.6, 23.0, 4.4], [19.0, 19.6, 2.9], [22.4, 12.4, 2.5], [21.2, 4.8, 2.1], [17.4, -0.6, 1.6], [12.6, -3.0, 1.2]];
const TAIL_R = [5.2, 4.2, 3.4, 2.8, 2.35, 1.85, 1.2, 0.25];
export const TAIL_JOINTS = 6;
/** The small traps: [side, foot, way it looks, size]; each upper lip has its own joint. */
export const SPROUTS = [['L', [9.6, 0.6, 31.4], [0.42, -0.85, 0.3], 0.34], ['L', [13.6, -0.8, 27.4], [0.72, -0.68, 0.02], 0.33], ['R', [-9.6, 0.4, 31.8], [-0.36, -0.85, 0.4], 0.34], ['R', [-13.6, -0.6, 27.6], [-0.74, -0.66, 0.0], 0.33]];
const MINI = trapOf({ r: [7.4, 9.6, 8.2], c: 6.6, up: 24, low: 18, web: 3.0, wall: 1.5 });
const miniPlace = SPROUTS.map(([, at, d, k]) => { const y = mul(unit(d), -1); const z = across([0, 0, 1], y); return frameOf(at, [cross(y, z), y, z], k); });
export const J = {
  body: [0, 7.6, 15.6], chest: [0, 3.0, 20], head: HINGE, tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, 0.02 + (i / TAIL_JOINTS) * 0.92)), spr: { L: [8.4, 2.0, 28.0], R: [-8.4, 2.0, 28.0] }, lids: SPROUTS.map((q) => q[1]), lidAxes: miniPlace.map((m) => [m.n([1, 0, 0]), m.n([0, 1, 0]), m.n([0, 0, 1])]), drool: MAW.open([0, -15, 0], 1).map((v, i) => v + HINGE[i]),
};
export const LID = MINI.up;
const BONES = [
  ['body', ell([7.6, 7.2, 7.0], [0, 11.4, 15.0])], ['chest', ell([9.6, 7.4, 9.4], [0, 4.2, 22.4])],
  ...Object.entries(LEG).flatMap(([n, l]) => { const F = n[0] === 'F'; return [[`leg${n}`, cone(l.hip, l.knee, F ? 3.6 : 3.8, F ? 2.9 : 3.0)], [`shin${n}`, cone(l.knee, l.ankle, F ? 2.8 : 2.6, 2.2)], [`foot${n}`, cone(add(l.ankle, [0, 0, -1.2]), add(l.ankle, [0, -4, -2.2]), 2.2, 1.8)]]; }),
  ['tail1', cone(spline(TAIL, 0.1), spline(TAIL, 0.17), 4.4, 3.9)],
];
export const bodyW = skinBy(BONES, 2.8);

/** The skin straight out from `c` along `d`, `lift` above it. */
export function rayOut(f, c, d, lift = 0) { const u = unit(d); let t = 0; for (; t < 26; t += 0.1) { const p = add(c, mul(u, t)); if (f.at(...p) > 0) break; } for (let i = 0; i < 6; i++) t -= f.at(...add(c, mul(u, t))) * 0.6; const p = add(c, mul(u, t)); const n = f.grad(...p, 0.6); return { p: add(p, mul(n, lift)), n }; }
const sph = (az, el) => [Math.sin(az * DEG) * Math.cos(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG)];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(404);
  const f = body(S); vines(S, f, R); maw(S, f, R); sprouts(S, R); tail(S, R);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.004 });
}

function body(S) {
  const f = field([-21.5, -13.4, -0.4], [21.5, 24.6, 35], 0.34);
  f.add(ell([9.8, 7.6, 10.0], [0, 5.0, 22.2])); f.add(ell([8.4, 7.4, 7.6], [0, 11.4, 15.4]), 4); f.add(ell([7.4, 5.4, 5.6], [0, 5.6, 28.4]), 2.6);
  f.add(cone(TAIL[0], spline(TAIL, 0.1), 5.2, 4.0), 3);
  for (const [n, l] of Object.entries(LEG)) {
    const o = n[1] === 'L' ? 1 : -1; const F = n[0] === 'F'; const c = [l.ankle[0], l.ankle[1], 0]; const t = o * (F ? 20 : 26) * DEG; const dir = [Math.sin(t), -Math.cos(t), 0]; const sd = [Math.cos(t), Math.sin(t), 0];
    if (F) { f.add(ell([4.5, 4.4, 4.8], add(l.hip, [o * 0.6, 0, -0.4])), 1.6); f.add(cone(l.hip, l.knee, 3.5, 2.7), 1.4); f.add(ell([3.1, 3.2, 4.4], lerp3(l.knee, l.ankle, 0.34)), 1.0); f.add(cone(l.knee, l.ankle, 2.6, 2.3), 1.0); } else { f.add(ell([3.9, 5.0, 5.2], lerp3(l.hip, l.knee, 0.5)), 1.4); f.add(cone(l.knee, l.ankle, 2.8, 2.2), 1.0); }
    f.add(ell([F ? 3.0 : 2.7, 3.0, 1.8], add(add(c, mul(dir, 0.8)), [0, 0, 1.6]), [sd, mul(dir, -1), [0, 0, 1]]), 1.0);
    for (const i of F ? [-1.5, -0.5, 0.5, 1.5] : [-1, 0, 1]) { const a = i * (F ? 0.36 : 0.34); const d = add(mul(dir, Math.cos(a)), mul(sd, Math.sin(a))); const q = add(add(c, mul(d, 2.4)), add(mul(sd, i * (F ? 0.9 : 1.1)), [0, 0, 1.5])); const L = F ? 3.7 : 2.4; f.add(cone(q, add(q, [d[0] * L * 0.55, d[1] * L * 0.55, 0.15]), 1.1, 1.05), 0.5); f.add(cone(add(q, [d[0] * L * 0.55, d[1] * L * 0.55, 0.15]), add(q, [d[0] * L, d[1] * L, -0.75]), 1.05, 0.6), 0.2); }
    // a thumb, set back
    if (F) { const d = unit(add(mul(sd, -o), mul(dir, 0.55))); const q = add(c, [0, 0, 1.6]); f.add(cone(add(q, mul(d, 1.6)), add(q, add(mul(d, 4.6), [0, 0, -0.9])), 1.05, 0.6), 0.5); }
  }
  f.sub(rbox([26, 28, 3], [0, 4, -3], 0.05), 0.3);
  // knotted: long ridges twisting over the hump
  f.warp([-13, -4, 9], [13, 24, 35], (x, y, z) => { const a = Math.atan2(x, 4 - y); const h = z - 21; return 0.42 * Math.sin(a * 5 + h * 0.55 + 1.6 * Math.sin(h * 0.42 + a * 2)) * ss(-2, 3, y) * ss(1, 6, Math.hypot(x, y - 4)); });
  S.surface('body', f, {
    tris: 7400, crease: 1.7, ao: 0.45, whole: true, colour: 1.1, skin: bodyW,
    paint: (p, n, { cav, ridge }) => {
      const [q, g] = MAW.fold(sub(p, HINGE)); if (MAW.E.d(...q) < -0.7 && g < 1) return { m: 'in', s: 0 };   // what the open maw looks in on; above it lies the nape, behind the lining
      const under = ss(-0.1, -0.8, n[2]) * ss(3, 6, p[2]);
      return { m: 'skin', s: 0.5 - 0.22 * under + 0.16 * n[2] - 0.75 * cav + 0.16 * (ridge - 0.25) + 0.06 * Math.sin(p[2] * 1.9 + 1.5 * Math.sin(p[0] * 1.2 + p[1])) * Math.sin(p[1] * 1.6 + p[0]) - 0.06 * ss(3, 10, p[1]) };
    },
  });
  for (const [n, l] of Object.entries(LEG)) { const F = n[0] === 'F'; const o = n[1] === 'L' ? 1 : -1; const c = F ? add(l.hip, [o * 1.4, 0, -1.6]) : lerp3(l.hip, l.knee, 0.5); coat(S, `scales ${n}`, f, { axis: [add(c, [0, 0, 3.4]), add(c, [0, 0, -3.6])], rows: 6, around: [-42, 42], per: 5, size: [0.82, 0.92], up: [o, F ? -0.4 : -0.2, 0.1], m: 'lip', s: 0.34, lift: 0.12, skin: bodyW, tone: (p, i, j) => 0.1 * Math.sin(i * 2.3 + j * 3.1) }); }
  return f;
}

function vines(S, f, R) {
  const jit = (a) => (R() * 2 - 1) * a; const O = [0, 6.4, 20.4];
  const rope = (name, path, r, m, s, glow = 0, sides = 5) => { const pts = path.map(([az, el]) => rayOut(f, O, sph(az, el), r * (m === 'vein' ? 1.5 : 0.3))); S.sweep(name, { pts: pts.map((q) => q.p), seg: (pts.length - 1) * 2, sides, up: (t) => { const x = t * (pts.length - 1); const i = Math.min(pts.length - 2, Math.floor(x)); return unit(lerp3(pts[i].n, pts[i + 1].n, x - i)); }, caps: false, ao: m === 'vein' ? 0.15 : 0.5, width: (t) => r * (0.06 + 0.94 * Math.sin(Math.PI * t) ** 0.55), paint: ({ top, t }) => ({ m, s: s + 0.2 * top + 0.05 * Math.sin(t * 30), glow }), skin: (p) => bodyW(p) }); };
  // the knot on its back: thick vines winding up over the hump, crossing as they go: [from, to (degrees round it, 180 the back), sway]
  const knots = [[86, 138, 10, -40, 44], [118, 100, 14, -46, 38], [146, 176, 16, -44, 62], [168, 134, 12, -34, 66], [206, 226, 15, -46, 58], [240, 216, 12, -38, 70], [266, 244, 12, -30, 52], [92, 190, 7, 20, 34], [272, 184, 8, 6, 16], [112, 206, 6, -20, -8], [124, 212, 7, 62, 50], [250, 176, 9, -22, -34]];
  knots.forEach(([a0, a1, sw, e0, e1], i) => { const k = jit(2); rope(`vine ${i}`, Array.from({ length: 9 }, (_, j) => { const t = j / 8; return [mix(a0, a1, t) + sw * Math.sin(t * 6.4 + i * 1.9 + k), mix(e0, e1, t) + (i > 6 ? 9 : 4) * Math.sin(t * 7.2 + i * 2.3)]; }), 1.3 + jit(0.2), 'vine', 0.46 + 0.08 * (i % 3)); });
  // purple veins, each with twigs
  const veins = [[88, 58, 126, -38], [128, 74, 146, -30], [150, 66, 176, -40], [204, 72, 192, -28], [232, 64, 214, -40], [262, 60, 244, -26], [100, 6, 178, 34], [262, 2, 196, 26]];
  veins.forEach(([a0, e0, a1, e1], i) => {
    const at = (t) => [mix(a0, a1, t) + 9 * Math.sin(t * 8 + i * 2.1), mix(e0, e1, t) + 5 * Math.sin(t * 9 + i)]; rope(`vein ${i}`, Array.from({ length: 9 }, (_, j) => at(j / 8)), 0.5, 'vein', 0.62, 0.14, 4);
    for (const [g, t] of [0.26, 0.52, 0.76].entries()) { const q = at(t); const o = g % 2 ? 1 : -1; rope(`twig ${i}.${g}`, [q, [q[0] + o * 7, q[1] - 6 + jit(3)], [q[0] + o * 12, q[1] - 5 + jit(4)], [q[0] + o * 17, q[1] - 13 + jit(4)]], 0.34, 'vein', 0.56, 0.12, 4); }
  });
  // and down the limbs
  for (const [n, l] of Object.entries(LEG)) {
    const o = n[1] === 'L' ? 1 : -1; const F = n[0] === 'F'; const P = (t) => (t < 0.5 ? lerp3(l.hip, l.knee, t * 2) : lerp3(l.knee, l.ankle, t * 2 - 1));
    const run = (name, t0, t1, a0, a1, r, k = 6) => { const pts = Array.from({ length: k }, (_, j) => { const u = j / (k - 1); const a = mix(a0, a1, u) + 0.3 * Math.sin(u * 9 + a0 * 3); return rayOut(f, P(mix(t0, t1, u)), [o * Math.cos(a), -Math.sin(a), 0], 0.06); }); S.sweep(name, { pts: pts.map((q) => q.p), seg: (k - 1) * 2, sides: 4, up: (t) => { const x = t * (k - 1); const i = Math.min(k - 2, Math.floor(x)); return unit(lerp3(pts[i].n, pts[i + 1].n, x - i)); }, caps: false, ao: 0.15, width: (t) => r * (1 - 0.7 * t), paint: ({ top }) => ({ m: 'vein', s: 0.54 + 0.2 * top, glow: 0.1 }), skin: bodyW }); };
    if (F) { run(`limb ${n}a`, 0.1, 0.86, 0.5, 0.9, 0.42, 9); run(`limb ${n}b`, 0.44, 0.8, 0.8, 1.7, 0.32); run(`limb ${n}c`, 0.56, 0.88, 0.7, 0.05, 0.32); run(`limb ${n}d`, 0.22, 0.5, 0.7, 1.5, 0.3); run(`limb ${n}e`, 0.3, 0.62, 0.4, -0.7, 0.3); } else { run(`limb ${n}a`, 0.08, 0.56, 0.3, 0.6, 0.38, 7); run(`limb ${n}b`, 0.24, 0.5, 0.4, 1.2, 0.28); run(`limb ${n}c`, 0.3, 0.54, 0.3, -0.5, 0.28); }
  }
}

function maw(S, f, R) {
  const place = frameOf(HINGE, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]); const o = { place, joints: { top: 'trap', bottom: 'jaw' } };
  MAW.build(S, 'maw', { ...o, tris: 4000, h: 0.27, lip: 1.45, gum: 'gum', folds: 9, paint: (q, n, g, cav) => ({ m: 'skin', s: 0.46 + 0.18 * n[2] - 0.5 * cav - 0.18 * ss(-0.1, -0.9, n[2]) + 0.1 * Math.sin(q[0] * 1.9 + Math.sin(q[1] * 2.1)) * Math.sin(q[1] * 1.7 + q[2] * 1.2) }) });
  MAW.lining(S, 'throat', f, { ...o, h: 0.36, by: 1.2 });
  const solid = field([-11.4, -19, -1], [11.4, 4, 10.4], 0.34); solid.add(MAW.E); const A = -MAW.up * DEG; const cs = Math.cos(A); const sn = Math.sin(A); const rot = (p) => [p[0], p[1] * cs - p[2] * sn, p[1] * sn + p[2] * cs];
  coat(S, 'crown scales', solid, { axis: [[0, -15, 0.4], [0, -7, 0.4], [0, 0, 0.4]], rows: 9, around: [-60, 60], per: 9, size: [0.92, 1.05], m: 'lip', s: 0.2, tone: (p, i, j) => 0.14 * Math.sin(i * 1.9 + j * 2.3), lift: 0.12, place: { p: (p) => place.p(rot(p)), n: rot }, skin: () => [['trap', 1]], keep: (p) => Math.hypot(p[0] / 9, (p[1] + 7) / 8.4) < 1 });
  const up = [[0, 3.4, 0.86], [13, 2.4, 0.7], [26, 4.0, 0.95], [39, 2.6, 0.72], [53, 3.6, 0.88], [68, 2.4, 0.7], [83, 2.8, 0.74], [99, 1.7, 0.55]]; const lo = [[6.5, 2.6, 0.74], [19.5, 3.8, 0.92], [33, 2.4, 0.7], [46, 3.6, 0.88], [61, 2.6, 0.72], [76, 2.8, 0.72], [92, 1.7, 0.55]];
  const pairs = (l) => l.flatMap(([a, L, w]) => (a ? [1, -1].map((g) => [a * g, L * (0.9 + 0.2 * R()), w]) : [[a, L, w]]));
  MAW.teeth(S, 'upper tooth', pairs(up), true, { ...o, seg: 3 }); MAW.teeth(S, 'lower tooth', pairs(lo), false, { ...o, seg: 3 }); MAW.tongue(S, { ...o, w: 0.56, thick: 1.4, to: 0.8 });
  // slime off the teeth; it goes when the maw shuts
  for (const [i, [th, L]] of [[26, 7.6], [-39, 9.4], [53, 5.6], [-13, 5.0], [68, 8.2], [-68, 6.4]].entries()) { const a = MAW.rimAt(th, 1.4); const q = place.p(MAW.open([a[0], a[1], -2.6], 1)); S.sweep(`slime ${i}`, { pts: [q, add(q, [0.1, 0, -L * 0.5]), add(q, [0, 0, -L])], seg: 8, sides: 4, up: [0, -1, 0], caps: false, ao: 0, occludes: false, width: (t) => [0.34, 0.2, 0.14, 0.12, 0.13, 0.16, 0.26, 0.3, 0.02][Math.min(8, Math.round(t * 8))], paint: ({ n }) => ({ m: 'slime', s: 0.6 + 0.2 * n[2], glow: 0.16 }), skin: () => [['drool', 1]] }); }
}

function sprouts(S, R) {
  const jit = (a) => (R() * 2 - 1) * a;
  SPROUTS.forEach(([s, at], i) => {
    const place = miniPlace[i]; const o = { place, joints: { top: `lid${i}`, bottom: `spr${s}` } };
    MINI.build(S, `sprout ${i}`, { ...o, tris: 460, h: 0.62, lip: 0.66, lipSeg: 34, lipSides: 4, m: { skin: 'trap', lip: 'trap', in: 'plum' }, folds: 6, paint: (q, n, g, cav) => ({ m: 'trap', s: 0.5 + 0.2 * n[2] - 0.4 * cav + 0.14 * ss(-4, -14, q[1]) }) });
    const t = [0, 24, -24, 50, -50, 78, -78]; MINI.teeth(S, `sprout ${i} up`, t.map((a) => [a, 4.4, 1.15]), true, { ...o, k: 0.36, seg: 2, sides: 4 }); MINI.teeth(S, `sprout ${i} low`, [12, -12, 37, -37, 64, -64].map((a) => [a, 4.0, 1.1]), false, { ...o, k: 0.36, seg: 2, sides: 4 });
    const root = J.spr[s]; S.sweep(`sprout stem ${i}`, { pts: [root, lerp3(root, add(at, [0, 1.6, -0.8]), 0.6), add(at, mul(unit(SPROUTS[i][2]), -1.4))], seg: 5, sides: 7, up: [0, -1, 0], ao: 0.4, width: () => 1.15, paint: () => ({ m: 'leaf', s: 0.4 }), skin: () => [[`spr${s}`, 1]] });
  });
  // the bush they grow from: broad leaves standing out all round
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; const c = X([10.6, 2.4, 28.2]);
    const L = [[[0.25, -0.55, -0.8], 6.6, 2.0], [[0.85, -0.4, -0.75], 7.0, 2.1], [[1, 0.15, -0.25], 7.6, 2.2], [[0.95, 0.35, 0.45], 7.8, 2.2], [[0.6, 0.4, 1.0], 8.8, 2.3], [[-0.05, 0.35, 1], 8.6, 2.1], [[-0.5, 0.35, 0.95], 7.2, 1.9], [[0.4, 0.95, 0.35], 7.6, 2.3], [[-0.3, 0.9, 0.6], 7.0, 2.1], [[0.8, 0.75, -0.3], 6.8, 2.0]];
    L.forEach(([d, len, W], i) => { const u = unit(X(d)); const face = across(unit(add(X([0.3, -0.75, 0.3]), mul(u, 0.01))), u); const r = add(c, mul(u, 0.8)); leaf(S, `bush ${s}${i}`, { root: r, tip: add(c, mul(u, len * 1.12 + jit(0.5))), W: W * 0.92, face: d[1] > 0.5 ? across([0, 0.5, 1], u) : face, bow: mul([0, 0, 1], 0.8 + jit(0.2)), seg: 5, tone: -0.02 + jit(0.09), skin: () => [[`spr${s}`, 1]] }); });
  }
}

function tail(S, R) {
  const w = (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t, 0.94); const N = 46;
  S.sweep('tail', { pts: TAIL, seg: N, sides: 12, up: [0, 0, 1], ao: 0.45, whole: true, width: (t) => spline1(TAIL_R, t), thick: (t) => spline1(TAIL_R, t) * 0.94, bump: (t, a) => 0.05 * Math.sin(a * 5 + t * 34), paint: ({ t, a, n }) => ({ m: 'skin', s: 0.5 + 0.2 * n[2] + 0.09 * Math.sin(a * 5 + t * 34) - 0.12 * ss(-0.1, -0.8, n[2]) }), skin: w });
  for (let i = 0; i < 34; i++) {
    const t = 0.13 + (i / 34) * 0.8; const c = spline(TAIL, t); const tan = unit(sub(spline(TAIL, t + 0.01), spline(TAIL, t - 0.01))); const u = across([0, 0, 1], tan); const b = cross(tan, u); const a = [-68, 0, 66, -34, 36][i % 5] * DEG + 0.2 * Math.sin(i * 3); const r = spline1(TAIL_R, t); const d = add(mul(u, Math.cos(a)), mul(b, Math.sin(a))); const L = (1.0 + 0.45 * r) * (0.85 + 0.3 * R());
    S.sweep(`thorn ${i}`, { pts: [add(c, mul(d, r * 0.8)), add(c, mul(d, r + L * 0.45)), add(c, add(mul(d, r + L), mul(tan, L * 0.35)))], seg: 2, sides: 4, caps: false, up: tan, ao: 0.2, width: (q) => 0.62 * (1 - 0.95 * q) * (0.6 + r * 0.16), paint: ({ t: q, side: x }) => ({ m: 'vein', s: 0.4 + 0.5 * q + 0.12 * x, glow: 0.08 }), skin: () => w(null, { t }) });
  }
}

export default { build, J };

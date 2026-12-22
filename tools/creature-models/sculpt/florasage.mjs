// Florasage (Dragon / Grass, the last of the grove dragons): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a forest guardian that stands like a centaur: a tall upright chest with a pale panel of overlapping scales, two arms with red
// claws, and under it four legs and a long back; a lean dragon's head with slanted red eyes, spines behind the cheeks, a great pair of antlers;
// a jagged ridge of brown bark from the crown down the neck, the back and the whole tail; signs of green light scattered over the skin; two
// fans of broad leaves for wings, light ones over dark, three sunflowers set in each; and a tail that arches up into a loop on its left, runs
// round behind it and rises on its right into one great sunflower.
// The stance is the game's: facing -Y, the loop of the tail to its left, the sunflower to its right.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { RAMPS as BASE, antler, claw, dragonEyes, eyeFrames, fangs, gums, halfAt, jawOf, lidOf, out, pair, patchOn } from './budwing.mjs';
import { flower } from './bloomdrake.mjs';
import { SIDES, blade, chainW, even, mesh, mouthOf, sideOf, skinBy } from './lib/kit.mjs';

export const RAMPS = {
  ...BASE,
  skin: [[0, '#162010'], [0.2, '#324420'], [0.4, '#536a34'], [0.58, '#728c46'], [0.76, '#94ac5e'], [0.9, '#b6c880'], [1, '#d8e4ac']],
  belly: [[0, '#24381a'], [0.3, '#56762e'], [0.6, '#8eac4c'], [0.85, '#b6ce70'], [1, '#dcec9e']],
  leaf: [[0, '#12301c'], [0.25, '#1f5226'], [0.5, '#3f8030'], [0.75, '#70ae3e'], [1, '#aad860']],
  dark: [[0, '#081a12'], [0.4, '#153624'], [0.75, '#28583a'], [1, '#4a8252']],
  petal: [[0, '#6a1a08'], [0.25, '#b03c0c'], [0.5, '#f07810'], [0.72, '#ff9c1c'], [0.9, '#ffbe40'], [1, '#ffe08a']],
  seed: [[0, '#2a1208'], [0.4, '#5a3014'], [0.7, '#94602c'], [1, '#d8a45c']],
  eye: [[0, '#8c0a08'], [0.4, '#e02a18'], [0.75, '#ff5c34'], [1, '#ffb890']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const FEET = { FL: [1, -0.7], FR: [-1, 0.7], BL: [1, 0.6], BR: [-1, -0.6] };
export const LEG = Object.fromEntries(Object.entries(FEET).map(([n, [o, d]]) => {
  const q = n[0] === 'F' ? [[3.0, -1.4, 9.2], [5.6, -3.6, 6.4], [5.9, -1.6, 2.7]] : [[3.4, 10.6, 9.2], [5.8, 7.9, 6.3], [5.9, 11.4, 3.0]];
  const [hip, knee, ankle] = q.map(([x, y, z], i) => [o * x, y + d * [0, 0.5, 1][i], z]); return [n, { hip, knee, ankle }];
}));
export const HEAD = { at: [0, -4.8, 28.0], pitch: 6, k: 1.5 };
const c0 = Math.cos(HEAD.pitch * DEG); const s0 = Math.sin(HEAD.pitch * DEG);
const headPlace = placeAt(HEAD.at, [[1, 0, 0], [0, c0, s0], [0, -s0, c0]], HEAD.k);
export const EYE_R = [1.6, 0.75, 1.05];
export const EYES = eyeFrames(headPlace, [1.86, -2.3, 0.42], [0.56, -0.83, 0.12], 22);
/** The tail: [x, y, z, radius], evenly spaced from the rump over the loop, round behind and up into the flower. */
const LINE = even([[0, 11.0, 9.6, 3.7], [4.4, 14.6, 11.4, 3.6], [9.8, 14.8, 13.0, 3.5], [14.8, 12.4, 11.4, 3.35], [16.6, 10.0, 7.0, 3.2], [14.0, 10.6, 3.3, 3.0], [8.4, 14.0, 2.7, 2.7], [1.6, 17.4, 2.4, 2.4], [-5.6, 16.6, 2.1, 2.05], [-11.6, 12.4, 2.0, 1.65], [-15.2, 7.6, 3.6, 1.2], [-15.8, 5.0, 7.6, 0.85], [-15.6, 4.4, 11.6, 0.72]], 40);
export const TAIL_JOINTS = 8;
const tailAt = (u) => spline(LINE, u).slice(0, 3); const tailR = (u) => spline(LINE, u)[3];
export const FLOWER = { at: [-15.4, 3.4, 15.6], n: unit([-0.1, -1, 0.16]), r: 5.4 };
const ARM = [[2.6, 1.0, 18.0], [6.0, 3.0, 20.4], [8.2, 4.0, 25.4], [10.4, 4.8, 30.0]];
export const J = {
  body: [0, 5.0, 9.4], chest: [0, -0.6, 11.4], head: [0, -1.8, 23.0], jaw: headPlace.p([0, -0.6, -1.5]), eye: { L: EYES.L.at, R: EYES.R.at },
  shoulder: { L: [4.3, -0.9, 18.6], R: [-4.3, -0.9, 18.6] }, elbow: { L: [7.7, -0.6, 14.7], R: [-8.2, -0.8, 15.0] }, wrist: { L: [6.9, -4.6, 12.6], R: [-10.2, -4.0, 12.2] },
  wing: { L: [3.0, 1.4, 18.6], R: [-3.0, 1.4, 18.6] }, wing2: { L: [8.6, 4.0, 25.0], R: [-8.6, 4.0, 25.0] },
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92)), flower: tailAt(0.96), twig: { L: headPlace.p([1.5, 0, 2.4]), R: headPlace.p([-1.5, 0, 2.4]) },
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const TRUNK = [['body', cone([0, 3.0, 9.4], [0, 11.0, 9.4], 4.0, 4.0)], ['chest', cone([0, -1.2, 11.6], [0, -1.2, 18.0], 4.2, 4.0)], ['head', cone([0, -2.4, 24.2], [0, -3.8, 28.0], 2.4, 3.0)]];
const LEGB = Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, 2.7, 2.0)], [`shin${n}`, cone(l.knee, l.ankle, 1.8, 1.4)], [`foot${n}`, cone(l.ankle, add(l.ankle, [0, -1.4, -1.4]), 1.4, 1.4)]]);
const bodyW = skinBy([...TRUNK, ...LEGB], 1.8);
const trunkW = skinBy(TRUNK, 2.4);
const armBones = Object.fromEntries(SIDES.map((s) => [s, skinBy([['chest', ell([3.4, 3.2, 3.4], [sideOf(s) * 0.8, -0.8, 17.6])], [`arm${s}`, cone(J.shoulder[s], J.elbow[s], 1.7, 1.4)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.4, 1.1)]], 1.3)]));
const headW = () => [['head', 1]];
const tailW = (u) => chainW('tail', TAIL_JOINTS, 'body', u);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const F = body(S); belly(S, F); feet(S); arms(S); head(S); antlers(S); tail(S); ridge(S, F); signs(S, F);
  for (const s of SIDES) wing(S, s);
  flower(S, 'sunflower', { ...FLOWER, petals: 12, W: 0.2, heart: 0.34, cup: 0.08, seg: 4, skin: () => [['flower', 1]] });
  return S.finish({ aoGain: 0.6, lift: 0.13, cull: 0.003 });
}

function body(S) {
  const f = field([-9.6, -9.0, 1.4], [9.6, 16.6, 27.4], 0.24);
  f.add(ell([4.1, 3.4, 4.6], [0, -0.9, 17.0])); f.add(ell([3.8, 3.7, 4.6], [0, -0.6, 10.8]), 2.2); f.add(cone([0, -1.0, 19.6], [0, -3.4, 26.4], 2.9, 2.1), 1.8);
  f.add(ell([3.7, 5.4, 3.7], [0, 5.4, 9.5]), 2.4); f.add(ell([3.9, 4.2, 4.0], [0, 10.8, 9.5]), 2.2);
  for (const s of SIDES) f.add(ell([2.0, 2.0, 2.2], add(J.shoulder[s], [-sideOf(s) * 0.7, 0, 0])), 1.4);
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.hip[0]); const B = n[0] === 'B';
    f.add(ell([1.9, B ? 3.0 : 2.6, B ? 3.6 : 3.2], add(lerp3(l.hip, l.knee, 0.4), [o * 0.1, 0, 0]), [[1, 0, 0], unit([0, 1, B ? 0.5 : 0.3]), unit([0, B ? -0.5 : -0.3, 1])]), 0.8);
    f.add(cone(l.hip, l.knee, 2.5, 1.75), 0.8); f.add(cone(l.knee, l.ankle, 1.7, 1.2), 0.4); f.add(ell([1.25, 1.4, 1.8], add(lerp3(l.knee, l.ankle, 0.3), [0, 0.3, 0.1])), 0.4);
  }
  S.surface('body', f, {
    tris: 4300, crease: 1.0, ao: 0.42, whole: true, skin: bodyW,
    paint: (p, n, { cav, ridge: r }) => ({ m: 'skin', s: 0.52 + 0.2 * n[2] - 0.75 * cav + 0.26 * (r - 0.2) - 0.1 * ss(0.2, 1, n[1]) + 0.1 * ss(0.5, 0.95, Math.abs(n[0])) * ss(9, 5, p[2]) }),
  });
  return f;
}

/** The pale panel: a skin of its own over the chest, in rows of scales that hang over each other in chevrons. */
const half = (z) => spline1([1.7, 2.4, 2.9, 3.05, 2.9, 2.5, 1.9, 1.5], clamp((z - 7) / 18.5));
function belly(S, F) {
  const row = (x, z) => { const q = (z + 0.42 * Math.abs(x) - 0.4) / 1.62; return 1 - (q - Math.floor(q)); };
  const c = field([-4, -7.4, 5.6], [4, 0.6, 26.4], 0.17); let i = 0;
  for (let k = 0; k < c.n[2]; k++) for (let j = 0; j < c.n[1]; j++) for (let q = 0; q < c.n[0]; q++, i++) { const [x, y, z] = [c.lo[0] + q * c.h, c.lo[1] + j * c.h, c.lo[2] + k * c.h]; c.v[i] = F.at(x, y, z) - 0.14 - 0.24 * row(x, z) ** 1.5 * ss(1, 0.9, row(x, z)); }
  c.and({ d: (x, y, z) => Math.max((Math.abs(x) - half(z)) * 0.8, 6.6 - z, z - 25.6, y + 0.4) }, 0.15);
  S.surface('belly', c, { tris: 1800, crease: 0.6, ao: 0.4, error: 0.02, whole: true, skin: (p) => bodyW([p[0] * 0.5, p[1], p[2]]), paint: (p, n, { cav }) => { const r = row(p[0], p[2]); return { m: 'belly', s: 0.84 - 0.24 * r - 0.5 * ss(0.88, 0.97, r) - 0.4 * ss(0.05, 0, r) + 0.12 * n[2] - 0.3 * cav - 0.2 * ss(9.5, 6.5, p[2]) - 0.14 * ss(21, 25, p[2]) - 0.14 * ss(0.7, 1, Math.abs(p[0]) / half(p[2])) }; } });
}

function feet(S) {
  const T = [-1.25, 0, 1.25];
  const f = field([-3, -4.6, -0.4], [3, 2.6, 4.2], 0.17); f.add(cone([0, 0.2, 3.0], [0, -0.2, 1.4], 0.9, 1.35)); f.add(ell([1.8, 1.9, 1.15], [0, -0.9, 1.05]), 0.7); for (const x of T) f.add(cone([x * 0.8, -1.4, 1.0], [x * 1.25, -3.2 + Math.abs(x) * 0.4, 0.72], 0.8, 0.62), 0.22); f.sub(rbox([6, 8, 2], [0, 0, -2], 0.05), 0.15);
  const g = field([-3, -6, -0.2], [3, -1.4, 2], 0.12); for (const x of T) claw(g, [x * 1.25, -3.4 + Math.abs(x) * 0.4, 0.8], unit([x * 0.14, -1, 0]), 1.7, 0.5);
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.ankle[0]); const a = o * 16 * DEG; const place = placeAt([l.ankle[0], l.ankle[1], 0], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], 1.06); const skin = (p) => { const w = ss(3.6, 2.0, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; };
    S.surface(`foot ${n}`, f, { tris: 340, place, skin, ao: 0.4, crease: 0.6, paint: (p, m, { cav }) => ({ m: 'skin', s: 0.5 - 0.75 * cav + 0.18 * m[2] }) });
    S.surface(`claws ${n}`, g, { tris: 90, place, skin, ao: 0.2, paint: (p, m) => ({ m: 'red', s: 0.7 + 0.2 * m[2] }) });
  }
}

function arms(S) {
  const f = field([-2.8, -1.6, -2.8], [2.8, 4.6, 1.8], 0.13); f.add(cone([0, -0.8, 0], [0, 0.3, 0], 0.85, 0.85)); f.add(ell([1.2, 1.25, 0.72], [0, 1.0, 0]), 0.4);
  const K = [[-0.9, -0.28], [0, 0], [0.9, 0.28]].map(([x, sp]) => [[x, 1.7, 0.1], [x + sp, 2.7, 0.3], [x + sp * 1.5, 3.5, -0.2]]); for (const [a, b, c] of K) { f.add(cone(a, b, 0.48, 0.44), 0.12); f.add(cone(b, c, 0.44, 0.38), 0.06); }
  const th = [[0.9, 0.5, -0.1], [1.7, 1.3, -0.5], [1.7, 2.1, -1.0]]; f.add(cone(th[0], th[1], 0.48, 0.42), 0.2); f.add(cone(th[1], th[2], 0.42, 0.36), 0.06);
  const g = field([-2.8, 1.4, -3], [2.8, 5.4, 1.4], 0.1); for (const [, b, c] of [...K, th]) { const d = unit(sub(c, b)); g.add(cone(add(c, mul(d, 0.1)), add(c, add(mul(d, 0.7), [0, 0, -0.35])), 0.38, 0.24)); g.add(cone(add(c, add(mul(d, 0.7), [0, 0, -0.35])), add(c, add(mul(d, 1.05), [0, 0, -0.95])), 0.24, 0.05), 0.08); }
  for (const s of SIDES) {
    const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const o = sideOf(s);
    const q = field([0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 2.8), [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 2.8), 0.19);
    q.add(ell([1.8, 1.8, 2.1], a)); q.add(cone(a, e, 1.65, 1.2), 0.5); q.add(cone(e, lerp3(e, w, 0.35), 1.25, 1.3), 0.35); q.add(cone(lerp3(e, w, 0.35), w, 1.3, 0.85), 0.4); q.add(cone(e, add(e, [o * 0.3, 1.5, -0.2]), 0.8, 0.12), 0.3);
    S.surface(`arm ${s}`, q, { tris: 760, crease: 0.8, ao: 0.35, whole: true, skin: armBones[s], paint: (p, n, { cav, ridge: r }) => ({ m: 'skin', s: 0.56 + 0.2 * n[2] - 0.7 * cav + 0.24 * (r - 0.2) }) });
    const y = unit(sub(w, e)); const z = across([o * 0.45, -0.1, 0.9], y); const place = placeAt(w, [mul(cross(y, z), o > 0 ? -1 : 1), y, z], 1.12);
    S.surface(`hand ${s}`, f, { place, tris: 460, crease: 0.5, ao: 0.3, skin: () => [[`hand${s}`, 1]], paint: (p, n, { cav }) => ({ m: 'skin', s: 0.58 - 0.7 * cav + 0.16 * n[2] }) });
    S.surface(`hand claws ${s}`, g, { place, tris: 120, ao: 0.2, skin: () => [[`hand${s}`, 1]], paint: () => ({ m: 'red', s: 0.78 }) });
  }
}

const lipZ = (x) => -1.4 + 0.07 * x * x;
function head(S) {
  const f = field([-4.4, -8.2, -3.7], [4.4, 4.0, 4.0], 0.115);
  f.add(ell([2.65, 2.8, 2.45], [0, 0.4, 0.5])); f.add(ell([2.7, 2.2, 1.6], [0, -0.3, -0.7]), 0.9);
  f.add(cone([0, -1.4, -0.5], [0, -5.2, -0.85], 1.9, 1.4), 0.9); f.add(ell([1.55, 1.0, 0.95], [0, -5.8, -0.8]), 0.6);
  f.add(cone([0, -1.4, 1.4], [0, -5.8, -0.1], 0.95, 0.55), 0.8);
  f.add(both(cone([0.55, -3.6, 0.7], [2.5, -1.3, 1.75], 0.32, 0.46)), 0.4); f.add(both(cone([2.4, -1.3, 1.7], [2.7, 0.8, 2.3], 0.44, 0.35)), 0.4);
  f.add(both(ell([0.34, 0.4, 0.26], [0.6, -6.5, -0.35])), 0.25);
  f.add(both(lidOf(EYES, EYE_R, HEAD.k)), 0.14);
  f.sub(both(ell([0.12, 0.3, 0.1], [0.64, -6.8, -0.3], [unit([1, 0.5, 0.5]), unit([-0.4, 1, 0]), unit([-0.5, -0.2, 1])])), 0.08);
  const yc = -2.3; const xc = halfAt(f, lipZ, yc) - 0.12;
  const mouth = mouthOf(f, { lipZ, xc, yc, yb: -0.2, deep: 1.6 }); mouth.carve(); const gum = gums(mouth, lipZ, -0.2);
  S.surface('head', f, {
    tris: 3500, place: headPlace, whole: true, crease: 0.55, ao: 0.32, error: 0.02, colour: 1.3, skin: headW,
    paint: (p, n, { cav, ridge: r }) => {
      const inn = gum(p, n); if (inn) return inn;
      const a = Math.abs(p[0]); if (Math.hypot((a - 0.65) / 0.17, (p[1] + 6.65) / 0.3, (p[2] + 0.31) / 0.11) < 1) return { m: 'ink', s: 0.2 };
      const brow = ss(1.0, 0.4, Math.hypot((a - 1.6) / 1.3, (p[2] - 1.4 - 0.5 * (a - 1.6)) / 0.5)) * ss(-0.6, -1.6, p[1]);
      return { m: 'skin', s: 0.56 + 0.18 * n[2] + 0.2 * brow - 0.55 * cav + 0.24 * (r - 0.25) + 0.12 * ss(-3.4, -5.6, p[1]) - 0.1 * ss(-1.2, -2.6, p[2]) - 0.1 * ss(1.0, 3.0, p[1]) };
    },
  });
  jawOf(S, mouth, lipZ, { yc, deep: 1.6, place: headPlace, fur: 'skin', tone: 0.52, tris: 860 });
  fangs(S, mouth, lipZ, headPlace, HEAD.k, pair([[14, 0.5, 0.15, 1], [42, 0.95, 0.2, 1], [66, 0.6, 0.17, 1], [26, 0.8, 0.18, 0], [56, 0.5, 0.15, 0]]));
  dragonEyes(S, EYES, { r: EYE_R, brow: (x) => 0.36 + 0.34 * x, slit: 0.15, lash: 0.2, happy: false, glow: 0.24, tris: 320 });
  // spines behind the cheeks and over the brow
  for (const s of SIDES) { const o = sideOf(s); [[[2.1, 0.9, 1.4], [1, 0.8, 0.55], 2.4, 0.55], [[2.4, 0.7, 0.3], [1, 0.8, 0.1], 2.5, 0.58], [[2.3, 0.6, -0.8], [0.9, 0.9, -0.35], 2.0, 0.5], [[1.9, 0.8, -1.6], [0.7, 0.9, -0.7], 1.5, 0.42]].forEach(([a, d, L, r], i) => { const D = unit([d[0] * o, d[1], d[2]]); const q = [a[0] * o, a[1], a[2]]; S.sweep(`spine ${s}${i}`, { pts: [0, 0.5, 1].map((t) => headPlace.p(add(add(q, mul(D, L * t)), [0, 0, 0.4 * t * t]))), seg: 5, sides: 6, up: [0, -1, 0.3], width: (t) => HEAD.k * r * (1 - t ** 1.4) + 0.03, ao: 0.35, paint: ({ t, top }) => ({ m: 'skin', s: 0.42 + 0.2 * top + 0.22 * t }), skin: headW }); }); }
  // the light on its brow: a dash and four dots
  const at = patchOn(f, [0, -0.6, 3.0], [0, 1, 0.4], 0.85);
  glyph(S, 'brow sign', { l: [[[0, 0.42], [0, -0.42]]], d: [[-0.5, 0.42, 0.17], [0.5, 0.42, 0.17], [-0.5, -0.42, 0.17], [0.5, -0.42, 0.17]] }, { at: (u, v) => { const g = at(u, v); return { p: headPlace.p(g.p), n: headPlace.n(g.n) }; }, w: 0.14, lift: 0.09, skin: headW });
  return f;
}

function antlers(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const x1 = (q) => [q[0] * o, q[1], q[2]]; const sk = (p) => { const w = ss(30.6, 32.6, p[2]); return [['head', 1 - w], [`twig${s}`, w]]; };
    antler(S, `antler ${s}`, { beam: [[2.0, -4.8, 30.2], [4.0, -4.2, 32.0], [6.4, -3.4, 33.6], [7.8, -3.0, 36.4], [6.6, -3.0, 41.4]].map(x1), r: 1.1, tip: 0.26, skin: sk, tines: [[0.2, x1([3.0, -4.8, 35.4]), x1([-0.5, 0, 0])], [0.44, x1([10.2, -2.8, 33.4]), [0, 0, -0.5]], [0.56, x1([5.4, -3.4, 38.4]), x1([-0.6, 0, -0.6])], [0.68, x1([10.4, -2.4, 38.8]), x1([0.9, 0, -0.8])], [0.85, x1([8.8, -2.8, 42.0]), x1([0.4, 0, -0.4])]] });
    for (const [i, [a, b]] of [[[9.0, -2.95, 33.0], [10.4, -2.6, 35.6]], [[5.9, -3.35, 36.7], [4.0, -3.6, 39.6]], [[9.8, -2.55, 36.8], [11.4, -2.2, 37.6]]].entries()) S.sweep(`antler twig ${s}${i}`, { pts: [x1(a), lerp3(x1(a), x1(b), 0.55), x1(b)], seg: 3, sides: 5, up: [0, -1, 0], width: (t) => mix(0.42, 0.22, t), ao: 0.4, paint: ({ t, n }) => ({ m: 'wood', s: 0.62 + 0.14 * t + 0.1 * n[2] }), skin: sk });
  }
}

/** The way the back of the tail looks: up along the arch, outwards round the bend of the loop, up again on the ground. */
const outer = (u) => { const c = tailAt(u); const mid = [9.2, 12.8, 7.6]; const w = ss(0.1, 0.2, u) * ss(0.6, 0.5, u); const tan = unit(sub(tailAt(Math.min(1, u + 0.01)), tailAt(Math.max(0, u - 0.01)))); return across(add(mul(unit(sub(c, mid)), w), mul([0, 0, 1], 1 - w)), tan); };
function tail(S) {
  S.sweep('tail', {
    pts: LINE.map((p) => p.slice(0, 3)), seg: 62, sides: 14, up: [0, 0, 1], width: (t) => tailR(t), ao: 0.45, skin: (p, { t }) => tailW(t),
    paint: ({ t, n }) => { const r = (t * 46) % 1; const top = dot(n, outer(t)); return top < -0.52 && t < 0.86 ? { m: 'belly', s: 0.56 + 0.18 * n[2] - 0.12 * r - 0.3 * ss(0.12, 0, r) } : { m: 'skin', s: 0.52 + 0.2 * n[2] + 0.08 * top - 0.14 * ss(0.05, 0, t) + 0.12 * ss(0.8, 1, t) }; },
  });
  // two curled leaves on the stalk
  for (const [i, [a, b, c]] of [[[1.6, -0.2, 1.4], [3.6, -0.4, 2.2], [3.9, -0.5, 0.4]], [[-1.4, 0, 0.7], [-3.0, -0.2, 0.9], [-3.6, -0.3, -0.8]]].entries()) { const q = tailAt(0.9 + i * 0.012); S.sweep(`curl ${i}`, { pts: [q, add(q, a), add(q, b), add(q, c)], seg: 9, sides: 6, round: 0.4, up: [0, -0.4, 1], width: (t) => 0.95 * Math.sin(Math.PI * clamp(0.16 + 0.84 * t)) ** 0.8 + 0.05, thick: 0.28, ao: 0.3, paint: ({ side, top }) => ({ m: 'leaf', s: 0.74 - 0.24 * Math.abs(side) - (top < 0 ? 0.14 : 0) }), skin: () => tailW(0.92) }); }
}

/** The bark: jagged teeth along the spine, from the crown to where the stalk begins. */
function ridge(S, F) {
  const tooth = (name, p, n, back, L, W, skin) => { const d = unit(add(n, mul(back, 0.55))); S.sweep(name, { pts: [add(p, mul(n, -0.5)), add(p, mul(d, L * 0.45)), add(add(p, mul(d, L)), mul(back, L * 0.22))], seg: 3, sides: 5, caps: false, up: back, width: (t) => W * (1 - 0.94 * t ** 1.1), thick: (t) => W * 1.25 * (1 - 0.94 * t ** 1.1), ao: 0.45, paint: ({ t, a }) => ({ m: 'bark', s: 0.32 + 0.4 * t + 0.12 * Math.sin(a * 2 + L * 9) }), skin }); };
  // the head and the neck, then the back
  for (let i = 0; i < 6; i++) { const t = i / 5; const p = headPlace.p([0, mix(0.6, 2.9, t), mix(2.9, -0.4, t)]); tooth(`mane ${i}`, p, headPlace.n(unit([0, mix(0.15, 1, t), mix(1, 0.1, t)])), headPlace.n(unit([0, 1, -0.7])), 2.2, 0.85, headW); for (const o of [1, -1]) if (i > 0) { const q = headPlace.p([o * 1.3, mix(0.5, 2.5, t), mix(2.5, -0.7, t)]); tooth(`mane ${i}${o}`, q, headPlace.n(unit([o * 0.6, mix(0.2, 1, t), mix(1, 0, t)])), headPlace.n(unit([o * 0.3, 1, -0.7])), 1.8, 0.7, headW); } }
  for (let i = 0; i < 9; i++) { const z = mix(25.0, 13.4, i / 8); const { p, n } = out(F, [0, z > 20 ? -2.2 - (z - 20) * 0.24 : -0.9, z], [0, 1, 0.12]); tooth(`neck ${i}`, p, n, [0, 0.2, -1], 1.9 + 0.3 * (i % 2), 0.95, trunkW); }
  for (let i = 0; i < 5; i++) { const { p, n } = out(F, [0, mix(4.4, 10.6, i / 4), 9.5], [0, 0, 1]); tooth(`back ${i}`, p, n, [0, 1, 0], 1.8 + 0.3 * (i % 2), 1.0, trunkW); }
  for (let i = 0; i < 26; i++) { const u = mix(0.035, 0.84, i / 25); const c = tailAt(u); const n = outer(u); if (n[2] < 0.1) continue; const tan = unit(sub(tailAt(u + 0.01), tailAt(u - 0.01))); tooth(`tail ${i}`, add(c, mul(n, tailR(u) * 0.94)), n, tan, (1.9 + 0.35 * (i % 2)) * mix(1, 0.6, i / 25), mix(1.0, 0.6, i / 25), () => tailW(u)); }
}

/**
 * The signs: broken specks of light, as in the sprite. Deliberately nothing with hooked or right-angled arms turning round a middle: rows of
 * dashes that all run one way, a leaf open at its foot, one lone curl, a ring round a dot. `l` strokes, `d` dots [x, y, r].
 */
const round = (cx, cy, r, a0, a1, n = 9, r1 = r) => Array.from({ length: n }, (_, i) => { const a = mix(a0, a1, i / (n - 1)) * DEG; const q = mix(r, r1, i / (n - 1)); return [cx + q * Math.cos(a), cy + q * Math.sin(a)]; });
const side = (o) => Array.from({ length: 8 }, (_, i) => { const t = i / 7; return [o * (0.03 + 0.17 * t + 0.5 * Math.sin(Math.PI * t) ** 0.85), 0.84 - 1.6 * t]; });   // one edge of a leaf, tip to stalk, open at the foot
const SIGNS = [
  { l: [side(1), side(-1), [[0, 0.14], [0, -0.36]]] },
  { l: [[[-0.8, 0.4], [-0.25, 0.4]], [[0.1, 0.4], [0.75, 0.4]], [[-0.45, -0.2], [0.3, -0.2]]], d: [[0.68, -0.2, 0.15], [-0.1, -0.72, 0.13]] },
  { l: [round(0, 0, 0.72, 60, 380, 13)], d: [[0, 0, 0.2]] },
  { l: [round(0, 0, 0.78, -80, 300, 15, 0.2)], d: [[0.62, 0.72, 0.14]] },
];
/** Strokes with one even breadth and round dots, laid on whatever `at(u, v)` gives. */
function glyph(S, name, { l = [], d = [] }, { at, w = 0.13, lift = 0.1, skin }) {
  const v = []; const T = []; const put = (x, y) => { const q = at(x, y); v.push({ p: add(q.p, mul(q.n, lift)), n: q.n, m: 'rune', s: 0.62, glow: 0.3, ao: 0, skin: skin(q.p) }); };
  for (const q of l) {
    const n = Math.max(q.length, 4); const pts = q.length === 2 ? Array.from({ length: n }, (_, i) => [mix(q[0][0], q[1][0], i / (n - 1)), mix(q[0][1], q[1][1], i / (n - 1))]) : q; const o = v.length;
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(n - 1, i + 1)]; const k = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const m = [-(b[1] - a[1]) / k, (b[0] - a[0]) / k]; for (const e of [-1, 1]) put(p[0] + m[0] * w * e, p[1] + m[1] * w * e); });
    for (let i = 0; i + 1 < n; i++) { const a = o + i * 2; T.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  for (const [x, y, r] of d) { const o = v.length; put(x, y); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; put(x + r * Math.cos(a), y + r * Math.sin(a)); } for (let i = 0; i < 7; i++) T.push(o, o + 1 + i, o + 1 + ((i + 1) % 7)); }
  for (let t = 0; t < T.length; t += 3) if (dot(cross(sub(v[T[t + 1]].p, v[T[t]].p), sub(v[T[t + 2]].p, v[T[t]].p)), v[T[t]].n) < 0) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  mesh(S, name, v, T, { ghost: true });
}
/** The signs of light, scattered over its skin. */
function signs(S, F) {
  let k = 0; const put = (c, d, r, i) => { const { p } = out(F, c, unit(d)); const at = patchOn(F, p, [0, 0, 1], r); glyph(S, `sign ${k++}`, SIGNS[i], { at, skin: bodyW }); };
  for (const o of [1, -1]) { put([0, -0.9, 17.4], [o * 1.0, -0.35, 0.05], 1.4, o > 0 ? 0 : 1); put([0, -2.4, 23.2], [o, -0.2, 0], 1.0, 2); put(lerp3(LEG[o > 0 ? 'BL' : 'BR'].hip, LEG[o > 0 ? 'BL' : 'BR'].knee, 0.5), [o, -0.15, 0], 1.6, o > 0 ? 3 : 0); put(lerp3(LEG[o > 0 ? 'FL' : 'FR'].hip, LEG[o > 0 ? 'FL' : 'FR'].knee, 0.5), [o, -0.5, 0], 1.35, o > 0 ? 1 : 3); put([0, 5.2, 9.8], [o, 0, 0.35], 1.25, 2); put([0, -0.6, 17], [o * 0.6, 1, 0.1], 1.15, o > 0 ? 2 : 1); }
  for (const [i, u] of [0.1, 0.17, 0.25, 0.33, 0.46, 0.56, 0.66].entries()) for (const o of i % 2 ? [1] : [-1, 1]) {
    const c = tailAt(u); const n = outer(u); const tan = unit(sub(tailAt(u + 0.01), tailAt(u - 0.01))); const b = cross(tan, n); const R = tailR(u);
    const at = (x, y) => { const a = o * (0.9 + 0.3 * (i % 3)) + (y * 0.9) / R; const d = add(mul(n, Math.cos(a)), mul(b, Math.sin(a))); return { p: add(add(c, mul(d, R)), mul(tan, x * 0.95)), n: d }; };
    glyph(S, `tail sign ${i}${o}`, SIGNS[(i + (o > 0 ? 1 : 0)) % 4], { at: (x, y) => at(x * 1.15, y * 1.15), skin: () => tailW(u) });
  }
}

/** A broad leaf: light flesh between a dark midrib and short side veins, both faces. */
function frond(S, name, { root, tip, W, bow, face, m = 'leaf', tone = 0, skin, seg = 7 }) {
  blade(S, name, {
    pts: [0, 0.33, 0.66, 1].map((t) => add(lerp3(root, tip, t), mul(bow, Math.sin(Math.PI * t)))), up: face, wl: (t) => W * Math.sin(Math.PI * clamp(0.1 + 0.9 * t)) ** 0.75 + 0.01, wr: (t) => W * 0.94 * Math.sin(Math.PI * clamp(0.1 + 0.9 * t)) ** 0.75 + 0.01, thick: (t) => W * 0.24 * (1 - 0.7 * t),
    xs: [-1, -0.5, -0.07, 0.07, 0.5, 1], hs: [0, 0.5, 1, 1, 0.5, 0], seg, ao: 0.4, skin,
    paint: ({ t, k, x, face: f }) => { const i = Math.round(t * seg); const vein = (k === 1 || k === 3) && i % 2 === (k === 1 ? 0 : 1) ? 0.12 : 0; return { m, s: (k === 2 ? 0.2 : k === 0 || k === 4 ? 0.58 : 0.8) - vein - 0.34 * ss(0.3, 0, t) - (f < 0 ? 0.1 : 0) - 0.08 * Math.abs(x) + tone }; },
  });
}
/** A little sunflower lying on the leaves: twelve petals of four facets each and a dark heart, one face. */
function daisy(S, name, { at, n, r, skin }) {
  const N = unit(n); const U = across([0, 0, 1], N); const V = cross(U, N); const P = 10; const v = []; const T = []; const w = skin(at); const pt = (a, q, h) => add(at, add(mul(add(mul(U, Math.cos(a)), mul(V, Math.sin(a))), r * q), mul(N, r * h)));
  for (let i = 0; i < P; i++) { const a = (i / P) * Math.PI * 2; const d = Math.PI / P; for (const e of [1, -1]) { const q = [pt(a, 0.3, 0.14), pt(a + e * d * 0.86, 0.32, 0.04), pt(a + e * d * 0.8, 0.66, 0.05), pt(a, 1, 0.1), pt(a, 0.62, 0.2)]; let g = unit(cross(sub(q[2], q[0]), sub(q[3], q[0]))); if (dot(g, N) < 0) g = mul(g, -1); const o = v.length; q.forEach((p, k) => v.push({ p, n: g, m: 'petal', s: [0.2, 0.18, 0.62, 0.95, 0.74][k] + (e > 0 ? 0.06 : -0.06), glow: 0.05, ao: 0.1, skin: w })); T.push(o, o + 1, o + 2, o, o + 2, o + 4, o + 4, o + 2, o + 3); } }
  const M = 10; const c = v.length; v.push({ p: pt(0, 0, 0.32), n: N, m: 'seed', s: 0.8, ao: 0.1, skin: w }); for (const [q, h, s] of [[0.2, 0.28, 0.4], [0.4, 0.1, 0.16]]) for (let i = 0; i < M; i++) { const a = (i / M) * Math.PI * 2; v.push({ p: pt(a, q, h), n: unit(add(N, mul(add(mul(U, Math.cos(a)), mul(V, Math.sin(a))), q * 1.6))), m: 'seed', s: s + (i % 2 ? 0.12 : 0), ao: 0.1, skin: w }); }
  for (let i = 0; i < M; i++) { const j = (i + 1) % M; T.push(c, c + 1 + i, c + 1 + j, c + 1 + i, c + 1 + M + i, c + 1 + M + j, c + 1 + i, c + 1 + M + j, c + 1 + j); }
  for (let t = 0; t < T.length; t += 3) if (dot(cross(sub(v[T[t + 1]].p, v[T[t]].p), sub(v[T[t + 2]].p, v[T[t]].p)), v[T[t]].n) < 0) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  mesh(S, name, v, T);
}

/** The wing: a stem, a fan of light leaves over a fan of dark ones, sunflowers on both sides of it. */
function wing(S, s) {
  const o = sideOf(s); const X = (p) => [p[0] * o, p[1], p[2]]; const face = X(unit([0.32, -1, 0.05])); const e = J.wing2.L;
  const sk = (p) => { const w = ss(2.4, 4.4, Math.abs(p[0])); const f = ss(-2.4, 2.8, (Math.abs(p[0]) - e[0]) * 0.72 + (p[2] - e[2]) * 0.7); return [['chest', 1 - w], [`wing${s}`, w * (1 - f)], [`wing2${s}`, w * f]]; };
  // [root along the stem, tip, half width, bow, depth]
  const light = [[0.98, [23.4, 9.6, 36.6], 2.9, 1.6], [0.9, [17.0, 7.0, 36.4], 2.3, 0.4], [1.0, [11.6, 5.2, 36.6], 1.8, 0], [0.8, [24.0, 9.8, 29.8], 2.6, 0.9], [0.62, [20.8, 8.8, 23.0], 2.4, 0.3], [0.46, [16.4, 7.4, 17.6], 2.2, 0.1], [0.3, [11.4, 5.6, 14.8], 1.9, -0.2]];
  light.forEach(([t, b, W, up], i) => frond(S, `leaf ${s}${i}`, { root: X(add(spline(ARM, Math.min(1, t)), [0, -0.1 - 0.12 * (i % 2), 0])), tip: X(b), W, bow: X([-0.2 * up, -0.3, up]), face, skin: sk, tone: 0.05 - 0.03 * i }));
  [[0.72, [22.6, 10.0, 26.2], 2.4], [0.55, [18.8, 8.8, 20.2], 2.3], [0.38, [13.8, 7.2, 15.6], 2.2], [0.95, [20.4, 9.2, 33.4], 2.2], [0.18, [8.6, 5.2, 13.2], 1.7]].forEach(([t, b, W], i) => frond(S, `dark leaf ${s}${i}`, { root: X(add(spline(ARM, t), [0, 0.7, 0])), tip: X(b), W, bow: X([0, 0.2, 0.4]), face, m: 'dark', tone: 0, skin: sk, seg: 6 }));
  S.sweep(`stem ${s}`, { pts: ARM.map(X), seg: 10, sides: 8, up: face, width: (t) => spline1([1.6, 1.3, 1.0, 0.3], t), ao: 0.45, paint: ({ t, n }) => ({ m: 'skin', s: 0.36 + 0.2 * t + 0.2 * n[2] }), skin: sk });
  for (const [i, [p, r]] of [[[14.4, 5.9, 28.2], 3.0], [[11.6, 5.0, 23.6], 2.0], [[8.8, 3.9, 21.0], 1.55]].entries()) { daisy(S, `daisy ${s}${i}`, { at: X(add(p, [0, -1.0, 0])), n: X([0.25, -1, 0.1]), r, skin: sk }); daisy(S, `back daisy ${s}${i}`, { at: X(add(p, [0, 1.5, 0])), n: X([-0.25, 1, 0.1]), r, skin: sk }); }
}

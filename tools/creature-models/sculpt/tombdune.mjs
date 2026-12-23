// Tombdune (what Gravelwisp finds in the end): a spirit and the sarcophagus it will not leave. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a tapering stone coffin on four stepped feet, its corners cut off, its rim broken and climbing to the back; golden signs let into it: a
// diamond on the front and the back, two bars on either side, a line under the rim; its deep arched lid thrown open behind, dark within, a sign on each cheek;
// out of it wells a violet spirit, half cloth and half slime, falling in folds over the rim, wet lights on breast and hands; two long arms that end in
// hands that melt; over its face a stone mask with a crest, a golden V of a brow, a small diamond above it, and white eyes with a pink heart.
// The stance is the game's: facing -Y, the coffin on its feet, the spirit upright in it with its hands over the sides.
//
// The art's diamonds hold a bent spiral. Bent hooks can be misread at game size, so the diamonds here hold a smaller diamond instead.
import { DEG, add, both, cone, dot, ell, field, len, mix, mul, placeAt, rbox, sculpture, spline1, ss } from '../src/sculpt.mjs';
import { SIDES, decal, sideOf } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { skinOf } from './lib/skin.mjs';
import { layEye, on, skinPatch } from './burrowyrm.mjs';
import { clawHand, handAxes, limb, lr, pleats } from './darkone.mjs';
import { eyesOn } from './grubolt.mjs';
import { WORLD } from './scorpit.mjs';
import { inkLine } from './shiveruff.mjs';

export const RAMPS = {
  stone: [[0, '#4a2c20'], [0.2, '#7e5038'], [0.4, '#ae764e'], [0.58, '#d29260'], [0.76, '#ecae78'], [0.9, '#fcc89a'], [1, '#ffe2c4']],
  dark: [[0, '#0e0a12'], [0.5, '#251c26'], [1, '#4a3a3c']],
  gold: [[0, '#7c3e08'], [0.3, '#c47010'], [0.55, '#f49c18'], [0.78, '#ffbc38'], [1, '#ffe088']],
  ooze: [[0, '#2a103c'], [0.2, '#4a2264'], [0.4, '#6c3688'], [0.58, '#8c4aa6'], [0.76, '#aa68c0'], [0.9, '#cc98de'], [1, '#f0d8fa']],
  wet: [[0, '#b890d8'], [0.5, '#f0e0fc'], [1, '#ffffff']],
  spark: [[0, '#a02c8c'], [0.35, '#e060c4'], [0.65, '#fcaee8'], [0.88, '#fff0fc'], [1, '#ffffff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const HEAD = [[ell([5.3, 5.1, 5.6], [0, -1.8, 30.0]), 0], [ell([4.6, 3.8, 3.4], [0, -2.6, 29.0]), 1.4]]; const face = skinOf(HEAD);
export const EYES = eyesOn(face, 2.95, 29.3, { tilt: 14, flat: 0.3, k: 0, y0: -18 }); const ER = [1.95, 1.65];
export const J = {
  box: [0, 0, 0], lid: [0, 7.4, 22.6], spill: [0, -5.6, 18.2], body: [0, 0, 16], chest: [0, -0.4, 21.6], head: [0, -1.2, 25.4],
  shoulder: lr([4.2, -1.2, 22.8]), elbow: lr([9.8, -2.6, 20.8]), wrist: lr([14.4, -3.6, 22.6]), drop: lr([15.6, -4.6, 14.6]),
};
export const HANDS = Object.fromEntries(SIDES.map((s) => [s, handAxes([sideOf(s) * 0.34, -0.3, -0.9], [sideOf(s) * 0.85, -0.3, 0.45])]));

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  coffin(S); lid(S); const f = spirit(S); mask(S); eyes(S); arms(S); lights(S, f);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

// ---- stone --------------------------------------------------------------------------------------------------------------

/** A diamond's true distance in its own plane, `w` and `h` its half diagonals. */
const diamond = (x, z, w, h) => (Math.abs(x) / w + Math.abs(z) / h - 1) / Math.hypot(1 / w, 1 / h);
const box2 = (x, z, w, h) => Math.max(Math.abs(x) - w, Math.abs(z) - h);
/** The sign: a diamond frame round a small full one, and a stroke along each lower side. */
const sign = (x, z, w, h) => Math.min(Math.abs(diamond(x, z, w, h) + 0.5) - 0.42, diamond(x, z, w * 0.3, h * 0.3), Math.max(Math.abs(diamond(x, z, w + 1.7, h + 1.7) + 0.3) - 0.28, z + 0.32 * h, 0.9 - Math.abs(x)));
/** The coffin's outside: how far out a point lies of its eight tapering sides. */
const sides = (x, y, z, W = 9.4, D = 7.9) => { const k = mix(0.79, 1, (z - 3.6) / 15); return Math.max(Math.abs(x) - W * k, Math.abs(y) - D * k, (Math.abs(x) + Math.abs(y)) * 0.7071 - (W + D) * 0.7071 * 0.8 * k) * 0.98; };
const jag = (a) => { const V = [[-180, 0.2], [-150, -0.6], [-118, 0.5], [-84, -0.2], [-52, 0.7], [-41, -2.7], [-31, 0.6], [-14, 0.9], [2, -0.5], [15, 0.7], [44, 0.1], [70, 0.7], [96, -0.5], [130, 0.4], [156, -0.4], [180, 0.2]]; let i = 0; while (i < V.length - 2 && V[i + 1][0] < a) i++; return mix(V[i][1], V[i + 1][1], (a - V[i][0]) / (V[i + 1][0] - V[i][0])); };
const rim = (x, y) => 17.4 + 6.2 * ss(-0.5, 5.4, y) + jag(Math.atan2(x, -y) / DEG);
const grain = (p) => 0.035 * Math.sin(p[2] * 1.7 + 1.2 * Math.sin(p[0] * 0.5 + p[1] * 0.4)) + 0.03 * Math.sin(p[0] * 2.1 + p[2] * 0.6) * Math.sin(p[1] * 1.8);
const stone = (p, n, { cav, ridge }) => ({ m: 'stone', s: 0.68 + 0.18 * n[2] - 0.1 * n[0] - 0.05 * n[1] - 0.4 * cav + 0.45 * Math.max(0, ridge - 0.32) + grain(p) });
function coffin(S) {
  const f = field([-11, -9.8, -0.6], [11, 9.8, 26.6], 0.24); const skin = on('box');
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(sides(x, y, z), 3.4 - z, (z - rim(x, y)) * 0.8) }); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(sides(x, y, z, 7.9, 6.4), 5.4 - z) }, 0.2);
  // a base moulding, and four feet in two steps
  f.add({ lo: [-11, -9.8, 2.6], hi: [11, 9.8, 6.4], d: (x, y, z) => Math.max(sides(x, y, z, 9.9, 8.4), Math.abs(z - 4.1) - 0.75) }, 0.1);
  for (const x of [-1, 1]) for (const y of [-1, 1]) { f.add(rbox([2.35, 2.2, 1.75], [x * 6.0, y * 5.0, 4.8], 0.35), 0.05); f.add(rbox([1.75, 1.6, 1.9], [x * 6.1, y * 5.1, 1.7], 0.3), 0.05); }
  f.warp(f.lo, f.hi, (x, y, z) => 0.05 * Math.sin(x * 1.1 + z * 0.7) * Math.sin(y * 1.3 - z * 0.5));
  S.surface('coffin', f, { tris: 3600, crease: 0.9, ao: 0.45, whole: true, colour: 0.9, error: 0.03, skin, paint: (p, n, q) => (sides(...p, 7.9, 6.4) < 0.5 && p[2] > 5.2 && dot(n, [p[0], p[1], 0]) < 0.3 * len([p[0], p[1], 0]) && p[2] < rim(p[0], p[1]) - 0.25 ? { m: 'dark', s: 0.25 } : stone(p, n, q)) });
  const mark = (x, y, z) => {
    const flat = Math.abs(y) > 5.6 * mix(0.8, 1, (z - 3.6) / 15) && Math.abs(x) < 6.6 ? 1 : Math.abs(x) > 6.8 * mix(0.8, 1, (z - 3.6) / 15) && Math.abs(y) < 5.0 ? 2 : 0; const r = rim(x, y) - jag(Math.atan2(x, -y) / DEG); const line = Math.abs(z - r + 2.5) - 0.34;
    if (flat === 1) return Math.min(sign(x, z - 10.0, 4.3, 4.5), Math.max(line, 2.6 - Math.abs(x), Math.abs(x) - 5.7));
    return flat === 2 ? Math.min(Math.max(line, Math.abs(y) - 4.6), Math.min(box2(y - 1.5, z - 10.6, 0.62, 3.2), box2(y + 1.5, z - 10.2, 0.62, 2.6))) : 1;
  };
  skinPatch(S, 'signs', f, [-10.6, -9.4, 5], [10.6, 9.4, 25], (p) => mark(...p), { h: 0.2, by: 0.13, tris: 2400, skin, paint: (p, n) => ({ m: 'gold', s: 0.62 + 0.16 * n[2] - 0.08 * n[0], glow: 0.14 }) });
  // cracks that run down from the rim
  for (const [i, l] of [[[-6.6, -7.4, 14.0], [-6.0, -7.4, 12.2], [-6.5, -7.2, 10.6]], [[6.8, -6.4, 17.0], [6.2, -6.8, 15.4], [6.6, -6.8, 13.8], [6.2, -6.6, 12.8]], [[-8.6, 3.0, 19.4], [-8.4, 2.2, 17.4], [-8.6, 2.6, 15.8]], [[4.6, 7.6, 21.6], [4.0, 7.6, 19.6], [4.6, 7.4, 17.8]]].entries()) decal(S, `crack ${i}`, f, { pts: l, w: (t) => 0.17 * (1 - t) + 0.03, seg: 8, line: true, m: 'dark', s: 0.6, lift: 0.04, ao: 0, skin });
}

/** The lid's outline from the front: straight cheeks under an arch. */
const arch = (x, z, w, top) => { const s = 30.6; return z < s ? Math.abs(x) - w : (Math.hypot(x / w, (z - s) / (top - s)) - 1) * Math.min(w, top - s); };
/** It leans back a little. */
const LEAN = 9 * DEG; const lean = (x, y, z) => { const a = y - J.lid[1]; const b = z - J.lid[2]; return [x, J.lid[1] + a * Math.cos(LEAN) - b * Math.sin(LEAN), J.lid[2] + a * Math.sin(LEAN) + b * Math.cos(LEAN)]; };
function lid(S) {
  const f = field([-10.4, -1.6, 19], [10.4, 15.6, 41.6], 0.25); const skin = on('lid');
  f.add({ lo: f.lo, hi: f.hi, d: (x0, y0, z0) => { const [x, y, z] = lean(x0, y0, z0); return Math.max(arch(x, z, 8.9 - 0.04 * (y - 1), 39.8), 1.0 - y + 0.5 * Math.sin(z * 0.9) * Math.sin(x * 0.7), y - 9.8 + 0.012 * x * x, 21.4 - z); } }, 0); f.warp(f.lo, f.hi, (x, y, z) => 0.05 * Math.sin(x * 1.3 + z * 0.8) * Math.sin(y * 1.1));
  f.sub({ lo: f.lo, hi: f.hi, d: (x0, y0, z0) => { const [x, y, z] = lean(x0, y0, z0); return Math.max(arch(x, z, 7.0, 37.9), y - 8.0, 19 - z); } }, 0.2);
  S.surface('lid', f, { tris: 2100, crease: 0.9, ao: 0.4, whole: true, colour: 0.9, error: 0.03, skin, paint: (p, n, q) => { const [x, y, z] = lean(...p); return arch(x, z, 7.0, 37.9) < 0.3 && y < 8.3 && y > 1.5 && (n[0] * x < 0.1 || n[1] < -0.4) && n[1] < 0.4 && !(y < 1.8 && n[1] < -0.6) ? { m: 'dark', s: 0.3 } : stone(p, n, q); } });
  skinPatch(S, 'lid signs', f, [-10.2, -1.4, 21], [10.2, 15.4, 41], (p) => { const [x, y, z] = lean(...p); if (Math.abs(x) > 7.4 && z < 34) return sign(y - 5.0, z - 28.4, 2.5, 3.4); return y > 8.8 ? sign(x, z - 29.6, 4.2, 4.8) : 1; }, { h: 0.2, by: 0.13, tris: 1300, skin, paint: (p, n) => ({ m: 'gold', s: 0.6 + 0.16 * n[2] - 0.08 * n[0], glow: 0.14 }) });
}

// ---- the spirit ---------------------------------------------------------------------------------------------------------

const V = [[-26, 0.75], [6, 0.9], [34, 0.6], [66, 0.8], [104, 0.55], [142, 0.85], [178, 0.6], [214, 0.85], [250, 0.6], [292, 0.8]]; const fold = pleats(V);
const spiritW = (p) => { const a = ss(12.5, 19.5, p[2]); const b = ss(19.6, 23.4, p[2]); const c = ss(23.6, 27.0, p[2]); const k = a; return [['box', 1 - k], ['body', k * (1 - b)], ['chest', k * b * (1 - c)], ['head', k * b * c]]; };
/** What runs over the rim stays there; higher up it goes along with the breast. */
const spillW = (p) => { const k = ss(18.6, 22.6, p[2]) * ss(-7.4, -6.2, p[1]); return [['spill', 1 - k], ...spiritW(p).map(([j, w]) => [j, w * k])]; };
function spirit(S) {
  const f = field([-9.4, -11.6, 8], [9.4, 8.6, 38], 0.24); f.add(ell([7.6, 6.2, 5.0], [0, 0, 13.4])); f.add(cone([0, 0, 15.4], [0, -0.6, 20.4], 5.9, 4.7), 2.4); f.add(cone([0, -0.6, 20.4], [0, -1.6, 26], 4.4, 3.6), 1.6); for (const [q, k] of HEAD) f.add(q, k || 1.6); f.add(both(cone([2.4, -0.8, 21.6], [4.8, -1.2, 22.8], 2.8, 2.0)), 1.6);
  // it runs over the rim in one flat sheet off the middle of the breast, and only below the rim does that part into drips, no two as long; a piece of its own, which it draws
  // in after it when it goes down. [across, how low it hangs, how thick the drip is]
  const g = field([-6.4, -11.6, 10], [6.4, 2, 26.4], 0.2);
  for (const [x, z, r] of [[-3.7, 16.7, 0.5], [-2.75, 14.4, 0.62], [-1.8, 16.0, 0.5], [-0.85, 12.6, 0.72], [0.2, 15.4, 0.55], [1.15, 13.9, 0.6], [2.1, 16.3, 0.5], [3.0, 15.1, 0.55]]) {
    const P = [[x * 0.42, -3.7, 23.4], [x * 0.66, -4.9, 20.6], [x * 0.9, -6.7, 18.7], [x, -8.0, 17.7]]; for (let i = 0; i < 3; i++) g.add(cone(P[i], P[i + 1], 0.95, 0.8), 0.9);
    g.add(cone(P[3], [x, -8.12, 16.6], 0.8, 0.62), 0.9); g.add(cone([x, -8.12, 16.8], [x * 1.01, -8.2, Math.min(16.5, z + 0.7)], 0.6, r * 0.72), 0.45); g.add(ell([r, r * 0.9, r * 1.25], [x * 1.01, -8.2, z + 0.5]), 0.4);
  }
  S.surface('spill', g, { tris: 900, crease: 1.0, ao: 0.3, whole: true, colour: 0.8, error: 0.025, skin: spillW, paint: (p, n, { cav }) => ({ m: 'ooze', s: 0.57 + 0.18 * n[2] - 0.08 * n[0] - 0.4 * cav }) });
  const deg = (p) => Math.atan2(p[0], -(p[1] + 0.8)) / DEG + 2.2 * (p[2] - 18); f.warp(f.lo, f.hi, (x, y, z) => { const q = fold(deg([x, y, z])); const k = ss(28.5, 22, z) * ss(-8.0, -6.6, y) * mix(0.42, 1, ss(-3, 2, y)); return k * (0.75 * q.h - 0.6 * q.gap); });
  S.surface('spirit', f, { tris: 4200, crease: 1.1, ao: 0.35, whole: true, colour: 0.9, error: 0.025, skin: spiritW, paint: (p, n, { cav }) => { const q = fold(deg(p)); const k = ss(28.5, 22, p[2]) * ss(-8.0, -6.6, p[1]) * mix(0.4, 1, ss(-3, 2, p[1])); const eye = p[1] < -3 ? ss(2.9, 2.0, Math.hypot(Math.abs(p[0]) - 2.95, p[2] - 29.3)) : 0; return { m: 'ooze', s: 0.56 + 0.18 * n[2] - 0.08 * n[0] - 0.4 * cav + k * (0.1 * q.h + 0.2 * q.lit - 0.3 * q.gap ** 2) + 0.1 * ss(24, 34, p[2]) * ss(0, 0.8, n[2]) - 0.04 * eye }; } });
  return { at: (x, y, z) => Math.min(f.at(x, y, z), p2(x, y, z) ? g.at(x, y, z) : 9), grad: (x, y, z, e) => (p2(x, y, z) && g.at(x, y, z) < f.at(x, y, z) ? g.grad(x, y, z, e) : f.grad(x, y, z, e)), h: f.h };
  function p2(x, y, z) { return Math.abs(x) < 7.2 && y < 1.7 && y > -11.4 && z > 12.3 && z < 26; }
}

/** The mask: a plate of stone before the face, a crest on it, a golden brow let into it, two holes to look through. */
function mask(S) {
  const C = [0, -2.5, 30.2]; const R = [6.9, 5.7, 6.9]; const E = ell(R, C); const o = (x) => Math.abs(x);
  const hole = (x, z) => { const a = o(x) - 2.95; const b = z - 29.3; const t = 14 * DEG; const u = a * Math.cos(t) + b * Math.sin(t); const v = -a * Math.sin(t) + b * Math.cos(t); return Math.max((Math.hypot(u / 2.1, v / 1.75) - 1) * 1.75, v - 1.05 - 0.12 * u); };
  const outline = (x, z) => { const a = o(x); const w = spline1([1.6, 4.4, 5.8, 6.3, 6.4, 5.8], Math.min(1, Math.max(0, (z - 25.2) / 8.4))); const plate = Math.max((a - w) * 0.9, 25.2 - z - 0.1 * a, z - 33.4 + 0.10 * a * a * 0.6); const crest = Math.hypot(x / 3.0, (z - 33.6) / 3.0) * 3.0 - 3.0; const beak = Math.max(a - 0.5 * (z - 23.4), z - 26); const chip = Math.max(Math.abs(x + 3.4) - 0.75 - 0.1 * (z - 24), z - 26.4, 24.3 - z); return Math.min(plate, crest, beak, chip); };
  const f = field([-8.2, -10.4, 22.6], [8.2, -0.4, 38], 0.17); const skin = on('head');
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const q = E.d(x, y, z) - 0.9 * Math.exp(-(((z - 34.4) / 2.2) ** 2 + (x / 2.6) ** 2)); return Math.max(q, -q - 1.25, outline(x, z), -hole(x, z), y + 2.6); } });
  S.surface('mask', f, { tris: 2300, crease: 0.7, ao: 0.35, whole: true, colour: 0.9, error: 0.02, skin, paint: (p, n, q) => (E.d(...p) < -0.75 && n[1] > 0.1 ? { m: 'dark', s: 0.4 } : { ...stone(p, n, q), s: stone(p, n, q).s + 0.09 - 0.14 * ss(0.9, 0.1, hole(p[0], p[2])) }) });
  const brow = (x, z) => { const a = o(x); const t = Math.min(1, Math.max(0, (a - 0.2) / 6.0)); const c = mix(30.7, 33.7, t) - 0.3 * Math.sin(Math.PI * t); return Math.max(Math.abs(z - c) - mix(0.72, 0.42, t), a - 6.1); }; const gem = (x, z) => Math.min(Math.abs(diamond(x, z - 34.2, 1.75, 1.95) + 0.3) - 0.3, diamond(x, z - 34.2, 0.62, 0.7));
  skinPatch(S, 'brow', f, [-7.8, -10.2, 28], [7.8, -1.2, 37.6], (p) => (p[1] > -3.2 || E.d(...p) < -0.5 ? 1 : Math.min(brow(p[0], p[2]), gem(p[0], p[2]))), { h: 0.14, by: 0.2, tris: 1100, skin, paint: (p, n) => ({ m: 'gold', s: 0.64 + 0.2 * n[2] - 0.08 * n[0], glow: 0.16 }) });
}
function eyes(S) {
  const f = field([-6.4, -9, 24], [6.4, 4, 36.4], 0.2); for (const [q, k] of HEAD) f.add(q, k); const look = process.argv[1]?.endsWith('look.mjs');
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const [rx, rz] = ER;
    layEye(S, E, f, WORLD, 1, () => glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.7, k: 0.94, rim: { m: 'ooze', s: 0.05 }, lid: (x) => 0.6 * rz + 0.2 * x, joint: `eye${s}`, layers: [{ at: [0, 0], r: [rx * 0.95, rz * 0.95], m: 'spark', s: (x, z, q) => 0.96 - 0.12 * q, glow: 0.4, rings: 4 }, { at: [-0.2 * o, -0.05], r: [0.66, 0.78], m: 'spark', s: 0.5, glow: 0.4, rings: 3 }, { at: [-0.2 * o, -0.05], r: [0.28, 0.38], m: 'spark', s: 0.2, glow: 0.3 }] }), { lens: [...ER, 0.7], keep: 0.9, off: 0.3 });
    if (look) continue; const at = (l) => l.map(([x, z]) => { let q = add(add(E.at, mul(E.axes[0], x * o * rx)), add(mul(E.axes[2], z * rz), mul(E.axes[1], -2.4))); for (let i = 0; i < 80 && f.at(...q) > 0.32; i++) q = add(q, mul(E.axes[1], 0.05)); return q; });
    for (const [nm, l] of [['shut', [[-0.74, -0.06], [-0.25, -0.2], [0.3, -0.26], [0.8, -0.3]]], ['happy', [[-0.74, -0.4], [-0.4, 0.14], [0, 0.32], [0.4, 0.14], [0.74, -0.4]]]]) { const v = S.M.pos.length / 3; inkLine(S, `${nm} ${s}`, `${nm}${s}`, at(l), 0.3, 'spark', 0.66); for (let i = v; i < S.M.pos.length / 3; i++) S.M.glow[i] = 0.4; }
  }
}

/** Long arms over the sides; hands whose fingers run into drops. */
function arms(S) {
  for (const s of SIDES) {
    const [a, b, c] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const o = sideOf(s);
    limb(S, s, { a, b, c, r: [2.3, 1.55, 1.7], tris: 950, base: 'chest', inner: 5.0, m: 'ooze', prims: (f) => { f.add(cone(add(a, [0, 0, -1.4]), add(b, [-o * 1.6, 0.2, -1.0]), 1.5, 0.7), 1.2); f.add(ell([1.2, 1.1, 1.5], add(b, [o * 0.3, -0.1, -1.4])), 0.9); }, paint: (p, n, { cav, ridge }) => ({ m: 'ooze', s: 0.56 + 0.2 * n[2] - 0.45 * cav + 0.2 * (ridge - 0.3) + 0.05 * Math.sin(p[0] * 1.9 + p[2]) }) });
    clawHand(S, s, { at: c, axes: HANDS[s], k: 1.18, palm: [1.9, 2.0, 1.25], wrist: 1.45, m: 'ooze', tone: 0.6, claw: null, r: [0.85, 0.72, 0.3], tris: 900, h: 0.15, fingers: [[[-1.4, 2.2, 0.1], [-1.9, 4.0, -0.3], [-1.8, 5.9, -0.9]], [[-0.1, 2.6, 0.2], [-0.1, 4.8, -0.2], [0.1, 7.0, -0.9]], [[1.2, 2.2, 0.1], [1.7, 3.9, -0.4], [1.6, 5.5, -1.1]]] });
    const d = J.drop[s]; for (const [i, [x, z, r]] of [[0, 0, 0.62], [-o * 1.9, 1.5, 0.45]].entries()) S.sweep(`drop ${s}${i}`, { pts: [[d[0] + x, d[1], d[2] + z + r * 2.2], [d[0] + x, d[1], d[2] + z], [d[0] + x, d[1], d[2] + z - r]], seg: 7, sides: 8, up: [0, -1, 0], whole: true, occludes: false, ao: 0, width: (t) => r * Math.sin(Math.PI * Math.min(0.96, t ** 1.5 * 0.96 + 0.03)) ** 0.8, paint: ({ n }) => ({ m: 'ooze', s: 0.7 + 0.24 * n[2] }), skin: on(`drop${s}`) });
  }
}
/** Wet lights: flat flecks on breast, head and tongues, in the lie of the folds. */
function lights(S, f) {
  // the wet light is a splash across the breast, broader than it is high, in ragged patches, with a hand's width of plain violet between it and the mask, and a little spray
  const go = (pts) => pts.map(([x, z]) => { let y = -11; while (f.at(x, y, z) > 0.02 && y < 2) y += 0.05; return [x, y, z]; });
  const rag = (t, k) => 1 + 0.3 * Math.sin(t * 10.5 + k) + 0.2 * Math.sin(t * 19 + k * 2.3);
  const skin = (p) => (p[1] < -4.4 ? spillW(p) : spiritW(p)); const splash = (nm, a, b, w, k, m, tone, lift) => decal(S, nm, f, { pts: go([a, [mix(a[0], b[0], 0.5), mix(a[1], b[1], 0.5) + 0.12], b]), w: (t) => w * rag(t, k) * Math.sin(Math.PI * mix(0.05, 0.95, t)) ** 0.55, seg: 20, across: 2, m, s: tone, lift, ao: 0, skin });
  // one great patch and three small ones on one side of it: two side by side with a third below them would be a face
  splash('light a', [-2.7, 20.0], [1.3, 20.9], 1.0, 0.4, 'ooze', 0.9, 0.05); splash('light b', [1.7, 20.3], [2.8, 19.9], 0.4, 2.2, 'ooze', 0.89, 0.05); splash('light c', [-0.4, 19.0], [1.9, 18.7], 0.42, 4.1, 'ooze', 0.88, 0.05); splash('light d', [1.4, 17.8], [2.3, 17.7], 0.2, 5.3, 'ooze', 0.87, 0.05);
  splash('heart', [-1.7, 20.3], [0.5, 20.8], 0.45, 1.6, 'wet', 0.12, 0.1);
  for (const [i, [x, z, w]] of [[-3.0, 19.3, 0.17], [2.9, 19.4, 0.15], [0.35, 21.6, 0.14], [-1.3, 17.6, 0.15], [2.1, 21.4, 0.12], [-2.9, 21.3, 0.13], [-2.6, 18.4, 0.14]].entries()) { const [q] = go([[x, z]]); const W = skin(q); decal(S, `spray ${i}`, f, { pts: go([[x, z + 0.26], [x, z], [x + 0.05, z - 0.26]]), w: (t) => w * Math.sin(Math.PI * mix(0.08, 0.92, t)) ** 0.7, seg: 4, m: 'ooze', s: 0.88, lift: 0.06, ao: 0, skin: () => W }); }   // one weight each, or they are drawn out into threads
  // the same light on the backs of the hands: laid on the palm's own shape, in the hand's frame (x to the thumb, y along it, z out of its back)
  for (const s of SIDES) {
    const o = sideOf(s); const k = 1.18; const h = field([-3.4, -2.6, -2.4], [3.4, 6, 2.4], 0.15); h.add(ell([1.9, 2.0, 1.25], [0, 0.7, 0])); h.add(cone([0, -1.2, 0], [0, 0.4, 0], 1.45, 1.52), 0.5); for (const [x, y, z] of [[-1.4, 2.2, 0.1], [-0.1, 2.6, 0.2], [1.2, 2.2, 0.1]]) h.add(cone([x * o * 0.45, 0.3 + (y - 0.3) * 0.45, z * 0.45], [x * o, y, z], 0.81, 0.85), 0.3);
    const top = (pts) => pts.map(([x, y]) => { let z = 2.3; while (h.at(x * o, y, z) > 0.02 && z > -1) z -= 0.03; return [x * o, y, z]; }); const place = placeAt(J.wrist[s], HANDS[s], k);
    for (const [i, [pts, w, m, tone]] of [[[[-0.9, -0.9], [-0.2, 0.0], [0.1, 1.0]], 0.62, 'ooze', 0.9], [[[0.8, -0.3], [1.1, 0.7], [1.1, 1.6]], 0.3, 'ooze', 0.88], [[[-1.2, 0.6], [-1.3, 1.4], [-1.3, 2.0]], 0.24, 'ooze', 0.88], [[[-0.6, -0.5], [-0.15, 0.1], [0.0, 0.6]], 0.26, 'wet', 0.12]].entries()) decal(S, `hand light ${s}${i}`, h, { pts: top(pts), w: (t) => w * rag(t, i * 1.7 + 1) * Math.sin(Math.PI * mix(0.06, 0.94, t)) ** 0.55, seg: 10, across: 2, m, s: tone, lift: m === 'wet' ? 0.09 : 0.06, ao: 0, place, skin: on(`hand${s}`) });
  }
  for (const [i, l] of [[[2.6, 1.8, 34.2], [3.6, 1.6, 32.6], [4.1, 1.4, 30.6], [4.0, 1.2, 28.6]], [[-3.0, 2.4, 33.4], [-3.7, 2.2, 32.0], [-4.0, 2.0, 30.6]], [[2.8, 3.0, 25.4], [3.0, 3.2, 23.6], [3.4, 3.6, 22.0]]].entries()) decal(S, `streak ${i}`, f, { pts: l, w: (t) => 0.26 * Math.sin(Math.PI * mix(0.05, 0.95, t)) ** 0.7, seg: 9, m: 'wet', s: 0.62, lift: 0.06, ao: 0, skin: spiritW });
}

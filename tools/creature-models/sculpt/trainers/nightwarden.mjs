// The Nightwarden (Warden Veil, who keeps the last watch over Vesperveil; and whoever else walks the rift at night): about thirty, lean, quiet, looks at you
// a moment longer than is comfortable and then nods. The lights out there follow them home, so they carry one.
//
// Reads as: a moth. A dusk-violet cloak that hangs as two folded wings with a pale eye-spot on each, ragged at the hem, longer on one side; a hood
// thrown half back off a silver fringe, a pale soft scarf, a plum tunic with silver clasps, a caged blue wisp at the hip.
import { sculpture } from '../../src/sculpt.mjs';
import { drapes, normalOn } from './_drapes.mjs';
import { BASE, DEG, SKIN, SIDES, add, cloth, cone, cross, dot, ell, lerp3, mix, mul, onto, only, person, plan, rng, sg, spline, ss, sub, unit, wind } from './_human.mjs';

export const P = plan({ wide: 0.93, hips: 0.95, legs: 1.1, torso: 1.03, head: 1.0, limb: 0.93 });
{ const up = 0.35; P.C[2] += up; P.J.head[2] += up * 0.5; P.J.mouth[2] += up; for (const s of SIDES) { P.J.eye[s][2] += up; P.J.brow[s][2] += up; } }
const { J, C } = P;
/** The pivots of what hangs. */
export const HANG = {
  wingL1: [2.6, 2.2, 28.6], wingL2: [4.2, 4.2, 17], wingR1: [-2.6, 2.2, 28.6], wingR2: [-4.2, 4.2, 18.5], scarf1: [1.5, -2.5, 30.2], scarf2: [2.0, -3.1, 26.2], lamp: [2.7, -1.9, 21.1], orbs: [-2.9, -1.5, 21.0], skirtF: [0, -1.6, 20.8],
};
export const RAMPS = {
  ...BASE, skin: SKIN.pale,
  hair: [[0, '#5a5480'], [0.25, '#958fb8'], [0.5, '#cdc8de'], [0.75, '#f6eef2'], [1, '#fffaf4']],
  brow: [[0, '#3c3058'], [0.5, '#6c5a8c'], [1, '#a898c4']],
  iris: [[0, '#2c1c56'], [0.35, '#6b55ae'], [0.7, '#b3a2ea'], [1, '#ece4ff']],
  lip: [[0, '#4a1a34'], [0.5, '#96485e'], [1, '#c87e88']],
  scar: [[0, '#d08c90'], [1, '#ffe8e0']],
  dusk: [[0, '#231038'], [0.3, '#451f5e'], [0.55, '#6c388a'], [0.8, '#9a62b4'], [1, '#d2a6e0']],
  lining: [[0, '#241a40'], [0.4, '#4a3c72'], [0.7, '#77689e'], [1, '#ac9ccc']],
  slate: [[0, '#1c2136'], [0.3, '#353f5e'], [0.55, '#56648a'], [0.8, '#8a99bc'], [1, '#c8d4e8']],
  plum: [[0, '#430f30'], [0.3, '#76204f'], [0.55, '#a5356c'], [0.8, '#d06494'], [1, '#f0a8c4']],
  silver: [[0, '#4a4a68'], [0.3, '#8c8cac'], [0.55, '#c4c4d8'], [0.78, '#eeeaf0'], [1, '#ffffff']],
  scarf: [[0, '#27457a'], [0.28, '#4d7fb4'], [0.55, '#86bfe0'], [0.8, '#c0e6f4'], [1, '#effbff']],
  wisp: [[0, '#1c50a0'], [0.4, '#3c9ce8'], [0.7, '#86dcff'], [1, '#eafcff']],
  night: [[0, '#120c22'], [0.5, '#2a1c48'], [1, '#54407c']],
  gem: [[0, '#1c3c96'], [0.5, '#3c9ae8'], [0.8, '#92dcff'], [1, '#eefcff']],
  gem2: [[0, '#4a1468'], [0.5, '#9a44c8'], [0.8, '#d290f0'], [1, '#f8e4ff']],
};
const sup = (a, n = 2.7) => { const s = Math.sin(a * DEG); const c = Math.cos(a * DEG); const r = (Math.abs(s) ** n + Math.abs(c) ** n) ** (-1 / n); return [s * r, -c * r]; };   // a rounded square instead of a circle: room for the arms
/** Tattered cloth: teeth of uneven depth along x, 0..1. */
const tatter = (x, k = 1) => { const i = Math.floor(x); const f = x - i; const h = (n) => Math.abs(Math.sin(n * 12.9898 + 78.2 * k) * 43758.5453) % 1; const d = 0.45 + 0.55 * h(i); const m = 0.35 + 0.3 * h(i + 50); return d * (f < m ? f / m : (1 - f) / (1 - m)); };

export function make({ ramps = {} } = {}) {
  const RR = { ...RAMPS, ...ramps };
  const S = sculpture(RR); const T = person(S, P, RR); const K = T.M; const D = drapes(S, T); const R = rng(17); const j = (a) => (R() * 2 - 1) * a;
  const head = only('head'); const hip = only('root'); const { h } = P;

  // ---- the face: pale, still; silver-violet eyes, a scar through the left brow
  T.head({ jaw: 0.86, chin: 0.9, cheek: 0.86, nose: 0.9, blush: 0.55, neckR: 0.98, long: 0.16, tris: 1550 });
  for (const s of SIDES) {
    T.eye(s, { w: 1.18, h: 1.26, lid: 0.3, shut: true, tilt: 0.1, lash: 0.21, wing: 0.3, irisR: [0.82, 1.04], look: [-0.06, 0.06] });
    if (s === 'R') T.brow(s, { m: 'brow', tone: 0.36, z: 1.68, w: 0.17, arch: 0.2, tilt: 0.06, from: 0.8, to: 3.0 });
    else for (const [i, [a, b, w]] of [[0.8, 1.78, 0.17], [2.12, 3.0, 0.13]].entries()) {   // the brow, parted by the scar
      const q = Array.from({ length: 5 }, (_, n) => { const x = mix(a, b, n / 4); const t = (x - 0.8) / 2.2; return T.faceAt(x, 1.74 + 0.12 * (t - 0.4) + 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.06); });
      S.sweep(`brow L${i}`, { pts: q.map((x) => x.p), seg: 5, sides: 6, up: (t) => spline(q.map((x) => x.n), t), round: 0.6, ao: 0.1, whole: true, occludes: false, width: (t) => w * (i ? 1 - 0.85 * t ** 1.5 : mix(0.75, 1.15, t)), thick: 0.14, paint: ({ top }) => ({ m: 'brow', s: 0.36 + 0.14 * top }), skin: only('browL') });
    }
  }
  D.years({ n: 0, bag: 0.045, under: -1.62, s: 0.5 });
  T.strip('scar', { joint: 'head', lift: 0.055, m: 'scar', s: 0.75, n: 8, edge: (t) => { const x = mix(2.16, 1.8, t); const z = mix(2.75, 1.05, t); const w = 0.11 * Math.sin(Math.PI * mix(0.06, 0.96, t)) + 0.004; return [[x - w, z], [x + w, z]]; } });
  T.fan('mouth fill', { cx: 0, cz: -2.8, n: 16, rings: 1, lift: 0.05, joint: 'mouth', inside: (x, z) => Math.abs(x) < 0.42 && z < -2.66 + 0.2 * x * x && z > -2.92 + 0.8 * x * x, paint: () => ({ m: 'lip', s: 0.72 }) });
  T.mouth({ w: 0.72, z: -2.66, curve: 0.12, skew: 0.04, th: 0.075, lower: false, s: 0.1 });

  // ---- hair: a silver fringe swept across, two long locks before the ears
  T.scalp({ tris: 360, th: 0.26, front: 3.0, temple: 0.9, nape: -2.4, s: 0.5 });
  const L = (n, path, o = {}) => T.lock(`hair ${n}`, { path, tone: 0.06 + j(0.04), base: 0.44, end: 0.68, shine: 0.22, groove: 0.18, tip: 2.0, seg: 10, ...o });
  const FR = [[34, 58, 44, 9, 1.15], [22, 32, 47, 14, 0.95], [16, 8, 50, 21, 1.05], [10, -12, 50, 17, 1.15], [4, -32, 46, 12, 1.2], [-4, -48, 40, 4, 1.15], [-20, -60, 50, 12, 1.1]];
  for (const [i, [a, b, e, f, W]] of FR.entries()) L(`fringe ${i}`, [[a * 0.5 + 10, 74, 0.35], [a, e + 10, 0.62], [mix(a, b, 0.55), mix(e, f, 0.45), 0.84 + 0.07 * (i % 2)], [b, f, 0.42]], { W, T: 0.36, full: 0.4, root: 0.7, ring: 0.42 });
  L('wisp 0', [[8, 62, 0.6], [2, 42, 1.0], [-6, 26, 1.0], [-4, 12, 0.55]], { W: 0.5, tone: 0.16 }); L('wisp 1', [[22, 60, 0.6], [34, 38, 1.0], [46, 22, 0.95], [47, 6, 0.6]], { W: 0.5, tone: 0.14 });
  for (const o of [1, -1]) {
    const e = o > 0 ? -6.2 : -4.6;
    L(`side ${o}`, [[o * 52, 40, 0.2], [o * 60, 26, 0.5], [o * 66, 4, 0.6], [o * 67, -22, 0.6], { p: [o * 3.55, -2.2, -4.0] }, { p: [o * (o > 0 ? 2.9 : 3.4), -3.0, e] }], { W: 0.98, T: 0.42, seg: 14, full: 0.34, root: 0.7, tip: 2.4 });
    L(`side b${o}`, [[o * 66, 38, 0.2], [o * 76, 22, 0.4], [o * 80, -4, 0.45], [o * 79, -28, 0.55], { p: [o * 3.75, -1.5, e + 1.5] }], { W: 0.8, T: 0.4, seg: 11, tone: -0.06 });
  }

  // ---- the hood, half back: it rests on the crown, falls past the ears and slumps behind in a soft point
  const yEdge = (z) => (z > 0 ? mix(0.35, -1.5, ss(0, 5.8, z)) : mix(0.35, -1.7, ss(0, -5.2, z)));   // head-local
  const hoodAdd = [[ell([5.45, 5.6, 5.75], h([0, 0.85, 0.75])), 0], [T.he([4.6, 3.3, 3.8], [0, 2.3, -2.5]), 1.8], [T.hc([0, 3.4, 2.6], [0.15, 5.0, -1.4], 3.3, 2.2), 2.4], [T.hc([0.15, 5.0, -1.4], [0.5, 5.9, -5.6], 2.1, 0.5), 1.6]];
  const hb = { lo: h([-6.4, -5.6, -7.2]), hi: h([6.4, 8.9, 7.4]), h: 0.21 };
  const hoodFold = (x, y, z) => 0.13 * Math.sin((y - C[1]) * 1.9 - (z - C[2]) * 0.8 + Math.abs(x) * 0.5) * ss(C[1] - 0.5, C[1] + 2.5, y);
  const hoodW = (p) => { const t = ss(C[2] - 3.4, C[2] - 6.2, p[2]); return [['head', 1 - t], ['chest', t]]; };
  const full = T.garment('hood', { build: false, ...hb, add: hoodAdd, folds: hoodFold });
  T.garment('hood', { ...hb, tris: 900, whole: true, hollow: 0.55, m: 'dusk', skin: hoodW, add: hoodAdd, folds: hoodFold, ao: 0.35, cut: (x, y, z) => Math.max(yEdge(z - C[2]) + C[1] - y, y < C[1] + 3.4 ? C[2] - 5.9 - z : -1), paint: (p, n, q) => (dot(n, sub(p, add(C, [0, 1, 0]))) < 0 ? { m: 'lining', s: 0.66 } : cloth('dusk', { s: 0.54, cav: 0.8, up: 0.07 })(p, n, q)) });
  const edge = Array.from({ length: 25 }, (_, i) => { const a = mix(-118, 118, i / 24) * DEG; const d = [Math.sin(a), 0, Math.cos(a)]; let z = d[2] * 5.8; let p; for (let q = 0; q < 4; q++) { p = onto(full, h([d[0] * 6.3, yEdge(z) + 0.12, Math.max(-5.6, d[2] * 6.5 + 0.4)]), [-d[0], 0, -d[2]], -0.2); z = p[2] - C[2]; } return p; });
  T.tube('hood rim', edge, { r: 0.42, seg: 32, sides: 6, m: 'dusk', s: 0.62, up: [0, -1, 0], skin: hoodW, whole: true }); T.tube('hood silver', edge.map((p) => add(p, [0, -0.4, 0])), { r: 0.13, seg: 32, sides: 4, m: 'silver', s: 0.7, up: [0, -1, 0], skin: hoodW, whole: true });
  // two feathered combs on the rim, as a moth wears them
  for (const o of [1, -1]) {
    const r0 = edge[o > 0 ? 16 : 8]; const pts = [add(r0, [0, 0.1, 0]), add(r0, [o * 0.85, -0.35, 1.25]), add(r0, [o * 2.2, 0.75, 2.2]), add(r0, [o * 3.7, 2.9, 2.0])];
    const at = (u, v) => { const c = spline(pts, u); const t = unit(sub(spline(pts, Math.min(1, u + 0.02)), spline(pts, Math.max(0, u - 0.02)))); const s = unit(cross(t, [o * 0.45, -1, 0.55])); const w = 0.95 * Math.sin(Math.PI * Math.min(1, 0.06 + u ** 0.8 * 0.94)) ** 0.8; const teeth = 1 - 0.42 * Math.abs(((u * 11) % 1) - 0.5) * 2; return add(c, add(mul(s, (v * 2 - 1) * w * teeth), mul(t, Math.abs(v * 2 - 1) * 0.55))); };
    K.sheet(`comb ${o}`, { nu: 44, nv: 4, at, thick: () => 0.13, tris: 260, out: [0, -1, 0.3], rim: 0, ao: 0.15, whole: true, occludes: false, skin: head, paint: ({ u, v }) => ({ m: 'silver', s: 0.62 + 0.14 * u - 0.12 * (1 - Math.abs(v * 2 - 1)) }) });
    T.tube(`comb quill ${o}`, pts, { r: (t) => mix(0.2, 0.05, t), seg: 9, sides: 5, m: 'brow', s: 0.5, skin: head, up: [0, -1, 0] });
  }

  // ---- the tunic: plum, close, closed off the middle with silver clasps
  const trunk = T.near(['root', 'chest']); const top3 = T.near(['root', 'chest', 'arm*']);
  T.garment('throat', { lo: [-2.6, -2.4, 28.4], hi: [2.6, 2.4, 33.2], tris: 130, m: 'skin', ao: 0.4, skin: T.near(['chest', 'neck']), add: [[cone([0, 0.35, 28.8], [0, 0.42, 32.6], 1.15, 1.0), 0]], paint: () => ({ m: 'skin', s: 0.68 }) });
  const box = { lo: [-6, -3.8, 17.6], hi: [6, 4, 32.4], h: 0.2 };
  const body = [[ell([2.6, 1.9, 3.4], [0, 0.05, 21.8]), 0], [ell([2.95, 2.0, 3.2], [0, 0.02, 26.2]), 1.8], [cone([-2.85, 0.35, P.shZ - 0.45], [2.85, 0.35, P.shZ - 0.45], 1.24), 1.5], ...SIDES.map((s) => [cone(J.shoulder[s], lerp3(J.shoulder[s], J.elbow[s], 0.9), 1.26, 1.06), 1.0])];
  const tunic = T.garment('tunic', { ...box, tris: 800, whole: true, m: 'plum', skin: top3, add: [...body, [cone([0, 0.35, 30.4], [0, 0.35, 31.4], 1.5, 1.25), 1.0]], folds: (x, y, z) => 0.075 * Math.sin(Math.abs(x) * 2.3 + z * 1.6) * ss(28.6, 26, z) * ss(20, 22.4, z), cut: (x, y, z) => Math.max(20.2 - z, z - 31.6), paint: cloth('plum', { s: 0.64, cav: 0.55 }) });
  const seam = [[-0.55, -5, 30.6], [-1.3, -5, 28.6], [-1.45, -5, 26], [-1.1, -5, 23.6], [-0.95, -5, 21.6]].map((p) => onto(tunic, p, [0, 1, 0]));
  T.strap('placket', tunic, seam, { w: 0.42, t: 0.13, off: 0.1, seg: 18, m: 'night', s: 0.62, skin: trunk }); T.strap('placket edge', tunic, seam.map((p) => add(p, [0.42, 0, 0])), { w: 0.08, t: 0.1, off: 0.17, seg: 18, sides: 4, m: 'silver', s: 0.66, skin: trunk, edge: 0 });
  for (const [i, z] of [28.9, 27.1, 25.3, 23.6].entries()) { const x = spline(seam, (30.6 - z) / 9)[0]; const a = onto(tunic, [x - 0.85, -5, z], [0, 1, 0], 0.22); const b = onto(tunic, [x + 1.0, -5, z + 0.05], [0, 1, 0], 0.22); T.strap(`clasp ${i}`, null, [a, add(lerp3(a, b, 0.5), [0, -0.16, 0]), b], { w: 0.2, t: 0.13, m: 'silver', s: 0.66, seg: 6, sides: 5, skin: trunk, dense: 6 }); T.ball(`clasp stud ${i}`, add(lerp3(a, b, 0.5), [0, -0.24, 0]), 0.32, { m: i === 1 ? 'wisp' : 'silver', s: 0.68, flat: 0.6, seg: 7, rings: 3, skin: trunk }); }

  // ---- the belt, and the tunic's skirt: four panels that part over the legs
  const waist = T.near(['root', 'chest'], 2.2);
  T.ring('belt', tunic, { z: 21.3, w: 0.78, t: 0.24, off: 0.2, m: 'slate', s: 0.52, n: 20, sides: 7, round: 0.4, skin: waist }); for (const [i, z] of [22.0, 20.6].entries()) T.ring(`belt line ${i}`, tunic, { z, w: 0.12, t: 0.14, off: 0.34, m: 'silver', s: 0.64, n: 20, sides: 4, skin: waist });
  { const p = onto(tunic, [0.35, -6, 21.3], [0, 1, 0], 0.5); T.cuff('buckle', p, [0, -1, 0], 0.72, { w: 0.2, t: 0.17, m: 'silver', s: 0.7, n: 16, sides: 5, fwd: [0, 0, 1], skin: hip }); T.ball('buckle moon', p, 0.42, { m: 'wisp', s: 0.7, flat: 0.5, seg: 9, rings: 4, glow: 0.12, skin: hip }); }
  const legsW = (p) => { const t = ss(20.6, 16.6, p[2]) * 0.92; const l = ss(-1.6, 1.6, p[0]); return [['root', 1 - t], ['legL', t * l], ['legR', t * (1 - l)]]; };
  for (const [n, a0, a1, hem] of [['F', -30, 26, 14.2], ['L', 34, 128, 13.2], ['B', 136, 224, 12.4], ['R', 232, 322, 13.6]]) {
    const at = (u, v) => { const a = mix(a0 + 6 * v, a1 - 6 * v, u); const w = 0.14 * Math.sin(a * 0.21 + 1) * v; return [Math.sin(a * DEG) * (mix(2.85, 4.05, v ** 0.8) + w), -Math.cos(a * DEG) * (mix(2.2, 3.15, v ** 0.8) + w) + 0.08, mix(20.9, hem + 1.4 * (Math.abs(u * 2 - 1) ** 2) * (n === 'F' ? 1 : 0.7), v)]; };
    K.sheet(`skirt ${n}`, { nu: 16, nv: 9, at, thick: () => 0.22, tris: 130, out: (p) => [p[0], p[1], 0], rim: 0, ao: 0.4, skin: legsW, paint: ({ back, u }) => ({ m: back ? 'night' : 'plum', s: back ? 0.4 : 0.56 + 0.07 * Math.sin(u * 9) }) });
    D.band(`skirt hem ${n}`, at, (t) => { const q = t * 3; return q < 1 ? [0.01, mix(0.05, 1, q)] : q < 2 ? [q - 1, 0.99] : [0.99, mix(1, 0.05, q - 2)]; }, { w: 0.16, t: 0.19, lift: 0, m: 'silver', s: 0.62, n: 18, skin: legsW });
  }

  // ---- the cloak: two folded wings from the shoulders, a ragged pair under them, a mantle over the left arm
  const wing = ({ o, a1, hem, top = 29.6, rx, ry, a0 = 183, teeth = 6, cutK = 1, rag = 1.5, ph = 0, notch = 3, spot = 0 }) => (u, v) => {
    const a = mix(a0, a1, u); const f = v ** 0.85; const [x, y] = sup(a); const flat = 1 - 0.95 * spot * Math.exp(-(((u - 0.5) / 0.24) ** 4) - ((v - 0.6) / 0.27) ** 4); const w = flat * (0.1 + 0.62 * v) * (0.5 * Math.sin(u * 19 + ph) + 0.3 * Math.sin(u * 33 + ph * 2)) * ss(0, 0.2, v);
    const z = hem + notch * (1 - ss(0, 0.42, u)) + 1.6 * ss(0.72, 1, u);
    return [o * x * (mix(rx[0], rx[1], f) + w), y * (mix(ry[0], ry[1], f) + w) + 0.1, mix(top, z, v) + rag * tatter(u * teeth + 0.001, cutK) * ss(0.78, 1, v)];
  };
  const wingW = (o, z1, z2) => { const s = o > 0 ? 'L' : 'R'; return (p) => { const a = ss(28.8, 25.2, p[2]); const b = ss(z1, z2, p[2]); return [['chest', 1 - a], [`wing${s}1`, a * (1 - b)], [`wing${s}2`, a * b]]; }; };
  const outB = (p) => [p[0] * 0.5, p[1], 0]; const behind = (p) => [p[0] * 0.5, Math.max(0.5, p[1]), 0];
  for (const o of [1, -1]) {
    const s = o > 0 ? 'L' : 'R'; const W = o > 0 ? wingW(o, 19, 12.5) : wingW(o, 20.5, 14.5);
    const fore = wing({ o, a1: 121, hem: o > 0 ? 8.8 : 11.4, rx: [3.1, 8.4], ry: [2.2, 6.0], teeth: 5, cutK: o > 0 ? 1 : 2.3, rag: 1.9, ph: o, spot: 1 });
    const hind = wing({ o, a1: 128, hem: o > 0 ? 4.2 : 6.6, rx: [2.8, 7.2], ry: [2.0, 5.1], teeth: 6, cutK: o > 0 ? 3.1 : 4.7, rag: 2.3, ph: o * 2 + 1, notch: 2.2 });
    K.sheet(`hind ${s}`, { nu: 48, nv: 16, at: hind, thick: () => 0.2, tris: 480, out: outB, rim: 0, ao: 0.4, colour: 0.5, skin: W, whole: true, paint: ({ u, v, back }) => ({ m: back ? 'lining' : 'slate', s: back ? 0.42 - 0.1 * v : 0.4 + 0.24 * v + 0.1 * Math.sin(u * 19 + o * 2 + 1) * v }) });
    D.band(`hind hem ${s}`, hind, (t) => [t, 0.995], { w: 0.16, t: 0.2, lift: 0, m: 'silver', s: 0.6, n: 37, skin: W, away: behind });
    K.sheet(`fore ${s}`, { nu: 56, nv: 20, at: fore, thick: () => 0.26, tris: 800, out: outB, rim: 0, ao: 0.4, colour: 0.5, skin: W, whole: true, paint: ({ u, v, back }) => ({ m: back ? 'lining' : 'dusk', s: back ? 0.5 - 0.1 * v : 0.5 + 0.12 * v + 0.14 * Math.sin(u * 19 + o) * v }) });
    D.band(`fore hem ${s}`, fore, (t) => [t, 0.992], { w: 0.24, t: 0.26, lift: 0, m: 'silver', s: 0.66, n: 40, skin: W, away: behind });
    D.band(`fore edge ${s}`, fore, (t) => [0.994, mix(0.02, 0.99, t)], { w: 0.2, t: 0.24, lift: 0, m: 'silver', s: 0.66, n: 14, skin: W, away: behind });
    // veins, from the shoulder to the points of the hem
    for (const [i, u] of [0.16, 0.86].entries()) D.band(`vein ${s}${i}`, fore, (t) => [mix(0.5 + (u - 0.5) * 0.75, u, t), mix(0.28, 0.97, t)], { w: (t) => mix(0.13, 0.06, t), t: 0.09, lift: 0.14, m: 'silver', s: 0.5, n: 9, skin: W, away: behind });
    // the eye-spot
    { const u0 = 0.5; const v0 = o > 0 ? 0.6 : 0.62; const e = 0.01; const du = Math.hypot(...sub(fore(u0 + e, v0), fore(u0 - e, v0))) / (2 * e); const dv = Math.hypot(...sub(fore(u0, v0 + e), fore(u0, v0 - e))) / (2 * e); const N = 22; const v = []; const I = [];
      const rings = [[2.3, 'slate', 0.3, 0], [2.08, 'silver', 0.72, 0], [1.5, 'dusk', 0.34, 0], [1.28, 'wisp', 0.66, 0.1], [0.72, 'night', 0.3, 0]];
      rings.forEach(([r, m, sh, glow], q) => { const r1 = rings[q + 1]?.[0] ?? 0; const b = v.length; for (let i = 0; i < N; i++) for (const rr of [r, r1]) { const a = (i / N) * Math.PI * 2; const uu = u0 + (Math.cos(a) * rr) / du; const vv = v0 + (Math.sin(a) * rr * 1.18) / dv; const n = normalOn(fore, uu, vv, behind); const p = add(fore(uu, vv), mul(n, 0.34)); v.push({ p, n, m, s: sh - (m === 'wisp' ? 0.18 * Math.sin(a) : 0), glow, skin: W(p), ao: 0 }); }
        for (let i = 0; i < N; i++) { const a = b + i * 2; const c = b + ((i + 1) % N) * 2; I.push(a, a + 1, c, c, a + 1, c + 1); } });
      wind(v, I); K.push(`spot ${s}`, v, I, { occludes: false }); }
  }
  // the mantle: from the clasp at the right collarbone round the left arm and the back
  const mA0 = -26; const mA1 = 258; const mHem = (a) => mix(26.6, 22.6, Math.exp(-(((a - 82) / 48) ** 2))) + 0.8 * ss(220, 258, a);
  const mantle = (u, v) => { const a = mix(mA0, mA1, u); const [x, y] = sup(a, 2.5); const g = 1 - (1 - v) ** 2; const long = Math.exp(-(((a - 82) / 60) ** 2)); const w = 0.16 * Math.sin(a * 0.115 + 1) * v;
    return [x * (mix(2.0, mix(5.15, 7.2, long), g) + w), y * (mix(1.75, y > 0 ? 3.1 : 2.85, g) + w) + 0.25, mix(31.75 - 0.35 * Math.max(0, -y), mHem(a), v ** 1.9) + 0.95 * tatter(u * 13, 5.5) * ss(0.7, 1, v)]; };
  const mantW = T.near(['chest', 'armL', 'armR', 'foreL'], 1.6); const outward = (p) => [p[0], p[1], 1.2];
  K.sheet('mantle', { nu: 72, nv: 16, at: mantle, thick: () => 0.28, tris: 820, out: outward, rim: 0, ao: 0.4, colour: 0.5, skin: mantW, whole: true, paint: ({ u, v, back }) => ({ m: back ? 'lining' : 'slate', s: back ? 0.42 : 0.44 + 0.07 * Math.sin(u * 40) * v }) });
  D.band('mantle hem', mantle, (t) => [t, 0.99], { w: 0.22, t: 0.26, lift: 0, m: 'silver', s: 0.66, n: 56, skin: mantW, away: outward });
  for (const [k, u] of [['a', 0.004], ['b', 0.996]]) D.band(`mantle edge ${k}`, mantle, (t) => [u, mix(0.1, 0.99, t)], { w: 0.2, t: 0.25, lift: 0, m: 'silver', s: 0.66, n: 10, skin: mantW, away: outward });
  { const p = add(mantle(0.02, 0.42), [-0.2, -0.45, 0]); K.star('brooch', { at: p, out: [-0.2, -1, 0.25], up: [0, 0, 1], r: 0.95, inner: 0.4, points: 4, h: 0.3, m: 'silver', s: 0.8, skin: only('chest') }); T.ball('brooch gem', add(p, [-0.05, -0.28, 0.06]), 0.34, { m: 'wisp', s: 0.72, glow: 0.15, flat: 0.7, seg: 8, rings: 4, skin: only('chest') }); }

  // ---- the scarf: two soft turns that stop under the chin, one end down the front
  const neckW = (p) => { const t = ss(31.6, 33.6, p[2]); return [['chest', 1 - t * 0.8], ['neck', t * 0.8]]; };
  const turn = (n, z, rx, ry, w, t, tilt, m = 'scarf') => { const pts = Array.from({ length: 27 }, (_, i) => { const a = ((i - 1) / 24) * Math.PI * 2; return [Math.sin(a) * rx, 0.25 - Math.cos(a) * ry, z + tilt * Math.sin(a + 0.6) - 0.35 * Math.cos(a)]; }); S.sweep(`scarf ${n}`, { pts, seg: 26, sides: 8, caps: false, round: 0.8, ao: 0.4, skin: neckW, whole: true, up: (u) => { const p = spline(pts, u); return unit([p[0], p[1] - 0.25, 0.25]); }, width: (u) => w * (1 + 0.1 * Math.sin(u * 31)), thick: t, bump: (u, a) => 0.05 * Math.sin(a * 2 + u * 13), paint: ({ top, side, t: u, a }) => ({ m, s: 0.58 + 0.16 * top - 0.14 * Math.abs(side) ** 2 + 0.06 * Math.sin((a ?? 0) * 2 + u * 13) }) }); };
  turn(0, 31.4, 2.5, 2.35, 0.95, 0.62, 0.15); turn(1, 32.25, 2.25, 2.2, 0.78, 0.55, -0.3);
  const sw = (p) => { const a = ss(30.6, 28.4, p[2]); const b = ss(27, 24.6, p[2]); return [['chest', 1 - a], ['scarf1', a * (1 - b)], ['scarf2', a * b]]; };
  const sEase = [0, 0.08, 0.18, 0.3, 0.42, 0.54, 0.66, 0.76, 0.83, 0.835, 0.9, 0.905, 0.95, 1];
  S.sweep('scarf end', { pts: [[1.1, -2.2, 31.2], [1.7, -3.1, 29.8], [2.1, -3.5, 27.2], [2.2, -3.55, 24.6], [2.5, -3.7, 22.6]], seg: 13, ease: (u) => sEase[Math.round(u * 13)], sides: 7, up: [0.15, -1, 0], round: 0.5, ao: 0.3, skin: sw, whole: true, width: (t) => mix(0.7, 1.12, ss(0, 0.5, t)), thick: 0.2, bump: (t, a) => 0.05 * Math.sin(a * 4 + t * 9), paint: ({ t, side }) => ({ m: t > 0.833 && t < 0.902 ? 'dusk' : 'scarf', s: 0.64 + 0.08 * Math.sin(side * 5 + t * 6) }) });
  for (let i = 0; i < 5; i++) { const x = 2.5 + (i - 2) * 0.44; T.tube(`fringe ${i}`, [[x, -3.7, 22.7], [x + 0.03, -3.75, 22.0], [x + (i - 2) * 0.05, -3.7, 21.4 + 0.25 * (i % 2)]], { r: (t) => mix(0.15, 0.09, t), seg: 2, sides: 4, m: 'scarf', s: 0.6, skin: only('scarf2') }); }

  // ---- arms: plum to the elbow, slate wrappings under silver ties
  for (const s of SIDES) {
    const o = sg(s); const E = J.elbow[s]; const w0 = J.wrist[s]; const d = unit(sub(w0, E));
    T.garment(`forearm ${s}`, { lo: [Math.min(o * 3.6, o * 8.8), -2.6, w0[2] - 0.8], hi: [Math.max(o * 3.6, o * 8.8), 3.2, E[2] + 2.4], h: 0.19, tris: 170, whole: true, m: 'plum', skin: T.near([`arm${s}`, `fore${s}`]), add: [[cone(lerp3(E, J.shoulder[s], 0.25), E, 1.06, 1.0), 0], [cone(E, w0, 0.98, 0.7), 0.5]], paint: (p) => ({ m: dot(sub(p, E), d) > 0.7 ? 'night' : 'plum', s: 0.58 }) });
    D.wrapped(`arm wrap ${s}`, lerp3(E, w0, 0.22), add(w0, mul(d, 0.1)), { r: (t) => mix(1.1, 0.84, t), turns: 5, w: 0.5, t: 0.1, m: 'slate', s: 0.66, seg: 42, skin: only(`fore${s}`), ph: o });
    T.cuff(`arm tie ${s}`, lerp3(E, w0, 0.2), d, 1.16, { w: 0.2, t: 0.18, m: 'silver', s: 0.64, n: 12, sides: 5, skin: only(`fore${s}`) }); T.cuff(`wrist tie ${s}`, add(w0, mul(d, 0.12)), d, 0.86, { w: 0.15, t: 0.15, m: 'silver', s: 0.64, n: 12, sides: 5, skin: only(`fore${s}`) });
    T.hand(s, { size: 0.97, curl: s === 'R' ? [0.24, 0.32, 0.4, 0.46] : [0.34, 0.4, 0.46, 0.5], thumb: 0.3, tris: 420 });
  }

  // ---- legs: slate hose, soft plum boots split at the front and laced in silver
  for (const s of SIDES) {
    const o = sg(s); const k = J.knee[s]; const a = J.ankle[s];
    T.garment(`leg ${s}`, { lo: [Math.min(o * 0.1, o * 4.8), -2.6, 6.4], hi: [Math.max(o * 0.1, o * 4.8), 2.6, 20.4], h: 0.22, tris: 280, whole: true, m: 'slate', skin: T.near([`leg${s}`, `shin${s}`]), add: [[cone(lerp3(J.hip[s], k, 0.15), k, 1.3, 1.08), 0], [cone(k, add(a, [0, 0, 3.4]), 1.12, 1.0), 0.6]], folds: (x, y, z) => 0.05 * Math.sin(z * 2.4 + x) * ss(13.6, 11, z), paint: cloth('slate', { s: 0.42 }) });
    const slit = (x, y, z) => 0.55 * Math.exp(-((x / (0.1 + 0.16 * ss(6, 9.6, z))) ** 2)) * ss(5.2, 7.4, z) * ss(0, -0.6, y);
    const b = T.boot(s, { m: 'night', top: 9.4, r: 1.5, r0: 1.1, wide: 0.92, len: 0.98, toe: 0.9, tris: 480, folds: (x, y, z) => 0.09 * ss(1.9, 3, z) * ss(7, 5, z) * Math.sin(z * 3.4 + y * 1.1) - slit(x, y, z), paint: cloth('night', { s: 0.68, cav: 0.7, ridge: 0.4 }), sole: 'slate' });
    const w = b.place.p; const sk = only(`shin${s}`);
    T.cuff(`boot top ${s}`, w([0, 0.1, 9.3]), [0, 0.12, 1], 1.55, { w: 0.26, t: 0.19, m: 'silver', s: 0.64, n: 14, sides: 5, skin: sk });
    T.cuff(`boot tie ${s}`, w([0, 0.1, 3.0]), unit([0, -0.35, 1]), [1.2, 1.3], { w: 0.17, t: 0.14, m: 'silver', s: 0.62, n: 12, sides: 4, skin: T.near([`shin${s}`, `foot${s}`]) });
    for (const [i, z] of [4.7, 6.1, 7.5].entries()) for (const q of [1, -1]) T.tube(`boot lace ${s}${i}${q}`, [w([-q * 0.72, -1.02 - 0.03 * z, z]), w([0, -1.36 - 0.02 * z - 0.05 * q, z + 0.65]), w([q * 0.72, -1.05 - 0.03 * z, z + 1.3])], { r: 0.1, seg: 4, sides: 4, m: 'silver', s: 0.64, skin: sk });
  }

  // ---- the caged wisp at the left hip
  { const g = only('lamp'); const [hx, hy, hz] = HANG.lamp; const c = [hx + 0.75, hy - 1.75, hz - 4.6]; const r = 1.2;
    T.tube('lamp chain', [[hx, hy, hz], [hx + 0.45, hy - 1.15, hz - 1.0], add(c, [0, 0, 2.6])], { r: 0.13, seg: 5, sides: 5, m: 'silver', s: 0.62, up: [0, 1, 0], skin: g }); T.cuff('lamp loop', add(c, [0, 0, 2.35]), [0, 1, 0], 0.4, { w: 0.12, t: 0.12, m: 'silver', s: 0.66, n: 10, sides: 4, fwd: [0, 0, 1], skin: g });
    T.ball('lamp cap', add(c, [0, 0, 1.35]), r * 0.98, { m: 'slate', out: [0, 0, 1], flat: 0.62, seg: 10, rings: 5, skin: g, s: 0.5 }); T.cuff('lamp ring', add(c, [0, 0, 1.15]), [0, 0, 1], r, { w: 0.2, t: 0.17, m: 'silver', s: 0.66, n: 14, sides: 5, skin: g });
    T.ball('lamp foot', add(c, [0, 0, -1.3]), r * 0.8, { m: 'slate', out: [0, 0, 1], flat: 0.42, seg: 10, rings: 4, skin: g, s: 0.5 }); T.cuff('lamp ring 2', add(c, [0, 0, -1.1]), [0, 0, 1], r * 0.92, { w: 0.18, t: 0.16, m: 'silver', s: 0.66, n: 14, sides: 5, skin: g });
    for (let i = 0; i < 6; i++) { const a = i * 60 * DEG + 0.5; const q = (k, z) => add(c, [Math.cos(a) * k, Math.sin(a) * k, z]); T.tube(`lamp bar ${i}`, [q(r * 0.95, 1.15), q(r * 1.16, 0), q(r * 0.86, -1.1)], { r: 0.1, seg: 4, sides: 4, m: 'silver', s: 0.6, skin: g, up: [Math.cos(a), Math.sin(a), 0] }); }
    S.sweep('wisp', { pts: [add(c, [0, 0, -0.95]), add(c, [0.06, 0, -0.25]), add(c, [-0.1, 0, 0.45]), add(c, [0.12, 0, 1.0])], seg: 9, sides: 9, up: [0, -1, 0], caps: false, ao: 0, skin: g, width: (t) => 0.86 * Math.sin(Math.PI * mix(0.08, 1, t ** 0.72)) ** 0.8 + 0.02, paint: ({ t }) => ({ m: 'wisp', s: mix(0.7, 0.4, t), glow: 0.34 }) });
    for (const o of [1, -1]) { T.ball(`wisp eye ${o}`, add(c, [o * 0.26, -0.8, -0.22]), 0.12, { m: 'night', s: 0.1, flat: 0.5, seg: 6, rings: 3, skin: g, ao: 0 }); } }

  // ---- two orbs at the right hip
  { const g = only('orbs'); const [hx, hy, hz] = HANG.orbs;
    for (const [i, [x, y, l, gem]] of [[-0.3, -0.85, 2.7, 'gem'], [-1.25, 0.0, 4.0, 'gem2']].entries()) { const p = [hx + x, hy + y, hz - l]; T.tube(`orb cord ${i}`, [[hx + x * 0.35, hy + y * 0.35, hz], [hx + x * 0.9, hy + y * 0.9, hz - l * 0.5], add(p, [0, 0, 0.9])], { r: 0.11, seg: 4, sides: 5, m: 'silver', s: 0.6, up: [0, 1, 0], skin: g }); T.orb(`orb${i}`, p, 1.0, { out: unit([-0.45 - i * 0.35, -0.85 + i * 0.3, 0.08]), metal: 'slate', gem, glow: 0.14, skin: g }); } }
  return S.finish({ aoGain: 0.45, lift: 0.12, cull: 0.004 });
}
export const build = () => make();

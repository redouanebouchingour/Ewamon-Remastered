// Mismagmen (Ghost, what Miscarmen grows into): a ghost witch, all hat. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a great white hat, lavender in the shade and below, its brim wide, fat and drooping at the sides, its crown bent over to its left into a burst of
// olive-gold tuft; more ragged tufts on the brim, at the back and hanging along its hem behind; a drop of gold at its right; in its shadow a small face with a
// pointed chin, glaring eyes, black with blue and yellow, a thin blue smirk; a slim neck; a white gown falling in folds from three teal stones, its edges olive, a
// pointed collar of the same behind; below the hem the cloth runs out into a dozen long ribbons that curl on the ground with gold ends, one lifted like an arm.
// The stance is the game's: facing -Y, hanging just off the ground on its ribbons, the brim tipped back so that the face shows.
import { DEG, add, cone, cross, ell, field, mix, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { eyePair, eyesOn, fire, gown, on, quarters } from './darkone.mjs';
import { SIDES } from './lib/kit.mjs';
import { skinOf } from './lib/skin.mjs';
import { RAMPS as BASE, grin, locks, pale, tuft } from './miscarmen.mjs';

export const RAMPS = {
  ...BASE,
  lav: [[0, '#4c4058'], [0.25, '#907e96'], [0.48, '#cdbcd0'], [0.64, '#eee2e4'], [0.8, '#fffaee'], [1, '#fffef6']],
  olive: [[0, '#54400a'], [0.28, '#96780f'], [0.52, '#d2ac22'], [0.76, '#f6d440'], [1, '#fff08c']],
  teal: [[0, '#045048'], [0.4, '#0c9088'], [0.75, '#18c0d0'], [1, '#a4f4fa']],
  blue: [[0, '#103c78'], [0.5, '#2484d8'], [1, '#8cccff']],
  amber: [[0, '#8c4c04'], [0.6, '#ffb414'], [1, '#ffe88c']],
};

const HEAD = [[ell([6.0, 5.4, 4.9], [0, -2.0, 25.4]), 0], [cone([0, -3.6, 23.0], [0, -5.0, 20.2], 3.0, 1.2), 2]];
const EYE_R = [2.35, 1.1, 1.75];
export const EYES = eyesOn(HEAD, 2.8, 25.0, 15, -0.16);
const skinH = skinOf(HEAD);
/** The ribbons: [angle round the hem, reach, how high its middle stays, the tip's curl (side, up)]. */
export const RIBBONS = [[-20, 8.0, 3.0, -4.4, 2.6], [14, 9.4, 2.8, 4.8, 1.8], [44, 8.2, 3.4, 5.2, 3.6], [74, 11.6, 5.4, 4.0, 1.6], [102, 9.2, 3.8, 5.4, 3.8], [134, 11.0, 4.2, 4.6, 2.0], [164, 8.4, 2.8, 5.0, 3.2], [196, 10.2, 3.6, -4.6, 1.8], [226, 8.6, 3.4, -5.2, 3.6], [256, 11.4, 5.2, -4.2, 1.6], [286, 9.0, 3.8, -5.2, 3.8], [316, 10.0, 3.4, -4.6, 2.0]];
const rib = ([a, reach, z, cx, up]) => { const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; const s = [Math.cos(a * DEG) * cx, Math.sin(a * DEG) * cx, 0]; const at = (r, h, k = 0) => [d[0] * r + s[0] * k, 0.4 + d[1] * r * 0.94 + s[1] * k, h]; return [at(4.2, 11.0), at(5.9, 7.4), at(mix(5.9, reach, 0.42), mix(7.4, z, 0.66), -0.1), at(reach, 0.9, 0.12), at(reach + 2.0, 0.7, 0.62), at(reach + 1.6, 1.0 + 0.4 * up, 1.1), at(reach + 0.6, 1.0 + up, 1.0)]; };
export const PATHS = RIBBONS.map(rib);
export const ARM = [[2.6, 2.4, 14.0], [6.4, 3.8, 11.4], [10.4, 4.2, 10.8], [13.4, 3.6, 13.0], [14.0, 3.0, 16.0], [16.0, 2.8, 17.8], [17.0, 2.8, 17.0]];
export const J = {
  body: [0, 0.2, 12], chest: [0, 0.2, 15.4], head: [0, -0.4, 20.4], hat: [0, 1, 29.6], crown1: [0.4, 1.8, 32.6], crown2: [3.4, 2.4, 37.0], drop: [-11.0, -3.4, 25.8], brimL: [10.6, 1.4, 28.6], brimR: [-10.6, 1.4, 28.6], brimB: [0, 8.6, 28.6],
  grin: skinH.front(0, 22.4).p, maw: skinH.front(0, 22.0).p, gownF: [0, -1.6, 13], gownB: [0, 2.0, 13], gownL: [1.8, 0, 13], gownR: [-1.8, 0, 13], collar: [0, 2.2, 17.4],
  rib: PATHS.map((p) => p[1]), arm1: ARM[1], arm2: ARM[3],
};
const gownW = quarters('gown', 'body', 12.6, 8.0);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  hat(S); face(S); dress(S); ribbons(S);
  return S.finish({ aoGain: 0.42, lift: 0.1, cull: 0.003 });
}

/** The brim: how high its middle surface lies. It droops at the sides, tips up in front, sags behind. */
const brim = (x, y) => 30.8 - 0.04 * x * x + 0.0011 * Math.abs(x) ** 3 - 0.026 * Math.max(0, y) ** 2 + 1.6 * ss(-2, -9, y) * ss(12, 5, Math.abs(x));
const RX = 15.6; const RY = 11.0; const YC = 2.0;
function hat(S) {
  const W = (p) => { const x = Math.abs(p[0]); const s = 0.9 * ss(8.4, 14, x); const b = 0.9 * ss(5.4, 10.6, p[1]) * (1 - s); return [['hat', 1 - s - b], [p[0] > 0 ? 'brimL' : 'brimR', s], ['brimB', b]]; };
  const f = field([-17.4, -11.4, 20], [17.4, 14.8, 35], 0.34);
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const q = Math.hypot(x / RX, (y - YC) / RY); const g = Math.atan2(x, -y); const e = q * (1 + 0.012 * Math.sin(g * 5) + 0.01 * Math.sin(g * 9 + 1)); const th = 1.25 + 0.55 * ss(0.4, 0.95, q) - 1.2 * ss(0.9, 1.06, q); return Math.max((Math.abs(z - brim(x, y)) - th) * 0.72, (e - 1.02) * 9); } });
  f.add(ell([7.4, 7.0, 3.4], [0, 1.4, 30.2]), 2.0); f.sub(ell([6.7, 6.4, 5.8], [0, -1.8, 25.2]), 0.8);
  S.surface('brim', f, { tris: 3000, crease: 1.8, ao: 0.4, whole: true, error: 0.012, colour: 1, skin: W, paint: (p, n, { cav }) => { const under = n[2] < -0.12; return under ? { m: 'lav', s: 0.44 + 0.14 * ss(6, 14, Math.abs(p[0])) - 0.3 * cav } : pale(n, cav * 0.7, 0.05 - 0.12 * ss(4, 11, p[1])); } });
  // the crown: one tall cone of cloth, bent over at the top, folds winding round it
  const pts = [[0, 1.4, 30.0], [0.4, 1.8, 33.0], [1.8, 2.2, 36.2], [4.8, 2.6, 38.6]];
  locks(S, 'crown', [{ joint: 'crown', pts, r: [7.0, 5.2, 3.5, 2.3], k: 1.5 }].map((l) => ({ ...l, joint: 'crown1' })), { lo: [-9, -8.4, 27], hi: [11, 11, 42.4], tris: 1500, root: 'hat', comb: 0, n: 4, soft: 2, from: 0.12, paint: (p, n, cav) => pale(n, cav, 0.02 - 0.1 * ss(1, 6, p[1])) });
  crownTuft(S);
  // the band where it meets the brim
  const R = 6.6; S.sweep('hat seam', { pts: Array.from({ length: 21 }, (_, i) => { const a = (i / 19) * Math.PI * 2; const x = Math.sin(a) * R; const y = 1.5 - Math.cos(a) * R * 0.96; return [x, y, brim(x, y) + 1.7]; }), seg: 22, sides: 5, up: [0, 0, 1], caps: false, whole: true, ao: 0.2, width: () => 0.36, thick: 0.3, paint: () => ({ m: 'lav', s: 0.3 }), skin: on('hat') });
  // tufts on the brim: two standing behind it, a big one on its left end, a ragged fringe along the back
  const T = [[[-8.0, 7.0, 30.2], [-0.45, 0.3, 1], 1.4, 5.4, 3, 30], [[8.8, 7.0, 30.0], [0.75, 0.3, 0.8], 1.5, 5.8, 4, 36], [[14.8, 2.6, 25.6], [1, 0.15, -0.05], 1.9, 6.2, 6, 64], [[12.4, 8.0, 26.0], [0.85, 0.55, -0.25], 1.5, 5.0, 4, 48], [[7.4, 11.4, 26.6], [0.4, 1, -0.5], 1.5, 5.2, 4, 48], [[0.4, 12.6, 27.0], [0, 1, -0.5], 1.6, 5.4, 5, 52], [[-7.0, 11.4, 26.6], [-0.4, 1, -0.5], 1.5, 5.0, 4, 48]];
  T.forEach(([at, dir, r, L, n, fan], i) => tuft(S, `brim tuft ${i}`, { at, dir, r, L, n, fan, tris: i === 2 ? 520 : 340, side: Math.abs(dir[2]) > 0.7 ? [0, 1, 0] : [0, 0, 1], flat: 0.6, bend: 0.5, back: 4, skin: W }));
  // the gold drop under its right side
  fire(S, 'drop', [{ pts: [[-11.0, -3.4, 25.8], [-10.9, -3.5, 24.2], [-11.2, -3.5, 21.8]], r: [0.75, 0.9, 0.06] }, { pts: [[-10.9, -3.4, 25.0], [-10.2, -3.5, 23.8], [-10.0, -3.5, 22.8]], r: [0.6, 0.5, 0.05] }], { h: 0.18, soft: 0.4, tris: 180, m: 'amber', top: 0.72, tip: -0.1, edge: 0.2, glow: 0.24, skin: on('drop') });
}
function crownTuft(S) {
  const W = on('crown2'); const c = [5.0, 2.6, 38.6]; const D = unit([0.7, 0.12, 0.7]);
  tuft(S, 'crown tuft', { at: c, dir: D, r: 2.3, L: 5.8, n: 7, fan: 82, side: [0.1, 1, 0], skin: W, tris: 900, bend: 0.3, back: 7, flat: 1 });
  tuft(S, 'crown tuft in', { at: add(c, [0.3, 0.6, 0.3]), dir: unit([0.5, 0.7, 0.8]), r: 1.7, L: 5.0, n: 4, fan: 54, side: [1, 0, 0.2], skin: W, tris: 380, back: 3, tone: -0.06 });
  tuft(S, 'crown tuft out', { at: add(c, [0.2, -0.9, 0.2]), dir: unit([0.6, -0.7, 0.6]), r: 1.6, L: 4.6, n: 4, fan: 52, side: [1, 0, 0.2], skin: W, tris: 380, back: 3, tone: 0.03 });
}

function face(S) {
  const f = field([-7.6, -9.6, 17.2], [7.6, 5, 31.4], 0.22); for (const [q, k] of HEAD) f.add(q, k); f.add(cone([0, -0.9, 21.4], [0, -0.2, 18.0], 1.9, 1.7), 1.2); f.add(cone([0, -0.2, 18.6], [0, 0, 17.8], 1.8, 2.4), 0.6);
  for (const s of SIDES) f.add(ell([EYE_R[0] * 1.05, EYE_R[1] * 0.72, EYE_R[2] * 1.05], EYES[s].at, EYES[s].axes), 0.3);
  S.surface('face', f, { tris: 1700, crease: 1.0, ao: 0.32, whole: true, skin: (p) => { const k = ss(19.0, 20.8, p[2]); return [['chest', 1 - k], ['head', k]]; }, paint: (p, n, { cav }) => { const q = pale(n, cav, 0); return { m: 'lav', s: Math.max(q.s, 0.62 - 0.3 * cav) + 0.1 * ss(-2, -5, p[1]) - 0.2 * ss(21.4, 19.6, p[2]) * ss(-3.6, -1, p[1]) - 0.2 * ss(26.4, 29, p[2]) }; } });
  eyePair(S, EYES, { r: EYE_R, lash: 0.24, glass: { depth: 0.95, k: 0.95, lid: (x) => 0.62 + 0.4 * x, layers: (o) => [
    { at: [0.0 * o, -0.3], r: [1.15, 1.1], m: 'blue', s: (x, z) => 0.66 - 0.3 * ss(-0.4, 0.8, z), glow: 0.2 }, { at: [0.98 * o, -0.35], r: [0.46, 0.85], m: 'yellow', s: 0.62, glow: 0.24 }, { at: [0 * o, -0.1], r: [0.38, 0.86], m: 'ink', s: 0.05 }, { at: [-0.5 * o, 0.25], r: [0.3, 0.3], m: 'white', s: 1, glow: 0.3 }] } });
  grin(S, skinH, f, { z: 22.2, w: 2.9, h: 0.36, bend: 0.8, teeth: 5, zig: 4, line: 'blue', lineS: 0.42, open: 1.15 });
}

function dress(S) {
  const V = [[-30, 0.9], [-12, 0.5], [12, 0.6], [30, 0.9], [58, 0.5], [84, 0.8], [112, 0.4], [140, 0.8], [172, 0.4], [204, 0.8], [234, 0.4], [262, 0.8], [292, 0.5], [312, 0.4]];
  const edge = (q, more = 0.9) => q.edge < more + 0.35 * Math.sin(q.deg * 0.35);
  gown(S, 'gown', { z0: 5.6, z1: 18.6, R: [7.6, 7.2, 6.3, 5.0, 3.6, 2.3], mid: () => [0, 0.3], sy: 0.92, twist: 0.5, th: 0.7, depth: 0.75, h: 0.24, tris: 3600, lo: [-10, -9, 3.6], hi: [10, 9.6, 19.4], skin: (p) => { const k = ss(13.4, 16.4, p[2]); return gownW(p).map(([j, w]) => [j, w]).flatMap(([j, w]) => (j === 'body' ? [['body', w * (1 - k)], ['chest', w * k]] : [[j, w]])); }, V, cut: (i) => 8.0 + (i % 3) * 0.6, E: [[-34, 5.4], [-8, 7.0], [10, 5.2], [38, 6.4], [62, 5.2], [92, 6.4], [118, 5.4], [150, 6.6], [176, 5.2], [206, 6.4], [232, 5.4], [262, 6.4], [288, 5.2]],
    paint: (p, n, q) => { if (q.inside) return { m: 'lav', s: 0.04 }; if (edge(q)) return { m: 'olive', s: 0.62 + 0.2 * n[2] - 0.3 * q.cav }; const b = pale(n, q.cav * 0.6, 0); return { m: 'lav', s: b.s + 0.2 * ss(0.2, -0.6, n[1]) * (0.5 + q.k.h) + 0.14 * q.k.lit - 0.3 * q.k.gap ** 2 - 0.06 * ss(0, 0.8, n[1]) }; } });
  // the collar behind: a shawl that hangs in one point
  gown(S, 'collar', { z0: 10.4, z1: 19.0, R: [6.9, 5.9, 4.6, 3.3, 2.6], mid: () => [0, 0.4], sy: 0.94, th: 0.6, depth: 0.25, h: 0.22, tris: 1200, lo: [-8.4, -5.4, 9.6], hi: [8.4, 8.6, 19.8], skin: (p) => { const k = 0.8 * ss(17.6, 13, p[2]); return [['chest', 1 - k], ['collar', k]]; }, V: [[60, 0.4], [120, 0.3], [180, 0.4], [240, 0.3], [300, 0.4]], cut: 15.4, E: [[62, 13.6], [122, 10.8], [238, 13.6]], slit: (deg, z, r) => (Math.abs(deg) < 62 ? (62 - Math.abs(deg)) * DEG * r * 0.8 : -1),
    paint: (p, n, q) => (q.inside ? { m: 'lav', s: 0.1 } : edge(q, 1.15) ? { m: 'olive', s: 0.64 + 0.18 * n[2] } : pale(n, q.cav, -0.04)) });
  // three teal stones at the throat
  const gem = (name, at, r, out) => { const y = unit(out); const x = unit(cross(y, [0, 0, 1])); const g = field(sub(at, [r[0] + 0.8, 1.6, r[1] + 0.8]), add(at, [r[0] + 0.8, 1.6, r[1] + 0.8]), 0.13); g.add(ell([r[0], 0.7, r[1]], at, [x, y, cross(x, y)])); S.surface(name, g, { tris: 220, ao: 0, occludes: false, whole: true, colour: 1.8, skin: on('chest'), paint: (p) => { const d = sub(p, at); const e = Math.hypot(d[0] / r[0], d[2] / r[1]); if (e > 0.86) return { m: 'teal', s: 0.12 }; const h = Math.hypot(d[0] / r[0] + 0.3, d[2] / r[1] - 0.4); return { m: 'teal', s: h < 0.28 ? 1 : 0.78 - 0.4 * ss(0.2, 1.3, h), glow: 0.14 }; } }); };
  gem('stone', [0, -3.9, 15.6], [1.15, 1.5], [0, -1, 0.35]); gem('stone L', [2.6, -2.3, 17.0], [0.72, 0.95], [0.7, -0.8, 0.4]); gem('stone R', [-2.6, -2.3, 17.0], [0.72, 0.95], [-0.7, -0.8, 0.4]);
}

/** The gown runs out into ribbons: broad flat cloth at the hem, narrowing, the tip curled, its end gold with a ragged edge. */
function ribbons(S) {
  const one = (name, pts, w, skin, up, tone = 0) => S.sweep(name, { pts, seg: 18, sides: 8, up, round: 0.45, caps: false, whole: true, ao: 0.35, ease: (u) => u, width: (t) => w * mix(1.4, 0.6, ss(0.05, 0.75, t)) * (1 - ss(0.66, 1, t) ** 1.5) * (1 + 0.06 * Math.sin(t * 21 + w * 7)) + 0.03, thick: (t) => mix(0.5, 0.44, t) * (1 - ss(0.8, 1, t) ** 1.6) + 0.03, paint: ({ t, side, top, n }) => { const g = t > 0.64 + 0.05 * Math.sin(side * 5 + w * 3); return g ? { m: 'olive', s: 0.7 + 0.12 * top - 0.34 * Math.exp(-(((t - 0.8) / 0.07) ** 2)) } : { m: 'lav', s: 0.62 + 0.2 * top + 0.12 * Math.cos(side * 4) - 0.2 * Math.abs(side) ** 4 + 0.06 * n[2] - 0.16 * ss(0.16, 0, t) + tone }; }, skin });
  PATHS.forEach((pts, i) => { const a = RIBBONS[i][0] * DEG; const d = [Math.sin(a), -Math.cos(a), 0]; one(`ribbon ${i}`, pts, 2.3 - 0.3 * (i % 2), (p, { t }) => { const k = ss(0.08, 0.42, t); return [...gownW([p[0], p[1], 8.4]).map(([j, w]) => [j, w * (1 - k)]), [`rib${i}`, k]]; }, (t) => unit([d[0], d[1], 0.35 + 1.1 * ss(0.2, 0.6, t)]), i > 3 && i < 9 ? -0.06 : 0.04); });
  one('lifted', ARM, 2.0, (p, { t }) => { const a = ss(0, 0.2, t); const b = ss(0.42, 0.7, t); return [['body', 1 - a], ['arm1', a * (1 - b)], ['arm2', a * b]]; }, (t) => unit([-0.4 * t, -0.3, 1 - 0.5 * t]), 0.02);
}

export default { build, J, EYES };

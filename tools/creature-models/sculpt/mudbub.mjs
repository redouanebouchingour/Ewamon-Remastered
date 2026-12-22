// Mudbub (Water / Earth, the first of the bog frogs): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a plump brown froglet sitting upright, half tadpole still: two round bumps of eyes, cream with a great black pupil and a glint; two dots of
// nostrils, a wide shut smile from cheek to cheek; the lower lip, the throat and the belly cream, rosy at its uneven edges and towards the seat; stubby arms, three-fingered hands on
// its belly; folded frog's legs with toes; a fat tadpole's tail curling up on its left; and mud, grey-olive and wet, run down over the crown, the whole back,
// the shins and the top of the tail, a smear of it dripping from the corner of the mouth, spots on the flanks and the belly. A few paler grains down the spine.
// The stance is the game's: facing -Y, sitting on both feet.
//
// Shared from here with Bogmaw: `daub` (a wet layer in blobs and drips), `frogFoot`.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { eyeFront, grinOf, inlay, lashes } from './gnashfin.mjs';
import { SIDES, decal, sideOf, skinBy, snap } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { sm } from './lib/skin.mjs';

const RAMPS = {
  skin: [[0, '#341a12'], [0.2, '#66392a'], [0.42, '#9c6040'], [0.62, '#c4845a'], [0.82, '#e0a87c'], [1, '#f8d8b0']],
  cream: [[0, '#74402c'], [0.25, '#b27450'], [0.5, '#d89e6e'], [0.75, '#f0c48e'], [1, '#ffe0b2']],
  mud: [[0, '#24241c'], [0.25, '#48473a'], [0.5, '#6e6c58'], [0.75, '#96947a'], [1, '#d0cfb4']],
  eye: [[0, '#b89868'], [0.5, '#f0dcac'], [1, '#fff6d8']],
  ink: [[0, '#070504'], [0.5, '#1c120c'], [1, '#4a3424']],
  white: [[0, '#d8d8cc'], [1, '#ffffff']],
  mouth: [[0, '#38100e'], [0.4, '#7c2c28'], [0.75, '#c4605a'], [1, '#f09a8c']],
};

// ==== shared ===============================================================================================================

/** A wet layer on the skin of `f`: blobs and drips (prims, blended by `k`) wherever they cut through it, minus `off(p)` > 0. */
export function daub(S, name, f, prims, { m = 'mud', k = 1.4, s = 0.5, off = () => -9, by = 0.2, gloss = 0.24, light = unit([-0.45, -0.4, 0.8]), wob = 0.3, ...o }) {
  const lo = [0, 1, 2].map((i) => Math.max(f.lo[i], Math.min(...prims.map((q) => q.lo[i])) - 1.2)); const hi = [0, 1, 2].map((i) => Math.min(f.hi[i], Math.max(...prims.map((q) => q.hi[i])) + 1.2));
  const sd = (p) => Math.max(prims.reduce((a, q) => sm(a, q.d(...p), k), 99) + wob * Math.sin(p[0] * 1.3 + p[2] * 0.7) * Math.sin(p[1] * 1.1 + p[2] * 1.5), off(p));
  inlay(S, name, f, lo, hi, sd, { by, paint: (p, n, { cav }) => ({ m, s: s + gloss * n[2] + 0.3 * ss(0.9, 0.98, dot(n, light)) - 0.5 * cav - 0.12 * ss(-1.0, -0.1, sd(p)) }), ...o });
}
/** A webbed frog's foot flat on the ground, built round the origin (toes to -y): `n` toes over a fan of `a` degrees, `L` long, `r` thick, the toe tips in ramp `tip`. */
export function frogFoot(S, name, { place, n = 3, a = 66, L = 6, r = 1.1, heel = [2.6, 2.8, 1.7], ankle = null, skin, paint, tip = null, tris = 420, h = 0.18, long = () => 1, claw = 0 }) {
  const f = field([-L - 2, -L - r - 1.5, -0.4], [L + 2, heel[1] + 2.2, (ankle?.[2] ?? 2) + 3], h); f.add(ell(heel, [0, 0, heel[2] * 0.85])); if (ankle) f.add(cone(ankle, [0, 0.2, heel[2]], ankle[3] ?? 2, heel[0] * 0.8), 0.8);
  const T = Array.from({ length: n }, (_, i) => { const g = (n > 1 ? mix(-a / 2, a / 2, i / (n - 1)) : 0) * DEG; const l = L * long(i); return [[Math.sin(g) * l * 0.35, -Math.cos(g) * l * 0.35, r * 1.05], [Math.sin(g) * l, -Math.cos(g) * l, r * 0.85]]; });
  for (const [p, q] of T) { f.add(cone(p, q, r * 1.02, r * 0.86), 0.45); f.add(ell([r * 1.08, r * 1.12, r * 0.88], q), 0.3); } f.sub(rbox([L + 6, L + 8, 3], [0, 0, -3], 0.05), 0.2);
  S.surface(name, f, { tris, place, crease: 0.8, ao: 0.4, whole: true, colour: 1.4, skin, paint: (p, q, i) => { const e = Math.min(...T.map(([, t]) => Math.hypot(p[0] - t[0], p[1] - t[1]))); return tip && e < r * 1.25 ? { m: tip, s: 0.66 + 0.2 * q[2] - 0.4 * i.cav } : paint(place.p(p), place.n(q), i); } });
  if (claw) T.forEach(([p, q], i) => { const d = unit(sub(q, p)); const b = add(q, mul(d, r * 0.7)); S.sweep(`${name} claw ${i}`, { pts: [b, add(b, mul(d, claw * 0.6)), add(b, add(mul(d, claw), [0, 0, -r * 0.5]))].map(place.p), seg: 3, sides: 5, up: [0, 0, 1], width: (t) => r * 0.7 * (1 - t ** 1.8) + 0.03, ao: 0.1, paint: ({ top }) => ({ m: tip, s: 0.6 + 0.2 * top }), skin }); });
}

// ==== Mudbub ===============================================================================================================

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
export const TAIL = [[1.6, 11.0, 7.6], [6.4, 15.2, 7.2], [12.0, 16.2, 9.4], [15.2, 15.6, 13.6], [15.8, 15.2, 18.2]]; const TAIL_R = [5.6, 4.9, 4.2, 3.4, 2.3];
export const J = {
  body: [0, 2.0, 8.0], chest: [0, 1.0, 15.0], head: [0, -0.6, 21.0], jaw: [0, -1.6, 22.4], sac: [0, -9.0, 17.0], tongue: [0, -5.0, 19.6],
  hip: lr([8.6, 4.4, 8.4]), knee: lr([13.6, -2.6, 8.0], 0.4), ankle: lr([12.2, 1.2, 2.6], 0.7), shoulder: lr([10.6, -3.6, 17.8]), elbow: lr([13.2, -7.4, 13.0]), wrist: lr([9.2, -12.0, 11.2]), tail: TAIL.slice(0, 3),
};
const F = field([-19.4, -17, 0.4], [20.4, 21.4, 38], 0.3);
F.add(ell([13.2, 12.2, 12.4], [0, 2.4, 13.2])); F.add(ell([11.6, 10.4, 8.8], [0, -1.4, 24.6]), 4.5); F.add(ell([11.2, 7.0, 4.8], [0, -6.6, 23.6]), 3.0); F.add(ell([9.8, 6.6, 4.3], [0, -6.9, 19.0]), 1.6); F.add(ell([11.4, 9.4, 7.6], [0, -3.4, 8.8]), 2.2);   // a round chin, and under the fold a belly that is widest low down
F.add(both(ell([4.3, 4.3, 4.2], [6.9, -5.0, 31.2])), 1.6); F.add(both(ell([5.4, 7.0, 6.2], [11.4, 1.0, 8.2])), 1.0);
for (let i = 0; i < 10; i++) F.add(cone(spline(TAIL, i / 10), spline(TAIL, (i + 1) / 10), spline1(TAIL_R, i / 10), spline1(TAIL_R, (i + 1) / 10)), i ? 0.4 : 1.6);
const MW = 74; const HINGE = J.jaw; export const GAPE = 13;
const lipTop = (a) => 22.0 + 1.5 * (Math.abs(a) / MW) ** 3; const fwd = (a) => Math.max(0, 13.2 * Math.cos(a * DEG) - 1.2); const lipLow = (a) => lipTop(a) - Math.tan(GAPE * DEG) * fwd(a) - 0.05;
const G = grinOf(F, { c: [0, -1], top: lipTop, low: lipLow, A: MW, deep: 3.4, chin: 7, wall: 0.4 });
const ER = [3.35, 3.4];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFront(F, sideOf(s) * 7.1, 31.0, { sink: 1.45, side: 0.75, flat: 0.35 })]));
J.eye = { L: EYES.L.at, R: EYES.R.at };
F.warp([-13, -14, 13.4], [13, 0, 17.4], (x, y, z) => -0.7 * Math.exp(-(((z - 14.9 - 0.02 * x * x) / 1.0) ** 2)) * ss(0, -4, y));   // the fold under the chin
G.carve();

// ---- weights -----------------------------------------------------------------------------------------------------------

const TAILS = [['tail1', cone(TAIL[0], TAIL[1], 5.0, 4.6)], ['tail2', cone(TAIL[1], TAIL[2], 4.6, 4.0)], ['tail3', cone(TAIL[2], TAIL[4], 4.0, 2.4)]];
const trunk = skinBy([['head', ell([11.4, 10.2, 7.6], [0, -2.6, 26.6])], ['chest', ell([12.4, 11.0, 6.4], [0, 0.6, 16.6])], ['body', ell([13.0, 12.0, 8.0], [0, 2.6, 8.6])], ...TAILS, ...SIDES.map((s) => [`leg${s}`, cone(add(J.hip[s], [sideOf(s) * 1.6, -1.4, 0]), J.knee[s], 5.0, 3.6)])], 3.4);
const bodyW = (p) => { const j = p[2] > 9 && p[1] < 4 ? G.jaw(p) : 0; const w = trunk(p); const sum = w.reduce((a, x) => a + x[1], 0); const sac = 0.85 * ss(7.0, 1.5, Math.hypot(p[0] * 0.62, (p[2] - 16.4) * 1.05)) * ss(-3, -8, p[1]); const rest = (1 - j) * (1 - sac); return [['jaw', j * (1 - sac)], ['sac', sac], ...w.map(([n, x]) => [n, (x / sum) * rest])]; };
const one = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); face(S); for (const s of SIDES) { arm(S, s); foot(S, s); }
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}
const hide = (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.55 + 0.24 * n[2] - 0.55 * cav + 0.14 * (ridge - 0.25) + 0.03 * Math.sin(p[0] * 1.1 + p[2] * 0.8) * Math.sin(p[1] * 1.0 + p[2]) });
/** The pale skin: one oval under the lip, one on the belly, their edges wandering; the lip itself and the flanks stay brown. */
const pale = (p) => {
  if (p[1] > 1) return 9; const a = G.az(p); const wander = 0.5 * Math.sin(a * 0.11 + p[2] * 0.7) + 0.32 * Math.sin(a * 0.27 - p[2] * 1.1 + 1);
  const chin = Math.max((Math.hypot(a / 50, (p[2] - 16.9 - 0.0006 * a * a) / 3.3) - 1) * 3.3 + 0.7 * wander, p[2] - lipLow(clamp(a, -MW, MW)) + 1.0 + 0.4 * wander, 15.9 + 0.02 * p[0] * p[0] + 0.3 * wander - p[2]); const wide = 9.7 - 0.2 * Math.max(0, p[2] - 8) ** 1.5; const belly = Math.max((Math.hypot(p[0] / wide, (p[2] - 8.6) / (p[2] > 8.6 ? 5.0 : 6.6)) - 1) * 6.4 + wander, p[1] + 2.0); return Math.min(chin, belly);
};
const inMouth = (p) => (G.F0.at(...p) < -0.4 && p[2] > 17 && p[1] < 0 ? 0.6 : -(G.slit(p) + 0.12));
function body(S) {
  S.surface('body', F, { tris: 5200, crease: 1.4, ao: 0.4, error: 0.025, colour: 1.2, whole: true, skin: bodyW, paint: (p, n, i) => { const q = p[2] > 17 && p[1] < 1 ? G.inside(p) : null; if (q) return { ...q, s: q.s + 0.1 }; if (pale(p) < -1) return { m: 'cream', s: 0.72 }; return hide(p, n, i); } });
  inlay(S, 'cream', F, [-12, -15.4, 0.8], [12, 1.4, 22], (p) => Math.max(pale(p), inMouth(p)), { h: 0.22, by: 0.17, tris: 2400, skin: bodyW, crease: 1.4, colour: 1.4, paint: (p, n, { cav }) => { const e = pale(p); return { m: 'cream', s: 0.8 + 0.12 * n[2] - 0.5 * cav - 0.44 * ss(-2.6, 0, e) - 0.2 * ss(6.4, 2.4, p[2]) }; } });
  // brown and muddy specks on the belly, and a dimple of a navel
  daub(S, 'specks', F, [[-3.7, -11.6, 9.4, 0.74, 1.7], [-2.7, -11.8, 7.6, 0.3, 1], [4.0, -11.6, 6.0, 0.62, 0.8], [4.9, -11.0, 7.0, 0.28, 1], [-5.8, -10.2, 5.2, 0.42, 1.2], [6.2, -10.4, 10.4, 0.34, 1.3]].map(([x, , z, r, q]) => { const c = snap(F, [x, -14, z]); return ell([r, r * 1.6, r * q], c); }), { h: 0.14, tris: 420, by: 0.26, k: 0.1, wob: 0.12, skin: bodyW, s: 0.6 });
  { const c = snap(F, [0.5, -14, 7.4]); const n = F.grad(...c, 1); const y = across([0.2, 0, 1], n); const f = field([-0.9, -1.1, -0.7], [0.9, 1.1, 0.7], 0.12); f.add(ell([0.42, 0.62, 0.3], [0, 0, 0])); S.surface('navel', f, { tris: 60, place: placeAt(c, [cross(y, n), y, n]), ao: 0, skin: () => bodyW(c), paint: () => ({ m: 'skin', s: 0.36 }) }); }
  // the mud: over the crown and the back in one sheet that ends in drips, spots beyond it, a smear from the mouth
  const D = (x, y0, z0, z1, r) => cone([x, y0, z0], [x * 1.02, y0 - 0.4, z1], r * 1.1, r); const spot = (x, y, z, r, q = 1) => ell([r, r, r * q], [x, y, z]);
  const back = [ell([8.2, 5.6, 13.0], [0.6, 11.6, 19.6]), ell([5.2, 5.6, 3.6], [0.4, 1.8, 32.6]), cone([-1.4, -6.6, 32.4], [0.4, 2, 32.6], 2.1, 3.0), D(-2.4, -8.6, 32, 29.4, 0.9), D(0.8, -8.8, 32, 30.4, 0.8), D(-6.6, 11, 14, 5.4, 1.7), D(6.4, 11.4, 14, 7.4, 1.6), D(9.0, 7.2, 19, 13.4, 1.5), D(-9.4, 6.8, 20, 12.0, 1.5), D(11.4, 3.6, 22, 17.0, 1.2), D(-11.2, 3.0, 22, 18, 1.2), D(1.2, 14, 9, 4.0, 1.8)];
  const spots = [spot(12.6, -1.6, 16.6, 1.1, 1.4), spot(-12.8, -1.0, 15.0, 1.2, 1.2), spot(12.2, 4.6, 10.4, 1.4), spot(-12.6, 4.4, 9.4, 1.3), spot(15.8, -2.2, 11.6, 2.0, 0.8), spot(-15.8, -1.8, 10.8, 1.9, 0.8), spot(16.6, 1.6, 6.6, 1.5), spot(-16.6, 2.0, 6.4, 1.6)];
  const tail = [cone([4.4, 14.6, 12.4], [10.4, 16.6, 13.4], 2.6, 2.8), cone([10.4, 16.4, 13.4], [14.4, 16.6, 20.4], 2.4, 2.9)]; const drool = [cone([6.2, -12.6, 19.6], [8.8, -10.6, 20.4], 0.9, 1.0), D(7.0, -12.2, 19.4, 15.8, 0.75), D(8.6, -11.2, 19.6, 17.4, 0.6)];
  daub(S, 'mud', F, [...back, ...tail, ...spots], { h: 0.28, tris: 3100, by: 0.18, skin: bodyW, off: (p) => Math.max(p[2] < 23 && p[2] > 16 && p[1] < 0 ? inMouth(p) : -9, Math.min(...SIDES.map((s) => Math.hypot(...sub(p, EYES[s].at)) > 5.2 ? 1 : 0)) ? -9 : 0.4) });
  daub(S, 'drool', F, drool, { h: 0.17, tris: 500, by: 0.2, k: 0.8, wob: 0.1, skin: bodyW, off: (p) => inMouth(p) });
  // what the mud has left bare of the pale grains down its spine: a few, no two alike
  for (const [i, [z, x, r, q]] of [[31.2, 0.5, 0.62, 1.2], [28.4, -0.4, 0.85, 1.0], [27.0, 0.6, 0.45, 1.3], [22.6, 0.2, 0.7, 1.4], [15.4, 0.9, 0.9, 1.0], [13.9, -0.2, 0.42, 1.2], [8.4, 0.5, 0.6, 1.1]].entries()) { const c = snap(F, [x, 15 - 0.02 * (z - 16) ** 2, z]); const n = F.grad(...c, 1); const y = across([0.3 * Math.sin(i * 2.1), 0, 1], n); const f = field([-1.4, -1.8, -0.9], [1.4, 1.8, 0.9], 0.2); f.add(ell([r, r * q, 0.42], [0, 0, 0])); S.surface(`grain ${i}`, f, { tris: 40, place: placeAt(add(c, mul(n, 0.16)), [cross(y, n), y, n]), ao: 0.3, skin: () => bodyW(c), paint: (p, w) => ({ m: i % 3 === 1 ? 'mud' : 'skin', s: 0.6 + 0.16 * w[2] }) }); }
}

function face(S) {
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s);
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 1.85, k: 0.88, lid: (x) => 3.3 - 0.03 * x * x, joint: `eye${s}`, layers: [{ at: [0, 0], r: ER, m: 'eye', s: (x, z) => 0.72 - 0.3 * ss(1.4, 3.2, z) }, { at: [-0.3 * o, 0.05], r: [1.75, 2.05], m: 'ink', s: 0.04, rings: 3 }, { at: [-1.15 * o, 1.0], r: [0.82, 0.86], m: 'white', s: 1, glow: 0.3 }, { at: [0.6 * o, -1.0], r: [0.36, 0.38], m: 'white', s: 0.9, glow: 0.15 }] });
    lashes(S, F, E, s, ER, { w: 0.42, low: -0.3 });
  }
  for (const o of [1, -1]) { const q = G.at(7.6 * o, 26.4); const n = field([-1, -1, -1], [1, 1, 1], 0.12); n.add(ell([0.4, 0.62, 0.16], [0, 0, 0])); const y = across([o * 0.35, 0, 1], q.n); S.surface(`nostril ${o}`, n, { tris: 40, place: placeAt(q.p, [cross(y, q.n), y, q.n]), ao: 0, skin: one('head'), paint: () => ({ m: 'ink', s: 0.3 }) }); }
  const line = (nm, z, lift, w, lim = MW + 3) => decal(S, nm, G.F0, { pts: Array.from({ length: 13 }, (_, i) => { const a = mix(-lim, lim, i / 12); return G.at(a, z(a)).p; }), w: (t) => w * (0.5 + 0.5 * Math.sin(Math.PI * t) ** 0.4), seg: 40, across: 1, m: 'ink', s: 0.3, lift, ao: 0, skin: (p) => bodyW([p[0], p[1], Math.max(p[2], lipTop(clamp(G.az(p), -MW, MW)))]) }); line('lip', (a) => lipTop(a) + 0.12, 0.07, 0.26);
  const t = field([-7, -15, 15.4], [7, -1, 21.4], 0.26); t.add(ell([5.4, 5.6, 0.9], [0, -6.0, 18.9])); S.surface('tongue', t, { tris: 200, whole: true, ao: 0.1, skin: one('tongue'), paint: (p, n) => ({ m: 'mouth', s: 0.72 + 0.2 * n[2] }) });
}

function arm(S, s) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const lo = [0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 5); const hi = [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 5);
  const f = field(lo, hi, 0.22); f.add(ell([3.5, 3.6, 3.8], add(a, [0, 0, -0.2]))); f.add(cone(a, e, 3.0, 2.5), 1.0); f.add(cone(e, w, 2.5, 2.0), 0.9); const y = unit(add(sub(w, e), [0, 0, -2.2])); const z = across([0, -1, 0.2], y); const x = cross(y, z); const P = placeAt(w, [x, y, z]);
  f.add(ell([2.2, 2.2, 1.5], w, [x, y, z]), 0.8); for (const [q, l] of [[-1.5, 2.9], [0, 3.5], [1.5, 3.0]]) f.add(cone(P.p([q * 0.7, 0.8, 0]), P.p([q * 1.25, l, -0.1]), 0.95, 0.9), 0.3);
  const W = skinBy([['chest', ell([11.6, 10.4, 6], [0, 0.6, 17])], [`arm${s}`, cone(a, e, 3.0, 2.5)], [`fore${s}`, cone(e, add(w, mul(y, 2)), 2.5, 2.0)]], 1.8); S.surface(`arm ${s}`, f, { tris: 1200, crease: 0.9, ao: 0.4, colour: 1.2, whole: true, skin: W, paint: hide });
  daub(S, `arm mud ${s}`, f, [ell([2.0, 2.4, 1.8], add(e, [o * 1.4, 1.0, -0.8])), ell([1.0, 1.0, 1.3], add(lerp3(a, e, 0.4), [o * 2.6, -1.4, 0]))], { h: 0.22, tris: 240, skin: W, k: 0.6 });
}

function foot(S, s) {
  const o = sideOf(s); const a = J.ankle[s]; const t = o * 14 * DEG; const Q = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
  const W = (p) => { const k = ss(4.2, 2.2, p[2]); return [[`shin${s}`, 1 - k], [`foot${s}`, k]]; }; const f = field([Math.min(o * 6, o * 18), -7, 0.8], [Math.max(o * 6, o * 18), 6, 13], 0.25); f.add(cone(add(J.knee[s], [0, 0.6, -0.6]), a, 3.2, 2.4)); S.surface(`shin ${s}`, f, { tris: 320, ao: 0.4, whole: true, skin: (p) => { const k = ss(8.6, 5.6, p[2]); return [[`leg${s}`, 1 - k], [`shin${s}`, k]]; }, paint: (p, n, { cav }) => ({ m: 'mud', s: 0.42 + 0.24 * n[2] - 0.5 * cav }) });
  frogFoot(S, `foot ${s}`, { place: Q, n: 3, a: 62, L: 7.6, r: 1.3, heel: [2.9, 3.2, 1.9], ankle: [0, 0, 3.0, 2.3], skin: W, tip: 'skin', paint: (p, n, { cav }) => ({ m: 'mud', s: 0.46 + 0.26 * n[2] - 0.5 * cav }) });
}

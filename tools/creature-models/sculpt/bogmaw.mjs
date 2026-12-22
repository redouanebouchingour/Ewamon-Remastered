// Bogmaw (Water / Earth, Mudbub grown up): the old man of the bog. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a huge toad on four legs, all mouth: a flat head as wide as its body with a row of square, stained teeth under the upper lip, the lower jaw and
// the throat swelling out below in burnt orange, wrinkled and pitted; small eyes on two bumps, tan with a black slit across, half asleep; two slits of nostrils;
// grey-brown hide full of warts, big grey ones down the back; thick straight forelegs on splayed hands, folded hind legs with long feet; a tail as thick as a leg
// laid round on the ground to its left; moss and green slime in a sheet from the crown down the spine, in patches on legs and tail, dripping from both corners of the mouth.
// The stance is the game's: facing -Y, high in front, sitting behind.
import { DEG, across, add, both, clamp, cone, cross, ell, field, mix, mul, placeAt, rng, sculpture, spline, spline1, ss, sub } from '../src/sculpt.mjs';
import { eyeFront, grinOf, inlay, lashes } from './gnashfin.mjs';
import { SIDES, cell, sideOf, skinBy, snap } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { sm } from './lib/skin.mjs';
import { daub, frogFoot } from './mudbub.mjs';

const RAMPS = {
  hide: [[0, '#1c1411'], [0.2, '#43352d'], [0.42, '#6e5e4b'], [0.62, '#958266'], [0.82, '#baa682'], [1, '#e0d0ac']],
  wart: [[0, '#241c1a'], [0.3, '#5a5046'], [0.6, '#8c8270'], [1, '#ccc2a8']],
  sac: [[0, '#3a1a10'], [0.2, '#703a22'], [0.42, '#a85c36'], [0.62, '#cc7c4a'], [0.82, '#e8a26c'], [1, '#fcd0a0']],
  edge: [[0, '#2a1812'], [0.2, '#54362a'], [0.42, '#865f42'], [0.62, '#ac815a'], [0.82, '#cca47c'], [1, '#ecd0a8']],
  moss: [[0, '#101a0c'], [0.25, '#26381a'], [0.5, '#465e28'], [0.75, '#6e8a38'], [1, '#aac060']],
  tooth: [[0, '#4c3420'], [0.35, '#9c7a4c'], [0.7, '#d8b478'], [1, '#f8dca4']],
  claw: [[0, '#4c3624'], [0.5, '#8c6a46'], [1, '#c8a470']],
  eye: [[0, '#7c6840'], [0.5, '#c4ae74'], [1, '#f0e0a8']],
  ink: [[0, '#060403'], [0.5, '#1a120e'], [1, '#42342a']],
  mouth: [[0, '#240608'], [0.4, '#6c1418'], [0.75, '#b83830'], [1, '#f08070']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const LEG = Object.fromEntries(SIDES.flatMap((s) => { const o = sideOf(s); const d = o * 0.5; return [
  [`F${s}`, { hip: [o * 9.4, -3.4, 14.6], knee: [o * 12.8, -3.0 + d, 9.0], ankle: [o * 12.6, -7.4 + d, 3.2] }], [`B${s}`, { hip: [o * 7.6, 11.4, 10.6], knee: [o * 13.6, 5.4 - d, 8.4], ankle: [o * 12.6, 10.2 - d, 2.8] }],
]; }));
export const TAIL = [[0.6, 17.4, 8.6], [4.4, 22.6, 5.8], [11.0, 24.4, 4.2], [16.8, 21.2, 3.2], [19.4, 15.8, 2.4], [18.6, 10.8, 1.5]]; const TAIL_R = [6.0, 4.9, 3.9, 2.9, 1.9, 0.4];
export const TAIL_JOINTS = 5;
export const J = { body: [0, 8, 11.0], chest: [0, 1.0, 15.0], head: [0, -4.4, 19.0], jaw: [0, -5.6, 19.4], sac: [0, -15.6, 12.6], tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, i / (TAIL_JOINTS + 0.4))) };

const F = field([-19.4, -25, 0.3], [23.6, 31, 34], 0.32);
F.add(ell([12.0, 11.4, 10.2], [0, 1.0, 16.4])); F.add(ell([10.8, 10.4, 8.6], [0, 11.0, 11.6]), 4.0); F.add(ell([13.0, 10.2, 7.0], [0, -8.4, 22.4]), 3.0); F.add(ell([12.8, 8.0, 4.8], [0, -12.4, 21.6]), 2.6); F.add(ell([12.4, 10.2, 6.4], [0, -5.8, 9.2]), 2.4); F.add(ell([12.4, 8.6, 5.6], [0, -11.8, 14.6]), 1.3);   // a chest that fills the space between the forelegs, and the throat hanging over it
F.add(both(ell([4.0, 4.0, 3.7], [7.6, -10.2, 28.0])), 1.4);
for (let i = 0; i < 14; i++) F.add(cone(spline(TAIL, i / 14), spline(TAIL, (i + 1) / 14), spline1(TAIL_R, i / 14), spline1(TAIL_R, (i + 1) / 14)), i ? 0.4 : 2.4);
for (const [n, l] of Object.entries(LEG)) { const o = Math.sign(l.hip[0]); if (n[0] === 'F') { F.add(cone(l.hip, l.knee, 4.9, 4.0), 1.0); F.add(cone(l.knee, l.ankle, 3.9, 3.1), 0.9); } else { F.add(ell([4.9, 7.0, 5.8], [o * 11.4, 8.0, 9.4]), 1.0); F.add(cone(l.knee, l.ankle, 3.5, 2.7), 0.5); } }
const MW = 78; const C0 = [0, -5]; const lipTop = (a) => 20.4 - 2.4 * (Math.abs(a) / MW) ** 2; const lipLow = (a) => 15.6 + 0.6 * (Math.abs(a) / MW) ** 2;
const G = grinOf(F, { c: C0, top: lipTop, low: lipLow, A: MW, deep: 3.6, chin: 6.6, wall: 0.5, soft: 12 });
const ER = [2.6, 1.9];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFront(F, sideOf(s) * 7.9, 27.4, { sink: 0.75, side: 0.8, flat: 0.3, tilt: 4 })]));
// warts: big ones down the back in two crooked rows, small ones everywhere
const R0 = rng(733); const WARTS = [];
for (const [x, y, r] of [[4.6, -1.6, 2.2], [-4.8, -0.6, 2.0], [7.2, 3.0, 1.9], [-7.4, 3.6, 2.2], [4.4, 6.0, 2.4], [-4.4, 8.2, 2.1], [6.6, 10.6, 1.8], [-7.0, 12.4, 1.9], [3.6, 14.2, 1.8], [-3.4, 16.2, 1.6]]) { const c = snap(F, [x, y, 27 - 0.62 * Math.max(0, y + 2)]); WARTS.push([c, F.grad(...c, 2), r]); }
for (let i = 0; i < 46; i++) { const o = i % 2 ? 1 : -1; const y = mix(-12, 20, R0()); const z = mix(6, 26, R0()); let c; try { c = snap(F, [o * mix(6, 14, R0()), y, z]); } catch { continue; } if (Math.abs(F.at(...c)) > 0.1 || c[2] < 5 || (c[1] < -8 && c[2] < 22) || SIDES.some((s) => Math.hypot(...sub(c, EYES[s].at)) < 4.6)) continue; WARTS.push([c, F.grad(...c, 1), 0.45 + 0.5 * R0()]); }
for (const [c, n, r] of WARTS) { const y = across([0, 0.3, 1], n); F.add(ell([r, r * 1.1, r * 0.72], add(c, mul(n, r * 0.1)), [cross(y, n), y, n]), r > 1.5 ? 0.12 : 0.35); }
F.add(both(cone([5.2, -13.2, 29.4], [10.2, -10.8, 29.8], 1.0, 1.1)), 0.7);                                   // heavy lids
F.warp([-13.4, -22, 5], [13.4, -4, 15.4], (x, y, z) => -0.36 * Math.exp(-(((z - 9.2 - 0.03 * x * x) / 0.8) ** 2)) + 0.13 * Math.sin(z * 2.2 + 0.05 * x * x) * ss(-8, -13, y));   // wrinkles of the throat
J.eye = { L: EYES.L.at, R: EYES.R.at };
G.carve();

// ---- weights -----------------------------------------------------------------------------------------------------------

const TB = Array.from({ length: TAIL_JOINTS }, (_, i) => { const a = i / (TAIL_JOINTS + 0.4); const b = Math.min(1, (i + 1) / (TAIL_JOINTS + 0.4) + (i === TAIL_JOINTS - 1 ? 0.1 : 0)); return [`tail${i + 1}`, cone(spline(TAIL, a), spline(TAIL, b), spline1(TAIL_R, a) * 0.95, spline1(TAIL_R, b) * 0.95)]; });
const trunk = skinBy([
  ['head', ell([12.6, 10.4, 5.6], [0, -10.4, 23.4])], ['chest', ell([11.2, 9.4, 8.6], [0, -2.0, 14.6])], ['body', ell([11.0, 11.2, 8.6], [0, 9.6, 12.2])], ...TB,
  ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(add(l.hip, [Math.sign(l.hip[0]) * 1.4, 0, -1.4]), l.knee, 4.2, 3.7)], [`shin${n}`, cone(l.knee, add(l.ankle, [0, 0, 0.8]), 3.6, 2.9)], [`foot${n}`, ell([3, 3.4, 1.8], add(l.ankle, [0, -0.6, -1.6]))]]),
], 2.8);
/** The breast between the forelegs goes with the trunk: held by the planted legs it is drawn down into a corner when the body rises. */
const calm = (p, w) => { if (p[1] > 3 || p[2] > 11) return w; const k = ss(1.6, 0.2, Math.min(...FORE.map((q) => q.d(...p)))); return [['chest', 0.6 * (1 - k)], ...w.map(([n, x]) => [n, /F[LR]$/.test(n) ? x * k : x])]; };
const bodyW = (p) => { const j = p[1] < -2 && p[2] > 7 && p[2] < 21.5 ? G.jaw(p) : 0; const w = calm(p, trunk(p)); const sum = w.reduce((a, x) => a + x[1], 0); const sac = 0.85 * ss(8.6, 2.0, Math.hypot(p[0] * 0.6, (p[2] - 12.0) * 1.1)) * ss(-8, -14, p[1]) * ss(8.2, 10.4, p[2]); const rest = (1 - j) * (1 - sac); return [['jaw', j * (1 - sac)], ['sac', sac], ...w.map(([n, x]) => [n, (x / sum) * rest])]; };
const one = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); face(S); feet(S); moss(S);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.003 });
}

const FORE = SIDES.map((s) => { const l = LEG[`F${s}`]; return [cone(l.hip, l.knee, 4.9, 4.0), cone(l.knee, l.ankle, 3.9, 3.1)]; }).flat();
const smax = (a, b, k) => -sm(-a, -b, k);
const orange = (p) => {   // lower lip, throat and chest in one piece; round below, with brown hide left all round it
  if (p[1] > 2) return 9; const a = Math.abs(G.az(p)); const chin = Math.max(p[2] - lipLow(Math.min(a, MW)) + 0.02, 10.2 - p[2], smax((a - mix(56, 75, ss(9.5, 14.5, p[2]))) * 0.18, p[1] + 7.0, 1)); const wander = 0.6 * Math.sin(p[2] * 1.1 + (p[0] > 0 ? 1 : 3)) + 0.3 * Math.sin(p[2] * 2.7 + p[0]); const chest = Math.max((Math.hypot(p[0] / 8.6, (p[2] - 11.4) / 5.7) - 1) * 6.4 + 0.35 * wander, p[1] + 4);
  return smax(sm(chin, chest, 2.4), 1.1 - Math.min(...FORE.map((q) => q.d(...p))), 1.2);
};
const inMouth = (p) => (G.F0.at(...p) < -0.4 && p[2] > 13 && p[1] < -3 ? 0.6 : -(G.slit(p) + 0.1));
const hide = (p, n, { cav, ridge }) => { const q = cell(p, 1.7, 31); const b = cell(p, 5.2, 77); const nose = p[1] < -14 ? ss(3.2, 5.6, Math.hypot(p[0], (p[2] - 24.4) * 1.4)) : 1; /* no wrinkle between the nostrils: it smiles */ return { m: 'hide', s: 0.5 - 0.09 * (1 - nose) + 0.26 * n[2] - 0.7 * cav * nose + 0.36 * (ridge - 0.25) * nose - 0.11 * nose * ss(0.24, 0.04, q.gap) + 0.14 * (q.tone - 0.5) + 0.2 * (b.tone - 0.5) * ss(0, 0.9, b.gap) }; };
function body(S) {
  S.surface('body', F, {
    tris: 8200, crease: 1.2, ao: 0.42, error: 0.03, colour: 1.0, whole: true, skin: bodyW,
    paint: (p, n, i) => {
      const q = p[2] > 13 && p[1] < -2 ? G.inside(p) : null; if (q) return q; if (orange(p) < -1.4) return { m: 'sac', s: 0.5 };
      for (let k = 0; k < WARTS.length; k++) { const [c, , r] = WARTS[k]; if (Math.hypot(...sub(p, c)) < r * 1.05) return { m: 'wart', s: (r > 1.5 ? 0.52 : 0.62) + 0.28 * n[2] - 0.6 * i.cav + 0.2 * (i.ridge - 0.25) }; }
      return hide(p, n, i);
    },
  });
  inlay(S, 'orange', F, [-13.6, -22, 0.8], [13.6, 6, 17.4], (p) => Math.max(orange(p), inMouth(p)), { h: 0.27, by: 0.18, tris: 3000, skin: bodyW, crease: 1.2, paint: (p, n, { cav, ridge }) => { const q = cell(p, 1.5, 9); const e = p[2] < 12 ? orange(p) : -9; return { m: e > -1.1 ? 'edge' : 'sac', s: 0.6 + 0.2 * n[2] - 0.6 * cav + 0.2 * (ridge - 0.25) - 0.1 * ss(0.2, 0.04, q.gap) + 0.07 * (q.tone - 0.5) - 0.24 * ss(10, 6.5, p[2]) - 0.14 * ss(1.0, 0, Math.abs(p[2] - 9.2 - 0.03 * p[0] * p[0])) }; } });
  // pits in the throat
  for (const [i, [a, z]] of [[-12, 12.6], [16, 11.8], [34, 13.2], [-38, 12.4], [2, 10.2]].entries()) { const c = snap(F, G.at(a, z).p); const n = F.grad(...c, 1); const y = across([0, 0, 1], n); const x = cross(y, n); S.sweep(`pit ${i}`, { pts: Array.from({ length: 11 }, (_, j) => { const g = ((j - 1) / 8) * 2 * Math.PI; return add(add(c, mul(n, 0.22)), add(mul(x, Math.cos(g) * 0.7), mul(y, Math.sin(g) * 0.6))); }), seg: 12, sides: 4, up: n, caps: false, width: () => 0.24, thick: 0.2, ao: 0.1, paint: ({ top }) => ({ m: 'sac', s: 0.3 + 0.3 * top }), skin: () => bodyW(c) }); }
}

function face(S) {
  const T = [[-70, 5.0, 2.7], [-58, 6.0, 3.5], [-44.5, 6.6, 4.2], [-30.5, 6.8, 4.5], [-16, 7.0, 5.1], [-1, 7.2, 5.2], [14, 7.0, 5.0], [28.5, 6.8, 4.9], [42.5, 6.6, 4.4], [56, 6.0, 3.7], [68.5, 5.2, 2.9]];
  G.teeth(S, 'tooth', T.map((q) => [...q, 1]), { m: 'tooth', skin: bodyW, blunt: 0.84, thick: 0.75, sink: 0.7, tone: -0.12 });
  const t = field([-8, -21, 12.6], [8, -12, 16.6], 0.26); t.add(ell([6.8, 3.6, 1.0], [0, -16.6, 14.6])); S.surface('tongue', t, { tris: 200, whole: true, ao: 0.1, skin: one('jaw'), paint: (p, n) => ({ m: 'mouth', s: 0.66 + 0.2 * n[2] }) });
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s);
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 1.3, k: 0.86, lid: (x) => 0.95 - 0.05 * x * x, joint: `eye${s}`, layers: [{ at: [0, 0], r: ER, m: 'eye', s: (x, z) => 0.66 - 0.3 * ss(0.1, 0.9, z), glow: 0.06 }, { at: [-0.1 * o, -0.22], r: [1.55, 0.36], m: 'ink', s: 0.04 }, { at: [-0.95 * o, 0.32], r: [0.34, 0.22], m: 'tooth', s: 1, glow: 0.2 }] });
    lashes(S, F, E, s, ER, { w: 0.4, low: -0.3, kinds: ['shut', 'happy'] });
    const q = G.at(8.4 * o, 25.0); S.sweep(`nostril ${s}`, { pts: [[6.6, 25.4], [8.6, 25.0], [10.6, 25.3]].map(([a, z]) => add(G.at(a * o, z).p, mul(q.n, 0.03))), seg: 6, sides: 5, up: q.n, width: (u) => 0.34 * Math.sin(Math.PI * clamp(0.1 + 0.8 * u)), thick: 0.1, ao: 0, paint: () => ({ m: 'ink', s: 0.2 }), skin: one('head') });
  }
}

function feet(S) {
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.hip[0]); const t = o * (n[0] === 'F' ? 10 : 16) * DEG; const Q = placeAt([l.ankle[0], l.ankle[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); const skin = (p) => { const k = ss(3.8, 2.0, p[2]); return [[`shin${n}`, 1 - k], [`foot${n}`, k]]; };
    frogFoot(S, `foot ${n}`, n[0] === 'F' ? { place: Q, n: 4, a: 104, L: 5.6, r: 1.15, heel: [3.2, 3.2, 1.8], ankle: [0, 0.2, 3.2, 2.7], skin, tip: 'claw', claw: 1.7, paint: hide, tris: 620 } : { place: Q, n: 3, a: 46, L: 9.4, r: 1.3, heel: [3.0, 3.4, 1.9], ankle: [0, 0.2, 3.0, 2.4], skin, tip: 'claw', claw: 1.5, paint: hide, tris: 520 });
  }
}

/** Moss and slime: a sheet down the spine, patches, and what runs out of the corners of the mouth. */
function moss(S) {
  const D = (x, y, z0, z1, r) => cone([x, y, z0], [x * 1.03, y - 0.4, z1], r * 1.1, r); const G1 = { m: 'moss', skin: bodyW, gloss: 0.18, s: 0.38 };
  const spine = [cone([0.4, -11, 30.4], [0.2, -4, 30.6], 3.2, 3.9), ...[[1.4, -2, 30.2, 3.4], [-1.6, 1.0, 29.0, 3.0], [1.8, 4.0, 27.4, 3.5], [-0.8, 7.4, 25.6, 2.5], [-2.8, 9.6, 24.0, 2.7], [1.6, 11.6, 22.8, 3.3], [3.8, 14.6, 20.0, 2.6], [-0.4, 16.6, 18.0, 2.4], [-1.8, 19.0, 15.2, 2.9], [2.6, 21.4, 12.4, 2.5]].map(([x, y, z, r]) => ell([r, r, r * 1.1], [x, y, z])), D(10.6, 0.6, 24, 17.6, 1.5), D(12.2, 3.4, 20, 14.4, 1.2), cone([4, 2.0, 28], [10.6, 1.4, 24.2], 1.8, 1.8), D(-10.8, 1.6, 24, 18.4, 1.4), D(-11.8, 4.6, 19, 14.8, 1.1), cone([-4, 4.0, 27], [-10.6, 2.4, 24.0], 1.8, 1.7), D(6.6, 13, 18, 13.0, 1.3), D(-6.8, 13.6, 18, 12.4, 1.3)];
  const spots = [ell([1.7, 1.6, 2.4], [16.2, -5.6, 7.2]), ell([1.7, 1.6, 2.2], [-16.2, -5.4, 7.6]), ell([2.2, 2.6, 1.8], [15.4, 6.6, 13.4]), ell([2.2, 2.6, 1.8], [-15.6, 6.4, 13.2]), ell([1.4, 1.2, 1.5], [12.6, -8.0, 23.6]), ell([1.3, 1.2, 1.3], [-12.8, -7.4, 24.0]), cone([8.4, 23.8, 8.6], [13.6, 23.4, 7.6], 1.7, 1.6), cone([18.8, 18.8, 5.2], [20.2, 14.6, 3.9], 1.3, 0.9), ell([1.2, 1.4, 1.2], [16.6, 9.4, 10.0]), ell([1.2, 1.4, 1.2], [-16.6, 9.6, 9.4])];
  daub(S, 'moss', F, [...spine, ...spots], { h: 0.3, tris: 3600, k: 0.8, by: 0.24, wob: 0.7, off: (p) => (p[2] < 21 && p[2] > 13 && p[1] < -5 ? Math.max(inMouth(p), orange(p) < 0.4 ? 0.5 : -9) : Math.min(...SIDES.map((s) => Math.hypot(...sub(p, EYES[s].at)))) < 3.2 ? 0.4 : -9), ...G1 });
  const at = (a, z) => snap(F, G.at(a, z).p); const slime = [cone(at(44, 15.3), at(60, 15.6), 1.0, 1.1), cone(at(50, 15), at(50.5, 11.4), 0.9, 0.62), cone(at(58, 15), at(58, 12.8), 0.75, 0.55), cone(at(-46, 15.3), at(-62, 15.6), 1.0, 1.1), cone(at(-54, 15), at(-55, 9.8), 0.95, 0.66), cone(at(-47, 15), at(-47, 12.6), 0.7, 0.5)];
  daub(S, 'slime', F, slime, { h: 0.18, tris: 900, k: 0.7, by: 0.3, wob: 0.08, off: (p) => inMouth(p), ...G1, s: 0.56 });
}

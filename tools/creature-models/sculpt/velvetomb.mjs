// Velvetomb (Ghost, what Rimeidol and Murmink were growing into): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a tall wraith in a robe of plum velvet that falls in deep pleats and boils away into white smoke at the hem, scroll upon scroll; two pale
// bird's feet hang out from under it; a dark cowl with two tall pointed ears, a pale dome of a crown and a violet stone at the brow; in it a narrow white mask, stern slits
// of eyes, a chin like a blade; a white bib that runs down to a point on the breast between the standing wings of a dark collar; sleeves with frilled
// lilac cuffs and grey talons; a globe of light floating before it. White and violet smoke streams off the crown and the shoulders to its left and
// curls over at the ends; one thick S of it climbs up that side; behind, a ragged fringe of lilac under the hair. (The back sprite's dim violet spot is left out: it reads as a light shining through.)
// The art turns to its right: the model looks ahead, a hand's breadth off the ground.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, curl, decal, lockOf, sideOf, skinBy, snap } from './lib/kit.mjs';
import { claws, glassEye } from './lib/kit2.mjs';
import { eyeOn, patch, skinOf } from './lib/skin.mjs';
import { hair } from './shiveruff.mjs';

const RAMPS = {
  velvet: [[0, '#180628'], [0.18, '#341042'], [0.4, '#5c2460'], [0.6, '#7c3c7c'], [0.8, '#9c5a9a'], [1, '#c48cc0']],
  smoke: [[0, '#542658'], [0.18, '#8a568c'], [0.4, '#bc92bc'], [0.62, '#e8cde6'], [0.82, '#fdf2fb'], [1, '#ffffff']],
  mask: [[0, '#5c4468'], [0.25, '#a894b4'], [0.5, '#e2d8e8'], [0.78, '#fbf8fc'], [1, '#ffffff']],
  talon: [[0, '#1c181e'], [0.4, '#4c464e'], [0.75, '#837c84'], [1, '#bcb6bc']],
  claw: [[0, '#3a343c'], [0.5, '#8e8790'], [1, '#d6d0d4']],
  foot: [[0, '#4e3c5a'], [0.4, '#968a9c'], [0.75, '#cfc6d2'], [1, '#f6f2f8']],
  ink: [[0, '#0c0418'], [1, '#3c2450']],
  iris: [[0, '#5a24a0'], [0.5, '#a060e8'], [1, '#e4c8ff']],
  orb: [[0, '#7a3cd8'], [0.4, '#b88cf4'], [0.75, '#ecdcff'], [1, '#ffffff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const handOf = (o, k) => { const y = unit([o * 0.3, -0.9, k]); const z = across([o * 0.35, 0.2, 1], y); return [cross(y, z), y, z]; };
export const HAND = { L: handOf(1, -0.2), R: handOf(-1, 0.05) };
export const J = {
  body: [0, 1.2, 12.0], chest: [0, 0.6, 20.0], head: [0, -0.2, 26.6], shoulder: lr([4.8, 0.2, 24.0]), elbow: lr([9.8, -0.4, 19.2]), wrist: { L: [12.8, -6.2, 17.4], R: [-13.4, -5.6, 19.8] },
  orb: [0, -11.4, 16.4], foot: lr([4.6, -2.4, 6.4]), hem: { F: [0, -4.6, 9.0], B: [0, 7.6, 9.0], L: [6.4, 1.6, 9.0], R: [-6.4, 1.6, 9.0] },
};
J.fing = Object.fromEntries(SIDES.map((s) => [s, add(J.wrist[s], mul(HAND[s][1], 1.9))]));
/** The streams of smoke: two off the crown (h, i), a shred of the cloak (c) and the thick S that climbs its left side (s). */
export const STREAM = {
  h: [[1.4, 1.6, 35.0], [4.6, 6.4, 36.8], [8.6, 10.6, 34.8], [12.4, 14.4, 35.8], [15.4, 13.4, 39.0], [15.0, 11.0, 41.4], [12.8, 10.2, 41.4], [12.6, 10.8, 39.9]],
  i: [[2.8, 3.2, 31.6], [6.2, 7.4, 30.0], [10.2, 11.2, 31.2], [13.6, 14.0, 28.4], [17.0, 13.8, 29.6], [18.0, 11.4, 32.2], [16.4, 10.4, 33.4], [15.4, 11.0, 32.2]],
  c: [[4.6, 3.6, 24.0], [8.4, 7.8, 23.0], [12.6, 10.8, 20.6], [16.8, 11.6, 22.6], [18.2, 11.2, 25.6], [16.4, 11.0, 26.8], [15.4, 10.9, 25.4]],
  s: [[8.0, 5.0, 4.2], [12.8, 7.4, 4.8], [15.4, 10.0, 8.6], [13.0, 9.4, 12.2], [11.8, 6.6, 15.4], [14.8, 4.4, 17.6], [17.6, 5.4, 16.2], [17.2, 7.0, 13.9], [15.8, 7.0, 14.5]],
};
export const STREAM_AT = { h: [0.02, 0.32, 0.62], i: [0.02, 0.32, 0.62], c: [0.04, 0.45], s: [0.04, 0.35, 0.62] };
J.stream = Object.fromEntries(Object.entries(STREAM_AT).map(([k, u]) => [k, u.map((t) => spline(STREAM[k], t))]));

const MASSES = [[ell([4.7, 4.8, 4.6], [0, -0.4, 31.6]), 0], [ell([3.7, 2.7, 3.4], [0, -3.2, 30.8]), 1.4], [cone([0, -3.8, 29.4], [0, -5.3, 25.9], 2.3, 0.55), 1.2], [cone([0, -5.0, 31.8], [0, -5.95, 28.8], 0.3, 0.36), 1.3]];
const FACE = skinOf(MASSES);
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); return [s, eyeOn(FACE.front(o * 1.75, 30.6, 0.0), o, 18, 0.35)]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at };

const on = (j) => () => [[j, 1]];
const ang = (x, y) => Math.atan2(x, -(y - 1.2));
/** The robe: chest above, the body in the middle, and below it four hems that swing. */
const robeW = (p) => { const c = ss(15, 20.5, p[2]); const h = 0.95 * ss(12, 5.5, p[2]); const a = ang(p[0], p[1]); const w = { F: Math.max(0, Math.cos(a)) ** 1.5, B: Math.max(0, -Math.cos(a)) ** 1.5, L: Math.max(0, Math.sin(a)) ** 1.5, R: Math.max(0, -Math.sin(a)) ** 1.5 }; const t = w.F + w.B + w.L + w.R; return [['chest', c], ['body', (1 - c) * (1 - h)], ...Object.entries(w).map(([k, v]) => [`hem${k}`, ((1 - c) * h * v) / t])]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(4471);
  const f = robe(S); hem(S, R); feet(S); arms(S); collar(S, R, f); head(S, R); streams(S, R); light(S);
  return S.finish({ aoGain: 0.55, lift: 0.16, cull: 0.003 });
}

const fold = (a, z) => 0.75 * Math.cos(9 * a + 0.5 * Math.sin(z * 0.22 + a)) + 0.45 * Math.cos(5 * a + 1.2 + 0.03 * z) + 0.2 * Math.cos(16 * a + 0.8);
const velvet = (base = 0.42) => (p, n, { cav, ridge }) => ({ m: 'velvet', s: base - 0.6 * cav + 0.5 * (Math.min(ridge, 0.6) - 0.3) + 0.16 * n[2] - 0.1 * ss(0, -0.9, n[2]) });

function robe(S) {
  const f = field([-13, -11, 2.2], [13, 14.6, 28.4], 0.26);
  f.add(cone([0, 0.2, 25.0], [0, 0.8, 18.0], 3.4, 5.0)); f.add(both(ell([3.4, 2.5, 2.2], [3.6, 0.5, 23.6])), 2.0); f.add(cone([0, 0.8, 18.0], [0, 1.4, 11.0], 5.0, 6.8), 2.0); f.add(cone([0, 1.4, 11.0], [0, 1.8, 4.6], 6.8, 9.6), 2.6); f.add(ell([6.4, 5.4, 4.6], [0, 6.4, 7.0]), 3.0);
  f.warp([-13, -11, 2.2], [13, 14.6, 22.6], (x, y, z) => 0.95 * fold(ang(x, y), z) * ss(22.5, 8, z)); f.and({ d: (x, y, z) => 4.0 + 0.7 * Math.sin(ang(x, y) * 6) - z }, 0.3);
  S.surface('robe', f, { tris: 3600, crease: 1.1, ao: 0.4, error: 0.03, colour: 0.9, whole: true, skin: robeW, paint: (p, n, q) => { const a = ang(p[0], p[1]); const c = velvet(0.44)(p, n, q); const k = ss(9.6, 5.4, p[2] + 0.8 * Math.sin(a * 11)); const v = c.s + 0.17 * fold(a, p[2]) * ss(22, 14, p[2]); return k > 0.5 ? { m: 'smoke', s: 0.12 + 0.5 * (k - 0.5) - 0.3 * q.cav } : { ...c, s: v + 0.16 * k }; } });
  return f;
}

/** The hem boils off into smoke: a ring of soft billows with scrolls wound into them, white on the crests, violet between. */
function hem(S, R) {
  const f = field([-15.6, -13.8, 0.6], [15.6, 16.4, 14.6], 0.28); const j = (a) => (R() * 2 - 1) * a; const at = (a, r, z) => [Math.sin(a) * (r + 0.4), 1.8 - Math.cos(a) * r + 1.4 * ss(0.3, 1, -Math.cos(a)), z]; const N = 13;
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2 + j(0.12); const r = 1.9 + 0.9 * R(); f.add(ell([r * 1.25, r, r * 0.8], at(a, 9.4 + j(0.7), 3.8 + j(0.8))), 1.1); }
  // tongues of it licking up the pleats and drifting out from under them
  for (let i = 0; i < 19; i++) { const a = (i / 19) * Math.PI * 2 + j(0.1); const h = 3.6 + 5.0 * R(); const sw = (i % 2 ? 1 : -1) * 0.16; f.add(hair([at(a, 9.0, 4.2), at(a + sw, 9.3 - 0.1 * h, 4.4 + h * 0.4), at(a - sw * 0.6, 8.6 - 0.2 * h, 4.4 + h * 0.75), at(a + sw * 0.8, 8.3 - 0.27 * h, 4.4 + h)], 1.5, [Math.sin(a), -Math.cos(a), 0.2], 1.8, 0.75), 0.7); if (i % 2) f.add(hair([at(a, 9.6, 3.6), at(a + sw, 11.6, 2.9), at(a + sw * 1.6, 13.0, 3.6), at(a + sw * 1.4, 13.4, 5.0)], 1.25, [0, 0, 1], 1.4, 0.8), 0.7); }
  S.surface('hem', f, { tris: 3000, crease: 1.3, ao: 0.18, error: 0.035, colour: 1.0, whole: true, skin: robeW, paint: (p, n, { cav, ridge }) => ({ m: 'smoke', s: 0.74 - 0.42 * cav + 0.3 * (Math.min(ridge, 0.7) - 0.3) + 0.14 * n[2] - 0.24 * ss(-0.1, -0.9, n[2]) - 0.3 * ss(6.6, 11, p[2]) + 0.14 * Math.sin(p[0] * 1.2 + p[2] * 1.5 + Math.sin(p[1])) }) });
  // scrolls on the billows, wound alternately one way and the other
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.2; const n = [Math.sin(a), -Math.cos(a), 0.12]; const x = unit([Math.cos(a), Math.sin(a), 0]); const c = snap(f, at(a, 11.2, 4.4 + (i % 3) * 0.7), 0.1); curl(S, `scroll ${i}`, { c, x: i % 2 ? x : mul(x, -1), y: across([0, 0, 1], unit(n)), r: 1.7 + 0.55 * (i % 3), r1: 0.35, turns: 1.25, a0: -0.6, w: 0.55, w1: 0.26, seg: 13, sides: 4, m: 'smoke', s: 0.5, ao: 0.2, skin: robeW }); }
}

function feet(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [ax, ay] = J.foot[s]; const t = o * 16 * DEG; const q = (x, y, z) => [ax + x * Math.cos(t) - y * Math.sin(t), ay + x * Math.sin(t) + y * Math.cos(t), z]; const f = field([ax - 4, ay - 9, -0.4], [ax + 4, ay + 3.4, 7.4], 0.15);
    f.add(cone(q(0, 0, 6.6), q(0, -2.6, 2.4), 0.95, 0.75)); f.add(ell([1.2, 1.3, 0.85], q(0, -3.0, 2.0)), 0.5); for (const [x, y] of [[-1.7, -6.0], [0, -6.7], [1.7, -6.0], [0.2, -0.6]]) { f.add(cone(q(x * 0.3, -3.0, 1.9), q(x * 0.8, (y - 3) / 2, 2.0), 0.62, 0.56), 0.2); f.add(cone(q(x * 0.8, (y - 3) / 2, 2.0), q(x, y, 0.95), 0.56, 0.4), 0.12); f.add(cone(q(x, y, 0.95), q(x * 1.06, y - (y < -1 ? 0.9 : -0.9), 0.12), 0.34, 0.05), 0.1); }
    S.surface(`foot ${s}`, f, { tris: 480, crease: 0.4, ao: 0.3, whole: true, skin: on(`foot${s}`), paint: (p, n, { cav }) => ({ m: 'foot', s: 0.62 - 0.6 * cav + 0.22 * n[2] + 0.06 * Math.sin(p[1] * 5 + p[2] * 4) - 0.3 * ss(1.0, 0.3, p[2]) }) });
  }
}

/** Bell sleeves, a frill of lilac at the cuff, grey talons. */
function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [a, b, c] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const d = unit(sub(c, b)); const cuff = lerp3(b, c, 0.8); const lo = [Math.min(a[0], c[0]) - 4, -11.6, 11.4]; const f = field(lo, [Math.max(a[0], c[0]) + 4, 3.8, 27.4], 0.21);
    f.add(cone(a, b, 2.4, 2.0)); f.add(cone(b, cuff, 2.0, 2.9), 0.8); f.add(cone(cuff, add(cuff, [0, 0.8, -3.2]), 1.9, 0.9), 1.2); f.warp(f.lo, f.hi, (x, y, z) => 0.16 * Math.sin((x * d[2] - z * d[0]) * 3 + y)); f.sub(cone(lerp3(b, c, 0.62), add(c, mul(d, 3)), 1.5, 3.4), 0.2);
    const skin = skinBy([['chest', ell([2.4, 2.4, 2.4], add(a, [-o * 2.4, 0.4, 0.4]))], [`arm${s}`, cone(a, b, 2.1, 1.8)], [`fore${s}`, cone(b, c, 1.9, 2.6)]], 1.8);
    S.surface(`sleeve ${s}`, f, { tris: 920, crease: 0.8, ao: 0.4, whole: true, skin, paint: (p, n, q) => { const u = dot(sub(p, b), d); const inn = q.cav > 0.5 && u > 4.4; return inn ? { m: 'ink', s: 0.4 } : { ...velvet(0.44)(p, n, q), ...(u > 5.0 ? { m: 'smoke', s: 0.42 - 0.4 * q.cav + 0.14 * n[2] } : {}) }; } });
    const x = across([0, 0, 1], d); const y = cross(d, x); for (let i = 0; i < 11; i++) { const t = (i / 11) * Math.PI * 2; const rd = add(mul(x, Math.cos(t)), mul(y, Math.sin(t))); const low = Math.max(0, -rd[2]); const r = add(add(cuff, mul(d, 0.4)), mul(rd, 2.4)); lockOf(S, `frill ${s}${i}`, { pts: [r, add(add(r, mul(d, 1.0)), mul(rd, 0.7)), add(add(r, mul(d, 1.6)), add(mul(rd, 0.9), [0, 0, -0.9 - 1.4 * low])), add(add(r, mul(d, 1.2)), add(mul(rd, 1.1), [0, 0, -1.8 - 2.0 * low]))], out: rd, W: 0.95, seg: 5, m: 'smoke', base: 0.44, tipS: 0.92, flank: 0.24, thick: 0.4, ao: 0.3, skin: on(`fore${s}`) }, RF, 1); }
    claws(S, s, { at: c, A: HAND[s], k: 1.0, thumb: -o, m: 'talon', n: 3, L: 3.4, curl: s === 'L' ? 0.75 : 0.45, r: 0.62, spread: 0.3, tone: 0.44, tris: 760 });
  }
}
const RF = rng(88);

/** The bib: a white chevron from both shoulders to a point on the breast, dark velvet again above it; the collar's wings standing up beside it; a lilac fringe behind. */
function collar(S, R, robeF) {
  const f = field([-9.4, -8.8, 15.4], [9.4, 7.4, 29.6], 0.2); let i = 0; for (let z = 0; z < f.n[2]; z++) for (let y = 0; y < f.n[1]; y++) for (let x = 0; x < f.n[0]; x++, i++) f.v[i] = robeF.at(f.lo[0] + x * f.h, f.lo[1] + y * f.h, f.lo[2] + z * f.h);
  f.add(ell([4.6, 4.0, 3.0], [0, -0.2, 24.6]), 1.0); f.add(ell([3.4, 3.2, 3.0], [0, -0.2, 26.6]), 1.0); f.add(cone([0, -2.8, 23.6], [0, -4.4, 19.4], 2.4, 0.9), 1.4);
  S.surface('throat', f, { tris: 420, crease: 1.0, ao: 0.4, whole: true, keep: (p) => robeF.at(...p) > 0.05 && p[2] > 17.4, skin: on('chest'), paint: velvet(0.3) });
  const low = (x) => 17.6 + 0.98 * Math.abs(x) + 0.35 * Math.abs(Math.sin(x * 2.3)); const high = (x) => 22.2 + 0.78 * Math.abs(x) - 0.3 * Math.abs(Math.sin(x * 1.9 + 1));
  patch(S, 'bib', f, [-8.4, -8.6, 16.4], [8.4, 2.4, 29], ([x, y, z]) => Math.max((low(x) - z) * 0.7, (z - high(x)) * 0.75, y - 1.2), { h: 0.18, th: 0.42, tris: 1300, crease: 0.7, skin: on('chest'), paint: (p, n, { cav }) => { const u = (p[2] - low(p[0])) / Math.max(0.5, high(p[0]) - low(p[0])); return { m: 'smoke', s: 0.98 - 0.4 * cav - 0.4 * ss(0.62, 1, u) - 0.16 * ss(0.4, 1, Math.sin(p[2] * 1.4 - Math.abs(p[0]) * 2.4)) * ss(1, 3, Math.abs(p[0])) }; } });
  // its edges run out in flat points over the shoulders
  for (const o of [1, -1]) for (const [k, [x, z, dx, dz, L, W]] of [[2.6, 21.0, 0.75, 0.55, 3.8, 0.9], [4.2, 22.8, 0.85, 0.5, 4.0, 1.0], [5.4, 24.8, 0.9, 0.4, 3.8, 1.0], [3.6, 24.0, 0.7, 0.7, 3.6, 0.9]].entries()) { const p = snap(f, [o * x, -6, z], 0.25); const g = f.grad(...p, 1); const d = unit(across([o * dx, 0, dz], g)); lockOf(S, `bib point ${o}${k}`, { pts: [p, add(add(p, mul(d, L * 0.35)), mul(g, 0.35)), add(add(p, mul(d, L * 0.7)), mul(g, 0.5)), add(add(p, mul(d, L)), mul(g, 0.7))], out: g, W, seg: 5, m: 'smoke', base: 0.92, tipS: 1, flank: 0.22, thick: 0.3, ao: 0.2, head: 0.3, skin: on('chest') }, R, 1); }
  // under the hair behind, no even row: tongues of smoke of very different lengths, blown over to its left like the rest, some lying across others
  for (const [q, [deg, z, L, W, dx]] of [[128, 26.0, 4.4, 1.0, 0.5], [142, 26.4, 7.4, 1.25, 0.35], [153, 25.8, 3.4, 1.0, 0.6], [165, 26.4, 9.6, 1.4, 0.3], [176, 26.0, 5.6, 1.1, 0.5], [187, 26.4, 7.8, 1.3, 0.2], [198, 25.8, 3.8, 1.0, 0.45], [209, 26.4, 6.0, 1.2, 0.1], [222, 26.0, 3.2, 0.95, 0.25]].entries()) { const a = deg * DEG; const p = snap(robeF, [Math.sin(a) * 4.6, -0.2 - Math.cos(a) * 4.2, z], 0.2); const g = unit([Math.sin(a), -Math.cos(a), 0.15]); const d = unit([dx, 0.25, -1]); lockOf(S, `fringe ${q}`, { pts: [p, add(add(p, mul(d, L * 0.35)), mul(g, 0.7)), add(add(p, mul(d, L * 0.7)), add(mul(g, 0.9), [0.16 * L * dx, 0, 0])), add(add(p, mul(d, L)), add(mul(g, 1.3), [0.5 * L * dx, 0.3, 0.12 * L]))], out: g, W, seg: 6, m: 'smoke', base: 0.7, tipS: 0.36, flank: 0.3, thick: 0.34, ao: 0.3, spread: 0.7, tone: (R() - 0.5) * 0.2, skin: on('chest') }, R, L > 5 ? 3 : 2); }
  const w = field([-12, -7, 18], [12, 6.4, 33], 0.21); for (const o of [1, -1]) { w.add(hair([[o * 4.6, -1.6, 23.2], [o * 6.8, -1.9, 25.6], [o * 8.2, -1.6, 28.0], [o * 9.9, -1.2, 31.4]], 2.0, unit([o * 0.55, -0.75, 0.3]), 3.0, 0.7), 0); w.add(hair([[o * 5.2, 1.2, 23.4], [o * 7.4, 1.4, 25.8], [o * 9.4, 2.2, 28.6]], 1.9, unit([o * 0.8, 0.1, 0.4]), 2.6, 0.8), 0.6); w.add(hair([[o * 3.4, 2.6, 24.2], [o * 5.0, 3.4, 26.4], [o * 6.0, 3.8, 29.2]], 1.9, unit([o * 0.5, 0.8, 0.2]), 2.6, 0.8), 0.6); }
  S.surface('collar', w, { tris: 1300, crease: 0.8, ao: 0.35, whole: true, skin: on('chest'), paint: (p, n, q) => { const c = velvet(0.42)(p, n, q); return { ...c, s: c.s + 0.18 * ss(27, 31, p[2]) }; } });
}

function head(S, R) {
  const f = field([-8.6, -9.4, 24.4], [8.6, 7.4, 43.4], 0.18); for (const [q, k] of MASSES) f.add(q, k); const bare = field(f.lo, f.hi, f.h); bare.v.set(f.v);
  // the cowl: a second, thicker skin over the skull with an opening for the mask, drawn up into two ears, pointed down on the brow
  const cowl = field(f.lo, f.hi, f.h); cowl.v.set(f.v); for (let i = 0; i < cowl.v.length; i++) cowl.v[i] -= 0.42; const open = (x, z) => { const a = Math.abs(x); const top = a < 1.6 ? mix(31.3, 33.2, a / 1.6) : mix(33.2, 32.4, (a - 1.6) / 1.9); const half = z > 30 ? 3.5 : mix(1.4, 3.5, ss(25.6, 30, z)); return Math.max(a - half, (z - top) * 0.85); };
  cowl.sub({ lo: [-6, -9.4, 23], hi: [6, -0.6, 36], d: (x, y, z) => Math.max(open(x, z), y + 1.6) }, 0.12); cowl.and({ d: (x, y, z) => 26.2 + 0.9 * ss(0, -4, y) - z }, 0.2);
  for (const o of [1, -1]) { cowl.add(hair([[o * 3.2, -1.6, 33.4], [o * 4.8, -1.2, 36.4], [o * 6.0, -0.4, 38.8], [o * 5.8, 0.8, 41.8]], 2.5, unit([o * 0.4, -0.9, 0.1]), 2.0, 0.8), 0.8); cowl.add(hair([[o * 3.8, -0.6, 31.0], [o * 5.8, 0.6, 32.0], [o * 7.8, 2.4, 33.8]], 1.6, unit([o * 0.7, -0.6, 0.3]), 1.6, 0.8), 0.7); }
  cowl.add(cone([0, -4.4, 32.8], [0, -5.6, 31.0], 0.7, 0.25), 0.4);
  const crown = (p) => Math.hypot(p[0] / 3.5, (p[1] - 0.8) / 4.2);
  S.surface('cowl', cowl, { tris: 2200, crease: 0.8, ao: 0.35, error: 0.022, colour: 1.3, whole: true, skin: on('head'), paint: (p, n, q) => { const c = velvet(0.44)(p, n, q); return { ...c, s: c.s + 0.16 * ss(37, 42, p[2]) }; } });
  // pale hair from under it down the back of the cowl, blown over to its left
  const j = (a) => (R() * 2 - 1) * a; for (const [i, [x, y, z, dx, L, W]] of [[-2.6, 3.0, 35.2, 0.25, 7.0, 1.3], [-0.8, 3.8, 35.2, 0.35, 8.4, 1.4], [1.0, 3.8, 35.0, 0.5, 8.4, 1.4], [2.6, 3.0, 34.8, 0.7, 7.4, 1.3], [-3.6, 2.2, 32.8, 0.15, 6.0, 1.2], [-1.8, 4.2, 32.6, 0.25, 7.0, 1.3], [0.2, 4.6, 32.4, 0.4, 7.4, 1.4], [2.2, 4.2, 32.2, 0.6, 7.0, 1.3], [-2.6, 3.8, 30.0, 0.1, 5.4, 1.2], [-0.6, 4.6, 29.8, 0.25, 5.6, 1.2], [1.6, 4.4, 29.8, 0.45, 5.6, 1.2], [3.4, 2.8, 30.2, 0.6, 5.6, 1.1]].entries()) { const p = snap(cowl, [x, y, z], 0.05); const g = cowl.grad(...p, 1); const d = unit(across([dx + j(0.12), 0.1, -1], g)); lockOf(S, `mane ${i}`, { pts: [p, add(add(p, mul(d, L * 0.35)), mul(g, 0.5)), add(add(p, mul(d, L * 0.68)), add(mul(g, 0.9), [0.25 * L * dx, 0.4, 0.1])), add(add(p, mul(d, L * 0.9)), add(mul(g, 1.2), [0.55 * L * dx, 1.2, 0.5]))], out: g, W, seg: 6, m: 'smoke', base: 0.94 - 0.03 * i, tipS: 0.6, flank: 0.4, thick: 0.34, ao: 0.3, tone: j(0.08), skin: (q) => { const k = ss(24.5, 27, q[2]); return [['head', k], ['chest', 1 - k]]; } }, R, 2); }
  // the pale dome of the crown, a skin of its own; the mask
  patch(S, 'crown', cowl, [-5, -6, 32], [5, 7, 38.2], ([x, y, z]) => Math.max((crown([x, y]) - 1 + 0.1 * Math.sin(Math.atan2(x, y) * 7)) * 3, 33.2 - z), { h: 0.18, th: 0.3, tris: 700, skin: on('head'), paint: (p, n, { cav }) => ({ m: 'smoke', s: 0.92 - 0.4 * cav - 0.16 * Math.abs(Math.sin(Math.atan2(p[0], p[1] - 0.8) * 5 + p[1])) - 0.14 * ss(0.4, 1, crown(p)) }) });
  const sock = (o) => { const E = EYES[o > 0 ? 'L' : 'R']; return (p) => { const q = sub(p, E.at); const x = dot(q, E.axes[0]) * o; const z = dot(q, E.axes[2]); return Math.hypot((x - 0.1) / 1.75, (z - 0.08 * x) / (0.7 + 0.12 * x)) - 1; }; }; const inSock = (p) => Math.min(sock(1)(p), sock(-1)(p));
  S.surface('mask', bare, { tris: 1700, crease: 0.55, ao: 0.25, error: 0.016, colour: 1.7, whole: true, keep: (p) => p[1] < -1.2, skin: on('head'), paint: (p, n, { cav }) => { const k = inSock(p); if (k < -0.12) return { m: 'ink', s: 0.15 }; return { m: 'mask', s: 0.95 - 0.5 * cav + 0.05 * n[2] - 0.3 * ss(0.45, 0.95, Math.abs(n[0])) - 0.24 * ss(0.35, 0, k) - 0.18 * ss(27.6, 26, p[2]) }; } });
  for (const o of [1, -1]) { const E = EYES[o > 0 ? 'L' : 'R']; patch(S, `socket ${o}`, bare, add(E.at, [-2.8, -2.6, -2.2]), add(E.at, [2.8, 3.2, 2.2]), (p) => sock(o)(p) * 0.75, { h: 0.1, th: 0.05, tris: 190, ao: 0, skin: on('head'), paint: () => ({ m: 'ink', s: 0.12 }) }); }
  const at = (x, z, k = 0.03) => FACE.front(x, z, k).p; const hd = on('head');
  decal(S, 'mouth', bare, { pts: [at(-0.5, 27.35), at(0, 27.25), at(0.5, 27.35)], w: (t) => 0.07 * (0.3 + 0.7 * Math.sin(Math.PI * t)), seg: 6, across: 1, m: 'ink', s: 0.5, lift: 0.04, ao: 0, skin: hd });
  { const g = field([-1.2, -8.4, 31.4], [1.2, -4.4, 34.6], 0.1); const c = FACE.front(0, 32.8, 0.55).p; g.add(ell([0.62, 0.45, 0.85], c)); S.surface('stone', g, { tris: 160, ao: 0, skin: hd, paint: (p, n) => ({ m: 'iris', s: 0.5 + 0.4 * n[2], glow: 0.25 }) }); }
  const look = process.argv[1]?.endsWith('look.mjs');
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s);
    glassEye(S, `eye ${s}`, { at: add(E.at, mul(E.axes[1], -0.02)), axes: E.axes }, o, { r: [1.35, 0.6], depth: 0.35, k: 0.94, joint: `eye${s}`, rim: { m: 'ink', s: 0.05 }, lid: (x) => 0.36 + 0.1 * x, layers: [{ at: [-0.05 * o, -0.04], r: [0.72, 0.62], m: 'iris', s: (x, z) => 0.5 + 0.4 * ss(0.2, -0.5, z), glow: 0.4, rings: 4 }, { at: [-0.05 * o, 0], r: [0.2, 0.5], m: 'ink', s: 0 }, { at: [-0.35, 0.16], r: [0.14, 0.12], m: 'mask', s: 1, glow: 0.3 }] });
    if (look) continue; const g = (x, z) => add(add(E.at, mul(E.axes[1], -0.24)), add(mul(E.axes[0], x * o), mul(E.axes[2], z)));
    const line = (nm, pts, w) => S.sweep(`${nm} ${s}`, { pts, seg: 10, sides: 6, up: mul(E.axes[1], -1), width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m: 'iris', s: 0.75, glow: 0.4 }), skin: on(`${nm}${s}`) });
    line('shut', [g(-1.05, -0.2), g(-0.35, -0.2), g(0.35, -0.08), g(1.1, 0.16)], 0.2); line('happy', [g(-1.0, -0.3), g(-0.4, 0.12), g(0.1, 0.26), g(0.6, 0.14), g(1.1, -0.18)], 0.22);
  }
}

/** One stream of smoke: a flat, tapering body with a white vein and dark violet edges, its end curled over; loose strands run beside it. */
function stream(S, R, k, parent, { W, T = 0.8, dark = 0, prof = [0.5, 0.85, 1, 0.95, 0.8, 0.6, 0.42, 0.2], n = 3, up = [0.25, -1, 0.25], m = 'smoke', strands = 5, L = 0.34 }) {
  const pts = STREAM[k]; const wd = (t) => { const x = t * (prof.length - 1); const i = Math.min(prof.length - 2, Math.floor(x)); return W * mix(prof[i], prof[i + 1], ss(0, 1, x - i)); }; const skin = (t) => { const u = STREAM_AT[k]; const w = []; const a = ss(u[0] - 0.02, u[0] + 0.14, t); let left = 1; for (let i = n - 1; i >= 1; i--) { const b = ss(u[i] - 0.12, u[i] + 0.12, t); w.push([`${k}${i + 1}`, left * b]); left *= 1 - b; } w.push([`${k}1`, left * a], [parent, left * (1 - a)]); return w; };
  const wave = (t, x) => 0.5 + 0.5 * Math.sin(x * 4.2 + 3.2 * Math.sin(t * 6.5 + 0.8) + 1.2);
  S.sweep(`stream ${k}`, { pts, seg: 32, sides: 10, up, round: 0.75, caps: false, whole: true, ao: 0.2, occludes: false, width: (t) => wd(t) * (1 - ss(0.92, 1, t) ** 2 * 0.95), thick: (t) => T * (0.5 + 0.5 * wd(t) / W) * (1 - ss(0.94, 1, t) * 0.9), bump: (t, a) => 0.1 * Math.sin(a * 5 + 9 * t), paint: ({ t, side: x, top }) => { const v = wave(t, x); const s = 0.26 + 0.74 * ss(0.3, 0.75, v) - 0.3 * Math.abs(x) ** 4 + 0.06 * top; return dark && t < 0.62 + 0.1 * Math.sin(x * 5) ? { m: 'velvet', s: 0.3 + 0.36 * v } : { m, s: s - 0.1 * dark }; }, skin: (p, { t }) => skin(t) });
  for (let i = 0; i < strands; i++) { const u0 = mix(0.03, 0.5, (i + 0.5 * R()) / strands); const x0 = (i % 2 ? 1 : -1) * mix(0.75, 1.05, R()); const at = (q) => { const u = Math.min(0.97, u0 + L * q); const c = spline(pts, u); const tan = unit(sub(spline(pts, Math.min(1, u + 0.01)), spline(pts, u - 0.01))); const b = unit(cross(tan, across(up, tan))); return add(c, mul(b, wd(u) * (x0 + Math.sign(x0) * 0.5 * q * q))); }; lockOf(S, `wisp ${k}${i}`, { pts: [at(0), at(0.35), at(0.7), at(1)], out: up, W: 0.62 * W / 1.8, seg: 6, m: dark && i < strands / 2 ? 'velvet' : 'smoke', base: 0.4, tipS: dark ? 0.7 : 0.95, flank: 0.24, thick: 0.5, head: 0.2, ao: 0.1, spread: 0.9, skin: (p, { t }) => skin(Math.min(0.97, u0 + L * t)) }, R, 1); }
}
function streams(S, R) {
  stream(S, R, 'h', 'head', { W: 2.3 }); stream(S, R, 'i', 'head', { W: 2.1 });
  stream(S, R, 'c', 'chest', { W: 2.4, n: 2, dark: 1, prof: [0.7, 1, 1, 0.75, 0.5, 0.36, 0.2] }); stream(S, R, 's', 'hemL', { W: 2.2, T: 1.5, up: [0.1, -1, 0.1], prof: [0.8, 1.05, 1.1, 0.9, 0.75, 0.62, 0.5, 0.34, 0.2] });
  // small scrolls thrown off the shreds of the cloak
  for (const [i, [c, r, d, j]] of [[[13.6, 10.4, 17.6], 1.7, 1, 'c1'], [[16.2, 10.6, 19.0], 1.2, -1, 'c2'], [[13.4, 6.4, 20.8], 1.3, 1, 's3']].entries()) curl(S, `loose scroll ${i}`, { c, x: [d, 0, 0], y: [0, 0.2, 0.98], r, r1: 0.3, turns: 1.35, a0: 0.4, w: 0.42, w1: 0.22, seg: 15, sides: 5, m: 'smoke', s: 0.62, ao: 0.1, skin: on(j) });
}

/** The globe before it, and a few sparks wound about it. */
function light(S) {
  const c = J.orb; const g = field(add(c, [-3, -3, -3]), add(c, [3, 3, 3]), 0.2); g.add(ell([2.35, 2.35, 2.35], c)); S.surface('orb', g, { tris: 300, ao: 0, occludes: false, skin: on('orb'), paint: (p, n) => ({ m: 'orb', s: 0.98 - 0.6 * ss(0.35, 1, Math.hypot(n[0], n[2] - 0.1)), glow: 0.55 }) });
  for (const [i, [r, a0, tilt]] of [[3.3, 0.4, 0.5], [3.5, 2.6, -0.6], [3.2, 4.5, 0.15]].entries()) S.sweep(`halo ${i}`, { pts: [0, 0.4, 0.8, 1.2, 1.6].map((q) => { const a = a0 + q; return add(c, [Math.cos(a) * r, 0.6 + Math.cos(a) * r * tilt * 0.5, Math.sin(a) * r]); }), seg: 10, sides: 5, up: [0, -1, 0], occludes: false, caps: false, ao: 0, width: (t) => 0.26 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)), thick: 0.16, paint: () => ({ m: 'orb', s: 0.45, glow: 0.35 }), skin: on('orb') });
}

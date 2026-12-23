// Ultraze (Electric / Steel, what Cryptorb compiles itself into): a hunched war machine of black chrome. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a wide, stooped brute on two hocked, clawed legs; its head low and well in front of the shoulders, a steel skull: riveted dome with seams, slanting
// eyes of fire under a scowl with a burning scar over each, a nose hole, long upper fangs, the mouth wide open on a furnace, a square chin, a tall blade standing up
// on either cheek; two breastplates that slope down to a red core, burning cables between the ribs, down the waist, in the neck and at the joints; a
// ringed belly, a heavy belt; huge round pauldrons with grooves and a bolt; a great shell for a back, a jointed spine down the middle, exhaust stacks and spikes on
// top, red smoke curling off three of them; forearms in thick bands with a blade of plate that runs back past the elbow; long steel claws on hands and feet. Polished
// dark metal, white where the light strikes, a red glow along its undersides.
// The stance is the game's: facing -Y, stooped on planted feet, both arms hanging wide, claws open.
//
// Everything is hard and rides one joint each; the dark frame under the armour carries the bends. Vysion borrows part, groove, lightOn, keep.
import { DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { clawHand, fire, handAxes, lr, on } from './darkone.mjs';
import { horn } from './grubolt.mjs';
import { ball } from './ironcarab.mjs';
import { SIDES, pushMesh, sideOf } from './lib/kit.mjs';
import { polySd } from './umbrit.mjs';

const RAMPS = {
  steel: [[0, '#0b0809'], [0.16, '#241c1e'], [0.32, '#3e3336'], [0.48, '#5c5152'], [0.62, '#7e7472'], [0.76, '#aca49e'], [0.9, '#e6e0d8'], [1, '#ffffff']],   // warmer than the art: the game's light is blue
  frame: [[0, '#060507'], [0.4, '#1a151a'], [0.7, '#322a31'], [1, '#5c535a']],
  hot: [[0, '#4c060a'], [0.35, '#a81216'], [0.6, '#ee2a1c'], [0.82, '#ff7a28'], [1, '#ffcc58']],
  core: [[0, '#4a0416'], [0.35, '#b00c2c'], [0.65, '#f0243e'], [0.88, '#ff7880'], [1, '#ffdcd8']],
  smoke: [[0, '#3c0a0c'], [0.3, '#6e1214'], [0.6, '#a82018'], [0.85, '#ee4c22'], [1, '#ff9a4c']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.7, R: 0.7 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const HEAD = { at: [0, -7.4, 32.4], k: 1.12 };
const H = placeAt(HEAD.at, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], HEAD.k); const hp = H.p;
export const J = {
  body: [0, 1.2, 15.4], chest: [0, 1.4, 20.2], head: [0, -3.8, 30.6], jaw: hp([0, 0.6, -1.9]), core: [0, -6.0, 22.8],
  hip: legAt([3.4, 1.4, 15.0], 0), knee: legAt([8.0, -3.4, 10.4], 0.6), ankle: legAt([9.0, 3.0, 6.2], 1),
  shoulder: lr([8.8, 0.4, 27.4]), elbow: lr([13.4, 1.6, 20.6]), wrist: lr([16.6, -4.0, 14.8]),
  smoke: [[-1.9, 6.8, 37.8], [5.8, 8.8, 37.2], [8.8, 7.4, 34.8]],
};
/** The eyes: slits that fall towards the nose; x across, y into the head, z over the lid. */
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit([-o * 0.42, 0.9, -0.06]); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const t = o * 24 * DEG; return [s, { at: hp([o * 1.62, -3.12, 0.72]), axes: [add(mul(x0, Math.cos(t)), mul(z0, Math.sin(t))), y, add(mul(z0, Math.cos(t)), mul(x0, -Math.sin(t)))] }]; }));
const foreDir = (s) => unit(sub(J.wrist[s], J.elbow[s]));
/** The forearm's own frame: x across, y towards the wrist, z out of its back, where the blade stands. */
const FORE = Object.fromEntries(SIDES.map((s) => { const y = foreDir(s); const z = across([sideOf(s) * 0.86, 0.42, 0.1], y); return [s, [cross(y, z), y, z]]; }));
export const HANDS = Object.fromEntries(SIDES.map((s) => [s, handAxes(unit([sideOf(s) * 0.12, -0.55, -0.85]), [sideOf(s) * 0.75, -0.5, 0.35])]));

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  skull(S); trunk(S); back(S); arms(S); legs(S); smoke(S);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.003 });
}

// ---- metal --------------------------------------------------------------------------------------------------------------

const KEY = unit([-0.42, -0.5, 0.78]); const KEYB = unit([0.5, 0.62, 0.62]);   // a second light behind, or its back is a black hole
export const lightOn = (n) => Math.max(dot(n, KEY), 0.86 * dot(n, KEYB));
/** Black chrome: dark in the shade, a broad sheen, one hard white light, red bounced up from below. */
const chrome = (tone = 0, lit = (n) => n) => (p, n0, { cav, ridge }) => { const l = lightOn(lit(n0)); return { m: 'steel', s: 0.47 + tone + 0.24 * l + 0.14 * ss(0.6, 0.74, l) + 0.22 * ss(0.9, 0.95, l) - 0.85 * cav + 0.34 * (ridge - 0.28) }; };
const dark = (tone = 0) => (p, n, { cav }) => ({ m: 'frame', s: 0.42 + tone + 0.2 * n[2] - 0.5 * cav });
/** A hard part on one joint: `make(f)` fills its field. */
export function part(S, name, lo, hi, h, make, { joint, tone = 0, place = null, paint = null, tris, ...o }) { const f = field(lo, hi, h); make(f); return S.surface(name, f, { tris: Math.round(tris * 0.66), crease: 0.55, ao: 0.45, whole: true, colour: 0.7, error: 0.3, place, skin: typeof joint === 'function' ? joint : on(joint), paint: paint ?? chrome(tone, place ? place.n : (n) => n), ...o }); }
/** A groove along the plane through `at` with the normal `n`. */
export const groove = (f, at, n, w = 0.13, k = 0.06) => f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.abs(dot(sub([x, y, z], at), n)) - w }, k);
/** A burning cable. */
const cable = (S, name, pts, r, skin, seg = 5) => horn(S, name, { pts, R: () => r, seg, sides: 5, up: [0, -1, 0.1], m: 'hot', glow: 0.26, ao: 0.1, col: (t, x, top) => 0.34 + 0.18 * Math.sin(Math.PI * t) + 0.16 * top, skin });
/** A bolt or joint disc facing `n`: a ring with a dark hollow and a boss. */
function disc(S, name, at, n, r, skin, tone = 0) { const Z = unit(n); const X = across([0.2, 0.3, 1], Z); const Y = cross(Z, X); const M = 10; const v = []; const T = []; const rows = [[1, -0.5, [1, 0], 0.34], [1, 0.12, [0.8, 0.6], 0.62], [0.62, -0.05, [-1, 0.3], 0.1], [0.3, 0.16, [0.5, 1], 0.6], [0, 0.22, [0, 1], 0.7]]; rows.forEach(([q, h, [a, b], s], i) => { for (let j = 0; j < M; j++) { const g = (j / M) * Math.PI * 2; const d = add(mul(X, Math.cos(g)), mul(Y, Math.sin(g))); const N = add(mul(d, a), mul(Z, b)); v.push({ p: add(at, add(mul(d, q * r), mul(Z, h * r))), n: N, m: 'steel', s: s * 0.8 + tone + 0.14 * lightOn(unit(N)), ao: 0.25, skin: skin() }); if (i) { const p = (i - 1) * M; const j2 = (j + 1) % M; T.push(p + j, p + j2, p + M + j2, p + j, p + M + j2, p + M + j); } } }); keep(S, name, v, T); }
export const keep = (S, name, v, T) => { const from = S.M.idx.length; pushMesh(S, name, v, T, 0.25); S.M.keep.push([from, S.M.idx.length]); };

// ---- the head -------------------------------------------------------------------------------------------------------------

function skull(S) {
  part(S, 'skull', [-5, -5.6, -4], [5, 5.4, 6.4], 0.17, (f) => {
    f.add(ell([3.7, 4.0, 3.5], [0, 0.6, 1.7])); f.add(ell([2.9, 2.0, 2.6], [0, -1.7, 1.7]), 1.0); f.add(both(cone([1.1, -3.1, -0.75], [3.2, -0.9, -0.6], 0.72, 0.8)), 0.5); f.add(rbox([1.5, 1.3, 1.25], [0, -2.5, -0.9], 0.6), 0.6);
    f.add(both(cone([0.55, -3.55, 1.25], [3.0, -2.35, 2.5], 0.5, 0.42)), 0.22);                                                               // the scowl
    f.sub(both(ell([1.3, 1.0, 0.72], [1.68, -3.5, 0.66], [unit([0.86, 0.3, 0.38]), unit([-0.3, 0.95, 0]), unit([-0.38, -0.1, 0.92])])), 0.14); f.sub(both(ell([0.42, 0.8, 0.62], [0.34, -4.1, -0.5], [[0.92, 0, 0.38], [0, 1, 0], [-0.38, 0, 0.92]])), 0.12);
    f.sub(both(ell([0.8, 1.7, 1.3], [3.9, -0.7, 1.2])), 0.3);                                                                                  // temples
    f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(z + 1.75 - 0.05 * x * x, y - 1.6) }, 0.12);                                            // the roof of the mouth
    f.sub(ell([1.9, 2.4, 1.0], [0, -1.4, -1.9]), 0.2);
    for (const x of [-1.5, 0, 1.5]) f.sub({ lo: f.lo, hi: f.hi, d: (a, y, z) => Math.max(Math.abs(a - x * (1 - 0.1 * Math.max(0, y))) - 0.1, 2.6 - z) }, 0.06);   // seams over the dome
    f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(Math.abs(y - 1.2 - 0.12 * z) - 0.1, 1.0 - z) }, 0.06);
  }, { joint: 'head', place: H, tris: 4200, crease: 0.5, paint: (p, n, i) => { const [x, y, z] = p; const a = Math.abs(x); if (y < -2.6 && Math.hypot((a - 1.65) / 1.25, (z - 0.68 - 0.4 * (a - 1.65)) / 0.66) < 1) return { m: 'frame', s: 0.1 }; if (y < -3.2 && Math.abs(a - 0.36) < 0.3 && z > -1.0 && z < 0.0 - 0.4 * a && i.cav > 0.15) return { m: 'frame', s: 0.05 }; if (z < -1.5 && n[2] < -0.3 && y < 1.4) return { m: 'hot', s: 0.2, glow: 0.05 }; const f = chrome(0.12)(p, n, i); return y < -1 && z < 2.6 ? { ...f, s: f.s + 0.06 } : f; } });
  // the eyes and the scars over them
  for (const s of SIDES) {
    const o = sideOf(s); const E = EYES[s]; const f = field([-1.7, -0.7, -0.9], [1.7, 0.7, 0.9], 0.1); f.add(ell([1.35, 0.42, 0.62], [0, 0, -0.1])); f.and({ d: (x, y, z) => z - 0.12 - 0.1 * o * x }, 0.04);
    S.surface(`eye ${s}`, f, { tris: 150, ao: 0, occludes: false, colour: 1.4, place: placeAt(E.at, E.axes), skin: on(`eye${s}`), paint: (p) => ({ m: 'hot', s: 0.88 - 0.34 * Math.hypot(p[0] / 1.3 + 0.15 * o, (p[2] + 0.15) / 0.5), glow: 0.44 }) });
    horn(S, `scar ${s}`, { pts: [[0.85, -3.75, 2.5], [1.6, -3.3, 3.3], [2.1, -2.55, 4.0]].map(([x, y, z]) => hp([o * x, y + 0.04, z])), R: (t) => 0.2 * Math.sin(Math.PI * (0.1 + 0.8 * t)), seg: 6, sides: 5, up: H.n([0, -1, 0.7]), m: 'hot', glow: 0.36, col: () => 0.6, ao: 0, skin: on('head') });
    // the cheek blades
    S.sweep(`cheek blade ${s}`, { pts: [[3.2, -1.4, -3.0], [4.2, -0.8, -0.6], [4.7, 0.1, 2.4], [4.5, 0.8, 5.0], [3.7, 1.2, 7.4]].map(([x, y, z]) => hp([o * x, y, z])), seg: 9, sides: 6, up: [o, 0.1, 0], round: 0.4, whole: true, ao: 0.3, width: (t) => 1.4 * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.18 + 0.86 * t)) ** 0.8) * (1 - 0.75 * ss(0.6, 1, t)), thick: (t) => 0.55 * (1 - 0.7 * t), paint: ({ side, top, n }) => ({ m: 'steel', s: 0.42 + 0.3 * ss(0.3, 0.9, Math.abs(side)) + 0.14 * lightOn(n) + 0.06 * top }), skin: on('head') });
  }
  // the furnace behind the teeth: a glow on the head, flames on the jaw
  const g = field([-2.6, -3.4, -5.0], [2.6, 2.4, -0.8], 0.24); g.add(ell([1.9, 1.5, 1.6], [0, -1.2, -2.9])); S.surface('furnace', g, { tris: 260, ao: 0, occludes: false, whole: true, colour: 1.6, place: H, skin: (p) => { const k = ss(hp([0, 0, -1.8])[2], hp([0, 0, -3.8])[2], p[2]); return [['head', 1 - k], ['jaw', k]]; }, paint: (p) => ({ m: 'hot', s: 0.86 - 0.32 * Math.hypot(p[0] / 1.9, (p[2] + 2.8) / 1.4), glow: 0.4 }) });
  for (const [i, [x, y, h]] of [[-1.1, -2.1, 1.3], [-0.3, -2.5, 1.7], [0.6, -2.4, 1.4], [1.3, -1.9, 1.6]].entries()) S.sweep(`flame ${i}`, { pts: [[x, y, -4.5], [x + 0.15, y, -3.8 + 0.3 * h], [x - 0.1, y + 0.1, -3.9 + h]].map(hp), seg: 5, sides: 6, up: [0, -1, 0], caps: false, whole: true, occludes: false, ao: 0, width: (t) => 0.72 * (1 - t ** 1.4) + 0.02, thick: 0.3, paint: ({ t }) => ({ m: 'hot', s: 0.98 - 0.36 * t, glow: 0.4 }), skin: on('jaw') });
  part(S, 'jaw', [-4.4, -5, -7.2], [4.4, 2, -0.6], 0.17, (f) => { f.add(both(cone([2.9, 0.3, -2.0], [2.2, -1.9, -4.6], 0.8, 0.78))); f.add(both(cone([2.2, -1.9, -4.6], [1.0, -3.0, -5.1], 0.78, 0.8)), 0.3); f.add(rbox([1.45, 0.8, 0.95], [0, -3.15, -5.2], 0.3), 0.3); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(Math.abs(Math.abs(x) - 1.5) - 0.09, y + 1.6) }, 0.05); f.sub(both(cone([3.6, 0.5, -1.9], [3.8, 0.5, -1.9], 0.3, 0.3)), 0.05); }, { joint: 'jaw', place: H, tris: 900, tone: 0.04 });
  const tooth = (nm, x, y, z, L, r, j) => horn(S, nm, { pts: [[x, y, z], [x * 1.02, y - 0.12, z + L * 0.5], [x, y, z + L]].map(hp), R: (t) => HEAD.k * r * (1 - t ** 1.7) + 0.02, seg: 4, sides: 6, up: [0, -1, 0], m: 'steel', ao: 0.1, col: (t, a, top) => 0.62 + 0.24 * top + 0.1 * t, skin: on(j) });
  for (const [i, [x, y, L, r]] of [[0.62, -3.55, 1.0, 0.34], [1.75, -3.1, 2.1, 0.46], [2.7, -1.7, 1.2, 0.36]].entries()) for (const o of [1, -1]) tooth(`fang ${i}${o}`, o * x, y, -1.5, -L, r, 'head'); for (const [i, [x, y, L, r]] of [[1.1, -3.1, 1.5, 0.38], [2.1, -2.1, 0.9, 0.3]].entries()) for (const o of [1, -1]) tooth(`low fang ${i}${o}`, o * x, y, -4.7, L, r, 'jaw');
}

// ---- the trunk -----------------------------------------------------------------------------------------------------------

const spineW = (p) => { const k = ss(17.4, 20.6, p[2]); return [['body', 1 - k], ['chest', k]]; };
function trunk(S) {
  part(S, 'frame', [-9, -5.4, 13], [9, 7, 32.4], 0.32, (f) => { f.add(ell([6.4, 4.4, 5.0], [0, 0.6, 26.0])); f.add(ell([3.3, 2.7, 3.2], [0, 1.0, 20.2]), 1.6); f.add(ell([3.6, 2.8, 2.4], [0, 1.2, 15.8]), 1.2); f.add(cone([0, -0.6, 29.0], [0, -5.0, 30.6], 3.4, 2.4), 1.2); f.add(both(cone([5.4, 0.4, 27.6], [9.2, 0.4, 27.4], 2.6, 2.2)), 0.8); }, { joint: (p) => { const q = p[1] < -2.4 && p[2] > 28 ? ss(-2.4, -4.4, p[1]) * 0.8 : 0; return [...spineW(p).map(([j, w]) => [j, w * (1 - q)]), ['head', q]]; }, tris: 1300, paint: dark(), crease: 1 });
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z];
    // breastplates: they slope down to the core, two grooves following the slope
    part(S, `breast ${s}`, [Math.min(o * -0.4, o * 9), -7.4, 19.6], [Math.max(o * -0.4, o * 9), 0.4, 31.4], 0.2, (f) => { f.add(ell([4.6, 2.3, 3.7], X([4.0, -2.9, 26.0]), [unit(X([1, 0.36, 0.42])), unit(X([-0.36, 1, 0.1])), unit(X([-0.42, 0, 1]))])); f.add(ell([2.6, 1.7, 2.0], X([1.8, -4.1, 24.0])), 1.0); const n = unit(X([-0.5, 0, 0.86])); groove(f, X([3.4, 0, 27.6]), n); groove(f, X([3.4, 0, 25.2]), n); f.sub(ell([2.1, 3, 2.1], J.core), 0.15); f.sub({ lo: f.lo, hi: f.hi, d: (x) => o * x - 0.14 }, 0.1); }, { joint: 'chest', tris: 760, tone: 0.03 });
    // ribs of plate below them, cables showing between
    part(S, `rib ${s}`, [Math.min(o * 0.4, o * 7.4), -5.6, 18.0], [Math.max(o * 0.4, o * 7.4), 3.6, 23], 0.2, (f) => { for (const [z, r, y] of [[21.6, 4.9, -0.4], [20.0, 4.2, 0]]) f.add({ lo: f.lo, hi: f.hi, d: (x, yy, zz) => { const a = Math.hypot(x, (yy - 1.0 - y * 0.2) * 1.12); return Math.max(Math.abs(a - r) - 0.5, Math.abs(zz - z - 0.22 * (Math.abs(x) - 2.4)) - 0.62, 1.7 - o * x) * 0.8; } }, 0.05); f.warp(f.lo, f.hi, () => 0.08); }, { joint: 'chest', tris: 480, tone: 0.0 });
    for (let i = 0; i < 3; i++) cable(S, `rib cable ${s}${i}`, [X([1.6 + i * 0.3, -4.0 + 0.5 * i, 22.6 - i * 0.5]), X([3.4 + i * 0.2, -3.6 + i * 0.4, 21.9 - i * 0.8]), X([5.2 - i * 0.2, -1.4 + i * 0.3, 22.2 - i * 0.9]), X([5.4 - i * 0.3, 1.4, 23.0 - i])], 0.26, on('chest'));
    for (let i = 0; i < 3; i++) cable(S, `waist cable ${s}${i}`, [X([1.8 + i * 0.75, -2.6 + i * 1.2, 20.4]), X([2.2 + i * 0.8, -2.5 + i * 1.3, 18.4]), X([1.9 + i * 0.7, -2.0 + i * 1.2, 16.4])], 0.3, spineW);
    for (let i = 0; i < 3; i++) cable(S, `neck cable ${s}${i}`, [X([1.4 + i * 1.2, -3.4 + i * 0.3, 27.4 + 0.4 * i]), X([1.9 + i * 1.0, -4.5 + 0.8 * i, 28.8 + 0.5 * i]), X([1.6 + i * 0.7, -4.4 + 1.0 * i, 30.2 + 0.5 * i])], 0.27, (p) => { const k = ss(27.8, 30.2, p[2]) * 0.8; return [['chest', 1 - k], ['head', k]]; });
    // a collar plate between neck and shoulder
    part(S, `collar ${s}`, [Math.min(o * 1, o * 9), -5.4, 27], [Math.max(o * 1, o * 9), 4.6, 34], 0.22, (f) => { f.add(rbox([2.4, 2.9, 0.9], X([5.2, -1.6, 30.4]), 0.5, [unit(X([0.92, 0, -0.38])), unit(X([0, 0.94, 0.34])), unit([0.38 * o, -0.34, 0.9])])); groove(f, X([5.0, 0, 30]), unit(X([1, 0.3, 0]))); }, { joint: 'chest', tris: 320, tone: -0.02 });
  }
  // the core
  ball(S, 'core', J.core, [1.7, 1.2, 1.7], { m: 'core', n: 14, rows: 8, skin: on('core'), ao: 0, col: (d) => ({ s: 0.42 + 0.55 * ss(0.35, 0.98, -d[1]), glow: 0.5 * ss(0, 0.9, -d[1]) }) });
  const ring = Array.from({ length: 19 }, (_, i) => { const a = ((i - 1) / 16) * Math.PI * 2; return add(J.core, [Math.sin(a) * 1.98, 0.42, Math.cos(a) * 1.98]); }); horn(S, 'core ring', { pts: ring, R: () => 0.36, up: [0, -1, 0], seg: 20, sides: 5, m: 'steel', col: (t, x, top) => 0.4 + 0.26 * top, skin: on('chest'), ao: 0.2 });
  // the ringed belly and the belt
  for (const [i, [z, w]] of [[19.9, 1.75], [18.4, 1.6], [16.9, 1.5]].entries()) part(S, `belly ${i}`, [-2.6, -3.2, z - 1.4], [2.6, 0, z + 1.4], 0.17, (f) => { f.add(rbox([w, 0.8, 0.66], [0, -1.75, z], 0.4)); f.sub(rbox([0.09, 1, 1], [0, -2.6, z], 0.02), 0.05); }, { joint: spineW, tris: 170, tone: 0.02 });
  part(S, 'belt', [-6.4, -3.6, 11.4], [6.4, 6, 17.6], 0.2, (f) => { f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const a = Math.hypot(x * 0.86, (y - 1.2) * 1.16); return Math.max(Math.abs(a - 3.9) - 0.7, Math.abs(z - 15.6 - 0.16 * Math.abs(x)) - 1.05) * 0.8; } }); f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(Math.abs(y + 2.2) - 0.7, z - 16.4, 13.9 + 0.55 * Math.abs(x) - z, Math.abs(x) - 3.2) * 0.8 }, 0.2); f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(Math.abs(y - 4.4) - 0.75, z - 16.4, 13.6 + 0.5 * Math.abs(x) - z, Math.abs(x) - 3.4) * 0.8 }, 0.2); f.warp(f.lo, f.hi, () => 0.08); for (const x of [-2.6, 2.6]) groove(f, [x, 0, 0], unit([1, 0, x > 0 ? -0.35 : 0.35])); }, { joint: 'body', tris: 900, tone: 0.08 });
  ball(S, 'hip frame', [0, 1.2, 13.6], [2.4, 2.4, 1.7], { m: 'frame', s: 0.4, n: 12, rows: 6, skin: on('body') });
}

/** The shell on its back, the jointed spine, the stacks and the spikes. */
function back(S) {
  part(S, 'shell', [-8.4, 0.4, 20.4], [8.4, 11, 35.8], 0.24, (f) => {
    f.add(ell([7.0, 4.6, 6.2], [0, 4.0, 28.4])); f.add(ell([5.2, 3.4, 3.4], [0, 4.4, 31.2]), 1.2);
    f.sub({ lo: f.lo, hi: f.hi, d: (x, y) => y - 1.0 }, 0.2); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => z - 23.4 - 0.5 * Math.abs(x) + 0.9 * ss(2.2, 0.6, Math.abs(x)) }, 0.2);
    for (const o of [1, -1]) { groove(f, [o * 3.2, 0, 28], unit([1, 0, -0.32 * o])); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(Math.abs(z - 28.4 - 0.25 * Math.abs(x)) - 0.12, 3.3 - o * x) }, 0.06); }
  }, { joint: 'chest', tris: 1600, tone: -0.02, paint: (p, n, i) => { const c = chrome(-0.02)(p, n, i); return { ...c, s: Math.max(0.12, c.s) }; } });
  const SP = [[34.2, 5.6, 1.35], [32.4, 7.6, 1.55], [30.2, 8.7, 1.6], [27.8, 8.8, 1.5], [25.4, 8.0, 1.35], [23.0, 6.2, 1.2], [20.8, 4.5, 1.1], [18.8, 4.2, 1.05]];
  SP.forEach(([z, y, w], i) => { const q = SP[Math.min(SP.length - 1, i + 1)]; const p0 = SP[Math.max(0, i - 1)]; const d = unit([0, q[1] - p0[1], q[0] - p0[0]]); const out = across([0, 1, 0.2], d); part(S, `spine ${i}`, [-2.4, y - 1.8, z - 1.9], [2.4, y + 1.9, z + 1.9], 0.17, (f) => { f.add(rbox([w, 1.08, 0.62], [0, y, z], 0.42, [[1, 0, 0], mul(d, 1), out])); f.add(rbox([w * 0.5, 1.1, 0.4], add([0, y, z], mul(out, 0.5)), 0.3, [[1, 0, 0], d, out]), 0.1); }, { joint: spineW, tris: 200, tone: 0.06 }); });
  // stacks: tubes with a collar and a black mouth
  for (const [i, [a, b, r]] of [[[-1.6, 5.2, 32.4], [-1.9, 6.8, 37.8], 1.1], [[3.2, 5.6, 31.6], [5.8, 8.8, 37.2], 1.3], [[6.0, 4.6, 30.4], [8.8, 7.4, 34.8], 1.0], [[1.6, 7.2, 30.2], [2.4, 11.2, 34.4], 0.95], [[-4.2, 5.2, 31.4], [-6.6, 8.2, 35.4], 1.0], [[-3.4, 7.2, 28.6], [-5.4, 10.8, 31.8], 0.85]].entries()) {
    // turned on a lathe: [radius, height from the rim, normal out / up, shade]
    const d = unit(sub(b, a)); const X = across([1, 0, 0], d); const Y = cross(d, X); const v = []; const T = []; const N = 11; const len = Math.hypot(...sub(b, a)) / r; const hotIn = i < 3;
    const rows = [[1, -len, 1, 0, 0], [1, -1.0, 1, 0, 0], [1, -1.0, 1, 0, -0.3], [1.0, -0.86, 1, 0, -0.3], [1.18, -0.84, 0.8, 0.5, 0.1], [1.18, 0, 0.6, 0.8, 0.14], [0.86, 0.05, -0.3, 1, 0.16], [0.82, -0.06, -1, 0.2, -2], [0.72, -1.2, -1, 0.2, -2], [0, -1.2, 0, 1, -2]];
    rows.forEach(([q, h, nr, nz, sh], k) => { for (let j = 0; j < N; j++) { const g = (j / N) * Math.PI * 2; const e = add(mul(X, Math.cos(g)), mul(Y, Math.sin(g))); const n = unit(add(mul(e, nr), mul(d, nz || 1e-3))); const inside = sh < -1; v.push({ p: add(b, add(mul(e, r * q), mul(d, r * h))), n, m: inside && hotIn ? 'hot' : 'steel', s: inside ? (hotIn ? 0.4 : 0.03) : 0.42 + sh + 0.24 * lightOn(n) + 0.24 * ss(0.78, 0.92, lightOn(n)), glow: inside && hotIn ? 0.2 : 0, ao: inside ? 0 : 0.3, skin: [['chest', 1]] }); if (k) { const p0 = (k - 1) * N; const j2 = (j + 1) % N; T.push(p0 + j, p0 + j2, p0 + N + j2, p0 + j, p0 + N + j2, p0 + N + j); } } });
    keep(S, `stack ${i}`, v, T);
  }
  for (const [i, [a, b, c, r]] of [[[1.0, 5.0, 33.4], [1.6, 6.6, 35.8], [3.0, 8.4, 37.2], 0.9], [[-3.4, 4.2, 32.6], [-4.0, 5.4, 34.6], [-5.2, 7.4, 36.0], 0.85], [[7.2, 3.4, 29.6], [9.2, 5.6, 31.6], [11.0, 7.8, 32.6], 0.8], [[-6.4, 4.0, 29.8], [-8.6, 6.0, 31.6], [-10.4, 8.2, 32.4], 0.8]].entries()) horn(S, `spike ${i}`, { pts: [a, b, c], R: r, seg: 6, sides: 7, up: [0, -0.6, 1], m: 'steel', col: (t, x, top) => 0.4 + 0.3 * top + 0.16 * t, skin: on('chest'), ao: 0.3 });
}

// ---- the limbs ------------------------------------------------------------------------------------------------------------

function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const A = on(`arm${s}`); const F = on(`fore${s}`);
    // the pauldron: a great ball, its grooves run in rings round the bolt low on its front
    const c = X([7.4, -3.2, 25.6]); const pc = X([9.9, 0.4, 28.2]);
    part(S, `pauldron ${s}`, [Math.min(o * 4.4, o * 15), -5, 22.6], [Math.max(o * 4.4, o * 15), 5.8, 33.4], 0.2, (f) => { f.add(ell([4.5, 4.6, 4.4], pc)); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => z - 25.2 - 0.12 * (o * x - 10) + 0.05 * y }, 0.25); f.sub(ell([3.7, 3.8, 3.5], add(pc, [0, 0, -0.6])), 0.15); f.sub({ lo: f.lo, hi: f.hi, d: (x) => o * x - 5.6 }, 0.2); for (const r of [3.7, 6.0, 8.2]) f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.abs(Math.hypot(x - c[0], y - c[1], z - c[2]) - r) - 0.12 }, 0.06); }, { joint: `arm${s}`, tris: 1300, tone: 0.04 });
    ball(S, `shoulder ${s}`, a, [2.5, 2.6, 2.6], { m: 'frame', s: 0.42, n: 12, rows: 7, skin: A }); disc(S, `bolt ${s}`, X([9.0, -3.55, 26.4]), X([0.05, -1, -0.1]), 1.15, A);
    // the upper arm: a steel cylinder, a cable down its inner side
    const at = (t) => lerp3(a, e, t); horn(S, `upper arm ${s}`, { pts: [at(0.25), at(0.55), at(0.9)], R: (t) => 1.75 + 0.35 * Math.sin(Math.PI * t), caps: true, seg: 9, sides: 12, up: [0, -1, 0], m: 'steel', ao: 0.4, col: (t, x, top, { n }) => 0.44 + 0.22 * lightOn(n) + 0.34 * ss(0.78, 0.92, lightOn(n)) - (Math.abs(t - 0.72) < 0.05 ? 0.24 : 0), skin: A });
    cable(S, `arm cable ${s}`, [add(at(0.3), X([-1.5, -1.3, 0])), add(at(0.6), X([-1.8, -1.3, 0])), add(at(0.95), X([-1.4, -1.0, 0]))], 0.3, A); cable(S, `arm cable back ${s}`, [add(at(0.3), X([0.6, 1.9, 0])), add(at(0.6), X([0.6, 2.1, 0])), add(at(0.95), X([0.4, 1.6, 0]))], 0.28, A);
    ball(S, `elbow ${s}`, e, 1.9, { m: 'frame', s: 0.46, n: 12, rows: 7, skin: F }); const ax = unit(cross(sub(e, a), sub(w, e))); for (const k of [1, -1]) disc(S, `elbow disc ${s}${k}`, add(e, mul(ax, 1.75 * k)), mul(ax, k), 1.35, F);
    // the forearm: three thick bands, the blade of plate along its back
    const P = placeAt(e, [mul(FORE[s][0], o), FORE[s][1], FORE[s][2]]); const L = Math.hypot(...sub(w, e)); const big = o > 0 ? 1.08 : 1;
    part(S, `forearm ${s}`, [-3.6, 0, -3.6], [3.6, L + 1.6, 3.8], 0.2, (f) => { f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const t = (y - 0.9) / (L - 0.6); const r = mix(1.9, 2.75, ss(0, 0.75, t)) + 0.24 * ss(0.8, 0.84, t); return Math.max((Math.abs(x / r) ** 2.6 + Math.abs(z / (r * 0.95)) ** 2.6) ** (1 / 2.6) * r - r, 0.9 - y, y - L + 0.1) * 0.8; } }); f.warp(f.lo, f.hi, () => 0.1); for (const y of [2.6, 4.4, 6.2]) groove(f, [0, y, 0], unit([0, 1, 0.18]), 0.14); }, { joint: `fore${s}`, place: P, tris: 760, tone: 0.03 });
    const sd = polySd([[L + 0.8, 1.6], [L - 0.6, 4.0], [L - 3.2, 4.9], [2.8, 4.7], [-0.6, 4.0], [-3.2, 3.0], [-6.0, 1.3], [-3.0, 1.5], [0.4, 1.9], [3, 1.2], [L - 2, 1.0]].map(([y, z]) => [y, z * big])); const sd2 = polySd([[L - 0.2, 2.6], [L - 1.2, 4.0], [3.4, 4.2], [-0.4, 3.4], [-3.4, 2.2], [1, 2.6], [L - 2, 2.0]].map(([y, z]) => [y, z * big]));
    part(S, `blade ${s}`, [-2.6, -6.8, 0], [2.6, L + 1.6, 6.2], 0.2, (f) => { f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(sd(y, z), Math.abs(x) - mix(1.2, 0.7, ss(3.4, 4.8, z)) * ss(-6.4, -3, y)) * 0.8 }); f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(sd2(y, z), Math.abs(x) - 1.75) * 0.8 }, 0.1); groove(f, [0, 0, 3.0 * big], unit([0, -0.1, 1]), 0.1); f.warp(f.lo, f.hi, () => 0.08); }, { joint: `fore${s}`, place: P, tris: 900, tone: 0.02 });
    for (const k of [1, -1]) cable(S, `forearm light ${s}${k}`, [[k * 1.9, 1.4, 2.0], [k * 2.3, 4.0, 2.1], [k * 2.4, L - 1.2, 2.0]].map(P.p), 0.2, F, 4);
    clawHand(S, s, { at: add(w, mul(foreDir(s), 0.7)), axes: HANDS[s], k: 1.36, m: 'steel', tone: 0.5, palm: [1.7, 1.7, 1.0], wrist: 1.15, r: [0.68, 0.62, 0.52], claw: 'steel', long: 2.3, clawS: 0.66, fat: 1.05, tris: 900, h: 0.14, bend: 1.7, extra: (f, q) => { for (const [x, y, z] of [[-2.2, 3.7, 0.5], [-0.8, 4.4, 0.6], [0.7, 4.4, 0.6], [2.1, 3.6, 0.4], [-1.45, 1.9, 0.3], [-0.5, 2.3, 0.35], [0.5, 2.3, 0.35], [1.4, 1.9, 0.3]]) f.sub({ lo: [x * q - 0.9, y - 0.4, z - 0.9], hi: [x * q + 0.9, y + 0.4, z + 0.9], d: (a, b, c) => Math.max(Math.abs(b - y + 0.2 * (c - z)) - 0.11, Math.hypot(a - x * q, c - z) - 0.85) }, 0.06); }, fingers: [[[-1.45, 1.9, 0.3], [-2.2, 3.7, 0.5], [-2.4, 4.7, -0.6]], [[-0.5, 2.3, 0.35], [-0.8, 4.4, 0.6], [-0.9, 5.5, -0.5]], [[0.5, 2.3, 0.35], [0.7, 4.4, 0.6], [0.8, 5.5, -0.5]], [[1.4, 1.9, 0.3], [2.1, 3.6, 0.4], [2.3, 4.6, -0.7]], [[1.6, 0.5, -0.4], [2.8, 1.8, -1.2], [2.9, 2.7, -2.1]]] });
  }
}

function legs(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const L = on(`leg${s}`); const Sh = on(`shin${s}`); const Ft = on(`foot${s}`);
    const frame = (p, q, out) => { const y = unit(sub(q, p)); const z = across(out, y); return placeAt(p, [mul(cross(y, z), o), y, z]); }; const len2 = (p, q) => Math.hypot(...sub(q, p));
    ball(S, `hip ${s}`, h, [2.4, 2.4, 2.3], { m: 'frame', s: 0.4, n: 12, rows: 7, skin: () => [['body', 0.5], [`leg${s}`, 0.5]] });
    // the thigh: long plates over a dark core, a cable on its inner side
    const T = frame(h, k, [o * 0.3, -1, 0.4]); const Lt = len2(h, k);
    part(S, `thigh ${s}`, [-4.4, -0.8, -4.4], [4.4, Lt + 1.8, 4.6], 0.22, (f) => { f.add(ell([3.1, 4.6, 3.1], [0, Lt * 0.46, 0])); f.add(cone([0, Lt * 0.6, 0.2], [0, Lt - 0.6, 0.2], 2.5, 2.2), 0.8); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(Math.abs(Math.abs(x) - 1.5 + 0.1 * y) - 0.13, 0.4 - z) }, 0.06); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.abs(y - Lt * 0.78 + 0.2 * z) - 0.13 }, 0.06); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => y - 0.6 + 0.3 * z }, 0.2); }, { joint: `leg${s}`, place: T, tris: 900, tone: 0.02 });
    for (const q of [0, 1]) cable(S, `thigh cable ${s}${q}`, [[-2.6, 0.2 + q * 0.4, 1.4 - q * 1.4], [-2.9, 2.4, 1.2 - q * 1.6], [-2.4, 4.4, 1.0 - q * 1.6]].map(T.p), 0.3, L, 4);
    disc(S, `thigh bolt ${s}`, add(lerp3(h, k, 0.5), T.n([2.75, 0, -0.6])), T.n([1, 0, -0.1]), 0.85, L);
    // the knee: a cap like a shield, discs at the sides
    ball(S, `knee ${s}`, k, 2.0, { m: 'frame', s: 0.45, n: 12, rows: 7, skin: L }); const kf = placeAt(k, [[o * 0.94, 0.3, 0], unit([-0.3 * o, 0.94, 0.1]), [0, 0, 1]]);
    part(S, `kneecap ${s}`, [-3, -3.8, -3.4], [3, 0.6, 3.2], 0.2, (f) => { f.add(rbox([1.75, 0.95, 2.0], [0, -1.75, 0.1], 0.8)); f.add(ell([1.5, 1.0, 1.6], [0, -2.1, 0.5]), 0.4); f.sub(rbox([3, 3, 0.12], [0, -1.5, -0.7], 0.04), 0.06); }, { joint: `leg${s}`, place: kf, tris: 380, tone: 0.06 });
    for (const q of [1, -1]) disc(S, `knee disc ${s}${q}`, add(k, mul(kf.n([1, 0.1, 0]), 1.85 * q)), mul(kf.n([1, 0.1, 0]), q), 1.1, L);
    // the shin back to the hock, the hock, the long foot
    const Q = frame(k, a, [0, -0.5, -1]); const Ls = len2(k, a); part(S, `shin ${s}`, [-3, 0, -3], [3, Ls + 0.6, 3], 0.2, (f) => { f.add(cone([0, 1.4, 0], [0, Ls - 1.0, 0], 2.15, 1.65)); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.abs(y - Ls * 0.58) - 0.13 }, 0.06); }, { joint: `shin${s}`, place: Q, tris: 420, tone: 0.0 });
    ball(S, `hock ${s}`, a, 1.65, { m: 'frame', s: 0.45, n: 11, rows: 7, skin: Sh }); for (const q of [1, -1]) disc(S, `hock disc ${s}${q}`, add(a, [q * 1.5, 0.1, 0]), [q, 0, 0], 1.05, Sh);
    const yaw = o * 14 * DEG; const Fp = placeAt([a[0] + o * 0.5, a[1] - 3.2, 0], [[Math.cos(yaw), Math.sin(yaw), 0], [-Math.sin(yaw), Math.cos(yaw), 0], [0, 0, 1]]); const ankle = a; const ball0 = Fp.p([0, 0.3, 2.3]);
    horn(S, `long foot ${s}`, { pts: [lerp3(ankle, ball0, 0.12), lerp3(ankle, ball0, 0.55), ball0], R: (t) => mix(1.35, 1.75, t), caps: true, seg: 8, sides: 11, up: [0, -1, 0], m: 'steel', ao: 0.4, col: (t, x, top, { n }) => 0.44 + 0.22 * lightOn(n) + 0.3 * ss(0.78, 0.92, lightOn(n)) - (Math.abs(t - 0.5) < 0.06 ? 0.2 : 0), skin: Ft }); for (const q of [-0.55, 0.55]) cable(S, `heel cable ${s}${q}`, [add(ankle, [q, 1.3, -0.9]), add(lerp3(ankle, ball0, 0.5), [q, 1.75, 0]), add(ball0, [q, 1.7, 0.2])], 0.24, Ft, 4);
    part(S, `foot ${s}`, [-3.8, -4.4, -0.3], [3.8, 4, 4.6], 0.2, (f) => { f.add(rbox([2.1, 2.1, 1.1], [0, 0, 1.4], 0.8)); f.add(ell([1.9, 1.9, 1.4], [0, 0.2, 2.6]), 0.5); for (const i of [-1, 0, 1]) f.add(cone([i * 1.4, -1.4, 1.5], [i * 2.0, -3.2 + 0.4 * Math.abs(i), 1.5], 0.95, 0.9), 0.12); f.sub(rbox([4, 0.12, 2], [0, -1.6, 2.4], 0.04), 0.06); f.sub(rbox([9, 9, 1], [0, 0, -1], 0.05), 0.1); }, { joint: `foot${s}`, place: Fp, tris: 700, tone: 0.0 });
    for (const [i, [x, y, dx, dy, len, r]] of [[-2.0, -2.9, -0.25, -1, 3.2, 0.9], [0, -3.3, 0, -1, 3.6, 1.0], [2.0, -2.9, 0.25, -1, 3.2, 0.9], [0, 1.6, 0, 1, 2.6, 0.8]].entries()) horn(S, `toe ${s}${i}`, { pts: [[x, y, 1.45], [x + dx * len * 0.5, y + dy * len * 0.5, 1.5], [x + dx * len * 0.85, y + dy * len * 0.85, 0.8], [x + dx * len, y + dy * len, 0.05]].map(Fp.p), R: (t) => r * (1 - t ** 2.4) + 0.03, seg: 8, sides: 8, up: [0, 0, 1], m: 'steel', ao: 0.25, col: (t, q, top) => 0.42 + 0.34 * top + 0.12 * t, skin: Ft });
  }
}

/** Red smoke, hot at the mouth of the stack, crooked, torn at the end. */
function smoke(S) {
  J.smoke.forEach((b, i) => { const k = [0.95, 1.25, 0.75][i]; const at = ([x, y, z]) => add(b, mul([x, y, z], k)); fire(S, `smoke ${i}`, [{ pts: [[0, -0.2, -0.8], [0.3, 0, 0.7], [1.5, 0.3, 1.5], [2.5, 0.6, 1.3], [3.7, 0.9, 2.5], [4.9, 1.1, 2.9]].map(at), r: [0.8, 0.95, 0.72, 0.55, 0.42, 0.05].map((v) => v * k), k: 0.3 }, { pts: [[-0.2, 0, 0], [-0.7, 0.2, 1.1], [-0.4, 0.3, 2.2]].map(at), r: [0.6, 0.42, 0.05].map((v) => v * k), k: 0.3 }, { pts: [[1.4, 0.3, 1.4], [1.7, 0.4, 2.4], [2.6, 0.6, 3.2]].map(at), r: [0.5, 0.36, 0.05].map((v) => v * k), k: 0.3 }], { h: 0.2, soft: 0.5, tris: 300, skin: on(`smoke${i + 1}`), m: 'smoke', top: 0.95, tip: 0.55, edge: 0.2, glow: 0.2 }); });
}
export default { build, J, EYES };

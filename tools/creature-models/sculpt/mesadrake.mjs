// Mesadrake (the last of the dune drakes): a landscape that walks. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a long, low, heavy drake on four sprawling legs; violet above, gold below, the two meeting in torn edges on the shoulders, thighs and
// face; three low red mesas on its back, broader than they are high, flat on top, their sides cracked into plates and running out in scree, each smaller than the last, the third where the tail begins; a broad, friendly toad
// of a head, violet round the eyes, a golden blaze up the forehead, two pricks of nostrils and a mouth from cheek to cheek; two short golden horns; white
// eyes with a violet iris; big golden paws with three ivory claws; creases across the back and the throat; a thick tail that swings to its left and curls
// round to lie on the ground; wisps of sand blown along the ground about its feet.
// The stance is the game's: facing -Y, all four feet planted, the tail at rest on the ground.
import { DEG, add, both, clamp, cone, dot, ell, field, mix, mul, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, sideOf, skinBy } from './lib/kit.mjs';
import { glassEye, openMouth } from './lib/kit2.mjs';
import { layEye, lids, on, skinPatch } from './burrowyrm.mjs';
import { nails } from './dunescale.mjs';
import { eyeFrame, headFrame } from './shiveruff.mjs';

const RAMPS = {
  violet: [[0, '#28123c'], [0.22, '#472468'], [0.42, '#643689'], [0.6, '#8048a8'], [0.8, '#9a64c4'], [1, '#c89cec']],
  gold: [[0, '#54280c'], [0.2, '#8c4a18'], [0.4, '#c07628'], [0.6, '#e8983a'], [0.78, '#fcae44'], [0.92, '#ffc468'], [1, '#ffe0a0']],
  mesa: [[0, '#3e140a'], [0.2, '#742610'], [0.4, '#a43e1a'], [0.6, '#cc5a26'], [0.78, '#e47636'], [0.9, '#f89654'], [1, '#ffb880']],
  bone: [[0, '#8e5a36'], [0.4, '#d49c66'], [0.75, '#fad09a'], [1, '#ffeac8']],
  eye: [[0, '#160a24'], [0.4, '#46226c'], [0.75, '#7c48b4'], [1, '#c494ee']],
  sand: [[0, '#c87848'], [0.4, '#eeaa62'], [0.75, '#ffcb7c'], [1, '#ffe4ae']],
  ink: [[0, '#140c12'], [0.6, '#3a1c18'], [1, '#6c3a1c']],
  white: [[0, '#c0acc4'], [0.6, '#f2eaf2'], [1, '#ffffff']],
  mouth: [[0, '#4a0c10'], [0.5, '#a02a22'], [1, '#e2604a']],
  tongue: [[0, '#b04038'], [0.6, '#f07864'], [1, '#ffa890']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const FEET = ['FL', 'FR', 'BL', 'BR'];
export const LEG = Object.fromEntries(FEET.map((n) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -0.9, FR: 0.9, BL: 0.9, BR: -0.9 }[n]; const q = n[0] === 'F' ? { hip: [8.2, -13.0, 15.6], knee: [13.6, -12.2 + d * 0.5, 10.2], ankle: [13.2, -16.0 + d, 3.2] } : { hip: [7.6, 9.4, 14.6], knee: [13.4, 6.4 + d * 0.5, 9.8], ankle: [12.8, 10.4 + d, 3.2] }; return [n, Object.fromEntries(Object.entries(q).map(([k, p]) => [k, [o * p[0], p[1], p[2]]]))]; }));
const TURN = { FL: 14, FR: -14, BL: 20, BR: -20 };
export const PIVOT = [0, -1.5, 15];
export const HEAD = { at: [0, -26.2, 17.4], pitch: 0, k: 2.5 };
const H = headFrame(HEAD);
const HF = (() => {
  const f = field([-5.2, -5.8, -5.0], [5.2, 5.2, 4.8], 0.125);
  f.add(ell([3.7, 3.5, 3.25], [0, 0.3, 0.2])); f.add(ell([3.45, 2.9, 2.0], [0, -1.1, -1.35]), 1.4); f.add(ell([2.3, 1.8, 1.35], [0, -2.9, -1.35]), 1.2);     // a broad, blunt toad of a face
  f.add(both(ell([1.5, 1.5, 0.95], [2.2, -1.5, 1.0])), 0.9); f.add(ell([2.7, 2.2, 0.9], [0, -1.4, -2.65]), 0.8);
  return f;
})();
const lipZ = (x, y) => -2.25 + 0.115 * x * x + 0.1 * Math.max(0, y + 3.6);
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [2.35, 0.0], { sink: 0, flat: 0.35, side: 0.95, tilt: 7 })]));
const ER = [2.7, 2.55];
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k * 0.95, 0.24, ER[1] / HEAD.k * 0.95], EYES[s].local.at, EYES[s].local.axes), 0.35);
export const JAW = { hinge: [0.2, -1.4], open: 17 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 2.75, yc: -1.5, yb: -0.8, dome: [0.42, 0.4], wall: 0.32 });
export const TAIL = [[0, 11.0, 15.6], [2.0, 20.0, 13.8], [7.0, 26.6, 11.2], [14.0, 28.6, 8.0], [19.2, 25.0, 4.6], [19.6, 19.0, 2.6], [16.4, 15.2, 1.5]]; const TR = [8.0, 6.3, 5.0, 3.8, 2.8, 1.9, 0.35];
export const TAIL_JOINTS = 4;
export const J = {
  body: [0, 1.0, 15.0], chest: [0, -9.0, 16.4], head: [0, -20.0, 16.6], jaw: H.p([0, ...JAW.hinge]), ear: { L: H.p([2.4, 0.6, 2.2]), R: H.p([-2.4, 0.6, 2.2]) },
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.94)), gust: [[-12, -25, 0.3], [19, -18, 0.3], [24, 0, 0.3]],
};
/** The three buttes: where, how high they stand, half width at the top and at the foot, lean of the foot along the back. */
export const MESAS = [{ at: [0, -8.4, 25.0], top: 33.0, r: 8.0, R: 13.0 }, { at: [0.4, 5.4, 23.6], top: 29.6, r: 4.7, R: 8.2 }, { at: [1.6, 14.8, 20.6], top: 25.8, r: 3.3, R: 6.0 }];

// ---- skin weights -----------------------------------------------------------------------------------------------------

const tailU = (p) => { let m = 1e9; let u = 0; for (let i = 0; i <= 30; i++) { const d = Math.hypot(...sub(p, spline(TAIL, i / 30))); if (d < m) { m = d; u = i / 30; } } return u; };
const tailW = (p) => chainW('tail', TAIL_JOINTS, 'body', tailU(p));
const trunk = skinBy([
  ['body', ell([9.4, 10, 8.4], [0, 4.0, 15.8])], ['chest', ell([9.2, 7.6, 9.2], [0, -12.4, 16.8])],
  ...FEET.flatMap((n) => [[`leg${n}`, cone(add(LEG[n].hip, mul(sub(LEG[n].knee, LEG[n].hip), 0.35)), LEG[n].knee, 4.0, 3.7)], [`shin${n}`, cone(LEG[n].knee, add(LEG[n].ankle, [0, 0, 1.6]), 3.6, 3.1)], [`foot${n}`, ell([3.7, 4.2, 2.1], add(LEG[n].ankle, [0, -0.8, -1.8]))]]),
], 3.4);
const bodyW = (p) => { const far = Math.hypot(...sub(p, spline(TAIL, tailU(p)))); const k = Math.max(ss(9.5, 14, p[1]) * ss(7, 4, Math.abs(p[0]) - 6), ss(12, 9, far - 1) * ss(12, 15, p[1])) * (tailU(p) > 0.02 ? 1 : 0); return k <= 0 ? trunk(p) : [...trunk(p).map(([j, w]) => [j, w * (1 - k)]), ...tailW(p).map(([j, w]) => [j, w * k])]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const hide = body(S); MESAS.forEach((m, i) => mesa(S, i, m, hide)); head(S); eyes(S); gusts(S);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

/** A torn edge: uneven teeth along `x`, 0 where two of them meet. */
const teeth = (x, w = 2.4, seed = 0) => { const q = x / w; const i = Math.floor(q); const r = q - i; const h = 0.55 + 0.45 * Math.sin(i * 12.9 + seed); const c = 0.5 + 0.2 * Math.sin(i * 7.3 + seed); return h * (r < c ? r / c : (1 - r) / (1 - c)); };
/** Creases across the back: how deep one runs at a place along the spine. */
const CREASE = [-19.6, 11.6];
const groove = (y, z) => CREASE.reduce((m, c) => Math.max(m, Math.exp(-(((y - c + 0.05 * (z - 20)) / 0.42) ** 2))), 0);
const SHANK = Object.fromEntries(['BL', 'BR'].map((n) => [n, [cone(LEG[n].knee, LEG[n].ankle, 3.6, 3.2), cone(LEG[n].ankle, add(LEG[n].ankle, [0, -5, -1.4]), 3.4, 2.4)]]));
/** Below 0 where the hide is violet. */
function violetOf(p) {
  const [x, y, z] = p; const a = Math.abs(x); const u = tailU(p); const T = spline(TAIL, u); const dt = Math.hypot(...sub(p, T)) - spline1(TR, u);
  // the tail curls round past the left hind foot: what is nearer the leg is leg
  const dl = Math.min(...['BL', 'BR'].map((n) => Math.min(SHANK[n][0].d(x, y, z), SHANK[n][1].d(x, y, z)))); const tail = ss(10.5, 16.5, y) * (dt < dl ? 1 : 0); const onTail = u > 0.93 ? 1 : (T[2] - 0.32 * spline1(TR, u) - z + 0.5 * teeth(u * 60, 3, 2)) * 0.9; if (tail >= 1) return onTail;
  const flank = 15.4 - z - 1.6 * teeth(y + 40, 4.2, 1.1);
  let best = flank;
  for (const n of FEET) {
    const q = LEG[n]; const s = Math.sign(q.hip[0]); if (x * s < 0) continue; const F = n[0] === 'F'; const reach = ss(7.0, 9.6, a) * ss(9.5, 7.5, Math.abs(y - q.knee[1] + 0.5)); if (reach <= 0) continue;
    const ang = Math.atan2(y - q.knee[1], a - 8.5) / DEG;   // round the limb: 0 outwards, 90 behind
    const line = (F ? 14.6 : 15.6) - 3.8 * teeth(ang + 180, 27, F ? 3 : 5); const cuff = line - z; const strip = Math.max((q.knee[1] + (F ? 2.2 : 2.4) - 0.32 * (z - 9) - y + 0.8 * teeth(z + 9, 3.4, 4)), (F ? 5.2 : 11.8) - z);
    best = mix(best, Math.min(cuff, strip), reach);
  }
  return mix(best * 0.8, onTail, tail);
}
function body(S) {
  const f = field([-20, -26, -0.4], [25.6, 36, 29.4], 0.31);
  f.add(ell([9.6, 8.8, 9.6], [0, -12.0, 17.2])); f.add(ell([10.6, 11.5, 9.0], [0, -0.8, 16.6]), 3); f.add(both(cone([7.4, -9.0, 17.6], [7.0, 6.6, 16.8], 4.4, 4.4)), 3.5); f.add(ell([8.8, 8.4, 8.2], [0, 8.6, 15.6]), 3); f.add(cone([0, -15, 18], [0, -23.5, 17.2], 8.0, 7.0), 2.5);
  for (let i = 0; i < 30; i++) f.add(cone(spline(TAIL, i / 30), spline(TAIL, (i + 1) / 30), spline1(TR, i / 30), spline1(TR, (i + 1) / 30)), i ? 0.4 : 2);
  for (const n of FEET) {
    const q = LEG[n]; const F = n[0] === 'F'; const s = Math.sign(q.hip[0]); const a = TURN[n] * DEG; const X = [Math.cos(a), Math.sin(a), 0]; const Y = [Math.sin(a), -Math.cos(a), 0]; const P = (x, y, z) => add([q.ankle[0], q.ankle[1], z], add(mul(X, x), mul(Y, y))); const B = [X, mul(Y, -1), [0, 0, 1]];
    f.add(ell(F ? [5.0, 5.4, 6.4] : [5.2, 6.4, 6.4], add(q.hip, [s * 1.2, 0, 0.4])), 4); f.add(cone(add(q.hip, [s * 2, 0, -0.6]), q.knee, 4.9, 4.2), 2.4); f.add(cone(q.knee, add(q.ankle, [0, 0, 0.6]), 4.1, 3.5), 1.0);
    f.add(ell([4.3, 4.7, 2.7], P(0, 0.4, 2.0), B), 1.2); for (const x of [-2.6, 0, 2.6]) f.add(ell([1.65, 2.0, 1.75], P(x, 4.1 - 0.16 * x * x, 1.5), B), 0.4);
  }
  f.warp([-12, -24, 8], [12, 16, 29], (x, y, z) => -0.26 * groove(y, z) * ss(9, 12, z));
  for (const u of [0.24, 0.38, 0.52, 0.66]) { const c = spline(TAIL, u); const t = unit(sub(spline(TAIL, u + 0.02), spline(TAIL, u - 0.02))); const r = spline1(TR, u) + 1; f.warp(sub(c, [r, r, r]), add(c, [r, r, r]), (x, y, z) => -0.36 * Math.exp(-((dot(sub([x, y, z], c), t) / 0.4) ** 2))); }
  f.sub(rbox([50, 50, 4], [2, 5, -4], 0.05), 0.25);
  const sh = (p, n, { cav, ridge }) => 0.58 + 0.17 * n[2] - 0.4 * cav + 0.2 * (ridge - 0.28);
  S.surface('hide', f, { tris: 5900, crease: 1.3, ao: 0.42, whole: true, colour: 0.7, error: 0.03, skin: bodyW, paint: (p, n, q) => {
    if (violetOf(p) < -0.7 || (tailU(p) > 0.93 && Math.hypot(...sub(p, TAIL[6])) < 3)) return { m: 'violet', s: 0.5 };
    // rings on the throat and the belly
    const ring = p[1] < -9 && p[2] < 14 ? 0.16 * ss(0.8, 1, Math.sin(p[1] * 1.35 - 0.02 * p[0] * p[0])) : 0;
    return { m: 'gold', s: sh(p, n, q) + 0.06 - ring - 0.2 * ss(13, 8.5, p[2]) * ss(10.5, 7.5, Math.abs(p[0])) - 0.06 * ss(4.6, 1, p[2]) };
  } });
  skinPatch(S, 'mantle', f, [-19.8, -25.8, 0.4], [25.4, 35.8, 29.2], violetOf, { h: 0.31, by: 0.2, tris: 6000, skin: bodyW, crease: 1.2, ao: 0.4, paint: (p, n, q) => ({ m: 'violet', s: sh(p, n, q) - 0.02 - 0.3 * ss(0.3, 0.9, groove(p[1], p[2])) * ss(10, 13, p[2]) * (p[1] < 13 ? 1 : 0) }) });
  for (const n of FEET) nails(S, n, LEG[n].ankle, TURN[n], [[-2.75, 4.6, 3.2, 1.12], [0, 5.6, 3.5, 1.2], [2.75, 4.6, 3.2, 1.12]], { skin: on(`foot${n}`), z: 1.35, hook: 0.3 });
  return f;
}

/**
 * A butte, low and broad: a flat worn top with a lighter rim, a cliff in uneven flat faces cracked into plates, two ledges at a height of their own on every face, and a slope of
 * scree that runs out thin over the hide `hide` it stands on. `r` half its width on top, `R` at the foot.
 */
function mesa(S, i, { at, top, r, R }, hide) {
  const h = top - at[2]; const K = r / 8; const sy = 0.95; const C = [[-34, 1.0], [6, 1.08], [58, 0.95], [84, 1.1], [131, 1.0], [172, 1.07], [197, 0.98], [243, 1.05], [274, 1.0], [307, 1.09]].filter((_, k) => i === 0 || k % (i === 1 ? 4 : 3) !== 2).map(([a, k]) => [a + i * 41, k]);
  const N = C.map(([a]) => [Math.sin(a * DEG), -Math.cos(a * DEG)]); const f = field([at[0] - R - 1, at[1] - R - 1, at[2] - 9], [at[0] + R + 1, at[1] + R + 1, top + 0.8], 0.13 + 0.11 * K);
  /** How far outside the cliff faces a point lies at half width `w`, which face it is on, and how near the crack to the next one. */
  const wall = (x, y, w) => { let a = -99; let b = -99; let k = 0; const px = x - at[0]; const py = (y - at[1]) / sy; N.forEach(([nx, ny], j) => { const d = px * nx + py * ny - w * C[j][1] * 0.95; if (d > a) { b = a; a = d; k = j; } else if (d > b) b = d; }); return { d: a, k, gap: a - b }; };
  const steps = (k) => [0.27 + 0.08 * Math.sin(k * 2.3 + i), 0.62 + 0.09 * Math.sin(k * 3.7 + 1 + i)];
  const half = (v, k) => { const [a, b] = steps(k); return r * (1 + 0.05 * v + 0.085 * ss(a - 0.03, a + 0.03, v) + 0.12 * ss(b - 0.03, b + 0.03, v)) + (R - r) * 0.32 * ss(0.6, 1.1, v); };
  const cliff = (x, y, z) => { const v = (top - z) / h; const k = wall(x, y, r).k; const q = wall(x, y, half(v, k)); return { v, ...q, k }; };
  // plates: every face is split again by an upright crack that shifts from storey to storey
  const plate = (x, y, z, q) => { const [a, b] = steps(q.k); const storey = q.v < a ? 0 : q.v < b ? 1 : 2; const [nx, ny] = N[q.k]; const along = (x - at[0]) * -ny + (y - at[1]) * nx; const c = r * 0.34 * Math.sin(q.k * 5.1 + storey * 2.6 + i); return { storey, split: Math.abs(along - c) }; };
  const rho = (x, y) => Math.hypot(x - at[0], (y - at[1]) / sy); const foot = (x, y) => R * (0.9 + 0.1 * Math.sin(Math.atan2(x - at[0], y - at[1]) * 3 + i * 2) + 0.05 * Math.sin(Math.atan2(x - at[0], y - at[1]) * 7 + i));
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const q = cliff(x, y, z); const pl = plate(x, y, z, q); const w = 0.45 * K ** 0.5; return Math.max((q.d + 0.34 * K ** 0.5 * ss(1.3 * w, 0, q.gap) + 0.2 * K ** 0.5 * ss(w, 0, pl.split) * ss(0.05, 0.12, q.v)) * 0.8, z - top + 0.12 * K * (1 + Math.sin(x * 0.8 + i) * Math.sin(y * 0.7)), at[2] - 6 - z); } });
  // the scree: thick against the cliff, nothing at its edge, so the butte grows out of the back
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const q = rho(x, y); const t = clamp((q - r * 0.9) / (foot(x, y) - r * 0.9)); return Math.max(hide.at(x, y, z) - 2.3 * K ** 0.6 * (1 - t) ** 1.5 + 0.12 * t, (q - foot(x, y)) * 0.6, z - at[2] - 0.45 * h); } }, 1.5 * K);
  const skin = i === 2 ? (p) => tailW([p[0], p[1], 14]) : i === 1 ? (p) => bodyW([p[0] * 0.4, Math.min(p[1], 11), 22]) : (p) => { const k = ss(-3, -13, p[1]); return [['chest', 0.2 + 0.5 * k], ['body', 0.8 - 0.5 * k]]; };
  S.surface(`mesa ${i}`, f, { tris: [2900, 1600, 1200][i], crease: 0.8, ao: 0.3, whole: true, colour: 1.1, error: 0.03, keep: (p) => hide.at(...p) > 0.02, skin, paint: (p, n, { cav, ridge }) => {
    const q = cliff(...p); const pl = plate(...p, q); const w = 0.45 * K ** 0.5;
    if (n[2] > 0.72 && q.v < 0.12) return { m: 'mesa', s: 0.74 + 0.03 * Math.sin(p[0] * 1.3 + p[1]) + 0.14 * ss(-1.1 * K, -0.2, q.d) };
    if (q.v > 0.78 || q.d > 0.6) return { m: 'mesa', s: 0.58 + 0.2 * n[2] - 0.3 * cav - 0.08 * n[0] + 0.05 * Math.sin(p[0] * 1.9 + p[2] * 2.3) * Math.sin(p[1] * 1.7) - 0.16 * ss(0.7, 1.1, rho(p[0], p[1]) / foot(p[0], p[1])) };
    const face = 0.08 * Math.sin(q.k * 4.7 + pl.storey * 2.9 + i) + 0.05 * Math.sin((p[0] + p[1]) * 0.2 + pl.storey * 3);
    return { m: 'mesa', s: 0.64 + face + 0.03 * Math.sin(q.v * 23 + q.k) - 0.2 * ss(w, 0.04, q.gap) - 0.17 * ss(0.7 * w, 0.03, pl.split) * ss(0.05, 0.12, q.v) - 0.35 * cav + 0.25 * (ridge - 0.3) + 0.26 * Math.max(0, n[2]) + 0.2 * ss(0.1, 0.03, q.v) - 0.08 * n[0] - 0.07 * n[1] };
  } });
}

/** Below 0 where the head is violet: round the eyes and over the skull; the blaze, the muzzle and the throat stay gold. */
function hoodOf(p) {
  const [x, y, z] = p; const a = Math.abs(x); const w = spline1([0.95, 0.85, 1.0, 1.75, 1.55, 1.2], clamp((z + 1.2) / 4.4)) + 0.14 + 0.28 * teeth(z + 9, 0.8, x > 0 ? 1 : 3); const top = 2.75 - 0.75 * teeth(x + 9, 0.85, 2) - 0.0 * y; const blaze = Math.max(a - w, (z - top) * 0.8, y - 0.4);
  const cheek = z + 1.12 - 0.4 * ss(1.4, 2.6, a) * ss(3.4, 2.4, a) * 0 + 0.35 * ss(2.6, 3.4, a) - 0.32 * teeth(y + 9, 1.1, 5) * ss(-1.6, 0, y); return -Math.min(blaze, cheek);
}
function head(S) {
  const F0 = MOUTH.F0; const sh = (p, n, { cav, ridge }) => 0.62 + 0.16 * n[2] - 0.55 * cav + 0.2 * (ridge - 0.28) - 0.06 * n[0];
  S.surface('head', HF, { place: H, tris: 4400, crease: 0.8, ao: 0.3, colour: 1.1, error: 0.02, whole: true, skin: (p) => MOUTH.weights(H.back(p)), paint: (p, n, q) => { const inn = MOUTH.inside(p, 0.6); if (inn) return inn; if (hoodOf(p) < -0.3) return { m: 'violet', s: 0.45 }; return { m: 'gold', s: sh(p, n, q) + 0.04 - 0.22 * ss(-2.1, -3.4, p[2]) }; } });
  skinPatch(S, 'hood', F0, [-4.9, -5.4, -3.0], [4.9, 4.9, 4.4], hoodOf, { h: 0.115, by: 0.075, tris: 2500, place: H, skin: on('head'), crease: 0.8, paint: (p, n, q) => ({ m: 'violet', s: sh(p, n, q) - 0.04 + 0.1 * ss(1.1, 0.8, Math.hypot((Math.abs(p[0]) - 2.35) / 1.3, p[2] / 1.2)) }) });
  MOUTH.seam(S, H, { reach: 2.7, lip: lipZ, w: 0.085, m: 'ink', s: 0.4, y: -4.4 });
  for (const o of [1, -1]) decal(S, `nostril ${o}`, F0, { pts: [[0.42, -0.98], [0.62, -1.12], [0.72, -1.3]].map(([x, z]) => MOUTH.front(x * o, z)), w: (t) => 0.13 * Math.sin(Math.PI * mix(0.12, 0.9, t)) ** 0.7, seg: 6, m: 'ink', s: 0.3, lift: 0.03, ao: 0, place: H, skin: on('head') });
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -2.7, -2.5], tongueR: [1.35, 1.4, 0.2], teeth: [['fang', 1.75, -3.35, 0.36, 1, 0.42], ['tooth', 1.2, -3.75, 0.32, 0, 0.38]], lip: lipZ });
  for (const s of SIDES) { const o = sideOf(s); const X = (l) => l.map((p) => H.p([p[0] * o, p[1], p[2]])); S.sweep(`horn ${s}`, { pts: X([[2.2, 0.4, 1.9], [2.65, 0.45, 3.1], [2.95, 0.3, 4.1], [2.95, 0.0, 4.9]]), seg: 9, sides: 10, up: [0, -1, 0.2], whole: true, caps: false, ao: 0.3, width: (t) => 2.0 * (1 - 0.25 * t) * (1 - ss(0.3, 1, t) ** 1.5 * 0.96), bump: (t) => 0.05 * Math.sin(t * 26) * (1 - t), paint: ({ t, side, n }) => ({ m: 'gold', s: 0.52 + 0.24 * ss(0.1, 0.8, t) - 0.08 * side * o + 0.06 * n[2] }), skin: on(`ear${s}`) }); }
}
function eyes(S) {
  const lid = (x) => 0.72 * ER[1] + 0.14 * x;
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const [rx, rz] = ER;
    layEye(S, E, MOUTH.F0, H, HEAD.k, () => glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.45, k: 0.9, lid, joint: `eye${s}`, layers: [
      { at: [0, -0.1], r: [rx * 0.92, rz * 0.92], m: 'white', s: (x, z) => 0.95 - 0.4 * ss(0.3, 1.3, z), rings: 4 }, { at: [-0.5 * o, -0.1], r: [1.45, 1.75], m: 'eye', s: (x, z) => mix(0.3, 0.86, ss(0.8, -1.7, z)), rings: 4 }, { at: [-0.5 * o, 0.05], r: [0.72, 0.95], m: 'eye', s: 0.03 },
      { at: [-0.95, 0.55], r: [0.52, 0.5], m: 'white', s: 1, glow: 0.3 }, { at: [0.15, -0.95], r: [0.26, 0.28], m: 'white', s: 1, glow: 0.2 },
    ] }), { lens: [...ER, 0.45] });
    lids(S, s, E, ER, 0.38, 'ink', { tone: 0 });
    const pts = [[-0.96, 0.3], [-0.5, 0.7], [0.1, 0.92], [0.7, 0.86], [1.08, 0.5]].map(([x, z]) => E.on(x * o * rx, z * rz, 0.05)); S.sweep(`lid ${s}`, { pts, seg: 12, sides: 6, up: mul(E.axes[1], -1), width: (t) => 0.12 + 0.24 * Math.sin(Math.PI * clamp(t * 0.85 + 0.1)), thick: 0.2, ao: 0, whole: true, paint: () => ({ m: 'ink', s: 0.12 }), skin: on(`eye${s}`) });
  }
}

/** Sand blown along the ground: flat streaks that curl round the feet, thick in the middle, each on its own joint. */
function gusts(S) {
  const G = [[0, [[-16.6, -18.6, 1.6], [-18.6, -22.6, 0.9], [-16.8, -26.4, 0.5], [-12.6, -27.6, 0.4]], 1.0], [0, [[-7.6, -29.6, 0.5], [-3.6, -30.8, 0.5], [0.8, -30.2, 0.4]], 0.7], [1, [[14.6, -23.4, 0.4], [19.2, -21.8, 0.6], [22.0, -17.2, 1.0], [21.4, -11.8, 1.8]], 1.3], [2, [[21.8, -4.8, 0.5], [25.0, -0.4, 0.8], [26.0, 5.0, 1.4]], 1.0]];
  for (const [i, [j, pts, w]] of G.entries()) for (const k of [0, 1]) S.sweep(`gust ${i}${k}`, { pts: pts.map((p, q) => add(p, k ? [Math.sign(p[0] || 1) * (1.0 + 0.5 * q) * 0.8, 0.8 - q * 0.9, -0.1] : [0, 0, 0])), seg: 9, sides: 6, up: [0.1, 0, 1], whole: true, occludes: false, caps: false, ao: 0, round: 0.6, width: (t) => (k ? 0.45 : 1) * w * Math.sin(Math.PI * mix(0.04, 0.97, t)) ** 0.9 + 0.02, thick: (t) => 0.3 * w * Math.sin(Math.PI * mix(0.04, 0.97, t)) + 0.02, paint: ({ t, side }) => ({ m: 'sand', s: 0.78 - 0.5 * Math.abs(2 * t - 1) ** 3 - 0.2 * Math.max(0, side) }), skin: on(`gust${j}`) });
}

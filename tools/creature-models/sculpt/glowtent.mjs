// Glowtent (Poison, the little one of Toxiveil's line): a round young jellyfish. Sculpted, not a scad.
//
// From the sprite: a high, smooth lavender bell, darker along its rolled rim, wet lights on its right shoulder; a spot of pink light in three rings high on
// the front, and another on the back; two big round black eyes low down and wide apart, a pink moon in the bottom of each and one white glint; under it a dozen
// soft tubes with blunt ends, violet, hot pink and pale lilac by turns, hanging in lazy S's; egg-shaped drops of violet and pink adrift about it.
// The art shows no mouth: a small one appears only when it cheers or yelps. The stance is the game's: facing -Y, afloat a hand above the ground.
import { DEG, across, add, cone, cross, ell, field, lerp3, mix, mul, placeAt, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, mesh, settleOn, sideOf, snap } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';

const RAMPS = {
  bell: [[0, '#4a2468'], [0.25, '#80489c'], [0.5, '#ae6cc6'], [0.72, '#d290e4'], [0.88, '#e4aef6'], [1, '#f8d8ff']],
  under: [[0, '#2c1a50'], [0.5, '#5e3c8c'], [1, '#9a6cc4']],
  violet: [[0, '#4a246c'], [0.3, '#8448a4'], [0.6, '#b46ccc'], [0.85, '#d696ec'], [1, '#eec4ff']],
  pink: [[0, '#6c2458'], [0.3, '#b44c8c'], [0.6, '#ec74b8'], [0.85, '#ff9cd4'], [1, '#ffc8e6']],
  lilac: [[0, '#6c3c78'], [0.3, '#a868ac'], [0.6, '#dc98d8'], [0.85, '#f2bcee'], [1, '#ffe0fa']],
  spot: [[0, '#e43c90'], [0.35, '#fc64b0'], [0.65, '#ff90c8'], [1, '#ffb6da']],
  ink: [[0, '#0a0610'], [0.6, '#22142c'], [1, '#4a3458']],
  eye: [[0, '#3a1c40'], [0.5, '#a85a8c'], [1, '#ffb4d2']],
  white: [[0, '#a090c0'], [1, '#ffffff']],
  mouth: [[0, '#3c1030'], [0.5, '#a03868'], [1, '#ff98b8']],
};

// ---- what Toxiveil borrows ----------------------------------------------------------------------------------------------

/** A dome: an ellipsoid whose upper half is `up` high and whose lower half is `down` deep. */
export const dome = (c, rx, ry, up, down) => {
  const a = ell([rx, ry, up], c); const b = ell([rx, ry, down], c);
  return { d: (x, y, z) => (z >= c[2] ? a : b).d(x, y, z), lo: [c[0] - rx, c[1] - ry, c[2] - down], hi: [c[0] + rx, c[1] + ry, c[2] + up] };
};
/**
 * Rings of colour with clean edges, laid on a field's skin: `bands` = [[outer radius 0..1, ramp, shade, glow], …] from the middle out, `r` = [across, up],
 * `shape(angle)` the outline. Each band keeps its own vertices, so a colour ends on a line.
 */
export function disk(S, name, f, { at, up = [0, 0, 1], r: [rx, rz], bands, shape = () => 1, n = 28, lift = 0.06, skin, ao = 0.15, rows = 2 }) {
  const on = settleOn(f); const c = on(at); const U = across(up, c.n); const V = cross(U, c.n); const v = []; const T = []; let r0 = 0;
  for (const [r1, m, s, glow = 0] of bands) {
    const o = v.length;
    for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2; const q = mix(r0, r1, i / rows) * shape(a); const p = on(add(c.p, add(mul(V, Math.cos(a) * q * rx), mul(U, Math.sin(a) * q * rz))));
      const w = add(p.p, mul(p.n, lift)); v.push({ p: w, n: p.n, m, s: typeof s === 'function' ? s(i / rows, a) : s, glow, ao, skin: skin(w) });
      if (i < rows) { const k = (j + 1) % n; T.push(o + i * n + j, o + (i + 1) * n + j, o + (i + 1) * n + k, o + i * n + j, o + (i + 1) * n + k, o + i * n + k); }
    }
    r0 = r1;
  }
  for (let t = 0; t < T.length; t += 3) { const [a, b, d] = [v[T[t]], v[T[t + 1]], v[T[t + 2]]]; const g = cross(sub(b.p, a.p), sub(d.p, a.p)); if (g[0] * a.n[0] + g[1] * a.n[1] + g[2] * a.n[2] < 0) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]]; }
  mesh(S, name, v, T, { ghost: true });
}
/** A drawn line (a lash, a smile) on its own joint. */
export const line = (S, name, joint, pts, w, m = 'ink', s = 0.2) => S.sweep(name, { pts, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s }), skin: () => [[joint, 1]] });
/** Hanging arms in a ring: each { a: its angle, pts, w: radius along it }. Every one has LINKS joints `ten<i>_1…`. */
export const LINKS = 3;
export const tenJoints = (T) => T.map((q) => Array.from({ length: LINKS }, (_, k) => spline(q.pts, (k / LINKS) * 0.94)));
export const tenW = (i, t) => chainW(`ten${i}_`, LINKS, 'body', t, 0.94);
/** A soft tube with a round end: its width there, and rings enough to round it. */
export const roundEnd = (t, k = 0.95) => (t < k ? 1 : Math.sqrt(Math.max(0, 1 - ((t - k) / (1 - k)) ** 2)) + 0.01);
export const endRings = (u, k = 0.95) => (u < 0.76 ? (u / 0.76) * k : k + (1 - k) * Math.sin(((u - 0.76) / 0.24) * Math.PI * 0.5));
/** A drop adrift. */
export function drop(S, name, { at, r, m, s = 0.7, joint, tail = 0.1, glow = 0, lit = null }) {
  const g = field([-1.6, -1.6, -1.8], [1.6, 1.6, 2.6], 0.17); g.add(ell([1, 1, 1.05], [0, 0, 0])); g.add(cone([0, 0, 0.3], [0, 0, 1 + tail], 0.8, 0.22), 0.5);
  S.surface(name, g, { tris: 120, ao: 0, occludes: false, place: placeAt(at, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], r), skin: () => [[joint, 1]], paint: (p, n) => ({ m: lit && p[2] < -0.05 ? lit : m, s: s + 0.22 * n[2] - 0.14 * n[0], glow }) });
}

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const GROUND = -3.0;
export const C = [0, 0, 26.4]; const BELL = dome(C, 12.8, 12.2, 13.4, 7.4);
const skin = skinOf([[BELL, 0]]);
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeOn(skin.front(sideOf(s) * 5.6, 26.2, -0.4), sideOf(s), 0, 0.75)]));
/** Ten in a ring, four longer ones within. */
export const TEN = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 + 0.31; const o = [Math.cos(a), Math.sin(a) * 0.95, 0]; const t = [-o[1], o[0], 0]; const w = i % 2 ? 1 : -1; const low = [0.6, 4.2, 1.6, 3.4, 0.2, 4.6, 1.2, 2.8, 0.8, 3.8][i];
  const at = (r, z, k) => add(add(mul(o, r), mul(t, k * w)), [0, 0, z]);
  return { a, pts: [at(7.2, 21.0, 0), at(8.9, 16.6, 0.9), at(10.1, 11.8, 2.1), at(8.5, mix(low, 11.8, 0.42), 0.2), at(9.0, low, -1.7)], w: [1.25, 1.2, 1.12, 1.05, 1.1], m: ['violet', 'pink', 'lilac'][[0, 1, 2, 0, 1, 2, 1, 0, 2, 1][i]] };
});
export const J = {
  body: [0, 0, 25], rim: [0, 0, 21.5], eye: { L: EYES.L.at, R: EYES.R.at }, mouth: skin.front(0, 24.0).p, core: [0, -7.6, 32.4], drops: [[0, 0, 18], [0, 0, 18]], ten: tenJoints(TEN),
};
/** The rim swells and shrinks as it swims; the crown stays. */
export const bellW = (p) => { const k = ss(31.5, 25.4, p[2]); return [['body', 1 - k], ['rim', k]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(9);
  const f = bell(S); face(S, f); tentacles(S); drops(S, R);
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.003 });
}

function bell(S) {
  const f = field([-14.2, -13.6, 17.6], [14.2, 13.6, 41], 0.27); f.add(BELL);
  f.warp([-14, -14, 18], [14, 14, 25], (x, y, z) => 0.16 * Math.cos(10 * Math.atan2(y, x)) * ss(25, 20.5, z));
  f.sub(ell([10.0, 9.5, 5.2], [0, 0, 18.4]), 1.4);
  S.surface('bell', f, {
    tris: 3800, crease: 1.6, ao: 0.35, whole: true, colour: 1.2, skin: bellW,
    paint: (p, n, { cav }) => {
      const r = Math.hypot(p[0], p[1]);
      if (p[2] < 23.6 && r < 10.6 && n[0] * p[0] + n[1] * p[1] < 0) return { m: 'under', s: 0.62 - 0.4 * ss(20, 23, p[2]) };
      return { m: 'bell', s: 0.76 - 0.26 * ss(24.4, 19.6, p[2]) + 0.12 * ss(31, 39, p[2]) - 0.08 * ss(0, 1, n[0]) - 0.3 * cav };
    },
  });
  // the light in it: three rings, not quite round
  const spot = (name, at, r, joint) => disk(S, name, f, { at, r, shape: (a) => 0.97 - 0.035 * Math.cos(4 * a) + 0.012 * Math.sin(3 * a), n: 32, skin: () => [[joint, 1]], bands: [[0.52, 'spot', 0.98, 0.26], [0.76, 'spot', 0.62, 0.24], [1, 'spot', 0.3, 0.22]] });
  spot('spot', [0, -9.6, 34.6], [7.2, 5.0], 'core'); spot('back spot', [0, 9.4, 34.6], [6.4, 4.7], 'body');
  // wet lights on its shoulder
  for (const [i, [x, y, z, a, b, turn]] of [[-8.4, -5.6, 34.6, 2.3, 0.72, 0.75], [-5.0, -5.2, 38.0, 1.0, 0.6, 0.35], [-10.9, -5.6, 30.4, 0.95, 0.6, 1.3], [8.6, 7.0, 34.0, 2.0, 0.62, 0.8], [5.4, 6.8, 37.0, 0.9, 0.52, 0.4]].entries()) disk(S, `wet ${i}`, f, { at: [x, y, z], up: unit([Math.cos(turn) * (y > 0 ? -1 : 1), 0, Math.sin(turn)]), r: [b, a], n: 12, rows: 1, lift: 0.05, skin: bellW, bands: [[1, 'bell', 1, 0.12]] });
  return f;
}

function face(S, f) {
  const look = !!process.env.LOOK;
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const place = placeAt(E.at, E.axes);
    glassEye(S, `eye ${s}`, E, o, { r: [2.35, 2.5], depth: 0.95, joint: `eye${s}`, k: 0.94, layers: [
      { at: [0, -0.1], r: [2.05, 2.2], m: 'ink', s: 0.55 },
      { at: [0, -0.62], r: [1.75, 1.62], m: 'eye', s: (x, z) => 0.45 + 0.55 * ss(-0.6, -2.0, z), glow: 0.1 },
      { at: [0, 0.32], r: [1.78, 1.72], m: 'ink', s: 0.06 },
      { at: [-0.62, 0.92], r: [0.68, 0.74], m: 'white', s: 1, glow: 0.35 },
      { at: [0.75, -0.25], r: [0.3, 0.32], m: 'white', s: 1, glow: 0.2 },
    ] });
    if (look) continue;
    const at = (x, z) => snap(f, place.p([x * o, -0.6, z]), 0.12);
    line(S, `shut ${s}`, `shut${s}`, [[-1.7, -0.35], [-0.8, -0.8], [0.3, -0.9], [1.9, -0.65]].map(([x, z]) => at(x, z)), 0.34);
    line(S, `happy ${s}`, `happy${s}`, [[-1.7, -0.7], [-0.9, 0.35], [0, 0.75], [0.9, 0.35], [1.7, -0.7]].map(([x, z]) => at(x, z)), 0.36);
  }
  if (look) return;
  const m = J.mouth; const g = field([-1.7, m[1] - 1.1, 21.6], [1.7, m[1] + 1.2, 25.2], 0.11); g.add(ell([1.15, 0.5, 1.15], [0, m[1] + 0.05, 23.6])); g.sub(cone([-3, m[1], 25.3], [3, m[1], 25.3], 1.1, 1.1), 0.2);
  S.surface('mouth', g, { tris: 220, ao: 0, occludes: false, colour: 2, skin: () => [['mouth', 1]], paint: (p) => { const x = p[0] / 1.15; const z = (p[2] - 23.6) / 1.15; return Math.hypot(x, z) > 0.86 || z > 0.42 ? { m: 'ink', s: 0.3 } : { m: 'mouth', s: Math.hypot(x / 0.65, (z + 0.55) / 0.45) < 1 ? 0.95 : 0.3 }; } });
}

function tentacles(S) {
  const tube = (name, pts, w, m, sk, tone = 0) => S.sweep(name, { pts, seg: 17, sides: 9, up: [0, -1, 0.1], ao: 0.45, whole: true, ease: endRings, width: (t) => spline1(w, t) * roundEnd(t), paint: ({ t, n }) => ({ m, s: 0.5 + 0.3 * ss(0.05, 0.5, t) + 0.1 * t - 0.14 * n[0] - 0.1 * ss(0, 1, n[1]) + tone }), skin: sk });
  TEN.forEach((q, i) => tube(`ten ${i}`, q.pts, q.w, q.m, (p, { t }) => tenW(i, t)));
  // the inner ones swing with the nearest of the ring
  for (const [k, [i, r, low, m]] of [[7, 3.6, -1.8, 'lilac'], [1, 3.8, 2.4, 'violet'], [4, 3.6, -0.4, 'violet'], [9, 3.2, 0.8, 'pink'], [6, 3.0, 3.2, 'violet']].entries()) { const a = TEN[i].a; const o = [Math.cos(a), Math.sin(a), 0]; const t = [-o[1], o[0], 0]; const sw = k % 2 ? 1 : -1; tube(`inner ${k}`, [[r, 21.6, 0], [r * 1.05, 16, 0.6], [r * 1.2, 10, -0.9], [r * 1.15, 5, 0.8], [r * 1.4, low, 0.2]].map(([d, z, w]) => add(add(mul(o, d), mul(t, w * sw)), [0, 0, z])), [1.2, 1.15, 1.08, 1.0, 1.05], m, (p, { t: u }) => tenW(i, u), -0.06); }
}

function drops(S, R) {
  const L = [[-14.8, -3, 23.4, 1.15, 'violet', 'violet'], [-13.0, -4, 18.6, 1.1, 'lilac', 'pink'], [15.2, -2, 24.2, 1.1, 'violet', 'violet'], [13.4, -4, 19.4, 1.15, 'pink', 'lilac'], [-9.8, -7, 5.4, 0.8, 'violet', 'pink'], [11.8, -5, 6.4, 0.8, 'lilac', 'pink'], [12.6, 6, 14.6, 0.9, 'pink', 'pink'], [-13.4, 6, 12.4, 0.85, 'violet', 'lilac']];
  L.forEach(([x, y, z, r, m, lit], i) => drop(S, `drop ${i}`, { at: [x, y, z], r, m, lit, s: 0.72 + 0.05 * R(), joint: `drops${(i % 2) + 1}`, glow: 0.12 }));
}

export { lerp3, DEG };
export default { build, J };

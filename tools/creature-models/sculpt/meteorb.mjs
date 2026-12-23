// Meteorb (Rock / Psychic, first of its line): a little meteor that looks back at you. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a ball of dark grey rock, a bit lumpy, broken into great plates; between them seams of light, aqua, wide where three meet; craters of all sizes, a dark
// dish in a paler rim; the rims on top and on its right still hot from the fall, orange; two tall aqua eyes with a white glint in deep dark sockets, one on either
// side of a seam (here on one great plate, so nothing runs across the face); six pebbles with hot crests hanging round it. The back: one huge plate with four craters, others round it.
// The stance is the game's: the eyes to -Y, afloat.
//
// The seams are not paint: the plates are cut out of one shell and a ball of light shows between them. Craterhulk is built with the same rock (`moonrock`).
import { across, add, cone, cross, dot, ell, field, len, mix, mul, rng, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { on } from './darkone.mjs';
import { SIDES, cell, sideOf, snap } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';

export const RAMPS = {
  rock: [[0, '#0e0d10'], [0.16, '#211f23'], [0.32, '#37343a'], [0.48, '#514d53'], [0.64, '#6e6969'], [0.8, '#8e8783'], [1, '#bcb3aa']],
  ember: [[0, '#4c4446'], [0.25, '#7c4a3c'], [0.5, '#c86238'], [0.75, '#ff8a50'], [1, '#ffc08a']],
  aqua: [[0, '#0e4a44'], [0.3, '#1f9a84'], [0.6, '#48e0ba'], [0.85, '#86fcdc'], [1, '#dcfff4']],
  ink: [[0, '#0a1018'], [0.6, '#1a2430'], [1, '#3a4654']],
  white: [[0, '#c8f0e8'], [1, '#ffffff']],
};
const LIGHT = unit([-0.45, -0.5, 0.75]); const LIGHTB = unit([0.4, 0.6, 0.7]);
const h3 = (p, n) => { const s = Math.sin(p[0] * 12.99 + p[1] * 78.23 + p[2] * 37.7 + n) * 43758.5; return s - Math.floor(s); };
/** Soft lumps, for a skin that is not quite smooth: -1..1. */
export const lumps = (p, c = 1) => (Math.sin(p[0] / c + 1.7 * Math.sin(p[1] / c * 0.7)) + Math.sin(p[1] / c * 1.1 + 1.3 * Math.sin(p[2] / c * 0.8 + 2)) + Math.sin(p[2] / c * 0.9 + 1.5 * Math.sin(p[0] / c * 0.6 + 4))) / 3;

/** Craters on a skin: `list` of [point on it, radius, depth]. push(p) how far the skin moves out, dish(p) 0..1 how deep in one, rim(p) 0..1 on its lip. */
export const craters = (list) => {
  const near = (p) => { let m = 9; let c = null; for (const q of list) { const a = len(sub(p, q[0])) / q[1]; if (a < m) { m = a; c = q; } } return [m, c]; };
  return { push: (p) => { const [a, c] = near(p); if (a > 1.6) return 0; return (a < 1 ? -c[2] * (1 - a ** 2.4) : 0) + 0.3 * Math.min(1, c[1] / 2) * Math.exp(-(((a - 1.08) * c[1] / 0.5) ** 2)); }, dish: (p) => ss(1.02, 0.72, near(p)[0]), rim: (p) => { const [a, c] = near(p); return a > 1.8 ? 0 : Math.exp(-(((a - 1.1) * c[1] / 0.42) ** 2)); } };
};
/**
 * A skin of the art's rock: worn lumps, craters, light from above, `chip` 0..1 how far it breaks into flat flakes of size `c`, and heat: `hot(p, n)` 0..1 turns it to ember. `mine(p, n, info)` may answer for a point itself.
 */
export function moonrock(S, name, f, { pits = [], hot = null, tone = 0, grain = 0.12, chip = 0, c = 3, seed = 1, mine = () => null, lit = (n) => n, ...o }) {
  const C = craters(pits); const shard = (p) => cell(p, c, seed); const flake = (p) => { const q = shard(p); return chip * (0.55 * (q.tone - 0.5) - 0.3 * ss(0.4, 0, q.gap)); }; f.warp(f.lo, f.hi, (x, y, z, d) => (Math.abs(d) > 1.6 ? 0 : grain * lumps([x, y, z], 1.5) + C.push([x, y, z]) + (chip ? flake([x, y, z]) : 0)));
  return S.surface(name, f, { crease: 0.9, ao: 0.4, colour: 1.1, error: 0.03, whole: true, ...o, paint: (p, n, i) => {
    const own = mine(p, n, i); if (own) return own; const m = lit(n); const l = Math.max(dot(m, LIGHT), 0.85 * dot(m, LIGHTB)); const dish = C.dish(p); const s = 0.46 + tone + 0.24 * l + 0.05 * lumps(p, 2.2) + 0.03 * (h3(p.map((v) => Math.round(v * 1.4)), 3) - 0.5) - 0.5 * i.cav * (1 - dish) - 0.26 * dish + 0.2 * C.rim(p) + 0.24 * (i.ridge - 0.28) + (chip ? chip * (0.26 * (shard(p).tone - 0.5) - 0.2 * ss(0.34, 0.04, shard(p).gap)) * (1 - 0.6 * dish) : 0);
    const q = hot ? hot(p, n, i) * (1 - 0.8 * dish) : 0; return q > 0.04 ? { m: 'ember', s: mix(0.06, 0.8, q) + 0.1 * l, glow: 0.22 * ss(0.5, 1, q) } : { m: 'rock', s };
  } });
}

// ---- Meteorb ------------------------------------------------------------------------------------------------------------

export const C = [0, 0, 21.2]; const R = 15.0;
/**
 * The plates: [the way to its middle, how much bigger than its share it is, how far it bulges]. One great plate holds the face, one the back, twelve small ones lie between.
 * The numbers come out of a search: the seams meet three at a time everywhere, and no two such places are closer than 6 units, or they would read as a cross.
 */
const PLATES = [
  [[0, -1, 0], 5.2, 1.2], [[0, 1, 0], 5.0, 1.0], [[-0.433, -0.052, 0.9], 1.74, 2.0], [[0.626, 0.255, 0.737], 1.97, 0.7], [[0.974, -0.135, -0.182], -0.07, 1.6], [[0.474, 0.325, -0.819], 1.45, 0.6], [[-0.013, -0.096, -0.995], 0.35, 1.5],
  [[-0.723, -0.025, -0.691], 0.68, 0.8], [[-1, -0.002, 0.014], 1.22, 2.1], [[-0.722, 0.327, 0.61], 0.37, 0.7], [[0.864, 0.501, 0.05], -0.83, 1.9], [[-0.041, 0.483, -0.875], -1.62, 1.8], [[-0.153, 0.732, 0.664], -0.54, 1.6], [[0.623, -0.578, -0.526], -0.66, 1.9],
].map(([d, w, h]) => [unit(d), w, h]);
/** Which plate a direction lies on (i), how far it is from the seam (gap) and from a place where three seams meet (far). */
const plateOf = (d) => { let a = 9e9; let b = 9e9; let c = 9e9; let i = 0; PLATES.forEach(([q, w], k) => { const v = Math.acos(Math.max(-1, Math.min(1, dot(d, q)))) * R - w; if (v < a) { c = b; b = a; a = v; i = k; } else if (v < b) { c = b; b = v; } else if (v < c) c = v; }); return { gap: (b - a) / 2, far: c - a, i }; };
/** Bends every seam: long swings and small crooks, so none of them runs straight. */
const wobble = (d) => unit(add(d, add(mul([Math.sin(d[1] * 5.2 + 1.9 * d[2] + 1), Math.sin(d[2] * 5.6 + 1.7 * d[0] + 2), Math.sin(d[0] * 5.4 + 1.8 * d[1] + 4)], 0.075), mul([Math.sin(d[2] * 14 + 3), Math.sin(d[0] * 13 + 5), Math.sin(d[1] * 15)], 0.022))));
/** How far the rock stands out over the ball there: each plate a boulder of its own, level with its neighbours at the seams. */
const rise = (d) => { const { gap, i } = plateOf(wobble(unit(d))); return PLATES[i][2] * ss(0.1, 4.2, gap) ** 0.8 - 0.35 * ss(1.1, 0.2, gap); };
const onBall = (d, k = 0) => { const u = unit(d); return add(C, mul(u, R + rise(u) + k)); };
const PITS = [[[-0.36, -0.2, 0.92], 2.3, 1.1], [[0.62, 0.12, 0.78], 2.6, 1.2], [[0.98, -0.12, -0.12], 2.1, 0.9], [[-0.98, -0.14, 0.12], 1.9, 0.9], [[-0.68, 0.36, 0.64], 1.5, 0.8], [[-0.72, 0.0, -0.68], 1.9, 0.9], [[0.48, 0.3, -0.82], 1.8, 0.8], [[-0.12, 0.74, 0.66], 1.2, 0.6], [[0.24, 0.96, 0.08], 3.0, 1.4], [[-0.2, 0.93, 0.3], 1.7, 0.9], [[-0.42, 0.9, -0.1], 2.1, 1.1], [[0.0, 0.92, -0.38], 1.9, 1.0]].map(([d, r, z]) => [onBall(d), r, z]);
export const EYE_R = [2.35, 1.0, 3.9];
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const d = unit([o * 0.36, -0.93, 0.0]); const y = mul(unit([d[0] * 0.8, d[1], d[2]]), -1); const z = across([0, 0, 1], y); return [s, { at: onBall(d, -0.55), axes: [cross(y, z), y, z] }]; }));
const PEBBLES = [[[-15.4, -6, 34.8], 1.9], [[-19.0, 1.5, 25.4], 1.4], [[-16.6, -5.5, 7.8], 2.3], [[14.6, -7, 35.2], 1.8], [[19.2, -1, 15.6], 2.2], [[11.6, -7.5, 4.2], 1.9], [[-6.4, 17.4, 32.0], 1.7], [[7.8, 17.6, 8.6], 2.0]];
export const J = { body: C, head: C, pebble: PEBBLES.map((q) => q[0]) };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const G = rng(5);
  // the light within
  const g = field(sub(C, [R + 1, R + 1, R + 1]), add(C, [R + 1, R + 1, R + 1]), 0.8); g.add(ell([R - 0.75, R - 0.75, R - 0.75], C)); for (const [q, r] of PITS) g.sub(ell([r * 1.2, r * 1.2, r * 1.2], q), 0.2); for (const s of SIDES) g.sub(ell([4.0, 3.8, 5.4], EYES[s].at, EYES[s].axes), 0.2); S.surface('light', g, { tris: 1500, ao: 0, whole: true, occludes: false, skin: on('head'), paint: (p) => ({ m: 'aqua', s: 0.66 + 0.12 * lumps(p, 3), glow: 0.4 }) });
  // the plates: boulders in one shell, cut along the seams; a seam is a hair in one place and a finger in another, and widens where three meet
  const m = R + 3.4; const f = field(sub(C, [m, m, m]), add(C, [m, m, m]), 0.3); f.add(ell([R, R, R], C)); f.warp(f.lo, f.hi, (x, y, z, d) => (Math.abs(d) > 2.9 ? 0 : rise(sub([x, y, z], C)) + 0.3 * lumps([x, y, z], 4.5)));
  const whole = field(f.lo, f.hi, f.h); whole.v.set(f.v);
  f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const v = sub([x, y, z], C); const r = len(v); if (r < R - 4 || r > R + 3) return 2; const q = plateOf(wobble(mul(v, 1 / r))); return q.gap - Math.max(0.27, 0.36 + 0.19 * lumps([x, y, z], 2.1)) - 0.42 * ss(3.4, 0.2, q.far); } }, 0.05);
  f.sub(ell([R - 3.6, R - 3.6, R - 3.6], C));
  for (const s of SIDES) for (const z of [1.5, -1.5]) { const E = EYES[s]; const q = (y) => add(E.at, add(mul(E.axes[1], y), mul(E.axes[2], z))); f.sub(cone(q(-0.4), q(-6), 3.05), 0.35); }
  // heat: only the rim of a plate that looks up and to its right still glows, and it fades inwards and away from there
  const heat = unit([-0.7, -0.12, 0.7]);
  const hot = (p) => { const d = unit(sub(p, C)); const k = ss(0.36, 0.8, dot(d, heat) + 0.08 * lumps(p, 2.6)); if (k < 0.03) return 0; const t = unit(sub(heat, mul(d, dot(d, heat)))); const i = plateOf(wobble(d)).i; const w = 2.5 + 0.7 * lumps(p, 1.7); for (let s = 0.35; s < w; s += 0.3) if (plateOf(wobble(unit(add(d, mul(t, s / R))))).i !== i) return k * (1 - (s / w) ** 1.6); return 0; };
  const rock = { pits: PITS, tone: 0.07, chip: 0.3, c: 5, seed: 21, hot };
  moonrock(S, 'plates', f, { ...rock, tris: 10400, skin: on('head'), mine: (p) => { const v = sub(p, C); if (len(v) < R - 0.6 && plateOf(wobble(unit(v))).gap < 1.0) return { m: 'aqua', s: 0.36, glow: 0.16 }; for (const s of SIDES) { const q = sub(p, EYES[s].at); const e = Math.hypot(dot(q, EYES[s].axes[0]) / 3.05, dot(q, EYES[s].axes[2]) / 4.6); if (e < 0.97 && p[1] < 0) return { m: 'ink', s: 0.24 - 0.14 * ss(0.95, 0.7, e) }; } return null; } });
  if (!process.env.LOOK || process.env.LOOK === 'shut') lids(S, whole, rock);
  eyes(S); pebbles(S, G);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

function eyes(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const E = EYES[s]; const [rx, ry, rz] = EYE_R;
    glassEye(S, `eye ${s}`, E, o, { r: [rx, rz], depth: ry, joint: `eye${s}`, k: 0.99, rim: { m: 'aqua', s: 0.22, glow: 0.1 }, layers: [{ at: [0, 0.1], r: [rx * 0.86, rz * 0.88], m: 'aqua', s: (x, z) => 0.5 + 0.16 * ss(-2, 2.6, z), glow: 0.32 }, { at: [0, -0.5], r: [rx * 0.6, rz * 0.6], m: 'aqua', s: 0.64, glow: 0.36 }, { at: [-0.55, 1.25], r: [0.95, 1.25], m: 'white', s: 1, glow: 0.4 }, { at: [0.6, 0.35], r: [0.36, 0.42], m: 'white', s: 0.9, glow: 0.3 }] });
  }
}

/**
 * The lids: the rock as it was before the sockets were cut, a hair proud over the hole and sunk into the plate all round it, painted by the same rule, so a shut eye is
 * a swelling in the stone with a line of light in it and no edge of its own.
 */
function lids(S, whole, rock) {
  for (const s of SIDES) for (const [n, P] of [['shut', [[-0.95, 0.02], [-0.35, -0.05], [0.35, -0.07], [0.95, -0.04]]], ['happy', [[-1, -0.14], [-0.5, 0.09], [0, 0.17], [0.5, 0.09], [1, -0.14]]]]) {
    const o = sideOf(s); const E = EYES[s]; const lo = sub(E.at, [7.4, 7, 9]); const hi = add(E.at, [7.4, 7, 9]); const g = field(lo, hi, 0.34); let i = 0; const far = (p) => { const q = sub(p, E.at); return Math.hypot(dot(q, E.axes[0]) / 3.05, dot(q, E.axes[2]) / 4.55); };
    for (let c = 0; c < g.n[2]; c++) for (let b = 0; b < g.n[1]; b++) for (let a = 0; a < g.n[0]; a++, i++) { const p = [lo[0] + a * g.h, lo[1] + b * g.h, lo[2] + c * g.h]; const e = far(p); const depth = dot(sub(p, E.at), E.axes[1]); g.v[i] = p.every((v, k) => v > whole.lo[k] && v < whole.hi[k]) ? Math.max(whole.at(...p) - 0.22 * ss(1.0, 0.2, e) - 0.07 + 1.1 * ss(1.3, 1.75, e) ** 1.5, depth - 2.2, (e - 1.75) * 3) : 8; }
    moonrock(S, `lid ${n} ${s}`, g, { ...rock, tris: 620, skin: on(`${n}${s}`), occludes: false, ao: 0 });
    const pts = P.map(([x, z]) => snap(g, add(E.at, add(mul(E.axes[0], x * o * 2.5), add(mul(E.axes[2], z * 3.9), mul(E.axes[1], -1.0)))), 0.06)); S.sweep(`${n} ${s}`, { pts, seg: 10, sides: 6, up: mul(E.axes[1], -1), width: (t) => 0.4 * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.7), thick: 0.22, ao: 0, occludes: false, paint: () => ({ m: 'aqua', s: 0.7, glow: 0.4 }), skin: on(`${n}${s}`) });
  }
}

function pebbles(S, G) {
  PEBBLES.forEach(([p, r], i) => { const f = field(sub(p, [r * 1.8, r * 1.8, r * 1.8]), add(p, [r * 1.8, r * 1.8, r * 1.8]), r * 0.16); const u = unit([G() - 0.5, G() - 0.5, G() * 1.2 + 0.3]); const w = across([1, 0.3, 0], u); f.add(ell([r * 0.9, r * 1.25, r * 0.95], p, [w, u, cross(w, u)])); for (let k = 0; k < 7; k++) { const n = unit([G() - 0.5, G() - 0.5, G() - 0.5]); const h = r * (0.78 + 0.2 * G()); f.and({ d: (x, y, z) => dot(sub([x, y, z], p), n) - h }, 0.25); }
    moonrock(S, `pebble ${i}`, f, { tris: 210, skin: on(`pebble${i + 1}`), grain: 0.05, pits: [[add(p, mul(unit([0.4, -0.8, -0.1]), r * 0.95)), r * 0.36, r * 0.2]], hot: (q) => ss(0.15, 0.6, dot(unit(sub(q, p)), unit([-0.5, -0.1, 0.85])) + 0.12 * lumps(q, 0.8)) }); });
}
export default { build, J, EYES };

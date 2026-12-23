// Scraphog (Ground / Steel, the first of the tusked wrecks): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a wild boar whose hide is stone: fitted plates of dark, rusty terracotta, great slabs on brow, shoulder and haunch with small stones wedged between, a thin black seam round each, grey-brown rubble on the flanks, the belly and the lower legs; low and wide on splayed, plated legs with cloven feet; a big
// low head with a domed brow, small red eyes glaring from under two lumps of rock, a blunt snout with two long nostrils; great ivory tusks that sweep out and up, a small one beside each; pricked ears; a ridge of tan
// spikes from the crown over the shoulders, the tallest in the middle, and violet crystals growing out of the back on both sides of it. The rump is one big shell in two columns of plates.
// The stance is the game's: facing -Y, braced on four legs.
import { add, across, both, cone, cross, dot, ell, field, len, lerp3, mul, rbox, rng, sculpture, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, shard, sideOf, skinBy, snap } from './lib/kit.mjs';
import { eyeFrame, foxEar, glassEye, headFrame } from './shiveruff.mjs';
import { FEET, chops, fourLegs, lashes, layEye } from './tuskling.mjs';

const RAMPS = {
  clay: [[0, '#120806'], [0.16, '#2c140c'], [0.36, '#5a2b19'], [0.56, '#874626'], [0.76, '#aa6238'], [0.9, '#c6865a'], [1, '#e4b78c']],
  dust: [[0, '#100a08'], [0.16, '#281a15'], [0.36, '#4a3329'], [0.56, '#6c4d3e'], [0.76, '#8c6a56'], [1, '#bc9a82']],
  rubble: [[0, '#0c0909'], [0.18, '#211a18'], [0.4, '#3c322e'], [0.62, '#5a4c46'], [0.82, '#7a6a62'], [1, '#a4948a']],
  tan: [[0, '#3c1a10'], [0.25, '#7c432c'], [0.5, '#b06c46'], [0.75, '#da9868'], [1, '#f8cca0']],
  ivory: [[0, '#8c4414'], [0.3, '#cc7230'], [0.6, '#f6a660'], [0.85, '#ffd092'], [1, '#ffecc4']],
  violet: [[0, '#340a34'], [0.25, '#661f62'], [0.5, '#993a94'], [0.75, '#c86ac4'], [1, '#f8bcee']],
  ear: [[0, '#2e140c'], [0.6, '#74402a'], [1, '#9c5c40']],
  red: [[0, '#4a0606'], [0.4, '#b81a10'], [0.75, '#f04a26'], [1, '#ffb070']],
  ink: [[0, '#080506'], [0.6, '#1e1414'], [1, '#5c4640']],
  white: [[0, '#c0a898'], [1, '#ffffff']],
  mouth: [[0, '#4a0c10'], [0.5, '#9c2a2a'], [1, '#e06a58']],
};

// ---- plated stone -----------------------------------------------------------------------------------------------------

/**
 * A hide of fitted plates: `seeds` { at, w, m, tone } are the plates' middles, their pull (a bigger `w` takes more room: 3 for a slab among small ones of 0 to 1) and their ramp. Returns near(p): which plate a point is on and how far it is from the seam.
 */
export function plates(seeds) {
  const S = seeds.map((s, i) => ({ ...s, w2: (s.w ?? 0) ** 2, turn: unit([Math.sin(i * 2.4), Math.cos(i * 1.7) * 0.5, 0.9 + 0.4 * Math.sin(i * 3.1)]) }));
  return (p) => {
    let a = null; let b = null; let da = 1e9; let db = 1e9;
    for (const s of S) { const q = [p[0] - s.at[0], p[1] - s.at[1], p[2] - s.at[2]]; const d = q[0] * q[0] + q[1] * q[1] + q[2] * q[2] - s.w2; if (d < da) { db = da; b = a; da = d; a = s; } else if (d < db) { db = d; b = s; } }
    return { s: a, gap: (db - da) / (2 * Math.max(0.5, len(sub(a.at, b.at)))) };
  };
}
/** Domes the plates out of a field and paints them: one half of each catches the light, a pale worn edge, black in the seam. `own(p, n, i)` paints what is not plate, `calm(p)` 0..1 flattens and hides the seams. */
export function plated(S, name, f, near, { rise = 0.35, deep = 0.3, seam = 0.26, calm = () => 0, own = null, tone = 0, ...o }) {
  f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 1.2) return 0; const p = [x, y, z]; const k = 1 - calm(p); if (k <= 0) return 0; const { gap } = near(p); return k * (rise * ss(0, 1.3, gap) - deep * ss(seam * 1.5, 0, gap)); });
  S.surface(name, f, { crease: 0.7, ao: 0.45, colour: 1.7, error: 0.03, whole: true, ...o, paint: (p, n, i) => {
    const mine = own?.(p, n, i); if (mine) return mine; const { s, gap } = near(p); const k = 1 - calm(p); const half = dot(sub(p, s.at), s.turn);
    return { m: s.m, s: 0.5 + tone + (s.tone ?? 0) + 0.13 * k * (half > 0.2 ? 1 : half < -0.9 ? -0.7 : 0) + 0.05 * k * ss(0.6, 0.3, gap) + 0.16 * n[2] - 0.62 * k * ss(seam, seam * 0.35, gap) - 0.35 * i.cav };
  } });
}
/** The plates of a limb: courses of `n` round the bone, each turned half a plate on, `t` where they lie along it. */
export const courses = (a, b, r, list, m, seed = 1) => { const y = unit(sub(b, a)); const x = across([0, -1, 0.2], y); const z = cross(x, y); return list.flatMap(([t, n], i) => Array.from({ length: n }, (_, j) => { const q = ((j + 0.5 * (i % 2)) / n) * Math.PI * 2 + 0.4 * Math.sin(seed + i * 5 + j * 3); const R = r[0] + (r[1] - r[0]) * t; const h = Math.sin(seed * 3 + i * 7 + j * 11); return { at: add(lerp3(a, b, t), add(mul(x, Math.cos(q) * R), mul(z, Math.sin(q) * R))), w: 0.6 * h, m: h > 0.55 ? (m === 'clay' ? 'dust' : 'rubble') : m, tone: 0.07 * h }; })); };

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export { FEET };
export const LEG = fourLegs({ hip: [7.2, -3.0, 13.6], knee: [10.2, -2.6, 8.2], ankle: [10.8, -5.0, 3.2] }, { hip: [6.4, 11.4, 13.8], knee: [8.8, 9.2, 8.6], ankle: [9.0, 13.0, 3.4] }, 1.0);
export const PIVOT = [0, 3, 16];
const H = headFrame({ at: [0, 0, 0] });
const MOUTH = chops({ at: [0, -14.6, 11.8], r: [3.3, 4.4, 2.4], lip: (x, y) => 12.1 + 0.05 * x * x + 0.05 * (y + 14), roof: 1.0 });
const skull = () => {
  const f = field([-10.5, -23.5, 5.5], [10.5, 0, 31], 0.21);
  f.add(ell([6.9, 6.6, 6.8], [0, -9.4, 20.4])); f.add(both(ell([3.6, 4.4, 4.2], [4.2, -10.6, 15.6])), 1.8); f.add(cone([0, -12.0, 17.0], [0, -18.0, 14.9], 4.6, 3.2), 1.6); f.add(ell([4.4, 5.0, 2.4], [0, -12.2, 11.6]), 1.6);
  f.add(both(ell([2.5, 1.7, 1.25], [3.5, -14.9, 21.0], [[0.94, 0.12, 0.32], [-0.1, 0.99, -0.06], [-0.32, 0.03, 0.95]])), 0.35);   // the lumps over the eyes
  f.add(ell([3.3, 1.35, 2.7], [0, -19.6, 15.0]), 0.5); f.add(both(cone([4.2, -14.2, 13.4], [5.6, -16.2, 12.0], 1.9, 1.6)), 0.8); return f;
};
const HF = skull();
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, 1, sideOf(s), [3.95, 18.7], { sink: 0, flat: 0.3, side: 0.7, tilt: 14 })]));
export const J = { body: [0, 7, 16], chest: [0, -1, 17], head: [0, -5.0, 18.4], jaw: [0, -11.0, 12.8], ear: { L: [5.4, -8.0, 25.2], R: [-5.4, -8.0, 25.2] }, tail: [[0, 18.4, 18.4]] };

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const trunkW = skinBy([['body', ell([8.6, 8.4, 8.4], [0, 10.6, 17])], ['chest', ell([9, 7, 9], [0, -2.0, 18])]], 5);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(77);
  body(S, R); for (const [i, n] of FEET.entries()) leg(S, n, i); head(S); face(S); tusks(S); spikes(S, R); tail(S);
  for (const s of SIDES) foxEar(S, `ear ${s}`, { root: J.ear[s], D: unit([0.62 * sideOf(s), 0.12, 0.78]), F: [0.4 * sideOf(s), -1, 0.1], o: sideOf(s), w: 2.1, h: 6.6, lining: 'ear', m: 'clay', joint: `ear${s}`, tris: 420, back: 0.56 });
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.003 });
}

function body(S, R) {
  const f = field([-15, -12, 4.5], [15, 21.5, 30.5], 0.26);
  f.add(ell([8.6, 8.4, 8.6], [0, 10.4, 17.2])); f.add(ell([9.0, 7.6, 9.0], [0, -1.0, 17.8]), 3); f.add(ell([5.6, 8.6, 5.4], [0, 1.8, 23.4]), 3); f.add(both(ell([4.6, 5.0, 6.0], [7.4, -2.6, 16.0])), 0.7); f.add(both(ell([4.4, 5.0, 5.4], [6.2, 11.6, 15.0])), 0.8);
  const g = field(f.lo, f.hi, f.h); g.v.set(f.v); const seeds = []; const j = (a) => (R() * 2 - 1) * a; const put = (p, w, m, tone = 0) => { const at = snap(g, p); seeds.push({ at, w, m, tone: tone + j(0.05) }); return at; }; const great = [];
  // the great plates: three pairs down the rump, one slab on each haunch and each shoulder, three pairs over the hump
  for (const o of [1, -1]) for (const [x, y, z, w, m, t, r] of [[3.4, 13.4, 25.2, 3.0, 'clay', 0.06, 4.0], [3.5, 18.2, 19.8, 3.3, 'clay', 0.04, 4.2], [2.9, 18.6, 13.4, 2.4, 'clay', -0.04, 3.2], [9.6, 12.4, 17.0, 3.7, 'clay', 0.05, 4.8], [13, -2.8, 18.6, 3.5, 'clay', 0.08, 4.6], [12, -4.6, 12.8, 2.0, 'clay', -0.02, 2.8], [2.9, 6.6, 28.4, 2.0, 'clay', 0, 3.2], [2.8, 0.6, 29.4, 1.8, 'clay', 0.02, 3.0], [2.8, -5.0, 28.0, 1.8, 'dust', 0.06, 2.8], [7.2, 5.4, 23.4, 1.6, 'dust', 0.08, 2.7]]) great.push([put([o * x, y, z], w, m, t), r]);
  // small ones wedged in between, rust above, grey-brown on the flanks and under the belly
  for (let i = 0, n = 0; i < 900 && n < 74; i++) { const a = R() * Math.PI * 2; const y = -9 + 28 * R(); const p = snap(g, [Math.sin(a) * 11, y, 17 + Math.cos(a) * 11]); if (seeds.some((q, k) => Math.hypot(p[0] - q.at[0], p[1] - q.at[1], p[2] - q.at[2]) < (k < great.length ? great[k][1] : 1.9 + 0.9 * R()))) continue; const low = p[2] < 13.5 || (Math.abs(p[0]) > 5 && p[1] > 2 && p[1] < 9 && p[2] < 21) || p[1] < -6; seeds.push({ at: p, w: 0.9 * R(), m: low ? 'rubble' : R() > 0.45 ? 'dust' : 'clay', tone: j(0.08) }); n++; }
  plated(S, 'body', f, plates(seeds), { tris: 8600, skin: trunkW, rise: 0.42, deep: 0.2, seam: 0.17 });
}

/** A leg: a thigh of one big plate, courses of smaller ones down to the foot, two cloven toes and a spur. */
function leg(S, n, i) {
  const q = LEG[n]; const o = Math.sign(q.hip[0]); const fore = n[0] === 'F'; const k = fore ? 1 : 0.94; const a = [q.ankle[0], q.ankle[1], 0]; const turn = o * 0.24; const X = [Math.cos(turn), Math.sin(turn), 0]; const Y = [-Math.sin(turn), Math.cos(turn), 0]; const at = (x, y, z) => add(a, add(add(mul(X, x), mul(Y, y)), [0, 0, z])); const B = [X, Y, [0, 0, 1]];
  const pts = [q.hip, q.knee, q.ankle, at(0, -5, 0)]; const f = field([0, 1, 2].map((c) => (c === 2 ? -0.7 : Math.min(...pts.map((p) => p[c])) - 4.4)), [0, 1, 2].map((c) => Math.max(...pts.map((p) => p[c])) + 4.4), 0.2);
  f.add(cone(q.hip, q.knee, 4.0 * k, 3.4 * k)); f.add(ell([3.7 * k, 3.8 * k, 3.3 * k], add(q.knee, [0, 0, 0.6])), 0.5); f.add(cone(q.knee, q.ankle, 3.2 * k, 2.6 * k), 0.4); f.add(cone(q.ankle, at(0, -0.6, 1.9), 2.6 * k, 2.6 * k), 0.5);
  for (const [x, z] of [[-1.35, 1.45], [1.35, 1.45]]) { f.add(cone(at(x, -1.2, 1.7), at(x * 1.12, -3.4, 1.2), 1.5, 1.25), 0.18); } f.add(ell([0.8, 0.9, 0.8], at(2.4 * 0.9, 1.0, 1.4)), 0.2); f.add(ell([0.8, 0.9, 0.8], at(-2.4 * 0.9, 1.0, 1.4)), 0.2);
  f.sub(rbox([20, 20, 3], [a[0], a[1], -3], 0.05), 0.2);
  const near = plates([...courses(q.hip, q.knee, [4.0, 3.5], [[0.15, 3], [0.8, 3]], 'clay', i + 1), ...courses(q.knee, q.ankle, [3.2, 2.7], [[0.3, 4], [0.7, 4], [1.05, 4]], 'dust', i + 5), { at: at(0, 1.6, 1), m: 'dust' }, { at: at(1.4, -2.6, 1.4), w: 0.6, m: 'dust', tone: -0.08 }, { at: at(-1.4, -2.6, 1.4), w: 0.6, m: 'dust', tone: -0.08 }]);
  const w = skinBy([[`leg${n}`, cone(q.hip, q.knee, 3.4, 2.9)], [`shin${n}`, cone(q.knee, add(q.ankle, [0, 0, 0.6]), 2.7, 2.4)], [`foot${n}`, ell([2.8, 3.8, 1.9], at(0, -1.2, 0.9), B)]], 0.9);
  plated(S, `leg ${n}`, f, near, { tris: 1250, skin: w, rise: 0.35, deep: 0.18, seam: 0.16, own: (p) => { const l = dot(sub(p, a), Y); return l < -3.5 && p[2] < 2.0 ? { m: 'tan', s: 0.36 + 0.12 * p[2] } : null; } });
}

function head(S) {
  const f = skull(); const g = field(f.lo, f.hi, f.h); g.v.set(f.v); const seeds = []; const put = (p, w, m, tone = 0) => { for (const o of p[0] ? [1, -1] : [0]) seeds.push({ at: snap(g, [p[0] * o, p[1], p[2]]), w, m, tone }); };
  for (const [p, w, m, t] of [[[0, -14.0, 25.8], 3.6, 'clay', 0.1], [[2.4, -7.6, 28], 1.0, 'dust', 0.06], [[2.4, -4.2, 27], 1.0, 'clay', 0], [[5.0, -8.6, 26.4], 0.4, 'dust', 0.02], [[6.0, -11.4, 24.0], 0.8, 'dust', 0.02], [[7.4, -6.4, 22.6], 0.8, 'clay', -0.02], [[7.6, -7.4, 18.8], 0.4, 'dust', 0], [[7.2, -12.2, 17.6], 2.2, 'clay', 0.02], [[7.6, -7.4, 15.0], 1.2, 'dust', -0.04], [[3.6, -15.2, 21.2], 1.5, 'clay', 0.14], [[0, -16.2, 20.4], 0.9, 'clay', 0.02], [[0, -17.6, 18.2], 0.9, 'clay', 0.06], [[3.2, -17.2, 15.4], 1.2, 'clay', 0.02], [[0, -20.6, 15.0], 2.6, 'clay', 0.06], [[4.4, -13.4, 11.4], 1.0, 'dust', -0.06], [[2.4, -11.4, 9.6], 0.8, 'rubble', 0]]) put(p, w, m, t);
  const nos = (p) => Math.min(...[1, -1].map((o) => Math.hypot((p[0] - o * (1.25 + 0.12 * (p[2] - 15))) / 0.52, (p[2] - 15.0) / 1.25)));
  for (const s of SIDES) { f.sub(ell([1.9, 0.6, 1.35], add(EYES[s].at, mul(EYES[s].axes[1], -0.1)), EYES[s].axes), 0.5); f.add(ell([1.75, 0.55, 1.2], add(EYES[s].at, mul(EYES[s].axes[1], 0.55)), EYES[s].axes), 0.3); }
  f.sub(both(ell([0.5, 1.3, 1.2], [1.25, -20.9, 15.0], [[0.99, 0, -0.12], [0, 1, 0], [0.12, 0, 0.99]])), 0.25); MOUTH.cut(f);
  plated(S, 'head', f, plates(seeds), { tris: 5200, h: 0.2, skin: (p) => { const w = ss(9, 13, p[2] - 0.7 * Math.max(0, p[1] + 8)); const b = p[1] > -9 ? 1 - w : 0; return [['chest', b * 0.6], ['head', 1 - b * 0.6]]; }, rise: 0.32, deep: 0.16, seam: 0.15, tone: 0.02, calm: (p) => 0.75 * ss(-12.4, -15.0, p[1]) * ss(20.5, 18.5, p[2]),
    own: (p, n, q) => { if (MOUTH.inside(p)) return { m: 'mouth', s: 0.36 }; if (p[1] < -19 && nos(p) < 1.05) return { m: 'ink', s: 0.1 }; if (p[1] < -19.4) return { m: 'clay', s: 0.62 + 0.14 * n[2] - 0.4 * q.cav }; return null; } });
  MOUTH.build(S, { m: 'dust', tone: 0.52, tris: 520 });
}

function face(S) {
  const f = skull(); for (const s of SIDES) { f.sub(ell([1.9, 0.6, 1.35], add(EYES[s].at, mul(EYES[s].axes[1], -0.1)), EYES[s].axes), 0.5); f.add(ell([1.75, 0.55, 1.2], add(EYES[s].at, mul(EYES[s].axes[1], 0.55)), EYES[s].axes), 0.3); }
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const v0 = S.M.pos.length / 3;
    glassEye(S, `eye ${s}`, E, o, { r: [1.9, 1.3], depth: 0.3, k: 0.84, joint: `eye${s}`, rim: { m: 'ink', s: 0.05 }, lid: (x) => 0.62 + 0.3 * x, layers: [{ at: [0, 0], r: [1.9, 1.3], m: 'red', s: 0.34, glow: 0.15 }, { at: [-0.25 * o, 0], r: [0.92, 1.0], m: 'red', s: (x, z) => 0.86 - 0.3 * ss(-0.5, 0.6, z), glow: 0.4 }, { at: [-0.25 * o, 0.0], r: [0.34, 0.6], m: 'ink', s: 0.02 }, { at: [0.05 * o, 0.28], r: [0.2, 0.2], m: 'white', s: 1, glow: 0.4 }] });
    layEye(S, v0, E, f, 1.0, 0.08); lashes(S, s, E, f, 1.45, { th: 0.26, low: -0.4, slope: -0.05 });
  }
}

/** A curved tusk of ivory along `pts`: banded near the root, bright on the outside of its bend. */
export function tusk(S, name, pts, r, { m = 'ivory', skin, seg = 20, sides = 10, bands = 26, up = [0, 1, 0] }) {
  S.sweep(name, { pts, seg, sides, whole: true, ao: 0.3, up, width: (t) => spline1(r, t), thick: (t) => spline1(r, t), paint: ({ t, n, side: x }) => ({ m, s: 0.62 + 0.2 * n[2] - 0.1 * n[1] + 0.14 * t - 0.16 * ss(0.4, 1, Math.sin(t * bands)) * (1 - t) - 0.2 * ss(0.14, 0, t) + 0.06 * x }), skin });
}
function tusks(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const M = (l) => l.map(([x, y, z]) => [x * o, y, z]);
    tusk(S, `tusk ${s}`, M([[4.4, -14.2, 12.4], [6.4, -16.6, 10.4], [9.0, -18.6, 9.8], [11.2, -19.4, 12.2], [11.6, -19.4, 15.8], [10.4, -19.6, 19.2]]), [1.7, 1.8, 1.75, 1.45, 0.95, 0.06], { skin: only('head'), seg: 22, up: (t) => [o * (0.4 - t), 0, 1 - t] });
    tusk(S, `tooth ${s}`, M([[3.4, -16.6, 12.4], [4.4, -18.2, 12.6], [4.9, -18.8, 14.6], [4.8, -18.8, 16.8]]), [0.95, 0.95, 0.7, 0.05], { skin: only('head'), seg: 10, sides: 8, bands: 14 });
  }
}

/** The ridge of tan spikes over crown and spine, the violet crystals on either side of it, grey stubs behind the shoulders. */
function spikes(S, R) {
  const at = (x, y, z, d, L, W, m, skin, o = {}) => shard(S, `spike ${S.M.parts.length}`, { at: [x, y, z], dir: d, out: [0, -1, 0], L, W, flat: 0.9, n: 6, m, girdle: 0.22, neck: 0.62, ao: 0.3, skin, ...o }, R);
  for (const [y, z, L, W, tilt] of [[-13.0, 25.0, 3.4, 1.0, -0.3], [-9.8, 26.2, 5.2, 1.35, -0.12]]) at(0, y, z, [0, tilt, 1], L, W, 'tan', only('head'), { tone: -0.12 });
  for (const [x, y, z, L, W, tilt] of [[0, -5.4, 26.4, 7.6, 1.7, 0], [0.2, -1.0, 27.0, 10.4, 2.7, 0.08], [-0.2, 4.0, 27.4, 6.6, 2.1, 0.25], [0.2, 8.4, 25.8, 5.0, 1.5, 0.45], [0, 15.6, 22.0, 4.6, 1.4, 0.8]]) at(x, y, z, [0.04 * x, tilt, 1], L, W, 'tan', trunkW, { tone: -0.12 });
  const V = [[2.8, 1.2, 26.6, 0.4, 0.15, 7.4, 2.1], [4.6, 4.8, 24.8, 0.75, 0.3, 6.6, 2.0], [1.9, 5.8, 26.6, 0.2, 0.45, 8.8, 2.4], [3.4, 9.0, 24.4, 0.5, 0.65, 6.0, 1.9], [6.0, 1.0, 23.6, 1.1, 0.05, 4.4, 1.5], [6.6, 3.6, 22.0, 1.4, 0.3, 3.4, 1.3], [4.6, -3.0, 25.4, 0.8, -0.1, 4.2, 1.4]];
  for (const o of [1, -1]) for (const [i, [x, y, z, dx, dy, L, W]] of V.entries()) at(o * (x + (o > 0 ? 0 : 0.3)), y + (o > 0 ? 0 : 0.5), z, [o * dx, dy, 1], L * (o > 0 ? 1 : 0.86 + 0.1 * (i % 3)) + 0.8, W, 'violet', trunkW, { flat: 0.85, girdle: 0.3, neck: 0.8, glow: 0.12, tone: -0.08 });
  for (const o of [1, -1]) for (const [x, y, z, L] of [[7.6, 5.4, 20.6, 3.4], [8.2, 7.6, 18.4, 3.0], [8.4, 3.2, 21.4, 3.0]]) at(o * x, y, z, [o * 1, 0.4, 0.55], L, 1.35, 'rubble', trunkW, { n: 5, neck: 0.55 });
}

/** The tail: a stub with half a curl. */
function tail(S) {
  S.sweep('tail', { pts: [[0, 17.4, 18.6], [0.2, 20.0, 19.4], [0.9, 21.6, 17.9], [1.4, 21.2, 16.0], [0.8, 21.0, 15.0]], seg: 12, sides: 7, whole: true, ao: 0.4, width: (t) => spline1([1.3, 1.0, 0.8, 0.8, 0.1], t), paint: ({ n, t }) => ({ m: 'dust', s: 0.46 + 0.2 * n[2] - 0.2 * ss(0.4, 1, Math.sin(t * 26)) }), skin: only('tail1') });
}

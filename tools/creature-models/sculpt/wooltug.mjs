// Wooltug (Normal, Mufflo grown into a ram): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a sturdy, shaggy ram: a heavy fleece the colour of straw, its long locks swept back and down and shading to brown under the belly; a long, pale, unimpressed
// face under a ragged fringe, black half-lidded eyes that slant to the nose, a pink nose with two nostrils and a flat mouth; ears held out sideways, brown inside;
// two short grey horns arching up, out and back; a leather collar slung low round the neck with a bronze cowbell under it; four bare legs on dark cloven hooves; a
// stub of a tail hanging behind. The stance is the game's: facing -Y, four hooves planted. Wool, hooves and ears are Mufflo's.
import { add, both, clamp, cone, ell, field, mix, mul, rbox, rng, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, decal, sideOf, skinBy } from './lib/kit.mjs';
import { RAMPS as LAMB, cloven, fleece, lambEar, wool } from './mufflo.mjs';
import { eyeFrame, glassEye, hair, headFrame, inkLine, openMouth } from './shiveruff.mjs';

export const RAMPS = {
  ...LAMB,
  wool: [[0, '#aa6838'], [0.25, '#c68654'], [0.5, '#e0a574'], [0.75, '#f5c496'], [1, '#ffdab6']],
  skin: [[0, '#7a3c2a'], [0.25, '#b87054'], [0.5, '#e2a07c'], [0.75, '#fac8a2'], [1, '#ffe2c6']],
  ear: [[0, '#7c4a28'], [0.4, '#c08a58'], [0.75, '#f0ca98'], [1, '#ffe8c4']], inner: [[0, '#4c241a'], [0.5, '#96584a'], [1, '#d09484']],
  horn: [[0, '#26221e'], [0.3, '#544c46'], [0.6, '#8c827a'], [0.85, '#beb2a8'], [1, '#e6dcd2']],
  leather: [[0, '#2e1608'], [0.4, '#6c3a1c'], [0.75, '#a4622e'], [1, '#d8925a']], bronze: [[0, '#5c2c08'], [0.35, '#ae5c14'], [0.65, '#e89028'], [0.88, '#ffc05c'], [1, '#ffe8b0']],
};

// ---- parts Rambull shares ---------------------------------------------------------------------------------------------

/**
 * A sheep's long face in its head's own frame: the narrow skull, the muzzle dropping away to the nose, the mouth sculpted open, the eyes half shut under slanting lids. Returns its field, its mouth and the frames of its eyes.
 */
export function longFace(at, { k = 1.9, pitch = 0, open = 13, lid = 0.42, slant = 0.13, tilt = 6, smirk = 0 } = {}) {
  const HEAD = { at, pitch, k }; const H = headFrame(HEAD); const f = field([-4.8, -6.2, -6.4], [4.8, 4.4, 4.8], 0.12); const lip = (x, y) => -2.95 + 0.1 * Math.min(1.3, Math.abs(x)) ** 2 + smirk * ss(0.2, 1.4, x) - 0.12 * (y + 4);
  f.add(ell([2.9, 2.9, 3.1], [0, 0.5, 0.5])); f.add(both(ell([1.3, 1.8, 1.7], [1.5, -0.5, -0.9])), 1.2); f.add(cone([0, -0.9, -0.2], [0, -2.95, -2.55], 2.1, 1.32), 1.0); f.add(cone([0, -2.2, 0.6], [0, -3.6, -1.7], 0.9, 0.7), 0.7); f.add(both(ell([0.62, 0.7, 0.55], [0.55, -3.85, -2.45])), 0.4);
  f.add(ell([1.05, 1.1, 0.7], [0, -3.0, -3.45]), 0.5); f.add(both(cone([0.9, -2.3, 0.9], [2.0, -1.7, 1.1], 0.4, 0.4)), 0.7);   // the chin, and the ridge the heavy lids hang from
  const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(f, H, k, sideOf(s), [1.62, 0.3], { sink: 0.0, tilt, flat: 0.2, side: 0.75 })])); for (const s of SIDES) f.add(ell([0.86, 0.16, 0.7], EYES[s].local.at, EYES[s].local.axes), 0.3);
  const JAW = { hinge: [-0.7, -2.5], open }; const mouth = openMouth(f, { ...JAW, lip, w: 2.1, yc: -2.75, yb: -2.8, dome: [0.3, 0.3], wall: 0.26 });
  return { HEAD, H, f, lip, EYES, JAW, mouth, lid, slant };
}
/** Everything on a long face: the head's skin, the lids, eyes, nose and mouth. `blush` its ramp for the nose. */
export function dressFace(S, F, { r = [1.62, 1.3], tris = 2300, tone = 0.8, teeth = [], iris = 0.46 } = {}) {
  const { H, f, mouth: M, lip, EYES, HEAD, lid, slant } = F; const only = (j) => () => [[j, 1]]; const at = (x, z) => M.front(x, z);
  S.surface('head', f, { place: H, tris, crease: 0.8, ao: 0.32, colour: 1.4, error: 0.02, whole: true, skin: (p) => M.weights(H.back(p)), paint: (p, n, q) => M.inside(p) ?? { m: 'skin', s: tone - 0.42 * q.cav + 0.14 * (q.ridge - 0.25) + 0.08 * n[2] - 0.22 * ss(-0.1, -0.95, n[2]) - 0.12 * ss(0.9, 0.3, Math.hypot((Math.abs(p[0]) - 0.9) / 0.8, (p[2] - 0.2) / 0.5)) } });
  M.fill(S, H, HEAD.k, { tongueAt: [0, -3.2, lip(0, -3.2) - 0.24], tongueR: [0.58, 0.8, 0.14], teeth, lip });
  const line = (nm, pts, w, m, s, seg = 10) => decal(S, nm, M.F0, { pts: pts.map(([x, z]) => at(x, z)), w: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.7), seg, across: 1, m, s, lift: 0.035, ao: 0, place: H, skin: only('head') });
  // the nose: a soft pink wedge, two slanted nostrils, the line down to the lip
  decal(S, 'nose', M.F0, { pts: [[0, -1.75], [0, -2.1], [0, -2.5]].map(([x, z]) => at(x, z)), w: (t) => 0.85 * (1 - 0.8 * t), seg: 6, across: 4, m: 'blush', s: 0.42, lift: 0.03, ao: 0, place: H, skin: only('head') });
  for (const o of [1, -1]) { line(`nostril ${o}`, [[0.28 * o, -2.18], [0.52 * o, -1.98], [0.72 * o, -1.92]], 0.12, 'ink', 0.5, 6); line(`lip ${o}`, [0.02, 0.3, 0.6, 0.85, 1.05].map((x) => [x * o, lip(x * o, -4) + 0.03]), 0.07, 'ink', 0.5); } line('philtrum', [[0, -2.45], [0, -2.7], [0, lip(0, -4)]], 0.055, 'ink', 0.6, 4);
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const top = (x) => r[1] * lid + slant * x;
    glassEye(S, `eye ${s}`, E, o, { r, depth: 0.85, k: 0.94, joint: `eye${s}`, rim: { m: 'ink', s: 0.1 }, lid: top, layers: [{ at: [0, 0], r, m: 'white', s: 0.8 }, { at: [-0.2 * o, -0.05], r: [r[0] * iris, r[1] * 0.86], m: 'ink', s: 0.08, rings: 3 }, { at: [-0.55 * o - 0.1, 0.06], r: [0.24, 0.24], m: 'white', s: 1, glow: 0.25 }] });
    // the lid itself, in skin, with its lash line
    S.sweep(`lid ${s}`, { pts: [-1.2, -0.6, 0, 0.6, 1.2].map((q) => { const x = q * r[0]; return E.on(x * o, top(x) + 0.42 - 0.3 * q * q, 0.02); }), seg: 11, sides: 10, up: mul(E.axes[1], -1), ao: 0.12, whole: true, caps: false, width: (t) => 0.72 * Math.sin(Math.PI * mix(0.02, 0.98, t)) ** 0.7 + 0.02, thick: (t) => 0.36 * Math.sin(Math.PI * mix(0.02, 0.98, t)) ** 0.7 + 0.02, paint: ({ side: x }) => ({ m: 'skin', s: 0.72 - 0.42 * ss(0.62, 1, x * o) }), skin: only('head') });
    if (process.argv[1]?.endsWith('look.mjs')) continue;
    inkLine(S, `shut ${s}`, `shut${s}`, [[-1.5, -0.05], [-0.8, -0.5], [0, -0.62], [0.8, -0.45], [1.5, 0.05]].map(([x, z]) => E.on(x * o, z)), 0.24); inkLine(S, `happy ${s}`, `happy${s}`, [[-1.4, -0.65], [-0.8, 0.0], [0, 0.22], [0.8, 0.0], [1.4, -0.6]].map(([x, z]) => E.on(x * o, z)), 0.27);
  }
}

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const FEET = ['FL', 'FR', 'BL', 'BR'];
export const LEG = Object.fromEntries(FEET.map((n) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -1.1, FR: 1.1, BL: 1.2, BR: -1.2 }[n]; const q = n[0] === 'F' ? { hip: [5.0, -4.8, 14.0], knee: [5.8, -3.6 + d * 0.5, 8.8], ankle: [6.2, -5.0 + d, 3.2] } : { hip: [5.0, 9.6, 14.0], knee: [5.9, 7.6 + d * 0.5, 9.0], ankle: [6.4, 10.4 + d, 3.4] }; return [n, Object.fromEntries(Object.entries(q).map(([k, p]) => [k, [o * p[0], p[1], p[2]]]))]; }));
export const PIVOT = [0, 2.4, 18];
const FACE = longFace([0, -13.8, 29.2], { k: 1.86 }); export const { EYES, JAW } = FACE; const H = FACE.H;
export const J = {
  body: [0, 5.4, 18.0], chest: [0, -2.0, 19.0], head: [0, -9.0, 24.0], jaw: H.p([0, ...JAW.hinge]), ear: { L: [6.6, -11.4, 31.4], R: [-6.6, -11.4, 31.4] }, tail: [0.4, 17.8, 25.0], bell: [0, -15.1, 21.6], bib: [0, -12.6, 21],
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const trunkW = skinBy([['body', ell([10.6, 10, 9], [0, 9.0, 19.6])], ['chest', ell([10.2, 9.4, 9.4], [0, -3.6, 20])], ...FEET.map((n) => [`leg${n}`, cone(add(LEG[n].hip, [Math.sign(LEG[n].hip[0]) * 1.0, 0, -1.6]), LEG[n].knee, 2.4, 2.2)])], 4);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(2121);
  const f = body(S, R); const h = hood(S, R); dressFace(S, FACE); horns(S); collar(S, f, h); tail(S, R); for (const s of SIDES) lambEar(S, s, { root: J.ear[s], out: [0.95, 0.12, -0.12], L: 7.0, w: 2.2, m: 'ear', inner: 'inner', innerTone: 0.55, face: [0.1, -0.9, -0.7] });
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

function body(S, R) {
  const f = field([-17, -19, 5], [17, 22, 34], 0.28); f.add(ell([11.4, 11.6, 10.4], [0, 6.6, 20.2])); f.add(ell([10.8, 9.6, 10.4], [0, -3.4, 19.6]), 5); f.add(ell([6.8, 5.6, 7.4], [0, -8.4, 21.8]), 4);
  for (const n of FEET) { const q = LEG[n]; f.add(cone(add(q.hip, [Math.sign(q.hip[0]) * 1.2, 0, 0]), add(q.knee, [0, 0, 1.4]), 4.0, 2.7), 2.2); }
  wool(f, R, { c: [0, 1.8, 18.6], r: [12.4, 16.4, 12.4], n: 150, flow: (p, n) => [0.1 * n[0], 0.95, -1], L: 8.4, W: 1.95, curl: 0.8, puff: 0.5, flat: 1.7, k: 0.5, fine: 0.6, vary: 0.3, loose: 0.2 });
  S.surface('fleece', f, { tris: 8000, crease: 1.1, ao: 0.42, colour: 1.0, error: 0.05, whole: true, skin: trunkW, paint: fleece(19, 8.5, { hi: 0.82, depth: 0.36, deep: 0.5 }) });
  for (const n of FEET) { const q = LEG[n]; cloven(S, `leg ${n}`, { knee: add(q.knee, [0, 0, 0.6]), ankle: q.ankle, r: [1.75, 1.35], h: 2.6, w: 1.75, pad: 1.55, turn: Math.sign(q.hip[0]) * 8, tone: 0.7, tris: 520, skin: (p) => { const w = ss(q.ankle[2] + 0.9, q.ankle[2] - 0.8, p[2]); const u = ss(7.4, 9.6, p[2]) * 0.5; return [[`leg${n}`, u], [`shin${n}`, (1 - u) * (1 - w)], [`foot${n}`, (1 - u) * w]]; } }); }
  return f;
}

/** The throat goes with the chest, the mop with the head; the strap takes the same weights, so the two never part. */
const hoodW = (p) => { const w = ss(20.5, 27, p[2]); return [['chest', 1 - w], ['head', w]]; };
/** The mop over the brow, the ruff behind the cheeks and down the throat to the collar. */
function hood(S, R) {
  const f = field([-11, -21, 14], [11, 1.6, 42], 0.24); f.add(ell([6.8, 6.6, 6.0], [0, -11.4, 34.0])); f.add(ell([6.9, 5.4, 8.0], [0, -9.8, 28.0]), 2.5); f.add(ell([6.6, 4.8, 5.0], [0, -10.6, 20.8]), 3);
  const open = (x, y, z) => { const q = H.back([x, y, z]); return Math.hypot(q[0] / (2.55 - 0.1 * q[2]), (q[2] + 1.1) / 3.25); };
  wool(f, R, { c: [0, -10.8, 29], r: [7.6, 7.4, 12], n: 110, flow: (p, n) => [n[0] * 0.55, p[2] > 34 ? n[1] * 0.9 : 0.45, -1], L: 7.4, W: 1.6, curl: 0.6, puff: 0.5, k: 0.45, fine: 0.7, tuck: 0.6, flat: 1.7, keep: (p) => open(...p) > 1.12 || p[1] > -10 });
  // the fringe: ragged points hanging over the lids
  for (const [i, x] of [-4.6, -3.0, -1.4, 0.3, 1.9, 3.4, 4.7].entries()) { const y = -17.6 + 0.14 * x * x; const d = (i % 2) * 0.9 + 0.3 * Math.sin(i * 4); f.add(hair([[x * 0.7, y + 3.4, 38.4 - 0.1 * x * x], [x * 0.9, y + 0.4, 37.0 - 0.1 * x * x], [x + 0.2, y - 0.4, 34.0 - 0.05 * x * x], [x + 0.6, y + 0.1, 31.0 + d - 0.03 * x * x]], 1.6, [0, -1, 0.3], 1.5, 0.7), 0.35); }
  f.sub({ lo: f.lo, hi: [11, -12.4, 35.4], d: (x, y, z) => Math.max((open(x, y, z) - 1 + 0.05 * Math.sin(Math.atan2(x, z - 27) * 11)) * 4.4, y + 12.8) }, 0.6);
  for (const [i, x] of [-3.0, 0.3, 3.4].entries()) f.add(hair([[x * 0.95, -17.2 + 0.14 * x * x, 35.8], [x, -17.9 + 0.14 * x * x, 34.0], [x + 0.5, -17.7 + 0.14 * x * x, 31.4 - 0.4 * i]], 1.15, [0, -1, 0.3], 1.6, 0.75), 0.3);
  S.surface('hood', f, { tris: 4600, crease: 1.1, ao: 0.42, colour: 1.0, error: 0.05, whole: true, skin: hoodW, paint: fleece(28, 16, { hi: 0.82, depth: 0.16, deep: 0.5 }) });
  return f;
}

/** Short horns, ringed, grey, arching up and out and hooking down behind. */
function horns(S) {
  for (const o of [1, -1]) S.sweep(`horn ${o}`, { pts: [[2.9, -12.6, 35.4], [4.2, -12.4, 38.4], [7.0, -11.4, 40.2], [10.2, -9.8, 39.6], [12.2, -8.6, 36.8]].map(([x, y, z]) => [x * o, y, z]), seg: 26, sides: 10, up: [0, -1, 0.2], whole: true, ao: 0.4, width: (t) => 1.9 * (1 - t ** 1.7) ** 0.9 + 0.05, thick: (t) => 1.6 * (1 - t ** 1.7) ** 0.9 + 0.05, bump: (t) => 0.09 * Math.abs(Math.sin(t * 27)) * (1 - t), paint: ({ t, n }) => ({ m: 'horn', s: 0.46 + 0.16 * Math.abs(Math.sin(t * 27)) + 0.26 * n[2] + 0.1 * t }), skin: only('head') });
}

/** Where the strap runs: a ring round the throat, low in front, high behind the ears. `J.bell` hangs from its lowest point. */
const NECK = { c: [0, -10.4, 24.6], tilt: 0.78 };
/** The strap: a flat leather band bedded in the wool of the neck, half sunk, tufts lapping over its edges; the bell hangs from a ring on it. */
function collar(S, f, h) {
  const inn = (g, p) => (p.every((v, i) => v > g.lo[i] + 0.2 && v < g.hi[i] - 0.2) ? g.at(...p) : 5); const { c, tilt } = NECK; const N = 48;
  // the first way out of the neck in every direction; where the breast swells over it, it follows that a little way and lets the wool close over the rest
  const out = Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2; const d = unit([Math.sin(a), -Math.cos(a), -tilt * Math.cos(a)]); const way = (gs) => { let s = 2.4; while (s < 12 && Math.min(...gs.map((g) => inn(g, add(c, mul(d, s))))) < 0) s += 0.06; return s; }; const neck = way([h]); return { d, s: Math.min(way([f, h]), neck + 0.15 + 3 * ss(0.45, 0.9, Math.cos(a))) }; });
  const ring = Array.from({ length: N + 3 }, (_, i) => { const k = (((i - 1) % N) + N) % N; const near = [-2, -1, 0, 1, 2].map((q) => out[(k + q + N) % N].s); const s = (near[0] + 2 * near[1] + 3 * near[2] + 2 * near[3] + near[4]) / 9; return add(c, mul(out[k].d, Math.min(s, near[2] + 0.5) + 0.16)); });
  const e0 = 1 / (N + 2); const n0 = unit([0, tilt, -1]); const skin = (p) => { const back = ss(-8.5, -5.5, p[1]); return hoodW(p).map(([j, w]) => [j, j === 'head' ? w * (1 - 0.6 * back) : w + 0.6 * back * ss(20.5, 27, p[2])]); };
  S.sweep('strap', { pts: ring, ease: (v) => e0 + v * (1 - 2 * e0), seg: 52, sides: 10, caps: false, round: 0.35, up: (t) => { const p = ring[Math.min(N + 2, Math.round(t * (N + 2)))]; const d = unit(sub(p, c)); return unit(add(d, mul(n0, 0))); }, width: () => 1.45, thick: () => 0.6, whole: true, ao: 0.35, paint: ({ side: x, top }) => ({ m: 'leather', s: 0.5 + 0.14 * top - 0.22 * ss(0.6, 0.95, Math.abs(x)) + 0.16 * ss(0.12, 0.02, Math.abs(Math.abs(x) - 0.62)) * ss(0, 0.5, top) }), skin });
  const b = ring[1]; const at = [0, b[1] - 2.3, b[2] - 1.7]; const g = field(sub(at, [3.4, 3, 6.4]), add(at, [3.4, 3, 2.6]), 0.15);
  g.add({ lo: sub(at, [3.2, 2.8, 5.6]), hi: add(at, [3.2, 2.8, 0.4]), d: (x, y, z) => { const v = clamp((at[2] - z) / 4.6); const w = mix(1.25, 1.9, v ** 0.8) + 0.28 * ss(0.86, 1, v); const t = mix(0.85, 1.25, v ** 0.8) + 0.24 * ss(0.86, 1, v); return Math.max(Math.hypot(Math.max(0, Math.abs(x - at[0]) - w + 0.6), Math.max(0, Math.abs(y - at[1]) - t + 0.6)) - 0.6, z - at[2], at[2] - 4.6 - z) * 0.9; } });
  g.sub(rbox([1.6, 1.0, 1.0], add(at, [0, 0, -4.6]), 0.3), 0.15); g.add(cone(add(at, [-0.75, 0.1, 0.25]), add(at, [0.75, 0.1, 0.25]), 0.42, 0.42), 0.3); g.add(cone(add(at, [0, 0.1, 0.2]), add(at, [0, 2.0, 1.6]), 0.4, 0.4), 0.2); g.add(ell([0.6, 0.6, 0.6], add(at, [0, 0, -4.7])));
  S.surface('bell', g, { tris: 560, crease: 0.6, ao: 0.4, whole: true, skin: only('bell'), paint: (p, n, { cav, ridge }) => ({ m: 'bronze', s: 0.54 - 0.6 * cav + 0.4 * (ridge - 0.28) + 0.2 * n[2] - 0.12 * n[0] + 0.3 * ss(0.5, 0.95, -n[1] * 0.8 + n[2] * 0.4) }) });
}

/** The stub of a tail: a fat lock hanging off the rump. */
function tail(S, R) {
  const f = field([-4, 13.4, 13], [4.6, 23, 28.6], 0.24); f.add(cone([0.4, 17.0, 24.8], [0.4, 19.2, 18.4], 2.3, 2.0)); wool(f, R, { c: [0.4, 18.4, 21.4], r: [2.3, 2.4, 4.6], n: 16, L: 5.0, W: 1.3, curl: 0.5, puff: 0.4, k: 0.4, fine: 0.75, tuck: 0.6 });
  S.surface('tail', f, { tris: 460, crease: 1.0, ao: 0.4, whole: true, skin: (p) => { const w = ss(25.4, 22.6, p[2]); return [['body', 1 - w], ['tail1', w]]; }, paint: fleece(24, 16, { hi: 0.8, depth: 0.14, deep: 0.5 }) });
}

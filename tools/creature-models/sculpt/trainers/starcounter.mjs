// The Starcounter (Sky-Shrine, Skyrend Peak): her order has counted the stars for three hundred years, and every chart it draws
// holds fewer of them. About thirty-five; walks the passes at night, calm, a little amused, already knowing what you came to ask.
//
// Reads as: a big thin brass astrolabe standing behind head and shoulders, a hip-long fall of moon-white hair on brown skin, wide
// bell sleeves, a long robe that runs from ink blue to violet and stands open over a pale one, a staff with a lens in a crescent.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, SKIN, SIDES, across, add, cloth, cone, cross, dot, ell, lerp3, mix, mul, onto, only, person, plan, rbox, rng, sg, spline, ss, sub, unit, wind } from './_human.mjs';

export const P = plan({ wide: 0.98, legs: 1.08, torso: 1.03, head: 1.03, limb: 0.95 });
{ // a longer neck than the plan gives: the head and what sits on it go up together (P.h works from P.C itself)
  const up = 0.5; P.C[2] += up; P.J.head[2] += up * 0.5; P.J.mouth[2] += up;
  for (const s of SIDES) { P.J.eye[s][2] += up; P.J.brow[s][2] += up; }
}
const { J } = P;
const DG = Math.PI / 180;

/** Where the astrolabe stands and turns, and where the staff is held (both also pivots in the rig). */
export const ASTRO = (() => { const at = [0, 6.5, 35.9]; const R = 9.1; const lean = 4; const p = (deg) => { const a = deg * DG; const c = Math.cos(a) * R; return [Math.sin(a) * R, at[1] + c * Math.sin(lean * DG), at[2] + c * Math.cos(lean * DG)]; }; return { at, R, R2: 7.15, lean, pin: { L: p(126), R: p(-123) } }; })();
export const STAFF = { at: [-9.6, -2.6, 23.2], foot: 0.1 };
/** The frame of a hand at rest (as T.hand builds it): thumb, palm, fingers. The rig turns it, the staff sits in it. */
export const handAxes = (s) => { const z = unit(sub(J.wrist[s], J.elbow[s])); const fwd = across([0, -1, 0], z); const inw = cross(z, fwd); const palm = mul(inw, dot(inw, [-sg(s), 0, 0]) < 0 ? -1 : 1); return [fwd, palm, z]; };
export const GRIP = (() => { const [x, y, z] = handAxes('R'); return add(J.wrist.R, add(add(mul(x, 0), mul(y, 0.74)), mul(z, 1.72))); })();
/** The pivots of everything that hangs. */
export const HANG = {
  hair1: [0, 4.3, 31.5], hair2: [0, 3.7, 25.6], hair3: [0, 3.7, 20.4],
  sleeveL: J.wrist.L, sleeveR: J.wrist.R, robeL: [3.0, -0.8, 20], robeR: [-3.0, -0.8, 20], robeB1: [0, 2.2, 20], robeB2: [0, 4.0, 11.5], orbs: [-3.1, -1.5, 20.4],
};

const blend = (a, b, t) => `#${[1, 3, 5].map((i) => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('')}`;
const INK = [[0, '#080c2a'], [0.3, '#131f58'], [0.55, '#20348c'], [0.8, '#3c55b8'], [1, '#7c92e0']];
const VIOLET = [[0, '#2e0838'], [0.3, '#621678'], [0.55, '#9630aa'], [0.8, '#bd5cd0'], [1, '#e6a6ee']];
const STEPS = 9;
export const RAMPS = {
  ...BASE, skin: SKIN.brown,
  // whites lean warm and golds orange: the game's noon light is cool and pulls yellow to green
  hair: [[0, '#64508e'], [0.25, '#a18cc2'], [0.5, '#d9c9e2'], [0.75, '#fff1e6'], [1, '#fff8ea']],
  iris: [[0, '#3f1604'], [0.35, '#b0590a'], [0.7, '#f7a81c'], [1, '#ffe694']],
  lip: [[0, '#3c1218'], [0.5, '#7c2f36'], [1, '#b4555a']],
  moon: [[0, '#785f86'], [0.28, '#b89fb6'], [0.55, '#ecd9d2'], [0.8, '#fff0da'], [1, '#fff8e6']],
  mist: [[0, '#5e4884'], [0.28, '#9c84ba'], [0.55, '#d3c0de'], [0.8, '#efe0ec'], [1, '#fff4f0']],
  brass: [[0, '#4a220e'], [0.3, '#96501a'], [0.55, '#d68628'], [0.78, '#ffb446'], [1, '#ffe29c']],
  lilac: [[0, '#46286e'], [0.3, '#7a52a6'], [0.55, '#ae82d2'], [0.8, '#d2aeea'], [1, '#efdcfa']],
  gold: [[0, '#5c280c'], [0.3, '#b25e14'], [0.55, '#ee8e24'], [0.78, '#ffb842'], [1, '#ffe49c']],
  wood: [[0, '#1c0e14'], [0.35, '#3a1d22'], [0.6, '#5c3230'], [0.85, '#885246'], [1, '#b57d66']],
  boot: [[0, '#7a6278'], [0.3, '#bca2a8'], [0.55, '#ead5c8'], [0.8, '#ffeeda'], [1, '#fff8e8']],
  lens: [[0, '#8a3c10'], [0.4, '#ea9030'], [0.7, '#ffcf6c'], [1, '#fff6d2']],
  gem: [[0, '#4a1c86'], [0.5, '#9a55e0'], [0.8, '#cfa0ff'], [1, '#f6e6ff']],
  gem2: [[0, '#123a86'], [0.5, '#3a8ae0'], [0.8, '#8cd0ff'], [1, '#e8faff']],
  ...Object.fromEntries(Array.from({ length: STEPS }, (_, i) => [`robe${i}`, INK.map(([t, c], k) => [t, blend(c, VIOLET[k][1], i / (STEPS - 1))])])),
};
/** The robe's own colour at height z: ink on the shoulders, violet at the hem. */
const dye = (z) => `robe${Math.max(0, Math.min(STEPS - 1, Math.round(ss(25.5, 7, z) * (STEPS - 1))))}`;

export function make({ ramps = {} } = {}) {
  const RP = { ...RAMPS, ...ramps };
  const S = sculpture(RP); const T = person(S, P, RP); const K = T.M; const R = rng(29); const j = (a) => (R() * 2 - 1) * a;
  const loc = (p) => ({ p: mul(sub(p, P.C), 1 / P.k) });   // a world point for T.lock

  // ---- face: heavy lids over gold eyes, one corner of the mouth knows more than the other
  T.head({ jaw: 0.86, chin: 0.92, cheek: 0.86, nose: 0.95, blush: 0.3, neckR: 0.98, long: 0.14, tris: 1900 });
  for (const s of SIDES) { T.eye(s, { w: 1.2, h: 1.29, lid: 0.43, shut: true, tilt: 0.14, lash: 0.3, wing: 0.42, irisR: [0.86, 1.1], look: [-0.06, 0.08] }); T.brow(s, { m: 'hair', tone: 0.52, z: 1.72 + (s === 'L' ? 0.14 : 0), w: 0.17, arch: 0.34, tilt: 0.1, from: 0.8, to: 3.05 }); }
  T.fan('mouth fill', { cx: 0.04, cz: -2.86, n: 18, rings: 1, lift: 0.05 * P.k, joint: 'mouth', inside: (x, z) => Math.abs(x) < 0.5 && z < -2.66 + 0.3 * x * x && z > -2.98 + 0.75 * x * x, paint: () => ({ m: 'lip', s: 0.72 }) });
  T.mouth({ w: 0.82, z: -2.68, curve: 0.2, skew: 0.07, th: 0.085, lower: false, m: 'lip', s: 0.1 });
  const starIn = (cx, cz, r, n = 4, inner = 0.36) => (x, z) => { const a = Math.atan2(x - cx, z - cz); const f = Math.abs((((a / (Math.PI * 2)) * n + 100.5) % 1) - 0.5) * 2; return Math.hypot(x - cx, z - cz) < r / (1 + (1 / inner - 1) * Math.min(1, f) ** 0.8); };
  T.fan('brow star', { cx: 0, cz: 2.35, n: 32, rings: 1, lift: 0.07, joint: 'head', inside: starIn(0, 2.35, 0.78), R: 1, paint: () => ({ m: 'gold', s: 0.8, glow: 0.12 }) });
  for (const [i, [x, z, r]] of [[2.05, -2.05, 0.17], [2.6, -1.92, 0.13]].entries()) T.fan(`cheek dot${i}`, { cx: x, cz: z, n: 10, rings: 1, lift: 0.06, joint: 'head', inside: (a, b) => Math.hypot(a - x, b - z) < r, paint: () => ({ m: 'gold', s: 0.74, glow: 0.1 }) });

  // ---- hair: a centre parting, combed down both sides, one long curtain gathered in gold below the hips
  const backW = (p) => { const z = p[2]; const a = ss(35.4, 31, z); const b = ss(27.6, 23.8, z); const c = ss(22, 18.6, z); return [['head', 1 - a], ['hair1', a * (1 - b)], ['hair2', a * b * (1 - c)], ['hair3', a * b * c]]; };
  const frontW = (p) => { const a = ss(33.6, 28.6, p[2]); return [['head', 1 - a], ['chest', a]]; };
  T.scalp({ tris: 360, th: 0.24, front: 2.9, temple: 0.9, nape: -3.6, s: 0.5, paint: (p, n) => ({ m: 'hair', s: 0.64 + 0.1 * n[2] }) });
  // the curtain: one combed mass, its strands are grooves
  const comb = (a, t) => 0.05 * Math.sin(a * 11 + 0.6 * Math.sin(t * 6)) + 0.03 * Math.sin(a * 17 + 2 + t * 3);
  const CU = { p: [[0, 3.4, 38], [0, 4.4, 35], [0, 4.2, 31.4], [0, 3.75, 28], [0, 3.65, 24.4], [0.1, 3.75, 21], [0.15, 3.8, 18.4]], w: [[3.4], [4.0], [3.95], [3.6], [2.95], [1.95], [0.62]], t: [[1.0], [1.05], [1.0], [0.92], [0.9], [0.85], [0.6]] };
  const curtainAt = (x, z, lift = 0.1) => { let t = 0; let w = 1; for (let i = 0; i < 24; i++) { const m = (t + w) / 2; if (spline(CU.p, m)[2] > z) t = m; else w = m; } const c = spline(CU.p, t); const W = spline(CU.w, t)[0]; const q = Math.min(0.97, Math.abs(x)); return [c[0] + x * W, c[1] + spline(CU.t, t)[0] * Math.sqrt(1 - q * q) + lift, z]; };   // x: -1..1 across it
  S.sweep('curtain', { pts: CU.p, seg: 11, sides: 14, up: [0, 1, 0], round: 0.75, ao: 0.4, caps: false, skin: backW, width: (t) => spline(CU.w, t)[0], thick: (t) => spline(CU.t, t)[0], bump: (t, a) => comb(a * 0.5, t) - 0.05,
    paint: ({ t, a, top, side }) => ({ m: 'hair', s: 0.56 + 2.0 * comb(a * 0.5, t) + 0.1 * top - 0.16 * Math.abs(side) ** 3 - 0.12 * ss(0.7, 1, t) }) });
  const L = (n, path, o = {}) => T.lock(`hair ${n}`, { path, tone: 0.1 + j(0.035), base: 0.46, end: 0.62, shine: 0.2, groove: 0.16, tip: 2.2, seg: 13, ...o });
  // over the skull: from the parting down and back, lying on the curtain and thinning out along it
  const part = (o, q) => { const e = mix(46, 114, q); return e < 90 ? [o * 0.01, e, 0.34] : [180 - o * 0.01, 180 - e, 0.34]; };   // q 0 the brow .. 1 behind the crown
  // u runs from her left temple round the back to the right one, v from the parting to the gold tie: every strand is one line from top to tail
  const paths = new Map(); const pathOf = (u) => { let q = paths.get(u); if (q) return q; const o = u < 0.5 ? 1 : -1; const w = 1 - Math.abs(u - 0.5) * 2; const a = mix(56, 180, w ** 0.9); const x = o * Math.cos(w * Math.PI * 0.5) ** 0.9 * 0.97;   // w 0 at the temple, 1 behind
    q = [part(o, 0.06 + 0.96 * w), [o * mix(34, 180, w ** 0.9), mix(54, 57, w), 0.5], [o * mix(50, 180, w ** 0.95), 38, 0.5], [o * a, 14, 0.62], [o * mix(a, 180, 0.08), -10, 0.86]].map((p) => T.scalpAt(...p).p);
    for (const z of [32.6, 30, 27, 24, 21, 18.5]) q.push(curtainAt(x, z, 0.02)); paths.set(u, q); return q; };
  const strandAt = (u, v) => { const g = (u + 0.012 * Math.sin(v * 7 + u * 20)) * 17 + 0.35 * Math.sin(u * 23); const k = g - Math.floor(g); const id = Math.floor(g); return { r: Math.max(0, 1 - Math.abs(2 * k - 1) ** 2.6), id: Math.abs(Math.sin(id * 12.9898 + 4.1) * 43758.5453) % 1 }; };
  const away = (p) => unit(lerp3(unit([p[0] * 0.35, 1, 0]), unit(sub(p, add(P.C, [0, 0.6, 0]))), ss(32, 37, p[2])));
  const maneAt = (u, v) => { const p = spline(pathOf(u), v); const q = strandAt(u, v); return add(p, mul(away(p), (0.2 * q.r + 0.1 * q.id) * (0.45 * ss(0, 0.12, v) + 0.55 * ss(0.22, 0.42, v)) * (1 - 0.4 * ss(0.85, 1, v)))); };
  const manePaint = (u, v) => { const q = strandAt(u, v); return { m: 'hair', s: 0.41 + mix(0.12, 0, ss(0, 0.3, v)) + (0.24 * q.r + 0.13 * (q.id - 0.5)) * mix(0.55, 1, ss(0, 0.3, v)) + 0.12 * Math.exp(-(((v - 0.24 - 0.02 * q.id) / 0.05) ** 2)) - 0.08 * ss(0.8, 1, v) }; };
  // one surface from the parting to the tie, outside only (the curtain lies under it), kept fine: cut down hard the crown goes to facets
  K.sheet('mane', { nu: 78, nv: 24, tris: 2720, error: 0.02, colour: 0.4, rim: 0, back: false, thick: () => 0.15, ao: 0.4, out: away, skin: backW, at: maneAt, paint: ({ u, v }) => manePaint(u, v) });
  T.tube('parting', [0, 0.25, 0.5, 0.75, 1].map((q) => T.scalpAt(...((e) => (e < 90 ? [0, e, 0.24] : [180, 180 - e, 0.24]))(mix(44, 118, q))).p), { r: 0.26, seg: 9, sides: 4, m: 'hair', s: 0.42, up: [1, 0, 0], ao: 0.2, skin: only('head') });
  for (const o of [1, -1]) {
    // the front: a wing along the hairline and over the temple, and a long lock down each side of the face
    L(`wing${o}`, [[-o * 2, 56.5, 0.12], [o * 9, 56, 0.4], [o * 28, 47, 0.46], [o * 50, 27, 0.5], [o * 69, 2, 0.55], [o * 80, -22, 0.5], loc([o * 4.0, 0.6, 30.6])], { W: 1.4, T: 0.36, seg: 14, full: 0.3, root: 0.86, base: 0.6, skin: backW, ring: 0.3 });
    const k = o > 0 ? 0 : 1.6;
    L(`face${o}`, [[-o * 1.6, 42, 0.3], [o * 8, 41, 0.62], [o * 25, 32, 0.66], [o * 46, 16, 0.74], [o * 57, -10, 0.72], loc([o * 3.8, -2.35, 32.4]), loc([o * 3.4, -2.85, 28.8]), loc([o * 2.85, -3.15, 25.2 + k])], { W: 1.0, T: 0.48, seg: 17, full: 0.26, root: 0.84, base: 0.58, skin: frontW, tip: 2.6, tone: 0.16, ring: 0.2 });
  }
  // the tail below the tie
  const tie = [0.15, 3.8, 18.3];
  for (const [i, [x, y, z, w]] of [[0.1, 4.5, 12.4, 0.8], [-0.95, 4.2, 14, 0.52], [1.1, 4.3, 13.4, 0.55], [0.35, 5.0, 14.4, 0.5]].entries()) S.sweep(`tail ${i}`, { pts: [tie, lerp3(tie, [x * 1.5, y + 0.2, z], 0.42), [x, y, z]], seg: 7, sides: 5, up: [0.1, 1, 0], round: 0.6, ao: 0.35, caps: false, skin: only('hair3'), width: (t) => w * (0.6 + 0.6 * ss(0, 0.35, t)) * Math.max(0.02, 1 - t ** 2.4), thick: (t) => 0.5 * w * (0.7 + 0.4 * ss(0, 0.3, t)) * Math.max(0.03, 1 - t ** 2.4), paint: ({ t, top }) => ({ m: 'hair', s: 0.58 + 0.2 * t + 0.12 * top }) });
  for (const [i, dz] of [0.35, -0.2].entries()) T.cuff(`tie ${i}`, add(tie, [0, 0, dz]), [0, 0, 1], [0.78, 0.74], { w: 0.24, t: 0.2, m: 'gold', s: 0.62, n: 9, sides: 4, skin: only('hair3') });
  // two thin plaits beside the front locks, closed with a gold bead
  const plait = (n, pts, w = 0.36) => { const N = 9;
    for (const k of [0, 1]) S.sweep(`plait ${n}${k}`, { pts: Array.from({ length: 25 }, (_, i) => { const t = i / 24; const p = spline(pts, t); const a = t * N * Math.PI + k * Math.PI; return add(p, [Math.sin(a) * w * 0.55, Math.sin(a * 2) * 0.1, 0]); }), seg: 21, sides: 4, up: [0, -1, 0], round: 0.9, ao: 0.4, caps: false, skin: frontW, width: () => w * 0.62, thick: () => w * 0.6, paint: ({ t, top, side }) => ({ m: 'hair', s: 0.52 + 0.24 * top - 0.1 * Math.abs(side) + 0.1 * Math.cos(t * N * Math.PI * 2) }) });
    const e = pts[pts.length - 1]; T.ball(`bead ${n}`, add(e, [0, 0, -0.1]), 0.42, { m: 'gold', s: 0.6, skin: frontW, seg: 7, rings: 4 });
    K.star(`plait star ${n}`, { at: add(e, [0, -0.1, -0.95]), out: [0, -1, 0.1], up: [0, 0, 1], r: 0.62, inner: 0.42, points: 5, h: 0.16, m: 'gold', s: 0.85, skin: frontW }); };
  plait('L', [T.scalpAt(66, 10, 1.05).p, [4.55, -1.7, 33.6], [4.2, -2.2, 30.4], [4.0, -2.75, 27.6]]);
  plait('R', [T.scalpAt(-66, 10, 1.05).p, [-4.55, -1.7, 33.6], [-4.2, -2.2, 31.4], [-4.0, -2.6, 29.4]]);
  // star pins: a big one over her left temple, two small ones behind it
  for (const [i, [a, e, l, r]] of [[44, 33, 1.24, 1.05], [60, 21, 1.2, 0.62], [28, 45, 1.16, 0.55]].entries()) { const q = T.scalpAt(a, e, l); K.star(`pin ${i}`, { at: q.p, out: q.n, up: [0.25, 0, 1], r, inner: 0.42, points: 5, h: 0.24, m: 'gold', s: 0.86, lo: 0.4, glow: 0.05, skin: only('head') }); }

  // ---- the body under the robes, and the crossed collar
  T.garment('throat', { lo: [-3, -2.6, 26], hi: [3, 2.4, 33], tris: 240, m: 'skin', ao: 0.4, skin: T.near(['chest', 'neck']), add: [[ell([2.6, 1.55, 2.6], [0, -0.05, 27.4]), 0], [cone([0, 0.35, 28.4], [0, 0.42, 31.1], 1.15, 1.0), 1.5]], paint: (p, n, { cav }) => ({ m: 'skin', s: 0.76 - 0.4 * cav }) });
  for (const [i, [z, w, m]] of [[31.35, 0.3, 'robe1'], [31.04, 0.11, 'gold']].entries()) T.cuff(`choker ${i}`, [0, 0.42, z], [0, 0.03, 1], 1.03, { w, t: i ? 0.13 : 0.1, m, s: 0.62, n: 12, sides: 4, skin: only('neck') });
  K.star('choker star', { at: [0, -0.82, 31.35], out: [0, -1, 0], up: [0, 0, 1], r: 0.42, inner: 0.4, points: 4, h: 0.14, m: 'gold', s: 0.85, back: false, skin: only('neck') });
  const vee = (z, base = 25.6, k = 0.44) => k * Math.max(0, z - base);
  const trunk = T.near(['root', 'chest']); const W0 = [ell([2.55, 1.85, 3.2], [0, 0.05, 21.6]), 0]; const W1 = [ell([3.05, 2.05, 3.1], [0, 0.02, 25.8]), 1.8]; const W2 = [cone([-3.0, 0.35, P.shZ - 0.55], [3.0, 0.35, P.shZ - 0.55], 1.28), 1.5];
  const robe = T.garment('robe', { lo: [-5.6, -3.4, 18.4], hi: [5.6, 3.6, 31.6], h: 0.2, tris: 800, hollow: 0.5, m: 'robe0', skin: T.near(['root', 'chest', 'arm*']),
    add: [W0, W1, W2, ...SIDES.map((s) => [cone(J.shoulder[s], lerp3(J.shoulder[s], J.elbow[s], 0.1), 1.28, 1.2), 1.1])],
    folds: (x, y, z) => 0.07 * Math.sin(Math.abs(x) * 2.4 + z * 1.5) * ss(28.5, 26, z) * ss(20, 22, z),
    cut: (x, y, z) => Math.max(20.4 - z, y < 0.4 ? Math.min(vee(z) - Math.abs(x), 0.6) * 0.9 : -1, Math.hypot(x / 1.75, (y - 0.4) / 1.5) < 1 && z > 29 ? 0.3 : -1),
    paint: (p, n, q) => cloth(dye(p[2]), { s: 0.62, cav: 0.8 })(p, n, q) });
  const over = T.garment('over', { build: false, lo: [-5.6, -4, 17.5], hi: [5.6, 4.4, 32.4], h: 0.22, add: [W0, W1, W2, [cone([0, 0.35, 29.4], [0, 0.35, 30.2], 1.5, 1.2), 1.2]] });
  // three collars, one inside the other: moon, lilac, ink with a gold edge; her left side lies over the right one
  const press = (p) => { let q = p; for (let i = 0; i < 9; i++) q = sub(q, mul(over.grad(...q), Math.max(-0.8, Math.min(0.8, over.at(...q))))); return { p: q, n: over.grad(...q, 0.4) }; };
  for (const o of [-1, 1]) {
    const line = [[o * 0.1, 2.2, 30.25], [o * 1.1, 1.6, 30.4], [o * 1.42, 0.1, 30.1], [o * 1.02, -1.5, 28.35], [o * 0.3, -2.1, 26.3], [-o * 0.75, -2.1, 23.6], [-o * 1.15, -2.1, 22.2]]; const N = 16;
    const row = Array.from({ length: N + 1 }, (_, i) => { const c = press(spline(line, i / N)); const tan = unit(sub(spline(line, Math.min(1, i / N + 0.02)), spline(line, Math.max(0, i / N - 0.02)))); return { ...c, side: mul(unit(cross(tan, c.n)), o) }; });
    const sgn = dot(row[10].side, [o, 0, 0]) < 0 ? -1 : 1;
    for (const [m, b0, b1, h, sh] of [['moon', 0, 0.62, 0.16, 0.74], ['lilac', 0.52, 1.12, 0.3, 0.56], ['robe1', 1.02, 1.78, 0.44, 0.6], ['gold', 1.16, 1.36, 0.53, 0.68]]) {
      const v = []; const I = []; const prof = [[b0, h - 0.4], [b0, h], [(b0 + b1) / 2, h + 0.05], [b1, h - 0.02], [b1, h - 0.6]];
      row.forEach((c, i) => { const z = c.p[2]; const top = (o > 0 ? 0.52 * ss(27.8, 25.8, z) * ss(22.9, 24, z) : 0) - 0.2 * ss(24.4, 23, z); const wide = 1 - 0.18 * ss(27, 24, z);
        const q = prof.map(([x, y]) => { const e = press(add(c.p, mul(c.side, sgn * x * wide))); return add(e.p, mul(e.n, Math.max(0.02, y + top))); });
        q.forEach((p, k) => { const n = k === 0 ? mul(c.side, -sgn) : k === 4 ? mul(c.side, sgn) : c.n; const e = press(p); v.push({ p, n: k === 0 || k === 4 ? n : unit(add(e.n, mul(c.side, sgn * (k - 2) * 0.25))), m, s: sh + [-0.16, 0.08, 0.02, -0.06, -0.2][k] + 0.04 * Math.sin(i * 1.3), skin: trunk(p), ao: 0.3 }); }); });
      for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const c = i * 5 + k; I.push(c, c + 1, c + 5, c + 1, c + 6, c + 5); }
      wind(v, I); K.push(`collar ${m}${o}`, v, I, {});
    }
  }

  // ---- the sash: moon white between gold bands, a cord round the middle, a big knot on her left
  const hip = only('root'); const waist = T.near(['root', 'chest'], 2.2);
  T.ring('sash', over, { z: 21.5, w: 1.75, t: 0.34, off: 0.24, m: 'moon', s: 0.68, n: 21, sides: 8, round: 0.35, skin: waist, paint: ({ top, side, t }) => ({ m: 'moon', s: 0.7 + 0.08 * top - 0.12 * Math.abs(side) + 0.07 * Math.sin(side * 9 + Math.sin(t * 19) * 0.8) }) });
  for (const [i, [z, w]] of [[22.7, 0.24], [20.3, 0.24], [21.5, 0.17]].entries()) T.ring(`sash band ${i}`, over, { z, w, t: i === 2 ? 0.16 : 0.2, off: i === 2 ? 0.56 : 0.4, m: 'gold', s: 0.6, n: 20, sides: 4, skin: waist });
  const kn = onto(over, [1.2, -7, 21.3], [0, 1, 0], 0.95); const knW = hip;
  T.ball('knot', kn, 0.98, { m: 'moon', s: 0.62, out: [0.1, -1, 0.1], flat: 0.72, seg: 10, rings: 6, skin: knW, paint: (c) => ({ m: 'moon', s: 0.64 + 0.1 * c[1] + 0.1 * Math.sin(c[0] * 7 + c[1] * 2) }) });
  T.cuff('knot loop A', add(kn, [1.45, 0.1, 0.5]), unit([-0.4, -0.35, 1]), [1.25, 0.5], { w: 0.72, t: 0.16, m: 'moon', s: 0.68, n: 14, sides: 5, skin: knW });
  T.cuff('knot loop B', add(kn, [-1.2, 0.1, 0.25]), unit([0.3, -0.35, 1]), [0.9, 0.42], { w: 0.55, t: 0.16, m: 'moon', s: 0.64, n: 12, sides: 5, skin: knW });
  T.cuff('knot cord', kn, unit([1, 0, 0.12]), [0.8, 1.06], { w: 0.2, t: 0.14, m: 'gold', s: 0.62, n: 12, sides: 5, skin: knW });

  // ---- the skirts. Each is one sheet round the hips: ang(u, v) round from the front (0) over her left (90), z down from the sash
  const skirt = ({ a0, a1, top = 20.6, hem, rx, ry, back = 0, folds = 0.3, n = 9, ph = 0, open = 0, pw = 1.15 }) => (u, v) => {
    const g = open * ss(0.05, 1, v); const a = mix(a0 + g, a1 - g, u); const c = Math.cos(a * DG); const s = Math.sin(a * DG);
    const f = v ** pw; const w = folds * (0.15 + 0.85 * v) * (Math.sin((a * n) * DG + ph) * 0.6 + 0.4 * Math.sin(a * (n * 0.55 + 0.6) * DG + ph * 2.1)) * ss(0, 0.2, v);
    const x = mix(rx[0], rx[1], f) + w; const y = mix(ry[0], ry[1], f) + w + back * f * ss(0.2, -1, c);
    const zb = typeof hem === 'function' ? hem(a) : hem;
    return [s * x, -c * y + 0.12, mix(top, zb, v) + 0.12 * Math.sin(a * n * DG + ph) * v];
  };
  const normal = (at, u, v, away = [0, 0.1, 0]) => { const e = 0.004; const p = at(u, v); const n = unit(cross(sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v)), sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e))))); return dot(n, [p[0] - away[0], p[1] - away[1], 0]) < 0 ? mul(n, -1) : n; };
  /** A flat band along a line on a sheet: line(t) => [u, v], standing `lift` off it. */
  const band = (name, at, line, { w, t = 0.08, lift = 0.12, n = 30, sides = 5, m, s = 0.66, skin, round = 0.6, inward = 0, closed = false }) => {
    const q = Array.from({ length: n + 1 }, (_, i) => { const [u, v] = line(i / n); const nn = normal(at, u, v); return { p: add(at(u, v), mul(nn, lift - inward)), n: nn }; });
    S.sweep(name, { pts: q.map((x) => x.p), seg: n, sides, round, caps: !closed, ao: 0.25, skin, width: typeof w === 'function' ? w : () => w, thick: t, up: (x) => spline(q.map((y) => y.n), x), paint: ({ top, side }) => ({ m, s: s + 0.1 * top - 0.1 * Math.abs(side) ** 3 }) });
  };
  // the pale inner robe, wrapped over with a slit before her right knee
  const slit = -26;
  const inner = skirt({ a0: slit - 6, a1: slit + 366, hem: (a) => { const d = Math.abs(((a - slit + 540) % 360) - 180); return 8.1 + 5.4 * Math.exp(-((d / 30) ** 2)); }, rx: [3.0, 3.75], ry: [2.2, 3.15], folds: 0.18, n: 11, open: 5 });
  const legsW = (p) => { const h = ss(20.4, 16.2, p[2]) * 0.97; const l = ss(-1.7, 1.7, p[0]); return [['root', 1 - h], ['legL', h * l], ['legR', h * (1 - l)]]; };
  K.sheet('inner', { nu: 60, nv: 16, at: inner, thick: (u, v) => mix(0.24, 0.12, ss(0.9, 1, v)), tris: 730, out: (p) => [p[0], p[1], 0], rim: 0, ao: 0.4, skin: legsW, paint: ({ u, v, back }) => ({ m: v > 0.86 && !back ? 'lilac' : 'mist', s: back ? 0.42 : (v > 0.86 ? 0.56 : 0.68) + 0.1 * Math.sin((u * 366 * 11) * DG) * v }) });
  band('inner gold', inner, (t) => [mix(0.004, 0.996, t), 0.845], { w: 0.13, m: 'gold', s: 0.66, n: 34, sides: 4, skin: legsW });
  band('inner hem', inner, (t) => [mix(0.0, 1, t), 1], { w: 0.17, t: 0.17, lift: 0, m: 'moon', s: 0.72, n: 34, sides: 4, skin: legsW });
  // the long outer robe, open in front
  const outer = skirt({ a0: 24, a1: 336, open: 21, top: 20.5, hem: (a) => 2.7 + 2.9 * ss(-0.4, 1, Math.cos(a * DG)), rx: [3.2, 7.0], ry: [2.4, 4.9], back: 2.3, folds: 0.85, n: 8, ph: 0.8, pw: 0.9 });
  const robeW = (p) => { const h = ss(20.2, 15.5, p[2]); const a = Math.atan2(p[0], -p[1] - 0.2) / DG; const b = ss(75, 150, Math.abs(a)); const d = ss(14.5, 8.5, p[2]); const g = 0.35 * (1 - b); return [['root', 1 - h], [p[0] > 0 ? 'robeL' : 'robeR', h * (1 - b) * (1 - g)], [p[0] > 0 ? 'legL' : 'legR', h * (1 - b) * g], ['robeB1', h * b * (1 - d)], ['robeB2', h * b * d]]; };
  K.sheet('outer', { nu: 84, nv: 22, at: outer, thick: (u, v) => mix(0.26, 0.12, ss(0.92, 1, v)), tris: 1550, out: (p) => [p[0], p[1], 0], rim: 0, ao: 0.4, colour: 0.6, skin: robeW, paint: ({ u, v, p, back }) => { const a = mix(24 + 21 * v, 336 - 21 * v, u); const f = Math.sin((a * 8) * DG + 0.8) * 0.6 + 0.4 * Math.sin(a * 5.0 * DG + 1.68); return back ? { m: 'lilac', s: 0.5 - 0.12 * v + 0.05 * f } : { m: dye(p[2]), s: 0.6 + 0.18 * f * v }; } });
  band('hem pale', outer, (t) => [t, 0.985], { w: 0.4, t: 0.36, lift: 0.0, m: 'moon', s: 0.72, n: 45, sides: 4, skin: robeW });
  band('hem gold', outer, (t) => [mix(0.012, 0.988, t), 0.935], { w: 0.12, m: 'gold', s: 0.66, n: 45, sides: 4, skin: robeW, lift: 0.17 });
  for (const [k, u, d] of [['L', 0, 1], ['R', 1, -1]]) { band(`edge pale ${k}`, outer, (t) => [u + d * 0.004, mix(0, 0.99, t)], { w: 0.36, t: 0.32, lift: 0.0, m: 'moon', s: 0.72, n: 14, sides: 4, skin: robeW }); band(`edge gold ${k}`, outer, (t) => [u + d * 0.03, mix(0, 0.935, t)], { w: 0.1, m: 'gold', s: 0.66, n: 14, sides: 4, skin: robeW, lift: 0.17 }); }

  // ---- constellations in gold thread: what is still in the sky over the shrine
  const thread = (name, pts, w = 0.075) => { const v = []; const I = []; const N = 7;
    for (let q = 0; q < pts.length; q++) { const [a, b] = pts[q]; const o = v.length;
      for (let i = 0; i <= N; i++) { const t = mix(0.09, 0.91, i / N); const uv = [mix(a[0], b[0], t), mix(a[1], b[1], t)]; const n = normal(outer, ...uv); const e = 0.01; const tan = unit(sub(outer(mix(a[0], b[0], t + e), mix(a[1], b[1], t + e)), outer(mix(a[0], b[0], t - e), mix(a[1], b[1], t - e)))); const s = cross(n, tan); const p = add(outer(...uv), mul(n, 0.21)); for (const k of [-1, 1]) { const c = add(p, mul(s, k * w)); v.push({ p: c, n, m: 'gold', s: 0.7, glow: 0.06, skin: robeW(c), ao: 0 }); } }
      for (let i = 0; i < N; i++) { const c = o + i * 2; I.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } }
    wind(v, I); K.push(name, v, I, { occludes: false }); };
  const stars = (name, list) => list.forEach(([u, v, r, n = 4], i) => { const nn = normal(outer, u, v); K.star(`${name}${i}`, { at: add(outer(u, v), mul(nn, 0.2)), out: nn, up: [0, 0, 1], r, inner: n === 4 ? 0.34 : 0.45, points: n, h: 0.09, m: 'gold', s: 0.78, glow: 0.14, back: false, skin: robeW }); });
  const sky = (name, pts, links) => { stars(name, pts); thread(`${name} lines`, links.map(([a, b]) => [pts[a], pts[b]])); };
  sky('ladle', [[0.40, 0.40, 0.6], [0.455, 0.5, 0.5], [0.51, 0.47, 0.75, 5], [0.565, 0.58, 0.5], [0.615, 0.52, 0.6], [0.60, 0.72, 0.85, 5], [0.50, 0.74, 0.55], [0.43, 0.68, 0.7]], [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [5, 6], [6, 7]]);
  sky('crook', [[0.055, 0.5, 0.5], [0.10, 0.6, 0.65, 5], [0.075, 0.74, 0.45], [0.145, 0.76, 0.55]], [[0, 1], [1, 2], [1, 3]]);
  sky('reed', [[0.93, 0.6, 0.6, 5], [0.885, 0.7, 0.45], [0.92, 0.8, 0.5]], [[0, 1], [1, 2]]);
  stars('loose', [[0.2, 0.62, 0.42], [0.255, 0.8, 0.5], [0.31, 0.6, 0.35], [0.34, 0.84, 0.4], [0.69, 0.82, 0.42], [0.72, 0.62, 0.5], [0.79, 0.76, 0.4], [0.47, 0.85, 0.32], [0.54, 0.34, 0.32], [0.83, 0.55, 0.36]]);

  // ---- the two ends of the sash, falling over the open front
  const endW = (p) => { const h = ss(20, 15, p[2]); return [['root', 1 - h * 0.92], ['robeL', h * 0.12], ['legL', h * 0.8]]; };
  const steps = [0, 0.1, 0.22, 0.36, 0.5, 0.68, 0.78, 0.785, 0.835, 0.84, 0.9, 0.905, 0.945, 0.95, 1];
  for (const [i, [dx, z, x1, w]] of [[0.35, 8.6, 1.1, 0.85], [-0.45, 11.6, -0.35, 0.72]].entries()) S.sweep(`sash end ${i}`, { pts: [add(kn, [dx * 0.6, 0.1, -0.3]), add(kn, [dx, -0.15, -2.6]), [kn[0] + (dx + x1) / 2, kn[1] - 0.45, mix(kn[2], z, 0.6)], [kn[0] + x1, kn[1] - 0.75 + i * 0.1, z]], seg: 14, sides: 6, ease: (u) => steps[Math.round(u * 14)], up: [0.12, -1, 0], round: 0.5, ao: 0.3, skin: endW, width: (t) => w * mix(0.55, 1, ss(0, 0.4, t)), thick: 0.14, bump: (t, a) => 0.04 * Math.sin(a * 4 + t * 9), paint: ({ t, side }) => ({ m: (t > 0.783 && t < 0.837) || (t > 0.903 && t < 0.947) ? 'gold' : 'moon', s: 0.7 + 0.09 * Math.sin(side * 5 + t * 6) }) });

  // ---- sleeves: narrow on the upper arm, a deep bell from the elbow, pale inside
  for (const s of SIDES) {
    const o = sg(s); const E = J.elbow[s]; const w0 = J.wrist[s]; const A = add(J.shoulder[s], [-o * 0.95, 0.02, 0.15]); const B = add(J.shoulder[s], [o * 0.45, 0, -0.5]);
    const d1 = unit(sub(E, J.shoulder[s])); const d2 = unit(sub(w0, E)); const end = add(w0, mul(d2, 0.25)); const pts = [A, B, lerp3(J.shoulder[s], E, 0.55), E, lerp3(E, end, 0.5), end];
    const at = (u, v) => { const a = u * Math.PI * 2; const c = spline(pts, v); const t = unit(lerp3(lerp3([o, 0, -0.35], d1, ss(0, 0.3, v)), d2, ss(0.45, 0.75, v))); const bk = across([0, 1, 0], t); const la = cross(t, bk); const sn = Math.sin(a); const cs = Math.cos(a);
      const bell = ss(0.5, 1, v); const r = mix(1.5, 1.5, v); const b = sn > 0 ? mix(r, 7.4, bell ** 1.2) : mix(r, 1.42, v); const l = mix(r, 1.72, bell) * (sn > 0 ? 1 - 0.32 * bell * sn ** 2 : 1); const f = 0.16 * bell * Math.sin(a * 5 + v * 5) + 0.07 * (1 - bell) * Math.sin(v * 26 + a * 2) * ss(0.15, 0.35, v);
      return add(c, add(add(mul(la, cs * (l + f)), mul(bk, sn * (b + f))), mul(t, bell * (0.5 * Math.max(0, sn) - 0.35 * Math.max(0, sn) ** 6)))); };
    const mid = (v) => spline(pts, v);
    const sw = (p, q) => { const v = q?.v ?? 1; const u = q?.u ?? 0; const e = ss(0.46, 0.72, v); const h = ss(0.62, 1, v) * ss(0.15, 1, Math.sin(u * Math.PI * 2)) * 0.9; const c = ss(0.14, 0, v); return [['chest', c * 0.6], [`arm${s}`, (1 - e) * (1 - c * 0.6)], [`fore${s}`, e * (1 - h)], [`sleeve${s}`, e * h]]; };
    // K.sheet hands the skin function the vertex without its place on the sheet: find it again from the paint
    const place = new Map(); const key = (p) => p.map((x) => x.toFixed(4)).join();
    K.sheet(`sleeve ${s}`, { nu: 35, nv: 24, at: (u, v) => at(u * 1.03 - 0.015, v), thick: (u, v) => mix(0.22, 0.1, ss(0.88, 1, v)), tris: 620, out: (p) => { const c = [0.1, 0.3, 0.5, 0.7, 0.9].map(mid).sort((a, b) => Math.hypot(...sub(a, p)) - Math.hypot(...sub(b, p)))[0]; return sub(p, c); }, rim: 0, ao: 0.4, colour: 0.6, skin: (p) => sw(p, place.get(key(p))),
      paint: ({ u, v, p, back }) => { place.set(key(p), { u: u * 1.03 - 0.015, v }); const f = Math.sin(u * Math.PI * 10 + v * 5) * ss(0.5, 1, v); return back && v > 0.62 ? { m: 'lilac', s: 0.74 - 0.1 * ss(1, 0.7, v) + 0.06 * f } : { m: `robe${Math.min(STEPS - 1, Math.round(ss(0.35, 1, v) * 6))}`, s: 0.62 + 0.1 * f }; } });
    const rimAt = (v, off) => Array.from({ length: 27 }, (_, i) => { const u = ((i - 1) / 24 + 1) % 1; const p = at(u, v); const n = unit(sub(p, mid(v))); return { p: add(p, mul(n, off)), n, u }; });
    for (const [nm, v, off, w, t, m, n] of [['pale', 0.99, 0, 0.34, 0.24, 'moon', 5], ['gold', 0.92, 0.19, 0.13, 0.1, 'gold', 4]]) { const q = rimAt(v, off); S.sweep(`sleeve ${nm} ${s}`, { pts: q.map((x) => x.p), seg: 26, sides: n, round: 0.6, caps: false, ao: 0.25, up: (t2) => spline(q.map((x) => x.n), t2), width: () => w, thick: t, skin: (p, { t: t2 }) => sw(p, { v, u: ((t2 * 26 - 1) / 24 + 1) % 1 }), paint: ({ top }) => ({ m, s: 0.68 + 0.1 * top }) }); }
    for (const [q, [u, v, rr, n]] of [[0.13, 0.79, 0.62, 5], [0.17, 0.64, 0.36, 4]].entries()) for (const f of [0, 1]) { const uu = f ? 0.5 - u : u; const p = at(uu, v); const e = 0.004; let nn = unit(cross(sub(at(uu + e, v), at(uu - e, v)), sub(at(uu, v + e), at(uu, v - e)))); if (dot(nn, sub(p, mid(v))) < 0) nn = mul(nn, -1); K.star(`sleeve star ${s}${q}${f}`, { at: add(p, mul(nn, 0.17)), out: nn, up: mul(d2, -1), r: rr, inner: n === 4 ? 0.34 : 0.45, points: n, h: 0.07, m: 'gold', s: 0.78, glow: 0.12, back: false, skin: (x) => sw(x, { u: uu, v }) }); }
    // the close sleeve under it, and the hand
    T.garment(`forearm ${s}`, { lo: [Math.min(o * 4.6, o * 9), -2.6, w0[2] - 0.6], hi: [Math.max(o * 4.6, o * 9), 2.8, E[2] + 1.4], h: 0.19, tris: 120, m: 'robe1', skin: T.near([`fore${s}`]), add: [[cone(E, w0, 0.9, 0.66), 0]], paint: cloth('robe1', { s: 0.6 }) });
    T.cuff(`wrist ${s}`, add(w0, mul(d2, -0.35)), d2, 0.8, { w: 0.34, t: 0.16, m: 'gold', s: 0.6, n: 10, sides: 5, skin: only(`fore${s}`) });
    T.hand(s, { curl: s === 'R' ? [0.74, 0.76, 0.78, 0.8] : [0.12, 0.2, 0.28, 0.34], thumb: s === 'R' ? 0.85 : 0.15, tris: 440 });
  }

  // ---- legs, soft white boots with gold ties
  for (const s of SIDES) {
    const o = sg(s); const k = J.knee[s]; const a = J.ankle[s];
    T.garment(`leg ${s}`, { lo: [Math.min(o * 0.2, o * 4.8), -2.6, 5.4], hi: [Math.max(o * 0.2, o * 4.8), 2.6, 18.6], h: 0.22, tris: 180, m: 'robe1', skin: T.near([`leg${s}`, `shin${s}`]), add: [[cone(lerp3(J.hip[s], k, 0.36), k, 1.12, 1.05), 0], [cone(k, add(a, [0, 0, 2.6]), 1.14, 1.0), 0.6]], paint: cloth('robe1', { s: 0.56 }) });
    const b = T.boot(s, { m: 'boot', top: 7.6, r: 1.5, r0: 1.22, wide: 0.94, len: 0.98, toe: 0.98, tris: 440, folds: (x, y, z) => 0.1 * ss(1.9, 3, z) * ss(7.2, 5.6, z) * Math.sin(z * 3.4 + y * 1.1 + x * 0.5), paint: cloth('boot', { s: 0.68, cav: 0.8, ridge: 0.35 }), sole: 'lilac' });
    const w = b.place.p; const sk = only(`shin${s}`);
    T.cuff(`boot top ${s}`, w([0, 0.1, 7.5]), [0, 0, 1], 1.56, { w: 0.4, t: 0.2, m: 'lilac', s: 0.6, n: 12, sides: 5, skin: sk });
    T.cuff(`boot tie ${s}`, w([0, 0.05, 6.35]), [0, 0, 1], 1.5, { w: 0.13, t: 0.13, m: 'gold', s: 0.64, n: 12, sides: 4, skin: sk });
    T.cuff(`boot strap ${s}`, w([0, 0.1, 2.75]), unit([0, -0.35, 1]), [1.32, 1.38], { w: 0.17, t: 0.14, m: 'gold', s: 0.64, n: 12, sides: 4, skin: T.near([`shin${s}`, `foot${s}`]) });
    for (const q of [-1, 1]) T.tube(`boot lace ${s}${q}`, [w([-q * 1.1, -0.95, 3.0]), w([0, -1.42, 4.6]), w([q * 1.25, -0.85, 6.3])], { r: 0.12, seg: 7, sides: 4, m: 'gold', s: 0.62, skin: sk });
  }

  // ---- the astrolabe on its frame
  const { at: C, R: R1, R2, lean } = ASTRO; const hub = only('astro'); const frame = only('chest');
  const F = { X: [1, 0, 0], Y: unit([0, Math.sin(lean * DG), Math.cos(lean * DG)]) }; F.N = unit(cross(F.X, F.Y));   // N looks forward
  const plane = (X, Y, r) => (deg, q = 0, n = 0) => { const a = deg * DG; const N = unit(cross(X, Y)); return add(C, add(add(mul(X, Math.sin(a) * (r + q)), mul(Y, Math.cos(a) * (r + q))), mul(N, n))); };   // deg from the top, towards her left
  const hoop = (name, pt, N, { w, t, m = 'brass', s = 0.6, seg = 44 }) => S.sweep(name, { pts: Array.from({ length: 43 }, (_, i) => pt((i - 1) * 9)), seg, sides: 6, round: 0.25, caps: false, ao: 0.15, skin: hub, up: () => N, width: () => w, thick: t, paint: ({ top, side, t: u }) => ({ m, s: s + 0.1 * Math.abs(top) + 0.26 * ss(0.55, 1, Math.abs(side)) + 0.1 * Math.sin(u * Math.PI * 4 + 1) }) });
  const big = plane(F.X, F.Y, R1); hoop('ring 1', big, F.N, { w: 0.5, t: 0.17 });
  const tw = 14 * DG; const ax = add(mul(F.X, Math.cos(0.55)), mul(F.Y, Math.sin(0.55))); const ay = unit(cross(F.N, ax)); const ay2 = add(mul(ay, Math.cos(tw)), mul(F.N, Math.sin(tw))); const N2 = unit(cross(ax, ay2));
  const X2 = add(mul(ax, Math.cos(0.55)), mul(ay2, -Math.sin(0.55))); const Y2 = add(mul(ax, Math.sin(0.55)), mul(ay2, Math.cos(0.55)));
  const small = plane(X2, Y2, R2); hoop('ring 2', small, N2, { w: 0.34, t: 0.15, seg: 38 });
  // engraved ticks on both faces of the big ring: a long one each 30 degrees
  { const v = []; const I = []; for (const f of [1, -1]) for (let i = 0; i < 60; i++) { const a = i * 6; const long = i % 5 === 0; const h = long ? 0.36 : 0.2; const w = long ? 0.55 : 0.32; const n = mul(F.N, f); const c = v.length; for (const [da, q] of [[-w, -h], [w, -h], [w, h], [-w, h]]) v.push({ p: big(a + da, q - (long ? 0 : 0.12), f * 0.2), n, m: 'ink', s: 0.25, ao: 0, skin: hub() }); I.push(c, c + 1, c + 2, c, c + 2, c + 3); } wind(v, I); K.push('ticks', v, I, { occludes: false }); }
  // the pins that carry the small ring
  for (const [i, k] of [1, -1].entries()) T.tube(`axle ${i}`, [add(C, mul(ax, k * (R2 - 0.2))), add(C, mul(ax, k * (R1 + 0.75)))], { r: 0.17, seg: 1, sides: 6, m: 'brass', s: 0.6, up: F.N, skin: hub });
  // markers: stars and the phases of the moon, spread unevenly
  const mark = (nm, deg, r, n, pt = big, N = F.N, q = 0) => K.star(`marker ${nm}`, { at: pt(deg, q), out: N, up: sub(pt(deg, 1), pt(deg, 0)), r, inner: n === 4 ? 0.36 : 0.46, points: n, h: 0.36, m: 'gold', s: 0.9, lo: 0.36, glow: 0.12, skin: hub });
  mark('a', 38, 1.75, 5, big, F.N, 0.1); mark('b', -64, 1.15, 5); mark('c', 100, 0.95, 4); mark('d', -22, 0.95, 4, small, N2); mark('e', 76, 0.85, 5, small, N2);
  const moonAt = (nm, deg, r, lit, pt = big) => { for (const f of [1, -1]) { const at = pt(deg, 0, f * 0.12); T.ball(`moon ${nm}${f}`, at, r, { out: mul(F.N, f), flat: 0.34, seg: 10, rings: 4, skin: hub, ao: 0.1, paint: (c) => ({ m: c[0] * f > lit ? 'moon' : 'robe2', s: c[0] * f > lit ? 0.86 : 0.5, glow: c[0] * f > lit ? 0.1 : 0 }) }); } T.cuff(`moon rim ${nm}`, pt(deg), F.N, r * 1.02, { w: 0.24, t: 0.13, m: 'brass', s: 0.66, n: 12, sides: 4, fwd: [0, 0, 1], skin: hub }); };
  moonAt('full', -38, 0.86, -2); moonAt('half', 68, 0.74, 0.02); moonAt('new', -92, 0.66, 0.45);
  // the throne: a loop at the top to hang it by
  T.ball('throne', big(0, 0.55), 0.62, { m: 'brass', s: 0.6, out: F.N, flat: 0.55, seg: 8, rings: 4, skin: hub }); T.cuff('loop', big(0, 1.55), F.N, 0.62, { w: 0.13, t: 0.13, m: 'brass', s: 0.7, n: 10, sides: 4, fwd: [0, 0, 1], skin: hub });
  // charms from the lower rim, clear of the shoulders
  const charm = (nm, deg, l, w, make) => { const p = big(deg, -0.1); const q = add(p, [0, 0, -l]); T.tube(`charm cord ${nm}`, [p, q], { r: 0.07, seg: 2, sides: 4, m: 'gold', s: 0.6, up: [0, 1, 0], skin: w }); make(q, w); };
  charm('a', 119, 2.6, only('charmL'), (q, w) => K.star('charm star', { at: add(q, [0, 0, -0.7]), out: F.N, up: [0, 0, 1], r: 0.95, inner: 0.45, points: 5, h: 0.24, m: 'gold', s: 0.88, skin: w }));
  charm('b', 134, 1.9, only('charmL'), (q, w) => T.ball('charm drop', add(q, [0, 0, -0.55]), 0.62, { m: 'gem2', s: 0.6, skin: w, glow: 0.15, seg: 8, rings: 5 }));
  charm('c', -123, 2.7, only('charmR'), (q, w) => S.sweep('charm moon', { pts: Array.from({ length: 9 }, (_, i) => { const a = (35 + i * 36) * DG; return add(q, [Math.sin(a) * 0.72, 0, -0.8 + Math.cos(a) * 0.72]); }), seg: 9, sides: 5, up: () => F.N, round: 0.6, caps: false, ao: 0.1, skin: w, width: (t) => 0.32 * Math.sin(Math.PI * mix(0.04, 0.96, t)), thick: (t) => 0.22 * Math.sin(Math.PI * mix(0.05, 0.95, t)), paint: ({ top }) => ({ m: 'moon', s: 0.8 + 0.1 * top }) }));
  // the frame: two arms out of the sash, round the hair, and a graduated arc between them
  const grip = 158; for (const o of [1, -1]) { const g = big(o * grip, 0); T.tube(`arm ${o}`, [[o * 1.5, 2.2, 21.2], [o * 2.5, 3.1, 22.4], [o * 3.25, 4.6, 24.6], g], { r: (t) => mix(0.34, 0.24, t), seg: 8, sides: 6, m: 'brass', s: 0.54, up: [o, 0, 0.2], skin: frame }); T.ball(`clamp ${o}`, g, 0.62, { m: 'brass', s: 0.56, out: F.N, flat: 0.8, seg: 8, rings: 4, skin: frame }); }
  S.sweep('arc', { pts: [[3.0, 4.05, 23.8], [1.7, 5.3, 22.9], [0, 5.65, 22.6], [-1.7, 5.3, 22.9], [-3.0, 4.05, 23.8]], seg: 14, sides: 6, up: [0, 1, 0.1], round: 0.4, ao: 0.2, skin: frame, width: (t) => 0.2 + 0.28 * Math.sin(Math.PI * t) ** 0.7, thick: 0.15, paint: ({ top, t }) => ({ m: 'brass', s: 0.6 + 0.12 * top }) });
  K.star('arc star', { at: [0, 5.9, 22.6], out: [0, 1, 0.05], up: [0, 0, 1], r: 0.95, inner: 0.45, points: 5, h: 0.24, m: 'gold', s: 0.74, glow: 0.1, back: false, skin: frame });
  for (const [i, z] of [[0, 20.4], [1, 22.4]]) T.ball(`plate ${i}`, [0, 3.0, z], 0.4, { m: 'brass', out: [0, 1, 0], flat: 0.5, skin: hip, seg: 6, rings: 3 });
  // a rolled chart under the sash behind her: this year's count
  { const a = [-3.0, 3.35, 18.5]; const b = [2.5, 3.5, 19.3]; const d = unit(sub(b, a)); const sk = only('root'); T.tube('chart', [a, b], { r: 0.62, seg: 2, sides: 10, m: 'moon', s: 0.6, up: [0, 1, 0], skin: sk }); for (const [i, t] of [0.02, 0.98, 0.5].entries()) T.cuff(`chart band ${i}`, lerp3(a, b, t), d, 0.66, { w: i === 2 ? 0.3 : 0.22, t: 0.12, m: i === 2 ? 'lilac' : 'gold', s: 0.6, n: 9, sides: 4, fwd: [0, 1, 0], skin: sk }); }

  // ---- the staff: dark wood, a brass crescent, a lens with a small warm light
  const st = only('staff'); const [sx, sy] = STAFF.at; const top = 43.4;
  T.tube('staff', [[sx, sy, 0.6], [sx, sy, 12], [sx, sy, 24], [sx + 0.06, sy, 34], [sx, sy, top]], { r: (t) => 0.36 - 0.05 * t + 0.02 * Math.sin(t * 17), seg: 9, sides: 7, m: 'wood', s: 0.56, up: [0, 1, 0], skin: st });
  T.tube('ferrule', [[sx, sy, STAFF.foot], [sx, sy, 2.6]], { r: (t) => mix(0.24, 0.5, ss(0, 0.5, t)), seg: 4, sides: 7, m: 'brass', s: 0.56, up: [0, 1, 0], skin: st });
  for (const [i, [z, r, w, m]] of [[2.7, 0.5, 0.18, 'gold'], [20.9, 0.42, 0.16, 'gold'], [25.6, 0.42, 0.16, 'gold'], [35.2, 0.46, 0.34, 'lilac'], [42.6, 0.52, 0.3, 'gold'], [41.6, 0.44, 0.16, 'gold']].entries()) T.cuff(`staff band ${i}`, [sx, sy, z], [0, 0, 1], r, { w, t: 0.13, m, s: 0.62, n: 8, sides: 4, skin: st });
  const lz = top + 2.7; const LC = [sx, sy, lz];
  S.sweep('crescent', { pts: Array.from({ length: 13 }, (_, i) => { const a = (38 + i * 27) * DG + 0.32; return add(LC, [Math.sin(a) * 2.35, 0, Math.cos(a) * 2.35]); }), seg: 22, sides: 6, up: [0, -1, 0], round: 0.55, caps: false, ao: 0.15, skin: st, width: (t) => 0.06 + 0.72 * Math.sin(Math.PI * t) ** 0.9, thick: (t) => 0.05 + 0.3 * Math.sin(Math.PI * t) ** 0.7, paint: ({ top: q, side }) => ({ m: 'brass', s: 0.62 + 0.12 * Math.abs(q) + 0.2 * Math.abs(side) ** 2 }) });
  const lc = add(LC, [0, 0, 0.28]); T.cuff('lens rim', lc, [0, -1, 0], 1.18, { w: 0.3, t: 0.17, m: 'gold', s: 0.62, n: 16, sides: 5, fwd: [0, 0, 1], skin: st });
  T.ball('lens', lc, 1.1, { out: [0, -1, 0], flat: 0.5, seg: 14, rings: 6, ao: 0, skin: st, paint: (c) => { const r = Math.hypot(c[0], c[1]); return { m: 'lens', s: r > 0.8 ? 0.42 : 0.62 + 0.3 * Math.max(0, 0.6 * c[1] - 0.6 * c[0]) + (r < 0.35 ? 0.22 : 0), glow: 0.34 * ss(1, 0.2, r) }; } });

  // ---- two orbs on cords from the sash, at her right hip
  const ob = only('orbs'); const [hx, hy, hz] = HANG.orbs;
  for (const [i, [x, y, l, metal, gem]] of [[-0.35, -0.75, 2.9, 'brass', 'gem'], [-1.15, 0.15, 4.3, 'steel', 'gem2']].entries()) { const p = [hx + x, hy + y, hz - l]; T.tube(`orb cord ${i}`, [[hx + x * 0.35, hy + y * 0.35, hz], [hx + x * 0.9, hy + y * 0.9, hz - l * 0.5], add(p, [0, 0, 0.9])], { r: 0.11, seg: 5, sides: 5, m: 'gold', s: 0.6, up: [0, 1, 0], skin: ob }); T.orb(`orb${i}`, p, 1.02, { out: unit([-0.45 - i * 0.35, -0.85 + i * 0.3, 0.08]), metal, gem, skin: ob }); }
  return S.finish({ aoGain: 0.45, lift: 0.1, cull: 0.004 });
}
export const build = () => make();

// Luxtrik (Electric / Bug, what Ampmite grows into): a mantis overgrown with leaves. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a low, long body of olive plates over dark bark, sprigs and buds growing out of the seams; a wedge of a head with a crest of leaf blades, dark glossy eyes under
// a hard brow, two hooked palps; feelers that are twigs, arching forward and down, set with leaves and pink buds; two pairs of veined leaves for wings, held up and
// open; heavy forelegs like gauntlets, each with three horn-yellow prongs; thin legs of twig behind them, and hind legs that swell into clubs with pink buds and end in a spike.
// The back view: rounded plates like a shingle roof, the leaves folded out to both sides.
// The stance is the game's: facing -Y, all six feet planted.
//
// `leafWing` (a veined leaf, both faces) is this file's own.
import { across, add, cone, cross, ell, field, lerp3, mul, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, kit, sideOf, skinBy, chainW } from './lib/kit.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';
import { buttonEyes, eyesOn, horn, loafOf, mouthDisc } from './grubolt.mjs';
import { ball, plateLeg, strokeOn } from './ironcarab.mjs';
import { hoops, under } from './hexroach.mjs';

const RAMPS = {
  shell: [[0, '#140f07'], [0.2, '#393010'], [0.4, '#5f551d'], [0.58, '#878029'], [0.76, '#aea63c'], [0.9, '#d5cd68'], [1, '#f1ecaa']],
  leaf: [[0, '#241e08'], [0.2, '#4c4412'], [0.4, '#75691c'], [0.58, '#9e9028'], [0.76, '#c6b642'], [0.9, '#e4d46e'], [1, '#f8eeb0']],
  vein: [[0, '#2c2c0a'], [1, '#5e5c1a']],
  bark: [[0, '#0e0907'], [0.2, '#281a12'], [0.42, '#48301f'], [0.62, '#6c4a30'], [0.8, '#987050'], [1, '#d0a880']],
  claw: [[0, '#3a2206'], [0.25, '#6e480e'], [0.5, '#a27c1c'], [0.75, '#cfb03a'], [1, '#f4e696']],
  bud: [[0, '#8c3426'], [0.5, '#dc7c64'], [1, '#ffc8ac']],
  gem: [[0, '#04180c'], [0.35, '#0e4424'], [0.65, '#1e7c3e'], [1, '#62c874']],
  mouth: [[0, '#1c0c08'], [0.5, '#74342a'], [1, '#d88a74']],
  ink: [[0, '#0a0a06'], [1, '#33301a']],
  white: [[0, '#e4e4c4'], [1, '#ffffff']],
};

const LOAF = loafOf([[0, -8.4, 14.0], [0, -3.4, 15.4], [0, 3.4, 15.4], [0, 10.2, 13.6], [0, 17.0, 10.8], [0, 23.4, 8.6]], [5.2, 6.8, 7.8, 8.0, 6.4, 2.0], [5.4, 7.2, 7.8, 7.2, 5.6, 1.8]);
const HEAD = [[ell([5.8, 5.0, 4.7], [0, -13.4, 15.2]), 0], [ell([3.0, 3.4, 3.2], [0, -17.4, 11.6]), 2.2], [cone([0.9, -17.8, 15.8], [5.0, -13.6, 19.4], 0.6, 0.8), 0.8], [cone([-0.9, -17.8, 15.8], [-5.0, -13.6, 19.4], 0.6, 0.8), 0.8]];
const face = skinOf(HEAD);
export const EYES = eyesOn(face, 4.0, 15.2, { flat: 0.75, tilt: 18, k: 0.22 });
export const MOUTH = eyeOn(face.front(0, 10.4, 0.05, -34), 1, 0, 0.6);
const leg = (h, k, a) => ({ L: { hip: h, knee: k, ankle: a }, R: Object.fromEntries(Object.entries({ hip: h, knee: k, ankle: a }).map(([n, p]) => [n, [-p[0], p[1], p[2]]])) });
export const LEGS = { 1: leg([5.8, -6.0, 11.8], [12.4, -9.4, 15.2], [16.0, -17.0, 5.6]), 2: leg([5.6, 1.6, 10.4], [13.4, 1.8, 14.0], [18.8, 3.6, 1.6]), 3: leg([5.8, 9.4, 10.6], [11.6, 13.0, 17.4], [19.0, 21.0, 4.4]) };
const ANT = { L: [[2.0, -14.8, 19.4], [4.2, -14.8, 26.6], [6.8, -17.6, 31.0], [9.4, -22.4, 31.2], [11.0, -26.0, 26.6]], R: [[-2.0, -14.8, 19.4], [-5.4, -15.0, 25.4], [-9.0, -17.8, 28.8], [-12.6, -21.8, 28.0], [-14.6, -24.4, 23.2]] };
const X = (o) => ([x, y, z]) => [o * x, y, z];
const WINGS = { wing: { spine: [[3.6, 2.4, 20.4], [8.4, 5.4, 27.0], [13.4, 8.6, 33.6], [18.2, 11.4, 40.2]], W: 5.2, face: [-0.4, -0.84, 0.36] }, wing2: { spine: [[4.4, 6.2, 18.8], [10.6, 10.4, 22.4], [16.8, 14.6, 26.6], [22.4, 18.4, 31.2]], W: 4.4, face: [-0.3, -0.84, 0.46] } };
export const J = {
  head: [0, -9.4, 14.6], abdomen: [0, 4, 13.6], mand: { L: [2.2, -19.6, 10.0], R: [-2.2, -19.6, 10.0] }, ant: Object.fromEntries(SIDES.map((s) => [s, [0, 0.307, 0.613].map((t) => spline(ANT[s], t))])),
  wing: { L: WINGS.wing.spine[0], R: X(-1)(WINGS.wing.spine[0]) }, wing2: { L: WINGS.wing2.spine[0], R: X(-1)(WINGS.wing2.spine[0]) },
};

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(29);
  under(S, LOAF, { lo: [-10, -14, 4], hi: [10, 27, 25], low: 7, k: 0.96, tris: 1500, m: 'bark', skin: skinBy([['root', ell([7, 8, 8], [0, -2, 14])], ['abdomen', ell([8, 10, 8], [0, 12, 12])]], 2.6) });
  shell(S, R); head(S); twigs(S, R); wings(S); legs(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

/** One small leaf blade from `p` along `d`, its face towards `out`. */
const blade = (S, name, p, d, out, L, W, skin, m = 'leaf', tone = 0) => horn(S, name, { pts: [p, add(p, add(mul(d, L * 0.5), mul(out, L * 0.1))), add(p, mul(d, L))], R: (t) => W * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.8 + 0.02, flat: 0.28, round: 0.3, up: out, seg: 5, sides: 4, m, col: (t, x, top) => 0.5 + tone + 0.18 * top + 0.22 * t - 0.12 * Math.abs(x), skin, ao: 0.25 });

function shell(S, R) {
  const LIST = [[0.02, 0.24, 84, 'root'], [0.18, 0.4, 88, 'root'], [0.33, 0.55, 90, 'root'], [0.49, 0.69, 92, 'abdomen'], [0.64, 0.83, 94, 'abdomen'], [0.79, 0.99, 100, 'abdomen']];
  hoops(S, LOAF, LIST, { R, drips: 0, side: { m: 'bark', s: 0.2 }, nu: 24, nv: 6, peak: 0.045, lift: 0.13, th: 0.8, tone: 0.02, blocks: 3, seam: 'bark' });
  // sprigs in the seams: two leaves and a bud each, thicker towards the shoulders
  for (const [i, [t, a, n]] of [[0.22, 30, 3], [0.24, -34, 3], [0.38, 62, 3], [0.38, -60, 3], [0.42, 4, 2], [0.54, 34, 3], [0.55, -30, 2], [0.68, 58, 2], [0.68, -56, 3], [0.7, 8, 2], [0.82, -24, 2], [0.83, 30, 2]].entries()) {
    const g = (a * Math.PI) / 180; const p = LOAF.round(t, g, 1.08); const out = unit(sub(p, LOAF.at(t))); const [x, d] = LOAF.frame(t); const j = () => [[t < 0.5 ? 'root' : 'abdomen', 1]]; const L = 3.6 - 1.4 * t;
    for (let k = 0; k < n; k++) { const s = (k - (n - 1) / 2) * 1.1; const w = unit(add(mul(out, 0.9), add(mul(x, s * 0.7), mul(d, 0.35 - 0.2 * k + 0.3 * R())))); blade(S, `sprig ${i}.${k}`, add(p, mul(out, -0.5)), w, unit(add([0, -1, 0.4], mul(out, 0.3))), L * (1 - 0.18 * Math.abs(s)), 0.85, j, 'leaf', 0.1); }
    if (i % 2 === 0) ball(S, `bud ${i}`, add(p, mul(out, L * 0.55)), 0.62, { m: 'bud', s: 0.6, n: 7, rows: 5, skin: j });
  }
}

function head(S) {
  const sk = () => [['head', 1]]; const f = field([-8, -22, 7.6], [8, -7.6, 22], 0.17); for (const [q, k] of HEAD) f.add(q, k);
  for (const s of SIDES) f.add(ell([2.5, 0.8, 2.2], add(EYES[s].at, mul(EYES[s].axes[1], 0.6)), EYES[s].axes), 0.6);
  // a keel down the face with a furrow either side of it
  f.warp(f.lo, f.hi, (x, y, z) => (0.34 * Math.exp(-((x / 0.7) ** 2)) - 0.26 * Math.exp(-(((Math.abs(x) - 1.5) / 0.36) ** 2))) * ss(9.4, 11.4, z) * ss(-11, -14, y));
  S.surface('head', f, { tris: 2100, crease: 0.7, ao: 0.4, error: 0.02, whole: true, skin: sk, paint: (p, n, { cav, ridge }) => ({ m: 'shell', s: 0.58 - 0.8 * cav + 0.2 * n[2] + 0.24 * (ridge - 0.3) - 0.1 * ss(11, 8.6, p[2]) }) });
  buttonEyes(S, f, EYES, [2.8, 2.4], { depth: 1.15, rim: { m: 'claw', s: 0.86 }, k: 0.9, lash: 0.34, lid: (x) => 1.35 + 0.3 * x, layers: [
    { m: 'gem', s: (x, z) => 0.16 + 0.5 * ss(0.6, -1.8, z), at: [0, 0], r: [2.48, 2.12], glow: 0.05 }, { m: 'ink', s: 0.1, at: [-0.25, 0.05], r: [1.05, 1.3] }, { m: 'white', s: 1, glow: 0.25, at: [-0.6, 0.62], r: [0.52, 0.5], still: true }, { m: 'gem', s: 0.95, at: [0.62, -0.72], r: [0.34, 0.3], still: true },
  ] });
  mouthDisc(S, MOUTH, [1.6, 1.1]);
  // the crest: leaf blades raked back off the brow, the tallest in the middle
  for (const [i, [x, y, z, dx, dy, dz, L, w]] of [[0, -14.8, 19.2, 0, 0.7, 0.9, 5.4, 1.15], [1.9, -14.0, 19.4, 0.3, 0.8, 0.85, 4.8, 1.05], [3.7, -13.0, 19.0, 0.6, 0.85, 0.7, 4.4, 1.05], [5.4, -12.6, 17.4, 0.8, 0.8, 0.55, 4.2, 1.0], [4.2, -11.4, 19.0, 0.6, 0.8, 0.7, 4.0, 1.0]].entries()) for (const o of x ? [1, -1] : [1]) blade(S, `crest ${i}.${o}`, [o * x, y, z], unit([o * dx, dy, dz]), unit([o * 0.35, -1, 0.4]), L, w, sk, 'leaf', 0.02);
  for (const s of SIDES) { const o = sideOf(s); const [x, y, z] = J.mand[s]; horn(S, `palp ${s}`, { pts: [[x, y + 1.2, z + 0.8], [x + o * 1.0, y - 0.2, z - 0.6], [x + o * 0.8, y - 1.0, z - 2.4], [x - o * 0.4, y - 1.3, z - 3.8]], R: (t) => 1.05 * (1 - t ** 1.7) + 0.03, up: [o, -0.4, 0.3], seg: 9, m: 'claw', col: (t, _, top) => 0.56 + 0.18 * top + 0.2 * t, skin: () => [[`mand${s}`, 1]] }); }
}

/** The feelers: twigs with leaves and pink buds, drooping under them. */
function twigs(S, R) {
  for (const s of SIDES) {
    const pts = ANT[s]; const sk = (t) => chainW(`ant${s}`, 3, 'head', t); horn(S, `twig ${s}`, { pts, R: (t) => 0.62 * (1 - 0.62 * t) * (1 + 0.14 * Math.sin(t * 40)), seg: 26, sides: 6, up: [0.3, -1, 0.2], m: 'bark', col: (t, _, top) => 0.52 + 0.2 * top, skin: (p, { t }) => sk(t), ao: 0.15 });
    const o = sideOf(s); let i = 0; for (const t of [0.34, 0.45, 0.55, 0.64, 0.73, 0.81, 0.89, 0.96, 1]) { const p = spline(pts, t); const d = unit(sub(spline(pts, Math.min(1, t + 0.02)), spline(pts, t - 0.02))); const b = across([o, 0, 0.2], d); const up = cross(d, b); const q = i % 2 ? 1 : -1; const w = t === 1 ? d : unit(add(mul(d, 0.6), add(mul(b, q * 0.8), mul(up, 0.3 * (R() - 0.5) + 0.35)))); blade(S, `twig leaf ${s}.${i}`, p, w, unit([0, -0.7, 1]), t === 1 ? 3.4 : 2.3 + 0.7 * R(), 0.72, () => sk(t), 'leaf', 0.12); if (i % 3 === 1) ball(S, `twig bud ${s}.${i}`, add(p, mul(up, 0.7)), 0.66, { m: 'bud', s: 0.62, n: 7, rows: 5, skin: () => sk(t) }); i++; }
  }
}

/** A leaf for a wing: a cupped blade along `spine`, `W` half wide, both faces, its veins laid on. */
export function leafWing(S, K, name, { spine, W, face: F, skin, tone = 0, m = 'leaf', nv = 7, flipX = 1 }) {
  const wide = (v) => W * Math.sin(Math.PI * Math.min(1, 0.05 + 0.95 * v ** 0.78)) ** 0.72 * (1 - 0.12 * v) + 0.05; const e = 0.01;
  const at = (u, v) => { const c = spline(spine, v); const d = unit(sub(spline(spine, Math.min(1, v + e)), spline(spine, Math.max(0, v - e)))); const n = across(F, d); const b = mul(cross(d, n), flipX); const x = u * 2 - 1; return add(c, add(mul(b, x * wide(v)), mul(n, -0.1 * W * (1 - x * x) + 0.05 * Math.sin(v * 22 - Math.abs(x) * 5) * Math.abs(x)))); };
  K.sheet(name, { nu: 14, nv: 22, at, thick: () => 0.34, tris: 460, out: F, skin: () => skin, ao: 0.35, whole: true, rim: 0.04, paint: ({ u, v, back }) => { const x = Math.abs(u * 2 - 1); const band = Math.sin((v * nv - x * 1.5) * Math.PI * 2); return { m, s: 0.6 + tone + 0.12 * band * (1 - x) + 0.1 * v - 0.2 * ss(0.78, 1, x) - (back ? 0.06 : 0) - 0.16 * ss(0.14, 0, v) }; } });
  for (const [k, o] of [[1, F], [-1, mul(F, -1)]]) {
    const q = { m: 'vein', s: k > 0 ? 0.5 : 0.35, out: () => o, skin: () => skin, lift: 0.24 };
    strokeOn(S, `${name} rib ${k}`, at, [[0.5, 0.01], [0.5, 0.5], [0.5, 0.985]], (t) => 0.3 * (1 - 0.8 * t) + 0.04, { ...q, seg: 10 });
    for (let i = 0; i < nv; i++) for (const h of [1, -1]) { const v0 = 0.08 + (i / nv) * 0.72; strokeOn(S, `${name} vein ${k}.${i}.${h}`, at, [[0.5, v0], [0.5 + h * 0.22, v0 + 0.06], [0.5 + h * 0.42, v0 + 0.15]], (t) => 0.13 * (1 - 0.7 * t), { ...q, seg: 4 }); }
  }
}

function wings(S) {
  const K = kit(S, RAMPS);
  for (const s of SIDES) for (const [n, w] of Object.entries(WINGS)) { const o = sideOf(s); leafWing(S, K, `${n} ${s}`, { spine: w.spine.map(X(o)), W: w.W, face: unit(X(o)(w.face)), skin: [[`${n}${s}`, 1]], tone: n === 'wing' ? 0.04 : 0.1, flipX: o }); }
}

function legs(S) {
  // gauntlets: olive tubes with a bright facet, dark bark at the joints
  const col = (t, x, top, nm) => ({ m: nm === 'shin' && t < 0.1 ? 'bark' : 'shell', s: 0.52 + 0.2 * top + 0.16 * ss(0.36, 0.05, Math.abs(x - 0.4)) * ss(0.1, 0.3, t) * ss(1, 0.8, t) - 0.34 * ss(0.04, 0, Math.abs(t - (nm === 'shin' ? 0.42 : 0.3))) });
  for (const s of SIDES) {
    plateLeg(S, `1${s}`, LEGS[1][s], { m: 'shell', joint: 'bark', claw: 'claw', thigh: [[0, 1.8], [0.3, 2.6], [0.75, 2.5], [1, 1.6]], shin: [[0, 1.6], [0.14, 2.3], [0.4, 2.7], [0.44, 2.5], [0.84, 3.7], [1, 3.0]], col, jr: 1.9, footR: 2.5, sole: 1.1, toes: [[-34, 6.8, 1.35], [0, 7.6, 1.45], [34, 6.8, 1.35]], bend: 0.7, clawS: 0.4, sides: 12, seg: [9, 15] });
    const bark = (t, x, top) => ({ m: 'bark', s: 0.5 + 0.2 * top + 0.1 * Math.sin(t * 30) });
    plateLeg(S, `2${s}`, LEGS[2][s], { m: 'bark', joint: 'bark', claw: 'bark', thigh: [[0, 1.1], [0.4, 1.2], [1, 0.8]], shin: [[0, 0.85], [0.3, 0.95], [1, 0.6]], col: bark, jr: 1.05, footR: 0.9, sole: 0.5, toes: [[-34, 3.4, 0.6], [30, 3.6, 0.6], [180, 2.0, 0.5]], bend: 0.7, sides: 8 });
    // the hind leg: a twig, a club, a spike
    const n = `3${s}`; const L = LEGS[3][s]; const club = (t, x, top) => (t > 0.86 ? { m: 'bark', s: 0.52 + 0.2 * top } : { m: 'shell', s: 0.52 + 0.2 * top + 0.16 * ss(0.4, 0.05, Math.abs(x - 0.3)) - 0.3 * ss(0.04, 0, Math.abs(t - 0.36)) - 0.3 * ss(0.04, 0, Math.abs(t - 0.62)) });
    plateLeg(S, n, L, { m: 'shell', joint: 'bark', thigh: [[0, 1.6], [0.4, 1.7], [1, 1.3]], shin: [[0, 1.6], [0.16, 3.0], [0.36, 3.7], [0.64, 3.1], [0.86, 1.9], [1, 1.3]], col: (t, x, top, nm) => (nm === 'shin' ? club(t, x, top) : bark(t, x, top)), jr: 1.7, footR: 1.35, toes: [], bend: 1.0, sides: 12, seg: [7, 15] });
    const way = unit(sub(L.ankle, L.knee)); horn(S, `spike ${s}`, { pts: [add(L.ankle, mul(way, -0.6)), add(L.ankle, mul(way, 1.8)), [L.ankle[0] + way[0] * 4.6, L.ankle[1] + way[1] * 4.6, 0.1]], R: 1.2, seg: 6, m: 'bark', col: (t, _, top) => 0.5 + 0.2 * top + 0.16 * t, skin: () => [[`foot${n}`, 1]] });
    const back = across([0, 0.3, 1], way); for (const [i, [t, r]] of [[0.22, 3.0], [0.42, 3.4], [0.6, 3.0]].entries()) ball(S, `club bud ${s}.${i}`, add(lerp3(L.knee, L.ankle, t), mul(back, r + 0.5)), [0.75, 0.75, 1.0], { m: 'bud', s: 0.6, n: 7, rows: 5, skin: () => [[`shin${n}`, 1]] });
  }
}

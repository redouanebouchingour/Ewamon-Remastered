// Hexroach (Poison / Bug, the first stage of Blighthex): a low black roach with bags of poison on its back. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a round hump of six dark plates, each lapping over the next and hemmed in violet that drips upwards; sour yellow sacs with green
// patches along both flanks, a big pair, a bigger pair and a small one; a wedge of a head slung low, big slanted orange eyes with a yellow heart, violet blotches on the brow,
// two short yellow jaws; long feelers that arch up and back; the front legs end in yellow sickles that it rests on, four stout legs with split claws behind.
// The stance is the game's: facing -Y, all feet planted.
//
// Shared with Blighthex: RAMPS, `sac`, `feeler`, `hoops`, `under`.
import { DEG, add, clamp, dot, ell, field, mix, mul, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, sideOf, skinBy } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';
import { eyesOn, horn, lashes, loafOf, mouthDisc, plateOf } from './grubolt.mjs';
import { ball, plateLeg, strokeOn } from './ironcarab.mjs';

export const RAMPS = {
  shell: [[0, '#070509'], [0.2, '#17111c'], [0.4, '#2c2434'], [0.58, '#453a50'], [0.76, '#6e6078'], [0.9, '#9c8ea6'], [1, '#d0c4d6']],
  violet: [[0, '#1e0428'], [0.25, '#4c1a5c'], [0.5, '#80299a'], [0.72, '#a848c2'], [0.9, '#d484e6'], [1, '#f2c4fa']],
  yolk: [[0, '#40330a'], [0.2, '#7c6814'], [0.42, '#b6981a'], [0.62, '#e2c428'], [0.8, '#f8e452'], [1, '#fffab4']],
  green: [[0, '#143c10'], [0.4, '#357a22'], [0.75, '#68b03a'], [1, '#aedc6c']],
  eye: [[0, '#a02404'], [0.4, '#f25a10'], [0.7, '#ffa41c'], [1, '#fff49a']],
  mouth: [[0, '#200812'], [0.5, '#7c2444'], [1, '#e07a94']],
  ink: [[0, '#060408'], [1, '#2a2230']],
  white: [[0, '#d8d4b8'], [1, '#ffffff']],
};

/** A bag of poison: a glossy ball sunk in the shell, `patches` [[x, y, z, r], …] of green on it (directions, r 0..1), a light on its upper front. */
export function sac(S, name, at, r, { skin, patches = [], n = 18, rows = 13, glow = 0.03, squash = 1, acid = null }) {
  const L = unit([-0.3, -0.55, 0.8]); const P = patches.map(([x, y, z, q]) => [unit([x, y, z]), Math.cos(q)]);
  ball(S, name, at, [r, r, r * squash], { m: 'yolk', skin, n, rows, ao: 0.35, col: (d) => { const l = dot(d, L); if (acid) return acid(d, l); const g = P.some(([v, c]) => dot(d, v) + 0.03 * Math.sin(d[0] * 9 + d[2] * 11) > c); return g ? { m: 'green', s: 0.5 + 0.35 * l, glow: glow * 0.5 } : { m: 'yolk', s: 0.44 + 0.26 * l + 0.34 * ss(0.9, 0.97, l) + 0.1 * ss(-0.5, -0.9, l), glow: glow * (0.6 + 0.4 * l) }; } });
}
/** A long feeler on the joints `<joint>1…`, ringed, thinning to a point. */
export const feeler = (S, name, pts, { R = 0.85, joint, n = 3, m = 'shell', tip = 'violet', seg = 24 }) => S.sweep(name, { pts, seg, sides: 7, caps: false, ao: 0.2, whole: true, up: [0, 1, 0.3], width: (t) => R * (1 - 0.72 * t) * (1 - ss(0.94, 1, t) * 0.9) * (1 + 0.07 * Math.sin(t * 90)), paint: ({ t, top }) => (t > 0.55 ? { m: tip, s: 0.42 + 0.2 * top + 0.2 * t } : { m, s: 0.5 + 0.16 * top + 0.05 * Math.sin(t * 90) }), skin: (p, { t }) => chainW(joint, n, 'head', t) });

/** The cobble of plate `k` at (g -1..1, v 0..1): q 0 in the groove to 1 on the hump, h its own random number (-1..1), `n` across and `rows` down, half a cobble on from row to row. */
export function cobble(g, v, k, n, rows) {
  const y = clamp(v, 0, 0.999) * rows; const r = Math.floor(y); const x = (g * 0.5 + 0.5) * n + ((k * rows + r) % 2) * 0.5; const i = Math.floor(x);
  return { q: Math.min(ss(0, 0.2, Math.min(x - i, i + 1 - x)), rows > 1 ? ss(0, 0.16, r ? y - r : r + 1 - y) : 1), h: (Math.sin(i * 12.9 + (k * rows + r) * 21.9) * 43758.5) % 1 };
}

/**
 * The plates of a loaf-shaped back, front to rear, each hem over the next: `list` [[t0, t1, degrees, joint], …]. `flare(g)` widens them (g -1..1 across), `peak` draws the middle of the hem back to a point;
 * a violet line runs along each hem with drips up the plate.
 */
export function hoops(S, loaf, list, { R, peak = 0.03, flare = () => 0, lift = 0.085, tone = 0, drips = 9, hemW = 0.42, paint = null, nu = 26, nv = 6, rough = 0, th = 0.6, blocks = 0, rows = 1, seam = 'violet', side = { m: seam, s: 0.2 } }) {
  list.forEach(([t0, t1, a, j], k) => {
    const A = a * DEG; const seed = k * 7.3;
    // `blocks`: each plate cobbled into that many humps across, a groove between them, every other row half a block on
    const cob = (g, v) => cobble(g, v, k, blocks, rows);
    const at = (u, v) => { const g = u * 2 - 1; const t = mix(t0, t1 + peak * (1 - Math.abs(g)) ** 1.2 * v, v); return loaf.round(clamp(t), g * A, 1 + lift * v ** 1.2 + 0.03 * Math.sin(Math.PI * v) + flare(Math.abs(g), v, k) + (blocks ? (cob(g, v).q * (1 + 0.5 * cob(g, v).h) - 0.8) * 0.055 * ss(0, 0.2, v) : 0) + rough * (Math.sin(g * 9 + seed) * Math.sin(v * 7 + g * 5 + seed) + 0.6 * Math.sin(g * 21 + v * 13 + seed))); };
    const out = (p) => sub(p, loaf.at((t0 + t1) / 2)); const sk = () => [[j, 1]];
    plateOf(S, `plate ${k}`, at, { nu, nv, th, lip: 0.18, out, skin: sk, side, ao: 0.5, paint: ({ u, v, p, n, edge }) => { const g = u * 2 - 1; const q = paint?.({ g, v, p, n, k, edge }); if (q) return q; return { m: 'shell', s: (edge ? 0.6 : 0.42) + tone + 0.16 * n[2] + 0.2 * ss(0.2, 0.05, Math.abs(g + 0.3 - 0.06 * v)) * ss(0.2, 0.4, v) * ss(0.95, 0.7, v) + 0.1 * ss(0.16, 0.04, Math.abs(g - 0.42)) - 0.3 * ss(0.3, 0.04, v) - 0.12 * ss(0.7, 1, Math.abs(g)) - (blocks ? 0.3 * (1 - cob(g, v).q) - 0.07 * cob(g, v).h : 0) }; } });
    if (!drips) return;
    const line = Array.from({ length: 13 }, (_, i) => [mix(0.02, 0.98, i / 12), 0.9]);
    strokeOn(S, `hem ${k}`, at, line, hemW, { m: seam, s: 0.56, out, skin: sk, seg: 26, lift: 0.07 });
    for (let i = 0; i < drips; i++) { const u = clamp((i + 0.5 + (R() - 0.5) * 0.6) / drips, 0.05, 0.95); const l = 0.14 + 0.5 * R() * (i % 2 ? 1 : 0.5); strokeOn(S, `drip ${k}.${i}`, at, [[u, 0.92], [u + 0.004, 0.9 - l * 0.5], [u + 0.012 * (R() - 0.5), 0.9 - l]], (t) => 0.95 * (1 - t) ** 1.5 + 0.24 * (1 - t ** 3) + 0.02, { m: seam, s: 0.58, out, skin: sk, seg: 4, lift: 0.08 }); }
  });
}

/** What is under the plates: a dark belly along the loaf, ribbed below. */
export function under(S, loaf, { lo, hi, k = 0.93, skin, tris = 1500, low = 6, extra = null, m = 'shell', belly = null }) {
  const f = field(lo, hi, 0.32); for (let i = 0; i <= 18; i++) { const t = i / 18; const q = k - 0.22 * ss(0.68, 1, t); const s = loaf.rn(t) * q; f.add(ell([loaf.rx(t) * q, s * 0.75, s], loaf.at(t), loaf.frame(t)), i ? 0.4 : 0); } extra?.(f);
  const rib = (y) => Math.abs(Math.sin((y * Math.PI) / 3)); f.warp(f.lo, f.hi, (x, y, z) => 0.34 * (rib(y) ** 0.6 - 0.6) * ss(low + 6, low + 2, z));
  f.sub({ d: (x, y, z) => z - low, lo: [lo[0], lo[1], lo[2]], hi: [hi[0], hi[1], low] }, 2.4);
  S.surface('under', f, { tris, crease: 1.0, ao: 0.5, error: 0.04, skin, paint: (p, n, { cav }) => belly?.(p, n, cav) ?? { m, s: 0.42 - 0.5 * cav + 0.12 * rib(p[1]) + 0.1 * n[2] } }); return f;
}

// ---- Hexroach -----------------------------------------------------------------------------------------------------------

export const LOAF = loafOf([[0, -9.4, 13.4], [0, -5.0, 14.6], [0, 2.0, 15.0], [0, 9.6, 13.6], [0, 16.4, 10.6], [0, 21.4, 8.0]], [7.2, 10.4, 11.8, 11.2, 8.2, 2.6], [7.0, 11.4, 13.4, 12.2, 8.0, 2.0]);
const HEAD = [[ell([6.4, 5.4, 5.2], [0, -14.2, 14.6]), 0], [ell([4.4, 3.8, 3.2], [0, -18.2, 12.4]), 2.0], [ell([2.4, 2.4, 2.0], [3.6, -15.2, 18.0]), 1.2], [ell([2.4, 2.4, 2.0], [-3.6, -15.2, 18.0]), 1.2]];
const face = skinOf(HEAD);
export const EYES = eyesOn(face, 3.9, 15.4, { flat: 0.35, tilt: 20, k: 0.02 });
export const MOUTH = eyeOn(face.front(0, 11.2, 0.05, -30), 1, 0, 0.6);
const leg = (h, k, a) => ({ L: { hip: h, knee: k, ankle: a }, R: Object.fromEntries(Object.entries({ hip: h, knee: k, ankle: a }).map(([n, p]) => [n, [-p[0], p[1], p[2]]])) });
export const LEGS = { 1: leg([7.0, -8.6, 9.6], [13.8, -13.6, 14.6], [16.2, -18.6, 8.2]), 2: leg([8.8, 0.4, 9.4], [15.2, -0.8, 11.8], [18.8, -2.6, 2.4]), 3: leg([8.0, 9.4, 9.2], [14.0, 12.2, 11.4], [17.6, 16.0, 2.4]) };
export const ANT = { L: [[2.2, -14.2, 18.4], [4.2, -16.4, 25.0], [7.4, -15.0, 32.0], [11.4, -9.6, 36.6], [16.4, -3.0, 37.4]], R: [[-2.2, -14.2, 18.4], [-5.0, -17.2, 25.0], [-8.6, -17.6, 32.2], [-10.4, -13.6, 38.0], [-9.4, -8.4, 40.0]] };
const SACS = [[8.4, 0.6, 22.6, 4.6], [9.0, 8.6, 20.6, 5.3], [6.8, 15.4, 16.8, 3.0]];
export const J = {
  head: [0, -9.8, 14.4], abdomen: [0, 3, 13], mand: { L: [2.2, -20.2, 10.8], R: [-2.2, -20.2, 10.8] }, ant: { L: [0, 0.307, 0.613].map((t) => spline(ANT.L, t)), R: [0, 0.307, 0.613].map((t) => spline(ANT.R, t)) },
  sac: Object.fromEntries(SIDES.map((s) => [s, [sideOf(s) * 7.4, 6.0, 18.6]])),
};

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(94);
  under(S, LOAF, { lo: [-13, -17, 3], hi: [13, 24, 30], low: 6, skin: skinBy([['root', ell([9, 8, 10], [0, -4, 13])], ['abdomen', ell([10, 9, 10], [0, 11, 12])]], 3) });
  hoops(S, LOAF, [[0.02, 0.27, 96, 'root'], [0.2, 0.42, 100, 'root'], [0.35, 0.56, 102, 'abdomen'], [0.5, 0.7, 102, 'abdomen'], [0.64, 0.84, 102, 'abdomen'], [0.78, 0.985, 118, 'abdomen']], { R, peak: 0.035, rough: 0.006, flare: (g) => 0.1 * ss(0.72, 1, g) });
  for (const s of SIDES) SACS.forEach(([x, y, z, r], i) => sac(S, `sac ${s}.${i}`, [sideOf(s) * x, y, z], r, { skin: () => [[`sac${s}`, 1]], patches: i === 1 ? [[sideOf(s) * 0.7, -0.5, -0.1, 0.5], [sideOf(s) * 0.6, 0.7, 0.35, 0.4]] : i === 0 ? [[sideOf(s) * 0.8, 0.4, 0.3, 0.42]] : [], n: i === 2 ? 12 : 18, rows: i === 2 ? 8 : 13 }));
  head(S); legs(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

function head(S) {
  const sk = () => [['head', 1]]; const f = field([-8, -23.4, 7.6], [8, -8, 22], 0.18); for (const [q, k] of HEAD) f.add(q, k);
  for (const s of SIDES) f.add(ell([2.6, 0.8, 2.0], add(EYES[s].at, mul(EYES[s].axes[1], 0.55)), EYES[s].axes), 0.6);
  // a crease down the brow, and the violet blotches either side of it
  f.warp(f.lo, f.hi, (x, y, z) => -0.24 * Math.exp(-((x / 0.3) ** 2)) * ss(14, 16.5, z));
  const blot = (x, z) => Math.min(Math.hypot((x - 1.5) / 1.0, (z - 18.4) / 1.7), Math.hypot((x - 1.1) / 0.6, (z - 16.0) / 1.5), Math.hypot((x - 5.0) / 0.8, (z - 11.4) / 1.5)) - 1;
  S.surface('head', f, { tris: 2100, crease: 0.7, ao: 0.4, error: 0.02, colour: 1.3, whole: true, skin: sk, paint: (p, n, { cav, ridge }) => (blot(Math.abs(p[0]), p[2]) < 0 && n[1] < 0.2 ? { m: 'violet', s: 0.6 - 0.4 * cav + 0.14 * n[2] } : { m: 'shell', s: 0.46 - 0.7 * cav + 0.18 * n[2] + 0.2 * (ridge - 0.3) + 0.1 * ss(0.5, 1, -n[1]) }) });
  orangeEyes(S, f, EYES, [2.6, 1.95], (x) => 1.1 - 0.27 * x);
  mouthDisc(S, MOUTH, [1.5, 1.1]);
  for (const s of SIDES) { const o = sideOf(s); const [x, y, z] = J.mand[s]; horn(S, `jaw ${s}`, { pts: [[x, y + 1.0, z + 0.7], [x + o * 0.7, y - 0.5, z - 0.4], [x + o * 0.3, y - 1.6, z - 1.7], [x - o * 0.9, y - 1.9, z - 2.5]], R: (t) => 0.86 * (1 - t ** 1.8) + 0.03, up: [o, -0.4, 0.3], seg: 9, m: 'yolk', col: (t, _, top) => 0.5 + 0.16 * top + 0.3 * t, skin: () => [[`mand${s}`, 1]] }); }
  for (const s of SIDES) feeler(S, `feeler ${s}`, ANT[s], { joint: `ant${s}`, R: 0.95 });
}
/** Slanted eyes of light: an ink rim, orange with a yellow heart and one glint, cut off along the top by `lid(x)` (x towards the outer corner, in units). */
export function orangeEyes(S, f, E, [w, h], lid, { lash = 0.36, glow = 0.42 } = {}) {
  for (const s of SIDES) { const o = sideOf(s); glassEye(S, `eye ${s}`, E[s], o, { r: [w, h], depth: 0.75, k: 0.93, lid: (x) => lid(-x), rim: { m: 'ink', s: 0.1 }, joint: `eye${s}`, layers: [{ m: 'eye', s: (x, z) => 0.5 - 0.16 * (z / h), glow, at: [0, -0.1], r: [w * 0.88, h * 0.86] }, { m: 'eye', s: 0.9, glow: glow * 1.3, at: [-0.14 * w * o, -0.16 * h], r: [w * 0.42, h * 0.5] }, { m: 'white', s: 1, glow: 0.5, at: [-0.34 * w, 0.2 * h], r: [w * 0.15, h * 0.18] }] }); lashes(S, f, { ...E[s], s }, [w, h], { w: lash, m: 'violet', s: 0.9 }); }
}

function legs(S) {
  const col = (t, x, top, nm) => { const seam = ss(0.05, 0, Math.abs(t - (nm === 'shin' ? 0.12 : 0.2))); const stripe = Math.abs(x - 0.2) < 0.32 && top > 0.2 && t > 0.3 && t < 0.72; return stripe ? { m: 'violet', s: 0.5 } : 0.42 + 0.2 * top + 0.12 * ss(0.4, 0.05, Math.abs(x - 0.6)) - 0.3 * seam; };
  for (const i of [2, 3]) for (const s of SIDES) plateLeg(S, `${i}${s}`, LEGS[i][s], { m: 'shell', joint: 'shell', claw: 'shell', thigh: [[0, 1.8], [0.3, 2.5], [0.75, 2.3], [1, 1.5]], shin: [[0, 1.4], [0.2, 2.0], [0.6, 1.5], [1, 1.2]], col, jr: 1.6, footR: 1.5, sole: 0.8, toes: [[-30, 4.4, 1.0], [26, 4.6, 1.05], [172, 2.4, 0.8]], spurs: [[0.4, 1.9]], spurM: 'violet', bend: 0.5, clawS: 0.44, sides: 10 });
  // the front pair: a thick arm, and a yellow sickle that it leans on
  for (const s of SIDES) {
    const o = sideOf(s); const n = `1${s}`; const L = LEGS[1][s]; plateLeg(S, n, L, { m: 'shell', joint: 'shell', thigh: [[0, 1.7], [0.3, 2.3], [0.8, 2.2], [1, 1.6]], shin: [[0, 1.5], [0.3, 2.3], [0.75, 2.0], [1, 1.5]], col, jr: 1.7, footR: 1.6, toes: [], spurs: [[0.45, 1.8]], spurM: 'violet', bend: 0.7, sides: 10 }); const [x, y, z] = L.ankle; const C = () => [[`foot${n}`, 1]];
    horn(S, `sickle ${s}`, { pts: [[x, y + 0.8, z + 1.0], [x + o * 0.8, y - 2.0, z - 0.4], [x + o * 0.5, y - 3.6, z - 3.4], [x - o * 0.9, y - 4.0, z - 6.2], [x - o * 2.4, y - 3.6, z - 7.9]], R: (t) => 1.8 * (0.75 + 0.25 * ss(0, 0.25, t)) * (1 - ss(0.3, 1, t) ** 1.3 * 0.97), flat: 0.62, up: [o, 0.2, 0.2], seg: 16, sides: 8, m: 'yolk', col: (t, x1, top) => 0.42 + 0.2 * top + 0.34 * ss(0.3, 0.8, Math.abs(x1)) * t + 0.12 * t, skin: C });
    horn(S, `barb ${s}`, { pts: [[x + o * 0.4, y - 1.4, z - 0.6], [x - o * 0.6, y - 0.9, z - 2.6], [x - o * 1.6, y - 0.2, z - 4.0]], R: 0.85, seg: 6, sides: 6, m: 'yolk', col: (t) => 0.42 + 0.34 * t, skin: C });
  }
}


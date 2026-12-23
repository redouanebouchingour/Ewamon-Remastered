// Stellaria (Psychic / Fairy, last of the star line): a small spirit of the night sky, like a doll in a gown of stars. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a big round face of palest mint, a teal lozenge in the middle of the brow, wide white eyes under dark violet lids, a tiny teal smile; long hair,
// violet at the crown, midnight below, teal where the ends curl over like waves, blown to its left; a garland of cream stars from ear to ear; a teal bow at the neck with
// a cream star for a clasp; slim mint arms held out; a long gown, midnight blue shading to teal, its wide overskirt falling in panels edged with mint, the hem running
// out in curling waves; a constellation in cream across the front, another across the back; the toes of two pointed mint slippers below.
// The stance is the game's: facing -Y, afloat on the tips of her toes. The gown is closed all the way round: a long plain dress under the overskirt.
import { DEG, across, add, cone, cross, ell, field, lerp3, mix, mul, placeAt, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { folded, gown, handAxes, licks, limb, lr, on, quarters, torn } from './darkone.mjs';
import { SIDES, kit, pushMesh, sideOf, skinBy, snap } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';
import { starsOn } from './lumistar.mjs';

const RAMPS = {
  skin: [[0, '#3a7458'], [0.25, '#70b07e'], [0.5, '#ace09c'], [0.72, '#d6f2b4'], [0.88, '#eafac8'], [1, '#fbffe6']],
  gown: [[0, '#0c1030'], [0.18, '#1c2454'], [0.38, '#2c3a74'], [0.55, '#2d5480'], [0.72, '#368090'], [0.86, '#58b0a4'], [1, '#a4e4c0']],
  panel: [[0, '#120f34'], [0.18, '#251f58'], [0.38, '#393678'], [0.55, '#375484'], [0.72, '#3c8092'], [0.86, '#58b0a4'], [1, '#a4e4c0']],
  hair: [[0, '#0c1030'], [0.18, '#1c2454'], [0.38, '#2c3a74'], [0.55, '#2d5480'], [0.72, '#368090'], [0.86, '#58b0a4'], [1, '#a4e4c0']],
  crown: [[0, '#170d30'], [0.3, '#2c2060'], [0.55, '#4e2c74'], [0.8, '#7a4290'], [1, '#b070b0']],
  teal: [[0, '#1c5a64'], [0.35, '#3a8c90'], [0.65, '#62bcb0'], [1, '#b4f0d4']],
  cream: [[0, '#c47c34'], [0.3, '#f2b05a'], [0.6, '#ffd68c'], [0.85, '#ffe6ac'], [1, '#fff6da']],
  ink: [[0, '#0c0818'], [0.5, '#221238'], [1, '#4a2870']],
  violet: [[0, '#2c0c4c'], [0.5, '#6a1c8c'], [1, '#b050c4']],
  white: [[0, '#d8c0ec'], [0.5, '#f4ecfa'], [1, '#ffffff']],
  mouth: [[0, '#3a5c74'], [0.5, '#c06888'], [1, '#ff9cac']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const HEAD = [[ell([5.1, 4.8, 4.8], [0, -0.3, 30.6]), 0], [ell([3.9, 3.5, 2.8], [0, -1.0, 28.2]), 1.8], [ell([1.6, 1.3, 1.1], [0, -2.9, 26.3]), 1.6]]; const SKULL = skinOf(HEAD);
const at0 = (x, z, k = 0.1) => SKULL.front(x, z, k, -12);
export const EYE_R = [1.62, 0.7, 1.72];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeOn(at0(sideOf(s) * 2.35, 29.4, -0.05), sideOf(s), 0, 0.5)]));
export const J = {
  body: [0, 0, 15], chest: [0, 0, 20.4], head: [0, 0, 25.2], mouth: at0(0, 27.1).p, shoulder: lr([2.5, 0, 22.8]), elbow: lr([6.2, -0.5, 20.0]), wrist: lr([10.2, -2.0, 19.0]),
  skirtF: [0, -1.6, 19.6], skirtB: [0, 1.6, 19.6], skirtL: [1.6, 0, 19.6], skirtR: [-1.6, 0, 19.6], hairL: [5.0, 1.8, 31.0], hairR: [-5.0, 1.8, 31.0], hairB: [0, 4.2, 29.0], endL: [9.4, 1.8, 26.0], endR: [-8.2, 1.8, 25.6], endB: [0.6, 5.2, 23.4], foot: lr([1.35, -0.2, 7.0]), bow: [0, -2.4, 24.0],
};
export const HANDS = Object.fromEntries(SIDES.map((s) => [s, handAxes([sideOf(s) * 0.92, -0.34, 0.12], [sideOf(s) * -0.05, -0.2, 1])]));

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); S.ramps = RAMPS; const K = kit(S, RAMPS);
  const h = head(S); hair(S, K, h); dress(S, K); arms(S); bow(S, K);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}
const line = (S, name, joint, P, w, m = 'ink', s = 0.2, thick = 0.14) => S.sweep(name, { pts: P, seg: 11, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.7), thick, ao: 0, occludes: false, paint: () => ({ m, s }), skin: on(joint) });

function head(S) {
  const f = field([-6.2, -6.2, 24], [6.2, 5.6, 36.6], 0.18); for (const [q, k] of HEAD) f.add(q, k); f.add(ell([0.3, 0.34, 0.24], at0(0, 28.3, 0).p), 0.5); f.add(cone([0, -0.2, 27], [0, 0, 22.6], 1.25, 1.2), 0.5);
  S.surface('head', f, { tris: 1700, crease: 0.9, ao: 0.25, colour: 1, error: 0.02, whole: true, skin: (p) => { const k = ss(24.0, 25.4, p[2]); return [['chest', 1 - k], ['head', k]]; }, paint: (p, n, { cav }) => { const bl = Math.hypot((Math.abs(p[0]) - 3.4) / 0.9, (p[2] - 27.6) / 0.5); return { m: 'skin', s: 0.78 - 0.4 * cav + 0.08 * n[2] - 0.12 * ss(1.1, 0.3, bl) * ss(0, -1, n[1]) - 0.16 * ss(25.6, 24.6, p[2]) }; } });
  // the lozenge on the brow: a crisp kite laid on the skin
  for (const [nm, k, lift, sh] of [['lozenge rim', 1.2, 0.05, 0.14], ['lozenge', 1, 0.12, 0.62]]) {
    const M = 28; const v = []; const T = []; const e = 1.25; const P = (g, q) => { const c = Math.cos(g); const d = Math.sin(g); const r = 1 / (Math.abs(c) ** e + Math.abs(d) ** e) ** (1 / e); return [d * r * 1.65 * q * k, 32.6 + c * r * (c > 0 ? 1.75 : 2.3) * q * k]; };
    for (const [ring, q] of [0, 0.4, 0.75, 1].entries()) for (let i = 0; i < M; i++) { const g = (i / M) * Math.PI * 2; const [x, z] = P(g, q); const a = snap(f, [x, at0(x, z).p[1], z], lift + (nm === 'lozenge' ? 0.16 * (1 - q * q) : 0)); v.push({ p: a, n: f.grad(...a, 0.4), m: 'teal', s: sh + (nm === 'lozenge' ? 0.18 * ss(0.8, -1.2, x) + 0.04 * (z - 32.6) : 0), ao: 0.1, skin: [['head', 1]] }); if (ring) { const b = (ring - 1) * M; const j2 = (i + 1) % M; T.push(b + i, b + j2, b + M + j2, b + i, b + M + j2, b + M + i); } }
    const from = S.M.idx.length; pushMesh(S, nm, v, T, 0.1); S.M.keep.push([from, S.M.idx.length]);
  }
  const p = (x, z, k = 0.08) => snap(f, [x, at0(x, z).p[1], z], k);
  for (const s of SIDES) {
    const o = sideOf(s); const [rx, ry, rz] = EYE_R; const E = EYES[s];
    glassEye(S, `eye ${s}`, E, o, { r: [rx, rz], depth: ry, joint: `eye${s}`, k: 0.96, rim: { m: 'ink', s: 0.1 }, lid: () => 1.6, layers: [{ at: [0, 0], r: [1.5, 1.6], m: 'violet', s: (x, z) => 0.3 + 0.4 * ss(1.2, -0.2, z) }, { at: [-0.12 * o, -0.38], r: [1.24, 1.12], m: 'white', s: (x, z) => 1 - 0.2 * ss(0.3, 0.9, z), glow: 0.4 }, { at: [-0.16 * o, -0.34], r: [0.46, 0.52], m: 'white', s: 0.2, glow: 0.3 }, { at: [-0.4 * o - 0.1, 0.02], r: [0.26, 0.3], m: 'white', s: 1, glow: 0.3 }] });
    // the upper lid ends in a flick
    const lash = (x, z, k) => add(add(E.at, mul(E.axes[0], x * o)), add(mul(E.axes[2], z), mul(E.axes[1], -k))); S.sweep(`lash ${s}`, { pts: [lash(-1.42, 0.7, 0.36), lash(-0.75, 1.5, 0.5), lash(0.35, 1.66, 0.5), lash(1.25, 1.12, 0.34), lash(1.95, 0.86, 0.06)], seg: 12, sides: 6, up: mul(E.axes[1], -1), width: (t) => 0.2 * (0.4 + 0.7 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9))), thick: 0.14, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.12 }), skin: on(`eye${s}`) });
    if (process.env.LOOK) continue;
    line(S, `shut ${s}`, `shut${s}`, [[-1.3, 0.2], [-0.5, -0.14], [0.3, -0.22], [1.5, 0.0]].map(([x, z]) => p(o * (2.35 + x), 29.1 + z)), 0.24); line(S, `happy ${s}`, `happy${s}`, [[-1.35, -0.55], [-0.7, 0.3], [0, 0.56], [0.7, 0.3], [1.4, -0.55]].map(([x, z]) => p(o * 2.35 + x, 29.2 + z)), 0.25);
  }
  line(S, 'smile', 'smile', [[-0.62, 27.25], [-0.3, 26.98], [0, 26.9], [0.3, 26.98], [0.62, 27.25]].map(([x, z]) => p(x, z)), 0.15, 'teal', 0.12);
  if (!process.env.LOOK) { const m = at0(0, 27.0, 0.1).p; const g = field([-1.2, m[1] - 0.7, 25.8], [1.2, m[1] + 0.7, 28], 0.09); g.add(ell([0.68, 0.34, 0.64], [0, m[1], 26.95])); S.surface('mouth', g, { tris: 140, ao: 0, occludes: false, colour: 2, skin: on('mouth'), paint: (q) => ({ m: 'mouth', s: Math.hypot(q[0] / 0.56, (q[2] - 26.95) / 0.53) > 1 ? 0.05 : q[2] < 26.8 ? 0.9 : 0.4 }) }); }
  return f;
}

function hair(S, K) {
  // the long hair: thick tongues grown together, each end curling over
  const L = [
    [[3.8, 1.2, 32.6], [6.9, 1.6, 30.8], [9.8, 1.4, 28.2], [12.8, 0.8, 27.6], [14.0, 0.4, 25.6], [12.8, 0.4, 25.0]], [[4.6, 2.4, 31.6], [7.4, 3.0, 27.6], [9.4, 2.8, 24.2], [12.0, 2.2, 23.0], [13.2, 1.8, 21.0], [12.0, 1.8, 20.6]], [[3.0, 3.8, 30.4], [4.8, 5.0, 25.6], [6.0, 5.2, 21.4], [8.0, 5.0, 19.4], [8.8, 4.6, 17.8], [7.8, 4.6, 17.4]], [[0, 4.0, 31.0], [0.2, 5.6, 25.8], [0.8, 6.0, 20.8], [2.4, 6.0, 18.4], [3.4, 5.8, 17.0], [2.6, 5.8, 16.4]],
    [[-3.8, 1.2, 32.4], [-6.5, 1.4, 30.0], [-8.4, 1.0, 27.0], [-10.6, 0.4, 26.4], [-11.6, 0.0, 24.6], [-10.6, 0.0, 24.0]], [[-4.6, 2.6, 31.0], [-6.6, 3.2, 26.8], [-8.0, 3.0, 23.8], [-10.0, 2.4, 23.0], [-10.8, 2.0, 21.2], [-9.8, 2.0, 20.8]], [[-3.0, 4.0, 30.2], [-4.2, 5.2, 25.2], [-5.0, 5.4, 21.0], [-6.6, 5.2, 19.2], [-7.2, 4.8, 17.6], [-6.4, 4.8, 17.2]],
  ].map((pts, i) => ({ pts, r: [2.6, 2.5, 1.75, 0.95, 0.45, 0.05].map((v) => v * [1.05, 1.05, 1.1, 1.2, 1, 1, 1.1][i]), k: 0.7 }));
  const { f, find } = licks(L, { f: field([-14.4, -7, 14.6], [16.6, 9.4, 39], 0.27), soft: 2.0, soften: 0.6 }); f.add(ell([6.0, 5.4, 5.9], [0, 0.9, 31.6]), 1.2);
  // one curtain of hair behind them all, so the ends are waves along its edge and not arms
  f.add(ell([7.6, 2.5, 8.6], [0.5, 3.9, 28.0], [unit([1, 0, 0.14]), unit([0, 1, 0.1]), unit([-0.14, -0.1, 1])]), 1.6); f.add(ell([5.4, 1.9, 5.4], [1.4, 5.0, 22.6]), 1.6); f.add(ell([3.0, 2.0, 4.6], [8.0, 2.4, 26.0], [unit([1, 0, -0.5]), [0, 1, 0], unit([0.5, 0, 1])]), 1.4); f.add(ell([2.6, 1.9, 4.2], [-7.0, 2.4, 25.8], [unit([1, 0, 0.45]), [0, 1, 0], unit([-0.45, 0, 1])]), 1.4);
  f.sub({ lo: [-5.6, -7, 24.6], hi: [5.6, 0.9, 36.2], d: (x, y, z) => Math.max((Math.hypot(x / 4.7, (z - 30.2) / 5.3) - 1) * 4.7, y - 0.9) }, 0.35);
  const comb = (p) => { const x = p[0] * (1 - 0.018 * (p[2] - 30)) / (0.62 + 0.028 * (36 - p[2])); return 0.65 * Math.sin(x * 2.1 + 0.9 * Math.sin(p[2] * 0.42 + 0.3 * x)) + 0.35 * Math.sin(x * 5.3 + 1.2 * Math.sin(p[2] * 0.5 + 1)); }; f.warp(f.lo, f.hi, (x, y, z) => 0.13 * comb([x, y, z]) * ss(36.6, 33, z));
  const W = (p) => { const x = p[0]; const lo = ss(33, 28.6, p[2]); const l = ss(1.8, 5.2, x) * lo; const r = ss(-1.8, -5.2, x) * lo; const b = Math.max(0, lo * ss(1.5, 4.6, p[1]) - l - r); const e = (z, q) => ss(z, z - 5, p[2] + q); const [el, er, eb] = [e(29.4, -0.35 * Math.max(0, x - 6)), e(28.6, -0.35 * Math.max(0, -x - 6)), e(26.6, 0)]; return [['head', Math.max(0, 1 - l - r - b)], ['hairL', l * (1 - el)], ['endL', l * el], ['hairR', r * (1 - er)], ['endR', r * er], ['hairB', b * (1 - eb)], ['endB', b * eb]]; };
  const hue = (p, n, cav) => { const q = find(p); const top = ss(32.4, 36.2, p[2] - 0.75 * p[1]); const c = 0.045 * comb(p); const low = ss(25.5, 17.6, p[2] - 0.32 * Math.max(0, Math.abs(p[0]) - 5)); if (top > 0.02) return { m: 'crown', s: 0.28 + 0.28 * top + c + 0.14 * n[2] - 0.4 * cav + 0.12 * Math.exp(-(((p[0] - 2.6) / 2.4) ** 2)) * top }; return { m: 'hair', s: 0.2 + 0.1 * n[2] + 1.5 * c - 0.3 * cav + 0.66 * Math.max(low, 0.7 * ss(0.55, 0.95, q.t)) }; };
  S.surface('hair', f, { tris: 4600, crease: 0.9, ao: 0.4, whole: true, colour: 0.9, skin: W, paint: (p, n, { cav }) => hue(p, n, cav) });
  // two curtains from the parting, down beside the face and behind the jaw
  for (const s of SIDES) { const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; for (const [i, [pts, w]] of [[[[0.2, -3.9, 36.0], [2.9, -4.3, 34.7], [4.9, -3.2, 31.6], [5.3, -2.1, 28.2], [4.8, -1.2, 25.6], [5.6, -1.0, 23.8]], 1.25], [[[0.2, -2.4, 37.0], [3.4, -2.8, 35.8], [5.6, -1.6, 32.0], [6.1, -0.4, 28.0], [6.4, 0.2, 25.0], [7.6, 0.2, 23.6]], 1.5]].entries()) S.sweep(`curtain ${s}${i}`, { pts: pts.map(X), seg: 15, sides: 8, up: (t) => unit(X([0.35 + 0.6 * ss(0, 0.5, t), -1 + 0.4 * t, 0.5 * (1 - t)])), round: 0.7, whole: true, caps: false, ao: 0.35, width: (t) => w * (0.4 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.86)) ** 0.7) * (1 - 0.95 * ss(0.8, 1, t)), thick: (t) => 0.62 * (1 - 0.8 * ss(0.7, 1, t)), bump: (t, a) => 0.05 * Math.sin(a * 5), paint: ({ t, top, side: q }) => (t < 0.45 ? { m: 'crown', s: 0.56 - 0.26 * ss(0.1, 0.45, t) + 0.12 * top + 0.05 * Math.sin(q * 7) } : { m: 'hair', s: 0.22 + 0.08 * top + 0.05 * Math.sin(q * 7) + 0.6 * ss(0.62, 1, t) }), skin: (p, { t }) => { const k = 0.6 * ss(0.6, 1, t); return [['head', 1 - k], [`hair${s}`, k]]; } }); }
  // flecks of light in the night
  const R = [[24, 26.4, 0.4], [150, 30.4, 0.5], [172, 26.2, 0.4], [196, 32.6, 0.45], [212, 28.4, 0.4], [135, 25.0, 0.45], [188, 22.4, 0.4], [226, 24.6, 0.45], [98, 30.2, 0.4], [-96, 30.8, 0.4]].slice(1); starsOn(S, K, 'hair star', f, R, { c: [0, 1.4], reach: 13, skin: on('head'), s: 0.7, inner: 0.4 });
  // the garland: a fine band from ear to ear, nine stars on it
  const G = (a, k = 0) => [Math.sin(a * DEG) * (6.35 + k), -1.6 + 0.9 * Math.cos(a * DEG), 31.2 + Math.cos(a * DEG) * (6.5 + k)]; S.sweep('garland', { pts: Array.from({ length: 13 }, (_, i) => G(-104 + i * 17.33, -0.05)), seg: 30, sides: 6, up: (t) => { const a = (-104 + 208 * t) * DEG; return [Math.sin(a), 0, Math.cos(a)]; }, whole: true, ao: 0.1, width: () => 0.22, thick: 0.2, paint: () => ({ m: 'cream', s: 0.4 }), skin: on('head') });
  for (const [i, a] of [-112, -84, -56, -28, 0, 28, 56, 84, 112].entries()) { const c = G(a, 0.25); const big = i % 2 ? 1.35 : a === 0 ? 2.15 : 1.75; const ear = Math.abs(a) > 100; K.star(`garland star ${i}`, { at: ear ? [Math.sign(a) * 5.7, -3.2, 28.2] : add(c, [0, -0.55, 0]), out: unit([Math.sin(a * DEG) * 0.5, -1, 0.34 * Math.max(0, Math.cos(a * DEG))]), up: ear ? [0, 0, 1] : [Math.sin(a * DEG) * 0.55, 0, 1], r: big, inner: 0.52, points: 5, h: big * 0.36, m: 'cream', s: 0.86, lo: 0.3, glow: 0.08, ao: 0.1, skin: on('head') }); }
}

// ---- the gown -----------------------------------------------------------------------------------------------------------

/** The overskirt: u once round from behind (0.5 ahead), v from the waist to the hem. It is widest at the sides, longest before and behind; seven waves run out of the hem. */
const WAVES = 8;
const skirtAt = (u, v) => {
  const a0 = u * Math.PI * 2 + Math.PI; const sd = Math.abs(Math.sin(a0)); const c = Math.cos(WAVES * a0 + 0.7); const lobe = (0.5 + 0.5 * c) ** 1.8; const t = ss(0.62, 1, v); const hook = ss(0.84, 1, v);
  const a = a0 + (0.3 * t * t + 0.12 * hook) * lobe;   // every wave runs on to her left as it falls, and hooks over at its end
  const R = mix(2.7, mix(8.2, 11.0, sd ** 1.4), v ** 1.3) + 0.6 * c * v ** 1.4 + (2.7 * t ** 1.4 - 0.5 * hook) * lobe; const z = 20.6 - mix(12.4, 8.2, sd ** 1.6) * v ** 0.92 - 3.3 * lobe * v ** 3 + 3.0 * lobe * hook ** 1.7;
  return [Math.sin(a) * R, 0.2 - Math.cos(a) * R * 0.86, z];
};
const DRESS_HEM = [[-26, 2.9], [26, 2.7], [78, 3.0], [130, 2.8], [182, 2.7], [234, 3.0], [284, 2.8]];
const FRONT = 0.098;   // half the width of the panel ahead (and behind), as a share of the way round
function dress(S, K) {
  const four = quarters('skirt', 'chest', 19.4, 12.5, [0, 0.2]);
  // the bodice and the plain long dress, closed all round
  const { f: under } = gown(S, 'dress', { z0: 2.2, z1: 24.4, R: [6.0, 5.3, 4.6, 4.0, 3.5, 3.0, 2.5, 2.6, 2.7, 1.5], mid: () => [0, 0.1], sy: 0.84, th: 3, depth: 0.36, h: 0.24, tris: 1700, lo: [-7.4, -6.6, 1.2], hi: [7.4, 6.6, 25.2], V: [[0, 0.5], [52, 0.55], [104, 0.5], [156, 0.55], [208, 0.5], [260, 0.55], [312, 0.5]], cut: () => 4.1, E: DRESS_HEM, skin: (p) => { const k = ss(20, 15, p[2]); const s = ss(14, 6, p[2]) * 0.4; return [['chest', 1 - k], ['body', k * (1 - s)], ...four([p[0], p[1], 4]).map(([j, w]) => [j, w * k * s])]; }, paint: (p, n, q) => { const c = folded('gown', n, q, 0); return { ...c, s: 0.12 + 0.5 * c.s * 0.5 + 0.5 * ss(10, 3.4, p[2]) }; } });
  S.sweep('dress hem', { pts: Array.from({ length: 51 }, (_, i) => { const a = ((i - 1) / 48) * Math.PI * 2; const z = torn(DRESS_HEM, () => 4.1)(((a / DEG) % 360 + 360) % 360) + 0.22; return snap(under, [Math.sin(a) * 6.0, 0.1 - Math.cos(a) * 5.0, z], 0.05); }), seg: 76, sides: 6, up: [0, 0, 1], caps: false, whole: true, ao: 0.2, width: () => 0.24, thick: 0.24, paint: ({ top }) => ({ m: 'gown', s: 0.9 + 0.08 * top }), skin: (p) => { const s = 0.4; return [['body', 1 - s], ...four([p[0], p[1], 4]).map(([j, w]) => [j, w * s])]; } });
  const inFront = (u) => Math.min(Math.abs(u - 0.5), u, 1 - u) < FRONT;
  K.sheet('overskirt', { nu: 128, nv: 24, at: skirtAt, thick: () => 0.3, tris: 6000, error: 0.008, colour: 0.6, out: (p) => [p[0], p[1], 3], rim: 0, ao: 0.4, whole: true, skin: four, paint: ({ u, v, back }) => { const a = u * Math.PI * 2 + Math.PI; const f = Math.cos(WAVES * a + 0.7); const s = 0.22 + 0.07 * f * v + 0.56 * ss(0.5, 1, v) + (back ? -0.12 : 0); return { m: inFront(u) && !back ? 'panel' : 'gown', s }; } });
  // its edges in mint: the hem, and the seams of the panels
  const hemN = 128; S.sweep('hem', { pts: Array.from({ length: hemN + 3 }, (_, i) => skirtAt((((i - 1) / hemN) % 1 + 1) % 1, 1)), seg: 176, sides: 5, up: (t) => { const p = skirtAt(((t * (hemN + 2) - 1) / hemN + 1) % 1, 1); return unit([p[0], p[1], 2]); }, caps: false, whole: true, ao: 0.1, width: () => 0.34, thick: 0.3, paint: ({ top }) => ({ m: 'gown', s: 0.92 + 0.08 * top }), skin: four });
  for (const u of [0.5 - FRONT, 0.5 + FRONT, FRONT, 1 - FRONT]) S.sweep(`seam ${u}`, { pts: Array.from({ length: 12 }, (_, i) => { const v = mix(0.03, 0.985, i / 11); const p = skirtAt(u, v); return add(p, mul(unit([p[0], p[1], 3]), 0.2)); }), seg: 18, sides: 5, up: (t) => { const p = skirtAt(u, t); return unit([p[0], p[1], 3]); }, whole: true, ao: 0.1, width: (t) => 0.16 + 0.14 * t, thick: 0.16, paint: ({ top }) => ({ m: 'gown', s: 0.88 + 0.1 * top }), skin: four });
  // constellations: the art's own, across the front and across the back; and scattered small stars
  const find = (x, z, sgn) => { let m = 1e9; let b = [0.5, 0.5]; for (let i = 0; i < 160; i++) for (let j = 4; j < 58; j++) { const u = i / 160; const v = j / 60; const p = skirtAt(u, v); if (p[1] * sgn < 0) continue; const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < m) { m = d; b = [u, v]; } } const e = 0.004; const p = skirtAt(...b); const n0 = unit(cross(sub(skirtAt(b[0] + e, b[1]), p), sub(skirtAt(b[0], b[1] + e), p))); const n = n0[0] * p[0] + n0[1] * p[1] > 0 ? n0 : mul(n0, -1); return { uv: b, p, n }; };
  for (const [side, P, links] of [[-1, [[-6.9, 13.4], [-3.6, 14.8], [0.2, 17.4], [4.6, 13.0], [7.2, 12.2], [4.0, 10.8]], [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5]]], [1, [[7.2, 13.4], [4.0, 14.6], [-0.4, 17.2], [-2.2, 12.8], [-0.2, 10.6], [-4.6, 10.8]], [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5]]]]) {
    const Q = P.map(([x, z]) => find(x, z, side)); Q.forEach((q, i) => K.star(`constellation ${side}${i}`, { at: add(q.p, mul(q.n, 0.36)), out: q.n, up: across([0, 0, 1], q.n), r: i === 2 ? 1.3 : 1.05, inner: 0.42, points: 4, h: 0.22, m: 'cream', s: 0.86, lo: 0.14, glow: 0.14, back: false, ao: 0, skin: four }));
    for (const [i, [a, b]] of links.entries()) S.sweep(`link ${side}${i}`, { pts: [0.1, 0.26, 0.42, 0.58, 0.74, 0.9].map((t) => { const u = mix(Q[a].uv[0], Q[b].uv[0], t); const v = mix(Q[a].uv[1], Q[b].uv[1], t); const p = skirtAt(u, v); return add(p, mul(unit(lerp3(Q[a].n, Q[b].n, t)), 0.42)); }), seg: 8, sides: 4, up: Q[a].n, caps: false, whole: true, occludes: false, ao: 0, width: () => 0.12, thick: 0.05, paint: () => ({ m: 'cream', s: 0.6, glow: 0.1 }), skin: four });
  }
  for (const [i, [u, v]] of [[0.3, 0.4], [0.27, 0.66], [0.36, 0.72], [0.22, 0.5], [0.68, 0.46], [0.75, 0.62], [0.64, 0.74], [0.8, 0.42], [0.47, 0.66], [0.54, 0.76], [0.14, 0.44], [0.17, 0.7], [0.88, 0.5], [0.84, 0.74], [0.03, 0.72], [0.96, 0.34]].entries()) { const p = skirtAt(u, v); const e = 0.004; const n0 = unit(cross(sub(skirtAt(u + e, v), p), sub(skirtAt(u, v + e), p))); const n = n0[0] * p[0] + n0[1] * p[1] > 0 ? n0 : mul(n0, -1); K.star(`fleck ${i}`, { at: add(p, mul(n, 0.2)), out: n, up: across([0, 0, 1], n), r: 0.38 + 0.14 * (i % 3), inner: 0.42, points: 4, h: 0.1, m: 'cream', s: i % 2 ? 0.55 : 0.8, lo: 0.1, glow: 0.12, back: false, ao: 0, skin: four }); }
  // two pointed slippers
  for (const s of SIDES) { const o = sideOf(s); const y = s === 'L' ? -0.9 : 0.6; S.sweep(`slipper ${s}`, { pts: [[o * 1.4, 0, 8], [o * 1.5, y * 0.6, 5], [o * 1.45, y - 0.3, 2.4], [o * 1.3, y - 0.9, s === 'L' ? 0 : 0.6]], seg: 10, sides: 9, up: [0, -1, 0], whole: true, caps: false, ao: 0.35, width: (t) => 1.12 * (1 - 0.2 * t) * (1 - ss(0.72, 1, t) ** 2 * 0.84), thick: (t) => 1.0 * (1 - 0.15 * t) * (1 - ss(0.72, 1, t) ** 2 * 0.84), paint: ({ t, n }) => ({ m: 'skin', s: 0.6 + 0.1 * n[2] + 0.12 * ss(0.3, 0.9, t) }), skin: on(`foot${s}`) }); }
}

function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [a, b, c] = [J.shoulder[s], J.elbow[s], J.wrist[s]];
    limb(S, s, { a, b, c, r: [0.98, 0.8, 0.62], tris: 420, h: 0.15, soft: 0.9, base: 'chest', inner: 2.8, paint: (p, n, { cav }) => ({ m: 'skin', s: 0.76 + 0.08 * n[2] - 0.45 * cav }) });
    const h = field([-1.9, -1.0, -1.2], [1.9, 3.3, 1.2], 0.11); h.add(ell([0.82, 1.0, 0.52], [0, 0.7, 0])); for (const [i, g, L] of [[-0.56, -0.26, 1.15], [0, 0, 1.45], [0.56, 0.24, 1.2]]) h.add(cone([i, 1.3, 0], [i + g * L, 1.3 + L, -0.16], 0.33, 0.24), 0.14); h.add(cone([0.7 * o, 0.4, -0.05], [1.3 * o, 1.2, -0.25], 0.32, 0.24), 0.2);
    S.surface(`hand ${s}`, h, { tris: 380, place: placeAt(c, HANDS[s]), crease: 0.4, ao: 0.3, whole: true, skin: skinBy([[`hand${s}`, ell([0.9, 0.9, 0.9], c)], [`grip${s}`, ell([0.9, 0.9, 0.9], add(c, mul(HANDS[s][1], 2.6)))]], 1.0), paint: (p, n, { cav }) => ({ m: 'skin', s: 0.78 - 0.4 * cav + 0.08 * n[2] }) });
  }
}

/** The bow at her neck, a loop to either side like a small capelet, tails behind, a star for a clasp. */
function bow(S, K) {
  for (const s of SIDES) { const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z];
    S.sweep(`bow ${s}`, { pts: [[0.2, -2.6, 23.9], [1.8, -2.7, 24.4], [3.5, -1.7, 24.5], [4.6, -0.6, 23.9]].map(X), seg: 9, sides: 8, up: unit(X([0.3, -1, 0.4])), round: 0.6, whole: true, ao: 0.3, width: (t) => mix(0.6, 1.5, ss(0, 0.75, t)), thick: (t) => 0.5 - 0.15 * t, bump: (t, a) => 0.1 * Math.sin(a * 4), paint: ({ side, t, top }) => ({ m: 'teal', s: 0.5 + 0.14 * top + 0.12 * Math.cos(side * 6) + 0.24 * ss(0.8, 1, t) }), skin: on('bow') });
    S.sweep(`collar ${s}`, { pts: [[0, 2.0, 24.2], [1.6, 1.6, 24.4], [2.4, 0, 24.3], [1.6, -1.9, 24.0], [0.1, -2.5, 23.8]].map(X), seg: 12, sides: 6, up: (t) => unit(X([Math.sin(Math.PI * t), Math.cos(Math.PI * t), 0.6])), whole: true, ao: 0.3, width: () => 0.62, thick: 0.4, paint: ({ top }) => ({ m: 'teal', s: 0.44 + 0.2 * top }), skin: on('chest') });
    S.sweep(`bow back ${s}`, { pts: [[0.1, 2.1, 24.0], [1.6, 2.7, 24.2], [3.2, 2.5, 23.8], [4.2, 2.0, 23.0]].map(X), seg: 7, sides: 7, up: unit(X([0.1, 1, 0.4])), round: 0.6, whole: true, ao: 0.3, width: (t) => mix(0.5, 1.2, ss(0, 0.8, t)), thick: 0.36, paint: ({ side, top }) => ({ m: 'teal', s: 0.5 + 0.14 * top + 0.1 * Math.cos(side * 6) }), skin: on('chest') }); }
  K.star('clasp', { at: [0, -3.2, 23.7], out: [0, -1, 0.14], up: [0, 0, 1], r: 1.5, inner: 0.52, points: 5, h: 0.5, m: 'cream', s: 0.88, lo: 0.3, glow: 0.1, ao: 0.1, skin: on('bow') });
}
export default { build, J, EYES };

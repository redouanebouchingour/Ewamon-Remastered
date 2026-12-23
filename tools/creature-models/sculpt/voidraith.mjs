// Voidraith (Dark / Ghost, what Umbrit grows into): death in a violet robe. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a tall lean reaper bent forward from the hips; Umbrit's hood, narrow now and pointed at the back, and in it a skull at last: bone, grey towards
// the brow, black sockets, a long jaw; heavy folds of a cowl round the neck and a short torn mantle over square shoulders; a robe drawn in at the waist that falls
// in long folds, wide at the hem, torn to strips that stream back to its left; wide sleeves that end in rags, out of them black hands with long, hooked, bony
// fingers; bone showing through tears at both thighs, a shoulder and a forearm; wisps of violet fire behind the left shoulder, over the right hand and at the hem.
// The stance is the game's: facing -Y, stooped, both hands out and low, the hem just on the ground.
import { DEG, add, both, clamp, cone, cross, ell, field, lerp3, mix, mul, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { clawHand, fire, folded, gown, handAxes, lr, on, quarters } from './darkone.mjs';
import { SIDES, sideOf, skinBy } from './lib/kit.mjs';
import { patch } from './lib/skin.mjs';
import { hoodOf } from './umbrit.mjs';

const RAMPS = {
  cloth: [[0, '#0d0812'], [0.2, '#231828'], [0.42, '#3d2c45'], [0.62, '#58435f'], [0.82, '#765f7b'], [1, '#a08ca2']],
  robe: [[0, '#0b060d'], [0.2, '#201421'], [0.42, '#362538'], [0.62, '#4f394f'], [0.82, '#6e556c'], [1, '#9a8094']],
  void: [[0, '#040307'], [1, '#171020']],
  bone: [[0, '#2e2018'], [0.2, '#6a5442'], [0.42, '#ac9270'], [0.64, '#dcc8a0'], [0.84, '#f6e8c4'], [1, '#fff8e2']],
  hand: [[0, '#060509'], [0.35, '#17131c'], [0.65, '#322a38'], [1, '#6a5e70']],
  claw: [[0, '#08070b'], [0.5, '#2a2430'], [1, '#8a7e90']],
  magic: [[0, '#2a0e40'], [0.3, '#4e2272'], [0.6, '#7a3ab0'], [0.85, '#a862e0'], [1, '#d6a4ff']],
  eye: [[0, '#6a2ca0'], [0.5, '#b070f0'], [1, '#f0d8ff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const HC = [0, -7.4, 33.8]; const SK = [0, -9.3, 32.6]; const SKR = 1.22;
/** The skull's own numbers put on the body: a little bowed. */
const sk = ([x, y, z]) => { const a = 6 * DEG; return add(SK, mul([x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)], SKR)); };
export const J = {
  body: [0, 0.8, 12], chest: [0, 0.6, 21], head: [0, -4.8, 30.2], jaw: sk([0, 0.6, -0.9]), eye: lr(sk([0.86, -1.42, 0.4])), tip: [0.6, -3.0, 37.8],
  shoulder: lr([6.2, -1.4, 28.0]), elbow: lr([11.4, -0.6, 23.4]), wrist: lr([15.0, -6.4, 21.0]),
  robeF: [0, -3, 18], robeB: [0, 4, 18], robeL: [3.4, 0.8, 18], robeR: [-3.4, 0.8, 18], hem: [2.2, 6.0, 6.0], cuff: lr([13.4, -4.4, 20.6]), wispS: [5.6, 2.6, 30.6], wispH: [-15.6, -7.2, 22.8], wispB: [8.6, 9.6, 8.4],
};
export const HANDS = Object.fromEntries(SIDES.map((s) => [s, handAxes([sideOf(s) * 0.5, -0.8, -0.32], [sideOf(s) * 0.25, -0.35, 1])]));
/** The robe's middle: stooped over the waist, the hem blown back to its left. */
const mid = (z) => [1.8 * ss(18, 1, z), mix(-2.8, 1.6, ss(30, 18, z)) + 3.2 * ss(18, 1, z) ** 1.2];
const four = quarters('robe', 'chest', 21, 11, [0.6, 1.6]);
const robeW = (p) => { const k = 0.6 * ss(6.4, 1.5, p[2]) * ss(-3, 4, p[1] + 0.5 * p[0]); return [...four(p).map(([j, w]) => [j, w * (1 - k)]), ['hem', k]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  hood(S); skull(S); cowl(S); robe(S); arms(S); wisps(S);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

function hood(S) {
  hoodOf(S, {
    lo: [-7, -15, 25.6], hi: [7, 3, 41.2], h: 0.2, masses: [[ell([4.9, 5.7, 5.2], HC), 0], [cone([0, -6.0, 31.6], [0, -3.4, 27.8], 4.7, 4.6), 1.6]], half: [[0, 37.5], [2.1, 36.4], [3.3, 34.4], [3.4, 32.0], [2.6, 29.6], [0, 28.0]], deep: -8.0, rim: 0.44,
    tip: { pts: [[0.2, -6.0, 36.4], [0.5, -3.6, 37.6], [1.0, -1.0, 37.5], [1.6, 1.0, 36.0]], r: [3.0, 2.0, 1.2, 0.3] }, tris: 2500, tone: 0.02, lining: 0.04, skin: (p) => { const k = ss(-2.6, 0, p[1]) * ss(34.6, 36.4, p[2]); return [['head', 1 - k], ['tip', k]]; },
    crease: (x, y, z) => { const a = Math.atan2(x, z - 31); return 0.22 * ss(31, 35, z) * ss(-11.4, -8.4, y) * Math.sin(a * 6 + 0.6 * y) + 0.24 * ss(33, 30, z) * Math.sin(Math.atan2(x, -(y + 5)) * 7 + z); },
  });
  const v = field([-4.6, -11.6, 26.8], [4.6, -4, 38.8], 0.34); v.add(ell([4.3, 4.4, 5.2], [0, -6.4, 32.8])); v.and({ d: (x, y) => y + 5 });
  S.surface('void', v, { tris: 260, ao: 0.1, whole: true, occludes: false, skin: on('head'), paint: () => ({ m: 'void', s: 0.3 }) });
}

/** The skull: a high grey brow, sockets, a nose, cheekbones; the jaw on a joint of its own, teeth in both. */
function skull(S) {
  const E = (r, p, b = null) => ell(r.map((q) => q * SKR), sk(p), b); const C = (a, b, ra, rb) => cone(sk(a), sk(b), ra * SKR, rb * SKR);
  const f = field(add(SK, [-3.8, -4.4, -4.6]), add(SK, [3.8, 4.6, 5.2]), 0.12);
  f.add(E([2.0, 2.3, 2.1], [0, 0.3, 1.3])); f.add(E([1.5, 1.2, 1.2], [0, -1.2, 0.2]), 0.6); f.add(both(C([1.55, -1.15, -0.5], [1.75, 0.2, -0.2], 0.42, 0.38)), 0.35); f.add(E([0.95, 0.8, 0.85], [0, -1.55, -1.0]), 0.5);
  f.add(both(C([0.4, -2.1, 1.25], [1.5, -1.55, 1.45], 0.36, 0.34)), 0.3);   // the brow ridge
  f.sub(both(E([0.78, 1.0, 0.68], [0.9, -1.95, 0.42])), 0.18); f.sub(C([0.16, -2.6, -0.42], [0.05, -2.3, 0.0], 0.24, 0.1), 0.08); f.sub(C([-0.16, -2.6, -0.42], [-0.05, -2.3, 0.0], 0.24, 0.1), 0.08); f.sub(both(E([0.5, 0.8, 0.55], [1.35, -1.6, -1.15])), 0.25);
  const loc = (p) => { const a = -6 * DEG; const q = mul(sub(p, SK), 1 / SKR); return [q[0], q[1] * Math.cos(a) - q[2] * Math.sin(a), q[1] * Math.sin(a) + q[2] * Math.cos(a)]; };
  S.surface('skull', f, { tris: 2100, crease: 0.45, ao: 0.35, whole: true, colour: 2, error: 0.015, skin: on('head'), paint: (p, n, { cav, ridge }) => {
    const [x, y, z] = loc(p); const sock = Math.hypot((Math.abs(x) - 0.9) / 0.74, (z - 0.42) / 0.64); const nose = Math.hypot(Math.abs(x) / 0.36, (z + 0.32) / 0.42); if (y < -0.6 && (sock < 0.94 || (nose < 0.8 && y < -1.9))) return { m: 'void', s: 0.1 };
    return { m: 'bone', s: 0.86 - 0.7 * cav + 0.3 * (ridge - 0.3) - 0.42 * ss(0.8, 2.2, z) - 0.3 * ss(1.0, 1.9, Math.abs(x)) - 0.25 * ss(-1, 0.4, y) + 0.08 * n[2] };
  } });
  const j = field(add(SK, [-3, -4.4, -5.6]), add(SK, [3, 2.8, 1]), 0.12); j.add(both(C([1.4, 0.3, -0.9], [1.15, -0.5, -2.1], 0.34, 0.4))); j.add(both(C([1.15, -0.5, -2.1], [0.4, -1.75, -2.45], 0.42, 0.46)), 0.2); j.add(C([-0.4, -1.75, -2.45], [0.4, -1.75, -2.45], 0.48, 0.48), 0.2);
  S.surface('jaw', j, { tris: 560, crease: 0.4, ao: 0.3, whole: true, skin: on('jaw'), paint: (p, n, { cav, ridge }) => ({ m: 'bone', s: 0.66 - 0.6 * cav + 0.3 * (ridge - 0.3) + 0.1 * n[2] - 0.12 * ss(0.6, 1.4, Math.abs(loc(p)[0])) }) });
  // teeth: short and worn, a row in either jaw
  for (const top of [true, false]) for (let i = 0; i < (top ? 6 : 5); i++) { const x = (i - (top ? 2.5 : 2)) * 0.26; const y = -2.12 + 0.55 * x * x - (top ? 0 : -0.04); const a = sk([x, y, top ? -1.45 : -2.1]); const b = sk([x, y + 0.02, top ? -1.92 : -1.76]); S.sweep(`tooth ${top}${i}`, { pts: [a, lerp3(a, b, 0.5), b], seg: 2, sides: 5, up: [0, -1, 0], whole: true, ao: 0.1, width: (t) => 0.145 * SKR * (1 - 0.35 * t), paint: ({ t }) => ({ m: 'bone', s: 0.62 + 0.3 * t }), skin: on(top ? 'head' : 'jaw') }); }
  // a violet glint far back in each socket
  if (process.env.LOOK !== '0') for (const s of SIDES) { const g = field(sub(J.eye[s], [0.8, 0.8, 0.8]), add(J.eye[s], [0.8, 0.8, 0.8]), 0.12); g.add(ell([0.26, 0.2, 0.22], J.eye[s])); S.surface(`glint ${s}`, g, { tris: 40, ao: 0, occludes: false, skin: on(`eye${s}`), paint: () => ({ m: 'eye', s: 0.62, glow: 0.5 }) }); }
}

/** Folds of cloth round the neck, hanging deeper in front, and the short mantle torn off at the breast. */
function cowl(S) {
  const roll = (nm, z, rx, ry, dip, w, c, tone) => { const n = 26; const pts = Array.from({ length: n + 3 }, (_, i) => { const a = ((i - 1) / n) * Math.PI * 2; const fr = Math.max(0, Math.cos(a)) ** 1.6; return [Math.sin(a) * rx, c - Math.cos(a) * ry, z - dip * fr + 0.25 * Math.sin(a * 3 + z)]; }); S.sweep(`fold ${nm}`, { pts, seg: 40, sides: 7, up: (t) => { const p = spline(pts, t); return unit([p[0], p[1] - c, 1.1]); }, round: 1, caps: false, whole: true, ao: 0.5, width: (t) => w * (0.85 + 0.25 * Math.sin(t * 21 + z)), thick: () => w * 0.6, paint: ({ top, side }) => ({ m: 'cloth', s: 0.46 + tone + 0.22 * top - 0.12 * Math.abs(side) }), skin: (p) => { const k = 0.55 * ss(28.6, 31, p[2]); return [['chest', 1 - k], ['head', k]]; } }); };
  roll('a', 30.4, 4.9, 4.8, 3.2, 1.1, -4.0, 0.06); roll('b', 29.4, 6.0, 5.4, 4.4, 1.2, -3.0, 0); roll('c', 28.4, 7.0, 5.6, 5.2, 1.1, -2.3, 0.04);
  gown(S, 'mantle', {
    z0: 17.4, z1: 31.0, R: [7.4, 7.8, 7.9, 7.4, 6.2, 4.4], mid: (z) => [0, mix(-3.4, -0.4, ss(31, 22, z))], sy: 0.76, twist: 1.4, th: 0.6, depth: 0.55, h: 0.24, tris: 2300, lo: [-10.4, -11, 16.0], hi: [10.4, 9.6, 32.2], crease: 1.0,
    V: [[-30, 0.7], [4, 0.5], [34, 0.8], [70, 0.35], [110, 0.6], [148, 0.8], [180, 0.4], [214, 0.8], [252, 0.35], [290, 0.6]], cut: (i) => 23.4 + (i % 3) * 0.8, E: [[-34, 21.6], [-14, 19.0], [6, 17.6], [28, 20.2], [48, 22.0], [72, 24.0], [100, 24.2], [128, 21.4], [150, 18.8], [172, 20.4], [194, 18.2], [218, 20.8], [244, 22.8], [266, 24.0], [300, 23.6]],
    skin: (p) => { const a = ss(5.4, 8.6, Math.abs(p[0])) * ss(23.5, 25.5, p[2]) * 0.55; return [['chest', 1 - a], [p[0] > 0 ? 'armL' : 'armR', a]]; }, paint: (p, n, q) => (q.inside ? { m: 'cloth', s: 0.04 } : folded('cloth', n, q, 0.05 + 0.1 * ss(1.2, 0.2, q.edge))),
  });
}

function robe(S) {
  const { f } = gown(S, 'robe', {
    z0: 0.6, z1: 29.4, R: [12.4, 11.8, 10.8, 9.4, 7.2, 5.3, 5.2, 5.9, 5.6], mid, sy: 0.86, twist: -1.5, th: 0.8, depth: 0.85, h: 0.32, tris: 5200, lo: [-15.6, -13.0, -0.8], hi: [19, 18.8, 30.4], skin: robeW, crease: 1.2,
    V: [[-40, 0.5], [-16, 0.8], [14, 0.4], [34, 0.9], [66, 0.5], [92, 0.8], [116, 0.4], [142, 0.9], [168, 0.5], [190, 0.9], [220, 0.4], [250, 0.8], [282, 0.45]], cut: (i) => 5.6 + (i % 3) * 1.6,
    E: [[-42, 1.4], [-22, 0.4], [-4, 1.8], [14, 0.5], [32, 1.6], [50, 0.4], [70, 2.0], [90, 0.8], [110, 1.8], [130, 0.6], [150, 1.6], [172, 0.6], [192, 1.6], [212, 0.4], [234, 1.6], [254, 0.5], [276, 1.8], [298, 0.6]],
    paint: (p, n, q) => (q.inside ? { m: 'robe', s: 0.03 } : folded('robe', n, q, 0.0 - 0.14 * ss(17, 21, p[2]) - 0.12 * ss(6, 1, p[2]))),
  });
  // strips off the hem, sharp and thin, two rows of them, longer and longer towards its back and left
  const strip = (i, a, L, z1, w, z0) => { const c = mid(4); const d = [Math.sin(a * DEG), -Math.cos(a * DEG)]; const far = clamp(L / 11); const g = unit([d[0] + 1.1 * far, d[1] + 0.7 * far, 0]); const r = 9.6 + 0.4 * Math.sin(i * 2.4); const p = (q, u, z) => [c[0] + d[0] * q + g[0] * u, c[1] + d[1] * q * 0.88 + g[1] * u, z]; const b = 0.5 * Math.sin(i * 4.1); S.sweep(`strip ${i}`, { pts: [p(r - 1.6, 0, z0 + 2.4), p(r + 0.3, 0.1 * L, z0 - 0.4), add(p(r + 0.6, 0.5 * L, mix(z0, z1, 0.72)), [b, 0, 0]), p(r + 0.7, L, z1)], seg: 8, sides: 6, up: (t) => unit([d[0], d[1], 0.25 + 1.1 * t * far]), round: 0.5, caps: false, whole: true, ao: 0.35, width: (t) => w * (0.5 + 0.5 * ss(0, 0.3, t)) * (1 - ss(0.12, 1.02, t)) + 0.03, thick: (t) => 0.42 * (1 - t) + 0.04, paint: ({ t, side, top }) => ({ m: 'robe', s: 0.34 + 0.07 * (i % 3) + 0.12 * top + 0.1 * Math.cos(side * 4 + i) - 0.12 * ss(0.25, 0, t) }), skin: (q) => { const k = ss(2, 9, q[1] + 0.6 * q[0]) * 0.8; return [...robeW(q).map(([n, x]) => [n, x * (1 - k)]), ['hem', k]]; } }); };
  const N = 34; for (let i = 0; i < N; i++) { const a = -160 + (i / N) * 360 + 4 * Math.sin(i * 3.3); const away = Math.exp(-(((((a - 96 + 540) % 360) - 180) / 62) ** 2)); strip(i, a, 1.6 + 6.6 * away + 1.4 * (i % 3) * (0.3 + away), i % 2 ? 0.4 + 0.8 * (i % 3) : 1.2 + 3.6 * away * ((i % 4) / 3), 1.15 + 0.3 * (i % 3) + 0.9 * away, 5.2 + 0.7 * (i % 3)); }
  // bone through the tears: a dark edge, then the bone
  const tear = (nm, x0, z0, L, w, tilt, skin) => { const c = Math.cos(tilt * DEG); const q = Math.sin(tilt * DEG); const sd = (g) => ([x, y, z]) => { if (y > mid(z)[1]) return 3; const u = (x - x0) * c + (z - z0) * q; const v = (z - z0) * c - (x - x0) * q; const t = clamp(v / L * 0.5 + 0.5); return Math.max(Math.abs(u + 0.18 * Math.sin(v * 1.7)) - (w + g) * Math.sin(Math.PI * t) ** 0.8 * (0.9 + 0.12 * Math.sin(v * 3 + x0)), Math.abs(v) - L - g) * 0.8; }; const lo = [x0 - 3.4, -12, z0 - L - 1.2]; const hi = [x0 + 3.4, 0, z0 + L + 1.2]; patch(S, `tear ${nm}`, f, lo, hi, sd(0.32), { h: 0.16, th: 0.05, tris: 170, skin, paint: () => ({ m: 'void', s: 0.2 }) }); patch(S, `bone ${nm}`, f, lo, hi, sd(-0.05), { h: 0.14, th: 0.14, tris: 200, skin, paint: (p, n) => ({ m: 'bone', s: 0.66 + 0.16 * n[2] + 0.1 * Math.sin(p[2] * 2.4) }) }); };
  tear('R', -5.0, 12.6, 2.3, 0.75, -10, robeW); tear('L', 4.6, 12.4, 2.8, 0.85, 26, robeW);
}

function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [a, b, c] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const y = unit(sub(c, b));
    const W = skinBy([['chest', ell([4.4, 3.8, 4.4], [0, -1.6, 26.0])], [`arm${s}`, cone(a, b, 2.5, 2.1)], [`fore${s}`, cone(b, add(c, mul(y, -1)), 2.1, 2.8)]], 1.6); const cuffW = (p) => { const k = 0.7 * ss(21.6, 17.6, p[2]) * ss(0, 2.5, sub(p, b).reduce((q, v, i) => q + v * y[i], 0)); return [...W(p).map(([j, w]) => [j, w * (1 - k)]), [`cuff${s}`, k]]; };
    const f = field([0, 1, 2].map((i) => Math.min(a[i], b[i], c[i]) - 5.4), [0, 1, 2].map((i) => Math.max(a[i], b[i], c[i]) + 4.4), 0.2); const end = add(b, mul(y, 5.2));
    f.add(ell([2.7, 2.7, 2.5], add(a, [o * 0.4, 0, 0]))); f.add(cone(a, b, 2.5, 2.05), 0.6); f.add(cone(b, end, 2.05, 3.0), 0.7); f.add(cone(add(b, [0, 0.4, -0.8]), add(end, [0, 0.5, -2.2]), 1.6, 2.7), 0.9);
    f.warp(f.lo, f.hi, (x, y1, z) => { const q = sub([x, y1, z], b); const t = q[0] * y[0] + q[1] * y[1] + q[2] * y[2]; const g = Math.atan2(z - b[2], x * o - b[0] * o + y1); return 0.3 * Math.sin(g * 4 + 0.35 * t) * ss(-4, 3, t) + 0.16 * Math.sin((t + 0.8 * (x * o - y1 * 0.6)) * 1.1) * ss(3, -1, t); });
    // cut off square to the arm, and hollow
    f.sub({ lo: f.lo, hi: f.hi, d: (x, y1, z) => { const q = sub([x, y1, z], end); return 0.6 - (q[0] * y[0] + q[1] * y[1] + q[2] * y[2]) - 0.5 * Math.sin(z * 2.6 + x * 1.4); } }, 0.15); f.sub(cone(add(b, mul(y, 2.6)), add(end, add(mul(y, 1.6), [0, 0.2, -1.0])), 1.0, 2.7), 0.2);
    S.surface(`sleeve ${s}`, f, { tris: 1500, crease: 1.0, ao: 0.4, whole: true, colour: 1.2, skin: cuffW, paint: (p, n, { cav, ridge }) => { const q = sub(p, b); const t = q[0] * y[0] + q[1] * y[1] + q[2] * y[2]; const ax = add(b, mul(y, t)); const out = sub(p, add(ax, [0, 0.2, -0.5])); const inside = t > 2.4 && (n[0] * out[0] + n[1] * out[1] + n[2] * out[2]) < -0.05; return inside ? { m: 'cloth', s: 0.05 } : { m: 'cloth', s: 0.46 + 0.16 * n[2] - 0.6 * cav + 0.4 * (ridge - 0.3) }; } });
    // rags hang from the cuff
    [[-1.3, -2.6, 5.4, 1.1], [0.0, -4.2, 6.8, 1.25], [1.2, -3.2, 5.8, 1.1], [2.3, -1.6, 4.6, 1.0], [-2.3, -1.0, 4.0, 0.95], [0.7, -3.4, 4.4, 1.0], [-0.7, -3.8, 4.8, 0.9]].forEach(([u, v, L, w], i) => { const X = unit(cross(y, [0, 0, 1])); const p0 = add(add(end, mul(y, -0.6 + 0.2 * (i % 2))), add(mul(X, u), [0, 0, v + 0.4])); S.sweep(`cuff rag ${s}${i}`, { pts: [p0, add(p0, add(mul(y, 0.5), [o * 0.1, 0.1, -0.35 * L])), add(p0, add(mul(y, 0.4), [o * 0.5, 0.5, -0.72 * L])), add(p0, add(mul(y, 0.9), [o * 1.0, 0.9, -L]))], seg: 7, sides: 6, up: add(y, [0, 0, 0.2]), round: 0.5, caps: false, whole: true, ao: 0.3, width: (t) => w * (1 - t ** 1.7) * (1 + 0.2 * Math.sin(t * 15 + i)) + 0.02, thick: (t) => 0.3 * (1 - t) + 0.05, paint: ({ side, t, top }) => ({ m: 'cloth', s: 0.36 + 0.1 * top + 0.12 * Math.cos(side * 4) + 0.08 * t }), skin: (p, { t }) => { const k = ss(0, 0.5, t); return [[`fore${s}`, 1 - k], [`cuff${s}`, k]]; } }); });
    clawHand(S, s, { at: add(c, mul(y, -0.4)), axes: HANDS[s], k: 1.18, m: 'hand', tone: 0.5, palm: [1.35, 1.6, 0.75], wrist: 0.85, r: [0.5, 0.46, 0.36], long: 2.1, clawS: 0.46, fat: 0.95, tris: 900, h: 0.13, bend: 1.7,
      fingers: [[[-1.2, 1.9, 0.3], [-2.1, 4.2, 0.3], [-2.3, 5.8, -1.5]], [[-0.4, 2.3, 0.35], [-0.7, 5.0, 0.5], [-0.8, 6.9, -1.4]], [[0.45, 2.3, 0.35], [0.8, 5.0, 0.4], [0.9, 6.8, -1.5]], [[1.15, 1.8, 0.2], [2.1, 3.9, 0.0], [2.4, 5.3, -1.7]], [[1.2, 0.4, -0.4], [2.6, 1.8, -1.2], [2.9, 3.0, -2.6]]] });
  }
}

/** Violet fire that leaks out of it: behind the left shoulder, over the right hand, at the hem. */
function wisps(S) {
  const thin = (o, k, list) => list.map(([pts, r]) => ({ pts: pts.map(([x, y, z]) => add(o, mul([x, y, z], k))), r: r.map((v) => v * k), k: 0.25 }));
  const curl = [[[[0, 0, -1.6], [0.4, 0.3, 0.6], [-0.7, -0.3, 2.4], [0.5, 0.4, 4.4], [-0.2, 0, 6.8]], [0.5, 0.62, 0.48, 0.34, 0.04]], [[[0.1, 0, 0.2], [1.3, -0.6, 1.0], [1.7, -0.8, 2.4], [2.9, -1.0, 3.6]], [0.42, 0.4, 0.3, 0.04]], [[[-0.4, 0, 1.8], [-1.6, 0.7, 2.6], [-1.6, 0.8, 3.8], [-2.5, 1.0, 5.0]], [0.36, 0.34, 0.26, 0.04]], [[[0, 0.2, -0.6], [-1.2, 0.4, -0.2], [-2.0, 0.6, 0.9]], [0.42, 0.34, 0.04]]];
  fire(S, 'wisp shoulder', thin(J.wispS, 1.0, curl), { h: 0.18, soft: 0.5, tris: 620, skin: on('wispS'), m: 'magic', top: 0.8, tip: 0.2, edge: 0.4, glow: 0.24 });
  fire(S, 'wisp hand', thin(J.wispH, 0.78, curl), { h: 0.16, soft: 0.5, tris: 480, skin: on('wispH'), m: 'magic', top: 0.8, tip: 0.2, edge: 0.4, glow: 0.24 });
  fire(S, 'wisp hem', thin(J.wispB, 0.9, curl), { h: 0.18, soft: 0.5, tris: 480, skin: on('wispB'), m: 'magic', top: 0.8, tip: 0.2, edge: 0.4, glow: 0.24 });
}
export default { build, J };

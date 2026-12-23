// Gravelwisp (Ghost / Ground, the first of the tomb spirits): a cloak that a dust devil has put on. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a big sand-coloured hood whose folds fall into lilac shadow, its point flopped over to its left; inside it nothing but the dark and two
// tall amber eyes; a scarf wound in slanting folds round the neck, one torn end hanging down in front; a short cloak torn into points, a purple lining with
// points of its own under it; out of the hem a twist of golden sand that runs to a point, a few grains falling off it; a wavering purple wisp of heat at
// either side. The back is the plain hood, the scarf and the cloak.
// The stance is the game's: facing -Y, afloat on the point of its sand (GROUND).
import { add, cone, dot, ell, field, len, mix, mul, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, sideOf } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { on } from './burrowyrm.mjs';
import { folded, gown, quarters } from './darkone.mjs';
import { inkLine } from './shiveruff.mjs';

export const GROUND = -1.2;
export const RAMPS = {
  cloth: [[0, '#2c2032'], [0.18, '#4e3856'], [0.34, '#775070'], [0.47, '#9c6a84'], [0.57, '#b87a5c'], [0.68, '#cf8e4c'], [0.84, '#e2a45c'], [1, '#f6c084']],
  lining: [[0, '#1c1424'], [0.3, '#3e2a48'], [0.6, '#684a6c'], [0.85, '#8c6888'], [1, '#b08cac']],
  void: [[0, '#0c0a12'], [0.4, '#1c1824'], [0.75, '#322a3a'], [1, '#4e4458']],
  sand: [[0, '#5e3014'], [0.25, '#9c5a22'], [0.5, '#d88428'], [0.72, '#f8a434'], [0.9, '#ffc054'], [1, '#ffdc90']],
  amber: [[0, '#b8620c'], [0.35, '#e69420'], [0.65, '#ffc03c'], [0.85, '#ffdc6c'], [1, '#fff2b0']],
  heat: [[0, '#3c1650'], [0.4, '#6e3290'], [0.75, '#9c5cc0'], [1, '#d2a4ea']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const TIP = [[0.6, 1.2, 34.6], [2.6, 2.2, 38.6], [6.4, 2.8, 39.2], [10.0, 3.0, 37.0], [12.8, 3.0, 33.8]];
export const SAND = [[0, 0.6, 14.5], [-0.8, 0.6, 9.6], [0.7, 0.4, 5.4], [-0.5, 0.2, 2.2], [0.2, 0.1, 0]];
const EYE = [3.0, -6.9, 26.6]; const ER = [1.55, 2.35];
/** The eyes' frames on the dark: x across, y into the hood, z up. */
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit([-o * 0.34, 1, 0.1]); const x = unit([1, o * 0.34, 0]); const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; return [s, { at: [o * EYE[0], EYE[1], EYE[2]], axes: [x, y, z] }]; }));
export const J = {
  body: [0, 0.4, 14], chest: [0, 0.4, 18.6], head: [0, 0.2, 21.8], tip1: spline(TIP, 0.26), tip2: spline(TIP, 0.62), end1: [3.6, -8.4, 18.6], end2: [5.4, -10.0, 14.2],
  skirtF: [0, -2.6, 17], skirtB: [0, 3.2, 17], skirtL: [3, 0, 17], skirtR: [-3, 0, 17], sand1: SAND[0], sand2: spline(SAND, 0.36), sand3: spline(SAND, 0.68), heat: { L: [14.0, 0.4, 21.6], R: [-14.0, 0.4, 20.6] },
};

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  hood(S); face(S); scarf(S); cloak(S); sand(S); heat(S);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

/** The mouth of the hood seen from the front: below 0 inside. Broad below the middle, drawn up to a soft point. */
const door = (x, z) => { const a = Math.abs(x + 0.4); const up = z > 26; const w = up ? 6.7 * Math.max(0.02, 1 - ((z - 26) / 7.6) ** 2) ** 0.62 : 6.7 * Math.sqrt(Math.max(0.0004, 1 - ((26 - z) / 4.6) ** 2)); return Math.max(a - w, (up ? z - 33.4 : 21.5 - z)); };
const headW = (p) => { const c = TIP; let m = 1e9; let u = 0; for (let i = 0; i <= 20; i++) { const d = len(sub(p, spline(c, i / 20))); if (d < m) { m = d; u = i / 20; } } const a = ss(0.14, 0.4, u) * ss(33.4, 36.4, p[2] + 0.35 * Math.max(0, p[0] - 5)); const b = ss(0.48, 0.76, u); const n = ss(23.4, 20.4, p[2]); return [['chest', n * (1 - a)], ['head', (1 - n) * (1 - a)], ['tip1', a * (1 - b)], ['tip2', a * b]]; };
function hood(S) {
  const f = field([-12, -11.6, 18], [14.6, 11.6, 42.4], 0.25);
  f.add(ell([9.8, 9.0, 8.0], [0, 0.6, 27.4])); f.add(ell([8.0, 7.6, 6.6], [0.4, 0.8, 31.6]), 2.4); f.add(cone([0.6, 0.6, 32.6], TIP[0], 5.8, 4.6), 2); f.add(ell([8.6, 7.8, 4.0], [0, 0.4, 22.4]), 2);
  const R = [4.6, 2.9, 1.9, 1.15, 0.14]; const at = (t) => { const x = t * 4; const i = Math.min(3, Math.floor(x)); return mix(R[i], R[i + 1], x - i); }; for (let i = 0; i < 18; i++) f.add(cone(spline(TIP, i / 18), spline(TIP, (i + 1) / 18), at(i / 18), at((i + 1) / 18)), i ? 0.3 : 1.4);
  // the brim: a thick roll of cloth round the opening, then the folds that run back from it and up to the point
  f.warp(f.lo, [14.6, 2, 42.4], (x, y, z) => 1.0 * Math.exp(-(((door(x, z) - 0.9) / 1.0) ** 2)) * ss(-1, -4.5, y));
  const crease = (p) => { const a = Math.atan2(p[0], -(p[1] - 0.6)); const lines = [[1.35, 0.5, 26, 9], [2.15, -0.35, 28, 8], [-1.45, -0.45, 27, 8], [-2.3, 0.3, 26, 7], [3.05, 0.2, 29, 7]]; return lines.reduce((m, [c, k, z0, L]) => { let d = a - c - (k * (p[2] - z0)) / 9; d = Math.atan2(Math.sin(d), Math.cos(d)) * 8; return Math.max(m, Math.exp(-((d / 0.7) ** 2)) * ss(L, L * 0.4, Math.abs(p[2] - z0))); }, 0); };
  f.warp(f.lo, f.hi, (x, y, z) => -0.75 * crease([x, y, z]) + 0.28 * Math.sin(z * 0.9 + 1.7 * Math.atan2(x, -y)) * ss(-4, 2, y));
  f.sub({ lo: [-8, -12, 20], hi: [8, 1.5, 35], d: (x, y, z) => Math.max(door(x, z) * 0.85, y - 0.5 + 0.06 * (x * x) * 0) }, 0.35);
  // the light falls from the upper right of the picture: the side away from it is all lilac shadow with a soft, folded edge
  const shade = (p, n) => ss(0.05, 0.75, 0.75 * n[0] - 0.5 * n[2] + 0.12 * Math.sin(p[2] * 1.1 + p[1] * 0.5) + 0.1 * Math.sin(p[2] * 0.45 + 1)) * 0.27;
  S.surface('hood', f, { tris: 4600, crease: 1.1, ao: 0.35, whole: true, colour: 1.1, error: 0.025, skin: headW, paint: (p, n, { cav }) => {
    const inside = door(p[0], p[2]) < 0.3 && p[1] < 1 && (n[1] > -0.35 || door(p[0], p[2]) < 0.02); if (inside) return { m: 'lining', s: 0.42 - 0.4 * ss(-8, -4, p[1]) };
    return { m: 'cloth', s: 0.78 + 0.1 * n[2] - shade(p, n) - 0.4 * crease(p) - 0.42 * cav + 0.08 * ss(1.4, 0.4, door(p[0], p[2])) };
  } });
}
/** The dark inside, and the two lights in it. */
function face(S) {
  const f = field([-8.6, -8.2, 18.6], [8.6, 4, 35], 0.34); f.add(ell([7.3, 6.0, 6.9], [0, -0.8, 26.8])); const W = (p) => headW([p[0], p[1], Math.min(p[2], 32)]);
  S.surface('void', f, { tris: 420, ao: 0, whole: true, skin: W, paint: (p, n) => ({ m: 'void', s: 0.5 + 0.34 * ss(0.2, -1, n[1]) * ss(9, 3, len([p[0], 0, p[2] - 27.5])) }) });
  const look = process.argv[1]?.endsWith('look.mjs');
  for (const s of SIDES) {
    const E = EYES[s]; const [rx, rz] = ER; glassEye(S, `eye ${s}`, E, 1, { r: ER, depth: 0.45, k: 1, rim: { m: 'amber', s: 0.22, glow: 0.3 }, joint: `eye${s}`, layers: [{ at: [0, 0], r: [rx * 0.84, rz * 0.88], m: 'amber', s: 0.56, glow: 0.42, rings: 3 }, { at: [0, -0.1], r: [rx * 0.56, rz * 0.66], m: 'amber', s: 0.86, glow: 0.5, rings: 3 }] });
    if (look) continue; const o = sideOf(s); const at = (l) => l.map(([x, z]) => add(add(E.at, mul(E.axes[0], x * o)), add(mul(E.axes[2], z), mul(E.axes[1], -0.5 + 0.05 * x * x))));
    for (const [nm, l] of [['shut', [[-1.3, -0.2], [-0.45, -0.42], [0.5, -0.5], [1.4, -0.62]]], ['happy', [[-1.4, -0.6], [-0.7, 0.45], [0, 0.8], [0.7, 0.45], [1.4, -0.6]]]]) { const v = S.M.pos.length / 3; inkLine(S, `${nm} ${s}`, `${nm}${s}`, at(l), 0.4, 'amber', 0.7); for (let i = v; i < S.M.pos.length / 3; i++) S.M.glow[i] = 0.45; }
  }
}

/** The scarf: three slanting wraps with a crease between each, and a torn end hanging in front. */
function scarf(S) {
  const W = (p) => { const k = ss(19.4, 22.6, p[2]); return [['chest', 1 - 0.6 * k], ['head', 0.6 * k]]; };
  const line = (p) => { const a = Math.atan2(p[0], -p[1]); return p[2] - 1.5 * Math.sin(a - 0.5) - 0.35 * Math.sin(3 * a + 1) - 0.8 * Math.cos(a) * -1 * 0.6; }; const L = [18.0, 20.3, 22.4];
  const f = field([-11.4, -11, 13.6], [11.4, 11, 26.4], 0.24); f.add(ell([9.5, 8.9, 4.2], [0, 0.2, 20.4])); f.warp(f.lo, f.hi, (x, y, z) => { const q = line([x, y, z]); let d = 0; for (const [i, l] of L.entries()) d += (0.62 * Math.exp(-(((q - l - 0.95) / 0.85) ** 2)) - 0.72 * Math.exp(-(((q - l) / 0.3) ** 2))) * (0.7 + 0.3 * Math.sin(Math.atan2(x, -y) * 2 + i * 2)); return d; });
  S.surface('scarf', f, { tris: 2400, crease: 0.8, ao: 0.42, whole: true, colour: 1.0, error: 0.025, skin: W, paint: (p, n, { cav }) => { const q = line(p); const c = L.reduce((m, l) => Math.max(m, Math.exp(-(((q - l) / 0.42) ** 2))), 0); return { m: 'cloth', s: 0.78 + 0.13 * n[2] - 0.42 * c - 0.5 * cav - 0.26 * ss(0.35, 1, 0.9 * n[0] + 0.2 * Math.sin(q * 2)) }; } });
  const P = [[2.6, -7.6, 20.0], [3.8, -9.2, 17.6], [5.2, -10.2, 14.2], [6.0, -11.0, 10.4], [6.2, -11.2, 8.4]];
  S.sweep('scarf end', { pts: P, seg: 16, sides: 10, up: [0.34, -1, 0.35], round: 0.5, whole: true, caps: false, ao: 0.35, width: (t) => mix(1.5, 2.6, ss(0, 0.5, t)) * (1 - ss(0.62, 1, t) ** 1.2 * 0.97) * (1 + 0.1 * Math.sin(t * 23)), thick: (t) => 0.62 * (1 - 0.5 * t), paint: ({ t, side, top }) => ({ m: 'cloth', s: 0.8 + 0.05 * top - 0.36 * Math.abs(side) ** 4 - 0.22 * ss(0.14, 0, t) - (top < -0.2 ? 0.36 : 0) - 0.12 * Math.exp(-(((side - 0.2) / 0.16) ** 2)) }), skin: (p, { t }) => { const b = ss(0.4, 0.66, t); const a = ss(0.02, 0.2, t); return [['chest', 1 - a], ['end1', a * (1 - b)], ['end2', a * b]]; } });
}

/** The cloak and, under it, its lining with points of its own. */
function cloak(S) {
  const W = quarters('skirt', 'body', 18.4, 9.5);
  const V = [[-18, 0.35], [38, 0.7], [71, 0.3], [122, 0.6], [150, 0.25], [206, 0.65], [262, 0.35], [291, 0.6]];
  gown(S, 'cloak', {
    z0: 3.6, z1: 19.6, R: [12.6, 11.9, 10.7, 9.1, 7.4, 6.0], sy: 0.9, V, twist: 1.3, depth: 0.85, th: 0.7, h: 0.27, tris: 3600, lo: [-14.6, -13.4, 2.6], hi: [14.6, 13.4, 20.6], skin: W, cut: (i) => 10.4 + ((i * 5) % 7) * 0.42,
    E: [[-50, 9.2], [-31, 7.4], [-6, 9.4], [16, 6.4], [46, 9.6], [60, 5.4], [88, 9.0], [104, 7.8], [131, 5.4], [158, 8.8], [178, 7.6], [204, 4.8], [231, 8.8], [250, 6.8], [276, 9.0], [292, 7.2]],
    paint: (p, n, q) => { if (q.inside) return { m: 'lining', s: 0.3 }; const c = folded('cloth', n, q, 0.26 + 0.05 * ss(1.4, 0.2, q.edge) - 0.24 * ss(0.15, 0.6, 0.95 * n[0] + 0.14 * Math.sin(q.deg * 0.09))); return c; },
  });
  gown(S, 'lining', {
    z0: 4.0, z1: 16.6, R: [10.6, 10.2, 9.2, 7.8, 6.2], sy: 0.9, V: V.map(([a, d]) => [a + 17, d]), twist: 0.5, depth: 0.8, th: 0.55, h: 0.3, tris: 1700, lo: [-12.6, -11.6, 3.0], hi: [12.6, 11.6, 17.6], skin: W, cut: (i) => 9.4 + (i % 3) * 0.7,
    E: [[-20, 7.0], [8, 8.6], [40, 6.6], [74, 5.4], [108, 7.0], [144, 6.8], [178, 7.6], [212, 6.4], [244, 5.8], [280, 6.6], [312, 7.2]], paint: (p, n, q) => (q.inside ? { m: 'lining', s: 0.1 } : { ...folded('lining', n, q, 0.12), glow: 0 }),
  });
}

/** The twist of sand it stands on, wound like a rope, and the grains that fall off it. */
function sand(S) {
  const W = (p, { t }) => { const a = ss(0.24, 0.48, t); const b = ss(0.56, 0.8, t); return [['sand1', 1 - a], ['sand2', a * (1 - b)], ['sand3', a * b]]; }; const wind = (t, a) => 0.5 + 0.5 * Math.sin(a * 2 + t * 26);
  S.sweep('sand', { pts: SAND, seg: 34, sides: 16, up: [0, -1, 0], whole: true, ao: 0.35, width: (t) => mix(5.6, 0.08, t ** 0.85) * (1 + 0.05 * Math.sin(t * 17)), bump: (t, a) => 0.17 * wind(t, a) ** 1.5, paint: ({ t, a, n }) => ({ m: 'sand', s: 0.42 + 0.34 * wind(t, a) + 0.12 * n[2] - 0.34 * ss(0.22, 0.02, t) + 0.12 * t }), skin: W });
  // grains: little cut stones close to the point
  for (const [i, [x, y, z, r]] of [[-3.0, -1.6, 5.6, 0.62], [3.2, -0.8, 3.8, 0.56], [-2.2, 1.4, 2.4, 0.5], [1.9, -1.6, 1.3, 0.5], [-1.4, -1.8, 0.6, 0.42]].entries()) { const f = field([x - 1.2, y - 1.2, z - 1.2], [x + 1.2, y + 1.2, z + 1.2], 0.2); f.add(ell([r, r * 0.9, r], [x, y, z])); for (const d of [[1, 0.3, 0.4], [-0.7, 0.6, 0.5], [0.2, -1, 0.3], [-0.3, 0.2, -1]]) { const u = unit(d); f.and({ d: (a, b, c) => dot(sub([a, b, c], [x, y, z]), u) - r * 0.72 }, 0.05); } S.surface(`grain ${i}`, f, { tris: 40, ao: 0, whole: true, occludes: false, skin: on('sand3'), paint: (p, n) => ({ m: 'sand', s: 0.66 + 0.24 * n[2] }) }); }
}

/** Heat that wavers beside it: a thin ribbon in an S, pointed at both ends. */
function heat(S) {
  for (const s of SIDES) { const o = sideOf(s); const c = J.heat[s]; const N = 9; const pts = Array.from({ length: N }, (_, i) => { const t = i / (N - 1); return [c[0] + o * (1.25 * Math.sin(t * Math.PI * 3 + 0.6) + 0.6 * t), c[1], c[2] + mix(-4.6, 4.6, t)]; }); S.sweep(`heat ${s}`, { pts, seg: 26, sides: 6, up: [0, -1, 0], round: 0.7, whole: true, occludes: false, caps: false, ao: 0, width: (t) => 0.85 * Math.sin(Math.PI * mix(0.03, 0.97, t)) ** 0.8, thick: (t) => 0.4 * Math.sin(Math.PI * mix(0.03, 0.97, t)) ** 0.8, paint: ({ side, t }) => ({ m: 'heat', s: 0.62 - 0.34 * Math.abs(side) ** 2 + 0.2 * t, glow: 0.14 }), skin: on(`heat${s}`) }); }
}

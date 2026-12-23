// The Pilgrim (the road to the Sky-Shrine; Sylvane keeps the shrine itself): he belongs to the order that counts the stars, but he counts them
// on foot, one hill further every night. About fifty, weather-worn, unhurried, glad of the company.
//
// Reads as: a wide straw hat hanging behind the shoulders like a low sun, a shorn grey head, a trimmed silver beard with one long tail bound in ink, a
// persimmon robe over one shoulder and warm white on the other, an ink sash, a long loop of beads, wrapped shins under a robe that opens to walk.
import { sculpture } from '../../src/sculpt.mjs';
import { drapes, normalOn, skirt } from './_drapes.mjs';
import { BASE, DEG, SKIN, SIDES, across, add, cloth, cone, cross, dot, ell, lerp3, mix, mul, onto, only, person, plan, rng, sg, spline, ss, sub, unit } from './_human.mjs';

export const P = plan({ wide: 1.06, legs: 1.0, torso: 1.02, head: 1.0, limb: 1.02 });
const { J } = P;
/** Where the hat hangs, and the pivots of all that swings. */
export const HAT = { at: [0, 5.0, 26.4], R: 6.8, lean: 6 };
export const HANG = {
  robeL: [3.0, -0.8, 18.8], robeR: [-3.0, -0.8, 18.8], robeB: [0, 2.2, 18.8], cloak: [0, 2.6, 27.4], beads: [0, -1.2, 28.2], beard: [0, -3.4, 30.8], gourd: [-3.5, -1.7, 19.4], hat: [0, 3.0, 29.2],
  sleeveL: lerp3(J.elbow.L, J.wrist.L, 0.45),
};
export const RAMPS = {
  ...BASE, skin: SKIN.brown,
  stub: [[0, '#4a3634'], [0.35, '#84706a'], [0.65, '#b8a498'], [1, '#e6d4c4']],
  hair: [[0, '#5c4a52'], [0.25, '#97838a'], [0.5, '#cfbdb6'], [0.75, '#f6e8d8'], [1, '#fff8ea']],
  iris: [[0, '#160a08'], [0.35, '#3c1d12'], [0.7, '#7a431f'], [1, '#c98a48']],
  lip: [[0, '#33120f'], [0.5, '#74332c'], [1, '#a8584a']],
  flame: [[0, '#5e160c'], [0.25, '#a8300c'], [0.5, '#ea5a10'], [0.75, '#ff7f28'], [1, '#ffae62']],
  lining: [[0, '#5a1a10'], [0.4, '#a03c14'], [0.7, '#cf6420'], [1, '#ee9040']],
  moon: [[0, '#7a5a58'], [0.28, '#b9968a'], [0.55, '#ecd3bc'], [0.8, '#fff0d8'], [1, '#fff8e6']],
  ink: BASE.ink,
  night: [[0, '#0a0e2c'], [0.3, '#152158'], [0.55, '#23388a'], [0.8, '#4059b4'], [1, '#8496dc']],
  gold: [[0, '#5c280c'], [0.3, '#b25e14'], [0.55, '#ee8e24'], [0.78, '#ffb842'], [1, '#ffe49c']],
  straw: [[0, '#5e2c14'], [0.3, '#a95a28'], [0.55, '#e08e4c'], [0.78, '#fab87c'], [1, '#ffdcb0']],
  bead: [[0, '#2a0e0c'], [0.35, '#5a2018'], [0.65, '#8c3c26'], [1, '#d08a5c']],
  gourd: [[0, '#5a2a10'], [0.35, '#a85e20'], [0.65, '#dc9440'], [1, '#ffd48c']],
};

const SASH = 20.1; const CUT = (z) => mix(-2.45, 1.75, (z - 20) / 9);   // the edge of the persimmon wrap: from the right hip up to the left side of the neck

export function make({ ramps = {} } = {}) {
  const RR = { ...RAMPS, ...ramps };
  const S = sculpture(RR); const T = person(S, P, RR); const K = T.M; const D = drapes(S, T); const R = rng(41); const j = (a) => (R() * 2 - 1) * a;
  const head = only('head'); const hip = only('root'); const loc = (p, n = [0, -1, 0]) => ({ p: mul(sub(p, P.C), 1 / P.k), n });

  // ---- the face: half-closed eyes that smile, long silver brows, the lines of a man who squints at the sky
  T.head({ jaw: 1.0, chin: 1.0, cheek: 0.95, nose: 1.1, noseW: 1.25, blush: 0.4, brow: 0.25, neckR: 1.28, long: 0.1, tris: 1550 });
  for (const s of SIDES) {
    const o = sg(s); eye(T, s);
    const B = [[0.62, 1.2, 0.12], [1.35, 1.5, 0.22], [2.2, 1.42, 0.26], [2.95, 0.98, 0.3]].map(([x, z, l]) => T.faceAt(o * x, z, l)); const tail = add(B[3].p, [o * 0.75, 0.25, -1.0]);
    S.sweep(`brow ${s}`, { pts: [...B.map((q) => q.p), tail], seg: 12, sides: 6, up: (t) => spline([...B.map((q) => q.n), unit([o, -0.7, 0])], t), round: 0.7, whole: true, occludes: false, ao: 0.1, skin: only(`brow${s}`), width: (t) => 0.36 * (0.7 + 0.4 * ss(0, 0.3, t)) * (1 - ss(0.45, 1.02, t) ** 1.2 * 1.02), thick: (t) => 0.26 * (1 - 0.7 * t), bump: (t, a) => 0.08 * Math.sin(a * 4 + t * 8), paint: ({ top, t }) => ({ m: 'hair', s: 0.6 + 0.2 * top + 0.14 * t }) });
  }
  D.years({ x: 3.12, z: -0.5, len: 0.46, s: 0.32, bag: 0.075, under: -1.3 });
  for (const o of [1, -1]) T.strip(`smile fold ${o}`, { joint: 'head', lift: 0.03, m: 'skin', s: 0.42, n: 8, edge: (t) => { const x = mix(0.95, 1.65, t ** 0.8); const z = mix(-1.55, -2.75, t); const w = 0.06 * Math.sin(Math.PI * mix(0.1, 1, t)) + 0.004; return [[o * (x - w), z], [o * (x + w), z]]; } });
  T.mouth({ w: 0.92, z: -2.6, curve: 0.3, th: 0.09, s: 0.08, lower: true });
  const starIn = (cx, cz, r, n = 4, inner = 0.36) => (x, z) => { const a = Math.atan2(x - cx, z - cz); const f = Math.abs((((a / (Math.PI * 2)) * n + 100.5) % 1) - 0.5) * 2; return Math.hypot(x - cx, z - cz) < r / (1 + (1 / inner - 1) * Math.min(1, f) ** 0.8); };
  T.fan('brow star', { cx: 0, cz: 2.45, n: 32, rings: 1, lift: 0.08, joint: 'head', inside: starIn(0, 2.45, 0.66), R: 1, paint: () => ({ m: 'gold', s: 0.8, glow: 0.12 }) });

  // ---- shorn grey; a beard kept short along the jaw, and the one long tail he has not cut since he took the vow
  const c0 = T.scalpAt(180, 72, 0).p; T.scalp({ tris: 760, th: 0.21, front: 3.4, temple: 1.0, nape: -2.3, m: 'stub', s: 0.55, paint: (p, n) => { const a = Math.atan2(p[0] - c0[0], p[1] - c0[1]); const q = Math.hypot(p[0] - c0[0], p[1] - c0[1]); return { m: 'stub', s: 0.52 + 0.14 * n[2] + 0.035 * (Math.sin(a * 23 + q * 1.9) + Math.sin(a * 14 + 1 - q * 2.6)) * ss(0.6, 2, q) }; } });
  const edgeOf = (a) => { const Q = [[0, -3.35], [12, -3.2], [20, -2.5], [30, -2.35], [45, -2.5], [60, -1.9], [71, 0.3], [92, 1.3]]; if (a >= 92) return 1.3; let i = 1; while (Q[i][0] < a) i++; const [p, q] = [Q[i - 1], Q[i]]; const x = (a - p[0]) / (q[0] - p[0]); return mix(p[1], q[1], x * x * (3 - 2 * x)); };
  const comb = (x, z) => Math.sin(x * 5.5 + z * 1.2 + Math.sin(z * 2) * 0.7);
  T.panel('jaw', T.face, { lo: P.h([-4.6, -5.2, -5.4]), hi: P.h([4.6, 0.9, 1.6]), h: 0.17, tris: 760, skin: head, th: (x, y, z) => 0.3 + 0.07 * comb(Math.atan2(x, -y) * 3.2, z), cut: (x, y, z) => { const [a, b, c] = mul(sub([x, y, z], P.C), 1 / P.k); const az = Math.atan2(Math.abs(a), -b - 0.2) / DEG; return Math.max(c - edgeOf(az), (az - 77) * 0.07, -4.75 - c, b - 0.1); }, paint: (p, n, { cav }) => ({ m: 'hair', s: 0.5 + 0.13 * comb(Math.atan2(p[0], -p[1]) * 3.2, p[2] - P.C[2]) - 0.4 * cav + 0.08 * n[2] }) });
  const beardW = (p) => { const t = ss(31.4, 28.2, p[2]); return [['head', 1 - t], ['beard', t]]; };
  const chin = T.faceAt(0, -3.75, 0).p; const tie = add(chin, [0.08, -0.62, -3.5]);
  const strand = (n, pts, W, o = {}) => S.sweep(`beard ${n}`, { pts, seg: o.seg ?? 9, sides: 6, up: [0, -1, 0.1], round: 0.6, ao: 0.35, caps: false, skin: beardW, width: o.w ?? ((t) => W * mix(1.1, 0.55, t)), thick: (t) => (o.w ? o.w(t) : W * mix(1.1, 0.55, t)) * 0.6, bump: (t, q) => 0.09 * Math.sin(q * 3 + t * 7), paint: ({ t, top: q, side }) => ({ m: 'hair', s: 0.56 + 0.16 * q + 0.1 * t - 0.12 * Math.abs(side) ** 2 + (o.tone ?? 0) }) });
  for (const [i, [x, y, W, tone]] of [[0, -0.05, 1.0, 0.04], [0.95, 0.4, 0.72, -0.05], [-0.95, 0.4, 0.72, -0.02], [0.5, -0.12, 0.42, 0.1], [-0.55, -0.12, 0.42, 0.08]].entries()) strand(i, [add(chin, [x, 0.5 + y, 0.3 - Math.abs(x) * 0.1]), add(chin, [x * 0.85, y - 0.45, -1.5]), add(tie, [x * 0.2, y * 0.3, 0.1])], W, { tone, seg: 7 });
  const tail = (W) => (t) => W * (0.55 + 0.65 * ss(0, 0.3, t)) * Math.max(0.02, 1 - t ** 2.2);
  strand('tail', [tie, add(tie, [0.1, -0.05, -1.9]), add(tie, [0.28, 0.25, -4.6])], 0, { w: tail(0.8), seg: 9 }); strand('tail b', [tie, add(tie, [-0.35, 0.12, -1.6]), add(tie, [-0.3, 0.3, -3.5])], 0, { w: tail(0.5), seg: 7, tone: -0.05 });
  for (const [i, dz] of [0.28, -0.12].entries()) T.cuff(`beard tie ${i}`, add(tie, [0, 0, dz]), [0, 0, 1], [0.56, 0.5], { w: 0.22, t: 0.2, m: i ? 'gold' : 'night', s: 0.6, n: 10, sides: 5, skin: beardW });
  for (const o of [1, -1]) {   // the moustache: short, brushed aside, into the beard at the corners of the mouth
    const m = [[0.1, -2.0, 0.12], [0.7, -2.1, 0.24], [1.25, -2.42, 0.26], [1.6, -2.95, 0.2]].map(([x, z, l]) => T.faceAt(o * x, z, l));
    S.sweep(`moustache ${o}`, { pts: m.map((q) => q.p), seg: 8, sides: 6, up: (t) => spline(m.map((q) => q.n), t), round: 0.6, ao: 0.2, caps: false, skin: head, width: (t) => 0.42 * (0.55 + 0.6 * ss(0, 0.35, t)) * Math.max(0.05, 1 - t ** 3), thick: (t) => 0.2 * Math.max(0.1, 1 - t ** 3), bump: (t, q) => 0.1 * Math.sin(q * 3 + t * 6), paint: ({ t, top: q }) => ({ m: 'hair', s: 0.6 + 0.14 * q + 0.06 * t }) });
  }
  T.cuff('earring', P.h([4.3, -0.15, -2.35]), [1, 0.35, 0], 0.5, { w: 0.13, t: 0.13, m: 'gold', s: 0.66, n: 12, sides: 5, skin: head, fwd: [0, 0, 1] });

  // ---- the body: warm white underneath, persimmon over the left shoulder
  T.garment('throat', { lo: [-3.2, -2.6, 24.6], hi: [3.2, 2.6, 31.6], tris: 240, m: 'skin', ao: 0.4, skin: T.near(['chest', 'neck']), add: [[ell([2.7, 1.65, 2.6], [0, -0.02, 26.1]), 0], [cone([0, 0.35, 27.1], [0, 0.42, 29.8], 1.35, 1.22), 1.5]], paint: (p, n, { cav }) => ({ m: 'skin', s: 0.74 - 0.4 * cav }) });
  const trunk = T.near(['root', 'chest']); const top3 = T.near(['root', 'chest', 'arm*']);
  const W = [[ell([2.85, 2.15, 3.2], [0, -0.05, 20.2]), 0], [ell([3.25, 2.2, 3.1], [0, 0.02, 24.4]), 1.8], [cone([-3.2, 0.35, P.shZ - 0.5], [3.2, 0.35, P.shZ - 0.5], 1.34), 1.5], ...SIDES.map((s) => [cone(J.shoulder[s], lerp3(J.shoulder[s], J.elbow[s], 0.1), 1.34, 1.26), 1.1])];
  const box = { lo: [-6.2, -3.8, 16.8], hi: [6.2, 4, 30.6], h: 0.2 }; const wrinkle = (x, y, z) => 0.07 * Math.sin(Math.abs(x) * 2.2 + z * 1.5) * ss(27.2, 24.8, z) * ss(18.6, 20.6, z);
  T.garment('shirt', { ...box, tris: 600, hollow: 0.5, m: 'moon', skin: top3, add: W, folds: wrinkle, cut: (x, y, z) => Math.max(18.9 - z, y < 0.4 ? Math.min(0.46 * Math.max(0, z - 24.4) - Math.abs(x), 0.6) * 0.9 : -1, Math.hypot(x / 1.9, (y - 0.4) / 1.6) < 1 && z > 27.7 ? 0.3 : -1), paint: cloth('moon', { s: 0.72, cav: 0.7 }) });
  const over = T.garment('over', { build: false, ...box, add: [...W, [cone([0, 0.35, 28.0], [0, 0.35, 28.8], 1.6, 1.3), 1.2]] });
  D.collar('collar', over, { skin: trunk, N: 14, line: [[0.1, 2.35, 28.9], [1.2, 1.7, 29.05], [1.55, 0.1, 28.8], [1.12, -1.6, 27.0], [0.35, -2.2, 24.9], [-0.75, -2.2, 22.2], [-1.15, -2.2, 20.8]], layers: [['moon', 0, 0.75, 0.2, 0.76], ['night', 0.66, 1.0, 0.3, 0.56]], over: (z) => 0.4 * ss(26.4, 24.4, z), taper: (z) => 1 - 0.18 * ss(25.6, 22.6, z) });
  const slant = (x, z) => (CUT(z) - x) * 0.87;
  T.panel('wrap', over, { lo: box.lo, hi: box.hi, h: 0.2, th: (x, y, z) => 0.36 + 0.1 * Math.sin((x * 0.5 + z * 0.87) * 1.9 + Math.sin(x * 1.3) * 0.6) * ss(0, -1.4, slant(x, z)), tris: 900, skin: top3, cut: (x, y, z) => Math.max(slant(x, z), 18.9 - z, x + 0.2 * z - 10.0, Math.hypot(x / 1.75, (y - 0.4) / 1.5) < 1 && z > 28.6 ? 0.3 : -1), paint: cloth('flame', { s: 0.62, cav: 0.7, ridge: 0.5 }) });
  // its border: ink with a gold thread, down the front and the back
  const edge = [[CUT(20.6), -5, 20.6], [CUT(22.6), -5, 22.6], [CUT(24.8), -5, 24.8], [CUT(26.8), -4.4, 26.8]].map(([x, y, z]) => onto(over, [x, y, z], [0, 1, 0]));
  const edgeB = [[CUT(27.0), 5, 27.0], [CUT(24.8), 5, 24.8], [CUT(22.6), 5, 22.6], [CUT(20.6), 5, 20.6]].map(([x, y, z]) => onto(over, [x, y, z], [0, -1, 0]));
  const rim = [...edge, [1.95, -0.7, 28.9], [2.0, 0.9, 28.9], ...edgeB];
  T.strap('wrap border', over, rim, { w: 0.46, t: 0.16, off: 0.42, seg: 40, sides: 6, dense: 30, m: 'night', s: 0.58, skin: top3 }); T.strap('wrap thread', over, rim, { w: 0.09, t: 0.07, off: 0.6, seg: 40, sides: 4, dense: 30, m: 'gold', s: 0.7, skin: top3, edge: 0 });

  // ---- the ink sash, a knot on his right, two loose ends
  const waist = T.near(['root', 'chest'], 2.2);
  T.ring('sash', over, { z: SASH, w: 1.62, t: 0.36, off: 0.42, m: 'night', n: 22, sides: 8, round: 0.35, skin: waist, paint: ({ top, side, t }) => ({ m: 'night', s: 0.56 + 0.1 * top - 0.12 * Math.abs(side) + 0.09 * Math.sin(side * 8 + Math.sin(t * 17) * 0.9) }) });
  T.ring('sash cord', over, { z: (a) => SASH + 0.1 * Math.sin(a * DEG * 2), w: 0.17, t: 0.17, off: 0.82, m: 'gold', s: 0.62, n: 22, sides: 5, skin: waist });
  const knt = onto(over, [-1.7, -7, SASH - 0.1], [0, 1, 0], 0.95);
  T.ball('sash knot', knt, 0.92, { m: 'night', out: [-0.25, -1, 0.1], flat: 0.75, seg: 10, rings: 6, skin: hip, paint: (c) => ({ m: 'night', s: 0.56 + 0.14 * c[1] + 0.1 * Math.sin(c[0] * 7 + c[1] * 2) }) });
  const legW = (p) => { const h = ss(18.8, 14.6, p[2]) * 0.9; const l = ss(-1.6, 1.6, p[0]); return [['root', 1 - h], ['legL', h * l], ['legR', h * (1 - l)]]; };
  for (const [i, [dx, z, x1, w]] of [[-0.5, 10.4, -0.7, 0.78], [0.45, 12.9, 0.5, 0.66]].entries()) S.sweep(`sash end ${i}`, { pts: [add(knt, [dx * 0.4, 0.1, -0.3]), add(knt, [dx, -0.25, -2.6]), [knt[0] + (dx + x1) / 2, knt[1] - 0.6, mix(knt[2], z, 0.6)], [knt[0] + x1, knt[1] - 0.95 + i * 0.1, z]], seg: 11, sides: 6, ease: (u) => [0, 0.12, 0.26, 0.42, 0.58, 0.74, 0.855, 0.86, 0.945, 0.95, 0.975, 1][Math.round(u * 11)], up: [0.1, -1, 0], round: 0.5, ao: 0.3, skin: (p) => { const h = ss(18.6, 14, p[2]); return [['root', 1 - h * 0.9], ['legR', h * 0.6], ['robeR', h * 0.3]]; }, width: (t) => w * mix(0.6, 1, ss(0, 0.4, t)), thick: 0.15, bump: (t, a) => 0.04 * Math.sin(a * 4 + t * 9), paint: ({ t, side }) => ({ m: t > 0.857 && t < 0.947 ? 'gold' : 'night', s: 0.6 + 0.08 * Math.sin(side * 5 + t * 6) }) });

  // ---- the skirts: a warm white one to the knee, the persimmon robe to the shin, both open before the legs
  const inner = skirt({ a0: -27, a1: 330, top: 19.4, hem: (a) => 9.0 + 2.2 * Math.exp(-(((a + 27) / 34) ** 2)) + 2.2 * Math.exp(-(((a - 330) / 34) ** 2)), rx: [3.2, 3.95], ry: [2.35, 3.3], folds: 0.2, n: 11, open: [12, 4] });
  K.sheet('inner', { nu: 56, nv: 14, at: inner, thick: () => 0.22, tris: 560, out: (p) => [p[0], p[1], 0], rim: 0, ao: 0.4, skin: legW, paint: ({ u, v, back }) => ({ m: 'moon', s: (back ? 0.42 : 0.7) + 0.1 * Math.sin((u * 357 * 11) * DEG) * v }) });
  D.band('inner hem', inner, (t) => [t, 1], { w: 0.2, t: 0.18, lift: 0, m: 'moon', s: 0.72, n: 32, skin: legW });
  const outer = skirt({ a0: 14, a1: 322, open: [26, 16], top: 19.3, hem: (a) => 6.0 + 1.7 * ss(-0.3, 1, Math.cos(a * DEG)), rx: [3.4, 6.1], ry: [2.55, 4.5], back: 1.4, folds: 0.7, n: 8, ph: 0.8, pw: 0.92 });
  const robeW = (p) => { const h = ss(18.8, 14.4, p[2]); const a = Math.atan2(p[0], -p[1] - 0.2) / DEG; const b = ss(70, 150, Math.abs(a)); const g = 0.4 * (1 - b); return [['root', 1 - h], [p[0] > 0 ? 'robeL' : 'robeR', h * (1 - b) * (1 - g)], [p[0] > 0 ? 'legL' : 'legR', h * (1 - b) * g], ['robeB', h * b]]; };
  const fold = (u, v) => { const a = mix(14 + 26 * v, 322 - 16 * v, u); return Math.sin((a * 8) * DEG + 0.8) * 0.6 + 0.4 * Math.sin(a * 5.0 * DEG + 1.68); };
  K.sheet('outer', { nu: 80, nv: 20, at: outer, thick: () => 0.26, tris: 1100, out: (p) => [p[0], p[1], 0], rim: 0, ao: 0.4, colour: 0.6, skin: robeW, paint: ({ u, v, back }) => (back ? { m: 'lining', s: 0.5 - 0.1 * v + 0.05 * fold(u, v) } : { m: 'flame', s: 0.58 + 0.2 * fold(u, v) * v }) });
  D.band('hem ink', outer, (t) => [t, 0.965], { w: 0.62, t: 0.36, lift: 0.0, m: 'night', s: 0.56, n: 40, skin: robeW });
  D.band('hem gold', outer, (t) => [mix(0.006, 0.994, t), 0.905], { w: 0.1, m: 'gold', s: 0.68, n: 44, skin: robeW, lift: 0.18 });
  for (const [k, u, d] of [['L', 0, 1], ['R', 1, -1]]) D.band(`edge ink ${k}`, outer, (t) => [u + d * 0.008, mix(0, 0.985, t)], { w: 0.42, t: 0.26, lift: 0.0, m: 'night', s: 0.56, n: 14, skin: robeW });
  // running stitch in the ink border, and the hills he has slept on, joined up
  D.thread('stitch', outer, Array.from({ length: 34 }, (_, i) => [[(i + 0.2) / 34, 0.965], [(i + 0.75) / 34, 0.965]]), { w: 0.07, m: 'moon', s: 0.8, skin: robeW, N: 1, gap: 0, lift: 0.38 });
  const walk = [[0.36, 0.63, 0.55], [0.43, 0.75, 0.5], [0.5, 0.64, 0.8, 5], [0.565, 0.78, 0.5], [0.64, 0.66, 0.6], [0.71, 0.79, 0.7, 5]];
  D.stars('road', outer, walk, { m: 'moon', s: 0.84, glow: 0.08, skin: robeW }); D.thread('road line', outer, walk.slice(1).map((q, i) => [walk[i], q]), { m: 'moon', s: 0.8, skin: robeW, gap: 0.12 });
  const near = [[0.05, 0.42, 0.5], [0.105, 0.56, 0.7, 5], [0.075, 0.74, 0.5]]; D.stars('road front', outer, near, { m: 'moon', s: 0.84, glow: 0.08, skin: robeW }); D.thread('road front line', outer, near.slice(1).map((q, i) => [near[i], q]), { m: 'moon', s: 0.8, skin: robeW, gap: 0.14 });

  // ---- his left arm: a wide persimmon sleeve, tied up with a cord; his right: white, bound above the elbow
  {
    const s = 'L'; const o = 1; const E = J.elbow[s]; const w0 = J.wrist[s]; const A = add(J.shoulder[s], [-o * 0.7, 0.02, -0.12]); const B = add(J.shoulder[s], [o * 0.45, 0, -0.5]);
    const d1 = unit(sub(E, J.shoulder[s])); const d2 = unit(sub(w0, E)); const end = lerp3(E, w0, 0.56); const pts = [A, B, lerp3(J.shoulder[s], E, 0.55), E, lerp3(E, end, 0.5), end];
    const at = (u, v) => { const a = u * Math.PI * 2; const c = spline(pts, v); const t = unit(lerp3(lerp3([o, 0, -0.35], d1, ss(0, 0.3, v)), d2, ss(0.5, 0.8, v))); const bk = across([0, 1, 0], t); const la = cross(t, bk); const sn = Math.sin(a); const cs = Math.cos(a);
      const bell = ss(0.56, 1, v); const tie = 0.24 * Math.exp(-(((v - 0.52) / 0.05) ** 2)); const r = 1.76 + 0.2 * ss(0.42, 0.16, v) - tie; const b = sn > 0 ? mix(r, 4.4, bell ** 1.2) : mix(r, 1.55, bell); const l = mix(r, 2.0, bell) * (sn > 0 ? 1 - 0.25 * bell * sn ** 2 : 1); const f = 0.15 * Math.sin(a * 5 + v * 5) * (0.35 + bell) * ss(0.1, 0.3, v);
      return add(c, add(add(mul(la, cs * (l + f)), mul(bk, sn * (b + f))), mul(t, bell * 0.4 * Math.max(0, sn)))); };
    const mid = (v) => spline(pts, v);
    const sw = (p, q) => { const v = q?.v ?? 1; const u = q?.u ?? 0; const e = ss(0.5, 0.78, v); const h = ss(0.68, 1, v) * ss(0.15, 1, Math.sin(u * Math.PI * 2)) * 0.85; const c = ss(0.14, 0, v); return [['chest', c * 0.6], [`arm${s}`, (1 - e) * (1 - c * 0.6)], [`fore${s}`, e * (1 - h)], ['sleeveL', e * h]]; };
    const place = new Map(); const key = (p) => p.map((x) => x.toFixed(4)).join();
    K.sheet('sleeve', { nu: 32, nv: 22, at: (u, v) => at(u * 1.03 - 0.015, v), thick: () => 0.22, tris: 540, whole: true, out: (p) => { const c = [0.1, 0.3, 0.5, 0.7, 0.9].map(mid).sort((a, b) => Math.hypot(...sub(a, p)) - Math.hypot(...sub(b, p)))[0]; return sub(p, c); }, rim: 0, ao: 0.4, colour: 0.6, skin: (p) => sw(p, place.get(key(p))),
      paint: ({ u, v, p, back }) => { place.set(key(p), { u: u * 1.03 - 0.015, v }); const f = Math.sin(u * Math.PI * 10 + v * 5); return back ? { m: 'lining', s: 0.55 } : { m: 'flame', s: 0.6 + 0.12 * f * ss(0.1, 0.4, v) }; } });
    const rimAt = (v, off) => Array.from({ length: 27 }, (_, i) => { const u = ((i - 1) / 24 + 1) % 1; const p = at(u, v); const n = unit(sub(p, mid(v))); return { p: add(p, mul(n, off)), n, u }; });
    for (const [nm, v, off, w, t, m] of [['ink', 0.97, 0, 0.44, 0.34, 'night'], ['gold', 0.885, 0.16, 0.09, 0.09, 'gold']]) { const q = rimAt(v, off); S.sweep(`sleeve ${nm}`, { pts: q.map((x) => x.p), seg: 26, sides: 5, round: 0.6, caps: false, ao: 0.25, up: (t2) => spline(q.map((x) => x.n), t2), width: () => w, thick: t, skin: (p, { t: t2 }) => sw(p, { v, u: ((t2 * 26 - 1) / 24 + 1) % 1 }), paint: ({ top: q2 }) => ({ m, s: 0.6 + 0.1 * q2 }) }); }
    const c = mid(0.52); T.cuff('sleeve cord', c, d1, 1.66, { w: 0.24, t: 0.2, m: 'moon', s: 0.7, n: 14, sides: 5, skin: only('armL') });
    const k = add(c, [1.25, -1.2, 0.1]); T.ball('sleeve knot', k, 0.42, { m: 'moon', s: 0.66, skin: only('armL'), seg: 7, rings: 4 }); for (const q of [-1, 1]) T.tube(`sleeve knot end ${q}`, [k, add(k, [0.3 + q * 0.15, -0.3, -0.7]), add(k, [0.35 + q * 0.38, -0.15, -1.6 - q * 0.2])], { r: (t) => 0.15 - 0.05 * t, seg: 4, sides: 5, m: 'moon', s: 0.66, skin: only('armL') });
  }
  {
    const s = 'R'; const o = -1; const Sh = J.shoulder[s]; const E = J.elbow[s]; const d = unit(sub(E, Sh)); const q = (t) => lerp3(Sh, E, t);
    T.garment('sleeve white', { lo: [-9.2, -2.6, 20.6], hi: [-2.4, 3.6, 30.2], h: 0.2, tris: 420, whole: true, m: 'moon', skin: T.near(['chest', 'armR'], 1), hollow: 0.55,
      add: [[cone(add(Sh, [0.25, 0, 0]), q(0.25), 1.56, 1.72), 0], [cone(q(0.25), q(0.62), 1.72, 1.8), 0.8], [cone(q(0.62), q(0.8), 1.7, 1.25), 0.5], [cone(q(0.82), q(1.02), 1.2, 1.75), 0.35]], folds: (x, y, z) => 0.09 * Math.sin(Math.atan2(y - 0.9, x + 5.6) * 6 + z * 0.8) * ss(27.5, 25.5, z), cut: (x, y, z) => dot(sub([x, y, z], q(1.02)), d), paint: cloth('moon', { s: 0.72, cav: 0.75 }) });
    T.cuff('sleeve bind', q(0.82), d, 1.55, { w: 0.42, t: 0.22, m: 'night', s: 0.58, n: 14, sides: 6, skin: only('armR') }); T.cuff('sleeve bind gold', q(0.82), d, 1.75, { w: 0.09, t: 0.08, m: 'gold', s: 0.68, n: 14, sides: 4, skin: only('armR') });
  }
  for (const s of SIDES) {
    const o = sg(s); const E = J.elbow[s]; const w0 = J.wrist[s]; const d = unit(sub(w0, E));
    T.garment(`forearm ${s}`, { lo: [Math.min(o * 4.4, o * 9.6), -2.8, w0[2] - 0.8], hi: [Math.max(o * 4.4, o * 9.6), 3.2, E[2] + 2.6], h: 0.19, tris: 220, whole: true, m: 'skin', skin: T.near([`arm${s}`, `fore${s}`]), add: [[cone(lerp3(E, J.shoulder[s], 0.28), E, 1.1, 1.04), 0], [cone(E, lerp3(E, w0, 0.35), 1.02, 1.06), 0.5], [cone(lerp3(E, w0, 0.35), w0, 1.06, 0.72), 0.5]], paint: (p, n, { cav }) => ({ m: 'skin', s: 0.78 - 0.4 * cav + 0.06 * n[2] }) });
    if (s === 'R') { D.wrapped('wrist wrap', lerp3(E, w0, 0.56), add(w0, mul(d, 0.05)), { r: (t) => mix(1.04, 0.84, t), turns: 3.4, w: 0.36, t: 0.13, m: 'night', s: 0.58, seg: 30, skin: only('foreR') }); } else { T.cuff('bracelet', add(w0, mul(d, -0.3)), d, 0.86, { w: 0.2, t: 0.19, m: 'gold', s: 0.6, n: 12, sides: 5, skin: only('foreL') }); }
    T.hand(s, { size: 1.04, curl: s === 'R' ? [0.3, 0.36, 0.42, 0.48] : [0.14, 0.2, 0.28, 0.34], thumb: 0.25, tris: 420 });
  }

  // ---- the beads: a long loop with the sky's own charms
  const bw = (p) => { const t = ss(28.0, 25.2, p[2]); return [['chest', 1 - t], ['beads', t]]; };
  const loop = [[1.6, 1.9, 28.9], [2.15, 0.2, 29.2], [2.05, -1.9, 28.0], [2.1, -2.8, 26.0], [1.85, -3.0, 23.8], [1.1, -3.1, 21.6], [0.1, -3.3, 20.6], [-0.9, -3.1, 21.6], [-1.75, -3.0, 23.8], [-2.05, -2.8, 26.0], [-2.05, -1.9, 28.0], [-2.15, 0.2, 29.2], [-1.6, 1.9, 28.9]];
  const pr = D.pressOn(over); const lift = (p) => { const q = pr(p); return add(q.p, mul(q.n, p[1] > 0 ? 0.55 : 0.86)); };
  const N = 31; for (let i = 0; i <= N; i++) { const p = lift(spline(loop, i / N)); const big = i % 6 === 3; T.ball(`bead ${i}`, p, big ? 0.5 : 0.4, { m: big ? 'gold' : 'bead', s: big ? 0.62 : 0.52, skin: bw, seg: 7, rings: 3, ao: 0.25 }); }
  const low = lift(spline(loop, 0.5)); const bd = only('beads');
  T.ball('bead heart', add(low, [0, -0.12, -0.72]), 0.62, { m: 'night', s: 0.62, skin: bd, seg: 9, rings: 6 }); K.star('charm star', { at: add(low, [0.02, -0.3, -2.0]), out: [0, -1, 0.05], up: [0, 0, 1], r: 0.95, inner: 0.45, points: 5, h: 0.26, m: 'gold', s: 0.86, glow: 0.08, skin: bd });
  const charm = (n, t, mk) => { const p = lift(spline(loop, t)); const q = add(p, [0, -0.22, -0.95]); T.tube(`charm cord ${n}`, [p, q], { r: 0.07, seg: 1, sides: 4, m: 'gold', s: 0.6, up: [0, 1, 0], skin: bw }); mk(q); };
  charm('a', 0.335, (q) => S.sweep('charm moon', { pts: Array.from({ length: 9 }, (_, i) => { const a = (35 + i * 36) * DEG; return add(q, [Math.sin(a) * 0.52, 0, -0.45 + Math.cos(a) * 0.52]); }), seg: 9, sides: 5, up: () => [0, -1, 0], round: 0.6, caps: false, ao: 0.1, skin: bw, width: (t) => 0.27 * Math.sin(Math.PI * mix(0.04, 0.96, t)), thick: (t) => 0.2 * Math.sin(Math.PI * mix(0.05, 0.95, t)), paint: ({ top: u }) => ({ m: 'moon', s: 0.84 + 0.1 * u }) }));
  charm('b', 0.665, (q) => K.star('charm star2', { at: add(q, [0, 0, -0.3]), out: [0, -1, 0], up: [0, 0, 1], r: 0.56, inner: 0.4, points: 4, h: 0.18, m: 'gold', s: 0.86, skin: bw }));

  // ---- the quilted cloak on his back, and the hat over it
  const cl = (p) => { const t = ss(27.6, 23, p[2]); return [['chest', 1 - t], ['cloak', t]]; };
  const cloak = (u, v) => { const x = u * 2 - 1; const q = 0.16 * (Math.abs(Math.sin(u * Math.PI * 6)) * Math.abs(Math.sin(v * Math.PI * 5))) ** 0.6; const w = mix(3.9, 6.3, v ** 0.75); return [x * w, mix(2.35, 5.3, v ** 0.75) - 2.4 * Math.abs(x) ** 2.4 * (1 - 0.35 * v) + q + 0.18 * v * Math.sin(x * 5 + 1), mix(28.7 - 0.5 * x * x, 12.4 + 0.8 * x * x, v)]; };
  const backward = () => [0, 1, 0.05];
  K.sheet('cloak', { nu: 48, nv: 40, at: cloak, thick: () => 0.42, tris: 860, out: [0, 1, 0], rim: 0, ao: 0.4, skin: cl, whole: true, paint: ({ u, v, back }) => { const q = (Math.abs(Math.sin(u * Math.PI * 6)) * Math.abs(Math.sin(v * Math.PI * 5))) ** 0.5; return back ? { m: 'night', s: 0.36 } : { m: 'night', s: 0.38 + 0.24 * q }; } });
  D.band('cloak rim', cloak, (t) => { const q = t * 3; return q < 1 ? [0.004, q] : q < 2 ? [q - 1, 0.995] : [0.996, 3 - q]; }, { w: 0.3, t: 0.34, lift: 0, m: 'moon', s: 0.72, n: 54, skin: cl, away: backward });
  { const segs = []; for (let i = 1; i < 6; i++) for (let k = 1; k < 5; k++) { const u = i / 6; const v = k / 5; segs.push([[u - 0.035, v], [u + 0.035, v]], [[u, v - 0.028], [u, v + 0.028]]); } D.thread('cloak stitch', cloak, segs.filter(([a]) => a[1] > 0.5), { w: 0.1, m: 'moon', s: 0.82, skin: cl, N: 1, gap: 0, lift: 0.27, away: backward }); }
  const { at: H, R: HR, lean } = HAT; const hw = only('hat'); const hy = [0, Math.sin(lean * DEG), Math.cos(lean * DEG)]; const hn = [0, Math.cos(lean * DEG), -Math.sin(lean * DEG)];
  // a round crown and a flat brim, plaited in rings; the seam lies at the bottom
  const crownH = (r) => 2.7 * (1 - ss(1.9, 3.5, r)) + 0.55 * Math.sqrt(Math.max(0, 1 - (r / 2.6) ** 2)) + 0.28 * ss(4.4, HR, r); const plait = (r) => Math.sin(r * 8.2);
  const hat = (u, v) => { const a = u * Math.PI * 2 + Math.PI; const r = v * HR; return add(H, add(add([Math.sin(a) * r, 0, 0], mul(hy, Math.cos(a) * r)), mul(hn, crownH(r) + 0.045 * plait(r) * ss(0.4, 1, r) + 0.12 * Math.sin(a * 3 + 1) * ss(4, HR, r)))); };
  K.sheet('hat', { nu: 60, nv: 26, at: hat, thick: (u, v) => mix(0.3, 0.22, v), tris: 860, out: hn, rim: 0, ao: 0.3, skin: hw, whole: true, paint: ({ u, v, back }) => { const r = v * HR; const w = plait(r) > 0 ? 0 : -0.1; const rib = 0.07 * Math.sin(u * Math.PI * 48 + (plait(r) > 0 ? Math.PI : 0)); return back ? { m: 'straw', s: 0.4 + w * 0.6 + rib * 0.5 } : { m: 'straw', s: 0.66 + w + rib }; } });
  T.cuff('hat band', add(H, mul(hn, 0.75)), hn, 3.32, { w: 0.62, t: 0.2, m: 'night', s: 0.58, n: 20, sides: 5, fwd: [0, 0, 1], skin: hw });
  T.cuff('hat rim', H, hn, HR, { w: 0.26, t: 0.24, m: 'straw', s: 0.62, n: 30, sides: 4, fwd: [0, 0, 1], skin: hw });
  for (const [i, [x, l]] of [[0.35, 8.9], [-0.55, 7.9]].entries()) S.sweep(`hat ribbon ${i}`, { pts: [[x * 0.4, 3.25, 0.95], [x * 0.7, 4.4, 0.42], [x, 6.6, 0.75], [x * 1.5, l, 0.5]].map(([a, d, n]) => add(H, add([a, 0, 0], add(mul(hy, -d), mul(hn, n))))), seg: 9, sides: 5, up: hn, round: 0.5, ao: 0.3, skin: hw, width: () => 0.46, thick: 0.13, paint: ({ top, t }) => ({ m: t > 0.86 && t < 0.95 ? 'gold' : 'night', s: 0.56 + 0.1 * top }) });
  K.star('hat star', { at: add(H, mul(hn, 3.3)), out: hn, up: hy, r: 1.75, inner: 0.42, points: 8, h: 0.25, m: 'night', s: 0.66, back: false, skin: hw });
  for (const o of [1, -1]) T.strap(`hat cord ${o}`, null, [[o * 2.3, 5.0, 28.6], [o * 1.9, 2.9, 29.45], [o * 1.75, 0.9, 29.55], [o * 1.6, -1.2, 28.7], [o * 0.85, -2.2, 27.3], [0, -2.55, 26.6]], { w: 0.12, t: 0.12, m: 'night', s: 0.6, seg: 12, sides: 5, skin: T.near(['chest']), dense: 10 });

  T.ball('hat bead', [0, -2.65, 26.5], 0.36, { m: 'gold', s: 0.6, seg: 7, rings: 4, skin: only('chest') });

  // ---- at the belt: a rolled chart behind, a gourd in front of his right hip
  { const a = [4.6, 0.9, 16.6]; const b = [2.6, 3.4, 22.0]; const d = unit(sub(b, a)); T.tube('chart', [a, b], { r: 0.68, seg: 2, sides: 10, m: 'moon', s: 0.64, up: [0, 1, 0], skin: hip }); for (const [i, t] of [0.02, 0.98, 0.5].entries()) T.cuff(`chart band ${i}`, lerp3(a, b, t), d, 0.72, { w: i === 2 ? 0.3 : 0.24, t: 0.14, m: i === 2 ? 'night' : 'gold', s: 0.6, n: 10, sides: 4, fwd: [0, 1, 0], skin: hip }); }
  { const g = only('gourd'); const [x, y, z] = [-4.35, -2.35, 16.3];
    T.garment('gourd', { lo: [x - 1.8, y - 1.8, z - 2], hi: [x + 1.8, y + 1.8, z + 3], h: 0.16, tris: 340, m: 'gourd', skin: g, add: [[ell([1.32, 1.32, 1.22], [x, y, z - 0.3]), 0], [ell([0.84, 0.84, 0.82], [x, y, z + 1.45]), 0.55], [cone([x, y, z + 2.0], [x, y, z + 2.4], 0.34, 0.3), 0.3]], paint: (p, n, { cav }) => ({ m: 'gourd', s: 0.6 - 0.4 * cav + 0.18 * n[2] }) });
    T.tube('stopper', [[x, y, z + 2.3], [x, y, z + 2.95]], { r: (t) => mix(0.3, 0.38, t), seg: 1, sides: 7, m: 'bead', s: 0.56, up: [0, 1, 0], skin: g }); T.cuff('gourd cord', [x, y, z + 0.78], [0, 0, 1], 0.84, { w: 0.2, t: 0.17, m: 'night', s: 0.6, n: 12, sides: 5, skin: g });
    T.tube('gourd string', [[x + 0.6, y + 0.4, z + 0.8], [x + 0.75, y + 0.5, z + 2.2], HANG.gourd], { r: 0.11, seg: 4, sides: 5, m: 'night', s: 0.6, up: [0, 1, 0], skin: g }); K.star('gourd star', { at: [x - 0.2, y - 1.34, z - 0.3], out: [-0.15, -1, 0], up: [0, 0, 1], r: 0.6, inner: 0.4, points: 4, h: 0.1, m: 'night', s: 0.6, back: false, skin: g }); }

  // ---- legs: ink breeches, shins wound in white cloth, straw sandals over soft socks
  for (const s of SIDES) {
    const o = sg(s); const k = J.knee[s]; const a = J.ankle[s];
    T.garment(`leg ${s}`, { lo: [Math.min(o * 0.1, o * 5.2), -2.9, 7.4], hi: [Math.max(o * 0.1, o * 5.2), 2.8, 17.6], h: 0.22, tris: 300, whole: true, m: 'night', skin: T.near([`leg${s}`, `shin${s}`]), add: [[cone(lerp3(J.hip[s], k, 0.3), k, 1.3, 1.45), 0], [cone(k, add(k, [0, 0.05, -0.9]), 1.5, 1.35), 0.6]], folds: (x, y, z) => 0.08 * Math.sin(z * 2.6 + x) * ss(12.5, 10, z), paint: cloth('night', { s: 0.52 }) });
    const f = (z) => { const t = (k[2] - z) / (k[2] - a[2]); return [mix(k[0], a[0], t), mix(k[1], a[1], t) - 0.1, z]; };
    T.garment(`shin ${s}`, { lo: [Math.min(o * 0.5, o * 5), -2.4, 2.4], hi: [Math.max(o * 0.5, o * 5), 2.8, 10.4], h: 0.2, tris: 130, m: 'moon', skin: T.near([`shin${s}`, `foot${s}`]), add: [[cone(f(9.4), f(7.4), 1.0, 1.08), 0], [cone(f(7.4), f(3), 1.08, 0.9), 0.6]], paint: () => ({ m: 'moon', s: 0.6 }), ao: 0.25 });
    D.wrapped(`shin wrap ${s}`, f(9.2), f(3.2), { r: (t) => mix(1.26, 1.06, ss(0.25, 1, t)) + 0.08, turns: 5.4, w: 0.67, t: 0.09, m: 'moon', s: 0.7, ao: 0.12, edge: 0.05, seg: 44, skin: only(`shin${s}`), ph: o });
    T.cuff(`shin tie ${s}`, f(9.05), [0, 0, 1], 1.36, { w: 0.24, t: 0.19, m: 'night', s: 0.58, n: 12, sides: 5, skin: only(`shin${s}`) });
    const b = T.boot(s, { m: 'moon', top: 3.9, r: 1.12, r0: 1.1, wide: 0.96, len: 1.0, toe: 0.86, tris: 300, turn: 11, paint: cloth('moon', { s: 0.66, cav: 0.8 }), sole: 'straw', soleH: 0.62, soleOut: 0.24, solePaint: (p, n) => ({ m: 'straw', s: 0.5 + 0.2 * n[2] + 0.1 * Math.sin(p[1] * 7) }) });
    const w = b.place.p; const fs = only(`foot${s}`);
    for (const q of [1, -1]) T.strap(`sandal ${s}${q}`, null, [w([0.05, -3.35, 1.45]), w([q * 0.75, -2.35, 1.95]), w([q * 1.25, -1.1, 1.55]), w([q * 1.3, 0.2, 1.0])], { w: 0.24, t: 0.17, m: 'straw', s: 0.6, seg: 9, sides: 5, skin: fs, dense: 8 });
    T.cuff(`sandal tie ${s}`, w([0, 0.05, 2.75]), unit([0, -0.2, 1]), [1.2, 1.28], { w: 0.2, t: 0.17, m: 'straw', s: 0.6, n: 12, sides: 5, skin: T.near([`shin${s}`, `foot${s}`]) });
  }
  return S.finish({ aoGain: 0.45, lift: 0.1, cull: 0.004 });
}
/** Half-closed eyes that smile: a level upper lid under a soft fold, the lower one pushed up, a dark iris both of them cut, one glint. */
function eye(T, s) {
  const o = sg(s); const X = 1.92; const Z = -0.42; const W = 1.06; const tilt = -0.07; const joint = `eye${s}`; const n = 26;
  const top = (u) => 0.5 * Math.max(0, 1 - Math.abs(u / W) ** 2.6) ** 0.6 + tilt * u; const bot = (u) => -0.62 * Math.max(0, 1 - Math.abs(u / W) ** 2.4) ** 0.75 + tilt * u;
  const uv = (x, z) => [o * x - X, z - Z]; const at = (u, v) => [o * (X + u), Z + v]; const inEye = (x, z, m = 0) => { const [u, v] = uv(x, z); return Math.abs(u) < W - m && v < top(u) - m && v > bot(u) + m; };
  T.fan(`${joint} white`, { cx: at(0, 0)[0], cz: Z, inside: inEye, lift: 0.075, rings: 3, joint, n, paint: (r, x, z) => { const [u, v] = uv(x, z); return { m: 'eyeW', s: 0.92 - 0.4 * ss(0.3, 1, v / Math.max(0.2, top(u))) }; } });
  const [ix, iz] = at(-0.05, 0.02); const disc = (rx, rz) => (x, z) => inEye(x, z, 0.02) && Math.hypot((x - ix) / rx, (z - iz) / rz) < 1;
  T.fan(`${joint} iris`, { cx: ix, cz: iz, rings: 3, n, lift: 0.11, joint, inside: disc(0.66, 0.74), paint: (r, x, z) => { const q = Math.hypot((x - ix) / 0.66, (z - iz) / 0.74); return { m: 'iris', s: q > 0.86 ? 0.04 : 0.52 - 0.5 * ((z - iz) / 0.74) - 0.1 * q, glow: 0.05 }; } });
  T.fan(`${joint} pupil`, { cx: ix, cz: iz, n: 14, rings: 1, lift: 0.14, joint, inside: disc(0.32, 0.4), paint: () => ({ m: 'ink', s: 0.05 }) });
  T.fan(`${joint} glint`, { cx: ix - 0.22, cz: iz + 0.2, n: 10, rings: 1, R: 1, lift: 0.175, joint, inside: (x, z) => Math.hypot((x - ix + 0.22) / 0.19, (z - iz - 0.2) / 0.19) < 1, paint: () => ({ m: 'shine', s: 1, glow: 0.3 }) });
  T.strip(`${joint} lash`, { joint, lift: 0.17, m: 'ink', s: 0.14, n: 14, puff: 0.03, edge: (t) => { const u = mix(-W * 0.99, W * 1.1, t); const v = top(Math.min(u, W * 0.98)) - 0.35 * Math.max(0, u - W * 0.98); return [at(u, v - 0.06), at(u, v + 0.17 * Math.sin(Math.PI * mix(0.14, 0.95, t)))]; } });
  T.strip(`${joint} low`, { joint, lift: 0.12, m: 'skin', s: 0.14, n: 10, edge: (t) => { const u = mix(-W * 0.75, W * 0.97, t); const v = bot(u); const w = 0.085 * Math.sin(Math.PI * mix(0.05, 0.92, t)); return [at(u, v - w), at(u, v + 0.02)]; } });
  // shut: the line that waits on the skin; and the fold of the upper lid, a little lower outside
  T.strip(`${joint} shut`, { joint: 'head', lift: 0.045, m: 'ink', s: 0.15, n: 12, edge: (t) => { const u = mix(-W * 0.88, W, t); const v = -0.02 - 0.24 * (1 - (u / W) ** 2) + tilt * u; const q = 0.03 + 0.075 * Math.sin(Math.PI * mix(0.12, 0.92, t)); return [at(u, v - q), at(u, v + q)]; } });
  T.strip(`lid fold ${s}`, { joint: 'head', lift: 0.05, m: 'skin', s: (t) => 0.62 - 0.1 * t, n: 12, puff: 0.15, edge: (t) => { const u = mix(-W * 0.95, W * 1.24, t); const v = top(Math.min(u, W * 0.98)) + 0.16 - 0.14 * ss(0.7, 1, t); const w = 0.36 * Math.sin(Math.PI * mix(0.08, 0.97, t)) ** 0.7; return [at(u, v), at(u, v + w)]; } });
}
export const build = () => make();

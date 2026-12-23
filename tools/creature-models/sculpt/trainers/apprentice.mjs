// The Apprentice (any village with a pond): eleven, writes down every Ewamon that holds still long enough, and most that do not.
//
// Reads as: a big head under a red sun cap worn back to front with straw-orange cowlicks bursting out of it, a gap-toothed grin, a blue
// striped jumper that somebody else will grow out of, one plaster, two different socks, and a mustard backpack as big as its owner
// with badges, a notebook and a butterfly net on a pole.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, SKIN, SIDES, add, cloth, cone, cross, ell, mix, mul, only, onto, person, plan, rbox, rng, sg, spline, ss, sub, unit } from './_human.mjs';
import { road } from './_road.mjs';

/** A child: the game multiplies the person's height by this. */
export const SCALE = 0.84;
export const P = plan({ head: 1.22, legs: 0.8, torso: 0.88, arms: 0.86, wide: 0.84, hips: 0.9, limb: 0.88, spread: 1.1 });
const { J } = P;
export const RAMPS = {
  ...BASE, skin: SKIN.fair,
  hair: [[0, '#6a2408'], [0.25, '#a8460f'], [0.5, '#dc7a1e'], [0.75, '#f7a63c'], [1, '#ffd98a']],
  iris: [[0, '#2a0f08'], [0.35, '#6e3214'], [0.7, '#b8692c'], [1, '#f2b868']],
  blue: [[0, '#0c2c50'], [0.28, '#155a8c'], [0.55, '#1f86bc'], [0.8, '#4fb2da'], [1, '#a8e0f0']],
  cream: [[0, '#7a5a48'], [0.28, '#b89a78'], [0.55, '#ead0a6'], [0.8, '#fdebc8'], [1, '#fff6e0']],
  red: [[0, '#5a0e10'], [0.28, '#a01c1a'], [0.55, '#d83a26'], [0.8, '#f4694a'], [1, '#ffb090']],
  mustard: [[0, '#5a240c'], [0.28, '#a84c10'], [0.55, '#e67c1e'], [0.8, '#ffa442'], [1, '#ffd69a']],
  khaki: [[0, '#4a2620'], [0.3, '#844a34'], [0.55, '#b8764e'], [0.8, '#dea276'], [1, '#f8d4ac']],
  sockA: [[0, '#8a5a0c'], [0.4, '#e09c1c'], [0.75, '#ffcc4c'], [1, '#fff0b0']],
  sockB: [[0, '#4a1a3a'], [0.4, '#8c3a6a'], [0.75, '#c46a94'], [1, '#f0b4cc']],
  plaster: [[0, '#b98a72'], [0.3, '#dcb394'], [0.6, '#fbe3c8'], [1, '#fff6e8']],
  scab: [[0, '#6a1c16'], [1, '#c2543c']],
  wood: [[0, '#3c2010'], [0.4, '#7e4c24'], [0.75, '#b88044'], [1, '#e6bc80']],
  net: [[0, '#8a7a5c'], [0.5, '#e6d8b4'], [1, '#fffbe8']],
  leaf: [[0, '#1f3f14'], [0.5, '#5c9a2c'], [1, '#c2e06a']],
  wing: [[0, '#0a3a7a'], [0.4, '#1f8ad8'], [0.75, '#6cd0f8'], [1, '#e0fbff']],
};
export const NET = { foot: [-4.5, 6.6, 9.6], neck: [-7.7, 5.6, 31.6], hoop: [-8.15, 5.45, 34.8], r: 3.15 };
export const PACK = [0, 5.3, 19.0];
export const NAPE = P.h([0, 4.6, 0.6]);

export function make({ ramps = {} } = {}) {
  const R0 = { ...RAMPS, ...ramps }; const S = sculpture(R0); const T = person(S, P, R0); const G = road(S, T); const K = T.M; const R = rng(5); const j = (a) => (R() * 2 - 1) * a;
  const H = P.hipZ; const root = only('root'); const head = only('head'); const pack = only('pack');

  // ---- face: round eyes, brows up, a grin with room between the front teeth
  T.head({ jaw: 0.94, chin: 0.78, cheek: 1.12, nose: 0.78, blush: 0.95, neckR: 0.95, tris: 2000 });
  for (const s of SIDES) { T.eye(s, { w: 1.12, h: 1.34, z: -0.55, shut: true, lash: 0.2, wing: 0.1, tilt: 0.02, irisR: [0.86, 1.08], look: [-0.05, 0.02], low: 0 }); T.brow(s, { z: 1.62 + (s === 'L' ? 0.16 : 0), tilt: -0.04, arch: 0.34, w: 0.24, tone: 0.24, from: 0.95, to: 2.7 }); }
  T.mouth({ kind: 'grin', w: 1.22, z: -2.42, curve: 0.34, open: 0.82, th: 0.09, skew: 0.04, s: 0.1 });
  T.strip('tooth gap', { joint: 'mouth', lift: 0.1 * P.k, m: 'lip', s: 0.02, n: 2, edge: (t) => { const x = mix(-0.02, 0.22, t); return [[x, -2.42 - 0.34], [x, -2.42 + 0.02]]; } });
  for (const [x, z] of [[-2.1, -1.55], [-1.55, -1.8], [-2.6, -1.85], [-2.05, -2.1], [1.6, -1.65], [2.15, -1.85], [2.65, -1.6], [2.3, -1.4], [0.42, -0.95], [-0.38, -1.1], [0.05, -0.75]]) T.fan(`freckle ${x}`, { cx: x, cz: z, n: 6, rings: 1, R: 0.4, lift: 0.035, joint: 'head', inside: (a, b) => Math.hypot(a - x, b - z) < 0.115, paint: () => ({ m: 'skin', s: 0.36 }) });

  // ---- the cap, back to front: a dome cut on a slant, an arch over the forehead with a tuft in it, the peak down over the nape
  const hl = (p) => mul(sub(p, P.C), 1 / P.k); const edge = (y) => 2.95 - 0.27 * (y + 4.4);
  T.scalp({ th: 0.24, front: 2.9, temple: 1.0, nape: -3.2, tris: 260, s: 0.34 });
  const arch = (x, z) => 1 - Math.hypot(x / 1.5, (z - edge(-4.6)) / 1.75);
  const capF = T.garment('cap', { lo: P.h([-5.6, -5.4, -0.6]), hi: P.h([5.6, 6.4, 6.9]), h: 0.24, tris: 740, m: 'red', skin: head, crease: 0.6, add: [[ell([4.98, 5.38, 5.15].map((r) => r * P.k), P.h([0, 0.55, 0.85])), 0]],
    cut: (x, y, z) => { const q = hl([x, y, z]); return Math.max(edge(q[1]) - q[2], q[1] < -2 ? arch(q[0], q[2]) : -1) * P.k; }, paint: cloth('red', { s: 0.62, up: 0.18 }) });
  // seams, button, the band and the strap that closes the arch
  for (const a of [48, 90, 132, 180, 228, 270, 312]) T.line(`cap seam ${a}`, capF, Array.from({ length: 7 }, (_, i) => { const el = mix(88, a === 48 || a === 312 ? 34 : a === 180 ? 6 : 20, i / 6) / 57.3; const z = a / 57.3; return P.h([Math.sin(z) * Math.cos(el) * 5.2, 0.55 - Math.cos(z) * Math.cos(el) * 5.6, 0.85 + Math.sin(el) * 5.3]); }), { m: 'red', s: 0.22, w: 0.07, seg: 10, skin: head });
  T.ball('cap button', P.h([0, 0.55, 6.05]), 0.55, { m: 'cream', s: 0.7, out: [0, 0, 1], flat: 0.5, skin: head });
  const rimPts = (from, to, n, off) => Array.from({ length: n + 1 }, (_, i) => { const a = mix(from, to, i / n) / 57.3; const x = Math.sin(a) * 4.95; const y = 0.55 - Math.cos(a) * 5.35; const z = edge(y); const sc = Math.sqrt(Math.max(0, 1 - ((z - 0.85) / 5.15) ** 2)); return P.h([x * sc * (1 + off), 0.55 + (y - 0.55) * sc * (1 + off), z + 0.12]); });
  const band = (n, a, b, o) => { const pts = rimPts(a, b, 22, 0.012); const mid = P.h([0, 0.55, 1]); S.sweep(n, { pts, seg: 24, sides: 5, round: 0.5, ao: 0.3, skin: head, up: (t) => unit(sub(spline(pts, t), mid)), width: () => 0.42, thick: 0.18, paint: ({ top }) => ({ m: 'cream', s: 0.66 + 0.14 * top }), ...o }); };
  band('cap band', 17, 343);
  { const pts = rimPts(-19, 19, 6, 0.01); S.sweep('cap strap', { pts, seg: 8, sides: 5, round: 0.5, ao: 0.3, skin: head, up: [0, -1, 0.3], width: () => 0.32, thick: 0.16, paint: ({ top }) => ({ m: 'mustard', s: 0.6 + 0.14 * top }) }); }
  { const pts = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * i / 12; const x = -Math.cos(a) * 1.56; const z = edge(-4.6) + 0.1 + Math.sin(a) * 1.8; const y = 0.55 - 5.38 * Math.sqrt(Math.max(0, 1 - (x / 4.98) ** 2 - ((z - 0.85) / 5.15) ** 2)); return P.h([x, y - 0.03, z]); }); S.sweep('cap arch', { pts, seg: 14, sides: 5, round: 0.6, ao: 0.3, skin: head, up: [0, -1, 0.5], width: () => 0.2, thick: 0.16, paint: ({ top }) => ({ m: 'cream', s: 0.66 + 0.14 * top }) }); }
  // the peak: one bent sheet, cream below
  const peak = (u, v) => { const a = mix(118, 242, u) / 57.3; const q = v ** 0.9; const len = 3.5 * Math.sin(Math.PI * mix(0.06, 0.94, u)) ** 0.42; const x = Math.sin(a) * 4.95; const y = 0.55 - Math.cos(a) * 5.35; const z = edge(y); const sc = Math.sqrt(1 - ((z - 0.85) / 5.15) ** 2); return P.h([x * sc * (1 + 0.05 * q), 0.55 + (y - 0.55) * sc + len * q, z + 0.1 - 1.15 * q ** 1.5 - 0.075 * (x * sc) ** 2 * q]); };
  K.sheet('peak', { nu: 26, nv: 8, at: peak, thick: (u, v) => mix(0.42, 0.3, v), tris: 460, out: [0, 0.35, 1], rim: 0, ao: 0.35, colour: 0.6, skin: (p) => { const t = ss(0, 1.6, p[1] - NAPE[1] - 0.4); return [['head', 1 - t], ['brim', t]]; }, paint: ({ back, u, v }) => ({ m: back ? 'cream' : 'red', s: back ? 0.5 : 0.66 - 0.08 * Math.sin(v * 25) * ss(0.02, 0.1, u) }) });
  { const pts = Array.from({ length: 21 }, (_, i) => peak(mix(0.0, 1, i / 20), 1)); S.sweep('peak edge', { pts, seg: 24, sides: 5, round: 0.7, ao: 0.3, skin: only('brim'), up: [0, 0.2, 1], width: () => 0.2, thick: 0.24, paint: ({ top }) => ({ m: 'cream', s: 0.66 + 0.12 * top }) }); }

  // ---- hair: everything that would not go under the cap
  const L = (n, path, o = {}) => T.lock(`hair ${n}`, { path, tone: j(0.05), T: 0.4, full: 0.42, tip: 1.8, base: 0.38, ...o });
  for (const [i, [a, b, e, l, w]] of [[-50, -62, 6, 1.35, 1.0], [-34, -42, 11, 1.5, 1.1], [-18, -20, 15, 1.35, 1.0], [2, 9, 13, 1.5, 1.05], [20, 29, 10, 1.55, 1.1], [38, 51, 7, 1.45, 1.05], [54, 70, 6, 1.3, 0.95]].entries()) L(`fringe${i}`, [[a, 44, 0.35], [mix(a, b, 0.3), 33, 0.95], [mix(a, b, 0.75), 21, 1.05], [b, e, l]], { W: w, seg: 10, tone: [0.02, -0.05, 0.06, -0.02, 0.05, -0.04, 0.02][i] });
  for (const o of [1, -1]) for (const [i, [a, e, l]] of [[74, -14, 1.5], [88, -24, 1.9], [103, -31, 2.2]].entries()) L(`side${o}${i}`, [[o * (a - 4), 24, 0.4], [o * a, 10, 0.85], [o * (a + 2), -4, 0.95], [o * (a + 8), e, l + (o > 0 ? 0.3 : 0)]], { W: 1.05, seg: 9, tone: [0.04, -0.05, 0.02][i] });
  for (const [i, a] of [124, 146, 168, 190, 212, 234].entries()) L(`nape${i}`, [[a, -6, 0.1], [a + 2, -18, 0.55], [a + 4, -33, 0.75], [a + (i % 2 ? 12 : -6), -47 + (i % 3) * 4, 1.7]], { W: 1.25, seg: 7, tone: i % 2 ? -0.05 : 0.04 });
  // the tuft through the arch, and two horns over the ears that no comb has ever beaten
  const q = (p, n = [0, -1, 0.6]) => ({ p, n });
  L('tuft0', [[-3, 40, 0.3], q([-0.1, -4.75, 4.5]), q([0.25, -5.5, 5.3]), q([0.95, -5.45, 6.1])], { W: 0.85, tone: 0.06 }); L('tuft1', [[-10, 40, 0.3], q([-0.7, -4.7, 4.3]), q([-1.2, -5.3, 4.9]), q([-1.75, -5.3, 5.35])], { W: 0.62 }); L('tuft2', [[8, 40, 0.3], q([0.65, -4.7, 4.1]), q([1.25, -5.35, 4.5]), q([2.0, -5.3, 4.6])], { W: 0.6, tone: 0.03 });
  L('horn L', [[78, 24, 0.5], q([4.9, -0.6, 1.9], [1, 0, 0.4]), q([5.85, -0.3, 2.3], [0.5, 0, 1]), q([6.6, 0.2, 3.2], [0, 0, 1])], { W: 0.8, tone: 0.04 }); L('horn R', [[-82, 22, 0.5], q([-4.95, -0.3, 1.5], [-1, 0, 0.4]), q([-5.8, 0.0, 1.55], [-0.5, 0, 1]), q([-6.55, 0.5, 2.1], [0, 0, 1])], { W: 0.75 });

  // ---- the jumper: two sizes too big, the sleeves end on the fingers
  const trunk = T.near(['root', 'chest']);
  const M0 = [ell([3.15, 2.45, 2.9], [0, 0.15, H + 1.6]), 0]; const M1 = [ell([3.0, 2.3, 3.2], [0, 0.1, H + 4.6]), 1.6]; const M2 = [cone([-2.3, 0.35, P.shZ - 0.55], [2.3, 0.35, P.shZ - 0.55], 1.4), 1.4];
  const fold = (x, y, z) => 0.13 * ss(H + 6, H + 1, z) * Math.sin(z * 1.9 + Math.abs(x) * 1.6 + Math.sin(y * 1.6));
  const jf = T.garment('jumper', { lo: [-4.6, -3.6, H - 1.6], hi: [4.6, 3.8, 25.4], h: 0.2, tris: 900, m: 'blue', skin: T.near(['root', 'chest', 'neck']), add: [M0, M1, M2, [cone([0, 0.35, 23], [0, 0.3, 24.4], 1.5, 1.35), 0.8]], folds: fold, cut: (x, y, z) => Math.max(H - 0.75 - z, z - 24.55 - 0.1 * y), paint: cloth('blue', { s: 0.62 }) });
  T.ring('jumper hem', jf, { z: H - 0.55, w: 0.62, t: 0.24, off: 0.02, m: 'blue', s: 0.5, n: 26, sides: 6, skin: T.near(['root']), R: 8, paint: ({ top, t }) => ({ m: 'blue', s: 0.44 + 0.12 * top + 0.08 * Math.sin(t * 160) }) });
  for (const [i, z] of [H + 1.35, H + 3.75, H + 6.1].entries()) T.ring(`stripe ${i}`, jf, { z, w: 0.6, t: 0.2, off: 0.05, m: 'cream', s: 0.72, n: 24, sides: 4, round: 0.4, skin: trunk, R: 8 });
  T.cuff('collar', [0, 0.3, 24.55], [0, -0.1, 1], [1.45, 1.4], { w: 0.42, t: 0.28, m: 'cream', s: 0.68, n: 16, sides: 6, skin: T.near(['chest', 'neck']) });
  for (const s of SIDES) { const o = sg(s); const d2 = G.lower(s); const end = add(J.wrist[s], mul(d2, 1.3)); const W = T.near(['chest', `arm${s}`, `fore${s}`]);
    T.garment(`sleeve ${s}`, { lo: [Math.min(o * 1.2, o * 8.8), -4.4, 11.4], hi: [Math.max(o * 1.2, o * 8.8), 3.6, 25.2], h: 0.2, tris: 540, m: 'blue', whole: true, skin: W, crease: 1.1,
      add: [[cone(add(J.shoulder[s], [-o * 0.9, 0, 0]), J.shoulder[s], 1.35, 1.45), 0], [cone(J.shoulder[s], J.elbow[s], 1.42, 1.42), 0.8], [cone(J.elbow[s], end, 1.42, 1.45), 0.7]],
      folds: (x, y, z) => 0.16 * ss(21, 18, z) * Math.sin(z * 2.7 + y * 1.6 + Math.abs(x) * 1.4), cut: (x, y, z) => (x - end[0]) * d2[0] + (y - end[1]) * d2[1] + (z - end[2]) * d2[2], paint: cloth('blue', { s: 0.62 }) });
    for (const [i, k] of [0.42, 0.9, 1.4].entries()) T.cuff(`sleeve stripe ${s}${i}`, G.armAt(s, k), k < 0.8 ? G.upper(s) : k < 1.1 ? unit(add(G.upper(s), d2)) : d2, 1.55, { w: 0.55, t: 0.2, m: 'cream', s: 0.7, n: 14, sides: 4, round: 0.4, skin: W });
    T.cuff(`sleeve cuff ${s}`, add(end, mul(d2, -0.15)), d2, 1.38, { w: 0.5, t: 0.34, m: 'blue', s: 0.5, n: 15, sides: 6, skin: only(`hand${s}`) });
    T.garment(`wrist ${s}`, { lo: add(J.wrist[s], [-1.6, -1.6, -1.8]), hi: add(J.wrist[s], [1.6, 1.6, 1.8]), h: 0.2, tris: 60, m: 'skin', skin: only(`hand${s}`), add: [[cone(J.wrist[s], end, 0.7, 0.8), 0]], paint: () => ({ m: 'skin', s: 0.55 }) });
    T.hand(s, { size: 0.95, curl: [0.44, 0.5, 0.56, 0.6], thumb: 0.25, tris: 440 });
  }

  // ---- shorts, bare legs, one plaster, two socks that never met
  const legC = (s) => add(J.hip[s], [sg(s) * 0.3, -0.1, -4.6]);
  T.garment('shorts', { lo: [-5, -3.4, H - 6.2], hi: [5, 3.6, H + 1], h: 0.2, tris: 700, m: 'khaki', add: [[ell([2.75, 2.1, 1.9], [0, 0.1, H - 0.4]), 0], ...SIDES.map((s) => [cone(add(J.hip[s], [0, 0, -0.6]), legC(s), 1.62, 1.85), 0.45])],
    folds: (x, y, z) => 0.13 * ss(H - 1, H - 4, z) * Math.sin(Math.atan2(Math.abs(x) - 2.1, -y) * 4 + z), cut: (x, y, z) => H - 5.1 - z, paint: cloth('khaki', { s: 0.56, cav: 0.85 }) });
  for (const s of SIDES) { const c = legC(s); T.cuff(`shorts turn-up ${s}`, [c[0], c[1], H - 4.85], [0, 0, 1], [1.97, 1.95], { w: 0.5, t: 0.26, m: 'khaki', s: 0.72, n: 16, sides: 6, skin: only(`leg${s}`) }); }
  T.garment('legs', { lo: [-4.4, -2.6, 3.4], hi: [4.4, 2.8, H - 3], h: 0.18, tris: 640, m: 'skin', ao: 0.4, add: SIDES.flatMap((s) => [[cone(add(J.hip[s], [0, 0, -3]), J.knee[s], 1.2, 1.0), 0], [ell([0.95, 0.75, 0.95], add(J.knee[s], [0, -0.42, 0.05])), 0.4], [cone(J.knee[s], add(J.ankle[s], [0, 0, 1]), 0.98, 0.82), 0.3], [ell([0.92, 0.98, 1.6], add(J.knee[s], [sg(s) * 0.08, 0.45, -2.0])), 0.5]]), paint: (p, n, { cav }) => ({ m: 'skin', s: 0.78 - 0.55 * cav - 0.12 * Math.exp(-(((p[2] - P.kneeZ) / 0.8) ** 2)) * ss(0, -1, p[1]) }) });
  { const kf = T.garment('knee field', { build: false, lo: [-4.4, -2.8, 6], hi: [4.4, 2, 12], h: 0.18, add: SIDES.flatMap((s) => [[cone(add(J.hip[s], [0, 0, -3]), J.knee[s], 1.2, 1.0), 0], [ell([0.95, 0.75, 0.95], add(J.knee[s], [0, -0.42, 0.05])), 0.4], [cone(J.knee[s], add(J.ankle[s], [0, 0, 1]), 0.98, 0.82), 0.3]]) });
    const kn = J.knee.L; const slab = (nm, a, w, l, th, m, s0) => { const c = Math.cos(a); const d = Math.sin(a); T.panel(nm, kf, { lo: [kn[0] - 1.5, -2.6, kn[2] - 1.5], hi: [kn[0] + 1.5, -0.2, kn[2] + 1.7], h: 0.13, th, tris: 110, m, paint: cloth(m, { s: s0 }), skin: T.near(['legL', 'shinL']), cut: (x, y, z) => { const u = (x - kn[0]) * c + (z - kn[2] - 0.1) * d; const v = -(x - kn[0]) * d + (z - kn[2] - 0.1) * c; return Math.max(Math.abs(u) - l, Math.abs(v) - w, y + 0.5); } }); };
    slab('plaster A', 0.5, 0.33, 1.1, 0.16, 'plaster', 0.72); slab('plaster B', -0.75, 0.33, 1.1, 0.22, 'plaster', 0.8);
    const k2 = J.knee.R; for (const [i, [dx, dz, w, h]] of [[-0.25, 0.25, 0.42, 0.24], [0.28, -0.12, 0.3, 0.2], [-0.1, -0.38, 0.22, 0.13]].entries()) T.ball(`scab ${i}`, onto(kf, [k2[0] + dx, -5, k2[2] + dz], [0, 1, 0], 0.0), w, { m: 'scab', s: 0.5, out: [dx * 0.5, -1, dz * 0.4], flat: 0.22, skin: T.near(['legR', 'shinR']), seg: 7, rings: 3 }); }
  for (const s of SIDES) { const m = s === 'L' ? 'sockA' : 'sockB'; const a = J.ankle[s]; const k = J.knee[s]; const topZ = s === 'L' ? 7.0 : 5.3; const c = (z) => add(a, mul(sub(k, a), (z - a[2]) / (k[2] - a[2]))); const sk = only(`shin${s}`);
    T.garment(`sock ${s}`, { lo: [a[0] - 2, -2, 2.4], hi: [a[0] + 2, 2.6, topZ + 0.6], h: 0.18, tris: 200, m, skin: sk, add: [[cone(c(3), c(topZ), 1.08, 1.17), 0], [ell([0.98, 1.05, 1.4], add(k, [sg(s) * 0.08, 0.45, -2.2])), 0.4]], folds: (x, y, z) => (s === 'R' ? 0.16 : 0.04) * Math.sin(z * 5 + y), cut: (x, y, z) => z - topZ, paint: cloth(m, { s: 0.66 }) });
    T.cuff(`sock top ${s}`, c(topZ), [0, 0, 1], s === 'L' ? 1.18 : 1.16, { w: 0.36, t: 0.22, m: s === 'L' ? 'cream' : 'sockB', s: 0.62, n: 14, sides: 6, skin: sk });
    if (s === 'L') for (const z of [4.6, 5.8]) T.cuff(`sock stripe ${z}`, add(c(z), [0.04, 0.12, 0]), [0, 0, 1], [1.12, 1.2], { w: 0.24, t: 0.14, m: 'red', s: 0.62, n: 14, sides: 5, skin: sk });
    // the trainers: a size for next year
    const foot = only(`foot${s}`); const b = T.boot(s, { top: 3.9, r: 1.36, r0: 1.25, toe: 1.22, wide: 1.2, len: 1.12, tris: 460, m: 'red', soleH: 0.72, soleOut: 0.24, sole: 'cream', solePaint: (p, n) => ({ m: 'cream', s: 0.62 + 0.25 * n[2] }), paint: cloth('red', { s: 0.6 }) });
    T.panel(`toe cap ${s}`, b.f, { lo: [-2.6, -5, 0.4], hi: [2.6, -2, 2.9], th: 0.16, tris: 140, m: 'cream', place: b.place, skin: foot, cut: (x, y, z) => Math.max(y + 2.95 - 0.12 * x * x, z - 1.95), paint: cloth('cream', { s: 0.68 }) });
    T.panel(`tongue ${s}`, b.f, { lo: [-1.4, -4, 1.4], hi: [1.4, 0, 4.6], th: 0.2, tris: 110, m: 'cream', place: b.place, skin: T.near([`foot${s}`, `shin${s}`]), cut: (x, y, z) => Math.max(Math.abs(x) - 0.62, y + 0.5, 1.9 - z), paint: cloth('cream', { s: 0.6 }) });
    for (let i = 0; i < 3; i++) { const z = 2.35 + i * 0.52; const y = [-2.35, -1.78, -1.42][i]; T.tube(`lace ${s}${i}`, [b.place.p([-0.78, y + 0.12, z - 0.05]), b.place.p([0, y - 0.16, z + 0.08]), b.place.p([0.78, y + 0.12, z - 0.05])], { r: 0.15, seg: 4, sides: 5, m: 'mustard', s: 0.68, skin: foot }); }
    T.cuff(`trainer rim ${s}`, b.place.p([0, 0.1, 3.8]), [0, 0, 1], 1.36, { w: 0.34, t: 0.3, m: 'blue', s: 0.6, n: 14, sides: 6, skin: only(`shin${s}`) });
  }

  // ---- the backpack
  const [px, py, pz] = PACK; const box = (r, at, rd) => rbox(r, at, rd);
  T.garment('pack', { lo: [-5.4, 1.8, pz - 6.2], hi: [5.4, 9, pz + 6.2], h: 0.26, tris: 420, m: 'mustard', skin: pack, add: [[box([4.15, 2.45, 5.0], [px, py, pz], 1.5), 0]], folds: (x, y, z) => 0.1 * Math.sin(z * 1.6 + x * 0.9) * ss(pz + 1, pz - 3, z), paint: cloth('mustard', { s: 0.56 }) });
  T.garment('pack flap', { lo: [-5.6, 1.6, pz - 1.2], hi: [5.6, 9.2, pz + 6.4], h: 0.25, tris: 400, m: 'mustard', skin: pack, add: [[box([4.4, 2.7, 5.05], [px, py, pz + 0.25], 1.6), 0]], cut: (x, y, z) => pz + 1.3 + 0.07 * x * x - z, paint: cloth('mustard', { s: 0.74 }) });
  T.garment('pack pocket', { lo: [-3.4, 6.4, pz - 4.8], hi: [3.4, 9.8, pz + 0.6], h: 0.22, tris: 260, m: 'mustard', skin: pack, add: [[box([2.6, 0.9, 1.85], [0, 7.85, pz - 2.3], 0.6), 0]], paint: cloth('mustard', { s: 0.66 }) });
  T.garment('pocket lid', { lo: [-3.4, 6.4, pz - 2.6], hi: [3.4, 9.9, pz + 0.8], h: 0.2, tris: 200, m: 'red', skin: pack, add: [[box([2.75, 1.05, 1.85], [0, 7.85, pz - 2.15], 0.6), 0]], cut: (x, y, z) => pz - 1.55 + 0.06 * x * x - z, paint: cloth('red', { s: 0.62 }) });
  for (const o of [1, -1]) { T.strap(`pack belt ${o}`, null, [[o * 2.0, 7.4, pz + 4.7], [o * 2.0, 8.2, pz + 2.9], [o * 2.0, 8.15, pz + 0.7]], { w: 0.36, t: 0.14, m: 'leather', s: 0.56, seg: 6, skin: pack }); T.ball(`pack stud ${o}`, [o * 2.0, 8.25, pz + 1.0], 0.38, { m: 'brass', out: [0, 1, 0], flat: 0.5, skin: pack, seg: 7, rings: 4 }); }
  // the bedroll on top, tied twice
  { const z = pz + 6.1; T.tube('roll', [[-4.1, py + 0.2, z], [0, py + 0.2, z + 0.12], [4.1, py + 0.2, z]], { r: 1.25, seg: 6, sides: 12, m: 'red', s: 0.52, skin: pack }); for (const o of [1, -1]) { T.cuff(`roll tie ${o}`, [o * 2.3, py + 0.2, z + 0.05], [1, 0, 0], 1.29, { w: 0.26, t: 0.16, m: 'leather', s: 0.55, n: 14, sides: 5, skin: pack }); for (const [i, r] of [0.95, 0.5].entries()) T.cuff(`roll end ${o}${i}`, [o * (4.12 + i * 0.05), py + 0.2, z], [1, 0, 0], r, { w: 0.12, t: 0.2, m: i ? 'red' : 'cream', s: 0.7, n: 12, sides: 4, skin: pack }); } }
  // badges: a sun, a leaf, a wave, a star, two of them where you can see them from the front
  const badge = (n, at, out, m, icon, r = 0.72, skin = pack) => { const O = unit(out); T.ball(`badge ${n}`, at, r, { m, s: 0.55, out: O, flat: 0.3, seg: 12, rings: 4, skin }); T.cuff(`badge rim ${n}`, at, O, r, { w: 0.13, t: 0.13, m: 'brass', s: 0.7, n: 12, sides: 4, fwd: [0, 0, 1], skin }); K.star(`badge icon ${n}`, { at: add(at, mul(O, r * 0.27)), out: O, up: [0, 0, 1], r: r * 0.62, inner: icon === 4 ? 0.36 : icon === 8 ? 0.62 : 0.45, points: icon, h: 0.1, m: 'cream', s: 0.9, back: false, skin }); };
  badge('a', [0, 8.15, pz + 3.2], [0, 1, 0.2], 'blue', 5, 0.95); badge('b', [-3.3, 7.75, pz + 2.6], [-0.35, 1, 0.1], 'red', 8, 0.7); badge('c', [3.3, 7.75, pz + 3.1], [0.4, 1, 0.2], 'leaf', 4, 0.7); badge('d', [0, 8.85, pz - 2.9], [0, 1, 0.1], 'mustard', 5, 0.6);
  // shoulder straps
  const over = T.garment('over', { build: false, lo: [-5, -4, H - 1], hi: [5, 4.4, 26], h: 0.24, add: [M0, M1, M2] }); const up2 = T.near(['chest', 'root']);
  for (const o of [1, -1]) { T.strap(`strap ${o}`, over, [[o * 2.0, 2.4, 23.6], [o * 1.95, 0.6, 24.6], [o * 1.95, -1.4, 23.4], [o * 2.05, -2.3, 21], [o * 2.35, -2.2, 18.4], [o * 3.0, -0.4, 16.8]], { w: 0.56, t: 0.2, off: 0.16, m: 'mustard', s: 0.6, seg: 18, skin: up2 }); T.strap(`strap low ${o}`, null, [[o * 3.0, -0.4, 16.7], [o * 3.3, 1.4, 16.0], [o * 3.0, 3.6, 15.8]], { w: 0.4, t: 0.14, m: 'leather', s: 0.56, seg: 6, skin: up2 }); T.strap(`strap top ${o}`, null, [[o * 2.0, 1.4, 24.2], [o * 2.0, 2.6, 23.8], [o * 2.0, 3.6, 23.2]], { w: 0.54, t: 0.2, m: 'mustard', s: 0.6, seg: 4, skin: up2 }); }
  badge('e', [2.02, -2.55, 21.9], [0.15, -1, 0.25], 'red', 5, 0.66, up2); badge('f', [-2.05, -2.6, 20.6], [-0.15, -1, 0.15], 'leaf', 8, 0.58, up2);
  // the side pocket with the notebook and a pencil
  const nb = [unit([0.12, 0.98, 0.16]), [1, 0, 0].map((v, i) => v - 0), unit([0, -0.16, 1])]; const nAt = [4.95, 5.3, pz + 0.2];
  T.garment('side pocket', { lo: [2.8, 2.6, pz - 4.4], hi: [6.8, 7.8, pz + 0.2], h: 0.2, tris: 200, m: 'mustard', skin: pack, add: [[box([0.9, 1.6, 1.7], [4.85, 5.3, pz - 2.2], 0.5), 0]], cut: (x, y, z) => z - (pz - 0.7), paint: cloth('mustard', { s: 0.68 }) });
  T.garment('notebook', { lo: [3.6, 3.0, pz - 2.4], hi: [6.3, 7.8, pz + 3.4], h: 0.15, tris: 220, m: 'blue', skin: pack, add: [[rbox([0.42, 1.3, 2.05], add(nAt, [0, 0, 0.3]), 0.14, [unit([1, 0.05, 0.04]), unit([-0.05, 1, 0.12]), unit([0, -0.12, 1])]), 0]], paint: cloth('blue', { s: 0.46 }) });
  T.garment('pages', { lo: [3.6, 3.0, pz - 2.4], hi: [6.3, 7.8, pz + 3.6], h: 0.15, tris: 140, m: 'cream', skin: pack, add: [[rbox([0.27, 1.34, 2.12], add(nAt, [0, 0.03, 0.3]), 0.1, [unit([1, 0.05, 0.04]), unit([-0.05, 1, 0.12]), unit([0, -0.12, 1])]), 0]], paint: (p) => ({ m: 'cream', s: 0.72 + 0.12 * Math.sin(p[0] * 34) }) });
  T.tube('pencil', [[5.05, 3.9, pz - 0.8], [5.1, 3.7, pz + 2.3]], { r: 0.2, seg: 2, sides: 6, m: 'red', s: 0.6, skin: pack }); T.tube('pencil tip', [[5.1, 3.7, pz + 2.3], [5.12, 3.64, pz + 3.0]], { r: (t) => 0.2 * (1 - 0.85 * t), seg: 2, sides: 6, m: 'wood', s: 0.8, skin: pack });
  // a lucky acorn on a string
  { const c = only('charm'); const a = [-3.4, 8.1, pz - 0.6]; T.tube('charm string', [[-3.0, 7.9, pz + 1.3], add(a, [0.1, 0.3, 0.8]), a], { r: 0.09, seg: 5, sides: 4, m: 'red', s: 0.6, skin: c }); T.ball('acorn', add(a, [0, 0, -0.55]), 0.52, { m: 'wood', s: 0.66, out: [0, 0, 1], flat: 1.25, skin: c, seg: 9, rings: 6 }); T.ball('acorn cap', add(a, [0, 0, -0.15]), 0.58, { m: 'leather', s: 0.4, out: [0, 0, 1], flat: 0.6, skin: c, seg: 9, rings: 4 }); }

  // ---- the net: a pole through two loops of the pack, a hoop, a bag of mesh with somebody sitting on the rim
  { const nW = only('net'); const bagW = (p) => { const t = ss(NET.hoop[1] + 0.4, NET.hoop[1] + 3, p[1]); return [['net', 1 - t], ['netbag', t]]; }; const { foot, neck, hoop, r } = NET;
    T.tube('pole', [foot, mul(add(foot, neck), 0.5), neck], { r: 0.36, seg: 5, sides: 8, m: 'wood', s: 0.62, skin: nW, up: [0, 1, 0] }); T.ball('pole end', foot, 0.46, { m: 'red', skin: nW, seg: 8, rings: 5 });
    for (const t of [0.29, 0.6]) { const c = add(foot, mul(sub(neck, foot), t)); T.cuff(`pole loop ${t}`, add(c, [0.5, -0.1, 0]), [0, 0, 1], [1.0, 0.6], { w: 0.34, t: 0.16, m: 'leather', s: 0.56, n: 12, sides: 5, skin: pack }); }
    T.cuff('hoop socket', add(neck, [0, 0, -0.2]), unit(sub(neck, foot)), 0.42, { w: 0.6, t: 0.16, m: 'brass', s: 0.6, n: 10, sides: 5, skin: nW });
    const X = unit([0.96, -0.28, 0]); const Y = unit([0.03, 0.05, 1]); const at = (a, q = r) => add(hoop, add(mul(X, Math.cos(a) * q), mul(Y, Math.sin(a) * q)));
    T.cuff('hoop', hoop, cross(X, Y), r, { w: 0.24, t: 0.24, m: 'wood', s: 0.7, n: 26, sides: 6, round: 1, fwd: Y, skin: nW });
    const tip = add(hoop, [-1.2, 5.6, -4.4]); const bag = (a, v) => { const c = add(add(hoop, mul(sub(tip, hoop), v)), [0, 0, -1.1 * Math.sin(Math.PI * v) * 0.4]); const q = r * (1 - v ** 1.9 * 0.93); return add(c, add(mul(X, Math.cos(a) * q), mul(unit([0.03, 0.05 + 0.5 * v, 1 - 0.3 * v]), Math.sin(a) * q))); };
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; for (const w of [1, -1]) T.tube(`mesh ${i}${w}`, [0, 0.25, 0.5, 0.75, 1].map((v) => bag(a + w * v * 0.9, v)), { r: 0.115, seg: 6, sides: 3, m: 'net', s: 0.72, skin: bagW, ao: 0.1 }); }
    // the butterfly it did not catch
    const b = add(at(0.95), [0.1, -0.25, 0.35]); T.tube('bug', [add(b, [0, -0.35, -0.3]), b, add(b, [0, 0.35, 0.4])], { r: (t) => 0.16 * Math.sin(Math.PI * mix(0.15, 0.9, t)) + 0.03, seg: 4, sides: 5, m: 'ink', s: 0.5, skin: nW });
    for (const o of [1, -1]) for (const [i, [dx, dz, w]] of [[1.15, 0.95, 0.62], [0.9, -0.35, 0.46]].entries()) S.sweep(`wing ${o}${i}`, { pts: [b, add(b, [o * dx * 0.55, -0.25, dz * 0.55 + 0.1]), add(b, [o * dx, -0.35, dz])], seg: 5, sides: 4, up: [0, -1, 0.3], round: 0.4, ao: 0.1, caps: true, skin: nW, width: (t) => w * Math.sin(Math.PI * mix(0.08, 0.72, t)) , thick: 0.07, paint: ({ side, t }) => ({ m: 'wing', s: 0.62 + 0.2 * t - 0.5 * Math.abs(side) ** 6 }) }); }
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}
export const build = () => make();

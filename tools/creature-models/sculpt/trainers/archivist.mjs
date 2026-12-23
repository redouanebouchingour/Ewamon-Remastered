// The Archivist (Mirevale and wherever a lamp has to be lit): seventy-four, keeps the town's names in a ledger the size of a hand and its doors on
// one ring. Dry, gentle, a little bent; has outlived three mayors and every clock in the hall.
//
// Reads as: a small stooped man, a bare crown in a wreath of white, a great white moustache; a thick bottle-green cardigan hanging open over a
// checked ochre waistcoat, a red bow tie and a watch chain; baggy corduroys and felt boots; the lamplighter's pole across his back with its
// lantern swinging beside his head; keys on one hip, the ledger on the other.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, DEG, SKIN, SIDES, add, cloth, cone, dot, ell, field, lerp3, mix, mul, only, onto, person, plan, rbox, rng, sg, spline, ss, sub, unit } from './_human.mjs';
import { az, bell, elder } from './_elders.mjs';

export const P = plan({ head: 1.1, legs: 0.84, torso: 0.96, wide: 1.1, hips: 1.14, limb: 1.12, arms: 0.97, lean: -0.7, spread: 1.15 });
export const RAMPS = {
  ...BASE, skin: SKIN.tan,
  nose: [[0, '#7c2f20'], [0.35, '#b85a3c'], [0.7, '#d5825a'], [1, '#e8a878']],
  hair: [[0, '#6e4e3a'], [0.25, '#aa8a6c'], [0.5, '#e2c4a0'], [0.75, '#ffe8c8'], [1, '#fff6e4']],
  iris: [[0, '#1c2430'], [0.35, '#4c6274'], [0.7, '#8ea6b0'], [1, '#dce8e6']],
  green: [[0, '#04221a'], [0.26, '#08443a'], [0.52, '#0e6c56'], [0.78, '#2a9676'], [1, '#7cd0ae']],
  ochre: [[0, '#5e2208'], [0.28, '#a0480e'], [0.55, '#da7f1c'], [0.8, '#f8a840'], [1, '#ffd48c']],
  check: [[0, '#4a1010'], [0.5, '#8c2418'], [1, '#c44c30']],
  cream: [[0, '#7a5442'], [0.28, '#b8957a'], [0.55, '#ecd2aa'], [0.8, '#fff0d0'], [1, '#fffaf0']],
  red: [[0, '#4c0a10'], [0.3, '#94141c'], [0.55, '#d02a26'], [0.8, '#f0584a'], [1, '#ffa48c']],
  cord: [[0, '#28120c'], [0.28, '#522a18'], [0.55, '#824a28'], [0.8, '#aa6c3e'], [1, '#d8a06a']],
  felt: [[0, '#4a2418'], [0.3, '#86472c'], [0.55, '#ba6e42'], [0.8, '#d8935e'], [1, '#f4c08c']],
  fleece: [[0, '#8a6448'], [0.4, '#c8a27a'], [0.75, '#f2d8ae'], [1, '#fff2d6']],
  wood: [[0, '#33170e'], [0.45, '#7a4322'], [0.8, '#b87742'], [1, '#e6b078']],
  flame: [[0, '#b8460c'], [0.5, '#ff962a'], [1, '#ffdc80']],
  paper: [[0, '#86603c'], [0.4, '#c49c68'], [0.75, '#ecca94'], [1, '#ffe9bc']],
};
/** Where the lantern hangs from the pole's hook, the key ring from the belt, the ledger from its string: joints of the rig. */
export const HOOK = [-8.6, 2.2, 38.4]; export const KEYS = [-5.0, -2.5, 14.6]; export const BOOK = [5.2, -2.3, 14.8];
const POLE = [[3.6, 5.6, 9.6], [-6.2, 5.0, 36.6]];

export function make({ ramps = {} } = {}) {
  const R0 = { ...RAMPS, ...ramps };
  const S = sculpture(R0); const T = person(S, P, R0); const E = elder(S, P, T); const { J } = P; const R = rng(74); const j = (a) => (R() * 2 - 1) * a;
  const trunk = T.near(['root', 'chest']); const nk = T.near(['chest', 'neck']);
  face(S, T, E, j);

  // ---- shirt, bow tie
  T.garment('shirt', { lo: [-3.8, -3.4, 21], hi: [3.8, 3.2, 28.4], h: 0.2, tris: 380, m: 'cream', skin: nk, add: [[ell([3.3, 2.5, 2.8], [0, 0.1, 22.8]), 0], [cone([0, 0.2, 24.4], [0, -0.15, 27.6], 1.85, 1.62), 0.9]], cut: (x, y, z) => z - 27.4 - 0.1 * y, paint: cloth('cream', { s: 0.74 }) });
  for (const s of SIDES) { const o = sg(s); E.slab(`collar ${s}`, { nu: 4, nv: 3, th: 0.18, ao: 0.3, skin: nk, out: (p) => [p[0], p[1], 0.2], at: (u, v) => { const a = o * mix(9, 125, u) * DEG; const r = 1.78 + 0.6 * v; return [Math.sin(a) * r * 1.06, 0.0 - Math.cos(a) * r - 0.1 * v, 27.3 - mix(1.35, 0.7, u) * v]; }, paint: ({ face: f }) => ({ m: 'cream', s: f === 'rim' ? 0.62 : 0.84 }) }); }
  const bt = [0, -2.45, 25.55]; const cs = only('chest');
  for (const s of SIDES) { const o = sg(s); S.sweep(`bow ${s}`, { pts: [bt, add(bt, [o * 0.9, -0.22, 0.1]), add(bt, [o * 2.0, 0.1, o * 0.12])], seg: 6, sides: 8, round: 0.6, up: [0, -1, 0.1], ao: 0.3, skin: cs, width: (t) => mix(0.34, 1.0, t ** 0.8), thick: (t) => 0.3 + 0.16 * Math.sin(Math.PI * t), paint: ({ top, side, t }) => ({ m: 'red', s: 0.5 + 0.16 * top - 0.1 * Math.abs(side) + 0.1 * t - 0.14 * (1 - t) }) }); }
  T.ball('bow knot', add(bt, [0, -0.2, 0]), 0.46, { m: 'red', s: 0.62, flat: 0.7, seg: 8, rings: 5, skin: cs });

  // ---- the waistcoat: ochre with a red window check, over a small comfortable paunch
  const WC = [[12.4, 4.3, 3.6, -0.1], [14.6, 4.55, 3.95, -0.25], [17.2, 4.6, 4.1, -0.35], [20, 4.4, 3.65, -0.1], [22.6, 4.0, 3.0, 0.2], [25.4, 3.0, 2.2, 0.35]];
  const vee = (z) => 2.0 * ss(21.6, 25.4, z); const wLow = (x) => 13.7 - 0.75 * Math.max(0, 1 - Math.abs(Math.abs(x) - 0.95) / 0.95) + 0.25 * Math.max(0, Math.abs(x) - 2);
  const wf = T.garment('waistcoat', { lo: [-5.4, -5.2, 11.6], hi: [5.4, 4.8, 26], h: 0.23, tris: 620, m: 'ochre', skin: trunk, add: [[bell(WC), 0]], folds: (x, y, z) => 0.05 * Math.sin(z * 2.4 + x) * ss(17, 14, z), cut: (x, y, z) => Math.max(wLow(x) - z, z - 25, Math.min(vee(z) - Math.abs(x), -0.4 - y, z - 21.4)), paint: cloth('ochre', { s: 0.58 }) });
  const wp = (x, z, off) => onto(wf, [x, -9, z], [0, 1, 0], off);
  for (const x of [-2.3, -1.15, 1.15, 2.3]) T.line(`check v${x}`, wf, Array.from({ length: 8 }, (_, i) => wp(x, mix(wLow(x) + 0.35, Math.min(23.6, 21.4 + 1.5 * Math.abs(x)), i / 7), 0)), { w: 0.1, m: 'check', s: 0.6, seg: 14, lift: 0.05, skin: trunk, ao: 0.2 });
  for (const z of [14.9, 16.4, 17.9, 19.4, 20.9]) T.line(`check h${z}`, wf, [-2.9, -1.5, 0, 1.5, 2.9].map((x) => wp(x, z, 0)), { w: 0.1, m: 'check', s: 0.6, seg: 14, lift: 0.055, skin: trunk, ao: 0.2 });
  T.line('placket', wf, [14.4, 16.5, 18.6, 20.4, 21.5].map((z) => wp(0.35, z, 0)), { w: 0.07, m: 'ochre', s: 0.12, seg: 10, lift: 0.06, skin: trunk });
  for (const z of [15.6, 17.15, 18.65, 20.15]) T.ball(`button ${z}`, wp(0, z, 0.14), 0.33, { m: 'brass', s: 0.62, flat: 0.5, seg: 8, rings: 3, skin: trunk });
  // the watch chain, from a button to its pocket
  { const a = wp(0, 18.65, 0.3); const b = wp(2.35, 17.4, 0.28); const m = wp(1.2, 16.9, 0.32); T.tube('watch chain', [a, m, b], { r: 0.12, seg: 14, sides: 4, m: 'brass', s: 0.7, skin: trunk, ao: 0.1, bump: (t) => 0.4 * Math.sin(t * 70) });
    T.strap('watch pocket', null, [wp(1.75, 17.35, 0.12), wp(2.35, 17.42, 0.14), wp(2.95, 17.35, 0.12)], { w: 0.24, t: 0.12, seg: 5, dense: 5, m: 'ochre', s: 0.8, skin: trunk }); T.cuff('watch', add(b, [0.1, -0.02, -0.5]), [0.1, -1, 0], 0.42, { w: 0.16, t: 0.18, m: 'brass', s: 0.7, n: 12, sides: 5, fwd: [0, 0, 1], skin: trunk }); }

  // ---- the cardigan: thick wool, stretched by thirty winters, round over the bent back
  const HEM = 11.6; const CB = [[HEM - 1.6, 5.75, 4.75, 0.2], [13, 5.75, 4.75, 0.15], [16, 5.55, 4.7, 0.1], [19, 5.35, 4.55, 0.25], [21.6, 5.0, 4.15, 0.6], [23.8, 4.45, 3.5, 0.8], [25.4, 3.45, 2.75, 0.65], [26.8, 2.5, 2.1, 0.4]];
  const FOLD = (x, y, z) => { const a = az(x, y); return 0.2 * ss(17, 12.5, z) * Math.sin(a * 5 + 1) + 0.14 * Math.sin(z * 1.5 + 1.6 * Math.sin(a * 2 + 0.4)) * ss(24, 20, z) + 0.045 * Math.sin(a * 40); };
  const lo = [-7, -6.2, HEM - 2]; const hi = [7, 6.6, 27.6]; const g = field(lo, hi, 0.25); g.add(bell(CB), 0); g.warp(lo, hi, FOLD);
  const gap = (z) => 1.75 + 0.55 * ss(20, 25, z) + 0.75 * ss(17, HEM, z);
  const flapW = (p) => { const t = 0.35 * ss(15.5, HEM, p[2]); const l = ss(-1.8, 1.8, p[0]); return [...trunk(p).map(([n, w]) => [n, w * (1 - t)]), ['legL', t * l], ['legR', t * (1 - l)]]; };
  T.garment('cardigan', { lo, hi, h: 0.25, tris: 1700, whole: true, m: 'green', hollow: 0.55, crease: 1.1, ao: 0.4, skin: flapW, add: [[bell(CB), 0]], folds: FOLD,
    cut: (x, y, z) => Math.max(HEM - z, z - 26.2, Math.min(gap(z) - Math.abs(x), -0.4 - y)), paint: (p, n, q) => (g.at(...p) < -0.25 ? { m: 'green', s: 0.2 } : cloth('green', { s: 0.42, cav: 1.1, ridge: 0.45, up: 0.1 })(p, n, q)) });
  // ribbed hem, a shawl collar that runs round the neck
  T.ring('hem', g, { z: HEM + 0.7, from: 31, to: 329, n: 44, w: 0.85, t: 0.26, off: 0.02, sides: 6, round: 0.8, m: 'green', skin: flapW, paint: ({ top, side, t }) => ({ m: 'green', s: 0.6 + 0.12 * top - 0.2 * Math.abs(side) ** 3 + 0.12 * Math.sin(t * 260) }) });
  { const fr = (o, z) => onto(g, [o * (gap(z) + 0.42), -10, z], [0, 1, 0], 0.08); const up = [HEM + 0.3, 13.5, 16, 18.5, 21, 23.2, 24.8];
    const back = [-120, -160, 160, 120].map((a) => { const q = a * DEG; const b = (1 - Math.cos(q)) / 2; return [Math.sin(q) * 2.75, 0.4 - Math.cos(q) * 2.3, 25.6 + 1.5 * b]; });
    const pts = [...up.map((z) => fr(-1, z)), ...back, ...up.reverse().map((z) => fr(1, z))]; const n = pts.length - 1; const N = pts.map((p) => unit(p[2] > 25 ? [p[0], p[1] - 0.4, 1.1] : [p[0] * 0.35, -1, 0.15]));
    S.sweep('shawl collar', { pts, seg: 46, sides: 8, round: 0.7, ao: 0.35, skin: (p) => (p[2] > 24 ? nk(p) : flapW(p)), up: (t) => spline(N, t), width: (t) => { const q = Math.abs(t - 0.5) * 2; return 0.62 + 0.42 * ss(0.62, 0.2, q); }, thick: 0.34, paint: ({ top, side, t }) => ({ m: 'green', s: 0.72 + 0.12 * top - 0.22 * Math.abs(side) ** 3 + 0.07 * Math.sin(t * n * 26) }) }); }
  for (const [i, z] of [13.4, 16, 18.6, 21].entries()) T.ball(`cardigan button ${i}`, onto(g, [gap(z) + 0.4, -10, z], [0, 1, 0], 0.46), 0.42, { m: 'leather', s: 0.62, flat: 0.55, seg: 8, rings: 4, skin: flapW });
  // a cable down each front, a sagging pocket under it with a handkerchief
  for (const s of SIDES) { const o = sg(s);
    for (const q of [0, Math.PI]) S.sweep(`cable ${s}${q ? 2 : 1}`, { pts: Array.from({ length: 19 }, (_, i) => { const u = i / 18; const a = u * Math.PI * 5 + q; const z = mix(17.0, 23.6, u); return onto(g, [o * (3.72 - 0.35 * u + 0.3 * Math.sin(a)), -10, z], [0, 1, 0], 0.1 + 0.1 * Math.cos(a)); }), seg: 18, sides: 4, up: [0, -1, 0.1], ao: 0.3, skin: trunk, width: () => 0.27, thick: 0.25, paint: ({ top }) => ({ m: 'green', s: 0.72 + 0.2 * top }) });
    T.panel(`pocket ${s}`, g, { lo: [o > 0 ? 2.2 : -6.6, -6.2, 12.4], hi: [o > 0 ? 6.6 : -2.2, 0, 17], h: 0.2, th: 0.4, tris: 130, m: 'green', skin: flapW, paint: cloth('green', { s: 0.62 }), cut: (x, y, z) => Math.max(Math.abs(o * x - 4.15) - 1.35, z - 16.2 + 0.1 * Math.abs(o * x - 4.15), 12.9 - z, y + 0.5) });
    T.strap(`pocket rib ${s}`, null, [2.85, 3.5, 4.2, 4.9, 5.4].map((x) => onto(g, [o * x, -10, 16.0], [0, 1, 0], 0.4)), { w: 0.34, t: 0.18, seg: 7, dense: 7, m: 'green', s: 0.78, skin: flapW }); }
  for (const [i, [x, l, r]] of [[-4.6, 1.5, 0.3], [-3.9, 1.9, -0.25]].entries()) { const q = onto(g, [x, -10, 16.0], [0, 1, 0], 0.18); E.slab(`handkerchief ${i}`, { nu: 2, nv: 3, th: 0.12, ao: 0.2, skin: flapW, at: (u, v) => add(q, [(u - 0.5) * 1.3 * (1 - v) + r * v, -0.08 - 0.1 * Math.sin(v * 3), l * v]), out: () => [0, -1, 0], paint: () => ({ m: 'red', s: 0.6 }) }); }

  // ---- sleeves with leather elbows and thick turned cuffs
  for (const s of SIDES) {
    const e = E.sleeve(s, { m: 'green', r: [1.72, 1.55, 1.58, 1.55], ball: [1.85, 1.95, 1.85], tris: 420, base: 0.56, folds: 0.2 }); const d = E.dir[s].fo; const el = J.elbow[s]; const f = E.sleeves[s];
    const eo = unit(add(sub([0, 1, 0], mul(d, d[1])), [sg(s) * 0.55, 0, -0.1])); const c = onto(f, add(el, mul(eo, 3.2)), mul(eo, -1)); const es = T.near([`arm${s}`, `fore${s}`]);
    T.panel(`elbow ${s}`, f, { lo: c.map((v) => v - 2.2), hi: c.map((v) => v + 2.2), h: 0.2, th: 0.2, tris: 140, m: 'leather', skin: es, paint: cloth('leather', { s: 0.62 }), cut: (x, y, z) => Math.hypot((x - c[0]) * 1.05, (y - c[1]) * 1.05, (z - c[2]) * 0.8) - 1.35 });
    T.cuff(`cuff ${s}`, add(e, mul(d, -0.55)), d, 1.72, { w: 0.85, t: 0.3, n: 18, sides: 6, round: 0.8, m: 'green', skin: only(`fore${s}`), paint: ({ top, side, p }) => ({ m: 'green', s: 0.7 + 0.12 * top - 0.25 * Math.abs(side) ** 4 }) });
    T.cuff(`shirt cuff ${s}`, add(e, mul(d, 0.35)), d, 1.12, { w: 0.4, t: 0.2, m: 'cream', s: 0.8, n: 14, sides: 5, skin: only(`fore${s}`) });
    T.hand(s, { size: 1.12, tris: 520, wristR: 0.72, curl: [0.42, 0.5, 0.56, 0.62], thumb: 0.5, paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.74 - 0.9 * cav + 0.3 * (ridge - 0.3) + 0.05 * n[2] }) });
  }

  // ---- corduroys, a size too big
  const hz = P.hipZ;
  T.garment('trousers', { lo: [-6.4, -4.2, 3.4], hi: [6.4, 4.4, 18], h: 0.22, tris: 1250, m: 'cord', crease: 0.9, add: [[ell([4.3, 3.4, 2.6], [0, 0.1, hz]), 0], ...SIDES.map((s) => [cone(J.hip[s], J.knee[s], 2.35, 2.05), 0.8]), ...SIDES.map((s) => [cone(J.knee[s], add(J.ankle[s], [0, 0, 2.2]), 2.05, 1.95), 0.6])],
    folds: (x, y, z) => { const s = x > 0 ? 'L' : 'R'; const cx = mix(J.ankle[s][0], J.hip[s][0], ss(3, 16, z)); return 0.05 * Math.sin(Math.atan2(x - cx, y) * 17) + 0.17 * ss(8.6, 5, z) * Math.sin(z * 3.1 + y * 0.6) + 0.08 * Math.sin(z * 1.8 + x * 1.6); },
    cut: (x, y, z) => 3.9 - z, paint: cloth('cord', { s: 0.6, ridge: 0.6 }) });
  // ---- felt boots with a fleece edge
  for (const s of SIDES) {
    const b = T.boot(s, { top: 4.6, r: 1.95, r0: 1.6, toe: 1.28, wide: 1.26, len: 1.04, tris: 480, soleH: 0.5, soleOut: 0.14, m: 'felt', folds: (x, y, z) => 0.05 * Math.sin(z * 3 + y), paint: cloth('felt', { s: 0.62 }), solePaint: (p, n) => ({ m: 'leather', s: 0.3 + 0.3 * n[2] }) });
    const w = (q) => b.place.p(q); T.cuff(`fleece ${s}`, w([0, 0.1, 4.3]), [0, 0, 1], 2.05, { w: 0.55, t: 0.36, n: 18, sides: 6, wave: 0.1, m: 'fleece', s: 0.66, skin: only(`shin${s}`) });
    T.line(`welt ${s}`, b.f, [[-1.35, -1.3, 1.1], [-1.0, -2.6, 1.7], [0, -3.1, 1.95], [1.0, -2.6, 1.7], [1.35, -1.3, 1.1]], { w: 0.11, m: 'red', s: 0.6, seg: 14, lift: 0.07, skin: only(`foot${s}`), place: b.place });
  }
  pole(S, T); keys(T); ledger(S, T, E);
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}
export const build = () => make();

// ---- the face: a round nose, eyes half under their lids, a moustache that does the smiling --------------------------------------------------------
function face(S, T, E, j) {
  const { h, k } = P; const hd = only('head'); const at = (x, z, l = 0) => { const q = T.faceAt(x, z, l); return { p: mul(sub(q.p, P.C), 1 / k), n: q.n }; };
  T.head({ jaw: 1.02, chin: 1.0, cheek: 1.16, nose: 1.0, noseW: 1.4, blush: 0.8, brow: 0.35, neckR: 1.3, tris: 1700 });
  const N = field(h([-1.9, -6.6, -3]), h([1.9, -3, 0.8]), 0.13 * k);
  N.add(T.hc([0, -3.85, 0.0], [0, -4.6, -0.9], 0.3, 0.5), 0).add(T.he([0.98, 0.86, 0.84], [0, -4.95, -1.4]), 0.4).add([T.he([0.46, 0.5, 0.4], [0.78, -4.5, -1.6]), T.he([0.46, 0.5, 0.4], [-0.78, -4.5, -1.6])], 0.25);
  S.surface('nose', N, { tris: 320, skin: hd, ao: 0.15, crease: 0.5, paint: (p, n, { cav }) => { const q = mul(sub(p, P.C), 1 / k); const d = Math.hypot(q[0] / 1.1, (q[1] + 5.4) / 1.1, (q[2] + 1.5) / 0.9); return { m: 'nose', s: 0.5 + 0.45 * ss(0.3, 1.4, d) - 0.4 * cav + 0.16 * n[2] }; } });
  for (const s of SIDES) {
    const o = sg(s);
    E.eye(s, { x: 1.95, z: -0.24, w: 0.92, up: 0.5, dn: 0.52, tilt: -0.1, ir: [0.58, 0.64], lash: 0.15, fold: 0.5, foldS: 0.56, low: 0.1 }); E.lines(s, { x: 3.1, z: -0.12, len: 0.5, bag: 0.1, bagZ: -1.14, nose: 0, tone: 0.32 });
    // the brow: a soft tuft, lifted in the middle: he is sorry to have to ask
    const bp = [[0.8, 1.62, 0.25], [1.5, 1.66, 0.36], [2.3, 1.32, 0.38], [3.1, 0.66, 0.4]].map(([x, z, l]) => at(o * x, z, l));
    S.sweep(`brow ${s}`, { pts: bp.map((q) => h(q.p)), seg: 12, sides: 8, up: (t) => spline(bp.map((q) => q.n), t), round: 0.8, whole: true, occludes: false, ao: 0.15, skin: only(`brow${s}`), width: (t) => k * 0.5 * (0.7 + 0.45 * ss(0, 0.35, t)) * (1 - ss(0.5, 1.02, t) ** 1.4 * 1.05), thick: (t) => k * 0.42 * (1 - 0.7 * ss(0.5, 1, t)), bump: (t, a) => 0.12 * Math.sin(a * 4 + t * 9), paint: ({ a, t, top }) => ({ m: 'hair', s: 0.58 + 0.16 * top + 0.1 * Math.sin(a * 4 + t * 9) }) });
  }
  for (const [i, z] of [2.45, 3.05].entries()) E.crease(`forehead ${i}`, [[-1.7 + 0.3 * i, z], [-0.6, z + 0.12], [0.6, z + 0.02], [1.8 - 0.3 * i, z + 0.1]], { w: 0.055, s: 0.46 });
  T.mouth({ w: 0.7, z: -3.18, curve: 0.18, th: 0.1, s: 0.1 });
  const lk = (n, path, o = {}) => T.lock(n, { path, seg: 9, sides: 6, tone: j(0.04), base: 0.5, end: 0.8, shine: 0.14, ring: 0.4, groove: 0.2, ao: 0.4, ...o });
  // the moustache: three fat locks a side, drooping past the mouth and turned up at the ends
  for (const s of SIDES) { const o = sg(s);
    lk(`moustache ${s}0`, [at(o * 0.02, -2.0, 0.34), at(o * 0.8, -2.2, 0.72), at(o * 1.8, -2.8, 0.78), { p: add(at(o * 2.6, -3.1, 0.75).p, [o * 0.25, -0.1, 0]), n: [o * 0.4, -1, 0] }, { p: add(at(o * 2.7, -2.6, 0.7).p, [o * 1.3, -0.1, 0.25]), n: [o * 0.4, -1, 0] }], { W: 0.9, T: 0.6, seg: 13, sides: 8, full: 0.42, tip: 2.0, root: 0.5 });
    lk(`moustache ${s}1`, [at(o * 0.15, -1.9, 0.5), at(o * 0.9, -1.95, 0.95), at(o * 1.9, -2.35, 1.0), { p: add(at(o * 2.6, -2.5, 0.9).p, [o * 0.35, -0.1, 0]), n: [o * 0.4, -1, 0.2] }, { p: add(at(o * 2.7, -2.0, 0.8).p, [o * 1.0, -0.05, 0.1]), n: [o * 0.4, -1, 0.2] }], { W: 0.62, T: 0.7, seg: 11, full: 0.4, tip: 2.0, base: 0.62, end: 0.92 });
    lk(`moustache ${s}2`, [at(o * 0.1, -2.35, 0.4), at(o * 0.7, -2.8, 0.7), at(o * 1.3, -3.3, 0.75), at(o * 1.65, -3.55, 0.5)], { W: 0.5, T: 0.6, base: 0.42, end: 0.66, full: 0.4 }); }

  // the wreath: a cap cut off above the ears, tufts over it like a cloud, the crown bare
  const rimZ = (y) => mix(0.4, 2.2, ss(-1.6, 2.4, y));
  T.garment('wreath', { lo: h([-5.6, -3, -4.2]), hi: h([5.6, 6.4, 3.6]), h: 0.24 * k, tris: 420, skin: hd, ao: 0.4, add: [[ell([4.72 * k, 5.1 * k, 4.6 * k], h([0, 0.55, 0.75])), 0]], cut: (x, y, z) => { const q = mul(sub([x, y, z], P.C), 1 / k); return Math.max(q[2] - rimZ(q[1]), mix(-0.4, -3.2, ss(-0.6, 1.8, q[1])) - q[2], -0.9 - q[1] + (q[2] < 0.6 ? 0 : 0)) * k; }, paint: (p, n) => ({ m: 'hair', s: 0.42 + 0.1 * n[2] }) });
  for (let r = 0; r < 4; r++) { const n = [13, 12, 11, 9][r]; for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; const side = Math.abs(u); const f = Math.sign(u); const q = R1(i * 7 + r * 3);
    const a = 180 + u * [96, 94, 84, 60][r] + j(3); const e0 = [25, 12, 0, -10][r] - side * [10, 8, 6, 5][r]; const back = (R1(i + r * 5) - 0.3) * 14 * (1 - side) + side * 26; const drop = 14 + 4 * q;
    lk(`wreath ${r}${i}`, [[a, e0, 0.05], [a - f * back * 0.3, e0 - drop * 0.12 + 2, 0.6], [a - f * back * 0.7, e0 - drop * 0.55, 0.95 + 0.25 * q], [a - f * back, e0 - drop, 1.1 + 0.5 * q], [a - f * (back + 7), e0 - drop - 1, 1.6 + 0.9 * q]], { W: 1.02 + 0.3 * q, T: 0.42, seg: 8, sides: 6, full: 0.34, tip: 1.7, root: 0.4, base: 0.5, end: 0.88, tone: j(0.07), groove: 0.26 }); } }
  // a tuft that stands off behind each ear, and the three hairs he still combs
  for (const s of SIDES) { const o = sg(s); for (const [i, [z, l, y]] of [[2.0, 1.5, 1.2], [1.0, 2.1, 1.5], [-0.2, 1.8, 1.7], [-1.4, 1.3, 1.9]].entries()) lk(`wing ${s}${i}`, [{ p: [o * 3.7, y - 0.9, z], n: [o, -0.3, 0.5] }, { p: [o * 4.75, y - 0.2, z + 0.2], n: [o, -0.5, 0.6] }, { p: [o * (4.9 + l * 0.55), y + 0.9, z + 0.15], n: [o * 0.7, -0.5, 0.8] }, { p: [o * (4.6 + l), y + 2.1, z + 0.7], n: [o * 0.5, -0.3, 1] }], { W: 0.95, T: 0.5, seg: 9, full: 0.35, tip: 1.6, root: 0.35 }); }
  for (const [i, x] of [-0.8, 0.1, 0.9].entries()) lk(`strand ${i}`, [[x * 12 + 4, 62, 0.02], [x * 14 + 30, 78, 0.55 + 0.15 * i], [x * 10 + 130, 74, 0.5], [x * 8 + 165, 52, 0.12]].map(([a, e, l]) => T.scalpAt(a, e, l)).map((q) => ({ p: mul(sub(q.p, P.C), 1 / k), n: q.n })), { W: 0.17, T: 0.7, seg: 10, sides: 4, root: 1 });
}
const R1 = (i) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;

// ---- the lamplighter's pole on its two straps, and the lantern on its hook (joint `lamp`) ----------------------------------------------------------
function pole(S, T) {
  const sk = only('chest'); const [a, b] = POLE; const at = (t) => lerp3(a, b, t); const d = unit(sub(b, a));
  T.tube('pole', [at(0), at(0.5), at(1)], { r: 0.42, seg: 6, sides: 8, up: [0, 1, 0], m: 'wood', s: 0.6, skin: sk });
  for (const [t, m] of [[0.015, 'brass'], [0.97, 'brass'], [0.4, 'leather'], [0.44, 'leather']]) T.cuff(`pole band ${t}`, at(t), d, 0.46, { w: 0.42, t: 0.16, m, s: 0.62, n: 12, sides: 5, skin: sk });
  const [hx, hy, hz] = HOOK; const top = at(1);
  T.tube('hook', [top, add(top, mul(d, 1.5)), [top[0] - 1.0, mix(top[1], hy, 0.35), hz + 1.9], [mix(top[0], hx, 0.8), mix(top[1], hy, 0.75), hz + 1.7], [hx, hy, hz + 0.75], [hx + 0.1, hy, hz - 0.15], [hx + 0.75, hy + 0.2, hz + 0.1]], { r: (t) => 0.27 - 0.1 * t, seg: 22, sides: 6, m: 'brass', s: 0.56, skin: sk, ao: 0.2 });
  // the strap that carries it: over his left shoulder, under the right arm
  const over = T.garment('over', { build: false, lo: [-7, -6.6, 11], hi: [7, 7, 28], h: 0.28, add: [[bell([[11, 5.9, 4.95, 0.2], [16, 5.7, 4.9, 0.1], [19, 5.5, 4.75, 0.25], [21.6, 5.2, 4.35, 0.6], [23.8, 4.75, 3.75, 0.8], [25.4, 3.9, 3.1, 0.65], [27, 2.7, 2.3, 0.4]]), 0]] });
  T.strap('strap', over, [[3.0, 0.5, 26.2], [3.0, 2.8, 25], [0.6, 5, 22.5], [-2.0, 5.2, 19.6], [-4.8, 3.2, 16.8]], { w: 0.46, t: 0.14, off: 0.14, m: 'leather', s: 0.56, seg: 18, skin: T.near(['chest']) });
  T.strap('strap front', over, [[3.0, 0.5, 26.2], [2.9, -2.4, 24.6], [1.2, -4.2, 21.8], [-1.8, -4.8, 19.4], [-4.2, -3.2, 17.4], [-5.5, 0.4, 16.6], [-4.8, 3.2, 16.8]], { w: 0.46, t: 0.14, off: 0.16, m: 'leather', s: 0.56, seg: 28, dense: 20, skin: T.near(['root', 'chest']) });
  T.ball('strap buckle', onto(over, [0, -9, 20.6], [0, 1, 0], 0.36), 0.55, { m: 'brass', flat: 0.4, seg: 6, rings: 3, skin: T.near(['chest']) });
  const lk = only('lamp'); const Z = (z) => add(HOOK, [0, 0, z * 1.18]);
  const turnd = (n, z0, z1, w, m, s, o = {}) => S.sweep(`lantern ${n}`, { pts: [Z(z0), Z((z0 + z1) / 2), Z(z1)], seg: o.seg ?? 4, sides: 10, up: [0, -1, 0], ao: 0.2, skin: lk, width: w, paint: ({ top, side }) => ({ m, s: s + 0.18 * top + 0.12 * side, glow: o.glow ?? 0 }) });
  T.cuff('lantern ring', Z(-0.35), [0.4, -0.9, 0], 0.5, { w: 0.13, t: 0.13, n: 12, sides: 5, m: 'brass', s: 0.6, fwd: [0, 0, 1], skin: lk });
  turnd('cap', -0.8, -1.95, (t) => mix(0.3, 1.45, Math.sqrt(t)), 'brass', 0.44, { seg: 5 }); turnd('glass', -1.9, -3.75, (t) => 1.0 + 0.2 * Math.sin(Math.PI * t), 'flame', 0.42, { glow: 0.42 }); turnd('base', -3.7, -4.45, (t) => (t < 0.3 ? 1.2 : 1.42), 'brass', 0.4);
  for (let i = 0; i < 4; i++) { const q = (i / 4) * Math.PI * 2 + 0.5; const o = [Math.cos(q) * 1.27, Math.sin(q) * 1.27, 0]; T.tube(`lantern bar ${i}`, [add(Z(-1.85), o), add(Z(-2.8), mul(o, 1.08)), add(Z(-3.8), o)], { r: 0.11, seg: 3, sides: 4, m: 'brass', s: 0.6, skin: lk }); }
}

// ---- every door in town (joint `keys`) -------------------------------------------------------------------------------------------------------------
function keys(T) {
  const sk = only('keys'); const out = unit([-0.75, -0.65, 0]); const X = unit([-0.65, 0.75, 0]); const c = add(KEYS, [-0.35, -0.35, -0.7]);
  T.cuff('key ring', c, out, 0.85, { w: 0.14, t: 0.14, m: 'steel', s: 0.7, n: 16, sides: 5, fwd: [0, 0, 1], skin: sk });
  for (const [i, [a, l, m]] of [[-38, 2.4, 'brass'], [-8, 3.1, 'steel'], [20, 2.7, 'brass'], [46, 2.2, 'steel']].entries()) {
    const r = a * DEG; const d = unit(add(mul(X, Math.sin(r) * 0.6), [0, 0, -Math.cos(r)])); const p = add(add(c, add(mul(X, Math.sin(r) * 0.85), [0, 0, -Math.cos(r) * 0.85])), mul(out, 0.12 * (i % 2 ? 1 : -1))); const q = add(p, mul(d, 0.4)); const s2 = unit(sub(X, mul(d, dot(X, d))));
    T.cuff(`key bow ${i}`, q, out, 0.42, { w: 0.14, t: 0.13, m, s: 0.68, n: 10, sides: 4, fwd: [0, 0, 1], skin: sk });
    T.tube(`key stem ${i}`, [add(q, mul(d, 0.4)), add(q, mul(d, l))], { r: 0.13, seg: 2, sides: 5, m, s: 0.66, up: out, skin: sk, ao: 0.2 });
    for (const e of [0.12, 0.5]) T.tube(`key bit ${i}${e}`, [add(q, mul(d, l - e)), add(add(q, mul(d, l - e)), mul(s2, 0.5))], { r: 0.13, seg: 1, sides: 4, m, s: 0.7, up: out, skin: sk, ao: 0.2 });
  }
}

// ---- the ledger: no bigger than a hand, every name in town (joint `book`) ------------------------------------------------------------------------------
function ledger(S, T, E) {
  const sk = only('book'); const out = unit([0.72, -0.69, 0]); const X = unit([0.69, 0.72, 0]); const up = [0, 0, 1]; const c = add(BOOK, add(mul(out, 0.75), [0, 0, -2.6])); const B = [X, up, out];
  const box = (n, r, at, m, s, q = 0.1) => T.garment(n, { lo: at.map((v) => v - 2.2), hi: at.map((v) => v + 2.2), h: 0.16, tris: 90, skin: sk, ao: 0.3, add: [[rbox(r, at, q, B), 0]], paint: (p, nn, { ridge }) => ({ m, s: s + 0.25 * (ridge - 0.3) + 0.1 * nn[2] }) });
  box('ledger pages', [0.98, 1.28, 0.34], c, 'paper', 0.7); for (const o of [1, -1]) box(`ledger cover ${o}`, [1.14, 1.42, 0.13], add(c, mul(out, o * 0.42)), 'red', 0.5); box('ledger spine', [0.16, 1.42, 0.5], add(c, mul(X, -1.08)), 'red', 0.4);
  T.strap('ledger clasp', null, [add(c, add(mul(X, 1.2), mul(out, -0.4))), add(c, add(mul(X, 1.28), mul(out, 0.3))), add(c, add(mul(X, 0.5), mul(out, 0.64)))], { w: 0.24, t: 0.08, seg: 5, dense: 5, m: 'brass', s: 0.66, skin: sk });
  const tp = add(c, add(mul(X, -1.0), [0, 0, 1.35])); for (const o of [0.2, -0.2]) T.tube(`ledger string ${o}`, [add(BOOK, mul(X, o)), add(lerp3(BOOK, tp, 0.5), mul(X, o * 1.8)), tp], { r: 0.1, seg: 4, sides: 4, m: 'fleece', s: 0.6, skin: sk, ao: 0.2 });
}

// The Provisioner: a clerk of the Provision, about forty. Counts what every village has and writes it down in a fair hand; means well, sleeps
// badly, has explained the form before and will gladly explain it again.
//
// Reads as: a long dove-grey coat open over a wine-red waistcoat, cream collar and slate cravat, the assay token on its cord, small round
// brass spectacles over tired friendly eyes, a trimmed moustache, neat side-parted hair going grey, a ledger on a strap, a pen behind the ear.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, SKIN, SIDES, add, cloth, cone, ell, mix, mul, only, person, plan, rng, sg, spline, ss, sub, unit } from './_human.mjs';
import { COLOURS, bell, coat, collar, edging, lapels, ledger, sleeve, token } from './_livery.mjs';

export const P = plan({ wide: 1.08, legs: 1.1, torso: 1.06, head: 1.02, spread: 1.1 });
export const RAMPS = {
  ...BASE, ...COLOURS, skin: SKIN.fair,
  hair: [[0, '#1f100c'], [0.25, '#43261a'], [0.5, '#6f4429'], [0.75, '#9c6a40'], [1, '#d4a070']],
  grey: [[0, '#4a352a'], [0.25, '#7e6550'], [0.5, '#aa8f74'], [0.75, '#cdb290'], [1, '#ecd2ac']],
  mid: [[0, '#34231d'], [0.25, '#634b3c'], [0.5, '#93735a'], [0.75, '#bf9c79'], [1, '#e9cba4']],
  iris: [[0, '#1c1208'], [0.35, '#5c3a18'], [0.7, '#a87638'], [1, '#ecc684']],
  inkblue: [[0, '#0c1236'], [0.5, '#1c2a6a'], [1, '#4a5cae']],
  shoe: [[0, '#22100c'], [0.35, '#4c2216'], [0.65, '#7e3c22'], [0.85, '#b8683c'], [1, '#f4c08c']],
  feather: [[0, '#8a6a50'], [0.5, '#f0d6b0'], [1, '#fffaf0']],
};

export function make({ ramps = {} } = {}) {
  const RR = { ...RAMPS, ...ramps };
  const S = sculpture(RR); const T = person(S, P, RR); const { J, h, k } = P; const R = rng(7); const j = (a) => (R() * 2 - 1) * a;
  const H = P.hipZ; const Sh = P.shZ; const N = P.neckZ; const head = only('head'); const chest = only('chest');
  const loc = (p) => mul(sub(p, P.C), 1 / k);

  // ---- face: long, a little tired, courteous
  T.head({ jaw: 0.95, chin: 1.08, cheek: 0.84, nose: 1.16, noseW: 1.12, blush: 0.5, long: 0.16, brow: 0.12, tris: 2000 });
  for (const s of SIDES) { const o = sg(s);
    T.eye(s, { w: 0.98, h: 1.1, x: 1.8, z: -0.55, lid: 0.16, tilt: 0.02, lash: 0.2, wing: 0.1, irisR: [0.72, 0.9], shut: true, low: 0.4 });
    T.brow(s, { z: 1.56 + (s === 'R' ? 0.1 : 0), from: 0.8, to: 2.95, w: 0.25, arch: 0.26, tilt: -0.1, tone: 0.32 });
    T.strip(`bag ${s}`, { joint: 'head', lift: 0.03 * k, m: 'skin', s: 0.5, n: 6, edge: (t) => { const x = mix(1.1, 2.3, t); const z = -1.86 - 0.12 * Math.sin(Math.PI * t); const w = 0.05 * Math.sin(Math.PI * t) + 0.004; return [[o * x, z - w], [o * x, z + w]]; } });
    T.strip(`fold ${s}`, { joint: 'head', lift: 0.03 * k, m: 'skin', s: 0.44, n: 6, edge: (t) => { const x = mix(1.2, 1.72, t); const z = mix(-2.0, -3.0, t); const w = 0.06 * Math.sin(Math.PI * mix(0.1, 1, t)) + 0.004; return [[o * (x - w), z], [o * (x + w), z]]; } });
  }
  T.mouth({ w: 0.8, z: -3.08, curve: 0.26, skew: 0.04, th: 0.09 });
  // the moustache: two trimmed wings, each of three combed locks
  const F = (x, z, l) => { const q = T.faceAt(x, z, l); return { p: loc(q.p), n: q.n }; };
  for (const o of [1, -1]) for (const [i, [z0, x1, z1, W]] of [[-2.2, 1.62, -2.72, 0.4], [-2.42, 1.3, -2.82, 0.34], [-2.06, 1.36, -2.46, 0.3]].entries())
    T.lock(`tash ${o}${i}`, { path: [F(o * 0.04, z0, 0.1), F(o * x1 * 0.5, mix(z0, z1, 0.35) + 0.05, 0.24), F(o * x1, z1, 0.12)], W, T: 0.6, seg: 6, sides: 5, root: 0.75, full: 0.35, tip: 2.2, base: 0.44, end: 0.6, shine: 0.16, ring: 0.45, tone: i === 1 ? -0.06 : 0.04, ao: 0.2 });
  // the spectacles: thin round rims standing clear of the eyes
  { const c = {}; for (const s of SIDES) { const o = sg(s); const q = T.faceAt(o * 1.84, -0.62, 0); c[s] = add(q.p, [0, -0.62, 0.02]); const out = unit([o * 0.2, -1, 0.02]);
    T.cuff(`rim ${s}`, c[s], out, 1.32 * k, { w: 0.09, t: 0.1, m: 'brass', s: 0.6, n: 22, sides: 5, fwd: [0, 0, 1], skin: head, ao: 0.05 });
    T.tube(`temple ${s}`, [add(c[s], [o * 1.3 * k, 0.26, 0.25]), h([o * 3.95, -2.4, -0.2]), h([o * 4.35, -0.6, 0.1])], { r: 0.09, seg: 6, sides: 4, m: 'brass', s: 0.55, skin: head, ao: 0.1 }); }
    T.tube('bridge', [add(c.L, [-1.24 * k, -0.16, 0.35]), [0, c.L[1] - 0.42, c.L[2] + 0.62], add(c.R, [1.24 * k, -0.16, 0.35])], { r: 0.1, seg: 6, sides: 4, m: 'brass', s: 0.62, skin: head, ao: 0.05 }); }

  // ---- hair: parted on their left, combed over, silver at the temples
  T.scalp({ th: 0.3, front: 3.35, temple: 0.6, nape: -3.0, s: 0.4, tris: 420, paint: (p, n) => { const q = loc(p); const g = Math.abs(q[0]) > 3.0 && q[2] < 1.3 && q[1] < 2.6; return { m: g ? 'mid' : 'hair', s: 0.42 + 0.12 * n[2] }; } });
  const at = (x, y, z, l) => [Math.atan2(x, -y) * 180 / Math.PI, Math.atan2(z, Math.hypot(x, y)) * 180 / Math.PI, l];
  const pt = (...a) => { const q = T.scalpAt(...at(...a)); return { p: loc(q.p), n: q.n }; };
  const L = (n, path, o = {}) => T.lock(`hair ${n}`, { path, tone: j(0.04), base: 0.4, end: 0.6, shine: 0.26, tip: 2.0, root: 0.8, ...o });
  for (let i = 0; i < 4; i++) { const a = -(98 + i * 27); for (const o of [1, -1]) L(`nape${i}${o}`, [[o * a, 12, 0.2], [o * a, -10, 0.45], [o * a, -30, 0.45], [o * (a - 3), -43, 0.2]], { W: 1.15, tone: -0.05 + j(0.03) }); }
  for (let i = 0; i < 9; i++) { const a = 98 + i * 20.5; L(`back${i}`, [[a * 0.6 + 72, 72, 0.4], [a, 44, 0.72], [a + 2, 16, 0.78], [a + 5 + j(4), -14 + j(5), 0.6]], { W: 1.12, seg: 11, tip: 2.8 }); }
  for (const o of [1, -1]) for (let i = 0; i < 4; i++) { const a = 58 + i * 13; L(`temple${o}${i}`, [[o * (a - 4), 34, 0.3], [o * a, 14, 0.62], [o * (a + 6), -4, 0.6], [o * (a + 13), -17 + i * -3, 0.34]], { W: 0.66, m: (t) => (i > 2 ? 'hair' : t < 0.24 ? 'hair' : t < 0.42 ? 'mid' : 'grey'), base: 0.46, end: 0.66, seg: 13, tone: j(0.05) }); }
  // over the top, from the parting to the far side; the front one lifts in a small wave above the brow
  for (let i = 0; i < 6; i++) { const y = 1.9 - i * 0.95; const f = ss(2.5, 5, i);
    L(`over${i}`, [pt(2.05, y, 3.9, 0.12), pt(0.9, y - 0.35 * f, 4.5, 0.75 + 0.42 * f), pt(-1.4, y - 0.5 * f, 4.1, 0.95 + 0.42 * f), pt(-3.3, y - 0.1, 2.6, 0.9 + 0.1 * f), pt(-4.1, y + 0.9, 0.9, 0.55)], { W: 1.12, seg: 14, full: 0.45, tone: 0.03 + j(0.03), ring: 0.4 }); }
  for (let i = 0; i < 4; i++) { const y = 1.5 - i * 1.3; L(`short${i}`, [pt(2.1, y, 3.9, 0.12), pt(3.1, y, 2.9, 0.6), pt(3.95, y + 0.4, 1.5, 0.62), pt(4.2, y + 1.0, 0.3, 0.4)], { W: 0.98, seg: 9 }); }
  L('stray', [pt(1.7, -3.2, 3.4, 0.3), pt(0.8, -3.8, 2.9, 1.0), pt(-0.6, -4.0, 2.3, 1.0), pt(-1.6, -3.9, 2.2, 0.7)], { W: 0.34, T: 0.6, seg: 9, tone: 0.08 });
  L('quiff', [pt(2.0, -2.9, 3.5, 0.1), pt(1.3, -3.4, 3.4, 1.15), pt(-0.4, -3.7, 3.1, 1.75), pt(-2.3, -3.3, 2.5, 1.35), pt(-3.7, -2.3, 1.3, 0.8), pt(-4.2, -1.3, 0.4, 0.9)], { W: 0.98, seg: 14, full: 0.45, tone: 0.06, ring: 0.42 });
  // a pen behind the left ear: a cream feather, a brass nib
  { const a = h([4.5, -3.0, 0.75]); const b = h([4.75, 0.6, 0.95]); const c = h([5.3, 4.4, 2.9]); T.tube('pen', [a, b, c], { r: 0.1, seg: 8, sides: 5, m: 'feather', s: 0.5, skin: head }); T.tube('nib', [add(a, [0.02, -0.7, -0.05]), a], { r: (t) => mix(0.03, 0.17, t), seg: 2, sides: 5, m: 'brass', s: 0.6, skin: head });
    S.sweep('feather', { pts: [spline([a, b, c], 0.5), spline([a, b, c], 0.75), add(c, [0.2, 0.9, 0.6])], seg: 9, sides: 6, up: [1, 0, 0.1], round: 0.2, ao: 0.2, whole: true, skin: head, width: (t) => 0.75 * Math.sin(Math.PI * mix(0.05, 0.97, t)) ** 0.7 + 0.02, thick: 0.08, paint: ({ t, side }) => ({ m: 'feather', s: 0.72 - 0.25 * (Math.abs(side) < 0.2 ? 1 : 0) + 0.08 * Math.sin(t * 26) }) }); }

  // ---- shirt, cravat, waistcoat
  T.garment('shirt', { lo: [-4, -3, Sh - 5], hi: [4, 3, N + 1.6], h: 0.2, tris: 300, skin: T.near(['chest', 'neck']), m: 'cream', ao: 0.15, paint: cloth('cream', { s: 0.86, cav: 0.4 }), add: [[bell([[Sh - 4.6, 2.7, 1.75, 0], [Sh - 0.6, 2.6, 1.6, 0.2], [N, 1.55, 1.45, 0.35], [N + 1.2, 1.42, 1.35, 0.35]]), 0]] });
  T.cuff('neckcloth', [0, 0.34, N + 0.35], [0, 0.06, 1], [1.5, 1.46], { w: 0.62, t: 0.28, m: 'slate', s: 0.56, n: 16, sides: 6, skin: only('neck') });
  for (const o of [1, -1]) S.sweep(`shirt point ${o}`, { pts: [[o * 1.75, 0.2, N + 0.75], [o * 1.35, -1.2, N + 0.7], [o * 0.95, -2.0, N - 0.25]], seg: 6, sides: 6, up: () => unit([o * 0.55, -1, 0.15]), round: 0.4, ao: 0.25, skin: T.near(['chest', 'neck']), width: (t) => 0.62 * (1 - 0.7 * ss(0.55, 1, t)), thick: 0.13, paint: ({ top }) => ({ m: 'cream', s: 0.72 + 0.1 * top }) });
  T.garment('cravat', { lo: [-1.8, -4, Sh - 4], hi: [1.8, -0.4, N + 0.6], h: 0.16, tris: 260, skin: chest, m: 'slate', add: [[ell([0.85, 0.5, 0.5], [0, -1.75, N - 0.2]), 0], [ell([1.25, 0.5, 1.0], [0, -1.95, N - 1.35]), 0.25], [ell([0.8, 0.42, 1.0], [0, -2.0, N - 2.2]), 0.4]], folds: (x, y, z) => 0.09 * Math.sin(x * 6.5 + (z - N) * 0.8) * ss(N - 0.5, N - 1.2, z), paint: cloth('slate', { s: 0.68 }) });
  T.ball('cravat pin', [0, -2.42, N - 1.2], 0.24, { m: 'brass', seg: 7, rings: 4, skin: chest });
  const trunk = T.near(['root', 'chest']);
  const vest = T.garment('waistcoat', { lo: [-4, -3.4, H - 2.8], hi: [4, 3.2, N], h: 0.2, tris: 700, m: 'wine', skin: trunk, add: [[bell([[H - 2.4, 3.05, 2.25, 0.05], [H + 2.6, 2.72, 1.98, 0], [H + 6.4, 3.12, 2.18, 0], [Sh - 0.4, 2.9, 1.85, 0.2], [N - 0.3, 2.0, 1.6, 0.3]]), 0]],
    folds: (x, y, z) => 0.05 * Math.sin(z * 2.6 + Math.abs(x) * 2), cut: (x, y, z) => Math.max(H - 2.3 + 0.75 * Math.abs(Math.abs(x) - 0.75) - z, y < 0.3 ? 0.48 * (z - (H + 6.1)) - Math.abs(x) : -9), paint: cloth('wine', { s: 0.6 }) });
  T.line('vest closing', vest, [[0.16, -4, H + 6.0], [0.16, -4, H + 2], [0.16, -4, H - 1.4]].map((p) => [p[0], -2.4, p[2]]), { m: 'wine', s: 0.2, w: 0.07, skin: trunk });
  const vf = (x, z, off) => { let y = -4; while (vest.at(x, y, z) > off && y < 0) y += 0.04; return [x, y, z]; };
  for (let i = 0; i < 4; i++) T.ball(`vest button ${i}`, vf(-0.12, H + 5.2 - i * 1.75, 0.08), 0.27, { m: 'brass', flat: 0.6, seg: 7, rings: 3, skin: trunk });
  for (const o of [1, -1]) T.strap(`vest edge ${o}`, vest, [[o * 1.5, -2, Sh - 1.0], [o * 0.85, -2.4, H + 7.8], [o * 0.12, -2.4, H + 6.15]], { w: 0.2, t: 0.1, off: 0.03, m: 'wine', s: 0.8, seg: 8, skin: trunk });
  for (const o of [1, -1]) T.strap(`vest pocket ${o}`, vest, [[o * 1.0, -2.4, H + 1.0], [o * 1.7, -2.2, H + 1.05], [o * 2.4, -1.9, H + 1.2]], { w: 0.2, t: 0.1, off: 0.04, m: 'wine', s: 0.42, seg: 6, skin: trunk });

  // ---- the coat, its lapels, collar, pockets and buttons
  const HEM = 7.7; const waist = H + 2.9;
  const gap = (z) => (z > waist ? 0.95 + 1.2 * ss(waist, Sh - 1, z) : 0.95 + 1.9 * ss(waist, HEM, z) ** 1.2);
  const C = coat(T, P, { gap, hem: (a) => HEM + 0.35 * Math.cos(a) + 0.12 * Math.sin(a * 3), vent: H - 4.5, folds: 0.34, tris: 1900,
    keys: [[HEM - 1, 6.1, 4.9, 0.55], [HEM + 3, 5.45, 4.4, 0.42], [H - 3, 4.5, 3.55, 0.2], [H, 3.75, 2.9, 0.15], [waist, 3.3, 2.52, 0.05], [H + 6.6, 3.75, 2.72, 0.05], [Sh - 0.5, 3.5, 2.3, 0.25], [Sh + 0.6, 2.75, 2.1, 0.3], [N - 0.1, 2.2, 1.95, 0.35], [N + 1.2, 1.9, 1.8, 0.35]] });
  edging(T, C, { z0: HEM + 0.55, z1: waist + 0.4, m: 'wine', s: 0.6, w: 0.22 });
  lapels(T, C, { z0: waist + 0.2, z1: Sh - 1.0, w: 1.02, s: 0.84 }); lapels(T, C, { name: 'lapel edge', z0: waist + 0.1, z1: Sh - 0.95, w: 1.2, off: 0.05, m: 'wine', s: 0.58, seg: 12 });
  collar(T, P, { m: 'wine', inner: 'wine', up: 1.75, front: 0.1, open: 1.55, s: 0.6 });
  T.ring('hem', C.f, { z: (a) => HEM + 0.75 + 0.35 * Math.cos(a / 57.3), from: 33, to: 170, n: 20, w: 0.3, t: 0.12, m: 'wine', s: 0.56, skin: C.W }); T.ring('hem R', C.f, { z: (a) => HEM + 0.75 + 0.35 * Math.cos(a / 57.3), from: 190, to: 327, n: 20, w: 0.3, t: 0.12, m: 'wine', s: 0.56, skin: C.W });
  for (const o of [1, -1]) { const bx = o > 0 ? [1.6, 6] : [-6, -1.6];
    T.panel(`pocket flap ${o}`, C.f, { lo: [bx[0], -5, H - 4], hi: [bx[1], 0.6, H], h: 0.19, th: 0.3, tris: 130, m: 'coat', skin: C.W, paint: cloth('coat', { s: 0.82 }), cut: (x, y, z) => Math.max(Math.abs(o * x - 3.35) - 1.1, Math.abs(z - (H - 1.7) - 0.12 * (o * x - 3.3)) - 0.6, y + 0.2) });
    T.ball(`pocket button ${o}`, C.front(o * 3.1, H - 1.8, 0.36), 0.28, { m: 'brass', flat: 0.6, out: [o * 0.5, -1, 0], seg: 7, rings: 3, skin: C.W });
    for (const [i, z] of [waist + 0.6, waist - 1.5].entries()) T.ball(`coat button ${o}${i}`, C.front(o * (gap(z) + 0.75), z, 0.12), 0.36, { m: 'brass', flat: 0.6, seg: 8, rings: 4, skin: C.W });
    T.ball(`back button ${o}`, add([o * 1.15, 0, waist - 0.4], [0, 2.62, 0]), 0.36, { m: 'brass', flat: 0.6, out: [0, 1, 0], seg: 8, rings: 4, skin: only('root') }); }
  T.strap('half belt', C.f, [[-1.9, 2.4, waist - 0.35], [0, 3, waist - 0.5], [1.9, 2.4, waist - 0.35]], { w: 0.5, t: 0.15, off: 0.08, m: 'wine', s: 0.6, seg: 10, skin: only('root') });

  // ---- arms
  for (const s of SIDES) {
    const { end, d } = sleeve(T, P, s, { r: [1.42, 1.32, 1.28], stop: -0.75 }); const fw = only(`fore${s}`);
    T.cuff(`cuff ${s}`, add(end, mul(d, -0.75)), d, 1.42, { w: 0.95, t: 0.24, m: 'wine', s: 0.58, n: 18, sides: 7, round: 0.4, skin: fw });
    T.cuff(`cuff pipe ${s}`, add(end, mul(d, -1.75)), d, 1.5, { w: 0.17, t: 0.2, m: 'cream', s: 0.7, n: 16, sides: 5, skin: fw });
    T.cuff(`shirt cuff ${s}`, add(end, mul(d, 0.3)), d, 0.98, { w: 0.48, t: 0.2, m: 'cream', s: 0.76, n: 14, sides: 6, round: 0.4, skin: fw });
    T.ball(`cuff button ${s}`, add(add(end, mul(d, -0.75)), [sg(s) * 1.6, 0.1, 0.15]), 0.28, { m: 'brass', out: [sg(s), 0, 0.2], flat: 0.6, seg: 7, rings: 3, skin: fw });
    T.hand(s, { size: 1.08, curl: s === 'L' ? [0.3, 0.34, 0.38, 0.42] : [0.36, 0.42, 0.48, 0.52], paint: (p, n, { cav, ridge }) => (s === 'R' && p[0] > 0.3 && p[0] < 0.9 && p[2] > 2.9 && p[2] < 3.6 ? { m: 'inkblue', s: 0.5 } : { m: 'skin', s: 0.78 - 0.75 * cav + 0.2 * (ridge - 0.3) }) });
    // ink on the cream cuff of the writing hand
    if (s === 'R') for (const [i, [a, z, r]] of [[-0.3, 0.35, 0.3], [0.3, 0.05, 0.17], [-0.75, 0.0, 0.14], [0.05, 0.62, 0.12]].entries()) { const e = add(end, mul(d, z)); const q = unit([-0.55 + a * 0.7, -0.9, 0]); T.ball(`ink ${i}`, add(e, mul(q, 1.14)), r, { m: 'inkblue', s: 0.35, out: q, flat: 0.25, seg: 7, rings: 3, skin: fw, ao: 0 }); }
  }

  // ---- trousers and polished shoes
  T.garment('trousers', { lo: [-5, -3, 1.9], hi: [5, 3, H + 2], h: 0.22, tris: 900, m: 'slate', ao: 0.45, add: [[ell([2.75, 1.95, 1.6], [0, 0.1, H - 0.6]), 0], ...SIDES.map((s) => [cone(add(J.hip[s], [0, 0, -0.9]), J.knee[s], 1.56, 1.38), 0.4]), ...SIDES.map((s) => [cone(J.knee[s], add(J.ankle[s], [0, 0, 0.1]), 1.38, 1.42), 0.5])],
    folds: (x, y, z) => 0.1 * ss(6.5, 3, z) * Math.sin(z * 3.4 + y) + 0.07 * Math.sin(z * 1.5 + Math.abs(x) * 2 + y), cut: (x, y, z) => 2.55 + 0.12 * y - z, paint: cloth('slate', { s: 0.5 }) });
  for (const s of SIDES) { T.boot(s, { top: 3.2, r: 1.15, r0: 1.1, len: 1.08, wide: 0.98, toe: 0.98, tris: 460, m: 'shoe', heel: 0.22, paint: (p, n, { cav }) => ({ m: 'shoe', s: (p[1] < -2.4 ? 0.5 : 0.42) - 0.5 * cav + 0.2 * Math.max(0, n[2]) + 0.4 * ss(0.86, 0.97, n[2] * 0.75 - n[1] * 0.5 + 0.2 * n[0]) }) });
    T.cuff(`turnup ${s}`, add(J.ankle[s], [0, 0.0, 0.75]), [0, 0, 1], 1.5, { w: 0.42, t: 0.16, m: 'slate', s: 0.66, n: 16, sides: 6, skin: only(`shin${s}`) }); }

  // ---- the token on its cord, the ledger at the hip
  { const tz = H + 5.1; const at2 = [0.0, -3.35, tz]; for (const o of [1, -1]) T.tube(`cord ${o}`, [[o * 1.65, -0.8, N + 0.1], [o * 1.55, -2.35, Sh - 1.3], [o * 0.95, -3.0, tz + 3.0], [o * 0.08, -3.32, tz + 1.25]], { r: 0.12, seg: 12, sides: 5, m: 'wine', s: 0.78, up: [0, -1, 0], skin: chest }); token(T, 'token', at2, 1.08, { out: [0, -1, 0.12], skin: chest }); }
  const bag = only('case'); const B = [unit([0.96, -0.12, 0.06]), unit([0.12, 0.99, 0]), unit([-0.06, 0, 1])]; const bagAt = [5.25, 0.7, H - 3.2];
  ledger(T, bagAt, B, { skin: bag, size: [0.72, 2.15, 1.75] });
  // the strap hangs from the shoulder on the same side, so that the waistcoat stays clear
  const sw = (p) => { const t = ss(H + 1.4, H - 1.0, p[2]) * ss(2.0, 3.6, p[0]); const w = trunk(p); const all = w.reduce((a, x) => a + x[1], 0); return [...w.map(([n, x]) => [n, (x / all) * (1 - t)]), ['case', t]]; };
  const over = T.garment('over', { build: false, lo: [-6.5, -4.8, H - 3], hi: [6.5, 5, N + 0.5], h: 0.24, add: [[bell([[H - 3, 4.3, 3.35, 0.25], [H, 3.8, 2.95, 0.15], [waist, 3.4, 2.6, 0.05], [H + 6.6, 3.85, 2.85, 0.05], [Sh - 0.5, 3.6, 2.4, 0.25], [N + 0.4, 2.2, 2, 0.35]]), 0], [cone([-J.shoulder.L[0] + 0.7, 0.35, Sh - 0.45], [J.shoulder.L[0] - 0.7, 0.35, Sh - 0.45], 1.42), 1.3]] });
  T.strap('strap front', over, [[2.75, -0.2, Sh + 1.0], [2.95, -2.0, Sh - 1.8], [3.0, -2.8, H + 5.4], [3.4, -2.2, H + 2.6], [4.0, -1.4, H + 0.4], [4.9, -0.5, H - 1.1]], { w: 0.4, t: 0.13, off: 0.24, s: 0.62, skin: sw, seg: 20 });
  T.strap('strap back', over, [[2.75, -0.2, Sh + 1.0], [2.9, 1.8, Sh - 0.8], [2.9, 2.9, H + 6.2], [3.2, 2.7, H + 3.2], [4.0, 2.2, H + 0.6], [4.9, 1.6, H - 1.1]], { w: 0.4, t: 0.13, off: 0.2, s: 0.62, skin: sw, seg: 20 });
  return S.finish({ aoGain: 0.45, lift: 0.1, cull: 0.004 });
}
export const build = () => make();

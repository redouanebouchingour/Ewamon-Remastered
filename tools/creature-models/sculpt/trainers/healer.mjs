// The Healer: runs the Provision's sickroom in a village that had none. About thirty, quick, kind and hard to shock; has set wings, horns and
// one very embarrassed clerk's thumb this week.
//
// Reads as: a cloud of short dark curls behind a cream headband with a knot, an open smile, a belted cream coat with a dove-grey yoke and
// rose-red trim, a teal dress showing under it, sleeves rolled up, glass vials and rolled bandages at the belt, a big round bag with a leaf and a drop.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, SKIN, SIDES, across, add, cloth, cone, cross, ell, mix, mul, only, onto, person, plan, rng, sg, spline, ss, sub, unit } from './_human.mjs';
import { COLOURS, bell, coat, collar, edging, sleeve, token } from './_livery.mjs';

export const P = plan({ head: 1.06, wide: 0.96, hips: 1.04, legs: 1.0, torso: 0.99, limb: 0.94, spread: 1.12 });
export const RAMPS = {
  ...BASE, ...COLOURS, skin: SKIN.brown,
  hair: [[0, '#160a0c'], [0.25, '#2e1614'], [0.5, '#50291f'], [0.75, '#844a30'], [1, '#c8855a']],
  iris: [[0, '#4a2006'], [0.35, '#a85c10'], [0.7, '#eca030'], [1, '#ffe08c']],
  lip: [[0, '#4a1218'], [0.5, '#96363c'], [1, '#d0686a']],
  white: [[0, '#7c5038'], [0.26, '#be8c6a'], [0.52, '#f0c8a2'], [0.78, '#ffe2bc'], [1, '#fff0d8']],
  teal: [[0, '#062a30'], [0.3, '#0c5258'], [0.55, '#148482'], [0.8, '#36b4a4'], [1, '#90e6cc']],
  deep: [[0, '#0a1c26'], [0.35, '#143a44'], [0.65, '#22595e'], [1, '#4c908c']],
  rose: [[0, '#5a0c1e'], [0.28, '#9c1c34'], [0.55, '#d83a4e'], [0.8, '#f46a6c'], [1, '#ffb0a0']],
  leaf: [[0, '#0c4a3c'], [0.5, '#1c9478'], [1, '#7ce0b4']],
  amber: [[0, '#7a2c08'], [0.5, '#ea8a1c'], [1, '#ffd890']],
  cork: [[0, '#5a3220'], [0.5, '#b0764a'], [1, '#e6b682']],
};
/** Where the bag hangs from the strap. */
export const BAG = [-3.2, 3.0, P.hipZ + 1.4];

export function make({ ramps = {} } = {}) {
  const RR = { ...RAMPS, ...ramps };
  const S = sculpture(RR); const T = person(S, P, RR); const { J, h, k } = P; const R = rng(19); const j = (a) => (R() * 2 - 1) * a;
  const H = P.hipZ; const Sh = P.shZ; const N = P.neckZ; const head = only('head'); const chest = only('chest'); const hip = only('root'); const trunk = T.near(['root', 'chest']);
  const loc = (p) => mul(sub(p, P.C), 1 / k);

  // ---- face: wide awake, pleased to see you
  T.head({ jaw: 0.92, chin: 0.92, cheek: 1.08, nose: 0.95, noseW: 1.14, blush: 0.6, tris: 1800 });
  for (const s of SIDES) { T.eye(s, { w: 1.12, h: 1.3, lid: 0.05, tilt: 0.12, lash: 0.27, wing: 0.34, irisR: [0.82, 1.06], shut: true }); T.brow(s, { m: 'hair', z: 1.8, tilt: -0.06, arch: 0.32, w: 0.2, tone: 0.3, from: 0.85, to: 2.95 }); }
  T.mouth({ kind: 'grin', w: 0.98, z: -2.5, curve: 0.3, open: 0.62, th: 0.09 });
  for (const [i, [x, z, r]] of [[2.55, -1.75, 0.12], [1.35, -1.85, 0.085], [1.8, -2.1, 0.085], [-1.35, -1.85, 0.085], [-1.8, -2.1, 0.085], [-2.2, -1.85, 0.08]].entries()) T.fan(`mark ${i}`, { cx: x, cz: z, n: 7, rings: 1, R: 0.4, lift: 0.035, joint: 'head', inside: (a, b) => Math.hypot(a - x, b - z) < r, paint: () => ({ m: 'skin', s: i ? 0.38 : 0.12 }) });

  // ---- hair: a dark cap and a cloud of loose curls over it, a cream band across, its knot on their left
  T.scalp({ th: 0.55, front: 2.7, temple: 0.4, nape: -3.6, s: 0.28, tris: 420, paint: (p, n) => ({ m: 'hair', s: 0.3 + 0.1 * n[2] }) });
  const V = unit([0, -0.42, 0.9]); const bandD = (a) => add(mul([1, 0, 0], Math.cos(a)), mul(V, Math.sin(a))); const bandN = unit(cross(V, [1, 0, 0]));   // bandN points backwards
  const ang = (d) => [Math.atan2(d[0], -d[1]) * 180 / Math.PI, Math.asin(Math.max(-1, Math.min(1, d[2] / Math.hypot(...d)))) * 180 / Math.PI];
  /** One curl: a flat ribbon wound a turn and a bit, standing on the scalp at `d`; `spin` which way it is rolled. */
  const curl = (n, d, { r = 1.15, lift = 0.35, spin = 0, turns = 1.2, w = 0.5, tone = 0, dir = 1 }) => {
    const q = T.scalpAt(...ang(d), lift); const t0 = across([0, 0, -1], q.n); const b0 = cross(q.n, t0); const c = Math.cos(spin); const s = Math.sin(spin); const t = add(mul(t0, c), mul(b0, s)); const b = cross(q.n, t);
    const at = (u) => { const a = dir * (u * turns * Math.PI * 2 - 1.9); const rr = r * mix(1, 0.34, u ** 0.85); return add(add(q.p, mul(q.n, r * 0.42 + 0.3 * u)), add(mul(t, Math.cos(a) * rr), add(mul(b, Math.sin(a) * rr * 0.82), mul(q.n, 0.3 * Math.sin(a))))); };
    S.sweep(`curl ${n}`, { pts: Array.from({ length: 11 }, (_, i) => at(i / 10)), seg: 9, sides: 6, up: () => q.n, round: 0.95, ao: 0.5, caps: false, skin: head, width: (u) => w * (0.55 + 0.6 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.2))) * (u > 0.85 ? 1 - 3 * (u - 0.85) : 1), thick: (u) => w * 0.95 * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, u + 0.15))), paint: ({ t: u, top }) => ({ m: 'hair', s: 0.4 + 0.2 * top + 0.22 * Math.exp(-(((u - 0.3) / 0.12) ** 2)) * Math.max(0, top) + 0.06 * u + tone }) });
  };
  { const lo = h([-6.2, -5, -5]); const hi = h([6.2, 7, 7]); T.garment('hair mass', { lo, hi, h: 0.26, tris: 420, m: 'hair', skin: head, ao: 0.4, add: [[T.he([5.0, 5.0, 5.05], [0, 0.95, 0.85]), 0], [T.he([4.2, 2.6, 2.6], [0, 2.4, -2.0]), 1.5]], cut: (x, y, z) => { const q = loc([x, y, z]); return Math.max((0.55 - (q[0] * bandN[0] + (q[1] - 0.55) * bandN[1] + (q[2] - 0.75) * bandN[2])) * k, (-3.9 - q[2]) * k, q[1] < 1 ? (-1.2 - q[2] + 2.4 * (q[1] - 1) * 0) * k * ss(1, 0, q[1]) - 9 * (1 - ss(1, 0, q[1])) : -9); }, paint: (p, n2) => ({ m: 'hair', s: 0.3 + 0.08 * n2[2] }) }); }
  // behind the band: spread evenly over the back of the head, down to the jaw
  let n = 0; const G = 62; for (let i = 0; i < G; i++) { const z = 1 - (i + 0.5) * 2 / G; const a = i * 2.39996; const q = Math.sqrt(1 - z * z); const d = [q * Math.cos(a), q * Math.sin(a), z]; const back = d[0] * bandN[0] + d[1] * bandN[1] + d[2] * bandN[2];
    if (back < 0.3 || z < -0.62 || (z < -0.3 && d[1] < 0.25)) continue; n += 1; curl(`b${n}`, unit(add(d, [j(0.05), j(0.05), j(0.05)])), { r: 1.48 + j(0.18), spin: j(3.1), lift: 0.62, w: 0.64, tone: j(0.05), dir: R() > 0.5 ? 1 : -1 }); }
  for (const o of [1, -1]) for (const [i, [x, y, z, r]] of [[0.96, 0.12, 0.1, 1.15], [0.98, 0.16, -0.28, 1.1], [0.9, 0.42, -0.5, 1.05]].entries()) curl(`s${o}${i}`, [o * x, y, z], { r, spin: o * (0.4 + i), lift: 0.3, w: 0.5, dir: o, tone: 0.02 });
  // in front of it: a few that got away, over the brow and at the temples
  for (const [i, [x, y, z, r, sp]] of [[-0.62, -0.72, 0.5, 0.98, 0.4], [-0.3, -0.8, 0.62, 1.0, 2.2], [0.08, -0.82, 0.64, 0.95, -0.6], [0.42, -0.76, 0.58, 0.98, 1.4], [0.72, -0.62, 0.42, 0.92, -1.2], [-0.86, -0.46, 0.2, 0.8, 1.0], [0.88, -0.42, 0.16, 0.8, -0.8]].entries()) curl(`f${i}`, [x, y, z], { r, spin: sp, lift: 0.18, w: 0.46, dir: i % 2 ? 1 : -1, tone: 0.05 });
  const bp = Array.from({ length: 17 }, (_, i) => T.scalpAt(...ang(bandD(mix(-24, 204, i / 16) * Math.PI / 180)), 0.85));
  S.sweep('headband', { pts: bp.map((q) => q.p), seg: 26, sides: 7, up: (t) => spline(bp.map((q) => q.n), t), round: 0.5, ao: 0.3, skin: head, width: (t) => 0.82 - 0.2 * Math.abs(2 * t - 1) ** 3, thick: 0.26, paint: ({ top, side, t }) => ({ m: 'cream', s: 0.7 + 0.1 * top - 0.12 * Math.abs(side) ** 3 + 0.05 * Math.sin(side * 6 + t * 20) }) });
  { const q = T.scalpAt(...ang(bandD(52 * Math.PI / 180)), 1.2); const along = unit(sub(bandD(1.0), bandD(0.8))); T.ball('band knot', q.p, 0.78, { m: 'cream', s: 0.66, out: q.n, flat: 0.75, seg: 8, rings: 5, skin: head });
    for (const [i, [a, b, up]] of [[1.7, -0.75, 0.75], [-0.6, -1.2, 1.5]].entries()) S.sweep(`band end ${i}`, { pts: [q.p, add(q.p, add(mul(along, a * 0.55), add(mul(q.n, up * 0.9), mul(bandN, b * 0.4)))), add(q.p, add(mul(along, a), add(mul(q.n, up * 1.15), mul(bandN, b))))], seg: 6, sides: 6, up: () => unit(add(bandN, mul(q.n, 0.3))), round: 0.4, ao: 0.25, whole: true, skin: head, width: (t) => 0.3 + 0.42 * ss(0, 0.8, t), thick: 0.16, paint: ({ top, t }) => ({ m: 'cream', s: 0.66 + 0.1 * top + 0.06 * t }) }); }
  for (const s of SIDES) { const o = sg(s); T.ball(`earring ${s}`, h([o * 4.2, -0.45, -2.15]), 0.34, { m: 'teal', s: 0.7, out: [o, -0.5, 0], skin: head, seg: 8, rings: 5, glow: 0.08 }); }

  // ---- the dress: teal, a round neck with a cream edge, longer than the coat
  const DH = 8.3; const WZ = H + 2.6;
  const dress = [[DH - 1, 5.7, 4.6, 0.3], [DH + 4, 4.55, 3.7, 0.2], [H - 2, 3.5, 2.7, 0.12], [WZ, 2.5, 1.85, 0], [H + 6.2, 2.85, 2.05, 0], [Sh - 0.4, 2.7, 1.7, 0.2], [N - 0.2, 1.65, 1.5, 0.32], [N + 0.4, 1.5, 1.4, 0.35]];
  // ---- the coat: cream, belted, dove-grey over the shoulders
  const HEM = 10.6; const gap = (z) => (z > WZ ? 0.62 + 1.25 * ss(WZ, Sh - 0.8, z) : 0.62 + 2.6 * ss(WZ - 0.6, HEM, z) ** 1.15);
  const C = coat(T, P, { m: 'white', lining: 'lining', gap, hem: (a) => HEM + 0.5 * Math.cos(a), folds: 0.34, n: 6, tris: 1500, shR: 1.36,
    keys: [[HEM - 1, 6.0, 4.85, 0.35], [HEM + 3.5, 4.75, 3.8, 0.25], [H - 0.6, 3.7, 2.85, 0.15], [WZ, 2.95, 2.22, 0.03], [H + 6.1, 3.35, 2.5, 0.03], [Sh - 0.5, 3.15, 2.15, 0.22], [Sh + 0.6, 2.5, 1.95, 0.3], [N, 2.05, 1.85, 0.35], [N + 1.2, 1.85, 1.75, 0.35]] });
  const dFold = (x, y, z) => { const a = Math.atan2(x, -y); return ss(H, DH, z) * 0.26 * (Math.sin(a * 9 + 0.5) + 0.4 * Math.sin(a * 5 + 2)); };
  T.garment('dress', { lo: [-6.6, -5.6, DH - 0.8], hi: [6.6, 5.8, N + 0.8], h: 0.24, tris: 1000, hollow: 0.4, whole: true, m: 'teal', ao: 0.4, skin: (p) => (p[2] > Sh - 4 ? T.near(['chest', 'neck'])(p) : C.W(p)), add: [[bell(dress), 0]],
    folds: dFold, cut: (x, y, z) => Math.max(DH + 0.12 * Math.sin(Math.atan2(x, -y) * 9) - z, z - N + 0.6 - 0.25 * y), paint: (p, n2, q) => cloth('teal', { s: 0.58 - 0.08 * ss(H, DH, p[2]), cav: 0.7, ridge: 0.15 })(p, n2, q) });
  const df = T.garment('dress guide', { build: false, lo: [-6.6, -5.6, DH - 0.8], hi: [6.6, 5.8, N + 0.8], h: 0.26, add: [[bell(dress), 0]], folds: dFold });
  T.ring('dress hem', df, { z: DH + 0.6, w: 0.3, t: 0.15, off: 0.05, m: 'cream', s: 0.7, n: 54, sides: 4, skin: C.W });
  T.ring('dress neck', df, { z: (a) => N - 0.75 - 0.25 * Math.cos(a / 57.3), w: 0.26, t: 0.16, m: 'cream', s: 0.74, n: 22, sides: 5, skin: T.near(['chest', 'neck']) });
  for (let i = 0; i < 3; i++) T.ball(`dress button ${i}`, onto(df, [0, -8, N - 2.2 - i * 1.25], [0, 1, 0], 0.08), 0.22, { m: 'cream', s: 0.75, flat: 0.6, seg: 6, rings: 3, skin: chest });
  // the yoke, coming to a soft point behind; pockets; rose trim
  const yk = (x, y, z) => Math.max((y > 0 ? Sh - 3.6 + 0.34 * Math.abs(x) : Sh - 2.6 + 0.12 * Math.abs(x)) - z, Math.min(gap(z) + 0.1 - Math.abs(x), -0.4 - y), z - N - 0.2);
  T.panel('yoke', C.f, { lo: [-6, -3.6, Sh - 4.2], hi: [6, 3.8, N + 0.8], th: 0.2, tris: 520, m: 'coat', skin: C.W, paint: cloth('coat', { s: 0.6, ridge: 0.1 }), cut: yk });
  { const pts = Array.from({ length: 23 }, (_, i) => { const x = mix(-3.35, 3.35, i / 22); return onto(C.f, [x, 9, Sh - 3.6 + 0.34 * Math.abs(x)], [0, -1, 0], 0.12); }); T.strap('yoke edge back', null, pts, { w: 0.16, t: 0.16, seg: 20, sides: 5, m: 'rose', s: 0.6, skin: C.W, dense: 22 });
    for (const o of [1, -1]) T.strap(`yoke edge ${o}`, null, Array.from({ length: 9 }, (_, i) => { const x = o * mix(1.75, 3.35, i / 8); return onto(C.f, [x, -9, Sh - 2.6 + 0.12 * Math.abs(x)], [0, 1, 0], 0.12); }), { w: 0.16, t: 0.16, seg: 9, sides: 5, m: 'rose', s: 0.6, skin: C.W, dense: 9 }); }
  edging(T, C, { z0: HEM + 0.6, z1: Sh - 0.4, m: 'rose', s: 0.6, w: 0.28, seg: 26 });
  T.ring('hem', C.f, { z: (a) => HEM + 0.5 + 0.5 * Math.cos(a / 57.3), from: 37, to: 323, n: 34, w: 0.42, t: 0.14, sides: 5, m: 'rose', s: 0.58, skin: C.W });
  collar(T, P, { m: 'coat', inner: 'rose', r: [2.15, 2.0], up: 1.25, front: 0.0, open: 1.3, s: 0.66, tris: 360 });
  for (const o of [1, -1]) { const bx = o > 0 ? [1.4, 6] : [-6, -1.4]; const pz = H - 2.4;
    T.panel(`pocket ${o}`, C.f, { lo: [bx[0], -6, pz - 2.4], hi: [bx[1], 0.4, pz + 2], h: 0.19, th: 0.24, tris: 130, m: 'coat', skin: C.W, paint: cloth('coat', { s: 0.6, ridge: 0.2 }), cut: (x, y, z) => Math.max(Math.abs(o * x - 3.35) - 1.15, Math.abs(z - pz) - 1.35 + 0.25 * Math.max(0, Math.abs(o * x - 3.35) - 0.5), y + 0.1) });
    T.strap(`pocket top ${o}`, C.f, [[o * 2.2, -4, pz + 1.25], [o * 3.35, -3.4, pz + 1.25], [o * 4.45, -2.4, pz + 1.25]], { w: 0.26, t: 0.14, off: 0.26, seg: 7, sides: 5, m: 'rose', s: 0.6, skin: C.W }); }

  // ---- the wide belt, its vials and bandages
  const bz = WZ - 0.1; T.ring('belt', C.f, { z: bz, w: 0.95, t: 0.2, off: 0.14, m: 'leather', s: 0.62, n: 30, sides: 6, round: 0.3, skin: trunk });
  for (const [i, dz] of [0.85, -0.85].entries()) T.ring(`belt line ${i}`, C.f, { z: bz + dz, w: 0.09, t: 0.1, off: 0.3, m: 'leather', s: 0.9, n: 26, sides: 4, skin: trunk });
  T.cuff('buckle', C.front(0.0, bz, 0.62), [0, -1, 0], [0.92, 0.78], { w: 0.16, t: 0.2, m: 'brass', s: 0.66, n: 16, sides: 5, fwd: [0, 0, 1], skin: trunk });
  const onBelt = (a, z, off) => T.ringPts(C.f, { z, from: a, to: a + 1, n: 1, off })[0]; const outOf = (a) => unit([Math.sin(a * Math.PI / 180) * 0.9, -Math.cos(a * Math.PI / 180), 0]);
  for (const [i, [a, m, len]] of [[31, 'rose', 1.75], [49, 'glass', 2.0], [67, 'amber', 1.7]].entries()) { const c = onBelt(a, bz - 0.35, 0.72); const o = outOf(a); const b = add(c, [0, 0, -len * 0.55]); const t = add(c, [0, 0, len * 0.55]);
    T.tube(`vial ${i}`, [b, add(b, [0, 0, 0.12]), c, t], { r: (u) => 0.46 * Math.min(1, 0.45 + u * 5), seg: 7, sides: 8, m, s: 0.58, up: o, glow: 0.12, skin: hip, ao: 0.15 });
    T.tube(`vial neck ${i}`, [t, add(t, [0, 0, 0.35])], { r: 0.3, seg: 1, sides: 7, m: 'eyeW', s: 0.7, up: o, skin: hip }); T.tube(`cork ${i}`, [add(t, [0, 0, 0.3]), add(t, [0, 0, 0.75])], { r: 0.27, seg: 1, sides: 7, m: 'cork', s: 0.6, up: o, skin: hip });
    T.cuff(`vial loop ${i}`, add(c, [0, 0, 0.15]), [0, 0, 1], 0.52, { w: 0.24, t: 0.1, m: 'leather', s: 0.72, n: 10, sides: 5, skin: hip }); }
  for (const [i, [a, r]] of [[-32, 0.78], [-56, 0.7]].entries()) { const c = onBelt(a, bz - 0.55, 0.62); const o = outOf(a); const y = cross(o, [0, 0, 1]); const e = [add(c, mul(o, -0.35)), add(c, mul(o, 0.5))];
    T.tube(`bandage ${i}`, e, { r, seg: 2, sides: 12, m: 'cream', s: 0.72, up: [0, 0, 1], skin: hip, ao: 0.3 });
    T.tube(`bandage swirl ${i}`, Array.from({ length: 15 }, (_, q) => { const w = q / 14 * Math.PI * 4; const rr = mix(0.1, r * 0.82, q / 14); return add(e[1], add(mul(o, 0.04), add(mul(y, Math.cos(w) * rr), [0, 0, Math.sin(w) * rr]))); }), { r: 0.055, seg: 22, sides: 4, m: 'cork', s: 0.55, up: o, skin: hip, ao: 0 });
    T.cuff(`bandage strap ${i}`, add(c, mul(o, 0.12)), o, r + 0.05, { w: 0.18, t: 0.08, m: 'rose', s: 0.6, n: 12, sides: 4, fwd: [0, 0, 1], skin: hip }); }

  // ---- arms: sleeves rolled to the middle of the forearm
  for (const s of SIDES) {
    const fw = T.near([`arm${s}`, `fore${s}`]); const { end, d } = sleeve(T, P, s, { m: 'white', r: [1.2, 1.22, 1.3], stop: -2.5, tris: 340, tone: 0.6 });
    T.cuff(`cuff ${s}`, add(end, mul(d, -0.15)), d, 1.32, { w: 0.62, t: 0.3, m: 'rose', s: 0.6, n: 18, sides: 7, skin: only(`fore${s}`) }); T.cuff(`cuff fold ${s}`, add(end, mul(d, -0.85)), d, 1.36, { w: 0.2, t: 0.2, m: 'coat', s: 0.72, n: 16, sides: 5, skin: only(`fore${s}`) });
    T.garment(`forearm ${s}`, { lo: [Math.min(sg(s) * 4.4, sg(s) * 9), -3, J.wrist[s][2] - 0.8], hi: [Math.max(sg(s) * 4.4, sg(s) * 9), 2.8, J.elbow[s][2] + 0.6], h: 0.18, tris: 260, m: 'skin', ao: 0.35, skin: fw, add: [[cone(J.elbow[s], J.wrist[s], 0.88, 0.62), 0], [ell([0.86, 0.86, 1.4], add(J.elbow[s], mul(sub(J.wrist[s], J.elbow[s]), 0.3))), 0.5]], paint: (p, n2, { cav }) => ({ m: 'skin', s: 0.74 - 0.5 * cav + 0.05 * n2[2] }) });
    T.hand(s, { size: 0.98, tris: 580, curl: s === 'R' ? [0.6, 0.64, 0.68, 0.72] : [0.16, 0.22, 0.3, 0.36], thumb: s === 'R' ? 0.6 : 0.25 });
  }
  { const d = unit(sub(J.wrist.L, J.elbow.L)); T.cuff('bracelet', add(J.wrist.L, mul(d, -0.35)), d, 0.78, { w: 0.2, t: 0.14, m: 'teal', s: 0.68, n: 12, sides: 5, skin: only('foreL') }); }

  // ---- trousers, soft boots
  T.garment('trousers', { lo: [-4.6, -2.8, 3], hi: [4.6, 3, H - 1], h: 0.22, tris: 520, m: 'deep', add: SIDES.map((s, i) => [cone(add(J.hip[s], [0, 0, -2.4]), J.knee[s], 1.45, 1.3), i ? 0.2 : 0]).concat(SIDES.map((s) => [cone(J.knee[s], add(J.ankle[s], [0, 0, 1.6]), 1.3, 1.4), 0.4])), folds: (x, y, z) => 0.1 * Math.sin(z * 2.8 + y) * ss(10, 6, z), cut: (x, y, z) => 4.9 - z, paint: cloth('deep', { s: 0.58 }) });
  for (const s of SIDES) { const b = T.boot(s, { top: 5.6, r: 1.56, r0: 1.25, toe: 1.06, wide: 1.02, len: 0.96, tris: 400, folds: (x, y, z) => 0.13 * ss(1.8, 2.8, z) * ss(5.2, 4, z) * Math.sin(z * 3.6 + y * 0.8), m: 'cork', paint: cloth('cork', { s: 0.6, ridge: 0.45 }) }); const w = (q) => b.place.p(q);
    T.cuff(`boot cuff ${s}`, w([0, 0.1, 5.35]), [0, 0, 1], 1.62, { w: 0.62, t: 0.26, m: 'cream', s: 0.7, n: 16, sides: 6, skin: only(`shin${s}`) }); T.cuff(`boot tie ${s}`, w([0, 0.1, 3.1]), [0, 0.1, 1], 1.32, { w: 0.2, t: 0.16, m: 'rose', s: 0.6, n: 14, sides: 5, skin: only(`shin${s}`) }); }

  // ---- the token as a brooch, holding the coat's collar on the left
  { const q = C.front(2.5, Sh - 1.6, 0.42); token(T, 'token', q, 0.95, { out: unit([0.25, -1, 0.25]), skin: chest, loop: false }); }

  // ---- the bag: a big round case low on the back, rose leather, a leaf and a drop on a cream disc
  const bag = only('bag'); const out = unit([-0.42, 0.9, 0.06]); const at = [-3.3, 4.0, H - 1.1]; const X = unit(cross([0, 0, 1], out)); const Y = cross(out, X); const w = (x, y, z) => add(at, add(add(mul(X, x), mul(Y, y)), mul(out, z)));
  T.ball('bag', at, 3.05, { m: 'rose', out, flat: 0.44, seg: 18, rings: 8, skin: bag, ao: 0.4, paint: (c) => ({ m: 'rose', s: 0.52 + 0.14 * c[1] + 0.06 * c[2] }) });
  T.cuff('bag seam', w(0, 0, 0), out, 2.98, { w: 0.42, t: 0.26, m: 'leather', s: 0.62, n: 26, sides: 6, fwd: [0, 0, 1], skin: bag });
  T.ball('bag disc', w(0, 0, 0.98), 2.0, { m: 'cream', out, flat: 0.2, seg: 18, rings: 5, skin: bag, ao: 0.2, paint: (c) => ({ m: 'cream', s: 0.76 + 0.08 * c[1] }) }); T.cuff('bag disc rim', w(0, 0, 1.0), out, 2.0, { w: 0.2, t: 0.13, m: 'brass', s: 0.64, n: 24, sides: 5, fwd: [0, 0, 1], skin: bag });
  // emblem: the drop, with the leaf curling round its left
  S.sweep('drop', { pts: [w(0.42, 1.25, 1.42), w(0.42, 0.4, 1.52), w(0.42, -0.95, 1.42)], seg: 10, sides: 8, up: out, round: 0.6, caps: false, whole: true, ao: 0, skin: bag, width: (t) => 0.02 + 0.74 * (t < 0.62 ? ss(-0.05, 0.62, t) ** 1.2 : Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.385) ** 2))), thick: 0.17, paint: ({ side, t }) => ({ m: 'teal', s: 0.62 + (side < -0.3 && t > 0.45 ? 0.2 : 0) }) });
  S.sweep('leaf', { pts: [w(0.0, -1.35, 1.42), w(-0.75, -0.75, 1.5), w(-0.95, 0.2, 1.46), w(-0.6, 1.05, 1.42)], seg: 10, sides: 6, up: out, round: 0.4, caps: false, whole: true, ao: 0, skin: bag, width: (t) => 0.03 + 0.5 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)) ** 0.8, thick: 0.15, paint: ({ side }) => ({ m: 'leaf', s: Math.abs(side) < 0.2 ? 0.8 : 0.5 }) });
  T.garment('bag flap', { lo: add(at, [-4, -4, 0.5]), hi: add(at, [4, 4, 4.5]), h: 0.2, tris: 160, m: 'leather', skin: bag, add: [[cone(w(-1.2, 2.75, 0), w(1.2, 2.75, 0), 0.62), 0], [cone(w(-1.0, 2.55, 0.5), w(1.0, 2.55, 0.5), 0.42), 0.4]], paint: cloth('leather', { s: 0.6, ridge: 0.5 }) });
  T.ball('bag stud', w(0, 2.45, 1.02), 0.4, { m: 'brass', out, flat: 0.6, seg: 8, rings: 4, skin: bag });
  // the strap over the left shoulder
  const sw = (p) => { const t = ss(H + 3.4, H + 1.2, p[2]) * ss(0.5, 2.4, p[1]); const q = trunk(p); const all = q.reduce((a, x) => a + x[1], 0); return [...q.map(([m, x]) => [m, (x / all) * (1 - t)]), ['bag', t]]; };
  T.strap('strap front', C.f, [[2.3, -0.3, Sh + 0.9], [1.9, -2.2, Sh - 1.4], [0.2, -2.9, H + 6.2], [-1.7, -2.6, H + 4.0], [-3.2, -0.8, H + 2.1], [-3.6, 1.0, H + 1.4]], { w: 0.42, t: 0.13, off: 0.32, s: 0.58, skin: sw, seg: 24 });
  T.strap('strap back', C.f, [[2.3, -0.3, Sh + 0.9], [2.2, 1.7, Sh - 0.6], [0.6, 3, H + 6.2], [-1.1, 2.9, H + 4.0], [-2.4, 2.9, H + 2.2]], { w: 0.42, t: 0.13, off: 0.32, s: 0.58, skin: sw, seg: 22 });
  return S.finish({ aoGain: 0.45, lift: 0.1, cull: 0.004 });
}
export const build = () => make();

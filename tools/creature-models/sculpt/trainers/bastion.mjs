// The Bastion (Forgewall): Marshal Rell, forty-five, who has not left his gate since the night it nearly fell. Stern to strangers, sterner to
// friends, and the first one up when somebody knocks.
//
// Reads as: a block of a man planted on armoured boots, fists on his hips; two great round shoulder plates in steel blue, a breastplate with the
// wall and the gate riveted on it over a quilted rust-red coat; cropped hair gone grey at the sides, a boxed beard, a scar; a short dark cape
// from one shoulder and a round shield across his back.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, DEG, SKIN, SIDES, add, cloth, cone, cross, dot, ell, field, lerp3, mix, mul, only, onto, person, plan, rng, sg, spline, ss, sub, unit } from './_human.mjs';
import { az, bell, elder } from './_elders.mjs';

export const P = plan({ wide: 1.22, hips: 1.14, limb: 1.26, head: 1.02, legs: 1.0, torso: 1.05, stance: 1.14, spread: 1.2 });
export const RAMPS = {
  ...BASE, skin: SKIN.brown, eyeW: [[0, '#a08c98'], [0.5, '#e8dcd8'], [1, '#fffaf2']],
  hair: [[0, '#120c10'], [0.35, '#2a1e20'], [0.65, '#463434'], [1, '#7c6058']],
  grey: [[0, '#40302a'], [0.35, '#705a4e'], [0.65, '#a08a7a'], [1, '#d0bca8']],
  iris: [[0, '#1e0a06'], [0.35, '#5a2a12'], [0.7, '#9a5a26'], [1, '#e0a45c']],
  plate: [[0, '#1a1c24'], [0.25, '#38424e'], [0.5, '#64707c'], [0.75, '#9ca6aa'], [0.92, '#d8d8d0'], [1, '#fffaf0']],
  trim: [[0, '#4a2010'], [0.3, '#984c16'], [0.55, '#dc8226'], [0.78, '#ffb250'], [1, '#ffe2a4']],
  gamb: [[0, '#460e0a'], [0.28, '#8c2212'], [0.55, '#c8401c'], [0.8, '#ea6a38'], [1, '#ffa678']],
  cape: [[0, '#26060e'], [0.28, '#500c1a'], [0.55, '#821628'], [0.8, '#ac2e3c'], [1, '#e07070']],
  dark: [[0, '#1e1418'], [0.3, '#3c2c2e'], [0.55, '#5e4846'], [0.8, '#846a62'], [1, '#b4988a']],
  copper: [[0, '#4a1f16'], [0.4, '#a4532c'], [0.7, '#db8c4e'], [1, '#ffd3a0']],
  gem: [[0, '#5a2a06'], [0.5, '#d08a1c'], [0.8, '#ffc84c'], [1, '#fff2c0']],
  gem2: [[0, '#0f2a5a'], [0.5, '#2f70c8'], [0.8, '#7bb8f4'], [1, '#e8f8ff']],
};
export const CAPE = [[5.6, 1.8, 28.4], [6.2, 4.2, 21.5]];
export const BELT = 18.7;

export function make({ ramps = {} } = {}) {
  const R0 = { ...RAMPS, ...ramps };
  const S = sculpture(R0); const T = person(S, P, R0); const E = elder(S, P, T); const { J } = P; const R = rng(45); const j = (a) => (R() * 2 - 1) * a;
  const trunk = T.near(['root', 'chest']); const nk = T.near(['chest', 'neck']);
  const rivet = (n, at, out, skin, r = 0.24) => T.ball(`rivet ${n}`, at, r, { m: 'trim', s: 0.62, out, flat: 0.7, seg: 6, rings: 3, skin, ao: 0.15 });
  face(S, T, E, j);

  // ---- the gambeson: quilted in channels, split to the belt in front and behind
  const BODY = [[10.4, 5.9, 4.7, 0.25], [12.5, 5.6, 4.4, 0.2], [15.5, 5.1, 3.95, 0.15], [BELT, 4.55, 3.4, 0.1], [21, 4.4, 3.1, 0.1], [25, 4.8, 3.0, 0.1], [28, 4.4, 2.5, 0.25], [29.6, 2.9, 2.2, 0.3]];
  const quilt = (x, y, z) => { const a = az(x, y); return 0.2 * (Math.abs(Math.cos(a * 11)) ** 0.7 - 0.6) + 0.1 * ss(17, 12, z) * Math.sin(a * 5 + 1); };
  const legW = (p) => { const t = 0.72 * ss(17.6, 12, p[2]); const l = ss(-0.7, 0.7, p[0]); return [...trunk(p).map(([n, w]) => [n, w * (1 - t)]), ['legL', t * l], ['legR', t * (1 - l)]]; };
  const lo = [-7, -6, 9.8]; const hi = [7, 6, 30]; const gf = field(lo, hi, 0.24); gf.add(bell(BODY), 0); gf.warp(lo, hi, quilt);
  const HEM = 11.6; const slit = (z) => 0.12 + 1.3 * ss(16.5, HEM, z);
  T.garment('gambeson', { lo, hi, h: 0.24, tris: 1350, whole: true, m: 'gamb', hollow: 0.6, crease: 0.8, ao: 0.4, skin: legW, add: [[bell(BODY), 0]], folds: quilt,
    cut: (x, y, z) => Math.max(HEM - z, z - 29.2, Math.min(slit(z) - Math.abs(x), 16.8 - z)), paint: (p, n, q) => (gf.at(...p) < -0.3 ? { m: 'gamb', s: 0.14 } : cloth('gamb', { s: 0.58, cav: 1.2, ridge: 0.5 })(p, n, q)) });
  for (const s of SIDES) for (const [i, [a0, a1]] of [[13, 86], [94, 168]].entries()) T.ring(`hem ${s}${i}`, gf, { z: HEM + 0.32, from: Math.min(sg(s) * a0, sg(s) * a1), to: Math.max(sg(s) * a0, sg(s) * a1), n: 10, w: 0.42, t: 0.2, off: 0.0, sides: 6, m: 'cape', s: 0.62, skin: legW });
  // its collar, padded, standing up round the neck
  E.slab('gorget', { nu: 16, nv: 3, th: 0.55, ao: 0.4, skin: nk, at: (u, v) => { const a = mix(5, 355, u) * DEG; const b = (1 - Math.cos(a)) / 2; const r = mix(2.5, 2.95, v) + 0.14 * Math.abs(Math.sin(a * 6)) + 0.15 * Math.sin(Math.PI * v); return [Math.sin(a) * r * 1.06, 0.4 - Math.cos(a) * r, mix(30.6 + 0.7 * b, 28.0, v)]; }, paint: ({ face: f, u, w }) => ({ m: f === 'rim' ? 'cape' : 'gamb', s: f === 'in' ? 0.3 : 0.52 + 0.14 * Math.abs(Math.sin(mix(5, 355, u) * DEG * 6)) + 0.08 * (1 - w) }) });
  T.garment('neck', { lo: [-2.6, -2.4, 27], hi: [2.6, 3, 31], h: 0.26, tris: 110, m: 'skin', skin: nk, add: [[cone([0, 0.35, 27.8], [0, 0.3, 30.6], 1.95, 1.6), 0]], paint: (p, n, { cav }) => ({ m: 'skin', s: 0.6 - 0.6 * cav }) });

  // ---- the breastplate: one shell with a shallow keel, a waist plate under it
  const BL = [-6, -5, 19]; const BH = [6, 5, 30]; const keel = (x, y, z) => (y < 0 ? 0.42 * Math.exp(-((x / 1.5) ** 2)) * ss(20, 23.5, z) * ss(29, 26.5, z) : 0.1 * Math.exp(-((x / 0.8) ** 2)));
  const PM = [[bell([[19.4, 4.7, 3.45, 0.05], [21, 4.75, 3.5, 0], [24.4, 5.1, 3.75, -0.1], [26.4, 5.1, 3.55, 0], [28.2, 4.4, 2.9, 0.2], [29.4, 3.6, 2.5, 0.3]]), 0]];
  const bLow = (x, y) => 20.5 - (y < 0 ? 0.55 * Math.max(0, 1 - Math.abs(x) / 2.4) : 0);
  const pf = T.garment('breastplate', { lo: BL, hi: BH, h: 0.22, tris: 900, whole: true, m: 'plate', hollow: 0.5, skin: only('chest'), ao: 0.4, crease: 0.7, add: PM, folds: keel,
    cut: (x, y, z) => Math.max(bLow(x, y) - z, z - 28.6, (1 - Math.hypot(x / 3.0, (y - 0.3) / 2.75)) * 2.4 * ss(27, 27.6, z) + (z < 27 ? -1 : 0), Math.abs(x) - (4.62 - 0.5 * ss(24, 27.5, z) + 0.5 * ss(23.5, 21, z))), paint: (p, n, { cav, ridge }) => ({ m: 'plate', s: 0.46 - 0.6 * cav + 0.35 * (ridge - 0.3) + 0.2 * n[2] - 0.07 * n[1] + 0.16 * Math.exp(-(((p[0] + 1.6) / 0.7) ** 2)) * (p[1] < 0 ? 1 : 0) }) });
  T.ring('breastplate hem', pf, { z: (a) => bLow(Math.sin(a * DEG) * 4.7, -Math.cos(a * DEG)) + 0.2, w: 0.3, t: 0.2, off: 0.04, n: 40, sides: 6, m: 'trim', s: 0.6, skin: only('chest') });
  E.plate('waist plate', [0, 0.1, 21.2], [0, 0, -1], { h0: 0.3, h1: 1.95, r0: 4.68, r1: 5.05, flat: 0.75, m: 'plate', trim: 'trim', sk: trunk, dip: 0, belly: 0.05, base: 0.44, nu: 24, nv: 2 });
  gate(S, T, pf, rivet);
  for (const s of SIDES) { const o = sg(s); for (const [i, [x, z]] of [[3.75, 26.6], [3.95, 24.4], [4.0, 22.2]].entries()) rivet(`side ${s}${i}`, onto(pf, [o * x, -9, z], [0, 1, 0], 0.03), unit([o * 0.4, -1, 0]), only('chest'), 0.22);
  }

  // ---- sleeves, shoulder plates, elbows, forearms, gloves
  for (const s of SIDES) {
    const o = sg(s); const sh = J.shoulder[s]; const el = J.elbow[s]; const wr = J.wrist[s]; const u = E.dir[s].up; const d = E.dir[s].fo; const fore = only(`fore${s}`);
    E.sleeve(s, { m: 'gamb', r: [1.85, 1.62, 1.6, 1.4], ball: [1.95, 2.1, 1.9], tris: 420, base: 0.54, folds: 0.2, end: 0.8 });
    const ax = unit([o * 0.42, 0, -1]); const c = add(sh, [o * 0.55, -0.05, 0.1]); const sk = () => [['chest', 0.5], [`arm${s}`, 0.5]];
    const pl = field(add(c, [-3.8, -3.8, -3]), add(c, [3.8, 3.8, 3.8]), 0.22); const flap = (x, y, z) => dot(sub([x, y, z], c), ax);
    pl.add(ell([3.05, 3.15, 2.85], c), 0); pl.sub(ell([2.7, 2.8, 2.5], add(c, [0, 0, -0.1])), 0.05); { let i = 0; const [nx, ny, nz] = pl.n; for (let q = 0; q < nz; q++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++, i++) { const p = [pl.lo[0] + a * pl.h, pl.lo[1] + b * pl.h, pl.lo[2] + q * pl.h]; pl.v[i] = Math.max(pl.v[i], flap(...p) - 0.55); } }
    S.surface(`pauldron ${s}`, pl, { tris: 420, skin: sk, ao: 0.35, crease: 0.7, whole: true, paint: (p, n) => { const inn = dot(n, sub(p, c)) < 0; const h1 = unit([-0.45, -0.55, 0.7]); return { m: 'plate', s: inn ? 0.08 : 0.4 + 0.22 * n[2] + 0.32 * ss(0.72, 1, dot(n, h1)) }; } });
    { const f = [0, -1, 0]; const oo = unit([o, 0, 0.42]); const at = (a, r, l) => add(add(c, mul(ax, l)), add(mul(f, Math.sin(a) * r * 1.03), mul(oo, Math.cos(a) * r))); const N = 26; const loop = Array.from({ length: N + 3 }, (_, i) => at(((i - 1) / N) * Math.PI * 2, 3.02, 0.5));
      S.sweep(`pauldron rim ${s}`, { pts: loop, seg: N + 2, sides: 6, caps: false, ao: 0.25, skin: sk, up: (t) => unit(sub(spline(loop, t), c)), width: () => 0.3, thick: 0.26, paint: ({ top }) => ({ m: 'trim', s: 0.58 + 0.2 * top }) });
      for (let i = 0; i < 5; i++) { const a = (-70 + i * 35) * DEG; const q = at(a, 2.92, -0.15); rivet(`pauldron ${s}${i}`, q, unit(sub(q, c)), sk, 0.26); }
    }
    E.plate(`lame ${s}1`, c, u, { h0: 0.7, h1: 2.35, r0: 2.75, r1: 2.6, from: -118, to: 118, side: o, m: 'plate', trim: 'trim', sk: () => [['chest', 0.32], [`arm${s}`, 0.68]], dip: 0.3, base: 0.42, nu: 12, inner: true });
    E.plate(`lame ${s}2`, c, u, { h0: 2.0, h1: 3.6, r0: 2.4, r1: 2.25, from: -112, to: 112, side: o, m: 'plate', trim: 'trim', sk: () => [['chest', 0.14], [`arm${s}`, 0.86]], dip: 0.35, base: 0.46, nu: 12, inner: true });
    // the elbow
    const eo = unit(add(sub([0, 1, 0], mul(d, d[1])), [o * 0.6, 0, 0])); T.ball(`elbow ${s}`, add(el, mul(eo, 1.25)), 1.35, { out: eo, flat: 0.62, m: 'plate', s: 0.42, seg: 12, rings: 7, skin: () => [[`arm${s}`, 0.45], [`fore${s}`, 0.55]] }); rivet(`elbow ${s}`, add(el, mul(eo, 2.1)), eo, () => [[`arm${s}`, 0.45], [`fore${s}`, 0.55]], 0.34);
    // the forearm: a long plate and a flared cuff over the glove
    E.plate(`vambrace ${s}`, el, d, { h0: 0.9, h1: 3.5, r0: 1.92, r1: 1.68, side: o, m: 'plate', trim: 'trim', sk: fore, dip: 0, belly: 0.16, base: 0.44, nu: 16 });
    E.plate(`gauntlet cuff ${s}`, el, mul(d, -1), { h0: -4.9, h1: -3.35, r0: 1.4, r1: 1.95, side: o, m: 'plate', trim: 'trim', sk: fore, dip: 0, belly: -0.05, base: 0.5, nu: 16, nv: 2, inner: true });
    const hd = T.hand(s, { size: 1.24, tris: 420, wristR: 0.85, curl: [0.82, 0.86, 0.88, 0.9], thumb: 0.8, m: 'leather', paint: (p, n, { cav, ridge }) => ({ m: 'leather', s: 0.54 - 0.7 * cav + 0.35 * (ridge - 0.3) }) });
    const kn = field([-1.6, -1.6, 0], [1.6, 0.6, 2.6], 0.14); kn.add(ell([1.0, 0.36, 0.95], [0.0, -0.42, 1.2]), 0); S.surface(`hand plate ${s}`, kn, { tris: 90, place: hd.place, skin: only(`hand${s}`), ao: 0.3, paint: (p, n, { ridge }) => ({ m: 'plate', s: 0.5 + 0.2 * n[2] + 0.2 * (ridge - 0.3) }) });
  }

  // ---- the belt, two orbs, a pouch; plates over the hips
  const bf = T.garment('belt0', { build: false, lo: [-6.4, -5.4, 15], hi: [6.4, 5.6, 21], h: 0.25, add: [[bell([[15, 5.3, 4.1, 0.15], [BELT, 4.85, 3.7, 0.1], [21, 4.8, 3.6, 0.1]]), 0]] });
  T.ring('belt', bf, { z: BELT, w: 0.82, t: 0.24, off: 0.05, n: 30, sides: 6, m: 'leather', s: 0.5, skin: only('root') });
  const bk = onto(bf, [0, -9, BELT], [0, 1, 0], 0.34); { const sq = Array.from({ length: 15 }, (_, i) => { const a = ((i - 0.5) / 12) * Math.PI * 2; const e = (q) => Math.sign(q) * Math.abs(q) ** 0.4; return add(bk, [e(Math.cos(a)) * 1.15, 0, e(Math.sin(a)) * 0.98]); }); S.sweep('buckle', { pts: sq, seg: 14, sides: 5, caps: false, ao: 0.2, up: () => [0, -1, 0], width: () => 0.22, thick: 0.24, skin: only('root'), paint: ({ top }) => ({ m: 'trim', s: 0.62 + 0.2 * top }) }); T.tube('buckle pin', [add(bk, [-1.0, -0.05, 0]), add(bk, [0.9, -0.12, 0])], { r: 0.19, seg: 2, sides: 5, up: [0, -1, 0], m: 'trim', s: 0.72, skin: only('root') }); }
  const spot = (a, z, off) => { const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; return { p: onto(bf, [d[0] * 10, d[1] * 10, z], mul(d, -1), off), out: unit([d[0], d[1], 0.1]) }; };
  for (const [i, a] of [33, 58].entries()) { const q = spot(a, BELT - 1.55, 0.6); T.orb(`orb${i}`, q.p, 1.16, { out: q.out, metal: i ? 'steel' : 'copper', gem: i ? 'gem2' : 'gem', skin: () => [['root', 0.6], ['legL', 0.4]] }); }
  { const q = spot(-42, BELT - 1.7, 0.5); const sk = () => [['root', 0.6], ['legR', 0.4]]; T.garment('pouch', { lo: add(q.p, [-1.9, -1.9, -1.7]), hi: add(q.p, [1.9, 1.9, 1.7]), h: 0.18, tris: 160, m: 'leather', skin: sk, add: [[ell([1.35, 1.15, 1.3], q.p), 0]], paint: cloth('leather', { s: 0.6 }) }); T.ball('pouch stud', add(q.p, mul(q.out, 1.15)), 0.32, { m: 'trim', out: q.out, flat: 0.5, seg: 6, rings: 3, skin: sk }); T.cuff('pouch flap', add(q.p, [0, 0, 0.55]), [0, 0, 1], [1.28, 1.42], { w: 0.4, t: 0.16, n: 12, sides: 5, m: 'leather', s: 0.44, skin: sk }); }
  for (const s of SIDES) { const o = sg(s); const w = (p) => { const t = ss(17.4, 14.5, p[2]) * 0.8; return [['root', 1 - t], [`leg${s}`, t]]; };
    for (const [i, [z0, z1, a0, a1, r]] of [[17.7, 14.9, 76, 128, 0.12], [15.4, 12.6, 78, 125, 0.25]].entries()) E.slab(`tasset ${s}${i}`, { nu: 6, nv: 3, th: 0.22, ao: 0.4, skin: w, at: (u, v) => { const z = mix(z0, z1 - 0.5 * Math.sin(Math.PI * u), v); const a = o * mix(a0, a1, u) * DEG; const k = mix(5.0, 5.9, ss(18, 12, z)) + r + 0.12 * Math.sin(Math.PI * u); return [Math.sin(a) * k, 0.15 - Math.cos(a) * k * 0.8, z]; }, paint: ({ n, face: f, w: v }) => (f === 'rim' ? { m: 'trim', s: 0.66 } : { m: 'plate', s: f === 'in' ? 0.1 : 0.42 + 0.2 * n[2] + 0.14 * v - 0.08 * n[1] }) }); }

  // ---- legs: dark wool, knee cops, greaves, armoured boots
  const hz = P.hipZ;
  T.garment('trousers', { lo: [-6.6, -3.6, 5.8], hi: [6.6, 3.8, 19.4], h: 0.24, tris: 620, whole: true, m: 'dark', add: [[ell([3.9, 2.7, 2.2], [0, 0.15, hz + 0.2]), 0], ...SIDES.map((s) => [cone(J.hip[s], J.knee[s], 2.15, 1.75), 0.8]), ...SIDES.map((s) => [cone(J.knee[s], add(J.ankle[s], [0, 0, 3.4]), 1.75, 1.7), 0.5])], folds: (x, y, z) => 0.12 * Math.sin(z * 2.2 + x * 1.4 + y), cut: (x, y, z) => 6.3 - z, paint: cloth('dark', { s: 0.52 }) });
  for (const s of SIDES) {
    const kn = J.knee[s]; const o = sg(s); const ks = () => [[`leg${s}`, 0.5], [`shin${s}`, 0.5]];
    const kc = add(kn, [o * 0.05, -1.35, 0.1]); T.ball(`knee ${s}`, kc, 1.62, { out: [o * 0.1, -1, 0.12], flat: 0.62, m: 'plate', s: 0.44, seg: 14, rings: 7, skin: ks }); T.cuff(`knee rim ${s}`, add(kc, [0, 0.12, 0]), [o * 0.1, -1, 0.12], 1.58, { w: 0.2, t: 0.2, n: 18, sides: 5, m: 'trim', s: 0.6, fwd: [0, 0, 1], skin: ks }); T.cuff(`knee strap ${s}`, add(kn, [0, 0.1, 0.1]), [0, 0, 1], 1.82, { w: 0.36, t: 0.14, n: 14, sides: 5, m: 'leather', s: 0.5, skin: ks });
    const b = T.boot(s, { top: 7.4, r: 2.0, r0: 1.62, toe: 1.22, wide: 1.26, len: 1.06, tris: 460, turn: 11, soleH: 0.7, soleOut: 0.2, m: 'leather', paint: cloth('leather', { s: 0.4, ridge: 0.6 }) });
    const ft = only(`foot${s}`); const sk = only(`shin${s}`); const pt = (p, n, { ridge, cav }) => ({ m: 'plate', s: 0.42 + 0.26 * n[2] + 0.35 * (ridge - 0.3) - 0.5 * cav - 0.06 * n[1] });
    T.panel(`toe cap ${s}`, b.f, { lo: [-2.9, -5.2, 0], hi: [2.9, -0.6, 3.4], place: b.place, th: 0.22, tris: 190, skin: ft, paint: pt, cut: (x, y, z) => Math.max(y + 2.35 - 0.1 * x * x, 0.45 - z) });
    T.panel(`instep ${s}`, b.f, { lo: [-2.7, -3.4, 0.8], hi: [2.7, -0.2, 3.8], place: b.place, th: 0.3, tris: 130, skin: ft, paint: pt, cut: (x, y, z) => Math.max(y + 1.15 - 0.06 * x * x, -2.15 - y + 0.06 * x * x, 1.0 - z) });
    T.panel(`greave ${s}`, b.f, { lo: [-2.9, -3.2, 2.6], hi: [2.9, 1.2, 8], place: b.place, th: (x) => 0.26 + 0.26 * Math.max(0, 1 - Math.abs(x) / 1.2), tris: 280, skin: sk, paint: pt, cut: (x, y, z) => Math.max(y - 0.35, 2.9 + 0.2 * Math.abs(x) - z, z - 6.9 - 0.15 * Math.abs(x)) });
    T.cuff(`boot top ${s}`, b.place.p([0, 0.1, 7.2]), [0, 0, 1], 2.12, { w: 0.34, t: 0.24, m: 'trim', s: 0.58, n: 18, sides: 6, skin: sk });
    T.cuff(`boot strap ${s}`, b.place.p([0, 0.1, 4.6]), [0, 0, 1], [1.98, 2.02], { w: 0.28, t: 0.16, m: 'leather', s: 0.62, n: 14, sides: 5, skin: sk });
  }
  shield(S, T, rivet); cape(S, T, E, c0(J));
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}
export const build = () => make();
const c0 = (J) => add(J.shoulder.L, [0.55, -0.05, 0.1]);

// ---- the arms of Forgewall: three merlons, a wall, the gate shut ---------------------------------------------------------------------------------------
function gate(S, T, pf, rivet) {
  const sk = only('chest'); const cz = 24.35; const W = 2.75; const lo = cz - 2.05; const top = cz + 0.95; const mer = 0.95;
  const wall = (x, z) => { const a = Math.abs(x); const body = Math.max(a - W, z - top, lo - z); const q = Math.min(Math.abs(a - 2.2), a) - 0.55; const m = Math.max(q, z - top - mer, top - 0.3 - z); const arch = Math.max(a - 1.12, z - (cz - 0.3) - Math.sqrt(Math.max(0, 1.12 ** 2 - x * x)), lo - 0.5 - z); return Math.max(Math.min(body, m), -arch); };
  T.panel('emblem', pf, { lo: [-3.4, -6, lo - 0.5], hi: [3.4, -1.5, top + mer + 0.5], h: 0.13, th: 0.3, tris: 520, skin: sk, ao: 0.25, crease: 0.35, paint: (p, n, { ridge }) => ({ m: 'trim', s: 0.5 + 0.35 * (ridge - 0.3) + 0.18 * n[2] }), cut: (x, y, z) => Math.max(wall(x, z), y + 1) });
  const at = (x, z, off) => onto(pf, [x, -9, z], [0, 1, 0], off);
  for (const x of [-0.58, 0, 0.58]) T.strap(`portcullis v${x}`, null, [lo + 0.05, cz - 0.9, cz - 0.3, cz + 0.55].map((z) => at(x, z, 0.06)), { w: 0.1, t: 0.09, seg: 4, dense: 4, sides: 4, m: 'trim', s: 0.66, skin: sk });
  for (const z of [cz - 1.55, cz - 0.85, cz - 0.15]) T.strap(`portcullis h${z}`, null, [-1.1, 0, 1.1].map((x) => at(x, z, 0.08)), { w: 0.1, t: 0.09, seg: 4, dense: 4, sides: 4, m: 'trim', s: 0.7, skin: sk });
  for (const [i, [x, z]] of [[-1.95, lo + 0.5], [1.95, lo + 0.5], [-2.2, top - 0.3], [2.2, top - 0.3]].entries()) T.ball(`emblem rivet ${i}`, at(x, z, 0.32), 0.24, { m: 'plate', s: 0.7, flat: 0.6, seg: 6, rings: 3, skin: sk });
}

// ---- the face: heavy jaw, a boxed beard, eyes that do not move until you have finished speaking -------------------------------------------------------------
function face(S, T, E, j) {
  const { h, k } = P; const hd = only('head'); const inv = (p) => mul(sub(p, P.C), 1 / k);
  const F = T.head({ jaw: 1.2, chin: 1.2, cheek: 0.95, nose: 1.12, noseW: 1.38, blush: 0.4, brow: 0.55, neckR: 1.6, tris: 1700 });
  for (const s of SIDES) {
    E.eye(s, { x: 1.86, z: -0.32, w: 1.04, up: 0.68, dn: 0.66, tilt: 0.1, ir: [0.66, 0.74], lash: 0.22, fold: 0.3, foldS: 0.5 }); E.lines(s, { x: 3.14, z: -0.1, len: 0.34, bag: 0.07, bagZ: -1.28, nose: 0, tone: 0.34 });
    T.brow(s, { z: 1.14, tilt: 0.2, arch: 0.14, from: 0.7, to: 2.9, w: 0.36, thick: 0.26, tone: 0.34 });
  }
  E.crease('frown', [[-0.28, 1.5], [-0.2, 1.0], [-0.3, 0.6]], { w: 0.06, s: 0.4, n: 5 }); E.crease('frown 2', [[0.28, 1.45], [0.2, 1.0], [0.28, 0.65]], { w: 0.06, s: 0.4, n: 5 });
  // the scar: down the left cheek and into the beard, with the nick it took out of the brow
  const sc = [[1.7, -1.25], [2.15, -1.5], [2.6, -2.0], [2.98, -2.65]]; T.strip('scar', { joint: 'head', lift: 0.06 * k, m: 'skin', s: 0.98, n: 10, puff: 0.03, edge: (t) => { const [x, z] = spline(sc, t); const w = 0.17 * Math.sin(Math.PI * mix(0.08, 0.95, t)) + 0.01; return [[x - w * 0.7, z - w * 0.7], [x + w * 0.7, z + w * 0.7]]; } });
  T.mouth({ w: 0.86, z: -2.72, curve: -0.08, skew: 0.04, th: 0.1, s: 0.08, lower: true });
  // beard and moustache: a layer on the skin with a cut edge
  const edge = (x, y, z) => { const a = Math.abs(x); const cheek = a > 1.35 ? mix(-2.0, 0.4, ss(-3.2, -0.6, y) ** 1.2) : -1.86 - 0.1 * a; const lips = (1 - Math.hypot(x / 1.12, (z + 2.72) / 0.44)) * 0.6; const u = Math.max(0, Math.min(1, ((a - 2.5) * 0.55 + (-1.9 - z) * 0.85) / 1.02)); const nick = x > 0 ? 0.13 - Math.hypot(x - 2.5 - 0.55 * u, z + 1.9 + 0.85 * u) : -1; return Math.max(z - cheek, lips, nick, y + 0.85 - 1.1 * ss(-2.2, -3.2, z), -4.95 - z); };
  T.panel('beard', F, { lo: h([-4.6, -5.4, -5.4]), hi: h([4.6, 1.2, 1.2]), h: 0.15 * k, th: 0.3 * k, tris: 620, skin: hd, ao: 0.25, crease: 0.5, cut: (x, y, z) => edge(...inv([x, y, z])) * k, paint: (p, n, { ridge }) => { const q = inv(p); const gr = q[2] > -1.75 + 0.15 * Math.sin(q[1] * 6); return { m: gr ? 'grey' : 'hair', s: (gr ? mix(0.05, 0.4, ss(-1.75, -0.4, q[2])) : mix(0.4, 0.58, ss(-3, -1.8, q[2]) * ss(-3, -1.5, q[1]))) + 0.2 * (ridge - 0.3) + 0.12 * n[2] - 0.06 * n[1] + 0.05 * Math.sin(q[0] * 9 + q[2] * 3) }; } });
  // the crop: one close skin of hair, squared a little on top, black fading into grey over the ears
  const fade = (z, n, w) => { const t = z + 0.12 * Math.sin(w * 5); return t > 2.0 ? { m: 'hair', s: mix(0.62, 0.42, ss(2.0, 3.2, t)) + 0.12 * n } : { m: 'grey', s: mix(0.4, 0.02, ss(0.2, 2.0, t)) + 0.08 * n }; };
  const line = (x, y) => (y < -1.4 ? mix(0.3, 2.85, ss(-1.5, -2.7, y)) - 0.12 * Math.max(0, Math.abs(x) - 1.6) : mix(0.3, -2.75, ss(-0.9, 1.7, y)));
  T.garment('crop', { lo: h([-5.4, -5.4, -4.4]), hi: h([5.4, 6.2, 7.2]), h: 0.2 * k, tris: 900, skin: hd, ao: 0.35, crease: 0.5, add: [[ell([4.44 * k, 4.86 * k, 4.7 * k], h([0, 0.55, 0.75])), 0], [ell([3.4 * k, 2.4 * k, 2.6 * k], h([0, 2.0, -1.5])), 1.6 * k], [ell([3.95 * k, 4.15 * k, 2.25 * k], h([0, 0.5, 3.75])), 0.8 * k]],
    folds: (x, y, z) => 0.07 * ss(P.C[2] + 2, P.C[2] + 3.6, z) * Math.sin(x * 4.1 + 1.3 * Math.sin(y * 2.3)) * Math.sin(y * 4.3 + 1.1 * Math.sin(z * 2.9 + x)), cut: (x, y, z) => { const q = inv([x, y, z]); return (line(q[0], q[1]) - q[2]) * k * 0.8; }, paint: (p, n, { ridge }) => { const q = inv(p); const c = fade(q[2], n[2], q[1] + q[0]); return { ...c, s: c.s + (q[2] > 2.4 ? 0.6 * (ridge - 0.33) : 0) }; } });
}

// ---- the round shield on his back -----------------------------------------------------------------------------------------------------------------------
function shield(S, T, rivet) {
  const sk = only('chest'); const c = [-1.3, 5.5, 23.6]; const out = unit([-0.04, 1, 0.07]); const r = 5.2; const X = unit(cross([0, 0, 1], out)); const Y = cross(out, X); const at = (a, q, d = 0) => add(c, add(add(mul(X, Math.sin(a) * q), mul(Y, Math.cos(a) * q)), mul(out, d))); const dome = (q) => 0.24 * r * Math.sqrt(Math.max(0, 1 - (q / r) ** 2));
  T.ball('shield', c, r, { out, flat: 0.24, seg: 26, rings: 10, skin: sk, ao: 0.35, paint: (q) => { const e = Math.hypot(q[0], q[1]); const a = Math.atan2(q[1], q[0]); const b = e > 0.52 && e < 0.86; return { m: b ? 'gamb' : 'plate', s: (b ? 0.5 : 0.42) + 0.16 * q[1] + 0.12 * Math.sin(a * 2 + 0.8) }; } });
  T.cuff('shield rim', c, out, r * 0.985, { w: 0.36, t: 0.34, n: 34, sides: 7, m: 'trim', s: 0.58, fwd: [0, 0, 1], skin: sk });
  T.cuff('shield ring', add(c, mul(out, dome(r * 0.52) - 0.02)), out, r * 0.52, { w: 0.2, t: 0.2, n: 26, sides: 5, m: 'trim', s: 0.62, fwd: [0, 0, 1], skin: sk });
  T.ball('shield boss', add(c, mul(out, dome(0) - 0.1)), 1.25, { out, flat: 0.62, m: 'trim', s: 0.5, seg: 14, rings: 7, skin: sk });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; T.strap(`shield bar ${i}`, null, [1.2, 2.7, 4.0, 5.0].map((q) => at(a, q, dome(q) + 0.04)), { w: 0.42, t: 0.16, seg: 6, dense: 6, sides: 5, m: 'plate', s: 0.62, skin: sk }); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8 + (i % 2 ? 0 : 0); rivet(`shield ${i}`, at(a, r * 0.7, dome(r * 0.7) + 0.05), out, sk, 0.28); }
}

// ---- the half-cape under the left shoulder plate (joints cape1, cape2) -------------------------------------------------------------------------------------------
function cape(S, T, E, c) {
  const sk = (p) => { const a = ss(28.4, 25, p[2]); const b = ss(23, 17.5, p[2]); return [['chest', 1 - a], ['cape1', a * (1 - b)], ['cape2', a * b]]; };
  const at = (u, v) => { const z = mix(28.7, 12.8 + 0.6 * Math.sin(u * 3) - 0.6 * u, v); const q = ss(0, 0.5, v); const a = mix(mix(80, 140, u), mix(96, 160, u), q) * DEG; const f = 0.42 * ss(0.12, 0.7, v) * Math.sin(u * 15 + 0.6 + v); const rx = mix(4.4, 8.6, v ** 0.6) + f; const ry = mix(2.9, 7.3, ss(0, 0.42, v)) + 0.5 * v + f; return [Math.sin(a) * rx + mix(1.2, 0.3, v), 0.3 - Math.cos(a) * ry, z]; };
  E.slab('cape', { nu: 16, nv: 10, th: 0.26, ao: 0.4, skin: sk, at, whole: true, out: (p) => [p[0], p[1], 0], paint: ({ face: f, u, w, n }) => (f === 'in' ? { m: 'gamb', s: 0.34 } : { m: 'cape', s: (f === 'rim' ? 0.74 : 0.54 + 0.17 * Math.cos(u * 15 + 0.6 + w) * ss(0.1, 0.6, w)) + 0.06 * n[2] }) });
  T.tube('cape braid', Array.from({ length: 13 }, (_, i) => add(at(i / 12, 0.93), mul(unit([at(i / 12, 0.93)[0], at(i / 12, 0.93)[1], 0]), 0.05))), { r: 0.17, thick: 0.12, seg: 24, sides: 4, m: 'trim', s: 0.64, up: (t) => { const p = at(t, 0.93); return unit([p[0], p[1], 0]); }, skin: sk });
}

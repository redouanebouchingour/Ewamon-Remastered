// The Champion: Zeon, fifty, who has held the world's name for nineteen years and never once raised a voice about it. Tall, still, amused by very
// little and unkind to nobody.
//
// Reads as: a long white mantle with a standing collar, gold along every edge, its back sweeping almost to the floor; under it deep teal and
// sun-gold in layers; silver hair swept back into a heavy tail; gold eyes in a dark calm face; one great sun clasp, eight small badges down the
// lapel, orbs on a broad gold sash.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, DEG, SKIN, SIDES, add, cloth, cone, dot, ell, field, lerp3, mix, mul, only, onto, person, plan, rng, sg, spline, ss, sub, unit } from './_human.mjs';
import { az, bell, elder, hangW } from './_elders.mjs';

export const P = plan({ head: 0.97, legs: 1.17, torso: 1.1, wide: 1.12, hips: 1.02, limb: 1.05, arms: 1.1, spread: 1.05 });
export const RAMPS = {
  ...BASE, skin: SKIN.deep, eyeW: [[0, '#a08c98'], [0.5, '#ecdfdc'], [1, '#fffaf2']], lip: [[0, '#38120f'], [0.5, '#7c3a2e'], [1, '#c07860']],
  hair: [[0, '#58443c'], [0.25, '#8e7a6e'], [0.5, '#bfae9e'], [0.75, '#e8dac8'], [1, '#fffaf0']],
  iris: [[0, '#5a2404'], [0.35, '#c4700c'], [0.7, '#ffb62c'], [1, '#ffeca0']],
  white: [[0, '#806050'], [0.26, '#bfa188'], [0.52, '#ecd8ba'], [0.78, '#fff2dc'], [1, '#fffcf4']],
  gold: [[0, '#5a2a0c'], [0.28, '#a85c10'], [0.55, '#e8961c'], [0.8, '#ffc04c'], [1, '#ffe8a8']],
  teal: [[0, '#04181e'], [0.28, '#08343e'], [0.55, '#0c5a66'], [0.8, '#228a92'], [1, '#78ccc8']],
  boot: [[0, '#10141a'], [0.3, '#22303a'], [0.55, '#3a4c56'], [0.8, '#5e747a'], [1, '#a0b2b0']],
  copper: [[0, '#4a1f16'], [0.4, '#a4532c'], [0.7, '#db8c4e'], [1, '#ffd3a0']],
  gem: [[0, '#5a0c1c'], [0.5, '#c8202c'], [0.8, '#ff6a50'], [1, '#ffd0b8']],
  gem2: [[0, '#0f4a5a'], [0.5, '#2fa8b8'], [0.8, '#7be4e0'], [1, '#e8fffb']],
  gem3: [[0, '#2c1250'], [0.5, '#7a3cc0'], [0.8, '#b888f0'], [1, '#f0e0ff']],
  // the eight badges, each its own town's colour
  b0: [[0, '#0c5a30'], [1, '#6ae08c']], b1: [[0, '#8c1c0c'], [1, '#ff7a44']], b2: [[0, '#0c3c8c'], [1, '#6ab4ff']], b3: [[0, '#8c5a00'], [1, '#ffe060']], b4: [[0, '#4a1a80'], [1, '#c890ff']], b5: [[0, '#0c5a5e'], [1, '#6ae8e0']], b6: [[0, '#7a1440'], [1, '#ff8cb4']], b7: [[0, '#40302a'], [1, '#e0c4a8']],
};
/** The tie of the tail and its joints; the mantle's hinges. */
export const TAIL = [P.h([0, 5.0, 1.6]), [0, 8.6, 34.2], [0, 8.6, 27.6]]; export const SASHEND = [3.6, -2.4, 22];
const WAIST = 23.6;

export function make({ ramps = {} } = {}) {
  const R0 = { ...RAMPS, ...ramps };
  const S = sculpture(R0); const T = person(S, P, R0); const E = elder(S, P, T); const { J } = P;
  const trunk = T.near(['root', 'chest']); const nk = T.near(['chest', 'neck']); const chest = only('chest'); const root = only('root');
  face(S, T, E);

  // ---- the tunic: deep teal to the thigh, gold laid over it in layers
  const legW = (p) => { const t = 0.75 * ss(20.5, 14, p[2]); const l = ss(-1.6, 1.6, p[0]); return [...trunk(p).map(([n, w]) => [n, w * (1 - t)]), ['legL', t * l], ['legR', t * (1 - l)]]; };
  const TB = [[11, 4.7, 3.7, 0.15], [14, 4.45, 3.45, 0.12], [18, 4.05, 3.05, 0.1], [WAIST - 1, 3.6, 2.55, 0.08], [26, 3.75, 2.65, 0], [29, 4.0, 2.75, 0], [31.4, 3.7, 2.3, 0.2], [33, 2.2, 1.9, 0.3]];
  const tf = T.garment('tunic', { lo: [-5.6, -4.8, 10.4], hi: [5.6, 5, 34.4], h: 0.24, tris: 760, whole: true, m: 'teal', hollow: 0.6, skin: legW, add: [[bell(TB), 0], [cone([0, 0.3, 31.6], [0, 0.2, 34], 1.75, 1.55), 0.6]], folds: (x, y, z) => 0.2 * ss(20, 13, z) * Math.sin(az(x, y) * 7 + 0.4),
    cut: (x, y, z) => Math.max(12.2 + 0.1 * Math.abs(x) - z, z - 33.9), paint: cloth('teal', { s: 0.56 }) });
  T.ring('tunic hem', tf, { z: 12.8, w: 0.42, t: 0.2, off: 0.04, n: 36, sides: 6, m: 'gold', s: 0.6, skin: legW });
  const on = (x, z, off = 0.1) => onto(tf, [x, -9, z], [0, 1, 0], off);
  // the collar of the tunic, and three layers crossing on the chest, their right over their left
  T.cuff('neck band', [0, 0.18, 33.6], [0, -0.05, 1], [1.72, 1.7], { w: 0.42, t: 0.2, n: 20, sides: 6, m: 'gold', s: 0.6, skin: nk });
  // the under one stops where the upper crosses it
  for (const o of [1, -1]) for (const [i, [d, m, w, sh]] of [[0, 'gold', 0.72, 0.58], [-0.86, 'white', 0.3, 0.74], [1.02, 'white', 0.24, 0.74]].entries()) {
    const P5 = o > 0 ? [[1.9 + d * 0.5, 31.7], [2.0 + d, 30.4], [1.2 + d * 0.95, 28.2], [0.15 + d * 0.9, 26.4]] : [[-1.9 - d * 0.5, 31.7], [-2.0 - d, 30.4], [-1.2 - d * 0.95, 28.2], [0.2 - d * 0.9, 26], [1.9 - d * 0.8, 23.9]];
    T.strap(`layer ${o}${i}`, null, P5.map(([x, z]) => on(x, z, (o < 0 ? 0.34 : 0.12) - 0.05 * i)), { w, t: 0.17, seg: o > 0 ? 8 : 11, dense: 12, sides: 5, m, s: sh, edge: 0.18, skin: chest }); }

  // the front panel: gold brocade with a teal field, from under the sash to the knee
  const panW = (p) => { const t = 0.7 * ss(20.5, 12, p[2]); return [['root', 1 - t], ['legL', t / 2], ['legR', t / 2]]; };
  const pan = (u, v, off = 0) => { const z = mix(22.4, 8.4 - 1.5 * (1 - Math.abs(u * 2 - 1)), v); const x = mix(-1, 1, u) * mix(1.7, 2.35, v); return [x, -mix(2.72, 4.05, ss(23, 12.5, z)) - 0.14 * Math.sin(v * 5) + 0.05 * x * x - off, z]; };
  const front = () => [0, -1, 0]; const slabP = (n, a0, a1, b0, b1, off, m, s, th = 0.2) => E.slab(n, { nu: 4, nv: 6, th, ao: 0.35, out: front, skin: panW, at: (u, v) => pan(mix(a0, a1, u), mix(b0, b1, v), off), paint: ({ face: f, w }) => ({ m: f === 'in' ? 'teal' : m, s: f === 'rim' ? s - 0.16 : f === 'in' ? 0.3 : s + 0.08 * Math.sin(w * 6) }) });
  slabP('panel', 0, 1, 0, 1, 0, 'gold', 0.6, 0.26); slabP('panel field', 0.15, 0.85, 0, 0.93, 0.17, 'teal', 0.5, 0.12);
  { const c = pan(0.5, 0.66, 0.24); T.ball('panel sun', c, 0.72, { m: 'gold', s: 0.7, flat: 0.25, seg: 12, rings: 4, skin: panW }); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const d = [Math.sin(a), 0, Math.cos(a)]; T.tube(`panel ray ${i}`, [add(c, mul(d, 0.85)), add(c, mul(d, 1.35))], { r: (t) => 0.2 * (1 - 0.8 * t), thick: 0.07, seg: 2, sides: 4, up: front(), m: 'gold', s: 0.74, skin: panW, ao: 0.1 }); } }

  // ---- the sash, broad, gathered; its knot and two ends on their left; three orbs
  const sf = T.garment('sash', { lo: [-5, -4, 21], hi: [5, 4, 26], h: 0.21, tris: 440, m: 'gold', skin: trunk, add: [[bell([[21, 4.15, 3.15, 0.08], [WAIST, 4.0, 3.0, 0.08], [26, 4.1, 3.05, 0.05]]), 0]], cut: (x, y, z) => Math.max(21.9 + 0.06 * x - z, z - 25.2 - 0.08 * x), folds: (x, y, z) => 0.14 * Math.sin(z * 4.4 + x * 0.5 + 0.5 * Math.sin(y * 1.3)), paint: cloth('gold', { s: 0.58, cav: 1.2 }) });
  T.strap('sash cord', sf, T.ringPts(sf, { z: 23.55, from: -44, to: 44, n: 12 }), { w: 0.26, t: 0.18, off: 0.1, seg: 14, dense: 12, sides: 5, m: 'teal', s: 0.56, skin: trunk });
  { const k0 = T.ringPts(sf, { z: 23.4, from: 54, to: 55, n: 1, off: 0.35 })[0]; const o = unit([k0[0], k0[1], 0]); T.ball('sash knot', k0, 0.95, { m: 'gold', out: o, flat: 0.65, s: 0.5, seg: 10, rings: 6, skin: root });
    for (const [i, [l, dx]] of [[8.8, 0.5], [6.6, -0.7]].entries()) { const X = unit([-o[1], o[0], 0]); const w = (p) => { const t = ss(23, 19, p[2]); return [['root', 1 - t], ['sashend', t]]; }; E.slab(`sash end ${i}`, { nu: 3, nv: 6, th: 0.2, ao: 0.35, out: () => o, skin: w, at: (u, v) => { const wd = mix(0.6, 1.25, v ** 0.7); return add(add(k0, mul(o, 0.35 + 0.15 * i + 0.9 * v + 0.12 * Math.sin(v * 8 + u * 5))), add(mul(X, dx * v * 1.6 + (u - 0.5) * wd * 1.7), [0, 0, -l * v + 0.35 * (u - 0.5)])); }, paint: ({ face: f, u, w: v }) => ({ m: v > 0.84 && v < 0.94 ? 'teal' : 'gold', s: f === 'in' ? 0.3 : (f === 'rim' ? 0.74 : 0.56 + 0.16 * Math.sin(u * 8 + v * 4)) }) }); } }
  for (const [i, [a, gem, metal]] of [[28, 'gem', 'copper'], [0, 'gem2', 'steel'], [-28, 'gem3', 'copper']].entries()) { const [q] = T.ringPts(sf, { z: 22.0, from: a, to: a + 1, n: 1, off: 0.52 }); T.orb(`orb${i}`, q, 0.98, { out: unit([q[0], q[1] * 1.2, 0.15]), gem, metal, skin: root }); }

  mantle(S, T, E, { trunk, chest, nk });

  // ---- arms: teal sleeves, a gold bracer, white gloves without fingers
  for (const s of SIDES) {
    const o = sg(s); const e = E.sleeve(s, { m: 'teal', r: [1.62, 1.42, 1.38, 1.2], ball: [1.75, 1.8, 1.7], tris: 400, base: 0.56, end: 0.75 }); const d = E.dir[s].fo; const fore = only(`fore${s}`);
    E.plate(`bracer ${s}`, J.elbow[s], d, { h0: 1.4, h1: 3.9, r0: 1.66, r1: 1.42, side: o, m: 'gold', sk: fore, dip: -0.35, belly: 0.1, base: 0.46, nu: 14 });
    T.cuff(`bracer edge ${s}`, add(e, mul(d, 0.15)), d, 1.4, { w: 0.24, t: 0.2, m: 'white', s: 0.76, n: 14, sides: 5, skin: fore });
    T.cuff(`glove cuff ${s}`, add(J.wrist[s], mul(d, -0.45)), d, 0.98, { w: 0.55, t: 0.22, m: 'white', s: 0.74, n: 14, sides: 6, skin: fore });
    T.hand(s, { size: 1.06, tris: 460, wristR: 0.7, curl: s === 'L' ? [0.3, 0.38, 0.45, 0.5] : [0.16, 0.24, 0.32, 0.4], thumb: 0.35, paint: (p, n, { cav, ridge }) => (p[2] < 2.25 && !(p[0] > 0.95 && p[2] > 1.35) ? { m: 'white', s: 0.7 - 0.7 * cav + 0.25 * (ridge - 0.3) } : { m: 'skin', s: 0.8 - 0.8 * cav }) });
    const f = E.sleeves[s]; T.cuff(`arm band ${s}`, lerp3(J.shoulder[s], J.elbow[s], 0.72), E.dir[s].up, 1.6, { w: 0.3, t: 0.16, m: 'gold', s: 0.62, n: 12, sides: 4, skin: only(`arm${s}`) });
  }

  // ---- trousers and tall boots
  const hz = P.hipZ;
  T.garment('trousers', { lo: [-5.6, -3.4, 8], hi: [5.6, 3.6, 22.4], h: 0.24, tris: 420, whole: true, m: 'boot', add: [[ell([3.2, 2.2, 2.0], [0, 0.1, hz]), 0], ...SIDES.map((s) => [cone(J.hip[s], J.knee[s], 1.8, 1.42), 0.8]), ...SIDES.map((s) => [cone(J.knee[s], add(J.knee[s], [0, 0.2, -3]), 1.42, 1.3), 0.4])], cut: (x, y, z) => 8.8 - z, paint: cloth('boot', { s: 0.5 }) });
  for (const s of SIDES) {
    const b = T.boot(s, { top: 10.2, r: 1.62, r0: 1.18, toe: 0.98, wide: 1.02, len: 1.1, tris: 460, turn: 8, soleH: 0.6, soleOut: 0.14, m: 'boot', folds: (x, y, z) => 0.09 * ss(2, 3.2, z) * ss(6, 4.4, z) * Math.sin(z * 3.6 + y), paint: cloth('boot', { s: 0.52, ridge: 0.6 }) });
    const w = (q) => b.place.p(q); const sk = only(`shin${s}`); const ft = only(`foot${s}`);
    T.cuff(`boot top ${s}`, w([0, 0.1, 9.9]), [0, 0, 1], 1.72, { w: 0.55, t: 0.22, m: 'white', s: 0.74, n: 14, sides: 5, skin: sk }); T.cuff(`boot line ${s}`, w([0, 0.1, 9.15]), [0, 0, 1], 1.62, { w: 0.18, t: 0.2, m: 'gold', s: 0.64, n: 12, sides: 4, skin: sk });
    T.cuff(`boot ankle ${s}`, w([0, 0.1, 3.4]), [0, 0.25, 1], [1.3, 1.36], { w: 0.24, t: 0.16, m: 'gold', s: 0.6, n: 12, sides: 4, skin: sk });
    T.panel(`toe cap ${s}`, b.f, { lo: [-2.6, -5.4, 0], hi: [2.6, -1, 3], place: b.place, th: 0.14, tris: 130, skin: ft, m: 'gold', paint: (p, n, { ridge }) => ({ m: 'gold', s: 0.5 + 0.22 * n[2] + 0.3 * (ridge - 0.3) }), cut: (x, y, z) => Math.max(y + 2.75 - 0.12 * x * x, 0.4 - z) });
    T.strap(`boot seam ${s}`, null, [4.2, 5.4, 6.8, 8.2, 8.9].map((z) => onto(b.f, [0, -6, z], [0, 1, 0], 0.05)).map(b.place.p), { w: 0.2, t: 0.12, seg: 8, dense: 8, m: 'gold', s: 0.62, skin: sk });
  }
  return S.finish({ aoGain: 0.48, lift: 0.1, cull: 0.004 });
}
export const build = () => make();

// ---- the mantle (joints mantFL, FR, BL, BR; trainL, trainR under the back ones) ---------------------------------------------------------------------------
function mantle(S, T, E, { trunk, chest, nk }) {
  const base = hangW(trunk, 'mant', 22.5, 14.5);
  const W = (p) => { const t = ss(11, 5, p[2]); return base(p).flatMap(([n, w]) => (n.startsWith('mantB') ? [[n, w * (1 - t)], [n.replace('mantB', 'train'), w * t]] : [[n, w]])); };
  const BODY = [[-0.6, 8.0, 8.2, 2.4], [3, 7.5, 7.4, 2.0], [8, 6.7, 6.1, 1.25], [14, 5.75, 4.8, 0.65], [20, 5.0, 3.85, 0.35], [WAIST, 4.7, 3.45, 0.2], [28, 5.0, 3.5, 0.12], [31, 4.9, 3.05, 0.3], [32.6, 3.9, 2.65, 0.4], [33.6, 2.8, 2.3, 0.4]];
  const FOLD = (x, y, z) => { const a = az(x, y - 0.6); return ss(23, 8, z) * (0.5 * Math.sin(a * 6 + 0.8 + 0.5 * Math.sin(a * 2)) + 0.18 * Math.sin(a * 11 + 2)) + 0.08 * Math.sin(z * 1.6 + 2 * Math.sin(a * 2)); };
  const lo = [-9.4, -7, -1]; const hi = [9.4, 11.6, 34.4]; const g = field(lo, hi, 0.3); g.add(bell(BODY), 0); g.warp(lo, hi, FOLD);
  const gap = (z) => 1.55 + 0.75 * ss(33, 28, z) + 1.8 * ss(24, 7, z) ** 1.1; const hemZ = (a) => 2.4 + 4.2 * ((1 + Math.cos(a)) / 2) ** 0.8;
  const inside = (p) => g.at(...p) < -0.3;
  T.garment('mantle', { lo, hi, h: 0.28, tris: 2200, whole: true, m: 'white', hollow: 0.62, crease: 1.3, ao: 0.4, skin: W, add: [[bell(BODY), 0]], folds: FOLD, cut: (x, y, z) => Math.max(hemZ(az(x, y)) - z, z - 32.3, Math.min(gap(z) - Math.abs(x), -0.2 - y)),
    paint: (p, n, q) => (inside(p) ? { m: 'teal', s: 0.62 + 0.1 * n[2] } : cloth('white', { s: 0.66, cav: 0.85, ridge: 0.3 })(p, n, q)) });
  // gold on every edge: a broad band, a thin line running beside it
  for (const s of SIDES) { const o = sg(s); const zs = [7.0, 9, 11.5, 14, 17, 20, 23, 26, 28.6, 31, 32.4];
    const edge = (d, off) => zs.map((z) => onto(g, [o * (gap(z) + d), -11, z], [0, 1, 0], off));
    T.strap(`edge ${s}`, null, edge(0.42, 0.05), { w: 0.55, t: 0.22, seg: 18, dense: 24, sides: 6, m: 'gold', s: 0.6, edge: 0.24, skin: W }); T.strap(`edge line ${s}`, null, edge(1.2, 0.02), { w: 0.11, t: 0.09, seg: 18, dense: 24, sides: 3, m: 'gold', s: 0.62, skin: W }); }
  const HF = 38; T.ring('hem', g, { z: (a) => hemZ(a * DEG) + 0.5, from: HF, to: 360 - HF, n: 44, seg: 36, w: 0.58, t: 0.2, sides: 6, m: 'gold', s: 0.6, skin: W });
  T.ring('hem line', g, { z: (a) => hemZ(a * DEG) + 1.5, from: HF + 2, to: 358 - HF, n: 44, seg: 36, w: 0.11, t: 0.1, sides: 3, m: 'gold', s: 0.62, skin: W });
  // the great sun on the back of it
  const SC = [0, 13.6]; const rho = (x, z) => { const u = x - SC[0]; const v = z - SC[1]; const q = Math.hypot(u, v); const a = Math.atan2(u, v); const long = Math.cos(a * 8) > 0 ? 1 : 0.62; const w = 0.36 * (1 - (q - 1.75) / (1.75 * (long === 1 ? 1 : 0.62))); const near = Math.abs(((a * 8) / Math.PI + 16.5) % 1 - 0.5); const arc = (near * Math.PI * q) / 8; return Math.min(q - 1.3, Math.max(arc - w, 1.75 - q, q - 1.75 - 1.7 * long)); };
  T.panel('back sun', g, { lo: [-4, 1, 9.4], hi: [4, 9.6, 17.8], h: 0.16, th: 0.2, tris: 460, skin: W, ao: 0.2, crease: 0.4, paint: (p, n, { ridge }) => ({ m: 'gold', s: 0.6 + 0.3 * (ridge - 0.3) + 0.1 * n[2] }), cut: (x, y, z) => Math.max(rho(x, z), 1.4 - y) });

  // the collar stands up behind the head, open in front, teal inside
  const col = (u, v) => { const a = mix(38, 322, u) * DEG; const b = ((1 - Math.cos(a)) / 2) ** 0.8; const r = mix(4.75, 3.05, v ** 0.8); return [Math.sin(a) * r * 1.08, 0.55 - Math.cos(a) * r * (1 + 0.06 * b), mix(33.6 + 3.3 * b, 31.5, v)]; }; const cw = () => [['chest', 0.8], ['neck', 0.2]];
  E.slab('collar', { nu: 16, nv: 4, th: 0.3, ao: 0.4, skin: cw, whole: true, out: (p) => [p[0], p[1] - 0.5, -0.4], at: col, paint: ({ face: f, w }) => ({ m: f === 'in' ? 'teal' : 'white', s: f === 'in' ? 0.6 : 0.72 - 0.14 * w }) });
  const rim = (n, v, o2, r) => T.tube(n, Array.from({ length: 17 }, (_, i) => { const p = col(i / 16, v); return add(p, mul(unit([p[0], p[1] - 0.5, -0.4]), o2)); }), { r, thick: r * 0.8, seg: 20, sides: 5, m: 'gold', s: 0.62, up: (t) => { const p = col(t, v); return unit([p[0], p[1] - 0.5, 0.2]); }, skin: cw, whole: true });
  rim('collar edge', 0, -0.12, 0.27); rim('collar line', 0.32, 0.05, 0.1);
  for (const s of SIDES) { const u = s === 'L' ? 0 : 1; T.strap(`collar front ${s}`, null, [col(u, 0), col(u, 0.5), col(u, 1), onto(g, [sg(s) * (gap(31) + 0.42), -11, 31], [0, 1, 0], 0.1)], { w: 0.36, t: 0.24, seg: 8, dense: 8, m: 'gold', s: 0.6, skin: cw }); }

  // shoulders: two stiff layers over each sleeve
  for (const s of SIDES) { const o = sg(s); const c = add(P.J.shoulder[s], [-o * 0.15, 0, 0.35]); const u = unit([o * 0.72, 0, -0.7]);
    for (const [i, [h0, h1, r0, r1, k]] of [[0.9, 3.3, 2.1, 2.6, 0.62], [-0.8, 2.0, 1.15, 2.45, 0.42]].entries()) E.plate(`shoulder ${s}${i}`, c, u, { h0, h1, r0, r1, from: -112, to: 112, side: o, fwd: [0, -1, 0], m: 'white', trim: 'gold', sk: () => [['chest', 1 - k], [`arm${s}`, k]], dip: 0.75, belly: i ? 0.75 : 0.2, base: 0.62, nu: 12, nv: i ? 5 : 3, inner: !i, th: 0.24 }); }

  // the clasp: a sun as broad as a hand, and the cord that crosses to the other edge
  const cp = add(onto(g, [2.85, -11, 29.9], [0, 1, 0], 0.42), [0, 0, 0]); const co = unit([0.22, -1, 0.12]); const X = unit([1, 0.22, 0]); const Y = unit([0, 0.12, 1]);
  const far = onto(g, [-2.7, -11, 29.6], [0, 1, 0], 0.4); for (const d of [0, 0.7]) T.tube(`clasp cord ${d}`, [cp, [mix(cp[0], far[0], 0.33), -4.0, 28.9 - d], [mix(cp[0], far[0], 0.7), -4.0, 28.9 - d], far], { r: 0.17, seg: 10, sides: 5, m: 'gold', s: 0.6, up: [0, -1, 0], skin: chest });
  T.ball('clasp stud', far, 0.55, { m: 'gold', s: 0.62, flat: 0.55, seg: 10, rings: 5, skin: chest });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const d = add(mul(X, Math.sin(a)), mul(Y, Math.cos(a))); const l = i % 2 ? 1.95 : 2.35; T.tube(`clasp ray ${i}`, [add(cp, mul(d, 1.1)), add(cp, mul(d, 1.6)), add(cp, mul(d, l))], { r: (t) => 0.36 * (1 - 0.85 * t), thick: (t) => 0.16 * (1 - 0.5 * t), seg: 2, sides: 4, up: co, m: 'gold', s: 0.62, skin: chest, ao: 0.15 }); }
  T.ball('clasp', cp, 1.3, { out: co, flat: 0.42, seg: 14, rings: 5, skin: chest, ao: 0.1, paint: (q) => { const r = Math.hypot(q[0], q[1]); return { m: 'gold', s: r > 0.86 ? 0.42 : 0.6 + 0.25 * q[1] - 0.15 * q[0], glow: r < 0.5 ? 0.12 : 0 }; } }); T.cuff('clasp ring', add(cp, mul(co, 0.3)), co, 0.98, { w: 0.13, t: 0.14, m: 'gold', s: 0.8, n: 18, sides: 5, fwd: [0, 0, 1], skin: chest });

  // eight badges down the right lapel
  for (let i = 0; i < 8; i++) { const z = 28.5 - i * 0.98; const q = onto(g, [-(gap(z) + 0.42), -11, z], [0, 1, 0], 0.26); const n = unit([-0.3, -1, 0.05]); T.cuff(`badge rim ${i}`, q, n, 0.38, { w: 0.12, t: 0.12, m: 'white', s: 0.8, n: 7, sides: 3, fwd: [0, 0, 1], skin: W }); T.ball(`badge ${i}`, q, 0.38, { out: n, flat: 0.55, m: `b${i}`, s: 0.55, seg: [6, 5, 8, 4, 6, 8, 5, 6][i], rings: 3, skin: W, ao: 0.1 }); }
}

// ---- the face: long calm planes, gold eyes a little closed, a smile that has seen the end of the match --------------------------------------------------------
function face(S, T, E) {
  const { h, k } = P; const hd = only('head');
  T.head({ jaw: 1.05, chin: 1.1, cheek: 1.0, nose: 1.1, noseW: 1.14, blush: 0.4, neckR: 1.26, tris: 1600 });
  for (const s of SIDES) {
    E.eye(s, { x: 1.86, z: -0.34, w: 1.1, up: 0.68, dn: 0.66, tilt: 0.13, ir: [0.7, 0.84], lash: 0.21, wing: 0.24, fold: 0.26, foldS: 0.5, glow: 0.1 }); E.lines(s, { x: 3.24, z: -0.08, len: 0.32, bag: 0.045, bagZ: -1.3, nose: 0, tone: 0.44 });
    T.brow(s, { z: 1.62, tilt: 0.16, arch: 0.34, from: 0.85, to: 3.1, w: 0.2, tone: 0.56, m: 'hair' });
    T.cuff(`ear cuff ${s}`, h([sg(s) * 4.12, 0.15, -1.55]), [0.2 * sg(s), 0.2, 1], 0.4, { w: 0.2, t: 0.13, m: 'gold', s: 0.68, n: 10, sides: 4, skin: hd });
  }
  T.mouth({ w: 0.92, z: -2.7, curve: 0.2, skew: 0.05, th: 0.085, lower: false });
  T.strip('lip low', { joint: 'mouth', lift: 0.045 * k, m: 'lip', s: 0.6, n: 10, puff: 0.05, edge: (t) => { const x = mix(-0.62, 0.62, t); const q = Math.sin(Math.PI * t); return [[x, -2.76 - 0.3 * q], [x, -2.74 + 0.05 * q]]; } });

  // ---- hair: drawn back off the brow in long waves to one tie, then a tail as thick as an arm
  T.scalp({ front: 3.0, temple: 0.55, nape: -2.9, th: 0.42, s: 0.62, tris: 420 });
  const R = rng(19); const j = (a) => (R() * 2 - 1) * a; const TIE = [0, 5.0, 1.6]; const c = [0, 0.55, 0.75]; const onSkull = (p, l) => { const d = unit(sub(p, c)); const e = 1 / Math.hypot(d[0] / 4.3, d[1] / 4.72, d[2] / 4.55); return { p: add(c, mul(d, e + l)), n: unit([d[0] / 4.3, d[1] / 4.72, d[2] / 4.55]) }; };
  const lk = (n, path, o = {}) => T.lock(`hair ${n}`, { path, tone: j(0.05), T: 0.42, base: 0.54, end: 0.82, shine: 0.18, groove: 0.26, ...o });
  // the sweep: brushed up off the brow and straight back, uneven, leaning a little to the left
  const V = [[-98, 1.1, 0.1], [-79, 1.3, 0.3], [-59, 1.5, 0.08], [-38, 1.65, 0.36], [-15, 1.55, 0.14], [8, 1.75, 0.5], [32, 1.5, 0.18], [55, 1.6, 0.34], [77, 1.3, 0.08], [98, 1.1, 0.2]];
  for (const [i, [a, w, l]] of V.entries()) { const u = a / 98; const f = Math.max(0, Math.cos(a * DEG)); const p0 = T.scalpAt(a, 37 * f ** 0.7 + 1, -0.3); const q0 = mul(sub(p0.p, P.C), 1 / k); const up = (0.75 + l) * f ** 0.6 + 0.32; const s1 = u * 4.1 + 0.55 * f;
    lk(`sweep${i}`, [{ p: q0, n: p0.n }, onSkull([mix(q0[0], s1, 0.35), mix(-1.7, -3.5, f), mix(1.3, 4.3, f)], up * 0.48), onSkull([s1 * 0.96, mix(0.4, -1.4, f), mix(2.0, 5.2, f)], up), onSkull([s1 * 0.85, mix(2.2, 1.6, f), mix(2.1, 5.2, f)], up * 0.7 + 0.15), onSkull([s1 * 0.5, 4.0, mix(1.8, 3.8, f)], 0.42), { p: add(TIE, [u * 0.7, -0.35, 0.4 * f]), n: [u * 0.5, 0.6, 0.7] }], { W: w, seg: 13, full: 0.27, tip: 3, root: 0.3, ring: 0.32, sides: 6, tone: j(0.09) }); }
  // over it a crest of loose ends that the tie never caught, all flying back
  for (const [i, [x, y, z, w, l, up]] of [[-2.9, -1.9, 3.6, 0.8, 2.9, 0.2], [-1.6, -2.6, 4.5, 0.95, 3.4, 1.0], [0.1, -2.9, 4.7, 1.0, 3.9, 1.5], [1.7, -2.5, 4.5, 0.9, 3.5, 1.1], [3.1, -1.7, 3.5, 0.8, 2.8, 0.3], [0.6, 0.2, 5.2, 0.9, 3.2, 1.1]].entries()) { const m = onSkull([x * 1.05, y + 2.3, z + 0.6], 1.15 + 0.2 * up); const e = m.p;
    lk(`crest${i}`, [onSkull([x, y, z], 0.25), onSkull([x * 1.05, y + 1.1, z + 0.5], 0.95 + 0.2 * up), m, { p: add(e, [x * 0.1, l * 0.55, 0.1 + up * 0.15]), n: [x * 0.12, -0.15, 1] }, { p: add(e, [x * 0.16 + 0.2, l, up * 0.55]), n: [x * 0.12, -0.4, 1] }], { W: w, seg: 10, full: 0.42, tip: 1.6, root: 0.25, ring: 0.42 }); }
  for (let i = 0; i < 7; i++) { const a = -1 + i / 3; lk(`under${i}`, [[a * 3.9, mix(3.6, 0.9, Math.abs(a) ** 1.5), mix(-3.2, -1.5, Math.abs(a))], [a * 3.4, mix(4.4, 2.8, Math.abs(a)), -0.9], [a * 1.6, 5.0, 0.4]].map((p) => onSkull(p, 0.3)).concat([{ p: add(TIE, [a * 0.6, -0.3, -0.4]), n: [a, 1, 0] }]), { W: 1.0, seg: 8, tone: -0.06, root: 0.7, tip: 3 }); }
  // one long strand before each ear
  for (const s of SIDES) { const o = sg(s); lk(`strand ${s}`, [onSkull([o * 2.5, -3.2, 3.4], 0.1), { p: [o * 3.7, -3.7, 2.2], n: [o, -0.8, 0.2] }, { p: [o * 4.35, -2.9, 0.0], n: [o, -0.6, 0] }, { p: [o * 4.25, -2.7, -2.0], n: [o, -0.6, 0] }, { p: [o * 4.7, -2.5, -4.3], n: [o, -0.6, 0] }], { W: 0.44, T: 0.5, seg: 12, full: 0.35, tip: 1.5 }); }
  // the tie and the tail
  const tie = h(TIE); const out = unit([0, 0.92, 0.4]); T.cuff('tail ring', add(tie, mul(out, 0.45)), out, 1.32, { w: 0.62, t: 0.3, m: 'gold', s: 0.6, n: 18, sides: 6, skin: only('tail1') });
  T.ball('tail stud', add(tie, add(mul(out, 0.5), mul(unit([0, -0.4, 0.92]), 1.5))), 0.42, { out: [0, -0.3, 1], m: 'gem2', s: 0.55, flat: 0.6, seg: 8, rings: 4, skin: only('tail1') });
  const tw = (p, { t }) => { const a = ss(0.0, 0.12, t); const b = ss(0.28, 0.52, t); const d = ss(0.55, 0.85, t); return [['head', 1 - a], ['tail1', a * (1 - b)], ['tail2', a * b * (1 - d)], ['tail3', a * b * d]]; };
  for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2 + 0.3; const inner = i % 3 === 0 ? 0.45 : 1; const x = Math.sin(a) * inner; const y = Math.cos(a) * inner; const L = 1 - 0.13 * R(); const fl = 1 + 0.25 * j(1);
    const pts = [add(tie, [x * 0.7, -0.2, y * 0.7]), add(tie, [x * 1.35, 2.2, 0.9 + y * 1.25]), [x * 1.95, tie[1] + 3.6 + y * 1.1, tie[2] - 2.6 + y * 0.7], [x * 2.25 + 0.2, tie[1] + 3.3 + y * 1.35, tie[2] - 8.5 * L], [x * 1.9 * fl + 0.5, tie[1] + 3.1 + y * 1.3, tie[2] - 14.5 * L], [x * 1.3 + 0.9, tie[1] + 4.6 + y * 0.9, tie[2] - 19.5 * L]];
    lk(`tail${i}`, pts.map((p, q) => ({ p: mul(sub(p, P.C), 1 / k), n: q < 2 ? [x, 0.5, y + 0.3] : [x + 0.001, y, 0.12] })), { W: 1.12, T: 0.55, seg: 12, sides: 5, full: 0.4, tip: 1.7, root: 0.5, skin: tw, ring: 0.5, tone: j(0.09), base: 0.58, end: 0.86, ao: 0.3 }); }
}

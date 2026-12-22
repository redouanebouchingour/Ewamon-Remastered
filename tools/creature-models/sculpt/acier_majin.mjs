// Acier, Majin form: the four-armed sword golem turned to black volcanic stone, lava in its cracks.
//
// From the sprite: a barrel of cracked black stone on short bronze legs with grey claws; a black helm, a tall bronze
// crescent horn over its right brow and a short one on the left, a double slash of red for a visor; bronze horns on the
// upper shoulders; a red ring split by a crack in the chest and a red V at the neck; grey studs on every fist; and four
// black swords with red-hot edges: a leaf blade with red cloth strips (upper right), a hooked falchion on a red grip with
// a chain of red beads (upper left), a broad cross-hilted greatsword run through with lava (lower right), and a slab
// blade held point down (lower left; raised a little so it clears the ground the claws stand on).
//
// The stone is one idea: crack() cuts Voronoi cells into a field and lights most of the seams.
import { across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { pastBend } from './lib/parts.mjs';

const RAMPS = {
  stone: [[0, '#070505'], [0.22, '#1d1b1a'], [0.44, '#33312f'], [0.62, '#4c4947'], [0.82, '#7a7673'], [1, '#c0bab4']],
  bronze: [[0, '#241405'], [0.28, '#523517'], [0.55, '#86592a'], [0.8, '#c08c40'], [1, '#f4ce80']],
  lava: [[0, '#5a0c0a'], [0.28, '#c01f16'], [0.55, '#f5371f'], [0.8, '#ff7a46'], [1, '#ffe2b0']],
  steel: [[0, '#1c1a1a'], [0.35, '#55514f'], [0.65, '#98928e'], [0.88, '#d6d0ca'], [1, '#ffffff']],
};

const mir = (p) => [-p[0], p[1], p[2]];
const LR = (p) => ({ L: p, R: mir(p) });
const SIDES = [['L', 1], ['R', -1]];
export const J = {
  hip: LR([2.5, 0.2, 11.8]), knee: LR([4.7, -1.5, 8.6]), ankle: LR([4.9, 0.5, 5.8]),
  body: [0, 0.3, 12.6], chest: [0, 0.3, 15.4], head: [0, -0.2, 21.4],
};
/** The four arms: U the upper pair, D the lower. */
export const A = {
  U: { shoulder: { L: [4.9, 0.2, 21.4], R: [-4.9, 0.2, 21.4] }, elbow: { L: [10.4, 0.2, 22.2], R: [-9.3, 0.2, 23.4] }, wrist: { L: [13.0, -1.0, 25.4], R: [-9.4, -1.0, 27.4] } },
  D: { shoulder: { L: [4.6, 0.4, 17.6], R: [-4.6, 0.4, 17.6] }, elbow: { L: [10.8, 0.2, 13.8], R: [-7.6, 0.2, 12.8] }, wrist: { L: [15.6, -1.4, 17.2], R: [-12.4, -1.4, 12.6] } },
};
/** The swords: the way each blade points out of its fist, and the way its flat faces. */
export const SWORD = {
  UR: { dir: unit([0.52, -0.05, 0.85]), face: [0.1, -1, 0] }, UL: { dir: unit([-0.12, -0.05, 1]), face: [0.1, -1, 0] },
  DR: { dir: unit([-0.36, -0.1, 0.93]), face: [-0.05, -1, 0] }, DL: { dir: unit([-0.26, -0.3, -0.92]), face: [0.1, -1, 0.3] },
};
/** Each fist's own frame: x along the grip to the blade, y on from the forearm, z out of the back of the hand; `g` the middle of the grip. */
const K_ = 0.98;
const HAND = {};
for (const w of ['U', 'D']) for (const s of ['L', 'R']) {
  const { dir } = SWORD[w + s]; const a = A[w]; const fore = unit(sub(a.wrist[s], a.elbow[s]));
  const y = across(fore, dir); let z = cross(dir, y); if (z[1] > 0) z = mul(z, -1);
  HAND[w + s] = { X: dir, y, z, at: a.wrist[s], g: add(a.wrist[s], add(mul(y, 2.5 * K_), mul(z, -0.45 * K_))) };
}
J.cloth = add(HAND.UR.g, mul(SWORD.UR.dir, -3.6)); J.cloth2 = add(J.cloth, [-0.3, -0.1, -2.4]);
J.beads = add(HAND.UL.g, mul(SWORD.UL.dir, 9.6));

const one = (j) => () => [[j, 1]];
const RIGHT = placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]);

// ---- stone ---------------------------------------------------------------------------------------------------------------

const h3 = (i, j, k, n) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7 + n * 53.3) * 43758.5453; return s - Math.floor(s); };
/** Voronoi cells of size c: how far the point is from the seam between its two nearest, and whether that seam is lit. */
export function cell(p, c, seed) {
  const g = p.map((v) => v / c); const f = g.map(Math.floor); let d1 = 9; let d2 = 9; let a = 0; let b = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const q = [f[0] + i, f[1] + j, f[2] + k]; const d = Math.hypot(q[0] + 0.15 + 0.7 * h3(...q, seed) - g[0], q[1] + 0.15 + 0.7 * h3(...q, seed + 1) - g[1], q[2] + 0.15 + 0.7 * h3(...q, seed + 2) - g[2]);
    const id = h3(...q, seed + 3); if (d < d1) { d2 = d1; b = a; d1 = d; a = id; } else if (d < d2) { d2 = d; b = id; }
  }
  const pair = (a + b) * 7.31; return { gap: (d2 - d1) * c * 0.6, lit: pair - Math.floor(pair), tone: a };
}
/** Cuts the cells into a field, and paints it: dark seams, most of them running with lava. */
export function crack(S, name, f, { c = 2.8, seed = 1, lit = 0.7, m = 'stone', tone = 0, w = 0.115, where = null, carve = false, ...o }) {
  f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 0.6 || (carve && !where([x, y, z]))) return 0; const q = cell([x, y, z], c, seed); return -0.2 * ss(w * 2.4, 0, q.gap) + 0.16 * (q.tone - 0.5); });
  S.surface(name, f, {
    crease: 0.7, ao: 0.45, colour: 2.4, error: 0.055, ...o,
    paint: (p, n, { cav, ridge }) => {
      const q = cell(p, c, seed);
      const on = !where || where(p);
      if (q.gap < w && q.lit < lit && on) return { m: 'lava', s: 0.55, glow: 0.4 };
      return { m, s: 0.54 + tone + 0.18 * (q.tone - 0.5) - 0.7 * cav + 0.5 * (ridge - 0.2) + 0.2 * n[2] - (on ? 0.16 * ss(w * 2.2, w, q.gap) : 0) };
    },
  });
}
const horn = (S, name, pts, r, skin, { seg = 10, m = 'bronze', up = [0, -1, 0.2], tone = 0 } = {}) => S.sweep(name, {
  pts, seg, sides: 7, up, width: (t) => r * mix(0.8, 1, ss(0, 0.2, t)) * (1 - t ** 1.5) + 0.03, ao: 0.4, caps: false, paint: ({ t, a }) => ({ m, s: 0.34 + tone + 0.42 * t + 0.2 * Math.sin(a + 0.4) * (1 - t) }), skin,
});
/** A line of lava dropped onto a field. */
function vein(S, name, f, pts, w, skin, seg = 10, s = 0.5) {
  const on = Array.from({ length: seg + 1 }, (_, i) => { let p = spline(pts, i / seg); for (let k = 0; k < 8; k++) { const g = f.grad(...p, 0.4); p = sub(p, mul(g, f.at(...p))); } const g = f.grad(...p, 0.5); return { p: add(p, mul(g, 0.04)), g }; });
  S.sweep(name, { pts: on.map((q) => q.p), seg, sides: 5, up: (t) => on[Math.round(t * seg)].g, width: typeof w === 'function' ? w : () => w, thick: 0.16, ao: 0.1, caps: false, paint: ({ top }) => ({ m: 'lava', s: s + 0.15 * top, glow: 0.45 }), skin });
}

export function build() {
  const S = sculpture(RAMPS);
  torso(S); helm(S); legs(S); arms(S); swords(S);
  return S.finish({ aoGain: 0.75, lift: 0.14, cull: 0.004 });
}

const torsoW = (p) => { const k = ss(13.6, 16.4, p[2]); return [['body', 1 - k], ['chest', k]]; };

function torso(S) {
  const f = field([-7.6, -5.6, 11.6], [7.6, 5.4, 24], 0.19);
  f.add(ell([4.9, 3.9, 4.1], [0, 0.2, 18.0])); f.add(both(ell([2.5, 1.6, 2.0], [2.2, -2.7, 18.6])), 0.35); f.add(both(ell([2.6, 1.5, 2.4], [2.2, 2.7, 19.0])), 0.5);
  f.add(cone([0, 0.2, 15.6], [0, 0.2, 12.8], 3.2, 2.9), 0.9); f.add(both(ell([1.5, 1.2, 1.1], [1.4, -2.2, 14.6])), 0.3);
  f.add(cone([0, 0, 20.8], [0, -0.2, 22.6], 2.3, 1.9), 0.8); f.add(both(cone([1.4, 0.2, 21.6], [4.4, 0.3, 20.8], 1.5, 1.7)), 0.7);
  crack(S, 'torso', f, { tris: 4900, c: 2.9, seed: 3, skin: torsoW, where: (p) => p[1] > -2.4 || Math.hypot(p[0], p[2] - 17.6) > 2.7 });
  // the split ring in the breastbone, the V at the neck
  const c = [0, -4, 17.6]; const at = (a, r = 1.75) => add(c, [r * Math.sin(a), 0, r * 1.08 * Math.cos(a)]);
  for (const k of [1, -1]) vein(S, `ring ${k}`, f, Array.from({ length: 9 }, (_, i) => at(k * mix(0.16, Math.PI - 0.16, i / 8))), 0.27, one('chest'), 14);
  vein(S, 'ring crack', f, [[0.1, -4, 20.0], [-0.25, -4, 19.0], [0.25, -4, 18.2], [-0.15, -4, 17.3], [0.3, -4, 16.5], [0, -4, 15.4], [0.2, -4, 14.8]], 0.16, one('chest'), 12);
  for (const k of [1, -1]) vein(S, `collar ${k}`, f, [[0.1 * k, -3.6, 20.1], [1.2 * k, -3.2, 20.8], [2.4 * k, -2.4, 21.6]], 0.22, one('chest'), 6);
  // the belt: a ring of dressed stones
  const b = field([-5.4, -4.8, 9.4], [5.4, 4.8, 14.2], 0.18); const B = (a) => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
  b.add(rbox([1.6, 1.0, 1.75], [0, -3.0, 11.6], 0.35)); b.add(both(rbox([1.35, 0.95, 1.4], [2.75, -2.0, 12.0], 0.35, B(0.75))), 0.05); b.add(both(rbox([1.35, 0.95, 1.4], [3.35, 0.7, 12.0], 0.35, B(1.65))), 0.05);
  b.add(both(rbox([1.4, 0.9, 1.4], [1.7, 2.9, 12.0], 0.35, B(2.6))), 0.05); b.add(rbox([1.3, 1.0, 1.7], [0, 3.3, 11.6], 0.35), 0.05); b.add(cone([0, 0.2, 12.6], [0, 0, 11.0], 2.6, 1.9), 0.1);
  S.surface('belt', b, { tris: 900, crease: 0.6, ao: 0.5, paint: (p, n, { cav, ridge }) => ({ m: 'stone', s: 0.56 - 0.9 * cav + 0.6 * (ridge - 0.2) + 0.18 * n[2] }), skin: one('body') });
}

function helm(S) {
  const h = one('head'); const c = [0, -0.7, 23.2];
  const f = field([-3.8, -4.6, 19.4], [3.8, 3.6, 28], 0.14);
  f.add(ell([2.35, 2.5, 2.5], c)); f.add(cone([0, -0.4, 24.6], [0, 0.8, 26.6], 1.7, 0.45), 0.9);                 // a domed helm, drawn up to a point
  f.add(both(rbox([0.62, 1.35, 1.7], [1.62, -2.05, 21.8], 0.4, [unit([1, 0.35, 0]), unit([-0.35, 1, 0]), [0, 0, 1]])), 0.25);    // cheek plates
  f.add(cone([0, -2.9, 24.4], [0, -3.3, 21.0], 0.42, 0.3), 0.3);                                             // the nose guard
  f.add(both(cone([0.3, -3.1, 23.9], [2.3, -1.9, 24.9], 0.42, 0.5)), 0.25);
  f.add(cone([0, -1.4, 22.4], [0, -1.5, 20.6], 1.75, 1.5), 0.3); f.sub(both(cone([0.72, -3.4, 22.3], [0.66, -3.3, 20.4], 0.34, 0.26)), 0.14);                                         // the dark behind the bars
  crack(S, 'helm', f, { tris: 2100, c: 2.6, seed: 12, crease: 0.55, error: 0.025, colour: 1.6, whole: true, skin: h, where: (p) => p[1] > -0.8, carve: true, tone: 0.04 });
  // the visor: a slash of red across the brow, and its echo above
  vein(S, 'visor', f, [[-2.1, -3.0, 22.3], [-0.9, -3.8, 22.9], [0.5, -3.8, 23.5], [2.3, -2.6, 24.3]], (t2) => 0.34 * Math.sin(Math.PI * (0.06 + 0.88 * t2)) ** 0.6, h, 12, 0.6);
  vein(S, 'visor echo', f, [[-0.7, -3.6, 23.9], [0.4, -3.6, 24.4], [1.7, -2.8, 25.0]], (t2) => 0.18 * Math.sin(Math.PI * (0.06 + 0.88 * t2)) ** 0.6, h, 8, 0.5);
  // the crescent over the right brow, the short horn on the left
  horn(S, 'crescent', [[0.2, -3.2, 23.0], [-1.8, -3.0, 23.6], [-2.7, -1.9, 25.0], [-2.3, -1.2, 26.8], [-1.0, -1.1, 28.4], [-0.6, -1.1, 29.8]], 0.78, h, { seg: 16 });
  horn(S, 'crescent low', [[-0.4, -3.35, 23.0], [-1.7, -3.2, 22.3], [-2.6, -2.6, 21.4]], 0.5, h, { seg: 7 });
  horn(S, 'short horn', [[1.7, -1.8, 24.4], [2.7, -1.6, 25.1], [2.9, -1.4, 26.3], [2.4, -1.2, 27.4]], 0.6, h, { seg: 9 });
}

function legs(S) {
  const h = J.hip.L; const k = J.knee.L; const a = J.ankle.L;
  const f = field([0.2, -5, 4.0], [8.6, 4.6, 14], 0.19);
  f.add(cone(h, k, 1.95, 1.85)); f.add(cone(add(k, [0, 0.1, -0.7]), [4.9, 0.3, 5.6], 1.75, 2.25), 0.1); f.add(ell([1.75, 1.4, 1.5], add(k, [0.1, -0.7, 0.1])), 0.08);
  f.sub(rbox([9, 9, 3], [4, 0, 1.55], 0.1), 0.15);
  const w = (s) => (p) => { const q = s === 'R' ? mir(p) : p; const b = pastBend(q, k, sub(k, h), sub(a, k), 0.8); return [[`leg${s}`, 1 - b], [`shin${s}`, b]]; };
  const foot = field([1.6, -6.6, 3.6], [8.4, 3.4, 7.4], 0.16);
  foot.add(ell([1.9, 2.0, 1.3], [4.95, 0.0, 5.3])); foot.add(ell([1.8, 1.8, 1.0], [5.0, -1.7, 5.1]), 0.5); foot.sub(rbox([9, 9, 2], [5, 0, 2.35], 0.05), 0.12);
  const stone = field(f.lo, f.hi, f.h); stone.v.set(f.v);
  for (const [s, m] of SIDES) {
    f.v.set(stone.v); crack(S, `leg ${s}`, f, { tris: 1150, c: 2.4, seed: 21, m: 'bronze', tone: 0.04, w: 0.1, place: m > 0 ? null : RIGHT, skin: w(s) });
    S.surface(`foot ${s}`, foot, { tris: 260, place: m > 0 ? null : RIGHT, ao: 0.4, paint: (p, n, { cav }) => ({ m: 'stone', s: 0.44 - 0.6 * cav + 0.2 * n[2] }), skin: one(`foot${s}`) });
    for (const o of [-1.25, 0, 1.25]) horn(S, `claw ${s}.${o}`, [[(5.0 + o) * m, -2.4, 5.4], [(5.05 + o * 1.25) * m, -3.9 - (o ? 0 : 0.4), 5.5], [(5.1 + o * 1.45) * m, -5.2 - (o ? 0 : 0.5), 4.75], [(5.1 + o * 1.5) * m, -5.9 - (o ? 0 : 0.5), 4.4]], 0.74, one(`foot${s}`), { m: 'steel', seg: 7, tone: 0.12 });
  }
}

function arms(S) {
  // a fist in its own frame: x to the thumb side (up the grip), y along the forearm, z out of the back of the hand
  const fist = field([-3.4, -2.4, -3.2], [3.4, 5.6, 2.8], 0.17);
  fist.add(rbox([1.65, 1.5, 1.05], [0, 1.7, 0], 0.6)); fist.add(cone([0, -0.2, 0], [0, 0.6, 0], 1.3, 1.4), 0.4);
  for (let i = 0; i < 4; i++) { const x = 1.32 - i * 0.88; const y = 3.1; const q = [[x, y - 0.8, 0.7], [x, y, 0.75], [x, y + 0.9, -0.3], [x, y - 0.1, -1.5], [x, y - 1.2, -1.35]]; for (let j = 0; j < 4; j++) fist.add(cone(q[j], q[j + 1], 0.55, 0.52), 0.08); }
  fist.add([cone([1.8, 1.0, -0.4], [1.95, 2.6, -1.35], 0.72, 0.64), cone([1.95, 2.6, -1.35], [0.9, 3.3, -2.0], 0.62, 0.5)], 0.15);
  for (const [w, t] of [['U', ''], ['D', '2']]) for (const [s, m] of SIDES) {
    const a = A[w].shoulder[s]; const e = A[w].elbow[s]; const r = A[w].wrist[s]; const H = HAND[w + s];
    const lo = [0, 1, 2].map((k) => Math.min(a[k], e[k], r[k]) - 3); const hi = [0, 1, 2].map((k) => Math.max(a[k], e[k], r[k]) + 3);
    const f = field(lo, hi, 0.19); const R = w === 'U' ? [2.35, 1.5, 1.6] : [1.8, 1.45, 1.6];
    f.add(ell([R[0], R[0] * 0.96, R[0]], a)); f.add(cone(lerp3(a, e, 0.2), lerp3(a, e, 0.9), R[1] * 1.05, R[1]), 0.15); f.add(ell([R[2] * 1.02, R[2] * 1.02, R[2] * 1.02], e), 0.12); f.add(cone(lerp3(e, r, 0.12), lerp3(e, r, 1.02), R[2], R[2] * 0.92), 0.12);
    const aw = (p) => { const b = pastBend(p, e, sub(e, a), sub(r, e), 0.9); return [[`arm${t}${s}`, 1 - b], [`fore${t}${s}`, b]]; };
    crack(S, `arm ${w}${s}`, f, { tris: 1500, c: 2.6, seed: 31 + (w === 'U' ? 0 : 7) + (s === 'L' ? 0 : 3), skin: aw });
    const hand = one(`hand${t}${s}`);
    S.surface(`fist ${w}${s}`, fist, { place: placeAt(H.at, [H.X, H.y, H.z], K_), tris: 560, crease: 0.5, ao: 0.4, error: 0.03, skin: hand, paint: (p, n, { cav, ridge }) => ({ m: 'stone', s: 0.5 - 0.9 * cav + 0.4 * (ridge - 0.2) + 0.12 * n[2] }) });
    // the studs on its knuckles
    for (const x of [1.05, 0, -1.05]) { const P = placeAt(H.at, [H.X, H.y, H.z], K_); const c = P.p([x, 3.0, 1.15]); const n = P.n(unit([0, 0.35, 1])); S.sweep(`stud ${w}${s}.${x}`, { pts: [add(c, mul(n, -0.3)), add(c, mul(n, 0.15)), add(c, mul(n, 0.42))], seg: 2, sides: 6, up: H.X, width: (q) => 0.46 * (1 - q * q) + 0.04, ao: 0.2, caps: false, paint: ({ t: q }) => ({ m: 'steel', s: 0.55 + 0.4 * q }), skin: hand }); }
    // bronze horns on the upper shoulders, half with the arm
    if (w === 'U') { const sk = () => [['chest', 0.55], [`arm${s}`, 0.45]]; horn(S, `shoulder horn ${s}`, [add(a, [0.5 * m, -0.5, 1.6]), add(a, [1.3 * m, -0.7, 2.9]), add(a, [1.5 * m, -0.7, 4.2]), add(a, [1.1 * m, -0.7, 5.2])], 0.85, sk, { seg: 8 }); horn(S, `shoulder horn b ${s}`, [add(a, [-1.1 * m, -1.0, 1.5]), add(a, [-0.8 * m, -1.4, 2.6]), add(a, [-0.9 * m, -1.4, 3.8])], 0.66, sk, { seg: 7 }); }
  }
}

// ---- the swords ----------------------------------------------------------------------------------------------------------

/** Distance to a polygon in the plane, negative inside. */
function poly(P, x, y) {
  let d = 1e9; let s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0]; const ey = P[j][1] - P[i][1]; const wx = x - P[i][0]; const wy = y - P[i][1]; const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t)); const a = y >= P[i][1]; const b = y < P[j][1]; const c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * d;
}
/**
 * A blade in its sword's frame: x across it, y out of its flat, z up from the grip. `P` its outline, `T` half its
 * thickness, `hot(x, z, d)` how red it runs there (0..1).
 */
function blade(S, name, P, T, place, skin, hot, tris) {
  const xs = P.map((p) => p[0]); const zs = P.map((p) => p[1]);
  const lo = [Math.min(...xs) - 0.5, -T - 0.5, Math.min(...zs) - 0.5]; const hi = [Math.max(...xs) + 0.5, T + 0.5, Math.max(...zs) + 0.5];
  const f = field(lo, hi, 0.155); const k = 0.95; const n = 1 / Math.hypot(1, k);
  f.add({ lo, hi, d: (x, y, z) => { const d = poly(P, x, z); return Math.max(Math.abs(y) - T, (d + Math.abs(y) * k) * n); } });
  S.surface(name, f, { place, tris, crease: 0.4, error: 0.02, colour: 2.2, ao: 0.25, whole: true, skin, paint: (p, nn, { ridge }) => { const d = poly(P, p[0], p[2]); const h = hot(p[0], p[2], d); return h > 0.02 ? { m: 'lava', s: 0.28 + 0.42 * h, glow: 0.38 * h } : { m: 'stone', s: 0.34 + 0.5 * ss(-0.75, 0, d) + 0.3 * (ridge - 0.2) + 0.05 * Math.sin(p[2] * 1.7 + p[0]) }; } });
}
const jag = (z, a = 1) => a * (0.5 * Math.sin(z * 3.1) + 0.35 * Math.sin(z * 7.3 + 1) + 0.25 * Math.sin(z * 1.3 + 2));

function swords(S) {
  const frame = (k) => { const z = SWORD[k].dir; const y = mul(across(SWORD[k].face, z), -1); return placeAt(HAND[k].g, [cross(y, z), y, z]); };   // y points away from the viewer
  const bar = (name, pts, r, skin, paint, seg = 6, sides = 8) => S.sweep(name, { pts, seg, sides, up: [0, -1, 0.1], width: typeof r === 'function' ? r : () => r, ao: 0.35, paint, skin });
  const grip = (P, a, b, r, m, tone = 0) => [[a, b].map((z) => P.p([0, 0, z])), r, ({ t, a: g }) => ({ m, s: 0.42 + tone + 0.2 * Math.sin(t * 26 + g) + 0.18 * Math.sin(g + 1) })];
  const ball = (name, P, z, r, skin, m = 'steel') => bar(name, [P.p([0, 0, z - r]), P.p([0, 0, z]), P.p([0, 0, z + r])], (t) => r * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) + 0.03, skin, ({ a }) => ({ m, s: 0.42 + 0.3 * Math.sin(a + 0.6) }), 6, 7);

  { // upper right: a leaf blade, its right edge red; bronze grip, two strips of red cloth
    const P = frame('UR'); const h = one('handR'); const g = grip(P, -4.0, 2.2, 0.42, 'bronze', 0.1); bar('grip A', g[0], g[1], h, g[2], 12);
    blade(S, 'blade A', [[-0.75, 1.9], [0.75, 1.9], [1.35, 4.6], [1.75, 7.4], [1.6, 9.8], [0.9, 12.0], [0.0, 13.8], [-0.9, 11.6], [-1.6, 9.0], [-1.7, 6.8], [-1.3, 4.4]], 0.42, P, h, (x, z, d) => (x > 0.0 && d > -0.62 - 0.3 * jag(z) ? 1 - 0.6 * ss(0, -0.8, d) : 0), 620);
    ball('pommel A', P, -4.2, 0.55, h, 'bronze');
    [[-0.5, 0], [0.35, 1]].forEach(([o, i]) => S.sweep(`cloth ${i}`, { pts: [J.cloth, add(J.cloth, [o * 1.4, -0.2, -1.2]), add(J.cloth, [o * 2.2 - 0.3, 0.1, -3.4 - i * 0.4]), add(J.cloth, [o * 2.6, -0.2, -5.4 - i * 1.6])], seg: 9, sides: 5, up: [0, -1, 0], round: 0.4, width: (t) => 0.62 * (0.7 + 0.5 * t) * (t > 0.92 ? 0.6 : 1), thick: 0.14, ao: 0.3, paint: ({ t, side }) => ({ m: 'lava', s: 0.36 + 0.16 * Math.sin(t * 9 + side * 3) }), skin: (p, { t }) => { const k = ss(0.05, 0.3, t); const b = ss(0.4, 0.75, t); return [['handR', 1 - k], ['cloth1', k * (1 - b)], ['cloth2', k * b]]; } }));
  }
  { // upper left: a hooked falchion, its left edge red; a red-wrapped grip, a chain of beads from its back to the pommel
    const P = frame('UL'); const h = one('handL'); const g = grip(P, -4.6, 2.4, 0.46, 'lava', -0.12); bar('grip B', g[0], g[1], h, g[2], 14); ball('pommel B', P, -4.9, 0.62, h);
    blade(S, 'blade B', [[1.5, 2.3], [1.5, 9.6], [1.25, 11.2], [0.5, 12.4], [0.25, 14.8], [-1.0, 13.9], [-1.9, 12.0], [-2.1, 9.6], [-1.7, 7.0], [-1.55, 4.2], [-1.9, 3.0], [-1.7, 1.7], [-0.9, 1.9], [-0.7, 2.6]], 0.46, P, h, (x, z, d) => (x < 0.1 && d > -0.6 - 0.28 * jag(z + 3) ? 1 - 0.6 * ss(0, -0.8, d) : 0), 700);
    const run = [[1.35, 0, 9.6], [2.9, 0, 7.4], [3.9, 0, 4.0], [3.9, 0, 0.4], [2.9, 0, -2.4], [0.9, 0, -4.4]].map((p) => P.p(p));
    const sk = one('beads'); S.sweep('bead string', { pts: run, seg: 16, sides: 3, up: [0, -1, 0], width: () => 0.1, ao: 0.1, caps: false, paint: () => ({ m: 'lava', s: 0.2 }), skin: sk });
    for (let i = 0; i < 13; i++) { const u = 0.04 + (i / 12) * 0.92; const c = spline(run, u); const d = unit(sub(spline(run, u + 0.02), spline(run, u - 0.02))); S.sweep(`bead ${i}`, { pts: [add(c, mul(d, -0.36)), c, add(c, mul(d, 0.36))], seg: 2, sides: 5, up: [0, -1, 0], width: (t) => 0.36 * Math.sin(Math.PI * (0.12 + 0.76 * t)), ao: 0.15, caps: false, paint: ({ a }) => ({ m: 'lava', s: 0.46 + 0.22 * Math.sin(a), glow: 0.1 }), skin: sk }); }
  }
  { // lower right: a broad greatsword with a crossbar, lava running down its middle
    const P = frame('DR'); const h = one('hand2R'); const dark = ({ a }) => ({ m: 'steel', s: 0.26 + 0.22 * Math.sin(a + 0.6) }); bar('grip C', [-4.6, 0, 3].map((z) => P.p([0, 0, z])), 0.46, h, dark, 5); ball('pommel C', P, -4.9, 0.7, h);
    bar('crossbar', [-3.9, -1.5, 0, 1.5, 3.9].map((x) => P.p([x, 0, 2.5 + 0.03 * x * x])), (t) => 0.42 + 0.14 * Math.cos((t - 0.5) * 5), h, dark, 8, 7); for (const x of [-3.9, 3.9]) { const c = P.p([x, 0, 2.95]); const d = P.n([1, 0, 0]); bar(`crossbar knob ${x}`, [add(c, mul(d, -0.6)), c, add(c, mul(d, 0.6))], (t) => 0.62 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) + 0.03, h, dark, 4, 7); }
    blade(S, 'blade C', [[-2.05, 3.0], [2.05, 3.0], [2.2, 10], [2.3, 15.4], [1.4, 17.2], [-0.4, 18.4], [-2.2, 16.6], [-2.25, 10]], 0.55, P, h, (x, z, d) => { const m = Math.abs(x - 0.55 * jag(z * 0.55) - 0.25); const w = 0.42 + 0.28 * jag(z * 0.8 + 4); const v = Math.abs(x + 1.25 - 0.35 * jag(z * 0.9 + 9)) < 0.17 || Math.abs(x - 1.45 - 0.3 * jag(z * 1.1 + 2)) < 0.15; return m < w ? 1 - 0.5 * (m / w) : v ? 0.45 : d > -0.22 ? 0.02 : 0; }, 900);
  }
  { // lower left: a slab blade, point down: a red groove and a red edge; a square guard
    const P = frame('DL'); const h = one('hand2L'); const g = grip(P, -4.2, 2, 0.44, 'lava', -0.12); bar('grip D', g[0], g[1], h, g[2], 12); ball('pommel D', P, -4.5, 0.66, h);
    const b = field([-3, -1.6, 1.0], [3, 1.6, 4.2], 0.17); b.add(rbox([2.1, 0.85, 0.7], [0, 0, 2.5], 0.2)); S.surface('guard', b, { place: P, tris: 150, ao: 0.3, whole: true, paint: (p, n, { ridge }) => ({ m: 'steel', s: 0.34 + 0.6 * (ridge - 0.15) + 0.12 * n[1] }), skin: h });
    blade(S, 'blade D', [[-1.6, 2.9], [1.6, 2.9], [1.5, 11.6], [0.5, 14.0], [-1.5, 12.2]], 0.5, P, h, (x, z, d) => (x < -0.4 && d > -0.52 ? 1 : Math.abs(x - 0.55 - 0.06 * jag(z)) < 0.24 && z < 11.6 ? 0.55 : 0), 560);
  }
}

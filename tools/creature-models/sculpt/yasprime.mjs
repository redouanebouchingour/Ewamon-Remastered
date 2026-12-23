// Yasprime (Fighting, the last of Yahit's line): Yaschamp, champion of the world, and dressed for it. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: the same jackal, darker, every muscle cut deeper, a tuft at each elbow, three gold hoops in each ear; a red headband whose tails end in gold
// fringe, a green star on the lower one; a red cloth wound round neck and shoulders, its end blowing out to his left; a red cape, dark within, that hangs
// behind his arms to the ground in two halves and leaves back and seat bare; a gold chain with a pendant; red bands edged in gold on the upper arms; red gloves with
// gold cuffs and a gold Y in a ring; a title belt: a great gold plate with a lion's head, wings and a Y, red stones, a buckle at the back; black trunks: a map of the
// world between GLOBAL and CHAMPION on the right thigh, YASCHAMP, the Dutch flag and WBC on the left; tall black boots laced in red, piped, tipped and soled in gold.
// The stance is the game's: facing -Y, hands on hips, exactly as his younger self.
//
// Body, face and stance are `jackal` in sculpt/yaschamp.mjs; here is what a title brings.
import { DEG, across, add, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, pushMesh, sideOf } from './lib/kit.mjs';
import { chain } from './necrion.mjs';
import { EYES, FLAG, GLOVE, J as BASE, JAW, LIGHT, RAMPS as YOUNG, TAILS, jackal, stamp, tailW, trunkW } from './yaschamp.mjs';

const RAMPS = {
  ...YOUNG,
  fur: [[0, '#180803'], [0.2, '#38190a'], [0.4, '#5e3418'], [0.58, '#805028'], [0.75, '#a06c36'], [0.9, '#c28c48'], [1, '#e2b06a']],
  black: [[0, '#040406'], [0.3, '#0e1014'], [0.55, '#1c1f26'], [0.75, '#363c46'], [0.9, '#5a626e'], [1, '#8c94a0']],
  red: [[0, '#38050a'], [0.2, '#6c0c14'], [0.42, '#a4161c'], [0.62, '#cc2628'], [0.82, '#e84a40'], [1, '#ff9484']],
  lining: [[0, '#180306'], [0.4, '#420a10'], [0.75, '#6e161a'], [1, '#9c2a28']],
  gold: [[0, '#40200a'], [0.25, '#84501a'], [0.5, '#c08630'], [0.72, '#e8b44c'], [0.9, '#ffdc88'], [1, '#fff2c4']],
  tan: [[0, '#321c0c'], [0.4, '#70502c'], [0.7, '#a07a46'], [1, '#d0ae74']],
  green: [[0, '#0c2c10'], [0.6, '#1c6628'], [1, '#3c9444']],
  sea: [[0, '#1c4c8c'], [0.6, '#3c84c8'], [1, '#84bce8']], land: [[0, '#1c5c20'], [0.6, '#48a03c'], [1, '#8ccc6c']],
};
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export { EYES, JAW };
export const SCARF = [[[3.6, 3.2, 29.4], [7.6, 4.4, 30.0], [11.6, 5.8, 29.2], [15.4, 7.4, 27.6], [18.4, 9.0, 26.6]], [[3.4, 3.6, 28.4], [7.8, 5.0, 28.4], [11.8, 6.6, 26.4], [15.4, 8.2, 23.4], [17.6, 9.4, 20.6]]];
export const J = { ...BASE, cape: lr([7.6, 5.0, 27.6]), cape2: lr([11.6, 7.4, 15.6]), scarf: [[4.4, 3.6, 29.2], [11.0, 5.8, 28.0]] };
const one = (j) => () => [[j, 1]];
const metal = (tone = 0, m = 'gold', lit = (n) => n) => (p, n, { cav = 0, ridge = 0.28 } = {}) => { const l = dot(lit(n), LIGHT); return { m, s: 0.5 + tone + 0.3 * l + 0.2 * ss(0.8, 0.95, l) - 0.7 * cav + 0.3 * (ridge - 0.28) }; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const B = jackal(S, { cut: 1.35, tuft: true, band: 'red', shoe: boot, fine: 0.63, hem: 0.98, bare: { leg: 340 }, glove: { laces: false, tris: 700 }, sheen: 0.16 });
  belt(S, B); cape(S); scarf(S); necklace(S, B); armBands(S, B); for (const s of SIDES) gloveTrim(S, s); hoops(S); tailTrim(S); patches(S, B.shorts);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.003 });
}

/** A line of metal or cord through `pts`; closed ones step over their own start. */
const line = (S, name, pts, w, skin, { m = 'gold', s = 0.6, seg = null, thick = w, up = [0, 0, 1], sides = 5, closed = false, ao = 0.25 } = {}) => {
  const q = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : pts; const n = q.length - 1;
  S.sweep(name, { pts: q, seg: seg ?? n * 2, sides, up, caps: !closed, whole: true, ao, ease: closed ? (u) => (1 + u * (n - 2)) / n : (u) => u, width: typeof w === 'function' ? w : () => w, thick, paint: ({ n: N }) => ({ m, s: s + 0.3 * dot(N, LIGHT) + 0.12 * ss(0.8, 0.95, dot(N, LIGHT)) }), skin: typeof skin === 'function' ? skin : one(skin) });
};
/** A fringe along an edge at(u): threads in little bundles, every other one darker, falling along dir(u). */
function fringe(S, name, at, dir, { n, L, W, skin, face = [0, -1, 0] }) {
  const v = []; const T = [];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n; const p = at(u); const d = unit(dir(u)); const t = unit(sub(at(Math.min(1, u + 0.02)), at(Math.max(0, u - 0.02)))); const f = unit(cross(t, d)); const l = L * (0.86 + 0.22 * ((i * 0.618) % 1)); const w = W * 0.56; const sk = skin(p, u); const s = 0.52 + 0.2 * (i % 2);
    for (const q of [1, -1]) { const o = v.length; const N = mul(f, q); for (const [x, y] of [[-w, 0], [w, 0], [-w * 0.8, l], [w * 0.8, l]]) v.push({ p: add(add(p, mul(t, x)), add(mul(d, y - 0.12), mul(f, 0.1 * q))), n: unit(add(N, mul(t, x > 0 ? 0.5 : -0.5))), m: 'gold', s: s - (y > 0 ? 0.0 : 0.22) + 0.12 * Math.abs(dot(N, face)) - (q < 0 ? 0.06 : 0), ao: 0.3, skin: sk }); T.push(o, o + 1, o + 3, o, o + 3, o + 2); }
  }
  for (let i = 0; i < T.length; i += 3) if (dot(cross(sub(v[T[i + 1]].p, v[T[i]].p), sub(v[T[i + 2]].p, v[T[i]].p)), v[T[i]].n) < 0) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
  const from = S.M.idx.length; pushMesh(S, name, v, T, 0.3); S.M.keep.push([from, S.M.idx.length]);
}

/** Tall boots: black leather, gold piping round the top and down the front, gold toe caps, heels and soles, red laces. */
function boot(S, s, Q) {
  const f = field([-4.0, -7.4, -0.3], [4.0, 4.4, 9.2], 0.19);
  const [a, k] = [BASE.ankle[s], BASE.knee[s]]; const w = sub(k, a); const inQ = [dot(w, Q.n([1, 0, 0])), dot(w, Q.n([0, 1, 0])), w[2]]; const A = [0, 0, a[2]]; const at = (t) => add(A, mul(inQ, t)); const rim = at(0.66); const ax = unit(inQ);
  f.add(ell([2.35, 4.0, 1.8], [0, -1.8, 1.6])); f.add(ell([2.25, 2.4, 1.5], [0, -4.1, 1.4]), 0.6); f.add(ell([2.1, 1.9, 1.8], [0, 1.6, 1.6]), 0.6); f.add(cone([0, 0.2, 2.0], at(0.1), 2.35, 2.45), 0.8); f.add(cone(at(0.1), at(0.76), 2.45, 3.25), 0.6);
  f.and({ d: (x, y, z) => dot(sub([x, y, z], rim), ax) }, 0.2); f.sub(cone(at(0.5), at(1.1), 2.5, 3.1), 0.2);
  f.add({ lo: [-3.1, -7, 0], hi: [3.1, 4.2, 1], d: (x, y, z) => Math.max((Math.hypot(x / 2.7, (y + 1.5) / 5.2) - 1) * 2.6, Math.abs(z - 0.38) - 0.38) }, 0.05); f.sub(rbox([9, 12, 3], [0, 0, -3], 0.05), 0.1);
  const W = (p) => { const u = ss(2.8, 4.4, p[2]); return [[`foot${s}`, 1 - u], [`shin${s}`, u]]; };
  S.surface(`boot ${s}`, f, { tris: 1000, place: Q, crease: 0.7, ao: 0.42, colour: 1.5, error: 0.025, whole: true, skin: W, paint: (p, n, i) => {
    const gold = p[2] < 0.74 || (p[1] < -4.7 && p[2] < 2.2) || (p[1] > 1.7 && p[2] < 2.9) || dot(sub(p, rim), ax) > -0.62; return gold ? metal(-0.04, 'gold', Q.n)(p, n, i) : { m: 'black', s: 0.44 + 0.3 * dot(Q.n(n), LIGHT) - 0.6 * i.cav + 0.1 * ss(0.4, 0.9, Math.abs(n[0])) }; } });
  // laces up the front, gold piping on both sides of them
  const front = (x, t) => { const c = t < 0 ? [x, -2.2 + t * -2.0, 6] : null; if (c) { let z = 6; while (z > 0 && f.at(x, c[1], z) > 0) z -= 0.05; return Q.p([x, c[1], z + 0.1]); } const m = at(t); let y = m[1] - 6; while (y < m[1] && f.at(x, y, m[2]) > 0) y += 0.05; return Q.p([x, y - 0.1, m[2]]); };
  [-0.6, 0.02, 0.2, 0.38].forEach((t, i) => { for (const q of [1, -1]) line(S, `lace ${s}${i}${q}`, [front(-0.8 * q, t), front(0, t + 0.05), front(0.8 * q, t + 0.1)], 0.17, W, { m: 'red', s: 0.6, seg: 2, sides: 4, up: Q.n([0, -1, 0.4]) }); });
  for (const q of [1, -1]) line(S, `piping ${s}${q}`, [0.04, 0.2, 0.36, 0.52, 0.64].map((t) => front(1.25 * q, t)), 0.17, W, { seg: 6, sides: 4, up: Q.n([0, -1, 0.2]) });

}

/** The title: a leather strap with studs, a buckle at the back, and the plate. */
function belt(S, { trunk, shorts }) {
  const Z = 16.1; const both = { at: (x, y, z) => Math.min(trunk.at(x, y, z), shorts.at(x, y, z)) }; const ring = (z, k) => Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; const d = [Math.sin(a), -Math.cos(a), 0]; let r = 12; while (r > 2 && both.at(d[0] * r, 0.8 + d[1] * r, z) > 0) r -= 0.04; return [d[0] * (r + k), 0.8 + d[1] * (r + k), z]; });
  const mid = ring(Z, 0.12); const out = (t) => { const p = spline([mid[23], ...mid, mid[0], mid[1]], t); return unit([p[0], p[1] - 0.8, 0.02]); }; const sk = (p) => [['body', ss(20, 16, p[2])], ['chest', 1 - ss(20, 16, p[2])]];
  S.sweep('belt', { pts: [mid[23], ...mid, mid[0], mid[1]], seg: 48, sides: 8, up: out, round: 0.35, caps: false, whole: true, ao: 0.4, ease: (u) => (1 + u * 24) / 26, width: () => 1.45, thick: 0.42, paint: ({ side: x, n }) => (Math.abs(x) > 0.75 ? { m: 'gold', s: 0.56 + 0.25 * dot(n, LIGHT) } : { m: 'tan', s: 0.5 + 0.26 * dot(n, LIGHT) }), skin: sk });
  for (const [i, a] of [52, 74, 118, 146, 214, 242, 286, 308].entries()) { const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; let r = 12; while (r > 2 && both.at(d[0] * r, 0.8 + d[1] * r, Z) > 0) r -= 0.04; const c = [d[0] * (r + 0.42), 0.8 + d[1] * (r + 0.42), Z]; stud(S, `stud ${i}`, c, d, 0.62, i % 2 ? 'gold' : 'red', sk); }
  // the buckle
  let y = 9; while (y > 1 && both.at(-1.0, y, Z) > 0) y -= 0.04; const bk = (x, z) => [-1.0 + x, y + 0.55 - 0.02 * x * x, Z + z]; line(S, 'buckle', [[-1.7, -1.5], [0, -1.7], [1.7, -1.5], [1.9, 0], [1.7, 1.5], [0, 1.7], [-1.7, 1.5], [-1.9, 0]].map(([x, z]) => bk(x, z)), 0.34, sk, { closed: true, seg: 24, up: [0, 1, 0] }); line(S, 'prong', [bk(-1.6, 0), bk(0.4, 0), bk(2.0, 0)], 0.2, sk, { seg: 3, up: [0, 1, 0] });
  plate(S, both, sk);
}
function stud(S, name, c, d, r, m, skin) {
  const x = across([0, 0, 1], d); const y = cross(d, x); const g = (k, l, R) => Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return { p: add(add(c, mul(d, l)), add(mul(x, Math.cos(a) * R), mul(y, Math.sin(a) * R))), n: unit(add(mul(d, k), add(mul(x, Math.cos(a)), mul(y, Math.sin(a))))) }; });
  const v = []; const T = []; const rings = [[0.2, 0, r, 'gold', 0.5], [0.8, 0.22, r * 0.8, 'gold', 0.72], [0.5, 0.2, r * 0.62, m, 0.5], [2, 0.42, r * 0.36, m, 0.78], [9, 0.46, 0.01, m, 0.92]];
  rings.forEach(([k, l, R, mm, s]) => { for (const q of g(k, l, R)) v.push({ ...q, m: mm, s: s + 0.2 * dot(q.n, LIGHT), ao: 0.2, skin: skin(q.p) }); }); for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { const a = i * 9 + j; T.push(a, a + 1, a + 10, a, a + 10, a + 9); }
  for (let t = 0; t < T.length; t += 3) if (dot(cross(sub(v[T[t + 1]].p, v[T[t]].p), sub(v[T[t + 2]].p, v[T[t]].p)), add(d, v[T[t]].n)) < 0) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  pushMesh(S, name, v, T, 0.2);
}
/** The great plate: a domed gold shield with a rope rim; on it wings, a lion's head and the Y, all in relief. */
function plate(S, both, skin) {
  let y0 = 0; for (let z = 13.6; z < 19.4; z += 0.4) { let y = -12; while (y < 0 && both.at(0, y, z) > 0) y += 0.04; y0 = Math.min(y0, y); } const P = placeAt([0, y0 - 0.1, 16.3], [[1, 0, 0], [0, Math.cos(0.1), Math.sin(0.1)], [0, -Math.sin(0.1), Math.cos(0.1)]]); const oct = (x, z, k) => Math.max(Math.abs(x) - 3.7 * k, Math.abs(z) - 3.0 * k, (Math.abs(x) + Math.abs(z)) * 0.707 - 3.9 * k); const face = (x, z) => -0.75 + 0.05 * x * x + 0.03 * z * z;
  const f = field([-4.6, -2.6, -4], [4.6, 1.6, 4], 0.12); f.add({ lo: [-4.2, -2, -3.6], hi: [4.2, 1.2, 3.6], d: (x, y, z) => Math.max(oct(x, z, 1), face(x, z) - y, y - 0.6 - 0.05 * x * x) * 0.9 }); f.add({ lo: [-4.3, -2.2, -3.8], hi: [4.3, 1, 3.8], d: (x, y, z) => (Math.hypot(oct(x, z, 0.93), y - face(x, z)) - 0.3) * 0.9 }, 0.08);
  const at = (x, z, k = 0) => [x, face(x, z) - k, z]; const bar = (pts, r0, r1 = r0, lift = 0.05) => { for (let i = 0; i + 1 < pts.length; i++) f.add(cone(at(...pts[i], lift), at(...pts[i + 1], lift), mix(r0, r1, i / Math.max(1, pts.length - 1)), mix(r0, r1, (i + 1) / Math.max(1, pts.length - 1))), 0.06); };
  bar([[-0.95, -0.25], [0, -1.25]], 0.3); bar([[0.95, -0.25], [0, -1.25]], 0.3); bar([[0, -1.25], [0, -2.2]], 0.32); bar([[-0.45, -2.3], [0.45, -2.3]], 0.17); bar([[-1.3, -0.15], [-0.65, -0.15]], 0.16); bar([[0.65, -0.15], [1.3, -0.15]], 0.16);
  for (const o of [1, -1]) for (const [a, b, c] of [[[0.9, -1.9], [1.9, -1.75], [2.7, -1.2]], [[1.0, -1.5], [2.1, -1.2], [3.0, -0.4]], [[1.15, -1.05], [2.1, -0.6], [2.95, 0.45]], [[1.3, -0.6], [1.95, 0.05], [2.6, 1.2]], [[1.4, -0.1], [1.7, 0.6], [2.0, 1.7]]]) bar([[a[0] * o, a[1]], [b[0] * o, b[1]], [c[0] * o, c[1]]], 0.36, 0.03);   // wings
  f.add(ell([0.95, 0.6, 0.95], at(0, 1.2, 0.1)), 0.05); for (let i = 0; i < 11; i++) { const g = mix(-150, 150, i / 10) * DEG; f.add(cone(at(Math.sin(g) * 0.85, 1.2 + Math.cos(g) * 0.82, 0.05), at(Math.sin(g + 0.15) * 1.25, 1.2 + Math.cos(g + 0.15) * 1.2, 0), 0.34, 0.17), 0.05); }   // the lion: a mane of rays
  f.add(ell([0.42, 0.42, 0.5], at(0, 1.02, 0.5)), 0.12); f.sub(ell([0.14, 0.3, 0.12], at(0.36, 1.45, 0.62)), 0.04); f.sub(ell([0.14, 0.3, 0.12], at(-0.36, 1.45, 0.62)), 0.04); f.sub(ell([0.3, 0.2, 0.06], at(0, 0.78, 0.92)), 0.04);
  S.surface('plate', f, { tris: 1500, place: P, crease: 0.4, ao: 0.3, colour: 1.5, error: 0.016, whole: true, skin, paint: (p, n, i) => { const high = face(p[0], p[2]) - p[1]; const flat = high < 0.1 && oct(p[0], p[2], 0.93) < -0.4 && n[1] < -0.5; return flat ? { m: 'gold', s: 0.3 + 0.16 * dot(P.n(n), LIGHT) - 0.3 * i.cav } : metal(0.1, 'gold', P.n)(p, n, i); } });
}

/** The cape's two halves: hung from the shoulders behind the arms, open over the back and the seat, closing again behind the calves. */
export const CAPE = {
  O: [[8.4, 4.8, 28.4], [10.6, 7.0, 23.4], [14.4, 7.4, 17.4], [17.6, 4.4, 10.6], [19.6, -0.4, 3.0]], I: [[5.4, 5.0, 28.6], [7.4, 7.0, 22.6], [8.6, 7.8, 16.6], [7.4, 9.4, 10.4], [0.9, 11.4, 5.6]],
  at(u, v, o = 1) {
    const a = spline(CAPE.O, v); const b = spline(CAPE.I, v); const c = lerp3(a, b, u); const d = unit([c[0], c[1] + 2, 0]); const full = ss(0.05, 0.9, v); const fold = Math.sin(u * 15 + 1.4 * v + 0.6) + 0.45 * Math.sin(u * 27 + 2);
    const out = Math.sin(Math.PI * u) * mix(0.3, 4.6, v) + 0.62 * full * fold; const p = add(c, mul(d, out)); return [o * p[0], p[1], p[2] - (v > 0.8 ? (v - 0.8) * 5 * 0.5 * Math.sin(Math.PI * u * 1.1) * -1 : 0) + 0.25 * full * fold * v];
  },
};
function cape(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const nu = 16; const nv = 10; const at = (u, v) => CAPE.at(Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v)), o);
    const skin = (p, v) => { const a = ss(0.02, 0.24, v); const b = ss(0.36, 0.72, v); return [['chest', 1 - a], [`cape1${s}`, a * (1 - b)], [`cape2${s}`, a * b]]; };
    const v = []; const T = []; const e = 0.01;
    for (const face of [1, -1]) {
      const from = v.length;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const [a, b] = [i / nu, j / nv]; const p = at(a, b); let n = unit(cross(sub(at(a + e, b), at(a - e, b)), sub(at(a, b + e), at(a, b - e)))); if (dot(n, [p[0], p[1] + 3, 0]) < 0) n = mul(n, -1); const f = Math.sin(a * 15 + 1.4 * b + 0.6) + 0.45 * Math.sin(a * 27 + 2);
        const N = mul(n, face); v.push({ p: add(p, mul(N, 0.13)), n: N, m: face > 0 ? 'red' : 'lining', s: face > 0 ? 0.56 + 0.24 * dot(N, LIGHT) + 0.12 * f * ss(0, 0.4, b) : 0.56 - 0.14 * f * ss(0, 0.4, b) + 0.2 * (1 - b), ao: face > 0 ? 0.35 : 0.2, skin: skin(p, b) });
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = from + j * (nu + 1) + i; T.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1); }
    }
    for (let t = 0; t < T.length; t += 3) if (dot(cross(sub(v[T[t + 1]].p, v[T[t]].p), sub(v[T[t + 2]].p, v[T[t]].p)), v[T[t]].n) < 0) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
    const from = S.M.idx.length; pushMesh(S, `cape ${s}`, v, T, 0.35); S.M.keep.push([from, S.M.idx.length]);
    line(S, `hem ${s}`, Array.from({ length: 15 }, (_, i) => at(i / 14, 0.985)), 0.3, (p) => skin(p, 1), { seg: 18, sides: 4, up: [0, 1, 0.2] }); fringe(S, `fringe ${s}`, (u) => at(u, 1), (u) => add([0, 0, -1], mul(sub(at(u, 1), at(u, 0.9)), 0.35)), { n: 34, L: 1.5, W: 0.8, skin: (p) => skin(p, 1) });
    // the edges, piped in gold down the outside
    line(S, `edge ${s}`, Array.from({ length: 9 }, (_, i) => at(0, i / 8)), 0.2, (p, { t }) => skin(p, t), { seg: 14, up: [o, 0, 0], sides: 4 });
  }
}

/** The cloth round his neck: folds across the shoulders, two ends on the wind. */
function scarf(S) {
  const roll = [[-4.2, -5.0, 26.7], [-6.2, -0.2, 29.6], [-4.6, 3.6, 30.0], [0, 4.9, 29.6], [4.6, 3.8, 29.9], [6.2, -0.2, 29.6], [4.3, -5.0, 26.7]]; const c = [0, 0, 26.6];
  S.sweep('scarf', { pts: roll, seg: 24, sides: 14, round: 0.9, whole: true, ao: 0.45, up: (t) => unit(add(unit(sub(spline(roll, t), c)), [0, 0, 0.5])), width: (t) => 0.5 + 1.75 * Math.sin(Math.PI * t) ** 0.6, thick: (t) => 0.4 + 1.0 * Math.sin(Math.PI * t) ** 0.6, bump: (t, a) => 0.13 * Math.sin(a * 5 + 3.5 * Math.sin(t * 5)) * (Math.sin(a) > -0.3 ? 1 : 0), paint: ({ n, a, t }) => ({ m: 'red', s: 0.5 + 0.26 * dot(n, LIGHT) + 0.16 * Math.sin(a * 5 + 3.5 * Math.sin(t * 5)) }), skin: one('chest') });
  const W = (t) => { const a = ss(0.03, 0.2, t); const b = ss(0.4, 0.7, t); return [['chest', 1 - a], ['scarf1', a * (1 - b)], ['scarf2', a * b]]; };
  SCARF.forEach((pts, i) => {
    const up = (t) => unit([0.25, -0.8, 0.7 + 0.4 * Math.sin(t * 8 + i)]); const w = (t) => spline1([1.4, 1.9, 2.1, 2.2, 2.3], t); S.sweep(`scarf end ${i}`, { pts, seg: 14, sides: 10, round: 0.35, up: (t) => up(t), whole: true, ao: 0.35, width: w, thick: 0.3, bump: (t, a) => 0.1 * Math.sin(a * 8 + t * 4), paint: ({ n, side: x, t }) => ({ m: 'red', s: 0.56 + 0.26 * dot(n, LIGHT) + 0.13 * Math.sin(x * 7 + t * 5) }), skin: (p, { t }) => W(t) });
    end(S, `scarf fringe ${i}`, pts, up, w(1), 11, 1.7, () => W(1));
  });
}
/** Gold fringe across the end of a ribbon. */
function end(S, name, pts, up, w, n, L, skin) { const tan = unit(sub(spline(pts, 1), spline(pts, 0.97))); const u = across(up(1), tan); const b = cross(tan, u); const c = spline(pts, 1); line(S, `${name} cord`, [add(c, mul(b, -w)), c, add(c, mul(b, w))], 0.26, skin, { seg: 3, up: u }); fringe(S, name, (q) => add(c, mul(b, mix(-w, w, q))), () => add(tan, [0, 0, -0.35]), { n, L, W: (2 * w) / n * 1.05, skin }); }

function necklace(S, { trunk }) {
  const sk = (p) => trunkW(p); const on = (x, z, k) => { let y = -12; while (y < 3 && trunk.at(x, y, z) > 0) y += 0.04; return [x, y - k, z]; }; const m = on(0, 23.4, 0.6); const end0 = { L: on(4.3, 26.3, 0.6), R: on(-4.3, 26.3, 0.6) };
  for (const s of SIDES) { const o = sideOf(s); const way = [[4.3, 26.3], [3.5, 25.2], [2.6, 24.5], [1.6, 24.0], [0.6, 23.7]].map(([x, z]) => on(o * x, z, 0.3)); for (let i = 0; i < 4; i++) chain(S, `chain ${s}${i}`, way[i], way[i + 1], [0, 0, 0], 2, 'chest', 'chest', 0.66);   // laid over the breast, a pair of links at a time
     stud(S, `clasp ${s}`, add(end0[s], [0, 0.1, 0.4]), unit([sideOf(s) * 0.25, -1, 0.3]), 0.95, 'gold', sk); }
  stud(S, 'pendant', add(m, [0, 0.05, -0.3]), unit([0, -1, 0.25]), 1.15, 'white', sk); line(S, 'drop', [add(m, [0, 0, -1.2]), add(m, [0, -0.05, -1.7]), add(m, [0, 0, -2.3])], (t) => 0.42 * Math.sin(Math.PI * mix(0.15, 0.96, t)) + 0.02, sk, { seg: 4, up: [0, -1, 0] });
}

/** Red bands, edged in gold, round the upper arms: laid on the muscle itself. */
function armBands(S, { arms }) {
  for (const s of SIDES) {
    const f = arms[s]; const [a, e] = [BASE.shoulder[s], BASE.elbow[s]]; const ax = unit(sub(e, a)); const x = across([0, -1, 0], ax); const y = cross(ax, x); const c = lerp3(a, e, 0.62); const skin = one(`arm${s}`);
    const ring = (d, k) => Array.from({ length: 16 }, (_, i) => { const g = (i / 16) * Math.PI * 2; const r = add(mul(x, Math.cos(g)), mul(y, Math.sin(g))); const o = add(c, mul(ax, d)); let l = 6; while (l > 1 && f.at(...add(o, mul(r, l))) > 0) l -= 0.05; return add(o, mul(r, Math.max(l, 2.3) + k)); });
    const mid = ring(0, 0.06); S.sweep(`arm band ${s}`, { pts: [mid[15], ...mid, mid[0], mid[1]], seg: 32, sides: 8, round: 0.4, caps: false, whole: true, ao: 0.35, ease: (u) => (1 + u * 16) / 18, up: (t) => { const p = spline([mid[15], ...mid, mid[0], mid[1]], t); return across(sub(p, c), ax); }, width: () => 0.8, thick: 0.3, paint: ({ n, side: q }) => (Math.abs(q) > 0.72 ? { m: 'gold', s: 0.64 + 0.28 * dot(n, LIGHT) } : { m: 'red', s: 0.52 + 0.28 * dot(n, LIGHT) }), skin });
  }
}

/** Gold on the gloves: two cords round the cuff, a ring on the back of the hand with the Y in it. */
function gloveTrim(S, s) {
  const P = GLOVE[s]; const k = 0.66; const skin = one(`hand${s}`); const v = (a, b, c) => P.p([a * k, b * k, c * k]);
  for (const [i, [y, r, w]] of [[-2.6, 3.72, 0.34], [-0.6, 3.42, 0.3]].entries()) line(S, `cuff ${s}${i}`, Array.from({ length: 14 }, (_, j) => { const g = (j / 14) * Math.PI * 2; return v(Math.cos(g) * r, y, Math.sin(g) * r); }), w, skin, { closed: true, seg: 18, sides: 4, up: P.n([0, 1, 0]) });
  const z = (x, y) => 0.5 + 4.2 * Math.sqrt(Math.max(0, 1 - (x / 4.7) ** 2 - ((y - 5.6) / 4.9) ** 2)) + 0.16; const on = (x, y) => v(x, y, z(x, y)); const O = [0, 5.2]; const up = P.n([0, 0, 1]);
  line(S, `ring ${s}`, Array.from({ length: 16 }, (_, j) => { const g = (j / 16) * Math.PI * 2; return on(O[0] + Math.cos(g) * 2.35, O[1] + Math.sin(g) * 2.35); }), 0.24, skin, { closed: true, seg: 20, sides: 4, up });
  // the sign stands upright on a glove that points at the ground
  const d = unit([dot([0, 0, 1], P.n([1, 0, 0])), dot([0, 0, 1], P.n([0, 1, 0]))].concat(0)); const e = [-d[1], d[0]]; const q = (a, b) => on(O[0] + d[0] * b + e[0] * a, O[1] + d[1] * b + e[1] * a);
  for (const [i, l] of [[[0, 0], [-1.15, 1.25]], [[0, 0], [1.15, 1.25]], [[0, 0.1], [0, -1.55]]].entries()) line(S, `y ${s}${i}`, [q(...l[0]), q((l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2), q(...l[1])], 0.26, skin, { seg: 3, up });
}

/** Three gold hoops in the outer edge of each ear. */
function hoops(S) {
  for (const s of SIDES) { const o = sideOf(s); const X = (p) => add(BASE.ear[s], [o * p[0], p[1], p[2]]); const pts = [X([-0.3, 0.2, -1.4]), X([0.1, 0.1, 1.0]), X([0.7, 0.3, 3.4]), X([1.35, 0.5, 6.2])];
    for (const [i, [t, w]] of [[0.44, 1.7], [0.57, 1.55], [0.7, 1.15]].entries()) { const c = add(spline(pts, t), [o * w * 0.78, w * 0.5, 0]); const r = 0.62 - 0.08 * i; line(S, `hoop ${s}${i}`, Array.from({ length: 8 }, (_, j) => { const g = (j / 8) * Math.PI * 2; return add(c, [o * 0.8 * Math.cos(g) * r, 0.6 * Math.cos(g) * r - 0.5 * Math.sin(g) * r * 0.3, Math.sin(g) * r]); }), 0.17, `ear${s}`, { closed: true, seg: 9, sides: 4, up: [0, 0.6, 0.2] }); } }
}

/** The headband's tails end in gold; the lower one carries the green star. */
function tailTrim(S) {
  const upOf = (i) => (t) => unit([0.3 * Math.sin(t * 7 + i), -0.75, 0.65 + 0.35 * Math.sin(t * 9 + i * 2)]);
  TAILS.forEach((q, i) => end(S, `band fringe ${i}`, q, upOf(i), 1.6, 8, 1.4, () => tailW(null, 1)));
  const t = 0.7; const c = spline(TAILS[1], t); const tan = unit(sub(spline(TAILS[1], t + 0.03), spline(TAILS[1], t - 0.03))); const u = across(upOf(1)(t), tan); const b = cross(tan, u);
  for (const f of [1, -1]) { const at = (g) => add(add(c, mul(u, 0.24 * f)), add(mul(tan, Math.sin(g) * 1.15), mul(b, -Math.cos(g) * 1.15))); for (let i = 0; i < 5; i++) line(S, `star ${f}${i}`, [at((i / 5) * Math.PI * 2 + Math.PI), at(((i + 2) / 5) * Math.PI * 2 + Math.PI)], 0.15, () => tailW(null, t), { m: 'green', s: 0.5, seg: 1, sides: 4, up: mul(u, f), thick: 0.08 }); }
}

// ---- the patches on his trunks -------------------------------------------------------------------------------------------

const FONT = { A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'], G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['#', '#', '#', '#', '#'], L: ['#..', '#..', '#..', '#..', '###'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'], O: ['###', '#.#', '#.#', '#.#', '###'], P: ['##.', '#.#', '##.', '#..', '#..'], S: ['.##', '#..', '.#.', '..#', '##.'], W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'], Y: ['#.#', '#.#', '.#.', '.#.', '.#.'] };
const word = (w) => Array.from({ length: 5 }, (_, r) => [...w].map((c) => FONT[c][r]).join('.'));
const MAP = ['SSSSSSSSSSSSSSSS', 'SLLLSLSSLLLLLLSS', 'SLLLLSSLLLLLLLLS', 'SSLLSSSLLSLLLLSS', 'SSSLSSSLLLSLLSSS', 'SSSLLSSSLLSSLSSS', 'SSSLLSSSLSSSSLLS', 'SSSLSSSSLSSSSLLS', 'SSSSSSSSSSSSSSSS'];
function patches(S, f) {
  const gold = { '#': ['gold', 0.82] }; const T = { at: [-5.5, -7, 11.9], right: [1, 0, -0.3], up: [0.3, 0, 1], skin: trunkW };
  stamp(S, 'global', f, { ...T, shift: [0.4, 1.3], lift: 0.18, w: 2.6, rows: word('GLOBAL'), key: gold }); stamp(S, 'map', f, { ...T, w: 3.0, rows: MAP, key: { S: ['sea', 0.6], L: ['land', 0.6] } }); stamp(S, 'champion', f, { ...T, shift: [-0.1, -1.4], w: 3.4, rows: word('CHAMPION'), key: gold });
  const L = { at: [5.3, -7, 11.9], right: [1, 0, 0.05], up: [-0.05, 0, 1], skin: trunkW }; stamp(S, 'yaschamp', f, { ...L, shift: [-0.5, 1.15], lift: 0.18, w: 3.1, rows: word('YASCHAMP'), key: gold }); stamp(S, 'flag', f, { ...L, shift: [-1.1, -0.2], w: 1.9, ...FLAG });
  const w = word('WBC'); const n = w[0].length; const pad = (r) => `W${r.replace(/\./g, 'W')}W`; stamp(S, 'wbc', f, { ...L, up: [-0.2, 0, 1], shift: [1.05, -0.2], w: 1.85, rows: ['W'.repeat(n + 2), ...w.map(pad), 'W'.repeat(n + 2)], key: { W: ['white', 0.72], '#': ['ink', 0.2] } });
}
export default { build, J };

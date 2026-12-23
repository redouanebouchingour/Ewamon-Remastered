// Trenchtusk (Ground / Steel, Scraphog rebuilt as a war machine): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: the boar as a tank. A back of three great riveted bands, each sliding under the one before it, and a rump plate, brass seams running over them; flanks hung with armour in two courses, a brass line through the upper one, ribs of
// pipe under it; four pillar legs in brass cuffs, pistons at the ankles, clawed feet of iron; a helmet of a head slung low in front, a brass keel over its crown, two slanting yellow slits for eyes; two tusks a side out of brass sockets: a great
// segmented crescent of bright steel that sweeps out and up, a shorter blade under it; on the shoulders a turret with battlements and one glowing slit; an exhaust for a tail. Everything soot-grey, worn pale on the edges.
// The stance is the game's: facing -Y, square on its four feet. No trunk: the old model had one, neither drawing does.
//
// Every plate is made of flat faces (`Forge`): one tone each, a worn edge round it, rivets in its corners.
import { DEG, add, across, clamp, cross, dot, ell, field, len, lerp3, mix, mul, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, pushMesh, sideOf } from './lib/kit.mjs';
import { glassEye, inkLine } from './shiveruff.mjs';
import { FEET, fourLegs } from './tuskling.mjs';

const RAMPS = {
  iron: [[0, '#070505'], [0.18, '#181412'], [0.36, '#2b2522'], [0.54, '#403832'], [0.72, '#5e534a'], [0.88, '#877969'], [1, '#bdae98']],
  steel: [[0, '#1c1916'], [0.2, '#403a36'], [0.42, '#6c645e'], [0.62, '#948a80'], [0.82, '#c0b4a4'], [1, '#f2e6d0']],
  ember: [[0, '#3a0a02'], [0.4, '#b83c06'], [1, '#ffa030']],
  brass: [[0, '#241503'], [0.22, '#5a3a08'], [0.44, '#966410'], [0.64, '#cc9018'], [0.84, '#f0b82e'], [1, '#ffe28a']],
  soot: [[0, '#070606'], [0.4, '#1a1716'], [0.75, '#332e2b'], [1, '#5a524b']],
  amber: [[0, '#a85a00'], [0.45, '#f29c04'], [0.8, '#ffc820'], [1, '#ffec90']],
  ink: [[0, '#050404'], [1, '#2a2420']],
  white: [[0, '#c0a898'], [1, '#ffffff']],
};

// ---- the forge ----------------------------------------------------------------------------------------------------------

/**
 * Collects flat faces into one mesh. face(points, { m, tone, edge, rivets, glow, skin, mid }): a polygon in one tone, lit by where it faces, with a worn border `edge` wide and rivets in its corners; `mid` lies behind it.
 */
export class Forge {
  constructor(S, name, R, skin, ao = 0.4) { Object.assign(this, { S, name, R, skin, ao, v: [], T: [] }); }

  tri(pts, N, m, s, glow, skin) { const o = this.v.length; for (const [i, p] of pts.entries()) this.v.push({ p, n: N, m, s: Array.isArray(s) ? s[i] : s, glow, ao: this.ao, skin }); for (let i = 1; i + 1 < pts.length; i++) { const flip = dot(cross(sub(pts[i], pts[0]), sub(pts[i + 1], pts[0])), N) < 0; this.T.push(o, ...(flip ? [o + i + 1, o + i] : [o + i, o + i + 1])); } }

  face(pts, { m = 'iron', tone = 0, edge = 0, rivets = 0, glow = 0, skin = this.skin, mid = null, rough = 0.05, open = [], gap = 0.17 } = {}) {
    const c = mul(pts.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / pts.length); let N = [0, 0, 0]; for (let i = 0; i < pts.length; i++) N = add(N, cross(sub(pts[i], c), sub(pts[(i + 1) % pts.length], c))); if (len(N) < 1e-6) return; N = unit(N); if (mid && dot(N, sub(c, mid)) < 0) N = mul(N, -1);
    const s = 0.5 + 0.24 * N[2] - 0.1 * N[1] - 0.05 * N[0] + (this.R() - 0.5) * 2 * rough + tone; const w = typeof skin === 'function' ? skin(c) : skin;
    if (!edge) { this.tri(pts, N, m, s, glow, w); return; }
    // a side that runs on into the next facet of the same plate gets no gap and no border (`open`, by side)
    const n = pts.length; const ws = pts.map((_, i) => (open.includes(i) ? 0 : 1)); const inset = (l, w0) => l.map((p, i) => { const a = sub(l[(i + 1) % n], p); const b = sub(l[(i + n - 1) % n], p); return add(p, add(mul(unit(a), Math.min(w0 * ws[(i + n - 1) % n], len(a) * 0.4)), mul(unit(b), Math.min(w0 * ws[i], len(b) * 0.4)))); });
    const ring = (o1, i1, mm, tone1) => { for (let i = 0; i < n; i++) if (ws[i]) { const j = (i + 1) % n; const out = unit(sub(mul(add(pts[i], pts[j]), 0.5), c)); this.tri([o1[i], o1[j], i1[j], i1[i]], N, mm, tone1(out), glow, w); } };
    const rim = inset(pts, gap); ring(pts, rim, 'soot', () => 0.1); const inn = inset(rim, edge); ring(rim, inn, m, (out) => s + 0.07 + 0.13 * out[2]);
    this.tri(inn, N, m, inn.map((p) => s + 0.05 * ss(-3, 3, p[2] - c[2])), glow, w);
    if (rivets) for (const [i, p] of inn.entries()) if (ws[i] && ws[(i + n - 1) % n]) { const q = add(p, mul(unit(sub(c, p)), 0.6)); this.rivet(q, N, rivets, m, w, s); }
  }

  rivet(q, N, r, m, w, s = 0.5) { const X = across(Math.abs(N[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1], N); const Y = cross(N, X); const ring = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return add(q, add(add(mul(X, Math.cos(a) * r), mul(Y, Math.sin(a) * r)), mul(N, 0.02))); }); const top = add(q, mul(N, r * 0.7)); for (let i = 0; i < 5; i++) { const a = ring[i]; const b = ring[(i + 1) % 5]; let n = unit(cross(sub(b, a), sub(top, a))); if (dot(n, N) < 0) n = mul(n, -1); this.tri([a, b, top], n, m, clamp(s + 0.12 + 0.3 * n[2]), 0, w); } }

  /** A pipe with flat sides along `pts`: `rings` [t, radius, ramp?, tone?, glow?] (a ring's ramp paints the stretch behind it), `n` sides, `flat` how thick across `up`. */
  pipe(pts, rings, { n = 8, up = [0, 0, 1], flat = 1, spin = Math.PI / n, edge = 0, m = 'iron', tone = 0, caps = true, rough = 0.07, skin } = {}) {
    const R = rings.map(([t, r]) => { const c = spline(pts, t); const tan = unit(sub(spline(pts, Math.min(1, t + 0.01)), spline(pts, Math.max(0, t - 0.01)))); const U = across(typeof up === 'function' ? up(t) : up, tan); const B = cross(tan, U); return { c, tan, p: Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + spin; return add(c, add(mul(B, Math.cos(a) * r), mul(U, Math.sin(a) * r * flat))); }) }; });
    for (let i = 0; i + 1 < R.length; i++) { const [, , mm = m, tt = 0, gg = 0] = rings[i]; const mid = mul(add(R[i].c, R[i + 1].c), 0.5); const far = sub(R[i + 1].c, R[i].c); for (let j = 0; j < n; j++) { const k = (j + 1) % n; const q4 = n / 2; this.face([R[i].p[j], R[i].p[k], R[i + 1].p[k], R[i + 1].p[j]], { m: mm, tone: tone + tt, edge: gg || mm === 'brass' || mm === 'soot' || len(far) < 0.9 ? 0 : edge, open: [...(k % q4 ? [1] : []), ...(j % q4 ? [3] : [])], glow: gg, skin, rough, mid: len(far) < 0.05 ? sub(mid, mul(R[i].tan, rings[i + 1][1] > rings[i][1] ? -1 : 1)) : sub(mid, mul(unit(far), (rings[i + 1][1] > rings[i][1] ? -0.2 : 0.2))) }); } }
    if (caps) for (const [q, o, i] of [[R[0], -1, 0], [R[R.length - 1], 1, rings.length - 2]]) if (len(sub(q.p[0], q.c)) > 0.05) this.face(q.p, { m: rings[i][2] ?? m, tone: tone - 0.05, edge, skin, mid: sub(q.c, mul(q.tan, o)) });
  }

  /** A block with bevelled edges: half sizes `h` on `axes`, `taper` how much narrower its far (+z) end is. */
  block(at, h, { axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], bevel = 0.35, taper = [1, 1], m = 'iron', tone = 0, edge = 0, rivets = 0, skin, glow = 0 } = {}) {
    const P = (x, y, z) => add(at, add(add(mul(axes[0], x), mul(axes[1], y)), mul(axes[2], z))); const o = { m, tone, skin, mid: at, glow }; const b = Math.min(bevel, h[0] * 0.6, h[1] * 0.6, h[2] * 0.6);
    const ring = (z, d) => { const k = (z + h[2]) / (2 * h[2]); const x = h[0] * mix(1, taper[0], k) - d; const y = h[1] * mix(1, taper[1], k) - d; return [P(-x, -y, z), P(x, -y, z), P(x, y, z), P(-x, y, z)]; };
    const L = [ring(-h[2], b), ring(-h[2] + b, 0), ring(h[2] - b, 0), ring(h[2], b)]; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const k = (j + 1) % 4; this.face([L[i][j], L[i][k], L[i + 1][k], L[i + 1][j]], i === 1 ? { ...o, edge, rivets } : { ...o, tone: tone + 0.12 }); } this.face(L[0], o); this.face(L[3], { ...o, edge, rivets });
  }

  done({ ghost = false } = {}) { const M = this.S.M; const from = M.idx.length; pushMesh(this.S, this.name, this.v, this.T, this.ao); M.keep.push([from, M.idx.length]); if (ghost) M.occ.push([from, M.idx.length]); }
}

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export { FEET };
export const LEG = fourLegs({ hip: [8.4, -3.2, 14.4], knee: [9.6, -3.8, 8.8], ankle: [9.9, -4.4, 3.8] }, { hip: [7.8, 12.0, 14.0], knee: [9.2, 11.6, 8.8], ankle: [9.6, 12.8, 3.8] }, 0.9);
export const PIVOT = [0, 5, 18];
export const J = { body: [0, 8, 17], chest: [0, -1, 18], head: [0, -6.4, 18.0], jaw: [0, -10.0, 12.4], turret: [0, -0.8, 32.6], tail: [[0.7, 18.0, 17.8]] };
const eyeAt = (s) => { const o = sideOf(s); const y = mul(unit([0.46 * o, -0.74, 0.5]), -1); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const c = Math.cos(o * 20 * DEG); const q = Math.sin(o * 20 * DEG); const axes = [add(mul(x0, c), mul(z0, q)), y, add(mul(z0, c), mul(x0, -q))]; const at = [4.4 * o, -16.2, 20.4]; const W = axes; return { at, axes, rot: [Math.atan2(W[1][2], W[2][2]) / DEG, Math.asin(clamp(-W[0][2], -1, 1)) / DEG, Math.atan2(W[0][1], W[0][0]) / DEG] }; };
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeAt(s)]));

const on = (j) => [[j, 1]];
const trunkW = (p) => { const w = ss(9, 1, p[1]); return [['body', 1 - w], ['chest', w]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(4242);
  hull(S); bands(S, R); flanks(S, R); for (const n of FEET) leg(S, R, n); head(S, R); eyes(S); tusks(S, R); turret(S, R); exhaust(S, R);
  return S.finish({ aoGain: 0.6, lift: 0.1, cull: 0 });
}

/** The dark works under the plates. */
function hull(S) {
  const f = field([-12, -10, 6], [12, 20.5, 30], 0.36); f.add(ell([9.6, 11.4, 9.0], [0, 6.6, 17.4])); f.add(ell([8.0, 6.0, 8.0], [0, -3.6, 17.6]), 2);
  S.surface('hull', f, { tris: 700, ao: 0.5, skin: trunkW, whole: true, paint: (p, n, { cav }) => ({ m: 'soot', s: 0.5 - 0.5 * cav + 0.14 * n[2] + 0.1 * Math.sin(p[1] * 3.4) }) });
}

/** The back: how wide and high it is along its length, as a share; the skin at an angle off the top. */
const SHARE = (y) => spline1([0.78, 0.93, 1.0, 1.0, 0.95, 0.83, 0.6, 0.22], clamp((y + 6.6) / 26));
const back = (y, deg, off = 0) => { const k = SHARE(y); const a = deg * DEG; return [Math.sin(a) * (12.0 * k + off), y, 16.6 + Math.cos(a) * (14.6 * k + off) * (Math.cos(a) < 0 ? 0.55 : 1)]; };
function bands(S, R) {
  const f = new Forge(S, 'bands', R, trunkW); const G = new Forge(S, 'seams', R, trunkW); const A = [-108, -86, -65, -48.7, -32.5, -16.2, 0, 16.2, 32.5, 48.7, 65, 86, 108]; const seam = [0, 2, 5, 7, 10, 12]; const mid = [0, 6, 14];   // twelve facets, five plates
  for (const [i, [y0, y1, off, rows]] of [[-6.6, 1.4, 1.15, 2], [0.2, 7.4, 0.75, 2], [6.0, 12.6, 0.35, 2], [11.2, 19.6, -0.05, 3]].entries()) {
    const ys = Array.from({ length: rows + 1 }, (_, k) => mix(y0, y1, k / rows)); const O = (y) => off + (i < 3 ? 0.5 * ss(0.55, 1, (y - y0) / (y1 - y0)) : 0);
    for (let k = 0; k < rows; k++) for (let q = 0; q + 1 < A.length; q++) f.face([back(ys[k], A[q], O(ys[k])), back(ys[k], A[q + 1], O(ys[k])), back(ys[k + 1], A[q + 1], O(ys[k + 1])), back(ys[k + 1], A[q], O(ys[k + 1]))], { edge: 0.28, rivets: 0.3, open: [...(k > 0 ? [0] : []), ...(seam.includes(q + 1) ? [] : [1]), ...(k < rows - 1 ? [2] : []), ...(seam.includes(q) ? [] : [3])], tone: -0.08 + 0.09 * Math.sin(q * 2.2 + i * 1.7), mid });
    // the lips: the hind edge stands over the next band, the front one closes the hood
    for (const [y, d, o] of [[y1, 1.4, 1], ...(i === 0 ? [[y0, 1.8, -1]] : [])]) for (let q = 0; q + 1 < A.length; q++) f.face([back(y, A[q], O(y)), back(y, A[q + 1], O(y)), back(y, A[q + 1], O(y) - d), back(y, A[q], O(y) - d)], { tone: 0.14, mid: [0, y - o * 3, 16] });
  }
  // brass seams over the last two bands and the rump
  for (const a of [-41, 0, 41]) for (const [y0, y1, off] of [[6.2, 12.4, 0.5], [12.8, 19.4, 0.12]]) { const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => { const y = mix(y0, y1, t); return back(y, a, off + (off > 0.3 ? 0.45 * ss(0.55, 1, t) : 0)); }); G.pipe(pts, [[0, 0.3], [0.33, 0.3], [0.66, 0.3], [1, 0.26]], { n: 4, m: 'brass', tone: -0.04, up: [Math.sin(a * DEG), 0, Math.cos(a * DEG)] }); }
  f.done(); G.done();
}

/** The flanks: an upper course that stands off the back with a brass line through it, a lower one of riveted panels, ribs of pipe; the shoulder blocks with their brass sills. */
function flanks(S, R) {
  const f = new Forge(S, 'flanks', R, trunkW); const mid = [0, 3, 18];
  for (const o of [1, -1]) {
    const at = (y, z, d) => { const k = SHARE(y); return [o * (12.0 * k + d * (1 - 0.6 * ss(4, 9.4, y))), y, z]; }; const ys = [-5.0, -0.6, 4.2, 9.4];
    for (let i = 0; i < 3; i++) {
      const [a, b] = [ys[i], ys[i + 1]]; const put = (z0, d0, z1, d1, x = {}) => f.face([at(a, z0, d0), at(b, z0, d0), at(b, z1, d1), at(a, z1, d1)], { mid, ...x });
      const run = [...(i < 2 ? [1] : []), ...(i > 0 ? [3] : [])]; put(25.6, 0.2, 21.4, 2.0, { edge: 0.28, rivets: 0.3, tone: 0.04, open: run }); put(21.4, 2.0, 20.8, 2.25, { m: 'brass', tone: 0.06 }); put(20.8, 2.25, 20.2, 2.0, { m: 'brass', tone: -0.06 }); put(20.2, 2.0, 17.0, 1.8, { edge: 0.28, rivets: 0.3, tone: 0, open: run }); put(17.0, 1.8, 16.6, 0.4, { tone: -0.2 });
      put(16.8, 0.9, 12.0, 0.4, { edge: 0.3, rivets: 0.3, tone: -0.08 }); put(12.0, 0.4, 11.8, -1.2, { tone: -0.25 });
    }
    for (const [y, s] of [[ys[0], -1], [ys[3], 1]]) { f.face([at(y, 25.6, 0.2), at(y, 21.1, 2.2), at(y, 17.0, 1.8), at(y, 17.0, -1), at(y, 25.6, -1.4)], { tone: 0.05, mid: [o * 9, y - s * 2, 20] }); f.face([at(y, 16.8, 0.9), at(y, 12.0, 0.4), at(y, 12.0, -1.4), at(y, 16.8, -1.4)], { tone: -0.08, mid: [o * 9, y - s * 2, 14] }); }
    for (const y of [2.6, 4.4, 6.2, 8.0]) f.pipe([[o * 9.4, y, 13.4], [o * 10.4, y + 0.2, 10.8], [o * 8.0, y + 0.3, 8.2], [o * 4.4, y + 0.3, 7.6]], [[0, 0.62], [0.3, 0.66], [0.6, 0.66], [1, 0.6]], { n: 6, m: 'iron', tone: 0.0 });
    const X = unit([0.8 * o, 0, -0.6]); const Z = unit([0.6 * o, 0, 0.8]); const ax = [X, [0, 1, 0], Z];
    f.block([o * 7.8, -1.2, 28.0], [2.7, 3.7, 1.5], { axes: ax, taper: [0.82, 0.84], edge: 0.25, rivets: 0.22, tone: 0.04, bevel: 0.45 }); f.block([o * 9.6, -1.2, 26.4], [0.6, 4.0, 1.2], { axes: ax, m: 'brass', tone: 0.04 }); f.block([o * 8.6, -3.2, 30.0], [0.8, 0.8, 0.9], { axes: ax, tone: 0.1 });
  }
  f.done();
}

/** A leg: an octagon of a thigh, a dark ball for a knee, a shin that widens into its brass cuff, pistons, and a foot of blocks with three claws. */
function leg(S, R, n) {
  const q = LEG[n]; const o = Math.sign(q.hip[0]); const fore = n[0] === 'F'; const k = fore ? 1 : 0.9; const t = o * 0.2; const X = [Math.cos(t), Math.sin(t), 0]; const Y = [-Math.sin(t), Math.cos(t), 0]; const Z = [0, 0, 1]; const a = [q.ankle[0], q.ankle[1], 0]; const at = (x, y, z) => add(a, add(add(mul(X, x * k), mul(Y, y * k)), [0, 0, z]));
  const f = new Forge(S, `leg ${n}`, R, on(`leg${n}`)); const up = [0, -1, 0]; const top = add(q.hip, [o * 0.2, 0, 3.4]); const low = add(q.knee, [0, 0, -0.2]);
  f.pipe([top, lerp3(top, low, 0.5), low], [[0, 3.0 * k], [0.14, 4.0 * k], [0.42, 4.2 * k], [0.5, 4.5 * k, 'brass', 0.04], [0.62, 4.5 * k, 'brass', -0.1], [0.62, 4.1 * k], [0.94, 3.8 * k], [1, 3.2 * k]], { n: 8, up, edge: 0.24 });
  f.done(); const s = new Forge(S, `shin ${n}`, R, on(`shin${n}`)); const c0 = add(q.knee, [0, 0, 1.0]); const c1 = add(q.ankle, [0, 0, -0.3]);
  s.pipe([c0, lerp3(c0, c1, 0.5), c1], [[0, 2.5 * k, 'soot'], [0.1, 3.3 * k, 'soot'], [0.2, 3.3 * k], [0.24, 3.5 * k], [0.68, 3.8 * k, 'iron', 0.04], [0.68, 4.3 * k, 'brass', 0.08], [0.84, 4.4 * k, 'brass', -0.02], [0.96, 4.2 * k, 'brass', -0.16], [1, 3.4 * k]], { n: 8, up, edge: 0.24 });
  // the hub at the knee, outwards
  s.pipe([add(q.knee, [o * 2.6 * k, 0, -0.2]), add(q.knee, [o * 4.4 * k, 0, -0.2])], [[0, 1.5], [0.7, 1.5, 'iron', 0.1], [0.72, 0.9, 'brass'], [1, 0.8, 'brass']], { n: 8, up: [0, 0, 1], tone: 0.02 }); s.done();
  const g = new Forge(S, `foot ${n}`, R, on(`foot${n}`)); for (let i = 0; i < 6; i++) { const b = (i / 6) * Math.PI * 2 + 0.3; const c = [Math.cos(b) * 2.2, Math.sin(b) * 2.2]; g.pipe([at(c[0], c[1], 4.2), at(c[0] * 1.05, c[1] * 1.05, 2.2)], [[0, 0.5], [1, 0.5]], { n: 5, up: [1, 0, 0], m: i % 2 ? 'steel' : 'iron', tone: -0.05, caps: false }); }
  const ax = [X, Y, Z]; g.block(at(0, -0.2, 1.7), [3.2 * k, 3.1 * k, 1.35], { axes: ax, taper: [0.8, 0.82], edge: 0.22, tone: 0.0, bevel: 0.4 });
  for (const [x, y] of [[-2.1, -3.0], [0, -3.7], [2.1, -3.0]]) { g.block(at(x, y, 1.2), [0.95 * k, 1.5 * k, 1.05], { axes: ax, taper: [0.8, 0.7], tone: 0.06, bevel: 0.3 }); g.pipe([at(x, y - 1.2, 1.1), at(x * 1.04, y - 2.3, 0.95), at(x * 1.08, y - 3.2, 0.12)], [[0, 0.85 * k], [0.45, 0.72 * k], [1, 0.08]], { n: 6, m: 'steel', tone: 0.0, up: [0, 0, 1], caps: false }); }
  g.block(at(0, 2.9, 1.0), [1.6 * k, 1.0 * k, 0.9], { axes: ax, tone: -0.04 }); g.done();
}

/** The helmet, lofted from half sections [x, z] off its keel round to its underside; the jaw a scoop of the same make. */
const LOFT = [
  [-5.6, [[0, 27.0], [3.8, 26.6], [7.2, 23.6], [8.6, 19.2], [8.0, 14.4], [4.8, 12.6], [0, 12.6]]],
  [-10.6, [[0, 27.4], [3.6, 26.4], [6.8, 23.0], [8.0, 18.8], [7.4, 14.0], [4.6, 12.4], [0, 12.4]]],
  [-15.0, [[0, 25.0], [2.8, 23.8], [5.4, 20.4], [6.4, 17.4], [6.0, 13.4], [4.0, 12.2], [0, 12.2]]],
  [-18.8, [[0, 20.4], [2.0, 19.6], [3.8, 17.6], [4.5, 15.6], [4.2, 13.0], [3.2, 12.0], [0, 12.0]]],
  [-21.4, [[0, 17.8], [1.7, 17.3], [3.0, 16.2], [3.5, 14.8], [3.3, 13.0], [2.6, 12.2], [0, 12.2]]],
];
function head(S, R) {
  const f = new Forge(S, 'head', R, on('head')); const mid = [0, -10, 18];
  for (const o of [1, -1]) {
    const P = (i, k) => [LOFT[i][1][k][0] * o, LOFT[i][0], LOFT[i][1][k][1]];
    for (let i = 0; i + 1 < LOFT.length; i++) for (let k = 0; k + 1 < LOFT[0][1].length; k++) f.face([P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k)], { edge: k < 5 ? 0.24 : 0, open: [...(i === 0 || i === 2 ? [k === 0 ? 2 : 2] : []), ...(i === 1 || i === 3 ? [0] : []), ...(k === 1 || k === 3 ? [1] : []), ...(k === 2 || k === 4 ? [3] : [])].map((e) => [3, 0, 1, 2][e]), rivets: 0.24, m: k < 5 ? 'iron' : 'soot', tone: k === 5 ? 0.1 : 0.02 + (k === 0 ? 0.07 : 0), mid });
    // the brow: a wedge over each eye, slanting down to the keel
    const a = [1.3 * o, -16.9, 21.9]; const b = [7.0 * o, -11.8, 25.0]; const X = unit(sub(b, a)); const Y = unit(cross([0, 0, 1], X)); const Z = cross(X, Y); f.block(lerp3(a, b, 0.5), [3.7, 1.1, 0.7], { axes: [X, Y, Z], taper: [0.94, 0.6], edge: 0.2, tone: 0.1, bevel: 0.35 });
    // a cheek plate that covers the root of the tusks, and the hinge of the jaw
    f.block([7.4 * o, -11.6, 15.6], [0.9, 3.2, 2.9], { axes: [[0.96, -0.24 * o, 0], [0.24 * o, 0.96, 0], [0, 0, 1]].map(unit), edge: 0.24, rivets: 0.2, tone: 0.02, bevel: 0.4 });
  }
  f.face([...LOFT[4][1].map(([x, z]) => [x, -21.4, z]), ...LOFT[4][1].slice(1, 6).reverse().map(([x, z]) => [-x, -21.4, z])], { edge: 0.3, tone: 0.06, mid });   // the snout plate, with two slots to breathe through
  for (const o of [1, -1]) f.block([1.35 * o, -21.5, 15.0], [0.42, 0.22, 1.15], { m: 'ink', axes: [unit([1, 0, -0.18 * o]), [0, 1, 0], unit([0.18 * o, 0, 1])], tone: -0.6, bevel: 0.05 });
  f.pipe([[0, -5.8, 27.3], [0, -10.6, 27.6], [0, -15.0, 25.2], [0, -18.6, 20.8]], [[0, 0.55], [0.33, 0.6], [0.66, 0.6], [1, 0.42]], { n: 4, m: 'brass', tone: 0.0, up: [0, -0.4, 1] });
  f.done(); const j = new Forge(S, 'jaw', R, on('jaw')); const jm = [0, -13, 11.4]; const J_ = [[-9.4, 6.0, 9.6], [-14.4, 4.9, 9.0], [-18.6, 3.6, 9.2], [-20.8, 2.7, 9.9]];
  for (let i = 0; i + 1 < J_.length; i++) { const [y0, w0, z0] = J_[i]; const [y1, w1, z1] = J_[i + 1]; for (const o of [1, -1]) { j.face([[o * w0, y0, 12.1], [o * w1, y1, 11.9], [o * w1 * 0.7, y1, z1], [o * w0 * 0.7, y0, z0]], { edge: 0.22, tone: 0.02, mid: jm }); j.face([[0, y0, z0 - 0.5], [o * w0 * 0.7, y0, z0], [o * w1 * 0.7, y1, z1], [0, y1, z1 - 0.5]], { tone: -0.05, mid: jm }); j.face([[o * w0, y0, 12.1], [o * w1, y1, 11.9], [0, y1, 11.4], [0, y0, 11.4]], { m: 'ember', tone: -0.34 - 0.12 * i, glow: 0.35 - 0.12 * i, mid: [0, -13, 8] }); } }
  { const [y, w, z] = J_[3]; j.face([[-w, y, 11.9], [w, y, 11.9], [w * 0.7, y, z], [0, y, z - 0.5], [-w * 0.7, y, z]], { edge: 0.24, tone: 0.06, mid: jm }); } j.done();
}

/** The eyes: slanting slits of amber light; shut, they are a thin dying line, glad, an arch. */
function eyes(S) {
  const f = new Forge(S, 'sockets', () => 0.5, on('head'));
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); f.block(add(E.at, mul(E.axes[1], 0.55)), [2.6, 0.5, 1.5], { axes: E.axes, m: 'ink', tone: -0.3, bevel: 0.2 }); const P = (x, z) => add(add(E.at, mul(E.axes[1], -0.2)), add(mul(E.axes[0], x * o), mul(E.axes[2], z)));
    glassEye(S, `eye ${s}`, { ...E, at: add(E.at, mul(E.axes[1], 0.05)) }, o, { r: [2.6, 1.55], depth: 0.3, k: 0.96, joint: `eye${s}`, rim: { m: 'amber', s: 0.2, glow: 0.4 }, lid: (x) => 0.45 + 0.24 * x, low: (x) => -0.95 + 0.12 * x, layers: [{ at: [0, 0], r: [2.6, 1.55], m: 'amber', s: (x, z) => 0.62 + 0.2 * ss(-0.8, 0.4, z), glow: 0.55 }, { at: [-0.5 * o, -0.2], r: [0.8, 0.5], m: 'amber', s: 1, glow: 0.7 }] });
    if (process.argv[1]?.endsWith('look.mjs')) continue;
    inkLine(S, `shut ${s}`, `shut${s}`, [[-1.7, -0.3], [-0.6, -0.42], [0.6, -0.42], [1.7, -0.3]].map(([x, z]) => P(x, z)), 0.2, 'amber', 0.35); inkLine(S, `happy ${s}`, `happy${s}`, [[-1.6, -0.75], [-0.8, 0.1], [0, 0.4], [0.8, 0.1], [1.6, -0.75]].map(([x, z]) => P(x, z)), 0.3, 'amber', 0.8);
  }
  f.done({ ghost: true });
}

/** The tusks, in segments with a dark joint between them and a keel down the outside: the great crescent, and the blade under it. */
function tusks(S, R) {
  for (const s of SIDES) {
    const o = sideOf(s); const M = (l) => l.map(([x, y, z]) => [x * o, y, z]); const f = new Forge(S, `tusk ${s}`, R, on('head'), 0.25);
    const run = (pts, r, cuts, sock) => {
      const P = M(pts); const rings = []; const N = 13; for (let i = 0; i <= N; i++) { const t = i / N; rings.push([t, spline1(r, t), 'steel', -0.08 + 0.26 * t]); if (cuts.includes(i)) rings.push([t + 0.004, spline1(r, t) * 0.9, 'soot', 0], [t + 0.014, spline1(r, t) * 0.98, 'steel', 0]); }
      f.pipe(P, rings, { n: 6, flat: 0.62, rough: 0.02, up: (t) => unit([0.2 * o, -0.6 + 0.8 * t, 1 - t]), spin: 0, caps: false }); const d = unit(sub(P[1], P[0])); const c = add(P[0], mul(d, 0.7)); f.pipe([sub(c, mul(d, 1.3)), c, add(c, mul(d, 1.2))], [[0, r[0] * 1.2, 'iron'], [0.3, r[0] * 1.42, 'brass', 0.02], [0.75, r[0] * 1.42, 'brass', -0.05], [1, r[0] * 1.08, 'brass', -0.2]], { n: 8, up: [0, 0, 1] });
    };
    run([[6.6, -13.6, 16.4], [10.4, -17.0, 15.0], [14.0, -19.4, 17.6], [16.0, -20.2, 22.4], [15.8, -20.4, 27.4], [14.6, -20.6, 31.4]], [2.8, 3.0, 2.8, 2.2, 1.3, 0.04], [3, 6]);
    run([[5.2, -16.2, 13.2], [7.6, -19.4, 11.6], [10.4, -21.8, 12.4], [12.0, -23.0, 15.4], [12.0, -23.4, 19.0]], [1.7, 1.85, 1.65, 1.1, 0.04], [4]);
    f.done();
  }
}

/** The turret: a drum with battlements and one slit of light, on a ring of its own. */
function turret(S, R) {
  const f = new Forge(S, 'turret', R, on('turret')); const c = J.turret; const z = (h) => [c[0], c[1], c[2] + h];
  f.pipe([z(-2.2), z(1), z(4.4)], [[0, 5.2, 'iron', -0.08], [0.24, 5.2, 'brass', 0.02], [0.33, 4.9, 'iron'], [0.4, 4.3, 'iron', 0.02], [0.64, 4.5, 'soot', -0.2], [0.67, 4.25, 'amber', 0.2, 0.55], [0.77, 4.25, 'soot', -0.2], [0.8, 4.8, 'iron', 0.06], [1, 4.4, 'iron']], { n: 8, up: [0, -1, 0], edge: 0.22 });
  // the battlements: a broad one in front and behind, two that rise into blunt horns at the sides, small ones between
  const lump = (a, h, d = 0) => { const q = a * DEG; const X = [Math.sin(q), -Math.cos(q), 0]; f.block(add(z(4.3 + h[2] - 0.3), mul(X, 3.6 + d)), h, { axes: [[Math.cos(q), Math.sin(q), 0], mul(X, -1), [0, 0, 1]], taper: [0.72, 0.75], tone: 0.06, bevel: 0.4, edge: 0.18 }); };
  lump(0, [1.7, 0.95, 1.25]); lump(180, [1.7, 0.95, 1.1]); for (const o of [1, -1]) { lump(o * 90, [1.3, 1.0, 1.7], 0.3); lump(o * 47, [0.75, 0.8, 0.85]); lump(o * 133, [0.75, 0.8, 0.85]); }
  f.done();
}

/** The exhaust: a hexagonal collar high on the rump, a brass ring, a pipe bent round to its left. It sits well above the legs: hanging down between them it does not read as an exhaust. */
function exhaust(S, R) {
  const f = new Forge(S, 'exhaust', R, on('tail1')); const pts = [[0.3, 15.4, 18.0], [0.8, 18.8, 17.8], [2.0, 21.8, 17.6], [4.4, 24.2, 18.8]];
  f.pipe(pts, [[0, 3.9], [0.14, 4.1, 'iron', 0.05], [0.34, 3.2, 'iron', -0.05], [0.36, 2.4, 'iron', 0.04], [0.58, 2.2, 'brass', 0.04], [0.68, 2.2, 'brass', -0.08], [0.7, 1.5, 'steel', -0.14], [0.97, 1.5, 'steel', -0.02], [1, 1.2]], { n: 6, up: [0, 0, 1], edge: 0.24 });
  const d = unit(sub(pts[3], pts[2])); const X = [1, 0, 0]; f.block(add(pts[3], mul(d, 0.02)), [0.8, 0.8, 0.08], { axes: [X, cross(d, X), d], m: 'ink', tone: -0.6, bevel: 0.02 }); f.done();
}

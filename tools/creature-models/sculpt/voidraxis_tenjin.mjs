// Voidraxis Tenjin: the night has broken open. Voidraxis' body and pose (sculpt/voidraxis.mjs `make`), but the dragon inside is light.
//
// From the sprite: ivory and pale gold throat, belly, face, hands and tail end, with fine scutes; the old starry skin left as one long coat
// of plates over the back and the top of the coils, its hem in angular steps with a gold edge, gold seams and white four-pointed stars in it;
// a gold saw down the spine, gold horns and crown, a white-gold mane with violet tips, pale gold whiskers; dark plates on
// shoulders and forearms; calm gold eyes in an indigo edge, the mouth shut. Behind the shoulders float ten flat shards of night with gold
// rims, five to a side (the biggest carried by a curved gold arm), and behind the head stands one whole thin gold ring with twelve ticks
// and a round lens at its top.
import { DEG, across, add, cone, cross, dot, ell, field, lerp3, mix, mul, rbox, rng, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { lock, pushMesh } from './lib/kit.mjs';
import { J as BASE, backAt, bodyW, eyeB, headPlace, make, rad, skinAt, tanAt } from './voidraxis.mjs';

const RAMPS = {
  hide: [[0, '#5a3210'], [0.2, '#c08a42'], [0.36, '#f2c97e'], [0.5, '#ffe3a8'], [0.68, '#fff3d0'], [0.86, '#fffbec'], [1, '#ffffff']],
  belly: [[0, '#7e4212'], [0.25, '#d68e3e'], [0.45, '#fac67a'], [0.62, '#ffdaa0'], [0.8, '#ffe9bf'], [1, '#fff4e0']],   // a shade redder than the sprite's ivory: the game's light takes that back
  night: [[0, '#0a0528'], [0.2, '#1a115e'], [0.4, '#2d1e90'], [0.58, '#4630bc'], [0.76, '#7459e0'], [0.92, '#b4a6f8'], [1, '#ffffff']],
  violet: [[0, '#5a3814'], [0.28, '#b98a44'], [0.5, '#ecca80'], [0.72, '#fdeab6'], [1, '#fffdf0']],
  teal: [[0, '#5e3e1c'], [0.26, '#b48a50'], [0.48, '#ead09a'], [0.7, '#fbedcc'], [1, '#fffdf4']],
  mane: [[0, '#94611c'], [0.2, '#cf9a42'], [0.38, '#f4cd78'], [0.56, '#ffe9b2'], [0.76, '#fff8de'], [1, '#ffffff']],
  mass: [[0, '#c0904a'], [1, '#f4dca0']],
  tip: [[0, '#3a1f86'], [0.5, '#6a3fd0'], [1, '#a884f4']],
  gold: [[0, '#4e2c08'], [0.26, '#9c6416'], [0.48, '#d99a2b'], [0.68, '#f4c452'], [0.86, '#ffe38c'], [1, '#fff8d6']],
  line: [[0, '#b8801e'], [0.5, '#f0bc4c'], [1, '#ffeeb0']],
  seam: [[0, '#a8783a'], [1, '#e6c07a']],
  claw: [[0, '#a87c42'], [0.5, '#f4dca4'], [1, '#ffffff']],
  mouth: [[0, '#3c1408'], [1, '#c8683c']],
  eye: [[0, '#6a2c02'], [0.3, '#c46c04'], [0.55, '#f09a0a'], [0.8, '#ffc22a'], [1, '#ffe27a']],
  ink: [[0, '#0e0838'], [1, '#3a2692']],
  lens: [[0, '#b98a5a'], [0.5, '#f0d8b4'], [1, '#ffffff']],
};

const hash = (x, y, z) => (Math.sin(x * 1.7 + y * 2.3 + z * 1.1) + Math.sin(x * 0.9 - z * 2.1 + 1.3) + Math.sin(y * 1.9 + z * 0.7 + 4.1)) / 3;

// ---- the coat of night ---------------------------------------------------------------------------------------------------
const X0 = 1.3; const X1 = 17.4; const PLATE = 1.15; const LIFT = 0.17;
/** How far round the coat reaches from the spine on side `s` (-1, 1), in angular steps. */
function hem(x, s) {
  const reach = mix(1.78, 2.02, ss(5.5, 8, x)) * ss(X1 + 0.05, X1 - 3.4, x) ** 0.55;
  const f = (((x / PLATE + (s > 0 ? 0 : 0.5)) % 1) + 1) % 1; const step = f < 0.38 ? 1 : f < 0.5 ? 1 - (f - 0.38) / 0.06 : f < 0.88 ? -1 : -1 + (f - 0.88) / 0.06;
  return Math.max(0.02, reach * (1 + 0.1 * step));
}
const COLS = Array.from({ length: Math.round(((X1 - X0) / PLATE) * 8) + 1 }, (_, i) => X0 + (i * PLATE) / 8).filter((x) => x <= X1);

function body(S) {
  // the light: the whole tube, drawn in a little where the coat lies over it, or it shows through in the bends
  S.sweep('body', {
    pts: Array.from({ length: 117 }, (_, i) => skinAt((i / 116) * 20, 0, -rad((i / 116) * 20)).p), seg: 116, sides: 14, up: (t) => backAt(t * 20), width: (t) => rad(t * 20), thick: (t) => rad(t * 20), ao: 0.55, caps: false,
    bump: (t, a) => (t * 20 < X1 - 0.6 && Math.sin(a) > Math.cos(hem(Math.max(X0, t * 20), Math.cos(a) > 0 ? 1 : -1)) + 0.3 ? -0.1 : 0),
    paint: ({ t, top }) => { const x = t * 20; return { m: 'belly', s: 0.44 + 0.4 * ss(0.35, -0.75, top) + 0.06 * ss(7, 4, x) }; },
    skin: (p, { t }) => bodyW(t * 20),
  });
  const v = []; const T = []; const NA = 10; const W = NA + 3;
  COLS.forEach((x) => {
    const l = hem(x, -1); const r = hem(x, 1); const w = bodyW(x);
    for (let j = -1; j <= NA + 1; j++) {
      const k = Math.min(NA, Math.max(0, j)); const a = mix(-l, r, k / NA); const edge = j < 0 || j > NA; const q = skinAt(x, a, edge ? -0.12 : LIFT); const top = Math.cos(a);
      const neb = Math.max(0, hash(q.p[0] * 0.5, q.p[1] * 0.5, q.p[2] * 0.5)) ** 1.5;
      v.push({ p: q.p, n: q.n, m: 'night', s: 0.34 + 0.2 * ss(0.1, 1, top) + 0.42 * neb, skin: w });
    }
  });
  for (let i = 0; i + 1 < COLS.length; i++) for (let j = 0; j + 1 < W; j++) { const a = i * W + j; T.push(a, a + 1, a + W + 1, a, a + W + 1, a + W); }
  pushMesh(S, 'coat', v, T, 0.55);
  // its hem: one gold line down each side, and one along the spine under the saw
  const run = (name, xs, of, w, s) => S.sweep(name, { pts: xs.map((x) => skinAt(x, of(x), LIFT - 0.02).p), seg: xs.length - 1, sides: 3, up: (t) => skinAt(xs[Math.round(t * (xs.length - 1))], of(xs[Math.round(t * (xs.length - 1))])).n, width: (t) => w * (0.45 + 0.55 * Math.min(1, rad(mix(X0, X1, t)) / 2.4)), caps: false, ao: 0.2, occludes: false, paint: ({ top }) => ({ m: 'gold', s: s + 0.14 * top, glow: 0.05 }), skin: (p, { t }) => bodyW(xs[Math.round(t * (xs.length - 1))]) });
  for (const s of [-1, 1]) run(`hem ${s}`, COLS, (x) => s * hem(x, s), 0.2, 0.66);
  run('spine line', COLS.filter((_, i) => i % 3 === 0), () => 0, 0.34, 0.5);
  // the scutes on the light: fine lines across the belly from hem to hem
  for (let i = 0; i < 32; i++) {
    const x = 1.9 + i * 0.55; if (x > 19) break; const a0 = x < X1 ? hem(x, 1) + 0.06 : 1.2; const a1 = x < X1 ? 2 * Math.PI - hem(x, -1) - 0.06 : 2 * Math.PI - 1.2; const w = bodyW(x);
    S.sweep(`scute ${i}`, { pts: Array.from({ length: 9 }, (_, k) => { const u = k / 8; return skinAt(x + 0.16 * Math.sin(Math.PI * u), mix(a0, a1, u), 0.06).p; }), seg: 8, sides: 3, up: (t) => skinAt(x, mix(a0, a1, t)).n, width: () => 0.085 * Math.min(1, rad(x) / 2.4) + 0.02, thick: 0.07, caps: false, ao: 0, occludes: false, paint: () => ({ m: 'seam', s: 0.55 }), skin: () => w });
  }
}

/** Gold seams in the coat: a net of uneven cells, and none outside the hem. */
function web(S, R, jit) {
  const around = 6; const rows = 21; const x0 = 1.9; const x1 = 16.9; const node = new Map();
  const get = (i, j) => { const J2 = ((j % around) + around) % around; const k = `${i}.${J2}`; if (!node.has(k)) node.set(k, { x: x0 + ((x1 - x0) * (i + 0.3 * ((i + J2) % 2 ? 1 : -1))) / rows + jit(0.1), a: ((J2 + 0.5) / around - 0.5) * 2 * Math.PI + jit(0.16) }); return node.get(k); };
  const inside = (q) => Math.abs(q.a) < hem(q.x, Math.sign(q.a) || 1) * 1.12;
  const link = (A, B, n) => {
    if (Math.abs(A.a - B.a) > Math.PI || !inside(A) || !inside(B)) return;
    const C = Math.abs(A.a - B.a) > 0.5 ? 6 : 3; const on = Array.from({ length: C + 1 }, (_, i) => i / C).map((u) => { const x = mix(A.x, B.x, u); const a = mix(A.a, B.a, u); const h = hem(x, Math.sign(a) || 1); return skinAt(x, Math.max(-h, Math.min(h, a)), LIFT + 0.045); });
    const x = (A.x + B.x) / 2; const thin = Math.min(1, rad(x) / 2.6); const hot = 0.4 + 0.5 * R(); const w = 0.085 + 0.05 * R();
    S.sweep(`seam ${n}`, { pts: on.map((q) => q.p), seg: C, sides: 3, up: (t) => on[Math.round(t * C)].n, width: () => w * thin, thick: 0.1, caps: false, ao: 0.1, occludes: false, paint: () => ({ m: 'line', s: hot, glow: 0.16 * hot }), skin: (p, { t }) => bodyW(mix(A.x, B.x, t)) });
  };
  let n = 0;
  for (let i = 0; i < rows; i++) for (let j = 0; j < around; j++) { if ((i + j) % 2 === 0) link(get(i, j), get(i, j + 1), n++); if (i + 1 < rows) link(get(i, j), get(i + 1, j), n++); }
}

/** A white four-pointed star lying on `p` with normal `n`; `T` one of its arms. */
function star(S, name, p, n, T, r, skin, m = 'night') {
  const B = cross(n, T); const v = [{ p: add(p, mul(n, 0.05)), n, m, s: 1, glow: 0.55, ao: 0, skin }];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; const q = i % 2 ? 0.2 * r : r * (i % 4 ? 0.7 : 1); v.push({ p: add(p, add(mul(T, Math.cos(a) * q), mul(B, Math.sin(a) * q))), n, m, s: 1, glow: 0.5, ao: 0, skin }); }
  pushMesh(S, name, v, Array.from({ length: 8 }, (_, i) => [0, 1 + i, 1 + ((i + 1) % 8)]).flat(), 0);
}
function stars(S, R) {
  for (let i = 0; i < 44; i++) { const x = 2.4 + R() * 13.6; const a = (R() * 2 - 1) * 1.45; const r = i % 3 ? 0.22 + 0.14 * R() : 0.55 + 0.3 * R(); const q = skinAt(x, a, LIFT + 0.05 + (r * r) / (2 * rad(x))); star(S, `star ${i}`, q.p, q.n, tanAt(x), r, bodyW(x)); }
}

function fins(S) {
  for (let i = 0; i < 56; i++) {
    const x = 2.2 + i * 0.28; const r = rad(x); const h = 0.5 + 0.3 * r * (1 + 0.3 * Math.sin(i * 1.7)); const q = skinAt(x, 0, -0.1); const T = tanAt(x);
    S.sweep(`fin ${i}`, { pts: [q.p, add(q.p, add(mul(q.n, h * 0.7), mul(T, h * 0.35))), add(q.p, add(mul(q.n, h * 1.05), mul(T, h * 1.2)))], seg: 3, sides: 4, up: cross(T, q.n), width: (t) => 0.66 * (1 - t ** 1.5) + 0.01, thick: (t) => 0.22 * (1 - t) + 0.02, caps: false, ao: 0.3, paint: ({ t, top }) => ({ m: 'gold', s: 0.34 + 0.42 * t + 0.1 * top }), skin: () => bodyW(x) });
  }
}

// ---- what floats -----------------------------------------------------------------------------------------------------------
/**
 * The wing's plane: u out from the middle, z up; it runs back from its root like a swallow's, for the battle looks at him from the side, and leans back a
 * little, to face a camera from above. A shard (`q`) is turned some more about its own middle (`fan`), so that no two ever lie in one plane.
 */
export const SWEEP = 38; const LEAN = 9 * DEG; const WY = 7.2; const WZ = 30; const ROOT = 9.9;
export const plane = (m, q = null) => {
  const X = [m * Math.cos(SWEEP * DEG), Math.sin(SWEEP * DEG), 0]; const Z = [0, Math.sin(LEAN), Math.cos(LEAN)]; const n0 = unit(mul(cross(X, Z), m)); const n = n0[1] > 0 ? mul(n0, -1) : n0; const O = sub([m * ROOT, WY, WZ], mul(X, 8));
  const at = ([u, z], d = 0) => add(O, add(add(mul(X, u), mul(Z, z - WZ)), mul(n, d)));
  if (!q?.fan) return { X, Z, n, p: at };
  const a = q.fan * m * DEG; const turn = ([x, y, z]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z]; const c = at(mid(q.pts), q.d);
  return { X: turn(X), Z: turn(Z), n: turn(n), p: (w, d = 0) => add(c, turn(sub(at(w, d), c))) };
};
/** The five shards of a wing: outline (clockwise from the tip), seams, stars, how far before the plane it floats. */
export const SHARDS = [
  { j: 'wing', d: 0, rim: 0.62, pts: [[23.2, 51.4], [13.4, 43.6], [10.3, 39.2], [11.4, 36.6], [19.8, 42.6]], seams: [[[17.2, 46.6], [16.2, 42.8], [18.9, 41.9]], [[16.2, 42.8], [13.6, 41.0], [13.8, 38.3]], [[13.6, 41.0], [12.4, 42.3]]], stars: [[18.9, 45.3, 0.55], [15.2, 41.4, 0.9], [12.5, 39.1, 0.7], [20.3, 46.7, 0.35]] },
  { j: 'shardA', fan: 9, d: 0.9, rim: 0.5, pts: [[24.2, 41.6], [13.4, 37.5], [13.4, 34.6], [19.2, 35.0]], seams: [[[18.2, 39.3], [17.4, 37.1], [18.3, 34.9]], [[17.4, 37.1], [15.3, 36.3], [13.4, 36.1]]], stars: [[19.8, 37.6, 0.8], [15.5, 35.5, 0.45], [21.5, 39.2, 0.35]] },
  { j: 'shardB', fan: -9, d: 0.2, rim: 0.46, pts: [[21.6, 32.3], [13.3, 34.0], [12.5, 32.2], [16.9, 30.1]], seams: [[[17.3, 33.2], [16.4, 32.0], [17.2, 30.3]], [[16.4, 32.0], [12.9, 33.0]]], stars: [[18.6, 31.9, 0.6], [14.4, 32.4, 0.45]] },
  { j: 'shardC', fan: 17, d: 1.0, rim: 0.42, pts: [[17.0, 26.9], [13.0, 31.7], [11.4, 30.9], [13.3, 27.6]], seams: [[[14.8, 29.6], [13.7, 28.9], [12.4, 29.2]], [[13.7, 28.9], [14.1, 27.4]]], stars: [[13.1, 30.1, 0.5]] },
  { j: 'shardD', fan: -16, d: 0.3, rim: 0.32, pts: [[11.1, 26.9], [10.6, 30.2], [9.4, 30.4], [9.8, 28.6]], seams: [], stars: [] },
];
export const mid = (pts) => mul(pts.reduce(add), 1 / pts.length);

/** A closed outline moved inwards by `w`: each corner to where its two edges meet after they have moved. */
function inset(pts, w) {
  const n = pts.length; const area = pts.reduce((a, p, i) => a + p[0] * pts[(i + 1) % n][1] - p[1] * pts[(i + 1) % n][0], 0); const g = Math.sign(area);
  const E = pts.map((p, i) => { const q = pts[(i + 1) % n]; const d = [q[0] - p[0], q[1] - p[1]]; const l = Math.hypot(...d); return { p: [p[0] - (g * d[1] * w) / l, p[1] + (g * d[0] * w) / l], d: [d[0] / l, d[1] / l] }; });
  return pts.map((_, i) => { const a = E[(i + n - 1) % n]; const b = E[i]; const c = a.d[0] * b.d[1] - a.d[1] * b.d[0]; const t = ((b.p[0] - a.p[0]) * b.d[1] - (b.p[1] - a.p[1]) * b.d[0]) / c; return [a.p[0] + a.d[0] * t, a.p[1] + a.d[1] * t]; });
}

function shard(S, m, q0, sd, no) {
  const { j, d, rim, pts, seams, stars: lit } = q0; const Q = plane(m, q0); const skin = [[j === 'wing' ? `wing${sd}` : `${j}${sd}`, 1]]; const L = unit([-0.35 * m, -0.5, 0.8]);
  const In = inset(pts, rim); const Mid = inset(pts, rim * 0.42); const n = pts.length; const v = []; const T = [];
  const flat = (q, mat, s0) => { let N = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); const c = mid(q); const c0 = Q.p(mid(pts), d); if (dot(N, sub(c, c0)) < 0) N = mul(N, -1); const b = v.length; for (const p of q) v.push({ p, n: N, m: mat, s: s0 + 0.3 * dot(N, L), ao: 0.15, glow: 0.04, skin }); T.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (const f of [1, -1]) {
    // the rim: a bevel up from the outer edge and one down to the glass
    for (let i = 0; i < n; i++) { const k = (i + 1) % n; flat([Q.p(pts[i], d), Q.p(pts[k], d), Q.p(Mid[k], d + f * 0.36), Q.p(Mid[i], d + f * 0.36)], 'gold', 0.62); flat([Q.p(Mid[i], d + f * 0.36), Q.p(Mid[k], d + f * 0.36), Q.p(In[k], d + f * 0.1), Q.p(In[i], d + f * 0.1)], 'gold', 0.5); }
    // the glass: every triangle of the fan from the last inner corner cut in sixteen, so the night in it can change
    const N = mul(Q.n, f); const c = mid(In);
    for (let i = 0; i < n; i++) {
      const tri = [c, In[i], In[(i + 1) % n]]; const C = 4; const id = {};
      for (let a = 0; a <= C; a++) for (let b = 0; a + b <= C; b++) { const p2 = [0, 1].map((k) => tri[0][k] + ((tri[1][k] - tri[0][k]) * a) / C + ((tri[2][k] - tri[0][k]) * b) / C); const h = hash(p2[0] * 0.42 + no, p2[1] * 0.42, no * 2); id[`${a}.${b}`] = v.length; v.push({ p: Q.p(p2, d + f * 0.1), n: N, m: 'night', s: 0.42 + 0.44 * Math.max(0, h) ** 1.1 - 0.06 * ss(34, 50, p2[1]), ao: 0, skin }); }
      for (let a = 0; a < C; a++) for (let b = 0; a + b < C; b++) { T.push(id[`${a}.${b}`], id[`${a + 1}.${b}`], id[`${a}.${b + 1}`]); if (a + b < C - 1) T.push(id[`${a + 1}.${b}`], id[`${a + 1}.${b + 1}`], id[`${a}.${b + 1}`]); }
    }
    seams.forEach((line, i) => { for (let k = 0; k + 1 < line.length; k++) { const a = line[k]; const b = line[k + 1]; const e = [b[0] - a[0], b[1] - a[1]]; const l = Math.hypot(...e); const o = [(-e[1] / l) * 0.1, (e[0] / l) * 0.1]; const b0 = v.length; for (const p2 of [[a[0] + o[0], a[1] + o[1]], [a[0] - o[0], a[1] - o[1]], [b[0] - o[0], b[1] - o[1]], [b[0] + o[0], b[1] + o[1]]]) v.push({ p: Q.p(p2, d + f * 0.17), n: N, m: 'line', s: 0.62, glow: 0.12, ao: 0, skin }); T.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3); } });
    lit.forEach(([x, z, r], i) => star(S, `glint ${sd}${no}.${i}.${f}`, Q.p([x, z], d + f * 0.16), N, Q.Z, r * 0.8, skin));
  }
  const at0 = S.M.idx.length; pushMesh(S, `shard ${sd}${no}`, v, T, 0.15); S.M.keep.push([at0, S.M.idx.length]);
}

/** The curved gold arm that carries the biggest shard. */
const ARM = [[16.0, 46.2], [13.7, 44.1], [11.2, 41.1], [10.0, 37.8], [10.5, 34.6], [9.8, 31.8], [7.4, 30.6]];
function wings(S) {
  for (const [sd, m] of [['L', 1], ['R', -1]]) {
    SHARDS.forEach((q, i) => shard(S, m, q, sd, i));
    const Q = plane(m);
    S.sweep(`carrier ${sd}`, { pts: ARM.map((q) => Q.p(q, 0.25)), seg: 20, sides: 7, up: Q.n, width: (t) => 0.95 * Math.sin(Math.PI * Math.min(1, 0.06 + 0.9 * t)) ** 0.7 * (1 - 0.35 * t) + 0.03, thick: (t) => 0.6 * Math.sin(Math.PI * Math.min(1, 0.06 + 0.9 * t)) ** 0.7 + 0.03, caps: false, whole: true, ao: 0.2, paint: ({ top, side }) => ({ m: 'gold', s: 0.56 + 0.2 * top + 0.16 * side }), skin: () => [[`wing${sd}`, 1]] });
  }
}

/** The ring: its middle, its own axes (it leans back with the wings), its radius. */
export const RING = { at: [0, 9.8, 42.9], r: 8.9 };
function ring(S, R) {
  const X = [1, 0, 0]; const Z = [0, Math.sin(6 * DEG), Math.cos(6 * DEG)]; const n = unit(cross(X, Z)); const on = (a, r = RING.r, d = 0) => add(RING.at, add(add(mul(X, Math.sin(a) * r), mul(Z, Math.cos(a) * r)), mul(n, d)));
  const C = 48; const turn = (i) => (i / C) * 2 * Math.PI;
  S.sweep('ring', { pts: Array.from({ length: C + 3 }, (_, i) => on(turn(i - 1))), seg: C + 2, sides: 6, up: n, width: () => 0.4, thick: 0.36, caps: false, whole: true, ao: 0.1, paint: ({ top, side }) => ({ m: 'gold', s: 0.64 + 0.14 * top + 0.16 * side, glow: 0.08 }), skin: () => [['dial', 1]] });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * Math.PI; S.sweep(`tick ${i}`, { pts: [on(a, RING.r - 1.15), on(a), on(a, RING.r + 1.25)], seg: 4, sides: 4, up: n, width: (t) => 0.3 * Math.sin(Math.PI * Math.min(0.97, 0.05 + 0.92 * t)) ** 0.6, thick: 0.24, whole: true, ao: 0.1, caps: false, paint: ({ top }) => ({ m: 'gold', s: 0.68 + 0.16 * top, glow: 0.06 }), skin: () => [['dial', 1]] }); }
  // the lens at the top: a bezel and a pearl of light, both faces alike
  const c = on(0, RING.r + 0.15); const f = field(add(c, [-2.6, -1.6, -2.6]), add(c, [2.6, 1.6, 2.6]), 0.13); const e = Math.hypot; const B = [X, n, Z];
  f.add(ell([1.75, 0.72, 1.75], c, B)); f.sub(ell([1.28, 2, 1.28], c, B), 0.1);
  S.surface('bezel', f, { tris: 300, whole: true, ao: 0.1, paint: (p, q) => ({ m: 'gold', s: 0.6 + 0.24 * q[2] - 0.1 * q[1], glow: 0.05 }), skin: () => [['halo', 1]] });
  const g = field(add(c, [-1.8, -1.4, -1.8]), add(c, [1.8, 1.4, 1.8]), 0.13); g.add(ell([1.34, 0.85, 1.34], c, B));
  S.surface('lens', g, { tris: 180, whole: true, ao: 0, paint: (p) => { const q = sub(p, c); return { m: 'lens', s: 0.96 - 0.6 * ss(0.1, 1.5, e(q[0] + 0.4, q[2] - 0.45)), glow: 0.25 }; }, skin: () => [['halo', 1]] });
}

/** An indigo line round each eye, heavier over it, drawn out to the back: the edge of the socket. */
function liner(S) {
  const B = eyeB();
  for (const m of [1, -1]) {
    const at2 = (a) => { const c = Math.cos(a); const s = Math.sin(a); const w = 1.2 + 0.55 * Math.max(0, c) ** 6; return headPlace.p(((q) => [q[0] * m, q[1], q[2]])(add([2.12, -2.62, 0.78], add(add(mul(B[0], c * w), mul(B[2], s * 0.58 + 0.3 * Math.max(0, c) ** 6)), mul(B[1], 0.1 * Math.sign(B[1][0])))))); };
    const out = headPlace.n(unit([m * 0.75, -0.66, 0.1])); const C = 20;
    S.sweep(`liner ${m}`, { pts: Array.from({ length: C + 3 }, (_, i) => at2(((i - 1) / C) * 2 * Math.PI)), seg: C + 2, sides: 4, up: out, width: (t) => 0.17 + 0.1 * Math.max(0, Math.sin(((t * (C + 2) - 1) / C) * 2 * Math.PI)), thick: 0.2, caps: false, whole: true, ao: 0, paint: ({ top }) => ({ m: 'ink', s: 0.4 + 0.3 * top }), skin: () => [['head', 1]] });
  }
}

/** Short locks swept back over the crown between the horns, so that the mane starts at the brow and no bare skull shows. */
function forelock(S) {
  [[0.55, -1.7, 2.45, 3.6], [1.5, -1.1, 2.5, 3.4], [2.35, -0.3, 2.35, 3.0], [0.0, -0.7, 2.9, 3.8], [1.0, 0.1, 2.95, 3.4]].forEach(([x, y, z, L], i) => { for (const m of x ? [1, -1] : [1]) {
    const d = headPlace.n(unit([0.22 * m * x, 1, 0.42])); lock(S, `forelock ${i}.${m}`, { root: headPlace.p([x * m, y, z - 0.35]), dir: d, end: headPlace.n(unit([0.4 * m * x, 1, 0.12 + 0.1 * (i % 2)])), out: headPlace.n([0.2 * m * x, -0.3, 1]), L: L + 2.2, W: 0.72 - 0.05 * i, T: 0.4, seg: 5, m: 'mane', base: 0.32, tone: 0.06 * (i % 2), depth: 0.35, skin: () => [['head', 1]] });
  } });
}

/** Plates of night on the shoulders and the forearms, each with a gold edge. */
function plates(S) {
  for (const sd of ['L', 'R']) {
    const a = BASE.shoulder[sd]; const e = BASE.elbow[sd]; const w = BASE.wrist[sd]; const d = unit(sub(w, e)); const ax = unit(sub(e, a)); const m = sd === 'L' ? 1 : -1;
    const band = (name, tris, from, dir, l0, l1, prims, skin) => {
      const lo = [0, 1, 2].map((k) => Math.min(...prims.flatMap((q) => q.lo[k])) - 0.6); const hi = [0, 1, 2].map((k) => Math.max(...prims.flatMap((q) => q.hi[k])) + 0.6);
      const f = field(lo, hi, 0.16); prims.forEach((q, i) => f.add(q, i ? 0.5 : 0)); const X = across([1, 0, 0.2], dir); const Y = cross(dir, X); const c = add(from, mul(dir, (l0 + l1) / 2));
      f.and(rbox([4, 4, (l1 - l0) / 2], c, 0.05, [X, Y, dir]), 0.1);
      S.surface(name, f, { tris, ao: 0.3, crease: 0.6, paint: (p, n) => ({ m: 'night', s: 0.4 + 0.16 * n[2] + 0.3 * Math.max(0, hash(p[0], p[1], p[2])) }), skin });
      const solid = prims.length === 1 ? prims[0].d : (x, y, z) => Math.min(...prims.map((q) => q.d(x, y, z)));
      for (const l of [l0, l1].filter((q) => q > 0)) { const o = add(from, mul(dir, l)); const C = 16; const pts = Array.from({ length: C + 3 }, (_, i) => { const t = ((i - 1) / C) * 2 * Math.PI; const r = add(mul(X, Math.cos(t)), mul(Y, Math.sin(t))); let q = 0.2; while (q < 3.4 && solid(...add(o, mul(r, q))) < 0) q += 0.03; return add(o, mul(r, q)); }); S.sweep(`${name} edge ${l}`, { pts, seg: C + 2, sides: 3, up: (t, tan) => cross(dir, tan), width: () => 0.17, caps: false, ao: 0.2, paint: ({ top }) => ({ m: 'gold', s: 0.6 + 0.16 * top }), skin }); }
    };
    const D = [across([1, 0, 0], d), cross(d, across([1, 0, 0], d)), d]; const len = Math.hypot(...sub(w, e));
    band(`bracer ${sd}`, 180, e, d, len * 0.14, len * 0.9, [cone(e, w, 1.16, 0.84), ell([1.06, 1.06, 1.7], lerp3(e, w, 0.3), D)], () => [[`fore${sd}`, 1]]);
    band(`pauldron ${sd}`, 260, a, ax, -3, 2.9, [ell([1.95, 1.95, 2.15], a), cone(a, e, 1.55, 1.2)], () => [[`arm${sd}`, 1]]);
    const q = add(a, mul(unit([m * 0.5, -0.8, 0.4]), 1.95)); star(S, `shoulder star ${sd}`, add(q, mul(ax, 0.9)), unit([m * 0.5, -0.8, 0.4]), across([0, 0, 1], unit([m * 0.5, -0.8, 0.4])), 0.6, [[`arm${sd}`, 1]]);
  }
}

// ---- the pivots -------------------------------------------------------------------------------------------------------------
export const J = {
  ...BASE, halo: RING.at, dial: RING.at, spark: [-2.95, -14.2, 20.4],
  ...Object.fromEntries([['L', 1], ['R', -1]].flatMap(([s, m]) => SHARDS.map((q) => [q.j === 'wing' ? `wing${s}` : `${q.j}${s}`, q.j === 'wing' ? plane(m).p([8.2, 33]) : plane(m, q).p(mid(q.pts), q.d)]))),
};

const TENJIN = {
  ramps: RAMPS, m: { horn: 'gold', whisk: 'violet', cheek: 'teal', mass: 'mass' }, lock: { less: 1, apart: 1.1, round: 1, thick: 0.5, of: (q, k) => [2.3, 1.35, 1.8, 1.1, 2.05][k % 5], width: (w, t) => w * (0.5 + 0.5 * ss(0, 0.3, t)) * (1 - t ** 2.4) * (1 - 0.25 * t) + 0.012 }, body, web, stars, fins,
  socket: 0.8, eyeGlow: 0.35,
  // the whiskers on the snout run out to the sides and stay below the eyes, whichever way he is seen
  barbel: [[1.1, -6.9, -0.5], [2.5, -7.9, -1.0], [4.3, -7.7, -1.5], [6.0, -6.6, -1.1], [7.2, -6.0, 0.1]], haze: (e, cav) => ({ m: 'hide', s: 0.52 - 0.5 * cav }),
  strand: (m, tone, { t, top }) => { const end = m === 'violet' ? 0.7 : 2; if (t > end) return { m: 'tip', s: 0.35 + 0.4 * (t - end) / (1 - end) + 0.15 * (top > 0.5) }; return { m: 'mane', s: 0.4 + 1.9 * tone + 0.36 * ss(0.04, 0.5, t) + (top > 0.5 ? 0.18 * ss(0.05, 0.4, t) : -0.18) }; },
  extra: (S, R) => { liner(S); forelock(S); plates(S); wings(S); ring(S, R); },
};
export const build = () => make(TENJIN);

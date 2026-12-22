// Lumyth (Light / Mystic, legendary): a cosmic spirit girl made of night sky. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a round periwinkle face with big glowing violet eyes, set in a ball of galaxy hair that spirals round
// a pink swirl at the back and throws one thick curl off the crown (to its left); a crown of gold stars; the pale rim of the
// hair frames the face and falls back over the shoulders onto the cape; from under the chest one thick rope of hair takes the
// place of legs, swings out to its left and coils round a little galaxy; thin loose strands loop off it. A dark starry cape with a spiral down the back flares out
// into two curled points, pale ribbons drift from under it, and two leaf-shaped wings carry a crescent moon each.
// The stance is the game's: facing -Y, both palms up, everything but the curl and the rope mirrored.
//
// make(opts) is the body Lumyth Tenjin (lumyth_tenjin.mjs) shares; the painting tools at the top (sheets, stars, ropes of
// strands, the galaxy ramps) also serve Noxmyth (noxmyth.mjs), its dark twin.
import { MeshoptSimplifier } from 'meshoptimizer';
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, hex, len, lerp3, mix, mul, placeAt, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { chainW } from './lib/parts.mjs';

// ---- tools ------------------------------------------------------------------------------------------------------------

/**
 * The night sky's colours: `stops` = [[hue 0..1, ramp], …] become ramps g0…gN, so a paint picks a hue as well as a shade
 * (`sky(hue)` is the ramp's name) and neighbouring vertices blend.
 */
export function skyRamps(stops, n = 12, pre = 'g') {
  const at = (r, t) => { for (let i = 1; i < r.length; i++) if (t <= r[i][0]) return lerp3(hex(r[i - 1][1]), hex(r[i][1]), (t - r[i - 1][0]) / (r[i][0] - r[i - 1][0])); return hex(r[r.length - 1][1]); };
  const toHex = (c) => `#${c.map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('')}`;
  const out = {};
  for (let i = 0; i <= n; i++) {
    const h = i / n;
    let k = 1; while (k < stops.length - 1 && h > stops[k][0]) k++;
    const f = clamp((h - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0]));
    out[`${pre}${i}`] = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 1].map((t) => [t, toHex(lerp3(at(stops[k - 1][1], t), at(stops[k][1], t), f))]);
  }
  return out;
}
export const sky = (h, n = 12, pre = 'g') => `${pre}${Math.round(clamp(h) * n)}`;
/** A repeating table of colour bands [[at 0..1, hue, shade], …] read at any phase (in cycles), eased from band to band. */
export function bands(table) {
  return (ph) => {
    const x = ph - Math.floor(ph);
    const n = table.length;
    let i = n - 1; for (let k = 0; k < n; k++) if (table[k][0] <= x) i = k;
    if (x < table[0][0]) i = n - 1;
    const a = table[i]; const b = table[(i + 1) % n];
    const gap = ((b[0] - a[0]) % 1 + 1) % 1 || 1; const d = ((x - a[0]) % 1 + 1) % 1;
    const f = ss(0.15, 0.85, d / gap);
    return { h: mix(a[1], b[1], f), s: mix(a[2], b[2], f) };
  };
}

/** Mesh tools beside the kernel's: they write into the same model. */
export function kit(S, ramps) {
  const names = Object.keys(ramps);
  const R = Object.fromEntries(Object.entries(ramps).map(([k, st]) => [k, st.map(([t, c]) => [t, hex(c)])]));
  const rgb = (m, s) => { const st = R[m]; if (!st) throw new Error(`no ramp '${m}'`); const x = clamp(s); for (let i = 1; i < st.length; i++) if (x <= st[i][0]) return lerp3(st[i - 1][1], st[i][1], (x - st[i - 1][0]) / (st[i][0] - st[i - 1][0] || 1)); return st[st.length - 1][1]; };
  /** Adds an indexed mesh, like the kernel's own push. */
  function push(name, v, T, { ao = 1, whole = false, occludes = true } = {}) {
    const M = S.M; const base = M.pos.length / 3;
    for (const q of v) {
      const mat = names.indexOf(q.m);
      if (mat < 0) throw new Error(`${name}: no ramp '${q.m}'`);
      M.pos.push(...q.p); M.nrm.push(...unit(q.n)); M.mat.push(mat); M.s.push(q.s ?? 0.9); M.glow.push(q.glow ?? 0); M.ao.push(q.ao ?? ao);
      const w = q.skin.filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = w.reduce((a, x) => a + x[1], 0) || 1;
      M.skin.push(w.map(([j, x]) => [j, x / sum]));
    }
    const t0 = M.idx.length;
    for (const i of T) M.idx.push(base + i);
    M.parts.push({ name, triangles: T.length / 3 });
    if (!occludes) M.occ.push([t0, M.idx.length]);
    if (whole || !occludes) M.keep.push([t0, M.idx.length]);
  }
  /**
   * A closed sheet (cloth, a wing, a decal): at(u, v) its middle surface, `thick(u, v)` its thickness, both faces painted by
   * paint({ u, v, p, n, back }), sampled nu x nv and cut to about `tris` triangles that follow the painting.
   * `back: false` leaves the far side off (a decal lying on a skin); `rim` is the share of it that thins towards the edge
   * (0: none, for a sheet whose edge is covered). `out` is a direction or (p) => direction the front faces.
   */
  function sheet(name, { nu, nv, at, thick = () => 0.2, paint, skin, tris = 600, error = 0.02, out, back = true, colour = 0.8, ao = 1, whole = false, occludes = true, rim = 0.06 }) {
    const v = []; const T = []; const W = nu + 1;
    const e = 1e-3;
    const raw = (a, b) => cross(sub(at(Math.min(1, a + e), b), at(Math.max(0, a - e), b)), sub(at(a, Math.min(1, b + e)), at(a, Math.max(0, b - e))));
    const face = (p) => unit(typeof out === 'function' ? out(p) : out);
    // one side is the front all over: judged on the whole sheet, for a deep fold may well look away from `out`
    let sum = 0; for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) sum += dot(unit(raw(i / 12, j / 12)), face(at(i / 12, j / 12)));
    const nrm = (a, b, p) => { const n = raw(a, b); return len(n) < 1e-12 ? face(p) : mul(unit(n), sum < 0 ? -1 : 1); };
    for (const sd of back ? [1, -1] : [1]) {
      const base = v.length;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const a = i / nu; const b = j / nv;
        const c = at(a, b); const n = nrm(a, b, c);
        const edge = rim <= 0 ? 1 : Math.min(ss(0, rim, a), ss(1, 1 - rim, a), ss(0, rim, b), ss(1, 1 - rim, b));
        const p = back ? add(c, mul(n, (sd * thick(a, b) * edge) / 2)) : add(c, mul(n, thick(a, b)));
        const m = mul(n, sd);
        v.push({ p, n: m, ...paint({ u: a, v: b, p, n: m, back: sd < 0 }) });
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = base + j * W + i; const b = a + 1; const c = a + W; const d = c + 1;
        T.push(a, b, d, a, d, c);
      }
    }
    for (let t = 0; t < T.length; t += 3) {
      const [a, b, c] = [v[T[t]], v[T[t + 1]], v[T[t + 2]]];
      if (dot(cross(sub(b.p, a.p), sub(c.p, a.p)), add(a.n, add(b.n, c.n))) < 0) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
    }
    const P = new Float32Array(v.flatMap((q) => q.p));
    const A = new Float32Array(v.length * 6);
    v.forEach((q, i) => A.set([...q.n, ...rgb(q.m, q.s)], i * 6));
    const [o] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(T), P, 3, A, 6, [0.3, 0.3, 0.3, colour, colour, colour], null, Math.min(T.length, tris * 3), error, []);
    const map = new Map(); const w = []; const X = [];
    for (const i of o) { if (!map.has(i)) { map.set(i, w.length); w.push({ ...v[i], skin: skin(v[i].p, v[i]) }); } X.push(map.get(i)); }
    push(name, w, X, { ao, whole, occludes });
  }
  /** A flat-shaded star with `n` points and a raised middle on both sides. `n4`: the thin sparkle (one side only). */
  function star(name, { at, out, up, r, inner = 0.45, points = 5, h = 0.3, m, s = 0.9, lo = 0.3, glow = 0, skin, back = true, ao = 0.2 }) {
    const N = unit(out); const U = across(up, N); const B = cross(U, N);
    const ring = Array.from({ length: points * 2 }, (_, i) => { const a = (i * Math.PI) / points; const q = i % 2 ? r * inner : r; return add(at, add(mul(U, Math.cos(a) * q), mul(B, Math.sin(a) * q))); });
    const v = []; const T = []; const sk = skin(at);
    for (const sd of back ? [1, -1] : [1]) {
      const c = add(at, mul(N, h * sd));
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        let n = unit(cross(sub(p, c), sub(q, c))); const f = dot(n, mul(N, sd)) < 0; if (f) n = mul(n, -1);
        const nn = back ? n : N;
        const lit = back ? s - lo * (0.5 - 0.5 * dot(n, unit([-0.4, -0.5, 0.75]))) : s;
        const o = v.length;
        v.push({ p: c, n: nn, m, s: lit + 0.12, glow, skin: sk }, { p, n: nn, m, s: lit, glow: glow * 0.6, skin: sk }, { p: q, n: nn, m, s: lit, glow: glow * 0.6, skin: sk });
        T.push(o, ...(f ? [o + 2, o + 1] : [o + 1, o + 2]));
      });
    }
    push(name, v, T, { ao, occludes: false });
  }
  return { push, sheet, star, rgb };
}

/** The unit square on the unit disc: no crowded middle. */
export const disc = (u, v) => { const a = u * 2 - 1; const b = v * 2 - 1; return [a * Math.sqrt(1 - (b * b) / 2), b * Math.sqrt(1 - (a * a) / 2)]; };
/** The point where a ray from `from` along `dir` meets a field's skin (from outside in), pushed out by `off`. */
export function onto(f, from, dir, off = 0) {
  let p = from;
  // small steps: away from a skin the field only says "far" (8), and a long one would jump right through
  for (let i = 0; i < 160; i++) { const d = f.at(...p); if (d < 0.004) break; p = add(p, mul(dir, clamp(d * 0.7, 0.01, 0.4))); }
  if (Math.abs(f.at(...p)) > 0.25) throw new Error(`the ray from ${from.map((x) => x.toFixed(2))} along ${dir.map((x) => x.toFixed(2))} misses the skin`);
  return off ? add(p, mul(f.grad(...p), off)) : p;
}

/**
 * A rope of hair: `n` lens-shaped strands wound round the curve `pts` (R(t) its radius), plus the dark core between them.
 * col(i) gives a strand its { h, s } ; `end(i)` lets a strand stop early, `depth` flattens the rope along `up`.
 */
export function rope(S, name, { pts, R, n = 8, seg = 30, sides = 5, twist = 0, up = [0, -1, 0], depth = 0.8, col, skin, wide = 1.4, fat = 0.42, start = () => 0, end = () => 1, core = true, coreM, pre = 'g', at0 = 0, ao = 0.65, root = 0 }) {
  const grow = (t) => (root ? 0.03 + 0.97 * ss(0, root, t) ** 0.7 : 1);
  const T = (t) => { const e = 0.004; return unit(sub(spline(pts, Math.min(1, t + e)), spline(pts, Math.max(0, t - e)))); };
  const frame = (t) => { const tan = T(t); const U = across(up, tan); return { c: spline(pts, t), U, B: cross(tan, U) }; };
  if (core) S.sweep(`${name} core`, { pts, seg, sides: 8, up, width: (t) => R(t) * 0.86, thick: (t) => R(t) * 0.86 * depth, paint: () => coreM, skin });
  for (let i = 0; i < n; i++) {
    const a0 = start(i); const a1 = end(i);
    const N = 26;
    const at = (q) => { const t = mix(a0, a1, q); const f = frame(t); const a = (i / n) * Math.PI * 2 + at0 + twist * t + (0.5 / n) * Math.PI * Math.sin(t * 15 + i * 2.4); const r = R(t) * 0.74; return { f, a, p: add(f.c, add(mul(f.B, Math.cos(a) * r), mul(f.U, Math.sin(a) * r * depth))) }; };
    const line = Array.from({ length: N + 1 }, (_, k) => at(k / N).p);
    const c = col(i);
    S.sweep(`${name} ${i}`, {
      pts: line, seg: Math.round(seg * (a1 - a0)), sides, round: 0.5, ao, caps: false,
      up: (q) => { const { f, a } = at(q); return add(mul(f.B, Math.cos(a)), mul(f.U, Math.sin(a) / depth)); },
      width: (q) => grow(mix(a0, a1, q)) * R(mix(a0, a1, q)) * Math.sin(Math.PI / n) * wide * (c.w ?? 1) * (1 + 0.22 * Math.sin(q * 11 + i * 1.7)) * (a1 < 1 ? 1 - ss(0.7, 1, q) * 0.98 : 1) * (a0 > 0 ? ss(0, 0.15, q) * 0.98 + 0.02 : 1) + 0.01,
      thick: (q) => grow(mix(a0, a1, q)) * R(mix(a0, a1, q)) * fat * (a1 < 1 ? 1 - ss(0.7, 1, q) * 0.98 : 1) + 0.01,
      paint: ({ t, top, side }) => { const k = c.at ? c.at(mix(a0, a1, t)) : c; return { m: k.m ?? sky(k.h, 12, pre), s: k.s - (top < 0 ? 0.3 : 0.2 * Math.abs(side) ** 2) + 0.06 * Math.max(0, top) }; },
      skin: (p, q) => skin(p, { ...q, t: mix(a0, a1, q.t) }),
    });
  }
}

// ---- the colours --------------------------------------------------------------------------------------------------------

export const LUMYTH = {
  ramps: {
    skin: [[0, '#2f2068'], [0.3, '#5b4ba4'], [0.6, '#a086d4'], [0.82, '#c4aaea'], [1, '#ead6fb']],
    pale: [[0, '#43348c'], [0.35, '#8d80cf'], [0.7, '#c8bff3'], [1, '#f6f0ff']],
    ink: [[0, '#0f0630'], [1, '#2c1466']],
    eye: [[0, '#4a1a90'], [0.3, '#8a3cd0'], [0.55, '#c874ee'], [0.78, '#f4b4fb'], [1, '#ffffff']],
    gold: [[0, '#5a3010'], [0.3, '#a8692a'], [0.6, '#dda04a'], [0.85, '#f8d878'], [1, '#fff4c4']],
    star: [[0, '#c9a0ed'], [1, '#ffffff']],
    moon: [[0, '#c98ae0'], [0.6, '#f4c4f4'], [1, '#fff0fb']],
  },
  // hue 0 violet night, 1/3 lilac, 2/3 pink, 1 the cyan shimmer
  sky: [
    [0, [[0, '#0f0630'], [0.3, '#321868'], [0.6, '#5f38a0'], [0.85, '#8a5cc4'], [1, '#b185dc']]],
    [1 / 3, [[0, '#190c44'], [0.3, '#553c98'], [0.6, '#9278c8'], [0.85, '#c0a8ea'], [1, '#e8d8fc']]],
    [2 / 3, [[0, '#1c0a48'], [0.3, '#5c2894'], [0.6, '#aa56cf'], [0.85, '#e48cf0'], [1, '#fcc8f8']]],
    [1, [[0, '#140f4c'], [0.3, '#4454a8'], [0.6, '#74a0dc'], [0.85, '#9cdcf8'], [1, '#e4fbff']]],
  ],
  hair: [[0, 0, 0.42], [0.12, 0, 0.62], [0.27, 0.6, 0.72], [0.4, 0.66, 0.84], [0.5, 0.34, 0.8], [0.62, 0.2, 0.62], [0.78, 0, 0.36], [0.9, 0.1, 0.5]],
  rope: [[0, 0.42], [0.04, 0.6], [0.25, 0.74], [0.4, 0.88], [0.94, 0.96], [0.62, 0.94], [0.66, 0.84], [0.3, 0.7], [0.08, 0.58], [0.34, 0.84], [0.02, 0.56], [0.6, 0.78], [0.1, 0.5]].map(([h, s]) => ({ h, s })),
  cape: [[0, 0, 0.36], [0.1, 0.04, 0.56], [0.2, 0.34, 0.74], [0.3, 0.62, 0.72], [0.38, 0.68, 0.88], [0.46, 0.4, 0.74], [0.58, 0.02, 0.5], [0.66, 0.9, 0.62], [0.74, 0.34, 0.74], [0.84, 0.06, 0.52], [0.93, 0, 0.32]],
  lining: { h: 0, s: 0.24 },
  disc: [[0, 0.98, 0.95], [0.16, 0.36, 0.9], [0.32, 0.64, 0.9], [0.5, 0.36, 0.96], [0.66, 0.96, 0.86], [0.82, 0.66, 0.84]],
  ribbon: { h: 0.36, s: 0.98, tip: 0.8 },
  wing: { rim: { h: 0.1, s: 0.5 }, tip: { h: 0.3, s: 0.72 }, mid: { h: 0.36, s: 0.86 }, root: { h: 0.62, s: 1.0 }, sheen: { h: 1, s: 0.96 }, edge: false },
  trim: null,
};

// ---- the skeleton's numbers -----------------------------------------------------------------------------------------------

const X = (p, m) => [p[0] * m, p[1], p[2]];
export const HC = [0, 0, 31]; const HE = [5.75, 5.6, 5.7];           // the ball of hair
const FC = [0, -1.45, 29.95]; const FE = [4.4, 4.3, 4.6];       // the face in it
export const COL = [
  [0, -0.6, 23.0], [0.4, -0.8, 20.7], [-0.6, -0.8, 18.2], [-1.6, -0.5, 15.7], [-1.2, 0.0, 13.2], [1.2, 0.7, 11.4], [4.7, 1.2, 10.7], [8.1, 1.2, 9.4], [9.6, 0.6, 7.0],
  [8.0, 0.0, 5.0], [5.6, -0.3, 5.3], [2.7, -0.4, 7.15], [-0.6, -0.4, 5.6], [-0.8, -0.4, 2.3], [2.0, -0.4, 0.6], [4.8, -0.4, 1.2], [5.7, -0.4, 2.5],
];
const COL_R = [1.7, 2.1, 2.8, 3.15, 3.15, 2.9, 2.5, 2.0, 1.6, 1.3, 1.15, 1.05, 0.95, 0.8, 0.6, 0.32, 0.05];
export const TAIL_N = 6;
export const colAt = (t) => spline(COL, t);
export const DISC = { at: [2.35, -0.4, 3.85], r: 2.65 };
export const CURL = [[-2.6, 0.4, 35.0], [1.0, 0.6, 35.3], [4.6, 0.7, 35.2], [7.4, 0.7, 34.7], [9.0, 0.6, 35.8], [8.4, 0.5, 37.6], [7.8, 0.5, 39.0], [8.6, 0.4, 40.0], [10.2, 0.3, 39.8]];
const CURL_R = [0.9, 1.9, 1.95, 1.7, 1.45, 1.15, 0.85, 0.5, 0.05];
export const CURL_N = 3;
const EYE = [2.2, 29.45];
export const J = {
  body: [0, 0, 20.5], chest: [0, 0, 22.4], head: [0, -0.2, 26.0],
  shoulder: { L: [2.35, -0.5, 23.9], R: [-2.35, -0.5, 23.9] },
  elbow: { L: [4.9, -1.5, 21.5], R: [-4.9, -1.5, 21.5] },
  wrist: { L: [6.7, -3.2, 23.6], R: [-6.7, -3.2, 23.6] },
  wing: { L: [3.4, 3.2, 24.2], R: [-3.4, 3.2, 24.2] }, wing2: { L: [11.7, 4.7, 28.1], R: [-11.7, 4.7, 28.1] },
  cape: [0, 2.6, 23.6], cape2: [0, 5.2, 18.8], capeL: [6.2, 3.0, 20.4], capeR: [-6.2, 3.0, 20.4],
  halo: [0, -0.2, 38.0],
  tail: Array.from({ length: TAIL_N }, (_, i) => colAt((i / TAIL_N) * 0.92 * 0.74)),
  curl: Array.from({ length: CURL_N }, (_, i) => spline(CURL, 0.16 + (i / CURL_N) * 0.72)),
  disc: DISC.at, orb: [0, -0.35, 23.3],
  lock: { L: [4.9, 1.4, 32.4], R: [-4.9, 1.4, 32.4] },
  eye: { L: [2.2, -4.95, 28.95], R: [-2.2, -4.95, 28.95] },
};
export const HALO_TILT = [17, 0, 0];
export const RIBBONS = [
  [[4.4, 1.6, 18.8], [6.9, 1.6, 15.6], [8.8, 2.0, 13.4], [11.6, 2.3, 12.8], [13.6, 2.0, 11.4], [13.4, 1.8, 9.6], [12.2, 1.7, 9.4]],
  [[3.2, 1.4, 18.0], [4.6, 1.5, 13.6], [4.9, 1.7, 11.6], [6.2, 1.6, 9.9], [6.6, 1.4, 8.2], [5.4, 1.3, 7.6]],
];
J.ribbon = { L: RIBBONS.map((r) => [r[0], r[3]]), R: RIBBONS.map((r) => [X(r[0], -1), X(r[3], -1)]) };

// ---- weights ------------------------------------------------------------------------------------------------------------------

export const colW = (t) => chainW('tail', TAIL_N, 'body', Math.min(1, t / 0.74), 0.92);
const trunkW = (p) => { const c = ss(20.4, 23.0, p[2]); return [['body', 1 - c], ['chest', c]]; };
export function capeW(p) {
  const low = ss(22.6, 17.0, p[2]); const sd = ss(3.5, 8.5, Math.abs(p[0])) * ss(22.5, 19.5, p[2]);
  const k = p[0] > 0 ? 'capeL' : 'capeR'; const on = ss(25.2, 23.4, p[2]);
  return [['chest', 1 - on], ['cape', on * (1 - low) * (1 - sd)], ['cape2', on * low * (1 - sd)], [k, on * sd]];
}
const curlW = (t) => { const x = clamp((t - 0.16) / 0.84); return chainW('curl', CURL_N, 'head', x, 0.9); };

// ---- the parts -------------------------------------------------------------------------------------------------------------------

export function build() { return make(LUMYTH); }

export function make(o) {
  const ramps = { ...o.ramps, ...skyRamps(o.sky) };
  const S = sculpture(ramps);
  const K = kit(S, ramps);
  const ctx = { S, K, o };
  const head = headParts(ctx);
  faceParts(ctx, head);
  body(ctx);
  hairRope(ctx);
  coil(ctx);
  cape(ctx);
  wings(ctx);
  ribbons(ctx);
  (o.halo ?? starHalo)(ctx);
  return S.finish({ aoGain: 0.8, lift: 0.12, cull: 0.004 });
}

const HEADW = () => [['head', 1]];
const D = (v) => unit(v);

/** The swirl of the hair: it winds out of a point at the back of the crown and closes in on the chin. */
export const SW = D([0.12, 0.8, 0.42]);
const SW1 = across([0, 0, 1], SW); const SW2 = cross(SW, SW1);
export function swirl(p, c = HC, e = HE) {
  const q = unit([(p[0] - c[0]) / e[0], (p[1] - c[1]) / e[1], (p[2] - c[2]) / e[2]]);
  const al = Math.acos(clamp(dot(q, SW), -1, 1)); const be = Math.atan2(dot(q, SW2), dot(q, SW1));
  return { al, ph: be / (Math.PI * 2) + 0.42 * Math.log(Math.tan(al / 2) + 0.06) };
}

function headParts({ S, K, o }) {
  const col = bands(o.hair);
  const f = field([-7, -7, 23.6], [7, 7, 38], 0.15);
  f.add(ell(HE, HC));
  f.add(cone([0, 2.2, 28], [0, 2.4, 25.0], 3.8, 2.6), 1.6);                      // the hair gathered in the nape
  f.warp([-7, -7, 24], [7, 7, 38], (x, y, z) => { const w = swirl([x, y, z]); return 0.2 * Math.cos(w.ph * 5 * Math.PI * 2) * ss(0.12, 0.5, w.al) + 0.07 * Math.cos(w.ph * 13 * Math.PI * 2); });
  f.sub(ell([4.1, 3.2, 4.2], [0, -6.3, 30.0]), 0.5);
  S.surface('hair', f, {
    tris: 3000, crease: 0.8, ao: 0.55, colour: 1.2, error: 0.04, skin: HEADW,
    paint: (p, n, { cav, ridge }) => {
      const w = swirl(p); const c = col(w.ph * 3);
      const core = ss(0.4, 0.1, w.al);
      return { m: sky(mix(c.h, 0.62, core)), s: mix(c.s, 0.9, core) + 0.12 * ss(-1, -4, p[1]) - 0.5 * cav * (1 - 0.6 * ss(-2, -4, p[1])) + 0.25 * (ridge - 0.4) + 0.06 * Math.cos(w.ph * 13 * Math.PI * 2) };
    },
  });
  // the dawn form's gold seams follow the same swirl
  if (o.seam) o.seam.hair.forEach(([at, a0, a1], i) => {
    const pts = Array.from({ length: 13 }, (_, k) => {
      const al = mix(a0, a1, k / 12); const be = Math.PI * 2 * (at - 0.42 * Math.log(Math.tan(al / 2) + 0.06));
      const d = add(mul(SW, Math.cos(al)), add(mul(SW1, Math.sin(al) * Math.cos(be)), mul(SW2, Math.sin(al) * Math.sin(be))));
      const q = unit([d[0] * HE[0], d[1] * HE[1], d[2] * HE[2]]);
      return onto(f, add(HC, mul(q, 9)), mul(q, -1), 0.02);
    });
    S.sweep(`seam hair ${i}`, { pts, seg: 22, sides: 4, round: 0.7, caps: false, up: (t) => sub(spline(pts, t), HC), width: (t) => 0.03 + 0.15 * Math.sin(Math.PI * t) ** 0.5, thick: 0.13, ao: 0.3, paint: () => ({ m: 'gold', s: 0.78 }), skin: HEADW });
  });
  // the curl off the crown, and what hangs behind it
  rope(S, 'curl', {
    pts: CURL, R: (t) => spline1(CURL_R, t), n: 7, seg: 26, twist: 1.9, depth: 0.9, up: [0, -1, 0.2],
    col: (i) => o.curl[i % o.curl.length],
    coreM: { m: 'g0', s: 0.18 }, skin: (p, { t }) => curlW(t),
  });
  const lockCol = (h, s) => ({ t, top, side }) => ({ m: sky(h + 0.12 * Math.sin(t * 5)), s: s - (top < 0 ? 0.26 : 0.2 * side * side) + 0.12 * ss(0.3, 0.9, t) });
  const lockW = (k) => (p, { t }) => { const w = ss(0.08, 0.6, t) * ss(1, 0.8, t); return [['head', 1 - w], [`lock${k}`, w]]; };
  const strand = (name, pts, w, th, h, s, k, seg = 14) => S.sweep(name, { pts, seg, sides: 6, round: 0.5, caps: false, up: (t, tan) => across([k === 'L' ? 0.5 : -0.5, -1, 0.1], tan), width: (t) => w * (Math.sin(Math.PI * clamp(0.12 + t * 0.88)) ** 0.7) + 0.03, thick: (t) => th * (Math.sin(Math.PI * clamp(0.12 + t * 0.88)) ** 0.7) + 0.03, paint: lockCol(h, s), skin: lockW(k) });
  for (const [k, m] of [['L', 1], ['R', -1]]) {
    const q = (list) => list.map((p) => X(p, m));
    const [a, b, c] = o.locks;
    strand(`lock a ${k}`, q([[4.4, 0.6, 33.8], [6.5, 0.7, 31.8], [6.7, 0.3, 29.4], [5.3, -0.5, 27.4], [3.9, -1.3, 26.2], [3.6, -1.6, 24.9]]), 1.05, 0.5, a.h, a.s, k, 15);
    strand(`lock b ${k}`, q([[4.6, 1.8, 32.6], [6.3, 2.2, 30.0], [5.9, 1.7, 27.6], [4.9, 0.9, 26.2], [6.1, 0.5, 25.0], [7.5, 0.6, 25.4]]), 0.85, 0.42, b.h, b.s, k, 14);
    if (m > 0) strand('lock loop', [[5.2, 1.2, 34.0], [7.6, 1.2, 33.8], [8.3, 1.1, 32.3], [7.0, 1.0, 31.2], [6.4, 0.8, 29.8], [7.2, 0.6, 28.2], [6.6, 0.2, 26.8]], 0.5, 0.36, c.h, c.s, 'L', 16);
    else strand('lock flick', [[-5.0, 0.2, 29.6], [-6.4, 0.2, 30.4], [-6.9, 0.2, 31.8], [-6.5, 0.2, 33.2]], 0.62, 0.36, a.h, a.s, 'R', 9);
  }
  return f;
}

function faceParts({ S, K, o }, hair) {
  const f = field([-5.6, -7, 24.4], [5.6, 2, 35.4], 0.14);
  f.add(ell(FE, FC));
  f.add(both(ell([1.5, 1.1, 1.2], [1.9, -4.35, 27.7])), 1.6);                      // soft cheeks
  f.sub(both(ell([1.7, 0.4, 1.6], [EYE[0], -5.75, EYE[1]])), 0.6);                // the shallowest of sockets
  S.surface('face', f, {
    tris: 1500, crease: 0.9, ao: 0.4, error: 0.03, skin: HEADW, keep: (p) => p[1] < -1.2,
    paint: (p, n, { cav, ridge }) => {
      const e = Math.hypot(p[0] / 4.2, (p[2] - 30) / 4.3);
      return { m: 'skin', s: 0.86 - 0.45 * cav + 0.1 * ridge - 0.2 * ss(0.85, 1.08, e) - 0.1 * ss(0.4, 1, -n[2]) };
    },
  });
  // straight back onto the face; past its edge (a lash) the point runs on along the cheek
  const F = (x, z, off = 0) => { const q = clamp(x, -3.6, 3.6); const p = onto(f, [q, -8, z], [0, 1, 0], off); return [x, p[1] + 0.8 * Math.abs(x - q), p[2]]; };
  for (const k of ['L', 'R']) {
    const m = k === 'L' ? 1 : -1; const [ex, ez] = EYE;
    const skin = () => [[`eye${k}`, 1]];
    const W = 1.2; const H = 1.36;
    const shape = (a) => { const c = Math.cos(a); const s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.86 * W, Math.sign(s) * Math.abs(s) ** (s > 0 ? 0.72 : 0.95) * H * (s > 0 ? 0.86 + 0.1 * c : 1) + 0.1 * c]; };   // the outer corner a touch higher
    const eyeXZ = (u, v) => { const [a, b] = disc(u, v); const q = Math.hypot(a, b); const [x, z] = shape(Math.atan2(b, a)); return [x * q, z * q, q]; };
    K.sheet(`eye ${k}`, {
      nu: 14, nv: 14, back: false, out: [0, -1, 0], tris: 9999, error: 0, colour: 1.2, ao: 0, whole: true, skin,
      at: (u, v) => { const [x, z] = eyeXZ(u, v); return F((ex + x) * m, ez + z); }, thick: (u, v) => { const q = eyeXZ(u, v)[2]; return 0.17 + 0.12 * (1 - q * q); },
      paint: ({ u, v }) => {
        const [x, z, r] = eyeXZ(u, v);
        const q = Math.hypot(x / 1.0, (z + 0.1) / 1.1);
        const core = ss(0.6, 0.18, Math.hypot(x - 0.12, (z + 0.08) / 1.2));
        const s = r > 0.95 ? 0.26 : 0.74 - 0.42 * ss(0.4, 1.3, q) - 0.3 * ss(0.1, 1.3, z);
        return { m: 'eye', s: mix(s, 1, core), glow: 0.12 + 0.24 * core };
      },
    });
    // the lash: a thick stroke over the lid that flicks out past the corner, and a thin line under the eye
    const edge = (deg, r = 1) => { const [x, z] = shape(deg * DEG); return [ex + x * r, ez + z * r]; };
    const stroke = (name, list, w, th = 0.12, off = 0.2, seg = 14) => S.sweep(name, {
      pts: list.map(([x, z]) => F(x * m, z, off)), seg, sides: 4, round: 0.3, caps: false, up: [0, -1, 0.05], width: w, thick: th, ao: 0, whole: true, paint: () => ({ m: 'ink', s: 0.4 }), skin,
    });
    stroke(`lash ${k}`, [edge(172, 1.02), edge(140, 1.06), edge(108, 1.09), edge(76, 1.1), edge(48, 1.12), edge(22, 1.16), [ex + 1.95, ez + 1.1]], (t) => 0.04 + 0.36 * Math.sin(Math.PI * clamp(0.04 + t * 0.94)) ** 0.9 * (0.35 + 0.8 * t), 0.13);
    stroke(`lash 2 ${k}`, [edge(24, 1.0), edge(6, 1.1), [ex + 1.72, ez + 0.42]], (t) => 0.2 * (1 - t) + 0.01, 0.12, 0.2, 5);
    stroke(`lid ${k}`, [edge(-150, 1), edge(-115, 1.02), edge(-80, 1.02), edge(-40, 1.02), edge(0, 1.02)], (t) => 0.01 + 0.05 * Math.sin(Math.PI * t) * (0.5 + t), 0.07, 0.12, 8);
    // the closed, smiling eye, inside the head until a clip brings it out
    S.sweep(`happy ${k}`, { pts: [[-1.25, -0.35], [-0.75, 0.25], [0, 0.5], [0.75, 0.3], [1.35, -0.25]].map(([x, z]) => F((ex + x) * m, ez + z - 0.1, -0.45)), seg: 12, sides: 4, round: 0.3, caps: false, up: [0, -1, 0.05], width: (t) => 0.05 + 0.17 * Math.sin(Math.PI * t), thick: 0.12, ao: 0, whole: true, occludes: false, paint: () => ({ m: 'ink', s: 0.5 }), skin: () => [[`happy${k}`, 1]] });
    S.sweep(`brow ${k}`, { pts: [[1.3, 31.9], [2.1, 32.2], [3.0, 32.1]].map(([x, z]) => F(x * m, z, 0.03)), seg: 6, sides: 4, round: 0.4, caps: false, up: [0, -1, 0], width: (t) => 0.02 + 0.14 * Math.sin(Math.PI * t), thick: 0.06, ao: 0.2, paint: () => ({ m: 'pale', s: 0.75 }), skin: HEADW });
  }
  S.sweep('smile', { pts: [[-0.8, 27.35], [-0.45, 27.08], [0, 26.98], [0.45, 27.08], [0.8, 27.35]].map(([x, z]) => F(x, z, 0.02)), seg: 10, sides: 4, round: 0.4, caps: false, up: [0, -1, 0], width: (t) => 0.03 + 0.09 * Math.sin(Math.PI * t), thick: 0.06, ao: 0, whole: true, paint: () => ({ m: 'ink', s: 0.7 }), skin: HEADW });
  // the pale rim: from the star on the forehead round the face, beside the jaw, back over the shoulders and onto the cape;
  // the chin, the throat and the star on the chest stay clear
  const rim = (name, pts, w, th, c, seg) => S.sweep(name, {
    pts, seg, sides: 5, round: 0.6, caps: false, up: (t) => { const p = spline(pts, t); return p[2] > 26.4 ? sub(p, add(HC, [0, 1, -0.6])) : sub(p, [0, 0.4, 22.5]); },
    width: (t) => w * (0.12 + 0.88 * ss(0, 0.2, t)) * (1 - 0.95 * ss(0.8, 1, t)), thick: (t) => th * (0.3 + 0.7 * ss(0, 0.2, t)) * (1 - 0.9 * ss(0.8, 1, t)), ao: 0.5,
    paint: ({ top, side }) => ({ m: c.m ?? sky(c.h), s: c.s - (top < 0 ? 0.3 : 0.25 * side * side) }),
    skin: (p) => { const n = ss(26.6, 24.4, p[2]); return [['head', 1 - n], ['chest', n]]; },
  });
  const [ra, rb, rc] = o.rim;
  /** A point on the hair, `th` degrees round from the face's axis and `phi` clockwise from the top. */
  const around = (th, phi, off = 0.04) => { const d = [Math.sin(th * DEG) * Math.sin(phi * DEG), -Math.cos(th * DEG), Math.sin(th * DEG) * Math.cos(phi * DEG)]; return onto(hair, add(add(HC, [0, 0, -0.6]), mul(d, 9)), mul(d, -1), off); };
  /** Down the side of the face at `th`, then behind the jaw, over the collar and a little way down the cape at its `u`. */
  const fall = (th, from, m, off, u, up = 0.16) => [
    ...Array.from({ length: 11 }, (_, i) => { const phi = mix(from, 140, i / 10); return around(mix(th, 96, ss(98, 142, phi)), phi * m, off); }),
    ...[[0.03, 0.75], [0.12, 0.42], [0.22, 0.2]].map(([v, lift]) => { const p = capeAt(u, v); return X(add(p, mul(unit([p[0], p[1] - 0.3, 1.4]), lift + up)), m); }),
  ];
  for (const m of [1, -1]) {
    rim(`rim a ${m}`, fall(49, 8, m, 0.02, 0.8), 0.72, 0.26, ra, 30);
    rim(`rim b ${m}`, fall(66, 12, m, 0.02, 0.73), 0.95, 0.3, m > 0 ? rb : rc, 28);
  }
  if (o.seam) rim('seam rim', fall(57, 4, 1, 0.2, 0.765, 0.32), 0.2, 0.2, { m: 'gold', s: 0.8 }, 30);
  rim('forelock', [around(33, 2, 0.1), around(38, -18, 0.2), around(48, -14, 0.25), around(58, 6, 0.2), around(66, 26, 0.12), around(76, 42, 0.02), around(88, 52, -0.15)], 0.6, 0.28, ra, 18);
  const sp = (name, p, r, out = [0, -1, 0], k = 'head') => K.star(name, { at: p, out, up: [0, 0, 1], r, inner: 0.2, points: 4, h: 0.05, m: 'star', s: 1, glow: 0.5, back: false, skin: () => [[k, 1]] });
  sp('sparkle brow', F(0, 32.6, 0.12), 1.0);
  if (o.cheeks) for (const [i, [x, z, q]] of [[3.0, 27.7, 0.3], [2.55, 27.35, 0.2], [3.35, 28.2, 0.18]].entries()) for (const m of [1, -1]) sp(`sparkle cheek ${i}${m}`, F(x * m, z, 0.08), q);
  const H = (d, r, i) => { const dir = unit(d); const p = onto(hair, add(HC, mul(dir, 9)), mul(dir, -1), 0.1); sp(`sparkle hair ${i}`, p, r, hair.grad(...p)); };
  [[[-0.8, 0.9, 0.5], 0.8], [[0.9, 0.4, -0.05], 0.5], [[0.3, 0.9, -0.55], 0.6], [[-0.9, -0.1, 0.35], 0.4], [[-0.45, 0.8, -0.15], 0.35], [[0.75, 0.5, 0.6], 0.45]].forEach(([d, r], i) => H(d, r, i));
}

function body({ S, K, o }) {
  const f = field([-7.4, -4.6, 19], [7.4, 3.6, 27.6], 0.13);
  f.add(cone([0, 0.1, 27.4], [0, -0.1, 24.6], 1.5, 1.35));
  f.add(ell([2.25, 1.55, 1.5], [0, -0.35, 23.9]), 0.9);                           // the shoulders
  f.add(ell([1.85, 1.5, 2.6], [0, -0.4, 22.2]), 0.8);
  f.add(both(ell([1.15, 0.7, 1.0], [0.85, -1.2, 23.2])), 1.1);
  for (const s of ['L', 'R']) {
    const [a, b, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]];
    f.add(cone(a, b, 0.95, 0.72), 0.5); f.add(cone(b, w, 0.76, 0.52), 0.25);
  }
  S.surface('body', f, {
    tris: 1500, crease: 0.7, ao: 0.6, error: 0.03,
    paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.8 - 0.6 * cav + 0.15 * (ridge - 0.3) - 0.16 * ss(0.2, -0.9, n[2]) - 0.15 * ss(-0.4, 1.5, p[1]) }),
    skin: (p) => {
      const s = p[0] > 0 ? 'L' : 'R'; const t = trunkW(p);
      const a = ss(1.7, 3.0, Math.abs(p[0]));
      const e = J.elbow[s]; const dir = unit(add(unit(sub(e, J.shoulder[s])), unit(sub(J.wrist[s], e))));
      const g = ss(-0.7, 0.7, dot(sub(p, e), dir));
      return [...t.map(([j, w]) => [j, w * (1 - a)]), [`arm${s}`, a * (1 - g)], [`fore${s}`, a * g]];
    },
  });
  K.star('sparkle chest', { at: onto(f, [0, -6, 24.1], [0, 1, 0], 0.14), out: [0, -1, 0.1], up: [0, 0, 1], r: 0.95, inner: 0.2, points: 4, h: 0.05, m: 'star', s: 1, glow: 0.5, back: false, skin: () => [['chest', 1]] });
  hands(S, o, 'skin', J, (s) => `fore${s}`);
}

/** An open hand, palm up, the fingers curling: x to the thumb, y along the fingers, z out of the palm. */
export function openHand(k = 1, claw = 0) {
  const f = field([-2.1, -1.2, -1.2], [2.1, 3.6, 2.4], 0.11);
  f.add(ell([0.78, 0.86, 0.42], [0, 0.62, 0]));
  f.add(cone([0, -0.7, 0], [0, 0.2, 0], 0.5, 0.52), 0.4);
  [[0.62, 1.0, 1.0], [0.22, 1.24, 1.16], [-0.2, 1.2, 1.1], [-0.6, 0.98, 0.9]].forEach(([x, y, L]) => {
    const sp = x * 0.35;
    const a = [x, y - 0.25, 0.02]; const b = [x + sp * 0.5, y + 0.55 * L * k, 0.22]; const c = [x + sp, y + 0.95 * L * k, 0.72]; const d = [x + sp * 1.1, y + (1.1 + claw * 0.4) * L * k, 1.3 + claw * 0.5];
    f.add(cone(a, b, 0.27, 0.24), 0.12); f.add(cone(b, c, 0.24, 0.2), 0.08); f.add(cone(c, d, 0.2, 0.05), 0.08);
  });
  f.add([cone([0.6, 0.2, 0.05], [1.25, 0.75, 0.45], 0.3, 0.24), cone([1.25, 0.75, 0.45], [1.4, 1.3, 1.05], 0.23, 0.05)], 0.12);
  return f;
}
/** Where a hand sits on its wrist: the fingers go on along the forearm, the palm turns up and in. */
export function handPlace(J2, s, palm = [-0.45, -0.25, 0.9], k = 1, along = null) {
  const y = along ? unit([along[0] * (s === 'L' ? 1 : -1), along[1], along[2]]) : unit(sub(J2.wrist[s], J2.elbow[s]));
  const m = s === 'L' ? 1 : -1;
  const z = across([palm[0] * m, palm[1], palm[2]], y);
  const c = cross(y, z);
  return placeAt(J2.wrist[s], [dot(c, [0, -1, 0]) > 0 ? c : mul(c, -1), y, z], k);
}
function hands(S, o, m, J2, joint) {
  const f = openHand();
  for (const s of ['L', 'R']) S.surface(`hand ${s}`, f, {
    tris: 480, error: 0.02, crease: 0.4, ao: 0.4, place: handPlace(J2, s, [-0.5, -0.35, 0.8], 1.12, [0.25, -0.45, 0.85]), skin: () => [[joint(s), 1]],
    paint: (p, n, { cav }) => ({ m, s: 0.86 - 0.55 * cav - 0.2 * ss(2.0, 2.6, p[1]) }),
  });
}

/** The rope of hair that takes the place of legs, with the loose strands that loop off it. */
export function hairRope({ S, o }) {
  const skin = o.ropeSkin ?? ((p, { t }) => { const w = colW(t); const c = 0.8 * ss(0.05, 0, t); return [...w.map(([j, x]) => [j, x * (1 - c)]), ['chest', c]]; });
  rope(S, 'rope', { pts: o.col ?? COL, R: (t) => spline1(o.colR ?? COL_R, t), n: o.rope.length, seg: o.ropeSeg ?? 50, sides: 4, twist: 2.4, at0: -0.9, depth: 0.82, col: (i) => o.rope[i], skin, coreM: { m: 'g0', s: 0.2 }, ao: 0.65, root: o.ropeRoot ?? 0, end: (i) => [1, 0.8, 1, 1, 0.9, 1, 0.84, 1, 0.76, 1, 0.88, 0.8, 1][i % 13] });
  const loose = (name, pts, w, c, t0, t1, seg = 16) => S.sweep(name, {
    pts, seg, sides: 5, round: 0.7, caps: false, up: [0, -1, 0], width: (t) => w * (0.15 + 0.85 * Math.sin(Math.PI * clamp(0.08 + 0.92 * t)) ** 0.6), thick: (t) => w * 0.8 * (0.15 + 0.85 * Math.sin(Math.PI * clamp(0.08 + 0.92 * t)) ** 0.6),
    paint: ({ top, t }) => ({ m: sky(c.h), s: c.s + 0.14 * Math.sin(t * 7) - (top < 0 ? 0.2 : 0) }), skin: (p, { t }) => colW(mix(t0, t1, t)),
  });
  const [a, b, c, d] = o.loose;
  loose('loose 1', [[1.6, 0.4, 13.4], [4.6, 0.6, 13.6], [7.6, 0.7, 13.7], [9.4, 0.7, 12.2], [8.9, 0.8, 10.2], [7.4, 0.9, 9.4]], 0.5, a, 0.24, 0.42);
  loose('loose 2', [[6.8, 0.3, 11.0], [9.8, -0.1, 10.2], [11.5, -0.3, 7.8], [10.6, -0.5, 5.2], [7.8, -0.6, 3.9], [5.4, -0.6, 4.6]], 0.46, b, 0.38, 0.6);
  loose('loose 3', [[-3.0, -0.6, 17.0], [-4.1, -0.5, 14.0], [-3.4, 0.0, 11.2], [-0.8, 0.5, 9.5], [2.6, 0.8, 8.8], [5.4, 1.0, 9.0]], 0.5, c, 0.12, 0.36);
  loose('loose 4', [[-2.6, 0.6, 18.4], [-4.9, 0.6, 15.6], [-4.8, 0.4, 13.0], [-3.6, 0.2, 10.4], [-2.8, 0.1, 9.6]], 0.62, d, 0.1, 0.2, 13);
}

/** The little galaxy the rope coils round. */
function coil({ S, K, o }) {
  if (o.coil) { o.coil({ S, K, o }); return; }
  const col = bands(o.disc);
  const skin = () => [['disc', 1]];
  for (const sd of [-1, 1]) K.sheet(`disc ${sd}`, {
    nu: 48, nv: 48, back: false, out: [0, sd, 0], tris: 460, error: 0.02, colour: 1.4, ao: 0.35, skin,
    at: (u, v) => { const [a, b] = disc(u, v); const q = Math.min(1, Math.hypot(a, b)); return add(DISC.at, [a * DISC.r, sd * (0.18 + 0.75 * Math.sqrt(1 - (q * 0.97) ** 2)), b * DISC.r]); }, thick: () => 0,
    paint: ({ u, v }) => {
      const [a, b] = disc(u, v); const q = Math.hypot(a, b);
      const c = col((Math.atan2(b, a) / Math.PI) - sd * 0.9 * Math.log(q + 0.12));
      const k = ss(0.36, 0.1, q);
      return { m: sky(mix(c.h, 0.4, k)), s: mix(c.s - 0.25 * ss(0.78, 1, q), 1, k), glow: 0.25 * ss(0.8, 0.1, q) };
    },
  });
  // the little galaxy it plays with: kept inside the chest until the rig takes it out
  const orb = [0, -0.35, 23.3];
  K.sheet('orb', {
    nu: 26, nv: 26, back: false, out: [0, -1, 0], tris: 200, error: 0.01, colour: 1.4, ao: 0, whole: true, occludes: false, skin: () => [['orb', 1]],
    at: (u, v) => { const [a, b] = disc(u, v); const q = Math.min(1, Math.hypot(a, b)); return add(orb, [a * 0.8, -0.05 - 0.3 * Math.sqrt(1 - (q * 0.98) ** 2), b * 0.8]); }, thick: () => 0,
    paint: ({ u, v }) => { const [a, b] = disc(u, v); const q = Math.hypot(a, b); const c = col((Math.atan2(b, a) / Math.PI) + 0.9 * Math.log(q + 0.12)); const k = ss(0.5, 0.15, q); return { m: sky(mix(c.h, 0.4, k)), s: mix(c.s, 1, k), glow: 0.5 }; },
  });
}

/** The cape: from the shoulders round the back, flaring into two long points that curl at their tips. */
export function capeAt(u, v) {
  const s = u * 2 - 1; const as = Math.abs(s); const m = Math.sign(s) || 1;
  const th = s * 128 * DEG;                                   // round from straight behind
  const top = [Math.sin(th) * 2.75, 0.35 + Math.cos(th) * 2.35, 25.2 - 0.55 * as - 0.5 * ss(0.8, 1, as)];
  const pt = Math.exp(-(((as - 0.7) / 0.14) ** 2));             // the long point on either side
  const wv = Math.sin(s * 9.5 + 0.7) * 0.5 + 0.5;               // folds
  const rx = 7.2 + 6.4 * pt - 2.2 * ss(0.8, 1, as); const ry = 6.4 - 2.6 * ss(0.5, 1, as) - 0.9 * pt;
  const hz = spline1([13.2, 13.6, 14.6, 17.4, 17.6, 18.4], as) - 1.2 * pt + 0.9 * Math.sin(s * 5 + 0.4) * (1 - as);
  const hem = [Math.sin(th * (1 - 0.12 * pt)) * rx, 0.4 + Math.cos(th) * ry + 1.6 * pt, hz];
  // over the shoulders first, then out and down
  const k = ss(0, 0.32, v); const fl = v ** (1.35 - 0.35 * pt);
  const drop = mix(v, v ** 0.75, 0.6);
  let p = [mix(top[0], hem[0], fl) + top[0] * 0.24 * k * (1 - v), mix(top[1], hem[1], fl) + (top[1] - 0.3) * 0.22 * k * (1 - v), mix(top[2], hem[2], drop) + 0.0];
  const amp = 0.75 * v ** 1.6 * (1 - 0.6 * pt);
  const out = unit([Math.sin(th), Math.cos(th), 0.2]);
  p = add(p, mul(out, amp * (Math.sin(s * 21) * 0.8 + wv * 0.4)));
  // the tip curls: down, then back up a little
  const cu = pt * ss(0.72, 1, v);
  p = add(p, [m * 0.5 * cu, -0.8 * cu, -3.0 * cu * cu + 1.5 * pt * Math.sin(Math.PI * clamp(v * 1.15)) * 0.9]);
  return p;
}
const GAL = [0.4, 20.0];
export function capeBack(o) {
  const col = bands(o.cape);
  return (p, v) => {
    const dx = p[0] - GAL[0]; const dz = (p[2] - GAL[1]) * 1.12; const r = Math.hypot(dx, dz) + 0.12;
    const c = col(Math.atan2(dz, dx) / Math.PI - 0.85 * Math.log(r) * 0.72);
    const core = ss(1.5, 0.35, r); const far = ss(7, 12, r);
    return { m: sky(mix(c.h, core > 0 ? o.capeCore.h : 0, core)), s: mix(c.s * (1 - 0.12 * far), o.capeCore.s, core), core, v };
  };
}
export function cape({ S, K, o }) {
  const bk = capeBack(o);
  K.sheet('cape', {
    nu: 150, nv: 60, at: (u, v) => capeAt(u, o.tatter ? v * (1 - o.tatter(u)) : v), thick: () => 0.32, out: (p) => [p[0], p[1] + 0.8, 1.5], tris: o.capeTris ?? 3600, error: 0.012, colour: 0.9, ao: 0.75, skin: capeW,
    paint: ({ u, v, p, back }) => {
      const hem = o.trim ? 0.955 : 0.972;
      const as = Math.abs(u * 2 - 1);
      if (v > hem || as > 0.985) return o.trim ? { m: 'gold', s: 0.72 } : { m: sky(0.36), s: 0.62 };
      if (back) { const w = 0.5 + 0.5 * Math.sin(u * 40); return { m: sky(o.lining.h + 0.3 * ss(0.55, 1, v)), s: o.lining.s + 0.1 * w + 0.22 * ss(0.5, 1, v) }; }
      const c = bk(p, v);
      return { m: c.m, s: c.s + 0.05 * Math.sin(u * 60), glow: 0 };
    },
  });
  if (o.seam) {
    const near = []; for (let a = 0.12; a <= 0.88; a += 0.006) for (let v = 0.12; v <= 0.95; v += 0.02) { const p = capeAt(a, v); if (p[1] > 1.5) near.push(p); }
    o.seam.cape.forEach(([at, r0, r1], i) => {
      const pts = [];
      for (let k = 0; k <= 14; k++) {
        const r = r0 * (r1 / r0) ** (k / 14); const a = Math.PI * (at + 0.612 * Math.log(r));
        const [x, z] = [GAL[0] + Math.cos(a) * r, GAL[1] + (Math.sin(a) * r) / 1.12];
        let g = 1e9; let y = 0; for (const p of near) { const d = Math.hypot(p[0] - x, p[2] - z); if (d < g) { g = d; y = p[1]; } }
        if (g > 0.5) break;
        pts.push([x, y + 0.2, z]);
      }
      if (pts.length > 4) S.sweep(`seam cape ${i}`, { pts, seg: 26, sides: 4, round: 0.7, caps: false, up: (t) => { const p = spline(pts, t); return [p[0] * 0.5, p[1] + 0.8, 1]; }, width: (t) => 0.03 + 0.17 * Math.sin(Math.PI * t) ** 0.5, thick: 0.15, ao: 0.3, paint: () => ({ m: 'gold', s: 0.78 }), skin: capeW });
    });
  }
  if (o.collar === false) { sparkles(); return; }
  // the collar: a rolled edge round the nape that ends in two lapels over the shoulders
  const roll = (name, pts, w, th, c, seg = 18) => S.sweep(name, { pts, seg, sides: 6, round: 0.7, caps: false, up: (t) => { const p = spline(pts, t); return [p[0] * 0.8, p[1] - 0.2, 1.6]; }, width: w, thick: th, ao: 0.6, paint: ({ side, top, t }) => (side * c.dir > 0.4 ? (o.trim ? { m: 'gold', s: 0.75 } : { m: 'pale', s: 0.6 }) : { m: sky(c.h + 0.1 * Math.sin(t * 9)), s: c.s - (top < 0 ? 0.15 : 0) }), skin: (p) => [['chest', 1]] });
  roll('collar', [[-3.7, -1.3, 24.2], [-4.4, 0.8, 25.4], [-3.0, 3.0, 26.4], [0, 4.0, 26.9], [3.0, 3.0, 26.4], [4.4, 0.8, 25.4], [3.7, -1.3, 24.2]], (t) => 0.2 + 1.35 * Math.sin(Math.PI * t) ** 0.4, 0.42, { h: 0.04, s: 0.5, dir: 1 }, 26);
  for (const m of [1, -1]) roll(`lapel ${m}`, [[1.5, -1.9, 24.9], [2.9, -1.5, 25.0], [4.0, -0.6, 24.2], [4.5, 0.4, 22.8]].map((p) => X(p, m)), (t) => 0.1 + 0.95 * Math.sin(Math.PI * clamp(0.15 + 0.8 * t)), 0.4, { h: 0.08, s: 0.5, dir: m }, 12);
  sparkles();
  function sparkles() {
  const sp = (i, u, v, r) => { const p = capeAt(u, v); const q = [capeAt(u + 0.004, v), capeAt(u - 0.004, v), capeAt(u, v + 0.004), capeAt(u, v - 0.004)]; let n = unit(cross(sub(q[0], q[1]), sub(q[2], q[3]))); if (dot(n, [p[0], p[1] + 0.8, 1.5]) < 0) n = mul(n, -1); K.star(`sparkle cape ${i}`, { at: add(p, mul(n, 0.26)), out: n, up: [0, 0, 1], r, inner: 0.2, points: 4, h: 0.04, m: 'star', s: 1, glow: 0.5, back: false, skin: () => capeW(p) }); };
  [[0.2, 0.62, 0.8], [0.8, 0.6, 0.8], [0.34, 0.86, 0.6], [0.7, 0.82, 0.55], [0.42, 0.3, 0.4], [0.62, 0.42, 0.4], [0.12, 0.8, 0.45], [0.88, 0.78, 0.45]].forEach(([u, v, r], i) => sp(i, u, v, r));
  }
}

/** A leaf-shaped blade of a wing: `mid` its spine, w(t) its half width, bent along the wing's plane. */
export function wings({ S, K, o }) {
  const w0 = o.wing;
  const blades = w0.blades ?? [
    // [spine, half widths, which side leads]
    { mid: [[3.0, 3.4, 23.7], [6.4, 3.9, 25.0], [9.8, 4.6, 27.0], [12.7, 5.3, 29.9], [14.5, 5.9, 33.4], [14.7, 6.2, 37.6]], w: [0.5, 2.0, 2.75, 2.5, 1.55, 0.02], y: 0, tris: 620 },
    { mid: [[5.0, 3.9, 24.2], [8.6, 4.5, 24.8], [11.8, 5.2, 26.2], [14.4, 5.8, 28.4], [16.0, 6.2, 31.2]], w: [0.4, 1.7, 1.75, 1.15, 0.02], y: 0.3, tris: 320 },
    { mid: [[4.4, 3.9, 23.4], [7.6, 4.5, 23.2], [10.6, 5.1, 23.8], [13.2, 5.7, 25.3], [14.8, 6.1, 27.2]], w: [0.4, 1.4, 1.4, 0.85, 0.02], y: 0.55, tris: 270 },
    { mid: [[3.8, 3.9, 23.0], [6.4, 4.4, 22.0], [9.0, 4.9, 21.8], [11.6, 5.4, 22.9]], w: [0.4, 1.0, 0.85, 0.02], y: 0.75, tris: 180 },
  ];
  const skinW = (k) => (p) => { const b = ss(9.1, 13.5, Math.abs(p[0])); return [[`wing${k}`, 1 - b], [`wing2${k}`, b]]; };
  for (const [k, m] of [['L', 1], ['R', -1]]) blades.forEach((b, i) => {
    const at = (u, v) => {
      const c = spline(b.mid, u); const e = 0.004;
      const tan = unit(sub(spline(b.mid, Math.min(1, u + e)), spline(b.mid, Math.max(0, u - e))));
      const n = across([-0.28, -1, 0], tan); const side = cross(n, tan);     // side points up the wing
      const x = v * 2 - 1; const w = spline1(b.w, u);
      const q = add(add(c, mul(side, x * w)), mul(n, 0.3 * (1 - x * x) * Math.min(1, w)));
      return X(add(q, [1.5, b.y, 0.9]), m);
    };
    K.sheet(`wing ${k}${i}`, {
      nu: 54, nv: 22, at, thick: () => 0.3, out: [0, -1, 0], tris: b.tris, error: w0.paint ? 0.05 : 0.012, colour: 1.0, ao: 0.45, skin: skinW(k),
      paint: ({ u, v }) => {
        const x = v * 2 - 1; const ax = Math.abs(x);
        if (w0.paint) return w0.paint(u, x, i);
        if (ax > (w0.edge ? 0.8 : 0.9)) return w0.edge ? { m: 'gold', s: 0.8 - 0.12 * ss(0.92, 1, ax) } : { m: sky(mix(0.4, w0.rim.h, ss(0.3, 0.6, u))), s: mix(0.92, w0.rim.s, ss(0.25, 0.65, u)) };
        const far = ss(0.25, 0.75, u); const near = ss(0.36, 0.05, u);
        const wave = 0.5 + 0.5 * Math.sin(u * 17 + x * 3.2 + i);
        const sheen = ss(0.55, 0.95, wave) * ss(0.62, 0.3, u);
        const barb = 0.05 * Math.sin((u * 16 - ax * 2.2) * Math.PI * 2) - 0.1 * Math.exp(-((x / 0.09) ** 2)) * u;
        const c = sheen > 0.5 ? w0.sheen : near > 0.45 ? w0.root : far > 0.5 ? w0.tip : w0.mid;
        return { m: sky(c.h), s: c.s + barb - 0.1 * far * ss(0.5, 1, ax) };
      },
    });
    if (i === 0 && w0.badge) w0.badge({ S, K, at, k, m, skin: skinW(k) });
    else if (i === 0) {
      // the crescent moon and the sparkles, on both faces
      const C = [0.44, 0.44];
      const near = []; for (let a = 0.2; a <= 0.75; a += 0.01) for (let q = 0.05; q <= 0.95; q += 0.03) near.push(at(a, q));
      const yOn = (x, z) => near.reduce((g, p) => { const d = Math.hypot(p[0] - x, p[2] - z); return d < g[0] ? [d, p[1]] : g; }, [9, 0])[1];
      for (const sd of [1, -1]) {
        const c = at(C[0], C[1]);
        const pts = Array.from({ length: 15 }, (_, j) => { const a = (225 + (270 * j) / 14) * DEG; const x = c[0] + m * Math.cos(a) * 1.35; const z = c[2] + Math.sin(a) * 1.35; return [x, yOn(x, z) - sd * 0.2, z]; });
        S.sweep(`moon ${k}${sd}`, { pts, seg: 14, sides: 4, round: 0.4, caps: false, up: [0, -sd, 0], width: (t) => 0.03 + 0.5 * Math.sin(Math.PI * t) ** 1.1, thick: 0.1, ao: 0, occludes: false, paint: ({ side }) => ({ m: 'moon', s: 0.92 - 0.1 * Math.abs(side), glow: 0.2 }), skin: skinW(k) });
        const st = (du, dv, r, j) => { const p = at(du, dv); K.star(`sparkle wing ${k}${sd}${j}`, { at: add(p, [0, -sd * 0.24, 0]), out: [0, -sd, 0], up: [0, 0, 1], r, inner: 0.2, points: 4, h: 0.04, m: 'star', s: 1, glow: 0.5, back: false, skin: skinW(k) }); };
        st(0.68, 0.45, 0.62, 0); st(0.82, 0.55, 0.45, 1); st(0.27, 0.6, 0.45, 2); if (sd > 0) st(0.57, 0.78, 0.35, 3);
      }
    }
  });
}

export function ribbons({ S, o }) {
  const c = o.ribbon;
  for (const [k, m] of [['L', 1], ['R', -1]]) RIBBONS.forEach((r, i) => S.sweep(`ribbon ${k}${i}`, {
    pts: r.map((p) => X(p, m)), seg: 18, sides: 5, round: 0.4, caps: false, up: (t, tan) => across([0.2 * m, -1, 0.35], tan),
    width: (t) => (i ? 0.72 : 0.92) * (Math.sin(Math.PI * clamp(0.03 + 0.97 * t ** 0.8)) ** 0.75) + 0.02, thick: (t) => 0.3 * (1 - 0.8 * t) + 0.02, ao: 0.35,
    paint: ({ t, side, top }) => ({ m: sky(c.h + 0.26 * Math.sin(t * 6 + i)), s: mix(c.s, c.tip, t) + 0.08 - 0.22 * side * side - (top < 0 ? 0.12 : 0) }),
    skin: (p, { t }) => { const a = ss(0, 0.22, t); const b = ss(0.4, 0.75, t); const n = `rib${k}${i + 1}`; return [['cape2', 0.5 * (1 - a)], [`cape${k}`, 0.5 * (1 - a)], [`${n}a`, a * (1 - b)], [`${n}b`, a * b]]; },
  }));
}

/** The crown of gold stars on its thin ring. */
function starHalo({ S, K }) {
  const [c, t] = [J.halo, HALO_TILT[0] * DEG]; const r = 4.55;
  const P = (a, q = r, h = 0) => { const y = -Math.cos(a) * q; return add(c, [Math.sin(a) * q, y * Math.cos(t) - h * Math.sin(t), y * Math.sin(t) + h * Math.cos(t)]); };
  const skin = () => [['halo', 1]];
  S.sweep('halo ring', { pts: Array.from({ length: 25 }, (_, i) => P((i / 24) * Math.PI * 2)), seg: 36, sides: 5, caps: false, up: [0, 0, 1], width: () => 0.15, thick: 0.17, ao: 0.3, occludes: false, paint: ({ top }) => ({ m: 'gold', s: 0.55 + 0.25 * top }), skin });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const out = sub(P(a, r + 1), P(a, r)); const big = i % 4 === 0; K.star(`halo star ${i}`, { at: P(a, r + 0.05), out, up: sub(P(a, r, 1), P(a, r, 0)), r: big ? 1.45 : i % 2 ? 0.95 : 1.15, inner: 0.5, h: 0.42, m: 'gold', s: 0.95, lo: 0.42, glow: 0.12, skin }); }
}

Object.assign(LUMYTH, {
  curl: [{ h: 0.02, s: 0.46 }, { h: 0.6, s: 0.8 }, { h: 0.66, s: 0.7 }, { h: 0.08, s: 0.52 }, { h: 0.32, s: 0.7 }, { h: 0, s: 0.36 }, { h: 0.48, s: 0.62 }],
  locks: [{ h: 0.12, s: 0.6 }, { h: 0.5, s: 0.66 }, { h: 0.02, s: 0.44 }],
  rim: [{ m: 'pale', s: 0.92 }, { h: 0.66, s: 0.82 }, { h: 0.96, s: 0.86 }],
  loose: [{ h: 0.05, s: 0.46 }, { h: 0.4, s: 0.7 }, { h: 0.05, s: 0.42 }, { h: 0.1, s: 0.46 }],
  capeCore: { h: 0.5, s: 0.98 },
  cheeks: true,
  ropeRoot: 0.075,
});

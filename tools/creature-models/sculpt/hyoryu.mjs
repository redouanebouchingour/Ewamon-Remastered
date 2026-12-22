// Hyoryu (Ice / Dragon, legendary): a frost serpent rearing up out of its own figure eight. Sculpted (src/sculpt.mjs).
//
// From the sprite: a long teal body with a mint belly of overlapping plates and an indigo back; the coil runs out to its
// left, over, and back behind the body to the right, where the tail ends in a crescent blade of ice with a barb. A slim,
// blunt-nosed dragon's head with a calm pale eye, two tall horns and a third on the brow, ice fins behind the cheeks, a
// white mane blown back into curls, two clawed arms (one raised, one low) with ice at the shoulders and the elbows,
// crystals over the top of the coil, and two wings: an indigo-and-mint arm and a fan of long crystal feathers.
// The stance is the game's: the head and the chest face -Y, the figure eight lies across, as the art shows it.
//
// Hyoryu Majin (sculpt/hyoryu_majin.mjs) calls make() with its own ramps, crystals and jaw. The faceted parts (blade, shard)
// are exported for the other crystal dragons.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { clump, pastBend, scaleW } from './lib/parts.mjs';

export const RAMPS = {
  skin: [[0, '#0a2348'], [0.2, '#0f4a60'], [0.42, '#1f8088'], [0.62, '#33aca8'], [0.8, '#6cd8cc'], [1, '#c4faf0']],
  belly: [[0, '#0b3f54'], [0.3, '#2a948c'], [0.6, '#5cccb4'], [0.82, '#9cf2d4'], [1, '#e2fff2']],
  indigo: [[0, '#10184a'], [0.45, '#2c387e'], [0.75, '#3c5fac'], [1, '#5a9ccc']],
  ice: [[0, '#15447c'], [0.25, '#2f86c6'], [0.5, '#79bfe4'], [0.75, '#b4ecf8'], [1, '#f8ffff']],
  wing: [[0, '#5a88c4'], [0.3, '#8cc0e8'], [0.55, '#9ce6f0'], [0.8, '#d4fcfb'], [1, '#ffffff']],
  sheen: [[0, '#8f9fd8'], [0.6, '#c3c8f0'], [1, '#e6e6fc']],
  fur: [[0, '#2f5f96'], [0.25, '#6a9ccc'], [0.5, '#a3c9e8'], [0.75, '#e0f2fb'], [1, '#ffffff']],
  horn: [[0, '#080f2c'], [0.35, '#222d62'], [0.62, '#2a7890'], [0.85, '#6cd2da'], [1, '#c2f8f8']],
  claw: [[0, '#14335e'], [0.5, '#6ab4d4'], [1, '#f2ffff']],
  ink: [[0, '#050a1e'], [1, '#12234a']],
  mouth: [[0, '#1c1238'], [1, '#6a5aa8']],
  eye: [[0, '#0f6ea8'], [0.5, '#3fd2f0'], [1, '#d8fdff']],
};

// ---- faceted meshes: flat facets with a colour each, which the blended kernel cannot draw -----------------------------

/** Adds a raw mesh: v = [{ p, n, m, s, glow, ao, skin }], T = flat indices. */
export function pushMesh(S, name, v, T, ao = 0.6) {
  const M = S.M; const base = M.pos.length / 3;
  for (const q of v) {
    M.pos.push(...q.p); M.nrm.push(...unit(q.n)); M.mat.push(S.names.indexOf(q.m)); M.s.push(q.s ?? 0.9); M.glow.push(q.glow ?? 0); M.ao.push(q.ao ?? ao);
    const w = q.skin.filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = w.reduce((a, x) => a + x[1], 0) || 1;
    M.skin.push(w.map(([j, x]) => [j, x / sum]));
    if (S.names.indexOf(q.m) < 0) throw new Error(`${name}: no ramp '${q.m}'`);
  }
  for (let t = 0; t < T.length; t += 3) {
    const [a, b, c] = [T[t], T[t + 1], T[t + 2]];
    const g = cross(sub(v[b].p, v[a].p), sub(v[c].p, v[a].p));
    if (dot(g, add(v[a].n, add(v[b].n, v[c].n))) < 0) M.idx.push(base + a, base + c, base + b); else M.idx.push(base + a, base + b, base + c);
  }
  M.parts.push({ name, triangles: T.length / 3 });
}

/**
 * A crystal blade along a spline: `xs` cuts it lengthwise into strips (-1..1 across), each a flat facet with its own colour,
 * `hs` how high the cut lines stand (a bevel, a ridge). wl / wr: the half widths on either side; paint({ t, x, k, face }).
 */
export function blade(S, name, { pts, up, wl, wr = wl, thick, xs = [-1, -0.72, 0, 0.72, 1], hs = [0, 0.75, 1, 0.75, 0], seg = 6, ease = (u) => u, paint, skin, ao = 0.5, back = 1 }) {
  const v = []; const T = [];
  const rings = Array.from({ length: seg + 1 }, (_, i) => {
    const t = ease(i / seg); const c = spline(pts, t);
    const tan = unit(sub(spline(pts, Math.min(1, t + 0.004)), spline(pts, Math.max(0, t - 0.004))));
    const U = across(typeof up === 'function' ? up(t, tan) : up, tan);
    return { t, c, U, B: cross(tan, U), tan };
  });
  const at = (r, i, f) => add(r.c, add(mul(r.B, xs[i] * (xs[i] < 0 ? wl(r.t) : wr(r.t))), mul(r.U, f * hs[i] * (f > 0 ? 1 : back) * thick(r.t))));
  for (const f of [1, -1]) for (let k = 0; k < xs.length - 1; k++) {
    const o = v.length;
    rings.forEach((r, i) => {
      const a = at(r, k, f); const b = at(r, k + 1, f);
      const q = rings[Math.max(0, i - 1)]; const q2 = rings[Math.min(seg, i + 1)];
      const along = sub(add(at(q2, k, f), at(q2, k + 1, f)), add(at(q, k, f), at(q, k + 1, f)));
      let n = cross(sub(b, a), along);
      if (len(n) < 1e-6) n = mul(r.U, f);
      n = unit(n); if (dot(n, r.U) * f < 0) n = mul(n, -1);
      for (const [j, p] of [[k, a], [k + 1, b]]) { const info = { t: r.t, x: xs[j], k, face: f, p, n }; v.push({ p, n, ao, ...paint(info), skin: skin(p, info) }); }
      if (i) { const c = o + (i - 1) * 2; T.push(c, c + 1, c + 3, c, c + 3, c + 2); }
    });
  }
  pushMesh(S, name, v, T, ao);
}

/** An ice crystal: `n` flat facets, a girdle, and a tip a little off centre. `flat` squashes it across `out`. */
export function shard(S, name, { at, dir, out = [0, 0, 1], L, W, flat = 0.6, n = 5, skin, m = 'ice', tone = 0, girdle = 0.3, neck = 0.7, bend = [0, 0, 0], ao = 0.6, glow = 0 }, R) {
  const D = unit(dir); const U = across(out, D); const B = cross(D, U);
  const spin = (R() - 0.5) * 0.5;
  const ring = (h, r) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + spin + Math.PI / n; return add(add(at, add(mul(D, L * h), mul(bend, L * h * h))), add(mul(B, Math.cos(a) * r), mul(U, Math.sin(a) * r * flat))); });
  const rings = [ring(0, W * 0.72), ring(girdle, W), ring(neck, W * 0.6)];
  const tip = add(add(at, mul(D, L)), mul(bend, L));
  const v = []; const T = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const face = unit(cross(sub(rings[1][j], rings[1][i]), sub(tip, rings[1][i])));
    const mid = lerp3(rings[1][i], rings[1][j], 0.5);
    const nn = dot(face, sub(mid, add(at, mul(D, L * girdle)))) < 0 ? mul(face, -1) : face;
    // a facet is light or dark as a whole: the ones turned up and to the front catch the light
    const lit = 0.52 + 0.3 * nn[2] - 0.12 * nn[1] + (R() - 0.5) * 0.24 + tone;
    const o = v.length;
    const put = (p, h, e) => v.push({ p, n: nn, m, s: lit - 0.34 * (1 - ss(0, 0.35, h)) + 0.3 * h + e, glow: glow * h, ao, skin: skin(p, h) });
    rings.forEach((r, h) => { put(r[i], [0, girdle, neck][h], 0.12); put(r[j], [0, girdle, neck][h], -0.06); });
    put(tip, 1, 0.1);
    T.push(o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 5, o + 2, o + 5, o + 4, o + 4, o + 5, o + 6);
  }
  pushMesh(S, name, v, T, ao);
}

/** The same curve with its points an even distance apart, so a share of the parameter is a share of the length. */
export function even(pts, n) {
  const N = 600; const P = Array.from({ length: N + 1 }, (_, i) => spline(pts, i / N));
  const L = [0]; for (let i = 1; i <= N; i++) L.push(L[i - 1] + Math.hypot(...P[i].map((x, k) => (k < 3 ? x - P[i - 1][k] : 0))));
  const out = [];
  for (let i = 0, k = 0; i < n; i++) { const g = (i / (n - 1)) * L[N]; while (k < N - 1 && L[k + 1] < g) k++; const f = (g - L[k]) / (L[k + 1] - L[k] || 1); out.push(P[k].map((x, q) => mix(x, P[k + 1][q], f))); }
  return out;
}

// ---- the body's line: [x, y, z, radius], head end first ---------------------------------------------------------------

const LINE = even([
  [0, -2.4, 31.2, 2.0], [0, -0.3, 28.6, 2.1], [0, 0.5, 25.6, 2.35], [0, -0.3, 22.4, 2.95], [0, -1.5, 19.0, 3.35], [0.1, -2.0, 15.4, 3.3],
  [0.7, -2.0, 11.8, 3.15], [2.2, -2.2, 8.0, 3.1], [5.0, -2.6, 4.7, 3.1], [9.0, -2.4, 3.05, 3.0], [13.0, -1.2, 4.0, 2.9], [15.7, 1.2, 7.4, 2.75], [15.3, 3.8, 11.2, 2.6],
  [12.0, 5.7, 13.2, 2.45], [8.0, 6.8, 12.2, 2.3], [4.0, 7.4, 9.4, 2.15], [0.2, 7.5, 6.0, 2.0], [-4.0, 6.8, 3.1, 1.8], [-8.0, 5.2, 1.7, 1.6], [-12.0, 2.8, 2.1, 1.4], [-15.0, 0.8, 4.2, 1.15], [-16.6, -0.4, 6.8, 0.85],
], 44);
export const bodyAt = (u) => spline(LINE, u).slice(0, 3);
export const bodyR = (u) => spline(LINE, u)[3];
export const uAt = (test) => { for (let i = 0; i <= 400; i++) if (test(bodyAt(i / 400))) return i / 400; return 1; };
// which way the belly faces along the body: forward up the front, down under the coil, round the back of the bend
const BELLY = [[0, [0, -1, -0.25]], [0.12, [0, -1, 0.1]], [0.3, [-0.12, -1, -0.05]], [0.38, [-0.35, -0.85, -0.4]], [0.46, [0, -0.6, -0.8]], [0.54, [0.45, 0.15, -0.9]], [0.585, [0.35, 0.95, -0.2]], [0.635, [-0.3, 0.75, -0.75]], [0.68, [-0.2, 0.25, -1]], [1, [0.2, 0, -1]]];
const bellyAt = (u) => { let i = 0; while (i < BELLY.length - 2 && u > BELLY[i + 1][0]) i++; const [a, b] = [BELLY[i], BELLY[i + 1]]; return unit(lerp3(a[1], b[1], ss(a[0], b[0], u))); };

// ---- the skeleton's numbers ---------------------------------------------------------------------------------------------

export const HEAD = { at: [0, -4.4, 32.2], pitch: 13, k: 1.12 };
const cp = Math.cos(HEAD.pitch * DEG); const sp = Math.sin(HEAD.pitch * DEG);
const HB = [[1, 0, 0], [0, cp, sp], [0, -sp, cp]];
export const headPlace = placeAt(HEAD.at, HB, HEAD.k);
const uRoot = uAt((p) => p[2] < 5.4);
const U = { neck: uAt((p) => p[2] < 26.6), spine3: uAt((p) => p[2] < 21.6), spine2: uAt((p) => p[2] < 15.6), spine1: uAt((p) => p[2] < 9.6), root: uRoot };
export const TAIL_JOINTS = 8;
const uTail = (i) => mix(uRoot + 0.07, 0.985, i / TAIL_JOINTS);
export const J = {
  root: [6.5, -2.4, 3], spine1: bodyAt(U.spine1), spine2: bodyAt(U.spine2), spine3: bodyAt(U.spine3), neck: bodyAt(U.neck), head: [0, -2.0, 30.9],
  jaw: headPlace.p([0, 0.0, -1.3]),
  eye: { L: headPlace.p([1.72, -2.3, 0.72]), R: headPlace.p([-1.72, -2.3, 0.72]) },
  fin: { L: headPlace.p([2.1, 0.5, 0.2]), R: headPlace.p([-2.1, 0.5, 0.2]) }, crest: headPlace.p([0, 0.6, 2.6]), mane: [[0, 1.2, 32], [0, 3.4, 28.4], [0, 4.4, 24.6]],
  shoulder: { L: [3.3, -2.3, 19.6], R: [-3.3, -2.3, 19.6] },
  elbow: { L: [6.9, -1.6, 15.8], R: [-6.8, -3.6, 15.0] },
  wrist: { L: [5.0, -7.2, 15.4], R: [-7.4, -8.0, 19.0] },
  wing: { L: [2.0, 0.9, 21.8], R: [-2.0, 0.9, 21.8] },
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => bodyAt(uTail(i))),
  ice: [[0, -1, 12], [0, 4, 20]],
};
/** The wing's own plane: u outwards, v up, w its thickness (towards the front); cupped a little forward. */
const WU = unit([0.9, 0.44, 0]); const WV = unit([0.06, 0.16, 1]); const WW = unit(cross(WU, WV)); // the face that looks forward
const wingP = (s, [u, v, w = 0]) => { const p = add(J.wing.L, add(add(mul(WU, u), mul(WV, v)), mul(WW, -(w + 0.012 * u * u)))); return s === 'L' ? p : [-p[0], p[1], p[2]]; };
const wingN = (s) => { const n = mul(WW, -1); return s === 'L' ? n : [-n[0], n[1], n[2]]; };
const ELBOW = [6.6, 9.4];
J.wing2 = { L: wingP('L', ELBOW), R: wingP('R', ELBOW) };

// ---- skin weights -------------------------------------------------------------------------------------------------------

export function bodyW(u) {
  if (u <= uRoot) {
    const ks = [['head', 0], ['neck', U.neck], ['spine3', U.spine3], ['spine2', U.spine2], ['spine1', U.spine1], ['root', uRoot]];
    let i = 0; while (i < ks.length - 2 && u > ks[i + 1][1]) i++;
    // a joint turns what lies above its pivot: the weight changes hands round the pivot itself
    const at = ks[i + 1][1]; const h = 0.035;
    const lo = i > 0 ? ss(ks[i][1] - h, ks[i][1] + h, u) : 1;
    const f = ss(at - h, at + h, u);
    const mine = i === 0 ? 'head' : ks[i][0];
    if (i > 0 && u < ks[i][1] + h) return [[ks[i - 1][0], 1 - lo], [mine, lo]];
    return [[mine, 1 - f], [ks[i + 1][0], f]];
  }
  const x = (u - uTail(0)) / (uTail(1) - uTail(0));
  if (x <= -0.5) return [['root', 1]];
  const i = Math.floor(x + 0.5); const f = ss(-0.5, 0.5, x + 0.5 - i - 0.5 + 0);
  const nm = (k) => (k < 0 ? 'root' : `tail${Math.min(TAIL_JOINTS, k + 1)}`);
  return [[nm(i - 1), 1 - f], [nm(i), f]];
}
export const torsoU = (p) => clamp(mix(U.neck, U.spine1, (26.6 - p[2]) / 17), 0, uRoot);
function armW(S, p) {
  const f = pastBend(p, J.elbow[S], sub(J.elbow[S], J.shoulder[S]), sub(J.wrist[S], J.elbow[S]), 0.9);
  return [[`arm${S}`, 1 - f], [`fore${S}`, f]];
}
/** The mane: the crown rides the head, the length trails it down three links (t 0..1 along a lock). */
function maneW(p, t) {
  const top = ss(29.5, 32.5, p[2]) * ss(5.0, 1.5, p[1]);
  const a = Math.max(ss(0.0, 4.5, p[1] + 1.2) * (0.35 + 0.65 * t), 0.8 * ss(0.1, 0.9, t) * ss(33.5, 35.5, p[2])); const b = ss(30.5, 27, p[2]); const c = ss(27, 23.5, p[2]);
  return [['head', 1 - a], ['crest', a * top], ['mane1', a * (1 - top) * (1 - b)], ['mane2', a * (1 - top) * b * (1 - c)], ['mane3', a * (1 - top) * b * c]];
}
export const wingW = (s, u, v) => { const f = ss(-2.2, 2.6, (u - ELBOW[0]) * 0.72 + (v - ELBOW[1]) * 0.7 + 1.5); return [[`wing${s}`, 1 - f], [`wing2${s}`, f]]; };

// ---- the creature -------------------------------------------------------------------------------------------------------

/** opts: ramps, extra(S, tools) for a form's own parts, and the switches the parts read (each explained where it is used). */
export function make(opts = {}) {
  const ramps = { ...RAMPS, ...(opts.ramps ?? {}) };
  const S = sculpture(ramps);
  S.names = Object.keys(ramps);
  const R = rng(4177);
  const jit = (a) => (R() * 2 - 1) * a;
  const o = { opts, R, jit };
  body(S, o); plates(S, o); arms(S, o); head(S, o); horns(S, o); mane(S, o); crystals(S, o);
  for (const s of ['L', 'R']) wing(S, s, o);
  scythe(S, o); drift(S, o);
  opts.extra?.(S, o);
  return S.finish({ aoGain: 0.75, lift: 0.14, cull: 0.004 });
}
export const build = () => make();

function body(S, { opts }) {
  const seg = 92; const sides = 18;
  const over = opts.bodyPaint ?? ((info, q) => q);
  S.sweep('body', {
    pts: LINE.map((p) => p.slice(0, 3)), seg, sides, weave: true, up: (t) => bellyAt(t),
    width: (t) => bodyR(t) * mix(1, 1.05, ss(0.1, 0.2, t) * ss(0.4, 0.3, t)), thick: (t, sa) => bodyR(t) * (sa > 0 ? 0.96 : 1),
    paint: (info) => over(info, (({ t, a, top, n }) => {
      const i = Math.round(t * seg); const j = Math.round((a / (Math.PI * 2)) * sides);
      const scale = (i + j) % 2 ? 0.05 : -0.05;
      // the indigo down the back, gone round the bend of the coil where the sprite shows only teal
      if (top < mix(-0.68, -1.1, ss(0.46, 0.52, t) * ss(0.66, 0.62, t))) return { m: 'indigo', s: 0.48 + 0.3 * n[2] + scale, ao: 0.45 };
      // a wet gleam along whatever is turned up
      const gleam = 0.2 * ss(0.62, 0.88, n[2]) * ss(0.36, 0.44, t);
      return { m: 'skin', s: 0.56 + 0.26 * n[2] - 0.07 * n[1] + gleam + scale - 0.12 * ss(-0.2, -0.7, top) + (opts.bodyTone ?? 0), ao: 0.6 };
    })(info)),
    skin: (p, { t }) => bodyW(t),
  });
}

/** The belly: broad overlapping plates, each one's lower edge standing off the next. */
function plates(S, { opts }) {
  const N = 47; const across_ = 8; const v = []; const T = [];
  for (let k = 0; k < N; k++) {
    const u0 = mix(0.035, 0.97, k / N); const u1 = mix(0.035, 0.97, (k + 1) / N) + 0.004;
    const o = v.length;
    for (let i = 0; i < 3; i++) {
      const u = mix(u0, u1, i / 2); const c = bodyAt(u); const r = bodyR(u);
      const tan = unit(sub(bodyAt(Math.min(1, u + 0.004)), bodyAt(Math.max(0, u - 0.004))));
      const up = across(bellyAt(u), tan); const B = cross(tan, up);
      const half = (54 - 10 * ss(0.5, 1, u)) * DEG;
      for (let j = 0; j <= across_; j++) {
        const x = (j / across_) * 2 - 1; const a = x * half;
        const edge = Math.abs(x) > 0.99;
        const bow = 0.35 * (1 - x * x);                            // the plates' edges sag to the tail
        const off = edge ? -0.12 : [0.05, 0.14, 0.2][i] * (0.5 + r * 0.32);
        const n = add(mul(up, Math.cos(a)), mul(B, Math.sin(a)));
        const p = add(add(c, mul(n, r * 0.97 + off)), mul(tan, bow * (r / 3)));
        const s = 0.7 + 0.2 * n[2] - 0.08 * n[1] - (i === 0 ? 0.24 : 0) + (i === 2 ? 0.1 : 0) - 0.16 * Math.abs(x) ** 3 - 0.2 * ss(0.42, 0.75, u);
        v.push({ p, n: unit(add(n, mul(tan, -0.18 + i * 0.12))), m: 'belly', s, ao: 0.7, ...opts.platePaint?.({ u, k, i, x, s }), skin: bodyW(u) });
        if (i && j) { const q = o + (i - 1) * (across_ + 1) + j - 1; T.push(q, q + 1, q + across_ + 2, q, q + across_ + 2, q + across_ + 1); }
      }
    }
    // the step down to the next plate
    const last = o + 2 * (across_ + 1); const w = v.length;
    const tan = unit(sub(bodyAt(Math.min(1, u1 + 0.004)), bodyAt(u1 - 0.004)));
    for (let j = 0; j <= across_; j++) { const q = v[last + j]; v.push({ ...q, n: tan, s: 0.25 }, { ...q, p: add(q.p, mul(q.n, -0.35)), n: tan, s: 0.05 }); }
    for (let j = 0; j < across_; j++) T.push(w + j * 2, w + j * 2 + 1, w + j * 2 + 3, w + j * 2, w + j * 2 + 3, w + j * 2 + 2);
  }
  pushMesh(S, 'plates', v, T, opts.plateAo ?? 0.7);
}

function arms(S, { R }) {
  const hand = field([-3.4, -1.6, -3.2], [3.4, 6.6, 2], 0.13);
  hand.add(cone([0, -0.8, 0], [0, 0.4, 0], 0.85, 0.8));
  hand.add(ell([1.15, 1.25, 0.62], [0, 1.2, 0.05]), 0.5);
  const tips = [];
  for (const [x, l, sp] of [[-0.95, 0.9, -0.32], [-0.1, 1.05, -0.02], [0.78, 0.98, 0.26]]) {
    const q = [[x, 1.7, 0.12], [x + sp * 1.2, 1.7 + 1.45 * l, 0.62], [x + sp * 2.1, 1.7 + 2.7 * l, 0.1], [x + sp * 2.5, 1.7 + 3.5 * l, -1.25]];
    hand.add(cone(q[0], q[1], 0.42, 0.42), 0.12); hand.add(cone(q[1], q[2], 0.43, 0.32), 0.05); hand.add(cone(q[2], q[3], 0.34, 0.04), 0.04);
    tips.push([q[2], q[3]]);
  }
  const th = [[0.8, 0.5, -0.1], [1.75, 1.5, -0.35], [2.0, 2.6, -0.8], [1.75, 3.2, -1.7]];
  hand.add(cone(th[0], th[1], 0.46, 0.4), 0.2); hand.add(cone(th[1], th[2], 0.4, 0.3), 0.05); hand.add(cone(th[2], th[3], 0.32, 0.04), 0.04);
  tips.push([th[2], th[3]]);
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1;
    const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s];
    const lo = [0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 3.4); const hi = [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 3.4);
    const f = field(lo, hi, 0.2);
    f.add(ell([1.65, 2.0, 2.2], add(a, [k * 0.25, 0, -0.1]), basisOn(sub(e, a), [0, -1, 0])));
    f.add(cone(a, e, 1.5, 1.15), 0.5);
    f.add(ell([1.15, 1.25, 1.9], lerp3(a, e, 0.5), basisOn(sub(e, a), [0, -1, 0])), 0.3);
    f.add(cone(e, lerp3(e, w, 0.35), 1.2, 1.25), 0.3);
    f.add(cone(lerp3(e, w, 0.3), w, 1.25, 0.8), 0.4);
    S.surface(`arm ${s}`, f, {
      tris: 900, crease: 0.8, ao: 0.12,
      paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: Math.max(0.36, 0.7 + 0.2 * n[2] - 0.5 * cav + 0.14 * ridge - 0.26 * ss(0.1, 0.9, n[1] * 0.85 - n[2] * 0.5)) }),
      skin: (p) => { const q = ss(1.4, 3.0, dot(sub(p, add(a, [-k * 1.6, 0, 0])), unit(sub(e, a))) + 1.8); return [...scaleW(bodyW(torsoU(p)), 1 - q), ...scaleW(armW(s, p), q)]; },
    });
    const y = unit(sub(w, e));
    const z = across(s === 'L' ? [0.25, -0.2, 1] : [-0.55, -0.7, 0.2], y);
    const x0 = cross(y, z); const X = dot(x0, [-k, 0, s === 'R' ? 0.4 : 0]) > 0 ? x0 : mul(x0, -1);
    S.surface(`hand ${s}`, hand, {
      place: placeAt(w, [X, y, z], 1.12), tris: 900, crease: 0.5, ao: 0.3, error: 0.03, skin: () => [[`hand${s}`, 1]],
      paint: (p, n, { cav, ridge }) => {
        const c = tips.some(([q0, q1]) => { const d = sub(q1, q0); const t = dot(sub(p, q0), d) / dot(d, d); return t > 0.12 && t < 1.2 && len(sub(p, lerp3(q0, q1, t))) < 0.5; });
        return c ? { m: 'claw', s: 0.95 - 0.5 * cav } : { m: 'skin', s: Math.max(0.34, 0.84 - 0.8 * cav + 0.12 * ridge + 0.1 * n[2]) };
      },
    });
    // ice off the elbow, swept back
    const out = unit(sub(e, lerp3(a, w, 0.5)));
    [[0, 4.2, 0.85], [0.7, 3.1, 0.7], [-0.7, 3.0, 0.65], [1.4, 2.2, 0.55]].forEach(([q, L, W], i) => {
      const fwd = unit(sub(w, e));
      shard(S, `elbow ice ${s}.${i}`, { at: add(lerp3(e, w, i === 3 ? 0.45 : 0.12 * i), mul(out, 0.5)), dir: add(add(out, mul(fwd, -0.55)), [k * 0.15 * q, 0.35, 0.28 * q]), out: [k, 0, 0.5], L, W, skin: () => [[`fore${s}`, 1]] }, R);
    });
  }
}
/** The eyes' own frames (x along the lids, z across them) for the rig: a flat scale on z shuts them. */
export const eyeFrame = (s) => eyeAxes.map((a, i) => { const n = headPlace.n(a); return s === 'L' ? n : mul([-n[0], n[1], n[2]], i === 0 ? -1 : 1); });

/** Three axes with the third along `d` and the second near `front`. */
function basisOn(d, front) { const z = unit(d); const y = across(front, z); return [cross(y, z), y, z]; }

const eyeAxes = (() => { const x = unit([0.72, 0.62, 0.22]); const y = across([0.62, -0.78, 0.05], x); return [x, y, cross(x, y)]; })();
const EYE = [1.72, -2.42, 0.72];

function head(S, { opts }) {
  const M = (q) => both(q);
  const f = field([-4.6, -8.6, -4.2], [4.6, 4.8, 4.6], 0.13);
  f.add(ell([2.25, 2.7, 1.95], [0, 0.9, 0.55]));
  f.add(cone([0, -1.0, 0.15], [0, -5.7, -0.75], 1.75, 1.02), 1.1);
  f.add(ell([1.14, 0.95, 0.78], [0, -6.2, -0.72]), 0.6);
  f.add(cone([0, -1.0, 1.7], [0, -5.6, 0.02], 0.72, 0.42), 0.8);                     // the bridge
  f.add(M(ell([0.36, 0.55, 0.3], [0.62, -6.6, -0.28])), 0.35);
  f.add(M(cone([0.78, -6.2, -1.28], [2.25, -0.8, -0.95], 0.36, 0.6)), 0.35);          // the lip
  f.add(M(ell([0.95, 1.7, 1.05], [1.85, 0.1, -0.35])), 0.7);                          // cheeks
  const cross_ = opts.scowl ?? 0;                                                       // a form's scowl: the inner ends of the brows drop
  f.add(M(cone([0.62, -4.0, 0.75 - 0.3 * cross_], [2.05, -1.75, 1.75 + 0.1 * cross_], 0.26 + 0.12 * cross_, 0.46 + 0.1 * cross_)), 0.4);           // brows, sweeping up into the horns
  f.add(M(cone([2.05, -1.75, 1.75], [2.5, 0.7, 2.6], 0.46, 0.4)), 0.4);
  for (let i = 0; i < 4; i++) f.add(ell([0.46 - i * 0.05, 0.46, 0.2], [0, -2.9 - i * 0.82, 1.2 - i * 0.29]), 0.3);   // plates down the nose
  f.sub(M(ell([1.12, 0.8, 0.44], EYE, eyeAxes)), 0.2);
  f.sub(M(ell([0.13, 0.34, 0.1], [0.74, -7.05, -0.2], [[0.8, 0.5, 0.3], [-0.5, 0.86, 0], [-0.26, -0.15, 0.95]])), 0.1);
  f.sub(rbox([4, 5, 1.4], [0, -4.4, -3.05], 0.2), 0.1);                                // the mouth's roof
  const at = { place: headPlace, whole: true };
  S.surface('head', f, {
    ...at, tris: 3000, crease: 0.6, error: 0.03, colour: 1.1, ao: 0.45, skin: () => [['head', 1]],
    paint: (p, n, { cav, ridge }) => {
      const q = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]];
      const e = Math.hypot(dot(eyeAxes[0], q) / 1.2, dot(eyeAxes[1], q) / 1.3, dot(eyeAxes[2], q) / 0.52);
      if (e < 1) return { m: 'ink', s: 0.5 };
      if (p[2] < -1.55 && n[2] < -0.6) return { m: 'mouth', s: 0.5 };
      if (Math.hypot((Math.abs(p[0]) - 0.76) / 0.24, (p[1] + 7.05) / 0.45, (p[2] + 0.2) / 0.14) < 1) return { m: 'ink', s: 0.6 };
      // pale down the nose and over the brows, teal in the cheeks, indigo where the mane covers it
      const pale = ss(-0.2, 0.9, n[2]) * 0.24 + 0.14 * ss(-3.5, -6.5, p[1]);
      const scale = 0.022 * Math.sign(Math.sin(p[1] * 5.2 + Math.abs(p[0]) * 3) * Math.sin(p[2] * 6 - Math.abs(p[0]) * 2)) * ss(-4.6, -3.2, p[1]);
      return { m: 'skin', s: Math.max(0.36, 0.66 + pale + scale - 0.62 * cav + 0.22 * (ridge - 0.3) - 0.2 * ss(1.35, 1.0, e) - 0.2 * ss(0.8, 3, p[1])) };
    },
  });
  const j = field([-3.4, -7.4, -4.2], [3.4, 2.4, -0.6], 0.14);
  j.add(cone([0, 0.5, -2.05], [0, -4.8, -2.05], 1.3, 0.72));
  j.add(M(cone([1.8, 0.4, -1.75], [0.62, -5.4, -1.85], 0.62, 0.42)), 0.4);
  j.add(ell([0.8, 0.7, 0.55], [0, -5.5, -2.05]), 0.4);
  j.sub(rbox([3.6, 6, 1.0], [0, -3, -0.62], 0.1), 0.08);
  j.sub(cone([0, -0.4, -1.45], [0, -5.0, -1.55], 0.72, 0.42), 0.2);
  S.surface('jaw', j, {
    ...at, skin: () => [['jaw', 1]], tris: 520, crease: 0.5,
    paint: (p, n, { cav }) => (n[2] > 0.4 && Math.hypot(p[0] / 1.0, (p[1] + 2.6) / 3.1) < 1 ? { m: 'mouth', s: 0.7 } : { m: 'belly', s: 0.72 - 0.6 * cav + 0.15 * n[2] }),
  });
  const teeth = (name, list, joint) => {
    const t = field([-2.2, -7.4, -2.8], [2.2, -2, -0.8], 0.09);
    for (const [a, b, r] of list) t.add(both(cone(a, b, r, 0.03)));
    S.surface(name, t, { ...at, skin: () => [[joint, 1]], tris: 60 * list.length, paint: () => ({ m: 'fur', s: 1 }), ao: 0.3 });
  };
  teeth('fangs', [[[0.82, -6.0, -1.45], [0.82, -6.15, -2.25 - (opts.fang ?? 0)], 0.2], [[1.3, -4.3, -1.45], [1.3, -4.35, -1.95 - (opts.fang ?? 0)], 0.16]], 'head');
  teeth('lower teeth', [[[0.66, -5.6, -1.85], [0.68, -5.7, -1.3], 0.13], [[1.15, -3.9, -1.8], [1.18, -3.95, -1.35], 0.12]], 'jaw');
  S.sweep('tongue', {
    pts: [[0, -0.6, -1.6], [0, -2.6, -1.5], [0, -4.4, -1.62]].map((p) => headPlace.p(p)), seg: 4, sides: 6, up: [0, 0, 1], whole: true, ao: 0.3,
    width: (t) => 0.62 * Math.sqrt(1 - 0.92 * t ** 3), thick: 0.16, paint: ({ side: x }) => ({ m: 'mouth', s: 0.8 + 0.2 * Math.abs(x) }), skin: () => [['jaw', 1]],
  });
  for (const s of ['L', 'R']) {
    const e = field([0.4, -4.2, -0.4], [3.2, -1.0, 1.8], 0.07);
    e.add(ell([0.98, 0.5, 0.36], sub(EYE, mul(eyeAxes[1], -0.12)), eyeAxes));
    S.surface(`eye ${s}`, e, {
      place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 120, ao: 0,
      paint: (p) => {
        const q = sub(p, EYE); const a = dot(eyeAxes[0], q) + 0.18; const c = dot(eyeAxes[2], q);
        return Math.hypot(a / 0.17, c / 0.36) < 1 ? { m: 'ink', s: 0 } : { m: 'eye', s: 1 - 0.85 * Math.hypot(a / 0.75, c / 0.36) ** 2, glow: 0.7 };
      },
    });
  }
}

function horns(S, { opts, R }) {
  const H = (p) => headPlace.p(p); const hd = () => [['head', 1]];
  const horn = (name, pts, r0, seg, up) => S.sweep(name, {
    pts: pts.map(H), seg, sides: 8, up: headPlace.n(unit(up)), width: (t) => r0 * (1 - 0.95 * t ** 1.25), thick: (t) => r0 * 1.15 * (1 - 0.95 * t ** 1.25),
    bump: (t, a) => 0.05 * Math.sin(t * 34 + Math.cos(a)), ao: 0.4,
    // the edge to the front catches the light, the back is indigo
    paint: ({ t, top }) => ({ m: 'horn', s: 0.36 + 0.42 * ss(0.1, 0.95, top) - 0.16 * ss(0, -0.8, top) + 0.12 * Math.sin(t * 34) * (1 - t) - 0.2 * (1 - ss(0, 0.2, t)) }), skin: hd,
  });
  for (const m of [1, -1]) {
    const X = (l) => l.map(([x, y, z]) => [x * m, y, z]);
    horn(`horn ${m}`, X([[1.35, 0.1, 1.9], [1.75, 0.9, 3.8], [2.45, 2.3, 6.1], [3.0, 2.9, 9.6]]), 1.06, 14, [0.1 * m, -1, 0.3]);
    // ice fins behind the cheek
    [[[2.2, 0.7, 1.15], [0.62, 1, 0.52], 6.0, 0.95], [[2.4, 0.5, 0.1], [0.85, 1, 0.12], 4.6, 0.85], [[2.2, 0.4, -0.85], [0.8, 1, -0.28], 3.6, 0.7]].forEach(([p, d, L, W], i) => shard(S, `fin ${m}.${i}`, {
      at: H([p[0] * m, p[1], p[2]]), dir: headPlace.n([d[0] * m, d[1], d[2]]), out: headPlace.n([m, -0.6, 0.2]), L, W, flat: 0.32, girdle: 0.25, skin: () => [[m > 0 ? 'finL' : 'finR', 1]], tone: 0.1 - 0.08 * i, m: opts.finRamp ?? 'ice', bend: [0, 0, 0.08],
    }, R));
  }
  horn('brow horn', [[0, -1.7, 1.5], [0, -2.5, 2.9], [0, -3.5, 4.3], [0, -4.0, 6.1]], 0.7, 11, [0, -1, 0.2]);
}

function mane(S, { R, jit }) {
  const f = field([-4.4, -5, 21], [4.4, 6, 37], 0.3);                              // the mass under the locks
  f.add(ell([2.5, 2.7, 2.3], headPlace.p([0, 1.6, 1.1])));
  f.add(cone([0, -0.6, 32], [0, 1.6, 27.4], 2.5, 2.2), 1.5); f.add(cone([0, 1.6, 27.4], [0, 1.4, 23.6], 2.2, 1.2), 1.5);
  S.surface('mane mass', f, { tris: 420, error: 0.2, paint: () => ({ m: 'fur', s: 0.62 }), skin: (p) => maneW(p, 0) });
  const H = (p) => headPlace.p(p);
  const L = (name, root, dir, end, out, len_, W, o = {}) => { const d = unit(dir); clump(S, name, { root, dir: d, end: unit(end), out: across(out, d), L: len_, W, T: 0.5, seg: 7, base: 0.42, tone: jit(0.05), depth: 0.5, skin: (p, { t }) => maneW(p, t), ...o }, R, o.n ?? 3); };
  // the forelock: up between the horns and blown back
  [[0, -1.3, 2.0, 6.2], [0.75, -0.8, 2.2, 6.6], [-0.75, -0.8, 2.2, 6.6], [0, 0.4, 2.5, 6.4], [1.5, 0.9, 2.1, 6.0], [-1.5, 0.9, 2.1, 6.0], [0.7, 1.8, 2.2, 6.2], [-0.7, 1.8, 2.2, 6.2]].forEach(([x, y, z, l], i) => L(`fore ${i}`, H([x, y, z]), [x * 0.35, 0.25, 1], [x * 0.4, 1, 0.42], [x * 0.2, -1, 0.4], l, 1.0, { tip: [0, 0.4, 0.5] }));
  // rows from the crown down the neck; each lock leaves backwards, falls, and curls up again at its tip
  const rows = [[[0, -1.6, 34.8], 6, 66, 9.6, 1.25, 0.6], [[0, -0.7, 33.4], 7, 86, 10.6, 1.35, 0.3], [[0, 0.2, 31.6], 7, 84, 10.8, 1.4, -0.1], [[0, 1.1, 29.4], 6, 74, 9.8, 1.4, -0.4], [[0, 1.7, 27.0], 5, 64, 8.6, 1.3, -0.6], [[0, 1.8, 24.8], 3, 40, 6.6, 1.15, -0.8]];
  rows.forEach(([c, n, spread, l, W, lift], r) => {
    for (let i = 0; i < n; i++) {
      const a = ((i / (n - 1)) * 2 - 1 + jit(0.08)) * spread * DEG;
      const nn = [Math.sin(a), Math.cos(a), 0];
      const root = add(c, [nn[0] * 1.9, nn[1] * 1.7, jit(0.35)]);
      const side = Math.sin(a);
      const dir = [side * (0.72 - 0.07 * r) + jit(0.12), 0.55 + 0.45 * Math.cos(a), lift + jit(0.12)];
      const end = [side * 0.22 + jit(0.16), 0.5 + jit(0.14), -1 + jit(0.12)];
      L(`mane ${r}.${i}`, root, dir, end, [nn[0], nn[1], 0.5], l * 1.08 * (1 + jit(0.14)) * (1 - 0.14 * Math.abs(side)), W * 0.86, { tip: [side * 1.5 + jit(0.4), 1.5 + jit(0.5), 0.9 + jit(0.5)], seg: 8, base: r < 2 ? 0.55 : 0.45 });
    }
  });
}

/** Where the skin is at share `u` of the body, `deg` round from the spine (0) towards the creature's left. */
export function onBack(u, deg, lift = 0) {
  const c = bodyAt(u); const tan = unit(sub(bodyAt(Math.min(1, u + 0.004)), bodyAt(Math.max(0, u - 0.004))));
  const b = mul(across(bellyAt(u), tan), -1); const s = cross(tan, b);
  const n = unit(add(mul(b, Math.cos(deg * DEG)), mul(s, Math.sin(deg * DEG))));
  return { p: add(c, mul(n, bodyR(u) * 0.86 + lift)), n, tan };
}

/** Over the top of the coil the crystals stand up, whichever way the back happens to face there. */
const crest = (u) => ss(0.55, 0.58, u) * ss(0.74, 0.66, u);
function crystals(S, { R, jit, opts }) {
  const at = (name, u, deg, L, W, lean, o = {}) => { const q = onBack(u, deg); shard(S, name, { at: q.p, dir: add(add(mul(q.n, 1 - 0.45 * crest(u)), mul(q.tan, lean * (1 - 0.6 * crest(u)))), [0, 0, 0.95 * crest(u)]), out: q.tan, L, W, flat: 0.7, skin: () => bodyW(u), ...o }, R); };
  // over the top of the coil: a crown of them, tallest in the middle
  const [u0, u1] = [0.575, 0.8]; const N = 15;
  for (let i = 0; i < N; i++) {
    const x = i / (N - 1); const big = Math.sin(Math.PI * clamp(x * 0.9 + 0.1)) ** 0.7;
    at(`coil ice ${i}`, mix(u0, u1, x), (i % 2 ? 22 : -16) + jit(8), (2.2 + 3.9 * big) * (1 + jit(0.14)), 0.8 + 0.75 * big, mix(-0.6, 0.5, x) + jit(0.12));
    if (i % 2 === 0) at(`coil ice b${i}`, mix(u0, u1, x) + 0.008, (i % 4 ? 50 : -50) + jit(8), 2.0 + 1.8 * big, 0.7 + 0.3 * big, mix(-0.4, 0.4, x));
  }
  // down the back from the shoulders
  for (let i = 0; i < 6; i++) at(`back ice ${i}`, mix(U.spine3 + 0.02, U.spine1, i / 5), i % 2 ? 24 : -24, 3.4 - i * 0.3, 0.95 - i * 0.07, 0.75 + jit(0.1));
  for (const m of [1, -1]) {
    const s = m > 0 ? 'L' : 'R'; const a = J.shoulder[s];
    const skin = (p) => bodyW(torsoU(p));
    // the shoulders' own cluster: long blue shards standing up and back behind the arm
    [[[0.2, 1.4, 1.0], [0.6, 0.3, 1], 6.4, 1.45], [[0.6, 1.5, 0.0], [1, 0.6, 0.5], 5.4, 1.3], [[-0.6, 0.2, 1.4], [0.22, -0.15, 1], 4.6, 1.2], [[0.7, 1.5, -1.0], [1, 0.8, -0.1], 4.4, 1.1], [[0.2, 1.7, -2.0], [0.75, 0.8, -0.55], 3.6, 0.95]].forEach(([p, d, L, W], i) =>
      shard(S, `shoulder ice ${m}.${i}`, { at: add(a, [p[0] * m, p[1], p[2]]), dir: [d[0] * m, d[1], d[2]], out: [m, -0.4, 0], L, W, flat: 0.55, skin, tone: 0.04 }, R));
    // small ones flank the belly plates down the ribs
    [[24.2, 2.2], [22.4, 2.7], [17.2, 2.2], [15.0, 1.9], [12.9, 1.6]].forEach(([z, L], i) => { const u = uAt((p) => p[2] < z); at(`rib ice ${m}.${i}`, u, 116 * -m, L, 0.62, -0.95, { flat: 0.5 }); });
  }
  void opts;
}

/** A wing: the arm in two bones with a thumb claw, and ten long crystal feathers fanned under and beyond it. */
function wing(S, s, { opts, R, jit }) {
  const P = (q) => wingP(s, q); const N = wingN(s);
  const bone = [[-2.6, -2.4, 0.1], [2.6, 1.6, 0.3], [5.4, 5.6, 0.35], [6.6, 9.4, 0.35], [9.4, 12.2, 0.3], [12.6, 14.6, 0.2]];
  S.sweep(`wing arm ${s}`, {
    pts: bone.map(P), seg: 22, sides: 8, up: N, width: (t) => spline1([1.0, 0.95, 0.85, 0.85, 0.6, 0.08], t), thick: (t) => spline1([1.0, 0.9, 0.8, 0.8, 0.55, 0.08], t), ao: 0.5,
    paint: ({ t, a, p }) => {
      const lead = Math.cos(a) * (s === 'L' ? -1 : 1);                       // the leading edge is light, the root and the trailing side indigo
      const q = ss(0.12, 0.42, t);
      return q < 0.4 || lead < -0.55 ? { m: 'indigo', s: 0.5 + 0.2 * lead + 0.25 * q } : { m: 'belly', s: 0.62 + 0.28 * lead + 0.1 * Math.sin(p[2] * 2) };
    },
    skin: (p, { t }) => { const q = spline(bone, t); return wingW(s, q[0], q[1]); },
  });
  S.sweep(`wing thumb ${s}`, { pts: [[6.3, 9.0, 0.4], [6.0, 10.8, 0.6], [5.7, 12.8, 0.5]].map(P), seg: 5, sides: 6, up: N, width: (t) => 0.62 * (1 - 0.93 * t), paint: ({ t }) => ({ m: 'horn', s: 0.55 + 0.4 * t }), skin: () => wingW(s, 6.3, 9.4) });
  // feathers: root and tip in the wing's plane [u, v], half width, depth in the fan
  const F = opts.feathers ?? [
    [[7.4, 9.2], [20.6, 18.2], 2.25, 0.0], [[7.0, 8.2], [20.2, 11.6], 2.2, -0.25], [[6.6, 7.0], [18.4, 5.6], 2.1, -0.5], [[5.8, 5.4], [15.4, 0.6], 2.0, -0.75], [[4.6, 3.6], [12.0, -3.2], 1.9, -1.0],
    [[3.0, 2.0], [8.2, -5.0], 1.7, -1.25], [[1.6, 0.8], [4.8, -5.2], 1.4, -1.5],
    // the short ones over their roots
    [[7.0, 9.4], [15.4, 14.4], 1.7, 0.35], [[6.6, 7.9], [14.6, 9.2], 1.8, 0.25], [[5.9, 6.0], [12.8, 3.8], 1.75, 0.12], [[4.6, 3.9], [10.0, -0.7], 1.6, 0.0], [[2.8, 1.8], [6.4, -3.0], 1.4, -0.12],
  ];
  F.forEach(([a, b, W, d], i) => {
    const cover = i >= 7; const D = unit([b[0] - a[0], b[1] - a[1], 0]); const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const side = [-D[1], D[0], 0];
    const bow = (cover ? 0.3 : 0.7) * (i < 3 ? -1 : 1);
    const pts = [0, 0.33, 0.66, 1].map((t) => P(add(add([a[0], a[1], d - (cover ? 0 : 0.35 * t)], mul(D, L * t)), mul(side, bow * Math.sin(Math.PI * t)))));
    const prof = (t, w) => w * (t < 0.55 ? mix(0.55, 1, ss(-0.1, 0.55, t)) : 1 - ((t - 0.55) / 0.45) ** 1.35) + 0.01;
    const lav = 0.35 + 0.25 * R(); const lk = i % 2 ? 1 : 3;
    blade(S, `feather ${s}.${i}`, {
      pts, up: N, wl: (t) => prof(t, W), wr: (t) => prof(t, W * 0.86), thick: (t) => 0.3 * (1 - 0.75 * t), seg: cover ? 5 : 7, xs: [-1, -0.8, -0.1, 0.08, 0.76, 1], hs: [0, 0.55, 0.8, 1, 0.55, 0], ao: 0.35,
      paint: ({ t, k, face }) => {
        if (opts.featherPaint) return opts.featherPaint({ t, k, face, i, cover });
        // blue at the root, cyan further out, white bevels and a white line down the middle, a lilac gleam here and there
        const edge = k === 0 || k === 4; const mid = k === 2;
        const base = mix(0.16, 0.66, ss(0.0, 0.75, t)) + (cover ? 0.06 : 0) + (k === 3 ? -0.07 : 0.03);
        const gleam = !edge && !mid && k === lk && t > lav && t < lav + 0.3 && !cover;
        if (gleam) return { m: 'sheen', s: 0.62 + 0.3 * t };
        return { m: 'wing', s: edge || mid ? mix(0.55, 1, ss(0.05, 0.5, t)) : base + (face < 0 ? 0.04 : 0) };
      },
      skin: () => { const q = Math.min(1, i / 7); void q; return wingW(s, a[0] + D[0] * 1.2, a[1] + D[1] * 1.2 + (i === 0 || i === 7 ? 1 : 0)); },
    });
  });
  opts.wingExtra?.(S, s, { R, jit, P, feathers: F });
}

/** The tail's blade: a crescent of ice, a notch where it leaves the tail, and a barb. */
function scythe(S, { opts, R }) {
  const e = bodyAt(1); const skin = () => [[`tail${TAIL_JOINTS}`, 1]];
  const up = unit([0.35, -1, 0.05]);
  const pts = [[0.5, 0.2, -1.6], [-1.6, 0, 2.0], [-2.8, -0.3, 6.6], [-2.0, -0.6, 11.4], [1.2, -0.8, 15.6]].map((q) => add(e, q));
  const w = (t) => 2.2 * (1 - t ** 1.7) * mix(0.35, 1, ss(0, 0.24, t)) + 0.02;
  const paint = opts.bladePaint ?? (({ t, k }) => ({ m: 'wing', s: k === 0 ? 1 : k === 3 ? 0.86 : k === 1 ? 0.78 + 0.1 * t : 0.4 + 0.3 * t }));
  blade(S, 'tail blade', { pts, up, wl: (t) => w(t) * 1.05, wr: (t) => w(t) * 0.95, thick: (t) => 0.75 * (1 - 0.8 * t), seg: 14, xs: [-1, -0.72, 0.05, 0.8, 1], hs: [0, 0.5, 1, 0.35, 0], paint, skin, ao: 0.4 });
  blade(S, 'tail barb', { pts: [[0.2, 0.1, -1.2], [2.2, 0, 0.2], [3.4, -0.1, 2.2], [3.5, -0.2, 4.6]].map((q) => add(e, q)), up, wl: (t) => 0.95 * (1 - t) ** 0.8 + 0.01, thick: (t) => 0.5 * (1 - 0.8 * t), seg: 7, paint: opts.bladePaint ?? (({ t, k }) => ({ m: 'wing', s: k === 0 || k === 3 ? 0.95 : 0.45 + 0.35 * t })), skin });
  [[[-0.7, 0, -0.6], [-0.75, 0, 0.35], 2.4, 0.7], [[0.9, 0, 0.8], [0.7, 0, 0.9], 2.2, 0.65], [[0.1, -0.6, 0.4], [0.1, -0.6, 1], 2.4, 0.7], [[0.1, 0.6, 0.4], [0, 0.6, 1], 2.4, 0.7]].forEach(([p, d, L, W], i) => shard(S, `tail collar ${i}`, { at: add(e, p), dir: d, out: up, L, W, skin }, R));
}

/** Splinters of ice hanging in the cold air round it, on two joints that drift. */
function drift(S, { R, jit, opts }) {
  const L = [[-9.5, -6, 11, 1], [-7.2, -6.5, 8.4, 0.8], [9.5, -5.5, 15, 0.9], [18.6, 1, 16.4, 1.1], [19.4, 2, 12.2, 0.8], [-11, 3, 13.6, 0.8], [10.5, 9.5, 19.4, 1], [-12, 7, 21.5, 0.9], [17.4, 9, 24.4, 1.1], [15.2, 6.5, 20.8, 0.8]];
  L.forEach(([x, y, z, k], i) => shard(S, `drift ${i}`, { at: [x, y, z], dir: [jit(1), jit(0.6), jit(0.8)], out: [0, -1, 0.3], L: 1.9 * k, W: 0.42 * k, n: 4, flat: 0.6, ao: 0, tone: 0.2, m: opts.driftRamp ?? 'ice', ...opts.drift, skin: () => [[`ice${(i % 2) + 1}`, 1]] }, R));
}

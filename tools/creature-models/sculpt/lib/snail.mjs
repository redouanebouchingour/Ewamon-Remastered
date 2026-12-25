// What Periwick, Glowhelk and Beaconch share: shells wound from one tube, with a stripe whose edges are cut into the mesh and not painted over it;
// brass lanterns with a flame that stands on its own joint; eyes that are balls on a stalk, with a lid that turns over them.
// Frame and units as everywhere: Z up, facing -Y, +X its own left, about 40 units tall.
import { DEG, across, add, cross, dot, len, lerp3, mix, mul, rng, sculpture, spline, ss, sub, unit } from '../../src/sculpt.mjs';
import { pushMesh } from './kit.mjs';

export { sculpture };
const X = [1, 0, 0]; const Y = [0, 1, 0]; const Z = [0, 0, 1];

/**
 * A sheet over two parameters: at(u, v) => point; `out(u, v, p)` roughly the way it faces. paint({ u, v, p, n }) and skin(p, { u, v }) as everywhere.
 * Two sheets that meet on a line each keep their own row there, so a colour ends on it like a cut.
 */
export function grid(S, name, at, { u: [u0, u1, nu], v: [v0, v1, nv], out, paint, skin, ao = 0.6, flat = false, ghost = false }) {
  const e = 1e-3; const V = []; const T = [];
  const nrm = (u, v, p) => { const a = sub(at(u + e, v), at(u - e, v)); const b = sub(at(u, v + e), at(u, v - e)); let n = cross(a, b); const o = out(u, v, p); if (len(n) < 1e-9) n = o; n = unit(n); return dot(n, o) < 0 ? mul(n, -1) : n; };
  const U = (i) => mix(u0, u1, i / nu); const W = (j) => mix(v0, v1, j / nv);
  if (flat) {
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => at(U(a), W(b))); const um = U(i + 0.5); const vm = W(j + 0.5); const pm = at(um, vm);
      let n = cross(sub(q[2], q[0]), sub(q[3], q[1])); if (len(n) < 1e-9) continue; n = unit(n); if (dot(n, out(um, vm, pm)) < 0) n = mul(n, -1); const c = paint({ u: um, v: vm, p: pm, n }); const b = V.length;
      for (const p of q) V.push({ p, n, ...c, skin: skin(p, { u: um, v: vm }) }); T.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  } else {
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = U(i); const v = W(j); const p = at(u, v); const n = nrm(u, v, p); V.push({ p, n, ...paint({ u, v, p, n }), skin: skin(p, { u, v }) }); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j; const b = a + nv + 1; T.push(a, b, b + 1, a, b + 1, a + 1); }
  }
  const from = S.M.idx.length; pushMesh(S, name, V, T, ao); if (ghost) { S.M.occ.push([from, S.M.idx.length]); S.M.keep.push([from, S.M.idx.length]); }
}

/** The axes of a round thing standing along A: [across, across, A]. */
export const stand = (A, ref = X) => { const a = unit(A); const x = across(ref, a); return [x, cross(a, x), a]; };

/** A turned part: `prof` [[radius, height], …] round the axis A from `at`; `sides` corners, `flat` for facets. */
export function lathe(S, name, { at, A = Z, prof, sides = 12, flat = false, turn = 0, seg = null, paint, skin, ao = 0.5, ghost = false }) {
  const [x, y, z] = stand(A); const n = prof.length - 1;
  const P = (u) => { if (!seg) { const i = Math.min(n - 1, Math.max(0, Math.floor(u))); return lerp3([...prof[i], 0], [...prof[i + 1], 0], u - i); } return [...spline(prof, u / n), 0]; };
  const f = (u, v) => { const [r, h] = P(u); return add(at, add(mul(z, h), add(mul(x, Math.max(0, r) * Math.cos(v)), mul(y, Math.max(0, r) * Math.sin(v))))); };
  const side = (u, v) => { const [r0, h0] = P(Math.max(0, u - 0.02)); const [r1, h1] = P(Math.min(n, u + 0.02)); const c = add(mul(x, Math.cos(v)), mul(y, Math.sin(v))); return add(mul(c, h1 - h0), mul(z, r0 - r1)); };
  if (flat || !seg) for (let i = 0; i < n; i++) grid(S, `${name} ${i}`, (u, v) => f(Math.min(i + 0.9999, Math.max(i + 1e-4, u)), v), { u: [i, i + 1, 1], v: [turn, turn + Math.PI * 2, sides], out: side, paint: (q) => paint({ ...q, h: P(q.u)[1], r: P(q.u)[0] }), skin, ao, flat, ghost });
  else grid(S, name, f, { u: [0, n, seg], v: [turn, turn + Math.PI * 2, sides], out: side, paint: (q) => paint({ ...q, h: P(q.u)[1], r: P(q.u)[0] }), skin, ao, ghost });
}

/**
 * A shell's tube: it winds `turns` times round `axis` from `centre`, `w` of its size after each, its tip `H` further along. `start` is the angle of its mouth
 * (PI: on the +X side, opening to the front). `along(k)` 0..1 bends the axis itself: it returns [point, direction]. `mirror` winds it the other way: give
 * everything as if it were not mirrored, x comes out turned over.
 */
export function whorls({ centre, axis = Z, turns, R0, r0, w, H, start = Math.PI, along = null, size = null, mirror = false }) {
  const a0 = unit(axis);
  const M = (q) => (mirror ? [-q[0], q[1], q[2]] : q);
  const f = (t) => {
    const g = size ? size(t) : w ** (t * turns); const th = start + t * turns * Math.PI * 2; const [c, A] = along ? along(t) : [add(centre, mul(a0, H * (1 - g))), a0];
    const x = along ? mul(unit(across(X, A)), -1) : unit(cross(A, Y)); const y = cross(A, x); const out = add(mul(x, Math.cos(th)), mul(y, Math.sin(th)));
    return { p: M(add(c, mul(out, (typeof R0 === 'function' ? R0(t) : R0) * g))), out: M(out), up: M(A), r: r0 * g, g, th };
  };
  /** The point at angle `a` round the section: 0 outwards, 90 degrees along the axis. */
  const at = (t, a, k = 1) => { const q = f(t); return add(q.p, add(mul(q.out, Math.cos(a) * q.r * k), mul(q.up, Math.sin(a) * q.r * k))); };
  const way = (t, a) => { const q = f(t); return add(mul(q.out, Math.cos(a)), mul(q.up, Math.sin(a))); };
  return { f, at, way };
}

/**
 * The shell's skin: the tube cut lengthwise into `bands` [[from, to, ramp, tone, swell], …] (degrees round the section, numbers or functions of t; `swell(t, a)`
 * pushes a band out by a share of the radius: a crust). Growth lines run across it, some deeper than
 * others; `wear` pales and dirties it in patches. `half`: how far round the hidden inner side it is drawn.
 */
export function shellSkin(S, name, W, { bands, t: [t0, t1] = [0, 1], seg, skin, rib = 0.018, wear = 0.05, seed = 5, ao = 0.75, step = 15, tone = () => 0 }) {
  const R = rng(seed); const lines = Array.from({ length: seg + 2 }, () => R()); const deep = lines.map((q) => (q > 0.78 ? 1 : q > 0.5 ? 0.45 : 0.12));
  const groove = (t) => { const x = ((t - t0) / (t1 - t0)) * seg; const i = Math.max(0, Math.min(seg, Math.round(x))); return deep[i] * (1 - Math.min(1, Math.abs(x - i) * 2)); };
  const num = (q, t) => (typeof q === 'function' ? q(t) : q);
  for (const [i, [b0, b1, m, s0 = 0.7, swell]] of bands.entries()) {
    const ang = (t, k) => mix(num(b0, t), num(b1, t), k) * DEG; const at = (t, k) => { const a = ang(t, k); return W.at(t, a, 1 - rib * groove(t) + (swell ? swell(t, a) : 0)); };
    grid(S, `${name} ${i}`, at, { u: [t0, t1, seg], v: [0, 1, Math.max(1, Math.round((num(b1, 0) - num(b0, 0)) / step))], out: (t, k) => W.way(t, ang(t, k)), ao, skin, paint: ({ u, v: k, p, n }) => {
      const v = ang(u, k);
      const j = Math.max(0, Math.min(seg, Math.round(((u - t0) / (t1 - t0)) * seg))); const d = deep[j];
      const patchy = Math.sin(p[0] * 0.9 + 2 * Math.sin(p[2] * 0.5)) + Math.sin(p[1] * 0.8 + p[2] * 0.7 + 1);
      return { m, s: s0 - 0.2 * d + 0.1 * (lines[j] - 0.4) + wear * 0.5 * patchy + 0.10 * n[2] - 0.10 * ss(-20 * DEG, -80 * DEG, v) + tone(u, v, p, n) };
    } });
  }
}

/** What fills a loose spire: a plain core along its bent axis, so no gap between two whorls shows the sky. */
export function core(S, name, W, { t: [t0, t1], k = 0.8, seg = 24, sides = 10, skin, axis, m = 'shell', s = 0.5 }) {
  grid(S, name, (t, a) => { const { up, r } = W.f(t); const x = unit(across(X, up)); const y = cross(up, x); return add(axis(t), add(mul(x, Math.cos(a) * r * k), mul(y, Math.sin(a) * r * k))); }, { u: [t0, t1, seg], v: [0, Math.PI * 2, sides], out: (t, a, p) => sub(p, axis(t)), ao: 0.8, paint: () => ({ m, s }), skin });
}

/** The thick lip round a shell's mouth. */
export function lip(S, name, W, { r = 0.2, k = 0.93, m = 'shell', s = 0.86, skin, t = 0, from = -158, to = 119 }) {
  const pts = Array.from({ length: 19 }, (_, i) => W.at(t, mix(from, to, i / 18) * DEG, k)); const q = W.f(t); const ends = (u) => 0.1 + 0.9 * Math.min(ss(0, 0.16, u), ss(1, 0.84, u));
  S.sweep(name, { pts, seg: 26, sides: 7, up: (u) => W.way(t, mix(from, to, u) * DEG), width: (u) => q.r * r * 0.8 * ends(u), thick: (u) => q.r * r * ends(u), ao: 0.5, paint: ({ top }) => ({ m, s: s + 0.08 * top }), skin });
}

/**
 * The ruffled skirt a snail creeps on: a sheet from under the body out to an oval of `rx` by `ry` round `c`, falling from `top` to the ground, in uneven waves that
 * deepen towards its edge, and a soft roll along that edge. `edge` { m, s, r }. paint tone by `s`; waves(v) may be asked for by the caller (`ruffle`).
 */
export const ruffle = (seed = 0) => (v) => 0.62 * Math.sin(9 * v + 0.9 * Math.sin(2 * v + seed) + seed) + 0.38 * Math.sin(14 * v + 1.3 * Math.sin(3 * v + 1) + 2 * seed);
export function skirt(S, name, { c: [cx, cy], rx, ry, inner = 0.55, top = 2.6, amp = 0.75, out = 0.05, seed = 0, m = 'dark', s = 0.5, edge, skin, seg = 88, foam = null }) {
  const w = ruffle(seed); const pt = (k, v) => { const q = w(v) * ss(0.45, 1, k); const r = k * (1 + out * q * k); return [cx + rx * r * Math.sin(v), cy - ry * r * Math.cos(v), edge.r + (top - edge.r) * (1 - ss(inner, 1, k)) ** 1.5 + amp * (0.55 + 0.55 * q) * ss(0.55, 1, k)]; };
  grid(S, name, pt, { u: [inner, 1, 6], v: [0, Math.PI * 2, seg], out: () => Z, ao: 0.5, skin: (p) => skin(p), paint: ({ u, v, p, n }) => { const q = w(v) * ss(0.5, 1, u); const f = foam ? foam(u, v, q) : null; return f ?? { m, s: s + 0.16 * n[2] - 0.16 + 0.15 * q + 0.16 * ss(0.8, 1, u) }; } });
  S.sweep(`${name} edge`, { pts: Array.from({ length: seg + 3 }, (_, i) => pt(1, ((i - 1) / seg) * Math.PI * 2)), seg: seg + 2, sides: 6, up: Z, caps: false, ao: 0.35, whole: true, width: (t) => edge.r * (1 + 0.22 * Math.sin(t * 61) * (edge.lumps ?? 0)), thick: (t) => edge.r * (1 + 0.22 * Math.sin(t * 61) * (edge.lumps ?? 0)), paint: ({ t, top: tp }) => ({ m: edge.m, s: edge.s + 0.16 * tp + 0.08 * w(((t * (seg + 2) - 1) / seg) * Math.PI * 2) }), skin: (p) => skin(p) });
}

// ---- lamps ---------------------------------------------------------------------------------------------------------------

/** A flame: a drop with a heart, licking up from `at` along A. Its own joint; glows only at the heart. */
export function flame(S, name, { at, A = Z, h, r, joint, lean = [0, 0, 0], glow = [0.28, 0.42] }) {
  const [x] = stand(A); const pt = (k) => add(at, add(mul(unit(A), h * k), mul(lean, k * k)));
  const shape = (t) => Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08) ** 0.62) ** 0.9 * (1 - 0.55 * t);
  for (const [n, k, m0, m1, g] of [['outer', 1, 0.34, 0.72, glow[0]], ['heart', 0.62, 0.86, 1, glow[1]]]) S.sweep(`${name} ${n}`, { pts: [0, 0.3, 0.6, 1].map((q) => pt(n === 'heart' ? 0.06 + q * 0.6 : q)), seg: 9, sides: 9, up: x, caps: false, ao: 0, occludes: false, whole: true, width: (t) => r * k * shape(t) + 0.02, paint: ({ t }) => ({ m: 'flame', s: mix(m1, m0, t), glow: g }), skin: () => [[joint, 1]] });
}

/**
 * A ship's lantern of brass standing on `at` along A: a foot, `posts` bars, a roof like a hat, a ring on top. `k` scales it. The flame inside is on `fire`. Built of
 * facets, six sides, each with its own tone.
 */
export function lantern(S, name, { at, A = Z, k = 1, joint, fire, sides = 6, tilt = 0, ring = true, bail = false, glass = true }) {
  const sk = () => [[joint, 1]]; const [x, y, z] = stand(A); const P = (r, a, h) => add(at, add(mul(z, h * k), add(mul(x, r * k * Math.cos(a)), mul(y, r * k * Math.sin(a)))));
  const brass = ({ n, v, h }) => ({ m: 'brass', s: 0.5 + 0.26 * n[2] + 0.12 * Math.sin(v * 3 + h) - 0.1 * (n[1] > 0.4 ? 1 : 0) });
  lathe(S, `${name} foot`, { at, A, turn: tilt, sides, flat: true, skin: sk, paint: brass, prof: [[2.2, -0.9], [3.1, -0.5], [3.25, 0.35], [2.75, 0.75], [2.7, 1.15], [0, 1.15]].map((q) => mul([...q, 0], k)) });
  lathe(S, `${name} roof`, { at, A, turn: tilt, sides, flat: true, skin: sk, paint: brass, prof: [[0, 6.1], [2.7, 6.1], [3.75, 6.0], [3.85, 6.45], [2.55, 7.35], [1.75, 8.5], [1.15, 8.9], [1.15, 9.35], [0, 9.6]].map((q) => mul([...q, 0], k)) });
  for (let i = 0; i < sides; i++) { const a = tilt + (i / sides) * Math.PI * 2; S.sweep(`${name} post ${i}`, { pts: [P(2.62, a, 0.9), P(2.78, a, 3.6), P(2.62, a, 6.3)], seg: 2, sides: 5, up: add(mul(x, Math.cos(a)), mul(y, Math.sin(a))), caps: false, ao: 0.3, whole: true, width: () => 0.3 * k, paint: ({ top }) => ({ m: 'brass', s: 0.5 + 0.22 * top }), skin: sk }); }
  // two hoops round the bars
  for (const h of [2.0, 5.2]) S.sweep(`${name} hoop ${h}`, { pts: Array.from({ length: sides + 3 }, (_, i) => P(2.86, tilt + ((i - 1) / sides) * Math.PI * 2, h)), seg: sides * 2 + 4, sides: 4, up: z, caps: false, ao: 0.2, whole: true, width: () => 0.17 * k, paint: () => ({ m: 'brass', s: 0.62 }), skin: sk });
  if (glass) lathe(S, `${name} wick`, { at, A, sides: 7, skin: sk, paint: () => ({ m: 'ink', s: 0.4 }), prof: [[0.55, 1.1], [0.4, 2.0], [0, 2.0]].map((q) => mul([...q, 0], k)) });
  // a lamp that is carried through the night: small, so it may burn brighter than a flame of the skin does (seen in the game after dark)
  flame(S, `${name} flame`, { at: P(0, 0, 1.55), A, h: 4.3 * k, r: 1.55 * k, joint: fire, glow: [0.6, 0.85] });
  // the panes, warm all over as in the pixel art: an open cage with a small flame in it does not read as a light after dark. On a joint of their own: they go dark with the flame
  lathe(S, `${name} glass`, { at, A, turn: tilt, sides, flat: true, ghost: true, skin: () => [['glass', 1]], paint: ({ h }) => { const q = Math.min(1, Math.abs(h / k - 3.3) / 2.4); return { m: 'flame', s: 0.8 - 0.34 * q, glow: 0.95 - 0.4 * q }; }, prof: [[2.42, 1.15], [2.42, 2.2], [2.42, 3.3], [2.42, 4.6], [2.42, 6.05]].map((q) => mul([...q, 0], k)) });
  if (ring) { const c = P(0, 0, 10.5); S.sweep(`${name} ring`, { pts: Array.from({ length: 11 }, (_, i) => { const a = ((i - 1) / 8) * Math.PI * 2; return add(c, add(mul(x, Math.cos(a) * 1.0 * k), mul(z, Math.sin(a) * 1.0 * k))); }), seg: 12, sides: 5, up: y, caps: false, ao: 0.2, whole: true, width: () => 0.26 * k, paint: ({ top }) => ({ m: 'brass', s: 0.62 + 0.15 * top }), skin: sk }); }
  if (bail) for (const o of [1, -1]) S.sweep(`${name} bail ${o}`, { pts: [P(2.9, o > 0 ? 0 : Math.PI, 6.2), P(3.3, o > 0 ? 0 : Math.PI, 8.6), P(1.6, o > 0 ? 0 : Math.PI, 11.2), P(0, 0, 12.0)], seg: 7, sides: 5, up: y, caps: false, ao: 0.2, whole: true, width: () => 0.22 * k, paint: ({ top }) => ({ m: 'brass', s: 0.6 + 0.15 * top }), skin: sk });
}

// ---- eyes on stalks ------------------------------------------------------------------------------------------------------

/** A cap on a ball: every point within `alpha` degrees of the direction `d`, `lift` off it. `squash` [across, up] makes it an oval; `cut(q)` keeps q (unit, in the ball's axes) or slides it. */
export function cap(S, name, { c, r, d, alpha, lift = 0, squash = [1, 1], rows = 4, n = 20, paint, skin, ao = 0, up = Z, ghost = true, rim = 0 }) {
  const D = unit(d); const x = unit(cross(up, D)); const y = cross(D, x); const V = []; const T = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
    const t = (j / n) * Math.PI * 2; const k = i / rows; const a = alpha * k * DEG; const q = unit(add(mul(D, Math.cos(a)), add(mul(x, Math.sin(a) * Math.cos(t) * squash[0]), mul(y, Math.sin(a) * Math.sin(t) * squash[1]))));
    const L = lift - (rim && i === rows ? rim : 0); const p = add(c, [q[0] * (r[0] + L), q[1] * (r[1] + L), q[2] * (r[2] + L)]); const N = unit([q[0] / r[0], q[1] / r[1], q[2] / r[2]]);
    V.push({ p, n: N, ...paint({ k, t, q, n: N, p }), skin: skin(p) });
    if (i < rows) { const a0 = i * n + j; const a1 = i * n + ((j + 1) % n); T.push(a0, a0 + n, a1 + n, a0, a1 + n, a1); }
  }
  const from = S.M.idx.length; pushMesh(S, name, V, T, ao); if (ghost) { S.M.occ.push([from, S.M.idx.length]); S.M.keep.push([from, S.M.idx.length]); }
}

/**
 * An eye that is a ball on a stalk: white all round, a dark iris round `gaze` with a lighter lower half, a pupil, two glints; the skin holds it from behind. On joints
 * `eye<s>` (the ball), `stalk<s>` (the cup), `lid<s>` (a hood of skin that turns over it from above, `lid` degrees down at rest), and the two faces it can
 * change into, `shut<s>` and `happy<s>`: a ball of skin with one line.
 */
export function ballEye(S, s, { at: c, r, gaze, iris = 40, pupil = 24, cup = 96, lid = null, slant = 0, skinM = 'skin', skinS = 0.6, irisM = 'iris', look = false }) {
  const o = s === 'L' ? 1 : -1; const G = unit(gaze); const on = (j) => () => [[`${j}${s}`, 1]]; const side = unit(cross(Z, G)); const up = cross(G, side);
  const dir = (a, b) => unit(add(G, add(mul(side, Math.tan(a * DEG)), mul(up, Math.tan(b * DEG)))));
  const back = Math.max(...r) * 0.055;
  cap(S, `eye ${s}`, { c, r, d: G, alpha: 118, rows: 7, n: 24, skin: on('eye'), paint: ({ q }) => ({ m: 'white', s: 0.8 + 0.14 * dot(q, up) }) });
  cap(S, `iris rim ${s}`, { c, r, d: G, alpha: iris + 4, lift: back * 0.55, rows: 3, squash: [1, 1.06], skin: on('eye'), paint: () => ({ m: irisM, s: 0.03 }) });
  cap(S, `iris ${s}`, { c, r, d: G, alpha: iris, lift: back, rows: 4, squash: [1, 1.06], skin: on('eye'), paint: ({ q }) => ({ m: irisM, s: 0.42 - 0.62 * dot(sub(q, mul(G, dot(q, G))), up) }) });
  cap(S, `pupil ${s}`, { c, r, d: G, alpha: pupil, lift: back * 1.5, rows: 2, squash: [0.94, 1.12], skin: on('eye'), paint: () => ({ m: irisM, s: 0 }) });
  cap(S, `glint ${s}`, { c, r, d: dir(-iris * 0.42, iris * 0.46), alpha: iris * 0.27, lift: back * 2.1, rows: 1, n: 12, skin: on('eye'), paint: () => ({ m: 'white', s: 1, glow: 0.08 }) });
  cap(S, `glint small ${s}`, { c, r, d: dir(iris * 0.40, -iris * 0.44), alpha: iris * 0.13, lift: back * 2.1, rows: 1, n: 8, skin: on('eye'), paint: () => ({ m: 'white', s: 0.95 }) });
  const tone = ({ q, k }) => ({ m: skinM, s: skinS + 0.16 * q[2] - 0.10 * ss(0.8, 1, k) });
  cap(S, `cup ${s}`, { c, r, d: mul(G, -1), alpha: cup, lift: back * 3.2, rows: 7, n: 20, rim: back * 3.4, skin: on('stalk'), ao: 0.25, paint: tone });
  // the hood: half a ball of skin whose edge is the lid; at rest it is turned up out of the way, or half down
  if (lid !== null) { const L = lid * DEG; const d0 = unit(add(mul(up, Math.cos(L)), mul(G, Math.sin(L)))); const d = unit(add(d0, mul(side, o * Math.tan(slant * DEG)))); cap(S, `lid ${s}`, { c, r, d, alpha: 92, lift: back * 4.4, rows: 7, n: 22, rim: back * 1.7, skin: on('lid'), ao: 0.12, paint: ({ q, k }) => ({ m: skinM, s: skinS + 0.06 + 0.15 * q[2] - 0.45 * ss(0.94, 1, k) }) }); }
  if (look) return;
  const ball = (j) => cap(S, `${j} ball ${s}`, { c, r, d: G, alpha: 150, lift: back * 1.2, rows: 8, n: 18, skin: on(j), paint: ({ q }) => ({ m: skinM, s: skinS + 0.16 * q[2] }) });
  const arc = (j, pts) => S.sweep(`${j} line ${s}`, { pts: pts.map(([a, b]) => { const q = dir(a, b); return add(c, [q[0] * (r[0] + back * 2.4), q[1] * (r[1] + back * 2.4), q[2] * (r[2] + back * 2.4)]); }), seg: 9, sides: 5, up: G, round: 1, caps: true, ao: 0, occludes: false, whole: true, width: (t) => r[0] * 0.105 * Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.86 + 0.07))) ** 0.5, thick: r[0] * 0.05, paint: () => ({ m: 'ink', s: 0.2 }), skin: on(j) });
  ball('shut'); arc('shut', [[-40, -6], [-18, -17], [10, -18], [40, -8]]); ball('happy'); arc('happy', [[-38, -16], [-20, 6], [0, 13], [20, 6], [38, -16]]);
}
/** The joints such an eye needs, off its stalk. */
export const eyeJointsOf = (E, lid) => ['L', 'R'].flatMap((s) => [{ name: `eye${s}`, parent: `stalk${s}`, at: E[s] }, ...(lid ? [{ name: `lid${s}`, parent: `stalk${s}`, at: E[s] }] : []), { name: `shut${s}`, parent: `stalk${s}`, at: E[s], scale: 1e-4 }, { name: `happy${s}`, parent: `stalk${s}`, at: E[s], scale: 1e-4 }]);

/** Soft noise from a few sines, about -1 .. 1. */
export const soft = (x, y, z, k = 1) => (Math.sin(x * 1.3 * k + 1.7 * Math.sin(y * 0.9 * k)) + Math.sin(y * 1.5 * k + 1.3 * Math.sin(z * 1.1 * k + 2)) + Math.sin(z * 1.7 * k + 1.5 * Math.sin(x * 0.8 * k + 1))) / 3;

export const RAMPS = {
  skin: [[0, '#0e2744'], [0.2, '#1a4470'], [0.42, '#2a6c9e'], [0.62, '#4290c0'], [0.8, '#6cb6d8'], [1, '#aee0ee']],
  dark: [[0, '#0a1830'], [0.3, '#142e54'], [0.6, '#234c7c'], [0.85, '#3a6ea4'], [1, '#6494c0']],
  sand: [[0, '#6e4222'], [0.25, '#a8703c'], [0.5, '#dcab68'], [0.75, '#f4d79c'], [1, '#fff0c8']],
  shell: [[0, '#4e3420'], [0.2, '#8c6844'], [0.42, '#cba87a'], [0.64, '#f0dab0'], [0.84, '#fcf0d4'], [1, '#fffaea']],
  red: [[0, '#3e0c12'], [0.22, '#74181c'], [0.48, '#b83026'], [0.72, '#dc5038'], [1, '#f68c64']],
  brass: [[0, '#2e1808'], [0.25, '#6a3f18'], [0.5, '#b4781e'], [0.74, '#e4aa40'], [1, '#ffe08a']],
  flame: [[0, '#d84a10'], [0.35, '#ff8416'], [0.65, '#ffb832'], [0.88, '#ffe07c'], [1, '#fff4c8']],
  white: [[0, '#9ab2c4'], [0.5, '#e4eef2'], [1, '#ffffff']],
  iris: [[0, '#0a0e1c'], [0.2, '#162444'], [0.5, '#2c4a86'], [1, '#6a98d4']],
  ink: [[0, '#0a0f1c'], [0.6, '#1a2238'], [1, '#3a4a66']],
  mouth: [[0, '#2c0a14'], [0.5, '#84283a'], [1, '#d86a70']], tongue: [[0, '#8c3038'], [0.6, '#e07070'], [1, '#ffaca0']],
};

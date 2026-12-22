// Grubolt (Bug / Steel, the first stage of Ironcarab): a chubby armoured grub that stands up on its own tail. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: seven blue steel plates down its back, each lapping over the one below, the top one a hood drawn over a round grey head; big
// black button eyes with one light in them, a blunt muzzle, two small pale fangs; a soft grey belly in rolls; two pairs of short arms, two stubby
// legs; the hind end curls up behind it over three narrow plates into a grey drill with a spiral cut. From behind: only plates, the drill to the side.
// The stance is the game's: facing -Y, the roll straight behind it.
//
// The plates are parametric sheets with a rounded lip (`plateOf`): every one belongs to one joint, so they slide over each other like armour.
// `plateOf`, `buttonEyes`, `lashes`, `mouthDisc` and `horn` are shared with the other insects of this batch.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, mix, mul, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, pushMesh, sideOf, skinBy } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';

// ---- shared by this batch ---------------------------------------------------------------------------------------------

/**
 * One plate of armour: at(u, v) its outer face, cut nu x nv, `out` (p => direction) the way it faces, `th` how far its rolled edge turns in. paint({ u, v, p, n,
 * edge }) with `edge` 1 on the lip; the flank under the lip takes `side` (default: the darkest of the plate's own ramp).
 */
export function plateOf(S, name, at, { nu = 14, nv = 5, th = 0.5, lip = 0.16, out, paint, side = null, skin, ao = 0.55, whole = true, open = [] }) {
  const near = (n, e) => { const a = [0]; for (let i = 0; i <= n; i++) a.push(mix(e, 1 - e, i / n)); a.push(1); return a; };
  const us = near(nu, 0.022); const vs = near(nv, 0.05); const W = us.length; const H = vs.length; const e = 2e-3;
  const du = (u, v) => sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v)); const dv = (u, v) => sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e)));
  const v = []; const T = []; const rim = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const a = us[i]; const b = vs[j]; const p = at(a, b); const U = du(a, b); const V = dv(a, b); let n = cross(U, V); if (len(n) < 1e-10) n = out(p); n = unit(n); if (dot(n, out(p)) < 0) n = mul(n, -1);
    const eu = i === 0 && !open.includes('u0') ? -1 : i === W - 1 && !open.includes('u1') ? 1 : 0; const ev = j === 0 && !open.includes('v0') ? -1 : j === H - 1 && !open.includes('v1') ? 1 : 0; const edge = eu || ev ? 1 : 0;
    let w = [0, 0, 0]; if (edge) { w = across(unit(add(mul(unit(U), eu), mul(unit(V), ev))), n); }
    const q = edge ? add(p, mul(n, -lip)) : p; const m = edge ? unit(add(n, mul(w, 0.9))) : n;
    v.push({ p: q, n: m, ao, ...paint({ u: a, v: b, p: q, n: m, edge }), skin: skin(q) });
    if (edge) rim.push([i, j, w, n, q]);
  }
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; T.push(a, a + 1, a + W + 1, a, a + W + 1, a + W); }
  const key = (i, j) => `${i},${j}`; const low = new Map();
  for (const [i, j, w, n, q] of rim) {
    const c = v[j * W + i]; const dark = side ?? { m: c.m, s: 0.06 };
    low.set(key(i, j), [v.length, v.length + 1]); v.push({ p: q, n: w, ...dark, glow: 0, ao: 0.3, skin: c.skin }, { p: add(add(q, mul(n, -th)), mul(w, -0.35 * th)), n: w, ...dark, s: dark.s * 0.4, glow: 0, ao: 0.3, skin: c.skin });
  }
  const join = (a, b) => { const x = low.get(key(...a)); const y = low.get(key(...b)); if (x && y) T.push(x[0], y[0], y[1], x[0], y[1], x[1]); };
  for (let i = 0; i < W - 1; i++) { if (!open.includes('v0')) join([i, 0], [i + 1, 0]); if (!open.includes('v1')) join([i, H - 1], [i + 1, H - 1]); }
  for (let j = 0; j < H - 1; j++) { if (!open.includes('u0')) join([0, j], [0, j + 1]); if (!open.includes('u1')) join([W - 1, j], [W - 1, j + 1]); }
  const from = S.M.idx.length; pushMesh(S, name, v, T, ao); if (whole) S.M.keep.push([from, S.M.idx.length]);
}

/**
 * A body along a spine, for hoops of armour: `spine` its middle from head to tail, `rx` and `rn` its half width and height along it. frame(t): across, along
 * (towards the tail), out of its back; round(t, a, k): the point at the angle `a` (0 the ridge of the back, 90 degrees the flank), `k` times as far out.
 */
export function loafOf(spine, rx, rn) {
  const frame = (t) => { const e = 0.01; const d = unit(sub(spline(spine, Math.min(1, t + e)), spline(spine, Math.max(0, t - e)))); const x = across([1, 0, 0], d); return [x, d, cross(x, d)]; };
  const round = (t, a, k = 1) => { const [x, , z] = frame(t); return add(spline(spine, t), add(mul(x, spline1(rx, t) * Math.sin(a) * k), mul(z, spline1(rn, t) * Math.cos(a) * k))); };
  return { frame, round, at: (t) => spline(spine, t), rx: (t) => spline1(rx, t), rn: (t) => spline1(rn, t) };
}

/** A horn, spike, fang or claw along `pts`: R(t) its half width (or a number that tapers to a point), col(t, side, top) its place on the ramp `m`, or { m, s }. */
export const horn = (S, name, { pts, R, flat = 1, up = [0, 0, 1], seg = 10, sides = 7, m = 'horn', col = (t) => 0.4 + 0.5 * t, skin, ao = 0.4, bump = null, round = 1, caps = false, whole = true, glow = 0 }) => S.sweep(name, {
  pts, seg, sides, up, round, caps, ao, bump, whole, width: typeof R === 'function' ? R : (t) => R * (1 - t ** 1.5) + 0.02, thick: (t) => flat * (typeof R === 'function' ? R(t) : R * (1 - t ** 1.5) + 0.02),
  paint: (q) => { const c = col(q.t, q.side, q.top, q); return { m, glow, ...(typeof c === 'number' ? { s: c } : c) }; }, skin,
});

/** Lines a shut and a happy eye show, on joints shut<s> / happy<s>, laid on the field `f`: short, the outer corner lowest, a gap between the two eyes. */
export function lashes(S, f, E, r, { w = 0.26, joint = 'head', m = 'ink', s = 0.12, drop = 0.1, off = 0.1 } = {}) {
  if (process.env.LOOK) return;
  const y = E.axes[1];
  for (const [nm, z] of [['shut', (x) => -0.16 * (1 - x * x) - drop], ['happy', (x) => 0.62 * (1 - x * x) - 0.3 - drop * 0.4]]) {
    const pts = [-1, -0.55, 0, 0.55, 1].map((x) => { const p = add(add(E.at, mul(E.axes[0], x * r[0] * 0.86)), add(mul(E.axes[2], z(x) * r[1]), mul(y, -1.4))); return snapTo(f, p, y, off); });
    S.sweep(`${nm} ${E.s}`, { pts, seg: 10, sides: 6, up: mul(y, -1), width: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.55, ao: 0, occludes: false, paint: () => ({ m, s }), skin: () => [[joint === 'head' ? `${nm}${E.s}` : joint, 1]] });
  }
}
/** From `p` along `dir` onto the skin of the field, `off` in front of it. */
export function snapTo(f, p, dir, off = 0) { let q = p; const d = unit(dir); for (let i = 0; i < 90; i++) { const v = f.at(...q); if (v < 0.01) break; q = add(q, mul(d, Math.min(0.3, Math.max(0.02, v * 0.7)))); } return add(q, mul(d, -off)); }

/** A pair of round, wet eyes from stacked discs on the joints eyeL / eyeR: `layers` as in glassEye, given for the left eye; `line` colours the lashes ({ m, s }). */
export function buttonEyes(S, f, EYES, r, { depth = 0.8, rim, layers, lash = 0.28, line = {}, ...o }) {
  for (const s of SIDES) { const k = sideOf(s); const E = EYES[s]; glassEye(S, `eye ${s}`, E, k, { r, depth, rim, layers: layers.map((l) => ({ ...l, at: l.still ? l.at : [l.at[0] * k, l.at[1]] })), joint: `eye${s}`, ...o }); lashes(S, f, { ...E, s }, r, { w: lash, ...line }); }
}

/** An open mouth as a dark little bowl with a tongue, on the joint `mouth` (hidden until a clip shows it): E its frame on the face, r = [half width, half height]. */
export function mouthDisc(S, E, [w, h], { m = 'mouth', joint = 'mouth', rim = { m: 'ink', s: 0.1 }, tongue = true } = {}) {
  glassEye(S, 'mouth', E, 1, { r: [w, h], depth: 0.3, k: 0.9, rim, joint, layers: [{ m, s: (x, z) => 0.16 + 0.1 * (z / h), at: [0, 0], r: [w * 0.88, h * 0.86] }, ...(tongue ? [{ m, s: 0.78, at: [0, -h * 0.5], r: [w * 0.52, h * 0.34] }] : [])] });
}
/** Frames on a skin for both eyes: { L, R }, x and z on the face, `tilt` raising the outer corner, `k` how far out. */
export const eyesOn = (skin, x, z, { tilt = 0, flat = 0.6, k = 0, y0 = -30 } = {}) => Object.fromEntries(SIDES.map((s) => [s, eyeOn(skin.front(sideOf(s) * x, z, k, y0), sideOf(s), tilt, flat)]));

// ---- Grubolt ------------------------------------------------------------------------------------------------------------

const RAMPS = {
  steel: [[0, '#10141a'], [0.2, '#2a333c'], [0.4, '#4a5862'], [0.58, '#6e838e'], [0.74, '#93a9b0'], [0.88, '#bcced0'], [1, '#ecf4f2']],
  grey: [[0, '#1c1a1c'], [0.22, '#443f40'], [0.42, '#6e6968'], [0.6, '#948f8c'], [0.78, '#b9b4ae'], [0.92, '#dedad4'], [1, '#faf8f4']],
  ink: [[0, '#07080c'], [1, '#2a303c']],
  white: [[0, '#c4d0d8'], [1, '#ffffff']],
  mouth: [[0, '#240c10'], [0.5, '#8c3a40'], [1, '#e89a92']],
};
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
/** Its spine from under the hood's front rim to the root of the drill, and the plates' half width and height along it. */
const SPINE = [[0, -9.4, 28.6], [0, -5.0, 31.0], [0, 0.0, 28.8], [0, 2.0, 22.8], [0, 2.4, 16.4], [0.4, 4.8, 10.6], [2.0, 9.6, 7.6], [5.0, 13.8, 8.0], [7.4, 16.4, 11.4]];
const RX = [6.7, 9.0, 9.4, 9.0, 8.8, 8.3, 7.4, 6.2, 3.7]; const RN = [6.3, 8.4, 8.2, 7.2, 6.8, 6.4, 6.1, 5.4, 3.4];
const { frame, round } = loafOf(SPINE, RX, RN);
const PLATES = [[0.0, 0.215, 118, 'spine3'], [0.175, 0.375, 94, 'spine3'], [0.335, 0.5, 90, 'spine2'], [0.465, 0.61, 90, 'spine1'], [0.58, 0.72, 94, 'root'], [0.7, 0.815, 100, 'tail1'], [0.8, 0.905, 102, 'tail2'], [0.89, 0.99, 112, 'tail2']];

const HEAD = [[ell([6.5, 6.4, 6.3], [0, -10.4, 28.0]), 0], [ell([4.6, 3.0, 3.3], [0, -14.2, 25.2]), 2.0], [ell([3.6, 2.6, 1.6], [0, -13.0, 22.7]), 1.2]];
const face = skinOf(HEAD);
export const EYES = eyesOn(face, 4.1, 27.6, { flat: 0.3, k: -0.1 });
export const MOUTH = eyeOn(face.front(0, 23.8, 0.05, -30), 1, 0, 0.7);
export const DRILL = { at: [7.6, 16.8, 11.6], dir: unit([0.34, 0.34, 1]), L: 11.5 };
export const J = {
  spine: [[0, 4.4, 9.6], [0, 2.6, 16.2], [0, 1.6, 23.6]], head: [0, -5.6, 28.4], jaw: [0, -13.6, 23.6], mouth: MOUTH.at, eye: { L: EYES.L.at, R: EYES.R.at },
  hip: lr([5.0, -1.0, 6.4]), knee: lr([6.4, -3.0, 4.2]), ankle: lr([6.4, -2.2, 1.9]),
  arm: lr([6.6, -4.4, 19.8]), fore: lr([8.2, -7.2, 18.2]), low: lr([7.0, -4.2, 14.0]), lowFore: lr([8.6, -7.0, 12.4]),
  tail: [[1.5, 8.4, 7.8], [4.4, 13.0, 7.6]], drill: DRILL.at,
};
const bodyW = skinBy([['root', ell([7, 6, 6], [0, 4.4, 6.6])], ['spine1', ell([7, 6, 3.4], [0, 1.4, 14.4])], ['spine2', ell([7, 6, 3.6], [0, 0.4, 20.6])], ['spine3', ell([7, 7, 5], [0, -2.6, 29.4])], ['tail1', ell([6, 2.6, 5.6], [3.0, 11.2, 6.6])], ['tail2', ell([5, 3.2, 5], [6.2, 15.2, 8.2])]], 3.4);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); plates(S); lining(S); head(S); drill(S); limbs(S);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.003 });
}

/** Everything soft: rolls down the belly and along the underside of the tail. */
function body(S) {
  const f = field([-9.6, -9.6, -0.4], [13.6, 21.6, 36], 0.24);
  for (let i = 0; i <= 22; i++) { const t = i / 22; const c = spline(SPINE, t); const k = 0.95 - 0.16 * ss(0.24, 0.06, t) - 0.1 * ss(0.62, 0.8, t); f.add(ell([spline1(RX, t) * (k + 0.02), spline1(RN, t) * k * 0.8, spline1(RN, t) * k], c, frame(t)), i ? 0.3 : 0); }
  f.add(ell([8.6, 6.8, 6.4], [0, -1.2, 8.6]), 1.6); f.add(ell([8.6, 6.6, 6.6], [0, -1.0, 14.8]), 1.6); f.add(ell([8.0, 5.8, 5.6], [0, -1.6, 21.2]), 1.6);
  // rolls: along the belly they run across it, under the tail they turn with it
  const phase = (y, z) => (y < 3 ? z * 0.3 : 2.7 - (Math.atan2(z - 16, y - 3) + Math.PI / 2) * 3.0);
  const roll = (y, z) => Math.abs(Math.sin(Math.PI * phase(y, z)));
  f.warp([-9.6, -9.6, -0.4], [13.6, 21.6, 25], (x, y, z) => 0.4 * (roll(y, z) ** 0.5 - 0.62));
  S.surface('body', f, { tris: 3400, crease: 1.0, ao: 0.5, error: 0.03, skin: bodyW, paint: (p, n, { cav }) => ({ m: 'grey', s: 0.62 - 0.6 * cav + 0.12 * n[2] + 0.16 * ss(0.5, 1, -n[1]) * ss(3, 1, Math.abs(p[0] + 2.6)) - 0.14 * ss(8, 1, p[2]) - 0.24 * ss(0.32, 0.02, roll(p[1], p[2])) }) });
}

/** The plates down its back, each one's hem over the next. */
function plates(S) {
  PLATES.forEach(([t0, t1, a, j], k) => {
    const A = a * DEG; const wide = k < 5;
    const at = (u, v) => { const g = (u * 2 - 1) * A; const hem = k === 0 ? 0 : 0.35 * Math.cos(g) * 0.02; return round(mix(t0, t1 + hem, v), g, 1.0 + 0.085 * v ** 1.2 + 0.03 * Math.sin(Math.PI * v) - (k ? 0.1 * ss(0.78, 1, Math.abs(u * 2 - 1)) : 0)); };
    plateOf(S, `plate ${k}`, at, {
      nu: wide ? 24 : 18, nv: k < 2 ? 8 : 5, th: 0.55, lip: 0.2, out: (p) => { const c = spline(SPINE, mix(t0, t1, 0.5)); return sub(p, c); }, skin: () => [[j, 1]], side: { m: 'steel', s: k ? 0.24 : 0.1 },
      paint: ({ u, v, n, edge }) => {
        const g = u * 2 - 1;   // a broad light down its left, a thin one down its right, as the art paints polished steel
        const shine = Math.max(0.34 * ss(0.13, 0.05, Math.abs(g - 0.36 - 0.1 * v)), 0.24 * ss(0.08, 0.03, Math.abs(g + 0.42 - 0.08 * v))) * ss(0.04, 0.16, v) * ss(0.96, 0.84, v);
        return { m: 'steel', s: edge ? (v > 0.5 ? 0.9 : 0.5) : 0.52 + 0.18 * n[2] + shine - 0.24 * ss(0.55, 0.98, Math.abs(g)) - 0.42 * ss(k ? 0.34 : 0.1, 0.06, v) - 0.1 * ss(0.1, 0.5, g) * ss(0.9, 0.5, g) };
      },
    });
  });
}

/** The dark inside of the hood, seen when it throws its head back. */
function lining(S) {
  const at = (u, v) => round(mix(0.004, 0.17, v), (u * 2 - 1) * 118 * DEG, 0.95 + 0.03 * v);
  plateOf(S, 'hood lining', at, { nu: 16, nv: 3, open: ['u0', 'u1', 'v0', 'v1'], out: (p) => sub(spline(SPINE, 0.09), p), skin: () => [['spine3', 1]], paint: ({ v }) => ({ m: 'steel', s: 0.44 - 0.2 * v }), ao: 0.2 });
}

function head(S) {
  const f = field([-7.4, -18.8, 20], [7.4, -3.6, 34], 0.18); for (const [q, k] of HEAD) f.add(q, k);
  for (const s of SIDES) f.add(ell([2.2, 0.8, 2.3], add(EYES[s].at, mul(EYES[s].axes[1], 0.6)), EYES[s].axes), 0.7);
  f.sub(both(ell([0.2, 0.4, 0.24], [0.9, -17.2, 25.9])), 0.2);
  // the lip line: one shallow groove round the muzzle
  f.warp([-5, -18.6, 21], [5, -10, 26], (x, y, z) => -0.2 * Math.exp(-(((z - 23.5 - 0.035 * x * x) / 0.22) ** 2)) * ss(4.6, 3.6, Math.abs(x)));
  S.surface('head', f, { tris: 2200, crease: 0.8, ao: 0.4, error: 0.02, whole: true, skin: () => [['head', 1]], paint: (p, n, { cav }) => ({ m: 'grey', s: 0.66 - 0.7 * cav + 0.14 * n[2] - 0.14 * ss(25, 21.6, p[2]) + 0.2 * ss(2.4, 0.6, Math.hypot(p[0] - 1.8, (p[2] - 30.2) * 0.9)) }) });
  buttonEyes(S, f, EYES, [1.95, 2.15], { depth: 0.95, rim: { m: 'ink', s: 0.0 }, lash: 0.34, layers: [
    { m: 'ink', s: (x, z) => 0.25 + 0.4 * ss(0.4, -1.8, z), at: [0, 0], r: [1.75, 1.95] }, { m: 'white', s: 1, glow: 0.25, at: [-0.55, 0.8], r: [0.62, 0.68], still: true }, { m: 'steel', s: 0.86, at: [0.7, -0.85], r: [0.32, 0.32], still: true },
  ] });
  mouthDisc(S, MOUTH, [1.5, 1.15]);
  // two small fangs, on the jaw joint: they work while it thinks
  for (const s of SIDES) { const o = sideOf(s); const p = face.front(o * 1.9, 23.4, 0, -30).p; horn(S, `fang ${s}`, { pts: [add(p, [0, 0.5, 0.3]), add(p, [o * 0.15, -0.4, -0.35]), add(p, [o * 0.0, -0.6, -0.95]), add(p, [o * -0.4, -0.6, -1.35])], R: (t) => 0.62 * (1 - t ** 1.7) + 0.03, m: 'grey', col: (t) => 0.8 + 0.18 * t, skin: () => [['jaw', 1]], ao: 0.1 }); }
}

/** The drill: a cone with one deep thread cut round it, darker towards its root. */
function drill(S) {
  const { at, dir, L } = DRILL; screw(S, 'drill', { at: add(at, mul(dir, -2.2)), dir, L: L + 2, R: 3.5, turns: 4.6, skin: () => [['drill', 1]] });
}

/** A cone with one thread cut round it, `turns` times: the mesh follows the thread, so its edge stays clean. */
export function screw(S, name, { at, dir, L, R, turns, skin, m = 'grey', n = 14, dark = 0.06, light = 0.84, pow = 0.86, deep = 0.3 }) {
  const x = across([1, 0, 0.001], dir); const y = cross(dir, x); const Q = [[0, 0, 0], [0.13, 1, 0.8], [0.3, 0.97, 1], [0.62, 0.8, 0.72], [0.9, 0.62, 0.4]]; const v = []; const T = []; const rows = Math.round(turns) * Q.length;
  for (let i = -Q.length; i <= rows; i++) for (let j = 0; j <= n; j++) {
    const k = ((i % Q.length) + Q.length) % Q.length; const [q, out, lit] = Q[k]; const a = (j / n) * Math.PI * 2; const t = clamp((Math.floor(i / Q.length) + q + j / n) / Math.round(turns)); const r = R * (1 - t) ** pow * (1 - deep + deep * out) + 0.03;
    const o = add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); v.push({ p: add(at, add(mul(dir, t * L), mul(o, r))), n: unit(add(o, mul(dir, k === 0 ? 0.9 : k === 1 ? -0.4 : 0.45))), m, s: mix(dark, light, lit) + 0.12 * Math.cos(a - 0.8), ao: 0.3, skin: skin(t) });
    if (i < rows && j < n) { const c = (i + Q.length) * (n + 1) + j; T.push(c, c + 1, c + n + 2, c, c + n + 2, c + n + 1); }
  }
  const from = S.M.idx.length; pushMesh(S, name, v, T, 0.3); S.M.keep.push([from, S.M.idx.length]);
}

/** Two stubby legs and four short arms: soft sausages with little claws. */
function limbs(S) {
  const paint = (p, n, { cav }) => ({ m: 'grey', s: 0.64 - 0.7 * cav + 0.16 * n[2] });
  for (const s of SIDES) {
    const o = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const M = (p) => [o * p[0], p[1], p[2]]; const cx = o * 6; const f = field([cx - 4, -7.4, -0.3], [cx + 4, 3, 10], 0.18);
    f.add(cone(h, k, 2.4, 2.1)); f.add(cone(k, add(a, [0, 0, 0.2]), 1.75, 1.35), 0.35); f.add(ell([1.75, 2.4, 1.15], [a[0], a[1] - 0.9, 1.1]), 0.5); for (const d of [-1, 0, 1]) f.add(ell([0.62, 0.95, 0.66], [a[0] + d * 1.05, a[1] - 3.0 + Math.abs(d) * 0.35, 0.68]), 0.2);
    S.surface(`leg ${s}`, f, { tris: 620, crease: 0.6, ao: 0.4, whole: true, paint, skin: skinBy([['root', ell([1.6, 2, 2], add(h, [o * -1.4, 0.4, 0.4]))], [`leg${s}`, cone(h, k, 2.0, 1.9)], [`shin${s}`, cone(k, a, 1.7, 1.3)], [`foot${s}`, ell([1.7, 2.6, 1.1], [a[0], a[1] - 1.2, 1])]], 1.1) });
    for (const [nm, up, lo, up2, w] of [['arm', J.arm[s], J.fore[s], [7.0, -9.8, 16.8], 1], ['low', J.low[s], J.lowFore[s], [7.4, -9.6, 11.0], 0.92]]) {
      const e = M(up2); const g = field([Math.min(up[0], lo[0], e[0]) - 2.6, -14, up[2] - 7], [Math.max(up[0], lo[0], e[0]) + 2.6, -1, up[2] + 3], 0.16);
      g.add(cone(up, lo, 1.9 * w, 1.6 * w)); g.add(cone(lo, e, 1.55 * w, 1.1 * w), 0.3); g.add(cone(e, add(e, [o * -0.7, -1.4, 0.35]), 0.7 * w, 0.24), 0.2); g.add(cone(e, add(e, [o * -0.9, -1.0, -1.0]), 0.62 * w, 0.22), 0.2);
      const [A, F] = nm === 'arm' ? [`arm${s}`, `fore${s}`] : [`low${s}`, `lowFore${s}`]; const tr = nm === 'arm' ? 'spine2' : 'spine1';
      S.surface(`${nm} ${s}`, g, { tris: 380, crease: 0.5, ao: 0.4, whole: true, paint, skin: skinBy([[tr, ell([1, 1.2, 1.2], add(up, [o * -1.2, 0.6, 0]))], [A, cone(up, lo, 1.4, 1.3)], [F, cone(lo, e, 1.3, 1)]], 0.9) });
    }
  }
}

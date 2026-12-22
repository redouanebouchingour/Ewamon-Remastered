// Thundrix (Electric / Flying, the thunder eagle Stormchick grows into): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: an eagle hanging in the air with its wings flung up in a huge V: blue flight feathers, a gold row over their roots, a white
// row over that and a gold arm (from behind: a brown arm and brown rows round a white one); a golden head with a spiky crest swept back, a hooked
// tan bill, slanted eyes of blue light that trail off behind; a jagged golden ruff over a white breast and white thighs, all brown at the back;
// tan talons, the right one clutching a bolt of lightning; a fan of golden tail feathers hanging down; small blue and yellow bolts round it.
// It never lands: the rig keeps it in the air, a little clear of the ground (GROUND). The glow behind the art is not modelled.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, drape, kit, sideOf, skinBy } from './lib/kit.mjs';

export const GROUND = -1.2;

const RAMPS = {
  gold: [[0, '#6e2404'], [0.2, '#aa4406'], [0.42, '#e6720c'], [0.62, '#ff961a'], [0.82, '#ffb23c'], [1, '#ffd486']],
  brown: [[0, '#2c1208'], [0.25, '#56290f'], [0.5, '#8a4a20'], [0.75, '#b26a34'], [1, '#d8965a']],
  white: [[0, '#746a80'], [0.3, '#bcb0b4'], [0.55, '#eee2d8'], [0.78, '#fff6e8'], [1, '#fffdf8']],
  blue: [[0, '#0c1a4c'], [0.25, '#1c3c8c'], [0.5, '#2b62c8'], [0.75, '#4a90ec'], [1, '#9cd0ff']],
  bill: [[0, '#3c1c0a'], [0.3, '#8a4a1c'], [0.6, '#cc8036'], [0.85, '#f4b064'], [1, '#ffd49a']],
  foot: [[0, '#2e160a'], [0.35, '#7c4418'], [0.65, '#c07c34'], [1, '#eeb468']],
  spark: [[0, '#3c7ce6'], [0.5, '#82c2ff'], [1, '#e8f8ff']],
  bolt: [[0, '#b45a06'], [0.4, '#ff9c14'], [1, '#ffd45c']],
  iris: [[0, '#1236b0'], [0.45, '#1878f0'], [0.8, '#4cc0ff'], [1, '#c8f4ff']],
  mouth: [[0, '#2c0a0c'], [0.5, '#8c2a28'], [1, '#e87868']],
  ink: [[0, '#0a0608'], [1, '#2c1c1c']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  body: [0, 0.8, 15.6], chest: [0, -0.2, 18.8], neck: [0, -1.2, 22.4], head: [0, -2.0, 25.8], crest: [0, -0.4, 28.4],
  leg: lr([2.4, -0.6, 14.4]), shin: lr([3.4, -2.8, 12.6]), foot: lr([3.8, -3.0, 9.6]), wing: lr([3.0, 0.6, 20.8]), wing2: lr([9.0, 1.8, 29.6]),
  tail: [[0, 3.0, 12.6], [0, 5.4, 7.6]], spark: [[-6.6, -1, 33.4], [6.4, -1, 34.0], [-13.6, -2, 8.6], [13.4, -2, 8.2]],
};
export const HEAD = { at: [0, -2.7, 27.0], pitch: 4, k: 1.5 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k); const headFlip = placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k);
const EYE = [1.3, -1.72, 0.3];
J.jaw = headPlace.p([0, -0.6, -0.75]); J.eye = { L: headPlace.p(EYE), R: headFlip.p(EYE) };
/** The eyes' axes in the world, for the rig: the lids close along z. */
export const EYES = { L: { axes: tiltEye().map((a) => headPlace.n(a)) }, R: { axes: tiltEye().map((a) => mul(headFlip.n(a), 1)) } };

const bodyW = skinBy([['body', ell([3.2, 3.4, 3.2], [0, 0.6, 15.6])], ['chest', ell([3.6, 3.4, 3.4], [0, -0.8, 19.6])], ['neck', cone([0, -1.4, 23.0], [0, -2.2, 25.4], 2.4, 2.0)]], 1.8);
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS); const R = rng(411); const jit = (a) => (R() * 2 - 1) * a;
  body(S, jit); legs(S, K); head(S, jit); wings(S, K, jit); tail(S, jit); sparks(S, K);
  return S.finish({ aoGain: 0.7, lift: 0.14, cull: 0.003 });
}

function body(S, jit) {
  const f = field([-6, -7, 10], [6, 7.4, 28], 0.2); const scale = lap(13, 0.8, 0.2);
  f.add(ell([3.3, 3.4, 4.4], [0, 0.2, 17.2])); f.add(ell([3.9, 3.1, 3.4], [0, -1.2, 19.8]), 1.8); f.add(cone([0, 0.8, 15.4], [0, 3.2, 12.4], 3.0, 1.5), 1.6); f.add(cone([0, -1.1, 21.6], [0, -2.4, 26.0], 2.5, 1.9), 1.6); f.add(both(ell([1.6, 2.2, 2.4], [3.1, 0.6, 20.6])), 0.9);
  f.warp([-6, -7, 11], [6, 7, 24.6], (x, y, z) => 0.22 * ss(0.15, 1, scale(x, y, z).h) - 0.09);
  S.surface('body', f, { tris: 3000, crease: 0.5, ao: 0.35, colour: 1.0, error: 0.03, whole: true, skin: bodyW, paint: (p, n, { cav }) => { const s = scale(...p); return { m: 'brown', s: 0.44 + 0.34 * ss(0.05, 0.95, s.h) ** 1.2 - 0.5 * cav + 0.08 * n[2] }; } });
  // the white breast: a skin of its own, its edges broken into feathers
  drape(S, 'breast', f, {
    lo: [-5, -6.6, 10.6], hi: [5, 2.4, 24], h: 0.2, th: 0.16, tris: 2000, crease: 0.5, ao: 0.3, skin: bodyW, m: 'white',
    cut: (x, y, z) => (y + 0.9 - 0.7 * Math.abs(((z * 0.8) % 1 + 1) % 1 - 0.5) * 2 + 0.16 * Math.max(0, 14 - z)) * 0.8,
    paint: (p, n, { cav }) => { const s = scale(...p); return { m: 'white', s: 0.72 + 0.26 * ss(0.05, 0.5, s.h) - 0.35 * cav + 0.1 * n[2] - 0.3 * ss(15.4, 11.6, p[2]) }; },
  });
  // the ruff: three jagged rows of gold round the neck
  for (const [z, r, n, L, W, tone] of [[21.9, 2.9, 13, 3.5, 1.05, -0.06], [23.0, 2.6, 12, 3.2, 1.0, 0], [24.2, 2.35, 11, 2.9, 0.95, 0.05]]) for (let i = 0; i < n; i++) {
    const a = ((i + (z > 22.5 && z < 24 ? 0.5 : 0)) / n) * Math.PI * 2; const out = [Math.sin(a), -Math.cos(a), 0]; const root = [out[0] * r * 0.9, -1.3 + (22.5 - z) * 0.3 + out[1] * r * 0.9, z + 0.6]; const d = unit([out[0] * 0.34, out[1] * 0.34, -1]);
    feather(S, `ruff ${z}.${i}`, { root, tip: add(root, mul(d, L * (1 + jit(0.15)))), W, bow: mul(out, 0.55), face: across(out, d), m: 'gold', col: (t) => 0.4 + 0.44 * ss(0.1, 0.9, t), sharp: 1.7, seg: 5, tone: tone + jit(0.05), skin: (p) => { const k = ss(20.4, 22.6, p[2]); return [['chest', 1 - k], ['neck', k]]; } });
  }
}

function legs(S, K) {
  // the talon: toes curled round whatever it holds
  const f = field([-2.6, -3.4, -3.6], [2.6, 2.6, 4.4], 0.13); const c = field([-3, -4, -4.4], [3, 3, 1], 0.1); f.add(cone([0, 0.2, 2.5], [0, 0, 0.4], 0.62, 0.55)); f.add(ell([0.95, 0.95, 0.7], [0, -0.2, 0]), 0.4);
  for (const [x, y] of [[-1.15, -1.3], [0, -1.65], [1.15, -1.3], [0, 1.4]]) { const a = [x * 0.85, y * 0.85, 0.1]; const b = [x * 1.25, y * 1.25, -1.2]; const e = [x * 1.0, y * 1.0, -2.1]; f.add(cone([x * 0.2, y * 0.2, 0], a, 0.55, 0.5), 0.2); f.add(cone(a, b, 0.5, 0.42), 0.15); f.add(cone(b, e, 0.42, 0.36), 0.12); c.add(cone(e, add(e, [-x * 0.22, -y * 0.22, -0.6]), 0.32, 0.2), 0.1); c.add(cone(add(e, [-x * 0.22, -y * 0.22, -0.6]), add(e, [-x * 0.62, -y * 0.62, -1.15]), 0.2, 0.03), 0.1); }
  for (const s of SIDES) {
    const o = sideOf(s); const h = J.leg[s]; const k = J.shin[s]; const a = J.foot[s]; const place = placeAt(a, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 1.12);
    S.surface(`talon ${s}`, f, { tris: 620, place, crease: 0.4, ao: 0.3, whole: true, skin: (p) => { const w = ss(a[2] + 1.6, a[2] + 0.4, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => ({ m: 'foot', s: 0.66 - 0.6 * cav + 0.18 * n[2] + 0.07 * Math.sin(p[2] * 9) }) });
    S.surface(`claw ${s}`, c, { tris: 200, place, ao: 0.2, whole: true, skin: () => [[`foot${s}`, 1]], paint: () => ({ m: 'ink', s: 0.7 }) });
    const th = field([Math.min(o * -0.4, o * 6), -5.4, 9.6], [Math.max(o * -0.4, o * 6), 3, 17.6], 0.2); th.add(cone(add(h, [0, 0.2, 0.6]), k, 2.0, 1.45)); th.add(cone(k, add(a, [0, 0, 2.0]), 1.3, 0.7), 0.6); const sc = lap(9, 1.0);
    th.warp(th.lo, th.hi, (x, y, z) => 0.14 * ss(0.15, 1, sc(x - k[0], y - k[1], z).h) - 0.05);
    S.surface(`thigh ${s}`, th, { tris: 620, crease: 0.5, ao: 0.4, whole: true, paint: (p, n, { cav }) => { const q = sc(p[0] - k[0], p[1] - k[1], p[2]); return { m: 'white', s: 0.68 + 0.26 * ss(0.05, 0.6, q.h) - 0.3 * cav + 0.12 * n[2] - 0.1 * ss(13, 11, p[2]) }; }, skin: (p) => { const w = ss(13.8, 12.2, p[2]); const b = ss(-0.4, 1.6, dot(sub(p, h), unit(sub(k, h)))); return [['body', 1 - b], [`leg${s}`, b * (1 - w)], [`shin${s}`, b * w]]; } });
  }
  // the lightning in its right talon
  const q = [-4.2, -3.2, 8.2]; const Z = unit([-0.56, -0.12, 0.82]); const N = across([0.2, -1, 0], Z); const X = cross(N, Z);
  const zig = [[1.2, -8.2, 0.02], [0.5, -4.6, 0.62], [1.5, -4.0, 0.8], [-0.5, 0.6, 0.8], [0.8, 1.2, 0.9], [-0.8, 5.6, 0.75], [0.4, 6.2, 0.7], [-0.6, 10.6, 0.02]];
  bolt(K, 'bolt held', { at: q, axes: [X, N, Z], c: zig, h: 0.62, m: 'spark', s: 0.78, glow: 0.42, ao: 0, skin: () => [['footR', 1]] });
  for (const [z, d, t] of [[4.0, 1, 1.0], [-2.6, 1, -0.9], [1.0, -1, 0.8], [-5.0, -1, -0.7]]) bolt(K, `bolt twig ${z}`, { at: add(q, mul(Z, z)), axes: [add(mul(X, Math.cos(t)), mul(Z, Math.sin(t))), N, add(mul(Z, Math.cos(t)), mul(X, -Math.sin(t)))], c: [[0, 0, 0.3], [d * 1.4, 0.5, 0.3], [d * 1.1, 1.0, 0.3], [d * 2.9, 1.9, 0.02]], h: 0.2, m: 'spark', s: 0.7, glow: 0.4, ao: 0, skin: () => [['footR', 1]] });
}

function head(S, jit) {
  raptor(S, {
    place: headPlace, flipPlace: headFlip, skin: headW, bill: [1.0, 1.0],
    paint: (p, n, { cav, ridge }) => ({ m: 'gold', s: 0.72 - 0.85 * cav + 0.3 * (ridge - 0.2) + 0.12 * n[2] + 0.06 * Math.sin(p[1] * 7 + p[2] * 5) }),
    eye: { k: 1.3, paint: (x, z) => ({ m: 'iris', s: 0.55 + 0.5 * ss(0.9, 0.1, Math.hypot(x + 0.15, z - 0.2)) - 0.3 * ss(0.5, 1, Math.hypot(x, z)), glow: 0.3 }) },
  });
  // light trailing off behind the eyes
  for (const s of SIDES) { const o = sideOf(s); const P = (v) => headPlace.p([o * v[0], v[1], v[2]]); S.sweep(`gleam ${s}`, { pts: [[1.95, -1.15, 0.62], [2.3, -0.3, 1.0], [2.5, 0.7, 1.25], [2.7, 2.0, 1.9]].map(P), seg: 8, sides: 4, up: headPlace.n([o, -0.2, 0.2]), width: (t) => 0.42 * (1 - t) + 0.02, thick: (t) => 0.2 * (1 - t) + 0.02, ao: 0, occludes: false, caps: false, paint: ({ t }) => ({ m: 'spark', s: 0.8 - 0.5 * t, glow: 0.4 }), skin: headW }); }
  // cheeks and nape, laid back; then the crest: spikes swept up and behind
  for (const o of [1, -1]) for (const [i, [x, y, z, dx, dy, dz, L]] of [[1.7, -0.5, -0.4, 0.5, 0.9, -0.4, 2.4], [1.45, -0.7, -1.2, 0.4, 0.6, -0.9, 2.3], [1.75, -0.1, 0.4, 0.45, 1, 0.05, 2.4], [0.8, 1.4, 0.4, 0.25, 1, -0.4, 2.6], [0.8, 1.3, -0.7, 0.25, 0.8, -0.9, 2.6], [0.5, 1.9, 1.0, 0.15, 1, -0.7, 2.8], [0.45, 2.1, 0.1, 0.1, 0.8, -1, 2.8], [1.5, 0.8, 0.9, 0.3, 1, -0.4, 2.6], [1.55, 0.8, -0.2, 0.3, 0.9, -0.7, 2.6]].entries()) { const d = headPlace.n(unit([o * dx, dy, dz])); const r = headPlace.p([o * x * 0.85, y, z]); feather(S, `cheek ${o}.${i}`, { root: r, tip: add(r, mul(d, L)), W: 0.85, bow: headPlace.n([o * 0.3, 0.15, 0.1]), face: across(headPlace.n([o, 0.1, 0.3]), d), m: 'gold', col: (t) => 0.46 + 0.42 * t, sharp: 1.8, seg: 5, skin: headW }); }
  for (const [i, [x, y, z, dx, dy, dz, L, W]] of [[0, -0.9, 1.7, 0, 0.75, 0.85, 4.4, 0.72], [0.7, -0.6, 1.6, 0.3, 0.85, 0.7, 3.7, 0.66], [-0.7, -0.6, 1.6, -0.3, 0.85, 0.7, 3.7, 0.66], [0.25, 0.3, 1.8, 0.1, 1, 0.75, 4.8, 0.78], [-0.45, 0.4, 1.75, -0.18, 1, 0.55, 4.2, 0.74], [1.15, 0.2, 1.3, 0.5, 1, 0.35, 3.4, 0.66], [-1.15, 0.2, 1.3, -0.5, 1, 0.35, 3.4, 0.66], [0, 1.2, 1.4, 0, 1, 0.25, 4.0, 0.8], [0.7, 1.2, 1.0, 0.25, 1, 0.0, 3.4, 0.74], [-0.7, 1.2, 1.0, -0.25, 1, 0.0, 3.4, 0.74]].entries()) {
    const d = headPlace.n(unit([dx, dy, dz])); const r = headPlace.p([x, y, z - 0.3]); feather(S, `crest ${i}`, { root: r, tip: add(add(r, mul(d, L)), [0, 0, 0.5]), W: W * 1.25, bow: headPlace.n([0, 0.25, -0.35]), face: across([x * 0.5, 0.2, 1], d), T: 0.4, m: 'gold', col: (t) => 0.42 + 0.5 * ss(0.05, 0.8, t), sharp: 1.25, seg: 7, tone: jit(0.05), skin: (p, { t }) => { const k = ss(0.2, 0.7, t); return [['head', 1 - k], ['crest', k]]; } });
  }
}

function wings(S, K, jit) {
  const face = (m) => ({ t, side: x, top, a }) => ({ m: top > -0.15 ? m : 'brown', s: (top > -0.15 ? 0.74 : 0.5) + 0.12 * x - 0.14 * Math.abs(Math.sin(t * 40 + a * 2)) });
  const gold = (t) => 0.36 + 0.5 * ss(0.1, 0.95, t); const white = (t) => 0.5 + 0.5 * ss(0.05, 0.7, t); const brown = (t) => 0.36 + 0.36 * ss(0.1, 0.95, t);
  wingsOf(S, {
    jit, arm: [[2.4, 0.4, 19.6], [4.4, 0.8, 22.8], [6.6, 1.4, 26.6], [9.0, 1.9, 29.8], [11.4, 2.5, 32.0], [13.4, 3.0, 34.0]], armR: [1.9, 1.7, 1.35, 1.2, 0.8, 0.1], armT: [1.6, 1.2, 0.95, 0.85, 0.5, 0.08], armPaint: face('gold'),
    tips: [[16.4, 4.8, 42.2], [19.4, 5.0, 39.6], [21.2, 5.0, 35.4], [21.2, 5.0, 30.8], [20.6, 4.9, 27.0], [19.4, 4.7, 23.8], [17.8, 4.5, 21.0], [16.0, 4.2, 18.8], [14.0, 3.9, 17.1], [12.0, 3.5, 15.9], [10.0, 3.1, 15.2], [8.2, 2.7, 14.9], [6.4, 2.3, 15.1], [5.0, 1.9, 15.7]],
    flight: (i) => ({ m: 'blue', W: 1.45, sharp: 1.15, tone: i % 2 ? -0.05 : 0.05, col: (t, x) => 0.3 + 0.3 * ss(0.05, 0.6, t) + (x > 0.35 ? 0.24 : 0) }),
    rows: [
      { y: -1, n: 13, len: 0.66, W: 1.3, m: 'gold', col: gold, sharp: 1.7 }, { y: -1, n: 12, len: 0.44, W: 1.15, m: 'white', col: white, off: 0.95, from: 0.14 }, { y: -1, n: 11, len: 0.2, W: 1.0, m: 'gold', col: (t) => gold(t) + 0.08, off: 1.25, from: 0.1 },
      { y: 1, n: 13, len: 0.68, W: 1.3, m: 'brown', col: brown, sharp: 1.7 }, { y: 1, n: 9, len: 0.52, W: 1.05, m: 'white', col: white, off: 0.95, from: 0.3 }, { y: 1, n: 12, len: 0.4, W: 1.2, m: 'brown', col: (t) => brown(t) + 0.04, off: 1.25 }, { y: 1, n: 10, len: 0.2, W: 1.1, m: 'brown', col: (t) => brown(t) + 0.1, off: 1.5 },
    ],
  });
  // sparks running over the flight feathers
  for (const s of SIDES) for (const [i, [x, y, z, t]] of [[17.4, 3.2, 31.4, 0.5], [14.6, 2.4, 22.4, -0.6]].entries()) bolt(K, `wing spark ${s}.${i}`, { at: [sideOf(s) * x, y, z], axes: [[Math.cos(t), 0, Math.sin(t)], [0, -1, 0], [-Math.sin(t), 0, Math.cos(t)]], c: [[0.8, 2.4, 0.02], [-0.3, 0.9, 0.26], [0.5, 0.7, 0.26], [-0.5, -0.8, 0.26], [0.3, -1.0, 0.24], [-0.7, -2.6, 0.02]], h: 0.16, m: 'spark', s: 0.75, glow: 0.4, ao: 0, skin: () => [[`wing2${s}`, 1]] });
}

function tail(S, jit) {
  const W = (t) => { const k = ss(0.15, 0.65, t); return [['body', 1 - ss(0, 0.15, t)], ['tail1', ss(0, 0.15, t) * (1 - k)], ['tail2', k]]; };
  for (const [row, [n, L, w, spread, y]] of [[9, 12.6, 1.35, 0.56, 0], [6, 7.6, 1.25, 0.4, -0.45], [6, 6.8, 1.25, 0.4, 0.6]].entries()) for (let i = 0; i < n; i++) {
    const v = (i / (n - 1)) * 2 - 1; const d = unit([v * spread, 0.42 - 0.1 * v * v, -1]); const root = [v * 1.3, 2.6 + y, 13.2]; const len = L * (1 - 0.2 * Math.abs(v)) * (1 + jit(0.05));
    feather(S, `tail ${row}.${i}`, { root, tip: add(root, mul(d, len)), W: w, bow: [0, -0.5, 0], face: across([v * 0.2, row === 2 ? 1 : -1, -0.3], d), m: 'gold', sharp: 1.5, seg: 8, tone: jit(0.04) - 0.05 * (i % 2), col: (t, x) => ({ m: row === 2 ? 'brown' : 'gold', s: 0.4 + 0.42 * ss(0.1, 0.7, t) + (Math.abs(x) < 0.45 ? 0.2 * ss(0.25, 0.5, t) : 0) }), skin: (p, { t }) => W(t * (row === 0 ? 1 : 0.6)) });
  }
}

/** Small bolts in the air round it, blue and yellow. */
function sparks(S, K) {
  const c = [[0.9, 2.0, 0.02], [-0.4, 0.35, 0.5], [0.45, 0.2, 0.5], [-0.9, -2.0, 0.02]];
  J.spark.forEach((p, i) => { for (let k = 0; k < 2; k++) { const o = p[0] < 0 ? -1 : 1; const t = o * 0.25 + k * 0.3; const at = k ? add(p, [o * (i < 2 ? -1.4 : 3.4), 0.5, i < 2 ? -3.6 : 3.8]) : p; const gold = (i + k) % 2; bolt(K, `spark ${i}.${k}`, { at, axes: [[Math.cos(t), 0, Math.sin(t)], [0, -1, 0], [-Math.sin(t), 0, Math.cos(t)]], c, k: k ? 0.72 : 1.0, h: 0.28, m: gold ? 'bolt' : 'spark', s: 0.7, glow: 0.3, ao: 0, skin: () => [[`spark${i + 1}`, 1]] }); } });
}
/** The eyes' axes on a raptor's head: the outer corner raised by `up`, turned round to the side of the head. */
function tiltEye(up = 0.3) { const x = unit([0.7, 0.62, up]); const y = across([0.62, -0.78, -0.02], x); return [x, y, cross(x, y)]; }
/**
 * A raptor's head in its own frame (the face along -Y, about 2 units of skull) : the skull under heavy brows, a hooked bill that is a skin of its
 * own, a jaw that drops with a throat behind it, and slanted eyes in layers (a dark rim, the iris, a pupil) that flatten to a lash line.
 */
function raptor(S, { place, flipPlace, paint, eye, skin, bill = [1, 1], tris = 1900, brow = 1 }) {
  const at = { place, whole: true, skin }; const M = both; const f = field([-3, -4.4, -3.2], [3, 3.2, 3], 0.12); const [bl, bw] = bill;
  f.add(ell([1.95, 2.2, 1.8], [0, 0, 0.15])); f.add(cone([0, 0.2, -0.8], [0, 0.6, -2.2], 1.75, 1.85), 0.8); f.add(cone([0, -1.2, -0.05], [0, -2.1, -0.1], 1.25, 0.95), 0.5);
  f.add(M(cone([0.35, -2.25, 0.72], [1.55, -1.5, 1.12 + 0.1 * brow], 0.34, 0.46)), 0.22); f.add(M(cone([1.55, -1.5, 1.12 + 0.1 * brow], [2.1, -0.1, 1.55], 0.46, 0.2)), 0.3); f.add(M(ell([0.75, 1.1, 0.8], [1.3, -0.9, -0.6])), 0.5); f.add(M(ell([0.85, 0.34, 0.5], EYE, tiltEye())), 0.2);
  S.surface('head', f, { ...at, tris, crease: 0.45, error: 0.02, colour: 1.1, paint });
  const b = field([-1.6, -5.4, -2.4], [1.6, -0.8, 1.4], 0.1); const y = (v) => -1.5 + (v + 1.5) * bl;
  b.add(cone([0, -1.5, -0.02], [0, y(-2.7), 0.02], 1.02 * bw, 0.74 * bw)); b.add(cone([0, y(-2.7), 0.02], [0, y(-3.5), -0.3], 0.74 * bw, 0.48 * bw), 0.25); b.add(cone([0, y(-3.5), -0.3], [0, y(-3.8), -0.95], 0.48 * bw, 0.28 * bw), 0.22); b.add(cone([0, y(-3.8), -0.95], [0, y(-3.7), -1.7], 0.28 * bw, 0.04), 0.14);
  b.sub(rbox([3, 2.2, 0.5], [0, y(-1.4), -0.92], 0.1), 0.12); b.sub(M(ell([0.12, 0.24, 0.1], [0.55 * bw, y(-2.55), 0.34])), 0.08);
  S.surface('bill', b, { ...at, tris: 560, crease: 0.4, ao: 0.3, paint: (p, n, { cav }) => (n[2] < -0.5 && p[1] > y(-3.3) ? { m: 'mouth', s: 0.3 } : { m: 'bill', s: 0.66 - 0.7 * cav + 0.26 * n[2] - 0.3 * ss(y(-3.1), y(-3.9), p[1]) + 0.12 * ss(-2.2, -1.9, p[1]) }) });
  const j = field([-1.4, -4.4, -2.2], [1.4, 0.4, 0.1], 0.1); j.add(cone([0, -0.9, -0.85], [0, y(-3.05), -0.85], 0.82 * bw, 0.3)); j.sub(cone([-2, -1.6, -0.05], [2, y(-2.4), -0.05], 0.55, 0.5), 0.06); j.sub(rbox([3, 4, 0.5], [0, -2, 0.0], 0.05), 0.05);
  S.surface('bill low', j, { place, whole: true, skin: () => [['jaw', 1]], tris: 300, ao: 0.3, paint: (p, n) => (n[2] > 0.5 ? { m: 'mouth', s: 0.55 } : { m: 'bill', s: 0.42 + 0.2 * n[2] }) });
  const t = field([-1.4, -2.6, -1.8], [1.4, 0.2, 0.2], 0.14); t.add(ell([0.8 * bw, 1.0, 0.62], [0, -1.3, -0.8])); S.surface('throat', t, { place, whole: true, ao: 0, tris: 140, skin: () => [['head', 0.5], ['jaw', 0.5]], paint: () => ({ m: 'mouth', s: 0.2 }) });
  for (const s of SIDES) {
    const A = tiltEye(); const q = { place: placeAt((s === 'L' ? place : flipPlace).p(EYE), A.map((a) => (s === 'L' ? place : flipPlace).n(a)), 1), ao: 0, occludes: false, skin: () => [[`eye${s}`, 1]] }; const k = eye.k ?? 1.3; const box = [[-1.6, -0.9, -1.1], [1.6, 0.9, 1.1], 0.07];
    const a = field(...box); a.add(ell([0.98 * k, 0.4 * k, 0.56 * k], [0, 0, 0])); if (eye.pupil) a.add(ell([0.14 * k, 0.16 * k, 0.3 * k], [eye.pupil, -0.46 * k, 0])); S.surface(`rim ${s}`, a, { ...q, tris: 200, paint: () => ({ m: 'ink', s: 0.15 }) });
    const i = field(...box); i.add(ell([0.8 * k, 0.56 * k, 0.4 * k], [0, 0, 0])); S.surface(`iris ${s}`, i, { ...q, tris: 200, colour: 1.6, paint: (p) => eye.paint(p[0] / (0.8 * k), p[2] / (0.4 * k)) });
  }
  return f;
}
/**
 * A feathered wing on both sides: `arm` its spline (left side), `tips` the flight feathers' ends from the hand to the armpit, `rows` of coverts { y, n, len, W,
 * m, col } laid over them (y < 0 on the face, > 0 on the back; `len` the share of the flight feather they cover). flight(i) gives { m, col, W, sharp }.
 */
function wingsOf(S, { arm, armR, armT, tips, rows, flight, jit, armPaint, face: F = [0.12, -1, 0.02], u0 = 0.99, u1 = 0.12, split = [0.42, 0.72], seg = 8 }) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const face = unit([o * F[0], F[1], F[2]]); const A = (u) => X(spline(arm, u)); const N = tips.length;
    const rig = (u) => { const b = ss(0.1, 0, u); const k = ss(split[0], split[1], u); return [['chest', b], [`wing${s}`, (1 - b) * (1 - k)], [`wing2${s}`, (1 - b) * k]]; };
    S.sweep(`wing arm ${s}`, { pts: arm.map(X), seg: 18, sides: 9, up: face, width: (t) => spline1(armR, t), thick: (t) => spline1(armT, t), whole: true, ao: 0.35, bump: (t, a) => 0.06 * Math.abs(Math.sin(t * 40 + a * 2)), paint: (q) => armPaint({ ...q, side: q.side * o }), skin: (p, { t }) => rig(t) });
    const uAt = (v) => mix(u0, u1, v ** 0.9); const tipAt = (v) => { const k = v * (N - 1); const a = Math.floor(k); return lerp3(X(tips[a]), X(tips[Math.min(N - 1, a + 1)]), k - a); };
    for (let i = 0; i < N; i++) {
      const v = i / (N - 1); const u = uAt(v); const root = A(u); const tip = add(tipAt(v), [jit(0.2), 0, jit(0.2)]); const d = unit(sub(tip, root)); const side = cross(face, d); const q = flight(i, v);
      feather(S, `flight ${s}.${i}`, { root: add(root, [0, 0.3 + 0.05 * i, 0]), tip, W: 1.35, bow: add(mul(side, o * -0.5 * (1 - v * 1.4)), [0, 0.45, 0]), face, seg, tone: jit(0.03), sharp: 1.7, skin: () => rig(Math.max(0.14, u)), ...q });
    }
    rows.forEach(({ y, n, len, W, m, col, from = 0, to = 1, off = 0.6, sharp = 2.4 }, row) => { for (let i = 0; i < n; i++) {
      const v = mix(from, to, i / (n - 1)); const u = Math.min(0.95, uAt(v)); const root = A(u); const tip = lerp3(root, tipAt(v), len * (1 + jit(0.05)) * mix(0.72, 1, ss(0, 0.4, v)));
      feather(S, `covert ${s}.${row}.${i}`, { root: add(root, [0, y * off * 0.8, 0]), tip: add(tip, [0, y * off * 0.62, 0]), W, bow: [0, y * off * 0.4, 0], face: mul(face, -y), m, col, seg: 5, sharp, tone: jit(0.04) - 0.05 * (i % 2), skin: () => rig(Math.max(0.12, u)) });
    } });
  }
}
/** One feather: a flat blade with a quill, `root` to `tip`, bowed by `bow`, its face towards `face`. col(t, x, top) is its place on the ramp, or { m, s }. A `sharp` below 2 draws out its tip. */
function feather(S, name, { root, tip, W, bow = [0, 0, 0], face, skin, m = 'quill', col, seg = 7, T = 0.16, sharp = 2.6, tone = 0, ao = 0.5, sides = 6, whole = false }) {
  const mid = add(lerp3(root, tip, 0.5), bow);
  S.sweep(name, {
    pts: [root, add(lerp3(root, tip, 0.25), mul(bow, 0.75)), mid, add(lerp3(root, tip, 0.76), mul(bow, 0.7)), tip], seg, sides, up: face, round: 0.25, caps: false, ease: (u) => 1 - (1 - u) ** 1.25, ao, whole,
    width: (t) => W * (0.34 + 0.66 * ss(0, 0.45, t)) * ((1 - t ** (sharp * 1.6)) ** 0.62 + 0.01), thick: (t) => T * (1.3 - 0.8 * t) * ((1 - t ** 6) + 0.05),
    paint: ({ t, side: x, top }) => { const c = col(t, x, top); const q = typeof c === 'number' ? { m, s: c } : { m, ...c }; return { ...q, s: q.s + tone - 0.2 * Math.abs(x) ** 4 + 0.07 * ss(0.3, 0, Math.abs(x)) - (top < 0 ? 0.03 : 0) }; }, skin,
  });
}
/** Feathers lapping down a body in rows, as { h: 0 at the tucked root .. 1 at the free tip, q: across it }: `n` round it, `f` rows a unit, the axis at `y0`. */
const lap = (n, f, y0 = 0) => (x, y, z) => {
  const a = Math.atan2(x, -(y - y0)) / (Math.PI * 2); const v = z * f + 40; let row = Math.floor(v); let t = v - row; const at = (r) => ((((a * n + (r % 2) * 0.5) % 1) + 1) % 1) - 0.5; let q = at(row);
  if (t < 0.72 * (2 * Math.abs(q)) ** 1.7) { row -= 1; t += 1; q = at(row); }
  return { h: 1 - t / 1.72, q };
};
/** A lightning bolt as a flat-shaded plate: the zigzag `c` of [x, z, half width] in the frame `axes` (x, out, z) at `at`, `k` its size, `h` its ridge. */
function bolt(K, name, { at, axes, c, k = 1, h = 0.4, m = 'bolt', s = 0.8, glow = 0, skin, ao = 0.2 }) {
  const P = (x, y, z) => add(at, add(add(mul(axes[0], x * k), mul(axes[1], y * k)), mul(axes[2], z * k))); const v = []; const T = [];
  for (const d of [1, -1]) for (let i = 0; i < c.length - 1; i++) for (const e of [-1, 1]) {
    const [a, b] = [c[i], c[i + 1]]; const q = [P(a[0], d * h * Math.min(1, a[2] * 2), a[1]), P(b[0], d * h * Math.min(1, b[2] * 2), b[1]), P(b[0] + e * b[2], 0, b[1]), P(a[0] + e * a[2], 0, a[1])];
    let n = unit(cross(sub(q[1], q[0]), sub(q[3], q[0]))); if (dot(n, axes[1]) * d < 0) n = mul(n, -1); const o = v.length; const lit = s + (e < 0 ? 0.12 : -0.14) + 0.06 * d;
    for (const p of q) v.push({ p, n, m, s: lit, glow, skin: skin(p) });
    const f = dot(cross(sub(q[1], q[0]), sub(q[2], q[0])), n) > 0; T.push(...(f ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2]));
  }
  K.push(name, v, T, { ao, occludes: false, whole: true });
}

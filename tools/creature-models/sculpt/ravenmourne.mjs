// Ravenmourne (Dark / Flying, Corvlet grown into a mourner): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a tall raven wrapped in its own cloak of feathers; a deep violet hood, ragged down the back and drawn up behind to a point; in
// it a bone plague mask with a long beak curving down, and round eyes of white and violet light; the wings hang like a cape and end in ragged
// points, black in tiers with violet feathers down their leading edges and across the back; a gold chain round the neck, in front and behind,
// hung with charms: a ring with a gem, a violet crystal, a little gold skull, a cross; dark scaly legs and big claws under the torn hem.
// The art turns the head to the side; the model looks ahead.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, kit, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  black: [[0, '#08080e'], [0.25, '#171622'], [0.5, '#2c2b3e'], [0.72, '#42405c'], [0.9, '#5e5b7e'], [1, '#807ba6']],
  hood: [[0, '#14081a'], [0.25, '#2c1638'], [0.5, '#4a2a5c'], [0.72, '#684084'], [0.9, '#8a5ca8'], [1, '#b088cc']],
  violet: [[0, '#240a28'], [0.3, '#4c1a56'], [0.6, '#763088'], [0.85, '#9c50b4'], [1, '#cc88de']],
  bone: [[0, '#4a3a2c'], [0.3, '#957e60'], [0.6, '#d8c29a'], [0.85, '#f6e4bc'], [1, '#fff6dc']],
  leg: [[0, '#0e0d12'], [0.4, '#302d38'], [0.75, '#524e5c'], [1, '#807a88']],
  claw: [[0, '#2c2832'], [0.5, '#6c6674'], [1, '#aaa4b2']],
  gold: [[0, '#4a1e04'], [0.3, '#a05010'], [0.6, '#e88a1e'], [0.85, '#ffb040'], [1, '#ffdc98']],
  crystal: [[0, '#2c0a50'], [0.4, '#6420ac'], [0.7, '#a04cf0'], [1, '#e8c4ff']],
  iris: [[0, '#4a14a0'], [0.5, '#9444e8'], [1, '#d49cff']],
  mouth: [[0, '#140a10'], [0.5, '#4c2434'], [1, '#905066']],
  ink: [[0, '#050308'], [1, '#262030']],
  white: [[0, '#c0a8e0'], [0.6, '#f0e6fa'], [1, '#ffffff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
/** The chain: a loop round the shoulders, dipping before and behind. a = 0 is straight ahead. */
const loop = (a) => { const c = Math.cos(a); return [Math.sin(a) * 5.9, 0.4 - c * (c > 0 ? 6.4 : 5.9), 23.8 - (c > 0 ? 3.2 : 2.4) * Math.abs(c) ** 2.2]; };
export const J = {
  body: [0, 0.8, 10.6], chest: [0, 0.4, 17.0], neck: [0, 0.2, 23.4], head: [0, 0, 26.4], jaw: [0, -5.0, 27.6], hip: lr([2.9, 0.4, 9.6]), knee: lr([3.3, -1.2, 6.2]), ankle: lr([3.5, 0.4, 3.0]),
  wing: lr([4.4, 0.6, 22.6]), wing2: lr([9.4, 0.4, 19.6]), plume: [[0, 5.4, 34.0], [0, 8.4, 37.2]], c1: loop(-0.52), c2: loop(0.02), c3: loop(0.52), c4: loop(Math.PI), tail: [0, 5.0, 9.4],
};
const EYE = lr([2.45, -6.4, 31.2]);
/** The eyes' frames in the mask: x across to its left, y into the head, z up. */
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit([-o * 0.5, 0.86, 0.05]); const x = across([1, 0, 0], y); return [s, { at: EYE[s], axes: [x, y, cross(x, y)] }]; }));
J.eye = EYE;

const bodyW = skinBy([['body', ell([6.4, 6.0, 5.0], [0, 0.6, 9.6])], ['chest', ell([5.6, 5.2, 5.0], [0, 0.4, 18.2])], ['neck', cone([0, 0.2, 23.8], [0, 0, 26.4], 4.0, 3.6)]], 2.6);
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(1348); const jit = (a) => (R() * 2 - 1) * a;
  const f = body(S, jit); legs(S); hood(S, jit); mask(S); wings(S, jit); back(S, f, jit); chain(S, f);
  return S.finish({ aoGain: 0.6, lift: 0.16, cull: 0.003 });
}

function body(S, jit) {
  // the robe: folds falling from the neck to a torn hem, ragged feathers over the shoulders and round the breast
  const fold = (a, z) => Math.sin(a * 8 + 0.9 * Math.sin(z * 0.45 + a * 2)); const f = field([-10, -10, 1.6], [10, 10.4, 27.6], 0.23); f.add(cone([0, 0.4, 23.6], [0, 0.6, 16.0], 3.9, 5.2)); f.add(cone([0, 0.6, 16.0], [0, 0.8, 9.4], 5.2, 6.0), 1.5);
  f.warp([-10, -10, 4], [10, 10, 21], (x, y, z) => { const a = Math.atan2(x, -y); return 0.42 * fold(a, z) * ss(21, 15, z); });
  for (const [z, r, n, L, W, flare] of [[6.8, 5.5, 14, 4.2, 1.5, 0.1], [22.4, 4.4, 13, 4.2, 1.6, 0.52], [24.6, 4.0, 12, 3.8, 1.5, 0.75]]) for (let i = 0; i < n; i++) {
    const a = ((i + (z > 24 ? 0.5 : 0)) / n) * Math.PI * 2 + jit(0.1); const out = [Math.sin(a), -Math.cos(a), 0]; const d = unit([out[0] * flare, out[1] * flare, -1]); f.add(tuft([out[0] * r * 0.94, 0.5 + out[1] * r * 0.92, z], d, across(out, d), L * (1 + jit(0.28)), W, 2.0), 0.35);
  }
  S.surface('robe', f, { tris: 3800, crease: 0.9, ao: 0.35, error: 0.03, whole: true, skin: bodyW, paint: (p, n, { cav, ridge }) => ({ m: 'black', s: 0.5 - 0.55 * cav + 0.36 * (ridge - 0.3) + 0.14 * n[2] - 0.08 * ss(10, 5, p[2]) + 0.13 * fold(Math.atan2(p[0], -p[1]), p[2]) * ss(21, 16, p[2]) }) });
  return f;
}

function legs(S) {
  const { f, c } = footOf({ top: 7.0, toes: [[-2.6, -3.4], [0, -4.4], [2.6, -3.4]], r: 0.82, shank: 0.86, hind: 2.6, claw: 1.7, bend: 0.7 });
  for (const s of SIDES) { const t = sideOf(s) * 12 * DEG; const place = placeAt([J.ankle[s][0], J.ankle[s][1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); S.surface(`foot ${s}`, f, { tris: 700, place, crease: 0.4, ao: 0.3, whole: true, skin: (p) => { const w = ss(4.8, 3.0, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => ({ m: 'leg', s: 0.62 - 0.6 * cav + 0.22 * n[2] + 0.07 * Math.sin((p[2] > 2 ? p[2] : p[1]) * 7) }) }); S.surface(`claw ${s}`, c, { tris: 260, place, ao: 0.1, whole: true, skin: () => [[`foot${s}`, 1]], paint: (p, n) => ({ m: 'claw', s: 0.5 + 0.3 * n[2] }) }); }
}

function hood(S, jit) {
  const f = field([-10, -9, 20.6], [10, 15.4, 41.4], 0.23);
  f.add(ell([6.7, 6.9, 7.0], [0, 0.9, 31.0])); f.add(ell([5.8, 5.6, 3.8], [0, 0.6, 25.6]), 2.4); f.add(cone([0, 2.4, 34.6], [0, 6.0, 36.6], 4.2, 2.2), 2.2);
  f.sub(ell([4.7, 6.4, 5.6], [0, -7.6, 30.6]), 0.4); f.sub(ell([3.0, 5, 3.4], [0, -8.4, 25.6]), 1.0);
  const w = (p) => { const k = ss(23.4, 26.6, p[2]); const a = ss(4.8, 7.4, p[1]) * ss(31, 34, p[2]); const b = ss(36.4, 39, p[2]) * ss(6, 8, p[1]); return [['neck', 1 - k], ['head', k * (1 - a)], ['plume1', k * a * (1 - b)], ['plume2', k * a * b]]; };
  // ragged feathers off the crown and down the back, laid over each other like shingles
  let no = 0; const put = (p, d0, L, W) => { const q = snap(f, p, -0.3); const out = f.grad(...q, 1); const d = unit(add(mul(unit([d0[0] * 1.15, d0[1], d0[2] - 0.4 * ss(35, 31, p[2])]), 0.8), mul(across([d0[0], d0[1], d0[2] - 0.6], out), 0.45))); feather(S, `hood ${no++}`, { root: q, tip: add(add(q, mul(d, L * 1.45)), [0, 0, p[2] > 34 ? 0.8 : 0]), W: W * 1.1, T: 0.5, bow: mul(out, 0.7), face: across(out, d), m: 'hood', sharp: 0.9, seg: 6, tone: jit(0.05), col: (t) => 0.4 + 0.3 * ss(0.05, 0.9, t), skin: w }); };
  for (const [x, y, z, dx, dy, dz, L, W] of [[0, 6.0, 36.4, 0.06, 0.85, 0.72, 5.0, 2.0], [1.1, 5.2, 36.4, 0.3, 0.95, 0.5, 3.8, 1.7], [-1.1, 5.2, 36.4, -0.3, 0.95, 0.5, 3.6, 1.7], [1.8, 6.2, 34.8, 0.3, 1, 0.42, 4.6, 1.8], [-1.8, 6.2, 34.8, -0.3, 1, 0.42, 4.4, 1.8], [0, 7.2, 33.6, 0, 1, 0.3, 5.0, 1.9], [3.4, 5.6, 33.0, 0.55, 1, 0.2, 4.2, 1.8], [-3.4, 5.6, 33.0, -0.55, 1, 0.2, 4.2, 1.8], [1.6, 7.0, 31.4, 0.2, 1, 0.02, 4.6, 1.8], [-1.6, 7.0, 31.4, -0.2, 1, 0.02, 4.6, 1.8], [4.6, 4.8, 30.6, 0.7, 1, -0.1, 4.0, 1.7], [-4.6, 4.8, 30.6, -0.7, 1, -0.1, 4.0, 1.7], [0, 7.2, 29.4, 0, 0.9, -0.3, 4.4, 1.8], [2.9, 6.2, 28.6, 0.35, 0.9, -0.45, 4.0, 1.7], [-2.9, 6.2, 28.6, -0.35, 0.9, -0.45, 4.0, 1.7], [1.4, 6.0, 26.8, 0.15, 0.7, -0.75, 3.8, 1.6], [-1.4, 6.0, 26.8, -0.15, 0.7, -0.75, 3.8, 1.6], [4.8, 3.8, 27.2, 0.65, 0.7, -0.7, 3.6, 1.6], [-4.8, 3.8, 27.2, -0.65, 0.7, -0.7, 3.6, 1.6], [5.6, 1.0, 26.0, 0.8, 0.2, -0.9, 3.4, 1.5], [-5.6, 1.0, 26.0, -0.8, 0.2, -0.9, 3.4, 1.5]]) put([x, y, z], [dx + jit(0.06), dy, dz + jit(0.06)], L * (1 + jit(0.12)), W);
  S.surface('hood', f, {
    tris: 2200, crease: 1.0, ao: 0.35, error: 0.03, whole: true, skin: w,
    paint: (p, n, { cav, ridge }) => { const inside = p[1] < -1 && n[1] > -0.3 && Math.hypot(p[0] / 4.9, (p[2] - 30) / 6.4) < 1; return inside ? { m: 'ink', s: 0.4 } : { m: 'hood', s: 0.52 - 0.5 * cav + 0.32 * (ridge - 0.25) + 0.16 * n[2] - 0.14 * ss(30, 23, p[2]) }; },
  });
  const g = field([-6.4, -5.4, 23], [6.4, 1, 37.4], 0.26); g.add(ell([5.8, 5.4, 6.2], [0, 0.8, 30.6])); S.surface('dark in the hood', g, { tris: 360, ao: 0, whole: true, keep: (p) => p[1] < -1, skin: headW, paint: () => ({ m: 'ink', s: 0.15 }) });
}

/** The mask: a bone dome drawn out into a long beak, a dark seam round each eye, slits for the breath. */
function mask(S) {
  const f = field([-5, -13.4, 21.4], [5, 0.4, 37.6], 0.17); f.add(ell([3.95, 3.7, 4.3], [0, -3.5, 31.7])); f.add(cone([0, -4.6, 30.6], [0, -7.6, 29.2], 2.9, 2.0), 1.2); f.add(cone([0, -7.6, 29.2], [0, -10.2, 26.6], 2.0, 1.15), 0.6); f.add(cone([0, -10.2, 26.6], [0, -11.4, 23.6], 1.15, 0.12), 0.5);
  for (const s of SIDES) f.add(ell([1.95, 0.3, 1.9], EYES[s].at, EYES[s].axes), 0.4); f.sub(both(cone([1.05, -8.8, 28.7], [0.9, -9.7, 27.8], 0.14, 0.1)), 0.08);
  const under = (y) => mix(27.4, 24.4, ss(-6, -10.6, y)); const lip = { lo: f.lo, hi: f.hi, d: (x, y, z) => (y > -5.4 ? 9 : (z - under(y) + 0.5 * ss(-9.8, -11.4, y) * 9) * 0.7) }; f.sub(lip, 0.15);
  S.surface('mask', f, { tris: 1700, crease: 0.7, ao: 0.35, error: 0.02, whole: true, skin: headW, paint: (p, n, { cav }) => (n[2] < -0.65 && p[1] < -5.6 ? { m: 'mouth', s: 0.3 } : { m: 'bone', s: 0.8 - 0.75 * cav + 0.12 * n[2] - 0.26 * ss(-8.6, -11.8, p[1]) - 0.12 * ss(0.4, 0.05, Math.abs(p[0])) * ss(30.4, 33, p[2]) }) });
  const j = field([-2.6, -11, 23.4], [2.6, -3.4, 29.4], 0.16); j.add(cone([0, -4.8, 27.2], [0, -9.6, 25.2], 1.6, 0.35)); j.sub(cone([0, -4.4, 28.5], [0, -10, 26.2], 1.3, 0.9), 0.1); S.surface('mask low', j, { tris: 260, ao: 0.3, whole: true, skin: () => [['jaw', 1]], paint: (p, n) => (n[2] > 0.5 ? { m: 'mouth', s: 0.5 } : { m: 'bone', s: 0.5 + 0.2 * n[2] }) });
    for (const s of SIDES) {   // round panes of light in a black setting, a violet streak across the glass
    const at = { place: placeAt(EYES[s].at, EYES[s].axes), ao: 0, occludes: false, skin: () => [[`eye${s}`, 1]] }; const box = [[-2.4, -1.4, -2.4], [2.4, 1, 2.4], 0.12];
    const a = field(...box); a.add(ell([2.05, 0.6, 2.0], [0, 0, 0])); S.surface(`rim ${s}`, a, { ...at, tris: 360, paint: () => ({ m: 'ink', s: 0.15 }) });
    const b = field(...box); b.add(ell([1.6, 0.95, 1.56], [0, 0, 0])); S.surface(`pane ${s}`, b, { ...at, tris: 620, colour: 2.4, paint: (p) => { const r = Math.hypot(p[0] / 1.6, p[2] / 1.56); const d = (p[0] - p[2]) * 0.7; return Math.abs(d + 0.05) < 0.2 || Math.abs(d + 0.72) < 0.12 ? { m: 'crystal', s: 0.86, glow: 0.35 } : r > 0.8 ? { m: 'crystal', s: 0.66, glow: 0.3 } : { m: 'white', s: 0.96, glow: 0.35 }; } });
    if (!process.env.LOOK) lashes(S, f, s, EYES[s], 1.6, { r: 0.26 });
  }
}

/** The wings, hanging as a cape: ragged tiers, black, with violet down the leading edge. */
function wings(S, jit) {
  const dark = (t) => 0.4 + 0.3 * ss(0.1, 0.95, t); const vio = (t) => 0.36 + 0.32 * ss(0.05, 0.8, t);
  wingsOf(S, {
    jit, arm: [[3.0, 0.8, 22.0], [5.2, 0.4, 23.8], [7.6, 0.0, 22.8], [9.4, -0.2, 20.0], [10.6, -0.4, 17.0], [11.2, -0.6, 14.4]], armR: [2.1, 2.2, 1.9, 1.6, 1.2, 0.2], armT: [2.0, 2.0, 1.7, 1.4, 0.9, 0.15], split: [0.38, 0.62], face: [-0.4, -1, 0.05], seg: 9,
    armPaint: ({ top, t, a }) => ({ m: 'black', s: 0.52 + 0.12 * top - 0.12 * Math.abs(Math.sin(t * 24 + a * 2)) }),
    tips: [[17.2, -0.8, 5.2], [16.6, 0.0, 3.6], [15.0, 1.0, 2.6], [13.0, 2.0, 2.6], [11.0, 3.0, 3.2], [9.2, 3.9, 4.0], [7.6, 4.6, 5.0], [6.2, 5.0, 6.0]],
    flight: (i) => ({ W: 2.35, sharp: 0.95, tone: i % 2 ? -0.05 : 0.03, m: i < 3 || i === 5 ? 'violet' : 'black', col: i < 3 || i === 5 ? vio : dark }),
    rows: [
      { y: -1, n: 9, len: 0.72, W: 1.9, m: 'violet', col: vio, off: 0.75, short: 1, sharp: 1.0, to: 0.5 }, { y: -1, n: 9, len: 0.5, W: 1.8, m: 'black', col: dark, off: 1.1, short: 1, sharp: 1.0 }, { y: -1, n: 8, len: 0.28, W: 1.7, m: 'black', col: (t) => dark(t) + 0.05, off: 1.4, short: 1.1, sharp: 1.0 },
      { y: 1, n: 10, len: 0.76, W: 1.9, m: 'violet', col: vio, off: 0.75, short: 1, sharp: 1.0 }, { y: 1, n: 10, len: 0.56, W: 1.9, m: 'black', col: dark, off: 1.1, short: 1, sharp: 1.0 }, { y: 1, n: 9, len: 0.36, W: 1.8, m: 'black', col: (t) => dark(t) + 0.04, off: 1.45, short: 1.1, sharp: 1.0 }, { y: 1, n: 8, len: 0.18, W: 1.7, m: 'black', col: (t) => dark(t) + 0.08, off: 1.7, short: 1.2, sharp: 1.0 },
    ],
  });
}

/** Down its back, between the wings: three tiers of long feathers, the lowest violet. */
function back(S, f, jit) {
  for (const [row, [z, n, half, L, W, m]] of [[11.4, 7, 62, 8.4, 1.8, 'black'], [15.6, 6, 56, 8.2, 1.8, 'violet'], [19.4, 6, 52, 7.4, 1.75, 'black'], [23.0, 5, 44, 6.2, 1.7, 'black']].entries()) for (let i = 0; i < n; i++) {
    const a = (180 + mix(-half, half, i / (n - 1)) + (row % 2 ? 6 : 0) + jit(3)) * DEG; const p = snap(f, [Math.sin(a) * 6, 0.6 - Math.cos(a) * 6, z], 0.1); const out = f.grad(...p, 1.4); const d = unit(add(across([0, 0, -1], out), add(mul(out, 0.3 + (row === 0 ? 0.12 : 0)), [Math.sin(a) * 0.1, 0, 0])));
    feather(S, `back ${row}.${i}`, { root: p, tip: add(p, mul(d, L * (1 + jit(0.14)))), W, T: 0.24, bow: mul(out, 0.5), face: across(out, d), m, sharp: 0.95, seg: 6, col: (t) => 0.38 + 0.32 * ss(0.05, 0.9, t), tone: jit(0.05), skin: (q) => (row === 0 ? [['tail1', ss(10.5, 7, q[2])], ['body', 1 - ss(10.5, 7, q[2])]] : bodyW(q)) });
  }
}

/** The chain and what hangs on it: ring and gem, crystal, skull in front; crystal and cross behind. */
function chain(S, f) {

  const bead = (name, p, r, skin, tris = 30, m = 'gold') => { const q = field(add(p, [-r - 0.3, -r - 0.3, -r - 0.3]), add(p, [r + 0.3, r + 0.3, r + 0.3]), r * 0.46); q.add(ell([r, r, r], p)); S.surface(name, q, { tris, ao: 0.1, whole: true, skin, paint: (_, n) => ({ m, s: 0.6 + 0.36 * n[2] }) }); };
  const N = 38; for (let i = 0; i < N; i++) bead(`bead ${i}`, loop((i / N) * Math.PI * 2), i % 2 ? 0.34 : 0.46, bodyW, 20);
  const hang = (j, len) => { const c = J[j]; const on = () => [[j, 1]]; bead(`${j} link`, add(c, [0, 0, -0.35]), 0.3, on); return { c: add(c, [0, 0, -len]), on }; };
  const lump = (name, prims, lo, hi, tris, on, paint) => { const q = field(lo, hi, 0.13); for (const [p, k] of prims) q.add(p, k); S.surface(name, q, { tris, ao: 0.15, whole: true, crease: 0.4, skin: on, paint }); };
  { const { c, on } = hang('c1', 2.2); const ring = Array.from({ length: 19 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [c[0] + 1.3 * Math.sin(a), c[1] - 0.1, c[2] + 1.5 * Math.cos(a)]; }); S.sweep('ring', { pts: ring, seg: 24, sides: 6, up: [0, -1, 0], caps: false, whole: true, ao: 0.1, width: () => 0.36, thick: 0.34, paint: ({ top }) => ({ m: 'gold', s: 0.6 + 0.28 * top }), skin: on }); lump('ring gem', [[ell([0.62, 0.45, 0.85], add(c, [0, -0.1, -0.1])), 0]], add(c, [-1, -1, -1.4]), add(c, [1, 1, 1.2]), 90, on, (p, n) => ({ m: 'crystal', s: 0.6 + 0.4 * n[2], glow: 0.25 })); }
  { const { c, on } = hang('c2', 3.0); const V = [[0, 0, 2.2], [0, 0, -2.8]]; const K = [0, 1, 2, 3, 4, 5].map((i) => [Math.sin((i / 6) * TAU2) * 0.85, Math.cos((i / 6) * TAU2) * 0.7, i % 2 ? 0.7 : 0.4]); crystal(S, 'crystal', c, V, K, on); }
  { const { c, on } = hang('c3', 1.8); skull(S, c, on, lump); }
  // behind
  { const c = add(J.c4, [0, 0.9, -2.8]); const on = () => [['c4', 1]]; bead('c4 link', add(J.c4, [0, 0.4, -0.5]), 0.3, on); crystal(S, 'crystal behind', c, [[0, 0, 1.9], [0, 0, -2.4]], [0, 1, 2, 3, 4, 5].map((i) => [Math.sin((i / 6) * TAU2) * 0.75, Math.cos((i / 6) * TAU2) * 0.6, i % 2 ? 0.6 : 0.3]), on); }
  for (const [x, z] of [[-3.2, 20.6], [3.2, 20.6]]) { const p = snap(f, [x, 6, z], 1.5); lump(`token ${x}`, x < 0 ? [[rbox([0.24, 0.2, 1.1], p, 0.08), 0], [rbox([0.72, 0.2, 0.24], add(p, [0, 0, 0.3]), 0.08), 0]] : [[ell([0.72, 0.4, 0.72], add(p, [0, 0, -0.2])), 0], [rbox([0.24, 0.2, 0.4], add(p, [0, 0, 0.7]), 0.06), 0.1]], add(p, [-1.1, -0.9, -1.6]), add(p, [1.1, 0.9, 1.6]), 110, bodyW, (q, n) => ({ m: 'gold', s: 0.62 + 0.3 * n[2] })); }
}
const TAU2 = Math.PI * 2;
/** A cut stone: a ring of corners `K` between two points `V`, every facet flat and of its own shade. */
function crystal(S, name, c, V, K, on) {
  const v = []; const T = []; const L = unit([-0.5, -0.6, 0.7]);
  for (const [e, tip] of V.entries()) for (let i = 0; i < K.length; i++) { const q = [tip, K[i], K[(i + 1) % K.length]].map((p) => add(c, p)); let n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); const out = sub(lerp3(q[1], q[2], 0.5), c); const flipd = dot(n, out) < 0; if (flipd) n = mul(n, -1); const o = v.length; for (const p of q) v.push({ p, n, m: 'crystal', s: 0.5 + 0.42 * dot(n, L) + (e ? -0.04 : 0.06), glow: 0.22, skin: on() }); T.push(...(flipd ? [o, o + 2, o + 1] : [o, o + 1, o + 2])); }
  kit(S, RAMPS).push(name, v, T, { ao: 0.1, whole: true });
}
function skull(S, c, on, lump) {
  lump('skull', [[ell([1.0, 0.85, 0.95], add(c, [0, 0, 0.2])), 0], [rbox([0.55, 0.5, 0.45], add(c, [0, -0.1, -0.8]), 0.2), 0.3]], add(c, [-1.6, -1.5, -1.8]), add(c, [1.6, 1.4, 1.6]), 200, on, (p, n) => ({ m: 'gold', s: 0.64 + 0.3 * n[2] }));
  for (const x of [-0.42, 0.42]) lump(`skull eye ${x}`, [[ell([0.27, 0.2, 0.3], add(c, [x, -0.78, 0.15])), 0]], add(c, [x - 0.6, -1.3, -0.5]), add(c, [x + 0.6, -0.3, 0.8]), 40, on, () => ({ m: 'ink', s: 0.1 }));
}
/** The shut and the happy eye: dark lash lines lying on the lid, each on its own joint. */
function lashes(S, f, s, E, w, { shut = 0.42, happy = 0.45, r = 0.3, m = 'ink' } = {}) {
  const place = placeAt(E.at, E.axes); const on2 = (x, z) => snap(f, place.p([x, -0.5, z]), 0.05);
  const line = (name, z) => S.sweep(`${name} ${s}`, { pts: [-1, -0.55, 0, 0.55, 1].map((x) => on2(x * w, z(x))), seg: 12, sides: 6, up: mul(E.axes[1], -1), width: (t) => r * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: r * 0.6, ao: 0, occludes: false, paint: () => ({ m, s: 0.2 }), skin: () => [[`${name}${s}`, 1]] });
  line('shut', (x) => -w * shut * (1 - x * x)); line('happy', (x) => w * happy * (1 - x * x) - 0.3 * w);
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
    rows.forEach(({ y, n, len, W, m, col, from = 0, to = 1, off = 0.6, sharp = 2.4, short = 0.72 }, row) => { for (let i = 0; i < n; i++) {
      const v = mix(from, to, i / (n - 1)); const u = Math.min(0.95, uAt(v)); const root = A(u); const tip = lerp3(root, tipAt(v), len * (1 + jit(0.05)) * mix(short, 1, ss(0, 0.4, v)));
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
/** A bird's foot in its own frame, the ground at z = 0, toes towards -Y: { shank, toes: [[x, y], …], r, hind, claw }. Returns the fields of the skin and the claws. */
function footOf({ top = 5, toes = [[-1.9, -3.4], [0, -4.0], [1.9, -3.4]], r = 0.6, shank = 0.7, hind = 1.6, claw = 1, bend = 0.4 }) {
  const f = field([-4, -7, -0.6], [4, 4.5, top + 1.4], 0.14); const c = field([-4.4, -8, -0.5], [4.4, 5, 2], 0.11); const z = r * 0.92;
  f.add(cone([0, 0, top], [0, -0.3, r * 1.6], shank, shank * 0.9)); f.add(ell([r * 1.7, r * 1.7, r * 1.15], [0, -0.7, z * 1.1]), 0.5);
  for (const [x, y] of [...toes, ...(hind ? [[0, hind]] : [])]) {
    const m = [x * 0.62, y * 0.55, z + (y < 0 ? bend : 0)]; f.add(cone([x * 0.15, y < 0 ? -0.6 : 0, z * 1.1], m, r * 0.95, r * 0.86), 0.25); f.add(cone(m, [x, y, z * 0.9], r * 0.88, r * 0.78), 0.12);
    if (claw) { const d = unit([x, y, 0]); const a = add([x, y, z], mul(d, r * 0.3)); const b = add(a, add(mul(d, claw * 0.7), [0, 0, 0.12])); c.add(cone(a, b, r * 0.62, r * 0.42), 0.1); c.add(cone(b, add(b, add(mul(d, claw * 0.55), [0, 0, 0.06 - b[2]])), r * 0.42, 0.05), 0.1); }
  }
  f.warp([-4, -7, 0.4], [4, 4, top], (x, y, q) => 0.045 * Math.sin((q > r * 2 ? q : y) * 7));
  return { f, c };
}
/** A flat lock of down to grow out of a field: `at` on the skin, along `d`, its broad side facing `out`, `L` long and 2 `W` wide at the root. */
function tuft(at, d, out, L, W, k = 1.9) {
  const t = unit(d); const n = across(out, t); const a = cross(t, n); const tip = add(at, mul(t, L));
  return {
    lo: at.map((v, i) => Math.min(v, tip[i]) - W), hi: at.map((v, i) => Math.max(v, tip[i]) + W),
    d: (x, y, z) => { const q = [x - at[0], y - at[1], z - at[2]]; const u = dot(q, t); const r = Math.hypot(dot(q, a), dot(q, n) * k); return (u < 0 ? Math.hypot(r, u) - W : u > L ? Math.hypot(r, u - L) : r - W * (1 - u / L) ** 0.85) * 0.62; },
  };
}

// Magmolith (Fire / Rock, the second of the lava lizards): Embrock grown into a walking lava field. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a long, low, massive monitor of dark warm stone; a heavy wedge of a head carried forward, small burning eyes under a
// brow like a shelf, a broad blunt snout, a long grim mouth over a deep jaw; spikes of rock in rows, from the crown over the shoulders, where
// they stand tallest, down to the hips; lava in a net over neck, breast and shoulders; a belly and a tail underside of dark red; four thick
// legs with clawed, four-toed feet; a great tail, netted with lava to its end, that swings out to its left, climbs and hooks over, molten, dripping.
// The stance is the game's: facing -Y, square on its four feet.
//
// Embrock's stone and Embrock's way of building it (`blocks`, `stony`), on a grown body.
import {
  DEG, across, add, clamp, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, chainW, crackLine, pushMesh, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  stone: [[0, '#0e0b0b'], [0.18, '#231d1b'], [0.36, '#3f3531'], [0.54, '#66594f'], [0.72, '#8f8074'], [0.88, '#b4a394'], [1, '#d4c4b2']],
  maroon: [[0, '#200606'], [0.3, '#54160e'], [0.6, '#8a2c1a'], [1, '#c45a36']],
  vein: [[0, '#6a1002'], [0.4, '#b82804'], [0.7, '#f04e08'], [1, '#ff8a24']],
  lava: [[0, '#7a1404'], [0.3, '#d83c08'], [0.6, '#ff7410'], [0.85, '#ffb03c'], [1, '#ffe6a0']],
  eye: [[0, '#6a1404'], [0.35, '#d84808'], [0.65, '#ff9018'], [0.88, '#ffc850'], [1, '#fff0b0']],
  tooth: [[0, '#5c4634'], [0.6, '#c8ac88'], [1, '#fff0d4']],
  ink: [[0, '#0e0808'], [1, '#3c2a24']],
  mouth: [[0, '#4a0c0c'], [0.5, '#a83424'], [1, '#f08058']],
};
const LIGHT = unit([-0.45, -0.5, 0.75]);

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const PIVOT = [0, 3, 14];
export const J = { chest: [0, 0.4, 16.0], neck: [0, -6.4, 20.4], head: [0, -11.0, 24.0], jaw: [0, -11.6, 23.4] };
const F = lr([7.6, -4.8, 15.6]); const Fk = lr([11.6, -2.6, 9.2]); const Fa = lr([11.4, -6.2, 3.2]);
const B = lr([6.4, 11.0, 12.4]); const Bk = lr([11.4, 8.2, 8.0]); const Ba = lr([10.8, 12.8, 3.2]);
export const LEG = { FL: { hip: F.L, knee: Fk.L, ankle: Fa.L }, FR: { hip: F.R, knee: Fk.R, ankle: Fa.R }, BL: { hip: B.L, knee: Bk.L, ankle: Ba.L }, BR: { hip: B.R, knee: Bk.R, ankle: Ba.R } };
export const TAIL = [[0, 15.0, 12.0], [2.0, 22.0, 8.6], [7.4, 26.4, 7.6], [14.0, 26.4, 10.0], [18.4, 24.2, 16.4], [18.0, 22.8, 23.4], [14.8, 21.8, 29.0], [13.0, 21.0, 33.8], [14.8, 20.0, 37.8], [18.6, 19.0, 38.4], [21.4, 18.4, 35.4]];
const TAIL_R = [7.2, 6.0, 5.1, 4.5, 4.0, 3.5, 3.1, 2.8, 2.5, 2.0, 0.9];
export const TAIL_JOINTS = 8; const REACH = 0.9;
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * REACH));

const HC = [0, -12.4, 26.6];
export const EYES = Object.fromEntries(SIDES.map((s) => { const m = sideOf(s); const y = unit([-m * 0.55, 0.83, -0.1]); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const t = m * 20 * DEG; return [s, { at: [m * 5.75, -18.9, 28.1], axes: [add(mul(x0, Math.cos(t)), mul(z0, Math.sin(t))), y, add(mul(z0, Math.cos(t)), mul(x0, -Math.sin(t)))] }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at };
J.drip = [18.6, 19.0, 36.6];

// ---- skin weights ---------------------------------------------------------------------------------------------------

const tailPts = Array.from({ length: 61 }, (_, i) => spline(TAIL, i / 60));
const tailU = (p) => { let b = 0; let m = 1e9; tailPts.forEach((q, i) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d < m) { m = d; b = i; } }); return b / 60; };
const BONES = [
  ['body', ell([8.6, 8.4, 8.0], [0, 9.0, 12.6])], ['chest', ell([9.8, 8.6, 8.4], [0, -1.6, 15.6])], ['neck', cone([0, -7.2, 21.0], [0, -10.8, 24.0], 7.2, 6.8)],
  ...tailPts.slice(6, 60).filter((_, i) => i % 6 === 0).map((p, i) => ['tail1', cone(p, tailPts[Math.min(60, 12 + i * 6)], spline1(TAIL_R, (6 + i * 6) / 60) * 0.8, spline1(TAIL_R, (12 + i * 6) / 60) * 0.8)]),
  ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, 4.8, 4.4)], [`shin${n}`, cone(l.knee, l.ankle, 4.0, 3.5)], [`foot${n}`, cone(add(l.ankle, [0, 0, -1]), add(l.ankle, [0, -3.4, -1.6]), 3.0, 2.6)]]),
];
const near = skinBy(BONES, 2.4);
const bodyW = (p) => { const w = near(p); const t = w.find(([j]) => j === 'tail1'); return t ? [...w.filter(([j]) => j !== 'tail1'), ...chainW('tail', TAIL_JOINTS, 'body', tailU(p), REACH).map(([j, k]) => [j, k * t[1]])] : w; };
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(66);
  const f = body(S); const h = head(S); spikes(S, R, f, h); face(S); feet(S, R); drips(S);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.003 });
}

// ---- stone ---------------------------------------------------------------------------------------------------------------

const h3 = (i, j, k, n) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7 + n * 53.3) * 43758.5453; return s - Math.floor(s); };
/** Blocks of size c: `gap` to the seam with the next one, `tone` its own number 0..1, `at` its middle. */
function blocks(p, c, seed) {
  const g = p.map((v) => v / c); const f = g.map(Math.floor); let d1 = 9; let d2 = 9; let a = 0; let at = p;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const q = [f[0] + i, f[1] + j, f[2] + k]; const m = [q[0] + 0.15 + 0.7 * h3(...q, seed), q[1] + 0.15 + 0.7 * h3(...q, seed + 1), q[2] + 0.15 + 0.7 * h3(...q, seed + 2)]; const d = Math.hypot(m[0] - g[0], m[1] - g[1], m[2] - g[2]);
    if (d < d1) { d2 = d1; d1 = d; a = h3(...q, seed + 3); at = m; } else if (d < d2) d2 = d;
  }
  return { gap: (d2 - d1) * c * 0.6, tone: a, at: mul(at, c) };
}
/** A skin of blocks: `kind(at)` gives a block its ramp by where its middle lies; `rough(p)` 0..1 how far they stand apart there. */
function stony(S, name, f, { c = 2.9, seed = 1, deep = 0.26, step = 0.5, tone = 0, kind = () => 'stone', rough = () => 1, lit = (n) => n, mine = () => null, ...o }) {
  f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 1) return 0; const k = rough([x, y, z]); if (k <= 0) return 0; const q = blocks([x, y, z], c, seed); return k * (step * (q.tone - 0.5) - deep * ss(0.42, 0, q.gap)); });
  S.surface(name, f, { crease: 0.8, ao: 0.4, colour: 1.4, error: 0.035, ...o, paint: (p, n, i) => { const own = mine(p, n, i); if (own) return own; const q = blocks(p, c, seed); const k = rough(p); return { m: kind(q.at), s: 0.47 + tone + 0.2 * k * (q.tone - 0.5) + 0.32 * dot(lit(n), LIGHT) - 0.36 * k * ss(0.36, 0.06, q.gap) - 0.36 * i.cav + 0.22 * (i.ridge - 0.3) }; } });
}

function body(S) {
  const f = field([-17.6, -17.4, 1.8], [25, 32.6, 42], 0.36);
  f.add(ell([10.2, 9.4, 8.8], [0, -1.6, 15.8])); f.add(ell([9.0, 9.0, 8.0], [0, 9.4, 12.6]), 3.0); f.add(cone([0, -4.6, 19.0], [0, -10.6, 24.0], 8.0, 7.0), 2.4);
  for (let i = 0; i < 20; i++) { const a = i / 20; const b = (i + 1) / 20; f.add(cone(spline(TAIL, a), spline(TAIL, b), spline1(TAIL_R, a), spline1(TAIL_R, b)), 0.6); }
  for (const [n, l] of Object.entries(LEG)) { const hind = n[0] === 'B'; f.add(ell(hind ? [4.8, 6.0, 5.8] : [4.9, 4.8, 5.2], add(l.hip, [Math.sign(l.hip[0]) * 1.6, hind ? -0.6 : 0, -0.6])), 0.6); f.add(cone(l.hip, l.knee, hind ? 5.0 : 4.8, hind ? 4.6 : 4.2), 0.9); f.add(cone(l.knee, add(l.ankle, [0, 0, 0.2]), hind ? 4.2 : 4.0, 3.5), 0.5); }
  const under = (at) => { const [x, y, z] = at; const u = tailU(at); if (y > 15 && u > 0.06) return z < spline(TAIL, u)[2] - 0.35 * spline1(TAIL_R, u) || u > 0.8; return Math.abs(x) < 8 && (z < 11.2 || (y < -9 && z > 16 && z < 22 && Math.abs(x) < 6)); };
  stony(S, 'body', f, { c: 3.7, seed: 23, deep: 0.32, step: 0.62, tris: 8600, skin: bodyW, kind: (at) => (under(at) ? 'maroon' : 'stone'), whole: true });
  const run = (name, pts, w) => crackLine(S, name, f, pts, w * 1.85, (p) => bodyW(p), null, 0.26, 'vein');
  for (const m of [1, -1]) {
    const X = (l) => l.map(([x, y, z]) => [m * x, y, z]); const v = m > 0 ? 0 : 0.6;
    run(`breast ${m}`, X([[0.4, -12.6, 16.4], [3.0, -12.4, 18.6], [6.0, -10.6, 20.8], [8.4, -7.0, 23.0 + v], [9.0, -3.4, 24.0], [6.6, 0, 25.0], [3.0, 1.0, 25.0]]), 0.5);
    run(`breast mid ${m}`, X([[0.4, -12.6, 16.4], [0.2, -12.2, 13.4], [2.4, -11.4, 10.8], [6.0, -9.0, 9.8]]), 0.38); run(`breast b ${m}`, X([[3.0, -12.4, 18.6], [5.6, -11.2, 15.6], [6.6, -10.6, 13.0]]), 0.3); run(`breast c ${m}`, X([[6.0, -10.6, 20.8], [6.6, -10.8, 23.6], [8.0, -8.0, 26.2]]), 0.32);
    run(`shoulder ${m}`, X([[8.4, -7.0, 23.0 + v], [10.6, -4.2, 20.6], [11.0, -0.4, 19.6], [10.4, 2.8, 17.0], [10.0, 3.0, 13.4], [9.6, 3.4, 10.0]]), 0.44); run(`shoulder b ${m}`, X([[9.0, -3.4, 24.0], [10.2, -0.8, 21.8], [11.0, -0.4, 19.6]]), 0.32); run(`shoulder c ${m}`, X([[10.2, -0.8, 21.8], [8.6, 3.4, 21.4], [8.8, 7.0, 18.8], [9.6, 9.8, 17.0]]), 0.34); run(`flank ${m}`, X([[10.4, 2.8, 17.0], [9.4, 6.4, 15.6 - v], [9.8, 8.4, 13.0]]), 0.28); run(`hip ${m}`, X([[8.8, 7.0, 18.8], [7.4, 11.4, 19.0], [7.8, 15.4, 16.0], [6.8, 18.6, 13.4]]), 0.3);
  }
  // the tail's net: three lines along it, rungs between them, thicker towards the end
  const ringAt = (u, a) => { const c = spline(TAIL, u); const t = unit(sub(spline(TAIL, Math.min(1, u + 0.01)), spline(TAIL, Math.max(0, u - 0.01)))); const up = across([0, 0, 1], t); const s2 = cross(up, t); const r = spline1(TAIL_R, u) + 0.3; return add(c, add(mul(up, Math.cos(a * DEG) * r), mul(s2, Math.sin(a * DEG) * r))); };
  for (const [i, a] of [30, 150, 265].entries()) run(`tail along ${a}`, Array.from({ length: 15 }, (_, k) => ringAt(mix(0.1 + 0.06 * i, 0.93, k / 14), a + 17 * Math.sin(k * 2.3 + i))), 0.36);
  for (let i = 0; i < 10; i++) { const u = 0.16 + i * 0.08; const a0 = [30, 150, 265][i % 3]; run(`tail rung ${i}`, Array.from({ length: 4 }, (_, k) => ringAt(u + 0.018 * Math.sin(k * 2.4 + i), a0 + k * 40)), 0.28); }
  return f;
}

/** The line the lips meet along: level in front, dipping under the cheek, up again at the corner. */
const lip = (x, y) => 22.6 + 0.012 * x * x + 0.6 * Math.sin((y + 24) * 0.42) + 1.2 * ss(-14.5, -11, y);
function head(S) {
  const f = field([-10.8, -28, 14.6], [10.8, -1, 36], 0.24);
  f.add(ell([8.4, 7.8, 6.2], HC)); f.add(ell([6.9, 6.8, 4.6], [0, -18.6, 24.8]), 1.8); f.add(rbox([4.9, 3.4, 3.2], [0, -21.8, 24.2], 2.0), 1.2); f.add(ell([8.2, 5.8, 4.8], [0, -12.6, 21.6]), 1.4); f.add(ell([3.0, 6.6, 2.0], [0, -17.4, 29.2]), 1.2);
  for (const s of SIDES) { const E = EYES[s]; const m = sideOf(s); f.add(ell([2.5, 1.5, 1.9], add(E.at, mul(E.axes[1], 1.15)), E.axes), 0.5); f.add(cone([m * 2.6, -20.8, 29.0], [m * 7.3, -15.2, 30.3], 1.4, 1.2), 0.5); f.add(ell([2.4, 3.6, 3.0], [m * 6.6, -11.4, 22.6]), 0.7); f.add(ell([1.5, 1.5, 1.2], [m * 2.6, -23.6, 27.0]), 0.6); f.sub(cone([m * 3.0, -25.6, 27.4], [m * 2.7, -23.4, 26.8], 0.5, 0.35), 0.15); }
  const g = field(f.lo, f.hi, f.h); g.v.set(f.v);
  f.sub({ lo: [-10, -27, 14.8], hi: [10, -10.4, 29], d: (x, y, z) => Math.max((z - lip(x, y)) * 0.95, y + 11.6) }, 0.12); f.sub(ell([5.0, 6.8, 1.9], [0, -16.6, 22.8]), 0.2);
  const rough = (p) => 0.5 + 0.5 * ss(-17, -11, p[1]);
  const roof = (p, n) => (p[2] < lip(p[0], p[1]) + 1.9 && n[2] < -0.05 && p[1] < -10.4 && Math.hypot(p[0] / 5.1, (p[1] + 16.6) / 6.9) < 1.02 ? { m: 'mouth', s: 0.4 } : null);
  stony(S, 'head', f, { c: 3.0, seed: 11, deep: 0.26, step: 0.4, rough, tris: 4600, whole: true, skin: headW, tone: 0.03, mine: roof });
  g.and({ lo: g.lo, hi: g.hi, d: (x, y, z) => Math.max((z - lip(x, y) + 0.14) * 0.95, y + 9.6) }, 0.18); g.sub(ell([5.1, 6.9, 2.1], [0, -16.6, 22.5]), 0.2);
  const bowl = (p) => (p[2] > 20.0 && Math.hypot(p[0] / 5.25, (p[1] + 16.6) / 7.05, (p[2] - 22.5) / 2.25) < 1.05 ? { m: 'mouth', s: 0.5 } : null);
  stony(S, 'jaw', g, { c: 3.2, seed: 47, deep: 0.22, step: 0.34, rough: (p) => 0.5 + 0.5 * ss(-17, -12, p[1]), tris: 1700, whole: true, skin: () => [['jaw', 1]], mine: bowl, kind: (at) => (at[2] < 18.2 && Math.abs(at[0]) < 6 && at[1] > -20 ? 'maroon' : 'stone') });
  const t = field([-3.8, -25, 19], [3.8, -11, 24], 0.22); t.add(cone([0, -13, 21.4], [0, -20.6, 21.5], 2.5, 2.0)); t.and({ lo: t.lo, hi: t.hi, d: (x, y, z) => Math.abs(z - 21.3 - 0.05 * x * x) - 0.55 }, 0.3); S.surface('tongue', t, { tris: 220, whole: true, occludes: false, ao: 0.2, skin: () => [['jaw', 1]], paint: () => ({ m: 'mouth', s: 0.86 }) });
  // teeth like chips of rock, rooted inside both lips
  const at = (a, r) => { const q = a * DEG; return [Math.sin(q) * 4.75 * r, -17.0 - Math.cos(q) * 7.1 * r]; };
  for (const m of [1, -1]) for (const [i, a] of [12, 30, 48, 68].entries()) for (const top of [true, false]) { const [x, y] = at(m * (a + (top ? 0 : 9)), 0.94); const z = lip(x, y) + (top ? 0.35 : -0.45); const L = (i === 1 ? 2.0 : 1.35) * (top ? 1 : 0.85); S.sweep(`tooth ${top}${m}${i}`, { pts: [[x, y, z], [x, y, z + (top ? -L : L)]], seg: 2, sides: 5, up: [0, -1, 0], caps: false, whole: true, ao: 0.1, width: (q) => 0.52 * (1 - q ** 1.4) + 0.02, paint: ({ t: q }) => ({ m: 'tooth', s: 0.55 + 0.4 * q }), skin: () => [[top ? 'head' : 'jaw', 1]] }); }
  return f;
}

/** A spike of rock: a leaning, chipped pyramid with `n` flat sides, dark at its foot. */
function spike(S, name, { at, dir, L, W, n = 5, out = [1, 0, 0], skin }, R) {
  const D = unit(dir); const U = across(out, D); const B = cross(D, U); const spin = R() * 1.2; const ring = (h, r) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + spin; return add(add(at, mul(D, L * h)), add(mul(B, Math.cos(a) * r * (0.85 + 0.3 * R())), mul(U, Math.sin(a) * r * 0.62))); });
  const rings = [ring(-0.15, W), ring(0.4, W * 0.74)]; const tip = add(add(at, mul(D, L)), mul(B, (R() - 0.5) * W * 0.4)); const v = []; const T = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (const [q, s] of [[[rings[0][i], rings[0][j], rings[1][j], rings[1][i]], [-0.3, -0.3, 0, 0]], [[rings[1][i], rings[1][j], tip], [0.02, 0.02, 0.22]]]) { let g = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (dot(g, sub(q[0], add(at, mul(D, L * 0.3)))) < 0) g = mul(g, -1); const o = v.length; const lit = 0.46 + 0.34 * dot(g, LIGHT) + (R() - 0.5) * 0.14; q.forEach((p, k) => v.push({ p, n: g, m: 'stone', s: lit + s[k], ao: 0.4, skin: skin(p) })); for (let k = 1; k + 1 < q.length; k++) T.push(o, o + k, o + k + 1); } }
  pushMesh(S, name, v, T, 0.4);
}
function spikes(S, R, f, h) {
  // [x, y, from z, length, width, lean out, lean back]: on the skull, over the shoulders, down the back
  for (const [i, [x, y, z, L, W, dx, dy]] of [[0, -12.6, 33, 3.6, 1.5, 0, 0.5], [2.6, -11.2, 33, 3.2, 1.35, 0.35, 0.55], [-2.6, -11.2, 33, 3.2, 1.35, -0.35, 0.55], [0, -9.0, 32.6, 5.0, 1.8, 0, 0.6], [5.0, -9.2, 31, 3.4, 1.4, 0.7, 0.5], [-5.0, -9.2, 31, 3.4, 1.4, -0.7, 0.5], [6.8, -7.4, 28, 2.8, 1.3, 1, 0.5], [-6.8, -7.4, 28, 2.8, 1.3, -1, 0.5]].entries()) spike(S, `crown ${i}`, { at: snap(h, [x, y, z], -0.4), dir: [dx, dy, 1], L: L * 0.95, W: W * 1.45, skin: headW }, R);
  for (const [i, [x, y, z, L, W, dx, dy]] of [[0, -4.4, 26, 7.0, 2.4, 0, 0.4], [0, 0.6, 25, 9.4, 3.0, 0, 0.5], [0, 5.6, 22, 8.0, 2.7, 0, 0.6], [0, 10.2, 20.6, 6.0, 2.2, 0, 0.7], [0, 14.2, 18.6, 4.4, 1.8, 0, 0.75], [0, 17.8, 16, 3.2, 1.5, 0, 0.75], [4.2, -2.6, 25, 6.2, 2.2, 0.45, 0.45], [-4.2, -2.6, 25, 6.2, 2.2, -0.45, 0.45], [4.6, 2.8, 23, 6.6, 2.3, 0.5, 0.55], [-4.6, 2.8, 23, 6.6, 2.3, -0.5, 0.55], [4.2, 7.8, 20, 5.0, 1.9, 0.5, 0.6], [-4.2, 7.8, 20, 5.0, 1.9, -0.5, 0.6], [3.2, 12.4, 18, 3.6, 1.6, 0.5, 0.7], [-3.2, 12.4, 18, 3.6, 1.6, -0.5, 0.7], [7.2, 0.4, 22, 3.8, 1.7, 0.9, 0.5], [-7.2, 0.4, 22, 3.8, 1.7, -0.9, 0.5], [1.0, 21.2, 13.8, 2.6, 1.3, 0, 0.7]].entries()) { const at = snap(f, [x, y, z], -0.4); const w = bodyW(at); spike(S, `spike ${i}`, { at, dir: [dx, dy, 1], L, W: W * 1.55, out: [1, 0, 0], skin: () => w }, R); }
}

function face(S) {
  const look = !!process.env.LOOK;
  for (const s of SIDES) {
    const m = sideOf(s); const E = EYES[s]; const place = placeAt(E.at, E.axes);
    const e = field([-2.6, -1.1, -1.9], [2.6, 1.1, 1.9], 0.1); e.add(ell([2.1, 0.7, 1.4], [0, 0, 0])); e.sub({ lo: [-3, -2, -1], hi: [3, 2, 3], d: (x, y, z) => 0.78 + 0.12 * x * m - z }, 0.08);
    S.surface(`eye ${s}`, e, { tris: 360, place, ao: 0, occludes: false, colour: 1.8, error: 0.02, skin: () => [[`eye${s}`, 1]], paint: (p) => { const r = Math.hypot(p[0] / 2.1, p[2] / 1.4); if (r > 0.88 || p[2] > 0.6 + 0.12 * p[0] * m) return { m: 'ink', s: 0.08 }; const ix = p[0] + m * 0.2; if (Math.hypot(ix / 0.32, (p[2] + 0.1) / 0.9) < 1) return { m: 'ink', s: 0.05 }; return { m: 'eye', s: mix(0.92, 0.4, ss(0.15, 0.85, Math.hypot(ix / 1.7, (p[2] + 0.1) / 1.15))), glow: 0.4 }; } });
    if (!look) S.sweep(`shut ${s}`, { pts: [[-2.0, 0.15], [-1.0, -0.35], [0.1, -0.5], [1.0, -0.3], [2.0, 0.2]].map(([x, z]) => add(place.p([x, 0, z]), mul(E.axes[1], -0.72 + 0.12 * x * x))), seg: 8, sides: 6, up: [0, -1, 0], width: (t) => 0.24 * (0.4 + 0.6 * Math.sin(Math.PI * t)), thick: 0.2, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.1 }), skin: () => [[`shut${s}`, 1]] });
  }
}

/** Broad feet, four toes to each, a claw of dark rock on every one. */
function feet(S, R) {
  for (const [n, l] of Object.entries(LEG)) {
    const m = n[1] === 'L' ? 1 : -1; const hind = n[0] === 'B'; const a = l.ankle; const t = m * (hind ? 26 : 14) * DEG; const Q = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    const f = field([-6.4, -8.4, -0.5], [6.4, 5.6, 6], 0.24); f.add(cone([0, 0, 4.0], [0, 0, 1.8], 3.0, 3.5)); f.add(ell([4.1, 4.1, 2.3], [0, -1.2, 1.7]), 0.9);
    for (const i of [-1.5, -0.5, 0.5, 1.5]) f.add(cone([i * 1.7, -3.2 + Math.abs(i) * 0.5, 1.6], [i * 2.2, -5.8 + Math.abs(i) * 0.8, 1.15], 1.3, 0.95), 0.14); f.sub(rbox([9, 9, 3], [0, 0, -3], 0.05), 0.25);
    const w = (p) => { const k = ss(5.0, 2.8, p[2]); return [[`shin${n}`, 1 - k], [`foot${n}`, k]]; };
    stony(S, `foot ${n}`, f, { c: 3.4, seed: 70 + n.charCodeAt(0) + m, deep: 0.14, step: 0.26, tris: 760, place: Q, lit: Q.n, whole: true, tone: 0.03, skin: w });
    for (const i of [-1.5, -0.5, 0.5, 1.5]) spike(S, `claw ${n}${i}`, { at: Q.p([i * 2.2, -6.1 + Math.abs(i) * 0.8, 1.15]), dir: Q.n([i * 0.1, -1, -0.24]), out: [0, 0, 1], L: 2.3, W: 0.82, skin: () => [[`foot${n}`, 1]] }, R);
  }
}

/** Lava running off the end of the hook: three drips, one on its way down. */
function drips(S) {
  for (const [i, [x, y, z, L, r]] of [[16.4, 19.4, 36.6, 4.6, 0.85], [19.4, 18.8, 36.0, 3.4, 0.75], [21.5, 18.4, 34.6, 5.2, 0.9]].entries()) S.sweep(`drip ${i}`, { pts: [[x, y, z + 0.8], [x, y, z - L * 0.4], [x, y, z - L * 0.8], [x, y, z - L]], seg: 8, sides: 6, up: [0, -1, 0], width: (t) => r * spline1([1.25, 0.6, 0.45, 0.8, 0.95, 0.1], t), ao: 0, occludes: false, paint: ({ t }) => ({ m: 'lava', s: mix(0.42, 0.72, t), glow: 0.32 }), skin: () => [['drip', 1]] });
  S.sweep('drop', { pts: [[21.5, 18.4, 27.6], [21.5, 18.4, 26.6], [21.5, 18.4, 25.9]], seg: 4, sides: 6, up: [0, -1, 0], width: (t) => 0.75 * Math.sin(Math.PI * clamp(0.04 + 0.92 * t ** 1.4)), ao: 0, occludes: false, paint: () => ({ m: 'lava', s: 0.6, glow: 0.32 }), skin: () => [['drop', 1]] });
}
J.drop = [21.5, 18.4, 26.6];

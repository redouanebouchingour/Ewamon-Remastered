// Corvlet (Dark / Flying, the raven chick that will be Ravenmourne and Augurvane): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a raven chick whose head is a great black cowl, swept up behind to one long point and a shorter one below it; in its dark
// opening huge white eyes with a violet iris, half under the hood's edge, which comes down in a point over a big violet-grey hooked beak; from
// the beak hangs a gold ring round a dark crescent, on short strings of gold beads; a little black body under a jagged cape of feathers; wings
// held low and out, black above, long violet fingers below; stout violet legs with pale talons; loose violet feathers drifting round it.
// The art turns the head almost to profile; the model looks ahead with both its eyes.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, sideOf, snap, strand } from './lib/kit.mjs';

const RAMPS = {
  black: [[0, '#07070b'], [0.25, '#16151d'], [0.5, '#2a2934'], [0.72, '#3e3b52'], [0.9, '#5a5674'], [1, '#7c769c']],
  face: [[0, '#050409'], [0.5, '#141019'], [1, '#2c2438']],
  violet: [[0, '#220a2a'], [0.3, '#4a1c5e'], [0.6, '#74348e'], [0.85, '#9c56b8'], [1, '#cc90e0']],
  beak: [[0, '#241626'], [0.35, '#523850'], [0.7, '#806080'], [1, '#b89cb8']],
  foot: [[0, '#24122c'], [0.4, '#563058'], [0.75, '#805280'], [1, '#b088b0']],
  claw: [[0, '#7a5c94'], [0.5, '#cbb0e0'], [1, '#f4e8ff']],
  gold: [[0, '#5a2404'], [0.3, '#b4580c'], [0.6, '#f8901a'], [0.85, '#ffb440'], [1, '#ffe0a0']],
  iris: [[0, '#2c0a5c'], [0.45, '#6424b4'], [0.8, '#9c54ec'], [1, '#d0a0ff']],
  mouth: [[0, '#220818'], [0.5, '#7c2c4c'], [1, '#d0708c']],
  ink: [[0, '#060308'], [1, '#2a2030']],
  white: [[0, '#b8a8d0'], [0.6, '#eee6f6'], [1, '#ffffff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const C = [0, 0.2, 25.4]; const R0 = [8.7, 8.5, 6.8];   // the face inside the hood
export const J = {
  body: [0, 0.6, 9.4], head: [0, 0.4, 19.0], jaw: [0, -8.0, 22.4], hip: lr([3.0, 0.2, 9.0]), knee: lr([3.4, -1.2, 5.8]), ankle: lr([3.6, 0.2, 2.6]), wing: lr([4.8, 0.8, 16.0]), wing2: lr([9.6, 2.2, 12.4]),
  tip: [[1.0, 4.0, 34.6], [3.2, 6.2, 37.4]], charm: [0, -12.2, 21.2], tail: [0, 5.2, 9.6], loose: [[-15.6, -3, 26.6], [15.4, -2, 24.6], [18.0, -1, 17.6], [-15.0, 6, 13.6]],
};
/** The front of an ellipsoid (centre C, radii R) at (x, z), pushed out by `k`: the point and the way out. */
const faceAt = (C, R, x, z, k = 0) => { const q = Math.max(0.05, 1 - ((x - C[0]) / R[0]) ** 2 - ((z - C[2]) / R[2]) ** 2); const y = C[1] - R[1] * Math.sqrt(q); const n = unit([(x - C[0]) / R[0] ** 2, (y - C[1]) / R[1] ** 2, (z - C[2]) / R[2] ** 2]); return { p: add([x, y, z], mul(n, k)), n }; };
/** An eye's frame on it: x across, y into the head, z up along the face; `tilt` (degrees) raises the outer corner, `flat` turns it to the front. */
const eyeAt = (C, R, x, z, { tilt = 0, k = -0.1, flat = 0.5 } = {}) => Object.fromEntries(SIDES.map((s) => {
  const o = sideOf(s); const f = faceAt(C, R, o * x, z, k); const y = mul(unit([f.n[0] * (1 - flat * 0.5), f.n[1], f.n[2] * flat]), -1); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const c = Math.cos(o * tilt * DEG); const q = Math.sin(o * tilt * DEG);
  return [s, { at: f.p, axes: [add(mul(x0, c), mul(z0, q)), y, add(mul(z0, c), mul(x0, -q))] }];
}));
export const EYES = eyeAt(C, R0, 4.3, 25.5, { tilt: 8, k: 0.1, flat: 0.4 });
J.eye = { L: EYES.L.at, R: EYES.R.at };

const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(613); const jit = (a) => (R() * 2 - 1) * a;
  body(S, jit); cowl(S); face(S); charm(S); wings(S, jit); feet(S); tail(S, jit); loose(S);
  return S.finish({ aoGain: 0.55, lift: 0.16, cull: 0.003 });
}

function body(S, jit) {
  // a ball of down, and over it the cape: three tiers of jagged feathers
  const f = field([-11, -11, 2.6], [11, 11, 22.6], 0.22); f.add(ell([7.2, 6.7, 6.6], [0, 0.4, 10.8])); f.add(cone([0, 0.2, 15], [0, 0.4, 19.6], 5.0, 4.4), 2.0);
  for (const [z, r, n, L, W, flare] of [[6.4, 5.6, 13, 2.4, 1.6, 0.05], [12.2, 7.0, 13, 3.4, 2.1, 0.25], [15.6, 5.9, 12, 3.8, 1.9, 0.42], [18.6, 5.2, 11, 3.8, 1.8, 0.62]]) for (let i = 0; i < n; i++) {
    const a = ((i + (Math.round(z) % 2) * 0.5) / n) * Math.PI * 2 + jit(0.08); const out = [Math.sin(a), -Math.cos(a), 0]; const d = unit([out[0] * flare, out[1] * flare, -1]); f.add(tuft([out[0] * r * 0.96, 0.4 + out[1] * r * 0.92, z], d, across(out, d), L * (1 + jit(0.15)), W, 2.0), 0.3);
  }
  S.surface('body', f, { tris: 3600, crease: 0.9, ao: 0.35, error: 0.03, whole: true, skin: (p) => { const k = ss(16.6, 19.6, p[2]); return [['body', 1 - 0.7 * k], ['head', 0.7 * k]]; }, paint: (p, n, { cav, ridge }) => ({ m: 'black', s: 0.5 - 0.55 * cav + 0.36 * (ridge - 0.3) + 0.14 * n[2] }) });
}

function cowl(S) {
  const f = field([-12, -11.6, 16.6], [12, 14, 41], 0.24);
  f.add(ell([9.8, 9.6, 8.6], [0, 0.4, 27.2])); f.add(ell([8.0, 8.0, 4.6], [0, 0.6, 22.4]), 2.4);
  f.add(cone([0.2, 1.6, 31.4], [1.2, 5.0, 33.2], 4.8, 3.0), 2.8);   // drawn up behind, to where the crest grows
  // the opening: a lobe for each eye under a slanted edge, the point of the hood between them, and room for the beak
  for (const s of SIDES) { const o = sideOf(s); const t = o * 20 * DEG; f.sub(ell([4.9, 5.2, 3.9], [o * 4.3, -9.4, 25.1], [[Math.cos(t), 0, Math.sin(t)], [0, 1, 0], [-Math.sin(t), 0, Math.cos(t)]]), 0.35); } f.sub(ell([3.4, 5, 2.9], [0, -9.6, 21.8]), 0.8);
  // long faint folds running back over it
  const fold = (x, y, z) => Math.sin(x * (1.15 - 0.012 * (z - 20)) + 0.5 * Math.sin(y * 0.35 + z * 0.2)) * ss(24, 28, z); f.warp([-12, -10, 23], [12, 14, 38], (x, y, z) => 0.11 * fold(x, y, z));
  S.surface('cowl', f, {
    tris: 3400, crease: 1.2, ao: 0.35, error: 0.03, whole: true, colour: 1.0, skin: headW,
    paint: (p, n, { cav, ridge }) => ({ m: 'black', s: 0.52 - 0.5 * cav + 0.3 * (ridge - 0.25) + 0.16 * n[2] + 0.05 * fold(...p) - 0.12 * ss(24, 18, p[2]) }),
  });
  // the crest: three pointed feathers swept up and back, over to its left, on a few short ones that carry them out of the hood
  const lift = (t) => { const a = ss(0.12, 0.4, t); const b = ss(0.45, 0.8, t); return [['head', 1 - a], ['tip1', a * (1 - b)], ['tip2', a * b]]; };
  for (const [i, [pts, W, tone]] of [[[[0.0, 2.6, 32.0], [1.0, 4.2, 35.6], [3.0, 6.0, 38.6], [7.0, 7.4, 41.6]], 2.5, 0], [[[2.0, 3.4, 31.0], [4.4, 5.6, 34.0], [7.4, 7.6, 35.8], [12.0, 8.8, 36.8]], 2.3, 0.03], [[[-1.4, 4.2, 31.8], [-1.2, 6.6, 35.4], [0.0, 8.8, 37.6], [2.8, 10.8, 39.6]], 2.1, -0.04], [[[-1.6, 1.4, 33.0], [-1.6, 3.2, 35.6], [-0.6, 5.0, 37.0], [1.4, 6.2, 38.0]], 1.7, 0.05], [[[3.4, 1.8, 31.8], [5.6, 3.0, 33.8], [7.4, 4.2, 34.6], [9.8, 5.0, 34.6]], 1.6, 0.05]].entries()) S.sweep(`crest ${i}`, {
    pts, seg: 12, sides: 8, up: [0.1, -0.85, 0.5], round: 0.3, caps: false, ao: 0.3, whole: true, width: (t) => W * (0.8 + 0.2 * ss(0, 0.25, t)) * ((1 - t ** 1.5) + 0.006), thick: (t) => 0.95 * (1 - t ** 1.3) + 0.03,
    paint: ({ t, side: x, top }) => ({ m: 'black', s: 0.5 + 0.1 * top + 0.14 * ss(0.2, 0.9, t) + tone - 0.14 * ss(0.14, 0, Math.abs(x)) - 0.12 * Math.abs(x) ** 4 }), skin: (p, { t }) => lift(t),
  });
  // soft feathers lying on the hood, running back from the brow and round the sides
  for (const o of [1, -1]) for (const [i, [a, b, c, W]] of [[[1.6, -7.6, 32.4], [2.4, -4.0, 35.0], [3.0, 0.6, 35.8], 1.3], [[4.4, -6.4, 31.6], [5.8, -2.6, 33.0], [6.4, 1.8, 32.8], 1.4], [[7.4, -4.4, 29.4], [8.9, -0.8, 30.0], [8.8, 3.6, 29.2], 1.4], [[8.9, -3.0, 25.8], [9.6, 0.4, 25.8], [8.8, 4.6, 24.8], 1.3], [[2.6, 8.4, 30.6], [3.0, 9.6, 27.0], [2.8, 9.0, 23.4], 1.5], [[6.2, 6.4, 30.4], [7.0, 7.0, 27.0], [6.4, 6.8, 23.6], 1.5], [[0.4, 9.2, 28.6], [0.5, 9.8, 25.4], [0.4, 8.8, 22.0], 1.5]].entries()) {
    const P = [a, lerp3(a, b, 0.5), b, lerp3(b, c, 0.5), c].map(([x, y, z], k) => snap(f, [o * x, y, z], k === 0 ? -0.05 : 0.1)); strand(S, `hood feather ${o}.${i}`, { pts: P, out: (t, q) => f.grad(...q, 1), W, seg: 6, m: 'black', base: 0.5, tipS: 0.66, flank: 0.1, thick: 0.16, tone: jitter(i, o), full: 0.45, ao: 0.2, soft: 0.5, skin: headW });
  }
}
const jitter = (i, o) => 0.03 * Math.sin(i * 7.1 + o * 2.3);

function face(S) {
  const f = field([-9.6, -10.4, 17.6], [9.6, 1, 33], 0.2); f.add(ell(R0, C)); for (const s of SIDES) f.add(ell([3.1, 0.9, 3.1], add(EYES[s].at, mul(EYES[s].axes[1], 0.68)), EYES[s].axes), 0.8);
  S.surface('face', f, { tris: 900, crease: 1.2, ao: 0.3, whole: true, keep: (p) => p[1] < -2, skin: headW, paint: (p, n, { cav }) => ({ m: 'face', s: 0.62 - 0.5 * cav + 0.2 * n[2] }) });
  for (const s of SIDES) { fierceEye(S, s, EYES[s], [3.15, 3.05], { cut: 0.72, slope: 0.2, look: [-0.3, 0.1], r: 0.7, pupil: 0.42, glow: 0.2, whiteS: 0.94 }); if (!process.env.LOOK) lashes(S, f, s, EYES[s], 2.5, { r: 0.32, m: 'white' }); }
  // the beak: long, heavy, hooked
  const b = field([-3.2, -15, 18.6], [3.2, -5.4, 26.4], 0.14); b.add(cone([0, -7.4, 23.4], [0, -9.8, 23.2], 2.25, 1.6)); b.add(cone([0, -9.8, 23.2], [0, -11.7, 22.3], 1.6, 0.95), 0.5); b.add(cone([0, -11.7, 22.3], [0, -12.5, 20.9], 0.95, 0.14), 0.35);
  b.sub(rbox([4, 5, 1.2], [0, -7.6, 21.1], 0.1), 0.2); b.sub(both(ell([0.18, 0.45, 0.16], [1.15, -9.9, 23.9])), 0.12);
  S.surface('beak', b, { tris: 620, crease: 0.6, ao: 0.25, whole: true, skin: headW, paint: (p, n, { cav }) => (n[2] < -0.6 && p[1] > -11.3 ? { m: 'mouth', s: 0.3 } : { m: 'beak', s: 0.62 - 0.6 * cav + 0.34 * n[2] - 0.16 * ss(-11, -12.6, p[1]) }) });
  const l = field([-2.8, -13, 18.6], [2.8, -5.4, 23.6], 0.14); l.add(cone([0, -7.4, 21.8], [0, -10.7, 21.5], 1.85, 0.6)); l.sub(rbox([4, 6, 1.2], [0, -9, 23.35], 0.1), 0.12);
  S.surface('beak low', l, { tris: 300, ao: 0.25, whole: true, skin: () => [['jaw', 1]], paint: (p, n) => (n[2] > 0.6 ? { m: 'mouth', s: 0.6 } : { m: 'beak', s: 0.4 + 0.24 * n[2] }) });
  const t = field([-2.2, -10.6, 19.6], [2.2, -5.6, 24], 0.16); t.add(ell([1.7, 1.9, 1.05], [0, -7.9, 22.0])); S.surface('throat', t, { tris: 140, ao: 0, whole: true, skin: () => [['head', 0.5], ['jaw', 0.5]], paint: () => ({ m: 'mouth', s: 0.2 }) });
}

/** What it stole: a gold ring round a dark crescent, held in the beak by strings of beads. */
function charm(S) {
  const skin = () => [['charm', 1]]; const c = [0, -12.5, 16.7]; const ring = Array.from({ length: 23 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [c[0] + 2.0 * Math.sin(a), c[1], c[2] + 2.0 * Math.cos(a)]; });
  S.sweep('ring', { pts: ring, seg: 34, sides: 8, up: [0, -1, 0], caps: false, whole: true, ao: 0.2, width: (t) => 0.72 + 0.16 * Math.sin((t * 23) / 20 * Math.PI * 2 + 2.4), thick: 0.62, paint: ({ top, side: x }) => ({ m: 'gold', s: 0.6 + 0.26 * top + 0.12 * x }), skin });
  const d = field([-2, -13.2, 14.7], [2, -11.8, 18.7], 0.14); d.add(ell([1.75, 0.3, 1.75], c)); S.surface('dark of it', d, { tris: 160, ao: 0, whole: true, skin, paint: () => ({ m: 'ink', s: 0.3 }) });
  const bead = (p, r, sk = skin) => { const q = field(add(p, [-r - 0.3, -r - 0.3, -r - 0.3]), add(p, [r + 0.3, r + 0.3, r + 0.3]), r * 0.42); q.add(ell([r, r, r], p)); S.surface(`bead ${p[0].toFixed(1)} ${p[2].toFixed(1)}`, q, { tris: 44, ao: 0.1, whole: true, skin: sk, paint: (_, n) => ({ m: 'gold', s: 0.62 + 0.34 * n[2] }) }); };
  bead([0, -12.5, 19.4], 0.62); bead([0, -12.5, 20.5], 0.5);
  for (const o of [1, -1]) for (let i = 0; i < 6; i++) { const t = i / 5; bead([o * (0.8 + 2.0 * Math.sin(t * 1.5)), mix(-12.3, -11.4, t), 20.8 - (o > 0 ? 4.6 : 3.4) * t ** 1.2], i === 5 ? 0.62 : 0.42); }
}

/** Which way feather i of a fan faces: across it and across the line from its neighbours' tips, turned to the side `want` lies on. */
function fanFace(F, i, want) { const a = F[Math.max(0, i - 1)]; const b = F[Math.min(F.length - 1, i + 1)]; const n = unit(cross(sub(b[1], a[1]), sub(F[i][1], F[i][0]))); return dot(n, want) < 0 ? mul(n, -1) : n; }
/** Low wings: black coverts over long violet fingers, swept out and back. */
function wings(S, jit) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; const w = (p) => { const a = ss(4.2, 6.8, Math.abs(p[0])); const b = ss(8.4, 11.4, Math.abs(p[0])); return [['body', 1 - a], [`wing${s}`, a * (1 - b)], [`wing2${s}`, a * b]]; };
    const face = unit([o * 0.55, -0.5, 0.67]);
    const F = [[[9.6, 1.8, 13.4], [16.4, 4.6, 11.8], 2.2], [[9.8, 2.0, 12.6], [16.6, 6.0, 9.0], 2.4], [[9.0, 2.2, 12.0], [15.2, 7.0, 6.4], 2.4], [[7.8, 2.4, 11.6], [13.0, 7.4, 4.8], 2.3], [[6.6, 2.4, 11.4], [10.4, 7.4, 4.4], 2.2]].map(([a, b, W]) => [X(a), X(b), W]);
    for (const [i, [root, tip, W]] of F.entries()) feather(S, `finger ${s}.${i}`, { root, tip: add(tip, [jit(0.2), 0.12 * i, jit(0.2)]), W, T: 0.42, bow: mul(fanFace(F, i, face), 0.7), face: fanFace(F, i, face), m: 'violet', sharp: 1.3, seg: 7, tone: jit(0.03) - 0.05 * (i % 2), col: (t, x) => 0.44 + 0.24 * ss(0.1, 0.7, t) + (x > 0.3 ? 0.1 : 0), skin: () => [[`wing2${s}`, 1]] });
    const f = field(o > 0 ? [2, -3, 6.6] : [-15.4, -3, 6.6], o > 0 ? [15.4, 7, 19.6] : [-2, 7, 19.6], 0.2); f.add(cone(X([4.8, 0.6, 16.0]), X([9.6, 2.2, 13.4]), 2.5, 1.9)); f.add(cone(X([9.6, 2.2, 13.4]), X([11.8, 3.0, 12.2]), 1.9, 1.1), 0.8); { const Z = face; const A = across([o * 0.8, 0.2, -0.5], Z); f.add(ell([4.6, 3.1, 1.05], X([8.2, 2.0, 12.6]), [A, cross(Z, A), Z]), 1.0); }
    for (const [p, q, L] of [[[11.8, 3.0, 12.4], [0.9, 0.25, -0.12], 2.8], [[11.2, 2.8, 11.6], [0.8, 0.3, -0.5], 3.0], [[9.8, 2.6, 11.6], [0.6, 0.3, -0.75], 3.0], [[8.2, 2.4, 11.8], [0.45, 0.3, -0.9], 3.0], [[6.6, 2.2, 12.4], [0.35, 0.3, -1], 2.8], [[7.4, 0.8, 14.0], [0.6, 0, -0.8], 2.6], [[9.4, 1.4, 13.0], [0.7, 0, -0.7], 2.6], [[5.6, 0.2, 14.8], [0.5, -0.1, -0.9], 2.6]]) f.add(tuft(X(p), X(q), face, L * 1.05, 1.9, 2.4), 0.3);
    S.surface(`wing ${s}`, f, { tris: 1300, crease: 0.9, ao: 0.35, error: 0.03, whole: true, skin: w, paint: (p, n, { cav, ridge }) => ({ m: 'black', s: 0.52 - 0.5 * cav + 0.34 * (ridge - 0.3) + 0.16 * n[2] }) });
  }
}

function feet(S) {
  const { f, c } = footOf({ top: 6.6, toes: [[-2.5, -3.2], [0, -4.1], [2.5, -3.2]], r: 0.98, shank: 1.0, hind: 2.2, claw: 1.1, bend: 0.6 });
  for (const s of SIDES) { const t = sideOf(s) * 12 * DEG; const place = placeAt([J.ankle[s][0], J.ankle[s][1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); S.surface(`foot ${s}`, f, { tris: 660, place, crease: 0.5, ao: 0.3, whole: true, skin: (p) => { const w = ss(4.6, 2.8, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => ({ m: 'foot', s: 0.6 - 0.6 * cav + 0.22 * n[2] }) }); S.surface(`claw ${s}`, c, { tris: 240, place, ao: 0.1, whole: true, skin: () => [[`foot${s}`, 1]], paint: (p, n) => ({ m: 'claw', s: 0.6 + 0.3 * n[2] }) }); }
}

function tail(S, jit) { for (let i = 0; i < 6; i++) { const v = (i / 5) * 2 - 1; const d = unit([v * 0.5, 0.9, -0.55]); const r = [v * 1.8, 4.6, 9.8 - 0.4 * Math.abs(v)]; feather(S, `tail ${i}`, { root: r, tip: add(r, mul(d, 6.4 - Math.abs(v))), W: 1.5, T: 0.3, bow: [0, 0.2, 0.5], face: across([v * 0.3, 0.5, 1], d), m: 'black', sharp: 1.3, seg: 6, tone: jit(0.03), col: (t) => (t > 0.62 ? { m: 'violet', s: 0.5 } : 0.42 + 0.2 * t), skin: () => [['tail1', 1]] }); } }

/** The loose feathers in the air round it, each curled its own way. */
function loose(S) { J.loose.forEach((p, i) => { const k = i % 2 ? -1 : 1; const L = [2.9, 3.2, 2.5, 2.7][i]; feather(S, `loose ${i}`, { root: add(p, [-0.5 * k * L * 0.6, 0, -L]), tip: add(p, [0.6 * k * L * 0.6, 0, L]), W: 1.0, T: 0.22, bow: [-0.75 * k, -0.2, 0], face: unit([0.3 * k, -1, 0.1]), m: 'violet', sharp: 1.5, seg: 8, col: (t, x) => 0.5 + 0.2 * t - (Math.abs(x) < 0.12 ? 0.16 : 0), skin: () => [[`loose${i + 1}`, 1]] }); }); }
/**
 * An angry eye in layers, all of them cut off by the same slanted lid: a dark rim, the white, an iris with its pupil, one glint. `E` is its frame (x across, z up), w and h its
 * half sizes, `cut` where the lid lies (share of h), `slope` how much it falls towards the beak, `look` [x, z] where the iris sits.
 */
function fierceEye(S, s, E, [w, h], { cut = 0.35, slope = 0, look = [0, 0], r = 0.62, pupil = 0.42, white = 'white', iris = 'iris', glow = 0.1, depth = 1, tris = 1, whiteS = 0.92 } = {}) {
  const o = sideOf(s); const at = { place: placeAt(E.at, E.axes), ao: 0, occludes: false, skin: () => [[`eye${s}`, 1]] }; const box = [[-w - 0.5, -2.4, -h - 0.5], [w + 0.5, 1.4, h + 0.5], 0.1]; const D = depth; const m = Math.min(w, h) * r; const c = [o * look[0], look[1]];
  const a = Math.atan(slope) * o; const lid = (k) => rbox([4 * w, 4, 1.5], [-Math.sin(a) * 1.5, 0, h * cut + k + Math.cos(a) * 1.5], 0.02, [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]]);
  const put = (name, prims, k, n, paint) => { const f = field(...box); f.add(prims); f.sub(lid(k)); S.surface(`${name} ${s}`, f, { ...at, tris: Math.round(n * tris), paint }); };
  put('rim', [ell([w, 0.7 * D, h], [0, 0, 0])], 0, 360, () => ({ m: 'ink', s: 0.15 }));
  put('white', [ell([w * 0.85, 1.0 * D, h * 0.85], [0, 0, 0])], -0.16 * h, 320, (p) => ({ m: white, s: whiteS - 0.2 * ss(0.1, 0.4, p[2] / h), glow: glow * 0.5 }));
  put('iris', [ell([m, 1.0 * D, m], [c[0], -0.2 * D, c[1]])], -0.16 * h, 300, (p) => ({ m: iris, s: 0.5 + 0.45 * ss(0.4, -0.8, (p[2] - c[1]) / m) - 0.2 * ss(0.7, 1, Math.hypot(p[0] - c[0], p[2] - c[1]) / m), glow }));
  put('pupil', [ell([m * pupil, 0.5 * D, m * pupil * 1.25], [c[0], -0.86 * D, c[1]])], -0.16 * h, 130, () => ({ m: 'ink', s: 0.05 }));
  put('glint', [ell([m * 0.26, 0.4 * D, m * 0.3], [c[0] - m * 0.42, -1.0 * D, c[1] + m * 0.3])], -0.06 * h, 70, () => ({ m: 'white', s: 1, glow: 0.3 }));
}
/** The shut and the happy eye: dark lash lines lying on the lid, each on its own joint. */
function lashes(S, f, s, E, w, { shut = 0.42, happy = 0.45, r = 0.3, m = 'ink' } = {}) {
  const place = placeAt(E.at, E.axes); const on2 = (x, z) => snap(f, place.p([x, -0.5, z]), 0.05);
  const line = (name, z) => S.sweep(`${name} ${s}`, { pts: [-1, -0.55, 0, 0.55, 1].map((x) => on2(x * w, z(x))), seg: 12, sides: 6, up: mul(E.axes[1], -1), width: (t) => r * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: r * 0.6, ao: 0, occludes: false, paint: () => ({ m, s: 0.2 }), skin: () => [[`${name}${s}`, 1]] });
  line('shut', (x) => -w * shut * (1 - x * x)); line('happy', (x) => w * happy * (1 - x * x) - 0.3 * w);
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
/** One feather: a flat blade with a quill, `root` to `tip`, bowed by `bow`, its face towards `face`. col(t, x, top) is its place on the ramp, or { m, s }. A `sharp` below 2 draws out its tip. */
function feather(S, name, { root, tip, W, bow = [0, 0, 0], face, skin, m = 'quill', col, seg = 7, T = 0.16, sharp = 2.6, tone = 0, ao = 0.5, sides = 6, whole = false }) {
  const mid = add(lerp3(root, tip, 0.5), bow);
  S.sweep(name, {
    pts: [root, add(lerp3(root, tip, 0.25), mul(bow, 0.75)), mid, add(lerp3(root, tip, 0.76), mul(bow, 0.7)), tip], seg, sides, up: face, round: 0.25, caps: false, ease: (u) => 1 - (1 - u) ** 1.25, ao, whole,
    width: (t) => W * (0.34 + 0.66 * ss(0, 0.45, t)) * ((1 - t ** (sharp * 1.6)) ** 0.62 + 0.01), thick: (t) => T * (1.3 - 0.8 * t) * ((1 - t ** 6) + 0.05),
    paint: ({ t, side: x, top }) => { const c = col(t, x, top); const q = typeof c === 'number' ? { m, s: c } : { m, ...c }; return { ...q, s: q.s + tone - 0.2 * Math.abs(x) ** 4 + 0.07 * ss(0.3, 0, Math.abs(x)) - (top < 0 ? 0.03 : 0) }; }, skin,
  });
}
/** A flat lock of down to grow out of a field: `at` on the skin, along `d`, its broad side facing `out`, `L` long and 2 `W` wide at the root. */
function tuft(at, d, out, L, W, k = 1.9) {
  const t = unit(d); const n = across(out, t); const a = cross(t, n); const tip = add(at, mul(t, L));
  return {
    lo: at.map((v, i) => Math.min(v, tip[i]) - W), hi: at.map((v, i) => Math.max(v, tip[i]) + W),
    d: (x, y, z) => { const q = [x - at[0], y - at[1], z - at[2]]; const u = dot(q, t); const r = Math.hypot(dot(q, a), dot(q, n) * k); return (u < 0 ? Math.hypot(r, u) - W : u > L ? Math.hypot(r, u - L) : r - W * (1 - u / L) ** 0.85) * 0.62; },
  };
}

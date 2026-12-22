// Stormchick (Electric, the chick that will be Thundrix): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: one round ball of static, head and body in one: smooth yellow down in front, breaking into spikes all round that stand out from
// it, the lower third orange; two huge round white eyes with a pin-prick of a pupil, scared out of its wits; a stub of an orange beak hanging
// open over a red tongue; an orange bolt of lightning on its brow; two yellow lightning bolts for a tail, up and out to its left; stubby wings
// with rounded fingers on the flanks; orange three-toed feet; pale-blue sparks crackling round it.
// The art has it tumbling through the air with its feet out; the model stands on them.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, mix, mul, placeAt, rbox, rng, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, decal, kit, sideOf, snap, strand } from './lib/kit.mjs';

const RAMPS = {
  down: [[0, '#e8700a'], [0.25, '#fb8814'], [0.5, '#ff9f1e'], [0.7, '#ffb026'], [0.85, '#ffbe34'], [1, '#ffd660']],
  bolt: [[0, '#9a4204'], [0.35, '#f07c0c'], [0.7, '#ffae20'], [1, '#ffd468']],
  mark: [[0, '#a84a08'], [1, '#e87a12']],
  spark: [[0, '#4a86e8'], [0.5, '#8cc4ff'], [1, '#e8f8ff']],
  beak: [[0, '#8a2c08'], [0.4, '#d8601a'], [0.75, '#ff8c34'], [1, '#ffb870']],
  foot: [[0, '#6a2408'], [0.4, '#b85420'], [0.75, '#ec8038'], [1, '#ffaa6a']],
  mouth: [[0, '#2c0608'], [0.4, '#7c1a1c'], [0.7, '#d8463c'], [1, '#ff8878']],
  ink: [[0, '#0c0604'], [1, '#4a2a18']],
  white: [[0, '#9fb0dc'], [0.5, '#dfe6fa'], [1, '#ffffff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const C = [0, 0, 18.2]; const R0 = [13.4, 12.4, 12.8];
export const J = {
  body: [0, 0, 15.6], hip: lr([4.6, -0.8, 8.6]), knee: lr([5.0, -1.9, 5.2]), ankle: lr([5.0, -0.8, 2.4]), wing: lr([11.4, 1.4, 15.6]), wing2: lr([14.4, 3.4, 12.6]),
  tail: [[6.6, 9.8, 15.4], [12.4, 13.2, 19.8], [12.0, 13.4, 13.0]], jaw: [0, -11.2, 16.6], spark: [[-13, -6, 30], [14, -4, 31], [-16.5, -4, 11], [17, -5, 9], [0, 14, 33]],
};
/** The front of an ellipsoid (centre C, radii R) at (x, z), pushed out by `k`: the point and the way out. */
const faceAt = (C, R, x, z, k = 0) => { const q = Math.max(0.05, 1 - ((x - C[0]) / R[0]) ** 2 - ((z - C[2]) / R[2]) ** 2); const y = C[1] - R[1] * Math.sqrt(q); const n = unit([(x - C[0]) / R[0] ** 2, (y - C[1]) / R[1] ** 2, (z - C[2]) / R[2] ** 2]); return { p: add([x, y, z], mul(n, k)), n }; };
/** An eye's frame on it: x across, y into the head, z up along the face; `tilt` (degrees) raises the outer corner, `flat` turns it to the front. */
const eyeAt = (C, R, x, z, { tilt = 0, k = -0.1, flat = 0.5 } = {}) => Object.fromEntries(SIDES.map((s) => {
  const o = sideOf(s); const f = faceAt(C, R, o * x, z, k); const y = mul(unit([f.n[0] * (1 - flat * 0.5), f.n[1], f.n[2] * flat]), -1); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const c = Math.cos(o * tilt * DEG); const q = Math.sin(o * tilt * DEG);
  return [s, { at: f.p, axes: [add(mul(x0, c), mul(z0, q)), y, add(mul(z0, c), mul(x0, -q))] }];
}));
export const EYES = eyeAt(C, R0, 5.2, 21.2, { k: 0.35, flat: 0.35 });
J.eye = { L: EYES.L.at, R: EYES.R.at };

const BEAK = placeAt([0, -0.5, -1.7], [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
const on = (j) => () => [[j, 1]];
/** 0 on the smooth face, 1 where the spikes stand: by the angle away from straight ahead. */
const wild = (n) => ss(0.80, 0.42, dot(n, unit([0, -1, 0.02])));

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS);
  const f = ball(S); face(S, f); wings(S); feet(S); lightning(S, K);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

function ball(S) {
  const f = field([-15.4, -14.6, 3.4], [15.4, 14.6, 33], 0.27); const R = rng(77); const j = (a) => (R() * 2 - 1) * a;
  f.add(ell(R0, C)); for (const s of SIDES) f.add(ell([3.6, 0.7, 3.7], EYES[s].at, EYES[s].axes), 0.6);
  const belly = (p) => { const a = Math.atan2(p[0], -p[1]); return ss(3.0, -3.4, p[2] - 10.4 - 0.8 * Math.sin(a * 7) - 0.5 * Math.sin(a * 13 + 1)); }; const tone = (p, z) => 0.82 - 0.5 * belly(p) + 0.05 * z;
  S.surface('ball', f, { tris: 2400, crease: 1.6, ao: 0.12, colour: 1.0, error: 0.03, whole: true, skin: on('body'), paint: (p, n, { cav }) => ({ m: 'down', s: tone(p, n[2]) - 0.12 * cav }) });
  // the down: many small flat tufts of uneven length lying along it, in its own colour; only the crown and the outline stand up, long and sharp
  const put = []; let tries = 0;
  while (put.length < 430 && tries++ < 9000) {
    const z = 2 * R() - 1; const a = R() * Math.PI * 2; const q = Math.sqrt(1 - z * z); const n = [q * Math.cos(a), q * Math.sin(a), z]; const w = wild(n); if (w < 0.3) continue;
    const crown = ss(0.62, 0.9, z); const edge = ss(0.42, 0.12, Math.abs(n[1] + 0.05)); const rear = ss(0.3, 0.75, n[1]); if (R() < 0.55 * rear * (1 - crown) * (1 - edge)) continue;   // only a few on the back
    const gap = mix(0.085, 0.21, rear * (1 - crown) * (1 - edge)) * (0.6 + 0.8 * R()); if (put.some((o) => len(sub(o, n)) < gap)) continue;
    put.push(n); const stand = Math.max(crown, 0.85 * edge, 0.12 * R()); const tall = R() < 0.3 ? 1.35 : 0.65 + 0.5 * R();
    const flow = across([n[0] * 0.25 + j(0.4), mix(1, 0.1, rear) + j(0.2), mix(-0.55 - 0.5 * rear, 0.75, Math.max(crown, ss(0.1, 0.6, z) * (1 - rear))) + j(0.3)], n); const d = unit(add(mul(flow, 1), mul(n, mix(0.2, 0.95, stand)))); const L = mix(2.5, mix(4.4, 6.2, crown), stand) * tall * (z < -0.55 ? 0.8 : 1);
    const r = add(C, [n[0] * R0[0] * 0.965, n[1] * R0[1] * 0.965, n[2] * R0[2] * 0.965]); const tip = add(add(r, mul(d, L)), mul(flow, 0.16 * L)); const c = tone(r, n[2]);
    strand(S, `down ${put.length}`, { pts: [r, add(add(r, mul(d, L * 0.45)), mul(n, 0.1 * L)), tip], out: n, W: mix(0.5, 0.66, w) * (0.75 + 0.5 * R()) * (1 + 0.3 * stand), seg: 4, m: 'down', base: c - mix(0.14, 0.02, rear * (1 - stand)), tipS: Math.min(1, c - 0.04 + 0.1 * stand + 0.05 * rear), flank: 0.03 + 0.06 * stand, tone: j(0.02), thick: 0.24, full: 0.42, ao: 0.05, soft: 0.2 + 0.4 * stand, head: 0.12, skin: on('body') });
  }
  // on the back only what the art draws there: a few ticks of darker down
  for (const [i, [x, z, k, a]] of [[-3.4, 25.6, 1, 0.2], [3.6, 23.4, 0.8, -0.3], [-5.6, 19.0, 0.9, 0.5], [1.0, 17.2, 1, 0], [6.4, 16.6, 0.8, -0.4], [-2.4, 12.6, 0.9, 0.2], [4.0, 11.4, 0.8, -0.2]].entries()) decal(S, `tick ${i}`, f, { pts: [[-1.3, 0.5], [-0.5, -0.7], [0.1, 0.4], [0.7, -0.8], [1.4, 0.7]].map(([u, v]) => [x + k * (u * Math.cos(a) - v * Math.sin(a)), 11.6, z + k * (u * Math.sin(a) + v * Math.cos(a))]), w: (t) => 0.2 * Math.sin(Math.PI * (0.06 + 0.88 * t)), seg: 12, across: 1, line: true, m: 'down', s: 0.36, lift: 0.06, skin: on('body') });
  decal(S, 'brow bolt', f, { pts: [[1.9, -11, 31.2], [-1.2, -11, 28.0], [1.2, -11, 27.8], [-1.8, -11, 24.0]], w: (t) => 0.8 * (1 - 0.9 * Math.abs(2 * t - 1) ** 2.2), seg: 15, across: 2, line: true, m: 'mark', s: 0.75, lift: 0.1, skin: on('body') });
  return f;
}

function face(S, h) {
  const look = !!process.env.LOOK;
  for (const s of SIDES) {
    // in layers, so every edge is crisp: a dark disc, the white on it, the pupil on that
    const E = EYES[s]; const at = { place: placeAt(E.at, E.axes), ao: 0, occludes: false, skin: on(`eye${s}`) }; const box = [[-4.4, -2, -4.4], [4.4, 2, 4.4], 0.15];
    const a = field(...box); a.add(ell([3.65, 1.0, 3.75], [0, 0, 0])); a.add(ell([0.62, 0.3, 0.62], [0, -1.32, 0])); S.surface(`rim ${s}`, a, { ...at, tris: 300, paint: () => ({ m: 'ink', s: 0.2 }) });
    const b = field(...box); b.add(ell([3.35, 1.5, 3.45], [0, 0, 0])); S.surface(`eye ${s}`, b, { ...at, tris: 420, paint: (p) => ({ m: 'white', s: 0.97 - 0.3 * ss(0.62, 1, Math.hypot(p[0] / 3.35, p[2] / 3.45)) * (p[2] < 0 ? 1 : 0.3), glow: 0.12 }) });
    if (!look) lashes(S, h, s, E, 2.9, { r: 0.42 });
  }
  // the beak: a hooked stub over a hanging lower half, a red tongue between
  const b = field([-3, -17.6, 15.6], [3, -8, 22.6], 0.13); b.add(ell([2.0, 1.8, 1.5], [0, -11.4, 19.9])); b.add(cone([0, -11.8, 20.0], [0, -14.4, 19.3], 1.55, 1.0), 0.4); b.add(cone([0, -14.4, 19.3], [0, -15.3, 18.0], 0.95, 0.28), 0.3);
  b.sub(cone([-4, -11.0, 17.2], [4, -11.0, 17.2], 1.55), 0.2); b.sub(cone([-4, -13.2, 17.2], [4, -13.2, 17.2], 1.3), 0.2); b.sub(both(ell([0.2, 0.32, 0.16], [0.8, -13.7, 20.1])), 0.1);
  S.surface('beak', b, { tris: 620, place: BEAK, ao: 0.2, crease: 0.6, whole: true, skin: on('body'), paint: (p, n, { cav }) => (n[2] < -0.45 && p[1] > -14.5 ? { m: 'mouth', s: 0.3 } : { m: 'beak', s: 0.74 - 0.7 * cav + 0.22 * n[2] - 0.2 * ss(-14, -15.4, p[1]) }) });
  const l = field([-2.6, -16, 14], [2.6, -8, 20], 0.13); l.add(cone([0, -10.6, 17.5], [0, -13.4, 16.4], 1.5, 0.95)); l.sub(cone([0, -10.4, 18.6], [0, -14.4, 17.4], 1.25, 0.9), 0.15);
  S.surface('beak low', l, { tris: 420, place: BEAK, ao: 0.2, whole: true, skin: on('jaw'), paint: (p, n) => (n[2] > 0.35 && Math.abs(p[0]) < 1.15 ? { m: 'mouth', s: 0.42 } : { m: 'beak', s: 0.42 + 0.22 * n[2] }) });
  const g = field([-1.4, -14, 15.4], [1.4, -8.6, 19], 0.12); g.add(cone([0, -10.4, 17.7], [0, -12.9, 17.0], 0.85, 0.62)); g.sub(ell([0.14, 2.4, 0.5], [0, -12, 18.1]), 0.2);
  S.surface('tongue', g, { tris: 200, place: BEAK, ao: 0.1, whole: true, skin: on('jaw'), paint: (p, n) => ({ m: 'mouth', s: 0.74 + 0.16 * n[2] }) });
  const t = field([-2, -12.6, 16], [2, -9, 20.4], 0.16); t.add(ell([1.5, 1.2, 1.7], [0, -11.0, 18.3])); S.surface('throat', t, { tris: 160, place: BEAK, ao: 0, whole: true, skin: () => [['body', 0.6], ['jaw', 0.4]], paint: () => ({ m: 'mouth', s: 0.18 }) });
}

/** Stub wings: rounded fingers of down swept back and out along the flanks. */
function wings(S) {
  const f = field([-2.6, -4.4, -4.6], [11, 3.6, 5.6], 0.2);   // x along the wing, y out of its face, z up
  f.add(ell([3.4, 1.9, 3.4], [1.4, 0, 0.4])); for (const [x, z, a, L, r] of [[2.2, 1.9, 24, 4.8, 1.6], [2.6, 0.8, 6, 5.8, 1.75], [2.6, -0.8, -12, 5.2, 1.7], [2.0, -2.0, -32, 4.0, 1.5]]) f.add(cone([x, 0, z], [x + L * Math.cos(a * DEG), -0.2, z + L * Math.sin(a * DEG)], r + 0.15, r * 0.55), 0.3);
  for (const s of SIDES) {
    const o = sideOf(s); const x = unit([o * 0.78, 0.42, -0.42]); const y = across([o * 0.35, -0.9, -0.1], x); const z0 = cross(x, y); const z = z0[2] > 0 ? z0 : mul(z0, -1);
    S.surface(`wing ${s}`, f, {
      tris: 800, place: placeAt(J.wing[s], [x, y, z], 1.12), crease: 0.8, ao: 0.35, whole: true, skin: (p) => { const d = dot(sub(p, J.wing[s]), x); const a = ss(-0.4, 1.8, d); const b = ss(2.6, 5.4, d); return [['body', 1 - a], [`wing${s}`, a * (1 - b)], [`wing2${s}`, a * b]]; },
      paint: (p, n, { cav }) => ({ m: 'down', s: 0.8 + 0.1 * n[2] - 0.6 * cav + 0.08 * ss(2, 7, p[0]) - 0.22 * ss(0.2, -3, p[2]) }),
    });
  }
}

function feet(S) {
  const { f } = footOf({ top: 6.4, toes: [[-2.5, -3.8], [0, -4.8], [2.5, -3.8]], r: 0.95, shank: 1.1, hind: 1.7, claw: 0, bend: 0.5 });
  for (const s of SIDES) S.surface(`foot ${s}`, f, { tris: 620, place: placeAt([J.ankle[s][0], J.ankle[s][1], 0], [[Math.cos(sideOf(s) * 10 * DEG), Math.sin(sideOf(s) * 10 * DEG), 0], [-Math.sin(sideOf(s) * 10 * DEG), Math.cos(sideOf(s) * 10 * DEG), 0], [0, 0, 1]]), crease: 0.5, ao: 0.3, whole: true, skin: (p) => { const w = ss(4.4, 2.6, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => ({ m: 'foot', s: 0.66 - 0.6 * cav + 0.18 * n[2] }) });
}

/** The tail's two bolts, and the sparks in the air round it. */
function lightning(S, K) {
  const X = unit([0.92, 0.3, 0.05]); const Z = across([0.1, 0.1, 1], X); const N = cross(X, Z);
  const zig = [[0, -1.5, 2.4], [2.8, 2.8, 2.7], [1.4, 3.4, 3.1], [5.6, 7.4, 2.5], [4.4, 8.0, 2.7], [8.8, 14.0, 0.02]];
  bolt(K, 'tail up', { at: [9.2, 9.2, 17.2], axes: [X, N, Z], c: zig, k: 1.02, h: 1.5, s: 0.7, skin: (p) => { const w = ss(9.6, 12, p[0]); return [['tail1', 1 - w], ['tail2', w]]; } });
  const a = -38 * DEG; const X2 = add(mul(X, Math.cos(a)), mul(Z, Math.sin(a))); const Z2 = add(mul(Z, Math.cos(a)), mul(X, -Math.sin(a)));
  bolt(K, 'tail low', { at: [9.0, 9.8, 14.2], axes: [X2, N, Z2], c: zig, k: 0.9, h: 1.5, s: 0.62, skin: (p) => { const w = ss(9.4, 12, p[0]); return [['tail1', 1 - w], ['tail3', w]]; } });
  const R = rng(9); const small = [[0.9, 1.9, 0.02], [-0.35, 0.35, 0.42], [0.4, 0.2, 0.42], [-0.9, -1.9, 0.02]];
  J.spark.forEach((c, i) => { for (let k = 0; k < 2; k++) { const p = add(c, k ? [(R() - 0.5) * 5, (R() - 0.5) * 3, (R() < 0.5 ? -1 : 1) * 3.4] : [0, 0, 0]); const t = (R() - 0.5) * 1.6; bolt(K, `spark ${i}.${k}`, { at: p, axes: [[Math.cos(t), 0, Math.sin(t)], [0, -1, 0], [-Math.sin(t), 0, Math.cos(t)]], c: small, k: k ? 0.8 : 1.15, h: 0.25, m: 'spark', s: 0.7, glow: 0.35, ao: 0, skin: on(`spark${i + 1}`) }); } });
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

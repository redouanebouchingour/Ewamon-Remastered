// Tidespine (Water / Rock, the first of the spined tide lizards): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a young blue saurian on two sturdy legs, a long soft neck and a round head with a blunt snout, a cream lower jaw and a big gentle blue eye;
// cream down the throat, the belly and under the tail; grey stones on the breast round a glowing cyan gem; forearms cased in stone with an ice-blue crystal on
// the back of each and stone claws; on the back a great fan of pale crystals round one dark stone; pebbles and a few crystals down the spine; a tail that swings
// low and rises into a leaf of ribbed grey stone tipped with crystal; on the back a second glowing stone; dark claws, grey pads under the heels.
// The stance is the game's: facing -Y, the tail round to its left, the fan turned the same way so it shows from the front.
//
// `saurian` is the body of the whole line (spine, belly, legs, feet, weights); Tsunamite is built on it. `boulder` and `stem` are shared too.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { eyeFront, finOf, inlay, lashes, outline } from './gnashfin.mjs';
import { SIDES, gem, mouthOf, onto, shard, sideOf, skinBy } from './lib/kit.mjs';
import { glassEye, gums, jawOf } from './lib/kit2.mjs';
import { sm } from './lib/skin.mjs';

const RAMPS = {
  skin: [[0, '#0e2434'], [0.22, '#20485e'], [0.45, '#377086'], [0.65, '#4c94a8'], [0.85, '#74b8c4'], [1, '#b0dee0']],
  belly: [[0, '#6c5830'], [0.3, '#b89c5c'], [0.55, '#e6cc88'], [0.8, '#fae6ac'], [1, '#fff6d0']],
  stone: [[0, '#242322'], [0.25, '#54524e'], [0.5, '#8a8680'], [0.75, '#b6b0a6'], [1, '#e2dccc']],
  dark: [[0, '#14110e'], [0.35, '#363028'], [0.65, '#5c5444'], [1, '#8c8270']],
  ice: [[0, '#4c7888'], [0.3, '#86b0ba'], [0.55, '#b4d8da'], [0.8, '#d8f2f0'], [1, '#ffffff']],
  glow: [[0, '#0c5494'], [0.45, '#2090d0'], [0.75, '#48c0ec'], [1, '#9ceafc']],
  eye: [[0, '#0c2c50'], [0.4, '#1c6ca4'], [0.75, '#48b4e4'], [1, '#a4ecfc']],
  ink: [[0, '#04070c'], [0.5, '#0c1826'], [1, '#2c4860']],
  white: [[0, '#8cb4c4'], [1, '#ffffff']],
  mouth: [[0, '#38080c'], [0.5, '#943038'], [1, '#e87c74']],
  tongue: [[0, '#a83c48'], [1, '#f49088']],
  bone: [[0, '#b8a078'], [1, '#fff6dc']],
};

// ==== the line's shared body ============================================================================================

/** A spine [[x, y, z, r], …] with the way its belly faces at some of its shares [[u, dir], …]: point, radius, frame, and where a point of the skin lies on it. */
export function stem(SP, BELLY, n = 40) {
  const at = (u) => spline(SP, clamp(u)).slice(0, 3); const r = (u) => spline(SP, clamp(u))[3]; const tan = (u) => unit(sub(at(Math.min(1, u + 0.006)), at(Math.max(0, u - 0.006))));
  const belly = (u) => { let i = 0; while (i < BELLY.length - 2 && u > BELLY[i + 1][0]) i++; const [a, b] = [BELLY[i], BELLY[i + 1]]; return across(unit(lerp3(a[1], b[1], ss(a[0], b[0], u))), tan(u)); };
  const P = Array.from({ length: n + 1 }, (_, i) => at(i / n));
  const near = (p) => { let b = 1e9; let u = 0; for (let i = 0; i < n; i++) { const v = sub(P[i + 1], P[i]); const t = clamp(dot(sub(p, P[i]), v) / dot(v, v)); const d = Math.hypot(...sub(p, add(P[i], mul(v, t)))); if (d < b) { b = d; u = (i + t) / n; } } return u; };
  /** Degrees round from the belly, 0 under it to 180 on the back. */
  const round = (p, u = near(p)) => { const q = across(sub(p, at(u)), tan(u)); return Math.acos(clamp(dot(q, belly(u)), -1, 1)) / DEG; };
  /** The skin of `f` at `u`, `deg` round from the back towards its left, k out. */
  const back = (f, u, deg = 0, k = 0) => { const t = tan(u); const b = mul(belly(u), -1); const s = cross(b, t)[0] >= 0 ? cross(b, t) : mul(cross(b, t), -1); const d = add(mul(b, Math.cos(deg * DEG)), mul(s, Math.sin(deg * DEG))); let q = r(u) * 0.4; while (q < 14 && f.at(...add(at(u), mul(d, q))) < 0) q += 0.05; const p = add(at(u), mul(d, q)); const n1 = f.grad(...p, 0.6); return { p: add(p, mul(n1, k)), n: n1, tan: t }; };
  return { at, r, tan, belly, near, round, back, u: (test) => { for (let i = 0; i <= 400; i++) if (test(at(i / 400))) return i / 400; return 1; } };
}

/** A broad tongue lying in a mouthOf() jaw. */
export function tongueOf(S, H, c, r) { const f = field(sub(c, mul(r, 1.5)), add(c, mul(r, 1.5)), 0.1); f.add(ell(r, c)); f.sub(cone(add(c, [0, -r[1], r[2] + 0.06]), add(c, [0, r[1], r[2] + 0.06]), 0.08, 0.08), 0.2); S.surface('broad tongue', f, { place: H, tris: 180, ao: 0.15, whole: true, skin: () => [['jaw', 1]], paint: (p, n, { cav }) => ({ m: 'tongue', s: 0.62 + 0.2 * n[2] - 0.5 * cav }) }); }
/** A lump of fitted stone: a cut ellipsoid, a tone to every face. `r` its radii along `axes`. */
export function boulder(S, name, { at, r, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], R, m = 'stone', tone = 0, skin, tris = 90, cuts = 9 }) {
  const f = field(r.map((v) => -v - 0.5), r.map((v) => v + 0.5), Math.max(0.12, Math.min(...r) / 5)); f.add(ell(r, [0, 0, 0]));
  const C = Array.from({ length: cuts }, (_, i) => { const z = 1 - (2 * (i + 0.5)) / cuts; const a = i * 2.4 + R() * 0.8; const q = Math.sqrt(1 - z * z); return { n: unit([q * Math.cos(a), q * Math.sin(a), z]), h: 0.74 + 0.16 * R(), t: (R() - 0.5) * 0.22 }; });
  const far = (n) => Math.hypot(...n.map((v, i) => v * r[i])); for (const c of C) f.and({ d: (x, y, z) => c.n[0] * x + c.n[1] * y + c.n[2] * z - c.h * far(c.n) }, 0.05);
  const pl = placeAt(at, axes); S.surface(name, f, { tris, place: pl, ao: 0.4, crease: 0.6, error: 0.09, colour: 0.6, skin, paint: (p, n) => { let b = C[0]; let bd = -9; for (const c of C) { const d = dot(n, c.n); if (d > bd) { bd = d; b = c; } } const w = pl.n(n); return { m, s: 0.5 + tone + b.t + 0.28 * w[2] - 0.12 * w[1] - 0.25 * ss(0.96, 0.8, bd) }; } });
}

/**
 * The body of a two-legged saurian: `SP` the spine, `BELLY` as for stem(), `J` its pivots (hip, knee, ankle, tail from `J.tailU`), `mass` more [prim, blend] for the field, `leg` radii
 * [thigh, knee, shin, ankle], `toe` how long the foot is, `half(u)` degrees of cream either side of the belly line. Returns the field, the stem, the weights and draw(S).
 */
export function saurian({ SP, BELLY, J, box, mass = [], leg: [r0, r1, r2, r3], toe = 6.4, half, neckU, chestU, bodyU, tailU, tris = [5200, 2400, 560], marks = () => 0, clawM = 'stone', plates = 0, foot: footS = 0.5, seat = 2.6, web = null }) {
  const X = stem(SP, BELLY); const F = field(box[0], box[1], 0.25); const N = 34; const TN = tailU.length;
  for (let i = 0; i < N; i++) F.add(cone(X.at(i / N), X.at((i + 1) / N), X.r(i / N), X.r((i + 1) / N)), 0.3);
  for (const [q, k] of mass) F.add(q, k);
  for (const s of SIDES) { F.add(ell([r0 * 0.92, r0 * 1.12, r0 * 1.2], lerp3(J.hip[s], J.knee[s], 0.22)), 1.2); F.add(cone(J.hip[s], J.knee[s], r0, r1), 0.8); F.add(cone(J.knee[s], J.ankle[s], r1 * 0.95, r3), 0.5); F.add(ell([r2, r2 * 1.05, r2 * 1.5], add(lerp3(J.knee[s], J.ankle[s], 0.36), [0, 0.5, 0])), 0.8); }
  const seg = (a, b, n) => Array.from({ length: n }, (_, i) => cone(X.at(mix(a, b, i / n)), X.at(mix(a, b, (i + 1) / n)), X.r(mix(a, b, i / n)) * 0.9, X.r(mix(a, b, (i + 1) / n)) * 0.9)); const bone = (nm, a, b, n = 3) => seg(a, b, n).map((q) => [nm, q]);
  const ends = [...tailU.slice(1), 1]; const TAILS = tailU.flatMap((u, i) => bone(`tail${i + 1}`, u, ends[i], 2)); const TRUNK = [...bone('neck', 0, chestU), ...bone('chest', chestU, bodyU), ...bone('body', bodyU, tailU[0])];
  const LEGS = SIDES.flatMap((s) => [[`leg${s}`, cone(lerp3(J.hip[s], J.knee[s], 0.12), J.knee[s], r0 * 0.95, r1 * 0.95)], [`shin${s}`, cone(J.knee[s], J.ankle[s], r1 * 0.9, r3 * 0.95)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -1.4]), add(J.ankle[s], [0, -toe * 0.5, -1.9]), r3, 1.2)]]);
  const w0 = skinBy([...TRUNK, ...TAILS, ...LEGS], 2.0); const w = (p) => { const k = ss(neckU + 0.05, 0, X.near(p)) * (p[1] < 2 && p[2] > 18 ? 1 : 0); if (k <= 0) return w0(p); const q = w0(p); const sum = q.reduce((a, x) => a + x[1], 0); return [['head', 0.85 * k], ...q.map(([n, x]) => [n, (x / sum) * (1 - 0.85 * k)])]; };
  const cream = (p) => { const u = X.near(p); const q = (X.round(p, u) - half(u)) * DEG * X.r(u) * 1.05; const w1 = seat * ss(bodyU - 0.12, bodyU - 0.01, u) * ss(tailU[0] + 0.12, tailU[0], u); return Math.max(w1 > 0 ? -sm(-q, -(Math.abs(p[0] - X.at(u)[0]) - mix(6, seat, w1 / seat)), 0.8) : q, (u - 0.99) * 30); };   // between the legs a narrow strip
  return {
    F, X, w, TN, cream,
    draw(S) {
      S.surface('body', F, { tris: tris[0], crease: 1.0, ao: 0.42, error: 0.025, colour: 1.0, whole: true, skin: w, paint: (p, n, { cav, ridge }) => { if (cream(p) < -1) return { m: 'belly', s: 0.62 }; return { m: 'skin', s: 0.5 + 0.26 * n[2] - 0.62 * cav + 0.22 * (ridge - 0.25) + marks(p, n) }; } });
      inlay(S, 'belly', F, [box[0][0], box[0][1], box[0][2]], box[1], cream, { h: 0.2, by: 0.16, tris: tris[1], skin: w, crease: 0.9, paint: (p, n, { cav }) => { const u = X.near(p); const q = plates ? (u * plates) % 1 : 0.5; const seam = plates ? ss(0.12, 0.02, Math.min(q, 1 - q)) + (Math.abs(X.round(p, u)) < 3 ? 0.35 : 0) : 0; return { m: 'belly', s: 0.66 + 0.2 * n[2] - 0.1 * n[1] - 0.5 * cav - 0.3 * seam }; } });
      for (const s of SIDES) this.foot(S, s);
    },
    foot(S, s) {
      const o = sideOf(s); const a = J.ankle[s]; const t = o * 12 * DEG; const Q = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); const skin = (p) => { const k = ss(a[2] + 1.4, a[2] - 0.6, p[2]); return [[`shin${s}`, 1 - k], [`foot${s}`, k]]; };
      const f = field([-5.4, -toe - 2.6, -0.3], [5.4, 4.4, a[2] + 2.8], 0.2); const L = toe; f.add(cone([0, -0.2, a[2] + 1.0], [0, 0.4, 1.8], r3 * 0.7, r3)); f.add(ell([r3 * 1.05, r3 * 1.2, 1.7], [0, 0.6, 1.5]), 0.8); f.add(cone([0, 0, 1.9], [0, -L * 0.55, 1.45], r3 * 0.95, r3 * 0.98), 0.8);
      const T = [[-0.62, 0.86], [0, 1], [0.62, 0.86]].map(([x, l]) => [[x * r3 * 0.9, -L * 0.45, 1.4], [x * r3 * 2.0, -L * l, 1.05]]); for (const [p, q] of T) f.add(cone(p, q, 1.15 * (r3 / 2.2), 0.98 * (r3 / 2.2)), 0.3); if (web) f.add({ lo: [-r3 * 1.9, -L * 0.86, 0], hi: [r3 * 1.9, 0, 1.6], d: (x, y, z) => Math.max(Math.abs(z - 0.85 - 0.06 * y) - 0.38, -y - L * (0.8 - 0.045 * x * x), Math.abs(x) + y * 0.42 * (r3 / 2.2) - 0.4, y) * 0.8 }, 0.25);
      f.sub(rbox([12, 14, 3], [0, 0, -3], 0.05), 0.22);
      S.surface(`foot ${s}`, f, { tris: tris[2], place: Q, crease: 0.8, ao: 0.4, whole: true, skin, paint: (p, n, { cav }) => { const pad = Math.hypot(p[0] / (r3 * 0.62), (p[2] - 2.6) / 2.3) < 1 && n[1] > 0.55; if (web && p[1] < -L * 0.5 && n[2] > 0.1 && Math.min(...T.map(([c, q]) => { const v = sub(q, c); const t0 = clamp(((p[0] - c[0]) * v[0] + (p[1] - c[1]) * v[1]) / (v[0] * v[0] + v[1] * v[1])); return Math.hypot(p[0] - c[0] - v[0] * t0, p[1] - c[1] - v[1] * t0); })) > 0.62 * (r3 / 2.2)) return { m: web, s: 0.6 + 0.2 * n[2] }; return pad ? { m: 'stone', s: 0.5 } : { m: 'skin', s: footS + 0.24 * n[2] - 0.7 * cav }; } });
      T.forEach(([p, q], i) => { const d = unit(sub(q, p)); const b = add(q, mul(d, 0.5)); S.sweep(`toe claw ${s}${i}`, { pts: [b, add(b, mul([d[0], d[1], 0], 1.1)), add(b, add(mul([d[0], d[1], 0], 2.0), [0, 0, -0.75]))].map(Q.p), seg: 4, sides: 6, up: [0, 0, 1], width: (v) => 0.82 * (r3 / 2.2) * (1 - v ** 2) + 0.04, ao: 0.1, paint: ({ top }) => ({ m: clawM, s: 0.55 + 0.25 * top }), skin }); });
    },
  };
}

// ==== Tidespine =========================================================================================================

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
const SP = [[0, -7.6, 32.0, 3.7], [0, -5.6, 28.8, 3.35], [0, -2.7, 25.1, 3.7], [0, 0.2, 21.2, 4.8], [0, 3.6, 17.2, 5.6], [0, 7.2, 13.8, 5.2], [0.4, 11.0, 11.0, 4.0], [2.8, 14.8, 9.4, 3.1], [6.6, 17.0, 9.0, 2.55], [10.6, 16.8, 11.2, 2.1], [12.8, 15.8, 15.4, 1.75], [13.2, 15.0, 20.2, 1.4], [12.6, 14.4, 25.4, 0.9]];
const BELLY = [[0, [0, -1, -0.5]], [0.25, [0, -1, -0.35]], [0.42, [0, -0.6, -1]], [0.55, [0, 0, -1]], [0.68, [0, 0.2, -1]], [0.78, [1, 0.2, -0.6]], [1, [1, 0, 0]]];
const N = SP.length - 1; const TU = [6, 7.2, 8.4, 9.6, 10.8].map((i) => i / N);
export const TAIL_JOINTS = TU.length;
export const J = {
  body: [0, 7.0, 13.6], chest: [0, 1.6, 19.2], neck: [0, -2.4, 24.6], head: [0, -6.4, 30.2], hip: lr([3.4, 7.0, 13.4]), knee: lr([5.3, 2.4, 9.0], 0.4), ankle: lr([5.4, 5.8, 3.6], 0.8),
  shoulder: lr([4.6, -0.6, 21.0]), elbow: lr([7.0, 0.8, 16.8]), wrist: lr([5.6, -4.4, 14.4]), sail: [0, 4.4, 20.6], tail: TU.map((u) => spline(SP, u).slice(0, 3)), fan: spline(SP, 10.6 / N).slice(0, 3),
};
const B = saurian({ SP, BELLY, J, box: [[-9.6, -11.6, 1.8], [16.4, 22, 35]], leg: [4.2, 3.1, 2.5, 2.1], toe: 6.2, half: (u) => mix(40, 58, ss(0.1, 0.35, u)) - 12 * ss(0.5, 0.7, u) - 30 * ss(0.78, 0.92, u), neckU: 0.14, chestU: 0.2, bodyU: 0.36, tailU: TU, mass: [[ell([5.2, 4.6, 5.0], [0, 0.4, 20.2]), 1.5], [ell([5.4, 5.6, 5.0], [0, 6.6, 14.6]), 1.6]], marks: (p) => 0.1 * ss(5.6, 3.4, Math.hypot((Math.abs(p[0]) - 7) * 0.8, p[1] - 3.6, (p[2] - 11.4) * 0.8)) });
const { F, X } = B;

export const HEAD = { at: [0, -9.2, 33.6], pitch: 3, k: 1.95 };
const HP = placeAt(HEAD.at, [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]], HEAD.k);
const lipZ = (x, y = 0) => -1.5 + 0.03 * x * x + 0.13 * Math.max(0, y + 4.6);
const HF = field([-4, -6.6, -4.2], [4, 5.8, 3.4], 0.11);
// a long flat skull: the crown slopes straight into the snout, the back of it runs down into the neck
HF.add(ell([2.3, 2.9, 1.6], [0, 0.4, 0.2])); HF.add(cone([0, 1.0, 0.1], [0, 2.7, -1.5], 1.75, 1.75), 1.6); HF.add(ell([2.35, 2.4, 1.35], [0, -0.2, -0.7]), 0.8); HF.add(cone([0, -0.8, 0.1], [0, -4.2, -0.72], 1.62, 1.12), 1.2); HF.add(ell([1.38, 1.0, 0.9], [0, -4.75, -0.86]), 0.7); HF.add(both(ell([0.38, 0.42, 0.28], [0.66, -5.15, -0.36])), 0.3);
HF.add(both(cone([1.72, -0.2, 1.2], [0.72, -3.6, 0.22], 0.34, 0.22)), 0.7);   // the brow line, from over the eye down to the nostril
HF.sub(both(ell([0.13, 0.3, 0.11], [0.74, -5.5, -0.28], [unit([1, 0.5, 0.5]), unit([-0.4, 1, 0]), unit([-0.5, -0.2, 1])])), 0.08);
const ER = [1.62, 1.84];
const E0 = Object.fromEntries(SIDES.map((s) => [s, eyeFront(HF, sideOf(s) * 1.9, 0.42, { sink: 0.24, side: 0.95, flat: 0.45, tilt: 8 })]));
/** The eyes in the world: the same frames carried through the head's place. */
export const toWorld = (E, H) => { const axes = E.axes.map((v) => H.n(v)); return { at: H.p(E.at), axes, rot: [Math.atan2(axes[1][2], axes[2][2]) / DEG, Math.asin(clamp(-axes[0][2], -1, 1)) / DEG, Math.atan2(axes[0][1], axes[0][0]) / DEG] }; };
export const EYES = Object.fromEntries(SIDES.map((s) => [s, toWorld(E0[s], HP)]));
for (const s of SIDES) { HF.add(ell([ER[0] / HEAD.k, 0.24, ER[1] / HEAD.k], E0[s].at, E0[s].axes), 0.25); }
J.eye = { L: EYES.L.at, R: EYES.R.at }; J.jaw = HP.p([0, -0.4, -1.1]);
const headW = () => [['head', 1]]; const one = (j) => () => [[j, 1]];
/** The eyes' lash lines need the head's field in the world: a stand-in that maps back into its frame. */
export const worldField = (f, H, at, k, pitch) => { const c = Math.cos(pitch * DEG); const s = Math.sin(pitch * DEG); const back = (p) => { const q = mul(sub(p, at), 1 / k); return [q[0], q[1] * c + q[2] * s, -q[1] * s + q[2] * c]; }; return { lo: f.lo.map((v, i) => at[i] + v * k), hi: f.hi, h: f.h * k, at: (...p) => f.at(...back(p)) * k, grad: (x, y, z, e) => H.n(f.grad(...back([x, y, z]), (e ?? 1) / k)) }; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(2207);
  B.draw(S); head(S); for (const s of SIDES) arm(S, s, R); breast(S, R); sail(S, R); ridge(S, R); tailLeaf(S, R);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

function head(S) {
  const yc = -1.7; let xc = 0.2; while (HF.at(xc, yc, lipZ(xc, yc)) < 0) xc += 0.03; xc -= 0.13;
  const mouth = mouthOf(HF, { lipZ, xc, yc, yb: 0, deep: 1.1 }); mouth.carve(); const gum = gums(mouth, lipZ, 0);
  S.surface('head', HF, { tris: 3600, place: HP, whole: true, crease: 0.55, ao: 0.32, error: 0.02, colour: 1.3, skin: headW, paint: (p, n, { cav, ridge }) => {
    const inn = gum(p, n); if (inn) return inn; if (Math.hypot((Math.abs(p[0]) - 0.8) / 0.2, (p[1] + 5.35) / 0.3, (p[2] + 0.3) / 0.13) < 1) return { m: 'ink', s: 0.2 };
    return { m: 'skin', s: 0.55 + 0.24 * n[2] - 0.42 * cav + 0.2 * (ridge - 0.25) }; } });
  jawOf(S, mouth, lipZ, { yc, deep: 1.1, place: HP, fur: 'belly', tone: 0.74, tris: 760, chin: [[ell([1.2, 1.1, 0.55], [0, -3.7, -2.15]), 0.5]] });
  tongueOf(S, HP, [0, -2.9, -1.86], [0.8, 1.6, 0.24]);
  inlay(S, 'cheek', HF, [-3.4, -2.4, -3.2], [3.4, 2.4, 0.4], (p) => Math.max(-sm(-(p[2] - lipZ(p[0], p[1]) + 0.04), -(Math.hypot(p[1] + 0.3, (p[2] + 1.6) * 0.7) - 1.75), 0.5), yc - 0.12 - p[1]), { h: 0.1, by: 0.08, place: HP, tris: 420, skin: headW, paint: (p, n, { cav }) => ({ m: 'belly', s: 0.72 + 0.2 * n[2] - 0.4 * cav }) });
  const WF = worldField(HF, HP, HEAD.at, HEAD.k, HEAD.pitch);
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s);
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.78, k: 0.9, lid: (x) => 1.7 - 0.02 * x * x, joint: `eye${s}`, layers: [
      { at: [0, 0], r: ER, m: 'eye', s: (x, z) => 0.42 + 0.56 * ss(0.75, -1.3, z), glow: 0.12 }, { at: [-0.26 * o, 0.11], r: [0.74, 1.12], m: 'ink', s: 0.06, rings: 3 }, { at: [-0.7 * o, 0.7], r: [0.46, 0.5], m: 'white', s: 1, glow: 0.35 }, { at: [0.42 * o, -0.78], r: [0.26, 0.27], m: 'white', s: 0.9, glow: 0.2 },
    ] });
    lashes(S, WF, E, s, ER, { w: 0.32, low: -0.1 });
  }
}

/** An arm of skin that ends in a gauntlet of stones, a crystal on its back, and three stone claws. */
function arm(S, s, R) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const bones = skinBy([['chest', ell([4.4, 4.2, 4.6], [0, 0.4, 20.4])], [`arm${s}`, cone(a, e, 2.0, 1.7)], [`fore${s}`, cone(e, w, 1.7, 1.6)]], 1.4);
  const f = field([Math.min(0, o * 11), -7.6, 11.6], [Math.max(0, o * 11), 4.4, 24.6], 0.2); f.add(ell([2.2, 2.4, 2.6], add(a, [o * 0.2, 0, -0.2]))); f.add(cone(a, e, 2.0, 1.55), 0.6); f.add(cone(e, w, 1.6, 1.4), 0.4);
  S.surface(`arm ${s}`, f, { tris: 720, crease: 0.8, ao: 0.35, whole: true, skin: bones, paint: (p, n, { cav }) => ({ m: 'skin', s: 0.54 + 0.24 * n[2] - 0.6 * cav }) });
  const y = unit(sub(w, e)); const z = across([o * 0.55, -0.35, 0.8], y); const x = cross(y, z); const P = placeAt(w, [x, y, z]); const hand = one(`hand${s}`); const ax = [x, y, z];
  const st = (nm, p, r, t = 0) => boulder(S, `${nm} ${s}`, { at: P.p(p), r, axes: ax, R, tone: t, skin: hand, tris: 84 });
  st('palm', [0, 0.6, -0.1], [1.9, 2.0, 1.4]); st('knuckle a', [-1.5, 1.4, 0.5], [1.1, 1.2, 1.0], 0.05); st('knuckle b', [1.5, 1.4, 0.5], [1.1, 1.2, 1.0], -0.04); st('cuff a', [-1.6, -0.9, 0.2], [1.15, 1.3, 1.2], -0.06); st('cuff b', [1.6, -0.9, 0.2], [1.15, 1.3, 1.2], 0.06); st('cuff c', [0, -1.0, -1.4], [1.2, 1.3, 0.9]);
  gem(S, `back gem ${s}`, { at: P.p([0, 0.1, 1.25]), out: z, up: y, w: 1.2, h: 1.4, t: 0.6, m: 'glow', glow: 0, skin: hand });
  shard(S, `cuff crystal ${s}`, { at: P.p([o * 1.3, -1.5, 0.9]), dir: unit(add(mul(y, -0.7), add(mul(z, 0.9), mul(x, o * 0.5)))), out: z, L: 2.6, W: 0.75, skin: hand, m: 'ice' }, R);
  for (const [i, q] of [-1.35, 0, 1.35].entries()) S.sweep(`claw ${s}${i}`, { pts: [[q, 1.9, 0.3], [q * 1.15, 3.3, 0.5], [q * 1.2, 4.6, -0.6]].map(P.p), seg: 5, sides: 6, up: z, width: (t) => 0.78 * (1 - t ** 2.2) + 0.05, ao: 0.2, paint: ({ top, t }) => ({ m: 'stone', s: 0.42 + 0.24 * top + 0.1 * t }), skin: hand });
}

/** Stones on the breast round a drop of light. */
function breast(S, R) {
  const c = onto(F, [0, -14, 20.6], [0, 1, 0], 0); const n = F.grad(...c, 1.4); const Y = across([0, 0, 1], n); const Xx = cross(Y, n); const sk = (p) => B.w(p).filter(([j]) => j === 'neck' || j === 'chest' || j === 'body');
  const on = (x, z, k = 0) => { let q = add(c, add(mul(Xx, x), mul(Y, z))); for (let i = 0; i < 10; i++) q = sub(q, mul(F.grad(...q), clamp(F.at(...q), -1, 1))); const g = F.grad(...q, 0.8); return { p: add(q, mul(g, k)), n: g }; }; const skin = (p) => { const w = sk(p); return w.length ? w : [['chest', 1]]; };
  // [across, up, radius, how long, turned by, how high it stands]: a heap of river stones, two big ones above, small ones wedged between
  [[-2.7, 2.1, 1.75, 1.15, 25, 0.25], [-0.1, 3.0, 1.0, 0.9, -10, 0.0], [2.2, 2.3, 2.0, 0.95, -30, 0.35], [3.3, -0.3, 1.25, 1.35, 10, 0.05], [2.1, -2.5, 1.7, 1.0, 40, 0.3], [0.0, -3.0, 0.95, 1.2, 0, 0.0], [-1.9, -2.2, 1.35, 1.25, -35, 0.15], [-3.3, -0.2, 1.1, 1.3, 15, 0.05]].forEach(([x, z, r, l, g, k], i) => {
    const q = on(x, z, 0.05 + k); const v = across([Math.sin(g * DEG), 0, Math.cos(g * DEG)], q.n); boulder(S, `breast ${i}`, { at: q.p, r: [r, r * l, 0.7 + 0.25 * r], axes: [cross(v, q.n), v, q.n], R, tone: 0.05 + 0.08 * Math.sin(i * 2.4), skin: () => skin(q.p), tris: 90 }); });
  const q = on(0, 0, 0.35); gem(S, 'heart stone', { at: q.p, out: q.n, up: add(Y, mul(Xx, 0.45)), w: 1.35, h: 1.85, t: 0.7, m: 'glow', glow: 0.2, skin: () => skin(q.p), sides: 8 });
}

/** The fan of crystals on the back, in a plane turned to its left. */
function sail(S, R) {
  const d = unit([0.52, 0.8, 0.12]); const up = across([-0.05, -0.1, 1], d); const out = cross(d, up); const c = add(J.sail, [0.4, 1.4, 0.6]); const sk = (p) => { const k = ss(1.0, 4.5, Math.hypot(...sub(p, c))); return [['chest', 1 - k], ['sail', k]]; };
  const at = (deg, r, k = 0) => add(c, add(mul(add(mul(up, Math.cos(deg * DEG)), mul(d, Math.sin(deg * DEG))), r), mul(out, k)));
  const L = [[-38, 9.4, 1.7], [-25, 12.4, 1.9], [-11, 15.0, 2.1], [3, 17.6, 2.25], [16.5, 18.0, 2.3], [30, 16.2, 2.15], [44, 15.2, 2.1], [57, 14.0, 2.0], [70, 13.0, 1.9], [83, 12.0, 1.8], [96, 10.6, 1.65], [110, 8.8, 1.45]];
  L.forEach(([a, l, w], i) => { const b = at(a, 3.4, (i % 2 ? 0.35 : -0.35)); const e = at(a, l); shard(S, `ray ${i}`, { at: b, dir: sub(e, b), out, L: Math.hypot(...sub(e, b)), W: w, flat: 0.62, n: 6, girdle: 0.4, neck: 0.88, skin: sk, m: 'ice', tone: 0.05 * (i % 3 - 1) }, R); });
  for (const f of [1, -1]) [[-30, 7.4], [-8, 9.4], [14, 8.6], [38, 10.2], [60, 9.6], [84, 8.4], [106, 6.4]].forEach(([a, l], i) => { const b = at(a + 3 * f, 1.0, 0.7 * f); const e = at(a + 3 * f, l, 1.2 * f); shard(S, `inner ${f}${i}`, { at: b, dir: sub(e, b), out, L: Math.hypot(...sub(e, b)), W: 1.8, flat: 0.45, n: 6, girdle: 0.45, neck: 0.86, skin: sk, m: 'ice', tone: -0.08 }, R); });
  for (const f of [1, -1]) boulder(S, `keystone ${f}`, { at: at(22, 9.8, 1.15 * f), r: [2.2, 3.0, 1.0], axes: [unit(sub(at(24 + 90, 1), c)), unit(sub(at(24, 1), c)), cross(unit(sub(at(24 + 90, 1), c)), unit(sub(at(24, 1), c)))], R, m: 'dark', tone: 0.02, skin: sk, tris: 130, cuts: 8 });
}

/** Pebbles and small crystals from the nape to the bend of the tail, and the lit stone on the back. */
function ridge(S, R) {
  const set = (nm, u, deg, r, m = 'stone', t = 0) => { const q = X.back(F, u, deg, 0.12); const y = across(q.tan, q.n); boulder(S, nm, { at: q.p, r: [r, r * 1.1, r * 0.85], axes: [cross(y, q.n), y, q.n], R, m, tone: t, skin: () => B.w(q.p), tris: 80 }); };
  [[0.19, 0, 1.3], [0.235, -8, 1.5], [0.35, 6, 1.7], [0.385, -14, 1.5], [0.405, 24, 1.4], [0.44, 0, 1.5], [0.475, 14, 1.2]].forEach(([u, g, r], i) => set(`ridge ${i}`, u, g, r));
  set('flank a', 0.36, 50, 1.45, 'stone', 0.04); set('flank b', 0.36, -50, 1.45, 'stone', 0.04); set('flank c', 0.42, 58, 1.3); set('flank d', 0.42, -58, 1.3);
  for (const [i, [u, L]] of [[0.5, 2.6], [0.545, 3.6], [0.59, 2.4], [0.63, 3.0], [0.68, 2.2]].entries()) { const q = X.back(F, u, i % 2 ? 6 : -6, -0.3); const d = unit(add(q.n, mul(q.tan, 0.45))); if (i % 2) shard(S, `spike ${i}`, { at: q.p, dir: d, out: cross(q.tan, q.n), L, W: 0.95, flat: 0.7, n: 5, skin: () => B.w(q.p), m: 'ice' }, R); else S.sweep(`thorn ${i}`, { pts: [q.p, add(q.p, mul(d, L * 0.6)), add(q.p, add(mul(d, L), mul(q.tan, 0.6)))], seg: 4, sides: 6, up: cross(q.tan, q.n), caps: false, width: (t) => 1.0 * (1 - t ** 1.4) + 0.04, ao: 0.4, paint: ({ t, a }) => ({ m: 'stone', s: 0.34 + 0.3 * t + 0.1 * Math.sin(a) }), skin: () => B.w(q.p) }); }
  for (const g of [28, -28]) { const q = X.back(F, 0.445, g, 0.12); gem(S, `back light ${g}`, { at: q.p, out: q.n, up: q.tan, w: 1.25, h: 1.45, t: 0.6, m: 'glow', glow: 0.2, skin: () => B.w(q.p), sides: 8 }); }
}

/** The leaf at the end of the tail: ribbed stone either side of the stem, crystal at the tip. */
function tailLeaf(S, R) {
  const a = X.at(0.86); const b = X.at(1); const y = unit(sub(b, a)); const nrm = across([0.45, -0.9, 0.1], y); const x = cross(y, nrm); const P = placeAt(a, [x, y, cross(x, y)]); const L = Math.hypot(...sub(b, a));
  const skin = (p) => { const k = ss(-0.5, 2.5, dot(sub(p, a), y)); return [['tail4', 1 - k], ['fan', k]]; }; const LEAF = outline([[[0, -1.8], [2.6, 0.4], [4.6, 3.6], [4.9, 7.0], [3.0, 9.6], [0, 11.2]], [[0, 11.2], [-3.0, 9.8], [-4.9, 7.0], [-4.6, 3.6], [-2.6, 0.4], [0, -1.8]]]);
  finOf(S, 'leaf', { poly: LEAF, T: 0.75, rim: 0.2, place: P, h: 0.17, tris: 1100, skin, camber: (u) => 0.05 * u * u, paint: (p, n, { e, cav }) => { const q = p[1] + 0.55 * Math.abs(p[0]) * -1; const k = (((q / 1.55) % 1) + 1) % 1; const up = p[1] > 7.4 - 0.4 * p[0] * Math.sign(x[0]); return up && p[0] * Math.sign(x[0]) > 0.4 ? { m: 'ice', s: 0.66 + 0.2 * Math.sin(p[0] * 3) - 0.2 * ss(0.15, 0, k) } : { m: 'stone', s: 0.52 + 0.14 * k - 0.36 * ss(0.14, 0.02, Math.min(k, 1 - k)) - 0.2 * ss(-0.5, 0, e) - 0.3 * cav }; } });
  S.sweep('leaf stem', { pts: [a, lerp3(a, b, 0.4), lerp3(a, b, 0.8), add(b, mul(y, 1.6))], seg: 10, sides: 8, up: nrm, width: (t) => mix(1.5, 0.4, t), thick: (t) => mix(1.7, 0.9, t), ao: 0.3, paint: ({ top }) => ({ m: 'skin', s: 0.5 + 0.16 * top }), skin });
  for (const [i, [u, v, l]] of [[1.2, 8.6, 5.2], [2.4, 7.4, 4.4], [0.2, 9.6, 4.6]].entries()) shard(S, `tip ${i}`, { at: P.p([u * Math.sign(x[0]), v, 0.1 * (i - 1)]), dir: unit(add(y, mul(x, 0.28 * u * Math.sign(x[0]) * 0.6))), out: nrm, L: l, W: 1.25, flat: 0.55, n: 6, girdle: 0.35, neck: 0.75, skin, m: 'ice' }, R);
}

// Moflame (Fire, the pup that will be Moblaze): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a rust-red pup on four sturdy legs, broken by black tiger stripes with orange between them, its rump glowing orange where the tail begins; a round head with a crown
// of stiff tufts, rust in front and old gold behind, ears of dark gold held out to the sides, pale eyes in heavy dark rims, a cream band along the jaw and the cheek; a thick cream
// bib; cream feathers behind the elbows and down the hocks; light orange toes; and two trails of fire that stream out behind it, one from the back of the head and a longer one for a
// tail: yellow along the top, orange within, red below, ending in a red curl.
// The stance is the game's: facing -Y on four paws, the tail raised a little to its left so that it shows.
//
// Shared from here with Moblaze: `trail` (streaming fire), `stripes`, `feathers` (long fur on a limb), the coat's ramps.
import { DEG, across, add, both, clamp, cone, dot, ell, field, len, lerp3, mix, mul, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { licks } from './darkone.mjs';
import { SIDES, chainW, decal, sideOf, skinBy, snap } from './lib/kit.mjs';
import { collar, foxEar, glassEye, openMouth, pelt, shag } from './lib/kit2.mjs';
import { shingles } from './serpyre.mjs';
import { FEET, eyeFrame, hair, headFrame, inkLine, merged, sockOf } from './shiveruff.mjs';

export const RAMPS = {
  coat: [[0, '#34120a'], [0.25, '#702c1a'], [0.48, '#aa5030'], [0.68, '#cc643a'], [0.84, '#ee7a2c'], [1, '#ffa468']],
  cream: [[0, '#5e3814'], [0.28, '#a66e34'], [0.52, '#d89e58'], [0.78, '#f4c684'], [1, '#ffe2b2']],
  gold: [[0, '#2c1406'], [0.35, '#643610'], [0.65, '#9a5c18'], [1, '#d6923e']],
  stripe: [[0, '#0a0708'], [0.5, '#1c1412'], [1, '#463630']],
  fire: [[0, '#8c0606'], [0.22, '#c80e08'], [0.4, '#e83808'], [0.6, '#fa800c'], [0.8, '#ffb01c'], [1, '#ffd84a']],
  ink: [[0, '#070506'], [0.5, '#1c1414'], [1, '#54443e']],
  eye: [[0, '#1c1614'], [0.4, '#54463e'], [0.75, '#8c786a'], [1, '#c8b6a4']],
  white: [[0, '#9c948c'], [0.6, '#e8e4dc'], [1, '#ffffff']],
  mouth: [[0, '#4a0c10'], [0.5, '#a8303a'], [1, '#ec7870']],
  tongue: [[0, '#b43c40'], [0.6, '#f07870'], [1, '#ffb09c']],
};

// ==== shared by the line ================================================================================================

/**
 * Fire that streams behind: a body along `pts` with radii `r`, tongues thrown up off its back and a few down off its belly, [share of the path, length, how far it leans back, girth], up or (length
 * below 0) down. Coloured by height, `lit` at the top to `low` below, cooler towards its end. Its weights run down `n` joints `<joint>1…` hung off `parent`.
 */
export function trail(S, name, { pts, r, tongues, up = [0, 0, 1], joint, n, parent, tris = 1400, h = 0.28, lit = 0.92, low = 0.14, cool = 0.2, glow = 0.32, m = 'fire', reach = 0.9 }) {
  const N = 40; const P = Array.from({ length: N + 1 }, (_, i) => spline(pts, i / N)); const at = (u) => spline(pts, clamp(u)); const tan = (u) => unit(sub(at(Math.min(1, u + 0.02)), at(Math.max(0, u - 0.02)))); const R = (u) => Math.max(0.05, spline1(r, clamp(u)));
  const near = (p) => { let b = 1e9; let u = 0; for (let i = 0; i < N; i++) { const v = sub(P[i + 1], P[i]); const t = clamp(dot(sub(p, P[i]), v) / dot(v, v)); const d = len(sub(p, add(P[i], mul(v, t)))); if (d < b) { b = d; u = (i + t) / N; } } return u; };
  const list = tongues.map(([u, L, back, g, side = 0], i) => { const t = tan(u); const U = across(up, t); const B = [U[1] * t[2] - U[2] * t[1], U[2] * t[0] - U[0] * t[2], U[0] * t[1] - U[1] * t[0]]; const c = at(u); const d = L > 0 ? 1 : -1; const l = Math.abs(L); const s = i % 2 ? 1 : -1; const q = R(u); const o = (a, b, e) => add(c, add(add(mul(U, a * d), mul(t, b)), mul(B, e + side * q))); return { pts: [o(q * 0.1, -0.1 * l, 0), o(q * 0.7 + l * 0.22, back * 0.5 * l, 0.1 * l * s), o(q * 0.7 + l * 0.62, back * 0.72 * l, -0.05 * l * s), o(q * 0.7 + l, back * 1.35 * l, 0.12 * l * s)], r: [g, g * 1.05, g * 0.6, 0.03], k: 0.5 }; });
  const { f } = licks([{ pts, r }, ...list], { h, soft: 1.3, N: 14 });
  S.surface(name, f, { tris, ao: 0, occludes: false, whole: true, colour: 1.3, error: 0.02, crease: 1.0, skin: (p) => chainW(joint, n, parent, near(p), reach), paint: (p, _n, { cav }) => {
    const u = near(p); const U = across(up, tan(u)); const v = clamp(dot(sub(p, at(u)), U) / (R(u) + 0.4), -1, 1.5); const far = Math.max(0, len(sub(p, at(u))) - R(u)); const streak = 0.07 * Math.sin(v * 5.5 + u * 9) + 0.04 * Math.sin(v * 11 - u * 13);
    const s = mix(low, lit, ss(-0.7, 1.15, v + streak * 2.4)) - cool * ss(0.55, 1, u) - 0.34 * ss(0.8, 4.2, far) + streak - 0.2 * cav; return { m, s, glow: glow * ss(0.35, 0.9, s) }; } });
}
/** Tiger stripes: [points, half width] or [points, half width, ramp, s], each a spindle pressed on the skin of `f`. */
export function stripes(S, name, f, list, { skin, m = 'stripe', s = 0.4, lift = 0.15 }) { list.forEach(([pts, w, m1 = m, s1 = s, blunt = 0], i) => decal(S, `${name} ${i}`, f, { pts: pts.map((p) => snap(f, p)), w: (t) => w * (blunt ? Math.sin(Math.PI * mix(0.12, 0.96, t)) ** 0.5 : Math.sin(Math.PI * mix(0.1, 1, t)) ** 0.75) + 0.02, seg: Math.max(6, pts.length * 3), across: w > 1 ? 4 : 2, m: m1, s: s1, lift: m1 === m ? lift : lift * 0.45, ao: 0.4, skin })); }
/** Long fur hung off a limb of `f`: rows of split locks, `list` of [x, y, z, flow, length, width]. */
export function feathers(S, name, f, list, R, { m = 'cream', skin, ...o }) { list.forEach(([x, y, z, flow, L, W], i) => { const at = snap(f, [x, y, z]); const w = skin(at); shag(S, `${name} ${i}`, f, { at, flow, L: L * (0.9 + 0.25 * R()), W, n: 2 + (i % 2), R, m, lift: 0.7, hug: 0.5, base: 0.42, tipS: 0.96, flank: 0.3, tone: (R() - 0.5) * 0.14, skin: () => w, ...o }); }); }

/** A paw grown out of a leg of `f` without a cuff: sockOf()'s, its upper end sunk under the skin. */
export const pawOf = (S, name, f, o) => sockOf(S, name, { ...f, at: (x, y, z) => f.at(x, y, z) + 0.36 * ss(o.top - 2.6, o.top - 0.6, z) }, { tooth: 0.3, ...o });

// ==== Moflame ===========================================================================================================

export { FEET };
export const LEG = Object.fromEntries(FEET.map((n) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -0.8, FR: 0.8, BL: 0.9, BR: -0.9 }[n]; const q = n[0] === 'F' ? { hip: [4.1, -5.0, 13.2], knee: [4.9, -4.0 + d * 0.5, 7.8], ankle: [5.0, -5.4 + d, 2.8] } : { hip: [4.2, 8.0, 13.2], knee: [5.5, 6.0 + d * 0.5, 8.0], ankle: [5.3, 9.4 + d, 2.8] }; return [n, Object.fromEntries(Object.entries(q).map(([k, p]) => [k, [o * p[0], p[1], p[2]]]))]; }));
export const PIVOT = [0, 1.8, 15];
export const HEAD = { at: [0, -10.4, 27.4], pitch: 0, k: 2.3 };
const H = headFrame(HEAD); const hl = H.back;
const HF = (() => {
  const f = field([-5.0, -5.6, -4.6], [5.0, 4.8, 4.6], 0.115);
  f.add(ell([3.25, 3.0, 2.85], [0, 0.4, 0.4])); f.add(both(ell([1.7, 1.7, 1.4], [1.7, -0.4, -0.95])), 1.0); f.add(ell([2.6, 2.4, 2.0], [0, 0.9, -1.0]), 1.0);
  f.add(cone([0, -1.5, -0.75], [0, -3.15, -1.0], 1.7, 1.12), 1.0); f.add(both(ell([0.7, 0.8, 0.55], [0.5, -3.45, -0.95])), 0.35); f.add(both(cone([0.7, -2.5, 1.15], [2.3, -1.6, 1.75], 0.5, 0.42)), 0.6);
  return f;
})();
const lipZ = (x, y) => -1.4 + 0.2 * Math.min(1.7, Math.abs(x)) ** 2 - 0.02 * (y + 4);
const ER = [2.05, 2.2];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [1.68, 0.32], { sink: 0.05, side: 0.8, tilt: 8 })]));
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k * 0.92, 0.2, ER[1] / HEAD.k * 0.92], EYES[s].local.at, EYES[s].local.axes), 0.3);
export const JAW = { hinge: [-0.8, -1.45], open: 24 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 1.35, yc: -2.0, yb: -1.4, dome: [0.42, 0.4], wall: 0.28 });
for (const [a, b, c, w] of [[[2.6, -0.6, -0.4], [3.5, 0.5, -0.7], [4.0, 1.9, -0.6], 1.0], [[2.3, -0.9, -1.2], [3.3, 0, -1.8], [3.8, 1.3, -2.1], 1.0], [[1.8, -0.9, -1.8], [2.5, -0.3, -2.6], [2.9, 0.6, -3.1], 0.85]]) HF.add(both(hair([a, b, c], w, [0.75, -0.8, 0.15], 2.0, 0.95)), 0.35);
// the back of the skull: broad locks that lie down over the nape like shingles, the lowest first
const NAPE = [[0.2, 3.1, -1.0, 0.05, 2.4, 1.3], [1.5, 2.7, -1.0, 0.35, 2.3, 1.25], [-1.4, 2.8, -1.0, -0.3, 2.3, 1.25], [2.6, 1.6, -0.6, 0.5, 2.3, 1.2], [-2.6, 1.6, -0.6, -0.5, 2.3, 1.2], [0.9, 3.2, 0.3, 0.2, 2.8, 1.4], [-0.8, 3.2, 0.4, -0.2, 2.8, 1.4], [2.3, 2.4, 0.6, 0.45, 2.7, 1.3], [-2.3, 2.4, 0.6, -0.45, 2.7, 1.3], [0.1, 3.0, 1.5, 0, 3.0, 1.45], [1.5, 2.6, 1.7, 0.3, 2.9, 1.4], [-1.5, 2.6, 1.7, -0.3, 2.9, 1.4], [2.6, 1.5, 1.6, 0.5, 2.7, 1.25], [-2.6, 1.5, 1.6, -0.5, 2.7, 1.25]];

const TAIL = [[0, 8.8, 17.8], [1.4, 14.0, 19.8], [5.0, 18.4, 20.8], [9.4, 21.8, 22.8], [13.8, 24.2, 24.4], [17.4, 25.4, 27.4], [18.0, 25.8, 32.0]];
const MANE = [[0, -6.4, 31.0], [1.2, -3.0, 32.8], [3.8, 0.2, 33.2], [7.0, 3.0, 34.8], [9.8, 4.8, 36.8], [10.4, 5.6, 40.0]];
export const J = {
  body: [0, 3.4, 15.4], chest: [0, -3.6, 16.6], head: [0, -7.4, 22.4], jaw: H.p([0, ...JAW.hinge]), eye: { L: EYES.L.at, R: EYES.R.at }, ear: { L: H.p([2.7, 0.2, 1.1]), R: H.p([-2.7, 0.2, 1.1]) }, tuft: H.p([0, -0.6, 2.4]),
  ruffC: [0, -9.6, 20.0], tail: [0, 1, 2, 3].map((i) => spline(TAIL, (i / 4) * 0.9)), mane: [0, 1, 2].map((i) => spline(MANE, (i / 3) * 0.9)),
};
const only = (j) => () => [[j, 1]];
const bodyW = skinBy([
  ['body', ell([5.4, 6.0, 5.4], [0, 6.0, 16.0])], ['chest', ell([5.8, 6.2, 6.0], [0, -4.2, 16.8])], ['chest', cone([0, -5.6, 19], [0, -8.0, 23], 4.4, 3.8)],
  ...FEET.flatMap((n) => [[`leg${n}`, cone(add(LEG[n].hip, [0, 0, -1.2]), LEG[n].knee, 2.9, 2.5)], [`shin${n}`, cone(LEG[n].knee, add(LEG[n].ankle, [0, 0, 1.4]), 2.3, 2.0)], [`foot${n}`, ell([2.3, 2.5, 1.8], add(LEG[n].ankle, [0, -0.4, -1.4]))]]),
], 2.0);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(4471);
  const f = body(S, R); bib(S, R, f); head(S); face(S); tufts(S); fires(S);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

function body(S, R) {
  const f = field([-10.4, -14, 1.2], [10.4, 16, 27.4], 0.23);
  f.add(ell([5.5, 6.0, 5.4], [0, 5.8, 16.2])); f.add(ell([5.9, 6.4, 6.2], [0, -3.8, 16.8]), 2.6); f.add(cone([0, -5.4, 19.4], [0, -8.4, 24.4], 4.9, 4.2), 1.8);
  for (const n of FEET) { const q = LEG[n]; const F = n[0] === 'F'; f.add(ell(F ? [3.0, 3.6, 4.2] : [3.4, 4.6, 4.8], add(q.hip, [0, F ? 0 : -0.2, -0.4])), 1.0); f.add(cone(q.hip, q.knee, F ? 3.1 : 3.8, 2.7), 0.9); f.add(cone(q.knee, q.ankle, 2.6, 2.2), 0.7); }
  pelt(f, [1, -1].flatMap((o) => [[5.6, 11.0, 17.0, 0, 0.6, -0.8, 5.0, 2.0], [6.4, 1.6, 13.4, 0, 0.9, -0.5, 5.0, 1.8], [6.6, -6.6, 16.0, 0, 0.5, -1, 4.6, 1.8]].map(([x, y, z, dx, dy, dz, L, W]) => [[x * o, y, z], [dx * o, dy, dz], L, W])), { k: 0.9, flat: 3, lift: 0.7 });
  const hot = (p) => 0.2 * ss(9, 2, Math.hypot(p[0] * 0.8, p[1] - 9.6, (p[2] - 19.6) * 1.1));
  S.surface('body', f, { tris: 3200, crease: 1.3, ao: 0.4, colour: 1.0, error: 0.03, whole: true, skin: bodyW, paint: (p, n, { cav, ridge }) => ({ m: 'coat', s: 0.6 + 0.14 * n[2] - 0.55 * cav + 0.12 * (ridge - 0.25) + hot(p) - 0.12 * ss(0, -0.9, n[2]) + 0.03 * Math.sin(p[1] * 2.3 + 1.6 * Math.sin(p[2])) }) });
  const X = (o, l) => l.map(([x, y, z]) => [x * o, y, z]);
  for (const o of [1, -1]) stripes(S, `stripe ${o}`, f, [
    [X(o, [[7.4, -4.4, 11.0], [7.4, -5.6, 9.6], [7.2, -6.4, 8.4]]), 1.1, 'coat', 0.96, 1], [X(o, [[7.4, 6.0, 17.6], [8.0, 6.4, 15.0], [8.0, 6.8, 12.8]]), 1.9, 'coat', 0.94, 1],
    [X(o, [[1.4, -1.0, 23.0], [4.6, -1.4, 21.2], [6.6, -2.6, 18.4], [7.2, -4.6, 16.2], [7.0, -7.0, 15.4]]), 0.8], [X(o, [[1.2, 1.6, 22.4], [4.4, 1.4, 20.6], [6.2, 0.6, 17.6], [7.0, -0.8, 14.6], [7.4, -3.6, 12.2]]), 0.95], [X(o, [[1.6, 4.4, 22.0], [4.2, 4.4, 20.4], [5.8, 4.0, 18.0]]), 0.6], [X(o, [[7.6, -1.8, 10.8], [7.4, -4.4, 9.4], [6.4, -7.0, 8.0], [4.2, -7.6, 7.2]]), 0.75], [X(o, [[7.4, -2.2, 8.2], [7.2, -4.2, 7.0], [6.0, -6.8, 6.0]]), 0.5],
    [X(o, [[4.6, 11.4, 18.4], [6.6, 9.4, 17.2], [7.8, 7.4, 16.6]]), 0.65], [X(o, [[6.0, 12.0, 15.4], [7.6, 9.6, 14.2], [8.2, 7.8, 14.0]]), 0.6], [X(o, [[7.4, 3.4, 17.0], [8.0, 4.2, 14.2], [8.0, 6.0, 11.6]]), 0.6],
  ], { skin: bodyW });
  for (const [i, n] of FEET.entries()) { const q = LEG[n]; pawOf(S, `paw ${n}`, f, { at: q.ankle, knee: q.knee, top: 5.6, turn: Math.sign(q.hip[0]) * 8, size: 1.32, seed: i * 1.7, tris: 520, m: 'coat', tone: 0.2, skin: (p) => { const w = ss(3.9, 2.2, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; } }); }
  // cream feathers: behind the elbows, and down the back of the thighs and the hocks
  for (const o of [1, -1]) {
    feathers(S, `elbow ${o}`, f, [[6.4, -1.8, 13.0, [0.2, 0.7, -1], 4.6, 1.5], [7.2, -1.8, 10.8, [0.25, 0.6, -1], 4.4, 1.4], [5.4, -1.2, 11.0, [0, 0.7, -1], 4.4, 1.4], [6.6, -1.6, 8.8, [0.15, 0.5, -1], 3.6, 1.2]].map(([x, y, z, d, L, W]) => [x * o, y, z, [d[0] * o, d[1], d[2]], L, W]), R, { skin: bodyW });
    feathers(S, `hock ${o}`, f, [[7.6, 9.4, 12.8, [0.15, 0.7, -1], 5.4, 1.8], [5.8, 11.8, 13.0, [0.05, 0.6, -1], 5.6, 1.8], [3.6, 12.0, 12.2, [-0.1, 0.5, -1], 5.0, 1.7], [8.0, 8.4, 10.4, [0.1, 0.6, -1], 4.8, 1.6], [6.6, 10.6, 10.0, [0, 0.6, -1], 4.8, 1.7], [7.6, 6.2, 9.8, [0.1, 0.5, -1], 4.0, 1.4], [4.2, 10.6, 9.8, [-0.1, 0.5, -1], 4.6, 1.5], [6.0, 10.8, 7.6, [0, 0.4, -1], 3.4, 1.4]].map(([x, y, z, d, L, W]) => [x * o, y, z, [d[0] * o, d[1], d[2]], L, W]), R, { skin: bodyW });
  }
  return f;
}

/** The bib: rows of split cream locks from cheek to cheek, longest on the breast. */
function bib(S, R, bodyF) {
  const f = field([-9.4, -15, 9], [9.4, 1, 27], 0.3); f.add(ell([5.8, 4.4, 5.0], [0, -7.8, 20.2])); f.add(ell([4.0, 2.6, 4.6], [0, -9.8, 17.2]), 2.2); const on = merged(f, bodyF);
  const skin = (p) => { const k = ss(-6.4, -9.4, p[1]) * ss(23, 18.5, p[2]); return [['ruffC', k], ['chest', 1 - k]]; };
  S.surface('bib mass', f, { tris: 600, error: 0.1, crease: 1.2, ao: 0.4, skin, paint: (p, n, { cav }) => ({ m: 'cream', s: 0.5 - 0.3 * cav + 0.08 * n[2] }) });
  const o = { c: [0, -7.4], r: [6.0, 5.2], skin, m: 'cream' };
  collar(S, 'bib low', on, R, { ...o, z: 17.0, n: 7, L: 5.6, W: 1.7, a0: -80, a1: 80, tone: -0.12 }); collar(S, 'bib mid', on, R, { ...o, z: 19.4, n: 9, L: 6.0, W: 1.75, a0: -105, a1: 105, tone: -0.03 }); collar(S, 'bib top', on, R, { ...o, z: 22.4, n: 10, L: 5.4, W: 1.65, a0: -120, a1: 120, tone: 0.05 });
}

/** Where the face is cream, below 0: the jaw and a band that climbs along the cheek to under the ear. */
const creamAt = (p) => { const x = Math.abs(p[0]); const edge = -1.62 + 0.42 * ss(0.5, 1.5, x) + 0.62 * ss(1.2, 3.2, x) + 0.05 * Math.sin(x * 5 + p[1] * 4); return Math.max(p[2] - edge, p[1] - 1.8); };
function head(S) {
  shingles(S, H, MOUTH.F0, NAPE, { m: 'coat', tone: 0.2, lift: 0.35, skin: only('head') });
  S.surface('head', HF, { place: H, tris: 3600, crease: 0.75, ao: 0.32, colour: 2.2, error: 0.022, whole: true, skin: (p) => MOUTH.weights(hl(p)), paint: (p, n, q) => { const inn = MOUTH.inside(p); if (inn) return inn; const c = creamAt(MOUTH.jaw(p)); const s = 0.62 + 0.16 * n[2] - 0.55 * q.cav + 0.14 * (q.ridge - 0.25); return c < 0 ? { m: 'cream', s: 0.84 + 0.12 * n[2] - 0.5 * q.cav } : { m: 'coat', s }; } });
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -2.55, -1.86], tongueR: [0.76, 1.15, 0.24], teeth: [['fang', 0.9, -3.15, 0.5, 1, 0.36], ['tooth', 0.72, -3.2, 0.4, 0, 0.36]], lip: lipZ });
  MOUTH.seam(S, H, { reach: 1.35, lip: lipZ }); MOUTH.nose(S, H, { at: [0, -4.15, -0.5], r: [0.52, 0.36, 0.34] });
  for (const s of SIDES) { const o = sideOf(s); foxEar(S, `ear ${s}`, { root: J.ear[s], D: unit([o * 0.88, 0.14, 0.42]), F: [o * 0.3, -1, 0.35], o, joint: `ear${s}`, w: 2.5, h: 7.0, lining: 'cream', m: 'gold', tris: 480, back: 0.7 }); }
}

function face(S) {
  const look = !!process.env.LOOK;
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const lid = (x) => 1.55 + 0.28 * x;
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.85, k: 0.82, lid, joint: `eye${s}`, layers: [
      { at: [0, 0], r: ER, m: 'white', s: (x, z) => 0.95 - 0.4 * ss(0.3, 1.7, z) }, { at: [-0.2 * o, -0.08], r: [1.32, 1.62], m: 'eye', s: (x, z) => mix(0.3, 0.86, ss(0.8, -1.3, z)), rings: 4 }, { at: [-0.2 * o, 0.0], r: [0.72, 0.98], m: 'ink', s: 0.05 },
      { at: [-0.62, 0.66], r: [0.46, 0.5], m: 'white', s: 1, glow: 0.35 }, { at: [0.42, -0.72], r: [0.22, 0.24], m: 'white', s: 1, glow: 0.2 },
    ] });
    if (look) continue;
    inkLine(S, `shut ${s}`, `shut${s}`, [[-1.6, 0.0], [-0.8, -0.4], [0, -0.52], [0.8, -0.44], [1.6, -0.14]].map(([x, z]) => E.on(x * o, z - 0.2)), 0.3); inkLine(S, `happy ${s}`, `happy${s}`, [[-1.5, -0.7], [-0.85, 0.35], [0, 0.76], [0.85, 0.35], [1.5, -0.7]].map(([x, z]) => E.on(x, z - 0.1)), 0.32);
  }
}

/** The stiff tufts on the skull: rust in front, old gold behind and between. */
function tufts(S) {
  const skin = (p) => { const k = ss(31.6, 35, p[2] + 0.3 * Math.max(0, p[1] + 9)); return [['head', 1 - k], ['tuft', k]]; };
  const row = (name, m, s0, list, tris) => { const f = field([-5.2, -4.6, -2.2], [5.2, 6.4, 7.0], 0.13); const C = list.map(([a, b, c, w]) => { f.add(hair([a, b, c], w, [0, -1, 0.25], 1.7, 0.85), 0.16); return { a, L: len(sub(c, a)) }; }); S.surface(name, f, { place: H, tris, crease: 0.6, ao: 0.4, whole: true, skin, paint: (p, n, { cav, ridge }) => { const t = Math.min(...C.map((q) => len(sub(p, q.a)) / q.L)); return { m, s: s0 + 0.2 * ss(0.2, 1, t) - 0.5 * cav + 0.22 * (ridge - 0.25) + 0.12 * n[2] }; } }); };
  row('tufts', 'coat', 0.56, [[[0.1, -1.4, 1.7], [0.0, -1.7, 3.3], [0.4, -0.4, 5.5], 1.25], [[-1.1, -1.3, 1.6], [-1.4, -1.4, 3.0], [-1.5, 0, 4.7], 1.1], [[1.3, -1.3, 1.6], [1.6, -1.3, 3.0], [2.2, 0, 4.7], 1.1], [[-2.1, -0.8, 1.1], [-2.7, -0.6, 2.2], [-3.4, 0.9, 3.4], 1.0], [[2.2, -0.8, 1.1], [2.9, -0.5, 2.1], [3.7, 1.0, 3.1], 1.0]], 1100);
  row('back tufts', 'gold', 0.6, [[[-0.6, -0.4, 2.0], [-0.8, -0.1, 3.8], [-0.7, 1.5, 5.6], 1.15], [[0.9, -0.3, 2.0], [1.2, 0.1, 3.7], [1.5, 1.8, 5.2], 1.15], [[-1.9, 0.2, 1.6], [-2.5, 0.8, 2.9], [-2.9, 2.4, 3.9], 1.0], [[2.0, 0.3, 1.5], [2.7, 1.0, 2.7], [3.2, 2.8, 3.4], 1.0], [[0.1, 1.0, 2.1], [0, 2.4, 3.2], [0.3, 4.4, 3.6], 1.15]], 800);
}

function fires(S) {
  trail(S, 'tail fire', { pts: TAIL, r: [2.4, 2.3, 2.7, 2.6, 2.0, 1.2, 0.04], joint: 'tail', n: 4, parent: 'body', tris: 2300, tongues: [[0.14, 4.0, 0.9, 1.2], [0.27, 5.6, 0.8, 1.5], [0.42, 5.0, 0.7, 1.4], [0.53, 7.4, 0.7, 1.6], [0.68, 5.4, 0.5, 1.3], [0.34, 3.8, 1.2, 1.2, 0.8], [0.5, 4.2, 1.1, 1.2, -0.8], [0.62, 4.2, 1.0, 1.1, 0.7], [0.24, -3.0, 1.7, 1.1], [0.42, -3.4, 1.6, 1.3], [0.58, -3.4, 1.4, 1.1]] });
  trail(S, 'mane fire', { pts: MANE, r: [1.5, 2.0, 2.2, 1.9, 1.1, 0.04], joint: 'mane', n: 3, parent: 'head', tris: 1600, tongues: [[0.16, 3.4, 0.8, 1.1], [0.32, 5.0, 0.8, 1.3], [0.5, 4.4, 0.6, 1.2], [0.64, 4.6, 0.5, 1.0], [0.4, 3.2, 1.0, 1.0, 0.8], [0.45, 3.2, 1.0, 1.0, -0.8], [0.3, -2.4, 1.6, 0.9], [0.5, -2.6, 1.5, 1.0]] });
}
export default { build, J };

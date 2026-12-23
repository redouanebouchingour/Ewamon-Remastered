// Moblaze (Fire, Moflame grown up): the blazing hound. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: Moflame's build on longer legs: rust and brown with black stripes and orange between them, a grey band round the ribs behind the shoulder, embers glowing on the
// forelegs; a lean wedge of a head, brown above and cream along the jaw and cheeks, narrow amber eyes, a dark nose, a smile that knows; two long brown horns of stiff hair that rise
// from the brows and hold a blaze between them, white hot at its root and curling over in red; ears held out to the sides, orange within; a great cream ruff right round the neck;
// cream feathers behind elbows and hocks; the trail of fire off the back of the head; and for a tail a fan of six great feathers of flame, cream at the heart, orange, then
// red, their edges and hooked tips a deep wine; little balls of fire hang about it. The burnt ground is scenery.
// The stance is the game's: facing -Y on four paws, the fan turned to its left so that it stands open from the front as well.
import { DEG, add, both, clamp, cone, cross, dot, ell, field, len, mix, mul, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { fire } from './darkone.mjs';
import { SIDES, sideOf, skinBy } from './lib/kit.mjs';
import { collar, foxEar, glassEye, openMouth, pelt } from './lib/kit2.mjs';
import { RAMPS as PUP, feathers, pawOf, stripes, trail } from './moflame.mjs';
import { FEET, eyeFrame, hair, headFrame, inkLine, merged } from './shiveruff.mjs';

const RAMPS = {
  ...PUP,
  coat: [[0, '#2c100a'], [0.25, '#5e281a'], [0.48, '#94482c'], [0.68, '#b85c36'], [0.84, '#e0762c'], [1, '#f89a50']],
  horn: [[0, '#24120c'], [0.3, '#55301e'], [0.6, '#875638'], [0.85, '#b4825a'], [1, '#d8b088']],
  blaze: [[0, '#3c0414'], [0.18, '#7a0620'], [0.34, '#ae1412'], [0.5, '#dc420c'], [0.68, '#f98410'], [0.84, '#ffbe3c'], [1, '#fff0c0']],
  inner: [[0, '#8a3208'], [0.5, '#e07818'], [1, '#ffb248']],
  band: [[0, '#2a2220'], [0.5, '#5e5048'], [1, '#9c8c80']],
  eye: [[0, '#7a2c06'], [0.4, '#d86c10'], [0.75, '#ffac28'], [1, '#ffd878']],
};

// ==== the skeleton's numbers ==============================================================================================

export { FEET };
export const LEG = Object.fromEntries(FEET.map((n) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -1.0, FR: 1.0, BL: 1.1, BR: -1.1 }[n]; const q = n[0] === 'F' ? { hip: [4.2, -5.6, 14.6], knee: [5.0, -4.2 + d * 0.5, 8.6], ankle: [5.1, -6.0 + d, 2.9] } : { hip: [4.2, 9.6, 14.4], knee: [5.6, 7.0 + d * 0.5, 9.0], ankle: [5.3, 11.4 + d, 3.0] }; return [n, Object.fromEntries(Object.entries(q).map(([k, p]) => [k, [o * p[0], p[1], p[2]]]))]; }));
export const PIVOT = [0, 2.0, 16.4];
export const HEAD = { at: [0, -12.0, 26.6], pitch: 5, k: 2.1 };
const H = headFrame(HEAD); const hl = H.back;
const HF = (() => {
  const f = field([-4.8, -6.4, -4.6], [4.8, 4.8, 4.2], 0.11);
  f.add(ell([2.7, 2.9, 2.35], [0, 0.6, 0.35])); f.add(both(ell([1.5, 1.8, 1.4], [1.45, -0.1, -0.85])), 1.0); f.add(ell([2.3, 2.4, 1.9], [0, 1.0, -0.9]), 1.0);
  f.add(cone([0, -1.4, -0.45], [0, -4.0, -1.0], 1.62, 0.92), 0.9); f.add(both(ell([0.6, 0.75, 0.5], [0.42, -4.2, -0.95])), 0.3); f.add(both(cone([0.55, -2.8, 0.5], [2.1, -1.5, 1.32], 0.36, 0.36)), 0.45);
  return f;
})();
const lipZ = (x, y) => -1.36 + 0.24 * Math.min(1.6, Math.abs(x)) ** 2 - 0.05 * (y + 4.6);
const ER = [1.85, 1.5];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [1.4, 0.16], { sink: 0.04, side: 0.7, tilt: 18 })]));
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k * 0.95, 0.18, ER[1] / HEAD.k * 0.95], EYES[s].local.at, EYES[s].local.axes), 0.25);
export const JAW = { hinge: [-0.9, -1.4], open: 24 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 1.2, yc: -2.3, yb: -1.7, dome: [0.4, 0.38], wall: 0.26 });
for (const [a, b, c, w] of [[[2.2, -0.6, 0.0], [3.3, 0.5, -0.2], [4.2, 2.0, 0.2], 0.95], [[2.0, -0.9, -0.9], [3.1, 0.1, -1.5], [4.0, 1.5, -1.6], 1.0], [[1.6, -0.9, -1.6], [2.4, -0.3, -2.6], [3.0, 0.7, -3.3], 0.9]]) HF.add(both(hair([a, b, c], w, [0.75, -0.8, 0.15], 2.0, 0.95)), 0.35);
pelt(HF, [[2.4, 1.4, 0.8, 0.3, 0.6, -0.8, 2.4, 1.1], [-2.4, 1.4, 0.8, -0.3, 0.6, -0.8, 2.4, 1.1]].map(([x, y, z, dx, dy, dz, L, W]) => [[x, y, z], [dx, dy, dz], L, W, 0.2]), { k: 0.6, sink: 0.3, bend: 0.1, flat: 3.4 });

const MANE = [[0, -8.0, 30.0], [1.2, -4.4, 31.6], [4.0, -0.8, 32.0], [7.6, 2.2, 33.4], [10.8, 4.2, 35.4], [11.8, 5.2, 39.0]];
// the fan: in a plane turned to its left; [degrees up from level, length, girth, which way its tip hooks, how far it stands out of the plane]
const HUB = [0.4, 12.6, 18.8]; const D0 = unit([0.66, 0.75, 0]); const OUT = unit([0.75, -0.66, 0.1]);
const ray = (deg) => add(mul(D0, Math.cos(deg * DEG)), [0, 0, Math.sin(deg * DEG)]);
const BLADES = [[72, 17.5, 3.2, 1, -0.9], [51, 24.5, 4.2, 1, 0.8], [30, 22.5, 4.0, -1, -1.0], [10, 24.5, 4.1, 1, 0.9], [-9, 19.5, 3.6, -1, -0.7], [-28, 18.5, 3.0, -1, 0.7]];
const bladePts = ([a, L, , hook, off]) => { const c = (t, bend) => add(add(HUB, mul(ray(a + bend), L * t)), mul(OUT, off * Math.sin(Math.PI * Math.min(1, t * 1.1)) * 1.6)); return [add(HUB, mul(ray(a), -2.2)), c(0.24, -4 * hook), c(0.52, -7 * hook), c(0.78, 0), c(1, 13 * hook)]; };
export const EMBERS = [[63, 23.6, 1.35], [19, 26.2, 1.15], [-19, 21.6, 1.05]].map(([a, L, r], i) => ({ at: add(add(HUB, mul(ray(a), L)), mul(OUT, i % 2 ? 1.6 : -1.2)), r }));
export const J = {
  body: [0, 4.4, 16.6], chest: [0, -4.0, 18.0], head: [0, -8.8, 22.6], jaw: H.p([0, ...JAW.hinge]), eye: { L: EYES.L.at, R: EYES.R.at }, ear: { L: H.p([2.2, 0.5, 0.9]), R: H.p([-2.2, 0.5, 0.9]) }, crown: H.p([0, -0.9, 1.8]), crown2: H.p([0, -0.1, 4.4]),
  ruffC: [0, -10.6, 20.4], ruffS: { L: [5.6, -6.6, 20.0], R: [-5.6, -6.6, 20.0] }, fan: HUB, fanU: add(HUB, mul(ray(48), 5)), fanM: add(HUB, mul(ray(12), 5)), fanD: add(HUB, mul(ray(-20), 5)), mane: [0, 1, 2].map((i) => spline(MANE, (i / 3) * 0.9)), ember: EMBERS.map((e) => e.at),
};
const only = (j) => () => [[j, 1]];
const bodyW = skinBy([
  ['body', ell([5.2, 6.8, 5.4], [0, 7.0, 17.2])], ['chest', ell([5.8, 6.8, 6.4], [0, -4.6, 18.0])], ['chest', cone([0, -6.4, 20], [0, -9.4, 23], 4.2, 3.6)],
  ...FEET.flatMap((n) => [[`leg${n}`, cone(add(LEG[n].hip, [0, 0, -1.2]), LEG[n].knee, 2.9, 2.5)], [`shin${n}`, cone(LEG[n].knee, add(LEG[n].ankle, [0, 0, 1.4]), 2.3, 2.0)], [`foot${n}`, ell([2.3, 2.6, 1.8], add(LEG[n].ankle, [0, -0.4, -1.4]))]]),
], 2.0);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(903);
  const f = body(S, R); ruff(S, R, f); head(S); face(S); crown(S); fan(S); embers(S);
  trail(S, 'mane fire', { pts: MANE, r: [1.6, 2.1, 2.4, 2.1, 1.2, 0.04], joint: 'mane', n: 3, parent: 'head', tris: 1500, tongues: [[0.16, 3.6, 0.8, 1.2], [0.32, 5.2, 0.8, 1.4], [0.5, 4.6, 0.6, 1.3], [0.64, 5.0, 0.5, 1.1], [0.4, 3.2, 1.0, 1.0, 0.8], [0.45, 3.2, 1.0, 1.0, -0.8], [0.3, -2.4, 1.6, 0.9], [0.5, -2.8, 1.5, 1.0]] });
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

function body(S, R) {
  const f = field([-10.6, -15, 1.2], [10.6, 18.6, 27.6], 0.24);
  f.add(ell([5.3, 6.6, 5.5], [0, 7.2, 17.2])); f.add(ell([5.9, 6.8, 6.6], [0, -4.4, 17.8]), 2.6); f.add(ell([4.6, 6, 4.6], [0, 2, 16.4]), 2.0); f.add(cone([0, -6.4, 20.0], [0, -9.8, 24.0], 4.7, 3.9), 1.8);
  for (const n of FEET) { const q = LEG[n]; const F = n[0] === 'F'; f.add(ell(F ? [3.0, 3.8, 4.8] : [3.4, 5.0, 5.2], add(q.hip, [0, F ? 0 : -0.4, -0.4])), 1.0); f.add(cone(q.hip, q.knee, F ? 3.1 : 3.9, 2.7), 0.9); f.add(cone(q.knee, q.ankle, 2.6, 2.15), 0.7); }
  pelt(f, [1, -1].flatMap((o) => [[5.4, 13.0, 18.0, 0, 0.6, -0.8, 5.4, 2.0], [6.2, 2.0, 14.4, 0, 0.9, -0.5, 5.4, 1.8]].map(([x, y, z, dx, dy, dz, L, W]) => [[x * o, y, z], [dx * o, dy, dz], L, W])), { k: 0.9, flat: 3, lift: 0.7 });
  const hot = (p) => 0.22 * ss(10, 2, Math.hypot(p[0] * 0.8, p[1] - 9.4, (p[2] - 20.6) * 1.1));
  S.surface('body', f, { tris: 3400, crease: 1.3, ao: 0.4, colour: 1.0, error: 0.03, whole: true, skin: bodyW, paint: (p, n, { cav, ridge }) => ({ m: 'coat', s: 0.58 + 0.14 * n[2] - 0.55 * cav + 0.12 * (ridge - 0.25) + hot(p) - 0.12 * ss(0, -0.9, n[2]) + 0.03 * Math.sin(p[1] * 2.3 + 1.6 * Math.sin(p[2])) }) });
  const X = (o, l) => l.map(([x, y, z]) => [x * o, y, z]);
  for (const o of [1, -1]) stripes(S, `stripe ${o}`, f, [
    [X(o, [[7.4, -4.8, 12.6], [7.4, -6.2, 11.0], [7.2, -7.0, 9.8]]), 1.15, 'coat', 0.94, 1], [X(o, [[7.4, 7.4, 19.4], [8.0, 8.0, 16.6], [8.0, 8.4, 14.0]]), 2.0, 'coat', 0.92, 1],
    [X(o, [[1.4, -1.8, 24.6], [4.6, -2.0, 22.8], [6.6, -3.0, 20.0], [7.2, -5.0, 17.6], [7.0, -7.6, 16.6]]), 0.85], [X(o, [[7.2, -2.6, 17.0], [7.6, -3.4, 14.4], [7.2, -5.8, 12.8]]), 0.7], [X(o, [[7.6, -2.6, 11.6], [7.4, -5.4, 10.4], [6.4, -8.0, 9.2], [4.4, -8.8, 8.2]]), 0.72], [X(o, [[7.4, -2.8, 9.0], [7.2, -5.0, 7.8], [6.0, -7.6, 6.8]]), 0.5],
    [X(o, [[4.2, 13.4, 20.4], [6.4, 11.4, 18.8], [7.8, 9.2, 18.4]]), 0.7], [X(o, [[5.8, 14.0, 17.0], [7.6, 11.4, 15.8], [8.2, 9.4, 15.6]]), 0.65], [X(o, [[7.0, 4.6, 19.0], [7.8, 5.2, 16.0], [8.0, 7.0, 13.0]]), 0.62], [X(o, [[2.0, 6.0, 23.0], [4.4, 6.0, 21.6], [5.8, 5.6, 19.6]]), 0.55],
    [X(o, [[0.0, 1.6, 23.0], [2.8, 1.5, 22.4], [5.0, 1.2, 20.0], [5.8, 0.8, 17.0], [5.4, 0.2, 13.8]]), 0.62, 'band', 0.6, 1],
    [X(o, [[7.6, -5.6, 11.8], [7.4, -6.3, 10.9], [7.2, -6.7, 10.0]]), 0.5, 'blaze', 0.86, 1], [X(o, [[6.8, -6.2, 6.6], [6.9, -6.4, 6.0], [6.7, -6.6, 5.4]]), 0.3, 'blaze', 0.72, 1],
  ], { skin: bodyW });
  for (const [i, n] of FEET.entries()) { const q = LEG[n]; pawOf(S, `paw ${n}`, f, { at: q.ankle, knee: q.knee, top: 5.8, turn: Math.sign(q.hip[0]) * 8, size: 1.34, seed: i * 1.7, tris: 520, m: 'coat', tone: 0.18, skin: (p) => { const w = ss(4.0, 2.3, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; } }); }
  for (const o of [1, -1]) {
    feathers(S, `elbow ${o}`, f, [[6.2, -1.8, 14.6, [0.2, 0.8, -1], 5.4, 1.7], [7.2, -2.0, 12.2, [0.25, 0.7, -1], 5.4, 1.6], [5.2, -1.4, 12.4, [0, 0.8, -1], 5.2, 1.6], [6.8, -2.0, 9.8, [0.15, 0.6, -1], 4.2, 1.4]].map(([x, y, z, d, L, W]) => [x * o, y, z, [d[0] * o, d[1], d[2]], L, W]), R, { skin: bodyW });
    feathers(S, `hock ${o}`, f, [[7.8, 11.0, 14.6, [0.2, 0.8, -0.9], 6.6, 2.0], [6.0, 13.6, 14.6, [0.1, 0.8, -0.9], 7.2, 2.0], [3.6, 13.8, 13.6, [-0.1, 0.6, -1], 6.0, 1.8], [8.0, 9.8, 11.8, [0.15, 0.7, -1], 5.8, 1.8], [6.6, 12.2, 11.2, [0.05, 0.8, -0.9], 6.2, 1.9], [7.6, 7.4, 11.0, [0.1, 0.5, -1], 4.6, 1.5], [4.2, 12.4, 10.8, [-0.1, 0.6, -1], 5.2, 1.7], [6.0, 12.8, 8.6, [0, 0.7, -0.8], 4.4, 1.6]].map(([x, y, z, d, L, W]) => [x * o, y, z, [d[0] * o, d[1], d[2]], L, W]), R, { skin: bodyW });
  }
  return f;
}

/** The ruff: rows of split cream locks right round the neck, longest on the breast. */
function ruff(S, R, bodyF) {
  const f = field([-10, -17, 10], [10, 4, 28], 0.3); f.add(ell([6.2, 5.2, 5.0], [0, -8.2, 21.4])); f.add(ell([4.2, 2.8, 4.8], [0, -11.0, 18.0]), 2.2); const on = merged(f, bodyF);
  const skin = (p) => { const front = ss(-9.0, -11.4, p[1]) * ss(23, 18.5, p[2]); const sd = ss(3.2, 6.8, Math.abs(p[0])) * (1 - front); const o = p[0] > 0 ? 'L' : 'R'; return [['ruffC', front], [`ruff${o}`, sd], ['chest', Math.max(0, 1 - front - sd)]]; };
  S.surface('ruff mass', f, { tris: 600, error: 0.1, crease: 1.2, ao: 0.4, skin, paint: (p, n, { cav }) => ({ m: 'cream', s: 0.46 - 0.3 * cav + 0.08 * n[2] }) });
  const o = { c: [0, -8.2], r: [6.4, 5.8], skin, m: 'cream' };
  collar(S, 'ruff low', on, R, { ...o, z: 17.6, n: 8, L: 6.4, W: 1.8, a0: -100, a1: 100, tone: -0.16 }); collar(S, 'ruff mid', on, R, { ...o, z: 20.2, n: 11, L: 6.8, W: 1.85, tone: -0.06 }); collar(S, 'ruff top', on, R, { ...o, z: 24.6, n: 12, L: 6.2, W: 1.8, tone: 0.04 });
}

/** Where the face is cream, below 0: chin, lips and cheeks, up to under the eye. */
const creamAt = (p) => { const x = Math.abs(p[0]); const edge = -1.05 + 0.5 * ss(-3.6, -2.0, p[1]) * ss(0.6, 1.5, x) + 0.4 * ss(1.4, 2.8, x) + 0.05 * Math.sin(x * 5 + p[1] * 4); return Math.max(p[2] - edge, p[1] - 2.0); };
function head(S) {
  S.surface('head', HF, { place: H, tris: 3400, crease: 0.7, ao: 0.32, colour: 2.2, error: 0.02, whole: true, skin: (p) => MOUTH.weights(hl(p)), paint: (p, n, q) => { const inn = MOUTH.inside(p); if (inn) return inn; if (creamAt(MOUTH.jaw(p)) < 0) return { m: 'cream', s: 0.8 + 0.12 * n[2] - 0.5 * q.cav }; return { m: 'coat', s: 0.56 + 0.16 * n[2] - 0.55 * q.cav + 0.16 * (q.ridge - 0.25) + 0.14 * ss(1.0, 0.2, Math.abs(p[0])) * ss(-1.6, -3, p[1]) }; } });
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -3.0, -1.78], tongueR: [0.64, 1.25, 0.22], teeth: [['fang', 0.78, -3.75, 0.55, 1, 0.36], ['tooth', 0.62, -3.8, 0.42, 0, 0.34], ['back fang', 0.96, -3.0, 0.32, 1, 0.26]], lip: lipZ });
  MOUTH.seam(S, H, { reach: 1.2, lip: lipZ }); MOUTH.nose(S, H, { at: [0, -4.88, -0.62], r: [0.5, 0.36, 0.34] });
  for (const s of SIDES) {
    const o = sideOf(s); foxEar(S, `ear ${s}`, { root: J.ear[s], D: unit([o * 0.86, 0.16, 0.46]), F: [o * 0.3, -1, 0.35], o, joint: `ear${s}`, w: 2.3, h: 7.6, lining: 'inner', m: 'horn', tris: 480, back: 0.6 });
    // the horn of stiff hair: from the inner corner of the brow up and out, flat, keeled, ending in a point
    S.sweep(`horn ${s}`, { pts: [[0.5, -2.5, 0.7], [0.85, -2.0, 1.7], [1.4, -1.1, 3.1], [1.95, -0.2, 4.7], [2.3, 0.8, 6.2]].map(([x, y, z]) => H.p([x * o, y, z])), seg: 14, sides: 6, round: 0.45, up: unit([o * 0.35, -0.9, 0.45]), whole: true, ao: 0.35, width: (t) => 1.55 * (t < 0.45 ? mix(0.4, 1, ss(0, 0.45, t)) : (1 - ((t - 0.45) / 0.55) ** 1.5)) + 0.04, thick: (t) => 1.15 * (1 - t ** 2) + 0.04, paint: ({ t, side, top }) => ({ m: 'horn', s: 0.5 + 0.3 * ss(0.2, -0.9, side * o) * (top > 0 ? 1 : 0.4) + 0.12 * t + 0.05 * Math.sin(t * 30 + side * 3) - (top < -0.2 ? 0.16 : 0) }), skin: only('head') });
  }
}

function face(S) {
  const look = !!process.env.LOOK;
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const lid = (x) => 0.8 + 0.26 * x;
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.62, k: 0.85, lid, joint: `eye${s}`, layers: [
      { at: [0, 0], r: ER, m: 'white', s: (x, z) => 0.92 - 0.3 * ss(0.1, 0.8, z) }, { at: [-0.12 * o, -0.02], r: [1.12, 1.3], m: 'eye', s: (x, z) => mix(0.4, 0.95, ss(0.5, -0.8, z)), glow: 0.16, rings: 4 }, { at: [-0.12 * o, 0], r: [0.48, 0.8], m: 'ink', s: 0.04 }, { at: [-0.5, 0.3], r: [0.32, 0.32], m: 'white', s: 1, glow: 0.35 },
    ] });
    if (look) continue;
    inkLine(S, `shut ${s}`, `shut${s}`, [[-1.4, 0.0], [-0.7, -0.3], [0, -0.4], [0.7, -0.34], [1.4, -0.1]].map(([x, z]) => E.on(x * o, z - 0.1)), 0.26); inkLine(S, `happy ${s}`, `happy${s}`, [[-1.35, -0.5], [-0.75, 0.25], [0, 0.52], [0.75, 0.25], [1.35, -0.5]].map(([x, z]) => E.on(x, z - 0.1)), 0.28);
  }
}

/** The blaze between the horns: white hot where it leaves the brow, curling over in red. */
function crown(S) {
  const L = (k, ...l) => ({ pts: l.map((q) => H.p(q)), r: [0.7, 1, 0.66, 0.02].map((v) => v * k) }); const z0 = H.p([0, 0, 1.6])[2];
  fire(S, 'crown', [
    { pts: [[0, -2.7, 0.35], [0, -2.0, 1.9], [0.25, -1.0, 4.0], [-0.35, 0.0, 6.0], [0.8, 0.6, 8.2]].map(H.p), r: [0.4, 1.9, 2.2, 1.4, 0.04] }, L(1.5, [-0.4, -1.2, 1.6], [-1.0, -0.6, 3.2], [-0.7, 0.2, 4.7], [-1.8, 0.8, 6.4]), L(1.5, [0.4, -1.0, 1.6], [1.0, -0.2, 3.2], [0.9, 0.8, 4.6], [1.9, 1.6, 6.0]), L(1.4, [0, 0.2, 1.9], [0.2, 1.3, 3.2], [-0.2, 2.2, 4.2], [0.4, 3.4, 5.4]), L(1.0, [-0.3, -1.6, 2.4], [-0.5, -1.5, 3.8], [-0.2, -1.0, 4.8], [-0.7, -0.6, 6.2]),
  ], { m: 'blaze', tris: 1500, h: 0.25, soft: 0.9, soften: 0.7, N: 14, top: 0.94, tip: 0.76, edge: 0.4, glow: 0.3, skin: (p) => { const b = ss(z0 + 3.4, z0 + 7.6, p[2]); return [['crown1', 1 - b], ['crown2', b]]; } });
}

/** The fan of flame feathers. */
function fan(S) {
  const f = field(add(HUB, [-6, -6, -17]), add(HUB, [25, 26, 27.5]), 0.34); const N = 20; const all = [];
  /** A flat feather of flame grown into the field: `r` its half width along `pts`, `flat` times thinner across OUT. */
  const blade = (pts, W, k, big) => { const c = Array.from({ length: N + 1 }, (_, i) => ({ p: spline(pts, i / N), r: W * spline1([0.5, 0.92, 1.06, 0.74, 0.02], i / N) + 0.04 })); all.push({ c, big, W }); const R0 = W * 1.1; f.add({ lo: [0, 1, 2].map((q) => Math.min(...c.map((a) => a.p[q])) - R0), hi: [0, 1, 2].map((q) => Math.max(...c.map((a) => a.p[q])) + R0), d: (x, y, z) => { let m = 1e9; for (let i = 0; i < N; i++) { const e = seg(c[i], c[i + 1], [x, y, z]); if (e.d < m) m = e.d; } return m * 0.55; } }, k); };
  const seg = (a, b, p) => { const v = sub(b.p, a.p); const t = clamp(dot(sub(p, a.p), v) / dot(v, v)); const q = sub(p, add(a.p, mul(v, t))); const h = dot(q, OUT); const l = len(q); const r = mix(a.r, b.r, t); const e = Math.sqrt(Math.max(0, l * l - h * h) + h * h * 5.5); return { d: e - r, t, x: dot(q, unit(cross(v, OUT))) / (r + 0.2) }; };
  BLADES.forEach((B, i) => { const pts = bladePts(B); blade(pts, B[2], 0.5, i); const side = i % 2 ? 1 : -1; const dir = unit(sub(pts[4], pts[2])); const up = cross(dir, OUT); for (const [u, o, l] of [[0.46, side, 0.4], [0.6, -side, 0.34]]) { const a = spline(pts, u); const q = (f1, s1) => add(add(a, mul(dir, B[1] * l * f1)), mul(up, o * B[2] * s1)); blade([a, q(0.35, 0.62), q(0.7, 0.95), q(1, 1.6)], B[2] * 0.42, 0.3, i); } });
  const find = (p) => { let m = 1e9; let o = null; for (const { c, big, W } of all) for (let i = 0; i < c.length - 1; i++) { const e = seg(c[i], c[i + 1], p); if (e.d < m) { m = e.d; o = { u: (i + e.t) / N, x: e.x, big, side: W < BLADES[big][2] * 0.9 }; } } return o; };
  const at = (p) => len(sub(p, HUB)); const ang = (p) => { const q = sub(p, HUB); return Math.atan2(q[2], dot(q, D0)) / DEG; };
  S.surface('fan', f, { tris: 4600, ao: 0.1, occludes: false, whole: true, colour: 1.7, error: 0.015, crease: 0.9,
    skin: (p) => { const a = ang(p); const k = ss(2.5, 9, at(p)); const u = ss(16, 34, a); const d = ss(2, -10, a); return [['fan', 1 - k], ['fanU', k * u], ['fanD', k * d], ['fanM', k * (1 - u) * (1 - d)]]; },
    paint: (p, _n, { cav }) => { const q = find(p); const r = at(p) / BLADES[q.big][1]; const x = Math.min(1, Math.abs(q.x)); const vein = 0.12 * Math.sin(q.x * 8 + q.big * 2 + r * 2.5) * ss(1, 0.6, x); const s = 0.98 - 0.52 * ss(0.12, 1.0, r) - 0.62 * ss(0.4, 0.96, x) * ss(0.1, 0.42, r) - 0.2 * ss(0.8, 1, r) - (q.side ? 0.1 : 0) - 0.3 * cav + vein * ss(0.12, 0.4, r); return { m: 'blaze', s: Math.max(0.04, s), glow: 0.3 * ss(0.5, 0.9, s) }; } });
}

/** Balls of fire that hang about the fan, each with a small tail of flame. */
function embers(S) {
  EMBERS.forEach(({ at, r }, i) => { const d = unit(add(mul(D0, 0.5), [0, 0, 0.9])); const q = (a, b) => add(at, add(mul(d, a * r), mul(cross(d, OUT), b * r))); fire(S, `ember ${i}`, [{ pts: [q(-0.5, 0), q(0.2, 0), q(1.1, 0.25), q(2.3, -0.2)], r: [r * 0.95, r, r * 0.5, 0.04] }, { pts: [q(0, -0.4), q(0.8, -0.8), q(1.7, -0.7)], r: [r * 0.6, r * 0.45, 0.04] }], { m: 'blaze', tris: 170, h: 0.24, soft: 0.5, top: 0.84, tip: 0.7, edge: 0.42, glow: 0.3, skin: only(`ember${i + 1}`) }); });
}
export default { build, J };

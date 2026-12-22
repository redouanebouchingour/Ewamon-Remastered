// Hollowolf (Dark / Psychic, Veilpup grown, Hollowmane to come): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a lean wolf upright on bent hind legs; the same black band over the eyes, its ends now knotted and flying behind, the same single cyan eye; a
// longer muzzle with a long row of teeth in the grin; thin ears swept back; a mane that has run wild: up off the brow, back over the shoulders in hooked licks
// and down past the waist, white over lilac; a purple scarf wound high round the neck with a torn hem and a red orb pinned to it, a tuft of navy fur
// under it; long navy arms with fur at the elbows, one hand open and raised, the other hooked at the hip; three orbs adrift round the raised one: a red
// swirl, a violet vortex with a black heart, a blue star; near-black legs with pale claws, and a great black brush whose end burns white, blue at the edge.
// The stance is the game's: facing -Y, planted, the open hand on its right. Band, hands, feet, mane and brush are Veilpup's.
import { across, add, both, cone, dot, ell, field, lerp3, mix, mul, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, decal, lockOf, sideOf, skinBy } from './lib/kit.mjs';
import { collar, eyeFrame, foxEar, hair, headFrame, merged, openMouth, pelt, shag } from './shiveruff.mjs';
import { RAMPS as PUP, band, brush, claws, fingerPivot, handAxes, maneRow, oneEye, wolfFoot } from './veilpup.mjs';

const RAMPS = { ...PUP, star: [[0, '#0a2c98'], [0.5, '#1468dc'], [0.8, '#2ab0fa'], [1, '#a8f0ff']], violetGlow: [[0, '#2a0c78'], [0.4, '#6a34dc'], [0.75, '#a274fc'], [1, '#e4d4ff']], edge: [[0, '#1c5cc0'], [0.5, '#3e94ec'], [1, '#a4dcff']] };

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
export const J = {
  body: [0, 0.8, 12.4], chest: [0, 0, 17.4], head: [0, -1.4, 22.0],
  hip: lr([2.6, 0.8, 12.4]), knee: lr([5.6, -3.4, 8.8], 0.5), ankle: lr([6.0, 1.8, 4.2], 0.8),
  shoulder: lr([4.4, -0.2, 19.6]), elbow: { L: [8.6, 0.4, 15.6], R: [-8.6, -1.0, 15.4] }, wrist: { L: [9.0, -4.8, 12.4], R: [-11.4, -5.0, 18.8] },
};
export const HAND = { L: handAxes([0.05, -0.75, -0.66], [0.75, -0.3, 0.5]), R: handAxes([-0.2, -0.3, 1], [-0.75, 0.55, -0.1]) };
const HK_ = 0.95; J.fing = Object.fromEntries(SIDES.map((s) => [s, fingerPivot(J.wrist[s], HAND[s], HK_)]));
export const HEAD = { at: [0, -5.2, 26.0], pitch: 0, k: 1.62 };
const H = headFrame(HEAD); const hl = H.back;
const HF = (() => {
  const f = field([-5.6, -7.2, -5.2], [5.6, 5.0, 5.0], 0.12);
  f.add(ell([3.5, 3.4, 3.0], [0, 0.6, 0.6])); f.add(both(ell([1.75, 2.0, 1.4], [1.9, -0.1, -0.7])), 1.0); f.add(ell([2.6, 2.6, 2.4], [0, 1.2, -1.4]), 1.0);
  f.add(cone([0, -1.4, -0.75], [0, -4.8, -1.15], 1.8, 0.95), 1.0); f.add(both(ell([0.62, 0.85, 0.5], [0.42, -5.05, -1.05])), 0.35);
  return f;
})();
const lipZ = (x, y) => -1.62 + (x > 0 ? 0.27 : 0.16) * Math.min(1.6, Math.abs(x)) ** 2 - 0.02 * (y + 4) + 0.14 * ss(-4.2, -2.6, y);
const EYE = [1.62, 0.62];
export const EYES = { L: eyeFrame(HF, H, HEAD.k, 1, EYE, { sink: -0.22, tilt: 19, flat: 0.3, side: 0.85 }) };
export const JAW = { hinge: [-1.0, -1.7], open: 25 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 1.4, yc: -2.5, yb: -1.8, dome: [0.4, 0.36], wall: 0.26 });
for (const [a, b, c, w] of [[[2.4, -0.9, -0.3], [3.8, 0.1, -0.1], [4.9, 1.7, 0.4], 0.7], [[2.3, -1.1, -0.9], [3.9, -0.2, -1.2], [5.2, 1.3, -1.2], 0.8], [[1.9, -1.1, -1.6], [3.1, -0.5, -2.4], [4.1, 0.6, -2.8], 0.7]]) HF.add(both(hair([a, b, c], w, [0.75, -0.8, 0.15], 2.2, 0.95)), 0.25);
Object.assign(J, {
  jaw: H.p([0, ...JAW.hinge]), ear: { L: H.p([2.3, 0.2, 2.2]), R: H.p([-2.3, 0.2, 2.2]) },
  maneT: [0, -1.6, 31.4], maneS: { L: [5.4, 0.8, 28], R: [-5.4, 0.8, 28] }, mane1: [0, 4.0, 26], mane2: [0, 6.0, 19],
  knot: H.p([-3.3, 2.6, 1.2]),
});
export const TAIL = [[0.8, 3.0, 10.6], [4.6, 7.6, 7.2], [10.0, 9.4, 5.6], [15.2, 8.8, 7.6], [17.6, 7.4, 12.4], [16.8, 6.4, 17.4], [15.6, 6.0, 21.2], [17.2, 5.8, 24.6]]; const TAIL_R = [1.4, 2.5, 3.4, 3.7, 3.4, 2.9, 1.9, 0.06];
export const TAIL_JOINTS = 5; J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92));
/** Where the orbs hang at rest: red out to the side, the vortex over the palm, blue below it. */
export const ORBS = { red: [-16.6, -5.6, 20.6], vortex: [-13.4, -7.6, 26.6], blue: [-15.2, -7.2, 14.8] };

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const near = skinBy([
  ['body', ell([3.8, 3.4, 3.8], [0, 0.6, 13.2])], ['chest', ell([4.4, 3.6, 4.0], [0, -0.2, 19.0])],
  ...SIDES.flatMap((s) => [[`arm${s}`, cone(add(J.shoulder[s], [sideOf(s) * 0.7, 0, -0.2]), J.elbow[s], 1.6, 1.4)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.4, 1.2)], [`leg${s}`, cone(J.hip[s], J.knee[s], 2.6, 2.0)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 1.8, 1.3)]]),
], 1.6);
const maneW = (p, t) => { const k = ss(0.1, 0.8, t); const back = ss(0.5, 4.2, p[1]); const lo = ss(24, 17, p[2]); const sd = ss(3.8, 6.4, Math.abs(p[0])) * (1 - back); const o = p[0] > 0 ? 'maneL' : 'maneR'; const top = (1 - back) * (1 - sd); return [['head', 1 - k], ['maneT', k * top], [o, k * sd], ['mane1', k * back * (1 - lo)], ['mane2', k * back * lo]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(1313);
  const f = body(S, R); scarf(S, R, f); head(S); ears(S); mane(S, R); brush(S, 'tail', R, { pts: TAIL, radii: TAIL_R, n: TAIL_JOINTS, dip: 0.62, rows: 7, per: 6, W: 1.6, flow: 0.22, edge: 'edge' });
  claws(S, 'R', { at: J.wrist.R, A: HAND.R, k: HK_, thumb: -1, L: 3.3, n: 4, r: 0.6, curl: 0.35, spread: 0.42, tris: 690 }); claws(S, 'L', { at: J.wrist.L, A: HAND.L, k: HK_, thumb: -1, L: 3.1, n: 4, r: 0.6, curl: 0.62, spread: 0.26, tris: 690 });
  for (const s of SIDES) wolfFoot(S, s, { at: J.ankle[s], k: 1.0, L: 3.4, turn: 14, tris: 520, r: 1.2 });
  orbs(S);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

function body(S, R) {
  const f = field([-12.6, -7.4, 2.6], [12.6, 7.6, 24.6], 0.19);
  f.add(ell([4.5, 3.6, 4.0], [0, -0.2, 19.2])); f.add(ell([3.3, 2.8, 3.6], [0, 0.4, 15.6]), 1.6); f.add(ell([3.9, 3.4, 2.8], [0, 0.8, 12.6]), 1.6); f.add(cone([0, -0.6, 20.6], [0, -2.6, 24.0], 2.9, 2.5), 1.2);
  f.add(both(ell([1.9, 1.3, 1.6], [2.0, -2.6, 19.6])), 0.7);
  for (const s of SIDES) {
    const o = sideOf(s); f.add(ell([2.4, 3.0, 3.3], add(lerp3(J.hip[s], J.knee[s], 0.3), [o * 0.5, 0.2, 0.2])), 0.8); f.add(cone(J.hip[s], J.knee[s], 2.7, 1.9), 0.8); f.add(cone(J.knee[s], J.ankle[s], 1.85, 1.15), 0.4); f.add(ell([1.4, 1.6, 2.0], add(lerp3(J.knee[s], J.ankle[s], 0.3), [0, 0.5, 0.3])), 0.4);
    f.add(ell([2.1, 2.1, 2.1], J.shoulder[s]), 0.9); f.add(cone(J.shoulder[s], J.elbow[s], 1.75, 1.3), 0.5); f.add(cone(J.elbow[s], lerp3(J.elbow[s], J.wrist[s], 0.75), 1.4, 1.1), 0.3); f.add(ell([1.45, 1.45, 1.45], add(lerp3(J.elbow[s], J.wrist[s], 0.22), [0, 0, -0.1])), 0.4);
  }
  pelt(f, [1, -1].flatMap((o) => [[4.0, 2.6, 14.0, 0.3, 0.6, -0.9, 4.6, 1.4], [6.0, -2.0, 9.4, 0.1, 0.9, -0.7, 4.4, 1.2], [1.6, 4.0, 13.4, 0.1, 0.5, -1, 4.0, 1.3], [3.0, -2.6, 16.0, -0.1, 0.1, -1, 4.0, 1.2]].map(([x, y, z, dx, dy, dz, L, W]) => [[x * o, y, z], [dx * o, dy, dz], L, W])), { k: 0.5, flat: 2.8 });
  const arm = (p) => { const s = p[0] > 0 ? 'L' : 'R'; return Math.min(cone(J.shoulder[s], J.elbow[s], 1.8, 1.4).d(...p), cone(J.elbow[s], J.wrist[s], 1.6, 1.4).d(...p)); };
  S.surface('body', f, { tris: 3150, crease: 0.9, ao: 0.4, colour: 1.1, whole: true, skin: near, paint: (p, n, { cav, ridge }) => { const a = arm(p); const j = 0.5 * Math.sin(p[0] * 2.4) + 0.3 * Math.sin(p[0] * 5.3 + 1); return { m: (a < 0.7 && Math.abs(p[0]) > 4.2) || p[2] > 15.6 + j ? 'navy' : 'night', s: 0.6 - 0.75 * cav + 0.32 * (ridge - 0.25) + 0.16 * n[2] }; } });
  // navy fur torn along the waist, tufts off the elbows, the backs of the thighs and the hocks
  const o_ = { n: 2, R, base: 0.5, tipS: 0.66, flank: 0.2, sink: 0.45 };
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.2; const y = -Math.cos(a); const x = Math.sin(a); shag(S, `waist ${i}`, f, { ...o_, at: [x * 5, y * 4.6 + 0.2, 16.8 + 0.6 * Math.sin(i * 2.3)], flow: [x * 0.12, y * 0.1, -1], L: 4.2 + 1.2 * R(), W: 1.15, m: 'navy', lift: 0.6, skin: (p) => { const c = ss(13.6, 17.4, p[2]); return [['body', 1 - c], ['chest', c]]; } }); }
  for (const s of SIDES) { const o = sideOf(s); for (const [i, [x, y, z, d, L]] of [[0.5, 1.0, 0.6, [0.4, 1, 0.7], 3.4], [0.9, 0.9, -0.3, [0.6, 1, 0.1], 4.0], [0.4, 1.0, -1.0, [0.3, 1, -0.5], 3.4]].entries()) shag(S, `elbow ${s}${i}`, f, { ...o_, at: add(J.elbow[s], [x * o, y, z]), flow: [d[0] * o, d[1], d[2]], L, W: 0.95, m: 'navy', lift: 0.5, hug: 0.3, skin: only(`fore${s}`) }); for (const [i, [q, L]] of [[0.55, 3.0], [0.85, 2.8]].entries()) { const c = lerp3(J.knee[s], J.ankle[s], q); shag(S, `hock ${s}${i}`, f, { ...o_, at: add(c, [o * 0.2, 1.4, 0.2]), flow: [0.1 * o, 1, -0.35 + 0.3 * i], L, W: 0.9, m: 'night', lift: 0.5, hug: 0.3, skin: only(`shin${s}`) }); } }
  return f;
}

/** The scarf wound high round the neck, a fold down its front, and the torn purple fur that hangs out under it; the red orb pins it. */
function scarf(S, R, bodyF) {
  const f = field([-7.4, -9.4, 13], [7.4, 6.6, 26], 0.24); f.add(ell([4.9, 4.2, 3.0], [0, -0.6, 19.8])); f.add(ell([3.6, 2.8, 3.0], [0, -2.2, 18.2]), 1.4); const on = merged(f, bodyF, 1.6); const chest = only('chest');
  S.surface('scarf mass', f, { tris: 360, error: 0.1, ao: 0.4, skin: chest, paint: () => ({ m: 'violet', s: 0.3 }) });
  const o = { c: [0, -0.6], r: [4.8, 4.2], skin: chest, m: 'violet', base: 0.42, tipS: 0.78, flank: 0.26, lift: 0.8, front: 0.9 };
  collar(S, 'hem low', on, R, { ...o, z: 17.6, n: 11, L: 4.6, W: 1.3, tone: -0.1 }); collar(S, 'hem', on, R, { ...o, z: 19.2, n: 12, L: 4.6, W: 1.35, tone: 0.02, splay: 0.8 });
  const wind = (name, z, r, tilt, ph, w) => { const at = (a) => [Math.sin(a) * r * 1.06, -1.5 - Math.cos(a) * r, z + tilt * Math.cos(a) + 0.2 * Math.sin(a * 2 + ph)]; const pts = Array.from({ length: 27 }, (_, i) => at(((i - 1) / 24) * Math.PI * 2 + 2.6)); const fold = (t, a) => 0.5 + 0.5 * Math.sin(a * 3 + 2.2 * Math.sin(t * 9 + ph)); S.sweep(name, { pts, ease: (u) => (1 + u * 24) / 26, seg: 28, sides: 9, caps: false, whole: true, up: (t) => { const a = ((t * 26 - 1) / 24) * Math.PI * 2 + 2.6; return [Math.sin(a), -Math.cos(a), 0.12]; }, width: () => w, thick: () => 0.85, bump: (t, a) => 0.09 * fold(t, a), ao: 0.5, paint: ({ t, a, top }) => ({ m: 'violet', s: 0.42 + 0.22 * fold(t, a) + 0.12 * top }), skin: (p) => { const h = ss(20.6, 24, p[2]) * 0.45; return [['chest', 1 - h], ['head', h]]; } }); };
  wind('scarf low', 20.6, 4.8, -0.9, 0, 1.4); wind('scarf high', 22.6, 4.6, -1.0, 2, 1.4);
  S.sweep('fold', { pts: [[0.5, -6.6, 22.6], [0.7, -7.4, 21.0], [0.5, -7.4, 19.0], [0.2, -7.0, 16.6]], seg: 9, sides: 8, up: [0, -1, 0.1], round: 0.5, ao: 0.4, width: (t) => mix(1.2, 1.5, Math.sin(Math.PI * t)) * (1 - 0.75 * ss(0.7, 1, t)), thick: 0.42, bump: (t, a) => 0.1 * Math.sin(Math.cos(a) * 5), paint: ({ side: x, top }) => ({ m: 'violet', s: 0.52 + 0.14 * top - 0.18 * Math.abs(x) + 0.1 * Math.sin(x * 6) }), skin: chest });
  const c = [0.3, -8.1, 18.0]; const g = field(sub(c, [1.6, 1.6, 1.6]), add(c, [1.6, 1.6, 1.6]), 0.12); g.add(ell([1.2, 0.95, 1.2], c)); S.surface('orb', g, { tris: 260, ao: 0.15, skin: chest, paint: (p, n) => ({ m: 'orb', s: Math.hypot(p[0] - c[0] + 0.36, p[2] - c[2] - 0.42) < 0.28 ? 1 : 0.5 + 0.24 * n[2], glow: 0.08 }) });
}

const low = (x, y) => (y < 0 ? 0.26 - 0.4 * Math.exp(-(((Math.abs(x) - 1.65) / 0.8) ** 2)) + 0.1 * ss(2.4, 3.6, Math.abs(x)) : 0.28) + 0.13 * Math.max(0, y); const high = (x, y) => 1.58 + 0.14 * Math.max(-1.5, y) + 0.05 * Math.abs(x);
function head(S) {
  S.surface('head', HF, { place: H, tris: 3500, crease: 0.7, ao: 0.36, colour: 1.4, error: 0.022, whole: true, skin: (p) => MOUTH.weights(hl(p)), paint: (p, n, q) => MOUTH.inside(p) ?? { m: 'face', s: 0.68 - 0.75 * q.cav + 0.28 * (q.ridge - 0.25) + 0.12 * n[2] - 0.26 * ss(-0.2, -0.95, n[2]) - 0.12 * ss(0.5, 1, n[1]) } });
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -3.3, lipZ(0, -3.2) - 0.4], tongueR: [0.68, 1.5, 0.19], teeth: [['fang', 0.78, -4.5, 0.6, 1, 0.32], ['tooth', 0.66, -4.7, 0.5, 0, 0.28], ['side', 1.05, -3.6, 0.36, 0, 0.24]], lip: lipZ });
  MOUTH.nose(S, H, { at: [0, -5.76, -0.62], r: [0.56, 0.42, 0.38] });
  const at = (x) => { const q = MOUTH.front(x, lipZ(x, -4.2)); return [x, q[1], lipZ(x, q[1])]; };
  for (const o of [1, -1]) decal(S, `lip ${o}`, MOUTH.F0, { pts: [0.02, 0.45, 0.8, 1.1, 1.4, 1.75].map((x) => add(at(x * o), [0, 0, o > 0 && x > 1.7 ? 0.2 : 0])), w: (t) => 0.07 * (1 - 0.45 * t), seg: 11, m: 'ink', s: 0.3, lift: 0.045, ao: 0, place: H, skin: only('head') });
  // the grin: a row of teeth along the lifted side
  for (const [i, x] of [0.5, 0.68, 0.84, 0.98, 1.12, 1.24, 1.36].entries()) { const q = at(x); S.sweep(`grin ${i}`, { pts: [add(q, [0, -0.02, 0.02]), add(q, [0, -0.05, -0.1]), add(q, [0, -0.02, i === 1 ? -0.42 : -0.25])].map((v) => H.p(v)), seg: 2, sides: 5, up: H.n([-0.4, -1, 0]), caps: false, whole: true, ao: 0, width: (t) => 0.2 * (1 - 0.7 * t ** 1.4), paint: () => ({ m: 'white', s: 1 }), skin: only('head') }); }
  band(S, MOUTH.F0, H, { low, high, eyes: [EYE, [-EYE[0], EYE[1]]], tris: 900 }); oneEye(S, EYES.L, { r: [1.7, 1.15] });
  // the knot at its right temple, two ends flying back
  const k = J.knot; const g = field(sub(k, [1.8, 1.8, 1.8]), add(k, [1.8, 1.8, 1.8]), 0.16); g.add(ell([0.95, 1.05, 0.95], k)); S.surface('knot', g, { tris: 120, ao: 0.3, skin: only('head'), paint: (p, n) => ({ m: 'band', s: 0.56 + 0.2 * n[2] }) });
  for (const [i, e] of [[[-1.6, 1.8, 0.8], [-3.0, 4.0, 0.2], [-4.4, 5.8, 1.0]], [[-1.2, 1.6, -0.8], [-2.0, 3.6, -2.0], [-3.4, 5.2, -2.0]]].entries()) S.sweep(`end ${i}`, { pts: [k, ...e.map((v) => add(k, v))], seg: 9, sides: 8, up: [-0.8, 0.2, 0.6], round: 0.4, caps: false, ao: 0.25, width: (t) => (i ? 0.85 : 1.0) * (0.6 + 0.5 * Math.sin(Math.PI * t)) * (1 - 0.8 * ss(0.8, 1, t)), thick: 0.2, bump: (t, a) => 0.12 * Math.sin(Math.cos(a) * 4 + t * 6), paint: ({ side: x, top }) => ({ m: 'band', s: 0.56 + 0.16 * Math.sin(x * 4) + (top < 0 ? -0.1 : 0) }), skin: (p, { t }) => { const w = ss(0.05, 0.4, t); return [['head', 1 - w], ['knot', w]]; } });
}

/** Thin ears laid back along the mane. */
function ears(S) {
  for (const s of SIDES) { const o = sideOf(s); const e = foxEar(S, `ear ${s}`, { root: J.ear[s], D: unit([o * 0.5, 0.34, 0.8]), F: [o * 0.55, -1, 0.35], o, w: 1.95, h: 11.4, lining: 'navy', m: 'face', joint: `ear${s}`, back: 0.6, tris: 640 }); const r = e.at(-0.4, 0.5, -0.2); S.sweep(`ear tuft ${s}`, { pts: [r, add(r, add(mul(e.D, 1.6), mul(e.F, 0.4))), add(r, add(mul(e.D, 3.4), mul(e.X, 0.7)))], seg: 4, sides: 5, up: e.F, caps: false, ao: 0.3, width: (t) => 0.55 * (1 - t) + 0.02, thick: 0.2, paint: ({ t }) => ({ m: 'face', s: 0.66 + 0.24 * t }), skin: e.skin }); }
}

/** The mane, wilder and longer than the pup's, all of it blown to its left. */
function mane(S, R) {
  const f = field([-12, -13, 7], [13, 12, 41], 0.32); f.add(ell([6.0, 5.6, 5.2], [0, -1.4, 30.4])); f.add(ell([5.2, 4.0, 3.4], [0, -5.0, 29.4]), 2); f.add(ell([6.2, 4.4, 6.4], [0.4, 2.8, 27.0]), 2.5); f.add(ell([5.6, 3.2, 6.0], [0.6, 4.6, 20.4]), 2.5); f.sub(ell([6.6, 7.4, 6.4], [0, -9.8, 22.6]), 0.6);
  S.surface('mane mass', f, { tris: 520, error: 0.15, ao: 0.4, paint: (p) => ({ m: 'mane', s: 0.5 - 0.16 * ss(26, 17, p[2]) }), skin: (p) => maneW(p, 0.35) });
  const row = (nm, o) => maneRow(S, nm, f, R, { skin: maneW, lean: 0.35, vary: 0.26, ...o });
  const LONG = { k: 2, vary: 0.4, base: 0.62, flank: 0.38, full: 0.28, jit: 0.1 };   // down the back: long, narrow, no two alike, or they lie in tiers
  row('back low', { ...LONG, n: 8, at: (u) => [0.5 + u * 4.8, 8, 20.6 - 0.8 * Math.abs(u)], flow: (u) => [u * 0.3 + 0.12, 0.2, -1], L: (u) => 12.4 - 3 * Math.abs(u), W: 1.45, tone: -0.2, lift: 0.8, hook: 0, scatter: 2.8 });
  row('back mid', { ...LONG, n: 10, at: (u) => [0.5 + Math.sin(u * 1.45) * 6.8, 1.6 + Math.cos(u * 1.45) * 5.6, 25.6], flow: (u) => [u * 0.5 + 0.2, 0.2, -1], L: 12.4, W: 1.45, tone: -0.12, lift: 1.0, hook: 0.3, scatter: 3.4 });
  row('back top', { ...LONG, n: 10, at: (u) => [0.4 + Math.sin(u * 1.5) * 6.6, 0.6 + Math.cos(u * 1.5) * 5.6, 30.6], flow: (u) => [u * 0.65 + 0.1, 0.4, -1], end: (u) => [u * 1.0, 0.5, -0.6], L: 12.0, W: 1.45, tone: -0.02, lift: 1.2, hook: 0.6, scatter: 3 });
  row('nape', { n: 6, at: (u) => [u * 4.4, 2.6, 35.0 - 1.2 * u * u], flow: (u) => [u * 0.6 + 0.15, 0.8, -0.8], end: (u) => [u * 0.8, 1, -0.4], L: 10.8, W: 1.55, hug: 0.55, lift: 1.1, hook: 0.6, vary: 0.36, scatter: 1.6, base: 0.62, flank: 0.38 });
  row('side 1', { n: 6, at: (u) => [5.6, 1.6 + 0.6 * u, 26.6 + 6.0 * u], flow: (u) => [1, 0.5, -0.1 + 0.4 * u], end: (u) => [1, 0.4, 0.05 + 0.5 * u], L: (u) => 8.4 + 0.6 * u, W: 1.7, hug: 0.2, lift: 1.0, hook: 1.2, lean: 0.1 });
  row('side -1', { n: 5, at: (u) => [-5.4, 1.2 + 0.6 * u, 28.0 + 5.0 * u], flow: (u) => [-1, 0.5, 0.0 + 0.5 * u], end: (u) => [-0.9, 0.5, 0.2 + 0.7 * u], L: (u) => 6.8 + 0.6 * u, W: 1.55, hug: 0.2, lift: 0.9, hook: 1.1 });
  for (const o of [1, -1]) row(`cheek ${o}`, { n: 4, at: (u) => [o * 5.8, -2.4 + 0.6 * u, 28.6 + 2.6 * u], flow: (u) => [o * 0.25, 1, 0.1 + 0.3 * u], end: (u) => [o * 0.7, 1, -0.1 + 0.4 * u], L: 8.0, W: 1.6, hug: 0.55, lift: 0.9, hook: 0.7, k: 2 });
  row('crown', { n: 5, at: (u) => [u * 4.4, -0.8, 35.0 - 1.2 * u * u], flow: (u) => [u * 0.8 + 0.15, 1, 0.25], end: (u) => [u * 0.8, 1, 0.5], L: 9.2, W: 1.9, hug: 0.35, lift: 1.3, hook: 1.3, vary: 0.34 });
  row('dome', { n: 7, at: (u) => [u * 5.0, -5.0, 33.0 - 1.4 * u * u], flow: (u) => [u * 0.6 + 0.12, 1, 0.6], end: (u) => [u * 0.8, 0.9, 0.8], L: 9.4, W: 1.7, hug: 0.5, lift: 1.2, hook: 1.1, vary: 0.34, scatter: 0.8 });
  row('brow', { n: 9, at: (u) => [u * 5.4, -9.4 + 2.6 * u * u, 28.9 + 0.3 * u * u], flow: (u) => [u * 0.42 + 0.14, 0.3, 1], end: (u) => [u * 0.8, 0.9, 0.7], L: (u) => 10.4 - 2.2 * Math.abs(u), W: 1.35, hug: 0.5, lift: 1.4, hook: 1.0, base: 0.36, vary: 0.36, flank: 0.4 });
  row('fringe', { n: 7, at: (u) => [u * 5.0, -9.0 + 2.2 * u * u, 30.2 + 0.2 * u * u], flow: (u) => [u * 0.4 + 0.2, 0.5, 1], end: (u) => [u * 0.7 + 0.2, 1, 0.8], L: 8.2, W: 1.15, hug: 0.42, lift: 1.6, hook: 1.3, base: 0.6, vary: 0.4, flank: 0.4, k: 2 });
  // dark spikes that stand up through the white beside the ears
  for (const [i, [x, y, z, dx, L]] of [[-3.6, -2.4, 33.4, -0.25, 7.2], [-5.6, -2.6, 31.0, -0.7, 6.6], [4.2, 0.4, 33.0, 0.5, 6.0]].entries()) { const d = unit([dx, 0.35, 1]); const r = [x, y, z]; lockOf(S, `spike ${i}`, { pts: [r, add(r, mul(d, L * 0.35)), add(add(r, mul(d, L * 0.7)), [0.2, 0, 0]), add(add(r, mul(d, L)), [0.8, 0.2, 0.2])], out: across([0, -1, 0.3], d), W: 0.85, seg: 6, m: 'face', base: 0.5, tipS: 0.4, flank: 0.2, ao: 0.3, skin: (p, { t }) => maneW(p, t) }, R, 1); }
}

/** The three orbs, each on its own joint: a red swirl, a violet vortex with a black heart, a blue star. */
function orbs(S) {
  const ball = (nm, c, r, paint, joint) => { const g = field(sub(c, [r + 0.4, r + 0.4, r + 0.4]), add(c, [r + 0.4, r + 0.4, r + 0.4]), 0.15); g.add(ell([r, r, r], c)); S.surface(nm, g, { tris: 260, ao: 0, colour: 1.0, error: 0.05, occludes: false, skin: only(joint), paint: (p, n) => paint(sub(p, c), n) }); };
  const swirl = (q, k) => Math.sin(Math.atan2(q[2], q[0]) * 2 + k * Math.hypot(q[0], q[2])); const front = unit([0, -1, 0.35]);
  ball('red orb', ORBS.red, 1.75, (q, n) => ({ m: 'orb', s: 0.42 + 0.2 * swirl(q, 3.2) + 0.5 * ss(0.86, 1, dot(n, unit([-0.25, -0.9, 0.5]))), glow: 0.16 }), 'orbR');
  ball('blue orb', ORBS.blue, 1.7, (q, n) => { const e = dot(n, front); return { m: 'star', s: 0.28 + 0.72 * ss(0.55, 1, e) ** 1.5, glow: 0.14 + 0.2 * ss(0.8, 1, e) }; }, 'orbB');
  const c = ORBS.vortex; ball('vortex heart', c, 1.05, (q, n) => ({ m: 'violetGlow', s: 0.02 + 0.3 * ss(0.5, 0, Math.abs(dot(n, front))) }), 'orbV');
  for (let i = 0; i < 4; i++) { const a0 = (i / 4) * Math.PI * 2; const pts = Array.from({ length: 9 }, (_, k) => { const t = k / 8; const a = a0 + 2.5 * t; const r = 1.0 + 1.9 * t; return add(c, [Math.cos(a) * r, 0.18 * Math.sin(a * 2), Math.sin(a) * r]); }); S.sweep(`arm of the vortex ${i}`, { pts, seg: 14, sides: 5, up: [0, -1, 0], round: 0.6, caps: false, occludes: false, ao: 0, width: (t) => 0.42 * (1 - t) ** 0.8 + 0.03, thick: 0.13, paint: ({ t }) => ({ m: 'violetGlow', s: 0.62 + 0.2 * t, glow: 0.4 }), skin: only('orbV') }); }
  for (const [i, [x, y, z]] of [[2.9, 0, 1.9], [-3.1, 0, -1.3], [1.6, 0, -3.0], [-1.9, 0, 2.9]].entries()) S.sweep(`mote ${i}`, { pts: [add(c, [x - 0.3, y, z]), add(c, [x, y, z]), add(c, [x + 0.3, y, z])], seg: 2, sides: 4, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: (t) => 0.3 * (1 - Math.abs(2 * t - 1)) + 0.02, paint: () => ({ m: 'violetGlow', s: 0.8, glow: 0.4 }), skin: only('orbV') });
}

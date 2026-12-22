// Veilpup (Dark / Psychic, the first of the blindfolded wolves): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a chubby wolf pup standing on two short legs, nearly all head and hair: a huge white mane swept up off the brow and back in
// hooked licks, lilac in its folds, falling down the back to the hips; a grey-lavender face with ragged cheeks, a black band tied over the eyes: one
// cyan eye burns through it, the other is only a shape under the cloth; a lopsided grin with a fang; dark pointed ears; a purple fur collar with a red orb on it; a
// navy belly and arms, near-black haunches and feet with pale claws; red and blue wisps playing over one open paw and a spark over the other;
// a black brush of a tail that curls up into a white flame. The stance is the game's: facing -Y on both feet, both paws held out.
// Hollowolf is this pup grown: it takes the hands, the band, the mane and the brush from here.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, lockOf, sideOf, skinBy } from './lib/kit.mjs';
import { collar, combed, eyeFrame, foxEar, glassEye, hair, headFrame, inkLine, merged, openMouth, pelt, ragged, shag } from './shiveruff.mjs';

export const RAMPS = {
  face: [[0, '#1a182a'], [0.22, '#3a384e'], [0.45, '#5c5a76'], [0.65, '#777596'], [0.85, '#9a98ba'], [1, '#c4c2de']],
  night: [[0, '#070a1a'], [0.25, '#131a38'], [0.5, '#212a50'], [0.72, '#323e6a'], [0.88, '#4a588a'], [1, '#7c8abc']],
  navy: [[0, '#0a0c20'], [0.25, '#181c40'], [0.5, '#283060'], [0.72, '#3a4680'], [0.88, '#5668aa'], [1, '#8a9ad2']],
  violet: [[0, '#180e2c'], [0.25, '#36265a'], [0.5, '#574084'], [0.72, '#745aa4'], [0.88, '#9078bc'], [1, '#b8a4dc']],
  mane: [[0, '#4e4a7c'], [0.2, '#7e7ab0'], [0.42, '#b2b0dc'], [0.62, '#dcdcf4'], [0.82, '#f6f7ff'], [1, '#ffffff']],
  band: [[0, '#04060f'], [0.35, '#0d1328'], [0.65, '#1a2344'], [0.88, '#333f68'], [1, '#5a6896']],
  claw: [[0, '#4a4866'], [0.5, '#a4a2c4'], [1, '#eceaff']],
  ink: [[0, '#05050c'], [0.6, '#12132a'], [1, '#54587c']],
  eye: [[0, '#0634a0'], [0.4, '#0a6ce0'], [0.7, '#12aef4'], [1, '#6cecff']],
  orb: [[0, '#3c0610'], [0.35, '#8c1626'], [0.65, '#cc2e3c'], [1, '#ff8a80']],
  red: [[0, '#7a1020'], [0.5, '#d8283c'], [1, '#ff7a70']],
  blue: [[0, '#1058b8'], [0.5, '#2cb0f4'], [1, '#b4f4ff']],
  white: [[0, '#9a98c4'], [0.5, '#e4e4f8'], [1, '#ffffff']],
  mouth: [[0, '#5a0a18'], [0.5, '#b42034'], [1, '#f4606c']],
  tongue: [[0, '#a02838'], [0.6, '#ee6070'], [1, '#ffa8a8']],
};

// ---- parts the wolves share ---------------------------------------------------------------------------------------------

/** rotate([rx, ry, rz]) of a frame given as its x, y and z axes: the rest rotation of a joint that should turn about them. */
export const eulerOf = (W) => [Math.atan2(W[1][2], W[2][2]) / DEG, Math.asin(clamp(-W[0][2], -1, 1)) / DEG, Math.atan2(W[0][1], W[0][0]) / DEG];
/** A hand's frame: y along the fingers, z the back of the hand. */
export const handAxes = (dir, back) => { const y = unit(dir); const z = across(back, y); return [cross(y, z), y, z]; };
/**
 * A clawed hand: a palm, `n` fingers half curled and a thumb on the side `thumb` (+1 or -1 of its x), pale claws. `at` the wrist, `A` its frame, `k` its size; the fingers follow `fing<s>`,
 * hinged at fingerPivot(at, A, k). `curl` 0 (flat) to 1 (a hook).
 */
export const fingerPivot = (at, A, k) => add(at, mul(A[1], 1.9 * k));
export function claws(S, s, { at, A, k = 1, thumb = 1, m = 'navy', n = 3, L = 2.6, curl = 0.5, r = 0.72, spread = 0.2, tone = 0.6, tris = 700 }) {
  const pl = placeAt(at, A, k); const f = field([-3.6, -2.4, -4.2], [3.6, 3.4 + L, 3.0], 0.15); const xs = Array.from({ length: n }, (_, i) => i - (n - 1) / 2); const wd = 2.5 / (n - 1);
  f.add(cone([0, -1.6, 0], [0, 0.4, 0], 1.45, 1.35)); f.add(ell([1.85, 1.6, 1.05], [0, 1.0, 0]), 0.6);
  const tips = xs.map((i) => { const x = i * wd; const a = spread * i; const L1 = L * (1 - 0.1 * Math.abs(i)); const p0 = [x * 0.9, 1.7, 0.1]; const p1 = [x + a * 1.2, 1.7 + L1 * 0.55, 0.3 - 0.2 * curl]; const p2 = [x * 1.02 + a * 2.0, 1.7 + L1 * (1 - 0.3 * curl), -1.5 * curl]; f.add(cone(p0, p1, r, r * 0.88), 0.2); f.add(cone(p1, p2, r * 0.88, r * 0.74), 0.12); return [p1, p2]; });
  const t1 = [thumb * 2.3, 1.3, -0.5]; const t2 = [thumb * 2.7, 2.5, -1.4]; f.add(cone([thumb * 1.3, 0.3, -0.1], t1, r * 1.05, r * 0.9), 0.3); f.add(cone(t1, t2, r * 0.9, r * 0.75), 0.12); tips.push([t1, t2]);
  const own = (q) => { const g = ss(1.7, 2.3, q[1]); return [[`hand${s}`, 1 - g], [`fing${s}`, g]]; }; const loc = (p) => { const d = mul(sub(p, at), 1 / k); return A.map((a) => dot(a, d)); };
  S.surface(`hand ${s}`, f, { place: pl, tris, crease: 0.6, ao: 0.4, colour: 1, whole: true, skin: (p) => { const q = loc(p); const w = ss(-1.4, 0.2, q[1]); return [[`fore${s}`, 1 - w], ...own(q).map(([j, v]) => [j, v * w])]; }, paint: (p, g, { cav, ridge }) => ({ m, s: tone - 0.7 * cav + 0.3 * (ridge - 0.25) + 0.16 * pl.n(g)[2] + (g[2] < -0.5 && p[1] < 2 ? 0.1 : 0) }) });
  tips.forEach(([a, b], i) => { const d = unit(sub(b, a)); const q = add(b, mul(d, 0.35)); const e = add(b, add(mul(d, 1.7), [0, 0, -0.55])); S.sweep(`claw ${s}${i}`, { pts: [q, lerp3(q, e, 0.55), e].map((v) => pl.p(v)), seg: 3, sides: 6, up: A[2], caps: false, whole: true, ao: 0.1, width: (t) => 0.42 * k * (1 - t ** 1.5) + 0.02, paint: ({ t, top }) => ({ m: 'claw', s: 0.55 + 0.35 * t + 0.1 * top }), skin: () => (i === n ? [[`hand${s}`, 1]] : [[`fing${s}`, 1]]) }); });
}
/** A broad paw flat on the ground with `n` clawed toes, turned `turn` degrees out, running up into the shin. */
export function wolfFoot(S, s, { at, k = 1, turn = 16, n = 3, m = 'night', L = 3.4, tris = 620, tone = 0.6, r = 1.6 }) {
  const t = sideOf(s) * turn * DEG; const pl = placeAt([at[0], at[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], k); const h = at[2] / k; const f = field([-3.8, -L - 3, -0.6], [3.8, 3.2, h + 2.4], 0.17);
  f.add(cone([0, 0.1, h + 0.9], [0, 0, 1.6], r, r + 0.1)); f.add(ell([2.1, 2.7, 1.45], [0, -1.3, 1.35]), 0.8); const xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * (3.1 / (n - 1)));
  for (const x of xs) f.add(ell([0.92, 1.3, 1.05], [x, -L + 0.14 * x * x, 1.05]), 0.16); f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.2);
  const skin = (p) => { const w = ss(at[2] + 0.9, at[2] - 0.7, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; };
  S.surface(`foot ${s}`, f, { place: pl, tris, crease: 0.6, ao: 0.4, whole: true, skin, paint: (p, g, { cav, ridge }) => ({ m, s: tone - 0.8 * cav + 0.24 * (ridge - 0.25) + 0.2 * g[2] }) });
  xs.forEach((x, i) => { const y = -L + 0.14 * x * x; S.sweep(`toe ${s}${i}`, { pts: [[x, y - 0.8, 1.25], [x * 1.04, y - 1.8, 1.15], [x * 1.06, y - 2.5, 0.12]].map((v) => pl.p(v)), seg: 3, sides: 6, up: [0, 0, 1], caps: false, whole: true, ao: 0.1, width: (u) => 0.46 * k * (1 - u ** 1.6) + 0.02, paint: ({ t: u, top }) => ({ m: 'claw', s: 0.5 + 0.35 * u + 0.12 * top }), skin: () => [[`foot${s}`, 1]] }); });
}
/**
 * A cloth band tied round a head over the eyes: the head's own field pushed out, cut between `low(x, y)` and `high(x, y)`, creased along its length. It has the shape of an eye under it at each of `eyes` [x, z].
 */
export function band(S, F0, H, { low, high, eyes, out = 0.17, tris = 1000, skin = () => [['head', 1]] }) {
  const g = field(F0.lo, F0.hi, 0.11); let o = 0; for (let z = 0; z < g.n[2]; z++) for (let y = 0; y < g.n[1]; y++) for (let x = 0; x < g.n[0]; x++, o++) g.v[o] = F0.at(g.lo[0] + x * g.h, g.lo[1] + y * g.h, g.lo[2] + z * g.h) - out;
  const v = (x, y, z) => (z - low(x, y)) / (high(x, y) - low(x, y));
  g.warp(g.lo, g.hi, (x, y, z) => { const t = v(x, y, z); let d = 0.07 * Math.sin(t * 15 + 1.2 * Math.sin(Math.atan2(x, y + 1) * 3)) * ss(-3, 0.5, y); for (const [ex, ez] of eyes) { const q = Math.hypot((x - ex) / 1.0, (z - ez) / 0.62); d += y < 0 ? 0.16 * ss(1.35, 0.7, q) - 0.12 * ss(0.3, 0, Math.abs(q - 1.2)) : 0; } return d; });
  g.and({ d: (x, y, z) => Math.max(low(x, y) - z, z - high(x, y)) * 0.92 }, 0.1);
  S.surface('band', g, { place: H, tris, crease: 0.5, ao: 0.35, error: 0.025, whole: true, skin, paint: (p, n, { cav, ridge }) => ({ m: 'band', s: 0.56 - 0.75 * cav + 0.45 * (ridge - 0.25) + 0.2 * n[2] }) });
}
/**
 * One row of a mane: `n` clumps rooted where at(u) says (u -1..1 across the row), combed along flow(u) over the mass `f` and then thrown off along end(u). `o` for the look; `skin(p, t)` its weights.
 * `L`, `W` may be functions of u. No two are alike: length, width, tone and the hook of the tip all jump about.
 */
export function maneRow(S, name, f, R, { n, at, flow, end = flow, L, W = 1.5, k = 3, hug = 0.5, lift = 1.2, hook = 0.5, tone = 0, jit = 0.05, vary = 0.2, scatter = 0, lean = 0, skin, ...o }) {
  const j = (a) => (R() * 2 - 1) * a; const val = (q, u) => (typeof q === 'function' ? q(u) : q);
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? clamp(((i + 0.5) / n) * 2 - 1 + j(0.5 / n), -1, 1) : 0; const len_ = val(L, u) * (1 + j(vary)); const e = val(end, u);
    const p0 = val(at, u); const c = combed(f, [p0[0], p0[1], p0[2] + j(scatter)], val(flow, u), len_, { hug: val(hug, u), lift: val(lift, u) * (1 + j(0.4)), end: [e[0] + lean + j(0.22), e[1] + j(0.15), e[2] + j(0.22)], n: 5, sink: 0.5 });
    const h = val(hook, u) * (i % 2 ? 1 : 0.4); c.pts[5] = add(c.pts[5], [Math.sign(u || 1) * 0.25 * h, 0, h]);
    lockOf(S, `${name} ${i}`, { pts: c.pts, out: c.out, W: val(W, u) * (1 + j(0.22)), seg: 7, m: 'mane', base: 0.5, tipS: 0.98, flank: 0.3, soft: 0.7, thick: 0.42, full: 0.35, spread: 0.85, tone: tone + j(jit), ao: 0.45, skin: (p, { t }) => skin(p, t), ...o }, R, k - (i % 3 === 1 ? 1 : 0));
  }
}
/**
 * A brush of a tail: a combed core along `pts` with locks lying along it, dark until `dip` of its length, then a white flame; the two run into each other in long and short points.
 */
export function brush(S, name, R, { pts, radii, n = 4, parent = 'body', dip = 0.62, rows = 8, per = 7, W = 1.3, flow = 0.24, dark = 'night', light = 'mane', edge = null, y = [0, -0.6, 1], reach = 0.92 }) {
  const ph = R() * 6; const j = (a) => (R() * 2 - 1) * a; const r = (t) => spline1(radii, t); const at = (u) => spline(pts, u); const skin = (t) => chainW('tail', n, parent, t, reach);
  const fr = (u) => { const tan = unit(sub(at(Math.min(1, u + 0.01)), at(Math.max(0, u - 0.01)))); const e = across(y, tan); return [cross(tan, e), e]; };
  const line = (a) => dip + 0.05 * Math.sin(a * 3 + ph) - 0.09 * ragged(a, 7, ph); const col = (t, a, s0) => { const l = line(a); return t > l ? (edge && t < l + 0.05 ? { m: edge, s: 0.6 } : { m: light, s: Math.min(1, 0.66 + s0 + 0.5 * (t - l)) }) : { m: dark, s: 0.5 + s0 }; };
  S.sweep(name, { pts, seg: 44, sides: 16, up: y, caps: false, whole: true, ao: 0.35, width: r, bump: (t, a) => 0.05 * Math.sin(a * 6 + 2 * Math.sin(t * 6 + ph)), paint: ({ t, a, n: N }) => col(t, a, 0.14 * N[2] + 0.1 * Math.sin(a * 6 + 2 * Math.sin(t * 6 + ph))), skin: (p, { t }) => skin(t) });
  for (let q = 0; q < rows; q++) for (let i = 0; i < per; i++) {
    const u0 = mix(0.08, 0.8, (q + j(0.3)) / (rows - 1)); if (u0 < 0.04) continue; const a = ((i + (q % 2) * 0.5 + j(0.25)) / per) * Math.PI * 2; const du = flow * (1 + j(0.25)) * (u0 > dip - 0.12 ? 1.15 : 1); const sw = j(0.3);
    const p = (t, h) => { const u = Math.min(0.995, u0 + du * t); const [e1, e2] = fr(u); const g = a + sw * t; const d = add(mul(e1, Math.cos(g)), mul(e2, Math.sin(g))); return { p: add(at(u), mul(d, r(u) * h + 0.75 * t * t)), d }; }; const L = [p(0, 0.86), p(0.33, 1.02), p(0.66, 1.06), p(1, 1.0)]; const white = u0 + du * 0.45 > line(a);
    lockOf(S, `${name} lock ${q}.${i}`, { pts: L.map((v) => v.p), out: (t) => L[Math.min(3, Math.round(t * 3))].d, W: W * (0.65 + 0.35 * Math.sin(Math.PI * Math.min(1, u0 + 0.1))) * (1 + j(0.2)), seg: 5, m: white ? light : dark, base: white ? (u0 > line(a) ? 0.72 : 0.5) : 0.46, tipS: white ? 1 : 0.66, flank: 0.2, thick: 0.4, tone: j(0.06), ao: 0.4, head: 0.3, skin: (_, { t }) => skin(u0 + du * t) }, R, 1 + (i % 2));
  }
}

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
export const J = {
  body: [0, 0.6, 8.6], chest: [0, 0.3, 13.4], head: [0, -0.2, 18.0],
  hip: lr([3.6, 0.4, 8.2]), knee: lr([6.0, -1.8, 5.4], 0.3), ankle: lr([6.2, 0.6, 2.3], 0.5),
  shoulder: lr([4.4, -0.2, 15.0]), elbow: { L: [8.8, -2.0, 11.6], R: [-9.0, -2.0, 11.8] }, wrist: { L: [7.6, -6.4, 12.4], R: [-11.6, -5.4, 12.6] },
};
export const HAND = { L: handAxes([-0.35, -0.86, 0.35], [0.3, -0.2, -1]), R: handAxes([-0.5, -0.72, 0.48], [0.1, -0.3, -1]) };
J.fing = Object.fromEntries(SIDES.map((s) => [s, fingerPivot(J.wrist[s], HAND[s], 0.92)]));
export const HEAD = { at: [0, -4.4, 23.0], pitch: 0, k: 2.0 };
const H = headFrame(HEAD); const hl = H.back;
const HF = (() => {
  const f = field([-5.6, -6.4, -5.4], [5.6, 5.0, 5.0], 0.12);
  f.add(ell([3.7, 3.4, 3.2], [0, 0.6, 0.6])); f.add(both(ell([1.95, 2.0, 1.55], [2.0, -0.2, -0.9])), 1.0); f.add(ell([2.8, 2.6, 2.2], [0, 1.0, -1.4]), 1.0);
  f.add(cone([0, -1.6, -0.95], [0, -3.75, -1.15], 1.9, 1.15), 1.0); f.add(both(ell([0.75, 0.85, 0.55], [0.5, -4.1, -1.05])), 0.35);
  return f;
})();
/** The grin: level on its right, climbing into the cheek on its left. */
const lipZ = (x, y) => -1.72 + (x > 0 ? 0.27 : 0.12) * Math.min(1.7, Math.abs(x)) ** 2 - 0.02 * (y + 4);
const EYE = [1.72, 0.62];
export const EYES = { L: eyeFrame(HF, H, HEAD.k, 1, EYE, { sink: -0.24, tilt: 17, flat: 0.3, side: 0.85 }) };
export const JAW = { hinge: [-1.0, -1.7], open: 24 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 1.5, yc: -2.3, yb: -1.7, dome: [0.42, 0.38], wall: 0.28 });
for (const [a, b, c, w] of [[[2.7, -0.9, -0.4], [4.0, 0.1, -0.3], [5.0, 1.5, 0.1], 0.75], [[2.5, -1.1, -1.1], [4.0, -0.3, -1.4], [5.2, 1.0, -1.5], 0.85], [[2.1, -1.1, -1.8], [3.2, -0.6, -2.6], [4.1, 0.3, -3.1], 0.75]]) HF.add(both(hair([a, b, c], w, [0.75, -0.8, 0.15], 2.2, 0.95)), 0.25);
Object.assign(J, {
  jaw: H.p([0, ...JAW.hinge]), ear: { L: H.p([2.6, 0.0, 2.4]), R: H.p([-2.6, 0.0, 2.4]) },
  maneT: [0, -1.4, 31], maneS: { L: [6.2, 0.8, 27], R: [-6.2, 0.8, 27] }, mane1: [0, 4.0, 26], mane2: [0, 6.4, 19.6],
});
export const TAIL = [[0.8, 4.0, 7.4], [4.8, 7.6, 5.8], [9.8, 8.8, 6.0], [13.6, 8.0, 8.8], [14.8, 6.8, 13.0], [14.0, 6.0, 16.6], [12.0, 5.6, 19.0], [9.8, 5.4, 19.8]]; const TAIL_R = [1.5, 2.5, 3.2, 3.5, 3.4, 2.7, 1.5, 0.06];
export const TAIL_JOINTS = 4; J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92));
J.wisp = { R: add(J.wrist.R, [-1.6, -2.4, 2.6]), L: add(J.wrist.L, [-1.0, -2.6, 2.4]) };

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const near = skinBy([
  ['body', ell([5.8, 5.4, 5.4], [0, 0.6, 9.4])], ['chest', ell([4.8, 4.4, 4.0], [0, 0.2, 15.0])],
  ...SIDES.flatMap((s) => [[`arm${s}`, cone(add(J.shoulder[s], [sideOf(s) * 0.8, 0, -0.2]), J.elbow[s], 1.9, 1.7)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.7, 1.4)], [`leg${s}`, cone(J.hip[s], J.knee[s], 3.0, 2.5)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.3, 1.8)]]),
], 1.8);
const maneW = (p, t) => { const k = ss(0.1, 0.8, t); const back = ss(0.5, 4.5, p[1]); const lo = ss(24, 17.5, p[2]); const sd = ss(4.4, 7.4, Math.abs(p[0])) * (1 - back); const o = p[0] > 0 ? 'maneL' : 'maneR'; const top = (1 - back) * (1 - sd); return [['head', 1 - k], ['maneT', k * top], [o, k * sd], ['mane1', k * back * (1 - lo)], ['mane2', k * back * lo]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(313);
  const f = body(S); ruff(S, R, f); head(S); ears(S, R); mane(S, R); brush(S, 'tail', R, { pts: TAIL, radii: TAIL_R, n: TAIL_JOINTS, dip: 0.6 });
  for (const s of SIDES) { claws(S, s, { at: J.wrist[s], A: HAND[s], k: 0.92, thumb: -sideOf(s), L: 2.2, n: 3, r: 0.8, curl: 0.55 }); wolfFoot(S, s, { at: J.ankle[s], k: 1.08, L: 2.8 }); }
  wisps(S);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

function body(S) {
  const f = field([-12.6, -8.4, 1.4], [12.6, 8.6, 20], 0.2);
  f.add(ell([5.8, 5.4, 5.6], [0, 0.3, 9.6])); f.add(ell([4.8, 4.4, 4.0], [0, 0.2, 14.6]), 2.4); f.add(ell([4.6, 3.2, 3.4], [0, 2.6, 8.0]), 1.6);
  for (const s of SIDES) {
    const o = sideOf(s); f.add(ell([3.4, 3.8, 3.8], add(J.hip[s], [o * 0.9, -0.5, -0.6])), 0.7); f.add(cone(J.hip[s], J.knee[s], 3.1, 2.6), 0.8); f.add(cone(J.knee[s], J.ankle[s], 2.4, 1.8), 0.6);
    f.add(cone(J.shoulder[s], J.elbow[s], 2.0, 1.75), 0.9); f.add(cone(J.elbow[s], lerp3(J.elbow[s], J.wrist[s], 0.7), 1.75, 1.45), 0.4);
  }
  pelt(f, [1, -1].flatMap((o) => [[4.6, 3.4, 13.6, 0.1, 0.4, -1, 5.4, 1.6], [1.6, 5.4, 11.6, 0.1, 0.5, -1, 5.4, 1.6], [6.6, 1.6, 8.4, 0.2, 0.7, -0.8, 4.6, 1.5]].map(([x, y, z, dx, dy, dz, L, W]) => [[x * o, y, z], [dx * o, dy, dz], L, W])), { k: 0.6, flat: 2.8 });
  const arm = (p) => { const s = p[0] > 0 ? 'L' : 'R'; return Math.min(cone(J.shoulder[s], J.elbow[s], 2.0, 1.75).d(...p), cone(J.elbow[s], J.wrist[s], 1.9, 1.7).d(...p)); };
  S.surface('body', f, { tris: 3600, crease: 1.1, ao: 0.4, colour: 1.2, whole: true, skin: near, paint: (p, n, { cav, ridge }) => { const s = 0.58 - 0.7 * cav + 0.26 * (ridge - 0.25) + 0.16 * n[2]; const a = arm(p) + 0.4 * Math.sin(p[2] * 2.2 + p[1]); return { m: a < 0.75 && Math.abs(p[0]) > 4.4 ? 'navy' : 'night', s }; } });
  const R = rng(77); for (const s of SIDES) { const o = sideOf(s); for (const [i, [x, y, z, d, L]] of [[0.6, 1.2, 0.6, [0.5, 1, 0.5], 3.2], [1.0, 1.0, -0.4, [0.7, 1, 0.0], 3.6], [0.4, 1.2, -1.2, [0.3, 1, -0.6], 3.0]].entries()) shag(S, `elbow ${s}${i}`, f, { at: add(J.elbow[s], [x * o, y, z]), flow: [d[0] * o, d[1], d[2]], L, W: 1.0, n: 2, R, m: 'navy', base: 0.5, tipS: 0.66, flank: 0.2, lift: 0.5, hug: 0.3, sink: 0.5, skin: only(`fore${s}`) }); }
  // the navy belly, a skin of its own so its edge stays clean
  const g = field([-6, -8, 3], [6, 0, 15.6], 0.2); let o = 0; for (let z = 0; z < g.n[2]; z++) for (let y = 0; y < g.n[1]; y++) for (let x = 0; x < g.n[0]; x++, o++) g.v[o] = f.at(g.lo[0] + x * g.h, g.lo[1] + y * g.h, g.lo[2] + z * g.h) - 0.15;
  const e = (x, z) => Math.hypot(x / 4.3, (z - 10.6) / 5.2); g.and({ d: (x, y, z) => Math.max((e(x, z) - 1 + 0.05 * ragged(Math.atan2(x, z - 10.6), 15)) * 3.4, y + 1.6) }, 0.1);
  S.surface('belly', g, { tris: 460, crease: 1, ao: 0.35, skin: near, paint: (p, n, { cav }) => ({ m: 'navy', s: 0.78 - 0.4 * cav + 0.16 * n[2] - 0.12 * ss(0.6, 1, e(p[0], p[2])) }) });
  return f;
}

/** The collar of purple fur and the red orb it is pinned with. */
function ruff(S, R, bodyF) {
  const f = field([-8.6, -10, 9], [8.6, 8, 22], 0.26); f.add(ell([5.6, 5.0, 3.6], [0, -0.4, 17.0])); f.add(ell([4.0, 3.4, 3.6], [0, -2.2, 14.8]), 1.6); const on = merged(f, bodyF, 2);
  S.surface('ruff mass', f, { tris: 360, error: 0.1, ao: 0.4, skin: only('chest'), paint: () => ({ m: 'violet', s: 0.3 }) });
  const o = { c: [0, -0.4], r: [5.4, 4.8], skin: only('chest'), m: 'violet', base: 0.4, tipS: 0.8, flank: 0.26, lift: 0.8, front: 0.4 };
  collar(S, 'ruff low', on, R, { ...o, z: 15.6, n: 12, L: 4.6, W: 1.25, tone: -0.08 }); collar(S, 'ruff top', on, R, { ...o, z: 17.8, n: 13, L: 4.8, W: 1.3, tone: 0.04, splay: 0.7 });
  const c = [0, -7.7, 15.0]; const g = field(sub(c, [2, 2, 2]), add(c, [2, 2, 2]), 0.13); g.add(ell([1.5, 1.3, 1.5], c));
  S.surface('orb', g, { tris: 320, ao: 0.15, skin: only('chest'), paint: (p, n) => ({ m: 'orb', s: Math.hypot(p[0] - c[0] + 0.45, p[2] - c[2] - 0.55) < 0.34 ? 1 : 0.5 + 0.24 * n[2] - 0.1 * n[0], glow: 0.08 }) });
}

const low = (x, y) => (y < 0 ? 0.28 - 0.42 * Math.exp(-(((Math.abs(x) - 1.75) / 0.85) ** 2)) + 0.1 * ss(2.4, 3.6, Math.abs(x)) : 0.3) + 0.11 * Math.max(0, y); const high = (x, y) => 1.62 + 0.13 * Math.max(-1.5, y) + 0.05 * Math.abs(x);
function head(S) {
  S.surface('head', HF, { place: H, tris: 3600, crease: 0.7, ao: 0.36, colour: 1.4, error: 0.022, whole: true, skin: (p) => MOUTH.weights(hl(p)), paint: (p, n, q) => MOUTH.inside(p) ?? { m: 'face', s: 0.7 - 0.7 * q.cav + 0.24 * (q.ridge - 0.25) + 0.12 * n[2] - 0.24 * ss(-0.2, -0.95, n[2]) - 0.12 * ss(0.5, 1, n[1]) } });
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -2.9, lipZ(0, -3) - 0.4], tongueR: [0.78, 1.3, 0.2], teeth: [['fang', 0.98, -3.6, 0.5, 1, 0.34], ['tooth', 0.72, -3.85, 0.38, 0, 0.28]], lip: lipZ });
  MOUTH.nose(S, H, { at: [0, -4.86, -0.62], r: [0.62, 0.42, 0.4] });
  // the lip, and the teeth that show where it climbs
  const at = (x) => { const q = MOUTH.front(x, lipZ(x, -3.6)); return [x, q[1], lipZ(x, q[1])]; };
  for (const o of [1, -1]) decal(S, `lip ${o}`, MOUTH.F0, { pts: [0.02, 0.5, 0.95, 1.35, 1.7].map((x) => add(at(x * o), [0, 0, o > 0 && x > 1.6 ? 0.16 : 0])), w: (t) => 0.075 * (1 - 0.45 * t), seg: 10, m: 'ink', s: 0.3, lift: 0.045, ao: 0, place: H, skin: only('head') });
  for (const [i, x] of [0.62, 0.86, 1.1, 1.32].entries()) { const q = at(x); S.sweep(`grin ${i}`, { pts: [add(q, [0, -0.02, 0.02]), add(q, [0, -0.05, -0.12]), add(q, [0, -0.02, i === 1 ? -0.42 : -0.27])].map((v) => H.p(v)), seg: 2, sides: 5, up: H.n([0, -1, 0]), caps: false, whole: true, ao: 0, width: (t) => 0.26 * (1 - 0.75 * t ** 1.4), paint: () => ({ m: 'white', s: 1 }), skin: only('head') }); }
  band(S, MOUTH.F0, H, { low, high, eyes: [EYE, [-EYE[0], EYE[1]]] });
  oneEye(S, EYES.L, { r: [2.0, 1.45] });
}
/** The eye that burns through the cloth: a cyan almond, a slit of a pupil, a spark; its shut and its glad line glow too. */
export function oneEye(S, E, { r, joint = 'L' }) {
  glassEye(S, 'eye', E, 1, { r, depth: 0.45, k: 0.88, joint: `eye${joint}`, lid: (x) => r[1] * (0.5 + 0.34 * (x / r[0])), layers: [
    { at: [0, 0], r, m: 'eye', s: (x, z) => 0.8 - 0.46 * ss(-0.1, 0.8, z / r[1]) - 0.2 * ss(0.5, 1, Math.abs(x / r[0])), glow: 0.28, rings: 3 }, { at: [-0.1 * r[0], 0], r: [0.12 * r[0], 0.8 * r[1]], m: 'ink', s: 0 }, { at: [0.16 * r[0], 0.12 * r[1]], r: [0.13 * r[0], 0.16 * r[1]], m: 'white', s: 1, glow: 0.4 },
  ] });
  if (process.argv[1]?.endsWith('look.mjs')) return;
  const q = r[0] / 1.75; const line = (nm, pts) => S.sweep(nm, { pts: pts.map(([x, z]) => add(E.at, add(mul(E.axes[1], -0.3 + 0.08 * x * x), add(mul(E.axes[0], x * q), mul(E.axes[2], z * q))))), seg: 9, sides: 6, up: mul(E.axes[1], -1), ao: 0, occludes: false, width: (t) => 0.2 * q * (0.3 + 0.7 * Math.sin(Math.PI * t) ** 0.6), thick: 0.13 * q, paint: () => ({ m: 'eye', s: 0.72, glow: 0.35 }), skin: only(`${nm}`) });
  line(`shut${joint}`, [[-1.4, 0.0], [-0.7, -0.42], [0, -0.5], [0.8, -0.25], [1.5, 0.3]]); line(`happy${joint}`, [[-1.4, -0.5], [-0.7, 0.2], [0, 0.42], [0.8, 0.2], [1.5, -0.35]]);
}

function ears(S, R) {
  for (const s of SIDES) {
    const o = sideOf(s); const e = foxEar(S, `ear ${s}`, { root: J.ear[s], D: unit([o * 0.42, 0.06, 0.9]), F: [o * 0.4, -1, 0.1], o, w: 2.9, h: 9.4, lining: 'navy', m: 'face', joint: `ear${s}`, back: 0.6 });
    const r = e.at(-0.6, 0.6, -0.2); lockOf(S, `down ${s}`, { pts: [r, add(r, add(mul(e.D, 1.3), mul(e.X, 0.4))), add(r, add(mul(e.D, 2.5), mul(e.X, 1.0))), add(r, add(mul(e.D, 3.6), mul(e.X, 1.3)))], out: e.F, W: 0.8, seg: 4, m: 'face', base: 0.66, tipS: 0.9, flank: 0.3, ao: 0.3, skin: e.skin }, R, 3);
  }
}

/** The mane: off the brow and over in hooked licks, out behind the ears, and down the back to the hips. */
function mane(S, R) {
  const f = field([-12, -14, 11], [12, 12, 40], 0.32); f.add(ell([7.2, 6.6, 6.4], [0, -1.0, 29.0])); f.add(ell([6.4, 4.7, 4.0], [0, -4.9, 27.6]), 2); f.add(ell([7.2, 4.8, 6.8], [0, 2.8, 25.4]), 2.5); f.add(ell([5.6, 3.0, 5.0], [0, 4.4, 18.8]), 2.5); f.sub(ell([7.4, 8, 7.0], [0, -10.4, 19.8]), 0.6);
  S.surface('mane mass', f, { tris: 560, error: 0.15, ao: 0.4, paint: (p) => ({ m: 'mane', s: 0.5 - 0.14 * ss(26, 18, p[2]) }), skin: (p) => maneW(p, 0.35) });
  const row = (nm, o) => maneRow(S, nm, f, R, { skin: maneW, lean: 0.3, ...o });   // all of it leans to its left, as if the wind stood there
  const LONG = { k: 2, vary: 0.4, base: 0.62, flank: 0.38, full: 0.28, jit: 0.1 };   // down the back: long, narrow, no two alike, or they lie in tiers
  row('back low', { ...LONG, n: 8, at: (u) => [u * 4.6, 7.5, 21.4 - 0.8 * Math.abs(u)], flow: (u) => [u * 0.3 + 0.1, 0.2, -1], L: (u) => 9.6 - 2.4 * Math.abs(u), W: 1.5, tone: -0.18, lift: 0.7, hook: 0, scatter: 2.6 });
  row('back mid', { ...LONG, n: 11, at: (u) => [Math.sin(u * 1.45) * 7.6, 1.6 + Math.cos(u * 1.45) * 6, 26.0], flow: (u) => [u * 0.5 + 0.12, 0.2, -1], L: 11.6, W: 1.5, tone: -0.1, lift: 0.9, hook: 0.3, scatter: 3.4 });
  row('back top', { ...LONG, n: 11, at: (u) => [Math.sin(u * 1.5) * 7.4, 0.6 + Math.cos(u * 1.5) * 6, 30.6], flow: (u) => [u * 0.65, 0.4, -1], end: (u) => [u * 1.0, 0.4, -0.7], L: 11.4, W: 1.5, tone: -0.02, lift: 1.1, hook: 0.5, scatter: 3 });
  row('nape', { n: 6, at: (u) => [u * 5.2, 3.2, 35.0 - 1.2 * u * u], flow: (u) => [u * 0.6, 0.8, -0.8], end: (u) => [u * 0.8, 0.9, -0.5], L: 10.6, W: 1.7, hug: 0.6, lift: 1.0, hook: 0.5, vary: 0.36, scatter: 1.6, base: 0.62, flank: 0.38 });
  for (const o of [1, -1]) row(`side ${o}`, { n: 5, at: (u) => [o * 6.6, 1.0 + 0.6 * u, 27.0 + 4.8 * u], flow: (u) => [o, 0.45, -0.05 + 0.4 * u], end: (u) => [o, 0.3, 0.1 + 0.6 * u], L: (u) => 7.6 + 0.6 * u, W: 1.9, hug: 0.2, lift: 0.9, hook: 1.1 });
  for (const o of [1, -1]) row(`cheek ${o}`, { n: 3, at: (u) => [o * 6.9, -2.2 + 0.6 * u, 27.0 + 2.6 * u], flow: (u) => [o * 0.25, 1, 0.1 + 0.3 * u], end: (u) => [o * 0.7, 1, -0.1 + 0.4 * u], L: 7.6, W: 1.7, hug: 0.55, lift: 0.9, hook: 0.7, k: 2 });
  row('crown', { n: 5, at: (u) => [u * 5.2, -0.4, 35.6 - 1.4 * u * u], flow: (u) => [u * 0.8, 1, 0.2], end: (u) => [u * 0.8, 0.9, 0.55], L: 8.6, W: 2.1, hug: 0.35, lift: 1.2, hook: 1.3, vary: 0.34 });
  row('dome', { n: 7, at: (u) => [u * 5.8, -5.4, 33.4 - 1.6 * u * u], flow: (u) => [u * 0.6, 1, 0.6], end: (u) => [u * 0.8, 0.8, 0.9], L: 9.6, W: 1.9, hug: 0.5, lift: 1.2, hook: 1.1, vary: 0.34, scatter: 0.8 });
  row('brow', { n: 9, at: (u) => [u * 6.4, -10.6 + 3.0 * u * u, 26.8 + 0.3 * u * u], flow: (u) => [u * 0.42 + 0.12, 0.3, 1], end: (u) => [u * 0.8, 0.8, 0.8], L: (u) => 11.4 - 2.4 * Math.abs(u), W: 1.55, hug: 0.5, lift: 1.5, hook: 1.0, base: 0.36, vary: 0.36, flank: 0.4 });
  row('fringe', { n: 7, at: (u) => [u * 6.0, -10.0 + 2.6 * u * u, 28.4 + 0.2 * u * u], flow: (u) => [u * 0.4 + 0.2, 0.5, 1], end: (u) => [u * 0.7 + 0.2, 0.9, 0.9], L: 8.6, W: 1.3, hug: 0.42, lift: 1.7, hook: 1.4, base: 0.6, vary: 0.4, flank: 0.4, k: 2 });
  for (const o of [1, -1]) row(`temple ${o}`, { n: 3, at: (u) => [o * 6.9, -5.8 + 0.8 * u, 27.6 + 1.3 * u], flow: () => [o, 0.1, 0.35], end: (u) => [o, 0.1, -0.2 + 0.7 * u], L: 5.4, W: 1.3, hug: 0.2, lift: 0.6, hook: 0.6 });
}

/** Red and blue wisps over the open right paw, a spark over the left. */
function wisps(S) {
  const lick = (nm, c, pts, w, m, joint) => S.sweep(nm, { pts: pts.map((v) => add(c, v)), seg: 9, sides: 6, up: [0, -1, 0.1], caps: false, occludes: false, ao: 0, width: (t) => w * Math.sin(Math.PI * (0.08 + 0.9 * t)) ** 0.8 + 0.02, thick: (t) => 0.5 * w * Math.sin(Math.PI * (0.08 + 0.9 * t)) + 0.02, paint: ({ t, side: x }) => ({ m, s: 0.86 - 0.5 * t - 0.2 * Math.abs(x), glow: 0.4 }), skin: only(joint) });
  const r = J.wisp.R; const l = J.wisp.L;
  lick('wisp red', r, [[0.5, 0, -1.4], [-0.5, 0, -0.2], [-1.0, 0, 1.0], [-0.2, 0, 2.2], [-0.5, 0, 3.6]], 0.62, 'red', 'wispR'); lick('wisp blue', r, [[1.9, -0.2, -0.6], [1.5, -0.2, 0.8], [2.2, -0.2, 2.0], [1.8, -0.2, 3.6]], 0.55, 'blue', 'wispB'); lick('wisp small', r, [[3.2, 0.2, 0.6], [3.0, 0.2, 1.4], [3.4, 0.2, 2.2]], 0.3, 'blue', 'wispB');
  lick('spark blue', l, [[0.2, 0, -1.0], [-0.5, 0, 0.2], [0.3, 0, 1.2], [-0.3, 0, 2.6]], 0.42, 'blue', 'wispL'); lick('spark red', l, [[-1.4, 0.1, -0.8], [-1.7, 0.1, 0.4], [-1.2, 0.1, 1.4]], 0.32, 'red', 'wispL'); lick('spark small', l, [[1.4, -0.1, 0], [1.2, -0.1, 0.8], [1.6, -0.1, 1.6]], 0.26, 'blue', 'wispL');
}

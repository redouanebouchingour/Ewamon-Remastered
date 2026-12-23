// Dunevenom (what Scorpit becomes): an ambush under the sand. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a low, broad scorpion banded in gold and brown from its brow to its sting; a mask of a head, a golden V of a brow that ends in two points,
// a brown crown with a golden dome in it and a spike behind; narrow white and violet eyes, two hooked jaws and wet fangs between them; two pincers as big as
// its head, carried low in front, banded, their hollows violet and dripping; two pairs of arched legs, gold, brown and a golden claw; a body in
// overlapping crescents; a tail of nine rings that rises to its left and curls over to a golden hood, and in the hood a drop of milky glass, violet on its
// shadow side, its foot in a crown of lime venom, one long drip below.
// The stance is the game's: facing -Y, crouched on four planted legs, pincers low and open, the sting over its head.
import { across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, sideOf, skinBy } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';
import { layEye, on, skinPatch } from './burrowyrm.mjs';
import { eyesOn, horn, lashes, mouthDisc } from './grubolt.mjs';
import { RAMPS as PUP, WORLD, bulbOf, pincer, ringed } from './scorpit.mjs';

const RAMPS = {
  ...PUP, gold: [[0, '#4a2610'], [0.2, '#824a1c'], [0.4, '#b87030'], [0.58, '#e09644'], [0.76, '#f8b254'], [0.9, '#ffc876'], [1, '#ffe4b0']],
  brown: [[0, '#20130c'], [0.2, '#42281a'], [0.4, '#643e26'], [0.6, '#865432'], [0.78, '#a87042'], [0.92, '#c88e5a'], [1, '#e2b080']],
  glass: [[0, '#58206a'], [0.25, '#8c3e94'], [0.5, '#cc94cc'], [0.75, '#f6e6f4'], [1, '#ffffff']],
  lime: [[0, '#6a8c10'], [0.3, '#a8c824'], [0.6, '#dcec50'], [0.85, '#f0fa80'], [1, '#fcffc0']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const HEAD = [[ell([6.9, 5.6, 5.2], [0, -10.6, 16.0]), 0], [ell([4.3, 3.6, 3.0], [0, -14.2, 13.2]), 1.8], [ell([5.2, 4.2, 3.2], [0, -11.6, 13.2]), 1.5], ...both(ell([2.0, 1.6, 1.0], [4.3, -14.0, 12.4])).map((q) => [q, 0.9])];
const face = skinOf(HEAD);
export const EYES = eyesOn(face, 3.75, 15.1, { tilt: 20, flat: 0.35, k: 0, y0: -28 });
const ER = [2.35, 1.85];
export const MOUTH = eyeOn(face.front(0, 11.4, 0.04, -28), 1, 0, 0.5);
const legOf = (hip, knee, ankle, d) => { const q = (o, e) => ({ hip: [o * hip[0], hip[1], hip[2]], knee: [o * knee[0], knee[1] + e * 0.5, knee[2]], ankle: [o * ankle[0], ankle[1] + e, ankle[2]] }); return { L: q(1, -d), R: q(-1, d) }; };
export const LEGS = { 1: legOf([5.4, -1.4, 14.4], [12.0, -3.0, 20.0], [17.0, -5.0, 9.4], 0.7), 2: legOf([5.4, 5.6, 15.0], [11.4, 9.0, 20.2], [15.8, 12.6, 9.4], -0.7) };
const TOE = { 1: [2.0, -1.0], 2: [1.8, 1.6] };   // how far the claw's point stands beyond the ankle
const SPINE = [[0, -8.0, 16.2], [0, -1.6, 16.4], [0, 5.0, 16.6], [0.4, 10.6, 18.0], [1.0, 14.4, 20.6]];
export const TAIL = [[0.8, 13.4, 19.8], [3.2, 17.6, 24.0], [5.2, 18.6, 29.4], [5.6, 15.6, 34.6], [4.4, 10.2, 38.0], [2.6, 4.4, 38.8], [1.2, -0.6, 37.2], [0.6, -3.4, 34.6]]; const TR = [4.9, 4.5, 4.1, 4.0, 4.0, 4.0, 4.3, 4.9];
export const TAIL_N = 7; export const BULB = [0.45, -4.1, 32.7];
export const J = {
  head: [0, -6.8, 15.6], abdomen: [0, 3.4, 15.4], tail: Array.from({ length: TAIL_N }, (_, i) => spline(TAIL, (i / TAIL_N) * 0.96)), jaw: [0, -13.0, 11.6], mand: { L: [4.1, -14.0, 11.8], R: [-4.1, -14.0, 11.8] },
  claw: lr([6.2, -7.6, 14.0]), claw2: lr([12.4, -10.6, 17.4]), hand: lr([16.0, -14.4, 13.8]), pinch: {},
};
export const CLAW = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit([-o * 0.2, -0.42, -0.86]); const x = unit(across([-o, -0.62, 0.0], y)); return [s, placeAt(J.hand[s], [x, y, cross(x, y)], 1.16)]; }));
for (const s of SIDES) J.pinch[s] = CLAW[s].p([1.4, 0.8, 0]);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  head(S); trunk(S); tail(S); legs(S); for (const s of SIDES) arm(S, s);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

/** The brow's line: how high over it a point of the head lies (below 0 under it). */
const overBrow = (p) => p[2] - (15.6 + 0.62 * Math.abs(p[0]) + 0.2 * (p[1] + 14)) ;
function head(S) {
  const f = field([-9.6, -20, 7.6], [9.6, -3.6, 25.4], 0.2); for (const [q, k] of HEAD) f.add(q, k);
  // the V of the brow, thick over the nose, ending in two free points
  f.add(both(cone([0.2, -16.0, 15.0], [4.4, -14.2, 18.3], 1.35, 1.25)), 0.5); f.add(both(cone([4.4, -14.2, 18.3], [8.0, -10.8, 21.6], 1.25, 0.2)), 0.4); f.add(ell([1.5, 1.3, 1.9], [0, -16.4, 14.2]), 0.5);
  for (const s of SIDES) f.add(ell([ER[0] * 0.92, 0.2, ER[1] * 0.92], EYES[s].at, EYES[s].axes), 0.5);
  const sh = (p, n, { cav, ridge }) => 0.62 + 0.2 * n[2] - 0.08 * n[0] - 0.36 * cav + 0.2 * (ridge - 0.28);
  S.surface('head', f, { tris: 3000, crease: 1.0, ao: 0.2, whole: true, colour: 0.9, error: 0.02, skin: on('head'), paint: (p, n, q) => ({ m: p[1] > -8.4 ? 'brown' : 'gold', s: sh(p, n, q) - 0.2 * ss(12.4, 10, p[2]) - 0.14 * ss(1.2, 0.8, Math.hypot((Math.abs(p[0]) - 3.75) / 2.6, (p[2] - 15.1) / 2.1)) }) });
  // the brown crown, a golden dome left free in it
  const dome = (p) => (Math.hypot(p[0] / 2.5, (p[1] + 10.6) / 2.3) - 1) * 2.3; const crown = (p) => Math.max(-overBrow(p) + 1.5, 17.4 - p[2]);
  skinPatch(S, 'crown', f, [-7.4, -17, 17], [7.4, -4.6, 24.4], (p) => Math.max(crown(p), -dome(p), p[1] + 5.4), { h: 0.17, by: 0.14, tris: 900, skin: on('head'), paint: (p, n, q) => ({ m: 'brown', s: sh(p, n, q) - 0.08 }) });
  for (const o of [1, -1]) horn(S, `cheek ${o}`, { pts: [[o * 5.2, -13.4, 13.4], [o * 6.6, -12.6, 14.0], [o * 8.0, -11.2, 15.8]], R: 1.0, seg: 6, sides: 7, m: 'gold', col: (t, _, top) => 0.5 + 0.2 * t + 0.12 * top, skin: on('head') });
  horn(S, 'spike', { pts: [[0, -7.4, 19.6], [0, -7.2, 22.2], [0, -6.2, 24.6], [0, -4.6, 26.6]], R: (t) => 2.1 * (1 - t ** 1.4) + 0.04, up: [0, -1, 0], seg: 9, sides: 9, m: 'gold', col: (t, side, top) => 0.42 + 0.3 * t + 0.12 * top, skin: on('head') });
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const [rx, rz] = ER; const lid = (x) => 0.42 * rz + 0.3 * x;
    layEye(S, E, f, WORLD, 1, () => glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.5, k: 0.87, lid, joint: `eye${s}`, layers: [
      { at: [0, 0], r: [rx * 0.92, rz * 0.94], m: 'white', s: 0.96, glow: 0.1, rings: 4 }, { at: [-0.35 * o, -0.2], r: [1.05, 1.3], m: 'eye', s: (x, z) => mix(0.45, 1, ss(0.4, -1.3, z)), glow: 0.15, rings: 3 }, { at: [-0.38 * o, -0.1], r: [0.34, 0.95], m: 'ink', s: 0.02 }, { at: [-0.72, 0.1], r: [0.28, 0.26], m: 'white', s: 1, glow: 0.35 },
    ] }), { lens: [...ER, 0.5], keep: 0.4, off: 0.1 });
    lashes(S, f, { ...E, s }, ER, { w: 0.32, m: 'ink', s: 0.05 });
  }
  mouthDisc(S, MOUTH, [1.7, 1.2]);
  // hooked jaws in two colours, wet fangs between them
  for (const s of SIDES) {
    const o = sideOf(s); const [x, y, z] = J.mand[s];
    horn(S, `mandible ${s}`, { pts: [[x - o * 0.4, y + 1.0, z + 0.8], [x + o * 0.9, y - 1.0, z - 1.0], [x + o * 0.8, y - 2.2, z - 3.2], [x - o * 0.7, y - 3.0, z - 5.4]], R: (t) => 1.5 * (1 - 0.2 * t) * (1 - ss(0.35, 1, t) ** 1.5 * 0.97), up: [o, -0.4, 0.3], seg: 12, sides: 8, m: 'gold', col: (t, _, top) => (t < 0.36 ? { m: 'brown', s: 0.6 + 0.16 * top } : { m: 'gold', s: 0.54 + 0.16 * top + 0.2 * t }), skin: on(`mand${s}`) });
    horn(S, `fang ${s}`, { pts: [[o * 1.35, -16.2, 11.8], [o * 1.5, -16.8, 10.2], [o * 1.3, -16.7, 8.2]], R: (t) => 0.85 * (1 - ss(0.2, 1, t) ** 1.5 * 0.96), up: [0, -1, 0], seg: 6, sides: 7, m: 'glass', col: (t, side) => 0.92 - 0.4 * Math.max(0, side * o) - 0.3 * ss(0.25, 0, t), glow: 0.06, skin: on('jaw') });
  }
}

const BODY = [0, 0.13, 0.25, 0.38, 0.5, 0.64, 0.76, 0.89, 1];
function trunk(S) {
  const r = (u) => spline1([7.4, 8.6, 8.4, 7.2, 5.6], u);
  ringed(S, 'trunk', { pts: SPINE, cuts: BODY, r, flat: 0.8, m: (i) => (i % 2 ? 'brown' : 'gold'), tone: (i) => (i % 2 ? 0.02 : 0), skin: (p, u) => { const a = ss(0.34, 0.56, u); return [['root', 1 - a], ['abdomen', a]]; }, sides: 24, per: 4, lip: 0.09, belly: 0.22 });
}
function tail(S) {
  const skin = (p, u) => chainW('tail', TAIL_N, 'abdomen', u); const cuts = [0, 0.07, 0.15, 0.22, 0.31, 0.38, 0.47, 0.54, 0.64, 0.71, 0.83, 1];
  ringed(S, 'tail', { pts: TAIL, cuts, r: (u) => spline1(TR, u), up: (u, t) => cross([1, 0, 0], t), m: (i) => (i % 2 ? 'brown' : 'gold'), tone: (i) => 0.03 * Math.sin(i * 2.1), skin, sides: 16, per: 4, lip: 0.14, belly: 0.02, caps: false });
  // the hood's dark lining, so nothing shows between it and the glass
  const T = unit(sub(TAIL[7], TAIL[6])); const f = field(sub(TAIL[7], [6, 6, 6]), add(TAIL[7], [6, 6, 6]), 0.4); f.add(ell([4.4, 4.4, 4.4], add(TAIL[7], mul(T, -1.0)))); S.surface('hood', f, { tris: 240, ao: 0.4, whole: true, skin: on(`tail${TAIL_N}`), paint: () => ({ m: 'brown', s: 0.2 }) });
  const lick = (w) => 0.42 * Math.max(0, Math.sin(w * 4 + 0.6)) ** 1.6 + 0.24 * Math.max(0, Math.sin(w * 7 + 2.0)) ** 2;
  bulbOf(S, { c: BULB, r: 4.9, d: [0.06, 0.2, 1], cap: null, reach: -0.62, lick, joint: `tail${TAIL_N}`, drips: [[0, -0.2, 5.0, 0.75]], dripM: 'glass', tris: [900, 520, 0], glint: [-0.6, -0.55, 0.4], tone: 0.06 });
  horn(S, 'venom tip', { pts: [add(BULB, [0, -0.2, -4.3]), add(BULB, [0, -0.2, -5.4]), add(BULB, [0, -0.2, -7.2])], R: (t) => 1.9 * (1 - t) ** 1.4 + 0.1, up: [0, -1, 0], seg: 7, sides: 9, m: 'lime', col: (t) => ({ m: 'lime', s: 0.72 - 0.2 * t }), glow: 0.22, ao: 0, skin: on(`tail${TAIL_N}`) });
}

function legs(S) {
  for (const [n, q] of Object.entries(LEGS)) for (const s of SIDES) {
    const { hip, knee, ankle } = q[s]; const N = `${n}${s}`; const o = sideOf(s); const [tx, ty] = TOE[n]; const tip = [ankle[0] + o * tx, ankle[1] + ty, 0]; const way = unit([ankle[0] - hip[0], ankle[1] - hip[1], 0]);
    const f = field([0, 1, 2].map((i) => Math.min(hip[i], knee[i], ankle[i]) - 4), [0, 1, 2].map((i) => Math.max(hip[i], knee[i], ankle[i]) + 4), 0.24); f.add(cone(hip, lerp3(hip, knee, 0.4), 2.4, 2.0)); f.add(cone(lerp3(hip, knee, 0.4), knee, 1.9, 1.7), 0.6); f.add(cone(knee, ankle, 1.7, 1.55), 0.6);
    const W = skinBy([[`leg${N}`, cone(hip, knee, 2.2, 2.2)], [`shin${N}`, cone(knee, ankle, 2.0, 1.7)]], 2.4);
    S.surface(`leg ${N}`, f, { tris: 460, crease: 0.9, ao: 0.4, whole: true, skin: W, paint: (p, m, { cav }) => ({ m: 'brown', s: 0.62 + 0.2 * m[2] - 0.6 * cav }) });
    // golden plates over the knee and the ankle, a golden claw to stand on
    const A = lerp3(hip, knee, 0.42); const B = lerp3(knee, ankle, 0.42); const bow = add(knee, add(mul(way, 0.5), [0, 0, 0.7])); const up = unit(add(way, [0, 0, 0.8]));
    S.sweep(`knee ${N}`, { pts: [A, lerp3(A, bow, 0.6), bow, lerp3(bow, B, 0.5), B], seg: 12, sides: 12, up, whole: true, ao: 0.4, width: (t) => spline1([2.55, 2.45, 2.65, 2.1, 1.85], t) * (1 - 0.06 * ss(0.05, 0, t)), bump: (t, a) => 0.05 * Math.max(0, Math.sin(a)) ** 6 - 0.07 * Math.exp(-(((t - 0.3) / 0.03) ** 2)), paint: ({ n: m, t }) => ({ m: 'gold', s: 0.62 - 0.2 * Math.exp(-(((t - 0.3) / 0.03) ** 2)) + 0.2 * m[2] - 0.3 * ss(0.06, 0, t) - 0.25 * ss(0.94, 1, t) }), skin: (p) => W(p) });
    horn(S, `claw ${N}`, { pts: [lerp3(knee, ankle, 0.8), add(ankle, [0, 0, -0.6]), add(lerp3(ankle, tip, 0.5), mul(way, 0.9)), tip], R: (t) => 2.35 * (1 - 0.15 * t) * (1 - ss(0.3, 1, t) ** 1.5 * 0.96), up: way, seg: 12, sides: 9, m: 'gold', col: (t, _, top) => (t > 0.3 && t < 0.42 ? { m: 'brown', s: 0.5 + 0.12 * top } : 0.56 + 0.16 * top + 0.16 * t - 0.3 * ss(0.05, 0, t)), skin: (p, { t }) => { const k = ss(0.1, 0.32, t); return [[`shin${N}`, 1 - k], [`foot${N}`, k]]; } });
  }
}

function arm(S, s) {
  const [a, b, c] = [J.claw[s], J.claw2[s], J.hand[s]]; const f = field([0, 1, 2].map((i) => Math.min(a[i], b[i], c[i]) - 4), [0, 1, 2].map((i) => Math.max(a[i], b[i], c[i]) + 4), 0.24);
  f.add(cone(a, b, 2.1, 2.0)); f.add(ell([2.6, 2.5, 2.4], b), 0.2); f.add(cone(b, c, 2.0, 2.4), 0.3);
  const W = skinBy([[`claw${s}`, cone(a, b, 2.1, 2.3)], [`hand${s}`, cone(add(b, mul(sub(c, b), 0.4)), c, 2.0, 2.4)]], 2.0); const seam = (p) => { const q = sub(b, a); return dot(sub(p, a), q) / dot(q, q); };
  S.surface(`arm ${s}`, f, { tris: 560, crease: 0.9, ao: 0.4, whole: true, skin: W, paint: (p, n, { cav }) => ({ m: seam(p) > 0.62 ? 'gold' : 'brown', s: 0.6 + 0.2 * n[2] - 0.6 * cav }) });
  const g = [2.4, 5.2, 0]; const along = (p) => p[1] + 0.25 * p[0] + 0.12 * Math.sin(p[2] * 1.3); const stripes = (p, k) => (k ? Math.abs(along(p) - 4.0) - 0.7 : Math.min(Math.abs(along(p) - 0.6) - 0.85, Math.abs(along(p) - 4.0) - 0.62));
  pincer(S, s, { place: CLAW[s], joints: [`hand${s}`, `pinch${s}`], gap: g, geode: 0.12, tris: [1200, 760], palm: [[ell([3.4, 3.2, 3.0], [0.3, 0.6, 0]), 1.0]], fix: { pts: [[-0.4, 0.4, 0], [-2.0, 3.2, 0], [-1.9, 6.6, 0], [0.0, 9.6, 0], [2.4, 11.0, 0]], r: [3.1, 3.1, 2.7, 1.8, 0.14] }, mov: { pts: [[1.8, 0.8, 0], [4.6, 2.2, 0], [6.0, 4.8, 0], [5.4, 8.0, 0]], r: [2.4, 2.2, 1.7, 0.14] }, band: () => ({ m: 'gold', s: 0.62 }), stripes });
  // venom that runs out of the hollow
  for (const [i, [q, L, w]] of [[[0.2, 6.4, 0], 3.2, 0.7], [[4.2, 5.6, 0.2], 2.2, 0.5]].entries()) { const p = CLAW[s].p(q); S.sweep(`drool ${s}${i}`, { pts: [add(p, [0, 0, 1]), p, add(p, [0.05, 0, -L * 0.5]), add(p, [0, 0, -L])], seg: 8, sides: 7, up: [0, -1, 0], ao: 0, whole: true, occludes: false, width: (t) => w * (1.4 - 1.8 * ss(0.05, 0.5, t) + 1.3 * ss(0.5, 0.86, t)) * (1 - 0.6 * ss(0.86, 1, t)), paint: ({ n }) => ({ m: 'glass', s: 0.72 + 0.22 * n[2] - 0.3 * Math.max(0, n[0]), glow: 0.05 }), skin: on(`hand${s}`) }); }
}

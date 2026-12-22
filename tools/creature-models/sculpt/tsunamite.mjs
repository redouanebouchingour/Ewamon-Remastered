// Tsunamite (Water / Rock, Tidespine grown up): the great wave lizard. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: Tidespine's stance with a crocodile's head: a long snout with crooked white fangs over a cream jaw, a narrow green eye under a heavy brow, two
// striped dark horns, dark spikes and studs behind the cheek; teal skin that shades to blue, cracked like scales over the back; a cream belly laid in plates; a
// tall webbed sail, violet at the rim and the root, sea green between, on dark rays; a violet crest on down the tail; forearms in blocks of violet and blue
// crystal; webbed hands and feet with dark claws; grey boulders on the knees and studs on thighs and shoulders; the tail's leaf grey-green with mauve knots,
// violet below; a glowing cyan stone set in a ring on each hip. The puddle and the drops round it are scenery.
import { DEG, across, add, both, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { eyeFront, finOf, inlay, lashes, outline } from './gnashfin.mjs';
import { SIDES, cell, gem, kit, mouthOf, sideOf, skinBy, snap } from './lib/kit.mjs';
import { clawArm, fangs, glassEye, gums, jawOf, sail } from './lib/kit2.mjs';
import { sm } from './lib/skin.mjs';
import { boulder, saurian, toWorld, tongueOf, worldField } from './tidespine.mjs';

const RAMPS = {
  skin: [[0, '#0a2438'], [0.2, '#174a62'], [0.42, '#24748a'], [0.62, '#36a0a4'], [0.82, '#5cc8c0'], [1, '#a8f0e4']],
  belly: [[0, '#6c5830'], [0.3, '#b89c5c'], [0.55, '#e6cc84'], [0.8, '#fae6a4'], [1, '#fff6cc']],
  stone: [[0, '#1c2626'], [0.25, '#48585a'], [0.5, '#7c8e8c'], [0.75, '#acbcb8'], [1, '#e0ece6']],
  horn: [[0, '#101010'], [0.35, '#2e2e2c'], [0.65, '#585852'], [1, '#a0a094']],
  violet: [[0, '#1a1034'], [0.25, '#3c2358'], [0.5, '#643a80'], [0.75, '#905aa4'], [1, '#c490cc']],
  amethyst: [[0, '#241440'], [0.25, '#4c2c70'], [0.48, '#7c48a0'], [0.68, '#7470c0'], [0.86, '#74a8dc'], [1, '#c0e8fa']],
  web: [[0, '#1c1c44'], [0.25, '#34306a'], [0.5, '#2f6484'], [0.75, '#30948e'], [1, '#6ad0b8']],
  aqua: [[0, '#2c6c9c'], [0.5, '#6cb4dc'], [1, '#c4f0fa']],
  leaf: [[0, '#22383a'], [0.35, '#4c6e6c'], [0.65, '#7c9c94'], [1, '#bcd4c4']],
  knot: [[0, '#3c2c44'], [0.5, '#8c6c94'], [1, '#dcc4d8']],
  glow: [[0, '#0c5494'], [0.45, '#2090d0'], [0.75, '#48c0ec'], [1, '#9ceafc']],
  eye: [[0, '#0a4c1c'], [0.4, '#18a03c'], [0.75, '#3cdc58'], [1, '#b4ffa8']],
  ink: [[0, '#04070c'], [0.5, '#0c1826'], [1, '#2c4860']],
  white: [[0, '#b0b8a8'], [1, '#ffffff']],
  bone: [[0, '#b0a484'], [1, '#fffcec']],
  mouth: [[0, '#38080c'], [0.5, '#943038'], [1, '#e87c74']],
  tongue: [[0, '#a83c48'], [1, '#f49088']],
};

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
const SP = [[0, -7.8, 29.0, 3.4], [0, -5.2, 26.8, 3.7], [0, -2.2, 24.0, 4.6], [0, 1.0, 20.4, 5.9], [0, 4.6, 16.8, 6.4], [0, 8.4, 13.6, 5.7], [0.5, 12.2, 10.9, 4.4], [3.2, 15.8, 9.2, 3.45], [7.4, 17.6, 8.8, 2.85], [11.6, 17.2, 11.0, 2.3], [13.9, 16.2, 15.2, 1.9], [14.3, 15.4, 20.0, 1.5], [13.6, 14.8, 24.8, 1.0]];
const BELLY = [[0, [0, -1, -0.5]], [0.25, [0, -1, -0.35]], [0.42, [0, -0.6, -1]], [0.55, [0, 0, -1]], [0.68, [0, 0.2, -1]], [0.78, [1, 0.2, -0.6]], [1, [1, 0, 0]]];
const N = SP.length - 1; const TU = [6, 7.2, 8.4, 9.6, 10.8].map((i) => i / N);
export const TAIL_JOINTS = TU.length;
export const J = {
  body: [0, 8.0, 13.6], chest: [0, 2.2, 19.0], neck: [0, -2.2, 23.8], head: [0, -6.6, 28.4], hip: lr([4.0, 8.0, 13.4]), knee: lr([6.3, 2.6, 9.2], 0.5), ankle: lr([6.4, 6.4, 3.8], 1.0),
  shoulder: lr([5.6, -0.6, 20.8]), elbow: lr([9.0, 0.6, 16.0]), wrist: lr([8.0, -6.0, 13.0]), sail: [0, 4.4, 21.6], tail: TU.map((u) => spline(SP, u).slice(0, 3)), fan: spline(SP, 10.6 / N).slice(0, 3),
};
const over = (p) => ss(-0.2, 0.7, p[1] * 0.12 + (p[2] - 12) * 0.03);
const B = saurian({
  SP, BELLY, J, box: [[-11.4, -12.4, 1.8], [17.8, 23, 34]], leg: [4.8, 3.5, 2.9, 2.4], toe: 7.0, half: (u) => mix(44, 60, ss(0.1, 0.35, u)) - 14 * ss(0.5, 0.7, u) - 32 * ss(0.78, 0.92, u), neckU: 0.14, chestU: 0.2, bodyU: 0.36, tailU: TU, tris: [5800, 2400, 560], clawM: 'horn', plates: 17, seat: 2.9, web: 'aqua',
  mass: [[ell([6.4, 5.2, 5.6], [0, 0.8, 19.8]), 1.6], [ell([6.2, 6.0, 5.4], [0, 7.4, 14.6]), 1.8]],
  marks: (p, n) => { const q = cell([p[0], p[1], p[2] * 0.9], 2.5, 7); return -0.15 * ss(0.34, 0.05, q.gap) * over(p) * ss(-0.3, 0.3, n[2] + n[1] * 0.6) + 0.05 * (q.tone - 0.5) + 0.1 * ss(6, 3.4, Math.hypot((Math.abs(p[0]) - 8.5) * 0.8, p[1] - 3.4, (p[2] - 12) * 0.7)); },
});
const { F, X } = B;

export const HEAD = { at: [0, -9.6, 31.2], pitch: 5, k: 1.82 };
const HP = placeAt(HEAD.at, [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]], HEAD.k);
const lipZ = (x, y = 0) => -1.42 + 0.03 * x * x + 0.17 * Math.max(0, y + 4.4) + 0.09 * Math.sin((y + 6.4) * 1.9);
const HF = field([-4, -8.0, -3.6], [4, 4.2, 4.2], 0.115);
HF.add(ell([2.6, 2.8, 2.15], [0, 0.5, 0.45])); HF.add(ell([2.55, 2.3, 1.6], [0, -0.1, -0.65]), 0.9); HF.add(cone([0, -1.2, -0.3], [0, -5.6, -0.95], 1.65, 1.05), 1.0); HF.add(ell([1.32, 0.95, 0.92], [0, -6.05, -0.9]), 0.5);
HF.add(cone([0, -0.6, 1.6], [0, -5.4, -0.15], 0.75, 0.5), 0.7); HF.add(both(cone([0.55, -3.6, 0.45], [2.2, -1.1, 1.75], 0.3, 0.52)), 0.4); HF.add(both(cone([2.2, -1.1, 1.75], [2.5, 1.2, 1.9], 0.52, 0.3)), 0.4); HF.add(both(ell([0.4, 0.45, 0.32], [0.66, -6.35, -0.2])), 0.25);
HF.sub(both(ell([0.13, 0.32, 0.11], [0.76, -6.7, -0.14], [unit([1, 0.5, 0.5]), unit([-0.4, 1, 0]), unit([-0.5, -0.2, 1])])), 0.08);
const ER = [1.75, 1.3];
const E0 = Object.fromEntries(SIDES.map((s) => [s, eyeFront(HF, sideOf(s) * 1.95, 0.62, { sink: 0.02, side: 0.8, flat: 0.35, tilt: 20 })]));
export const EYES = Object.fromEntries(SIDES.map((s) => [s, toWorld(E0[s], HP)]));
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k, 0.24, ER[1] / HEAD.k], E0[s].at, E0[s].axes), 0.2);
J.eye = { L: EYES.L.at, R: EYES.R.at }; J.jaw = HP.p([0, -0.4, -1.0]);
const headW = () => [['head', 1]]; const one = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(4410); const K = kit(S, RAMPS);
  B.draw(S); head(S, R); for (const s of SIDES) arm(S, s, R); fin(S, K); crest(S); studs(S, R); tailLeaf(S, R);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

function head(S, R) {
  const yc = -1.9; let xc = 0.2; while (HF.at(xc, yc, lipZ(xc, yc)) < 0) xc += 0.03; xc -= 0.13;
  const mouth = mouthOf(HF, { lipZ, xc, yc, yb: 0, deep: 1.0 }); mouth.carve(); const gum = gums(mouth, lipZ, 0);
  S.surface('head', HF, { tris: 3600, place: HP, whole: true, crease: 0.55, ao: 0.32, error: 0.02, colour: 1.2, skin: headW, paint: (p, n, { cav, ridge }) => {
    const inn = gum(p, n); if (inn) return inn; if (Math.hypot((Math.abs(p[0]) - 0.78) / 0.2, (p[1] + 6.55) / 0.32, (p[2] + 0.14) / 0.13) < 1) return { m: 'ink', s: 0.2 };
    const q = cell(p, 0.95, 5); return { m: 'skin', s: 0.55 + 0.24 * n[2] - 0.6 * cav + 0.24 * (ridge - 0.25) - 0.1 * ss(0.16, 0.03, q.gap) * ss(-0.4, 0.4, n[2]) }; } });
  jawOf(S, mouth, lipZ, { yc, deep: 1.0, place: HP, fur: 'belly', tone: 0.74, tris: 800, chin: [[ell([1.1, 0.9, 0.5], [0, -5.4, -2.0]), 0.5]] }); tongueOf(S, HP, [0, -3.4, -1.9], [0.85, 2.0, 0.26]);
  inlay(S, 'cheek', HF, [-3.4, -2.6, -3.2], [3.4, 2.4, 0.6], (p) => Math.max(-sm(-(p[2] - lipZ(p[0], p[1]) + 0.04), -(Math.hypot(p[1] + 0.4, (p[2] + 1.5) * 0.7) - 1.8), 0.5), yc - 0.12 - p[1]), { h: 0.1, by: 0.08, place: HP, tris: 420, skin: headW, paint: (p, n, { cav }) => ({ m: 'belly', s: 0.72 + 0.2 * n[2] - 0.4 * cav }) });
  fangs(S, mouth, lipZ, HP, HEAD.k, [[1, 10, 0.75, 0.2, 1], [-1, 12, 0.6, 0.18, 1], [1, 24, 0.95, 0.24, 1], [-1, 22, 0.9, 0.24, 1], [1, 36, 0.55, 0.17, 1], [-1, 34, 0.6, 0.18, 1], [1, 48, 0.72, 0.2, 1], [-1, 47, 0.75, 0.2, 1], [1, 62, 0.5, 0.16, 1], [-1, 62, 0.55, 0.16, 1], [1, 17, 0.8, 0.2, 0], [-1, 17, 0.75, 0.2, 0], [1, 30, 0.55, 0.16, 0], [-1, 29, 0.6, 0.17, 0], [1, 42, 0.65, 0.18, 0], [-1, 41, 0.55, 0.17, 0], [1, 56, 0.45, 0.15, 0], [-1, 55, 0.5, 0.15, 0]], { inset: 0.12 });
  const WF = worldField(HF, HP, HEAD.at, HEAD.k, HEAD.pitch);
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const X1 = (l) => l.map(([x, y, z]) => HP.p([x * o, y, z])); const lid = (x) => 0.36 + 0.34 * x;
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.7, k: 0.9, lid, joint: `eye${s}`, layers: [{ at: [0, 0], r: ER, m: 'eye', s: (x, z) => 0.35 + 0.5 * ss(0.4, -1.0, z), glow: 0.22 }, { at: [-0.2 * o, -0.1], r: [0.26, 0.92], m: 'ink', s: 0.03 }, { at: [-0.62 * o, 0.0], r: [0.24, 0.26], m: 'white', s: 1, glow: 0.3 }] });
    lashes(S, WF, E, s, [ER[0], ER[1] * 1.2], { w: 0.3, low: -0.1 });
    S.sweep(`horn ${s}`, { pts: X1([[1.25, -0.1, 1.9], [1.6, 0.5, 3.0], [1.75, 1.5, 4.2], [1.5, 2.6, 4.9]]), seg: 14, sides: 8, up: HP.n([0, -1, 0.4]), width: (t) => 1.3 * (1 - t ** 1.4) + 0.05, bump: (t) => 0.05 * Math.sin(t * 34), ao: 0.35, paint: ({ t, top }) => ({ m: 'horn', s: 0.42 + 0.2 * Math.sin(t * 40) + 0.16 * top + 0.12 * t }), skin: headW });
    for (const [i, [a, b, r]] of [[[2.5, 0.9, 0.5], [3.3, 2.2, 0.9], 0.55], [[2.45, 1.0, -0.6], [3.2, 2.2, -0.6], 0.48], [[2.1, 1.0, -1.6], [2.8, 2.0, -2.0], 0.42]].entries()) S.sweep(`cheek spike ${s}${i}`, { pts: X1([a, a.map((v, j) => mix(v, b[j], 0.55)), b]), seg: 4, sides: 6, up: [0, 0, 1], width: (t) => HEAD.k * r * (1 - t ** 1.7) + 0.04, ao: 0.3, paint: ({ t, top }) => ({ m: 'horn', s: 0.4 + 0.22 * top + 0.2 * t }), skin: headW });
  }
  for (const [i, [y, z, L]] of [[2.3, 2.1, 1.5], [3.1, 1.0, 1.4]].entries()) S.sweep(`nape spike ${i}`, { pts: [[0, y - 0.4, z - 0.3], [0, y + L * 0.5, z + 0.3], [0, y + L, z + 0.9]].map(HP.p), seg: 4, sides: 6, up: [1, 0, 0], width: (t) => 1.0 * (1 - t ** 1.6) + 0.04, thick: (t) => 0.7 * (1 - t ** 1.6) + 0.03, ao: 0.3, paint: ({ t }) => ({ m: 'horn', s: 0.4 + 0.3 * t }), skin: headW });
}

/** An arm in blocks of crystal from the elbow to the wrist; a webbed hand with long dark claws. */
function arm(S, s, R) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const bones = skinBy([['chest', ell([5.2, 4.6, 5.2], [0, 0.6, 20.0])], [`arm${s}`, cone(a, e, 2.4, 2.0)], [`fore${s}`, cone(e, w, 2.0, 1.8)]], 1.5);
  clawArm(S, s, { a, e, w, k: 1.35, bones, size: 1.72, m: 'skin', cm: 'horn', cs: 0.44, spur: false, long: 1.25, open: 0.12, hold: [0.5, -0.35, 0.8], tris: [700, 560], tone: 0.02 });
  const y = unit(sub(w, e)); const z = across([o * 0.75, -0.2, 0.7], y); const x = cross(y, z); const P = placeAt(e, [x, y, z]); const L = Math.hypot(...sub(w, e)); const fore = one(`fore${s}`); const wd = placeAt(w, [x, y, z]);
  /** One block of crystal: a box half as big as `h`, its corners cut off by `cuts` [normal, share of the reach], every face its own shade, light towards the top of the arm's outside. */
  const slab = (nm, at, h, g, cuts, t = 0) => {
    const c = Math.cos(g * DEG); const q = Math.sin(g * DEG); const ax = [[1, 0, 0], [0, c, q], [0, -q, c]].map((v) => P.n(v)); const f = field(h.map((v) => -v - 0.4), h.map((v) => v + 0.4), 0.17); f.add(rbox(h, [0, 0, 0], 0.06)); const planes = [...cuts.map(([n, k]) => [unit(n), k]), ...[[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((n) => [n, 1])];
    const reach = (n) => Math.abs(n[0]) * h[0] + Math.abs(n[1]) * h[1] + Math.abs(n[2]) * h[2]; for (const [n, k] of planes.slice(0, cuts.length)) f.and({ d: (x1, y1, z1) => n[0] * x1 + n[1] * y1 + n[2] * z1 - k * reach(n) }, 0.03);
    const tones = planes.map(() => (R() - 0.5) * 0.16); const pl = placeAt(P.p(at), ax);
    S.surface(`${nm} ${s}`, f, { tris: 110, place: pl, ao: 0.35, crease: 0.5, error: 0.04, colour: 0.6, whole: true, skin: fore, paint: (p, n) => { let b = 0; planes.forEach(([m], k) => { if (dot(m, n) > dot(planes[b][0], n)) b = k; }); const w1 = pl.n(n); return { m: 'amethyst', s: 0.44 + t + tones[b] + 0.26 * w1[2] + 0.2 * ss(-h[1], h[1], -p[1]) * ss(-0.2, 0.9, n[2]) - 0.2 * ss(0.97, 0.85, dot(planes[b][0], n)) * -1 * 0.6 }; } });
  };
  const E1 = [[[1, 0, 1], 0.72], [[-1, 0, 1], 0.72], [[1, 0, -1], 0.74], [[-1, 0, -1], 0.74]];
  slab('cuff', [0, L * 0.86, 0], [2.25, 0.85, 2.2], 0, E1, -0.12); slab('block', [0, L * 0.6, 0.15], [2.5, 1.35, 2.45], 4, [...E1, [[0, 1, 1], 0.86]], -0.04); slab('plate', [0, L * 0.26, 0.45], [2.8, 1.75, 2.6], 10, [...E1, [[0, 1, 1], 0.84]], 0.04);
  slab('crown', [0, -L * 0.06, 2.0], [2.1, 2.5, 1.5], -28, [[[1, -1.2, 0], 0.62], [[-1, -1.2, 0], 0.62], [[1, 0, 1], 0.7], [[-1, 0, 1], 0.7], [[0, -1, 1], 0.72]], 0.14);
  // webs between the fingers
  const h = 1.72; for (const q of [-0.62, 0.62]) S.sweep(`web ${s}${q}`, { pts: [[q * h, 1.3 * h, 0.05], [q * 1.2 * h, 2.2 * h, 0.12], [q * 1.3 * h, 2.8 * h, -0.05]].map(wd.p), seg: 4, sides: 6, up: z, width: (t) => h * mix(0.42, 0.62, t), thick: 0.2, round: 0.5, ao: 0.2, paint: ({ t }) => ({ m: 'aqua', s: 0.4 + 0.4 * t }), skin: one(`hand${s}`) });
}

/** The great sail from the nape to the root of the tail, fanned out in a plane turned to its left. */
function fin(S, K) {
  const us = [0.15, 0.19, 0.235, 0.28, 0.325, 0.37, 0.415, 0.46]; const L = [6.0, 11.5, 16.6, 20.8, 20.6, 18.4, 15.0, 10.6]; const deg = [-20, -9, 3, 16, 33, 51, 69, 86];
  const d = unit([0.52, 0.82, 0]); const up = across([-0.04, -0.06, 1], d); const out = cross(d, up); const roots = us.map((u) => X.back(F, u, 0, -0.6).p); const tips = us.map((u, i) => { const c = X.back(F, 0.31, 0, -4).p; return add(c, mul(add(mul(up, Math.cos(deg[i] * DEG)), mul(d, Math.sin(deg[i] * DEG))), L[i] + 2)); });
  const bows = us.map((u, i) => mul(add(mul(up, 0.75), mul(d, -0.5)), 0.075 * L[i])); const w = (p, v) => { const k = ss(0.05, 0.4, v); return [...B.w(p).filter(([j]) => ['chest', 'body', 'neck'].includes(j)).map(([j, x]) => [j, x * (1 - k)]), ['sail', Math.max(k, 0.02)]]; };
  sail(S, K, 'sail', { roots, tips, bows, r: 0.62, cut: 0.17, reach: 0.93, m: 'violet', s: 0.2, face: out, tris: 2200, nv: 13, nu: 8, thick: 0.26, seg: 9, puff: 0.35, spikeM: 'violet', skin: (p, u, v) => w(roots[Math.round(u * 7)], v),
    paint: ({ i, x, v, rib, back }) => { const c = cell([i * 7 + x * 3.2, v * 13, 0], 1.0, 11); const mid = ss(0.12, 0.34, v) * ss(0.95, 0.66, v); const seam = ss(0.16, 0.03, c.gap); if (mid > 0.45 + 0.2 * (c.tone - 0.5)) return { m: 'web', s: 0.42 + 0.42 * mid * (0.6 + 0.5 * c.tone) - 0.2 * seam - 0.12 * ss(0.12, 0, rib) - (back ? 0.02 : 0) }; return { m: 'violet', s: 0.42 + 0.34 * ss(0.62, 1, v) - 0.12 * ss(0.1, 0, rib) - 0.08 * seam }; } });
}
/** The low violet crest that runs on down the tail. */
function crest(S) {
  const pts = Array.from({ length: 12 }, (_, i) => X.back(F, mix(0.455, 0.74, i / 11), 0, -0.2)); const w = (t) => { const k = clampI(t * 11); return B.w(pts[k].p); }; const clampI = (v) => Math.min(11, Math.max(0, Math.round(v)));
  S.sweep('crest', { pts: pts.map((q) => q.p), seg: 44, sides: 6, up: (t) => pts[clampI(t * 11)].n, width: () => 0.42, thick: (t, sa) => (sa > 0 ? 2.5 * (1 - 0.6 * t) * (0.62 + 0.38 * Math.abs(Math.sin(t * Math.PI * 7))) * Math.min(1, (1 - t) * 8) : 0.6), ao: 0.4, whole: true, paint: ({ top, t }) => ({ m: 'violet', s: 0.4 + 0.3 * top + 0.05 * Math.sin(t * 40) }), skin: (p, { t }) => w(t) });
}

function studs(S, R) {
  const put = (nm, from, r, tone = 0, m = 'stone', flat = 0.7) => { const p = snap(F, from); const n = F.grad(...p, 1); const y = across([0, 0, 1], n); boulder(S, nm, { at: add(p, mul(n, r * 0.05)), r: [r, r * 1.12, r * flat], axes: [cross(y, n), y, n], R, m, tone, skin: () => B.w(p), tris: r > 1.3 ? 130 : 70, cuts: r > 1.3 ? 10 : 8 }); };
  for (const s of SIDES) {
    const o = sideOf(s); const k = J.knee[s]; put(`knee ${s}`, add(k, [o * 0.6, -3.4, -0.4]), 2.3, 0.08); put(`thigh a ${s}`, [o * 10, k[1] + 2.2, 13.8], 1.6, 0.02); put(`thigh b ${s}`, [o * 9.4, k[1] - 0.6, 12.0], 0.9, 0.08); put(`thigh c ${s}`, [o * 10, k[1] + 1.0, 11.0], 1.05, 0.06); put(`thigh d ${s}`, [o * 10, k[1] + 3.6, 11.6], 0.8);
    put(`shoulder a ${s}`, [o * 5.4, 0.2, 24.6], 1.15, 0.05); put(`shoulder b ${s}`, [o * 6.6, 2.4, 23.8], 1.0, 0.1); put(`shoulder c ${s}`, [o * 6.6, 1.2, 22.8], 0.7);
    // the lit stone on the hip, in its ring
    const c = snap(F, [o * 8, 10.4, 16.4]); const n = F.grad(...c, 1.2); const y = across([0, 0, 1], n); const x = cross(y, n); const sk = () => B.w(c); gem(S, `light ${s}`, { at: add(c, mul(n, 0.2)), out: n, up: y, w: 1.4, h: 1.75, t: 0.7, m: 'glow', glow: 0.22, skin: sk, sides: 8 });
    S.sweep(`ring ${s}`, { pts: Array.from({ length: 15 }, (_, i) => { const g = ((i - 1) / 12) * 2 * Math.PI; return add(add(c, mul(n, 0.15)), add(mul(x, Math.cos(g) * 1.85), mul(y, Math.sin(g) * 2.2))); }), seg: 24, sides: 6, up: n, width: () => 0.46, thick: 0.5, caps: false, ao: 0.2, paint: ({ top, t }) => ({ m: 'stone', s: 0.36 + 0.24 * top + 0.06 * Math.sin(t * 50) }), skin: sk });
  }
}

function tailLeaf(S, R) {
  const a = X.at(0.85); const b = X.at(1); const y = unit(sub(b, a)); const nrm = across([0.45, -0.9, 0.1], y); const x = cross(y, nrm); const P = placeAt(a, [x, y, cross(x, y)]);
  const skin = (p) => { const k = ss(-0.5, 2.5, dot(sub(p, a), y)); return [['tail4', 1 - k], ['fan', k]]; }; const LEAF = outline([[[0, -2.6], [2.6, 0.2], [4.8, 3.8], [5.3, 7.4], [3.4, 11.0], [0, 13.0]], [[0, 13.0], [-3.4, 11.0], [-5.3, 7.4], [-4.8, 3.8], [-2.6, 0.2], [0, -2.6]]]);
  finOf(S, 'leaf', { poly: LEAF, T: 0.85, rim: 0.24, place: P, h: 0.18, tris: 1000, skin, camber: (u) => 0.05 * u * u, paint: (p, n, { e, cav }) => { const u = Math.abs(p[0]); const low = p[1] < 4.4 - 0.24 * u + 0.5 * Math.sin(p[0] * 2); const vein = ss(0.2, 0.04, Math.abs((((p[1] - 0.7 * u) / 2.4) % 1 + 1) % 1 - 0.5) * 2.4); return low ? { m: 'amethyst', s: 0.4 + 0.24 * ss(0, 4, u) + 0.12 * ss(-0.6, 0, e) } : { m: 'leaf', s: 0.56 + 0.2 * ss(-0.7, 0, e) - 0.2 * vein - 0.3 * cav }; } });
  S.sweep('leaf stem', { pts: [a, add(a, mul(y, 4)), add(a, mul(y, 8)), add(a, mul(y, 12))], seg: 10, sides: 8, up: nrm, width: (t) => mix(1.7, 0.3, t), thick: (t) => mix(1.9, 0.9, t), ao: 0.3, paint: ({ top, t }) => ({ m: t > 0.62 ? 'leaf' : 'skin', s: 0.55 + 0.16 * top }), skin });
  for (const f of [1, -1]) for (const [i, [u, v, r]] of [[-2.6, 9.4, 0.95], [2.9, 8.8, 1.1], [-3.2, 6.6, 0.85], [2.0, 6.2, 0.95], [-1.9, 4.6, 0.7], [3.4, 4.8, 0.6]].entries()) boulder(S, `knot ${f}${i}`, { at: P.p([u, v, 0.05 * u * u + 0.95 * f]), r: [r, r * 1.25, 0.6], axes: [x, y, cross(x, y)], R, m: 'knot', tone: 0.06, skin, tris: 40, cuts: 6 });
}

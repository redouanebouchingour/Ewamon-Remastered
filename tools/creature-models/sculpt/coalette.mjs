// Coalette (Fire / Rock, the first of the coal kaiju): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a squat baby kaiju of coal, near black with a breath of violet; a great round head sunk between the shoulders, a heavy sloping brow over yellow
// slit eyes that glow red underneath, a short blunt snout, a sulking mouth over a dark red jaw; in its round belly an ember burning in a ring; little arms held
// out, stub feet, cream claws; a crown of small flames on the skull and more of them down the nape, the back and the tail; a fat tail in blocks, dark red below,
// that swings out to its left and climbs into a tall curling plume of fire. The back is cracked slabs of coal.
// The stance is the game's: facing -Y on both feet, the tail turned to its left so that the plume shows from the front.
//
// The body is the saurians' (`saurian` in sculpt/tidespine.mjs). Shared from here: `headOf` (a saurian head: skull, jaw, eyes, all from one field), `flameTuft`, `slabs`. Caldermole and
// Pyrothal are built with them.
import { DEG, across, add, both, clamp, cone, cross, ell, field, mix, mul, placeAt, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { eyeFront, inlay, lashes } from './gnashfin.mjs';
import { fire } from './darkone.mjs';
import { SIDES, cell, crackLine, mouthOf, sideOf, skinBy } from './lib/kit.mjs';
import { clawArm, glassEye, gums, jawOf } from './lib/kit2.mjs';
import { sm } from './lib/skin.mjs';
import { saurian, toWorld, tongueOf, worldField } from './tidespine.mjs';

export const RAMPS = {
  skin: [[0, '#08070b'], [0.22, '#191621'], [0.45, '#2e2937'], [0.65, '#484253'], [0.84, '#6b6478'], [1, '#9389a0']],
  belly: [[0, '#1c0608'], [0.3, '#471210'], [0.55, '#742014'], [0.8, '#a5381a'], [1, '#d0602c']],
  stone: [[0, '#140c10'], [0.5, '#3a2a32'], [1, '#6c5862']],
  fire: [[0, '#5c0c06'], [0.25, '#a81e08'], [0.46, '#e0400a'], [0.66, '#fa7008'], [0.86, '#ffa414'], [1, '#ffcc34']],
  core: [[0, '#5c1408'], [0.25, '#a82c0c'], [0.5, '#e65a0a'], [0.75, '#ff9a14'], [1, '#ffd84a']],
  eye: [[0, '#b84606'], [0.4, '#f08c0c'], [0.75, '#ffc828'], [1, '#ffec88']],
  claw: [[0, '#5c4030'], [0.4, '#a88060'], [0.75, '#dcbc92'], [1, '#fff0d0']],
  ink: [[0, '#050306'], [0.5, '#150c12'], [1, '#4a3840']],
  ember: [[0, '#8a2408'], [0.5, '#d85c10'], [1, '#ff9c30']],
  white: [[0, '#c8b8a8'], [1, '#ffffff']],
  bone: [[0, '#a88a68'], [1, '#fff2d8']],
  mouth: [[0, '#2e0608'], [0.5, '#8e2618'], [1, '#e87848']],
  tongue: [[0, '#a03020'], [1, '#f49060']],
};

// ==== shared by the line ================================================================================================

/**
 * A saurian's head from its own field `F` (made with the mouth shut, in its own numbers, `k` world units each) at `at`, its snout `pitch` degrees down: the eyes are found on the skin and get
 * their lid bulge at once, so pivots can be read before anything is built. draw(S, { paint, … }) makes the head with its mouth, the jaw, the tongue, the cheek and the eyes.
 */
export function headOf({ F, at, pitch, k, lipZ, yc, deep = 1, r, eye: [ex, ez, eo], jawAt = [0, -0.4, -1.1], bulge = 0.24, joint = 'head' }) {
  const c = Math.cos(pitch * DEG); const s0 = Math.sin(pitch * DEG); const H = placeAt(at, [[1, 0, 0], [0, c, s0], [0, -s0, c]], k);
  const E0 = Object.fromEntries(SIDES.map((s) => [s, eyeFront(F, sideOf(s) * ex, ez, eo)])); const EYES = Object.fromEntries(SIDES.map((s) => [s, toWorld(E0[s], H)]));
  for (const s of SIDES) F.add(ell([r[0] / k, bulge, r[1] / k], E0[s].at, E0[s].axes), 0.22);
  const headW = () => [[joint, 1]];
  return {
    H, EYES, eye: { L: EYES.L.at, R: EYES.R.at }, jaw: H.p(jawAt),
    draw(S, { paint, tris = 3000, jawTris = 700, chin = [], jawM = 'belly', jawTone = 0.7, tongue = null, cheek = null, layers, lid = () => 9, depth = 0.75, lash = 0.32, lashM = 'ink', teeth = null, crease = 0.6, colour = 1.2, throatBack = 0 }) {
      let xc = 0.2; while (F.at(xc, yc, lipZ(xc, yc)) < 0) xc += 0.03; xc -= 0.13;
      const mouth = mouthOf(F, { lipZ, xc, yc, yb: throatBack, deep }); mouth.carve(); const gum = gums(mouth, lipZ, throatBack);
      S.surface('head', F, { tris, place: H, whole: true, crease, ao: 0.32, error: 0.02, colour, skin: headW, paint: (p, n, i) => gum(p, n) ?? paint(p, n, i) });
      jawOf({ ...S, sweep: (n, o) => (n === 'tongue' && tongue ? 0 : S.sweep(n, o)) }, mouth, lipZ, { yc, deep, place: H, fur: jawM, tone: jawTone, tris: jawTris, chin }); if (tongue) tongueOf(S, H, ...tongue);
      if (cheek) inlay(S, 'cheek', F, cheek.lo, cheek.hi, (p) => Math.max(-sm(-(p[2] - lipZ(p[0], p[1]) + 0.04), -cheek.sd(p), 0.5), yc - 0.12 - p[1]), { h: 0.1, by: 0.08, place: H, tris: cheek.tris ?? 420, skin: headW, paint: (p, n, { cav }) => ({ m: jawM, s: jawTone + 0.2 * n[2] - 0.4 * cav }) });
      if (teeth) teeth(mouth, H);
      const WF = worldField(F, H, at, k, pitch);
      for (const s of SIDES) { glassEye(S, `eye ${s}`, EYES[s], sideOf(s), { r, depth, k: 0.9, lid, joint: `eye${s}`, layers: layers(sideOf(s)) }); lashes(S, WF, EYES[s], s, [r[0], Math.max(r[1], r[0] * 0.75)], { w: lash, low: -0.1, m: lashM }); }
    },
  };
}
/** The slit eye of the coal kaiju: gold, darker under the brow. */
export const slitEye = (r, { pupil = [0.26, 0.8], look = 0.1, glow = 0.24 } = {}) => (o) => [
  { at: [0, 0], r, m: 'eye', s: (x, z) => 0.5 + 0.45 * ss(0.5 * r[1], -0.7 * r[1], z), glow }, { at: [-look * r[0] * o, -0.06 * r[1]], r: [pupil[0] * r[0], pupil[1] * r[1]], m: 'ink', s: 0.03 }, { at: [(-look - 0.3) * r[0] * o, 0.26 * r[1]], r: [0.2 * r[0], 0.2 * r[0]], m: 'white', s: 1, glow: 0.3 },
];
/**
 * A tuft of fire on a skin: one tall S of a lick and shorter ones beside it. `at` its root, `up` the way it burns, `side` the way its licks stand next to each other, `L` its height, `W` its
 * half width, `bow` how strongly it curls (its sign the way it leans).
 */
export function flameTuft(S, name, { at, up, side, L, W, bow = 0.16, n = 3, skin, tris = 230, h = 0.24, sink = 1.0, ...o }) {
  const U = unit(up); const Q = across(side, U); const B = cross(U, Q); const P = (a, b, c) => add(at, add(add(mul(Q, a), mul(U, b)), mul(B, c))); const w = W;
  // [where it stands, height, girth, curl, how far it leans out]: they part from one another as they rise, or two of them close to a ring
  const spec = [[0, 1, 0.62, 1, 0.1], [-0.8, 0.6, 0.44, -0.5, -1.0], [0.85, 0.72, 0.44, 0.5, 1.0], [-0.35, 0.42, 0.4, -0.4, -0.5], [0.3, 0.5, 0.4, 0.5, 0.5]].slice(0, n);
  const list = spec.map(([x, l, r, b, d], i) => { const H = L * l; const q = Math.abs(bow) * H * b * Math.sign(bow); const e = (t) => x * w * mix(0.75, 1.25, t) + d * w * 0.95 * t * t; const z = i > 2 ? (i % 2 ? 0.75 : -0.75) * w : 0; return { pts: [P(e(0), -sink, z * 0.6), P(e(0.3) + q * 0.6, H * 0.3, z), P(e(0.64) - q * 0.4, H * 0.64, z * 1.2), P(e(1) + q, H, z * 1.5)], r: [r * w * 1.05, r * w * 1.05, r * w * 0.55, 0.04] }; });
  return fire(S, name, list, { skin, tris, h, soft: 0.6 * w, top: 1.0, tip: 0.8, edge: 0.4, glow: 0.34, ...o });
}
/** Coal in slabs: dark seams between uneven plates; `on(p)` 0..1 where they show. */
export const slabs = (c, seed, on = () => 1, deep = 0.3) => (p) => { const q = cell(p, c, seed); return on(p) * (-deep * ss(0.34, 0.06, q.gap) + 0.2 * (q.tone - 0.5)); };

// ==== Coalette ==========================================================================================================

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
const SP = [[0, -4.6, 16.4, 4.9], [0, -3.0, 13.8, 5.5], [0, -1.0, 11.0, 6.6], [0, 1.4, 8.8, 6.9], [0, 5.4, 7.6, 5.9], [0.6, 9.8, 6.4, 4.7], [3.6, 13.6, 5.9, 4.1], [8.2, 15.4, 6.2, 3.7], [12.8, 15.0, 8.8, 3.35], [15.6, 14.0, 13.6, 2.9], [15.9, 13.3, 18.4, 2.45], [15.2, 12.9, 21.6, 2.0], [14.6, 12.7, 23.4, 1.2]];
const BELLY = [[0, [0, -1, -0.5]], [0.2, [0, -1, -0.3]], [0.34, [0, -0.6, -1]], [0.46, [0, 0, -1]], [0.6, [0, 0.2, -1]], [0.74, [1, 0.2, -0.6]], [1, [1, 0, 0]]];
const N = SP.length - 1; const TU = [5, 6.4, 7.8, 9.2, 10.4].map((i) => i / N);
export const TAIL_JOINTS = TU.length;
export const J = {
  body: [0, 3.0, 7.6], chest: [0, -0.6, 11.0], neck: [0, -3.0, 14.6], head: [0, -4.2, 16.8], hip: lr([4.4, 2.2, 7.0]), knee: lr([6.8, -1.4, 5.0], 0.3), ankle: lr([6.6, 0.8, 2.6], 0.6),
  shoulder: lr([5.6, -2.4, 13.0]), elbow: lr([9.2, -2.8, 10.6]), wrist: lr([10.6, -6.2, 9.4]), sail: [0, 2.8, 15.0], tail: TU.map((u) => spline(SP, u).slice(0, 3)), fan: spline(SP, 10.8 / N).slice(0, 3),
};
const rock = slabs(3.3, 9, (p) => ss(-1.5, 2.5, p[1] + 0.25 * (p[2] - 8)));
const B = saurian({
  SP, BELLY, J, box: [[-11.4, -11.4, 0.8], [20.4, 21, 23.4]], leg: [3.9, 3.0, 2.6, 2.3], toe: 4.9, half: (u) => mix(48, 66, ss(0.06, 0.2, u)) - 26 * ss(0.4, 0.56, u) - 14 * ss(0.7, 0.9, u), neckU: 0.1, chestU: 0.16, bodyU: 0.28, tailU: TU, tris: [4600, 1700, 460],
  mass: [[ell([7.0, 6.2, 6.2], [0, 0.2, 9.2]), 1.6]], clawM: 'claw', foot: 0.42, seat: 3.8,
  marks: (p) => { const u = B.X.near(p); const t = (u - 0.36) * 13; const f = t - Math.floor(t); return rock(p) * ss(0.44, 0.34, u) - 0.3 * ss(0.36, 0.42, u) * ss(0.13, 0.02, Math.min(f, 1 - f)) + 0.06 * ss(0.36, 0.42, u) * (f - 0.4); },
});
const { F, X } = B;

const HF = field([-3.7, -4.9, -3.6], [3.7, 4.0, 3.4], 0.105);
HF.add(ell([2.75, 2.75, 2.15], [0, 0.4, 0.45])); HF.add(ell([2.85, 2.4, 1.55], [0, -0.1, -0.7]), 0.9); HF.add(cone([0, -1.0, -0.2], [0, -2.7, -0.75], 1.95, 1.4), 1.1); HF.add(ell([1.6, 0.95, 1.02], [0, -3.1, -0.72]), 0.6);
HF.add(both(cone([2.0, -1.2, 1.12], [0.7, -2.6, 0.36], 0.5, 0.42)), 0.7);   // the scowl: a heavy ridge that falls towards the snout
HF.add(both(ell([0.4, 0.4, 0.3], [0.72, -3.7, -0.32])), 0.3); HF.sub(both(ell([0.13, 0.3, 0.12], [0.76, -4.02, -0.28])), 0.08);
const lipZ = (x, y = 0) => -1.36 - 0.03 * x * x + 0.16 * Math.max(0, y + 2.6);
const ER = [2.35, 2.2];
const HEAD = headOf({ F: HF, at: [0, -6.6, 20.4], pitch: -5, k: 2.42, lipZ, yc: -1.2, deep: 0.95, r: ER, eye: [1.6, 0.04, { sink: 0.22, side: 0.62, flat: 0.4, tilt: 12 }], jawAt: [0, -0.2, -1.0] });
export const EYES = HEAD.EYES; J.eye = HEAD.eye; J.jaw = HEAD.jaw; J.crest = HEAD.H.p([0, 0.6, 2.2]); J.plume = add(J.fan, [-0.6, 0, 4.0]);
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(812);
  B.draw(S); core(S); head(S); for (const s of SIDES) arm(S, s); flames(S, R);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

/** The ember in its belly: a ring of light in a red-hot disc, its edge run into the skin. */
function core(S) {
  const c = [0, 8.8]; const q = (p) => { const x = p[0]; const z = p[2] - c[1]; const a = Math.atan2(z, x); return { r: Math.hypot(x, z) / (5.0 + 0.2 * Math.sin(a * 5 + 1) + 0.15 * Math.sin(a * 9)), a }; };
  inlay(S, 'core', F, [-6, -9, 2], [6, -1, 15], (p) => (p[1] > -1.5 ? 6 : (q(p).r - 1) * 4.6), { h: 0.18, by: 0.27, tris: 1100, colour: 1.6, crease: 0.8, skin: B.w, ao: 0.1, paint: (p) => { const { r, a } = q(p); const w = 0.03 * Math.sin(a * 7 + 1) + 0.025 * Math.sin(a * 12); const s = r < 0.27 ? mix(0.12, 1.0, ss(0.17, 0.24, r)) : 1.0 - 0.36 * ss(0.36, 0.5, r + w) - 0.62 * ss(0.62, 1.02, r + w); return { m: 'core', s, glow: 0.42 * ss(0.4, 0.95, s) }; } });
}

function head(S) {
  const coal = slabs(1.5, 21, (p) => ss(-1.6, 0.4, p[1]), 0.22);
  HEAD.draw(S, {
    tris: 3000, jawTris: 620, jawTone: 0.6, chin: [[ell([1.35, 0.9, 0.5], [0, -2.6, -2.05]), 0.5]], tongue: [[0, -2.1, -1.72], [0.95, 1.25, 0.22]], depth: 0.8, lash: 0.3, lashM: 'ember', layers: slitEye(ER, { pupil: [0.15, 0.56], look: -0.04 }), lid: (x) => 0.5 + 0.44 * x,
    cheek: { lo: [-3.5, -2.0, -3.2], hi: [3.5, 2.4, -0.2], sd: (p) => Math.hypot((p[1] + 0.7) * 0.9, (p[2] + 1.7) * 0.8) - 1.2 },
    paint: (p, n, { cav, ridge }) => { return { m: 'skin', s: 0.5 + 0.28 * n[2] - 0.55 * cav + 0.24 * (ridge - 0.25) + coal(p) }; },
  });
}

function arm(S, s) {
  const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const bones = skinBy([['chest', ell([5.8, 5.4, 5.2], [0, -0.6, 11.6])], [`arm${s}`, cone(a, e, 2.4, 2.0)], [`fore${s}`, cone(e, w, 2.0, 1.8)]], 1.5);
  clawArm(S, s, { a, e, w, k: 1.42, bones, size: 1.62, m: 'skin', cm: 'claw', cs: 0.66, spur: false, open: 0.06, long: 0.72, hold: [0.5, -0.3, 0.85], tris: [520, 460], tone: -0.03 });
}

function flames(S) {
  const H = HEAD.H; const back = (u, deg = 0) => X.back(F, u, deg, -0.2);
  for (const [i, [x, y, z, L, W, b]] of [[0.1, -0.9, 2.35, 7.6, 1.5, 0.16], [-1.6, -0.7, 1.9, 6.0, 1.25, -0.15], [1.7, -0.3, 1.95, 5.6, 1.2, 0.16], [0.3, 1.1, 2.4, 6.2, 1.35, -0.16], [-0.4, 2.5, 1.3, 4.8, 1.2, 0.15]].entries()) flameTuft(S, `crown ${i}`, { at: H.p([x, y, z]), up: [x * 0.12, 0.16 + 0.1 * y, 1], side: [1, 0.25, 0], L, W, bow: b, n: i ? 3 : 4, skin: () => [['crest', 1]] });
  for (const [i, [u, g, L, W, b]] of [[0.14, 16, 5.0, 1.25, 0.16], [0.2, -20, 6.4, 1.5, -0.15], [0.27, 16, 6.2, 1.45, 0.16], [0.34, -12, 5.2, 1.35, -0.16], [0.385, 14, 4.2, 1.15, 0.16]].entries()) { const q = back(u, g); flameTuft(S, `nape ${i}`, { at: q.p, up: add(mul(q.n, 0.8), [0.1, 0.1, 0.9]), side: [0.8, 0.6, 0], L, W, bow: b, skin: (p) => { const k = ss(0.2, 2, Math.hypot(...sub(p, q.p))); return [['chest', 1 - k], ['sail', k]]; } }); }
  for (const [i, [u, g, L, W, b]] of [[0.44, 0, 5.2, 1.3, 0.15], [0.53, 16, 7.0, 1.6, -0.15], [0.61, -10, 5.4, 1.35, 0.16], [0.68, 20, 6.4, 1.4, -0.14], [0.76, -22, 5.2, 1.25, 0.16], [0.83, 24, 5.4, 1.2, 0.15]].entries()) { const q = back(u, g); const w = B.w(q.p); flameTuft(S, `tail flame ${i}`, { at: q.p, up: add(mul(q.n, 0.7), [0, 0, 0.9]), side: [0.9, -0.4, 0], L, W, bow: b, skin: () => w }); }
  // cracks that glow through the last blocks of the tail, up into the fire
  for (const [i, [a, l]] of [[25, [0.7, 0.735, 0.765, 0.8, 0.84]], [-60, [0.72, 0.75, 0.79, 0.83]], [75, [0.735, 0.77, 0.8, 0.835]], [150, [0.74, 0.775, 0.81, 0.845]], [-120, [0.75, 0.785, 0.82]]].entries()) { const pts = l.map((u, k) => back(u, a + (k % 2 ? 5 : -5) + 4 * k).p); crackLine(S, `tail crack ${i}`, F, pts.reverse(), 0.46, (p) => B.w(p), null, 0.36, 'ember'); }
  // the plume: the end of the tail blazes up in a tall S, smaller licks round it
  const c = [15.75, 13.15, 19.4]; const P = (x, y, z) => add(c, [x, y, z]); const L = (k, ...l) => ({ pts: l.map((q) => P(...q)), r: [0.75, 1, 0.62, 0.02].map((v) => v * k) });
  fire(S, 'plume', [
    { pts: [P(-0.4, 0.2, 0.6), P(1.0, 0.0, 5.0), P(-1.3, 0.2, 9.8), P(1.0, 0, 14.0), P(-2.2, 0, 19.0)], r: [2.9, 2.5, 1.65, 0.95, 0.04] }, { pts: [P(1.4, 0.4, 3.0), P(2.6, 0.2, 6.4), P(1.4, -0.4, 9.6), P(3.6, -0.6, 13.4)], r: [1.9, 1.5, 0.9, 0.03] }, { pts: [P(-1.9, 0.3, 1.2), P(-2.4, 0, 6.6), P(-1.9, -0.6, 10.0), P(-3.8, -0.8, 13.6)], r: [1.7, 2.0, 1.0, 0.03] }, L(1.35, [1.4, 0.6, -0.6], [3.6, 0.6, 2.6], [3.0, 0.5, 5.6], [5.0, 0.4, 9.4]), L(1.35, [-1.6, 0.4, 0.4], [-4.0, 0.4, 3.0], [-3.6, 0.4, 5.8], [-6.0, 0.4, 9.8]),
    L(1.0, [2.0, -0.2, -2.6], [4.0, -0.4, -0.6], [3.9, -0.4, 1.4], [5.4, -0.4, 4.0]), L(1.0, [-1.6, -0.2, -1.8], [-3.7, -0.4, 0], [-3.7, -0.4, 1.8], [-5.2, -0.4, 4.4]), L(1.9, [0.2, 1.8, -0.6], [0.8, 2.6, 3.2], [0.0, 3.0, 5.6], [1.4, 3.4, 9.2]), L(1.1, [-0.4, -1.8, 1.6], [0.4, -2.6, 4.6], [-0.8, -2.5, 7.0], [0.4, -2.6, 10.6]),
  ], { tris: 1900, h: 0.25, soft: 0.9, soften: 0.9, N: 16, top: 1.02, tip: 0.78, edge: 0.42, glow: 0.34, skin: (p) => { const a = ss(c[2] - 2.5, c[2] + 1.5, p[2]); const b = ss(c[2] + 5, c[2] + 12, p[2]); return [['tail5', 1 - a], ['fan', a * (1 - b)], ['plume', a * b]]; } });
}
export default { build, J };

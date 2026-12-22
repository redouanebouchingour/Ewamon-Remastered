// Auroracle (Ice / Psychic, the last of the snow foxes): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a tall, slender fox all in the blues of glacier ice, pale on the face and at the tips, midnight in the folds; a calm, narrow face with slanted almond
// eyes, navy round a grey-blue iris, a diamond marked on the brow, a closed mouth; tall pointed ears, feathered down their edges, a crest between them; a mantle of
// long crystal feathers from the jaw to the front knees and back over the shoulders; slim legs that darken to navy paws; nine broad plumes in a wheel, pale along
// the upper edge and torn along the lower, each with its tip flicked up, a glint on them here and there; and splinters of ice that float round it.
// The stance is the game's: facing -Y, square on four slim legs, the wheel upright behind. Fur, ears, mouth and plumes are Shiveruff's and Blizzhowl's.
import { DEG, add, both, cone, ell, field, mix, mul, rng, sculpture, spline, ss, unit } from '../src/sculpt.mjs';
import { SIDES, decal, lockOf, shard, sideOf, skinBy, snap } from './lib/kit.mjs';
import { fanTail } from './blizzhowl.mjs';
import { FEET, collar, eyeFrame, foxEar, glassEye, hair, headFrame, inkLine, merged, nape, openMouth, pelt, shag, sockOf } from './shiveruff.mjs';

const RAMPS = {
  fur: [[0, '#04206c'], [0.2, '#0e48b0'], [0.4, '#2f80d6'], [0.58, '#66acea'], [0.76, '#a0d8f6'], [0.9, '#cdf2fc'], [1, '#f0ffff']],
  sock: [[0, '#031046'], [0.3, '#0a348c'], [0.55, '#2060ba'], [0.8, '#5c9ee2'], [1, '#b4e4f8']],
  ear: [[0, '#031a60'], [0.5, '#1a5abc'], [1, '#5ca4e6']],
  ice: [[0, '#1a5cb4'], [0.3, '#5aa8e2'], [0.55, '#9cdcf6'], [0.8, '#d2f8fe'], [1, '#ffffff']],
  ink: [[0, '#02082c'], [0.6, '#0a1c5c'], [1, '#6a92d8']],
  eye: [[0, '#040a30'], [0.4, '#28407e'], [0.7, '#7a94c4'], [1, '#c8dcf4']],
  white: [[0, '#8ab0e0'], [0.5, '#d8f0fc'], [1, '#ffffff']],
  mouth: [[0, '#4a0c38'], [0.5, '#9a2c58'], [1, '#e47c98']],
  tongue: [[0, '#8c2c50'], [0.6, '#dc7090'], [1, '#ffb0c0']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export { FEET };
export const LEG = Object.fromEntries(FEET.map((n) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -1.0, FR: 1.0, BL: 1.0, BR: -1.0 }[n]; const q = n[0] === 'F' ? { hip: [3.2, -4.6, 16.4], knee: [3.8, -3.0 + d * 0.5, 9.8], ankle: [4.0, -4.8 + d, 3.2] } : { hip: [3.4, 6.4, 16.0], knee: [4.3, 4.2 + d * 0.5, 10.4], ankle: [4.3, 8.6 + d, 4.4] }; return [n, Object.fromEntries(Object.entries(q).map(([k, p]) => [k, [o * p[0], p[1], p[2]]]))]; }));
export const PIVOT = [0, 1.5, 18];
export const HEAD = { at: [0, -10.4, 29.0], pitch: 0, k: 1.62 };
const H = headFrame(HEAD); const hl = H.back;
const HF = (() => {
  const f = field([-6.0, -7.4, -5.0], [6.0, 5.6, 5.0], 0.12);
  f.add(ell([3.5, 3.4, 3.0], [0, 0.6, 0.6])); f.add(both(ell([1.75, 2.0, 1.45], [1.9, -0.1, -0.6])), 1.0); f.add(ell([2.6, 2.6, 2.4], [0, 1.4, -1.2]), 1.0);
  f.add(cone([0, -1.4, -0.4], [0, -4.6, -1.25], 1.75, 0.72), 1.0); f.add(both(ell([0.5, 0.7, 0.42], [0.32, -4.8, -1.25])), 0.3); f.add(cone([0, -1.8, 1.1], [0, -4.4, -0.6], 0.8, 0.5), 0.6);
  f.add(cone([0, -1.0, -1.7], [0, -4.35, -2.0], 1.15, 0.5), 0.4);   // the chin
  return f;
})();
const lipZ = (x, y) => -1.62 + 0.2 * Math.min(1.4, Math.abs(x)) ** 2 - 0.05 * (y + 4);
const ER = [2.15, 1.4];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [1.66, 0.3], { sink: 0.0, tilt: 12, flat: 0.3, side: 0.85 })]));
for (const s of SIDES) HF.add(ell([1.15, 0.2, 0.72], EYES[s].local.at, EYES[s].local.axes), 0.3);
export const JAW = { hinge: [-1.1, -1.6], open: 18 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 1.1, yc: -2.7, yb: -2.0, dome: [0.36, 0.32], wall: 0.24 });
for (const [a, b, c, w] of [[[2.5, -0.9, 0.7], [3.9, 0.3, 1.1], [4.7, 2.0, 1.8], 0.7], [[2.3, -1.1, -0.1], [4.1, -0.1, 0.0], [5.5, 1.7, 0.5], 0.85], [[2.1, -1.2, -0.9], [3.8, -0.4, -1.2], [5.2, 1.1, -1.1], 0.85], [[1.6, -1.2, -1.5], [2.9, -0.6, -2.3], [4.0, 0.3, -2.7], 0.7]]) HF.add(both(hair([a, b, c], w, [0.75, -0.8, 0.15], 2.4, 0.95)), 0.22);
export const J = {
  body: [0, 3.0, 17.6], chest: [0, -3.0, 19.6], head: [0, -7.2, 24.4], jaw: H.p([0, ...JAW.hinge]), ear: { L: H.p([1.9, 0.5, 2.5]), R: H.p([-1.9, 0.5, 2.5]) },
  ruffC: [0, -9.0, 23.0], ruffS: { L: [4.4, -5.6, 23.0], R: [-4.4, -5.6, 23.0] }, ice1: [0, 0, 22], ice2: [0, 0, 22],
};
/** Nine plumes: the angle each leaves the hub at, its length; the middle one flicks to its left. */
const HUB = [0, 9.8, 18.4];
export const TAILS = [[0, 20.5], [-32, 21.5], [32, 22], [-61, 22.5], [61, 22], [-89, 21.5], [89, 22], [-115, 18], [115, 18.6]].map(([deg, L], i) => {
  const o = Math.sign(deg) || 1; const at = (d, r, y) => { const a = d * DEG; return add(HUB, [Math.sin(a) * r, y, Math.cos(a) * r]); }; const z = [0, 1.2, 1.2, 0, 0, 1.2, 1.2, 2.2, 2.2][i]; const b = i === 0 ? 0.5 : 1;
  return { deg, L, pts: [at(deg - 5 * o * b, 0.6, -0.6), at(deg + 1 * o * b, L * 0.3, 1.8 + z), at(deg + 8 * o * b, L * 0.62, 4.0 + z), at(deg + 9 * o * b, L * 0.86, 5.6 + z), at(deg - 3 * o * b, L * 1.04, 6.4 + z)] };
});
J.tail = TAILS.map((t) => [t.pts[0], spline(t.pts, 0.45)]);

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const bodyW = skinBy([
  ['body', ell([4.4, 5.2, 4.8], [0, 5.8, 18.0])], ['chest', ell([4.6, 5.2, 5.8], [0, -4.4, 19.4])],
  ...FEET.flatMap((n) => [[`leg${n}`, cone(add(LEG[n].hip, [0, 0, -1.4]), LEG[n].knee, 2.1, 1.5)], [`shin${n}`, cone(LEG[n].knee, add(LEG[n].ankle, [0, 0, 1.4]), 1.4, 1.1)], [`foot${n}`, ell([1.6, 2.0, 1.6], add(LEG[n].ankle, [0, -0.4, -1.6]))]]),
], 1.7);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(9090);
  const f = body(S, R); mantle(S, R, f); head(S, R); ears(S, R);
  TAILS.forEach((t, i) => fanTail(S, `tail ${i + 1}`, t, R, { joint: `tail${i + 1}`, W: 4.4, T: 1.8, from: 0.36, root: 0.1, tipS: 0.86, seg: 18, prof: [0.4, 0.62, 0.9, 1, 0.96, 0.78, 0.46, 0.03], lit: plume(t.deg), tears: [[0.28, -0.3, 9], [0.3, 0.3, 9], [0.36, 0.6, 8.5], [0.36, -0.55, 8.5], [0.46, 0.84, 7], [0.5, 0.86, 7], [0.6, 0.84, 5.5]].map(([u, x, L]) => [u, x * under(t.deg), L]) }));
  glints(S); splinters(S, R);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}
/** Which side of a plume (its x) hangs lowest, and the light along the other: pale above, blue below. */
const under = (deg) => (deg < 0 ? 1 : -1) * SIDE;
const SIDE = 1;
const plume = (deg) => (x, u) => (deg === 0 ? 0 : -0.24 * under(deg) * x * ss(0.1, 0.4, u)) - 0.06;

function body(S, R) {
  const f = field([-8.6, -13, 1.6], [8.6, 14.6, 30], 0.23);
  f.add(ell([4.6, 5.2, 6.0], [0, -4.2, 19.4])); f.add(ell([3.8, 6.0, 4.2], [0, 1.8, 18.0]), 2.6); f.add(ell([4.3, 4.8, 4.8], [0, 6.6, 17.8]), 2.4); f.add(cone([0, -5.6, 22], [0, -8.4, 27.4], 3.8, 3.2), 1.6);
  for (const n of FEET) { const q = LEG[n]; const o = Math.sign(q.hip[0]); if (n[0] === 'F') f.add(cone(q.hip, q.knee, 2.3, 1.45), 1.1); else { f.add(ell([2.5, 3.6, 4.6], add(q.hip, [o * 0.3, -0.5, -0.8])), 1.0); f.add(cone(add(q.hip, [0, -1, -2]), q.knee, 2.5, 1.5), 1.0); } f.add(cone(q.knee, q.ankle, 1.45, 1.05), 0.6); }
  pelt(f, [1, -1].flatMap((o) => [[4.2, 3.6, 20.8, 0.15, 0.8, -0.9, 8.0, 1.8], [5.2, 5.8, 17.0, 0.1, 0.6, -1, 7.6, 1.8], [4.4, 9.2, 18.4, 0, 0.4, -1, 7.4, 1.7], [4.2, -0.4, 20.6, 0.15, 0.9, -0.8, 7.6, 1.8], [3.8, 1.8, 16.6, 0.05, 0.9, -0.7, 6.4, 1.7], [2.0, 2.0, 22.6, 0.1, 1, -0.2, 7.0, 1.7]].map(([x, y, z, dx, dy, dz, L, W]) => [[x * o, y, z], [dx * o, dy, dz], L * (o > 0 ? 1 : 0.9), W])), { k: 0.6, flat: 2.8, lift: 0.8 });
  S.surface('body', f, { tris: 3000, crease: 1.3, ao: 0.42, colour: 1.0, whole: true, skin: bodyW, paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.7 - 0.5 * cav + 0.22 * (ridge - 0.25) + 0.16 * n[2] - 0.26 * ss(11, 4.5, p[2]) + 0.12 * ss(-2, -5, p[1]) * ss(14, 11, p[2]) + 0.05 * Math.sin(p[1] * 1.6 + p[2] * 2.1) }) });
  let k = 0; for (const o of [1, -1]) for (const [x, y, z, dx, dy, dz, L, W] of [[5.0, 8.0, 14.0, 0.1, 0.8, -1, 5.4, 1.1], [4.6, 5.0, 14.6, 0.1, 0.7, -1, 5.0, 1.1], [4.2, 9.8, 16.4, 0.1, 0.6, -1, 5.4, 1.1], [2.4, 1.6, 13.8, 0.1, 0.8, -0.9, 5.0, 1.2], [3.8, 1.8, 16.0, 0.2, 0.9, -0.9, 6.0, 1.2], [4.4, -0.6, 18.6, 0.2, 0.9, -0.9, 6.4, 1.3], [4.2, -2.0, 12.4, 0.1, 0.8, -1, 4.0, 0.9]]) shag(S, `hang ${k++}`, f, { at: [x * o, y, z], flow: [dx * o, dy, dz], L, W, n: 3, R, lift: 0.8, base: 0.36, tipS: 0.84, flank: 0.3, tone: (R() - 0.5) * 0.12, sink: 0.4, skin: bodyW });
  for (const [i, n] of FEET.entries()) { const q = LEG[n]; sockOf(S, `sock ${n}`, f, { at: q.ankle, knee: q.knee, top: 4.2, tooth: 2.4, tone: 0.16, turn: Math.sign(q.hip[0]) * 5, size: 0.82, seed: i * 1.7, tris: 420, skin: (p) => { const w = ss(q.ankle[2] + 0.9, q.ankle[2] - 0.8, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; } }); }
  return f;
}

/** The mantle: long crystal feathers from the jaw to the knees, some lit and some in shade, no row like the next. */
function mantle(S, R, bodyF) {
  const f = field([-9.4, -16, 9], [9.4, 6, 31], 0.3);
  f.add(ell([5.6, 5.0, 5.4], [0, -6.6, 23.0])); f.add(ell([5.0, 4.2, 6.0], [0, -7.2, 17.8]), 2.4); const on = merged(f, bodyF, 2.6);
  const skin = (p) => { const front = ss(-7.6, -10.6, p[1]) * ss(28, 23, p[2]); const sd = ss(2.8, 6.2, Math.abs(p[0])) * (1 - front); const o = p[0] > 0 ? 'L' : 'R'; return [['ruffC', front], [`ruff${o}`, sd], ['chest', Math.max(0, 1 - front - sd)]]; };
  S.surface('mantle mass', f, { tris: 600, error: 0.1, crease: 1.2, ao: 0.4, skin, paint: (p, n, { cav }) => ({ m: 'fur', s: 0.36 - 0.3 * cav }) });
  const o = { c: [0, -6.6], r: [5.6, 5.0], skin, lift: 1.0, splay: 0.6, m: 'fur', base: 0.46, tipS: 0.98, flank: 0.34, front: 0.35, jit: 0.15 };
  collar(S, 'mantle a', on, R, { ...o, z: 15.2, n: 8, L: 7.4, W: 1.45, a0: -104, a1: 104, tone: -0.12 }); collar(S, 'mantle b', on, R, { ...o, z: 18.2, n: 11, L: 7.6, W: 1.5, a0: -140, a1: 140, tone: -0.04 }); collar(S, 'mantle c', on, R, { ...o, z: 21.4, n: 13, L: 7.0, W: 1.45, tone: 0 });
  collar(S, 'mantle d', on, R, { ...o, z: 24.4, n: 13, L: 6.0, W: 1.3, splay: 0.8, tone: 0.03 }); collar(S, 'mantle e', on, R, { ...o, z: 26.8, n: 11, L: 4.8, W: 1.15, splay: 1, tone: 0.06 });
}

function head(S, R) {
  S.surface('head', HF, { place: H, tris: 3700, crease: 0.7, ao: 0.32, colour: 1.3, error: 0.022, whole: true, skin: (p) => MOUTH.weights(hl(p)), paint: (p, n, q) => MOUTH.inside(p) ?? { m: 'fur', s: 0.86 - 0.66 * q.cav + 0.2 * (q.ridge - 0.25) + 0.06 * n[2] - 0.3 * ss(-0.1, -0.95, n[2]) - 0.26 * ss(0.0, 2.4, p[1]) - 0.1 * ss(1.4, 3.2, Math.abs(p[0])) * ss(0.4, -0.4, p[2]) } });
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -3.2, lipZ(0, -3) - 0.42], tongueR: [0.55, 1.3, 0.17], teeth: [['fang', 0.6, -4.3, 0.4, 1, 0.24]], lip: lipZ });
  MOUTH.seam(S, H, { reach: 1.15, lip: lipZ });
  MOUTH.nose(S, H, { at: [0, -5.35, -1.0], r: [0.46, 0.34, 0.32] });
  nape(S, 'nape', MOUTH.F0, H, R, { c: [0, 0.5, 0.5], base: 0.42, tipS: 0.86, flank: 0.34 });
  // the diamond on the brow, and pale strokes fanning up from the bridge of the nose
  const line = (nm, pts, w, s) => decal(S, nm, MOUTH.F0, { pts: pts.map(([x, z]) => MOUTH.front(x, z)), w: (t) => w * Math.sin(Math.PI * mix(0.12, 0.9, t)) ** 0.6, seg: 8, across: 1, m: 'fur', s, lift: 0.04, ao: 0, place: H, skin: only('head') });
  for (const o of [1, -1]) { line(`diamond ${o}`, [[0, 1.0], [0.42 * o, 1.75], [0, 2.7]], 0.09, 0.3); line(`stroke ${o}`, [[0.95 * o, 1.75], [1.3 * o, 2.2], [1.55 * o, 2.7]], 0.12, 0.98); line(`cheek ${o}`, [[1.3 * o, -0.75], [2.0 * o, -0.5], [2.8 * o, 0.0]], 0.12, 1); } line('light', [[0, 1.45], [0, 1.8], [0, 2.2]], 0.16, 1);
  for (const [i, [x, y, z, dx, dz, L]] of [[0, -1.5, 3.3, 0.05, 1, 3.6], [0.7, -1.3, 3.2, 0.34, 0.95, 3.2], [-0.7, -1.3, 3.2, -0.34, 0.95, 3.3], [0.4, -0.1, 3.5, 0.2, 0.8, 3.4], [-0.4, 0.2, 3.5, -0.2, 0.7, 3.2], [1.2, 0.4, 3.2, 0.45, 0.6, 2.8], [-1.2, 0.4, 3.2, -0.45, 0.6, 2.8]].entries()) { const q = snap(MOUTH.F0, [x, y, z], -0.15); const e = [q, add(q, [dx * L * 0.35, 0.15 * L, dz * L * 0.35]), add(q, [dx * L * 0.7, 0.42 * L, dz * L * 0.6]), add(q, [dx * L, 0.8 * L, dz * L * 0.72])]; lockOf(S, `crest ${i}`, { pts: e.map((v) => H.p(v)), out: H.n(unit([dx * 0.3, -0.75, 0.9])), W: 0.95, seg: 6, m: 'fur', base: 0.56, tipS: 0.96, flank: 0.4, thick: 0.4, ao: 0.4, skin: only('head') }, R, 2); }
  const look = process.argv[1]?.endsWith('look.mjs');
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s);
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.7, k: 0.86, joint: `eye${s}`, lid: (x) => 1.0 + 0.08 * x, layers: [
      { at: [-0.05 * o, -0.12], r: [1.4, 1.2], m: 'eye', s: (x, z) => mix(0.3, 0.86, ss(0.4, -1.0, z)), glow: 0.06, rings: 3 }, { at: [-0.05 * o, 0.0], r: [0.5, 0.95], m: 'eye', s: 0 },
      { at: [-0.5, 0.32], r: [0.34, 0.32], m: 'white', s: 1, glow: 0.35 }, { at: [0.55, -0.42], r: [0.17, 0.16], m: 'white', s: 1, glow: 0.2 },
    ] });
    inkLine(S, `lash ${s}`, `eye${s}`, [[-1.95, 0.3], [-1.1, 0.88], [0.1, 1.14], [1.3, 1.12], [2.7, 0.8]].map(([x, z]) => E.on(x * o, z, 0.1)), 0.18);
    if (!look) inkLine(S, `shut ${s}`, `shut${s}`, [[-2.0, 0.1], [-1.0, -0.42], [0.1, -0.52], [1.2, -0.2], [2.4, 0.5]].map(([x, z]) => E.on(x * o, z)), 0.22);
  }
}

function ears(S, R) {
  for (const s of SIDES) {
    const o = sideOf(s); const e = foxEar(S, `ear ${s}`, { root: J.ear[s], D: unit([o * 0.36, 0.08, 0.93]), F: [o * 0.42, -1, 0.1], o, w: 2.3, h: 10.4, lining: 'ear', joint: `ear${s}`, back: 0.7 });
    const lick = (nm, x, y, t, dx, dy, dt, L, W, q = {}) => { const d = (k) => add(add(mul(e.X, dx * k), mul(e.F, dy * k)), mul(e.D, dt * k)); const r = e.at(x, y, t); lockOf(S, `${nm} ${s}`, { pts: [r, add(r, d(L * 0.35)), add(add(r, d(L * 0.7)), mul(e.D, 0.1 * L)), add(add(r, d(L)), mul(e.D, 0.26 * L))], out: e.F, W, seg: 5, m: 'fur', base: 0.42, tipS: 0.9, flank: 0.34, thick: 0.36, ao: 0.3, skin: e.skin, ...q }, R, 2); };
    lick('edge a', 1.0, 0.3, 4.6, 0.3, 0.05, 0.95, 4.0, 0.75); lick('edge b', 1.5, 0.3, 2.6, 0.6, 0.1, 0.8, 4.2, 0.85); lick('edge c', 1.7, 0.3, 0.6, 0.9, 0.1, 0.45, 3.8, 0.85); lick('down a', -0.7, 0.7, 0.2, 0.3, 0.15, 0.95, 4.2, 0.75, { base: 0.62, tipS: 0.98 }); lick('down b', 0.4, 0.8, -0.3, 0.4, 0.2, 0.85, 3.2, 0.75, { base: 0.62, tipS: 0.98 });
  }
}

/** Glints on the plumes: four-pointed, a hair above the fur, on both faces of the wheel. */
function glints(S) {
  for (const [i, [t, u, x, r, face]] of [[2, 0.62, 0.2, 1.1, 1], [4, 0.55, -0.1, 1.3, 1], [6, 0.62, 0.1, 1.1, 1], [1, 0.6, 0, 1.2, 1], [3, 0.66, 0.2, 1.0, 1], [5, 0.56, 0, 1.2, 1], [4, 0.6, 0.1, 1.2, -1], [3, 0.55, 0, 1.3, -1], [0, 0.62, 0, 1.2, -1], [7, 0.55, 0, 1.1, -1], [6, 0.7, 0.1, 1.0, -1]].entries()) {
    const T = TAILS[t]; const c = add(spline(T.pts, u), [x * 3, face > 0 ? -2.5 : 2.5, 0]); const skin = only(`tail${t + 1}b`);
    for (const [dx, dz, k] of [[0, 1, 1], [1, 0, 0.72]]) S.sweep(`glint ${i}${dx}`, { pts: [-1, 0, 1].map((q) => add(c, [dx * q * r * k, 0, dz * q * r * k])), seg: 4, sides: 4, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: (v) => 0.2 * (1 - Math.abs(2 * v - 1)) ** 1.4 + 0.012, thick: 0.05, paint: () => ({ m: 'white', s: 1, glow: 0.45 }), skin });
  }
}
/** Splinters of ice adrift round it, in two swarms that bob out of step. */
function splinters(S, R) {
  if (process.argv[1]?.endsWith('look.mjs') && process.env.BARE) return;
  for (const [i, [x, y, z, L, W, q]] of [[11.5, 0, 34.5, 1.7, 0.85, 1], [15, 6, 37, 2.2, 1.1, 2], [-13, 2, 33, 2.0, 1.0, 2], [-17, 4, 25.5, 1.5, 0.75, 1], [18.5, 2, 20, 1.6, 0.8, 1], [-11, -6, 12.5, 1.2, 0.6, 1], [13, -5, 10.5, 1.4, 0.7, 2], [-19, 8, 11, 1.7, 0.85, 2]].entries()) {
    const d = unit([Math.sin(i * 2.1) * 0.5, Math.cos(i * 1.3) * 0.3, 1]); const k = { out: [0.3, -1, 0.2], W, flat: 0.75, n: 5, m: 'ice', neck: 0.6, girdle: 0.3, ao: 0, tone: 0.08, glow: 0.05, skin: only(`ice${q}`) };
    shard(S, `splinter ${i}`, { ...k, at: [x, y, z], dir: d, L }, R); shard(S, `splinter ${i} low`, { ...k, at: [x, y, z], dir: mul(d, -1), L: L * 0.75, W: W * 0.78, girdle: 0.06 }, R);
  }
}

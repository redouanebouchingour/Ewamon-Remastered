// Blizzhowl (Ice, Shiveruff grown): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a snow-white fox on long legs in indigo stockings, its coat shaded in the blue of a glacier; a sly, laughing face with slanted navy eyes
// that turn cyan below, tall ears dark inside with icy cyan tufts down their outer edge, a windswept crest between them; a burning cyan ruff of
// ragged feathers round the neck and a white bib under it; and eight great tails spread in a wheel behind it, blue at the root, white and torn at the tips.
// The stance is the game's: facing -Y, square on four paws, the wheel upright behind the rump and leaning back.
// Fur, ears, paws and the mouth come from Shiveruff, so the pup grows into it.
import { DEG, across, add, both, clamp, cone, cross, ell, field, lerp3, mix, mul, rng, sculpture, spline, spline1, ss, unit } from '../src/sculpt.mjs';
import { SIDES, decal, lockOf, sideOf, skinBy, snap } from './lib/kit.mjs';
import { FEET, coat, collar, eyeFrame, foxEar, glassEye, hair, headFrame, inkLine, merged, nape, openMouth, pelt, shag, sockOf } from './shiveruff.mjs';

const RAMPS = {
  fur: [[0, '#2f43c0'], [0.2, '#5f84ea'], [0.42, '#9cbcf8'], [0.64, '#cfdffc'], [0.84, '#f0f7ff'], [1, '#ffffff']],
  ruff: [[0, '#123c9c'], [0.25, '#1f74dc'], [0.5, '#3cbcf4'], [0.75, '#84f0ff'], [1, '#e4ffff']],
  sock: [[0, '#0b0a4c'], [0.3, '#171a7c'], [0.55, '#262e9e'], [0.8, '#4354c8'], [1, '#8296f0']],
  ear: [[0, '#0a0a40'], [0.5, '#1c2486'], [1, '#4a62cc']],
  ink: [[0, '#07062e'], [0.6, '#15186a'], [1, '#6a80e0']],
  eye: [[0, '#090a48'], [0.35, '#1c2c9c'], [0.6, '#2470dc'], [0.8, '#3cc4f8'], [1, '#b8f8ff']],
  white: [[0, '#8a9ce0'], [0.5, '#dce8fc'], [1, '#ffffff']],
  mouth: [[0, '#6a0818'], [0.5, '#c81e30'], [1, '#ff6058']],
  tongue: [[0, '#b42434'], [0.6, '#ff5e5c'], [1, '#ffa498']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export { FEET };
export const LEG = Object.fromEntries(FEET.map((n) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -0.9, FR: 0.9, BL: 1.0, BR: -1.0 }[n]; const q = n[0] === 'F' ? { hip: [3.9, -5.0, 16.6], knee: [4.6, -3.4 + d * 0.5, 10.6], ankle: [4.8, -5.2 + d, 3.8] } : { hip: [3.9, 6.6, 16.2], knee: [5.0, 4.2 + d * 0.5, 10.8], ankle: [5.0, 8.8 + d, 4.6] }; return [n, Object.fromEntries(Object.entries(q).map(([k, p]) => [k, [o * p[0], p[1], p[2]]]))]; }));
export const PIVOT = [0, 1.5, 18];
export const HEAD = { at: [0, -11.8, 28.0], pitch: 2, k: 1.78 };
const H = headFrame(HEAD); const hl = H.back;
const HF = (() => {
  const f = field([-6.2, -7.0, -5.2], [6.2, 5.6, 5.0], 0.12);
  f.add(ell([3.7, 3.5, 3.05], [0, 0.5, 0.6])); f.add(both(ell([1.9, 2.1, 1.55], [2.0, -0.2, -0.65])), 1.0); f.add(ell([2.8, 2.6, 2.4], [0, 1.4, -1.2]), 1.0);
  f.add(cone([0, -1.4, -0.55], [0, -4.5, -1.1], 1.9, 0.86), 1.0); f.add(both(ell([0.62, 0.8, 0.5], [0.4, -4.75, -1.05])), 0.35);
  f.add(cone([0, -1.0, -1.7], [0, -4.2, -1.9], 1.35, 0.62), 0.4); f.add(both(cone([0.7, -3.0, 0.75], [2.9, -1.5, 1.65], 0.4, 0.5)), 0.6);                       // the scowl
  return f;
})();
const lipZ = (x, y) => -1.5 + 0.34 * Math.min(1.5, Math.abs(x)) ** 2 - 0.03 * (y + 4);
const ER = [2.3, 2.25];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [1.72, 0.42], { sink: 0.0, tilt: 5, flat: 0.25, side: 0.85 })]));
for (const s of SIDES) HF.add(ell([1.15, 0.2, 1.1], EYES[s].local.at, EYES[s].local.axes), 0.3);
export const JAW = { hinge: [-1.1, -1.5], open: 26 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 1.35, yc: -2.5, yb: -1.8, dome: [0.45, 0.4], wall: 0.27 });
// cheeks torn into tufts, swept back
for (const [a, b, c, w] of [[[2.6, -0.9, 0.5], [4.0, 0.3, 0.8], [4.8, 2.0, 1.4], 0.75], [[2.4, -1.1, -0.35], [4.2, -0.1, -0.35], [5.7, 1.7, 0.1], 0.95], [[2.2, -1.2, -1.2], [3.8, -0.4, -1.6], [5.0, 1.1, -1.8], 0.9], [[1.7, -1.1, -1.7], [2.7, -0.6, -2.5], [3.5, 0.3, -3.1], 0.75]]) HF.add(both(hair([a, b, c], w, [0.75, -0.8, 0.15], 2.2, 0.95)), 0.25);
pelt(HF, [1, -1].flatMap((o) => [[3.2, 1.0, 1.4, 0.3, 0.7, -0.8, 4.0, 0.95], [2.2, 2.6, 1.4, 0.2, 0.5, -1, 4.2, 1.0], [0.7, 3.3, 1.6, 0.05, 0.4, -1, 4.4, 1.0]].map(([x, y, z, dx, dy, dz, L, W]) => [[x * o, y, z], [dx * o, dy, dz], L * (o > 0 ? 1 : 0.88), W, 0.5])), { k: 0.3, bend: 0.1, flat: 2.8 });
export const J = {
  body: [0, 3.0, 18.0], chest: [0, -3.4, 19.8], head: [0, -8.2, 24.0], jaw: H.p([0, ...JAW.hinge]), ear: { L: H.p([2.1, 0.5, 2.6]), R: H.p([-2.1, 0.5, 2.6]) },
  ruffC: [0, -10.6, 22.6], ruffS: { L: [4.6, -7.2, 23.4], R: [-4.6, -7.2, 23.4] },
};
/** The wheel: each tail's angle from straight up (towards +X), its length; every other one stands a little further back. */
const HUB = [0, 10.4, 18.6];
export const TAILS = [[-16, 20], [16, 20.6], [-47, 22.4], [47, 21.8], [-79, 21.6], [79, 22.2], [-110, 18.6], [110, 18]].map(([deg, L], i) => {
  const o = Math.sign(deg); const at = (d, r, y) => { const a = d * DEG; return add(HUB, [Math.sin(a) * r, y, Math.cos(a) * r]); }; const z = (i % 4 < 2 ? 0 : 1.1) + (Math.abs(deg) > 100 ? 0.8 : 0);
  return { deg, L, pts: [at(deg, 0.6, -0.6), at(deg, L * 0.3, 2.0 + z), at(deg + o * 1.5, L * 0.66, 4.8 + z), at(deg + o * 7, L, 8.6 + z)] };
});
J.tail = TAILS.map((t) => [t.pts[0], spline(t.pts, 0.48)]);

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const bodyW = skinBy([
  ['body', ell([4.8, 5.2, 5.2], [0, 6.0, 18.4])], ['chest', ell([5.0, 5.4, 6.0], [0, -5.0, 19.4])],
  ...FEET.flatMap((n) => [[`leg${n}`, cone(add(LEG[n].hip, [0, 0, -1.4]), LEG[n].knee, 2.5, 1.9)], [`shin${n}`, cone(LEG[n].knee, add(LEG[n].ankle, [0, 0, 1.4]), 1.8, 1.4)], [`foot${n}`, ell([1.8, 2.2, 1.8], add(LEG[n].ankle, [0, -0.4, -1.8]))]]),
], 1.8);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(2210);
  const f = body(S, R); ruff(S, R, f); head(S, R); ears(S, R); TAILS.forEach((t, i) => fanTail(S, `tail ${i + 1}`, t, R, { joint: `tail${i + 1}` }));
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

function body(S, R) {
  const f = field([-9.6, -14, 1.8], [9.6, 15, 30], 0.23);
  f.add(ell([5.1, 5.6, 6.0], [0, -4.8, 19.2])); f.add(ell([4.4, 6.0, 4.8], [0, 1.6, 18.6]), 2.6); f.add(ell([4.9, 5.0, 5.2], [0, 6.8, 18.4]), 2.4); f.add(cone([0, -6.4, 22], [0, -9.6, 26.6], 4.3, 3.6), 1.6);
  for (const n of FEET) { const q = LEG[n]; const o = Math.sign(q.hip[0]); if (n[0] === 'F') f.add(cone(q.hip, q.knee, 2.9, 2.0), 1.1); else { f.add(ell([2.9, 4.0, 5.0], add(q.hip, [o * 0.3, -0.6, -1.0])), 1.0); f.add(cone(add(q.hip, [0, -1, -2]), q.knee, 3.0, 2.0), 1.0); } f.add(cone(q.knee, q.ankle, 1.95, 1.4), 0.6); }
  pelt(f, [1, -1].flatMap((o) => [[4.8, 4.0, 21.4, 0.15, 0.8, -0.9, 8.0, 2.0], [5.8, 6.0, 17.6, 0.1, 0.6, -1, 7.4, 2.0], [5.0, 9.6, 19.0, 0, 0.4, -1, 7.6, 1.9], [2.2, 11.0, 20.0, 0, 0.3, -1, 6.6, 1.8], [4.8, -0.6, 21.4, 0.15, 0.9, -0.8, 7.6, 2.0], [4.4, 1.6, 17.0, 0.05, 0.9, -0.7, 6.4, 1.8], [5.4, -3.6, 16.6, 0.1, 0.6, -1, 6.0, 1.7], [4.2, -7.4, 15.4, 0.1, 0.4, -1, 5.4, 1.5], [2.2, 2.0, 23.4, 0.1, 1, -0.2, 7.0, 1.8]].map(([x, y, z, dx, dy, dz, L, W]) => [[x * o, y, z], [dx * o, dy, dz], L * (o > 0 ? 1 : 0.9), W])), { k: 0.7, flat: 2.8, lift: 0.8 });
  S.surface('body', f, { tris: 3300, crease: 1.3, ao: 0.38, colour: 1.0, whole: true, skin: bodyW, paint: (p, n, q) => (p[2] < 6.4 ? { m: 'sock', s: 0.42 } : coat('fur', 0.93)(p, n, q)) });
  // the long hair that hangs free: under the belly, off the elbows and down the backs of the thighs
  let k = 0; for (const o of [1, -1]) for (const [x, y, z, dx, dy, dz, L, W] of [[5.6, 8.4, 12.6, 0.1, 0.8, -1, 4.4, 1.1], [5.4, 9.8, 15.4, 0.1, 0.8, -1, 4.6, 1.2], [4.8, -2.0, 11.6, 0.1, 0.9, -0.8, 3.8, 1.0], [2.4, 1.0, 14.4, 0.1, 0.8, -0.8, 4.2, 1.2], [2.6, -2.6, 14.0, 0.1, 0.6, -1, 4.2, 1.2]]) shag(S, `hang ${k++}`, f, { at: [x * o, y, z], flow: [dx * o, dy, dz], L, W, n: 3, R, lift: 0.7, base: 0.72, tipS: 0.96, flank: 0.24, sink: 0.4, skin: bodyW });
  for (const [i, n] of FEET.entries()) { const q = LEG[n]; sockOf(S, `sock ${n}`, f, { at: q.ankle, knee: q.knee, top: n[0] === 'F' ? 7.0 : 7.4, tooth: 2.2, turn: Math.sign(q.hip[0]) * 6, size: 1.02, seed: i * 1.7, tris: 520, skin: (p) => { const w = ss(q.ankle[2] + 1.0, q.ankle[2] - 0.8, p[2]); const u = ss(8.6, 11.4, p[2]) * 0.4; return [[`leg${n}`, u * (1 - w)], [`shin${n}`, (1 - u) * (1 - w)], [`foot${n}`, w]]; } }); }
  return f;
}

/** The burning collar, and the white bib that hangs out from under it. */
function ruff(S, R, bodyF) {
  const f = field([-9.6, -17, 11], [9.6, 6, 30.5], 0.3);
  f.add(ell([5.8, 5.2, 5.0], [0, -8.4, 23.0])); f.add(ell([4.4, 3.4, 5.2], [0, -9.8, 19.4]), 2.4); const on = merged(f, bodyF, 2.4);
  const skin = (p) => { const front = ss(-9.6, -12.0, p[1]) * ss(27, 23, p[2]); const sd = ss(2.8, 6.2, Math.abs(p[0])) * (1 - front); const o = p[0] > 0 ? 'L' : 'R'; return [['ruffC', front], [`ruff${o}`, sd], ['chest', Math.max(0, 1 - front - sd)]]; };
  S.surface('ruff mass', f, { tris: 600, error: 0.1, crease: 1.2, ao: 0.4, skin, paint: (p, n, { cav }) => (p[2] < 18.6 ? { m: 'fur', s: 0.7 - 0.3 * cav } : { m: 'ruff', s: 0.4 - 0.3 * cav }) });
  const o = { c: [0, -8.6], r: [5.6, 5.0], skin, lift: 1.5, splay: 0.95, front: 0.3 }; const bib = { ...o, c: [0, -7.4], r: [4.6, 4.8], m: 'fur', base: 0.66, tipS: 1, flank: 0.34, skin: (p) => { const w = ss(-8, -11, p[1]) * 0.6; return [['ruffC', w], ['chest', 1 - w]]; } };
  collar(S, 'bib low', on, R, { ...bib, z: 15.4, n: 7, L: 6.6, W: 1.35, a0: -86, a1: 86, tone: -0.1 }); collar(S, 'bib', on, R, { ...bib, z: 18.6, n: 10, L: 7.6, W: 1.4, a0: -118, a1: 118 });
  collar(S, 'ruff low', on, R, { ...o, z: 21.8, n: 12, L: 5.0, W: 1.2, tone: -0.12, base: 0.4, tipS: 0.92, flank: 0.34 }); collar(S, 'ruff mid', on, R, { ...o, z: 23.6, n: 13, L: 5.0, W: 1.2, tone: -0.02, base: 0.44, tipS: 0.94, flank: 0.34 }); collar(S, 'ruff top', on, R, { ...o, z: 25.6, n: 12, L: 4.8, W: 1.15, tone: 0.04, base: 0.46, tipS: 0.96, flank: 0.34 });
}

function head(S, R) {
  S.surface('head', HF, { place: H, tris: 4200, crease: 0.7, ao: 0.32, colour: 1.5, error: 0.02, whole: true, skin: (p) => MOUTH.weights(hl(p)), paint: (p, n, q) => MOUTH.inside(p) ?? { m: 'fur', s: Math.max(0.3, 0.97 - 0.66 * q.cav + 0.16 * (q.ridge - 0.25) - 0.28 * ss(-0.1, -0.95, n[2]) - 0.14 * ss(0.4, 1, n[1])) } });
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -3.0, lipZ(0, -3) - 0.3], tongueR: [0.62, 1.4, 0.24], teeth: [['fang', 0.78, -4.15, 0.62, 1, 0.34], ['tooth', 0.62, -4.3, 0.5, 0, 0.3], ['back', 1.0, -3.3, 0.36, 1, 0.26]], lip: lipZ });
  MOUTH.seam(S, H, { reach: 1.35, lip: lipZ });
  MOUTH.nose(S, H, { at: [0, -5.42, -0.78], r: [0.52, 0.38, 0.36] });
  nape(S, 'nape', MOUTH.F0, H, R, { c: [0, 0.5, 0.5] });
  // creases of a sly brow, and a flick under the eye
  for (const o of [1, -1]) for (const [i, pts] of [[[1.2, 1.75], [1.8, 2.0], [2.4, 2.1]], [[2.9, -0.35], [3.15, -0.62], [2.95, -0.9]]].entries()) decal(S, `mark ${o}${i}`, MOUTH.F0, { pts: pts.map(([x, z]) => MOUTH.front(x * o, z)), w: (t) => (i ? 0.07 : 0.1) * Math.sin(Math.PI * mix(0.1, 0.92, t)) ** 0.6, seg: 7, across: 1, m: 'fur', s: 0.16, lift: 0.04, ao: 0, place: H, skin: only('head') });
  // the crest between the ears, blown back
  for (const [i, [x, y, z, dx, dz, L]] of [[0, -1.6, 3.3, 0.05, 1, 4.2], [0.8, -1.3, 3.2, 0.4, 0.95, 3.6], [-0.8, -1.3, 3.2, -0.4, 0.95, 3.7], [0.3, -0.2, 3.5, 0.15, 0.8, 3.8], [-0.4, 0.3, 3.5, -0.2, 0.7, 3.4], [1.3, 0.4, 3.2, 0.45, 0.6, 3.0], [-1.3, 0.4, 3.2, -0.45, 0.6, 3.0]].entries()) { const q = snap(MOUTH.F0, [x, y, z], -0.15); const e = [q, add(q, [dx * L * 0.35, 0.2 * L, dz * L * 0.32]), add(q, [dx * L * 0.7, 0.55 * L, dz * L * 0.5]), add(q, [dx * L, 1.0 * L, dz * L * 0.52])]; lockOf(S, `crest ${i}`, { pts: e.map((v) => H.p(v)), out: H.n(unit([dx * 0.3, -0.75, 0.9])), W: 1.0, seg: 6, m: 'fur', base: 0.86, tipS: 1, flank: 0.34, thick: 0.4, ao: 0.4, skin: only('head') }, R, 3); }
  const look = process.argv[1]?.endsWith('look.mjs');
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s);
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 1.0, k: 0.93, joint: `eye${s}`, lid: (x) => 1.25 + 0.28 * x, layers: [
      { at: [0.1 * o, -0.22], r: [ER[0], ER[1] * 0.94], m: 'white', s: 0.9 }, { at: [-0.3 * o, -0.1], r: [1.66, 2.1], m: 'eye', s: (x, z) => mix(0.12, 0.98, ss(0.6, -1.5, z)), glow: (x, z) => 0.18 * ss(-0.2, -1.4, z), rings: 4 },
      { at: [-0.3 * o, 0.1], r: [0.66, 1.0], m: 'eye', s: 0 }, { at: [-0.8, 0.5], r: [0.5, 0.48], m: 'white', s: 1, glow: 0.35 },
    ] });
    inkLine(S, `lash ${s}`, `eye${s}`, [[-2.1, 0.5], [-1.2, 1.02], [0.2, 1.4], [1.5, 1.7], [2.7, 2.1]].map(([x, z]) => E.on(x * o, z, 0.14)), 0.2);
    if (look) continue;
    inkLine(S, `shut ${s}`, `shut${s}`, [[-1.7, -0.1], [-0.8, -0.62], [0.1, -0.7], [1.0, -0.35], [1.9, 0.3]].map(([x, z]) => E.on(x * o, z)), 0.24); inkLine(S, `happy ${s}`, `happy${s}`, [[-1.6, -0.75], [-0.8, 0.2], [0, 0.5], [0.9, 0.25], [1.7, -0.5]].map(([x, z]) => E.on(x * o, z)), 0.27);
  }
}

function ears(S, R) {
  for (const s of SIDES) {
    const o = sideOf(s); const e = foxEar(S, `ear ${s}`, { root: J.ear[s], D: unit([o * 0.4, 0.08, 0.92]), F: [o * 0.42, -1, 0.1], o, w: 2.6, h: 10.4, lining: 'ear', joint: `ear${s}` });
    const lick = (nm, x, y, t, dx, dy, dt, L, W, m, q = {}) => { const d = (k) => add(add(mul(e.X, dx * k), mul(e.F, dy * k)), mul(e.D, dt * k)); const r = e.at(x, y, t); lockOf(S, `${nm} ${s}`, { pts: [r, add(r, d(L * 0.35)), add(add(r, d(L * 0.7)), mul(e.D, 0.12 * L)), add(add(r, d(L)), mul(e.D, 0.3 * L))], out: e.F, W, seg: 6, m, base: 0.4, tipS: 0.94, flank: 0.34, thick: 0.36, ao: 0.3, skin: e.skin, ...q }, R, 2); };
    // icy tufts burning off the outer edge, and white down hanging over the hollow
    lick('ice a', 1.4, 0.35, 3.8, 0.35, 0.05, 0.95, 5.4, 1.05, 'ruff'); lick('ice b', 1.9, 0.3, 2.2, 0.8, 0.1, 0.65, 5.2, 1.1, 'ruff'); lick('ice c', 2.0, 0.3, 0.4, 0.98, 0.1, 0.25, 4.4, 1.0, 'ruff');
    lick('down a', -0.9, 0.7, 0.2, 0.3, 0.15, 0.9, 4.0, 0.9, 'fur', { base: 0.8, tipS: 1 }); lick('down b', 0.4, 0.8, -0.3, 0.45, 0.2, 0.8, 3.0, 0.85, 'fur', { base: 0.8, tipS: 1 });
  }
}

/**
 * One tail of a wheel: a soft leaf of combed hair, deep blue where it leaves the hub and white from the middle on, the two running into each other in streaks, its tip torn into
 * locks. `t.pts` its spine, `joint` the name of its two joints (`<joint>a`, `<joint>b`).
 */
export function fanTail(S, name, t, R, { joint, W = 4.1, T = 1.7, m = 'fur', from = 0.5, root = 0.02, seg = 17, sides = 14, tears = [[0.3, -0.35, 9], [0.3, 0.3, 9], [0.36, 0.55, 8.5], [0.38, -0.6, 8.5], [0.5, -0.82, 7.5], [0.52, 0.84, 7.5], [0.62, 0.85, 6], [0.6, -0.8, 6]], prof = [0.5, 0.64, 0.88, 1, 0.96, 0.78, 0.46, 0.03], up = [0, -1, 0.25], tipS = 1, lit = () => 0 }) {
  const j = (a) => (R() * 2 - 1) * a; const ph = R() * 6; const wide = (u) => W * spline1(prof, u); const skin = (u) => { const r = ss(0, 0.1, u); const w = ss(0.3, 0.64, u); return [['body', 1 - r], [`${joint}a`, r * (1 - w)], [`${joint}b`, r * w]]; };
  const groove = (u, a) => Math.sin(a * 6 + 2.2 * Math.sin(u * 5 + ph) + ph); const tone = (u, a) => { const e = from + 0.08 * Math.sin(a * 3 + ph) + 0.1 * Math.sin(a * 6 + 2.2 * Math.sin(u * 5 + ph) + ph); return mix(root, tipS, ss(e - 0.36, e + 0.2, u)); };
  const paintAt = (u, a, x) => tone(u, a) - 0.24 * Math.abs(x) ** 2.5 * (1 - 0.5 * u) + 0.05 * groove(u, a) + lit(x, u);
  S.sweep(name, { pts: t.pts, seg, sides, up, round: 0.85, ao: 0.3, caps: false, whole: true, width: wide, thick: (u) => T * spline1([0.75, 0.9, 1, 0.95, 0.8, 0.6, 0.35, 0.03], u), bump: (u, a) => 0.035 * groove(u, a) * ss(0, 0.2, u), paint: ({ t: u, a, side: x }) => ({ m, s: paintAt(u, a, x) }), skin: (p, { t: u }) => skin(u) });
  // long locks combed over both faces, blue at the root and white at the tip, the outer ones breaking out of the edge
  tears.forEach(([u, x0, L0], i) => {
    const e = 0.01; const N0 = (v) => { const tan = unit(add(spline(t.pts, Math.min(1, v + e)), mul(spline(t.pts, v - e), -1))); const N = across(up, tan); return [N, cross(tan, N)]; }; const face = i % 2 ? -1 : 1; const q = W / 4.1; const x1 = x0 + Math.sign(x0) * (0.12 + 0.12 * R());
    const at = (k) => { const v = Math.min(0.99, u + (L0 * q * (1 + 0.15 * j(1)) / t.L) * k); const [N, B] = N0(v); const h = 1 - Math.min(0.9, Math.abs(x0)) ** 2; return add(add(spline(t.pts, v), mul(B, wide(v) * mix(x0, x1, k))), mul(N, face * (T * spline1([0.75, 0.9, 1, 0.95, 0.8, 0.6, 0.35, 0.03], v) * Math.sqrt(h) * 0.96 + 0.1 + 0.5 * q * k * k))); };
    const s0 = clamp(paintAt(u, 0, 0.3)); const [N] = N0(u + 0.1);
    lockOf(S, `${name} lock ${i}`, { pts: [at(0), at(0.35), at(0.7), at(1)], out: mul(N, face), W: 1.35 * (1 + j(0.2)) * q, seg: 6, m, base: s0, tipS: Math.max(s0, 0.98 * tipS), flank: 0.18, thick: 0.4, full: 0.45, ao: 0.2, spread: 0.8, head: 0.12, skin: (p, { t: k }) => skin(u + (L0 * q / t.L) * k) }, R, 1);
  });
}

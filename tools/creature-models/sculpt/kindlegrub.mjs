// Kindlegrub (Bug / Fire, the larva of Pyremoth): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a fat dark brown grub on stumpy legs with rounded cream toes, its body in rings with fire shining out of the folds between them; a great round head with two slanted
// eyes that glow, cream at the heart, yellow, orange at the rim; two cream horns on the brow and two small cream nippers under the face; an orange spark of light on either side
// of its breast, a pair of short arms held up before it; and on its back, too big for it, a ball of grey rocks with lava in the cracks and one tall curling flame on
// top, sparks round it. From behind: rings, rock and flame.
// The stance is the game's: facing -Y on six planted legs.
//
// Each ring is a body of its own on one joint over a glowing core, so the folds open and close as it bends.
import { add, cone, dot, ell, field, mix, mul, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { fire } from './darkone.mjs';
import { eyesOn, horn, lashes, mouthDisc } from './grubolt.mjs';
import { SIDES, cell, decal, sideOf, skinBy, snap } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';

const RAMPS = {
  hide: [[0, '#0e0908'], [0.22, '#251d19'], [0.45, '#40342d'], [0.65, '#5a4a40'], [0.84, '#7a6759'], [1, '#a08c7c']],
  stone: [[0, '#161210'], [0.25, '#3a312c'], [0.5, '#62564e'], [0.72, '#86786e'], [1, '#b2a296']],
  bone: [[0, '#64482e'], [0.35, '#a67e56'], [0.65, '#d8ab78'], [0.88, '#f0ca96'], [1, '#fbdcae']],
  lava: [[0, '#6a1804'], [0.3, '#c43c06'], [0.55, '#f4700a'], [0.78, '#ffa414'], [1, '#ffd040']],
  fire: [[0, '#8c1a10'], [0.25, '#d8361a'], [0.48, '#f46018'], [0.7, '#fd9612'], [0.88, '#ffc41c'], [1, '#ffe05c']],
  eye: [[0, '#c4440a'], [0.3, '#f07a0c'], [0.55, '#ffb014'], [0.78, '#ffd23c'], [1, '#fff0b8']],
  ink: [[0, '#070505'], [0.6, '#1e1613'], [1, '#4c3a30']],
  mouth: [[0, '#4a1008'], [0.5, '#b43c14'], [1, '#ff9a40']],
};
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
/** The rings: middle, radii, joint. */
const RINGS = [[[0, -4.8, 8.6], [6.3, 4.5, 5.9], 'root'], [[0, 0.3, 9.4], [7.4, 4.2, 6.9], 'root'], [[0, 5.6, 9.5], [7.6, 4.2, 7.1], 'abdomen'], [[0, 10.8, 8.9], [7.1, 4.1, 6.5], 'ab2'], [[0, 15.4, 7.8], [5.8, 3.7, 5.3], 'ab3']];
const HEAD = [[ell([7.5, 6.7, 6.9], [0, -11.2, 17.6]), 0], [ell([5.6, 4.6, 4.4], [0, -12.8, 14.8]), 2.4]];
const face = skinOf(HEAD);
export const EYES = eyesOn(face, 3.7, 17.4, { tilt: 24, flat: 0.35, k: -0.12 });
export const MOUTH = eyeOn(face.front(0, 13.6, 0.05, -30), 1, 0, 0.6);
const ER = [2.15, 2.75];
const FY = { 1: -3.2, 2: 3.6, 3: 10.6 };
export const LEGS = Object.fromEntries([1, 2, 3].map((n) => [n, Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = FY[n] + (n % 2 ? 0.5 : -0.5) * o; return [s, { hip: [o * 4.6, y, 5.6], knee: [o * 6.3, y - 0.7, 3.8], ankle: [o * 6.6, y - 0.2, 1.7] }]; }))]));
const ROCK = [0, 5.0, 20.6]; const RR = [7.0, 6.9, 6.4];
export const J = {
  head: [0, -7.0, 14.6], abdomen: [0, 3.0, 8.8], ab2: [0, 8.2, 8.6], ab3: [0, 13.2, 7.8], mand: lr([2.3, -16.2, 12.4]), arm: lr([5.0, -7.2, 8.2]), eye: { L: EYES.L.at, R: EYES.R.at }, mouth: MOUTH.at,
  rock: [0, 4.4, 15.4], flame: [0, 5.0, 26.0], flame2: [0.2, 5.0, 31.4], sparks: [[-4.6, 4.4, 30.6], [4.9, 5.6, 29.6], [2.8, 4.6, 37.4]],
};
const one = (j) => () => [[j, 1]];
const coreW = skinBy(RINGS.map(([c, r, j]) => [j, ell(r.map((v) => v * 0.8), c)]), 3.2);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); head(S); legs(S); rock(S); flame(S);
  return S.finish({ aoGain: 0.5, lift: 0.13, cull: 0.003 });
}

/** Hide: smooth and heavy, a little pitted, paler along the top. */
const hide = (p, n, { cav, ridge }) => ({ m: 'hide', s: 0.46 + 0.26 * n[2] - 0.6 * cav + 0.2 * (ridge - 0.25) + 0.035 * Math.sin(p[0] * 1.7 + 2 * Math.sin(p[2] * 0.8)) * Math.sin(p[1] * 1.9 + p[2]) });
function body(S) {
  // the fire inside, seen only in the folds, brightest on the flanks and gone under the belly
  const g = field([-8, -9, 1], [8, 20, 17.4], 0.3); RINGS.forEach(([c, r], i) => { g.add(ell([r[0] * 0.9, r[1] * (i % 4 ? 1 : 0.72), r[2] * 0.9], add(c, [0, i === 0 ? 0.9 : i === 4 ? -1.0 : 0, 0])), 1.0); if (i) { const [a, q] = RINGS[i - 1]; g.add(cone(a, c, q[2] * (i === 1 ? 0.5 : 0.86), r[2] * (i === 4 ? 0.45 : 0.86)), 0.6); } });
  S.surface('core', g, { tris: 1500, ao: 0, whole: true, colour: 1.4, skin: coreW, paint: (p) => { const k = ss(4.0, 7.6, p[2]); const e = Math.min(...RINGS.slice(1).map(([c], i) => Math.abs(p[1] - (c[1] + RINGS[i][0][1]) / 2))); return { m: 'lava', s: 0.08 + k * mix(0.8, 0.36, ss(0.1, 0.95, e)), glow: 0.36 * ss(0.4, 1, k) }; } });
  for (const [i, [c, r, j]] of RINGS.entries()) {
    const f = field(sub(c, [r[0] + 0.8, r[1] + 0.8, r[2] + 0.8]), add(c, [r[0] + 0.8, r[1] + 0.8, r[2] + 0.8]), 0.24); f.add(ell(r, c));
    f.warp(f.lo, f.hi, (x, y, z) => 0.2 * Math.sin(Math.atan2(x, z - c[2]) * 5 + i) * ss(0, 3, z - c[2] + 4) * ss(1.5, 5, Math.hypot(x, z - c[2])) + 0.1 * Math.sin(x * 1.9 + z * 1.3 + i) * Math.sin(y * 2.1 + z));
    S.surface(`ring ${i}`, f, { tris: [900, 900, 900, 800, 700][i], ao: 0.45, crease: 1.2, whole: true, skin: one(j), paint: hide });
    if (i === 0) for (const o of [1, -1]) { const L = [[5.6, -7.6, 10.6], [5.9, -7.2, 9.6], [5.9, -6.8, 8.6]].map(([x, y, z]) => snap(f, [x * o, y, z])); for (const [w, s, l] of [[1.25, 0.42, 0.06], [0.72, 0.8, 0.1]]) decal(S, `breast light ${o}${w}`, f, { pts: L.map((p, k) => (w < 1 ? add(p, mul(sub(L[1], p), 0.35 * (k !== 1))) : p)), w: (t) => w * Math.sin(Math.PI * mix(0.06, 0.94, t)) ** 0.7, seg: 9, across: 3, m: 'lava', s, glow: 0.32, lift: l, ao: 0, skin: one('root') }); }
  }
}

function head(S) {
  const f = field([-8.6, -19.8, 8.6], [8.6, -3.2, 25.6], 0.21); for (const [q, k] of HEAD) f.add(q, k);
  for (const s of SIDES) { const E = EYES[s]; const o = sideOf(s); f.add(ell([ER[0] * 0.95, 0.5, ER[1] * 0.95], E.at, E.axes), 0.5); const a = face.front(o * 1.5, 20.4, 0.05).p; const b = face.front(o * 5.4, 21.8, 0.1).p; f.add(cone(a, b, 0.6, 0.75), 1.7); }   // a frown that rides over the eyes
  f.warp(f.lo, f.hi, (x, y, z) => 0.08 * Math.sin(x * 1.5 + z * 1.2) * Math.sin(y * 1.8 + z * 0.7));
  S.surface('head', f, { tris: 3000, crease: 1.0, ao: 0.32, error: 0.02, whole: true, skin: one('head'), paint: hide });
  for (const s of SIDES) {
    const o = sideOf(s); const E = EYES[s]; const r = ER;
    glassEye(S, `eye ${s}`, E, o, { r, depth: 0.85, k: 0.94, lid: (x) => 2.5 + 0.3 * x, joint: `eye${s}`, rim: { m: 'ink', s: 0.2 }, layers: [
      { at: [0, 0], r, m: 'eye', s: (x, z) => mix(0.52, 0.06, ss(0.55, 0.98, Math.hypot(x / r[0], z / r[1]))), glow: 0.32, rings: 6 }, { at: [-0.1 * o, -0.1], r: [1.4, 1.9], m: 'eye', s: (x, z) => mix(0.9, 0.62, Math.hypot(x / 1.4, z / 1.9)), glow: 0.36, rings: 4 }, { at: [-0.14 * o, -0.1], r: [0.72, 1.05], m: 'eye', s: 1.0, glow: 0.42 },
    ] });
    lashes(S, f, { ...E, s }, [r[0], r[1] * 0.75], { w: 0.34, m: 'lava', s: 0.6 });
    // horns on the brow, nippers under the face
    const b = snap(f, [o * 3.2, -13.2, 24], -0.7); horn(S, `horn ${s}`, { pts: [b, add(b, [o * 0.4, -0.4, 2.4]), add(b, [o * 1.1, 0, 4.6]), add(b, [o * 2.2, 1.0, 6.6])], R: (t) => 1.5 * (t < 0.3 ? mix(0.75, 1, t / 0.3) : (1 - ((t - 0.3) / 0.7) ** 1.7)) + 0.03, flat: 0.72, up: [0, -1, 0.3], m: 'bone', col: (t, x, top) => 0.42 + 0.34 * t + 0.16 * top - 0.12 * Math.abs(x), skin: one('head'), sides: 8, seg: 12 });
    const q = J.mand[s]; horn(S, `nipper ${s}`, { pts: [add(q, [0, 0.6, 0.7]), add(q, [o * 0.35, -0.8, -0.8]), add(q, [-o * 0.1, -1.3, -2.3]), add(q, [-o * 0.8, -1.3, -3.3])], R: (t) => 1.05 * (1 - t ** 2.2) + 0.05, up: [0, -1, 0], m: 'bone', col: (t, x, top) => 0.5 + 0.3 * t + 0.14 * top, skin: one(`mand${s}`), seg: 8 });
  }
  mouthDisc(S, MOUTH, [2.0, 1.15], { rim: { m: 'ink', s: 0.4 }, tongue: false });
}

function legs(S) {
  const stub = (nm, a, b, c, skin, r = 2.0, tip = 1.5) => {
    const f = field([0, 1, 2].map((i) => Math.min(a[i], b[i], c[i]) - 2.6), [0, 1, 2].map((i) => Math.max(a[i], b[i], c[i]) + 2.6), 0.2); f.add(cone(a, b, r * 1.05, r)); f.add(cone(b, c, r * 0.96, r * 0.62), 0.4); S.surface(`stub ${nm}`, f, { tris: 260, ao: 0.4, whole: true, skin, paint: hide });
    const d = unit(sub(c, b)); const at = add(c, mul(d, c[2] < 3 ? 0.1 : 0.35)); const g = field(sub(at, [2.6, 2.6, 2.6]), add(at, [2.6, 2.6, 2.6]), 0.17); g.add(cone(add(at, mul(d, -0.4)), add(at, mul(d, tip * 0.75)), tip, tip * 0.8)); if (c[2] < 3) g.sub({ lo: g.lo, hi: g.hi, d: (x, y, z) => z - 0.02 }, 0.15);
    S.surface(`toe ${nm}`, g, { tris: 200, ao: 0.3, whole: true, skin, paint: (p, n) => ({ m: 'bone', s: 0.62 + 0.26 * n[2] + 0.12 * dot(sub(p, at), d) / tip - 0.1 * ss(1.2, 0, p[2]) }) });
  };
  for (const n of [1, 2, 3]) for (const s of SIDES) { const { hip, knee, ankle } = LEGS[n][s]; const w = skinBy([['root', ell([3, 3, 3], [hip[0] * 0.5, hip[1], hip[2] + 2])], [`leg${n}${s}`, cone(hip, knee, 1.7, 1.6)], [`shin${n}${s}`, cone(knee, ankle, 1.6, 1.4)], [`foot${n}${s}`, cone(ankle, add(ankle, [0, 0, -1.6]), 1.4, 1.2)]], 1.0); stub(`${n}${s}`, hip, knee, ankle, w, 2.05, 1.72); }
  for (const s of SIDES) { const o = sideOf(s); const a = J.arm[s]; stub(`arm ${s}`, a, add(a, [o * 1.5, -2.2, -0.6]), add(a, [o * 1.9, -3.8, 0.1]), one(`arm${s}`), 1.5, 1.45); stub(`last ${s}`, [o * 3.6, 15.6, 4.8], [o * 4.6, 16.0, 3.4], [o * 4.8, 16.4, 2.0], one('ab3'), 1.6, 1.45); }
}

/** The load on its back: stones round a fire, its light in the cracks. */
function rock(S) {
  const f = field(sub(ROCK, RR.map((v) => v + 1.4)), add(ROCK, RR.map((v) => v + 1.4)), 0.22); f.add(ell(RR, ROCK)); f.add(ell([5.4, 5.4, 3.2], add(ROCK, [0, 0, -4.2])), 1.4); const C = 5.6;
  const q = (p) => cell([p[0] + 1.2, p[1], p[2] + 0.6], C, 3);
  f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 2) return 0; const c = q([x, y, z]); return 0.9 * (c.tone - 0.5) + 0.55 * ss(0.2, 1.7, c.gap) - 0.75 * ss(0.62, 0.05, c.gap) + 0.12 * Math.sin(x * 1.7 + z) * Math.sin(y * 1.9 - z); });
  S.surface('rock', f, { tris: 3600, ao: 0.35, crease: 0.9, colour: 2.0, error: 0.02, whole: true, skin: one('rock'), paint: (p, n, { cav, ridge }) => { const c = q(p); const top = ss(24.6, 26.6, p[2]) * ss(4.4, 1.6, Math.hypot(p[0], p[1] - ROCK[1])); const hot = Math.max(ss(0.46, 0.2, c.gap), top); return hot > 0.45 ? { m: 'lava', s: 0.44 + 0.44 * ss(0.36, 0.06, c.gap) + 0.3 * top - 0.12 * cav, glow: 0.36, ao: 0 } : { m: 'stone', s: 0.5 + 0.28 * n[2] + 0.2 * (c.tone - 0.5) - 0.3 * cav + 0.24 * (ridge - 0.3) - 0.16 * ss(0.9, 0.46, c.gap) }; } });
}

function flame(S) {
  const c = [0, 5.0, 25.2]; const P = (x, y, z) => add(c, [x, y, z]); const K = (k, ...l) => ({ pts: l.map((v) => P(...v)), r: [0.85, 1, 0.6, 0.02].map((v) => v * k) });
  fire(S, 'flame', [
    { pts: [P(0, 0, 0), P(1.3, 0, 3.0), P(-1.2, 0, 6.2), P(1.1, 0, 9.4), P(-0.7, 0, 13.4)], r: [2.5, 2.0, 1.65, 1.1, 0.04] }, K(1.3, [-1.0, -0.3, 0.2], [-2.4, -0.4, 1.8], [-2.1, -0.4, 3.4], [-3.2, -0.4, 5.4]), K(1.25, [1.4, 0.3, 0.4], [2.9, 0.4, 2.4], [2.6, 0.4, 4.2], [3.9, 0.3, 6.4]), K(1.1, [0.2, 1.2, 0], [0.4, 2.2, 1.8], [0.0, 2.1, 3.4], [0.6, 2.6, 5.4]), K(1.1, [0.2, -1.2, 0], [0.2, -2.1, 1.6], [0.6, -2.0, 3.2], [0.0, -2.4, 5.0]),
  ], { tris: 1500, h: 0.24, soft: 0.8, soften: 0.7, N: 14, top: 1.02, tip: 0.74, edge: 0.42, glow: 0.34, skin: (p) => { const a = ss(25.6, 27.2, p[2]); const b = ss(29.4, 34, p[2]); return [['rock', 1 - a], ['flame1', a * (1 - b)], ['flame2', a * b]]; } });
  J.sparks.forEach((p, i) => { const r = [1.05, 1.15, 0.85][i]; fire(S, `spark ${i}`, [{ pts: [add(p, [0, 0, -1.4 * r]), add(p, [0.15, 0, -0.2]), add(p, [-0.1, 0, 0.9 * r]), add(p, [0.35, 0, 2.3 * r])], r: [0.05, r * 0.9, r * 0.55, 0.03] }], { tris: 90, h: 0.2, top: 0.95, tip: 0.6, edge: 0.45, glow: 0.3, skin: one(`spark${i + 1}`) }); });
}
export default { build, J };

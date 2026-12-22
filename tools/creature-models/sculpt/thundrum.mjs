// Thundrum: a young thunder ape on its knuckles, three drums strung over its back. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a hunched indigo ape-oni, all shoulders and forearms; a broad head carried low and forward with a paler face, a
// heavy brow, teal eyes, a flat nose, a grin with fangs at the corners, big pointed ears, shaggy cheeks and a tuft on the crown,
// two gold horns kinked like lightning; paler slabs of chest; rope round both wrists and over the knuckles; a straw rope across the
// chest and round the shoulders that strings three taiko on its back (red-brown barrels, plain gold skins behind, cream ones with faded
// commas in front); a ragged tiger-skin loincloth, short bent legs with long flat feet. The stance is the game's: square on, both fists down.
// Dondon's evolution (sculpt/dondon.mjs) on the way to Raikoni (sculpt/raikoni.mjs): their blue, their drums, their rope.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, lockOf, mesh, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  skin: [[0, '#15132a'], [0.2, '#2a2a50'], [0.42, '#40457e'], [0.62, '#5660a6'], [0.82, '#7886ca'], [1, '#aab8f0']],
  gold: [[0, '#7a3606'], [0.35, '#d87e14'], [0.62, '#ffac20'], [0.84, '#ffc848'], [1, '#ffecaa']],
  tiger: [[0, '#542008'], [0.3, '#b45210'], [0.55, '#f28816'], [0.8, '#ffaa28'], [1, '#ffd070']],
  cream: [[0, '#6a5034'], [0.35, '#b89a70'], [0.65, '#ead2a4'], [0.88, '#fdf0cc'], [1, '#fffcec']],
  wood: [[0, '#28100c'], [0.35, '#5e281a'], [0.65, '#984628'], [1, '#d07a48']],
  ink: [[0, '#0b0a18'], [0.6, '#1c1b34'], [1, '#4a4a7a']],
  eye: [[0, '#0b0a18'], [0.35, '#127a86'], [0.65, '#2ce0dc'], [1, '#c8fff4']],
  mouth: [[0, '#2a0814'], [0.5, '#8c2036'], [1, '#e8647a']],
};
const pair = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const one = (j) => () => [[j, 1]];

// ---- the skeleton's numbers ------------------------------------------------------------------------------------------------

export const J = {
  body: [0, 3.4, 13.4], chest: [0, 1.8, 18.6], head: [0, -4.4, 25.4],
  hip: pair([3.6, 3.6, 12.0]), knee: pair([6.0, -0.2, 7.6]), ankle: pair([5.6, 3.4, 2.9]),
  shoulder: pair([8.2, -0.8, 23.8]), elbow: pair([12.4, 0.8, 15.4]), wrist: pair([12.2, -3.4, 7.4]),
  flap: [0, -0.4, 13.2],
};
/** The head carried low and forward, its face lifted to the camera. */
export const HEAD = { at: [0, -8.0, 27.2], pitch: -7, k: 1.42 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const place = placeAt(HEAD.at, HB, HEAD.k); const placeR = placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k);
const EYE = [1.36, -2.95, 0.62];
const tiltEye = () => { const x = unit([0.88, 0.3, 0.3]); const y = across([0.3, -0.95, 0], x); return [x, y, cross(x, y)]; };
J.jaw = place.p([0, -0.3, -1.3]); J.eye = { L: place.p(EYE), R: place.p([-EYE[0], EYE[1], EYE[2]]) };
export const EYE_AXES = Object.fromEntries(SIDES.map((s) => { const [, y, z] = tiltEye().map((v) => place.n([sideOf(s) * v[0], v[1], v[2]])); return [s, [cross(y, z), mul(y, 1), z]]; }));
J.ear = { L: place.p([3.0, 0.2, 0.6]), R: place.p([-3.0, 0.2, 0.6]) };
/** The drums on its back: [middle, the way the plain gold skin looks]. */
export const DRUMS = [[[6.6, 5.6, 31.0], unit([0.42, 0.72, 0.42])], [[-4.6, 7.6, 29.2], unit([-0.3, 0.86, 0.36])], [[2.6, 9.6, 22.6], unit([0.12, 0.98, 0.02])]];

const BONES = [
  ['body', ell([5.2, 4.4, 4.0], [0, 3.2, 13.6])], ['chest', ell([7.6, 5.4, 5.6], [0, 0.8, 21.6])],
  ...SIDES.flatMap((s) => [
    [`arm${s}`, cone(add(J.shoulder[s], [sideOf(s) * 0.6, 0, 0]), J.elbow[s], 3.0, 2.4)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 2.4, 2.4)],
    [`leg${s}`, cone(J.hip[s], J.knee[s], 2.9, 2.3)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.1, 1.6)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -0.6]), add(J.ankle[s], [0, -4, -1.9]), 1.6, 1.5)],
  ]),
];
const bodyW = skinBy(BONES, 1.9);
const only = (re) => (p) => { const w = bodyW(p).filter(([j]) => re.test(j)); return w.length ? w : [['body', 1]]; };
/** Hide over muscle: lit from above, dark in the furrows. */
const hide = (tone = 0) => (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.55 + tone - 1.0 * cav + 0.34 * (ridge - 0.2) + 0.18 * n[2] });

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(404); const jit = (a) => (R() * 2 - 1) * a;
  const t = torso(S); legs(S); fists(S); head(S); horns(S); fur(S, R, jit, t); loincloth(S); drums(S, t); ropes(S, t);
  return S.finish({ aoGain: 0.72, lift: 0.14, cull: 0.004 });
}

/** Where the chest is pale: two slabs, and the belly under them, fainter. */
const pale = (p, n) => ss(0.1, -0.35, n[1]) * Math.max(ss(1.08, 0.92, Math.hypot((Math.abs(p[0]) - 3.1) / 3.2, (p[2] - 20.6) / 2.7)), 0.5 * ss(1.05, 0.9, Math.hypot(p[0] / 3.9, (p[2] - 16.2) / 2.8)));
function torso(S) {
  const f = field([-17, -8, 9.6], [17, 9, 31], 0.27);
  f.add(ell([7.0, 5.0, 5.6], [0, 0.6, 21.6])); f.add(ell([4.9, 4.1, 4.4], [0, 2.8, 14.6]), 2.6); f.add(ell([5.6, 4.0, 4.2], [0, 2.4, 25.4]), 2.2);   // barrel, waist, the hump of the back
  f.add(cone([0, 0.6, 25.0], [0, -5.4, 26.0], 4.4, 3.2), 1.8);                                                                               // a neck as thick as the head
  f.add(both(ell([3.5, 1.7, 2.7], [3.2, -3.6, 20.6])), 0.6); f.add(both(ell([2.9, 1.3, 3.4], [3.4, 5.0, 23.0])), 0.8);
  for (const [i, z] of [16.9, 14.9].entries()) f.add(both(ell([1.6, 0.9, 1.05], [1.5, -1.6 + i * 0.9, z])), 0.3);
  for (const s of SIDES) {
    const a = J.shoulder[s]; const b = J.elbow[s]; const w = J.wrist[s]; const o = sideOf(s); const ax = unit(sub(b, a)); const front = across([0, -1, 0], ax); const B = [front, cross(ax, front), ax];
    f.add(ell([3.3, 3.6, 3.6], add(a, [o * 0.7, 0, 0.3])), 0.3); f.add(cone(a, b, 2.8, 2.2), 0.9); f.add(ell([1.9, 2.3, 3.0], add(lerp3(a, b, 0.62), mul(front, 1.0)), B), 0.25); f.add(ell([1.9, 2.3, 3.2], add(lerp3(a, b, 0.58), mul(front, -1.1)), B), 0.25);
    const fx = unit(sub(w, b)); const fz = across([o, 0, 0.2], fx); const F = [cross(fx, fz), fx, fz]; f.add(cone(b, w, 2.3, 2.1), 0.5); f.add(ell([2.6, 3.4, 2.6], add(lerp3(b, w, 0.38), mul(fz, 0.5)), F), 0.5);
  }
  // the fur runs long over the elbows: ragged tufts grown out of the arm itself, so they are lit like the skin (strands stuck on it read as scales)
  for (const s of SIDES) { const o = sideOf(s); const e = J.elbow[s]; const w = J.wrist[s]; for (const [k, y0, L, r] of [[-0.06, 0.5, 3.1, 1.1], [0.06, 1.9, 3.3, 1.1], [0.12, -0.7, 3.0, 1.0], [0.2, 0.9, 3.4, 1.15], [0.32, 2.0, 3.0, 1.0], [0.36, -0.2, 3.0, 1.0], [0.48, 1.1, 2.8, 0.95]]) { const c = add(lerp3(e, w, k), [o * 1.35, y0, 0]); f.add(cone(c, add(c, [o * 0.42 * L, 0.12 * L * (y0 - 0.6), 0.9 * L]), r, 0.2), 0.7); } }
  f.sub(cone([0, -5.2, 18.6], [0, -4.8, 22.4], 0.35, 0.5), 0.8); f.sub(cone([0, 7.4, 16], [0, 7.4, 26], 0.4, 0.6), 1.0);
  S.surface('torso', f, { tris: 4300, crease: 1.3, ao: 0.42, whole: true, error: 0.035, skin: only(/^(body|chest|arm|fore)/), paint: (p, n, q) => hide(0.42 * pale(p, n) - 0.08 * ss(12, 8, p[2]))(p, n, Math.abs(p[0]) > 12 ? { cav: q.cav * 0.4, ridge: q.ridge * 0.6 + 0.08 } : q) });
  return f;
}

function legs(S) {
  const f = field([-10.5, -5.4, -0.4], [10.5, 8.6, 15], 0.24); f.add(ell([4.7, 3.9, 2.8], [0, 3.2, 12.6]));
  for (const s of SIDES) {
    const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; const o = sideOf(s); f.add(cone(h, k, 2.8, 2.2), 1.1); f.add(ell([2.1, 1.8, 2.5], add(lerp3(h, k, 0.6), [o * 0.2, -0.8, 0.4])), 0.5); f.add(cone(k, a, 2.0, 1.45), 0.6); f.add(ell([1.7, 1.7, 2.1], add(lerp3(k, a, 0.42), [0, 0.9, 0])), 0.5);
    const t = o * 16 * DEG; const X = (x, y, z) => [a[0] + x * Math.cos(t) - y * Math.sin(t), a[1] + x * Math.sin(t) + y * Math.cos(t), z];   // a long flat foot, toes spread
    f.add(cone(a, X(0, 0.2, 1.6), 1.5, 1.7), 0.6); f.add(cone(X(0, 0.8, 1.3), X(0, -3.6, 1.0), 1.55, 1.75), 0.8); for (const [i, x] of [-1.7, -0.6, 0.5, 1.55].entries()) f.add(cone(X(x * 0.9, -4.0, 1.0), X(x * 1.15, -5.6 + 0.25 * Math.abs(i - 1), 0.8), 0.8, 0.72), 0.15);
  }
  f.sub(rbox([14, 14, 3], [0, 0, -3], 0.05), 0.2);
  S.surface('legs', f, { tris: 2300, crease: 1.1, ao: 0.5, skin: only(/^(body|leg|shin|foot)/), paint: (p, n, q) => hide(-0.05 + (p[2] < 2.4 ? 0.12 * ss(-1, -2.5, p[1]) : 0))(p, n, q) });
}

/** Fists on the ground: x to the thumb side, y along the forearm, z out of the back of the hand. */
const fistAt = (s) => { const o = sideOf(s); const y = unit([0, -0.18, -1]); const z = across([o * 0.12, -1, 0.1], y); return { y, place: placeAt(add(J.wrist[s], [0, -0.1, -0.3]), [mul(cross(y, z), o), y, z], 1.5) }; };
const KNUCKLES = Array.from({ length: 4 }, (_, i) => 1.42 - i * 0.95);
function fists(S) {
  const f = field([-3.6, -2.6, -3.2], [3.6, 5.6, 2.8], 0.16); f.add(rbox([1.9, 1.6, 1.3], [0, 1.4, 0], 0.8)); f.add(cone([0, -1.6, 0], [0, 0.6, 0], 1.45, 1.5), 0.7);
  KNUCKLES.forEach((x, i) => { const y = 2.75 - Math.abs(i - 1.2) * 0.12; const q = [[x, y - 0.9, 0.85], [x, y + 0.05, 0.95], [x, y + 0.7, -0.1], [x, y + 0.1, -1.4], [x, y - 1.1, -1.4]]; const r = [0.58, 0.74, 0.7, 0.62, 0.52]; for (let j = 0; j < 4; j++) f.add(cone(q[j], q[j + 1], r[j], r[j + 1]), 0.1); });
  f.add([cone([1.95, 0.6, -0.4], [2.2, 2.0, -1.2], 0.85, 0.76), cone([2.2, 2.0, -1.2], [1.3, 2.8, -1.9], 0.74, 0.56)], 0.2);
  for (const s of SIDES) {
    const { y, place: pl } = fistAt(s); const w = J.wrist[s]; const hand = one(`hand${s}`);
    S.surface(`fist ${s}`, f, { tris: 950, place: pl, crease: 0.6, ao: 0.5, error: 0.03, whole: true, skin: (p) => { const h = ss(-1.4, 0.4, dot(sub(p, w), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, paint: (p, n, q) => hide(p[2] > 0.3 ? 0.02 : 0.1)(p, n, q) });
    // rope: three turns above the wrist, two over the knuckles
    const loop = (name, c, X, Z, rx, rz, skin, k) => twine(S, name, Array.from({ length: 14 }, (_, i) => { const a = (i / 12) * 2 * Math.PI + k; return add(c, add(mul(X, rx * Math.cos(a)), mul(Z, rz * Math.sin(a)))); }), 0.44, skin, { seg: 22, turns: 9, up: (t, tan) => cross(tan, cross(X, Z)) });
    const e = J.elbow[s]; const fx = unit(sub(w, e)); const Z = across([0, -1, 0], fx); const X = cross(fx, Z);
    for (const i of [0, 1, 2]) loop(`cuff ${s}${i}`, add(lerp3(e, w, 0.84), mul(fx, -1.0 + i * 0.78)), X, Z, 2.72 - 0.05 * i, 2.72 - 0.05 * i, one(`fore${s}`), i);
    for (const i of [0, 1]) loop(`wrap ${s}${i}`, pl.p([0, 1.15 + i * 0.52, -0.25]), pl.n([1, 0, 0]), pl.n([0, 0, 1]), 3.55, 2.45, hand, i);
  }
}

/** Straw rope along `pts`: two strands twisted together. */
function twine(S, name, pts, w, skin, { seg = 40, turns = 14, up = [0, 0, 1] } = {}) {
  S.sweep(name, { pts, seg, sides: 6, caps: false, up, width: () => w, ao: 0.35, bump: (t, a) => 0.2 * Math.abs(Math.sin(a + t * turns * Math.PI)) - 0.08, paint: ({ t, a }) => ({ m: 'cream', s: 0.34 + 0.5 * Math.abs(Math.sin(a + t * turns * Math.PI)) }), skin });
}

/** The lip line in the head's frame: a grin, its corners up. */
const lip = (x, y) => -1.42 + 0.05 * x * x + 0.05 * (y + 3);
/** The brow's cut across the eye, in the eye's own axes: it falls to the nose, so what is left is a wedge of light. */
const lidPlane = (B) => ({ d: (x, y, z) => { const q = [x - EYE[0], y - EYE[1], z - EYE[2]]; return (dot(B[2], q) - 0.06 - 0.34 * dot(B[0], q)) * 0.94; } });
function head(S) {
  const at = { place, whole: true, skin: one('head') }; const M = both;
  const f = field([-4.6, -6, -3.4], [4.6, 5.6, 6.4], 0.12);
  f.add(ell([3.05, 3.0, 2.85], [0, 0.4, 0.9])); f.add(ell([2.55, 1.8, 1.55], [0, -2.35, -0.95]), 0.7);                              // skull, and the ape's full muzzle
  f.add(cone([0, -2.4, 0.9], [0, -3.65, 0.02], 0.75, 0.72), 0.5); f.add(M(ell([0.72, 0.46, 0.36], [0.55, -3.92, -0.14])), 0.4);           // a flat nose
  f.add(M(cone([0.45, -3.2, 1.25], [2.35, -2.15, 1.95], 0.52, 0.62)), 0.45); f.add(M(cone([2.35, -2.15, 1.95], [2.95, -0.6, 1.7], 0.6, 0.5)), 0.5);     // the brow, one bar bent down at the nose
  f.add(M(ell([0.95, 1.4, 0.95], [2.25, -1.7, -0.35])), 0.6);
  // the tuft on the crown: thick locks grown out of the scalp, up between the horns and back
  for (const [x, y, z, dx, dy, dz, L, r] of [[0, -0.9, 3.1, 0, 0.15, 1, 2.5, 0.62], [0.62, -0.6, 3.1, 0.25, 0.3, 1, 2.1, 0.55], [-0.62, -0.6, 3.1, -0.3, 0.25, 1, 2.2, 0.55], [0.25, 0.3, 3.3, 0.1, 0.6, 1, 2.6, 0.62], [-0.5, 0.5, 3.3, -0.2, 0.7, 1, 2.2, 0.55], [0.8, 0.8, 3.0, 0.4, 0.8, 0.8, 2.1, 0.55], [0, 1.3, 3.2, 0.05, 1, 0.25, 2.5, 0.72], [-0.8, 1.4, 2.9, -0.35, 1, 0.05, 2.3, 0.66], [0.75, 1.8, 2.7, 0.3, 1, -0.2, 2.4, 0.68], [-0.15, 2.5, 2.3, -0.1, 0.8, -0.65, 2.6, 0.7], [0.6, 2.9, 1.4, 0.15, 0.55, -0.95, 2.2, 0.64], [-0.8, 2.7, 1.5, -0.25, 0.55, -0.95, 2.2, 0.64]]) { const c = [x, y, z - 0.3]; const d = unit([dx, dy, dz]); f.add([cone(c, add(c, mul(d, L * 0.55)), r, r * 0.72), cone(add(c, mul(d, L * 0.55)), add(c, add(mul(d, L), [0, 0.16 * L, -0.06 * L])), r * 0.72, 0.1)], 0.24); }
  f.sub(M(ell([0.98, 0.8, 0.5], [EYE[0], -3.2, EYE[2] - 0.06], tiltEye())), 0.1); f.sub(M(cone([0.3, -4.5, 0.06], [0.86, -4.3, -0.3], 0.1, 0.13)), 0.06);   // deep narrow sockets, slanted slits of nostrils
  f.sub({ d: (x, y, z) => Math.max(z - lip(x, y), y + 0.7, Math.abs(x) - 2.5) * 0.95, lo: [-4, -6, -3.4], hi: [4, -0.4, -0.6] }, 0.08);
  f.sub(ell([1.95, 2.0, 0.8], [0, -2.3, -1.6]), 0.12);
  const inEye = (p) => { const T = tiltEye(); const q = [Math.abs(p[0]) - EYE[0], p[1] + 2.95, p[2] - EYE[2]]; return Math.hypot(dot(T[0], q) / 1.08, dot(T[1], q) / 1.4, dot(T[2], q) / 0.52); };
  // the paler mask of the face: brow, cheeks and muzzle
  const mask = (p) => ss(0.4, -0.6, p[1]) * ss(1.05, 0.95, Math.hypot(p[0] / 2.9, (p[2] - 0.1) / 2.35));
  S.surface('head', f, { ...at, tris: 3700, crease: 0.6, ao: 0.4, error: 0.022, colour: 1.2, paint: (p, n, q) => {
    if (inEye(p) < 1) return { m: 'ink', s: 0.3 };
    if (n[2] < -0.3 && p[2] < -1.0 && p[1] < -0.8 && Math.abs(p[0]) < 2.2) return { m: 'mouth', s: 0.35 };
    if (p[2] > 2.7 || p[1] > 1.6) q = { cav: q.cav * 0.45, ridge: q.ridge * 0.6 + 0.08 };   // the tuft: soft, not spiked with ink
    return hide(0.3 * mask(p) - 0.05 - 0.14 * ss(1.5, 1, inEye(p)))(p, n, q);
  } });
  // the dark in the nostrils, laid in as a strip: painted, its edge is ragged
  for (const m of [1, -1]) S.sweep(`nostril ${m}`, { pts: [[0.28, 0.08], [0.55, -0.1], [0.88, -0.32]].map(([x, z]) => place.p(snap(f, [x * m, -4.4, z], 0.03))), seg: 5, sides: 5, up: place.n([0.15 * m, -1, 0.1]), caps: false, whole: true, ao: 0, width: (t) => 0.13 * Math.sin(Math.PI * (0.12 + 0.8 * t)) + 0.02, thick: 0.07, paint: () => ({ m: 'ink', s: 0.1 }), skin: one('head') });
  const j = field([-3.4, -5.2, -4.6], [3.4, 1.6, -0.6], 0.13); j.add(cone([0, -0.4, -2.2], [0, -2.9, -2.4], 1.7, 1.25)); j.add(M(cone([2.0, -0.6, -1.7], [1.35, -2.9, -2.1], 0.75, 0.72)), 0.5); j.add(ell([1.3, 0.7, 0.8], [0, -3.3, -2.6]), 0.5);
  j.sub({ d: (x, y, z) => (lip(x, y) - 0.3 - z) * 0.95, lo: j.lo, hi: j.hi }, 0.08); j.sub(ell([1.5, 1.9, 0.6], [0, -1.9, -1.6]), 0.15);
  S.surface('jaw', j, { place, whole: true, skin: one('jaw'), tris: 620, crease: 0.5, ao: 0.4, paint: (p, n, q) => (n[2] > 0.1 && Math.hypot(p[0] / 1.72, (p[1] + 1.9) / 2.0) < 1 ? { m: 'mouth', s: 0.4 } : hide(0.24 * ss(-0.9, -1.7, p[1]))(p, n, q)) });
  S.sweep('tongue', { pts: [[0, -0.6, -2.1], [0, -1.8, -1.72], [0, -3.0, -1.86]].map((p) => place.p(p)), seg: 5, sides: 8, up: place.n([0, -0.2, 1]), whole: true, ao: 0.1, width: (t) => 1.1 * Math.sqrt(1 - 0.9 * t ** 3), thick: 0.28, paint: ({ side: x, top }) => ({ m: 'mouth', s: 0.76 + 0.2 * top - 0.2 * ss(0.25, 0, Math.abs(x)) }), skin: one('jaw') });
  // teeth: a row along both lips, and the four fangs at the corners that show when it grins
  const up = field([-2.8, -5, -3.0], [2.8, -1.4, -0.8], 0.09); const lo = field([-2.8, -5, -2.6], [2.8, -1.2, -0.4], 0.09);
  const T = (g, x, y, L, r, d) => { const z = lip(x, y) - (d > 0 ? 0.28 : 0); g.add(M(cone([x, y, z - 0.12 * d], [x, y - 0.06, z + d * L], r, r > 0.26 ? 0.05 : 0.13))); };
  for (const [x, y, L, r] of [[1.6, -3.0, 0.9, 0.36], [2.08, -2.1, 0.34, 0.24]]) T(up, x, y, L, r, -1); for (const [x, y, L, r] of [[1.08, -3.2, 0.62, 0.3], [1.84, -2.2, 0.3, 0.24]]) T(lo, x, y, L, r, 1);
  S.surface('teeth up', up, { ...at, tris: 260, ao: 0.1, paint: () => ({ m: 'cream', s: 0.98 }) }); S.surface('teeth low', lo, { place, whole: true, skin: one('jaw'), tris: 260, ao: 0.1, paint: () => ({ m: 'cream', s: 0.96 }) });
  for (const s of SIDES) {
    const o = sideOf(s); const B = tiltEye(); const e = field([0.2, -4.2, -0.4], [2.7, -1.6, 1.8], 0.06); e.add(ell([0.84, 0.5, 0.44], EYE, B)); e.and(lidPlane(B), 0.03);
    S.surface(`eye ${s}`, e, { place: o > 0 ? place : placeR, skin: one(`eye${s}`), tris: 180, ao: 0, error: 0.02, paint: (p) => { const d = sub(p, EYE); return { m: 'eye', s: 0.58 - 0.18 * ss(-0.1, -0.75, dot(B[0], d)) + 0.06 * ss(0.1, -0.25, dot(B[2], d)), glow: 0.24 }; } });
    S.sweep(`ear ${s}`, { pts: [[2.1, 0.1, -0.2], [3.5, 0.1, 0.6], [4.4, 0.2, 1.8], [4.9, 0.5, 3.5]].map(([x, y, z]) => place.p([o * x, y, z])), seg: 9, sides: 9, up: place.n([-o * 0.1, -1, 0.2]), round: 0.7, whole: true, ao: 0.4, width: (t) => spline1([0.95, 1.5, 1.05, 0.04], t), thick: (t, sa) => (sa > 0 ? 0.4 : 0.85) * (1 - 0.8 * t), paint: ({ t, top, side: x }) => ({ m: 'skin', s: top > 0.3 && Math.abs(x) < 0.66 && t > 0.12 && t < 0.86 ? 0.24 : 0.7 }), skin: (p, { t }) => { const k = ss(0.05, 0.35, t); return [['head', 1 - k], [`ear${s}`, k]]; } });
  }
}

/** Distance to a polygon in the plane, negative inside. */
function poly(P, x, y) {
  let d = 1e9; let s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0]; const ey = P[j][1] - P[i][1]; const wx = x - P[i][0]; const wy = y - P[i][1]; const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t)); const a = y >= P[i][1]; const b = y < P[j][1]; const c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * d;
}
/** Horns like lightning: a bolt cut out of gold, straight runs and hard kinks, bevelled to an edge all round. */
const BOLT = [[0.9, 2.0], [2.75, 2.2], [3.0, 4.4], [4.0, 4.6], [3.95, 6.5], [4.75, 6.7], [5.5, 10.2], [3.6, 7.9], [3.05, 7.7], [3.0, 6.0], [2.0, 5.7], [1.5, 4.0]];
function horns(S) {
  const f = field([0.2, -1.5, 1.4], [6.2, 1.5, 10.8], 0.12); f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const d = poly(BOLT, x, z); return Math.max(d, (Math.max(d, -0.95) + Math.abs(y) * 1.15) * 0.65, Math.abs(y) - 0.78 + 0.05 * (z - 2)); } });
  for (const s of SIDES) {
    const o = sideOf(s); const lean = (v) => [o * v[0], v[1] - 0.9 + 0.12 * (v[2] - 2), v[2]];
    S.surface(`horn ${s}`, f, { place: { p: (v) => place.p(lean(v)), n: (v) => place.n([o * v[0], v[1], v[2]]), mirrored: o < 0 }, tris: 420, crease: 0.4, ao: 0.2, error: 0.02, whole: true, skin: one('head'), paint: (p, n, { ridge }) => ({ m: 'gold', s: 0.56 + 0.6 * (ridge - 0.2) - 0.16 * n[0] + 0.03 * (p[2] - 4), glow: 0.08 }) });
  }
}

function fur(S, R, jit, t) {
  // soft strands that melt into the hide: their colour starts and ends in the skin's own mid-tone, or the game's rim light turns them to thorns
  const tuft = (name, root, dir, end, out, L, W, skin, n = 3) => { const d = unit(dir); const p1 = add(root, mul(d, L * 0.5)); lockOf(S, name, { pts: [add(root, mul(d, -0.3)), p1, add(p1, mul(unit(end), L * 0.55))], out: across(unit(out), d), W, m: 'skin', base: 0.5, tipS: 0.6, flank: 0.1, soft: 1.3, thick: 0.55, spread: 0.8, tone: jit(0.05), ao: 0.3, seg: 4, skin }, R, n); };
  const H = (x, y, z) => place.p([x, y, z]); const D = (x, y, z) => place.n([x, y, z]); const hd = one('head');
  for (const s of SIDES) {
    const o = sideOf(s);
    // shaggy cheeks, pointing out and down behind the pale mask
    [[2.8, -0.9, 0.0, 1, -0.3, 1.9], [2.8, -0.9, -0.8, 1, -0.7, 2.3], [2.6, -0.8, -1.6, 0.8, -1, 2.5], [2.1, -0.5, -2.2, 0.5, -1.2, 2.4]].forEach(([x, y, z, dx, dz, L], i) => tuft(`cheek ${s}${i}`, H(o * x, y, z), D(o * dx, 0.3, dz), D(o * dx * 0.7, 0.9, dz * 1.2), D(o * 0.85, -0.6, 0.3), L * 1.5, 0.95, hd));
  }
}

/** Tiger skin round the hips: a flared shell, torn at the hem, long in front and behind. */
function loincloth(S) {
  const c = [0, 3.1]; const front = (a) => Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) / Math.PI;   // 0 ahead, 1 behind
  const hem = (a) => spline1([6.0, 7.8, 10.2, 10.0, 9.2, 7.6, 6.2], front(a)) + 1.5 * Math.abs(((a * 3.1 + 0.3 * Math.sin(a * 5)) % 1 + 1) % 1 - 0.5) * 2 - 0.6;
  const lo = [-9.8, -5.4, 4.8]; const hi = [9.8, 11.4, 15.8]; const f = field(lo, hi, 0.22);
  f.add({ lo, hi, d: (x, y, z) => { const q = clamp((14.8 - z) / 7, 0, 1); const a = Math.atan2((y - c[1]) * 1.15, x); const wob = (0.1 + 0.45 * q) * Math.sin(a * 9 + 1 + z * 0.2); const rx = 5.0 + 3.3 * q ** 0.6 + wob; const ry = 4.4 + 2.6 * q ** 0.6 + wob; const r = Math.hypot(x / rx, (y - c[1]) / ry); const k = Math.hypot(x, y - c[1]) / Math.max(r, 1e-6); return Math.max(Math.abs(r - 1) * k * 0.86 - 0.27, (hem(a) - z) * 0.66, z - 14.9 - 0.3 * Math.sin(a * 3)); } });
  S.surface('loincloth', f, { tris: 2100, crease: 0.9, ao: 0.5, colour: 1.6, error: 0.05,
    paint: (p) => { const a = Math.atan2((p[1] - c[1]) * 1.15, p[0]); const w = Math.sin(a * 9 + 1 + p[2] * 0.2); const st = Math.sin(p[2] * 2.3 + 1.6 * Math.sin(a * 3 + 0.7) + 0.6 * Math.sin(a * 9)); const g = 0.5 + 0.5 * Math.sin(a * 5.5 + p[2] * 0.7); return st > 0.96 - 0.7 * g ? { m: 'ink', s: 0.35 } : { m: 'tiger', s: 0.64 + 0.18 * w - 0.12 * ss(9, 6.5, p[2]) }; },
    skin: (p) => { const s = p[0] > 0 ? 'L' : 'R'; const fr = ss(-0.6, -1.8, p[1]) * ss(3.6, 1.8, Math.abs(p[0])) * ss(13.2, 9.6, p[2]); const w = 0.85 * ss(13.6, 10.2, p[2]) * ss(1.4, 4.4, Math.abs(p[0])) * mix(0.35, 1, ss(8, 3, p[1])); return [['body', Math.max(0, 1 - w - fr)], [`leg${s}`, w], ['flap', fr]]; } });
  // a sash of the same skin wound twice round the waist
  for (const [i, z, k] of [[0, 14.9, 0.32], [1, 14.1, -0.3]]) S.sweep(`sash ${i}`, { pts: Array.from({ length: 18 }, (_, j) => { const a = (j / 16) * 2 * Math.PI + i; return [5.35 * Math.cos(a), c[1] + 4.75 * Math.sin(a), z + k * Math.sin(a * 2)]; }), seg: 30, sides: 6, caps: false, up: [0, 0, 1], width: () => 0.62, ao: 0.4, paint: ({ t, n }) => ({ m: Math.sin(t * 47 + i * 2) > 0.62 ? 'ink' : 'tiger', s: Math.sin(t * 47 + i * 2) > 0.62 ? 0.35 : 0.56 + 0.22 * n[2] }), skin: one('body') });
}

/** Three taiko, each on its joint: a plain gold skin looking back, a cream one with faded commas looking in and forward. */
function drums(S) {
  const ts = [0, 0.02, 0.05, 0.1, 0.13, 0.3, 0.5, 0.7, 0.87, 0.9, 0.95, 0.98, 1]; const rs = [0.001, 0.7, 0.83, 0.86, 0.98, 1.05, 1.08, 1.05, 0.98, 0.86, 0.83, 0.7, 0.001];
  DRUMS.forEach(([c, dir], i) => {
    const r = 3.0; const D = 1.35; const skin = one(`drum${i + 1}`); const up = across([0, 0, 1], dir); const x = cross(up, dir);
    S.sweep(`drum ${i}`, { pts: [add(c, mul(dir, -D)), add(c, mul(dir, D))], seg: ts.length - 1, sides: 18, caps: false, up, ease: (u) => ts[Math.round(u * (ts.length - 1))], width: (t) => { for (let k = 1; k < ts.length; k++) if (t <= ts[k] + 1e-6) return r * mix(rs[k - 1], rs[k], (t - ts[k - 1]) / (ts[k] - ts[k - 1])); return 0.003; }, ao: 0.3, whole: true, skin,
      paint: ({ t, n }) => (t < 0.09 ? { m: 'cream', s: 0.72 + 0.1 * n[2] } : t > 0.91 ? { m: 'gold', s: 0.74 + 0.08 * n[2] } : t < 0.2 || t > 0.8 ? { m: 'cream', s: 0.84 + 0.12 * n[2] } : { m: 'wood', s: 0.52 + 0.26 * n[2] }) });
    // the faded commas: flat strips on the inner skin
    for (let k = 0; k < 3; k++) {
      const P = [[0.4, -32], [0.4, 0], [0.45, 30], [0.57, 58], [0.7, 82]]; const N = 9; const v = []; const T = []; const hd = 0.27 * r; const at = (t) => { const [q, g] = spline(P, t); const b = (90 + k * 120 + g) * DEG; return [q * r * Math.cos(b), q * r * Math.sin(b)]; }; const nn = mul(dir, -1);
      for (let q = 0; q <= N; q++) { const t = (q / N) ** 1.4; const p = at(t); const p1 = at(Math.min(1, t + 0.01)); const p0 = at(Math.max(0, t - 0.01)); const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); const w = t < 0.3 ? hd * Math.sqrt(Math.max(0, 1 - ((0.3 - t) / 0.3) ** 2)) : hd * (1 - (t - 0.3) / 0.7) ** 1.3;
        for (const j2 of [1, -1]) { const a = p[0] - ((p1[1] - p0[1]) / l) * w * j2; const b = p[1] + ((p1[0] - p0[0]) / l) * w * j2; const pt = add(add(c, mul(dir, -D * (1 - 0.07 * ((a * a + b * b) / (0.7 * r * r))) - 0.08)), add(mul(x, a), mul(up, b))); v.push({ p: pt, n: nn, m: 'cream', s: 0.3, ao: 0, skin: skin(pt) }); } if (q < N) T.push(q * 2, q * 2 + 1, q * 2 + 2, q * 2 + 1, q * 2 + 3, q * 2 + 2); }
      if (dot(cross(sub(v[3].p, v[2].p), sub(v[4].p, v[2].p)), nn) < 0) for (let q = 0; q < T.length; q += 3) [T[q + 1], T[q + 2]] = [T[q + 2], T[q + 1]];
      mesh(S, `comma ${i}${k}`, v, T, { ghost: true });
    }
  });
}

/** The straw rope that carries them: round each shoulder like the straps of a pack, and from drum to drum. */
function ropes(S, f) {
  const on = (p, k = 0.35) => snap(f, p, k); const ch = one('chest'); const D = DRUMS.map(([c, d]) => add(c, mul(d, -0.2)));
  for (const s of SIDES) { const o = sideOf(s); twine(S, `strap ${s}`, [o > 0 ? [5.4, 4.6, 29.4] : [-4.4, 6.2, 28.4], on([o * 4.9, 3.6, 28.6]), on([o * 5.0, 1.2, 28.6]), on([o * 5.0, -3.2, 25.6]), on([o * 5.2, -5.0, 21.4]), on([o * 6.0, -3.2, 17.6]), on([o * 5.8, 1.4, 16.4]), on([o * 4.8, 5.4, 17.4]), on([2.6 + o * 2.6, 6.8, 19.2], 0.6), [2.6 + o * 1.6, 8.6, 21.0]], 0.58, ch, { seg: 34, turns: 17, up: (t, tan) => across([0.2, -0.3, 1], tan) }); }
  const mixW = (a, b) => (p, { t }) => [[a, 1 - t], [b, t]]; const run = (name, a, b, sag, ja, jb) => twine(S, name, [a, add(lerp3(a, b, 0.5), sag), b], 0.5, mixW(ja, jb), { seg: 10, turns: 5, up: [0, 0.6, 0.8] });
  run('link 1', D[0], D[1], [0.4, 0.6, 1.6], 'drum1', 'drum2'); run('link 2', D[0], D[2], [2.0, 1.6, 0.4], 'drum1', 'drum3'); run('link 3', D[1], D[2], [-1.2, 1.2, 0], 'drum2', 'drum3');
}

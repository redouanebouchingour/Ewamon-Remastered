// Raikoni: the thunder oni itself, ringed with its eight drums. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a mountain of an indigo ape-oni, all shoulders and forearms on short squat legs, paler slabs of chest and belly; a
// stern paler face, mouth shut in a line with a tusk at each corner, narrow teal eyes under a furrowed brow, two gold horns kinked like
// lightning; a cream mane swept back off the crown, down over the shoulder blades and round the jaw into a pointed beard; behind it a rope ring of eight
// taiko, red-brown barrels, gold skins with the three black commas of thunder in front, plain behind; rope round the wrists and
// over the knuckles; a thick twisted rope belt with two white zigzag paper streamers (shide) over a ragged tiger-skin loincloth.
// The stance is the game's: facing -Y in a wide squat (its raised fist is the idle clip's).
//
// Its Majin form (sculpt/raikoni_majin.mjs) is the same oni gone wrong: both stand on the same pivots, drums and ring. Dondon and Thundrum lead up to it.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, lockOf, mesh, sideOf, skinBy, snap } from './lib/kit.mjs';
import { DRUMS, J as MAJIN } from './raikoni_majin.mjs';

const RAMPS = {
  skin: [[0, '#15132a'], [0.2, '#2a2a50'], [0.42, '#40457e'], [0.62, '#5660a6'], [0.82, '#7886ca'], [1, '#aab8f0']],
  hair: [[0, '#444658'], [0.22, '#8a8488'], [0.45, '#c6b094'], [0.68, '#f0d09a'], [0.86, '#ffe4b0'], [1, '#fff2ce']],
  gold: [[0, '#7a3606'], [0.35, '#d87e14'], [0.62, '#ffac20'], [0.84, '#ffc848'], [1, '#ffecaa']],
  tiger: [[0, '#542008'], [0.3, '#b45210'], [0.55, '#f28816'], [0.8, '#ffaa28'], [1, '#ffd070']],
  cream: [[0, '#6a5034'], [0.35, '#b89a70'], [0.65, '#ead2a4'], [0.88, '#fdf0cc'], [1, '#fffcec']],
  wood: [[0, '#28100c'], [0.35, '#5e281a'], [0.65, '#984628'], [1, '#d07a48']],
  ink: [[0, '#0b0a18'], [0.6, '#1c1b34'], [1, '#4a4a7a']],
  eye: [[0, '#0b0a18'], [0.35, '#127a86'], [0.65, '#2ce0dc'], [1, '#c8fff4']],
  mouth: [[0, '#2a0814'], [0.5, '#8c2036'], [1, '#e8647a']],
};
export { DRUMS };
const one = (j) => () => [[j, 1]];
/** The head sits smaller and more level than the roaring form's; the pivots of the body are the form's own. */
export const HEAD = { at: [0, -6.2, 24.6], pitch: -2, k: 1.24 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const place = placeAt(HEAD.at, HB, HEAD.k); const placeR = placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k);
const EYE = [1.4, -2.85, 0.85];
export const J = { ...MAJIN, jaw: place.p([0, -0.2, -1.3]), eye: { L: place.p(EYE), R: place.p([-EYE[0], EYE[1], EYE[2]]) }, maneT: [0, -4.6, 28.6], beard: [0, -8.2, 20.2] };

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([5.8, 4.4, 4.0], [0, 0.8, 11.8])], ['chest', ell([8.0, 5.0, 6.0], [0, 0.8, 20.0])],
  ...SIDES.flatMap((s) => [
    [`arm${s}`, cone(add(J.shoulder[s], [sideOf(s) * 0.8, 0, 0]), J.elbow[s], 3.4, 2.7)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 2.8, 2.6)],
    [`leg${s}`, cone(J.hip[s], J.knee[s], 3.2, 2.7)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.5, 1.9)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -0.5]), add(J.ankle[s], [0, -3, -1.8]), 1.9, 1.8)],
  ]),
];
const bodyW = skinBy(BONES, 2.0);
const only = (re) => (p) => { const w = bodyW(p).filter(([j]) => re.test(j)); return w.length ? w : [['body', 1]]; };

/** Hide over muscle: lit from above, dark in the furrows. */
const hide = (tone = 0) => (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.55 + tone - 1.0 * cav + 0.34 * (ridge - 0.2) + 0.17 * n[2] });

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(808); const jit = (a) => (R() * 2 - 1) * a;
  const t = torso(S); legs(S); feet(S); fists(S); head(S); horns(S); hair(S, R, jit, t); belt(S); loincloth(S); drums(S);
  return S.finish({ aoGain: 0.72, lift: 0.15, cull: 0.004 });
}

/** Where the front is pale: the two slabs of the chest, and the belly under them, fainter. */
const pale = (p, n) => ss(0.15, -0.35, n[1]) * Math.max(ss(1.06, 0.92, Math.hypot((Math.abs(p[0]) - 3.7) / 4.0, (p[2] - 20.4) / 3.1)), 0.65 * ss(1.05, 0.9, Math.hypot(p[0] / 4.2, (p[2] - 14.6) / 3.6)));
function torso(S) {
  const f = field([-18, -8, 9.4], [18, 7.6, 29.4], 0.29);
  f.add(ell([7.6, 4.9, 6.0], [0, 0.8, 20.6])); f.add(ell([5.9, 4.3, 4.8], [0, 0.6, 14.0]), 2.6);
  f.add(cone([0, 0.6, 23.6], [0, -3.6, 25.2], 4.4, 3.4), 1.8); f.add(both(cone([2.0, 1.6, 26.0], [8.0, 1.2, 24.6], 2.6, 2.2)), 1.6);
  f.add(both(ell([4.0, 1.9, 2.9], [3.7, -3.2, 20.6])), 0.6);                                     // pecs like slabs
  f.add(both(ell([3.0, 3.2, 4.8], [5.9, 1.8, 18.6])), 1.4); f.add(both(ell([3.4, 1.4, 3.4], [3.6, 4.6, 22.6])), 0.7); f.add(both(ell([1.8, 1.2, 3.6], [1.9, 4.6, 17.4])), 0.7);
  for (const [i, z] of [16.6, 14.4, 12.4].entries()) f.add(both(ell([1.75, 1.0, 1.1], [1.7, -3.3 + i * 0.12, z])), 0.22);
  for (let i = 0; i < 3; i++) f.add(both(ell([1.2, 1.5, 0.75], [5.3 - i * 0.35, -2.1 + i * 0.1, 17.6 - i * 1.5])), 0.7);
  for (const s of SIDES) {
    const a = J.shoulder[s]; const b = J.elbow[s]; const w = J.wrist[s]; const o = sideOf(s); const ax = unit(sub(b, a)); const front = across(sub(w, b), ax); const B = [front, cross(ax, front), ax];
    f.add(ell([3.7, 3.9, 3.8], add(a, [o * 0.9, 0, 0.5])), 0.14);
    f.add(cone(a, b, 3.1, 2.4), 0.9); f.add(ell([2.2, 2.5, 3.2], add(lerp3(a, b, 0.66), mul(front, 1.1)), B), 0.16); f.add(ell([2.1, 2.5, 3.4], add(lerp3(a, b, 0.6), mul(front, -1.2)), B), 0.16);
    const fx = unit(sub(w, b)); const fz = across([o, 0, 0.3], fx); const F = [cross(fx, fz), fx, fz];
    f.add(cone(b, w, 2.4, 2.1), 0.5); f.add(ell([2.6, 3.2, 2.5], add(lerp3(b, w, 0.36), mul(fz, 0.6)), F), 0.4); f.add(ell([2.3, 2.6, 2.0], add(lerp3(b, w, 0.4), mul(fz, -0.8)), F), 0.3);
  }
  f.sub(cone([0, -4.6, 18.0], [0, -4.3, 23.0], 0.4, 0.6), 0.9); f.sub(cone([0, 6.3, 13.5], [0, 6.0, 25], 0.4, 0.6), 1.1);
  S.surface('torso', f, {
    tris: 3700, crease: 1.3, ao: 0.4, whole: true, error: 0.04, skin: only(/^(body|chest|arm|fore)/),
    paint: (p, n, q) => hide(0.36 * pale(p, n))(p, n, q),
  });
  return f;
}

function legs(S) {
  const f = field([-12, -7.6, 1.2], [12, 6, 13], 0.26);
  f.add(ell([5.6, 4.2, 3.2], [0, 0.8, 11.0]));
  for (const s of SIDES) {
    const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s];
    f.add(cone(h, k, 3.3, 2.7), 1.2); f.add(ell([2.6, 2.1, 2.9], add(lerp3(h, k, 0.62), [0, -1.4, 0.3])), 0.5); f.add(ell([1.7, 1.1, 1.4], add(k, [0, -2.0, 0])), 0.4);
    f.add(cone(k, a, 2.5, 1.95), 0.7); f.add(ell([2.0, 1.9, 2.3], add(lerp3(k, a, 0.4), [0, 1.0, 0])), 0.5); f.add(cone(a, add(a, [0, -0.4, -1.4]), 1.95, 2.1), 0.7);
  }
  S.surface('legs', f, { tris: 1900, crease: 1.2, ao: 0.5, skin: only(/^(body|leg|shin|foot)/), paint: hide(-0.04) });
}

function feet(S) {
  const f = field([-4.2, -7, -0.6], [4.2, 4, 4.4], 0.21);
  f.add(cone([0, 0.3, 3.2], [0, 0.2, 1.6], 1.95, 2.1)); f.add(ell([2.6, 3.1, 1.6], [0, -1.6, 1.4]), 0.9);
  for (const [i, o] of [-2.0, -0.75, 0.45, 1.6].entries()) f.add(ell([0.86 + (i === 0 ? 0.25 : 0), 1.35, 0.95], [o, -4.2 + Math.abs(o) * 0.2, 0.95]), 0.12);
  f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.25);
  for (const s of SIDES) {
    const a = J.ankle[s]; const o = sideOf(s); const t = o * 22 * DEG; const X = [o * Math.cos(t), o * Math.sin(t), 0]; const place = placeAt([a[0], a[1], 0], [X, [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], 1.14);
    S.surface(`foot ${s}`, f, { tris: 640, place, crease: 0.8, ao: 0.5, skin: (p) => { const w = ss(4.4, 2.4, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => ({ ...hide(p[1] < -3.4 ? 0.16 : -0.03)(p, n, { cav, ridge: 0.2 }) }) });
  }
}

function fists(S) {
  // clenched: x to the thumb side, y along the forearm, z out of the back of the hand
  const f = field([-3.6, -2.6, -3.2], [3.6, 5.8, 2.8], 0.16); f.add(rbox([1.85, 1.7, 1.25], [0, 1.8, 0], 0.8)); f.add(cone([0, -1.6, 0], [0, 0.6, 0], 1.45, 1.5), 0.7);
  for (let i = 0; i < 4; i++) {
    const x = 1.42 - i * 0.95; const y = 3.15 - Math.abs(i - 1.2) * 0.13; const q = [[x, y - 1.0, 0.78], [x, y, 0.85], [x, y + 0.95, -0.25], [x, y - 0.1, -1.55], [x, y - 1.2, -1.35]]; const r = [0.55, 0.72, 0.64, 0.58, 0.5];
    const g = field(f.lo, f.hi, f.h); for (let j = 0; j < 4; j++) g.add(cone(q[j], q[j + 1], r[j], r[j + 1]), 0.12);
    for (let o = 0; o < f.v.length; o++) { const a = f.v[o]; const b = g.v[o]; const h = Math.max(0.14 - Math.abs(a - b), 0) / 0.14; f.v[o] = Math.min(a, b) - h * h * 0.035; }
  }
  f.add([cone([1.95, 1.0, -0.4], [2.1, 2.7, -1.35], 0.85, 0.74), cone([2.1, 2.7, -1.35], [0.55, 3.35, -2.1], 0.72, 0.56)], 0.2);
  for (const s of SIDES) {
    const o = sideOf(s); const w = J.wrist[s]; const y = unit(add(unit(sub(w, J.elbow[s])), [0, 0, -0.25])); const z = across([o * 0.55, -1, 0.3], y); const x = mul(cross(y, z), o);
    const pl = placeAt(w, [x, y, z], 1.72);
    S.surface(`fist ${s}`, f, { tris: 1000, place: pl, crease: 0.6, ao: 0.5, error: 0.03, whole: true, skin: (p) => { const h = ss(-1.6, 0.8, dot(sub(p, w), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, paint: hide(0.08) });
    // rope: three turns above the wrist, two over the knuckles
    const loop = (name, c, X, Z, rx, rz, skin, k) => twine(S, name, Array.from({ length: 14 }, (_, i) => { const a = (i / 12) * 2 * Math.PI + k; return add(c, add(mul(X, rx * Math.cos(a)), mul(Z, rz * Math.sin(a)))); }), 0.5, skin, { seg: 18, turns: 9, up: (t, tan) => cross(tan, cross(X, Z)) });
    for (const i of [0, 1, 2]) loop(`cuff ${s}${i}`, pl.p([0, -1.75 + i * 0.52, 0]), pl.n([1, 0, 0]), pl.n([0, 0, 1]), 3.0, 2.95, one(`fore${s}`), i);
    for (const i of [0, 1]) loop(`wrap ${s}${i}`, pl.p([0, 1.5 + i * 0.52, -0.25]), pl.n([1, 0, 0]), pl.n([0, 0, 1]), 3.95, 2.75, one(`hand${s}`), i);
  }
}

/** Straw rope along `pts`: two strands twisted together. */
function twine(S, name, pts, w, skin, { seg = 40, turns = 14, up = [0, 0, 1] } = {}) {
  S.sweep(name, { pts, seg, sides: 6, caps: false, up, width: () => w, ao: 0.35, bump: (t, a) => 0.2 * Math.abs(Math.sin(a + t * turns * Math.PI)) - 0.08, paint: ({ t, a }) => ({ m: 'cream', s: 0.34 + 0.5 * Math.abs(Math.sin(a + t * turns * Math.PI)) }), skin });
}

/** The eyes' axes: the inner corner low. */
function tiltEye() { const x = unit([0.86, 0.36, 0.5]); const y = across([0.34, -0.92, 0], x); return [x, y, cross(x, y)]; }

/** The brow's cut across the eye, in the eye's own axes: it falls to the nose, so what is left is a wedge of light. */
const lidPlane = (B) => ({ d: (x, y, z) => { const q = [x - EYE[0], y - EYE[1], z - EYE[2]]; return (dot(B[2], q) - 0.02 - 0.26 * dot(B[0], q)) * 0.96; } });
/** The lip line in the head's frame: shut, hard, turned down at the corners. */
const lip = (x, y) => -1.5 - 0.07 * x * x + 0.05 * (y + 3);
function head(S) {
  const at = { place, whole: true, skin: one('head') }; const M = both; const B = tiltEye();
  const f = field([-4.8, -6.4, -3.6], [4.8, 4.4, 4.8], 0.13);
  f.add(ell([3.0, 3.0, 2.8], [0, 0.4, 1.0])); f.add(ell([2.6, 1.9, 1.6], [0, -2.4, -0.9]), 0.8);                                            // skull, a deep square muzzle
  f.add(cone([0, -2.2, 1.2], [0, -3.85, 0.15], 0.85, 0.8), 0.5); f.add(M(ell([0.86, 0.5, 0.4], [0.68, -3.92, -0.12])), 0.45);                   // a flat wide nose
  f.add(M(cone([0.45, -3.2, 1.45], [2.5, -2.0, 2.1], 0.56, 0.7)), 0.45); f.add(M(cone([2.5, -2.0, 2.1], [3.1, -0.4, 2.3], 0.68, 0.45)), 0.5);           // the brow
  f.add(M(ell([1.0, 1.6, 1.05], [2.35, -1.6, -0.2])), 0.6);
  f.sub(M(ell([0.98, 0.8, 0.4], [EYE[0], -3.1, EYE[2] - 0.05], B)), 0.1); f.sub(M(cone([0.36, -4.55, 0.02], [1.02, -4.3, -0.36], 0.1, 0.14)), 0.06);   // deep narrow sockets, slanted slits of nostrils
  f.sub(M(cone([0.28, -4.0, 1.6], [0.32, -2.9, 2.6], 0.09, 0.09)), 0.25); f.sub(M(cone([1.1, -4.0, 2.1], [1.7, -2.4, 2.75], 0.09, 0.07)), 0.25); f.sub(M(cone([1.15, -4.2, 0.2], [2.15, -3.2, -0.7], 0.08, 0.05)), 0.25);   // furrows: between the brows, over them, beside the nose
  f.sub({ d: (x, y, z) => Math.max(z - lip(x, y), y + 0.8, Math.abs(x) - 2.6) * 0.95, lo: [-4, -6.4, -3.6], hi: [4, -0.4, -0.6] }, 0.08); f.sub(ell([2.0, 2.0, 0.8], [0, -2.3, -1.7]), 0.12);
  const inEye = (p) => { const q = [Math.abs(p[0]) - EYE[0], p[1] + 2.85, p[2] - EYE[2]]; return Math.hypot(dot(B[0], q) / 1.1, dot(B[1], q) / 1.5, dot(B[2], q) / 0.44); };
  const mask = (p) => ss(0.6, -0.6, p[1]) * ss(1.08, 0.95, Math.hypot(p[0] / 3.2, (p[2] - 0.2) / 2.8));
  S.surface('head', f, { ...at, tris: 2800, crease: 0.6, error: 0.022, colour: 1.1, ao: 0.4, paint: (p, n, q) => {
    if (inEye(p) < 1) return { m: 'ink', s: 0.3 }; if (n[2] < -0.35 && p[2] < -1.1 && p[1] < -0.9 && Math.abs(p[0]) < 2.3) return { m: 'mouth', s: 0.35 };
    return hide(0.26 * mask(p) - 0.03 - 0.16 * ss(1.5, 1, inEye(p)))(p, n, q);
  } });
  // the dark in the nostrils, laid in as a strip: painted, its edge is ragged
  for (const m of [1, -1]) S.sweep(`nostril ${m}`, { pts: [[0.34, 0.04], [0.66, -0.14], [1.04, -0.38]].map(([x, z]) => place.p(snap(f, [x * m, -4.4, z], 0.03))), seg: 5, sides: 5, up: place.n([0.15 * m, -1, 0.1]), caps: false, whole: true, ao: 0, width: (u) => 0.14 * Math.sin(Math.PI * (0.12 + 0.8 * u)) + 0.02, thick: 0.07, paint: () => ({ m: 'ink', s: 0.1 }), skin: one('head') });
  const j = field([-3.8, -5.6, -4.8], [3.8, 1.8, -0.6], 0.14); j.add(cone([0, -0.4, -2.3], [0, -2.9, -2.5], 1.75, 1.3)); j.add(M(cone([2.1, -0.5, -1.9], [1.45, -2.9, -2.2], 0.85, 0.8)), 0.5); j.add(ell([1.4, 0.8, 0.9], [0, -3.35, -2.8]), 0.5);
  j.sub({ d: (x, y, z) => (lip(x, y) - 0.07 - z) * 0.95, lo: j.lo, hi: j.hi }, 0.08); j.sub(ell([1.6, 1.9, 0.6], [0, -1.9, -1.7]), 0.15);
  S.surface('jaw', j, { place, whole: true, skin: one('jaw'), tris: 620, crease: 0.5, ao: 0.4, paint: (p, n, q) => (n[2] > 0.1 && Math.hypot(p[0] / 1.8, (p[1] + 1.9) / 2.0) < 1 ? { m: 'mouth', s: 0.4 } : hide(0.2 * ss(-0.9, -1.7, p[1]))(p, n, q)) });
  S.sweep('tongue', { pts: [[0, -0.6, -2.2], [0, -1.8, -1.85], [0, -3.0, -2.0]].map((p) => place.p(p)), seg: 5, sides: 8, up: place.n([0, -0.2, 1]), whole: true, ao: 0.1, width: (t) => 1.15 * Math.sqrt(1 - 0.9 * t ** 3), thick: 0.28, paint: ({ side: x, top }) => ({ m: 'mouth', s: 0.76 + 0.2 * top - 0.2 * ss(0.25, 0, Math.abs(x)) }), skin: one('jaw') });
  // the tusks stand up out of the lower lip at its corners and hug the muzzle; behind the lips a row that shows when it roars
  for (const s of SIDES) { const o = sideOf(s); S.sweep(`tusk ${s}`, { pts: [[1.72, -3.1, -2.05], [1.85, -3.62, -1.5], [2.0, -3.6, -0.75], [1.98, -3.4, -0.1]].map(([x, y, z]) => place.p([o * x, y, z])), seg: 7, sides: 7, up: place.n([0, -1, 0]), caps: false, whole: true, ao: 0.1, width: (t) => 0.4 * (1 - t ** 1.9) + 0.02, paint: ({ t, side: x }) => ({ m: 'hair', s: 0.78 + 0.18 * t - 0.08 * Math.abs(x) }), skin: one('jaw') }); }
  const up = field([-2.8, -5, -3.2], [2.8, -1.2, -0.8], 0.1); for (const [x, y, L, r] of [[0.34, -3.5, 0.4, 0.26], [0.95, -3.4, 0.45, 0.26], [1.6, -2.95, 0.95, 0.33], [2.08, -2.1, 0.4, 0.24]]) { const z = lip(x, y); up.add(M(cone([x, y + 0.12, z + 0.15], [x, y + 0.06, z - L], r, r > 0.3 ? 0.05 : 0.14))); }
  S.surface('teeth up', up, { ...at, tris: 320, ao: 0.1, paint: () => ({ m: 'hair', s: 0.96 }) });
  const lo = field([-2.6, -5, -2.9], [2.6, -1.2, -0.8], 0.1); for (const [x, y, L, r] of [[0.32, -3.2, 0.3, 0.24], [0.9, -3.1, 0.3, 0.24], [1.85, -2.2, 0.3, 0.24]]) { const z = lip(x, y) - 0.25; lo.add(M(cone([x, y, z - 0.1], [x, y, z + L], r, 0.13))); }
  S.surface('teeth low', lo, { place, whole: true, skin: one('jaw'), tris: 200, ao: 0.1, paint: () => ({ m: 'hair', s: 0.94 }) });
  for (const s of SIDES) {
    const o = sideOf(s); const pl = o > 0 ? place : placeR; const e = field([0.2, -4.2, -0.2], [2.8, -1.4, 1.9], 0.06); e.add(ell([0.86, 0.5, 0.36], EYE, B)); e.and(lidPlane(B), 0.03);
    S.surface(`eye ${s}`, e, { place: pl, skin: one(`eye${s}`), tris: 180, ao: 0, error: 0.02, paint: (p) => { const d = sub(p, EYE); return { m: 'eye', s: 0.58 - 0.18 * ss(-0.1, -0.75, dot(B[0], d)) + 0.06 * ss(0.05, -0.2, dot(B[2], d)), glow: 0.26 }; } });
    S.sweep(`ear ${s}`, { pts: [[2.2, 0.1, 0.1], [3.5, 0.1, 0.8], [4.4, 0.2, 1.9], [4.9, 0.5, 3.4]].map(([x, y, z]) => place.p([o * x, y, z])), seg: 8, sides: 8, up: place.n([-o * 0.1, -1, 0.25]), round: 0.7, whole: true, ao: 0.4, width: (t) => spline1([0.8, 1.35, 0.95, 0.04], t), thick: (t, sa) => (sa > 0 ? 0.4 : 0.8) * (1 - 0.8 * t), paint: ({ t, top, side: x }) => ({ m: 'skin', s: top > 0.3 && Math.abs(x) < 0.66 && t > 0.12 && t < 0.86 ? 0.24 : 0.68 }), skin: one('head') });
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
const BOLT = [[1.0, 2.0], [2.75, 2.1], [3.25, 4.9], [4.05, 5.0], [3.95, 6.9], [4.5, 7.0], [5.1, 10.9], [3.5, 8.3], [3.05, 8.1], [3.0, 6.3], [2.25, 6.1], [1.6, 4.0]];
function horns(S) {
  const f = field([0.2, -1.5, 1.4], [6.2, 1.5, 11.4], 0.12); f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const d = poly(BOLT, x, z); return Math.max(d, (Math.max(d, -0.95) + Math.abs(y) * 1.15) * 0.65, Math.abs(y) - 0.78 + 0.05 * (z - 2)); } });
  for (const s of SIDES) {
    const o = sideOf(s); const lean = (v) => [o * v[0], v[1] - 0.9 + 0.12 * (v[2] - 2), v[2]];
    S.surface(`horn ${s}`, f, { place: { p: (v) => place.p(lean(v)), n: (v) => place.n([o * v[0], v[1], v[2]]), mirrored: o < 0 }, tris: 420, crease: 0.4, ao: 0.2, error: 0.02, whole: true, skin: one('head'), paint: (p, n, { ridge }) => ({ m: 'gold', s: 0.56 + 0.6 * (ridge - 0.2) - 0.16 * n[0] + 0.03 * (p[2] - 4), glow: 0.08 }) });
  }
}

/**
 * The mane: a hidden mass, and over it long narrow strands of very different lengths. Their roots are scattered, not laid in rows; each runs
 * with the wind (back, down, a little to its left) in an S of its own, so neighbours cross and no two tips end level.
 */
function hair(S, R, jit, t) {
  const f = field([-8, -8.6, 14], [8.6, 7, 33.4], 0.32); const C = [0.2, -1.6, 26.6];
  f.add(ell([4.2, 4.0, 4.0], [0, -2.8, 27.2])); f.add(ell([4.9, 3.0, 4.2], [0.3, 0.4, 26.2]), 2); f.add(ell([3.4, 2.0, 3.8], [0.6, 3.2, 23.0]), 2); f.sub(ell([3.4, 4.4, 4.4], [0, -10.6, 24.4]), 0.4);
  S.surface('hair mass', f, { tris: 520, error: 0.2, ao: 0.6, paint: (p) => ({ m: 'hair', s: 0.5 + 0.08 * Math.sin(p[0] * 2.3 + p[2]) }), skin: (p) => { const h = ss(20, 24, p[2]); return [['head', h], ['chest', 1 - h]]; } });
  const out = (d) => { let p = C; const u = unit(d); for (let k = 0; k < 60 && f.at(...p) < 0; k++) p = add(p, mul(u, 0.25)); return p; };
  /** Keeps a strand out of the shoulders and in front of the drums that hang behind them. */
  const clear = (p, k) => { let q = p; for (let i = 0; i < 6; i++) { const d = t.at(...q); if (d < k && q[2] < 28) q = add(q, mul(t.grad(...q, 0.8), k - d)); } return [q[0], q[1] > 7 ? 7 + (q[1] - 7) * 0.25 : q[1], q[2]]; };
  /** One strand off `root`, which leaves the skin along `g`: `flow` where it runs, `L` how far, `lift` how much it stands off at the end, `bend` the depth of its S, `fall` what weighs its tip down. */
  const strand = (name, root, g, flow, { L, W = 0.8, lift = 0.12, bend = 0.1, fall = 0, n = 2, skin, tone = 0, base = 0.42, hug = true }) => {
    const d = across(flow, g); const b = cross(d, g); const ph = R() * 6.28; const sw = bend * (R() < 0.5 ? -1 : 1);
    const at = (u) => { let p = add(add(root, mul(d, L * u)), mul(b, L * sw * (Math.sin(ph + u * 5.2) - Math.sin(ph)) * 0.6)); if (hug) { const q = snap(f, snap(f, p)); p = lerp3(p, q, 0.8 * (1 - u) ** 0.7); } return clear(add(add(p, mul(g, 0.35 * ss(0, 0.2, u) + L * lift * u * u)), [0, 0, -fall * L * u * u]), 0.55 + 0.35 * u); };
    lockOf(S, name, { pts: [add(root, mul(g, -0.3)), at(0.2), at(0.42), at(0.64), at(0.84), at(1)], out: (u, p) => { const q = hug ? f.grad(...p, 1.4) : g; return unit(add(add(q, mul(g, 0.6)), mul(b, 0.25 * Math.sin(ph)))); }, W, m: 'hair', base, tipS: 0.94, flank: 0.24, soft: 0.8, thick: 0.5, spread: 1.15, full: 0.28, tone: tone + jit(0.1), ao: 0.45, seg: 6, skin }, R, n);
  };
  const to = (j, k0 = 0.75, base = 'head') => (p, { t: u }) => { const k = k0 * ss(0.12, 0.85, u); return [[base, 1 - k], [j, k]]; };
  const N = 75; let made = 0;
  for (let i = 0; i < N; i++) {
    const z = 1 - (2 * (i + 0.5)) / N; const a = i * 2.39996 + jit(0.3); const r = Math.sqrt(1 - z * z); const d = [r * Math.cos(a), r * Math.sin(a), z];   // scattered over the whole ball
    if (z < -0.72 || (d[1] < -0.35 && z < 0.55 && !(Math.abs(d[0]) > 0.6 && z > -0.3)) || d[1] < -0.66) continue;                                                                        // not over the face, not under the chin
    const root = out(d); const g = f.grad(...root, 1.0); const side = Math.max(-1, Math.min(1, d[0] * 1.3)); const back = ss(-0.2, 0.7, d[1]); const high = ss(-0.1, 0.8, z);
    const flow = [0.55 * side + 0.22 + jit(0.3), 0.95 * high + 0.25, 0.1 * high - 1.15 * (1 - high) - 0.35 * back + jit(0.22)]; const L = mix(4.6, 10.6, R() ** 0.8) * (1 - 0.22 * (1 - back)); const s = root[0] > 0 ? 'L' : 'R';
    strand(`mane ${made++}`, root, g, flow, { L, W: 0.62 + 0.3 * R() + 0.02 * L, lift: 0.05 + 0.16 * R() * (0.5 + high), bend: 0.09 + 0.08 * R(), fall: 0.12 * high + 0.16 * back, n: i % 3 ? 2 : 3, skin: Math.abs(d[0]) > 0.62 ? to(`mane${s}`) : back > 0.5 ? to('maneB', 0.4) : to('maneT', 0.6) });
  }
  // the messy crown between the horns: some up, some over, some falling forward on each other
  [[0, -7.6, 29.4, 0.1, 0.35, 1, 6.4], [0.9, -7.4, 29.2, 0.5, 0.5, 1, 5.0], [-0.9, -7.4, 29.3, -0.15, 0.2, 1, 5.6], [1.7, -6.8, 29.0, 0.15, 0.6, 1, 6.2], [-1.7, -6.8, 29.0, -0.6, 0.5, 1, 4.4], [0.4, -6.4, 30.2, -0.3, 0.7, 1, 6.8], [-0.6, -6.0, 30.2, 0.45, 0.8, 1, 7.4], [1.3, -5.6, 30.2, 0.7, 0.9, 0.9, 6.2], [-1.5, -5.4, 30.2, -0.7, 0.9, 0.9, 5.4], [0.1, -8.1, 28.8, 0.35, -0.2, 1, 3.6], [-0.5, -8.0, 28.8, -0.4, -0.15, 1, 3.2], [2.2, -5.8, 29.2, 0.9, 0.6, 0.7, 4.8], [-2.3, -5.8, 29.2, -1, 0.5, 0.6, 4.2]].forEach(([x, y, z, dx, dy, dz, L], i) => strand(`crown ${i}`, [x, y, z], unit([dx * 0.3, -0.8, 0.5]), [dx, dy, dz], { L, W: 0.85 + 0.12 * R(), lift: 0.02, bend: 0.15, fall: 0.06, hug: false, skin: to('maneT'), base: 0.42 }));
  // the beard: from the ear down the cheek to a ragged point under the chin; short at the sides, long in the middle, nothing level
  for (const s of SIDES) {
    const k = sideOf(s);
    [[3.7, -6.5, 26.4, 1.0, 0.3, -0.5, 2.9], [3.9, -6.2, 25.4, 0.9, 0.5, -0.9, 4.4], [3.7, -7.0, 24.9, 1.0, 0, -0.8, 2.6], [3.8, -6.4, 24.1, 0.75, 0.3, -1, 4.8], [3.5, -7.4, 23.6, 0.8, -0.1, -0.9, 3.0], [3.3, -7.0, 22.8, 0.5, 0.2, -1, 5.4], [3.0, -8.0, 22.4, 0.55, -0.2, -1, 3.6], [2.6, -7.8, 21.8, 0.2, 0.1, -1, 6.0], [2.3, -8.9, 21.6, 0.25, -0.25, -1, 4.2], [1.6, -9.6, 21.2, 0.1, -0.25, -1, 5.0], [1.7, -8.4, 21.2, -0.1, 0.05, -1, 7.2], [0.8, -10.0, 21.0, -0.12, -0.2, -1, 5.8]].forEach(([x, y, z, dx, dy, dz, L], i) =>
      strand(`beard ${s}${i}`, [k * x + jit(0.15), y, z + jit(0.25)], unit([k * 0.45 * (x / 3.8), -1, 0.1]), [k * dx + jit(0.12), dy, dz], { L: L * (1 + jit(0.14)), W: 0.62 + 0.05 * L, lift: 0.05 + 0.05 * R(), bend: 0.13, hug: false, n: i % 2 ? 3 : 2, base: 0.46, tone: 0.05, skin: i > 3 ? to('beard', 0.9, 'jaw') : to(`mane${s}`, 0.8) }));
  }
  [[0, -10.2, 20.9, 0.05, 6.6], [0.3, -9.2, 20.8, -0.06, 8.2]].forEach(([x, y, z, dx, L], i) => strand(`beard point ${i}`, [x, y, z], [0, -1, 0.1], [dx, -0.05, -1], { L, W: 1.0, lift: 0.04, bend: 0.12, hug: false, n: 3, base: 0.46, tone: 0.05, skin: to('beard', 0.9, 'jaw') }));
  // where the mane leaves the head for the shoulders: a few long ones rooted on the back, crossing the others
  [[-2.4, 25.8, 0.5, 7.4], [-0.8, 24.6, -0.35, 6.2], [1.2, 25.6, 0.3, 8.6], [2.8, 24.8, -0.3, 6.6], [3.8, 26.2, 0.6, 7.2], [0.2, 26.6, 0.15, 9.4]].forEach(([x, z, dx, L], i) => { const root = snap(t, [x, 5.4, z], 0.2); strand(`nape ${i}`, root, t.grad(...root, 1.0), [dx, 0.1, -1], { L, W: 0.95, lift: 0.04, bend: 0.13, hug: false, n: 3, skin: to('maneB', 0.8, 'chest') }); });
}

/** Two strands of straw twisted into a rope as thick as an arm. */
function belt(S) {
  const pts = Array.from({ length: 25 }, (_, k) => { const a = (k / 24) * Math.PI * 2.02 + Math.PI / 2; return [6.0 * Math.cos(a), 0.7 + 4.75 * Math.sin(a), 12.4 + 0.35 * Math.cos(a * 2)]; });
  S.sweep('belt', { pts, seg: 52, sides: 9, caps: false, up: [0, 0, 1], width: () => 1.12, ao: 0.6, bump: (t, a) => 0.2 * Math.abs(Math.sin(a + t * 40)) - 0.08, paint: ({ t, a }) => { const x = Math.abs(Math.sin(a + t * 40)); return { m: 'cream', s: 0.22 + 0.6 * x + 0.08 * Math.sin(a * 8 + t * 200) }; }, skin: () => [['body', 1]] });
  for (const s of SIDES) {
    const o = sideOf(s); const c = J.shide[s]; let x = 0; let z = -0.6; const zz = [];
    for (let i = 0; i < 4; i++) { const d = i % 2 ? -1 : 1; zz.push([[x, z], [x + o * d * 0.95, z - 1.7]]); x += o * d * 0.35; z -= 1.62; }
    zz.forEach(([a, b], i) => S.sweep(`shide ${s}.${i}`, { pts: [[c[0] + a[0], c[1] - 0.15 * i, c[2] + a[1]], [c[0] + b[0], c[1] - 0.15 * (i + 1), c[2] + b[1]]], seg: 2, sides: 4, up: [0, -1, 0.1], round: 0.2, width: () => 0.86, thick: 0.13, paint: ({ side: q }) => ({ m: 'hair', s: 0.94 - 0.2 * ss(0.5, 1, q * o * (i % 2 ? -1 : 1)) }), skin: () => [[`shide${s}`, 1]] }));
    S.sweep(`shide knot ${s}`, { pts: [add(c, [-0.8, 0.1, 0.5]), add(c, [0, -0.35, 0.1]), add(c, [0.8, 0.1, 0.5])], seg: 4, sides: 6, up: [0, 0, 1], width: () => 0.42, paint: () => ({ m: 'cream', s: 0.8 }), skin: () => [['body', 0.6], [`shide${s}`, 0.4]] });
  }
}

/** Tiger skin round the hips: a flared shell, torn at the hem, long in front and behind. */
function loincloth(S) {
  const front = (a) => Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) / Math.PI;   // 0 ahead, 1 behind
  const hem = (a) => spline1([4.6, 6.6, 8.6, 8.4, 8.0, 6.6, 5.4], front(a)) + 1.0 * Math.abs(((a * 3.1 + 0.3 * Math.sin(a * 5)) % 1 + 1) % 1 - 0.5) * 2 - 0.4;
  const lo = [-12, -8.6, 3.6]; const hi = [12, 9, 12.8]; const f = field(lo, hi, 0.26);
  f.add({ lo, hi, d: (x, y, z) => { const q = clamp((12.2 - z) / 7, 0, 1); const a = Math.atan2((y - 0.8) * 1.2, x); const wob = (0.1 + 0.5 * q) * Math.sin(a * 9 + 1 + z * 0.2); const rx = 5.9 + 4.6 * q ** 0.5 + wob; const ry = 4.7 + 2.5 * q ** 0.5 + wob; const r = Math.hypot(x / rx, (y - 0.8) / ry); const k = Math.hypot(x, y - 0.8) / Math.max(r, 1e-6); return Math.max(Math.abs(r - 1) * k * 0.86 - 0.3, (hem(a) - z) * 0.72, z - 12.2); } });
  S.surface('loincloth', f, {
    tris: 1900, crease: 1.0, ao: 0.6, colour: 1.5, error: 0.06,
    paint: (p) => { const a = Math.atan2((p[1] - 0.8) * 1.2, p[0]); const w = Math.sin(a * 9 + 1 + p[2] * 0.2); const st = Math.sin(p[2] * 2.6 + 1.5 * Math.sin(a * 4 + 0.7) + 0.7 * Math.sin(a * 11)); const g = 0.42 + 0.45 * Math.sin(a * 6.5 + p[2] * 0.6); return st > 0.98 - 0.75 * g ? { m: 'ink', s: 0.35 } : { m: 'tiger', s: 0.6 + 0.2 * w - 0.12 * ss(8, 5, p[2]) }; },
    skin: (p) => { const s = p[0] > 0 ? 'L' : 'R'; const fr = ss(-3.5, -5.0, p[1]) * ss(3.8, 2.0, Math.abs(p[0])) * ss(11.4, 8, p[2]); const w = 0.9 * ss(11.6, 8.8, p[2]) * ss(1.6, 4.8, Math.abs(p[0])) * mix(0.4, 1, ss(6, 1, p[1])); return [['body', Math.max(0, 1 - w - fr)], [`leg${s}`, w], ['flap', fr]]; },
  });
}

/** The eight taiko of the ring: gold skins in cream rims, the three commas of thunder in front, plain behind. */
function drums(S) {
  const r = 2.62; const D = 1.25;
  const ts = [0, 0.02, 0.05, 0.1, 0.13, 0.3, 0.5, 0.7, 0.87, 0.9, 0.95, 0.98, 1]; const rs = [0.001, 0.7, 0.83, 0.86, 0.98, 1.04, 1.06, 1.04, 0.98, 0.86, 0.83, 0.7, 0.001];
  DRUMS.forEach((c, i) => {
    const skin = one(`drum${i + 1}`);
    S.sweep(`drum ${i}`, { pts: [add(c, [0, -D, 0]), add(c, [0, D, 0])], seg: ts.length - 1, sides: 14, caps: false, up: [0, 0, 1], ease: (u) => ts[Math.round(u * (ts.length - 1))], width: (t) => { for (let k = 1; k < ts.length; k++) if (t <= ts[k] + 1e-6) return r * mix(rs[k - 1], rs[k], (t - ts[k - 1]) / (ts[k] - ts[k - 1])); return 0.003; }, ao: 0.3, whole: true, skin,
      paint: ({ t, n }) => (t < 0.09 || t > 0.91 ? { m: 'gold', s: 0.74 + 0.08 * n[2] } : t < 0.2 || t > 0.8 ? { m: 'cream', s: 0.84 + 0.12 * n[2] } : { m: 'wood', s: 0.52 + 0.26 * n[2] }) });
    for (let k = 0; k < 3; k++) {
      // a flat strip that lies on the skin and looks straight ahead, so no light catches its edge
      const P = [[0.4, -32], [0.4, 0], [0.45, 30], [0.57, 58], [0.7, 82], [0.76, 106]]; const N = 10; const v = []; const T = []; const head = 0.29 * r;
      const at = (t) => { const [m, g] = spline(P, t); const b = (90 + k * 120 + g) * DEG; return [m * r * Math.cos(b), m * r * Math.sin(b)]; };
      for (let q = 0; q <= N; q++) {
        const t = (q / N) ** 1.4; const p = at(t); const p1 = at(Math.min(1, t + 0.01)); const p0 = at(Math.max(0, t - 0.01)); const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); const w = t < 0.3 ? head * Math.sqrt(Math.max(0, 1 - ((0.3 - t) / 0.3) ** 2)) : head * (1 - (t - 0.3) / 0.7) ** 1.3;
        for (const j of [1, 0, -1]) { const x = p[0] - ((p1[1] - p0[1]) / l) * w * j; const z = p[1] + ((p1[0] - p0[0]) / l) * w * j; const g = [c[0] + x, c[1] - D * (1 - 0.07 * (Math.hypot(x, z) / (0.83 * r)) ** 2) - 0.08, c[2] + z]; v.push({ p: g, n: [0, -1, 0], m: 'ink', s: 0.25, ao: 0, skin: skin(g) }); }
        if (q < N) for (const j of [0, 1]) { const o = q * 3 + j; T.push(o, o + 1, o + 3, o + 1, o + 4, o + 3); }
      }
      if (dot(cross(sub(v[4].p, v[3].p), sub(v[6].p, v[3].p)), [0, -1, 0]) < 0) for (let q = 0; q < T.length; q += 3) [T[q + 1], T[q + 2]] = [T[q + 2], T[q + 1]];
      mesh(S, `comma ${i}${k}`, v, T, { ghost: true });
    }
  });
  const c = J.ring; const pts = Array.from({ length: 33 }, (_, k) => { const a = (k / 32) * Math.PI * 2.004; return [c[0] + 11.4 * Math.cos(a), c[1], c[2] + 11.4 * Math.sin(a)]; });
  S.sweep('ring rope', { pts, seg: 64, sides: 5, caps: false, up: [0, -1, 0], width: () => 0.46, ao: 0.3, bump: (t, a) => 0.16 * Math.sin(a * 2 + t * 160), paint: ({ t, a }) => ({ m: 'cream', s: 0.66 + 0.26 * Math.sin(a * 2 + t * 160) }), skin: one('ring') });
}

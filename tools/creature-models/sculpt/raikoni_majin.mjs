// Raikoni Majin (Electric / Fighting, the cracked form): sculpted (src/sculpt.mjs), a sculpt of its own; the base stays a scad.
//
// From the sprite: a hulking oni, all shoulders and forearms on short squat legs, its bruised purple-black hide split by glowing crimson
// cracks; a gorilla-broad face thrust forward out of a wild cream mane and beard, roaring: red gullet, tongue, fangs above and tusks
// below, red eyes with a yellow heart, a broken-ring sigil on the brow, two horns kinked like lightning with a seam that burns from red to
// gold; behind it a rope ring of eight taiko drums, crimson barrels, gold faces cracked by a red star; a thick twisted rope belt
// with two white zigzag paper streamers (shide) over a ragged tiger-skin loincloth.
// The stance is the game's: facing -Y in a wide squat, both fists clenched low at its sides.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { snap } from './raidori_tenjin.mjs';
import { SIDES, flameClump, sideOf, skinBy } from './sunjaw.mjs';

const RAMPS = {
  skin: [[0, '#120a1a'], [0.2, '#2a1c3a'], [0.42, '#47335c'], [0.64, '#644c7e'], [0.84, '#866ca2'], [1, '#ae96c6']],
  hair: [[0, '#5e402c'], [0.22, '#a08060'], [0.45, '#d8bc90'], [0.68, '#f8deb4'], [0.86, '#fff0d0'], [1, '#fffaea']],
  crim: [[0, '#3a0410'], [0.3, '#960c26'], [0.55, '#e01a3c'], [0.8, '#ff4650'], [1, '#ff9a78']],
  gold: [[0, '#8a4408'], [0.4, '#e08e14'], [0.7, '#fdc834'], [1, '#fff0a0']],
  tiger: [[0, '#4e2208'], [0.3, '#a85210'], [0.55, '#e88c1c'], [0.8, '#ffb838'], [1, '#ffde86']],
  rope: [[0, '#40291a'], [0.3, '#7e6048'], [0.55, '#b4946c'], [0.8, '#e6cea0'], [1, '#fbeecc']],
  drum: [[0, '#22080e'], [0.35, '#601624'], [0.65, '#a82a3a'], [1, '#e0584c']],
  ink: [[0, '#08060e'], [1, '#28203c']],
  mouth: [[0, '#1c040a'], [0.5, '#7a1024'], [1, '#e8304a']],
  eye: [[0, '#d00c24'], [0.55, '#ff2c38'], [0.8, '#ffb02c'], [1, '#ffe878']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const STEP = { L: -0.5, R: 0.7 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 1.0, 11.6], chest: [0, 1.0, 15.6], head: [0, -2.6, 22.2],
  hip: legAt([3.9, 0.9, 10.2], 0), knee: legAt([7.6, -2.6, 6.9], 0.6), ankle: legAt([7.4, 0.6, 2.9], 1),
  shoulder: lr([9.0, 0.6, 22.0]), elbow: lr([13.2, 1.6, 17.0]), wrist: lr([13.8, -3.6, 13.6]),
  ring: [0, 7.4, 26.0], maneT: [0, -5.6, 28.4], maneB: [0, 0.6, 26.0], maneS: lr([4.6, -5.0, 23.6]), beard: [0, -7.6, 18.6],
  shide: lr([2.7, -5.9, 12.2]), flap: [0, -5.0, 11.4],
};
export const HEAD = { at: [0, -5.9, 24.0], pitch: 8, k: 1.34 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
J.jaw = headPlace.p([0, -0.2, -1.2]);
const EYE = [1.42, -2.75, 0.95];
J.eye = { L: headPlace.p(EYE), R: headPlace.p([-EYE[0], EYE[1], EYE[2]]) };
export const DRUMS = Array.from({ length: 8 }, (_, i) => { const a = (90 - i * 45) * DEG; return [J.ring[0] + 11.4 * Math.cos(a), J.ring[1], J.ring[2] + 11.4 * Math.sin(a)]; });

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
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS);
  const R = rng(777);
  const jit = (a) => (R() * 2 - 1) * a;
  const t = torso(S); const l = legs(S);
  cracks(S, t, l); feet(S); fists(S); head(S); horns(S); hair(S, R, jit, t); belt(S); loincloth(S); drums(S);
  return S.finish({ aoGain: 0.75, lift: 0.15, cull: 0.004 });
}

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
    paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.58 - 1.05 * cav + 0.36 * (ridge - 0.2) + 0.16 * n[2] + 0.06 * ss(0, -0.9, n[1]) }),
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
  S.surface('legs', f, { tris: 1900, crease: 1.2, ao: 0.5, skin: only(/^(body|leg|shin|foot)/), paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.56 - 1.0 * cav + 0.36 * (ridge - 0.2) + 0.14 * n[2] + 0.08 * ss(0, -0.9, n[1]) }) });
  return f;
}

/** Light in a split: a jagged line through `pts`, pressed onto the field's skin, thinning to its end; `m` its ramp. */
export function crackLine(S, name, f, pts, w, skin, place = null, glow = 0.35, m = 'crim') {
  const P = pts.map((p) => snap(f, p, 0.02)); const n = P.length - 1; const fine = Array.from({ length: n * 2 + 1 }, (_, k) => snap(f, k % 2 ? lerp3(P[(k - 1) / 2], P[(k + 1) / 2], 0.5) : P[k / 2], 0.04));
  const Q = place ? fine.map((p) => place.p(p)) : fine;
  S.sweep(name, { pts: Q, seg: n * 2, sides: 4, up: (t) => { const g = f.grad(...spline(fine, t)); return place ? place.n(g) : g; }, ao: 0, occludes: false, caps: false, width: (t) => w * (1 - 0.8 * t ** 1.5) + 0.02, thick: 0.13, paint: ({ top }) => ({ m, s: 0.6 + 0.14 * top, glow }), skin });
}
function cracks(S, t, l) {
  const tw = only(/^(body|chest|arm|fore)/); const lw = only(/^(body|leg|shin)/);
  // front and back in (x, z), read off the sprite; the two sides are not the same
  const front = [
    [[2.2, 21.8], [3.6, 20.6], [3.9, 18.9], [5.0, 17.4], [5.0, 15.6]], [[3.6, 20.6], [5.4, 21.4], [6.4, 22.8]], [[3.9, 18.9], [2.6, 18.2]],
    [[-3.2, 21.0], [-4.6, 19.6], [-4.4, 18.0], [-5.4, 16.6]], [[-4.6, 19.6], [-6.2, 19.4]], [[10.2, 25.6], [9.6, 23.8], [10.8, 22.2], [10.4, 20.6]], [[9.6, 23.8], [7.8, 23.2]], [[10.8, 22.2], [12.4, 21.6]],
    [[-9.8, 25.2], [-10.6, 23.4], [-9.4, 21.8], [-11.0, 20.4]], [[-10.6, 23.4], [-12.4, 22.8]], [[2.6, 13.2], [4.0, 14.2], [4.4, 15.4]],
  ];
  front.forEach((L, i) => crackLine(S, `crack f${i}`, t, L.map(([x, z]) => [x, Math.abs(x) > 7 ? -3.6 : -5.2, z]), i % 3 === 2 ? 0.2 : 0.3, tw));
  const back = [[[-2.0, 25.2], [-3.6, 23.4], [-3.0, 21.4], [-4.8, 19.6], [-4.4, 17.6]], [[-3.0, 21.4], [-0.8, 20.8]], [[3.0, 25.0], [4.6, 23.2], [3.8, 21.0], [5.4, 19.0]], [[4.6, 23.2], [7.0, 23.0], [8.4, 24.4]], [[1.0, 18.6], [2.2, 16.6], [1.4, 14.8]], [[-9.0, 25.0], [-10.4, 23.0], [-9.6, 21.2]]];
  back.forEach((L, i) => crackLine(S, `crack b${i}`, t, L.map(([x, z]) => [x, 5.4, z]), 0.28, tw));
  for (const s of SIDES) {
    const o = sideOf(s); const e = J.elbow[s]; const w = J.wrist[s]; const q = (t0, x, z) => add(lerp3(e, w, t0), [o * x, -0.4, z]);
    crackLine(S, `crack fore ${s}`, t, [q(0.0, 2.4, 1.4), q(0.25, 2.6, 0.4), q(0.42, 2.2, 1.6), q(0.7, 2.4, 0.6), q(0.9, 2.0, 1.4)], 0.26, tw); crackLine(S, `crack fore b ${s}`, t, [q(0.42, 2.2, 1.6), q(0.55, 0.8, 2.6), q(0.7, 0.2, 2.4)], 0.18, tw);
    const k = J.knee[s]; crackLine(S, `crack leg ${s}`, l, [[k[0] - o * 1.4, k[1] - 2.4, 9.2], [k[0] - o * 0.2, k[1] - 2.8, 8.0], [k[0] - o * 0.8, k[1] - 2.8, 6.8], [k[0] + o * 0.6, k[1] - 2.4, 5.4], [k[0] + o * 0.2, k[1] - 1.2, 3.8]], 0.24, lw);
  }
}

function feet(S) {
  const f = field([-4.2, -7, -0.6], [4.2, 4, 4.4], 0.21);
  f.add(cone([0, 0.3, 3.2], [0, 0.2, 1.6], 1.95, 2.1)); f.add(ell([2.6, 3.1, 1.6], [0, -1.6, 1.4]), 0.9);
  for (const [i, o] of [-2.0, -0.75, 0.45, 1.6].entries()) f.add(ell([0.86 + (i === 0 ? 0.25 : 0), 1.35, 0.95], [o, -4.2 + Math.abs(o) * 0.2, 0.95]), 0.12);
  f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.25);
  for (const s of SIDES) {
    const a = J.ankle[s]; const o = sideOf(s); const t = o * 22 * DEG; const X = [o * Math.cos(t), o * Math.sin(t), 0]; const place = placeAt([a[0], a[1], 0], [X, [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], 1.14);
    S.surface(`foot ${s}`, f, { tris: 640, place, crease: 0.8, ao: 0.5, skin: (p) => { const w = ss(4.4, 2.4, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => (p[1] < -4.7 + Math.abs(p[0]) * 0.2 && n[2] > 0.15 ? { m: 'skin', s: 0.9 } : { m: 'skin', s: 0.5 - 0.9 * cav + 0.22 * n[2] }) });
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
    S.surface(`fist ${s}`, f, { tris: 1000, place: placeAt(w, [x, y, z], 1.72), crease: 0.6, ao: 0.5, error: 0.03, whole: true, skin: (p) => { const h = ss(-1.6, 0.8, dot(sub(p, w), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.6 - 1.0 * cav + 0.3 * (ridge - 0.2) + 0.16 * n[2] }) });
  }
}

/** The eyes' axes: the inner corner low. */
function tiltEye() { const x = unit([0.86, 0.36, 0.42]); const y = across([0.34, -0.92, 0], x); return [x, y, cross(x, y)]; }

function head(S) {
  const at = { place: headPlace, whole: true, skin: headW }; const M = both;
  const f = field([-4.8, -6.4, -3.0], [4.8, 4.4, 4.8], 0.13);
  f.add(ell([3.0, 3.0, 2.8], [0, 0.4, 1.0])); f.add(ell([2.45, 1.9, 1.25], [0, -2.5, -0.55]), 0.8);                        // skull, broad muzzle
  f.add(cone([0, -2.2, 1.2], [0, -4.0, 0.25], 0.85, 0.8), 0.5); f.add(M(ell([0.72, 0.62, 0.52], [0.85, -4.0, 0.02])), 0.35);   // a flat wide nose
  f.add(M(cone([0.5, -3.1, 1.55], [2.5, -1.9, 2.35], 0.55, 0.68)), 0.45); f.add(M(cone([2.5, -1.9, 2.35], [3.1, -0.3, 2.9], 0.68, 0.4)), 0.5);   // the brow
  f.add(M(ell([1.0, 1.6, 0.95], [2.35, -1.6, -0.1])), 0.6);
  f.sub(M(ell([1.0, 0.8, 0.42], [EYE[0], -3.0, EYE[2]], tiltEye())), 0.14); f.sub(M(ell([0.3, 0.42, 0.22], [0.78, -4.55, -0.1])), 0.1);
  f.sub(M(cone([0.28, -4.0, 1.5], [0.32, -2.6, 2.6], 0.09, 0.09)), 0.25); f.sub(M(cone([0.6, -3.95, 0.85], [1.7, -3.6, 0.3], 0.07, 0.05)), 0.2); f.sub(M(cone([1.1, -4.3, 0.35], [2.1, -3.3, -0.4], 0.07, 0.05)), 0.2);
  f.sub(ell([1.95, 2.2, 1.3], [0, -2.7, -2.35]), 0.2); f.sub(rbox([4.6, 5, 1.2], [0, -4, -3.0], 0.1), 0.15);
  S.surface('head', f, {
    ...at, tris: 2700, crease: 0.6, error: 0.025, colour: 1.1,
    paint: (p, n, { cav, ridge }) => {
      const T = tiltEye(); const q = [Math.abs(p[0]) - EYE[0], p[1] + 2.75, p[2] - EYE[2]]; const e = Math.hypot(dot(T[0], q) / 1.1, dot(T[1], q) / 1.5, dot(T[2], q) / 0.5);
      if (e < 1) return { m: 'ink', s: 0.3 }; if (n[2] < -0.35 && p[2] < -1.1 && Math.abs(p[0]) < 2.1) return { m: 'mouth', s: 0.3 };
      if (Math.hypot((Math.abs(p[0]) - 0.78) / 0.34, (p[1] + 4.6) / 0.6, (p[2] + 0.1) / 0.24) < 1) return { m: 'ink', s: 0.2 };
      return { m: 'skin', s: 0.66 - 1.0 * cav + 0.34 * (ridge - 0.2) + 0.12 * n[2] - 0.3 * ss(1.5, 1, e) };
    },
  });
  // the sigil on the brow: a broken ring, and the splits either side of it
  const X = (l) => l.map(([x, z]) => [x, -3.6, z]); const cr = (name, l, w) => crackLine(S, `sigil ${name}`, f, X(l), w, headW, headPlace, 0.4);
  cr('ring a', [[-0.05, 1.55], [-0.62, 1.95], [-0.72, 2.45], [-0.3, 2.8], [0.25, 2.82]], 0.15); cr('ring b', [[0.05, 1.55], [0.6, 1.95], [0.74, 2.4], [0.55, 2.7], [0.95, 3.1]], 0.15); cr('l', [[-1.55, 1.75], [-1.6, 2.3], [-1.3, 2.7]], 0.12); cr('r', [[1.55, 1.75], [1.5, 2.3], [1.85, 2.75]], 0.12);
  // the gullet behind it all, so the roar has a throat
  const g = field([-2.6, -2.6, -5.4], [2.6, 2.4, 0.4], 0.26); g.add(ell([2.15, 1.6, 2.5], [0, -0.2, -2.4])); S.surface('gullet', g, { ...at, tris: 200, ao: 0.6, paint: (p) => ({ m: 'mouth', s: 0.1 + 0.18 * ss(-0.8, -1.9, p[1]) }) });
  // the jaw, dropped wide: a slab of a chin, its rim rolled over the teeth
  const j = field([-3.8, -5.6, -7.0], [3.8, 2.4, -0.6], 0.15); const jp = ([x, y, z]) => [x, y * 0.95, z - 0.62 * (0.2 - y) - 0.1];   // the open jaw slopes down to the front
  j.add(cone(jp([0, 0, -2.2]), jp([0, -3.0, -2.35]), 1.6, 1.25)); j.add(M(cone(jp([2.35, 0.2, -1.5]), jp([1.5, -3.0, -1.95]), 0.85, 0.78)), 0.5); j.add(cone(jp([-1.4, -3.15, -2.0]), jp([1.4, -3.15, -2.0]), 0.75, 0.75), 0.4); j.add(ell([1.3, 0.8, 0.9], jp([0, -3.3, -2.75])), 0.5);
  j.sub(cone(jp([0, 0.2, -1.2]), jp([0, -2.4, -1.35]), 1.3, 1.05), 0.2);
  S.surface('jaw', j, { place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 640, crease: 0.6, paint: (p, n, { cav }) => { const q = p[2] + 0.62 * (0.2 - p[1] / 0.95) + 0.1; return n[2] > 0.15 && Math.abs(p[0]) < 1.5 && p[1] > -3.1 && q > -2.35 ? { m: 'mouth', s: 0.4 } : { m: 'skin', s: 0.56 - 0.8 * cav + 0.12 * n[2] }; } });
  S.sweep('tongue', { pts: [[0, 0.2, -1.9], [0, -1.0, -1.3], [0, -2.1, -1.35], [0, -3.0, -1.75]].map((p) => headPlace.p(jp(p))), seg: 7, sides: 8, up: [0, -0.3, 1], whole: true, ao: 0.2, width: (t) => 1.05 * Math.sqrt(1 - 0.94 * t ** 3), thick: 0.36, paint: ({ side: x, top }) => ({ m: 'mouth', s: 0.72 + 0.22 * top - 0.3 * ss(0.25, 0, Math.abs(x)) }), skin: () => [['jaw', 1]] });
  const up = field([-2.6, -4.8, -3.6], [2.6, -1.6, -0.6], 0.1); const lo = field([-2.6, -4.8, -5.4], [2.6, -1.6, -1.2], 0.1);
  for (const [x, y, L, r] of [[0.32, -4.0, 0.55, 0.27], [0.88, -3.9, 0.55, 0.26], [1.55, -3.55, 1.55, 0.42], [2.05, -2.7, 0.7, 0.28]]) up.add(M(cone([x, y, -1.3], [x * 1.02, y - 0.08, -1.45 - L], r, r > 0.4 ? 0.05 : 0.14)));
  for (const [x, y, L, r] of [[0.3, -3.5, 0.55, 0.27], [0.85, -3.45, 0.55, 0.27], [1.45, -3.2, 1.7, 0.42], [1.9, -2.3, 0.7, 0.28]]) { const b = jp([x, y, -1.45]); lo.add(M(cone(b, add(b, [0.05, -0.12, L + 0.1]), r, r > 0.35 ? 0.05 : 0.13))); }
  S.surface('teeth up', up, { ...at, tris: 420, ao: 0.25, paint: (p, n, { cav }) => ({ m: 'hair', s: 0.95 - 0.6 * cav }) }); S.surface('teeth low', lo, { place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 420, ao: 0.25, paint: (p, n, { cav }) => ({ m: 'hair', s: 0.95 - 0.6 * cav }) });
  for (const s of SIDES) {
    const o = sideOf(s); const e = field([0.2, -4.2, 0.0], [2.8, -1.4, 2.0], 0.07); e.add(ell([0.88, 0.5, 0.33], [EYE[0], EYE[1], EYE[2]], tiltEye()));
    S.surface(`eye ${s}`, e, { place: o > 0 ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 140, ao: 0, paint: (p) => ({ m: 'eye', s: 0.45 + 0.55 * ss(0.62, 0.2, Math.hypot((p[0] - 1.22) / 0.62, (p[2] - 0.86) / 0.36)), glow: 0.6 }) });
    // long pointed ears
    S.sweep(`ear ${s}`, { pts: [[2.6, 0.2, 0.7], [3.7, 0.3, 1.3], [4.8, 0.7, 2.0], [5.9, 1.2, 3.1]].map(([x, y, z]) => headPlace.p([o * x, y, z])), seg: 8, sides: 8, up: headPlace.n([0, -1, 0.25]), round: 0.7, width: (t) => spline1([0.7, 1.05, 0.75, 0.03], t), thick: (t) => 0.42 * (1 - 0.8 * t), paint: ({ top, side: x }) => ({ m: 'skin', s: top > 0.35 && Math.abs(x) < 0.65 ? 0.24 : 0.62 }), skin: headW });
  }
}

function horns(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const pts = [[1.9, -1.4, 2.7], [2.9, -1.6, 3.9], [3.8, -1.5, 5.0], [3.75, -1.3, 6.2], [3.7, -1.0, 7.2], [4.6, -0.5, 8.4], [5.6, 0.1, 9.8]].map(([x, y, z]) => headPlace.p([o * x, y, z])); const seam = unit([o * 0.25, -1, 0.1]);
    S.sweep(`horn ${s}`, {
      pts, seg: 20, sides: 10, up: headPlace.n(seam), width: (t) => 1.2 * (1 - t) ** 0.8 + 0.03, ao: 0.4, skin: headW, bump: (t, a) => 0.05 * Math.sin(t * 60),
      paint: ({ a, t }) => { const d = Math.abs(a - Math.PI / 2); return d < 0.4 && t > 0.06 && t < 0.86 ? (t > 0.4 ? { m: 'gold', s: 0.66, glow: 0.4 } : { m: 'crim', s: 0.66, glow: 0.4 }) : { m: 'skin', s: 0.42 + 0.22 * Math.sin(a) + 0.08 * Math.sin(t * 60) }; },
    });
  }
}

function hair(S, R, jit, t) {
  const f = field([-7.4, -8.4, 17.4], [7.4, 5.4, 32], 0.34); f.add(ell([4.5, 3.6, 4.6], [0, -3.4, 25.6])); f.add(ell([4.6, 2.6, 3.4], [0, 0.4, 24.4]), 2);
  S.surface('hair mass', f, { tris: 460, error: 0.2, paint: () => ({ m: 'hair', s: 0.42 }), skin: (p) => { const h = ss(21, 25, p[2]); return [['head', h], ['chest', 1 - h]]; } });
  const H = (j, base = 'head') => (p, { t }) => { const k = ss(0.08, 0.7, t); return [[base, 1 - k], [j, k]]; }; const o = { m: 'hair', streak: 0.42 };
  const tuft = (name, root, dir, end, out, L, W, skin, n = 2, x = {}) => flameClump(S, name, { root, dir: unit(dir), end: unit(end), out: across(unit(out), unit(dir)), hook: mul(unit(add(dir, [0, 0.2, 0.6])), 0.12 * L), L, W, seg: 7, base: 0.34, tone: jit(0.05), skin, ...o, ...x }, R, n);
  // the tuft between the horns, tall and swept back
  for (const [i, [x, y, z, L]] of [[0, -8.4, 27.4, 8.4], [1.1, -8.0, 27.2, 7.6], [-1.1, -8.0, 27.2, 7.6], [0.6, -6.6, 28.6, 8.0], [-0.7, -6.6, 28.6, 8.2], [1.9, -6.6, 27.8, 7.0], [-1.9, -6.6, 27.8, 7.0], [0, -4.8, 29.2, 7.6], [1.6, -4.6, 28.6, 7.2], [-1.6, -4.6, 28.6, 7.2], [0, -2.6, 29.6, 7.4], [1.7, -2.0, 28.8, 7.2], [-1.7, -2.0, 28.8, 7.2], [0, -0.6, 28.6, 7.0]].entries()) tuft(`top ${i}`, [x, y, z], [x * 0.16, 0.05 + (i > 9 ? 0.9 : i * 0.02), 1], [x * 0.2 + jit(0.12), i > 9 ? 1 : 0.85, i > 9 ? -0.25 : 0.75], [x * 0.3, -1, 0.35], L, 1.35, H('maneT'), 3);
  // behind the ears and down over the shoulders
  for (const s of SIDES) {
    const k = sideOf(s);
    for (const [i, [x, y, z, dx, dy, dz, L]] of [[3.6, -3.6, 27.6, 0.8, 0.5, 0.7, 7.0], [4.2, -2.8, 26.2, 1, 0.6, 0.25, 7.4], [4.4, -2.0, 24.6, 1, 0.6, -0.2, 7.0], [3.4, -1.6, 28.4, 0.5, 0.8, 0.7, 7.4], [4.0, -0.6, 25.6, 0.8, 1, -0.3, 7.0]].entries()) tuft(`side ${s}.${i}`, [k * x, y, z], [k * dx, dy, dz], [k * (dx * 0.8), dy + 0.3, dz * 0.4 - 0.1 * i], [k * 0.4, -0.4, 1], L, 1.5, H(`mane${s}`), 3);
    // the ruff round the face: down the cheeks, pointing out and down
    for (const [i, [x, y, z, dx, dz, L]] of [[4.0, -7.2, 24.4, 1, 0.1, 4.0], [4.0, -7.4, 23.0, 1, -0.35, 4.6], [3.9, -7.6, 21.6, 0.85, -0.7, 4.8], [3.5, -8.0, 19.6, 0.6, -0.95, 4.8], [2.7, -8.6, 17.9, 0.35, -1, 4.6]].entries()) tuft(`ruff ${s}.${i}`, [k * x, y, z], [k * dx, -0.3, dz], [k * dx * 0.7, 0.2, dz - 0.5], [k * 0.25, -1, 0.2], L * 1.1, 0.95, (p, { t }) => { const q = ss(0.1, 0.8, t); return i > 2 ? [['jaw', 1 - q], ['beard', q]] : [['head', 1 - q], [`mane${s}`, q]]; }, 3);
  }
  for (const [i, [x, y, z, L]] of [[0, -9.6, 16.6, 4.8], [1.2, -9.3, 16.8, 4.0], [-1.2, -9.3, 16.8, 4.0], [0.6, -8.4, 16.8, 5.0], [-0.6, -8.4, 16.8, 5.0]].entries()) tuft(`beard ${i}`, [x, y, z], [x * 0.14, -0.45, -1], [-x * 0.12, 0.05, -1], [x * 0.15, -1, 0], L, 1.15, H('beard', 'jaw'), 2, { hook: [0, -0.4, 0.2] });
  // down the back, between the shoulder blades
  for (const [r, [z, n, half, L]] of [[29.4, 5, 3.0, 9.0], [27.2, 6, 4.4, 7.4], [24.2, 4, 3.2, 6.0]].entries()) for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; tuft(`back ${r}.${i}`, r === 0 ? [u * half, 1.6 - 0.3 * Math.abs(u), z] : snap(t, [u * half, 6.0, z], 0.1), [u * 0.45, 0.75 - r * 0.12, -0.8], [u * 0.3 + jit(0.15), 0.3, -1], [u * 0.2, 1, 0.2], L, 1.55, r === 0 ? H('maneB') : H('maneB', 'chest'), 3, { hook: [u * 0.8, 0.7, 0] }); }
}

/** Two strands of straw twisted into a rope as thick as an arm. */
function belt(S) {
  const pts = Array.from({ length: 25 }, (_, k) => { const a = (k / 24) * Math.PI * 2.02 + Math.PI / 2; return [6.0 * Math.cos(a), 0.7 + 4.75 * Math.sin(a), 12.4 + 0.35 * Math.cos(a * 2)]; });
  S.sweep('belt', { pts, seg: 52, sides: 9, caps: false, up: [0, 0, 1], width: () => 1.12, ao: 0.6, bump: (t, a) => 0.2 * Math.abs(Math.sin(a + t * 40)) - 0.08, paint: ({ t, a }) => { const x = Math.abs(Math.sin(a + t * 40)); return { m: 'rope', s: 0.22 + 0.6 * x + 0.08 * Math.sin(a * 8 + t * 200) }; }, skin: () => [['body', 1]] });
  for (const s of SIDES) {
    const o = sideOf(s); const c = J.shide[s]; let x = 0; let z = -0.6; const zz = [];
    for (let i = 0; i < 4; i++) { const d = i % 2 ? -1 : 1; zz.push([[x, z], [x + o * d * 0.95, z - 1.7]]); x += o * d * 0.35; z -= 1.62; }
    zz.forEach(([a, b], i) => S.sweep(`shide ${s}.${i}`, { pts: [[c[0] + a[0], c[1] - 0.15 * i, c[2] + a[1]], [c[0] + b[0], c[1] - 0.15 * (i + 1), c[2] + b[1]]], seg: 2, sides: 4, up: [0, -1, 0.1], round: 0.2, width: () => 0.86, thick: 0.13, paint: ({ side: q }) => ({ m: 'hair', s: 0.94 - 0.2 * ss(0.5, 1, q * o * (i % 2 ? -1 : 1)) }), skin: () => [[`shide${s}`, 1]] }));
    S.sweep(`shide knot ${s}`, { pts: [add(c, [-0.8, 0.1, 0.5]), add(c, [0, -0.35, 0.1]), add(c, [0.8, 0.1, 0.5])], seg: 4, sides: 6, up: [0, 0, 1], width: () => 0.42, paint: () => ({ m: 'rope', s: 0.8 }), skin: () => [['body', 0.6], [`shide${s}`, 0.4]] });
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

function drums(S) {
  // a barrel turned on a lathe, faces and all: gold skins inside a cream rim
  const ts = [0, 0.012, 0.02, 0.05, 0.14, 0.32, 0.5, 0.68, 0.86, 0.95, 0.98, 0.988, 1]; const rs = [0.03, 2.05, 2.12, 2.5, 2.52, 2.68, 2.72, 2.68, 2.52, 2.5, 2.12, 2.05, 0.03];
  const rad = (t) => { for (let i = 1; i < ts.length; i++) if (t <= ts[i]) return mix(rs[i - 1], rs[i], (t - ts[i - 1]) / (ts[i] - ts[i - 1])); return rs.at(-1); };
  DRUMS.forEach((at, i) => {
    const skin = () => [[`drum${i + 1}`, 1]]; const D = 1.2;
    S.sweep(`drum ${i}`, {
      pts: [add(at, [0, -D, 0]), add(at, [0, D, 0])], seg: ts.length - 1, sides: 14, caps: false, up: [0, 0, 1], ease: (u) => ts[Math.round(u * (ts.length - 1))], width: rad, ao: 0.3, skin,
      paint: ({ t, n }) => (t < 0.016 || t > 0.984 ? { m: 'gold', s: 0.72 } : t < 0.06 || t > 0.94 ? { m: 'rope', s: 0.95 } : { m: 'drum', s: 0.42 + 0.22 * n[2] + (Math.abs(t - 0.5) > 0.3 ? 0.22 : 0) }),
    });
    // the cracked star on both skins: jagged rays off a blot
    for (const y of [-1, 1]) for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + i * 1.3 + (y > 0 ? 0.6 : 0); const q = (r, da) => add(at, [r * Math.cos(a + da), y * (D + 0.05), r * Math.sin(a + da)]);
      S.sweep(`star ${i}.${y}.${k}`, { pts: [q(0.05, 0), q(0.75, 0.16), q(1.35, -0.14), q(2.02, 0.1)], seg: 3, sides: 3, caps: false, occludes: false, ao: 0, up: [0, y, 0], width: (t) => 0.52 * (1 - t) + 0.1, thick: 0.1, paint: () => ({ m: 'crim', s: 0.52, glow: 0.2 }), skin });
    }
  });
  const c = J.ring; const pts = Array.from({ length: 33 }, (_, k) => { const a = (k / 32) * Math.PI * 2.004; return [c[0] + 11.4 * Math.cos(a), c[1], c[2] + 11.4 * Math.sin(a)]; });
  S.sweep('ring rope', { pts, seg: 80, sides: 5, caps: false, up: [0, -1, 0], width: () => 0.46, ao: 0.3, bump: (t, a) => 0.16 * Math.sin(a * 2 + t * 160), paint: ({ t, a }) => ({ m: 'rope', s: 0.66 + 0.26 * Math.sin(a * 2 + t * 160) }), skin: () => [['ring', 1]] });
}

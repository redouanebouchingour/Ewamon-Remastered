// Raidori Tenjin (Electric / the heavenly form): sculpted (src/sculpt.mjs), a sculpt of its own; the base stays a scad.
//
// From the sprite: a sabre-toothed thunder beast turned porcelain and gold. A lean pale-grey body cracked with thin gold (kintsugi),
// cream on the chest, elbows and paws, gold claws; a square helmet of a face with a gold-framed jewel on the brow, white glowing eyes
// rimmed in gold, a broad gold moustache off the nose and two white sabres; two gold horn-locks and a lock over the crown that
// hooks up behind; a swept mane of flat S-curved locks of every length, gold with a cream edge, hooked and fine at the tips, out at the cheeks and
// down the chest; a crest of cream flames on the hips; a thin tail that arches over and ends in a four-pointed gold-rimmed star; a
// thin gold halo behind the head with a small ring hung in it, and sparkles.
// The stance is the game's: facing -Y on four planted feet; the tail swings out to its left so the star shows.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { chainW } from './lib/parts.mjs';
import { SIDES, flameClump, flameLock, sideOf, skinBy } from './sunjaw.mjs';

const RAMPS = {
  clay: [[0, '#54443e'], [0.22, '#8c7c74'], [0.45, '#bcafa6'], [0.68, '#e0d6cc'], [0.88, '#f8f0e4'], [1, '#fffcf4']],
  cream: [[0, '#7a5018'], [0.3, '#cc9c48'], [0.55, '#f4d488'], [0.8, '#ffecb8'], [1, '#fffbea']],
  gold: [[0, '#4a2004'], [0.2, '#8a4a06'], [0.38, '#d27c08'], [0.54, '#f79d0e'], [0.68, '#ffb41e'], [0.8, '#ffca4a'], [0.92, '#ffe8a6'], [1, '#fff6dc']],
  crack: [[0, '#8a5206'], [0.5, '#e69a10'], [1, '#ffd04a']],
  ink: [[0, '#120c0c'], [1, '#4a4044']],
  mouth: [[0, '#2a0e10'], [1, '#a8505a']],
  eye: [[0, '#e8b030'], [0.5, '#fff0b8'], [1, '#ffffff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

/** Four legs: { top, mid, end }: shoulder, elbow, wrist in front; hip, knee, hock behind. Each foot a little off square. */
const FEET = { FL: [1, -1.3], FR: [-1, 1.0], BL: [1, 1.1], BR: [-1, -0.9] };
export const LEG = Object.fromEntries(Object.entries(FEET).map(([n, [o, d]]) => {
  const q = n[0] === 'F' ? [[3.4, -5.6, 15.4], [4.0, -3.9, 9.8], [4.2, -5.3, 3.9]] : [[3.3, 7.8, 15.4], [4.1, 5.4, 10.0], [4.2, 9.3, 4.9]];
  const [hip, knee, ankle] = q.map(([x, y, z], i) => [o * x, y + d * [0, 0.55, 1][i], z]);
  return [n, { hip, knee, ankle }];
}));
export const J = { body: [0, 3.0, 17.0], chest: [0, -1.5, 18.4], head: [0, -8.6, 24.6], crest: [0, 8.0, 21.4], halo: [0, -5.0, 31.2], maneT: [0, -7.4, 30.6], maneC: [0, -9.6, 21.8], maneS: { L: [3.4, -8.4, 26.0], R: [-3.4, -8.4, 26.0] } };
export const HEAD = { at: [0, -11.6, 27.0], pitch: 6, k: 1.16 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
J.jaw = headPlace.p([0, -0.6, -1.7]);
const EYE = [1.95, -3.05, 0.55];
J.eye = { L: headPlace.p(EYE), R: headPlace.p([-EYE[0], EYE[1], EYE[2]]) };
J.ear = { L: headPlace.p([2.3, 0.2, 2.8]), R: headPlace.p([-2.3, 0.2, 2.8]) };

export const TAIL = [[0, 10.6, 18.4], [1.0, 13.6, 22.4], [4.2, 16.0, 25.8], [8.6, 16.4, 26.2], [11.4, 15.6, 23.0], [11.4, 14.8, 19.0], [13.0, 14.2, 16.8]];
export const TAIL_JOINTS = 5;
const tailAt = (u) => spline(TAIL, u);
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92));
export const STAR = [15.2, 13.8, 14.8];
export const SPARKS = [[[-13, -11, 24.5], 0.9], [[11.5, -4, 29.5], 1.15], [[13.4, -2, 26.6], 0.7], [[7.6, -6, 37.6], 0.8], [[-8.6, -13, 13.0], 0.95], [[20.4, 12, 22.4], 0.9]];

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([3.9, 5.6, 4.4], [0, 7.0, 17.2])], ['chest', ell([4.4, 5.4, 5.0], [0, -5.0, 18.8])],
  ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, n[0] === 'F' ? 2.4 : 2.9, 1.8)], [`shin${n}`, cone(l.knee, l.ankle, 1.7, 1.2)], [`foot${n}`, cone(l.ankle, [l.ankle[0], l.ankle[1] - 1.4, 1.2], 1.3, 1.5)]]),
];
const bodyBones = skinBy(BONES, 1.6);
/** The trunk bends between chest and hips; legs only take what is theirs. */
const trunkW = (p) => bodyBones(p);

export function build() {
  const S = sculpture(RAMPS);
  const R = rng(8017);
  const jit = (a) => (R() * 2 - 1) * a;
  const skin = trunk(S);
  cracks(S, skin); feet(S); head(S); mane(S, jit); crest(S, R); tail(S); halo(S); sparks(S);
  return S.finish({ aoGain: 0.75, lift: 0.14, cull: 0.003 });
}

function trunk(S) {
  const f = field([-7.4, -13.4, 1.6], [7.4, 13.6, 27.4], 0.25);
  f.add(ell([4.6, 5.1, 5.4], [0, -4.8, 18.2])); f.add(ell([3.3, 6.2, 3.6], [0, 2.0, 17.6]), 2.6); f.add(ell([3.8, 4.4, 4.2], [0, 7.8, 17.2]), 2.4);
  f.add(cone([0, -6.4, 20.4], [0, -9.8, 25.4], 3.5, 2.9), 1.6);
  f.add(ell([2.4, 2.2, 3.4], [0, -8.6, 17.6]), 1.2);                                                        // the breastbone
  f.add(cone([0, -3.5, 22.4], [0, 9.0, 20.6], 0.9, 0.8), 1.0);                                               // the spine
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.hip[0]);
    if (n[0] === 'F') {
      f.add(ell([1.7, 2.7, 4.1], add(l.hip, [o * 0.3, 0.2, 0.8]), [[1, 0, 0], unit([0, 1, 0.25]), unit([0, -0.25, 1])]), 0.6);
      f.add(cone(l.hip, l.knee, 2.45, 1.85), 0.8); f.add(cone(l.knee, l.ankle, 1.8, 1.4), 0.4); f.add(ell([1.45, 1.6, 2.4], add(lerp3(l.knee, l.ankle, 0.28), [o * 0.15, 0.3, 0])), 0.4);
    } else {
      f.add(ell([1.8, 3.3, 4.3], add(l.hip, [o * 0.4, -0.7, -1.2]), [[1, 0, 0], unit([0, 1, 0.4]), unit([0, -0.4, 1])]), 0.6);
      f.add(cone(add(l.hip, [0, -0.4, 0]), l.knee, 2.9, 1.85), 0.8); f.add(cone(l.knee, l.ankle, 1.75, 1.2), 0.4); f.add(ell([1.35, 1.6, 2.1], add(lerp3(l.knee, l.ankle, 0.3), [0, 0.6, 0.2])), 0.4);
      f.add(ell([0.9, 0.9, 0.9], add(l.ankle, [0, 0.5, 0.2])), 0.3);
    }
    f.add(cone(l.ankle, [l.ankle[0], l.ankle[1] - 1.0, 1.9], 1.35, 1.45), 0.5);
  }
  S.surface('trunk', f, {
    tris: 5400, crease: 1.1, ao: 0.42, whole: true, skin: trunkW,
    paint: (p, n, { cav, ridge }) => {
      const s = 0.76 - 0.95 * cav + 0.26 * (ridge - 0.2) + 0.12 * n[2] - 0.22 * ss(0, -0.9, n[2]);
      const chest = Math.hypot(p[0] / 2.5, (p[2] - 17.8) / 5.0) + (p[1] > -8.0 ? 1 : 0);
      if (chest < 1) return { m: 'cream', s: s + 0.08 };
      for (const [k, l] of Object.entries(LEG)) { const o = Math.sign(l.hip[0]); if (Math.hypot((p[1] - l.knee[1] - (k[0] === 'F' ? 1.3 : -1.2)) / 1.1, (p[2] - l.knee[2] - 0.5) / 1.75) < 1 && p[0] * o > l.knee[0] * o - 0.2) return { m: 'cream', s }; }
      return { m: 'clay', s };
    },
  });
  return f;
}

/** Pulls a point onto the field's surface (and `k` past it). */
export function snap(f, p, k = 0) { let q = p; for (let i = 0; i < 8; i++) { const d = f.at(...q); q = sub(q, mul(f.grad(...q), clamp(d, -1.2, 1.2))); } return add(q, mul(f.grad(...q), k)); }

/** Gold run into the cracks: each a jagged line of [y, z] on one flank (or both), pressed onto the skin. */
function cracks(S, f) {
  const L = [
    [6.5, 0.17, [[-3.4, 23.4], [-2.6, 20.8], [-3.4, 18.6], [-2.0, 16.8], [-2.6, 14.2], [-3.6, 11.4], [-2.6, 8.8], [-3.7, 6.4], [-3.0, 4.6]]],
    [6.5, 0.13, [[-2.0, 16.8], [0.2, 16.0], [1.4, 14.6]]], [6.5, 0.15, [[1.2, 21.2], [2.2, 19.4], [1.4, 17.6], [2.8, 15.8]]], [6.5, 0.11, [[2.2, 19.4], [4.2, 18.8]]],
    [6.5, 0.17, [[6.4, 20.8], [5.6, 18.6], [6.8, 16.6], [5.8, 14.0], [7.0, 12.0], [6.6, 9.6], [8.0, 7.6], [8.8, 5.6]]], [6.5, 0.12, [[6.8, 16.6], [9.0, 15.8], [10.4, 13.8]]], [6.5, 0.12, [[-3.4, 18.6], [-5.6, 17.4], [-6.2, 15.4]]],
  ];
  for (const l of [LEG.FL, LEG.FR]) for (const [i, pts] of [[[-0.9, 13.6], [0.4, 11.6], [-0.4, 9.6], [0.5, 7.6], [-0.2, 5.4]], [[0.4, 11.6], [1.4, 10.2]]].entries()) {
    const P = pts.map(([x, z]) => snap(f, [l.knee[0] + x * Math.sign(l.hip[0]), l.knee[1] - 2.6, z], 0.03));
    S.sweep(`crack front ${i} ${Math.sign(l.hip[0])}`, { pts: P, seg: (P.length - 1) * 2, sides: 4, up: (t) => f.grad(...spline(P, t)), ao: 0, occludes: false, caps: false, width: (t) => 0.24 * (1.1 - 0.5 * t), thick: 0.1, paint: ({ top }) => ({ m: 'crack', s: 0.55 + 0.2 * top, glow: 0.12 }), skin: trunkW });
  }
  for (const o of [1, -1]) L.forEach(([x, w, pts], i) => {
    const P = pts.map(([y, z]) => snap(f, [o * x * (z < 12 ? 0.92 : 0.85), y + (o < 0 ? 0.5 : 0), z], 0.02));
    const fine = Array.from({ length: (P.length - 1) * 2 + 1 }, (_, k) => snap(f, k % 2 ? lerp3(P[(k - 1) / 2], P[(k + 1) / 2], 0.5) : P[k / 2], 0.03));
    S.sweep(`crack ${i} ${o}`, { pts: fine, seg: fine.length - 1, sides: 4, up: (t) => f.grad(...spline(fine, t)), ao: 0, occludes: false, caps: false, width: (t) => 1.45 * w * (1.1 - 0.5 * t), thick: 0.12, paint: ({ top }) => ({ m: 'crack', s: 0.55 + 0.2 * top, glow: 0.12 }), skin: trunkW });
  });
}

function feet(S) {
  const f = field([-3.2, -5.4, -0.5], [3.2, 2.8, 4.4], 0.17);
  f.add(cone([0, 0.3, 3.4], [0, 0, 1.6], 1.2, 1.5)); f.add(ell([1.95, 2.3, 1.45], [0, -1.2, 1.35]), 0.8);
  const T = [-1.4, 0, 1.4]; for (const x of T) f.add(ell([0.86, 1.4, 1.1], [x, -2.7 + Math.abs(x) * 0.25, 1.1]), 0.1);
  f.sub(rbox([6, 8, 3], [0, 0, -3], 0.05), 0.2);
  const c = field([-2.6, -5.8, -0.3], [2.6, -2.6, 2.2], 0.12); for (const x of T) { const y = -3.65 + Math.abs(x) * 0.25; c.add(cone([x, y, 1.3], [x * 1.04, y - 0.8, 0.95], 0.42, 0.3), 0.1); c.add(cone([x * 1.04, y - 0.8, 0.95], [x * 1.05, y - 1.3, 0.12], 0.3, 0.06), 0.1); }
  for (const [n, l] of Object.entries(LEG)) {
    const a = l.ankle; const t = Math.sign(a[0]) * 7 * DEG; const y0 = a[1] - (n[0] === 'F' ? 0.5 : 1.0);
    const place = placeAt([a[0], y0, 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], n[0] === 'F' ? 1.14 : 1.06); const skin = (p) => { const w = ss(l.ankle[2] + 1.2, l.ankle[2] - 0.9, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; };
    S.surface(`paw ${n}`, f, { tris: 420, place, skin, crease: 0.6, ao: 0.5, paint: (p, m, { cav }) => (cav > 0.42 && p[1] < -1 ? { m: 'crack', s: 0.3 } : { m: 'cream', s: 0.9 - 0.7 * cav + 0.08 * m[2] }) });
    S.surface(`claws ${n}`, c, { tris: 130, place, skin, ao: 0.2, paint: () => ({ m: 'gold', s: 0.64 }) });
  }
}

/** The eyes' axes: the outer corner raised, turned round the cheek. */
function tiltEye() { const x = unit([0.86, 0.42, 0.3]); const y = across([0.42, -0.9, 0], x); return [x, y, cross(x, y)]; }

function head(S) {
  const at = { place: headPlace, whole: true, skin: () => [['head', 1]] }; const M = both;
  const f = field([-4.8, -6.8, -3.4], [4.8, 4.2, 4.6], 0.13);
  f.add(rbox([3.0, 2.7, 2.5], [0, 0.1, 0.7], 1.5)); f.add(rbox([1.75, 2.1, 1.35], [0, -3.0, -0.35], 0.8), 1.0);
  f.add(cone([0, -1.8, 2.1], [0, -4.8, 0.35], 1.25, 0.8), 0.8);
  f.add(M(cone([0.75, -3.35, 1.35], [3.1, -1.7, 2.05], 0.42, 0.55)), 0.45); f.add(M(ell([1.0, 1.7, 1.2], [2.6, -1.4, -0.6])), 0.7);
  f.sub(M(ell([1.15, 0.8, 0.5], [EYE[0], -3.35, EYE[2]], tiltEye())), 0.16);
  f.sub(rbox([4.4, 5, 1.6], [0, -4.6, -3.05], 0.15), 0.12); f.sub(M(cone([0.45, -5.3, 1.2], [0.4, -3.7, 2.4], 0.09, 0.09)), 0.25);
  f.add(ell([0.72, 0.42, 0.5], [0, -5.1, 0.15]), 0.2);
  S.surface('head', f, {
    ...at, tris: 2600, crease: 0.7, error: 0.025, colour: 1.1,
    paint: (p, n, { cav, ridge }) => {
      const T = tiltEye(); const q = [Math.abs(p[0]) - EYE[0], p[1] + 3.05, p[2] - EYE[2]]; const e = Math.hypot(dot(T[0], q) / 1.3, dot(T[1], q) / 1.6, dot(T[2], q) / 0.66);
      if (e < 0.86) return { m: 'ink', s: 0.2 }; if (e < 1.22) return { m: 'gold', s: 0.45 };
      if (p[2] < -1.3 && n[2] < -0.6 && p[1] < 0) return { m: 'mouth', s: 0.35 };
      if (p[1] < -5.0 && p[2] > -0.5 && p[2] < 0.7 && Math.abs(p[0]) < 0.85) return { m: 'ink', s: 0.6 + 0.4 * n[2] };
      return { m: 'clay', s: 0.84 - 1.0 * cav + 0.22 * (ridge - 0.2) + 0.06 * n[2] };
    },
  });
  const j = field([-3.4, -6, -4.6], [3.4, 2, -1.0], 0.15); j.add(rbox([1.5, 2.6, 0.85], [0, -2.2, -2.75], 0.6)); j.add(ell([1.15, 0.9, 1.0], [0, -4.3, -3.0]), 0.5); j.add(M(cone([2.0, 0, -2.0], [1.0, -4.0, -2.4], 0.8, 0.5)), 0.4); j.sub(rbox([0.95, 2.2, 0.5], [0, -2.6, -1.95], 0.3), 0.15);
  S.surface('jaw', j, { place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 460, crease: 0.6, paint: (p, n, { cav }) => (n[2] > 0.5 && Math.abs(p[0]) < 1.0 && p[1] > -4.6 ? { m: 'mouth', s: 0.7 } : { m: 'clay', s: 0.62 - 0.7 * cav }) });
  // the sabres, and a row of small teeth behind them
  for (const o of [1, -1]) S.sweep(`sabre ${o}`, { pts: [[1.35, -4.35, -1.0], [1.5, -4.75, -2.6], [1.5, -4.75, -4.2], [1.4, -4.4, -5.6]].map(([x, y, z]) => headPlace.p([o * x, y, z])), seg: 9, sides: 8, up: [0, -1, 0], whole: true, width: (t) => 0.62 * (1 - 0.85 * t ** 1.6), thick: (t) => 0.72 * (1 - 0.85 * t ** 1.6), ao: 0.3, paint: ({ t, side: x }) => ({ m: 'clay', s: 1 - 0.28 * Math.abs(x) - 0.3 * ss(0.12, 0, t) }), skin: () => [['head', 1]] });
  const t = field([-1.8, -5.6, -2.4], [1.8, -3, -0.9], 0.09); for (const [x, y] of [[0.4, -5.0], [0.85, -4.85]]) t.add(M(cone([x, y, -1.3], [x, y, -2.0], 0.24, 0.05))); S.surface('teeth', t, { ...at, tris: 100, ao: 0.2, paint: () => ({ m: 'clay', s: 1 }) });
  // white eyes, no pupil: calm
  for (const s of SIDES) { const o = sideOf(s); const e = field([0.4, -4.6, -0.6], [3.6, -1.6, 1.8], 0.08); e.add(ell([0.95, 0.5, 0.34], [EYE[0], EYE[1], EYE[2]], tiltEye())); S.surface(`eye ${s}`, e, { place: o > 0 ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 90, ao: 0, paint: () => ({ m: 'eye', s: 0.96, glow: 0.7 }) }); }
  // the jewel on the brow: a gold frame round a white stone, laid along the forehead
  const jz = unit([0, 0.62, 1.05]); const fr = field([-1.4, -1.6, -0.8], [1.4, 1.6, 0.9], 0.11);
  // its frame's own axes: x across, y up the brow, z out
  const out = unit(cross([1, 0, 0], jz)); const axes = [[1, 0, 0], headPlace.n(jz), headPlace.n(dot(out, [0, -1, 0]) > 0 ? out : mul(out, -1))]; const place = placeAt(headPlace.p([0, -3.42, 2.2]), axes, 1.16);
  fr.add(rbox([0.85, 1.05, 0.3], [0, 0, 0], 0.16)); fr.sub(rbox([0.55, 0.75, 0.4], [0, 0, 0.3], 0.1), 0.05); fr.add(rbox([0.48, 0.68, 0.24], [0, 0, 0.05], 0.2), 0.03);
  S.surface('jewel', fr, { place, tris: 260, skin: () => [['head', 1]], ao: 0.1, colour: 1.5, paint: (p) => (Math.abs(p[0]) < 0.5 && Math.abs(p[1]) < 0.7 ? { m: 'eye', s: 0.96, glow: 0.3 } : { m: 'gold', s: 0.5 }) });
  // the moustache: a broad gold blade off each side of the nose, over the lip, sweeping back past the cheek
  for (const o of [1, -1]) S.sweep(`moustache ${o}`, {
    pts: [[0.0, -5.25, -0.45], [1.5, -4.95, -0.75], [3.1, -3.4, -0.75], [4.4, -1.2, -0.1], [5.8, 0.6, 0.9]].map(([x, y, z]) => headPlace.p([o * x, y, z])), seg: 14, sides: 8, up: (u) => headPlace.n(unit([o * mix(0.15, 1, u), -1, 0.15])), whole: true, ao: 0.3,
    width: (u) => spline1([0.62, 0.95, 1.15, 0.9, 0.05], u), thick: (u) => spline1([0.45, 0.5, 0.5, 0.4, 0.05], u), paint: ({ side: x, top }) => ({ m: 'gold', s: 0.74 + 0.14 * top - 0.3 * Math.abs(x) ** 3 }), skin: () => [['head', 1]],
  });
  // porcelain ears between the horn-locks and the crown
  for (const o of [1, -1]) S.sweep(`ear ${o}`, { pts: [[2.4, -0.4, 2.4], [3.1, -0.2, 3.8], [3.3, 0.2, 5.2]].map(([x, y, z]) => headPlace.p([o * x, y, z])), seg: 6, sides: 8, up: [0, -1, 0.2], width: (u) => 1.25 * (1 - u) + 0.04, thick: (u) => 0.6 * (1 - u) + 0.04, paint: ({ top, side: x }) => ({ m: 'clay', s: top > 0.3 && Math.abs(x) < 0.7 ? 0.45 : 0.8 }), skin: () => [['head', 1]] });
}

/**
 * A tongue of the mane: a flat blade, broad near its root, drawn out to a hair at the tip, deep gold with a cream light running down
 * one edge (`hl` which). `split` sends a thinner strand off its flank that flicks the other way.
 */
function tongue(S, name, pts, w, up, skin, { seg = 16, tone = 0, hl = 0.2, split = 0 } = {}) {
  const wide = (t) => (0.3 + 0.7 * ss(0, 0.22, t)) * (1 - ss(0.16, 1.02, t) ** 1.25) + 0.008;
  const paint = ({ top, side: x, t }) => {
    const lean = Math.sign(hl); const band = ss(0.78, 0.1, Math.abs(x - 0.62 * lean)) * ss(0.02, 0.2, t); const edge = ss(0.2, 1, -x * lean);
    return { m: 'gold', s: top < -0.15 ? 0.44 + 0.2 * t + tone : 0.62 + 0.36 * band - 0.2 * edge * (1 - 0.6 * t) + 0.1 * t - 0.12 * ss(0.12, 0, t) + tone };
  };
  S.sweep(name, { pts, seg, sides: 8, up, round: 0.55, caps: false, ao: 0.3, width: (t) => 1.08 * w * wide(t), thick: (t) => 0.42 * w * wide(t) ** 0.85, ease: (u) => 1 - (1 - u) ** 1.12, paint, skin });
  if (!split) return;
  // the strand: rides on the blade, leaves it past a third of the way, and hooks back
  const k = Math.sign(split); const Q = [0.2, 0.38, 0.54, 0.68, 0.8].map((t, i) => { const c = spline(pts, t); const tan = unit(sub(spline(pts, t + 0.02), spline(pts, t - 0.02))); const b = cross(tan, across(up, tan)); return add(add(c, mul(b, k * Math.abs(split) * [0.25, 0.55, 1.1, 2.0, 2.5][i] * w)), mul(across(up, tan), [0.12, 0.3, 0.35, 0.3, 0.75][i] * w)); });
  S.sweep(`${name} strand`, { pts: Q, seg: 9, sides: 6, up, round: 0.5, caps: false, ao: 0.4, width: (t) => 0.5 * w * wide(t), thick: (t) => 0.26 * w * wide(t), paint, skin: (q, { t }) => skin(q, { t: 0.2 + 0.6 * t }) });
}

function mane(S, jit) {
  // the hair beneath, combed back in ridges, so no gap between the locks is ever bare
  const comb = (x, y, z) => Math.sin(Math.atan2(x, z - 25) * 13 + 0.5 * y + 1.3 * Math.sin(y * 0.55 + z * 0.3));
  const f = field([-7.4, -13, 17], [7.4, 5.4, 34.4], 0.3); f.add(ell([4.7, 3.2, 4.8], [0, -8.0, 27.2])); f.add(ell([5.0, 4.4, 5.2], [0, -4.6, 25.2]), 2.2); f.add(ell([3.8, 3.8, 3.2], [0, -0.6, 23.6]), 2.2); f.add(ell([3.2, 2.2, 3.6], [0, -9.0, 21.4]), 1.5);
  f.warp(f.lo, f.hi, (x, y, z) => 0.24 * comb(x, y, z));
  S.surface('mane mass', f, { tris: 1100, error: 0.1, crease: 0.7, ao: 0.4, paint: (p, n, { cav }) => ({ m: 'gold', s: 0.5 + 0.12 * comb(...p) - 0.35 * cav + 0.08 * n[2] }), skin: (p) => { const h = ss(21, 26, p[2]) * ss(-1, -7, p[1]); return [['head', h], ['chest', 1 - h]]; } });
  const H = (j) => (p, { t }) => { const k = ss(0.1, 0.75, t); return [['head', 1 - k], [j, k]]; }; const N = (j) => (p, { t }) => { const k = ss(0.1, 0.75, t); return [['chest', 0.5 * (1 - k)], ['head', 0.5 * (1 - k)], [j, k]]; };
  // [name, points on its left, width, lit side, who carries it, split, band, how far the right one reaches (1 = the same)]
  const L = [
    ['horn', [[2.2, -12.7, 29.4], [3.6, -11.8, 31.4], [3.7, -10.8, 33.8], [4.4, -9.8, 36.2], [6.2, -9.4, 37.4]], 1.15, [0.7, -0.9, 0.2], (s) => () => [[`ear${s}`, 1]], 0, 0.25, 1],
    ['crown', [[0.9, -12.3, 30.3], [1.7, -9.4, 32.5], [2.7, -5.6, 32.9], [4.0, -1.6, 31.6], [5.6, 2.2, 32.2], [6.0, 3.8, 35.0]], 1.3, [0.3, -0.1, 1], () => H('maneT'), -0.8, 0.2, 0.86],
    ['quiff', [[0.5, -12.6, 30.4], [0.8, -10.9, 32.8], [1.9, -8.8, 34.8], [2.1, -7.4, 37.2]], 0.95, [0.2, -0.7, 0.8], () => H('maneT'), 0, -0.2, 0.7],
    ['cheek high', [[3.0, -10.4, 27.0], [5.8, -8.8, 27.3], [8.8, -6.6, 29.6], [11.9, -4.6, 29.4], [12.7, -3.7, 26.6], [10.7, -3.5, 25.2]], 1.55, [0.1, -0.6, 1], (s) => H(`mane${s}`), 0.7, 0.25, 0.9],
    ['cheek mid', [[3.3, -10.6, 25.0], [6.2, -10.4, 22.9], [8.4, -9.4, 22.5], [10.0, -8.4, 24.2], [11.0, -7.8, 26.2]], 1.05, [0.2, -1, 0.5], (s) => H(`mane${s}`), 0, 0.3, 1.18],
    ['low', [[2.7, -10.8, 23.4], [4.8, -11.5, 20.2], [7.8, -11.0, 18.0], [11.4, -9.9, 18.0], [14.0, -9.0, 20.2], [13.4, -8.6, 22.0]], 1.45, [0.2, -0.9, 0.6], (s) => H(`mane${s}`), -0.75, -0.2, 0.82],
    ['chest', [[1.8, -11.0, 22.8], [3.5, -12.0, 19.4], [2.4, -12.2, 15.8], [3.5, -11.4, 12.6], [5.4, -11.0, 11.9]], 1.35, [0.3, -1, 0.1], () => H('maneC'), 0.6, 0.25, 0.8],
    ['shoulder', [[3.7, -7.8, 27.0], [6.6, -5.8, 25.2], [6.9, -4.4, 21.2], [5.8, -4.9, 17.4], [7.0, -5.0, 14.0], [9.0, -4.6, 13.4]], 1.7, [1, -0.3, 0.35], (s) => N(`mane${s}`), 0.7, 0.2, 0.9],
    ['flank', [[3.1, -7.2, 29.4], [5.9, -3.8, 29.8], [7.2, 0.2, 27.2], [6.3, 3.2, 23.8], [7.6, 5.4, 22.2], [9.6, 5.8, 23.6]], 1.7, [0.9, 0.2, 0.8], (s) => N(`mane${s}`), -0.7, -0.2, 0.84],
    ['nape', [[1.4, -7.8, 31.0], [2.8, -3.8, 31.4], [3.4, 0.6, 28.4], [2.0, 3.8, 24.4], [3.0, 6.6, 22.8], [4.6, 7.8, 24.4]], 1.75, [0.4, 0.4, 1], () => H('maneT'), 0.65, 0.2, 0.88],
    ['wisp', [[3.6, -8.6, 28.6], [6.0, -6.8, 30.6], [8.2, -4.6, 31.2], [9.6, -2.8, 33.4]], 0.85, [0.3, -0.5, 1], (s) => H(`mane${s}`), 0, 0.2, 0.75],
    ['under', [[3.6, -8.4, 24.0], [5.6, -8.0, 20.8], [5.2, -7.6, 17.6], [7.2, -7.2, 15.8], [8.4, -7.0, 17.0]], 1.1, [0.8, -0.8, 0.2], () => H('maneC'), 0, -0.2, 1.1],
  ];
  for (const s of SIDES) {
    const o = sideOf(s);
    for (const [name, pts, w, up, skin, split, hl, reach] of L) {
      const k = o > 0 ? 1 : reach; const root = pts[0]; const P = pts.map((q, i) => { const e = (i / (pts.length - 1)) * (o > 0 ? 0 : 1); const g = 1 + (k - 1) * (i / (pts.length - 1)); return [o * (root[0] + (q[0] - root[0]) * g), root[1] + (q[1] - root[1]) * g + 0.4 * e, root[2] + (q[2] - root[2]) * g - 0.5 * e * Math.sin(i * 2.1)]; });
      tongue(S, `${name} ${s}`, P, w * (o > 0 ? 1 : 0.94), unit([o * up[0], up[1], up[2]]), skin(s), { split: split * o, hl: hl * o });
    }
  }
  tongue(S, 'beard mid', [[0.2, -11.2, 22.6], [-0.7, -12.7, 18.8], [0.8, -12.6, 15.0], [-0.3, -11.8, 11.4], [-2.0, -11.6, 10.4]], 1.4, [0, -1, 0.1], H('maneC'), { split: -0.6 });
  tongue(S, 'nape mid', [[0, -7.0, 31.6], [-0.7, -2.8, 31.6], [0.6, 1.4, 28.2], [-0.6, 4.6, 24.2], [0.4, 7.4, 22.6], [0.1, 8.6, 24.2]], 1.75, [0, 0.4, 1], N('maneT'), { split: 0.7 });
  tongue(S, 'crown mid', [[0, -12.7, 30.2], [-0.5, -9.8, 33.0], [-1.0, -6.0, 33.8], [-0.4, -2.4, 32.4], [-1.4, 1.0, 33.0], [-1.8, 2.4, 35.4]], 1.3, [0, -0.1, 1], H('maneT'), { split: 0.8 });
  // short strands of uneven length breaking up the hair between the big locks, front and back
  const short = [[2.0, 1.2, 29.0, 0.5, 0.9, -0.5, 4.6], [0.6, 2.4, 27.0, 0.1, 1, -0.7, 5.4], [4.4, 0.4, 26.2, 0.8, 0.6, -0.8, 5.2], [1.8, 3.2, 24.2, 0.3, 0.9, -0.5, 3.8], [5.0, -2.8, 23.6, 0.8, 0.2, -1, 4.6], [3.6, 2.0, 22.6, 0.6, 0.7, -0.7, 3.6], [3.4, -10.4, 26.2, 1, 0, 0.35, 3.0], [2.4, -11.0, 21.6, 0.7, -0.3, -1, 4.2]];
  for (const o of [1, -1]) short.forEach(([x, y, z, dx, dy, dz, len], i) => { const q = snap(f, [o * x, y, z], -0.1); const g = f.grad(...q); const d = unit([o * dx, dy, dz]); flameLock(S, `mane short ${o}.${i}`, { root: q, dir: unit(add(d, mul(g, 0.45))), end: d, out: across(g, d), hook: add(mul(g, 0.16 * len), [o * 0.4, 0, 0.12 * len]), L: len * (1 + jit(0.25)), W: 0.95 + jit(0.15), m: 'gold', base: 0.4, tone: -0.12 + jit(0.06), streak: 0.26, seg: 6, skin: (p, { t }) => { const k = ss(0.1, 0.8, t); const w = z > 25 && y < -5 ? 'head' : 'chest'; return [[w, 1 - k], [y > 0 ? 'maneT' : o > 0 ? 'maneL' : 'maneR', k]]; } }); });
}

/** Cream flames standing off the hips, over the root of the tail. */
function crest(S, R) {
  for (const [i, [x, y, z, dx, dy, dz, L, W]] of [[0, 7.6, 20.6, 0, 0.25, 1, 7.0, 1.9], [1.6, 8.6, 20.2, 0.7, 0.5, 0.8, 5.8, 1.7], [-1.6, 8.6, 20.2, -0.7, 0.5, 0.8, 5.8, 1.7], [2.6, 9.8, 18.8, 1, 0.8, 0.2, 5.6, 1.7], [-2.6, 9.8, 18.8, -1, 0.8, 0.2, 5.6, 1.7], [0, 5.2, 21.0, 0, 0.4, 1, 4.6, 1.4]].entries()) {
    const d = unit([dx, dy, dz]); flameClump(S, `crest ${i}`, { root: [x, y, z], dir: d, end: unit(add(d, [0, 0.5, 0.1])), out: across([dx, -0.6, 0.6], d), hook: [0, 0.4, 0.5], L, W, seg: 7, m: 'cream', base: 0.4, streak: 0.3, depth: 0.8, skin: (p, { t }) => { const k = ss(0.05, 0.5, t); return [['body', 1 - k], ['crest', k]]; } }, R, 2);
  }
}

function tail(S) {
  const skin = (u) => chainW('tail', TAIL_JOINTS, 'body', u);
  S.sweep('tail', { pts: TAIL, seg: 30, sides: 9, up: [0, 0.4, 1], width: (t) => spline1([1.5, 1.05, 0.9, 0.85, 0.78, 0.7, 0.55], t), paint: ({ n, t }) => ({ m: 'clay', s: 0.72 + 0.18 * n[2] - 0.2 * ss(0.1, 0, t) }), skin: (p, { t }) => skin(t) });
  // the star: four long concave points, bevelled, gold round the edge
  const R = [5.2, 2.0]; const star = (x, y) => { const a = Math.atan2(y, x) + 0.22; const r = Math.hypot(x, y); const s = Math.abs(((((a / (Math.PI / 2)) % 1) + 1) % 1) * 2 - 1); return r - (R[1] + (R[0] - R[1]) * s ** 1.75); };
  const f = field([-6, -6, -1.4], [6, 6, 1.4], 0.2); f.add({ lo: [-6, -6, -1.4], hi: [6, 6, 1.4], d: (x, y, z) => { const e = star(x, y) * 0.62; return Math.max(e, Math.abs(z) - 0.22 - 0.62 * ss(0, -1.6, e)); } });
  const n = unit([0.35, -1, 0.12]); const up = across([0, 0, 1], n);
  S.surface('star', f, { tris: 700, place: placeAt(STAR, [cross(up, n), up, n], 0.96), ao: 0.15, colour: 1.6, error: 0.03, skin: () => skin(1), paint: (p, m, { ridge }) => { const e = star(p[0], p[1]); return e > -0.62 ? { m: 'gold', s: 0.42 + 0.14 * m[2] } : { m: 'cream', s: 0.9 + 0.3 * (ridge - 0.3), glow: 0.12 }; } });
}

function halo(S) {
  const w = () => [['halo', 1]]; const ring = (name, c, r, wd, seg, a0 = 0) => S.sweep(name, { pts: Array.from({ length: 25 }, (_, k) => { const a = a0 + (k / 24) * Math.PI * 2.004; return [c[0] + r * Math.cos(a), c[1], c[2] + r * Math.sin(a)]; }), seg, sides: 5, caps: false, occludes: false, ao: 0, up: [0, -1, 0], width: () => wd, paint: ({ side: x }) => ({ m: 'gold', s: 0.72 + 0.18 * x, glow: 0.45 }), skin: w });
  const [x, y, z] = [0, -4.6, 31.2]; ring('halo', [x, y, z], 8.9, 0.3, 48, Math.PI / 2); ring('halo ring', [x, y, z + 6.0], 1.35, 0.2, 16);
  for (const [i, [a, b]] of [[z + 7.5, z + 8.8], [z + 3.4, z + 4.5]].entries()) S.sweep(`halo line ${i}`, { pts: [[x, y, a], [x, y, b]], seg: 1, sides: 4, up: [0, -1, 0], occludes: false, ao: 0, width: () => 0.16, paint: () => ({ m: 'gold', s: 0.82, glow: 0.45 }), skin: w });
}

function sparks(S) {
  SPARKS.forEach(([at, r], i) => {
    for (const [k, d] of [[0, [0, 0, 1]], [1, [1, 0, 0]]]) S.sweep(`spark ${i}.${k}`, { pts: [add(at, mul(d, -r)), at, add(at, mul(d, r))], seg: 4, sides: 4, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: (t) => 0.02 + 0.24 * r * (1 - Math.abs(t * 2 - 1)) ** 1.4, paint: ({ t }) => ({ m: 'gold', s: 0.95 - 0.35 * Math.abs(t * 2 - 1), glow: 0.6 }), skin: () => [[`spark${(i % 2) + 1}`, 1]] });
  });
}

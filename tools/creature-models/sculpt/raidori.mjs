// Raidori (Electric): the sabre-toothed thunder beast. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a lean slate-blue big cat on four planted feet, olive-grey bolts of stripes on its shoulder and flank, white patches behind the
// elbows and hocks, white toes under a lilac wrist; a face half hidden by a mane that stands straight out all round it in jagged bolts, bright
// yellow in front, black at the tips and underneath and nearly all black from behind, with yellow streaks; a slate crown with lilac lights on
// the ears and brow, red eyes with a white corner; a broad forked yellow moustache across the muzzle, two white sabres and a row of grey teeth
// under it; a tuft of dark spikes over the hips; and a thin tail that arches over and ends in a four-pointed yellow star.
// The stance is the game's: facing -Y; the tail swings out to its left so the star shows. The body, pivots and stance are Raidori Tenjin's
// (sculpt/raidori_tenjin.mjs), so the form is the same beast gone to porcelain and gold.
import {
  DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, blade, chainW, decal, flameClump, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  slate: [[0, '#15151f'], [0.2, '#2a2a38'], [0.42, '#45455a'], [0.62, '#62627a'], [0.82, '#8484a0'], [1, '#aeaecc']],
  stripe: [[0, '#2c2c2c'], [0.5, '#6c6c62'], [1, '#98988a']],
  lilac: [[0, '#4e4c66'], [0.5, '#928eb4'], [1, '#ccc8e4']],
  bone: [[0, '#6c6c74'], [0.35, '#a8a8ac'], [0.65, '#dcdad6'], [1, '#fffdf6']],
  gold: [[0, '#3c2004'], [0.2, '#7c4606'], [0.4, '#cc7c08'], [0.58, '#f8a010'], [0.74, '#ffb826'], [0.88, '#ffcc48'], [1, '#ffe694']],
  soot: [[0, '#0a0a0e'], [0.5, '#201e24'], [1, '#46424a']],
  ink: [[0, '#08080a'], [1, '#34343c']],
  mouth: [[0, '#2a0e10'], [1, '#a8505a']],
  eye: [[0, '#8c0408'], [0.5, '#f01c14'], [1, '#ff7c58']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

/** Four legs: { top, mid, end }: shoulder, elbow, wrist in front; hip, knee, hock behind. Each foot a little off square. */
const FEET = { FL: [1, -1.3], FR: [-1, 1.0], BL: [1, 1.1], BR: [-1, -0.9] };
export const LEG = Object.fromEntries(Object.entries(FEET).map(([n, [o, d]]) => {
  const q = n[0] === 'F' ? [[3.4, -5.6, 15.4], [4.0, -3.9, 9.8], [4.2, -5.3, 3.9]] : [[3.3, 7.8, 15.4], [4.1, 5.4, 10.0], [4.2, 9.3, 4.9]];
  const [hip, knee, ankle] = q.map(([x, y, z], i) => [o * x, y + d * [0, 0.55, 1][i], z]);
  return [n, { hip, knee, ankle }];
}));
export const J = { body: [0, 3.0, 17.0], chest: [0, -1.5, 18.4], head: [0, -8.6, 24.6], crest: [0, 8.0, 21.4], maneT: [0, -7.4, 30.6], maneC: [0, -9.6, 21.8], maneS: { L: [3.4, -8.4, 26.0], R: [-3.4, -8.4, 26.0] } };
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


// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([3.9, 5.6, 4.4], [0, 7.0, 17.2])], ['chest', ell([4.4, 5.4, 5.0], [0, -5.0, 18.8])],
  ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, n[0] === 'F' ? 2.4 : 2.9, 1.8)], [`shin${n}`, cone(l.knee, l.ankle, 1.7, 1.2)], [`foot${n}`, cone(l.ankle, [l.ankle[0], l.ankle[1] - 1.4, 1.2], 1.3, 1.5)]]),
];
const bodyBones = skinBy(BONES, 1.6);
/** The trunk bends between chest and hips; legs only take what is theirs. */
const trunkW = (p) => bodyBones(p);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const R = rng(8017);
  const f = trunk(S);
  marks(S, f); feet(S); head(S); mane(S, R); crest(S, R); tail(S); sparks(S);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.003 });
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
      const s = 0.52 - 0.85 * cav + 0.26 * (ridge - 0.2) + 0.16 * n[2] - 0.14 * ss(0, -0.9, n[2]) + 0.05 * ss(0.4, 0.9, Math.abs(n[0]));
      return { m: 'slate', s };
    },
  });
  return f;
}

/** The marks: olive bolts down the shoulder, the flank and the haunch, white patches behind the elbows and hocks. */
function marks(S, f) {
  const L = [
    [[-7.2, 21.6], [-5.6, 19.2], [-6.6, 17.0], [-4.6, 14.4], [-5.4, 12.6]], [[-3.0, 23.2], [-0.8, 21.4], [-1.4, 19.4], [1.2, 17.0], [0.0, 15.2]], [[2.2, 21.4], [3.6, 19.8], [2.6, 18.2], [4.4, 16.4]], [[6.4, 20.4], [7.4, 18.0], [6.4, 16.2], [8.4, 13.8], [7.6, 12.4]], [[9.8, 19.4], [10.4, 17.4], [9.6, 15.8]],
  ];
  for (const o of [1, -1]) {
    L.forEach((pts, i) => { const P = []; pts.forEach((q, k) => { if (k) for (const t of [0.34, 0.67]) P.push([mix(pts[k - 1][0], q[0], t), mix(pts[k - 1][1], q[1], t)]); P.push(q); }); decal(S, `stripe ${i} ${o}`, f, { pts: P.map(([y, z]) => snap(f, [o * 6.2, y + (o < 0 ? 0.4 : 0), z], 0)), w: (t) => 0.62 * (0.25 + 0.75 * Math.sin(Math.PI * mix(0.1, 0.94, t)) ** 0.7), seg: P.length - 1, across: 2, line: true, m: 'stripe', s: 0.56, lift: 0.07, ao: 0.35, skin: trunkW }); });
  }
  for (const [k, l] of Object.entries(LEG)) {
    const F = k[0] === 'F'; const o = Math.sign(l.hip[0]);
    for (const side of [1, -1]) { const c = add(l.knee, [side * o * 1.7, F ? 0.9 : -0.8, F ? 1.6 : 1.8]); const P = [[-0.5, 2.5], [-0.1, 0.9], [0.3, -0.8], [0.9, -2.5]].map(([y, z]) => snap(f, add(c, [0, F ? y : -y, z]), 0)); decal(S, `patch ${k} ${side}`, f, { pts: P, w: (t) => 1.25 * Math.min(1, t * 6 + 0.35) * (1 - 0.85 * ss(0.45, 1, t)), seg: 7, across: 4, m: 'bone', s: 0.68, lift: 0.08, ao: 0.35, skin: trunkW }); }
  }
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
    S.surface(`paw ${n}`, f, { tris: 480, colour: 1.3, place, skin, crease: 0.6, ao: 0.5, paint: (p, m, { cav }) => (p[1] < -2.0 && p[2] < 2.1 ? { m: 'bone', s: 0.82 - 0.7 * cav + 0.1 * m[2] } : p[1] < -0.2 && p[2] < 2.75 && m[2] > -0.2 && n[0] === 'F' ? { m: 'lilac', s: 0.52 - 0.5 * cav + 0.14 * m[2] } : { m: 'slate', s: 0.56 - 0.7 * cav + 0.14 * m[2] }) });
    S.surface(`claws ${n}`, c, { tris: 130, place, skin, ao: 0.2, paint: () => ({ m: 'ink', s: 0.5 }) });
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
      if (e < 0.86) return { m: 'ink', s: 0.2 }; if (e < 1.12) return { m: 'ink', s: 0.5 };
      if (p[2] < -1.3 && n[2] < -0.6 && p[1] < 0) return { m: 'mouth', s: 0.35 };
      if (p[1] < -5.0 && p[2] > -0.5 && p[2] < 0.7 && Math.abs(p[0]) < 0.85) return { m: 'ink', s: 0.6 + 0.4 * n[2] };
      const x = Math.abs(p[0]); const bridge = ss(0.42, 0.26, x) * ss(-1.6, -2.6, p[1]) * ss(0.4, 0.9, p[2]); const brow = ss(1.1, 0.75, Math.hypot((x - 1.7) / 1.1, (p[2] - 2.35) / 0.5)) * ss(-1.0, -1.6, p[1]);
      return { m: 'slate', s: 0.54 + 0.22 * brow + 0.3 * bridge - 0.9 * cav + 0.24 * (ridge - 0.2) + 0.12 * n[2] };
    },
  });
  const j = field([-3.4, -6, -4.6], [3.4, 2, -1.0], 0.15); j.add(rbox([1.5, 2.6, 0.85], [0, -2.2, -2.75], 0.6)); j.add(ell([1.15, 0.9, 1.0], [0, -4.3, -3.0]), 0.5); j.add(M(cone([2.0, 0, -2.0], [1.0, -4.0, -2.4], 0.8, 0.5)), 0.4); j.sub(rbox([0.95, 2.2, 0.5], [0, -2.6, -1.95], 0.3), 0.15);
  S.surface('jaw', j, { place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 460, crease: 0.6, paint: (p, n, { cav }) => (n[2] > 0.5 && Math.abs(p[0]) < 1.0 && p[1] > -4.6 ? { m: 'mouth', s: 0.7 } : { m: 'slate', s: 0.42 - 0.7 * cav }) });
  // the sabres, and a row of small teeth behind them
  for (const o of [1, -1]) S.sweep(`sabre ${o}`, { pts: [[1.35, -4.35, -1.0], [1.5, -4.75, -2.6], [1.5, -4.75, -4.2], [1.4, -4.4, -5.6]].map(([x, y, z]) => headPlace.p([o * x, y, z])), seg: 9, sides: 8, up: [0, -1, 0], whole: true, width: (t) => 0.62 * (1 - 0.85 * t ** 1.6), thick: (t) => 0.72 * (1 - 0.85 * t ** 1.6), ao: 0.3, paint: ({ t, side: x }) => ({ m: 'bone', s: 1 - 0.28 * Math.abs(x) - 0.3 * ss(0.12, 0, t) }), skin: () => [['head', 1]] });
  const t = field([-1.8, -5.6, -2.4], [1.8, -3, -0.9], 0.09); for (const [x, y] of [[0.26, -5.0], [0.76, -4.9]]) t.add(M(cone([x, y, -1.3], [x, y, -2.15], 0.27, 0.12))); S.surface('teeth', t, { ...at, tris: 100, ao: 0.2, paint: () => ({ m: 'bone', s: 0.8 }) });
  // red eyes, a black pin of a pupil, white at the outer corner
  for (const s of SIDES) { const o = sideOf(s); const e = field([0.4, -4.6, -0.6], [3.6, -1.6, 1.8], 0.07); e.add(ell([1.02, 0.5, 0.36], [EYE[0], EYE[1], EYE[2]], tiltEye())); S.surface(`eye ${s}`, e, { place: o > 0 ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 200, colour: 2.4, error: 0.02, ao: 0, paint: (p) => { const T = tiltEye(); const q = [p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; const u = dot(T[0], q); const v = dot(T[2], q); return Math.hypot((u + 0.16) / 0.13, v / 0.3) < 1 ? { m: 'ink', s: 0 } : u > 0.52 ? { m: 'bone', s: 1, glow: 0.1 } : { m: 'eye', s: 0.62 - 0.3 * ss(0.1, 0.4, v), glow: 0.4 }; } }); }
  // the moustache: a broad gold blade off each side of the nose, over the lip, sweeping back past the cheek
  for (const o of [1, -1]) S.sweep(`moustache ${o}`, {
    pts: [[0.0, -5.25, -0.45], [1.5, -4.95, -0.75], [3.1, -3.4, -0.75], [4.4, -1.2, -0.1], [5.8, 0.6, 0.9]].map(([x, y, z]) => headPlace.p([o * x, y, z])), seg: 14, sides: 8, up: (u) => headPlace.n(unit([o * mix(0.15, 1, u), -1, 0.15])), whole: true, ao: 0.3,
    width: (u) => spline1([0.62, 0.95, 1.15, 0.9, 0.05], u), thick: (u) => spline1([0.45, 0.5, 0.5, 0.4, 0.05], u), paint: ({ side: x, top, t: u }) => ({ m: 'gold', s: 0.86 + 0.08 * top - 0.34 * Math.abs(x) ** 3 - 0.5 * ss(0.86, 1, u) }), skin: () => [['head', 1]],
  });
  // and its fork: a shorter prong under each blade
  for (const o of [1, -1]) S.sweep(`fork ${o}`, { pts: [[1.7, -4.7, -0.9], [3.0, -3.9, -1.9], [4.5, -2.9, -2.1], [5.6, -2.3, -3.1]].map(([x, y, z]) => headPlace.p([o * x, y, z])), seg: 8, sides: 8, up: headPlace.n(unit([o * 0.6, -1, 0.1])), whole: true, ao: 0.3, width: (u) => spline1([0.7, 0.85, 0.55, 0.03], u), thick: (u) => spline1([0.35, 0.4, 0.3, 0.03], u), paint: ({ side: x, top, t: u }) => ({ m: 'gold', s: 0.78 + 0.1 * top - 0.32 * Math.abs(x) ** 3 - 0.4 * ss(0.8, 1, u) }), skin: () => [['head', 1]] });
  // ears, lilac inside, standing up out of the mane
  for (const o of [1, -1]) S.sweep(`ear ${o}`, { pts: [[2.4, -0.4, 2.4], [3.1, -0.2, 3.8], [3.3, 0.2, 5.2]].map(([x, y, z]) => headPlace.p([o * x, y, z])), seg: 6, sides: 8, up: [0, -1, 0.2], width: (u) => 1.55 * (1 - u) ** 0.8 + 0.04, thick: (u) => 0.7 * (1 - u) + 0.04, paint: ({ top, side: x }) => (top > 0.3 && Math.abs(x) < 0.75 ? { m: 'lilac', s: 0.66 } : { m: 'slate', s: 0.5 }), skin: () => [[o > 0 ? 'earL' : 'earR', 1]] });
}

/** How far along a bolt its rings lie: close together where the barbs are. */
const CUTS = [0, 0.16, 0.3, 0.33, 0.5, 0.54, 0.74, 1];
/** Its half width at each of them, one edge and the other: a long taper to a hair's point, one small barb cut into each side. */
const EDGE = [[0.7, 1, 0.92, 0.68, 0.6, 0.52, 0.28, 0], [0.7, 0.94, 0.8, 0.76, 0.66, 0.42, 0.24, 0]];
const jag = (e) => (t) => { let i = 1; while (i < 7 && t > CUTS[i]) i++; return mix(EDGE[e][i - 1], EDGE[e][i], (t - CUTS[i - 1]) / (CUTS[i] - CUTS[i - 1])) + 0.004; };
/**
 * A bolt of the mane: a flat blade in facets that tapers to a sharp point, gold on both faces, darker down at the root, burnt black-brown only at
 * the very tip. `kink`: it jumps sideways once on its way out, like a fork of lightning.
 */
function bolt(S, name, { root, dir, out, L, W, back = [0, 0, 0], skin, tone = 0, turn = 0, kink = 0, burn = 0.84, deep: dp = 0.34 }) {
  const D = unit(dir); const b = cross(D, across(out, D)); const e = turn % 2;
  const at = kink ? [[0, 0], [0.24, 0.1], [0.4, 0.75], [0.56, -0.75], [0.76, -0.2], [1, 0.1]] : [[0, 0], [0.33, 0.08], [0.66, -0.08], [1, 0.1]];
  const pts = at.map(([t, x]) => add(add(add(root, mul(D, L * t)), mul(b, x * W * (kink || 1))), mul(back, t * t)));
  blade(S, name, {
    pts, up: (t, tan) => across(out, tan), wl: (t) => W * jag(e)(t), wr: (t) => W * jag(1 - e)(t), thick: (t) => 0.34 * W * (1 - 0.8 * t), xs: [-1, -0.6, 0.05, 0.6, 1], hs: [0, 0.75, 1, 0.75, 0], seg: 7, ease: (u) => CUTS[Math.round(u * 7)], ao: 0.22, skin,
    paint: ({ t, k, face }) => {
      if (t > burn) return { m: 'gold', s: mix(0.2, 0, (t - burn) / (1 - burn)) }; const deep = dp * ss(0.3, 0, t); const dark = face < 0 ? 0.06 : 0;
      return { m: 'gold', s: (k === 1 ? 0.88 : k === 2 ? 0.7 : 0.5) - deep - dark - 0.2 * ss(burn - 0.25, burn, t) + tone, glow: 0.05 };
    },
  });
}

function mane(S, R) {
  const jit = (a) => (R() * 2 - 1) * a;
  // the hair beneath, a deep burnt gold combed back in ridges, so no gap between the bolts is ever bare
  const comb = (x, y, z) => Math.sin(Math.atan2(x, z - 25) * 13 + 0.5 * y + 1.3 * Math.sin(y * 0.55 + z * 0.3));
  const f = field([-7.4, -13, 17], [7.4, 5.4, 34.4], 0.3); f.add(ell([4.7, 3.2, 4.8], [0, -8.0, 27.0])); f.add(ell([5.0, 4.4, 5.2], [0, -4.8, 25.2]), 2.2); f.add(ell([3.8, 3.8, 3.2], [0, -1.4, 23.6]), 2.2); f.add(ell([3.2, 2.2, 3.6], [0, -9.0, 21.4]), 1.5);
  f.warp(f.lo, f.hi, (x, y, z) => 0.24 * comb(x, y, z));
  S.surface('mane mass', f, { tris: 1000, error: 0.1, crease: 0.7, ao: 0.4, paint: (p, n, { cav }) => ({ m: 'gold', s: 0.46 + 0.1 * comb(...p) - 0.25 * cav + 0.06 * n[2] }), skin: (p) => { const h = ss(21, 26, p[2]) * ss(-1, -7, p[1]); return [['head', h], ['chest', 1 - h]]; } });
  const C = [0, 26.4];
  // [degrees round the face from its left (90 the crown), length, width, lean back, kink] : the ring you see from the front, as uneven as the art's
  const front = [[4, 8.6, 1.5, 0.12, 0], [19, 5.6, 1.1, 0.2, 0], [33, 11.2, 2.2, 0.16, 0.8], [51, 6.4, 1.3, 0.14, 0], [66, 9.4, 1.7, 0.1, 0], [79, 5.4, 1.1, 0.12, 0], [92, 11.6, 1.8, 0.12, 0], [107, 7.2, 1.4, 0.16, 0], [121, 10.0, 2.1, 0.1, -0.8], [137, 6.2, 1.2, 0.16, 0], [149, 11.4, 2.0, 0.16, 0], [165, 6.0, 1.3, 0.2, 0], [179, 9.6, 1.6, 0.12, 0], [194, 5.8, 1.2, 0.1, 0], [208, 11.6, 2.2, 0.06, 0.8], [225, 7.0, 1.5, 0, 0], [240, 9.2, 2.0, -0.04, 0], [256, 6.6, 1.5, -0.06, 0], [271, 11.4, 2.3, -0.08, 0], [287, 7.0, 1.5, -0.06, 0], [301, 9.6, 2.0, -0.04, 0], [317, 6.4, 1.4, 0, 0], [332, 11.0, 2.1, 0.04, -0.8], [347, 5.8, 1.2, 0.12, 0]];
  const who = (a) => { const s = Math.sin(a); return s > 0.72 ? 'maneT' : s < -0.72 ? 'maneC' : Math.cos(a) > 0 ? 'maneL' : 'maneR'; };
  const row = (nm, list, { r, y, face, base = 'head', tone = 0, burn }) => list.forEach(([deg, L, W, lean, kink = 0], i) => {
    const a = (deg + jit(2)) * DEG; const c = Math.cos(a); const s = Math.sin(a); const low = base === 'chest' ? 1 - 0.3 * ss(-0.2, -0.9, s) : 1; const q = snap(f, [c * r, y, C[1] + s * r], -0.35); const d = unit([c, lean, s]); const j = who(a);
    bolt(S, `${nm} ${i}`, { root: q, dir: d, out: unit(add([0, face, 0], mul([c, 0, s], 0.25))), L: L * low * (1 + jit(0.06)), W: W * (y < -9 ? 1.15 : 1), back: [0, Math.max(0, lean) * L * 0.5, -0.05 * L], kink, burn, tone: tone + jit(0.05), turn: i, skin: (p, { t }) => { const k = ss(0.08, 0.6, t); return [[base, 1 - k], [j, k]]; } });
  });
  row('bolt', front, { r: 4.6, y: -9.6, face: -1, burn: 0.72 });
  // behind it, layer on layer laid further back, long and short by turns, every one of them gold: the same mane from any side
  const LEN = [1, 0.58, 0.82, 0.66, 1.08, 0.54, 0.9]; const ring = (n, a0, L, W, lean, K = 5) => Array.from({ length: n }, (_, i) => { const l = LEN[(i * 3) % 7]; return [(i / n) * 360 + a0, L * l, W * (0.55 + 0.45 * l), lean * (1 + 0.2 * Math.sin(i * 2.3)), i % K === 2 ? (i % 2 ? 0.8 : -0.8) : 0]; });
  row('second', ring(17, 10, 11.4, 2.0, 0.34), { r: 4.9, y: -7.6, face: -1, tone: -0.08, burn: 0.72 });
  row('third', ring(16, 3, 10.4, 2.1, 0.75), { r: 4.7, y: -5.4, face: 1, base: 'chest', tone: -0.02 });
  row('fourth', ring(13, 14, 9.0, 2.0, 1.35), { r: 3.9, y: -3.4, face: 1, base: 'chest', tone: 0.02 });
  // and down the back of the head, row over row like shingles, each hiding the roots of the next: pointed straight back they would only show their ends
  // [how far over from the crown towards the back (degrees), x of each, length]
  const nape = [[12, [-1.0, 1.2], 8.6], [34, [-2.8, 0, 2.7], 8.8], [54, [-4.2, -1.5, 1.4, 4.0], 8.4], [74, [-2.9, 0.1, 3.0], 8.0], [92, [-4.0, -1.4, 1.5, 4.1], 7.4], [112, [-2.6, 0, 2.5], 6.6]]; let no = 0;
  for (const [deg, xs, L0] of nape) for (const x of xs) {
    const i = no++; const l = LEN[(i * 3) % 7]; const a = deg * DEG; const q = snap(f, [x, -3.4 + 5.6 * Math.sin(a), 25.6 + 6.4 * Math.cos(a)], -0.3); const g = f.grad(...q); const flow = unit(across([x * 0.22 + jit(0.1), 0.5, -1], g)); const D = unit(add(flow, mul(g, 0.34)));
    bolt(S, `nape ${i}`, { root: q, dir: D, out: across(g, D), L: L0 * (0.66 + 0.36 * l), W: 1.6 + 0.7 * l, kink: i % 6 === 4 ? 0.7 : 0, back: mul(flow, 0.6), turn: i, deep: 0.2, tone: 0.02 + jit(0.05), skin: (p, { t }) => { const k = ss(0.1, 0.7, t); return [['chest', 1 - k], ['maneT', k]]; } });
  }
}

/** Dark spikes standing off the hips, over the root of the tail. */
function crest(S, R) {
  for (const [i, [x, y, z, dx, dy, dz, L, W]] of [[0, 7.6, 20.6, 0, 0.25, 1, 7.0, 1.9], [1.6, 8.6, 20.2, 0.7, 0.5, 0.8, 5.8, 1.7], [-1.6, 8.6, 20.2, -0.7, 0.5, 0.8, 5.8, 1.7], [2.6, 9.8, 18.8, 1, 0.8, 0.2, 5.6, 1.7], [-2.6, 9.8, 18.8, -1, 0.8, 0.2, 5.6, 1.7], [0, 5.2, 21.0, 0, 0.4, 1, 4.6, 1.4]].entries()) {
    const d = unit([dx, dy, dz]); flameClump(S, `crest ${i}`, { root: [x, y, z], dir: d, end: unit(add(d, [0, 0.5, 0.1])), out: across([dx, -0.6, 0.6], d), hook: [0, 0.4, 0.5], L, W, seg: 7, m: 'slate', base: 0.2, streak: 0.22, tone: -0.52, depth: 0.8, skin: (p, { t }) => { const k = ss(0.05, 0.5, t); return [['body', 1 - k], ['crest', k]]; } }, R, 2);
  }
}

function tail(S) {
  const skin = (u) => chainW('tail', TAIL_JOINTS, 'body', u);
  S.sweep('tail', { pts: TAIL, seg: 30, sides: 9, up: [0, 0.4, 1], width: (t) => spline1([1.5, 1.05, 0.9, 0.85, 0.78, 0.7, 0.55], t), paint: ({ n, t }) => ({ m: 'slate', s: 0.52 + 0.2 * n[2] - 0.12 * ss(0.12, 0, t) - 0.12 * ss(0.8, 1, t) }), skin: (p, { t }) => skin(t) });
  // the star: four long concave points, bevelled, gold round the edge
  const R = [5.2, 2.0]; const star = (x, y) => { const a = Math.atan2(y, x) + 0.22; const r = Math.hypot(x, y); const s = Math.abs(((((a / (Math.PI / 2)) % 1) + 1) % 1) * 2 - 1); return r - (R[1] + (R[0] - R[1]) * s ** 1.75); };
  const f = field([-6, -6, -1.4], [6, 6, 1.4], 0.2); f.add({ lo: [-6, -6, -1.4], hi: [6, 6, 1.4], d: (x, y, z) => { const e = star(x, y) * 0.62; return Math.max(e, Math.abs(z) - 0.22 - 0.62 * ss(0, -1.6, e)); } });
  const n = unit([0.35, -1, 0.12]); const up = across([0, 0, 1], n);
  S.surface('star', f, { tris: 700, place: placeAt(STAR, [cross(up, n), up, n], 0.96), ao: 0.15, colour: 1.6, error: 0.03, skin: () => skin(1), paint: (p, m, { ridge }) => { const e = star(p[0], p[1]); return e > -0.4 ? { m: 'gold', s: 0.3 + 0.12 * m[2] } : { m: 'gold', s: 0.86 + 0.3 * (ridge - 0.3), glow: 0.16 }; } });
}

/** Forks of lightning that jump off the mane: hidden until the rig lets them crackle. */
function sparks(S) {
  if (process.env.LOOK) return;
  [[[10.6, -8.0, 33.6], [0.6, 0.8], 5.0, 1], [[-10.8, -8.4, 32.6], [-0.7, 0.7], 5.2, 2], [[-9.6, -9.6, 20.4], [-0.9, -0.4], 4.6, 1], [[9.8, -9.2, 19.6], [0.8, -0.6], 4.6, 2]].forEach(([c, [dx, dz], L, j], i) => {
    const d = unit([dx, 0, dz]); const b = [d[2], 0, -d[0]]; const zig = [[0, 0], [0.24, 0.24], [0.34, -0.2], [0.62, 0.22], [0.72, -0.12], [1, 0.05]].map(([t, x]) => add(c, add(mul(d, L * (t - 0.3)), mul(b, L * x)))); const pts = zig.slice(1).flatMap((q, k) => [0, 0.5].map((t) => lerp3(zig[k], q, t))).concat([zig.at(-1)]);
    S.sweep(`spark ${i}`, { pts, seg: 10, sides: 4, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: (t) => 0.34 * (1 - t) ** 0.6 + 0.02, thick: 0.14, paint: ({ side: x }) => ({ m: 'gold', s: 1 - 0.25 * Math.abs(x), glow: 0.6 }), skin: () => [[`spark${j}`, 1]] });
  });
}

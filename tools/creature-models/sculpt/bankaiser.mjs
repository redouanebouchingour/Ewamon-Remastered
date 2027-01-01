// Bankaiser (legendary): the masked beast-swordsman of the 2027 redesign. Sculpted (src/sculpt.mjs), not a scad.
//
// Reads as: one enormous cleaver, black with a white edge; a mane of orange spikes; a bone mask with dark stripes over the golden eye (the
// other eye small and red); red-hot chains that burn at their loose ends; a torn black robe, open in front, cream piping, two X laces and a bow.
// From the back: the scarf wound over the shoulders and streaming off to its left, the coat split round a long black tail that curls up with a
// chain about it, crimson lining under every rag. Broken dark chain on the pommel.
//
// The stance is the game's: facing -Y, feet planted wide, the cleaver laid on the right shoulder and up behind the head, the left claw low and
// open. All pivots, the blade's own frame (GRIP) and the hands' frames are exported from here; the rig (rigs/bankaiser.mjs) solves its arms from them.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, chainW, flameClump, flameLock, kit, sideOf, skinBy } from './lib/kit.mjs';

const RAMPS = {
  cloth: [[0, '#050507'], [0.22, '#101014'], [0.45, '#25252a'], [0.64, '#434249'], [0.82, '#65636d'], [1, '#82808b']],
  fur: [[0, '#07050b'], [0.28, '#15101c'], [0.52, '#261d2e'], [0.75, '#3e3046'], [0.9, '#54435c'], [1, '#6c5a72']],
  lining: [[0, '#160306'], [0.35, '#480d17'], [0.65, '#7e1b27'], [1, '#b23a45']],
  bone: [[0, '#2c1a16'], [0.22, '#6d5148'], [0.45, '#bca48e'], [0.66, '#ecdac2'], [0.84, '#fdf1df'], [1, '#fffbf3']],
  cream: [[0, '#4a3630'], [0.3, '#9c7f66'], [0.58, '#e0c59c'], [0.82, '#f9e5c0'], [1, '#fff4dc']],
  orange: [[0, '#430a04'], [0.22, '#8c1e06'], [0.45, '#c93a08'], [0.68, '#f05a14'], [0.88, '#fb7a26'], [1, '#ffa04a']],
  chain: [[0, '#2c0204'], [0.3, '#8c0c08'], [0.55, '#dc2a0c'], [0.78, '#fc5c18'], [1, '#ffac44']],
  iron: [[0, '#140406'], [0.4, '#4c1016'], [0.75, '#8a262a'], [1, '#b8484a']],
  fire: [[0, '#8c0c04'], [0.3, '#d8260a'], [0.55, '#ff5414'], [0.8, '#ffa02c'], [1, '#ffe08a']],
  steel: [[0, '#66574e'], [0.3, '#a49384'], [0.55, '#d8c6b0'], [0.78, '#f8ead4'], [1, '#fffaf0']],
  flat: [[0, '#07060c'], [0.35, '#15131f'], [0.62, '#262233'], [0.85, '#3c3549'], [1, '#564c62']],
  blood: [[0, '#2a060c'], [1, '#8c2230']],
  ink: [[0, '#050308'], [0.6, '#1c0d13'], [1, '#38181f']],
  mouth: [[0, '#2a0408'], [0.6, '#8e1c26'], [1, '#d6525a']],
  gold: [[0, '#6e2400'], [0.35, '#d85c04'], [0.68, '#ff9c0a'], [1, '#ffd84c']],
  red: [[0, '#480206'], [0.45, '#cc1014'], [1, '#ff6a4c']],
};

// ---- the skeleton's numbers -----------------------------------------------------------------------------------------------------------

const STEP = { L: -0.9, R: 0.7 };
const leg = (s, [x, y, z], k) => [sideOf(s) * x, y + STEP[s] * k, z];
/** The cleaver at rest: the grip's middle, `d` along the blade to its point, `e` to its cutting edge, `n` out of its flat (d x e). */
const D = unit([0.65, 0.655, 0.385]); const EDGE = across([0, 0, 1], D);
export const GRIP = { at: [-11.6, -5.4, 26.7], d: D, e: EDGE, n: cross(D, EDGE) };
const onGrip = (x, y, z) => add(GRIP.at, add(add(mul(GRIP.d, x), mul(GRIP.e, y)), mul(GRIP.n, z)));
/** Where the point, the heel (the cutting edge's hooked root) and the pommel lie along the grip's axes: [along d, along e]. */
export const BLADE = { tip: [35.2, -0.9], heel: [3.6, 0], hook: [1.9, 4.9], pommel: [-7.8, 0], left: -4.3 };
/** The left hand: y along its fingers, z out of its back, x to the thumb. */
const HL = (() => { const y = unit([-0.1, -0.72, -0.69]); const z = across([0.5, -0.55, 0.62], y); return [cross(y, z), y, z]; })();
export const HAND_L = HL;

export const J = {
  body: [0, 0.6, 16.8], chest: [0, 0.5, 21.4], head: [0, -1.7, 28.9],
  hip: { L: leg('L', [3.1, 0.6, 15.8], 0), R: leg('R', [3.1, 0.6, 15.8], 0) },
  knee: { L: leg('L', [6.9, -2.6, 10.6], 0.7), R: leg('R', [6.9, -2.6, 10.6], 0.7) },
  ankle: { L: leg('L', [7.9, 1.0, 4.9], 1), R: leg('R', [7.9, 1.0, 4.9], 1) },
  shoulder: { L: [6.3, 0.4, 26.0], R: [-6.3, 0.4, 26.0] },
  elbow: { L: [11.2, 0.9, 20.4], R: [-9.4, -0.2, 19.6] },
  wrist: { L: [12.8, -4.4, 16.4], R: onGrip(-0.2, -2.6, -1.5) },
};
const HB = (() => { const a = 3 * DEG; return [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]]; })();
export const HEAD = { at: [0, -4.3, 32.0], k: 1.08 };
const HP = placeAt(HEAD.at, HB, HEAD.k);
J.jaw = HP.p([0, -0.4, -1.9]);
const tilt = (o, a = 17) => { const c = Math.cos(a * DEG); const q = Math.sin(a * DEG) * o; return [[c, 0, q], [0, 1, 0], [-q, 0, c]]; };
const EYE = [1.72, -3.86, 0.3];
J.eye = { L: HP.p(EYE), R: HP.p([-EYE[0], EYE[1], EYE[2]]) };
J.ear = { L: HP.p([2.3, 0.6, 3.0]), R: HP.p([-2.3, 0.6, 3.0]) };
J.crest = HP.p([0, 0.4, 3.6]); J.mane = [HP.p([0, 3.0, 1.2]), [0, 2.4, 28.2]];
const handL = placeAt(J.wrist.L, HL, 1.06);
J.claw = [handL.p([0, 2.6, 0.1]), handL.p([0, 4.3, 0.42])];
J.blade = GRIP.at;
J.pommel = [onGrip(BLADE.pommel[0], 0, 0), add(onGrip(BLADE.pommel[0], 0, 0), [-0.5, -0.3, -3.6])];

export const TAIL = [[0, 2.6, 15.6], [0.9, 7.0, 13.0], [4.4, 11.4, 9.8], [9.8, 13.0, 8.8], [14.6, 11.6, 11.4], [16.8, 9.8, 16.2], [16.6, 8.8, 20.8], [15.2, 8.4, 24.4]];
const TAIL_R = [2.2, 2.15, 2.0, 1.75, 1.4, 1.0, 0.6, 0.05];
export const TAIL_JOINTS = 6;
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92));

const SCARF = [[2.6, 3.9, 27.2], [7.4, 5.6, 28.0], [12.0, 7.0, 26.8], [16.6, 7.8, 27.8], [21.6, 8.0, 26.4]];
J.scarf = [0.06, 0.34, 0.64].map((u) => spline(SCARF, u));

/** The coat's panels: lines from the waist to the hem, from the front edge (0) round to the split at the back (last). */
const COAT = {
  L: [
    [[2.7, -3.7, 18.6], [5.3, -7.6, 13.6], [10.6, -7.6, 9.4], [14.2, -5.2, 4.4]],
    [[4.5, -1.2, 18.6], [9.2, -3.0, 13.6], [14.6, -1.8, 9.8], [18.2, 0.6, 5.2]],
    [[4.3, 1.9, 18.6], [8.6, 4.0, 13.2], [13.2, 6.0, 9.2], [16.6, 8.4, 4.8]],
    [[2.7, 3.8, 18.6], [5.2, 7.0, 12.8], [7.6, 10.0, 8.2], [9.4, 12.6, 4.4]],
    [[0.5, 4.2, 18.6], [1.4, 7.4, 12.6], [2.2, 10.0, 7.8], [2.6, 12.0, 4.0]],
  ],
  R: [
    [[-2.7, -3.7, 18.6], [-5.3, -6.5, 13.8], [-10.5, -6.3, 9.6], [-14.0, -3.8, 4.6]],
    [[-4.5, -1.2, 18.6], [-9.2, -1.8, 13.8], [-14.4, -0.6, 10.0], [-18.0, 1.8, 5.6]],
    [[-4.3, 1.9, 18.6], [-8.4, 4.4, 13.4], [-12.8, 6.6, 9.4], [-16.0, 9.0, 5.2]],
    [[-2.7, 3.8, 18.6], [-5.0, 7.0, 12.8], [-7.2, 9.8, 8.2], [-9.0, 12.2, 4.6]],
    [[-0.1, 4.2, 18.6], [-0.4, 7.0, 12.6], [-0.6, 9.4, 7.8], [-0.4, 11.4, 4.2]],
  ],
};
J.coat = Object.fromEntries(SIDES.map((s) => [s, [[sideOf(s) * 4.2, 0.4, 17.4], spline(COAT[s][1], 0.52)]]));
J.coatB = [0, 4.0, 16.8];
J.bow = [0, -3.7, 17.6];

// ---- small tools -----------------------------------------------------------------------------------------------------------------------

/** Signed distance (below 0 inside) to a polygon in the plane. */
function poly(pts) {
  return (x, y) => {
    let d = Infinity; let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[j]; const [bx, by] = pts[i]; const ex = bx - ax; const ey = by - ay; const wx = x - ax; const wy = y - ay;
      const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)); d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
      if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside ? -d : d;
  };
}
const saw = (x) => { const f = x - Math.floor(x); return f < 0.5 ? 2 * f : 2 - 2 * f; };

export function build() {
  const S = sculpture(RAMPS); const K = kit(S, RAMPS); const R = rng(4471);
  const X = { S, K, R };
  X.torso = torso(X); robe(X); arms(X); fists(X); trousers(X); feet(X); coat(X); sash(X); drape(X); cowl(X); streamer(X); tail(X);
  head(X); mane(X); cleaver(X); chains(X);
  return S.finish({ aoGain: 0.72, lift: 0.16, cull: 0.004 });
}

// ---- body ------------------------------------------------------------------------------------------------------------------------------

const TRUNK = () => [
  [ell([5.2, 3.5, 4.6], [0, 0.4, 23.6]), 0], [ell([3.7, 2.9, 4.0], [0, 0.6, 18.2]), 2.4],
  [cone([0, 0.8, 26.4], [0, -2.6, 30.6], 2.8, 2.3), 1.8], ...both(cone([1.6, 1.4, 28.0], [6.0, 0.8, 26.8], 1.6, 1.7)).map((q) => [q, 1.3]),
  ...both(ell([2.7, 1.5, 2.1], [2.35, -2.2, 24.6])).map((q) => [q, 0.6]),
];
const bodyBones = [['body', cone([0, 0.6, 14], [0, 0.6, 18.6], 3.6, 3.4)], ['chest', cone([0, 0.6, 22.2], [0, 0.8, 26.4], 4.6, 4.4)], ['head', cone([0, -3.0, 31.0], [0, -4, 33], 2.2)]];
const trunkW = skinBy(bodyBones, 2.6);
const armBones = (s) => [[`arm${s}`, cone(J.shoulder[s], J.elbow[s], 2.0, 1.7)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.7, 1.4)]];
const shoulderW = (p) => { const s = p[0] > 0 ? 'L' : 'R'; return skinBy([bodyBones[0], bodyBones[1], [`arm${s}`, cone(add(J.shoulder[s], [sideOf(s) * 0.9, 0, -0.6]), J.elbow[s], 2.0, 1.7)]], 2.4)(p); };

function torso({ S }) {
  const f = field([-9.5, -7, 13.5], [9.5, 6.5, 33], 0.24);
  for (const [q, k] of TRUNK()) f.add(q, k);
  f.sub(cone([0, -4.3, 19.5], [0, -4.6, 26], 0.18, 0.3), 0.6);
  S.surface('chest', f, {
    tris: 400, crease: 0.9, ao: 0.7, keep: (p) => p[1] < 0.8 || p[2] > 26.5,
    paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.62 - 0.8 * cav + 0.3 * (ridge - 0.25) + 0.06 * Math.sin(p[2] * 3.4 + Math.abs(p[0]) * 2.2) }),
    skin: trunkW,
  });
  return f;
}

/** Half the width of the robe's opening at height z. */
const open = (z) => spline1([1.75, 1.6, 1.75, 2.15, 2.7, 3.3, 4.2], clamp((z - 16.5) / 12.5));
function robe({ S, torso: T, R }) {
  const lo = [-10.5, -6.5, 15.4]; const hi = [10.5, 6.5, 30.2];
  const f = field(lo, hi, 0.23);
  for (const [q, k] of TRUNK()) f.add(q, k);
  for (const s of SIDES) f.add(cone(add(J.shoulder[s], [sideOf(s) * -0.6, 0, 0.1]), lerp3(J.shoulder[s], J.elbow[s], 0.34), 2.45, 2.4), 1.3);
  // the cloth pulled across: long folds running from the shoulders to the waist
  f.warp(lo, hi, (x, y, z) => 0.5 + (y > -1.5 ? 0.16 * Math.sin(x * 1.9 - z * 0.75 + 0.6 * Math.sin(z * 0.8)) : 0.13 * Math.sin(Math.abs(x) * 2.6 + z * 0.8)) * ss(28.5, 26, z));
  const cut = (x, y, z) => {
    const front = y < 0.6 ? open(z) - Math.abs(x) : -9;
    const neck = z - (27.9 + 1.1 * ss(-1, 2.6, y));
    const s = x > 0 ? 'L' : 'R'; const a = J.shoulder[s]; const d = unit(sub(J.elbow[s], a)); const q = sub([x, y, z], a); const t = dot(q, d);
    const w = across([0, -1, 0.2], d); const an = Math.atan2(dot(q, cross(d, w)), dot(q, w));
    return Math.max(front, neck * 0.8, Math.min((t - 1.6 - 1.7 * saw(an * 1.6 + 0.3)) * 0.7, Math.abs(x) - 5.1));
  };
  for (let i = 0, c = 0; c < f.n[2]; c++) for (let b = 0; b < f.n[1]; b++) for (let a = 0; a < f.n[0]; a++, i++) f.v[i] = Math.max(f.v[i], cut(lo[0] + a * f.h, lo[1] + b * f.h, lo[2] + c * f.h));
  S.surface('robe', f, {
    tris: 1400, crease: 1.0, ao: 0.8, error: 0.03, keep: (p) => T.at(...p) > 0.1,
    paint: (p, n, { cav, ridge }) => ({ m: 'cloth', s: 0.64 - 1.0 * cav + 0.75 * (ridge - 0.25) + 0.14 * Math.sin(p[0] * 1.9 - p[2] * 0.75 + 0.6 * Math.sin(p[2] * 0.8)) }),
    skin: shoulderW,
  });
  const lay = (p, k) => { let q = p; for (let i = 0; i < 12; i++) q = sub(q, mul(f.grad(...q), clamp(f.at(...q), -0.8, 0.8))); return add(q, mul(f.grad(...q, 0.5), k)); };
  const on = (x, z, k) => { let y = -6; for (let i = 0; i < 90 && T.at(x, y, z) > 0.55; i++) y += 0.06; return [x, y - k, z]; };
  // the cream piping down both edges of the opening
  for (const s of SIDES) {
    const o = sideOf(s); const zs = [28.6, 27.4, 26, 24.4, 22.6, 20.8, 19.2, 17.8];
    const pts = zs.map((z) => (z > 27.6 ? add(on(o * (open(z) + 0.1), z, 0), [0, 0.1, 0]) : on(o * (open(z) + 0.12), z, 0.05)));
    S.sweep(`piping ${s}`, { pts, seg: 16, sides: 4, up: [0, -1, 0.1], round: 0.7, width: (t) => 0.36 + 0.05 * Math.sin(t * 21), thick: 0.3, ao: 0.35, paint: ({ top, t }) => ({ m: 'cream', s: (top > 0 ? 0.92 : 0.5) - 0.12 * saw(t * 9) }), skin: trunkW });
  }
  // two X laces
  for (const [i, [za, zb]] of [[25.9, 23.0], [22.5, 19.7]].entries()) for (const o of [1, -1]) {
    const a = open(za) + 0.15; const b = open(zb) + 0.15;
    const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => on(o * mix(a, -b, t), mix(za, zb, t), (o > 0 ? 0.42 : 0.24) + 0.16 * Math.sin(Math.PI * t)));
    S.sweep(`lace ${i}${o}`, { pts, seg: 6, sides: 4, up: [0, -1, 0.05], round: 0.5, width: (t) => 0.5 - 0.08 * Math.sin(Math.PI * t), thick: 0.2, ao: 0.4, paint: ({ top, side }) => ({ m: 'cream', s: top > 0 ? 0.95 - 0.2 * Math.abs(side) : 0.45 }), skin: trunkW });
  }
  // rags of the torn armholes
  for (const s of SIDES) {
    const a = J.shoulder[s]; const d = unit(sub(J.elbow[s], a)); const w = across([0, -1, 0.2], d); const q = cross(d, w);
    for (let i = 0; i < 6; i++) {
      const an = (i / 6) * Math.PI * 2 + 0.3; const r = add(mul(w, Math.cos(an)), mul(q, Math.sin(an)));
      flameLock(S, `rag ${s}${i}`, { root: add(add(a, mul(d, 1.0)), mul(r, 2.5)), dir: unit(add(mul(d, 0.9), mul(r, 0.75))), end: unit(add(add(d, mul(r, 0.25)), [0, 0, 0.35])), out: r, L: 3.0 + 2.2 * R(), W: 1.6, T: 0.1, full: 1.2, m: 'cloth', base: 0.45, tone: -0.34 + 0.1 * R(), seg: 5, depth: 0.5, skin: shoulderW });
    }
  }
  return lay;
}

function arms({ S, R }) {
  for (const s of SIDES) {
    const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const o = sideOf(s);
    const ax = unit(sub(e, a)); const fx = unit(sub(w, e)); const front = across(fx, ax); const B = [front, cross(ax, front), ax]; const G = [across([0, 0, 1], fx), cross(fx, across([0, 0, 1], fx)), fx];
    const lo = [0, 1, 2].map((k) => Math.min(a[k], e[k], w[k]) - 3.6); const hi = [0, 1, 2].map((k) => Math.max(a[k], e[k], w[k]) + 3.6);
    const f = field(lo, hi, 0.2);
    f.add(ell([1.85, 2.0, 2.5], add(a, [o * 0.3, 0, -0.3])));
    f.add(cone(a, e, 1.65, 1.35), 0.6);
    f.add(ell([1.3, 1.45, 2.3], add(lerp3(a, e, 0.64), mul(front, 0.7)), B), 0.25);
    f.add(ell([1.3, 1.5, 2.4], add(lerp3(a, e, 0.58), mul(front, -0.75)), B), 0.25);
    f.add(cone(e, w, 1.4, 1.1), 0.4);
    f.add(ell([1.55, 1.7, 2.4], lerp3(e, w, 0.3), G), 0.5);
    f.add(ell([0.9, 0.9, 0.9], add(e, mul(front, -0.7))), 0.4);
    S.surface(`arm ${s}`, f, {
      tris: 580, crease: 0.8, ao: 0.7, whole: true,
      paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.62 - 0.95 * cav + 0.55 * (ridge - 0.25) + 0.1 * n[2] }),
      skin: skinBy([['chest', cone([0, 0.6, 24], [o * 3.0, 0.6, 26], 2.6, 2)], ...armBones(s), [`hand${s}`, cone(add(w, mul(fx, 1.0)), add(w, mul(fx, 2)), 1.2)]], 1.7),
    });
    // spikes of fur off the elbow and along the back of the forearm
    const back = unit(add(unit(sub(e, a)), unit(sub(e, w))));
    const spikes = s === 'L' ? [[0.0, 1, 4.2, [0.2, 0.55, 0.9]], [0.16, 0.9, 3.8, [0.55, 0.4, 0.75]], [0.32, 0.8, 3.0, [0.8, 0.3, 0.6]], [0.1, -0.6, 2.8, [-0.2, 0.9, 0.4]]] : [[0.05, 1, 4.2, [0.35, 0.35, -1]], [0.22, 0.9, 3.8, [0.05, 0.3, -1]], [0.4, 0.85, 3.2, [-0.3, 0.25, -1]], [0.1, -0.6, 2.8, [0.6, 0.6, -0.7]]];
    for (const [i, [t, k, L, dir]] of spikes.entries()) {
      const c = lerp3(e, w, t); const u = across(add(mul(back, k), mul(dir, 0.6)), fx);
      flameClump(S, `spike ${s}${i}`, { root: add(c, mul(u, 1.0)), dir: unit(add(mul(u, 0.6), unit(dir))), end: unit(dir), out: across([o * 0.6, -0.7, 0.2], unit(dir)), L, W: 0.8, T: 0.45, full: 1.25, m: 'fur', base: 0.4, tone: -0.22, seg: 5, skin: () => [[`fore${s}`, 1]] }, R, 2);
    }
  }
}

/** A claw: a curved ivory talon from `a` along `d`, hooked towards `h`. */
function talon(S, name, a, d, h, L, r, joint, { m = 'bone', seg = 6 } = {}) {
  const p1 = add(a, mul(d, L * 0.36)); const p2 = add(add(a, mul(d, L * 0.7)), mul(h, L * 0.16)); const p3 = add(add(a, mul(d, L * 0.92)), mul(h, L * 0.48));
  S.sweep(name, {
    pts: [sub(a, mul(d, 0.3)), p1, p2, p3], seg, sides: 6, up: mul(h, -1), whole: true, ao: 0.3, occludes: false, round: 0.9,
    width: (t) => r * (1 - 0.94 * t ** 1.5) * (0.86 + 0.14 * ss(0, 0.2, t)), thick: (t) => 1.25 * r * (1 - 0.94 * t ** 1.4),
    paint: ({ t, top, side }) => ({ m, s: 0.5 + 0.42 * ss(0, 0.25, t) + 0.1 * top - 0.1 * Math.abs(side) }), skin: () => [[joint, 1]],
  });
}

function fists({ S }) {
  // the right: closed round the wrapped grip. x to the blade, y to the cutting edge, z out of the blade's flat (towards the viewer)
  const P = placeAt(GRIP.at, [GRIP.d, GRIP.e, GRIP.n]);
  const g = field([-4.2, -4.6, -4], [4.6, 3.4, 3.4], 0.16);
  g.add(rbox([1.75, 1.55, 0.95], [0, -0.85, -1.6], 0.75));
  g.add(cone([-0.1, -3.4, -1.5], [0, -1.4, -1.6], 1.25, 1.45), 0.7);
  const join = (h) => { for (let o = 0; o < g.v.length; o++) { const a = g.v[o]; const b = h.v[o]; const q = Math.max(0.16 - Math.abs(a - b), 0) / 0.16; g.v[o] = Math.min(a, b) - q * q * 0.04; } };
  const xs = [1.3, 0.0, -1.3];
  for (const [i, x] of xs.entries()) {
    const h = field(g.lo, g.hi, g.h); const k = i === 1 ? 1.06 : 0.98;
    const q = [[x * 0.95, -0.2, -1.9], [x, 0.85 * k, -1.65], [x, 1.62 * k, -0.35], [x, 1.42 * k, 0.95], [x, 0.55, 1.5]]; const r = [0.62, 0.8, 0.7, 0.62, 0.5];
    for (let j = 0; j < 4; j++) h.add(cone(q[j], q[j + 1], r[j], r[j + 1]), 0.16);
    join(h);
    talon(S, `claw R${i}`, P.p([x, 0.62, 1.55]), P.n(unit([0.12, -1, 0.34])), P.n([0, -0.2, -1]), 2.5, 0.42, 'handR');
  }
  const th = field(g.lo, g.hi, g.h); const tq = [[1.3, -1.7, -1.1], [1.9, -1.65, 0.35], [1.5, -0.95, 1.4]];
  th.add(cone(tq[0], tq[1], 0.72, 0.66)).add(cone(tq[1], tq[2], 0.66, 0.52), 0.15); join(th);
  talon(S, 'claw Rt', P.p([1.5, -0.85, 1.5]), P.n(unit([1, 0.12, 0.22])), P.n([0, 0.35, -0.8]), 2.4, 0.42, 'handR');
  S.surface('fist R', g, {
    tris: 920, place: P, crease: 0.55, error: 0.03, ao: 0.45, whole: true, occludes: false,
    paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.72 - 1.2 * cav + 0.5 * (ridge - 0.25) + 0.12 * n[1] }), skin: () => [['handR', 1]],
  });
  // the left: open, low, the fingers half curled
  const H = handL;
  const f = field([-3.2, -1.8, -2.8], [4.2, 4.4, 2.4], 0.16);
  f.add(rbox([1.65, 1.6, 0.8], [0, 1.55, 0], 0.7)); f.add(cone([0, -0.9, 0], [0, 0.9, 0], 1.15, 1.45), 0.7);
  f.add(cone([1.2, 0.7, -0.3], [2.45, 1.9, -0.95], 0.72, 0.62), 0.35); f.add(cone([2.45, 1.9, -0.95], [2.7, 3.1, -1.45], 0.62, 0.48), 0.15);
  for (const x of xs) f.add(ell([0.72, 0.8, 0.6], [x, 2.6, 0.3]), 0.2);
  const palmPaint = (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.72 - 1.15 * cav + 0.5 * (ridge - 0.25) + 0.08 * n[2] });
  S.surface('palm L', f, { tris: 640, place: H, crease: 0.55, error: 0.03, ao: 0.45, whole: true, paint: palmPaint, skin: () => [['handL', 1]] });
  talon(S, 'claw Lt', H.p([2.72, 3.2, -1.5]), H.n(unit([0.05, 1, -0.4])), H.n([-0.5, 0, -0.8]), 3.0, 0.5, 'handL');
  const mid = [H.p([0, 4.3, 0.42]), H.n([0, 1, 0])];
  for (const [i, x] of xs.entries()) {
    const k = i === 1 ? 1.08 : 1; const h = field([x * 1.3 - 1.3, 1.4, -1.8], [x * 1.3 + 1.3, 7, 2], 0.16);
    const q = [[x, 2.6, 0.3], [x * 1.18, 4.3 * k, 0.55], [x * 1.3, 5.6 * k, 0.05]];
    h.add(cone(q[0], q[1], 0.68, 0.6)); h.add(cone(q[1], q[2], 0.64, 0.46), 0.14);
    S.surface(`finger L${i}`, h, { tris: 180, place: H, crease: 0.5, error: 0.03, ao: 0.4, whole: true, paint: palmPaint, skin: (p) => { const w = ss(-0.45, 0.45, dot(sub(p, mid[0]), mid[1])); return [['claw1', 1 - w], ['claw2', w]]; } });
    talon(S, `claw L${i}`, H.p([x * 1.31, 5.7 * k, 0.04]), H.n(unit([x * 0.06, 1, -0.12])), H.n([0, -0.1, -1]), 3.7, 0.54, 'claw2');
  }
}

// ---- legs -------------------------------------------------------------------------------------------------------------------------------

const legsW = (p) => {
  const s = p[0] >= 0 ? 'L' : 'R';
  const w = skinBy([['body', cone([0, 0.6, 16.6], [0, 0.6, 19], 3.4)], [`leg${s}`, cone(lerp3(J.hip[s], J.knee[s], 0.35), J.knee[s], 2.4, 2.2)], [`shin${s}`, cone(lerp3(J.knee[s], J.ankle[s], 0.3), add(J.ankle[s], [0, -0.6, 1]), 2.2, 2.4)], ['body', ell([1.0, 3, 2.6], [0, 0.4, 14.6])]], 2.6)(p);
  return w;
};
const hemZ = (s, a) => 3.9 + 2.3 * saw(a * 1.752 + (s === 'L' ? 0.2 : 0.55)) ** 1.2 + 0.7 * Math.sin(a * 2 + sideOf(s));
function trousers({ S }) {
  const axis = Object.fromEntries(SIDES.map((s) => { const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const o = sideOf(s); return [s, [add(h, [o * 0.7, 0, 0.4]), add(k, [o * 0.2, 0.3, 0]), [a[0] + o * 0.2, a[1] - 1.7, 3.4]]]; }));
  const at = (s, z) => { const [a, b, c] = axis[s]; return z > b[2] ? lerp3(b, a, clamp((z - b[2]) / (a[2] - b[2]))) : lerp3(c, b, clamp((z - c[2]) / (b[2] - c[2]))); };
  for (const s of SIDES) {
    const o = sideOf(s); const lo = o > 0 ? [-1.6, -9, 1.8] : [-14.6, -9, 1.8]; const hi = o > 0 ? [14.6, 8, 19.6] : [1.6, 8, 19.6];
    const f = field(lo, hi, 0.24); const [a, b, c] = axis[s];
    f.add(ell([4.0, 3.5, 3.0], [o * 1.0, 0.6, 16.6]));
    f.add(cone(a, b, 3.5, 3.7), 1.6); f.add(cone(b, c, 3.7, 4.5), 1.4);
    // pleats: sharp creases that run from the waist to the hem and open downwards
    f.warp(lo, hi, (x, y, z) => { const q = at(s, z); const an = Math.atan2(y - q[1], (x - q[0]) * o); const k = ss(17.6, 9, z); return (0.75 * (saw(an * 1.9 + 0.15 * Math.sin(z * 0.6)) - 0.5)) * (0.35 + 0.65 * k) + 0.16 * Math.sin(z * 1.5 + an * 2) * ss(6, 9, z) * ss(15, 12, z); });
    const inner = field(lo, hi, 0.24); inner.add(cone(b, add(c, [0, 0, -1.5]), 2.7, 3.9));
    for (let i = 0, k = 0; k < f.n[2]; k++) for (let j = 0; j < f.n[1]; j++) for (let m = 0; m < f.n[0]; m++, i++) {
      const x = lo[0] + m * f.h; const y = lo[1] + j * f.h; const z = lo[2] + k * f.h; const q = at(s, z); const an = Math.atan2(y - q[1], (x - q[0]) * o);
      f.v[i] = Math.max(f.v[i], -inner.v[i], (hemZ(s, an) - z) * 0.75, -(x * o) - 0.25);
    }
    S.surface(`trousers ${s}`, f, {
      tris: 1080, crease: 1.1, error: 0.03, ao: 0.75, whole: true, keep: (p) => p[0] * o > -0.05,
      paint: (p, n, { cav, ridge }) => {
        const q = at(s, p[2]); const an = Math.atan2(p[1] - q[1], (p[0] - q[0]) * o); const inside = dot(n, [(p[0] - q[0]), p[1] - q[1], 0]) < -0.2 && p[2] < 9;
        const line = saw(an * 1.9 + 0.15 * Math.sin(p[2] * 0.6));
        return inside ? { m: 'cloth', s: 0.1 } : { m: 'cloth', s: 0.3 + 0.42 * ss(0.05, 0.6, line) - 0.75 * cav + 0.35 * (ridge - 0.25) + 0.12 * ss(0.2, 0.9, line) * ss(6, 10, p[2]) * ss(-0.1, -0.8, n[1]) };
      },
      skin: legsW,
    });
  }
}

function feet({ S }) {
  const f = field([-4, -7.5, -0.4], [4, 4.2, 9.5], 0.18);
  f.add(cone([0, -0.9, 9.2], [0, 0.6, 4.9], 1.6, 1.25)); f.add(ell([1.1, 1.2, 1.2], [0, 1.1, 4.9]), 0.6);     // the hock, a heel off the ground
  f.add(cone([0, 0.5, 4.7], [0, -2.2, 1.7], 1.3, 1.55), 0.7); f.add(ell([2.35, 1.9, 1.35], [0, -2.6, 1.45]), 0.8);
  const toes = [[-1.65, 0.24], [0, 0], [1.65, -0.24]];
  for (const [x, t] of toes) { f.add(cone([x * 0.8, -2.6, 1.7], [x * 1.12 + t * -0.6, -4.7, 1.15], 0.95, 0.9), 0.22); }
  f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.2);
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 20 * DEG; const place = placeAt([a[0], a[1] - 1.0, 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    const skin = (p) => { const w = ss(6.0, 4.0, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; };
    S.surface(`foot ${s}`, f, { tris: 560, place, skin, whole: true, crease: 0.7, ao: 0.6, paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.66 - 1.0 * cav + 0.45 * (ridge - 0.25) + 0.12 * n[2] }) });
    for (const [i, [x, q]] of toes.entries()) talon(S, `toe ${s}${i}`, place.p([x * 1.14 - q * 0.6, -5.1, 1.25]), place.n(unit([x * 0.12, -1, 0.02])), [0, 0, -1], 2.7, 0.62, `foot${s}`);
  }
}

// ---- cloth ------------------------------------------------------------------------------------------------------------------------------

/**
 * A torn cloth: B(v, u) is the whole sheet, v across and u from where it hangs to its hem (1; up to 1.25 beyond it). Each tongue is
 * [v0, v1, split, length, hook]: from `split` on it parts from its neighbours and tapers to a point, leaning `hook` across.
 */
function torn({ K }, name, B, tongues, { out, paint, skin, nu = 6, nv = 15, tris = 150, thick = 0.2, ao = 0.6, lift = null, blunt = 1.15, rag = 0.3 }) {
  for (const [i, [a, b, us, le, hook = 0]] of tongues.entries()) {
    const c = (a + b) / 2; const wide = b - a + 0.024;
    const map = (q, w) => { const u = w * le; const t = clamp((u - us) / (le - us)); const v = c + (q - 0.5) * wide * (1 - 0.985 * t ** blunt) * (1 - rag * ss(0, 0.25, t) + 1.5 * rag * ss(0, 0.25, t) * ((t * 3.1 + i * 0.37) % 1)) + hook * t * t; return [v, u, t]; };
    K.sheet(`${name} ${i}`, {
      nu, nv, tris, out, ao, whole: true, rim: 0.12, error: 0.022, colour: 0.7, thick: (q, w) => thick * (1 - 0.6 * w),
      at: (q, w) => { const [v, u, t] = map(q, w); const p = B(v, u); return lift ? add(p, lift(t, i, q)) : p; },
      paint: (o) => { const [v, u, t] = map(o.u, o.v); return paint({ ...o, v, u, t, i }); },
      skin: (p, o) => { const [v, u] = map(o.u ?? 0.5, o.v ?? 0.5); return skin(v, u, p); },
    });
  }
}
/** A sheet through a grid of lines (each a spline over u, together a spline over v), its last stretch run on past the hem. */
const lattice = (lines) => (v, u) => { const w = clamp(u, 0, 1); const p = spline(lines.map((l) => spline(l, w)), clamp(v)); if (u <= 1) return p; const q = spline(lines.map((l) => spline(l, 0.94)), clamp(v)); return add(p, mul(sub(p, q), ((u - 1) / 0.06) * 0.9)); };

function coat(X) {
  const { S } = X;
  const FOLD = 4.6;
  const LIFT = (t) => [0, 0, -0.55 * t ** 2];
  for (const s of SIDES) {
    const o = sideOf(s); const L = lattice(COAT[s]);
    const wave = (v, u) => Math.sin(v * FOLD * 2 * Math.PI + (s === 'L' ? 0.4 : 2.1) + 0.9 * Math.sin(u * 3.2));
    const B = (v, u) => { const p = L(v, u); const r = unit([p[0], p[1] - 0.6, 0]); return add(p, mul(r, 0.75 * wave(v, u) * ss(0.02, 0.7, u) * ss(-0.02, 0.1, v) * ss(1.02, 0.9, v))); };
    const skin = (v, u) => {
      const a = ss(0.02, 0.3, u); const b = ss(0.32, 0.8, u); const c = 0.8 * ss(0.62, 0.95, v);
      return [['body', 1 - a], [`coat${s}1`, a * (1 - b) * (1 - c)], [`coat${s}2`, a * b * (1 - c)], ['coatB', a * c]].filter((w) => w[1] > 0.001);
    };
    const T = s === 'L'
      ? [[0, 0.17, 0.78, 1.18, -0.03], [0.17, 0.29, 0.72, 1.02, 0.03], [0.29, 0.43, 0.6, 1.24, -0.05], [0.43, 0.56, 0.74, 1.0, 0.04], [0.56, 0.72, 0.64, 1.16, -0.04], [0.72, 0.86, 0.7, 0.98, 0.04], [0.86, 1, 0.62, 1.14, 0]]
      : [[0, 0.17, 0.78, 1.18, -0.03], [0.17, 0.29, 0.7, 1.0, -0.03], [0.29, 0.42, 0.62, 1.2, 0.05], [0.42, 0.58, 0.68, 1.12, -0.05], [0.58, 0.7, 0.74, 0.96, 0.03], [0.7, 0.86, 0.62, 1.12, -0.03], [0.86, 1, 0.68, 1.06, 0]];
    torn(X, `coat ${s}`, B, T, {
      out: (p) => unit([p[0], p[1] - 0.6, 3]), tris: 150, nv: 22, ao: 0.55, skin,
      lift: LIFT,
      paint: ({ back, v, u, t }) => { const w = wave(v, u); return back ? { m: 'lining', s: 0.46 - 0.24 * w + 0.22 * ss(0.4, 1, u) } : { m: 'cloth', s: 0.5 + 0.25 * w - 0.1 * ss(0.9, 1, t) + 0.1 * ss(0.2, 0.6, u) }; },
    });
    // the cream piping: down the front edge to its point, and along the split at the back
    const line = (v, u1, dv, name, w0) => S.sweep(name, {
      pts: Array.from({ length: 12 }, (_, i) => { const u = (i / 11) * u1; const t = clamp((u - T[v ? 6 : 0][2]) / (T[v ? 6 : 0][3] - T[v ? 6 : 0][2])); const vv = v ? 1 - 0.07 * t ** 1.5 : 0.085 * t ** 1.15 - 0.03 * t * t; return add(B(clamp(vv), u), LIFT(t)); }),
      seg: 16, sides: 4, up: (t) => { const p = B(v, t * u1); return [p[0], p[1] - 0.6, 2]; }, round: 0.5, whole: true, ao: 0.3,
      width: (t) => w0 * (1 - 0.92 * ss(0.45, 1, t)) * (1 + 0.18 * Math.sin(t * 17)), thick: 0.17, paint: ({ top, t }) => ({ m: 'cream', s: (top > 0 ? 0.9 : 0.62) - 0.1 * saw(t * 7) }), skin: (p, { t }) => skin(v, t * u1),
    });
    line(0, 1.05, 0, `hem line ${s}`, 0.42); line(1, s === 'L' ? 1.08 : 1.0, 0, `split line ${s}`, 0.3);
  }
}

function sash({ S }) {
  // the band: only its front shows between the robe's edges
  const g = field([-5.4, -6, 15.8], [5.4, 1, 20.6], 0.17);
  for (const [q, k] of TRUNK()) g.add(q, k);
  g.warp(g.lo, g.hi, (x, y, z) => 0.62 + 0.13 * Math.sin(z * 5.2 + x * 0.55 + 0.5 * Math.sin(x * 1.3)));
  for (let i = 0, c = 0; c < g.n[2]; c++) for (let b = 0; b < g.n[1]; b++) for (let a = 0; a < g.n[0]; a++, i++) { const y = g.lo[1] + b * g.h; const z = g.lo[2] + c * g.h; g.v[i] = Math.max(g.v[i], Math.abs(z - 18.0) - 1.05, y + 0.6, Math.abs(g.lo[0] + a * g.h) - 2.15); }
  S.surface('sash', g, { tris: 300, crease: 0.5, error: 0.02, ao: 0.35, whole: true, keep: (p) => p[1] < -0.8, paint: (p, n, { cav, ridge }) => ({ m: 'cream', s: 0.84 - 0.9 * cav + 0.35 * (ridge - 0.25) }), skin: () => [['body', 1]] });
  const f = field([-1.6, -6.4, 16.2], [1.6, -3.4, 19.6], 0.15);
  f.add(rbox([0.72, 0.62, 0.82], [0, -4.75, 17.85], 0.45)); f.sub(both(cone([0.28, -5.45, 17.1], [0.34, -5.45, 18.7], 0.05, 0.07)), 0.22);
  S.surface('knot', f, { tris: 130, crease: 0.5, error: 0.02, ao: 0.3, whole: true, paint: (p, n, { cav, ridge }) => ({ m: 'cream', s: 0.92 - 0.85 * cav + 0.2 * (ridge - 0.25) }), skin: () => [['body', 1]] });
}
function bowLoops({ K }) {
  // the loops: a band folded back on itself, seen from its broad side, its creases running out of the knot
  for (const o of [1, -1]) for (const lay of [0, 1]) {
    const dir = unit([o * 0.86, -0.12, -0.62 - 0.1 * lay]); const ac = unit([o * 0.6, -0.05, 0.85]);
    K.sheet(`bow ${o}${lay}`, {
      nu: 8, nv: 10, tris: 76, thick: () => 0.16, rim: 0.1, whole: true, ao: 0.4, colour: 0.9, error: 0.03, out: [0, -1, 0.1],
      at: (u, v) => { const L = lay ? 3.5 : 3.1; const w = (0.35 + 0.85 * ss(0, 0.6, v)) * (1 - 0.55 * ss(0.8, 1, v) ** 2); const q = (u - 0.5) * 2; const x = v * L - 0.35 * q * q * v; return add([o * 0.35, (lay ? -4.45 : -4.85) - (lay ? 0.05 : 0.75) * Math.sin(Math.PI * Math.min(1, v * 1.02)) ** 0.8 + 0.12 * Math.cos(q * 7), 17.7], add(mul(dir, x), mul(ac, q * w))); },
      paint: ({ u, v, back }) => ({ m: 'cream', s: (back ? 0.5 : lay ? 0.5 : 0.93) - 0.26 * (1 - ss(0, 0.35, v)) - 0.2 * saw(u * 2.5 + 0.25) * (1 - 0.6 * v) - (lay ? 0 : 0.12 * ss(0.85, 1, v)) }),
      skin: (p) => { const w = ss(17.6, 16.4, p[2]) * 0.8 + 0.2 * ss(0.5, 1.5, Math.abs(p[0])); return [['body', 1 - w], ['bow', w]]; },
    });
  }
}
function bowEnds(X) {
  for (const o of [1, -1]) {
    const c = [[o * 0.2, -4.5, 17.4], [o * 0.7, -5.0, 15.6], [o * 1.25, -5.5, 13.6], [o * 1.9, -5.9, 11.8]];
    torn(X, `sash end ${o}`, (v, u) => { const p = spline(c, clamp(u)); const w = mix(0.4, 1.0, ss(0, 0.5, u)); return add(add(p, mul([1, -0.15, 0.1 * o], (v - 0.5) * 2 * w)), [0, -0.12 * Math.cos(v * 9), 0]); }, [[0, 0.5, 0.78, 1.0, -0.12], [0.5, 1, 0.78, 1.0, 0.12]], {
      out: [0, -1, 0.1], nu: 4, nv: 8, tris: 44, ao: 0.4, paint: ({ back, v, u }) => ({ m: 'cream', s: (back ? 0.45 : 0.84) - 0.2 * saw(v * 2.4) + 0.08 * u }), skin: (v, u) => { const w = ss(0.0, 0.3, u); return [['body', 1 - w], ['bow', w]]; },
    });
  }
}

/** The scarf wound over the shoulders: a sheet from the right shoulder round the nape to the left one, its lower edge in rags. */
function drape(X) {
  bowLoops(X); bowEnds(X);
  const top = [[-5.4, -2.4, 27.6], [-4.8, 1.2, 29.2], [0, 3.4, 30.0], [4.8, 1.4, 29.4], [5.6, -2.2, 27.8]];
  const mid = [[-7.4, -2.0, 27.0], [-6.6, 3.0, 27.0], [0.4, 5.4, 26.6], [6.8, 3.4, 27.2], [7.6, -1.8, 27.2]];
  const low = [[-8.4, -1.2, 25.0], [-6.6, 4.0, 23.6], [1.0, 5.3, 21.6], [7.2, 4.4, 23.4], [8.6, -1.0, 25.0]];
  const L = lattice(top.map((_, i) => [top[i], mid[i], low[i]]));
  const w = (v, u) => Math.sin(u * 9.5 - v * 7.5 + 0.8 * Math.sin(v * 6)) * 0.62 + 0.38 * Math.sin(u * 17 + v * 11);
  const B = (v, u) => { const p = L(v, u); return add(p, mul(unit([p[0], p[1] - 0.4, 2.2]), 0.42 * w(v, u) * ss(-0.05, 0.2, u) + 0.2)); };
  torn(X, 'drape', B, [[0, 0.1, 0.6, 1.0, 0.02], [0.1, 0.24, 0.72, 1.12, 0.03], [0.24, 0.38, 0.62, 1.0, 0.04], [0.38, 0.54, 0.66, 1.2, 0.04], [0.54, 0.68, 0.7, 1.05, 0.05], [0.68, 0.8, 0.62, 1.2, 0.03], [0.8, 0.91, 0.7, 1.0, 0], [0.91, 1, 0.6, 1.05, -0.02]], {
    out: (p) => unit([p[0], p[1] - 0.4, 2.2]), tris: 112, nu: 7, nv: 16, ao: 0.6,
    paint: ({ back, v, u }) => (back ? { m: 'lining', s: 0.4 } : { m: 'cloth', s: 0.54 + 0.3 * w(v, u) }),
    skin: (v, u, p) => { const s = p[0] > 0 ? 'L' : 'R'; const k = 0.45 * ss(5.4, 8.6, Math.abs(p[0])); return [['chest', 1 - k], [`arm${s}`, k]]; },
  });
}

/** The scarf's roll round the neck. */
function cowl({ S }) {
  const pts = [[-4.6, -3.4, 26.9], [-5.6, -0.6, 28.2], [-3.4, 2.3, 29.2], [0.2, 3.3, 29.4], [3.8, 2.4, 29.2], [5.8, -0.4, 28.4], [4.7, -3.3, 27.0]];
  S.sweep('cowl', {
    pts, seg: 22, sides: 8, up: (t) => unit([0, 0.3, 1]), width: (t) => 1.45 * Math.sin(Math.PI * clamp(0.06 + 0.88 * t)) ** 0.5, thick: (t) => 1.15 * Math.sin(Math.PI * clamp(0.06 + 0.88 * t)) ** 0.5, whole: true, ao: 0.7,
    bump: (t, a) => 0.13 * Math.sin(a * 3 + t * 16), paint: ({ t, a }) => ({ m: 'cloth', s: 0.5 + 0.3 * Math.sin(a * 3 + t * 16) }), skin: (p) => trunkW(p).map(([j, w]) => [j === 'head' ? 'chest' : j, w]),
  });
}

/** The scarf's loose end, streaming off the left shoulder: rolled at the top, crimson under its lower rags, the ends hooked like smoke. */
function streamer(X) {
  const half = (u) => spline1([1.8, 3.1, 3.8, 3.7, 2.8], clamp(u));
  const w = (v, u) => Math.sin(v * 12 + u * 5.5) * 0.65 + 0.35 * Math.sin(v * 23 - u * 8);
  const B = (v, u) => {
    const c = u <= 1 ? spline(SCARF, u) : add(spline(SCARF, 1), mul(sub(spline(SCARF, 1), spline(SCARF, 0.94)), (u - 1) / 0.06));
    const y = (0.5 - v) * 2 * half(u); const roll = 1.5 * Math.sin((v - 0.15) * 3.1) * ss(0, 0.35, u);
    return add(c, [0.15 * y, -roll + 0.55 * w(v, u) * ss(0, 0.3, u) + 0.2 * y, y + 0.7 * Math.sin(u * 7.5) * ss(0.1, 0.5, u)]);
  };
  torn(X, 'scarf', B, [[0, 0.16, 0.36, 0.62, -0.3], [0.16, 0.5, 0.74, 1.24, -0.1], [0.5, 0.8, 0.68, 1.16, 0.2], [0.8, 1, 0.42, 0.82, 0.16]], {
    out: [0, -1, 0.35], tris: 290, nu: 9, nv: 22, ao: 0.55, blunt: 1.9, rag: 0.3, lift: (t, i) => (i === 0 ? [1.2 * t, 0, 2.4 * t * t] : i === 1 ? [0.8 * Math.sin(t * 4), 0, 2.6 * Math.sin(t * 2.6) * t] : i === 2 ? [-1.6 * t * t, 0, -3.4 * t ** 1.6] : [-0.8 * t * t, -0.4 * t, -2.6 * t * t]), thick: 0.24,
    paint: ({ back, v, u, i, t }) => ((i >= 3 && t > 0.02) || (back && v > 0.62) ? { m: 'lining', s: 0.46 + 0.2 * w(v, u) } : { m: 'cloth', s: 0.52 + 0.28 * w(v, u) }),
    skin: (v, u) => { const x = chainW('scarf', 3, 'chest', clamp(u), 0.95); return x; },
  });
}

function tail({ S }) {
  S.sweep('tail', {
    pts: TAIL, seg: 26, sides: 9, up: [0, 0, 1], width: (t) => spline1(TAIL_R, t), thick: (t) => spline1(TAIL_R, t), ao: 0.6, whole: true,
    bump: (t, a) => 0.02 * Math.sin(t * 60 + Math.sin(a * 2) * 2.5) * ss(0.9, 0.5, t),
    paint: ({ t, top, a }) => ({ m: 'fur', s: 0.46 + 0.16 * top + 0.2 * Math.max(0, top) ** 6 + 0.1 * Math.sin(a * 5 + t * 14) }), skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t),
  });
}

// ---- head -------------------------------------------------------------------------------------------------------------------------------

const topEdge = (x) => { const a = Math.abs(x); return a < 1.75 ? mix(2.9, 5.6, ss(0, 1.75, a) * 0.55 + 0.45 * (a / 1.75)) : mix(5.6, 2.6, clamp((a - 1.75) / 1.7) ** 0.8); };
function head(X) {
  const { S, K, R } = X; const H = HP;
  const onHead = { place: H, whole: true, skin: () => [['head', 1]] };
  // the beast under the mask: black fur
  const f = field([-5, -8, -4.6], [5, 5.6, 6], 0.17);
  f.add(ell([3.05, 3.4, 3.1], [0, 1.0, 0.8])); f.add(both(ell([1.2, 2.0, 1.8], [2.2, -0.1, -1.2])), 1.0); f.add(cone([0, -1.4, -1.2], [0, -5.7, -1.95], 1.85, 0.86), 0.9);
  f.sub(rbox([3.4, 6.2, 1.2], [0, -4.6, -3.55], 0.3), 0.2);
  S.surface('skull', f, { ...onHead, tris: 360, crease: 0.8, ao: 0.6, paint: (p, n, { cav }) => (p[2] < -2.0 && p[1] < -1 && n[2] < -0.5 ? { m: 'mouth', s: 0.42 } : { m: 'fur', s: 0.55 - 0.8 * cav }), keep: (p) => p[2] < 2.6 || p[1] > -1.4 });
  // the mask
  const m = field([-5, -8.6, -4.6], [5, 1.6, 6.6], 0.13);
  m.add(ell([3.05, 2.1, 3.9], [0, -0.95, 1.35], [[1, 0, 0], [0, 0.93, 0.37], [0, -0.37, 0.93]]));
  m.add(cone([0, -2.2, -0.4], [0, -6.5, -1.45], 1.75, 0.76), 1.1);
  m.add(cone([0, -2.7, 2.2], [0, -6.7, -0.86], 0.55, 0.46), 0.7);                                   // the bridge of the nose
  m.add(both(cone([0.62, -4.45, 0.62], [2.2, -3.15, 1.52], 0.4, 0.44)), 0.4); m.add(both(cone([2.2, -3.15, 1.52], [3.35, -1.0, 2.4], 0.44, 0.12)), 0.35);                        // the brows, up and out
  m.add(both(cone([1.35, -4.3, -1.0], [2.95, -1.5, -0.6], 0.6, 0.66)), 0.6); m.add(both(cone([2.95, -1.5, -0.6], [3.3, 0.2, -0.2], 0.66, 0.5)), 0.5);                        // cheekbones
  m.sub(both(ell([1.28, 1.0, 0.56], [EYE[0], EYE[1] - 0.25, EYE[2]], tilt(1))), 0.18);
  for (let i = 0, c = 0; c < m.n[2]; c++) for (let b = 0; b < m.n[1]; b++) for (let a = 0; a < m.n[0]; a++, i++) {
    const x = m.lo[0] + a * m.h; const y = m.lo[1] + b * m.h; const z = m.lo[2] + c * m.h; const lip = -2.12 + 0.16 * Math.max(0, y + 4.6);
    m.v[i] = Math.max(m.v[i], (z - topEdge(x)) * 0.55, lip - z, y - 0.35 + 0.35 * Math.abs(z), 0.1 - 9);
  }
  S.surface('mask', m, {
    ...onHead, tris: 2100, crease: 1.0, error: 0.012, colour: 1.0, ao: 0.4,
    paint: (p, n, { cav, ridge }) => {
      if (p[2] < -1.95 && n[2] < -0.6) return { m: 'mouth', s: 0.4 };
      return { m: 'bone', s: 0.95 - 0.62 * cav + 0.12 * (ridge - 0.25) };
    },
  });
  // what is painted on it: clean dark patches, a hair off the bone
  const mark = (name, sd, lo, hi, m0, s0, th = 0.09, tris = 200) => {
    const g = field(lo, hi, 0.085); let i = 0;
    for (let c = 0; c < g.n[2]; c++) for (let b = 0; b < g.n[1]; b++) for (let a = 0; a < g.n[0]; a++, i++) { const p = [lo[0] + a * g.h, lo[1] + b * g.h, lo[2] + c * g.h]; const e = sd(p[0], p[2], p[1]); g.v[i] = Math.max(m.at(...p) - 0.02 - th, e); }
    S.surface(name, g, { ...onHead, tris, ao: 0.2, error: 0.02, colour: 1, keep: (p) => m.at(...p) > 0.015, paint: (p, n, { ridge }) => ({ m: m0, s: s0 + 0.2 * (ridge - 0.25) }) });
  };
  const big = poly([[0.42, 0.55], [0.3, 1.5], [0.62, 2.7], [1.35, 3.9], [2.1, 4.95], [2.6, 4.5], [3.1, 3.4], [3.35, 2.75], [2.5, 2.35], [1.4, 1.55]]);
  const slash = poly([[1.02, 1.95], [1.2, 1.86], [1.9, 2.9], [2.62, 4.0], [2.42, 4.12], [1.66, 3.05]]);
  const lid = poly([[0.78, 0.28], [1.1, 0.6], [2.0, 1.06], [3.25, 1.7], [3.3, 1.2], [3.0, 0.5], [2.5, -0.1], [1.7, -0.44], [1.05, -0.46], [0.74, -0.7]]);
  mark('stripes', (x, z, y) => Math.max(big(x, z), 0.06 - slash(x, z), y - 0.1), [-0.2, -6.2, 0], [4.2, 0.6, 5.6], 'ink', 0.42, 0.18, 360);
  const socket = (x, z) => Math.min(lid(x, z), (Math.hypot(dot(tilt(1)[0], [x - EYE[0], 0, z - EYE[2]]) / 1.36, dot(tilt(1)[2], [x - EYE[0], 0, z - EYE[2]]) / 0.6) - 1) * 0.5);   // the whole hollow, its walls too
  mark('kohl L', (x, z, y) => Math.max(socket(x, z), y + 0.35), [0, -6.2, -1.2], [4.2, 0.6, 2.4], 'ink', 0.3, 0.2, 300);
  mark('kohl R', (x, z, y) => Math.max(socket(-x, z), y + 0.35), [-4.2, -6.2, -1.2], [0, 0.6, 2.4], 'ink', 0.3, 0.2, 300);
  for (const o of [1, -1]) {
    let y = -8.4; while (m.at(o * 0.4, y, -1.12) > 0 && y < 0) y += 0.02; const g = field([-0.5, -0.4, -0.4], [0.5, 0.4, 0.4], 0.07); g.add(ell([0.25, 0.14, 0.12], [0, 0, 0]));
    S.surface(`nostril ${o}`, g, { place: placeAt(H.p([o * 0.42, y + 0.02, -1.1]), [unit([0.8, o * 0.45, o * 0.42]), unit([o * -0.45, 0.88, 0]), unit([o * -0.36, -0.2, 0.9])].map((v) => H.n(v)), HEAD.k), whole: true, occludes: false, ao: 0, tris: 60, paint: () => ({ m: 'ink', s: 0.12 }), skin: () => [['head', 1]] });
  }
  // cracks on the bone side
  for (const [i, pts] of [[[-0.7, 1.6], [-1.3, 2.3], [-1.5, 3.2]], [[-1.7, 1.75], [-2.3, 2.4]]].entries()) {
    const at = pts.map(([x, z]) => { let y = -8; while (m.at(x, y, z) > 0.0 && y < 0) y += 0.03; return H.p([x, y - 0.03, z]); });
    S.sweep(`crack ${i}`, { pts: at, seg: 5, sides: 4, up: H.n([0, -1, 0]), width: (t) => 0.09 * (1 - 0.6 * t), thick: 0.05, caps: false, ao: 0, occludes: false, paint: () => ({ m: 'bone', s: 0.24 }), skin: () => [['head', 1]] });
  }
  // the eyes: the left one large and golden round a slit, the right one small and red. Stacked lenses, so every colour ends in a clean line
  for (const s of SIDES) {
    const o = sideOf(s); const r = s === 'L' ? [1.2, 0.5, 0.6] : [0.92, 0.42, 0.42]; const cut = (k) => ({ d: (x, y, z) => z - r[2] * (0.42 + 0.3 * (o * x) / r[0]) * k });
    const axes = tilt(o).map((v) => H.n(v)); const place = placeAt(H.p([o * (EYE[0] + (s === 'L' ? 0 : -0.05)), EYE[1] + 0.12, EYE[2] - 0.02]), axes, HEAD.k);
    const c = [o * 0.16, 0, -0.03];
    const layers = s === 'L'
      ? [[[0, 0, 0], r, 1, 130, () => ({ m: 'gold', s: 0.36, glow: 0.3 })], [add(c, [0, -0.17, 0]), [0.64, 0.42, 0.52], 0.86, 120, (p) => ({ m: 'gold', s: 0.95 - 0.3 * ss(0.1, 0.7, Math.hypot(p[0] - c[0], p[2] - c[2])), glow: 0.5 })], [add(c, [0, -0.27, 0]), [0.12, 0.41, 0.42], 0.7, 44, () => ({ m: 'ink', s: 0.1 })]]
      : [[[0, 0, 0], r, 1, 100, () => ({ m: 'red', s: 0.36, glow: 0.25 })], [add(c, [0, -0.13, 0]), [0.4, 0.36, 0.34], 0.86, 70, () => ({ m: 'red', s: 0.82, glow: 0.45 })]];
    for (const [i, [at, q, k, tris, paint]] of layers.entries()) {
      const g = field([-1.6, -0.9, -1], [1.6, 0.9, 1], i ? 0.065 : 0.11); g.add(ell(q, at)); g.and(cut(k), 0.06);
      S.surface(`eye ${s}${i}`, g, { place, whole: true, occludes: false, ao: 0, tris, colour: 1, error: 0.02, keep: (p) => p[1] < 0, skin: () => [[`eye${s}`, 1]], paint });
    }
  }
  // cheek spikes of bone
  for (const o of [1, -1]) for (const [i, [a, b, c, w]] of [[[2.2, -1.7, -0.5], [4.2, -0.2, 0.4], [6.0, 0.9, 1.8], 0.74], [[2.3, -1.6, -1.1], [3.9, -0.3, -1.0], [5.2, 0.5, -0.4], 0.5]].entries()) {
    S.sweep(`cheek spike ${o}${i}`, { pts: [a, b, c].map(([x, y, z]) => H.p([o * x, y, z])), seg: 7, sides: 6, up: H.n([0, -1, 0.3]), width: (t) => w * (0.7 + 0.3 * ss(0, 0.3, t)) * (1 - t ** 1.25) + 0.02, thick: (t) => w * 0.72 * (1 - t ** 1.25) + 0.02, whole: true, ao: 0.4, paint: ({ t, top }) => ({ m: 'bone', s: 0.7 + 0.2 * top + 0.12 * t }), skin: () => [['head', 1]] });
  }
  // the teeth: short, close set and pointed, two rows that bite on each other, as in a skull; only the fangs in front are long
  const lip = [[0.62, -6.62, -1.68], [1.0, -5.6, -1.76], [1.45, -4.5, -1.7], [2.0, -3.1, -1.5], [2.62, -1.4, -1.1]];
  const row = (name, line, n, joint, size) => {
    const v = []; const T = [];
    for (const o of [1, -1]) for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n; const p = spline(line, t); const h = 0.5 / n; const q0 = spline(line, t - h * 0.94); const q1 = spline(line, t + h * 0.94); const d = unit(sub(q1, q0)); const nn = unit(cross(d, [0, 0, 1])); const L = size(i, t);
      const up = [0, 0, -0.3 * Math.sign(L)]; const pt = (c, k, z) => { const w = add(c, add(mul(nn, k), [0, 0, z])); return H.p([o * w[0], w[1], w[2]]); };
      const [a, m0, b, a1, m1, b1, tip] = [pt(add(q0, up), -0.26, 0), pt(add(p, up), -0.1, 0), pt(add(q1, up), -0.26, 0), pt(q0, -0.16, L * 0.34), pt(p, 0.06, L * 0.34), pt(q1, -0.16, L * 0.34), pt(p, -0.04, L)];
      const inn = H.n([o * nn[0], nn[1], 0]);
      for (const [x, y, z, sh] of [[a, m0, m1, 0.9], [a, m1, a1, 0.9], [a1, m1, tip, 1], [m0, b, b1, 0.68], [m0, b1, m1, 0.68], [m1, b1, tip, 0.8]]) {
        let g = unit(cross(sub(y, x), sub(z, x))); const f = dot(g, inn) < 0; if (f) g = mul(g, -1); const k = v.length;
        for (const w of [x, y, z]) v.push({ p: w, n: g, m: 'bone', s: sh - (w === a || w === m0 || w === b ? 0.5 : 0), skin: [[joint, 1]] }); T.push(...(f ? [k, k + 2, k + 1] : [k, k + 1, k + 2]));
      }
    }
    K.push(name, v, T, { ao: 0.12, whole: true, occludes: false });
  };
  row('teeth', lip, 9, 'head', (i) => -[0.82, 0.92, 0.84, 1.0, 0.94, 0.98, 0.88, 0.8, 0.6][i]);
  row('front teeth', [[0.02, -7.22, -1.62], [0.3, -7.14, -1.64], [0.56, -6.86, -1.66]], 2, 'head', (i) => -[0.5, 0.6][i]);
  const fang = (name, [x, y, z], L, w, joint) => { for (const o of [1, -1]) S.sweep(`${name} ${o}`, { pts: [[0, 0, 0.35], [0.05, -0.08, 0], [0.04, -0.04, 0.6], [-0.06, 0.1, 1]].map(([a, b, c], i) => H.p([o * (x + a), y + b, z + (i ? c * L : -Math.sign(L) * -0.35)])), seg: 5, sides: 5, up: H.n([o * 0.5, -1, 0]), whole: true, ao: 0.15, width: (u) => w * (1 - 0.94 * u ** 1.5), thick: (u) => w * 0.9 * (1 - 0.94 * u ** 1.5), paint: ({ side }) => ({ m: 'bone', s: 0.98 - 0.12 * Math.abs(side) }), skin: () => [[joint, 1]] }); };
  fang('fang', [0.62, -6.78, -1.72], -1.75, 0.34, 'head');
  // the jaw
  const j = field([-3.6, -8, -5.6], [3.6, 3, -1.2], 0.15);
  j.add(cone([0, 0.4, -3.3], [0, -5.6, -3.6], 1.6, 0.8)); j.add(both(cone([2.25, 0.4, -2.6], [0.66, -5.9, -3.45], 0.76, 0.5)), 0.5);
  j.sub(rbox([3.2, 6.6, 1.0], [0, -4.6, -2.06], 0.15), 0.12); j.sub(cone([0, -0.9, -2.9], [0, -5.4, -3.15], 1.0, 0.45), 0.2);
  const onJaw = { place: H, whole: true, skin: () => [['jaw', 1]] };
  S.surface('jaw', j, { ...onJaw, tris: 480, crease: 0.6, ao: 0.4, paint: (p, n, { cav }) => (n[2] > 0.4 && Math.abs(p[0]) < 1.4 && p[1] > -6 ? { m: 'mouth', s: 0.55 } : { m: 'fur', s: 0.6 - 0.7 * cav }) });
  S.sweep('tongue', { pts: [[0, -0.6, -3.1], [0, -2.6, -2.9], [0, -4.4, -2.92], [0, -5.6, -3.1]].map((p) => H.p(p)), seg: 6, sides: 6, up: H.n([0, 0, 1]), whole: true, ao: 0.2, width: (t) => 0.72 * (1 - 0.55 * t ** 2), thick: 0.26, paint: ({ top, side }) => ({ m: 'mouth', s: 0.86 - 0.18 * (1 - Math.abs(side)) - (top < 0 ? 0.3 : 0) }), skin: () => [['jaw', 1]] });
  const low = [[0.5, -6.0, -3.2], [0.92, -5.1, -3.18], [1.3, -4.3, -3.12], [1.78, -3.0, -2.94], [2.35, -1.5, -2.58]];
  row('low teeth', low, 8, 'jaw', (i) => [0.66, 0.74, 0.7, 0.8, 0.74, 0.76, 0.66, 0.54][i]);
  row('low front teeth', [[0.02, -6.55, -3.18], [0.26, -6.46, -3.18], [0.46, -6.25, -3.2]], 2, 'jaw', (i) => [0.42, 0.48][i]);
  fang('low fang', [0.52, -6.2, -3.2], 1.15, 0.25, 'jaw');
  // fur: a tuft on the chin, a dark ruff behind the mask's cheeks
  for (const [i, [x, y, z, dx, dy, dz, L]] of [[0, -5.4, -4.0, 0, 0.3, -1, 2.0], [0.7, -4.6, -4.1, 0.25, 0.4, -1, 1.9], [-0.7, -4.6, -4.1, -0.25, 0.4, -1, 1.9]].entries()) flameLock(S, `chin ${i}`, { root: H.p([x, y, z]), dir: H.n(unit([dx, dy, dz])), end: H.n(unit([dx, dy + 0.6, dz])), out: H.n(across([dx, -1, 0], unit([dx, dy, dz]))), L, W: 0.6, full: 1.25, m: 'fur', base: 0.45, tone: -0.2, seg: 5, skin: () => [['jaw', 1]] });
  for (const o of [1, -1]) for (let i = 0; i < 5; i++) {
    const t = i / 4; const r = [o * mix(3.0, 2.0, t), mix(-0.2, -0.9, t), mix(0.4, -3.0, t)]; const d = unit([o * mix(1, 0.45, t), 0.75, mix(0.12, -0.75, t)]);
    flameClump(S, `ruff ${o}${i}`, { root: H.p(r), dir: H.n(d), end: H.n(unit(add(d, [0, 0.35, -0.12]))), out: H.n(across([o * 0.4, -1, 0.3], d)), L: 3.2 + 1.0 * R(), W: 0.86, T: 0.3, full: 1.15, m: 'fur', base: 0.42, tone: -0.2, seg: 4, skin: () => [['head', 1]] }, R, 2);
  }
  ears(X);
}

function ears({ K }) {
  const H = HP;
  for (const s of SIDES) {
    const o = sideOf(s); const root = [2.25, 0.5, 2.7]; const c = [[2.25, 0.5, 2.7], [3.05, 0.8, 5.2], [4.05, 1.1, 7.8], [5.5, 1.0, 10.6]];
    const at = (u, v) => {
      const p = spline(c, v); const a = (u - 0.5) * 2; const w = 1.5 * (1 - v ** 1.7) ** 0.8 * (0.8 + 0.5 * ss(0, 0.3, v)) + 0.015; const cup = 1.0 * (1 - v);
      const x = unit([0.86, -0.42, -0.24]); const y = unit([-0.42, -0.9, 0.1]);          // across the ear, and out of its opening
      const q = add(add(p, mul(x, a * w)), mul(y, cup * (a * a - 0.4) * 0.9)); return H.p([o * q[0], q[1], q[2]]);
    };
    K.sheet(`ear ${s}`, {
      nu: 10, nv: 14, at, tris: 210, thick: (u, v) => 0.5 * (1 - 0.7 * v), rim: 0.2, whole: true, ao: 0.45, colour: 1, error: 0.01, out: H.n([o * -0.42, -0.9, 0.1]),
      paint: ({ u, v, back }) => { const a = Math.abs(u - 0.5) * 2; return back ? { m: 'fur', s: 0.6 - 0.2 * a } : a > 0.7 || v > 0.84 ? { m: 'fur', s: 0.6 } : { m: 'lining', s: 0.34 + 0.5 * a * (1 - 0.6 * v) }; },
      skin: (p) => { const w = ss(0, 1.6, dot(sub(p, H.p([o * root[0], root[1], root[2]])), H.n([0, 0, 1]))); return [['head', 1 - w], [`ear${s}`, w]]; },
    });
  }
}

function mane({ S, R }) {
  const H = HP; const jit = (a) => (R() * 2 - 1) * a;
  // root on the skull, direction, end direction, length, width, tone. All of it is blown a little to its left, as in the art; the rows at the back
  // part over and under the cleaver that lies behind the head.
  const rows = [
    [[-1.6, -0.9, 3.7], [-0.35, 0.05, 1], [-0.2, 0.8, 0.85], 5.0, 0.95, 0.06], [[-0.6, -1.4, 4.1], [-0.05, -0.1, 1], [0.35, 0.65, 1], 6.6, 1.05, 0.1], [[0.7, -1.3, 4.1], [0.3, -0.05, 1], [0.7, 0.8, 0.75], 7.2, 1.1, 0.1], [[1.7, -0.8, 3.6], [0.6, 0.1, 0.9], [0.95, 0.9, 0.45], 5.6, 1.0, 0.06],
    [[-1.3, 0.6, 4.0], [-0.25, 0.35, 1], [0.0, 1, 0.9], 6.8, 1.15, 0.03], [[0.2, 0.4, 4.3], [0.1, 0.3, 1], [0.5, 0.85, 1], 7.8, 1.2, 0.05], [[1.5, 0.6, 3.9], [0.5, 0.45, 0.95], [0.85, 1, 0.55], 7.0, 1.15, 0.03],
    [[-1.9, 2.0, 3.1], [-0.4, 0.6, 1.0], [-0.35, 0.9, 0.9], 5.8, 1.2, 0], [[0, 2.3, 3.5], [0.05, 0.75, 0.95], [0.3, 1, 0.75], 7.4, 1.25, 0], [[2.0, 2.0, 3.1], [0.5, 0.75, 0.85], [0.7, 1, 0.5], 6.8, 1.2, 0],
    [[-2.8, 2.2, 1.5], [-0.8, 0.7, 0.25], [-0.75, 0.8, -0.25], 5.4, 1.1, -0.04], [[2.8, 2.2, 1.5], [0.85, 0.7, 0.3], [0.9, 0.75, -0.1], 6.0, 1.1, -0.04],
    [[-1.7, 3.1, 2.4], [-0.35, 0.75, -0.35], [-0.25, 0.25, -1], 6.2, 1.35, -0.06], [[0.2, 3.5, 2.6], [0.05, 0.75, -0.4], [0.1, 0.25, -1], 6.8, 1.45, -0.06], [[1.8, 3.1, 2.4], [0.4, 0.75, -0.35], [0.4, 0.25, -1], 6.4, 1.35, -0.06],
    [[-2.6, 2.9, -0.4], [-0.5, 0.7, -0.6], [-0.4, 0.3, -1], 5.2, 1.1, -0.14], [[2.6, 2.9, -0.4], [0.55, 0.7, -0.6], [0.55, 0.3, -1], 5.6, 1.1, -0.14], [[-0.9, 3.9, -0.9], [-0.1, 0.7, -0.7], [-0.1, 0.2, -1], 5.6, 1.2, -0.16], [[1.0, 3.9, -0.9], [0.15, 0.7, -0.7], [0.25, 0.2, -1], 5.8, 1.2, -0.16],
  ];
  for (const [[x, y, z], d, e, L, W, tone] of rows) {
    const dir = unit(d); const out = across(unit([x * 0.4, y * 0.35, z * 0.5 + 0.6]), dir);
    const u = ss(1.5, 3.6, z); const b = ss(1.4, -0.6, z);
    flameClump(S, 'mane', { root: H.p([x, y, z]), dir: H.n(dir), end: H.n(unit(e)), out: H.n(out), hook: H.n([jit(0.4), 0.1, 0.5 * u + 0.25]), L, W, T: 0.3, full: 1.15, m: 'orange', base: 0.44, streak: 0.24, tone: tone - 0.03, seg: 7, skin: (p) => { const k = 0.85 * ss(0.6, 3.6, len(sub(p, H.p([x, y, z])))); return [['head', 1 - k], ['crest', k * u], ['mane1', k * (1 - u) * (1 - 0.6 * b)], ['mane2', k * (1 - u) * 0.6 * b]]; } }, R, z > 2.9 ? 3 : 2);
  }
  // the sides: spikes that stand out behind the cheeks and the ears
  for (const o of [1, -1]) for (const [y, z, dx, dy, dz, L] of [[1.2, 2.4, 1, 0.5, 0.42, 3.6], [1.6, 1.0, 1, 0.55, 0.1, 4.4], [1.7, -0.5, 0.95, 0.6, -0.25, 4.4], [1.6, -1.9, 0.75, 0.6, -0.7, 4.0]]) {
    const d = unit([o * dx + jit(0.08), dy, dz + jit(0.08)]);
    flameClump(S, 'mane side', { root: H.p([o * 2.6, y, z]), dir: H.n(d), end: H.n(unit(add(d, [0, 0.25, 0.1 + jit(0.15)]))), out: H.n(across([0, -0.8, 0.5], d)), hook: [0, 0, 0.35], L: L * (0.85 + 0.3 * R()), W: 1.1, T: 0.32, full: 1.15, m: 'orange', base: 0.44, streak: 0.24, tone: 0.0 - 0.05 * R() + (z < 0 ? -0.08 : 0.02), seg: 6, skin: (p) => { const k = 0.7 * ss(0.8, 3.6, len(sub(p, H.p([o * 2.6, y, z])))); return [['head', 1 - k], ['mane1', k]]; } }, R, 2);
  }
  // the widow's peak, laid on the mask between its two points
  for (const [a, b, c, w] of [[[0.1, -1.2, 4.9], [0, -2.95, 3.95], [-0.05, -4.35, 1.55], 0.78], [[-0.9, -1.1, 4.9], [-0.7, -2.6, 4.2], [-0.42, -3.75, 2.7], 0.74], [[1.0, -1.1, 4.9], [0.75, -2.6, 4.2], [0.42, -3.75, 2.7], 0.74]]) S.sweep('peak', {
    pts: [a, b, lerp3(b, c, 0.55), c].map((q) => H.p(add(q, [0, -0.14, 0.05]))), seg: 7, sides: 5, up: H.n([0, -0.8, 0.6]), round: 0.5, ao: 0.3, whole: true, width: (t) => w * (0.7 + 0.3 * ss(0, 0.35, t)) * (1 - ss(0.25, 1, t) ** 1.1) + 0.02, thick: (t) => 0.42 * (1 - 0.75 * t),
    paint: ({ t, top, side }) => ({ m: 'orange', s: 0.8 + 0.08 * top - 0.22 * Math.abs(side) - 0.12 * (1 - ss(0, 0.3, t)) }), skin: () => [['head', 1]],
  });
  // down the nape and over the scarf
  const cap = field([-4.4, -2.5, -3.6], [4.4, 5, 5], 0.24); cap.add(ell([3.05, 3.4, 3.3], [0, 1.15, 0.85]));
  S.surface('scalp', cap, { place: H, tris: 150, whole: true, ao: 0.5, keep: (p) => p[1] > -1.6 && (p[2] > 1.8 || p[1] > 1.2), paint: () => ({ m: 'orange', s: 0.24 }), skin: () => [['head', 1]] });
}

// ---- the cleaver ------------------------------------------------------------------------------------------------------------------------

/** The blade's outline in its own frame at v: 0 the black spine .. 1 the white edge; u 0 the heel .. 1 the point. */
const BU = [0, 0.03, 0.065, 0.12, 0.2, 0.32, 0.45, 0.58, 0.7, 0.8, 0.88, 0.94, 0.98, 1];
const heelS = (w) => (w > 0 ? spline1([3.9, 4.35, 4.2, 3.4, 1.9], clamp(w / 4.9)) : mix(3.9, 3.0, clamp(-w / 3.3)));
const spineW = (s) => -1.25 - 0.1 * ss(6, 16, s) - 2.0 * ss(4.8, 3.2, s) + 0.5 * Math.exp(-(((s - 5.6) / 0.8) ** 2)) + 0.45 * ss(24, 35, s);
const edgeW = (s) => spline1([4.9, 4.3, 4.1, 4.2, 4.35, 4.4, 4.3, 3.95, 3.3, 2.3, 0.95, -0.9], clamp((s - 1.9) / 33.3));
function cleaver({ S, K }) {
  const P = placeAt(GRIP.at, [GRIP.d, GRIP.e, GRIP.n]); const skin = [['blade', 1]];
  const TIP = BLADE.tip[0];
  // rows across: spine edge, spine flat, middle, the line where black meets white, the bevel, the edge
  const rows = [0, 0.1, 0.34, 0.47, 0.74, 1];
  const thick = [0.16, 0.42, 0.44, 0.4, 0.2, 0.012];
  const point = (i, j) => {
    const u = BU[j]; const s1 = mix(3.6, TIP, u); const a = spineW(s1); const b = edgeW(s1); const v = rows[i] + (i === 3 ? 0.05 * ss(0.5, 0.95, u) : 0);
    if (j === 0) { const w = mix(spineW(3.0) - 0.0, 4.9, v); return [heelS(w), w]; }
    if (u < 0.1) { const w0 = mix(spineW(3.0), 4.9, v); const w = mix(a, b, v); return [mix(heelS(w0), s1, 1) + 0 * w0, w]; }
    return [s1, mix(a, b, v)];
  };
  const v = []; const T = [];
  const tri = (a, b, c, m, s, glow = 0) => { const n = unit(cross(sub(b, a), sub(c, a))); const o = v.length; for (const p of [a, b, c]) v.push({ p: P.p(p), n: P.n(n), m, s, glow, skin }); T.push(o, o + 1, o + 2); };
  const quad = (a, b, c, d, m, s) => { tri(a, b, c, m, s); tri(a, c, d, m, s); };
  for (const f of [1, -1]) for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < BU.length - 1; j++) {
    const q = (a, b) => { const [s, w] = point(a, b); const taper = 1 - 0.75 * ss(0.8, 1, BU[b]); return [s, w, f * thick[a] * taper]; };
    const c = [q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)]; const quads = f > 0 ? c : [c[0], c[3], c[2], c[1]];
    // sheens: slanting bands of light across the flat, as the pixel art cuts them
    const band = Math.sin((c[0][0] + c[0][1] * 1.1) * 0.52 + 0.8);
    const m = i === 0 ? 'blood' : i < 3 ? 'flat' : 'steel';
    const shade = m === 'blood' ? 0.62 : m === 'flat' ? 0.5 + 0.28 * (band > 0.35 ? 1 : 0) + (i === 1 ? -0.1 : 0) : i === 3 ? 0.76 + 0.16 * (band > 0.1 ? 1 : 0) : 1 - 0.1 * (band < -0.4 ? 1 : 0);
    quad(...quads, m, shade);
  }
  // the heel's end face, the spine's back
  for (let i = 0; i < rows.length - 1; i++) { const a = point(i, 0); const b = point(i + 1, 0); const h = thick[i]; const k = thick[i + 1]; quad([...a, -h], [...a, h], [...b, k], [...b, -k], i > 2 ? 'steel' : 'flat', i > 2 ? 0.45 : 0.3); }
  for (let j = 0; j < BU.length - 1; j++) { const a = point(0, j); const b = point(0, j + 1); const t = (q) => thick[0] * (1 - 0.75 * ss(0.8, 1, BU[q])); quad([...a, -t(j)], [...b, -t(j + 1)], [...b, t(j + 1)], [...a, t(j)], 'blood', 0.8); }
  K.push('cleaver', v, T, { ao: 0, whole: true, occludes: false });
  // the grip: cloth wound tight, a collar where the tang goes in, a knot at the pommel
  const at = (x) => P.p([x, 0, 0]); const G = { whole: true, occludes: false, skin: () => skin };
  const turns = 13;
  S.sweep('grip', {
    pts: [BLADE.pommel[0], -5, -2, 1, 4.1].map(at), seg: 40, sides: 7, up: GRIP.e, ao: 0.1, width: () => 0.66, thick: 0.78, ...G,
    bump: (t, a) => { const x = t * turns + (0.32 * Math.abs(((a / Math.PI) % 2) - 1)); const f = x - Math.floor(x); return 0.17 * ss(0, 0.22, f) * (1 - 0.55 * ss(0.3, 1, f)); },
    paint: ({ t, a }) => { const x = t * turns + (0.32 * Math.abs(((a / Math.PI) % 2) - 1)); const f = x - Math.floor(x); return { m: 'cream', s: 0.34 + 0.6 * ss(0, 0.25, f) - 0.16 * ss(0.5, 1, f) }; },
  });
  S.sweep('pommel', { pts: [-8.5, -8.0, -7.3, -6.9].map(at), seg: 5, sides: 7, up: GRIP.e, ao: 0.1, width: (t) => spline1([0.7, 0.98, 0.98, 0.72], t), thick: (t) => spline1([0.78, 1.06, 1.06, 0.8], t), paint: ({ t, a }) => ({ m: 'cream', s: 0.72 + 0.16 * Math.sin(a * 2 + t * 5) }), ...G });
}

// ---- chains and fire --------------------------------------------------------------------------------------------------------------------

/** One link: an oval ring at c, long along d, lying in the plane of d and `side`. */
function link({ S }, name, c, d, side, { L = 1.1, W = 0.68, r = 0.235, m = 'chain', glow = 0.42, skin, seg = 7, hot = 0 }) {
  const n = seg; const pts = Array.from({ length: n + 3 }, (_, q) => { const g = ((q - 1) / n) * 2 * Math.PI; const x = Math.cos(g); const y = Math.sin(g); return add(c, add(mul(d, L * Math.sign(x) * Math.abs(x) ** 0.8), mul(side, W * Math.sign(y) * Math.abs(y) ** 0.8))); });
  S.sweep(name, { pts: pts.slice(1, n + 2), seg: n, sides: 3, up: cross(d, side), width: () => r * 1.06, ao: 0.25, caps: false, whole: true, occludes: false, paint: ({ a, t }) => ({ m, s: 0.62 + 0.3 * Math.sin(a) + 0.08 * Math.sin(t * 12) + hot, glow: glow * (0.55 + 0.45 * Math.max(0, Math.sin(a))) }), skin });
}
/** Links threaded along a curve; `up(u, c)` the side they lie flat against, every other one stands on edge. */
function chainOn(X, name, path, { pitch = 1.66, up, skin, from = 0, to = 1, ...o }) {
  const N = 80; const pts = Array.from({ length: N + 1 }, (_, i) => path(mix(from, to, i / N))); const at = [0]; for (let i = 1; i <= N; i++) at.push(at[i - 1] + len(sub(pts[i], pts[i - 1])));
  const n = Math.max(1, Math.round(at[N] / pitch)); const uOf = (x) => { let i = 0; while (i < N - 1 && at[i + 1] < x) i++; return (i + (x - at[i]) / (at[i + 1] - at[i] || 1)) / N; };
  for (let i = 0; i < n; i++) {
    const u = uOf(((i + 0.5) / n) * at[N]); const v = mix(from, to, u); const c = path(v); const d = unit(sub(path(Math.min(1, v + 0.01)), path(Math.max(0, v - 0.01)))); const f = across(up(v, c), d); const x = cross(d, f);
    const side = unit(add(mul(x, i % 2 ? 0.45 : 1), mul(f, i % 2 ? 0.9 : 0.25)));
    link(X, `${name}.${i}`, c, d, side, { skin: () => skin(v, c), ...o });
  }
}
/** A flame: licks that leave `at` along `dir` in S-curves and end in points, blended at the root. */
function flame({ S, R }, name, at, dir, H, W, n, joint, { up = [0, 0, 1] } = {}) {
  const b = across([0.4, 1, 0.1], dir); const c = cross(dir, b);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.7; const k = i === 0 ? 1 : 0.5 + 0.32 * R(); const o = add(mul(b, Math.cos(a) * W * (i ? 0.7 : 0)), mul(c, Math.sin(a) * W * (i ? 0.7 : 0)));
    const e = unit(add(mul(dir, 1), add(mul(up, 0.35), mul(o, i ? 0.75 / W : 0)))); const sw = mul(c, 0.09 * H * (i % 2 ? 1 : -1) * k); const pt = (h, q) => add(add(add(at, mul(o, 1 - 0.3 * h)), mul(e, H * h * k)), mul(sw, q));
    const w = (t) => W * k * (0.55 + 0.45 * ss(0, 0.22, t)) * (1 - ss(0.12, 1, t) ** 0.9) + 0.008;
    S.sweep(`${name} ${i}`, {
      pts: [sub(add(at, o), mul(dir, 0.5)), pt(0.25, 0.5), pt(0.5, 1), pt(0.75, -0.2), pt(1.05, 0.7)], seg: 8, sides: 4, up: b, width: w, thick: (t) => 0.8 * w(t),
      ao: 0, whole: true, occludes: false, paint: ({ t }) => ({ m: 'fire', s: 0.95 - 0.8 * t, glow: 0.45 }), skin: () => (Array.isArray(joint) ? joint : [[joint, 1]]),
    });
  }
}
/** A ring round `c` in the plane of x and y (they carry its radii); a0 .. a1 in turns. */
const ring = (c, x, y) => (u) => add(c, add(mul(x, Math.cos(u * 2 * Math.PI)), mul(y, Math.sin(u * 2 * Math.PI))));

export const CHAIN = {};
{
  const at = [[0, -6.0, 25.2], [3.7, -4.9, 26.4], [6.4, -1.5, 28.8], [5.5, 2.2, 30.3], [2.3, 4.5, 30.4], [-1.5, 4.7, 30.0], [-4.8, 2.7, 29.2], [-6.4, -1.3, 28.0], [-3.9, -4.8, 26.3]];
  const loop = [...at.slice(-2), ...at, ...at.slice(0, 2)];
  CHAIN.collar = (u) => spline(loop, (2 + (((u % 1) + 1) % 1) * at.length) / (loop.length - 1));
  CHAIN.end = [CHAIN.collar(0.32), [7.4, 1.8, 31.0], [9.2, 1.9, 31.6], [10.9, 1.9, 33.2]];
}
const fx = (s) => unit(sub(J.wrist[s], J.elbow[s]));
CHAIN.wrist = Object.fromEntries(SIDES.map((s) => {
  const d = fx(s); const a = across([0, -1, 0], d); const b = cross(d, a); const c = lerp3(J.elbow[s], J.wrist[s], 0.86);
  const down = s === 'R' ? unit([-0.35, -0.55, -1]) : unit([0.9, -0.2, 0.3]);
  return [s, { tight: ring(c, mul(a, 1.75), mul(b, 1.75)), loose: s === 'R'
    ? ring(add(c, mul(down, 1.9)), mul(unit([-0.62, -0.55, 0.42]), 2.6), mul(unit([0.1, -0.2, -1]), 2.9))
    : ring(add(lerp3(J.elbow.L, J.wrist.L, 0.46), [0.5, 0, 0]), mul(across([1, -0.1, 0.2], d), 2.75), mul(across([0, -1, 0.12], d), 2.1)) }];
}));
J.chainN = CHAIN.end[0]; J.chainR = CHAIN.wrist.R.tight(0.25); J.chainL = CHAIN.wrist.L.loose(0);

function chains(X) {
  // the collar: lies on the breast, climbs over the shoulders
  chainOn(X, 'collar', CHAIN.collar, { from: 0.0, to: 1.0, up: (u, c) => sub(c, [0, 0.6, 26]), skin: (u, c) => trunkW(c).map(([j, w]) => [j === 'head' ? 'chest' : j, w]) });
  chainOn(X, 'collar end', (u) => spline(CHAIN.end, u), { from: 0.1, up: () => [0, -1, 0.3], skin: (u) => { const w = ss(0, 0.35, u); return [['chest', 1 - w], ['chainN', w]]; }, hot: 0.06 });
  flame(X, 'flame collar', CHAIN.end[3], unit([0.55, 0.05, 0.85]), 6.2, 1.0, 4, 'chainN');
  for (const [i, u] of [0.86, 0.94, 0.04, 0.13].entries()) flame(X, `flame lick${i}`, CHAIN.collar(u), unit([0.25, -0.2, 1]), 1.7 + 0.5 * (i % 2), 0.36, 1, 'chest');
  // the wrists
  for (const s of SIDES) {
    const w = CHAIN.wrist[s]; const d = fx(s); const c = lerp3(J.elbow[s], J.wrist[s], 0.86);
    chainOn(X, `cuff ${s}`, w.tight, { up: (u, p) => sub(p, c), pitch: 1.6, skin: () => [[`fore${s}`, 1]] });
    chainOn(X, `loop ${s}`, w.loose, { up: s === 'R' ? () => [0.7, -0.7, 0] : (u, p) => add(sub(p, lerp3(J.elbow.L, J.wrist.L, 0.46)), mul(d, -1.5)), skin: () => [[s === 'R' ? 'chainR' : 'foreL', 1]] });
  }
  flame(X, 'flame wristL', add(J.chainL, [0.5, 0, 0.3]), unit([0.5, 0.1, 0.9]), 5.2, 0.85, 3, 'chainL');
  flame(X, 'flame wristR', CHAIN.wrist.R.loose(0.02), unit([-0.35, -0.1, 1]), 2.4, 0.42, 2, 'chainR');
  // the tail's: two turns round it and a hook in the air
  const T = (u) => spline(TAIL, u); const coil = (u) => { const t = mix(0.34, 0.86, u); const d = unit(sub(T(t + 0.01), T(t - 0.01))); const a = across([0, -1, 0.3], d); const b = cross(d, a); const r = spline1(TAIL_R, t) + 0.45 + 1.1 * ss(0.55, 1, u); const g = u * 2 * Math.PI * 2.6 + 1.2; return add(T(t), add(mul(a, Math.cos(g) * r), mul(b, Math.sin(g) * r))); };
  chainOn(X, 'coil', coil, { pitch: 1.85, L: 1.22, up: (u, p) => sub(p, T(mix(0.34, 0.86, u))), skin: (u) => chainW('tail', TAIL_JOINTS, 'body', mix(0.34, 0.86, u)) });
  flame(X, 'flame tail', coil(1), unit([0.2, 0, 1]), 2.8, 0.5, 2, chainW('tail', TAIL_JOINTS, 'body', 0.86));
  // the pommel's: cold, dark, broken off
  const pm = [J.pommel[0], add(J.pommel[0], [-0.5, -0.2, -2.0]), add(J.pommel[0], [-0.3, -0.1, -4.6]), add(J.pommel[0], [0.8, 0, -7.0])];
  chainOn(X, 'broken', (u) => spline(pm, u), { up: () => [0.4, -1, 0], pitch: 1.42, m: 'iron', glow: 0, skin: (u) => { const w = ss(0.3, 0.6, u); return [['pommel1', 1 - w], ['pommel2', w]]; } });
}

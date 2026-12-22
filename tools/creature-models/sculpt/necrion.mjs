// Necrion (legendary, the Soul of the trio): a crowned flame spirit in a dead king's armour, still chained to its rings.
//
// From the sprite: a long slate mask with glowing slanted eyes, a ridge down to a blunt muzzle and gold along the cheeks;
// a three-pointed gold crown with a cyan gem; cyan flame for hair, two tall tongues hooking outwards and wisps at the
// cheeks; a high collar, gold-rimmed pauldrons with a round gem on each breast; an open cage of ribs round a glowing
// diamond, a bare cyan spine; spirit arms in slate bracers with broad gold cuffs, clawed hands held out palms up; a belt
// with a gem and long gold-rimmed tassets over a ragged wisp of a body that trails to its left; four gold rings, each
// with a ribbon of flame through it, chained to the pauldrons, and the cuffs chained to the belt. The back: a slate
// plate, a gem the upper ribbons spring from. It hovers (GROUND lies under the wisp).
//
// Nearly all of it is sweeps: plate() is a rimmed blade of armour, flame() a tongue of spirit fire.
import { DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { pastBend } from './lib/parts.mjs';

const RAMPS = {
  flame: [[0, '#1c5058'], [0.2, '#3c7f8a'], [0.42, '#5cb4be'], [0.6, '#7edbe0'], [0.78, '#a6f2f0'], [0.92, '#d2fffb'], [1, '#f6fffe']],
  slate: [[0, '#0b0b14'], [0.25, '#252536'], [0.48, '#434258'], [0.7, '#676582'], [0.88, '#9492ae'], [1, '#c4c6dc']],
  gold: [[0, '#3c2408'], [0.28, '#7f5820'], [0.55, '#c99a44'], [0.8, '#f2d27c'], [1, '#fff4c4']],
  bone: [[0, '#10242c'], [0.3, '#2f525c'], [0.55, '#5f949c'], [0.8, '#a4dce0'], [1, '#e2ffff']],
  gem: [[0, '#0a5a70'], [0.4, '#14a4c0'], [0.75, '#48e0ec'], [1, '#c8ffff']],
  void: [[0, '#05090e'], [0.5, '#12303a'], [1, '#2c7c88']],
};
export const GROUND = -1.4;

const mir = (p) => [-p[0], p[1], p[2]];
const LR = (p) => ({ L: p, R: mir(p) });
export const J = {
  body: [0, 0.7, 16.2], chest: [0, 0.7, 19.6], head: [0, 0.2, 27.0],
  shoulder: LR([5.0, 0.4, 24.0]), elbow: LR([8.3, 0.2, 19.9]), wrist: LR([11.7, -1.6, 16.6]),
  core: [0, -2.5, 22.2],
  hair: LR([2.6, 1.2, 31.4]), hair2: LR([4.9, 1.2, 35.0]), plume: [0, 1.8, 33.6],
  front: [0, -2.6, 16.2], side: LR([2.8, -0.6, 16.2]), backT: [0, 3.0, 16.2],
};
export const HEAD = { at: [0, -2.2, 30.6], pitch: 2, k: 1.04 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
J.eye = LR(headPlace.p([1.62, -2.1, 0.55]));

/** The left hand's own frame: the way its fingers point and the back of the hand (it is held palm up). */
export const HAND = { z: unit([0.86, -0.5, 0.16]) }; HAND.y = across([0.1, 0.2, -1], HAND.z);
{ const at = add(J.wrist.L, mul(unit(sub(J.wrist.L, J.elbow.L)), 0.9)); J.claw = LR(add(at, mul(HAND.z, 2.6))); }
/** The rings: centre and axis (left side). */
export const RINGS = { U: { at: [11.9, 0.0, 33.0], ax: unit([0.56, -0.66, 0.5]), R: 3.25 }, M: { at: [14.7, 0.0, 22.6], ax: unit([0.76, -0.62, -0.12]), R: 3.1 } };
J.ringU = LR(RINGS.U.at); J.ringM = LR(RINGS.M.at);
/** The ribbons of flame (left side); two joints each. */
export const RIBBONS = {
  U: [[0.7, 3.6, 23.6], [3.4, 4.0, 26.6], [7.2, 2.2, 30.6], [11.4, 0.5, 32.6], [14.4, 0.2, 33.8], [15.6, 0.4, 35.6], [14.9, 0.6, 37.2], [16.9, 0.6, 38.8]],
  M: [[3.4, 1.4, 23.4], [6.8, 1.6, 21.6], [10.6, 0.9, 21.4], [14.4, 0.2, 22.4], [17.4, 0.2, 23.4], [18.9, 0.4, 25.4], [17.8, 0.6, 27.4], [19.0, 0.6, 29.6]],
  D: [[3.2, 1.6, 22.4], [4.6, 2.4, 17.6], [7.2, 2.8, 13.2], [11.2, 2.4, 11.6], [14.8, 2.0, 10.0], [16.6, 1.8, 7.0], [17.2, 1.6, 4.0]],
};
for (const k of ['U', 'M', 'D']) { J[`rib${k}1`] = LR(spline(RIBBONS[k], 0.05)); J[`rib${k}2`] = LR(spline(RIBBONS[k], 0.5)); }
export const TAIL = [[0, 0.8, 15.4], [0.2, 1.4, 11.0], [0.9, 2.2, 7.4], [2.6, 3.0, 4.2], [5.8, 3.6, 2.0]];
export const TAIL_JOINTS = 4;
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, i / TAIL_JOINTS));

const RIGHT = placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]);
const then = (A, B) => ({ p: (v) => B.p(A.p(v)), n: (v) => B.n(A.n(v)), mirrored: A.mirrored !== B.mirrored });
const SIDES = [['L', 1], ['R', -1]];
const one = (j) => () => [[j, 1]];

// ---- the pieces ----------------------------------------------------------------------------------------------------------

/** A blade of armour along pts, `w(t)` wide, its rim edged in gold. */
function plate(S, name, pts, w, t, up, skin, { seg = 10, rim = 0.2, tone = 0, bow = 0.5 } = {}) {
  S.sweep(name, {
    pts, seg, sides: 8, up: (u, tan) => across(up, tan), round: bow, ao: 0.5, width: w, thick: (u, sa) => t * (sa > 0 ? 1 : 0.45), caps: false,
    paint: ({ side, top, t: u }) => ({ m: 'slate', s: 0.5 + tone + 0.2 * ss(0.5, 0, Math.abs(side)) + 0.1 * Math.sin(u * 5) - (top < -0.2 ? 0.28 : 0) }), skin,
  });
  if (!rim) return;
  // the rim runs down one edge, round the point and back up the other
  const edge = (u, k) => { const e = 0.01; const c = spline(pts, u); const tan = unit(sub(spline(pts, Math.min(1, u + e)), spline(pts, Math.max(0, u - e)))); const U = across(up, tan); return add(c, mul(cross(tan, U), k * (w(u) + rim * 0.15))); };
  const N = seg;
  const run = [...Array.from({ length: N + 1 }, (_, i) => edge(i / N, 1)), ...Array.from({ length: N }, (_, i) => edge(1 - (i + 1) / N, -1))];
  S.sweep(`${name} rim`, { pts: run, seg: 2 * N, sides: 4, up: (u, tan) => across(up, tan), width: () => rim, thick: rim * 1.25, ao: 0.35, caps: false, paint: ({ top }) => ({ m: 'gold', s: 0.6 + 0.26 * top }), skin });
}
/** A widening and pointed profile: `a` at the root, 1 at `m`, 0 at the tip. */
const leaf = (W, a = 0.6, m = 0.35, p = 1.4) => (t) => W * (t < m ? mix(a, 1, ss(0, m, t)) : 1 - ((t - m) / (1 - m)) ** p) + 0.02;

/** A tongue of spirit fire: pale down the middle, teal at its edges and its root. */
function flame(S, name, pts, w, skin, { up = [0, -1, 0], seg = 12, thick = 0.5, tone = 0, sides = 8, root = 0.12, glow = 0.1 } = {}) {
  S.sweep(name, {
    pts, seg, sides, up: (u, tan) => across(up, tan), round: 0.6, ao: 0.28, caps: false, width: w, thick: (t) => w(t) * thick,
    // a white-hot streak wandering down the middle, teal at the edges
    paint: ({ t, side, top }) => { const x = side + 0.34 * Math.sin(t * 8 + pts[0][2]); return { m: 'flame', s: 0.98 + tone - 0.62 * Math.min(1, Math.abs(x)) ** 1.1 - 0.22 * ss(0.75, 1, Math.abs(side)) - 0.3 * ss(root, 0, t) - 0.2 * ss(0.8, 1, t) + 0.05 * top, glow: glow * (1 - Math.abs(side)) }; }, skin,
  });
}
function ring(S, name, c, ax, R, w, t, skin, seg = 26) {
  const z = unit(ax); const x = across(Math.abs(z[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], z); const y = cross(z, x);
  const at = (a) => add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); const N = 24;
  const ang = (u) => ((u * (N + 2) - 1) / N) * 2 * Math.PI;   // a step over at both ends, so the seam does not show
  S.sweep(name, {
    pts: Array.from({ length: N + 3 }, (_, i) => add(c, mul(at(((i - 1) / N) * 2 * Math.PI), R))), ease: (u) => (1 + u * N) / (N + 2), seg, sides: seg > 20 ? 8 : 6, up: (u) => at(ang(u)), width: () => w, thick: t, caps: false, ao: 0.35, whole: true,
    paint: ({ top, side, t: u }) => ({ m: 'gold', s: 0.6 - 0.16 * top + 0.16 * Math.abs(side) + 0.14 * Math.sin(u * 12.6 + 1) }), skin,
  });
}
/** Links hung from a to b with `sag`; each keeps its shape and follows both ends by its share of the way. */
export function chain(S, name, a, b, sag, n, ja, jb, k = 0.62) {
  const at = (u) => add(lerp3(a, b, u), mul(sag, Math.sin(Math.PI * u)));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n; const c = at(u); const d = unit(sub(at(Math.min(1, u + 0.04)), at(Math.max(0, u - 0.04)))); const f = across(i % 2 ? [0, 0, 1] : [0, 1, 0.2], d); const x = cross(d, f);
    const pts = Array.from({ length: 9 }, (_, q) => { const g = (q / 8) * 2 * Math.PI; return add(c, add(mul(d, k * 1.12 * Math.cos(g)), mul(x, k * 0.66 * Math.sin(g)))); });
    S.sweep(`${name}.${i}`, { pts, seg: 7, sides: 4, up: f, width: () => 0.23 * k / 0.62, ao: 0.3, caps: false, paint: ({ a: g }) => ({ m: 'gold', s: 0.48 + 0.22 * Math.sin(g) }), skin: () => [[ja, 1 - u], [jb, u]] });
  }
}
const chain2 = (name, t, parent, cut = 0.5) => { const a = ss(0.0, 0.16, t); const b = ss(cut - 0.16, cut + 0.16, t); return [[parent, 1 - a], [`${name}1`, a * (1 - b)], [`${name}2`, a * b]]; };
function tailW(t) {
  const x = Math.min(TAIL_JOINTS - 1, Math.max(-0.5, t * TAIL_JOINTS - 0.5)); const i = Math.floor(x); const f = ss(0, 1, x - i); const nm = (k) => (k < 0 ? 'body' : `tail${k + 1}`);
  return i + 1 < TAIL_JOINTS ? [[nm(i), 1 - f], [nm(i + 1), f]] : [[nm(i), 1]];
}

export function build() {
  const S = sculpture(RAMPS);
  const R = rng(613); const jit = (a) => (R() * 2 - 1) * a;
  mask(S); crown(S); hair(S, jit); trunk(S); shoulders(S); arms(S); ribbons(S); skirt(S); wisp(S, jit); chains(S);
  return S.finish({ aoGain: 0.8, lift: 0.14, cull: 0.004 });
}

/** The eye's own axes: turned to the side, its outer corner raised. */
function eyeB() { const x = unit([0.86, 0.34, 0.4]); const y = across([0.34, -0.94, 0], x); return [x, y, cross(x, y)]; }
const EYE = [1.6, -2.32, 0.55];

function mask(S) {
  const f = field([-4.6, -4.2, -5.2], [4.6, 3, 4.2], 0.13);
  f.add(ell([3.75, 2.75, 5.0], [0, 0, 0]));
  const c = 1 / Math.hypot(1, 0.36);
  f.and({ d: (x, y, z) => (Math.abs(x) - 1.35 - (z + 4) * 0.36) * c }, 0.35);                  // the sides run down to a blunt muzzle
  f.and({ d: (x, y, z) => Math.max(-4.25 - z, (z - 1.75 - 0.42 * Math.abs(x)) * 0.92) }, 0.2);     // the brow, a V under the crown
  f.add(both(cone([2.9, -0.9, 2.3], [4.0, 0.2, 3.3], 0.6, 0.12)), 0.35);                      // its corners stand out
  f.add(cone([0, -2.75, 1.4], [0, -2.35, -3.7], 0.5, 0.62), 0.45);                             // the ridge down the nose
  f.add(both(cone([0.7, -2.72, 0.75], [3.0, -1.5, 1.95], 0.34, 0.45)), 0.3);
  f.sub(both(ell([1.3, 0.9, 0.62], [1.65, -2.7, 0.5], eyeB())), 0.12);
  f.sub(both(ell([0.62, 0.7, 1.9], [1.5, -2.75, -2.0], [unit([0.97, 0, 0.22]), [0, 1, 0], unit([-0.22, 0, 0.97])])), 0.4);
  S.surface('mask', f, {
    place: headPlace, whole: true, tris: 1560, crease: 0.6, error: 0.025, colour: 1.1, ao: 0.4, skin: one('head'),
    paint: (p, n, { cav, ridge }) => {
      const q = sub([Math.abs(p[0]), p[1], p[2]], [1.65, -2.5, 0.52]); const B = eyeB();
      if (Math.hypot(dot(B[0], q) / 1.42, dot(B[2], q) / 0.7) < 1 && p[1] < -0.9) return { m: 'void', s: 0.3 };
      return { m: 'slate', s: 0.55 - 0.9 * cav + 0.8 * (ridge - 0.22) + 0.16 * ss(0.5, 0.1, Math.abs(p[0])) + 0.1 * n[2] };
    },
  });
  for (const [s, m] of SIDES) {
    const e = field([0.1, -4, -0.8], [3.4, -0.8, 1.8], 0.08);
    e.add(ell([1.1, 0.42, 0.4], EYE, eyeB()));
    S.surface(`eye ${s}`, e, { place: m > 0 ? headPlace : then(RIGHT, headPlace), whole: true, tris: 100, ao: 0, skin: one(`eye${s}`), paint: (p) => ({ m: 'gem', s: 0.95 - 0.55 * Math.hypot((p[0] - 1.6) / 1.1, (p[2] - 0.6) / 0.5), glow: 0.55 }) });
    const X = (p) => headPlace.p([p[0] * m, p[1], p[2]]);
    S.sweep(`cheek gold ${s}`, { pts: [[3.35, -0.55, 0.9], [2.85, -1.35, -0.55], [1.9, -2.2, -1.35], [1.35, -2.35, -2.5], [1.3, -1.95, -4.1]].map(X), seg: 12, sides: 5, up: [0, -1, 0], width: () => 0.23, ao: 0.3, caps: false, paint: ({ top }) => ({ m: 'gold', s: 0.62 + 0.25 * top }), skin: one('head') });
  }
}

function crown(S) {
  const f = field([-5, -4.6, 0.6], [5, 5, 8.4], 0.115);
  const peaks = [[0, 5.4, 0.42], [0.95, 3.5, 0.32], [-0.95, 3.5, 0.32], [2.2, 3.2, 0.34], [-2.2, 3.2, 0.34], [Math.PI, 3.6, 0.36]];
  const top = (a) => { let h = 0.75; for (const [b, k, w] of peaks) { let d = Math.abs(a - b); if (d > Math.PI) d = 2 * Math.PI - d; h = Math.max(h, 0.75 + k * Math.max(0, 1 - d / w) ** 1.35, 0.75 + 0.9 * Math.exp(-((d / w) ** 2) * 1.2)); } return h; };
  f.add({ lo: [-4.8, -4.4, 0.8], hi: [4.8, 4.8, 8.2], d: (x, y, z) => {
    const a = Math.atan2(x, -(y - 0.4)); const v = 1.55 + 0.42 * Math.min(2.9, Math.abs(x)) * ss(1.4, 0.2, y);   // it sits on the brow's V
    const r = Math.hypot(x / 3.5, (y - 0.4) / 3.0); const lean = 1 + 0.028 * (z - v); const wall = Math.abs(r - lean) * 3.2 - 0.3;
    return Math.max(wall, (z - v - top(a)) * 0.55, v - 0.15 - z);
  } });
  f.add(ell([0.8, 0.45, 1.25], [0, -2.95, 2.6]), 0.3);
  S.surface('crown', f, { place: headPlace, whole: true, tris: 1150, crease: 0.5, error: 0.02, ao: 0.3, skin: one('head'), paint: (p, n, { cav, ridge }) => ({ m: 'gold', s: 0.6 - 0.8 * cav + 0.45 * (ridge - 0.2) + 0.22 * ss(2, 6, p[2]) - (p[0] * n[0] + (p[1] - 0.4) * n[1] < 0 ? 0.3 : 0) }) });
  gemAt(S, 'crown gem', headPlace.p([0, -3.38, 2.65]), headPlace.n([0, -1, 0]), [0.6, 0.4, 0.98], 'head');
}
/** A cut stone lying on `out`. */
function gemAt(S, name, c, out, r, joint, glow = 0.45) {
  const y = unit(out); const x = across(Math.abs(y[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0], y); const z = cross(x, y);
  const f = field(sub(c, [2.8, 2.8, 2.8]), add(c, [2.8, 2.8, 2.8]), 0.13); const nrm = 1 / Math.hypot(1 / r[0], 1 / r[1], 1 / r[2]);
  const R = Math.max(...r);
  f.add({ lo: c.map((v) => v - R), hi: c.map((v) => v + R), d: (a, b, g) => { const q = [a - c[0], b - c[1], g - c[2]]; return (Math.abs(dot(q, x)) / r[0] + Math.abs(dot(q, y)) / r[1] + Math.abs(dot(q, z)) / r[2] - 1) * nrm; } });
  S.surface(name, f, { tris: 110, ao: 0, whole: true, colour: 1.4, skin: one(joint), paint: (p) => { const q = sub(p, c); const u = dot(q, x); const v = dot(q, z); const e = Math.abs(u) / r[0] + Math.abs(v) / r[2]; return { m: 'gem', s: e < 0.3 ? 1 : (u < 0 ? 0.74 : 0.5) + (v > 0 ? 0.12 : -0.08), glow }; } });
}

function hair(S, jit) {
  // the mass of fire behind the mask
  const f = field([-5.4, -4.4, 25.6], [5.4, 6.4, 37], 0.26);
  f.add(ell([3.7, 3.1, 3.9], [0, 1.4, 31.4])); f.add(ell([2.6, 2.2, 2.6], [0, 1.4, 28.4]), 1.5); f.add(ell([2.5, 2.1, 2.3], [0, -1.7, 33.7]), 1.2);   // and inside the crown
  f.warp(f.lo, f.hi, (x, y, z) => 0.22 * Math.sin(Math.atan2(x, y) * 7 + z * 0.8) * ss(26, 30, z) * ss(35, 32.5, z));
  S.surface('hair mass', f, { tris: 820, ao: 0.35, paint: (p, n, { cav, ridge }) => ({ m: 'flame', s: 0.62 - 0.7 * cav + 0.5 * (ridge - 0.2) + 0.1 * n[2] - 0.2 * ss(30, 27, p[2]) + 0.24 * Math.sin(Math.atan2(p[0], p[1]) * 7 + p[2] * 0.8) * ss(35, 32.5, p[2]), glow: 0.05 }), skin: one('head') });
  for (const [s, m] of SIDES) {
    const X = (p) => [p[0] * m, p[1], p[2]];
    const sk = (p, { t }) => { const a = ss(0.02, 0.2, t); const b = ss(0.36, 0.64, t); return [['head', 1 - a], [`hair${s}`, a * (1 - b)], [`hair2${s}`, a * b]]; };
    flame(S, `horn ${s}`, [[1.4, 1.0, 29.6], [4.0, 0.9, 31.4], [5.7, 0.9, 33.6], [5.3, 1.0, 35.8], [4.2, 1.0, 37.4], [4.4, 1.0, 39.2], [6.3, 1.0, 40.6]].map(X), (t) => spline1([1.7, 2.1, 1.85, 1.45, 1.05, 0.7, 0.03], t), sk, { seg: 20, thick: 0.62, sides: 10, glow: 0.12 });
    flame(S, `lick a ${s}`, [[2.4, 0.4, 28.4], [4.6, 0.2, 29.2], [5.9, 0.3, 30.6], [7.4, 0.4, 31.4]].map(X), leaf(1.05, 0.8, 0.3), (p, { t }) => [['head', 1 - 0.7 * t], [`hair${s}`, 0.7 * t]], { seg: 9 });
    flame(S, `lick b ${s}`, [[2.6, 0.8, 27.8], [3.9, 0.7, 27.9], [5.0, 0.8, 28.9], [5.6, 0.9, 30.2]].map(X), leaf(0.75, 0.8, 0.3), (p, { t }) => [['head', 1 - 0.7 * t], [`hair${s}`, 0.7 * t]], { seg: 7, tone: -0.06 });
    // the back of the head: tongues lapping upwards in two rows
    [[0.95, 3.9, 27.0, 8.6], [2.7, 3.1, 27.6, 7.4], [3.6, 1.9, 29.6, 5.4]].forEach(([x, y, z, L], i) => flame(S, `back lick ${s}.${i}`, [[x, y - 0.7, z], [x * 1.25, y + 0.45, z + L * 0.33], [x * (0.8 + 0.2 * jit(1)), y + 0.55, z + L * 0.68], [x * 1.3, y + 1.1 + jit(0.4), z + L]].map(X), leaf(1.0, 0.6, 0.3), (p, { t }) => [['head', 1 - 0.7 * t], ['plume', 0.7 * t]], { up: [x * 0.25 * m, 1, 0.1], seg: 9, thick: 0.4, sides: 6 }));
  }
  const pl = (p, { t }) => [['head', 1 - ss(0, 0.4, t)], ['plume', ss(0, 0.4, t)]];
  flame(S, 'plume', [[0, 1.4, 32.4], [0.5, 1.7, 35.0], [-0.4, 2.0, 37.2], [1.3, 2.0, 39.6]], leaf(1.75, 0.8, 0.25), pl, { seg: 12, thick: 0.7 });
  flame(S, 'plume b', [[1.0, 2.0, 33.0], [2.1, 2.2, 35.2], [1.9, 2.4, 36.8], [2.9, 2.4, 38.2]], leaf(1.0, 0.8, 0.25), pl, { seg: 8 });
  flame(S, 'plume c', [[-1.2, 1.9, 33.0], [-1.9, 2.0, 35.0], [-1.7, 2.2, 36.4], [-2.6, 2.3, 37.6]], leaf(0.95, 0.8, 0.25), pl, { seg: 8 });
}

function trunk(S) {
  const c = one('chest');
  // what shows between the ribs: the dark, lit from the front
  const v = field([-4, -2.6, 17.6], [4, 3.6, 26.8], 0.26);
  v.add(ell([2.9, 1.75, 3.6], [0, 0.9, 22.4])); v.add(cone([0, 0.8, 24.6], [0, 0.2, 28.4], 1.9, 1.5), 0.8);
  S.surface('dark', v, { tris: 420, ao: 0.4, paint: (p) => ({ m: 'void', s: 0.2 + 0.9 * ss(3.4, 0.6, Math.hypot(p[0], p[2] - 22.2)) * ss(0.4, -1, p[1]) }), skin: c });
  // each rib runs from the spine round to the front, its end free
  for (const [s, m] of SIDES) for (let i = 0; i < 5; i++) {
    const z = 25.2 - i * 1.28; const w = [3.3, 3.7, 3.8, 3.5, 2.9][i]; const g = [1.0, 1.25, 1.35, 1.3, 1.6][i];
    S.sweep(`rib ${s}.${i}`, {
      pts: [[0.4, 2.5, z + 0.5], [w * 0.8, 2.2, z + 0.35], [w, 0.4, z - 0.15], [w * 0.82, -1.4, z - 0.75], [g, -2.35 + i * 0.08, z - 1.2]].map((p) => [p[0] * m, p[1], p[2]]), seg: 10, sides: 5, up: [0, 0, 1],
      width: (t) => 0.32 * (1 - 0.8 * t ** 6), thick: (t) => 0.5 * (1 - 0.8 * t ** 6), ao: 0.45, paint: ({ top, t }) => ({ m: 'bone', s: 0.42 + 0.3 * top + 0.35 * ss(0.6, 1, t) }), skin: c,
    });
  }
  // the spine
  for (let i = 0; i < 4; i++) {
    const g = field([-2, -1.6, 14], [2, 3, 21.4], 0.2); const z = 19.6 - i * 1.15;
    g.add(ell([0.95 - 0.04 * i, 0.85, 0.52], [0, 0.6, z])); g.add(both(cone([0.5, 0.7, z], [1.35, 1.1, z + 0.15], 0.34, 0.16)), 0.3); g.add(cone([0, 1.2, z], [0, 2.1, z - 0.2], 0.36, 0.14), 0.3);
    S.surface(`vertebra ${i}`, g, { tris: 110, ao: 0.4, paint: (p, n) => ({ m: 'bone', s: 0.72 + 0.2 * n[2] }), skin: () => [['body', i / 3.4], ['chest', 1 - i / 3.4]] });
  }
  gemAt(S, 'core', J.core, [0, -1, 0], [1.45, 0.95, 2.45], 'core', 0.4);
  // the collar, open in front, and the plate over the back
  const k = field([-6, -4, 22], [6, 5.4, 30], 0.18);
  k.add(cone([0, 0.5, 24.9], [0, 0.3, 27.4], 3.7, 2.9)); k.add(both(cone([1.5, 0.7, 25.2], [4.9, 0.4, 24.9], 1.7, 1.3)), 0.7);
  k.add(ell([4.0, 1.3, 3.7], [0, 2.3, 23.6]), 0.7);
  k.sub(cone([0, 0.2, 25.0], [0, 0.0, 30], 2.6, 2.45), 0.15); k.sub(rbox([6, 6, 2], [0, 0, 30.2], 0.1), 0.1);
  k.sub({ lo: [-4, -4, 21.5], hi: [4, 1.2, 30], d: (x, y, z) => Math.max(y - 0.9, (Math.abs(x) - 1.0 - 1.35 * Math.abs(z - 25.4)) * 0.6, z - 27.4) }, 0.15);
  k.sub({ lo: [-4, -4, 21.5], hi: [4, 1.2, 30], d: (x, y, z) => Math.max(y - 0.9, (Math.abs(x) - 0.2 - 1.2 * (z - 26.0)) * 0.6) }, 0.15);
  S.surface('collar', k, { tris: 1120, crease: 0.7, ao: 0.5, colour: 1, paint: (p, n, { cav, ridge }) => ({ m: 'slate', s: 0.48 - 0.9 * cav + 0.6 * (ridge - 0.22) + 0.16 * n[2] }), skin: c });
  const gold = (name, pts, r = 0.24, up = [0, -1, 0], seg = 12) => S.sweep(name, { pts, seg, sides: 5, up: (u, t) => across(up, t), width: () => r, ao: 0.3, caps: false, paint: ({ top }) => ({ m: 'gold', s: 0.62 + 0.25 * top }), skin: c });
  for (const [s, m] of SIDES) {
    const X = (p) => [p[0] * m, p[1], p[2]];
    gold(`collar rim ${s}`, [[0.5, -3.1, 26.0], [1.7, -2.5, 27.5], [2.9, -0.8, 28.2], [2.9, 1.4, 28.2], [1.6, 3.0, 28.2], [0, 3.4, 28.2]].map(X), 0.26, [0, 0, 1], 14);
    gold(`lapel ${s}`, [[0.5, -3.1, 26.0], [1.6, -2.95, 25.4], [2.6, -2.5, 24.6], [2.9, -2.1, 23.6]].map(X), 0.22);
    gold(`back V ${s}`, [[0, 3.95, 25.4], [1.4, 3.75, 26.2], [3.2, 2.7, 26.4], [4.4, 1.6, 26.2]].map(X), 0.24, [0, 1, 0.3]);
  }
  gemAt(S, 'back gem', [0, 3.75, 23.2], [0, 1, 0], [1.0, 0.6, 1.6], 'chest', 0.6);
}

function shoulders(S) {
  for (const [s, m] of SIDES) {
    const X = (p) => [p[0] * m, p[1], p[2]]; const N = (v) => [v[0] * m, v[1], v[2]];
    // half on the breast, half with the arm
    const sk = (p, { t }) => [['chest', 1 - 0.45 * ss(0, 0.6, t)], [`arm${s}`, 0.45 * ss(0, 0.6, t)]];
    plate(S, `lame top ${s}`, [[2.8, -0.7, 26.2], [5.2, -0.9, 27.0], [7.8, -0.6, 27.2], [10.6, 0.2, 27.9]].map(X), leaf(1.9, 0.7, 0.35, 1.3), 1.15, N([0.12, -0.75, 0.75]), sk, { seg: 11, rim: 0.24 });
    plate(S, `lame low ${s}`, [[3.0, -1.0, 24.6], [5.2, -1.3, 24.7], [7.6, -1.0, 24.2], [10.0, -0.3, 23.6]].map(X), leaf(1.85, 0.7, 0.35, 1.3), 1.0, N([0.1, -1, 0.05]), sk, { seg: 11, rim: 0.24, tone: -0.08 });
    plate(S, `lame back ${s}`, [[2.8, 1.8, 25.6], [5.2, 2.2, 25.8], [7.6, 1.9, 25.4], [9.8, 1.2, 25.2]].map(X), leaf(2.0, 0.7, 0.35, 1.3), 1.0, N([0.1, 1, 0.3]), sk, { seg: 10, rim: 0.24, tone: -0.06 });
    plate(S, `wing ${s}`, [[3.3, -2.0, 23.8], [3.3, -2.1, 26.0], [3.7, -1.5, 28.2], [4.6, -0.6, 30.2]].map(X), leaf(1.05, 0.7, 0.4, 1.3), 0.5, N([0.2, -1, 0.1]), one('chest'), { seg: 9, rim: 0.24 });
    ring(S, `boss ${s}`, X([4.0, -2.75, 24.6]), N([0.2, -1, 0]), 0.95, 0.3, 0.3, one('chest'), 14);
    gemAt(S, `boss gem ${s}`, X([4.0, -2.75, 24.6]), N([0.2, -1, 0]), [0.95, 0.6, 0.95], 'chest', 0.4);
    ring(S, `boss back ${s}`, X([3.9, 3.0, 24.6]), N([0.2, 1, 0]), 0.8, 0.3, 0.3, one('chest'), 12);
  }
}

function arms(S) {
  const hand = field([-3, -2.6, -1.4], [3.2, 2.2, 6.4], 0.13);
  // its own frame: x to the thumb, y out of the back of the hand, z along the forearm; long hooked fingers
  hand.add(cone([0, 0, -0.8], [0, 0, 0.7], 0.72, 0.85)); hand.add(rbox([1.2, 0.52, 1.1], [0, 0, 1.6], 0.45), 0.5);
  const F = [[[0.95, -0.1, 1.0], [2.1, -0.4, 1.9], [2.6, -1.1, 3.0], [2.2, -1.9, 3.8]], [[0.85, 0.05, 2.4], [1.3, 0.25, 3.7], [1.5, -0.5, 4.8], [1.2, -1.7, 5.3]], [[0.05, 0.1, 2.5], [0.15, 0.4, 4.0], [0.15, -0.4, 5.3], [0.0, -1.7, 5.8]], [[-0.8, 0.05, 2.3], [-1.2, 0.25, 3.6], [-1.4, -0.5, 4.6], [-1.3, -1.6, 5.1]]];
  for (const q of F) { const r = [0.42, 0.38, 0.32, 0.05]; for (let j = 0; j < 3; j++) hand.add(cone(q[j], q[j + 1], r[j], r[j + 1]), j ? 0.1 : 0.25); }
  for (const [s, m] of SIDES) {
    const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const d = unit(sub(w, e));
    const aw = (p) => { const f = pastBend(p, e, sub(e, a), sub(w, e), 0.9); return [[`arm${s}`, 1 - f], [`fore${s}`, f]]; };
    // the arm itself is spirit: two strands twisted round a bone
    S.sweep(`upper arm ${s}`, { pts: [a, lerp3(a, e, 0.5), e, lerp3(e, w, 0.4)], seg: 12, sides: 8, up: [0, -1, 0], width: (t) => spline1([1.1, 0.95, 0.72, 0.85], t), bump: (t, g) => 0.13 * Math.sin(g * 2 + t * 9), ao: 0.4, paint: ({ a: g, t }) => ({ m: 'flame', s: 0.62 + 0.2 * Math.sin(g * 2 + t * 9), glow: 0.05 }), skin: aw });
    const out = across([0.2 * m, -1, 0.5], d);
    S.sweep(`bracer ${s}`, {
      pts: [lerp3(e, w, 0.02), lerp3(e, w, 0.45), lerp3(e, w, 0.94)], seg: 8, sides: 10, up: out, width: (t) => mix(1.6, 1.12, ss(0, 0.9, t)), ao: 0.5, paint: ({ a: g, t }) => ({ m: 'slate', s: 0.52 + 0.2 * Math.sin(g) + 0.08 * Math.cos(g * 5) - 0.1 * t }), skin: one(`fore${s}`),
    });
    plate(S, `elbow point ${s}`, [lerp3(e, w, 0.4), lerp3(e, w, 0.1), add(e, mul(d, -1.6))].map((p, i) => add(p, mul(out, [1.15, 1.35, 0.9][i]))), leaf(1.05, 0.7, 0.3, 1.3), 0.4, out, one(`fore${s}`), { seg: 6, rim: 0.2 });
    ring(S, `bracer rim ${s}`, lerp3(e, w, 0.04), d, 1.6, 0.26, 0.28, one(`fore${s}`), 14);
    ring(S, `cuff ${s}`, lerp3(e, w, 1.0), d, 1.35, 0.85, 0.42, one(`fore${s}`), 18);
    // palms up, held out
    const z = [HAND.z[0] * m, HAND.z[1], HAND.z[2]]; const y = [HAND.y[0] * m, HAND.y[1], HAND.y[2]]; const x0 = cross(y, z); const X = dot(x0, [-m * 0.4, -1, 0]) > 0 ? x0 : mul(x0, -1);
    const at = add(w, mul(d, 0.9));
    S.surface(`hand ${s}`, hand, {
      place: placeAt(at, [X, y, z], 1.3), tris: 660, crease: 0.5, error: 0.025, ao: 0.4, paint: (p, n, { cav, ridge }) => ({ m: 'flame', s: 0.68 - 0.9 * cav + 0.25 * (ridge - 0.2) - 0.1 * n[1] + 0.2 * ss(3.4, 5.4, p[2]), glow: 0.04 }),
      skin: (p) => { const u = dot(sub(p, at), z); const h = ss(-0.6, 0.4, u); const c = ss(2.1, 3.6, u); return [[`fore${s}`, 1 - h], [`hand${s}`, h * (1 - c)], [`claw${s}`, h * c]]; },
    });
  }
}

function ribbons(S) {
  for (const [s, m] of SIDES) {
    const X = (p) => [p[0] * m, p[1], p[2]];
    const run = (k, W, o = {}) => flame(S, `ribbon ${k} ${s}`, RIBBONS[k].map(X), (t) => spline1(W, t), (p, { t }) => chain2(`rib${k}${s}`, t, 'chest'), { seg: 26, sides: 8, thick: 0.42, ...o });
    run('U', [0.25, 0.5, 0.95, 1.4, 1.5, 1.2, 0.7, 0.03]);
    run('M', [0.3, 0.55, 0.85, 1.2, 1.9, 1.6, 0.9, 0.03]);
    run('D', [0.35, 0.65, 0.95, 1.3, 1.6, 1.15, 0.04]);
    const tip = (k) => (p) => [[`rib${k}${s}2`, 1]];
    // the split ends, and the burst past the lower ring
    flame(S, `burst a ${s}`, [[16.6, 0.2, 22.6], [18.6, 0.1, 22.4], [20.0, 0.2, 23.4], [20.9, 0.3, 25.4]].map(X), leaf(1.05, 0.7, 0.3), tip('M'), { seg: 8 });
    flame(S, `burst b ${s}`, [[17.2, 0.3, 24.0], [17.0, 0.5, 25.8], [16.0, 0.6, 27.0], [16.2, 0.6, 28.6]].map(X), leaf(0.85, 0.7, 0.3), tip('M'), { seg: 7 });
    flame(S, `curl u ${s}`, [[14.2, 0.2, 34.0], [15.8, 0.1, 33.6], [17.2, 0.2, 34.2], [18.0, 0.3, 35.6]].map(X), leaf(0.8, 0.7, 0.3), tip('U'), { seg: 7 });
    flame(S, `split a ${s}`, [[13.2, 2.1, 10.8], [13.8, 2.2, 8.6], [13.4, 2.3, 6.6], [14.4, 2.4, 4.6]].map(X), leaf(1.1, 0.6, 0.3), tip('D'), { seg: 9 });
    flame(S, `split b ${s}`, [[15.4, 1.8, 9.4], [17.8, 1.6, 8.4], [18.9, 1.5, 6.4], [20.4, 1.5, 5.2]].map(X), leaf(0.9, 0.6, 0.3), tip('D'), { seg: 9 });
    for (const k of ['U', 'M']) { const r = RINGS[k]; ring(S, `ring ${k}${s}`, X(r.at), X(r.ax), r.R, 0.72, 0.36, one(`ring${k}${s}`), 25); }
  }
}

function skirt(S) {
  const b = one('body');
  const f = field([-5, -4, 13.6], [5, 5, 18.8], 0.18);
  f.add({ lo: [-4.6, -3.8, 14.2], hi: [4.6, 4.8, 18.2], d: (x, y, z) => { const R = 2.75 + 0.42 * (z - 14.6) * ss(14.4, 15.4, z); const r = Math.hypot(x, (y - 0.6) * 1.16); return Math.max(Math.abs(r - R + 0.35) - 0.42, Math.abs(z - 16.0) - 1.5 - 0.35 * Math.abs(x) / 3) * 0.85; } });
  S.surface('belt', f, { tris: 380, crease: 0.6, ao: 0.5, paint: (p, n, { cav, ridge }) => ({ m: 'slate', s: 0.52 - 0.8 * cav + 0.5 * (ridge - 0.2) + 0.1 * n[2] }), skin: b });
  for (const [s, m] of SIDES) {
    const X = (p) => [p[0] * m, p[1], p[2]];
    S.sweep(`belt rim ${s}`, { pts: [[0, -3.15, 16.0], [1.5, -3.0, 17.3], [3.4, -1.4, 18.2], [3.9, 0.7, 18.2], [2.7, 2.8, 17.9], [0, 3.95, 17.4]].map(X), seg: 16, sides: 5, up: [0, 0, 1], width: () => 0.25, ao: 0.3, caps: false, paint: ({ top }) => ({ m: 'gold', s: 0.62 + 0.24 * top }), skin: b });
    const sk = (p, { t }) => { const k = ss(0, 0.3, t); return [['body', 1 - k], [`side${s}`, k]]; };
    plate(S, `tasset a ${s}`, [[1.6, -2.1, 16.4], [3.4, -2.3, 13.4], [5.2, -1.9, 10.4], [6.9, -1.3, 7.2]].map(X), leaf(1.85, 0.75, 0.45, 1.8), 0.5, X([0.55, -1, 0.1]), sk, { seg: 11, rim: 0.23 });
    plate(S, `tasset b ${s}`, [[2.9, -0.3, 16.6], [4.8, -0.2, 14.4], [6.4, 0.1, 11.8], [7.9, 0.5, 9.4]].map(X), leaf(1.8, 0.75, 0.45, 1.8), 0.5, X([1, 0.1, 0.4]), sk, { seg: 10, rim: 0.23, tone: -0.06 });
    plate(S, `tasset c ${s}`, [[1.9, 3.0, 16.6], [3.4, 3.6, 13.8], [4.8, 3.9, 10.8], [6.0, 4.1, 7.8]].map(X), leaf(1.9, 0.75, 0.45, 1.8), 0.5, X([0.5, 1, 0.2]), sk, { seg: 10, rim: 0.23 });
  }
  const fr = (j) => (p, { t }) => { const k = ss(0, 0.3, t); return [['body', 1 - k], [j, k]]; };
  plate(S, 'tabard', [[0, -3.0, 15.2], [0, -3.5, 12.4], [0, -3.6, 9.4], [0, -3.2, 6.0]], leaf(1.75, 0.68, 0.62, 1.15), 0.5, [0, -1, 0], fr('front'), { seg: 12, rim: 0.25, tone: 0.06 });
  plate(S, 'tabard back', [[0, 3.6, 15.8], [0, 4.3, 12.8], [0, 4.6, 9.8], [0, 4.3, 6.8]], leaf(1.8, 0.72, 0.62, 1.15), 0.5, [0, 1, 0], fr('backT'), { seg: 11, rim: 0.25 });
  gemAt(S, 'belt gem', [0, -3.55, 15.6], [0, -1, 0], [0.85, 0.6, 1.35], 'body', 0.5);
  gemAt(S, 'tabard star', [0, -4.05, 9.0], [0, -1, 0], [0.6, 0.3, 0.9], 'front', 0.2);
  for (const m of [1, -1]) S.sweep(`belt gem set ${m}`, { pts: [[0, -3.6, 17.3], [1.15 * m, -3.5, 15.6], [0, -3.6, 13.9]], seg: 8, sides: 5, up: [0, -1, 0], width: () => 0.26, ao: 0.3, caps: false, paint: ({ top }) => ({ m: 'gold', s: 0.64 + 0.24 * top }), skin: b });
}

function wisp(S, jit) {
  // the body below the belt: a column of fire fraying into tongues that drift to its left
  const W = [2.3, 2.9, 3.1, 2.4, 0.06];
  S.sweep('wisp', {
    pts: TAIL, seg: 18, sides: 16, up: [0, -1, 0], width: (t) => spline1(W, t), thick: (t) => spline1(W, t) * 0.82, bump: (t, a) => 0.1 * Math.sin(a * 5 + t * 6), ao: 0.35, caps: false,
    paint: ({ t, a }) => ({ m: 'flame', s: 0.56 + 0.22 * Math.sin(a * 5 + t * 6) + 0.2 * t, glow: 0.05 }), skin: (p, { t }) => tailW(t),
  });
  // [the angle round it, where it leaves (0..1 down), length, width, drift]
  const T = [[-90, 0.3, 8.5, 1.5, 0.35], [-60, 0.5, 9.5, 1.5, 0.75], [-20, 0.45, 10.5, 1.4, 1.0], [-125, 0.36, 8.0, 1.35, -0.25], [-160, 0.3, 7.0, 1.2, -0.55], [170, 0.4, 7.5, 1.3, -0.4], [120, 0.36, 9, 1.5, 0.1], [80, 0.42, 10, 1.6, 0.55], [40, 0.38, 10, 1.4, 0.95], [100, 0.6, 9, 1.3, 0.8], [-40, 0.66, 9.5, 1.4, 1.1], [10, 0.62, 10, 1.4, 0.95]];
  T.forEach(([deg, u, L, w, dr], i) => {
    const a = deg * DEG; const c = spline(TAIL, u); const r = spline1(W, u) * 0.8; const o = [Math.cos(a), Math.sin(a) * 0.82, 0];
    const p0 = add(c, mul(o, r * 0.8)); const p1 = add(add(c, mul(o, r * 1.12)), [dr * 0.8, 0, -L * 0.26]);
    const p2 = add(p1, [dr * L * 0.3 + o[0] * 0.5, 0.5 + o[1] * 0.5, -L * 0.24]); const p3 = add(p2, [dr * L * 0.32 + jit(0.4), 0.6 + jit(0.4), L * (0.02 + jit(0.07))]); const p4 = add(p3, [dr * L * 0.26 + jit(0.6), 0.5, -L * 0.1 + jit(0.8)]);
    const pts = [p0, p1, p2, p3, p4].map((p) => [p[0], p[1], Math.max(p[2], 0.35 + 0.2 * (i % 3))]);
    flame(S, `tongue ${i}`, pts, leaf(w, 0.75, 0.3, 1.5), (p, { t }) => tailW(Math.min(1, u + t * 0.62)), { up: [o[0], o[1], 0.15], seg: 12, sides: 6, thick: 0.42, tone: 0.02 * (i % 3) - 0.02 });
  });
}

function chains(S) {
  for (const [s, m] of SIDES) {
    const X = (p) => [p[0] * m, p[1], p[2]];
    chain(S, `swag ${s}`, X([11.3, -2.1, 15.2]), X([1.7, -3.7, 13.6]), [0, -0.4, -3.6], 13, `fore${s}`, 'body', 0.72);
    chain(S, `leash ${s}`, X([13.7, -0.6, 30.1]), X([9.6, -0.9, 24.0]), [1.4 * m, 0, -1.6], 6, `ringU${s}`, 'chest');
  }
}

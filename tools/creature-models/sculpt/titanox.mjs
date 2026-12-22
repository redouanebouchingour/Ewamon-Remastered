// Titanox (legendary): a hunched titan of bare muscle in black plate, its gold shackles torn off their chains.
//
// From the sprite: striated red muscle bundles with cream tendons strapped over the chest, shoulders and thighs, cream
// abs, knees, knuckles, toes and heels; a black horned helm whose two brow horns rise from the bridge of the nose, a
// red scowl with amber eyes, a chin guard under a row of cream teeth with upright tusks; a glowing red diamond in the
// breastbone; black pauldrons, each with a red eye and a horn; a black mantle of plates over the neck and a spine of
// chevron plates down to black briefs; a black blade off each elbow; broad gold cuffs on wrists and ankles with a few
// links of torn chain. Stance: the ape's, facing -Y, feet wide, arms hanging, fists turned forward.
//
// Muscles are data (M): a spindle from a to b. One field blends them, the paint runs fibres along the nearest one.
import { DEG, across, add, both, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, rbox, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { pastBend } from './lib/parts.mjs';

const RAMPS = {
  flesh: [[0, '#34080a'], [0.18, '#6a1219'], [0.38, '#a8262c'], [0.6, '#da4a42'], [0.8, '#f47a66'], [1, '#ffb898']],
  bone: [[0, '#46241c'], [0.25, '#855a48'], [0.5, '#bf9670'], [0.78, '#e8cb98'], [1, '#fbe6b8']],
  plate: [[0, '#0c090f'], [0.25, '#29222f'], [0.5, '#4a3f55'], [0.75, '#75657f'], [1, '#b0a0ba']],
  gold: [[0, '#3a1c08'], [0.28, '#7d4c16'], [0.55, '#c4902c'], [0.8, '#f0c656'], [1, '#fff2b0']],
  gem: [[0, '#6a0410'], [0.35, '#c80f1c'], [0.65, '#ff3a34'], [0.88, '#ff9a88'], [1, '#fff0ea']],
  eye: [[0, '#a03c04'], [0.6, '#ffb01c'], [1, '#fff0a0']],
  ink: [[0, '#0a0306'], [1, '#2a0a10']],
};

// ---- the skeleton (left side) -----------------------------------------------------------------------------------------
const mir = (p) => [-p[0], p[1], p[2]];
const LR = (p) => ({ L: p, R: mir(p) });
export const J = {
  hip: LR([4.7, 0.9, 16.8]), knee: LR([7.7, -2.0, 10.4]), ankle: LR([7.6, 0.9, 4.4]),
  body: [0, 1.2, 17.6], chest: [0, 1.4, 23.6], head: [0, -2.6, 32.6],
  shoulder: LR([11.4, 0.2, 30.6]), elbow: LR([16.6, 1.5, 22.6]), wrist: LR([18.0, -1.9, 16.2]),
  pad: LR([10.6, 0.4, 32.2]),
};
export const HEAD = { at: [0, -5.8, 34.2], pitch: -3, k: 1.12 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
J.jaw = headPlace.p([0, -0.2, -1.6]);
J.eye = LR(headPlace.p([1.5, -3.25, 0.35]));
J.core = [0, -6.2, 26.2];
const PAD = [12.0, 0.1, 32.0];
J.padEye = LR([14.1, -4.55, 31.6]);
const WR = J.wrist.L; const EL = J.elbow.L; const SH = J.shoulder.L;
const fore = unit(sub(WR, EL));
export const CUFF = lerp3(EL, WR, 0.92);
J.chain = LR(add(CUFF, [3.7, -0.9, 0.0]));
J.achain = LR([10.4, 2.4, 5.0]);

const RIGHT = placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]);
/** The turns (rigs' rotate angles) of the pauldron eyes: their own up is across the lids. */
export const PAD_EYE_TILT = 28;
const sideOf = (s) => (s === 'R' ? RIGHT : null);
const swap = (s, w) => (s === 'R' ? w.map(([j, x]) => [j.replace(/L$/, 'R'), x]) : w);

// ---- muscle -----------------------------------------------------------------------------------------------------------
/** A spindle from a to b, `w` wide and `t` thick (half extents), its broad side to `out`; `n` fibres, `m` its ramp. */
function M(a, b, w, t, out, { m = 'flesh', n = 9, over = 1.08, tone = 0, ends = 0 } = {}) {
  const ax = unit(sub(b, a)); const y = across(out, ax); const B = [cross(y, ax), y, ax];
  const c = lerp3(a, b, 0.5); const r = [w, t, (len(sub(b, a)) / 2) * over];
  return { ...ell(r, c, B), c, B, r, m, n, tone, ends };
}
const nearest = (list, p) => {
  let a = null; let d1 = 1e9; let d2 = 1e9;
  for (const q of list) { const d = q.d(p[0], p[1], p[2]); if (d < d1) { d2 = d1; d1 = d; a = q; } else if (d < d2) d2 = d; }
  return { q: a, d: d1, gap: d2 - d1 };
};
/** Where the point lies on its spindle: `u` -1..1 along it, `f` the fibre wave. */
const onM = (q, p) => {
  const v = sub(p, q.c); const x = dot(q.B[0], v) / q.r[0]; const y = dot(q.B[1], v) / q.r[1]; const u = dot(q.B[2], v) / q.r[2];
  return { u, y, f: Math.cos(Math.atan2(x, y) * q.n) };
};
const mirM = (q) => ({ ...q, d: (x, y, z) => q.d(-x, y, z), lo: [-q.hi[0], q.lo[1], q.lo[2]], hi: [-q.lo[0], q.hi[1], q.hi[2]], c: mir(q.c), B: q.B.map(mir) });

/** One skin of muscles over `base` masses. */
function flesh(S, name, { lo, hi, h = 0.24, base, list, k = 0.35, hot = null, straps = [], mirrored = false, ...o }) {
  const f = field(lo, hi, h);
  for (const [q, kk] of base) f.add(q, kk);
  for (const q of list) f.add(q, k);

  f.warp(lo, hi, (x, y, z, d) => {
    if (Math.abs(d) > 0.5) return 0;
    const g = nearest(list, [x, y, z]); const v = onM(g.q, [x, y, z]);
    return g.q.m === 'flesh' ? 0.085 * v.f * ss(1, 0.5, Math.abs(v.u)) * ss(0.6, 0.1, g.d) : 0;
  });
  S.surface(name, f, {
    crease: 0.8, ao: 0.4, colour: 1.2,
    paint: (p, n, { cav, ridge }) => {
      const g = nearest(list, p); const v = onM(g.q, p);

      if (g.q.m === 'bone') return { m: 'bone', s: 0.84 - 1.0 * cav + 0.15 * ridge + g.q.tone };
      if (g.q.ends && Math.abs(v.u) > g.q.ends) return { m: 'bone', s: 0.7 - 0.8 * cav };
      const belly = 0.2 * ss(0.95, 0.1, Math.abs(v.u)) * ss(-0.2, 0.9, v.y);
      const w = hot ? hot(p) : 0;
      return { m: 'flesh', s: 0.65 + belly + 0.1 * v.f * ss(1, 0.6, Math.abs(v.u)) - 0.8 * cav + 0.1 * ridge - 0.2 * ss(0.26, 0.02, g.gap) - 0.1 * ss(0.1, 0.6, g.d) + g.q.tone + w };
    },
    ...o,
  });
  straps.forEach((q, i) => {
    tendon(S, `${name} tendon ${i}`, f, q, o);
    if (mirrored) tendon(S, `${name} tendon ${i} R`, f, q, { ...o, place: RIGHT });
  });
}
/** A cream tendon strapped over the muscles: the polyline is dropped onto the skin of the field, its ends sink in. */
function tendon(S, name, f, { pts, w, seg = 9 }, { place, skin }) {
  const on = Array.from({ length: seg + 1 }, (_, i) => {
    const t = i / seg; let p = spline(pts, t);
    for (let k = 0; k < 6; k++) { const g = f.grad(...p, 0.5); p = sub(p, mul(g, f.at(...p))); }
    const g = f.grad(...p, 0.6);
    return { p: add(p, mul(g, 0.1 * w - 0.5 * w * (1 - Math.sin(Math.PI * t) ** 0.35))), g };
  });
  const P = (p) => (place ? place.p(p) : p); const N = (n) => (place ? place.n(n) : n);
  S.sweep(name, {
    pts: on.map((q) => P(q.p)), seg, sides: 6, caps: false, ao: 0.4, round: 0.5, up: (t) => N(on[Math.round(t * seg)].g),
    width: (t) => w * (0.25 + 0.75 * Math.sin(Math.PI * t) ** 0.5), thick: w * 0.42,
    paint: ({ top }) => ({ m: 'bone', s: 0.66 + 0.22 * top }), skin,
  });
}

// ---- weights ----------------------------------------------------------------------------------------------------------
const torsoW = (p) => { const c = ss(19.4, 24.6, p[2]); return [['body', 1 - c], ['chest', c]]; };
const neckW = (p) => { const k = 0.85 * ss(30.4, 33.2, p[2]) * ss(-1.2, -4.4, p[1]) * ss(5.4, 3.0, Math.abs(p[0])); return [...torsoW(p).map(([j, w]) => [j, w * (1 - k)]), ['head', k]]; };
const armWL = (p) => { const f = pastBend(p, EL, sub(EL, SH), sub(WR, EL), 1.7); return [['armL', 1 - f], ['foreL', f]]; };
const KN = J.knee.L; const HP = J.hip.L; const AN = J.ankle.L;
const legWL = (p) => { const f = pastBend(p, KN, sub(KN, HP), sub(AN, KN), 1.8); return [['legL', 1 - f], ['shinL', f]]; };
const W = (fn, s) => (p) => swap(s, fn(s === 'R' ? mir(p) : p));

// ---- the parts --------------------------------------------------------------------------------------------------------
export function build() {
  const S = sculpture(RAMPS);
  torso(S); mantle(S); briefs(S); legs(S); feet(S); arms(S); hands(S); pads(S); cuffs(S); head(S); core(S);
  return S.finish({ aoGain: 0.9, lift: 0.12, cull: 0.004 });
}

function torso(S) {
  const half = [
    // the breast: a fan from the breastbone into the armpit
    M([0.4, -5.2, 29.2], [10.6, -1.6, 31.6], 1.5, 1.5, [0.2, -1, 0.5], { n: 6 }),
    M([0.3, -6.1, 26.9], [10.8, -1.8, 30.6], 1.95, 2.0, [0.3, -1, 0.1], { n: 7 }),
    M([0.6, -6.0, 24.3], [10.6, -1.8, 29.4], 1.75, 1.9, [0.3, -1, -0.2], { n: 7 }),
    // the traps: big mounds either side of the head
    M([1.8, 2.6, 36.0], [10.6, 0.0, 32.6], 2.9, 2.6, [0.1, -0.5, 1], { n: 11 }),
    M([3.0, -2.4, 34.2], [9.6, -2.4, 31.4], 1.7, 1.5, [0.2, -1, 0.7], { n: 8 }),
    M([0.8, -5.0, 29.6], [3.7, -3.0, 34.6], 0.9, 0.9, [0.4, -1, 0], { n: 5 }),
    // the flank
    ...[0, 1, 2].map((i) => M([7.9 - i * 0.95, 1.8, 25.4 - i * 1.9], [2.7, -4.2 + i * 0.1, 21.9 - i * 1.5], 1.25, 1.1, [0.8, -0.6, 0], { n: 5 })),
    // the back: a fan from the spine to the armpit
    M([1.4, 5.6, 30.6], [9.6, 2.6, 30.6], 2.0, 1.7, [0, 1, 0.2], { n: 8 }),
    M([1.4, 6.3, 27.6], [10.4, 1.8, 29.8], 1.9, 1.7, [0.2, 1, 0], { n: 8 }),
    M([1.4, 6.0, 24.4], [10.0, 1.4, 28.8], 1.9, 1.7, [0.3, 1, -0.1], { n: 8 }),
    M([1.6, 5.0, 21.0], [9.4, 1.0, 27.8], 1.8, 1.6, [0.4, 1, -0.1], { n: 7 }),
    M([2.0, 4.4, 18.0], [7.4, 1.0, 24.0], 1.6, 1.3, [0.6, 1, 0], { n: 7 }),
    // cream: the abs and the small of the back
    ...[[23.0, 1.32], [21.3, 1.28], [19.7, 1.2], [18.2, 1.05]].map(([z, w], i) => M([0.1, -4.6 + i * 0.12, z], [2.6 - i * 0.12, -4.0 + i * 0.12, z + 0.1], 0.86, w * 0.62, [0, -1, 0], { m: 'bone', over: 1.0, tone: 0.16 })),
    M([1.6, 4.9, 20.8], [2.4, 4.0, 17.8], 1.0, 0.8, [0.2, 1, 0], { m: 'bone', tone: 0.05 }),
  ];
  const straps = [
    { pts: [[0.5, -7.0, 28.0], [3.4, -7.0, 29.6], [6.8, -5.4, 31.2], [10.0, -3.0, 32.4]], w: 0.62, seg: 9 },
    { pts: [[2.6, -7.1, 29.0], [6.0, -6.2, 28.8], [9.8, -4.0, 29.4]], w: 0.34, seg: 7 },
    { pts: [[7.4, 4.6, 32.0], [4.6, 6.8, 30.0], [3.1, 7.6, 27.0], [2.3, 7.5, 23.6]], w: 0.9, seg: 9 },
    { pts: [[4.2, -1.8, 37.6], [6.6, -2.5, 36.2], [9.6, -2.9, 33.4]], w: 0.36, seg: 7 },
    { pts: [[4.0, -3.6, 34.6], [3.2, -5.6, 31.4], [1.2, -6.9, 28.4]], w: 0.5, seg: 7 },
  ];
  const list = half.flatMap((q) => [q, mirM(q)]);
  list.push(M([0, -2.4, 31.4], [0, -6.0, 33.6], 2.6, 2.5, [0, -1, 0], { n: 9, tone: -0.12 }));

  flesh(S, 'torso', {
    lo: [-13.5, -8.6, 15.4], hi: [13.5, 9, 39.4], h: 0.27, list, straps, mirrored: true, k: 0.6, tris: 4750,
    base: [
      [ell([7.9, 5.0, 5.2], [0, 0.3, 27.6]), 0], [ell([4.9, 3.9, 5.0], [0, 0.6, 20.6]), 2.2], [ell([4.6, 3.6, 2.6], [0, 0.8, 17.4]), 1], [both(ell([2.6, 3.6, 4.6], [6.4, 1.2, 26.4])), 1.6],
      [both(ell([3.3, 3.6, 3.4], [6.6, 0.3, 31.6])), 1.4], [ell([4.6, 3.6, 3.4], [0, 1.6, 32.6]), 1.4],
    ],
    hot: (p) => 0.42 * ss(4.2, 1.6, Math.hypot(p[0], (p[2] - 26.2) * 0.8)) * ss(-3, -5, p[1]),
    skin: neckW,
  });

}

/** Overlapping black scales: `at` the top middle, `dir` the way the point looks, `out` off the skin. */
function scale(S, name, at, dir, out, L, w, t, skin, { point = 1.6, tilt = 0.28, seg = 6, sides = 7 } = {}) {
  const d = unit(dir); const o = across(out, d);
  S.sweep(name, {
    pts: [add(at, mul(o, -0.35)), add(add(at, mul(d, L * 0.45)), mul(o, L * tilt * 0.75)), add(add(at, mul(d, L)), mul(o, L * tilt * 0.55))],
    seg, sides, up: o, round: 0.55, ao: 0.6, caps: true,
    width: (u) => w * (u < 0.45 ? mix(0.82, 1, u / 0.45) : (1 - ((u - 0.45) / 0.55) ** point) + 0.02),
    thick: (u, sa) => t * (sa > 0 ? 1 : 0.4) * (u < 0.55 ? 1 : 1 - 0.85 * ((u - 0.55) / 0.45) ** 1.4),
    paint: ({ t: u, side, top }) => ({ m: 'plate', s: 0.2 + 0.24 * ss(0, 0.5, u) + 0.4 * ss(0.5, 1, Math.max(Math.abs(side), u * 0.98)) * ss(-0.1, 0.3, top) - (top < -0.2 ? 0.3 : 0) }),
    skin,
  });
}
/** A plain horn along pts. */
const horn = (S, name, pts, r, skin, { seg = 9, sides = 7, up = [0, -1, 0.2], flat = 1, base = 0.32 } = {}) => S.sweep(name, {
  pts, seg, sides, up, width: (t) => r * (1 - t ** 1.25) * mix(0.55, 1, ss(0, 0.2, t)) + 0.03, thick: (t) => r * (1 - t ** 1.25) * mix(0.55, 1, ss(0, 0.2, t)) * flat + 0.03, ao: 0.5, caps: false,
  paint: ({ t, a, top }) => ({ m: 'plate', s: base + 0.34 * ss(0.05, 0.8, t) + 0.16 * Math.max(0, top) + 0.05 * Math.cos(a * 2 + t * 9) }), skin,
});

function mantle(S) {
  // plates over the nape and the shoulder blades, the lowest first
  const c = () => [['chest', 1]];
  for (const m of [1, -1]) {
    const X = (p) => (m > 0 ? p : mir(p));
    const pl = (n, at, dir, out, L, w, o) => scale(S, `mantle ${n} ${m}`, X(at), X(dir), X(out), L, w, 1.0, c, o);
    pl('a', [8.4, 3.2, 34.2], [0.35, 0.72, -1], [0.3, 1, 0.55], 5.2, 2.5);
    pl('b', [5.6, 4.0, 35.2], [0.1, 0.8, -1], [0.15, 1, 0.55], 6.4, 2.7);
    pl('c', [2.9, 3.8, 36.0], [-0.12, 0.85, -1], [0.1, 1, 0.55], 7.4, 2.5);
    pl('d', [6.8, 1.2, 35.6], [0.5, 1.0, -0.35], [0.2, 0.3, 1], 4.4, 2.1);
    pl('e', [3.6, 0.8, 37.0], [0.25, 1.0, -0.25], [0.1, 0.35, 1], 4.8, 2.3);
    horn(S, `mantle spike a ${m}`, [[7.0, 3.6, 34.8], [7.6, 5.2, 36.8], [8.2, 6.0, 39.0]].map(X), 1.05, c, { seg: 6 });
    horn(S, `mantle spike b ${m}`, [[3.2, 4.6, 35.8], [3.5, 6.6, 37.4], [3.8, 7.8, 39.2]].map(X), 1.0, c, { seg: 6 });
  }
  scale(S, 'mantle top', [0, 0.6, 37.2], [0, 1, -0.3], [0, 0.35, 1], 5.4, 2.3, 1.2, c);
  // the spine: chevrons, the lower ones under the upper
  const y = [6.4, 7.0, 7.1, 6.9, 6.4, 5.7, 5.1, 4.8]; 
  for (let i = 7; i >= 0; i--) {
    const z = 34.0 - i * 2.15;
    scale(S, `spine ${i}`, [0, y[i] - 0.25, z], [0, i < 2 ? 0.3 : -0.12, -1], [0, 1, 0.1], 4.2, 2.05 - i * 0.06, 1.15, (p) => torsoW([p[0], p[1], z - 1.5]), { tilt: 0.3, point: 1.3 });
  }
}

function briefs(S) {
  const f = field([-8.4, -6.6, 10.6], [8.4, 8, 21.4], 0.24);
  f.add(ell([6.5, 5.3, 1.5], [0, 0.6, 18.4]));
  f.add(cone([0, -1.6, 17.0], [0, -1.7, 13.2], 3.1, 1.4), 1.2);
  f.add(cone([0, 2.2, 16.4], [0, 1.2, 13.4], 3.4, 1.8), 1.2);
  f.add(both(ell([3.1, 2.6, 2.9], [2.5, 3.2, 16.2])), 0.5);
  f.add(both(cone([5.6, -1.6, 18.4], [5.9, 1.6, 19.4], 1.0, 1.0)), 0.8);
  f.sub(cone([0, -7.4, 21.6], [0, -5.2, 20.2], 2.2, 1.6), 0.5);
  f.warp([-8, -6.4, 11], [8, 8, 21], (x, y, z) => 0.16 * ss(0.5, 0, Math.abs(z - 17.4 + 0.35 * Math.abs(x) - (y < 0 ? 0.6 : -1.6))) * -1);
  S.surface('briefs', f, { tris: 900, crease: 0.8, ao: 0.6, paint: (p, n, { cav, ridge }) => ({ m: 'plate', s: 0.42 - 0.8 * cav + 0.5 * (ridge - 0.2) + 0.16 * n[2] }), skin: () => [['body', 1]] });
}

function legs(S) {
  const [h, k, a] = [HP, KN, AN];
  const at = (u, o) => add(lerp3(h, k, u), o); const dn = (u, o) => add(lerp3(k, a, u), o);
  const list = [
    M(at(-0.15, [1.2, -2.2, 0]), at(0.95, [0.2, -2.4, 0.6]), 1.75, 1.6, [0.1, -1, 0.3], { n: 8 }),
    M(at(-0.1, [3.1, -0.4, 0.2]), at(1.0, [2.3, -0.8, 0.8]), 1.75, 1.6, [1, -0.5, 0], { n: 8 }),
    M(at(0.0, [-1.0, -2.0, -1]), at(1.0, [-2.0, -1.2, 0.6]), 1.6, 1.6, [-0.8, -0.8, 0], { n: 7 }),
    M(at(0.0, [-2.0, 0.8, -1]), at(0.9, [-2.0, 1.2, 0]), 1.5, 1.5, [-1, 0.2, 0], { n: 7, tone: -0.08 }),
    M(at(-0.1, [2.6, 2.6, 0]), at(1.0, [1.7, 2.4, -0.4]), 1.7, 1.6, [0.7, 1, 0], { n: 8 }),
    M(at(-0.1, [-0.2, 3.4, 0]), at(1.0, [-0.9, 2.6, -0.4]), 1.7, 1.6, [-0.3, 1, 0], { n: 8 }),
    // the shin, and a calf in two balls
    M(dn(0.05, [1.5, 1.6, 0.2]), dn(0.86, [0.7, 1.1, 0]), 1.75, 1.7, [0.4, 1, 0], { n: 8 }),
    M(dn(0.05, [-1.5, 1.6, 0.2]), dn(0.86, [-0.7, 1.1, 0]), 1.75, 1.7, [-0.4, 1, 0], { n: 8 }),
    M(dn(0.05, [2.2, -0.6, 0]), dn(1.0, [1.2, -0.8, 0]), 1.2, 1.2, [1, -0.5, 0], { n: 6 }),
    M(dn(0.05, [-2.1, -0.6, 0]), dn(1.0, [-1.2, -0.8, 0]), 1.2, 1.2, [-1, -0.5, 0], { n: 6 }),
    M(add(k, [0, -2.2, 0.4]), dn(1.0, [0, -1.6, 0]), 1.25, 1.0, [0, -1, 0], { m: 'bone', tone: -0.06 }),
    M(add(k, [0, -2.55, 2.4]), add(k, [0, -2.5, -1.9]), 1.7, 0.95, [0, -1, 0.1], { m: 'bone', tone: 0.06 }),
  ];
  const straps = [
    { pts: [at(-0.1, [3.0, -2.8, 0.4]), at(0.45, [2.3, -3.5, 0.4]), at(0.95, [1.1, -3.5, 1.0])], w: 0.46, seg: 7 },
    { pts: [at(0.05, [-0.4, -3.9, 0]), at(0.5, [-0.9, -3.9, 0]), at(0.95, [-1.0, -3.5, 0.8])], w: 0.42, seg: 7 },
    { pts: [at(-0.05, [4.6, 1.4, 0.6]), at(0.5, [4.2, 1.3, 0]), at(1.0, [3.2, 0.8, 0]), dn(0.4, [2.7, 0.4, 0])], w: 0.72 },
  ];
  for (const s of ['L', 'R']) {
    flesh(S, `leg ${s}`, {
      lo: [0.2, -7, 2.6], hi: [13.6, 7.2, 21], h: 0.26, list, straps, k: 0.5, tris: 1850,
      base: [[cone(h, k, 3.3, 2.6), 0], [cone(k, a, 2.5, 1.9), 0.6]],
      place: sideOf(s), skin: W(legWL, s),
    });
  }

}

function feet(S) {
  const f = field([-4.4, -8, -0.5], [4.4, 5, 6.4], 0.2);
  f.add(cone([0, 0.4, 5.6], [0, 0.5, 2.6], 2.1, 2.2));
  f.add(ell([2.3, 2.1, 1.9], [0, 1.9, 1.5]), 0.6);
  f.add(ell([3.1, 3.2, 1.75], [0, -1.6, 1.5]), 1.0);
  for (const o of [-1.95, 0, 1.95]) {
    f.add(cone([o * 0.6, -0.4, 3.1], [o * 0.98, -3.6, 1.9], 0.55, 0.75), 0.25);      // the cords over the instep
    f.add(ell([1.12, 1.5, 1.2], [o * 1.08, -4.7 - (o === 0 ? 0.5 : 0), 1.1]), 0.12);
    f.add(ell([0.95, 1.0, 0.8], [o * 1.13, -5.9 - (o === 0 ? 0.5 : 0), 0.65]), 0.3);
  }
  f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.2);
  for (const s of ['L', 'R']) {
    const t = 16 * DEG;
    const c = J.ankle[s]; const k = s === 'L' ? 1 : -1;
    const place = placeAt([c[0], c[1] - 0.4, 0], [[k * Math.cos(t), Math.sin(t), 0], [-k * -Math.sin(t), -(-Math.cos(t)), 0], [0, 0, 1]]);
    S.surface(`foot ${s}`, f, {
      tris: 820, place, crease: 0.7, ao: 0.4, colour: 1.1,
      paint: (p, n, { cav, ridge }) => {
        const bone = p[1] < -3.9 || p[1] > 2.5 || (ridge > 0.42 && p[1] < 0 && p[2] > 1.6);
        return bone ? { m: 'bone', s: 0.86 - 1.0 * cav - 0.1 * ss(1, 0, p[2]) } : { m: 'flesh', s: 0.56 - 0.9 * cav + 0.12 * Math.cos(p[0] * 5) + 0.1 * n[2] };
      },
      skin: (p) => { const w = ss(5.6, 3.8, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; },
    });
  }
}

function arms(S) {
  const [s0, e, w] = [SH, EL, WR];
  const up = (u, o) => add(lerp3(s0, e, u), o); const fo = (u, o) => add(lerp3(e, w, u), o);
  const list = [
    M(up(-0.2, [1.4, -1.4, 0]), up(0.55, [1.6, -1.2, 0]), 2.0, 1.9, [0.7, -1, 0], { n: 8 }),
    M(up(-0.2, [1.8, 1.4, 0]), up(0.55, [1.7, 1.4, 0]), 2.0, 1.9, [1, 0.8, 0], { n: 8 }),
    M(up(0.12, [-0.7, -1.9, 0]), up(1.0, [0.2, -2.0, 0.6]), 2.15, 2.1, [-0.2, -1, 0], { n: 9 }),     // biceps
    M(up(0.1, [-1.4, 1.0, 0]), up(0.95, [-1.5, 1.2, 0.2]), 1.9, 1.8, [-1, 0.6, 0], { n: 8 }),
    M(up(0.15, [0.6, 2.4, 0]), up(0.95, [0.7, 2.2, 0.4]), 2.1, 1.9, [0.2, 1, 0], { n: 9 }),
    M(up(0.45, [2.3, 0.2, 0]), up(1.2, [2.3, 0.2, 0]), 1.5, 1.5, [1, 0, 0], { n: 7 }),
    M(fo(-0.18, [1.9, -1.2, 0]), fo(0.95, [1.0, -1.4, 0]), 1.7, 1.6, [0.9, -1, 0], { n: 8 }),
    M(fo(-0.1, [-0.7, -2.2, 0]), fo(0.95, [-0.6, -1.7, 0]), 1.7, 1.5, [-0.3, -1, 0], { n: 8 }),
    M(fo(-0.05, [-2.0, -0.2, 0]), fo(0.95, [-1.6, 0, 0]), 1.6, 1.5, [-1, 0, 0], { n: 8 }),
    M(fo(0.0, [-0.6, 1.8, 0]), fo(0.95, [-0.4, 1.4, 0]), 1.6, 1.5, [-0.3, 1, 0], { n: 8 }),
    M(fo(0.0, [1.7, 1.2, 0]), fo(0.95, [1.3, 1.1, 0]), 1.6, 1.5, [1, 1, 0], { n: 8 }),
    M(add(e, [0.4, 2.3, 1.2]), add(e, [0.5, 1.9, -1.8]), 1.25, 1.1, [0.3, 1, 0], { m: 'bone' }),         // the point of the elbow
  ];
  const straps = [
    { pts: [up(0.2, [2.9, -2.4, 0]), up(0.6, [2.6, -2.7, 0]), up(1.05, [1.9, -2.7, 0])], w: 0.62, o: [0.8, -1, 0] },
    { pts: [up(0.35, [-2.3, -2.7, 0]), up(0.8, [-1.5, -3.5, 0]), fo(0.12, [-1.3, -3.4, 0]), fo(0.7, [-1.6, -2.5, 0])], w: 0.3, o: [-0.4, -1, 0] },
    { pts: [up(0.98, [1.0, -3.3, 0]), fo(0.4, [0.6, -3.4, 0]), fo(0.8, [0.4, -2.9, 0])], w: 0.3, o: [0.2, -1, 0] },
    { pts: [up(0.35, [1.6, 3.6, 0]), up(0.7, [1.3, 3.9, 0]), add(e, [0.5, 3.3, 0.6])], w: 0.75, o: [0.4, 1, 0] },
    { pts: [add(e, [0.5, 3.0, -1.4]), fo(0.5, [0.5, 2.9, 0]), fo(0.9, [0.4, 2.4, 0])], w: 0.5, o: [0.3, 1, 0] },
  ];
  for (const s of ['L', 'R']) {
    flesh(S, `arm ${s}`, {
      lo: [5.5, -6.5, 13.4], hi: [23.6, 7, 35.6], h: 0.27, list, straps, k: 0.5, tris: 1850,
      base: [[ell([3.0, 3.0, 3.0], s0), 0], [cone(s0, e, 2.7, 2.5), 0.4], [cone(e, w, 2.6, 2.1), 0.5]],
      place: sideOf(s), skin: W(armWL, s),
    });
    const X = (p) => (s === 'L' ? p : mir(p));

    horn(S, `elbow blade ${s}`, [add(e, [1.9, 1.2, -2.6]), add(e, [3.1, 1.6, -0.4]), add(e, [3.7, 1.9, 2.4]), add(e, [3.5, 2.2, 4.8])].map(X), 1.35, () => [[`fore${s}`, 1]], { flat: 0.6, up: X([0.4, -1, 0]), seg: 8 });
  }
}

function hands(S) {
  // a fist in its own frame: x to the thumb side, y along the forearm, z out of the back of the hand
  const f = field([-3.6, -2.4, -3.2], [3.6, 5.8, 2.8], 0.16);
  f.add(cone([0, -1.8, 0], [0, 0.6, 0], 1.35, 1.5));
  f.add(rbox([1.8, 1.6, 1.25], [0, 1.9, 0], 0.8), 0.7);
  for (let i = 0; i < 4; i++) {
    const x = 1.42 - i * 0.95; const y = 3.2 - Math.abs(i - 1.2) * 0.13;
    const q = [[x, y - 1.6, 0.75], [x, y, 0.85], [x, y + 0.98, -0.25], [x, y - 0.1, -1.6], [x, y - 1.2, -1.4]];
    const r = [0.42, 0.7, 0.64, 0.58, 0.5];
    const g = field(f.lo, f.hi, f.h);
    for (let j = 0; j < 4; j++) g.add(cone(q[j], q[j + 1], r[j], r[j + 1]), 0.12);
    for (let o = 0; o < f.v.length; o++) { const a = f.v[o]; const b = g.v[o]; const h = Math.max(0.14 - Math.abs(a - b), 0) / 0.14; f.v[o] = Math.min(a, b) - h * h * 0.035; }
  }
  f.add([cone([1.95, 0.8, -0.4], [2.15, 2.5, -1.3], 0.85, 0.74), cone([2.15, 2.5, -1.3], [0.55, 3.3, -2.15], 0.72, 0.58)], 0.2);
  for (const s of ['L', 'R']) {
    const y = unit(add(unit(sub(J.wrist[s], J.elbow[s])), [0, -0.12, -0.35])); const k = s === 'L' ? 1 : -1;
    const z = across([0.75 * k, -0.8, 0], y);
    const x0 = cross(y, z); const X = dot(x0, [-k, -0.6, 0]) > 0 ? x0 : mul(x0, -1);
    S.surface(`fist ${s}`, f, {
      tris: 1150, place: placeAt(J.wrist[s], [X, y, z], 1.52), ao: 0.5, crease: 0.6, error: 0.03, colour: 1.1,
      skin: (p) => { const h = ss(-0.8, 0.6, dot(sub(p, J.wrist[s]), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; },
      paint: (p, n, { cav, ridge }) => {
        const cord = p[2] > 0.5 && p[1] < 2.7 && Math.abs(((p[0] + 0.48 + 9.5) % 0.95) - 0.475) < 0.17;
        const bone = p[1] > 2.6 || (p[2] < -0.9 && p[1] > 1.4) || p[0] > 1.75;
        return bone || cord ? { m: 'bone', s: 0.86 - 1.5 * cav + 0.1 * ridge - (p[2] < 0 ? 0.08 : 0) } : { m: 'flesh', s: 0.58 - 0.9 * cav + 0.1 * ridge };
      },
    });
  }
}

function pads(S) {
  const c = PAD; const o = (d) => add(c, d);
  const tilt = 20 * DEG; const B = [[Math.cos(tilt), 0, -Math.sin(tilt)], [0, 1, 0], [Math.sin(tilt), 0, Math.cos(tilt)]];
  const f = field([4.5, -7, 25], [20.5, 7.4, 38.6], 0.24);
  // two shells, the upper a step over the lower, and the ridges over the top
  f.add(ell([4.75, 4.7, 5.2], o([0.1, 0, -0.3]), B));
  f.add(ell([4.95, 5.05, 4.2], o([0.35, 0, 1.3]), B), 0.03);
  f.add(cone(o([-3.6, -0.4, 4.0]), o([4.4, -0.8, 3.0]), 0.7, 0.9), 0.5);          // the ridge the horn stands on
  f.add(cone(o([0.6, -4.2, 2.2]), o([0.8, 4.2, 2.6]), 0.55, 0.6), 0.6);
  f.sub(ell([4.35, 4.35, 5.4], o([-0.7, 0.0, -2.9]), B), 0.3);         // hollow under it
  f.sub(rbox([9, 9, 3], o([-1, 0, -6.3]), 0.1, B), 0.25);
  const eye = J.padEye.L; const en = unit([0.42, -1, 0.05]); const ex = across([1, 0.3, -0.55], en); const EB = [ex, en, cross(ex, en)];
  f.add(ell([2.35, 0.8, 1.6], add(eye, mul(en, -0.35)), EB), 0.4);    // the lids' bulge
  f.sub(ell([1.62, 0.95, 0.84], add(eye, mul(en, 0.42)), EB), 0.12);

  for (const s of ['L', 'R']) {
    const X = (p) => (s === 'L' ? p : mir(p)); const w = () => [[`pad${s}`, 1]];
    S.surface(`pad ${s}`, f, {
      tris: 1150, place: sideOf(s), crease: 0.8, ao: 0.55, skin: w,
      paint: (p, n, { cav, ridge }) => {
        const q = sub(p, eye); const e = Math.hypot(dot(EB[0], q) / 1.66, dot(EB[2], q) / 0.88);
        if (e < 1 && p[1] < -2) return { m: 'ink', s: 0.5 };
        return { m: 'plate', s: 0.46 - 0.85 * cav + 0.6 * (ridge - 0.22) + 0.2 * n[2] - 0.1 * n[1] - 0.25 * ss(1.35, 1.0, e) };
      },
    });
    const g = field([11, -7, 29.6], [17.4, -2.6, 33.8], 0.12);
    g.add(ell([1.5, 0.55, 0.74], add(eye, mul(en, -0.18)), EB));
    S.surface(`pad eye ${s}`, g, {
      tris: 130, place: sideOf(s), ao: 0, whole: true, skin: () => [[`padEye${s}`, 1]],
      paint: (p) => { const q = sub(p, eye); const a = dot(EB[0], q); const b = dot(EB[2], q); const slit = Math.hypot(a / 0.2, b / 0.8); return slit < 1 ? { m: 'gem', s: 1, glow: 1 } : { m: 'gem', s: 0.78 - 0.5 * Math.hypot(a / 1.5, b / 0.74), glow: 0.7 }; },
    });
    horn(S, `pad horn ${s}`, [o([1.6, -0.6, 3.2]), o([2.4, -1.0, 5.2]), o([2.6, -1.2, 6.8]), o([2.2, -1.2, 8.2])].map(X), 1.9, w, { seg: 10, sides: 8 });
    horn(S, `pad horn b ${s}`, [o([3.8, 1.8, 1.6]), o([5.2, 2.4, 2.6]), o([5.9, 2.7, 4.0])].map(X), 1.15, w, { seg: 6 });
  }
}

/** A band round `ax` at c: inner radius R, wall w, half height h, with a rounded edge. */
const band = (c, ax, R, w, h) => {
  const n = unit(ax); const B = R + w + h;
  return { lo: c.map((v) => v - B), hi: c.map((v) => v + B), d: (x, y, z) => { const q = [x - c[0], y - c[1], z - c[2]]; const t = dot(q, n); const r = Math.hypot(...sub(q, mul(n, t))); const a = Math.abs(r - R) - w + 0.18; const b = Math.abs(t) - h + 0.18; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.18; } };
};
/** One oval link: centre c, its long axis d, its flat side n. */
function link(S, name, c, d, n, skin, k = 1, open = 0) {
  const D = unit(d); const X = cross(D, across(n, D));
  const N = 9;
  const pts = Array.from({ length: N }, (_, i) => { const a = (open + (i / (N - 1)) * (2 - 2 * open)) * Math.PI - Math.PI / 2; return add(c, add(mul(D, 1.16 * k * Math.sin(a)), mul(X, 0.72 * k * Math.cos(a)))); });
  S.sweep(name, { pts, seg: 8, sides: 4, up: across(n, D), width: () => 0.27 * k, ao: 0.4, caps: open > 0, paint: ({ a, t }) => ({ m: 'gold', s: 0.52 + 0.24 * Math.sin(a) + 0.18 * Math.sin(t * 6.28) }), skin });
}

function cuffs(S) {
  for (const s of ['L', 'R']) {
    const X = (p) => (s === 'L' ? p : mir(p));
    const gold = (p, n, { cav, ridge }) => ({ m: 'gold', s: 0.72 - 0.7 * cav + 0.75 * (ridge - 0.2) + 0.2 * n[2] + 0.13 * Math.sin(Math.atan2(n[1], n[0]) * 3 + 0.8) });
    const wf = field([12, -8, 11], [25, 5, 22], 0.2);
    wf.add(band(CUFF, fore, 3.2, 0.52, 1.5));
    wf.add(band(add(CUFF, mul(fore, 1.35)), fore, 3.35, 0.55, 0.3), 0.15); wf.add(band(add(CUFF, mul(fore, -1.35)), fore, 3.35, 0.55, 0.3), 0.15);
    wf.add(ell([0.9, 1.0, 1.1], add(CUFF, [3.8, -0.9, 0])), 0.3);
    S.surface(`wrist cuff ${s}`, wf, { tris: 400, crease: 0.6, place: sideOf(s), paint: gold, skin: () => [[`fore${s}`, 1]], ao: 0.6, whole: true });
    const af = field([2, -5, 2], [14, 7, 8.4], 0.2); const ac = [7.6, 0.6, 5.3]; const an = unit([0, -0.12, 1]);
    af.add(band(ac, an, 2.85, 0.52, 1.1)); af.add(band(add(ac, mul(an, 1.0)), an, 3.0, 0.52, 0.28), 0.15); af.add(band(add(ac, mul(an, -1.0)), an, 3.0, 0.52, 0.28), 0.15);
    af.add(ell([0.9, 0.9, 0.9], [10.5, 2.0, 5.1]), 0.3);
    S.surface(`ankle cuff ${s}`, af, { tris: 340, crease: 0.6, place: sideOf(s), paint: gold, skin: () => [[`shin${s}`, 0.35], [`foot${s}`, 0.65]], ao: 0.6, whole: true });
    // torn chains: the wrists' hang plumb, the ankles' trail out over the ground
    const top = J.chain.L;
    for (let i = 0; i < 5; i++) link(S, `wchain ${s}.${i}`, X(add(top, [0.35 + 0.1 * Math.sin(i * 2), 0, -1.0 - i * 1.75])), X([0.06 * Math.cos(i), 0, 1]), i % 2 ? X([1, 0.3, 0]) : X([0.3, -1, 0]), () => [[`wchain${s}`, 1]], 1.0, i === 4 ? 0.14 : 0);
    const run = [[11.4, 2.9, 4.4], [12.9, 3.7, 3.1], [14.3, 4.5, 1.75], [15.9, 5.2, 0.8], [17.7, 5.6, 0.55]];
    run.forEach((p, i) => { const d = sub(run[Math.min(4, i + 1)], run[Math.max(0, i - 1)]); link(S, `achain ${s}.${i}`, X(p), X(d), i % 2 ? X([0, 0.2, 1]) : X([0.4, -1, 0.3]), () => [[`achain${s}`, 1]], 0.95, i === 4 ? 0.14 : 0); });
  }
}

function core(S) {
  const c = J.core; const w = 1.75; const h = 2.75; const d = 1.5;
  const nrm = 1 / Math.hypot(1 / w, 1 / d, 1 / h);
  const f = field([-2.6, -8.6, 22.6], [2.6, -3.8, 29.8], 0.14);
  f.add({ lo: [c[0] - w, c[1] - d, c[2] - h], hi: [c[0] + w, c[1] + d, c[2] + h], d: (x, y, z) => (Math.abs(x - c[0]) / w + Math.abs(y - c[1]) / d + Math.abs(z - c[2]) / h - 1) * nrm });
  S.surface('core', f, {
    tris: 260, ao: 0, whole: true, colour: 1.4, skin: () => [['core', 1]],
    paint: (p) => {
      const x = p[0]; const z = p[2] - c[2]; const e = Math.abs(x) / w + Math.abs(z) / h;
      if (e > 0.82) return { m: 'gem', s: 0.9, glow: 0.9 };
      if (x < 0) return z > 0 ? { m: 'gem', s: 0.95, glow: 0.8 } : { m: 'gem', s: 0.55, glow: 0.7 };
      return z > 0 ? { m: 'gem', s: 0.6, glow: 0.7 } : { m: 'gem', s: 0.32, glow: 0.6 };
    },
  });
}

function head(S) {
  const at = { place: headPlace, whole: true, skin: () => [['head', 1]] };
  // the red face: cheeks, a heavy upper lip, a short broad nose
  const f = field([-4.4, -5.6, -3.4], [4.4, 3, 3.4], 0.14);
  f.add(ell([2.9, 2.9, 2.6], [0, -0.4, 0.2]));
  f.add(both(cone([0.9, -3.5, -0.75], [2.7, -1.9, -0.1], 0.62, 0.75)), 0.5);              // the cheek pulled up by the snarl
  f.add(ell([2.1, 1.35, 0.72], [0, -2.95, -1.05]), 0.6);
  f.add(cone([0, -3.0, 0.8], [0, -4.0, -0.35], 0.5, 0.6), 0.4);
  f.add(both(ell([0.48, 0.5, 0.32], [0.55, -3.95, -0.45])), 0.25);
  f.sub(both(ell([1.2, 0.8, 0.42], [1.55, -3.6, 0.3], eyeB())), 0.12);
  f.sub(both(cone([0.75, -4.5, 0.05], [2.1, -3.75, -0.95], 0.08, 0.08)), 0.3);
  f.sub(both(cone([0.35, -4.2, 0.35], [1.0, -3.95, -0.1], 0.05, 0.05)), 0.2);
  f.sub(rbox([3.2, 3, 1.2], [0, -3.4, -2.75], 0.15), 0.1);
  S.surface('face', f, {
    ...at, tris: 1500, crease: 0.6, error: 0.03, colour: 1.1, ao: 0.4,
    paint: (p, n, { cav, ridge }) => {
      const q = [Math.abs(p[0]) - 1.5, p[1] + 3.3, p[2] - 0.35]; const B = eyeB();
      if (Math.hypot(dot(B[0], q) / 1.25, dot(B[2], q) / 0.5) < 1 && p[1] < -1.6) return { m: 'ink', s: 0.3 };
      if (p[2] < -1.45 && n[2] < -0.5) return { m: 'ink', s: 0.8 };
      return { m: 'flesh', s: 0.62 - 0.9 * cav + 0.25 * (ridge - 0.2) + 0.12 * n[2] };
    },
  });
  // the helm: a dome to the nape, cheek guards, the wedge between the eyes
  const h = field([-5.4, -6.4, -5], [5.4, 5.4, 6], 0.16);
  h.add(ell([3.75, 3.9, 3.6], [0, 0.6, 1.0]));
  h.add(ell([3.3, 2.6, 2.8], [0, 1.9, -0.8]), 0.8);
  h.add(ell([1.5, 3.9, 3.7], [0, 0.5, 1.35]), 0.05);                                   // the middle plate over the dome
  h.sub(rbox([3.0, 3, 2.6], [0, -3.6, -1.15], 0.5), 0.25);
  const cb = (a) => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
  h.add(both(rbox([0.55, 1.5, 2.5], [3.15, -1.5, -1.0], 0.4, cb(-0.25))), 0.3);         // flat cheek guards down to the chin
  h.add(both(rbox([0.7, 1.5, 2.1], [3.45, 0.9, -0.9], 0.5, cb(0.1))), 0.2);
  // the brow: heavy plates running down into the bridge of the nose, over the eyes
  h.add(both(cone([0.3, -4.3, 0.75], [3.3, -2.75, 2.1], 0.62, 1.0)), 0.15);
  h.add(cone([0, -3.4, 3.0], [0, -4.6, 0.1], 0.95, 0.3), 0.08);
  S.surface('helm', h, {
    ...at, tris: 1900, crease: 0.7, error: 0.04, ao: 0.5,
    paint: (p, n, { cav, ridge }) => ({ m: 'plate', s: 0.5 - 0.9 * cav + 0.75 * (ridge - 0.22) + 0.16 * n[2] }),
  });
  for (const m of [1, -1]) {
    const X = (p) => headPlace.p([p[0] * m, p[1], p[2]]);
    horn(S, `brow horn ${m}`, [[0.9, -3.6, 1.2], [2.6, -3.2, 2.2], [4.0, -2.4, 3.5], [4.5, -1.9, 5.2], [4.1, -1.8, 6.9]].map(X), 1.35, () => [['head', 1]], { seg: 13, sides: 8, base: 0.4 });
    horn(S, `crown horn ${m}`, [[2.0, 2.0, 3.6], [2.7, 3.6, 4.6], [3.0, 4.8, 6.2]].map(X), 0.85, () => [['head', 1]], { seg: 6 });
  }
  // the jaw: the black chin guard with its row of teeth
  const j = field([-4, -6, -4.8], [4, 2, -0.4], 0.14);
  j.add(both(cone([2.75, -0.6, -2.2], [1.5, -3.7, -2.95], 0.85, 0.85)));
  j.add(rbox([1.75, 0.75, 0.75], [0, -3.75, -2.95], 0.35), 0.25);
  j.add(rbox([1.0, 0.7, 0.6], [0, -4.05, -3.6], 0.3), 0.2);
  j.add(ell([2.2, 1.9, 0.6], [0, -2.4, -2.6]), 0.2);
  S.surface('jaw', j, {
    place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 620, crease: 0.6, ao: 0.4,
    paint: (p, n, { cav, ridge }) => (n[2] > 0.5 && p[1] > -3.7 && Math.abs(p[0]) < 1.9 ? { m: 'ink', s: 1 } : { m: 'plate', s: 0.42 - 0.7 * cav + 0.55 * (ridge - 0.2) + 0.1 * n[2] }),
  });

  // clenched: two flush rows, and the tusks up from the corners
  const tb = (a) => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
  const row = (z, hz, list) => list.map(([x, y, w, a]) => ({ box: rbox([w, 0.3, hz], [x, y, z], 0.13, tb(a)), x }));
  const rowOf = (name, joint, z, hz) => {
    const t = field([-2.8, -5.4, -3.2], [2.8, -1.8, 0.4], 0.09);
    for (const { box, x } of row(z, hz, [[0.4, -4.0, 0.37, 0.05], [1.12, -3.82, 0.35, 0.36], [1.68, -3.42, 0.33, 0.75]])) t.add(x ? both(box) : box, 0.03);
    if (joint === 'jaw') t.add(both(cone([1.95, -3.62, -2.2], [2.3, -3.85, -0.45], 0.46, 0.06)), 0.05);
    S.surface(name, t, { place: headPlace, whole: true, tris: joint === 'jaw' ? 330 : 190, crease: 0.4, ao: 0.25, skin: () => [[joint, 1]], paint: (p, n, { cav }) => ({ m: 'bone', s: 0.94 - 1.0 * cav }) });
  };
  rowOf('upper teeth', 'head', -1.62, 0.32);
  rowOf('lower teeth', 'jaw', -2.18, 0.28);
  for (const s of ['L', 'R']) {
    const e = field([0.2, -4.6, -0.6], [2.9, -2.2, 1.3], 0.08);
    e.add(ell([0.92, 0.42, 0.28], [1.55, -3.24, 0.26], eyeB()));
    S.surface(`eye ${s}`, e, {
      place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), whole: true, skin: () => [[`eye${s}`, 1]], tris: 90, ao: 0,
      paint: (p) => ({ m: 'eye', s: 1 - 0.75 * Math.abs(p[0] - 1.35), glow: 0.9 }),
    });
  }
}
/** The eye's own axes: its outer corner raised. */
function eyeB() {
  const x = unit([0.88, 0.34, 0.36]); const y = across([0.35, -0.95, 0], x);
  return [x, y, cross(x, y)];
}

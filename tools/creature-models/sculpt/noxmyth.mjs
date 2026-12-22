// Noxmyth (Dark / Mystic, legendary): Lumyth's dark twin, a hooded queen of the eclipse. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a scowling slate-blue face with violet slits of eyes deep in a black hood whose lining burns dark red; an iron
// crown of spikes with ember gems; an eclipse (a black sun in a ring of fire) on the brow, on the back of the hood and on both
// wings; plate armour with a gold crescent on the chest, big round pauldrons with a horn, a V of belts and two tassets; FOUR arms,
// the upper pair raised, the lower pair held out, all palms up; a tattered cape, red inside, a red whirl round a black hole on its
// back; a black hole in the belly out of which a rope of shadow pours, swings to its left and coils round a dying red sun.
// The stance is the game's: facing -Y, everything but the curl and the rope mirrored.
//
// The painting tools, the rope, the wings and the cape are Lumyth's (lumyth.mjs). make(opts) is shared with noxmyth_majin.mjs.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { chainW } from './lib/parts.mjs';
import * as L from './lumyth.mjs';

const { bands, kit, onto, openHand, rope, sky, skyRamps } = L;
const X = (p, m) => [p[0] * m, p[1], p[2]];

export const NOXMYTH = {
  ramps: {
    face: [[0, '#0a0c20'], [0.3, '#1e2744'], [0.6, '#3a4a70'], [0.82, '#586c94'], [1, '#8298bc']],
    hand: [[0, '#10102c'], [0.3, '#2a2c5a'], [0.6, '#484d88'], [0.82, '#6a70b0'], [1, '#9ca2d8']],
    steel: [[0, '#05050e'], [0.25, '#1a1c30'], [0.5, '#363a54'], [0.72, '#666a86'], [0.88, '#a8acc2'], [1, '#eceef6']],
    ink: [[0, '#04030a'], [1, '#17142c']],
    eye: [[0, '#2a0a68'], [0.3, '#5a20c4'], [0.55, '#8c4cf4'], [0.78, '#d49cff'], [1, '#ffffff']],
    gold: [[0, '#5a2408'], [0.3, '#a8501a'], [0.6, '#ee9038'], [0.85, '#ffc478'], [1, '#fff0c8']],
    ember: [[0, '#3c0408'], [0.3, '#8c1410'], [0.6, '#e04018'], [0.85, '#ff8c3c'], [1, '#ffe4a4']],
    red: [[0, '#1a0208'], [0.3, '#56060e'], [0.6, '#a01418'], [0.85, '#e8342c'], [1, '#ff8a6c']],
    star: [[0, '#c8405a'], [1, '#ffd0d8']],
    moon: [[0, '#ee9038'], [1, '#ffd890']],
  },
  // hue 0 black night, 1/3 slate blue, 2/3 dark red, 1 burning red
  sky: [
    [0, [[0, '#02020a'], [0.3, '#0a0a1c'], [0.6, '#151530'], [0.85, '#26264a'], [1, '#3e3e6c']]],
    [1 / 3, [[0, '#050816'], [0.3, '#121b36'], [0.6, '#223458'], [0.85, '#385078'], [1, '#5a78a4']]],
    [2 / 3, [[0, '#0a020a'], [0.3, '#2c0a16'], [0.6, '#5c121c'], [0.85, '#8e1e22'], [1, '#c03a34']]],
    [1, [[0, '#1a0306'], [0.3, '#560a10'], [0.6, '#a01a1c'], [0.85, '#dc4030'], [1, '#ff9068']]],
  ],
  hair: [[0, 0, 0.5], [0.14, 0.02, 0.66], [0.28, 0.33, 0.6], [0.4, 0.2, 0.56], [0.5, 0.8, 0.62], [0.58, 0.96, 0.72], [0.66, 0.6, 0.5], [0.8, 0, 0.42]],
  rope: [[0, 0.55], [0.3, 0.66], [0, 0.66], [0.98, 0.72], [0.7, 0.62], [0.3, 0.76], [0, 0.6], [0.33, 0.66], [0, 0.5], [0.85, 0.6], [0.02, 0.62]].map(([h, s]) => ({ h, s })),
  ropeSeg: 42,
  curl: [{ h: 0, s: 0.5 }, { h: 0.95, s: 0.7 }, { h: 0.66, s: 0.62 }, { h: 0, s: 0.56 }, { h: 0.3, s: 0.62 }, { h: 0, s: 0.4 }, { h: 0.8, s: 0.6 }],
  locks: [{ h: 0, s: 0.56 }, { h: 0.7, s: 0.66 }, { h: 0.02, s: 0.5 }],
  loose: [{ h: 0, s: 0.5 }, { h: 0.7, s: 0.6 }, { h: 0.02, s: 0.46 }, { h: 0.3, s: 0.5 }],
  cape: [[0, 0, 0.5], [0.12, 0.3, 0.62], [0.22, 0.33, 0.76], [0.32, 0, 0.5], [0.42, 0.7, 0.66], [0.5, 1, 0.76], [0.58, 0.72, 0.6], [0.68, 0, 0.42], [0.8, 0.3, 0.66], [0.9, 0.05, 0.5]],
  capeCore: { h: 0, s: 0.04 },
  lining: { h: 0.72, s: 0.36 },
  tatter: (u) => 0.1 * Math.max(0, Math.sin(u * 47 + 2 * Math.sin(u * 13))) ** 1.5 * ss(0.46, 0.3, Math.abs(u - 0.5)) + 0.16 * Math.max(0, Math.sin(u * 83 + 1)) ** 4,
  collar: false,
  ribbon: { h: 0.02, s: 0.7, tip: 0.52 },
  glare: 24,
  claw: { m: 'hand', s: 0.4 },
  cracks: null,
};

// ---- the skeleton's numbers ---------------------------------------------------------------------------------------------------

const HC = [0, 0.2, 30.4]; const HE = [5.9, 5.6, 5.9];
const FC = [0, -0.95, 29.3]; const FE = [4.35, 4.3, 4.4];
const COL = [
  [-0.1, -0.9, 19.2], [-0.6, -1.1, 17.4], [-1.6, -0.7, 15.4], [-1.2, 0.0, 13.0], [1.2, 0.7, 11.3], [4.7, 1.2, 10.6], [8.1, 1.2, 9.4], [9.6, 0.6, 7.0],
  [8.0, 0.0, 5.0], [5.6, -0.3, 5.3], [2.7, -0.4, 7.25], [-0.75, -0.4, 5.7], [-0.95, -0.4, 2.2], [2.0, -0.4, 0.55], [4.9, -0.4, 1.1], [5.9, -0.4, 2.5],
];
const COL_R = [2.3, 2.9, 3.2, 3.1, 2.8, 2.4, 2.0, 1.6, 1.3, 1.15, 1.05, 0.95, 0.8, 0.6, 0.32, 0.05];
const TAIL_N = 6;
const colW = (t) => chainW('tail', TAIL_N, 'body', Math.min(1, t / 0.72), 0.92);
const EYE = [2.05, 28.9];
export const HOLE = [-0.45, -3.75, 16.9];
export const J = {
  ...L.J,
  body: [0, 0, 19.6], chest: [0, 0, 22.0], head: [0, 0, 26.0],
  shoulder: { L: [3.3, -0.2, 24.3], R: [-3.3, -0.2, 24.3] }, elbow: { L: [5.9, -1.0, 22.5], R: [-5.9, -1.0, 22.5] }, wrist: { L: [7.3, -2.7, 24.1], R: [-7.3, -2.7, 24.1] },
  tail: Array.from({ length: TAIL_N }, (_, i) => spline(COL, (i / TAIL_N) * 0.92 * 0.72)),
  eye: { L: [EYE[0], -4.75, EYE[1]], R: [-EYE[0], -4.75, EYE[1]] }, eyeRot: { L: [0, -NOXMYTH.glare, 0], R: [0, NOXMYTH.glare, 0] },
  orb: [0, -0.2, 23.2],
};
/** The lower pair of arms. */
export const J2 = {
  shoulder: { L: [2.6, -0.4, 21.3], R: [-2.6, -0.4, 21.3] }, elbow: { L: [5.5, -1.1, 19.9], R: [-5.5, -1.1, 19.9] }, wrist: { L: [7.9, -2.9, 19.9], R: [-7.9, -2.9, 19.9] },
};

const HEADW = () => [['head', 1]];
const trunkW = (p) => { const c = ss(19.8, 22.6, p[2]); return [['body', 1 - c], ['chest', c]]; };

export function build() { return make(NOXMYTH); }

export function make(o) {
  const ramps = { ...o.ramps, ...skyRamps(o.sky) };
  const S = sculpture(ramps);
  const c = { S, K: kit(S, ramps), o: { ...o, col: COL, colR: COL_R, ropeSkin: (p, { t }) => colW(t), wing: wing(o) } };
  hood(c); face(c); crown(c); armour(c); arms(c);
  L.hairRope(c); L.cape(c); L.wings(c); L.ribbons(c); orb(c);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.004 });
}

/** A black sun in a ring of fire, lying on a surface at `at` facing `out`. */
function eclipse({ S, K, o }, name, { at, out, up = [0, 0, 1], r, skin, glow = 0.35, lift = 0.08 }) {
  const n = unit(out); const p = add(at, mul(n, lift));
  K.star(`${name} rays`, { at: p, out: n, up, r: r * 1.85, inner: 0.62, points: 8, h: 0.03, m: 'ember', s: 0.82, glow, back: false, skin });
  const U = across(up, n); const B = cross(U, n);
  S.sweep(`${name} ring`, { pts: Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return add(add(p, mul(n, 0.06)), add(mul(U, Math.cos(a) * r * 1.02), mul(B, Math.sin(a) * r * 1.02))); }), seg: 16, sides: 4, caps: false, up: n, width: () => r * 0.13, thick: r * 0.12, ao: 0, occludes: false, paint: () => ({ m: 'gold', s: o.slash ? 0.74 : 0.9, glow }), skin });
  K.star(`${name} disc`, { at: add(p, mul(n, 0.05)), out: n, up, r: r * 0.98, inner: 1, points: 8, h: 0.08, m: 'ink', s: 0.1, back: false, skin, ao: 0 });
  if (o.slash) S.sweep(`${name} slash`, { pts: [-1, 0, 1].map((q) => add(add(p, mul(n, 0.16)), add(mul(U, q * r * 0.62), mul(B, q * r * 0.5)))), seg: 4, sides: 4, caps: false, up: n, width: (t) => 0.02 + r * 0.12 * Math.sin(Math.PI * t), thick: 0.04, ao: 0, occludes: false, paint: () => ({ m: 'ember', s: 0.75, glow }), skin });
}
/** A crack that glows, on a surface: `pts` its zigzag. */
function crack({ S }, name, pts, w, up, skin) {
  S.sweep(name, { pts, seg: Math.max(5, (pts.length - 1) * 3), sides: 4, round: 0.6, caps: false, up, width: (t) => 0.015 + 0.72 * w * Math.sin(Math.PI * clamp(0.08 + 0.92 * t)) ** 0.7, thick: 0.07, ao: 0, occludes: false, paint: ({ t }) => ({ m: 'ember', s: 0.76 - 0.2 * t, glow: 0.35 }), skin });
}

function hood(c) {
  const { S, o } = c;
  const col = bands(o.hair);
  const f = field([-7.4, -7.4, 23.4], [7.4, 7.4, 38], 0.15);
  f.add(ell(HE, HC));
  f.add(cone([0, 1.6, 27.6], [0, 1.6, 25.2], 4.4, 3.6), 1.6);
  f.add(cone([0, -3.6, 34.4], [0, -4.9, 33.4], 1.3, 0.5), 1.6);                       // the hood comes to a point over the brow
  f.warp([-7.4, -7.4, 23.4], [7.4, 7.4, 38], (x, y, z) => { const w = L.swirl([x, y, z], HC, HE); return 0.2 * Math.cos(w.ph * 5 * Math.PI * 2) * ss(0.12, 0.5, w.al) + 0.06 * Math.cos(w.ph * 13 * Math.PI * 2); });
  f.sub(ell([4.2, 3.5, 4.35], [0, -6.1, 29.2]), 0.4);
  S.surface('hood', f, {
    tris: 2500, crease: 0.8, ao: 0.55, colour: 1.2, error: 0.04, skin: HEADW,
    paint: (p, n, { cav, ridge }) => {
      const w = L.swirl(p, HC, HE); const k = col(w.ph * 2);
      const q = Math.hypot(p[0] / 4.4, (p[2] - 29.2) / 4.6);
      if (p[1] < -1.8 && q < 1.02) return { m: 'red', s: 0.5 - 0.3 * cav - 0.25 * ss(0.95, 0.75, q) };      // the lining
      return { m: sky(k.h), s: k.s - 0.4 * cav + 0.35 * (ridge - 0.4) + 0.05 * Math.cos(w.ph * 13 * Math.PI * 2) };
    },
  });
  // the hem of the hood: a dark roll, a burning line inside it
  const ring = (th, off) => Array.from({ length: 21 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2 + Math.PI; const s = Math.sin(th * DEG);
    const d = unit([s * Math.sin(a), -Math.cos(th * DEG), s * Math.cos(a) * 1.04]);
    return onto(f, add(add(HC, [0, 0, -1.1]), mul(d, 10)), mul(d, -1), off);
  });
  const outer = ring(52, 0.0); const inner = ring(45.5, -0.05);
  const band = (name, pts, w, th, paint) => S.sweep(name, { pts, seg: 32, sides: 5, round: 0.7, caps: false, up: (t) => sub(spline(pts, t), [0, 1, 29]), width: () => w, thick: th, ao: 0.4, paint, skin: HEADW });
  band('hem', outer, 0.5, 0.34, ({ top, side }) => ({ m: 'g3', s: 0.56 + 0.26 * top - 0.14 * Math.abs(side) }));
  band('hem glow', inner, 0.26, 0.2, ({ top }) => ({ m: 'red', s: 0.7 + 0.12 * top, glow: o.cracks ? 0.12 : 0 }));
  const back = unit([0.05, 1, 0.22]);
  const bp = onto(f, add(HC, mul(back, 10)), mul(back, -1));
  eclipse(c, 'eclipse back', { at: bp, out: back, r: 1.35, skin: HEADW, lift: 0.2 });
  if (o.cracks) {
    const H = (x, z) => onto(f, [x, 9, z], [0, -1, 0], 0.04); const up = [0, 1, 0.2];
    crack(c, 'crack back 1', [[0.6, 29.9], [0.9, 28.9], [0.4, 28.0], [0.8, 27.0]].map(([x, z]) => H(x, z)), 0.13, up, HEADW);
    crack(c, 'crack back 2', [[2.0, 31.4], [2.9, 30.6], [3.0, 29.6], [3.8, 28.8]].map(([x, z]) => H(x, z)), 0.12, up, HEADW);
    crack(c, 'crack back 3', [[-1.8, 31.5], [-2.8, 30.9], [-3.4, 29.7]].map(([x, z]) => H(x, z)), 0.12, up, HEADW);
  }
  // the curl off the crown and the locks that fall out of the hood
  const cw = (t) => chainW('curl', L.CURL_N, 'head', clamp((t - 0.16) / 0.84), 0.9);
  rope(S, 'curl', { pts: L.CURL, R: (t) => spline1([0.8, 1.7, 1.85, 1.7, 1.45, 1.15, 0.85, 0.5, 0.05], t), n: 7, seg: 26, sides: 4, twist: 1.9, depth: 0.9, up: [0, -1, 0.2], col: (i) => o.curl[i % o.curl.length], coreM: { m: 'g0', s: 0.3 }, skin: (p, { t }) => cw(t) });
  const strand = (name, pts, w, th, h, k, seg) => S.sweep(name, {
    pts, seg, sides: 5, round: 0.5, caps: false, up: (t, tan) => across([k === 'L' ? 0.5 : -0.5, -1, 0.1], tan), width: (t) => w * Math.sin(Math.PI * clamp(0.12 + t * 0.88)) ** 0.7 + 0.03, thick: (t) => th * Math.sin(Math.PI * clamp(0.12 + t * 0.88)) ** 0.7 + 0.03, ao: 0.5,
    paint: ({ t, top, side }) => ({ m: sky(h.h), s: h.s - (top < 0 ? 0.2 : 0.16 * side * side) + 0.1 * Math.sin(t * 8) }), skin: (p, { t }) => { const q = ss(0.08, 0.6, t); return [['head', 1 - q], [`lock${k}`, q]]; },
  });
  for (const [k, m] of [['L', 1], ['R', -1]]) {
    const q = (l) => l.map((p) => X(p, m)); const [a, b] = o.locks;
    strand(`lock a ${k}`, q([[4.7, 1.0, 33.0], [6.7, 1.2, 31.2], [7.1, 0.9, 29.0], [6.1, 0.4, 27.2], [6.6, 0.0, 25.9], [7.8, -0.1, 25.8]]), 0.9, 0.45, a, k, 14);
    strand(`lock b ${k}`, q([[4.8, 2.0, 32.0], [6.4, 2.5, 29.8], [6.1, 2.2, 27.8], [5.0, 1.8, 26.6]]), 0.85, 0.42, b, k, 11);
  }
  strand('lock flick', [[-5.4, 0.4, 30.0], [-6.9, 0.5, 31.0], [-7.4, 0.5, 32.4], [-6.9, 0.5, 33.8]], 0.55, 0.34, o.locks[0], 'R', 9);
}

function face(c) {
  const { S, K, o } = c;
  const T = o.glare * DEG;
  const f = field([-5.4, -7, 24], [5.4, 2, 34.6], 0.13);
  f.add(ell(FE, FC));
  f.add(both(cone([0.7, -4.75, 29.55], [2.7, -4.05, 30.6], 0.5, 0.35)), 1.2);          // the brow: a hard line down to the nose
  f.add(both(ell([1.4, 1.0, 1.1], [1.6, -4.25, 26.9])), 1.5);
  f.add(cone([0, -4.95, 28.6], [0, -5.12, 27.9], 0.24, 0.3), 0.7);                      // the hint of a nose
  f.sub(both(ell([1.55, 0.7, 0.75], [EYE[0], -5.4, EYE[1] - 0.05], [[Math.cos(T), 0, Math.sin(T)], [0, 1, 0], [-Math.sin(T), 0, Math.cos(T)]])), 0.35);
  S.surface('face', f, {
    tris: 1700, crease: 0.7, ao: 0.35, error: 0.025, skin: HEADW, keep: (p) => p[1] < -1.0,
    paint: (p, n, { cav, ridge }) => {
      const e = Math.hypot(p[0] / 4.1, (p[2] - 29.2) / 4.2);
      const q = [Math.abs(p[0]) - EYE[0], p[2] - EYE[1]]; const a = q[0] * Math.cos(T) + q[1] * Math.sin(T); const b = -q[0] * Math.sin(T) + q[1] * Math.cos(T);
      const soot = ss(1.45, 0.85, Math.hypot(a / 1.75, b / 0.95));
      return { m: 'face', s: 0.86 - 0.5 * cav + 0.15 * (ridge - 0.3) - 0.28 * ss(0.75, 1.05, e) - 0.5 * soot - 0.1 * ss(0.3, 1, -n[2]) };
    },
  });
  const F = (x, z, off = 0) => { const q = clamp(x, -3.7, 3.7); const p = onto(f, [q, -8, z], [0, 1, 0], off); return [x, p[1] + 0.8 * Math.abs(x - q), p[2]]; };
  for (const k of ['L', 'R']) {
    const m = k === 'L' ? 1 : -1;
    const skin = () => [[`eye${k}`, 1]];
    const at = (a, b) => { const x = a * 1.42; const lid = b > 0 ? 0.42 : 0.62; const z = b * lid * (1 - Math.abs(a) ** 2.4 * 0.96) - 0.06 * (1 - a * a); return [x * Math.cos(T) - z * Math.sin(T), x * Math.sin(T) + z * Math.cos(T)]; };
    K.sheet(`eye ${k}`, {
      nu: 16, nv: 8, back: false, out: [0, -1, 0], tris: 9999, error: 0, ao: 0, whole: true, skin,
      at: (u, v) => { const [x, z] = at(u * 2 - 1, v * 2 - 1); return F((EYE[0] + x) * m, EYE[1] + z); }, thick: () => 0.2,
      paint: ({ u, v }) => { const a = u * 2 - 1; const b = v * 2 - 1; const q = Math.hypot((a + 0.12) / 0.62, b / 1.3); const pupil = Math.hypot((a + 0.12) / 0.1, b / 0.9); return pupil < 1 ? { m: 'eye', s: 1, glow: 0.6 } : { m: 'eye', s: 0.86 - 0.62 * ss(0.15, 1.3, q) - 0.12 * ss(0.2, 1, b), glow: 0.4 * ss(1.4, 0.3, q) + 0.1 }; },
    });
    const line = (name, list, w, th, off, seg) => S.sweep(name, { pts: list.map(([a, b]) => { const [x, z] = at(a, b); return F((EYE[0] + x) * m, EYE[1] + z, off); }), seg, sides: 4, round: 0.3, caps: false, up: [0, -1, 0.1], width: w, thick: th, ao: 0, whole: true, paint: () => ({ m: 'ink', s: 0.2 }), skin });
    line(`lash ${k}`, [[-1.12, -0.2], [-0.6, 1.05], [0, 1.12], [0.6, 1.12], [1.05, 0.9], [1.4, 0.4]], (t) => 0.03 + 0.2 * Math.sin(Math.PI * clamp(0.1 + 0.86 * t)) ** 0.7, 0.12, 0.24, 14);
    S.sweep(`brow ${k}`, { pts: [[0.42, 29.35], [1.3, 30.0], [2.4, 30.75], [3.5, 31.7]].map(([x, z]) => F(x * m, z, 0.03)), seg: 9, sides: 4, round: 0.4, caps: false, up: [0, -1, 0.3], width: (t) => 0.05 + 0.34 * Math.sin(Math.PI * clamp(0.12 + 0.86 * t)), thick: 0.12, ao: 0.2, paint: ({ side }) => ({ m: 'ink', s: 0.55 + 0.3 * side * m }), skin: HEADW });
    line(`lid ${k}`, [[-1.05, -0.4], [-0.5, -1.06], [0.1, -1.08], [0.7, -1.06], [1.08, 0]], (t) => 0.02 + 0.06 * Math.sin(Math.PI * t), 0.08, 0.2, 10);
  }
  S.sweep('mouth', { pts: [[-0.95, 26.72], [-0.4, 26.86], [0.2, 26.84], [0.95, 26.62]].map(([x, z]) => F(x, z, 0.02)), seg: 9, sides: 4, round: 0.4, caps: false, up: [0, -1, 0], width: (t) => 0.03 + 0.09 * Math.sin(Math.PI * t), thick: 0.05, ao: 0, whole: true, paint: () => ({ m: 'ink', s: 0.1 }), skin: HEADW });
  eclipse(c, 'eclipse brow', { at: F(0, 31.55), out: [0, -1, 0.34], r: 0.84, skin: HEADW, lift: 0.34 });
  if (o.cracks) {
    const Z = (name, l, w = 0.11) => crack(c, name, l.map(([x, z]) => F(x, z, 0.05)), w, [0, -1, 0.1], HEADW);
    for (const m of [1, -1]) {
      Z(`crack cheek ${m}`, [[2.5 * m, 28.4], [2.9 * m, 27.7], [2.6 * m, 27.1], [3.0 * m, 26.4]]);
      Z(`crack cheek b ${m}`, [[2.9 * m, 27.7], [3.4 * m, 27.4], [3.6 * m, 26.9]], 0.08);
      Z(`crack brow ${m}`, [[0.9 * m, 31.2], [1.7 * m, 31.5], [2.2 * m, 31.1], [3.1 * m, 31.6]]);
      Z(`crack brow b ${m}`, [[1.7 * m, 31.5], [2.0 * m, 32.2], [2.5 * m, 32.5]], 0.08);
    }
  }
}

/** The iron crown: a band that dips to a point over the brow, spikes all round, ember gems. */
function crown(c) {
  const { S, K, o } = c;
  const C = [0, 0.1, 34.9]; const rx = 4.85; const ry = 4.65;
  const at = (a, q0 = 1, z = 0) => { const q = q0 * (1 + 0.1 * Math.exp(-((Math.atan2(Math.sin(a), Math.cos(a)) / 0.4) ** 2))); return [C[0] + Math.sin(a) * rx * q, C[1] - Math.cos(a) * ry * q, C[2] + z]; };
  const dip = (a) => { const d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return -0.95 * Math.exp(-((d / 0.24) ** 2)); };
  const iron = ({ top, side, t }) => ({ m: 'steel', s: 0.5 + 0.24 * top + 0.14 * side + 0.05 * Math.sin(t * 90) });
  const pts = Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2; return at(a, 1, dip(a) * 0.7); });
  S.sweep('crown band', { pts, seg: 48, sides: 6, round: 0.5, caps: false, up: (t) => sub(spline(pts, t), [0, 0.1, 34.4]), width: (t) => 1.0 + 0.55 * Math.exp(-(((t < 0.5 ? t : 1 - t) / 0.045) ** 2)), thick: 0.34, ao: 0.5, paint: iron, skin: HEADW });
  // [angle, height, width, lean out]
  const spikes = [[0, 5.4, 1.9, 0.05], [0.74, 3.2, 1.25, 0.5], [-0.74, 3.2, 1.25, 0.5], [1.38, 4.3, 1.6, 1.5], [-1.38, 4.3, 1.6, 1.5], [2.1, 3.2, 1.25, 0.8], [-2.1, 3.2, 1.25, 0.8], [2.68, 2.7, 1.05, 0.4], [-2.68, 2.7, 1.05, 0.4], [Math.PI, 4.2, 1.4, 0.3]];
  spikes.forEach(([a, h, w, out], i) => {
    const n = [Math.sin(a), -Math.cos(a), 0]; const g = (o.crownTall ?? 1) * h;
    S.sweep(`crown spike ${i}`, { pts: [at(a, 1, 0.1), add(at(a, 1, g * 0.45), mul(n, out * 0.35)), add(at(a, 1, g), mul(n, out))], seg: 6, sides: 4, round: 1, caps: false, up: n, width: (t) => w * ((1 - t) ** 2.2 * 0.62 + 0.38 * (1 - t)) + 0.02, thick: (t) => 0.46 * (1 - t) ** 0.7 + 0.02, ao: 0.45, paint: ({ t, side, top }) => ({ m: 'steel', s: 0.42 + 0.2 * t + 0.3 * Math.max(0, top) + 0.14 * side }), skin: HEADW });
  });
  const gem = (a, r, z, i) => { const n = [Math.sin(a), -Math.cos(a), 0.05]; K.star(`gem ${i}`, { at: add(at(a, 1, z), mul(n, 0.38)), out: n, up: [0, 0, 1], r, inner: 0.56, points: 2, h: 0.4, m: 'ember', s: 0.86, lo: 0.5, glow: o.cracks ? 0.4 : 0.22, skin: HEADW }); };
  gem(0, 1.75, 0.35, 0); gem(0.74, 1.0, 0, 1); gem(-0.74, 1.0, 0, 2); gem(1.38, 0.95, 0, 3); gem(-1.38, 0.95, 0, 4); gem(Math.PI, 1.2, 0.1, 5);
}

function armour(c) {
  const { S, K, o } = c;
  const f = field([-4.6, -4.4, 16.6], [4.6, 4, 27.6], 0.14);
  f.add(ell([2.95, 2.05, 2.1], [0, -0.1, 24.1]));
  f.add(ell([2.15, 1.75, 2.3], [0, -0.2, 21.3]), 0.7);
  f.add(ell([2.7, 2.1, 1.5], [0, -0.1, 19.4]), 0.7);
  f.add(cone([0, 0, 25.6], [0, 0, 26.6], 2.3, 2.7), 0.25);                             // the gorget
  f.sub(cone([0, -0.1, 26.4], [0, -0.1, 28], 1.9, 2.4), 0.12);
  f.add(both(ell([1.4, 1.0, 1.2], [1.2, -1.5, 24.2])), 0.22);
  f.add(both(cone([2.35, -1.0, 23.0], [0, -2.05, 21.75], 0.36, 0.44)), 0.1);            // two chevrons down the belly
  f.add(both(cone([2.3, -1.1, 21.7], [0, -2.15, 20.35], 0.36, 0.44)), 0.1);
  f.add(both(cone([2.95, -0.9, 20.7], [0, -2.5, 18.55], 0.5, 0.62)), 0.12);            // the belt, a deep V
  f.add(ell([0.62, 0.5, 1.0], [0, -2.75, 18.5]), 0.12);
  f.add(cone([-1.6, 2.0, 25.4], [1.6, 2.0, 25.4], 0.62, 0.62), 0.3);                    // the plate across the back
  f.sub(cone([0, -2.9, 25.2], [0, -2.7, 23.3], 0.08, 0.1), 0.16);
  S.surface('armour', f, {
    tris: 2300, crease: 0.55, ao: 0.6, error: 0.025, skin: trunkW,
    paint: (p, n, { cav, ridge }) => ({ m: 'steel', s: 0.52 - 0.7 * cav + 1.4 * Math.max(0, ridge - 0.33) + 0.12 * n[2] }),
  });
  const trim = (name, l, w = 0.13) => S.sweep(name, { pts: l.map(([x, z]) => onto(f, [x, -5, z], [0, 1, 0], -0.02)), seg: l.length * 3, sides: 4, round: 0.6, caps: false, up: [0, -1, 0.1], width: (t) => w * (1 - 0.9 * ss(0.75, 1, t)), thick: 0.1, ao: 0.3, paint: ({ side }) => ({ m: 'steel', s: 0.78 - 0.12 * side }), skin: trunkW });
  for (const m of [1, -1]) {
    trim(`trim breast ${m}`, [[0.12, 23.6], [0.6, 23.0], [1.4, 22.85], [2.1, 23.3], [2.5, 24.2]].map(([x, z]) => [x * m, z]));
    trim(`trim belt ${m}`, [[0, 18.3], [0.9, 19.0], [1.8, 19.7], [2.6, 20.3]].map(([x, z]) => [x * m, z]));
    trim(`trim belt b ${m}`, [[0, 20.3], [0.8, 20.8], [1.6, 21.25], [2.0, 21.5]].map(([x, z]) => [x * m, z]));
    trim(`trim neck ${m}`, [[0, 25.35], [0.9, 25.5], [1.8, 25.9]].map(([x, z]) => [x * m, z]));
  }
  // the crescent on the chest
  const F = (x, z, off = 0.05) => onto(f, [x, -5, z], [0, 1, 0], off);
  if (!o.cracks) S.sweep('crescent', { pts: Array.from({ length: 11 }, (_, i) => { const a = (125 - i * 25) * DEG; return F(-0.2 + Math.cos(a) * 0.72, 24.2 + Math.sin(a) * 0.72, 0.1); }), seg: 14, sides: 4, round: 0.5, caps: false, up: [0, -1, 0], width: (t) => 0.03 + 0.27 * Math.sin(Math.PI * t), thick: 0.1, ao: 0, paint: () => ({ m: 'gold', s: 0.86, glow: 0.2 }), skin: trunkW });
  else [[[0, 25.4], [-0.3, 24.7], [0.1, 24.1], [-0.2, 23.2]], [[-0.3, 24.7], [-1.1, 25.0], [-1.7, 24.6]], [[0.1, 24.1], [0.9, 24.5], [1.4, 24.1], [2.0, 24.4]], [[0.1, 24.1], [-0.7, 23.7], [-1.3, 23.2]], [[0.2, 23.9], [0.8, 23.2], [0.9, 22.6]], [[0, 20.6], [0.3, 20.0], [-0.1, 19.4]]].forEach((l, i) => crack(c, `crack chest ${i}`, l.map(([x, z]) => F(x, z)), 0.13, [0, -1, 0], trunkW));
  // a pauldron: a round shell with a rolled rim and a horn, built for the left shoulder
  const g = field([1.4, -3.4, 22.4], [8.0, 3.4, 29.2], 0.15);
  g.add(ell([2.15, 2.3, 1.75], [3.7, -0.2, 25.1], [[0.86, 0, 0.5], [0, 1, 0], [-0.5, 0, 0.86]]));
  g.add(cone([4.4, -0.3, 25.9], [5.9, -0.2, 26.9], 1.0, 0.6), 0.6); g.add(cone([5.9, -0.2, 26.9], [6.5, 0, 28.4], 0.6, 0.05), 0.4);
  g.sub(ell([2.0, 2.2, 1.7], [3.5, -0.2, 23.7]), 0.2);
  for (let i = 0; i < 9; i++) { const a = (-100 + i * 47) * DEG; const b = a + 47 * DEG; const q = (w) => add([4.15, -0.2, 24.35], [Math.cos(w) * 1.95 * 0.86, Math.sin(w) * 2.15, -Math.cos(w) * 1.15]); g.add(cone(q(a), q(b), 0.28, 0.28), 0.1); }
  const lame = (p) => { const h = dot(sub(p, [3.7, -0.2, 25.1]), [0.5, 0, 0.866]); const x = (1.9 - h) / 0.8; return h > 1.5 || h < -0.5 ? 0.5 : x - Math.floor(x); };
  g.warp([1.4, -3.4, 22.4], [8, 3.4, 26.9], (x, y, z) => 0.16 * lame([x, y, z]));
  for (const [k, m] of [['L', 1], ['R', -1]]) {
    const place = placeAt([0, 0, 0], [[m, 0, 0], [0, 1, 0], [0, 0, 1]]);
    S.surface(`pauldron ${k}`, g, { tris: 560, crease: 0.6, ao: 0.5, error: 0.03, place, skin: () => [['chest', 0.55], [`arm${k}`, 0.45]], paint: (p, n, { cav, ridge }) => ({ m: 'steel', s: 0.4 + 0.42 * lame(p) ** 2.5 - 0.4 * cav + 0.9 * Math.max(0, ridge - 0.36) + 0.12 * n[2] }) });
    if (o.cracks) crack(c, `crack pauldron ${k}`, [[3.2, 25.9], [3.8, 25.4], [3.6, 24.9], [4.4, 24.6]].map(([x, z]) => X(onto(g, [x, -5, z], [0, 1, 0], 0.05), m)), 0.12, [0, -1, 0.3], () => [['chest', 0.55], [`arm${k}`, 0.45]]);
    // the tasset over the hip: a pointed shield with a raised edge
    const h = field([-1.8, -1, -3.2], [1.8, 1, 2.2], 0.13);
    h.add(ell([1.45, 0.4, 1.7], [0, 0, 0.2])); h.add(cone([0, 0, -0.6], [0, -0.1, -2.7], 0.75, 0.06), 0.7);
    h.sub(ell([1.05, 0.5, 1.35], [0, -0.62, 0.2]), 0.1);
    const z = unit([-0.42 * m, 0.16, 1]); const x = across([1, 0.42 * m, 0], z);
    S.surface(`tasset ${k}`, h, { tris: 300, crease: 0.45, ao: 0.4, place: placeAt([2.35 * m, -2.15, 18.0], [x, mul(cross(x, z), dot(cross(x, z), [0, 1, 0]) > 0 ? 1 : -1), z]), skin: () => [['body', 1]], paint: (p, n, { cav, ridge }) => ({ m: 'steel', s: 0.6 - 0.5 * cav + 0.9 * Math.max(0, ridge - 0.33) }) });
  }
  // the black hole in the belly the shadow pours out of
  const at = HOLE; const n = unit([0, -1, 0.12]);
  K.star('hole rim', { at, out: n, up: [0.25, 0, 1], r: 1.42, inner: 0.96, points: 9, h: 0.12, m: 'red', s: 0.66, glow: o.cracks ? 0.35 : 0.15, back: false, skin: () => [['body', 0.7], ['tail1', 0.3]] });
  K.star('hole', { at: add(at, mul(n, 0.08)), out: n, up: [0.25, 0, 1], r: 1.12, inner: 1, points: 8, h: 0.1, m: 'ink', s: 0, back: false, ao: 0, skin: () => [['body', 0.7], ['tail1', 0.3]] });
  if (o.cracks) crack(c, 'crack belly', [[-0.8, -3.9, 15.6], [-1.6, -3.9, 14.6], [-1.3, -3.6, 13.6], [-0.6, -3.1, 12.6], [0.6, -2.3, 11.6]], 0.2, [0, -1, 0.1], (p) => colW(ss(19, 11, p[2]) * 0.27));
}

function arms(c) {
  const { S, o } = c;
  const hand = openHand(1, o.cracks ? 1 : 0.2);
  for (const [Q, a, h, along, palm] of [[J, 'arm', 'fore', [0.2, -0.42, 0.88], [-0.55, -0.35, 0.75]], [J2, 'arm2', 'fore2', [0.8, -0.55, 0.22], [0, -0.15, 1]]]) for (const [k, m] of [['L', 1], ['R', -1]]) {
    const [s, e, w] = [Q.shoulder.L, Q.elbow.L, Q.wrist.L];
    const lo = [0, 1, 2].map((i) => Math.min(s[i], e[i], w[i]) - 1.5); const hi = [0, 1, 2].map((i) => Math.max(s[i], e[i], w[i]) + 1.5);
    const f = field(lo, hi, 0.13);
    const d = unit(sub(w, e));
    f.add(cone(s, e, 1.0, 0.85)); f.add(cone(e, w, 0.9, 0.6), 0.2);
    f.add(ell([0.95, 0.95, 0.8], e), 0.12);                                               // the elbow cop
    for (const [t, r] of [[0.32, 1.05], [0.62, 0.98], [0.92, 0.95]]) { const q = lerp3(e, w, t); f.add(cone(sub(q, mul(d, 0.22)), add(q, mul(d, 0.22)), r * 0.84, r), 0.06); }   // the vambrace, plate over plate
    const bend = unit(add(unit(sub(e, s)), d));
    const place = placeAt([0, 0, 0], [[m, 0, 0], [0, 1, 0], [0, 0, 1]]);
    S.surface(`${a} ${k}`, f, {
      tris: 330, crease: 0.5, ao: 0.5, error: 0.03, place,
      skin: (p0) => { const p = X(p0, m); const g = ss(-0.6, 0.6, dot(sub(p, e), bend)); return [[`${a}${k}`, 1 - g], [`${h}${k}`, g]]; },
      paint: (p, n, { cav, ridge }) => { const t = dot(sub(p, e), d); return t > -0.7 && len(sub(p, e)) < len(sub(w, e)) + 1 && dot(sub(p, e), unit(sub(s, e))) < 1.0 ? { m: 'steel', s: 0.5 - 0.6 * cav + 1.3 * Math.max(0, ridge - 0.34) + 0.12 * n[2] } : { m: 'hand', s: 0.5 - 0.5 * cav + 0.1 * ridge }; },
    });
    S.surface(`hand ${a} ${k}`, hand, {
      tris: 430, error: 0.02, crease: 0.4, ao: 0.4, place: L.handPlace(Q, k, palm, 1.12, along), skin: () => [[`${h}${k}`, 1]],
      paint: (p, n, { cav }) => { const tip = Math.max(ss(1.95, 2.25, p[1]), ss(1.1, 1.3, p[2]) * ss(0.9, 1.1, p[1])); return tip > 0.5 ? { m: o.claw.m, s: o.claw.s } : { m: 'hand', s: 0.82 - 0.6 * cav - 0.15 * ss(0.4, -0.5, p[1]) }; },
    });
  }
}

/** Feathers like torn sails: near black, burning red at the root, each with an eclipse. */
function wing(o) {
  const red = o.cracks ? 0.12 : 0;
  return {
    blades: [
      { mid: [[2.6, 3.2, 23.9], [6.0, 3.8, 25.2], [9.6, 4.5, 27.2], [12.6, 5.2, 30.0], [14.6, 5.8, 33.2], [15.3, 6.2, 36.8]], w: [0.6, 2.0, 2.7, 2.2, 1.2, 0.02], y: 0, tris: 420 },
      { mid: [[7.4, 4.3, 26.4], [10.8, 5.0, 27.6], [13.6, 5.6, 29.8], [15.6, 6.1, 32.6]], w: [0.4, 1.35, 1.05, 0.02], y: 0.3, tris: 160 },
      { mid: [[4.8, 3.9, 24.5], [8.6, 4.5, 24.9], [12.0, 5.2, 26.0], [14.6, 5.8, 27.8], [16.2, 6.2, 30.0]], w: [0.4, 1.6, 1.45, 0.85, 0.02], y: 0.5, tris: 200 },
      { mid: [[4.4, 3.9, 23.6], [7.6, 4.5, 23.2], [10.8, 5.1, 23.7], [13.4, 5.7, 25.1], [15.0, 6.1, 26.8]], w: [0.4, 1.35, 1.2, 0.7, 0.02], y: 0.7, tris: 130 },
      { mid: [[3.8, 3.9, 23.0], [6.4, 4.4, 21.9], [9.2, 4.9, 21.6], [12.0, 5.4, 22.6]], w: [0.4, 1.0, 0.8, 0.02], y: 0.9, tris: 170 },
    ],
    paint: (u, x, i) => {
      const ax = Math.abs(x); const root = ss(0.5, 0.06, u);
      const vein = Math.exp(-((x / 0.12) ** 2)); const barb = 0.06 * Math.sin((u * 15 - ax * 2.4) * Math.PI * 2);
      const flame = root * (0.85 + 0.2 * Math.sin(u * 14 + x * 4 + i));
      if (flame > 0.42) return { m: sky(0.72 + 0.26 * flame), s: 0.5 + 0.34 * flame + barb };
      if (o.cracks && vein > 0.5 && u < 0.9) return { m: 'g11', s: 0.6 + 0.15 * (1 - u) };
      return { m: sky(ax > 0.86 ? 0 : mix(0.12, 0.3, 1 - ax) + red), s: ax > 0.86 ? 0.3 : 0.6 + barb + 0.12 * vein - 0.12 * ss(0.5, 1, u) };
    },
    badge: ({ S, K, at, k, m, skin }) => {
      const p = at(0.45, 0.45);
      for (const sd of [1, -1]) eclipse({ S, K, o }, `eclipse wing ${k}${sd}`, { at: p, out: [-0.25 * m * sd * 0.8, -sd, 0], r: 1.15, skin, lift: sd > 0 ? 0.36 : 1.6 });
    },
  };
}

/** The dying sun in the coil: a black core, a ring of light, red fire going out; black from behind. */
function orb(c) {
  const { S, K, o } = c; const D = L.DISC; const skin = () => [['disc', 1]];
  const fire = (q, a) => {
    if (o.cracks) return { m: 'red', s: 0.62 - 0.4 * ss(0.3, 1, q) + 0.07 * Math.sin(a * 5 + q * 8) };
    if (q < 0.4) return { m: 'ink', s: 0.05 };
    const ring = Math.exp(-(((q - 0.5) / 0.07) ** 2));
    return ring > 0.4 ? { m: 'red', s: 0.7 + 0.3 * ring, glow: 0.5 * ring } : { m: 'red', s: 0.62 - 0.45 * ss(0.55, 1, q) + 0.05 * Math.sin(a * 7), glow: 0.12 * ss(0.8, 0.55, q) };
  };
  for (const sd of [-1, 1]) K.sheet(`disc ${sd}`, {
    nu: 40, nv: 40, back: false, out: [0, sd, 0], tris: 420, error: 0.02, colour: 1.4, ao: 0.35, skin,
    at: (u, v) => { const [a, b] = L.disc(u, v); const q = Math.min(1, Math.hypot(a, b)); return add(D.at, [a * D.r, sd * (0.2 + 1.2 * Math.sqrt(1 - (q * 0.97) ** 2)), b * D.r]); }, thick: () => 0,
    paint: ({ u, v }) => { const [a, b] = L.disc(u, v); const q = Math.hypot(a, b); const w = Math.atan2(b, a); return sd < 0 ? fire(q, w) : { m: 'g1', s: 0.3 + 0.16 * Math.sin(w * 2 + 5 * Math.log(q + 0.1)) }; },
  });
  if (o.cracks) {
    const q = (x, z) => add(D.at, [x, -0.26 - 1.2 * Math.sqrt(Math.max(0, 1 - ((Math.hypot(x, z) / D.r) * 0.97) ** 2)), z]);
    [[[0, 0], [0.5, 0.7], [0.4, 1.3], [1.0, 1.9]], [[0, 0], [0.9, -0.1], [1.4, 0.3], [2.2, 0.1]], [[0, 0], [0.3, -0.8], [0.9, -1.2], [0.9, -2.0]], [[0, 0], [-0.7, -0.5], [-0.9, -1.2], [-1.6, -1.5]], [[0, 0], [-0.8, 0.4], [-1.5, 0.2], [-2.1, 0.7]], [[0, 0], [-0.2, 0.8], [-0.8, 1.3], [-0.7, 2.0]]]
      .forEach((l, i) => crack(c, `crack orb ${i}`, l.map(([x, z]) => q(x, z)), 0.24, [0, -1, 0], skin));
  }
  const at = J.orb;
  for (const sd of [-1, 1]) K.sheet(`orb ${sd}`, {
    nu: 20, nv: 6, back: false, out: [0, sd, 0], tris: 9999, error: 0, ao: 0, whole: true, occludes: false, skin: () => [['orb', 1]],
    // rings of its own, so the burning rim is a clean circle: black to 0.72, then fire
    at: (u, v) => { const q = spline1([0, 0.4, 0.68, 0.76, 0.86, 0.95, 1], v); const a = u * Math.PI * 2; return add(at, [Math.cos(a) * q * 0.8, sd * 0.5 * Math.sqrt(Math.max(0, 1 - q * q)), Math.sin(a) * q * 0.8]); }, thick: () => 0,
    paint: ({ v }) => (v > 0.42 ? { m: 'red', s: v > 0.6 ? 0.92 : 0.7, glow: 0.45 } : { m: 'ink', s: 0 }),
  });
}

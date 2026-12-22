// Lithokrysm (Rock, the second of the crystal golems): Pebblit grown into a hunched stone warrior. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a slate visor like a hawk's mask, coming down to a point over a grey stone jaw, edged and seamed in gold; two red eyes
// that burn under its rim; a skull of grey cobbles with a crown of eight prisms standing out of it, amethyst and smoky white, and behind, under
// the cobbles, a great hump of banded sandstone with a gold Y above it; a narrow sandstone trunk in strata, a column of grey stones down its
// spine; short arms that carry two huge leaf-shaped shields of layered rock (dark, a band of orange, dark, a paler lens), pale crystals
// breaking from their lower edges; grey thighs, ball knees, boots like petrified tree stumps with three rust-red claws.
// The stance is the game's: facing -Y, feet apart, the shields half open like wings.
//
// Every shield is four closed leaves, one on the other, so each colour has a clean edge on both faces. The jaw is a bowl on its own joint.
import {
  DEG, across, add, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, cell, onto, pushMesh, sideOf, skinBy } from './lib/kit.mjs';

const RAMPS = {
  stone: [[0, '#2a1c16'], [0.2, '#5c4638'], [0.42, '#927660'], [0.62, '#bea086'], [0.82, '#e0c8ac'], [1, '#faeedc']],
  slate: [[0, '#140a08'], [0.22, '#30201a'], [0.45, '#54402f'], [0.65, '#786048'], [0.85, '#a28a6e'], [1, '#ccb898']],
  sand: [[0, '#401408'], [0.22, '#7e3c1e'], [0.45, '#b86234'], [0.66, '#de8a4e'], [0.85, '#f6b47c'], [1, '#ffdcae']],
  rust: [[0, '#3c140a'], [0.3, '#7c3216'], [0.6, '#b85a28'], [0.85, '#e08a48'], [1, '#ffc48c']],
  gold: [[0, '#5c2c04'], [0.35, '#b8660a'], [0.65, '#f49c1c'], [1, '#ffd470']],
  amethyst: [[0, '#220a2a'], [0.28, '#4c2048'], [0.52, '#7c426e'], [0.74, '#b47aa0'], [0.9, '#e6b6cc'], [1, '#fff0f6']],
  quartz: [[0, '#623e56'], [0.25, '#a4788a'], [0.5, '#dcaeaa'], [0.72, '#fcd8c8'], [0.88, '#ffeedc'], [1, '#fffaf0']],
  smoke: [[0, '#2e1e16'], [0.28, '#644a3a'], [0.52, '#a08066'], [0.74, '#dabc9c'], [0.9, '#fce6c8'], [1, '#fff8ec']],
  eye: [[0, '#3a0404'], [0.3, '#a01408'], [0.6, '#f03a14'], [0.85, '#ff8a3c'], [1, '#ffe0a0']],
  white: [[0, '#d8c0b8'], [1, '#ffffff']],
  ink: [[0, '#0c0607'], [1, '#3a2c2c']],
  mouth: [[0, '#20080a'], [0.5, '#6a1c18'], [1, '#c85a44']],
};
const LIGHT = unit([-0.45, -0.5, 0.75]);

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.6, R: 0.6 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  body: [0, 0.8, 12.6], chest: [0, 0.8, 16.4], head: [0, 0.6, 20.6],
  hip: legAt([2.9, 0.8, 12.2], 0), knee: legAt([6.2, -1.6, 8.6], 0.6), ankle: legAt([7.0, 0.6, 2.9], 1),
  shoulder: lr([5.0, 0.6, 18.4]), elbow: lr([8.6, -0.8, 17.2]), wrist: lr([11.4, -3.0, 15.4]),
};
export const HC = [0, 0, 25.6]; const HR = [7.0, 6.9, 6.3];
/** The shield's own frame: AXIS runs from its root to its point, FACE out of it. */
export const AXIS = lr(unit([0.52, -0.06, -0.86])); export const FACE = (() => { const f = across([0.42, -1, 0.15], AXIS.L); return lr(f); })();
const EYE = [4.5, 22.9];
export const EYES = Object.fromEntries(SIDES.map((s) => {
  const m = sideOf(s); const y = unit([-m * 0.5, 0.86, 0.05]); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const t = m * 20 * DEG;
  return [s, { at: [m * EYE[0], -6.1, EYE[1]], axes: [add(mul(x0, Math.cos(t)), mul(z0, Math.sin(t))), y, add(mul(z0, Math.cos(t)), mul(x0, -Math.sin(t)))] }];
}));
J.eye = { L: EYES.L.at, R: EYES.R.at }; J.jaw = [0, -0.6, 21.0];

const headW = () => [['head', 1]];
const torsoW = (p) => { const c = ss(13.2, 17.4, p[2]); return [['body', 1 - c], ['chest', c]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(902);
  head(S, R); face(S); crown(S, R); torso(S, R); arms(S, R); legs(S, R);
  return S.finish({ aoGain: 0.62, lift: 0.12, cull: 0.004 });
}

/** Rough-hewn stone: Voronoi cells, each block a step higher or lower than the next, dark in the seams. */
function hewn(S, name, f, { c = 2.4, seed = 1, m = 'stone', tone = 0, deep = 0.22, step = 0.34, where = null, other = null, lit = (n) => n, ...o }) {
  f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 0.9 || (where && !where([x, y, z]))) return 0; const q = cell([x, y, z], c, seed); return step * (q.tone - 0.5) - deep * ss(0.35, 0, q.gap); });
  S.surface(name, f, {
    crease: 0.7, ao: 0.42, colour: 1.5, error: 0.04, ...o,
    paint: (p, n, i) => { if (where && !where(p)) return other(p, n, i); const q = cell(p, c, seed); return { m, s: 0.5 + tone + 0.26 * (q.tone - 0.5) + 0.3 * dot(lit(n), LIGHT) - 0.32 * ss(0.32, 0.06, q.gap) - 0.35 * i.cav + 0.25 * (i.ridge - 0.3) }; },
  });
}
/** Sandstone: strata that wander as they go round. `band(p)` is 1 on a ledge, 0 in the groove under it. */
const strata = (p, k = 1.9) => { const v = p[2] * k + 0.9 * Math.sin(p[0] * 0.55 + 1) + 0.7 * Math.sin(p[1] * 0.7) + 0.35 * Math.sin(p[0] * 1.7 + p[1]); const q = v / (Math.PI * 2) * 2.2; const r = q - Math.floor(q); return { r, i: Math.floor(q), up: ss(0, 0.25, r) * (1 - ss(0.86, 1, r)) }; };
const sandy = (p, n, { cav }, tone = 0, k = 1.9) => { const q = strata(p, k); return { m: 'sand', s: 0.3 + tone + 0.32 * q.up + 0.11 * Math.sin(q.i * 2.4) + 0.24 * dot(n, LIGHT) - 0.4 * cav }; };

// ---- the head -----------------------------------------------------------------------------------------------------------

/** Half the visor's width at a height: a hawk's mask, broad at the brow, drawn down to a point. */
const VW = (z) => (z > 31.2 || z < 19.4 ? 0 : spline1([0.35, 1.3, 2.4, 3.7, 5.1, 5.6, 5.2, 3.9, 0.2], (z - 19.4) / 11.8));
function head(S, R) {
  // the skull: cobbles over the top and round the visor, a hump of sandstone behind and below
  const P = Array.from({ length: 64 }, (_, i) => { const z = 1 - (2 * (i + 0.5)) / 64; const a = i * 2.39996; const r = Math.sqrt(1 - z * z); return [HC[0] + Math.cos(a) * r * HR[0] + (R() - 0.5) * 1.1, HC[1] + Math.sin(a) * r * HR[1] + (R() - 0.5) * 1.1, HC[2] + z * HR[2] + (R() - 0.5) * 1.1, 0.7 * R(), (R() - 0.5) * 0.2]; });
  for (const q of P) q[5] = q[2] > mix(23.0, 28.9, ss(-1.8, 1.6, q[1])) && Math.min(...SIDES.map((s) => Math.hypot(...sub(q, EYES[s].at)))) > 3.1;   // none over an eye
  const on = (p) => { let a = P[0]; let da = 1e9; let db = 1e9; for (const s of P) { const d = Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]) - s[3]; if (d < da) { db = da; da = d; a = s; } else if (d < db) db = d; } return { gap: (db - da) * 0.5, s: a }; };
  const f = field([-9.4, -9.4, 18.6], [9.4, 9.4, 34], 0.22); f.add(ell(HR, HC)); f.add(ell([6.3, 5.6, 4.6], [0, 1.6, 24.2]), 1.2); f.add(ell([4.9, 5.4, 2.6], [0, -1.6, 21.9]), 1.0);
  for (const s of SIDES) f.add(ell([2.0, 1.2, 1.7], add(EYES[s].at, mul(EYES[s].axes[1], 0.65)), EYES[s].axes), 0.8);
  f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 2) return 0; const q = on([x, y, z]); if (q.s[5]) return 1.0 * (1 - Math.exp(-q.gap / 0.5)) - 0.1 + 0.5 * q.s[4] * 2; return y < -1 ? 0 : 0.34 * strata([x, y, z]).up - 0.12; });
  f.sub({ lo: [-9, -9, 18], hi: [9, 9, 22], d: (x, y, z) => (z - lip(x, y)) * 0.95 }, 0.12); f.sub(ell([4.0, 5.2, 1.5], [0, -1.6, 20.6]), 0.2);   // the upper lip and the roof of the mouth
  S.surface('skull', f, {
    tris: 4200, crease: 0.8, ao: 0.42, colour: 1.5, error: 0.035, whole: true, skin: headW,
    paint: (p, n, i) => {
      if (p[2] < 22.3 && n[2] < -0.2 && Math.hypot(p[0] / 4.1, (p[1] + 1.6) / 5.3) < 1.02) return { m: 'mouth', s: 0.34 };
      const q = on(p); if (q.s[5]) return { m: 'stone', s: 0.34 + q.s[4] + 0.2 * ss(0.03, 0.45, q.gap) + 0.3 * dot(n, LIGHT) - 0.4 * i.cav };
      if (p[1] < -0.9) return { m: 'stone', s: 0.5 + 0.28 * dot(n, LIGHT) - 0.45 * i.cav + 0.05 * Math.sin(p[0] * 2.4 + p[2] * 1.6) };
      return sandy(p, n, i);
    },
  });
  // the jaw: a bowl of the same grey stone
  const j = field([-6.6, -8.6, 16.6], [6.6, 4.4, 22.6], 0.18); j.add(ell([5.5, 6.2, 3.3], [0, -1.5, 21.1])); j.and({ d: (x, y, z) => (z - lip(x, y) + 0.12) * 0.95, lo: j.lo, hi: j.hi }, 0.15); j.sub(ell([3.9, 4.9, 1.9], [0, -1.6, 21.3]), 0.15);
  hewn(S, 'jaw', j, { c: 3.4, seed: 5, deep: 0.12, step: 0.16, tris: 900, whole: true, skin: () => [['jaw', 1]], where: (p) => !(p[2] > 19.0 && Math.hypot(p[0] / 4.0, (p[1] + 1.6) / 5.0, (p[2] - 21.3) / 2.0) < 1.08), other: () => ({ m: 'mouth', s: 0.4 }) });
  // the visor: slate, a step proud of the skull, its point drawn out like a beak
  const v = field([-6.8, -11.6, 18.4], [6.8, 1.4, 33], 0.16); v.add(ell(HR.map((q) => q + 1.35), HC)); v.add(cone([0, -5.4, 26.4], [0, -8.9, 20.4], 3.4, 0.6), 1.6); v.sub(ell(HR.map((q) => q + 0.1), HC), 0.1);
  v.and({ d: (x, y, z) => Math.max((Math.abs(x) - VW(z)) * 0.8, z - 31.2, 19.4 - z, y - 0.6), lo: v.lo, hi: v.hi }, 0.2);
  v.warp(v.lo, v.hi, (x, y, z, d) => (Math.abs(d) < 0.8 ? 0.13 * Math.sin(Math.hypot(x * 1.25 + 0.4 * Math.sin(z), (z - 27.4) * 0.62) * 4.2 + 0.7 * Math.sin(x)) : 0));
  S.surface('visor', v, { tris: 1500, crease: 0.5, ao: 0.35, colour: 1.4, error: 0.03, whole: true, skin: headW, paint: (p, n, { cav, ridge }) => ({ m: 'slate', s: 0.5 + 0.34 * dot(n, LIGHT) + 0.3 * (ridge - 0.3) - 0.5 * cav + 0.07 * Math.sin(p[0] * 1.2 + p[2] * 0.8) }) });
  // gold: round the rim, and a seam that wanders down from the crown and forks
  const M = (x, z) => onto(v, [x, -13, z], [0, 1, 0], 0.02);
  const gold = (name, pts, w) => S.sweep(name, { pts, seg: (pts.length - 1) * 3, sides: 6, up: [0, -1, 0.2], width: (t) => w * (0.8 + 0.25 * Math.sin(t * 31)), thick: w * 0.8, ao: 0.1, paint: ({ top, t }) => ({ m: 'gold', s: 0.56 + 0.28 * top + 0.1 * Math.sin(t * 24), glow: 0.05 }), skin: headW });
  for (const m of [1, -1]) gold(`rim ${m}`, [19.8, 20.8, 21.8, 22.8, 23.8, 25.0, 26.4, 27.8, 29.0].map((z) => M(m * Math.max(0.05, VW(z) - 0.32), z)), 0.33);
  gold('seam', [[0, 20.6], [0.1, 22.4], [-0.35, 23.8], [0.5, 25.2], [0.2, 26.8], [1.0, 28.2], [0.8, 29.4]].map(([x, z]) => M(x, z)), 0.27); gold('fork', [[0.5, 25.2], [1.9, 26.0], [2.4, 27.4]].map(([x, z]) => M(x, z)), 0.2); gold('fork b', [[-0.35, 23.8], [-1.8, 24.6], [-2.6, 25.9]].map(([x, z]) => M(x, z)), 0.2);
  // and the little Y on the back of the skull
  const B = (x, z) => onto(f, [x, 11, z], [0, -1, 0], 0.02); gold('back Y', [[0.6, 27.6], [0.4, 28.8], [-0.5, 30.2]].map(([x, z]) => B(x, z)), 0.26); gold('back Y b', [[0.4, 28.8], [1.5, 30.0]].map(([x, z]) => B(x, z)), 0.22);
}
/** The line the lips meet along: up at the corners, down under the beak. */
const lip = (x, y) => 20.7 + 0.055 * x * x + 0.1 * Math.max(0, y + 3);

function face(S) {
  const look = !!process.env.LOOK;
  for (const s of SIDES) {
    const m = sideOf(s); const E = EYES[s]; const place = placeAt(E.at, E.axes);
    const e = field([-2.5, -1, -2], [2.5, 1, 2], 0.1); e.add(ell([1.95, 0.6, 1.45], [0, 0, 0])); e.sub({ lo: [-3, -2, -1], hi: [3, 2, 3], d: (x, y, z) => 1.1 - 0.12 * x * m - z }, 0.1);
    S.surface(`eye ${s}`, e, {
      tris: 380, place, ao: 0, occludes: false, colour: 2, error: 0.02, skin: () => [[`eye${s}`, 1]],
      paint: (p) => {
        const r = Math.hypot(p[0] / 1.95, p[2] / 1.45); const ix = p[0] + m * 0.2; if (r > 0.88 || p[2] > 0.98 - 0.12 * p[0] * m) return { m: 'ink', s: 0.1 };
        if (Math.hypot((ix + 0.5) / 0.32, (p[2] - 0.4) / 0.3) < 1) return { m: 'white', s: 1, glow: 0.4 };
        if (Math.hypot(ix / 0.3, p[2] / 0.9) < 1) return { m: 'eye', s: 0.05 };
        return { m: 'eye', s: mix(0.86, 0.3, ss(0.2, 0.95, r)), glow: 0.34 };
      },
    });
    if (!look) S.sweep(`shut ${s}`, { pts: [[-1.6, 0.05], [-0.8, -0.35], [0.1, -0.45], [0.9, -0.3], [1.6, 0.1]].map(([x, z]) => add(place.p([x, 0, z]), mul(E.axes[1], -0.42 + 0.12 * x * x))), seg: 8, sides: 6, up: [0, -1, 0], width: (t) => 0.24 * (0.4 + 0.6 * Math.sin(Math.PI * t)), thick: 0.2, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.1 }), skin: () => [[`shut${s}`, 1]] });
  }
}

/**
 * A prism of crystal: `n` flat sides that widen a little to the shoulder at `neck`, then slant to an off-centre point; each side one tone, dark
 * at the root, a bright one now and then.
 */
function prism(S, name, { at, dir, L, W, n = 6, neck = 0.7, out = [0, -1, 0], flat = 0.85, m = 'quartz', tone = 0, skin, glow = 0, root = 0.3, off = 0.25, foot = 0.76 }, R) {
  const D = unit(dir); const U = across(out, D); const B = cross(D, U); const spin = R() * 0.6;
  const ring = (h, r, slant = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + spin; return add(add(at, mul(D, L * h + slant * Math.cos(a + 1) * W)), add(mul(B, Math.cos(a) * r), mul(U, Math.sin(a) * r * flat))); });
  const rings = [ring(-0.1, W * foot), ring(neck, W, 0.22)]; const tip = add(add(at, mul(D, L)), mul(B, off * W * (R() - 0.5) * 2)); const v = []; const T = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n; const push = (q, s) => { let g = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (dot(g, sub(q[0], add(at, mul(D, L * 0.4)))) < 0) g = mul(g, -1); const o = v.length; const lit = 0.52 + 0.32 * dot(g, LIGHT) + (R() - 0.5) * 0.16 + (R() > 0.8 ? 0.16 : 0) + tone; q.forEach((p, k) => v.push({ p, n: g, m, s: lit + s[k], glow, ao: 0.35, skin: skin(p) })); for (let k = 1; k + 1 < q.length; k++) T.push(o, o + k, o + k + 1); };
    push([rings[0][i], rings[0][j], rings[1][j], rings[1][i]], [-root, -root, 0.06, 0.06]); push([rings[1][i], rings[1][j], tip], [0.1, 0.1, 0.28]);
  }
  pushMesh(S, name, v, T, 0.35);
}

/** The crown: a fan of prisms from ear to ear, leaning back a little so the face stays clear. */
function crown(S, R) {
  const list = [[-64, 4.6, 1.3, 'amethyst', -0.6], [-44, 6.6, 1.5, 'amethyst', 0.4], [-25, 8.2, 1.6, 'smoke', -0.2], [-3, 10.2, 2.1, 'amethyst', 0.2], [13, 5.4, 1.35, 'amethyst', -1.6], [29, 8.6, 1.65, 'smoke', 0.6], [48, 8.0, 1.75, 'amethyst', 0], [68, 5.6, 1.4, 'amethyst', 0.4], [-14, 5.6, 1.3, 'smoke', 3.0], [20, 6.0, 1.35, 'amethyst', 3.2], [44, 4.6, 1.1, 'smoke', 3.2]];
  for (const [i, [a, L, W, m, y]] of list.entries()) { const g = a * DEG; const at = [Math.sin(g) * 6.0, 1.0 + y, HC[2] + 0.2 + Math.cos(g) * 5.6]; prism(S, `crown ${i}`, { at, dir: [Math.sin(g) * 0.9, 0.16 + y * 0.06, Math.cos(g) + 0.2], L: L + 0.4, W: W * 1.12, m, skin: headW, tone: m === 'smoke' ? -0.04 : -0.13 }, R); }
}

// ---- body and limbs ------------------------------------------------------------------------------------------------------

function torso(S, R) {
  const f = field([-6.4, -5.4, 8.6], [6.4, 6.6, 23], 0.2);
  f.add(cone([0, 0.8, 19.2], [0, 0.8, 14.2], 4.4, 2.9)); f.add(ell([3.6, 3.1, 2.5], [0, 0.8, 12.0]), 1.0); f.add(cone([-3.6, 0.8, 18.6], [3.6, 0.8, 18.6], 2.2, 2.2), 1.0);
  f.warp(f.lo, f.hi, (x, y, z, d) => (Math.abs(d) < 1 ? 0.34 * strata([x, y, z], 1.9).up * (0.6 + 0.6 * Math.abs(Math.sin(strata([x, y, z], 1.9).i * 1.7))) - 0.16 : 0));
  S.surface('trunk', f, { tris: 1900, crease: 0.7, ao: 0.45, colour: 1.4, error: 0.035, skin: torsoW, paint: (p, n, i) => sandy(p, n, i, 0.03, 1.9) });
  // the spine: a column of grey stones, broad between the shoulders, and one on each collarbone
  const g = field([-6.8, -4.4, 9.4], [6.8, 7.4, 22.6], 0.2);
  for (const [x, y, z, r] of [[-3.3, 3.6, 20.2, 1.9], [-0.6, 4.6, 20.4, 2.0], [2.4, 4.1, 19.8, 2.0], [0.9, 4.5, 17.6, 1.75], [-1.7, 4.2, 17.4, 1.7], [-0.3, 4.1, 15.2, 1.5], [0.5, 3.8, 13.2, 1.3], [-0.2, 3.9, 11.4, 1.2], [4.9, 2.6, 19.8, 1.6], [-5.1, 2.4, 19.6, 1.6]]) g.add(ell([r * 1.05, r * 0.8, r], [x, y, z]), 0.05);
  for (const m of [1, -1]) g.add(rbox([1.5, 1.4, 1.2], [m * 4.7, -0.9, 20.2], 0.5, [unit([1, 0, -m * 0.4]), [0, 1, 0], unit([m * 0.4, 0, 1])]), 0.05);
  hewn(S, 'spine', g, { c: 3.0, seed: 17, deep: 0.1, step: 0.3, tone: 0.1, ao: 0.3, tris: 1300, skin: torsoW });
  void R;
}

/** The shield's leaf: half its width, and how far it runs up to the root and down to the point. */
const LEAF = { W: 5.9, up: 7.0, down: 9.8 };
/** Distance to the leaf's outline shrunk to a share `k` of itself and shifted by `o`. */
const leafD = (u, v, k, o) => { const a = (u - o[0]) / k; const b = (v - o[1]) / k; const t = b < 0 ? -b / LEAF.up : b / LEAF.down; if (t >= 1) return (Math.hypot(a, Math.abs(b) - (b < 0 ? LEAF.up : LEAF.down))) * k; const w = LEAF.W * (b < 0 ? (1 - t ** 2.3) ** 0.62 : (1 - t ** 1.55) ** 0.95); return (Math.abs(a) - w) * 0.72 * k; };

function arms(S, R) {
  for (const s of SIDES) {
    const m = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]];
    const W = skinBy([['chest', ell([3.6, 3, 3], [m * 1.6, 0.8, 18.6])], [`arm${s}`, cone(a, e, 1.5, 1.4)], [`fore${s}`, cone(e, w, 1.4, 1.3)]], 1.2);
    const f = field([0, 1, 2].map((k) => Math.min(a[k], e[k], w[k]) - 2.6), [0, 1, 2].map((k) => Math.max(a[k], e[k], w[k]) + 2.6), 0.17);
    f.add(cone(a, e, 1.35, 1.2)); f.add(ell([1.65, 1.65, 1.65], e), 0.1); f.add(cone(e, w, 1.25, 1.4), 0.1); f.add(ell([1.9, 1.9, 1.9], a), 0.1);
    S.surface(`arm ${s}`, f, { tris: 460, crease: 0.6, ao: 0.4, skin: W, paint: (p, n, i) => sandy(p, n, i, 0.04, 2.6) });
    // the shield, in its own frame: x across, y out of its face, z back up towards the root
    const A = AXIS[s]; const F = FACE[s]; const axes = [mul(cross(F, A), m), F, mul(A, -1)]; const at = add(w, mul(A, 1.0)); const place = placeAt(at, axes); const hand = () => [[`hand${s}`, 1]]; const ll = (n) => place.n(n);
    const slab = (name, k, o, T, m2, tone, tris, freq, seed) => {
      const g = field([-6.9, -T - 0.7, -10.8], [6.9, T + 0.7, 8], 0.19);
      const D = (x, y, z) => { const d = leafD(x, -z, k, o); const h = T * Math.sqrt(clamp(1 - Math.exp(d / 1.6), 0.02, 1)); return Math.max(d, (Math.abs(y) - h) * 0.82); };
      g.add({ lo: [-6.6, -T, -10.4], hi: [6.6, T, 7.6], d: D });
      const rings = (x, z) => { const d = leafD(x, -z, k, o); return d * freq + 0.5 * Math.sin(x * 0.9 + seed) + 0.45 * Math.sin(z * 0.6 + seed * 2); };
      g.warp(g.lo, g.hi, (x, y, z, d) => (Math.abs(d) < 0.6 ? 0.1 * Math.sin(rings(x, z) * 2) : 0));
      S.surface(name, g, { tris, place, crease: 0.45, ao: 0.32, colour: 1.2, error: 0.03, whole: true, skin: hand, paint: (p, n, { cav, ridge }) => ({ m: m2, s: 0.44 + tone + 0.3 * dot(ll(n), LIGHT) + 0.12 * Math.sin(rings(p[0], p[2]) * 2) - 0.45 * cav + 0.3 * (ridge - 0.3) }) });
    };
    slab(`shield rim ${s}`, 1, [0, 0], 0.95, 'slate', -0.06, 700, 1.0, 1); slab(`shield band ${s}`, 0.86, [0.1, -0.15], 1.32, 'rust', 0.08, 620, 2.4, 2); slab(`shield mid ${s}`, 0.74, [0.15, -0.3], 1.75, 'slate', -0.02, 620, 2.2, 3); slab(`shield lens ${s}`, 0.5, [0.35, -0.7], 2.25, 'slate', 0.2, 520, 2.6, 4);
    // the crystals: from the lower edges and the point, the biggest in the middle
    for (const [i, [u, v, du, L, W2, q]] of [[0.2, 7.4, 0.08, 5.0, 2.1, 'quartz'], [2.0, 6.0, 0.36, 4.8, 1.9, 'quartz'], [3.5, 4.2, 0.62, 4.0, 1.65, 'amethyst'], [4.7, 2.2, 0.9, 3.2, 1.4, 'quartz'], [-1.7, 6.2, -0.2, 4.6, 1.75, 'quartz'], [-3.2, 4.4, -0.42, 3.7, 1.5, 'amethyst'], [-4.6, 2.4, -0.6, 2.6, 1.2, 'quartz'], [1.2, 6.8, 0.22, 5.0, 1.5, 'amethyst'], [-0.8, 7.0, -0.05, 4.6, 1.4, 'amethyst']].entries()) {
      const y = i > 6 ? (i % 2 ? 0.8 : -0.8) : 0; prism(S, `shield crystal ${s}${i}`, { at: place.p([u * (s === 'L' ? 1 : 0.96), y, -v]), dir: place.n([du, y * 0.25, -1]), out: F, L: L + 1, W: W2, m: q, n: 6, flat: 0.55, neck: 0.42, foot: 0.86, skin: hand, tone: q === 'quartz' ? 0.02 : 0.08, root: 0.24 }, R);
    }
  }
}

function legs(S, R) {
  for (const s of SIDES) {
    const m = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const seed = s === 'L' ? 23 : 41;
    const f = field([Math.min(0, m * 9.4), -5.4, 6.4], [Math.max(0, m * 9.4), 4.6, 15], 0.18); f.add(cone(h, lerp3(h, k, 0.9), 2.2, 1.9)); f.add(ell([2.3, 2.4, 2.2], lerp3(h, k, 0.4)), 0.5);
    hewn(S, `thigh ${s}`, f, { c: 2.9, seed, tris: 520, deep: 0.16, step: 0.26, skin: skinBy([['body', ell([2.8, 2.6, 2.4], [0, 0.8, 12.6])], [`leg${s}`, cone(h, k, 2, 1.8)]], 1.0) });
    const b = field([-2.4, -2.4, -2.4], [2.4, 2.4, 2.4], 0.18); b.add(ell([1.65, 1.65, 1.65], [0, 0, 0])); S.surface(`knee ${s}`, b, { tris: 160, place: placeAt(k, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), skin: () => [[`leg${s}`, 0.5], [`shin${s}`, 0.5]], ao: 0.4, paint: (p, n) => ({ m: 'slate', s: 0.62 + 0.3 * dot(n, LIGHT) }) });
    // the boot: a petrified stump, square-cut, grooved from top to bottom, each stave its own height
    const top = add(k, [m * 0.1, 0.2, -1.0]); const y = unit(sub(a, top)); const zx = across([0, -1, 0], y); const X = cross(y, zx); const Lb = Math.hypot(...sub(a, top)) + 0.8;
    const n = 11; const boot = field([-3.8, -1.2, -3.8], [3.8, Lb + 1.6, 3.8], 0.18); const hs = Array.from({ length: n }, () => R());
    boot.add({ lo: [-3.6, -1, -3.6], hi: [3.6, Lb + 1, 3.6], d: (x, yy, z) => { const an = Math.atan2(x, z); const q = ((an / (Math.PI * 2) + 1) * n) % n; const i = Math.floor(q); const c = Math.abs(q - i - 0.5) * 2; const r = mix(2.35, 2.95, ss(0, Lb, yy)) + 0.35 * (hs[i] - 0.5) - 0.34 * c ** 3; return Math.max((Math.hypot(x, z) - r) * 0.85, 0.9 * hs[(i + 3) % n] - 0.5 - yy, yy - Lb - 0.4); } });
    const P = placeAt(top, [X, y, zx]); S.surface(`boot ${s}`, boot, { tris: 900, place: P, crease: 0.5, ao: 0.45, colour: 1.4, whole: true, skin: () => [[`shin${s}`, 1]], paint: (p, nn, { cav, ridge }) => { const an = Math.atan2(p[0], p[2]); const i = Math.floor(((an / (Math.PI * 2) + 1) * n) % n); return nn[1] < -0.6 ? { m: 'slate', s: 0.72 - 0.2 * Math.sin(Math.hypot(p[0], p[2]) * 5) } : { m: 'slate', s: 0.6 + 0.24 * (hs[i] - 0.5) + 0.32 * dot(P.n(nn), LIGHT) - 0.5 * cav + 0.3 * (ridge - 0.3) + 0.06 * Math.sin(p[1] * 3 + i) }; } });
    const t = m * 18 * DEG; const axes = [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]; const Q = placeAt([a[0], a[1], 0], axes);
    const g = field([-4, -4.6, -0.5], [4, 3.8, 4.4], 0.18); g.add(rbox([2.7, 2.6, 1.5], [0, 0.1, 1.3], 0.8)); for (const i of [-1, 0, 1]) g.add(ell([1.15, 1.8, 1.15], [i * 1.75, -2.2 + Math.abs(i) * 0.5, 1.1]), 0.12); g.sub(rbox([9, 9, 3], [0, 0, -3], 0.05), 0.2);
    hewn(S, `foot ${s}`, g, { c: 2.6, seed: seed + 5, m: 'slate', deep: 0.14, step: 0.2, tone: 0.16, tris: 460, place: Q, lit: Q.n, skin: () => [[`foot${s}`, 1]] });
    for (const i of [-1, 0, 1]) S.sweep(`claw ${s}${i}`, { pts: [[i * 1.8, -3.0 + Math.abs(i) * 0.5, 1.25], [i * 1.95, -4.3 + Math.abs(i) * 0.5, 1.35], [i * 2.05, -5.5 + Math.abs(i) * 0.5, 0.35]].map(Q.p), seg: 6, sides: 7, up: [0, 0, 1], caps: false, width: (q) => 0.95 * (1 - q ** 1.9) + 0.03, ao: 0.25, paint: ({ t: q, top }) => ({ m: 'rust', s: 0.36 + 0.26 * top + 0.16 * q }), skin: () => [[`foot${s}`, 1]] });
  }
}

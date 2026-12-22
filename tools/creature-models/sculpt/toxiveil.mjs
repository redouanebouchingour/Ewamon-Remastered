// Toxiveil (Poison, Glowtent grown up and gone bad): the same jelly, dark, wide and dripping. Sculpted, not a scad.
//
// From the sprite: a bell of deep violet with wet lights on its right shoulder and a darker rim; a skull of poison green standing out of its brow, sockets slanting, a row of
// uneven teeth; right under it two green slits of eyes beneath heavy violet brows; a crowd of long arms that thin to a point, violet, plum and dark
// green by turns, a line of green venom running down the outside of each, the widest curling out past the bell; venom dripping from their ends; drops of green and
// violet adrift. The back is bare, a darker shade in the middle of it. The stance is the game's: facing -Y, afloat.
import { across, add, cone, cross, ell, field, mul, placeAt, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { GROUND as DEPTH, LINKS, bellW, disk, dome, drop, line, tenJoints, tenW } from './glowtent.mjs';
import { SIDES, sideOf, snap } from './lib/kit.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';

const RAMPS = {
  bell: [[0, '#180824'], [0.25, '#361848'], [0.5, '#5a2c70'], [0.72, '#7c4294'], [0.88, '#a062ba'], [1, '#cc94e0']],
  violet: [[0, '#1c0a2a'], [0.3, '#42205a'], [0.6, '#6c3886'], [0.85, '#9254ac'], [1, '#bc84d2']],
  plum: [[0, '#240a24'], [0.3, '#561f50'], [0.6, '#8a387e'], [0.85, '#b458a4'], [1, '#d88cc8']],
  green: [[0, '#0c200c'], [0.3, '#214a16'], [0.6, '#3e7a22'], [0.85, '#5ea032'], [1, '#8cc84c']],
  venom: [[0, '#1e6a04'], [0.3, '#46b40a'], [0.6, '#80ec1a'], [0.85, '#b0fa44'], [1, '#e4ff9c']],
  ink: [[0, '#0a0410'], [0.6, '#1c0c28'], [1, '#3a2050']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const GROUND = DEPTH;
const C = [0, 0, 26.6]; const BELL = dome(C, 13.2, 12.6, 13.4, 7.4); const skin = skinOf([[BELL, 0]]);
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeOn(skin.front(sideOf(s) * 5.7, 26.8, 0.08), sideOf(s), 25, 0.85)]));
const SKULL = eyeOn(skin.front(0, 33.6, -0.4), 1, 0, 1);
/** Ten in a ring: every other one reaches wide and curls. */
export const TEN = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 + 0.2; const o = [Math.cos(a), Math.sin(a) * 0.95, 0]; const t = [-o[1], o[0], 0]; const w = i % 2 ? 1 : -1; const low = [6.4, 1.4, 4.6, 0.2, 6.0, 1.8, 5.4, 0.6, 3.6, 1.0][i];
  const at = (r, z, k) => add(add(mul(o, r), mul(t, k * w)), [0, 0, z]);
  const pts = i % 2 ? [at(7.6, 21.2, 0), at(9.2, 16.8, 1.2), at(9.6, 11.4, 2.8), at(9.0, 6.4, 0.2), at(9.8, 3.4, -2.2), at(8.6, low, -3.6)] : [at(8.2, 21.2, 0), at(12.0, 18.2, 0.8), at(15.0, 14.2, 1.8), at(15.0, 9.6, 1.0), at(12.8, 7.0, -0.6), at(12.6, low, -3.0)];
  return { a, pts, w: [1.55, 1.6, 1.4, 1.1, 0.75, 0.1], m: ['violet', 'plum', 'violet', 'green', 'plum', 'violet', 'violet', 'plum', 'green', 'violet'][i] };
});
export const J = { body: [0, 0, 25], rim: [0, 0, 21.5], eye: { L: EYES.L.at, R: EYES.R.at }, core: add(SKULL.at, mul(SKULL.axes[1], 2)), drops: [[0, 0, 18], [0, 0, 18]], ten: tenJoints(TEN) };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(66);
  const f = bell(S); skull(S); face(S, f); tentacles(S); drops(S, R);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

function bell(S) {
  const f = field([-14.8, -14.6, 17.6], [14.8, 14.2, 41], 0.27); f.add(BELL);
  f.warp([-14.6, -14.4, 18], [14.6, 14, 25], (x, y, z) => 0.22 * Math.cos(10 * Math.atan2(y, x)) * ss(25, 20.5, z));
  // the brows: two ridges running down to the middle
  for (const s of SIDES) { const o = sideOf(s); const q = [[1.5, 26.8], [4.2, 28.9], [7.4, 30.7], [9.4, 30.8]].map(([x, z], i) => [skin.front(o * x, z, [-0.1, 0.25, 0.1, -0.7][i]).p, [0.75, 1.1, 1.0, 0.6][i]]); for (let i = 0; i < 3; i++) f.add(cone(q[i][0], q[i + 1][0], q[i][1], q[i + 1][1]), 0.9); }
  f.sub(ell([10.4, 9.9, 5.2], [0, 0, 18.4]), 1.4);
  S.surface('bell', f, {
    tris: 5200, crease: 1.3, ao: 0.35, whole: true, colour: 1.2, skin: bellW,
    paint: (p, n, { cav, ridge }) => {
      const r = Math.hypot(p[0], p[1]); if (p[2] < 23.6 && r < 11 && n[0] * p[0] + n[1] * p[1] < 0) return { m: 'bell', s: 0.3 - 0.2 * ss(20, 23, p[2]) };
      const shade = ss(1.05, 0.8, Math.hypot(p[0] / 8.6, (p[2] - 30.5) / 6.6)) * ss(2, 6, p[1]);
      return { m: 'bell', s: 0.62 - 0.2 * ss(24.6, 19.6, p[2]) + 0.12 * ss(31, 39, p[2]) - 0.1 * shade - 0.05 * n[0] - 0.55 * cav + (p[1] < -4 && p[2] < 30.5 ? 0.3 * Math.max(0, ridge - 0.2) : 0) };
    },
  });
  for (const [i, [x, y, z, a, b, turn]] of [[-8.6, -5.6, 34.6, 2.5, 0.78, 0.75], [-5.2, -5.2, 38.2, 1.1, 0.66, 0.35], [-11.2, -5.6, 30.4, 1.0, 0.64, 1.3], [8.8, 7.0, 34.2, 2.2, 0.7, 0.8], [5.4, 7.0, 37.4, 1.0, 0.58, 0.4]].entries()) disk(S, `wet ${i}`, f, { at: [x, y, z], up: unit([Math.cos(turn) * (y > 0 ? -1 : 1), 0, Math.sin(turn)]), r: [b, a], n: 12, rows: 1, lift: 0.05, skin: bellW, bands: [[1, 'bell', 0.92, 0]] });
  return f;
}

/** The skull stands out of the brow: x across, z up, y into the bell. */
function skull(S) {
  const f = field([-6.4, -3.2, -7.4], [6.4, 3.4, 7.2], 0.16); const w = (o, x, y, z) => [o * x, y, z];
  f.add(ell([4.9, 2.3, 4.1], [0, 0.9, 2.0]));
  for (const o of [1, -1]) { f.add(cone(w(o, 4.0, 0.9, 0.2), w(o, 3.3, 0.2, -1.8), 1.0, 0.95), 0.7); f.add(cone(w(o, 4.4, 1.1, 0.0), w(o, 0.7, -0.75, 0.55), 0.55, 0.5), 0.5); }
  f.add(ell([2.7, 1.5, 1.9], [0, 0.0, -2.5]), 0.9);
  for (const o of [1, -1]) f.sub(ell([1.75, 1.05, 1.2], w(o, 2.05, -1.5, -0.62), [unit([1, 0, o * 0.55]), [0, 1, 0], unit([-o * 0.55, 0, 1])]), 0.15);
  for (const o of [1, -1]) f.sub(cone(w(o, 0.14, -1.9, -1.35), w(o, 0.46, -1.7, -2.35), 0.2, 0.36), 0.08);
  for (const [x, z, r] of [[-2.2, -4.3, 0.46], [-1.32, -5.1, 0.52], [-0.44, -4.8, 0.48], [0.46, -5.2, 0.5], [1.34, -4.8, 0.52], [2.2, -4.3, 0.44]]) f.add(cone([x, -0.75 + 0.1 * x * x, -3.3], [x * 1.02, -0.55 + 0.1 * x * x, z], r, r * 0.7), 0.05);
  S.surface('skull', f, {
    tris: 2100, crease: 0.7, ao: 0.25, whole: true, colour: 2, place: placeAt(SKULL.at, SKULL.axes), skin: () => [['core', 1]],
    paint: (p, n, { cav, ridge }) => {
      for (const o of [1, -1]) { const x = p[0] - o * 2.05; const z = p[2] + 0.62; if (Math.hypot((x * 0.876 + o * z * 0.482) / 1.5, (z * 0.876 - o * x * 0.482) / 0.98) < 1) return { m: 'ink', s: 0.35 }; }
      if (p[2] < -1.15 && p[2] > -2.75 && Math.abs(p[0]) < 0.8 && cav > 0.24) return { m: 'ink', s: 0.5 };
      return { m: 'venom', s: 0.6 + 0.2 * n[2] - 0.9 * cav + 0.18 * (ridge - 0.25) - 0.1 * ss(-2, -5, p[2]), glow: 0.22 - 0.2 * cav };
    },
  });
}

function face(S, f) {
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const place = placeAt(E.at, E.axes);
    const e = field([-3.6, -1.3, -2.2], [3.6, 1.4, 2.2], 0.1); e.add(ell([3.05, 0.95, 2.0], [0, 0, 0])); e.add(cone([-o * 1.6, 0, 0.1], [-o * 3.3, 0.35, 0.3], 0.55, 0.12), 0.4); e.and({ d: (x, y, z) => (z - 0.62) * 0.98 }, 0.2);
    S.surface(`eye ${s}`, e, {
      tris: 620, place, ao: 0, occludes: false, colour: 2.4, error: 0.02, skin: () => [[`eye${s}`, 1]],
      paint: ([x, , z]) => { const r = Math.hypot(x / 3.05, z / 2.0); if (r > 0.84 || z > 0.34) return { m: 'ink', s: 0.3 }; if (Math.hypot((x + 0.75) / 0.42, (z - 0.05) / 0.3) < 1) return { m: 'venom', s: 1, glow: 0.4 }; return { m: 'venom', s: 0.86 - 0.42 * ss(0.3, 0.84, r) - 0.1 * ss(0, 0.3, z), glow: 0.4 }; },
    });
    if (process.env.LOOK) continue;
    line(S, `shut ${s}`, `shut${s}`, [[-2.5, -0.1], [-1, -0.55], [0.8, -0.5], [2.6, 0.1]].map(([x, z]) => snap(f, place.p([x, -0.6, z]), 0.1)), 0.36, 'ink', 0.15);
  }
}

function tentacles(S) {
  const ringOf = (pts, t) => { const e = 0.01; return unit(sub(spline(pts, Math.min(1, t + e)), spline(pts, Math.max(0, t - e)))); };
  const arm = (name, pts, w, m, sk, { tone = 0, vein = true, out }) => {
    S.sweep(name, { pts, seg: 18, sides: 8, up: [0, -1, 0.1], ao: 0.5, whole: true, caps: false, width: (t) => spline1(w, t) + 0.02, paint: ({ t, n }) => ({ m, s: 0.44 + 0.22 * ss(0.05, 0.4, t) - 0.14 * n[0] - 0.1 * ss(0, 1, n[1]) + tone }), skin: sk });
    if (!vein) return;
    // the venom running down the outside of it
    const on = (t) => { const c = spline(pts, t); const d = ringOf(pts, t); const u = across(out, d); const b = cross(d, u); const k = 0.55 * Math.sin(t * 21 + pts[0][0]); return { p: add(c, mul(unit(add(u, mul(b, k))), spline1(w, t) * 0.96)), u: unit(add(u, mul(b, k))) }; };
    S.sweep(`${name} vein`, { pts: Array.from({ length: 13 }, (_, i) => on(0.03 + (i / 12) * 0.86).p), seg: 22, sides: 4, up: (t) => on(0.03 + t * 0.86).u, ao: 0, occludes: false, caps: false, width: (t) => (0.36 + 0.1 * Math.sin(t * 27)) * (1 - 0.72 * t), thick: 0.16, paint: ({ side: x }) => ({ m: 'venom', s: 0.72 - 0.2 * Math.abs(x), glow: 0.2 }), skin: (p, { t }) => sk(p, { t: 0.03 + t * 0.86 }) });
  };
  TEN.forEach((q, i) => { const sk = (p, { t }) => tenW(i, t); arm(`ten ${i}`, q.pts, q.w, q.m, sk, { out: [Math.cos(q.a), Math.sin(q.a), 0.35] }); });
  for (const [k, [i, r, low, m]] of [[7, 5.0, -1.6, 'violet'], [6, 5.4, 2.0, 'green'], [8, 5.2, 0.4, 'plum'], [2, 5.0, 1.0, 'violet'], [0, 5.4, -0.8, 'green'], [4, 5.4, 2.2, 'violet'], [9, 5.6, 4.0, 'plum']].entries()) { const a = TEN[i].a + 0.2; const o = [Math.cos(a), Math.sin(a), 0]; const t = [-o[1], o[0], 0]; const sw = k % 2 ? 1 : -1; arm(`inner ${k}`, [[r, 21.8, 0], [r * 1.1, 16.4, 1.1], [r * 1.2, 11, -1.0], [r * 1.05, 6, 1.0], [r * 1.35, low, -0.6]].map(([d, z, w]) => add(add(mul(o, d), mul(t, w * sw)), [0, 0, z])), [1.5, 1.35, 1.15, 0.85, 0.1], m, (p, { t: u }) => tenW(i, u), { tone: -0.06, vein: k % 2 === 0, out: [o[0], o[1], 0.3] }); }
  // venom gathering at the ends and letting go
  for (const [i, L] of [[0, 2.6], [2, 2.2], [4, 2.8], [6, 2.4], [8, 2.0], [7, 1.8], [9, 1.6]]) { const e = spline(TEN[i].pts, 0.97); S.sweep(`drip ${i}`, { pts: [add(e, [0, 0, 0.5]), add(e, [0, 0, -L * 0.45]), add(e, [0, 0, -L])], seg: 7, sides: 6, up: [0, -1, 0], ao: 0, occludes: false, caps: false, width: (t) => [0.3, 0.2, 0.16, 0.34, 0.42, 0.3, 0.02][Math.min(6, Math.round(t * 6))], paint: ({ n }) => ({ m: 'venom', s: 0.66 + 0.2 * n[2], glow: 0.18 }), skin: () => [[`ten${i}_${LINKS}`, 1]] }); }
}

function drops(S, R) {
  const L = [[-16.8, -3, 25.4, 1.1, 'violet'], [-14.6, -4, 21.4, 0.7, 'violet'], [-15.4, -2, 31.0, 0.85, 'venom'], [-13.0, 5, 34.4, 0.6, 'venom'], [16.8, -2, 27.4, 0.8, 'violet'], [15.0, -4, 23.0, 1.05, 'violet'], [15.0, 2, 33.4, 0.9, 'venom'], [17.6, -3, 18.6, 1.1, 'venom'], [-17.6, 4, 17.0, 0.7, 'venom'], [12.0, 9, 30.0, 0.7, 'violet']];
  L.forEach(([x, y, z, r, m], i) => drop(S, `drop ${i}`, { at: [x, y, z], r, m, s: (m === 'venom' ? 0.66 : 0.6) + 0.05 * R(), joint: `drops${(i % 2) + 1}`, glow: m === 'venom' ? 0.16 : 0 }));
}

export default { build, J };

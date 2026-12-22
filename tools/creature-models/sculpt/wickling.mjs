// Wickling (Fire / Ghost, first of Ignispectre's line): a candle that came to life, or the other way about. Sculpted, not a scad.
//
// From the sprite: a round, pale, faintly minty blob of wax with one enormous round eye, dark-rimmed, slate blue, a black pupil and a bright glint; the
// top melted into a pool with a rim, tan wax running over it all round in drips of every length and two loose runs lower down; soft stubs of arms;
// below it hangs in folds like a sheet, its hem uneven, one long drip still falling; a wick, and on it a ghost's flame that leans to its left: turquoise at the
// heart, blue, then violet, its tongues torn off at the tips. Slivers of blue ice and blobs of wax hang in the air about it.
// The stance is the game's: facing -Y, afloat. The eye is one lens with the pupil on a joint of its own, so it can look about; it shuts to a lid of wax
// with lashes. (A happy line on a single eye reads as a sad mouth, so joy is a wide pupil instead.)
import { DEG, add, clamp, cone, ell, field, mix, mul, placeAt, sculpture, spline, spline1, ss, unit } from '../src/sculpt.mjs';
import { SIDES, sideOf, snap } from './lib/kit.mjs';
import { eyeOn, patch, skinOf, sm } from './lib/skin.mjs';

const RAMPS = {
  wax: [[0, '#5c6e78'], [0.22, '#8ea2aa'], [0.45, '#bccccc'], [0.68, '#e0eae0'], [0.86, '#f6faec'], [1, '#ffffff']],
  drip: [[0, '#6c3c14'], [0.25, '#a87038'], [0.5, '#dca05c'], [0.75, '#f8c888'], [1, '#fff0cc']],
  flame: [[0, '#6a34b4'], [0.2, '#5a3cc8'], [0.4, '#4a5cd8'], [0.58, '#3c98e0'], [0.76, '#44d0e8'], [0.9, '#7cf8e0'], [1, '#d8fff0']],
  wick: [[0, '#2c1860'], [1, '#6a48c0']],
  rim: [[0, '#0a0c1a'], [0.6, '#1c2240'], [1, '#46507c']],
  iris: [[0, '#2c3a66'], [0.35, '#465a90'], [0.65, '#6c86bc'], [0.88, '#98b8dc'], [1, '#c8e4f4']],
  pupil: [[0, '#070a1a'], [0.6, '#12203e'], [1, '#205068']],
  white: [[0, '#b8d4e4'], [1, '#ffffff']],
  ice: [[0, '#28488c'], [0.35, '#3c74b8'], [0.65, '#58a8dc'], [1, '#a4e4f8']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const on = (j) => () => [[j, 1]];
/** A drawn line: a lash, a lip. */
const line = (S, name, joint, pts, w, m = 'ink', s = 0.2) => S.sweep(name, { pts, seg: 14, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s }), skin: on(joint) });
const WAX = [[ell([9.2, 8.6, 8.2], [0, 0, 14.6]), 0], [cone([0, 0, 18.6], [0, 0, 20.9], 5.8, 5.0), 2.4], [cone([0, 0, 11], [0, 0, 7.0], 7.6, 7.4), 3.0]]; const blob = skinOf(WAX);
export const EYE = eyeOn(blob.front(0, 14.8, -0.25), 1, 0, 0.6);
export const J = {
  body: [0, 0, 13.0], eye: EYE.at, arm: lr([8.0, -0.6, 13.6]), hemF: [0, -5.6, 8.0], hemB: [0, 5.6, 8.0], hemL: [6.0, 0, 8.0], hemR: [-6.0, 0, 8.0], drip: [2.6, -6.6, 6.2],
  flame1: [0, 0, 22.4], flame2: [0.6, 0, 28.4], flame3: [4.6, 0, 31.6], sparks: [6.0, 0, 33.0], orbitA: [0, 0, 8], orbitB: [0, 0, 8],
};
const waxW = (p) => { const k = 0.9 * ss(9.6, 4.4, p[2]); const a = Math.atan2(p[0], -p[1]); const w = [['hemF', Math.max(0, Math.cos(a))], ['hemB', Math.max(0, -Math.cos(a))], ['hemL', Math.max(0, Math.sin(a))], ['hemR', Math.max(0, -Math.sin(a))]]; const t = w.reduce((q, x) => q + x[1], 0); return [['body', 1 - k], ...w.map(([j, x]) => [j, (k * x) / t])]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const f = body(S); runs(S, f); eye(S, f); arms(S); flame(S); bits(S);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

/** The folds of the hem: how far the sheet swings out at the angle `a` (0 ahead). */
const fold = (a) => 0.62 * Math.cos(7 * a + 0.6) + 0.34 * Math.cos(4 * a - 1.1) + 0.2 * Math.cos(11 * a + 2);
function body(S) {
  const f = field([-11.6, -11.0, 1.4], [11.6, 11.0, 24.4], 0.25); for (const [q, k] of WAX) f.add(q, k);
  f.add(ell([4.6, 1.0, 4.6], EYE.at, EYE.axes), 1.2);                                                         // the ball of the eye, under its lid
  f.warp(f.lo, f.hi, (x, y, z) => { const a = Math.atan2(x, -y); return ss(11.6, 4.6, z) * (1.15 * fold(a) + 0.5); });
  f.sub(cone([0, 0, 7.0], [0, 0, 1.6], 4.4, 7.3), 0.7); f.and({ d: (x, y, z) => (4.7 + 0.8 * Math.sin(5 * Math.atan2(x, -y) + 1.2) - 0.7 * fold(Math.atan2(x, -y)) - z) * 0.8 }, 0.6);
  f.add(cone([2.6, -7.4, 6.4], [2.7, -7.3, 3.4], 0.95, 0.62), 0.9); f.add(ell([0.95, 0.95, 1.15], [2.7, -7.3, 2.9]), 0.5);
  f.add({ lo: [-7, -7, 19], hi: [7, 7, 24], d: (x, y, z) => Math.hypot(Math.hypot(x, y) - 5.2, z - 21.9) - 0.85 }, 0.9); f.sub(ell([4.9, 4.9, 1.1], [0, 0, 22.6]), 0.4);   // the rim round the pool
  S.surface('wax', f, {
    tris: 4200, crease: 1.4, ao: 0.42, whole: true, error: 0.015, skin: (p) => (p[2] < 5.6 && Math.hypot(p[0] - 2.7, p[1] + 7.3) < 1.4 ? [['hemF', 1 - ss(5.6, 4.4, p[2])], ['drip', ss(5.6, 4.4, p[2])]] : waxW(p)),
    paint: (p, n, { cav }) => {
      const a = Math.atan2(p[0], -p[1]); const q = Math.hypot(p[0], p[1]); if (p[2] > 20 && q < 4.7) return q > 3.7 && q < 4.15 ? { m: 'drip', s: 0.5, ao: 0 } : { m: 'wax', s: 0.84, ao: 0 };
      if (n[2] < -0.25 && Math.hypot(p[0], p[1]) < 7.2 && p[2] < 9.5) return { m: 'wax', s: 0.12 };                                  // up inside the sheet
      const glow = p[1] < 0 ? ss(1.25, 0.7, Math.hypot(p[0] / 7.4, (p[2] - 14.8) / 6.6)) : 0; return { m: 'wax', s: 0.66 + 0.2 * glow + 0.08 * n[2] - 0.55 * cav - 0.17 * ss(9.6, 5.4, p[2]) + 0.13 * fold(a) * ss(10, 6, p[2]) - 0.08 * ss(0.4, 1, n[1]) };
    },
  });
  return f;
}

/** Tan wax over the rim: drips of every length round the shoulders, and two loose runs below. [degrees from ahead, how low, half width] */
const DRIPS = [[-62, 15.2, 0.85], [-44, 14.2, 0.95], [-31, 18.4, 0.7], [12, 19.0, 0.8], [37, 15.0, 0.95], [52, 17.6, 0.75], [78, 16.2, 0.9], [104, 18.6, 0.7], [128, 13.6, 1.0], [152, 17.8, 0.8], [176, 15.8, 0.95], [204, 18.2, 0.7], [226, 14.4, 0.95], [250, 17.0, 0.8], [274, 15.4, 0.9]];
function runs(S, f) {
  const R = 8.4; const wrap = (d) => ((d + 540) % 360) - 180; const cap = (u, z, u0, z0, z1, w) => { const t = clamp((z - z0) / (z1 - z0)); return Math.hypot(u - u0, z - mix(z0, z1, t)) - w * (1 + 0.28 * (1 - t) ** 2); };   // fat at its foot
  const sd = ([x, y, z]) => { const a = Math.atan2(x, -y) / DEG; const r = Math.max(3, Math.hypot(x, y)); let d = (20.4 + 0.5 * Math.sin(a * 0.11) - z) * 0.9; for (const [g, low, w] of DRIPS) d = sm(d, cap(wrap(a - g) * DEG * Math.min(R, r), z, 0, low + w, 21.5, w), 0.9); return Math.max(d, 5.5 - Math.hypot(x, y)); };
  patch(S, 'melt', f, [-10.6, -10.4, 12.2], [10.6, 10.4, 23.4], sd, { tris: 2900, h: 0.2, th: 0.42, ao: 0.45, crease: 0.8, colour: 1, skin: on('body'), paint: (p, n, { cav, ridge }) => ({ m: 'drip', s: 0.58 + 0.16 * n[2] - 0.5 * cav + 0.2 * (ridge - 0.3) + 0.2 * ss(0.75, 1, -0.5 * n[0] - 0.4 * n[1] + 0.7 * n[2]) }) });
  const low = ([x, y, z]) => { if (y > -3) return 3; const d = Math.min(cap(x, z, -5.6, 8.6, 10.4, 0.62), sm(cap(x, z, 5.0, 7.2, 10.2, 0.72), cap(x, z, 6.6, 9.0, 11.8, 0.62), 0.9)); return d; };
  patch(S, 'loose run', f, [-7.6, -11, 5.4], [8.4, -2.4, 14], low, { tris: 420, h: 0.18, th: 0.36, ao: 0.3, skin: waxW, paint: (p, n) => ({ m: 'drip', s: 0.6 + 0.2 * n[2] }) });
}

function eye(S, f) {
  const place = placeAt(EYE.at, EYE.axes); const R = 4.35;
  const e = field([-5, -2, -5], [5, 2, 5], 0.16); e.add(ell([R, 1.5, R], [0, 0, 0]));
  S.surface('eye', e, { tris: 1300, place, ao: 0, occludes: false, colour: 2.6, error: 0.008, skin: on('eye'), paint: ([x, , z]) => { const r = Math.hypot(x, z) / R; if (r > 0.86) return { m: 'rim', s: 0.2 }; const lower = ss(0.4, 0.75, r) * ss(-0.2, -0.8, z / R); return { m: 'iris', s: 0.42 + 0.14 * ss(0.8, 0.5, r) + 0.42 * lower, glow: 0.08 }; } });
  const p = field([-2.8, -1.2, -2.8], [2.8, 1.2, 2.8], 0.13); p.add(ell([2.25, 0.62, 2.25], [0, 0, 0]));
  S.surface('pupil', p, { tris: 620, place: placeAt(place.p([0, -1.12, 0]), EYE.axes), ao: 0, occludes: false, colour: 3, error: 0.01, skin: on('pupil'), paint: ([x, , z]) => { if (Math.min(Math.hypot((x + 0.75) / 0.72, (z - 0.8) / 0.42), Math.hypot((x + 0.75) / 0.42, (z - 0.8) / 0.72)) < 1) return { m: 'white', s: 1, glow: 0.35 }; if (Math.hypot(x - 0.95, z + 0.95) < 0.3) return { m: 'white', s: 0.95, glow: 0.2 }; return { m: 'pupil', s: 0.25 + 0.55 * ss(0.3, 1.3, Math.hypot(x, z)) * ss(0.4, -1, z) }; } });
  if (process.env.LOOK) return;
  const at = (x, z) => snap(f, place.p([x, -1.4, z]), 0.12);
  line(S, 'shut', 'shut', [[-3.7, 0.2], [-2.0, -1.0], [0, -1.45], [2.0, -1.0], [3.7, 0.2]].map(([x, z]) => at(x, z)), 0.46, 'rim');
  for (const [i, [x, z, dx, dz]] of [[-3.0, -0.25, -0.95, -0.55], [-1.5, -1.15, -0.55, -0.95], [1.5, -1.15, 0.55, -0.95], [3.0, -0.25, 0.95, -0.55]].entries()) line(S, `lash ${i}`, 'shut', [[x, z], [x + dx * 0.6, z + dz * 0.5], [x + dx * 1.15, z + dz * 1.1]].map(([u, w]) => at(u, w)), 0.3, 'rim');   // lashes: without them one shut eye reads as a mouth
}

function arms(S) {
  for (const s of SIDES) { const o = sideOf(s); S.sweep(`arm ${s}`, { pts: [[7.0, -0.4, 14.2], [9.2, -0.9, 13.4], [11.0, -1.2, 11.8], [12.0, -1.4, 9.6]].map((p) => [o * p[0], p[1], p[2]]), seg: 13, sides: 12, up: [0, -1, 0.2], whole: true, ao: 0.4, width: (t) => spline1([1.9, 1.95, 1.7, 0.75], t) * Math.sqrt(1 - ss(0.88, 1.1, t)), thick: (t) => spline1([1.7, 1.6, 1.35, 0.6], t), paint: ({ n, t }) => ({ m: 'wax', s: 0.76 + 0.14 * n[2] - 0.12 * ss(0.2, 0, t) }), skin: (p, { t }) => { const k = ss(0.04, 0.32, t); return [['body', 1 - k], [`arm${s}`, k]]; } }); }
}

/** The ghost's flame: a fat bulb whose tongues lean over to its left, in one skin, coloured by how far from its heart a point lies. */
function flame(S) {
  const L = [
    { pts: [[0, 0, 22.4], [-0.5, 0, 26.2], [1.6, 0, 29.8], [5.4, 0, 31.0], [8.4, 0, 32.4], [8.6, 0, 36.0]], r: [2.6, 4.3, 3.1, 2.0, 1.4, 0.1] }, { pts: [[-0.6, 0, 27.0], [0.2, 0.2, 30.4], [1.0, 0.2, 33.2], [3.6, 0, 35.2]], r: [3.0, 2.3, 1.4, 0.1] }, { pts: [[-2.4, 0, 25.4], [-3.8, 0.2, 28.2], [-3.4, 0.2, 31.0]], r: [2.2, 1.2, 0.1] },
    { pts: [[2.0, 0, 24.8], [4.8, -0.2, 26.0], [7.6, -0.2, 28.2]], r: [2.4, 1.3, 0.1] }, { pts: [[0.6, -2.0, 24.6], [0.8, -3.0, 27.2], [2.0, -2.4, 30.0]], r: [1.8, 1.1, 0.1] }, { pts: [[0, 2.0, 24.6], [0.4, 3.2, 27.4], [1.8, 2.6, 30.4]], r: [1.9, 1.2, 0.1] },
  ];
  const f = field([-7, -5.6, 21.0], [11.4, 5.6, 38], 0.26); for (const { pts, r } of L) for (let i = 0; i < 14; i++) f.add(cone(spline(pts, i / 14), spline(pts, (i + 1) / 14), spline1(r, i / 14), spline1(r, (i + 1) / 14)), i < 4 ? 1.4 : 0.4);
  const heart = (p) => { const z = p[2] - 25.0; const x = p[0] - 0.24 * Math.max(0, z); return Math.hypot(x / 3.9, p[1] / 6.5, z > 0 ? z / 6.4 : z / 3.0); };
  const flick = (p) => 0.09 * Math.sin(p[0] * 2.2 + 1) + 0.07 * Math.sin(p[2] * 1.3 + p[0]);
  S.surface('flame', f, { tris: 2700, error: 0.02, ao: 0, occludes: false, whole: true, colour: 1.4, skin: (p) => { const a = ss(26.6, 30.2, p[2]); const b = ss(3.4, 6.4, p[0]) * ss(29, 31, p[2]); return [['flame1', 1 - a], ['flame2', a * (1 - b)], ['flame3', a * b]]; }, paint: (p) => { const h = heart(p) + flick(p); const streak = 0.3 * ss(0.5, 0.1, Math.abs(p[2] - 31.0 - 0.18 * (p[0] - 4) - 0.6 * Math.sin(p[0]))) * ss(2.4, 4, p[0]) * ss(9, 7.4, p[0]); const s = 1.0 - 0.8 * ss(0.5, 1.55, h) + streak - 0.1 * ss(33, 36, p[2]); return { m: 'flame', s, glow: 0.05 + 0.26 * ss(0.5, 0.95, s) }; } });
  // the wick, seen through the fire on both sides
  for (const o of [-1, 1]) { const q = [[0, 22.2], [-0.3, 23.8], [0.1, 25.2], [0.8, 25.8]].map(([x, z]) => { let y = o * 6; while (Math.abs(y) > 0.5 && f.at(x, y, z) > 0) y -= o * 0.05; return [x, y + o * 0.02, z]; }); S.sweep(`wick ${o}`, { pts: q, seg: 9, sides: 6, up: [0, o, 0], ao: 0, occludes: false, whole: true, width: (t) => 0.42 - 0.12 * t, thick: 0.16, paint: () => ({ m: 'wick', s: 0.6 }), skin: on('flame1') }); }
  const chip = (name, a, b, w, s) => S.sweep(name, { pts: [a, mul(add(a, b), 0.5), b], seg: 5, sides: 5, round: 0.5, up: [0, -1, 0], caps: false, ao: 0, occludes: false, width: (t) => w * Math.sin(Math.PI * clamp(0.04 + 0.92 * t)) ** 0.8 + 0.01, thick: (t) => 0.6 * w * Math.sin(Math.PI * clamp(0.04 + 0.92 * t)) + 0.01, paint: ({ side: x }) => ({ m: 'flame', s: s + 0.12 * x, glow: 0.14 }), skin: on('sparks') });
  chip('chip a', [3.6, 0, 36.6], [6.4, 0, 37.6], 0.6, 0.12); chip('chip b', [10.0, 0, 35.8], [12.2, 0, 38.0], 0.65, 0.08); chip('chip c', [10.2, 0, 32.2], [12.4, 0, 33.6], 0.55, 0.3); chip('chip d', [8.4, 0, 28.6], [11.4, 0, 30.2], 0.7, 0.6); chip('chip e', [-5.2, 0, 31.6], [-4.0, 0, 34.0], 0.65, 0.56);
}

/** What hangs in the air about it: slivers of ice, six-sided, and drops of tan wax. */
function bits(S) {
  const ice = [[-13.4, -2, 9.8, 0.95, 'A'], [-9.6, -5, 3.0, 1.15, 'A'], [-3.4, -7, 0.9, 1.1, 'B'], [8.6, -5, 3.2, 0.95, 'B'], [12.4, -2, 4.8, 1.05, 'A'], [13.6, 0, 10.6, 1.0, 'B'], [11.6, 2, 13.8, 0.7, 'A'], [-6.2, 7, 2.2, 0.8, 'B'], [6.0, 8, 4.6, 0.9, 'A']];
  ice.forEach(([x, y, z, r, k], i) => { const d = unit([0.55 * Math.sin(i * 2.1), 0.2, 1]); S.sweep(`ice ${i}`, { pts: [add([x, y, z], mul(d, -1.7 * r)), [x, y, z], add([x, y, z], mul(d, 1.6 * r))], seg: 4, sides: 6, up: [0, -1, 0.2], caps: false, ao: 0, occludes: false, width: (t) => r * 0.95 * (t < 0.3 ? mix(0.4, 1, t / 0.3) : 1 - ((t - 0.3) / 0.7) ** 1.4 * 0.98), thick: (t) => r * 0.75 * (t < 0.3 ? mix(0.4, 1, t / 0.3) : 1 - ((t - 0.3) / 0.7) ** 1.4 * 0.98), paint: ({ a, t }) => ({ m: 'ice', s: 0.52 + 0.3 * Math.sin(a * 3 + i) + 0.16 * t, glow: 0.05 }), skin: on(`orbit${k}`) }); });
  const wax = [[-11.6, -3, 13.0, 0.75, 1.5, 'B'], [-11.0, -4, 5.8, 0.95, 1.7, 'B'], [11.4, -3, 7.6, 0.9, 1.7, 'A'], [3.6, -7, 0.8, 0.7, 0.5, 'A'], [-7.4, -6, 6.2, 0.45, 0.3, 'A'], [0.8, 9, 2.4, 0.75, 1.2, 'B'], [9.6, 6, 9.6, 0.6, 1.0, 'B']];
  wax.forEach(([x, y, z, r, h, k], i) => { const g = field([-1.6, -1.6, -1.6], [1.6, 1.6, 3.4], 0.18); g.add(ell([r, r, r * 1.1], [0, 0, 0])); if (h > 0.6) { g.add(cone([0, 0, 0.2], [0.35, 0, h * 0.8], r * 0.75, r * 0.4), 0.3); g.add(cone([0.35, 0, h * 0.8], [0.1, 0, h * 1.5], r * 0.4, 0.06), 0.2); } const t = 0.5 * Math.sin(i * 1.9); S.surface(`drop ${i}`, g, { tris: 90, ao: 0, occludes: false, place: placeAt([x, y, z], [[Math.cos(t), 0, Math.sin(t)], [0, 1, 0], [-Math.sin(t), 0, Math.cos(t)]]), skin: on(`orbit${k}`), paint: (p, n) => ({ m: 'drip', s: 0.62 + 0.2 * n[2] - 0.12 * n[1] }) }); });
}

export default { build, J };

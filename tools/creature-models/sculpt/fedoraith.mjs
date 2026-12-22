// Fedoraith (Dark / Ghost, what Nerohat grows into): the grinning head of a scarecrow in a flying shroud. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a round face of grey stone, smaller now, under the same blue hat grown wide and worn; red eyes in golden corners, two pale strokes for a
// frown and a dot between them; a broad golden zigzag grin turned up at the ends; behind and below it a navy shroud in long folds, torn into streamers at the
// hem that all blow to its left, and thrown open at the shoulders into two ragged wings; thin black arms, elbows down, spider's hands with hooked fingers.
// The stance is the game's: facing -Y, its hem just on the ground.
import { DEG, add, ell, field, mix, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { eyePair, eyesOn, folded, gown, handAxes, lr, on, quarters, trace } from './darkone.mjs';
import { SIDES, sideOf } from './lib/kit.mjs';
import { RAMPS as BASE, arms, hat, lidded, tri } from './nerohat.mjs';

const RAMPS = {
  ...BASE,
  stone: [[0, '#1c181e'], [0.25, '#3a333a'], [0.5, '#5c5254'], [0.75, '#7a6e6e'], [1, '#a4988f']],
  cloth: [[0, '#15102a'], [0.22, '#2a2142'], [0.45, '#3c3460'], [0.68, '#54497e'], [0.86, '#7468a2'], [1, '#a094c8']],
  mark: [[0, '#4a4478'], [1, '#a49ed8']],
  hat: [[0, '#120f24'], [0.28, '#2a2648'], [0.55, '#34548e'], [0.8, '#446cb0'], [1, '#7c9cd4']],
};

const C = [0, -4.6, 20.2]; const R = [9.8, 9.4, 9.2]; const BALL = [[ell(R, C), 0]];
const EYE_R = [2.8, 1.15, 2.1];
export const EYES = eyesOn(BALL, 4.3, 22.3, 24, -0.2);
/** The grin: a zigzag that climbs at both ends, then runs on round the back out of sight. */
const seam = (deg) => { const a = Math.abs(deg); const up = 5.6 * ss(20, 80, a); return 15.6 + up + 1.3 * tri(a / 16.6 + 0.5) * ss(92, 74, a); };
export const J = {
  body: [0, 1, 10], head: [0, -2.6, 18.6], jaw: [0, 4.2, 21.4], hat: [0, -4.2, 28.6], shoulder: lr([8.4, -2.4, 18.4]), elbow: lr([14.0, -3.6, 13.6]), wrist: lr([18.2, -6.0, 17.8]),
  shroudF: [0, -2, 14], shroudB: [0, 6, 15], shroudL: [4, 1.6, 15], shroudR: [-4, 1.6, 15], cape1: lr([5.6, 3.0, 25.4]), cape2: lr([13.0, 4.0, 29.0]), tailL: [8.6, 2.0, 5.0], tailR: [-7.6, 1.4, 5.0], tailB: [1.6, 9.6, 5.0],
};
export const HANDS = Object.fromEntries(SIDES.map((s) => [s, handAxes([sideOf(s) * 0.86, -0.34, -0.2], [sideOf(s) * 0.12, 1, 0.3])]));
const mid = (z) => [1.6 * ss(16, 1, z), 2.0 + 1.0 * ss(14, 0, z)];
const four = quarters('shroud', 'body', 16.5, 9, [0, 2]);
const shroudW = (p) => { const k = 0.85 * ss(6.6, 2.6, p[2]); if (k <= 0) return four(p); const a = Math.atan2(p[0] - 1.4, -(p[1] - 3)) / DEG; const l = ss(20, 60, a) * ss(150, 110, a); const r = ss(-20, -60, a) * ss(-150, -110, a); const b = ss(110, 150, Math.abs(a)); return [...four(p).map(([j, w]) => [j, w * (1 - k * (l + r + b))]), ['tailL', k * l], ['tailR', k * r], ['tailB', k * b]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const { top } = lidded(S, { C, R, seam, wall: 0.8, h: 0.3, eyes: [EYES, EYE_R], tris: [1700, 900], teeth: 9, span: 83, gold: 0.62, paint: (p, n, { cav }) => ({ m: 'stone', s: 0.56 + 0.16 * n[2] - 0.4 * cav - 0.22 * ss(4.5, 9, Math.abs(p[0])) + 0.05 * Math.sin(p[0] * 0.9 + 1) * Math.sin(p[2] * 0.8) + 0.03 * Math.sin(p[0] * 2.3 - p[2] * 1.9) }), extra: (f, o) => { if (o > 0) for (const s of SIDES) f.sub(ell([1.2, 1.6, 0.5], add(EYES[s].at, [sideOf(s) * -0.6, -0.6, 2.7])), 0.8); } });
  eyePair(S, EYES, { r: EYE_R, brow: (x) => 0.2 + 0.52 * x, pupil: 'round', iris: [1.9, 1.8], slit: 0.13, m: 'eye', white: 'gold', glow: 0.34, lash: 0.32, tris: 420, look: 0.02, rim: 0.1 });
  const face = (x, z) => [x, C[1] - R[1] * Math.sqrt(Math.max(0, 1 - (x / R[0]) ** 2 - ((z - C[2]) / R[2]) ** 2)), z];
  for (const o of [1, -1]) trace(S, `frown ${o}`, top, [[5.6, 26.6], [3.8, 25.9], [2.5, 24.2]].map(([x, z]) => face(o * x, z)), { w: 0.32, m: 'mark', s: 0.62, taper: 0.7, smooth: true, cut: 3, skin: on('jaw') });
  trace(S, 'dot', top, [face(-0.5, 25.2), face(0.5, 25.2)], { w: 0.5, m: 'mark', s: 0.6, cut: 2, skin: on('jaw') });
  hat(S, { at: J.hat, tilt: [5, 4], k: 1.14, skin: on('hat'), curl: [2.4, 4.6], torn: 1, tall: 1.05 });
  arms(S, J, HANDS, { k: 1.2, r: [0.85, 0.7, 0.78], inner: 9.2, claw: 'limb', curlIn: 0.75, long: 1.7, tone: 0.46, base: 'body' });
  shroud(S); wings(S);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

/** A torn streamer: flat, S-curved, frayed to a point, its folds running along it. */
function streamer(S, name, pts, w, { up, skin, tone = 0, thick = 0.5, seg = 11, fray = 1 }) {
  S.sweep(name, { pts, seg, sides: 8, up, round: 0.5, caps: false, whole: true, ao: 0.4, width: (t) => w * (0.7 + 0.5 * ss(0, 0.3, t)) * (1 - t ** 2.2) * (1 + 0.13 * fray * Math.sin(t * 23 + w * 9)) + 0.03, thick: (t) => thick * (1 - t ** 2) + 0.03, paint: ({ t, side, top }) => ({ m: 'cloth', s: 0.4 + 0.12 * top + 0.17 * Math.cos(side * 5.2 + w * 3) + 0.24 * ss(0.35, 1, t) - 0.12 * Math.abs(side) ** 3 - 0.14 * ss(0.2, 0, t) + tone }), skin });
}

function shroud(S) {
  gown(S, 'shroud', {
    z0: 0.4, z1: 28.6, R: [14.0, 11.8, 10.2, 9.2, 8.7, 8.2, 6.2], mid, sy: 0.84, twist: 0.7, th: 0.8, depth: 1.0, h: 0.34, tris: 5200, lo: [-17, -12.4, -0.8], hi: [19, 17.6, 29.4], skin: shroudW, crease: 1.2,
    V: [[-32, 0.8], [-8, 0.4], [14, 0.8], [40, 0.4], [64, 0.9], [86, 0.4], [108, 0.8], [128, 0.4], [146, 0.9], [170, 0.5], [186, 1.0], [208, 0.4], [228, 0.8], [252, 0.4], [274, 0.9], [302, 0.4]], cut: (i) => 5.4 + (i % 3) * 1.1,
    E: [[-36, 1.0], [-10, 3.4], [10, 0.6], [36, 3.0], [58, 0.4], [84, 2.6], [104, 0.4], [130, 2.8], [152, 0.4], [176, 2.4], [196, 0.5], [222, 2.8], [244, 0.4], [268, 2.8], [290, 0.8]],
    prims: (f) => { f.add(ell([7.6, 6.0, 3.4], [0, 2.4, 26.4]), 1.4); /* the mouth opens on nothing but itself */ f.sub(ell(R.map((v) => v - 0.35), C), 0.1); }, paint: (p, n, q) => (q.inside ? { m: 'cloth', s: 0.04 } : folded('cloth', n, q, -0.02 + 0.2 * ss(9, 1, p[2]))),
  });
  // streamers off the hem: everything blows to its left
  const at = (a, r, z) => { const c = mid(z); return [c[0] + Math.sin(a * DEG) * r, c[1] - Math.cos(a * DEG) * r * 0.84, z]; };
  [[-52, 9.4, 1.6, 3.4, 0.6], [-88, 9.2, 1.8, 2.0, 3.2], [-24, 9.8, 1.7, 5.4, 0.8], [6, 10.0, 1.9, 7.4, 0.6], [34, 10.2, 2.0, 8.6, 1.6], [60, 10.4, 2.1, 10.0, 3.4], [82, 10.2, 1.9, 10.6, 6.4], [104, 10.0, 2.0, 9.8, 2.2], [130, 9.8, 1.9, 8.6, 1.0], [158, 9.6, 1.9, 6.8, 2.6], [-170, 9.6, 1.9, 5.2, 0.8], [-140, 9.4, 1.8, 3.6, 2.2], [-114, 9.2, 1.7, 2.4, 0.8]].forEach(([a, r, w, blow, z], i) => {
    const p0 = at(a, r - 0.9, 7.6); const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; const P = [p0, add(p0, [d[0] * 1.6 + blow * 0.1, d[1] * 1.6, -3.0]), add(p0, [d[0] * 3.6 + blow * 0.42, d[1] * 3.4, mix(-7.6, z - 7.6, 0.75)]), [p0[0] + d[0] * 5.2 + blow, p0[1] + d[1] * 4.4, z]];
    streamer(S, `hem ${i}`, P, w, { up: (t) => unit([d[0], d[1], 0.5 + 0.8 * t]), tone: 0.05 * Math.sin(i * 5), skin: (p, { t }) => { const k = ss(0.05, 0.4, t); const j = a > -20 && a < 118 ? 'tailL' : a < -20 && a > -116 ? 'tailR' : 'tailB'; return [...four(p).map(([n, x]) => [n, x * (1 - k)]), [j, k]]; } });
  });
}

/** The shroud thrown open at the shoulders: a fan of rags out and up on either side, the long ones on top, split at the ends. */
function wings(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const W = (p) => { const x = o * p[0]; const c = ss(7.6, 4.6, x); const k = ss(11, 15.5, x); return [['body', c], [`cape1${s}`, (1 - c) * (1 - k)], [`cape2${s}`, (1 - c) * k]]; };
    // [root, how far the rag sags or arches, tip, width]
    [[[4.4, 3.4, 26.0], 2.2, [26.6, 5.4, 37.6], 2.5], [[4.8, 3.0, 24.8], 1.5, [23.6, 5.0, 31.6], 2.7], [[5.2, 2.8, 23.2], 0.6, [22.8, 4.6, 26.6], 2.5], [[5.4, 2.6, 21.4], -0.4, [18.6, 4.2, 21.4], 2.1], [[4.0, 4.0, 26.6], 2.0, [17.4, 6.0, 37.0], 2.0], [[9.6, 4.2, 28.0], 1.0, [21.4, 5.8, 38.4], 1.5], [[13.4, 4.4, 28.6], 0.4, [25.0, 4.0, 34.2], 1.4], [[11.4, 3.8, 25.2], 0, [24.4, 3.4, 29.2], 1.4], [[10.4, 3.4, 22.8], -0.6, [20.4, 3.0, 23.6], 1.3], [[5.0, 3.4, 20.0], -0.8, [14.0, 5.0, 17.6], 1.7]].forEach(([a, sag, b, w], i) => {
      const d = sub(b, a); const P = [a, add(a, [d[0] * 0.33, d[1] * 0.3 + 0.4, d[2] * 0.22 + sag * 0.7]), add(a, [d[0] * 0.68, d[1] * 0.7, d[2] * 0.56 + sag * 0.5]), b].map(([x, y, z]) => [o * x, y, z]);
      streamer(S, `rag ${s}${i}`, P, w, { up: [o * 0.12, -1, 0.42], tone: 0.06 * Math.sin(i * 4 + 1), seg: i < 5 ? 12 : 9, skin: W, thick: 0.6, fray: 1.3 });
    });
    // one web behind them, so the fan is cloth and not fingers
    const f = field([Math.min(o * 2, o * 19), 0.6, 17], [Math.max(o * 2, o * 19), 7.6, 34.6], 0.3); const L = [[[4.4, 3.6, 25.6], [17.0, 5.4, 32.4], 2.4, 0.5], [[4.6, 3.4, 23.2], [15.8, 5.2, 27.6], 2.2, 0.5], [[4.8, 3.2, 21.4], [13.0, 4.8, 23.0], 1.9, 0.4]];
    f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const p = [o * x, y, z]; let m = 9; for (const [a, b, r0, r1] of L) { const d = sub(b, a); const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * d[0] + (p[2] - a[2]) * d[2]) / (d[0] ** 2 + d[2] ** 2))); const c = spline([a, b], t); m = Math.min(m, Math.hypot(p[0] - c[0], (p[1] - c[1] - 0.3) * 4.6, p[2] - c[2]) - mix(r0, r1, t ** 1.5)); } return m * 0.5; } });
    S.surface(`web ${s}`, f, { tris: 420, ao: 0.4, whole: true, skin: W, paint: (p, n, { cav }) => ({ m: 'cloth', s: 0.3 + 0.1 * n[2] - 0.3 * cav + 0.08 * Math.sin(p[2] * 1.9 - Math.abs(p[0]) * 0.8) }) });
  }
}

export default { build, J, EYES };

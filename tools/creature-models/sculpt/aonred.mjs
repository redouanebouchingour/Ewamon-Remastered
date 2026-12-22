// Aonred (Dark / Ghost, the last of its line): the shadow crowned, a black knight that a phoenix of blue fire rises out of. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: Darkone's collar of fangs, now a steel gorget over black armour with fine pale trim; in it the same dark face with one red eye, under a
// tiara of steel with red inlay, a drop-shaped jewel in the middle and spikes at the temples; out of the crown a phoenix's neck and hooked head of
// blue flame, its plumes streaming back to the left; black feathered wings, their leading edge alight, a bright flame on each upper arm; long arms with
// trimmed bracers and a blue jewel, each claw holding a ringed ball of fire; pointed plates and rags round the hips, a black sash curling up behind on its left; it
// stands on a whirl of blue fire that rises from a pool of blue and black rings with dark flames round its edge. On the back a round blue jewel, trim
// running out from it, and the steel bands of the crown.
// The stance is the game's: facing -Y, afloat over its whirl.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, sculpture, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { RAMPS as BASE, clawHand, eyePair, eyesOn, fire, folded, gown, handAxes, licks, limb, lr, on, quarters, trace } from './darkone.mjs';
import { SIDES, feather, sideOf } from './lib/kit.mjs';
import { lidOf } from './lib/kit2.mjs';

const RAMPS = {
  ...BASE,
  dark: [[0, '#0b0a0d'], [0.25, '#211f22'], [0.5, '#3a3838'], [0.75, '#575350'], [1, '#7f7974']],
  steel: [[0, '#182834'], [0.28, '#46606e'], [0.52, '#7898a8'], [0.76, '#b0ccd8'], [1, '#f2fbff']],
  fire: [[0, '#08204e'], [0.25, '#12489a'], [0.5, '#246cc4'], [0.72, '#3f94e8'], [0.88, '#74bffa'], [1, '#d6f0ff']],
  orb: [[0, '#0a0a8c'], [0.3, '#1a22d8'], [0.5, '#1c62d0'], [0.75, '#58b4f8'], [1, '#d4f2ff']],
  gem: [[0, '#062a7a'], [0.5, '#1468dc'], [0.8, '#44a8fa'], [1, '#e4f8ff']],
};

const C = [0, -0.1, 24.0]; const OUT = unit([0, -0.93, 0.36]); const UP = mul(unit(cross([1, 0, 0], OUT)), -1); const RIM = [4.7, 5.7];
const rimAt = (a, q, d) => add(add(C, mul(OUT, d)), add([Math.sin(a * DEG) * RIM[0] * q, 0, 0], mul(UP, -Math.cos(a * DEG) * RIM[1] * q)));
const HEAD = [[ell([3.3, 3.0, 3.2], [0, -2.5, 25.4]), 0], [cone([0, -4.0, 24.2], [0, -5.0, 21.9], 1.8, 0.45), 1.5]];
const EYE_R = [1.45, 0.66, 1.15];
export const EYES = eyesOn(HEAD, 0.75, 24.8, 18, -0.02);
export const J = {
  body: [0, 0.2, 16.4], chest: [0, 0.4, 19.6], head: [0, -1.4, 23.4], neck: [0, 0.2, 29.0], bird: [0.4, -0.2, 34.0], beak: [-0.1, -2.6, 34.6], plume1: [2.2, 1.6, 36.0], plume2: [5.6, 3.0, 37.4],
  shoulder: lr([5.0, 0.3, 22.4]), elbow: lr([8.6, 0.9, 18.4]), wrist: lr([11.2, -2.2, 16.6]), orb: lr([12.6, -3.6, 12.2]), torch: lr([6.6, -0.6, 23.0]),
  wing: lr([3.0, 3.0, 22.6]), wing2: lr([9.4, 4.8, 30.0]), skirtF: [0, -2.4, 15], skirtB: [0, 2.6, 15], skirtL: [3, 0, 15], skirtR: [-3, 0, 15], sash1: [2.6, 3.2, 14.6], sash2: [8.0, 5.4, 15.6], whirl: [0, 0.3, 1.2], pool: [0, 0.3, 0.2],
};
export const HANDS = Object.fromEntries(SIDES.map((s) => [s, handAxes([sideOf(s) * 0.36, -0.36, -0.86], [sideOf(s) * 0.6, -0.5, 0.6])]));
const chestW = (p) => { const k = ss(17.6, 20.4, p[2]); return [['body', 1 - k], ['chest', k]]; };
const skirtW = quarters('skirt', 'body', 15.4, 10.6);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  torso(S); collar(S); face(S); tiara(S); phoenix(S); wings(S); arms(S); hips(S); whirl(S); pool(S);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

function torso(S) {
  const f = field([-6.6, -5, 14], [6.6, 5.4, 27], 0.22); f.add(ell([4.5, 3.4, 4.0], [0, 0.6, 22.0])); f.add(cone([0, 0.4, 19.4], [0, 0.3, 15.4], 3.1, 2.7), 1.6); f.add(both(cone([2.6, 0.6, 22.8], [5.0, 0.3, 22.4], 1.9, 1.7)), 1.0);
  S.surface('torso', f, { tris: 700, crease: 0.9, ao: 0.4, whole: true, skin: chestW, paint: (p, n, { cav }) => ({ m: 'dark', s: 0.44 + 0.16 * n[2] - 0.5 * cav }) });
  const g = field([-6.6, -6, 14], [6.6, 6.4, 31], 0.25); g.add(ell([4.5, 3.4, 4.0], [0, 0.6, 22.0])); g.add(cone([0, 0.4, 19.4], [0, 0.3, 15.4], 3.1, 2.7), 1.6); g.add(ell([5.1, 5.2, 6.3], C));   // armour and gorget as one, for the lines that cross both
  const M = (pts) => [pts, pts.map(([x, y, z]) => [-x, y, z])];
  const L = [...M([[4.2, -1.0, 20.4], [2.8, -2.6, 18.6], [0, -3.2, 17.2]]), ...M([[3.0, 3.8, 27.0], [2.3, 4.4, 24.8], [1.4, 4.9, 23.2]]), ...M([[4.0, 2.6, 21.6], [2.8, 4.0, 21.0], [1.8, 4.6, 21.4]]), ...M([[0, 3.8, 18.6], [1.8, 3.4, 19.1], [3.2, 1.6, 18.2]]), ...M([[0, 3.4, 16.7], [2.0, 2.8, 17.1], [3.0, 0.6, 16.4]])];
  L.forEach((pts, i) => trace(S, `trim ${i}`, g, pts, { w: 0.19, m: 'steel', s: 0.66, skin: chestW }));
  // the jewel in its back, in a steel ring
  const ring = Array.from({ length: 13 }, (_, i) => [Math.sin((i / 12) * 2 * Math.PI) * 1.75, 4.8, 21.9 + Math.cos((i / 12) * 2 * Math.PI) * 1.75]); trace(S, 'jewel ring', g, ring, { cut: 1, w: 0.26, m: 'steel', s: 0.72, thick: 0.3, skin: on('chest') });
  jewel(S, 'back jewel', [0, 4.9, 21.9], [0, 1, -0.3], 1.35, on('chest'));
}
function jewel(S, name, at, out, r, skin, tall = 1) {
  const z = unit(out); const x = across([1, 0, 0.01], z); const f = field(sub(at, [r + 0.6, r + 0.6, r * tall + 0.6]), add(at, [r + 0.6, r + 0.6, r * tall + 0.6]), r / 6); f.add(ell([r, r * tall, r * 0.6], at, [x, cross(z, x), z]));
  S.surface(name, f, { tris: 130, ao: 0, occludes: false, whole: true, colour: 1.6, skin, paint: (p) => { const d = sub(p, at); const h = Math.hypot(...sub(d, [-0.3 * r, 0, 0.35 * r])) / r; return { m: 'gem', s: 0.98 - 0.5 * ss(0.4, 1.3, h) + 0.1 * ss(-0.4, -0.9, d[2] / r), glow: 0.25 }; } });
}

/** The gorget: Darkone's cup in black and steel, pale fangs on its rim. */
function collar(S) {
  const W = on('chest'); const f = field([-6.6, -7, 15.6], [6.6, 6.4, 31.4], 0.22); f.add(ell([5.1, 5.2, 6.3], C));
  f.and({ d: (x, y, z) => dot(sub([x, y, z], C), OUT) - 0.8 }, 0.2); f.sub(ell([4.4, 4.5, 5.6], add(C, mul(OUT, 0.4))), 0.1);
  S.surface('collar', f, { tris: 1300, crease: 1.0, ao: 0.4, whole: true, colour: 1.5, skin: W, paint: (p, n, { cav, ridge }) => { const q = sub(p, add(C, mul(OUT, 0.4))); if (Math.hypot(q[0] / 4.4, q[1] / 4.5, q[2] / 5.6) < 1.035 && dot(n, q) < 0) return { m: 'dark', s: 0.1 }; const rim = dot(sub(p, C), OUT); return rim > -0.9 ? { m: 'steel', s: 0.62 + 0.16 * n[2] - 0.3 * cav + 0.3 * (ridge - 0.3) } : { m: 'dark', s: 0.4 + 0.16 * n[2] - 0.4 * cav }; } });
  for (const d of [-1.9, -3.3]) { const P = Array.from({ length: 17 }, (_, i) => { const a = (-150 + i * 18.75) * DEG; const q = add(add(C, mul(OUT, d)), add([Math.sin(a) * 5.4, 0, 0], mul(UP, -Math.cos(a) * 6.4))); return q; }); trace(S, `collar trim ${d}`, f, P, { w: 0.17, skin: W, cut: 1 }); }
  const T = [[0, 3.0, 0.3], [32, 2.6, 0.34], [-32, 2.6, 0.34], [61, 2.3, 0.44], [-61, 2.3, 0.44], [88, 2.0, 0.54], [-88, 2.0, 0.54], [113, 1.7, 0.62], [-113, 1.7, 0.62]];
  T.forEach(([a, w, q], i) => { const mid = rimAt(a, 0, 0); S.sweep(`fang ${i}`, { pts: [rimAt(a, 1.0, 0.1), rimAt(a, 1.0, 1.0), rimAt(a, mix(q, 1, 0.55), 1.5), rimAt(a, q, 1.3)], seg: 6, sides: 7, up: (t) => unit(add(OUT, mul(unit(sub(rimAt(a, 1, 0), mid)), mix(0.9, -0.3, t)))), round: 0.6, whole: true, ao: 0.35, width: (t) => w * 0.53 * (1 - 0.94 * t ** 1.8), thick: (t) => 0.5 * (1 - 0.6 * t ** 2), paint: ({ t, side, top }) => ({ m: 'steel', s: 0.94 - 0.4 * Math.abs(side) ** 3 - (top < -0.2 ? 0.4 : 0) - 0.22 * ss(0.2, 0, t) }), skin: W }); });
}

function face(S) {
  const f = field([-4.4, -7, 20.6], [4.4, 1.6, 29.6], 0.17); for (const [q, k] of HEAD) f.add(q, k); f.add(lidOf(EYES, EYE_R, 1), 0.2);
  S.surface('face', f, { tris: 560, crease: 0.7, ao: 0.3, whole: true, skin: on('head'), paint: (p, n, { cav }) => ({ m: 'dark', s: 0.36 + 0.16 * n[2] - 0.4 * cav }) });
  eyePair(S, EYES, { one: true, lashes: true, r: EYE_R, brow: (x) => 0.3 + 0.44 * x, slit: 0.2, glow: 0.4, lash: 0.2, tris: 300, look: 0.05 });
}

/** The tiara: a band that dips to a point between the eyes, red let into it, a jewel in a pointed frame above, spikes at the temples, three bands behind. */
function tiara(S) {
  const W = on('head'); const R = 3.75; const at = (a, z, k = 0) => [Math.sin(a * DEG) * (R + k), -1.9 - Math.cos(a * DEG) * (R * 0.93 + k), z]; const low = (a) => 28.1 - 2.0 * Math.max(0, 1 - Math.abs(a) / 34) + 0.5 * ss(40, 100, Math.abs(a));
  const band = (name, z, w, m, s, k, from = -112, th = 0.34) => { const n = 24; S.sweep(name, { pts: Array.from({ length: n + 1 }, (_, i) => { const a = mix(from, -from, i / n); return at(a, low(a) + z, k); }), seg: n, sides: 6, up: (t) => { const a = mix(from, -from, t); return [Math.sin(a * DEG), -Math.cos(a * DEG), 0.25]; }, round: 0.7, whole: true, ao: 0.3, width: () => w, thick: th, paint: ({ top, side }) => ({ m, s: s + 0.18 * top - 0.12 * Math.abs(side) }), skin: W }); };
  band('band low', 0, 0.34, 'steel', 0.74, 0.02); band('band red', 0.62, 0.36, 'blood', 0.62, -0.12); band('band high', 1.24, 0.34, 'steel', 0.8, 0.04);
  for (const o of [1, -1]) for (const [a, h, lean] of [[17, 1.7, 0.1], [36, 2.0, 0.25], [58, 2.6, 0.5], [80, 3.6, 0.7], [97, 2.6, 0.9]]) { const p = at(a * o, low(a) + 1.1, 0.05); S.sweep(`spike ${a}${o}`, { pts: [p, add(p, [o * 0.15 * lean, 0, h * 0.5]), add(p, [o * lean, 0, h])], seg: 4, sides: 5, up: [o * Math.sin(a * DEG), -Math.cos(a * DEG), 0], whole: true, caps: false, ao: 0.2, width: (t) => 0.42 * (1 - t ** 1.6) + 0.02, paint: ({ top }) => ({ m: 'steel', s: 0.76 + 0.18 * top }), skin: W }); }
  // the frame of the jewel in the middle
  const c = at(0, 29.2, 0.25); const D = [[0, -1.6], [0.95, 0.2], [0, 2.6], [-0.95, 0.2], [0, -1.6]].map(([x, z]) => add(c, [x, 0.12 * z, z])); for (let i = 0; i < 4; i++) S.sweep(`frame ${i}`, { pts: [D[i], D[i + 1]], seg: 2, sides: 5, up: [0, -1, 0], whole: true, ao: 0.1, width: () => 0.22, thick: 0.2, paint: ({ top }) => ({ m: 'steel', s: 0.8 + 0.16 * top }), skin: W });
  jewel(S, 'brow jewel', add(c, [0, 0.1, 0.4]), [0, -1, 0.15], 0.7, W, 1.9);
  jewel(S, 'low jewel', at(0, 26.7, 0.3), [0, -1, 0.1], 0.42, W);
  for (let i = 0; i < 3; i++) S.sweep(`back band ${i}`, { pts: Array.from({ length: 13 }, (_, k) => { const a = (96 + (k / 12) * 168) * DEG; const r = 4.1 - 0.35 * i; return [Math.sin(a) * r, -1.0 - Math.cos(a) * r * 1.1, 27.6 + i * 1.25]; }), seg: 14, sides: 6, up: (t) => { const a = (96 + t * 168) * DEG; return [Math.sin(a), -Math.cos(a), 0.3]; }, whole: true, ao: 0.4, width: () => 0.72, thick: 0.5, paint: ({ top, side }) => ({ m: 'steel', s: 0.52 + 0.24 * top - 0.2 * Math.abs(side) ** 2 - 0.06 * i }), skin: W });
}

const T = (pts, w, k = 0.4) => ({ pts, r: [w, w * 0.92, w * 0.58, 0.05], k });
/** The phoenix: neck, a hooked head, and plumes that stream back from brow and nape. */
function phoenix(S) {
  const birdW = (p) => { const h = ss(32.2, 34.6, p[2]); const b = ss(-3.4, -4.8, p[1]) * h; const q = ss(1.4, 3.4, 0.8 * p[0] + 0.7 * p[1]) * h; const r = ss(5.4, 7.6, 0.8 * p[0] + 0.7 * p[1]); return [['neck', 1 - h], ['bird', h * (1 - q)], ['plume1', q * (1 - r)], ['plume2', q * r * (1 - b)]]; };
  const f = field([-5, -9.4, 26.4], [5.4, 5.4, 39.6], 0.2); f.add(cone([0, -0.6, 28.0], [0.7, 0.6, 31.2], 3.3, 2.3)); f.add(cone([0.7, 0.6, 31.2], [0.4, -0.6, 34.2], 2.3, 1.75), 0.8); f.add(ell([1.9, 2.5, 1.8], [0.1, -2.0, 35.4]), 0.9);
  f.add(cone([0.1, -3.4, 35.6], [0, -6.6, 35.3], 1.15, 0.62), 0.6); f.add(cone([0, -6.6, 35.3], [0, -8.0, 33.4], 0.6, 0.08), 0.3); f.add(cone([0.05, -3.4, 34.5], [0, -5.8, 34.0], 0.75, 0.25), 0.3);   // the beak, hooked, its lower half beneath
  f.sub(cone([0, -4.4, 34.7], [0, -7.2, 34.3], 0.14, 0.24), 0.05); f.add(both(cone([0.8, -4.2, 36.3], [1.7, -2.2, 37.1], 0.34, 0.5)), 0.3);
  const flow = (p) => Math.sin(Math.atan2(p[0] - 0.3, -(p[1] + 0.4)) * 4 + p[2] * 1.15 + 0.6 * Math.sin(p[2] * 0.8));
  f.warp([-5, -4, 27], [5.4, 5.4, 34.6], (x, y, z) => 0.13 * flow([x, y, z]));
  S.surface('phoenix', f, { tris: 1800, crease: 0.7, ao: 0.12, occludes: false, whole: true, colour: 1.5, skin: birdW, paint: (p, n, { cav, ridge }) => { const nk = ss(35, 33, p[2]); const s = 0.62 + 0.16 * nk * flow(p) + 0.14 * n[2] - 0.7 * cav + 0.3 * (ridge - 0.3) + 0.2 * ss(31.6, 28, p[2]) * (p[1] < 0 ? 1 : 0.4) + 0.36 * ss(-4.3, -5.3, p[1]); return { m: 'fire', s, glow: 0.1 * ss(0.5, 0.9, s) }; } });
  for (const o of [1, -1]) { const e = [0.1 + o * 1.62, -3.3, 35.95]; const g = field(sub(e, [1.2, 1.4, 1]), add(e, [1.2, 1.4, 1]), 0.1); g.add(ell([0.42, 0.85, 0.46], e, [unit([1, 0.3 * o, 0]), unit([-0.3 * o, 1, -0.24]), [0, 0.24, 1]])); S.surface(`bird eye ${o}`, g, { tris: 90, ao: 0, occludes: false, whole: true, colour: 2, skin: on('bird'), paint: (p) => { const q = Math.hypot((p[1] - e[1]) / 0.85, (p[2] - e[2]) / 0.46); return q > 0.72 ? { m: 'fire', s: 0 } : { m: 'white', s: 1, glow: 0.4 }; } }); }
  const up = { h: 0.24, soft: 0.9, top: 0.86, tip: 0.5, edge: 0.34, glow: 0.1 };
  fire(S, 'plumes', [
    T([[0.2, -2.0, 36.4], [0.4, 0, 38.2], [2.8, 1.2, 39.2], [5.0, 1.8, 42.0]], 1.25), T([[0.4, -0.8, 36.2], [2.6, 1.2, 38.2], [5.8, 2.6, 39.0], [9.2, 3.0, 41.4]], 1.45), T([[0.8, 0, 35.6], [3.6, 2.0, 36.8], [7.2, 3.4, 37.2], [11.4, 4.0, 38.6]], 1.5),
    T([[0.8, 0.4, 34.6], [3.8, 2.4, 35.0], [7.4, 3.8, 34.8], [10.8, 4.4, 35.6]], 1.4), T([[1.0, 0.8, 33.4], [3.6, 2.6, 33.0], [6.2, 3.8, 32.0], [9.0, 4.4, 32.4]], 1.3), T([[0.8, 1.4, 32.2], [2.8, 3.0, 31.2], [4.6, 3.8, 29.8], [6.8, 4.0, 29.6]], 1.1),
    T([[-0.2, -2.4, 36.6], [-0.8, -1.0, 38.0], [-0.4, 0, 39.2], [-1.2, 0.6, 41.0]], 0.8), T([[0.2, 0.6, 35.6], [0.4, 2.8, 36.4], [1.6, 4.4, 36.6], [3.4, 6.0, 38.2]], 1.2), T([[0.2, 1.2, 33.8], [0.6, 3.4, 33.6], [2.0, 5.0, 33.0], [4.4, 6.2, 33.8]], 1.1),
  ], { ...up, tris: 1700, skin: birdW, shade: (p) => 0.1 * Math.sin(p[2] * 2.6 - p[0] * 0.5) * Math.sin(p[0] * 0.7 + p[1] * 0.9) });
}

function wings(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [p[0] * o, p[1], p[2]]; const face = X([0.12, -1, 0.06]); const A = [3.0, 3.0, 22.6]; const E = [6.6, 4.4, 25.6]; const H = [9.6, 5.0, 30.2]; const W = (p) => { const k = ss(7.2, 10.0, o * p[0] + 0.45 * (p[2] - 28)); const c = ss(4.4, 2.6, o * p[0]); return [['chest', c], [`wing${s}`, (1 - c) * (1 - k)], [`wing2${s}`, (1 - c) * k]]; };
    const g = field([Math.min(o * 1, o * 12.4), 0.8, 20], [Math.max(o * 1, o * 12.4), 7.6, 33], 0.26); g.add(cone(X(A), X(E), 1.9, 1.75)); g.add(cone(X(E), X(H), 1.75, 0.7), 0.8); g.add(cone(X([5.2, 3.8, 23.4]), X([9.6, 4.6, 27.0]), 1.5, 1.2), 1.0);
    S.surface(`wing arm ${s}`, g, { tris: 480, crease: 0.9, ao: 0.4, whole: true, skin: W, paint: (p, n, { cav }) => ({ m: 'dark', s: 0.46 + 0.14 * n[2] - 0.4 * cav + 0.05 * Math.sin(p[0] * 2.6 + p[2] * 2) }) });
    // the long feathers fan from the wrist down to the elbow; shorter ones lie over their roots, front and back
    const tips = [[12.2, 5.6, 38.8], [15.2, 6.0, 37.2], [17.4, 6.2, 34.6], [18.4, 6.6, 31.2], [18.8, 6.4, 28.2], [18.0, 6.0, 25.4], [16.0, 5.6, 23.2], [13.6, 5.2, 21.2], [10.6, 4.8, 20.4]];
    tips.forEach((t, i) => { const q = i / (tips.length - 1); const r = q < 0.55 ? lerp3(H, E, q / 0.7) : lerp3(H, E, 0.78 + (q - 0.55) * 0.5); feather(S, `feather ${s}${i}`, { root: X(add(r, [0, 0.35 + 0.1 * (i % 2), -0.3])), tip: X(t), W: 1.35 - 0.02 * i, bow: X([0.5 * (1 - 2 * q), 0, 0.7 * (0.6 - q)]), face, seg: 6, T: 0.24, sharp: 1.5, m: 'dark', tone: -0.03 * (i % 2), col: (u) => 0.32 + 0.24 * ss(0.1, 0.7, u), skin: W }); });
    for (const y of [-1, 1]) for (let i = 0; i < 5; i++) { const q = i / 4; const r = lerp3(H, E, q); const t = lerp3(tips[Math.round(q * 7.4)], r, 0.44); feather(S, `covert ${s}${y}${i}`, { root: X(add(r, [-0.3, y * 0.8 + (y > 0 ? 0.3 : 0), 0.2])), tip: X(add(t, [0, y * 0.75, 0])), W: 1.5, sharp: 1.6, bow: X([0.2, y * 0.3, 0.3]), face: mul(face, -y), seg: 5, T: 0.24, m: 'dark', tone: 0.06, col: (u) => 0.36 + 0.22 * ss(0, 0.6, u), skin: W }); }
    // the leading edge burns
    const F = (x, y, z) => X([x, y + 1.0 + 0.6 * ss(26, 32, z), z]);
    fire(S, `wing fire ${s}`, [T([F(3.6, 4.2, 23.8), F(5.6, 5.2, 27.4), F(5.4, 5.6, 30.4), F(3.6, 5.6, 32.8)], 1.3, 0.8), T([F(6.0, 4.8, 26.4), F(7.8, 5.6, 29.8), F(7.4, 6.0, 33.0), F(5.4, 6.0, 35.4)], 1.5, 0.9), T([F(8.4, 5.0, 29.2), F(11.2, 5.8, 33.0), F(15.6, 6.6, 36.6), F(13.6, 6.6, 43.0)], 1.9, 1.1), T([F(8.8, 5.2, 29.6), F(9.8, 5.8, 33.6), F(10.6, 6.4, 36.6), F(8.6, 6.4, 39.6)], 1.5, 0.9), T([F(12.0, 6.0, 33.6), F(16.4, 6.6, 35.0), F(19.0, 6.8, 37.0), F(17.8, 6.8, 40.6)], 1.5, 0.9), T([F(13.6, 6.2, 32.6), F(17.4, 6.8, 32.6), F(20.2, 7.0, 33.6), F(20.4, 6.8, 36.4)], 1.2, 0.8), { pts: [F(13.4, 5.6, 29.6), F(17.6, 6.0, 28.8), F(20.4, 6.4, 29.4), F(21.4, 6.8, 31.6)], r: [0.1, 0.6, 0.62, 0.04] }, { pts: [F(10.4, 5.0, 26.4), F(14.4, 5.4, 22.9), F(17.0, 5.6, 21.2), F(19.8, 5.6, 21.4)], r: [0.1, 0.6, 0.62, 0.04] }], { h: 0.3, soft: 1.3, tris: 860, top: 0.8, tip: 0.5, edge: 0.3, glow: 0.08, skin: W, shade: (p) => 0.1 * Math.sin(p[2] * 1.5 - Math.abs(p[0]) * 0.8) });
  }
}

function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [a, b, c] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const d = unit(sub(c, b)); const u = across([0, 0, 1], d);
    limb(S, s, { a, b, c, r: [1.75, 1.1, 1.0], tris: 480, tone: 0.44, base: 'chest', inner: 5.0, prims: (f) => { f.add(ell([2.2, 2.1, 2.3], add(a, [o * 0.9, 0, 0])), 0.6); f.add(cone(lerp3(b, c, 0.25), lerp3(b, c, 0.95), 1.2, 1.45), 0.3); f.add(cone(add(b, mul(u, 0.4)), add(add(b, mul(u, 2.4)), mul(d, -1.8)), 0.8, 0.12), 0.4); } });
    const hoop = (p, q, r, joint, w = 0.17) => { const x = across([0, 1, 0.1], q); const y = cross(q, x); S.sweep(`hoop ${s}${joint}${r}`, { pts: Array.from({ length: 11 }, (_, i) => { const t = (i / 10) * Math.PI * 2; return add(p, add(mul(x, Math.cos(t) * r), mul(y, Math.sin(t) * r))); }), seg: 10, sides: 4, up: (t) => add(mul(x, Math.cos(t * Math.PI * 2)), mul(y, Math.sin(t * Math.PI * 2))), whole: true, caps: false, ao: 0.1, width: () => w, thick: 0.16, paint: ({ top }) => ({ m: 'steel', s: 0.66 + 0.16 * top }), skin: on(joint) }); };
    const ad = unit(sub(b, a)); hoop(add(a, mul(ad, 2.5)), ad, 1.62, `arm${s}`); hoop(lerp3(b, c, 0.3), d, 1.27, `fore${s}`); hoop(lerp3(b, c, 0.96), d, 1.5, `fore${s}`, 0.24);
    jewel(S, `wrist jewel ${s}`, add(lerp3(b, c, 0.8), mul(u, 1.4)), u, 0.6, on(`fore${s}`));
    clawHand(S, s, { at: c, axes: HANDS[s], palm: [1.4, 1.6, 0.9], wrist: 1.05, tone: 0.56, long: 1.3, clawS: 0.4, r: [0.62, 0.52, 0.42], tris: 500, fingers: [[[-1.1, 1.8, 0.3], [-2.0, 3.2, 0.2], [-2.2, 4.6, -0.6]], [[0, 2.0, 0.4], [-0.1, 3.8, 0.5], [-0.1, 5.4, -0.2]], [[1.0, 1.8, 0.3], [1.7, 3.3, 0.2], [1.9, 4.7, -0.7]], [[1.0, 0.8, -0.5], [2.1, 1.9, -1.4], [2.3, 3.2, -2.1]]] });
    // the ball: rings of pale and deep blue round a dark heart, licks whirling off it
    const q = J.orb[s]; const f = field(sub(q, [3.6, 3.6, 3.6]), add(q, [3.6, 3.6, 3.6]), 0.24); f.add(ell([2.7, 2.7, 2.7], q));
    S.surface(`orb ${s}`, f, { tris: 380, ao: 0, occludes: false, whole: true, colour: 2, skin: on(`orb${s}`), paint: (p, n) => { const k = Math.acos(clamp(Math.abs(dot(n, unit([-o * 0.25, -0.9, 0.35]))))) / DEG; const s0 = spline1([0.02, 0.3, 0.02, 0.18, 0.62, 0.9, 0.7, 0.62], clamp(k / 90)); return { m: 'orb', s: s0, glow: 0.2 * ss(0.5, 0.9, s0) + (k < 30 ? 0.1 : 0) }; } });
    const P = (t, r, y = 0) => add(q, [Math.cos(t * DEG) * r, y, Math.sin(t * DEG) * r]); fire(S, `orb fire ${s}`, [20, 140, 260].map((t0) => { const t = o > 0 ? t0 : 180 - t0; const e = o; return { pts: [P(t, 2.4), P(t + e * 34, 2.9), P(t + e * 66, 3.4), P(t + e * 88, 4.6)], r: [0.7, 0.75, 0.5, 0.04], k: 0.3 }; }), { h: 0.22, soft: 0.4, tris: 240, top: 0.7, tip: 0.36, edge: 0.2, glow: 0.12, skin: on(`orb${s}`) });
    const w = J.torch[s]; const Q = (x, y, z) => add(w, [o * x, y, z]); fire(S, `torch ${s}`, [T([Q(-0.4, -0.9, -0.6), Q(0.8, -1.3, 1.6), Q(0.2, -1.2, 3.4), Q(2.2, -0.8, 6.2)], 1.5), T([Q(0.8, -0.8, -0.4), Q(2.2, -1.0, 1.0), Q(2.4, -0.8, 2.6), Q(3.8, -0.6, 4.2)], 1.05)], { h: 0.24, soft: 0.8, tris: 300, top: 0.92, tip: 0.5, edge: 0.3, glow: 0.24, skin: on(`torch${s}`) });
  }
}

function hips(S) {
  // rags below, plates with steel edges above
  gown(S, 'rags', { z0: 6.6, z1: 15.4, R: [7.2, 6.6, 5.6, 4.4, 3.2], sy: 0.92, th: 0.6, depth: 0.5, h: 0.25, tris: 720, lo: [-9.4, -9, 5.4], hi: [9.4, 9, 16.2], skin: skirtW, V: [[-20, 0.5], [20, 0.5], [56, 0.5], [92, 0.5], [130, 0.5], [165, 0.5], [200, 0.5], [236, 0.5], [272, 0.5], [306, 0.5]], cut: 10.6, E: [[-20, 6.4], [20, 8.4], [56, 7.6], [92, 8.6], [130, 7.8], [165, 6.8], [200, 8.4], [236, 7.6], [272, 8.6], [306, 8.0]], paint: (p, n, q) => (q.inside ? { m: 'dark', s: 0.05 } : folded('dark', n, q, 0.0)) });
  const E = [[-26, 8.8], [26, 11.2], [66, 10.2], [106, 11.2], [150, 9.2], [210, 11.2], [254, 10.2], [294, 11.2]]; const cut = 13.4;
  const G = gown(S, 'plates', { z0: 9.0, z1: 17.4, R: [8.8, 7.6, 6.0, 4.4, 3.2], sy: 0.92, th: 0.7, depth: 0.5, h: 0.24, tris: 1200, lo: [-10.6, -10, 8], hi: [10.6, 10, 18.2], skin: skirtW, V: E.map(([a]) => [a, 0.6]), cut, E, paint: (p, n, q) => (q.inside ? { m: 'dark', s: 0.06 } : { m: 'dark', s: 0.5 + 0.1 * q.k.h - 0.35 * q.k.gap ** 2 - 0.35 * q.cav + 0.14 * n[2] }) });
  const R = (z) => spline1([8.8, 7.6, 6.0, 4.4, 3.2], clamp((z - 9) / 8.4)); const at = (a, z) => [Math.sin(a * DEG) * (R(z) + 0.3), -Math.cos(a * DEG) * (R(z) + 0.3) * 0.92, z];
  E.forEach(([a, z], i) => { const b = E[i + 1]?.[0] ?? E[0][0] + 360; const c = 0.38 + 0.26 * ((i * 0.618) % 1); const t = mix(a, b, c); trace(S, `plate rim ${i}`, G.f, [at(a, 15.2), at(a + 1, cut + 0.5), at(mix(a, t, 0.55), mix(cut, z, 0.62) + 0.5), at(t, z + 0.7), at(mix(b, t, 0.55), mix(cut, z, 0.62) + 0.5), at(b - 1, cut + 0.5)], { w: 0.2, cut: 2, skin: skirtW }); });
  trace(S, 'belt', G.f, Array.from({ length: 17 }, (_, i) => at(i * 22.5, 15.4)), { w: 0.24, cut: 1, skin: skirtW });
  // a crescent on the front plate and on the ones beside it
  for (const [a, z, k] of [[-4, 12.4, 1], [176, 12.4, 1]]) trace(S, `crescent ${a}`, G.f, Array.from({ length: 8 }, (_, i) => { const t = (40 + i * 38) * DEG; return at(a + (Math.cos(t) * 1.05 * k * 57.3) / R(z), z + Math.sin(t) * 1.25 * k); }), { w: 0.3 * k, taper: 0.9, s: 0.5, cut: 1, skin: skirtW });
  S.sweep('sash', { pts: [[1.0, 3.0, 15.0], [4.4, 4.6, 14.0], [8.6, 5.6, 15.0], [12.0, 5.6, 18.0], [14.6, 5.2, 22.4]], seg: 13, sides: 8, up: (t) => unit([-0.5 * t, 0.7, 1 - 0.4 * t]), round: 0.55, whole: true, ao: 0.4, width: (t) => 2.7 * (1 - t ** 1.8) * (1 + 0.08 * Math.sin(t * 17)) + 0.03, thick: (t) => 1.0 * (1 - t ** 1.8) + 0.03, paint: ({ side, top, t }) => ({ m: 'dark', s: 0.42 + 0.14 * top - 0.18 * Math.abs(side) ** 2 + 0.14 * ss(0.5, 1, t) }), skin: (p, { t }) => { const b = ss(0.34, 0.62, t); const k = ss(0, 0.2, t); return [['body', 1 - k], ['sash1', k * (1 - b)], ['sash2', k * b]]; } });
}

/** The whirl: a funnel of fire, bands wound round it, their ends breaking off its lip as tongues under the skirt. */
function whirl(S) {
  const R = (z) => spline1([3.6, 2.9, 3.2, 4.3, 6.2, 8.4], clamp((z - 0.6) / 11.6)); const W = (p) => { const k = ss(8, 12.6, p[2]); return [['whirl', 1 - 0.7 * k], ['body', 0.7 * k]]; };
  S.sweep('funnel', { pts: [[0, 0.3, 0.6], [0, 0.3, 4.4], [0, 0.3, 8.2], [0, 0.3, 12.2]], seg: 12, sides: 18, up: [0, -1, 0], caps: false, whole: true, occludes: false, ao: 0.1, width: (t) => R(0.6 + 11.6 * t) - 0.25, paint: ({ a, t }) => ({ m: 'fire', s: 0.34 + 0.1 * Math.sin(a * 3 + t * 9) - 0.12 * t }), skin: W });
  const at = (a, r, z) => [Math.sin(a * DEG) * r, 0.3 - Math.cos(a * DEG) * r, z];
  // [where it leaves the ground, how far it winds, how high it throws its tip, its width]
  const B = [[0, 262, 16.4, 1.5], [52, 236, 13.6, 0.9], [96, 250, 10.6, 1.4], [150, 226, 10.0, 0.9], [196, 262, 16.4, 1.5], [244, 236, 13.8, 0.9], [292, 250, 10.6, 1.4], [330, 226, 10.0, 0.8]];
  B.forEach(([a0, turn, top, w], i) => { const P = Array.from({ length: 11 }, (_, k) => { const t = k / 10; const z = mix(0.9, top, t ** 1.15); const r = z < 12.2 ? R(z) + 0.1 : 8.5 + 0.42 * (z - 12.2); return at(a0 + turn * t ** 0.85, r, z); }); S.sweep(`band ${i}`, { pts: P, seg: 15, sides: 5, up: (t, tan) => { const p = P[Math.min(10, Math.round(t * 10))]; return across([p[0], p[1] - 0.3, -2], tan); }, round: 0.5, caps: false, whole: true, occludes: false, ao: 0, width: (t) => w * (0.45 + 0.75 * ss(0, 0.7, t)) * (1 - ss(0.72, 1, t) ** 1.3) + 0.03, thick: (t) => 0.42 * (1 - 0.8 * ss(0.8, 1, t)), paint: ({ side, t, top: u }) => { const s = (i % 2 ? 0.92 : 0.7) - 0.24 * Math.abs(side) ** 2 - 0.12 * ss(0.8, 1, t) - (u < -0.3 ? 0.2 : 0); return { m: 'fire', s, glow: 0.12 * ss(0.6, 0.9, s) }; }, skin: W }); });
}

/** The pool: rings of blue and black on the ground, its edge going up in flames, black at their flanks and blue within. */
function pool(S) {
  const at = (a, r, z) => [Math.sin(a * DEG) * r, 0.3 - Math.cos(a * DEG) * r * 0.94, z]; const W = on('pool'); const edge = (a) => 11.4 + 0.5 * Math.sin(a * 3 * DEG + 1) + 0.4 * Math.sin(a * 5 * DEG);
  const f = field([-13.4, -12.8, -0.6], [13.4, 13.4, 2.4], 0.27); f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const r = Math.hypot(x, (y - 0.3) / 0.94); const e = edge(Math.atan2(x, -(y - 0.3)) / DEG); const h = 0.55 + 0.5 * ss(4.6, 2.6, r) + 0.4 * ss(e - 3, e - 0.8, r) + 0.12 * Math.sin(r * 2.4); return Math.max((z - h) * 0.8, -z, (r - e) * 0.7); } });
  S.surface('pool', f, { tris: 1700, ao: 0.1, occludes: false, whole: true, colour: 2.2, crease: 0.6, skin: W, paint: (p, n) => { const r = Math.hypot(p[0], (p[1] - 0.3) / 0.94); const a = Math.atan2(p[0], -(p[1] - 0.3)); const e = edge(a / DEG); if (r > e - 0.8 || n[2] < 0.2) return { m: 'dark', s: 0.16 }; const k = Math.sin(r * 2.5 - a * 2); return k < -0.35 ? { m: 'dark', s: 0.14 } : { m: 'fire', s: 0.42 + 0.4 * ss(-0.2, 0.9, k) - 0.1 * ss(6, 11, r), glow: 0.08 * ss(0.4, 1, k) }; } });
  const Q = [[58, 6.0, 1.2, -1], [80, 10.6, 1.8, -1], [102, 7.6, 1.5, 1], [128, 8.8, 1.5, -1], [156, 5.6, 1.2, 1], [184, 6.6, 1.3, -1], [212, 5.2, 1.2, 1], [234, 8.6, 1.5, 1], [258, 7.2, 1.4, -1], [281, 10.8, 1.8, 1], [303, 6.2, 1.2, 1], [330, 3.6, 1.0, 1], [4, 3.0, 1.0, -1], [34, 3.8, 1.0, -1]];
  const L = Q.map(([a, h, w, d]) => ({ pts: [at(a + d * 14, 10.4, 0.8), at(a + d * 4, 11.8, h * 0.24), at(a - d * 1, 12.5, h * 0.6), at(a + d * 9, 11.4, h)], r: [1.0 * w, 0.85 * w, 0.5 * w, 0.05], k: 0.35 }));
  const { f: g, find } = licks(L, { h: 0.26, soft: 0.8, soften: 0.2 });
  S.surface('pool flames', g, { tris: 1600, ao: 0, occludes: false, whole: true, colour: 0.9, error: 0.05, skin: W, paint: (p) => { const q = find(p); const e = Math.abs(q.c); return e > 0.6 - 0.35 * q.t ** 2 || p[2] < 0.9 ? { m: 'dark', s: 0.18 } : { m: 'fire', s: 0.82 - 0.36 * q.t - 0.5 * e, glow: 0.08 }; } });
}

export default { build, J, EYES };

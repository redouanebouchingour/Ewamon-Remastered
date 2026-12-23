// Lumistar (Psychic / Fairy, what Twinklit wakes up as): a little star wizard in his cloak. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: Twinklit's plump mint star for a head, wide awake now, with a cream face that comes to a point in the middle of its brow, great dark blue eyes with a
// cream light in each, a tiny smile, a sparkle at its topmost point; a lilac ring round it, tipped, that passes behind; a midnight cloak with a thick rolled hood at the
// neck, clasped by a gold lozenge with a teal stone, strewn with cream sparkles, edged with a band of cream, open down the front on a mint belly and the zigzag of a
// dark tunic; short wide sleeves with cream cuffs, two mint mittens held up; no legs but a crescent of a tail, cream with a mint rim, that sweeps to its left. The back:
// the hood hanging in a U, sparkles, the wavy hem.
// The stance is the game's: facing -Y, afloat on the tip of its tail.
//
// Stellaria borrows from here: starsOn.
import { DEG, across, add, cone, ell, field, mix, mul, placeAt, sculpture, spline, ss, unit } from '../src/sculpt.mjs';
import { folded, gown, handAxes, limb, lr, on, quarters, torn } from './darkone.mjs';
import { SIDES, chainW, kit, sideOf, snap } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, patch, sm, skinOf } from './lib/skin.mjs';
import { RAMPS as BASE, softStar, starOf, twinkle } from './twinklit.mjs';

const RAMPS = {
  ...BASE,
  night: [[0, '#0e0a24'], [0.25, '#201844'], [0.5, '#34286a'], [0.75, '#52448e'], [1, '#8c80c4']],
  ring: [[0, '#7a50b0'], [0.5, '#c294ec'], [1, '#ecd4ff']],
  iris: [[0, '#1c1c54'], [0.5, '#3a58a6'], [1, '#7cb0e4']],
  gem: [[0, '#0e4a58'], [0.4, '#1f8a94'], [0.75, '#5cd0c8'], [1, '#d0fff4']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const C = [0, 0, 28.8]; const TIPS = { tipT: [0, 38.6, 1.5], tipL: [11.8, 31.9, 1.7], tipR: [-11.8, 31.9, 1.7], lowL: [8.2, 23.0, 1.9], lowR: [-8.2, 23.0, 1.9] };
const STAR = starOf({ c: C, tips: TIPS, r0: 6.1, flat: 0.86, k: 1.1 }); const SKIN = skinOf(STAR.list); const at0 = (x, z, k = 0.1) => SKIN.front(x, z, k, -12);
export const EYE_R = [1.5, 0.7, 2.15];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeOn(at0(sideOf(s) * 3.15, 27.4, -0.05), sideOf(s), 0, 0.5)]));
export const TAIL = [[0, 0.2, 11.0], [0.2, 0.1, 7.6], [2.2, 0.2, 4.2], [5.8, 0.4, 2.0], [10.4, 0.6, 1.6]]; export const TAIL_JOINTS = 3; const REACH = 0.94;
export const J = {
  body: [0, 0.2, 13], chest: [0, 0.2, 16.6], head: [0, 0, 22.6], tipT: [0, 0, 33.4], tipL: [6.0, 0, 30.0], tipR: [-6.0, 0, 30.0], halo: [0, 4, 32], mouth: at0(0, 24.4).p, clasp: [0, -4.9, 18.8],
  shoulder: lr([4.4, 0.2, 18.0]), elbow: lr([8.2, -0.4, 16.4]), wrist: lr([10.8, -1.6, 17.6]), cloakF: [0, -2, 17], cloakB: [0, 2.4, 17], cloakL: [2.4, 0, 17], cloakR: [-2.4, 0, 17],
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * REACH)), sparks: [[13.4, -2.0, 24.4], [-13.6, -1.4, 28.4], [-8.4, 1.0, 37.6]], motes: [6, 0, 4],
};
export const HANDS = Object.fromEntries(SIDES.map((s) => [s, handAxes([sideOf(s) * 0.45, -0.25, 1], [sideOf(s) * 0.2, 0.9, 0.2])]));

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); S.ramps = RAMPS; const K = kit(S, RAMPS);
  head(S); halo(S); body(S); cloak(S, K); arms(S); sparks(S);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}
const line = (S, name, joint, P, w, thick = 0.16, m = 'night', s = 0.14) => S.sweep(name, { pts: P, seg: 11, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.7), thick, ao: 0, occludes: false, paint: () => ({ m, s }), skin: on(joint) });

function head(S) {
  const f = field([-15, -6.8, 20.4], [15, 6.8, 40.8], 0.26); for (const [q, k] of STAR.list) f.add(q, k); const tips = STAR.skin('head', 0.5, 0.9); const W = (p) => tips(p).map(([j, w]) => [j.startsWith('low') ? 'head' : j, w]);
  S.surface('head', f, { tris: 3000, crease: 1.4, ao: 0.3, whole: true, colour: 0.8, skin: W, paint: (p, n, { cav: c0 }) => { const cav = c0 * ss(3, 5.6, Math.hypot(p[0], p[2] - C[2])); return { m: 'mint', s: 0.7 + 0.14 * n[2] - 0.5 * cav - 0.12 * ss(0.4, -0.7, n[2]) }; } });
  // the face: round at the cheeks, a point in the brow
  const star = softStar(7.0, 3.4, 0.7, 1.0); const face = (x, z) => sm(Math.hypot(x / 6.1, (z - 27.0) / 4.5) * 4.9 - 4.9, star(x, z - 27.8), 1.0);
  patch(S, 'face', f, [-7.6, -7, 21], [7.6, 0, 36.4], (p) => face(p[0], p[2]), { h: 0.2, th: 0.22, tris: 850, skin: W, paint: (p, n) => { const bl = Math.hypot((Math.abs(p[0]) - 4.5) / 1.0, (p[2] - 24.9) / 0.6); return { m: 'cream', s: 0.76 + 0.1 * n[2] - 0.16 * ss(1.1, 0.3, bl) }; } });
  const p = (x, z, k = 0.4) => snap(f, [x, at0(x, z).p[1], z], k); twinkle(S, 'top sparkle', p(0, 38.0, 0.1), 1.15, { m: 'cream', s: 0.8, glow: 0.14, skin: on('tipT') });
  for (const s of SIDES) {
    const o = sideOf(s); const [rx, , rz] = EYE_R;
    glassEye(S, `eye ${s}`, EYES[s], o, { r: [rx, rz], depth: 0.62, joint: `eye${s}`, k: 0.97, rim: { m: 'night', s: 0.05 }, layers: [{ at: [0, 0], r: [1.38, 2.0], m: 'night', s: (x, z) => 0.16 + 0.34 * ss(0.6, -1.0, z) }, { at: [0, -1.05], r: [1.0, 0.8], m: 'iris', s: (x, z) => 0.3 + 0.5 * ss(-0.5, -1.8, z), glow: 0.08 }, { at: [-0.22, 0.62], r: [0.62, 0.86], m: 'cream', s: 1, glow: 0.3 }, { at: [0.52, -0.5], r: [0.22, 0.24], m: 'cream', s: 1, glow: 0.2 }] });
    if (process.env.LOOK) continue;
    line(S, `shut ${s}`, `shut${s}`, [[-1.35, 0.3], [-0.6, -0.08], [0.2, -0.2], [1.35, -0.02]].map(([x, z]) => p(o * (3.15 + x), 27.0 + z)), 0.26); line(S, `happy ${s}`, `happy${s}`, [[-1.4, -0.7], [-0.75, 0.3], [0, 0.65], [0.75, 0.3], [1.4, -0.7]].map(([x, z]) => p(o * 3.15 + x, 27.2 + z)), 0.28);
  }
  line(S, 'smile', 'smile', [[-0.85, 24.75], [-0.4, 24.35], [0, 24.22], [0.4, 24.35], [0.85, 24.75]].map(([x, z]) => p(x, z)), 0.18);
  if (process.env.LOOK) return;
  const m = at0(0, 24.3, 0.12).p; const g = field([-1.6, m[1] - 0.8, 22.6], [1.6, m[1] + 0.8, 25.8], 0.11); g.add(ell([0.95, 0.4, 0.95], [0, m[1], 24.2])); S.surface('mouth', g, { tris: 160, ao: 0, occludes: false, colour: 2, skin: on('mouth'), paint: (q) => ({ m: Math.hypot(q[0] / 0.78, (q[2] - 24.2) / 0.78) > 1 ? 'night' : 'mouth', s: q[2] < 23.9 ? 0.9 : 0.2 }) });
}

/** The ring: through the hollows beside the topmost point in front, low behind the head. */
function halo(S) {
  const n = 40; const at = (a) => [Math.sin(a) * 14.6, 4 - Math.cos(a) * 5.4, 32 + Math.cos(a) * 3.3]; const pts = Array.from({ length: n + 3 }, (_, i) => at(((i - 1) / n) * Math.PI * 2));
  S.sweep('halo', { pts, seg: 64, sides: 7, up: [0, 0.52, 0.85], caps: false, whole: true, occludes: false, ao: 0, round: 0.8, width: () => 0.66, thick: 0.3, paint: ({ top, side }) => ({ m: 'ring', s: 0.56 + 0.2 * top + 0.14 * Math.abs(side), glow: 0.14 }), skin: on('halo') });
}

const tailW = (t, p) => { const k = ss(11.2, 9.0, p[2]); return [['body', 1 - k], ...chainW('tail', TAIL_JOINTS, 'body', t, REACH).map(([j, w]) => [j, w * k])]; };
function body(S) {
  const f = field([-4.8, -4.6, 7], [4.8, 4.4, 22.4], 0.24); f.add(cone([0, 0.2, 19.6], [0, 0, 13.4], 2.6, 3.4)); f.add(cone([0, 0, 13.4], [0, 0.1, 9.4], 3.4, 2.9), 0.8);
  S.surface('belly', f, { tris: 420, ao: 0.4, whole: true, skin: (p) => { const k = ss(13, 17, p[2]); return [['body', 1 - k], ['chest', k]]; }, paint: (p, n, { cav }) => ({ m: 'mint', s: 0.64 + 0.14 * n[2] - 0.4 * cav }) });
  // the tail: a crescent, cream within, a mint rim on either side
  const W = (t) => mix(2.9, 0.1, ss(0, 1, t) ** 0.9) + 0.35 * Math.sin(Math.PI * t); S.sweep('tail', { pts: TAIL, seg: 18, sides: 16, up: [0, -1, 0], round: 0.9, caps: false, whole: true, ao: 0.35, width: W, thick: (t) => W(t) * 0.82, paint: ({ side, top, n }) => (Math.abs(side) < 0.72 ? { m: 'cream', s: 0.72 + 0.08 * Math.abs(top) + 0.1 * n[2] } : { m: 'mint', s: 0.6 + 0.14 * n[2] }), skin: (p, { t }) => tailW(t, p) });
  // the tunic's zigzag under the cloak
  gown(S, 'tunic', { z0: 6.6, z1: 12.4, R: [4.5, 4.0, 3.7, 3.6], sy: 0.95, th: 0.5, depth: 0.16, h: 0.2, tris: 560, lo: [-5.6, -5.4, 5.8], hi: [5.6, 5.4, 13.2], V: [[0, 0.2], [90, 0.2], [180, 0.2], [270, 0.2]], cut: () => 9.0, E: [[-30, 6.8], [30, 6.8], [90, 7.0], [150, 6.8], [210, 6.8], [270, 7.0]], skin: on('body'), paint: (p, n, q) => (q.inside ? { m: 'night', s: 0.1 } : { m: 'night', s: 0.36 + 0.14 * n[2] }) });
}

/** Sparkles sewn on cloth: `list` of [degrees round (0 ahead, 90 its left), height, size], laid on the field `f` round the axis `c`. */
export function starsOn(S, K, name, f, list, { c = [0, 0.2], reach = 16, skin, m = 'cream', s = 0.84, glow = 0.1, points = 4, inner = 0.32, lift = 0.05 }) {
  for (const [i, [deg, z, r]] of list.entries()) { const d = [Math.sin(deg * DEG), -Math.cos(deg * DEG), 0]; let q = add([c[0], c[1], z], mul(d, reach)); for (let k = 0; k < 120 && f.at(...q) > 0.02; k++) q = add(q, mul(d, -Math.min(0.3, Math.max(0.03, f.at(...q) * 0.6)))); const n = f.grad(...q, 0.5); K.star(`${name} ${i}`, { at: add(q, mul(n, lift)), out: n, up: across([0, 0, 1], n), r, inner, points, h: 0.1 + 0.06 * r, m, s, lo: 0.12, glow, back: false, ao: 0, skin }); }
}
const gap = (z) => 30 * ss(17.6, 8, z) + 1.5;   // how far the cloak opens to either side, in degrees
function cloak(S, K) {
  const four = quarters('cloak', 'chest', 17.4, 11.5, [0, 0.3]); const E = [[-30, 7.8], [16, 7.3], [52, 7.8], [90, 7.2], [128, 7.9], [180, 8.4], [214, 7.6], [256, 7.2], [296, 7.8]]; const cut = () => 8.7;
  const { f } = gown(S, 'cloak', { z0: 7.2, z1: 20.6, R: [10.6, 10.3, 9.4, 8.0, 6.6, 5.4, 4.6], mid: () => [0, 0.3], sy: 0.86, th: 0.62, depth: 0.42, twist: 0, h: 0.24, tris: 3200, lo: [-12.4, -10.8, 5.6], hi: [12.4, 11.2, 21.6], skin: four, crease: 1.1, V: [[-40, 0.45], [40, 0.45], [82, 0.35], [126, 0.5], [180, 0.3], [234, 0.5], [278, 0.35]], E, cut, slit: (deg, z) => { const d = deg > 180 ? deg - 360 : deg; return (gap(z) - Math.abs(d)) * 0.16; }, paint: (p, n, q) => (q.inside ? { m: 'night', s: 0.1 } : folded('night', n, q, -0.04)) });
  // the band of cream along hem and opening
  const hem = torn(E, cut); const put = (deg, z, k = 0.1) => { const d = [Math.sin(deg * DEG), -Math.cos(deg * DEG) * 0.86, 0]; let q = add([0, 0.3, z], mul(d, 15)); for (let i = 0; i < 150 && f.at(...q) > 0.02; i++) q = add(q, mul(d, -0.09)); return add(q, mul(unit(d), k)); };
  const N = 30; const P = [...[17.0, 14.8, 12.4, 10.2].map((z) => put(gap(z) + 1.6, z)), ...Array.from({ length: N + 1 }, (_, i) => { const deg = mix(gap(8) + 3, 360 - gap(8) - 3, i / N); return put(deg, hem(deg > 330 ? deg - 360 : deg) + 0.62); }), ...[10.2, 12.4, 14.8, 17.0].map((z) => put(-gap(z) - 1.6, z))];
  S.sweep('trim', { pts: P, seg: 110, sides: 6, up: (t) => { const q = spline(P, t); return unit([q[0], (q[1] - 0.3) * 1.2, 0]); }, round: 0.8, whole: true, ao: 0.2, width: () => 0.72, thick: 0.3, paint: ({ top, side }) => ({ m: 'cream', s: 0.7 + 0.14 * top - 0.1 * Math.abs(side) }), skin: four });
  starsOn(S, K, 'sewn star', f, [[44, 12.2, 1.35], [66, 15.6, 0.85], [78, 10.6, 1.0], [-46, 13.4, 1.05], [-70, 10.8, 1.2], [-62, 16.2, 0.6], [102, 13.8, 1.2], [122, 10.6, 1.35], [140, 14.6, 0.8], [158, 11.4, 1.0], [178, 13.8, 1.5], [196, 10.6, 0.9], [214, 14.4, 1.25], [232, 11.2, 1.1], [250, 14.6, 0.8], [264, 11.6, 1.3], [54, 9.6, 0.5], [112, 16.4, 0.5], [206, 16.8, 0.5], [-54, 9.6, 0.55]], { skin: four, c: [0, 0.3] });
  // the hood: a rolled collar, thicker behind, where it hangs down in a U
  const h = field([-8, -7, 14], [8, 9, 24.4], 0.24); const roll = (z, rx, ry, r, dip, c) => { for (let i = 0; i < 28; i++) { const g = (k) => { const a = (k / 28) * Math.PI * 2; const b = Math.max(0, -Math.cos(a)); const fr = Math.max(0, Math.cos(a)); return [[Math.sin(a) * rx, c - Math.cos(a) * ry, z - dip * fr ** 2 - 0.4 * b], r * (0.85 + 0.35 * b)]; }; const [a, ra] = g(i); const [b, rb] = g(i + 1); h.add(cone(a, b, ra, rb), 0.35); } }; roll(21.8, 4.0, 3.9, 1.3, 1.3, 0.1); roll(20.2, 4.9, 4.5, 1.35, 1.4, 0.3);
  h.add(ell([4.5, 1.7, 3.6], [0, 5.0, 18.6], [[1, 0, 0], unit([0, 1, 0.16]), unit([0, -0.16, 1])]), 0.8); h.sub(ell([3.4, 0.9, 1.6], [0, 6.0, 21.6]), 0.5); h.warp(h.lo, h.hi, (x, y, z) => 0.14 * Math.sin(Math.atan2(x, -y) * 5 + z * 1.4));
  S.surface('hood', h, { tris: 1300, crease: 0.9, ao: 0.4, whole: true, skin: (p) => { const k = 0.4 * ss(20.4, 22.6, p[2]); return [['chest', 1 - k], ['head', k]]; }, paint: (p, n, { cav, ridge }) => ({ m: 'night', s: 0.46 + 0.18 * n[2] - 0.6 * cav + 0.3 * (ridge - 0.3) }) }); starsOn(S, K, 'hood star', h, [[180, 18.0, 1.05], [152, 19.4, 0.5]], { skin: on('chest') });
  // the clasp
  const n = unit([0, -1, 0.16]); const at = add(J.clasp, [0, -0.55, 0]); for (const [nm, r, k, m, s, gl] of [['clasp', 1.95, 0, 'cream', 0.72, 0], ['clasp rim', 1.45, 0.24, 'night', 0.2, 0], ['clasp stone', 1.2, 0.34, 'gem', 0.7, 0.16]]) K.star(nm, { at: add(at, mul(n, k)), out: n, up: [0, 0, 1], r, inner: 0.62, points: 4, h: nm === 'clasp stone' ? 0.5 : 0.3, m, s, lo: 0.3, glow: gl, back: nm === 'clasp', ao: 0.1, skin: on('chest') });
}

function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [a, b, c] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const y = unit([c[0] - b[0], c[1] - b[1], c[2] - b[2]]); const F = HANDS[s];
    limb(S, s, { a, b, c: add(b, mul(y, 0.8)), r: [2.0, 2.05, 2.15], tris: 620, h: 0.2, base: 'chest', inner: 5.6, soft: 1.2, prims: (f) => f.warp(f.lo, f.hi, (x, q, z) => 0.13 * Math.sin((x * o + z) * 2.0)), paint: (p, n, { cav }) => ({ m: 'night', s: 0.46 + 0.18 * n[2] - 0.5 * cav }) });
    const f = field(add(c, [-4, -4, -4]), add(c, [4, 4, 5]), 0.18); const U = across([0, 0, 1], y); f.add(ell([2.3, 1.45, 2.3], add(c, mul(y, -1.0)), [across([1, 0, 0], y), y, U])); S.surface(`cuff ${s}`, f, { tris: 240, ao: 0.3, whole: true, skin: on(`fore${s}`), paint: (p, n) => ({ m: 'cream', s: 0.72 + 0.1 * n[2] }) });
    const h = field([-2.8, -2.4, -2.2], [2.8, 4.4, 2.2], 0.17); h.add(ell([1.55, 1.75, 1.25], [0, 0.9, 0])); h.add(ell([1.4, 1.5, 1.05], [0.25 * o, 2.0, 0]), 0.5); h.add(cone([-0.9 * o, 0.9, 0], [-1.6 * o, 2.6, -0.1], 0.72, 0.6), 0.25);
    S.surface(`hand ${s}`, h, { tris: 420, place: placeAt(c, F), crease: 0.6, ao: 0.3, whole: true, skin: on(`hand${s}`), paint: (p, n, { cav }) => ({ m: 'mint', s: 0.72 + 0.1 * n[1] - 0.5 * cav }) });
  }
}

function sparks(S) {
  J.sparks.forEach((p, i) => twinkle(S, `spark ${i}`, p, [1.35, 1.45, 1.1][i], { m: 'cream', s: 0.76, glow: 0.24, skin: on(`spark${i + 1}`) }));
  for (const [i, [x, y, z, r, m]] of [[12.4, -0.6, 4.6, 1.3, 'cream'], [9.4, 0.8, 5.8, 0.8, 'cream'], [4.0, -1.4, 0.9, 0.8, 'cream'], [7.6, -0.8, 7.2, 0.5, 'gem'], [6.6, 1.2, -0.1, 0.5, 'gem'], [14.6, 1.0, 34.6, 0.7, 'gem']].entries()) twinkle(S, `mote ${i}`, [x, y, z], r, { m, s: 0.78, glow: 0.22, skin: on(i === 5 ? 'spark1' : 'motes') });
}
export default { build, J, EYES };

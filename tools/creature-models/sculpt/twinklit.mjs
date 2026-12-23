// Twinklit (Psychic / Fairy, first of its line): a star fast asleep. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: one plump five-pointed star, soft as a cushion, mint green, deeper in the hollows between its points; on its front a smaller star of cream for a
// face, two sleeping eyes like half moons, a tiny smile; three windows of night on its points, dark blue lozenges with a cream sparkle in each; freckles of cream;
// a trail of pale sparkles swirling round below it. The back is plain mint with two sparkles and a splash of cream in the hollow beside the top point.
// The stance is the game's: the face to -Y, the star afloat, its trail just above the ground.
//
// Lumistar has the same head and borrows from here: starOf, twinkle, spark4, softStar.
import { DEG, add, clamp, cone, cross, ell, field, mix, mul, sculpture, ss, unit } from '../src/sculpt.mjs';
import { on } from './darkone.mjs';
import { SIDES, kit, sideOf, snap } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, patch, skinOf } from './lib/skin.mjs';
import { polySd } from './umbrit.mjs';

export const RAMPS = {   // mint towards green, cream towards orange: the game's light is blue
  mint: [[0, '#1c5a4c'], [0.22, '#2f8a6e'], [0.45, '#52b68e'], [0.66, '#7edcae'], [0.86, '#a6f0c4'], [1, '#dcffe6']],
  cream: [[0, '#b4742c'], [0.3, '#e8ac4c'], [0.6, '#ffd878'], [0.85, '#ffe896'], [1, '#fff6cc']],
  night: [[0, '#0e1230'], [0.4, '#1f2458'], [0.75, '#343a86'], [1, '#6468b8']],
  spark: [[0, '#e8b8a0'], [0.5, '#fce0b8'], [1, '#fffaf0']],
  mouth: [[0, '#5a1c3c'], [1, '#e88098']],
  white: [[0, '#c8d0f0'], [1, '#ffffff']],
};

/**
 * A plump star as blended masses: `tips` { name: [x, z, radius] } round the middle `c`, `r0` how fat the middle is, `flat` how much shallower than wide. Returns
 * { list, weight(p, near, far) }: the masses for skinOf(), and how far out on which point p lies.
 */
export function starOf({ c, tips, r0, flat = 0.8, k = 2.6 }) {
  const Y = c[1]; const list = Object.values(tips).map(([x, z, r], i) => { const q = cone([c[0], 0, c[2]], [x, 0, z], r0, r); const R = Math.max(r0, r); return [{ d: (a, b, h) => q.d(a, (b - Y) / flat, h) * (flat < 0.9 ? 0.92 : 1), lo: [Math.min(c[0], x) - R, Y - R, Math.min(c[2], z) - R], hi: [Math.max(c[0], x) + R, Y + R, Math.max(c[2], z) + R] }, i ? k : 0]; });
  /** Weights: the trunk's joint in the middle, a point's own joint towards its end. */
  const skin = (trunk, near = 0.42, far = 0.86) => (p) => { let w = 0; let n = null; for (const [name, [x, z]] of Object.entries(tips)) { const L = Math.hypot(x - c[0], z - c[2]); const u = ((p[0] - c[0]) * (x - c[0]) + (p[2] - c[2]) * (z - c[2])) / (L * L); if (u > w) { w = u; n = name; } } const g = ss(near, far, w); return g > 0 ? [[trunk, 1 - g], [n, g]] : [[trunk, 1]]; };
  return { list, skin };
}
/** The outline of a rounded star: `n` points of radius R, hollows of radius r, corners rounded by `soft`. sd(x, z) round its own middle. */
export const softStar = (R, r, soft, squash = 1, n = 5) => { const sd = polySd(Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n; const q = (i % 2 ? r : R) - soft; return [Math.sin(a) * q, Math.cos(a) * q * squash]; })); return (x, z) => sd(x, z) - soft; };
/** A four-pointed sparkle as a distance: r to its points. */
export const spark4 = (r) => (x, z) => ((Math.abs(x) ** 0.62 + Math.abs(z) ** 0.62) ** (1 / 0.62) - r) * 0.42;
/** A sparkle in the air that shows from every side: two crossed four-pointed stars with raised middles. */
export function twinkle(S, name, at, r, { out = [0, -1, 0], m = 'spark', s = 0.7, glow = 0.3, skin, tall = 1.15 }) {
  const K = kit(S, RAMPS_OF(S)); const o = { at, up: [0, 0, 1], r, inner: 0.24, points: 4, m, s, lo: 0.2, glow, ao: 0, skin }; const from = S.M.idx.length;
  K.star(name, { ...o, out, h: r * 0.24, r: r * tall }); K.star(`${name} b`, { ...o, out: unit(cross(out, [0, 0, 1])), h: r * 0.2, r: r * 0.86 }); S.M.occ.push([from, S.M.idx.length]);
}
const RAMPS_OF = (S) => S.ramps;

// ---- Twinklit -----------------------------------------------------------------------------------------------------------

const C = [0, 0, 22.4];
const TIPS = { tipT: [0, 37.4, 2.3], tipL: [15.0, 26.2, 2.4], tipR: [-15.0, 26.2, 2.4], footL: [9.6, 9.2, 2.6], footR: [-9.6, 9.2, 2.6] };
const STAR = starOf({ c: C, tips: TIPS, r0: 8.3, flat: 0.76, k: 2.0 }); const SKIN = skinOf(STAR.list);
export const EYE_R = [2.1, 0.85, 2.3];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeOn(SKIN.front(sideOf(s) * 3.7, 22.0, -0.1, -14), sideOf(s), 0, 0.5)]));
const at0 = (x, z, k = 0.12) => SKIN.front(x, z, k, -14);
export const J = { body: C, head: C, tipT: [0, 0, 29.0], tipL: [6.6, 0, 24.0], tipR: [-6.6, 0, 24.0], footL: [4.6, 0, 16.4], footR: [-4.6, 0, 16.4], mouth: at0(0, 19.2).p, trail: [0, 0, 6] };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); S.ramps = RAMPS;
  const f = field([-18.4, -7.6, 5.6], [18.4, 7.6, 40.6], 0.32); for (const [q, k] of STAR.list) f.add(q, k);
  const W = STAR.skin('head');
  S.surface('star', f, { tris: 3600, crease: 1.6, ao: 0.3, whole: true, colour: 0.8, skin: W, paint: (p, n, { cav: c0 }) => { const cav = c0 * ss(3.4, 6.4, Math.hypot(p[0] - C[0], p[2] - C[2])); const hollow = ss(0.5, 1, cav * 2); return { m: 'mint', s: 0.72 + 0.14 * n[2] - 0.5 * cav - 0.1 * hollow - 0.12 * ss(0.3, 1, Math.abs(n[0])) * ss(0.4, -0.6, n[2]) + 0.05 * Math.sin(p[0] * 0.3) }; } });
  marks(S, f, W); face(S, f); trail(S);
  return S.finish({ aoGain: 0.45, lift: 0.12, cull: 0.003 });
}

/** The cream face, the windows of night, the freckles, front and back. */
function marks(S, f, W) {
  const big = softStar(9.2, 5.9, 1.9, 0.98); const spot = (nm, x, z, R, sd, m, s, th, back = false, o = {}) => { patch(S, nm, f, [x - R - 1, back ? 0 : -8, z - R - 1], [x + R + 1, back ? 8 : 0, z + R + 1], (p) => sd(p[0] - x, p[2] - z), { h: 0.15, th, skin: W, paint: (p, n) => ({ m, s: s + 0.1 * n[2], ...o }), tris: Math.round(34 * R) }); };
  patch(S, 'face', f, [-10.6, -8, 12], [10.6, 0, 32.6], (p) => big(p[0], p[2] - 21.4), { h: 0.26, th: 0.24, tris: 900, skin: W, paint: (p, n) => { const bl = Math.hypot((Math.abs(p[0]) - 5.4) / 1.5, (p[2] - 19.6) / 0.9); return { m: 'cream', s: 0.74 + 0.12 * n[2] - 0.12 * ss(1.1, 0.3, bl) }; } });
  const lozenge = (r) => (x, z) => Math.max((Math.abs(x) + Math.abs(z) * 0.9 - r * 1.22) * 0.7, Math.abs(x) - r * 0.92, Math.abs(z) - r);
  for (const [i, [x, z, r]] of [[0.2, 34.0, 1.7], [11.8, 25.9, 1.9], [-8.6, 11.4, 1.65]].entries()) { spot(`window ${i}`, x, z, r + 1.6, lozenge(r + 0.75), 'night', 0.5, 0.2); spot(`window star ${i}`, x, z, r + 0.6, spark4(r + 0.55), 'cream', 0.86, 0.3, false, { glow: 0.12 }); }
  for (const [i, [x, z, r]] of [[-12.0, 25.4, 0.95], [7.6, 11.4, 1.0]].entries()) spot(`freckle ${i}`, x, z, r + 0.4, (a, b) => Math.hypot(a, b) - r, 'cream', 0.84, 0.2);
  for (const [i, [x, z, r]] of [[-11.6, 25.4, 1.9], [-7.6, 12.0, 2.0], [8.4, 22.0, 1.5], [0.4, 34.0, 1.6], [6.4, 11.4, 1.3]].entries()) spot(`back star ${i}`, x, z, r + 0.4, spark4(r), 'cream', 0.84, 0.26, true, { glow: 0.1 });
}

function face(S, f) {
  const look = !!process.env.LOOK; const p = (x, z, k = 0.4) => snap(f, [x, at0(x, z).p[1], z], k);
  // awake: great dark eyes with stars in them
  if (!look) for (const s of SIDES) glassEye(S, `eye ${s}`, EYES[s], sideOf(s), { r: [EYE_R[0], EYE_R[2]], depth: EYE_R[1], joint: `eye${s}`, k: 0.98, rim: { m: 'night', s: 0.12 }, layers: [{ at: [0, 0], r: [1.85, 2.05], m: 'night', s: (x, z) => 0.22 + 0.6 * ss(0.4, -1.9, z), glow: 0.06 }, { at: [-0.6, 0.75], r: [0.62, 0.7], m: 'white', s: 1, glow: 0.3 }, { at: [0.6, -0.8], r: [0.3, 0.34], m: 'white', s: 1, glow: 0.2 }] });
  // asleep: half moons, thick below, the corners up; happy: the same turned over
  for (const s of SIDES) { const o = sideOf(s); for (const [n, d] of [['shut', -1], ['happy', 1]]) { if (look && d > 0) continue; const P = [-1.9, -1.0, 0, 1.0, 1.9].map((x) => p(o * 3.75 + x, 21.7 + (d < 0 ? 0.5 : -0.4) + d * 1.15 * (1 - (x / 1.9) ** 2))); S.sweep(`${n} ${s}`, { pts: P, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => 0.16 + (d < 0 ? 0.5 : 0.34) * Math.sin(Math.PI * t) ** 0.8, thick: 0.2, ao: 0, occludes: false, paint: () => ({ m: 'night', s: 0.32 }), skin: on(`${n}${s}`) }); } }
  S.sweep('smile', { pts: [[-1.25, 19.55], [-0.7, 18.95], [0, 18.75], [0.7, 18.95], [1.25, 19.55]].map(([x, z]) => p(x, z)), seg: 9, sides: 6, up: [0, -1, 0], width: (t) => 0.26 * (0.5 + 0.5 * Math.sin(Math.PI * t)), thick: 0.16, ao: 0, occludes: false, paint: () => ({ m: 'night', s: 0.32 }), skin: on('smile') });
  if (look) return;
  const m = at0(0, 18.9, 0.1).p; const g = field([-1.8, m[1] - 0.9, 17], [1.8, m[1] + 0.9, 20.6], 0.12); g.add(ell([1.15, 0.42, 1.2], [0, m[1], 18.9])); S.surface('mouth', g, { tris: 180, ao: 0, occludes: false, colour: 2, skin: on('mouth'), paint: (q) => ({ m: Math.hypot(q[0] / 0.95, (q[2] - 18.9) / 1.0) > 1 ? 'night' : 'mouth', s: q[2] < 18.4 ? 0.9 : 0.25 }) });
}

/** The trail: sparkles in a loose turn of a spiral under and behind it, big ones and crumbs, rising to its left. */
function trail(S) {
  for (let i = 0; i < 15; i++) { const u = i / 14; const a = (-150 + 330 * u) * DEG; const R = 9.2 + 3.4 * Math.sin(u * 9) * 0.4 + 2.2 * u; const z = 1.6 + 1.6 * Math.abs(Math.sin(i * 2.3)) + 9.5 * clamp(u - 0.55) ** 1.1 * 2; const r = [1.75, 0.7, 1.2, 0.55, 1.5][i % 5]; const d = [Math.sin(a), -Math.cos(a), 0]; twinkle(S, `trail ${i}`, add([0, 0, z], mul(d, R)), r, { out: d, s: mix(0.62, 0.86, (i % 3) / 2), glow: 0.26, skin: on('trail') }); }
}
export default { build, J, EYES };

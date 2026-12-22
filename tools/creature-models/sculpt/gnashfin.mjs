// Gnashfin (Water / Dark, the first of the reef sharks): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: nearly all head: a navy shark with a pointed, slightly raised snout and a grin from cheek to cheek, two rows of cream fangs that
// interlock; slanted cream eyes with blue irises; a light blue mask round the mouth that climbs in a peak over each eye and runs on over the belly; a violet
// slash of a scar on the right of its snout; a tall dorsal fin with bites out of its back edge, a small fin on each side of the head, flipper arms, dark
// above and light below with torn edges, a stubby body on two light blue feet, and a crescent of a tail fin, bitten too. The back is plain navy.
// The stance is the game's: facing -Y on both feet, the tail swung to its left so the fin shows.
//
// Shared from here: `finOf` (flat fins from an outline), `grinOf` (a mouth wrapped round a head, with its teeth), `eyeFront`, `lashes`. Dreadmaw grows out of them.
import { DEG, across, add, clamp, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, decal, sideOf, skinBy } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { sm } from './lib/skin.mjs';

export const RAMPS = {
  navy: [[0, '#0a1022'], [0.25, '#182440'], [0.5, '#2a3f64'], [0.75, '#415c86'], [1, '#7890b8']],
  sky: [[0, '#1c4478'], [0.25, '#346ca8'], [0.5, '#4f92c8'], [0.75, '#74b4e0'], [1, '#bce0f6']],
  tooth: [[0, '#8c7048'], [0.4, '#e0c088'], [0.75, '#ffe4ac'], [1, '#fff2cc']],
  ink: [[0, '#05070e'], [0.5, '#10172a'], [1, '#2c3c60']],
  eye: [[0, '#0a2350'], [0.4, '#1558a4'], [0.75, '#2a8ce0'], [1, '#74c4fa']],
  mouth: [[0, '#34040e'], [0.4, '#741626'], [0.75, '#b4303c'], [1, '#f07468']],
  scar: [[0, '#4c2050'], [0.5, '#8a4a8c'], [1, '#c484c0']],
};

// ==== shared helpers ====================================================================================================

/** An outline from pieces: each a list of points run through with a curve; where two pieces meet stays a corner. */
export const outline = (pieces, n = 5) => pieces.flatMap((l) => (l.length < 3 ? l.slice(0, -1) : Array.from({ length: (l.length - 1) * n }, (_, i) => spline(l, i / ((l.length - 1) * n)))));
/** The signed distance to a closed polygon, below 0 inside. */
export const polyD = (P) => (x, y) => {
  let d = 1e9; let s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0]; const ey = P[j][1] - P[i][1]; const wx = x - P[i][0]; const wy = y - P[i][1]; const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1)); d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
    const a = y >= P[i][1]; const b = y < P[j][1]; const c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * Math.sqrt(d);
};
/**
 * A flat fin: the outline `poly` in the plane of `place`'s x and y, a lens `T` thick at its heart (a number, or T(x, y)) with a sharp rim, bent out of that plane
 * by `camber(x, y)`. paint(p, n, info) works in the fin's own numbers, info.e the distance to the rim (below 0 inside).
 */
export function finOf(S, name, { poly, T = 0.8, rim = 0.13, soft = 0.7, camber = () => 0, place, h = 0.2, paint, skin, tris = 500, more = [], ...o }) {
  const sd = polyD(poly); const X = poly.map((p) => p[0]); const Y = poly.map((p) => p[1]); const thick = typeof T === 'function' ? T : () => T; let zm = 0; for (const [x, y] of poly) zm = Math.max(zm, Math.abs(camber(x, y)));
  const z = Math.max(...poly.map(([x, y]) => thick(x, y)), typeof T === 'number' ? T : 0) + zm + 0.7;
  const f = field([Math.min(...X) - 0.7, Math.min(...Y) - 0.7, -z], [Math.max(...X) + 0.7, Math.max(...Y) + 0.7, z], h);
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, q) => { const e = sd(x, y); return Math.max(Math.abs(q - camber(x, y)) - rim - thick(x, y) * (1 - Math.exp(Math.min(e, 0) * soft)), e) * 0.85; } });
  for (const [q, k] of more) f.add(q, k);
  S.surface(name, f, { tris, place, crease: 0.6, ao: 0.35, colour: 1.6, error: 0.02, whole: true, skin, paint: (p, n, i) => paint(p, n, { ...i, e: sd(p[0], p[1]) }) });
}

/**
 * A grin wrapped round a head: the lips are heights over the angle round the upright axis at `c` [x, y] (0 ahead, to `A` degrees either way), `top(a)` and `low(a)`,
 * `deep` how far the hollow goes in. grinOf() copies the whole head first; carve() then cuts it.
 *   at(a, z, k)      the skin at that angle and height, k out        cave(p)   below 0 inside the opening between the lips
 *   jaw(p)           0..1, how much of the point hangs on the jaw    teeth()   fangs along either lip
 */
export function grinOf(f, { c, top, low, A, deep = 2.4, chin = 8, wall = 0.5, soft = 14 }) {
  const F0 = field(f.lo, f.hi, f.h); F0.v.set(f.v);
  const az = (p) => Math.atan2(p[0] - c[0], -(p[1] - c[1])) / DEG;
  const at = (a, z, k = 0) => { const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; let t = 2; while (t < 40 && F0.at(c[0] + d[0] * t, c[1] + d[1] * t, z) < 0) t += 0.05; const p = [c[0] + d[0] * t, c[1] + d[1] * t, z]; const n = F0.grad(...p, 0.7); return { p: add(p, mul(n, k)), n }; };
  const clampA = (a) => clamp(a, -A, A);
  const slit = (p) => { const a = az(p); const q = clampA(a); return Math.max(p[2] - top(q), low(q) - p[2], (Math.abs(a) - A) * 0.17); };
  const cave = (p) => Math.max(slit(p) * 0.9, -F0.at(...p) - deep);
  return {
    F0, at, az, slit, cave,
    carve() { f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => (y > c[1] + 3 ? 9 : cave([x, y, z])) }, 0.18); },
    /** The lower lip and what is under it, down to `chin` below; nothing behind the corners. */
    jaw(p) { const a = az(p); const m = Math.abs(a); if (m > A + soft) return 0; const q = clampA(a); const t = top(q); const l = low(q); const side = ss(A + soft, A - soft * 0.4, m); const w = p[2] >= l ? clamp((t - p[2]) / Math.max(0.25, t - l)) : ss(l - chin, l - chin * 0.3, p[2]); return w * side * ss(c[1] + 4, c[1] - 1, p[1]); },
    /** The dark of the mouth, or null outside it: darkest at the back. */
    inside(p) { const d = -F0.at(...p); return d > wall && slit(p) < 0.5 ? { m: 'mouth', s: mix(0.42, 0.06, ss(wall, deep * 0.9, d)) } : null; },
    /** Fangs: [degrees, half width in degrees, length, 1 above or 0 below], flat blades that follow the head's curve. */
    teeth(S, name, list, { m = 'tooth', skin, thick = 0.42, blunt = 0, sink = 0.35, out = 0, tone = 0 }) {
      list.forEach(([a, w, L, up], i) => {
        const z0 = up ? top(clampA(a)) + 0.35 : low(clampA(a)) - 0.35; const e = up ? -1 : 1; const k = -sink + (up ? 0.1 : 0.04) + out; const P = (t) => at(a, z0 + e * L * t, k - 0.25 * (1 - t)); const pts = [0, 0.35, 0.7, 1].map((t) => P(t).p); const n = P(0.4).n; const half = Math.hypot(...sub(at(a - w, z0 + e * L * 0.3).p, at(a + w, z0 + e * L * 0.3).p)) / 2;
        S.sweep(`${name} ${i}`, { pts, seg: 5, sides: 6, up: n, round: 0.55, whole: true, ao: 0.12, caps: blunt > 0, width: (t) => half * (blunt ? 1 - (1 - blunt) * t ** 3 : (1 - t ** 1.25) + 0.03), thick: (t) => thick * (1 - 0.55 * t), skin: () => skin(at(a, up ? top(clampA(a)) + 0.4 : low(clampA(a)) - 0.4).p), paint: ({ t, side, top: o }) => ({ m, s: 0.86 + tone - 0.34 * ss(0.62, 1, Math.abs(side)) - 0.24 * ss(0.2, 0, t) - (o < -0.3 ? 0.3 : 0) + 0.06 * t }) });
      });
    },
  };
}

/** An eye's frame straight ahead at (x, z) on a field: x across, y into the head, z up along the face; `side` and `flat` how far it turns with the skin, `tilt` lifts the outer corner. */
export function eyeFront(f, x, z, { sink = 0, side = 0.9, flat = 0.5, tilt = 0, y0 = null } = {}) {
  let y = y0 ?? f.lo[1] + 0.2; while (f.at(x, y, z) > 0.004) { y += clamp(f.at(x, y, z) * 0.7, 0.01, 0.3); if (y > 6) throw new Error('no face there'); }
  const g = f.grad(x, y, z, 1.0); const Y = mul(unit([g[0] * side, g[1], g[2] * flat]), -1); const Z0 = across([0, 0, 1], Y); const X0 = cross(Y, Z0); const q = Math.sign(x) * tilt * DEG; const axes = [add(mul(X0, Math.cos(q)), mul(Z0, Math.sin(q))), Y, add(mul(Z0, Math.cos(q)), mul(X0, -Math.sin(q)))];
  const at = add([x, y, z], mul(Y, sink)); return { at, axes, rot: [Math.atan2(axes[1][2], axes[2][2]) / DEG, Math.asin(clamp(-axes[0][2], -1, 1)) / DEG, Math.atan2(axes[0][1], axes[0][0]) / DEG] };
}
/** Lines an eye leaves when it shuts, pressed on the skin of `f` in the eye's own frame: shut (nearly flat), happy (an arch), wince. Each on its own joint, not there in a still look. */
export function lashes(S, f, E, s, [rx, rz], { w = 0.32, kinds = ['shut', 'happy', 'wince'], m = 'ink', lift = 0.06, low = 0 } = {}) {
  if (process.env.LOOK) return; const o = sideOf(s); const L = { shut: [[-0.86, -0.02], [-0.4, -0.2], [0.1, -0.26], [0.55, -0.16], [0.92, 0.06]], happy: [[-0.86, -0.42], [-0.45, 0.12], [0, 0.32], [0.45, 0.12], [0.86, -0.42]], wince: [[0.85, 0.5], [0.1, 0.22], [-0.7, 0], [0.1, -0.22], [0.85, -0.5]] };
  const on = (u, v) => { const base = add(E.at, add(mul(E.axes[0], u * o), mul(E.axes[2], v))); let q = add(base, mul(E.axes[1], -3)); for (let i = 0; i < 60 && f.at(...q) > 0.004; i++) q = add(q, mul(E.axes[1], clamp(f.at(...q) * 0.8, 0.004, 0.3))); return add(q, mul(E.axes[1], -lift)); };
  for (const k of kinds) S.sweep(`${k} ${s}`, { pts: L[k].map(([u, v]) => on(u * rx, v * rz + low)), seg: 12, sides: 6, up: mul(E.axes[1], -1), width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.6, ao: 0, occludes: false, paint: () => ({ m, s: 0.2 }), skin: () => [[`${k}${s}`, 1]] });
}
/** A coloured skin `by` above the skin of `f` inside the outline `sd` (below 0 inside), its edge a small step that goes on into the skin: the border stays a clean line. */
export function inlay(S, name, f, lo, hi, sd, { h = 0.2, by = 0.15, ...o }) {
  const g = field(lo, hi, h); const e0 = fair(f, sd); let i = 0; for (let c = 0; c < g.n[2]; c++) for (let b = 0; b < g.n[1]; b++) for (let a = 0; a < g.n[0]; a++, i++) { const p = [lo[0] + a * h, lo[1] + b * h, lo[2] + c * h]; const e = e0(p); const d = f.at(...p); g.v[i] = Math.max(d - by, e, -d - 0.34); }
  S.surface(name, g, { ao: 0.35, error: 0.014, colour: 1, whole: true, keep: (p) => f.at(...p) > -0.13, ...o });
}
/** A mask made fit for `inlay` on the skin of `f`: a true distance near the border (its slope taken out), and nowhere off the skin. */
const fair = (f, sd) => (p) => { if (Math.abs(f.at(...p)) > 0.7) return 9; const e = sd(p); if (Math.abs(e) > 6) return e; const h = 0.08; const g = Math.hypot(...[0, 1, 2].map((i) => { const q = [...p]; q[i] += h; return (sd(q) - e) / h; })); return e / Math.max(1, g); };
/** A table [[x, y], …] read with soft steps. */
export const along = (list, x) => { if (x <= list[0][0]) return list[0][1]; for (let i = 1; i < list.length; i++) if (x <= list[i][0]) return mix(list[i - 1][1], list[i][1], ss(list[i - 1][0], list[i][0], x)); return list[list.length - 1][1]; };

// ==== Gnashfin ==========================================================================================================

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
export const TAIL = [[0, 5.4, 8.8], [1.6, 10.4, 9.0], [4.4, 14.2, 10.6], [6.4, 16.2, 12.6]];
export const J = {
  body: [0, 1.0, 7.0], chest: [0, 0.8, 11.4], head: [0, 0.6, 15.4], jaw: [0, -1.6, 21.6],
  hip: lr([4.0, 0.4, 6.6]), knee: lr([5.0, -0.8, 4.4], 0.25), ankle: lr([5.2, -0.2, 2.2], 0.5),
  shoulder: lr([5.6, 0, 12.6]), elbow: lr([10.0, -1.4, 11.0]), wrist: lr([14.0, -3.0, 8.0]),
  dorsal: [0, 3.6, 30.0], ear: lr([9.8, 3.4, 22.0]), tail: TAIL.slice(0, 3), fan: TAIL[3],
};

const F = field([-13.4, -17, 1.2], [13.4, 19, 33.6], 0.24);
F.add(ell([11.0, 10.6, 9.4], [0, 0, 22.8])); F.add(cone([0, -5.4, 24.6], [0, -13.9, 25.6], 7.0, 2.1), 4.0); F.add(ell([10.4, 10.2, 6.6], [0, -1.8, 18.4]), 3.0);
F.add(ell([7.4, 6.4, 6.8], [0, 1.2, 9.4]), 1.3); F.add(cone(TAIL[0], TAIL[1], 4.6, 3.0), 2.2); F.add(cone(TAIL[1], TAIL[2], 3.0, 1.9), 0.8); F.add(cone(TAIL[2], TAIL[3], 1.9, 1.5), 0.6);
for (const s of SIDES) F.add(cone(J.hip[s], J.knee[s], 3.3, 2.7), 0.9);
const MW = 74; const lipTop = (a) => 20.4 + 5.2 * (Math.abs(a) / MW) ** 2; const lipLow = (a) => 14.7 + 10.9 * (Math.abs(a) / MW) ** 2.3;
const G = grinOf(F, { c: [0, -1], top: lipTop, low: lipLow, A: MW, deep: 2.6, chin: 6 });
const ER = [3.2, 3.2];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFront(F, sideOf(s) * 6.1, 26.4, { sink: 0.1, side: 0.8, flat: 0.45, tilt: 20 })]));
J.eye = { L: EYES.L.at, R: EYES.R.at };
for (const s of SIDES) F.add(ell([3.0, 0.55, 2.8], EYES[s].at, EYES[s].axes), 0.5);   // the ball under the lid
G.carve();

// ---- weights -----------------------------------------------------------------------------------------------------------

const trunk = skinBy([
  ['head', ell([10.8, 10.4, 9.0], [0, -0.6, 22.6])], ['chest', ell([7.2, 6.2, 3.4], [0, 1.0, 11.6])], ['body', ell([7.2, 6.2, 4.0], [0, 1.2, 7.4])],
  ['tail1', cone(TAIL[0], TAIL[1], 4.2, 3.0)], ['tail2', cone(TAIL[1], TAIL[2], 3.0, 1.9)], ['tail3', cone(TAIL[2], TAIL[3], 1.9, 1.5)],
  ...SIDES.map((s) => [`leg${s}`, cone(add(J.hip[s], [0, 0, -0.8]), J.knee[s], 2.9, 2.7)]),
], 2.0);
const bodyW = (p) => { const j = p[2] > 9 && p[1] < 3 ? G.jaw(p) : 0; const w = trunk(p); if (j <= 0) return w; const sum = w.reduce((a, x) => a + x[1], 0); return [['jaw', j], ...w.map(([n, k]) => [n, (k / sum) * (1 - j)])]; };
const one = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); face(S); fins(S); for (const s of SIDES) { arm(S, s); foot(S, s); }
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

const smax = (a, b, k) => -sm(-a, -b, k);
/** How far out of the light mask a point lies: round the mouth, a peak over each eye, the belly. */
const UP = [[0, 25.6], [7, 25.2], [15, 22.8], [24, 23.6], [38, 30.4], [50, 29.0], [62, 26.4], [78, 26.0]]; const DOWN = [[0, 3], [24, 3], [34, 12.4], [50, 15.6], [66, 20.0], [82, 22.0]];
function mask(p) {
  const a = Math.abs(G.az(p)); const face1 = smax(smax((p[2] - along(UP, a)) * 0.9, along(DOWN, a) - p[2], 0.8), (a - 83) * 0.17, 2.4); const face0 = Math.max(face1, 12.6 - p[2]);
  const w = 5.6 * Math.sqrt(Math.max(0, 1 - ((p[2] - 10.6) / 7.6) ** 2)); const belly = p[1] < 1 ? Math.max((Math.abs(p[0]) - w) * 0.8, p[2] - 15, 3.6 - p[2]) : 9;
  return Math.max(Math.min(face0, belly), G.F0.at(...p) < -0.5 ? 0.6 : -9, -(G.slit(p) + 0.12) * 1.0);
}
function body(S) {
  const shade = (p, n, { cav, ridge }) => 0.5 + 0.24 * n[2] - 0.65 * cav + 0.14 * (ridge - 0.25) - 0.08 * ss(0.2, 1, n[1]);
  S.surface('body', F, {
    tris: 5200, crease: 1.1, ao: 0.4, error: 0.02, colour: 1.6, whole: true, skin: bodyW,
    paint: (p, n, i) => { const q = p[2] > 13 && p[1] < 2 ? G.inside(p) : null; if (q) return q; if (mask(p) < -1) return { m: 'sky', s: 0.6 + 0.22 * n[2] }; return { m: 'navy', s: shade(p, n, i) }; },
  });
  inlay(S, 'mask', F, [-12.6, -16.8, 2.6], [12.6, 3.4, 32], mask, { h: 0.2, tris: 3200, skin: bodyW, crease: 1.0, paint: (p, n, { cav }) => { const chin = ss(13.6, 12.4, p[2]) * ss(9.4, 11.4, p[2]); return { m: 'sky', s: 0.6 + 0.22 * n[2] - 0.5 * cav - 0.2 * chin }; } });
}

function face(S) {
  const R = [[-62, 6.6, 3.5], [-45, 8.0, 4.4], [-28, 8.4, 4.9], [-11, 8.6, 5.3], [6.5, 8.8, 5.4], [24, 8.4, 5.0], [41, 8.0, 4.5], [57, 7.0, 3.7], [69, 4.4, 2.2]]; const L = [[-53.5, 7.8, 3.9], [-36.5, 8.2, 4.8], [-19.5, 8.6, 5.2], [-2.4, 8.8, 5.4], [15, 8.6, 5.3], [32.5, 8.2, 4.8], [49, 7.6, 4.0], [63, 5.0, 2.8]];
  G.teeth(S, 'fang', R.map((q) => [...q, 1]), { skin: bodyW }); G.teeth(S, 'lower fang', L.map((q) => [...q, 0]), { skin: bodyW });
  const t = field([-5, -13, 13.2], [5, -3, 18], 0.24); t.add(ell([3.6, 4.2, 1.1], [0, -5.6, 14.9])); S.surface('tongue', t, { tris: 160, whole: true, ao: 0.1, skin: one('jaw'), paint: (p, n) => ({ m: 'mouth', s: 0.72 + 0.2 * n[2] }) });
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const lid = (x) => 0.35 + 0.62 * x;
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.95, k: 0.9, lid: (x) => lid(x), joint: `eye${s}`, layers: [
      { at: [0, 0], r: [ER[0], ER[1]], m: 'tooth', s: (x, z) => 0.86 - 0.3 * ss(lid(x * o) - 1.0, lid(x * o), z) }, { at: [-0.75 * o, -0.7], r: [1.75, 1.95], m: 'ink', s: 0.15, rings: 3 }, { at: [-0.75 * o, -0.75], r: [1.42, 1.65], m: 'eye', s: (x, z) => 0.3 + 0.5 * ss(0.2, -1.9, z), glow: 0.12, rings: 3 },
      { at: [-0.7 * o, -0.7], r: [0.42, 1.0], m: 'ink', s: 0.05 }, { at: [-1.35 * o, -0.35], r: [0.42, 0.7], m: 'tooth', s: 1, glow: 0.3 },
    ] });
    lashes(S, F, E, s, ER, { w: 0.42, low: -0.2 });
  }
  // the scar, a slash with a short bar across it
  const slash = (name, pts, w) => decal(S, name, F, { pts: pts.map(([a, z]) => G.at(a, z).p), w: (t) => w * Math.sin(Math.PI * clamp(0.04 + 0.92 * t)) ** 0.8 + 0.02, seg: 12, m: 'scar', s: 0.6, lift: 0.1, ao: 0, skin: bodyW });
  slash('scar', [[-9.5, 30.2], [-14, 28.0], [-17, 26.2], [-20, 24.0]], 0.62); slash('scar bar', [[-27, 27.0], [-16, 26.9], [-5, 26.4]], 0.4);
}

// ---- fins --------------------------------------------------------------------------------------------------------------

const DORSAL = outline([[[-5.4, -3.0], [-3.2, 1.6], [0.6, 6.0], [4.4, 8.6], [6.6, 9.4]], [[6.6, 9.4], [6.2, 6.6], [4.9, 4.0]], [[4.9, 4.0], [5.9, 3.7], [6.4, 4.2]], [[6.4, 4.2], [5.6, 2.6], [6.8, 2.4]], [[6.8, 2.4], [5.6, 0.8], [6.6, -1.4], [7.6, -4.4]], [[7.6, -4.4], [-5.4, -3.0]]]);
const CAUDAL = outline([[[-0.4, -1.4], [1.8, -4.2], [3.6, -8.4], [5.4, -10.2]], [[5.4, -10.2], [5.0, -6.0], [3.6, -2.6]], [[3.6, -2.6], [4.6, -1.7], [3.4, -0.9]], [[3.4, -0.9], [4.6, 0.6], [6.0, 2.0]], [[6.0, 2.0], [5.4, 3.0], [7.4, 3.3]], [[7.4, 3.3], [8.4, 7.0], [9.4, 9.0]], [[9.4, 9.0], [5.6, 7.6], [2.0, 4.4], [-0.4, 1.4]], [[-0.4, 1.4], [-0.4, -1.4]]]);
const ARM = outline([[[-0.6, 2.3], [3.0, 2.7], [6.4, 1.8], [9.4, -0.4], [11.2, -3.4]], [[11.2, -3.4], [10.2, -3.2], [9.0, -2.2]], [[9.0, -2.2], [8.6, -4.0], [7.4, -5.0]], [[7.4, -5.0], [7.0, -3.4], [5.6, -2.6]], [[5.6, -2.6], [5.2, -3.8], [4.2, -4.2]], [[4.2, -4.2], [3.4, -2.6], [1.4, -2.2], [-0.6, -2.0]], [[-0.6, -2.0], [-0.6, 2.3]]]);
const EAR = outline([[[-1.0, 2.2], [2.2, 1.9], [5.0, 0.2], [6.6, -1.6]], [[6.6, -1.6], [4.6, -1.7], [3.6, -1.0]], [[3.6, -1.0], [2.8, -2.0], [-1.0, -2.6]], [[-1.0, -2.6], [-1.0, 2.2]]]);
const navy = (s0 = 0.42) => (p, n, { cav, e }) => ({ m: 'navy', s: s0 + 0.2 * Math.abs(n[2]) * 0.4 + 0.24 * ss(-0.9, -0.1, e) * 0.8 - 0.3 * cav });
function fins(S) {
  const back = unit([0.5, 0.86, -0.18]); const up = across([0, 0.1, 1], back);   // turned a little to its left, or it is a needle from the front
  finOf(S, 'dorsal', { poly: DORSAL, T: 0.85, place: placeAt([-0.4, 1.6, 31.0], [back, up, cross(back, up)]), tris: 520, paint: navy(0.4), skin: (p) => { const k = ss(30.4, 33.4, p[2]); return [['head', 1 - k], ['dorsal', k]]; } });
  const d = unit([0.86, 0.5, 0.12]); const z = across([0, 0, 1], d);   // the tail fin's blades up and down, seen from the front
  finOf(S, 'caudal', { poly: CAUDAL, T: 0.95, place: placeAt(add(TAIL[3], mul(d, -0.6)), [d, z, cross(d, z)]), tris: 560, paint: navy(0.4), skin: (p) => { const k = ss(-0.4, 2.2, dot(sub(p, TAIL[3]), d)); return [['tail3', 1 - k], ['fan', k]]; } });
  for (const s of SIDES) { const o = sideOf(s); const x = unit([o * 0.6, 0.78, 0.16]); const y = across([0, 0.3, 1], x); finOf(S, `ear ${s}`, { poly: EAR, T: 0.7, place: placeAt(J.ear[s], [x, y, cross(x, y)]), tris: 260, paint: navy(0.44), skin: (p) => { const k = ss(0.2, 2.2, dot(sub(p, J.ear[s]), x)); return [['head', 1 - k], [`ear${s}`, k]]; } }); }
}
function arm(S, s) {
  const o = sideOf(s); const x = unit(sub(J.wrist[s], J.shoulder[s])); const nrm = across([o * 0.35, -0.75, 0.55], x);   // the back of the flipper looks forward and up
  const y = o > 0 ? cross(nrm, x) : cross(x, nrm); const bones = skinBy([['chest', ell([6.6, 5.6, 3.6], [0, 1, 11.6])], [`arm${s}`, cone(J.shoulder[s], J.elbow[s], 2.4, 2.2)], [`fore${s}`, cone(J.elbow[s], add(J.wrist[s], mul(x, 3)), 2.2, 1.6)]], 2.2);
  const place = placeAt(add(J.shoulder[s], mul(x, -0.6)), [x, y, cross(x, y)]); const front = Math.sign(dot(place.n([0, 0, 1]), nrm));
  finOf(S, `arm ${s}`, { poly: ARM, T: (u) => mix(1.9, 0.75, ss(0, 7, u)), rim: 0.16, soft: 0.6, camber: (u) => 0.02 * u * u * -front, place, h: 0.15, colour: 2.6, tris: 900, skin: bones, paint: (p, n, { cav, e }) => {
    const face0 = n[2] * front; const edge = p[1] < 0.3 - 0.14 * p[0] + 0.4 * Math.sin(p[0] * 1.3) && p[0] > 1.6 && p[0] < 9.6; if (edge || (face0 < -0.1 && p[0] > 1)) return { m: 'sky', s: (face0 < 0 ? 0.42 : 0.6) - 0.4 * cav + 0.1 * ss(-1, -0.1, e) }; return { m: 'navy', s: 0.5 + 0.14 * ss(-0.9, -0.1, e) - 0.4 * cav }; } });
}
function foot(S, s) {
  const o = sideOf(s); const a = J.ankle[s]; const t = o * 24 * DEG; const Q = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
  const f = field([-3.8, -6.2, -0.3], [3.8, 3.8, 5.4], 0.18); f.add(cone([0, -0.1, 3.9], [0, 0.1, 1.8], 1.7, 2.5)); f.add(ell([2.7, 3.7, 1.8], [0, -1.3, 1.5]), 1.0); f.add(cone([0, -2.6, 1.5], [0, -4.3, 1.0], 1.7, 0.9), 0.9); f.sub(rbox([8, 9, 3], [0, 0, -3], 0.05), 0.25);
  S.surface(`foot ${s}`, f, { tris: 460, place: Q, crease: 0.9, ao: 0.4, whole: true, skin: (p) => { const k = ss(4.0, 2.2, p[2]); return [[`shin${s}`, 1 - k], [`foot${s}`, k]]; }, paint: (p, n, { cav }) => ({ m: 'sky', s: 0.58 + 0.24 * n[2] - 0.5 * cav }) });
}

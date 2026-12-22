// Acier: the four-armed iron sword golem. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a riveted barrel of lilac-grey iron on short gold legs with brown boots and white toes; a tall black
// hat of a helm that flares at the top; a hollow black face behind a gold prow with a silver cutting edge, a grey cheek
// guard with a white glint; a black mask painted over the breast (two slanted slots, a dark cloud with pale spots) round a
// little gold collar and a ribbed iron beard; a gold waist over a dark flange and an iron drum; and four swords: a black
// leaf blade with a silver edge and white cloth strips (upper right), a hooked silver falchion with a black slot, a red
// grip and an iron chain (upper left), a black greatsword marbled with silver on a cross hilt (lower right) and a silver
// longsword held point down (lower left; a little shorter than drawn, so it clears the ground the feet stand on).
// The back shows the black helm, a riveted seam down the spine and the gold waist.
//
// Its Majin form (sculpt/acier_majin.mjs) is the same golem gone to volcanic stone: both stand on the pivots J, A and SWORD.
import { across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { A, J as MAJIN, SWORD } from './acier_majin.mjs';
import { pastBend, snap } from './lib/kit.mjs';

const RAMPS = {
  iron: [[0, '#18131a'], [0.22, '#463e46'], [0.45, '#766b74'], [0.66, '#a0929a'], [0.84, '#c4b6bc'], [1, '#f2e6e8']],
  black: [[0, '#050506'], [0.3, '#161518'], [0.55, '#2b2a2d'], [0.8, '#4c4a50'], [1, '#8a8892']],
  gold: [[0, '#4a2406'], [0.26, '#985610'], [0.52, '#e2901a'], [0.76, '#ffb432'], [1, '#ffde8a']],
  boot: [[0, '#1c1006'], [0.4, '#4c3416'], [0.75, '#7a5a2c'], [1, '#b08c50']],
  white: [[0, '#6e666e'], [0.45, '#c8bfc0'], [0.8, '#f6efe8'], [1, '#fffaf2']],
  red: [[0, '#3c0408'], [0.4, '#a01018'], [0.75, '#e4242a'], [1, '#ff7a64']],
};
export { A, SWORD };
/** The form's pivots, and the ones only the iron one has. */
export const J = { ...MAJIN, eyes: [0, -2.4, 22.5] };

const mir = (p) => [-p[0], p[1], p[2]];
const SIDES = [['L', 1], ['R', -1]];
const one = (j) => () => [[j, 1]];
const RIGHT = placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]);

/** Each fist's own frame: x along the grip to the blade, y on from the forearm, z out of the back of the hand; `g` the middle of the grip. */
const K_ = 0.98;
const HAND = {};
for (const w of ['U', 'D']) for (const s of ['L', 'R']) {
  const { dir } = SWORD[w + s]; const a = A[w]; const fore = unit(sub(a.wrist[s], a.elbow[s]));
  const y = across(fore, dir); let z = cross(dir, y); if (z[1] > 0) z = mul(z, -1);
  HAND[w + s] = { X: dir, y, z, at: a.wrist[s], g: add(a.wrist[s], add(mul(y, 2.5 * K_), mul(z, -0.45 * K_))) };
}

// ---- iron ----------------------------------------------------------------------------------------------------------------

/** Beaten iron: lit from above, dark in the creases, bright on the edges, a little uneven. */
const iron = (p, n, { cav, ridge }, tone = 0) => ({ m: 'iron', s: 0.63 + tone - 0.75 * cav + 0.55 * (ridge - 0.2) + 0.17 * n[2] + 0.025 * Math.sin(p[0] * 2.1 + p[2] * 1.3) * Math.sin(p[1] * 1.9 - p[2] * 2.7) });
/** A rivet: a small dome sitting on the skin of `f`, in its own dark ring. */
function rivet(S, name, f, p, skin, { r = 0.27, m = 'iron', place = null } = {}) {
  const q = snap(f, p); const g = f.grad(...q, 0.4); const P = (v) => (place ? place.p(v) : v); const N = (v) => (place ? place.n(v) : v);
  S.sweep(`rivet ${name}`, { pts: [P(add(q, mul(g, -0.06))), P(add(q, mul(g, 0.1))), P(add(q, mul(g, 0.2)))], seg: 2, sides: 6, up: N(across([0.3, 0.2, 1], g)), width: (t) => r * (1.12 - t * t) + 0.01, ao: 0.1, caps: false, paint: ({ t, n }) => ({ m, s: t < 0.2 ? 0.12 : 0.72 + 0.2 * n[2] }), skin });
}
/**
 * A second colour with a clean edge: the part of the field's skin where g(x, y, z) < 0, lifted a hair, as its own surface.
 * Painted into the same mesh the border runs along the grid and comes out as saw teeth.
 */
function inlay(S, name, f, g, { lift = 0.05, ...o }) {
  const q = field(f.lo, f.hi, f.h); const [nx, ny, nz] = f.n; let i = 0;
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) { const d = f.v[i] - lift; q.v[i] = d > 1 ? d : Math.max(d, g(f.lo[0] + x * f.h, f.lo[1] + y * f.h, f.lo[2] + z * f.h)); }
  S.surface(name, q, { crease: 0.4, ao: 0.35, error: 0.02, ...o });
}
/** A dark line laid in the groove where two segments of a limb meet: `prims` the pair, `at` about where, `dir` the limb's way there. */
function seam(S, name, f, [a, b], at, dir, r, skin, { place = null, m = 'black', w = 0.1, n = 14 } = {}) {
  const x = across([0.1, -1, 0.05], dir); const y = cross(dir, x);
  const pts = Array.from({ length: n + 2 }, (_, i) => {
    const g = (i / n) * 2 * Math.PI; const o = add(mul(x, Math.cos(g) * r), mul(y, Math.sin(g) * r)); let best = null; let e = 1e9;
    for (let k = -10; k <= 10; k++) { const p = snap(f, add(add(at, o), mul(dir, k * 0.12)), 0.02); const d = Math.abs(a.d(...p) - b.d(...p)); if (d < e) { e = d; best = p; } }
    return place ? place.p(best) : best;
  });
  const c = place ? place.p(at) : at;
  S.sweep(`seam ${name}`, { pts, seg: n + 2, sides: 4, caps: false, up: (t) => sub(spline(pts, t), c), width: () => w, thick: 0.07, ao: 0, paint: () => ({ m, s: 0.12 }), skin });
}
const bar = (S, name, pts, r, skin, paint, seg = 6, sides = 8, o = {}) => S.sweep(name, { pts, seg, sides, up: [0, -1, 0.1], width: typeof r === 'function' ? r : () => r, ao: 0.35, paint, skin, ...o });

export function build() {
  const S = sculpture(RAMPS);
  torso(S); waist(S); helm(S); legs(S); arms(S); swords(S);
  return S.finish({ aoGain: 0.75, lift: 0.14, cull: 0.004 });
}

// ---- the barrel ------------------------------------------------------------------------------------------------------------

const lin = (t, x) => { for (let i = 1; i < t.length; i++) if (x <= t[i][0]) return mix(t[i - 1][1], t[i][1], (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0])); return t[t.length - 1][1]; };
const seg2 = (x, z, a, b) => { const ex = b[0] - a[0]; const ez = b[1] - a[1]; const t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))); return [Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t), t]; };
const TOP = [[0.4, 17.2], [1.0, 17.7], [2.0, 18.4], [3.0, 18.95], [4.0, 18.6], [6, 17.6]];
const LOW = [[0, 17.0], [0.55, 16.2], [1.1, 15.1], [1.5, 14.9], [2.1, 15.7], [2.7, 15.4], [3.4, 16.5], [4.2, 16.1], [6, 16.8]];
/** The mask on the breast, seen from the front: how far inside its black the point is (negative outside). */
function mask(x, z) {
  const ax = Math.abs(x);
  const cloud = Math.min(lin(TOP, ax) - z, z - lin(LOW, ax) - 0.12 * Math.sin(ax * 7), ax - 0.62 + 2 * ss(17.0, 16.4, z));
  const spots = Math.min(Math.hypot((ax - 2.15) / 1.25, z - 17.35) - 0.52, Math.hypot(ax - 3.5, z - 17.25) - 0.3);
  const [d, t] = seg2(ax, z, [1.15, 18.5], [2.9, 19.85]);
  return Math.max(Math.min(cloud, spots), 0.36 * Math.sin(Math.PI * (0.18 + 0.72 * t)) - d);
}

const torsoW = (p) => { const k = ss(13.8, 16.2, p[2]); return [['body', 1 - k], ['chest', k]]; };
function torso(S) {
  const f = field([-7.2, -5.4, 12.8], [7.2, 5.2, 22.6], 0.15);
  f.add(ell([5.05, 3.95, 4.1], [0, 0.2, 17.8])); f.add(both(ell([2.7, 1.7, 2.3], [2.2, -2.45, 18.3])), 1.4); f.add(both(ell([2.7, 1.5, 2.6], [2.2, 2.7, 18.6])), 1.2);
  f.add(cone([0, 0.2, 18.6], [0, 0.2, 18.9], 2.6, 1.7), 0.8); f.add(both(cone([3.0, 0.2, 20.0], [4.2, 0.3, 20.4], 1.3, 1.6)), 0.8);
  S.surface('torso', f, { tris: 2100, crease: 1.0, ao: 0.4, error: 0.03, skin: torsoW, paint: (p, n, q) => (p[2] > 20.2 && Math.hypot(p[0], p[1] + 0.4) < 2.3 ? { m: 'black', s: 0 } : iron(p, n, q, 0.05 - 0.06 * ss(16.5, 14.2, p[2]))) });
  inlay(S, 'mask', f, (x, y, z) => Math.max(y + 0.2, -0.75 * mask(x, z)), { tris: 2300, colour: 0.4, skin: torsoW, paint: (p, n, { ridge }) => ({ m: 'black', s: 0.22 + 0.4 * (ridge - 0.2) + 0.12 * n[2] }) });
  const line = (name, pts, w = 0.09) => { const q = pts.map((p) => snap(f, p, 0.02)); S.sweep(name, { pts: q, seg: pts.length * 2, sides: 4, caps: false, up: (u) => f.grad(...spline(q, u), 0.5), width: (u) => w * (0.5 + 0.5 * Math.sin(Math.PI * u)), thick: 0.07, ao: 0, paint: () => ({ m: 'black', s: 0.12 }), skin: torsoW }); };
  line('spine line', [21.4, 20.2, 19, 17.6, 16.2, 14.8, 13.9].map((z, i) => [0.1 * Math.sin(i * 2), 5, z]), 0.12); line('belly line', [16.6, 15.8, 15, 14.3, 13.7].map((z, i) => [0.08 * Math.sin(i * 2.4), -5, z]));
  for (const m of [1, -1]) { line(`flank ${m}`, [[4.6, -1.4, 20], [5.1, -0.3, 18], [4.8, 0.2, 16], [3.6, 0.2, 14.2]].map(([x, y, z]) => [x * m * 1.2, y, z])); }
  const w = (p) => torsoW(p);
  for (const z of [20.6, 18.9, 17.0, 15.0]) for (const x of [0.75, -0.75]) rivet(S, `spine ${x}${z}`, f, [x, 4.4, z], w);
  for (const m of [1, -1]) for (const [x, y, z] of [[3.9, -2.4, 15.2], [2.2, -3.4, 14.2], [2.6, 3.4, 15.0], [4.6, 2.2, 16.6]]) rivet(S, `side ${m}${x}${z}`, f, [x * m, y, z], w);
  // the little gold collar and the ribbed iron beard between its points
  for (const m of [1, -1]) {
    const pts = [[0.7, -3.6, 20.4], [1.05, -3.9, 19.6], [1.0, -4.2, 18.7], [0.85, -4.4, 17.7]].map(([x, y, z]) => snap(f, [x * m, y, z], 0.08));
    S.sweep(`collar ${m}`, { pts, seg: 7, sides: 6, up: [0, -1, 0.15], round: 0.6, width: (t) => 0.34 * (1 - 0.85 * t ** 2.2), thick: 0.22, ao: 0.2, paint: ({ top, t }) => ({ m: 'gold', s: 0.62 + 0.24 * top - 0.12 * t }), skin: one('chest') });
  }
  for (const x of [-0.46, 0, 0.46]) { const pts = [20.3, 19.2, 18.0, x ? 17.5 : 16.9].map((z) => snap(f, [x, -4.4, z], 0.12)); S.sweep(`beard ${x}`, { pts, seg: 5, sides: 6, up: [0, -1, 0], width: (t) => 0.27 * (1 - 0.35 * t), thick: 0.3, ao: 0.3, paint: ({ top, side: q }) => ({ m: 'iron', s: 0.5 + 0.26 * top - 0.12 * Math.abs(q) }), skin: one('chest') }); }
}

/** A turned part round the z axis at (0, y0): `prof` its radius by height. */
const turned = (prof, z0, z1, R, { y0 = 0, sx = 1, lean = () => 0 } = {}) => ({ lo: [-R, y0 - R - 1.5, z0 - 0.3], hi: [R, y0 + R + 1.5, z1 + 0.3], d: (x, y, z) => Math.max((Math.hypot(x / sx, y - y0 - lean(z)) - prof(z)) * 0.85, z0 - z, z - z1) });

function waist(S) {
  const b = one('body');
  const g = field([-3.6, -3.6, 12.2], [3.6, 4, 15.4], 0.2); g.add(turned((z) => 2.5 - 0.22 * Math.abs(z - 13.6), 12.4, 15.2, 3.2, { y0: 0.2 }));
  S.surface('waist', g, { tris: 420, ao: 0.4, colour: 1.6, paint: (p, n, { cav }) => (p[2] > 14.2 ? { m: 'iron', s: 0.42 + 0.2 * n[2] } : { m: 'gold', s: 0.66 - 0.6 * cav - 0.2 * ss(13.1, 12.8, p[2]) + 0.1 * Math.sin(p[0] * 5) * Math.sin(p[2] * 4) }), skin: b });
  // the dark flange the pelvis hangs under
  const c = field([-4.6, -4.6, 11.8], [4.6, 5, 13.6], 0.16); c.add(turned((z) => 3.75 - 0.5 * ss(0.05, 0.5, Math.abs(z - 12.75)), 12.2, 13.25, 4.2, { y0: 0.2 })); c.sub(turned((z) => (z > 13.0 ? 2.95 : 0), 12.95, 14, 3.2, { y0: 0.2 }), 0.08);
  S.surface('flange', c, { tris: 460, ao: 0.4, crease: 0.4, paint: (p, n, { ridge }) => ({ m: 'black', s: 0.5 + 0.5 * (ridge - 0.2) + 0.2 * n[2] }), skin: b });
  const f = field([-4, -4, 9], [4, 4.4, 13], 0.16); f.add(turned((z) => 3.0 - 0.08 * (12.4 - z), 9.9, 12.5, 3.6, { y0: 0.2 })); f.and(ell([3.6, 3.6, 3.4], [0, 0.2, 12.4]), 0.3);
  const rib = (p) => { const a = (Math.atan2(p[0], -(p[1] - 0.2)) / (Math.PI / 4.5)); return Math.abs(a - Math.round(a)) * 2; };   // nine upright plates
  f.warp(f.lo, f.hi, (x, y, z, d) => (Math.abs(d) > 0.6 || z < 10.3 ? 0 : -0.16 * ss(0.16, 0.02, 1 - rib([x, y, z]))));
  S.surface('pelvis', f, { tris: 900, crease: 0.5, ao: 0.4, colour: 1.6, paint: (p, n, q) => (1 - rib(p) < 0.1 && Math.abs(n[2]) < 0.5 ? { m: 'iron', s: 0.16 } : iron(p, n, q, -0.02)), skin: b });
}

// ---- the helm --------------------------------------------------------------------------------------------------------------

/** Distance to a polygon in the plane, negative inside. */
function poly(P, x, y) {
  let d = 1e9; let s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0]; const ey = P[j][1] - P[i][1]; const wx = x - P[i][0]; const wy = y - P[i][1]; const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t)); const a = y >= P[i][1]; const b = y < P[j][1]; const c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * d;
}

function helm(S) {
  const h = one('head');
  // the hat: a leaning black stovepipe, a band, a mouth flaring wide
  const prof = (z) => lin([[19, 2.35], [20.4, 2.25], [22, 2.12], [24.1, 1.95], [24.35, 2.12], [24.6, 1.9], [25.6, 2.1], [26.6, 2.75], [27.1, 3.15], [28, 3.2]], z);
  const f = field([-4.2, -5, 19.6], [4.2, 5.2, 28.2], 0.16);
  f.add(turned(prof, 20.0, 27.25, 3.5, { y0: 0.1, lean: (z) => 0.03 * Math.max(0, z - 22) ** 1.8 })); f.sub(ell([2.6, 2.6, 0.6], [0, 0.8, 27.4]), 0.15);
  f.sub(ell([1.75, 2.6, 2.05], [0, -2.0, 22.5]), 0.15);          // the hollow of the face
  S.surface('hat', f, { tris: 1900, crease: 0.6, ao: 0.4, colour: 1.5, whole: true, skin: h, paint: (p, n, { cav, ridge }) => (Math.hypot(p[0] / 1.8, (p[1] + 2) / 2.65, (p[2] - 22.5) / 2.1) < 1.03 ? { m: 'black', s: 0 } : p[2] > 26 && n[2] > 0.5 ? { m: 'black', s: 0.16 } : { m: 'black', s: 0.5 - 0.7 * cav + 0.55 * (ridge - 0.2) + 0.2 * n[2] + 0.05 * Math.sin(Math.atan2(p[0], p[1]) * 9) }) });
  // the cheek guard: an iron bowl round the jaw, drawn up to the temples
  const c = field([-3.4, -4.4, 18.8], [3.4, 2.6, 24], 0.14);
  c.add(ell([2.5, 2.75, 2.4], [0, -0.45, 21.4])); c.and({ d: (x, y, z) => (z - 21.15 - 0.42 * (y + 3) - 0.12 * Math.abs(x)) * 0.9 }, 0.12); c.sub(ell([2.05, 2.35, 2.6], [0, -0.6, 22.6]), 0.1);
  S.surface('cheek guard', c, { tris: 900, crease: 0.5, ao: 0.35, whole: true, skin: h, paint: (p, n, q) => (Math.hypot(p[0] / 2.1, (p[1] + 0.6) / 2.4, (p[2] - 22.6) / 2.65) < 1.03 ? { m: 'black', s: 0.1 } : iron(p, n, q, 0.04)) });
  // the prow: a gold blade down the middle of the face, its crescent edge silver
  const P = [[1.5, 25.0], [2.45, 25.0], [2.75, 23.9], [3.35, 23.25], [4.1, 23.2], [4.95, 23.75], [5.55, 24.3], [5.5, 23.2], [5.1, 22.1], [4.4, 21.1], [3.5, 20.35], [2.3, 19.9], [1.9, 20.6], [2.3, 22.2]];
  const g = field([-1.6, -6.2, 19.2], [1.6, -1.2, 25.6], 0.11);
  g.add({ lo: [-1.2, -5.9, 19.6], hi: [1.2, -1.6, 25.2], d: (x, y, z) => { const d = poly(P, -y, z); const T = mix(0.85, 0.24, ss(2.2, 4.9, -y)); return Math.max(Math.abs(x) - T, (d + Math.abs(x) * 0.75) * 0.8); } });
  const edge = (p) => { const [a] = seg2(-p[1], p[2], [5.55, 24.3], [5.3, 22.6]); const [b] = seg2(-p[1], p[2], [5.3, 22.6], [4.4, 21.1]); const [e] = seg2(-p[1], p[2], [4.4, 21.1], [2.9, 20.1]); return Math.min(a, b, e); };
  S.surface('prow', g, { tris: 900, crease: 0.4, ao: 0.2, colour: 2.4, error: 0.02, whole: true, skin: h, paint: (p, n, { ridge }) => ({ m: 'gold', s: 0.62 + 0.4 * (ridge - 0.2) + 0.12 * n[2] - 0.12 * ss(21.6, 20.6, p[2]) }) });
  inlay(S, 'prow edge', g, (x, y, z) => edge([x, y, z]) - 0.6, { lift: 0.06, tris: 420, ao: 0.1, whole: true, skin: h, paint: (p, n, { ridge }) => ({ m: 'white', s: 0.7 + 0.3 * ridge + 0.1 * n[2] }) });
  // the gold brow, from the prow over each hollow and down behind it
  for (const [s, m] of SIDES) {
    S.sweep(`brow ${s}`, { pts: [[0.0, -2.1, 24.75], [0.95, -1.9, 24.6], [1.65, -1.45, 23.8], [1.95, -1.05, 22.7], [2.05, -0.95, 21.7]].map(([x, y, z]) => [x * m, y, z]), seg: 12, sides: 7, up: (t) => unit([m * mix(0.1, 1, t), -1, 0.5 * (1 - t)]), round: 0.7, width: (t) => 0.6 * (1 - 0.6 * t ** 1.6), thick: 0.36, ao: 0.2, whole: true, paint: ({ top }) => ({ m: 'gold', s: 0.6 + 0.26 * top }), skin: h });
    // the white glint along the cheek
    S.sweep(`glint ${s}`, { pts: [[0.85, -3.3, 20.9], [1.5, -2.95, 21.25], [2.05, -2.35, 21.7]].map(([x, y, z]) => [x * m, y, z]), seg: 5, sides: 5, up: [m * 0.6, -1, 0.3], round: 0.5, width: (t) => 0.24 * Math.sin(Math.PI * (0.1 + 0.85 * t)) + 0.03, thick: 0.16, ao: 0, whole: true, paint: () => ({ m: 'white', s: 0.95 }), skin: h });
    // two sparks deep in the hollow: shrunk away at rest, lit by the battle clips
    S.sweep(`spark ${s}`, { pts: [[0.95, -1.75, 22.2], [1.25, -1.6, 22.45], [1.6, -1.2, 22.85]].map(([x, y, z]) => [x * m, y, z]), seg: 4, sides: 5, up: [0, -1, 0], round: 0.6, width: (t) => 0.2 * Math.sin(Math.PI * (0.1 + 0.85 * t)) + 0.03, thick: 0.12, ao: 0, occludes: false, paint: () => ({ m: 'white', s: 0.9, glow: 0.45 }), skin: one('eyes') });
  }
}

// ---- limbs -----------------------------------------------------------------------------------------------------------------

function legs(S) {
  const h = J.hip.L; const k = J.knee.L; const a = J.ankle.L;
  const P = [cone(h, lerp3(h, k, 0.35), 1.35, 1.42), cone(lerp3(h, k, 0.52), add(k, [0.05, 0, 0.1]), 1.52, 1.66), cone(add(k, [0.1, 0.25, -1.0]), add(a, [0, -0.1, 0.4]), 1.7, 1.9)];
  const f = field([0, -5, 3.8], [8.6, 4.4, 14], 0.17); for (const q of P) f.add(q, 0.03); f.add(cone(add(a, [0, -0.1, 0]), add(a, [0, -0.2, -2]), 1.95, 2.25), 0.3);
  f.sub(rbox([9, 9, 3], [4, 0, 1.35], 0.1), 0.15);
  const hem = (p) => p[2] - 6.35 - 0.35 * Math.sin(Math.atan2(p[0] - a[0], p[1] - a[1]) * 2 + 0.6);
  const w = (s) => (p) => { const q = s === 'R' ? mir(p) : p; const b = pastBend(q, k, sub(k, h), sub(a, k), 0.8); const t = ss(6.4, 5.4, q[2]); return [[`leg${s}`, 1 - b], [`shin${s}`, b * (1 - t)], [`foot${s}`, b * t]]; };
  for (const [s, m] of SIDES) {
    const place = m > 0 ? null : RIGHT;
    S.surface(`leg ${s}`, f, {
      tris: 620, crease: 0.7, ao: 0.4, place, skin: w(s), paint: (p, n, { cav, ridge }) => ({ m: 'gold', s: 0.66 - 0.7 * cav + 0.4 * (ridge - 0.2) + 0.16 * n[2] }),
    });
    inlay(S, `boot ${s}`, f, (x, y, z) => hem([x, y, z]) * 0.9, { lift: 0.1, tris: 460, place, skin: w(s), paint: (p, n, { cav, ridge }) => ({ m: 'boot', s: 0.52 - 0.6 * cav + 0.16 * n[2] + 0.4 * (ridge - 0.2) - 0.18 * ss(5.4, 4.4, p[2]) }) });
    seam(S, `thigh ${s}`, f, [P[0], P[1]], lerp3(h, k, 0.55), unit(sub(k, h)), 1.5, w(s), { place }); seam(S, `knee ${s}`, f, [P[1], P[2]], add(k, [0.1, 0.1, -0.4]), unit([0.1, 0.25, -1]), 1.7, w(s), { place });
    // two broad white toes, a small one outside
    const t = field([2.2, -5.8, 3.8], [8, -0.6, 7], 0.12); for (const [x, y, r] of [[4.2, -2.5, 0.98], [5.75, -2.35, 0.92]]) t.add(cone([x, y + 0.5, 5.1], [x + 0.12, y - 2.1, 4.5], r, 0.3), 0.05); t.sub(rbox([9, 9, 3], [5, 0, 1.35], 0.05), 0.08);
    S.surface(`toes ${s}`, t, { tris: 340, place, ao: 0.25, crease: 0.5, skin: one(`foot${s}`), paint: (p, n, { cav }) => ({ m: 'white', s: 0.86 - 0.8 * cav + 0.1 * n[2] }) });
  }
}

function arms(S) {
  // a fist in its own frame: x to the thumb side (up the grip), y along the forearm, z out of the back of the hand
  const fist = field([-3.4, -2.4, -3.2], [3.4, 5.6, 2.8], 0.16);
  fist.add(rbox([1.65, 1.5, 1.05], [0, 1.7, 0], 0.6)); fist.add(cone([0, -0.2, 0], [0, 0.6, 0], 1.3, 1.4), 0.4);
  for (let i = 0; i < 4; i++) { const x = 1.32 - i * 0.88; const y = 3.1; const q = [[x, y - 0.8, 0.7], [x, y, 0.75], [x, y + 0.9, -0.3], [x, y - 0.1, -1.5], [x, y - 1.2, -1.35]]; for (let j = 0; j < 4; j++) fist.add(cone(q[j], q[j + 1], 0.55, 0.52), 0.08); }
  fist.add([cone([1.8, 1.0, -0.4], [1.95, 2.6, -1.35], 0.72, 0.64), cone([1.95, 2.6, -1.35], [0.9, 3.3, -2.0], 0.62, 0.5)], 0.15);
  for (const [w, t] of [['U', ''], ['D', '2']]) for (const [s, m] of SIDES) {
    const a = A[w].shoulder[s]; const e = A[w].elbow[s]; const r = A[w].wrist[s]; const H = HAND[w + s];
    const lo = [0, 1, 2].map((k) => Math.min(a[k], e[k], r[k]) - 3); const hi = [0, 1, 2].map((k) => Math.max(a[k], e[k], r[k]) + 3);
    const f = field(lo, hi, 0.17); const R = w === 'U' ? [2.3, 1.72, 1.85, 1.62] : [1.95, 1.62, 1.78, 1.55];
    // four beaten barrels: the shoulder, two up the arm, the elbow running into the forearm
    const P = [ell([R[0], R[0], R[0]], a), cone(lerp3(a, e, 0.42), lerp3(a, e, 0.66), R[1] * 1.02, R[1] * 1.06), cone(e, lerp3(e, r, 0.42), R[2], R[1]), cone(lerp3(e, r, 0.66), lerp3(e, r, 1.02), R[1] * 0.95, R[3] * 0.96)];
    for (const q of P) f.add(q, 0.03);
    const aw = (p) => { const b = pastBend(p, e, sub(e, a), sub(r, e), 0.9); return [[`arm${t}${s}`, 1 - b], [`fore${t}${s}`, b]]; };
    S.surface(`arm ${w}${s}`, f, { tris: 800, crease: 0.7, ao: 0.42, skin: aw, paint: (p, n, q) => iron(p, n, q, 0.04) });
    // rivets along the plate edges, on the sides you see: ahead, above, behind
    const ring = (u0, dir, c, rad) => { const x = across([0, -1, 0], dir); const y = cross(dir, x); return u0.map((g) => add(c, add(mul(x, rad * Math.cos(g)), mul(y, rad * Math.sin(g))))); };
    const up = unit(sub(e, a)); const fo = unit(sub(r, e)); let i = 0;
    [[lerp3(a, e, 0.36), up, R[1]], [lerp3(a, e, 0.88), up, R[1]], [lerp3(e, r, 0.55), fo, R[1]]].forEach(([c, d, rad], j) => seam(S, `${w}${s}${j}`, f, [P[j], P[j + 1]], c, d, rad, aw));
    for (const p of [...ring([-0.6, 0.6, 2.4, 3.7], up, add(a, mul(up, 0.95)), R[0] * 0.9), ...ring([-1.0, 0.2, 2.8, 4.2], up, lerp3(a, e, 0.62), R[1]), ...ring([-0.4, 0.9, 2.6, 3.9], fo, lerp3(e, r, 0.34), R[2])]) rivet(S, `${w}${s}.${i++}`, f, p, aw, { r: 0.24 });
    const hand = one(`hand${t}${s}`);
    S.surface(`fist ${w}${s}`, fist, { place: placeAt(H.at, [H.X, H.y, H.z], K_), tris: 640, crease: 0.5, ao: 0.4, error: 0.03, skin: hand, paint: (p, n, q) => iron(p, n, q, 0.03) });
    // the lower arm's root shows under the upper one: a dark socket
    if (w === 'D') bar(S, `socket ${s}`, [add(a, [-1.4 * m, 0, 0.3]), add(a, [-0.2 * m, 0, 0.1])], (q) => 1.75 - 0.2 * q, one('chest'), () => ({ m: 'black', s: 0.3 }), 2, 10);
  }
}

// ---- the swords --------------------------------------------------------------------------------------------------------------

/** A blade in its sword's frame: x across it, y out of its flat, z up from the grip. `P` its outline, `T` half its thickness; `inlays` are [g(x, z) < 0 inside, paint, tris]. */
function blade(S, name, P, T, place, skin, col, tris, inlays = [], bev = 0.95) {
  const xs = P.map((p) => p[0]); const zs = P.map((p) => p[1]);
  const lo = [Math.min(...xs) - 0.5, -T - 0.5, Math.min(...zs) - 0.5]; const hi = [Math.max(...xs) + 0.5, T + 0.5, Math.max(...zs) + 0.5];
  const f = field(lo, hi, 0.14); const n = 1 / Math.hypot(1, bev);
  f.add({ lo, hi, d: (x, y, z) => { const d = poly(P, x, z); return Math.max(Math.abs(y) - T, (d + Math.abs(y) * bev) * n); } });
  const paint = (c) => (p, nn, { ridge }) => c(p[0], p[2], poly(P, p[0], p[2]), ridge);
  S.surface(name, f, { place, tris, crease: 0.4, error: 0.02, ao: 0.2, whole: true, skin, paint: paint(col) });
  inlays.forEach(([g, c, k], i) => inlay(S, `${name} inlay ${i}`, f, (x, y, z) => g(x, z), { place, tris: k, ao: 0.2, lift: 0.045, skin, paint: paint(c) }));
}

function swords(S) {
  const frame = (k) => { const z = SWORD[k].dir; const y = mul(across(SWORD[k].face, z), -1); return placeAt(HAND[k].g, [cross(y, z), y, z]); };   // y points away from the viewer
  const cord = (S2, name, P, a, b, r, m, skin, { dark = 0.2, turns = 9 } = {}) => bar(S2, name, [a, b].map((z) => P.p([0, 0, z])), (t) => r * (1 + 0.1 * Math.sin(t * turns * 6.28)), skin, ({ t, a: g }) => ({ m, s: mix(dark, 0.78, ss(-0.4, 0.5, Math.sin(t * turns * 6.28 + g))) + 0.1 * Math.sin(g + 1) }), 18, 7);
  const ball = (name, P, z, r, skin, m = 'iron') => bar(S, name, [P.p([0, 0, z - r]), P.p([0, 0, z]), P.p([0, 0, z + r])], (t) => r * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) + 0.03, skin, ({ n }) => ({ m, s: 0.6 + 0.3 * n[2] - 0.15 * n[1] }), 6, 8);

  { // upper right: a black leaf blade, its inner edge silver; a white corded grip and two strips of cloth
    const P = frame('UR'); const h = one('handR'); cord(S, 'grip A', P, -4.0, 2.2, 0.42, 'white', h, { dark: 0.12 }); ball('pommel A', P, -4.2, 0.5, h, 'white');
    blade(S, 'blade A', [[-0.75, 1.9], [0.75, 1.9], [1.35, 4.6], [1.75, 7.4], [1.6, 9.8], [0.9, 12.0], [0.0, 13.8], [-0.9, 11.6], [-1.6, 9.0], [-1.7, 6.8], [-1.3, 4.4]], 0.42, P, h,
      (x, z, d, q) => ({ m: 'black', s: 0.42 + 0.5 * (q - 0.2) + 0.12 * ss(0.4, -1.2, x) }), 420, [[(x, z) => Math.max(0.75 - 0.05 * z + 0.35 * ss(8, 13, z) * -1 - x, 2.6 - z), (x, z, d) => ({ m: 'white', s: 0.62 + 0.36 * ss(-0.5, -0.15, d) }), 420]]);
    [[-0.5, 0], [0.35, 1]].forEach(([o, i]) => S.sweep(`cloth ${i}`, { pts: [J.cloth, add(J.cloth, [o * 1.4, -0.2, -1.2]), add(J.cloth, [o * 2.4 - 0.3, 0.1, -3.4 - i * 0.4]), add(J.cloth, [o * 2.2, -0.3, -5.6 - i * 1.6])], seg: 10, sides: 5, up: [0, -1, 0], round: 0.4, width: (t) => 0.62 * (0.75 + 0.45 * Math.sin(t * 5 + i)) * (1 - 0.8 * ss(0.85, 1, t)), thick: 0.14, ao: 0.3, paint: ({ t, side }) => ({ m: 'white', s: 0.76 + 0.2 * Math.sin(t * 10 + side * 3) }), skin: (p, { t }) => { const k = ss(0.05, 0.3, t); const b = ss(0.4, 0.75, t); return [['handR', 1 - k], ['cloth1', k * (1 - b)], ['cloth2', k * b]]; } }));
  }
  { // upper left: a hooked silver falchion with a black slot; a red wound grip; an iron chain from its back to the pommel
    const P = frame('UL'); const h = one('handL'); cord(S, 'grip B', P, -4.6, 2.4, 0.46, 'red', h, { dark: 0.02 }); ball('pommel B', P, -4.9, 0.6, h);
    const slot = (x, z) => { const [d, t] = seg2(x, z, [0.35, 2.4], [-0.45, 9.6]); return 0.52 * (1 - 0.75 * t ** 4) - d; };
    blade(S, 'blade B', [[1.5, 2.3], [1.45, 9.2], [1.65, 9.7], [1.2, 11.0], [0.55, 12.4], [0.25, 14.8], [-1.0, 13.9], [-1.9, 12.0], [-2.1, 9.6], [-1.7, 7.0], [-1.55, 4.2], [-1.9, 3.0], [-1.7, 1.7], [-0.9, 1.9], [-0.7, 2.6]], 0.46, P, h,
      (x, z, d, q) => ({ m: 'iron', s: 0.74 + 0.22 * ss(-0.5, -0.15, d) + 0.35 * (q - 0.2) + 0.06 * ss(0.5, -1, x) }), 700, [[(x, z) => -slot(x, z), () => ({ m: 'black', s: 0.28 }), 200]]);
    const run = [[1.45, 0, 9.5], [2.9, 0, 7.4], [3.9, 0, 4.0], [3.9, 0, 0.4], [2.9, 0, -2.4], [0.6, 0, -4.6]].map((p) => P.p(p)); const N = 20;
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N; const c = spline(run, u); const d = unit(sub(spline(run, Math.min(1, u + 0.02)), spline(run, Math.max(0, u - 0.02)))); const f = across(i % 2 ? [0.7, -0.7, 0] : [0, -1, 0], d); const x = cross(d, f);
      const pts = Array.from({ length: 8 }, (_, q) => { const g = (q / 7) * 2 * Math.PI; return add(c, add(mul(d, 0.62 * Math.cos(g)), mul(x, 0.38 * Math.sin(g)))); });
      S.sweep(`link ${i}`, { pts, seg: 7, sides: 4, up: f, width: () => 0.15, ao: 0.2, caps: false, paint: ({ a: g }) => ({ m: 'iron', s: 0.4 + 0.4 * Math.sin(g) }), skin: () => { const k = Math.sin(Math.PI * u); return [['handL', 1 - k], ['beads', k]]; } });
    }
  }
  { // lower right: a broad black greatsword marbled with silver, on a long black cross hilt
    const P = frame('DR'); const h = one('hand2R'); const dark = ({ n }) => ({ m: 'black', s: 0.56 + 0.3 * n[2] - 0.12 * n[1] }); bar(S, 'grip C', [-4.6, 0, 3].map((z) => P.p([0, 0, z])), 0.46, h, dark, 5); ball('pommel C', P, -4.9, 0.72, h, 'black');
    bar(S, 'crossbar', [-3.9, -1.5, 0, 1.5, 3.9].map((x) => P.p([x, 0, 2.5 + 0.03 * x * x])), (t) => 0.42 + 0.14 * Math.cos((t - 0.5) * 5), h, dark, 8, 7);
    for (const x of [-3.9, 3.9]) { const c = P.p([x, 0, 2.95]); const d = P.n([1, 0, 0]); bar(S, `crossbar knob ${x}`, [add(c, mul(d, -0.6)), c, add(c, mul(d, 0.6))], (t) => 0.62 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) + 0.03, h, dark, 4, 7); }
    bar(S, 'tongue C', [2.8, 4.4, 6.2].map((z) => P.p([0, -0.45, z])), (t) => 0.4 * (1 - t) + 0.04, h, dark, 3, 6);
    const flow = (x, z) => Math.sin(z * 0.95 + 2.2 * Math.sin(x * 1.5 + z * 0.3)) + 0.8 * Math.sin(x * 2.9 - z * 0.55 + 1.3) + 0.45 * Math.sin(z * 2.3 + x * 1.7);
    blade(S, 'blade C', [[-2.05, 3.0], [2.05, 3.0], [2.2, 10], [2.3, 15.4], [1.4, 17.2], [-0.4, 18.4], [-2.2, 16.6], [-2.25, 10]], 0.55, P, h, (x, z, d, q) => ({ m: 'black', s: 0.34 + 0.6 * (q - 0.2) }), 420, [[(x, z) => (0.18 - flow(x, z)) * 0.4, (x, z) => ({ m: 'iron', s: 0.62 + 0.36 * ss(0.5, 1.3, flow(x, z)) }), 1500]]);
  }
  { // lower left: a silver longsword, point down: a dull fuller between two bright lines, a square block of a guard, a brown grip
    const P = frame('DL'); const h = one('hand2L'); cord(S, 'grip D', P, -4.2, 2, 0.44, 'boot', h, { turns: 5 }); ball('pommel D', P, -4.6, 0.72, h, 'white');
    const b = field([-3, -1.6, 1.0], [3, 1.6, 4.2], 0.17); b.add(rbox([2.15, 0.9, 0.75], [0, 0, 2.5], 0.2)); S.surface('guard', b, { place: P, tris: 160, ao: 0.3, whole: true, paint: (p, n, { ridge }) => ({ m: 'white', s: 0.52 + 0.6 * (ridge - 0.15) - 0.1 * n[1] }), skin: h });
    blade(S, 'blade D', [[-1.6, 2.9], [1.6, 2.9], [1.55, 11.0], [0, 13.2], [-1.55, 11.0]], 0.5, P, h, (x, z, d) => ({ m: 'white', s: 0.55 + 0.4 * ss(-0.75, -0.15, d) }), 420, [[(x, z) => Math.max(Math.abs(x) - 0.55, (Math.abs(x) + z - 11.4) * 0.7), () => ({ m: 'iron', s: 0.52 }), 160]]);
  }
}

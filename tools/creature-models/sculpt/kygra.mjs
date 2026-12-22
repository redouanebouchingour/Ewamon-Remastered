// Kygra: a little knight of a bird-dragon under a helm far too big for it. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a huge rounded blue helm of a head, a gold trident laid over its face (a spearhead up the brow, a barbed
// prong over each eye, all three meeting in a gold beak), one bright eye glaring out under each prong, small points at the
// back of the jaw, and five plumes standing up off the crown, their tips forked and lighter (the middle one short); a slight
// body with a grey belly and white tufts, no hands but two broad blades of wings: near-black blue with an edge of light
// and a crystal spur by the wrist; thin legs with two big white claws on each foot. From behind: the smooth helm, the
// plumes falling back over it and ragged feathers down the nape.
// Its evolution is sculpt/kykaiser.mjs: the same mask, blades and blue, grown into armour.
import { DEG, across, add, both, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, lockOf, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  blue: [[0, '#0e1436'], [0.2, '#26356e'], [0.42, '#2f59a4'], [0.62, '#3f74cc'], [0.82, '#5c9af0'], [1, '#a4d4ff']],
  navy: [[0, '#050a1c'], [0.35, '#101d40'], [0.65, '#153a74'], [1, '#2f64ac']],
  light: [[0, '#2c5aa4'], [0.35, '#5c98ec'], [0.7, '#9ccefd'], [1, '#e6f7ff']],
  gold: [[0, '#6e3a10'], [0.28, '#ba7420'], [0.55, '#f4a82c'], [0.8, '#ffc852'], [1, '#ffeaa4']],
  belly: [[0, '#4e4448'], [0.4, '#978c86'], [0.7, '#c6bcae'], [1, '#efe8da']],
  white: [[0, '#8688a0'], [0.5, '#dcdce2'], [1, '#ffffff']],
  ink: [[0, '#04060f'], [1, '#1a2444']],
  mouth: [[0, '#4a1424'], [0.5, '#9a3448'], [1, '#e07a80']],
};
const pair = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const only = (j) => () => [[j, 1]];

// ---- the skeleton's numbers ------------------------------------------------------------------------------------------------

export const J = {
  body: [0, 0.6, 12.6], chest: [0, 0.4, 15.6], head: [0, 0, 19.2],
  hip: pair([2.4, 0.6, 12.4]), knee: pair([4.5, -1.5, 8.0]), ankle: pair([4.6, 0.9, 3.0]),
  shoulder: pair([3.3, 0.5, 17.0]), elbow: pair([5.6, 1.2, 15.6]), wrist: pair([7.3, 0.2, 15.0]),
};
/** The helm: tipped back a little, or the game's camera sees only its crown. */
export const HEAD = { at: [0, -1.0, 25.0], pitch: -9, k: 1.1 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const place = placeAt(HEAD.at, HB, HEAD.k); const placeR = placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k);
const EYE = [3.05, -5.25, -1.75];
/** The eye's own axes: x across it (its outer corner up and back), y into the head, z over the lids. */
const eyeB = () => { const y = unit([-0.72, 0.68, 0.06]); const x = across([0.68, 0.72, 0.34], y); return [x, y, cross(x, y)]; };
J.jaw = place.p([0, -0.6, -3.4]); J.eye = { L: place.p(EYE), R: place.p([-EYE[0], EYE[1], EYE[2]]) };
export const EYE_AXES = Object.fromEntries(SIDES.map((s) => { const [, y, z] = eyeB().map((v) => place.n([sideOf(s) * v[0], v[1], v[2]])); return [s, [cross(y, z), y, z]]; }));
/** Where the blades point, and which way their flat side looks. */
export const BLADE = { dir: { L: unit([0.84, -0.42, -0.35]), R: unit([-0.84, -0.42, -0.35]) }, flat: { L: [-0.2, -0.75, 0.62], R: [0.2, -0.75, 0.62] } };
/** The plumes: [root, two points on, tip] in the helm's frame; each has two joints. */
export const PLUMES = {
  L1: [[1.9, 1.4, 5.0], [2.7, 1.5, 8.2], [2.6, 2.6, 11.4], [3.5, 3.4, 14.4]], L2: [[4.1, 2.4, 3.9], [6.0, 2.9, 6.6], [6.8, 4.0, 9.8], [8.5, 4.9, 12.4]],
  R1: [[-1.9, 1.4, 5.0], [-2.7, 1.5, 8.2], [-2.6, 2.6, 11.4], [-3.5, 3.4, 14.4]], R2: [[-4.1, 2.4, 3.9], [-6.0, 2.9, 6.6], [-6.8, 4.0, 9.8], [-8.5, 4.9, 12.4]],
  C: [[0, 0.4, 5.3], [0, 0.9, 7.2], [0, 1.9, 9.0], [0, 3.0, 10.4]],
};
J.plume = Object.fromEntries(Object.entries(PLUMES).map(([n, p]) => [n, [place.p(p[0]), place.p(spline(p, 0.5))]]));

const BONES = [
  ['body', ell([3.0, 2.8, 2.6], [0, 0.6, 13.0])], ['chest', ell([3.3, 2.8, 2.6], [0, 0.4, 17.0])], ['head', ell([2.4, 2.2, 1.6], [0, 0, 20.6])],
  ...SIDES.flatMap((s) => [[`arm${s}`, cone(J.shoulder[s], J.elbow[s], 1.3, 1.1)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.1, 1.1)], [`leg${s}`, cone(J.hip[s], J.knee[s], 1.7, 1.2)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 1.0, 0.9)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -0.8]), add(J.ankle[s], [0, -2, -2]), 0.9, 0.9)]]),
];
const bodyW = skinBy(BONES, 1.3);

/** A second colour with a clean edge: the field's skin where g < 0, lifted a hair, as its own surface. */
function inlay(S, name, f, g, { lift = 0.05, ...o }) {
  const q = field(f.lo, f.hi, f.h); const [nx, ny, nz] = f.n; let i = 0;
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) { const d = f.v[i] - lift; q.v[i] = d > 1 ? d : Math.max(d, g(f.lo[0] + x * f.h, f.lo[1] + y * f.h, f.lo[2] + z * f.h)); }
  S.surface(name, q, { crease: 0.4, ao: 0.35, error: 0.02, ...o });
}
/** Smooth hide: light from above, dark in the creases. */
const hide = (tone = 0, m = 'blue') => (p, n, { cav, ridge }) => ({ m, s: 0.6 + tone - 0.75 * cav + 0.35 * (ridge - 0.25) + 0.2 * n[2] - 0.06 * ss(0.2, 1, n[1]) });

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(77);
  body(S, R); feet(S); wings(S); head(S); mask(S); plumes(S, R);
  return S.finish({ aoGain: 0.65, lift: 0.12, cull: 0.004 });
}

function body(S, R) {
  const f = field([-9, -4.6, 2.2], [9, 5.2, 23], 0.18);
  f.add(ell([3.1, 2.7, 3.0], [0, 0.4, 16.6])); f.add(ell([2.7, 2.6, 2.5], [0, 0.7, 13.0]), 1.6); f.add(cone([0, 0.3, 18], [0, 0, 21], 2.2, 2.3), 1.2);
  f.add(cone([0, 2.0, 12.6], [0, 4.4, 10.8], 1.6, 0.4), 1.0);                                   // a stub of a tail
  for (const s of SIDES) {
    f.add(cone(J.shoulder[s], J.elbow[s], 1.35, 1.0), 0.8); f.add(cone(J.elbow[s], J.wrist[s], 1.05, 1.15), 0.3);
    const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; f.add(cone(h, k, 1.95, 1.15), 0.9); f.add(ell([1.75, 1.9, 2.1], add(h, [sideOf(s) * 0.6, -0.4, -1.2])), 0.7); f.add(cone(k, a, 1.1, 0.85), 0.25); f.add(ell([0.95, 1.1, 1.4], add(k, [0, 0.9, -1.3])), 0.5);
  }
  S.surface('body', f, { tris: 3000, crease: 0.9, ao: 0.4, skin: bodyW, paint: (p, n, q) => hide(-0.08 + 0.08 * ss(9, 12, p[2]) - 0.1 * ss(14, 20, p[2]))(p, n, q) });
  const belly = (x, y, z) => Math.max((Math.abs(x) - 1.95 * Math.sqrt(Math.max(0, 1 - ((z - 15.4) / 4.2) ** 2)) - 0.1) * 0.8, y + 0.4);
  f.warp([-3, -4, 11], [3, 0, 20], (x, y, z) => { const q = ((z - 0.5 * Math.abs(x)) / 1.6 + 20) % 1; return belly(x, y, z) < 0.3 ? 0.16 * (1 - q) : 0; });
  inlay(S, 'belly', f, belly, { lift: 0.06, tris: 800, crease: 0.5, skin: bodyW, paint: (p, n, { cav }) => { const z = ((p[2] - 0.5 * Math.abs(p[0])) / 1.6 + 20) % 1; return { m: 'belly', s: 0.82 - 0.6 * cav - 0.4 * ss(0.84, 1, z) }; } });
  // white down over the hips, ragged feathers down the nape and the back
  for (const [x, z, a, L] of [[-1.5, 13.0, -0.5, 2.6], [0.2, 12.4, 0.15, 2.9], [1.6, 13.1, 0.6, 2.5], [-0.7, 12.0, -0.2, 2.3], [1.0, 12.0, 0.3, 2.2]]) { const r = snap(f, [x, -4, z], -0.1); lockOf(S, `down ${x}`, { pts: [r, add(r, [a * 0.5, -0.7, -L * 0.45]), add(r, [a, -0.5, -L])], out: [0, -1, 0.3], W: 0.75, m: 'white', base: 0.45, tipS: 1, flank: 0.25, seg: 4, skin: only('body') }, R, 2); }
  [[20.4, 5, 3.6], [18.6, 6, 3.4], [16.4, 5, 3.0], [14.2, 3, 2.6]].forEach(([z, n, L], i) => { for (let k = 0; k < n; k++) { const x = ((k + 0.5) / n - 0.5) * (5.6 - 0.5 * i); const r = snap(f, [x, 3.6, z], -0.15); const g = f.grad(...r, 0.6); lockOf(S, `nape ${i}.${k}`, { pts: [r, add(r, add(mul(g, 0.8), [x * 0.1, 0.2, -L * 0.45])), add(r, add(mul(g, 1.05), [x * 0.22, 0.6, -L]))], out: g, W: 1.0, m: 'blue', base: 0.26, tipS: 0.74, flank: 0.2, seg: 4, skin: only(z > 17.5 ? 'chest' : 'body') }, R, 2); } });
}

function feet(S) {
  const foot = field([-3, -4.4, -0.4], [3, 2.8, 4], 0.14);
  foot.add(cone([0, 0, 3.6], [0, 0.1, 1.5], 0.9, 1.05)); foot.add(ell([1.35, 1.5, 0.95], [0, -0.4, 1.1]), 0.5); foot.add(both(cone([0.5, -0.7, 1.2], [1.5, -2.2, 0.95], 0.95, 0.8)), 0.2); foot.add(cone([0, 0.7, 1.1], [0, 1.9, 0.8], 0.7, 0.45), 0.3); foot.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.12);
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 14 * DEG; const pl = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); const skin = (p) => { const f = ss(3.8, 2.6, p[2]); return [[`shin${s}`, 1 - f], [`foot${s}`, f]]; };
    S.surface(`foot ${s}`, foot, { tris: 420, place: pl, crease: 0.6, ao: 0.45, skin, paint: hide(-0.04) });
    // two great white claws, spread like a crescent
    for (const k of [1, -1]) S.sweep(`claw ${s}${k}`, { pts: [[1.2 * k, -1.7, 1.25], [1.95 * k, -2.9, 1.6], [2.3 * k, -4.2, 1.25], [2.05 * k, -5.3, 0.15]].map((p) => pl.p(p)), seg: 7, sides: 7, up: pl.n([0, 0, 1]), caps: false, ao: 0.2, width: (u) => 0.92 * (1 - u ** 1.8) + 0.03, paint: ({ t: u, top }) => ({ m: 'white', s: 0.62 + 0.2 * u + 0.25 * Math.max(0, top) }), skin: only(`foot${s}`) });
  }
}

/** Distance to a polygon in the plane, negative inside. */
function poly(P, x, y) {
  let d = 1e9; let s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0]; const ey = P[j][1] - P[i][1]; const wx = x - P[i][0]; const wy = y - P[i][1]; const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t)); const a = y >= P[i][1]; const b = y < P[j][1]; const c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * d;
}
// the blade in its own plane: x across it (+ the leading edge), y down its length from the wrist
const OUT = [[-1.0, -2.4], [0.9, -2.6], [1.9, -1.4], [2.7, 0.8], [3.1, 3.4], [3.0, 6.4], [2.4, 9.4], [1.3, 12.2], [-0.4, 14.6], [-1.5, 12.0], [-2.3, 9.0], [-2.7, 5.6], [-2.5, 2.2], [-1.9, -0.6]];
function wings(S) {
  const f = field([-4.2, -1.3, -3.4], [5.2, 1.3, 15.4], 0.15); const n = 1 / Math.hypot(1, 0.42);
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const d = poly(OUT, x, z); return Math.max((Math.max(d, -1.6) + Math.abs(y) * 2.0 - 0.0) * 0.44, d * n, Math.abs(y) - 0.72); } });
  const lead = (x, y, z) => { const d = poly(OUT, x, z); const w = x > 0.2 * (z - 9) * -0.2 ? mix(0.85, 1.25, ss(3, 12, z)) : 0.42; return Math.max(-d - w, -0.4 - z) * 0.9; };
  for (const s of SIDES) {
    const d = BLADE.dir[s]; const y = mul(across(BLADE.flat[s], d), -1); const lead2 = cross(y, d); const up = lead2[2] > 0 ? lead2 : mul(lead2, -1); const pl = placeAt(add(J.wrist[s], mul(d, 0.8)), [up, y, d], 1.14);
    const skin = only(`hand${s}`);
    S.surface(`blade ${s}`, f, { tris: 520, place: pl, crease: 0.6, ao: 0.25, whole: true, skin, paint: (p, q, { ridge }) => ({ m: 'navy', s: 0.36 + 0.3 * ss(3, -3, p[0]) + 0.2 * (ridge - 0.2) + 0.1 * ss(2, 12, p[2]) }) });
    inlay(S, `edge ${s}`, f, lead, { place: pl, lift: 0.06, tris: 760, ao: 0.15, whole: true, skin, paint: (p, q, { ridge }) => ({ m: 'light', s: (p[0] > -0.3 ? 0.5 : 0.22) + 0.3 * ss(0, 11, p[2]) + 0.25 * (ridge - 0.2) + (q[1] < 0 ? 0.06 : -0.06) }) });
    // the crystal spur standing off the leading edge by the wrist: four flat sides
    S.sweep(`spur ${s}`, { pts: [[2.0, 0, 1.9], [3.6, 0, 1.7], [5.6, 0, -0.6]].map((p) => pl.p(p)), seg: 4, sides: 4, up: pl.n([0, -1, 0]), caps: false, ao: 0.15, round: 1, width: (t) => 1.75 * (1 - t) + 0.03, thick: (t) => 0.85 * (1 - t) + 0.03, paint: ({ side: q, top, t }) => ({ m: 'light', s: 0.6 + 0.24 * q + 0.14 * top + 0.12 * t }), skin });
  }
}

function headField() {
  const f = field([-8.6, -10.4, -6.2], [8.6, 7.6, 7.2], 0.17);
  f.add(ell([6.1, 6.0, 4.9], [0, 0.6, 0.9])); f.add(cone([0, -3.2, -0.6], [0, -7.6, -2.5], 3.7, 1.15), 2.2); f.add(both(ell([2.5, 3.2, 2.4], [2.9, -1.6, -2.2])), 1.4);
  f.add(both(cone([4.4, 2.2, -1.6], [7.1, 5.0, -2.6], 1.7, 0.12)), 1.0);                       // the points at the back of the jaw
  // the helm's edge: from over the eye back to the point behind the jaw the dome stands out over the cheek
  f.warp([-8.6, -7.6, -6], [8.6, 7.6, 7.2], (x, y, z) => { const e = z - helmLine(y); return 0.26 * ss(-0.12, 0.12, e) - 0.12 * ss(0, -1.2, e) * ss(-7, -5, y); });
  return f;
}
const helmLine = (y) => 0.35 + 0.1 * (y + 2) - 0.045 * Math.max(0, y + 1) ** 2;
const lip = (x, y) => -3.05 + 0.1 * (y + 6) + 0.05 * x * x;
function head(S) {
  const f = headField(); const T = eyeB(); const inEye = (p) => { const d = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; return Math.hypot(dot(T[0], d) / 1.75, dot(T[1], d) / 1.5, dot(T[2], d) / 1.35); };
  f.sub(both(ell([1.6, 0.9, 1.22], EYE, T)), 0.15);
  f.sub({ d: (x, y, z) => Math.max(z - lip(x, y), y + 2.0, Math.abs(x) - 2.25, -z - 6) * 0.95, lo: [-7, -10, -6.2], hi: [7, 0, -1] }, 0.1);
  S.surface('head', f, { place, whole: true, skin: only('head'), tris: 4200, error: 0.02, crease: 1.0, ao: 0.4, colour: 1.4, paint: (p, n, q) => {
    if (inEye(p) < 0.95) return { m: 'blue', s: 0.4 - 0.12 * q.cav };                                  // a shut lid, for when the eye itself is put away
    if (n[2] < -0.6 && p[1] < -2.2 && p[2] < -2.2 && Math.abs(p[0]) < 2.1) return { m: 'mouth', s: 0.62, ao: 0.2 };
    // the face between the prongs is lighter; below the helm's line it is darker
    const face = ss(4.6, 3.2, Math.abs(p[0]) - 0.2 * p[2]) * ss(-1.0, -3.0, p[1]); const low = ss(0.05, -0.1, p[2] - helmLine(p[1]));
    return hide(0.06 + 0.16 * face - 0.18 * low)(p, n, q);
  } });
  const j = field([-3.8, -8.6, -6.6], [3.8, 1.8, -1.6], 0.14); j.add(cone([0, -1.6, -3.5], [0, -6.6, -3.2], 1.75, 0.5)); j.add(both(cone([1.6, -1.8, -3.2], [0.4, -6.2, -3.0], 1.2, 0.5)), 0.5);
  j.sub({ d: (x, y, z) => (lip(x, y) - 0.04 - z) * 0.95, lo: j.lo, hi: j.hi }, 0.08);
  S.surface('jaw', j, { place, whole: true, skin: only('jaw'), tris: 420, crease: 0.6, ao: 0.4, paint: (p, n, q) => (n[2] > 0.5 ? { m: 'mouth', s: 0.4 + 0.5 * ss(1.0, 0.3, Math.abs(p[0])) } : hide(-0.14)(p, n, q)) });
  for (const s of SIDES) {
    S.sweep(`lash ${s}`, { pts: [[-1.25, 0.1], [-0.7, -0.32], [0, -0.5], [0.7, -0.3], [1.3, 0.2]].map(([u, v]) => { const q = add(EYE, add(add(mul(T[0], u), mul(T[2], v)), mul(T[1], 0.62 - 0.36 * (u / 1.4) ** 2))); return (s === 'L' ? place : placeR).p(q); }), seg: 8, sides: 5, up: (s === 'L' ? place : placeR).n(mul(T[1], -1)), caps: false, whole: true, ao: 0, width: (t) => 0.2 * Math.sin(Math.PI * (0.08 + 0.84 * t)) + 0.03, paint: () => ({ m: 'ink', s: 0.1 }), skin: only('head') });
    const e = field([0.8, -7.4, -3.6], [5.2, -3.2, 0.2], 0.09); e.add(ell([1.42, 0.6, 1.08], EYE, T));
    S.surface(`eye ${s}`, e, { place: s === 'L' ? place : placeR, skin: only(`eye${s}`), tris: 420, ao: 0, colour: 3, error: 0.02, occludes: false, paint: (p) => {
      const d = sub(p, EYE); const u = dot(T[0], d) + 0.28; const v = dot(T[2], d) + 0.02;
      if (Math.hypot((u + 0.22) / 0.2, (v - 0.12) / 0.22) < 1) return { m: 'white', s: 1, glow: 0.3 };
      if (v > 0.5 - 0.3 * (dot(T[0], d) + 0.5)) return { m: 'blue', s: v > 0.68 - 0.3 * (dot(T[0], d) + 0.5) ? 0.6 : 0.06 };   // the lid comes down over it: a glare
      const i = Math.hypot(u / 0.72, (v + 0.12) / 0.86); if (i < 1) return i < 0.6 ? { m: 'ink', s: 0 } : { m: 'gold', s: 0.42 + 0.3 * ss(0.3, -0.7, v), glow: 0.15 };
      return { m: 'white', s: 0.95 - 0.45 * ss(0.3, 0.9, v) };
    } });
  }
}

/** The gold trident: bars laid on the helm, each with a spearhead or a barb, and the beak they meet in. */
function mask(S) {
  const f = headField(); const skin = only('head');
  const bar = (name, P, w, thick, seg = 16) => { const q = P.map((p) => snap(f, p, 0.12)); const pts = q.map((p) => place.p(p)); S.sweep(name, { pts, seg, sides: 8, up: (t) => place.n(f.grad(...spline(q, t), 0.8)), round: 0.55, caps: false, ao: 0.2, width: w, thick, paint: ({ top, side: x, t }) => ({ m: 'gold', s: 0.5 + 0.24 * top - 0.06 * Math.abs(x) + 0.12 * t }), skin }); return q; };
  bar('spear', [[0, -8.6, -2.2], [0, -7.4, -0.4], [0, -6.2, 1.6], [0, -5.4, 3.2]], (t) => mix(0.66, 0.44, t), 0.42, 14);
  // the point of the spear stands clear of the brow
  S.sweep('spear tip', { pts: [snap(f, [0, -5.8, 2.4], 0.1), snap(f, [0, -4.9, 4.2], 0.2), [0, -4.4, 5.6], [0, -3.6, 7.6]].map((p) => place.p(p)), seg: 12, sides: 8, up: place.n([0, -1, 0.7]), round: 0.45, caps: false, ao: 0.1, width: (t) => (t < 0.4 ? mix(0.42, 1.4, ss(0, 0.4, t)) : 1.4 * (1 - ((t - 0.4) / 0.6) ** 1.25)) + 0.03, thick: (t) => 0.52 * (1 - 0.8 * t) + 0.03, paint: ({ top, t }) => ({ m: 'gold', s: 0.6 + 0.2 * top + 0.12 * t }), skin });
  for (const s of SIDES) {
    const k = sideOf(s); const m = (P) => P.map(([x, y, z]) => [x * k, y, z]);
    bar(`prong ${s}`, m([[0.3, -8.4, -2.4], [1.7, -7.3, -1.3], [3.3, -5.9, -0.1], [4.5, -4.4, 1.4], [4.9, -3.6, 2.8]]), (t) => mix(0.8, 0.52, t), 0.48, 16);
    S.sweep(`prong tip ${s}`, { pts: [...m([[4.65, -4.1, 1.9], [4.95, -3.4, 3.2]]).map((p) => snap(f, p, 0.18)), ...m([[5.35, -2.9, 4.8], [5.5, -2.1, 6.6]])].map((p) => place.p(p)), seg: 10, sides: 7, up: place.n([k * 0.7, -1, 0.3]), round: 0.45, caps: false, ao: 0.1, width: (t) => (t < 0.35 ? mix(0.5, 0.92, ss(0, 0.35, t)) : 0.92 * (1 - ((t - 0.35) / 0.65) ** 1.3)) + 0.03, thick: (t) => 0.46 * (1 - 0.8 * t) + 0.03, paint: ({ top, t }) => ({ m: 'gold', s: 0.58 + 0.2 * top + 0.12 * t }), skin });
    const b = snap(f, m([[4.4, -4.4, 2.6]])[0], 0.15); S.sweep(`barb ${s}`, { pts: [b, add(b, [-0.9 * k, -0.3, 0.6]), add(b, [-1.35 * k, -0.1, 1.7])].map((p) => place.p(p)), seg: 4, sides: 5, up: place.n([k * 0.5, -1, 0]), round: 0.5, caps: false, ao: 0.1, width: (t) => 0.5 * (1 - t ** 1.3) + 0.03, thick: 0.26, paint: ({ top }) => ({ m: 'gold', s: 0.6 + 0.2 * top }), skin });
  }
  const g = field([-2.4, -11, -5], [2.4, -5.4, 0.4], 0.11); g.add(cone([0, -7.3, -1.7], [0, -8.9, -2.8], 1.35, 0.6)); g.add(cone([0, -8.9, -2.8], [0, -9.5, -3.7], 0.6, 0.12), 0.25); g.add(both(cone([0.5, -8.0, -2.3], [1.75, -6.7, -1.9], 0.7, 0.4)), 0.3); g.sub({ d: (x, y, z) => z - lip(x, y) - 0.02 + 0.7 * ss(-8.6, -9.4, y), lo: g.lo, hi: g.hi }, 0.06);
  S.surface('beak', g, { place, skin, tris: 460, whole: true, crease: 0.5, ao: 0.25, paint: (p, n, { cav, ridge }) => (Math.hypot((Math.abs(p[0]) - 0.55) / 0.22, (p[1] + 8.35) / 0.32, (p[2] + 1.95) / 0.3) < 1 ? { m: 'gold', s: 0.05 } : { m: 'gold', s: 0.62 - 0.7 * cav + 0.4 * (ridge - 0.25) + 0.16 * n[2] }) });
}

function plumes(S, R) {
  for (const [n, P] of Object.entries(PLUMES)) {
    const k = n[0] === 'R' ? -1 : 1; const small = n === 'C'; const W = small ? 1.05 : 1.32; const pts = P.map((p) => place.p(p));
    const skin = (p, { t }) => { const a = ss(0.0, 0.22, t); const b = ss(0.35, 0.75, t); return [['head', 1 - a], [`plume${n}1`, a * (1 - b)], [`plume${n}2`, a * b]]; };
    const out = place.n([k * (small ? 0 : 0.12), -1, 0.32]); const shade = (t, x, top) => ({ m: 'blue', s: 0.32 + 0.62 * ss(0.1, 0.95, t) + 0.1 * x * k - (top < -0.2 ? 0.1 : 0) + 0.06 * Math.sin(t * 24 + x * 2) });
    if (small) { S.sweep(`plume ${n}`, { pts, seg: 9, sides: 8, up: out, round: 0.8, caps: false, ao: 0.4, width: (t) => W * (1 - t ** 2.2) + 0.03, thick: (t) => 0.75 * (1 - t ** 2) + 0.03, paint: ({ t, side: x, top }) => shade(t * 0.75, x, top), skin }); continue; }
    // a strap that swells towards its end and splits into two points
    S.sweep(`plume ${n}`, { pts, seg: 13, sides: 8, up: out, round: 0.75, caps: true, ao: 0.4, width: (t) => W * mix(0.72, 1.05, ss(0, 0.6, t)) * (1 - 0.3 * ss(0.85, 1, t)), thick: (t) => 0.72 * (1 - 0.35 * t), paint: ({ t, side: x, top }) => shade(t * 0.86, x, top), skin });
    const at = (t) => spline(pts, t); const tan = unit(sub(at(1), at(0.94))); const b = across(cross(tan, out), tan);
    for (const q of [1, -1]) S.sweep(`fork ${n}${q}`, { pts: [add(at(0.84), mul(b, q * 0.55)), add(at(1), mul(b, q * 0.78)), add(add(at(1), mul(tan, 1.9 + (q * k > 0 ? 0.5 : 0) + 0.3 * R())), mul(b, q * 1.25))], seg: 5, sides: 6, up: out, round: 0.75, caps: false, ao: 0.2, width: (t) => 0.74 * (1 - t ** 1.7) + 0.03, thick: (t) => 0.5 * (1 - t ** 1.6) + 0.03, paint: ({ t, side: x, top }) => shade(0.8 + 0.25 * t, x, top), skin: only(`plume${n}2`) });
  }
}

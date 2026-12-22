// Pyrecap (Fire, Cindercap half grown): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a squat, bow-legged fire salamander, red now, with black hands and feet and long white claws; a cap of two tiers, red with
// pale orange spots, tan gills under each; a broad blunt frog's face, amber eyes under the brim, a crooked grin with a fang; a furnace of a
// belly, yellow-white in the middle, its edge licking upwards in orange; black crusts over both shoulders with a yellow vent in each, dark
// smoke billowing out of them; a red tail round to its left with a flame on it.
// The stance is the game's: facing -Y, crouched, claws out before it. The cap tips back, so the camera, which looks down on it, sees the face.
// When an eye shuts, the lens gives way to a lash line on the bare lid (shutL / shutR).
import {
  DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, chainW, mesh, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  skin: [[0, '#2c0508'], [0.2, '#6a0d12'], [0.42, '#a81a18'], [0.62, '#dc2c1c'], [0.8, '#f8542c'], [1, '#ff9254']],
  coal: [[0, '#08070a'], [0.2, '#1c191c'], [0.42, '#383436'], [0.65, '#5c5654'], [0.85, '#8a807a'], [1, '#b6aca4']],
  cap: [[0, '#2c0508'], [0.2, '#6c0c12'], [0.42, '#aa1a16'], [0.62, '#de2c1a'], [0.78, '#fa5a2a'], [0.9, '#ffaa4c'], [1, '#ffdc8c']],
  gill: [[0, '#241008'], [0.4, '#74583a'], [0.75, '#c4a478'], [1, '#ecd6ac']],
  ember: [[0, '#8a0c08'], [0.22, '#e83c08'], [0.45, '#ff8410'], [0.68, '#ffc428'], [0.86, '#ffec84'], [1, '#fffbd4']],
  flame: [[0, '#8a0c08'], [0.25, '#e02c08'], [0.5, '#ff6a0c'], [0.75, '#ffb01e'], [1, '#ffe870']],
  smoke: [[0, '#141214'], [0.3, '#302c2e'], [0.6, '#565254'], [0.85, '#8a8684'], [1, '#aca8a4']],
  claw: [[0, '#8a6a50'], [0.5, '#e8cba4'], [1, '#fff4dc']],
  ink: [[0, '#0a0406'], [0.6, '#241216'], [1, '#5a3a3a']],
  iris: [[0, '#5c0808'], [0.3, '#c84008'], [0.6, '#ff8c10'], [0.85, '#ffc832'], [1, '#ffec94']],
  white: [[0, '#a89a98'], [0.5, '#e6dcd4'], [1, '#ffffff']],
  mouth: [[0, '#3a080c'], [0.5, '#9a262c'], [1, '#f08a84']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const STEP = { L: -0.6, R: 0.8 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.8, 9.6], chest: [0, 0.6, 14.2], head: [0, 0.2, 18.6], jaw: [0, 0.6, 20.0],
  hip: legAt([4.4, 0.8, 9.2], 0), knee: legAt([8.0, -2.6, 7.0], 0.6), ankle: legAt([8.4, 0.6, 2.8], 1),
  shoulder: lr([6.4, 0.4, 17.4]), elbow: lr([11.2, -0.4, 14.8]), wrist: lr([13.0, -4.4, 11.8]),
  cap: [0, 0.6, 26.6], cap2: [0, 1.8, 32.0],
  smoke: { L: [[8.4, 1.6, 21.2], [12.8, 2.6, 26.0]], R: [[-8.4, 1.6, 21.2], [-12.4, 2.6, 25.4]] },
};
export const HC = [0, -2.2, 23.2]; const HR = [7.4, 6.2, 4.9];
const faceAt = (x, z, k = 0) => { const q = Math.max(0.05, 1 - (x / HR[0]) ** 2 - ((z - HC[2]) / HR[2]) ** 2); const y = HC[1] - HR[1] * Math.sqrt(q); const n = unit([x / HR[0] ** 2, (y - HC[1]) / HR[1] ** 2, (z - HC[2]) / HR[2] ** 2]); return { p: add([x, y, z], mul(n, k)), n }; };
const EYE = [3.7, 24.4]; const TILT = 16 * DEG;
/** The eyes' frames: x across, y into the head, z up along the skull, tipped so the outer corner is the higher one. */
export const EYES = Object.fromEntries(SIDES.map((s) => {
  const o = sideOf(s); const f = faceAt(o * EYE[0], EYE[1], -0.12); const y = mul(unit([f.n[0], f.n[1], f.n[2] * 0.4]), -1); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0);
  const c = Math.cos(o * TILT); const q = Math.sin(o * TILT); return [s, { at: f.p, axes: [add(mul(x0, c), mul(z0, q)), y, add(mul(z0, c), mul(x0, -q))] }];
}));
J.eye = { L: EYES.L.at, R: EYES.R.at };
export const TAIL = [[0.4, 2.8, 9.6], [5.0, 7.8, 7.0], [11.0, 9.2, 6.8], [16.2, 7.8, 9.6], [18.4, 6.6, 14.6]];
export const TAIL_JOINTS = 4;
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92));
J.flame = [18.5, 6.5, 15.0];

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([5.8, 5.2, 5.0], [0, 0.6, 9.8])], ['chest', ell([6.0, 4.8, 4.0], [0, 0.4, 16.0])],
  ...SIDES.flatMap((s) => [
    [`arm${s}`, cone(add(J.shoulder[s], [sideOf(s) * 0.6, 0, 0]), J.elbow[s], 2.3, 2.1)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 2.1, 2.1)],
    [`leg${s}`, cone(J.hip[s], J.knee[s], 3.2, 3.0)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.4, 2.0)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -0.6]), add(J.ankle[s], [0, -3, -1.4]), 2.0, 1.8)],
  ]),
];
const bodyW = skinBy(BONES, 1.9);
/** The body's weights for the joints a part may follow, made whole again: a sliver left alone would count as no weight at all. */
const only = (re) => (p) => { const w = bodyW(p).filter(([j]) => re.test(j)); const sum = w.reduce((a, x) => a + x[1], 0); return sum > 1e-6 ? w.map(([j, k]) => [j, k / sum]) : [['body', 1]]; };
const headW = () => [['head', 1]];
/** The hide: red, glossy, a little orange where it bulges. */
const hide = (p, n, cav, s = 0.56) => ({ m: 'skin', s: s - 0.62 * cav + 0.2 * n[2] - 0.08 * ss(0.2, 1, n[1]) + 0.03 * Math.sin(p[0] * 1.7 + p[2] * 1.3 + 2 * Math.sin(p[1])) });
/** Crust: broad facets with cracks where the slabs meet. */
const slabs = (k) => (x, y, z) => k * (0.7 * Math.sin(x * 1.3 + z) * Math.sin(y * 1.2 - z + 1) - 1.2 * ss(0.16, 0.02, Math.abs(Math.sin(x * 0.8 + 1.2 * Math.sin(z * 0.8 + 0.5) + y * 0.5 + 0.9))) - 1.2 * ss(0.15, 0.02, Math.abs(Math.sin(z * 0.9 + Math.sin(x * 0.7 + y * 0.6) + 0.4))));
const crust = (p, n, { cav, ridge }) => ({ m: 'coal', s: 0.5 - 0.7 * cav + 0.5 * (ridge - 0.25) + 0.22 * n[2] });

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); feet(S); hands(S); shoulders(S); head(S); cap(S); tail(S);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.004 });
}

function body(S) {
  const f = field([-15, -8.6, 2.0], [15, 8.6, 22.6], 0.24);
  f.add(ell([6.0, 5.4, 5.6], [0, 0.6, 9.8])); f.add(ell([6.0, 4.8, 4.4], [0, 0.4, 15.8]), 2.4); f.add(cone([0, 0.2, 17.6], [0, -1.0, 21], 4.6, 4.8), 1.6);
  for (const s of SIDES) { f.add(cone(J.hip[s], J.knee[s], 3.4, 3.3), 0.9); f.add(ell([3.2, 3.2, 3.0], add(J.knee[s], [0, 0.4, 0.3])), 0.6); f.add(cone(J.knee[s], add(J.ankle[s], [0, 0, 0.6]), 2.5, 2.0), 0.7); f.add(cone(J.shoulder[s], J.elbow[s], 2.4, 2.2), 1.0); f.add(cone(J.elbow[s], lerp3(J.elbow[s], J.wrist[s], 0.6), 2.2, 2.0), 0.5); }
  f.add(ell([4.6, 1.8, 5.0], [0, -4.2, 11.6]), 0.4);                                      // the furnace
  S.surface('body', f, {
    tris: 3600, crease: 1.1, ao: 0.4, whole: true, colour: 1.6, skin: only(/^(body|chest|arm|fore|leg|shin)/),
    paint: (p, n, { cav }) => {
      const [x, y, z] = p; const a = Math.atan2(x, z - 11.2); const up = ss(0.2, 1, Math.cos(a)); const r = Math.hypot(x / 5.0, (z - 11.2) / 5.4) - up * (0.13 * Math.sin(a * 5 + 0.6) + 0.1 * Math.sin(a * 9 + 2)) - 0.02 * Math.sin(a * 7);   // its upper edge licks like fire
      if (y < -1.8 && r < 1) return { m: 'ember', s: 1.02 - 0.84 * ss(0.28, 1, r), glow: 0.42 * ss(1.0, 0.3, r) + 0.06, ao: 0.1 };
      if (z < 6.0 && Math.abs(x) < 4 && y < 1) return { m: 'coal', s: 0.4 - 0.5 * cav };
      const hot = ss(0.35, -0.3, Math.hypot((Math.abs(x) - 8.0) / 2.4, (y + 5.0) / 2.6, (z - 8.4) / 2.0) - 1) + 0.6 * ss(0.4, -0.3, Math.hypot(x / 4.0, (z - 12) / 4.6) - 1) * ss(2, 4.4, y);
      return hide(p, n, cav, 0.54 + 0.26 * hot);
    },
  });
}

const claws = (S, name, list, place, skin, w) => list.forEach((pts, i) => S.sweep(`${name}${i}`, { pts: pts.map((p) => place.p(p)), seg: 5, sides: 6, up: place.n([0, 0, 1]), caps: false, ao: 0.15, width: (t) => w * (1 - t ** 2.2) + 0.03, paint: ({ t, top }) => ({ m: 'claw', s: 0.5 + 0.36 * t + 0.1 * top }), skin }));

function feet(S) {
  const f = field([-4, -6.6, -0.6], [4, 3.8, 5.4], 0.18);
  f.add(cone([0, 0.2, 3.6], [0, 0, 1.8], 2.2, 2.3)); f.add(ell([2.9, 3.2, 1.9], [0, -1.6, 1.7]), 0.8);
  for (const i of [-1, 0, 1]) f.add(ell([1.15, 1.4, 1.2], [i * 1.75, -4.0 + Math.abs(i) * 0.45, 1.25]), 0.16);
  f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.3); f.warp(f.lo, f.hi, slabs(0.07));
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 22 * DEG; const place = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    S.surface(`foot ${s}`, f, { tris: 620, crease: 0.8, ao: 0.4, place, skin: (p) => { const w = ss(4.4, 2.6, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, q) => (p[2] > 4.2 - 0.5 * Math.sin(p[0] * 3) ? hide(p, n, q.cav, 0.4) : crust(p, n, q)) });
    claws(S, `toe claw ${s}`, [-1, 0, 1].map((i) => { const y = -4.7 + Math.abs(i) * 0.45; return [[i * 1.78, y, 1.45], [i * 1.86, y - 1.2, 1.3], [i * 1.95, y - 2.2, 0.25]]; }), place, () => [[`foot${s}`, 1]], 0.72);
  }
}

const HAND = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit(add(unit(sub(J.wrist[s], J.elbow[s])), [-o * 0.15, -0.1, -0.25])); const z = across([o * 0.5, -0.4, 1], y); return [s, [cross(y, z), y, z]]; }));
function hands(S) {
  const f = field([-3.4, -3.2, -2.8], [3.4, 4.6, 2.8], 0.16);
  f.add(cone([0, -1.8, 0], [0, 0.2, 0], 2.15, 2.2)); f.add(ell([2.4, 2.1, 1.8], [0, 1.0, 0]), 0.6);
  for (const i of [-1, 0, 1]) f.add(ell([0.92, 1.3, 1.02], [i * 1.5, 2.6 - Math.abs(i) * 0.3, 0.05]), 0.14); f.add(ell([0.8, 1.1, 0.9], [2.3, 0.7, -0.7]), 0.3); f.warp(f.lo, f.hi, slabs(0.06));
  for (const s of SIDES) {
    const w = J.wrist[s]; const k = sideOf(s); const [x, y, z] = HAND[s]; const place = placeAt(w, [mul(x, -k), y, z]); // the thumb inside
    S.surface(`hand ${s}`, f, { tris: 620, place, crease: 0.6, ao: 0.35, whole: true, skin: (p) => { const h = ss(-1.4, 0.6, dot(sub(p, w), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, paint: (p, n, q) => { const m = place.n(n); return p[1] < -1.2 - 0.4 * Math.sin(p[0] * 3) ? hide(p, m, q.cav, 0.5) : crust(p, m, q); } });
    claws(S, `claw ${s}`, [-1, 0, 1].map((i) => { const q = 3.5 - Math.abs(i) * 0.3; return [[i * 1.52, q, 0.15], [i * 1.62, q + 1.4, 0.05], [i * 1.6, q + 2.6, -0.8]]; }).concat([[[2.5, 1.3, -0.8], [2.9, 2.3, -1.2], [2.6, 3.1, -1.9]]]), place, () => [[`hand${s}`, 1]], 0.66);
  }
}

/** Black crusts grown over the shoulders, a yellow vent in each and the smoke rolling out of it. */
function shoulders(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const a = J.shoulder[s]; const X = (x0, x1) => (o > 0 ? [x0, x1] : [-x1, -x0]); const [x0, x1] = X(3.4, 13.4);
    const f = field([x0, -5.4, 14.6], [x1, 6.4, 24.4], 0.24); const at = (x, y, z) => add(a, [o * x, y, z]); const vent = at(2.2, -0.8, 4.4); const vn = unit([o * 0.4, -0.55, 0.85]);
    f.add(ell([3.4, 3.7, 2.9], at(0.6, 0, 1.0))); for (const [x, y, z, r] of [[2.6, -1.6, 0.6, 1.9], [2.8, 1.8, 0.8, 2.0], [-0.6, -2.4, 1.4, 1.8], [0.2, 2.6, 1.8, 1.9], [3.4, 0.2, 1.8, 1.7]]) f.add(ell([r, r, r * 0.9], at(x, y, z)), 0.4);
    f.add(cone(at(1.4, 0.2, 2.2), at(2.2, 0.6, 4.6), 2.4, 1.7), 0.7); f.sub(ell([1.1, 0.8, 0.9], add(vent, mul(vn, 0.75))), 0.4); f.sub(rbox([5, 7, 3], at(0, 0, -4.4), 0.2), 0.6); f.sub(ell([7.2, 8, 6.2], [0, -3, 19.4]), 0.5); // room for the jaw to drop f.warp(f.lo, f.hi, slabs(0.12));
    const pad = () => [['chest', 0.45], [`arm${s}`, 0.55]];
    S.surface(`crust ${s}`, f, { tris: 1100, crease: 0.9, ao: 0.4, whole: true, colour: 1.4, skin: pad, paint: (p, n, q) => { const d = sub(p, vent); const u = across([1, 0, 0], vn); const w = cross(vn, u); const r = Math.abs(dot(d, u)) / 2.1 + Math.abs(dot(d, w) + 0.25 * dot(d, u)) / 1.35 + 0.12 * Math.sin(p[0] * 5 + p[2] * 4); return r < 1 && dot(d, vn) > -1.6 ? { m: 'ember', s: 0.98 - 0.5 * ss(0.5, 1, r), glow: 0.4 * ss(1, 0.4, r) } : crust(p, n, q); } });
    // billows: each a step bigger and paler than the last, rolling outwards
    const [p0, p1] = J.smoke[s]; const g = field([o > 0 ? 6 : -21.8, -3.6, 19.6], [o > 0 ? 21.8 : -6, 8.4, 35], 0.3); const q = (x, y, z) => add(p0, [o * x, y, z]); const k = o > 0 ? 1.06 : 0.96;
    for (const [x, y, z, r] of [[0.2, 0.6, 0.8, 1.6], [1.8, 0.8, 2.4, 2.1], [0.8, 1.9, 3.4, 1.5], [3.8, 0.8, 4.0, 2.5], [2.4, 1.0, 5.2, 1.7], [4.0, 2.6, 4.4, 1.6], [6.4, 1.2, 5.8, 3.0], [5.0, 0.2, 7.8, 1.9], [8.6, 0.4, 5.0, 1.5], [8.8, 1.8, 7.4, 2.4], [7.2, 1.2, 9.0, 2.6], [6.6, -0.6, 6.6, 1.7], [9.6, 0.6, 9.2, 1.5], [6.0, 2.0, 10.4, 1.5], [8.4, 1.0, 11.0, 1.3], [9.8, 1.6, 10.8, 0.7]]) g.add(ell([r * k, r * k * 0.95, r * k * 0.9], q(x * k, y, z * k)), 0.7);
    S.surface(`smoke ${s}`, g, { tris: 1150, crease: 1.4, ao: 0.35, occludes: false, whole: true, skin: (p) => { const u = ss(p1[2] - 2.6, p1[2] + 1.6, p[2]); return [[`smoke${s}1`, 1 - u], [`smoke${s}2`, u]]; }, paint: (p, n, { cav }) => ({ m: 'smoke', s: 0.4 + 0.34 * ss(20, 32, p[2]) - 0.55 * cav + 0.32 * n[2] - 0.08 * n[1] }) });
  }
}

/** The line of the lips: a wide grin, a little higher on its left. */
const lipZ = (x) => 20.9 + 0.052 * x * x + 0.05 * x;
function head(S) {
  const f = field([-9, -11.4, 17.4], [9, 5.4, 29.4], 0.18); const cut = (up) => (x, y, z) => (up ? lipZ(x) - z : z - lipZ(x) + 0.14);
  const skull = (g) => { g.add(ell(HR, HC)); g.add(ell([6.9, 5.8, 3.4], [0, -2.4, 21.4]), 1.2); g.add(ell([4.4, 2.6, 2.4], [0, -7.0, 21.8]), 1.4); };
  skull(f); for (const s of SIDES) f.add(cone(add(faceAt(sideOf(s) * 1.7, 25.3).p, [0, 0.3, 0]), add(faceAt(sideOf(s) * 6.2, 26.6).p, [0, 0.4, 0]), 0.85, 0.7), 0.7);
  for (const s of SIDES) f.add(ell([1.5, 0.36, 1.4], EYES[s].at, EYES[s].axes), 0.4);          // the ball of the eye under its lid
  f.sub(both(ell([0.32, 0.5, 0.22], [1.1, -9.35, 23.0])), 0.15); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => z - lipZ(x) }, 0.12);
  f.sub(ell([5.7, 5.4, 1.5], [0, -2.6, 20.8]), 0.1);                                      // the roof of the mouth
  const dark = (p, n) => n[2] < -0.35 && p[2] < lipZ(p[0]) + 1.7 && p[1] > -8.9 + 0.09 * p[0] * p[0];
  S.surface('head', f, {
    tris: 3000, crease: 1.0, ao: 0.35, colour: 1.8, error: 0.03, whole: true, skin: headW,
    paint: (p, n, { cav }) => {
      const [x, y] = p;
      if (dark(p, n)) return { m: 'mouth', s: 0.4 };
      return hide(p, n, cav, 0.6 + 0.12 * ss(0.4, -0.3, Math.hypot(x / 3.4, (p[2] - 23.2) / 2) - 1) * ss(-5, -7, y));
    },
  });
  const j = field([-9, -11.4, 16.4], [9, 4, 24.4], 0.2); skull(j); j.add(ell([5.6, 5.2, 3.0], [0, -2.6, 19.8]), 1); j.sub({ lo: j.lo, hi: j.hi, d: cut(true) }, 0.1); j.sub(ell([5.7, 5.3, 1.35], [0, -2.9, 21.3]), 0.15);
  const jawW = () => [['jaw', 1]];
  S.surface('jaw', j, { tris: 900, crease: 0.9, ao: 0.35, whole: true, skin: jawW, paint: (p, n, { cav }) => (n[2] > 0.2 && Math.hypot(p[0] / 6.4, (p[1] + 2.6) / 6.4) < 0.98 ? { m: 'mouth', s: Math.hypot(p[0] / 3.0, (p[1] + 4.6) / 3.4) < 1 ? 0.92 : 0.4, glow: 0.12 } : hide(p, n, cav, 0.5)) });
  // the outline of the lips seen from above, `inset` inside the skin: 0 degrees is straight ahead
  const whole = field([-9, -11.4, 18.4], [9, 5.4, 26], 0.3); skull(whole);
  const lip = (deg, inset) => { const a = deg * DEG; let r = 2; for (; r < 10; r += 0.05) { const x = Math.sin(a) * r; if (whole.at(x, -2.6 - Math.cos(a) * r, lipZ(x)) > 0) break; } return [Math.sin(a) * (r - inset), -2.6 - Math.cos(a) * (r - inset)]; };
  // the cheeks: skin that stretches from the upper lip to the lower one, from corner to corner round the back, its front edges drawn in
  const nu = 26; const nv = 5;
  for (const out of [1, -1]) {
    const v = []; const T = [];
    for (let q = 0; q <= nv; q++) for (let i = 0; i <= nu; i++) {
      const u = i / nu; const t = q / nv; const deg = mix(40, 320, u); const edge = ss(0.12, 0, Math.min(u, 1 - u)); const w = Math.sin(Math.PI * t); const [x, y] = lip(deg + (u < 0.5 ? 1 : -1) * 16 * edge * w, 0.14 + 0.45 * w + (out < 0 ? 0.1 : 0)); const a = deg * DEG;
      v.push({ p: [x, y, mix(lipZ(x) + 0.5, lipZ(x) - 0.6, t)], n: mul([Math.sin(a), -Math.cos(a), 0], out), m: out > 0 ? 'skin' : 'mouth', s: out > 0 ? 0.56 - 0.16 * w : 0.42, ao: 0.1, skin: [['head', 1 - t], ['jaw', t]] });
    }
    const k = nu + 1; for (let q = 0; q < nv; q++) for (let i = 0; i < nu; i++) { const a = q * k + i; T.push(a, a + 1, a + k, a + 1, a + k + 1, a + k); }
    const m = 6 * (2 * nu + nu / 2); // judged at the back: at the drawn-in edges the first triangles are nearly folded
    if (dot(cross(sub(v[T[m + 1]].p, v[T[m]].p), sub(v[T[m + 2]].p, v[T[m]].p)), v[T[m]].n) < 0) for (let i = 0; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
    mesh(S, `cheeks ${out}`, v, T, { ghost: true });
  }
  const fang = (name, deg, L, r, top, w) => { const [x, y] = lip(deg, top ? 0.25 : 0.75); const z = lipZ(x) + (top ? 0.35 : -0.45); const e = top ? -1 : 1; S.sweep(name, { pts: [[x, y, z], [x, y - 0.12, z + e * L * 0.55], [x * 0.98, y, z + e * L]], seg: 3, sides: 6, up: [0, -1, 0], caps: false, whole: true, ao: 0, width: (t) => r * (1 - t ** 1.6) + 0.02, paint: ({ t }) => ({ m: 'claw', s: 0.8 + 0.2 * t }), skin: w }); };
  fang('fang L', 24, 1.7, 0.5, true, headW); fang('fang R', -27, 1.1, 0.36, true, headW); fang('lower fang', -13, 1.2, 0.36, false, jawW); fang('lower fang b', 36, 1.1, 0.34, false, jawW);
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const e = field([-2.1, -1.1, -2.1], [2.1, 1.1, 2.1], 0.1); e.add(ell([1.7, 0.66, 1.6], [0, 0, 0])); e.sub(rbox([4, 3, 1], [0, 0, 1.95], 0.2), 0.3);
    S.surface(`eye ${s}`, e, {
      tris: 520, place: placeAt(E.at, E.axes), ao: 0, occludes: false, colour: 3, error: 0.02, skin: () => [[`eye${s}`, 1]],
      paint: (p) => {
        const ix = p[0] + o * 0.1; const r = Math.hypot(p[0] / 1.7, p[2] / 1.6); if (Math.hypot((p[0] + 0.5) / 0.4, (p[2] - 0.4) / 0.4) < 1) return { m: 'white', s: 1, glow: 0.35 };
        if (r > 0.9 || p[2] > 0.84) return { m: 'ink', s: 0.1 }; if (Math.hypot(ix / 0.42, p[2] / 1.25) < 1) return { m: 'ink', s: 0.05 };
        return { m: 'iris', s: mix(0.45, 1.0, ss(0.8, -1.2, p[2])) - 0.35 * ss(0.76, 0.95, r), glow: 0.2 };
      },
    });
    if (process.env.LOOK) continue;                                                       // a still look shows the open eyes only
    const pl = placeAt(E.at, E.axes);
    S.sweep(`shut ${s}`, { pts: [[-1.5, 0.3], [-0.8, -0.3], [0, -0.5], [0.8, -0.3], [1.5, 0.3]].map(([x, z]) => snap(f, pl.p([x, -0.5, z]), 0.05)), seg: 10, sides: 6, up: [0, -1, 0], width: (t) => 0.27 * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: 0.2, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.1 }), skin: () => [[`shut${s}`, 1]] });
  }
}

// ---- the cap: two tiers in one frame, the middle of the lower rim at the origin, tipped back on the head -------------------

const T1 = -17 * DEG;
const capPlace = placeAt([0, 1.2, 26.4], [[1, 0, 0], [0, Math.cos(T1), Math.sin(T1)], [0, -Math.sin(T1), Math.cos(T1)]]);
J.cap = capPlace.p([0, 0, 0.6]); J.cap2 = capPlace.p([0, 0, 5.4]);
const TIERS = [
  { name: 'cap', r: [13.6, 12.8, 7.0], z: 0, peak: 0, spots: [[-34, 0.3, 2.0], [-6, 0.42, 2.3], [24, 0.26, 2.1], [48, 0.42, 1.9], [-62, 0.4, 1.7], [80, 0.28, 2.1], [112, 0.4, 2.0], [146, 0.28, 2.2], [178, 0.4, 2.1], [-150, 0.28, 1.9], [-118, 0.4, 2.2], [-88, 0.24, 1.6]] },
  { name: 'cap2', r: [10.4, 9.8, 6.4], z: 5.6, peak: 2.2, spots: [[-30, 0.36, 1.9], [4, 0.6, 2.1], [26, 0.26, 1.7], [58, 0.46, 1.8], [-72, 0.3, 1.6], [110, 0.34, 2.1], [165, 0.42, 2.3], [-140, 0.36, 2.0]] },
];
function cap(S) {
  for (const [i, { name, r: [rx, ry, rz], z: z0, peak, spots }] of TIERS.entries()) {
    const C = spots.map(([a, h, r]) => { const el = h * 80 * DEG; const az = a * DEG; return { c: [rx * Math.sin(az) * Math.cos(el), -ry * Math.cos(az) * Math.cos(el), z0 + rz * Math.sin(el)], r }; });
    const spotAt = (p) => { let m = 9; for (const { c, r } of C) { const d = sub(p, c); m = Math.min(m, Math.hypot(...d) / r + 0.04 * Math.sin(Math.atan2(d[2], d[0]) * 3 + c[0])); } return m; };
    const wave = (a) => 0.5 * Math.sin(a * 3 + 0.8 + i * 2) + 0.35 * Math.sin(a * 5 + 2); const f = field([-rx - 1.6, -ry - 1.6, z0 - 3], [rx + 1.6, ry + 1.6, z0 + rz + peak + 1.4], 0.3);
    f.add(ell([rx, ry, rz], [0, 0, z0])); if (peak) f.add(cone([0, 0, z0 + rz - 3], [0, 0.6, z0 + rz + peak - 0.8], 4.6, 1.0), 3); else f.sub(ell([6, 6, 3], [0, 0, z0 + rz + 0.6]), 1);
    f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => z - z0 + 1.2 - 0.6 * wave(Math.atan2(x, -y)) }, 1.2); f.sub(ell([rx - 1.8, ry - 1.8, 3.2], [0, 0, z0 - 1.9]), 0.8);
    f.warp(f.lo, f.hi, (x, y, z) => { const r = Math.hypot(x / rx, y / ry); return ss(0.6, -0.4, z - z0) * ss(0.94, 0.86, r) * 0.42 * Math.sin(Math.atan2(x, -y) * 26) + 0.12 * ss(1.4, 0.2, spotAt([x, y, z])); });
    S.surface(name, f, {
      tris: i ? 2300 : 3400, crease: 0.9, ao: 0.4, place: capPlace, colour: 1.5, error: 0.03, whole: true, skin: () => [[name, 1]],
      paint: (p, n, { cav, ridge }) => {
        const [x, y, z] = p; const r = Math.hypot(x / rx, y / ry); const a = Math.atan2(x, -y); const h = (z - z0) / rz;
        if (n[2] < -0.12 && r < 0.96) return r > 0.89 ? { m: 'gill', s: 0.2 } : { m: 'gill', s: 0.72 + 0.24 * Math.sin(a * 26) - 0.4 * cav + 0.2 * (ridge - 0.3) - 0.3 * ss(0.6, 0.35, r) };
        const s = spotAt(p); if (s < 1) return { m: 'cap', s: 0.95 - 0.09 * ss(0.4, 1, s), glow: 0.1 * ss(1, 0.3, s), ao: 0.15 };
        const flick = 0.04 * Math.sin(a * 13 + z * 0.8); return { m: 'cap', s: 0.24 + 0.38 * ss(-0.1, 0.34, h + flick) + 0.1 * ss(1.35, 1.0, s) - 0.4 * cav + 0.1 * n[2] - 0.2 * ss(0.0, -0.14, h + flick) };
      },
    });
  }
}

function tail(S) {
  S.sweep('tail', {
    pts: TAIL, seg: 20, sides: 12, up: [0, 0.3, 1], width: (t) => spline1([3.8, 3.2, 2.4, 1.8, 1.3], t), ao: 0.4,
    paint: ({ n, t, a }) => (t > 0.94 ? { m: 'ember', s: 0.3 + 0.6 * ss(0.94, 1, t), glow: 0.3 } : n[2] < -0.5 && t > 0.15 ? { m: 'ember', s: 0.5 - 0.1 * Math.sin(a * 9), glow: 0.04 } : { m: 'skin', s: 0.52 + 0.24 * n[2] + 0.1 * ss(0.4, 0.9, t) }), skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t),
  });
  // the flame: one licking teardrop, its side tongues grown out of it, yellow at the heart and red at the tips
  const skin = (p) => { const k = ss(1.5, 6.5, p[2] - J.flame[2]); return [['flame', 1 - k], ['flame2', k]]; }; const f = field([-5, -4.4, -2.2], [6, 4.4, 13], 0.24);
  const lick = (pts, r, k) => { for (let i = 0; i < 9; i++) { const a = spline(pts, i / 9); const b = spline(pts, (i + 1) / 9); const w = (t) => r * (t < 0.3 ? mix(0.82, 1, ss(0, 0.3, t)) : (1 - ((t - 0.3) / 0.7) ** 1.4)) + 0.08; f.add(cone(a, b, w(i / 9), w((i + 1) / 9)), i ? 0.4 : k); } };
  lick([[0, 0, 0.6], [-0.3, 0, 3.2], [0.6, 0, 6.2], [-0.6, 0, 9.0], [0.2, 0, 12.2]], 2.7, 0);
  lick([[1.3, 0, 1.4], [2.8, 0.2, 3.2], [2.7, 0.2, 5.0], [4.2, 0.3, 7.0]], 1.4, 0.9); lick([[-1.4, 0.2, 1.4], [-2.8, 0, 3.6], [-2.5, 0, 5.8], [-3.8, -0.2, 8.2]], 1.35, 0.9); lick([[0, -1.4, 1.2], [0.3, -2.6, 3.0], [-0.3, -2.4, 4.6], [0.2, -3.0, 6.4]], 1.2, 0.9); lick([[0, 1.4, 1.2], [-0.4, 2.6, 3.0], [0.4, 2.4, 4.8], [-0.2, 3.1, 6.6]], 1.2, 0.9);
  S.surface('flame', f, { tris: 900, error: 0.03, place: placeAt(J.flame, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0, occludes: false, whole: true, skin, paint: (p) => { const v = 1.04 - 0.5 * Math.min(1.5, Math.hypot(p[0] / 2.9, p[1] / 6, (p[2] - 2.4) / 5.4)) ** 1.3; return { m: 'flame', s: v, glow: 0.38 * ss(0.2, 0.9, v) + 0.05 }; } });
}

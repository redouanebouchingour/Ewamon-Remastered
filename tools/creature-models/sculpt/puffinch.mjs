// Puffinch (Flying, the chick that will be Gustling and Galeforth): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a smooth tan egg, head and body in one; a cream mask, two lobes round the eyes with a tan point between them, running down
// into a cream belly with a pair of little chevrons; big dark-brown eyes with one tall glint; a small orange beak, a little open; a tuft of
// rounded feathers on the crown; stub wings held straight out, tan over three cream feathers; orange feet; two long ribbon feathers for a tail
// that loop down to the ground on its left. The back is plain tan.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, drape, sideOf, snap } from './lib/kit.mjs';

const RAMPS = {
  tan: [[0, '#5e2c0a'], [0.22, '#965014'], [0.45, '#cc7a28'], [0.65, '#e89640'], [0.85, '#f8ae58'], [1, '#ffcc8a']],
  cream: [[0, '#965a26'], [0.3, '#d8964c'], [0.6, '#f8c87e'], [0.85, '#ffdc9e'], [1, '#ffecc2']],
  beak: [[0, '#8a3006'], [0.4, '#dc6410'], [0.75, '#ff8c22'], [1, '#ffbc6c']],
  foot: [[0, '#7a2c06'], [0.4, '#cc5c10'], [0.75, '#f8862a'], [1, '#ffb870']],
  iris: [[0, '#1c0c06'], [0.4, '#4a2814'], [0.75, '#865028'], [1, '#c48448']],
  mouth: [[0, '#3c0c0a'], [0.5, '#a8382c'], [1, '#f08a74']],
  ink: [[0, '#0e0a0a'], [1, '#3c2a22']],
  white: [[0, '#e8e0d8'], [1, '#ffffff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const C = [0, 0, 16.8]; const R0 = [12.8, 11.8, 13.6];
export const J = {
  body: [0, 0, 13.4], hip: lr([4.8, -1.0, 8.0]), knee: lr([5.2, -2.1, 4.9]), ankle: lr([5.2, -1.0, 2.4]), wing: lr([11.4, 0.4, 16.8]), wing2: lr([15.6, 0.4, 18.2]),
  crest: [[0, -0.6, 29.8], [0.3, -0.4, 33.2]], jaw: [0, -10.8, 17.2],
  a: [[2.4, 9.6, 9.4], [8.4, 12.8, 9.6], [13.2, 12.8, 6.4]], b: [[1.4, 9.8, 8.2], [6.4, 13.4, 6.4], [10.8, 14.6, 3.4]],
};
/** The front of an ellipsoid (centre C, radii R) at (x, z), pushed out by `k`: the point and the way out. */
const faceAt = (C, R, x, z, k = 0) => { const q = Math.max(0.05, 1 - ((x - C[0]) / R[0]) ** 2 - ((z - C[2]) / R[2]) ** 2); const y = C[1] - R[1] * Math.sqrt(q); const n = unit([(x - C[0]) / R[0] ** 2, (y - C[1]) / R[1] ** 2, (z - C[2]) / R[2] ** 2]); return { p: add([x, y, z], mul(n, k)), n }; };
/** An eye's frame on it: x across, y into the head, z up along the face; `tilt` (degrees) raises the outer corner, `flat` turns it to the front. */
const eyeAt = (C, R, x, z, { tilt = 0, k = -0.1, flat = 0.5 } = {}) => Object.fromEntries(SIDES.map((s) => {
  const o = sideOf(s); const f = faceAt(C, R, o * x, z, k); const y = mul(unit([f.n[0] * (1 - flat * 0.5), f.n[1], f.n[2] * flat]), -1); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const c = Math.cos(o * tilt * DEG); const q = Math.sin(o * tilt * DEG);
  return [s, { at: f.p, axes: [add(mul(x0, c), mul(z0, q)), y, add(mul(z0, c), mul(x0, -q))] }];
}));
export const EYES = eyeAt(C, R0, 5.3, 20.8, { k: 0.45, flat: 0.45 });
J.eye = { L: EYES.L.at, R: EYES.R.at };

const BEAK = placeAt([0, -0.7, -1.7], [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
const on = (j) => () => [[j, 1]];
/** The mask's outline on the front, in units along the skin: negative inside. Two lobes, a point between them, the belly below with ragged sides. */
function mask(x, y, z) {
  const a = Math.atan2(x, -y) * 12; const lobe = Math.hypot((Math.abs(a) - 5.2) / 6.9, (z - 20.0) / 7.4) - 1; const mid = Math.hypot(a / 7.8, (z - 15.6) / 5.4) - 1; const saw = 0.06 * Math.sin(z * 2.4 + 1) * ss(16, 13, z);
  const belly = Math.hypot(x / 9.6, (z - 11.2) / 8.4) - 1 + saw; return Math.min(lobe, mid, belly) * 6;
}

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const f = body(S); face(S, f); crest(S); wings(S); feet(S); tail(S);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

function body(S) {
  const f = field([-14.4, -14.4, 1.6], [14.4, 13.4, 32.4], 0.26); const down = lap(12, 0.42);
  f.add(ell([12.8, 11.8, 11.2], [0, 0, 14.4])); f.add(ell([11.8, 11.2, 10.8], [0, 0, 19.7]), 3.0); f.add(cone([0, 6, 10], [0, 11.0, 8.0], 4.6, 1.6), 3.0); for (const s of SIDES) f.add(ell([3.1, 1.1, 3.6], add(EYES[s].at, mul(EYES[s].axes[1], 0.8)), EYES[s].axes), 0.9);
  f.warp([-14, -2, 2], [14, 13, 30], (x, y, z) => 0.09 * (ss(0.2, 1, down(x, y, z).h) - 0.5) * ss(-2, 4, y));   // the back's feathers, barely lifting
  S.surface('body', f, {
    tris: 3000, crease: 1.2, ao: 0.4, colour: 0.9, error: 0.03, whole: true, skin: on('body'),
    paint: (p, n, { cav }) => { const d = down(...p); return { m: 'tan', s: 0.72 - 0.4 * cav + 0.1 * n[2] - 0.26 * ss(11.5, 4.5, p[2] - 0.14 * p[0]) + 0.1 * (ss(0.1, 0.9, d.h) - 0.5) * ss(-3, 3, p[1]) - (mask(...p) < 0.2 && p[1] < 0 ? 0.0 : 0) }; },
  });
  drape(S, 'mask', f, {
    lo: [-13.8, -13.8, 2.0], hi: [13.8, 1, 30], h: 0.24, th: 0.13, tris: 2200, crease: 1.2, ao: 0.35, skin: on('body'), cut: (x, y, z) => (y > 0 ? 3 : mask(x, y, z)),
    paint: (p, n, { cav }) => ({ m: 'cream', s: 0.84 - 0.3 * cav + 0.08 * n[2] - 0.22 * ss(8.4, 3.6, p[2]) + 0.03 * Math.sin(p[0] * 2.2 + p[2] * 3.1) }),
  });
  for (const [x, z, k] of [[-2.0, 11.4, 1], [2.6, 12.2, 0.85]]) decal(S, `chevron ${z}`, f, { pts: [[x - 1.9 * k, -11, z + 1.1 * k], [x - 0.9 * k, -11, z - 0.3 * k], [x, -11, z + 0.5 * k], [x + 0.9 * k, -11, z - 0.3 * k], [x + 1.9 * k, -11, z + 1.1 * k]], w: (t) => 0.24 * k * (0.35 + 0.65 * Math.sin(Math.PI * t)), seg: 12, across: 1, line: true, m: 'cream', s: 0.34, lift: 0.2, skin: on('body') });
  return f;
}

function face(S, h) {
  const look = !!process.env.LOOK;
  for (const s of SIDES) { roundEye(S, s, EYES[s], [3.0, 3.6], { pupil: [0.5, 0.52] }); if (!look) lashes(S, h, s, EYES[s], 2.7, { r: 0.38 }); }
  // the beak: a small wedge over a smaller, darker lower half
  const b = field([-3, -16.4, 15.6], [3, -8, 22.4], 0.13); b.add(ell([2.35, 1.6, 1.5], [0, -10.8, 19.4])); b.add(cone([0, -11.0, 19.5], [0, -13.7, 18.7], 1.7, 0.75), 0.5); b.add(cone([0, -13.7, 18.7], [0, -14.5, 18.0], 0.75, 0.2), 0.3); b.sub(rbox([4, 6, 1.4], [0, -10, 16.7], 0.1), 0.2); b.sub(both(ell([0.18, 0.3, 0.14], [0.8, -13.1, 19.6])), 0.1);
  S.surface('beak', b, { tris: 460, place: BEAK, ao: 0.2, whole: true, skin: on('body'), paint: (p, n, { cav }) => (n[2] < -0.6 && p[1] > -13.4 ? { m: 'mouth', s: 0.3 } : { m: 'beak', s: 0.72 - 0.7 * cav + 0.24 * n[2] }) });
  const l = field([-2.6, -14.4, 15], [2.6, -8, 19.8], 0.13); l.add(cone([0, -10.4, 17.9], [0, -12.9, 17.4], 1.65, 0.7)); l.sub(rbox([4, 6, 1.4], [0, -10, 19.5], 0.1), 0.12);
  S.surface('beak low', l, { tris: 260, place: BEAK, ao: 0.2, whole: true, skin: on('jaw'), paint: (p, n) => (n[2] > 0.6 ? { m: 'mouth', s: 0.62 } : { m: 'beak', s: 0.42 + 0.22 * n[2] }) });
  const t = field([-2, -12.4, 16], [2, -8.6, 20], 0.16); t.add(ell([1.45, 1.4, 0.95], [0, -10.5, 18.1])); S.surface('throat', t, { tris: 140, place: BEAK, ao: 0, whole: true, skin: () => [['body', 0.5], ['jaw', 0.5]], paint: () => ({ m: 'mouth', s: 0.22 }) });
}

/** The tuft: four rounded feathers fanning off the crown. */
function crest(S) {
  const at = placeAt([0, 0, -1.4], [[1, 0, 0], [0, 1, 0], [0, 0, 1]]); const f = field([-7.6, -4, 29], [8.4, 5, 43], 0.2);
  for (const [a, b, c, r] of [[[0, 0, 30.6], [0.5, -0.3, 35], [1.7, -0.2, 40.4], 1.55], [[0.6, 0.3, 30.6], [2.6, 0.2, 34], [6.0, 0.4, 37.2], 1.4], [[-0.5, 0, 30.6], [-1.8, -0.2, 34], [-3.8, 0, 37.0], 1.35], [[-0.2, 0.8, 30.6], [-0.6, 1.8, 33.8], [-1.0, 3.2, 37.0], 1.3]]) { f.add(cone(a, b, r * 0.6, r), 0.5); f.add(cone(b, c, r, r * 0.66), 0.4); }
  S.surface('crest', f, { tris: 900, place: at, crease: 0.8, ao: 0.25, whole: true, skin: (p) => { const a = ss(29.4, 31.0, p[2]); const b = ss(32.2, 35.0, p[2]); return [['body', 1 - a], ['crest1', a * (1 - b)], ['crest2', a * b]]; }, paint: (p, n, { cav }) => ({ m: 'tan', s: 0.7 - 0.45 * cav + 0.12 * n[2] + 0.1 * ss(32, 38, p[2]) - 0.14 * ss(0.2, -0.8, n[0]) }) });
}

/** Stub wings held out: a rounded tan arm over three cream feathers. */
function wings(S) {
  const f = field([-3, -3, -3], [11.6, 3, 3.6], 0.19); f.add(cone([0, 0, 0], [4.4, 0, 0.6], 2.5, 2.2)); f.add(cone([4.4, 0, 0.6], [9.0, 0, 1.2], 2.2, 1.6), 0.6); f.warp(f.lo, f.hi, (x, y, z) => 0.08 * Math.sin(x * 2.2 + z * 1.4) * ss(2, 5, x));
  const g = field([-1, -2.4, -7.4], [11, 2.4, 1.4], 0.18); for (const [x, z, a, L, r] of [[6.0, -0.4, -16, 4.0, 1.5], [4.2, -1.0, -34, 4.4, 1.6], [2.2, -1.0, -54, 4.2, 1.55]]) g.add(cone([x, 0, z], [x + L * Math.cos(a * DEG), 0, z + L * Math.sin(a * DEG)], r, r * 0.56), 0.1);
  for (const s of SIDES) {
    const o = sideOf(s); const x = unit(sub(J.wing2[s], J.wing[s])); const y = across([o * 0.1, 1, 0], x); const z0 = cross(x, y); const z = z0[2] > 0 ? z0 : mul(z0, -1); const place = placeAt(add(J.wing[s], mul(x, -0.6)), [x, y, z], 1.06);
    const skin = (p) => { const d = dot(sub(p, J.wing[s]), x); const a = ss(-0.8, 1.6, d); const b = ss(2.8, 5.6, d); return [['body', 1 - a], [`wing${s}`, a * (1 - b)], [`wing2${s}`, a * b]]; };
    S.surface(`wing ${s}`, f, { tris: 620, place, crease: 0.8, ao: 0.35, whole: true, skin, paint: (p, n, { cav }) => ({ m: 'tan', s: 0.68 + 0.14 * n[2] - 0.5 * cav + 0.08 * Math.sin(p[0] * 2.2 + p[2] * 1.4) }) });
    S.surface(`wing feathers ${s}`, g, { tris: 560, place, crease: 0.6, ao: 0.35, whole: true, skin, paint: (p, n, { cav }) => ({ m: 'cream', s: 0.84 + 0.1 * n[2] - 0.75 * cav - 0.2 * ss(-0.6, 0.8, p[2]) }) });
  }
}

function feet(S) {
  const { f } = footOf({ top: 5.6, toes: [[-2.7, -3.6], [0, -4.6], [2.7, -3.6]], r: 1.15, shank: 1.2, hind: 0, claw: 0, bend: 0.3 });
  for (const s of SIDES) { const t = sideOf(s) * 10 * DEG; S.surface(`foot ${s}`, f, { tris: 520, place: placeAt([J.ankle[s][0], J.ankle[s][1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]), crease: 0.6, ao: 0.3, whole: true, skin: (p) => { const w = ss(4.6, 2.8, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => ({ m: 'foot', s: 0.68 - 0.6 * cav + 0.18 * n[2] }) }); }
}

/** Two ribbon feathers, looping down behind it and out to its left. */
function tail(S) {
  const ribbon = (name, pts, j) => S.sweep(`ribbon ${name}`, {
    pts, seg: 34, sides: 7, up: (t) => [0.15, -1, 0.5 - 0.35 * t], round: 0.6, caps: true, ao: 0.4,
    width: (t) => 0.95 * (0.7 + 0.3 * ss(0, 0.3, t)) * (1 + 0.3 * ss(0.7, 0.88, t)) * (1 - ss(0.9, 1, t) ** 2 * 0.92), thick: (t) => 0.42 * (1 - 0.8 * ss(0.92, 1, t)),
    paint: ({ side: x, top }) => ({ m: 'tan', s: 0.66 + 0.14 * top - 0.24 * Math.abs(x) ** 3 }), skin: (p, { t }) => chainW(j, 3, 'body', t),
  });
  ribbon('a', [[1.8, 8.2, 9.2], [4.4, 11.4, 10.4], [8.6, 13.0, 10.8], [12.4, 13.2, 9.6], [13.6, 13.0, 6.6], [12.6, 12.8, 3.8], [14.6, 12.4, 1.8], [18.2, 11.8, 1.1], [21.4, 11.2, 1.2]], 'a');
  ribbon('b', [[0.8, 8.4, 8.0], [3.6, 12.0, 7.2], [7.2, 14.2, 6.8], [10.4, 15.2, 5.4], [10.8, 15.2, 3.0], [9.8, 14.8, 1.4], [12.0, 14.6, 1.0], [15.6, 14.2, 1.1]], 'b');
}
/** A big round eye in layers, so every edge is crisp: the dark rim, the iris (light pooling low in it), a pupil and one glint, the same side on both eyes. */
function roundEye(S, s, E, [w, h], { iris = 'iris', pupil = [0.52, 0.56], glint = [0.3, 0.32], gx = -0.32, gz = 0.36, depth = 1, tris = 1, glow = 0.08 } = {}) {
  const at = { place: placeAt(E.at, E.axes), ao: 0, occludes: false, skin: () => [[`eye${s}`, 1]] }; const box = [[-w - 0.5, -2.2, -h - 0.5], [w + 0.5, 1.4, h + 0.5], 0.12]; const D = depth;
  const put = (name, prims, n, paint) => { const f = field(...box); f.add(prims); S.surface(`${name} ${s}`, f, { ...at, tris: Math.round(n * tris), paint }); };
  put('rim', [ell([w, 0.75 * D, h], [0, 0, 0]), ell([w * pupil[0], 0.5 * D, h * pupil[1]], [0, -0.92 * D, -h * 0.06])], 420, () => ({ m: 'ink', s: 0.15 }));
  put('iris', ell([w * 0.86, 1.12 * D, h * 0.87], [0, 0, 0]), 560, (p) => ({ m: iris, s: 0.42 + 0.5 * ss(0.2, -0.75, p[2] / h) - 0.12 * ss(0.5, 0.9, Math.hypot(p[0] / w, p[2] / h)), glow }));
  put('glint', [ell([w * glint[0], 0.4 * D, h * glint[1]], [gx * w, -1.1 * D, gz * h]), ell([w * 0.13, 0.3 * D, h * 0.12], [-gx * w * 1.1, -1.02 * D, -gz * h * 1.15])], 200, () => ({ m: 'white', s: 1, glow: 0.3 }));
}
/** The shut and the happy eye: dark lash lines lying on the lid, each on its own joint. */
function lashes(S, f, s, E, w, { shut = 0.42, happy = 0.45, r = 0.3, m = 'ink' } = {}) {
  const place = placeAt(E.at, E.axes); const on2 = (x, z) => snap(f, place.p([x, -0.5, z]), 0.05);
  const line = (name, z) => S.sweep(`${name} ${s}`, { pts: [-1, -0.55, 0, 0.55, 1].map((x) => on2(x * w, z(x))), seg: 12, sides: 6, up: mul(E.axes[1], -1), width: (t) => r * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: r * 0.6, ao: 0, occludes: false, paint: () => ({ m, s: 0.2 }), skin: () => [[`${name}${s}`, 1]] });
  line('shut', (x) => -w * shut * (1 - x * x)); line('happy', (x) => w * happy * (1 - x * x) - 0.3 * w);
}
/** A bird's foot in its own frame, the ground at z = 0, toes towards -Y: { shank, toes: [[x, y], …], r, hind, claw }. Returns the fields of the skin and the claws. */
function footOf({ top = 5, toes = [[-1.9, -3.4], [0, -4.0], [1.9, -3.4]], r = 0.6, shank = 0.7, hind = 1.6, claw = 1, bend = 0.4 }) {
  const f = field([-4, -7, -0.6], [4, 4.5, top + 1.4], 0.14); const c = field([-4.4, -8, -0.5], [4.4, 5, 2], 0.11); const z = r * 0.92;
  f.add(cone([0, 0, top], [0, -0.3, r * 1.6], shank, shank * 0.9)); f.add(ell([r * 1.7, r * 1.7, r * 1.15], [0, -0.7, z * 1.1]), 0.5);
  for (const [x, y] of [...toes, ...(hind ? [[0, hind]] : [])]) {
    const m = [x * 0.62, y * 0.55, z + (y < 0 ? bend : 0)]; f.add(cone([x * 0.15, y < 0 ? -0.6 : 0, z * 1.1], m, r * 0.95, r * 0.86), 0.25); f.add(cone(m, [x, y, z * 0.9], r * 0.88, r * 0.78), 0.12);
    if (claw) { const d = unit([x, y, 0]); const a = add([x, y, z], mul(d, r * 0.3)); const b = add(a, add(mul(d, claw * 0.7), [0, 0, 0.12])); c.add(cone(a, b, r * 0.62, r * 0.42), 0.1); c.add(cone(b, add(b, add(mul(d, claw * 0.55), [0, 0, 0.06 - b[2]])), r * 0.42, 0.05), 0.1); }
  }
  f.warp([-4, -7, 0.4], [4, 4, top], (x, y, q) => 0.045 * Math.sin((q > r * 2 ? q : y) * 7));
  return { f, c };
}
/** Feathers lapping down a body in rows, as { h: 0 at the tucked root .. 1 at the free tip, q: across it }: `n` round it, `f` rows a unit, the axis at `y0`. */
const lap = (n, f, y0 = 0) => (x, y, z) => {
  const a = Math.atan2(x, -(y - y0)) / (Math.PI * 2); const v = z * f + 40; let row = Math.floor(v); let t = v - row; const at = (r) => ((((a * n + (r % 2) * 0.5) % 1) + 1) % 1) - 0.5; let q = at(row);
  if (t < 0.72 * (2 * Math.abs(q)) ** 1.7) { row -= 1; t += 1; q = at(row); }
  return { h: 1 - t / 1.72, q };
};

// Dustcub: a badger cub playing at being an outlaw. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a round, dark brown cub with a big head: a cream face with a brown band from each eye back to the ear, a pale
// blaze up the brow, big dark glossy eyes, a plum-brown nose and a smile with a stalk of wheat in its corner; a brown hat far too wide for it,
// a grey band round it, the crown pinched and a nick in the brim; a red bandana hanging in a point on the chest, knotted behind its left ear in
// three tails; a torn vest with fleece at the armholes, patches on it and a ragged hem; a cream belly bulging under a belt with a big buckle
// and its long loose end; a holster on the right hip with nothing in it, a coil of rope on the left; little boots with cuffs and spurs; a
// broad brush of a tail hanging down. The right paw is up, palm out (howdy), the left one is a fist by the hip. Here it faces -Y.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, decal, drape, lockOf, pastBend, sideOf, skinBy } from './lib/kit.mjs';

const RAMPS = {
  fur: [[0, '#160c0b'], [0.25, '#36231e'], [0.5, '#5c4232'], [0.75, '#836446'], [1, '#b8946a']],
  cream: [[0, '#6e4028'], [0.3, '#ae7848'], [0.6, '#deac6e'], [0.85, '#f4cf96'], [1, '#ffeac4']],
  hat: [[0, '#1e1110'], [0.25, '#432b22'], [0.5, '#6e4a2e'], [0.75, '#93683f'], [1, '#c49660']],
  band: [[0, '#2a2624'], [0.5, '#6c625a'], [1, '#a89c8c']],
  vest: [[0, '#241814'], [0.28, '#573d2c'], [0.55, '#8a6848'], [0.8, '#b08e68'], [1, '#d6ba90']],
  fleece: [[0, '#66482f'], [0.5, '#bc9666'], [1, '#ecd0a0']],
  patch: [[0, '#4a463c'], [0.5, '#8a8570'], [1, '#bcb698']],
  red: [[0, '#36090f'], [0.28, '#74161f'], [0.55, '#ae2a2a'], [0.8, '#cf4238'], [1, '#ea6e56']],
  leather: [[0, '#26130d'], [0.3, '#5e3620'], [0.58, '#935c34'], [0.82, '#bd8450'], [1, '#e4b47e']],
  boot: [[0, '#1c0f0c'], [0.3, '#48291c'], [0.6, '#7c4e30'], [0.85, '#a97648'], [1, '#d4a26c']],
  rope: [[0, '#4a3218'], [0.4, '#92703a'], [0.75, '#cba85e'], [1, '#f0d48e']],
  steel: [[0, '#2c2a2c'], [0.4, '#726e6c'], [0.75, '#b4aea4'], [1, '#f2ece0']],
  claw: [[0, '#7a5c42'], [0.6, '#dcc094'], [1, '#fff0d0']],
  pad: [[0, '#5a2a2a'], [0.6, '#b0665c'], [1, '#e09a8a']],
  inner: [[0, '#2a1614'], [0.6, '#54342c'], [1, '#8a5c4c']],
  nose: [[0, '#1c0e10'], [0.5, '#4c2e30'], [1, '#b08a86']],
  ink: [[0, '#0c0607'], [1, '#33201d']],
  eye: [[0, '#0a0506'], [0.4, '#2a1612'], [0.7, '#62382a'], [1, '#a86e48']],
  white: [[0, '#a89a90'], [1, '#ffffff']],
  mouth: [[0, '#3a0c12'], [0.5, '#8c2a30'], [1, '#ec8a80']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
export const J = {
  body: [0, 0.2, 9.6], chest: [0, 0.2, 15.4], head: [0, 0.2, 21.6],
  hip: { L: [4.1, 0.3, 8.8], R: [-4.1, 0.3, 8.8] }, knee: { L: [6.9, -0.9, 6.6], R: [-6.9, -1.4, 6.6] }, ankle: { L: [7.3, 0.2, 3.0], R: [-7.3, -0.4, 3.0] },
  shoulder: { L: [5.4, 0.2, 18.8], R: [-5.4, 0.2, 18.8] }, elbow: { L: [10.5, 1.0, 15.6], R: [-10.2, -0.6, 16.8] }, wrist: { L: [10.2, -4.0, 13.8], R: [-12.8, -2.4, 20.6] },
  knot: [4.7, 3.2, 21.6], rope: [9.0, 1.0, 11.2], tail: [[0, 5.0, 8.0], [0.8, 8.2, 5.6]],
};
const HC = [0, -0.8, 27.0]; const HR = [7.2, 6.3, 6.0];
const HF = (() => {
  const f = field([-9.5, -12.5, 18.6], [9.5, 7, 34.6], 0.19);
  f.add(ell(HR, HC)); f.add(both(ell([3.4, 3.6, 3.3], [3.5, -2.0, 24.7])), 1.8);          // round cheeks
  f.add(cone([0, -4.4, 25.0], [0, -8.2, 24.5], 3.1, 1.75), 1.5); f.add(both(ell([1.25, 1.2, 1.0], [0.85, -8.6, 23.95])), 0.5);
  f.add(cone([0, -4.8, 27.6], [0, -8.4, 25.6], 1.3, 0.8), 1.2);    // the bridge of the nose
  return f;
})();
/** The face's surface straight ahead at (x, z), and its normal. */
const faceAt = (x, z) => { let y = -13; while (HF.at(x, y, z) > 0.01) { y += Math.max(0.02, Math.min(0.3, HF.at(x, y, z) * 0.7)); if (y > 6) throw new Error(`no face at ${x}, ${z}`); } return { p: [x, y, z], n: HF.grad(x, y, z, 0.5) }; };
const EYE = [3.45, 27.5];
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const f = faceAt(o * EYE[0], EYE[1]); const y = mul(unit([f.n[0] * 0.8, f.n[1], 0.1]), -1); const z = across([0, 0, 1], y); return [s, { at: add(f.p, mul(y, 0.12)), axes: [cross(y, z), y, z], yaw: Math.atan2(-y[0], y[1]) / DEG, pitch: Math.asin(z[1]) / DEG }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at };
J.ear = { L: [6.0, 0.6, 29.6], R: [-6.0, 0.6, 29.6] };
J.mouth = [0, -8.6, 23.2];
const HT = -13 * DEG; const hatPlace = placeAt([0, 0.5, 31.2], [[1, 0, 0], [0, Math.cos(HT), Math.sin(HT)], [0, -Math.sin(HT), Math.cos(HT)]]);
J.hat = hatPlace.p([0, 0, 0]);
const LIP = (x) => { const f = faceAt(x, 23.1 + 0.13 * x * x); return add(f.p, mul(f.n, 0.06)); };
J.wheat = LIP(-1.7);

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([8.0, 7.3, 5.8], [0, 0, 10.8])], ['chest', ell([6.0, 5.2, 4.0], [0, 0.2, 18.0])],
  ...SIDES.flatMap((s) => [
    [`arm${s}`, cone(J.shoulder[s], J.elbow[s], 2.0, 2.0)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 2.0, 1.9)],
    [`leg${s}`, cone(add(J.hip[s], [sideOf(s) * 0.8, 0, -0.6]), J.knee[s], 2.6, 2.6)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.4, 2.0)],
  ]),
];
const bodyW = skinBy(BONES, 1.9);
const pickW = (re) => (p) => { const w = bodyW(p).filter(([j]) => re.test(j)); return w.length ? w : [['body', 1]]; };
const trunkW = pickW(/^(body|chest)$/); const headW = only('head');

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(733);
  const b = body(S); vest(S, b, R); belt(S, b); holster(S); rope(S); legs(S); arms(S); bandana(S); head(S, R); face(S); wheat(S); hat(S); tail(S, R);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.003 });
}
/** The short, soft nap of its coat, run down the limbs. */
const nap = (p) => 0.05 * Math.sin(p[0] * 3.4 + 1.6 * Math.sin(p[2] * 0.9)) * Math.sin(p[2] * 1.7 + p[1]);
const furPaint = (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.52 - 0.75 * cav + 0.2 * (ridge - 0.3) + 0.17 * n[2] - 0.05 * n[1] + nap(p) });

function body(S) {
  const f = field([-11.4, -8.8, 3.2], [11.4, 8.6, 23.6], 0.22);
  f.add(ell([8.0, 7.3, 6.2], [0, -0.3, 11.2])); f.add(ell([6.0, 5.2, 5.0], [0, 0.1, 17.4]), 2.6); f.add(ell([4.6, 4.2, 3], [0, 0, 21]), 1.5);
  for (const s of SIDES) {
    const o = sideOf(s); f.add(cone(add(J.hip[s], [o * 0.7, 0.2, 0]), J.knee[s], 3.2, 2.5), 1.2); f.add(cone(J.knee[s], add(J.ankle[s], [0, 0, 1.4]), 2.3, 1.6), 0.6);
  }
  S.surface('body', f, {
    tris: 2100, crease: 1.2, ao: 0.4, colour: 1.1, whole: true, skin: pickW(/^(body|chest|leg|shin)/),
    paint: (p, n, q) => {
      const belly = Math.hypot(p[0] / 5.5, (p[2] - 12.2) / 8.0) < 1 + 0.03 * Math.sin(Math.atan2(p[0], p[2] - 12) * 17) && p[1] < -1.5;
      return belly ? { m: 'cream', s: 0.8 - 0.5 * q.cav - 0.34 * ss(-0.15, -0.8, n[2]) + 0.08 * n[2] } : furPaint(p, n, q);
    },
  });
  return f;
}

/** The hem's ragged line, by the angle round the body. */
const hemZ = (x, y) => { const a = Math.atan2(x, -y); return 11.9 + 0.75 * Math.sin(a * 11) + 0.55 * Math.sin(a * 23 + 1) + 0.4 * Math.sin(a * 37 + 2); };
const PATCHES = [[[-2.8, 6, 16.4], 1.75], [[3.6, 5, 15.0], 1.15], [[-4.7, -4, 16.9], 1.25]];
function vest(S, b, R) {
  const arm = (x, y, z) => Math.min(...SIDES.map((s) => { const k = sideOf(s); const q = sub([x, y, z], J.shoulder[s]); const d = unit(sub(J.elbow[s], J.shoulder[s])); const t = dot(q, d); return Math.max(Math.hypot(...sub(q, mul(d, t))) - 3.05, k * x < 4.6 ? 1 : -1); }));
  const open = (x, y, z) => (y < 0 ? 2.75 + 0.3 * Math.sin(z * 2.3 + (x > 0 ? 1 : 0)) + 0.14 * Math.max(0, 17.5 - z) - Math.abs(x) : -9);
  const g = drape(S, 'vest', b, {
    lo: [-9.6, -9.2, 9.6], hi: [9.6, 9.0, 22.6], h: 0.21, th: 0.5, tris: 2000, skin: trunkW, crease: 0.8, ao: 0.45,
    cut: (x, y, z) => Math.max((hemZ(x, y) - z) * 0.8, z - 21.8, open(x, y, z) * 0.9, -arm(x, y, z), Math.abs(x) > 8.9 ? 0.8 : -9),
    folds: (x, y, z) => 0.13 * Math.sin(Math.atan2(x, y) * 9 + z * 0.5) * ss(19, 13, z) + 0.12 * Math.sin(z * 1.9 + x * 0.6) * ss(13, 16, z),
    paint: (p, n, { cav, ridge }) => {
      const edge = Math.min(p[2] - hemZ(p[0], p[1]), -open(...p), arm(...p));
      if (edge < 0.6 || arm(...p) < 0.85) return { m: 'fleece', s: 0.78 - 0.6 * cav + 0.2 * Math.sin(p[2] * 5 + p[0] * 4) };
      if (PATCHES.some(([c, r]) => (c[1] > 0) === (p[1] > 0) && Math.max(Math.abs(p[0] - c[0]), Math.abs(p[2] - c[2])) < r * (1 + 0.07 * Math.sin(p[0] * 7 + p[2] * 5)))) return { m: 'patch', s: 0.6 - 0.6 * cav + 0.08 * Math.sin(p[0] * 6) * Math.sin(p[2] * 6) };
      return { m: 'vest', s: 0.6 - 0.9 * cav + 0.45 * (ridge - 0.3) + 0.14 * n[2] + 0.05 * Math.sin(p[0] * 2.3 + p[2] * 1.7) };
    },
  });
  // stitches round the patches, and a seam down the back
  PATCHES.forEach(([c, r], i) => { for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI + 0.35; const q = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); const P = (e) => [c[0] + Math.cos(a) * r * q * e, c[1], c[2] + Math.sin(a) * r * q * e]; decal(S, `stitch ${i}.${k}`, g, { pts: [P(0.8), P(1.24)], w: 0.13, seg: 2, across: 1, line: true, m: 'ink', s: 0.6, lift: 0.07, skin: trunkW, ao: 0.1 }); } });
  decal(S, 'back seam', g, { pts: [[0.2, 6, 20.8], [0, 6, 18.4], [0.2, 6.5, 15.8], [0, 7, 13.4]], w: 0.09, seg: 8, across: 1, line: true, m: 'ink', s: 0.7, lift: 0.05, skin: trunkW, ao: 0.1 });
  void R;
}

const beltZ = (x) => 9.7 + 0.022 * x * x;
function belt(S, b) {
  const g = drape(S, 'belt', b, {
    lo: [-10.2, -9.2, 7.4], hi: [10.2, 9.2, 14], h: 0.21, th: 0.62, tris: 1050, skin: only('body'), ao: 0.4, crease: 0.5,
    cut: (x, y, z) => Math.abs(z - beltZ(x)) - 1.0, paint: (p, n, { cav, ridge }) => ({ m: 'leather', s: (Math.abs(p[2] - beltZ(p[0])) > 0.72 ? 0.36 : 0.58) - 0.5 * cav + 0.3 * (ridge - 0.3) + 0.12 * n[2] }),
  });
  // the buckle, a little to its left, and the belt's long end hanging out of it over the belly
  const at = (x, z, k) => { let y = -10; while (Math.min(z > 8.9 ? g.at(x, y, z) : 9, b.at(x, y, Math.max(z, 3.4))) > 0.02 && y < 0) y += 0.05; return [x, y - k, z]; };
  const c = at(1.4, 9.8, 0.2); const f = field(add(c, [-2.6, -1.2, -2.2]), add(c, [2.6, 1.2, 2.2]), 0.12);
  f.add(rbox([1.9, 0.34, 1.5], c, 0.3)); f.sub(rbox([1.2, 2, 0.85], c, 0.2), 0.05); f.add(cone(add(c, [-1.5, -0.25, 0]), add(c, [1.3, -0.3, 0.05]), 0.24, 0.2), 0.05);
  S.surface('buckle', f, { tris: 330, crease: 0.4, ao: 0.2, whole: true, skin: only('body'), paint: (p, n, { cav, ridge }) => ({ m: 'steel', s: 0.62 - 0.5 * cav + 0.4 * (ridge - 0.2) + 0.2 * n[2] }) });
  const skinY = (x, z) => { let y = -10; while (b.at(x, y, z) > 0.02) y += 0.05; return y; };
  const P = [[1.6, 9.6, 0.7], [-0.6, 8.7, 0.85], [-2.7, 7.3, 0.75], [-4.0, 6.0, 0.5]].map(([x, z, k]) => [x, skinY(x, z) - k, z]);
  S.sweep('belt end', { pts: P, seg: 9, sides: 8, up: [0, -1, 0.1], round: 0.5, caps: false, ao: 0.3, width: (t) => 1.12 * (t > 0.86 ? Math.sqrt(clamp(1 - ((t - 0.86) / 0.145) ** 2)) : 1), thick: 0.28, skin: only('body'), paint: ({ t, side: x, top }) => ({ m: 'leather', s: Math.abs(x) > 0.8 ? 0.42 : 0.62 + 0.1 * top }) });
  for (const t of [0.42, 0.6, 0.78]) { const q = add(spline(P, t), [0, -0.24, 0]); S.sweep(`belt hole ${t}`, { pts: [add(q, [0, 0.1, 0]), add(q, [0, -0.06, 0])], seg: 1, sides: 7, up: [0, 0, 1], ao: 0, width: () => 0.27, paint: () => ({ m: 'ink', s: 0.4 }), skin: only('body') }); }
}

function holster(S) {
  const f = field([-12, -5.8, 3.4], [-5.2, 1.6, 13.4], 0.2);
  f.add(cone([-8.3, -2.4, 9.6], [-9.2, -3.0, 5.6], 1.75, 1.15)); f.add(rbox([1.75, 1.25, 1.1], [-8.3, -2.4, 10.0], 0.5), 0.4); f.sub(cone([-8.3, -2.4, 12.4], [-8.5, -2.5, 9.4], 1.05, 0.85), 0.1); f.add(cone([-7.5, -2.2, 10.6], [-7.2, -1.8, 12.0], 0.7, 0.55), 0.3);
  S.surface('holster', f, { tris: 420, crease: 0.7, ao: 0.4, skin: () => [['body', 0.6], ['legR', 0.4]], paint: (p, n, { cav, ridge }) => ({ m: 'leather', s: 0.62 - 0.85 * cav + 0.5 * (ridge - 0.25) + (Math.abs(p[2] - 8.6) < 0.32 ? -0.22 : 0) + 0.1 * n[2] }) });
}

function rope(S) {
  const c = J.rope; const paint = ({ t, a }) => ({ m: 'rope', s: 0.62 + 0.26 * Math.sin(t * 130 + a * 2) });
  [[0.5, -0.2, 1.7, 2.9, 0.1], [0.9, 0.5, 2.0, 3.3, 0.35], [0.4, 1.0, 1.6, 3.0, 0.65]].forEach(([dx, dy, rx, rz, tilt], i) => {
    const X = unit([0.35, 1, 0.05 + 0.1 * i]); const N = 20; const pts = Array.from({ length: N + 3 }, (_, k) => { const g = ((k - 1) / N) * 2 * Math.PI; return add(add(c, [dx + 0.6, dy, -rz + 0.4]), add(mul(X, Math.sin(g) * rx), [0.25 * tilt * Math.cos(g), 0, Math.cos(g) * rz])); });
    S.sweep(`rope ${i}`, { pts, ease: (u) => (1 + u * N) / (N + 2), seg: 20, sides: 5, up: [1, 0, 0], caps: false, ao: 0.35, width: () => 0.36, paint, skin: only('rope') });
  });
  S.sweep('rope end', { pts: [add(c, [1.6, 1.0, -5.4]), add(c, [2.4, 1.0, -6.6]), add(c, [2.2, 0.9, -7.8]), add(c, [2.6, 0.9, -8.6])], seg: 7, sides: 5, up: [1, 0, 0], ao: 0.3, width: (t) => 0.34 + 0.14 * ss(0.8, 0.95, t), paint, skin: only('rope') });
  S.sweep('rope tie', { pts: [add(c, [0.4, -0.9, 0.5]), add(c, [1.1, 0.3, 0.8]), add(c, [0.6, 1.5, 0.5])], seg: 5, sides: 5, up: [0, 0, 1], ao: 0.3, width: () => 0.5, paint: () => ({ m: 'leather', s: 0.5 }), skin: () => [['body', 0.6], ['rope', 0.4]] });
}

function legs(S) {
  const f = field([-4.2, -6.4, -0.4], [4.2, 4.2, 7.4], 0.18);
  f.add(cone([0, 0.2, 5.4], [0, 0.3, 2.4], 2.55, 2.0)); f.add(ell([1.95, 2.0, 1.7], [0, 0.7, 1.75]), 0.6); f.add(ell([2.25, 2.9, 1.65], [0, -2.1, 1.7]), 0.8);
  f.add({ lo: [-3.8, -3.6, 4.2], hi: [3.8, 4, 6.8], d: (x, y, z) => { const r = Math.hypot(x, y - 0.2); const zz = z - 5.0 - 0.06 * Math.abs(x) + (y < 0 ? 0.12 * y : 0); return Math.hypot(Math.max(0, Math.abs(r - 2.72 - 0.22 * zz) - 0.2), Math.max(0, Math.abs(zz) - 0.6)) - 0.22; } }, 0.1);   // the flared cuff
  f.add({ lo: [-3.2, -4, 2.4], hi: [3.2, 3.6, 4], d: (x, y, z) => { const r = Math.hypot(x, y - 0.35); return Math.hypot(Math.max(0, Math.abs(r - 2.1) - 0.2), Math.max(0, Math.abs(z - 3.15 + 0.1 * y) - 0.3)) - 0.12; } }, 0.05);
  f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.12); f.sub({ d: (x, y, z) => Math.max(z - 0.55, Math.abs(y + 0.4) - 0.6), lo: [-4.2, -1.2, -0.4], hi: [4.2, 0.4, 0.8] }, 0.1);
  for (const s of SIDES) {
    const a = J.ankle[s]; const o = sideOf(s); const t = o * 24 * DEG; const pl = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); const ft = only(`foot${s}`);
    S.surface(`boot ${s}`, f, { place: pl, tris: 760, crease: 0.7, ao: 0.45, whole: true, skin: (p) => { const q = ss(4.2, 2.8, p[2]); return [[`shin${s}`, 1 - q], [`foot${s}`, q]]; }, paint: (p, n, { cav, ridge }) => ({ m: 'boot', s: (p[2] < 0.62 ? 0.22 : p[2] > 4.3 ? 0.78 : Math.abs(p[2] - 3.15 + 0.1 * p[1]) < 0.42 ? 0.36 : 0.6) - 0.8 * cav + 0.4 * (ridge - 0.3) + 0.18 * n[2] }) });
    S.sweep(`spur ${s}`, { pts: [[0, 2.4, 2.9], [0, 3.3, 2.9], [0, 4.0, 2.7]].map((p) => pl.p(p)), seg: 3, sides: 5, up: pl.n([0, 0, 1]), ao: 0.2, width: () => 0.28, paint: ({ top }) => ({ m: 'steel', s: 0.6 + 0.2 * top }), skin: ft });
    for (let i = 0; i < 5; i++) { const g = (i / 5) * 2 * Math.PI; const c = pl.p([0, 4.4, 2.65]); const d = add(mul(pl.n([0, 1, 0]), Math.cos(g)), [0, 0, Math.sin(g)]); S.sweep(`rowel ${s}.${i}`, { pts: [c, add(c, mul(d, 0.6)), add(c, mul(d, 1.2))], seg: 2, sides: 4, up: pl.n([1, 0, 0]), caps: false, ao: 0.1, width: (q) => 0.4 * (1 - q) + 0.02, paint: ({ t: q }) => ({ m: 'steel', s: 0.6 + 0.3 * q }), skin: ft }); }
  }
}

function arms(S) {
  // a paw in its own frame: y along the fingers, z out of its back, x to the thumb
  const make = (open) => {
    const f = field([-3.6, -2.4, -3.4], [3.6, 5.4, 2.8], 0.16); const tips = [];
    f.add(cone([0, open ? -0.3 : -1.2, open ? 0.2 : 0], [0, 0.5, 0], 1.72, 1.8)); f.add(ell([2.2, 2.0, 1.6], [0, 1.2, 0]), 0.7);
    for (const i of [-1.5, -0.5, 0.5, 1.5]) {
      const x = i * (open ? 1.0 : 0.86); const y = 2.7 - 0.16 * i * i;
      if (open) { f.add(ell([0.68, 1.0, 0.75], [x, y, 0]), 0.16); tips.push([[x * 1.05, y + 0.55, 0.3], [x * 1.1, y + 1.2, 0.1], [x * 1.1, y + 1.65, -0.45]]); }
      else { f.add(cone([x, y - 0.3, 0.55], [x, y + 0.1, -0.6], 0.72, 0.7), 0.14); tips.push([[x, y + 0.15, -0.9], [x, y - 0.1, -1.7], [x, y - 0.9, -2.1]]); }
    }
    f.add(ell([0.8, 1.15, 0.8], open ? [2.05, 0.9, -0.3] : [1.75, 1.4, -1.0], [unit([1, open ? -0.5 : 0.3, 0]), unit([open ? 0.5 : -0.3, 1, 0]), [0, 0, 1]]), 0.3); tips.push(open ? [[2.6, 1.6, -0.2], [2.85, 2.1, -0.3], [2.9, 2.5, -0.7]] : [[1.4, 2.2, -1.5], [0.7, 2.6, -1.9], [0.1, 2.6, -2.2]]);
    return { f, tips };
  };
  for (const s of SIDES) {
    // the arm has a field of its own: the fist rests against the belly, and one field would weld them together
    const sh = J.shoulder[s]; const o = sideOf(s); const g = field([0, 1, 2].map((k) => Math.min(sh[k], J.elbow[s][k], J.wrist[s][k]) - 2.8), [0, 1, 2].map((k) => Math.max(sh[k], J.elbow[s][k], J.wrist[s][k]) + 2.8), 0.2);
    g.add(ell([2.4, 2.4, 2.5], sh)); g.add(cone(sh, J.elbow[s], 2.2, 2.15), 0.6); g.add(cone(J.elbow[s], J.wrist[s], 2.15, 1.7), 0.5);
    S.surface(`arm ${s}`, g, { tris: 620, crease: 1.0, ao: 0.4, whole: true, paint: furPaint, skin: (p) => { const c = ss(1.2, -0.6, o * (p[0] - sh[0])) * 0.8; const f = pastBend(p, J.elbow[s], sub(J.elbow[s], sh), sub(J.wrist[s], J.elbow[s]), 1.7); return [['chest', c], [`arm${s}`, (1 - c) * (1 - f)], [`fore${s}`, (1 - c) * f]]; } });
    const e = J.elbow[s]; const w = J.wrist[s]; const open = s === 'R'; const { f, tips } = make(open);
    const y = open ? unit([-0.12, -0.12, 1]) : unit(sub(w, e)); const z = across(open ? [-0.1, 1, 0.1] : [0.9, -0.1, 0.6], y); const x = cross(y, z);
    const inwards = open ? [1, 0, 0] : [-0.4, -0.2, 0.8]; const X = dot(x, inwards) > 0 ? x : mul(x, -1); const pl = placeAt(w, [X, y, z], 1.04);
    S.surface(`paw ${s}`, f, {
      place: pl, tris: 640, crease: 0.7, ao: 0.4, colour: 1.3, whole: true, skin: (p) => { const h = ss(-1.4, 0.6, dot(sub(p, w), unit(add(y, unit(sub(w, e)))))); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; },
      paint: (p, n, { cav, ridge }) => {
        if (open && n[2] < -0.3 && (Math.hypot(p[0] / 1.25, (p[1] - 0.7) / 0.95) < 1 || [-1.5, -0.5, 0.5, 1.5].some((i) => Math.hypot(p[0] - i, p[1] - 2.75 + 0.16 * i * i) < 0.44))) return { m: 'pad', s: 0.72 - 0.4 * cav };
        return { m: 'fur', s: 0.5 - 0.75 * cav + 0.2 * (ridge - 0.3) + 0.14 * n[2] };
      },
    });
    tips.forEach((q, i) => S.sweep(`claw ${s}${i}`, { pts: q.map((p) => pl.p(p)), seg: 4, sides: 6, up: pl.n([0, 0.3, 1]), caps: false, ao: 0.15, width: (u) => 0.4 * (1 - u ** 1.9) + 0.02, paint: ({ t, top }) => ({ m: 'claw', s: 0.62 + 0.25 * t + 0.15 * top }), skin: only(`hand${s}`) }));
  }
}

function bandana(S) {
  const skin = (p) => { const h = 0.45 * ss(20.2, 22.4, p[2]); return [['chest', 1 - h], ['head', h]]; };
  const f = field([-7.6, -9.2, 11], [7.6, 6.4, 24.4], 0.2);
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const r = Math.hypot(x / 1.1, y + 0.1); const zc = 21.2 + 0.1 * (y + 0.1); return Math.hypot((r - 4.7) * 0.95, (z - zc) * 0.7) - 1.05; } });
  // the point: a cloth hanging from the ring down over the chest
  f.add({ lo: [-7.6, -9.2, 11], hi: [7.6, -1, 22.4], d: (x, y, z) => { const t = clamp((21.6 - z) / 8.6); const half = mix(5.9, 0.25, t ** 0.85); const yc = -4.95 - 1.55 * Math.sin(Math.PI * 0.62 * t) + 0.075 * x * x; return Math.max(Math.abs(y - yc) - 0.62 * (1 - 0.45 * t), (Math.abs(x) - half) * 0.8, z - 22, 12.9 - z); } }, 0.7);
  f.warp(f.lo, f.hi, (x, y, z) => 0.3 * Math.sin((z - 0.16 * x * x + 0.3 * Math.sin(x * 1.1)) * 2.15) * ss(1.5, -2, y) * ss(13, 15.5, z) + 0.2 * Math.sin((z + y * 0.35) * 2.9) * ss(-1, 2, y));
  S.surface('bandana', f, { tris: 1250, crease: 0.9, ao: 0.35, whole: true, skin, paint: (p, n, { cav, ridge }) => ({ m: 'red', s: 0.62 - 0.9 * cav + 0.7 * (ridge - 0.3) + 0.16 * n[2] - 0.12 * ss(0, 3, p[1]) }) });
  const k = J.knot; const g = field(sub(k, [2.6, 2.6, 2.6]), add(k, [2.6, 2.6, 2.6]), 0.17); g.add(ell([1.25, 1.2, 1.3], add(k, [0.2, 0.3, 0]))); g.sub(cone(add(k, [0.6, 1.6, 1]), add(k, [0.9, 1.3, -1.2]), 0.13), 0.3);
  S.surface('knot', g, { tris: 200, ao: 0.3, skin, paint: (p, n, { cav }) => ({ m: 'red', s: 0.58 - 0.6 * cav + 0.2 * n[2] }) });
  [[[2.4, 1.6, 0.8], [5.2, 1.8, 2.4], 1.45], [[2.6, 1.2, -0.6], [5.4, 1.6, -1.2], 1.3], [[0.3, 1.8, -2.4], [0.0, 2.4, -5.6], 1.35]].forEach(([m, e, w], i) => S.sweep(`knot tail ${i}`, {
    pts: [add(k, [0.4, 0.4, 0]), add(k, mul(m, 0.62)), add(k, m), add(k, lerp3(m, e, 0.6)), add(k, e)], seg: 9, sides: 8, up: i < 2 ? [0.2, 1, 0.3] : [0.2, 1, 0], round: 0.45, caps: false, ao: 0.25,
    width: (t) => w * Math.sin(Math.PI * (0.13 + 0.83 * t ** 0.9)) + 0.03, thick: (t) => 0.3 * (1 - 0.5 * t), bump: (t, a) => 0.1 * Math.sin(Math.cos(a) * 4 + t * 5), skin: (p, { t }) => { const q = ss(0, 0.35, t); return [['chest', 1 - q], ['knot', q]]; },
    paint: ({ side: x, t, top }) => ({ m: 'red', s: 0.6 + 0.2 * Math.sin(x * 4 + t * 6 + i) - (top < -0.2 ? 0.14 : 0) }),
  }));
}

/** The mask, in the face's own x and z: which fur a point of the head wears. */
function mask(p) {
  const x = Math.abs(p[0]); const [, y, z] = p; const jag = 0.22 * Math.sin(y * 4.4 + z * 2.6) + 0.14 * Math.sin(y * 9 + x * 3);
  if (y > 1.6 + 1.6 * jag || z < 21.0 + 0.4 * (y + 5) * (y > -5 ? 1 : 0) + jag) return 'fur';
  const band = z > 25.55 + 0.42 * Math.max(0, x - 3.4) - 0.12 * Math.max(0, x - 6) + jag * 0.6 && x > 1.35 + 0.16 * Math.max(0, z - 27);   // from the inner corner of the eye back to the ear
  if (band && !(z < 26.5 && x < 2.2)) return z > 29.4 + jag || y > -1.2 ? 'fur' : 'band';
  return 'cream';
}
function head(S, R) {
  S.surface('head', HF, {
    tris: 2900, crease: 1.0, ao: 0.35, colour: 2.0, error: 0.03, whole: true, skin: headW,
    paint: (p, n, { cav, ridge }) => {
      const m = mask(p); if (m === 'cream') { const blush = Math.hypot((Math.abs(p[0]) - 5.2) / 1.7, (p[2] - 23.6) / 1.2); return { m: 'cream', s: 0.84 - 0.6 * cav + 0.08 * n[2] - 0.2 * ss(-0.1, -0.8, n[2]) - 0.12 * ss(1, 0.4, blush) - 0.1 * ss(28.6, 30.4, p[2]) }; }
      return { m: 'fur', s: (m === 'band' ? 0.55 : 0.4) - 0.5 * cav + 0.2 * (ridge - 0.3) + 0.14 * n[2] + nap(p) };
    },
  });
  // ragged cheeks: the cream runs out in long points over the dark of the neck
  const side = (z, y) => { let x = 10; while (HF.at(x, y, z) > 0.02 && x > 0) x -= 0.05; return x; };
  for (const o of [1, -1]) for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
    const z = 26.7 - i * 0.95 - r * 0.4; const y = (r ? 1.2 : 0.2) - 0.42 * i; const c = [side(z, y), y, z]; const n = HF.grad(...c, 0.5); const d = unit([-0.12 - 0.08 * i, 1, -0.5 - 0.13 * i]); const e = across(d, n); const L = (r ? 2.6 : 2.2) + 0.5 * R(); const M = (p) => [p[0] * o, p[1], p[2]];
    const P = [add(c, mul(n, -0.15)), add(c, add(mul(e, L * 0.5), mul(n, 0.3))), add(c, add(mul(e, L), mul(n, 0.12)))];
    lockOf(S, `cheek ${o}.${r}${i}`, { pts: P.map(M), out: M(n), W: 0.78, seg: 4, m: 'cream', base: 0.8, tipS: r ? 0.72 : 0.88, flank: 0.12, full: 0.35, tone: (R() - 0.5) * 0.05, skin: headW, ao: 0.25 }, R, 2);
  }
  // round ears poking out from under the brim: dark, with a cream rim
  for (const s of SIDES) {
    const o = sideOf(s); const c = add(J.ear[s], [o * 0.9, -0.2, 0.7]); const n = unit([o * 0.45, -0.9, 0.1]); const x = across([o, 0, 0.1], n); let z = cross(x, n); if (z[2] < 0) z = mul(z, -1); const B = [x, mul(n, -1), z];
    const e = field([-2.7, -1.6, -2.7], [2.7, 1.6, 2.7], 0.15); e.add(ell([2.0, 0.85, 2.05], [0, 0, 0])); e.sub(ell([1.35, 0.8, 1.4], [0, -0.75, -0.1]), 0.15);
    S.surface(`ear ${s}`, e, { place: placeAt(c, B), tris: 380, ao: 0.35, crease: 0.5, whole: true, colour: 1.4, skin: () => [[`ear${s}`, 0.85], ['head', 0.15]], paint: (p, q, { cav }) => { const r = Math.hypot(p[0] / 1.42, (p[2] + 0.1) / 1.45); return p[1] < 0.15 ? (r < 0.98 ? { m: 'inner', s: 0.55 - 0.3 * cav } : { m: 'cream', s: 0.8 }) : { m: 'fur', s: 0.44 + 0.12 * q[2] }; } });
  }
}

function face(S) {
  const look = !!process.env.LOOK || process.argv[1]?.endsWith('look.mjs');   // a still look shows the open eyes and the smile only
  const line = (name, joint, pts, w) => S.sweep(name, { pts, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.25 }), skin: only(joint) });
  for (const s of SIDES) {
    const E = EYES[s]; const pl = placeAt(E.at, E.axes); const o = sideOf(s);
    // one lens, painted: a heavy dark lid, a warm brown iris round a big pupil, two glints, a sliver of white at the outer corner
    const e = field([-2.4, -1.2, -2.6], [2.4, 1.2, 2.6], 0.095); e.add(ell([1.72, 0.66, 1.98], [0, 0, 0]));
    S.surface(`eye ${s}`, e, {
      tris: 520, place: pl, ao: 0, occludes: false, colour: 2.2, error: 0.05, skin: only(`eye${s}`),
      paint: (p) => {
        const r = Math.hypot(p[0] / 1.72, p[2] / 1.98); const lid = Math.hypot(p[0] / 1.62, (p[2] + 0.3) / 1.86);
        if (r > 0.92 || (lid > 0.9 && p[2] > 0.2)) return { m: 'ink', s: 0.1 };
        const ix = p[0] + o * 0.24; const iz = p[2] + 0.05; const i = Math.hypot(ix / 1.4, iz / 1.66);
        if (Math.hypot((ix + 0.42) / 0.44, (iz - 0.62) / 0.52) < 1) return { m: 'white', s: 1, glow: 0.35 };
        if (Math.hypot((ix - 0.55) / 0.2, (iz + 0.62) / 0.26) < 1) return { m: 'white', s: 1, glow: 0.2 };
        if (i < 1) return { m: 'eye', s: i > 0.9 ? 0.08 : Math.hypot(ix / 0.72, iz / 0.9) < 1 ? 0.0 : mix(0.34, 0.95, ss(0.6, -1.3, iz)), glow: 0.1 * ss(0, -1.2, iz) };
        return { m: 'white', s: 0.75 };
      },
    });
    const at = (x, z) => add(pl.p([x, 0, z]), mul(E.axes[1], -0.34 + 0.09 * x * x));
    if (!look) { line(`shut ${s}`, `shut${s}`, [[-1.5, 0.1], [-0.8, -0.6], [0, -0.82], [0.8, -0.6], [1.5, 0.1]].map(([x, z]) => at(x, z - 0.2)), 0.28); line(`happy ${s}`, `happy${s}`, [[-1.5, -0.6], [-0.85, 0.42], [0, 0.85], [0.85, 0.42], [1.5, -0.6]].map(([x, z]) => at(x, z - 0.1)), 0.3); }
  }
  const N = faceAt(0, 25.35).p; const n = field(add(N, [-2, -1.6, -1.5]), add(N, [2, 1.4, 1.6]), 0.11); n.add(ell([1.3, 0.85, 0.85], add(N, [0, 0.05, 0.1]))); n.add(ell([0.6, 0.6, 0.6], add(N, [0, 0.1, -0.5])), 0.4); n.sub(both(ell([0.24, 0.4, 0.2], [0.55, N[1] - 0.78, N[2] - 0.1])), 0.08);
  S.surface('nose', n, { tris: 300, ao: 0, skin: headW, colour: 1.5, paint: (p, q, { cav }) => ({ m: 'nose', s: Math.hypot((p[0] + 0.3) / 0.62, (p[2] - N[2] - 0.68) / 0.24) < 1 ? 1 : 0.46 + 0.2 * q[2] - 0.6 * cav }) });
  // the smile: up into both cheeks, and the line down from the nose
  line('smile', 'smile', [-2.9, -2.0, -1.1, 0, 1.1, 2.0, 2.9].map(LIP), 0.19);
  line('philtrum', 'head', [add(N, [0, -0.1, -0.7]), LIP(0)], 0.13);
  const M = faceAt(0, 22.6).p; const o = field(add(M, [-2, -1.4, -2]), add(M, [2, 1.6, 1.8]), 0.1); o.add(ell([1.45, 0.75, 1.3], add(M, [0, 0.25, -0.1]))); o.sub(rbox([3, 3, 1], add(M, [0, 0, 1.35]), 0.1), 0.15);
  if (!look) S.surface('mouth', o, { tris: 300, ao: 0, occludes: false, colour: 2, skin: only('mouth'), paint: (p) => { const x = p[0]; const z = p[2] - M[2]; return Math.hypot(x / 1.24, (z + 0.15) / 1.08) > 1 || z > 0.26 ? { m: 'ink', s: 0.2 } : Math.hypot(x / 0.85, (z + 0.95) / 0.62) < 1 ? { m: 'mouth', s: 0.95 } : { m: 'mouth', s: 0.3 }; } });
}

function wheat(S) {
  const a = J.wheat; const P = [add(a, [0.6, 0.7, -0.1]), a, add(a, [-1.8, -1.0, 0.35]), add(a, [-3.8, -1.6, 0.35]), add(a, [-5.6, -1.9, -0.2])];
  S.sweep('stalk', { pts: P, seg: 9, sides: 5, up: [0, 0, 1], ao: 0.1, width: () => 0.17, paint: () => ({ m: 'rope', s: 0.8 }), skin: only('wheat') });
  for (let i = 0; i < 7; i++) { const u = 0.62 + i * 0.055; const c = spline(P, Math.min(1, u)); const k = i % 2 ? 1 : -1; const d = unit([-1, -0.25, i === 6 ? -0.15 : k * 0.55]); S.sweep(`grain ${i}`, { pts: [c, add(c, mul(d, 0.7)), add(c, mul(d, 1.4))], seg: 4, sides: 5, up: [0, -1, 0], caps: false, ao: 0, width: (t) => 0.36 * Math.sin(Math.PI * (0.12 + 0.84 * t)), paint: ({ t, top }) => ({ m: 'rope', s: 0.7 + 0.2 * t + 0.1 * top }), skin: only('wheat') }); }
}

function hat(S) {
  const skin = only('hat'); const f = field([-12, -10.6, -2.4], [12, 10.8, 8.8], 0.21);
  const brimZ = (x, y) => 0.034 * x * x - 0.014 * y * y * (y < 0 ? 0.7 : 1) + 0.16 * Math.sin(y * 0.7 + x * 0.5);
  f.add({ lo: f.lo, hi: [12, 10.8, 5], d: (x, y, z) => { const a = Math.atan2(y, x); const R0 = 1 + 0.02 * Math.sin(a * 5 + 1) - 0.13 * Math.exp(-(((a - 0.75) / 0.075) ** 2)); const rho = Math.hypot(x / 11.0, y / (y < 0 ? 9.0 : 9.6)) / R0; return Math.max(Math.abs(z - brimZ(x, y)) * 0.93 - 0.44, (rho - 1) * 9); } });
  f.add({ lo: [-6.6, -7, -0.8], hi: [6.6, 7, 8.6], d: (x, y, z) => { const k = 1 - 0.02 * z; const a = (Math.hypot(x / (5.9 * k), y / (6.1 * k)) - 1) * 5.4 + 1.6; const b = z - 6.9 + 0.05 * y + 1.6; return Math.max(Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 1.6, -0.6 - z); } }, 0.9);
  f.sub(ell([1.4, 4.6, 2.3], [0, 0.4, 7.7]), 1.3); f.sub(both(ell([1.5, 2.3, 1.7], [5.4, -2.7, 5.2])), 1.4);                 // the crease along the top, the pinch either side
  S.surface('hat', f, {
    place: hatPlace, tris: 2000, error: 0.035, crease: 1.1, ao: 0.4, whole: true, skin,
    paint: (p, n, { cav, ridge }) => { const under = n[2] < -0.4 && Math.hypot(p[0], p[1]) > 5; const rim = Math.hypot(p[0] / 11.0, p[1] / (p[1] < 0 ? 9.0 : 9.6)) > 0.94; return { m: 'hat', s: (under ? 0.3 : rim ? 0.68 : Math.hypot(p[0], p[1]) > 6.2 ? 0.46 : 0.54) - 0.95 * cav + 0.45 * (ridge - 0.3) + 0.13 * n[2] + 0.05 * Math.sin(p[0] * 1.4 + p[1] * 0.9) }; },
  });
  const ring = Array.from({ length: 27 }, (_, i) => { const a = ((i - 1) / 24) * Math.PI * 2; return hatPlace.p([Math.sin(a) * 5.86, -Math.cos(a) * 6.06, 1.6 + 0.05 * Math.sin(a * 2)]); });
  S.sweep('hat band', { pts: ring, ease: (u) => (1 + u * 24) / 26, seg: 30, sides: 6, up: hatPlace.n([0, 0, 1]), caps: false, ao: 0.25, width: () => 0.26, thick: 0.95, paint: ({ top, t }) => ({ m: 'band', s: 0.5 + 0.14 * top + 0.12 * Math.sin(((t * 26 - 1) / 24) * Math.PI * 6 + 1) }), skin });
}

function tail(S, R) {
  const T = [[0, 4.4, 8.6], [0.2, 7.0, 7.4], [0.7, 9.2, 5.2], [1.3, 10.6, 2.6]]; const w = (t) => { const k = ss(0.1, 0.4, t); const q = ss(0.45, 0.85, t); return [['body', 1 - k], ['tail1', k * (1 - q)], ['tail2', k * q]]; };
  S.sweep('tail', { pts: T, seg: 9, sides: 10, up: [0, 1, 0.4], ao: 0.4, width: (t) => spline1([1.9, 2.5, 2.4, 0.7], t), thick: (t) => spline1([1.6, 1.9, 1.7, 0.5], t), paint: ({ n, a, t }) => ({ m: 'fur', s: 0.46 + 0.16 * n[2] + 0.06 * Math.sin(a * 5 + t * 6) }), skin: (p, { t }) => w(t) });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const x = (i / 4) * 2 - 1; const u = 0.42 + r * 0.2; const c = add(spline(T, u), [x * spline1([1.9, 2.5, 2.4, 0.7], u) * 0.85, 0.9 * (1 - x * x), 0.4]); const d = unit(add(sub(spline(T, Math.min(1, u + 0.2)), spline(T, u - 0.05)), [x * 1.0, 0.7 * (1 - Math.abs(x)), 0])); const L = 3.0 - 0.25 * r; lockOf(S, `tail fur ${r}.${i}`, { pts: [c, add(c, mul(d, L * 0.5)), add(c, add(mul(d, L), [0, -0.2, -0.3]))], out: unit([x * 0.8, 0.8, 0.5]), W: 0.95, seg: 4, m: 'fur', base: 0.46, tipS: 0.66, flank: 0.14, full: 0.35, tone: (R() - 0.5) * 0.06, ao: 0.35, skin: () => w(u + 0.1) }, R, 2); }
}

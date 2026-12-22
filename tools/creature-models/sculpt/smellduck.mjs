// Smellduck (Grass / Poison, the duckling that will be Bloomduck): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a lime-green duckling with a headache, or the smell of itself: head and body one pear, both arms up, holding its head at the
// temples; on its crown a big pink scallop shell of a bud, ribbed, light along the top and magenta below and behind; bored little eyes, flat along
// the bottom, with a pin-prick of a red pupil; a heavy salmon bill, dark red below, hanging open over a long drip of drool; a thick teal leaf for a
// tail, greener at the root, out to its left; flat webbed feet with mint-green webs.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, sideOf, snap } from './lib/kit.mjs';

const RAMPS = {
  green: [[0, '#1c4a06'], [0.2, '#38780c'], [0.42, '#62ac20'], [0.62, '#8cd638'], [0.82, '#acee54'], [1, '#d2ff8c']],
  mint: [[0, '#4a9060'], [0.5, '#8ee0a4'], [1, '#d4ffdc']],
  shell: [[0, '#64082c'], [0.2, '#941446'], [0.42, '#c22462'], [0.62, '#ec4676'], [0.82, '#ff7c90'], [1, '#ffb4b8']],
  bill: [[0, '#7a1a34'], [0.25, '#b8364e'], [0.5, '#e85c68'], [0.75, '#ff868a'], [1, '#ffc0b8']],
  under: [[0, '#40081e'], [0.4, '#861c40'], [0.75, '#b83c5c'], [1, '#dc6c80']],
  mouth: [[0, '#260612'], [0.5, '#7c1e3a'], [1, '#d4607c']],
  drool: [[0, '#3480bc'], [0.5, '#6cb8e8'], [1, '#d4f2ff']],
  leaf: [[0, '#0a3228'], [0.3, '#125444'], [0.6, '#1e8468'], [0.85, '#46ae7c'], [1, '#8cd890']],
  rim: [[0, '#08201c'], [1, '#1c4a40']],
  ink: [[0, '#12200a'], [1, '#2c4a14']],
  red: [[0, '#6c0c20'], [1, '#a81c34']],
  white: [[0, '#c8d8c0'], [1, '#ffffff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const C = [0, 0, 21.6]; const R0 = [9.6, 9.0, 8.4];
export const J = {
  body: [0, 0, 9.0], jaw: [0, -7.4, 18.8], hip: lr([4.8, -0.6, 7.0]), knee: lr([5.2, -1.6, 4.4]), ankle: lr([5.2, -0.8, 2.0]), wing: lr([8.6, 0.6, 13.8]), wing2: lr([12.4, 0.2, 20.2]),
  bud: [0, 0.6, 28.2], drool: [-1.6, -15.4, 16.6], tail: [[2.0, 8.2, 8.0], [5.8, 11.4, 9.0]],
};
/** The front of an ellipsoid (centre C, radii R) at (x, z), pushed out by `k`: the point and the way out. */
const faceAt = (C, R, x, z, k = 0) => { const q = Math.max(0.05, 1 - ((x - C[0]) / R[0]) ** 2 - ((z - C[2]) / R[2]) ** 2); const y = C[1] - R[1] * Math.sqrt(q); const n = unit([(x - C[0]) / R[0] ** 2, (y - C[1]) / R[1] ** 2, (z - C[2]) / R[2] ** 2]); return { p: add([x, y, z], mul(n, k)), n }; };
/** An eye's frame on it: x across, y into the head, z up along the face; `tilt` (degrees) raises the outer corner, `flat` turns it to the front. */
const eyeAt = (C, R, x, z, { tilt = 0, k = -0.1, flat = 0.5 } = {}) => Object.fromEntries(SIDES.map((s) => {
  const o = sideOf(s); const f = faceAt(C, R, o * x, z, k); const y = mul(unit([f.n[0] * (1 - flat * 0.5), f.n[1], f.n[2] * flat]), -1); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const c = Math.cos(o * tilt * DEG); const q = Math.sin(o * tilt * DEG);
  return [s, { at: f.p, axes: [add(mul(x0, c), mul(z0, q)), y, add(mul(z0, c), mul(x0, -q))] }];
}));
export const EYES = eyeAt(C, R0, 5.3, 24.3, { tilt: 0, k: 0.3, flat: 0.45 });
J.eye = { L: EYES.L.at, R: EYES.R.at };

const on = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const f = body(S); face(S, f); bud(S); arms(S); feet(S); tail(S);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

function body(S) {
  const f = field([-13.4, -12.6, 0.6], [13.4, 12.8, 31.6], 0.26); f.add(ell([11.2, 10.4, 7.8], [0, 0, 9.4])); f.add(ell(R0, C), 2.6); f.add(cone([0, 5, 9], [0.8, 10.0, 7.6], 4.4, 2.0), 2.4);
  for (const s of SIDES) { f.add(ell([3.0, 0.45, 2.3], EYES[s].at, EYES[s].axes), 0.8); }   // puffy lids
  S.surface('body', f, { tris: 3400, crease: 1.4, ao: 0.4, error: 0.03, whole: true, colour: 0.9, skin: on('body'), paint: (p, n, { cav, ridge }) => ({ m: 'green', s: 0.76 - 0.55 * cav + 0.1 * (ridge - 0.3) + 0.12 * n[2] - 0.2 * ss(9, 3, p[2]) + 0.05 * ss(4, -6, p[1]) * ss(6, 10, p[2]) }) });
  for (const o of [1, -1]) decal(S, `crease ${o}`, f, { pts: [[o * 4.6, -9, 15.6], [o * 6.8, -7, 15.3], [o * 8.6, -4, 15.8], [o * 9.4, -1, 16.8]], w: (t) => 0.24 * Math.sin(Math.PI * t) ** 0.6 + 0.02, seg: 12, across: 1, m: 'green', s: 0.2, lift: 0.06, skin: on('body') });
  decal(S, 'crease behind', f, { pts: [[-5.4, 8, 17.0], [-2.6, 9, 15.6], [0, 9.4, 15.2], [2.6, 9, 15.6], [5.4, 8, 17.0]], w: (t) => 0.24 * Math.sin(Math.PI * t) ** 0.6 + 0.02, seg: 14, across: 1, m: 'green', s: 0.22, lift: 0.06, skin: on('body') });
  return f;
}

function face(S, h) {
  const look = !!process.env.LOOK;
  for (const s of SIDES) {   // a dome of white on a flat lower lid, the pupil sitting on its edge
    const E = EYES[s]; const o = sideOf(s); const at = { place: placeAt(E.at, E.axes), ao: 0, occludes: false, skin: on(`eye${s}`) }; const box = [[-3.4, -2.2, -2.6], [3.4, 1.4, 3], 0.13]; const low = (k) => rbox([6, 5, 2], [0, 0, -0.75 + k - 2], 0.05);
    const put = (name, q, k, n, paint) => { const e = field(...box); e.add(q); e.sub(low(k)); S.surface(`${name} ${s}`, e, { ...at, tris: n, paint }); };
    put('rim', ell([2.75, 0.8, 1.9], [0, 0, 0]), 0, 380, () => ({ m: 'ink', s: 0.3 })); put('white', ell([2.42, 1.15, 1.56], [0, 0, 0]), 0.24, 360, (p) => ({ m: 'white', s: 0.95 - 0.3 * ss(0.7, 1.5, p[2]), glow: 0.08 })); put('pupil', ell([0.62, 0.5, 0.66], [-o * 0.35, -0.94, 0.0]), 0.22, 130, () => ({ m: 'red', s: 0.4 }));
    if (!look) lashes(S, h, s, E, 2.5, { r: 0.34, shut: 0.24, happy: 0.42 });
  }
  // the bill: broad and heavy, drooping, never quite shut
  const lip = (x, y) => 18.9 - 0.10 * (-9 - y) ** 1.25 * (y < -9 ? 1 : 0) - 0.018 * x * x; const lipOf = (F, k) => ({ lo: F.lo, hi: F.hi, d: (x, y, z) => k * (z - lip(x, Math.min(-9, y))) });
  const b = field([-6.6, -19, 13.4], [6.6, -5.4, 25.6], 0.17); b.add(ell([4.6, 4.4, 3.5], [0, -9.0, 21.0])); b.add(ell([4.9, 4.4, 2.2], [0, -13.6, 18.7]), 1.8); b.add(ell([3.6, 1.8, 1.2], [0, -16.6, 17.2]), 0.9); b.sub(lipOf(b, 1), 0.15); b.sub(ell([3.7, 6.4, 1.5], [0, -11.4, 18.1]), 0.2); b.sub(both(ell([0.4, 0.85, 0.7], [1.35, -11.6, 23.0])), 0.15);
  b.warp(b.lo, b.hi, (x, y, z) => 0.06 * Math.sin(x * 3.2 + Math.sin(y)) * ss(-9, -13, y) * (z > 19 ? 1 : 0.4));
  S.surface('bill', b, { tris: 1100, crease: 0.8, ao: 0.25, whole: true, skin: on('body'), paint: (p, n, { cav }) => (n[2] < -0.4 && p[1] > -16.4 && Math.abs(p[0]) < 4.2 ? { m: 'mouth', s: 0.25 } : { m: 'bill', s: 0.62 - 0.7 * cav + 0.3 * n[2] - 0.12 * ss(-14, -17, p[1]) }) });
  const l = field([-6, -17.6, 11], [6, -5.4, 20.4], 0.17); l.add(ell([4.0, 4.4, 2.6], [0, -9.0, 17.4])); l.add(ell([4.1, 4.0, 1.6], [0, -12.6, 15.9]), 1.4); l.sub({ lo: l.lo, hi: l.hi, d: (x, y, z) => -(z - lip(x, Math.min(-9, y)) + 0.5) }, 0.12); l.sub(ell([3.2, 6.0, 1.3], [0, -10.8, 17.4]), 0.2);
  S.surface('bill low', l, { tris: 700, crease: 0.7, ao: 0.25, whole: true, skin: on('jaw'), paint: (p, n) => (n[2] > 0.35 && Math.abs(p[0]) < 3.6 ? { m: 'mouth', s: 0.5 } : { m: 'under', s: 0.6 + 0.3 * n[2] }) });
  const t = field([-4.8, -13, 13.4], [4.8, -5, 22], 0.22); t.add(ell([3.8, 3.3, 2.7], [0, -8.7, 17.7])); S.surface('throat', t, { tris: 180, ao: 0, whole: true, skin: () => [['body', 0.5], ['jaw', 0.5]], paint: () => ({ m: 'mouth', s: 0.16 }) });
  const d = J.drool; S.sweep('drool', { pts: [[d[0], d[1], d[2] + 0.5], [d[0], d[1] - 0.2, d[2] - 1.6], [d[0], d[1] - 0.2, d[2] - 3.6], [d[0], d[1] - 0.1, d[2] - 5.6], [d[0], d[1], d[2] - 7.4]], seg: 20, sides: 10, up: [0, -1, 0], width: (u) => mix(0.62, 0.42, ss(0, 0.4, u)) + 1.0 * ss(0.5, 0.8, u) * Math.sqrt(Math.max(0, 1 - ss(0.8, 1.0, u) ** 1.6)) - 0.42 * ss(0.8, 1, u), whole: true, ao: 0, occludes: false, paint: ({ t: u, a }) => ({ m: 'drool', s: 0.55 + 0.35 * Math.max(0, Math.cos(a - 2.2)) + 0.1 * u, glow: 0.12 }), skin: on('drool') });
}

/** The bud on its crown: a ribbed scallop, cushion-thick, tipped back a little. */
function bud(S) {
  const f = field([-11.4, -7.4, -7], [11.4, 7.4, 15], 0.22); const N = 7; const ang = (x, z) => Math.atan2(x, z + 4.6) / 1.05; const ribs = (x, z) => Math.abs(Math.cos(ang(x, z) * N * Math.PI * 0.5));
  f.add(ell([9.6, 4.0, 6.6], [0, 0, 6.6])); f.add(cone([0, 0, 2.4], [0, 0, -1.4], 5.6, 4.6), 2.4);
  f.warp(f.lo, f.hi, (x, y, z) => (0.95 * ribs(x + 0.09, z) ** 0.7 - 0.5) * ss(-2, 5, z));
  const tip = 12 * DEG; const place = placeAt(J.bud, [[1, 0, 0], [0, Math.cos(tip), -Math.sin(tip)], [0, Math.sin(tip), Math.cos(tip)]]);
  S.surface('bud', f, {
    tris: 3200, place, crease: 0.9, ao: 0.3, error: 0.02, whole: true, colour: 1.0, skin: (p) => { const k = ss(28.4, 32, p[2]); return [['bud1', 1 - k], ['bud2', k]]; },
    paint: (p, n, { cav }) => { const r = Math.hypot(p[0] * 0.8, p[2] + 2) / 13; const top = ss(0.62, 0.74, r + 0.035 * Math.cos(ang(p[0], p[2]) * N * Math.PI)); const front = ss(0.5, -0.4, n[1]); return { m: 'shell', s: 0.42 + 0.36 * top * (0.35 + 0.65 * front) + 0.12 * n[2] * front - 0.34 * ss(0.4, 0.05, ribs(p[0], p[2])) - 0.4 * cav + 0.08 * front }; },
  });
}

/** Its arms, up at the temples: soft wings with three fingers of feathers at the end. */
function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; const f = field(o > 0 ? [5.4, -6, 9.6] : [-17, -6, 9.6], o > 0 ? [17, 6.4, 33.4] : [-5.4, 6.4, 33.4], 0.22); const a = X([7.4, 0.8, 12.6]); const e = X([11.9, 0.2, 20.2]); const h = X([9.9, -1.4, 26.8]);
    f.add(cone(a, e, 1.7, 3.1)); f.add(cone(e, h, 3.1, 2.4), 1.6); for (const [x, y, z] of [[7.6, -3.0, 29.6], [8.6, -1.2, 31.2], [9.6, 1.0, 30.6]]) f.add(cone(X([9.5, -1.1 + y * 0.3, 27.2]), X([x - 0.4, y, z]), 1.45, 0.7), 0.3);
    f.warp(f.lo, f.hi, (x, y, z) => 0.12 * Math.sin(z * 2.0 + y * 0.8) * ss(17, 21, z) * ss(-1, 2, (Math.abs(x) - 10)));
    S.surface(`arm ${s}`, f, { tris: 1300, crease: 0.9, ao: 0.35, error: 0.03, whole: true, skin: (p) => { const q = ss(12.0, 15.4, p[2]) ; const g = ss(6.6, 9.6, Math.abs(p[0])); const w = Math.max(q, 0.0) * Math.max(g, ss(17, 20, p[2])); const k = ss(18.4, 22.8, p[2]); return [['body', 1 - w], [`wing${s}`, w * (1 - k)], [`wing2${s}`, w * k]]; }, paint: (p, n, { cav, ridge }) => ({ m: 'green', s: 0.8 - 0.5 * cav + 0.1 * (ridge - 0.3) + 0.12 * n[2] - 0.14 * ss(17, 12, p[2]) }) });
  }
}

function feet(S) {
  const { f, inWeb } = webFoot({ top: 4.8, W: 3.1, L: 5.4, r: 0.85 });
  for (const s of SIDES) { const t = sideOf(s) * 16 * DEG; S.surface(`foot ${s}`, f, { tris: 620, place: placeAt([J.ankle[s][0], J.ankle[s][1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]), crease: 0.5, ao: 0.3, whole: true, colour: 1.4, skin: (p) => { const w = ss(3.8, 2.2, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => (inWeb(p) ? { m: 'mint', s: 0.62 + 0.24 * n[2] } : { m: 'green', s: 0.56 - 0.5 * cav + 0.24 * n[2] }) }); }
}

/** The tail: one thick leaf, dark at the rim, out behind it to its left. */
function tail(S) {
  const f = field([-1.6, -8.4, -2.6], [16.4, 8.4, 2.6], 0.22);   // x along the leaf, y up it, z through it
  f.add(ell([7.0, 7.3, 1.7], [8.0, 0, 0])); f.add(cone([0, 0, 0], [4, 0, 0], 1.7, 2.0), 2.4); f.warp(f.lo, f.hi, (x, y, z) => { const a = Math.atan2(y, x - 8); return 0.22 * Math.sin(a * 13) * ss(4.6, 7, Math.hypot(x - 8, y)) + 0.16 * Math.cos((Math.abs(y) - (x - 2) * 0.7) * 2.6) * ss(1, 3, x) * ss(7, 4, Math.hypot(x - 8, y)) - 0.3 * ss(0.45, 0.1, Math.abs(y)) * ss(1, 3, x) * ss(14, 11, x); });
  const x = unit([0.56, 0.74, 0.32]); const z = across([0.8, -0.6, 0.05], x); const y = cross(z, x); const up = y[2] > 0 ? y : mul(y, -1);
  S.surface('tail', f, { tris: 1500, place: placeAt(add(J.tail[0], mul(x, -0.4)), [x, up, z], 1.0), crease: 0.7, ao: 0.3, error: 0.03, whole: true, colour: 1.2, skin: (p) => chainW('tail', 2, 'body', clamp(dot(sub(p, J.tail[0]), x) / 10), 1), paint: (p, n, { cav }) => { const r = Math.hypot((p[0] - 8) / 7, p[1] / 7.3); if (r > 0.95 && p[0] > 3) return { m: 'rim', s: 0.4 }; return { m: 'leaf', s: 0.56 - 0.7 * cav + 0.42 * ss(9.6, 2.6, p[0] + 1.3 * Math.sin(p[1] * 2.4) + 0.8 * Math.sin(p[1] * 5.1 + 1)) + 0.1 * Math.abs(n[2]) }; } });
}
/** The shut and the happy eye: dark lash lines lying on the lid, each on its own joint. */
function lashes(S, f, s, E, w, { shut = 0.42, happy = 0.45, r = 0.3, m = 'ink' } = {}) {
  const place = placeAt(E.at, E.axes); const on2 = (x, z) => snap(f, place.p([x, -0.5, z]), 0.05);
  const line = (name, z) => S.sweep(`${name} ${s}`, { pts: [-1, -0.55, 0, 0.55, 1].map((x) => on2(x * w, z(x))), seg: 12, sides: 6, up: mul(E.axes[1], -1), width: (t) => r * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: r * 0.6, ao: 0, occludes: false, paint: () => ({ m, s: 0.2 }), skin: () => [[`${name}${s}`, 1]] });
  line('shut', (x) => -w * shut * (1 - x * x)); line('happy', (x) => w * happy * (1 - x * x) - 0.3 * w);
}
/** A duck's foot in its own frame, the ground at z = 0: three toes with a web between them, on a short shank. The web is the field's thin part. */
function webFoot({ top = 4, W = 3.0, L = 5.0, r = 0.8 }) {
  const f = field([-W - 1.4, -L - 1.6, -0.5], [W + 1.4, 3, top + 1.2], 0.15); f.add(cone([0, 0.2, top], [0, 0, r], r * 1.15, r * 1.1)); f.add(ell([r * 1.6, r * 1.8, r], [0, -0.3, r * 0.9]), 0.5);
  const T = [[-W, -L * 0.82], [0, -L], [W, -L * 0.82]]; for (const [x, y] of T) f.add(cone([x * 0.14, -0.4, r], [x, y, r * 0.78], r, r * 0.74), 0.3);
  const web = { lo: [-W, -L, 0], hi: [W, 0, r * 1.5], d: (x, y, z) => { const a = Math.atan2(x, -y); const h = Math.hypot(x, y); const amax = Math.atan2(W, L * 0.82); const edge = L * (0.86 - 0.13 * Math.abs(Math.sin((a / amax) * Math.PI))); return Math.max(Math.abs(z - r * 0.62) - r * 0.34, h - edge, (Math.abs(a) - amax) * h) * 0.8; } }; f.add(web, 0.35); f.add(cone([0, 0.2, r * 0.8], [0, 1.7, r * 0.7], r * 0.7, r * 0.5), 0.3);
  const inWeb = (p) => { const h = Math.hypot(p[0], p[1]); const a = Math.atan2(p[0], -p[1]); const amax = Math.atan2(W, L * 0.82); const k = Math.abs(a) / amax; return p[1] < -1.2 && h > 1.8 && k > 0.16 && k < 0.84 && p[2] < r * 1.3; };
  return { f, inWeb };
}

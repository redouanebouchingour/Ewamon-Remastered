// Thornback Tenjin (Grass / Rock, the heavenly form): sculpted (src/sculpt.mjs), a sculpt of its own; the base stays a scad.
//
// From the sprite: a mountain of a bear grown out of dark bark, the plates of it parted by veins of gold; a calm bear's face, tan muzzle,
// pale eyes without pupils, round ears with gold inside; a mantle of pale leaves (sage at the edges, cream and peach down the
// middle) over the shoulders and one long train of them down the back that sweeps out to its left; antlers like boughs, gold at the tips
// and hung with white blossom; a gold halo with a grey stone set in its top; a glowing amber heart-stone in a rosette of leaves
// on the breast and another between the shoulders; big gold thorns on shoulders, forearms and shins, gold claws; loose leaves on the air.
// The stance is the game's: facing -Y, upright on short legs, the great forearms hanging before it.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { snap } from './raidori_tenjin.mjs';
import { crackLine } from './raikoni_majin.mjs';
import { SIDES, sideOf, skinBy } from './sunjaw.mjs';

const RAMPS = {
  bark: [[0, '#0e0703'], [0.2, '#2c1a0c'], [0.4, '#4e3118'], [0.6, '#744a24'], [0.8, '#a06c36'], [1, '#cc9654']],
  leaf: [[0, '#3c3c1c'], [0.2, '#74723c'], [0.4, '#b0ac5e'], [0.6, '#e0d884'], [0.8, '#fbeeb0'], [1, '#fffbe2']],
  peach: [[0, '#5a4420'], [0.22, '#a08444'], [0.42, '#e8ae58'], [0.62, '#ffb060'], [0.82, '#ffd08c'], [1, '#fff0cc']],
  gold: [[0, '#4a2404'], [0.22, '#8e560e'], [0.45, '#e08c14'], [0.68, '#ffb02a'], [0.86, '#ffd468'], [1, '#fff8d6']],
  vein: [[0, '#a86408'], [0.5, '#ffb41c'], [1, '#ffe67a']],
  amber: [[0, '#a84a04'], [0.35, '#f08a08'], [0.65, '#ffc81e'], [1, '#fff8b0']],
  tan: [[0, '#4e2c1c'], [0.35, '#a06c4c'], [0.65, '#d8a47c'], [0.88, '#f4d0a8'], [1, '#ffecd0']],
  petal: [[0, '#c88a60'], [0.5, '#ffdcb6'], [1, '#fff6e6']],
  stone: [[0, '#3c4232'], [0.5, '#7c866c'], [1, '#e8f0d8']],
  ink: [[0, '#080403'], [1, '#3a2418']],
  mouth: [[0, '#200808'], [1, '#94404a']],
  eye: [[0, '#f0d890'], [1, '#fffcec']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const STEP = { L: -0.7, R: 0.7 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.6, 10.0], chest: [0, 0.6, 15.6], head: [0, -3.4, 23.4],
  hip: legAt([4.6, 0.8, 9.4], 0), knee: legAt([8.0, -3.0, 6.8], 0.6), ankle: legAt([8.0, 0.4, 3.0], 1),
  shoulder: lr([8.4, 0.4, 20.8]), elbow: lr([13.0, 0.2, 15.6]), wrist: lr([12.8, -5.0, 10.8]),
  man: lr([4.8, -1.4, 23.6]), manB: [0, 4.6, 23.0], tuft: [0, -6.4, 28.4], halo: [0, -1.4, 29.6],
  train: [[0, 6.0, 17.6], [1.2, 8.2, 11.6], [3.6, 9.8, 6.4]], heart: [0, -7.0, 16.1], heartB: [0, 7.4, 20.0],
};
export const HEAD = { at: [0, -6.4, 25.2], pitch: 5, k: 1.36 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
J.jaw = headPlace.p([0, -0.8, -1.5]);
const EYE = [1.42, -2.62, 0.42];
J.eye = { L: headPlace.p(EYE), R: headPlace.p([-EYE[0], EYE[1], EYE[2]]) };
J.ear = { L: headPlace.p([2.3, -0.2, 2.0]), R: headPlace.p([-2.3, -0.2, 2.0]) };

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([6.8, 5.8, 5.4], [0, 0.6, 11.0])], ['chest', ell([7.6, 5.4, 5.6], [0, 0.4, 19.4])],
  ...SIDES.flatMap((s) => [
    [`arm${s}`, cone(add(J.shoulder[s], [sideOf(s) * 0.9, 0, 0]), J.elbow[s], 3.4, 2.9)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 3.1, 3.0)],
    [`leg${s}`, cone(J.hip[s], J.knee[s], 3.3, 2.9)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.7, 2.2)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -0.6]), add(J.ankle[s], [0, -3, -1.8]), 2.1, 2.0)],
  ]),
];
const bodyW = skinBy(BONES, 2.0);
const only = (re) => (p) => { const w = bodyW(p).filter(([j]) => re.test(j)); return w.length ? w : [['body', 1]]; };
const headW = () => [['head', 1]];

/** Bark: the plane parted into rounded plates. 0 in the seams, 1 on a plate's crown. */
const h3 = (x, y, z, k) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 53.3) * 43758.5453; return s - Math.floor(s); };
export function bark(x, y, z, size = 3.0) {
  const [a, b, c] = [x / size, y / size, z / (size * 1.35)]; const [i, j, k] = [Math.floor(a), Math.floor(b), Math.floor(c)]; let d1 = 9; let d2 = 9;
  for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) { const [p, q, r] = [i + u, j + v, k + w]; const d = Math.hypot(p + 0.15 + 0.7 * h3(p, q, r, 1) - a, q + 0.15 + 0.7 * h3(p, q, r, 2) - b, r + 0.15 + 0.7 * h3(p, q, r, 3) - c); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return ss(0, 0.42, d2 - d1);
}
const barkPaint = (p, n, { cav, ridge }) => { const b = bark(...p); const grain = Math.sin(p[2] * 2.1 + 2.2 * Math.sin(p[0] * 1.3 + p[1])); return { m: 'bark', s: 0.24 + 0.42 * b - 0.6 * cav + 0.2 * (ridge - 0.2) + 0.18 * n[2] + 0.05 * grain + 0.06 * ss(0, -0.9, n[1]) }; };

export function build() {
  const S = sculpture(RAMPS);
  const R = rng(6262);
  const jit = (a) => (R() * 2 - 1) * a;
  const t = trunk(S); const l = legs(S);
  veins(S, t, l); feet(S); paws(S); thorns(S, t, l); head(S); antlers(S, jit); mantle(S, t, jit); train(S, jit); hearts(S, t); halo(S); loose(S);
  return S.finish({ aoGain: 0.75, lift: 0.15, cull: 0.004 });
}

function trunk(S) {
  const f = field([-17.6, -10, 5.4], [17.6, 7.4, 26.4], 0.3);
  f.add(ell([7.2, 6.0, 6.6], [0, 0.4, 12.4])); f.add(ell([7.6, 5.2, 5.4], [0, 0.4, 19.6]), 2.6); f.add(cone([0, 0, 21.4], [0, -4.0, 24.0], 4.4, 3.4), 2);
  for (const s of SIDES) {
    const a = J.shoulder[s]; const b = J.elbow[s]; const w = J.wrist[s]; const o = sideOf(s); const y = unit(sub(w, b)); const z = across([o, 0, 0.4], y);
    f.add(ell([3.9, 4.0, 4.0], add(a, [o * 0.8, 0, 0.4])), 0.5); f.add(cone(a, b, 3.2, 2.7), 1.0);
    f.add(cone(b, w, 2.7, 2.9), 0.6); f.add(ell([3.3, 3.9, 3.1], add(lerp3(b, w, 0.5), mul(z, 0.5)), [cross(y, z), y, z]), 0.8);
  }
  f.warp([-17.6, -10, 5.4], [17.6, 7.4, 26.4], (x, y, z) => 0.62 * bark(x, y, z) - 0.42);
  S.surface('trunk', f, { tris: 3700, crease: 0.9, ao: 0.4, whole: true, error: 0.05, skin: only(/^(body|chest|arm|fore)/), paint: barkPaint });
  return f;
}

function legs(S) {
  const f = field([-12.6, -8, 1.4], [12.6, 6.2, 12.6], 0.28); f.add(ell([6.0, 4.6, 3.4], [0, 0.6, 9.6]));
  for (const s of SIDES) { const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; f.add(cone(h, k, 3.4, 3.0), 1.2); f.add(cone(k, a, 2.8, 2.4), 0.8); f.add(cone(a, add(a, [0, -0.4, -1.2]), 2.4, 2.5), 0.8); }
  f.warp([-12.6, -8, 1.4], [12.6, 6.2, 12.6], (x, y, z) => 0.55 * bark(x, y, z, 2.7) - 0.36);
  S.surface('legs', f, { tris: 1500, crease: 0.9, ao: 0.5, error: 0.05, skin: only(/^(body|leg|shin|foot)/), paint: barkPaint });
  return f;
}

function veins(S, t, l) {
  const tw = only(/^(body|chest|arm|fore)/); const lw = only(/^(body|leg|shin)/); const V = (n, f, pts, w, sk) => crackLine(S, `vein ${n}`, f, pts, w, sk, null, 0.4, 'vein');
  const front = [[[-3.6, 13.4], [-2.6, 11.4], [-0.6, 10.2], [0.4, 8.4], [-0.6, 7.0]], [[-0.6, 10.2], [2.0, 9.6], [3.6, 7.8]], [[3.4, 13.6], [4.2, 11.8], [5.8, 10.6]], [[-4.4, 18.4], [-5.6, 16.4], [-5.2, 14.2], [-6.4, 12.4]], [[4.6, 18.6], [5.6, 17.0], [5.0, 15.0]], [[-2.4, 21.4], [-3.6, 20.2], [-3.2, 18.8]]];
  front.forEach((L, i) => V(`f${i}`, t, L.map(([x, z]) => [x, -6.6, z]), 0.24, tw));
  for (const s of SIDES) {
    const o = sideOf(s); const e = J.elbow[s]; const w = J.wrist[s]; const q = (k, x, y, z) => add(lerp3(e, w, k), [o * x, y, z]);
    V(`arm ${s} a`, t, [[o * 9.6, -4.0, 22.6], [o * 10.6, -4.4, 20.4], [o * 9.8, -4.0, 18.6], [o * 11.4, -3.8, 17.0], [o * 11.8, -4.6, 15.0]], 0.26, tw); V(`arm ${s} b`, t, [q(-0.1, 3.2, -1, 1.6), q(0.2, 3.4, -1.4, 0.4), q(0.45, 3.0, -1.6, 1.4), q(0.75, 3.2, -1.2, 0.2), q(1.0, 2.6, -1.4, 0.8)], 0.28, tw);
    V(`arm ${s} c`, t, [q(0.45, 3.0, -1.6, 1.4), q(0.55, 1.0, -2.6, 2.6), q(0.75, -0.6, -2.8, 2.4), q(0.95, -0.8, -3.0, 1.6)], 0.22, tw); V(`arm ${s} d`, t, [q(0.1, 2.8, 2.4, 1.0), q(0.35, 3.2, 2.0, -0.6), q(0.7, 2.6, 2.4, -1.6)], 0.22, tw);
    const k = J.knee[s]; V(`leg ${s} a`, l, [[k[0] - o * 1.6, k[1] - 2.8, 8.8], [k[0] - o * 0.4, k[1] - 3.0, 7.4], [k[0] - o * 1.0, k[1] - 3.0, 6.0], [k[0] + o * 0.5, k[1] - 2.6, 4.8], [k[0], k[1] - 1.6, 3.2]], 0.26, lw); V(`leg ${s} b`, l, [[k[0] - o * 0.4, k[1] - 3.0, 7.4], [k[0] + o * 1.4, k[1] - 2.6, 7.8], [k[0] + o * 2.6, k[1] - 1.4, 7.0]], 0.2, lw); V(`leg ${s} c`, l, [[k[0] + o * 0.6, 4, 8.4], [k[0] - o * 0.4, 3.8, 6.6], [k[0] + o * 0.6, 3.6, 4.6]], 0.22, lw);
  }
}

/** Gold claws and the thing they grow from share a frame: x across, -y ahead. */
function feet(S) {
  const f = field([-4.4, -7.4, -0.6], [4.4, 4.2, 5], 0.22); f.add(cone([0, 0.3, 3.4], [0, 0.2, 1.8], 2.3, 2.4)); f.add(ell([3.0, 3.3, 1.9], [0, -1.5, 1.7]), 1.0);
  const T = [-2.1, -0.7, 0.7, 2.1]; for (const o of T) f.add(ell([0.98, 1.5, 1.2], [o, -4.1 + Math.abs(o) * 0.28, 1.1]), 0.14); f.warp([-4.4, -7.4, 0.4], [4.4, 4.2, 5], (x, y, z) => 0.4 * bark(x, y, z, 2.2) - 0.26); f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.25);
  const c = field([-3.6, -8.4, -0.3], [3.6, -4, 2.8], 0.15); for (const o of T) { const y = -5.0 + Math.abs(o) * 0.28; c.add(cone([o, y, 1.4], [o * 1.06, y - 1.2, 1.1], 0.66, 0.5), 0.1); c.add(cone([o * 1.06, y - 1.2, 1.1], [o * 1.08, y - 2.3, 0.15], 0.5, 0.06), 0.12); }
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 18 * DEG; const place = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], 1.06); const skin = (p) => { const w = ss(4.6, 2.6, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; };
    S.surface(`foot ${s}`, f, { tris: 560, place, skin, crease: 0.7, ao: 0.5, paint: barkPaint }); S.surface(`toe claws ${s}`, c, { tris: 240, place, skin, ao: 0.2, paint: (p, n) => ({ m: 'gold', s: 0.5 + 0.22 * n[2] + 0.16 * ss(-5.4, -7, p[1]) }) });
  }
}

function paws(S) {
  // hanging, half curled: y along the arm, z the back of the paw
  const f = field([-4, -3, -3.4], [4, 5.4, 3], 0.2); f.add(cone([0, -1.4, 0], [0, 0.8, 0], 2.0, 2.2)); f.add(ell([2.6, 2.3, 1.75], [0, 1.6, 0]), 0.8);
  const T = [-1.9, -0.65, 0.65, 1.9]; for (const x of T) f.add(ell([0.92, 1.4, 1.1], [x, 3.3 - Math.abs(x) * 0.25, -0.2]), 0.14); f.add(ell([0.9, 1.4, 0.95], [2.6, 1.2, -0.8], [unit([1, 0.5, 0]), unit([-0.5, 1, 0]), [0, 0, 1]]), 0.3); f.warp([-4, -1, -3], [4, 5, 3], (x, y, z) => 0.36 * bark(x + 9, y, z, 2.2) - 0.24);
  const c = field([-4.4, 2, -4.6], [4.8, 7.4, 1.6], 0.15); for (const x of T) { const y = 4.2 - Math.abs(x) * 0.25; c.add(cone([x, y, -0.1], [x * 1.06, y + 0.9, -0.6], 0.64, 0.52), 0.1); c.add(cone([x * 1.06, y + 0.9, -0.6], [x * 1.05, y + 1.3, -1.9], 0.52, 0.06), 0.14); } c.add(cone([3.3, 2.2, -1.0], [3.7, 3.4, -2.2], 0.55, 0.06));
  for (const s of SIDES) {
    const o = sideOf(s); const w = J.wrist[s]; const y = unit(add(unit(sub(w, J.elbow[s])), [-o * 0.1, 0, -0.25])); const z = across([o * 0.5, -1, 0.3], y); const x = mul(cross(y, z), o); const place = placeAt(w, [x, y, z], 1.24); const hand = () => [[`hand${s}`, 1]];
    S.surface(`paw ${s}`, f, { tris: 640, place, crease: 0.6, ao: 0.5, whole: true, skin: (p) => { const h = ss(-1.8, 0.8, dot(sub(p, w), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, paint: barkPaint }); S.surface(`claws ${s}`, c, { tris: 260, place, skin: hand, ao: 0.2, paint: (p, n) => ({ m: 'gold', s: 0.5 + 0.2 * n[2] + 0.2 * ss(4.8, 6.2, p[1]) }) });
  }
}

/** A gold thorn standing off the bark, a little hooked. */
function thorn(S, name, f, p, dir, L, r, skin) {
  const q = snap(f, p, -0.35); const d = unit(dir);
  S.sweep(name, { pts: [q, add(q, mul(d, L * 0.5)), add(add(q, mul(d, L)), [0, 0, L * 0.12])], seg: 5, sides: 6, up: across([0, 0, 1], d), caps: false, width: (t) => r * (1 - t) ** 0.85 + 0.02, bump: (t, a) => 0.04 * Math.sin(t * 30 + a), ao: 0.5, paint: ({ t, n }) => ({ m: 'gold', s: 0.3 + 0.42 * ss(0, 0.5, t) + 0.2 * n[2] }), skin });
}
function thorns(S, t, l) {
  const tw = only(/^(body|chest|arm|fore)/); const lw = only(/^(leg|shin)/);
  for (const s of SIDES) {
    const o = sideOf(s); const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const q = (k, v) => add(lerp3(e, w, k), v); const one = (p) => () => tw(p);
    const T = [['s0', add(a, [o * 2.2, -1.2, 3.6]), [o * 0.7, -0.2, 1], 5.0, 1.35], ['s1', add(a, [o * 4.4, -1.6, 1.0]), [o * 1, -0.2, 0.35], 3.8, 1.1], ['s2', add(a, [o * 2.6, 2.4, 3.0]), [o * 0.6, 0.8, 0.8], 3.6, 1.1], ['s3', add(a, [o * 0.6, 3.8, 1.2]), [o * 0.2, 1, 0.5], 2.8, 0.95],
      ['f0', q(0.02, [o * 3.0, 0.4, 1.6]), [o * 1, 0.2, 0.9], 4.4, 1.2], ['f1', q(0.34, [o * 3.4, -0.4, 1.0]), [o * 1, -0.2, 0.55], 4.0, 1.15], ['f2', q(0.68, [o * 3.2, -0.6, 0.6]), [o * 1, -0.3, 0.2], 3.2, 1.0], ['f3', q(0.4, [o * 0.6, -2.4, 2.8]), [o * 0.35, -0.9, 0.7], 3.0, 1.05], ['f4', q(0.25, [o * 2.0, 2.8, 0.4]), [o * 0.7, 0.9, 0.2], 2.8, 0.95]];
    for (const [n, p, d, L, r] of T) thorn(S, `thorn ${s} ${n}`, t, p, d, L, r, one(snap(t, p)));
    const k = J.knee[s]; for (const [n, p, d, L, r] of [['l0', add(k, [o * 0.4, -3.0, 0.8]), [o * 0.25, -1, 0.5], 3.0, 1.05], ['l1', add(k, [o * 2.8, -0.8, 0.4]), [o * 1, -0.2, 0.4], 2.8, 0.95]]) thorn(S, `thorn ${s} ${n}`, l, p, d, L, r, () => lw(p));
  }
}

/** The eyes' axes: the inner corner a little low: stern, not angry. */
function tiltEye() { const x = unit([0.88, 0.4, 0.26]); const y = across([0.38, -0.92, 0], x); return [x, y, cross(x, y)]; }

function head(S) {
  const at = { place: headPlace, whole: true, skin: headW }; const M = both; const f = field([-4.6, -6, -3.4], [4.6, 3.8, 4.2], 0.13);
  f.add(ell([3.0, 2.9, 2.55], [0, 0.2, 0.5])); f.add(M(ell([1.6, 1.9, 1.7], [2.2, -0.6, -0.8])), 1.0); f.add(ell([1.65, 1.8, 1.2], [0, -3.0, -0.75]), 0.45); f.add(cone([0, -1.7, 1.2], [0, -3.7, 0.0], 0.95, 0.75), 0.7);
  f.add(M(cone([0.55, -2.75, 1.05], [2.2, -2.1, 1.5], 0.45, 0.6)), 0.4); f.add(M(cone([2.2, -2.1, 1.5], [3.0, -0.8, 1.7], 0.6, 0.4)), 0.4); f.add(ell([0.78, 0.5, 0.48], [0, -4.6, -0.1]), 0.15);
  f.sub(M(ell([0.9, 0.7, 0.32], [EYE[0], -2.9, EYE[2]], tiltEye())), 0.14); f.sub(cone([0, -4.95, -0.5], [0, -4.6, -1.5], 0.08, 0.08), 0.15); f.sub(rbox([4.4, 5, 1.2], [0, -4.4, -3.0], 0.1), 0.14); f.sub(M(cone([0.3, -3.2, 1.3], [0.35, -2.0, 2.2], 0.08, 0.08)), 0.22);
  // brushed fur: ridges running back off the face
  f.warp([-4.6, -6, -3.4], [4.6, 3.8, 4.2], (x, y, z) => (y > -2.6 ? 0.1 * Math.sin(Math.atan2(z - 0.2, Math.abs(x)) * 13 + y * 1.4) * ss(-2.6, -1.2, y) : 0));
  S.surface('head', f, {
    ...at, tris: 2550, crease: 0.55, error: 0.022, colour: 1.2,
    paint: (p, n, { cav, ridge }) => {
      const T = tiltEye(); const q = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; const e = Math.hypot(dot(T[0], q) / 1.0, dot(T[1], q) / 1.4, dot(T[2], q) / 0.42); if (e < 1) return { m: 'ink', s: 0.3 };
      if (p[1] < -4.45 && p[2] > -0.5 && Math.hypot(p[0] / 0.82, (p[2] + 0.1) / 0.5) < 1.05) return { m: 'ink', s: 0.35 + 0.6 * ss(0.3, 0.9, n[2]) }; if (p[2] < -1.55 && n[2] < -0.6 && p[1] < -0.8) return { m: 'mouth', s: 0.4 };
      if (Math.hypot(p[0] / 1.95, (p[1] + 3.7) / 1.95, (p[2] + 0.75) / 1.42) < 1) return { m: 'tan', s: 0.76 - 0.8 * cav + 0.16 * n[2] - 0.2 * ss(-0.8, -1.6, p[2]) };
      return { m: 'bark', s: 0.6 - 0.9 * cav + 0.34 * (ridge - 0.2) + 0.14 * n[2] - 0.25 * ss(1.6, 1, e) };
    },
  });
  const j = field([-3.2, -5, -4], [3.2, 1.6, -1], 0.14); j.add(cone([0, -0.4, -2.3], [0, -3.4, -2.35], 1.35, 0.95)); j.add(M(cone([1.9, 0, -1.9], [0.9, -3.4, -2.0], 0.8, 0.55)), 0.4); j.sub(rbox([4, 5, 1.0], [0, -3, -0.82], 0.1), 0.08); j.sub(cone([0, -0.8, -1.75], [0, -3.4, -1.8], 0.75, 0.5), 0.15);
  S.surface('jaw', j, { place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 380, crease: 0.5, paint: (p, n, { cav }) => (n[2] > 0.45 && Math.abs(p[0]) < 0.95 && p[1] > -3.7 ? { m: 'mouth', s: 0.6 } : p[1] < -1.8 ? { m: 'tan', s: 0.5 - 0.6 * cav } : { m: 'bark', s: 0.5 - 0.6 * cav }) });
  const t = field([-1.6, -4.8, -2.9], [1.6, -2.4, -1.3], 0.09); for (const [x, y, L, r] of [[0.95, -3.85, 0.62, 0.2]]) t.add(M(cone([x, y, -1.6], [x, y, -1.6 - L], r, 0.04))); S.surface('fangs', t, { ...at, tris: 60, ao: 0.2, paint: () => ({ m: 'petal', s: 0.95 }) });
  for (const s of SIDES) {
    const o = sideOf(s); const e = field([0.3, -3.8, -0.6], [2.6, -1.4, 1.5], 0.07); e.add(ell([0.78, 0.42, 0.26], [EYE[0], EYE[1], EYE[2]], tiltEye())); S.surface(`eye ${s}`, e, { place: o > 0 ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 90, ao: 0, paint: () => ({ m: 'eye', s: 0.9, glow: 0.6 }) });
    const g = field([-1.7, -1.2, -1.6], [1.7, 1.2, 1.8], 0.14); g.add(ell([1.2, 0.6, 1.25], [0, 0, 0])); g.sub(ell([0.8, 0.6, 0.85], [0, -0.55, -0.05]), 0.18); const y = unit([-o * 0.35, 1, 0.05]); const z = across([o * 0.5, 0, 1], y);
    S.surface(`ear ${s}`, g, { place: placeAt(J.ear[s], [cross(y, z), y, z], 1.42), tris: 240, skin: () => [[`ear${s}`, 1]], ao: 0.4, whole: true, paint: (p) => (Math.hypot(p[0] / 0.62, p[2] / 0.68) < 1 && p[1] < 0 ? { m: 'gold', s: 0.5 - 0.3 * ss(1, 0, Math.hypot(p[0], p[2])) } : { m: 'bark', s: 0.62 }) });
  }
  // gold over the brow and the cheeks
  const V = (n, pts, w) => crackLine(S, `vein h${n}`, f, pts, w, headW, headPlace, 0.4, 'vein');
  for (const o of [1, -1]) { V(`${o}a`, [[o * 0.45, -3, 0.95], [o * 0.7, -2.8, 1.7], [o * 1.3, -2.0, 2.4]], 0.13); V(`${o}b`, [[o * 2.0, -3, 0.1], [o * 2.6, -2.4, -0.4], [o * 2.7, -2.0, -1.2], [o * 3.2, -1.6, -1.8]], 0.13); V(`${o}c`, [[o * 2.6, -2.4, -0.4], [o * 3.2, -1.4, 0.0], [o * 3.6, -0.4, -0.3]], 0.1); }
}

function antlers(S, jit) {
  const flower = (name, at, r, skin) => {
    const n = unit([at[0] * 0.03, -1, 0.35]); const u = across([0, 0, 1], n); const v = cross(n, u); const a0 = jit(1);
    for (let k = 0; k < 5; k++) { const a = a0 + (k / 5) * Math.PI * 2; const d = unit(add(add(mul(u, Math.cos(a)), mul(v, Math.sin(a))), mul(n, 0.22))); S.sweep(`petal ${name}.${k}`, { pts: [add(at, mul(d, 0.05 * r)), add(at, mul(d, 0.6 * r)), add(at, mul(d, 1.15 * r))], seg: 2, sides: 4, caps: false, up: n, width: (t) => 0.52 * r * Math.sin(Math.PI * clamp(0.14 + 0.74 * t)) ** 0.7, thick: 0.1, ao: 0.1, paint: ({ t }) => ({ m: 'petal', s: 0.35 + 0.65 * ss(0, 0.35, t) }), skin }); }
    S.sweep(`pistil ${name}`, { pts: [add(at, mul(n, 0.02)), add(at, mul(n, 0.26 * r))], seg: 1, sides: 5, up: u, width: () => 0.26 * r, ao: 0, paint: () => ({ m: 'peach', s: 0.6 }), skin });
  };
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const skin = headW;
    const bough = (name, pts, r0, r1, seg, tip = 0.66) => S.sweep(`bough ${s} ${name}`, { pts: pts.map(X), seg, sides: 6, up: [0, -1, 0.2], width: (t) => mix(r0, r1, t ** 0.8), bump: (t, a) => 0.1 * Math.sin(t * 17 + a * 2) + 0.06 * Math.sin(a * 3), ao: 0.4, paint: ({ t, n, a }) => (t > tip ? { m: 'gold', s: 0.36 + 0.4 * ss(tip, 1, t) + 0.14 * n[2] } : { m: 'bark', s: 0.52 + 0.2 * n[2] + 0.07 * Math.sin(a * 3 + t * 20) }), skin });
    const jx = jit(0.4);
    bough('beam', [[1.8, -5.4, 27.6], [4.0, -5.0, 29.8], [7.4, -4.4, 31.0], [10.2, -3.8, 32.8], [11.8, -3.4, 35.4], [12.0 + jx, -3.2, 38.0]], 1.25, 0.16, 18, 0.8);
    bough('brow', [[3.0, -5.2, 28.9], [3.2, -5.6, 31.0], [3.9, -5.8, 33.2]], 0.7, 0.12, 6, 0.55); bough('t1', [[6.0, -4.6, 30.6], [6.4, -4.6, 33.0], [5.6, -4.6, 35.4], [6.2, -4.6, 37.4]], 0.85, 0.13, 9); bough('t1b', [[6.3, -4.6, 33.2], [7.6, -4.4, 35.4], [8.8, -4.2, 38.8 + jx]], 0.6, 0.12, 7, 0.5);
    bough('t2', [[8.6, -4.2, 31.6], [11.2, -4.4, 31.0], [14.2, -4.4, 32.4]], 0.72, 0.12, 7, 0.55); bough('t3', [[5.6, -4.8, 30.4], [8.6, -5.2, 29.2], [11.4, -5.2, 29.4]], 0.7, 0.12, 7, 0.55); bough('t4', [[11.2, -3.6, 34.0], [13.4, -3.4, 35.2], [14.8, -3.2, 36.8]], 0.55, 0.11, 6, 0.45);
    [[6.2, -4.9, 37.7, 1.35], [8.9, -4.5, 39.1 + jx, 1.4], [14.5, -4.7, 32.6, 1.45], [15.0, -3.5, 37.0, 1.1], [11.6, -5.5, 29.5, 0.95], [6.6, -5.6, 31.0, 1.1], [12.1 + jx, -3.5, 38.3, 1.0]].forEach(([x, y, z, r], i) => flower(`${s}${i}`, [o * x, y, z], r, skin));
  }
}

/** One leaf: a pointed blade, its margins sage, its heart cream or peach, a broken midrib. */
export function leaf(S, name, { root, tip, W, bow = [0, 0, 0], face, skin, m = 'leaf', tone = 0, seg = 6, ao = 0.55, hue = 0 }) {
  S.sweep(name, {
    pts: [root, add(lerp3(root, tip, 0.33), mul(bow, 0.9)), add(lerp3(root, tip, 0.68), mul(bow, 0.8)), tip], seg, sides: 6, up: face, round: 0.3, caps: false, ao,
    width: (t) => W * Math.sin(Math.PI * clamp(0.12 + 0.88 * t)) ** 0.72 + 0.01, thick: (t) => 0.24 * W * (1 - 0.7 * t),
    paint: ({ t, side: x, top }) => { const c = 1 - Math.abs(x); const rib = Math.abs(x) < 0.12 && t < 0.8 && Math.sin(t * 24) > -0.2 ? 0.16 : 0; return { m, s: 0.36 + 0.46 * ss(0.12, 0.75, c) * ss(0.0, 0.35, t) + 0.1 * t - rib - (top < -0.2 ? 0.22 : 0) + tone + hue }; }, skin,
  });
}

function mantle(S, t, jit) {
  // over the shoulders in three rows, open at the breast for the stone
  const rows = [[22.6, 17, 7.6, 1.9, 0.12], [24.4, 17, 7.0, 1.8, 0.3], [26.0, 14, 6.0, 1.6, 0.6]];
  rows.forEach(([z, n, L, W, lift], r) => { for (let i = 0; i < n; i++) {
    const a = mix(-1.12, Math.PI + 1.12, i / (n - 1)) + jit(0.06); const dirx = Math.cos(a); const diry = Math.sin(a);   // from the left breast round the back to the right
    const q = add(snap(t, [dirx * [8.6, 6.6, 5.0][r], [-0.4, -1.4, -2.2][r] + diry * [5.6, 4.8, 4.2][r], z], 0.2), [0, 0, 0]); const g = t.grad(...q);
    const d = unit([dirx * (0.62 + lift * 0.5) + jit(0.1), diry * (0.5 + lift * 0.4) - 0.1, -1 + 0.35 * lift]); const tip = add(q, mul(d, L * (1 + jit(0.12)))); const s = q[0] > 0 ? 'manL' : 'manR'; const back = ss(0.55, 0.95, diry);
    leaf(S, `mantle ${r}.${i}`, { root: sub(q, mul(d, 0.5)), tip, W: W * (1 + jit(0.12)), bow: add(mul(g, 0.9), [0, 0, 0.7]), face: across(add(g, [dirx * 0.5, diry * 0.5, 0.3]), d), m: (i * 7 + r * 3) % 5 < 2 ? 'peach' : 'leaf', tone: jit(0.07), skin: (p, { t: u }) => { const k = ss(0.05, 0.6, u) * 0.8; return [['chest', 1 - k], [s, k * (1 - back)], ['manB', k * back]]; } });
    if (r < 2 && i % 2 === 0) leaf(S, `mantle in ${r}.${i}`, { root: q, tip: add(q, mul(unit(add(d, mul(g, 0.35))), L * 0.72)), W: W * 0.8, bow: add(mul(g, 0.9), [0, 0, 0.8]), face: across(g, d), m: 'leaf', tone: 0.06, seg: 5, skin: (p, { t: u }) => { const k = ss(0.05, 0.6, u) * 0.8; return [['chest', 1 - k], [s, k * (1 - back)], ['manB', k * back]]; } });
  } });
  // a ruff at the jaw and the tuft between the antlers
  for (const o of [1, -1]) for (const [i, [x, y, z, dx, dz, L]] of [[3.7, -5.0, 26.6, 1, -0.05, 4.4], [3.9, -5.0, 25.2, 0.85, -0.55, 5.4], [3.7, -5.4, 23.8, 0.6, -0.95, 5.8], [2.8, -6.0, 22.4, 0.3, -1, 5.2], [3.3, -3.4, 27.8, 0.9, 0.25, 4.6]].entries()) { const d = unit([o * dx, -0.05 + 0.1 * i * 0.2, dz]); leaf(S, `ruff ${o}.${i}`, { root: [o * x, y, z], tip: add([o * x, y, z], mul(d, L)), W: 1.25, bow: [o * 0.4, -0.7, 0.3], face: across([o * 0.4, -1, 0.35], d), m: i % 2 ? 'peach' : 'leaf', tone: jit(0.06), skin: (p, { t: u }) => { const k = ss(0.1, 0.7, u); return [['head', 1 - k], [o > 0 ? 'manL' : 'manR', k * 0.5], ['head', k * 0.5]]; } }); }
  for (const [i, [x, y, z, dx, dy, dz, L]] of [[0, -8.4, 28.0, 0.05, 0.25, 1, 5.2], [1.0, -7.8, 28.2, 0.45, 0.4, 1, 5.0], [-1.0, -7.8, 28.2, -0.45, 0.4, 1, 4.8], [0.4, -6.8, 28.8, 0.25, 0.8, 1, 5.4], [-0.6, -6.6, 28.8, -0.3, 0.9, 0.9, 5.2], [1.6, -6.2, 28.2, 0.8, 0.9, 0.6, 4.8], [-1.6, -6.2, 28.2, -0.8, 0.9, 0.6, 4.8], [0, -5.0, 28.6, 0, 1, 0.3, 5.0], [1.2, -4.6, 28.0, 0.5, 1, -0.1, 5.0], [-1.2, -4.6, 28.0, -0.5, 1, -0.1, 5.0], [0, -3.2, 27.6, 0, 1, -0.7, 6.6], [2.0, -3.4, 27.0, 0.6, 1, -0.6, 6.2], [-2.0, -3.4, 27.0, -0.6, 1, -0.6, 6.2], [1.0, -2.6, 26.4, 0.3, 1, -1, 6.4], [-1.0, -2.6, 26.4, -0.3, 1, -1, 6.4]].entries()) { const d = unit([dx, dy, dz]); leaf(S, `tuft ${i}`, { root: [x, y, z], tip: add([x, y, z], mul(d, L)), W: i > 9 ? 1.7 : 1.2, bow: [dx * 0.4, i > 9 ? 0.5 : -0.5, 0.45], face: across(i > 9 ? [dx, 0.6, 1] : [0, -1, 0.7], d), m: i % 3 === 1 ? 'peach' : 'leaf', tone: jit(0.06) + 0.04, skin: (p, { t: u }) => { const k = ss(0.05, 0.6, u); return [['head', 1 - k], ['tuft', k]]; } }); }
}

/** The train: leaves lapping from the shoulders to the ground, wider and longer as it falls, swept out to its left at the hem. */
function train(S, jit) {
  const mid = [[0, 5.0, 23.0], [0, 7.0, 18.6], [0.6, 8.0, 14.4], [1.6, 8.8, 10.6], [3.2, 9.6, 7.2], [5.4, 10.2, 4.6]]; const at = (u) => spline(mid, u); const half = (u) => spline1([4.2, 6.0, 6.8, 7.4, 7.8, 7.6], u);
  const W = (u) => { const x = u * 3.3 - 0.35; const nm = ['chest', 'train1', 'train2', 'train3']; const i = clamp(Math.floor(x), 0, 3); const f = i < 3 ? ss(0, 1, x - i) : 0; return i < 3 ? [[nm[i], 1 - f], [nm[i + 1], f]] : [[nm[3], 1]]; };
  // the dark of the leaves beneath
  S.sweep('train lining', { pts: mid.map(([x, y, z]) => [x, y - 0.9, z]), seg: 12, sides: 14, up: [0, 1, 0.3], width: (t) => half(t) * 0.92, thick: (t) => mix(2.2, 0.9, t), round: 0.8, ao: 0.6, bump: (t, a) => 0.05 * Math.sin(a * 9), paint: ({ t, a }) => ({ m: 'leaf', s: 0.26 + 0.08 * Math.sin(a * 9 + t * 6) }), skin: (p, { t }) => W(t) });
  const rows = [[0.0, 6, 6.2, 1.5], [0.17, 7, 6.6, 1.6], [0.34, 8, 6.8, 1.7], [0.51, 8, 7.0, 1.75], [0.68, 9, 7.0, 1.8], [0.84, 9, 7.4, 1.8], [0.98, 7, 7.6, 1.7]];
  rows.forEach(([u, n, L, w], r) => { for (let i = 0; i < n; i++) {
    const v = ((i + (r % 2) * 0.5) / (n - 0.5)) * 2 - 1 + jit(0.05); const c = at(u); const next = unit(sub(at(Math.min(1, u + 0.12)), at(u - 0.02))); const nrm = unit([v * 0.7, 1, 0.35]);
    const root = add(c, [v * half(u), 0.6 - 1.7 * v * v, 0.5 * Math.abs(v) + jit(0.3)]); const hem = ss(0.55, 1, u); const d = unit(add(next, [v * 0.32 + 0.5 * hem * (0.4 + 0.6 * ss(-0.6, 1, v)), 0.16 + 0.1 * hem, 0.25 * hem])); const len = L * (1 + jit(0.1)) * (1 + 0.45 * hem * ss(0.2, 1, v));
    let tip = add(root, mul(d, len)); if (tip[2] < 0.5) tip = [tip[0], tip[1] + (0.5 - tip[2]) * 0.6, 0.5 + 0.35 * Math.abs(jit(1))];
    leaf(S, `train ${r}.${i}`, { root, tip, W: w * (1 + jit(0.12)), bow: add(mul(nrm, 0.7 - 0.3 * hem), [0, 0, -0.5 * hem]), face: across(nrm, d), m: (i * 5 + r * 7) % 4 === 1 ? 'peach' : 'leaf', tone: jit(0.08), seg: r > 4 ? 7 : 6, skin: (p, { t }) => W(Math.min(1, u + 0.16 * t)) });
  } });
  // where the back's leaves come round under the arms and hang at the thighs
  for (const o of [1, -1]) for (const [i, [x, y, z, L]] of [[5.4, -4.6, 12.8, 5.4], [4.4, -5.4, 11.0, 4.6], [6.4, -2.6, 13.2, 6.0]].entries()) { const d = unit([o * 0.12, -0.2, -1]); leaf(S, `apron ${o}.${i}`, { root: [o * x, y, z], tip: add([o * x, y, z], mul(d, L)), W: 1.25, bow: [o * 0.3, -0.8, 0], face: across([o * 0.3, -1, 0.1], d), m: 'leaf', tone: jit(0.05), skin: () => [['body', 1]] }); }
}

/** The amber heart: a glowing drop pointed above and below, in a rosette of leaves. */
function hearts(S, t) {
  const f = field([-3.6, -1.8, -4.4], [3.6, 1.8, 4.4], 0.2); f.add({ lo: [-3.4, -1.6, -4.2], hi: [3.4, 1.6, 4.2], d: (x, y, z) => { const q = Math.abs(z) / 3.5; const r = 2.8 * Math.max(0, 1 - q ** 1.9) ** 0.75; return (Math.hypot(x, y * 1.9) - r) * 0.7; } });
  for (const [name, at, dir, joint] of [['heart', J.heart, -1, 'heart'], ['heart back', J.heartB, 1, 'heartB']]) {
    const c = dir < 0 ? snap(t, at, 0.3) : [0, 8.6, 19.4]; const n = unit([0, dir, dir < 0 ? 0.12 : 0.3]); const up = across([0, 0, 1], n); const x = mul(cross(up, n), 1); const place = placeAt(c, [x, mul(n, -1), up], 0.98); const skin = () => [[joint, 1]];
    S.surface(name, f, { tris: 560, place, ao: 0, colour: 1.6, skin, paint: (p) => { const r = Math.hypot(p[0] / 2.4, p[2] / 3.2); const hl = Math.hypot((p[0] + 0.8) / 0.5, (p[2] - 1.35) / 0.42); return { m: 'amber', s: hl < 1 ? 1 : 0.98 - 0.86 * ss(0.12, 0.95, r), glow: 0.5 - 0.25 * r }; } });
    const base = () => [['chest', 1]]; const pt = (a, r, k) => add(c, add(add(mul(x, Math.cos(a) * r * 0.86), mul(up, Math.sin(a) * r * (Math.abs(Math.sin(a)) > 0.9 ? 1.06 : 0.98))), mul(n, k)));
    S.sweep(`${name} rim`, { pts: Array.from({ length: 21 }, (_, k) => pt(Math.PI / 2 + (k / 20) * Math.PI * 2.004, 3.42, 0.1)), seg: 24, sides: 4, caps: false, up: n, width: () => 0.42, thick: 0.5, ao: 0.2, paint: ({ side: q }) => ({ m: 'leaf', s: 0.5 + 0.2 * q }), skin: base });
    for (let i = 0; i < 9; i++) { const a = Math.PI / 2 + ((i + 0.5) / 9) * Math.PI * 2; const r0 = pt(a, 2.8, -0.2); const d = unit(add(sub(pt(a, 5, 0), pt(a, 2, 0)), add(mul(n, 0.9), [0, 0, 0.35]))); leaf(S, `${name} leaf ${i}`, { root: r0, tip: add(r0, mul(d, 3.7 + (i % 2) * 0.6)), W: 1.05, bow: mul(n, 0.35), face: across(n, d), m: 'leaf', tone: -0.1, ao: 0.4, seg: 4, skin: base }); }
  }
}

function halo(S) {
  const c = J.halo; const R = 6.2; const w = () => [['halo', 1]];
  S.sweep('halo', { pts: Array.from({ length: 25 }, (_, k) => { const a = Math.PI / 2 + (k / 24) * Math.PI * 2.004; return [c[0] + R * Math.cos(a), c[1], c[2] + R * Math.sin(a)]; }), seg: 36, sides: 6, caps: false, occludes: false, ao: 0.1, up: [0, -1, 0], width: () => 0.55, thick: 0.42, paint: ({ side: x, top }) => ({ m: 'gold', s: 0.6 + 0.24 * top + 0.12 * x, glow: 0.12 }), skin: w });
  const at = [c[0], c[1], c[2] + R + 0.1]; const g = field([-2, -1.2, -2], [2, 1.2, 2], 0.15); g.add({ lo: [-1.7, -0.6, -1.7], hi: [1.7, 0.6, 1.7], d: (x, y, z) => { const a = Math.atan2(z, x); const s = Math.PI / 4; const r = Math.hypot(x, z) * Math.cos(((a % s) + s) % s - s / 2); return Math.max(r - 1.42, Math.abs(y) - 0.55); } }); g.sub(ell([1.0, 0.5, 1.0], [0, -0.55, 0]), 0.05); g.sub(ell([1.0, 0.5, 1.0], [0, 0.55, 0]), 0.05);
  S.surface('halo setting', g, { tris: 340, place: placeAt(at, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0.2, skin: w, paint: (p, n, { ridge }) => ({ m: 'gold', s: 0.5 + 0.2 * n[2] + 0.4 * (ridge - 0.2) }) });
  const b = field([-1.2, -1, -1.2], [1.2, 1, 1.2], 0.16); b.add(ell([0.95, 0.72, 0.95], [0, 0, 0])); S.surface('halo stone', b, { tris: 180, place: placeAt(at, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0, colour: 2, skin: w, paint: (p, n) => ({ m: 'stone', s: dot(n, unit([-0.5, -0.65, 0.55])) > 0.88 || dot(n, unit([0.5, 0.65, 0.55])) > 0.9 ? 1 : 0.42 + 0.2 * n[2], glow: 0.08 }) });
}

/** Loose leaves on the air at its left, two flocks of them. */
function loose(S) {
  [[13.6, -2, 27.4, 0.6], [15.8, 1, 24.6, 0.3], [14.8, 3, 21.4, -0.2], [17.2, 2, 18.4, 1.2], [-15.4, -3, 21.4, 0.4], [16.6, 6, 9.2, 1.4], [-14.6, 1, 26.6, 0.9]].forEach(([x, y, z, a], i) => { const d = unit([Math.cos(a), 0.2, Math.sin(a)]); const c = [x, y, z]; leaf(S, `loose ${i}`, { root: sub(c, mul(d, 1.1)), tip: add(c, mul(d, 1.2)), W: 0.62, bow: [0, -0.3, 0.3], face: across([0.2, -1, 0.5], d), m: i % 3 ? 'leaf' : 'peach', tone: 0.1, ao: 0, seg: 5, skin: () => [[`loose${(i % 2) + 1}`, 1]] }); });
}

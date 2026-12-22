// Berkest (second stage, between Fennorange and Clementar): a fennec trickster who juggles oranges without touching them. Sculpted.
//
// From the sprite: a lean fennec on wide, bent legs, both hands out at its sides, palms up; a sharp cream-masked face, half-shut red-brown
// eyes, a long grin with one tooth showing; tall ears, orange inside, a green line and cream down along the inner edge, brown behind; the
// crimson fez with the green star; a green and red checked scarf wound twice, one end flying to its left, the long one out past its right
// hip; a short green waistcoat edged in gold and red, a gold diamond on the back, its tails showing under a chequered belt; orange wraps
// round the wrists; a great sandy brush of a tail curling up on its left; three oranges with leaves hanging in the air, two over the right
// hand and one over the left, and arcs of green and orange light round them.
// The stance is the game's: facing -Y on both feet.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, kit, leaf, onto, pushMesh, sideOf, skinBy, snap, vein, wrap } from './lib/kit.mjs';

const RAMPS = {
  fur: [[0, '#5c2c0e'], [0.25, '#a4602a'], [0.48, '#c67e36'], [0.7, '#e09c4a'], [0.88, '#f2b464'], [1, '#ffd694']],
  cream: [[0, '#a87040'], [0.4, '#f0bc84'], [0.75, '#ffdeb0'], [1, '#fff4e0']],
  orange: [[0, '#7c2404'], [0.3, '#cc4c06'], [0.58, '#fa7c10'], [0.82, '#ff9c34'], [1, '#ffd08a']],
  green: [[0, '#0c2c12'], [0.4, '#22662c'], [0.75, '#4c9a3a'], [1, '#9ccc60']],
  leaf: [[0, '#12340e'], [0.4, '#33701e'], [0.75, '#66a432'], [1, '#b4d868']],
  olive: [[0, '#3c4410'], [0.5, '#7c8c30'], [1, '#b4bc58']],
  fez: [[0, '#38040c'], [0.35, '#740c1c'], [0.65, '#a81c2c'], [1, '#dc5050']],
  red: [[0, '#4c0c10'], [0.5, '#a42c2c'], [1, '#dc6450']],
  ink: [[0, '#0c0504'], [0.6, '#26120e'], [1, '#6a4a40']],
  eye: [[0, '#1c0406'], [0.35, '#6c1418'], [0.7, '#b83c34'], [1, '#f0906c']],
  white: [[0, '#b08c8c'], [0.5, '#f0dcd4'], [1, '#ffffff']],
  mouth: [[0, '#38080c'], [0.5, '#98303a'], [1, '#f08a80']],
  back: [[0, '#3c200c'], [0.5, '#8a5a34'], [1, '#c89868']],
  cloth: [[0, '#0a2814'], [0.35, '#1a5a30'], [0.65, '#2e8a48'], [1, '#6cc474']],
  gold: [[0, '#7a3c0a'], [0.4, '#d08a1c'], [0.7, '#ffc03c'], [1, '#ffe894']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const LR = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const TAIL = [[0.8, 3.0, 11.8], [5.0, 6.2, 9.2], [10.4, 7.8, 7.9], [15.2, 7.4, 9.8], [17.4, 6.6, 14.4], [16.8, 6.0, 18.0], [17.4, 5.8, 20.2], [20.0, 5.6, 21.4]];
export const TAIL_JOINTS = 5; const TAIL_R = [1.4, 2.7, 3.9, 4.3, 3.8, 2.8, 1.6, 0.08];
const tailAt = (u) => spline(TAIL, u);
export const FRUIT = [[-13.4, -3.4, 29.6], [-13.0, -4.6, 21.8], [13.0, -3.6, 25.2]];
export const J = {
  body: [0, 0.3, 12.4], chest: [0, 0.2, 16.6], head: [0, -0.5, 22.4],
  hip: LR([2.7, 0.3, 11.6]), knee: { L: [6.0, -2.4, 7.6], R: [-6.0, -2.8, 7.6] }, ankle: { L: [6.4, 1.2, 2.7], R: [-6.8, 0.6, 2.7] },
  shoulder: LR([3.8, -0.1, 20.0]), elbow: LR([7.7, -0.2, 16.0]), wrist: LR([11.0, -3.8, 17.2]),
  scarf: [[2.6, -2.6, 21.0], [6.8, -2.2, 20.6]], sash: [[-3.2, 1.4, 17.6], [-6.6, 0.6, 12.6]], fez: [0, -0.4, 29.7], tassel: [2.7, -1.2, 34.9],
  jaw: [0, -3.6, 24.0], ear: LR([3.2, 0.5, 29.4]), earTip: LR([7.4, 1.0, 36.2]), fruit: FRUIT, swirl: LR([13.2, -4, 25.4]), flapF: [0, -3.4, 13.8], flapB: [0, 3.4, 13.8],
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92)),
};
// the head, cut along the lips into a skull and a jaw
export const HC = [0, -0.9, 26.4];
const HEAD = field([-8.4, -11.4, 20.6], [8.4, 5, 31.6], 0.15);
HEAD.add(ell([5.0, 4.6, 4.3], HC)); HEAD.add(ell([4.5, 3.9, 2.9], [0, -1.4, 24.6]), 1.4); HEAD.add(cone([0, -3.6, 25.0], [0, -8.6, 24.5], 2.35, 0.95), 1.4); HEAD.add(cone([0, -3.6, 27.6], [0, -7.4, 25.5], 1.2, 0.6), 1.2);
HEAD.add(cone([0, -3.4, 23.7], [0, -7.9, 23.35], 2.0, 0.78), 0.5);                                                 // the lower jaw
HEAD.add(both(cone([1.1, -5.2, 27.1], [4.0, -3.2, 28.4], 0.5, 0.8)), 0.7);                                    // a sly brow
for (const [a, b, r] of [[[4.0, -0.8, 25.8], [7.4, 0.4, 26.6], 1.3], [[4.0, -1.0, 24.6], [7.2, 0.2, 24.2], 1.25], [[3.4, -1.2, 23.6], [5.6, -0.2, 22.0], 1.1]]) HEAD.add(both(cone(a, b, r, 0.1)), 0.45);   // tufted cheeks
const EYE = [2.55, -4.55, 26.55];
const face = (x, z, k = 0) => onto(HEAD, [x, -11, z], [0, 1, 0], k);
export const EYES = Object.fromEntries(SIDES.map((s) => { const p = face(sideOf(s) * EYE[0], EYE[2], -0.1); const g = HEAD.grad(...p, 1.2); const y = mul(unit([g[0] * 0.95, g[1], g[2] * 0.15]), -1); const z = across([0, 0, 1], y); return [s, { at: p, axes: [cross(y, z), y, z], yaw: Math.atan2(-y[0], y[1]) / DEG, pitch: Math.asin(z[1]) / DEG }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at };
const lip = (x, y) => 23.75 + 0.2 * Math.max(0, y + 8.6) * ss(-8.6, -4, y); const YB = -4.0;
const G = field(HEAD.lo, HEAD.hi, HEAD.h); G.v.set(HEAD.v); const maw = [cone([0, -4.6, 24.0], [0, -7.9, 23.8], 1.55, 0.62)];
HEAD.sub({ lo: [-6, -11.4, 20.6], hi: [6, YB, 25.4], d: (x, y, z) => Math.max(z - lip(x, y), y - YB, Math.abs(x) - 3.4) * 0.96 }, 0.08); HEAD.sub(maw, 0.12);

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([3.9, 3.3, 3.0], [0, 0.3, 12.4])], ['chest', ell([3.9, 3.0, 3.8], [0, 0, 18.0])],
  ...SIDES.flatMap((s) => [[`arm${s}`, cone(J.shoulder[s], J.elbow[s], 1.35, 1.15)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.15, 1.0)], [`leg${s}`, cone(J.hip[s], J.knee[s], 2.5, 1.7)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 1.6, 1.1)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -0.6]), add(J.ankle[s], [0, -3.2, -1.6]), 1.2, 1.1)]]),
];
const near = skinBy(BONES, 1.3); const only = (re) => (p) => { const w = near(p).filter(([j]) => re.test(j)); return w.length ? w : [['body', 1]]; };
const one = (j) => () => [[j, 1]];
const torso = only(/^(body|chest)/);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS);
  body(S, K); for (const s of SIDES) { leg(S, s); arm(S, s); ear(S, s); } head(S); features(S); fez(S); scarf(S); tail(S); fruits(S); swirls(S);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.003 });
}

function body(S, K) {
  const f = field([-6.6, -5, 9], [6.6, 5, 23.6], 0.2);
  f.add(ell([3.9, 3.2, 2.9], [0, 0.3, 12.4])); f.add(ell([3.9, 3.0, 3.5], [0, 0.1, 18.4]), 2.2); f.add(cone([0, 0.2, 13], [0, 0.1, 18], 2.9, 3.0), 1); f.add(cone([0, 0, 20], [0, -0.7, 23], 2.3, 2.0), 1);
  f.add(both(ell([1.5, 1.5, 1.4], [3.5, -0.1, 19.9])), 0.8); for (const s of SIDES) f.add(cone(J.hip[s], lerp3(J.hip[s], J.knee[s], 0.4), 2.5, 2.2), 1.1);
  const pale = (p) => p[1] < 0 && Math.abs(p[0]) < 1.9 - 0.02 * (p[2] - 14) ** 2 * 0.3;
  S.surface('body', f, { tris: 1700, crease: 1.0, ao: 0.4, whole: true, colour: 1.4, skin: only(/^(body|chest|leg)/), paint: (p, n, { cav }) => ({ m: pale(p) ? 'cream' : 'fur', s: (pale(p) ? 0.72 : 0.68) - 0.4 * cav + 0.14 * n[2] - 0.1 * ss(0.2, 1, n[1]) }) });
  // the waistcoat: the body's own shape pushed out, open in front, cut out round the arms, gold along every edge and red inside that
  const cut = (x, y, z) => Math.max(14.2 - z, z - 20.7 - 0.12 * Math.max(0, y), y < 0 ? 1.35 + 0.16 * Math.max(0, z - 17) - Math.abs(x) : -3, 1.75 - Math.hypot((Math.abs(x) - 4.6) / 1.0, y / 1.15, (z - 19.4) / 1.2));
  const v = field(f.lo, f.hi, 0.17); for (let i = 0, z = 0; z < v.n[2]; z++) for (let y = 0; y < v.n[1]; y++) for (let x = 0; x < v.n[0]; x++, i++) v.v[i] = f.at(v.lo[0] + x * v.h, v.lo[1] + y * v.h, v.lo[2] + z * v.h) - 0.42;
  v.and({ d: cut }, 0.12);
  S.surface('waistcoat', v, { tris: 1800, crease: 0.9, ao: 0.45, colour: 2.4, error: 0.02, skin: torso, paint: (p, n, { cav }) => { const e = -cut(...p); return e < 0.42 ? { m: 'gold', s: 0.62 + 0.14 * n[2] - 0.3 * cav } : e < 0.85 && p[2] > 14.7 ? { m: 'red', s: 0.5 + 0.1 * n[2] } : { m: 'cloth', s: 0.52 + 0.16 * n[2] - 0.6 * cav + 0.06 * Math.sin(p[2] * 2.2 + Math.abs(p[0]) * 1.4) }; } });
  // a diamond of gold stitches on the back, three little buttons in front
  const V = []; const T = []; const q = 0.5;
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { if (Math.abs(i) + Math.abs(j) > 4 || (i + j) % 2) continue; const o = V.length; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = snap(v, [(i + a * 0.46) * q * 1.05, 3.6, 17.6 + (j + b * 0.46) * q]); const n = v.grad(...p, 0.4); V.push({ p: add(p, mul(n, 0.07)), n, m: 'gold', s: 0.72, ao: 0.2, skin: torso(p) }); } T.push(o, o + 2, o + 1, o, o + 3, o + 2); }
  pushMesh(S, 'diamond', V, T, 0.2);
  // the chequered belt, and the waistcoat's tails under it
  checks(S, 'belt', 30, 4, (i, j) => { const a = (i / 30) * Math.PI * 2; const b = 0.35 * Math.sin((j / 4) * Math.PI); const n = [Math.sin(a), -Math.cos(a), 0]; return { p: [Math.sin(a) * (4.05 + b), 0.25 - Math.cos(a) * (3.35 + b), 12.9 + (j / 4) * 1.9], n }; }, one('body'), (i, j) => ((i + j) % 2 ? ['gold', 0.66] : i % 4 < 2 ? ['red', 0.5] : ['cloth', 0.4]), { back: false });
  for (const [n, a0, a1, L, jn] of [['L', 24, 84, 3.6, 'flapF'], ['R', -84, -24, 3.6, 'flapF'], ['BL', 98, 178, 3.2, 'flapB'], ['BR', -178, -98, 3.2, 'flapB']]) {
    K.sheet(`tail of the waistcoat ${n}`, { nu: 14, nv: 10, tris: 260, error: 0.01, colour: 2, ao: 0.4, rim: 0, whole: true, out: (p) => [p[0], p[1], 0.2], thick: () => 0.3,
      at: (u, w) => { const a = mix(a0, a1, u) * DEG; const t = w * (0.72 + 0.28 * (1 - Math.abs(u * 2 - 1))); const r = 0.15 + 1.5 * t; return [Math.sin(a) * (4.0 + r), 0.25 - Math.cos(a) * (3.3 + r), 13.3 - L * t]; },
      paint: ({ u, v: w, back }) => (w > 0.8 || u < 0.1 || u > 0.9 ? { m: 'gold', s: 0.62 } : w > 0.66 ? { m: 'red', s: 0.5 } : { m: 'cloth', s: back ? 0.2 : 0.5 + 0.1 * Math.sin(u * 9) }),
      skin: (p) => { const d = ss(13, 9.8, p[2]); const s = p[0] > 0 ? 'L' : 'R'; return [['body', 1 - d], [jn, d * 0.6], [`leg${s}`, d * 0.4]]; } });
  }
}

function leg(S, s) {
  const k = sideOf(s); const [h, kn, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const t = k * 26 * DEG; const dir = [Math.sin(t), -Math.cos(t), 0]; const sd = [Math.cos(t), Math.sin(t), 0];
  const f = field([Math.min(k * 0.3, k * 11), -7.4, -0.5], [Math.max(k * 0.3, k * 11), 4.4, 14.4], 0.19);
  f.add(cone(h, lerp3(h, kn, 0.45), 2.5, 2.5)); f.add(cone(lerp3(h, kn, 0.45), kn, 2.45, 1.75), 0.8); f.add(cone(kn, lerp3(kn, a, 0.45), 1.7, 1.5), 0.6); f.add(cone(lerp3(kn, a, 0.45), a, 1.45, 1.05), 0.6);
  f.add(ell([1.45, 2.9, 1.15], add([a[0], a[1], 1.15], mul(dir, 1.5)), [sd, mul(dir, -1), [0, 0, 1]]), 0.9);
  for (const i of [-1, 0, 1]) f.add(ell([0.68, 1.25, 0.8], add(add([a[0], a[1], 0.84], mul(dir, 3.8 - Math.abs(i) * 0.4)), mul(sd, i * 0.98)), [sd, mul(dir, -1), [0, 0, 1]]), 0.12);
  f.sub(rbox([14, 9, 3], [0, 0, -3], 0.05), 0.15);
  S.surface(`leg ${s}`, f, { tris: 1050, crease: 0.8, ao: 0.3, skin: only(new RegExp(`^(body|leg|shin|foot)${s}?$`)), paint: (p, n, { cav }) => ({ m: 'fur', s: 0.7 + 0.14 * n[2] - 0.6 * cav - 0.1 * ss(0.2, 1, n[1]) }) });
}

function arm(S, s) {
  const k = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const y = unit(add(unit(sub(w, e)), [k * 0.25, -0.35, -0.05])); const z = across([k * 0.1, 0.1, -1], y); const x = mul(cross(y, z), k);   // z the back of the hand: down; x the thumb's side, forwards
  const f = field([0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 4.6), [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 4.6), 0.16); const at = (q) => add(w, add(add(mul(x, q[0]), mul(y, q[1])), mul(z, q[2]))); const C = (p, q, ra, rb, b) => f.add(cone(at(p), at(q), ra, rb), b);
  f.add(cone(a, lerp3(a, e, 0.5), 1.5, 1.4)); f.add(cone(lerp3(a, e, 0.5), e, 1.4, 1.15), 0.4); f.add(cone(e, lerp3(e, w, 0.4), 1.2, 1.25), 0.4); f.add(cone(lerp3(e, w, 0.4), w, 1.25, 0.9), 0.4);
  f.add(ell([1.3, 1.25, 0.72], at([0, 1.2, -0.05]), [x, y, z]), 0.5);
  for (const [i, l] of [[-0.98, 0.85], [-0.32, 1], [0.36, 1], [1.0, 0.88]]) { C([i, 1.9, 0], [i * 1.35, 1.9 + 1.35 * l, -0.35], 0.48, 0.44, 0.1); C([i * 1.35, 1.9 + 1.35 * l, -0.35], [i * 1.45, 1.9 + 1.75 * l, -1.7], 0.44, 0.3, 0.06); }
  C([1.0, 0.5, -0.2], [2.0, 0.9, -0.9], 0.52, 0.45, 0.15); C([2.0, 0.9, -0.9], [2.1, 1.2, -1.9], 0.45, 0.28, 0.06);
  S.surface(`arm ${s}`, f, { tris: 1250, crease: 0.7, ao: 0.35, whole: true, colour: 1.2, skin: (p) => { const h = ss(-0.6, 0.5, dot(sub(p, w), y)); if (h > 0.02) return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; const sh = ss(1.5, -0.6, dot(sub(p, a), unit(sub(e, a)))) * 0.5; const v = near(p).filter(([j]) => j === `arm${s}` || j === `fore${s}`); const t = v.reduce((q, r) => q + r[1], 0) || 1; return [['chest', sh], ...(v.length ? v : [[`arm${s}`, 1]]).map(([j, q]) => [j, (q / t) * (1 - sh)])]; }, paint: (p, n, { cav }) => (dot(sub(p, w), y) > 1.8 && dot(n, z) < -0.2 ? { m: 'back', s: 0.5 - 0.4 * cav } : { m: 'fur', s: 0.74 + 0.14 * n[2] - 0.75 * cav }) });
  const q = wrap(3, 0.12, 'orange'); S.sweep(`wrist wrap ${s}`, { pts: [lerp3(e, w, 0.62), lerp3(e, w, 0.84), at([0, 0.35, 0]), at([0, 0.9, 0])], seg: 12, ...q, sides: 14, up: mul(z, -1), width: (t) => mix(1.24, 1.32, t), thick: (t) => mix(1.22, 0.98, t), caps: false, whole: true, skin: (p, { t }) => { const h = ss(0.4, 0.8, t); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; } });
}

/** Where the cream mask ends, by how far off the middle. */
const maskTop = (x) => spline1([25.3, 25.6, 25.4, 25.0, 25.4, 26.8, 27.4], clamp(Math.abs(x) / 7.2));
function head(S) {
  const paintIn = (p) => (G.at(...p) < -0.24 && p[1] < YB + 0.3 && p[2] < 25.6 ? { m: 'mouth', s: 0.34 } : null);
  S.surface('head', HEAD, { tris: 2500, crease: 0.9, ao: 0.35, error: 0.03, colour: 1.4, whole: true, skin: one('head'), paint: (p, n, { cav }) => paintIn(p) ?? (p[2] < maskTop(p[0]) - 0.5 && p[1] < 0.3 ? { m: 'cream', s: 0.7 } : { m: 'fur', s: 0.78 - 0.5 * cav + 0.1 * n[2] - 0.14 * ss(0.1, 1, n[1]) }) });
  const g = field(HEAD.lo, HEAD.hi, HEAD.h); for (let i = 0; i < g.v.length; i++) g.v[i] = HEAD.v[i] - 0.13;
  g.and({ d: (x, y, z) => Math.max((z - maskTop(x)) * 0.8, y - 0.9 - 0.3 * Math.sin(z * 3)) }, 0.08);
  S.surface('mask', g, { tris: 1300, crease: 0.8, ao: 0.32, error: 0.02, whole: true, skin: one('head'), paint: (p, n, { cav }) => paintIn(p) ?? { m: 'cream', s: 0.74 - 0.5 * cav + 0.1 * n[2] } });
  const j = field([-4.6, -10.6, 20.8], [4.6, -2.4, 25.6], 0.14); for (let z = 0, i = 0; z < j.n[2]; z++) for (let y = 0; y < j.n[1]; y++) for (let x = 0; x < j.n[0]; x++, i++) j.v[i] = G.at(j.lo[0] + x * j.h, j.lo[1] + y * j.h, j.lo[2] + z * j.h) - 0.1;
  j.and({ d: (x, y, z) => Math.max(z - lip(x, y) + 0.04, y - YB - 0.8, Math.abs(x) - 3.4) }, 0.12); j.sub(maw, 0.12);
  S.surface('jaw', j, { tris: 620, crease: 0.6, ao: 0.35, whole: true, skin: one('jaw'), paint: (p, n, { cav }) => (G.at(...p) < -0.22 ? { m: 'mouth', s: 0.3 } : { m: 'cream', s: 0.66 - 0.5 * cav + 0.1 * n[2] }) });
  S.sweep('tongue', { pts: [[0, -4.4, 23.1], [0, -6.2, 23.4], [0, -7.7, 23.25]], seg: 5, sides: 7, up: [0, 0, 1], whole: true, ao: 0.2, width: (t) => 1.05 * Math.sqrt(1 - 0.9 * t ** 3), thick: 0.28, paint: () => ({ m: 'mouth', s: 0.85 }), skin: one('jaw') });
  for (const [x, y, L, r] of [[1.12, -7.7, 0.8, 0.24], [-1.12, -7.7, 0.8, 0.24], [0.5, -8.7, 0.42, 0.15], [-0.5, -8.7, 0.42, 0.15]]) S.sweep(`tooth ${x}`, { pts: [[x, y, lip(x, y) + 0.3], [x * 1.04, y - 0.12, lip(x, y) - L * 0.5], [x * 1.05, y - 0.08, lip(x, y) - L]], seg: 2, sides: 5, up: [0, -1, 0], caps: false, whole: true, ao: 0.1, width: (t) => r * (1 - t ** 1.5) + 0.02, paint: () => ({ m: 'white', s: 1 }), skin: one('head') });
}

function features(S) {
  const line = (name, joint, pts, w, m = 'ink', t0 = 0.4) => S.sweep(name, { pts, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => w * (t0 + (1 - t0) * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s: m === 'ink' ? 0.3 : 0.8 }), skin: one(joint) });
  const look = !!process.env.LOOK; const ER = [1.45, 1.35];
  for (const s of SIDES) {
    const E = EYES[s]; const pl = placeAt(E.at, E.axes); const k = sideOf(s); const lid = (x) => 0.62 + 0.3 * x;
    const e = field([-1.8, -0.9, -1.8], [1.8, 0.9, 1.8], 0.075); e.add(ell([ER[0], 0.5, ER[1]], [0, 0, 0])); e.and({ d: (x, y, z) => (z - lid(x * k) - 0.2) * 0.95 }, 0.15);
    S.surface(`eye ${s}`, e, {
      tris: 520, place: pl, ao: 0, occludes: false, colour: 3, error: 0.01, skin: one(`eye${s}`),
      paint: (p) => {
        const x = p[0] * k; const z = p[2]; const r = Math.hypot(x / ER[0], z / ER[1]); if (r > 0.92 || z > lid(x) - 0.12) return { m: 'ink', s: 0.15 };
        const ix = x + 0.16; const i = Math.hypot(ix / 0.78, (z + 0.02) / 1.15); if (Math.hypot((p[0] + 0.24 + 0.16 * k) / 0.24, (z - 0.12) / 0.24) < 1) return { m: 'white', s: 1, glow: 0.3 };
        if (i < 1) return { m: 'eye', s: i > 0.86 ? 0.05 : Math.hypot(ix / 0.34, (z + 0.05) / 0.62) < 1 ? 0.02 : 0.42 + 0.5 * ss(0.1, -0.9, z), glow: 0.08 }; return { m: 'white', s: 0.96 - 0.3 * ss(0, 0.8, z) };
      },
    });
    const at = (x, z) => pl.p([x, -0.48 + 0.12 * x * x, z]);
    if (!look) { line(`shut ${s}`, `shut${s}`, [[-1.25, 0.1], [-0.7, -0.4], [0, -0.55], [0.7, -0.35], [1.25, 0.15]].map(([x, z]) => at(x, z)), 0.2); line(`happy ${s}`, `happy${s}`, [[-1.25, -0.5], [-0.7, 0.3], [0, 0.6], [0.7, 0.3], [1.25, -0.5]].map(([x, z]) => at(x, z)), 0.22); }
    line(`brow ${s}`, 'head', [[1.5, 28.0], [2.5, 28.9], [3.5, 29.2]].map(([x, z]) => face(x * k, z, 0.06)), 0.34, 'cream', 0.3);
    // the grin runs back along the muzzle and curls up into the cheek
    line(`grin ${s}`, 'head', [[0.5, -8.9], [1.5, -7.6], [2.3, -6.0], [2.9, -4.6], [3.5, -4.0]].map(([x, y], i) => { const p = snap(G, [x * k, y, lip(x, y) + [0.02, 0.02, 0.04, 0.2, 0.7][i]]); return add(p, mul(G.grad(...p, 0.4), 0.16)); }), 0.15);
  }
  const n = field([-1.3, -11, 23.6], [1.3, -8, 26.4], 0.08); n.add(ell([0.8, 0.62, 0.58], [0, -9.45, 25.1])); n.add(ell([0.36, 0.42, 0.36], [0, -9.45, 24.65]), 0.3);
  S.surface('nose', n, { tris: 220, ao: 0, skin: one('head'), paint: (p) => ({ m: 'ink', s: Math.hypot(p[0] + 0.25, (p[2] - 25.4) * 1.8) < 0.22 ? 1 : 0.35 }) });
}

/** An ear: a tall cup, orange inside, cream down and a green line along its inner side, brown behind. */
function ear(S, s) {
  const k = sideOf(s); const X = (p) => [p[0] * k, p[1], p[2]]; const r = J.ear.L; const D = unit([0.52, 0.06, 0.85]); const B1 = across([0.3, -1, 0], D); let B0 = cross(B1, D); if (B0[0] < 0) B0 = mul(B0, -1); const L = 12.6;
  const at = (t, x = 0, y = 0) => add(add(add(r, mul(D, t)), mul(B0, x)), mul(B1, y)); const bas = [B0, B1, D];
  const f = field([0.8, -4, 27], [14.4, 4.6, 41.4], 0.19); const flat = (q) => ({ lo: q.lo, hi: q.hi, d: (x, y, z) => q.d(x, 0.8 + (y - 0.8) * 1.7, z) / 1.3 });
  f.add(cone(at(-0.8), at(1.8), 1.4, 1.9)); f.add(ell([3.0, 1.35, 5.6], at(5.0, 0.1), bas), 1.2); f.add(flat(cone(at(6.5, 0.2), at(L, 0.4), 2.7, 0.12)), 1.2);
  f.sub(ell([2.3, 1.15, 5.2], at(5.2, 0.1, 1.3), bas), 0.25); f.sub(cone(at(7.4, 0.2, 1.15), at(L * 0.9, 0.4, 0.7), 1.15, 0.15), 0.35);
  S.surface(`ear ${s}`, f, {
    tris: 1300, place: k > 0 ? null : placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]), crease: 0.9, ao: 0.38, colour: 2, error: 0.022, whole: true,
    skin: (p) => { const q = dot(sub(X(p), r), D); const a = ss(-0.2, 2.6, q); const b = ss(6, 10.5, q); return [['head', 1 - a], [`ear${s}a`, a * (1 - b)], [`ear${s}b`, a * b]]; },
    paint: (p, n, { cav }) => {
      const q = sub(p, r); const t = dot(q, D); const x = dot(q, B0) - 0.1 - 0.02 * t; const open = dot(n, B1); const w = 2.5 * Math.sqrt(Math.max(0.02, 1 - ((t - 5.2) / 6.6) ** 2));
      if (dot(q, B1) > -0.4 && open > 0.05 && t > 0.4 && t < L - 1.2 && Math.abs(x) < w * 0.92) { const e = x / w; if (e < -0.68) return { m: 'green', s: 0.5 }; if (e < -0.02 + 0.22 * Math.sin(t * 3.4) && t < 9) return { m: 'cream', s: 0.72 - 0.4 * cav + 0.1 * Math.sin(t * 5) }; return { m: 'orange', s: 0.52 - 0.5 * cav + 0.14 * Math.sin(x * 2.6) }; }
      if (open < -0.15 && t > 1.4 && Math.abs(x) < w * 0.8 && t < L - 1.6) return { m: 'back', s: 0.5 + 0.14 * n[2] - 0.3 * cav };
      return { m: 'fur', s: 0.76 + 0.1 * n[2] - 0.4 * cav };
    },
  });
}

/** The fez: a soft-shouldered crimson drum, a green star outlined on it, a black cord from the button to a tassel on its left. */
function fez(S) {
  const up = unit([-0.04, 0.12, 1]); const c = J.fez; const Ht = 5.9; const X = across([1, 0, 0], up); const Y = cross(up, X); const sk = one('fez');
  const R = (t) => spline1([3.05, 3.0, 2.9, 2.8, 2.7, 2.58, 1.9, 0.3], t);
  S.sweep('fez', { pts: [c, add(c, mul(up, Ht * 0.5)), add(c, mul(up, Ht * 0.9)), add(c, mul(up, Ht + 0.15))], seg: 16, sides: 24, up: Y, width: R, ao: 0.4, caps: true, whole: true, paint: ({ t, a }) => ({ m: 'fez', s: 0.52 + 0.1 * Math.sin(a * 2 + 0.6) + 0.22 * ss(0.8, 1, t) - 0.18 * ss(0.12, 0, t) }), skin: sk });
  const on = (a, h, k = 0.05) => { const t = h; const n = add(mul(X, Math.sin(a)), mul(Y, -Math.cos(a))); return { p: add(add(c, mul(up, h * Ht)), mul(n, R(t) + k)), n }; };
  const st = (a0, h0, r, nm) => { for (let i = 0; i < 5; i++) { const pt = (j) => { const a = (j * 4 * Math.PI) / 5; return [a0 + (Math.sin(a) * r) / 2.85, h0 + (Math.cos(a) * r) / Ht]; }; const [p, q] = [pt(i), pt(i + 1)]; vein(S, `${nm}.${i}`, [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], q].map(([a, h]) => on(a, h)), { m: 'green', w: 0.24, glow: 0, skin: sk, seg: 4, flat: 0.1, tone: -0.12 }); } };
  st(-0.4, 0.44, 1.3, 'star');
  // cord and tassel
  const cord = [add(c, mul(up, Ht + 0.2)), add(on(1.0, 0.99, -1.4).p, mul(up, 0.45)), on(1.15, 0.9, 0.35).p, on(1.2, 0.72, 0.4).p];
  S.sweep('cord', { pts: cord, seg: 9, sides: 6, up: Y, width: () => 0.3, ao: 0.3, paint: () => ({ m: 'ink', s: 0.5 }), skin: (p, { t }) => { const w = ss(0.55, 0.8, t); return [['fez', 1 - w], ['tassel', w]]; } });
  S.sweep('tassel', { pts: [on(1.2, 0.76, 0.4).p, on(1.21, 0.6, 0.6).p, on(1.22, 0.36, 0.62).p], seg: 6, sides: 9, up: Y, width: (t) => spline1([0.5, 0.42, 0.72, 0.8], t), bump: (t, a) => 0.12 * Math.sin(a * 4.5) * ss(0.2, 0.5, t), ao: 0.3, paint: ({ a }) => ({ m: 'ink', s: 0.42 + 0.2 * Math.sin(a * 4.5) }), skin: one('tassel') });
}

/** Checked cloth, a flat colour per square: `grid(i, j)` gives the corners { p, n, t }, L squares along, W across. */
function checks(S, name, L, W, grid, skin, tone, { back = true } = {}) {
  for (const side of back ? [1, -1] : [1]) { const v = []; const T = []; for (let i = 0; i < L; i++) for (let j = 0; j < W; j++) { const q = [grid(i, j), grid(i + 1, j), grid(i + 1, j + 1), grid(i, j + 1)]; const [m, s] = tone(i, j); const o = v.length; const n0 = cross(sub(q[1].p, q[0].p), sub(q[3].p, q[0].p)); const f = dot(n0, q[0].n) * side < 0; for (const c of q) v.push({ p: add(c.p, mul(c.n, side * 0.14)), n: mul(c.n, side), m, s: s + 0.14 * c.n[2] * side + (c.s ?? 0) - (side < 0 ? 0.12 : 0), ao: 0.4, skin: skin(c.p, c.t ?? 0) }); T.push(o, ...(f ? [o + 2, o + 1] : [o + 1, o + 2]), o, ...(f ? [o + 3, o + 2] : [o + 2, o + 3])); } pushMesh(S, `${name} ${side}`, v, T, 0.4); }
}
const plaid = (i, j) => ((i + j) % 2 ? ['green', 0.44] : (i % 4 < 2) === (j % 4 < 2) ? ['red', 0.5] : ['green', 0.28]);

function scarf(S) {
  for (const [q, z0, rx, ry, r, tilt] of [[0, 21.5, 2.9, 2.7, 1.15, 0.5], [1, 20.0, 3.5, 3.1, 1.2, -0.4]]) checks(S, `scarf ${q}`, 28, 6, (i, j) => { const a = (i / 28) * Math.PI * 2; const b = mix(-0.5, 1.2, j / 6) * Math.PI - Math.PI * 0.38; const rr = r + 0.12 * Math.sin(a * 5 + q); const dir = [Math.sin(a), -Math.cos(a), 0]; const n = add(mul(dir, Math.cos(b)), [0, 0, Math.sin(b)]); return { p: add([Math.sin(a) * rx, -0.4 - Math.cos(a) * ry, z0 - 0.4 * Math.cos(a) + tilt * Math.sin(a)], mul(n, rr)), n }; }, one('chest'), plaid, { back: false });
  const end = (name, P, L, w0, w1, up, [ja, jb]) => { const g = (i, j) => { const t = i / L; const c = spline(P, t); const T_ = unit(sub(spline(P, Math.min(1, t + 0.02)), spline(P, Math.max(0, t - 0.02)))); const U = across(up(t), T_); const B = cross(T_, U); const x = (j / 4) * 2 - 1; return { p: add(add(c, mul(B, x * mix(w0, w1, t))), mul(U, 0.24 * Math.sin(x * 2.4 + t * 8))), n: U, t }; }; checks(S, name, L, 4, g, (p, t) => { const a = ss(0, 0.2, t); const b = ss(0.36, 0.72, t); return [['chest', 1 - a], [ja, a * (1 - b)], [jb, a * b]]; }, plaid);
    for (let j = 0; j < 4; j++) { const q = g(L, j + 0.5); const d = unit(sub(P[P.length - 1], P[P.length - 2])); S.sweep(`${name} fringe ${j}`, { pts: [q.p, add(q.p, mul(d, 0.7)), add(add(q.p, mul(d, 1.4)), [0, 0, -0.15 * (j % 2)])], seg: 2, sides: 4, caps: false, up: q.n, width: (t) => 0.24 * (1 - 0.6 * t), ao: 0.3, paint: () => ({ m: j % 2 ? 'red' : 'green', s: 0.5 }), skin: one(jb) }); } };
  end('scarf end', [[2.4, -2.9, 20.6], [5.2, -3.0, 20.3], [7.8, -2.0, 21.4], [10.2, -1.0, 21.2], [12.4, -0.6, 22.4]], 10, 0.9, 1.3, (t) => [0.2, -1, 0.35 + 0.3 * Math.sin(t * 6)], ['scarfA', 'scarfB']);
  end('scarf tail', [[-2.0, 2.4, 20.2], [-4.4, 3.4, 17.4], [-5.6, 2.2, 14.0], [-8.2, 0.8, 11.6], [-10.6, 0.2, 8.6]], 13, 0.9, 1.35, (t) => unit([-0.9, mix(0.8, -0.8, ss(0.2, 0.6, t)), 0.25]), ['sashA', 'sashB']);
}

/** The brush: grooved along its length like combed hair, orange from the bend up. */
function tail(S) {
  const r = (t) => spline1(TAIL_R, t); const g = (t, a) => Math.abs(Math.sin(a * 4.5 + 2.0 * Math.sin(t * 7))); 
  S.sweep('tail', { pts: TAIL, seg: 40, sides: 21, up: [0, -0.5, 1], width: r, ao: 0.35, caps: false, whole: true, bump: (t, a) => 0.07 * g(t, a) - 0.02, paint: ({ t, a, n }) => ({ m: 'fur', s: 0.58 + 0.18 * g(t, a) + 0.16 * n[2] - 0.12 * ss(0.12, 0, t) }), skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t) });
}

function fruits(S) {
  FRUIT.forEach((c, i) => {
    const r = 1.95; const sk = one(`fruit${i + 1}`); const f = field(sub(c, [2.5, 2.5, 2.5]), add(c, [2.5, 2.5, 2.5]), 0.17); f.add(ell([r, r, r * 0.95], c)); f.sub(ell([0.5, 0.5, 0.35], add(c, [0, 0, r])), 0.35);
    S.surface(`fruit ${i}`, f, { tris: 330, crease: 0.5, ao: 0.1, colour: 1.0, error: 0.03, skin: sk, paint: (p, n, { cav }) => ({ m: 'orange', s: 0.6 + 0.22 * n[2] - 0.5 * cav + 0.14 * ss(0.8, 0.95, dot(n, unit([-0.2, -0.75, 0.6]))) }) });
    const top = add(c, [0, 0, r * 0.86]); S.sweep(`fruit stem ${i}`, { pts: [top, add(top, [-0.1, 0, 0.6])], seg: 2, sides: 5, up: [0, -1, 0], width: () => 0.22, paint: () => ({ m: 'leaf', s: 0.36 }), skin: sk });
    leaf(S, `fruit leaf ${i}`, { root: add(top, [0, 0, 0.35]), tip: add(top, [i === 2 ? 2.8 : -2.8, -0.6, 1.3]), W: 0.85, bow: [0, 0, 0.5], face: [0, -0.5, 1], skin: sk, seg: 6, tone: 0.08 });
  });
}

/** Arcs of green and orange light curling round the fruit on either side. */
function swirls(S) {
  for (const s of SIDES) { const k = sideOf(s); const c = J.swirl[s]; const arc = (name, r, a0, a1, w, m, dy) => S.sweep(`${name} ${s}`, { pts: Array.from({ length: 8 }, (_, i) => { const a = mix(a0, a1, i / 7) * DEG; return add(c, [k * Math.cos(a) * r * 0.82, dy + 0.6 * Math.sin(a * 2), Math.sin(a) * r]); }), seg: 14, sides: 4, round: 0.4, caps: false, up: [0, -1, 0], width: (t) => w * Math.sin(Math.PI * clamp(0.03 + 0.95 * t)) ** 0.8 + 0.01, thick: 0.16, ao: 0, occludes: false, paint: ({ side: x }) => ({ m, s: 0.62 + 0.2 * Math.abs(x), glow: 0.22 }), skin: one(`swirl${s}`) });
    arc('swirl a', 6.4, -52, 40, 0.55, 'leaf', 0); arc('swirl b', 6.9, -30, 62, 0.42, 'orange', 0.4); arc('swirl c', 6.0, -78, -38, 0.4, 'orange', -0.3); arc('swirl d', 6.3, 66, 100, 0.3, 'orange', 0.2); }
}

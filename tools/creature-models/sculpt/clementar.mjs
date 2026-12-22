// Clementar (last stage of Fennorange and Berkest): the keeper of the orange orchard. Sculpted (src/sculpt.mjs), not a scad.
//
// The body, the stance and the way its robe hangs are Clementar Majin's (sculpt/clementar_majin.mjs) before the curse. From the sprite: a
// tall, unhurried fennec with a cream mask, heavy-lidded amber eyes and a small knowing smile; tall ears, orange inside with a green line
// and cream down, brown behind with a sandy patch; the crimson fez with its green star and black tassel; a hooded djellaba in olive and
// brown tartan down to the shins, open at the throat over a checked placket, with wide sleeves; a chequered belt in gold, red and green, its
// two fringed ends blown out to its right; both hands held up, each with three oranges under a crown of leaves; sandy bare paws, and the
// great brush of a tail curling up on its left.
// The stance is the game's: facing -Y on both feet.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, leaf, onto, pastBend, pushMesh, scaleW, sideOf, snap, vein } from './lib/kit.mjs';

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
  amber: [[0, '#1c0a04'], [0.35, '#7c3a10'], [0.7, '#d07a20'], [1, '#ffc060']],
  gold: [[0, '#7a3c0a'], [0.4, '#d08a1c'], [0.7, '#ffc03c'], [1, '#ffe894']],
  robe: [[0, '#1c1208'], [0.25, '#3a2611'], [0.48, '#5e4722'], [0.7, '#836a38'], [0.88, '#a48a54'], [1, '#ccb482']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const LR = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const UP = 4.6; const up = (p) => [p[0], p[1], p[2] + UP];
export const TAIL = [[0.8, 3.0, 14.4], [5.2, 6.4, 11.2], [10.8, 8.0, 9.2], [15.8, 7.6, 11.0], [18.4, 6.8, 15.8], [17.8, 6.2, 19.8], [18.4, 6.0, 22.2], [21.2, 5.8, 23.6]];
export const TAIL_JOINTS = 5; const TAIL_R = [1.6, 3.0, 4.2, 4.6, 4.1, 3.0, 1.7, 0.08];
const tailAt = (u) => spline(TAIL, u);
export const SASH = [[[-4.8, -3.8, 17.2], [-7.6, -5.0, 16.0], [-10.8, -5.4, 14.2], [-14.2, -5.4, 12.6]], [[-4.4, -4.4, 16.8], [-6.4, -6.0, 14.2], [-8.4, -6.6, 11.6], [-10.6, -7.0, 8.8]]];
const HJ = { ear: LR([3.2, 0.5, 29.4]), earTip: LR([7.4, 1.0, 36.2]), fez: [0, -0.4, 29.7], tassel: [2.7, -1.2, 34.9], jaw: [0, -3.6, 24.0] };
export const J = {
  body: [0, 0.2, 16.4], chest: [0, 0.2, 21.4], head: [0, -0.5, 27.0], jaw: up(HJ.jaw),
  hip: LR([3.2, 0.4, 14.2]), knee: LR([4.2, -1.1, 8.8]), ankle: { L: [5.0, 0.9, 2.8], R: [-5.2, 0.4, 2.8] },
  shoulder: LR([5.0, -0.3, 25.0]), elbow: LR([10.0, -0.6, 20.2]), wrist: LR([13.4, -4.8, 22.8]), cuff: LR([10.4, -1.0, 18.4]),
  ear: LR(up(HJ.ear.L)), earTip: LR(up(HJ.earTip.L)), tassel: up(HJ.tassel), skirtF: [0, -4.4, 16.2], skirtB: [0, 4.4, 16.2],
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92)),
};
const handY = (k, e, w) => unit(add(unit(sub(w, e)), [k * 0.2, -0.3, -0.35]));
/** The three oranges over each palm: [offset, radius]. */
const HEAP = [[[-2.0, -0.6, 0], 2.2], [[2.0, -0.5, 0.15], 2.25], [[0.1, 0.5, 3.15], 2.1]];
const heapAt = (s) => add(J.wrist[s], [sideOf(s) * 1.0, -1.9, 3.0]);
J.fruit = { L: heapAt('L'), R: heapAt('R') }; J.fruitTop = Object.fromEntries(SIDES.map((s) => [s, add(heapAt(s), HEAP[2][0])]));

// the head is built in a frame of its own, UP lower than it sits, and cut along the lips into a skull and a jaw
const HC = [0, -0.9, 26.4];
const HEAD = field([-8.4, -11.4, 20.6], [8.4, 5, 31.6], 0.15);
HEAD.add(ell([5.0, 4.6, 4.3], HC)); HEAD.add(ell([4.5, 3.9, 2.9], [0, -1.4, 24.6]), 1.4); HEAD.add(cone([0, -3.6, 25.0], [0, -8.6, 24.5], 2.35, 0.95), 1.4); HEAD.add(cone([0, -3.6, 27.6], [0, -7.4, 25.5], 1.2, 0.6), 1.2);
HEAD.add(cone([0, -3.4, 23.7], [0, -7.9, 23.35], 2.0, 0.78), 0.5);                                                 // the lower jaw
HEAD.add(both(cone([1.1, -5.2, 27.3], [4.0, -3.2, 28.0], 0.45, 0.75)), 0.7);                                   // a calm brow
for (const [a, b, r] of [[[4.0, -0.8, 25.8], [7.4, 0.4, 26.6], 1.3], [[4.0, -1.0, 24.6], [7.2, 0.2, 24.2], 1.25], [[3.4, -1.2, 23.6], [5.6, -0.2, 22.0], 1.1]]) HEAD.add(both(cone(a, b, r, 0.1)), 0.45);   // tufted cheeks
const EYE = [2.55, -4.55, 26.55];
const face = (x, z, k = 0) => onto(HEAD, [x, -11, z], [0, 1, 0], k);
const EYES0 = Object.fromEntries(SIDES.map((s) => { const p = face(sideOf(s) * EYE[0], EYE[2], -0.1); const g = HEAD.grad(...p, 1.2); const y = mul(unit([g[0] * 0.95, g[1], g[2] * 0.15]), -1); const z = across([0, 0, 1], y); return [s, { at: p, axes: [cross(y, z), y, z], yaw: Math.atan2(-y[0], y[1]) / DEG, pitch: Math.asin(z[1]) / DEG }]; }));
const lip = (x, y) => 23.75 + 0.2 * Math.max(0, y + 8.6) * ss(-8.6, -4, y); const YB = -4.0;
const G = field(HEAD.lo, HEAD.hi, HEAD.h); G.v.set(HEAD.v); const maw = [cone([0, -4.6, 24.0], [0, -7.9, 23.8], 1.55, 0.62)];
HEAD.sub({ lo: [-6, -11.4, 20.6], hi: [6, YB, 25.4], d: (x, y, z) => Math.max(z - lip(x, y), y - YB, Math.abs(x) - 3.4) * 0.96 }, 0.08); HEAD.sub(maw, 0.12);

export const EYES = Object.fromEntries(SIDES.map((s) => [s, { ...EYES0[s], at: up(EYES0[s].at) }]));
J.eye = { L: EYES.L.at, R: EYES.R.at };

// ---- skin weights ---------------------------------------------------------------------------------------------------

const torsoW = (p) => { const c = ss(17.6, 21.8, p[2]); return [['body', 1 - c], ['chest', c]]; };
const armW = (s, p) => { const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 1.3); return [[`arm${s}`, 1 - f], [`fore${s}`, f]]; };
const armBone = { L: cone(J.shoulder.L, J.elbow.L, 2.7, 2.8), R: cone(J.shoulder.R, J.elbow.R, 2.7, 2.8) }; const trunk = ell([5.6, 4.4, 6.4], [0, 0, 22.0]);
function robeW(p) { const s = p[0] >= 0 ? 'L' : 'R'; const a = ss(-1.0, 1.4, trunk.d(...p) - armBone[s].d(...p)) * ss(3.6, 6.2, Math.abs(p[0])); const low = ss(19.6, 17.2, p[2]) * ss(7.4, 9, Math.abs(p[0])); return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a * (1 - low)), [`cuff${s}`, a * low]]; }
function legW(s, p) { const shin = pastBend(p, J.knee[s], sub(J.knee[s], J.hip[s]), sub(J.ankle[s], J.knee[s]), 1.2); const foot = ss(3.6, 2.2, p[2]); return [[`leg${s}`, 1 - shin], [`shin${s}`, shin * (1 - foot)], [`foot${s}`, shin * foot]]; }
/** The skirt: its lower part follows the leg under it, front and back swing on their own. */
function skirtW(p) { const d = ss(16.6, 10.0, p[2]); const s = p[0] >= 0 ? 'L' : 'R'; const l = 0.5 * d * ss(1.0, 5.5, Math.abs(p[0])); const f = d * 0.8 * (1 - l); const front = ss(2.5, -2.5, p[1]); return [['body', 1 - l - f], [`leg${s}`, l], ['skirtF', f * front], ['skirtB', f * (1 - front)]]; }
const one = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const from = S.M.pos.length; head(S); features(S); fez(S); for (const s of SIDES) ear(S, s); for (let i = from + 2; i < S.M.pos.length; i += 3) S.M.pos[i] += UP;
  robe(S); hood(S); placket(S); skirt(S); belt(S); for (const s of SIDES) { leg(S, s); arm(S, s); heap(S, s); } tail(S);
  return S.finish({ aoGain: 0.62, lift: 0.13, cull: 0.003 });
}

/** The tartan: how light the cloth is at (u, v), in squares: a dark band every fourth one, a fine line between, darker where they cross. */
const tartan = (u, v) => { const l = (x) => { const q = ((x % 4) + 4) % 4; return ss(1.25, 0.75, Math.abs(q - 2)) + 0.45 * ss(0.4, 0.15, Math.min(q, 4 - q)); }; return -0.17 * l(u) - 0.17 * l(v) - 0.04 * l(u) * l(v); };
function robe(S) {
  const f = field([-15.6, -7.4, 14.6], [15.6, 6.8, 29.4], 0.21);
  f.add(ell([5.4, 4.3, 5.2], [0, 0, 22.4])); f.add(ell([4.8, 3.9, 3.2], [0, 0, 17.8]), 2); f.add(cone([0, 0.2, 24.6], [0, -0.6, 27.8], 3.3, 2.7), 1.4);
  for (const s of SIDES) {
    const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; f.add(cone(a, e, 2.6, 2.9), 1.5); f.add(cone(e, lerp3(e, w, 0.5), 2.7, 2.7), 0.8); f.add(cone(lerp3(a, e, 0.8), add(e, [sideOf(s) * 0.5, -0.8, -2.2]), 2.2, 2.0), 1.0);
  }
  f.warp(f.lo, f.hi, (x, y, z) => { const a = Math.atan2(y, x); const q = len(sub([x, y, z], J.elbow[x > 0 ? 'L' : 'R'])); return 0.2 * Math.sin(a * 6 + z * 0.9 + 1.2 * Math.sin(z * 0.7)) * ss(26, 21, z) * ss(9, 6, Math.abs(x)) + 0.24 * Math.sin(q * 2.1 + a) * ss(6.5, 2, q) + 0.12 * Math.sin((Math.abs(x) - z) * 1.7) * ss(4, 7, Math.abs(x)); });
  // the sleeves are open at the wrist, dark inside; the neck is open in a V
  const mouth = Object.fromEntries(SIDES.map((s) => [s, cone(add(lerp3(J.elbow[s], J.wrist[s], 0.3), [0, 0, -0.5]), add(lerp3(J.elbow[s], J.wrist[s], 1.0), [0, 0, -0.6]), 2.0, 2.9)])); f.sub([mouth.L, mouth.R], 0.15);
  f.sub({ lo: [-3, -7.4, 23.4], hi: [3, 0, 29.4], d: (x, y, z) => Math.max(Math.abs(x) - 0.42 * (z - 23.6), y + 2.6) * 0.9 }, 0.15);
  S.surface('robe', f, {
    tris: 4500, crease: 1.0, ao: 0.4, colour: 1.8, error: 0.02, whole: true, skin: robeW,
    paint: (p, n, { cav, ridge }) => {
      const s = p[0] > 0 ? 'L' : 'R'; const x = Math.abs(p[0]);
      if (mouth[s].d(...p) < 0.12 && x > 8) return { m: 'robe', s: 0.12 };
      if (p[1] < 0 && p[2] > 23.4 && x < 0.42 * (p[2] - 23.6) + 0.12 && p[1] > -3.2) return { m: 'cream', s: 0.6 };
      const arm = armBone[s].d(...p) < trunk.d(...p) && x > 4.6; const D = unit(sub(J.elbow[s], J.shoulder[s])); const q = sub(p, J.shoulder[s]);
      const t = arm ? tartan(dot(q, D) / 0.85 + 1, Math.atan2(dot(q, [0, 1, 0]), dot(q, across([0, 0, 1], D))) * 3.2) : tartan(Math.atan2(p[0], -p[1]) * 5.1 + 2, p[2] / 0.9);
      return { m: 'robe', s: 0.78 + t + 0.12 * n[2] - 0.65 * cav + 0.25 * (ridge - 0.28) };
    },
  });
}
function hood(S) {
  // thrown back: a thick roll round the neck, meeting low on the breast, and a slack bag behind
  const roll = (t) => { const a = mix(-2.42, 2.42, t) + Math.PI; const fr = Math.max(0, -Math.cos(a)) ** 2; return [Math.sin(a) * -(4.3 - 1.7 * fr), 0.3 + Math.cos(a) * -1 * -4.1 - 0.6 * fr, 27.4 + 0.5 * Math.cos(a) - 3.6 * fr]; };
  S.sweep('hood roll', { pts: Array.from({ length: 23 }, (_, i) => roll(i / 22)), seg: 38, sides: 11, up: (t) => { const p = roll(t); return [p[0], p[1], 2.4]; }, width: (t) => 1.75 * Math.sin(Math.PI * clamp(0.1 + 0.8 * t)) ** 0.35 + 0.1 * Math.sin(t * 23), thick: (t) => 1.3 * Math.sin(Math.PI * clamp(0.1 + 0.8 * t)) ** 0.3, bump: (t, a) => 0.07 * Math.sin(a * 3 + t * 30), skin: () => [['chest', 0.85], ['head', 0.15]], ao: 0.5, whole: true, paint: ({ t, a, top }) => ({ m: 'robe', s: 0.72 + tartan(t * 26, a * 2.2) + 0.12 * top }) });
  const bag = field([-6.8, 0, 18.4], [6.8, 8.6, 30], 0.22); bag.add(ell([5.0, 2.3, 3.6], [0, 3.9, 25.6])); bag.add(cone([0, 4.6, 24.6], [0, 5.4, 21.2], 2.6, 1.0), 1.6); bag.warp(bag.lo, bag.hi, (x, y, z) => 0.2 * Math.sin(x * 1.7 + z * 0.8) + 0.14 * Math.sin(z * 2.1 - Math.abs(x)));
  S.surface('hood', bag, { tris: 900, crease: 0.9, ao: 0.4, colour: 1.8, skin: one('chest'), paint: (p, n, { cav }) => ({ m: 'robe', s: 0.74 + tartan(p[0] / 0.95 + 2, p[2] / 0.95) + 0.14 * n[2] - 0.6 * cav }) });
}
/** The checked strip down the breast, between two dark cords. */
function placket(S) {
  const at = (x, z) => { const y = -4.42 + 0.16 * (z - 22.4) * (z > 22.4 ? 1 : 0) + 0.05 * (z - 22) ** 2 * (z < 22 ? 0.5 : 0) + 0.06 * x * x; return [x, y - 0.12, z]; };
  checks(S, 'placket', 11, 3, (i, j) => ({ p: at(-0.75 + 0.5 * j, 18.9 + 0.5 * i), n: [0, -1, 0] }), torsoW, (i, j) => ((i + j) % 2 ? ['cream', 0.5] : ['back', 0.45]), { back: false });
  for (const x of [-0.95, 0.95]) S.sweep(`cord ${x}`, { pts: [18.8, 20.6, 22.4, 24.4].map((z) => at(x, z)), seg: 8, sides: 6, up: [0, -1, 0], width: () => 0.22, ao: 0.3, paint: () => ({ m: 'robe', s: 0.1 }), skin: torsoW });
}

function skirt(S) {
  const C = 48; const W = 11;
  const at = (i, j) => { const a = (i / C) * Math.PI * 2; const v = j / W; const fold = 0.36 * v * Math.sin(a * 9 + 1.3 * Math.sin(a * 2)); const slit = Math.exp(-(((a > Math.PI ? a - Math.PI * 2 : a) / 0.09) ** 2)) * v * 0.8; const n = unit([Math.sin(a), -Math.cos(a), 0.28]); return { p: [Math.sin(a) * (mix(4.7, 7.9, v ** 0.8) + fold), 0.2 - Math.cos(a) * (mix(3.9, 6.6, v ** 0.8) + fold - slit), mix(17.4, 6.0, v)], n, s: 0.16 * Math.sin(a * 9 + 1.3 * Math.sin(a * 2)) * v - 0.3 * slit }; };
  checks(S, 'skirt', C, W, at, skirtW, (i, j) => { const u = i % 4; const v = j % 4; const d = (u === 0 ? 1 : 0) + (v === 1 ? 1 : 0); return ['robe', 0.68 - 0.18 * d - (u === 2 || v === 3 ? 0.05 : 0) + 0.03 * ((i * 7 + j * 5) % 3 - 1) - (j === W - 1 ? 0.12 : 0)]; });
}

/** Checked cloth, a flat colour per square: `grid(i, j)` gives the corners { p, n, t }, L squares along, W across. */
function checks(S, name, L, W, grid, skin, tone, { back = true } = {}) {
  for (const side of back ? [1, -1] : [1]) { const v = []; const T = []; for (let i = 0; i < L; i++) for (let j = 0; j < W; j++) { const q = [grid(i, j), grid(i + 1, j), grid(i + 1, j + 1), grid(i, j + 1)]; const [m, s] = tone(i, j); const o = v.length; const n0 = cross(sub(q[1].p, q[0].p), sub(q[3].p, q[0].p)); const f = dot(n0, q[0].n) * side < 0; for (const c of q) v.push({ p: add(c.p, mul(c.n, side * 0.14)), n: mul(c.n, side), m, s: s + 0.14 * c.n[2] * side + (c.s ?? 0) - (side < 0 ? 0.12 : 0), ao: 0.4, skin: skin(c.p, c.t ?? 0) }); T.push(o, ...(f ? [o + 2, o + 1] : [o + 1, o + 2]), o, ...(f ? [o + 3, o + 2] : [o + 2, o + 3])); } pushMesh(S, `${name} ${side}`, v, T, 0.4); }
}
const chequer = (i, j) => { const k = (i * 5 + j * 3 + ((i * j) % 3)) % 7; return (i + j) % 2 ? ['gold', 0.66] : k < 3 ? ['red', 0.5] : ['green', 0.34]; };
function belt(S) {
  checks(S, 'belt', 40, 5, (i, j) => { const a = (i / 40) * Math.PI * 2; const v = j / 5; const b = 0.42 * Math.sin(v * Math.PI) + 0.1 * Math.sin(a * 11 + j); const n = [Math.sin(a), -Math.cos(a), 0]; return { p: [Math.sin(a) * (5.05 + b), 0.15 - Math.cos(a) * (4.3 + b), 15.9 + v * 2.9 + 0.2 * Math.sin(a * 2 + 0.6)], n, s: 0.1 * Math.sin(v * Math.PI) }; }, one('body'), chequer, { back: false });
  const k = field([-7.4, -7.6, 14.2], [-1.6, -2, 20], 0.2); k.add(ell([1.45, 1.15, 1.4], [-4.3, -4.4, 17.3])); k.sub(cone([-4.9, -5.7, 16.3], [-3.7, -5.7, 18.3], 0.14), 0.25);
  S.surface('knot', k, { tris: 240, crease: 0.6, colour: 1.4, skin: one('body'), paint: (p, n, { cav }) => { const [m, s] = chequer(Math.floor(p[0] * 1.8 + 30), Math.floor(p[2] * 1.8)); return { m, s: s - 0.5 * cav }; } });
  SASH.forEach((P, e) => {
    const L = 14; const skin = (p, t) => { const b = ss(0.36, 0.72, t); const a = ss(0, 0.18, t); return [['body', 1 - a], [`sash${e + 1}a`, a * (1 - b)], [`sash${e + 1}b`, a * b]]; };
    const g = (i, j) => { const t = clamp(i / L); const c = spline(P, t); const T_ = unit(sub(spline(P, Math.min(1, t + 0.02)), spline(P, Math.max(0, t - 0.02)))); const u = unit([0.1 + 0.25 * Math.sin(t * 7 + e), -1, 0.35 + 0.3 * Math.cos(t * 6 + e * 2)]); const U = across(u, T_); const B = cross(T_, U); const x = (j / 4) * 2 - 1; return { p: add(add(c, mul(B, x * (0.95 + 0.85 * t))), mul(U, 0.32 * Math.sin(x * 2.4 + t * 9))), n: U, t, s: 0.08 * Math.sin(x * 2.4 + t * 9) }; };
    checks(S, `belt end ${e + 1}`, L, 4, g, skin, chequer);
    for (let j = 0; j < 5; j++) { const q = g(L, j * 0.92 + 0.15); const d = unit(add(sub(P[3], P[2]), [0, 0, -1.0 + 0.3 * (j % 2)])); S.sweep(`fringe ${e}${j}`, { pts: [add(q.p, mul(d, -0.2)), add(q.p, mul(d, 0.8)), add(q.p, mul(d, 1.7))], seg: 2, sides: 4, caps: false, up: q.n, width: (t) => 0.3 * (1 - 0.7 * t), skin: (p) => skin(p, 1), ao: 0.3, paint: () => ({ m: 'gold', s: 0.6 + 0.12 * (j % 2) }) }); }
  });
}

function leg(S, s) {
  const k = sideOf(s); const [h, kn, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const t = k * 24 * DEG; const dir = [Math.sin(t), -Math.cos(t), 0]; const sd = [Math.cos(t), Math.sin(t), 0];
  const f = field([Math.min(k * 0.6, k * 10), -7, -0.5], [Math.max(k * 0.6, k * 10), 4.4, 15.6], 0.2);
  f.add(cone(lerp3(h, kn, 0.3), kn, 1.3, 1.15)); f.add(cone(kn, lerp3(kn, a, 0.45), 1.15, 1.5), 0.6); f.add(cone(lerp3(kn, a, 0.45), a, 1.55, 1.2), 0.6); f.add(ell([1.65, 3.1, 1.25], add([a[0], a[1], 1.25], mul(dir, 1.6)), [sd, mul(dir, -1), [0, 0, 1]]), 0.9);
  for (const i of [-1, 0, 1]) f.add(ell([0.76, 1.35, 0.88], add(add([a[0], a[1], 0.92], mul(dir, 4.1 - Math.abs(i) * 0.4)), mul(sd, i * 1.1)), [sd, mul(dir, -1), [0, 0, 1]]), 0.12);
  f.sub(rbox([14, 9, 3], [0, 0, -3], 0.05), 0.15);
  S.surface(`leg ${s}`, f, { tris: 820, crease: 0.8, ao: 0.32, skin: (p) => legW(s, p), paint: (p, n, { cav }) => ({ m: 'fur', s: 0.7 + 0.14 * n[2] - 0.6 * cav - 0.1 * ss(0.2, 1, n[1]) }) });
}

function arm(S, s) {
  const k = sideOf(s); const [e, w] = [J.elbow[s], J.wrist[s]]; const y = handY(k, e, w); const z = across([k * 0.1, 0.1, -1], y); const x = mul(cross(y, z), k);   // z the back of the hand: down; x the thumb's side, forwards
  const f = field([0, 1, 2].map((i) => Math.min(e[i], w[i]) - 4.6), [0, 1, 2].map((i) => Math.max(e[i], w[i]) + 4.6), 0.16); const at = (q) => add(w, add(add(mul(x, q[0]), mul(y, q[1])), mul(z, q[2]))); const C = (p, q, ra, rb, b) => f.add(cone(at(p), at(q), ra, rb), b);
  f.add(cone(lerp3(e, w, 0.05), lerp3(e, w, 0.4), 1.2, 1.3)); f.add(cone(lerp3(e, w, 0.4), w, 1.25, 0.9), 0.4);
  f.add(ell([1.3, 1.25, 0.72], at([0, 1.2, -0.05]), [x, y, z]), 0.5);
  for (const [i, l] of [[-0.98, 0.85], [-0.32, 1], [0.36, 1], [1.0, 0.88]]) { C([i, 1.9, 0], [i * 1.35, 1.9 + 1.35 * l, -0.35], 0.48, 0.44, 0.1); C([i * 1.35, 1.9 + 1.35 * l, -0.35], [i * 1.45, 1.9 + 1.75 * l, -1.7], 0.44, 0.3, 0.06); }
  C([1.0, 0.5, -0.2], [2.0, 0.9, -0.9], 0.52, 0.45, 0.15); C([2.0, 0.9, -0.9], [2.1, 1.2, -1.9], 0.45, 0.28, 0.06);
  S.surface(`arm ${s}`, f, { tris: 1000, crease: 0.7, ao: 0.35, whole: true, colour: 1.2, skin: (p) => { const h = ss(-0.6, 0.5, dot(sub(p, w), y)); if (h > 0.02) return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; return [[`fore${s}`, 1]]; }, paint: (p, n, { cav }) => (dot(sub(p, w), y) > 1.8 && dot(n, z) < -0.2 ? { m: 'back', s: 0.5 - 0.4 * cav } : { m: 'fur', s: 0.74 + 0.14 * n[2] - 0.75 * cav }) });
}

function heap(S, s) {
  const c = heapAt(s); const k = sideOf(s);
  HEAP.forEach(([q, r], i) => { const o = add(c, [q[0] * k, q[1], q[2]]); const f = field(sub(o, [2.8, 2.8, 2.8]), add(o, [2.8, 2.8, 2.8]), 0.19); f.add(ell([r, r, r * 0.95], o)); f.sub(ell([0.55, 0.55, 0.35], add(o, [0, 0.3, r])), 0.35);
    S.surface(`orange ${s}${i}`, f, { tris: 330, crease: 0.5, ao: 0.32, colour: 1.0, error: 0.03, skin: one(i === 2 ? `top${s}` : `fruit${s}`), paint: (p, n, { cav }) => ({ m: 'orange', s: 0.62 + 0.2 * n[2] - 0.5 * cav + 0.14 * ss(0.8, 0.95, dot(n, unit([-0.2, -0.75, 0.6]))) }) }); });
  const top = add(c, [0.1 * k, 0.5, 5.0]); const low = (x) => add(c, [x * k, 0.2, 2.1]);
  [[top, [-3.0, -0.7, 1.5], 1.0], [top, [2.9, -0.5, 1.7], 1.05], [top, [0.5, -1.6, 1.0], 0.8], [low(3.0), [2.6, -0.3, 1.0], 0.9], [low(-3.0), [-2.6, -0.3, 1.1], 0.9]].forEach(([a, d, W], i) => leaf(S, `leaf ${s}${i}`, { root: add(a, [0, 0, -0.3]), tip: add(a, [d[0] * k, d[1], d[2]]), W, bow: [0, 0, 0.6], face: [0, -0.5, 1], skin: one(i < 3 ? `top${s}` : `fruit${s}`), seg: 6, tone: 0.04 }));
}

// ---- the head -------------------------------------------------------------------------------------------------------------

/** Where the cream mask ends, by how far off the middle. */
const maskTop = (x) => spline1([25.3, 25.6, 25.4, 25.0, 25.4, 26.8, 27.4], clamp(Math.abs(x) / 7.2));
function head(S) {
  const paintIn = (p) => (G.at(...p) < -0.24 && p[1] < YB + 0.3 && p[2] < 25.6 ? { m: 'mouth', s: 0.34 } : null);
  S.surface('head', HEAD, { tris: 2300, crease: 0.9, ao: 0.35, error: 0.03, colour: 1.4, whole: true, skin: one('head'), paint: (p, n, { cav }) => paintIn(p) ?? (p[2] < maskTop(p[0]) - 0.5 && p[1] < 0.3 ? { m: 'cream', s: 0.7 } : { m: 'fur', s: 0.78 - 0.5 * cav + 0.1 * n[2] - 0.14 * ss(0.1, 1, n[1]) }) });
  const g = field(HEAD.lo, HEAD.hi, HEAD.h); for (let i = 0; i < g.v.length; i++) g.v[i] = HEAD.v[i] - 0.13;
  g.and({ d: (x, y, z) => Math.max((z - maskTop(x)) * 0.8, y - 0.9 - 0.3 * Math.sin(z * 3)) }, 0.08);
  S.surface('mask', g, { tris: 1300, crease: 0.8, ao: 0.32, error: 0.02, whole: true, skin: one('head'), paint: (p, n, { cav }) => paintIn(p) ?? { m: 'cream', s: 0.74 - 0.5 * cav + 0.1 * n[2] } });
  const j = field([-4.6, -10.6, 20.8], [4.6, -2.4, 25.6], 0.14); for (let z = 0, i = 0; z < j.n[2]; z++) for (let y = 0; y < j.n[1]; y++) for (let x = 0; x < j.n[0]; x++, i++) j.v[i] = G.at(j.lo[0] + x * j.h, j.lo[1] + y * j.h, j.lo[2] + z * j.h) - 0.1;
  j.and({ d: (x, y, z) => Math.max(z - lip(x, y) + 0.04, y - YB - 0.8, Math.abs(x) - 3.4) }, 0.12); j.sub(maw, 0.12);
  S.surface('jaw', j, { tris: 620, crease: 0.6, ao: 0.35, whole: true, skin: one('jaw'), paint: (p, n, { cav }) => (G.at(...p) < -0.22 ? { m: 'mouth', s: 0.3 } : { m: 'cream', s: 0.66 - 0.5 * cav + 0.1 * n[2] }) });
  S.sweep('tongue', { pts: [[0, -4.4, 23.1], [0, -6.2, 23.4], [0, -7.7, 23.25]], seg: 5, sides: 7, up: [0, 0, 1], whole: true, ao: 0.2, width: (t) => 1.05 * Math.sqrt(1 - 0.9 * t ** 3), thick: 0.28, paint: () => ({ m: 'mouth', s: 0.85 }), skin: one('jaw') });
}

function features(S) {
  const line = (name, joint, pts, w, m = 'ink', t0 = 0.4) => S.sweep(name, { pts, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => w * (t0 + (1 - t0) * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s: m === 'ink' ? 0.3 : 0.8 }), skin: one(joint) });
  const look = !!process.env.LOOK; const ER = [1.45, 1.35];
  for (const s of SIDES) {
    const E = EYES0[s]; const pl = placeAt(E.at, E.axes); const k = sideOf(s); const lid = (x) => 0.3 + 0.14 * x;
    const e = field([-1.8, -0.9, -1.8], [1.8, 0.9, 1.8], 0.075); e.add(ell([ER[0], 0.5, ER[1]], [0, 0, 0])); e.and({ d: (x, y, z) => (z - lid(x * k) - 0.2) * 0.95 }, 0.15);
    S.surface(`eye ${s}`, e, {
      tris: 440, place: pl, ao: 0, occludes: false, colour: 3, error: 0.01, skin: one(`eye${s}`),
      paint: (p) => {
        const x = p[0] * k; const z = p[2]; const r = Math.hypot(x / ER[0], z / ER[1]); if (r > 0.92 || z > lid(x) - 0.12) return { m: 'ink', s: 0.15 };
        const ix = x + 0.16; const i = Math.hypot(ix / 0.78, (z + 0.02) / 1.15); if (Math.hypot((p[0] + 0.24 + 0.16 * k) / 0.24, (z + 0.12) / 0.24) < 1) return { m: 'white', s: 1, glow: 0.3 };
        if (i < 1) return { m: 'amber', s: i > 0.86 ? 0.05 : Math.hypot(ix / 0.34, (z + 0.05) / 0.62) < 1 ? 0.02 : 0.42 + 0.5 * ss(0.1, -0.9, z), glow: 0.08 }; return { m: 'white', s: 0.96 - 0.3 * ss(0, 0.8, z) };
      },
    });
    const at = (x, z) => pl.p([x, -0.48 + 0.12 * x * x, z]);
    if (!look) { line(`shut ${s}`, `shut${s}`, [[-1.25, 0.1], [-0.7, -0.4], [0, -0.55], [0.7, -0.35], [1.25, 0.15]].map(([x, z]) => at(x, z)), 0.2); line(`happy ${s}`, `happy${s}`, [[-1.25, -0.5], [-0.7, 0.3], [0, 0.6], [0.7, 0.3], [1.25, -0.5]].map(([x, z]) => at(x, z)), 0.22); }
    line(`brow ${s}`, 'head', [[1.5, 28.4], [2.5, 28.8], [3.5, 28.8]].map(([x, z]) => face(x * k, z, 0.06)), 0.34, 'cream', 0.3);
    // the grin runs back along the muzzle and curls up into the cheek
    line(`grin ${s}`, 'head', [[0.5, -8.9], [1.5, -7.6], [2.3, -6.0], [2.9, -4.6], [3.5, -4.0]].map(([x, y], i) => { const p = snap(G, [x * k, y, lip(x, y) + [0.02, 0.02, 0.04, 0.14, 0.45][i]]); return add(p, mul(G.grad(...p, 0.4), 0.15)); }), 0.115);
  }
  const n = field([-1.3, -11, 23.6], [1.3, -8, 26.4], 0.08); n.add(ell([0.8, 0.62, 0.58], [0, -9.45, 25.1])); n.add(ell([0.36, 0.42, 0.36], [0, -9.45, 24.65]), 0.3);
  S.surface('nose', n, { tris: 220, ao: 0, skin: one('head'), paint: (p) => ({ m: 'ink', s: Math.hypot(p[0] + 0.25, (p[2] - 25.4) * 1.8) < 0.22 ? 1 : 0.35 }) });
}

/** An ear: a tall cup, orange inside, cream down and a green line along its inner side, brown behind. */
function ear(S, s) {
  const k = sideOf(s); const X = (p) => [p[0] * k, p[1], p[2]]; const r = HJ.ear.L; const D = unit([0.52, 0.06, 0.85]); const B1 = across([0.3, -1, 0], D); let B0 = cross(B1, D); if (B0[0] < 0) B0 = mul(B0, -1); const L = 12.6;
  const at = (t, x = 0, y = 0) => add(add(add(r, mul(D, t)), mul(B0, x)), mul(B1, y)); const bas = [B0, B1, D];
  const f = field([0.8, -4, 27], [14.4, 4.6, 41.4], 0.19); const flat = (q) => ({ lo: q.lo, hi: q.hi, d: (x, y, z) => q.d(x, 0.8 + (y - 0.8) * 1.7, z) / 1.3 });
  f.add(cone(at(-0.8), at(1.8), 1.4, 1.9)); f.add(ell([3.0, 1.35, 5.6], at(5.0, 0.1), bas), 1.2); f.add(flat(cone(at(6.5, 0.2), at(L, 0.4), 2.7, 0.12)), 1.2);
  f.sub(ell([2.3, 1.15, 5.2], at(5.2, 0.1, 1.3), bas), 0.25); f.sub(cone(at(7.4, 0.2, 1.15), at(L * 0.9, 0.4, 0.7), 1.15, 0.15), 0.35);
  S.surface(`ear ${s}`, f, {
    tris: 1100, place: k > 0 ? null : placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]), crease: 0.9, ao: 0.38, colour: 2, error: 0.022, whole: true,
    skin: (p) => { const q = dot(sub(X(p), r), D); const a = ss(-0.2, 2.6, q); const b = ss(6, 10.5, q); return [['head', 1 - a], [`ear${s}a`, a * (1 - b)], [`ear${s}b`, a * b]]; },
    paint: (p, n, { cav }) => {
      const q = sub(p, r); const t = dot(q, D); const x = dot(q, B0) - 0.1 - 0.02 * t; const open = dot(n, B1); const w = 2.5 * Math.sqrt(Math.max(0.02, 1 - ((t - 5.2) / 6.6) ** 2));
      if (dot(q, B1) > -0.4 && open > 0.05 && t > 0.4 && t < L - 1.2 && Math.abs(x) < w * 0.92) { const e = x / w; if (e < -0.68) return { m: 'green', s: 0.5 }; if (e < -0.02 + 0.22 * Math.sin(t * 3.4) && t < 9) return { m: 'cream', s: 0.72 - 0.4 * cav + 0.1 * Math.sin(t * 5) }; return { m: 'orange', s: 0.52 - 0.5 * cav + 0.14 * Math.sin(x * 2.6) }; }
      if (open < -0.15 && t > 0.6) return Math.hypot(x / 1.3, (t - 5.4) / 2.0) < 1 ? { m: 'fur', s: 0.72 } : { m: 'back', s: 0.5 + 0.14 * n[2] - 0.3 * cav };
      return { m: 'fur', s: 0.76 + 0.1 * n[2] - 0.4 * cav };
    },
  });
}

/** The fez: a soft-shouldered crimson drum, a green star outlined on it, a black cord from the button to a tassel on its left. */
function fez(S) {
  const up = unit([-0.04, 0.12, 1]); const c = HJ.fez; const Ht = 5.9; const X = across([1, 0, 0], up); const Y = cross(up, X); const sk = one('head');
  const R = (t) => spline1([3.05, 3.0, 2.9, 2.8, 2.7, 2.58, 1.9, 0.3], t);
  S.sweep('fez', { pts: [c, add(c, mul(up, Ht * 0.5)), add(c, mul(up, Ht * 0.9)), add(c, mul(up, Ht + 0.15))], seg: 16, sides: 24, up: Y, width: R, ao: 0.4, caps: true, whole: true, paint: ({ t, a }) => ({ m: 'fez', s: 0.52 + 0.1 * Math.sin(a * 2 + 0.6) + 0.22 * ss(0.8, 1, t) - 0.18 * ss(0.12, 0, t) }), skin: sk });
  const on = (a, h, k = 0.05) => { const t = h; const n = add(mul(X, Math.sin(a)), mul(Y, -Math.cos(a))); return { p: add(add(c, mul(up, h * Ht)), mul(n, R(t) + k)), n }; };
  const st = (a0, h0, r, nm) => { for (let i = 0; i < 5; i++) { const pt = (j) => { const a = (j * 4 * Math.PI) / 5; return [a0 + (Math.sin(a) * r) / 2.85, h0 + (Math.cos(a) * r) / Ht]; }; const [p, q] = [pt(i), pt(i + 1)]; vein(S, `${nm}.${i}`, [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], q].map(([a, h]) => on(a, h)), { m: 'green', w: 0.24, glow: 0, skin: sk, seg: 4, flat: 0.1, tone: -0.12 }); } };
  st(-0.4, 0.44, 1.3, 'star');
  // cord and tassel
  const cord = [add(c, mul(up, Ht + 0.2)), add(on(1.0, 0.99, -1.4).p, mul(up, 0.45)), on(1.15, 0.9, 0.35).p, on(1.2, 0.72, 0.4).p];
  S.sweep('cord', { pts: cord, seg: 9, sides: 6, up: Y, width: () => 0.3, ao: 0.3, paint: () => ({ m: 'ink', s: 0.5 }), skin: (p, { t }) => { const w = ss(0.55, 0.8, t); return [['head', 1 - w], ['tassel', w]]; } });
  S.sweep('tassel', { pts: [on(1.2, 0.76, 0.4).p, on(1.21, 0.6, 0.6).p, on(1.22, 0.36, 0.62).p], seg: 6, sides: 9, up: Y, width: (t) => spline1([0.5, 0.42, 0.72, 0.8], t), bump: (t, a) => 0.12 * Math.sin(a * 4.5) * ss(0.2, 0.5, t), ao: 0.3, paint: ({ a }) => ({ m: 'ink', s: 0.42 + 0.2 * Math.sin(a * 4.5) }), skin: one('tassel') });
}

/** The brush: grooved along its length like combed hair, orange from the bend up. */
function tail(S) {
  const r = (t) => spline1(TAIL_R, t); const g = (t, a) => Math.abs(Math.sin(a * 4.5 + 2.0 * Math.sin(t * 7))); 
  S.sweep('tail', { pts: TAIL, seg: 40, sides: 21, up: [0, -0.5, 1], width: r, ao: 0.35, caps: false, whole: true, bump: (t, a) => 0.07 * g(t, a) - 0.02, paint: ({ t, a, n }) => ({ m: 'fur', s: 0.58 + 0.18 * g(t, a) + 0.16 * n[2] - 0.12 * ss(0.12, 0, t) }), skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t) });
}

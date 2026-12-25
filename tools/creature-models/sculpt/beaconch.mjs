// Beaconch (Water / Fire, last of the line): a very old sea snail whose shell has become a lighthouse. Sculpted, drawn from its own pixel art.
//
// From the sprite: a broad heavy body lying on its own surf, a dark skirt that breaks white along the edge; a big kind face with half-shut eyes under white tufted
// brows and a long drooping white moustache; a round conch with blunt knobs along its shoulder, dark and grown over below the tide mark; out of it, wound from the same
// tube, a straight tower, cream with the red stripe running on and on; a balcony of shell spikes; a lamp house with a great light in it; a red roof with a brass ball.
// New here: a rail of brass round the balcony, three small windows with somebody's light in them, pouches under the eyes, barnacles along the tide mark.
import { DEG, add, clamp, cone, ell, field, mix, mul, rng, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { disk } from './glowtent.mjs';
import { snap } from './lib/kit.mjs';
import { patch } from './lib/skin.mjs';
import { RAMPS as BASE, ballEye, cap, flame, grid, lathe, lip, shellSkin, skirt, soft, whorls } from './lib/snail.mjs';

export const RAMPS = {
  ...BASE,
  skin: [[0, '#0a1e38'], [0.2, '#143a62'], [0.42, '#225a88'], [0.62, '#357ba8'], [0.8, '#5aa0c4'], [1, '#98cde0']],
  rock: [[0, '#1e1610'], [0.25, '#44321f'], [0.5, '#745a3c'], [0.75, '#a4875f'], [1, '#d4bc92']],
  foam: [[0, '#5a8aa8'], [0.3, '#9cc4d6'], [0.58, '#dcecf0'], [0.82, '#f8fcfc'], [1, '#ffffff']],
};
const Z = [0, 0, 1];
export const C = [0.9, 10.8];                                   // where the tower stands
export const SHELL = whorls({ centre: [-6.4, 10.4, 16.0], axis: unit([0.25, 0.02, 1]), turns: 2.2, R0: 8.0, r0: 14.6, w: 0.62, H: 31, start: 1.0 * Math.PI, mirror: true });
const Z0 = 33; const Z1 = 62; const PITCH = 11.6;
const rad = (z) => 9.0 - 2.7 * clamp((z - Z0) / (Z1 - Z0), -0.2, 1) + 3.0 * ss(38.5, 30, z) - 2.0 * ss(30, 25, z);
export const E = { L: [7.0, -20.6, 30.4], R: [-7.0, -20.6, 30.4] }; export const ER = [4.9, 4.6, 4.7];
const up = (h, r = 0, a = 0) => [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a), h];
export const J = {
  neck: [0, -7, 9], head: [0, -14.5, 18], stalk: { L: [5.0, -18.0, 25.0], R: [-5.0, -18.0, 25.0] }, shell: [0, 9.4, 9], tower: up(33), lamp: up(Z1 + 1), flame: up(Z1 + 2.2), mouth: [0, -28.2, 15.6],
  tail: [[0, 21, 3.4], [0, 28, 2.4]], foot: [[0, -14, 0], [0, 2, 0], [0, 17, 0]], brow: { L: [6.4, -24.8, 33.8], R: [-6.4, -24.8, 33.8] }, tache: { L: [1.4, -27.6, 19.2], R: [-1.4, -27.6, 19.2] },
};

export const bodyW = (p) => {
  const [x, y, z] = p; const o = x > 0 ? 'L' : 'R';
  const st = ss(24.4, 27.6, z) * ss(1.6, 3.6, Math.abs(x)); const h = ss(12.5, 21, z - 0.1 * (y + 14)); const nk = ss(3.6, 12, z) * ss(6, -5, y);
  const f1 = ss(-3, -13, y); const f3 = ss(5, 15, y) * (1 - ss(19, 24, y)); const t1 = ss(19, 24, y) * (1 - ss(27, 32, y)); const t2 = ss(27, 32, y); const f2 = Math.max(0, 1 - f1 - ss(5, 15, y));
  const low = (1 - nk) * (1 - h); return [[`stalk${o}`, st], ['head', (1 - st) * h], ['neck', (1 - st) * (1 - h) * nk], ['foot1', low * f1], ['foot2', low * f2], ['foot3', low * f3], ['tail1', low * t1], ['tail2', low * t2]].filter((w) => w[1] > 0.001);
};
const shellW = (p) => { const k = ss(29, 42, p[2]); return [['shell', 1 - k], ['tower', k]]; };
const towerOn = () => [['tower', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const look = !!process.env.LOOK; const R = rng(77);
  body(S, look, R); shell(S, R); tower(S); house(S);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

function body(S, look, R) {
  const f = field([-18, -31, 1.4], [18, 38, 31.6], 0.42);
  f.add(ell([13.2, 21, 7.2], [0, 1, 6.6])); f.add(cone([0, 16, 6.4], [0, 34.4, 2.8], 7.2, 1.0), 3.4);
  f.add(cone([0, -8.4, 9], [0, -14.4, 17], 10.6, 9.2), 3.2); f.add(ell([10.6, 9.4, 8.6], [0, -17.6, 20.4]), 2.2); f.add(ell([7.8, 5.2, 4.8], [0, -22.6, 17.2]), 3.0);
  for (const s of ['L', 'R']) { const o = s === 'L' ? 1 : -1; const c = E[s]; f.add(cone(J.stalk[s], [c[0], c[1] + 1.2, c[2] - 2.6], 3.9, 3.3), 2.0); f.add(ell([2.7, 1.5, 1.2], [c[0] - o * 0.9, c[1] - 2.4, c[2] - 4.5]), 2.8); }
  // the folds of age: round the neck, and slanting down the flanks
  f.warp([-14, -24, 4], [14, 9, 21], (x, y, z) => { const q = z + 0.36 * y + 0.35 * Math.sin(x * 0.5); return -0.38 * ss(0.4, 1, Math.sin(q * 1.35)) * ss(6, 9, z) * ss(20.5, 16, z) * ss(0.5, 4, Math.abs(x) + 0.5 * Math.max(0, y + 12)); });
  const front = ([x, y, z]) => { const w = 8.0 * Math.sqrt(Math.max(0, 1 - Math.max(0, (z - 11.5) / 8.5) ** 2)) * (1 - 0.1 * ss(8, 3, z)); return Math.max((Math.abs(x) - w) * 0.9, y + 11.5, z - 17.0); };
  const spot = (p) => ss(0.56, 0.74, soft(p[0] * 0.75 + 5, p[1] * 0.7, p[2] * 0.8, 1.05));
  S.surface('body', f, { tris: 7000, crease: 1.7, ao: 0.42, whole: true, colour: 1.5, error: 0.02, skin: bodyW, paint: (p, n, { cav, ridge }) => {
    if (front(p) < 0.6 && n[1] < 0.2) return { m: 'sand', s: 0.46 };
    return { m: 'skin', s: 0.55 + 0.18 * n[2] - 0.5 * cav + 0.1 * (ridge - 0.25) - 0.1 * ss(-14, 10, p[1]) - 0.16 * ss(0, -0.9, n[2]) + 0.045 * soft(...p.map((v) => v * 0.7), 1.1) + 0.12 * spot(p) * Math.max(ss(-12, -4, p[1] - 0.2 * p[2]), ss(23, 26, p[2]) * ss(-22, -17, p[1])) };
  } });
  patch(S, 'front', f, [-9.8, -30, 1.8], [9.8, -10, 20.4], front, { h: 0.3, th: 0.34, tris: 1300, crease: 1.0, skin: bodyW, paint: (p, n, { cav }) => { const r = Math.sin((p[2] - 0.5 * Math.cos(p[0] * 0.36)) * 1.7); return { m: 'sand', s: 0.60 - 0.15 * ss(0.4, 0.95, r) + 0.08 * n[2] - 0.3 * cav - 0.16 * ss(5.4, 7.8, Math.abs(p[0])) }; } });
  // the surf it lies on
  skirt(S, 'surf', { c: [0, 3.4], rx: 20.4, ry: 32.4, inner: 0.5, top: 5.6, amp: 1.9, out: 0.06, seed: 0.6, s: 0.44, seg: 104, edge: { m: 'foam', s: 0.76, r: 0.92, lumps: 1 }, skin: (q) => bodyW([q[0], q[1], 1]), foam: (u, v, q) => { const lace = 0.86 + 0.07 * Math.sin(v * 23) + 0.05 * Math.sin(v * 37 + 1); return u > lace ? { m: 'foam', s: 0.62 + 0.2 * q } : u > lace - 0.17 ? { m: 'skin', s: 0.72 + 0.12 * q } : null; } });
  if (!look) disk(S, 'mouth', f, { at: [0, -28.4, 15.4], r: [3.9, 2.7], n: 22, rows: 4, lift: 0.2, skin: () => [['mouth', 1]], bands: [[0.55, 'tongue', 0.6], [0.8, 'mouth', 0.3], [1, 'mouth', 0.05]] });
  // the line of the mouth only shows between the two halves of the moustache
  const on = (x, z) => snap(f, [x, -31, z], 0.14); S.sweep('smile', { pts: [[-3.4, 15.5], [-1.6, 15.0], [0, 14.8], [1.6, 15.0], [3.4, 15.5]].map(([x, z]) => on(x, z)), seg: 10, sides: 6, up: [0, -1, 0], width: (t) => 0.42 * Math.sin(Math.PI * (0.06 + 0.88 * t)) ** 0.5, thick: 0.3, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.2 }), skin: () => [['smile', 1]] });
  for (const s of ['L', 'R']) ballEye(S, s, { at: E[s], r: ER, gaze: [s === 'L' ? 0.10 : -0.10, -1, -0.12], iris: 45, pupil: 25, lid: -16, slant: 9, look, skinS: 0.56 });
  // moustache and brows: combed locks, long ones below, short ones over them
  const lock = (name, pts, w, joint, s0, th = 0.6) => S.sweep(name, { pts, seg: 11, sides: 7, up: [0, -1, 0.35], ao: 0.35, whole: true, width: (t) => w * (0.62 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.15)) - 0.6 * t * t) * Math.sqrt(1 - t ** 5) + 0.03, thick: (t) => w * th * (0.75 + 0.35 * Math.sin(Math.PI * t)) * Math.sqrt(1 - t ** 5) + 0.03, paint: ({ t, top, side }) => ({ m: 'foam', s: s0 + 0.18 * top - 0.12 * Math.abs(side) - 0.2 * t * (1 - t) + 0.08 * t }), skin: () => [[joint, 1]] });
  for (const o of [1, -1]) {
    const j = `tache${o > 0 ? 'L' : 'R'}`; const P = (...q) => q.map(([x, y, z]) => [o * x, y, z]);
    lock(`tache a${o}`, P([0.5, -27.6, 18.8], [4.4, -28.6, 17.6], [8.6, -26.6, 13.6], [11.0, -24.0, 8.0], [12.6, -23.0, 4.6]), 1.75, j, 0.62);
    lock(`tache b${o}`, P([0.4, -28.2, 19.4], [4.0, -29.4, 18.8], [8.6, -27.6, 15.6], [11.8, -24.6, 11.2], [14.2, -23.4, 8.8]), 1.7, j, 0.7);
    lock(`tache c${o}`, P([0.3, -28.6, 18.2], [3.2, -29.8, 16.8], [6.4, -28.8, 13.2], [8.4, -27.2, 9.0], [9.2, -26.6, 6.4]), 1.45, j, 0.78);
    lock(`tache d${o}`, P([0.2, -28.9, 19.2], [2.8, -30.4, 18.4], [6.0, -29.8, 16.0], [8.8, -28.0, 13.2]), 1.35, j, 0.86);
    const b = `brow${o > 0 ? 'L' : 'R'}`;
    lock(`brow a${o}`, P([2.6, -24.6, 33.6], [5.6, -25.6, 35.4], [9.6, -24.4, 35.6], [13.4, -21.2, 33.8], [15.4, -19.0, 31.6]), 1.35, b, 0.66, 0.75);
    lock(`brow b${o}`, P([3.0, -25.2, 34.2], [6.0, -26.4, 36.0], [9.6, -25.2, 37.2], [12.6, -22.8, 37.6]), 1.15, b, 0.78, 0.75);
    lock(`brow c${o}`, P([3.4, -25.0, 34.8], [5.6, -25.8, 37.0], [7.8, -25.0, 39.0]), 0.95, b, 0.88, 0.75);
  }
}

function shell(S, R) {
  const mid = () => [['shell', 1]];
  const f = field([-18, -9, 2.4], [17, 25, 32], 0.52); f.add(ell([11.8, 4.4, 10.8], [-0.4, -3.4, 15.6], [[1, 0, 0], [0, 0.96, 0.28], [0, -0.28, 0.96]])); f.add(cone([-0.4, -2, 15.2], [-1.6, 7.0, 15.6], 10.2, 11.6), 2.2); f.warp(f.lo, f.hi, (x, y, z) => 0.45 * Math.sin(Math.atan2(x, z - 15.6) * 11) * ss(2, -2, y));
  S.surface('mantle', f, { tris: 800, crease: 1.2, ao: 0.4, whole: true, skin: (p) => { const k = 0.9 * ss(-6.5, 1.5, p[1]); return [['shell', k], ...bodyW(p).map(([j, w]) => [j, w * (1 - k)])]; }, paint: (p, n, { cav }) => ({ m: 'dark', s: 0.5 + 0.16 * n[2] - 0.4 * cav }) });
  // below the tide mark the shell is dark and rough; the mark itself wanders
  const tide = (t) => 24 - 108 * t * 0.9 - 30 + 7 * Math.sin(t * 71) + 4 * Math.sin(t * 143 + 1); const T = (t) => clamp(tide(t), -149, 8);
  const rough = (t, a) => 0.022 + 0.018 * Math.sin(t * 190 + 3 * Math.sin(a * 5)) * Math.sin(a * 13 + t * 60);
  shellSkin(S, 'shell', SHELL, { seg: 120, skin: shellW, t: [0.003, 0.9], step: 14, bands: [[-198, T, 'rock', 0.5, rough], [T, 14, 'shell', 0.72], [14, 62, 'red', 0.56], [62, 116, 'shell', 0.68]], rib: 0.026, wear: 0.1, seed: 21, ao: 0.8 });
  lip(S, 'lip', SHELL, { t: 0.005, skin: mid, r: 0.17 });
  // blunt knobs along the shoulder, shrinking as the shell winds up
  for (let i = 0; i < 17; i++) {
    const t = 0.035 + i * 0.047; const a = 38 * DEG; const q = SHELL.f(t); const n = SHELL.way(t, a); const c = SHELL.at(t, a, 0.95); const r = q.r * 0.15; const tip = add(c, add(mul(n, r * 1.75), [0, 0, r * 0.4]));
    S.sweep(`knob ${i}`, { pts: [c, add(c, mul(n, r * 0.8)), tip], seg: 5, sides: 8, up: q.up, ao: 0.4, caps: true, width: (k) => r * (1.15 - 0.72 * k ** 1.2), paint: ({ t: k, top }) => ({ m: 'shell', s: 0.66 + 0.26 * k + 0.08 * top }), skin: () => shellW(c) });
  }
  // barnacles: a crowd along the tide mark, in twos and threes
  for (let i = 0; i < 22; i++) {
    const t = 0.03 + 0.5 * (i / 21) + 0.008 * (R() - 0.5); const a = (T(t) + 14 * (R() - 0.62)) * DEG; const r = 1.0 + 0.85 * R() ** 1.4; const n = SHELL.way(t, a); const c = SHELL.at(t, a, 1.0); const side = unit([n[1], -n[0], 0.2]);
    S.sweep(`barnacle ${i}`, { pts: [sub(c, mul(n, 0.4)), add(c, mul(n, r * 0.35)), add(c, mul(n, r * 0.8))], seg: 3, sides: 8, up: side, ao: 0.4, caps: false, bump: (tt, q) => 0.1 * Math.sin(q * 4), width: (k) => r * (1.12 - 0.56 * k), paint: ({ a: q, t: k }) => ({ m: 'shell', s: 0.34 + 0.24 * k + 0.12 * Math.sin(q * 4) }), skin: () => shellW(c) });
    cap(S, `barnacle mouth ${i}`, { c: add(c, mul(n, r * 0.5)), r: [r * 0.52, r * 0.52, r * 0.52], d: n, alpha: 78, rows: 1, n: 8, up: Z, ghost: false, ao: 0.2, paint: ({ k }) => ({ m: 'rock', s: k > 0.8 ? 0.7 : 0.08 }), skin: () => shellW(c) });
  }
}

/** The tower: the tube wound on, straight up. Two strips side by side, red and cream, each with its own edge rows. */
function tower(S) {
  const at = (phi, k, a0, a1) => { const z = clamp(Z0 - 9 + PITCH * (phi / (Math.PI * 2) + mix(a0, a1, k)), Z0 - 9, Z1); const s = mix(a0, a1, k); const r = rad(z) + 0.5 * Math.sin(Math.PI * s) - 0.22; return up(z, r, -phi - 0.9); };
  const N = (Z1 - Z0 + 9) / PITCH; const seg = Math.round((N + 1) * 30);
  const lines = Array.from({ length: seg + 2 }, (_, i) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1);
  for (const [name, a0, a1, m, s0, nv] of [['red', 0, 0.42, 'red', 0.63, 3], ['cream', 0.42, 1, 'shell', 0.75, 4]]) grid(S, `tower ${name}`, (phi, k) => at(phi, k, a0, a1), { u: [-Math.PI * 2, N * Math.PI * 2, seg], v: [0, 1, nv], out: (phi) => [Math.cos(-phi - 0.9), Math.sin(-phi - 0.9), 0], ao: 0.7, skin: shellW, paint: ({ u, p, n }) => { const i = Math.round(((u + Math.PI * 2) / (Math.PI * 2 * (N + 1))) * seg); return { m, s: s0 + 0.1 * (lines[clamp(i, 0, seg)] - 0.45) + 0.05 * Math.sin(p[2] * 1.3 + 3 * Math.sin(p[0])) - 0.12 * ss(0.2, 0.9, n[1]) }; } });
  // three small windows with a light in them
  for (const [i, [h, a]] of [[41.0, -64], [50.4, -20], [46.0, -128]].entries()) {
    const c = up(h, rad(h) + 0.34, a * DEG); const n = [Math.cos(a * DEG), Math.sin(a * DEG), 0]; const x = [-n[1], n[0], 0]; const V = (u, w, d) => add(c, add(mul(n, d), add(mul(x, u), [0, 0, w])));
    const arch = (r, d) => Array.from({ length: 13 }, (_, q) => { const g = (q / 12) * Math.PI; return V(Math.cos(g) * r, 0.9 + Math.sin(g) * r, d); });
    S.sweep(`window frame ${i}`, { pts: [V(1.15, -1.5, 0.1), ...arch(1.15, 0.1), V(-1.15, -1.5, 0.1)], seg: 18, sides: 5, up: n, ao: 0.3, whole: true, width: () => 0.3, paint: ({ top }) => ({ m: 'brass', s: 0.42 + 0.2 * top }), skin: towerOn });
    S.sweep(`window sill ${i}`, { pts: [V(-1.6, -1.6, 0.2), V(1.6, -1.6, 0.2)], seg: 1, sides: 5, up: n, ao: 0.3, whole: true, width: () => 0.36, paint: ({ top }) => ({ m: 'brass', s: 0.46 + 0.2 * top }), skin: towerOn });
    grid(S, `window light ${i}`, (u, w) => { const z = mix(-1.5, 2.0, w); const half = z < 0.9 ? 1.1 : Math.sqrt(Math.max(0, 1.21 - (z - 0.9) ** 2)); return V(u * half, z, 0.16); }, { u: [-1, 1, 2], v: [0, 1, 7], out: () => n, ao: 0, skin: towerOn, paint: ({ v }) => ({ m: 'flame', s: 0.86 - 0.3 * v, glow: 0.4 }) });
  }
}

function house(S) {
  const on = towerOn; const A = Z; const at = up(Z1);
  // the balcony: a flaring collar of shell, its spikes, a rail
  lathe(S, 'gallery', { at, A, sides: 28, seg: 12, skin: on, ao: 0.6, prof: [[6.1, -2.4], [6.6, -1.2], [7.9, -0.1], [8.5, 0.7], [8.2, 1.3], [6.0, 1.3], [0, 1.3]], paint: ({ n, u, v }) => ({ m: 'shell', s: 0.66 + 0.18 * n[2] + 0.05 * Math.sin(v * 14) * (u < 3.5 ? 1 : 0) }) });
  const N = 10;
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2 + 0.2; const P = (r, h) => up(Z1 + h, r, a); S.sweep(`spike ${i}`, { pts: [P(7.4, 0.2), P(8.7, 1.8), P(9.3, 4.0), P(9.5, 6.4)], seg: 7, sides: 7, up: [Math.cos(a), Math.sin(a), 0], ao: 0.4, whole: true, width: (t) => 1.45 * (1 - t) ** 0.72 + 0.05, thick: (t) => 1.05 * (1 - t) ** 0.8 + 0.05, paint: ({ t, top }) => ({ m: t > 0.72 ? 'red' : 'shell', s: (t > 0.72 ? 0.6 : 0.7) + 0.14 * top + 0.1 * t }), skin: on }); }
  S.sweep('rail', { pts: Array.from({ length: 27 }, (_, i) => up(Z1 + 4.0, 9.15, ((i - 1) / 24) * Math.PI * 2)), seg: 52, sides: 5, up: A, caps: false, ao: 0.2, whole: true, width: () => 0.3, paint: ({ top }) => ({ m: 'brass', s: 0.56 + 0.18 * top }), skin: on });
  // the lamp house: eight bars, a foot, a great lens that turns, the flame in it
  lathe(S, 'lamp foot', { at, A, sides: 8, flat: true, skin: on, paint: ({ n }) => ({ m: 'brass', s: 0.46 + 0.22 * n[2] }), prof: [[5.5, 1.2], [5.5, 2.3], [4.9, 2.7], [0, 2.7]] });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; S.sweep(`bar ${i}`, { pts: [up(Z1 + 2.4, 5.0, a), up(Z1 + 11.4, 5.0, a)], seg: 1, sides: 5, up: [Math.cos(a), Math.sin(a), 0], caps: false, ao: 0.2, whole: true, width: () => 0.34, paint: ({ top }) => ({ m: 'brass', s: 0.46 + 0.22 * top }), skin: on }); }
  S.sweep('hoop', { pts: Array.from({ length: 19 }, (_, i) => up(Z1 + 6.9, 5.1, ((i - 1) / 16) * Math.PI * 2)), seg: 34, sides: 4, up: A, caps: false, ao: 0.2, whole: true, width: () => 0.22, paint: () => ({ m: 'brass', s: 0.6 }), skin: on });
  lathe(S, 'lens', { at, A, sides: 10, flat: true, ghost: true, skin: () => [['lamp', 1]], paint: ({ v, h }) => { const b = Math.floor((v / (Math.PI * 2)) * 10) % 2; return { m: 'flame', s: b === 0 ? 1 : 0.55 + 0.1 * Math.sin(h * 2), glow: b === 0 ? 0.55 : 0.22 }; }, prof: [[1.4, 2.9], [2.6, 3.5], [3.3, 5.0], [3.5, 6.9], [3.3, 8.8], [2.6, 10.3], [1.4, 10.9]] });
  // the same lens unlit, a little inside it: what is left when the light goes
  lathe(S, 'dark lens', { at, A, sides: 10, flat: true, ghost: true, skin: on, paint: ({ v }) => ({ m: 'dark', s: 0.4 + 0.12 * (Math.floor((v / (Math.PI * 2)) * 10) % 2) }), prof: [[1.2, 2.9], [2.4, 3.5], [3.1, 5.0], [3.25, 6.9], [3.1, 8.8], [2.4, 10.3], [1.2, 10.9]] });
  flame(S, 'fire', { at: up(Z1 + 2.8), A, h: 8.2, r: 2.2, joint: 'flame' });
  // the roof
  lathe(S, 'roof', { at, A, sides: 16, flat: true, skin: on, ao: 0.5, paint: ({ n, v, u }) => ({ m: u < 1 ? 'brass' : 'red', s: (u < 1 ? 0.5 : 0.52 + 0.05 * (Math.floor((v / (Math.PI * 2)) * 16) % 2)) + 0.24 * n[2] }), prof: [[0, 11.2], [6.7, 11.0], [6.9, 11.8], [5.2, 13.2], [3.4, 15.4], [1.7, 17.6], [0.9, 18.4]] });
  lathe(S, 'ball', { at, A, sides: 10, seg: 9, skin: on, ao: 0.2, paint: ({ n }) => ({ m: 'brass', s: 0.62 + 0.26 * n[2] }), prof: [[0.9, 18.2], [1.0, 18.9], [1.65, 19.7], [1.7, 20.6], [1.0, 21.5], [0.3, 22.0], [0.22, 24.2], [0, 24.6]] });
}

export default { build, J };

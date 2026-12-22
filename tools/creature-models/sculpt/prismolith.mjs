// Prismolith (Rock, the last of the crystal golems): a hill that has grown a mane of amethyst. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a hulking, hunched golem of ochre rock with dark plum seams; a small heavy face set low between the shoulders, golden, its
// forehead plates fanning up from the nose, slanted violet eyes, a broad grim mouth; round it a mane of long violet crystals, short golden
// ones in front, and on the back a whole starburst of them round a ball of quartz; on each shoulder a great round boss, ring in ring, a pale
// gem in the middle; cobbled forearms as thick as its body with crystals breaking out along the outer edge, rock fists with crystal
// claws; a cut violet stone on each knee; broad feet with claws of rock and quartz.
// The stance is the game's: facing -Y, feet apart, the fists hanging just off the ground.
import {
  DEG, across, add, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, cell, onto, pushMesh, rock, sideOf, skinBy } from './lib/kit.mjs';

const RAMPS = {
  rock: [[0, '#261018'], [0.18, '#52282a'], [0.36, '#88482a'], [0.54, '#bc6e34'], [0.7, '#de944a'], [0.86, '#f8bc7a'], [1, '#ffe2b8']],
  amethyst: [[0, '#2c0c2c'], [0.25, '#5e2c56'], [0.48, '#9a5688'], [0.7, '#cc90b2'], [0.88, '#f8ccd0'], [1, '#fff4ee']],
  steel: [[0, '#2c2838'], [0.5, '#6c6478'], [1, '#b4a8b4']],
  eye: [[0, '#34106a'], [0.4, '#8a3cd8'], [0.75, '#cc90ff'], [1, '#fff0ff']],
  ink: [[0, '#120810'], [1, '#402434']],
  mouth: [[0, '#3c0c20'], [0.5, '#9a3048'], [1, '#e0808c']],
};
const LIGHT = unit([-0.45, -0.5, 0.75]);

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.9, R: 0.9 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  body: [0, 1.8, 12.2], chest: [0, 1.4, 16.4], head: [0, -3.4, 24.0], jaw: [0, -5.6, 23.2], mane: [0, 2.0, 24.0],
  hip: legAt([3.8, 1.8, 11.8], 0), knee: legAt([6.8, -1.6, 8.0], 0.6), ankle: legAt([7.4, 0.9, 3.0], 1),
  shoulder: lr([8.2, 0.4, 22.6]), elbow: lr([13.2, 0.6, 15.8]), wrist: lr([14.4, -2.4, 9.0]),
};
export const CLAW = lr(unit([0.12, -0.42, -0.9]));
const HC = [0, -6.0, 26.2];
export const EYES = Object.fromEntries(SIDES.map((s) => {
  const m = sideOf(s); const y = unit([-m * 0.42, 0.9, -0.1]); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const t = m * 24 * DEG;
  return [s, { at: [m * 2.45, -9.95, 26.35], axes: [add(mul(x0, Math.cos(t)), mul(z0, Math.sin(t))), y, add(mul(z0, Math.cos(t)), mul(x0, -Math.sin(t)))] }];
}));
J.eye = { L: EYES.L.at, R: EYES.R.at };

const headW = () => [['head', 1]];
const trunkW = skinBy([['body', ell([4.6, 3.8, 3.4], [0, 1.8, 11.8])], ['chest', ell([7.2, 5.2, 5.6], [0, 0.6, 20.4])]], 2.4);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(4711);
  torso(S, R); head(S); face(S); mane(S, R); arms(S, R); legs(S, R);
  return S.finish({ aoGain: 0.62, lift: 0.12, cull: 0.004 });
}

/** Rough-hewn stone: Voronoi cells, each block a step higher or lower than the next, plum in the seams. */
function hewn(S, name, f, { c = 2.8, seed = 1, m = 'rock', tone = 0, deep = 0.24, step = 0.42, lit = (n) => n, mine = () => null, ...o }) {
  f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 0.9) return 0; const q = cell([x, y, z], c, seed); return step * (q.tone - 0.5) - deep * ss(0.35, 0, q.gap); });
  S.surface(name, f, {
    crease: 0.7, ao: 0.42, colour: 1.4, error: 0.04, ...o,
    paint: (p, n, i) => { const own = mine(p, n, i); if (own) return own; const q = cell(p, c, seed); return { m: q.lit > 0.88 && m === 'rock' ? 'amethyst' : m, s: 0.5 + tone + 0.24 * (q.tone - 0.5) + 0.32 * dot(lit(n), LIGHT) - 0.36 * ss(0.32, 0.06, q.gap) - 0.35 * i.cav + 0.25 * (i.ridge - 0.3) }; },
  });
}

/**
 * A crystal: `n` flat sides swelling to a shoulder at `neck`, then slanting to a point; each side one tone, a few of them golden (`gilt`), like the
 * rock it grew from; dark at the root.
 */
function prism(S, name, { at, dir, L, W, n = 6, neck = 0.6, out = [0, -1, 0], flat = 0.85, m = 'amethyst', tone = 0, gilt = 0.2, skin, root = 0.3, off = 0.25, foot = 0.62 }, R) {
  const D = unit(dir); const U = across(out, D); const B = cross(D, U); const spin = R() * 0.6;
  const ring = (h, r, slant = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + spin; return add(add(at, mul(D, L * h + slant * Math.cos(a + 1) * W)), add(mul(B, Math.cos(a) * r), mul(U, Math.sin(a) * r * flat))); });
  const rings = [ring(-0.1, W * foot), ring(neck, W, 0.22)]; const tip = add(add(at, mul(D, L)), mul(B, off * W * (R() - 0.5) * 2)); const v = []; const T = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n; const g0 = R() < gilt; const g1 = g0 || R() < gilt * 0.5; const push = (q, s, mm) => { let g = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (dot(g, sub(q[0], add(at, mul(D, L * 0.4)))) < 0) g = mul(g, -1); const o = v.length; const lit = 0.52 + 0.32 * dot(g, LIGHT) + (R() - 0.5) * 0.18 + (R() > 0.82 ? 0.16 : 0) + tone - 0.09; q.forEach((p, k) => v.push({ p, n: g, m: mm, s: lit + s[k], ao: 0.35, skin: skin(p) })); for (let k = 1; k + 1 < q.length; k++) T.push(o, o + k, o + k + 1); };
    push([rings[0][i], rings[0][j], rings[1][j], rings[1][i]], [-root, -root, 0.06, 0.06], g0 ? 'rock' : m); push([rings[1][i], rings[1][j], tip], [0.08, 0.08, 0.26], g1 ? 'rock' : m);
  }
  pushMesh(S, name, v, T, 0.35);
}

const FLAT = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function torso(S, R) {
  const f = field([-11, -6.4, 8], [11, 8, 27], 0.24);
  f.add(ell([7.4, 5.0, 5.0], [0, 0.8, 20.6])); f.add(ell([4.4, 3.9, 4.4], [0, 1.6, 14.4]), 1.6); f.add(ell([4.6, 3.8, 3.0], [0, 1.8, 11.6]), 1.0);
  for (const m of [1, -1]) { f.add(rbox([2.7, 1.3, 2.3], [m * 3.1, -3.1, 20.4], 0.9, [unit([1, m * 0.25, 0]), unit([-m * 0.25, 1, 0.12]), unit([0, -0.12, 1])]), 0.25); f.add(ell([3.4, 3.4, 3.2], [m * 7.6, 0.6, 22.4]), 0.8); }
  f.add(cone([0, -0.6, 22.6], [0, -4.4, 24.8], 4.0, 3.2), 1.0);
  hewn(S, 'torso', f, { c: 3.3, seed: 8, tris: 3400, skin: trunkW });
  rock(S, 'heart stone', { at: [0, -3.1, 16.8], r: [1.9, 1.0, 1.7], R, m: 'amethyst', tone: 0.1, turn: FLAT, skin: () => [['chest', 1]] });
}

/** The line the lips meet along: a broad, grim arch. */
const lip = (x, y) => 23.9 - 0.085 * x * x - 0.05 * Math.max(0, y + 9);
function head(S) {
  const f = field([-6.4, -13.4, 19.6], [6.4, 1.2, 32], 0.17);
  f.add(ell([4.6, 4.9, 4.4], HC)); f.add(ell([3.9, 2.7, 2.1], [0, -9.2, 24.6]), 0.9); f.add(cone([0, -8.2, 29.0], [0, -11.4, 25.5], 1.3, 0.95), 0.9);
  for (const m of [1, -1]) {
    f.add(cone([m * 0.7, -10.9, 26.9], [m * 4.5, -7.4, 29.0], 0.95, 0.7), 0.35);                                  // the brow, a heavy bar
    f.add(rbox([0.9, 2.3, 1.7], [m * 4.2, -6.6, 24.8], 0.5, [unit([1, -m * 0.3, 0]), unit([m * 0.3, 1, 0]), [0, 0, 1]]), 0.5);   // the cheek plate
    f.sub(ell([1.7, 0.8, 0.95], add(EYES[m > 0 ? 'L' : 'R'].at, [0, -0.35, 0]), EYES[m > 0 ? 'L' : 'R'].axes), 0.3); f.sub(ell([0.26, 0.5, 0.2], [m * 0.62, -11.95, 25.3]), 0.1);
  }
  // the plates of the forehead, fanning up from the nose, and a seam down each cheek: cut into the rock
  const cut = (pts) => { const q = pts.map(([x, z]) => onto(f, [x, -13.2, z], [0, 1, 0])); for (let i = 0; i + 1 < q.length; i++) f.sub(cone(q[i], q[i + 1], 0.2, 0.2), 0.12); };
  for (const m of [1, -1]) for (const l of [[[0.5, 27.4], [0.9, 28.6], [1.0, 29.6]], [[1.5, 28.2], [2.1, 28.9], [2.4, 29.4]], [[2.9, 25.6], [3.3, 24.8], [3.1, 24.1]]]) cut(l.map(([x, z]) => [m * x, z]));
  f.sub({ lo: [-6, -13, 19.4], hi: [6, 1, 24.6], d: (x, y, z) => (z - lip(x, y)) * 0.95 }, 0.1); f.sub(ell([2.5, 2.7, 1.0], [0, -8.0, 23.8]), 0.1);
  // behind the face the skull is as rough as the rest of it
  const rough = (y) => ss(-9.4, -7.6, y); f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 0.8 || y < -9.4) return 0; const q = cell([x, y, z], 2.7, 77); return rough(y) * (0.3 * (q.tone - 0.5) - 0.2 * ss(0.32, 0, q.gap)); });
  const roof = (p, n) => p[2] < 24.9 && n[2] < -0.1 && Math.hypot(p[0] / 2.6, (p[1] + 8.0) / 2.8) < 1.02;
  S.surface('head', f, {
    tris: 3000, crease: 0.7, ao: 0.4, colour: 1.4, error: 0.025, whole: true, skin: headW,
    paint: (p, n, { cav, ridge }) => (roof(p, n) ? { m: 'mouth', s: 0.3 } : { m: 'rock', s: 0.66 + 0.3 * dot(n, LIGHT) - 0.6 * cav + 0.32 * (ridge - 0.3) - 0.2 * ss(-3, 0, p[1]) + 0.04 * Math.sin(p[0] * 2.2 + p[2] * 1.7) - 0.3 * rough(p[1]) * ss(0.3, 0.06, cell(p, 2.7, 77).gap) }),
  });
  const j = field([-5.6, -12.6, 19], [5.6, -1.6, 25], 0.16); j.add(ell([4.3, 4.6, 2.6], [0, -6.6, 23.4])); j.add(ell([3.5, 2.2, 1.8], [0, -9.1, 23.2]), 0.7); j.and({ d: (x, y, z) => (z - lip(x, y) + 0.1) * 0.95, lo: j.lo, hi: j.hi }, 0.14); j.sub(ell([2.6, 2.9, 1.5], [0, -7.9, 23.8]), 0.12);
  const inn = (p) => p[2] > 22.2 && Math.hypot(p[0] / 2.7, (p[1] + 7.9) / 3.0, (p[2] - 23.8) / 1.6) < 1.07;
  S.surface('jaw', j, { tris: 1000, crease: 0.7, ao: 0.4, colour: 1.4, error: 0.025, whole: true, skin: () => [['jaw', 1]], paint: (p, n, { cav, ridge }) => (inn(p) ? { m: 'mouth', s: 0.36 } : { m: 'rock', s: 0.58 + 0.3 * dot(n, LIGHT) - 0.6 * cav + 0.35 * (ridge - 0.3) - 0.12 * ss(22.4, 21, p[2]) }) });
}

function face(S) {
  const look = !!process.env.LOOK;
  for (const s of SIDES) {
    const m = sideOf(s); const E = EYES[s]; const place = placeAt(E.at, E.axes);
    // the lid is what the eye lies on: rock, so the shut eye is a shut eye
    const l = field([-2, -1, -1.5], [2, 1.2, 1.5], 0.12); l.add(ell([1.62, 0.62, 0.98], [0, 0.42, 0])); S.surface(`lid ${s}`, l, { tris: 140, place, ao: 0.2, whole: true, skin: headW, paint: (p) => ({ m: 'rock', s: 0.56 - 0.14 * p[2] }) });
    const e = field([-1.9, -0.8, -1.2], [1.9, 0.8, 1.2], 0.08); e.add(ell([1.4, 0.4, 0.78], [0, 0.12, 0])); e.sub({ lo: [-3, -2, -1], hi: [3, 2, 3], d: (x, y, z) => 0.45 - 0.05 * x * m - z }, 0.06);
    S.surface(`eye ${s}`, e, { tris: 260, place, ao: 0, occludes: false, colour: 1.6, error: 0.02, skin: () => [[`eye${s}`, 1]], paint: (p) => { const r = Math.hypot(p[0] / 1.4, p[2] / 0.78); if (r > 0.9) return { m: 'ink', s: 0.1 }; const q = Math.hypot((p[0] + m * 0.15) / 0.42, p[2] / 0.6); return q < 1 ? { m: 'eye', s: 1, glow: 0.4 } : { m: 'eye', s: mix(0.75, 0.25, ss(0.2, 0.9, r)), glow: 0.35 }; } });
    if (!look) S.sweep(`shut ${s}`, { pts: [[-1.35, 0.05], [-0.6, -0.22], [0.2, -0.26], [1.35, 0.1]].map(([x, z]) => place.p([x, -0.24 + 0.12 * x * x, z])), seg: 6, sides: 5, up: [0, -1, 0], width: (t) => 0.17 * (0.4 + 0.6 * Math.sin(Math.PI * t)), thick: 0.15, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.1 }), skin: () => [[`shut${s}`, 1]] });
  }
}

/** The mane: a fringe of short golden crystals round the brow, long violet ones behind it, a starburst on the back round a ball of quartz. */
function mane(S, R) {
  const j = (a) => (R() * 2 - 1) * a;
  // on the head: from cheek to cheek over the crown
  for (let i = 0; i < 9; i++) { const g = mix(-112, 112, i / 8) * DEG; const c = Math.cos(g); const x = Math.sin(g); prism(S, `fringe ${i}`, { at: [x * 3.9, -5.6 + 0.6 * Math.abs(x), HC[2] + 0.4 + c * 3.7], dir: [x * 0.95, -0.12, c * 0.9 + 0.3], L: 4.8 + 1.8 * Math.max(0, c) + j(0.5), W: 1.25, gilt: i % 2 ? 0.3 : 0.85, skin: headW, neck: 0.55 }, R); }
  for (let i = 0; i < 10; i++) { const g = (mix(-118, 118, i / 9) + j(3)) * DEG; const c = Math.cos(g); const x = Math.sin(g); prism(S, `crown ${i}`, { at: [x * 3.8, -3.0, HC[2] - 0.2 + c * 3.4], dir: [x, 0.3, c * 0.95 + 0.22], L: (i % 2 ? 8.6 : 10.6) + 1.6 * Math.max(0, c), W: i % 2 ? 1.45 : 1.8, gilt: 0.16, skin: () => [['head', 0.75], ['chest', 0.25]] }, R); }
  // over the shoulders, between the head and the back
  for (const [i, [x, y, z, dx, dy, L]] of [[2.4, 0.4, 25.4, 0.5, 0.35, 8.4], [-2.6, 0.6, 25.2, -0.55, 0.4, 7.6], [5.2, 0.6, 24.6, 0.9, 0.3, 6.6], [-5.2, 0.4, 24.6, -0.95, 0.35, 7.0], [0.1, 2.2, 25.0, 0.05, 0.6, 9.0], [3.6, 2.8, 24.0, 0.75, 0.7, 7.4], [-3.6, 2.8, 24.0, -0.7, 0.75, 7.8]].entries()) prism(S, `ridge ${i}`, { at: [x, y, z], dir: [dx, dy, 1], L, W: 1.5, gilt: 0.16, skin: () => [['chest', 0.6], ['mane', 0.4]] }, R);
  // on the back: two rounds, the upper ones long
  const C = [0, 5.0, 21.4]; const n = unit([0, 1, 0.12]); const up = across([0, 0, 1], n); const sd = cross(up, n);
  const burst = (name, k, lift, a0, len, W) => { for (let i = 0; i < k; i++) { const g = ((i / k) * 360 + a0 + j(5)) * DEG; const c = Math.cos(g); const d = add(add(mul(up, c), mul(sd, Math.sin(g))), mul(n, lift)); prism(S, `${name} ${i}`, { at: add(C, mul(unit(d), 1.0)), dir: d, out: n, L: len * (1 + 0.32 * Math.max(-0.35, c)) * (1 + j(0.09)), W: W * (1 + j(0.12)), gilt: 0.17, flat: 0.75, skin: () => [['mane', 1]] }, R); } };
  burst('burst', 12, 0.16, 0, 10.4, 1.7); burst('burst b', 9, 0.62, 18, 7.2, 1.45);
  rock(S, 'back stone', { at: add(C, [0, 2.6, 0.4]), r: 2.0, R, split: 1, knock: 0.05, m: 'amethyst', tone: 0.2, skin: () => [['mane', 1]] });
}

function arms(S, R) {
  for (const s of SIDES) {
    const m = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const seed = s === 'L' ? 31 : 57;
    const W = skinBy([[`arm${s}`, cone(a, e, 3.4, 3.0)], [`fore${s}`, cone(e, w, 3.4, 3.6)]], 1.6);
    const f = field([0, 1, 2].map((k) => Math.min(a[k], e[k], w[k]) - 5.4), [0, 1, 2].map((k) => Math.max(a[k], e[k], w[k]) + 5.4), 0.24);
    f.add(ell([4.3, 4.2, 4.2], add(a, [m * 1.0, 0, -0.4]))); f.add(cone(a, e, 3.5, 3.2), 0.5); f.add(ell([3.9, 4.0, 3.8], add(e, [m * 0.5, 0.6, -0.6])), 0.5); f.add(cone(lerp3(e, w, 0.2), lerp3(e, w, 0.85), 3.9, 3.7), 0.4);
    hewn(S, `arm ${s}`, f, { c: 2.9, seed, tris: 2300, skin: W, step: 0.5 });
    // the boss: ring in ring, a gem in the middle
    const N = unit([m * 0.74, -0.66, 0.12]); const Z = across([0, 0, 1], N); const X = cross(Z, N); const at = add(lerp3(a, e, 0.38), mul(N, 3.0)); const P = placeAt(at, [X, mul(N, 1), Z]); const sk = () => [[`arm${s}`, 1]]; const lit = (n) => P.n(n);
    const ring = (name, r0, r1, y0, y1, k, tris, o = {}) => {
      const g = field([-r1 - 0.6, y0 - 0.7, -r1 - 0.6], [r1 + 0.6, y1 + 0.7, r1 + 0.6], 0.17); const mid = (r0 + r1) / 2; const hw = (r1 - r0) / 2;
      g.add({ lo: [-r1, y0, -r1], hi: [r1, y1, r1], d: (x, y, z) => { const rr = Math.hypot(x, z); const q = Math.abs(rr - mid) / hw; const top = y1 - 0.95 * Math.max(0, q - 0.45); const an = (Math.atan2(z, x) / (Math.PI * 2) + 1) * k + 0.3; const c = Math.abs(an - Math.round(an)) * (Math.PI * 2 * rr) / k; return Math.max((Math.abs(rr - mid) - hw) * 0.9, (y - top + 0.3 * ss(0.32, 0, c)) * 0.85, y0 - y); } });
      S.surface(name, g, { tris, place: P, crease: 0.5, ao: 0.4, colour: 1.4, error: 0.025, whole: true, skin: sk, ...o, paint: (p, n, { cav, ridge }) => { const an = (Math.atan2(p[2], p[0]) / (Math.PI * 2) + 1) * k + 0.3; const c = Math.abs(an - Math.round(an)) * (Math.PI * 2 * Math.hypot(p[0], p[2])) / k; return { m: 'rock', s: 0.6 + 0.08 * Math.sin(Math.floor(an + 0.5) * 2.6) + 0.32 * dot(lit(n), LIGHT) - 0.45 * cav + 0.3 * (ridge - 0.3) - 0.3 * ss(0.22, 0.06, c) }; } });
    };
    ring(`boss outer ${s}`, 3.7, 5.7, -3.4, 0.6, 8, 900); ring(`boss inner ${s}`, 1.3, 2.9, -1.6, 0.85, 6, 520);
    const g = field([-4.6, -2.6, -4.6], [4.6, 0.4, 4.6], 0.24); g.add({ lo: [-4.2, -2.4, -4.2], hi: [4.2, 0, 4.2], d: (x, y, z) => Math.max(Math.hypot(x, z) - 4.1, Math.abs(y + 1.3) - 1.1) }); S.surface(`boss bed ${s}`, g, { tris: 160, place: P, ao: 0.4, skin: sk, paint: (p, n) => ({ m: 'steel', s: 0.42 + 0.25 * dot(lit(n), LIGHT) + 0.1 * Math.sin(p[0] * 2 + p[2] * 3) }) });
    for (let i = 0; i < 7; i++) { const g2 = (i / 7) * Math.PI * 2 + 0.4; prism(S, `boss chip ${s}${i}`, { at: P.p([Math.cos(g2) * 3.3, -0.4, Math.sin(g2) * 3.3]), dir: P.n([Math.cos(g2) * 0.3 - Math.sin(g2) * 0.4, 1, Math.sin(g2) * 0.3 + Math.cos(g2) * 0.4]), L: 1.5, W: 0.62, n: 5, gilt: 0, tone: 0.1, skin: sk }, R); }
    rock(S, `boss gem ${s}`, { at: P.p([0, 0.1, 0]), r: [1.7, 1.7, 1.5], R, split: 1, knock: 0.04, m: 'amethyst', tone: 0.24, turn: [X, Z, N], skin: sk });
    // the fist: a block of rock, three thick fingers and a thumb, a claw of quartz on each
    const y = CLAW[s]; const z = across([m * 0.5, -0.8, 0.25], y); const x = cross(y, z); const H = placeAt(w, [x, y, z]); const hand = () => [[`hand${s}`, 1]];
    const h = field([-5, -3.4, -4.6], [5, 6, 4.6], 0.2); h.add(rbox([2.9, 2.3, 2.2], [0, 1.0, 0], 1.1)); for (const i of [-1, 0, 1]) { h.add(rbox([0.98, 1.6, 1.25], [i * 2.0, 3.1 - Math.abs(i) * 0.3, 0.6], 0.55), 0.06); } h.add(rbox([1.0, 1.7, 1.0], [-m * 2.9, 1.5, -1.2], 0.6, [unit([1, m * 0.35, 0]), unit([-m * 0.35, 1, 0]), [0, 0, 1]]), 0.08);
    hewn(S, `fist ${s}`, h, { c: 3.0, seed: seed + 2, deep: 0.12, step: 0.24, tris: 1000, place: H, lit: H.n, skin: hand, tone: 0.04, whole: true });
    for (const [i, [px, py, pz, dx, L]] of [[-2.1, 4.0, 0.7, -0.14, 3.7], [0, 4.4, 0.7, 0, 4.2], [2.1, 4.0, 0.7, 0.14, 3.7], [-m * 3.2, 2.9, -1.3, -m * 0.15, 2.8]].entries()) prism(S, `claw ${s}${i}`, { at: H.p([px, py - 0.6, pz]), dir: H.n([dx, 1, 0.12]), out: z, L, W: 1.05, n: 5, neck: 0.35, gilt: 0.18, tone: 0.06, skin: hand }, R);
    // crystals breaking out along the outer edge of the forearm, tips down and out
    const fd = unit(sub(w, e)); const o = across([m, 0.25, 0], fd); const bk = cross(fd, o);
    for (const [i, [t, k, L, W2]] of [[0.12, 0.2, 5.0, 1.35], [0.36, -0.5, 5.6, 1.45], [0.4, 0.75, 4.8, 1.25], [0.64, 0.1, 6.2, 1.5], [0.72, -0.9, 4.6, 1.2], [0.78, 0.95, 5.2, 1.3], [0.96, -0.25, 5.4, 1.35], [0.98, 0.55, 4.8, 1.2]].entries()) { const q = unit(add(o, mul(bk, k))); prism(S, `edge ${s}${i}`, { at: add(lerp3(e, w, t), mul(q, 2.9)), dir: add(mul(q, 0.75), mul(fd, 0.95)), out: bk, L, W: W2, gilt: 0.15, skin: () => [[`fore${s}`, 1]] }, R); }
  }
}

function legs(S, R) {
  for (const s of SIDES) {
    const m = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const seed = s === 'L' ? 73 : 91;
    const W = skinBy([['body', ell([3.2, 3, 2.4], [0, 1.8, 12])], [`leg${s}`, cone(h, k, 2.7, 2.6)], [`shin${s}`, cone(k, a, 2.6, 2.3)], [`foot${s}`, cone([a[0], a[1], 1.6], [a[0] + m * 0.6, a[1] - 2.6, 1.3], 2.4, 2.2)]], 1.5);
    const t = m * 17 * DEG; const axes = [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]; const Q = placeAt([a[0], a[1], 0], axes);
    const f = field([Math.min(0, m * 13), -8.4, -0.6], [Math.max(0, m * 13), 6, 15.4], 0.23);
    f.add(cone(h, k, 3.0, 2.8)); f.add(ell([3.0, 2.8, 2.6], add(k, [0, 0.2, 0])), 0.3); f.add(cone(add(k, [0, 0.3, -0.6]), add(a, [0, 0, -0.4]), 2.7, 2.8), 0.4); f.add(ell([3.1, 3.3, 1.9], Q.p([0, -0.6, 1.5]), axes), 0.4);
    for (const i of [-1, 0, 1]) f.add(ell([1.2, 1.9, 1.3], Q.p([i * 2.0, -3.2 + Math.abs(i) * 0.6, 1.2]), axes), 0.15); f.sub(rbox([20, 20, 3], [0, 0, -3], 0.05), 0.2);
    hewn(S, `leg ${s}`, f, { c: 2.8, seed, tris: 1700, skin: W });
    rock(S, `knee ${s}`, { at: add(k, [m * 0.3, -2.5, 0.2]), r: [2.2, 1.35, 2.4], R, m: 'amethyst', tone: 0.14, turn: [unit([1, m * 0.2, 0]), unit([-m * 0.2, 1, 0]), [0, 0, 1]], skin: () => [[`leg${s}`, 0.5], [`shin${s}`, 0.5]] });
    for (const i of [-1, 0, 1]) prism(S, `toe ${s}${i}`, { at: Q.p([i * 2.1, -4.0 + Math.abs(i) * 0.6, 1.25]), dir: Q.n([i * 0.18, -1, -0.16]), out: [0, 0, 1], L: 3.2, W: 1.1, n: 5, neck: 0.35, gilt: i ? 0.2 : 0.9, tone: 0.04, skin: () => [[`foot${s}`, 1]] }, R);
    for (const [i, [z, L, dy]] of [[5.4, 3.2, 0.7], [3.4, 2.8, 0.5], [3.0, 2.8, 1.4]].entries()) prism(S, `spur ${s}${i}`, { at: [a[0] + m * (i === 2 ? 0.6 : 2.0), a[1] + (i === 2 ? 2.2 : 1.2), z], dir: [m * (i === 2 ? 0.3 : 1), dy, 0.25], out: [0, 0, 1], L, W: 0.95, n: 5, gilt: 0.1, skin: () => [[`shin${s}`, 1]] }, R);
  }
}

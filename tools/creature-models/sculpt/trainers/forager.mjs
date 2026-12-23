// The Forager (the wilds): he has slept outside for twenty years and knows where the morels are. Forty-five, wiry, sly, never in a hurry.
//
// Reads as: a wide floppy felt hat pushed so far back that it stands round his head like a halo, a jay's feather and a fishing fly in its band;
// an auburn beard he forgot to shave, grey at the temples, a half smile with one gold tooth; an olive waistcoat full of pockets over a rust
// checked shirt; and behind him the house he carries: a frame pack with a bedroll, a pan, a rope, his stick and today's herbs.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, DEG, SKIN, SIDES, across, add, cloth, cone, cross, dot, ell, field, lerp3, mix, mul, only, onto, person, plan, rbox, rng, sg, spline, ss, sub, unit, wind } from './_human.mjs';
import { armholes, buckle, laces, patch, studs, sunLines } from './_rough.mjs';

export const P = plan({ legs: 1.0, torso: 1.04, arms: 1.05, wide: 1.13, hips: 1.08, limb: 1.05, head: 1.02, stance: 1.08 });
/** Torso heights as the witness wears them (hips at 18.5), brought to this body. */
const U = (z) => P.hipZ + (z - 18.5) * P.torso;
const L = (z) => 2.3 + (z - 2.3) * P.legs;
/** Joints of the rig that the sculpt has to know. */
export const AT = { hat: P.h([0, 5.6, -0.8]), feather: P.h([4.3, 0.1, 3.9]), herbs: [-5.3, 5.4, U(28.6)], pan: [-1.7, 7.8, U(28.4)] };

export const RAMPS = {
  ...BASE, skin: SKIN.tan,
  hair: [[0, '#2c0d0a'], [0.25, '#5e1f12'], [0.5, '#96391a'], [0.75, '#c8602a'], [1, '#f0a05c']],
  grey: [[0, '#3e160e'], [0.3, '#7c3a22'], [0.6, '#b47250'], [1, '#e8b894']],
  iris: [[0, '#2a1a08'], [0.35, '#6e5a1a'], [0.7, '#b09a3a'], [1, '#ecdc8c']],
  eyeW: [[0, '#a08c98'], [0.5, '#e8dfe0'], [1, '#fffaf4']],
  gold: [[0, '#8a4a0c'], [0.5, '#f0a820'], [1, '#ffe48a']],
  shirt: [[0, '#4a100c'], [0.3, '#8c2412'], [0.55, '#c8441c'], [0.8, '#e8703a'], [1, '#ffae78']],
  trim: [[0, '#4a100c'], [0.3, '#8c2412'], [0.55, '#c8441c'], [0.8, '#e8703a'], [1, '#ffae78']],   // the bands of the check, the hat's ribbon, stripes: a palette may set them against the shirt
  check: [[0, '#7a5238'], [0.5, '#e8bf8c'], [1, '#fff0cc']],
  vest: [[0, '#241a0c'], [0.28, '#4c3a14'], [0.55, '#7c6120'], [0.8, '#a28232'], [1, '#d0b060']],
  vest2: [[0, '#1e130a'], [0.3, '#3e2910'], [0.6, '#66481a'], [1, '#9c7434']],
  hat: [[0, '#2e170e'], [0.28, '#5f3519'], [0.55, '#94592a'], [0.8, '#be8248'], [1, '#e8b880']],
  trouser: [[0, '#2c1012'], [0.3, '#5a2c24'], [0.55, '#8c4c36'], [0.8, '#b87452'], [1, '#e4a884']],
  canvas: [[0, '#5a3a20'], [0.28, '#94683a'], [0.55, '#cc9c5c'], [0.8, '#eac488'], [1, '#ffe8bc']],
  wool: [[0, '#5e4030'], [0.3, '#a88464'], [0.6, '#e4c79c'], [1, '#fff4dc']],
  blue: [[0, '#0c2c5a'], [0.35, '#1c62a4'], [0.65, '#3c9ed8'], [1, '#b0e8fa']],
  wood: [[0, '#33170e'], [0.45, '#7a4322'], [0.8, '#b87742'], [1, '#e6b078']],
  rope: [[0, '#54301c'], [0.35, '#a5683a'], [0.65, '#e0a468'], [1, '#ffdca4']],
  iron: [[0, '#17141a'], [0.35, '#332e35'], [0.65, '#565057'], [0.85, '#8a8488'], [1, '#c8c0c0']],
  herb: [[0, '#173a16'], [0.35, '#2f6e22'], [0.65, '#64a834'], [1, '#c4e878']],
  bloom: [[0, '#5a1a5e'], [0.5, '#a848a8'], [1, '#f0a8e4']],
  thread: [[0, '#8a5a36'], [0.5, '#e4b880'], [1, '#fff0cc']],
  copper: [[0, '#4a1f16'], [0.4, '#a4532c'], [0.7, '#db8c4e'], [1, '#ffd3a0']],
  gem: [[0, '#1f4a10'], [0.5, '#5cae24'], [0.8, '#a8e45c'], [1, '#f0ffc4']],
  gem2: [[0, '#8a2f0c'], [0.5, '#f08a24'], [0.8, '#ffc65a'], [1, '#fff3c4']],
};

const az = (x, y) => Math.atan2(x, -y);

export function make({ ramps = {} } = {}) {
  const RR = { ...RAMPS, ...ramps };
  const S = sculpture(RR); const T = person(S, P, RR); const { J, h, k } = P; const R = rng(37); const j = (a) => (R() * 2 - 1) * a;
  const trunk = T.near(['root', 'chest']); const pack = only('pack');

  face(T, P, S, j);
  hat(T, P, S);

  // ---- the shirt: rust, checked, sleeves rolled over the elbow
  const sd = {}; const se = {}; const fd = {};
  for (const s of SIDES) { sd[s] = unit(sub(J.elbow[s], J.shoulder[s])); fd[s] = unit(sub(J.wrist[s], J.elbow[s])); se[s] = add(J.elbow[s], mul(sd[s], -0.35)); }
  T.garment('neck skin', { lo: [-3.4, -3, U(25)], hi: [3.4, 2.6, U(30.4)], h: 0.24, tris: 130, m: 'skin', skin: T.near(['chest', 'neck']), add: [[ell([3.0, 1.9, 2.2], [0, 0.0, U(26.6)]), 0], [cone([0, 0.35, U(27)], [0, 0.3, U(30.2)], 1.4, 1.2), 0.9]], paint: (p, n, { cav }) => ({ m: 'skin', s: 0.68 - 0.7 * cav + 0.1 * n[2] }) });
  const armCut = (x, y, z) => { const s = x > 0 ? 'L' : 'R'; return Math.min(dot(sub([x, y, z], se[s]), sd[s]), Math.abs(x) - 4.6); };
  const open = (z) => 0.05 + 1.25 * ss(U(26.2), U(28.9), z);
  const sh = T.garment('shirt', { lo: [-9, -3.6, U(18.2)], hi: [9, 3.8, U(30.2)], h: 0.21, tris: 950, whole: true, m: 'shirt', crease: 1.1, skin: T.near(['root', 'chest', 'neck', 'arm*']),
    add: [[ell([3.05, 2.2, 3.3], [0, 0.1, U(21.4)]), 0], [ell([3.6, 2.3, 3.2], [0, 0.15, U(25.7)]), 2], [cone([-3.5, 0.35, P.shZ - 0.45], [3.5, 0.35, P.shZ - 0.45], 1.35), 1.5], ...SIDES.map((s) => [cone(add(J.shoulder[s], [0, 0, -0.4]), add(J.elbow[s], mul(sd[s], 0.6)), 1.38, 1.62), 1.0]), [cone([0, 0.4, U(27.8)], [0, 0.4, U(29.6)], 1.95, 1.75), 0.8]],
    folds: (x, y, z) => { const a = Math.abs(x); const arm = ss(4.6, 5.6, a); return 0.13 * arm * Math.sin(z * 3.0 + a * 2.2 + y * 1.3) + 0.08 * (1 - arm) * Math.sin(z * 2.4 + a * 1.4); },
    cut: (x, y, z) => Math.max(U(18.6) - z, z - U(29.2) - 0.3 * y, Math.min(open(z) - Math.abs(x), -0.5 - y, z - U(26.2)), armCut(x, y, z)), paint: cloth('shirt', { s: 0.62, cav: 0.85 }) });
  const stripe = (n, pts, w, m, s, skin) => T.line(`check ${n}`, sh, pts, { w, m, s, seg: 6, lift: 0.085, skin, ao: 0.35 });
  for (const s of SIDES) {
    const E = sd[s]; const X = across([0, -1, 0], E); const Y = cross(E, X); const sk = T.near(['chest', `arm${s}`]); const len = 5.0;
    const on = (t, a) => { const c = add(J.shoulder[s], mul(E, t)); const d = add(mul(X, Math.cos(a)), mul(Y, Math.sin(a))); let q = 0.8; while (q < 2.4 && sh.at(...add(c, mul(d, q))) < 0) q += 0.05; return add(c, mul(d, q)); };
    for (let i = 0; i < 4; i++) { const t = 0.7 + i * 1.22; for (const [q, w, m, v] of [[0, 0.24, 'trim', 0.16], [0.42, 0.07, 'check', 0.7]]) for (const half of [0, 1]) stripe(`ring ${s}${i}${m}${half}`, Array.from({ length: 6 }, (_, c) => on(t + q, (half + c / 5) * Math.PI + 0.3)), w, m, v, sk); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.2; for (const [q, w, m, v] of [[0, 0.22, 'trim', 0.2], [0.24, 0.065, 'check', 0.72]]) stripe(`long ${s}${i}${m}`, Array.from({ length: 5 }, (_, c) => on(0.2 + (c / 4) * (len - 0.4), a + q)), w, m, v, sk); }
    T.cuff(`roll ${s}`, add(se[s], mul(sd[s], -0.2)), sd[s], 1.62, { w: 0.62, t: 0.3, m: 'shirt', s: 0.72, n: 13, sides: 6, skin: T.near([`arm${s}`]) });
    T.cuff(`roll edge ${s}`, add(se[s], mul(sd[s], -0.72)), sd[s], 1.68, { w: 0.13, t: 0.26, m: 'check', s: 0.62, n: 13, sides: 4, skin: T.near([`arm${s}`]) });
  }
  const fr = (x, z) => onto(sh, [x, -8, z], [0, 1, 0], 0);
  for (const [i, z] of [19.7, 21.3, 22.9, 24.5, 26.1].entries()) { stripe(`front ${i}a`, [-2, -1, 0, 1, 2].map((x) => fr(x, U(z))), 0.24, 'trim', 0.16, trunk); stripe(`front ${i}b`, [-2, -1, 0, 1, 2].map((x) => fr(x, U(z + 0.42))), 0.07, 'check', 0.7, trunk); }
  for (const x of [-1.15, 1.15]) for (const [q, w, m, v] of [[0, 0.22, 'trim', 0.2], [0.34, 0.065, 'check', 0.72]]) stripe(`down ${x}${m}`, [19.2, 21, 23, 25, 26.6].map((z) => fr(x + q * Math.sign(-x), U(z))), w, m, v, trunk);
  stripe('placket', [19.2, 21, 23, 25, 26.3].map((z) => fr(0, U(z))), 0.36, 'shirt', 0.7, trunk);
  for (const z of [20.5, 22.1, 23.7, 25.3]) T.ball(`button ${z}`, onto(sh, [0, -8, U(z)], [0, 1, 0], 0.1), 0.19, { m: 'wood', s: 0.8, flat: 0.5, seg: 6, rings: 3, skin: trunk });
  // the collar, open, its points lying on the waistcoat
  T.garment('collar', { lo: [-4, -4, U(27)], hi: [4, 4, U(31)], h: 0.19, tris: 260, whole: true, m: 'shirt', hollow: 0.36, skin: T.near(['chest', 'neck']), add: [[cone([0, 0.45, U(27.3)], [0, 0.35, U(30.6)], 2.55, 2.0), 0]],
    cut: (x, y, z) => { const a = Math.abs(az(x, y - 0.4)); return Math.max(U(28.15) - 0.55 * ss(1.4, 0.45, a) - z, z - U(29.75) - 0.12 * y, Math.min(0.85 + 0.5 * (z - U(28.4)) - Math.abs(x), -0.4 - y)); }, paint: cloth('shirt', { s: 0.74, cav: 0.5 }) });

  // ---- the waistcoat: waxed, open, pockets wherever one would go
  const gap = (z) => 0.62 + 1.5 * ss(U(23.5), U(28.6), z) + 0.25 * ss(U(21), U(19), z);
  const hole = (z) => 4.7 - 0.5 * ss(U(27.6), U(24.6), z) + 0.35 * ss(U(24.6), U(22), z);
  const vM = { lo: [-5.8, -4.4, U(17.8)], hi: [5.8, 4.2, U(30.2)] };
  const vA = [[ell([3.55, 2.65, 3.7], [0, 0.15, U(21.0)]), 0], [ell([3.95, 2.65, 3.3], [0, 0.2, U(25.7)]), 2], [cone([-3.9, 0.35, P.shZ - 0.3], [3.9, 0.35, P.shZ - 0.3], 1.68), 1.5], [cone([0, 0.5, U(27.8)], [0, 0.45, U(29.6)], 2.35, 2.25), 0.8]];
  const vf = T.garment('vest', { ...vM, h: 0.2, tris: 1050, whole: true, m: 'vest', hollow: 0.46, crease: 1.1, skin: T.near(['root', 'chest', 'neck']), add: vA,
    folds: (x, y, z) => 0.1 * ss(U(24.5), U(20), z) * Math.sin(z * 2.5 + Math.abs(x) * 1.5 + Math.sin(y * 1.7)) + 0.05 * Math.sin(Math.abs(x) * 2.6 - z * 1.2),
    cut: (x, y, z) => Math.max(U(18.75) + 0.1 * y + 0.35 * ss(1.8, 0.7, Math.abs(x)) * (y < 0 ? 1 : 0) - z, Math.min(2.5 - Math.hypot(x, y - 0.45), z - U(27.3)), Math.min(gap(z) - Math.abs(x), -0.4 - y), Math.abs(x) - hole(z)), paint: cloth('vest', { s: 0.52, ridge: 0.6 }) });
  armholes(S, T.garment('vest0', { ...vM, h: 0.2, build: false, add: vA }), hole, { z: U(25.9), skin: trunk });
  for (const o of [1, -1]) T.strap(`edge ${o}`, vf, [[o * (gap(U(28.2)) + 0.2), -2, U(28.2)], [o * (gap(U(26)) + 0.18), -2.6, U(26)], [o * (gap(U(23)) + 0.18), -2.8, U(23)], [o * (gap(U(20.5)) + 0.18), -2.6, U(20.5)], [o * (gap(U(19.2)) + 0.2), -2.5, U(19.2)]], { w: 0.26, t: 0.14, off: 0.02, m: 'leather', s: 0.62, seg: 10, sides: 5, skin: trunk });
  T.ring('hem', vf, { z: (a) => U(19.05) - 0.1 * Math.cos(a * DEG), from: 21, to: 339, n: 26, w: 0.26, t: 0.14, off: 0.02, m: 'leather', s: 0.55, sides: 5, skin: trunk });
  const pocket = (n, x, z, w, hh, { th = 0.32, m = 'vest', flap = 'vest2', bellows = 0 } = {}) => {
    const o = Math.sign(x); const lo = [Math.min(x - w, x + w) - 0.6, -5, z - hh - 0.6]; const hi = [Math.max(x - w, x + w) + 0.6, 0.6, z + hh + 0.8];
    T.panel(`pocket ${n}`, vf, { lo, hi, th: bellows ? (a, b, c) => th + bellows * ss(z + hh, z - hh * 0.6, c) : th, tris: 130, m, skin: trunk, paint: cloth(m, { s: 0.7 }), cut: (a, b, c) => Math.max(Math.abs(a - x) - w, Math.abs(c - z) - hh, b + 0.2) });
    T.panel(`flap ${n}`, vf, { lo, hi, th: th + bellows * 0.4 + 0.16, tris: 110, m: flap, skin: trunk, paint: cloth(flap, { s: 0.74 }), cut: (a, b, c) => Math.max(Math.abs(a - x) - w - 0.12, c - z - hh - 0.18, z + hh * 0.28 - c + 0.22 * Math.abs(a - x), b + 0.2) });
    T.ball(`stud ${n}`, onto(vf, [x, -9, z + hh * 0.45], [0, 1, 0], th + bellows * 0.4 + 0.18), 0.2, { m: 'brass', flat: 0.5, seg: 6, rings: 3, skin: trunk }); void o;
  };
  pocket('L1', 2.55, U(25.0), 0.85, 0.85); pocket('L2', 2.55, U(21.4), 1.05, 1.25, { bellows: 0.3 });
  pocket('R2', -2.6, U(21.4), 1.05, 1.25, { bellows: 0.3 });
  // his right breast: a row of loops with a pencil, a whistle and a sprig in them
  T.strap('loops', vf, [-3.4, -2.8, -2.2, -1.7].map((x) => onto(vf, [x, -9, U(25.2)], [0, 1, 0], 0)), { w: 0.42, t: 0.12, off: 0.2, m: 'leather', s: 0.6, seg: 8, sides: 5, dense: 6, skin: trunk });
  { const at = (x, z, off) => onto(vf, [x, -9, U(z)], [0, 1, 0], off);
    T.tube('pencil', [at(-2.95, 24.6, 0.2), at(-2.95, 25.4, 0.3), at(-3.0, 26.4, 0.34)], { r: 0.17, seg: 3, sides: 6, m: 'gold', s: 0.5, skin: trunk }); T.tube('whistle', [at(-2.4, 24.5, 0.2), at(-2.4, 25.4, 0.3), at(-2.38, 26.1, 0.3)], { r: 0.2, seg: 3, sides: 7, m: 'steel', s: 0.6, skin: trunk });
    for (const [i, [dx, dz]] of [[0.35, 0.9], [-0.1, 1.3], [-0.5, 0.75]].entries()) S.sweep(`sprig ${i}`, { pts: [at(-1.85, 25.0, 0.25), at(-1.85 - dx * 0.4, 25.5 + dz * 0.4, 0.4), at(-1.85 - dx, 25.5 + dz, 0.42)], seg: 5, sides: 4, up: [0, -1, 0.2], round: 0.3, caps: false, ao: 0.2, skin: trunk, width: (t) => 0.32 * Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t)) + 0.02, thick: 0.1, paint: ({ side }) => ({ m: 'herb', s: 0.62 + 0.25 * side }) }); }
  patch(T, 'vest patch', vf, { at: [-2.45, U(23.75)], w: 0.72, h: 0.6, slant: 0.14, m: 'blue', s: 0.5, skin: trunk, tris: 90 });

  // ---- arms bare from the elbow, fingerless gloves
  for (const s of SIDES) {
    const o = sg(s); const E = J.elbow[s]; const W = J.wrist[s];
    T.garment(`forearm ${s}`, { lo: [Math.min(o * 5, o * 9.4), -2.8, U(16.4)], hi: [Math.max(o * 5, o * 9.4), 3, U(25)], h: 0.18, tris: 220, whole: true, m: 'skin', ao: 0.4, skin: T.near([`arm${s}`, `fore${s}`]),
      add: [[cone(add(E, mul(sd[s], -1.6)), E, 1.0, 0.94), 0], [cone(E, W, 0.94, 0.7), 0.4], [ell([0.98, 1.02, 1.6], add(E, mul(sub(W, E), 0.27))), 0.5]], paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.74 - 0.6 * cav + 0.12 * (ridge - 0.3) + 0.06 * n[2] }) });
    T.hand(s, { size: 1.06, tris: 420, curl: [0.4, 0.46, 0.52, 0.58], thumb: 0.45, paint: (p, n, { cav, ridge }) => (p[2] < 2.25 && !(p[0] > 0.95 && p[2] > 1.35) ? { m: 'leather', s: 0.56 - 0.6 * cav + 0.3 * (ridge - 0.3) } : { m: 'skin', s: 0.78 - 0.7 * cav }) });
    T.cuff(`glove ${s}`, add(W, mul(fd[s], -0.5)), fd[s], 0.86, { w: 0.5, t: 0.17, m: 'leather', s: 0.5, n: 12, sides: 5, skin: only(`fore${s}`) });
    if (s === 'R') for (const q of [0.0, 0.34]) T.cuff(`cord ${q}`, add(W, mul(fd[s], -1.5 - q)), add(fd[s], [0.1 - q, 0.12, 0]), 0.84, { w: 0.14, t: 0.13, m: q ? 'blue' : 'rope', s: 0.6, n: 10, sides: 4, skin: only(`fore${s}`) });
  }

  // ---- trousers: heavy canvas, leather on the knees and the seat, tucked into the boots
  const hz = P.hipZ;
  const tf = T.garment('trousers', { lo: [-6, -3.6, 5.8], hi: [6, 3.6, U(21.4)], h: 0.21, tris: 900, whole: true, m: 'trouser', crease: 1.1,
    add: [[ell([3.1, 2.15, 2.2], [0, 0.1, hz + 0.5]), 0], ...SIDES.map((s) => [cone(J.hip[s], add(J.knee[s], [0, 0, 0.4]), 1.92, 1.55), 1.0]), ...SIDES.map((s) => [cone(J.knee[s], add(J.knee[s], [sg(s) * 0.12, 0.35, -4.2]), 1.5, 1.6), 0.8]), ...SIDES.map((s) => [ell([1.85, 1.85, 1.2], add(J.knee[s], [sg(s) * 0.1, 0.35, -2.9])), 0.9])],
    folds: (x, y, z) => { const a = Math.abs(x); return 0.18 * ss(L(11.5), L(8), z) * Math.sin(z * 2.9 + Math.sin(a * 2 + y) * 1.5) + 0.1 * ss(L(12), L(17), z) * Math.sin(z * 1.8 + a * 2.2 + y * 1.2); }, cut: (x, y, z) => 6.6 - z, paint: cloth('trouser', { s: 0.62, cav: 0.9 }) });
  for (const s of SIDES) { const o = sg(s); const x0 = J.knee[s][0]; const z0 = J.knee[s][2] + (o > 0 ? 0.1 : -0.1); const [w, hh] = o > 0 ? [1.05, 1.35] : [1.1, 1.25];
    T.panel(`knee ${s}`, tf, { lo: [x0 - 2, -4, z0 - 2.4], hi: [x0 + 2, 0.4, z0 + 2.4], th: 0.2, tris: 170, m: 'leather', skin: T.near([`leg${s}`, `shin${s}`]), cut: (x, y, z) => (Math.hypot((x - x0) / w, (z - z0) / hh) ** 1 - 1) * 0.9 + (y > -0.2 ? 1 : 0), paint: cloth('leather', { s: 0.66 }) });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; const p = (r) => onto(tf, [x0 + Math.cos(a) * w * r, -9, z0 + Math.sin(a) * hh * r], [0, 1, 0], 0); T.line(`knee stitch ${s}${i}`, tf, [p(0.82), p(0.95)], { w: 0.07, m: 'thread', s: 0.7, seg: 1, lift: 0.28, ao: 0, skin: T.near([`leg${s}`, `shin${s}`]) }); }
  }
  patch(T, 'thigh patch', tf, { at: [-2.5, L(14.9)], w: 0.95, h: 0.75, slant: -0.14, m: 'trim', s: 0.56, skin: T.near(['legR']), tris: 100 });
  const hipf = T.garment('hip', { build: false, lo: [-5, -4, U(16.4)], hi: [5, 4, U(21.6)], h: 0.25, add: [[ell([3.3, 2.35, 3.0], [0, 0.1, U(18.6)]), 0]] });
  T.ring('belt', hipf, { z: U(18.35), w: 0.52, t: 0.2, off: 0.12, m: 'leather', s: 0.5, n: 22, sides: 5, skin: only('root') });
  { const b = onto(hipf, [0, -8, U(18.35)], [0, 1, 0], 0.36); buckle(S, 'belt buckle', b, [0, -1, 0], 0.72, 0.62, only('root')); T.tube('belt pin', [add(b, [-0.6, -0.05, 0]), add(b, [0.5, -0.08, 0])], { r: 0.1, seg: 1, sides: 4, m: 'brass', s: 0.7, up: [0, -1, 0], skin: only('root') }); }

  // ---- boots: nailed, laced, a grey sock turned down over the top
  for (const s of SIDES) {
    const b = T.boot(s, { top: 6.7, r: 1.55, r0: 1.35, toe: 1.14, wide: 1.14, len: 1.04, tris: 420, soleH: 0.62, soleOut: 0.24, folds: (x, y, z) => 0.1 * ss(1.8, 3, z) * ss(6.2, 4.6, z) * Math.sin(z * 4.0 + y), paint: (p, n, q) => { const cap = p[1] < -2.55 && p[2] < 1.85; return cap ? { m: 'leather', s: 0.3 - 0.5 * q.cav + 0.24 * n[2] } : cloth('leather', { s: 0.52, ridge: 0.6 })(p, n, q); } });
    const w = b.place.p; const sk = only(`shin${s}`);
    T.cuff(`sock ${s}`, w([0, 0.1, 6.55]), [0, 0, 1], 1.6, { w: 0.62, t: 0.32, m: 'wool', n: 12, sides: 6, skin: sk, paint: ({ top, side, a }) => ({ m: 'wool', s: 0.64 + 0.14 * top - 0.25 * Math.abs(side) ** 3 }) });
    T.cuff(`sock stripe ${s}`, w([0, 0.1, 6.5]), [0, 0, 1], 1.66, { w: 0.16, t: 0.34, m: 'trim', s: 0.55, n: 12, sides: 4, skin: sk });
    laces(T, b, s, { rows: 4, front: (z) => [-1.75, -1.42, -1.38, -1.4][Math.round((z - 2.35) / 0.85)] });
    studs(T, b, s, [[-1.62, -2.3, 0.34, [-1, -0.2, 0]], [-1.0, -3.5, 0.34, [-0.6, -0.8, 0]], [0, -3.92, 0.34, [0, -1, 0]], [1.0, -3.5, 0.34, [0.6, -0.8, 0]], [1.62, -2.3, 0.34, [1, -0.2, 0]]]);
  }

  // ---- the straps of the pack
  const over = T.garment('over', { build: false, lo: [-6, -5, U(17)], hi: [6, 5, U(31)], h: 0.24, add: vA });
  for (const s of SIDES) { const o = sg(s); const p = [[o * 3.0, 2.9, U(26)], [o * 3.0, 1.6, U(28.4)], [o * 2.95, 0.3, U(29.3)], [o * 2.9, -1.4, U(28.2)], [o * 3.05, -2.5, U(26)], [o * 3.45, -2.1, U(23.6)], [o * 4.0, -0.2, U(22)], [o * 3.6, 2.4, U(21)]];
    T.strap(`pack strap ${s}`, over, p, { w: 0.52, t: 0.17, off: 0.34, seg: 17, sides: 5, dense: 20, m: 'leather', s: 0.7, skin: trunk });
    const q = onto(over, [o * 2.98, -9, U(26.6)], [0, 1, 0], 0.62); buckle(S, `strap buckle ${s}`, q, unit([0, -1, 0.25]), 0.6, 0.42, trunk); }

  packOf(T, S, { pack, j });

  // ---- two orbs on the belt
  T.orb('orb1', [2.75, -2.15, U(17.35)], 1.15, { out: [0.62, -0.78, 0.1], skin: () => [['root', 0.5], ['legL', 0.5]] });
  T.orb('orb2', [-2.75, -2.15, U(17.35)], 1.15, { out: [-0.62, -0.78, 0.1], metal: 'steel', gem: 'gem2', skin: () => [['root', 0.5], ['legR', 0.5]] });
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}

// ---- the head: narrow, weathered, a beard of four days ------------------------------------------------------------------------------
function face(T, P, S, j) {
  const { h, k } = P;
  T.head({ jaw: 0.98, chin: 1.12, cheek: 0.86, nose: 1.35, noseW: 1.12, blush: 0.75, brow: 0.35, long: 0.28, neckR: 1.18, tris: 1280 });
  T.eye('L', { w: 0.98, h: 0.94, z: -0.42, tilt: -0.03, lid: 0.16, lash: 0.19, wing: 0.1, irisR: [0.64, 0.78], pupil: 0.86, shut: true });
  T.eye('R', { w: 0.98, h: 0.94, z: -0.42, tilt: -0.03, lid: 0.34, lash: 0.21, wing: 0.1, irisR: [0.64, 0.78], pupil: 0.86, shut: true });
  T.brow('L', { z: 1.46, from: 0.75, to: 3.0, tilt: -0.06, arch: 0.42, w: 0.31, thick: 0.24, tone: 0.24 }); T.brow('R', { z: 0.8, from: 0.75, to: 3.0, tilt: 0.02, arch: 0.24, w: 0.31, thick: 0.24, tone: 0.24 });
  for (const s of SIDES) sunLines(T, k, s, { x: 3.02 });
  // the half smile, up on his left, and the tooth that paid for a winter
  const G = { w: 1.12, z: -2.72, curve: 0.2, skew: 0.24, open: 0.5 }; const g0 = (x) => G.z + G.curve * (x / G.w) ** 2 + G.skew * (x / G.w);
  T.mouth({ kind: 'grin', ...G, th: 0.09, lower: false });
  T.fan('gold tooth', { cx: 0.52, cz: g0(0.52) - 0.12, R: 0.5, n: 12, rings: 1, lift: 0.13 * k, joint: 'mouth', inside: (x, z) => Math.abs(x - 0.52) < 0.16 && z < g0(x) - 0.03 && z > g0(x) - 0.27, paint: (r, x, z) => ({ m: 'gold', s: 0.62 + 0.3 * ss(0.45, 0.65, x), glow: 0.12 }) });
  for (const s of SIDES) T.strip(`laugh ${s}`, { joint: 'head', lift: 0.035 * k, m: 'skin', s: 0.42, n: 8, edge: (t) => { const x = mix(0.98, 1.72, Math.sin(t * Math.PI * 0.5)) + 0.0; const z = mix(-1.5, -2.35, t); const w = 0.06 * Math.sin(Math.PI * t) + 0.004; return [[sg(s) * (x - w), z], [sg(s) * (x + w), z]]; } });

  // the beard: a short coat over the jaw with a ragged edge, tufts along the bone
  const hd = only('head'); const loc = (p) => mul(sub(p, P.C), 1 / k);
  const edge = (x) => { const a = Math.abs(x); return a < 1.4 ? mix(-1.98, -2.12, a / 1.4) : a < 3.0 ? mix(-2.12, -2.0, (a - 1.4) / 1.6) : mix(-2.0, -0.2, ss(3.0, 3.9, a)); };   // where it starts on the cheek
  T.panel('beard', T.face, { lo: h([-4.4, -6, -5.9]), hi: h([4.4, 0.4, 0.4]), h: 0.17, th: (x, y, z) => 0.2 + 0.05 * Math.sin(x * 8 + 0.8 * Math.sin(z * 2)), tris: 560, m: 'hair', skin: hd, crease: 0.5,
    cut: (x, y, z) => { const [a, b, c] = loc([x, y, z]); const mouth = 1 - Math.hypot((a - 0.05) / 1.32, (c + 2.88) / 0.56); return Math.max(c - edge(a) - 0.12 * Math.sin(a * 8) - 0.07 * Math.sin(a * 17), b - 0.15, mouth * 0.7, -5.3 - c) * k; },
    paint: (p, n, { cav, ridge }) => { const q = loc(p); return { m: 'hair', s: 0.56 - 0.3 * cav + 0.3 * (ridge - 0.3) + 0.09 * Math.sin(q[0] * 8 + 0.8 * Math.sin(q[2] * 2)) + 0.08 * n[2] }; } });
  const on = (x, z, l) => { for (let c = 1; c > 0.4; c -= 0.06) try { const q = T.faceAt(x * c, z, l * k); return { p: loc(q.p), n: q.n }; } catch { /* past the edge: a step further in */ } throw new Error('no face'); };
  const tuft = (n, x, z, dx, dz, W, m = 'hair', o = {}) => { const a = on(x, z, 0.1); const b = on(x + dx * 0.5, z + dz * 0.45, 0.36); T.lock(`beard ${n}`, { path: [a, b, { p: add(b.p, [dx * 0.6, -0.12, dz * 0.62]), n: b.n }], W, T: 0.5, seg: 6, sides: 5, m, base: 0.36, end: 0.74, shine: 0.1, full: 0.35, tone: j(0.06), ...o }); };
  const flat = { T: 0.3, base: 0.5, end: 0.7, groove: 0.12, full: 0.5, tip: 2.2, root: 0.35 };
  for (const [i, x] of [-3.0, -2.3, -1.5, -0.65, 0.3, 1.15, 1.95, 2.8].entries()) { const a = Math.abs(x); tuft(`jaw${i}`, x, mix(-3.7, -2.5, (a / 2.9) ** 1.6), x * 0.05 + 0.25 + j(0.2), -1.75 + 0.2 * a + j(0.25), 0.72, 'hair', flat); }
  for (const [i, x] of [-1.05, -0.15, 0.8].entries()) tuft(`chin${i}`, x, -3.45, 0.25 + j(0.2), -1.5, 0.6, 'hair', { ...flat, tone: 0.07 });
  for (const s of SIDES) { const o = sg(s); tuft(`tache ${s}0`, o * 0.12, -1.95, o * 1.05, -0.42 + (o > 0 ? 0.22 : 0), 0.4, 'hair', { full: 0.45, tone: 0.04 }); tuft(`tache ${s}1`, o * 0.7, -1.98, o * 0.95, -0.62 + (o > 0 ? 0.2 : 0), 0.36, 'hair', { full: 0.45 }); tuft(`burn ${s}0`, o * 3.6, -0.6, -o * 0.05, -1.6, 0.5, 'hair', flat); tuft(`burn ${s}1`, o * 3.35, -1.7, -o * 0.1, -1.4, 0.6, 'hair', flat); }

  // the hair that sticks out from under the hat: two hooks over the brow, tufts over the ears, grey there, a rough nape
  T.scalp({ front: 2.55, temple: 0.1, nape: -3.3, th: 0.22, tris: 280 });
  const K = (n, path, o = {}) => T.lock(`hair ${n}`, { path, tone: j(0.05), seg: 9, sides: 6, ...o });
  for (const [i, [a0, a, z, b, W]] of [[-30, -42, 17, -60, 0.95], [-24, -20, 23, 4, 1.05], [-16, 6, 21, 30, 1.1], [-4, 28, 19, 48, 1.1], [14, 48, 14, 64, 0.95]].entries()) K(`fringe${i}`, [[a0, 58, 0.3], [mix(a0, a, 0.55), 45, 1.15], [a, 32, 1.35], [b, z, 0.75]], { W, full: 0.42, tip: 1.9 });
  for (const s of SIDES) { const o = sg(s); for (let i = 0; i < 4; i++) { const a = 68 + i * 16; K(`side ${s}${i}`, [[o * a, 34, 0.25], [o * (a + 3), 16, 0.7], [o * (a + 9), -2 - i * 3, 0.95], [o * (a + 20 + j(4)), -13 - i * 4 + j(3), 1.35]], { W: 0.9, m: i === 0 ? 'grey' : 'hair', seg: 7, sides: 5 }); } }
  for (let i = 0; i < 6; i++) { const a = 125 + i * 22; K(`nape${i}`, [[a, 12, 0.1], [a + j(4), -14, 0.45], [a + j(6), -34, 0.75], [a + j(10), -46 + j(4), 1.5]], { W: 1.2, seg: 7, sides: 5 }); }
}

// ---- the hat: soft felt, tipped back past the crown of the head, so that the brim stands round the face -------------------------------
function hat(T, P, S) {
  const { h, k } = P; const O = [0, 1.75, 2.15]; const c = Math.cos(36 * DEG); const s = Math.sin(36 * DEG); const roll = 5 * DEG; const cr = Math.cos(roll); const sr = Math.sin(roll);
  const inH = (x, y, z) => { const q = [(x - P.C[0]) / k - O[0], (y - P.C[1]) / k - O[1], (z - P.C[2]) / k - O[2]]; const [a, b, e] = [q[0], q[1] * c - q[2] * s, q[1] * s + q[2] * c]; return [a * cr + e * sr, b, -a * sr + e * cr]; };
  const out = (q) => { const [a, b, e] = [q[0] * cr - q[2] * sr, q[1], q[0] * sr + q[2] * cr]; return h(add(O, [a, b * c + e * s, -b * s + e * c])); };
  const dirOut = (d) => unit(sub(out(d), out([0, 0, 0]))); const sk = only('head');
  const lo = h([-6.6, -5.5, -4.5]); const hi = h([6.6, 10.5, 10.6]); const box = { lo, hi }; const RX = 4.85; const RY = 5.1; const F = field(lo, hi, 0.23 * k); const inHat = (q) => ({ ...box, d: (x, y, z) => q.d(...inH(x, y, z)) * k });
  // the crown: a tall soft dome, creased along the top and pinched in front
  F.add({ ...box, d: (x, y, z) => { const [a, b, e] = inH(x, y, z); return Math.max(ell([RX, RY, 5.7], [0, 0, 0]).d(a, b, e), -0.5 - e) * k; } }, 0);
  F.sub(inHat(ell([1.15, 3.7, 1.5], [0, 0.5, 5.9])), 1.6 * k).sub(inHat(ell([1.5, 1.7, 2.0], [3.9, -3.6, 4.6])), 1.4 * k).sub(inHat(ell([1.5, 1.7, 2.0], [-3.9, -3.6, 4.6])), 1.4 * k);
  F.warp(lo, hi, (x, y, z) => { const [a, b, e] = inH(x, y, z); return 0.13 * Math.sin(az(a, b) * 3 + e * 1.1) * ss(1, 3, e); });
  S.surface('hat', F, { tris: 420, skin: sk, ao: 0.4, crease: 1.1, paint: (p, n, { cav, ridge }) => ({ m: 'hat', s: 0.58 - 0.8 * cav + 0.4 * (ridge - 0.3) + 0.16 * n[2] }) });
  // the brim: wide, wavy, one side turned up a little, the back sagging
  const R0 = (t) => 1 / Math.hypot(Math.sin(t) / RX, Math.cos(t) / RY); const fr = (t) => 0.5 + 0.5 * Math.cos(t);
  const rim = (t) => 3.7 - 0.5 * ss(0.7, 1, fr(t)) + 0.2 * Math.sin(t * 3 + 0.8);
  const lift = (e, t) => { const q = e / 3.7; return q * q * (0.75 * Math.sin(t * 2 + 0.5) + 0.42 * Math.sin(t * 5 + 1.2)) + 0.45 * ss(0.6, 1, fr(t)) * q - 1.0 * ss(0.45, 0, fr(t)) * q * q; };
  const pt = (t, e, up) => { const q = R0(t) + e; return out([Math.sin(t) * q, -Math.cos(t) * q, lift(e, t) + up]); };
  const flap = (p) => { const [a, b] = inH(...p); const t = az(a / RX, b / RY); const e = (Math.hypot(a / RX, b / RY) - 1) * R0(t); const w = 0.9 * ss(0.55, 0.15, fr(t)) * ss(0.4, 2.6, e); return [['head', 1 - w], ['hat', w]]; };
  const n = 32; const nv = 3; const v = []; const I = [];
  for (const side of [1, -1]) { const base = v.length; for (let i = 0; i < n; i++) for (let q = 0; q <= nv; q++) { const t = (i / n) * Math.PI * 2; const e = mix(-0.4, rim(t), q / nv); const p = pt(t, e, side * 0.15); const N = unit(cross(sub(pt(t + 0.04, e, 0), pt(t - 0.04, e, 0)), sub(pt(t, e + 0.05, 0), pt(t, e - 0.05, 0)))); const N2 = mul(N, side * (dot(N, dirOut([0, 0, 1])) < 0 ? -1 : 1));
      v.push({ p, n: N2, m: 'hat', s: (side > 0 ? 0.6 : 0.5) + 0.12 * N2[2] + 0.05 * Math.sin(t * 5 + 1.2) + (side > 0 ? 0 : 0.03 * q), skin: flap(p) }); }
    for (let i = 0; i < n; i++) for (let q = 0; q < nv; q++) { const a = base + i * (nv + 1) + q; const b = base + ((i + 1) % n) * (nv + 1) + q; I.push(a, b, a + 1, b, b + 1, a + 1); } }
  wind(v, I); T.M.push('hat brim', v, I, { ao: 0.4 });
  const ringOf = (fn) => Array.from({ length: n + 3 }, (_, i) => fn(((i - 1) / n) * Math.PI * 2));
  S.sweep('hat edge', { pts: ringOf((t) => pt(t, rim(t), 0)), seg: n + 2, sides: 4, caps: false, up: [0, 0, 1], ao: 0.2, skin: flap, width: () => 0.23 * k, thick: 0.23 * k, paint: ({ top }) => ({ m: 'hat', s: 0.78 + 0.14 * top }) });
  const bandUp = (t) => dirOut([Math.sin(t), -Math.cos(t), 0]);
  S.sweep('hat band', { pts: ringOf((t) => out([Math.sin(t) * R0(t) * 0.985, -Math.cos(t) * R0(t) * 0.985, 0.95])), seg: n + 2, sides: 4, caps: false, up: (u) => bandUp(((u * (n + 2) - 1) / n) * Math.PI * 2), ao: 0.3, skin: sk, width: () => 0.62 * k, thick: 0.2 * k, round: 0.6, paint: ({ top, side }) => ({ m: 'trim', s: 0.5 + 0.1 * top - 0.2 * Math.abs(side) ** 3 }) });
  // the jay's feather on his left, the fly on his right
  { const t = 62 * DEG; const b = [Math.sin(t) * R0(t), -Math.cos(t) * R0(t), 0.9]; const pts = [[0, 0, -0.5], [0.45, 0.1, 1.6], [1.3, 0.9, 4.2], [2.9, 2.2, 6.6], [5.0, 3.6, 7.9]].map((q) => out(add(b, q))); const up = bandUp(t - 0.7);
    const jt = (p, { t: q }) => { const w = ss(0.12, 0.5, q); return [['head', 1 - w], ['feather', w]]; };
    S.sweep('feather', { pts, seg: 13, sides: 6, round: 0.35, up: () => up, ao: 0.2, whole: true, skin: jt, width: (q) => 0.95 * (q < 0.14 ? 0.1 : ss(0.12, 0.4, q) * (1 - ss(0.6, 1.02, q) ** 1.5)) + 0.05, thick: 0.13, paint: ({ t: q, side }) => { const bar = Math.sin(q * 46 + Math.abs(side) * 2.4) > 0.55 && q > 0.25; return { m: q > 0.86 ? 'check' : bar ? 'iron' : 'blue', s: q > 0.86 ? 0.8 : bar ? 0.2 : 0.55 + 0.2 * side }; } });
    T.tube('quill', pts.map((p) => add(p, mul(up, 0.12))), { r: (q) => 0.1 * (1 - 0.8 * q), seg: 10, sides: 4, m: 'check', s: 0.7, up, skin: jt, ao: 0 }); }
  { const t = -34 * DEG; const u = bandUp(t); const at = (a, b, o) => { const q = t + a / 5; return add(out([Math.sin(q) * R0(q), -Math.cos(q) * R0(q), 0.95 + b]), mul(u, 0.25 + o)); };
    T.tube('fly hook', [at(-0.75, 0.1, 0.1), at(0.1, 0.05, 0.22), at(0.75, -0.1, 0.2), at(0.95, -0.5, 0.12), at(0.6, -0.72, 0.1)], { r: 0.09, seg: 9, sides: 5, m: 'gold', s: 0.6, skin: sk, ao: 0 });
    for (const [i, [a, b, m]] of [[-1.6, 0.85, 'blue'], [-1.9, 0.2, 'gold'], [-1.5, -0.45, 'blue'], [-0.7, 1.15, 'check'], [0.2, 1.05, 'gold']].entries()) S.sweep(`fly ${i}`, { pts: [at(-0.1, 0.05, 0.22), at(a * 0.55, 0.05 + b * 0.6, 0.45), at(a, b, 0.45)], seg: 4, sides: 4, up: u, round: 0.4, caps: false, ao: 0, skin: sk, width: (q) => 0.26 * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * q)) + 0.01, thick: 0.1, paint: ({ t: q }) => ({ m, s: 0.5 + 0.35 * q }) }); }
}

// ---- the pack: a frame of ash wood and all he owns -----------------------------------------------------------------------------------
function packOf(T, S, { pack, j }) {
  const wood = (n, a, b, r) => T.tube(`frame ${n}`, [a, lerp3(a, b, 0.5), b], { r, seg: 2, sides: 6, m: 'wood', s: 0.6, up: [0, 1, 0.1], skin: pack });
  for (const o of [1, -1]) wood(`up${o}`, [o * 3.35, 3.75, U(16.4)], [o * 3.1, 3.9, U(31.9)], 0.34);
  for (const [i, z] of [17.4, 23.6, 31.2].entries()) wood(`bar${i}`, [-3.9, 3.85, U(z)], [3.9, 3.85, U(z)], 0.29);
  for (const o of [1, -1]) for (const z of [17.4]) T.cuff(`lash ${o}${z}`, [o * 3.3, 3.85, U(z)], [o * 0.5, 0, 1], 0.5, { w: 0.24, t: 0.16, m: 'rope', s: 0.6, n: 10, sides: 5, skin: pack });
  // the sack, full and lumpy, its lid pulled down over it by two straps
  const lo = [-5.4, 2.8, U(16)]; const hi = [5.4, 9.2, U(31)]; const c = [0, 5.75, U(22.7)];
  const add0 = [[rbox([3.15, 1.85, 5.3], c, 1.3), 0], [ell([2.9, 1.6, 2.6], [0.2, 6.35, U(19.4)]), 1.2], [ell([1.0, 1.35, 1.75], [3.45, 5.6, U(19.9)]), 0.35], [ell([1.0, 1.35, 1.75], [-3.45, 5.6, U(19.9)]), 0.35]];
  const sack = T.garment('sack', { lo, hi, h: 0.23, tris: 520, m: 'canvas', ao: 0.45, crease: 1.2, skin: pack, add: add0, folds: (x, y, z) => 0.12 * Math.sin(z * 1.9 + x * 1.1 + Math.sin(y * 1.4)) + 0.08 * Math.sin(x * 2.6 - z * 0.8), paint: cloth('canvas', { s: 0.6, ridge: 0.5 }) });
  T.panel('lid', sack, { lo, hi, h: 0.23, th: 0.34, tris: 260, m: 'vest', skin: pack, paint: cloth('vest', { s: 0.6 }), cut: (x, y, z) => U(24.9) - 0.35 * Math.cos(x * 0.9) - z + 1.4 * ss(6.2, 4.4, y) });
  const back = (x, z, off) => onto(sack, [x, 12, U(z)], [0, -1, 0], off);
  for (const x of [-1.9, 1.9]) { T.strap(`lid strap ${x}`, null, [27.4, 25.6, 23.6, 21.6].map((z) => back(x, z, 0.4)), { w: 0.32, t: 0.13, m: 'leather', s: 0.58, seg: 9, sides: 5, dense: 6, skin: pack }); buckle(S, `lid buckle ${x}`, back(x, 22.7, 0.62), [0, 1, 0], 0.46, 0.4, pack); }
  // the bedroll on top: cream wool with rust ends of stripes, two straps round it
  const by = 5.55; const bz = U(30.6); const br = 1.85; const HL = 5.9;
  S.sweep('bedroll', { pts: [[-HL, by, bz], [-2, by, bz + 0.05], [2, by, bz + 0.05], [HL, by, bz]], seg: 14, sides: 11, up: [0, 0, 1], ao: 0.4, skin: pack, ease: (u) => { const r = [0.5, 0.33, 0.366, 0.37, 0.435, 0.439, 0.484, 0.5]; const i = Math.round(u * 14); return i === 7 ? 0.5 : 0.5 + Math.sign(i - 7) * r[Math.abs(i - 7)]; }, width: (t) => br * (Math.abs(t - 0.5) > 0.49 ? 0.93 : 1), paint: ({ t, top, a }) => { const x = Math.abs(t - 0.5); const m = x > 0.368 && x < 0.437 ? 'trim' : 'wool'; return { m, s: (m === 'wool' ? 0.54 : 0.5) + 0.12 * top + 0.05 * Math.sin(a * 5 + t * 20) }; } });
  for (const o of [1, -1]) {
    const e = o * (HL + 0.04); T.tube(`bedroll curl ${o}`, Array.from({ length: 16 }, (_, i) => { const t = i / 15; const a = t * Math.PI * 3.4; const r = mix(0.12, br * 0.93, t); return [e + o * 0.02 * (1 - t), by + Math.cos(a) * r, bz + Math.sin(a) * r]; }), { r: 0.13, thick: 0.08, seg: 24, sides: 3, m: 'leather', s: 0.5, up: [o, 0, 0], skin: pack, ao: 0.1 });
    T.cuff(`bedroll strap ${o}`, [o * HL * 0.54, by, bz], [1, 0, 0], br * 1.02, { w: 0.34, t: 0.16, m: 'leather', s: 0.56, n: 12, sides: 4, skin: pack, fwd: [0, 0, 1] });
  }
  // the pan, hung by its handle from the roll
  { const sk = only('pan'); const at = [-1.75, 8.15, U(24.6)]; const out = unit([0.05, 1, 0.08]);
    T.ball('pan', add(at, mul(out, 0.05)), 1.95, { out, flat: 0.2, m: 'iron', seg: 14, rings: 5, skin: sk, ao: 0.3, paint: (q) => { const r = Math.hypot(q[0], q[1]); return { m: 'iron', s: 0.5 + 0.2 * q[1] + (r > 0.93 ? 0.3 : 0) }; } });
    T.cuff('pan rim', add(at, mul(out, -0.12)), out, 1.92, { w: 0.2, t: 0.17, m: 'iron', s: 0.8, n: 16, sides: 4, fwd: [0, 0, 1], skin: sk });
    T.tube('pan handle', [add(at, [0, 0, 1.8]), add(at, [0.05, 0.1, 2.9]), add(at, [0.1, -0.05, 4.1])], { r: (t) => 0.3 - 0.06 * Math.sin(Math.PI * t), thick: 0.15, seg: 5, sides: 6, m: 'iron', s: 0.62, up: [0, 1, 0], skin: sk }); T.cuff('pan loop', add(at, [0.12, -0.05, 4.35]), [0, 1, 0], 0.34, { w: 0.1, t: 0.1, m: 'steel', s: 0.6, n: 10, sides: 4, fwd: [0, 0, 1], skin: sk }); }
  // the rope, coiled and tied
  { const at = [2.45, 7.95, U(19.6)]; const out = unit([0.12, 1, -0.05]); const Y = across([0, 0, 1], out); const X = cross(Y, out);
    for (let i = 0; i < 3; i++) { const r = 1.5 + (i % 2) * 0.32; const o = 0.05 + i * 0.2; S.sweep(`rope ${i}`, { pts: Array.from({ length: 21 }, (_, q) => { const a = ((q - 1) / 18) * Math.PI * 2; return add(at, add(add(mul(X, Math.cos(a) * r * 0.86 + 0.05 * i), mul(Y, Math.sin(a) * r * 1.12)), mul(out, o + 0.05 * Math.sin(a * 2 + i)))); }), seg: 16, sides: 5, caps: false, up: () => out, ao: 0.4, skin: pack, width: () => 0.28, paint: ({ t, a, top }) => ({ m: 'rope', s: 0.56 + 0.18 * top + 0.12 * Math.sin(t * 90 + a) }) }); }
    T.cuff('rope tie', add(at, add(mul(Y, 1.65), mul(out, 0.35))), X, 0.62, { w: 0.38, t: 0.14, m: 'rope', s: 0.5, n: 10, sides: 5, fwd: [0, 0, 1], skin: pack }); }
  // his stick, across the back from the right hip to over the left shoulder
  { const a = [-4.4, 8.4, U(14.2)]; const b = [9.7, 7.5, U(38.4)]; const d = unit(sub(b, a)); const pts = [0, 0.2, 0.45, 0.7, 0.9, 1].map((t, i) => add(lerp3(a, b, t), [[0, 0.18, -0.12, 0.2, -0.15, 0][i], 0, 0]));
    T.tube('stick', pts, { r: (t) => mix(0.27, 0.36, t) * (1 + 0.1 * Math.sin(t * 40)), seg: 11, sides: 6, m: 'wood', s: 0.56, up: [0, 1, 0], skin: pack });
    T.ball('stick knob', add(b, mul(d, 0.25)), 0.66, { m: 'wood', s: 0.62, out: d, flat: 1.15, seg: 7, rings: 5, skin: pack }); T.cuff('stick grip', lerp3(a, b, 0.88), d, 0.42, { w: 0.85, t: 0.13, m: 'leather', s: 0.5, n: 9, sides: 5, skin: pack }); T.cuff('stick tip', add(a, mul(d, 0.3)), d, 0.26, { w: 0.45, t: 0.12, m: 'steel', s: 0.6, n: 8, sides: 4, skin: pack });
    for (const t of [0.3, 0.62]) T.cuff(`stick strap ${t}`, lerp3(a, b, t), d, 0.42, { w: 0.24, t: 0.14, m: 'leather', s: 0.5, n: 9, sides: 5, skin: pack }); }
  // today's herbs, hung head down from the roll
  { const sk = only('herbs'); const top = [-5.35, 5.5, U(28.7)]; T.tube('herb cord', [add(top, [0.2, 0, 0.8]), add(top, [0, 0, -0.1])], { r: 0.09, seg: 1, sides: 4, m: 'rope', s: 0.6, up: [0, 1, 0], skin: sk });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; const r = i % 3 === 0 ? 0.35 : 0.95; const l = 3.6 + (i % 4) * 0.5; const e = add(top, [Math.sin(a) * r * 1.1, Math.cos(a) * r, -l]); const m = i % 3 === 1 ? 'bloom' : 'herb';
      S.sweep(`herb ${i}`, { pts: [add(top, [Math.sin(a) * 0.15, Math.cos(a) * 0.15, 0.25]), add(top, [Math.sin(a) * 0.22, Math.cos(a) * 0.22, -0.9]), lerp3(top, e, 0.62), e], seg: 8, sides: 5, round: 0.6, up: [Math.sin(a), Math.cos(a), 0], ao: 0.3, skin: sk, width: (t) => (t < 0.3 ? 0.13 : 0.13 + (m === 'bloom' ? 0.36 : 0.44) * Math.sin(Math.PI * Math.min(1, (t - 0.3) / 0.7)) * (0.75 + 0.35 * Math.sin(t * 38 + i))), thick: 0.24, paint: ({ t, side }) => ({ m: t < 0.45 ? 'herb' : m, s: 0.5 + 0.18 * Math.sin(t * 38 + i) + 0.14 * side + j(0.03) }) }); }
    T.cuff('herb tie', add(top, [0, 0, -0.35]), [0, 0, 1], 0.3, { w: 0.26, t: 0.14, m: 'trim', s: 0.6, n: 9, sides: 5, skin: sk }); }
}

export const build = () => make();

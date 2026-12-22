// Rexaloft (Dragon / Flying, the grown wyvern): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: Scalewisp reared up into a lean emerald dragon: a long scaled neck, a pale mint breast in chevrons, two clawed arms held low and
// strong legs, every claw black; a narrow head with yellow sparks for eyes and long crests swept back into a great spiked ruff, pale webs between
// dark rays; two huge wings folded on high elbows with a black hook at each wrist, sea-blue, near-black and royal blue panels that hang to the
// ground; and a tail that leaves the hips to its left, climbs behind its back and bends in a hoop right over its head, down to a barbed blade.
// The stance is the game's: facing -Y, on both feet, the hoop of the tail over the head as in the art.
//
// Shared from here: sail() (a webbed fan: ruffs, back fins, ear fins) and clawArm().
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { claw, dragonEyes, eyeFrames, fangs, gums, halfAt, jawOf, lidOf, out, pair } from './budwing.mjs';
import { batwing, coat, over, thorn } from './scalewisp.mjs';
import { SIDES, blade, chainW, even, kit, mouthOf, sideOf, skinBy } from './lib/kit.mjs';

export const RAMPS = {
  skin: [[0, '#04201c'], [0.2, '#0a4634'], [0.4, '#126a46'], [0.58, '#1f9056'], [0.76, '#34b26a'], [0.9, '#5ccc86'], [1, '#a4f0b8']],
  belly: [[0, '#0c4a38'], [0.35, '#2c9462'], [0.65, '#5cc88a'], [0.88, '#92ecb0'], [1, '#d0fcdc']],
  ruff: [[0, '#0a4634'], [0.3, '#249058'], [0.6, '#5cd08a'], [0.85, '#9cf0b4'], [1, '#d8ffe0']],
  web: [[0, '#0e1028'], [0.25, '#1e2250'], [0.5, '#243c86'], [0.75, '#3452b4'], [1, '#6486e0']],
  sea: [[0, '#101c44'], [0.35, '#183c70'], [0.7, '#205a8c'], [1, '#4a92b8']],
  claw: [[0, '#0c0c12'], [0.5, '#2c2a30'], [1, '#6a646c']],
  eye: [[0, '#c87808'], [0.4, '#ffc414'], [0.75, '#ffe84c'], [1, '#fffcc0']],
  bone: [[0, '#8a9a7c'], [1, '#fbfff0']],
  ink: [[0, '#03100e'], [0.6, '#08241e'], [1, '#1c5442']],
  white: [[0, '#c8b890'], [1, '#fffdf0']],
  mouth: [[0, '#4a0c10'], [0.5, '#a83030'], [1, '#f08068']],
  tongue: [[0, '#a83430'], [1, '#ff9a84']],
};

// ==== shared parts ======================================================================================================

/**
 * A webbed fan: rays from `roots[i]` to `tips[i]` (arched by `bows[i]`) that run out past the web as spikes, and the web between them, cut back
 * by `cut` between the rays. paint({ i, x, v, rib, back }) colours the web (x 0..1 between two rays, v 0..1 out along them), `skin(p, u, v)`
 * weighs it (u 0..1 across the fan). `r` the rays' radius at the root, `out` the way the front faces.
 */
export function sail(S, K, name, { roots, tips, bows = [], r = 0.4, cut = 0.26, reach = 0.88, m = 'skin', s = 0.44, paint, skin, face, tris = 700, nv = 9, nu = 8, thick = 0.14, spikeM = null, ao = 0.35, sides = 6, puff = 0, seg = 8 }) {
  const N = roots.length - 1; const n = unit(face);
  const ray = (i, t) => { const b = bows[i] ?? [0, 0, 0]; return add(lerp3(roots[i], tips[i], t), mul(b, Math.sin(Math.PI * t))); };
  K.sheet(`${name} web`, {
    nu: N * nu, nv, tris, error: 0.008, colour: 1.1, ao, rim: 0, whole: true, out: n, thick: () => thick,
    at: (u, v) => { const q = u * N; const i = Math.min(N - 1, Math.floor(q)); const x = q - i; const t = v * reach * (1 - cut * Math.sin(Math.PI * x) ** 0.8); return add(lerp3(ray(i, t), ray(i + 1, t), x), mul(n, puff * Math.sin(Math.PI * x) * Math.sin(Math.PI * v))); },
    paint: ({ u, v, back }) => { const q = u * N; const i = Math.min(N - 1, Math.floor(q)); const x = q - i; return { ...paint({ i, x, v, rib: Math.min(x, 1 - x), back, u }), u, v }; }, skin: (p, g) => skin(p, g.u, g.v * reach),
  });
  for (let i = 0; i <= N; i++) S.sweep(`${name} ray ${i}`, { pts: [0, 0.33, 0.66, 1].map((t) => ray(i, t)), seg, sides, caps: false, up: n, whole: true, ao, width: (t) => r * (1 - 0.94 * t ** 1.3) + 0.02, paint: ({ t, n: q }) => ({ m: spikeM && t > reach * 0.94 ? spikeM : m, s: s + 0.18 * q[2] + 0.16 * t }), skin: (p, { t }) => skin(p, i / N, t) });
}

/** An arm with a four-clawed hand on arm<s> / fore<s> / hand<s>; `k` its girth, `hold` where the back of the hand looks (left side). */
export function clawArm(S, s, { a, e, w, k = 1, bones, hold = [0.45, -0.1, 0.9], size = 1.12, m = 'skin', cm = 'claw', cs = 0.6, tone = 0, spur = true, tris = [640, 460], long = 1, open = 0 }) {
  const o = sideOf(s); const f = field([-3.2, -1.6, -2.8], [3.2, 4.8, 1.8], 0.13); f.add(cone([0, -0.8, 0], [0, 0.3, 0], 0.85, 0.85)); f.add(ell([1.2, 1.25, 0.72], [0, 1.0, 0]), 0.4);
  const T = [[-0.9, -0.28 - open], [0, 0], [0.9, 0.28 + open]].map(([x, sp]) => [[x, 1.7, 0.1], [x + sp, 2.7, 0.3], [x + sp * 1.5, 3.5, -0.2]]); for (const [p, q, c] of T) { f.add(cone(p, q, 0.48, 0.44), 0.12); f.add(cone(q, c, 0.44, 0.38), 0.06); }
  const th = [[0.9, 0.5, -0.1], [1.7 + open, 1.3, -0.5], [1.7 + open, 2.1, -1.0]]; f.add(cone(th[0], th[1], 0.48, 0.42), 0.2); f.add(cone(th[1], th[2], 0.42, 0.36), 0.06);
  const g = field([-3.2, 1.4, -3.2], [3.2, 6, 1.4], 0.1); for (const [, b, c] of [...T, th]) { const d = unit(sub(c, b)); const L = long; g.add(cone(add(c, mul(d, 0.1)), add(c, add(mul(d, 0.8 * L), [0, 0, -0.35])), 0.4, 0.26)); g.add(cone(add(c, add(mul(d, 0.8 * L), [0, 0, -0.35])), add(c, add(mul(d, 1.2 * L), [0, 0, -1.05 * L])), 0.26, 0.05), 0.08); }
  const q = field([0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 3), [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 3), 0.19);
  q.add(ell([1.8 * k, 1.8 * k, 2.1 * k], a)); q.add(cone(a, e, 1.65 * k, 1.2 * k), 0.5); q.add(cone(e, lerp3(e, w, 0.35), 1.25 * k, 1.3 * k), 0.35); q.add(cone(lerp3(e, w, 0.35), w, 1.3 * k, 0.85 * k), 0.4); if (spur) q.add(cone(e, add(e, [o * 0.3, 1.5, -0.2]), 0.8 * k, 0.12), 0.3);
  S.surface(`arm ${s}`, q, { tris: tris[0], crease: 0.8, ao: 0.2, whole: true, skin: bones, paint: (p, n, { cav, ridge }) => ({ m, s: 0.54 + 0.2 * n[2] - 0.7 * cav + 0.24 * (ridge - 0.2) + tone }) });
  const y = unit(sub(w, e)); const z = across([o * hold[0], hold[1], hold[2]], y); const place = placeAt(w, [mul(cross(y, z), o > 0 ? -1 : 1), y, z], size); const skin = () => [[`hand${s}`, 1]];
  S.surface(`hand ${s}`, f, { place, tris: tris[1], crease: 0.5, ao: 0.3, skin, paint: (p, n, { cav }) => ({ m, s: 0.56 - 0.7 * cav + 0.16 * n[2] + tone }) });
  S.surface(`hand claws ${s}`, g, { place, tris: 120, ao: 0.2, skin, paint: (p, n) => ({ m: cm, s: cs + 0.24 * n[2] }) });
  return q;
}

// ==== Rexaloft ============================================================================================================

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const LEG = Object.fromEntries([['BL', 1, -0.9], ['BR', -1, 0.9]].map(([n, o, d]) => [n, { hip: [o * 2.9, 1.4, 12.0], knee: [o * 5.6, -2.2 + d * 0.5, 8.4], ankle: [o * 5.5, 1.8 + d, 4.0] }]));
export const HEAD = { at: [0, -5.0, 27.0], pitch: 6, k: 1.5 };
const c0 = Math.cos(HEAD.pitch * DEG); const s0 = Math.sin(HEAD.pitch * DEG);
const headPlace = placeAt(HEAD.at, [[1, 0, 0], [0, c0, s0], [0, -s0, c0]], HEAD.k);
export const EYE_R = [1.35, 0.65, 0.85];
export const EYES = eyeFrames(headPlace, [1.72, -2.35, 0.42], [0.6, -0.8, 0.12], 24);
/** The tail: [x, y, z, radius] from the hips round behind the back, up and over the head. */
const LINE = even([[0, 2.6, 11.8, 2.5], [3.0, 7.2, 9.7, 3.0], [8.4, 9.6, 9.2, 2.6], [12.8, 10.0, 11.8, 2.25], [13.0, 10.4, 16.8, 1.95], [8.4, 11.0, 21.4, 1.7], [1.4, 10.8, 25.2, 1.5], [-4.4, 9.4, 29.4, 1.32], [-6.6, 7.2, 34.8, 1.15], [-4.0, 5.2, 39.4, 1.0], [0.6, 4.0, 40.8, 0.85], [4.6, 3.0, 39.0, 0.75]], 40);
export const TAIL_JOINTS = 7;
const tailAt = (u) => spline(LINE, u).slice(0, 3); const tailR = (u) => spline(LINE, u)[3];
const WING = { S: [2.6, 1.2, 18.8], E: [8.6, 3.8, 22.0], W: [9.6, 4.8, 34.4], tips: [[23.4, 9.6, 10.6], [14.4, 7.4, 4.4], [10.4, 6.0, 13.4]], B: [2.8, 3.2, 13.4], thumb: [6.4, 3.4, 37.4] };
export const J = {
  body: [0, 1.2, 12.0], chest: [0, 0, 15.0], head: [0, -2.2, 23.4], jaw: headPlace.p([0, -0.6, -1.4]), eye: { L: EYES.L.at, R: EYES.R.at },
  shoulder: { L: [3.7, -1.2, 18.6], R: [-3.7, -1.2, 18.6] }, elbow: { L: [7.0, -0.8, 14.8], R: [-7.4, -0.8, 15.0] }, wrist: { L: [6.0, -5.0, 13.0], R: [-9.4, -4.6, 12.8] },
  wing: { L: WING.S, R: [-WING.S[0], WING.S[1], WING.S[2]] }, wing2: { L: WING.W, R: [-WING.W[0], WING.W[1], WING.W[2]] },
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92)), ruff: headPlace.p([0, 1.6, 0.4]),
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const TRUNK = [['body', ell([3.6, 3.6, 3.6], [0, 1.4, 11.8])], ['chest', cone([0, -0.4, 16.4], [0, -0.8, 19.0], 3.6, 3.0)], ['head', cone([0, -2.8, 24.4], [0, -4.4, 27.0], 1.9, 2.8)]];
const LEGB = Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, 2.6, 2.0)], [`shin${n}`, cone(l.knee, l.ankle, 1.7, 1.2)], [`foot${n}`, cone(l.ankle, add(l.ankle, [0, -1.8, -2.2]), 1.3, 1.3)]]);
const bodyW = skinBy([...TRUNK, ...LEGB], 1.9); const trunkW = skinBy(TRUNK, 2.4); const headW = () => [['head', 1]]; const tailW = (u) => chainW('tail', TAIL_JOINTS, 'body', u);
const armBones = Object.fromEntries(SIDES.map((s) => [s, skinBy([['chest', ell([3.0, 3.0, 3.2], [sideOf(s) * 0.6, -0.8, 17.8])], [`arm${s}`, cone(J.shoulder[s], J.elbow[s], 1.6, 1.3)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.3, 1.0)]], 1.3)]));

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS);
  body(S); feet(S); head(S, K); tail(S);
  for (const s of SIDES) {
    clawArm(S, s, { a: J.shoulder[s], e: J.elbow[s], w: J.wrist[s], bones: armBones[s], k: 0.94, open: 0.12, long: 1.1 });
    batwing(S, K, s, {
      ...WING, bow: [[6.4, 0, 2.6], [4.2, 0, 0.6], [1.4, 0, 0]], r: [1.35, 1.05, 0.95, 0.6], tris: 1700, cut: 0.2, belly: 1.6, thumbM: 'claw', face: [0.25, -1, 0.05], claws: 'claw',
      paint: ({ i, x, v, back }) => { const rib = Math.min(x, 1 - x); const fold = 0.05 * Math.sin(x * 17); const d = back ? -0.06 : 0; return i === 0 ? { m: 'sea', s: 0.34 + 0.34 * ss(0.08, 0.5, x) * ss(0.05, 0.4, v) - 0.16 * ss(0.12, 0, rib) + 0.12 * v + d } : i === 1 ? { m: 'web', s: 0.16 + 0.2 * ss(0.35, 0.95, x) * ss(0.3, 0.8, v) + fold + d } : { m: 'web', s: 0.26 + 0.46 * ss(0.4, 0.85, v) - 0.18 * ss(0.12, 0, rib) + fold + d }; },
    });
  }
  return S.finish({ aoGain: 0.6, lift: 0.13, cull: 0.003 });
}

function body(S) {
  const f = field([-8.6, -7.4, 2.0], [8.6, 8.4, 28.4], 0.22);
  f.add(ell([3.6, 3.2, 4.0], [0, -0.6, 17.6])); f.add(ell([3.1, 3.0, 3.8], [0, 0.4, 13.0]), 2.2); f.add(ell([3.4, 3.4, 3.2], [0, 1.6, 11.6]), 1.8); f.add(cone([0, -0.8, 19.6], [0, -3.4, 26.2], 2.5, 1.8), 1.8);
  for (const s of SIDES) f.add(ell([1.8, 1.8, 2.0], [sideOf(s) * 2.9, -0.8, 18.6]), 1.2);
  for (const l of Object.values(LEG)) {
    const o = Math.sign(l.hip[0]);
    f.add(ell([1.95, 2.9, 3.9], add(lerp3(l.hip, l.knee, 0.45), [o * 0.1, 0.2, 0.2]), [[1, 0, 0], unit([0, 1, 0.55]), unit([0, -0.55, 1])]), 0.7);
    f.add(cone(l.knee, l.ankle, 1.6, 1.05), 0.5); f.add(ell([1.2, 1.4, 2.0], add(lerp3(l.knee, l.ankle, 0.3), [0, 0.35, 0.1])), 0.4);
  }
  S.surface('body', f, { tris: 3400, crease: 1.0, ao: 0.4, whole: true, skin: bodyW, paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.48 + 0.2 * n[2] - 0.7 * cav + 0.26 * (ridge - 0.2) - 0.06 * ss(0.2, 1, n[1]) }) });
  const wide = (z) => spline1([1.0, 1.8, 2.4, 2.75, 2.7, 2.1, 1.55, 1.3], clamp((z - 9.4) / 16)); const row = (x, z) => { const q = (z + 0.5 * Math.abs(x)) / 1.75; return 1 - (q - Math.floor(q)); };
  over(S, 'belly', f, { lo: [-3.6, -6.4, 8.4], hi: [3.6, 0.6, 26.4], h: 0.17, keep: (x, y, z) => Math.max((Math.abs(x) - wide(z)) * 0.8, 9.2 - z, z - 25.4, y + 0.2), step: (x, y, z) => row(x, z), depth: 0.26, tris: 1900, skin: (p) => bodyW([p[0] * 0.5, p[1], p[2]]), paint: (p, n, { cav }) => { const r = row(p[0], p[2]); return { m: 'belly', s: 0.88 - 0.26 * r - 0.46 * ss(0.88, 0.97, r) - 0.36 * ss(0.05, 0, r) + 0.1 * n[2] - 0.3 * cav - 0.36 * ss(14.5, 9.5, p[2]) - 0.1 * ss(0.7, 1, Math.abs(p[0]) / wide(p[2])) }; } });
  coat(S, 'back scales', f, { axis: [[0, 1.6, 11.4], [0, 0.2, 14.4], [0, -0.6, 18.4], [0, -1.6, 21.6], [0, -3.0, 25.4]], rows: 17, around: [-124, 124], per: 9, up: [0, 1, 0.1], size: [0.56, 1.1], skin: trunkW, s: 0.6, keep: (p) => !(Math.abs(p[0]) > 3.4 && p[2] < 12.4) });
  for (const l of Object.values(LEG)) { const o = Math.sign(l.hip[0]); coat(S, `thigh scales ${o}`, f, { axis: [add(l.hip, [0, 1.6, 1.4]), lerp3(l.hip, l.knee, 0.6), add(l.knee, [-o * 0.4, -0.2, -0.6])], rows: 9, around: [-74, 74], per: 5, up: [o, 0, 0.1], size: [0.64, 1.2], skin: bodyW, s: 0.7, keep: (p) => Math.abs(p[0]) > 4.0 }); }
  for (let i = 0; i < 10; i++) { const z = mix(25.4, 12.4, i / 9); const c = [0, z > 20 ? -0.9 - (z - 20) * 0.4 : 0.2, z]; const h = out(f, c, [0, 1, 0.15]); thorn(S, `dorsal ${i}`, { p: h.p, n: h.n, back: [0, 0.1, -0.7], L: 1.7 + 0.5 * (i % 2), W: 0.6, s: 0.3, skin: trunkW }); }
  return f;
}

function feet(S) {
  const T = [-1.4, 0, 1.4];
  const f = field([-3.4, -5.4, -0.4], [3.4, 3.4, 5.4], 0.17); f.add(cone([0, 0.3, 4.2], [0, 0, 1.7], 0.8, 1.3)); f.add(ell([1.75, 1.8, 1.2], [0, -0.7, 1.15]), 0.7); for (const x of T) f.add(cone([x * 0.7, -1.2, 1.15], [x * 1.3, -3.9 + Math.abs(x) * 0.5, 0.75], 0.8, 0.62), 0.22); f.add(cone([0, 0.8, 1.1], [0, 2.3, 0.7], 0.8, 0.5), 0.3); f.sub(rbox([6, 8, 2], [0, 0, -2], 0.05), 0.15);
  const g = field([-3.4, -7, -0.2], [3.4, 4.4, 2.2], 0.12); for (const x of T) claw(g, [x * 1.3, -4.1 + Math.abs(x) * 0.5, 0.9], unit([x * 0.14, -1, 0]), 2.0, 0.55); claw(g, [0, 2.3, 0.8], [0, 1, 0], 1.4, 0.42);
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.ankle[0]); const a = o * 14 * DEG; const place = placeAt([l.ankle[0], l.ankle[1], 0], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], 1.06); const skin = (p) => { const w = ss(5.0, 3.0, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; };
    S.surface(`foot ${n}`, f, { tris: 460, place, skin, ao: 0.4, crease: 0.6, paint: (p, m, { cav }) => ({ m: 'skin', s: 0.46 - 0.75 * cav + 0.2 * m[2] }) });
    S.surface(`claws ${n}`, g, { tris: 130, place, skin, ao: 0.2, paint: (p, m) => ({ m: 'claw', s: 0.5 + 0.3 * m[2] }) });
  }
}

const lipZ = (x) => -1.35 + 0.08 * x * x;
function head(S, K) {
  const f = field([-4.0, -8.0, -3.8], [4.0, 4.2, 4.0], 0.115); const H = headPlace;
  f.add(ell([2.35, 2.7, 2.2], [0, 0.4, 0.4])); f.add(ell([2.4, 2.2, 1.5], [0, -0.3, -0.7]), 0.8);
  f.add(cone([0, -1.4, -0.5], [0, -5.0, -0.85], 1.75, 1.3), 0.8); f.add(ell([1.45, 1.0, 0.95], [0, -5.6, -0.7]), 0.5);
  f.add(cone([0, -1.2, 1.3], [0, -5.6, -0.05], 0.85, 0.55), 0.7);
  f.add(both(cone([0.55, -3.7, 0.65], [2.2, -1.2, 1.55], 0.3, 0.42)), 0.35); f.add(both(cone([2.2, -1.2, 1.5], [2.6, 1.4, 2.0], 0.42, 0.34)), 0.35);
  f.add(both(ell([0.32, 0.4, 0.26], [0.62, -6.2, -0.3])), 0.25); f.add(both(lidOf(EYES, EYE_R, HEAD.k)), 0.12);
  f.sub(both(ell([0.12, 0.3, 0.1], [0.66, -6.5, -0.26], [unit([1, 0.5, 0.5]), unit([-0.4, 1, 0]), unit([-0.5, -0.2, 1])])), 0.08);
  const yc = -2.3; const xc = halfAt(f, lipZ, yc) - 0.12;
  const mouth = mouthOf(f, { lipZ, xc, yc, yb: -0.2, deep: 1.65 }); mouth.carve(); const gum = gums(mouth, lipZ, -0.2);
  S.surface('head', f, {
    tris: 3000, place: H, whole: true, crease: 0.55, ao: 0.32, error: 0.02, colour: 1.3, skin: headW,
    paint: (p, n, { cav, ridge }) => {
      const inn = gum(p, n); if (inn) return inn;
      const a = Math.abs(p[0]); if (Math.hypot((a - 0.67) / 0.17, (p[1] + 6.35) / 0.3, (p[2] + 0.27) / 0.11) < 1) return { m: 'ink', s: 0.2 };
      const line = p[1] < -0.8 && p[2] > 0 ? 0.16 * ss(0.6, 1, Math.sin((p[2] - 0.32 * (p[1] + 6) - 0.5 * a) * 6.4)) : 0;   // dark lines swept back over the snout
      return { m: 'skin', s: 0.56 + 0.2 * n[2] - 0.55 * cav + 0.26 * (ridge - 0.25) - line + 0.08 * ss(-3.4, -5.6, p[1]) };
    },
  });
  jawOf(S, mouth, lipZ, { yc, deep: 1.65, place: H, fur: 'skin', tone: 0.5, tris: 900 });
  fangs(S, mouth, lipZ, H, HEAD.k, pair([[12, 0.45, 0.14, 1], [36, 0.85, 0.18, 1], [60, 0.55, 0.15, 1], [24, 0.7, 0.16, 0], [50, 0.45, 0.14, 0]]));
  dragonEyes(S, EYES, { r: EYE_R, brow: (x) => 0.34 + 0.36 * x, slit: 0.16, lash: 0.17, happy: false, glow: 0.3, tris: 300, glint: 0 });
  // crests swept back over the skull into the ruff
  for (const s of SIDES) {
    const o = sideOf(s); const X = (l) => l.map(([x, y, z]) => H.p([x * o, y, z]));
    [[[0.55, -2.6, 1.55], [0.8, -0.6, 2.4], [1.1, 1.6, 3.4], [1.5, 3.4, 4.8], 0.42], [[1.5, -1.8, 1.55], [2.0, 0.2, 2.2], [2.6, 2.2, 3.0], [3.5, 4.0, 3.9], 0.46], [[2.2, -0.6, 0.6], [2.7, 1.0, 1.0], [3.4, 2.6, 1.3], [4.4, 4.0, 1.4], 0.4], [[2.1, -0.6, -0.8], [2.6, 0.9, -1.0], [3.2, 2.2, -1.4], [3.9, 3.2, -2.2], 0.36]].forEach((c, i) => S.sweep(`crest ${s}${i}`, { pts: X(c.slice(0, 4)), seg: 8, sides: 6, up: H.n([o * 0.4, 0, 1]), width: (t) => HEAD.k * c[4] * spline1([0.12, 1, 0.8, 0.04], t), ao: 0.35, paint: ({ t, top }) => ({ m: 'skin', s: (i % 2 ? 0.36 : 0.56) + 0.16 * top + 0.12 * t }), skin: headW }));
  }
  // the ruff: eleven rays round the back of the head, cupped forward, pale webs between them
  const N = 11; const c = H.p([0, 1.5, 0.3]); const rays = Array.from({ length: N }, (_, i) => { const a = mix(-128, 128, i / (N - 1)) * DEG; const L = [6.2, 7.0, 7.6, 7.4, 8.2, 8.0, 8.2, 7.4, 7.6, 7.0, 6.2][i]; return { d: [Math.sin(a), 0, Math.cos(a)], L }; });
  sail(S, K, 'ruff', {
    roots: rays.map((q) => add(c, mul(q.d, 1.4))), tips: rays.map((q) => add(add(c, mul(q.d, q.L)), [0, 1.7, 0])), bows: rays.map(() => [0, 0.9, 0]), r: 0.42, cut: 0.3, reach: 0.86, face: [0, -1, 0.1], tris: 900, nv: 6, nu: 6, s: 0.3,
    paint: ({ x, v, rib, back }) => ({ m: 'ruff', s: 0.4 + 0.5 * ss(0.15, 0.75, v) - 0.3 * ss(0.14, 0.02, rib) + 0.05 * Math.sin(x * 13) - (back ? 0.06 : 0) }), skin: (p, u, v) => { const k = ss(0.1, 0.6, v); return [['head', 1 - k], ['ruff', k]]; },
  });
  return f;
}

function tail(S) {
  const seg = 66; const sides = 12; const T = LINE.map((p) => p.slice(0, 3));
  const tan = (u) => unit(sub(tailAt(Math.min(1, u + 0.01)), tailAt(Math.max(0, u - 0.01))));
  const back = (u) => across(u < 0.3 ? [0, 0.3, 1] : u < 0.62 ? [1, 0.6, 0.4] : [-0.5 + (u - 0.62) * 2.4, 0.2, 0.8], tan(u));
  S.sweep('tail', { pts: T, seg, sides, weave: true, up: [0, 0, 1], width: (t) => tailR(t), ao: 0.42, whole: true, skin: (p, { t }) => tailW(t), paint: ({ t, a, n }) => { const i = Math.round(t * seg); const j = Math.round((a / (Math.PI * 2)) * sides); return t < 0.34 && n[2] < -0.45 ? { m: 'belly', s: 0.36 - (i % 2 ? 0.12 : 0) } : { m: 'skin', s: 0.48 + 0.2 * n[2] + ((i + j) % 2 ? 0.08 : -0.08) }; } });
  for (let i = 0; i < 12; i++) { const u = mix(0.05, 0.44, i / 11); const n = back(u); thorn(S, `tail thorn ${i}`, { p: add(tailAt(u), mul(n, tailR(u) * 0.92)), n, back: mul(tan(u), 0.8), L: 1.8 - 0.05 * i, W: 0.55, s: 0.3, skin: () => tailW(u) }); }
  // the barb and the long hooked blade it ends in
  const e = T.at(-1); const d = tan(1); const side = unit(cross(d, [0, 1, 0])); const skin = () => [[`tail${TAIL_JOINTS}`, 1]];
  for (const k of [1, -1]) S.sweep(`barb ${k}`, { pts: [add(e, mul(d, -1.8)), add(add(e, mul(side, k * 1.5)), mul(d, -2.2)), add(add(e, mul(side, k * 2.5)), mul(d, -3.8))], seg: 5, sides: 6, up: [0, -1, 0], width: (t) => 0.8 * (1 - 0.95 * t), thick: 0.4, ao: 0.3, paint: ({ t }) => ({ m: 'skin', s: 0.5 + 0.3 * t }), skin });
  blade(S, 'tail blade', { pts: [add(e, mul(d, -1.6)), add(e, [1.6, -0.2, -1.4]), add(e, [2.9, -0.5, -4.4]), add(e, [2.5, -0.6, -7.8])], up: [0.1, -1, 0], wl: (t) => 1.5 * (t < 0.24 ? mix(0.4, 1, t / 0.24) : (1 - ((t - 0.24) / 0.76) ** 1.3)) + 0.02, wr: (t) => 0.9 * (1 - t) + 0.02, thick: (t) => 0.55 * (1 - 0.8 * t), seg: 10, ao: 0.3, skin, paint: ({ t, k }) => ({ m: 'skin', s: (k === 1 ? 0.8 : k === 2 ? 0.5 : 0.62) + 0.1 * t }) });
}

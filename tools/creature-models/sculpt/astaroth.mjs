// Astaroth (Dark / Fighting, legendary): a hunched black demon, wolf and dragon in one, armed twice. Sculpted (src/sculpt.mjs).
//
// From the sprite: a low wolf-dragon head in a wild black mane, two ridged horns that wave up out of it, coals for eyes and red runes on the
// brow; a bare maroon chest with a burning star set in steel shards, black fur everywhere else with runes that glow on ribs, arms and
// thighs (and down the spine); round two-tier steel pauldrons, bracers, knee plates and anklets; maroon clawed hands and feet
// on digitigrade legs; a huge chipped, rusted greatsword smoking with dark red fire in the right hand, a black katana with a burning
// edge in the left; tattered bat wings and a thin tail with a barbed spade. (The crown over the back art is a stray of the sprite.)
// The stance is the game's: facing -Y, crouched on planted feet, the greatsword's point low on its right, the katana across the front.
//
// Everything the rig needs (pivots, the weapons' directions) is exported from here.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { chainW, clump, pastBend, scaleW } from './lib/parts.mjs';
import { kit, onto } from './lumyth.mjs';

const RAMPS = {
  fur: [[0, '#060407'], [0.25, '#151116'], [0.5, '#272127'], [0.75, '#403840'], [0.92, '#5f5560'], [1, '#7d7280']],
  face: [[0, '#0a0709'], [0.3, '#251d22'], [0.6, '#483c44'], [0.85, '#6a5a64'], [1, '#8d7c86']],
  skin: [[0, '#12070a'], [0.3, '#331a20'], [0.6, '#5a343c'], [0.85, '#7f4e56'], [1, '#a47078']],
  red: [[0, '#140306'], [0.3, '#3f0c12'], [0.6, '#741c22'], [0.85, '#a83036'], [1, '#d45a58']],
  steel: [[0, '#0b0a10'], [0.25, '#2a282f'], [0.5, '#4c4a54'], [0.72, '#74727e'], [0.88, '#a5a3b0'], [1, '#e4e2ea']],
  claw: [[0, '#0e0d12'], [0.5, '#4a4850'], [1, '#c8c6d0']],
  horn: [[0, '#040305'], [0.4, '#17141a'], [0.75, '#383440'], [1, '#6a6472']],
  rune: [[0, '#5c0406'], [0.4, '#c8140e'], [0.7, '#ff3a1c'], [1, '#ffb070']],
  eye: [[0, '#a00c04'], [0.45, '#ff3a10'], [0.75, '#ff9a34'], [1, '#fff2b0']],
  ink: [[0, '#030204'], [1, '#1a1419']],
  mouth: [[0, '#1c0508'], [1, '#741a22']],
  bone: [[0, '#4a4038'], [0.5, '#a89c8c'], [1, '#f0e8da']],
  rust: [[0, '#1c1012'], [0.3, '#3e2a28'], [0.55, '#64473c'], [0.8, '#8c6a54'], [1, '#b8947a']],
  blade: [[0, '#1a1518'], [0.3, '#423a3e'], [0.6, '#706468'], [0.85, '#a0949a'], [1, '#e0d6da']],
  brass: [[0, '#1c120c'], [0.4, '#4e3a2a'], [0.75, '#8a6c4c'], [1, '#c8a47a']],
  memb: [[0, '#0d0406'], [0.3, '#2c0d12'], [0.6, '#5c2024'], [0.85, '#843034'], [1, '#aa4a48']],
};

// ---- the skeleton's numbers (left side; the right mirrors, one step forward) ----------------------------------------------------

const side = (S) => (S === 'L' ? 1 : -1);
const STEP = { L: 0.8, R: -1.6 };
const legAt = (S, p, k = 1) => [side(S) * p[0], p[1] + STEP[S] * k, p[2]];
const LR = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  body: [0, 1.6, 15.4], chest: [0, 0.4, 20.4], head: [0, -4.6, 29.6],
  hip: { L: legAt('L', [3.6, 1.6, 14.4], 0), R: legAt('R', [3.6, 1.6, 14.4], 0) },
  knee: { L: legAt('L', [7.8, -3.0, 10.4], 0.6), R: legAt('R', [7.8, -3.0, 10.4], 0.6) },
  ankle: { L: legAt('L', [8.9, 2.2, 5.0]), R: legAt('R', [8.9, 2.2, 5.0]) },
  shoulder: LR([7.4, -1.0, 26.2]), elbow: LR([11.0, -0.6, 20.2]), wrist: LR([11.6, -4.6, 16.4]),
  wing: LR([3.6, 3.6, 27.2]), wing2: LR([10.6, 7.0, 35.2]),
  mane: [[0, 1.0, 32.4], [0, 4.2, 28.6]], crest: [0, -5.6, 34.6],
};
export const HEAD = { at: [0, -7.4, 31.4], pitch: 24 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const HK = 1.14;
const headPlace = placeAt(HEAD.at, HB, HK);
J.jaw = headPlace.p([0, -0.4, -1.6]);
J.eye = { L: headPlace.p([1.7, -2.9, 0.62]), R: headPlace.p([-1.7, -2.9, 0.62]) };
/** Where the weapons point, and the middle of each fist (both weapons run through it). */
export const SWORD = unit([-0.48, -0.58, -0.66]); export const KATANA = unit([-0.66, -0.56, -0.5]);
const foreDir = (s) => unit(sub(J.wrist[s], J.elbow[s]));
J.grip = { L: add(J.wrist.L, mul(foreDir('L'), 1.9)), R: add(J.wrist.R, mul(foreDir('R'), 1.9)) };

export const TAIL = [[0, 4.4, 14.6], [0.9, 8.4, 10.0], [4.8, 11.6, 6.4], [10.4, 11.8, 6.0], [14.8, 9.8, 9.4], [15.4, 8.2, 14.4], [16.2, 7.6, 18.2], [18.6, 7.2, 20.4], [21.0, 7.0, 20.6]];
const TAIL_R = [1.7, 1.45, 1.2, 1.02, 0.86, 0.74, 0.62, 0.52, 0.46];
export const TAIL_JOINTS = 7;
export const tailAt = (u) => spline(TAIL, u);
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92));

// ---- weights ----------------------------------------------------------------------------------------------------------------------

const torsoW = (p) => { const c = ss(17.0, 22.0, p[2]); const h = ss(27.4, 30.6, p[2]) * ss(-1.2, -4.4, p[1]); return [['body', 1 - c], ['chest', c * (1 - h)], ['head', c * h]]; };
const armW = (s, p) => { const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 1.4); return [[`arm${s}`, 1 - f], [`fore${s}`, f]]; };
function legW(p) {
  const s = p[0] >= 0 ? 'L' : 'R'; const o = s === 'L' ? 'R' : 'L';
  const th = sub(J.knee[s], J.hip[s]); const t = dot(sub(p, J.hip[s]), th) / dot(th, th);
  const leg = ss(-0.2, 0.42, t) * ss(17.6, 14.6, p[2]);
  const shin = pastBend(p, J.knee[s], th, sub(J.ankle[s], J.knee[s]), 1.6);
  const foot = shin * pastBend(p, J.ankle[s], sub(J.ankle[s], J.knee[s]), [0, -0.5, -1], 0.9);
  const mid = 0.5 * ss(1.6, 0, Math.abs(p[0]));
  return [['body', 1 - leg], [`leg${s}`, leg * (1 - shin) * (1 - mid)], [`leg${o}`, leg * (1 - shin) * mid], [`shin${s}`, leg * (shin - foot)], [`foot${s}`, leg * foot]];
}
const maneW = (p, t) => {
  const k = ss(0.1, 0.9, t); const back = ss(-3.5, 1.5, p[1]); const low = ss(31.5, 27.5, p[2]);
  return [['head', (1 - back) * (1 - 0.6 * k)], ['crest', (1 - back) * 0.6 * k], ['mane1', back * (1 - low) * 0.8 + back * low * 0.25], ['mane2', back * low * 0.75], ['chest', back * 0.2]];
};

/** Short fur: the skin lifted in streaks that run down. */
const shag = (x, y, z) => 0.17 * Math.sin(x * 4.6 + 1.6 * Math.sin(z * 1.1 + y)) * Math.sin(y * 4.6 + 1.4 * Math.sin(z * 1.3 - x));
const noise = (x, y, z) => Math.sin(x * 2.1 + 1.3 * Math.sin(z * 1.7)) * Math.sin(y * 1.9 + 0.7) * 0.5 + Math.sin(z * 2.6 + x * 1.1) * 0.5;

export function build() {
  const S = sculpture(RAMPS);
  const K = kit(S, RAMPS);
  const R = rng(666);
  const jit = (a) => (R() * 2 - 1) * a;
  const c = { S, K, R, jit };
  torso(c); legs(c); feet(c); arms(c); head(c); mane(c); wings(c); tail(c); greatsword(c); katana(c);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.004 });
}

/** A burning rune: a zigzag laid on a surface. */
function rune(S, name, pts, up, skin, w = 0.15, glow = 0.4, whole = false) {
  S.sweep(name, { pts, seg: Math.max(4, (pts.length - 1) * 2), sides: 4, round: 0.6, caps: false, up, width: (t) => 0.02 + w * Math.sin(Math.PI * clamp(0.1 + 0.85 * t)) ** 0.5, thick: 0.08, ao: 0, occludes: false, whole, paint: () => ({ m: 'rune', s: 0.6, glow }), skin });
}

function torso({ S, K }) {
  const f = field([-14, -9, 11.6], [14, 7.4, 32], 0.22);
  f.add(ell([4.9, 3.9, 3.4], [0, 1.4, 15.2]));
  f.add(ell([4.2, 3.4, 3.6], [0, 0.5, 18.6]), 1.8);
  f.add(ell([6.1, 4.5, 4.6], [0, -0.8, 23.8]), 2.2);
  f.add(ell([6.4, 3.8, 3.4], [0, 0.6, 26.6]), 2);                                          // the hump of the shoulders
  f.add(cone([0, -1.0, 27.4], [0, -6.0, 30.6], 3.7, 3.0), 1.8);                           // a thick neck, thrust forward
  f.add(both(ell([3.1, 1.6, 2.2], [2.75, -4.2, 24.6], [[0.96, 0.28, 0], [-0.28, 0.96, 0], [0, 0, 1]])), 0.7);   // pecs
  f.add(both(ell([1.5, 2.2, 2.6], [3.4, -1.2, 19.4])), 1.2);
  for (const [i, z] of [21.4, 19.7, 18.0].entries()) f.add(both(ell([1.2, 0.8, 0.9], [1.16, -3.5 + i * 0.42, z])), 0.22);
  for (let i = 0; i < 3; i++) f.add(both(ell([0.8, 1.4, 0.55], [4.6 - i * 0.35, -2.7 + i * 0.4, 22.2 - i * 1.15])), 0.7);
  for (const s of ['L', 'R']) {
    const [a, b, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]];
    f.add(ell([2.9, 2.9, 2.9], a), 1.2); f.add(cone(a, b, 2.35, 1.75), 0.7);
    f.add(ell([1.5, 1.7, 2.5], add(lerp3(a, b, 0.55), [0, -0.9, 0])), 0.3); f.add(ell([1.5, 1.7, 2.6], add(lerp3(a, b, 0.5), [0, 1.0, 0.1])), 0.3);
    f.add(cone(b, lerp3(b, w, 0.6), 1.7, 1.5), 0.5);
  }
  f.sub(cone([0, -5.7, 22.6], [0, -5.6, 26.0], 0.3, 0.45), 0.6);
  f.warp([-14, -9, 11.6], [14, 7.4, 28], (x, y, z) => (y < -1.4 && Math.abs(x) < 5.4 ? 0 : shag(x, y, z)));
  const bare = (p) => { const e = Math.hypot(p[0] / (4.9 - 0.2 * Math.abs(p[2] - 24)), (p[2] - 21.6) / 6.4) + 0.09 * Math.sin(p[2] * 5 + Math.sign(p[0])) + 0.05 * Math.sin(p[2] * 11); return e < 1 && p[1] < -1.0; };
  const trunk = ell([6.3, 4.6, 6.4], [0, -0.4, 24]);
  const arm = Object.fromEntries(['L', 'R'].map((s) => [s, cone(J.shoulder[s], J.elbow[s], 2.5, 1.9)]));
  const skin = (p) => {
    const s = p[0] > 0 ? 'L' : 'R';
    const a = ss(-1.0, 1.5, trunk.d(...p) - arm[s].d(...p)) * Math.max(ss(5.2, 8.0, Math.abs(p[0])), ss(24.4, 22.8, p[2]) * ss(4.4, 6, Math.abs(p[0])));
    return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a)];
  };
  S.surface('torso', f, {
    tris: 2300, crease: 0.9, ao: 0.5, skin,
    paint: (p, n, { cav, ridge }) => (bare(p) ? { m: 'skin', s: 0.72 - 1.0 * cav + 0.3 * (ridge - 0.3) } : { m: 'fur', s: 0.58 - 0.5 * cav + 0.9 * (ridge - 0.33) + 0.06 * noise(...p) }),
  });
  const F = (x, z, off = 0.06) => onto(f, [x, -10, z], [0, 1, 0], off); const B = (x, z) => onto(f, [x, 9, z], [0, -1, 0], 0.06);
  // the star: a burning cross in a claw of steel shards
  const at = F(0, 23.4, 0.3);
  K.star('sigil', { at: add(at, [0, -0.24, -0.1]), out: [0, -1, 0.05], up: [0, 0, 1], r: 1.75, inner: 0.24, points: 4, h: 0.22, m: 'rune', s: 0.78, lo: 0.2, glow: 0.5, back: false, skin: () => [['chest', 1]] });
  for (const [i, [a, L, r0]] of [[90, 2.2, 0.8], [28, 3.0, 1.0], [152, 3.0, 1.0], [-32, 2.3, 0.9], [212, 2.3, 0.9], [-90, 3.4, 1.0]].entries()) {
    const d = [Math.cos(a * DEG), Math.sin(a * DEG)]; const q = (r, o) => F(d[0] * r, 23.4 + d[1] * r, o);
    S.sweep(`shard ${i}`, { pts: [q(r0 * 0.5, 0.05), q(r0 + L * 0.35, 0.22), q(r0 + L, 0.12)], seg: 4, sides: 4, round: 0.8, caps: false, up: [0, -1, 0], width: (t) => 0.02 + 0.4 * Math.sin(Math.PI * clamp(0.25 + 0.75 * t)), thick: 0.2, ao: 0.3, paint: ({ side: x }) => ({ m: 'steel', s: 0.62 + 0.3 * x }), skin: () => [['chest', 1]] });
  }
  for (const m of [1, -1]) {
    const Z = (name, l, w) => rune(S, `${name} ${m}`, l.map(([x, z]) => F(x * m, z)), [0, -1, 0], skin, w);
    Z('rune rib a', [[4.7, 22.4], [4.0, 21.7], [3.1, 21.5]]); Z('rune rib b', [[4.5, 21.0], [3.8, 20.3], [2.9, 20.2]]);
    Z('rune side', [[3.9, 19.0], [3.4, 17.8], [2.5, 16.9], [1.9, 15.6]], 0.17);
    const Q = (name, l, w) => rune(S, `${name} ${m}`, l.map(([x, z]) => B(x * m, z)), [0, 1, 0], skin, w);
    Q('rune back a', [[1.6, 25.6], [2.4, 24.8], [1.7, 24.0], [2.2, 23.2]], 0.18); Q('rune back b', [[2.0, 21.4], [3.0, 20.7], [3.9, 21.0]]); Q('rune back c', [[1.9, 19.6], [2.8, 18.9], [3.6, 19.1]]);
    const s = m > 0 ? 'L' : 'R'; const [a, b] = [J.shoulder[s], J.elbow[s]]; const A = (t, o) => { const p = lerp3(a, b, t); return onto(f, add(p, [m * (o + 1), -5, 0.2]), unit([-m * 0.15, 1, 0]), 0.06); };
    rune(S, `rune arm ${m}`, [A(0.5, 0.2), A(0.62, 0.9), A(0.7, 0.4), A(0.85, 0.8)], [m * 0.2, -1, 0], skin, 0.18);
  }
  for (const [i, z] of [25.0, 23.4, 21.8, 20.2, 18.6].entries()) rune(S, `rune spine ${i}`, [B(0, z + 0.55), B(0.15 * (i % 2 ? 1 : -1), z), B(0, z - 0.45)], [0, 1, 0], torsoW, 0.2);
}

function legs({ S, R, jit }) {
  const f = field([-13.5, -7.6, 1.4], [13.5, 7.6, 19], 0.22);
  f.add(ell([4.9, 3.9, 3.0], [0, 1.6, 15.0]));
  for (const s of ['L', 'R']) {
    const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]];
    f.add(cone(add(h, [side(s) * 0.5, 0.2, 0]), k, 3.6, 2.35), 1.3);
    f.add(ell([1.9, 2.0, 3.0], add(lerp3(h, k, 0.5), [side(s) * 1.0, -1.0, -0.4])), 1.0);
    f.add(cone(k, a, 2.1, 1.3), 0.7);
    f.add(ell([1.35, 1.6, 2.2], add(lerp3(k, a, 0.35), [0, 0.7, 0])), 0.8);                  // the calf
    f.add(cone(a, [a[0] + side(s) * 0.2, a[1] - 2.6, 1.9], 1.25, 1.15), 0.4);
  }
  f.warp([-13.5, -7.6, 3.2], [13.5, 7.6, 18.6], shag);
  S.surface('legs', f, { tris: 2100, crease: 1.0, ao: 0.5, skin: legW, paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.58 - 0.5 * cav + 0.9 * (ridge - 0.33) + 0.06 * noise(...p) }) });
  for (const s of ['L', 'R']) {
    const m = side(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]];
    const T = (t, x) => { const p = lerp3(h, k, t); return onto(f, add(p, [x * m, -8, 1.2]), unit([0, 1, -0.05]), 0.07); };
    rune(S, `rune thigh ${s}`, [T(0.12, 1.6), T(0.3, 0.5), T(0.42, 1.7), T(0.6, 0.6), T(0.72, 1.5), T(0.9, 0.9)], [0, -1, 0.3], legW, 0.24);
    // ragged fur over the hips and off the back of the thighs
    const tufts = [[[2.2, -2.8, 15.4], [0.15, -0.35, -1], 4.2], [[4.8, -2.4, 15.0], [0.45, -0.3, -1], 3.8], [[6.4, 1.0, 14.4], [0.75, 0.25, -1], 3.8], [[4.6, 4.4, 14.6], [0.35, 0.6, -1], 4.4], [[1.8, 4.9, 14.8], [0.1, 0.6, -1], 4.4], [[7.6, 1.6, 10.2], [0.4, 0.9, -0.6], 3.0], [[8.4, 3.4, 6.6], [0.2, 1, 0.15], 2.4]];
    tufts.forEach(([p, d, L], i) => {
      const r = [p[0] * m, p[1] + STEP[s] * (i > 4 ? 0.7 : 0), p[2]]; const dir = unit([d[0] * m + jit(0.1), d[1], d[2]]); const out = across([r[0] * 0.25, r[1] < 0 ? -1 : 1, 0.3], dir);
      clump(S, `fur ${s}.${i}`, { root: r, dir, end: unit(add(dir, [0, 0, -0.2])), out, L, W: 1.05, seg: 5, depth: 0.5, tone: -0.22 + jit(0.05), base: 0.4, skin: (q) => legW(q) }, R, i > 4 ? 2 : 3);
    });
    // knee plate and anklet
    const g = field([-2.4, -2.2, -3], [2.4, 1.4, 3], 0.17);
    g.add(ell([1.75, 1.1, 1.9], [0, 0, 0])); g.add(cone([0, -0.5, 0.9], [0, -0.7, 2.7], 0.85, 0.1), 0.6); g.sub(ell([1.75, 1.1, 1.95], [0, 0.9, 0]), 0.1); g.sub(cone([-1.7, -1.0, -0.55], [1.7, -1.0, -0.55], 0.1, 0.1), 0.2);
    const z = unit([0, -0.35, 1]); const x = across([1, 0.25 * m, 0], z);
    S.surface(`knee ${s}`, g, { tris: 260, crease: 0.5, ao: 0.4, place: placeAt(add(k, [m * 0.2, -1.55, 0.2]), [x, cross(z, x), z]), skin: () => [[`leg${s}`, 0.5], [`shin${s}`, 0.5]], paint: (p, n, { cav, ridge }) => ({ m: 'steel', s: 0.55 - 0.7 * cav + 1.0 * Math.max(0, ridge - 0.33) }) });
    const q = lerp3(a, [a[0] + m * 0.2, a[1] - 2.6, 1.9], 0.42); const d = unit([m * 0.05, -0.62, -0.78]);
    S.sweep(`anklet ${s}`, { pts: [sub(q, mul(d, 0.95)), q, add(q, mul(d, 0.95))], seg: 5, sides: 12, up: across([0, -1, 0], d), width: (t) => 1.55 + 0.35 * Math.abs(t - 0.5) * 2, ao: 0.5, paint: ({ t }) => ({ m: 'steel', s: 0.42 + 0.42 * (Math.abs(t - 0.5) * 2) ** 2 }), skin: () => [[`foot${s}`, 1]] });
  }
}

function feet({ S }) {
  const f = field([-3.4, -6.6, -0.6], [3.4, 2.6, 3.6], 0.17);
  f.add(ell([1.75, 2.1, 1.3], [0, -1.2, 1.4])); f.add(ell([1.25, 1.2, 1.1], [0, 0.6, 1.3]), 0.7);
  for (const [o, y] of [[-1.55, -3.1], [0, -3.7], [1.55, -3.1]]) { f.add(cone([o * 0.7, -1.4, 1.7], [o, y, 1.15], 0.85, 0.72), 0.16); f.add(cone([o, y, 1.15], [o * 1.1, y - 0.9, 0.75], 0.7, 0.6), 0.1); }
  f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.15);
  for (const s of ['L', 'R']) {
    const a = J.ankle[s]; const m = side(s); const t = m * 14 * DEG;
    const place = placeAt([a[0] + m * 0.2, a[1] - 2.2, 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    const skin = () => [[`foot${s}`, 1]];
    S.surface(`foot ${s}`, f, { tris: 520, crease: 0.6, ao: 0.4, place, skin, paint: (p, n, { cav, ridge }) => ({ m: 'red', s: 0.62 - 0.7 * cav + 0.3 * (ridge - 0.3) + 0.12 * n[2] }) });
    for (const [i, [o, y]] of [[-1.7, -3.9], [0, -4.5], [1.7, -3.9]].entries()) S.sweep(`claw ${s}${i}`, { pts: [[o, y + 0.4, 1.15], [o * 1.06, y - 1.0, 1.15], [o * 1.12, y - 2.1, 0.12]].map((p) => place.p(p)), seg: 5, sides: 5, caps: false, up: [0, 0, 1], width: (q) => 0.5 * (1 - q) ** 0.7 + 0.02, ao: 0.3, paint: ({ t: q, top }) => ({ m: 'claw', s: 0.45 + 0.3 * q + 0.25 * top }), skin });
    S.sweep(`spur ${s}`, { pts: [[0, 1.4, 1.4], [0, 2.5, 1.3], [0, 3.2, 0.2]].map((p) => place.p(p)), seg: 4, sides: 5, caps: false, up: [0, 0, 1], width: (q) => 0.45 * (1 - q) ** 0.7 + 0.02, ao: 0.3, paint: ({ top }) => ({ m: 'claw', s: 0.5 + 0.25 * top }), skin });
  }
}

function arms({ S }) {
  // the fist round a grip: x runs along the weapon (to its point), y on from the forearm, z out of the back of the hand
  const f = field([-3.4, -2.2, -2.8], [3.4, 4.6, 2.6], 0.15);
  f.add(rbox([1.75, 1.4, 1.0], [0, 0.6, 0.35], 0.75));
  for (let i = 0; i < 4; i++) {
    const x = 1.35 - i * 0.9; const y = 1.7 - Math.abs(i - 1.2) * 0.12;
    const q = [[x, y - 1.0, 1.0], [x, y, 1.0], [x, y + 0.95, 0.1], [x, y + 0.45, -1.2], [x, y - 0.9, -1.35]]; const r = [0.55, 0.62, 0.56, 0.52, 0.45];
    const g = field(f.lo, f.hi, f.h);
    for (let j = 0; j < 4; j++) g.add(cone(q[j], q[j + 1], r[j], r[j + 1]), 0.12);
    g.add(cone([x, y + 0.1, 1.45], [x, y + 0.9, 1.3], 0.26, 0.05), 0.2);                   // a spike on each knuckle
    for (let o = 0; o < f.v.length; o++) { const a = f.v[o]; const b = g.v[o]; const h = Math.max(0.14 - Math.abs(a - b), 0) / 0.14; f.v[o] = Math.min(a, b) - h * h * 0.035; }
  }
  f.add([cone([1.6, 0.0, -0.3], [2.0, 1.3, -1.1], 0.66, 0.6), cone([2.0, 1.3, -1.1], [0.9, 2.3, -1.75], 0.56, 0.3)], 0.2);
  // the pauldron: a great round cap over a flared plate
  const g = field([3.4, -6, 21.4], [14.6, 5, 32.4], 0.2);
  g.add(ell([3.7, 3.7, 3.3], [8.3, -1.0, 27.3])); g.sub(ell([3.5, 3.5, 3.4], [7.5, -1.0, 25.6]), 0.2);
  const h = field([3.4, -6, 20.4], [15, 5, 30], 0.2);
  h.add(ell([3.7, 3.65, 2.7], [9.0, -1.0, 25.0], [[0.9, 0, -0.44], [0, 1, 0], [0.44, 0, 0.9]])); h.sub(ell([3.5, 3.45, 2.9], [8.4, -1.0, 23.3], [[0.9, 0, -0.44], [0, 1, 0], [0.44, 0, 0.9]]), 0.12);
  // the bracer, in the forearm's frame: y along it, z out of its back
  const b = field([-3.4, -3, -3.4], [3.4, 7, 4], 0.17);
  b.add(cone([0, 0.2, 0], [0, 4.4, 0], 2.05, 1.65)); b.add(ell([1.35, 2.9, 0.8], [0, 1.6, 1.75]), 0.3); b.add(cone([0, -0.4, 1.9], [0, -2.4, 2.9], 0.85, 0.06), 0.5);
  b.add(cone([0, 4.2, 0], [0, 4.7, 0], 1.85, 2.0), 0.08); b.add(cone([0, 0.0, 0], [0, 0.5, 0], 2.25, 2.15), 0.08); b.sub(rbox([4, 1.2, 4], [0, -1.6, -2.0], 0.1), 0.1);
  const steel = (p, n, { cav, ridge }) => ({ m: 'steel', s: 0.46 - 0.7 * cav + 1.1 * Math.max(0, ridge - 0.33) + 0.12 * n[2] });
  for (const s of ['L', 'R']) {
    const m = side(s); const y = foreDir(s); const point = s === 'L' ? KATANA : SWORD;
    const outw = [m, 0.2, 0.3];
    const mir = placeAt([0, 0, 0], [[m, 0, 0], [0, 1, 0], [0, 0, 1]]);
    S.surface(`pauldron ${s}`, g, { tris: 480, crease: 0.7, ao: 0.4, error: 0.03, place: mir, skin: () => [['chest', 0.45], [`arm${s}`, 0.55]], paint: (p, n, { cav, ridge }) => ({ m: 'steel', s: 0.42 - 0.5 * cav + 0.9 * Math.max(0, ridge - 0.36) + 0.3 * ss(0.3, 0.95, dot(n, unit([0.3, -0.5, 0.8]))) }) });
    S.surface(`pauldron low ${s}`, h, { tris: 340, crease: 0.6, ao: 0.5, error: 0.03, place: mir, skin: () => [['chest', 0.2], [`arm${s}`, 0.8]], paint: steel });
    const Z = across(outw, y); const X = cross(y, Z);
    S.surface(`bracer ${s}`, b, { tris: 520, crease: 0.55, ao: 0.4, error: 0.03, place: placeAt(J.elbow[s], [X, y, Z]), skin: () => [[`fore${s}`, 1]], paint: steel });
    const gx = point; const gy = across(y, gx); let gz = cross(gx, gy); if (dot(gz, outw) < 0) gz = mul(gz, -1);
    S.surface(`fist ${s}`, f, { tris: 820, crease: 0.55, ao: 0.4, error: 0.03, place: placeAt(sub(J.grip[s], mul(add(mul(gy, 1.75), mul(gz, -0.25)), 1.08)), [gx, gy, gz], 1.08), skin: () => [[`hand${s}`, 1]], paint: (p, n, { cav, ridge }) => ({ m: 'red', s: 0.6 - 0.9 * cav + 0.5 * (ridge - 0.3) + 0.1 * n[2] }) });
  }
}

/** The eye's own axes: turned out to the side of the head, its outer corner raised. */
const tiltEye = () => { const x = unit([0.8, 0.5, 0.5]); const y = across([0.45, -0.9, 0], x); return [x, y, cross(x, y)]; };

function head({ S }) {
  const at = { place: headPlace, whole: true, skin: () => [['head', 1]] };
  const f = field([-5.6, -9.4, -4.4], [5.6, 5, 5.4], 0.14);
  f.add(ell([3.0, 3.4, 2.7], [0, 0.9, 0.5]));
  f.add(cone([0, -1.4, -0.35], [0, -6.4, -1.0], 1.95, 1.0), 1.1);                           // a long wolf's muzzle
  f.add(ell([0.95, 0.9, 0.72], [0, -7.0, -0.85]), 0.4);
  f.add(cone([0, -1.8, 1.35], [0, -6.6, -0.15], 0.8, 0.5), 0.8);
  f.add(ell([0.52, 0.45, 0.4], [0, -7.75, -0.5]), 0.2);                                   // the nose
  f.add(both(cone([0.7, -6.5, -1.45], [2.6, -1.4, -1.35], 0.4, 0.8)), 0.45);
  f.add(both(cone([2.0, -2.6, -0.4], [3.6, 0.8, 0.2], 0.7, 0.9)), 0.7);
  f.add(both(cone([0.5, -3.7, 1.0], [2.3, -2.4, 2.05], 0.36, 0.55)), 0.5);
  f.add(both(cone([2.3, -2.4, 2.05], [3.7, -0.8, 2.6], 0.5, 0.15)), 0.45);                  // the brow
  for (let i = 0; i < 3; i++) f.add(both(cone([0.05, -3.9 - i * 0.8, 1.05 - i * 0.24], [0.75, -4.1 - i * 0.8, 0.62 - i * 0.24], 0.2, 0.12)), 0.16);   // the wrinkled bridge
  f.sub(both(ell([1.2, 0.9, 0.36], [1.85, -3.4, 0.62], tiltEye())), 0.2);
  f.sub(both(ell([0.2, 0.34, 0.16], [0.42, -8.0, -0.42])), 0.1);
  for (let i = 0; i < 3; i++) f.sub(both(cone([0.7, -4.2 - i * 0.8, 0.4 - i * 0.2], [1.35, -4.0 - i * 0.75, -0.5 - i * 0.15], 0.06, 0.05)), 0.24);
  f.sub(rbox([4.4, 5.4, 1.4], [0, -4.6, -3.3], 0.2), 0.12);
  S.surface('head', f, {
    ...at, tris: 2600, crease: 0.65, error: 0.03, colour: 1.0, ao: 0.4,
    paint: (p, n, { cav, ridge }) => {
      const T = tiltEye(); const q = [Math.abs(p[0]) - 1.85, p[1] + 3.2, p[2] - 0.62];
      const e = Math.hypot(dot(T[0], q) / 1.35, dot(T[1], q) / 1.6, dot(T[2], q) / 0.52);
      if (e < 1) return { m: 'ink', s: 0.3 };
      if (p[2] < -1.85 && n[2] < -0.6) return { m: 'mouth', s: 0.5 };
      if (p[1] < -7.35 && p[2] > -0.9) return { m: 'ink', s: 0.5 + 0.5 * ridge };
      const snout = ss(-3.4, -4.6, p[1] + 0.3 * Math.sin(p[2] * 5));
      return { m: snout > 0.5 ? 'skin' : 'face', s: 0.78 - 0.9 * cav + 0.4 * (ridge - 0.3) - 0.3 * ss(1.4, 1.0, e) - 0.2 * ss(-0.5, 1.5, p[1]) };
    },
  });
  const j = field([-3.6, -8.4, -4.6], [3.6, 2.6, -0.6], 0.15);
  j.add(cone([0, 0.4, -2.4], [0, -5.4, -2.5], 1.5, 0.85)); j.add(both(cone([2.1, 0.6, -1.9], [0.65, -5.8, -2.3], 0.7, 0.45)), 0.5); j.add(ell([0.85, 0.8, 0.6], [0, -6.0, -2.5]), 0.5);
  j.sub(rbox([4.2, 7, 1.0], [0, -3, -0.92], 0.1), 0.1); j.sub(cone([0, -0.5, -1.65], [0, -5.4, -1.8], 0.85, 0.5), 0.25);
  S.surface('jaw', j, { place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 420, crease: 0.6, ao: 0.4, paint: (p, n, { cav }) => (n[2] > 0.45 && Math.hypot(p[0] / 1.1, (p[1] + 2.8) / 3.2) < 1 ? { m: 'mouth', s: 0.7 } : { m: p[1] < -3.4 ? 'skin' : 'face', s: 0.58 - 0.7 * cav }) });
  const teeth = (name, list, joint) => { const t = field([-2.4, -8.2, -3.4], [2.4, -1.5, -0.6], 0.09); for (const [a, b, r] of list) t.add(both(cone(a, b, r, 0.04))); S.surface(name, t, { place: headPlace, whole: true, skin: () => [[joint, 1]], tris: 64 * list.length, paint: () => ({ m: 'bone', s: 0.95 }), ao: 0.3 }); };
  teeth('fangs', [[[0.85, -6.5, -1.5], [0.84, -6.6, -2.7], 0.24], [[1.35, -5.0, -1.55], [1.34, -5.05, -2.2], 0.18]], 'head');
  teeth('lower fangs', [[[0.62, -6.1, -2.2], [0.68, -6.25, -1.45], 0.17]], 'jaw');
  for (const s of ['L', 'R']) {
    const e = field([0.4, -4.8, -0.6], [3.3, -1.6, 1.8], 0.09); e.add(ell([0.95, 0.6, 0.25], [1.82, -2.92, 0.62], tiltEye()));
    S.surface(`eye ${s}`, e, { place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HK), skin: () => [[`eye${s}`, 1]], tris: 110, ao: 0, whole: true, paint: (p) => { const d = Math.hypot((p[0] - 1.72) / 0.85, (p[2] - 0.6) / 0.3); return { m: 'eye', s: 1 - 0.6 * d, glow: 0.8 }; } });
  }
  // runes on the brow and the cheeks
  const H = (x, z) => headPlace.p(onto(f, [x, -8.5, z + 0.9], unit([0, 1, -0.12]), 0.07));
  const C = (x, z) => headPlace.p(onto(f, [x * 3, -5.2, z], unit([-Math.sign(x), 0.45, 0]), 0.05));
  const up = headPlace.n([0, -0.5, 1]); const hs = () => [['head', 1]];
  const ring = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return H(Math.sin(a) * 0.46, 2.1 + Math.cos(a) * 0.46); });
  rune(S, 'rune ankh ring', ring, up, hs, 0.13, 0.5); rune(S, 'rune ankh stem', [H(0, 1.65), H(0, 1.3), H(0, 0.95)], up, hs, 0.15, 0.5); rune(S, 'rune ankh top', [H(0, 2.55), H(0, 2.7), H(0, 2.85)], up, hs, 0.13, 0.5);
  for (const m of [1, -1]) {
    rune(S, `rune brow a ${m}`, [H(0.95 * m, 1.5), H(1.15 * m, 1.9), H(0.95 * m, 2.3)], up, hs, 0.14, 0.5); rune(S, `rune brow b ${m}`, [H(1.7 * m, 1.5), H(2.1 * m, 1.65), H(2.2 * m, 2.0)], up, hs, 0.13, 0.5);
    const out = headPlace.n([m, -0.4, 0.2]);
    rune(S, `rune cheek a ${m}`, [C(1.1 * m, 0.0), C(1.6 * m, -0.15), C(1.7 * m, -0.7)], out, hs, 0.14, 0.5);
    S.sweep(`rune cheek b ${m}`, { pts: [[2.5, -1.6, 0.05], [3.6, -0.6, 0.0], [4.6, 0.6, 0.35]].map(([x, y, z]) => headPlace.p([x * m, y, z])), seg: 4, sides: 4, caps: false, up: out, width: (t) => 0.16 * (1 - t) + 0.02, thick: 0.1, ao: 0, occludes: false, paint: () => ({ m: 'rune', s: 0.6, glow: 0.4 }), skin: hs });
    // the ear: a pointed leaf, maroon inside
    const E = (p) => headPlace.p([p[0] * m, p[1], p[2]]);
    S.sweep(`ear ${m}`, { pts: [E([2.7, 0.2, 1.7]), E([4.2, 1.2, 2.3]), E([6.2, 2.6, 3.1])], seg: 6, sides: 6, round: 0.5, caps: false, up: headPlace.n([0.2 * m, -1, 0.3]), width: (t) => 1.1 * Math.sin(Math.PI * clamp(0.3 + 0.7 * t)) + 0.02, thick: 0.35, ao: 0.5, paint: ({ top, side: x }) => (top > 0.2 && Math.abs(x) < 0.8 ? { m: 'red', s: 0.5 } : { m: 'fur', s: 0.7 }), skin: hs });
    // the horn, ringed all the way up
    S.sweep(`horn ${m}`, { pts: [[1.7, -0.9, 2.3], [3.6, -0.5, 3.6], [5.0, 1.2, 5.4], [4.7, 3.2, 7.6], [4.1, 4.6, 9.8], [5.0, 5.4, 11.4], [6.6, 5.8, 12.0]].map(E), seg: 26, sides: 7, up: [0, -1, 0.3], width: (t) => mix(1.2, 0.08, t ** 0.9), bump: (t) => 0.13 * Math.abs(Math.sin(t * 46)) * (1 - t), ao: 0.6, paint: ({ t, top }) => ({ m: 'horn', s: 0.26 + 0.42 * Math.abs(Math.sin(t * 46)) + 0.15 * top }), skin: hs });
    S.sweep(`horn small ${m}`, { pts: [[1.0, -1.6, 2.2], [1.35, -1.5, 3.4], [1.2, -0.9, 4.8]].map(E), seg: 6, sides: 5, caps: false, up: [0, -1, 0], width: (t) => 0.5 * (1 - t) + 0.03, ao: 0.4, paint: ({ top }) => ({ m: 'horn', s: 0.65 + 0.2 * top }), skin: hs });
  }
}

/** The mane: rows of ragged spikes from the brow over the crown and the hunched back, and a bib down the throat. */
function mane({ S, R, jit }) {
  const C = [0, -2.6, 30.8]; const E = [4.9, 5.4, 4.9];
  const f = field([-7, -9, 23], [7, 6, 37], 0.32);
  f.add(ell(E, C)); f.add(ell([5.4, 3.0, 4.4], [0, 1.6, 27.4]), 2);
  S.surface('mane mass', f, { tris: 500, error: 0.2, paint: () => ({ m: 'fur', s: 0.46 }), skin: (p) => maneW(p, 0) });
  // [angle back from the face's axis, how many, length, width]
  const rows = [[50, 12, 4.4, 0.72], [72, 13, 6.6, 0.85], [98, 12, 8.2, 0.95], [124, 10, 8.4, 1.05], [144, 9, 8.2, 1.15], [166, 6, 7.4, 1.2]];
  const ax = unit([0, -0.92, -0.05]);
  rows.forEach(([th, n, L0, W], r) => {
    for (let i = 0; i < n; i++) {
      const phi = ((i + (r % 2) * 0.5) / n) * 360 + jit(5); const a = phi * DEG; const t = (th + jit(5)) * DEG;
      const [sn, cs] = [Math.sin(a), Math.cos(a)];
      if (sn < -0.5 && r > 0 && r < 4) continue;
      const d = add(mul(ax, Math.cos(t)), add(mul([1, 0, 0], Math.sin(t) * cs), mul([0, -0.05, 1], Math.sin(t) * sn)));
      const root = add(C, [d[0] * E[0], d[1] * E[1], d[2] * E[2]]); const nrm = unit([d[0] / E[0], d[1] / E[1], d[2] / E[2]]);
      const flow = across([[0, 1, 0.12 + 0.3 * Math.max(0, sn)], [0, 1, 0.1 + 0.25 * Math.max(0, sn)], [0, 1, 0.1 * Math.max(0, sn) - 0.1], [cs * 0.3, 1, -0.55], [cs * 0.35, 0.7, -1], [cs * 0.35, 0.4, -1]][r], nrm);
      const dir = unit(add(mul(flow, 0.9), mul(nrm, [0.95, 0.83, 0.66, 0.5, 0.42, 0.36][r]))); const end = unit(add(dir, [cs * 0.15 + jit(0.15), 0.75, 0.25 * Math.max(0, sn) * (r < 2 ? 1 : 0) - 0.45 * ss(0.3, -0.4, sn) - 0.16 * Math.max(0, r - 1) + jit(0.12)]));
      const low = sn < -0.35;
      clump(S, `mane ${r}.${i}`, { root, dir, end, out: across(nrm, dir), L: L0 * (low ? 0.75 : 1) * (1 + jit(0.18)), W: W * (1 + jit(0.12)), seg: 5, base: 0.26, tone: -0.2 + jit(0.09), depth: 0.5, skin: (p, { t: u }) => maneW(p, u) }, R, 3);
    }
  });
  // down the hunched back
  for (const [z, n, half, L] of [[30.6, 5, 4.6, 6.4], [27.4, 5, 4.4, 5.6]]) for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1; const nrm = unit([u * 0.5, 1, 0.25]); const dir = unit([u * 0.4 + jit(0.1), 0.55, -0.85]);
    clump(S, `back ${z}.${i}`, { root: [u * half, (z > 30 ? 2.7 : 3.6) - 1.2 * u * u, z + jit(0.3)], dir, end: unit(add(dir, [0, -0.1, -0.35])), out: across(nrm, dir), L: L * (1 + jit(0.12)), W: 1.05, seg: 5, base: 0.32, tone: -0.2 + jit(0.05), skin: (p, { t }) => maneW(p, t) }, R, 3);
  }
  // cheek fur, so no gap shows behind the jaw
  for (const m of [1, -1]) for (const [i, [q, d, L]] of [[[3.1, 0.2, -0.6], [0.75, 0.75, -0.25], 3.4], [[2.9, 0.2, -1.7], [0.6, 0.65, -0.7], 3.4], [[3.2, 0.4, 0.8], [0.85, 0.7, 0.25], 3.0]].entries()) {
    const dir = headPlace.n(unit([d[0] * m, d[1], d[2]]));
    clump(S, `cheek ${m}${i}`, { root: headPlace.p([q[0] * m, q[1], q[2]]), dir, end: unit(add(dir, [0, 0.4, -0.1])), out: across(headPlace.n([m, -0.6, 0.1]), dir), L, W: 0.8, seg: 5, base: 0.34, tone: -0.16, skin: () => [['head', 1]] }, R, 3);
  }
  // the bib
  for (const [y, z, n, half, L] of [[-6.6, 27.6, 3, 1.6, 4.0], [-4.6, 27.2, 5, 4.2, 4.4]]) for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1; const dir = unit([u * 0.35 + jit(0.08), -0.32, -1]);
    clump(S, `bib ${y}.${i}`, { root: [u * half, y + 1.0 * u * u, z + 0.5 * u * u], dir, end: unit(add(dir, [0, 0.45, -0.2])), out: across([u * 0.6, -1, 0], dir), L: L * (1 - 0.2 * Math.abs(u) + jit(0.1)), W: 0.85, seg: 5, base: 0.3, tone: -0.18 + jit(0.05), skin: (p, { t }) => [['head', 0.5 * (1 - t)], ['chest', 0.5 + 0.5 * t]] }, R, 3);
  }
}

/** Bat wings, half open: an arm, a hooked wrist, three fingers and a torn skin between them. */
const FIN = [
  [[10.6, 7.0, 35.2], [15.8, 7.8, 35.0], [20.0, 8.6, 32.2], [22.6, 9.2, 26.4]],
  [[10.6, 7.0, 35.2], [14.6, 8.4, 31.6], [17.0, 9.4, 26.8], [17.8, 9.8, 21.2]],
  [[10.6, 7.0, 35.2], [12.0, 8.4, 30.8], [12.8, 9.2, 25.6], [12.6, 9.4, 19.6]],
  [[10.6, 7.0, 35.2], [7.2, 6.0, 31.2], [4.4, 4.6, 26.0], [4.6, 4.8, 19.8]],
];
function wings({ S, K }) {
  const wingW = (k) => (p) => { const d = len(sub([Math.abs(p[0]), p[1], p[2]], J.wing2.L)); const f = ss(0.5, 1, Math.abs(p[0]) / 11.5) * ss(-1, 3, d + (Math.abs(p[0]) - 9)); return [[`wing${k}`, 1 - f], [`wing2${k}`, f]]; };
  for (const [k, m] of [['L', 1], ['R', -1]]) {
    const skin = wingW(k); const X = (p) => [p[0] * m, p[1], p[2]];
    const at = (u, v) => {
      const g = Math.min(2, Math.floor(u * 3)); const s = u * 3 - g; const bow = 4 * s * (1 - s);
      const torn = 0.1 * Math.max(0, Math.sin(u * 61 + m)) ** 3 + 0.07 * Math.max(0, Math.sin(u * 37 + 2)) ** 2;
      const q = v * (1 - (0.24 * bow + torn * (bow > 0.05 ? 1 : 0)) * ss(0.35, 1, v));
      return X(add(lerp3(spline(FIN[g], q), spline(FIN[g + 1], q), s), [0, -1.1 * bow * q, 0]));
    };
    K.sheet(`membrane ${k}`, { nu: 90, nv: 26, at, thick: () => 0.16, out: [0, -1, 0.1], tris: 800, error: 0.03, colour: 0.6, ao: 0.4, skin, paint: ({ u, v, back }) => { const s = u * 3 - Math.floor(u * 3 - 1e-6); const bow = 4 * s * (1 - s); return { m: 'memb', s: (back ? 0.52 : 0.4) + 0.34 * bow * ss(0.12, 0.6, v) - 0.25 * ss(0.3, 0.05, v) - 0.3 * ss(0.93, 1, v) + 0.05 * Math.sin(v * 22 + u * 9) }; } });
    const bone = (name, pts, r0, r1, seg) => S.sweep(name, { pts: pts.map(X), seg, sides: 6, caps: false, up: [0, -1, 0], width: (t) => mix(r0, r1, t) * (1 + 0.18 * Math.exp(-((((t % 0.34) - 0.17) / 0.05) ** 2))), ao: 0.4, paint: ({ top }) => ({ m: 'horn', s: 0.6 + 0.25 * top }), skin });
    bone(`wing arm ${k}`, [[3.0, 2.6, 26.4], [5.0, 4.8, 28.4], [7.8, 6.2, 31.8], [10.6, 7.0, 35.2]], 1.25, 0.75, 9);
    bone(`finger a ${k}`, [...FIN[0], [22.4, 9.2, 24.6]], 0.62, 0.05, 14); bone(`finger b ${k}`, [...FIN[1], [17.4, 9.7, 19.6]], 0.5, 0.05, 11); bone(`finger c ${k}`, [...FIN[2], [12.0, 9.3, 18.0]], 0.46, 0.05, 11);
    S.sweep(`wing hook ${k}`, { pts: [[10.4, 7.0, 34.8], [10.3, 6.6, 36.6], [9.0, 6.2, 37.6], [7.6, 6.0, 37.3]].map(X), seg: 8, sides: 6, caps: false, up: [0, -1, 0], width: (t) => 0.8 * (1 - t) ** 0.7 + 0.02, ao: 0.3, paint: ({ top }) => ({ m: 'horn', s: 0.7 + 0.25 * top }), skin });
  }
}

function tail({ S }) {
  const w = (t) => chainW('tail', TAIL_JOINTS, 'body', t);
  S.sweep('tail', { pts: TAIL, seg: 40, sides: 8, up: [0, 0.5, 1], width: (t) => spline1(TAIL_R, t), bump: (t) => 0.05 * Math.sin(t * 90), ao: 0.5, paint: ({ t, top }) => ({ m: 'fur', s: 0.6 + 0.08 * Math.sin(t * 90) + 0.16 * top }), skin: (p, { t }) => w(t) });
  const e = TAIL[TAIL.length - 1]; const skin = () => [[`tail${TAIL_JOINTS}`, 1]];
  const paint = ({ side: x, top }) => ({ m: 'horn', s: 0.5 + 0.25 * top + 0.2 * Math.abs(x) });
  S.sweep('spade', { pts: [add(e, [-0.6, 0, 0]), add(e, [1.8, 0, 0.1]), add(e, [5.4, -0.2, 0.3])], seg: 7, sides: 6, round: 0.5, caps: false, up: [0, -1, 0], width: (t) => (t < 0.3 ? mix(0.5, 1.75, ss(0, 0.3, t)) : 1.75 * (1 - (t - 0.3) / 0.7)) + 0.02, thick: (t) => 0.5 * (1 - 0.8 * t), ao: 0.3, paint, skin });
  for (const m of [1, -1]) for (const [i, [x, z, L]] of [[0.6, 1.1, 2.1], [1.9, 0.9, 1.5]].entries()) S.sweep(`barb ${m}${i}`, { pts: [add(e, [x + 0.7, 0, z * 0.5 * m]), add(e, [x + 0.1, 0, (z + L * 0.45) * m]), add(e, [x - L * 0.7, 0, (z + L * 0.8) * m])], seg: 4, sides: 4, round: 0.6, caps: false, up: [0, -1, 0], width: (t) => 0.55 * (1 - t) + 0.02, thick: 0.28, ao: 0.3, paint, skin });
}

/** The greatsword, along +x in its own frame: the fist at 0, a cross guard, a slab of chipped and rusted iron. */
function greatsword({ S }) {
  const X = SWORD; const Z = across([-0.15, -0.72, 0.6], X); const Y = cross(Z, X);
  const place = placeAt(J.grip.R, [X, Y, Z]); const skin = () => [['sword', 1]]; const P = (p) => place.p(p);
  const L0 = 2.7; const L1 = 20.4; const W = 2.7;
  const f = field([1.6, -3.5, -1.3], [21.4, 3.5, 1.3], 0.17);
  const chips = [[5.2, 1, 0.5], [7.9, -1, 0.65], [10.4, 1, 0.4], [12.6, -1, 0.45], [13.6, 1, 0.75], [16.4, -1, 0.5], [9.2, -1, 0.3]];
  f.add({ d: (x, y, z) => { const ay = Math.abs(y); const w = Math.min(W, (L1 - x) * 0.62); return Math.max(Math.abs(z) - (0.72 - 0.24 * ay * (W / Math.max(w, 0.3)) ** 0.5), ay - w, L0 - x) * 0.8; }, lo: [2, -W, -1], hi: [L1, W, 1] });
  for (const [x, sd, r] of chips) f.sub(cone([x, sd * (W + 0.15), -1.2], [x + 0.3, sd * (W + 0.15), 1.2], r, r * 0.7), 0.08);
  f.warp([3, -2, -1], [16, 2, 1], (x, y) => -0.1 * ss(0.62, 0.42, Math.abs(y)) * ss(3, 4, x) * ss(15.5, 13.5, x));   // the fuller
  S.surface('sword blade', f, {
    tris: 700, crease: 0.5, ao: 0.3, error: 0.03, colour: 1.1, place, skin,
    paint: (p, n, { cav, ridge }) => {
      const r = Math.sin(p[0] * 1.3 + 2 * Math.sin(p[1] * 1.6)) + Math.sin(p[0] * 2.9 - p[1] * 2.2 + 1) * 0.7 + Math.sin(p[1] * 5 + p[0]) * 0.3;
      const edge = ss(0.45, 0.1, Math.min(W, (L1 - p[0]) * 0.62) - Math.abs(p[1]));
      return r > 0.55 && edge < 0.5 ? { m: 'rust', s: 0.55 - 0.5 * cav + 0.1 * r } : { m: 'blade', s: 0.46 + 0.36 * edge - 0.5 * cav + 0.25 * (ridge - 0.3) + (p[1] > 0 ? 0.1 : -0.06) };
    },
  });
  const br = ({ top, t }) => ({ m: 'brass', s: 0.5 + 0.25 * top + 0.1 * Math.sin(t * 40) });
  S.sweep('sword guard', { pts: [[2.2, -4.2, 0], [2.6, -2, 0], [2.7, 0, 0], [2.6, 2, 0], [2.2, 4.2, 0]].map(P), seg: 12, sides: 6, up: Z, width: (t) => 0.5 + 0.28 * (Math.abs(t - 0.5) > 0.42 ? 1 : 0) + 0.25 * Math.exp(-(((t - 0.5) / 0.1) ** 2)), ao: 0.4, paint: br, skin });
  for (const m of [1, -1]) S.sweep(`sword prong ${m}`, { pts: [[2.9, 0.9 * m, 0.2], [4.3, 1.4 * m, 0.55], [5.6, 1.3 * m, 0.55]].map(P), seg: 5, sides: 5, caps: false, up: Z, width: (t) => 0.42 * (1 - 0.8 * t), ao: 0.4, paint: br, skin });
  S.sweep('sword grip', { pts: [[2.4, 0, 0], [-2, 0, 0], [-7.0, 0, 0]].map(P), seg: 16, sides: 6, up: Z, width: () => 0.5, bump: (t, a) => 0.12 * Math.sin(t * 60 + a), ao: 0.5, paint: ({ t, a }) => ({ m: 'brass', s: 0.42 + 0.2 * Math.sin(t * 60 + a) }), skin });
  S.sweep('sword pommel', { pts: [[-6.6, 0, 0], [-7.6, 0, 0], [-8.4, 0, 0]].map(P), seg: 5, sides: 8, up: Z, width: (t) => 0.55 + 0.45 * Math.sin(Math.PI * t), ao: 0.3, paint: br, skin });
  // dark fire crawling off the blade
  const fire = (i, pts, w) => S.sweep(`sword fire ${i}`, { pts: pts.map(P), seg: 12, sides: 5, round: 0.5, caps: false, up: Z, width: (t) => 0.02 + w * Math.sin(Math.PI * clamp(0.04 + 0.96 * t ** 0.8)), thick: 0.24, ao: 0, occludes: false, paint: ({ side: x, t }) => (Math.abs(x) > 0.55 ? { m: 'rune', s: 0.34, glow: 0.25 } : { m: 'ink', s: 0.5 * t }), skin: (p, { t }) => [['sword', 1 - t], ['fire', t]] });
  fire(0, [[8.0, 2.2, 0.4], [8.4, 3.9, 0.8], [10.4, 4.8, 0.8], [12.0, 3.8, 0.6], [13.2, 5.0, 0.6]], 0.95); fire(1, [[12.8, 2.4, 0.3], [13.4, 3.9, 0.7], [15.2, 4.1, 0.6], [15.8, 5.4, 0.5]], 0.75);
  fire(2, [[15.0, -1.8, 0.4], [14.6, -3.6, 0.7], [12.4, -4.2, 0.7], [11.4, -5.4, 0.6]], 0.85); fire(3, [[9.8, -2.4, 0.3], [9.2, -3.9, 0.7], [7.4, -4.1, 0.6]], 0.7); fire(4, [[6.4, 1.8, 0.5], [7.4, 0.6, 1.0], [9.4, -0.2, 1.0], [10.6, -1.8, 0.9]], 0.42);
}

/** The katana: a black blade, its edge a line of fire. */
function katana({ S }) {
  const X = KATANA; const Z = across([-0.1, -0.7, 0.65], X); const Y = cross(Z, X);
  const place = placeAt(J.grip.L, [X, Y, Z]); const skin = () => [['katana', 1]]; const P = (p) => place.p(p);
  const line = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return P([2.2 + 17.4 * t, 1.5 * t * t - 0.4 * t, 0]); });
  S.sweep('katana blade', { pts: line, seg: 22, sides: 8, round: 0.35, caps: false, up: Z, width: (t) => 0.86 * (t < 0.9 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.9) / 0.1) ** 2))) + 0.02, thick: (t) => 0.24 * (1 - 0.4 * t), ao: 0.1, paint: ({ side: x }) => (x < -0.9 ? { m: 'rune', s: 0.62, glow: 0.6 } : { m: 'steel', s: x > 0.7 ? 0.42 : 0.18 }), skin });
  S.sweep('katana core', { pts: line.map((p) => add(p, mul(Y, -0.62))), seg: 20, sides: 4, caps: false, up: Z, width: (t) => 0.17 * (1 - 0.5 * t), thick: 0.24, ao: 0, paint: () => ({ m: 'rune', s: 0.74, glow: 0.6 }), skin });
  S.sweep('katana guard', { pts: [[1.9, 0, 0], [2.15, 0, 0], [2.4, 0, 0]].map(P), seg: 2, sides: 10, up: Z, width: () => 1.35, thick: 0.95, ao: 0.3, paint: () => ({ m: 'steel', s: 0.4 }), skin });
  S.sweep('katana hilt', { pts: [[2.0, 0, 0], [-2, 0, 0], [-5.6, -0.3, 0]].map(P), seg: 16, sides: 6, up: Z, width: () => 0.52, thick: 0.44, ao: 0.4, bump: (t, a) => 0.08 * Math.sin(t * 50 + a * 2), paint: ({ t, a }) => (Math.sin(t * 50 + a * 2) > 0.1 ? { m: 'red', s: 0.55 } : { m: 'ink', s: 0.7 }), skin });
}

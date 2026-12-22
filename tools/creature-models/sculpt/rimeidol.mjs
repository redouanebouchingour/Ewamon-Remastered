// Rimeidol (Ghost / Ice, the first of the masks, before Murmink and Velvetomb): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a low, wide, hunched little idol of frost in rags of periwinkle rime; hood and cloak are one broad bell that sweeps back and down from
// a big head thrust forward between its shoulders; two stubby horns of ice; deep in the hood a bone mask: slanted sockets of dark violet with a small pale
// glint in each, a slit of a nose, a row of blunt teeth, a crack down the brow; hands that are nearly all long pale claws hang from wide sleeves; the cloak
// parts in front over short thick legs set wide apart, a scalloped layer lies over it behind, and its hem frays into frost and flat torn strips. Off the hood two
// flat streamers blow back to its left and drip. The art leans into its walk; the model stands on its feet, facing -Y.
import { DEG, across, add, both, clamp, cone, cross, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline1, ss, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, shard, sideOf, skinBy, snap, strand } from './lib/kit.mjs';
import { claws } from './lib/kit2.mjs';
import { hair, ragged } from './shiveruff.mjs';

const RAMPS = {
  rime: [[0, '#3e3a78'], [0.16, '#5e5aa4'], [0.34, '#8486cc'], [0.5, '#a6ace4'], [0.68, '#c6cdf4'], [0.84, '#e2e6fc'], [1, '#fafcff']],
  deep: [[0, '#1e1a48'], [0.5, '#3c3880'], [1, '#6a6ac0']],
  claw: [[0, '#4c4890'], [0.35, '#8e98dc'], [0.7, '#ccd8f8'], [1, '#ffffff']],
  bone: [[0, '#5e4a50'], [0.25, '#ac968c'], [0.5, '#ecd2ba'], [0.78, '#ffecd4'], [1, '#fffaf0']],
  ink: [[0, '#28104a'], [0.5, '#482878'], [1, '#7a5cac']],
  light: [[0, '#4a86cc'], [0.5, '#86bcec'], [1, '#c8e6fc']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
/** A hand's own axes: x across it, y to the fingertips, z its back. */
const handOf = (o) => { const y = unit([o * 0.16, -0.62, -0.78]); const z = across([o * 0.25, -0.75, 0.6], y); return [cross(y, z), y, z]; };
export const HAND = Object.fromEntries(SIDES.map((s) => [s, handOf(sideOf(s))]));
/** How far the head, sculpted upright, is brought down and forward between the shoulders. */
const LOW = [0, -3.4, -6.4]; const low = placeAt(LOW, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
export const J = {
  body: [0, 1.0, 6.4], chest: [0, 0.6, 9.6], head: [0, -0.6, 13.6], hip: lr([5.4, 0.2, 6.6]), knee: lr([6.3, -1.0, 4.5]), ankle: lr([6.8, -0.2, 2.4]),
  shoulder: lr([7.4, -2.4, 12.2]), elbow: lr([11.4, -4.8, 11.4]), wrist: lr([12.4, -8.8, 12.4]), eye: lr([2.75, -9.75 + LOW[1], 25.0 + LOW[2]]), train: [0, 8.4, 7.4],
};
J.fing = Object.fromEntries(SIDES.map((s) => [s, add(J.wrist[s], mul(HAND[s][1], 1.9 * 1.02))]));
/** The streamers off the hood, each with three joints. */
export const BANDS = Object.fromEntries(Object.entries({
  a: [[2.4, 4.4, 31.6], [4.2, 8.4, 34.2], [7.6, 12.0, 35.6], [11.4, 14.4, 33.8], [14.4, 15.6, 31.6], [16.6, 15.8, 27.4]],
  b: [[5.6, 5.6, 26.4], [9.2, 8.6, 26.6], [12.8, 11.0, 27.4], [16.2, 12.6, 25.4], [17.4, 13.0, 21.0], [16.0, 13.0, 16.6], [17.0, 13.0, 13.8]],
}).map(([k, P]) => [k, P.map((p) => add(p, LOW))]));
export const BAND_AT = { a: [0, 2, 3], b: [0, 2, 4] };

const on = (j) => () => [[j, 1]];
const cloakW = (p) => { const c = ss(7.4, 11.6, p[2]); const t = ss(5.0, 9.6, p[1]) * ss(12, 6.5, p[2]); const s = p[0] > 0 ? 'L' : 'R'; const g = 0.3 * ss(6, 3, p[2]) * ss(2, 5, Math.abs(p[0])) * (1 - t); return [['chest', c], ['train', t * (1 - c)], [`leg${s}`, g * (1 - c)], ['body', Math.max(0, (1 - c) * (1 - t - g))]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(3331);
  cloak(S, R); feet(S); arms(S); hood(S, R); mask(S); bands(S, R); specks(S, R);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

/** Rime: the ramp by crease and light, a frost of paler flecks along the folds. */
const rime = (base = 0.62) => (p, n, { cav, ridge }) => ({ m: 'rime', s: base - 0.6 * cav + 0.42 * (ridge - 0.28) + 0.16 * n[2] - 0.12 * ss(0, -0.9, n[2]) + 0.15 * Math.sin(Math.atan2(p[0], p[1]) * 17 + 1.6 * Math.sin(p[2] * 0.6)) * (0.5 + 0.5 * Math.sin(p[2] * 0.9 + p[0])) });

function cloak(S, R) {
  const j = (a) => (R() * 2 - 1) * a; const ang = (x, y) => Math.atan2(x, -(y - 2.4));
  // what stands under it: a barrel of a body
  const t = field([-9.4, -8.6, 0.6], [9.4, 9.6, 16.4], 0.26); t.add(ell([6.6, 5.6, 5.4], [0, 0.4, 8.4]), 4); t.add(ell([6.0, 4.8, 3.6], [0, 0.0, 6.2]), 2); t.warp(t.lo, t.hi, (x, y, z) => 0.16 * Math.sin(z * 1.7 + 0.9 * Math.sin(x * 0.7)) * ss(0, -3, y));
  S.surface('trunk', t, { tris: 700, crease: 1.0, ao: 0.4, whole: true, skin: (p) => { const c = ss(8.4, 11.4, p[2]); return [['body', 1 - c], ['chest', c]]; }, paint: (p, n, q) => { const c = rime(0.5)(p, n, q); return { ...c, s: c.s - 0.1 * ss(7, 3, p[2]) }; } });
  // the bell: from the hood over sloping shoulders down and back to a hem wider than the head, a few broad folds and no gathers
  const f = field([-18.6, -12, 0.4], [18.6, 24.4, 19.4], 0.3); f.add(cone([0, -1.4, 12.0], [0, 2.2, 8.4], 6.6, 10.2), 5); f.add(cone([0, 2.2, 8.6], [0, 4.4, 3.4], 10.2, 12.2), 4); f.add(both(ell([4.6, 4.0, 3.4], [7.2, -1.2, 11.0])), 3); f.add(ell([9.6, 6.6, 5.0], [0, 9.6, 5.4]), 4);
  f.warp(f.lo, f.hi, (x, y, z) => { const a = ang(x, y); return (0.7 * Math.sin(a * 4 + 0.7) + 0.5 * Math.sin(a * 7 + 1.9 + 0.1 * z)) * ss(13, 5, z) * ss(-1, 4, y + 3); });
  // it does not end in a hem: long flat shreds start half-way down it, lie over one another and run out behind, the longest to its right, where the art lets two strips trail
  for (const [i, [deg, z, L, w, up]] of [[62, 6.4, 5.4, 1.7, 0.0], [76, 7.6, 7.6, 2.2, 0.1], [89, 6.2, 6.0, 1.8, 0.3], [102, 8.0, 9.0, 2.4, 0.1], [116, 6.4, 6.6, 2.0, 0.35], [130, 8.2, 10.0, 2.5, 0.15], [145, 6.6, 7.4, 2.0, 0.4], [159, 8.4, 9.4, 2.5, 0.1], [173, 6.6, 7.8, 2.1, 0.35], [187, 8.2, 10.4, 2.4, 0.15], [201, 6.8, 12.4, 2.3, 0.3], [215, 8.2, 9.4, 2.4, 0.1], [228, 6.8, 13.0, 2.2, 0.4], [242, 8.0, 8.8, 2.4, 0.1], [257, 6.4, 7.0, 2.0, 0.3], [271, 7.8, 8.2, 2.3, 0.1], [285, 6.4, 5.6, 1.8, 0.2], [298, 7.0, 5.6, 1.8, 0.0]].entries()) { const a = deg * DEG + j(0.03); const d = [Math.sin(a), -Math.cos(a)]; const rad = mix(12.0, 10.4, ss(3, 9, z)); const p = [d[0] * rad, 4.4 + d[1] * rad * 0.94, z]; const o = [d[0] * 0.62, d[1] * 0.62 + 0.26]; f.add(hair([p, add(p, [o[0] * L * 0.3, o[1] * L * 0.3, -0.4 * Math.min(L, 9)]), add(p, [o[0] * L * 0.72, o[1] * L * 0.72, Math.max(1.5 - z, -0.62 * L) + up]), add(p, [o[0] * L, o[1] * L, Math.max(1.6 - z, -0.62 * L) + up * 4.5 + (i % 3) * 0.3])], w, unit([d[0] * 0.7, d[1] * 0.7, 0.8]), 3.2, 0.7), 0.7); }
  const hem = (x, y) => { const a = ang(x, y); return 3.4 + 2.6 * ragged(a, 13, 0.7) + 1.0 * ragged(a, 29, 2.2); }; f.and({ d: (x, y, z) => { const r = Math.hypot(x, y - 4.6); return (hem(x, y) - z - 5 * ss(11.2, 13, r)) * 0.6; } }, 0.15);
  // parted in front: open from under the chin, the two edges falling away over the legs
  const gap = (z) => mix(9.6, 2.6, ss(2, 12.4, z)) + 0.35 * Math.sin(z * 1.9); f.sub({ lo: [-13, -13, 0], hi: [13, 1.6, 13.4], d: (x, y, z) => Math.max(Math.abs(x) - gap(z), z - 12.8 + 0.12 * Math.abs(x), y + 1.2) * 0.8 }, 0.3);
  f.sub(cone([0, 2.4, 6.4], [0, 4.2, -1], 8.2, 10.8), 0.4);
  S.surface('cloak', f, { tris: 5000, crease: 1.1, ao: 0.4, error: 0.03, colour: 1.0, whole: true, skin: cloakW, paint: (p, n, q) => { const a = ang(p[0], p[1]); const r = Math.hypot(p[0], p[1] - 4.6); if (n[0] * p[0] + n[1] * (p[1] - 3) < -0.25 && n[2] < 0.5 && r < 11.6) return { m: 'deep', s: 0.34 }; const c = rime(0.6)(p, n, q); return { ...c, s: c.s + 0.17 * Math.sin(a * 15 + 0.3 * p[2] + 1.2 * Math.sin(p[2] * 0.5)) * ss(14, 9, p[2]) + 0.24 * ss(12, 18, r) }; } });
  // over it a shorter layer, its edge in uneven scallops, open in front like the rest
  const g = field([-15, -10, 4.6], [15, 17, 20.4], 0.27); let i = 0; for (let z = 0; z < g.n[2]; z++) for (let y = 0; y < g.n[1]; y++) for (let x = 0; x < g.n[0]; x++, i++) g.v[i] = f.at(g.lo[0] + x * g.h, g.lo[1] + y * g.h, g.lo[2] + z * g.h) - 0.5;
  const lap = (x, y) => { const a = ang(x, y); const u = a * 3.6 + 0.5 * Math.sin(a * 2.3 + 1); const k = Math.floor(u / Math.PI); return 9.6 - (2.2 + 1.1 * Math.sin(k * 5.1)) * Math.abs(Math.sin(u)) ** 0.75 + 0.6 * Math.cos(a) - 1.3 * ragged(a, 23, 1); };
  g.and({ d: (x, y, z) => (lap(x, y) - z) * 0.6 }, 0.1);
  S.surface('lap', g, { tris: 2300, crease: 0.9, ao: 0.35, error: 0.028, whole: true, keep: (p) => f.at(...p) > 0.12, skin: cloakW, paint: (p, n, q) => { const c = rime(0.7)(p, n, q); return { ...c, s: c.s + 0.18 * ss(1.8, 0.2, p[2] - lap(p[0], p[1])) + 0.13 * Math.sin(ang(p[0], p[1]) * 17 + p[2] * 0.5) }; } });
  // a little ice at the throat
  for (const [k, [x, L]] of [[0, 3.0], [1.5, 2.3], [-1.4, 2.5], [-2.8, 1.7], [2.9, 1.9]].entries()) shard(S, `drip ${k}`, { at: [x, -6.6 + 0.12 * x * x, 11.6], dir: [x * 0.08, -0.2, -1], out: [0, -1, 0], L, W: 0.7, flat: 0.7, n: 5, m: 'claw', ao: 0.3, skin: on('chest') }, R);
}

function feet(S) {
  for (const s of SIDES) {
    const [ax, ay, az] = J.ankle[s]; const o = sideOf(s); const t = o * 14 * DEG; const q = (x, y, z) => [ax + x * Math.cos(t) - y * Math.sin(t), ay + x * Math.sin(t) + y * Math.cos(t), z]; const f = field([ax - 5.4, ay - 7.2, -0.3], [ax + 5.4, ay + 5, 11], 0.19);
    f.add(cone(J.hip[s], J.knee[s], 3.3, 3.2), 2); f.add(cone(J.knee[s], J.ankle[s], 3.2, 2.8), 0.8); f.add(ell([3.2, 3.3, 2.1], q(0, -1.2, 1.8)), 0.8); for (const x of [-1.95, 0, 1.95]) f.add(ell([1.15, 1.7, 1.2], q(x, -3.9 + 0.12 * x * x, 1.2)), 0.16); f.sub(rbox([20, 20, 3], [0, 0, -3], 0.05), 0.2);
    S.surface(`foot ${s}`, f, { tris: 700, crease: 0.6, ao: 0.4, whole: true, skin: (p) => { const w = ss(az + 1.2, az - 0.6, p[2]); const u = ss(3.6, 5.4, p[2]); return [[`leg${s}`, u * (1 - w)], [`shin${s}`, (1 - u) * (1 - w)], [`foot${s}`, w]]; }, paint: (p, n, i) => { const c = rime(0.6)(p, n, i); return { ...c, s: c.s + 0.24 * ss(-3.0, -4.6, p[1] - ay) }; } });
  }
}

/** Wide sleeves torn at the cuff, and hands that are nearly all claw. */
function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [sh, el, wr] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const lo = [Math.min(sh[0], wr[0]) - 4.6, -14.6, 2.6]; const f = field(lo, [Math.max(sh[0], wr[0]) + 4.6, 3.4, 17], 0.2); const d = unit([wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]]);
    f.add(cone(sh, el, 3.2, 2.7)); f.add(cone(el, lerp3(el, wr, 0.82), 2.6, 3.0), 0.8);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const x = across([1, 0, 0], d); const y = cross(d, x); const rd = add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); const r = add(lerp3(el, wr, 0.5), mul(rd, 2.2)); const down = 1 + 0.9 * Math.max(0, -rd[2]); f.add(hair([r, add(add(r, mul(d, 1.6)), mul(rd, 0.5)), add(add(r, mul(d, 3.0)), add(mul(rd, 0.7), [0, 0, -1.3 * down + 0.6]))], 1.15, rd, 1.6, 0.8), 0.4); }
    f.sub(cone(lerp3(el, wr, 0.72), add(wr, mul(d, 3)), 1.9, 2.8), 0.2);
    const skin = skinBy([['chest', ell([2.6, 2.6, 2.6], add(sh, [-o * 2.4, 0.8, 0.6]))], [`arm${s}`, cone(sh, el, 2.4, 2.2)], [`fore${s}`, cone(el, wr, 2.4, 2.6)]], 1.8);
    S.surface(`sleeve ${s}`, f, { tris: 1300, crease: 0.7, ao: 0.4, whole: true, skin, paint: (p, n, q) => (q.cav > 0.55 && p[1] < el[1] - 1 ? { m: 'deep', s: 0.35 } : rime(0.7)(p, n, q)) });
    claws(S, s, { at: wr, A: HAND[s], k: 1.02, thumb: -o, m: 'rime', n: 4, L: 2.2, curl: 0.35, r: 0.66, spread: 0.24, tone: 0.66, tris: 760 });
    // the claws proper: icicles three times as long as the kit's
    const A = HAND[s]; const q = (x, y, z) => add(wr, mul(add(add(mul(A[0], x), mul(A[1], y)), mul(A[2], z)), 1.02));
    for (const [i, x] of [-1.35, -0.45, 0.45, 1.35].entries()) { const L = [4.4, 5.6, 5.4, 4.2][i]; const a = q(x * 1.02, 3.4, -0.2); S.sweep(`long claw ${s}${i}`, { pts: [a, q(x * 1.25, 3.4 + L * 0.45, 0.1), q(x * 1.32, 3.4 + L * 0.8, -0.7), q(x * 1.2, 3.4 + L, -1.8)], seg: 7, sides: 6, up: A[2], caps: false, whole: true, ao: 0.15, width: (t) => 0.62 * (1 - t ** 1.7) + 0.02, paint: ({ t, top, side: e }) => ({ m: 'claw', s: 0.42 + 0.46 * t + 0.16 * top - 0.14 * Math.abs(e) }), skin: on(`fing${s}`) }); }
  }
}

function hood(S, R) {
  const f = field([-12, -11, 14.6], [12, 17.4, 40.8], 0.24);
  f.add(ell([9.2, 8.4, 8.0], [0, 0.6, 25.6])); f.add(ell([8.0, 7.0, 4.6], [0, 0.4, 20.2]), 2.6); f.add(cone([0, 4.0, 27], [0, 11.6, 21.6], 6.2, 2.4), 2.6);   // the shroud running out behind
  f.sub(ell([6.7, 6.2, 7.0], [0, -9.8, 24.4]), 0.7);
  // two stub horns of ice, their roots swept into the brow
  for (const o of [1, -1]) { f.add(hair([[o * 4.4, -2.4, 30.6], [o * 6.2, -2.8, 34.0], [o * 6.8, -2.4, 37.2], [o * 6.4, -1.6, 40.2]], 2.3, [0, -1, 0], 1.15, 0.75), 0.9); f.add(hair([[o * 6.6, -1.4, 29.4], [o * 8.8, -1.2, 32.0], [o * 9.4, -0.8, 34.4]], 1.4, [0, -1, 0], 1.3, 0.8), 0.6); }
  // the rim over the brow in torn points, the cloth behind in long shreds
  for (const [x, L] of [[0, 2.0], [2.3, 2.6], [-2.4, 2.4], [4.4, 2.2], [-4.4, 2.6]]) f.add(hair([[x, -5.2 + 0.1 * Math.abs(x), 31.6 - 0.09 * x * x], [x * 1.02, -6.6 + 0.1 * Math.abs(x), 30.8 - 0.09 * x * x], [x * 1.05, -7.2 + 0.1 * Math.abs(x), 31.4 - 0.09 * x * x - L]], 1.35, [0, -1, 0.3], 1.8, 0.8), 0.5);
  for (let i = 0; i < 13; i++) { const a = mix(0.62, 2 * Math.PI - 0.62, (i + 0.5) / 13); const d = [Math.sin(a), -Math.cos(a)]; const bk = ss(0.1, 1, d[1]); const r = [d[0] * 7.6, 0.6 + d[1] * 7.0, 20.4 + 1.2 * bk]; const L = 4.4 + 1.6 * R() + 2.6 * bk; f.add(hair([r, add(r, [d[0] * L * 0.3, d[1] * L * 0.42, -L * 0.42]), add(r, [d[0] * L * 0.5, d[1] * L * 0.85, -L * 0.72])], 1.7, unit([d[0], d[1], 0.4]), 2.0, 0.85), 0.6); }
  f.warp(f.lo, f.hi, (x, y, z) => 0.2 * Math.sin(Math.atan2(x, z - 21) * 8 + 0.5 * y) * ss(-1, 5, y) + 0.06 * Math.sin(x * 2.4 + z * 1.9));
  S.surface('hood', f, {
    place: low,    tris: 4200, crease: 1.0, ao: 0.42, error: 0.028, colour: 1.0, whole: true, skin: on('head'),
    paint: (p, n, q) => { const c = rime(0.66)(p, n, q); const deep = p[1] < -1.6 && Math.hypot(p[0] / 6.4, (p[2] - 24.4) / 6.8) < 1 && n[1] < 0.35; const horn = ss(33, 37, p[2]); return deep ? { m: 'deep', s: 0.28 - 0.1 * ss(-7, -4, p[1]) } : { ...c, s: c.s + 0.22 * horn + 0.08 * Math.sin(Math.atan2(p[0], p[2] - 21) * 8 + 0.5 * p[1]) * ss(0, 5, p[1]) }; },
  });
}

/** The mask of bone: a wide brow, slanted sockets, a slit nose, blunt teeth, one crack. The lights in it are its eyes. */
function mask(S) {
  const f = field([-7.2, -11.6, 15.6], [7.2, -2, 33], 0.17); const hd = on('head');
  f.add(ell([6.2, 3.6, 5.0], [0, -6.6, 26.2])); f.add(both(ell([2.3, 2.1, 1.9], [4.1, -7.0, 23.2])), 1.2); f.add(ell([3.5, 2.6, 3.4], [0, -6.8, 20.8]), 1.3); f.add(rbox([2.7, 1.6, 1.4], [0, -7.9, 19.2], 0.8), 0.8);
  f.add(both(cone([1.5, -9.6, 26.6], [4.9, -8.6, 28.0], 0.7, 0.8)), 0.7);                     // the brow's ridge
  const sock = (o) => { const c = Math.cos(o * 30 * DEG); const s = Math.sin(o * 30 * DEG); return ell([2.5, 2.1, 1.6], [o * 2.95, -10.2, 24.9], [[c, 0, s], [0, 1, 0], [-s, 0, c]]); }; f.sub([sock(1), sock(-1)], 0.18);
  f.sub([...[[-0.42, 22.9, 0.3], [-0.3, 22.3, 0.36], [0.05, 21.8, 0.36], [0.4, 22.4, 0.28]].map(([x, z, w]) => cone([x, -13, z], [x, -8.9, z], w, w))], 0.08);
  for (const x of [-2.1, -1.05, 0, 1.05, 2.1]) f.sub(rbox([0.13, 2.4, 1.15], [x, -10.2 + 0.1 * x * x, 18.3], 0.1), 0.1);
  S.surface('mask', f, { place: low, tris: 2900, crease: 0.55, ao: 0.3, error: 0.018, colour: 1.8, whole: true, keep: (p) => p[1] < -4.4, skin: hd, paint: (p, n, { cav }) => { const inSock = [1, -1].some((o) => sock(o).d(...p) < 0.16); const nose = Math.abs(p[0]) < 0.9 && p[2] > 21.3 && p[2] < 23.4 && cav > 0.3; const gap = p[2] < 19.7 && cav > 0.35; return inSock ? { m: 'ink', s: 0.2 + 0.24 * ss(26.2, 23.4, p[2]) } : nose ? { m: 'ink', s: 0.2 } : { m: 'bone', s: (gap ? 0.25 : 0.86) - 0.5 * cav + 0.12 * n[2] - 0.24 * ss(20.5, 18, p[2]) - 0.2 * ss(4.4, 6.2, Math.abs(p[0])) }; } });
  const at = (x, z) => snap(f, [x, -10.2, z], 0); decal(S, 'crack', f, { pts: [at(0.7, 31.6), at(1.5, 30.6), at(1.0, 29.9), at(2.1, 29.0), at(1.8, 28.3), at(2.5, 27.4)], w: (t) => 0.26 * (1 - 0.8 * t), seg: 10, across: 1, line: true, m: 'ink', s: 0.4, lift: 0.04, ao: 0, place: low, skin: hd });
  // the lights: a sliver when it looks, a dash when it shuts them, an arch when it is pleased
  const look = process.argv[1]?.endsWith('look.mjs');
  for (const s of SIDES) {
    const o = sideOf(s); const c = J.eye[s]; const bar = (nm, joint, pts, w) => S.sweep(`${nm} ${s}`, { pts: pts.map(([x, z]) => [c[0] + o * x, c[1] + 0.06 * Math.abs(x), c[2] + z]), seg: 9, sides: 6, up: [0, -1, 0], width: (t) => w * Math.sin(Math.PI * (0.12 + 0.76 * t)) ** 0.6, thick: 0.28, ao: 0, occludes: false, paint: ({ top }) => ({ m: 'light', s: 0.5 + 0.2 * top, glow: 0.3 }), skin: on(joint) });
{ const g = field(add(c, [-1, -0.9, -1.1]), add(c, [1, 0.9, 1.1]), 0.1); g.add(ell([0.34, 0.3, 0.58], c)); S.surface(`glint ${s}`, g, { tris: 110, ao: 0, occludes: false, skin: on(`eye${s}`), paint: (p) => ({ m: 'light', s: 0.42 + 0.3 * ss(0.4, 0, Math.hypot(p[0] - c[0], p[2] - c[2])), glow: 0.16 }) }); } if (look) continue;
    bar('shut', `shut${s}`, [[-0.9, -0.42], [-0.3, -0.2], [0.35, 0.05], [1.0, 0.36]], 0.15); bar('happy', `happy${s}`, [[-1.0, -0.6], [-0.5, 0.2], [0.05, 0.5], [0.6, 0.34], [1.15, -0.2]], 0.2);
  }
}

/** Flat bands of rime: `W` half wide, a dark edge and a pale crown, dripping where they hang. */
function bands(S, R) {
  const band = (k, parent, { W, up, T = 0.42, taper = 0.75, seg = 34, tone = 0, reach = 0.96 }) => { const pts = BANDS[k]; S.sweep(`band ${k}`, { pts, seg, sides: 8, up, round: 0.7, ao: 0.35, caps: false, whole: true, width: (t) => W * (0.6 + 0.4 * ss(0, 0.2, t)) * (1 - ss(taper, 1, t) ** 1.5 * 0.97), thick: (t) => T * (1 - 0.8 * ss(0.85, 1, t)), bump: (t, a) => 0.08 * Math.sin(t * 40 + a), paint: ({ t, side: x, top }) => ({ m: 'rime', s: 0.62 + tone + 0.16 * top - 0.3 * Math.abs(x) ** 3 + 0.12 * Math.sin(t * 13 + 1.5 * x) + 0.16 * ss(0.6, 1, t) }), skin: (p, { t }) => chainW(k, 3, parent, t, reach) }); };
  band('a', 'head', { W: 2.1, T: 0.26, taper: 0.86, up: (t) => [0.1 + 0.5 * Math.sin(t * 7), -1, 0.5 + 0.6 * Math.sin(t * 9 + 1)] }); band('b', 'head', { W: 1.9, T: 0.26, taper: 0.86, up: (t) => [0.3 + 0.5 * Math.sin(t * 8 + 2), -1, 0.3 + 0.5 * Math.sin(t * 7)] });
  // drips along the streamers, on their own last joints
  for (const [k, list] of [['a', [[0.52, 2.6], [0.66, 3.4], [0.8, 2.6]]], ['b', [[0.55, 2.2], [0.7, 2.6]]]]) for (const [i, [t, L]] of list.entries()) { const c = [0, 1, 2].map((q) => spline1(BANDS[k].map((p) => p[q]), t)); strand(S, `drip ${k}${i}`, { pts: [add(c, [0, 0, 0.2]), add(c, [0.2, 0.1, -0.5 * L - 0.6]), add(c, [0.4 + (R() - 0.5), 0.1, -L - 1])], out: [0.2, -1, 0.2], W: 0.7, seg: 5, m: 'rime', base: 0.6, tipS: 0.86, head: 0.9, full: 0.2, thick: 0.6, ao: 0.2, skin: () => chainW(k, 3, 'head', t, 0.96) }); }
}

/** Frost in the air behind it, two loose clouds of small crystals. */
function specks(S, R) {
  for (const [k, list] of [['speckL', [[18.6, 11, 28.4, 0.9], [20.4, 10, 22.8, 0.6], [15.4, 8, 15.0, 0.7], [17.0, 12, 8.4, 0.8], [19.6, 13, 5.0, 0.5]]], ['speckR', [[-13.4, 12, 13.0, 0.7], [-16.4, 11, 11.0, 0.5], [-17.6, 15, 6.8, 0.6], [-11.4, 20, 5.0, 0.8]]]]) for (const [i, [x, y, z, r]] of list.entries()) shard(S, `${k} ${i}`, { at: [x, y, z - r * 1.3], dir: [0.15 * (R() - 0.5), 0, 1], out: [0, -1, 0], L: r * 2.6, W: r, flat: 0.75, n: 5, m: 'claw', girdle: 0.5, neck: 0.8, tone: 0.1, ao: 0, skin: on(k) }, R);
}

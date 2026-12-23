// Craterhulk (Rock / Psychic, what Meteorb grows into): a golem put together from fallen moons. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: boulders of dark warm grey, cratered, pale on their lips; a dome of a head sunk between the shoulders, slanting aqua eyes in the dark slot between the dome
// and a block of a jaw; a barrel of a chest with a round window in it, framed by a ring of blocks, and in the teal deep a bright five-pointed star, the same again on
// its back; shoulders like moons; short upper arms, huge egg-shaped forearms that are its fists, a band of lava round each with round stones afloat in it, blunt
// knuckles below; short thick legs of piled stones, big round feet with a crater on the toe; three pebbles beside either shoulder, strung on arcs of aqua light.
// The stance is the game's: facing -Y, feet apart, the fists hanging.
//
// Its rock is Meteorb's (`moonrock`). The left limbs are built once and mirrored.
import { DEG, across, add, both, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { lr, on } from './darkone.mjs';
import { SIDES, kit, sideOf } from './lib/kit.mjs';
import { RAMPS as BASE, lumps, moonrock } from './meteorb.mjs';

const RAMPS = {
  ...BASE,
  rock: [[0, '#0f0c10'], [0.16, '#231d22'], [0.32, '#3c3339'], [0.48, '#574b50'], [0.64, '#776869'], [0.8, '#9a8880'], [1, '#c8b6a6']],
  deep: [[0, '#04100f'], [0.35, '#0d3a38'], [0.7, '#1f7a6e'], [1, '#48c4aa']],
  lava: [[0, '#7a0e0a'], [0.3, '#d8300e'], [0.55, '#ff6a14'], [0.8, '#ffa02c'], [1, '#ffd876']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const J = {
  body: [0, 0.6, 14.4], chest: [0, 0.6, 18.4], head: [0, -0.8, 28.6], coreF: [0, -6.0, 20.8], coreB: [0, 7.0, 23.0],
  hip: lr([5.2, 0.8, 13.0]), knee: lr([6.8, -1.2, 8.4]), ankle: lr([7.4, 0.2, 3.6]), shoulder: lr([11.6, 0.6, 27.2]), elbow: lr([14.0, 0.8, 20.8]), wrist: lr([16.0, -1.4, 13.6]), orbit: lr([13.4, 1.6, 29.2]),
};
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit([-o * 0.36, 0.93, 0]); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const t = o * 22 * DEG; return [s, { at: [o * 2.7, -7.3, 31.55], axes: [add(mul(x0, Math.cos(t)), mul(z0, Math.sin(t))), y, add(mul(z0, Math.cos(t)), mul(x0, -Math.sin(t)))] }]; }));
const MIRROR = placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]);
/** A stone of the left side and its mirror image: build(name, joint, place). */
const twice = (fn) => { fn('L', {}); fn('R', { place: MIRROR, lit: MIRROR.n }); };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS);
  trunk(S, K); head(S); arms(S); legs(S); orbits(S);
  return S.finish({ aoGain: 0.62, lift: 0.12, cull: 0.003 });
}
const box = (c, r) => field(sub(c, [r, r, r]), add(c, [r, r, r]), 0.32);

const trunkW = (p) => { const k = ss(14.2, 18.4, p[2]); return [['body', 1 - k], ['chest', k]]; };
function trunk(S, K) {
  const f = field([-12.6, -10.4, 9.6], [12.6, 11.4, 33], 0.34); f.add(ell([9.4, 7.2, 8.0], [0, 0.6, 22.0])); f.add(ell([6.4, 5.4, 4.2], [0, 0.8, 14.2]), 1.0); f.add(both(ell([3.4, 3.6, 3.0], [4.4, 0.2, 12.6])), 0.3);
  f.add(both(ell([3.9, 3.6, 3.2], [6.0, 0.2, 28.4])), 0.35); f.add(both(ell([2.8, 2.4, 2.2], [3.4, -4.2, 28.0])), 0.3); f.add(both(ell([3.0, 2.8, 2.6], [4.6, 1.8, 30.0])), 0.4);
  // the two windows, each in a ring of blocks
  const RINGS = [[J.coreF, unit([0, -1, 0.1]), 5.6, 9, 0.2], [J.coreB, unit([0, 1, 0.12]), 5.3, 10, 0]];
  for (const [c, n, r, count, turn] of RINGS) { const X = [1, 0, 0]; const Z = across([0, 0, 1], n); const at = (q) => { const v = sub(q, c); return [dot(v, X), dot(v, n), dot(v, Z)]; }; const lo = sub(c, [9, 9, 9]); const hi = add(c, [9, 9, 9]);
    f.add({ lo, hi, d: (x, y, z) => { const [a, b, d] = at([x, y, z]); return Math.hypot(Math.hypot(a, d) - r - 0.9, (b + 0.4) * 0.8) - 1.75; } }, 0.35);
    f.sub({ lo, hi, d: (x, y, z) => { const [a, b, d] = at([x, y, z]); const q = (Math.atan2(a, d) / (Math.PI * 2)) * count + turn + 0.12 * Math.sin(count * 3 + Math.round((Math.atan2(a, d) / (Math.PI * 2)) * count) * 2.7); const g = Math.abs(q - Math.round(q)) * ((Math.PI * 2 * (r + 0.9)) / count); return Math.max(g - 0.24, -(b + 0.1), b - 2.6, r + 0.2 - Math.hypot(a, d), Math.hypot(a, d) - r - 3.4); } }, 0.3);
    f.sub(ell([r - 0.35, 3.6, r - 0.35], add(c, mul(n, 0.2)), [X, n, Z]), 0.2); }
  const inBowl = (p) => { for (const [c, n, r] of RINGS) { const v = sub(p, c); const b = dot(v, n); const q = Math.hypot(v[0], dot(v, across([0, 0, 1], n))); if (q < r - 0.15 && b < 0.9 && b > -4.4) return [q / r, v]; } return null; };
  const m = (x, y, z) => [x, y, z]; moonrock(S, 'trunk', f, { chip: 0.42, c: 5.2, seed: 7, tris: 5600, skin: trunkW, grain: 0.12, tone: 0.1, pits: [[m(-6.6, -3.2, 28.8), 0.8, 0.5], [m(8.9, -1.6, 19.6), 1.3, 0.6], [m(-8.8, 1.0, 20.2), 1.2, 0.6], [m(6.6, 5.6, 17.0), 1.1, 0.6], [m(-6.0, 6.0, 16.4), 1.3, 0.6]], mine: (p) => { const q = inBowl(p); return q ? { m: 'deep', s: 0.86 - 0.86 * ss(0.35, 1.0, q[0]) + 0.04 * lumps(p, 1.4), glow: 0.16 * ss(0.95, 0.3, q[0]) } : null; } });
  for (const [nm, c, n, r] of [['coreF', J.coreF, unit([0, -1, 0.1]), 4.2], ['coreB', J.coreB, unit([0, 1, 0.12]), 4.0]]) K.star(nm, { at: add(c, mul(n, -0.9)), out: n, up: across([0, 0, 1], n), r, inner: 0.52, points: 5, h: 1.0, m: 'aqua', s: 0.92, lo: 0.2, glow: 0.36, ao: 0, skin: on(nm) });
}

function head(S) {
  const f = field([-8, -10.6, 25.6], [8, 6.4, 41.2], 0.28); f.add(ell([6.7, 6.4, 6.4], [0, -1.4, 34.0])); f.add(rbox([4.0, 2.7, 2.3], [0, -4.5, 28.4], 0.9), 0.3); f.add(ell([5.6, 4.6, 3.2], [0, -1.6, 29.4]), 0.5);
  f.add(both(cone([1.2, -7.0, 33.5], [5.4, -4.7, 34.9], 0.75, 1.0)), 0.7);                                                       // the brow
  f.sub({ lo: [-7, -10, 29.6], hi: [7, -2.4, 34.6], d: (x, y, z) => { const a = Math.abs(x); return Math.max(Math.abs(z - 31.7 - 0.26 * a + 0.3) - 1.2 + 0.05 * a, y + 5.4 - 0.12 * a * a * 0.8, a - 5.9); } }, 0.3);
  const C = [0, -1.4, 34.0]; const at = (d, r = 6.5) => add(C, mul(unit(d), r));
  moonrock(S, 'head', f, { chip: 0.5, c: 5.4, seed: 3, tris: 3300, skin: on('head'), grain: 0.12, tone: 0.12, pits: [[at([0.1, -0.62, 0.86]), 2.0, 1.0], [at([-0.62, -0.62, 0.55]), 1.05, 0.6], [at([0.78, -0.36, 0.42]), 0.9, 0.5], [at([0.1, 0.62, 0.8]), 1.8, 0.9], [at([-0.66, 0.6, 0.4]), 0.95, 0.5]], mine: (p) => { const a = Math.abs(p[0]); return p[1] < -3.4 && a < 5.8 && Math.abs(p[2] - 31.4 - 0.26 * a) < 1.35 && p[1] > -7.9 + 0.1 * a * a ? { m: 'ink', s: 0.16 } : null; } });
  for (const s of SIDES) {
    const o = sideOf(s); const E = EYES[s]; const e = field([-2.6, -1.0, -1.8], [2.6, 1.0, 1.8], 0.13); e.add(ell([2.05, 0.7, 1.35], [0, 0, -0.1])); e.and({ d: (x, y, z) => z - 0.62 - 0.06 * o * x }, 0.08);
    S.surface(`eye ${s}`, e, { tris: 260, ao: 0, occludes: false, colour: 1.4, place: placeAt(add(E.at, mul(E.axes[1], 0.75)), E.axes), skin: on(`eye${s}`), paint: (p) => { const r = Math.hypot(p[0] / 2, (p[2] + 0.2) / 1.2); return { m: 'aqua', s: 0.92 - 0.4 * ss(0.3, 1, r), glow: 0.42 }; } });
  }
}

function arms(S) {
  twice((s, o) => {
    const c = [12.4, 0.6, 27.6]; const f = box(c, 6.6); f.add(ell([5.3, 5.0, 5.1], c)); f.add(ell([3.6, 3.4, 3.0], [10.2, -0.2, 30.4]), 0.8);
    const at = (d, r = 5.1) => add(c, mul(unit(d), r)); moonrock(S, `shoulder ${s}`, f, { ...o, chip: 0.5, c: 5.2, seed: 9, tris: 1300, skin: on(`arm${s}`), tone: 0.12, grain: 0.12, pits: [[at([0.12, -0.8, 0.62]), 1.75, 0.95], [at([-0.46, -0.9, -0.2]), 1.15, 0.65], [at([0.95, -0.1, 0.35]), 1.5, 0.8], [at([0.1, 0.86, 0.5]), 1.9, 0.95], [at([-0.5, 0.86, -0.1]), 1.2, 0.65]] });
    const u = field([9.6, -3.6, 17], [18, 5, 26], 0.32); u.add(ell([3.0, 2.9, 2.5], [13.4, 0.7, 22.8])); u.add(ell([2.7, 2.7, 2.3], [14.2, 0.8, 20.4]), 0.25); moonrock(S, `upper arm ${s}`, u, { ...o, chip: 0.6, c: 3.8, seed: 4, tris: 460, skin: (p) => { const k = ss(21.6, 20.6, p[2]); return [[`arm${s}`, 1 - k], [`fore${s}`, k]]; }, tone: 0.05 });
    // the forearm that is a fist: an egg of rock, a band cut out of its shell round the lower half, lava in it
    const g = [15.6, -0.8, 13.2]; const r = [4.9, 4.8, 7.0]; const egg = ell(r, g); const band = (x, y, z) => { const a = Math.atan2(x - g[0], -(y - g[1])); return Math.max(z - 14.9 - 0.7 * Math.sin(a * 2 + 0.6) - 0.35 * Math.sin(a * 5), 9.2 + 0.6 * Math.sin(a * 3 + 1) + 0.3 * Math.sin(a * 7) - z); }; const F = on(`fore${s}`);
    const on2 = (deg, z, k = 0) => { const d = [Math.sin(deg * DEG), -Math.cos(deg * DEG)]; const h = Math.sqrt(Math.max(0, 1 - ((z - g[2]) / r[2]) ** 2)); return [g[0] + d[0] * (r[0] * h + k), g[1] + d[1] * (r[1] * h + k), z]; };
    const FLOES = [[-24, 13.0, 1.75], [26, 11.4, 2.05], [70, 13.2, 1.65], [112, 11.4, 1.95], [156, 13.0, 1.7], [198, 11.3, 1.95], [240, 13.0, 1.7], [286, 11.4, 1.9], [-20, 9.9, 0.9], [72, 9.9, 1.0], [152, 9.8, 0.9], [244, 9.9, 0.95], [24, 14.6, 0.7], [112, 14.6, 0.7], [200, 14.6, 0.7]].map(([a, z, k]) => [on2(a, z, -0.3), k]);
    // round stones afloat in the lava: what is left of the shell between the veins (below 0: vein)
    const net = (p, b) => { let m = 9; for (const [q, k] of FLOES) m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1], (p[2] - q[2]) * 0.92) - k); return Math.max(b, -m); };
    const e = field([9.4, -7, 4.6], [21.8, 5.4, 21.6], 0.24); e.add(egg); e.add(ell([4.0, 3.9, 2.8], [15.3, -0.2, 17.8]), 1.0); e.sub({ lo: e.lo, hi: e.hi, d: (x, y, z) => { if (egg.d(x, y, z) < -2.4) return 2; const b = band(x, y, z); return b > 1.4 ? b : Math.max(net([x, y, z], b), -(egg.d(x, y, z) + 0.95)); } }, 0.18);
    for (const [a, k] of [[-34, 1.5], [8, 1.65], [50, 1.5], [-80, 1.35], [100, 1.4], [150, 1.5], [-150, 1.5]]) { const d = [Math.sin(a * DEG), -Math.cos(a * DEG)]; e.add(ell([k, k, k * 0.95], [g[0] + d[0] * 2.9, g[1] + d[1] * 2.9 - 0.3, 7.7]), 0.12); }    // knuckles
    moonrock(S, `fist ${s}`, e, { ...o, chip: 0.5, c: 4.6, seed: 6, tris: 3200, skin: F, tone: 0.1, grain: 0.1, pits: [[on2(20, 18.0), 1.25, 0.7], [on2(-60, 17.2), 0.8, 0.45], [on2(110, 17.4), 1.3, 0.7], [on2(190, 17.8), 1.2, 0.65], [FLOES[1][0], 0.85, 0.4], [FLOES[3][0], 0.8, 0.4], [FLOES[5][0], 0.85, 0.4], [FLOES[0][0], 0.6, 0.3]], hot: null, mine: (p) => (band(...p) < 0.3 && egg.d(...p) < -0.55 ? { m: 'lava', s: 0.3, glow: 0.14 } : null) });
    const l = field([10, -6.4, 7.6], [21.2, 4.8, 17], 0.42); l.add(ell(r.map((v) => v - 0.72), g)); l.and({ d: (x, y, z) => Math.abs(z - 12.1) - 4.2 }); S.surface(`lava ${s}`, l, { tris: 520, ao: 0, whole: true, occludes: false, colour: 1.4, place: o.place ?? null, skin: F, paint: (p) => ({ m: 'lava', s: 0.7 + 0.28 * lumps(p, 0.9) - 0.4 * ss(-0.9, 0.2, band(...p)), glow: 0.42 }) });
  });
}

function legs(S) {
  twice((s, o) => {
    const [h, k, a] = [J.hip.L, J.knee.L, J.ankle.L];
    const f = field([1.4, -5.6, 6.6], [11, 5.4, 16.8], 0.32); f.add(ell([3.9, 3.9, 3.3], add(h, [0.6, -0.4, -0.8]))); f.add(ell([3.4, 3.4, 2.4], add(h, [0.9, -0.4, -2.8])), 0.6);
    moonrock(S, `thigh ${s}`, f, { ...o, chip: 0.55, c: 4.2, seed: 5, tris: 560, skin: on(`leg${s}`), tone: 0.06, grain: 0.12, pits: [[[8.6, 2.6, 13.6], 1.0, 0.5]] });
    const w = field([1.8, -7, 2.8], [12.4, 6, 12.6], 0.32); w.add(ell([4.1, 4.0, 3.0], add(k, [0, 0.5, 0.2]))); w.add(ell([3.7, 3.6, 2.6], [a[0] - 0.1, a[1] + 0.4, 5.4]), 0.3); w.add(ell([2.0, 1.5, 2.0], add(k, [0.4, -3.0, 1.0])), 0.2);
    moonrock(S, `shin ${s}`, w, { ...o, chip: 0.55, c: 4.2, seed: 5, tris: 860, skin: on(`shin${s}`), tone: 0.08, grain: 0.12, pits: [[add(k, [0.4, -4.4, 1.2]), 0.85, 0.5], [[10.8, 0.6, 8.8], 1.2, 0.6], [[6.6, 4.6, 9.0], 1.4, 0.6]] });
    const g = field([2, -8.6, -0.6], [13.4, 6, 7], 0.3); g.add(ell([4.6, 4.4, 3.2], [a[0] + 0.2, -0.2, 2.6])); g.add(ell([3.7, 3.4, 2.9], [a[0] + 0.5, -3.4, 2.5]), 0.5); g.add(ell([2.2, 1.8, 1.8], [a[0] + 0.3, 3.6, 1.7]), 0.3); g.sub({ lo: g.lo, hi: g.hi, d: (x, y, z) => z }, 0.3);
    moonrock(S, `foot ${s}`, g, { ...o, chip: 0.55, c: 4.6, seed: 8, tris: 1000, skin: on(`foot${s}`), grain: 0.12, tone: 0.1, pits: [[[a[0] + 0.6, -6.2, 3.4], 1.35, 0.7], [[a[0] + 4.4, -0.6, 3.4], 1.1, 0.5], [[a[0] - 0.4, 4.6, 2.8], 0.9, 0.4]] });
  });
}

/** Three pebbles beside each shoulder and the arcs of light they run on. */
function orbits(S) {
  const P = [[17.2, 1.6, 35.4, 1.7], [21.6, 1.2, 30.2, 1.6], [19.4, 1.6, 24.6, 1.25]];
  twice((s, o) => {
    P.forEach(([x, y, z, r], i) => { const c = [x, y, z]; const f = field(sub(c, [r * 1.6, r * 1.6, r * 1.6]), add(c, [r * 1.6, r * 1.6, r * 1.6]), r * 0.17); f.add(ell([r * 0.95, r, r * 1.05], c)); for (const [n, h] of [[[0.6, -0.5, 0.6], 0.82], [[-0.7, -0.4, -0.5], 0.8], [[0.2, 0.8, -0.6], 0.84], [[-0.5, 0.5, 0.7], 0.84]]) f.and({ d: (a, b, d) => dot(sub([a, b, d], c), unit(n)) - r * h }, 0.25); moonrock(S, `moon ${s}${i}`, f, { ...o, tris: 170, skin: on(`orbit${s}`), grain: 0.04, tone: 0.04 }); });
    const q = sideOf(s); for (const [i, [a, b]] of [[P[0], P[1]], [P[1], P[2]]].entries()) { const at = (t) => { const g = mix(0.24, 0.8, t); const m = [mix(a[0], b[0], g), 1.5, mix(a[2], b[2], g)]; const out = unit([m[0] - 13.4, 0, m[2] - 29.4]); return [q * (m[0] + out[0] * 0.9 * Math.sin(Math.PI * g)), m[1], m[2] + out[2] * 0.9 * Math.sin(Math.PI * g)]; }; S.sweep(`trail ${s}${i}`, { pts: [0, 0.33, 0.66, 1].map(at), seg: 7, sides: 5, up: [0, -1, 0], caps: false, whole: true, occludes: false, ao: 0, width: (t) => 0.34 * Math.sin(Math.PI * (0.08 + 0.84 * t)) ** 0.6, thick: 0.16, paint: () => ({ m: 'aqua', s: 0.7, glow: 0.3 }), skin: on(`orbit${s}`) }); }
  });
}
export default { build, J, EYES };

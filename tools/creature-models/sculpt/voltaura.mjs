// Voltaura (Electric / Fairy, legendary, the Body of the trio): a slender insect dragon in glossy deep blue, wearing its own lightning.
//
// From the sprite: a smooth narrow head with a small beak, sunk forward on a long neck; a yellow blade starts at the inner corner
// of each eye, runs over it as an angry brow and leaves the head as a long antenna, broad halfway, thread-thin at the end, with a pale
// blue spark on the tip; slanted yellow eyes with a pale heart. Round blue shoulders, a yellow strap over each and a band under it;
// a jagged yellow crest on the breast, split by a seam; a yellow crescent over each hip. Thin upper arms, heavy forearms with a
// lightning mark that runs out past the elbow; long yellow talons for fingers. Full thighs, thin hocks, three yellow claws, a little pale
// spark-wing on either side of the ankles. Four lightning-bolt wings, pale yellow in a glowing sky-blue rim. The tail is two yellow cords with a dark band
// between, crossed twice, curling up on its left into a yellow cup with a blue crystal. Over the open right hand hangs a yellow orb cut into
// panels, inside angular pale-blue rings.
// The stance is the game's: facing -Y, the wings mirrored and swept back, the tail out to +X where both sprites show it.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, pushMesh, shard, sideOf, skinBy, snap } from './lib/kit.mjs';
import { eyeFrames, glassEye, lidOf } from './lib/kit2.mjs';

const RAMPS = {
  blue: [[0, '#020c20'], [0.22, '#04264e'], [0.45, '#07488a'], [0.64, '#0c6cba'], [0.82, '#2c9ae4'], [0.93, '#7accfa'], [1, '#d0f0ff']],
  gold: [[0, '#4a3006'], [0.25, '#a07412'], [0.48, '#e4a41a'], [0.68, '#ffcc26'], [0.86, '#ffe452'], [1, '#fff6b0']],
  dark: [[0, '#1a1408'], [0.4, '#3a301a'], [0.75, '#6a6044'], [1, '#9a9478']],
  wing: [[0, '#e8a818'], [0.35, '#ffd22e'], [0.62, '#ffe850'], [0.85, '#fff48e'], [1, '#fffac4']],
  rim: [[0, '#1c5cae'], [0.3, '#3c98e2'], [0.6, '#78d2fa'], [0.85, '#aef0fc'], [1, '#e0fff8']],
  gem: [[0, '#0e3890'], [0.35, '#2470d0'], [0.65, '#4aa4ee'], [0.88, '#94dcff'], [1, '#e8fcff']],
  eye: [[0, '#8a4c04'], [0.4, '#eca010'], [0.75, '#ffd83a'], [1, '#fff4a4']],
  white: [[0, '#b8dcd0'], [1, '#ffffff']],
  ink: [[0, '#04060e'], [1, '#1c2440']],
  mouth: [[0, '#1c0412'], [0.5, '#7c1e3c'], [1, '#d8607c']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  body: [0, 0.8, 14.4], chest: [0, 0.5, 18.4], neck: [0, 0.5, 23.2], head: [0, -2.3, 27.2],
  hip: lr([2.3, 0.7, 13.8]), knee: { L: [4.0, -1.9, 8.9], R: [-4.0, -1.1, 8.9] }, ankle: { L: [4.7, 0.0, 5.2], R: [-4.7, 0.8, 5.2] },
  shoulder: lr([3.95, 0.5, 21.8]), elbow: { L: [6.7, 1.9, 17.6], R: [-6.8, 1.0, 17.6] }, wrist: { L: [7.9, -1.6, 12.6], R: [-9.8, -4.4, 16.9] },
};
export const HEAD = { at: [0, -4.3, 29.0], pitch: 7, k: 1.06 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
J.jaw = headPlace.p([0, 0.1, -1.0]);
export const EYE_R = [1.42, 0.44, 0.9];
export const EYES = eyeFrames(headPlace, [1.66, -2.4, 0.12], [0.66, -0.74, 0.16], 18);
J.eye = { L: EYES.L.at, R: EYES.R.at };

/** The antenna, left side: from the inner corner of the eye over it as a brow, then up and back. */
export const ANT = [
  ...[[0.74, -4.3, -0.2], [1.42, -3.2, 0.98], [1.95, -1.65, 1.98]].map((p) => headPlace.p(p)),
  [2.9, -3.8, 32.9], [3.6, -1.4, 35.1], [4.7, 1.4, 36.9], [6.1, 4.0, 37.5], [7.2, 5.9, 37.2],
];
J.ant = lr(ANT[2]); J.antb = lr(ANT[4]);

/** The tail's middle line; its broad side faces the three-quarter camera. */
export const TAIL = [[-0.3, 1.4, 14.7], [1.2, 5.0, 14.8], [3.4, 7.6, 12.0], [6.2, 9.0, 7.8], [9.6, 9.2, 4.4], [13.2, 8.2, 3.6], [16.0, 6.8, 6.0], [16.4, 6.0, 9.6], [14.6, 5.8, 12.6], [14.7, 5.6, 15.0]];
export const TAIL_JOINTS = 6;
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92));
export const ORB = { at: [-11.6, -7.0, 22.6], r: 2.45 };
const WROOT = { hi: [0.55, 2.15, 21.5], lo: [0.4, 2.0, 19.9] };
const WING = { deg: 26, lean: 0.16 };                                                          // how far the upper wings are swept back, and lean
J.wing = lr(WROOT.hi); J.low = lr(WROOT.lo); J.wingt = lr(add(WROOT.hi, add([9.0 * Math.cos(WING.deg * DEG), 9.0 * Math.sin(WING.deg * DEG), 0], mul(unit([0, WING.lean, 1]), 4.6))));

// ---- skin weights ---------------------------------------------------------------------------------------------------

const TRUNK = [
  ['body', ell([2.6, 2.2, 2.6], [0, 0.8, 14.4])], ['chest', ell([3.4, 2.6, 3.6], [0, 0.5, 20.2])],
  ['neck', cone([0, 0.3, 23.6], [0, -1.6, 26.2], 1.9, 1.7)], ['head', cone(J.head, HEAD.at, 1.6, 2.4)],
  ...SIDES.flatMap((s) => [[`leg${s}`, cone(add(J.hip[s], [sideOf(s) * 0.5, 0, -0.8]), J.knee[s], 2.3, 1.5)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 1.4, 0.9)]]),
];
const bodyW = skinBy(TRUNK, 1.6);
const trunkW = skinBy(TRUNK.slice(0, 4), 1.6);
const chestW = skinBy(TRUNK.slice(0, 3), 1.6);
const armW = (s) => skinBy([[`arm${s}`, cone(J.shoulder[s], J.elbow[s], 1.5, 1.1)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.4, 1.2)]], 1.1);
const one = (j) => () => [[j, 1]];
const tailW = (u) => chainW('tail', TAIL_JOINTS, 'body', u);

// ---- paint --------------------------------------------------------------------------------------------------------------

const KEY = unit([0.3, -0.62, 0.72]); const BACK = unit([-0.35, 0.72, 0.6]);
/** Glossy blue skin: the soft, hard-edged highlights the sprite draws on every round form. */
const glossy = (base = 0.5, k = 1, dark = 0.9) => (p, n, { cav, ridge }) => ({
  m: 'blue', s: base + 0.13 * n[2] - dark * cav + 0.22 * (ridge - 0.25) + k * (0.13 * ss(0.62, 0.8, dot(n, KEY)) + 0.24 * ss(0.9, 0.975, dot(n, KEY)) + 0.1 * ss(0.6, 0.8, dot(n, BACK)) + 0.14 * ss(0.92, 0.98, dot(n, BACK))) - 0.1 * ss(0.1, -0.8, n[2]),
});
/** Turns a normal up a little: the game's camera looks down, and a face that leans away from it catches the type's yellow rim light all over. */
const lifted = (n, k) => unit([n[0], n[1], n[2] + k]);
const golden = (base = 0.68) => (p, n, { cav, ridge }) => ({ m: 'gold', s: base + 0.16 * n[2] - 0.8 * cav + 0.3 * (ridge - 0.25) + 0.12 * ss(0.75, 0.95, dot(n, KEY)) });

/** The signed distance to a closed polygon, below 0 inside. */
const polyD = (P) => (x, y) => {
  let d = 1e9; let s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0]; const ey = P[j][1] - P[i][1]; const wx = x - P[i][0]; const wy = y - P[i][1]; const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1));
    d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
    const a = y >= P[i][1]; const b = y < P[j][1]; const c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * Math.sqrt(d);
};

/** A plate on the skin of `f` with a clean edge: the field pushed out by `by` inside the outline sd (below 0 inside), flat on top, its rim a real step. */
function plateOn(S, name, f, lo, hi, sd, { h = 0.12, by = 0.22, ...o }) {
  const g = field(lo, hi, h); let i = 0; const [nx, ny, nz] = g.n;
  for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++, i++) { const p = [lo[0] + a * h, lo[1] + b * h, lo[2] + c * h]; const d = f.at(...p); if (Math.abs(d) > 0.8) { g.v[i] = 1; continue; } const e = sd(p); g.v[i] = Math.max(d - by * (0.5 + 0.5 * ss(0.05, -0.32, e)), e, -d - 0.36); }
  S.surface(name, g, { ao: 0.3, error: 0.012, colour: 1, whole: true, keep: (p) => f.at(...p) > -0.14, ...o });
}

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const R = rng(4177);
  const f = body(S); marks(S, f); feet(S); arms(S); head(S); antennae(S); wings(S); tail(S, R); orb(S, R);
  return S.finish({ aoGain: 0.7, lift: 0.12, cull: 0.003 });
}

// ---- body ---------------------------------------------------------------------------------------------------------------

function body(S) {
  const f = field([-7.4, -6.2, 4.0], [7.4, 5.4, 29.4], 0.2);
  f.add(ell([2.7, 2.15, 3.1], [0, 0.5, 20.4]));                                             // a narrow deep chest
  f.add(both(ell([1.5, 1.35, 1.5], [2.3, 0.7, 21.7])), 1.2);                                 // where the shoulders sit
  f.add(cone([0, 0.7, 18.2], [0, 0.8, 15.8], 1.55, 1.55), 1.5);                                // the waist
  f.add(ell([2.45, 2.0, 2.1], [0, 0.8, 14.3]), 1.4);
  f.add(cone([0, 0.4, 22.4], [0, -0.3, 25.2], 1.7, 1.32), 1.5); f.add(cone([0, -0.3, 25.2], [0, -3.2, 28.6], 1.32, 1.6), 0.9);
  f.add(both(ell([1.0, 0.7, 2.0], [1.35, 2.2, 21.0])), 0.8);                                 // shoulder blades
  for (const s of SIDES) {
    const o = sideOf(s); const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s];
    f.add(cone(add(h, [o * 0.5, 0, -0.5]), lerp3(h, k, 0.86), 2.15, 1.15), 0.7);
    f.add(ell([1.7, 2.0, 3.0], add(lerp3(h, k, 0.38), [o * 0.5, -0.1, 0])), 0.8);             // a full thigh
    f.add(ell([1.02, 1.05, 1.15], add(k, [0, 0.0, 0.2])), 0.6);
    f.add(cone(k, a, 1.02, 0.7), 0.5); f.add(ell([0.82, 0.95, 1.4], add(lerp3(k, a, 0.38), [0, 0.75, 0])), 0.5);
    f.add(ell([0.78, 0.95, 0.85], add(a, [0, 0.2, 0])), 0.3); f.add(cone(a, add(a, [0, -0.6, -1.5]), 0.8, 0.6), 0.4);
  }
  f.sub(cone([0, 3.2, 24.0], [0, 3.35, 16.4], 0.22, 0.26), 0.7);                              // the line of the spine
  S.surface('body', f, { tris: 6400, crease: 1.0, ao: 0.3, error: 0.03, skin: bodyW, paint: (p, n, i) => { const q = glossy(0.49, 1, 0.75)(p, n, i); return { ...q, s: q.s + 0.05 * ss(23, 25, p[2]) + 0.06 * ss(9, 7.5, p[2]), n: lifted(n, 0.75 * ss(9.4, 8.2, p[2]) + 0.45 * ss(13, 11, p[2]) * ss(0.1, 0.7, n[1]) * ss(8.2, 9.4, p[2]) + 0.45 * ss(23, 24.5, p[2]) * ss(0.2, -0.4, n[1])) }; } });
  return f;
}

/** Half the crest, seen from the front: from the seam up the strap, out to the flank, in, out again and down to two points. */
const CREST = [[-0.6, 21.6], [0.3, 21.1], [1.2, 22.1], [1.6, 23.2], [2.4, 23.1], [2.35, 22.2], [1.95, 21.1], [2.95, 19.5], [1.0, 18.9], [1.9, 17.1], [0.9, 17.4], [0.42, 14.7], [0.2, 14.5], [-0.6, 14.5]];
function marks(S, f) {
  const crest = polyD(CREST);
  for (const s of SIDES) {
    const o = sideOf(s);
    // the breast crest in two halves, a dark seam between
    plateOn(S, `crest ${s}`, f, [o > 0 ? 0.02 : -4.4, -3.4, 13.2], [o > 0 ? 4.4 : -0.02, 1.0, 25.2], (p) => { const x = p[0] * o; return Math.max(crest(x, p[2]) * 0.9, 0.05 - x, p[1] - 0.6 - 1.2 * ss(22.6, 24, p[2])); }, {
      h: 0.11, by: 0.24, tris: 1100, skin: chestW, crease: 0.5, ao: 0.3,
      paint: (p, n, { cav, ridge }) => { const e = crest(p[0] * o, p[2]); return { m: 'gold', s: 0.76 + 0.14 * n[2] - 0.35 * cav + 0.2 * (ridge - 0.3) - 0.2 * ss(0.9, 0.1, p[0] * o) - 0.12 * ss(20.4, 18.8, p[2]) + 0.1 * ss(-0.5, -0.1, e) + 0.06 * o }; },
    });
    // the strap runs on over the shoulder and down round the blade
    const strap = [[1.75, -1.7, 22.0], [2.0, -1.1, 23.0], [2.2, -0.4, 23.5], [2.4, 0.7, 23.6], [2.3, 2.1, 22.8], [2.0, 2.8, 21.4], [2.0, 2.8, 19.9], [2.4, 2.1, 18.8]].map(([x, y, z]) => snap(f, [o * x, y, z], 0.0));
    S.sweep(`strap ${s}`, { pts: strap, seg: 18, sides: 6, up: (t) => f.grad(...spline(strap, t), 0.5), round: 0.6, ao: 0.3, width: (t) => 0.44 * Math.min(1, 6 * (1 - t) + 0.05, 5 * t + 0.1), thick: 0.3, paint: ({ side, top }) => ({ m: 'gold', s: 0.62 + 0.16 * top - 0.12 * Math.abs(side) }), skin: chestW });
    // a crescent round each hip, broad on the flank, pointed at both ends
    const hip = [[1.5, -2.0, 13.9], [2.5, -1.6, 15.2], [3.0, -0.4, 16.0], [3.0, 1.0, 16.1], [2.5, 2.2, 15.5], [1.5, 2.9, 14.2]].map(([x, y, z]) => snap(f, [o * x, y, z], 0.0));
    S.sweep(`hip mark ${s}`, { pts: hip, seg: 20, sides: 6, up: (t) => f.grad(...spline(hip, t), 0.5), round: 0.6, ao: 0.3, width: (t) => 0.95 * Math.sin(Math.PI * clamp(0.02 + 0.96 * t)) ** 0.8 + 0.02, thick: (t) => 0.32 * Math.sin(Math.PI * clamp(0.04 + 0.92 * t)) ** 0.5, paint: ({ side, top }) => ({ m: 'gold', s: 0.66 + 0.14 * top - 0.14 * Math.abs(side) }), skin: bodyW });
  }
}

// ---- feet -----------------------------------------------------------------------------------------------------------------

function feet(S) {
  const foot = field([-2.8, -5.2, -0.4], [2.8, 2.4, 6.2], 0.16);
  foot.add(cone([0, 0.75, 4.4], [0, -0.7, 1.7], 0.66, 1.04)); foot.add(ell([1.45, 1.6, 1.0], [0, -1.3, 1.05]), 0.7);
  const T = [[-1, -0.42], [0, 0], [1, 0.42]];
  for (const [x, a] of T) foot.add(cone([x * 0.72, -1.7, 0.95], [x * 1.0 + a * 0.5, -2.75, 0.8], 0.66, 0.6), 0.16);
  foot.sub(cone([-9, 0, -3], [9, 0, -3], 3, 3), 0.1);
  const claws = field([-2.8, -5.4, -0.3], [2.8, -1.8, 2.0], 0.11);
  for (const [x, a] of T) { const b = [x * 1.0 + a * 0.4, -2.6, 0.95]; const c = add(b, [a * 0.7, -1.15, 0.0]); claws.add(cone(b, c, 0.62, 0.42), 0.1); claws.add(cone(c, add(c, [a * 0.6, -1.1, -0.82]), 0.42, 0.05), 0.12); }
  for (const s of SIDES) {
    const a = J.ankle[s]; const o = sideOf(s); const t = o * 14 * DEG;
    const place = placeAt([a[0], a[1] - 1.0, 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    const skin = (p) => { const w = ss(5.9, 4.5, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; };
    S.surface(`foot ${s}`, foot, { tris: 620, place, skin, crease: 0.6, ao: 0.3, paint: (p, n, i) => ({ ...glossy(0.53 - 0.13 * ss(2.4, 4.0, p[2]), 1, 0.75)(p, n, i), n: lifted(n, 0.6 * ss(3.4, 4.8, p[2])) }) });
    S.surface(`claws ${s}`, claws, { tris: 330, place, skin: one(`foot${s}`), ao: 0.2, crease: 0.5, paint: (p, n) => ({ m: 'gold', s: 0.6 + 0.2 * n[2] + 0.2 * ss(-2.4, -4.4, p[1]) }) });
    // the spark-wings on the ankle: a little bolt out and up, a smaller one inside
    for (const [i, m, k] of [[0, 1, 1], [1, -1, 0.8]]) {
      const q = o * m; const U = unit([q * 0.8, 0.6, 0]); const V = unit([q * 0.1, 0.25, 1]);
      bolt(S, `ankle spark ${s}${i}`, { at: add(a, [q * 0.7, 0.0, -2.5]), U, V, k: k * 0.8, outer: SPARK.map((x) => x[0]), inner: SPARK.map((x) => x[1]), T: 0.16, L: 9, hi: { m: 'rim', s: () => 0.92, glow: 0.4 }, lo: { m: 'wing', s: (e) => 0.66 + 0.25 * e, glow: 0.35 }, skin: one(`foot${s}`) });
    }
  }
}
/** Outline and heart of the ankle's spark, point for point. */
const SPARK = [[[0, 0.2], [0.35, 0.75]], [[0.0, 1.9], [0.45, 1.5]], [[1.1, 2.4], [0.95, 1.85]], [[2.9, 4.9], [1.25, 2.05]], [[1.75, 2.0], [1.3, 1.65]], [[2.3, 1.1], [1.2, 1.15]], [[1.2, 0.2], [0.9, 0.7]], [[0.4, -0.7], [0.55, 0.4]]];

// ---- arms ---------------------------------------------------------------------------------------------------------------

/** The mark on the forearm, unrolled: x round the arm, y from the elbow to the wrist. */
const MARK = [[-0.15, -1.3], [0.95, -0.6], [1.15, 1.0], [0.55, 1.75], [1.25, 2.2], [0.35, 4.3], [0.15, 2.75], [-0.6, 2.5], [0.05, 1.1], [-1.15, 1.7], [-0.9, 0.2]];
function arms(S) {
  const mk = polyD(MARK);
  for (const s of SIDES) {
    const o = sideOf(s); const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const W = armW(s); const A = one(`arm${s}`); const F = one(`fore${s}`);
    const lo = [0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 2.6); const hi = [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 2.6);
    const f = field(lo, hi, 0.17); const ax = unit(sub(e, a)); const y = unit(sub(w, e));
    f.add(ell([1.55, 1.6, 1.7], a)); f.add(cone(add(a, mul(ax, 1.0)), e, 0.95, 0.82), 0.5);
    f.add(ell([1.05, 1.1, 1.05], e), 0.4);
    f.add(cone(add(e, mul(y, 0.5)), lerp3(e, w, 0.42), 1.2, 1.5), 0.5); f.add(cone(lerp3(e, w, 0.42), w, 1.5, 0.98), 0.4);
    S.surface(`arm ${s}`, f, { tris: 1500, crease: 0.8, ao: 0.35, whole: true, error: 0.03, skin: W, paint: glossy(0.5) });
    // the band under the round of the shoulder
    ringOf(S, `band ${s}`, add(a, mul(ax, 1.55)), ax, 1.05, 0.3, A);
    // the lightning mark on the outside of the forearm, and the point it throws out past the elbow
    const z = across(s === 'L' ? [0.8, -0.75, 0.1] : [-0.75, -0.45, 0.6], y); const x = cross(y, z);
    const uv = (p) => { const q = sub(p, e); const u = dot(q, y); const X = dot(q, x); const Z = dot(q, z); return [Math.atan2(X, Z) * 1.4, u]; };
    plateOn(S, `fore mark ${s}`, f, lo, hi, (p) => { const [q, u] = uv(p); return dot(sub(p, e), z) < -0.2 ? 9 : mk(q, u) * 0.85; }, { h: 0.12, by: 0.24, tris: 480, skin: F, crease: 0.5, paint: golden(0.72) });
    const el = add(e, mul(z, 0.55)); const back = unit(add(mul(y, -1), mul(z, 0.35)));
    S.sweep(`elbow point ${s}`, { pts: [add(el, mul(y, 1.0)), add(el, mul(z, 0.35)), add(el, mul(back, 1.7)), add(el, add(mul(back, 3.1), mul(z, 0.35)))], seg: 8, sides: 6, up: z, round: 0.5, ao: 0.25, caps: false, width: (t) => 0.75 * (1 - t ** 1.7) + 0.02, thick: (t) => 0.36 * (1 - t ** 2) + 0.02, paint: ({ top, t }) => ({ m: 'gold', s: 0.62 + 0.16 * top + 0.12 * t }), skin: F });
  }
  hands(S);
}

/** A closed ring round `ax` at c, flat on its outside. */
function ringOf(S, name, c, ax, R, r, skin) {
  const z = unit(ax); const x = across([0, 1, 0], z); const y = cross(z, x); const N = 18; const at = (q) => add(mul(x, Math.cos(q)), mul(y, Math.sin(q))); const ang = (t) => ((t * (N + 2) - 1) / N) * 2 * Math.PI;
  S.sweep(name, { pts: Array.from({ length: N + 3 }, (_, i) => add(c, mul(at(((i - 1) / N) * 2 * Math.PI), R))), up: (t) => at(ang(t)), ease: (u) => (1 + u * N) / (N + 2), seg: 18, sides: 6, width: () => r * 1.25, thick: r, caps: false, ao: 0.3, paint: ({ top, side }) => ({ m: 'gold', s: 0.62 + 0.16 * top - 0.08 * Math.abs(side) }), skin });
}

/** Where a hand stands: x to the thumb's side, y along the fingers, z out of its back. */
function handFrame(s) {
  const y0 = unit(sub(J.wrist[s], J.elbow[s]));
  const y = s === 'L' ? unit(add(y0, [0.05, -0.05, -0.45])) : unit(add(y0, [-0.1, -0.1, 0.18]));
  const z = across(s === 'L' ? [0.9, -0.3, 0] : [-0.2, 0.15, -1], y); const x = cross(y, z);
  // the thumb looks forward on the hanging hand and inwards on the open one
  return [dot(x, s === 'L' ? [-0.3, -1, 0] : [1, -0.4, 0]) > 0 ? x : mul(x, -1), y, z];
}
J.claw = Object.fromEntries(SIDES.map((s) => { const [, y] = handFrame(s); return [s, add(J.wrist[s], mul(y, 1.7))]; }));
export const HANDS = { L: handFrame('L'), R: handFrame('R') };
function hands(S) {
  const palm = field([-2.6, -1.8, -1.9], [2.6, 3.2, 1.9], 0.15);
  palm.add(cone([0, -0.9, 0], [0, 0.4, 0], 0.95, 0.95)); palm.add(ell([1.35, 1.4, 0.88], [0, 1.0, 0.05]), 0.5); palm.add(ell([1.25, 0.6, 0.7], [0, 1.9, 0.1]), 0.3); palm.add(cone([0.6, 0.4, -0.1], [1.5, 0.9, -0.3], 0.6, 0.55), 0.3);
  for (const s of SIDES) {
    const place = placeAt(J.wrist[s], HANDS[s], 1.05); const H = one(`hand${s}`); const c = J.claw[s]; const [, Y] = HANDS[s];
    S.surface(`palm ${s}`, palm, { tris: 460, place, skin: H, crease: 0.5, ao: 0.3, paint: (p, n, i) => glossy(0.5)(p, place.n(n), i) });
    // four long talons: gold from the knuckle on, bent once, very sharp
    const curl = s === 'L' ? 0.75 : 1.5; const L = s === 'L' ? 1.08 : 0.98;
    const F = [[-0.98, 1.6, -0.3, 0.92], [0, 1.85, 0, 1.05], [0.98, 1.6, 0.3, 0.95]].map(([x, y, a, k]) => [[x * 0.9, y - 0.5, 0.15], [x + a * 0.5, y + 0.75 * k, 0.45], [x + a * 1.1, y + 2.1 * k, 0.1 - 0.35 * curl], [x + a * 1.4, y + (3.4 - 0.55 * curl) * k * L, -0.5 - 1.25 * curl]]);
    F.push([[0.9, 0.7, -0.15], [2.1, 1.2, -0.2], [2.75, 2.0, -0.6 - 0.3 * curl], [2.75, 2.9 - 0.25 * curl, -1.1 - 0.75 * curl]]);
    F.forEach((q, i) => {
      const pts = q.map((v) => place.p(v)); const thumb = i === 3;
      S.sweep(`talon ${s}${i}`, {
        pts, seg: 11, sides: 8, up: place.n([0, 0.2, 1]), ao: 0.25, caps: false, whole: true,
        width: (t) => (thumb ? 0.52 : 0.58) * spline1([0.8, 1.08, 0.86, 0.94, 0.62, 0.05], t), thick: (t) => (thumb ? 0.5 : 0.56) * spline1([0.8, 1.1, 0.84, 0.92, 0.6, 0.05], t),
        paint: ({ t, top }) => ({ m: 'gold', s: 0.56 + 0.16 * top + 0.26 * ss(0.4, 1, t) - 0.2 * ss(0.07, 0, Math.abs(t - 0.38)) - 0.25 * ss(0.12, 0, t) }),
        skin: (p) => { const k = thumb ? 0 : ss(-0.5, 0.7, dot(sub(p, c), Y)); return [[`hand${s}`, 1 - k], [`claw${s}`, k]]; },
      });
    });
  }
}

// ---- head ---------------------------------------------------------------------------------------------------------------

/** The skull in its own numbers, shut: both halves are cut from it. */
function skull(f) {
  f.add(ell([2.25, 2.7, 2.15], [0, 0.0, 0.55]));
  f.add(cone([0, 0.8, 0.0], [0, 2.9, -2.9], 1.75, 1.08), 1.6);                                  // the nape runs down into the neck
  f.add(cone([0, -1.4, 0.1], [0, -4.3, -1.0], 1.9, 1.0), 1.3);
  f.add(cone([0, -4.3, -1.0], [0, -5.15, -1.75], 0.92, 0.42), 0.5);                              // the beak, turned down
  f.add(cone([0, -1.6, 1.5], [0, -4.2, -0.35], 0.95, 0.62), 0.9);                                // one smooth line from the crown to the nose
  f.add(both(ell([0.95, 1.7, 1.05], [1.45, -0.6, -0.85])), 0.9);
  f.add(cone([0, 0.2, -1.35], [0, -3.6, -1.72], 1.3, 0.62), 0.6);                                // the lower jaw
  f.add(both(lidOf(EYES, EYE_R, HEAD.k)), 0.2);
  return f;
}
/** The line of the lips: from the beak back, up under the eye and into the cheek. */
const lipZ = (x, y) => -1.62 - 0.9 * ss(-3.95, -4.7, y) + 0.62 * ss(-2.6, 0.2, y);
function head(S) {
  const lo = [-3.6, -6.2, -4.4]; const hi = [3.6, 4.4, 3.4]; const h = 0.105; const HINGE = 0.7;
  const back = (y, z) => y + 0.75 - 0.75 * (-1.1 - z);                                            // where the corner of the jaw slips under the cheek

  const hollow = [cone([0, -0.2, -1.3], [0, -3.2, -1.5], 0.85, 0.42)];
  const f = skull(field(lo, hi, h)); const full = field(lo, hi, h); full.v.set(f.v);
  f.sub({ lo, hi: [hi[0], HINGE, hi[2]], d: (x, y, z) => Math.max(z - lipZ(x, y), back(y, z) * 0.8) }, 0.03); f.sub(hollow, 0.1);
  const inside = (p) => full.at(...p) < -0.16 && p[2] < lipZ(p[0], p[1]) + 0.75 && p[1] < HINGE + 0.2 && back(p[1], p[2]) < 0.3;
  const MAW = unit([0, -1, 0.6]);                                                                 // the inside of the mouth looks out of it: at a slant it would catch the yellow rim light
  const gl = glossy(0.56, 1, 0.55);
  S.surface('head', f, {
    tris: 2900, place: headPlace, whole: true, crease: 0.55, ao: 0.2, error: 0.02, colour: 1.1, skin: (p) => { const q = trunkW(p); const k = ss(1.4, 0.2, dot(sub(p, HEAD.at), HB[1])); return [['head', k + (1 - k) * (q.find(([j]) => j === 'head')?.[1] ?? 0) + 0.01], ['neck', (1 - k) * (q.find(([j]) => j === 'neck')?.[1] ?? 0)]]; },
    paint: (p, n, i) => {
      if (inside(p)) return { m: 'mouth', s: 0.14 + 0.3 * ss(-0.16, -0.6, full.at(...p)), n: MAW };
      const nx = Math.hypot((Math.abs(p[0]) - 0.42) / 0.2, (p[1] + 4.75) / 0.3, (p[2] + 0.72) / 0.12); if (nx < 1) return { m: 'ink', s: 0.3 };
      const q = gl(p, headPlace.n(n), i); return { ...q, n: lifted(n, 0.7 * ss(0.25, -0.5, n[2])), s: q.s - 0.12 * ss(0.5, 0, p[2] - lipZ(p[0], p[1])) * ss(1, 0, p[1]) };
    },
  });
  const j = field(lo, [hi[0], 1.4, 0.4], h); j.add({ lo, hi: [hi[0], 1.4, 0.4], d: (x, y, z) => full.at(x, y, z) }); j.and({ d: (x, y, z) => Math.max(z - lipZ(x, y) + 0.08, y - HINGE, full.at(x, y, z) + 0.12 * ss(-0.2, 0.25, back(y, z)), -4.4 - y) }, 0.22);
  j.sub(hollow.concat(cone([0, -0.4, -1.05], [0, -3.1, -1.3], 0.85, 0.42)), 0.12);
  S.surface('jaw', j, { tris: 620, place: headPlace, whole: true, crease: 0.5, ao: 0.25, error: 0.02, skin: one('jaw'), paint: (p, n, i) => { if (inside(p)) return { m: 'mouth', s: 0.16 + 0.34 * ss(-0.16, -0.5, full.at(...p)), n: MAW }; const q = gl(p, headPlace.n(n), i); return { ...q, s: q.s - 0.4 * ss(0.3, 0.8, n[2]), n: lifted(n, 0.6 * ss(0.25, -0.5, n[2])) }; } });
  const t = field([-1.2, -4.4, -2.4], [1.2, 0.4, -0.6], 0.1); t.add(cone([0, -0.3, -1.55], [0, -3.1, -1.72], 0.6, 0.36)); S.surface('tongue', t, { tris: 110, place: headPlace, whole: true, ao: 0.1, skin: one('jaw'), paint: (p, n) => ({ m: 'mouth', s: 0.7 + 0.2 * n[2] }) });
  const [rx, ry, rz] = EYE_R;
  for (const s of SIDES) {
    const o = sideOf(s); const E = EYES[s]; const place = placeAt(E.at, E.axes); const lid = (x) => 0.42 + 0.3 * x;
    glassEye(S, `eye ${s}`, E, o, { r: [rx, rz], depth: ry, k: 0.9, lid, joint: `eye${s}`, layers: [
      { at: [0, 0], r: [rx * 0.94, rz * 0.92], m: 'eye', s: (x, z) => 0.6 + 0.3 * ss(0.3, -0.7, z), glow: 0.26 }, { at: [-0.12 * o, -0.12], r: [0.56, 0.66], m: 'eye', s: 1, glow: 0.34, rings: 3 },
      { at: [-0.12 * o, -0.12], r: [0.17, 0.6], m: 'ink', s: 0.05, rings: 2 }, { at: [-0.42 * o, 0.12], r: [0.17, 0.2], m: 'white', s: 1, glow: 0.4 },
    ] });
    // the line a shut eye shows, on the lid behind the lens
    const on = (x, z) => place.p([x, -0.72 * ry * 1.02 * Math.sqrt(Math.max(0.04, 1 - (x / (rx * 1.05)) ** 2 - (z / (rz * 1.05)) ** 2)) - 0.08, z]);
    S.sweep(`shut ${s}`, { pts: [[-0.92, -0.18], [-0.45, -0.3], [0, -0.3], [0.45, -0.18], [0.92, 0.06]].map(([x, z]) => on(o * x * rx, z * rz)), seg: 10, sides: 5, up: mul(E.axes[1], -1), width: (t) => 0.15 * (0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.7), thick: 0.1, ao: 0, occludes: false, paint: () => ({ m: 'gold', s: 0.4 }), skin: one(`shut${s}`) });
  }
}

function antennae(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; const pts = ANT.map(X); const n = ANT.length - 1;
    const face = (t) => X(spline([[0.5, -0.8, 0.45], [0.55, -0.72, 0.55], [0.7, -0.65, 0.45], [0.55, -0.85, 0.2], [0.35, -0.9, 0.3], [0.2, -0.8, 0.6], [0.1, -0.6, 0.8]], t));
    const skin = (p, { t }) => { const a = ss(1.7 / n, 2.9 / n, t); const b = ss(3.6 / n, 5.2 / n, t); return [['head', 1 - a], [`ant${s}`, a * (1 - b)], [`antb${s}`, a * b]]; };
    S.sweep(`antenna ${s}`, {
      pts, seg: 30, sides: 8, up: face, round: 0.45, ao: 0.25, caps: false, whole: true,
      width: (t) => spline1([0.06, 0.3, 0.48, 0.94, 1.06, 0.72, 0.34, 0.2, 0.17, 0.15], t), thick: (t) => spline1([0.12, 0.34, 0.42, 0.42, 0.38, 0.3, 0.22, 0.17, 0.15, 0.14], t),
      paint: ({ side, top, t }) => ({ m: 'gold', s: 0.66 + (top > 0 ? 0.18 : -0.02) * top * (1 - 0.6 * Math.abs(side)) - 0.22 * ss(0.1, 0.9, -side * o) + 0.12 * ss(0.3, 0.9, side * o) - 0.3 * ss(0.75, 1, t) }), skin,
    });
    // the spark on its tip: a drop with a flame's tail and a loose lick
    const e = pts[n]; const B = one(`antb${s}`); const lick = (nm, list, w, glow) => S.sweep(nm, { pts: list.map((q) => add(e, [o * q[0], q[1], q[2]])), seg: 10, sides: 8, up: [0, -1, 0], ao: 0, occludes: false, caps: true, width: (t) => w * spline1([0.35, 0.95, 1, 0.62, 0.26, 0.08, 0.01], t), paint: ({ t, top }) => ({ m: 'rim', s: 0.74 - 0.4 * ss(0.25, 1, t) + 0.08 * top, glow }), skin: B });
    lick(`spark ${s}`, [[0.1, -0.1, -0.9], [0.25, 0.1, 0], [0.2, 0.2, 1.1], [0.5, 0.4, 2.5]], 0.98, 0.3);
    lick(`spark lick ${s}`, [[0.5, 0.2, 0.0], [1.2, 0.5, 0.5], [1.5, 0.7, 1.4]], 0.34, 0.3);
  }
}

// ---- wings --------------------------------------------------------------------------------------------------------------

/** The bolts, point for point [outline, inner edge of the rim], x out from the back, y up. */
const UPPER = [[[19.5, 15.6], [16.0, 12.7]], [[12.3, 12.2], [11.9, 10.6]], [[6.6, 8.8], [8.2, 8.5]], [[3.1, 6.35], [5.7, 6.45]], [[6.3, 4.6], [7.9, 4.75]], [[2.9, 2.2], [3.9, 1.6]], [[0.0, 0.8], [0.4, 0.45]], [[0.2, -1.1], [0.6, -0.4]], [[4.2, -1.4], [4.4, -0.4]], [[7.1, -0.6], [7.0, 0.25]], [[11.8, 0.3], [9.5, 0.75]], [[10.2, 1.4], [8.4, 1.75]], [[13.5, 3.4], [11.6, 3.5]], [[16.4, 5.4], [13.8, 4.75]], [[13.0, 5.75], [11.4, 5.05]], [[15.8, 9.4], [13.9, 8.9]]];
const LOWER = [[[0.0, 0.7], [0.4, 0.2]], [[6.5, -0.9], [6.1, -1.5]], [[11.8, -3.0], [9.2, -2.9]], [[9.4, -4.2], [8.0, -3.75]], [[12.7, -8.8], [10.4, -6.9]], [[9.4, -7.1], [8.6, -6.0]], [[6.4, -5.5], [6.2, -4.5]], [[2.8, -3.2], [3.1, -2.4]], [[0.2, -1.3], [0.6, -0.7]]];
function wings(S) {
  for (const s of SIDES) {
    const o = sideOf(s);
    const lay = (nm, root, table, deg, lean, bend, split) => {
      const a = deg * DEG; const U = [o * Math.cos(a), Math.sin(a), 0]; const V = unit([0, lean, 1]);
      bolt(S, `${nm} ${s}`, {
        at: [o * root[0], root[1], root[2]], U, V, k: 1, outer: table.map((q) => q[0]), inner: table.map((q) => q[1]), T: 0.42, L: 2.3, bend,
        hi: { m: 'wing', s: (e, u, v) => { const r = Math.hypot(u, v); return 0.93 - 0.32 * ss(8.6, 9.8, r + 0.12 * v) - 0.08 * ss(12, 18, r) + 0.12 * ss(0.8, 0, e); }, glow: 0.34 },
        lo: { m: 'rim', s: (e) => 0.4 + 0.5 * e, glow: 0.42 }, skin: (u) => { const w = split ? ss(6.5, 12.5, u) : 0; return [[`${split ? 'wing' : 'low'}${s}`, 1 - w], [`wingt${s}`, w]]; },
      });
    };
    lay('wing', WROOT.hi, UPPER, WING.deg, WING.lean, 0.007, true); lay('low wing', WROOT.lo, LOWER, 36, 0.05, 0.004, false);
  }
}
/** A flat bolt of light: an outline, a bevelled rim up to the inner line, a slightly domed heart, both faces. Straight edges and sharp points stay exact. */
function bolt(S, name, { at, U, V, k, outer, inner, T, L, bend = 0, hi, lo, skin }) {
  const N0 = cross(U, V); const N = N0[1] < 0 ? N0 : mul(N0, -1); const n = outer.length; const dQ = polyD(inner);
  const groups = { edge: [], rim: [], heart: [] }; const mid = outer.map((p, i) => [mix(p[0], inner[i][0], 0.36), mix(p[1], inner[i][1], 0.36)]);
  const strip = (g, A, B, a, b) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; const [p, q, r, t] = [[...A[i], a], [...A[j], a], [...B[i], b], [...B[j], b]]; g.push([p, q, t], [p, t, r]); } };
  strip(groups.edge, outer, mid, 0, 0.4); strip(groups.rim, mid, inner, 0.4, 1);
  for (const [a, b, c] of ears(inner)) groups.heart.push([[...inner[a], 1], [...inner[b], 1], [...inner[c], 1]]);
  for (const [g, tris] of Object.entries(groups)) for (const f of [1, -1]) {
    const v = []; const map = new Map(); const I = [];
    const heart = g === 'heart';
    for (const t of split(tris, L)) for (const p of t) {
      const key = p.map((x) => x.toFixed(3)).join(); if (!map.has(key)) {
        const d = heart ? Math.max(0, -dQ(p[0], p[1])) : 0; const h = heart ? T * (1 + 0.8 * (1 - Math.exp(-d / 1.3))) : T * p[2];
        const c = heart ? hi : lo; const pos = add(at, add(add(mul(U, p[0] * k), mul(V, p[1] * k)), mul(N, f * h * k - bend * p[0] * p[0])));
        map.set(key, v.length); v.push({ p: pos, n: [0, 0, 0], m: c.m, s: heart ? c.s(d, p[0], p[1]) : c.s(p[2]), glow: c.glow, ao: 0, skin: skin(p[0], p[1]) });
      }
      I.push(map.get(key));
    }
    // normals smooth within the group, creased between the groups; all of them face out on this side
    for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [v[I[t]], v[I[t + 1]], v[I[t + 2]]]; let q = cross(sub(b.p, a.p), sub(c.p, a.p)); if (dot(q, N) * f < 0) q = mul(q, -1); for (const x of [a, b, c]) x.n = add(x.n, q); }
    const from = S.M.idx.length; pushMesh(S, `${name} ${g}${f}`, v, I, 0); S.M.occ.push([from, S.M.idx.length]); S.M.keep.push([from, S.M.idx.length]);
  }
}
/** Ear clipping: a simple polygon into triangles of its own points. */
function ears(P) {
  const area = P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); const id = P.map((_, i) => i); if (area < 0) id.reverse(); const out = [];
  const c = (a, b, d) => (P[b][0] - P[a][0]) * (P[d][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[d][0] - P[a][0]);
  while (id.length > 3) {
    let best = -1; let score = -1;
    for (let i = 0; i < id.length; i++) {
      const [a, b, d] = [id[(i + id.length - 1) % id.length], id[i], id[(i + 1) % id.length]]; const A = c(a, b, d); if (A <= 1e-9) continue;
      if (id.some((q) => q !== a && q !== b && q !== d && c(a, b, q) >= 0 && c(b, d, q) >= 0 && c(d, a, q) >= 0)) continue;
      const l = Math.max(...[[a, b], [b, d], [d, a]].map(([x, y]) => Math.hypot(P[x][0] - P[y][0], P[x][1] - P[y][1]))); if (A / (l * l) > score) { score = A / (l * l); best = i; }
    }
    if (best < 0) throw new Error('ears: not a simple polygon');
    out.push([id[(best + id.length - 1) % id.length], id[best], id[(best + 1) % id.length]]); id.splice(best, 1);
  }
  out.push(id); return out;
}
/** Halves every edge longer than L until none is left; neighbours agree, so no cracks open. */
function split(tris, L) {
  const half = (a, b) => (Math.hypot(a[0] - b[0], a[1] - b[1]) > L ? a.map((x, i) => (x + b[i]) / 2) : null);
  let list = tris; for (let more = true; more;) {
    more = false; const out = [];
    for (const [a, b, c] of list) {
      const [ab, bc, ca] = [half(a, b), half(b, c), half(c, a)]; const k = (ab ? 1 : 0) + (bc ? 1 : 0) + (ca ? 1 : 0); if (k) more = true;
      if (k === 0) out.push([a, b, c]); else if (k === 3) out.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
      else if (k === 1) { const [p, q, r, m] = ab ? [a, b, c, ab] : bc ? [b, c, a, bc] : [c, a, b, ca]; out.push([p, m, r], [m, q, r]); }
      else { const [p, q, r, m1, m2] = !ca ? [a, b, c, ab, bc] : !ab ? [b, c, a, bc, ca] : [c, a, b, ca, ab]; out.push([m1, q, m2], [p, m1, m2], [p, m2, r]); }
    }
    list = out;
  }
  return list;
}

// ---- tail ---------------------------------------------------------------------------------------------------------------

function tail(S, R) {
  const up = [0.45, -0.89, 0]; const N = TAIL.length - 1; const B = (t) => { const e = 0.006; const T = unit(sub(spline(TAIL, Math.min(1, t + e)), spline(TAIL, Math.max(0, t - e)))); const U = across(up, T); return [cross(T, U), U]; };
  // how far the cords lie from the middle: they cross behind the knees and again under the cup
  const w = (t) => { const x = t * N; return spline1([0.5, 0.75, 0.85, 0.35, -0.6, -0.95, -1.0, -0.85, -0.35, 0.3], x / N); };
  const skin = (p, { t }) => tailW(t);
  S.sweep('tail band', { pts: TAIL, seg: 40, sides: 6, up, round: 0.6, ao: 0.4, caps: false, width: (t) => Math.max(0.12, Math.abs(w(t))), thick: 0.24, paint: ({ side, top }) => ({ m: 'dark', s: 0.5 + 0.16 * top - 0.3 * Math.abs(side) ** 2 }), skin, whole: true });
  for (const m of [1, -1]) {
    const pts = Array.from({ length: 41 }, (_, i) => { const t = i / 40; const [b, u] = B(t); const x = w(t); return add(spline(TAIL, t), add(mul(b, m * x), mul(u, m * 0.34 * Math.exp(-((x / 0.4) ** 2))))); });
    S.sweep(`tail cord ${m}`, { pts, seg: 56, sides: 7, up, ao: 0.35, caps: false, whole: true, width: (t) => 0.37 - 0.05 * t, paint: ({ top, a, t }) => ({ m: 'gold', s: 0.58 + 0.22 * top + 0.05 * Math.sin(a) + 0.04 * Math.sin(t * 60) }), skin });
  }
  // the cup: two leaves that hold the crystal
  const e = TAIL[N]; const last = one(`tail${TAIL_JOINTS}`); const dir = unit([0.28, 0.02, 1]); const b = across([1, 0.5, 0], dir); const u = across([0.45, -0.89, 0], dir);
  const P = (x, y, z) => add(e, add(add(mul(b, x), mul(u, y)), mul(dir, z)));
  for (let i = 0; i < 4; i++) { const a = i * 90 * DEG + 0.35; const c = Math.cos(a); const q = Math.sin(a); S.sweep(`cup ${i}`, { pts: [P(0, 0, -0.5), P(c * 0.75, q * 0.7, 0.7), P(c * 1.25, q * 1.15, 2.0), P(c * 1.25, q * 1.15, 3.1 + 0.5 * (i % 2))], seg: 8, sides: 6, up: unit(add(mul(b, c), mul(u, q))), round: 0.5, ao: 0.3, caps: false, whole: true, width: (t) => spline1([0.35, 0.72, 0.75, 0.45, 0.03], t), thick: 0.2, paint: ({ top, t }) => ({ m: 'gold', s: 0.56 + 0.18 * top + 0.14 * t }), skin: last }); }
  const f0 = S.M.idx.length; const g = { at: P(0, 0, 0.8), dir, out: [0.45, -0.89, 0.2], L: 5.0, W: 1.45, flat: 0.86, n: 7, girdle: 0.4, neck: 0.76, m: 'gem', tone: -0.06, glow: 0.35, ao: 0, skin: last };
  shard(S, 'crystal', g, R); S.M.occ.push([f0, S.M.idx.length]);
}

// ---- orb ----------------------------------------------------------------------------------------------------------------

function orb(S, R) {
  const c = ORB.at; const r = ORB.r; const O = one('orb'); const X = unit([1, 0.35, 0.75]); const Y = across([0.2, -1, 0.5], X); const Z = cross(X, Y); const turn = (v) => add(add(mul(X, v[0]), mul(Y, v[1])), mul(Z, v[2]));
  // a dark heart, and over it the curved panels of a cube blown up into a ball
  const h = field([-3, -3, -3], [3, 3, 3], 0.3); h.add(ell([r * 0.95, r * 0.95, r * 0.95], [0, 0, 0])); S.surface('orb heart', h, { tris: 300, place: placeAt(c, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0, occludes: false, skin: O, paint: () => ({ m: 'dark', s: 0.2 }) });
  const v = []; const T = [];
  for (let a = 0; a < 3; a++) for (const m of [1, -1]) for (const i of [0, 1]) for (const j of [0, 1]) {
    const g = 0.055; const n = 4; const o = v.length; const tone = (R() - 0.5) * 0.16;
    for (let q = 0; q <= n; q++) for (let p = 0; p <= n; p++) {
      const x = mix(i - 1 + g, i - g, p / n); const y = mix(j - 1 + g, j - g, q / n); const w = [0, 0, 0]; w[a] = m; w[(a + 1) % 3] = Math.tan(x * 45 * DEG); w[(a + 2) % 3] = Math.tan(y * 45 * DEG); const d = turn(unit(w)); const rim = p === 0 || q === 0 || p === n || q === n;
      const lit = ss(0.86, 0.97, dot(d, unit([-0.35, -0.6, 0.72]))); v.push({ p: add(c, mul(d, r * (rim ? 0.955 : 1.0))), n: d, m: 'gold', s: 0.62 + 0.2 * d[2] + tone + 0.3 * lit - (rim ? 0.14 : 0), glow: 0.14 + 0.2 * lit, ao: 0, skin: O() });
      if (p < n && q < n) { const k = o + q * (n + 1) + p; T.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); }
    }
  }
  const from = S.M.idx.length; pushMesh(S, 'orb panels', v, T, 0); S.M.occ.push([from, S.M.idx.length]); S.M.keep.push([from, S.M.idx.length]);
  // angular rings of light, tilted against each other
  const ring = (nm, ax, rad, wd, joint, sides = 6) => {
    const z = unit(ax); const x = across([0, 1, 0.2], z); const y = cross(z, x); const V = []; const I = []; const n = sides * 2;
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; const k = i % 2 ? Math.cos(Math.PI / sides) : 1; const d = add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); for (const [e, hgt, s] of [[-1, 0, 0.36], [0, 0.6, 0.72], [1, 0, 0.3], [0, -0.6, 0.55]]) V.push({ p: add(c, add(mul(d, (rad + e * wd) * k), mul(z, hgt * wd))), n: add(mul(d, e), mul(z, hgt || 0.01)), m: 'rim', s, glow: 0.3, ao: 0, skin: [[joint, 1]] }); for (let e = 0; e < 4; e++) { const p = i * 4 + e; const q = i * 4 + ((e + 1) % 4); const p2 = ((i + 1) % n) * 4 + e; const q2 = ((i + 1) % n) * 4 + ((e + 1) % 4); I.push(p, q, q2, p, q2, p2); } }
    const f0 = S.M.idx.length; pushMesh(S, nm, V, I, 0); S.M.occ.push([f0, S.M.idx.length]); S.M.keep.push([f0, S.M.idx.length]);
  };
  ring('ring', [0.55, -0.45, 0.8], 4.2, 0.42, 'ring'); ring('ring 2', [-0.35, -0.42, 0.85], 3.45, 0.26, 'ring');
}

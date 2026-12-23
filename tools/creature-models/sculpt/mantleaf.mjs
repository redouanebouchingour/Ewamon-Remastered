// Mantleaf (Bug / Grass, the last of Sproutgrub's line): a mantis of leaves with a lotus for a crown. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a flat, inverted triangle of a head with two pointed corners and a dark green diamond between them, long slanting yellow eyes without a pupil,
// two thin feelers; a lotus fanned out behind it, pink in front, green from behind, dark at its heart; an upright, paler thorax of overlapping segments; two
// raptorial arms that go down, up and down again and end in broad serrated scythes; big mottled leaves for wings, half open over a dark abdomen; four thick
// thighed legs, the front pair splayed wide.
// The stance is the game's: facing -Y, the abdomen straight behind, scythes hanging ready on both sides.
import { across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { finOf } from './gnashfin.mjs';
import { buttonEyes, eyesOn, mouthDisc } from './grubolt.mjs';
import { SIDES, sideOf, skinBy } from './lib/kit.mjs';
import { eyeOn, patch, skinOf } from './lib/skin.mjs';
import { veinLeaf } from './snapling.mjs';
import { GREENS } from './sproutgrub.mjs';

const RAMPS = {
  skin: [[0, '#222808'], [0.2, '#464e0a'], [0.4, '#70740c'], [0.6, '#989a18'], [0.8, '#b8b42e'], [1, '#dcd668']],
  leaf: GREENS.leaf,
  dark: [[0, '#0e1a08'], [0.3, '#26380c'], [0.55, '#40560e'], [0.8, '#5e7414'], [1, '#869a28']],
  pink: [[0, '#80201c'], [0.25, '#c43c38'], [0.5, '#f05e54'], [0.75, '#ff8474'], [1, '#ffbca8']],
  eye: [[0, '#c86c08'], [0.35, '#f09c10'], [0.65, '#fcc628'], [1, '#ffe886']],
  white: [[0, '#e0dcb0'], [1, '#ffffff']],
  ink: [[0, '#08180e'], [1, '#26401c']],
  mouth: [[0, '#2a0c10'], [0.5, '#8c3440'], [1, '#e88c8c']],
};
const LIGHT = unit([-0.4, -0.45, 0.8]);

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const HEAD = [
  [both(ell([3.5, 2.7, 3.5], [2.5, -8.6, 26.6]))[0], 0], [both(ell([3.5, 2.7, 3.5], [2.5, -8.6, 26.6]))[1], 1.6], [ell([2.3, 2.3, 3.2], [0, -9.6, 23.6]), 2.4],
  ...both(cone([3.4, -8.2, 28.4], [4.7, -7.8, 32.4], 1.9, 0.12)).map((q) => [q, 1.4]), [ell([1.4, 1.5, 1.2], [0, -10.4, 21.6]), 1.2],
];
const face = skinOf(HEAD);
export const EYES = eyesOn(face, 3.35, 25.6, { tilt: 30, flat: 0.5, k: -0.15 });
export const MOUTH = eyeOn(face.front(0, 21.9, 0.05, -20), 1, 0, 0.5);
const leg = (o, h, k, a) => ({ hip: [o * h[0], h[1], h[2]], knee: [o * k[0], k[1], k[2]], ankle: [o * a[0], a[1], a[2]] });
export const LEG = { '1L': leg(1, [2.2, -2.2, 10.2], [9.6, -5.4, 12.6], [13.4, -7.6, 2.0]), '1R': leg(-1, [2.2, -2.2, 10.2], [9.6, -4.6, 12.6], [13.6, -6.4, 2.0]), '2L': leg(1, [2.6, 3.0, 9.8], [9.4, 7.4, 11.8], [12.4, 11.6, 1.9]), '2R': leg(-1, [2.6, 3.0, 9.8], [9.4, 8.0, 11.8], [12.2, 12.6, 1.9]) };
export const J = {
  body: [0, 0, 9.6], chest: [0, -3.4, 14.6], head: [0, -7.0, 22.4], eye: { L: EYES.L.at, R: EYES.R.at }, mouth: MOUTH.at, crown: [0, -6.2, 26.0],
  tail: [[0, 3.4, 10.0], [0, 9.4, 9.0]], wing: lr([1.8, -1.0, 18.0]), wing2: lr([1.8, 0.2, 16.4]),
  ant1: lr([0.95, -9.4, 29.2]), ant2: lr([2.3, -10.4, 33.2]),
  shoulder: lr([2.5, -5.6, 18.8]), elbow: lr([7.0, -8.2, 13.8]), wrist: lr([10.6, -9.4, 22.8]),
};
/** The scythes: y on from the joint to the point, x to the inside (the teeth), z the flat side. */
export const BLADE = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit([o * 0.27, -0.13, -1]); const z = across([o * 0.25, -1, 0], y); return [s, placeAt(J.wrist[s], [mul(cross(y, z), o), y, z])]; }));
const one = (j) => () => [[j, 1]];
const TRUNK = [['body', ell([3.6, 4.4, 3.4], [0, 1.0, 9.8])], ['chest', cone([0, -3.4, 14.0], [0, -6.2, 20.4], 2.6, 2.0)], ['tail1', ell([4.4, 3.4, 3.8], [0, 6.4, 9.4])], ['tail2', ell([3.6, 4.4, 3.2], [0, 13.0, 8.8])]];
const trunkW = skinBy([...TRUNK, ['head', ell([2, 2, 2], [0, -8.4, 23.6])]], 2.6);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  trunk(S); for (const n of Object.keys(LEG)) legs(S, n); for (const s of SIDES) { arm(S, s); wings(S, s); } crown(S); head(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}
/** Its skin: a light on the upper side, dark below and in the folds. */
const hide = (m = 'skin', tone = 0, lit = (n) => n) => (p, n, { cav, ridge }) => ({ m, s: 0.56 + tone + 0.3 * dot(lit(n), LIGHT) - 0.6 * cav + 0.2 * (ridge - 0.25) });

function trunk(S) {
  const f = field([-7, -11, 2.6], [7, 20.4, 25.4], 0.2);
  // the thorax: narrow at the neck, deep at the hips; its segments lap over each other down the front
  f.add(cone([0, -1.4, 9.6], [0, -4.8, 15.4], 3.5, 2.7)); f.add(cone([0, -4.8, 15.4], [0, -6.4, 19.4], 2.7, 2.5), 1.0); f.add(cone([0, -6.4, 19.4], [0, -8.0, 23.4], 2.0, 1.4), 1.2); f.add(ell([3.7, 4.6, 3.3], [0, 1.4, 9.8]), 2.0); f.add(both(ell([1.9, 1.9, 1.9], [2.2, -5.2, 18.8])), 1.0);
  f.warp([-7, -11, 6], [7, 2, 22], (x, y, z) => { const u = (z - 0.2 * x * x - 0.45 * (y + 5) - 0.6) / 3.6; const q = u - Math.floor(u); return 0.24 * (1 - q) ** 1.8 * ss(1.0, -3.0, y) * ss(20.6, 18.4, z) * ss(9.0, 11.0, z); });
  // the abdomen: a long bud that narrows to a point and bends down
  const ab = field(f.lo, f.hi, f.h); ab.add(ell([4.8, 5.0, 4.1], [0, 5.4, 9.8])); ab.add(ell([4.9, 5.4, 3.9], [0, 9.4, 9.2]), 3); ab.add(cone([0, 11.0, 8.8], [0, 15.6, 7.0], 3.4, 1.9), 2.4); ab.add(cone([0, 15.6, 7.0], [0, 19.2, 4.0], 1.9, 0.16), 1.6);
  for (let i = 0; i < f.v.length; i++) { const a = f.v[i]; const b = ab.v[i]; const h = Math.max(0.4 - Math.abs(a - b), 0) / 0.4; f.v[i] = Math.min(a, b) - h * h * 0.1; }
  S.surface('trunk', f, { tris: 3600, crease: 0.9, ao: 0.45, colour: 1.0, error: 0.03, whole: true, skin: trunkW, paint: (p, n, i) => { const front = ss(0.5, -1.0, p[1] - (p[2] - 12) * -0.45); return front > 0.5 || (p[2] > 14.5 - 0.5 * p[1] && p[1] < 3.5) ? hide('skin', 0.06 + 0.1 * ss(0, -0.8, n[1]))(p, n, i) : hide('dark', 0.05)(p, n, i); } });
}

function legs(S, n) {
  const { hip: h, knee: k, ankle: a } = LEG[n]; const o = Math.sign(h[0]); const lo = [0, 1, 2].map((i) => Math.min(h[i], k[i], a[i]) - 3.6); const hi = [0, 1, 2].map((i) => Math.max(h[i], k[i], a[i]) + 3.6); lo[2] = -0.4;
  const f = field(lo, hi, 0.18); const th = unit(sub(k, h)); const B = [across([0, 0, 1], th), cross(th, across([0, 0, 1], th)), th]; const back = n[0] === '2' ? 0.9 : 1;
  f.add(cone(h, k, 2.1 * back, 1.5)); f.add(ell([1.95 * back, 2.45 * back, 3.4], add(lerp3(h, k, 0.42), [0, 0, 0.1]), B), 0.8);   // the thigh, deep and flat
  f.add(cone(add(k, [0, 0, 0.1]), a, 1.45, 0.85), 0.25); const sh = unit(sub(a, k)); f.add(ell([1.25, 1.3, 2.4], add(lerp3(k, a, 0.36), [o * 0.25, 0, 0])), 0.5);
  const d = unit([o * 0.55, n[0] === '1' ? -0.85 : 0.35, 0]); f.add(cone(add(a, [0, 0, -0.6]), add(add(a, mul(d, 1.5)), [0, 0, -1.05]), 1.05, 0.9), 0.4); f.add(cone(add(add(a, mul(d, 1.7)), [0, 0, -1.05]), add(add(a, mul(d, 4.0)), [0, 0, -1.65]), 0.85, 0.22), 0.12);
  f.add(cone(add(k, mul(B[1], 0.8)), add(add(k, mul(th, 1.4)), [0, 0, 1.3]), 0.9, 0.12), 0.4);   // a spur on the knee
  f.sub(rbox([24, 24, 3], [0, 0, -3], 0.05), 0.15);
  S.surface(`leg ${n}`, f, { tris: 960, crease: 0.8, ao: 0.45, colour: 1.0, error: 0.03, whole: true, skin: skinBy([['body', ell([1.4, 2.6, 2.4], [o * 0.6, h[1], h[2]])], [`leg${n}`, cone(add(h, mul(th, 1.6)), k, 2.0, 1.5)], [`shin${n}`, cone(k, a, 1.4, 0.9)], [`foot${n}`, cone(add(a, [0, 0, -0.8]), add(add(a, mul(d, 3)), [0, 0, -1.3]), 0.9, 0.5)]], 1.1), paint: (p, m, i) => { const t = dot(sub(p, k), sh); return hide('skin', p[2] < 1.9 ? 0.1 : -0.05 * ss(0, 5, t))(p, m, i); } });
}

function arm(S, s) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const lo = [0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 3); const hi = [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 3.4);
  const f = field(lo, hi, 0.17); f.add(cone(a, e, 1.35, 1.6)); f.add(ell([1.75, 1.75, 1.8], add(e, [0, 0, 0.1])), 0.5); const u = unit(sub(w, e)); const B = [across([1, 0, 0], u), cross(u, across([1, 0, 0], u)), u];
  f.add(cone(e, w, 1.6, 1.15), 0.4); f.add(ell([1.9, 1.6, 3.4], add(lerp3(e, w, 0.42), [o * 0.35, 0, 0]), B), 0.5); f.add(ell([1.35, 1.2, 1.4], w), 0.3);
  // spines along the inside of the forearm, where it grips
  for (const [t, L] of [[0.24, 1.3], [0.44, 1.6], [0.64, 1.3]]) { const q = add(lerp3(e, w, t), [-o * 0.9, -0.5, 0]); f.add(cone(q, add(q, [-o * L * 0.9, -L * 0.45, L * 0.5]), 0.55, 0.08), 0.25); }
  S.surface(`arm ${s}`, f, { tris: 1150, crease: 0.7, ao: 0.42, colour: 1.0, error: 0.03, whole: true, skin: skinBy([['chest', ell([1.2, 1.6, 1.6], add(a, [-o * 1.4, 0.4, 0]))], [`arm${s}`, cone(a, e, 1.4, 1.4)], [`fore${s}`, cone(e, w, 1.7, 1.2)]], 1.1), paint: hide('skin', 0.02) });
  // the scythe: a light spine along the outer edge, dark teeth on the inner one
  const outer = [[-1.2, -1.5], [-2.6, 1.0], [-3.0, 4.0], [-2.9, 8.0], [-2.0, 12.0], [-0.6, 15.6], [0.5, 17.4]]; const teeth = [[1.0, 13.6], [2.3, 13.3], [1.6, 11.2], [3.1, 10.8], [2.3, 8.7], [3.8, 8.2], [2.9, 6.3], [4.0, 5.6], [3.0, 3.9], [2.6, 0.6], [1.2, -1.6]];
  finOf(S, `scythe ${s}`, { poly: [...outer, ...teeth], T: (x) => mix(0.3, 0.95, ss(2, -2.4, x)), rim: 0.06, soft: 0.8, h: 0.17, tris: 900, place: BLADE[s], camber: (x, y) => 0.012 * (y - 6) ** 2 * -0.4, skin: one(`blade${s}`), paint: (p, n, { e }) => { const yy = p[1]; const edge = p[0] + 3.0 - 0.011 * (yy - 5) ** 2 * ss(5, 6, yy) - 1.7; return edge < 0 ? { m: 'skin', s: 0.72 + 0.2 * dot(BLADE[s].n(n), LIGHT) } : { m: 'dark', s: 0.52 + 0.24 * dot(BLADE[s].n(n), LIGHT) + 0.2 * ss(-0.7, -0.1, e) - 0.14 * ss(0.8, 0, edge) }; } });
}

/** The outline of a leaf from its root at y = 0 to its tip at y = L. */
const leafW = (t, W, wide = 0.55) => W * (t < wide ? Math.sin((t / wide) * Math.PI / 2) ** 0.8 : Math.cos(((t - wide) / (1 - wide)) * Math.PI / 2) ** 0.8);
const leafPoly = (L, W, wide = 0.55, lean = 0) => { const n = 13; const w = (t) => leafW(t, W, wide) * (1 + 0.035 * Math.sin(t * 23)); const side = (o) => Array.from({ length: n - 1 }, (_, i) => { const t = (i + 1) / n; return [o * w(t) + lean * Math.sin(Math.PI * t), t * L]; }); return [[0, 0], ...side(1), [0, L], ...side(-1).reverse()]; };
/** The wings: a big mottled leaf over another, and a dark one under them. */
function wings(S, s) {
  const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]];
  const put = (nm, joint, root, tip, up, W, { tone = 0, plain = false, tris = 900, seed = 0 } = {}) => {
    const at = X(root); const y = unit(sub(X(tip), at)); const L = Math.hypot(...sub(tip, root)); const z = across(X(up), y); const P = placeAt(at, [cross(y, z), y, z]); const poly = leafPoly(L, W, 0.56, 0);
    const camber = (x, yy) => 0.045 * x * x * -1 + 1.5 * Math.sin((Math.PI * Math.max(0, Math.min(L, yy))) / L) * 0.6;
    const blot = (x, yy) => Math.sin(x * 1.05 + 1.7 * Math.sin(yy * 0.42 + seed) + seed) + Math.sin(yy * 0.85 + 1.3 * Math.sin(x * 0.7 + seed * 2)) + 0.5 * Math.sin(x * 2.3 - yy * 1.7 + seed);
    finOf(S, nm, { poly, T: 0.16, rim: 0.14, soft: 1.5, h: 0.21, tris, place: P, camber, skin: one(joint), paint: (p, n, { e }) => { const l = dot(P.n(n), LIGHT); if (!plain && blot(p[0], p[1]) > 0.75 && e < -0.45) return { m: 'leaf', s: 0.66 + tone + 0.18 * l }; return { m: 'dark', s: 0.6 + tone + 0.2 * l + 0.16 * ss(-0.6, -0.15, e) - 0.12 * ss(L * 0.35, 0, p[1]) }; } });
    // a rib and its veins, on both sides
    for (const q of [1, -1]) { const line = (n2, pts, w, seg) => S.sweep(`${nm} ${n2}${q}`, { pts: pts.map(([x, yy]) => P.p([x, yy, camber(x, yy) + q * 0.3])), seg, sides: 4, up: P.n([0, 0, q]), caps: false, width: (t) => w * (1 - 0.6 * t), thick: 0.08, ao: 0.3, whole: true, paint: () => ({ m: 'dark', s: 0.3 }), skin: one(joint) });
      line('rib', [[0, 0.4], [0, L * 0.35], [0, L * 0.7], [0, L * 0.95]], 0.26, 9); if (!plain) for (let i = 0; i < 4; i++) for (const e of [1, -1]) { const t = 0.14 + i * 0.17; const w = leafW(t + 0.14, W, 0.56) * 0.82; line(`vein ${i}${e}`, [[0, t * L], [e * w * 0.55, (t + 0.08) * L], [e * w, (t + 0.14) * L]], 0.13, 3); } }
  };
  // laid back over the abdomen like tiles on a roof, the uppermost furthest out
  put(`wing under ${s}`, `wing2${s}`, [0.9, 0.2, 15.8], [5.0, 20.6, 7.4], [0.42, 0.3, 1], 5.2, { seed: 4.3, tone: -0.03, tris: 740 });
  put(`wing low ${s}`, `wing2${s}`, [1.1, -0.6, 17.2], [11.0, 18.4, 11.0], [0.4, 0.3, 1], 5.7, { seed: 2.6, tris: 800 });
  put(`wing ${s}`, `wing${s}`, [1.2, -1.6, 18.8], [15.4, 13.6, 16.4], [0.1, -0.06, 1], 5.2, { seed: 0.8, tris: 800 });
}

/** The lotus: every petal pink before and green behind; dark green where they meet. */
function crown(S) {
  const c = [0, -5.6, 26.0]; const L = [
    ['C', [0, -4.6, 40.0], 3.5, -0.5, 0.0], ['L', [8.8, -4.2, 36.4], 3.1, 0.2, 0.0], ['R', [-8.8, -4.2, 36.4], 3.1, 0.2, 0.0], ['L', [11.4, -3.6, 29.6], 2.5, 0.2, -0.02], ['R', [-11.4, -3.6, 29.6], 2.5, 0.2, -0.02],
    ['L', [9.4, -4.0, 23.0], 2.1, 0.5, -0.08], ['R', [-9.4, -4.0, 23.0], 2.1, 0.5, -0.08], ['C', [4.9, -2.6, 38.4], 2.6, 0.9, -0.16], ['C', [-4.9, -2.6, 38.4], 2.6, 0.9, -0.16],
  ];
  L.forEach(([j, tip, W, dy, tone], i) => {
    const d = unit(sub(tip, c)); const root = add(add(c, mul(d, 1.6)), [0, dy, 0]); const F = unit(add([0, -1, 0.12], mul(d, 0.12))); const o = { root, tip: add(tip, [0, dy, 0]), W, n: 7, wide: 0.5, thick: 0.2, wave: 0, skin: one(`crown${j}`), bow: [0, -0.9, 0], slant: 0.4 };
    veinLeaf(S, `petal ${i}`, { ...o, face: F, cup: 0.3, m: 'pink', tone: tone + 0.02, vein: -0.07, edge: 0.08, fade: 0.2, two: false }); veinLeaf(S, `sepal ${i}`, { ...o, root: add(add(c, mul(d, 0.7)), [0, dy * 0.25 + 2.35, 0]), bow: [0, 0.35, 0], face: mul(F, -1), cup: -0.16, wide: 0.44, m: 'leaf', tone: tone - 0.06, vein: -0.08, edge: 0.06, fade: 0.36, two: false });
  });
  // the back of the head runs out under the sepals: one round, mid-green swelling
  const f = field([-6, -9, 19.6], [6, -1.6, 32.4], 0.2); f.add(ell([4.3, 2.3, 4.5], [0, -5.6, 26.0])); f.add(ell([2.2, 1.4, 2.6], [0, -5.4, 22.6]), 2.4);
  S.surface('heart', f, { tris: 420, crease: 1.2, ao: 0.08, whole: true, skin: one('head'), paint: (p, n) => ({ m: 'leaf', s: 0.46 + 0.1 * dot(n, LIGHT) + 0.05 * ss(1, 4, Math.hypot(p[0], p[2] - 26)) }) });
}

function head(S) {
  const f = field([-7, -13.4, 18.6], [7, -3.6, 33.4], 0.17); for (const [q, k] of HEAD) f.add(q, k);
  f.warp([-2, -13, 25], [2, -4, 31], (x, y, z) => -0.55 * ss(1.5, 0, Math.abs(x)) * ss(25, 27.5, z));
  for (const s of SIDES) { const E = EYES[s]; f.add(ell([2.5, 0.8, 1.75], add(E.at, mul(E.axes[1], 0.55)), E.axes), 0.5); const m = sideOf(s); f.add(cone([m * 1.4, -11.0, 25.2], [m * 5.0, -9.6, 28.6], 0.55, 0.35), 0.5); }   // the ball of the eye, a sharp brow over it
  S.surface('head', f, { tris: 2900, crease: 0.8, ao: 0.32, colour: 1.1, error: 0.018, whole: true, skin: one('head'), paint: (p, n, i) => hide('skin', 0.05 - 0.12 * ss(24, 20.6, p[2]))(p, n, i) });
  const dia = (p) => { const x = Math.abs(p[0]); return Math.max(p[1] + 5.5, (x - Math.min((p[2] - 24.6) * 0.42, 1.75, (31.6 - p[2]) * 0.8)) * 0.86); };
  patch(S, 'diamond', f, [-2.6, -13, 24], [2.6, -5, 32], dia, { h: 0.14, th: 0.09, tris: 260, skin: one('head'), paint: (p, n) => ({ m: 'dark', s: 0.58 + 0.2 * dot(n, LIGHT) }) });
  const lid = (x) => 0.75 + 0.42 * x;
  buttonEyes(S, f, EYES, [2.55, 1.75], { depth: 0.62, rim: { m: 'ink', s: 0.1 }, k: 0.88, lid, lash: 0.32, layers: [
    { m: 'eye', s: (x, z) => 0.62 + 0.2 * ss(0.6, -1.2, z), glow: 0.16, at: [0, 0], r: [2.3, 1.55], still: true }, { m: 'eye', s: 0.24, at: [-0.5, -0.5], r: [0.85, 0.62] }, { m: 'eye', s: 0.86, glow: 0.16, at: [-0.3, -0.28], r: [0.72, 0.52] }, { m: 'white', s: 1, glow: 0.3, at: [0.55, 0.32], r: [0.62, 0.42] },
  ] });
  if (!process.env.LOOK) mouthDisc(S, MOUTH, [0.95, 0.75]);
  for (const s of SIDES) {
    const o = sideOf(s);
    const A = [J.ant1[s], add(J.ant1[s], [o * 0.4, -0.8, 2.0]), J.ant2[s], add(J.ant2[s], [o * 1.6, -0.6, 2.6]), add(J.ant2[s], [o * 3.8, 0, 3.6])];
    S.sweep(`feeler ${s}`, { pts: [add(A[0], [0, 0.4, -0.6]), ...A.slice(1)], seg: 16, sides: 7, up: [0, -1, 0], whole: true, ao: 0.2, width: (t) => 0.42 - 0.14 * t + 0.12 * ss(0.8, 0.95, t), paint: ({ top, t }) => ({ m: 'dark', s: 0.62 + 0.14 * top + 0.2 * t }), skin: (p, { t }) => { const k = ss(0.42, 0.62, t); return [[`ant1${s}`, 1 - k], [`ant2${s}`, k]]; } });
  }
}

export default { build, J };

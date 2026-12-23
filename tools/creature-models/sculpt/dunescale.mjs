// Dunescale (what Burrowyrm grows into once it leaves its hole): a stocky dune ankylosaur. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a big head and a short thick body on four pillars of legs, golden brown with a light patch on every thigh; the back under a heap of rust-red
// boulders, great ones in the middle, the ridge ones cut to points, smaller and smaller down the tail; a long slab of the same stone over the neck; a rust brow
// with a violet band below it that dips to a point between the eyes, flecked with white; a scowling eye, white with a violet iris under a heavy black lid; a blunt snout
// that ends in one thick horn; behind each cheek a fan of violet skin with white streaks on a golden ray; a violet collar on the chest in a V and a smaller V
// under it; a violet ring round every ankle, rust feet with three ivory nails; a violet crystal at the tip of the tail, which swings to its left.
// The stance is the game's: facing -Y on four planted feet.
//
// `boulders` (fitted stones over a dome) and `nails` are Mesadrake's too.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, kit, sideOf, skinBy } from './lib/kit.mjs';
import { glassEye, openMouth, sail } from './lib/kit2.mjs';
import { layEye, lids, on, skinPatch, thorn } from './burrowyrm.mjs';
import { eyeFrame, headFrame } from './shiveruff.mjs';

const RAMPS = {
  hide: [[0, '#54240c'], [0.2, '#8a4218'], [0.4, '#be6826'], [0.58, '#e08430'], [0.76, '#f69c3c'], [0.9, '#ffb452'], [1, '#ffd088']],
  rust: [[0, '#3c1608'], [0.2, '#702f10'], [0.4, '#a24a18'], [0.58, '#c86420'], [0.76, '#e27c2c'], [0.9, '#f49a48'], [1, '#ffbc74']],
  violet: [[0, '#2c1248'], [0.25, '#55288a'], [0.5, '#7c3cba'], [0.72, '#a05edc'], [0.86, '#d0a4f2'], [1, '#fff4ff']],
  gem: [[0, '#38205a'], [0.25, '#5c3490'], [0.5, '#8a50c0'], [0.68, '#b886da'], [0.84, '#f0dcfa'], [1, '#fff8ff']],
  bone: [[0, '#8e6242'], [0.4, '#d0a67c'], [0.75, '#f8dcb4'], [1, '#fff2dc']],
  eye: [[0, '#1c0e30'], [0.4, '#5a2c8c'], [0.75, '#9454d0'], [1, '#d8a8f8']],
  ink: [[0, '#140e12'], [0.6, '#3a1c10'], [1, '#6c3a1c']],
  white: [[0, '#c0acc4'], [0.6, '#f2eaf2'], [1, '#ffffff']],
  mouth: [[0, '#4a0c10'], [0.5, '#a02a22'], [1, '#e2604a']],
  tongue: [[0, '#b04038'], [0.6, '#f07864'], [1, '#ffa890']],
};

// ---- shared with Mesadrake ----------------------------------------------------------------------------------------------

/** Three nails on a foot at `at` (its sole's middle), turned `turn` degrees outwards: blunt, rooted in the toes. [x, y, length, half width]. */
export function nails(S, n, at, turn, list, { m = 'bone', skin, z = 1.1, hook = 0.25 }) {
  const a = turn * DEG; const X = [Math.cos(a), Math.sin(a), 0]; const Y = [Math.sin(a), -Math.cos(a), 0]; const P = (x, y, h) => add([at[0], at[1], h], add(mul(X, x), mul(Y, y)));
  for (const [i, [x, y, L, w]] of list.entries()) S.sweep(`nail ${n}${i}`, { pts: [P(x, y - 0.8, z + 0.25), P(x * 1.02, y + L * 0.4, z + 0.15), P(x * 1.05, y + L * 0.85, z - hook), P(x * 1.06, y + L, Math.max(0.05, z - 2 * hook - 0.1))], seg: 7, sides: 8, up: [0, 0, 1], whole: true, ao: 0.3, width: (t) => w * (1 - 0.35 * t) * (1 - ss(0.6, 1, t) ** 2 * 0.72), thick: (t) => w * 0.92 * (1 - ss(0.55, 1, t) ** 2 * 0.72), paint: ({ t, top, side }) => ({ m, s: 0.7 + 0.24 * top - 0.12 * Math.abs(side) ** 3 - 0.35 * ss(0.22, 0, t) }), skin });
}
/**
 * One boulder as a primitive for a field: it sits at `at` with its top along `n`, half as wide as `a` and long as `b` (along `up`), `h` high; its sides are knocked flat. `point` cuts it to an
 * off-centre point instead (0 none), leaning by `lean` [across, along].
 */
export function boulder({ at, n, up, a, b, h, point = 0, lean = [0, 0], seed = 1 }) {
  const N = unit(n); const Y = across(up, N); const X = cross(Y, N); const R = rng(seed * 131 + 7); const r = Math.max(a, b, h) * 1.25; const body = ell([a, b, h], [0, 0, 0]);
  const P = Array.from({ length: point ? 5 : 7 }, (_, i) => { const t = ((i + 0.25 + 0.5 * R()) / (point ? 5 : 7)) * Math.PI * 2; const tilt = point ? 0.62 + 0.12 * R() : 0.15 + 0.75 * R(); const d = unit([Math.cos(t) - 0.5 * (point ? lean[0] : 0), Math.sin(t) - 0.5 * (point ? lean[1] : 0), tilt]); const w = point ? dot(d, [lean[0] * a, lean[1] * b, h * 1.12]) : Math.hypot(d[0] * a, d[1] * b, d[2] * h) * (0.8 + 0.12 * R()); return [d, w]; });
  if (!point) P.push([unit([0.16 * (R() - 0.5), 0.16 * (R() - 0.5), 1]), h * 0.84]);
  return { lo: sub(at, [r, r, r]), hi: add(at, [r, r, r]), d: (x, y, z) => { const q = [x - at[0], y - at[1], z - at[2]]; const l = [dot(q, X), dot(q, Y), dot(q, N)]; let m = body.d(l[0] * (point ? 0.9 : 1), l[1] * (point ? 0.9 : 1), Math.min(l[2], point ? 0 : 99)); if (point) m = Math.max(m, l[2] > 0 ? Math.hypot(l[0] / a, l[1] / b) * Math.min(a, b) - Math.min(a, b) : m); for (const [d, w] of P) { const e = dot(l, d) - w; const k = 0.5; const g = Math.max(k - Math.abs(m - e), 0) / k; m = Math.max(m, e) + g * g * k * 0.25; } return m; } };
}
/** A heap of boulder() prims as one skin, dark in the seams, a tone for each stone. */
export function heap(S, name, f, list, { tones = [], m = 'rust', base = 0.56, ...o }) {
  for (const q of list) f.add(q, 0.06);
  S.surface(name, f, { crease: 0.9, ao: 0.42, colour: 1.1, error: 0.03, whole: true, ...o, paint: (p, n, { cav, ridge }) => { let a = 9; let b = 9; let w = -1; list.forEach((q, i) => { const d = q.d(...p); if (d < a) { b = a; a = d; w = i; } else if (d < b) b = d; }); if (a > 0.35) return { m, s: 0.12 }; return { m, s: base + (tones[w] ?? 0) + 0.24 * n[2] - 0.09 * n[0] - 0.09 * n[1] - 0.34 * cav + 0.3 * (ridge - 0.3) - 0.36 * ss(0.55, 0.05, b - a) }; } });
}

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const FEET = ['FL', 'FR', 'BL', 'BR'];
export const LEG = Object.fromEntries(FEET.map((n) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -0.8, FR: 0.8, BL: 0.8, BR: -0.8 }[n]; const q = n[0] === 'F' ? { hip: [6.4, -8.6, 13.6], knee: [7.6, -7.4 + d * 0.5, 8.4], ankle: [7.9, -9.6 + d, 3.2] } : { hip: [6.6, 9.2, 13.2], knee: [8.0, 7.6 + d * 0.5, 8.2], ankle: [7.9, 10.0 + d, 3.2] }; return [n, Object.fromEntries(Object.entries(q).map(([k, p]) => [k, [o * p[0], p[1], p[2]]]))]; }));
export const PIVOT = [0, 0.5, 14];
export const HEAD = { at: [0, -15.4, 25.4], pitch: 0, k: 2.3 };
const H = headFrame(HEAD);
const HF = (() => {
  const f = field([-5.0, -8.6, -5.4], [5.0, 5.0, 5.5], 0.125);
  f.add(ell([3.75, 3.6, 3.5], [0, 0.4, 0.4])); f.add(both(ell([1.9, 2.0, 1.75], [2.1, -0.6, -1.1])), 1.0);          // a broad skull with heavy cheeks
  f.add(cone([0, -1.8, -1.0], [0, -4.3, -2.0], 2.35, 1.75), 1.2); f.add(ell([1.75, 1.3, 1.45], [0, -4.9, -2.1]), 0.8);     // the snout
  f.add(ell([1.65, 2.2, 0.9], [0, -3.6, -3.0]), 0.7); f.add(both(cone([0.8, -3.6, 1.1], [3.0, -1.9, 2.2], 0.45, 0.6)), 0.8);        // the jaw, the brow
  f.add(ell([2.2, 2.7, 1.7], [0, -0.1, 2.9]), 1.0);
  return f;
})();
const lipZ = (x, y) => -2.95 + 0.2 * Math.max(0, y + 4.8) - 0.06 * x * x + 0.3 * ss(-2.8, -1.9, y);
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [2.2, 0.35], { sink: 0, flat: 0.35, side: 0.9, tilt: 17 })]));
const ER = [3.0, 2.6];
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k * 0.95, 0.24, ER[1] / HEAD.k * 0.95], EYES[s].local.at, EYES[s].local.axes), 0.35);
export const JAW = { hinge: [-1.2, -2.0], open: 21 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 1.75, yc: -2.3, yb: -1.6, dome: [0.45, 0.4], wall: 0.3 });
export const TAIL = [[0, 12.5, 13.4], [2.2, 18.2, 12.0], [6.0, 22.6, 11.2], [10.4, 25.0, 12.0], [13.6, 25.6, 14.0]]; const TR = [6.4, 5.0, 3.6, 2.3, 1.6];
export const J = {
  body: [0, 3.0, 14.0], chest: [0, -5.0, 15.6], head: [0, -10.8, 21.6], jaw: H.p([0, ...JAW.hinge]),
  ear: { L: H.p([3.3, 0.4, 0.4]), R: H.p([-3.3, 0.4, 0.4]) }, tail: [0, 1, 2].map((i) => spline(TAIL, (i / 3) * 0.92)),
};

// ---- skin weights -----------------------------------------------------------------------------------------------------

const tailU = (p) => { let m = 1e9; let u = 0; for (let i = 0; i <= 24; i++) { const d = Math.hypot(...sub(p, spline(TAIL, i / 24))); if (d < m) { m = d; u = i / 24; } } return u; };
const tailW = (p) => chainW('tail', 3, 'body', tailU(p));
const trunk = skinBy([
  ['body', ell([9, 9, 7], [0, 4.6, 15])], ['chest', ell([8.4, 7.5, 7.4], [0, -6.0, 15.6])],
  ...FEET.flatMap((n) => [[`leg${n}`, cone(add(LEG[n].hip, [0, 0, -1.4]), LEG[n].knee, 3.4, 3.4)], [`shin${n}`, cone(LEG[n].knee, add(LEG[n].ankle, [0, 0, 1.4]), 3.2, 3.0)], [`foot${n}`, ell([3.4, 3.7, 2.0], add(LEG[n].ankle, [0, -0.7, -1.8]))]]),
], 3.6);
const bodyW = (p) => { const k = ss(11.0, 14.5, p[1]) * ss(6.5, 9, p[2]); return k <= 0 ? trunk(p) : [...trunk(p).map(([j, w]) => [j, w * (1 - k)]), ...tailW(p).map(([j, w]) => [j, w * k])]; };
const backW = (p) => { const k = ss(12.5, 16.5, p[1]); const c = ss(1, -7, p[1]) * 0.8; return [['body', (1 - k) * (1 - c)], ['chest', (1 - k) * c], ...tailW(p).map(([j, w]) => [j, w * k])]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(772);
  const f = body(S); stones(S, R); head(S); eyes(S); frills(S);
  marks(S, f);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

const TURN = { FL: 8, FR: -8, BL: 12, BR: -12 };
function body(S) {
  const f = field([-13.6, -19.4, -0.4], [18.6, 29, 27.4], 0.27);
  f.add(ell([8.6, 9.6, 6.8], [0, 5.4, 15.6])); f.add(ell([8.2, 7.4, 7.4], [0, -5.4, 15.8]), 3); f.add(cone([0, -8.0, 17], [0, -13.0, 22.4], 6.4, 5.4), 2.4);          // trunk and neck
  for (let i = 0; i < 24; i++) f.add(cone(spline(TAIL, i / 24), spline(TAIL, (i + 1) / 24), spline1(TR, i / 24), spline1(TR, (i + 1) / 24)), i ? 0.4 : 2);
  for (const n of FEET) {
    const q = LEG[n]; const F = n[0] === 'F'; const a = TURN[n] * DEG; const X = [Math.cos(a), Math.sin(a), 0]; const Y = [Math.sin(a), -Math.cos(a), 0]; const P = (x, y, z) => add([q.ankle[0], q.ankle[1], z], add(mul(X, x), mul(Y, y))); const B = [X, mul(Y, -1), [0, 0, 1]];
    f.add(ell(F ? [3.9, 4.4, 5.2] : [4.2, 5.4, 5.6], add(q.hip, [Math.sign(q.hip[0]) * 0.6, 0, -1.6])), 1.5); f.add(cone(q.knee, add(q.ankle, [0, 0, 0.4]), 3.7, 3.3), 1.6);
    f.add(ell([3.9, 4.1, 2.6], P(0, 0.5, 1.9), B), 1.0); for (const x of [-2.2, 0, 2.2]) f.add(ell([1.45, 1.7, 1.6], P(x, 3.5 - 0.16 * x * x, 1.35), B), 0.4);
  }
  f.sub(rbox([40, 40, 4], [0, 0, -4], 0.05), 0.25);
  const patchy = (p) => { let m = 0; for (const n of FEET) { const h = LEG[n].hip; const c = [h[0] + Math.sign(h[0]) * 4.4, h[1] - 0.9, h[2] - 2.2]; m = Math.max(m, ss(1.08, 0.94, Math.hypot((p[1] - c[1]) / 2.7, (p[2] - c[2]) / 3.7)) * ss(1.5, 3.4, Math.sign(h[0]) * p[0] - 3)); } return m; };
  S.surface('body', f, {
    tris: 5600, crease: 1.4, ao: 0.42, whole: true, colour: 0.9, error: 0.03, skin: bodyW,
    paint: (p, n, { cav, ridge }) => {
      if (p[2] > 21 && p[1] > -6) return { m: 'rust', s: 0.1 };
      const leg = p[2] < 6 && p[1] < 16; const front = ss(-9.5, -11.5, p[1]) * ss(6.5, 4.0, Math.abs(p[0])) * ss(9.4, 12, p[2]); const s = 0.57 + 0.17 * n[2] - 0.6 * cav + 0.2 * (ridge - 0.28);
      if (leg && p[2] < 4.9 + ankleDip(p)) return { m: 'rust', s: s + 0.06 };
      return { m: 'hide', s: s + 0.22 * patchy(p) + 0.15 * front - 0.12 * ss(16, 21, p[2]) - 0.08 * ss(12, 9, p[2]) * (1 - Math.abs(n[0])) };
    },
  });
  for (const n of FEET) nails(S, n, LEG[n].ankle, TURN[n], [[-2.35, 4.0, 1.8, 1.0], [0, 4.9, 1.9, 1.08], [2.35, 4.0, 1.8, 1.0]], { skin: on(`foot${n}`) });
  thorn(S, 'tail tip', { at: spline(TAIL, 0.93), n: [0.86, 0.12, 0.62], up: [-0.4, 0, 1], foot: [[-1.7, -0.6], [-0.9, -1.6], [0.9, -1.6], [1.7, -0.6], [1.0, 1.5], [-1.0, 1.5]], L: 7.4, g: 0.36, k: 0.92, tip: [0, 2.4], skin: on('tail3'), sink: 1.4, light: [-0.4, -0.2, 0.9], tone: 0.02 });
  return f;
}
const nearLeg = (p) => FEET.reduce((a, n) => (Math.hypot(p[0] - LEG[n].ankle[0], p[1] - LEG[n].ankle[1]) < Math.hypot(p[0] - LEG[a].ankle[0], p[1] - LEG[a].ankle[1]) ? n : a), 'FL');
/** The ring round an ankle hangs lower on the outside and in front, as if tied on. */
const ankleDip = (p) => { const q = LEG[nearLeg(p)].ankle; return 0.5 * Math.sin(Math.atan2((p[0] - q[0]) * Math.sign(q[0]), -(p[1] - q[1])) * 1 + 0.6) + 0.25 * Math.sin(3 * Math.atan2(p[0] - q[0], p[1] - q[1])); };

/** What is painted on it: rings round the ankles, the collar and the V under it. */
function marks(S, f) {
  for (const n of FEET) { const q = LEG[n].ankle; const lo = [q[0] - 5.6, q[1] - 6, 3.4]; const hi = [q[0] + 5.6, q[1] + 5.6, 9]; skinPatch(S, `ring ${n}`, f, lo, hi, (p) => Math.max(Math.abs(p[2] - 6.05 - ankleDip(p) - 0.0) - 1.05, Math.hypot(p[0] - q[0], p[1] - q[1]) - 5.2), { h: 0.24, by: 0.15, tris: 330, ao: 0.35, skin: bodyW, paint: (p, m) => ({ m: 'violet', s: 0.5 + 0.18 * m[2] }) }); const g = (t) => { const d = [Math.sin(t) * Math.sign(q[0]), -Math.cos(t), 0]; const p = [q[0] + d[0] * 5, q[1] + d[1] * 5, 0]; return [p[0], p[1], 6.35 + ankleDip(p)]; }; decal(S, `ring light ${n}`, f, { pts: [2.2, 2.5, 2.8, 3.1].map(g), w: (t) => 0.5 * Math.sin(Math.PI * mix(0.1, 0.9, t)) ** 0.5, seg: 8, m: 'violet', s: 0.97, lift: 0.21, ao: 0, skin: bodyW }); }
  const V = (w, z0, z1) => [[-w, z1], [-w * 0.5, mix(z0, z1, 0.42)], [0, z0], [w * 0.5, mix(z0, z1, 0.42)], [w, z1]].map(([x, z]) => { let y = -19; while (f.at(x, y, z) > 0 && y < 0) y += 0.05; return [x, y, z]; });
  decal(S, 'collar', f, { pts: V(6.2, 13.6, 18.4), w: (t) => 1.3 * (0.72 + 0.28 * Math.sin(Math.PI * t)), seg: 20, across: 4, line: true, m: 'violet', s: 0.52, shade: (t, x) => (x * (t < 0.5 ? 1 : 1) < -0.7 && Math.abs(t - 0.5) < 0.2 ? 0.95 : 0.52), lift: 0.1, ao: 0.3, skin: bodyW });
  decal(S, 'collar low', f, { pts: V(2.6, 10.9, 12.6), w: (t) => 0.62 * Math.sin(Math.PI * mix(0.12, 0.88, t)) ** 0.5, seg: 12, across: 3, line: true, m: 'violet', s: 0.5, lift: 0.1, ao: 0.3, skin: bodyW });
}

/** The heap on its back: great boulders, the ridge ones cut to points, then lumps in two rows down the tail. */
const SC = [0, 3.4, 17.8]; const SR = [9.9, 13.2, 14.4];
function stones(S, R) {
  const j = (a) => (R() * 2 - 1) * a; const list = []; const tones = [];
  const put = (th, y, a, b, h, point = 0, lean = [0, 0]) => { const q = Math.sqrt(Math.max(0.05, 1 - ((y - SC[1]) / SR[1]) ** 2)); const d = [Math.sin(th * DEG), Math.cos(th * DEG)]; const at = [SC[0] + d[0] * SR[0] * q, y, SC[2] + d[1] * SR[2] * q]; const n = unit([d[0] / SR[0], (y - SC[1]) / SR[1] ** 2 * 1.0, d[1] / SR[2]]); list.push(boulder({ at: add(at, mul(n, -0.35 * h)), n, up: [0, -1, 0.2], a: a * 1.18, b: b * 1.18, h: h * (point ? 1.3 : 1.08), point, lean, seed: list.length + 3 })); tones.push(j(0.06)); };
  // the ridge, the shoulders with the great ones, the low row
  put(0, -1.4, 4.4, 4.2, 4.4, 1, [0.1, -0.35]); put(4, 5.6, 4.2, 4.4, 4.6, 1, [-0.15, -0.4]); put(-3, 11.6, 3.6, 3.6, 4.2, 1, [0.1, -0.4]); put(0, 15.4, 2.8, 2.6, 3.2, 1, [0, -0.3]);
  for (const o of [1, -1]) {
    const k = o > 0 ? 0 : 0.7; put(o * 48, -5.0 + k, 3.6, 3.7, 3.0); put(o * 43, 1.8 + k, 4.7, 4.5, 3.4); put(o * 47, 9.2 + k, 4.2, 3.9, 3.2, o > 0 ? 1 : 0, [0.1, -0.3]); put(o * 52, 14.4, 2.8, 2.6, 2.5);
    put(o * 83, -4.6 - k, 3.3, 3.3, 2.5); put(o * 80, 1.4 - k, 3.8, 3.9, 2.8); put(o * 81, 8.2 - k, 3.6, 3.7, 2.7); put(o * 86, 13.4 - k, 2.6, 2.7, 2.2);
  }
  // the long slab that leans over the neck
  const slab = [0.3, -7.6, 32.4]; list.push(boulder({ at: slab, n: [0, -0.66, 0.72], up: [0, 0.7, 0.7], a: 4.7, b: 7.4, h: 2.9, seed: 91 })); tones.push(0.04);
  const f = field([-14.8, -15.4, 14], [14.8, 20.6, 41], 0.25); f.add(ell(mul(SR, 0.93), SC)); f.and({ d: (x, y, z) => 17.2 - z + 1.6 * ss(10, 17, y) * 0 }, 0.6);
  heap(S, 'boulders', f, list, { tones, tris: 5600, skin: backW });
  // down the tail
  const t = field([-6, 13, 10], [16, 30, 26], 0.22); const list2 = [];
  [[0.1, 3.3, 0], [0.27, 2.9, 1], [0.42, 2.5, 0], [0.56, 2.1, 1], [0.69, 1.7, 0], [0.8, 1.4, 1]].forEach(([u, r]) => { const c = spline(TAIL, u); const tan = unit(sub(spline(TAIL, u + 0.02), spline(TAIL, u - 0.02))); const s = cross(tan, [0, 0, 1]); for (const o of [1, -1]) { const q = add(add(add(c, mul(s, o * r * 0.86)), [0, 0, spline1(TR, u) * 0.86]), mul(tan, o * 0.45 * r)); list2.push(boulder({ at: q, n: add(mul(s, 0.5 * o), [0, 0, 1]), up: tan, a: r, b: r * 1.05, h: r * 0.95, seed: 40 + list2.length })); } });
  heap(S, 'tail stones', t, list2, { tris: 1300, skin: tailW });
}

/** The forehead's outline: below 0 where the skin is rust, above the violet band. */
const bandZ = (x) => { const a = Math.abs(x); return 1.0 + 1.35 * ss(0, 2.4, a) + 0.18 * a; };
function head(S) {
  const sh = (p, n, { cav, ridge }) => 0.62 + 0.16 * n[2] - 0.55 * cav + 0.2 * (ridge - 0.28) - 0.06 * n[0] - 0.2 * ss(1.0, 3.6, p[1]); const F0 = MOUTH.F0;
  S.surface('head', HF, { place: H, tris: 4600, crease: 0.8, ao: 0.3, colour: 1.1, error: 0.02, whole: true, skin: (p) => MOUTH.weights(H.back(p)), paint: (p, n, q) => { const inn = MOUTH.inside(p, 0.6); if (inn) return inn; if (p[1] < 1.2 && p[2] > bandZ(p[0]) + 0.3) return { m: 'violet', s: 0.4 }; const around = ss(1.35, 0.9, Math.hypot((Math.abs(p[0]) - 2.2) / 1.5, (p[2] - 0.2) / 1.3)); return { m: 'hide', s: sh(p, n, q) + 0.1 * around - 0.24 * ss(-1.6, -3.6, p[2]) - 0.12 * ss(1.4, 0, Math.abs(p[0])) * ss(-1.2, 0.3, p[2]) }; } });
  // the rust brow and, under it, the violet band that dips between the eyes
  const box = [[-4.8, -5.4, -0.6], [4.8, 4.8, 5.4]]; const back = (p) => p[1] - 1.4;
  skinPatch(S, 'band', F0, ...box, (p) => Math.max((bandZ(p[0]) - p[2]) * 0.8, back(p), (p[2] - bandZ(p[0]) - 1.7) * 0.8), { h: 0.11, by: 0.07, tris: 900, place: H, skin: on('head'), paint: (p, n) => { return { m: 'violet', s: 0.5 + 0.16 * n[2] }; } });
  for (const [i, l] of [[[-1.35, 2.15], [-0.95, 1.65]], [[-0.72, 1.72], [-0.42, 1.3]], [[0.28, 1.4], [0.62, 1.66]]].entries()) decal(S, `fleck ${i}`, F0, { pts: [l[0], lerp3([...l[0], 0], [...l[1], 0], 0.5), l[1]].map(([x, z]) => MOUTH.front(x, z)), w: (t) => 0.13 * Math.sin(Math.PI * mix(0.15, 0.9, t)) ** 0.6, seg: 5, m: 'white', s: 1, lift: 0.11, ao: 0, place: H, skin: on('head') });
  skinPatch(S, 'brow', F0, ...box, (p) => Math.max((bandZ(p[0]) + 1.15 - p[2]) * 0.8 - 0 * back(p), p[1] - 3.3 - 0.4 * p[2]), { h: 0.11, by: 0.08, tris: 1300, place: H, skin: on('head'), paint: (p, n, q) => ({ m: 'rust', s: sh(p, n, q) - 0.02 }) });
  for (const o of [1, -1]) decal(S, `nostril ${o}`, F0, { pts: [[0.95, -1.5], [1.12, -1.75], [1.2, -2.05]].map(([x, z]) => MOUTH.front(x * o, z)), w: (t) => 0.13 * Math.sin(Math.PI * mix(0.1, 0.92, t)) ** 0.7, seg: 6, m: 'ink', s: 0.5, lift: 0.03, ao: 0, place: H, skin: on('head') });
  // the horn: thick at the root, blunt, curving up
  const hornP = [[0, -4.0, -1.9], [0, -5.6, -1.6], [0, -6.8, -0.6], [0, -7.5, 0.8], [0, -7.7, 2.3]].map((p) => H.p(p));
  S.sweep('horn', { pts: hornP, seg: 14, sides: 12, up: (t, d) => across([0, 1, 0.4], d), whole: true, caps: false, ao: 0.3, width: (t) => 3.05 * (1 - 0.3 * t) * (1 - ss(0.25, 1, t) ** 1.35 * 0.96), thick: (t) => 2.9 * (1 - 0.3 * t) * (1 - ss(0.25, 1, t) ** 1.35 * 0.96), bump: (t) => 0.035 * Math.sin(t * 34) * ss(0.9, 0.4, t), paint: ({ t, top, side }) => ({ m: 'hide', s: 0.5 - 0.1 * top + 0.27 * ss(0.08, 0.7, t) - 0.1 * Math.abs(side) ** 3 }), skin: on('head') });
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -3.9, -3.35], tongueR: [0.9, 1.4, 0.2], teeth: [['fang', 1.35, -4.6, 0.42, 1, 0.42], ['tooth', 0.8, -4.9, 0.32, 0, 0.36]], lip: lipZ });
}
function eyes(S) {
  const lid = (x) => 0.5 * ER[1] + 0.26 * x;   // a heavy lid that comes down towards the snout
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s);
    layEye(S, E, MOUTH.F0, H, HEAD.k, () => glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.4, k: 0.9, lid, joint: `eye${s}`, layers: [
      { at: [0.05 * o, -0.15], r: [ER[0] * 0.93, ER[1] * 0.92], m: 'white', s: (x, z) => 0.95 - 0.4 * ss(0.2, 1.1, z), rings: 4 }, { at: [-0.75 * o, -0.2], r: [1.05, 1.4], m: 'eye', s: (x, z) => mix(0.45, 0.85, ss(0.8, -1.4, z)), rings: 3 }, { at: [-0.8 * o, -0.15], r: [0.5, 0.78], m: 'ink', s: 0.05 }, { at: [-0.95, 0.4], r: [0.36, 0.36], m: 'white', s: 1, glow: 0.3 },
    ] }), { lens: [...ER, 0.4] });
    lids(S, s, E, ER, 0.32);
    // the black upper lid, on the skin just over the lens
    const pts = [[-1.02, 0.0], [-0.5, 0.42], [0.1, 0.68], [0.7, 0.86], [1.12, 0.72]].map(([x, z]) => E.on(x * o * ER[0], z * ER[1], 0.05));
    S.sweep(`lid ${s}`, { pts, seg: 12, sides: 6, up: mul(E.axes[1], -1), width: (t) => 0.2 + 0.42 * Math.sin(Math.PI * clamp(t * 0.8 + 0.1)) * ss(0, 0.7, t), thick: 0.2, ao: 0, whole: true, paint: () => ({ m: 'ink', s: 0.12 }), skin: on(`eye${s}`) });
  }
}

/** A fan behind each cheek: a golden ray along its upper edge, violet skin with white streaks behind it. */
function frills(S) {
  const K = kit(S, RAMPS);
  for (const s of SIDES) {
    const o = sideOf(s); const P = (l) => l.map(([x, y, z]) => H.p([x * o, y, z])); const face = [0.62 * o, -0.72, 0.1];
    const roots = P([[2.6, 0.5, 2.1], [3.3, 0.35, 1.2], [3.5, 0.3, 0.3], [3.45, 0.3, -0.6], [3.1, 0.3, -1.4]]); const tips = P([[4.3, 2.9, 5.3], [5.8, 4.2, 3.6], [6.3, 4.0, 1.4], [6.2, 2.5, -0.8], [5.2, 0.7, -2.5]]);
    const skin = (p, u, v) => { const k = ss(0.02, 0.22, v); return [['head', 1 - k], [`ear${s}`, k]]; };
    sail(S, K, `frill ${s}`, { roots, tips, r: 0.5, cut: 0.26, reach: 0.92, m: 'violet', s: 0.3, face, tris: 1000, nu: 7, thick: 0.2, puff: 0.35, skin, paint: ({ x, v }) => ({ m: 'violet', s: 0.46 + 0.14 * Math.sin(Math.PI * x) - 0.12 * ss(0.2, 0, v) + 0.06 * v }) });
    const web = (i, x, v) => { const t = v * 0.92 * (1 - 0.26 * Math.sin(Math.PI * x) ** 0.8); const n = unit(face); return add(lerp3(lerp3(roots[i], tips[i], t), lerp3(roots[i + 1], tips[i + 1], t), x), mul(n, 0.35 * Math.sin(Math.PI * x) * Math.sin(Math.PI * v))); };
    for (const [i, x, v0, v1, w] of [[0, 0.55, 0.45, 0.9, 0.4], [1, 0.45, 0.2, 0.97, 0.66], [2, 0.5, 0.35, 0.97, 0.6], [3, 0.45, 0.4, 0.95, 0.42]]) S.sweep(`streak ${s}${i}`, { pts: [0, 0.35, 0.7, 1].map((t) => web(i, x + 0.07 * Math.sin(t * 5 + i), mix(v0, v1, t))), seg: 7, sides: 4, up: face, whole: true, caps: false, ao: 0.1, round: 1, width: (t) => w * Math.sin(Math.PI * mix(0.08, 0.86, t)) ** 0.8, thick: 0.17, paint: () => ({ m: 'violet', s: 0.96 }), skin: (p, { t }) => skin(p, 0, mix(v0, v1, t)) });
    S.sweep(`frill edge ${s}`, { pts: [H.p([1.9 * o, 0.2, 1.2]), lerp3(roots[0], tips[0], 0.05), lerp3(roots[0], tips[0], 0.55), add(tips[0], [0, 0, 1.4])], seg: 10, sides: 8, up: face, whole: true, ao: 0.3, caps: false, width: (t) => 1.45 * (1 - ss(0.35, 1, t) ** 1.4 * 0.96), paint: ({ n, t }) => ({ m: 'hide', s: 0.6 + 0.16 * n[2] + 0.14 * t }), skin: (p, { t }) => skin(p, 0, t) });
    S.sweep(`frill foot ${s}`, { pts: [H.p([2.2 * o, 0.2, -0.6]), roots[4], lerp3(roots[4], tips[4], 0.7)], seg: 7, sides: 7, up: face, whole: true, ao: 0.3, caps: false, width: (t) => 0.8 * (1 - ss(0.3, 1, t) ** 1.4 * 0.96), paint: ({ n }) => ({ m: 'hide', s: 0.58 + 0.16 * n[2] }), skin: (p, { t }) => skin(p, 1, t * 0.7) });
  }
}

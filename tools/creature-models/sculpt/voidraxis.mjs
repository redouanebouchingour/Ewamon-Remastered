// Voidraxis (legendary): a cosmic serpent-dragon standing up out of its own figure-eight, the night sky under its skin.
//
// From the sprite: a long body in a figure-eight, the big loop to its left and the small one to its right crossing behind
// the neck; indigo with blue nebula along the back, bright violet on the throat and the belly, a web of glowing lilac
// cracks in hexagons, star specks; a saw of small fins down the spine; thin arms with four long hooked claws, the right
// one held out; a long-snouted head with the mouth open, white-hot eyes in a violet haze, purple spines over the
// crown, a huge streaming mane with teal and violet sheens, two long whiskers off the jaw and two curling off the snout;
// the tail ends in a frond of blades. The head looks straight ahead (-Y) where the art draws it in profile.
import { DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { lock, pastBend } from './lib/parts.mjs';

const RAMPS = {
  hide: [[0, '#070414'], [0.22, '#170b42'], [0.42, '#2f1e6c'], [0.6, '#4b3596'], [0.78, '#7450c4'], [0.92, '#a988e6'], [1, '#e0ccff']],
  night: [[0, '#060414'], [0.25, '#110d40'], [0.48, '#1f2080'], [0.68, '#3148b8'], [0.86, '#5c93ea'], [1, '#bfeaff']],
  violet: [[0, '#14042a'], [0.28, '#400a68'], [0.5, '#6c169e'], [0.72, '#a034cc'], [0.9, '#d484f8'], [1, '#f6dcff']],
  teal: [[0, '#070618'], [0.26, '#17184e'], [0.48, '#264a78'], [0.7, '#3f8ca0'], [0.88, '#7ed0cc'], [1, '#d0fff4']],
  line: [[0, '#8a3ae8'], [0.5, '#cf94ff'], [1, '#fff4ff']],
  claw: [[0, '#4a2c86'], [0.5, '#b48ae8'], [1, '#fdf0ff']],
  mouth: [[0, '#1a0524'], [1, '#8a2a96']],
  eye: [[0, '#5a38ff'], [0.35, '#6ab0ff'], [0.55, '#ffb070'], [0.78, '#ffe8b8'], [1, '#ffffff']],
  ink: [[0, '#04020c'], [1, '#160a38']],
};

// ---- the body: [x, y, z], radius, the way its back looks -----------------------------------------------------------------
const PATH = [
  [[0.0, -5.6, 31.6], 2.0, [0, 0.5, 1]], [[0.3, -1.6, 32.4], 2.35, [0, 0.6, 0.9]], [[0.3, 1.2, 28.8], 2.75, [0, 1, 0.2]], [[-1.4, -0.4, 23.8], 3.25, [0, 1, 0.1]], [[-3.4, -3.2, 18.6], 3.65, [0, 1, 0]],
  [[-3.4, -4.6, 13.2], 3.7, [0, 1, 0.2]], [[0.2, -4.6, 9.2], 3.6, [0, 0.75, 0.6]], [[6.6, -3.8, 7.4], 3.5, [0.1, 0.55, 0.75]], [[13.0, -2.2, 9.4], 3.4, [0.7, 0.5, 0.1]], [[16.4, 0.0, 14.6], 3.3, [1, 0.35, 0.1]],
  [[14.8, 1.8, 20.2], 3.2, [0.7, 0.2, 0.75]], [[9.4, 3.0, 22.0], 3.05, [0, 0.2, 1]], [[4.0, 4.6, 18.8], 2.9, [-0.3, 0.6, 0.8]], [[-2.6, 5.4, 15.6], 2.75, [0, 0.7, 0.8]], [[-9.4, 4.0, 14.0], 2.6, [-0.4, 0.3, 0.9]],
  [[-13.0, 1.8, 9.4], 2.4, [-1, 0.2, 0.1]], [[-10.8, 0.2, 4.2], 2.15, [-0.5, 0.6, -0.1]], [[-4.6, 0.2, 2.1], 1.9, [0, 0.9, 0.5]], [[2.4, 1.0, 1.7], 1.6, [0, 0.8, 0.6]], [[8.0, 2.0, 3.2], 1.15, [0.6, 0.6, -0.2]], [[10.4, 2.8, 7.0], 0.55, [1, 0.3, 0]],
];
export const N = PATH.length - 1;
const P3 = PATH.map((q) => q[0]); const PR = PATH.map((q) => q[1]); const PU = PATH.map((q) => q[2]);
export const at = (x) => spline(P3, x / N); export const rad = (x) => spline1(PR, x / N);
export const tanAt = (x) => unit(sub(at(Math.min(N, x + 0.04)), at(Math.max(0, x - 0.04))));
export const backAt = (x) => { const i = Math.min(N - 1, Math.floor(x)); return across(lerp3(PU[i], PU[i + 1], x - i), tanAt(x)); };
/** A point on the skin: `x` along the body, `a` round it (0 its back, half a turn its belly). */
export const skinAt = (x, a, lift = 0) => { const T = tanAt(x); const U = backAt(x); const B = cross(T, U); const n = add(mul(U, Math.cos(a)), mul(B, Math.sin(a))); return { p: add(at(x), mul(n, rad(x) + lift)), n }; };

/** The spine's joints and where along the body each one turns; the neck counts down to the head, the loops up to the tail. */
export const SPINE = [['head', 0.7], ['neck4', 2.0], ['neck3', 3.2], ['neck2', 4.4], ['neck1', 5.7], ['root', null], ['loop1', 7.8], ['loop2', 9.8], ['loop3', 12], ['tail1', 13.8], ['tail2', 15.4], ['tail3', 16.9], ['tail4', 18.4]];
export const J = {};
for (const [n, x] of SPINE) if (x !== null) J[n] = at(x);
/** Weights along the body. */
export function bodyW(x) {
  const cut = [0.7, 2.0, 3.2, 4.4, 5.7, 7.8, 9.8, 12, 13.8, 15.4, 16.9, 18.4];   // the borders between SPINE's entries
  let i = 0; while (i < cut.length && x > cut[i]) i++;
  const names = SPINE.map((s) => s[0]); const soft = 0.55;
  if (i < cut.length && cut[i] - x < soft) { const f = ss(cut[i] - soft, cut[i] + soft, x); return [[names[i], 1 - f], [names[i + 1], f]]; }
  if (i > 0 && x - cut[i - 1] < soft) { const f = ss(cut[i - 1] - soft, cut[i - 1] + soft, x); return [[names[i - 1], 1 - f], [names[i], f]]; }
  return [[names[i], 1]];
}

J.head = [0, -4.4, 31.6];
export const HEAD = { at: [0, -7.4, 31.8], pitch: 6, k: 1.16 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
export const headPlace = placeAt(HEAD.at, HB, HEAD.k);
const mir = (p) => [-p[0], p[1], p[2]];
J.jaw = headPlace.p([0, 0.0, -1.2]);
J.eye = { L: headPlace.p([1.95, -2.35, 0.75]), R: headPlace.p([-1.95, -2.35, 0.75]) };
J.shoulder = { L: [-0.6, -5.0, 17.6], R: [-6.4, -5.0, 17.6] };
J.elbow = { L: [3.4, -7.4, 15.0], R: [-10.6, -5.8, 15.8] };
J.wrist = { L: [3.2, -11.2, 16.6], R: [-13.0, -9.4, 18.8] };
/** Each hand's own frame [x, y, z]: y out of its back, z the way its fingers point. */
export const HANDS = Object.fromEntries([['L', 1], ['R', -1]].map(([s, m]) => { const z = unit(add(unit(sub(J.wrist[s], J.elbow[s])), [m * 0.15, -0.1, 0.25])); const y = across([m * 0.2, 0.1, 1], z); return [s, [cross(y, z), y, z]]; }));
J.claw = Object.fromEntries(['L', 'R'].map((s) => [s, add(J.wrist[s], mul(HANDS[s][2], 2.2))]));
J.maneT = headPlace.p([0, 1.6, 2.2]); J.maneL = headPlace.p([2.4, 1.6, 0.2]); J.maneR = headPlace.p([-2.4, 1.6, 0.2]); J.mane1 = [0.2, 1.4, 31.6]; J.mane2 = [0.2, 3.6, 27.2];
/** The long whiskers off the jaw corners. */
export const WHISKER = [[2.0, -7.2, 30.4], [4.6, -6.6, 28.0], [8.4, -4.4, 27.0], [12.4, -1.6, 28.4], [16.0, 1.0, 27.6], [19.0, 3.0, 28.8]];
J.whis = { L1: WHISKER[0], R1: mir(WHISKER[0]), L2: spline(WHISKER, 0.45), R2: mir(spline(WHISKER, 0.45)) };

/** What a form may change: its ramps, which ramp the horns, whiskers, cheeks and the mass under the mane take, and whole parts of its own. */
export const VOID = { ramps: RAMPS, m: { horn: 'violet', whisk: 'violet', cheek: 'teal', mass: 'teal' } };
export function make(o = VOID) {
  const S = sculpture(o.ramps); S.names = Object.keys(o.ramps);
  const R = rng(77); const jit = (a) => (R() * 2 - 1) * a;
  (o.body ?? body)(S); (o.web ?? web)(S, R, jit); (o.stars ?? stars)(S, R); (o.fins ?? fins)(S); arms(S); head(S, o); mane(S, R, jit, o); whiskers(S, o); (o.frond ?? frond)(S); o.extra?.(S, R, jit);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.004 });
}
export const build = () => make();

const hash = (x, y, z) => { const s = Math.sin(x * 1.7 + y * 2.3 + z * 1.1) + Math.sin(x * 0.9 - z * 2.1 + 1.3) + Math.sin(y * 1.9 + z * 0.7 + 4.1); return s / 3; };

function body(S) {
  const sides = 14;
  S.sweep('body', {
    pts: P3, seg: 116, sides, up: (t) => backAt(t * N), width: (t) => rad(t * N), thick: (t) => rad(t * N), ao: 0.6, caps: false,
    paint: ({ t, a, top, p }) => {
      const x = t * N; const throat = ss(8.5, 5.0, x);                                       // the violet of the throat and chest fades out into the coil
      const belly = ss(0.35, -0.65, top); const neb = Math.max(0, hash(p[0] * 0.55, p[1] * 0.55, p[2] * 0.55));
      if (belly * (0.45 + 0.55 * throat) > 0.32) return { m: 'violet', s: 0.2 + 0.26 * throat + 0.2 * belly + 0.05 * Math.sin(a * 2) };
      return { m: 'night', s: 0.2 + 0.18 * ss(0.1, 0.9, top) + 0.75 * neb ** 1.4 };
    },
    skin: (p, { t }) => bodyW(t * N),
  });
}

function web(S, R, jit) {
  // a net of hexagons over the skin: nodes on staggered rings, each joined to its neighbours; some links are missing
  const around = 6; const rows = 38; const x0 = 1.9; const x1 = 18.6;
  const node = new Map();
  const get = (i, j) => { const J2 = ((j % around) + around) % around; const k = `${i}.${J2}`; if (!node.has(k)) { const x = x0 + ((x1 - x0) * (i + 0.46 * ((i + J2) % 2 ? 1 : -1))) / rows; node.set(k, { x: x + jit(0.05), a: (J2 / around) * 2 * Math.PI + jit(0.13) }); } return node.get(k); };
  const link = (A, B, n) => {
    let da = B.a - A.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    const on = [0, 0.5, 1].map((u) => { const x = mix(A.x, B.x, u); return skinAt(x, A.a + da * u + (u === 0.5 ? jit(0.05) : 0), 0.0); });
    const w = 0.1 + 0.09 * R(); const x = (A.x + B.x) / 2; const thin = Math.min(1, rad(x) / 2.6); const hot = 0.35 + 0.6 * R();
    S.sweep(`web ${n}`, { pts: on.map((q) => q.p), seg: 2, sides: 3, up: on[1].n, width: () => w * thin, thick: 0.13, caps: false, ao: 0.15, occludes: false, paint: () => ({ m: 'line', s: hot, glow: 0.45 * hot }), skin: () => bodyW(x) });
  };
  let n = 0;
  for (let i = 0; i < rows; i++) for (let j = 0; j < around; j++) {
    if (((i + j) % 2 === 0) && R() > 0.16) link(get(i, j), get(i, j + 1), n++);                 // round the body: every other one
    if (R() > 0.1 && i + 1 < rows) link(get(i, j), get(i + 1, j), n++);                          // along it
  }
}

function stars(S, R) {
  for (let i = 0; i < 46; i++) {
    const x = 6 + R() * 11; const q = skinAt(x, (R() * 2 - 1) * 2.0, 0.0); const r = 0.12 + 0.14 * R() ** 2;
    S.sweep(`star ${i}`, { pts: [add(q.p, mul(tanAt(x), -r * 1.6)), q.p, add(q.p, mul(tanAt(x), r * 1.6))], seg: 2, sides: 4, up: q.n, width: (t) => r * Math.sin(Math.PI * t) + 0.005, caps: false, ao: 0, occludes: false, paint: () => ({ m: i % 3 ? 'night' : 'line', s: 1, glow: 0.7 }), skin: () => bodyW(x) });
  }
}

function fins(S) {
  // the saw down the spine: small blades leaning back towards the tail
  for (let i = 0; i < 62; i++) {
    const x = 2.2 + i * 0.27; const r = rad(x); const h = 0.5 + 0.3 * r * (1 + 0.25 * Math.sin(i * 1.7)); const q = skinAt(x, 0, -0.25); const T = tanAt(x);
    S.sweep(`fin ${i}`, { pts: [q.p, add(q.p, add(mul(q.n, h * 0.7), mul(T, h * 0.35))), add(q.p, add(mul(q.n, h * 1.05), mul(T, h * 1.15)))], seg: 3, sides: 4, up: cross(T, q.n), width: (t) => 0.62 * (1 - t ** 1.5) + 0.01, thick: (t) => 0.2 * (1 - t) + 0.02, caps: false, ao: 0.3, paint: ({ t }) => ({ m: 'hide', s: 0.36 + 0.42 * t }), skin: () => bodyW(x) });
  }
}

function arms(S) {
  const hand = field([-3, -3.4, -1.4], [3.2, 2, 6.8], 0.14);
  // its own frame: x to the thumb, y out of the back of the hand, z along the forearm; long hooked claws
  hand.add(cone([0, 0, -0.6], [0, 0, 0.8], 0.75, 0.85)); hand.add(rbox([1.05, 0.55, 0.9], [0, 0, 1.3], 0.5), 0.5);
  const F = [[[0.9, -0.1, 0.8], [2.1, 0.0, 1.8], [2.5, -0.6, 3.0], [2.1, -1.8, 3.7]], [[0.7, 0.05, 1.9], [1.35, 0.5, 3.4], [1.6, 0.0, 4.8], [1.3, -1.6, 5.6]], [[-0.1, 0.1, 2.0], [-0.1, 0.65, 3.7], [-0.15, 0.1, 5.2], [-0.2, -1.6, 6.1]], [[-0.8, 0.05, 1.8], [-1.5, 0.45, 3.2], [-1.85, -0.1, 4.5], [-1.7, -1.6, 5.2]]];
  for (const q of F) { const r = [0.5, 0.44, 0.38, 0.04]; for (let j = 0; j < 3; j++) hand.add(cone(q[j], q[j + 1], r[j], r[j + 1]), j ? 0.1 : 0.25); }
  for (const [s, m] of [['L', 1], ['R', -1]]) {
    const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const d = unit(sub(w, e)); const ax = unit(sub(e, a));
    const f = field([0, 1, 2].map((k) => Math.min(a[k], e[k], w[k]) - 2.6), [0, 1, 2].map((k) => Math.max(a[k], e[k], w[k]) + 2.6), 0.18);
    f.add(ell([1.7, 1.7, 1.9], a)); f.add(cone(a, e, 1.25, 0.85), 0.8); f.add(ell([0.95, 0.95, 1.7], add(lerp3(a, e, 0.45), [0, 0, 0.35]), [across([1, 0, 0], ax), cross(ax, across([1, 0, 0], ax)), ax]), 0.4);
    f.add(cone(e, w, 0.95, 0.62), 0.4); f.add(ell([0.85, 0.85, 1.5], lerp3(e, w, 0.3), [across([1, 0, 0], d), cross(d, across([1, 0, 0], d)), d]), 0.4);
    const aw = (p) => { const b = pastBend(p, e, sub(e, a), sub(w, e), 0.9); return [[`arm${s}`, 1 - b], [`fore${s}`, b]]; };
    S.surface(`arm ${s}`, f, { tris: 620, crease: 0.7, ao: 0.4, paint: (p, n, { cav, ridge }) => ({ m: 'hide', s: 0.5 - 0.8 * cav + 0.2 * ridge + 0.18 * n[2] }), skin: aw });
    const back = unit(add(ax, mul(d, -1)));
    for (let i = 0; i < 3; i++) lock(S, `elbow fin ${s}.${i}`, { root: add(e, mul(ax, -0.9 * i)), dir: unit(add(back, mul(ax, -0.35 * i))), end: unit(add(back, [0, 0.8, 0.3])), out: across([0, -1, 0.2], back), L: 2.6 - 0.5 * i, W: 0.5, seg: 5, depth: 0.3, m: 'hide', base: 0.3, tone: -0.12, skin: () => [[`arm${s}`, 1]] });
    const [x0, y, z] = HANDS[s]; const X = dot(x0, [-m, 0, 0]) > 0 ? x0 : mul(x0, -1);
    S.surface(`hand ${s}`, hand, {
      place: placeAt(w, [X, y, z], 1.12), tris: 820, crease: 0.5, error: 0.025, ao: 0.35,
      paint: (p, n, { cav, ridge }) => { const c = ss(0.15, -0.5, p[1] + 0.25 * (p[2] < 3.2 ? 1 : 0)) * ss(2.4, 3.2, p[2]); return c > 0.5 ? { m: 'claw', s: 0.5 + 0.5 * ss(-0.4, -1.4, p[1]) } : { m: 'hide', s: 0.54 - 0.8 * cav + 0.2 * ridge + 0.14 * n[1] }; },
      skin: (p) => { const u = dot(sub(p, w), z); const h = ss(-0.7, 0.4, u); const c = ss(1.7, 2.9, u); return [[`fore${s}`, 1 - h], [`hand${s}`, h * (1 - c)], [`claw${s}`, h * c]]; },
    });
  }
}

/** The eye's own axes: turned to the side of the head, its outer corner raised. */
export function eyeB() { const x = unit([0.62, 0.72, 0.36]); const y = across([0.74, -0.66, 0.06], x); return [x, y, cross(x, y)]; }
export const EYE = [2.0, -2.5, 0.78];

function head(S, o) {
  const M = both; const at2 = { place: headPlace, whole: true, skin: () => [['head', 1]] };
  const f = field([-5, -9, -3.4], [5, 5, 5.4], 0.14);
  f.add(ell([2.6, 3.0, 2.3], [0, 0.7, 0.6]));
  f.add(cone([0, -1.4, -0.05], [0, -6.0, -0.75], 1.95, 1.12), 1.1);                         // a long flat snout
  f.add(ell([1.3, 1.0, 0.72], [0, -6.6, -0.7]), 0.6);
  f.add(cone([0, -2.0, 1.55], [0, -6.4, 0.0], 0.5, 0.42), 0.6);                             // the ridge down it
  f.add(M(ell([0.5, 0.75, 0.42], [0.78, -6.9, -0.12])), 0.3);                               // nostrils
  f.add(M(cone([0.95, -6.4, -1.25], [2.6, -1.4, -0.95], 0.4, 0.6)), 0.4);                    // the lip, back into the cheek
  f.add(M(cone([1.7, -3.0, -0.2], [3.0, 0.4, 0.2], 0.55, 0.85)), 0.5);
  f.add(M(cone([0.55, -4.0, 1.0], [2.35, -2.0, 1.95], 0.36, 0.56)), 0.35);                   // a hard brow, up into the horns
  f.add(M(cone([2.35, -2.0, 1.95], [3.6, 0.4, 2.9], 0.56, 0.2)), 0.4);
  f.sub(M(ell([1.2, 0.8, 0.52], [2.3, -2.85, 0.75], eyeB())), 0.14);
  f.sub(M(ell([0.18, 0.34, 0.16], [0.95, -7.5, -0.05])), 0.1);
  for (let i = 0; i < 3; i++) f.sub(M(cone([0.7, -4.2 - i * 0.8, 0.5 - i * 0.2], [1.5, -4.1 - i * 0.75, -0.4 - i * 0.15], 0.06, 0.05)), 0.24);
  f.sub(rbox([4.6, 5.4, 1.4], [0, -4.6, -2.75], 0.2), 0.12);
  S.surface('head', f, {
    ...at2, tris: 2700, crease: 0.7, error: 0.025, colour: 1.1, ao: 0.35,
    paint: (p, n, { cav, ridge }) => {
      const q = sub([Math.abs(p[0]), p[1], p[2]], [2.2, -2.65, 0.76]); const B = eyeB(); const e = Math.hypot(dot(B[0], q) / 1.4, dot(B[1], q) / 1.6, dot(B[2], q) / 0.62);
      if (e < (o.socket ?? 1)) return { m: 'ink', s: 0.5 };
      if (p[2] < -1.2 && n[2] < -0.6) return { m: 'mouth', s: 0.4 };
      if (o.haze && e < 1.75) return o.haze(e, cav);
      if (e < 1.75) return { m: 'violet', s: 0.92 - 0.55 * (e - 1) - 0.5 * cav, glow: 0.18 * (1.75 - e) };          // the haze round the eye
      return { m: 'hide', s: 0.5 - 0.9 * cav + 0.4 * (ridge - 0.2) + 0.2 * n[2] + 0.08 * ss(-4, -7, p[1]) };
    },
  });
  const j = field([-3.4, -8, -5], [3.4, 2.4, -0.4], 0.14);
  j.add(cone([0, 0.4, -2.0], [0, -5.0, -2.55], 1.5, 0.95)); j.add(M(cone([2.1, 0.3, -1.6], [0.72, -5.6, -2.25], 0.72, 0.5)), 0.4); j.add(ell([1.0, 0.8, 0.62], [0, -5.7, -2.6]), 0.4);
  j.sub(rbox([3.6, 6, 1.0], [0, -3, -0.85], 0.1), 0.1); j.sub(cone([0, -0.4, -1.55], [0, -4.9, -1.85], 0.85, 0.5), 0.2);
  S.surface('jaw', j, { place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 540, crease: 0.6, ao: 0.35, paint: (p, n, { cav, ridge }) => (n[2] > 0.4 && Math.hypot(p[0] / 1.2, (p[1] + 2.6) / 3.2) < 1 ? { m: 'mouth', s: 0.6 } : { m: 'hide', s: 0.46 - 0.7 * cav + 0.3 * ridge }) });
  S.sweep('tongue', { pts: [[0, -0.6, -1.9], [0, -2.6, -1.75], [0, -4.2, -1.9], [0, -5.4, -1.7]].map((p) => headPlace.p(p)), seg: 6, sides: 6, up: [0, 0, 1], whole: true, ao: 0.3, width: (t) => 0.66 * Math.sqrt(1 - 0.94 * t ** 3), thick: 0.2, paint: () => ({ m: 'mouth', s: 1 }), skin: () => [['jaw', 1]] });
  const teeth = (name, list, joint, tris) => { const t = field([-2.6, -8, -3.4], [2.6, -0.8, 0], 0.09); for (const [a, b, r] of list) t.add(M(cone(a, b, r, 0.04))); S.surface(name, t, { place: headPlace, whole: true, skin: () => [[joint, 1]], tris, paint: () => ({ m: 'claw', s: 0.95 }), ao: 0.3 }); };
  teeth('fangs', [[[0.92, -6.4, -1.2], [1.0, -6.7, -2.75], 0.3], [[0.4, -7.1, -1.15], [0.4, -7.2, -1.8], 0.17], [[1.35, -5.2, -1.25], [1.4, -5.3, -2.0], 0.2], [[1.65, -4.1, -1.25], [1.7, -4.15, -1.85], 0.18], [[1.9, -3.1, -1.25], [1.95, -3.1, -1.75], 0.16]], 'head', 380);
  teeth('lower teeth', [[[0.62, -5.75, -2.1], [0.72, -6.0, -1.05], 0.24], [[1.0, -4.6, -1.95], [1.05, -4.7, -1.4], 0.16], [[1.3, -3.5, -1.85], [1.35, -3.5, -1.35], 0.15]], 'jaw', 220);
  for (const [s, m] of [['L', 1], ['R', -1]]) {
    const e = field([0.4, -4.4, -0.6], [3.8, -0.8, 2.1], 0.08); e.add(ell([1.05, 0.5, 0.42], EYE, eyeB()));
    const P = m > 0 ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k);
    S.surface(`eye ${s}`, e, { place: P, whole: true, skin: () => [[`eye${s}`, 1]], tris: 110, ao: 0, paint: (p) => { const q = sub(p, EYE); const a = dot(eyeB()[0], q); const b = dot(eyeB()[2], q); return { m: 'eye', s: 1.02 - 0.85 * Math.hypot((a + 0.15) / 1.05, b / 0.5), glow: o.eyeGlow ?? 1 }; } });
    const X = (p) => headPlace.p([p[0] * m, p[1], p[2]]); const H = () => [['head', 1]];
    // the spines over the crown, and short blades off the cheeks and the jaw
    const spine = (n, pts, r) => S.sweep(`spine ${s}.${n}`, { pts: pts.map(X), seg: 8, sides: 5, up: [0, -1, 0.2], width: (t) => r * (1 - t ** 1.4) + 0.02, caps: false, ao: 0.3, paint: ({ t, a }) => ({ m: o.m.horn, s: 0.2 + 0.5 * t + 0.08 * Math.sin(a * 2) }), skin: H });
    spine(0, [[1.0, -3.3, 1.3], [1.5, -3.0, 2.8], [1.6, -2.2, 4.4]], 0.36); spine(1, [[1.6, -1.8, 2.0], [2.5, -1.2, 4.2], [2.6, 0.2, 6.6]], 0.46); spine(2, [[2.6, -0.8, 2.3], [4.2, 0.2, 4.0], [5.0, 1.8, 6.2]], 0.44);
    [[2.6, -1.0, 0.2, 1, 0.5, 0.05, 3.6], [2.7, -0.4, -0.7, 1, 0.5, -0.3, 3.4], [2.2, -0.2, -1.7, 0.8, 0.6, -0.7, 3.0]].forEach(([x, y, z, dx, dy, dz, L], i) => { const d = headPlace.n(unit([dx * m, dy, dz])); lock(S, `cheek ${s}.${i}`, { root: X([x, y, z]), dir: d, end: headPlace.n(unit([dx * m * 0.6, 1, dz * 0.6 + 0.1])), out: across([m * 0.3, -1, 0.3], d), L: L * 1.1, W: 0.72, seg: 6, m: o.m.cheek, base: 0.14, tone: -0.4, skin: () => [[i === 2 ? 'jaw' : 'head', 1]] }); });
  }
  spineMid(S, o);
}
const spineMid = (S, o) => S.sweep('spine mid', { pts: [[0, -2.6, 1.8], [0, -2.0, 4.0], [0, -0.6, 6.4]].map((p) => headPlace.p(p)), seg: 8, sides: 5, up: [0, -1, 0.2], width: (t) => 0.46 * (1 - t ** 1.4) + 0.02, caps: false, ao: 0.3, paint: ({ t }) => ({ m: o.m.horn, s: 0.22 + 0.5 * t }), skin: () => [['head', 1]] });

/** Where the game's camera looks from: all round, about 25 degrees up. */
const VIEWS = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 2 * Math.PI; return unit([Math.sin(a), -Math.cos(a), 0.46]); });
/**
 * The mane: bunches of long thin strands. Each bunch leaves the skull along the skin, streams back, sinks under its own
 * weight and curls loose at the end; its strands run side by side, close in towards the tip and wave out of step.
 */
function mane(S, R, jit, o2) {
  const f = field([-5.4, -7.4, 21], [5.4, 7, 38], 0.32);
  f.add(ell([2.8, 2.6, 2.8], [0, -4.2, 32.3])); f.add(cone([0, -3.6, 32.4], [0.2, 1.4, 31.6], 2.8, 2.8), 1.5); f.add(cone([0.2, 1.6, 31.4], [0.0, 2.6, 27.4], 2.7, 1.8), 1.2);
  S.surface('mane mass', f, { tris: 560, error: 0.2, ao: 0.4, paint: (p) => ({ m: o2.m.mass, s: 0.13 + 0.05 * Math.sin(p[0] * 3 + p[2] * 0.6) }), skin: (p) => { const k = ss(-3, 1.5, p[1]); const n = ss(29.5, 26.5, p[2]); return [['head', 1 - k], ['neck4', k * (1 - n)], ['neck3', k * n]]; } });
  /** The run of a bunch from `r`: `n` the way out of the skin, `lift` how long it stays up, `out` how far it spreads, `sink` how heavily it falls. */
  const run = (r, n, L, { lift, out, curl, ph, swing, sink }) => {
    const N2 = 16; const pts = [r]; let p = r; const sd = Math.sign(n[0] || 1);
    for (let i = 0; i < N2; i++) {
      const t = (i + 0.5) / N2; const fall = ss(lift, lift + 0.35, t) * (1 - ss(0.55, 0.85, t)); const tip = ss(0.6, 1, t);
      const w = Math.sin(t * 6.4 + ph) * ss(0.1, 0.4, t);
      const d = unit([
        n[0] * (0.75 * ss(0.34, 0, t) + out * ss(0.1, 0.55, t)) + sd * 0.26 * swing * w + sd * 0.35 * curl * tip,
        1 - (sink > 1 ? 0.62 : 0.25) * fall - 0.4 * curl * tip,
        n[2] * 0.7 * ss(0.36, 0, t) - 0.72 * sink * fall + 0.24 * swing * Math.sin(t * 6.4 + ph + 1.4) * ss(0.1, 0.4, t) + 0.95 * curl * tip ** 1.5,
      ]);
      p = add(p, mul(d, L / N2)); pts.push(p);
    }
    return pts;
  };
  const SEG = 12;
  const strand = (name, pts, w, m, tone, up, skin) => {
    const from = S.M.pos.length / 3;
    S.sweep(name, {
    pts, seg: SEG, sides: o2.lock ? 4 : 3, up: (t, tan) => across(up, tan), round: o2.lock?.round ?? 1, ao: 0.4, caps: false,
    width: o2.lock?.width ? (t) => o2.lock.width(w, t) : (t) => w * (t < 0.2 ? mix(0.7, 1, t / 0.2) : 1 - 0.55 * ((t - 0.2) / 0.8) - 0.45 * ((t - 0.2) / 0.8) ** 3) + 0.012, thick: (t) => (o2.lock?.thick ?? 0.72) * w * (1 - 0.9 * t ** 1.6) + 0.012,
    paint: o2.strand ? (q) => o2.strand(m, tone, q) : ({ t, top }) => ({ m, s: 0.16 + tone + 0.24 * ss(0.05, 0.55, t) + 0.08 * ss(0.6, 1, t) + (top > 0.5 ? 0.14 * ss(0.05, 0.4, t) : -0.08) }), skin,
    });
    // Shaded broadly, not strand by strand: the game's rim light goes by how far a normal turns from the camera, and round
    // strands would each catch it along their edge and turn the mane pale. So every point is turned towards the cameras
    // that can see it: the main axis of their lines of sight (a few steps of power iteration), the battle's
    // two, over its left shoulder and from behind, counting most.
    for (let i = from; i < S.M.pos.length / 3; i++) {
      const own = [0, 1, 2].map((k) => S.M.nrm[i * 3 + k]); const [x, y, z] = [0, 1, 2].map((k) => S.M.pos[i * 3 + k]);
      const out = unit([x, 0.8 * ss(0, 6, y) * y, z - Math.min(31.6, Math.max(25, z))]); const see = VIEWS.map((v) => (1 + 2.5 * ((0.55 * v[0] - 0.83 * v[1]) / 0.9) ** 4) * (0.12 + Math.max(0, dot(own, v))) * ss(-0.45, 0.35, dot(out, v)));
      let n = unit(add(own, mul(out, 0.5)));
      for (let q = 0; q < 5; q++) n = unit(VIEWS.reduce((s, v, k) => add(s, mul(v, see[k] * dot(n, v))), [0, 0, 0]));
      if (dot(n, own) < 0) n = mul(n, -1);
      n = unit(add(n, mul(own, 0.15)));
      for (let k = 0; k < 3; k++) S.M.nrm[i * 3 + k] = n[k];
    }
  };
  // [angle round the skull from the crown (degrees), y, how far out, length, lift, spread, curl, colour, root joint, mane joint]
  const B = [
    [9, -6.0, 2.9, 15.5, 0.5, 0.3, 0.9, 'violet', 'head', 'maneT'], [30, -6.2, 2.9, 16.0, 0.46, 0.6, 1.0, 'teal', 'head', 'maneT'], [52, -6.1, 2.95, 15.5, 0.42, 0.85, 1.0, 'hide', 'head', 's'], [76, -5.9, 3.0, 14.5, 0.38, 0.95, 1.0, 'teal', 'head', 's'], [100, -5.4, 2.95, 12.5, 0.3, 0.85, 0.9, 'violet', 'head', 's'], [124, -4.6, 2.8, 10.0, 0.2, 0.6, 0.6, 'teal', 'head', 's'],
    [18, -3.0, 3.1, 16.0, 0.4, 0.35, 1.0, 'teal', 'neck4', 'mane1'], [44, -2.6, 3.2, 16.0, 0.34, 0.65, 1.0, 'hide', 'neck4', 'mane1'], [72, -2.2, 3.2, 14.5, 0.24, 0.75, 0.9, 'teal', 'neck4', 'mane1'], [100, -1.6, 3.0, 12.5, 0.1, 0.6, 0.7, 'violet', 'neck4', 'mane1'],
    [14, 1.0, 3.0, 15.5, 0.0, 0.3, 0.8, 'hide', 'neck4', 'mane2'], [46, 1.2, 3.0, 14.5, -0.05, 0.42, 0.8, 'teal', 'neck4', 'mane2'], [84, 1.2, 2.8, 12.5, -0.2, 0.32, 0.5, 'hide', 'neck3', 'mane2'],
  ];
  for (const m of [1, -1]) B.forEach(([deg, y, rad, L, lift, out, curl, col, p0, jn], i) => {
    const a = (deg + jit(4)) * DEG * m; const n = [Math.sin(a), 0, Math.cos(a)]; const c = [0.1, y + jit(0.3), y > 1 ? 31.0 : 32.2]; const r = add(c, [n[0] * rad, 0, n[2] * rad * 0.94]);
    const j = jn === 's' ? (m > 0 ? 'maneL' : 'maneR') : jn; const skin = (p, { t }) => { const k = ss(0.04, 0.7, t); return [[p0, 1 - k], [j, k]]; };
    const o = { lift: lift + jit(0.04), out: out * (1 + jit(0.2)), curl: curl * (1 + jit(0.25)), swing: 1, sink: y > 0 ? 1.7 : 1 };
    const ph = R() * 6.28; const lat = [n[2] * m, 0, -n[0] * m]; const col2 = m > 0 || i % 3 ? col : col === 'teal' ? 'hide' : 'teal'; const count = (L > 11 ? 6 : 5) + (o2.lock?.less ? -o2.lock.less : 0);
    for (let k = 0; k < count; k++) {
      const q = k - (count - 1) / 2; const run1 = run(add(r, add(add(mul(lat, q * 0.72 * (o2.lock?.apart ?? 1)), mul(n, k % 2 ? 0.16 : -0.12)), [0, (R() - 0.3) * 1.6, 0])), n, L * (1 - 0.05 * Math.abs(q) - 0.1 * R()), { ...o, curl: o.curl * (0.85 + 0.3 * R()), ph: ph + 0.12 * q + jit(0.12) });
      // the strands of a bunch draw together towards its end
      const pts = run1.map((p, z) => add(p, mul(lat, -q * 0.6 * ss(0.3, 1, z / (run1.length - 1)))));
      strand(`mane ${m}.${i}.${k}`, pts, (o2.lock?.of?.(q, i + k) ?? 1) * (0.56 - 0.03 * Math.abs(q) + jit(0.04)), col2, (k % 2 ? -0.05 : 0.03) + jit(0.03), n, skin);
    }
  });
}

function whiskers(S, o) {
  for (const [s, m] of [['L', 1], ['R', -1]]) {
    const X = (p) => (m > 0 ? p : mir(p));
    S.sweep(`whisker ${s}`, { pts: WHISKER.map(X), seg: 22, sides: 5, up: [0, 0, 1], width: (t) => 0.36 * (1 - 0.85 * t) + 0.02, caps: false, ao: 0.2, paint: ({ t, top }) => ({ m: o.m.whisk, s: 0.3 + 0.35 * t + 0.14 * top }), skin: (p, { t }) => { const a = ss(0, 0.12, t); const b = ss(0.32, 0.6, t); return [['jaw', 1 - a], [`whis${s}1`, a * (1 - b)], [`whis${s}2`, a * b]]; } });
    S.sweep(`barbel ${s}`, { pts: (o.barbel ?? [[1.1, -6.9, -0.4], [2.3, -8.4, -0.2], [3.4, -8.6, 1.4], [3.1, -7.6, 3.2], [3.7, -7.0, 4.6]]).map((p) => headPlace.p([p[0] * m, p[1], p[2]])), seg: 14, sides: 5, up: [0, -1, 0], width: (t) => 0.3 * (1 - 0.8 * t) + 0.02, caps: false, ao: 0.2, paint: ({ t }) => ({ m: o.m.whisk, s: 0.34 + 0.3 * t }), skin: () => [['head', 1]] });
  }
}

function frond(S) {
  // the tail ends in blades, and a second tuft lies in the crook of the small loop
  const tip = at(N); const T = tanAt(N);
  [[0, 5.2, 0.9], [0.5, 4.4, 0.8], [-0.5, 4.4, 0.8], [0.95, 3.4, 0.7], [-0.95, 3.4, 0.7]].forEach(([a, L, w], i) => {
    const side = unit(cross(T, backAt(N))); const d = unit(add(mul(T, Math.cos(a)), mul(backAt(N), Math.sin(a)))); const r = add(tip, mul(T, -0.8));
    S.sweep(`frond ${i}`, { pts: [r, add(r, mul(d, L * 0.45)), add(add(r, mul(d, L * 0.8)), mul(T, 0.4)), add(add(r, mul(d, L)), [-0.6, 0, 0.8])], seg: 7, sides: 6, up: side, round: 0.4, width: (t) => w * Math.sin(Math.PI * Math.min(1, 0.18 + 0.82 * t)) ** 0.8 + 0.01, thick: 0.18, caps: false, ao: 0.3, paint: ({ t, side: x }) => ({ m: i % 2 ? 'teal' : 'violet', s: 0.3 + 0.4 * t - 0.12 * Math.abs(x) }), skin: () => [['tail4', 1]] });
  });
  for (let i = 0; i < 5; i++) {
    const x = 15.7 + i * 0.36; const q = skinAt(x, Math.PI, -0.3); const T2 = tanAt(x); const d = unit(add(mul(q.n, 0.8), mul(T2, 0.9)));
    lock(S, `crook ${i}`, { root: q.p, dir: d, end: unit(add(d, add(mul(T2, 0.9), [0, 0, 0.35]))), out: cross(T2, q.n), L: 4.4 - 0.4 * Math.abs(i - 1.5), W: 0.62, seg: 6, m: i % 2 ? 'violet' : 'teal', base: 0.2, tone: -0.14, depth: 0.3, skin: () => bodyW(x) });
  }
}

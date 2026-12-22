// Abyssrake (Dragon / Water, the grown sea dragon): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: Tidalfang gone down into the dark: no legs left, a thick navy serpent rearing up out of its own two loops, one to either
// side; rows of cyan lights along its flanks, some of them rings; a slate belly in broad chevron plates; a long dragon's head with a
// heavy brow and a green eye, teal horns, webbed cyan frills behind the cheeks, and red jaws crowded with cream fangs; from the crown down the
// back of the neck a great spined fin, its web shot through with branching cyan veins; small blunt fins along the tops of the loops.
// The stance is the game's: head and breast to -Y, the loops across, the fin fanned out behind the neck and to its left so it shows from the front.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { dragonEyes, eyeFrames, fangs, gums, halfAt, jawOf, lidOf, pair, runes } from './budwing.mjs';
import { sail } from './rexaloft.mjs';
import { SIDES, even, kit, mesh, mouthOf, sideOf } from './lib/kit.mjs';

export const RAMPS = {
  skin: [[0, '#051022'], [0.2, '#0b2444'], [0.4, '#14406c'], [0.58, '#1f5e90'], [0.76, '#3684b2'], [0.9, '#64aece'], [1, '#a8dcec']],
  belly: [[0, '#141e32'], [0.35, '#3a5068'], [0.65, '#647e94'], [0.88, '#90a8b8'], [1, '#c4d4dc']],
  spot: [[0, '#0a7c9c'], [0.5, '#12d8e4'], [1, '#9cfcff']],
  web: [[0, '#081c3a'], [0.35, '#104468'], [0.65, '#18788e'], [0.88, '#22b8b8'], [1, '#6cf4e6']],
  horn: [[0, '#0c2c44'], [0.35, '#1e6076'], [0.65, '#3a98a0'], [1, '#90dcd4']],
  eye: [[0, '#1c7c10'], [0.4, '#4cd81c'], [0.75, '#90ff3c'], [1, '#dcffa0']],
  bone: [[0, '#a08858'], [0.5, '#ecd8a4'], [1, '#fffae0']],
  ink: [[0, '#03061a'], [0.6, '#0a1436'], [1, '#203c70']],
  white: [[0, '#c8b890'], [1, '#fffdf0']],
  mouth: [[0, '#500810'], [0.5, '#b8242c'], [1, '#f46058']],
  tongue: [[0, '#c03040'], [1, '#ff8c8c']],
};

// ---- the body's line: [x, y, z, radius], head end first ---------------------------------------------------------------

const LINE = even([
  [0, -3.6, 30.0, 2.7], [0, -0.4, 31.8, 3.05], [0, 3.0, 30.6, 3.25], [0, 4.6, 26.6, 3.45], [0, 3.4, 22.0, 3.8], [0, 0.4, 17.6, 4.3], [0, -2.0, 12.8, 4.6], [0.4, -3.4, 8.0, 4.6], [3.4, -4.4, 4.5, 4.45],
  [9.0, -4.2, 4.2, 4.2], [15.2, -1.4, 6.0, 4.0], [18.4, 2.6, 11.0, 3.8], [15.2, 6.4, 15.6, 3.6], [9.2, 8.6, 15.4, 3.45], [4.4, 10.2, 10.6, 3.3], [0.4, 10.6, 5.2, 3.15], [-5.2, 8.8, 3.1, 3.0], [-11.4, 5.4, 3.0, 2.85], [-16.4, 2.4, 5.8, 2.6], [-16.8, 2.4, 10.8, 2.3], [-12.6, 4.4, 13.0, 1.95], [-8.6, 6.4, 10.4, 1.5], [-7.4, 7.0, 6.8, 0.9], [-9.4, 6.6, 5.4, 0.25],
], 60);
export const bodyAt = (u) => spline(LINE, clamp(u)).slice(0, 3);
const bodyR = (u) => spline(LINE, clamp(u))[3];
const tanAt = (u) => unit(sub(bodyAt(Math.min(1, u + 0.005)), bodyAt(Math.max(0, u - 0.005))));
const uAt = (test) => { for (let i = 0; i <= 500; i++) if (test(bodyAt(i / 500))) return i / 500; return 1; };
const uTop = uAt((p) => p[1] > 1.4); const uRoot = uAt((p) => p[2] < 6.6);
/** The way the belly faces: ahead up the front of the neck, under and inside round the loops. */
const BELLY = (() => { const k = (test) => uAt(test); return [[0, [0, -0.4, -1]], [uTop, [0, -0.7, -0.8]], [k((p) => p[2] < 27), [0, -1, 0]], [k((p) => p[2] < 14), [0, -1, 0]], [uRoot, [0, -1, -0.35]], [k((p) => p[0] > 9), [0, -0.5, -1]], [k((p) => p[0] > 17.6), [-1, 0.2, -0.2]], [k((p) => p[0] > 10 && p[1] > 7.6), [-0.1, 0, -1]], [k((p) => p[1] > 10.4), [0.6, 0, -0.8]], [k((p) => p[0] < -5), [0, 0, -1]], [k((p) => p[0] < -15.8), [0.6, 0, -0.6]], [k((p) => p[0] < -10 && p[2] > 12.6), [0.3, 0, -1]], [1, [0, 0, -1]]]; })();
const bellyAt = (u) => { let i = 0; while (i < BELLY.length - 2 && u > BELLY[i + 1][0]) i++; const [a, b] = [BELLY[i], BELLY[i + 1]]; return across(unit(lerp3(a[1], b[1], ss(a[0], b[0], u))), tanAt(u)); };
/** The frame of the body at `u`: c its middle, back away from the belly, side to the left of that. */
const at = (u) => { const c = bodyAt(u); const tan = tanAt(u); const back = mul(bellyAt(u), -1); return { c, tan, back, side: cross(tan, back), r: bodyR(u) }; };
/** A point on the skin: `deg` round from the back (0), `k` past the surface. */
const onSkin = (u, deg, k = 0) => { const f = at(u); const n = add(mul(f.back, Math.cos(deg * DEG)), mul(f.side, Math.sin(deg * DEG))); return { p: add(f.c, mul(n, f.r + k)), n, tan: f.tan, r: f.r }; };

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const HEAD = { at: [0, -7.0, 29.4], pitch: 6, k: 1.72 };
const c0 = Math.cos(HEAD.pitch * DEG); const s0 = Math.sin(HEAD.pitch * DEG);
const headPlace = placeAt(HEAD.at, [[1, 0, 0], [0, c0, s0], [0, -s0, c0]], HEAD.k);
export const EYE_R = [1.75, 0.8, 1.1];
export const EYES = eyeFrames(headPlace, [1.86, -2.3, 0.5], [0.58, -0.81, 0.14], 24);
export const SPINE = ['spine1', 'spine2', 'spine3', 'neck'];
const U = { neck: uAt((p) => p[1] > 2.4), spine3: uAt((p) => p[2] < 24.6), spine2: uAt((p) => p[2] < 17.6), spine1: uAt((p) => p[2] < 11.4), root: uRoot };
export const TAIL_JOINTS = 8;
const uTail = (i) => mix(uRoot + 0.06, 0.985, i / TAIL_JOINTS);
export const J = {
  root: [2, -2.4, 4], spine1: bodyAt(U.spine1), spine2: bodyAt(U.spine2), spine3: bodyAt(U.spine3), neck: bodyAt(U.neck), head: [0, -3.4, 30.0], jaw: headPlace.p([0, -0.5, -1.4]), eye: { L: EYES.L.at, R: EYES.R.at },
  frill: { L: headPlace.p([2.3, 0.6, 0.2]), R: headPlace.p([-2.3, 0.6, 0.2]) }, fin1: onSkin(U.neck, 0).p, fin2: onSkin(U.spine2 - 0.015, 0).p, tail: Array.from({ length: TAIL_JOINTS }, (_, i) => bodyAt(uTail(i))),
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

function bodyW(u) {
  if (u <= uRoot) {
    const ks = [['head', 0], ['neck', U.neck], ['spine3', U.spine3], ['spine2', U.spine2], ['spine1', U.spine1], ['root', uRoot]]; const h = 0.028;
    let i = 0; while (i < ks.length - 2 && u > ks[i + 1][1]) i++;
    if (i > 0 && u < ks[i][1] + h) { const lo = ss(ks[i][1] - h, ks[i][1] + h, u); return [[ks[i - 1][0], 1 - lo], [ks[i][0], lo]]; }
    const f = i + 1 === ks.length - 1 ? ss(uRoot - h, uRoot, u) : ss(ks[i + 1][1] - h, ks[i + 1][1] + h, u); return [[ks[i][0], 1 - f], [ks[i + 1][0], f]];
  }
  const x = (u - uTail(0)) / (uTail(1) - uTail(0)); if (x <= -0.5) return [['root', 1]];
  const i = Math.floor(x + 0.5); const f = ss(-0.5, 0.5, x - i); const nm = (k) => (k < 0 ? 'root' : `tail${Math.min(TAIL_JOINTS, k + 1)}`); return [[nm(i - 1), 1 - f], [nm(i), f]];
}
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS);
  body(S); plates(S); lights(S); head(S, K); fin(S, K); stubs(S);
  return S.finish({ aoGain: 0.65, lift: 0.14, cull: 0.003 });
}

function body(S) {
  const seg = 120; const sides = 18;
  S.sweep('body', {
    pts: LINE.map((p) => p.slice(0, 3)), seg, sides, weave: true, up: [0, 1, 0.4], width: (t) => bodyR(t), ao: 0.5, whole: true, skin: (p, { t }) => bodyW(t),
    paint: ({ t, a, n }) => { const i = Math.round(t * seg); const j = Math.round((a / (Math.PI * 2)) * sides); const b = dot(n, bellyAt(t)); if (b > mix(0.7, 0.84, ss(uRoot, uRoot + 0.12, t)) && t > 0.02 && t < 0.955) return { m: 'belly', s: 0.58 };   // slate under the plates too, for when a deep bend spreads them
      const scale = (i + j) % 2 ? 0.045 : -0.045; return { m: 'skin', s: 0.42 + 0.2 * n[2] - 0.06 * n[1] + scale + 0.12 * ss(0.2, -0.7, -b) * ss(0.5, 0.1, b) - 0.14 * ss(0.1, 0.6, b) }; },
  });
}

const LONG = Array.from({ length: 400 }, (_, i) => Math.hypot(...sub(bodyAt((i + 1) / 400), bodyAt(i / 400)))).reduce((a, b) => a + b, 0);
/** The belly: broad plates in chevrons, each hanging over the next. */
function plates(S) {
  const N = 58; const A = 8; const v = []; const T = [];
  for (let k = 0; k < N; k++) {
    const u0 = mix(0.012, 0.965, k / N); const u1 = mix(0.012, 0.965, (k + 1) / N) + 0.003; const o = v.length; const far = ss(uRoot, uRoot + 0.12, u0);
    for (let i = 0; i < 3; i++) { const u = mix(u0, u1, i / 2); const f = at(u); const up = mul(f.back, -1); const half = mix(52, 40, far) * DEG;
      for (let j = 0; j <= A; j++) { const x = (j / A) * 2 - 1; const a = x * half; const n = add(mul(up, Math.cos(a)), mul(f.side, Math.sin(a))); const edge = Math.abs(x) > 0.99; const off = edge ? -0.12 : [0.14, 0.24, 0.34][i]; const slip = 1.15 * (1 - Math.abs(x) * 1.35) * (f.r / 4.4); const p = add(add(f.c, mul(n, f.r + off)), mul(f.tan, slip)); const w = bodyW(clamp(u + slip / LONG));   // the chevron's point lies further down the body: it bends with what is under it
        v.push({ p, n: unit(add(n, mul(f.tan, -0.16 + i * 0.12))), m: 'belly', s: 0.74 + 0.16 * n[2] - (i === 0 ? 0.24 : 0) + (i === 2 ? 0.1 : 0) - 0.14 * Math.abs(x) ** 3 - 0.24 * far - 0.14 * ss(0.14, 0, Math.abs(x)), ao: 0.55, skin: w });
        if (i && j) { const q = o + (i - 1) * (A + 1) + j - 1; T.push(q, q + 1, q + A + 2, q, q + A + 2, q + A + 1); } } }
    const last = o + 2 * (A + 1); const b = v.length; const tan = tanAt(u1);
    for (let j = 0; j <= A; j++) { const q = v[last + j]; v.push({ ...q, n: tan, s: 0.2 }, { ...q, p: add(q.p, mul(q.n, -0.42)), n: tan, s: 0.04 }); }
    for (let j = 0; j < A; j++) T.push(b + j * 2, b + j * 2 + 1, b + j * 2 + 3, b + j * 2, b + j * 2 + 3, b + j * 2 + 2);
  }
  for (let t = 0; t < T.length; t += 3) if (dot(cross(sub(v[T[t + 1]].p, v[T[t]].p), sub(v[T[t + 2]].p, v[T[t]].p)), v[T[t]].n) < 0) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  mesh(S, 'plates', v, T);
}

/** The lights: a trail of dots, dashes and rings down each flank, never two alike, a scatter of small ones above it. */
function lights(S) {
  const R = rng(5151); let k = 0;
  const put = (u, deg, len_, wide, ring) => { const r = bodyR(u); const f = (x, y) => onSkin(u + (y * len_) / 132, deg + (x * wide) / r / DEG); runes(S, `light ${k++}`, ring ? [[[-0.45, -0.75], [0.45, -0.75], [0.75, -0.4], [0.75, 0.4], [0.45, 0.75], [-0.45, 0.75], [-0.75, 0.4], [-0.75, -0.4], [-0.45, -0.75]]] : [[[0, -0.5], [0, 0.5]]], { at: f, size: 1, w: ring ? 0.17 : 0.5, cut: ring ? 0.4 : 1, m: 'spot', s: 0.38 + 0.2 * R(), glow: 0.16, lift: 0.07, skin: () => bodyW(u) }); };
  for (const o of [1, -1]) {
    let u = 0.03; while (u < 0.94) { const big = clamp(bodyR(u) / 3.8, 0.35, 1.1); const ring = R() < 0.24; const L = (ring ? 0.95 : 0.34 + 0.6 * R()) * big; if (Math.abs(u - uRoot - 0.02) > 0.03) put(u, o * (70 + 9 * Math.sin(u * 46) + 8 * (R() - 0.5)), L, (ring ? 0.85 : 0.42 + 0.3 * R()) * big, ring); u += (L * 2 + 0.7 + 1.1 * R()) / 132; }
    for (let i = 0; i < 46; i++) { const q = mix(0.04, 0.92, R()); if (Math.abs(q - uRoot - 0.02) > 0.03) { const big = clamp(bodyR(q) / 3.8, 0.35, 1.1); put(q, o * (R() < 0.6 ? 26 + 26 * R() : 88 + 14 * R()), (0.2 + 0.24 * R()) * big, (0.24 + 0.14 * R()) * big, false); } }
  }
}

const lipZ = (x, y = 0) => -1.35 + 0.06 * x * x + 0.05 * Math.max(0, -y - 4);
function head(S, K) {
  const f = field([-4.4, -8.6, -4.0], [4.4, 4.2, 4.2], 0.115); const H = headPlace;
  f.add(ell([2.6, 2.8, 2.3], [0, 0.4, 0.4])); f.add(ell([2.7, 2.3, 1.7], [0, -0.3, -0.7]), 0.8);
  f.add(cone([0, -1.4, -0.4], [0, -5.6, -0.7], 1.95, 1.35), 0.8); f.add(ell([1.55, 1.05, 1.05], [0, -6.0, -0.6]), 0.5);
  f.add(cone([0, -1.2, 1.35], [0, -6.0, 0.2], 0.95, 0.6), 0.6);
  f.add(both(cone([0.6, -4.0, 0.85], [2.45, -1.2, 1.8], 0.4, 0.58)), 0.35); f.add(both(cone([2.45, -1.2, 1.8], [2.8, 1.2, 2.3], 0.58, 0.4)), 0.35);
  f.add(both(ell([0.4, 0.5, 0.32], [0.7, -6.6, 0.0])), 0.25); f.add(both(lidOf(EYES, EYE_R, HEAD.k)), 0.12);
  f.sub(both(ell([0.15, 0.34, 0.12], [0.76, -6.95, 0.06], [unit([1, 0.5, 0.5]), unit([-0.4, 1, 0]), unit([-0.5, -0.2, 1])])), 0.08);
  const yc = -2.6; const xc = halfAt(f, lipZ, yc) - 0.13;
  const mouth = mouthOf(f, { lipZ, xc, yc, yb: -0.1, deep: 1.7 }); mouth.carve(); const gum = gums(mouth, lipZ, -0.1);
  S.surface('head', f, {
    tris: 3400, place: H, whole: true, crease: 0.55, ao: 0.32, error: 0.02, colour: 1.3, skin: headW,
    paint: (p, n, { cav, ridge }) => {
      const inn = gum(p, n); if (inn) return inn;
      const a = Math.abs(p[0]); if (Math.hypot((a - 0.77) / 0.2, (p[1] + 6.8) / 0.34, (p[2] - 0.05) / 0.13) < 1) return { m: 'ink', s: 0.1 };
      const line = p[1] < -1.0 && p[2] > 0.1 ? 0.1 * ss(0.6, 1, Math.sin((p[2] - 0.25 * (p[1] + 6) - 0.5 * a) * 6)) : 0;
      return { m: 'skin', s: 0.5 + 0.2 * n[2] - 0.6 * cav + 0.28 * (ridge - 0.25) - line };
    },
  });
  jawOf(S, mouth, lipZ, { yc, deep: 1.7, place: H, fur: 'skin', tone: 0.44, tris: 1100, chin: [[ell([1.3, 1.0, 0.6], [0, -5.6, -2.7]), 0.5]] });
  fangs(S, mouth, lipZ, H, HEAD.k, pair([[9, 0.85, 0.17, 1], [21, 1.35, 0.22, 1], [33, 0.7, 0.16, 1], [46, 1.15, 0.2, 1], [60, 0.7, 0.16, 1], [74, 0.55, 0.14, 1], [7, 0.6, 0.15, 0], [18, 1.0, 0.18, 0], [29, 0.6, 0.15, 0], [42, 0.95, 0.18, 0], [57, 0.55, 0.14, 0]]), { inset: 0.32 });
  dragonEyes(S, EYES, { r: EYE_R, brow: (x) => 0.3 + 0.36 * x, slit: 0.15, lash: 0.2, happy: false, glow: 0.42, tris: 300 });
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => H.p([p[0] * o, p[1], p[2]]);
    const horn = (nm, pts, r, m = 'horn') => S.sweep(`${nm} ${s}`, { pts: pts.map(X), seg: 10, sides: 7, up: H.n([o * 0.3, -0.4, 1]), width: (t) => HEAD.k * r * spline1([0.75, 1, 0.75, 0.04], t), ao: 0.35, bump: (t) => 0.05 * Math.sin(t * 38), paint: ({ t, top }) => ({ m, s: 0.42 + 0.2 * top + 0.26 * t }), skin: headW });
    horn('horn', [[1.5, -0.6, 2.0], [2.0, 1.2, 3.2], [2.5, 3.2, 4.2], [2.9, 5.2, 5.4]], 0.66); horn('horn b', [[2.3, 0.0, 1.5], [2.9, 1.6, 2.2], [3.6, 3.2, 2.8], [4.2, 4.6, 3.6]], 0.42, 'skin'); horn('crest', [[0.6, -2.4, 1.5], [0.8, -0.8, 2.6], [1.0, 0.6, 3.8], [1.1, 1.8, 5.2]], 0.36, 'skin');
    // the frill behind the cheek: cyan webs on navy rays, full to the front
    const A = [[2.4, 0.6, 1.2], [2.6, 0.5, 0.5], [2.65, 0.5, -0.3], [2.5, 0.5, -1.1], [2.1, 0.5, -1.8]]; const B = [[5.0, 2.6, 3.2], [6.4, 2.3, 1.5], [6.5, 2.0, -0.5], [5.6, 1.8, -2.4], [4.0, 1.7, -3.8]];
    sail(S, K, `frill ${s}`, { roots: A.map(X), tips: B.map(X), bows: B.map(() => [0, -0.5, 0.2]), r: 0.46, cut: 0.32, reach: 0.82, face: [o * 0.4, -1, 0.1], tris: 330, nv: 5, nu: 6, seg: 6, s: 0.4, skin: (p, u, v) => { const k = ss(0.05, 0.4, v); return [['head', 1 - k], [`frill${s}`, k]]; }, paint: ({ x, v, rib }) => (rib > 0.16 && v > 0.12 ? { m: 'spot', s: 0.36 + 0.18 * v - 0.14 * Math.abs(x - 0.5), glow: 0.08 } : { m: 'web', s: 0.5 + 0.2 * v }) });
  }
}

/** The great fin: from the crown down the back of the neck, fanned back and over to its left. */
function fin(S, K) {
  const N = 10; const us = Array.from({ length: N }, (_, i) => mix(0.012, U.spine1 - 0.012, i / (N - 1))); const L = [6.4, 9.6, 12.6, 14.2, 14.4, 13.6, 12.0, 9.8, 7.4, 4.6];
  const roots = us.map((u) => onSkin(u, 8, -0.5).p); const tips = us.map((u, i) => { const f = at(u); const d = unit(add(add(f.back, [0.62, 0, 0]), add(mul(f.tan, 0.12), [0, 0, 0.34]))); return add(f.c, mul(d, f.r + L[i])); });
  const bows = us.map((u, i) => mul([0.2, 0.25, 1], 0.09 * L[i]));
  sail(S, K, 'fin', {
    roots, tips, bows, r: 0.62, cut: 0.24, reach: 0.86, face: [0.55, -0.8, 0.1], tris: 2100, nv: 14, nu: 9, thick: 0.18, s: 0.36, seg: 8, puff: -0.4,
    skin: (p, u, v) => { const q = us[0] + (us[N - 1] - us[0]) * u; const k = 0.85 * ss(0.12, 0.6, v); const lo = ss(0.4, 0.7, u); return [...bodyW(q).map(([j, x]) => [j, x * (1 - k)]), ['fin1', k * (1 - lo)], ['fin2', k * lo]]; },
    paint: ({ i, x, v, rib, back }) => {
      // a branching vein in each web: a stem up the middle that forks twice
      const j = 0.06 * Math.sin(i * 3.1 + v * 9); const c = 0.5 + j; const fork = v > 0.42 ? (v - 0.42) * 0.62 : 0; const fork2 = v > 0.66 ? (v - 0.66) * 0.9 : 0; const d = Math.min(Math.abs(Math.abs(x - c) - fork), v > 0.66 ? Math.abs(Math.abs(x - c) - fork + fork2) : 1);
      if (d < 0.055 && v > 0.16 && v < 0.93) return { m: 'spot', s: 0.4 + 0.14 * v, glow: 0.12 };
      return { m: 'web', s: 0.34 + 0.3 * ss(0.1, 0.8, v) - 0.14 * ss(0.14, 0, rib) - (back ? 0.05 : 0) };
    },
  });
}

/** Small blunt fins along the tops of the loops. */
function stubs(S) {
  for (let i = 0; i < 22; i++) { const u = mix(uRoot + 0.05, 0.9, i / 21); const q = onSkin(u, 0, -0.25); const L = 1.9 * clamp(q.r / 3.6, 0.4, 1.1); const d = unit(add(q.n, mul(q.tan, 0.75))); S.sweep(`stub ${i}`, { pts: [q.p, add(q.p, mul(d, L * 0.55)), add(add(q.p, mul(d, L)), mul(q.tan, L * 0.4))], seg: 4, sides: 6, up: cross(q.tan, q.n), caps: false, width: (t) => 0.95 * clamp(q.r / 3.6, 0.4, 1) * (1 - 0.92 * t ** 1.3), thick: 0.24, ao: 0.4, paint: ({ t }) => ({ m: 'horn', s: 0.24 + 0.36 * t }), skin: () => bodyW(u) }); }
}

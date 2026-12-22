// Glimp (first stage of Glimmereen): a soap bubble that woke up. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: one round, shining ball in soap colours: rosy all over the face, lavender round that, cyan over the crown and the far
// side, periwinkle underneath, white window glints high on its right; oval violet eyes with a square glint, a tiny smile; stubby drooping arms
// and two round feet with the same sheen, a rosy patch on each; three clear bubbles like a crown on its head and out of them a wisp, a blue
// stalk that opens into a little flame, pink, peach and cream; a drop that got away by its left foot.
// The stance is the game's: facing -Y on both feet, the wisp leaning to its left.
import { DEG, across, add, clamp, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { kit, onto, sky, skyRamps } from './lib/kit.mjs';

const RAMPS = {
  ink: [[0, '#1c0c44'], [0.6, '#3a2070'], [1, '#6c50a0']],
  eye: [[0, '#1c0c48'], [0.4, '#40207c'], [0.75, '#6a48b0'], [1, '#a88ce0']],
  white: [[0, '#a8b8e0'], [0.5, '#e4ecfa'], [1, '#ffffff']],
  mouth: [[0, '#5a1c4c'], [1, '#e88ca8']],
  // the soap film: 0 rose, 1/4 lavender, 1/2 periwinkle, 3/4 sky, 1 cyan
  ...skyRamps([
    [0, [[0, '#a4507c'], [0.35, '#ec80ac'], [0.7, '#ffb2ce'], [1, '#ffe6ee']]], [0.25, [[0, '#7458ac'], [0.35, '#ae90dc'], [0.7, '#d0b2f2'], [1, '#f0e4fc']]], [0.5, [[0, '#4860a8'], [0.35, '#7490dc'], [0.7, '#98b4f2'], [1, '#d8e4fc']]],
    [0.75, [[0, '#3c78b0'], [0.35, '#68b0e4'], [0.7, '#92d0f8'], [1, '#dcf2fe']]], [1, [[0, '#3c94a8'], [0.35, '#68ccdc'], [0.7, '#94eaf0'], [1, '#e2fefc']]],
  ], 16, 'b'),
  // the wisp, foot to tip
  ...skyRamps([[0, [[0, '#4c5ca0'], [0.5, '#8ea6e0'], [1, '#d4e2fc']]], [0.45, [[0, '#a07cb8'], [0.5, '#dcb0e4'], [1, '#f8e0fa']]], [0.7, [[0, '#c8706c'], [0.5, '#ff947c'], [1, '#ffd0ba']]], [1, [[0, '#d08a28'], [0.5, '#ffc454'], [1, '#fff0b8']]]], 12, 'w'),
};
const N = 16;
const SIDES = ['L', 'R']; const o = (s) => (s === 'L' ? 1 : -1);
const LR = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const BC = [0, 0, 17.8]; const BR = [13.3, 12.5, 12.4];
export const WISP = [[1.2, -0.4, 29.6], [1.6, -0.3, 32.4], [2.9, -0.2, 34.6], [5.4, -0.1, 36.8], [7.4, 0, 38.8], [9.4, 0, 40.4]];
const BUBBLES = [[[-3.3, -1.6, 31.4], 3.3], [[0.6, -3.4, 30.4], 1.9], [[4.4, -1.4, 30.2], 2.9]];
export const J = {
  body: [0, 0, 5.6], leg: LR([5.0, -0.6, 6.0]), arm: LR([11.6, -1.0, 15.4]), mouth: [0, -12, 15.4], wisp: [WISP[0], spline(WISP, 0.42)],
  bubble: BUBBLES.map(([c, r]) => add(c, [0, 0, -r])), drop: [13.6, -5.0, 1.3],
};

const F = field([-14.4, -13.6, 4], [14.4, 13.6, 31.4], 0.26); F.add(ell(BR, BC)); F.add(ell([12.6, 11.8, 8.4], [0, 0, 14.0]), 3);
const front = (x, z, k = 0) => onto(F, [x, -13.4, z], [0, 1, 0], k);
const EYE = [5.5, 19.4]; const ER = [2.25, 2.9];
export const EYES = Object.fromEntries(SIDES.map((s) => { const p = front(o(s) * EYE[0], EYE[1], -0.1); const g = F.grad(...p, 1.6); const y = mul(unit([g[0] * 0.9, g[1], g[2] * 0.4]), -1); const z = across([0, 0, 1], y); return [s, { at: p, axes: [cross(y, z), y, z], yaw: Math.atan2(-y[0], y[1]) / DEG, pitch: Math.asin(z[1]) / DEG }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at };
const one = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); const K = kit(S, RAMPS);
  ball(S); face(S); glints(K); for (const s of SIDES) { foot(S, K, s); arm(S, K, s); } crown(S, K); wisp(S);
  return S.finish({ aoGain: 0.32, lift: 0.08, cull: 0.003 });
}

/** The colour of the film in a direction from the middle of the ball: 0..1 along the soap ramps. */
function film(n) {
  const a = Math.acos(clamp(dot(n, unit([-0.12, -1, 0.1])), -1, 1)) / DEG + 5 * Math.sin(n[2] * 6 + n[0] * 3) + 3 * Math.sin(n[0] * 9) + 40 * ss(-0.34, -0.8, n[2]);
  const far = clamp(0.5 + 0.62 * (n[2] + 0.28 * n[0] + 0.12 * Math.sin(n[0] * 5 + n[1] * 4)));   // periwinkle below, cyan above
  const band = Math.exp(-(((n[2] - 0.05 - 0.5 * n[0]) / 0.27) ** 2)) * ss(0.0, 0.5, n[1]);              // a lavender ribbon across the back
  const out = mix(mix(0.5, 1, ss(0.25, 0.8, far)), 0.22, band * 0.85);
  return mix(mix(0, 0.25, ss(40, 56, a)), out, ss(54, 76, a));
}
function ball(S) {
  S.surface('ball', F, { tris: 3600, crease: 1.2, ao: 0.4, error: 0.008, colour: 1.8, whole: true, skin: one('body'), paint: (p, n) => ({ m: sky(film(unit(sub(p, BC))), N, 'b'), s: 0.88 + 0.06 * n[2] - 0.06 * ss(0.3, 1, Math.abs(n[0])) + 0.12 * ss(-0.6, -0.95, n[2]) + 0.03 * Math.sin(p[0] * 0.8 + p[2] * 0.6), glow: 0.05 }) });
}

/** A flat gleam on the ball: an oval round (x, z), leaning by `turn` degrees. */
function gleam(K, name, [x, z], [a, b], turn, { side = -1, m = 'white', s = 1, glow = 0.16, skin = one('body'), n = 22 } = {}) {
  const at = (px, pz) => { const p = onto(F, [px, side * 13.4, pz], [0, -side, 0]); const g = F.grad(...p, 0.8); return { p: add(p, mul(g, 0.07)), n: g, m, s, glow, ao: 0, skin: skin(p) }; };
  const c = Math.cos(turn * DEG); const q = Math.sin(turn * DEG); const v = [at(x, z)]; const T = [];
  for (const k of [0.5, 1]) for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; const u = Math.cos(t) * a * k; const w = Math.sin(t) * b * k; v.push(at(x + u * c - w * q, z + u * q + w * c)); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.push(0, 1 + i, 1 + j, 1 + i, 1 + n + i, 1 + n + j, 1 + i, 1 + n + j, 1 + j); }
  if (side > 0) for (let t = 0; t < T.length; t += 3) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  K.push(name, v, T, { ao: 0, whole: true });
}
function glints(K) {
  gleam(K, 'gleam a', [-5.2, 26.0], [2.7, 1.55], 24); gleam(K, 'gleam b', [-8.6, 22.9], [0.75, 0.62], 40, { n: 12 }); gleam(K, 'gleam c', [-1.4, 25.2], [0.7, 0.55], 0, { n: 12 });
  gleam(K, 'gleam d', [9.4, 22.0], [0.85, 0.65], -50, { n: 12, s: 0.9 }); gleam(K, 'gleam e', [10.9, 18.6], [0.45, 0.6], 0, { n: 10, s: 0.9 }); gleam(K, 'gleam f', [-6.4, 10.0], [1.2, 0.6], -28, { n: 14, s: 0.86 }); gleam(K, 'gleam g', [2.4, 8.4], [0.9, 0.45], 8, { n: 12, s: 0.86 });
  gleam(K, 'gleam back a', [4.6, 24.8], [2.8, 1.8], -20, { side: 1 }); gleam(K, 'gleam back b', [0.2, 25.4], [0.8, 1.1], 0, { side: 1, n: 12, s: 0.92 }); gleam(K, 'gleam back c', [-6.6, 11.4], [1.3, 0.8], 40, { side: 1, n: 14, s: 0.9 }); gleam(K, 'gleam back d', [-8.8, 20.8], [0.7, 0.9], 0, { side: 1, n: 12, s: 0.9 });
}

function face(S) {
  const look = !!process.env.LOOK;
  const line = (name, joint, pts, w) => S.sweep(name, { pts, seg: 14, sides: 6, up: [0, -1, 0], width: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.4 }), skin: one(joint) });
  for (const s of SIDES) {
    const E = EYES[s]; const pl = placeAt(E.at, E.axes); const k = o(s);
    const e = field([-2.7, -1.1, -3.4], [2.7, 1.1, 3.4], 0.11); e.add(ell([ER[0], 0.62, ER[1]], [0, 0, 0]));
    S.surface(`eye ${s}`, e, {
      tris: 760, place: pl, ao: 0, occludes: false, colour: 3, error: 0.012, skin: one(`eye${s}`),
      paint: (p) => {
        const [x, , z] = p; if (Math.hypot(x / ER[0], z / ER[1]) > 0.9) return { m: 'eye', s: 0.02 };
        if (Math.abs(x + 0.35) < 0.66 && Math.abs(z - 0.85) < 0.86) return { m: 'white', s: 1, glow: 0.35 }; if (Math.hypot((x - 0.85) / 0.3, (z + 1.1) / 0.36) < 1) return { m: 'white', s: 0.95, glow: 0.2 };
        return { m: 'eye', s: 0.3 + 0.62 * ss(0.2, -2.3, z) - 0.2 * ss(0.8, 2.2, z), glow: 0.08 * ss(0, -2, z) };
      },
    });
    if (look) continue;
    const at = (x, z) => pl.p([x, -0.6 + 0.05 * x * x + 0.02 * z * z, z]);
    line(`shut ${s}`, `shut${s}`, [[-2.1, 0.1], [-1.2, -0.8], [0, -1.15], [1.2, -0.8], [2.1, 0.1]].map(([x, z]) => at(x, z)), 0.32); line(`happy ${s}`, `happy${s}`, [[-2.1, -0.9], [-1.2, 0.55], [0, 1.15], [1.2, 0.55], [2.1, -0.9]].map(([x, z]) => at(x, z)), 0.36);
    line(`wince ${s}`, `wince${s}`, [[1.8 * k, 1.5], [0.2 * k, 0.65], [-1.5 * k, 0], [0.2 * k, -0.65], [1.8 * k, -1.5]].map(([x, z]) => at(x, z)), 0.34);
  }
  line('smile', 'smile', [[-1.9, 16.1], [-1.1, 15.3], [0, 15.0], [1.1, 15.3], [1.9, 16.1]].map(([x, z]) => front(x, z, 0.06)), 0.26);
  const c = front(0, 14.9); const m = field(add(c, [-2, -1.2, -2]), add(c, [2, 1.6, 2]), 0.1); m.add(ell([1.5, 0.55, 1.45], add(c, [0, 0.15, 0]))); m.sub(rbox([3, 2, 1], add(c, [0, 0, 1.75]), 0.1), 0.2);
  if (!look) S.surface('mouth', m, { tris: 300, ao: 0, occludes: false, colour: 2, skin: one('mouth'), paint: (p) => { const x = p[0] - c[0]; const z = p[2] - c[2]; return Math.hypot(x / 1.3, z / 1.25) > 1 || z > 0.58 ? { m: 'ink', s: 0.3 } : Math.hypot(x / 0.9, (z + 0.95) / 0.65) < 1 ? { m: 'mouth', s: 0.95 } : { m: 'mouth', s: 0.2 }; } });
}

/** The sheen of a stub: rose where it swells towards you, sky round that, periwinkle below. */
const stub = (d, n) => ({ m: sky(mix(0.02, mix(0.62, 0.95, ss(-0.5, 0.6, n[2])), ss(0.55, 1.15, d)), N, 'b'), s: mix(0.92, 0.76, ss(0.4, 1.1, d)) + 0.1 * n[2], glow: 0.05 });
function blob(K, name, f, at, dir, r, skin) {   // a small round gleam dropped on a stub
  const p = onto(f, at, dir, 0.05); const g = f.grad(...p, 0.5); const U = across([0, 0, 1], g); const V = cross(U, g); const n = 12; const v = [{ p: add(p, mul(g, 0.05)), n: g, m: 'white', s: 1, glow: 0.16, ao: 0, skin: skin() }]; const T = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; let q = add(p, add(mul(U, Math.cos(a) * r * 0.75), mul(V, Math.sin(a) * r))); const h = f.grad(...q, 0.4); q = add(q, mul(h, 0.05 - f.at(...q))); v.push({ p: q, n: h, m: 'white', s: 0.96, glow: 0.12, ao: 0, skin: skin() }); T.push(0, 1 + i, 1 + ((i + 1) % n)); }
  if (dot(cross(sub(v[1].p, v[0].p), sub(v[2].p, v[0].p)), g) < 0) for (let t = 0; t < T.length; t += 3) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  K.push(name, v, T, { ao: 0, whole: true });
}
function foot(S, K, s) {
  const k = o(s); const f = field([Math.min(k * 0.6, k * 11), -7.4, -0.4], [Math.max(k * 0.6, k * 11), 5, 9], 0.21);
  f.add(cone([k * 4.8, -0.2, 7.4], [k * 5.3, -0.6, 3.4], 3.0, 2.7)); f.add(ell([3.5, 4.1, 2.5], [k * 5.7, -1.7, 2.4]), 1.2); f.sub(rbox([14, 9, 3], [0, 0, -3], 0.05), 0.4);
  const c = [k * 5.5, -4.6, 3.1];
  S.surface(`foot ${s}`, f, { tris: 640, crease: 0.9, ao: 0.4, colour: 1.6, error: 0.015, whole: true, skin: one(`leg${s}`), paint: (p, n) => stub(Math.hypot((p[0] - c[0]) / 2.4, (p[1] - c[1]) / 2.6, (p[2] - c[2]) / 1.8), n) });
  blob(K, `foot gleam ${s}`, f, [k * 4.6 - 0.4, -7.2, 3.9], [0, 1, 0], 0.6, one(`leg${s}`));
}
function arm(S, K, s) {
  const k = o(s); const y = unit([0.72 * k, -0.12, -0.69]); const z = across([0, -1, 0.1], y); const x = cross(y, z); const B = [x, y, z]; const c = [k * 14.2, -1.8, 12.6];
  const f = field(add(c, [-5.8, -4.6, -5.4]), add(c, [5.8, 4.8, 5.6]), 0.21); f.add(ell([3.1, 4.3, 2.8], c, B)); f.add(cone([k * 11.2, -1.0, 15.0], c, 2.2, 2.6), 1.0);
  S.surface(`arm ${s}`, f, { tris: 620, crease: 0.9, ao: 0.35, colour: 1.6, error: 0.015, whole: true, skin: one(`arm${s}`), paint: (p, n) => stub(Math.hypot((p[0] - c[0]) / 2.6, (p[1] - c[1] + 2.4) / 2.6, (p[2] - c[2] - 0.2) / 2.2), n) });
  blob(K, `arm gleam ${s}`, f, [c[0] - 0.5, -6.2, c[2] + 1.0], [0, 1, 0], 0.65, one(`arm${s}`));
}

/** Clear bubbles: a pale middle, colour gathering at the rim, a white window in each. */
function crown(S, K) {
  const list = [...BUBBLES.map(([c, r], i) => [c, r, `bubble${i + 1}`]), [J.drop, 1.25, 'drop']];
  list.forEach(([c, r, j], i) => {
    const f = field(sub(c, [r + 0.6, r + 0.6, r + 0.6]), add(c, [r + 0.6, r + 0.6, r + 0.6]), Math.max(0.12, r * 0.09)); f.add(ell([r, r, r], c)); const eye = unit([0.25, -0.9, 0.35]);
    S.surface(j, f, { tris: i === 0 ? 420 : i === 3 ? 140 : 320, ao: 0.3, error: 0.01, colour: 1.4, whole: true, skin: one(j), paint: (p, n) => { const e = 1 - Math.abs(dot(n, eye)); const a = Math.atan2(n[2], n[0]); return { m: sky(0.56 + 0.4 * Math.sin(a * 1.5 + i * 2) * (e > 0.3 ? 1 : 0.4), N, 'b'), s: 0.93 - 0.26 * ss(0.35, 0.95, e), glow: 0.05 }; } });
    blob(K, `window ${j}`, f, add(c, [-r * 0.36, -r - 0.4, r * 0.4]), [0, 1, 0], r * 0.3, one(j)); if (r > 2) blob(K, `window b ${j}`, f, add(c, [r * 0.42, -r - 0.4, -r * 0.42]), [0, 1, 0], r * 0.13, one(j));
  });
}

function wisp(S) {
  const w = (t) => (t < 0.4 ? mix(0.85, 0.62, t / 0.4) : 0.62 + 1.75 * Math.sin(Math.PI * clamp((t - 0.4) / 0.6) ** 0.85) ** 0.9 - 0.6 * ss(0.8, 1, t));
  S.sweep('wisp', { pts: WISP, seg: 26, sides: 12, up: [0, -1, 0.1], round: 0.9, width: (t) => Math.max(0.05, w(t)), thick: (t) => Math.max(0.05, w(t) * 0.74), ao: 0.2, caps: false, whole: true, paint: ({ t, top, side }) => ({ m: sky(clamp((t - 0.12) / 0.8 + 0.05 * Math.sin(side * 3 + t * 9)), 12, 'w'), s: 0.62 + 0.16 * top + 0.2 * ss(0.4, 0.9, t) * (1 - Math.abs(side)), glow: 0.22 * ss(0.4, 0.8, t) }), skin: (p, { t }) => { const a = ss(0, 0.12, t); const b = ss(0.3, 0.55, t); return [['body', 1 - a], ['wisp1', a * (1 - b)], ['wisp2', a * b]]; } });
}

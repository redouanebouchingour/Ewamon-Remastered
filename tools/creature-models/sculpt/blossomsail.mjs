// Blossomsail (Grass / Flying, what Seedrift grows into): a dove in blossom. Sculpted, not a scad.
//
// From the sprite: a slender dove of lilac grey, light on the breast, darker down the back; a long neck, a small head with a plum eye under a dark lid and a hooked
// grey-green bill; a wreath of cherry blossom on its head, leaves and buds on stalks standing out behind; wings flung up in a V, a bare grey arm along the
// front of each, feathers like petals, deep pink at the root and nearly white at the tip, in rows (from behind a row of grey ones over them); small green feet
// drawn up; a tail of long willow leaves falling in a fan, blossoms on the ends of those on its right; petals and buds adrift about it.
// The art turns the head to its right; the model looks ahead. It never lands: the rig keeps it in the air (GROUND).
import { DEG, across, add, cone, cross, ell, field, lerp3, mix, mul, placeAt, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { line } from './glowtent.mjs';
import { tuft } from './seedrift.mjs';
import { rayOut } from './venobulb.mjs';
import { SIDES, feather, leaf, sideOf, skinBy, snap } from './lib/kit.mjs';
import { flower, glassEye } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';

const RAMPS = {
  grey: [[0, '#3c3040'], [0.25, '#6a5a6a'], [0.5, '#948494'], [0.72, '#b4a4b0'], [0.88, '#ccbec6'], [1, '#e8dce0']],
  petal: [[0, '#982c40'], [0.25, '#d25a64'], [0.5, '#f0848a'], [0.72, '#ffa6a6'], [0.88, '#ffc6be'], [1, '#ffe6da']],
  seed: [[0, '#8c3a28'], [0.5, '#e09a40'], [1, '#ffe08c']],
  leaf: [[0, '#24382a'], [0.25, '#40603e'], [0.5, '#6a884c'], [0.75, '#9cb264'], [1, '#d0dc94']],
  bill: [[0, '#1c2826'], [0.4, '#44584e'], [0.7, '#6e8676'], [1, '#aac0aa']],
  ink: [[0, '#0e0812'], [0.6, '#281a30'], [1, '#54405c']],
  iris: [[0, '#1c0818'], [0.35, '#4c1c48'], [0.65, '#86407c'], [0.85, '#bc6cac'], [1, '#ecb0dc']],
  white: [[0, '#b0a0c0'], [1, '#ffffff']],
  mouth: [[0, '#4c1420'], [1, '#d0606c']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const GROUND = -1.0;
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const HEAD = [[ell([3.2, 3.6, 3.15], [0, -2.9, 32.6]), 0], [ell([2.2, 1.7, 1.7], [0, -5.2, 31.9]), 1.2]]; const skull = skinOf(HEAD);
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeOn(skull.front(sideOf(s) * 2.15, 32.9, -0.12), sideOf(s), 3, 0.5)]));
const ARM = [[2.2, 0.8, 23.6], [4.4, 1.0, 25.2], [6.8, 1.3, 28.4], [8.6, 1.6, 31.6], [10.4, 2.0, 33.8], [12.4, 2.4, 35.2]];
/** The tail: [tip, sway, half width, group, blossom?]. */
const TAIL = [
  [[-11.6, 9.6, 8.6], -1.6, 1.0, 'R', 1], [[-8.2, 10.8, 4.6], -1.4, 1.1, 'R', 1], [[-4.4, 11.4, 2.4], -1.0, 1.15, 'R', 1], [[-0.6, 12.2, 1.4], -0.4, 1.25, 'M', 0], [[2.8, 12.0, 2.0], 0.4, 1.3, 'M', 0], [[6.2, 11.4, 3.8], 1.0, 1.25, 'M', 0],
  [[9.4, 10.4, 6.4], 1.5, 1.2, 'L', 0], [[12.0, 9.2, 9.8], 1.7, 1.1, 'L', 0], [[13.2, 8.0, 13.4], 1.6, 1.0, 'L', 0], [[-9.8, 12.2, 12.2], -1.4, 1.0, 'R', 0], [[4.6, 13.8, 6.6], 0.6, 1.2, 'M', 0], [[-3.6, 13.8, 6.4], -0.6, 1.2, 'M', 0],
];
const RUMP = [0, 5.0, 16.4];
/** The line of the body: [x, y, z, thickness], neck to tail. */
const TRUNK = [[0, -2.1, 31.0, 2.1], [0, -1.8, 28.4, 1.95], [0, -1.5, 26.0, 2.45], [0, -1.4, 23.4, 3.4], [0, -0.6, 20.8, 3.3], [0, 1.4, 18.6, 2.4], [0, 3.8, 17.0, 1.5], [0, 6.4, 15.8, 0.5]];
const tailPts = ([tip, sway]) => { const a = RUMP; const m = lerp3(a, tip, 0.5); return [a, add(lerp3(a, tip, 0.25), [-sway * 0.4, 1.0, 1.4]), add(m, [sway * 0.2, 1.3, 1.9]), add(lerp3(a, tip, 0.78), [sway * 0.4, 0.6, 1.0]), tip]; };
export const GROUPS = ['L', 'M', 'R'];
export const J = {
  body: [0, 0.8, 18.6], chest: [0, 0, 22.2], neck: [0, -1.2, 26.4], head: [0, -2.2, 30.2], jaw: [0, -5.6, 31.5], eye: { L: EYES.L.at, R: EYES.R.at }, wreath: [0, -2.2, 35.0],
  wing: lr(ARM[0]), wing2: lr(spline(ARM, 0.56)), leg: lr([1.6, 0.4, 16.0]), foot: lr([1.9, -0.8, 14.0]), tail: RUMP,
  fan: { L: [5.4, 9.2, 13.0], M: [1.0, 10.0, 11.0], R: [-4.6, 9.4, 11.8] }, drift: [[-10, 0, 12], [6, 0, 14]],
};
const BONES = [['body', ell([3.4, 3.6, 3.8], [0, 1.6, 17.8])], ['chest', ell([4.0, 3.8, 4.2], [0, -0.8, 22.6])], ['neck', cone([0, -1.4, 26.6], [0, -1.9, 29.4], 2.0, 1.8)], ['head', ell([3.2, 3.6, 3.15], [0, -2.9, 32.6])]];
const bodyW = skinBy(BONES, 2.2);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(88); const jit = (a) => (R() * 2 - 1) * a;
  const f = body(S); down(S, f, jit); face(S, f); wreath(S, jit); wings(S, jit); legs(S); tail(S, jit); drift(S);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

function body(S) {
  const f = field([-6, -8.6, 10.8], [6, 10, 37], 0.21);
  // one line from the neck over a full breast to a point under the tail
  for (let i = 0; i < 20; i++) { const a = spline(TRUNK, i / 20); const b = spline(TRUNK, (i + 1) / 20); f.add(cone(a.slice(0, 3), b.slice(0, 3), a[3], b[3]), i ? 0.5 : 0); }
  for (const [q, k] of HEAD) f.add(q, k || 1.6);
  for (const s of SIDES) { f.add(ell([1.6, 2.0, 2.2], [sideOf(s) * 2.3, 0.3, 23.6]), 1.8); f.add(ell([0.9, 1.2, 1.5], [sideOf(s) * 1.25, 0.9, 17.0]), 1.0); f.add(ell([1.35, 0.6, 1.3], EYES[s].at, EYES[s].axes), 0.6); }
  // short feathers lapping down the back
  f.warp([-6, -1, 14], [6, 8, 30], (x, y, z) => { const a = Math.atan2(x, y); const r = Math.floor(z * 0.85); const q = z * 0.85 - r; const w = Math.abs((((a * 2.6 + (r % 2) * 0.5) % 1) + 1) % 1 - 0.5) * 2; return 0.08 * (1 - q) * (1 - w * w) * ss(0.4, 2, y); });
  S.surface('body', f, {
    tris: 4200, crease: 0.9, ao: 0.4, whole: true, colour: 1.2, skin: bodyW,
    paint: (p, n, { cav }) => { const back = ss(-0.3, 0.7, n[1]); const under = ss(-0.2, -0.9, n[2]); return { m: 'grey', s: 0.8 - 0.3 * back - 0.22 * under + 0.1 * n[2] - 0.7 * cav - 0.08 * ss(20, 15, p[2]) }; },
  });
  return f;
}

/** A coat of small round feathers over breast, flanks and back, barely off the skin, each row over the roots of the next; darker behind. */
function down(S, f, jit) {
  const n = 9; for (let r = 0; r < n; r++) {
    const u = mix(0.24, 0.8, r / (n - 1)); const [x0, y0, z0, k] = spline(TRUNK, u); const tan = unit(sub(spline(TRUNK, u + 0.01).slice(0, 3), spline(TRUNK, u - 0.01).slice(0, 3))); const side = [1, 0, 0]; const front = unit(cross(tan, side)); const m = Math.max(7, Math.round(k * 5.4));
    for (let i = 0; i < m; i++) {
      const a = ((i + 0.5 * (r % 2)) / m) * Math.PI * 2 + jit(0.06); const q = rayOut(f, [x0, y0, z0], add(mul(side, Math.sin(a)), mul(front, Math.cos(a)))); if (Math.hypot(Math.abs(q.p[0]) - 3.4, q.p[1] - 0.6, q.p[2] - 24.4) < 2.1) continue;
      const back = ss(-0.3, 0.7, q.n[1]); const d = unit(across(tan, q.n)); const L = 1.75 + jit(0.15); const at = (t) => snap(f, add(q.p, mul(d, L * t)), [0.02, 0.07, 0.09, 0.08][Math.round(t * 3)] * (0.4 + 0.6 * back));
      tuft(S, `down ${r}.${i}`, { pts: [0, 1 / 3, 2 / 3, 1].map(at), out: q.n, W: 0.72, seg: 3, m: 'grey', base: 0.75 - 0.33 * back, tip: 0.8 - 0.22 * back, tone: jit(0.03) - 0.06 * ss(20, 16, q.p[2]), flank: 0.02 + 0.04 * back, thick: 0.02 + 0.06 * back, round: 0.08 + 0.26 * back, ao: 0.25, skin: (p) => bodyW(p) });
    }
  }
}

function face(S, f) {
  const H = () => [['head', 1]];
  // the bill: a short hook over a smaller jaw
  S.sweep('bill', { pts: [[0, -5.8, 32.2], [0, -7.1, 32.1], [0, -8.2, 31.5], [0, -8.5, 30.6]], seg: 9, sides: 9, up: [0, 0, 1], whole: true, ao: 0.2, ease: (u) => 1 - (1 - u) ** 1.2, width: (t) => spline1([1.05, 0.78, 0.48, 0.06], t), thick: (t) => spline1([0.85, 0.7, 0.48, 0.08], t), paint: ({ t, top }) => ({ m: 'bill', s: 0.62 + 0.2 * top - 0.25 * t }), skin: H });
  S.sweep('jaw', { pts: [[0, -5.4, 31.3], [0, -6.8, 31.1], [0, -7.9, 30.8]], seg: 5, sides: 7, up: [0, 0, 1], whole: true, ao: 0.2, width: (t) => spline1([0.85, 0.6, 0.1], t), thick: (t) => spline1([0.42, 0.36, 0.1], t), paint: ({ top }) => (top > 0.35 ? { m: 'mouth', s: 0.6 } : { m: 'bill', s: 0.4 }), skin: () => [['jaw', 1]] });
  for (const o of [1, -1]) S.sweep(`nostril ${o}`, { pts: [[o * 0.5, -6.6, 32.7], [o * 0.56, -7.0, 32.5]], seg: 2, sides: 4, up: [o, 0, 1], ao: 0, caps: false, width: (t) => 0.16 * Math.sin(Math.PI * (0.15 + 0.7 * t)), paint: () => ({ m: 'ink', s: 0.3 }), skin: H });
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const place = placeAt(E.at, E.axes);
    glassEye(S, `eye ${s}`, E, o, { r: [1.42, 1.36], depth: 0.62, joint: `eye${s}`, k: 0.92, lid: (x) => 1.0 - 0.06 * x, layers: [
      { at: [0, -0.02], r: [1.18, 1.16], m: 'iris', s: (x, z) => 0.34 + 0.5 * ss(0.5, -1.1, z), glow: 0.08 }, { at: [0, 0.12], r: [0.66, 0.72], m: 'iris', s: 0.04 }, { at: [-0.36, 0.4], r: [0.34, 0.34], m: 'white', s: 1, glow: 0.3 }, { at: [0.4, -0.45], r: [0.17, 0.17], m: 'white', s: 0.9, glow: 0.15 },
    ] });
    if (process.env.LOOK) continue;
    const at = (x, z) => snap(f, place.p([x * o, -0.7, z]), 0.09);
    line(S, `shut ${s}`, `shut${s}`, [[-1.05, -0.2], [-0.4, -0.5], [0.4, -0.46], [1.35, 0.0]].map(([x, z]) => at(x, z)), 0.24); line(S, `happy ${s}`, `happy${s}`, [[-1.05, -0.4], [-0.5, 0.22], [0, 0.42], [0.5, 0.26], [1.2, -0.34]].map(([x, z]) => at(x, z)), 0.24);
  }
}

/** A bud: three petals closed round each other on a green cup, `d` the way it points. */
function bud(S, name, { at, d, L = 2.4, W = 0.8, skin, cup = true, open = 0 }) {
  const D = unit(d); const x = across([0.3, -1, 0.2], D); const y = cross(D, x);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; const o = add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); S.sweep(`${name} p${i}`, { pts: [at, add(at, add(mul(D, L * 0.3), mul(o, W * (0.62 + open * 0.3)))), add(at, add(mul(D, L * 0.72), mul(o, W * (0.6 + open * 0.8)))), add(at, add(mul(D, L), mul(o, W * (0.12 + open * 1.2))))], seg: 5, sides: 6, up: o, round: 0.3, caps: false, ao: 0.3, width: (t) => W * Math.sin(Math.PI * Math.min(1, 0.16 + 0.8 * t)) ** 0.7 + 0.02, thick: 0.14, paint: ({ t, side: q }) => ({ m: 'petal', s: 0.3 + 0.62 * ss(0.1, 0.85, t) - 0.12 * Math.abs(q) ** 3 }), skin }); }
  if (cup) S.sweep(`${name} cup`, { pts: [sub(at, mul(D, L * 0.12)), add(at, mul(D, L * 0.12)), add(at, mul(D, L * 0.3))], seg: 3, sides: 7, up: x, caps: false, ao: 0.3, width: (t) => [0.2, 0.62, 0.78, 0.7][Math.round(t * 3)] * W, paint: ({ t }) => ({ m: 'leaf', s: 0.4 + 0.3 * t }), skin });
}

function wreath(S, jit) {
  const W = () => [['wreath', 1]]; const c = [0, -1.7, 33.8];
  const at = (az, el, r = 3.6) => add(c, [r * Math.sin(az * DEG) * Math.cos(el * DEG), -r * Math.cos(az * DEG) * Math.cos(el * DEG), r * 0.92 * Math.sin(el * DEG)]);
  // three open blossoms over the brow, one behind each ear, one at the back
  for (const [i, [az, el, r]] of [[-32, 56, 2.2], [30, 53, 2.35], [2, 84, 2.3], [96, 44, 2.0], [-104, 42, 2.0], [178, 50, 2.3]].entries()) { const p = at(az, el, 3.75); const n = unit(add(sub(p, c), [0, -0.5, 0.2])); flower(S, `blossom ${i}`, { at: p, n, up: [jit(0.5), 0, 1], r, petals: 5, heart: 0.2, cup: 0.16, W: 0.42, skin: W, second: false, seg: 4, both: false, warm: -0.1 }); }
  // leaves tucked between and standing up behind
  for (const [i, [az, el, L, w, up]] of [[62, 34, 3.4, 0.95, 0.2], [-66, 34, 3.2, 0.95, 0.2], [70, 66, 4.0, 1.05, 0.9], [-60, 72, 3.8, 1.0, 1.0], [130, 48, 4.0, 1.1, 0.4], [-140, 46, 3.8, 1.05, 0.4], [156, 76, 4.4, 1.1, 1.0], [110, 20, 3.2, 0.9, -0.3], [-116, 18, 3.0, 0.9, -0.3], [200, 22, 3.2, 1.0, -0.2]].entries()) { const p = at(az, el, 3.3); const d = unit(add(sub(p, c), [0, 0, up * 3])); leaf(S, `wreath leaf ${i}`, { root: p, tip: add(p, mul(d, L)), W: w, bow: [0, 0, 0.35], face: across([0, -1, 0.6], d), m: 'leaf', seg: 5, tone: jit(0.08), skin: W }); }
  // buds on stalks, to the back and its left as in the art, two on its right
  for (const [i, [az, el, H, L, dx]] of [[98, 72, 4.4, 2.0, 0.5], [120, 52, 5.0, 2.1, 0.9], [112, 28, 4.4, 2.2, 0.8], [-122, 60, 4.0, 1.9, -0.5], [-126, 32, 4.2, 2.0, -0.8]].entries()) { const p = at(az, el, 3.2); const o = unit(add(sub(p, c), [dx, 0.4, 1.3])); const q = add(p, mul(o, H)); S.sweep(`stalk ${i}`, { pts: [p, add(lerp3(p, q, 0.5), [0, 0.2, -0.4]), q], seg: 5, sides: 5, up: [0, -1, 0], caps: false, ao: 0.2, width: () => 0.2, paint: () => ({ m: 'leaf', s: 0.36 }), skin: W }); bud(S, `bud ${i}`, { at: q, d: add(o, [0, 0, 0.3]), L, W: 0.72, skin: W }); }
}

function wings(S, jit) {
  const TIPS = [[17.0, 4.2, 41.6], [19.6, 4.4, 38.6], [20.6, 4.4, 34.8], [20.2, 4.3, 31.0], [18.9, 4.1, 27.6], [17.0, 3.9, 24.6], [14.8, 3.6, 22.2], [12.4, 3.3, 20.6], [10.0, 3.0, 19.6], [7.8, 2.6, 19.2], [5.8, 2.2, 19.6]];
  const col = (lo, k) => (t) => lo + k * ss(0.08, 0.92, t);
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const face = unit([o * 0.14, -1, 0.04]); const A = (u) => X(spline(ARM, u)); const N = TIPS.length;
    const rig = (u) => { const b = ss(0.12, 0, u); const k = ss(0.42, 0.7, u); return [['chest', b], [`wing${s}`, (1 - b) * (1 - k)], [`wing2${s}`, (1 - b) * k]]; };
    S.sweep(`arm ${s}`, { pts: ARM.map(X), seg: 18, sides: 9, up: face, width: (t) => spline1([1.9, 1.6, 1.2, 1.1, 0.8, 0.12], t), thick: (t) => spline1([1.7, 1.3, 1.0, 0.9, 0.62, 0.1], t), whole: true, ao: 0.35, paint: ({ top, side: x, t }) => ({ m: 'grey', s: 0.74 + 0.14 * x * o + (top > -0.15 ? 0 : -0.16) - 0.06 * Math.abs(Math.sin(t * 34)) }), skin: (p, { t }) => rig(t) });
    const uAt = (v) => mix(0.99, 0.12, v ** 0.9); const tipAt = (v) => { const k = v * (N - 1); const a = Math.floor(k); return lerp3(X(TIPS[a]), X(TIPS[Math.min(N - 1, a + 1)]), k - a); };
    // the long ones: petals, drawn out to a point
    for (let i = 0; i < N; i++) { const v = i / (N - 1); const u = uAt(v); const root = A(u); const tip = add(tipAt(v), [jit(0.25), 0, jit(0.25)]); const side = cross(face, unit(sub(tip, root))); feather(S, `flight ${s}${i}`, { root: add(root, [0, 0.35 + 0.05 * i, 0]), tip, W: mix(1.75, 1.45, v), bow: add(mul(side, o * -0.6 * (1 - v * 1.4)), [0, 0.5, 0]), face, seg: 8, T: 0.2, sharp: 1.35, m: 'petal', col: col(0.38, 0.64), tone: (i % 2 ? -0.05 : 0.03) + jit(0.02), skin: () => rig(Math.max(0.14, u)) }); }
    // the rows over them: [front -1 or back 1, how many, how far down, half width, ramp, dark end, range]
    for (const [r, [y, n, len, W, m, lo, k, off, from]] of [[-1, 11, 0.66, 1.5, 'petal', 0.34, 0.64, 0.6, 0.04], [-1, 9, 0.4, 1.3, 'petal', 0.46, 0.54, 0.9, 0.2], [1, 11, 0.68, 1.5, 'petal', 0.32, 0.6, 0.6, 0.04], [1, 9, 0.48, 1.3, 'petal', 0.42, 0.54, 0.9, 0.18], [1, 11, 0.32, 1.05, 'grey', 0.46, 0.4, 1.2, 0.26]].entries()) for (let i = 0; i < n; i++) {
      const v = mix(from, 1, i / (n - 1)); const u = Math.min(0.95, uAt(v)); const root = A(u); const tip = lerp3(root, tipAt(v), len * (1 + jit(0.05)) * mix(0.74, 1, ss(0, 0.4, v)));
      feather(S, `covert ${s}${r}.${i}`, { root: add(root, [0, y * off * 0.8, 0]), tip: add(tip, [0, y * off * 0.6, 0]), W, bow: [0, y * off * 0.4, 0], face: mul(face, -y), m, col: col(lo, k), seg: 5, sharp: 1.7, tone: jit(0.04) - 0.05 * (i % 2), skin: () => rig(Math.max(0.12, u)) });
    }
  }
}

function legs(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; const foot = () => [[`foot${s}`, 1]]; const k = J.foot[s];
    S.sweep(`shank ${s}`, { pts: [X([1.6, 0.4, 16.2]), X([1.9, 0.0, 15.0]), k], seg: 5, sides: 7, up: [0, -1, 0], ao: 0.3, whole: true, width: (t) => mix(0.72, 0.5, t), paint: ({ t, n }) => ({ m: 'leaf', s: 0.42 + 0.14 * n[2] + 0.1 * t }), skin: (p) => { const q = ss(15.2, 14.2, p[2]); return [[`leg${s}`, 1 - q], [`foot${s}`, q]]; } });
    for (const [i, [dx, y0, L]] of [[-0.6, -1, 1], [0.05, -1.15, 1.1], [0.7, -0.95, 1], [0.05, 0.9, 0.8]].entries()) { const d = y0 < 0 ? -1 : 1; S.sweep(`toe ${s}${i}`, { pts: [k, add(k, X([dx * 0.7, d * 0.95 * L, 0.1])), add(k, X([dx, d * 1.7 * L, -0.65])), add(k, X([dx * 0.9, d * 1.35 * L, -1.65]))], seg: 6, sides: 5, up: [o, 0, 0], caps: false, ao: 0.25, whole: true, width: (t) => 0.42 * (1 - 0.8 * t ** 1.6), paint: ({ t }) => ({ m: t > 0.78 ? 'bill' : 'leaf', s: t > 0.78 ? 0.3 : 0.5 + 0.12 * t }), skin: foot }); }
  }
}

function tail(S, jit) {
  // short leaves lapping up over the rump, and a few under it
  for (const [i, [x, y, z, tx, ty, tz, W]] of [[0, 2.6, 20.0, 0, 7.4, 16.6, 1.0], [1.3, 2.4, 19.2, 3.6, 7.2, 15.6, 0.95], [-1.3, 2.4, 19.2, -3.6, 7.2, 15.6, 0.95], [1.9, 2.0, 18.0, 5.4, 6.2, 13.8, 0.9], [-1.9, 2.0, 18.0, -5.4, 6.2, 13.8, 0.9], [0.7, 2.0, 16.6, 1.9, 4.8, 12.4, 0.85], [-0.7, 2.0, 16.6, -1.9, 4.8, 12.4, 0.85]].entries()) leaf(S, `rump ${i}`, { root: [x, y, z], tip: [tx, ty, tz], W, bow: i < 5 ? [x * 0.25, 0.7, 0.9] : [0, -0.5, -0.2], face: i < 5 ? unit([x * 0.3, 0.8, 0.8]) : [0, -1, 0.2], m: 'leaf', seg: 6, tone: -0.08 + jit(0.05), skin: (p, { t }) => { const k = ss(0.15, 0.6, t); return [['body', 1 - k], ['tail', k]]; } });
  TAIL.forEach((q, i) => {
    const [tip, , W, g, bloom] = q; const pts = tailPts(q); const w = (t) => { const a = ss(0.02, 0.2, t); const b = ss(0.36, 0.66, t); return [['body', 1 - a], ['tail', a * (1 - b)], [`fan${g}`, a * b]]; };
    // a willow leaf: two halves either side of a sunken rib
    S.sweep(`willow ${i}`, { pts, seg: 13, sides: 8, up: (t) => unit([tip[0] * -0.02, -0.8, 0.7]), round: 0.35, caps: false, ao: 0.45, ease: (u) => 1 - (1 - u) ** 1.1, width: (t) => W * (0.3 + 0.7 * ss(0, 0.55, t)) * (1 - ss(0.72, 1, t) ** 1.6 * 0.96), thick: (t, sa) => 0.24 * (1 - 0.6 * t) * (sa > 0 ? 1 : 0.6), paint: ({ t, side: x, top }) => ({ m: 'leaf', s: 0.24 + 0.5 * ss(0.0, 0.75, t) + 0.16 * ss(0.1, 0.8, Math.abs(x)) - (top < -0.2 ? 0.08 : 0) - (Math.abs(x) < 0.2 ? 0.1 : 0) + jit(0.02) + (i % 2 ? -0.05 : 0.04) }), skin: (p, { t }) => w(t) });
    if (bloom) { const d = unit(add(unit(sub(tip, pts[3])), [0, -0.2, 0.15])); bud(S, `tail bud ${i}`, { at: tip, d, L: 3.2, W: 1.25, open: 0.45, skin: () => [[`fan${g}`, 1]] }); }
  });
}

function drift(S) {
  const petal = (i, [x, y, z], a, L, j) => { const d = [Math.cos(a), -0.15, Math.sin(a)]; const c = [x, y, z]; S.sweep(`petal ${i}`, { pts: [sub(c, mul(d, L * 0.5)), add(c, [0, -0.3, -0.1]), add(c, mul(d, L * 0.5))], seg: 5, sides: 6, up: [0.2, -1, 0.35], round: 0.3, caps: false, ao: 0, occludes: false, width: (t) => 0.42 * L * Math.sin(Math.PI * Math.min(1, 0.1 + 0.86 * t)) ** 0.7 + 0.01, thick: 0.13, paint: ({ t, side: q }) => ({ m: 'petal', s: 0.36 + 0.6 * ss(0.05, 0.8, t) - 0.1 * Math.abs(q) }), skin: () => [[`drift${j}`, 1]] }); };
  [[[-16.4, 0, 19.6], 1.5, 2.2, 1], [[-14.2, -2, 16.8], 2.0, 2.3, 1], [[-11.6, 0, 14.8], 1.2, 2.1, 1], [[-17.0, 2, 14.0], 2.3, 1.8, 1], [[-15.4, 1, 6.2], 0.4, 2.3, 1], [[-6.0, -4, 7.6], 1.9, 2.0, 1], [[16.4, 2, 12.2], 2.1, 2.2, 2], [[13.0, -2, 5.0], 1.2, 2.2, 2], [[6.4, -3, 4.4], 0.9, 2.3, 2], [[17.2, 0, 17.4], 1.4, 1.8, 2]].forEach(([c, a, L, j], i) => petal(i, c, a, L, j));
  bud(S, 'drift bud 0', { at: [-13.4, -1.5, 10.2], d: [-0.7, -0.2, 0.7], L: 2.6, W: 0.95, open: 0.15, skin: () => [['drift1', 1]] }); bud(S, 'drift bud 1', { at: [10.8, -3, 9.4], d: [0.8, -0.2, 0.5], L: 2.4, W: 0.9, open: 0.15, skin: () => [['drift2', 1]] });
}

export default { build, J };

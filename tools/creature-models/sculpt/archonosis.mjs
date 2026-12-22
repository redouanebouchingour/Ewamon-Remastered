// Archonosis (Ghost / Mystic, last of Zaptus's line): a sorcerer of five eyes who holds a storm in one hand. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a mask of old ivory, a dome drawn down to a square chin, with five magenta eyes in it, one upright on the brow and four slanting
// about it; a violet cowl, and behind it a tall mitre of a fan with a pale blue rim, a notch in its top and four more eyes; a collar of two
// swept-up points over a crimson-purple robe, rimmed in the same blue, that falls open from a pink stone over a navy underrobe
// and flares into a navy hem; bell sleeves of indigo, black inside, with lilac hands: the right one bears a whirling blue orb, the left lies open; lilac crystals grown out
// of the left shoulder; for legs a violet ghost's tail, streaked with light, that swings down in an S to a curled tip.
// The stance is the game's: facing -Y, head straight, the tail's S to be seen from in front.
import { DEG, across, add, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, kit, pastBend, sideOf, snap } from './lib/kit.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';

const RAMPS = {
  ivory: [[0, '#5a4048'], [0.25, '#a08878'], [0.5, '#dccba4'], [0.78, '#f6eac8'], [1, '#fffcec']],
  eye: [[0, '#4a0448'], [0.35, '#a00c96'], [0.65, '#e234cc'], [0.88, '#ff94f0'], [1, '#ffe6ff']],
  ink: [[0, '#0a0414'], [0.6, '#22102c'], [1, '#4a3258']],
  cowl: [[0, '#120a30'], [0.3, '#2c1a5c'], [0.55, '#4a2c86'], [0.8, '#6e4cae'], [1, '#9a7cd4']],
  trim: [[0, '#2c3a78'], [0.4, '#6478c0'], [0.7, '#9cb0e4'], [1, '#dce8ff']],
  robe: [[0, '#3a0424'], [0.25, '#7c0e50'], [0.5, '#bc2474'], [0.75, '#dc4890'], [1, '#ff8cbc']],
  navy: [[0, '#0a1230'], [0.35, '#17295c'], [0.65, '#274a86'], [1, '#5484bc']],
  sleeve: [[0, '#120828'], [0.3, '#2c1a56'], [0.6, '#4c3286'], [0.85, '#7452b0'], [1, '#9e7cd2']],
  hand: [[0, '#2a1a50'], [0.35, '#5c4494'], [0.65, '#8e72c4'], [0.88, '#b69ce4'], [1, '#e0d0ff']],
  orb: [[0, '#1c3c9c'], [0.3, '#2e70d4'], [0.55, '#4cb0ee'], [0.8, '#96e4fa'], [1, '#eaffff']],
  tail: [[0, '#28084e'], [0.25, '#521a86'], [0.5, '#8636b4'], [0.75, '#aa5cd4'], [1, '#d094f0']],
  glow: [[0, '#4a5cd0'], [0.5, '#7ea2f4'], [1, '#d0e4ff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const on = (j) => () => [[j, 1]];
/** A drawn line: a lash, a lip. */
const line = (S, name, joint, pts, w, m = 'ink', s = 0.2) => S.sweep(name, { pts, seg: 14, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s }), skin: on(joint) });
const HEAD = [[ell([3.25, 3.1, 3.5], [0, -1.6, 32.0]), 0], [cone([0, -2.5, 30.0], [0, -3.3, 28.2], 2.0, 1.3), 1.8]]; const skull = skinOf(HEAD);
/** The five eyes: [name, x, z, half width, half height, tilt]. */
export const FIVE = [['C', 0, 32.9, 0.9, 2.05, 0], ['AL', 1.95, 32.4, 1.2, 0.75, 30], ['AR', -1.95, 32.4, 1.2, 0.75, 30], ['BL', 1.85, 30.0, 1.55, 1.0, 26], ['BR', -1.85, 30.0, 1.55, 1.0, 26]];
export const EYES = Object.fromEntries(FIVE.map(([n, x, z, , , tilt]) => [n, eyeOn(skull.front(x, z, -0.05), Math.sign(x) || 1, tilt, 0.8)]));
export const TAIL = [[0, 0.4, 17.0], [1.4, 0.6, 12.6], [4.6, 0.8, 9.6], [2.4, 0.7, 7.0], [-3.0, 0.4, 6.7], [-6.6, 0.2, 4.7], [-5.0, 0, 2.2], [0.2, 0.1, 1.6], [4.2, 0.4, 2.0], [7.0, 0.6, 3.6], [8.8, 0.8, 3.0]];
const TAIL_R = [3.7, 3.5, 3.0, 2.45, 2.15, 2.05, 1.9, 1.55, 1.1, 0.62, 0.12];
export const TAIL_JOINTS = 7;
export const J = {
  body: [0, 0.4, 17.0], chest: [0, 0.4, 21.0], head: [0, -0.4, 27.2], fan: [0, 1.4, 30.0],
  shoulder: { L: [4.4, 0.2, 24.0], R: [-4.4, 0.2, 24.0] }, elbow: { L: [8.0, 0.4, 20.4], R: [-7.6, 0.2, 19.8] }, wrist: { L: [10.4, -3.0, 20.6], R: [-8.6, -4.0, 19.8] },
  orb: [-8.8, -5.0, 25.0], robe: [0, 0.6, 20.0], robeB: [0, 5.0, 16.0], robeL: [6.0, 0.4, 16.0], robeR: [-6.0, 0.4, 16.0], wisps: [-6.0, 0, 3.6],
};
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, 0.06 + (i / TAIL_JOINTS) * 0.88));
J.cuff = { L: add(J.wrist.L, [0, 0.8, -0.6]), R: add(J.wrist.R, [0, 0.8, -0.6]) };
const tailW = (u) => chainW('tail', TAIL_JOINTS, 'body', clamp((u - 0.06) / 0.94));
const chestW = (p) => { const c = ss(18, 22, p[2]); return [['body', 1 - c], ['chest', c]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS);
  mask(S); cowl(S); torso(S); robe(S, K); collar(S, K); sleeves(S); hands(S); orb(S); crystals(S); tail(S);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.003 });
}

/** An almond of light laid on a skin: [half width, half height], its frame's x along it. */
function almond(S, name, joint, at, axes, a, b, { tris = 330 } = {}) {
  const f = field([-a - 0.4, -0.8, -b - 0.4], [a + 0.4, 0.8, b + 0.4], 0.11); const wide = a >= b; const L = wide ? a : b; const W = wide ? b : a; const c = (L * L - W * W) / (2 * W); const r = c + W;
  // two arcs crossing: a true almond with points
  const out = (x, z) => { const [l, w] = wide ? [x, Math.abs(z)] : [z, Math.abs(x)]; return Math.hypot(l, w + c) - r; };
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const e = out(x, z); return Math.max(e, Math.abs(y) - 0.3 * Math.sqrt(clamp(-e / W)) - 0.05) * 0.8; } });
  S.surface(name, f, {
    tris, place: placeAt(at, axes), ao: 0, occludes: false, colour: 1.6, error: 0.035, skin: on(joint),
    paint: ([x, , z]) => { const e = -out(x, z) / W; if (e < 0.17) return { m: 'ink', s: 0.1 }; return { m: 'eye', s: mix(0.42, 1.0, ss(0.26, 0.9, e)), glow: 0.1 + 0.26 * ss(0.4, 0.95, e) }; },
  });
}

function mask(S) {
  const f = field([-4.2, -5.6, 26.0], [4.2, 2.2, 36.4], 0.13); for (const [q, k] of HEAD) f.add(q, k);
  f.add(rbox([1.0, 1.0, 1.0], [0, -3.4, 28.0], 0.35), 0.5); f.add(cone([0, -4.7, 31.0], [0, -4.8, 28.4], 0.3, 0.42), 0.8);                                    // the square chin, a ridge for a nose
  for (const o of [1, -1]) { f.sub(ell([1.1, 0.8, 2.0], [o * 2.7, -4.0, 28.4], [[1, 0, 0], [0, 1, 0], unit([o * 0.4, 0, 1])]), 0.8); f.add(cone(add(skull.front(o * 0.6, 31.2).p, [0, 0.15, 0]), add(skull.front(o * 2.9, 32.0).p, [0, 0.2, 0]), 0.3, 0.25), 0.5); }
  S.surface('mask', f, { tris: 1700, crease: 0.8, ao: 0.35, whole: true, error: 0.015, skin: on('head'), keep: (p) => p[1] < 0.6, paint: (p, n, { cav }) => ({ m: 'ivory', s: 0.84 - 0.7 * cav + 0.08 * n[2] - 0.12 * ss(2.2, 3.4, Math.abs(p[0])) - 0.18 * ss(28.8, 27.4, p[2]) }) });
  for (const [n, , , a, b] of FIVE) almond(S, `eye ${n}`, `eye${n}`, EYES[n].at, EYES[n].axes, a, b, { tris: 300 });
  S.sweep('slit', { pts: [0.75, 0, -0.75].map((z) => add(EYES.C.at, add(mul(EYES.C.axes[2], z), mul(EYES.C.axes[1], -0.36)))), seg: 6, sides: 4, up: mul(EYES.C.axes[1], -1), ao: 0, occludes: false, caps: false, width: (t) => 0.17 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)), thick: 0.06, paint: () => ({ m: 'eye', s: 0.12 }), skin: on('eyeC') });
  if (process.env.LOOK) return;
  for (const [n, x, , a, b] of FIVE) { const P = placeAt(EYES[n].at, EYES[n].axes); const L = n === 'C' ? [[0, b * 0.9], [0.12, 0], [0, -b * 0.9]] : [[-a, 0.1 * Math.sign(x) * -1], [0, -b * 0.35], [a, 0.1 * Math.sign(x)]]; S.sweep(`shut ${n}`, { pts: L.map(([u, w]) => snap(f, P.p([u, -0.3, w]), 0.05)), seg: 10, sides: 6, up: [0, -1, 0], width: (t) => 0.24 * Math.sin(Math.PI * clamp(t, 0.04, 0.96)) ** 0.6, thick: 0.14, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.2 }), skin: on('shut') }); }
}

// the mitre's outline, x >= 0, z up from its foot: [half width, height], and the notch in its top
const FAN = [[2.2, 28.4], [4.6, 29.6], [6.3, 31.0], [6.7, 33.6], [6.0, 36.4], [4.3, 38.6], [2.2, 39.8], [1.15, 39.9]]; const NOTCH = [[1.15, 39.9], [1.35, 38.4], [1.3, 37.1], [0.75, 36.4], [0, 36.2]];
const bendY = (x, z) => 1.7 - 0.028 * x * x - 0.075 * (z - 32);
/** The violet cowl with the back of the head in it, and the fan standing up behind. */
function cowl(S) {
  const f = field([-5.4, -5.4, 24.4], [5.4, 6.4, 37.6], 0.19); f.add(ell([4.1, 4.0, 4.3], [0, 0.5, 32.0])); f.add(ell([3.5, 3.5, 2.6], [0, 1.7, 31.0]), 1.2); f.add(cone([0, -0.4, 28.6], [0, -0.2, 25], 2.7, 3.2), 1.0); f.sub(ell([3.42, 4.4, 4.2], [0, -4.0, 31.4]), 0.3); f.sub(cone([0, -5.4, 30], [0, -5.4, 27.0], 2.9, 2.0), 0.3);
  S.surface('cowl', f, { tris: 1500, crease: 1.0, ao: 0.5, whole: true, skin: (p) => { const h = ss(25.4, 28.2, p[2]); return [['chest', 1 - h], ['head', h]]; }, paint: (p, n, { cav }) => ({ m: 'cowl', s: (p[1] < -1.6 ? 0.26 : 0.52) - 0.5 * cav + 0.18 * n[2] + 0.06 * Math.sin(p[2] * 1.6 + Math.abs(p[0])) }) });
  // the fan: a bowed plate cut to its outline
  const half = [...Array.from({ length: 33 }, (_, i) => spline(FAN, i / 32)), ...Array.from({ length: 14 }, (_, i) => spline(NOTCH, (i + 1) / 14))]; const poly = [...half, ...half.slice(0, -1).reverse().map(([x, z]) => [-x, z])];
  const seg = (x, z, a, b) => { const dx = b[0] - a[0]; const dz = b[1] - a[1]; const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
  const edge = (x, z) => { let d = 99; let inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { d = Math.min(d, seg(x, z, poly[j], poly[i])); if (poly[i][1] > z !== poly[j][1] > z && x < ((poly[j][0] - poly[i][0]) * (z - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) inside = !inside; } return inside ? -d : d; };
  const g = field([-7.6, -1.6, 27.6], [7.6, 3.6, 40.8], 0.2); g.add({ lo: g.lo, hi: g.hi, d: (x, y, z) => { const v = y - bendY(x, z); return Math.abs(v) > 2.2 ? Math.abs(v) - 0.5 : Math.max(edge(x, z), Math.abs(v) - 0.42) * 0.95; } });
  S.surface('fan', g, { tris: 1000, error: 0.02, ao: 0.3, whole: true, skin: on('fan'), paint: (p, n) => { const a = Math.atan2(p[0], p[2] - 29); return { m: 'cowl', s: (n[1] > 0.2 ? 0.44 : 0.4) + 0.08 * Math.cos(a * 9) + 0.14 * ss(31, 39, p[2]) - 0.14 * ss(5, 2.6, Math.hypot(p[0], p[2] - 32)) }; } });
  const rim = [...poly, poly[0]].map(([x, z]) => [x, bendY(x, z), z]);
  S.sweep('fan rim', { pts: rim, seg: 92, sides: 6, up: (t) => [0, -1, 0.1 + 0 * t], caps: false, whole: true, ao: 0.2, width: () => 0.42, thick: () => 0.66, paint: ({ top }) => ({ m: 'trim', s: 0.66 + 0.16 * Math.abs(top) }), skin: on('fan') });
  for (const o of [1, -1]) for (const [x, z, a, b, tilt] of [[3.9, 35.5, 1.2, 0.72, 48], [4.9, 32.8, 1.05, 0.55, 18]]) { const c = Math.cos(o * tilt * DEG); const q = Math.sin(o * tilt * DEG); const n = unit([0.056 * x * o, 1, 0]); const X = unit(across([c, 0, q], n)); almond(S, `stud ${o}${z}`, 'fan', [o * x, bendY(x, z) - 0.42, z], [X, n, cross(X, n)], a, b, { tris: 120 }); }
}

/** The navy underrobe, its folds falling from the stone. */
function torso(S) {
  const f = field([-6.6, -5.2, 12], [6.6, 5.2, 27.6], 0.22); f.add(ell([4.6, 3.3, 4.2], [0, 0.3, 22.6])); f.add(cone([0, 0.3, 21], [0, 0.4, 13.6], 3.6, 3.9), 1.6); f.add(cone([0, 0.2, 24], [0, -0.1, 27], 3.0, 2.6), 1.2);
  const fold = (x, z) => Math.sin(x * 2.1 + 0.5 * Math.sin(z * 0.7) + (z - 20) * 0.16); f.warp([-6.6, -5.2, 12], [6.6, 0, 24], (x, y, z) => 0.24 * fold(x, z) * ss(24, 20, z));
  S.surface('underrobe', f, { tris: 1300, crease: 0.8, ao: 0.4, skin: chestW, keep: (p) => p[1] < 2.4, paint: (p, n, { cav }) => ({ m: 'navy', s: 0.5 + 0.2 * fold(p[0], p[2]) - 0.4 * cav - 0.12 * ss(16, 13, p[2]) }) });
  const at = [0, -4.5, 23.9]; almond(S, 'stone', 'chest', at, [[1, 0, 0], unit([0, 1, 0.16]), unit([0, -0.16, 1])], 0.95, 1.45, { tris: 300 });
}

const A = (u, v) => { const open = mix(9, 29, v ** 1.2); return mix(open, 360 - open, u) * DEG; };   // the robe's angle: 0 ahead, 90 its left
const robeAt = (u, v) => {
  const a = A(u, v); const flare = v ** 1.5; const f = (Math.sin(a * 6 + 0.6) * 0.62 + 0.3 * Math.sin(a * 11 + 2)) * v ** 1.3; const r = mix(3.9, 9.6, 0.3 * v + 0.7 * flare) + f;
  return [Math.sin(a) * r * 1.05, 0.5 - Math.cos(a) * r * 0.8, mix(24.6, 11.8, v) + 0.5 * Math.sin(a * 6 + 0.1) * v ** 2 - 0.9 * Math.cos(a) * -1 * v ** 3 * 0.6 - 0.7 * ss(0.15, 0, Math.min(u, 1 - u)) * v];
};
/** What the robe hangs from: chest above, four swinging hems below. */
const robeW = (u, v) => { const low = ss(0.2, 0.85, v); const c = ss(0.22, 0.42, Math.min(u, 1 - u)); return [['chest', ss(0.34, 0.12, v)], ['robe', (1 - low) * ss(0.12, 0.34, v)], ['robeB', low * c], [u < 0.5 ? 'robeL' : 'robeR', low * (1 - c)]]; };
function robe(S, K) {
  K.sheet('robe', {
    nu: 110, nv: 34, tris: 3700, error: 0.012, colour: 1.4, thick: () => 0.3, whole: true, ao: 0.42, out: (p) => [p[0], p[1] - 0.5, 1.0], at: robeAt,
    paint: ({ u, v, back }) => { const f = Math.sin(A(u, v) * 6 + 0.6); if (back) return { m: 'ink', s: 0.45 }; const s = 0.5 + 0.22 * f * ss(0.05, 0.6, v) + 0.1 * Math.sin(A(u, v) * 2 + 1 + v * 2); return v > 0.875 ? { m: 'navy', s: s + 0.05 } : { m: 'robe', s: s + 0.04 }; }, skin: (p, { u, v }) => robeW(u, v),
  });
  for (const e of [0, 1]) S.sweep(`robe trim ${e}`, { pts: Array.from({ length: 13 }, (_, i) => robeAt(e, 0.03 + 0.95 * (i / 12))), seg: 20, sides: 6, up: [0, -1, 0.2], whole: true, ao: 0.2, width: () => 0.46, thick: () => 0.36, paint: ({ top, side: x }) => ({ m: 'trim', s: 0.6 + 0.16 * top - 0.12 * Math.abs(x) }), skin: (p, { t }) => robeW(e, 0.03 + 0.95 * t) });
}

/** The collar's two horns, and the short cape over the shoulders under it. */
function collar(S, K) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (l) => l.map((p) => [o * p[0], p[1], p[2]]);
    // over the shoulder: a pointed panel, its hem rimmed dark
    const top = X([[1.6, -3.6, 24.4], [4.2, -2.6, 25.6], [5.0, 0.8, 25.8], [3.6, 3.2, 25.6], [0, 4.0, 25.4]]); const hem = X([[2.6, -4.6, 21.6], [7.6, -3.4, 22.0], [9.2, 0.6, 21.8], [6.0, 4.8, 21.6], [0, 5.4, 22.0]]);
    const W = (p) => { const a = 0.7 * ss(4.4, 7.2, o * p[0]); return [['chest', 1 - a], [`arm${s}`, a]]; };
    K.sheet(`mantle ${s}`, { nu: 34, nv: 10, tris: 640, error: 0.02, thick: () => 0.34, whole: true, ao: 0.4, out: (p) => [p[0] * 0.6, p[1], 3], at: (u, v) => { const p = lerp3(spline(top, u), spline(hem, u), v); return add(p, [0, 0, 0.9 * Math.sin(Math.PI * v) - 0.55 * Math.abs(Math.sin(u * Math.PI * 2.5)) * v ** 3]); }, paint: ({ u, v, back }) => (back ? { m: 'ink', s: 0.4 } : v > 0.9 ? { m: 'robe', s: 0.2 } : { m: 'robe', s: 0.52 + 0.14 * Math.sin(u * 13) * v - 0.1 * v }), skin: W });
    const inn = X([[0.4, -4.3, 23.2], [2.2, -3.4, 25.2], [3.4, -1.4, 26.6], [3.4, 1.4, 27.0], [2.0, 3.0, 27.2], [-0.5, 3.4, 27.2]]); const rim = X([[0.7, -5.2, 22.4], [3.6, -4.9, 24.2], [6.2, -3.2, 27.0], [8.2, -0.6, 31.4], [6.8, 2.4, 27.4], [3.4, 4.8, 24.6], [1.2, 5.7, 23.0], [-0.5, 5.5, 23.8]]);
    const at = (u, v) => { const p = lerp3(spline(inn, u), spline(rim, u), v); return add(p, mul([o * 0.5, -0.1, 0.55], 0.9 * Math.sin(Math.PI * v))); };
    K.sheet(`collar ${s}`, { nu: 44, nv: 12, tris: 700, error: 0.014, thick: () => 0.36, whole: true, ao: 0.35, out: (p) => [p[0] * 0.5, p[1] < 0 ? -1.4 : 1.4, 1.6], at, paint: ({ u, v, back }) => (back ? { m: 'robe', s: 0.24 } : { m: 'robe', s: 0.46 + 0.42 * Math.exp(-(((u - 0.3) / 0.1) ** 2) - (((v - 0.55) / 0.2) ** 2)) + 0.08 * Math.sin(u * 9 + v * 2) - 0.16 * ss(0.25, 0, v) }), skin: on('chest') });
    S.sweep(`collar rim ${s}`, { pts: Array.from({ length: 24 }, (_, i) => at(i / 23, 1)), seg: 30, sides: 6, up: [0, -0.6, 1], whole: true, ao: 0.2, width: () => 0.36, thick: () => 0.36, paint: ({ top }) => ({ m: 'trim', s: 0.62 + 0.2 * top }), skin: on('chest') });
  }
}

function sleeves(S) {
  for (const s of SIDES) {
    const sh = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const o = sideOf(s); const d = unit(sub(w, e)); const m = add(w, mul(d, 0.7));
    const lo = [Math.min(sh[0], w[0]) - 4, w[1] - 4.4, 12.6]; const hi = [Math.max(sh[0], w[0]) + 4, 4.6, 27.4]; const f = field(lo, hi, 0.21);
    f.add(cone(add(sh, [-o * 0.8, 0, 0]), e, 2.3, 2.3)); f.add(cone(e, w, 2.3, 2.7), 1.0); f.add(cone(add(e, [0, -0.6, -1.2]), add(w, [o * 0.2, 0.9, -4.6]), 1.9, 1.3), 1.6); f.add(cone(add(w, [0, 0.2, -1]), add(w, [o * 0.2, 0.9, -4.6]), 2.3, 1.25), 1.2);
    const g = dot(m, d); f.and({ d: (x, y, z) => (x * d[0] + y * d[1] + z * d[2] - g) * 0.98 }, 0.25);                                     // the mouth of the bell, cut square to the arm
    const hole = [cone(add(w, mul(d, 2.0)), add(w, mul(d, -2.4)), 2.15, 1.5), cone(add(w, add(mul(d, 1.4), [0, 0, -1.2])), add(w, add(mul(d, 1.0), [o * 0.2, 0, -4.4])), 1.75, 0.8)]; for (const q of hole) f.sub(q, 0.25); const inHole = (p) => Math.min(...hole.map((q) => q.d(...p)));
    f.warp(lo, hi, (x, y, z) => 0.16 * Math.sin(1.9 * (z + 0.7 * o * x) + 0.8 * y) * ss(4.5, 6, o * x));
    S.surface(`sleeve ${s}`, f, {
      tris: 1450, crease: 1.0, ao: 0.4, whole: true, colour: 1.3, error: 0.02,
      skin: (p) => { const b = ss(1.6, -1.0, dot(sub(p, sh), unit(sub(e, sh)))); const k = pastBend(p, e, sub(e, sh), sub(w, e), 1.6); const c = k * ss(-0.6, -4.2, p[2] - w[2]); return [['chest', b], [`arm${s}`, (1 - b) * (1 - k)], [`fore${s}`, (1 - b) * (k - c)], [`cuff${s}`, (1 - b) * c]]; },
      paint: (p, n, { cav }) => { const h = inHole(p); if (h < 0.06) return { m: 'ink', s: 0.12 }; return { m: 'sleeve', s: 0.5 - 0.5 * cav + 0.18 * n[2] + 0.08 * Math.sin(1.9 * (p[2] + 0.7 * o * p[0]) + 0.8 * p[1]) }; },
    });
    // the blue hem: a tube run round the bell's mouth, wherever the cut left its edge
    const c = add(w, add(mul(d, 0.05), [0, 0, -1.6])); const Y = across([0, 0, 1], d); const X = cross(Y, d); const ring = Array.from({ length: 27 }, (_, i) => { const a = (i / 26) * Math.PI * 2.0; const q = add(mul(X, Math.sin(a)), mul(Y, Math.cos(a))); let t = 7; while (t > 0.4 && f.at(...add(c, mul(q, t))) > 0) t -= 0.04; return add(c, add(mul(q, t - 0.14), mul(d, 0.55))); });
    S.sweep(`cuff rim ${s}`, { pts: ring, seg: 30, sides: 5, up: d, caps: false, whole: true, ao: 0.2, width: () => 0.36, thick: () => 0.32, paint: ({ top }) => ({ m: 'trim', s: 0.62 + 0.18 * top }), skin: (p) => { const q = ss(-0.6, -4.2, p[2] - w[2]); return [[`fore${s}`, 1 - q], [`cuff${s}`, q]]; } });
  }
}

/** The hands' frames: y along the hand, z out of its palm, x to the thumb. The right one is spread under the orb, the left lies open. */
export const HANDS = { L: (() => { const y = unit([0.75, -0.7, 0.15]); const z = across([-0.1, -0.2, 1], y); return [cross(y, z), y, z]; })(), R: (() => { const y = unit([-0.1, -0.85, 0.05]); const z = across([0, 0, 1], y); return [mul(cross(y, z), -1), y, z]; })() };
function hands(S) {
  const make = (curl) => {
    const f = field([-3.4, -2.6, -1.6], [3.8, 5.8, 3.4], 0.14); f.add(ell([1.5, 1.6, 0.8], [0, 0.9, 0])); f.add(cone([0, -2.2, -0.1], [0, 0, 0], 0.85, 1.0), 0.6); const tips = [];
    for (const [x, y, dx, L] of [[-1.05, 1.9, -0.42, 2.3], [-0.35, 2.2, -0.12, 2.9], [0.4, 2.2, 0.16, 2.8], [1.05, 1.8, 0.42, 2.3], [1.2, 0.4, 1.05, 2.0]]) {
      const a = [x, y, 0]; const th = x > 1.1; const d1 = unit([dx, th ? 0.7 : 1, 0.25 * curl]); const b = add(a, mul(d1, L * 0.52)); const d2 = unit([dx * 0.8, th ? 0.5 : 0.8, 1.15 * curl + 0.1]); const c = add(b, mul(d2, L * 0.55)); f.add(cone(a, b, 0.5, 0.44), 0.25); f.add(cone(b, c, 0.44, 0.13), 0.1); tips.push(c);
    }
    return f;
  };
  for (const s of SIDES) S.surface(`hand ${s}`, make(s === 'L' ? 0.45 : 0.95), { tris: 680, place: placeAt(add(J.wrist[s], [0, 0, 0]), HANDS[s], 1.08), crease: 0.5, ao: 0.4, whole: true, skin: on(`hand${s}`), paint: (p, n, { cav }) => ({ m: 'hand', s: 0.66 - 0.8 * cav + 0.12 * n[2] + 0.1 * ss(3, 5, p[1]) }) });
}

/** The storm it holds: a ball of blue with bright arms winding out of its eye, before and behind, and flames licking off it. */
function orb(S) {
  const c = J.orb; const R = 3.75; const f = field(sub(c, [4.6, 4.6, 4.6]), add(c, [4.6, 4.6, 4.6]), 0.24); f.add(ell([R, R, R], c)); const ax = unit([0.12, -1, 0.3]); const X = across([1, 0, 0], ax); const Z = cross(X, ax);
  const arm = (p) => { const q = unit(sub(p, c)); const al = Math.acos(clamp(Math.abs(dot(q, ax)), 0, 1)); return Math.sin(3 * (Math.atan2(dot(q, Z), dot(q, X)) + 1.7 * al)); };
  S.surface('orb', f, { tris: 1300, ao: 0, occludes: false, whole: true, colour: 1.2, error: 0.01, skin: on('orb'), paint: (p) => { const q = unit(sub(p, c)); const al = Math.acos(clamp(Math.abs(dot(q, ax)), 0, 1)); return { m: 'orb', s: 0.36 + 0.18 * arm(p) + 0.42 * ss(0.8, 0.1, al), glow: 0.14 + 0.2 * ss(0.7, 0.1, al) }; } });
  for (const sd of [1, -1]) for (let i = 0; i < 7; i++) {
    const at = (t) => { const al = mix(0.12, 1.5, t); const b = (i / 7) * Math.PI * 2 - 1.7 * al + 0.3 + 0.12 * Math.sin(i * 5); return add(c, mul(add(mul(ax, sd * Math.cos(al)), add(mul(X, Math.sin(al) * Math.cos(b)), mul(Z, Math.sin(al) * Math.sin(b)))), R)); };
    decal(S, `orb arm ${sd}${i}`, f, { pts: Array.from({ length: 9 }, (_, k) => at(k / 8)), w: (t) => 0.05 + [0.42, 0.26, 0.36, 0.2, 0.44, 0.24, 0.34][i] * Math.sin(Math.PI * clamp(0.06 + 0.9 * t)) ** 1.1, seg: 10, across: 2, m: 'orb', lift: 0.08, ao: 0, glow: 0.3, skin: on('orb'), shade: (t, x) => 1.0 - 0.2 * Math.abs(x) - 0.22 * t });
  }
  // flames: they turn round it on a joint of their own
  const lick = (name, a0, a1, r0, r1, w, off) => S.sweep(name, { pts: Array.from({ length: 7 }, (_, k) => { const t = k / 6; const a = mix(a0, a1, t) * DEG; const r = mix(r0, r1, t ** 1.4); return add(c, add(mul(X, Math.cos(a) * r), add(mul(Z, Math.sin(a) * r), mul(ax, off)))); }), seg: 11, sides: 6, round: 0.5, caps: false, up: ax, ao: 0, occludes: false, width: (t) => w * Math.sin(Math.PI * clamp(0.06 + 0.93 * t)) ** 0.8 * (1 - 0.35 * t) + 0.01, thick: (t) => 0.5 * w * Math.sin(Math.PI * clamp(0.06 + 0.93 * t)) + 0.01, paint: ({ t, side: x }) => ({ m: 'glow', s: 0.75 - 0.6 * t + 0.2 * x, glow: 0.22 }), skin: on('licks') });
  lick('lick a', 40, 118, 4.1, 5.6, 0.62, 0.2); lick('lick b', 112, 190, 4.0, 5.2, 0.7, -0.3); lick('lick c', 205, 268, 4.2, 5.4, 0.5, 0.4); lick('lick d', 300, 356, 4.1, 4.9, 0.42, 0.3); lick('spit', 96, 112, 6.4, 7.6, 0.6, 0.1);
}

/** Lilac crystals, six-sided, grown out of the left shoulder. */
function crystals(S) {
  for (const [i, [a, b, w]] of [[[7.4, 0.6, 24.0], [11.8, -0.4, 28.8], 0.95], [[7.0, 1.6, 23.6], [9.6, 2.6, 28.0], 0.75], [[8.2, -0.6, 22.6], [12.2, -1.6, 24.8], 0.62]].entries()) S.sweep(`crystal ${i}`, { pts: [a, b], seg: 5, sides: 6, up: [0, -1, 0.3], caps: false, whole: true, ao: 0.4, width: (t) => w * (t < 0.7 ? mix(0.8, 1, t / 0.7) : 1 - ((t - 0.7) / 0.3) * 0.97), paint: ({ a: q, t }) => ({ m: 'hand', s: 0.62 + 0.3 * Math.sign(Math.sin(q * 3 + 0.5)) * 0.6 + 0.16 * t, glow: 0.05 }), skin: on('armL') });
}

/** The ghost's tail: long streaks running round it down to the tip. */
function tail(S) {
  S.sweep('tail', {
    pts: TAIL, seg: 66, sides: 15, up: () => [0, -1, 0], whole: true, ao: 0.4, width: (t) => spline1(TAIL_R, t), thick: (t) => spline1(TAIL_R, t) * 0.86, bump: (t, a) => 0.06 * Math.cos(5 * a - 11 * t) * ss(1, 0.7, t),
    paint: ({ t, a, n }) => {
      return { m: 'tail', s: 0.46 + 0.24 * Math.cos(5 * a - 11 * t) + 0.12 * n[2] + 0.18 * ss(0.7, 1, t) - 0.24 * ss(0.12, 0, t) };
    }, skin: (p, { t }) => tailW(t),
  });
  // light running down it: strips laid on its skin, each keeping to its own side
  const lit = (name, t0, t1, a, w) => { const at = (t) => { const c = spline(TAIL, t); const tan = unit(sub(spline(TAIL, Math.min(1, t + 0.004)), spline(TAIL, Math.max(0, t - 0.004)))); const U = across([0, -1, 0], tan); const B = cross(tan, U); const g = a + 0.4 * Math.sin(t * 13); const r = spline1(TAIL_R, t) * 1.07; return { p: add(c, add(mul(B, Math.cos(g) * r), mul(U, Math.sin(g) * r * 0.86))), n: add(mul(B, Math.cos(g)), mul(U, Math.sin(g))) }; }; S.sweep(name, { pts: Array.from({ length: 22 }, (_, i) => at(mix(t0, t1, i / 21)).p), seg: 24, sides: 4, round: 0.5, caps: false, up: (t) => at(mix(t0, t1, t)).n, ao: 0, occludes: false, width: (t) => w * Math.sin(Math.PI * clamp(t, 0.01, 0.99)) ** 0.7 + 0.01, thick: 0.14, paint: ({ side: x }) => ({ m: 'glow', s: 0.42 - 0.3 * Math.abs(x), glow: 0.06 }), skin: (p, { t }) => tailW(mix(t0, t1, t)) }); };
  lit('light a', 0.16, 0.86, 1.35, 0.5); lit('light b', 0.08, 0.4, 2.35, 0.36); lit('light c', 0.1, 0.34, 0.55, 0.3); lit('light d', 0.18, 0.82, -1.6, 0.46); lit('light e', 0.5, 0.8, 0.5, 0.26);
  const fleck = (name, pts, w) => S.sweep(name, { pts, seg: 9, sides: 6, round: 0.5, caps: false, up: [0, -1, 0], ao: 0, occludes: false, width: (t) => w * Math.sin(Math.PI * clamp(0.05 + 0.92 * t)) ** 0.8 + 0.01, thick: (t) => 0.5 * w * Math.sin(Math.PI * clamp(0.05 + 0.92 * t)) + 0.01, paint: ({ side: x }) => ({ m: 'glow', s: 0.3 + 0.2 * x, glow: 0.08 }), skin: on('wisps') });
  fleck('fleck a', [[-8.0, 0, 5.6], [-8.8, 0, 7.0], [-8.4, 0, 8.4], [-7.4, 0, 9.6]], 0.6); fleck('fleck b', [[-9.0, 0, 3.6], [-8.6, 0, 2.2], [-7.4, 0, 0.9], [-6.4, 0, 0.5]], 0.5);
}

export default { build, J };

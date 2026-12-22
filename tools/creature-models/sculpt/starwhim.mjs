// Starwhim (Mystic / Light, what Dreambud dreams of being): a deer made of evening sky. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a slender deer in dusk blue, deep on the flanks and pale along the back, the belly and down the long legs to neat hooves; on its sides
// gold four-pointed stars strung together with thin cyan lines, and a scatter of tiny ones; a fine head, calm, its navy eyes half closed, a gold crescent on the
// brow; instead of antlers two great crescent moons of gold, a small tine at the foot of each; a mane like the northern lights, lilac, periwinkle, cyan,
// pink and gold in ribbons, streaming away in the wind with curled ends; a leaf of a tail; stars and sparkles in the air and in its wake.
// The stance is the game's: facing -Y on four planted feet, the head straight, the mane blown back and to its left.
import { DEG, across, add, both, clamp, cone, cross, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, unit } from '../src/sculpt.mjs';
import { SIDES, kit, sideOf, skinBy, snap } from './lib/kit.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';

const RAMPS = {
  hide: [[0, '#1c2658'], [0.18, '#2e4486'], [0.38, '#4a6cb0'], [0.58, '#6a96d2'], [0.78, '#92bfea'], [0.92, '#bce2f8'], [1, '#e8fbff']],
  hoof: [[0, '#3c6098'], [0.5, '#8cbce4'], [1, '#d4f2ff']],
  gold: [[0, '#7c3408'], [0.22, '#c06014'], [0.45, '#f49420'], [0.65, '#ffb83c'], [0.85, '#ffd878'], [1, '#fff4c4']],
  lilac: [[0, '#4c347c'], [0.3, '#8460b4'], [0.55, '#b48cdc'], [0.8, '#d8b8f4'], [1, '#f6e6ff']],
  peri: [[0, '#30408c'], [0.3, '#5c74c4'], [0.55, '#8ca4e8'], [0.8, '#b8ccfa'], [1, '#e8f0ff']],
  cyan: [[0, '#24688c'], [0.3, '#4ca8c8'], [0.55, '#78d4e4'], [0.8, '#a8f0f4'], [1, '#e4ffff']],
  rose: [[0, '#7c3478'], [0.3, '#bc64ac'], [0.55, '#e894d0'], [0.8, '#fcbce4'], [1, '#ffe8f8']],
  amber: [[0, '#8c5030'], [0.3, '#cc8c50'], [0.55, '#f4bc74'], [0.8, '#ffdca0'], [1, '#fff4d4']],
  ink: [[0, '#0a0e28'], [0.6, '#1c2858'], [1, '#48609c']],
  white: [[0, '#a8c4ec'], [1, '#ffffff']],
  mouth: [[0, '#241c48'], [0.6, '#7c4c80'], [1, '#d08cb0']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const on = (j) => () => [[j, 1]];
/** A drawn line: a lash, a lip. */
const line = (S, name, joint, pts, w, m = 'ink', s = 0.2) => S.sweep(name, { pts, seg: 14, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s }), skin: on(joint) });
/** Deer's legs: shoulder, elbow, wrist in front, hip, stifle, hock behind; the long foot below hangs off the last. Each a little off square. */
const FEET = { FL: [1, -0.8], FR: [-1, 0.8], BL: [1, 0.8], BR: [-1, -0.7] };
export const LEG = Object.fromEntries(Object.entries(FEET).map(([n, [o, d]]) => { const q = n[0] === 'F' ? [[2.5, -6.2, 17.0], [2.9, -4.3, 12.8], [2.9, -5.6, 7.0]] : [[2.6, 7.4, 16.8], [3.3, 5.2, 11.6], [2.9, 9.4, 7.2]]; const [hip, knee, ankle] = q.map(([x, y, z], i) => [o * x, y + d * [0, 0.5, 1][i], z]); return [n, { hip, knee, ankle }]; }));
/** Where each hoof stands. */
const hoofAt = (n) => add(LEG[n].ankle, [0, n[0] === 'F' ? -0.1 : -0.9, -LEG[n].ankle[2]]);
export const HEAD = { at: [0, -11.0, 27.4], pitch: 4, k: 1.16 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]]; const headPlace = placeAt(HEAD.at, HB, HEAD.k);
const SKULL = [[ell([2.35, 2.7, 2.25], [0, 0, 0.7]), 0], [cone([0, -1.4, 0.2], [0, -4.5, -0.95], 1.75, 1.02), 1.1], [ell([1.05, 0.8, 0.8], [0, -5.0, -1.0]), 0.5]]; const skull = skinOf(SKULL);
const EYE = Object.fromEntries(SIDES.map((s) => [s, eyeOn(skull.front(sideOf(s) * 1.72, 0.7, -0.06, -8), sideOf(s), -9, 0.3)]));
export const EYES = Object.fromEntries(SIDES.map((s) => [s, { at: headPlace.p(EYE[s].at), axes: EYE[s].axes.map(headPlace.n) }]));
export const J = {
  body: [0, 2.0, 16.6], chest: [0, -3.0, 17.4], neck: [0, -6.4, 20.0], head: [0, -9.6, 26.2], jaw: headPlace.p([0, -1.0, -0.9]), eye: { L: EYES.L.at, R: EYES.R.at }, ear: { L: headPlace.p([2.0, 0.5, 1.8]), R: headPlace.p([-2.0, 0.5, 1.8]) },
  tail: [0, 11.4, 18.6], mane1: [0.8, -5.0, 27.0], mane2: [3.4, 1.0, 26.0], mane3: [6.2, 6.6, 23.8], curlL: [3.2, -8.6, 26.0], curlR: [-3.2, -8.6, 26.0], skyA: [0, 0, 24], skyB: [0, 0, 24], trail: [0, 10, 0],
};
const BONES = [
  ['body', ell([3.2, 5.6, 3.6], [0, 6.0, 16.8])], ['chest', ell([3.3, 4.8, 4.2], [0, -4.4, 17.0])], ['neck', cone([0, -7.2, 21.4], [0, -9.2, 25.2], 2.5, 2.0)], ['head', ell([1.8, 1.8, 1.4], [0, -10.2, 27.6])],
  ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, n[0] === 'F' ? 1.7 : 2.3, 1.3)], [`shin${n}`, cone(l.knee, l.ankle, 1.25, 0.85)], [`foot${n}`, cone(l.ankle, add(hoofAt(n), [0, 0, 0.8]), 0.85, 0.8)]]),
];
const trunkW = skinBy(BONES, 1.5);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS); const R = rng(2121); const jit = (a) => (R() * 2 - 1) * a;
  const f = trunk(S); hooves(S); head(S); antlers(S); mane(S, jit); tail(S); constellations(S, K, f, jit); sky(S, K);
  return S.finish({ aoGain: 0.5, lift: 0.16, cull: 0.003 });
}

function trunk(S) {
  const f = field([-6.6, -13.4, 0.9], [6.6, 14.2, 29.4], 0.23);
  f.add(ell([3.5, 4.5, 4.5], [0, -4.8, 17.2])); f.add(ell([3.15, 6.6, 3.5], [0, 1.4, 17.2]), 2.2); f.add(ell([3.6, 4.4, 4.2], [0, 7.4, 17.6]), 2.2); f.add(cone([0, -6.2, 19.0], [0, -9.8, 26.8], 3.1, 1.95), 1.8); f.add(ell([1.9, 1.8, 2.6], [0, -8.4, 17.6]), 1.4);
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.hip[0]); const F = n[0] === 'F'; const h = hoofAt(n);
    f.add(ell(F ? [1.5, 2.2, 3.5] : [1.8, 3.0, 4.0], add(l.hip, [o * 0.3, F ? 0.4 : -0.5, -0.8]), [[1, 0, 0], unit([0, 1, F ? -0.3 : 0.3]), unit([0, F ? 0.3 : -0.3, 1])]), 0.9); f.add(cone(l.hip, l.knee, F ? 1.8 : 2.5, 1.4), 0.8); f.add(cone(l.knee, l.ankle, 1.4, 0.92), 0.5); f.add(ell([0.95, 1.0, 1.0], l.ankle), 0.3);
    f.add(cone(l.ankle, add(h, [0, 0.05, 1.9]), 0.86, 0.72), 0.3); f.add(ell([0.9, 0.95, 0.85], add(h, [0, 0, 2.0])), 0.4);
  }
  S.surface('trunk', f, {
    tris: 5200, crease: 0.9, ao: 0.4, whole: true, error: 0.015, skin: trunkW,
    paint: (p, n, { cav }) => { const dusk = ss(1.25, 0.55, Math.hypot((p[1] - 0.6) / 11.5, (p[2] - 17.2) / 4.6)); const nk = ss(1.2, 0.5, Math.hypot(p[0] / 2.6, (p[2] - 21.6) / 4.6)) * ss(-5, -8, p[1]) * ss(0.2, -0.5, n[1]); const low = ss(13, 3, p[2]); return { m: 'hide', s: 0.62 - 0.26 * Math.max(dusk * ss(0.25, 0.75, Math.abs(n[0])), 0.8 * nk) - 0.4 * cav + 0.16 * ss(0.35, 0.95, n[2]) + 0.14 * low + 0.08 * ss(0.2, -0.8, n[2]) }; },
  });
  return f;
}

function hooves(S) {
  const f = field([-1.7, -2.4, -0.4], [1.7, 1.8, 2.4], 0.12); f.add(cone([0.42, -0.15, 1.7], [0.46, -0.6, 0.5], 0.62, 0.82)); f.add(cone([-0.42, -0.15, 1.7], [-0.46, -0.6, 0.5], 0.62, 0.82), 0.12); f.sub(rbox([4, 4, 3], [0, 0, -3], 0.05), 0.12);
  for (const n of Object.keys(LEG)) S.surface(`hoof ${n}`, f, { tris: 240, place: placeAt(hoofAt(n), [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 1.12), crease: 0.4, ao: 0.4, skin: on(`foot${n}`), paint: (p, m, { cav }) => ({ m: 'hoof', s: 0.62 - 0.6 * cav + 0.2 * m[2] + 0.12 * p[2] }) });
}

function head(S) {
  const at = { place: headPlace, whole: true }; const M = both; const H = on('head'); const f = field([-3.8, -6.6, -3.4], [3.8, 3.6, 3.8], 0.12); for (const [q, k] of SKULL) f.add(q, k);
  f.add(cone([0, -0.8, -0.6], [0, 1.2, -1.6], 1.7, 1.7), 1.0); for (const s of SIDES) f.add(ell([1.15, 0.36, 0.92], EYE[s].at, EYE[s].axes), 0.35); f.sub(M(ell([0.2, 0.3, 0.16], [0.52, -5.6, -0.8])), 0.12);
  // the mouth: both lips cut from the one muzzle along the one line, so they meet when it is shut
  const lip = (x, y) => -1.22 + 0.12 * (y + 5) + 0.05 * x * x; const back = -2.0; const whole = field(f.lo, f.hi, f.h); whole.v.set(f.v); const jw = field(f.lo, f.hi, f.h); jw.v.set(f.v);
  f.sub({ lo: [-3, -6.6, -3.4], hi: [3, back, -0.4], d: (x, y, z) => Math.max(z - lip(x, y), y - back) }, 0.05); jw.and({ d: (x, y, z) => Math.max(z - lip(x, y) + 0.02, y - back + 0.03) }, 0.05);
  const coat = (p, n, cav) => ({ m: 'hide', s: 0.66 - 0.5 * cav + 0.12 * n[2] + 0.12 * ss(-1.6, -4.4, p[1]) - 0.12 * ss(0.4, 0.9, Math.abs(n[0])) * ss(-0.5, 1.5, p[1]) });
  S.surface('head', f, { ...at, tris: 2000, crease: 0.7, ao: 0.35, error: 0.015, skin: H, paint: (p, n, { cav }) => { if (p[1] < back + 0.1 && p[2] < lip(p[0], p[1]) + 0.12 && whole.at(...p) < -0.06) return { m: 'mouth', s: p[1] > back - 0.2 ? 0.1 : 0.5 }; const nose = ss(0.9, 0.6, Math.hypot(p[0] / 1.0, (p[1] + 5.7) / 0.62, (p[2] + 0.55) / 0.62)); return nose > 0.5 ? { m: 'ink', s: 0.75 + 0.2 * n[2] } : coat(p, n, Math.min(cav, 0.3)); } });
  S.surface('jaw', jw, { ...at, tris: 420, crease: 0.5, ao: 0.3, skin: on('jaw'), paint: (p, n) => (whole.at(...p) < -0.06 ? { m: 'mouth', s: 0.62 } : coat(p, n, 0)) });
  const rim = Array.from({ length: 11 }, (_, k) => { const a = mix(-1, 1, k / 10); const x = 1.9 * a; const y = mix(-6.2, back + 0.1, Math.abs(a) ** 1.7); return headPlace.p(snap(whole, [x, y, lip(x, y)], 0.0)); }); S.sweep('lip', { pts: rim, seg: 26, sides: 5, up: headPlace.n([0, 0, 1]), caps: false, ao: 0, occludes: false, width: (t) => 0.09 * (0.4 + 0.6 * Math.sin(Math.PI * t)), thick: 0.05, paint: () => ({ m: 'ink', s: 0.75 }), skin: H });
  for (const s of SIDES) {
    const E = EYE[s]; const o = sideOf(s); const w = placeAt(E.at, E.axes); const place = placeAt(headPlace.p(E.at), E.axes.map(headPlace.n), HEAD.k);
    const e = field([-1.7, -0.7, -1.2], [1.7, 0.7, 1.2], 0.07); e.add(ell([1.18, 0.42, 0.88], [0, 0, 0])); e.add(cone([o * 0.7, 0, 0.2], [o * 1.5, 0.2, 0.32], 0.3, 0.05), 0.25); e.and({ d: (x, y, z) => z - 0.5 - 0.02 * o * x }, 0.1);
    S.surface(`eye ${s}`, e, { tris: 480, place, ao: 0, occludes: false, colour: 2.6, error: 0.01, skin: on(`eye${s}`), paint: ([x, , z]) => { if (z > 0.26 + 0.02 * o * x || Math.hypot(x / 1.18, z / 0.88) > 0.86) return { m: 'ink', s: 0.15 }; if (Math.hypot(x + 0.22, z + 0.12) < 0.19) return { m: 'white', s: 1, glow: 0.3 }; if (Math.hypot(x / 0.86, (z + 0.08) / 0.8) < 1) return { m: 'ink', s: mix(0.3, 0.9, ss(0, -0.7, z)) }; return { m: 'white', s: 0.5 }; } });
    if (process.env.LOOK) continue;
    const q = (l) => l.map(([x, z]) => headPlace.p(snap(f, w.p([x * o, -0.4, z]), 0.08))); line(S, `shut ${s}`, `shut${s}`, q([[-1.0, -0.15], [-0.4, -0.45], [0.3, -0.45], [1.0, -0.1], [1.5, 0.3]]), 0.19); line(S, `happy ${s}`, `happy${s}`, q([[-0.95, -0.4], [-0.4, 0.15], [0.2, 0.32], [0.8, 0.1], [1.2, -0.35]]), 0.2);
  }
  // the crescent on its brow
  const c = skull.front(0, 2.15, 0.02, -8); const y = mul(c.n, -1); const z = across([0, 0, 1], y); const g = field([-1.2, -0.6, -1.2], [1.2, 0.6, 1.2], 0.08); g.add({ lo: g.lo, hi: g.hi, d: (x, b, h) => Math.max(Math.hypot(x, h) - 0.86, 0.66 - Math.hypot(x - 0.4, h - 0.28), Math.abs(b) - 0.16) }); S.surface('brow moon', g, { tris: 150, place: placeAt(headPlace.p(c.p), [cross(y, z), y, z].map(headPlace.n), HEAD.k), ao: 0, occludes: false, skin: H, paint: () => ({ m: 'gold', s: 0.8, glow: 0.15 }) });
  // ears held out to the sides, pale inside
  for (const s of SIDES) { const o = sideOf(s); const X = (p) => headPlace.p([o * p[0], p[1], p[2]]); const W = on(`ear${s}`); S.sweep(`ear ${s}`, { pts: [[1.7, 0.4, 1.7], [3.1, 0.3, 2.5], [4.6, 0.3, 2.7], [5.8, 0.4, 2.4]].map(X), seg: 11, sides: 10, up: [0, -1, 0.5], round: 0.6, caps: false, whole: true, ao: 0.35, width: (t) => 1.12 * Math.sin(Math.PI * clamp(0.18 + 0.82 * t)) ** 0.8 + 0.02, thick: (t) => 0.46 * (1 - 0.7 * t), paint: ({ top, side: x, t }) => (top > 0.25 && Math.abs(x) < 0.6 && t > 0.2 && t < 0.86 ? { m: 'peri', s: 0.8 } : { m: 'hide', s: 0.6 - 0.1 * Math.abs(x) + 0.16 * t }), skin: W }); }
}

/** Two crescent moons of gold for antlers, a tine at the foot of each. */
function antlers(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; const H = on('head'); const paint = ({ side: x, top, t }) => ({ m: 'gold', s: 0.86 - 0.42 * ss(0.35, 1, Math.abs(x)) + 0.06 * top - 0.18 * ss(0.12, 0, t) - 0.16 * ss(0.86, 1, t), glow: 0.08 * ss(0.8, 0.2, Math.abs(x)) });
    S.sweep(`crescent ${s}`, { pts: [[1.1, -10.0, 29.2], [3.4, -9.7, 30.6], [6.2, -9.5, 32.6], [7.8, -9.5, 35.6], [7.2, -9.5, 38.6], [5.0, -9.6, 40.6], [2.9, -9.7, 41.0]].map(X), seg: 26, sides: 12, up: [0, -1, 0], round: 0.75, whole: true, ao: 0.25, width: (t) => spline1([0.75, 0.95, 1.4, 1.62, 1.3, 0.7, 0.05], t), thick: (t) => spline1([0.7, 0.75, 0.85, 0.9, 0.75, 0.45, 0.05], t), paint, skin: H });
    S.sweep(`tine ${s}`, { pts: [[2.6, -9.9, 30.2], [3.1, -10.3, 31.8], [2.9, -10.6, 33.2], [2.2, -10.8, 34.4]].map(X), seg: 9, sides: 8, up: [0, -1, 0], round: 0.8, caps: false, whole: true, ao: 0.25, width: (t) => spline1([0.6, 0.62, 0.5, 0.05], t), thick: (t) => spline1([0.5, 0.5, 0.4, 0.05], t), paint, skin: H });
  }
}

/** A ribbon of the mane: two colours side by side, a light down its middle. */
function ribbon(S, name, pts, w, up, skin, [a, b], { seg = 20, tone = 0, split = 0.1 } = {}) {
  const wide = (t) => (0.42 + 0.58 * ss(0, 0.28, t)) * (1 - ss(0.45, 1.02, t) ** 1.3) + 0.015;
  S.sweep(name, { pts, seg, sides: 8, up, round: 0.6, caps: false, whole: true, ao: 0.35, width: (t) => w * wide(t), thick: (t) => 0.46 * w * wide(t) ** 0.85, paint: ({ side: x, top, t }) => { const k = x > split + 0.35 * Math.sin(t * 9 + w * 5); const e = ss(0.6, 1, Math.abs(x)); return { m: k ? b : a, s: 0.64 + (top > 0 ? 0.18 * top : 0.02) - 0.26 * e - 0.14 * ss(0.12, 0, t) + 0.08 * Math.sin(t * 13 + w * 9) + tone }; }, skin });
}
function mane(S, jit) {
  // the hair under it along the crest of the neck, and the crown puffed up between the moons
  const f = field([-4.4, -12, 18], [4.4, -1.0, 32], 0.24); f.add(ell([2.5, 2.3, 1.9], [0, -9.0, 29.6])); f.add(cone([0, -7.6, 28.2], [0, -4.0, 21.6], 2.1, 1.5), 1.2); const comb = (x, y, z) => Math.sin(x * 3.2 + 0.7 * Math.sin(y * 0.9 + z * 0.4)); f.warp(f.lo, f.hi, (x, y, z) => 0.14 * comb(x, y, z)); const base = (p) => { const h = ss(24.5, 27.6, p[2]); return [['neck', 1 - h], ['head', h]]; };
  S.surface('crest', f, { tris: 1000, error: 0.05, ao: 0.35, skin: base, paint: (p, n, { cav }) => { const b = Math.sin(p[0] * 1.5 + p[1] * 0.7 + 1); return { m: b > 0.5 ? 'cyan' : b > -0.2 ? 'lilac' : b > -0.75 ? 'rose' : 'peri', s: 0.66 + 0.12 * comb(...p) - 0.4 * cav + 0.12 * n[2] }; } });
  // ribbons on the wind: [x, y, z of the root, length, drift to its left, rise, wave, phase, width, colours, curl of the tip, outwards or in].
  // They fall as they go: the game looks down on it, and what streams back level stands up between the antlers like horns
  const L = [
    [0.0, -8.6, 30.4, 16.5, 6.0, -6.6, 1.4, 0.2, 1.7, ['lilac', 'cyan'], 2.0], [1.2, -8.2, 30.0, 14.0, 9.6, -6.0, 1.5, 0.6, 1.65, ['peri', 'rose'], 1.8], [-1.2, -8.0, 30.0, 15.0, 1.8, -6.8, 1.2, 0.0, 1.6, ['cyan', 'peri'], -1.6], [0.6, -7.4, 28.8, 17.5, 8.2, -5.8, 1.5, 0.4, 1.75, ['rose', 'lilac'], 2.0], [-0.8, -6.8, 28.0, 16.0, 3.4, -5.0, 1.2, 0.8, 1.6, ['lilac', 'peri'], -1.6], [1.6, -7.0, 27.4, 12.0, 11.0, -4.4, 1.4, 0.2, 1.5, ['amber', 'rose'], 1.8],
    [-1.8, -6.8, 27.4, 12.5, -2.4, -4.6, 1.1, 0.5, 1.4, ['cyan', 'lilac'], -1.6], [0.6, -6.0, 26.2, 15.0, 6.6, -4.6, 1.3, 0.9, 1.6, ['peri', 'cyan'], 1.8], [-0.6, -5.4, 25.0, 13.5, 1.6, -3.6, 1.0, 0.3, 1.5, ['amber', 'lilac'], 1.4], [1.4, -5.4, 24.6, 9.5, 8.4, -4.6, 1.2, 0.7, 1.35, ['rose', 'amber'], 1.5], [-1.6, -5.2, 24.4, 9.5, -2.6, -4.2, 0.9, 0.1, 1.25, ['lilac', 'rose'], -1.3], [0, -4.4, 23.0, 10.5, 2.0, -2.4, 0.8, 0.5, 1.4, ['peri', 'lilac'], 1.3], [1.0, -8.8, 30.4, 10.5, 9.0, -4.4, 1.5, 0.75, 1.3, ['amber', 'cyan'], 2.0],
    [2.0, -8.0, 29.0, 12.5, 11.4, -6.6, 1.5, 0.35, 1.5, ['lilac', 'rose'], 1.8], [-2.0, -7.8, 28.8, 14.0, -0.8, -6.0, 1.2, 0.65, 1.5, ['peri', 'lilac'], -1.6], [-0.4, -6.4, 27.0, 16.5, 5.0, -4.6, 1.3, 0.15, 1.6, ['cyan', 'rose'], 1.8],
  ];
  const W = (root, L0) => (p, { t }) => { const r = root[2] > 26.6 ? 'head' : 'neck'; const y = L0 * t; const a = ss(0.4, 5.5, y); const b = ss(5, 11.5, y); const c = ss(10.5, 17, y); return [[r, 1 - a], ['mane1', a * (1 - b)], ['mane2', a * b * (1 - c)], ['mane3', a * b * c]]; };
  L.forEach(([x, y, z, len, drift, rise, amp, ph, w, col, curl], i) => {
    const at = (t) => [x + drift * t + 0.5 * Math.sin(t * 5 + ph * 6), y + len * t, z + rise * t + amp * (Math.sin(t * 7.2 + ph * 6.28) - Math.sin(ph * 6.28)) * ss(0, 0.3, t)]; const P = Array.from({ length: 7 }, (_, k) => at(k / 6)); const e = P[6]; P.push(add(e, [curl * 0.75, 0.9, -0.1]), add(e, [curl * 1.15, 0.1, 0.5]));
    ribbon(S, `ribbon ${i}`, P, w * (1 + jit(0.06)), unit([0.75 * Math.sign(x || 0.6), 0.1, 1]), W([x, y, z], len), col, { seg: 22, tone: jit(0.05) });
  });
  // the curls that fall beside its face, longer on its left
  for (const [i, [o, pts, w, col]] of [
    [1, [[1.8, -9.2, 29.4], [3.6, -8.8, 27.4], [3.6, -9.2, 25.0], [4.8, -9.0, 22.8], [4.0, -9.2, 20.8], [5.0, -9.2, 19.4], [5.8, -9.2, 20.4]], 1.35, ['lilac', 'amber']], [1, [[1.8, -8.0, 28.6], [4.4, -7.0, 26.8], [4.6, -7.0, 24.2], [6.0, -6.8, 22.4], [6.6, -6.8, 23.6]], 1.15, ['cyan', 'peri']],
    [-1, [[1.8, -9.0, 29.4], [3.6, -8.6, 27.2], [3.4, -9.0, 25.0], [4.6, -8.8, 23.0], [5.4, -8.8, 23.8]], 1.2, ['rose', 'lilac']], [-1, [[1.8, -7.8, 28.4], [4.0, -6.6, 26.4], [3.8, -6.4, 23.8], [4.8, -6.2, 21.8]], 1.05, ['peri', 'cyan']],
  ].entries()) { const j = o > 0 ? 'curlL' : 'curlR'; ribbon(S, `curl ${i}`, pts.map(([x, y, z]) => [o * x, y, z]), w, unit([o * 0.7, -1, 0.1]), (p, { t }) => { const k = ss(0.05, 0.6, t); return [['head', 1 - k], [j, k]]; }, col, { seg: 16 }); }
}

function tail(S) { [[[0, 10.8, 19.2], [0, 13.0, 19.6], [0.3, 14.6, 18.0], [0.4, 15.0, 15.6], 1.35, 'hide', 0.66], [[0, 11.0, 18.4], [0.1, 12.8, 18.0], [0.3, 13.8, 16.4], [0.4, 13.8, 14.6], 1.0, 'cyan', 0.86]].forEach(([a, b, c, d, w, m, s], i) => S.sweep(`tail ${i}`, { pts: [a, b, c, d], seg: 10, sides: 8, up: [0, 0.6, 1], round: 0.6, caps: false, whole: true, ao: 0.4, width: (t) => w * Math.sin(Math.PI * clamp(0.2 + 0.8 * t)) ** 0.7 + 0.02, thick: (t) => 0.55 * w * (1 - 0.8 * t), paint: ({ side: x, t }) => ({ m, s: s - 0.12 * Math.abs(x) + 0.14 * t }), skin: (p, { t }) => { const k = ss(0, 0.35, t); return [['body', 1 - k], ['tail', k]]; } })); }

/** The constellations: gold stars on both flanks and down the breast, thin light between them, dust around. */
function constellations(S, K, f, jit) {
  const star = (name, q, r, m, glow = 0.1) => { const n = f.grad(...q); K.star(name, { at: add(q, mul(n, 0.12)), out: n, up: across([0, 0, 1], n), r, inner: 0.3, points: 4, h: 0.12, m, s: m === 'gold' ? 0.62 : 0.9, glow, back: false, skin: trunkW }); };
  const thread = (name, a, b, side) => { const P = Array.from({ length: 6 }, (_, k) => snap(f, add(lerp3(a, b, 0.1 + 0.16 * k), side), 0.05)); S.sweep(name, { pts: P, seg: 7, sides: 4, up: (t) => f.grad(...spline(P, t)), caps: false, ao: 0, occludes: false, width: () => 0.12, thick: 0.07, paint: () => ({ m: 'cyan', s: 0.62, glow: 0.04 }), skin: trunkW }); };
  const C = [[9.6, 18.4, 0.85], [7.0, 20.2, 0.75], [3.4, 16.0, 0.95], [0.4, 18.8, 0.7], [-2.6, 15.4, 0.9], [-5.0, 19.2, 0.8], [-7.6, 17.0, 0.7]]; const N = [[-6.8, 21.6, 0.75], [-8.8, 24.0, 0.6]];
  for (const o of [1, -1]) { const at = ([y, z]) => snap(f, [o * 4.4, y, z], 0); const P = C.map(at); P.forEach((q, i) => { star(`star ${o}${i}`, q, C[i][2], i === 1 || i === 3 ? 'white' : 'gold'); if (i) thread(`thread ${o}${i}`, P[i - 1], q, [o * 0.6, 0, 0]); }); const Q = N.map(at); thread(`thread n${o}`, P[5], Q[0], [o * 0.6, 0, 0]); thread(`thread m${o}`, Q[0], Q[1], [o * 0.6, 0, 0]); Q.forEach((q, i) => star(`star n${o}${i}`, q, N[i][2], 'gold')); for (let i = 0; i < 14; i++) star(`dust ${o}${i}`, snap(f, [o * 4.2, -7 + i * 1.32 + jit(0.6), 17.2 + 3.2 * Math.sin(i * 2.4)], 0), 0.26 + 0.06 * Math.sin(i), ['white', 'cyan', 'rose'][i % 3], 0.1); }
  const B = [[0.6, 20.8, 0.75], [-1.2, 18.2, 0.65], [0.7, 15.8, 0.8]].map(([x, z, r]) => [snap(f, [x, -11, z], 0), r]); B.forEach(([q, r], i) => { star(`star b${i}`, q, r, 'gold'); if (i) thread(`thread b${i}`, B[i - 1][0], q, [0, -0.6, 0]); });
}

const puffy = (R, th, k) => (f) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const [x, z] = [Math.sin(a), Math.cos(a)]; f.add(cone([x * R * 0.1, 0, z * R * 0.1], [x * R * 0.8, 0, z * R * 0.8], th, th * 0.42), k); } f.add(ell([R * 0.52, th * 1.05, R * 0.52], [0, 0, 0]), k); return f; };
/** Sparkles in the air, and the stars it kicks up behind it. */
function sky(S, K) {
  [[[-13.0, -2, 33.0], 1.5, 'cyan', 'A'], [[-9.0, 4, 37.0], 1.3, 'rose', 'B'], [[13.0, -4, 30.0], 1.5, 'lilac', 'B'], [[11.4, -6, 22.6], 1.3, 'cyan', 'A'], [[-11.6, -6, 21.0], 1.2, 'gold', 'B'], [[13.2, 0, 14.6], 1.1, 'lilac', 'A'], [[-12.4, 4, 12.6], 1.1, 'rose', 'A'], [[12.0, 8, 35.0], 1.1, 'gold', 'A'], [[-10.0, 12, 26.0], 1.2, 'lilac', 'B'], [[9.6, -10, 10.4], 0.9, 'gold', 'B']].forEach(([at, r, m, k], i) => K.star(`sparkle ${i}`, { at, out: [0, -1, 0.15], up: [0, 0, 1], r, inner: 0.22, points: 4, h: 0.2 * r, m, s: 0.84, lo: 0.2, glow: 0.16, skin: on(`sky${k}`) }));
  [[[-3.0, 13.6, 2.6], 1.5, 'gold'], [[2.6, 14.4, 1.7], 1.2, 'lilac'], [[-1.0, 17.0, 1.8], 1.5, 'peri'], [[4.4, 17.6, 2.8], 1.3, 'gold'], [[-5.0, 17.0, 3.2], 1.0, 'cyan'], [[1.6, 19.6, 2.4], 1.6, 'lilac'], [[-3.4, 20.0, 1.6], 1.1, 'gold']].forEach(([at, r, m], i) => { const f = puffy(r, r * 0.34, r * 0.18)(field([-r * 1.3, -r * 0.6, -r * 1.2], [r * 1.3, r * 0.6, r * 1.3], r * 0.08)); const t = 0.5 * Math.sin(i * 2.1); S.surface(`wake ${i}`, f, { tris: 110, error: 0.05, place: placeAt(at, [[Math.cos(t), 0, Math.sin(t)], [0, 1, 0], [-Math.sin(t), 0, Math.cos(t)]]), ao: 0, occludes: false, skin: on('trail'), paint: (p, n) => ({ m, s: 0.66 + 0.16 * n[2], glow: 0.08 }) }); });
}

export default { build, J };

// Murmink (Ghost / Ice, Rimeidol out of its rags, not yet Velvetomb): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a lean imp of dusk-violet hide, half mink, half aye-aye, crouched on long hind feet; a white mask with two peaks at the brow and a
// pointed chin, black slanted sockets with red eyes, a thin stitched mouth; tall bat ears lined with blue; hair of cold flame that rises off the brow in one
// long S, cyan at the heart and indigo at the tip, runs down the nape to a point between the shoulder blades and throws a lick over the left shoulder; a
// second fire at the root of a long tail with darker rings; from each hooked hand hang glistening threads, white with pink and cyan in them.
// The art lunges; the model crouches square, facing -Y, both hands out before it, the threads hanging free of its knees.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, rbox, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, sideOf, skinBy } from './lib/kit.mjs';
import { claws, foxEar, glassEye } from './lib/kit2.mjs';
import { eyeOn, patch, skinOf } from './lib/skin.mjs';
import { hair } from './shiveruff.mjs';

const RAMPS = {
  hide: [[0, '#120e18'], [0.2, '#2a2334'], [0.42, '#433a4e'], [0.62, '#5c5169'], [0.82, '#776a84'], [1, '#9a8ca4']],
  mask: [[0, '#5c5468'], [0.25, '#a49cac'], [0.5, '#dcd6de'], [0.78, '#f8f5f6'], [1, '#ffffff']],
  flame: [[0, '#2a2a7c'], [0.2, '#3a48ac'], [0.42, '#3a72cc'], [0.62, '#38a2dc'], [0.82, '#44d0ec'], [1, '#a8f4fa']],
  lining: [[0, '#1c2458'], [0.5, '#34509c'], [1, '#5c84d0']],
  claw: [[0, '#1c1824'], [0.5, '#5c5468'], [1, '#aaa0b4']],
  ink: [[0, '#0a0610'], [1, '#3a3044']],
  red: [[0, '#6c0a14'], [0.5, '#dc2028'], [1, '#ff6a50']],
  white: [[0, '#d8d0dc'], [1, '#ffffff']],
  webW: [[0, '#a8a4b8'], [0.5, '#dcdae6'], [1, '#fbfaff']], webP: [[0, '#c4609c'], [0.6, '#f094c4'], [1, '#ffd0e6']], webC: [[0, '#38a8b4'], [0.6, '#6cdcdc'], [1, '#c4fcf6']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
/** A hand's own axes: x across it, y to the fingertips, z its back: palm down, the fingers hooked over. */
const handOf = (o) => { const y = unit([o * 0.42, -0.88, 0.02]); const z = across([o * 0.12, 0.1, 1], y); return [cross(y, z), y, z]; };
export const HAND = Object.fromEntries(SIDES.map((s) => [s, handOf(sideOf(s))])); export const HK = 1.0;
export const J = {
  body: [0, 1.8, 12.0], chest: [0, 0.6, 17.4], neck: [0, -0.6, 22.6], head: [0, -1.6, 24.2], hip: lr([3.0, 1.8, 11.6]), knee: lr([6.6, -2.7, 9.0]), ankle: lr([6.5, -1.5, 3.8]),
  shoulder: lr([4.6, 0.0, 20.4]), elbow: lr([9.6, 1.4, 18.0]), wrist: lr([12.6, -4.9, 17.9]), ear: lr([3.9, 0.4, 29.0]),
  flame: [[0, -2.6, 31.4], [0.6, 0.2, 35.0], [2.2, 2.6, 38.6]], nape: [0, 3.6, 24.0], lick: [[3.0, 3.9, 21.4], [6.2, 5.8, 21.2]], rump: [0, 6.6, 13.0],
};
export const TAIL = [[0, 4.4, 11.6], [0.8, 8.6, 11.8], [2.6, 13.0, 10.2], [6.0, 16.4, 6.8], [10.6, 17.2, 4.4], [14.6, 15.2, 4.4], [16.2, 12.0, 6.8], [15.0, 9.8, 9.2]]; const TN = 5;
J.tail = [0, 1, 2, 3, 4].map((i) => spline(TAIL, (i / TN) * 0.94)); J.fing = Object.fromEntries(SIDES.map((s) => [s, add(J.wrist[s], mul(HAND[s][1], 1.9 * HK))]));
const inHand = (s, x, y, z) => add(J.wrist[s], mul(add(add(mul(HAND[s][0], x), mul(HAND[s][1], y)), mul(HAND[s][2], z)), HK));
J.web = Object.fromEntries(SIDES.map((s) => { const a = inHand(s, 0, 4.4, -1.6); return [s, [a, add(a, [0, 0.2, -5.0])]]; }));

// the head: a narrow skull running into the wedge of the mask
const MASSES = [[ell([4.5, 4.5, 4.2], [0, -1.6, 27.4]), 0], [ell([4.0, 2.6, 3.3], [0, -4.6, 26.8]), 1.4], [cone([0, -4.6, 25.4], [0, -7.0, 23.0], 2.6, 1.35), 1.4], [cone([0, -6.6, 23.2], [0, -7.0, 21.4], 1.35, 0.5), 0.8], [cone([0, -5.6, 27.2], [0, -8.3, 23.8], 0.7, 0.85), 0.9], [cone([0, -8.0, 23.7], [0, -7.4, 21.9], 0.85, 0.55), 0.6]];
const FACE = skinOf(MASSES);
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); return [s, eyeOn(FACE.front(o * 2.2, 26.1, 0.0), o, 24, 0.35)]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at }; J.jaw = [0, -5.0, 23.0];

const on = (j) => () => [[j, 1]];
const bodyW = skinBy([
  ['body', ell([3.6, 3.4, 3.4], [0, 1.8, 12.0])], ['chest', ell([4.2, 3.4, 3.6], [0, 0.4, 18.8])], ['neck', cone([0, -0.6, 22.8], [0, -1.4, 25], 2.6, 2.6)],
  ...SIDES.flatMap((s) => [[`leg${s}`, cone(add(J.hip[s], [sideOf(s) * 1.0, -1.0, -0.4]), J.knee[s], 2.6, 1.9)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 1.7, 1.2)], [`foot${s}`, cone(J.ankle[s], [J.ankle[s][0] + sideOf(s) * 0.6, -5.4, 1.2], 1.2, 1.6)]]),
], 1.6);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); arms(S); head(S); mask(S); hairOfFire(S); tail(S); threads(S);
  return S.finish({ aoGain: 0.55, lift: 0.16, cull: 0.003 });
}

const hide = (base = 0.56) => (p, n, { cav, ridge }) => ({ m: 'hide', s: base - 0.62 * cav + 0.4 * (Math.min(ridge, 0.42) - 0.3) + 0.2 * n[2] - 0.12 * ss(0, -0.9, n[2]) + 0.03 * Math.sin(p[2] * 2.6 + 2 * Math.sin(p[0] * 1.6)) });

function body(S) {
  const f = field([-10.6, -8.6, -0.4], [10.6, 8.6, 27.6], 0.2);
  // a deep narrow chest, a pinched waist, lean haunches
  f.add(ell([4.6, 3.9, 4.6], [0, 0.4, 18.6])); f.add(ell([3.3, 2.9, 4.0], [0, 1.0, 14.4]), 1.8); f.add(ell([3.9, 3.7, 3.4], [0, 2.0, 11.8]), 1.6); f.add(ell([3.4, 1.2, 2.0], [0, -2.5, 19.4]), 1.6); f.add(cone([0, 0, 21.4], [0, -1.5, 25.4], 2.8, 2.5), 1.4); f.add(both(cone([0.8, 0.8, 22.4], [4.6, 0.2, 20.8], 1.7, 1.8)), 1.2);
  for (const s of SIDES) {
    const o = sideOf(s); const [hip, k, a] = [J.hip[s], J.knee[s], J.ankle[s]];
    f.add(cone(hip, k, 3.1, 1.95), 0.9); f.add(ell([2.0, 2.6, 2.6], lerp3(hip, k, 0.42)), 0.9); f.add(cone(k, a, 1.9, 1.5), 1.4);   // a steep shin in one taper: one that slopes back faces past the camera and turns pale in the game's rim light
    const t = o * 12 * DEG; const q = (x, y, z) => [a[0] + x * Math.cos(t) - y * Math.sin(t), a[1] + x * Math.sin(t) + y * Math.cos(t), z]; f.add(cone(a, q(0, -2.4, 1.5), 1.35, 1.25), 0.8); f.add(ell([1.8, 1.7, 1.15], q(0, -2.9, 1.25)), 0.6); f.add(cone(a, q(0, 1.7, 2.3), 1.2, 0.75), 0.6);
    for (const [x, y] of [[-1.7, -5.3], [0, -6.1], [1.7, -5.3]]) { f.add(cone(q(x * 0.5, -2.9, 1.2), q(x, y, 0.95), 0.92, 0.72), 0.22); const e = q(x, y, 0.95); const d = unit(sub(q(x * 1.12, y - 1.6, 0.15), e)); S.sweep(`toe claw ${s}${x}`, { pts: [e, add(e, add(mul(d, 0.9), [0, 0, 0.16])), add(e, mul(d, 1.75))], seg: 3, sides: 5, up: [0, 0, 1], caps: false, ao: 0.1, whole: true, width: (u) => 0.5 * (1 - u ** 1.6) + 0.02, paint: ({ t: u }) => ({ m: 'claw', s: 0.5 + 0.3 * u }), skin: on(`foot${s}`) }); }
  }
  // ragged tufts at the neck and shoulders, along the outline of the thighs
  for (const o of [1, -1]) for (const [x, y, z, dx, dy, dz, L, w] of [[2.4, -0.6, 24.2, 0.9, 0.1, -0.15, 3.4, 1.1], [2.3, -0.4, 22.8, 0.95, 0.1, -0.5, 3.0, 1.0], [4.4, 1.2, 21.6, 0.6, 0.7, 0.35, 2.6, 0.95]]) f.add(hair([[x * o, y, z], [(x + dx * L * 0.5) * o, y + dy * L * 0.5, z + dz * L * 0.45], [(x + dx * L) * o, y + dy * L, z + dz * L]], w, [0, -1, 0.3], 1.6, 0.85), 0.4);
  f.sub(rbox([20, 20, 3], [0, 0, -3], 0.05), 0.15);
  S.surface('body', f, { tris: 5400, crease: 0.9, ao: 0.42, error: 0.025, whole: true, skin: bodyW, paint: (p, n, q) => { const c = hide(0.56)(p, n, q); const calf = 0.7 * ss(10.5, 8.5, p[2]) * ss(2.6, 4.0, p[2]); return { ...c, ao: 1 - 0.7 * calf, s: mix(c.s, 0.5 + 0.1 * n[2], calf) + 0.13 * ss(-0.2, -0.85, n[1]) * ss(3.4, 1.4, Math.abs(p[0])) * ss(8.5, 11, p[2]) }; } });
}

function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [a, b, c] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const f = field([Math.min(a[0], c[0]) - 3, -8, 13.4], [Math.max(a[0], c[0]) + 3, 4.6, 24], 0.17);
    f.add(ell([2.2, 2.1, 2.2], a)); f.add(cone(a, b, 1.8, 1.45), 1.0);  f.add(cone(b, add(c, mul(HAND[s][1], -0.2)), 1.5, 1.5), 0.9); f.add(hair([add(b, [0, 0.6, 0]), add(b, [o * 0.4, 1.8, -0.6]), add(b, [o * 0.6, 3.0, -0.6])], 0.95, [0, 0, 1], 1.4, 0.85), 0.4);
    S.surface(`arm ${s}`, f, { tris: 1100, crease: 0.7, ao: 0.4, whole: true, skin: skinBy([['chest', ell([1.8, 1.8, 1.8], add(a, [-o * 1.8, 0.4, 0]))], [`arm${s}`, cone(a, b, 1.5, 1.2)], [`fore${s}`, cone(b, c, 1.3, 1.0)]], 1.5), paint: hide(0.6) });
    claws(S, s, { at: c, A: HAND[s], k: HK, thumb: -o, m: 'hide', n: 4, L: 3.2, curl: 0.85, r: 0.62, spread: 0.26, tone: 0.56, tris: 1000 });
  }
}

function head(S) {
  const f = field([-6.4, -10.4, 19.8], [6.4, 4.4, 33], 0.15); for (const [q, k] of MASSES) f.add(q, k); S.face = f;
  for (const s of SIDES) f.add(ell([1.5, 0.35, 0.95], EYES[s].at, EYES[s].axes), 0.3);
  // cheeks and nape in ragged points, swept back
  const g = field(f.lo, f.hi, f.h); g.v.set(f.v); for (const o of [1, -1]) for (const [x, y, z, dx, dy, dz, L, w] of [[3.4, -2.6, 25.4, 0.75, 0.6, -0.3, 3.2, 1.0], [3.0, -2.6, 24.0, 0.65, 0.6, -0.65, 3.0, 0.95], [3.8, -1.6, 26.8, 0.8, 0.7, -0.05, 2.6, 0.95]]) g.add(hair([[x * o, y, z], [(x + dx * L * 0.5) * o, y + dy * L * 0.5, z + dz * L * 0.45], [(x + dx * L) * o, y + dy * L, z + dz * L]], w, [o * 0.4, -0.8, 0.3], 1.7, 0.85), 0.35);
  S.surface('head', g, { tris: 2000, crease: 0.7, ao: 0.4, error: 0.025, whole: true, skin: (p) => { const w = Math.max(ss(22.4, 24.4, p[2] - 0.2 * p[1]), ss(-2.6, -4.2, p[1])); return [['neck', 1 - w], ['head', w]]; }, paint: hide(0.46) });
  for (const s of SIDES) foxEar(S, `ear ${s}`, { root: J.ear[s], D: unit([sideOf(s) * 0.62, 0.12, 0.8]), F: [sideOf(s) * 0.55, -1, 0.05], o: sideOf(s), w: 2.75, h: 9.0, lining: 'lining', m: 'hide', joint: `ear${s}`, tris: 720, back: 0.52 });
}

/** The mask: a skin of its own over the face, two peaks at the brow, notched temples, a pointed chin; the sockets burnt into it. */
function mask(S) {
  const f = S.face; const hd = on('head');
  // its outline seen from ahead: half the width at each height, scalloped at the temple; its top edge dips between the peaks
  const half = (z) => { const K = [[20.6, 0.1], [21.4, 0.75], [22.6, 1.6], [24.0, 2.7], [25.2, 3.7], [26.2, 3.9], [26.9, 3.5], [27.6, 3.95], [28.8, 3.8], [30.2, 3.4], [31.6, 2.9]]; if (z <= K[0][0]) return 0; for (let i = 1; i < K.length; i++) if (z <= K[i][0]) return mix(K[i - 1][1], K[i][1], ss(0, 1, (z - K[i - 1][0]) / (K[i][0] - K[i - 1][0]))); return 2.6; };
  const top = (x) => { const a = Math.abs(x); return a < 2.6 ? mix(28.5, 31.2, ss(0.4, 2.6, a) ** 1.4) : mix(31.2, 28.6, ss(2.6, 4.2, a)); };
  const sock = (o) => { const E = EYES[o > 0 ? 'L' : 'R']; return (p) => { const q = sub(p, E.at); const x = dot(q, E.axes[0]) * o; const z = dot(q, E.axes[2]); return Math.hypot((x + 0.05) / 1.78, (z - 0.05 * x) / (0.92 + 0.14 * x)) - 1; }; };
  const inSock = (p) => Math.min(sock(1)(p), sock(-1)(p));
  patch(S, 'mask', f, [-5, -10.6, 19.8], [5, 0.5, 32.6], ([x, y, z]) => Math.max(Math.abs(x) - half(z), (z - top(x)) * 0.8, y + 2.8), { h: 0.14, th: 0.34, tris: 2400, crease: 0.6, skin: hd, colour: 1.6, ao: 0.25, paint: (p, n, { cav }) => { const k = inSock(p); if (k < -0.1) return { m: 'ink', s: 0.12 }; const x = Math.abs(p[0]); return { m: 'mask', s: 0.95 - 0.5 * cav + 0.05 * n[2] - 0.34 * ss(0.4, 0.95, Math.abs(n[0])) - 0.2 * ss(0.3, 0.02, k) - 0.16 * ss(0.5, 0.1, Math.abs(x - 0.75)) * ss(26, 25, p[2]) * ss(22.6, 23.6, p[2]) - 0.2 * ss(22.6, 21, p[2]) }; } });
  for (const o of [1, -1]) { const E = EYES[o > 0 ? 'L' : 'R']; patch(S, `socket ${o}`, f, add(E.at, [-3, -3, -2.6]), add(E.at, [3, 3.4, 2.6]), (p) => sock(o)(p) * 0.9, { h: 0.12, th: 0.4, tris: 200, ao: 0, skin: hd, keep: (p) => f.at(...p) > 0.3, paint: () => ({ m: 'ink', s: 0.1 }) }); }
  const at = (x, z) => { const q = FACE.front(x, z, 0.36); return q.p; };
  // the thin mouth, stitched; nostrils; hairline cracks at the temples
  decal(S, 'mouth', f, { pts: [[-1.25, 22.95], [-0.7, 22.6], [0, 22.7], [0.7, 22.6], [1.25, 22.95]].map(([x, z]) => at(x, z)), w: (t) => 0.1 * (0.5 + 0.5 * Math.sin(Math.PI * t)), seg: 10, across: 1, m: 'ink', s: 0.35, lift: 0.4, ao: 0, skin: hd });
  for (const o of [1, -1]) { decal(S, `nostril ${o}`, f, { pts: [at(o * 0.32, 24.25), at(o * 0.42, 23.95)], w: 0.1, seg: 2, across: 1, m: 'ink', s: 0.5, lift: 0.4, ao: 0, skin: hd }); decal(S, `scratch ${o}`, f, { pts: [[2.6, 24.6], [3.0, 24.2], [3.1, 23.8]].map(([x, z]) => at(o * Math.min(x, half(z) - 0.25), z)), w: 0.07, seg: 4, across: 1, m: 'mask', s: 0.2, lift: 0.4, ao: 0, skin: hd }); }
  const look = process.argv[1]?.endsWith('look.mjs');
  for (const s of SIDES) {
    const E0 = EYES[s]; const o = sideOf(s); const E = { at: add(E0.at, mul(E0.axes[1], -0.32)), axes: E0.axes };
    glassEye(S, `eye ${s}`, E, o, { r: [1.5, 0.85], depth: 0.5, k: 0.92, joint: `eye${s}`, rim: { m: 'ink', s: 0.05 }, lid: (x) => 0.5 + 0.12 * x, layers: [
      { at: [0, -0.02], r: [1.4, 0.8], m: 'red', s: (x, z) => 0.55 + 0.35 * ss(0.3, -0.6, z), glow: 0.4, rings: 4 }, { at: [-0.1 * o, 0], r: [0.2, 0.72], m: 'ink', s: 0 }, { at: [-0.42, 0.2], r: [0.17, 0.15], m: 'white', s: 1, glow: 0.3 },
    ] });
    if (look) continue;
    const g = (x, z) => add(add(E.at, mul(E.axes[1], -0.22)), add(mul(E.axes[0], x * o), mul(E.axes[2], z)));
    const line = (nm, pts, w) => S.sweep(`${nm} ${s}`, { pts, seg: 10, sides: 6, up: mul(E.axes[1], -1), width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m: 'red', s: 0.85, glow: 0.45 }), skin: on(`${nm}${s}`) });
    line('shut', [g(-1.25, -0.34), g(-0.4, -0.3), g(0.4, -0.12), g(1.3, 0.26)], 0.27); line('happy', [g(-1.2, -0.5), g(-0.5, 0.18), g(0.1, 0.4), g(0.7, 0.24), g(1.3, -0.3)], 0.28);
  }
}

/** Cold fire: licks blended into one skin, coloured by how far up its own lick a point lies: cyan at the heart, indigo at the tips and along the back edge. */
function fire(S, name, { lo, hi, licks, h = 0.22, tris, skin, soft = 1.6, heart = 0.95 }) {
  const f = field(lo, hi, h); const N = 9; const L = licks.map(({ pts, r, flat = 1 }) => ({ flat, q: Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return { p: spline(pts, t), r: r * (t < 0.26 ? mix(0.8, 1, ss(0, 0.26, t)) : 1 - ((t - 0.26) / 0.74) ** 1.4) + 0.07 }; }) }));
  for (const { q } of L) for (let i = 0; i < N; i++) f.add(cone(q[i].p, q[i + 1].p, q[i].r, q[i + 1].r), i < 3 ? soft : 0.35);
  const up = (p) => { let m = 1e9; let out = [0, 0]; for (const { q } of L) for (let i = 0; i < N; i++) { const [a, b] = [q[i], q[i + 1]]; const d = sub(b.p, a.p); const k = clamp(dot(sub(p, a.p), d) / dot(d, d)); const e = sub(p, add(a.p, mul(d, k))); const r = Math.hypot(...e) - mix(a.r, b.r, k); if (r < m) { m = r; out = [(i + k) / N, (e[1] * 0.7 + Math.abs(e[0]) * 0.4) / mix(a.r, b.r, k)]; } } return out; };
  S.surface(name, f, { tris, crease: 0.9, ao: 0.08, error: 0.03, colour: 1.4, whole: true, occludes: false, skin: (p) => skin(p, up(p)[0]), paint: (p, n, { cav }) => { const [t, back] = up(p); const v = heart - 0.95 * ss(0.12, 0.92, t + 0.1 * Math.sin(p[2] * 1.3 + p[0] * 1.1)) - 0.24 * ss(0.1, 0.9, back) - 0.3 * cav; return { m: 'flame', s: clamp(v, 0.04, 1), glow: 0.22 * ss(0.35, 0.95, v) + 0.03 }; } });
}

function hairOfFire(S) {
  const T = J.flame.map((q) => q[2]);
  fire(S, 'crest', { lo: [-6, -8.6, 26], hi: [9, 8, 46.4], tris: 2200, h: 0.19, soft: 1.1, licks: [
    { pts: [[0, -4.6, 28.9], [-0.8, -4.0, 31.0], [-1.7, -2.0, 33.6], [0.2, 0.2, 36.0], [2.3, 1.4, 38.2], [2.6, 2.2, 40.4], [6.2, 3.0, 45.0]], r: 1.85 }, { pts: [[1.3, -2.6, 29.8], [2.9, -1.0, 31.6], [2.4, 0.6, 33.6], [5.0, 2.2, 36.4]], r: 1.1 }, { pts: [[-1.4, -2.4, 29.8], [-2.8, -0.6, 31.4], [-2.4, 1.2, 33.2], [-5.0, 2.8, 35.8]], r: 1.05 }, { pts: [[0, 0.2, 30.0], [1.0, 2.6, 31.8], [-0.8, 4.2, 34.2], [1.6, 6.6, 37.4]], r: 1.35 }, { pts: [[0.4, -1.4, 31.4], [1.2, 0.8, 34.0], [-0.8, 2.6, 36.4], [-1.6, 4.4, 40.4]], r: 1.15 }, { pts: [[0.8, 1.4, 29.6], [2.6, 3.4, 30.4], [2.6, 4.8, 32.2], [4.6, 6.4, 34.0]], r: 1.0 },
  ], skin: (p) => { const a = ss(T[0] - 1.4, T[0] + 1.8, p[2]); const b = ss(T[1] - 1.8, T[1] + 1.8, p[2]); const c = ss(T[2] - 1.8, T[2] + 2.2, p[2]); return [['head', 1 - a], ['flame1', a * (1 - b)], ['flame2', a * b * (1 - c)], ['flame3', a * b * c]]; } });
  // down the nape and over the back, ending in points between the shoulder blades
  fire(S, 'nape', { lo: [-7, -1.6, 10], hi: [7, 9.4, 32], tris: 1500, licks: [
    { pts: [[0, 1.6, 29.6], [0, 3.9, 25.6], [0, 4.6, 20.6], [0.2, 4.6, 12.6]], r: 2.2 }, { pts: [[1.2, 1.8, 28.0], [2.2, 3.4, 24.0], [2.9, 4.4, 20.6], [3.6, 4.6, 15.6]], r: 1.8 }, { pts: [[-1.2, 1.8, 28.0], [-2.2, 3.4, 24.0], [-2.9, 4.4, 20.6], [-3.4, 4.6, 15.0]], r: 1.8 }, { pts: [[2.4, 1.8, 24.6], [4.2, 2.6, 22.2], [5.4, 3.2, 19.0]], r: 1.2 }, { pts: [[-2.4, 1.8, 24.6], [-4.2, 2.6, 22.2], [-5.4, 3.2, 19.0]], r: 1.2 },
  ], heart: 0.9, skin: (p) => { const h = ss(24.0, 28.0, p[2]); const b = ss(23.4, 19.0, p[2]); return [['head', h], ['nape', (1 - h) * b], ['neck', (1 - h) * (1 - b) * 0.5], ['chest', (1 - h) * (1 - b) * 0.5]]; } });
  fire(S, 'shoulder lick', { lo: [-0.6, 0.4, 16.4], hi: [12.4, 11, 31], tris: 700, h: 0.18, licks: [{ pts: [[1.4, 2.6, 21.0], [3.8, 4.6, 21.6], [6.4, 5.8, 21.0], [8.0, 6.8, 23.4], [11.0, 7.8, 27.8]], r: 1.25 }, { pts: [[1.6, 3.0, 22.2], [3.8, 4.8, 23.2], [5.0, 5.6, 23.4], [6.8, 6.6, 25.6]], r: 0.8 }, { pts: [[2.0, 2.8, 19.6], [4.0, 4.4, 19.8], [5.4, 5.2, 19.0], [7.4, 6.2, 19.6]], r: 0.75 }], skin: (p, t) => [['chest', 1 - ss(0.06, 0.28, t)], ['lick1', ss(0.06, 0.28, t) * (1 - ss(0.42, 0.66, t))], ['lick2', ss(0.42, 0.66, t)]], heart: 1.0 });
  // along the root of the tail, a row of thin tongues on the middle line, every root buried in the hide so its foot is ragged; the tallest in the middle
  const t = (y, z, x, h, back, r) => ({ pts: [[x * 0.2, y, z - 1.4], [x * 0.5 - 0.25, y + back * 0.12, z + h * 0.2], [x + 0.45, y + back * 0.42, z + h * 0.5], [x * 1.3 - 0.3, y + back * 0.66, z + h * 0.74], [x * 1.9 + 0.5, y + back, z + h]], r });
  fire(S, 'rump', { lo: [-4.2, 1.2, 9.4], hi: [5.6, 18.6, 24.6], tris: 1300, h: 0.17, soft: 0.25, licks: [t(3.6, 13.2, -0.4, 3.0, 1.6, 0.7), t(4.8, 13.2, 0.5, 6.2, 3.2, 0.85), t(6.0, 13.2, 0.1, 10.0, 5.0, 1.0), t(7.3, 13.2, -0.6, 6.8, 4.4, 0.85), t(8.4, 13.0, 0.9, 5.0, 4.4, 0.75), t(9.7, 12.7, 0.9, 3.4, 4.2, 0.62), t(11.0, 12.2, 1.6, 2.2, 3.8, 0.5), t(5.4, 12.6, -1.5, 3.2, 3.0, 0.6), t(6.6, 12.6, 1.7, 3.4, 3.4, 0.6)],
    heart: 1.0, skin: (p, v) => { const k = ss(0.16, 0.42, v); const tl = ss(6.0, 10.5, p[1]); return [['body', (1 - k) * (1 - tl)], ['tail1', (1 - k) * tl], ['rump', k]]; } });
}

/** The tail: long and smooth, darker rings towards its tip, held off the ground in a hook to its left. */
function tail(S) {
  S.sweep('tail', { pts: TAIL, seg: 46, sides: 10, up: [0, 0, 1], caps: false, whole: true, ao: 0.35, width: (t) => 1.95 * (1 - 0.42 * t) * (1 - ss(0.86, 1, t) ** 2 * 0.95), paint: ({ t, n }) => { const ring = ss(0.42, 0.5, t) * ss(0.5, 0.15, Math.abs((((t - 0.42) * 13) % 1) - 0.5)); return { m: 'hide', s: 0.5 + 0.2 * n[2] - 0.24 * ring }; }, skin: (p, { t }) => chainW('tail', TN, 'body', t, 0.94) });
}

/** The threads: from every fingertip a glistening strand, wound about its neighbours and drawn out to loose ends; a few cross-strands between them. */
function threads(S) {
  const hues = ['webW', 'webP', 'webW', 'webC', 'webW', 'webP'];
  for (const s of SIDES) {
    const o = sideOf(s); const A = HAND[s]; const f = J.web[s]; const flat = [A[0][0], A[0][1], 0]; const X = unit(flat); const bone = (z) => { const b = ss(f[1][2] + 1.6, f[1][2] - 1.6, z); return b; };
    const pt = (x, d, ph) => { const w = mix(1, 0.62, ss(0, 6, d)) * mix(1, 2.1, ss(5, 12.5, d)); return add(add([f[0][0], f[0][1], f[0][2] - d], mul(X, x * w + 0.55 * Math.sin(d * 0.85 + ph) * ss(0, 2, d))), [o * 0.04 * d, 0.35 * Math.cos(d * 0.8 + ph), 0]); };
    const skin = (p, { t }) => { const g = ss(0.02, 0.1, t); const b = bone(p[2]); return [[`fing${s}`, 1 - g], [`web1${s}`, g * (1 - b)], [`web2${s}`, g * b]]; };
    for (const [i, [x, L]] of [[-1.9, 10.6], [-1.15, 13.0], [-0.4, 11.6], [0.35, 13.6], [1.1, 11.0], [1.9, 12.6]].entries()) { const ph = i * 1.7; const pts = Array.from({ length: 8 }, (_, k) => pt(x, (L * k) / 7, ph)); pts[0] = add(pts[0], [0, 0, 0.5]); S.sweep(`thread ${s}${i}`, { pts, seg: 14, sides: 4, up: [0.2 * o, -1, 0], caps: false, whole: true, occludes: false, ao: 0, width: (t) => (0.2 + 0.1 * ss(0.4, 0.8, t)) * (1 - t ** 5 * 0.9), thick: 0.12, paint: ({ t }) => ({ m: Math.sin(t * 9 + i * 1.3) > 0.45 ? hues[(i + 2) % 6] : hues[i], s: 0.72 + 0.2 * Math.sin(t * 15 + i), glow: 0.05 }), skin }); }
    // between them, narrow panes of film, like the web of a soap bubble
    for (const [i, [xa, xb, d0, d1]] of [[-1.8, -0.7, 3.0, 9.4], [0.2, 1.1, 2.0, 8.6], [-0.4, 0.5, 6.0, 12.0]].entries()) { const n = 7; const pts = Array.from({ length: n }, (_, k) => lerp3(pt(xa, mix(d0, d1, k / (n - 1)), i), pt(xb, mix(d0, d1, k / (n - 1)), i + 1.7), 0.5)); S.sweep(`film ${s}${i}`, { pts, seg: 9, sides: 4, up: [0.3 * o, -1, 0], caps: false, whole: true, occludes: false, ao: 0, width: (t) => 0.72 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) ** 0.8 + 0.02, thick: 0.05, paint: ({ t }) => ({ m: ['webC', 'webP', 'webC'][(i + (t > 0.5 ? 1 : 0)) % 3], s: 0.6 + 0.2 * Math.sin(t * 8 + i), glow: 0.04 }), skin: (p, q) => skin(p, { t: Math.max(0.2, q.t) }) }); }
  }
}

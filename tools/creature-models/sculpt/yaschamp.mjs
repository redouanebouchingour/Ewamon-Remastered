// Yaschamp (Fighting, the second of Yahit's line): the grub has pupated into a jackal with a boxing licence. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a jackal's head, brown, with a long snout, an olive lower jaw and olive stripes from the brow up into tall olive ears; red, angry eyes under a
// heavy brow; a white headband tied at the back, its two tails blowing out to its left; a hulking brown trunk, light on breast and shoulders with orange
// lights, dark down the belly; elbows out, two red gloves planted on the hips; black trunks with a grey-blue sheen and a little Dutch flag on the left thigh;
// bowed legs in a wide squat, black shoes. The back: two broad shoulder blades, a line of a spine, the knot.
// The stance is the game's: facing -Y, just as drawn: hands on hips.
//
// `jackal(S, o)` is the body of the line: Yasprime is the same man with more of everything, and brings its own ramps, shoes and trimmings. `stamp` puts flags,
// words and signs on cloth, pixel by pixel.
import { DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { lashes } from './gnashfin.mjs';
import { SIDES, pushMesh, sideOf, skinBy, snap } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeFrame, headFrame, openMouth } from './shiveruff.mjs';
import { mitt } from './yahit.mjs';

export const RAMPS = {
  fur: [[0, '#1e0c04'], [0.2, '#40200e'], [0.4, '#683a1c'], [0.58, '#8e582e'], [0.75, '#b2783e'], [0.9, '#d6984c'], [1, '#f0ba70']],
  olive: [[0, '#26240c'], [0.25, '#4c4816'], [0.5, '#7c7428'], [0.75, '#a49a40'], [1, '#ccc270']],
  black: [[0, '#020306'], [0.3, '#090c14'], [0.55, '#141a28'], [0.75, '#303a54'], [0.9, '#525e80'], [1, '#8890b0']],
  red: [[0, '#38040a'], [0.2, '#780c14'], [0.42, '#b8181c'], [0.62, '#e02c2a'], [0.82, '#f6564a'], [1, '#ffa494']],
  band: [[0, '#6a665c'], [0.3, '#aaa498'], [0.6, '#dcd8cc'], [0.85, '#f8f4ea'], [1, '#ffffff']],
  white: [[0, '#8c8478'], [0.5, '#dcd6ca'], [1, '#ffffff']],
  eye: [[0, '#6c0408'], [0.5, '#e01c20'], [1, '#ff7a5c']],
  ink: [[0, '#040204'], [1, '#30201c']],
  mouth: [[0, '#2c0608'], [0.4, '#74161c'], [0.75, '#bc3a38'], [1, '#f0847a']],
  tongue: [[0, '#8c2430'], [0.6, '#e06a68'], [1, '#ffaca0']],
  flagRed: [[0, '#7c0c14'], [0.6, '#d82430'], [1, '#f04c50']], flagBlue: [[0, '#0c1448'], [0.6, '#2034b0'], [1, '#4c64dc']],
};
export const LIGHT = unit([-0.45, -0.5, 0.75]);

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.6, R: 0.6 }; const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] }); const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const HEAD = { at: [0, -3.0, 32.4], pitch: 8, k: 2.45 };
const H = headFrame(HEAD);
/** The head in its own frame, its mouth shut: skull, cheeks, the long snout, brows that dive to it. */
const HF = (() => {
  const f = field([-3.6, -5.6, -3.0], [3.6, 3.2, 3.0], 0.085);
  f.add(ell([1.95, 2.1, 1.75], [0, 0.35, 0.55])); f.add(both(ell([1.05, 1.25, 1.05], [1.15, -0.2, -0.35])), 0.7); f.add(cone([0, -1.0, 0.0], [0, -3.75, -0.42], 1.3, 0.66), 0.75); f.add(ell([1.5, 1.6, 1.2], [0, 1.0, -0.6]), 0.8);
  f.add(cone([0, -1.0, -0.75], [0, -3.35, -1.02], 1.0, 0.5), 0.4);                                                        // a real lower jaw
  f.add(both(cone([0.36, -1.75, 1.14], [1.5, -0.95, 1.6], 0.32, 0.12)), 0.5); f.add(both(ell([0.55, 0.6, 0.38], [0.55, -3.45, -0.5])), 0.3);   // brows, the lips' cushions
  f.add(both(cone([0.95, 0.4, 1.4], [1.15, 0.55, 1.9], 0.7, 0.5)), 0.7);                                                    // the roots of the ears
  return f;
})();
const lipZ = (x, y) => -0.52 + 0.105 * (y + 1.2) + 0.1 * Math.abs(x) - 0.12 * ss(-2.6, -3.6, y);
const ER = [2.0, 1.6];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [0.99, 0.58], { sink: 0.02, tilt: 20, side: 0.7, flat: 0.4 })]));
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k * 1.02, 0.24, ER[1] / HEAD.k * 1.05], add(EYES[s].local.at, mul(EYES[s].local.axes[1], 0.08)), EYES[s].local.axes), 0.16);
export const JAW = { hinge: [-0.35, -0.75], open: 24 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 0.98, yc: -1.5, yb: -0.8, dome: [0.3, 0.3], wall: 0.22 });
export const J = {
  body: [0, 0.8, 13.6], chest: [0, 0.8, 18.6], head: [0, -1.4, 28.8], jaw: H.p([0, ...JAW.hinge]), eye: { L: EYES.L.at, R: EYES.R.at }, ear: lr(H.p([1.2, 0.45, 2.0])),
  hip: legAt([3.8, 0.8, 13.4], 0), knee: legAt([9.8, -2.6, 9.0], 0.6), ankle: legAt([10.4, 1.2, 3.4], 1),
  shoulder: lr([8.4, 0.8, 26.0]), elbow: lr([14.9, 2.6, 20.2]), wrist: lr([11.4, -2.2, 17.2]),
  band: [[0.4, 2.6, 33.8], [6.0, 6.0, 35.4]],
};
const TRUNK = [['body', ell([5.0, 4.0, 3.6], [0, 0.8, 14.4])], ['chest', ell([7.6, 5.0, 5.4], [0, 0.6, 23.8])]];
const trunkW = skinBy([...TRUNK, ['head', ell([3, 3, 1.6], [0, -2.0, 30.4])], ...SIDES.map((s) => [`leg${s}`, cone(lerp3(J.hip[s], J.knee[s], 0.25), J.knee[s], 3.2, 2.7)])], 2.4);
const one = (j) => () => [[j, 1]];

// ---- signs on cloth ----------------------------------------------------------------------------------------------------

/**
 * A picture laid on the skin of `f`, one little tile per pixel: `rows` of characters, top row first, read as you look at it; `key` { char: [ramp, place on it] }, any other
 * character stays bare. Its middle lies at `at` (moved over the cloth by `shift`), `right` and `up` the way it runs, `w` its width.
 */
export function stamp(S, name, f, { at, shift = [0, 0], right, up, w, rows, key, lift = 0.1, skin, step = 0.9, light = LIGHT }) {
  const n = Math.max(...rows.map((r) => r.length)); const px = w / n; const c0 = snap(f, at); const N0 = f.grad(...c0, 1.2); const Y = across(up, N0); const X0 = cross(Y, N0); const X = dot(X0, right) < 0 ? mul(X0, -1) : X0; const c = add(c0, add(mul(X, shift[0]), mul(Y, shift[1]))); const v = []; const T = [];
  const on = (u, t) => { let q = add(c, add(mul(X, (u - n / 2) * px), mul(Y, (rows.length / 2 - t) * px))); for (let i = 0; i < 6; i++) q = sub(q, mul(N0, Math.max(-0.6, Math.min(0.6, f.at(...q))))); return snap(f, q); };
  rows.forEach((r, j) => { for (let i = 0; i < r.length;) {
    const k = key[r[i]]; if (!k) { i++; continue; } let e = i; while (e < r.length && r[e] === r[i]) e++; let h = 1; if (r.slice(i, e).length === n) while (j + h < rows.length && rows[j + h] === r) h++;   // whole equal rows become one stripe
    if (j > 0 && r.slice(i, e).length === n && rows[j - 1] === r) { i = e; continue; }
    const cols = Math.max(1, Math.ceil(((e - i) * px) / step)); const rws = Math.max(1, Math.ceil((h * px) / step)); const o = v.length;
    for (let b = 0; b <= rws; b++) for (let a = 0; a <= cols; a++) { const q = on(mix(i, e, a / cols), mix(j, j + h, b / rws)); const g = f.grad(...q, 0.8); v.push({ p: add(q, mul(g, lift)), n: g, m: k[0], s: k[1] + 0.16 * dot(g, light), glow: k[2] ?? 0, ao: 0.2, skin: skin(q) }); }
    for (let b = 0; b < rws; b++) for (let a = 0; a < cols; a++) { const p = o + b * (cols + 1) + a; T.push(p, p + cols + 1, p + cols + 2, p, p + cols + 2, p + 1); }
    i = e;
  } });
  if (dot(cross(sub(v[T[1]].p, v[T[0]].p), sub(v[T[2]].p, v[T[0]].p)), v[T[0]].n) < 0) for (let t = 0; t < T.length; t += 3) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  pushMesh(S, name, v, T, 0.2);
}
export const FLAG = { rows: ['RRRRRR', 'RRRRRR', 'WWWWWW', 'WWWWWW', 'BBBBBB', 'BBBBBB'], key: { R: ['flagRed', 0.6], W: ['white', 0.85], B: ['flagBlue', 0.6] } };

// ---- the jackal --------------------------------------------------------------------------------------------------------

/** Fur worn short over muscle: a warm light, dark in the creases, orange where it catches the sun. `cut` how deep the shadows go. */
export const hide = (tone = 0, cut = 0.85, lit = (n) => n) => (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.5 + tone + 0.3 * dot(lit(n), LIGHT) - cut * cav + 0.36 * (ridge - 0.28) + 0.025 * Math.sin(p[2] * 3.1 + p[0] * 1.7) * Math.sin(p[0] * 2.3 + p[1]) });

/**
 * The body of the line. o: `cloth` paint of the trunks, `ears(S, H)`, `band` the ramp of the headband, `cut` how sharply the muscles are drawn, `shoe(S, s, Q)` its footwear, `glove` options
 * for mitt(), `fine` a factor on the triangles, `tuft` hair at the elbows, `bare.leg` how many triangles a shin gets. Returns the fields things are laid on: { trunk, shorts, head, arms, H }.
 */
export function jackal(S, { cut = 1, tuft = false, cloth = null, band = 'band', shoe = lowShoe, glove = {}, hem = 0.84, sheen = 0.44, fine = 1, bare = {} } = {}) {
  const T = (n) => Math.round(n * fine); const arms = {};
  const f = trunk(S, cut, T(3600)); const g = shorts(S, { cloth, hem, sheen, tris: T(2300) }); for (const s of SIDES) { leg(S, s, cut, bare.leg ?? T(900)); shoe(S, s, footOf(s)); arms[s] = arm(S, s, cut, tuft, T(1500)); fist(S, s, { tris: T(1200), ...glove }); }
  const h = head(S, T(4600)); ears(S); headband(S, band); return { trunk: f, shorts: g, head: h, arms, H };
}
/** The frame of a foot: x outwards across it, y to the heel, at the ankle's place on the ground. */
export const footOf = (s) => { const o = sideOf(s); const t = o * 27 * DEG; const a = J.ankle[s]; return placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); };

function trunk(S, cut, tris) {
  const k = 1 / cut; const f = field([-11.4, -7.4, 11], [11.4, 7.8, 32.6], 0.2); const B = (r, x, y, z, b, basis = null) => f.add(both(ell(r, [x, y, z], basis)), b * k);
  f.add(ell([7.6, 4.8, 5.2], [0, 0.5, 23.8])); f.add(ell([5.2, 3.7, 4.6], [0, 0.7, 18.0]), 1.8); f.add(ell([5.3, 4.1, 3.0], [0, 0.8, 13.8]), 1.2); f.add(cone([0, 0.3, 26.4], [0, -1.8, 31.2], 4.2, 3.1), 1.2);
  f.add(both(cone([1.5, 1.7, 30.0], [7.6, 0.9, 27.3], 2.2, 2.0)), 0.6);                                                      // traps
  B([3.85, 2.1, 2.75], 3.6, -3.35, 24.7, 0.18); f.sub(cone([0, -6.4, 27], [0, -6.0, 21.6], 0.24, 0.24), 0.45);              // the breast and the cleft in it
  for (const [z, w] of [[20.5, 1.7], [18.3, 1.65], [16.1, 1.5]]) B([w, 1.0, 1.12], w * 0.95, -2.95 + (20.5 - z) * 0.02, z, 0.14);   // six of them
  B([1.6, 2.6, 3.4], 4.6, -0.4, 18.2, 0.7); B([2.9, 2.6, 5.0], 5.2, 1.7, 21.8, 0.5);                                        // flanks, the wings of the back
  B([3.5, 1.7, 3.4], 3.7, 3.7, 25.2, 0.18); B([2.6, 1.4, 3.6], 2.0, 3.6, 19.4, 0.3); f.sub(cone([0, 5.6, 29], [0, 4.9, 15.5], 0.34, 0.34), 0.5);   // shoulder blades, the long muscles by the spine
  S.surface('trunk', f, { tris, crease: 1.0, ao: 0.42, colour: 1.0, error: 0.025, whole: true, skin: trunkW, paint: (p, n, i) => { const dark = ss(22.4, 20.4, p[2]) * ss(9, 5.4, Math.abs(p[0])) * (p[1] < 0 ? 0.13 : 0.08); const sun = p[1] < -2 ? 0.2 * ss(2.2, 0.5, Math.hypot(Math.abs(p[0]) - 3.6, p[2] - 25.6)) : 0; return hide(-dark + sun, 0.85 * cut)(p, n, i); } });
  return f;
}

/** Boxing trunks: a broad waistband, wide legs that fold at the groin, a sheen on the outside of the thighs. */
function shorts(S, { cloth, hem, sheen, tris }) {
  const f = field([-15.4, -9, 4.2], [15.4, 7.6, 17], 0.22); f.add(ell([6.0, 4.8, 3.4], [0, 0.8, 13.6])); f.add(cone([0, 0.8, 12.6], [0, 0.8, 16.0], 5.6, 5.5), 1.0); f.add(both(ell([3.0, 2.6, 2.7], [2.5, 3.2, 12.6])), 0.3);
  for (const s of SIDES) { const [h, k] = [J.hip[s], J.knee[s]]; f.add(cone(lerp3(h, k, 0.1), lerp3(h, k, hem + 0.12), 3.9, 3.75), 0.9); }
  f.and({ d: (x, y, z) => Math.max(z - 16.4, ...SIDES.map((s) => { if (sideOf(s) * x < 3) return -9; const [h, k] = [J.hip[s], J.knee[s]]; const u = unit(sub(k, h)); return dot(sub([x, y, z], lerp3(h, k, hem)), u); })) }, 0.25);
  f.warp(f.lo, f.hi, (x, y, z) => { const a = Math.abs(x); const g = Math.atan2(y - 0.8, z - 12); return z > 14.6 ? 0.16 * ss(14.6, 14.9, z) * ss(16.5, 16.2, z) : 0.17 * Math.sin(a * 1.9 + 2.2 * Math.sin(g * 2) + (y < 0 ? 0 : 1.5)) * ss(1.5, 4, a) + 0.24 * Math.sin(z * 2.6 - a * 1.5) * ss(5, 1.5, a) * ss(14.4, 13, z); });
  S.surface('shorts', f, { tris, crease: 0.9, ao: 0.42, colour: 0.9, error: 0.03, whole: true, skin: trunkW, paint: cloth ?? ((p, n, { cav, ridge }) => ({ m: 'black', s: 0.36 + 0.24 * dot(n, LIGHT) - 0.5 * cav + 0.2 * (ridge - 0.28) + sheen * ss(0.45, 0.95, Math.abs(n[0])) + 0.1 * ss(14.5, 14.9, p[2]) })) });
  return f;
}

function leg(S, s, cut, tris) {
  const o = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const f = field([Math.min(o * 5, o * 15), -7.4, 1.2], [Math.max(o * 5, o * 15), 5.4, 13.6], 0.19); const kn = 1 / cut;
  f.add(cone(lerp3(h, k, 0.6), k, 3.0, 2.7)); f.add(ell([1.9, 1.7, 2.3], add(lerp3(h, k, 0.86), [o * 1.0, -1.3, 0.2])), 0.25 * kn); f.add(ell([1.8, 1.6, 2.2], add(lerp3(h, k, 0.86), [-o * 0.9, -1.2, -0.3])), 0.25 * kn); f.add(ell([1.9, 1.4, 1.7], add(k, [o * 0.25, -1.5, -0.3])), 0.18 * kn);
  f.add(cone(k, a, 2.4, 1.7), 0.3); f.add(ell([1.9, 2.1, 2.7], add(lerp3(k, a, 0.38), [o * 0.7, 1.0, 0])), 0.25 * kn); f.add(ell([1.6, 1.8, 2.4], add(lerp3(k, a, 0.42), [-o * 0.9, 0.7, -0.2])), 0.25 * kn);
  S.surface(`leg ${s}`, f, { tris, crease: 0.9, ao: 0.42, colour: 1, error: 0.03, whole: true, skin: skinBy([[`leg${s}`, cone(h, k, 3.0, 2.7)], [`shin${s}`, cone(k, a, 2.4, 1.8)]], 1.5), paint: hide(-0.06, 0.85 * cut) });
}

/** Low black boxing shoes with a white dot of a lace. */
function lowShoe(S, s, Q) {
  const f = field([-3.6, -7.2, -0.3], [3.6, 4.0, 5.4], 0.18); f.add(ell([2.2, 3.9, 1.7], [0, -1.7, 1.5])); f.add(cone([0, 0.3, 1.6], [0, 0.2, 3.9], 2.1, 2.0), 0.8); f.add(ell([1.9, 1.8, 1.6], [0, 1.6, 1.5]), 0.6); f.add(ell([2.1, 2.3, 1.3], [0, -4.0, 1.25]), 0.6);
  f.add({ lo: [-2.9, -6.6, 0], hi: [2.9, 3.9, 0.8], d: (x, y, z) => Math.max((Math.hypot(x / 2.5, (y + 1.4) / 4.9) - 1) * 2.4, Math.abs(z - 0.35) - 0.35) }, 0.06); f.sub(rbox([9, 12, 3], [0, 0, -3], 0.05), 0.12); f.sub(cone([0, 0.2, 4.6], [0, 0.2, 7], 1.7, 1.9), 0.15);
  const W = (p) => { const u = ss(2.6, 4.2, p[2]); return [[`foot${s}`, 1 - u], [`shin${s}`, u]]; };
  S.surface(`shoe ${s}`, f, { tris: 900, place: Q, crease: 0.7, ao: 0.4, error: 0.03, whole: true, skin: W, paint: (p, n, { cav, ridge }) => ({ m: 'black', s: 0.36 + 0.26 * dot(Q.n(n), LIGHT) - 0.6 * cav + 0.25 * (ridge - 0.28) + (p[2] < 0.75 ? -0.14 : 0) + 0.16 * ss(-3.6, -4.8, p[1]) * ss(0.2, 0.9, n[2]) }) });
  for (let i = 0; i < 3; i++) for (const q of [1, -1]) S.sweep(`lace ${s}${i}${q}`, { pts: [[-0.75 * q, -2.6 + i * 0.95, 0], [0, -2.25 + i * 0.95, 0], [0.75 * q, -1.9 + i * 0.95, 0]].map(([x, y]) => { let z = 5; while (z > 0 && f.at(x, y, z) > 0) z -= 0.05; return Q.p([x, y, z + 0.1]); }), seg: 3, sides: 4, up: [0, 0, 1], width: () => 0.2, thick: 0.14, ao: 0.1, paint: () => ({ m: 'white', s: 0.8 }), skin: W });
}

function arm(S, s, cut, tuft, tris) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const u = unit(sub(e, a)); const y = unit(sub(w, e)); const fr = across([0, -1, 0.35], u); const lo = [0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 5); const hi = [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 5); const k = 1 / cut;
  const U = [across([1, 0, 0], u), cross(u, across([1, 0, 0], u)), u]; const f = field(lo, hi, 0.2);
  f.add(ell([3.9, 3.7, 3.9], add(a, [o * 0.9, 0, 0]))); f.add(cone(a, e, 2.6, 2.0), 0.4); f.add(ell([2.2, 2.1, 3.0], add(lerp3(a, e, 0.6), mul(fr, 1.1)), U), 0.2 * k); f.add(ell([2.1, 2.0, 3.1], add(lerp3(a, e, 0.58), mul(fr, -1.1)), U), 0.2 * k);
  f.add(ell([2.2, 2.2, 2.2], e), 0.35); const ox = across([o, 0.2, 0.6], y); const G = [ox, cross(y, ox), y]; f.add(cone(e, w, 2.3, 1.7), 0.35); f.add(ell([1.9, 2.0, 3.1], add(lerp3(e, w, 0.34), mul(ox, 1.0)), G), 0.2 * k); f.add(ell([1.8, 1.9, 2.8], add(lerp3(e, w, 0.36), mul(ox, -0.9)), G), 0.2 * k);
  if (tuft) for (const [x, yy, z, L] of [[1.2, 0.9, 0.9, 2.2], [1.3, 0.6, -0.2, 1.7]]) f.add(cone(add(e, [o * x, yy, z]), add(e, [o * (x + 0.5 * L), yy + 0.5 * L, z + 0.75 * L]), 0.95, 0.1), 0.8);   // a tuft at the elbow
  const bones = [['chest', ell([6.4, 4.4, 4.6], [0, 0.6, 24.2])], [`arm${s}`, cone(add(a, [o * 0.8, 0, 0]), e, 3.2, 2.1)], [`fore${s}`, cone(e, w, 2.2, 1.8)]];
  S.surface(`arm ${s}`, f, { tris, crease: 0.9, ao: 0.42, colour: 1.0, error: 0.028, whole: true, skin: skinBy(bones, 1.6), paint: (p, n, i) => hide(0.14 * ss(3, 1, Math.hypot(p[0] - a[0] - o * 1.2, p[2] - a[2] - 2.4)) + 0.02, 0.8 * cut)(p, n, i) });
  return f;
}
/** The gloves, planted on the hips: knuckles down and in, the back of the hand outwards. */
export const GLOVE = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit([-o * 0.74, -0.42, -0.5]); const z = across([o * 0.5, -1, 0.1], y); return [s, placeAt(add(J.wrist[s], mul(y, 0.5)), [cross(y, z), y, z])]; }));
function fist(S, s, o) { const up = dot(GLOVE[s].n([1, 0, 0]), [-sideOf(s), 0, 0.4]) > 0 ? 1 : -1; mitt(S, `glove ${s}`, { place: GLOVE[s], k: 0.66, th: up, joint: `hand${s}`, light: LIGHT, ...o }); }

const worldHead = { at: (x, y, z) => HF.at(...H.back([x, y, z])) * HEAD.k };
function head(S, tris) {
  /** Olive: the lower jaw, a flash up the cheek, a stripe from the inner brow up into the ear. */
  const green = (p) => { const x = Math.abs(p[0]); const [q] = MOUTH.shut(p); if (q[2] < lipZ(q[0], q[1]) - 0.02 && q[1] < 0.5) return true; if (x > 0.6 && Math.hypot((p[1] + 0.95) / 1.5, (p[2] + 0.85 + 0.12 * (p[1] + 1)) / 0.72) < 1) return true; return p[2] > 1.5 && Math.abs(x - 0.86 - 0.3 * (p[2] - 1.5)) < 0.17 + 0.2 * (p[2] - 1.5) && p[1] < 1.4 && p[1] > -1.5; };
  /** The dark edge of the lower lip, where the inside of the mouth and the olive skin meet. */
  const rimmed = (p) => { const [q, t] = MOUTH.shut(p); return t > 0.5 && Math.abs(q[0]) < 1.0 && q[1] < -1.3 && q[2] > lipZ(q[0], q[1]) - 0.17; };
  S.surface('head', HF, {
    place: H, tris, crease: 0.42, ao: 0.32, colour: 2.0, error: 0.016, whole: true, skin: (p) => MOUTH.weights(H.back(p)),
    paint: (p, n, i) => MOUTH.inside(p) ?? (rimmed(p) ? { m: 'ink', s: 0.55 } : green(p) ? { m: 'olive', s: 0.56 + 0.26 * dot(H.n(n), LIGHT) - 0.6 * i.cav - 0.7 * Math.max(0, i.ridge - 0.45) } : hide(0.02 - 0.1 * ss(1.2, 2.2, p[1]), 0.75, H.n)(p, n, i)),
  });
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -2.3, -0.98], tongueR: [0.52, 1.0, 0.16], teeth: [['fang', 0.44, -3.35, 0.44, 1, 0.26], ['tooth', 0.6, -2.7, 0.24, 1, 0.2], ['tooth b', 0.38, -3.2, 0.36, 0, 0.24], ['tooth c', 0.62, -2.3, 0.2, 1, 0.18]], lip: lipZ });
  MOUTH.nose(S, H, { at: [0, -4.28, -0.18], r: [0.46, 0.34, 0.34] });
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const [a, b] = ER; const lid = (x) => 0.66 + 0.26 * x;
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.42, k: 0.9, rim: { m: 'ink', s: 0.02 }, lid, joint: `eye${s}`, layers: [
      { m: 'white', s: (x, z) => 0.9 - 0.4 * ss(-0.1, 0.5, z), at: [0, 0], r: [a * 0.9, b * 0.9] }, { m: 'eye', s: (x, z) => 0.45 + 0.4 * ss(0.1, -0.6, z), glow: 0.12, at: [-0.32 * o, -0.05], r: [0.95, 1.12] }, { m: 'ink', s: 0.02, at: [-0.36 * o, -0.05], r: [0.44, 0.58] }, { m: 'white', s: 1, glow: 0.35, at: [0.16 * o - 0.05, 0.2], r: [0.34, 0.28] },
    ] });
    lashes(S, worldHead, E, s, [ER[0], ER[1] * 1.2], { w: 0.26 });
  }
  return HF;
}

/** Tall ears, upright and a little apart, dark inside. */
function ears(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const root = J.ear[s]; const X = (p) => add(root, [o * p[0], p[1], p[2]]);
    S.sweep(`ear ${s}`, { pts: [X([-0.3, 0.2, -1.4]), X([0.1, 0.1, 1.0]), X([0.7, 0.3, 3.4]), X([1.35, 0.5, 6.2])], seg: 12, sides: 14, up: unit([o * 0.6, -0.8, 0.1]), round: 0.8, whole: true, ao: 0.4, width: (t) => spline1([1.35, 1.75, 1.45, 0.05], t), thick: (t, sa) => (sa > 0 ? 0.42 : 1) * spline1([1.4, 1.35, 0.95, 0.05], t),
      paint: ({ top, side: x, t, n }) => (top > 0.35 && Math.abs(x) < 0.75 && t > 0.24 && t < 0.86 ? { m: 'ink', s: 0.7 - 0.5 * ss(0.8, 0.2, Math.abs(x)) } : { m: 'olive', s: 0.54 + 0.3 * dot(n, LIGHT) - 0.14 * ss(0.3, 0, t) }), skin: (p, { t }) => { const k = ss(0.08, 0.35, t); return [['head', 1 - k], [`ear${s}`, k]]; } });
  }
}

/** The headband: a strap behind the ears, a knot, two tails on the wind. */
export const TAILS = [[[0.5, 2.7, 34.0], [2.8, 4.4, 35.2], [5.6, 5.8, 36.8], [8.8, 6.8, 37.4], [11.8, 8.0, 36.4]], [[0.6, 2.6, 33.4], [3.2, 4.6, 33.2], [6.6, 6.4, 33.7], [10.4, 7.8, 33.8], [14.2, 9.4, 32.4]]];
export const tailW = (p, t) => { const a = ss(0.02, 0.18, t); const b = ss(0.36, 0.66, t); return [['head', 1 - a], ['band1', a * (1 - b)], ['band2', a * b]]; };
function headband(S, m) {
  const pts = Array.from({ length: 13 }, (_, i) => { const a = mix(-104, 104, i / 12) * DEG; const q = snap(HF, [Math.sin(a) * 2.2, 0.3 + Math.cos(a) * 2.6, 1.0 - 0.15 * Math.cos(a)]); return H.p(add(q, mul(HF.grad(...q), 0.06 - 0.5 * Math.abs(i / 6 - 1) ** 7))); });
  S.sweep('strap', { pts, seg: 26, sides: 8, round: 0.4, up: (t) => { const c = spline(pts, t); return unit([c[0], c[1] - 1.2, 0.2]); }, width: (t) => 0.9 * (0.05 + 0.95 * Math.sin(Math.PI * t) ** 0.45), thick: 0.3, ao: 0.35, whole: true, paint: ({ n, side: x }) => ({ m, s: 0.62 + 0.24 * dot(n, LIGHT) - 0.12 * Math.abs(x) }), skin: one('head') });
  const k = field([-2.4, 0.4, 31.2], [2.8, 6, 36.6], 0.16); k.add(ell([1.2, 0.95, 1.05], [0.2, 3.5, 33.8])); k.add(cone([-0.6, 3.4, 34.8], [0.9, 3.9, 33.0], 0.62, 0.7), 0.2); S.surface('knot', k, { tris: 260, ao: 0.35, crease: 0.5, whole: true, skin: one('head'), paint: (p, n, { cav }) => ({ m, s: 0.62 + 0.26 * dot(n, LIGHT) - 0.6 * cav }) });
  TAILS.forEach((q, i) => S.sweep(`band tail ${i}`, { pts: q, seg: 20, sides: 10, round: 0.3, up: (t) => unit([0.3 * Math.sin(t * 7 + i), -0.75, 0.65 + 0.35 * Math.sin(t * 9 + i * 2)]), whole: true, ao: 0.35, width: (t) => spline1([0.5, 1.15, 1.35, 1.5, 1.6], t), thick: 0.2, bump: (t, a) => 0.05 * Math.sin(a * 6 + t * 5), paint: ({ n, side: x, t }) => ({ m, s: 0.62 + 0.26 * dot(n, LIGHT) + 0.12 * Math.sin(x * 5 + t * 6) - 0.2 * ss(0.12, 0, t) }), skin: (p, { t }) => tailW(p, t) }));
}

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const { shorts: g } = jackal(S, { glove: { laces: false } });
  stamp(S, 'flag', g, { at: [4.8, -6.0, 11.7], right: [1, 0, 0], up: [0, 0, 1], w: 2.4, ...FLAG, skin: trunkW });
  return S.finish({ aoGain: 0.58, lift: 0.12, cull: 0.003 });
}
export { trunkW };
export default { build, J };

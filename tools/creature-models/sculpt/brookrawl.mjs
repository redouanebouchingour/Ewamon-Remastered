// Brookrawl (Water / Fighting): the gentleman boxer of the brook, a turtle grown out of river stones. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a great egg of a body fitted together from blue-grey boulders, each with a dark seam round it, paler sandy slabs down the breast and the belly;
// a broad flat head without a neck, a long shut mouth, red eyes that glower from under the brim of a dark blue top hat with a red band; two huge red boxing
// gloves, the right one up, the left one before the belly, with dark seams and laces; short bowed legs of knobbly stones with sandy toes, a stub of a tail,
// pale spurs on elbows and flanks, a bit of chain on the left hip; on the left of its breast a dark ring round a rosy light with the sign of a power switch,
// another behind the right shoulder; beads of water. The falling embers are left out.
// The stance is the game's: facing -Y, crouched on both feet, gloves up.
import { DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { eyeFront, lashes } from './gnashfin.mjs';
import { SIDES, cell, chain, decal, mouthOf, sideOf, skinBy, snap } from './lib/kit.mjs';
import { glassEye, gums, jawOf } from './lib/kit2.mjs';
import { toWorld, tongueOf, worldField } from './tidespine.mjs';

const RAMPS = {
  stone: [[0, '#1c1a20'], [0.2, '#3c3b40'], [0.42, '#666664'], [0.62, '#8a8a84'], [0.82, '#b0b0a6'], [1, '#dcdace']],
  sand: [[0, '#2c2a2e'], [0.2, '#5a5350'], [0.42, '#967f62'], [0.62, '#c2a47c'], [0.82, '#e2c494'], [1, '#f8e2b8']],
  hat: [[0, '#0a0a16'], [0.25, '#1a1c2e'], [0.5, '#2c3148'], [0.75, '#48506a'], [1, '#828ea4']],
  red: [[0, '#38060e'], [0.2, '#6c101c'], [0.42, '#a81c2a'], [0.62, '#d4303a'], [0.82, '#f05a56'], [1, '#ffa498']],
  lace: [[0, '#0c0a0e'], [1, '#3c3438']],
  light: [[0, '#a83c44'], [0.5, '#e88078'], [1, '#ffc4b0']],
  gold: [[0, '#2a2c32'], [0.5, '#6c7078'], [1, '#c4c8cc']],
  bronze: [[0, '#4c3418'], [0.5, '#a88048'], [1, '#e8cc8c']],
  eye: [[0, '#a01c24'], [0.5, '#f05450'], [1, '#ffb4a4']],
  water: [[0, '#5c8cb0'], [0.6, '#b8dcec'], [1, '#ffffff']],
  ink: [[0, '#050509'], [0.5, '#101420'], [1, '#30384c']],
  bone: [[0, '#8c8478'], [1, '#e8e0d0']],
  mouth: [[0, '#30080c'], [0.5, '#8a2a34'], [1, '#e07870']],
  tongue: [[0, '#a03c48'], [1, '#ec8c88']],
};
const LIGHT = unit([-0.4, -0.4, 0.82]);

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
export const J = {
  body: [0, 1.6, 12.0], chest: [0, 1.4, 18.0], head: [0, -3.4, 27.8], hip: lr([5.4, 1.4, 10.6]), knee: lr([9.4, -2.6, 8.0], 0.5), ankle: lr([9.2, 0.8, 3.2], 0.9),
  shoulder: lr([9.4, -1.4, 22.6]), elbow: { L: [13.4, -3.0, 16.4], R: [-13.6, -3.0, 17.4] }, wrist: { L: [10.6, -8.6, 14.4], R: [-13.8, -8.2, 20.6] }, tail: [0, 9.6, 9.6], hat: [0, -5.2, 32.6],
};
const HOLD = { L: unit([-0.72, -0.68, 0.12]), R: unit([0.12, -0.55, 0.85]) };   // where the knuckles point
const one = (j) => () => [[j, 1]]; const headW = one('head');
const bodyW = (p) => { const c = ss(13.5, 20, p[2]); return [['body', 1 - c], ['chest', c]]; };

const F = field([-13, -10.6, 5.4], [13, 13.8, 34], 0.25);
F.add(ell([10.8, 9.0, 11.6], [0, 1.6, 19.8])); F.add(ell([9.2, 8.2, 8.0], [0, 1.4, 14.4]), 3); F.add(ell([8.6, 7.6, 6.4], [0, 2.4, 26.0]), 3);

export const HEAD = { at: [0, -6.0, 29.6], pitch: 2, k: 2.0 };
const HP = placeAt(HEAD.at, [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]], HEAD.k);
const lipZ = (x) => -0.86 + 0.03 * x * x;
const HF = field([-3.9, -4.6, -3.2], [3.9, 4.2, 3.0], 0.105);
HF.add(ell([2.8, 2.7, 1.9], [0, 0.6, 0.3])); HF.add(ell([2.95, 2.5, 1.35], [0, -0.1, -0.75]), 0.7); HF.add(rbox([1.7, 1.0, 0.55], [0, -2.0, -0.15], 0.5), 0.8); HF.add(both(cone([0.45, -2.35, 0.95], [2.3, -1.7, 1.45], 0.34, 0.42)), 0.3); HF.add(both(ell([0.85, 0.7, 0.55], [2.0, -1.7, -0.2])), 0.35);
HF.sub(both(ell([0.13, 0.25, 0.1], [0.5, -3.05, 0.02])), 0.08);
const ER = [1.75, 1.05];
const E0 = Object.fromEntries(SIDES.map((s) => [s, eyeFront(HF, sideOf(s) * 1.32, 0.58, { sink: 0.02, side: 0.8, flat: 0.3, tilt: 11 })]));
export const EYES = Object.fromEntries(SIDES.map((s) => [s, toWorld(E0[s], HP)]));
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k, 0.2, ER[1] / HEAD.k], E0[s].at, E0[s].axes), 0.15);
J.eye = { L: EYES.L.at, R: EYES.R.at }; J.jaw = HP.p([0, -0.2, -0.7]);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); head(S); hat(S); for (const s of SIDES) { leg(S, s); arm(S, s); glove(S, s); } tail(S); emblem(S, 'emblem', [5.0, -9, 23.4], 2.5, 'chest'); emblem(S, 'emblem b', [-7.6, 7.6, 23.8], 2.3, 'chest'); trimmings(S);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.003 });
}

/** The seams between the boulders: slabs laid in courses down the front, uneven cells everywhere else. */
const COURSES = [8.8, 13.0, 17.6, 22.6, 27.4, 40];
function seams(p) {
  const a = Math.abs(Math.atan2(p[0], -(p[1] - 1.6))) / DEG; const e = (47 + 5 * Math.sin(p[2] * 0.55 + (p[0] > 0 ? 1 : 0)) - a) * 0.155; const q = cell([p[0] * 0.95 + 20, p[1] * 0.95, p[2] + 2], 6.4, 23);
  if (e < 0) return { gap: Math.min(-e, q.gap * 1.25), tone: q.tone, front: false };
  let g = 9; let k = 0; const z = p[2] - 0.022 * p[0] * p[0] - 0.35 * Math.sin(p[0] * 0.5 + 1); COURSES.forEach((c, i) => { g = Math.min(g, Math.abs(z - c)); if (z > c) k = i + 1; }); return { gap: Math.min(e, g), tone: ((k * 0.37) % 1), front: true };
}
const rock = (m = 'stone', tone = 0, lit = (n) => n) => (p, n, { cav, ridge }) => ({ m, s: 0.5 + tone + 0.34 * dot(lit(n), LIGHT) - 0.7 * cav + 0.25 * (ridge - 0.25) + 0.035 * Math.sin(p[0] * 1.7 + p[2]) * Math.sin(p[2] * 1.3 + p[1]) });
function body(S) {
  F.warp(F.lo, F.hi, (x, y, z, d) => { if (Math.abs(d) > 1.6) return 0; const q = seams([x, y, z]); return 0.75 * ss(0, 1.9, q.gap) - 0.2 * ss(0.4, 0, q.gap) + 0.3 * (q.tone - 0.5); });
  S.surface('body', F, { tris: 6200, crease: 1.0, ao: 0.42, colour: 1.3, error: 0.03, whole: true, skin: bodyW, paint: (p, n, i) => { const q = seams(p); const c = rock(q.front ? 'sand' : 'stone', 0.2 * (q.tone - 0.5) - (q.front ? 0.02 : 0))(p, n, i); return { ...c, s: Math.max(0.12, c.s - 0.3 * ss(0.36, 0.08, q.gap)) }; } });
  const crack = (nm, pts) => decal(S, nm, F, { pts, w: (t) => 0.13 * (1 - 0.7 * t), seg: 7, across: 1, m: 'stone', s: 0.12, lift: 0.05, ao: 0, skin: bodyW });
  [[[1.6, 12, 24], [2.6, 12, 22.6], [2.2, 12, 21.2]], [[-3, 12, 18.4], [-2.2, 12, 17], [-3.0, 12, 15.4]], [[4.4, 11, 15.6], [5.4, 10, 14.6], [5.0, 10, 13.2]], [[-5.6, 10, 26.4], [-4.6, 10, 25.4], [-4.8, 10, 24]], [[-10, -2, 21], [-10.6, -1, 19.6], [-10.2, 0, 18.4]], [[-2.6, -8, 20.6], [-1.4, -8, 20.0], [-1.0, -8, 19.0]], [[2.0, -7.6, 12.0], [3.2, -7.6, 11.4], [3.0, -7, 10.4]], [[9.6, 4, 24.6], [10, 4.6, 23.2], [9.8, 3.6, 22]]].forEach((l, i) => crack(`crack ${i}`, l.map((q) => snap(F, q))));
}

function head(S) {
  const yc = -1.0; let xc = 0.2; while (HF.at(xc, yc, lipZ(xc)) < 0) xc += 0.03; xc -= 0.13;
  const mouth = mouthOf(HF, { lipZ, xc, yc, yb: 0.6, deep: 0.9 }); mouth.carve(); const gum = gums(mouth, lipZ, 0.6);
  S.surface('head', HF, { tris: 3000, place: HP, whole: true, crease: 0.5, ao: 0.34, error: 0.02, colour: 1.2, skin: headW, paint: (p, n, i) => gum(p, n) ?? (Math.hypot((Math.abs(p[0]) - 0.5) / 0.17, (p[1] + 2.95) / 0.35, (p[2] - 0.02) / 0.13) < 1 ? { m: 'ink', s: 0.2 } : rock('stone', 0.06)(p, n, i)) });
  jawOf(S, mouth, lipZ, { yc, deep: 0.9, place: HP, fur: 'sand', tone: 0.58, tris: 700, chin: [[ell([1.9, 1.0, 0.5], [0, -1.7, -1.55]), 0.5]] }); tongueOf(S, HP, [0, -1.3, -1.35], [1.5, 1.4, 0.24]);
  const WF = worldField(HF, HP, HEAD.at, HEAD.k, HEAD.pitch);
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const lid = (x) => 0.36 + 0.3 * x;
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.6, k: 0.88, lid, joint: `eye${s}`, layers: [{ at: [0, 0], r: ER, m: 'eye', s: (x, z) => 0.5 + 0.3 * ss(0.3, -0.8, z), glow: 0.26 }, { at: [-0.55 * o, -0.15], r: [0.42, 0.7], m: 'ink', s: 0.03 }, { at: [-0.9 * o, 0.0], r: [0.2, 0.22], m: 'eye', s: 1, glow: 0.4 }] }); lashes(S, WF, E, s, [ER[0], ER[1] * 1.3], { w: 0.3, low: -0.05 });
  }
}

/** The top hat: a brim that dips front and back, a crown a little wider above, the red band. */
function hat(S) {
  const t = -9 * DEG; const P = placeAt([0, -4.8, 32.5], [[1, 0, 0], [0, Math.cos(t), Math.sin(t)], [0, -Math.sin(t), Math.cos(t)]]); const turn = (prof) => ({ lo: [-7.2, -7.2, -1.4], hi: [7.2, 7.2, 9], d: prof });
  const f = field([-7.6, -7.6, -1.8], [7.6, 7.6, 9.4], 0.2); const R = (z) => mix(4.15, 4.6, ss(0.6, 7.4, z));
  f.add(turn((x, y, z) => { const r = Math.hypot(x, y); const zz = z - 0.12 * (x * x) / 18 + 0.05 * (y * y) / 10; return Math.max(r - 6.6, Math.abs(zz) - 0.34 - 0.1 * ss(5.6, 6.6, r)) * 0.9; })); f.add(turn((x, y, z) => { const r = Math.hypot(x, y); return Math.max(r - R(z), Math.abs(z - 3.7) - 3.75) * 0.95; }), 0.35); f.add(turn((x, y, z) => { const r = Math.hypot(x, y); return Math.hypot(r - 4.45, (z - 7.2) * 1.1) - 0.32; }), 0.2); f.sub(ell([3.9, 3.9, 0.45], [0, 0, 7.75]), 0.2);
  S.surface('hat', f, { tris: 1300, place: P, crease: 0.7, ao: 0.38, error: 0.02, colour: 0.9, whole: true, skin: one('hat'), paint: (p, n, { cav, ridge }) => ({ m: 'hat', s: 0.5 + 0.26 * dot(P.n(n), LIGHT) - 0.5 * cav + 0.3 * (ridge - 0.25) + 0.12 * ss(0.94, 1, dot(unit([n[0], n[1], 0]), unit([-0.6, -0.8, 0]))) }) });
  const b = field([-5.6, -5.6, 0], [5.6, 5.6, 2.8], 0.17); b.add(turn((x, y, z) => { const r = Math.hypot(x, y); return Math.max(Math.abs(r - R(z) - 0.02) - 0.26, Math.abs(z - 1.35) - 0.85) * 0.95; })); S.surface('band', b, { tris: 460, place: P, ao: 0.3, error: 0.02, whole: true, skin: one('hat'), paint: (p, n) => ({ m: 'red', s: 0.5 + 0.3 * dot(P.n(n), LIGHT) }) });
}

/** A string of boulders: every bone a stone or two, dark where they meet. */
function leg(S, s) {
  const o = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const t = o * 24 * DEG; const axes = [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]; const Q = placeAt([a[0], a[1], 0], axes);
  const W = skinBy([['body', ell([8.6, 7.6, 5], [0, 1.4, 14])], [`leg${s}`, cone(h, k, 3.2, 2.9)], [`shin${s}`, cone(k, a, 2.4, 2.2)], [`foot${s}`, cone(add(a, [0, 0.2, -1.6]), Q.p([0, -3, 1.2]), 2.0, 1.6)]], 1.3);
  const f = field([Math.min(0, o * 16.4), -9.4, -0.4], [Math.max(0, o * 16.4), 6.4, 15.4], 0.2); f.add(ell([3.7, 3.5, 3.3], lerp3(h, k, 0.42))); f.add(ell([2.7, 2.6, 2.6], add(k, [o * 0.1, -0.4, 0.1])), 0.12); f.add(ell([2.2, 2.2, 1.8], lerp3(k, a, 0.46)), 0.1); f.add(ell([1.3, 1.2, 1.3], add(lerp3(k, a, 0.5), [-o * 1.7, 0.4, 0])), 0.1); f.add(ell([2.3, 2.3, 1.7], add(a, [0, 0, -0.1])), 0.1); f.add(ell([2.6, 3.0, 1.6], Q.p([0, -0.9, 1.35]), axes), 0.3);
  const T = [-1.5, 1.5]; for (const x of T) f.add(cone(Q.p([x * 0.8, -2.2, 1.3]), Q.p([x * 1.35, -4.6, 1.15]), 1.35, 1.25), 0.1); f.sub(rbox([26, 26, 3], [0, 0, -3], 0.05), 0.2);
  S.surface(`leg ${s}`, f, { tris: 1700, crease: 0.9, ao: 0.42, colour: 1.0, error: 0.03, whole: true, skin: W, paint: rock('stone', 0.02) });
  const g = field([-4, -7.4, -0.3], [4, -3.4, 3.2], 0.16); for (const x of T) { g.add(ell([1.38, 1.5, 1.2], [x * 1.42, -5.2, 1.2])); } g.sub(rbox([8, 9, 3], [0, 0, -3], 0.05), 0.15); S.surface(`toes ${s}`, g, { tris: 260, place: Q, ao: 0.3, whole: true, skin: one(`foot${s}`), paint: rock('sand', 0.1, Q.n) });
}

function arm(S, s) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const lo = [0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 5); const hi = [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 5);
  const f = field(lo, hi, 0.2); f.add(ell([3.7, 3.7, 3.7], add(a, [o * 1.0, -0.2, 0]))); const ax = unit(sub(e, a)); const B = [across([1, 0, 0], ax), cross(ax, across([1, 0, 0], ax)), ax]; f.add(ell([2.6, 2.6, 2.9], lerp3(a, e, 0.66), B), 0.12); f.add(ell([2.3, 2.3, 2.2], e), 0.1); const y = unit(sub(w, e)); const C = [across([1, 0, 0.1], y), y, cross(across([1, 0, 0.1], y), y)]; f.add(ell([2.4, 3.2, 2.4], lerp3(e, w, 0.55), C), 0.12);
  S.surface(`arm ${s}`, f, { tris: 1100, crease: 0.9, ao: 0.42, colour: 1.0, error: 0.03, whole: true, skin: skinBy([['chest', ell([8.6, 7.6, 8], [0, 1.4, 22])], [`arm${s}`, cone(a, e, 3.3, 2.4)], [`fore${s}`, cone(e, w, 2.3, 2.3)]], 1.3), paint: rock('stone', 0.03) });
  const d = unit([o * 0.4, 0.75, -0.5]); S.sweep(`spur ${s}`, { pts: [add(e, mul(d, 1.4)), add(e, mul(d, 2.8)), add(e, mul(d, 4.2))], seg: 4, sides: 6, up: [0, 0, 1], width: (t) => 1.25 * (1 - t ** 1.5) + 0.04, ao: 0.3, paint: ({ t, top }) => ({ m: 'stone', s: 0.55 + 0.3 * t + 0.1 * top }), skin: one(`fore${s}`) });
}

/** A boxing glove: the padded mitt, the thumb beside it, a laced cuff. */
function glove(S, s) {
  const o = sideOf(s); const y = HOLD[s]; const z = across(s === 'L' ? [0.5, -0.5, 0.75] : [-0.6, -0.75, 0.3], y); const x = cross(y, z); const P = placeAt(add(J.wrist[s], mul(y, 0.4)), [x, y, z]); const skin = one(`hand${s}`); const th = s === 'L' ? -1 : 1;
  const f = field([-7.4, -4.2, -6], [7.4, 11.6, 6.2], 0.24); f.add(ell([4.9, 5.0, 4.5], [0, 5.4, 0.2])); f.add(ell([4.5, 3.4, 4.1], [0, 3.2, -0.4]), 1.5); f.add(cone([th * 3.9, 1.8, -0.8], [th * 4.7, 5.6, -1.8], 1.9, 1.75), 0.18); f.add(cone([0, -2.6, 0], [0, 0.6, 0], 3.45, 3.2), 0.5); f.add({ lo: [-4.6, -3.6, -4.6], hi: [4.6, -1.4, 4.6], d: (a, b, c) => Math.hypot(Math.hypot(a, c) - 3.35, b + 2.6) - 0.5 }, 0.15); f.and({ d: (a, b) => -3.2 - b }, 0.2);
  S.surface(`glove ${s}`, f, { tris: 1500, place: P, crease: 1.0, ao: 0.4, error: 0.02, colour: 1.2, whole: true, skin, paint: (p, n, { cav, ridge }) => { const l = dot(P.n(n), LIGHT); return { m: 'red', s: 0.46 + 0.3 * l + 0.16 * ss(0.86, 0.96, l) - 0.7 * cav + 0.1 * (ridge - 0.25) }; } });
  const line = (nm, pts, w = 0.13) => decal(S, `${nm} ${s}`, f, { pts: pts.map((q) => snap(f, q)), w, seg: 12, across: 1, m: 'red', s: 0.03, lift: 0.05, ao: 0, place: P, skin });
  line('seam a', [[-4.6, 2.2, 2.2], [-3.4, 5.6, 3.6], [0, 8.6, 3.8], [3.0, 10.0, 1.0]]); line('seam b', [[4.4, 2.2, 2.4], [4.4, 5.6, 2.8], [3.8, 8.6, 2.2], [3.0, 10.0, 1.0]]); line('seam c', [[-4.4, 3.4, -2.4], [-3.6, 7.8, -2.4], [0, 10.4, -1.4], [3.0, 10.0, 1.0]]); line('seam d', [[-4.2, 0.6, 1.6], [-1.6, 0.4, 4.0], [1.8, 0.4, 4.0], [4.2, 0.6, 1.6]]);
  for (let i = 0; i < 4; i++) { const b = -2.0 + i * 0.95; const zf = 3.4 - 0.05 * i; for (const q of [1, -1]) S.sweep(`lace ${s}${i}${q}`, { pts: [[-1.0 * q, b - 0.35, -zf], [0, b, -zf - 0.32], [1.0 * q, b + 0.35, -zf]].map(P.p), seg: 3, sides: 5, up: P.n([0, 0, -1]), width: () => 0.2, thick: 0.2, ao: 0.1, paint: () => ({ m: 'lace', s: 0.55 }), skin }); }
}

function tail(S) {
  const f = field([-4, 6.4, 1.6], [8, 18, 13], 0.22); f.add(ell([3.0, 3.0, 2.8], [0, 9.6, 9.2])); f.add(ell([2.5, 2.5, 2.3], [1.6, 12.2, 7.6]), 0.14); f.add(cone([3.4, 13.6, 6.8], [5.6, 14.4, 6.4], 1.9, 1.1), 0.12);
  S.surface('tail', f, { tris: 460, ao: 0.42, crease: 0.9, whole: true, skin: (p) => { const k = ss(8.6, 11.4, p[1]); return [['body', 1 - k], ['tail1', k]]; }, paint: rock('stone', 0.04) });
}

/** The switch: a dark ring, a bronze arc on its upper edge, a rosy light with a broken ring and a stroke. */
function emblem(S, name, from, r, joint) {
  const c = snap(F, from); const n = unit(add(F.grad(...c, 2.5), [0, 0, 0.12])); const y = across([0, 0, 1], n); const x = cross(y, n); const P = placeAt(add(c, mul(n, 0.35)), [x, n, y]); const skin = () => bodyW(c); const at = (g, q, k = 0) => P.p([Math.sin(g * DEG) * r * q, k, Math.cos(g * DEG) * r * q]);
  const f = field([-r - 0.6, -2.2, -r - 0.6], [r + 0.6, 1, r + 0.6], 0.16); f.add({ lo: [-r - 0.3, -2, -r - 0.3], hi: [r + 0.3, 0.6, r + 0.3], d: (a, b, d) => Math.max(Math.hypot(a, d) - r, Math.abs(b + 0.8) - 1.05) }); f.sub({ lo: [-r, -0.4, -r], hi: [r, 1, r], d: (a, b, d) => Math.max(Math.hypot(a, d) - r * 0.74, 0.02 - b) }, 0.1);
  S.surface(name, f, { tris: 420, place: P, ao: 0.3, error: 0.02, colour: 2, whole: true, skin, paint: (p, m) => (Math.hypot(p[0], p[2]) < r * 0.7 ? { m: 'light', s: 0.62 - 0.25 * ss(0.3 * r, 0.72 * r, Math.hypot(p[0], p[2])), glow: 0.22 } : { m: 'ink', s: 0.5 + 0.35 * m[2] * 0.5 + 0.2 * m[1] }) });
  const arc = (nm, g0, g1, q, w, m, s, k, glow = 0) => S.sweep(`${name} ${nm}`, { pts: Array.from({ length: 9 }, (_, i) => at(mix(g0, g1, i / 8), q, k)), seg: 16, sides: 5, up: n, width: () => w, thick: 0.12, ao: 0, paint: ({ top }) => ({ m, s: s + 0.15 * top, glow }), skin });
  arc('arc', -78, 34, 0.88, 0.2, 'bronze', 0.7, 0.34); arc('sign', 42, 318, 0.36, 0.17, 'ink', 0.4, 0.1); S.sweep(`${name} stroke`, { pts: [at(0, 0.5, 0.12), at(0, 0.25, 0.12), at(0, 0.02, 0.12)], seg: 2, sides: 5, up: n, width: () => 0.17, thick: 0.12, ao: 0, paint: () => ({ m: 'ink', s: 0.4 }), skin });
}

/** Spurs on the flank, the chain on the hip, beads of water. */
function trimmings(S) {
  for (const [i, [q, d]] of [[[10.6, 4.4, 19.4], [1, 0.4, 0.1]], [[-10.4, 5.0, 17.4], [-1, 0.5, 0.1]], [[8.4, 7.4, 27.0], [0.7, 0.6, 0.5]]].entries()) { const c = snap(F, q); const v = unit(d); S.sweep(`flank spur ${i}`, { pts: [add(c, mul(v, -0.5)), add(c, mul(v, 0.8)), add(c, mul(v, 2.0))], seg: 3, sides: 6, up: [0, 0, 1], width: (t) => 1.1 * (1 - t ** 1.5) + 0.04, ao: 0.3, paint: ({ t, top }) => ({ m: 'stone', s: 0.6 + 0.26 * t + 0.1 * top }), skin: () => bodyW(c) }); }
  const a = add(snap(F, [9.6, -3.6, 15.4]), [0.3, -0.2, 0]); const b = add(snap(F, [9.4, 2.6, 14.0]), [0.4, 0, 0]); chain(S, 'chain', a, b, [0.9, 0, -2.4], 9, 'body', 'body', 0.7);
  const F2 = [[[-6.4, -6.4, 25.0], 0.5], [[8.6, -4.4, 26.6], 0.42], [[2.4, -7.8, 16.0], 0.45], [[9.8, 3.4, 22.0], 0.5], [[-9.0, 3.4, 26.4], 0.42], [[-3.0, 10.4, 21.4], 0.5], [[4.6, 9.6, 24.4], 0.42]];
  F2.forEach(([q, r], i) => { const c = snap(F, q); const n = F.grad(...c, 1); S.sweep(`bead ${i}`, { pts: [add(c, [0, 0, r * 2.2]), add(c, [0, 0, r * 0.7]), add(c, [0, 0, -r])].map((v) => add(snap(F, v), mul(n, 0.12))), seg: 5, sides: 6, up: n, width: (t) => r * Math.sin(Math.PI * mix(0.05, 0.82, t)) ** 1.2, ao: 0, paint: ({ side, t }) => ({ m: 'water', s: 0.6 + 0.3 * t - 0.3 * side }), skin: () => bodyW(c) }); });
}

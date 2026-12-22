// Augurvane (Dark / Flying, Corvlet's other path: the raven that sees): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a slender navy raven; a round head bristling with feathers swept up and back, three of the longest tipped in cream; a heavy
// cream beak pointing down; eyes that are slits of white light rimmed in magenta, and a third, tall and upright, open on the forehead; a pale
// strap round the neck with a gem at the throat; smooth navy shoulders over long cream blades, a grey sign drawn on each; navy legs, cream toes;
// its right wing is raised before it, and in the cream claws of that hand hangs a gold lantern with a flame in it.
// The art turns the head to the side; the model looks ahead with all three eyes.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, drape, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  navy: [[0, '#080a16'], [0.25, '#14182e'], [0.5, '#242a50'], [0.72, '#38406e'], [0.9, '#545e94'], [1, '#7c88ba']],
  cream: [[0, '#6a4a28'], [0.3, '#b88a50'], [0.6, '#eec684'], [0.85, '#ffdea4'], [1, '#fff0c8']],
  bill: [[0, '#6a4a28'], [0.3, '#b88850'], [0.6, '#ecc27e'], [0.85, '#ffdc9e'], [1, '#fff0c6']],
  strap: [[0, '#242030'], [0.5, '#504a60'], [1, '#8c86a0']],
  rune: [[0, '#6c6458'], [1, '#a0967e']],
  gold: [[0, '#4a2006'], [0.3, '#9c5010'], [0.6, '#e08a20'], [0.85, '#ffb244'], [1, '#ffdc98']],
  light: [[0, '#f07010'], [0.4, '#ffa828'], [0.75, '#ffd870'], [1, '#fff8d8']],
  glow: [[0, '#8420a8'], [0.35, '#cc58dc'], [0.65, '#f0b0f8'], [1, '#ffffff']],
  mouth: [[0, '#160a14'], [0.5, '#5c2840'], [1, '#a86078']],
  ink: [[0, '#07050c'], [1, '#241e34']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  body: [0, 0.8, 11.0], chest: [0, 0.4, 16.8], neck: [0, 0.0, 22.0], head: [0, -0.4, 25.6], hip: lr([2.8, 0.4, 10.6]), knee: lr([3.3, -1.4, 7.0]), ankle: lr([3.5, 0.4, 3.4]),
  wing: { L: [4.2, 0.4, 20.8], R: [-4.2, 0.4, 20.8] }, wing2: { L: [8.7, 0.0, 19.2], R: [-7.8, -2.6, 20.0] }, lamp: [-9.8, -8.4, 18.0], crest: [[0, 1.6, 33.4], [0, 5.0, 36.0]], tail: [0, 4.4, 10.0],
};
export const HEAD = { at: [0, -0.8, 29.2], pitch: 3, k: 2.75 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k); const headFlip = placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k);
const EYE = [1.24, -1.62, 0.24];
J.jaw = headPlace.p([0, -0.6, -0.75]);
/** The eyes' frames: x across to its left, y into the head, z up; slanted, the outer corner raised. C is the third eye, upright on the brow. */
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit([-o * 0.56, 0.84, -0.04]); const x0 = across([1, 0, 0], y); const z0 = cross(x0, y); const t = o * 17 * DEG; const x = add(mul(x0, Math.cos(t)), mul(z0, Math.sin(t))); return [s, { at: headPlace.p(add([o * EYE[0], EYE[1], EYE[2]], mul(y, -0.1))), axes: [x, y, cross(x, y)].map((a) => headPlace.n(a)) }]; }));
{ const y = unit([0, 0.72, -0.69]); EYES.C = { at: headPlace.p([0, -1.74, 1.42]), axes: [[1, 0, 0], y, cross([1, 0, 0], y)].map((a) => headPlace.n(a)) }; }
J.eye = { L: EYES.L.at, R: EYES.R.at, C: EYES.C.at };

const bodyW = skinBy([['body', ell([5.0, 4.8, 5.0], [0, 0.6, 10.6])], ['chest', ell([5.0, 4.8, 4.6], [0, 0.0, 17.4])], ['neck', cone([0, 0, 22.4], [0, -0.4, 25.4], 3.6, 3.4)]], 2.4);
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(2071); const jit = (a) => (R() * 2 - 1) * a;
  const f = body(S, jit); collar(S, f); legs(S, jit); head(S, jit); wings(S, jit); lantern(S);
  return S.finish({ aoGain: 0.6, lift: 0.16, cull: 0.003 });
}

function body(S, jit) {
  const f = field([-8.6, -8.4, 4.2], [8.6, 10.4, 27.4], 0.22); f.add(ell([5.0, 4.9, 6.0], [0, 0.6, 12.4])); f.add(ell([5.2, 4.7, 4.6], [0, 0.0, 17.6]), 2.4); f.add(cone([0, 0, 20.4], [0, -0.4, 26], 3.9, 3.4), 2.0); f.add(cone([0, 2, 11.6], [0, 6.2, 9.8], 3.4, 1.4), 2.0);
  for (const [z, r, n, L, W, flare, m0, m1] of [[8.4, 4.6, 13, 3.0, 1.35, 0.1, 0, 360], [19.0, 4.7, 7, 3.6, 1.4, 0.22, -52, 52], [16.0, 5.0, 6, 3.4, 1.4, 0.16, -38, 38], [13.0, 5.0, 5, 3.2, 1.4, 0.12, -28, 28]]) for (let i = 0; i < n; i++) {
    const a = (m1 === 360 ? (i / n) * 360 : mix(m0, m1, i / (n - 1))) * DEG + jit(0.08); const out = [Math.sin(a), -Math.cos(a), 0]; const d = unit([out[0] * flare, out[1] * flare, -1]); f.add(tuft([out[0] * r * 0.95, 0.3 + out[1] * r * 0.94, z], d, across(out, d), L * (1 + jit(0.25)), W, 2.4), 0.35);
  }
  S.surface('body', f, { tris: 3000, crease: 0.9, ao: 0.35, error: 0.03, whole: true, skin: bodyW, paint: (p, n, { cav, ridge }) => ({ m: 'navy', s: 0.54 - 0.55 * cav + 0.34 * (ridge - 0.3) + 0.14 * n[2] - 0.08 * ss(11, 6, p[2]) }) });
  for (const [row, [z, n, half, L, W]] of [[10.8, 5, 34, 5.6, 1.5], [15.0, 5, 46, 6.0, 1.6], [19.0, 5, 50, 6.0, 1.6]].entries()) for (let i = 0; i < n; i++) {   // down its back
    const a = (180 + mix(-half, half, i / (n - 1)) + jit(3)) * DEG; const p = snap(f, [Math.sin(a) * 5, 0.6 - Math.cos(a) * 5, z], 0.05); const out = f.grad(...p, 1.2); const d = unit(add(across([0, 0, -1], out), mul(out, 0.24))); feather(S, `back ${row}.${i}`, { root: p, tip: add(p, mul(d, L * (1 + jit(0.12)))), W, T: 0.24, bow: mul(out, 0.45), face: across(out, d), m: 'navy', sharp: 1.1, seg: 5, col: (t) => 0.42 + 0.3 * ss(0.05, 0.9, t), tone: jit(0.05), skin: bodyW });
  }
  return f;
}

/** The strap round its neck, a gem at the throat. */
function collar(S, f) {
  const pts = Array.from({ length: 25 }, (_, i) => { const a = (i / 22) * Math.PI * 2; return snap(f, [Math.sin(a) * 4.4, -0.2 - Math.cos(a) * 4.8, 22.0 - 1.9 * Math.max(0, Math.cos(a)) ** 1.6 + 0.5 * Math.max(0, -Math.cos(a))], 0.22); });
  const w = (p) => { const k = ss(20, 23, p[2]); return [['chest', 1 - 0.7 * k], ['neck', 0.7 * k]]; };
  S.sweep('strap', { pts, seg: 40, sides: 6, up: (t) => f.grad(...spline(pts, t)), width: () => 1.05, thick: 0.42, caps: false, whole: true, ao: 0.3, round: 0.5, paint: ({ side: x, top }) => ({ m: 'strap', s: 0.56 + 0.24 * top - 0.26 * Math.abs(x) ** 3 }), skin: w });
  const c = snap(f, [0, -6, 19.9], 0.45); const g = field(add(c, [-2, -1.4, -2.6]), add(c, [2, 1.2, 2.6]), 0.13); g.add(ell([1.2, 0.7, 1.75], c)); S.surface('gem setting', g, { tris: 220, ao: 0.1, whole: true, skin: w, paint: () => ({ m: 'glow', s: 0.12 }) });
  const e = field(add(c, [-2, -1.6, -2.6]), add(c, [2, 1.0, 2.6]), 0.12); e.add(ell([0.86, 0.6, 1.36], add(c, [0, -0.38, 0]))); S.surface('gem', e, { tris: 240, ao: 0, whole: true, colour: 1.6, skin: w, paint: (p, n) => ({ m: 'glow', s: dot(n, unit([-0.4, -0.7, 0.6])) > 0.86 ? 1 : 0.52 + 0.36 * n[2], glow: 0.3 }) });
}

function legs(S, jit) {
  const { f, c } = footOf({ top: 7.4, toes: [[-2.4, -3.3], [0, -4.2], [2.4, -3.3]], r: 0.94, shank: 0.95, hind: 2.3, claw: 1.0, bend: 0.6 });
  for (const s of SIDES) {
    const o = sideOf(s); const t = o * 12 * DEG; const place = placeAt([J.ankle[s][0], J.ankle[s][1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    S.surface(`foot ${s}`, f, { tris: 700, place, crease: 0.5, ao: 0.3, whole: true, colour: 1.0, skin: (p) => { const w = ss(5.2, 3.4, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => (p[1] < -1.5 || p[1] > 0.9 ? { m: 'cream', s: 0.76 - 0.6 * cav + 0.18 * n[2] } : { m: 'navy', s: 0.5 - 0.5 * cav + 0.2 * n[2] }) });
    S.surface(`claw ${s}`, c, { tris: 200, place, ao: 0.1, whole: true, skin: () => [[`foot${s}`, 1]], paint: () => ({ m: 'navy', s: 0.4 }) });
    const h = J.hip[s]; const k = J.knee[s]; const w2 = (p) => { const b = ss(11.6, 9.8, p[2]); const w = ss(8.4, 6.2, p[2]); return [['body', 1 - b], [`leg${s}`, b * (1 - w)], [`shin${s}`, b * w]]; };
    const th = field([Math.min(o * -0.2, o * 6.6), -4.6, 4.4], [Math.max(o * -0.2, o * 6.6), 4, 13.6], 0.2); th.add(cone(add(h, [0, 0, 0.4]), k, 2.5, 1.9)); th.add(cone(k, add(J.ankle[s], [0, -0.1, 2.6]), 1.9, 1.15), 0.7);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const out = [Math.cos(a), Math.sin(a), 0]; const d = unit([out[0] * 0.16, out[1] * 0.16, -1]); th.add(tuft([k[0] + out[0] * 1.6, k[1] + 0.4 + out[1] * 1.6, 7.6 + jit(0.4)], d, across(out, d), 2.4, 1.0, 2.0), 0.3); }
    S.surface(`thigh ${s}`, th, { tris: 700, ao: 0.4, crease: 0.7, whole: true, paint: (p, n, { cav, ridge }) => ({ m: 'navy', s: 0.52 - 0.5 * cav + 0.3 * (ridge - 0.3) + 0.12 * n[2] }), skin: w2 });
  }
}

/** A pane of light in a magenta setting, `w` by `h`; `cut` shears its top off along the brow. */
function light(S, s, E, w, h, cut = 9) {
  const at = { place: placeAt(E.at, E.axes), ao: 0, occludes: false, skin: () => [[`eye${s}`, 1]] }; const box = [[-w - 0.4, -1.8, -h - 0.4], [w + 0.4, 1.2, h + 0.4], 0.12]; const lid = (k) => rbox([5, 4, 2], [0, 0, h * cut + k + 2], 0.02);
  const put = (name, q, k, n, paint) => { const f = field(...box); f.add(q); if (cut < 1) f.sub(lid(k)); S.surface(`${name} ${s}`, f, { ...at, tris: n, paint }); };
  put('rim', ell([w, 0.65, h], [0, 0, 0]), 0, 360, () => ({ m: 'glow', s: 0.16, glow: 0.1 }));
  put('pane', ell([w * 0.8, 1.0, h * 0.8], [0, 0, 0]), -0.18 * h, 420, (p) => { const r = Math.hypot(p[0] / (w * 0.8), p[2] / (h * 0.8)); return { m: 'glow', s: mix(1, 0.62, ss(0.55, 1, r)), glow: 0.4 }; });
}

function head(S, jit) {
  const f = raptor(S, { place: headPlace, flipPlace: headFlip, skin: headW, eye: null, bill: [0.9, 0.92], tris: 1700, h: 0.07, billTris: 700, ridge: 0.7, extra: (q) => { for (const s of SIDES) { const o = sideOf(s); q.add(ell([0.8, 0.16, 0.62], [o * EYE[0], EYE[1], EYE[2]], EYES[s].axes), 0.25); } q.add(ell([0.5, 0.75, 0.16], [0, -1.7, 1.36], [[1, 0, 0], [0, 0.69, 0.72], [0, -0.72, 0.69]]), 0.3); }, paint: (p, n, { cav, ridge }) => ({ m: 'navy', s: 0.58 - 0.6 * cav + 0.24 * (ridge - 0.2) + 0.16 * n[2] }) });
  for (const s of SIDES) light(S, s, EYES[s], 2.3, 1.8, 0.42); light(S, 'C', EYES.C, 1.5, 2.15);
  if (!process.env.LOOK) for (const s of [...SIDES, 'C']) lashesOn(S, f, s);
  // feathers bristling off the crown, the cheeks and the nape; three of them long and tipped in cream
  const put = (name, [x, y, z, dx, dy, dz, L, W, tip]) => {
    const d = headPlace.n(unit([dx, dy, dz])); const r = headPlace.p([x, y, z]); const out = unit([x * 0.6, 0.15 + y * 0.2, 0.7 + z * 0.3]); const up = z > 0.6;
    feather(S, name, { root: r, tip: add(add(r, mul(d, L * (1 + jit(0.08)))), [0, 0, tip ? 0.7 : 0]), W: W * 1.15, T: 0.42, bow: headPlace.n([x * 0.2, 0.2, 0.4]), face: across(headPlace.n(out), d), m: 'navy', sharp: tip ? 1.2 : 0.95, seg: tip ? 9 : 6, tone: jit(0.04), col: (t) => (tip && t > 0.46 ? { m: 'cream', s: mix(0.4, 0.84, ss(0.46, 0.72, t)) } : 0.44 + 0.26 * ss(0.05, 0.9, t)), skin: (p, { t }) => { if (!up) return headW(); const a = ss(0.12, 0.45, t); const b = ss(0.5, 0.9, t); return [['head', 1 - a], ['crest1', a * (1 - b)], ['crest2', a * b]]; } });
  };
  for (const [i, q] of [[0.5, 0.0, 1.85, 0.26, 0.95, 0.72, 8.8, 1.6, 1], [-0.7, -0.3, 1.8, -0.42, 0.9, 0.7, 7.2, 1.45, 1], [1.2, 0.8, 1.35, 0.55, 1, 0.3, 8.4, 1.55, 1], [0, 0.5, 1.8, 0, 1, 0.5, 6.8, 1.6], [0.35, -0.8, 1.85, 0.16, 0.8, 0.8, 5.6, 1.1], [-0.35, -0.8, 1.85, -0.2, 0.8, 0.7, 5.2, 1.1], [-1.2, 0.5, 1.4, -0.6, 0.95, 0.5, 6.6, 1.4], [1.3, -0.2, 1.4, 0.65, 0.85, 0.55, 6.0, 1.3], [-0.5, 1.3, 1.5, -0.2, 1, 0.35, 7.0, 1.5], [0.6, 1.4, 1.3, 0.25, 1, 0.3, 6.8, 1.5]].entries()) put(`crest ${i}`, q);
  for (const o of [1, -1]) for (const [i, [x, y, z, dx, dy, dz, L, W]] of [[1.85, 0.0, 0.6, 0.6, 1, 0.05, 5.0, 1.35], [1.9, -0.1, -0.2, 0.6, 1, -0.25, 4.6, 1.35], [1.75, -0.1, -0.9, 0.55, 0.9, -0.55, 4.2, 1.3], [1.5, 1.2, 0.7, 0.35, 1, -0.1, 5.2, 1.4], [1.5, 1.3, -0.1, 0.3, 0.9, -0.5, 4.8, 1.4], [1.3, 1.3, -0.9, 0.25, 0.7, -0.8, 4.2, 1.4], [0.6, 1.6, 1.35, 0.15, 1, 0.05, 5.6, 1.6], [1.3, 1.1, 1.3, 0.35, 1, 0.0, 5.2, 1.5], [0.5, 1.9, 0.7, 0.1, 1, -0.2, 5.4, 1.5], [0.5, 2.0, -0.1, 0.1, 0.8, -0.65, 5.0, 1.5], [0.5, 1.9, -0.9, 0.1, 0.6, -0.9, 4.4, 1.45]].entries()) put(`mane ${o}.${i}`, [o * x * 0.9, y, z, o * dx, dy, dz, L, W]);
}
/** The shut and the happy eye: lines of light on the lid. */
function lashesOn(S, f, s) {
  const E = EYES[s]; const inv = (p) => { const q = mul(sub(p, HEAD.at), 1 / HEAD.k); return HB.map((a) => dot(a, q)); }; const C3 = s === 'C'; const P = (x, z) => headPlace.p(snap(f, inv(placeAt(E.at, E.axes).p([x, -0.4, z])), 0.03));
  for (const [name, z] of [['shut', (x) => -0.5 * (1 - x * x) - 0.15], ['happy', (x) => 0.7 * (1 - x * x) - 0.5]]) S.sweep(`${name} ${s}`, { pts: [-1, -0.55, 0, 0.55, 1].map((x) => (C3 ? P((name === 'happy' ? 0.3 : 0) * (1 - x * x), x * 1.5) : P(x * 1.6, z(x)))), seg: 12, sides: 6, up: mul(E.axes[1], -1), width: (t) => 0.24 * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: 0.16, ao: 0, occludes: false, paint: () => ({ m: 'glow', s: 0.42, glow: 0.2 }), skin: () => [[`${name}${s}`, 1]] });
}

function wings(S, jit) {
  const blade = (t) => (t < 0.24 ? { m: 'navy', s: 0.5 } : t < 0.32 ? { m: 'strap', s: 0.72 } : { m: 'cream', s: 0.6 + 0.26 * ss(0.32, 0.6, t) }); const navy = (t) => 0.46 + 0.26 * ss(0.05, 0.95, t);
  wingsOf(S, {
    jit, arm: [[2.8, 0.6, 20.2], [5.0, 0.4, 22.0], [7.4, 0.2, 21.0], [8.9, 0.0, 19.0], [9.9, 0.0, 16.8], [10.4, 0.0, 14.8]], armR: [2.3, 2.5, 2.3, 1.9, 1.4, 0.3], armT: [2.2, 2.3, 2.0, 1.6, 1.0, 0.2], split: [0.38, 0.62], face: [-0.4, -1, 0.05], seg: 10,
    armPaint: ({ top }) => ({ m: 'navy', s: 0.56 + 0.14 * top }),
    tips: [[18.6, -0.4, 12.0], [19.4, 0.2, 7.4], [17.0, 1.0, 3.8], [13.2, 1.8, 3.6], [10.2, 2.8, 5.8], [7.8, 3.6, 8.4]],
    // the right wing is raised before it: the forearm comes forward, the blades hang from it
    right: { arm: [[2.8, 0.6, 20.2], [4.8, 0.2, 22.0], [6.8, -1.2, 21.4], [8.2, -3.4, 20.0], [9.2, -5.6, 19.2], [9.7, -7.4, 18.9]], tips: [[13.0, -4.6, 8.8], [13.4, -2.6, 5.6], [12.2, -0.4, 4.0], [10.4, 1.4, 5.0], [8.8, 2.8, 6.8], [7.4, 3.6, 9.0]], F: [-1, -0.7, 0.05] },
    flight: () => ({ W: 2.6, sharp: 1.25, T: 0.26, col: blade }), mark: (q) => rune(S, q),
    rows: [
      { y: -1, n: 7, len: 0.36, W: 2.1, m: 'navy', col: navy, off: 0.8, short: 1, sharp: 1.1 }, { y: -1, n: 7, len: 0.22, W: 2.0, m: 'navy', col: (t) => navy(t) + 0.05, off: 1.2, short: 1.1, sharp: 1.1 },
      { y: 1, n: 7, len: 0.4, W: 2.1, m: 'navy', col: navy, off: 0.8, short: 1, sharp: 1.1 }, { y: 1, n: 7, len: 0.3, W: 2.0, m: 'navy', col: (t) => navy(t) + 0.04, off: 1.25, short: 1.1, sharp: 1.1 }, { y: 1, n: 6, len: 0.15, W: 2.0, m: 'navy', col: (t) => navy(t) + 0.08, off: 1.6, short: 1.2, sharp: 1.1 },
    ],
  });
  // the claws of the lantern hand
  const c = field([-12.4, -10.6, 16.4], [-7.4, -4.8, 21.6], 0.14); for (const [x, y] of [[-10.7, -8.4], [-9.8, -9.0], [-8.9, -8.6], [-10.2, -6.6]]) { c.add(cone([-9.6, -7.0, 19.2], [x, y, 19.4], 0.75, 0.55), 0.3); c.add(cone([x, y, 19.4], [x * 0.98 - 0.1, y - 0.3 * (y < -7 ? 1 : -1), 18.0], 0.55, 0.2), 0.15); }
  S.surface('hand', c, { tris: 460, crease: 0.4, ao: 0.3, whole: true, skin: () => [['wing2R', 1]], paint: (p, n, { cav }) => ({ m: 'cream', s: 0.74 - 0.6 * cav + 0.18 * n[2] }) });
}
/** The sign on a blade: an eye, a bar or a ring, on both its faces. */
function rune(S, { s, i, face, d, at, skin }) {
  const c = at(0.68); const b = unit(cross(d, face)); const k = i % 3; const shape = k === 0 ? [[0, 1.0], [0.62, 0], [0, -1.0], [-0.62, 0]] : k === 1 ? [[-0.25, 0.9], [0.25, 0.3], [-0.2, -0.2], [0.25, -0.9]] : [[0, 0.75], [0.6, 0.3], [0.5, -0.5], [0, -0.75], [-0.5, -0.5], [-0.6, 0.3]]; const closed = k !== 1;
  for (const e of [1, -1]) { const P = shape.map(([x, z]) => add(c, add(add(mul(b, x * 0.95), mul(d, -z * 1.0)), mul(across(face, d), e * 0.24)))); const pts = closed ? [...P, P[0], P[1]] : P; S.sweep(`rune ${s}.${i}.${e}`, { pts: closed ? pts.slice(0, -1) : pts, seg: closed ? 12 : 7, sides: 3, up: mul(face, e), width: () => 0.16, thick: 0.08, caps: false, ao: 0, occludes: false, paint: () => ({ m: 'rune', s: 0.4 }), skin }); }
}

/** The lantern: ring, cap, a glass with a flame in it behind four bars, a foot. */
function lantern(S) {
  const [x, y, z] = J.lamp; const skin = () => [['lamp', 1]]; const V = (dz) => [x, y, z + dz];
  const lathe = (name, prof, m, paint, sides = 14, o = {}) => S.sweep(name, { pts: prof.map(([dz]) => V(dz)), seg: prof.length * 3, sides, up: [0, -1, 0], width: (t) => spline1(prof.map((q) => q[1]), t), thick: (t) => spline1(prof.map((q) => q[1]), t), whole: true, ao: 0.25, paint: paint ?? (({ t, a }) => ({ m, s: 0.6 + 0.22 * Math.cos(a + 2.2) - 0.2 * Math.abs(Math.sin(t * 9)) })), skin, ...o });
  const ring = Array.from({ length: 17 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return add(V(-0.3), [1.35 * Math.sin(a), 0, 1.5 * Math.cos(a)]); }); S.sweep('lamp ring', { pts: ring, seg: 24, sides: 6, up: [0, -1, 0], width: () => 0.26, thick: 0.26, caps: false, whole: true, ao: 0.1, paint: ({ top }) => ({ m: 'gold', s: 0.62 + 0.24 * top }), skin });
  lathe('lamp cap', [[-1.6, 0.5], [-2.2, 0.75], [-2.7, 1.0], [-3.1, 2.1], [-3.6, 2.75], [-4.1, 2.6], [-4.4, 2.0]], 'gold'); lathe('lamp foot', [[-9.0, 1.9], [-9.4, 2.4], [-9.9, 2.6], [-10.5, 2.75], [-10.9, 2.5]], 'gold');
  lathe('lamp glass', [[-4.2, 1.7], [-5.2, 2.05], [-6.6, 2.2], [-8.0, 2.05], [-9.1, 1.7]], 'light', ({ a, t }) => { const q = Math.hypot(Math.cos(a) * 1.1, (t - 0.55) * 2.0); return { m: 'light', s: (Math.sin(a) > 0 ? 0.96 : 0.9) - 0.6 * ss(0.2, 1.1, Math.abs(Math.cos(a) * Math.sin(a)) * 0.6 + q * 0.7), glow: 0.42 }; }, 16);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52; const r = [Math.sin(a), -Math.cos(a), 0]; S.sweep(`lamp bar ${i}`, { pts: [[-4.1, 2.1], [-5.4, 2.42], [-6.6, 2.52], [-7.8, 2.42], [-9.2, 2.1]].map(([dz, k]) => add(V(dz), mul(r, k))), seg: 6, sides: 5, up: r, width: () => 0.2, thick: 0.18, caps: false, whole: true, ao: 0.1, paint: ({ top }) => ({ m: 'gold', s: 0.55 + 0.25 * top }), skin }); }
}
/** The eyes' axes on a raptor's head: the outer corner raised by `up`, turned round to the side of the head. */
function tiltEye(up = 0.3) { const x = unit([0.7, 0.62, up]); const y = across([0.62, -0.78, -0.02], x); return [x, y, cross(x, y)]; }
/**
 * A raptor's head in its own frame (the face along -Y, about 2 units of skull) : the skull under heavy brows, a hooked bill that is a skin of its
 * own, a jaw that drops with a throat behind it, and slanted eyes in layers (a dark rim, the iris, a pupil) that flatten to a lash line.
 */
function raptor(S, { place, flipPlace, paint, eye, skin, bill = [1, 1], tris = 1900, brow = 1, ridge: G = 1, extra = null, h = 0.1, billTris = 560 }) {
  const at = { place, whole: true, skin }; const M = both; const f = field([-3, -4.4, -3.2], [3, 3.2, 3], 0.12); const [bl, bw] = bill;
  f.add(ell([1.95, 2.2, 1.8], [0, 0, 0.15])); f.add(cone([0, 0.2, -0.8], [0, 0.6, -2.2], 1.75, 1.85), 0.8); f.add(cone([0, -1.2, -0.05], [0, -2.1, -0.1], 1.25, 0.95), 0.5);
  f.add(M(cone([0.35, -2.25, 0.72], [1.55, -1.5, 1.12 + 0.1 * brow], 0.34 * G, 0.46 * G)), 0.22); f.add(M(cone([1.55, -1.5, 1.12 + 0.1 * brow], [2.1, -0.1, 1.55], 0.46 * G, 0.2)), 0.3); f.add(M(ell([0.75, 1.1, 0.8], [1.3, -0.9, -0.6])), 0.5); if (eye) f.add(M(ell([0.85, 0.34, 0.5], EYE, tiltEye())), 0.2); extra?.(f);
  S.surface('head', f, { ...at, tris, crease: 0.45, error: 0.02, colour: 1.1, paint });
  const b = field([-1.6, -5.4, -2.4], [1.6, -0.8, 1.4], h); const y = (v) => -1.5 + (v + 1.5) * bl;
  // one taper from the brow to the hook, the edge cut in under it only as far as the tip hangs over
  b.add(cone([0, -1.3, 0.0], [0, y(-2.5), 0.06], 0.98 * bw, 0.84 * bw)); b.add(cone([0, y(-2.5), 0.06], [0, y(-3.3), -0.26], 0.84 * bw, 0.62 * bw), 0.35); b.add(cone([0, y(-3.3), -0.26], [0, y(-3.75), -0.82], 0.62 * bw, 0.36 * bw), 0.3); b.add(cone([0, y(-3.75), -0.82], [0, y(-3.78), -1.28], 0.36 * bw, 0.1), 0.2);
  b.sub(rbox([3, 2.0, 0.5], [0, y(-3.1) + 2.0, -1.0], 0.12), 0.18); b.sub(M(ell([0.12, 0.24, 0.1], [0.62 * bw, y(-2.4), 0.4])), 0.08);
  S.surface('bill', b, { ...at, tris: billTris, crease: 0.4, ao: 0.3, paint: (p, n, { cav }) => (n[2] < -0.5 && p[1] > y(-3.3) ? { m: 'mouth', s: 0.3 } : { m: 'bill', s: 0.66 - 0.7 * cav + 0.26 * n[2] - 0.3 * ss(y(-3.1), y(-3.9), p[1]) + 0.12 * ss(-2.2, -1.9, p[1]) }) });
  const j = field([-1.4, -4.4, -2.2], [1.4, 0.4, 0.1], 0.1); j.add(cone([0, -0.9, -0.85], [0, y(-3.05), -0.85], 0.82 * bw, 0.3)); j.sub(cone([-2, -1.6, -0.05], [2, y(-2.4), -0.05], 0.55, 0.5), 0.06); j.sub(rbox([3, 4, 0.5], [0, -2, 0.0], 0.05), 0.05);
  S.surface('bill low', j, { place, whole: true, skin: () => [['jaw', 1]], tris: 300, ao: 0.3, paint: (p, n) => (n[2] > 0.5 ? { m: 'mouth', s: 0.55 } : { m: 'bill', s: 0.42 + 0.2 * n[2] }) });
  const t = field([-1.4, -2.6, -1.8], [1.4, 0.2, 0.2], 0.14); t.add(ell([0.8 * bw, 1.0, 0.62], [0, -1.3, -0.8])); S.surface('throat', t, { place, whole: true, ao: 0, tris: 140, skin: () => [['head', 0.5], ['jaw', 0.5]], paint: () => ({ m: 'mouth', s: 0.2 }) });
  if (eye) for (const s of SIDES) {
    const A = tiltEye(); const q = { place: placeAt((s === 'L' ? place : flipPlace).p(EYE), A.map((a) => (s === 'L' ? place : flipPlace).n(a)), (eye.k ?? 1.3) / 1.3), ao: 0, occludes: false, skin: () => [[`eye${s}`, 1]] }; const k = 1.3; const box = [[-1.6, -0.9, -1.1], [1.6, 0.9, 1.1], 0.07];
    const a = field(...box); a.add(ell([0.98 * k, 0.4 * k, 0.56 * k], [0, 0, 0])); if (eye.pupil) a.add(ell([0.14 * k, 0.16 * k, 0.3 * k], [eye.pupil, -0.46 * k, 0])); S.surface(`rim ${s}`, a, { ...q, tris: 200, paint: () => ({ m: 'ink', s: 0.15 }) });
    const i = field(...box); i.add(ell([0.8 * k, 0.56 * k, 0.4 * k], [0, 0, 0])); S.surface(`iris ${s}`, i, { ...q, tris: 200, colour: 1.6, paint: (p) => eye.paint(p[0] / (0.8 * k), p[2] / (0.4 * k)) });
  }
  return f;
}
/**
 * A feathered wing on both sides: `arm` its spline (left side), `tips` the flight feathers' ends from the hand to the armpit, `rows` of coverts { y, n, len, W,
 * m, col } laid over them (y < 0 on the face, > 0 on the back; `len` the share of the flight feather they cover). flight(i) gives { m, col, W, sharp }.
 */
function wingsOf(S, { arm, armR, armT, tips, rows, flight, jit, armPaint, face: F = [0.12, -1, 0.02], right = {}, mark = null, u0 = 0.99, u1 = 0.12, split = [0.42, 0.72], seg = 8 }) {
  for (const s of SIDES) {
    const L = s === 'R' ? { arm, tips, F, ...right } : { arm, tips, F };
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const face = unit([o * L.F[0], L.F[1], L.F[2]]); const A = (u) => X(spline(L.arm, u)); const N = L.tips.length;
    const rig = (u) => { const b = ss(0.1, 0, u); const k = ss(split[0], split[1], u); return [['chest', b], [`wing${s}`, (1 - b) * (1 - k)], [`wing2${s}`, (1 - b) * k]]; };
    S.sweep(`wing arm ${s}`, { pts: L.arm.map(X), seg: 18, sides: 9, up: face, width: (t) => spline1(armR, t), thick: (t) => spline1(armT, t), whole: true, ao: 0.35, bump: (t, a) => 0.06 * Math.abs(Math.sin(t * 40 + a * 2)), paint: (q) => armPaint({ ...q, side: q.side * o }), skin: (p, { t }) => rig(t) });
    const uAt = (v) => mix(u0, u1, v ** 0.9); const tipAt = (v) => { const k = v * (N - 1); const a = Math.floor(k); return lerp3(X(L.tips[a]), X(L.tips[Math.min(N - 1, a + 1)]), k - a); };
    for (let i = 0; i < N; i++) {
      const v = i / (N - 1); const u = uAt(v); const root = A(u); const tip = add(tipAt(v), [jit(0.2), 0, jit(0.2)]); const d = unit(sub(tip, root)); const side = cross(face, d); const q = flight(i, v);
      const r0 = add(root, [0, 0.3 + 0.05 * i, 0]); const bow = add(mul(side, o * -0.5 * (1 - v * 1.4)), [0, 0.45, 0]); mark?.({ s, i, face, d, at: (t) => add(lerp3(r0, tip, t), mul(bow, 0.95 * Math.sin(Math.PI * Math.min(1, t * 1.02)))), skin: () => rig(Math.max(0.14, u)) });
      feather(S, `flight ${s}.${i}`, { root: r0, tip, W: 1.35, bow, face, seg, tone: jit(0.03), sharp: 1.7, skin: () => rig(Math.max(0.14, u)), ...q });
    }
    rows.forEach(({ y, n, len, W, m, col, from = 0, to = 1, off = 0.6, sharp = 2.4, short = 0.72 }, row) => { for (let i = 0; i < n; i++) {
      const v = mix(from, to, i / (n - 1)); const u = Math.min(0.95, uAt(v)); const root = A(u); const tip = lerp3(root, tipAt(v), len * (1 + jit(0.05)) * mix(short, 1, ss(0, 0.4, v)));
      feather(S, `covert ${s}.${row}.${i}`, { root: add(root, [0, y * off * 0.8, 0]), tip: add(tip, [0, y * off * 0.62, 0]), W, bow: [0, y * off * 0.4, 0], face: mul(face, -y), m, col, seg: 5, sharp, tone: jit(0.04) - 0.05 * (i % 2), skin: () => rig(Math.max(0.12, u)) });
    } });
  }
}
/** One feather: a flat blade with a quill, `root` to `tip`, bowed by `bow`, its face towards `face`. col(t, x, top) is its place on the ramp, or { m, s }. A `sharp` below 2 draws out its tip. */
function feather(S, name, { root, tip, W, bow = [0, 0, 0], face, skin, m = 'quill', col, seg = 7, T = 0.16, sharp = 2.6, tone = 0, ao = 0.5, sides = 6, whole = false }) {
  const mid = add(lerp3(root, tip, 0.5), bow);
  S.sweep(name, {
    pts: [root, add(lerp3(root, tip, 0.25), mul(bow, 0.75)), mid, add(lerp3(root, tip, 0.76), mul(bow, 0.7)), tip], seg, sides, up: face, round: 0.25, caps: false, ease: (u) => 1 - (1 - u) ** 1.25, ao, whole,
    width: (t) => W * (0.34 + 0.66 * ss(0, 0.45, t)) * ((1 - t ** (sharp * 1.6)) ** 0.62 + 0.01), thick: (t) => T * (1.3 - 0.8 * t) * ((1 - t ** 6) + 0.05),
    paint: ({ t, side: x, top }) => { const c = col(t, x, top); const q = typeof c === 'number' ? { m, s: c } : { m, ...c }; return { ...q, s: q.s + tone - 0.2 * Math.abs(x) ** 4 + 0.07 * ss(0.3, 0, Math.abs(x)) - (top < 0 ? 0.03 : 0) }; }, skin,
  });
}
/** A bird's foot in its own frame, the ground at z = 0, toes towards -Y: { shank, toes: [[x, y], …], r, hind, claw }. Returns the fields of the skin and the claws. */
function footOf({ top = 5, toes = [[-1.9, -3.4], [0, -4.0], [1.9, -3.4]], r = 0.6, shank = 0.7, hind = 1.6, claw = 1, bend = 0.4 }) {
  const f = field([-4, -7, -0.6], [4, 4.5, top + 1.4], 0.14); const c = field([-4.4, -8, -0.5], [4.4, 5, 2], 0.11); const z = r * 0.92;
  f.add(cone([0, 0, top], [0, -0.3, r * 1.6], shank, shank * 0.9)); f.add(ell([r * 1.7, r * 1.7, r * 1.15], [0, -0.7, z * 1.1]), 0.5);
  for (const [x, y] of [...toes, ...(hind ? [[0, hind]] : [])]) {
    const m = [x * 0.62, y * 0.55, z + (y < 0 ? bend : 0)]; f.add(cone([x * 0.15, y < 0 ? -0.6 : 0, z * 1.1], m, r * 0.95, r * 0.86), 0.25); f.add(cone(m, [x, y, z * 0.9], r * 0.88, r * 0.78), 0.12);
    if (claw) { const d = unit([x, y, 0]); const a = add([x, y, z], mul(d, r * 0.3)); const b = add(a, add(mul(d, claw * 0.7), [0, 0, 0.12])); c.add(cone(a, b, r * 0.62, r * 0.42), 0.1); c.add(cone(b, add(b, add(mul(d, claw * 0.55), [0, 0, 0.06 - b[2]])), r * 0.42, 0.05), 0.1); }
  }
  f.warp([-4, -7, 0.4], [4, 4, top], (x, y, q) => 0.045 * Math.sin((q > r * 2 ? q : y) * 7));
  return { f, c };
}
/** A flat lock of down to grow out of a field: `at` on the skin, along `d`, its broad side facing `out`, `L` long and 2 `W` wide at the root. */
function tuft(at, d, out, L, W, k = 1.9) {
  const t = unit(d); const n = across(out, t); const a = cross(t, n); const tip = add(at, mul(t, L));
  return {
    lo: at.map((v, i) => Math.min(v, tip[i]) - W), hi: at.map((v, i) => Math.max(v, tip[i]) + W),
    d: (x, y, z) => { const q = [x - at[0], y - at[1], z - at[2]]; const u = dot(q, t); const r = Math.hypot(dot(q, a), dot(q, n) * k); return (u < 0 ? Math.hypot(r, u) - W : u > L ? Math.hypot(r, u - L) : r - W * (1 - u / L) ** 0.85) * 0.62; },
  };
}

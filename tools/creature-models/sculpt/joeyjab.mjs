// Joeyjab (Fighting, a young kangaroo who has already joined a gym): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a slim joey the colour of caramel, a big round head on a pear of a body; tall leaf ears lined with cream; a white headband knotted over its left ear, two short flaring ends; big determined eyes, black
// with a white corner and a glint, under a straight upper lid; a black nose on a short cream muzzle, half a smile; a cream front from the throat to the crotch; huge red boxing gloves with white cuffs, the
// right one out by the chin, the left one before the chest; heavy haunches, thin shins, long feet with three cream toes; a thick tail that sweeps round to its left and turns up, cream underneath.
// The stance is the game's: facing -Y, bouncing on both feet, gloves up.
//
// The head, the ears, the feet and the tail are shared: Roobrawler grows out of them (`rooHead`, `dressRoo`, `rooEar`, `rooLeg`, `rooTail`).
import { DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, sideOf, skinBy, snap } from './lib/kit.mjs';
import { patch } from './lib/skin.mjs';
import { eyeFrame, glassEye, headFrame, openMouth } from './shiveruff.mjs';
import { lashes, layEye, roundEar } from './tuskling.mjs';

export const RAMPS = {
  fur: [[0, '#4e1e08'], [0.2, '#823c12'], [0.42, '#b86020'], [0.64, '#de8532'], [0.84, '#f0a04e'], [1, '#fcc484']],
  cream: [[0, '#a8683a'], [0.25, '#d6985a'], [0.5, '#f8c486'], [0.75, '#ffdaa0'], [1, '#ffeccc']],
  red: [[0, '#4c0806'], [0.22, '#8a120c'], [0.45, '#c0241a'], [0.68, '#e03a26'], [0.86, '#f25c40'], [1, '#ffa890']],
  cloth: [[0, '#8a7c70'], [0.3, '#b8aca0'], [0.6, '#e4dcd0'], [0.85, '#faf6ee'], [1, '#ffffff']],
  ink: [[0, '#08080c'], [0.6, '#22242e'], [1, '#6a6e80']],
  white: [[0, '#a8b0c0'], [0.5, '#eceff4'], [1, '#ffffff']],
  mouth: [[0, '#5a0e14'], [0.5, '#b42c30'], [1, '#f07868']],
  tongue: [[0, '#b43c44'], [0.6, '#f47c74'], [1, '#ffb0a4']],
};

// ---- what makes a kangaroo --------------------------------------------------------------------------------------------

/** Fur painted off the field: one warm tone, a shade darker in the folds and under. */
export const furOf = (hi = 0.7, m = 'fur', deep = 0.55) => (p, n, { cav, ridge }) => ({ m, s: hi - deep * cav + 0.14 * (ridge - 0.26) + 0.12 * n[2] - 0.16 * ss(-0.1, -0.9, n[2]) });
/** A head field seen from the world: what `layEye` and `lashes` press things on. */
export const worldOf = (f, H, k) => ({ at: (...p) => f.at(...H.back(p)) * k, grad: (x, y, z, e) => H.n(f.grad(...H.back([x, y, z]), e ? e / k : undefined)) });
/**
 * The head in its own frame: a round skull, a short muzzle with the mouth sculpted open, the eyes' frames. `brow` a ridge over them, `long` stretches the muzzle, `eye` where they sit.
 */
export function rooHead({ at, k = 2, pitch = 0, brow = 0, long = 0, skull = [3.0, 2.75, 2.9], eye = [1.42, 0.1], tilt = 6, er = [1.0, 1.25], open = 22, smirk = 0 }) {
  const H = headFrame({ at, pitch, k }); const f = field([-4.2, -5.2 - long, -4.0], [4.2, 3.8, 4.0], 0.115); const ly = -3.4 - long; const lip = (x, y) => -1.62 + 0.24 * Math.min(1.3, Math.abs(x)) ** 2 + smirk * ss(0.2, 1.1, x) - 0.03 * (y + 3);
  f.add(ell(skull, [0, 0.3, 0.35])); f.add(both(ell([1.5, 1.6, 1.35], [1.45, -0.8, -0.95])), 1.1); f.add(cone([0, -1.5, -0.9], [0, ly + 0.3, -1.3], 1.65, 0.98), 0.9); f.add(both(ell([0.6, 0.62, 0.5], [0.42, ly - 0.1, -1.3])), 0.35); f.add(ell([0.72, 0.8, 0.5], [0, ly + 0.45, -2.05]), 0.4);
  if (brow) f.add(both(cone([0.45, -2.45, 0.95], [1.95, -1.75, 1.42], 0.28 * brow, 0.2 * brow)), 0.6);
  const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(f, H, k, sideOf(s), eye, { sink: 0, tilt, flat: 0.2, side: 0.72 })]));
  for (const s of SIDES) f.add(ell([er[0], 0.2, er[1]], EYES[s].local.at, EYES[s].local.axes), 0.35);
  const JAW = { hinge: [-1.0, -1.45], open }; const mouth = openMouth(f, { ...JAW, lip, w: 1.05, yc: -2.35 - long * 0.4, yb: -2.0 - long * 0.4, dome: [0.32, 0.34], wall: 0.24 });
  return { H, k, f, lip, EYES, JAW, mouth, ly, er, long, solid: worldOf(mouth.F0, H, k) };
}
/** Everything on that head: the skin, the cream of the muzzle with a clean edge, nose, smile, tongue, the eyes under a straight lid (`lid(x)`), lashes. */
export function dressRoo(S, F, { tris = 2700, tone = 0.72, r, lid, iris = [1.28, 1.85], glint = 1, layers = null, teeth = [], noseR = [0.62, 0.36, 0.42] }) {
  const { H, k, f, mouth: M, lip, EYES, ly } = F; const only = (j) => () => [[j, 1]]; const W = (p) => M.weights(H.back(p)); const paint = furOf(tone, 'fur', 0.3);
  const muzzle = (p) => { const x = Math.abs(p[0]); return Math.max(Math.hypot(x / 1.75, (p[2] + 2.05) / 1.35) - 1, (p[1] + 1.35) * 0.6) * 0.9; };   // the cream: lips, chin and half the cheeks
  S.surface('head', f, { place: H, tris, crease: 0.8, ao: 0.16, colour: 1.3, error: 0.02, whole: true, skin: W, paint: (p, n, q) => M.inside(p) ?? (muzzle(p) < 0.02 ? { m: 'cream', s: 0.74 - 0.3 * q.cav + 0.1 * n[2] } : paint(p, n, q)) });
  patch(S, 'muzzle', f, [-2.4, -4.8 - F.long, -3.6], [2.4, 0.2, 0.4], muzzle, { h: 0.095, th: 0.07, tris: 900, place: H, ao: 0.2, whole: true, skin: W, paint: (p, n, { cav }) => M.inside(p) ?? ({ m: 'cream', s: 0.76 - 0.3 * cav + 0.1 * n[2] - 0.14 * ss(-0.1, -0.9, n[2]) }) });
  M.fill(S, H, k, { tongueAt: [0, ly + 0.7, lip(0, ly) - 0.27], tongueR: [0.52, 0.8, 0.15], teeth, lip });
  M.nose(S, H, { at: [0, ly - 0.5, -0.78], r: noseR });
  const at = (x, z) => M.front(x, z); decal(S, 'philtrum', M.F0, { pts: [[0, -1.1], [0, -1.35], [0, lip(0, ly)]].map(([x, z]) => at(x, z)), w: 0.05, seg: 4, across: 1, m: 'ink', s: 0.4, lift: 0.1, ao: 0, place: H, skin: only('head') });
  for (const o of [1, -1]) decal(S, `smile ${o}`, M.F0, { pts: [0.02, 0.3, 0.6, 0.86, 1.02].map((x) => at(x * o, lip(x * o, ly) + 0.03)), w: (t) => 0.065 * (0.5 + 0.5 * Math.sin(Math.PI * t) ** 0.7), seg: 10, across: 1, m: 'ink', s: 0.4, lift: 0.1, ao: 0, place: H, skin: only('head') });
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const v0 = S.M.pos.length / 3;
    glassEye(S, `eye ${s}`, E, o, { r, depth: 0.4, k: 0.92, joint: `eye${s}`, rim: { m: 'ink', s: 0.1 }, lid, layers: layers?.(o) ?? [{ at: [0, 0], r, m: 'white', s: 0.95, glow: 0.05 }, { at: [-0.55 * o, -0.15], r: iris, m: 'ink', s: (x, z) => 0.1 + 0.35 * ss(-0.6, -1.7, z) }, { at: [-0.75 * o, 0.42], r: [0.5 * glint, 0.58 * glint], m: 'white', s: 1, glow: 0.3 }, { at: [-0.1 * o, -0.95], r: [0.24, 0.28], m: 'white', s: 0.8, glow: 0.1 }] });
    layEye(S, v0, E, F.solid, 1, 0.04); lashes(S, s, E, F.solid, r[0] * 0.82, { th: 0.32, low: -0.25 });
  }
}
/** The tall ear, a leaf with a cream hollow; `lean` how far it stands out. */
export const rooEar = (S, s, { root, w = 2.35, h = 10, lean = 0.36, back = 0.1, tris = 640, tip = 1.3 }) => { const L = h * 0.47; const d = mul(unit([lean, back, 0.93]), L); roundEar(S, s, { root, out: d, face: [0.55, -1, 0.05], r: [w, h * 0.53], tone: 0.7, inner: 'cream', innerTone: 0.6, lining: true, thick: 0.75, tris, locks: (e) => e.add(cone([0.2 * sideOf(s), -0.1, h * 0.82], [0.35 * sideOf(s), -0.1, h + tip * 0.4], 1.1, 0.35), 1.2) }); };
/** A kangaroo's hind leg off the hip: the haunch a great ball round the pivot, a thin shin, a long foot; cream over the toes with a clean edge. `k` scales it, `claws` its toes' nails. */
export function rooLeg(S, s, L, { k = 1, haunch = [3.0, 4.2, 4.5], seat = 0.36, turn = 7, tris = 1500, tone = 0.7, muscle = null, claws = 0, foot = 4.2, cap = 0.42 }) {
  const o = sideOf(s); const { hip, knee, ankle } = L; const t = o * turn * DEG; const X = [Math.cos(t), Math.sin(t), 0]; const Y = [-Math.sin(t), Math.cos(t), 0]; const a = [ankle[0], ankle[1], 0]; const at = (x, y, z) => add(a, add(add(mul(X, x * k), mul(Y, y * k)), [0, 0, z * k])); const B = [X, Y, [0, 0, 1]];
  const all = [hip, knee, ankle, at(0, -foot - 1.6, 0)]; const m0 = Math.max(...haunch) + 1; const lo = [0, 1, 2].map((i) => (i === 2 ? -0.7 : Math.min(...all.map((p) => p[i])) - m0)); const hi = [0, 1, 2].map((i) => Math.max(...all.map((p) => p[i])) + m0); const f = field(lo, hi, 0.21);
  const mid = lerp3(hip, knee, seat); const ax = unit(sub(knee, hip)); const S0 = across([1, 0, 0], ax); f.add(ell(haunch.map((v) => v * k), mid, [S0, cross(ax, S0), ax])); f.add(cone(lerp3(hip, knee, 0.5), knee, 2.7 * k, 2.05 * k), 1.6); f.add(cone(knee, ankle, 1.95 * k, 1.35 * k), 0.8); muscle?.(f);
  f.add(ell([1.45 * k, 1.5 * k, 1.4 * k], add(ankle, [0, 0.5 * k, -0.4])), 0.6); f.add(cone(at(0, 0.3, 1.5), at(0, -foot + 0.4, 1.35), 1.45 * k, 1.75 * k), 0.8); for (const x of [-1.25, 0, 1.25]) f.add(ell([0.82 * k, 1.35 * k, 1.05 * k], at(x, -foot - 0.35 + 0.22 * x * x, 1.05), B), 0.16); f.sub(rbox([20, 20, 3], [a[0], a[1], -3], 0.05), 0.25);
  const near = skinBy([[`leg${s}`, cone(hip, knee, 3.4 * k, 2.2 * k)], [`shin${s}`, cone(knee, add(ankle, [0, 0, 0.5]), 1.9 * k, 1.3 * k)], [`foot${s}`, cone(at(0, 0.6, 1.1), at(0, -foot, 1.1), 1.5 * k, 1.8 * k)]], 1.6 * k);
  const toe = (p) => { const l = dot(sub(p, a), Y) / k; const side = dot(sub(p, a), X); return (l + foot * cap + 0.28 * Math.sin(side * 2.6 + 1)) * 0.9; };
  S.surface(`leg ${s}`, f, { tris, crease: 0.8, ao: 0.3, colour: 1.0, error: 0.03, whole: true, skin: near, paint: (p, n, q) => (toe(p) < 0.1 && p[2] < 4 * k ? { m: 'cream', s: 0.7 - 0.6 * q.cav + 0.1 * n[2] } : furOf(tone, 'fur', 0.25)(p, n, q)) });
  patch(S, `toes ${s}`, f, sub(at(0, -foot * 0.75, 0), [4.4 * k, 4.2 * k, 0.7]), add(at(0, -foot * 0.75, 0), [4.4 * k, 4.2 * k, 4.2 * k]), (p) => Math.max(toe(p), p[2] - 4 * k), { h: 0.19, tris: 360, whole: true, skin: near, paint: (p, n, { cav }) => ({ m: 'cream', s: 0.76 - 0.75 * cav + 0.12 * n[2] - 0.12 * ss(1, 0, p[2]) }) });
  if (claws) for (const x of [-1.25, 0, 1.25]) { const y = -foot - 1.3 + 0.22 * x * x; S.sweep(`claw ${s}${x}`, { pts: [at(x, y + 0.5, 1.25), at(x * 1.04, y - 0.5, 1.15), at(x * 1.06, y - 1.2, 0.25)], seg: 4, sides: 6, up: [0, 0, 1], caps: false, whole: true, ao: 0.1, width: (u) => 0.5 * claws * k * (1 - u ** 1.7) + 0.03, paint: ({ t: u, n }) => ({ m: 'cream', s: 0.6 + 0.2 * n[2] + 0.2 * u }), skin: () => [[`foot${s}`, 1]] }); }
  return { f, at };
}
/** The tail: thick at the root, round to the left and up, cream along its underside; `n` joints tail1… off the body. */
export function rooTail(S, pts, r, { n = 4, seg = 30, sides = 16, up, own = null, tone = 0.72, tuft = 0 }) {
  S.sweep('tail', { pts, seg, sides, up, whole: true, ao: 0.4, width: (t) => spline1(r, t), thick: (t) => spline1(r, t) * 0.96, paint: (q) => own?.(q) ?? (q.top < -0.7 && q.t < 0.78 ? { m: 'cream', s: 0.62 + 0.14 * q.n[2] - 0.1 * ss(0.3, 0, q.t) } : { m: 'fur', s: tone + 0.14 * q.n[2] - 0.12 * ss(-0.1, -0.9, q.n[2]) + 0.06 * q.t }), skin: (p, { t }) => chainW('tail', n, 'body', t) });
  if (tuft) { const e = spline(pts, 0.94); const d = unit(sub(spline(pts, 1), spline(pts, 0.9))); for (const [i, a] of [0, 2.1, 4.2].entries()) { const x = across([Math.cos(a), Math.sin(a), 0.2], d); S.sweep(`tail tip ${i}`, { pts: [sub(e, mul(d, tuft * 0.5)), add(add(e, mul(d, tuft * 0.5)), mul(x, tuft * 0.12)), add(add(e, mul(d, tuft * 1.4)), mul(x, tuft * (0.1 + 0.06 * i)))], seg: 5, sides: 6, up: x, caps: false, ao: 0.2, width: (u) => tuft * 0.34 * (1 - u ** 1.5) + 0.02, thick: (u) => tuft * 0.2 * (1 - u ** 1.5) + 0.02, paint: ({ t: u }) => ({ m: 'fur', s: tone - 0.05 + 0.12 * u }), skin: () => [[`tail${n}`, 1]] }); } }
}
export const tailPivots = (pts, n) => Array.from({ length: n }, (_, i) => spline(pts, (i / n) * 0.92));

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
export const TAIL = [[0, 2.4, 9.2], [1.4, 6.6, 6.6], [5.0, 9.6, 6.4], [8.8, 10.4, 9.4], [10.6, 10.0, 13.6], [10.2, 9.6, 17.6], [9.2, 9.4, 19.6]];
const FACE = rooHead({ at: [0, -2.0, 26.2], k: 2.05, tilt: 7, eye: [1.46, -0.02] }); export const { EYES, JAW } = FACE; const H = FACE.H;
export const J = {
  body: [0, 1.0, 9.4], chest: [0, 0.4, 14.6], head: [0, -0.4, 20.8], jaw: H.p([0, ...JAW.hinge]), hip: lr([3.4, 1.6, 9.8]), knee: lr([5.8, -1.2, 6.6], 0.3), ankle: lr([6.0, 1.6, 2.5], 0.6), shoulder: lr([3.7, -0.2, 18.2]), elbow: { L: [7.2, -0.6, 14.4], R: [-7.6, -0.8, 14.6] }, wrist: { L: [5.4, -5.0, 15.0], R: [-8.6, -5.0, 16.4] },
  ear: { L: H.p([1.75, 0.5, 2.35]), R: H.p([-1.75, 0.5, 2.35]) }, band: H.p([2.95, 1.0, 1.35]), tail: tailPivots(TAIL, 4),
};
const HOLD = { L: unit([-0.35, -0.62, 0.72]), R: unit([0.12, -0.6, 0.8]) };   // where the knuckles point

const only = (j) => () => [[j, 1]];
const bodyW = (p) => { const c = ss(10.5, 16, p[2]); const h = ss(20.0, 22.6, p[2]); return [['body', 1 - c], ['chest', c * (1 - h)], ['head', c * h]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); head(S); for (const s of SIDES) { rooLeg(S, s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }, { tris: 1500 }); arm(S, s); glove(S, s); rooEar(S, s, { root: J.ear[s] }); }
  rooTail(S, TAIL, [3.2, 2.9, 2.55, 2.2, 1.7, 1.0, 0.06], { up: (t) => unit([-0.5 * t, -0.2 - 0.6 * ss(0.3, 0.8, t), 1 - 0.7 * t]) }); band(S);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

/** A pear: narrow shoulders, a round belly, one line from the neck to the rump; the cream front is a skin of its own. */
function body(S) {
  const f = field([-7.5, -7, 3.6], [7.5, 8, 24], 0.21); f.add(ell([5.2, 5.0, 5.2], [0, 0.6, 9.6])); f.add(ell([4.2, 3.8, 4.8], [0, 0.0, 15.4]), 2.6); f.add(cone([0, 0.0, 18.0], [0, -0.6, 22.0], 2.7, 2.5), 1.4); f.add(both(ell([1.7, 1.8, 1.6], [3.2, -0.2, 18.2])), 1.2); f.add(ell([3.4, 3.2, 3.0], [0, 3.4, 8.6]), 1.6);
  const front = (p) => { const z = (p[2] - 4.6) / 16.4; const w = spline1([0.4, 3.1, 3.7, 3.4, 2.7, 2.3, 2.2, 1.9], Math.max(0, Math.min(1, z))); return Math.max(Math.abs(p[0]) - w + 0.07 * Math.sin(p[2] * 2.1), (p[1] + 0.6) * 0.8, 4.8 - p[2], p[2] - 21.4); };
  S.surface('body', f, { tris: 2200, crease: 1.0, ao: 0.42, colour: 1.0, error: 0.03, whole: true, skin: bodyW, paint: (p, n, q) => (front(p) < 0.02 ? { m: 'cream', s: 0.72 } : furOf(0.7)(p, n, q)) });
  patch(S, 'front', f, [-5, -7, 4], [5, 1, 22.4], front, { h: 0.2, tris: 800, whole: true, skin: bodyW, paint: (p, n, { cav }) => ({ m: 'cream', s: 0.78 - 0.4 * cav + 0.1 * n[2] - 0.16 * ss(-0.1, -0.9, n[2]) - 0.16 * ss(19, 21.6, p[2]) }) });
}

const head = (S) => dressRoo(S, FACE, { r: [2.15, 2.5], lid: (x) => 1.35 + 0.3 * x, iris: [1.36, 1.95] });

/** The headband: a strap round the skull above the eyes, its knot over the left ear, two short ends that flare. */
function band(S) {
  const { mouth: M } = FACE; const strap = (p) => Math.abs(p[2] - 1.9 - 0.04 * p[1] + 0.05 * p[0]) - 0.42; const W = only('head');
  patch(S, 'strap', M.F0, [-3.9, -3.6, 0.4], [3.9, 3.7, 3.0], strap, { h: 0.1, th: 0.16, tris: 900, place: H, whole: true, ao: 0.3, skin: W, paint: (p, n, { cav }) => ({ m: 'cloth', s: 0.86 - 0.3 * cav + 0.08 * n[2] - 0.12 * ss(0.12, 0, Math.abs(Math.sin(p[0] * 1.7 + p[2] * 1.1))) * ss(1, 0, p[1]) }) });
  const c = J.band; const k = field(sub(c, [2, 2, 2]), add(c, [2.4, 2, 2]), 0.16); k.add(ell([0.95, 1.1, 1.05], add(c, [0.3, 0, 0]))); S.surface('knot', k, { tris: 160, ao: 0.3, whole: true, skin: only('band'), paint: (p, n) => ({ m: 'cloth', s: 0.66 + 0.2 * n[2] }) });
  for (const [i, d] of [[1, 0.35, 0.28], [0.72, 0.3, -0.72]].entries()) {
    const D = unit(d); const L = i ? 5.2 : 5.0; const up = unit(across([0.15, -1, 0.2], D)); S.sweep(`end ${i}`, { pts: [add(c, mul(D, 0.6)), add(add(c, mul(D, L * 0.5)), [0, 0, 0.35]), add(c, mul(D, L))], seg: 8, sides: 8, up, round: 0.5, whole: true, ao: 0.25, width: (t) => mix(0.55, 1.75, t ** 0.8), thick: (t) => 0.3 - 0.1 * t, bump: (t, a) => 0.12 * Math.sin(a * 2 + t * 6) * t, paint: ({ t, side: x, n }) => ({ m: 'cloth', s: 0.78 + 0.12 * n[2] - 0.24 * ss(0.35, 0, t) - 0.12 * ss(0.3, 0, Math.abs(x)) }), skin: (p, { t }) => { const w = ss(0.1, 0.6, t); return [['band', 1 - w], [`end${i + 1}`, w]]; } });
  }
}

function arm(S, s) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const lo = [0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 3.4); const hi = [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 3.4); const f = field(lo, hi, 0.18);
  f.add(ell([2.0, 2.0, 2.1], add(a, [o * 0.3, 0, -0.1]))); f.add(cone(a, e, 1.75, 1.45), 0.8); f.add(cone(e, w, 1.55, 1.35), 0.4);
  S.surface(`arm ${s}`, f, { tris: 700, crease: 0.8, ao: 0.16, colour: 1.0, error: 0.03, whole: true, skin: skinBy([['chest', ell([3.4, 3.2, 4], [0, 0, 16])], [`arm${s}`, cone(a, e, 1.8, 1.5)], [`fore${s}`, cone(e, w, 1.5, 1.4)]], 1.2), paint: furOf(0.7, 'fur', 0.25) });
}

/** A boxing glove as big as its head allows: padded mitt, thumb, the seam round it, a white cuff. */
function glove(S, s) {
  const y = HOLD[s]; const z = across(s === 'L' ? [0.3, -0.6, -0.7] : [-0.2, -0.75, -0.6], y); const x = cross(y, z); const P = placeAt(add(J.wrist[s], mul(y, 0.2)), [x, y, z], 0.82); const skin = only(`hand${s}`); const th = s === 'L' ? -1 : 1; const lit = (n) => dot(P.n(n), unit([-0.4, -0.45, 0.8]));
  const f = field([-6.6, -2.4, -6.2], [6.6, 10.6, 6.2], 0.24); f.add(ell([4.5, 4.7, 4.3], [0, 4.9, 0.2])); f.add(ell([4.0, 3.0, 3.8], [0, 2.4, -0.2]), 1.6); f.add(cone([th * 3.5, 1.8, -0.6], [th * 3.9, 5.2, -0.9], 1.6, 1.5), 0.2);
  S.surface(`glove ${s}`, f, { tris: 1100, place: P, crease: 1.0, ao: 0.32, error: 0.02, colour: 1.2, whole: true, skin, paint: (p, n, { cav }) => { const l = lit(n); return { m: 'red', s: 0.5 + 0.26 * l + 0.26 * ss(0.93, 0.98, l) - 0.6 * cav }; } });
  const line = (nm, pts, w = 0.12) => decal(S, `${nm} ${s}`, f, { pts: pts.map((q) => snap(f, q)), w, seg: 14, across: 1, m: 'red', s: 0.08, lift: 0.05, ao: 0, place: P, skin });
  line('seam', [[-4.4, 1.6, 0.6], [-4.4, 5.0, 0.8], [-2.8, 8.4, 0.8], [0, 9.6, 0.8], [2.8, 8.4, 0.8], [4.4, 5.6, 0.4]]); line('stitch', [[-3.4, 0.8, 2.0], [0, 0.6, 3.6], [3.2, 0.8, 2.2]], 0.1);
  const c = field([-5, -3.4, -5], [5, 1.8, 5], 0.22); c.add({ lo: [-4.4, -2.8, -4.4], hi: [4.4, 1.2, 4.4], d: (a, b, d) => Math.hypot(Math.max(0, Math.hypot(a, d) - 2.4), Math.max(0, Math.abs(b + 0.7) - 0.9)) - 0.75 }); S.surface(`cuff ${s}`, c, { tris: 260, place: P, ao: 0.35, whole: true, skin, paint: (p, n, { cav }) => ({ m: 'cloth', s: 0.76 + 0.2 * lit(n) - 0.4 * cav - 0.16 * ss(0.25, 0, Math.abs(p[1] + 0.5)) }) });
}

// Mufflo (Normal, the first of the sheep): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a lamb that is almost all fleece: one great soft cream ball, its wool lying in drooping curls that shade to sand underneath; a round pink
// face peeping out of a woolly hood with a scalloped fringe; big black eyes with a glint, a salmon smudge of a nose, a small contented smile; white ears that stick
// out and droop; four short pink stubs of legs; and a tuft of a tail curled up on the rump, brown in the hollow of its curl.
// The stance is the game's: facing -Y, square on its four stubs, the head held up in front of the fleece.
//
// The wool (`wool`, curls grown out of the field itself), the hoof and the lamb's face are shared: Wooltug and Rambull grow out of them.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, decal, sideOf, skinBy, snap } from './lib/kit.mjs';
import { eyeFrame, glassEye, hair, headFrame, inkLine, openMouth } from './shiveruff.mjs';

export const RAMPS = {
  wool: [[0, '#bd8650'], [0.25, '#d8a46a'], [0.5, '#f0c296'], [0.75, '#ffdaba'], [1, '#ffe8d4']],
  skin: [[0, '#8a3a2a'], [0.25, '#cc7458'], [0.5, '#f2a686'], [0.75, '#ffcaa8'], [1, '#ffe2c8']],
  blush: [[0, '#b04c44'], [0.5, '#e88474'], [1, '#ffb4a0']],
  ear: [[0, '#948070'], [0.4, '#d2c2b2'], [0.75, '#faf0e4'], [1, '#ffffff']],

  hoof: [[0, '#1c120c'], [0.35, '#43301f'], [0.65, '#6e543c'], [0.88, '#957a5c'], [1, '#bea284']],
  ink: [[0, '#0a0606'], [0.6, '#241614'], [1, '#6a4c44']],
  white: [[0, '#b0a090'], [0.5, '#f0e8e0'], [1, '#ffffff']],
  mouth: [[0, '#5a1418'], [0.5, '#b03c44'], [1, '#f08484']],
  tongue: [[0, '#b04450'], [0.6, '#f48c8c'], [1, '#ffbcb0']],
};

// ---- wool, hooves ---------------------------------------------------------------------------------------------------------

/** `n` directions spread evenly over a ball. */
export const spread = (n) => Array.from({ length: n }, (_, i) => { const z = 1 - (2 * (i + 0.5)) / n; const a = i * 2.399963; const s = Math.sqrt(1 - z * z); return [s * Math.cos(a), s * Math.sin(a), z]; });
/**
 * Wool on a field's skin: fat locks combed one way, each a comma that lies along the skin and rolls its end back in. They come in staggered courses over the ellipsoid `c`, `r`, `n` of them, hang along
 * `flow(p, n)` and all curl the same way on one flank (and over the breast) and mirrored on the other (`curl` radians over their length), so the fleece reads as combed curls and never as dents. `keep(p, n)` drops the
 * ones that are in the way.
 */
export function wool(f, R, { c, r, n, flow = () => [0, 0, -1], L = 5, W = 1.8, k = 0.6, flat = 2, curl = 1.1, puff = 0.4, fine = 0.5, vary = 0.2, tuck = 1, loose = 0.1, keep = () => true }) {
  const j = (a) => (R() * 2 - 1) * a; const g = field(f.lo, f.hi, f.h); g.v.set(f.v);
  const half = spread(n).filter((d) => d[0] <= 0);   // the same courses on both flanks: the lattice itself leans, and would comb one side level and the other steep
  for (const d0 of half.flatMap((d) => [d, [-d[0], d[1], d[2]]])) {
    const e = (0.35 + 0.9 * ss(0.45, 0.1, Math.abs(d0[0]))) / Math.sqrt(n);   // but not a mirror image where the flanks meet, on breast and back
    const d = unit([d0[0] + j(e), d0[1] + j(e), d0[2] + j(e)]); let p = snap(g, [0, 1, 2].map((i) => c[i] + d[i] * r[i])); if (Math.abs(g.at(...p)) > 0.4) continue;
    let nn = g.grad(...p, 1.2); if (!keep(p, nn)) continue; const len_ = L * (1 + j(vary)); const w = W * (1 + j(vary)); const turn = (nn[1] < -0.6 || p[0] >= 0 ? 1 : -1) * curl * (0.8 + 0.4 * R()); let dir = across(add(unit(flow(p, nn)), [j(loose), j(loose), j(loose)]), nn); const pts = []; const S = 5;
    for (let i = 0; i <= S; i++) { const t = i / S; pts.push(add(p, mul(nn, (-0.7 + (0.7 + puff) * Math.sin(Math.PI * clamp(0.02 + (tuck ? 0.86 : 0.55) * t)) ** 0.8) * w * 0.6))); if (i < S) { const s = Math.sin(turn / S); const co = Math.cos(turn / S); dir = unit(add(mul(dir, co), mul(cross(nn, dir), s))); p = snap(g, add(p, mul(dir, len_ / S))); nn = g.grad(...p, 1.2); dir = across(dir, nn); } }
    f.add(hair(pts, w, nn, flat, fine), k);
  }
  return f;
}
/** Wool's colour: one even cream, a breath lighter on the crests, warming to tan only under the belly (`z0` the height where the shade starts, `z1` where it is deepest). A crease is one step darker, no more. */
export const fleece = (z0, z1, { m = 'wool', hi = 0.84, depth = 0.3, deep = 0.42 } = {}) => (p, n, { cav, ridge }) => ({ m, s: hi - deep * cav + 0.08 * (ridge - 0.28) + 0.08 * n[2] - depth * ss(z0, z1, p[2]) - 0.08 * ss(-0.1, -0.9, n[2]) });
/** A leg that ends in a cloven hoof: bare skin from the knee down, `h` the height of the hoof, `r` [knee, ankle]. */
export function cloven(S, name, { knee, ankle, r = [1.7, 1.35], h = 2.2, w = 1.7, turn = 0, skin, m = 'skin', tone = 0.66, tris = 420, pad = 0, hoof = 'hoof', hoofTone = 0.5 }) {
  const t = turn * DEG; const X = [Math.cos(t), Math.sin(t), 0]; const Y = [-Math.sin(t), Math.cos(t), 0]; const B = [X, Y, [0, 0, 1]]; const at = (x, y, z) => add([ankle[0], ankle[1], 0], add(add(mul(X, x), mul(Y, y)), [0, 0, z]));
  const all = [knee, ankle, at(0, -w * 1.4, 0)]; const lo = [0, 1, 2].map((i) => Math.min(...all.map((p) => p[i])) - 3); const hi = [0, 1, 2].map((i) => Math.max(...all.map((p) => p[i])) + 3); lo[2] = -0.6;
  if (knee[2] - ankle[2] > 0.8) { const l = field(lo, hi, 0.17); l.add(cone(knee, ankle, r[0], r[1])); l.add(cone(ankle, at(0, -0.15, h * 0.8), r[1], r[1] * 1.06), 0.5); if (pad) l.add(ell([pad, pad, pad * 0.8], ankle), 0.4); S.surface(`${name} shin`, l, { tris: Math.round(tris * 0.45), crease: 0.8, ao: 0.4, skin, paint: (p, n, { cav }) => ({ m, s: tone + 0.14 * n[2] - 0.6 * cav - 0.1 * ss(0, 1, n[1]) - 0.14 * ss(h + 1.4, h, p[2]) }) }); }
  const f = field(at(0, 0, 0).map((v, i) => v - [w * 1.9, w * 2.2, 0.6][i]), at(0, 0, 0).map((v, i) => v + [w * 1.9, w * 1.7, h + 1.4][i]), 0.15);
  for (const o of [1, -1]) { f.add(cone(at(o * w * 0.4, 0.1, h * 0.95), at(o * w * 0.5, -w * 0.3, 0.75), w * 0.66, w * 0.72), 0.2); f.add(ell([w * 0.56, w * 0.8, h * 0.5], at(o * w * 0.48, -w * 0.45, h * 0.35), B), 0.4); } f.sub(rbox([w * 3, w * 3, 2], [ankle[0], ankle[1], -2], 0.05), 0.12);
  S.surface(`${name} hoof`, f, { tris: Math.round(tris * 0.55), crease: 0.5, ao: 0.45, skin, whole: true, paint: (p, n, { cav, ridge }) => ({ m: hoof, s: hoofTone - 0.9 * cav + 0.3 * (ridge - 0.3) + 0.2 * n[2] + 0.08 * ss(1, h, p[2]) }) });
}

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const FEET = ['FL', 'FR', 'BL', 'BR'];
export const LEG = Object.fromEntries(FEET.map((n) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -0.7, FR: 0.7, BL: 0.8, BR: -0.8 }[n]; const q = n[0] === 'F' ? { hip: [5.6, -5.2, 8.4], knee: [6.0, -4.6 + d * 0.5, 4.8], ankle: [6.2, -5.4 + d, 1.9] } : { hip: [5.8, 8.6, 8.4], knee: [6.2, 7.8 + d * 0.5, 4.8], ankle: [6.4, 9.0 + d, 1.9] }; return [n, Object.fromEntries(Object.entries(q).map(([k, p]) => [k, [o * p[0], p[1], p[2]]]))]; }));
export const PIVOT = [0, 2, 14];
export const HEAD = { at: [0, -13.6, 27.4], pitch: 0, k: 2.0 };
const H = headFrame(HEAD); const hl = H.back;
const HF = (() => {
  const f = field([-4.8, -5.6, -4.8], [4.8, 4.4, 4.6], 0.12);
  f.add(ell([3.35, 3.0, 3.3], [0, 0.5, 0.1])); f.add(both(ell([1.6, 1.7, 1.5], [1.65, -0.8, -1.0])), 1.2); f.add(cone([0, -1.4, -0.75], [0, -2.5, -0.95], 2.05, 1.6), 1.0);
  return f;
})();
const lipZ = (x, y) => -1.62 + 0.2 * Math.min(1.5, Math.abs(x)) ** 2 + 0 * y; const ER = [1.75, 2.05];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [1.92, 0.5], { sink: 0.05, flat: 0.2, side: 0.62 })]));
for (const s of SIDES) HF.add(ell([0.8, 0.16, 0.95], EYES[s].local.at, EYES[s].local.axes), 0.3);
export const JAW = { hinge: [-0.6, -1.5], open: 22 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 1.05, yc: -2.3, yb: -1.9, dome: [0.3, 0.32], wall: 0.26 });
export const TAIL = [[-0.2, 16.6, 22.0], [-0.7, 18.6, 23.4], [-0.4, 19.4, 25.4], [1.0, 19.6, 26.8], [2.7, 19.5, 26.4], [3.1, 19.4, 24.9], [2.0, 19.3, 24.4]];
export const J = {
  body: [0, 5.0, 14.0], chest: [0, -2.0, 15.0], head: [0, -8.4, 23.0], jaw: H.p([0, ...JAW.hinge]), ear: { L: [7.4, -11.4, 30.6], R: [-7.4, -11.4, 30.6] }, tail: [TAIL[0], TAIL[2]], cap: [0, -11.0, 33.0],
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const trunkW = skinBy([['body', ell([12, 11, 11], [0, 9.0, 16])], ['chest', ell([11.6, 10, 11], [0, -4.4, 16.4])]], 6);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(414);
  body(S, R); hood(S, R); head(S); face(S); ears(S); tail(S);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

function body(S, R) {
  const f = field([-19, -18, 1.6], [19, 24, 35], 0.26); f.add(ell([13.0, 13.4, 12.0], [0, 5.6, 16.2])); f.add(ell([12.2, 10.6, 11.0], [0, -4.0, 15.6]), 5); f.add(ell([7.6, 6.0, 7.0], [0, -8.8, 21.4]), 4);
  const flow = (p, n) => [0.8 * ss(-0.4, -0.85, n[1]), 0.75, -1];   // back along the flanks; the breast sweeps to its left, or it would part in a chevron
  wool(f, R, { c: [0, 1.6, 15.8], r: [14, 18, 13], n: 120, flow, L: 8.4, W: 2.6, curl: 1.25, k: 0.8, flat: 1.9, puff: 0.5 });
  S.surface('fleece', f, { tris: 7200, crease: 1.3, ao: 0.4, colour: 1.0, error: 0.06, whole: true, skin: trunkW, paint: fleece(13, 3.4, { depth: 0.42 }) });
  for (const [i, n] of FEET.entries()) { const q = LEG[n]; cloven(S, `leg ${n}`, { knee: add(q.knee, [0, 0, 1.0]), ankle: q.ankle, r: [2.2, 1.95], h: 1.5, w: 1.9, hoof: 'skin', hoofTone: 0.46, turn: Math.sign(q.hip[0]) * 8, tone: 0.72, tris: 420, skin: (p) => { const w = ss(2.8, 1.4, p[2]); const u = ss(3.8, 5.4, p[2]); return [[`leg${n}`, u], [`shin${n}`, (1 - u) * (1 - w)], [`foot${n}`, (1 - u) * w + 1e-3 * i]]; } }); }
}

const hoodW = (p) => { const w = ss(20.5, 26, p[2]); const c = ss(33, 37, p[2]) * 0.6; return [['chest', 1 - w], ['head', w * (1 - c)], ['cap', w * c]]; };
/** The hood: a mop of curls over the crown that hangs in scallops over the brow and runs down behind the cheeks into the chest. */
function hood(S, R) {
  const f = field([-11.6, -20.6, 17], [11.6, 0, 42], 0.24); f.add(ell([8.0, 7.2, 6.4], [0, -11.2, 32.2])); f.add(ell([7.8, 5.6, 8.0], [0, -9.4, 26.4]), 2.5);
  const open = (x, y, z) => { const q = H.back([x, y, z]); return Math.hypot(q[0] / 3.05, (q[2] + 0.55) / 2.75); };
  wool(f, R, { c: [0, -10.8, 30], r: [8.6, 7.6, 9.6], n: 84, flow: (p, n) => [n[0] * 0.5, p[2] > 33 ? n[1] * 0.9 : 0.5, -1], L: 5.8, W: 1.95, curl: 1.5, k: 0.7, keep: (p) => open(...p) > 1.12 || p[1] > -10 });
  // the fringe: five fat curls over the brow
  for (const [i, x] of [-5.2, -2.7, 0, 2.7, 5.2].entries()) { const y = -17.6 + 0.12 * x * x; f.add(hair([[x * 0.7, y + 3.0, 36.4 - 0.1 * x * x], [x * 0.9, y + 0.2, 35.2 - 0.1 * x * x], [x + 0.3, y - 0.2, 33.0 - 0.06 * x * x + (i % 2) * 0.5], [x + 0.9, y + 0.8, 31.8 - 0.06 * x * x + (i % 2) * 0.5]], 2.0, [0, -1, 0.3], 1.3, 0.4), 0.45); }
  f.sub({ lo: f.lo, hi: [11.6, -12.2, 34.4], d: (x, y, z) => Math.max((open(x, y, z) - 1 + 0.05 * Math.sin(Math.atan2(x, z - 26) * 9)) * 5, y + 12.6) }, 0.7);
  S.surface('hood', f, { tris: 3400, crease: 1.2, ao: 0.4, colour: 1.0, error: 0.05, whole: true, skin: hoodW, paint: fleece(27, 19, { depth: 0.16 }) });
}

function head(S) {
  S.surface('head', HF, { place: H, tris: 2200, crease: 0.8, ao: 0.3, colour: 1.4, error: 0.02, whole: true, skin: (p) => MOUTH.weights(hl(p)), paint: (p, n, q) => MOUTH.inside(p) ?? { m: 'skin', s: 0.84 - 0.34 * q.cav + 0.06 * n[2] - 0.2 * ss(-0.1, -0.95, n[2]) - 0.16 * ss(1, 0.3, Math.hypot((Math.abs(p[0]) - 2.0) / 0.95, (p[2] + 0.85) / 0.6)) * ss(0, -1, p[1]) } });
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -2.7, lipZ(0, 0) - 0.27], tongueR: [0.6, 0.9, 0.16], teeth: [], lip: lipZ });
  const at = (x, z) => MOUTH.front(x, z); const line = (nm, pts, w, m, s, joint = 'head') => decal(S, nm, MOUTH.F0, { pts: pts.map(([x, z]) => at(x, z)), w: (t) => w * (0.5 + 0.5 * Math.sin(Math.PI * t) ** 0.7), seg: 10, across: 1, m, s, lift: 0.03, ao: 0, place: H, skin: only(joint) });
  // the nose: a salmon smudge with two soft nostrils, and the little smile under it
  decal(S, 'nose', MOUTH.F0, { pts: [[-0.62, -0.42], [0, -0.5], [0.62, -0.42]].map(([x, z]) => at(x, z)), w: (t) => 0.36 * Math.sin(Math.PI * mix(0.1, 0.9, t)) ** 0.5, seg: 9, across: 3, m: 'blush', s: 0.62, lift: 0.035, ao: 0, place: H, skin: only('head') });
  for (const o of [1, -1]) line(`nostril ${o}`, [[0.22 * o, -0.52], [0.36 * o, -0.42], [0.46 * o, -0.44]], 0.05, 'blush', 0.05);
  line('philtrum', [[0, -0.86], [0, -1.2], [0, lipZ(0, 0)]], 0.045, 'skin', 0.1); for (const o of [1, -1]) line(`smile ${o}`, [0.02, 0.4, 0.8, 1.15].map((x) => [x * o, lipZ(x, 0) + 0.03]), 0.065, 'ink', 0.6);
}

function face(S) {
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s);
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.75, k: 0.97, joint: `eye${s}`, rim: { m: 'ink', s: 0.02 }, layers: [{ at: [0, -0.7], r: [1.2, 0.95], m: 'ink', s: (x, z) => 0.62 - 0.5 * ss(-1.5, 0, z), rings: 3 }, { at: [-0.5, 0.72], r: [0.58, 0.62], m: 'white', s: 1, glow: 0.3 }, { at: [0.6, -0.6], r: [0.26, 0.28], m: 'white', s: 0.8, glow: 0.1 }] });
    if (process.argv[1]?.endsWith('look.mjs')) continue;
    inkLine(S, `shut ${s}`, `shut${s}`, [[-1.5, 0.3], [-0.8, -0.45], [0, -0.7], [0.8, -0.45], [1.5, 0.3]].map(([x, z]) => E.on(x, z - 0.1)), 0.3); inkLine(S, `happy ${s}`, `happy${s}`, [[-1.5, -0.6], [-0.85, 0.45], [0, 0.85], [0.85, 0.45], [1.5, -0.6]].map(([x, z]) => E.on(x, z - 0.1)), 0.33);
  }
}

/** A sheep's ear on its joint: a soft leaf held out sideways and drooping, hollow in front, in ramps `m` (outside) and `inner`. */
export function lambEar(S, s, { root, out, L = 7.6, w = 2.4, m = 'ear', inner = 'skin', tone = 0.86, innerTone = 0.5, face: f0 = [0.1, -1, -0.45], tris = 420 }) {
  const o = sideOf(s); const D = unit([out[0] * o, out[1], out[2]]); const F = across([f0[0] * o, f0[1], f0[2]], D); const X = cross(F, D); const e = field([-w - 1, -1.8, -2], [w + 1, 1.8, L + 1], 0.18);
  const wide = (t) => w * Math.sin(Math.PI * clamp(0.16 + 0.82 * t)) ** 0.75 + 0.02;
  e.add({ lo: [-w - 0.8, -1.6, -1.8], hi: [w + 0.8, 1.6, L + 0.8], d: (x, y, z) => { const t = clamp(z / L); const bow = 0.09 * x * x; const th = 0.8 * (1 - 0.5 * t); return Math.max((Math.hypot(x / wide(t), (y + 0.2 - bow) / th) - 1) * Math.min(th, wide(t)) * 0.9, z - L, -z - 1.4); } }); e.sub(ell([w * 0.62, 0.9, L * 0.38], [0, 1.0, L * 0.5]), 0.3);
  S.surface(`ear ${s}`, e, { place: placeAt(root, [X, F, D]), tris, crease: 0.7, ao: 0.35, colour: 1.6, error: 0.03, whole: true, skin: (p) => { const u = ss(-0.4, 1.8, dot(sub(p, root), D)); return [['head', 1 - u], [`ear${s}`, u]]; }, paint: (p, n, { cav }) => (n[1] > 0.05 && Math.abs(p[0]) < wide(clamp(p[2] / L)) * 0.72 && p[2] > 0.3 && p[2] < L * 0.92 ? { m: inner, s: innerTone - 0.3 * cav + 0.12 * Math.sin(p[0] * 2) } : { m, s: tone - 0.4 * cav - 0.12 * ss(0, -1, n[1]) }) });
}
function ears(S) { for (const s of SIDES) lambEar(S, s, { root: J.ear[s], out: [0.86, 0.1, -0.42], L: 8.0, w: 2.5 }); }

/** The tail: one small, plump curl of wool sitting up on the rump, rolled over to its left and filled where it closes: nothing in it is hollow. */
function tail(S) {
  const f = field([-6, 12, 16], [7.4, 25, 32], 0.2); const r = (t) => spline1([2.6, 2.5, 2.2, 1.75, 1.35, 1.0, 0.75], t); const N = 22; f.add(ell([1.9, 1.35, 1.7], [1.1, 19.3, 24.6]));
  for (let i = 0; i < N; i++) { const [a, b] = [i / N, (i + 1) / N]; f.add(cone(spline(TAIL, a), spline(TAIL, b), r(a), r(b)), i < 5 ? 0.6 : 0.22); }
  f.warp(f.lo, f.hi, (x, y, z) => 0.13 * Math.sin(5 * Math.atan2(y - 19.3, Math.hypot(x - 1.1, z - 24.6) - 1.9) + 2 * Math.atan2(z - 24.6, x - 1.1)));   // combed along the roll
  const w1 = (p) => { const w = ss(21.4, 23.8, p[2]) * ss(15.8, 17.6, p[1]); const v = ss(25, 27, p[2]); return [['body', 1 - w], ['tail1', w * (1 - v)], ['tail2', w * v]]; };
  S.surface('tail', f, { tris: 700, crease: 0.8, ao: 0.35, colour: 1.0, whole: true, skin: w1, paint: fleece(24, 19, { depth: 0.12, deep: 0.45 }) });
}

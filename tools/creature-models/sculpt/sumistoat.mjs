// Sumistoat: the ink weasel as an apprentice scribe. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a slim slate-blue stoat upright on heavy haunches and long feet, a cream front from the chin to between its legs with a few spots of ink on it;
// a small, serious head on a long neck: round ears with a cream rim and pink inside, dark eyes under slanting lids, a cream tick over each, a plum nose, cream
// cheeks and a faint smile; short arms held before it. A sash of paper runs from the right shoulder to the left hip, knotted on the back, a red wax
// seal with a spiral hanging on it in the middle of the chest and a rolled scroll at the hip. A long tail sweeps along the ground and up in an S, a cream
// band and then the black tip of a brush, two drops of ink falling from it. Here it faces -Y; the tail stands out to its left.
//
// The face changes by swapping parts, each on its own joint: eyes, shut (∪) and happy (∩) lines, the smile and the open mouth.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, lockOf, pastBend, settleOn, sideOf, skinBy, spiral } from './lib/kit.mjs';

const RAMPS = {
  fur: [[0, '#191528'], [0.25, '#302b45'], [0.5, '#4c4a66'], [0.72, '#66647f'], [0.88, '#848199'], [1, '#a6a2b4']],
  cream: [[0, '#7a5030'], [0.3, '#bd8c56'], [0.6, '#e4bd80'], [0.85, '#f6d8a4'], [1, '#ffecc8']],
  paper: [[0, '#5e3e26'], [0.3, '#9c7448'], [0.6, '#cfa66c'], [0.85, '#eccd94'], [1, '#ffeabe']],
  brush: [[0, '#07060c'], [0.4, '#1c1a24'], [0.7, '#393743'], [1, '#6c6a7c']],
  drop: [[0, '#07040e'], [0.5, '#251a38'], [0.8, '#4e3f70'], [1, '#c8bce6']],
  inner: [[0, '#5a3230'], [0.5, '#a87266'], [1, '#d8a694']],
  seal: [[0, '#5e100c'], [0.35, '#a82418'], [0.65, '#dc3c24'], [1, '#ff7a54']],
  cord: [[0, '#3c2a26'], [1, '#8a6c58']],
  nose: [[0, '#2a1418'], [0.5, '#5e3238'], [1, '#c09a9a']],
  ink: [[0, '#0b0816'], [1, '#2c2744']],
  eye: [[0, '#08060f'], [0.4, '#191732'], [0.7, '#3a3a6e'], [1, '#7c82c0']],
  white: [[0, '#8c88b0'], [1, '#ffffff']],
  mouth: [[0, '#3a0c1a'], [0.5, '#8c2a3a'], [1, '#ee8c8c']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  body: [0, 1.6, 7.6], chest: [0, 0.8, 15.6], neck: [0, 0.2, 23.4], head: [0, -0.4, 29.0],
  hip: lr([3.8, 1.6, 8.0]), knee: { L: [6.9, -2.4, 6.4], R: [-6.9, -2.9, 6.4] }, ankle: { L: [6.2, 1.7, 2.3], R: [-6.2, 1.2, 2.3] },
  shoulder: lr([4.1, -0.4, 21.2]), elbow: { L: [7.1, -1.7, 17.0], R: [-7.3, -1.9, 17.4] }, wrist: { L: [5.8, -6.2, 15.6], R: [-6.8, -6.2, 17.6] },
};
const HC = [0, -1.8, 33.4];
const HF = (() => {
  const f = field([-7.6, -10.6, 26.4], [7.6, 5, 39.6], 0.15);
  f.add(ell([5.7, 5.4, 4.8], HC)); f.add(both(ell([2.9, 3.0, 2.4], [2.9, -3.0, 31.4])), 1.2); f.add(cone([0, -4.4, 31.7], [0, -7.6, 31.0], 2.9, 1.75), 1.3); f.add(both(ell([1.0, 1.0, 0.85], [0.72, -8.2, 30.55])), 0.5); f.add(cone([0, -5.2, 33.4], [0, -8.0, 32.0], 1.2, 0.8), 1.0);
  f.add(ell([2.0, 2.2, 1.2], [0, -5.6, 29.6]), 0.9); f.add(both(cone([1.3, -6.2, 34.6], [4.4, -4.6, 35.1], 0.6, 0.7)), 1.0);   // a chin, a level brow
  return f;
})();
const faceAt = (x, z) => { let y = -11; while (HF.at(x, y, z) > 0.01) { y += clamp(HF.at(x, y, z) * 0.7, 0.02, 0.3); if (y > 3) throw new Error(`no face at ${x}, ${z}`); } return { p: [x, y, z], n: HF.grad(x, y, z, 0.5) }; };
const EYE = [2.75, 33.6];
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const f = faceAt(o * EYE[0], EYE[1]); const y = mul(unit([f.n[0] * 0.9, f.n[1], 0.12]), -1); const z = across([0, 0, 1], y); return [s, { at: add(f.p, mul(y, 0.14)), axes: [cross(y, z), y, z], yaw: Math.atan2(-y[0], y[1]) / DEG, pitch: Math.asin(z[1]) / DEG }]; }));
export const TAIL = [[0, 4.6, 6.4], [2.6, 9.2, 4.6], [7.6, 11.4, 5.2], [12.4, 11.0, 9.4], [13.6, 10.4, 15.6], [10.8, 10.0, 21.4], [8.6, 9.8, 26.8], [10.0, 9.6, 32.0], [13.8, 9.4, 34.2], [17.6, 9.2, 32.0], [19.4, 9.0, 27.8]];
const TAIL_R = [2.7, 2.8, 2.7, 2.6, 2.5, 2.45, 2.7, 2.9, 2.7, 1.8, 0.1];
export const TAIL_JOINTS = 7;
Object.assign(J, {
  scroll: [6.6, -0.6, 13.6], ribbon: [1.0, 6, 19.2], eye: { L: EYES.L.at, R: EYES.R.at }, ear: lr([4.2, -0.8, 36.6]), mouth: LIPAT(0), tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92)), drop: [19.4, 9.0, 27.4], seal: [0, -5.4, 21.4],
});
function LIPAT(x) { const f = faceAt(x, 30.05 + 0.13 * x * x); return add(f.p, mul(f.n, 0.04)); }

// ---- skin weights ---------------------------------------------------------------------------------------------------

const bodyW = skinBy([
  ['body', ell([6.2, 5.7, 5.4], [0, 0.8, 8.9])], ['chest', ell([5.3, 4.9, 5.4], [0, 0.4, 17.6])], ['neck', cone([0, -0.2, 25.0], [0, -0.6, 28.6], 3.5, 3.4)],
  ...SIDES.flatMap((s) => [[`leg${s}`, cone(add(J.hip[s], [sideOf(s) * 0.9, -0.2, -0.4]), J.knee[s], 3.7, 2.6)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.0, 1.8)]]),
], 2.4);
const headW = only('head'); const tailW = (t) => chainW('tail', TAIL_JOINTS, 'body', t);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(212);
  const b = body(S); feet(S); arms(S); sash(S, b); head(S, R); face(S); ears(S); tail(S, R); drops(S);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.003 });
}
const nap = (p) => 0.04 * Math.sin(p[0] * 3.2 + 1.6 * Math.sin(p[2] * 0.7)) * Math.sin(p[2] * 1.6 + p[1]);
const furPaint = (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.52 - 0.65 * cav + 0.15 * (ridge - 0.3) + 0.2 * n[2] - 0.1 * ss(0, -0.9, n[2]) + nap(p) });

function body(S) {
  const f = field([-10.6, -7.8, 1.0], [10.6, 8.4, 31], 0.23);
  f.add(ell([6.2, 5.7, 5.8], [0, 1.0, 8.8])); f.add(cone([0, 0.8, 10.8], [0, 0.2, 20.2], 5.6, 4.6), 2.0); f.add(cone([0, 0.2, 20.4], [0, -0.8, 29.4], 4.3, 3.6), 1.6); f.add(both(ell([1.9, 2.2, 2.4], [2.9, -0.2, 21.4])), 1.4);
  for (const s of SIDES) { const o = sideOf(s); f.add(ell([3.3, 4.4, 4.5], add(J.hip[s], [o * 1.7, -0.9, -0.9])), 0.9); f.add(cone(J.knee[s], J.ankle[s], 2.0, 1.75), 0.8); }
  const jag = (p) => 0.3 * Math.sin(p[2] * 2.9 + p[0]) + 0.18 * Math.sin(p[2] * 6.7);
  S.surface('body', f, {
    tris: 3300, crease: 1.3, ao: 0.4, colour: 1.5, whole: true, skin: bodyW,
    // the front: broad at the throat, drawn in under the arms, broad again over the belly
    paint: (p, n, q) => (p[1] < 0.4 && Math.abs(p[0]) < spline1([2.6, 4.2, 4.3, 3.7, 3.1, 3.2, 2.8, 2.6], clamp((p[2] - 3) / 25)) + jag(p) && n[1] < 0.2 && p[2] > 3.4 ? { m: 'cream', s: 0.86 - 0.5 * q.cav - 0.28 * ss(-0.15, -0.8, n[2]) - 0.2 * ss(25.6, 28.4, p[2]) } : furPaint(p, n, q)),
  });
  // spots of ink on the cream: it has not learnt to keep them off yet
  const on = settleOn(f); for (const [i, [x, z, w, l]] of [[1.7, 23.2, 0.42, 0.8], [2.5, 22.3, 0.26, 0.4], [2.9, 11.2, 0.34, 0.9], [3.4, 10.0, 0.22, 0.4], [-2.4, 13.0, 0.26, 0.5]].entries()) { const c = on([x, -6, z]).p; decal(S, `spot ${i}`, f, { pts: [add(c, [-0.1, 0, l * 0.6]), c, add(c, [0.15, 0, -l * 0.7])], w: (t) => w * Math.sin(Math.PI * (0.15 + 0.7 * t)), seg: 4, m: 'fur', s: 0.6, lift: 0.07, ao: 0.1, skin: bodyW }); }
  return f;
}

function feet(S) {
  const f = field([-3.2, -8.4, -0.4], [3.2, 3.4, 4.6], 0.16);
  f.add(cone([0, 0.2, 3.0], [0, 0.4, 1.5], 1.75, 1.6)); f.add(cone([0, 0.8, 1.4], [0, -4.0, 1.25], 1.7, 1.75), 0.8); for (const x of [-1.35, 0, 1.35]) f.add(cone([x * 0.8, -3.9, 1.2], [x * 1.05, -5.9 + 0.2 * x * x, 0.95], 0.85, 0.78), 0.15); f.sub(rbox([6, 10, 3], [0, 0, -3], 0.05), 0.2);
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 14 * DEG; const pl = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    S.surface(`foot ${s}`, f, { place: pl, tris: 560, crease: 0.7, ao: 0.45, whole: true, skin: (p) => { const k = ss(3.4, 1.9, p[2]); return [[`shin${s}`, 1 - k], [`foot${s}`, k]]; }, paint: (p, n, { cav }) => ({ m: 'fur', s: (p[1] < -3.6 ? 0.66 : 0.52) - 0.7 * cav + 0.2 * n[2] }) });
  }
}

function arms(S) {
  const paw = field([-2.6, -2.2, -2.4], [2.6, 4.2, 2.2], 0.14);
  paw.add(cone([0, -1.4, 0], [0, 0.4, 0], 1.22, 1.3)); paw.add(ell([1.55, 1.5, 1.2], [0, 1.1, 0]), 0.6); for (const i of [-1, 0, 1]) paw.add(cone([i * 0.85, 1.9, 0.1], [i * 0.95, 2.6 - Math.abs(i) * 0.25, -0.35], 0.62, 0.55), 0.14); paw.add(ell([0.55, 0.9, 0.6], [1.35, 0.9, -0.5], [unit([1, 0.4, 0]), unit([-0.4, 1, 0]), [0, 0, 1]]), 0.25);
  for (const s of SIDES) {
    const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const o = sideOf(s); const g = field([0, 1, 2].map((k) => Math.min(a[k], e[k], w[k]) - 2.4), [0, 1, 2].map((k) => Math.max(a[k], e[k], w[k]) + 2.4), 0.18);
    g.add(ell([1.9, 2.0, 2.2], a)); g.add(cone(a, e, 1.75, 1.6), 0.6); g.add(cone(e, w, 1.6, 1.25), 0.5);
    S.surface(`arm ${s}`, g, { tris: 560, crease: 0.9, ao: 0.4, whole: true, paint: furPaint, skin: (p) => { const c = 0.85 * ss(1.0, -0.6, o * (p[0] - a[0])); const f = pastBend(p, e, sub(e, a), sub(w, e), 1.3); return [['chest', c], [`arm${s}`, (1 - c) * (1 - f)], [`fore${s}`, (1 - c) * f]]; } });
    const y = unit(add(unit(sub(w, e)), [0, -0.1, -0.35])); const z = across([o * 0.35, -0.35, 1], y); const x = cross(y, z); const X = o * x[0] < 0 ? x : mul(x, -1);
    S.surface(`paw ${s}`, paw, { place: placeAt(w, [X, y, z], 1.06), tris: 420, crease: 0.6, ao: 0.4, whole: true, skin: (p) => { const h = ss(-1.0, 0.5, dot(sub(p, w), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, paint: (p, n, { cav }) => ({ m: 'fur', s: 0.6 - 0.75 * cav + 0.16 * n[2] }) });
  }
}

/** The paper sash from the right shoulder to the left hip, its knot on the back, the seal on the chest, the scroll at the hip. */
function sash(S, b) {
  const on = settleOn(b); const loop = [[-3.6, -0.6, 25.0], [-2.7, -4, 22.6], [-0.6, -6, 19.2], [2.2, -6, 15.6], [5.2, -4.8, 12.6], [7, 0.8, 12.0], [5.2, 5.4, 14.2], [2.2, 6.4, 17.6], [-0.6, 5.6, 21.0], [-2.8, 3.4, 24.2]].map(on);
  const N = loop.length; const at = (t) => { const x = ((t % 1) + 1) % 1 * N; const i = Math.floor(x); const f = x - i; const g = (k) => loop[((k % N) + N) % N]; const P = spline([g(i - 1).p, g(i).p, g(i + 1).p, g(i + 2).p], (1 + f) / 3); const n = unit(lerp3(g(i).n, g(i + 1).n, f)); return { p: P, n }; };
  const M = 40; const pts = Array.from({ length: M + 3 }, (_, k) => { const q = at((k - 1) / M); const r = on(q.p); return { p: add(r.p, mul(r.n, 0.26)), n: r.n }; });
  const skin = (p) => { const l = ss(12.4, 16.8, p[2]); return [['body', 1 - l], ['chest', l]]; };
  S.sweep('sash', { pts: pts.map((q) => q.p), ease: (u) => (1 + u * M) / (M + 2), seg: 44, sides: 6, up: (t) => pts[Math.min(M + 2, Math.round(t * (M + 2)))].n, round: 0.45, caps: false, whole: true, ao: 0.35, width: () => 1.08, thick: 0.26, skin, paint: ({ side: x, t, top }) => ({ m: 'paper', s: (Math.abs(x) > 0.75 ? 0.36 : 0.76) + 0.07 * Math.sin(t * 60) + 0.08 * top }) });
  // the knot on its back and two short ends
  const k = add(on([1.0, 6, 19.2]).p, [0, 0.6, 0]); const f = field(sub(k, [2, 2, 2]), add(k, [2, 2, 2]), 0.15); f.add(ell([1.05, 0.75, 1.0], k)); f.sub(cone(add(k, [-0.7, 0.9, 0.7]), add(k, [0.6, 0.9, -0.7]), 0.12), 0.25); S.surface('knot', f, { tris: 180, ao: 0.3, skin: only('chest'), paint: (p, n, { cav }) => ({ m: 'paper', s: 0.76 - 0.6 * cav + 0.14 * n[2] }) });
  for (const [i, e] of [[-1.0, 0.5, 3.8], [1.4, 0.7, -4.4]].entries()) S.sweep(`knot end ${i}`, { pts: [k, add(k, mul(e, 0.5)), add(k, e)], seg: 5, sides: 6, up: [0, 1, 0.1], round: 0.4, caps: false, ao: 0.3, width: (t) => 0.55 + 0.4 * t, thick: 0.2, skin: only(i ? 'ribbon' : 'chest'), paint: ({ side: x, t }) => ({ m: 'paper', s: 0.72 + 0.1 * t - 0.16 * Math.abs(x) }) });
  // the seal: a pat of wax, its rim squeezed up, a spiral pressed in; two cords hold it
  const c = on([0, -6, 18.9]); const Z = unit(add(c.n, [0, 0, 0.12])); const Y = across([0, 0, 1], Z); const X = cross(Y, Z); const o = add(c.p, mul(Z, 0.75)); const pl = placeAt(o, [X, Y, Z]);
  const w = field([-3, -3, -1.2], [3, 3, 1.4], 0.12); w.add({ lo: [-2.7, -2.7, -0.7], hi: [2.7, 2.7, 0.9], d: (x, y, z) => { const r = Math.hypot(x, y); const R0 = 2.15 + 0.1 * Math.sin(Math.atan2(y, x) * 5 + 1) + 0.06 * Math.sin(Math.atan2(y, x) * 9); const h = 0.34 + 0.24 * ss(R0 - 0.75, R0 - 0.4, r); return Math.hypot(Math.max(0, r - R0 + 0.3), Math.max(0, Math.abs(z) - h + 0.2)) - 0.26; } });
  S.surface('seal', w, { place: pl, tris: 460, ao: 0.2, crease: 0.4, whole: true, skin: only('seal'), paint: (p, n, { cav, ridge }) => ({ m: 'seal', s: 0.62 - 0.7 * cav + 0.35 * (ridge - 0.2) + 0.14 * n[1] }) });
  decal(S, 'seal mark', w, { pts: spiral([0, 0, 0.7], [1, 0, 0], [0, 1, 0], { r: 1.35, r1: 0.15, turns: 1.9, a0: 200 }), w: 0.17, seg: 26, across: 1, m: 'seal', s: 0.16, lift: 0.05, ao: 0, place: pl, skin: only('seal') });
  for (const [i, q] of [[-2.9, -4, 23.4], [2.7, -6, 15.6]].entries()) { const e = on(q); S.sweep(`cord ${i}`, { pts: [add(e.p, mul(e.n, 0.55)), add(lerp3(e.p, o, 0.5), mul(Z, 0.45)), o], seg: 5, sides: 5, up: Z, ao: 0.1, width: () => 0.17, paint: () => ({ m: 'cord', s: 0.5 }), skin: (p, { t }) => [['chest', 1 - 0.7 * t], ['seal', 0.7 * t]] }); }
  // the scroll: a tight roll of paper in a tie, its ends wound
  const A = [6.7, -4.8, 11.0]; const B = [9.4, 2.8, 13.8]; const d = unit(sub(B, A)); const s0 = only('scroll');
  S.sweep('scroll', { pts: [A, lerp3(A, B, 0.5), B], seg: 12, sides: 14, up: [1, 0, 0.3], caps: false, whole: true, ao: 0.35, width: (t) => 1.75 + 0.1 * (Math.abs(t - 0.5) > 0.42 ? 1 : 0), skin: s0, paint: ({ n, a, t }) => ({ m: 'paper', s: 0.72 + 0.16 * n[2] + 0.05 * Math.sin(a * 2 + 1) - 0.12 * ss(0.07, 0, Math.abs(t - 0.5)) }) });
  S.sweep('scroll tie', { pts: [add(lerp3(A, B, 0.44), [0, 0, 0]), add(lerp3(A, B, 0.56), [0, 0, 0])], seg: 1, sides: 14, up: [1, 0, 0.3], caps: false, ao: 0.2, width: () => 1.88, skin: s0, paint: () => ({ m: 'cord', s: 0.55 }) });
  for (const [i, [c0, n]] of [[A, mul(d, -1)], [B, d]].entries()) {
    const x = across([1, 0, 0.3], n); const y = cross(n, x); const disc = field([-2.1, -2.1, -0.6], [2.1, 2.1, 0.6], 0.14); disc.add(cone([0, 0, -0.1], [0, 0, 0.0], 0.1)); disc.add({ lo: [-1.9, -1.9, -0.4], hi: [1.9, 1.9, 0.4], d: (px, py, pz) => Math.max(Math.hypot(px, py) - 1.72, Math.abs(pz) - 0.16) });
    const pd = placeAt(c0, [x, y, n]); S.surface(`scroll end ${i}`, disc, { place: pd, tris: 90, ao: 0.1, whole: true, skin: s0, paint: () => ({ m: 'paper', s: 0.42 }) });
    decal(S, `scroll coil ${i}`, disc, { pts: spiral([0, 0, 0.2], [1, 0, 0], [0, 1, 0], { r: 1.45, r1: 0.2, turns: 2.6 }), w: 0.13, seg: 30, across: 1, m: 'cord', s: 0.25, lift: 0.05, ao: 0, place: pd, skin: s0 });
  }
}

function head(S, R) {
  S.surface('head', HF, {
    tris: 3100, crease: 1.0, ao: 0.35, colour: 2.4, error: 0.022, whole: true, skin: (p) => { const k = ss(28.0, 30.2, p[2] - 0.1 * p[1]); return [['neck', 1 - k], ['head', k]]; },
    paint: (p, n, { cav, ridge }) => {
      const x = Math.abs(p[0]); const jag = 0.13 * Math.sin(p[1] * 5 + p[2] * 2) + 0.08 * Math.sin(p[1] * 11 + x * 3);
      const top = p[1] < -6.4 ? 31.35 + 0.3 * ss(0.5, 1.4, x) : 31.9 + 0.26 * (p[1] + 6.4) + 0.05 * (x - 3); // along the lip, under the eye, up over the cheek
      if (p[1] < 0.2 + 2 * jag && p[2] < top + jag) return { m: 'cream', s: 0.87 - 0.5 * cav + 0.06 * n[2] - 0.32 * ss(0, -0.85, n[2]) };
      const tick = [x - 1.55 - 0.28 * (p[2] - 35.3), (p[2] - 35.25)]; if (p[1] < -4 && Math.hypot(tick[0] / 0.36, tick[1] / 0.72) < 1) return { m: 'cream', s: 0.92 };
      return furPaint(p, n, { cav, ridge });
    },
  });
  for (const o of [1, -1]) for (let i = 0; i < 4; i++) {
    const z = 32.5 - i * 0.7; const y0 = -0.7 - 0.35 * i; let q = 8; while (HF.at(q, y0, z) > 0.02 && q > 0) q -= 0.04; const n = HF.grad(q, y0, z, 0.5); const d = unit([-0.05, 1, -0.45 - 0.12 * i]); const L = 1.9; const P = [add([q, y0, z], mul(n, -0.12)), add([q, y0, z], add(mul(d, L * 0.5), mul(n, 0.12))), add([q, y0, z], add(mul(d, L), mul(n, -0.05)))];
    lockOf(S, `cheek ${o}${i}`, { pts: P.map((p) => [p[0] * o, p[1], p[2]]), out: [n[0] * o, n[1], n[2]], W: 0.66, seg: 4, m: 'cream', base: 0.82, tipS: 0.88, flank: 0.1, full: 0.35, ao: 0.2, skin: headW }, R, 2);
  }
}

function face(S) {
  const look = process.argv[1]?.endsWith('look.mjs');   // a still look shows the open eyes and the smile only
  const line = (name, joint, pts, w, m = 'ink') => S.sweep(name, { pts, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s: 0.25 }), skin: only(joint) });
  for (const s of SIDES) {
    const E = EYES[s]; const pl = placeAt(E.at, E.axes); const o = sideOf(s);
    const e = field([-2, -1, -2.1], [2, 1, 2.1], 0.08); e.add(ell([1.45, 0.62, 1.5], [0, 0, 0]));
    S.surface(`eye ${s}`, e, {
      tris: 520, place: pl, ao: 0, occludes: false, colour: 2.4, error: 0.035, skin: only(`eye${s}`),
      paint: (p) => {
        const x = p[0] * o; const lid = 0.78 + 0.2 * x;                                           // the upper lid slants down to the nose: it is concentrating
        if (p[2] > lid + 0.17) return { m: 'fur', s: 0.56 }; if (p[2] > lid - 0.06 || Math.hypot(p[0] / 1.45, p[2] / 1.5) > 0.92) return { m: 'ink', s: 0.1 };
        if (Math.hypot((p[0] + 0.3) / 0.3, (p[2] - 0.12) / 0.36) < 1) return { m: 'white', s: 1, glow: 0.35 }; if (Math.hypot((p[0] - 0.42) / 0.15, (p[2] + 0.62) / 0.18) < 1) return { m: 'white', s: 1, glow: 0.2 };
        if (x > 0 && Math.hypot((x + 0.3) / 1.22, p[2] / 1.5) > 1) return { m: 'white', s: 0.95 };
        return { m: 'eye', s: Math.hypot((x + 0.12) / 0.62, (p[2] + 0.1) / 0.85) < 1 ? 0 : mix(0.16, 0.9, ss(0.3, -1.2, p[2])), glow: 0.1 * ss(0, -1, p[2]) };
      },
    });
    const at = (x, z) => add(pl.p([x, 0, z]), mul(E.axes[1], -0.34 + 0.1 * x * x));
    if (!look) { line(`shut ${s}`, `shut${s}`, [[-1.25, 0.0], [-0.65, -0.5], [0, -0.66], [0.65, -0.5], [1.25, 0.0]].map(([x, z]) => at(x, z - 0.1)), 0.22); line(`happy ${s}`, `happy${s}`, [[-1.25, -0.5], [-0.7, 0.32], [0, 0.66], [0.7, 0.32], [1.25, -0.5]].map(([x, z]) => at(x, z - 0.1)), 0.24); }
  }
  const N = faceAt(0, 31.6).p; const n = field(add(N, [-1.5, -1.2, -1.2]), add(N, [1.5, 1.2, 1.2]), 0.1); n.add(ell([0.92, 0.65, 0.6], add(N, [0, 0.05, 0.05]))); n.add(ell([0.42, 0.42, 0.45], add(N, [0, 0.1, -0.35])), 0.3);
  S.surface('nose', n, { tris: 220, ao: 0, skin: headW, colour: 1.5, paint: (p, q) => ({ m: 'nose', s: Math.hypot((p[0] + 0.24) / 0.4, (p[2] - N[2] - 0.42) / 0.17) < 1 ? 1 : 0.48 + 0.2 * q[2] }) });
  line('philtrum', 'head', [add(N, [0, -0.05, -0.55]), LIPAT(0)], 0.1); line('smile', 'smile', [-2.3, -1.6, -0.8, 0, 0.8, 1.6, 2.3].map(LIPAT), 0.14);
  const Q = faceAt(0, 29.75).p; const o = field(add(Q, [-1.6, -1.2, -1.7]), add(Q, [1.6, 1.6, 1.3]), 0.09); o.add(ell([1.1, 0.65, 1.0], add(Q, [0, 0.28, -0.15]))); o.sub(rbox([3, 3, 1], add(Q, [0, 0, 1.2]), 0.1), 0.12);
  if (!look) S.surface('mouth', o, { tris: 260, ao: 0, occludes: false, colour: 2, skin: only('mouth'), paint: (p) => { const z = p[2] - Q[2] + 0.15; return Math.hypot(p[0] / 0.94, z / 0.84) > 1 || z > 0.3 ? { m: 'ink', s: 0.2 } : Math.hypot(p[0] / 0.65, (z + 0.62) / 0.46) < 1 ? { m: 'mouth', s: 0.95 } : { m: 'mouth', s: 0.3 }; } });
  // whiskers: two fine strokes a side
  for (const s of [1, -1]) for (let i = 0; i < 2; i++) { const p = faceAt(1.9 * s, 30.9 - i * 0.55).p; S.sweep(`whisker ${s}.${i}`, { pts: [p, add(p, [1.6 * s, -0.5, 0.1 - 0.15 * i]), add(p, [3.2 * s, -0.1, -0.2 - 0.4 * i])], seg: 4, sides: 3, occludes: false, ao: 0, caps: false, width: (t) => 0.08 * (1 - 0.7 * t), paint: () => ({ m: 'ink', s: 0.5 }), skin: headW }); }
}

function ears(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const c = add(J.ear[s], [o * 0.45, -0.2, 1.0]); const n = unit([o * 0.45, -0.88, 0.1]); const x = across([1, 0, -0.3 * o], n); let z = cross(x, n); if (z[2] < 0) z = mul(z, -1);
    const e = field([-2.8, -1.6, -2.9], [2.8, 1.6, 2.9], 0.14); e.add(ell([1.95, 0.95, 2.15], [0, 0, 0])); e.sub(ell([1.38, 0.9, 1.52], [0, -0.8, -0.1]), 0.15);
    S.surface(`ear ${s}`, e, { place: placeAt(c, [x, mul(n, -1), z]), tris: 420, ao: 0.35, crease: 0.5, whole: true, colour: 1.8, skin: (p) => { const k = ss(-1.0, 0.4, dot(sub(p, J.ear[s]), z)); return [['head', 1 - k], [`ear${s}`, k]]; }, paint: (p, q, { cav }) => { const r = Math.hypot(p[0] / 1.42, (p[2] + 0.1) / 1.56); return p[1] < 0.18 ? (r < 0.97 ? { m: 'inner', s: 0.64 - 0.5 * cav + 0.1 * p[2] } : p[1] < -0.06 ? { m: 'cream', s: 0.86 } : { m: 'fur', s: 0.6 }) : { m: 'fur', s: 0.54 + 0.16 * q[2] }; } });
  }
}

const BAND = 0.565; const TIP = 0.745;   // where the cream begins, and the ink
function tail(S, R) {
  const up = [0, 1, 0.05];
  S.sweep('tail', {
    pts: TAIL, seg: 52, sides: 13, up, ao: 0.4, whole: true, width: (t) => spline1(TAIL_R, t), bump: (t, a) => 0.035 * Math.sin(a * 6) * ss(BAND - 0.03, BAND + 0.08, t), skin: (p, { t }) => tailW(t),
    paint: ({ t, a, n }) => { const j = 0.012 * Math.sin(a * 7) + 0.01 * Math.sin(a * 12 + 1); return t > TIP + j ? { m: 'brush', s: 0.36 + 0.3 * n[2] + 0.1 * Math.sin(a * 6) } : t > BAND + 1.6 * j ? { m: 'cream', s: 0.82 + 0.12 * n[2] + 0.06 * Math.sin(a * 6) } : { m: 'fur', s: 0.53 + 0.22 * n[2] + 0.05 * Math.sin(a * 5 + t * 24) }; },
  });
  // hair that leaves the tail where the colours change: cream over the blue, ink over the cream, all running to the point
  const ring = (name, u0, du, n, m, W, base, tipS, back) => { for (let i = 0; i < n; i++) {
    const a = ((i + (R() - 0.5) * 0.3) / n) * 2 * Math.PI; const dd = du * (0.8 + 0.4 * R());
    const at = (t, k) => { const u = clamp(u0 + (back ? -1 : 1) * dd * t, 0, 0.995); const c = spline(TAIL, u); const T = unit(sub(spline(TAIL, Math.min(1, u + 0.01)), spline(TAIL, u - 0.01))); const e = across(up, T); const b = cross(T, e); const o = add(mul(b, Math.cos(a)), mul(e, Math.sin(a))); return { p: add(c, mul(o, spline1(TAIL_R, u) * k)), o }; };
    lockOf(S, `${name} ${i}`, { pts: [at(0, 0.9).p, at(0.4, 1.04).p, at(0.75, 1.05).p, at(1, 1.0).p], out: at(0.4, 1).o, W, seg: 4, m, base, tipS, tone: (R() - 0.5) * 0.06, flank: 0.12, full: 0.4, ao: 0.3, skin: (p, { t }) => tailW(clamp(u0 + (back ? -1 : 1) * dd * t, 0, 0.97)) }, R, 1);
  } };
  ring('band back', BAND + 0.03, 0.075, 9, 'cream', 0.85, 0.82, 0.86, true); ring('ink back', TIP + 0.03, 0.07, 8, 'brush', 0.85, 0.4, 0.42, true); ring('brush a', TIP + 0.02, 0.2, 8, 'brush', 0.95, 0.32, 0.58, false); ring('brush b', TIP + 0.1, 0.15, 7, 'brush', 0.75, 0.32, 0.6, false);
}

function drops(S) {
  const [x, y, z] = J.drop;
  for (const [i, [dx, dz, k]] of [[0.1, -3.4, 1], [-1.7, -1.7, 0.6]].entries()) { const c = [x + dx, y, z + dz]; const f = field(sub(c, [1.4, 1.4, 1.6]), add(c, [1.4, 1.4, 2.6]), 0.12); f.add(ell([0.95 * k, 0.95 * k, 1.1 * k], c)); f.add(cone(add(c, [0, 0, 0.4 * k]), add(c, [0, 0, 2.2 * k]), 0.7 * k, 0.06), 0.4);
    S.surface(`drop ${i}`, f, { tris: 160, ao: 0.1, colour: 1.5, whole: true, occludes: false, skin: only('drop'), paint: (p, n) => ({ m: 'drop', s: Math.hypot((p[0] - c[0] + 0.35 * k) / (0.26 * k), (p[2] - c[2] - 0.25 * k) / (0.42 * k)) < 1 && n[1] < 0 ? 1 : 0.42 + 0.25 * n[2] }) }); }
}

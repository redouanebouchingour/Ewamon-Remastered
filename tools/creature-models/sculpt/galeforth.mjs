// Galeforth (Flying, the wind raptor Puffinch and Gustling grow into): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a proud raptor standing square on two orange legs with dark talons; a big tan head, the face and brow cream, a curl of wind
// drawn on the forehead, fierce orange eyes under a slanted lid, a hooked orange beak; one long cream crest blade that rises off the brow and
// sweeps back over the head, its tip hooking down; ragged cream tufts behind the eyes; a red scarf knotted at the nape, its bib a point on the
// breast, its two ends streaming; a cream breast in ragged feathers; broad wings held half open, tan with a cream leading edge, a brown band and cream
// tips; two cream streamers for a tail, each ending in a curled red tuft. The back is all tan.
// In the art the scarf and the tail blow to its left: here they stream behind it and out to that side.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, chainW, decal, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  tan: [[0, '#5e2c0a'], [0.22, '#965014'], [0.45, '#cc7a28'], [0.65, '#e89640'], [0.85, '#f8ae58'], [1, '#ffcc8a']],
  cream: [[0, '#965a26'], [0.3, '#d8964c'], [0.6, '#f8c87e'], [0.85, '#ffdc9e'], [1, '#ffecc2']],
  brown: [[0, '#341606'], [0.4, '#66340f'], [0.7, '#8e5022'], [1, '#b87440']],
  red: [[0, '#4c0c08'], [0.3, '#8e1e12'], [0.6, '#d0361e'], [0.85, '#f05a38'], [1, '#ff8c68']],
  bill: [[0, '#7a2a04'], [0.4, '#d8600e'], [0.75, '#ff8c22'], [1, '#ffc074']],
  foot: [[0, '#7a2c06'], [0.4, '#cc5c10'], [0.75, '#f8862a'], [1, '#ffb870']],
  claw: [[0, '#1c1614'], [0.5, '#54443c'], [1, '#94806e']],
  iris: [[0, '#8a2c04'], [0.5, '#f07414'], [1, '#ffb244']],
  mouth: [[0, '#3c0c0a'], [0.5, '#a8382c'], [1, '#f08a74']],
  ink: [[0, '#0e0a0a'], [1, '#3c2a22']],
  white: [[0, '#c8b49c'], [1, '#ffffff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  body: [0, 0.8, 11.0], chest: [0, 0.2, 16.4], neck: [0, -0.4, 22.6], head: [0, -1.0, 26.0], hip: lr([3.6, 0.4, 11.4]), knee: lr([4.2, -1.6, 7.6]), ankle: lr([4.4, 0.6, 3.4]),
  wing: lr([5.6, 0.2, 22.2]), wing2: lr([11.6, -0.2, 21.6]), crest: [[1.4, -0.4, 35.4], [4.4, 3.2, 35.8], [8.0, 5.8, 35.6]],
  s: [[1.0, 5.2, 24.6], [4.6, 8.6, 26.0], [8.2, 10.8, 26.6]], t: [[0.8, 5.2, 23.8], [3.8, 9.0, 22.8], [7.0, 11.4, 21.8]],
  a: [[1.8, 7.0, 11.8], [7.4, 11.6, 14.4], [12.6, 13.0, 13.4]], b: [[1.2, 7.2, 10.4], [6.6, 12.4, 10.6], [11.0, 14.2, 7.8]],
};
export const HEAD = { at: [0, -1.4, 30.0], pitch: 2, k: 2.35 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k); const headFlip = placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k);
const EYE = [1.26, -1.62, 0.14];
J.jaw = headPlace.p([0, -0.6, -0.75]);
/** The eyes' frames: x across to its left, y into the head, z up the face; turned out to the sides, the outer corner a little up. */
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit([-o * 0.54, 0.86, 0]); const x0 = across([1, 0, 0], y); const z0 = cross(x0, y); const t = o * 10 * DEG; const x = add(mul(x0, Math.cos(t)), mul(z0, Math.sin(t))); return [s, { at: headPlace.p(add([o * EYE[0], EYE[1], EYE[2]], mul(y, -0.17))), axes: [x, y, cross(x, y)].map((a) => headPlace.n(a)) }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at };

const bodyW = skinBy([['body', ell([6.4, 6.0, 4.8], [0, 0.8, 11.0])], ['chest', ell([6.2, 5.6, 4.8], [0, -0.4, 18.2])], ['neck', cone([0, -0.8, 23.6], [0, -1.0, 26], 4.2, 3.6)]], 2.6);
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(732); const jit = (a) => (R() * 2 - 1) * a;
  const f = body(S, jit); legs(S, jit); head(S, jit); crest(S); scarf(S, f); wings(S, jit); tail(S);
  return S.finish({ aoGain: 0.65, lift: 0.14, cull: 0.003 });
}

function body(S, jit) {
  const f = field([-9, -9, 5.4], [9, 11, 29], 0.24); const scale = lap(12, 0.62, 0.4);
  f.add(ell([6.4, 6.0, 6.0], [0, 0.6, 12.4])); f.add(ell([7.0, 5.8, 4.8], [0, -0.7, 18.4]), 2.6); f.add(cone([0, -0.4, 21], [0, -1.0, 27.0], 4.4, 3.4), 2.4); f.add(cone([0, 2, 11.4], [0, 7.4, 10.4], 3.8, 1.8), 2.4);
  f.warp([-9, -9, 6], [9, 11, 24], (x, y, z) => 0.24 * ss(0.15, 1, scale(x, y, z).h) - 0.1);
  S.surface('body', f, { tris: 2700, crease: 0.8, ao: 0.4, error: 0.03, whole: true, skin: bodyW, paint: (p, n, { cav }) => { const s = scale(...p); return { m: 'tan', s: 0.6 + 0.24 * ss(0.05, 0.95, s.h) - 0.42 * cav + 0.1 * n[2] - 0.16 * ss(11, 7, p[2]) }; } });
  // the breast: one cream skin whose edge breaks into ragged feathers, a few more lifting off the middle of it
  const lo = [-9, -10.4, 4.4]; const h = 0.22; const g = field(lo, [9, 1.6, 25], h); const [nx, ny, nz] = g.n; let o = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, o++) { const q = [lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]; const c = q[1] > -0.6 ? 3 : (Math.hypot(q[0] / 4.9, (q[2] - 16.4) / 9.4) - 1) * 4.4; g.v[o] = c > 1.2 ? c : Math.max(f.at(...q) - 0.14, c); }
  const put = (x, z, dx, dz, L, W, off) => { const q = snap(f, [x, -6.4, z], off); const out = f.grad(...q, 0.8); g.add(tuft(q, add(across([dx, 0, dz], out), mul(out, 0.12)), out, L, W, 2.6), 0.35); };
  for (const m of [1, -1]) for (const [x, z, dx, dz, L] of [[4.3, 20.6, 0.8, -0.7, 2.8], [4.9, 18.4, 0.8, -0.8, 3.2], [4.9, 16.0, 0.7, -0.9, 3.2], [4.6, 13.6, 0.55, -1, 3.2], [3.8, 11.4, 0.4, -1, 3.2], [2.6, 9.6, 0.2, -1, 3.0], [0.9, 8.8, 0.05, -1, 3.0], [2.4, 19.0, 0.2, -1, 3.0], [3.2, 15.8, 0.25, -1, 3.0], [1.2, 16.6, 0.05, -1, 3.0], [2.0, 13.0, 0.15, -1, 2.8]]) put(m * x + jit(0.2), z + (m > 0 ? 0 : 0.7) + jit(0.3), m * dx, dz, L * (1 + jit(0.15)), 1.35, 0.05);
  S.surface('breast', g, { tris: 1600, crease: 0.8, ao: 0.3, error: 0.03, whole: true, skin: bodyW, paint: (p, n, { cav, ridge }) => ({ m: 'cream', s: 0.82 - 0.5 * cav + 0.12 * (ridge - 0.3) + 0.1 * n[2] - 0.16 * ss(12, 8, p[2]) }) });
  return f;
}

function legs(S, jit) {
  const { f, c } = footOf({ top: 6.6, toes: [[-2.7, -3.4], [0, -4.4], [2.7, -3.4]], r: 1.0, shank: 1.0, hind: 2.4, claw: 1.5, bend: 0.7 });
  for (const s of SIDES) {
    const o = sideOf(s); const t = o * 12 * DEG; const place = placeAt([J.ankle[s][0], J.ankle[s][1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s];
    S.surface(`foot ${s}`, f, { tris: 700, place, crease: 0.5, ao: 0.3, whole: true, skin: (p) => { const w = ss(4.8, 3.0, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => ({ m: 'foot', s: 0.66 - 0.6 * cav + 0.18 * n[2] + 0.05 * Math.sin((p[2] > 2 ? p[2] : p[1]) * 7) }) });
    S.surface(`claws ${s}`, c, { tris: 260, place, ao: 0.15, whole: true, skin: () => [[`foot${s}`, 1]], paint: (p, n) => ({ m: 'claw', s: 0.45 + 0.3 * n[2] }) });
    const w2 = (p) => { const w = ss(9.4, 7.0, p[2]); return [[`leg${s}`, 1 - w], [`shin${s}`, w]]; }; const th = field([Math.min(o * -0.2, o * 8.4), -5.6, 4.6], [Math.max(o * -0.2, o * 8.4), 5, 15], 0.24); th.add(cone(add(h, [0, 0, 0.4]), k, 3.3, 2.3)); th.add(cone(k, add(a, [0, -0.2, 2.6]), 2.2, 1.3), 0.8);
    S.surface(`thigh ${s}`, th, { tris: 400, ao: 0.5, whole: true, paint: () => ({ m: 'tan', s: 0.6 }), skin: (p) => { const b = ss(13.6, 11.6, p[2]); return [['body', 1 - b], ...w2(p).map(([j, x]) => [j, x * b])]; } });
    for (const [row, [z, r, n, L]] of [[11.0, 3.0, 8, 3.8], [8.8, 2.5, 7, 3.4], [7.2, 1.9, 6, 2.7]].entries()) for (let i = 0; i < n; i++) {
      const u = clamp((11.4 - z) / 8); const c0 = spline([h, k, a], u); const an = (i / n) * Math.PI * 2 + row * 0.5; const out = [Math.cos(an), Math.sin(an), 0]; const root = [c0[0] + out[0] * r * 0.8, c0[1] + out[1] * r * 0.85, z + 0.4]; const d = unit([out[0] * 0.34, out[1] * 0.34, -1]); const inner = out[0] * o < -0.1 && out[1] < 0.2;
      feather(S, `thigh ${s} ${row}.${i}`, { root, tip: add(root, mul(d, L * (1 + jit(0.12)))), W: 1.4, bow: mul(out, 0.4), face: across(out, d), m: inner ? 'cream' : 'tan', sharp: 1.6, seg: 4, col: (q) => 0.5 + 0.36 * q, tone: jit(0.04), skin: w2 });
    }
  }
}

function head(S, jit) {
  const f = raptor(S, { place: headPlace, flipPlace: headFlip, skin: headW, eye: null, bill: [0.92, 0.96], tris: 1700, h: 0.07, billTris: 700, ridge: 0.72, extra: (q) => { q.add(ell([1.75, 1.95, 1.45], [0, 0.05, 0.75]), 0.5); for (const s of SIDES) { const o = sideOf(s); q.add(ell([0.84, 0.16, 0.76], [o * EYE[0], EYE[1], EYE[2]], EYES[s].axes), 0.25); } }, paint: (p, n, { cav, ridge }) => ({ m: 'tan', s: 0.74 - 0.7 * cav + 0.2 * (ridge - 0.2) + 0.12 * n[2] }) });
  const at = { place: headPlace, crease: 0.45, ao: 0.3, whole: true, skin: headW, th: 0.05, error: 0.02 }; const cream = (p, n, { cav }) => ({ m: 'cream', s: 0.84 - 0.6 * cav + 0.1 * n[2] });
  // the cream face, ragged behind, and the cream brow
  skinOver(S, 'face', f, { ...at, tris: 900, cut: (x, y, z) => { const a = Math.abs(x); return Math.max(z - 0.62 - 0.1 * a, y + 0.34 + 0.35 * z - 0.26 * Math.abs(((z * 1.5) % 1 + 1) % 1 - 0.5)) * 0.9; }, paint: cream });
  skinOver(S, 'brow', f, { ...at, tris: 500, cut: (x, y, z) => Math.max(Math.abs(x) - 0.95 * Math.sqrt(clamp((y + 2.2) / 1.5)) + 0.03, 0.4 - z, y - 0.5), h: 0.09, paint: cream });
  decal(S, 'wind curl', f, { pts: Array.from({ length: 15 }, (_, i) => { const t = i / 14; const a = -2.2 + t * 7.4; const r = 0.66 * (1 - t * 0.78); return [r * Math.cos(a) * 0.95, -1.55 + 0.35 * r * Math.sin(a), 1.35 + r * Math.sin(a) * 0.72]; }), w: (t) => 0.075 * (0.5 + 0.5 * Math.sin(Math.PI * t) ** 0.5), seg: 30, across: 1, m: 'tan', s: 0.4, lift: 0.09, skin: headW, place: headPlace });
  for (const s of SIDES) { fierceEye(S, s, EYES[s], [2.05, 1.85], { cut: 0.26, slope: 0.46, look: [-0.35, -0.3], r: 0.74, pupil: 0.44 }); if (!process.env.LOOK) lashesOn(S, f, s); }
  // tufts behind the cheeks
  for (const o of [1, -1]) for (const [i, [x, y, z, dx, dy, dz, L, W, m]] of [[1.75, 0.0, 0.9, 0.55, 1, 0.42, 2.3, 0.62, 'cream'], [1.85, -0.1, 0.3, 0.6, 1, 0.12, 2.2, 0.62, 'cream'], [1.85, -0.2, -0.4, 0.6, 1, -0.2, 1.9, 0.6, 'cream'], [1.6, -0.2, -1.0, 0.55, 0.9, -0.5, 1.7, 0.6, 'cream'], [1.35, 0.7, 1.5, 0.3, 1, -0.35, 1.9, 0.7, 'tan'], [1.75, 0.9, 0.9, 0.35, 0.9, -0.7, 1.8, 0.7, 'tan'], [1.7, 1.2, 0.0, 0.3, 0.55, -1, 1.7, 0.7, 'tan'], [0.6, 1.6, 1.7, 0.12, 1, -0.6, 1.9, 0.72, 'tan'], [0.6, 2.2, 0.8, 0.1, 0.55, -1, 1.8, 0.72, 'tan'], [0.6, 2.3, -0.1, 0.1, 0.4, -1, 1.7, 0.72, 'tan']].entries()) {
    const d = headPlace.n(unit([o * dx, dy, dz])); const r = headPlace.p([o * x * 0.86, y, z]); const k = HEAD.k * 0.72; feather(S, `tuft ${o}.${i}`, { root: r, tip: add(r, mul(d, L * k * (m === 'cream' ? 1.35 : 1.15) * (1 + jit(0.12)))), W: W * k * 1.2, bow: headPlace.n([o * 0.5, 0, 0.2]), face: across(headPlace.n([o, 0.1, 0.45]), d), T: 0.3, m, sharp: 0.85, seg: 6, col: (t) => 0.62 + 0.3 * t, tone: jit(0.04), skin: headW });
  }
}
/** The shut and the happy eye of a head built in its own frame: dark lash lines on the lid. */
function lashesOn(S, f, s) {
  const E = EYES[s]; const inv = (p) => { const q = mul(sub(p, HEAD.at), 1 / HEAD.k); return HB.map((a) => dot(a, q)); };
  for (const [name, z] of [['shut', (x) => -0.5 * (1 - x * x) - 0.15], ['happy', (x) => 0.62 * (1 - x * x) - 0.5]]) { const pts = [-1, -0.55, 0, 0.55, 1].map((x) => headPlace.p(snap(f, inv(placeAt(E.at, E.axes).p([x * 1.7, -0.4, z(x) * 1.2])), 0.03))); S.sweep(`${name} ${s}`, { pts, seg: 12, sides: 6, up: mul(E.axes[1], -1), width: (t) => 0.24 * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: 0.15, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.2 }), skin: () => [[`${name}${s}`, 1]] }); }
}

/** The one long blade off its brow, over the head and back, hooking down at the tip. */
function crest(S) {
  // widest over the brow, lying along the crown, then off the back of the head to its left, thinning all the way to a hooked point
  const pts = [[0, -5.3, 31.6], [0.1, -4.6, 33.6], [0.7, -2.2, 35.3], [2.2, 0.8, 35.9], [4.8, 3.6, 36.2], [8.0, 5.8, 36.0], [10.8, 7.0, 34.4], [12.2, 7.4, 31.6], [12.2, 7.2, 29.0]];
  const taper = (t) => (1 - t ** 1.7) + 0.004; const lean = (t) => unit([0.95 * ss(0.3, 0.8, t), -1.0 + 0.75 * ss(0.05, 0.4, t), 0.35 + 0.65 * ss(0.02, 0.25, t)]);
  const skin = (p, { t }) => chainW('crest', 3, 'head', Math.max(0, (t - 0.2) / 0.8));
  S.sweep('crest', { pts, seg: 30, sides: 8, up: lean, round: 0.12, caps: false, ao: 0.2, width: (t) => 2.75 * (0.55 + 0.45 * ss(0, 0.12, t)) * taper(t), thick: (t) => 0.62 * (0.4 + 0.6 * ss(0, 0.12, t)) * taper(t) ** 0.7, paint: ({ side: x, top }) => ({ m: 'cream', s: 0.84 + 0.08 * top - 0.22 * Math.abs(x) ** 4 - 0.12 * ss(0.12, 0.0, Math.abs(x)) }), skin });
  // its own short barbs along both edges, so it grows out of the head and does not lie on it
  for (const [i, [t, o, L, W, m]] of [[0.1, 1, 4.6, 1.15, 'cream'], [0.1, -1, 4.6, 1.15, 'cream'], [0.22, 1, 5.0, 1.15, 'cream'], [0.22, -1, 5.0, 1.1, 'cream'], [0.34, -1, 4.8, 1.0, 'cream'], [0.36, 1, 4.6, 0.95, 'cream'], [0.16, 1, 4.4, 1.3, 'tan'], [0.16, -1, 4.4, 1.3, 'tan'], [0.3, 1, 4.6, 1.3, 'tan'], [0.3, -1, 4.8, 1.3, 'tan']].entries()) {
    const c = spline(pts, t); const d0 = unit(sub(spline(pts, t + 0.05), spline(pts, t - 0.05))); const up = across(lean(t), d0); const b = cross(d0, up); const out = m === 'tan' ? 1.15 : 0.72; const side = mul(b, o * 2.75 * taper(t) * out * (b[0] < 0 ? -1 : 1)); const root = add(add(c, side), mul(up, m === 'tan' ? -0.75 : -0.2)); const d = unit(add(d0, add(mul(unit(side), 0.3), mul(up, m === 'tan' ? -0.12 : -0.05))));
    feather(S, `crest barb ${i}`, { root, tip: add(root, mul(d, L)), W, T: 0.34, bow: mul(up, 0.35), face: across(up, d), m, sharp: 0.9, seg: 6, col: (q) => (m === 'tan' ? 0.7 : 0.8) + 0.08 * q, skin: () => skin(null, { t: t + 0.04 }) });
  }
}

function scarf(S, body) {
  // wound round the neck, sagging folds; the bib comes to a point on the breast
  const f = field([-7.6, -9.6, 15.2], [7.6, 8.6, 28.6], 0.2); const w = (p) => { const k = ss(21, 24.6, p[2]) * ss(-6.4, -4.4, p[1] - 0.2 * (p[2] - 21)); return [['chest', 1 - k], ['neck', k]]; };
  for (let i = 0; i < 26; i++) { const at = (q, dz, r) => { const a = (q / 26) * Math.PI * 2; return [Math.sin(a) * 5.0 * r, -0.7 - Math.cos(a) * 4.8 * r, 24.7 + dz - 0.7 * Math.cos(a)]; }; f.add(cone(at(i, 0.6, 0.98), at(i + 1, 0.6, 0.98), 1.25), 0.3); f.add(cone(at(i, -0.7, 1.08), at(i + 1, -0.7, 1.08), 1.2), 0.25); }
  const bib = field([-7, -9.4, 15.4], [7, 8.4, 26], 0.2); { const [nx, ny, nz] = bib.n; let o = 0; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, o++) { const p = [-7 + i * 0.2, -9.4 + j * 0.2, 15.4 + k * 0.2]; const c = p[1] < 0 ? Math.max((Math.abs(p[0]) - (p[2] - 16.6) * 0.8) * 0.75, p[1] + 0.6, p[2] - 25) : Math.max((Math.abs(p[0]) - (p[2] - 19.8) * 0.95) * 0.7, 1.4 - p[1], p[2] - 25); bib.v[o] = c > 1.2 ? c : Math.max(body.at(...p) - 1.15 - 0.2 * Math.sin(p[2] * 2.1 - Math.abs(p[0]) * 1.6), c); } }
  f.add({ lo: bib.lo, hi: bib.hi, d: (x, y, z) => bib.at(x, y, z) }, 0.5); f.add(ell([1.9, 1.3, 1.5], [0.8, 5.2, 24.2]), 0.3);
  f.warp(f.lo, f.hi, (x, y, z) => 0.13 * Math.sin(Math.atan2(x, -y) * 3 + z * 2.6));
  S.surface('scarf', f, { tris: 1900, crease: 0.9, ao: 0.4, error: 0.03, whole: true, skin: w, paint: (p, n, { cav, ridge }) => ({ m: 'red', s: 0.66 - 0.7 * cav + 0.3 * (ridge - 0.3) + 0.14 * n[2] }) });
  // the two ends, streaming
  const end = (j, pts) => S.sweep(`scarf end ${j}`, { pts, seg: 20, sides: 8, up: (t) => [0.15, (j === 's' ? -0.42 : 0.62) + 0.4 * Math.sin(t * 5), 1], round: 0.5, caps: false, ao: 0.35, width: (t) => 2.7 * (0.34 + 0.66 * ss(0, 0.5, t)) * (1 - ss(0.6, 1, t) ** 1.6 * 0.97), thick: (t) => 0.42 * (1 - 0.7 * ss(0.6, 1, t)), bump: (t, a) => 0.12 * Math.sin(a * 3 + t * 9), paint: ({ t, side: x, top }) => ({ m: 'red', s: 0.62 + 0.16 * top + 0.12 * Math.sin(x * 5 + t * 7) - 0.2 * Math.abs(x) ** 4 - 0.2 * ss(0.2, 0, t) }), skin: (p, { t }) => chainW(j, 3, 'neck', t) });
  end('s', [[0.6, 4.4, 24.4], [2.6, 7.0, 25.4], [5.6, 9.4, 26.6], [8.6, 11.0, 26.4], [11.4, 12.2, 27.6], [13.6, 12.8, 28.8]]);
  end('t', [[0.4, 4.4, 23.8], [2.2, 7.4, 23.2], [4.8, 10.0, 22.6], [7.6, 11.8, 21.6], [10.0, 13.0, 22.0], [12.0, 13.6, 22.8]]);
}

function wings(S, jit) {
  const band = (t, x) => (t > 0.56 && t < 0.76 ? { m: 'brown', s: 0.6 } : t >= 0.76 ? { m: 'cream', s: 0.78 } : { m: 'tan', s: 0.5 + 0.2 * ss(0.05, 0.4, t) - 0.06 * Math.abs(x) }); const tan = (t) => 0.5 + 0.34 * ss(0.05, 0.9, t);
  wingsOf(S, {
    jit, arm: [[4.0, 0.4, 20.6], [6.2, 0.0, 23.0], [8.8, -0.4, 23.8], [11.2, -0.9, 22.4], [12.8, -1.3, 19.8], [13.6, -1.6, 17.0]], armR: [2.2, 2.3, 2.0, 1.7, 1.2, 0.2], armT: [2.0, 2.0, 1.7, 1.4, 0.9, 0.15], split: [0.4, 0.66], face: [-0.95, -1, 0.05], seg: 10,
    armPaint: ({ side: x, top, t, a }) => (x > 0.15 || (top > 0.4 && t > 0.25) ? { m: 'cream', s: 0.74 + 0.1 * top } : { m: 'tan', s: 0.7 + 0.1 * top - 0.08 * Math.abs(Math.sin(t * 30 + a * 2)) }),
    tips: [[17.6, -3.4, 9.6], [17.2, -2.0, 6.8], [16.0, -0.2, 4.6], [14.4, 1.8, 3.4], [12.6, 3.8, 3.6], [10.8, 5.5, 4.8], [9.2, 7.0, 6.2], [7.8, 8.0, 7.8], [6.6, 8.6, 9.6]],
    flight: (i) => ({ W: 2.0, sharp: 2.0, tone: i % 2 ? -0.05 : 0.03, col: band }),
    rows: [
      { y: -1, n: 10, len: 0.56, W: 1.7, m: 'tan', col: tan, off: 0.7, short: 1.05 }, { y: -1, n: 8, len: 0.36, W: 1.6, m: 'tan', col: (t) => tan(t) + 0.06, off: 1.15, short: 1.15 },
      { y: 1, n: 10, len: 0.56, W: 1.7, m: 'tan', col: tan, off: 0.7, short: 1.05 }, { y: 1, n: 8, len: 0.38, W: 1.6, m: 'tan', col: (t) => tan(t) + 0.05, off: 1.1, short: 1.15 }, { y: 1, n: 8, len: 0.22, W: 1.6, m: 'tan', col: (t) => tan(t) + 0.1, off: 1.5, short: 1.2 },
    ],
  });
}

/** Two streamers, a red tuft curled over at the end of each. */
function tail(S) {
  const stream = (name, pts) => S.sweep(`streamer ${name}`, {
    pts, seg: 34, sides: 7, up: (t) => [0.3, -1, 0.7 - 0.4 * t], round: 0.6, caps: false, ao: 0.35,
    width: (t) => (t < 0.7 ? 0.72 : mix(1.9, 0.02, ss(0.78, 1, t)) * (0.45 + 0.55 * ss(0.7, 0.78, t))), thick: (t) => (t < 0.7 ? 0.45 : 0.55 * (1 - 0.95 * ss(0.8, 1, t))),
    paint: ({ t, side: x, top }) => ({ m: t > 0.71 ? 'red' : 'cream', s: 0.7 + 0.14 * top - 0.24 * Math.abs(x) ** 3 }), skin: (p, { t }) => chainW(name, 3, 'body', t),
  });
  stream('a', [[1.2, 5.6, 11.2], [3.6, 9.4, 13.8], [8.0, 12.2, 16.0], [12.2, 13.2, 15.2], [14.4, 13.4, 13.2], [16.4, 13.2, 12.6], [18.0, 13.0, 14.4], [17.4, 13.0, 17.2]]);
  stream('b', [[0.6, 5.8, 10.0], [3.0, 10.2, 11.2], [7.2, 13.2, 11.4], [10.8, 14.6, 9.8], [12.2, 14.8, 7.2], [11.8, 14.6, 5.0], [12.6, 14.2, 2.8], [14.4, 13.8, 1.4]]);
  // the fringe under the rump
  for (let i = 0; i < 7; i++) { const v = (i / 6) * 2 - 1; const d = unit([v * 0.6, 0.75, -0.75]); const r = [v * 3.2, 5.2 - Math.abs(v), 9.8]; feather(S, `rump ${i}`, { root: r, tip: add(r, mul(d, 5.4 - Math.abs(v))), W: 1.6, bow: [0, 0.4, 0.4], face: across([v * 0.3, 0.6, 1], d), m: 'tan', sharp: 1.6, seg: 6, col: (t) => (t > 0.66 ? { m: 'cream', s: 0.76 } : 0.5 + 0.3 * t), skin: () => [['body', 1]] }); }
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
 * An angry eye in layers, all of them cut off by the same slanted lid: a dark rim, the white, an iris with its pupil, one glint. `E` is its frame (x across, z up), w and h its
 * half sizes, `cut` where the lid lies (share of h), `slope` how much it falls towards the beak, `look` [x, z] where the iris sits.
 */
function fierceEye(S, s, E, [w, h], { cut = 0.35, slope = 0, look = [0, 0], r = 0.62, pupil = 0.42, white = 'white', iris = 'iris', glow = 0.1, depth = 1, tris = 1, whiteS = 0.92 } = {}) {
  const o = sideOf(s); const at = { place: placeAt(E.at, E.axes), ao: 0, occludes: false, skin: () => [[`eye${s}`, 1]] }; const box = [[-w - 0.5, -2.4, -h - 0.5], [w + 0.5, 1.4, h + 0.5], 0.1]; const D = depth; const m = Math.min(w, h) * r; const c = [o * look[0], look[1]];
  const a = Math.atan(slope) * o; const lid = (k) => rbox([4 * w, 4, 1.5], [-Math.sin(a) * 1.5, 0, h * cut + k + Math.cos(a) * 1.5], 0.02, [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]]);
  const put = (name, prims, k, n, paint) => { const f = field(...box); f.add(prims); f.sub(lid(k)); S.surface(`${name} ${s}`, f, { ...at, tris: Math.round(n * tris), paint }); };
  put('rim', [ell([w, 0.7 * D, h], [0, 0, 0])], 0, 360, () => ({ m: 'ink', s: 0.15 }));
  put('white', [ell([w * 0.85, 1.0 * D, h * 0.85], [0, 0, 0])], -0.16 * h, 320, (p) => ({ m: white, s: whiteS - 0.2 * ss(0.1, 0.4, p[2] / h), glow: glow * 0.5 }));
  put('iris', [ell([m, 1.0 * D, m], [c[0], -0.2 * D, c[1]])], -0.16 * h, 300, (p) => ({ m: iris, s: 0.5 + 0.45 * ss(0.4, -0.8, (p[2] - c[1]) / m) - 0.2 * ss(0.7, 1, Math.hypot(p[0] - c[0], p[2] - c[1]) / m), glow }));
  put('pupil', [ell([m * pupil, 0.5 * D, m * pupil * 1.25], [c[0], -0.86 * D, c[1]])], -0.16 * h, 130, () => ({ m: 'ink', s: 0.05 }));
  put('glint', [ell([m * 0.26, 0.4 * D, m * 0.3], [c[0] - m * 0.42, -1.0 * D, c[1] + m * 0.3])], -0.06 * h, 70, () => ({ m: 'white', s: 1, glow: 0.3 }));
}
/** A skin of another colour lying on a field, `th` thick, kept where `cut` is negative: a border stays a clean line that way. The rest goes to S.surface (its `place` too). */
function skinOver(S, name, f, { lo = f.lo, hi = f.hi, h = f.h, th = 0.1, cut, ...rest }) {
  const g = field(lo, hi, h); const [nx, ny, nz] = g.n; let o = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, o++) { const p = [lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]; const c = cut(...p); g.v[o] = c > 1.2 ? c : Math.max(f.at(...p) - th, c); }
  S.surface(name, g, rest); return g;
}
/**
 * A feathered wing on both sides: `arm` its spline (left side), `tips` the flight feathers' ends from the hand to the armpit, `rows` of coverts { y, n, len, W,
 * m, col } laid over them (y < 0 on the face, > 0 on the back; `len` the share of the flight feather they cover). flight(i) gives { m, col, W, sharp }.
 */
function wingsOf(S, { arm, armR, armT, tips, rows, flight, jit, armPaint, face: F = [0.12, -1, 0.02], u0 = 0.99, u1 = 0.12, split = [0.42, 0.72], seg = 8 }) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const face = unit([o * F[0], F[1], F[2]]); const A = (u) => X(spline(arm, u)); const N = tips.length;
    const rig = (u) => { const b = ss(0.1, 0, u); const k = ss(split[0], split[1], u); return [['chest', b], [`wing${s}`, (1 - b) * (1 - k)], [`wing2${s}`, (1 - b) * k]]; };
    S.sweep(`wing arm ${s}`, { pts: arm.map(X), seg: 18, sides: 9, up: face, width: (t) => spline1(armR, t), thick: (t) => spline1(armT, t), whole: true, ao: 0.35, bump: (t, a) => 0.06 * Math.abs(Math.sin(t * 40 + a * 2)), paint: (q) => armPaint({ ...q, side: q.side * o }), skin: (p, { t }) => rig(t) });
    const uAt = (v) => mix(u0, u1, v ** 0.9); const tipAt = (v) => { const k = v * (N - 1); const a = Math.floor(k); return lerp3(X(tips[a]), X(tips[Math.min(N - 1, a + 1)]), k - a); };
    for (let i = 0; i < N; i++) {
      const v = i / (N - 1); const u = uAt(v); const root = A(u); const tip = add(tipAt(v), [jit(0.2), 0, jit(0.2)]); const d = unit(sub(tip, root)); const side = cross(face, d); const q = flight(i, v);
      feather(S, `flight ${s}.${i}`, { root: add(root, [0, 0.3 + 0.05 * i, 0]), tip, W: 1.35, bow: add(mul(side, o * -0.5 * (1 - v * 1.4)), [0, 0.45, 0]), face, seg, tone: jit(0.03), sharp: 1.7, skin: () => rig(Math.max(0.14, u)), ...q });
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
/** Feathers lapping down a body in rows, as { h: 0 at the tucked root .. 1 at the free tip, q: across it }: `n` round it, `f` rows a unit, the axis at `y0`. */
const lap = (n, f, y0 = 0) => (x, y, z) => {
  const a = Math.atan2(x, -(y - y0)) / (Math.PI * 2); const v = z * f + 40; let row = Math.floor(v); let t = v - row; const at = (r) => ((((a * n + (r % 2) * 0.5) % 1) + 1) % 1) - 0.5; let q = at(row);
  if (t < 0.72 * (2 * Math.abs(q)) ** 1.7) { row -= 1; t += 1; q = at(row); }
  return { h: 1 - t / 1.72, q };
};
/** A flat lock of down to grow out of a field: `at` on the skin, along `d`, its broad side facing `out`, `L` long and 2 `W` wide at the root. */
function tuft(at, d, out, L, W, k = 1.9) {
  const t = unit(d); const n = across(out, t); const a = cross(t, n); const tip = add(at, mul(t, L));
  return {
    lo: at.map((v, i) => Math.min(v, tip[i]) - W), hi: at.map((v, i) => Math.max(v, tip[i]) + W),
    d: (x, y, z) => { const q = [x - at[0], y - at[1], z - at[2]]; const u = dot(q, t); const r = Math.hypot(dot(q, a), dot(q, n) * k); return (u < 0 ? Math.hypot(r, u) - W : u > L ? Math.hypot(r, u - L) : r - W * (1 - u / L) ** 0.85) * 0.62; },
  };
}

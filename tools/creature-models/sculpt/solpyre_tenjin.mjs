// Solpyre Tenjin (Fire / Flying, the heavenly form): sculpted (src/sculpt.mjs), a sculpt of its own; the base stays a scad.
//
// From the sprite: a phoenix standing with its wings thrown up; every flight feather burns from maroon at the root through orange to a
// cream tip, amber along the arm of the wing; a crimson and orange body in overlapping feathers with veins of gold light; a fierce hooked
// eagle's head under a crown of fire, cream-white at the heart and orange at the tips; a big gold medallion with a stone on its breast,
// hung on a gold collar; feathered thighs, scaly bronze legs and talons; a long tail that trails off into curls of pale fire, more
// wisps of it under the wings; a thin gold halo with rosy beads behind the crown and four-pointed sparks of light round it.
// The burning rock it stands on in the art is scenery and not modelled. The stance is the game's: facing -Y on both feet.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { snap } from './raidori_tenjin.mjs';
import { SIDES, flameClump, sideOf, skinBy } from './sunjaw.mjs';

const RAMPS = {
  plume: [[0, '#2c0608'], [0.2, '#5e1016'], [0.38, '#921c18'], [0.56, '#c83c14'], [0.72, '#ee6a14'], [0.88, '#ff9c2c'], [1, '#ffc862']],
  quill: [[0, '#38080c'], [0.18, '#6e141a'], [0.36, '#a42c18'], [0.52, '#e2580e'], [0.66, '#ff9226'], [0.8, '#ffbe58'], [0.92, '#ffd894'], [1, '#ffeac0']],
  gold: [[0, '#5a2c06'], [0.25, '#a4600e'], [0.5, '#ec9a14'], [0.75, '#ffb930'], [0.92, '#ffdc7c'], [1, '#fff4cc']],
  crown: [[0, '#fffdf2'], [0.3, '#fff2cc'], [0.52, '#ffdc8c'], [0.72, '#ffb044'], [0.88, '#f47414'], [1, '#d84a06']],
  fire: [[0, '#d86c10'], [0.35, '#fa962a'], [0.65, '#ffbe58'], [1, '#ffe6a8']],
  horn: [[0, '#2a1208'], [0.3, '#5e3216'], [0.55, '#965a28'], [0.8, '#c88a48'], [1, '#eebc7c']],
  stone: [[0, '#8a4a1c'], [0.5, '#d89a5a'], [1, '#fff0d8']],
  rose: [[0, '#d85a4c'], [1, '#ffb8a4']],
  ink: [[0, '#0e0404'], [1, '#38100c']],
  eye: [[0, '#c86a08'], [0.5, '#ffd23c'], [1, '#fffbe0']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.5, R: 0.6 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.8, 10.0], chest: [0, -0.2, 13.4], neck: [0, -1.4, 17.4], head: [0, -2.2, 21.4], crest: [0, -1.6, 24.4],
  hip: legAt([2.2, 0.4, 9.4], 0), knee: legAt([2.9, -1.8, 7.0], 0.5), ankle: legAt([3.0, 1.0, 4.4], 1),
  wing: { L: [3.0, 0.4, 16.8], R: [-3.0, 0.4, 16.8] }, wing2: { L: [8.4, 1.6, 24.6], R: [-8.4, 1.6, 24.6] },
  tail: [[0, 3.6, 8.6], [0.8, 8.0, 6.8]], halo: [0, 1.4, 26.6], plume: [[3.4, 9.6, 6.4], [10.4, 9.6, 6.6]], wisp: { L: [9.0, 2.0, 12.0], R: [-9.0, 2.0, 12.0] },
};
export const HEAD = { at: [0, -3.0, 22.7], pitch: 6, k: 1.32 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
const EYE = [1.22, -1.62, 0.32];
J.jaw = headPlace.p([0, -0.6, -0.55]);
J.eye = { L: headPlace.p(EYE), R: headPlace.p([-EYE[0], EYE[1], EYE[2]]) };
export const SPARKS = [[[-13.2, -2, 31.0], 0.9], [[11.2, -2, 32.2], 1.05], [[-17.0, -1, 13.6], 0.9], [[-11.4, -4, 4.6], 0.85], [[18.0, -2, 6.4], 0.95], [[-6.2, -5, 2.6], 0.6]];

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([3.4, 3.6, 3.4], [0, 0.8, 10.4])], ['chest', ell([3.8, 3.6, 3.8], [0, -1.0, 14.6])], ['neck', cone([0, -1.4, 18.0], [0, -2.2, 21.0], 2.4, 2.0)],
  ...SIDES.flatMap((s) => [[`leg${s}`, cone(J.hip[s], J.knee[s], 2.0, 1.6)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 1.4, 0.8)]]),
];
const bodyW = skinBy(BONES, 1.8);
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS);
  const R = rng(3131);
  const jit = (a) => (R() * 2 - 1) * a;
  const f = body(S); legs(S); veins(S, f); medallion(S, f); head(S); crown(S, R, jit); wings(S, jit); tail(S, jit); fire(S); halo(S);
  return S.finish({ aoGain: 0.75, lift: 0.14, cull: 0.003 });
}

/** One feather: a flat blade with a round tip and a quill, `root` to `tip`, bowed by `bow`; `col(t)` its place on the ramp. */
export function feather(S, name, { root, tip, W, bow = [0, 0, 0], face, skin, m = 'quill', col, seg = 7, T = 0.16, sharp = 2.6, tone = 0, ao = 0.55 }) {
  const mid = add(lerp3(root, tip, 0.5), bow);
  S.sweep(name, {
    pts: [root, add(lerp3(root, tip, 0.25), mul(bow, 0.75)), mid, add(lerp3(root, tip, 0.76), mul(bow, 0.7)), tip], seg, sides: 6, up: face, round: 0.25, caps: false, ease: (u) => 1 - (1 - u) ** 1.25, ao,
    width: (t) => W * (0.34 + 0.66 * ss(0, 0.45, t)) * ((1 - t ** (sharp * 1.6)) ** 0.62 + 0.01), thick: (t) => T * (1.3 - 0.8 * t) * ((1 - t ** 6) + 0.05),
    paint: ({ t, side: x, top }) => ({ m, s: col(t) + tone - 0.2 * Math.abs(x) ** 4 + 0.07 * ss(0.3, 0, Math.abs(x)) - (top < 0 ? 0.03 : 0) }), skin,
  });
}

function body(S) {
  const f = field([-6, -7, 5.6], [6, 7.4, 24], 0.2);
  f.add(ell([3.2, 3.6, 4.6], [0, 0.1, 12.8])); f.add(ell([4.0, 3.1, 3.5], [0, -1.7, 15.0]), 1.8); f.add(cone([0, 1.0, 10.6], [0, 4.4, 8.2], 3.1, 1.5), 1.6);
  f.add(cone([0, -1.3, 17], [0, -2.6, 21.8], 2.5, 1.75), 1.6); f.add(both(ell([1.5, 2.2, 2.6], [3.1, 0.5, 16.0])), 0.9);
  // feathers lapping down it in rows, each lifting at its edge
  const scale = (x, y, z) => {
    const a = Math.atan2(x, -(y - 0.2)) / (Math.PI * 2); const v = z * 0.74 + 40; let row = Math.floor(v); let t = v - row;
    const at = (r) => ((((a * 13 + (r % 2) * 0.5) % 1) + 1) % 1) - 0.5; let q = at(row);
    if (t < 0.72 * (2 * Math.abs(q)) ** 1.7) { row -= 1; t += 1; q = at(row); }   // under the round edge the next feather down shows
    return { h: 1 - t / 1.72, q };
  };   // h: 0 at the tucked root, 1 at the free tip
  f.warp([-6, -7, 7.4], [6, 7, 22.4], (x, y, z) => { const s = scale(x, y, z); return 0.34 * ss(0.15, 1, s.h) - 0.14; });
  S.surface('body', f, {
    tris: 5200, crease: 0.5, ao: 0.4, colour: 1.0, error: 0.03, whole: true, skin: bodyW,
    paint: (p, n, { cav }) => {
      const s = scale(...p); const neck = ss(16.5, 19, p[2]);
      return { m: 'plume', s: 0.24 + 0.46 * ss(0.05, 0.95, s.h) ** 1.2 - 0.1 * ss(0.1, 0, Math.abs(s.q)) + 0.14 * neck + 0.1 * ss(9, 6.5, p[2]) - 0.5 * cav + 0.06 * n[2] + 0.1 * ss(0.3, -0.8, n[1]) * ss(8, 14, p[2]) };
    },
  });
  return f;
}

function legs(S) {
  // scaly shanks and talons
  const f = field([-3.2, -5.6, -0.4], [3.2, 4.2, 6.0], 0.13);
  f.add(cone([0, 0, 4.6], [0, -1.0, 1.0], 0.72, 0.62)); f.add(ell([0.95, 1.0, 0.7], [0, -1.1, 0.8]), 0.5);
  const T = [[-1.7, -3.4], [0, -4.1], [1.7, -3.4]];
  for (const [x, y] of T) { f.add(cone([x * 0.2, -1.2, 0.8], [x * 0.75, -1.2 + (y + 1.2) * 0.62, 0.95], 0.55, 0.52), 0.2); f.add(cone([x * 0.75, -1.2 + (y + 1.2) * 0.62, 0.95], [x, y, 0.42], 0.52, 0.42), 0.12); }
  f.add(cone([0, -0.8, 0.8], [0, 1.0, 0.45], 0.5, 0.4), 0.2);
  f.warp([-3, -5, 0.4], [3, 3, 5.2], (x, y, z) => 0.05 * Math.sin((z > 1.3 ? z : y) * 9));
  const c = field([-2.8, -6, -0.3], [2.8, 2.8, 1.2], 0.1); for (const [x, y] of T) { c.add(cone([x, y + 0.1, 0.5], [x * 1.12, y - 0.8, 0.62], 0.36, 0.26), 0.08); c.add(cone([x * 1.12, y - 0.8, 0.62], [x * 1.18, y - 1.5, 0.02], 0.26, 0.04), 0.08); } c.add(cone([0, 0.9, 0.5], [0, 2.0, 0.02], 0.34, 0.04));
  for (const s of SIDES) {
    const a = J.ankle[s]; const o = sideOf(s); const t = o * 12 * DEG; const place = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], 1.0);
    S.surface(`shank ${s}`, f, { tris: 620, place, crease: 0.4, ao: 0.4, whole: true, skin: (p) => { const w = ss(5.0, 3.8, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => ({ m: 'horn', s: 0.62 - 0.6 * cav + 0.16 * n[2] + 0.08 * Math.sin((p[2] > 1.3 ? p[2] : p[1]) * 9) }) });
    S.surface(`talons ${s}`, c, { tris: 200, place, ao: 0.2, skin: () => [[`foot${s}`, 1]], paint: () => ({ m: 'horn', s: 0.2 }) });
    // feathered thighs: rows of blades lapping down to the hock
    const h = J.hip[s]; const k = J.knee[s];
    const th = field([Math.min(o * 0.2, o * 5.4), -4.8, 3.8], [Math.max(o * 0.2, o * 5.4), 3.4, 11], 0.24); th.add(cone(add(h, [0, 0, 0.2]), k, 2.1, 1.6)); th.add(cone(k, a, 1.5, 0.75), 0.6);
    S.surface(`thigh ${s}`, th, { tris: 260, ao: 0.7, paint: (p) => ({ m: 'plume', s: 0.34 + 0.05 * p[2] * 0.4 }), skin: (p) => { const w = ss(7.8, 6.2, p[2]); return [[`leg${s}`, 1 - w], [`shin${s}`, w]]; } });
    [[9.4, 1.95, 5, 2.9], [8.0, 1.75, 5, 2.7], [6.6, 1.35, 5, 2.4]].forEach(([z, r, n, L], row) => { for (let i = 0; i < n; i++) {
      const u = clamp((9.4 - z) / 5); const c0 = add(spline([h, k, a], u), [0, 0, 0]); const an = (i / n) * Math.PI * 2 + row * 0.6; const out = [Math.cos(an), Math.sin(an), 0]; const root = [c0[0] + out[0] * r * 0.72, c0[1] + out[1] * r * 0.8, z + 0.3]; const d = unit([out[0] * 0.42, out[1] * 0.42, -1]);
      feather(S, `thigh ${s} ${row}.${i}`, { root, tip: add(root, mul(d, L)), W: 0.95, bow: mul(out, 0.35), face: across(out, d), m: 'plume', col: (t) => 0.3 + 0.5 * t - 0.03 * row, seg: 5, skin: (p) => { const w = ss(7.6, 5.6, p[2]); return [[`leg${s}`, 1 - w], [`shin${s}`, w]]; } });
    } });
  }
}

/** Gold light running in the seams of its feathers. */
function veins(S, f) {
  const L = [
    [-1, [[0.9, 19.4], [1.6, 18.0], [2.6, 17.2]], 0.16], [-1, [[2.9, 13.2], [2.4, 11.6], [3.0, 10.4], [2.4, 9.0]], 0.17], [-1, [[-2.9, 13.4], [-2.2, 11.8], [-2.9, 10.6], [-2.3, 9.2]], 0.17], [-1, [[-1.0, 20.0], [-1.8, 18.6], [-1.5, 17.6]], 0.13], [-1, [[0.3, 10.6], [-0.4, 9.6], [0.2, 8.4]], 0.12],
    [1, [[0.2, 21.0], [0.9, 19.4], [0.1, 17.8], [0.8, 16.0], [-0.2, 14.4], [0.6, 12.4], [0, 10.6]], 0.2], [1, [[0.8, 16.0], [2.4, 15.0], [3.0, 13.4]], 0.15], [1, [[-0.2, 14.4], [-2.0, 13.6], [-2.8, 11.8]], 0.15], [1, [[0.1, 17.8], [-1.8, 17.4], [-3.0, 18.0]], 0.14],
  ];
  L.forEach(([side, pts, w], i) => {
    const P = pts.map(([x, z]) => snap(f, [x, side * 4.4, z], 0.05)); const n = P.length - 1; const Q = Array.from({ length: n * 2 + 1 }, (_, k) => snap(f, k % 2 ? lerp3(P[(k - 1) / 2], P[(k + 1) / 2], 0.5) : P[k / 2], 0.07));
    S.sweep(`vein ${i}`, { pts: Q, seg: n * 2, sides: 4, up: (t) => f.grad(...spline(Q, t)), ao: 0, occludes: false, caps: false, width: (t) => w * (1.1 - 0.7 * t), thick: 0.14, paint: ({ top }) => ({ m: 'gold', s: 0.78 + 0.1 * top, glow: 0.35 }), skin: bodyW });
  });
}

function medallion(S, body) {
  // a disc in steps, a stone at its heart: `hs` its height at the radii `rs`, laid on the breast
  const c = snap(body, [0, -7, 14.8], 0); const n = unit([0, -1, 0.1]); const rs = [3.4, 3.2, 3.0, 2.55, 2.4, 2.1, 1.95, 1.6, 1.45, 0]; const hs = [0.25, 0.5, 0.55, 0.5, 0.18, 0.18, 0.46, 0.5, 0.22, 0.22];
  const skin = () => [['chest', 1]]; const V = (r) => { for (let i = 1; i < rs.length; i++) if (r >= rs[i]) return mix(hs[i], hs[i - 1], (r - rs[i]) / (rs[i - 1] - rs[i] || 1)); return hs.at(-1); };
  const disc = field([-3.8, -1.1, -3.8], [3.8, 1.2, 3.8], 0.15); disc.add({ lo: [-3.8, -1.1, -3.8], hi: [3.8, 1.2, 3.8], d: (x, y, z) => { const r = Math.hypot(x, z); return Math.max(r - 3.36, (-y - V(r)) * 0.8, y - 0.7); } });
  const place = placeAt(c, [[1, 0, 0], mul(n, -1), across([0, 0, 1], n)]);
  S.surface('medal', disc, { tris: 1000, place, skin, ao: 0.25, crease: 0.4, colour: 1.4, error: 0.02, paint: (p, m, { cav }) => { const r = Math.hypot(p[0], p[2]); const band = r > 3.0 ? 0.86 : r > 2.5 ? 0.66 : r > 2.05 ? 0.4 + 0.08 * Math.sign(Math.sin(Math.atan2(p[2], p[0]) * 14)) : r > 1.65 ? 0.62 : r > 1.45 ? 0.86 : 0.36; return { m: 'gold', s: band - 0.5 * cav + 0.12 * m[2] }; } });
  const st = field([-1.6, -1, -1.6], [1.6, 1, 1.6], 0.16); st.add(ell([1.25, 0.7, 1.25], [0, 0, 0]));
  S.surface('medal stone', st, { tris: 200, place: placeAt(add(c, mul(n, 0.12)), [[1, 0, 0], mul(n, -1), across([0, 0, 1], n)]), ao: 0, colour: 1.6, skin, paint: (p, m) => ({ m: 'stone', s: dot(m, unit([-0.5, -0.6, 0.6])) > 0.9 ? 1 : 0.42 + 0.3 * m[2], glow: 0.15 }) });
  // the collar it hangs on
  const col = Array.from({ length: 21 }, (_, k) => { const a = (k / 20) * Math.PI * 2.01 + Math.PI / 2; return snap(body, [3.4 * Math.cos(a), -1.6 + 3.2 * Math.sin(a), 18.4 + 0.75 * Math.sin(a)], 0.12); });
  S.sweep('collar', { pts: col, seg: 32, sides: 6, caps: false, up: (t) => body.grad(...spline(col, t)), width: () => 0.52, thick: 0.32, ao: 0.3, paint: ({ top, side: x }) => ({ m: 'gold', s: 0.62 + 0.24 * top - 0.2 * Math.abs(x) ** 3 }), skin: (p) => { const k = ss(17.6, 18.8, p[2]); return [['chest', 1 - 0.6 * k], ['neck', 0.6 * k]]; } });
}

/** The eyes' axes: the outer corner raised, turned round to the side of the head. */
function tiltEye() { const x = unit([0.66, 0.66, 0.32]); const y = across([0.66, -0.72, 0], x); return [x, y, cross(x, y)]; }

function head(S) {
  const at = { place: headPlace, whole: true, skin: headW }; const M = both; const f = field([-3, -5.2, -3], [3, 3.2, 3], 0.1);
  f.add(ell([1.9, 2.2, 1.75], [0, 0, 0.15])); f.add(cone([0, 0.2, -0.8], [0, 0.6, -2.0], 1.75, 1.8), 0.8);
  f.add(cone([0, -1.4, -0.05], [0, -2.5, 0.0], 1.0, 0.68), 0.4); f.add(cone([0, -2.5, 0.0], [0, -3.35, -0.35], 0.68, 0.46), 0.25); f.add(cone([0, -3.35, -0.35], [0, -3.65, -0.95], 0.46, 0.27), 0.22); f.add(cone([0, -3.65, -0.95], [0, -3.55, -1.6], 0.27, 0.04), 0.14);
  f.add(M(cone([0.4, -2.3, 0.62], [1.6, -1.42, 0.98], 0.34, 0.44)), 0.22); f.add(M(cone([1.6, -1.42, 0.98], [2.1, -0.1, 1.45], 0.44, 0.2)), 0.3); f.add(M(ell([0.7, 1.1, 0.8], [1.3, -0.9, -0.55])), 0.5);
  f.sub(M(ell([0.72, 0.5, 0.32], [1.42, -1.8, EYE[2]], tiltEye())), 0.12); f.sub(M(ell([0.1, 0.2, 0.09], [0.52, -2.55, 0.28])), 0.08); f.sub(cone([-3, -3.0, -1.4], [3, -3.0, -1.4], 0.72, 0.72), 0.08);
  S.surface('head', f, {
    ...at, tris: 2200, crease: 0.45, error: 0.02, colour: 1.2,
    paint: (p, n, { cav, ridge }) => {
      const T = tiltEye(); const q = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; const e = Math.hypot(dot(T[0], q) / 0.78, dot(T[1], q) / 0.9, dot(T[2], q) / 0.38);
      if (e < 1) return { m: 'ink', s: 0.4 }; const bill = -2.15 + 0.1 * Math.abs(p[0]) - 0.35 * ss(0.2, 0.9, p[2]);
      if (p[1] < bill) return Math.hypot((Math.abs(p[0]) - 0.52) / 0.14, (p[1] + 2.55) / 0.24, (p[2] - 0.28) / 0.12) < 1 ? { m: 'ink', s: 0 } : p[1] > bill - 0.32 ? { m: 'gold', s: 0.6 - 0.4 * cav } : { m: 'horn', s: 0.56 - 0.5 * cav + 0.28 * n[2] - 0.35 * ss(-3.0, -3.6, p[1]) };
      return { m: 'plume', s: 0.68 - 0.8 * cav + 0.3 * (ridge - 0.2) + 0.12 * n[2] + 0.07 * Math.sin(p[1] * 7 + p[2] * 5) - 0.3 * ss(1.6, 1, e) };
    },
  });
  const j = field([-1.4, -4.2, -1.9], [1.4, 0.4, -0.2], 0.09); j.add(cone([0, -0.8, -0.95], [0, -2.95, -0.92], 0.66, 0.24)); j.sub(cone([-2, -2.0, -0.15], [2, -2.0, -0.15], 0.6, 0.6), 0.06); S.surface('bill low', j, { place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 240, ao: 0.4, paint: (p, n) => (n[2] > 0.5 ? { m: 'plume', s: 0.3 } : { m: 'horn', s: 0.42 + 0.2 * n[2] }) });
  for (const s of SIDES) { const e = field([0.3, -2.8, -0.4], [2.2, -0.6, 1.2], 0.055); e.add(ell([0.6, 0.34, 0.25], [EYE[0], EYE[1], EYE[2]], tiltEye())); S.surface(`eye ${s}`, e, { place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 150, ao: 0, colour: 1.6, paint: (p) => { const T = tiltEye(); const q = [p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; const d = Math.hypot(dot(T[0], q) + 0.08, dot(T[2], q)); return d < 0.13 ? { m: 'ink', s: 0 } : { m: 'eye', s: d < 0.34 ? 0.3 : 0.8, glow: 0.5 }; } }); }
  // feathers off the cheeks and the nape
  for (const o of [1, -1]) for (const [i, [x, y, z, dx, dy, dz, L]] of [[1.7, -0.4, 0.4, 0.55, 1, -0.1, 2.6], [1.7, -0.5, -0.5, 0.5, 0.9, -0.5, 2.6], [1.3, -0.7, -1.2, 0.35, 0.6, -0.9, 2.5], [0.7, 1.5, 0.6, 0.25, 1, -0.4, 2.8], [0.8, 1.3, -0.6, 0.25, 0.8, -0.9, 2.8]].entries()) { const d = headPlace.n(unit([o * dx, dy, dz])); feather(S, `cheek ${o}.${i}`, { root: headPlace.p([o * x * 0.85, y, z]), tip: add(headPlace.p([o * x * 0.85, y, z]), mul(d, L)), W: 0.78, bow: headPlace.n([o * 0.3, 0.15, 0.1]), face: across(headPlace.n([o, 0.1, 0.3]), d), m: 'plume', col: (t) => 0.42 + 0.42 * t, seg: 5, skin: headW }); }
}

function crown(S, R, jit) {
  const C = headPlace.p([0, 0.1, 0.9]);
  // a fan of fire, three deep: the front short and white-hot, the back tall with orange tips
  const rows = [[7, 62, 5.4, 1.15, -0.5, -0.32], [9, 84, 8.2, 1.35, 0.15, -0.1], [10, 100, 10.0, 1.4, 0.9, 0.06]];
  rows.forEach(([n, half, L0, W, y, tone], r) => { for (let i = 0; i < n; i++) {
    const a = ((i / (n - 1)) * 2 - 1) * half * DEG + jit(0.05); const up = Math.cos(a); const d = unit([Math.sin(a) * 0.95, 0.12 + 0.16 * r + jit(0.05), up + 0.22]); const L = L0 * (0.62 + 0.38 * Math.max(0, up) ** 0.7) * (1 + jit(0.13)) * (i % 2 ? 0.84 : 1);
    flameClump(S, `crown ${r}.${i}`, { root: add(C, [Math.sin(a) * 1.25, y, up * 0.95]), dir: d, end: unit(add(d, [0, 0.12, 0.75])), out: across([0, -1, 0.15], d), hook: [jit(0.8) + 0.6 * Math.sin(a), 0, 0.5], L, W, m: 'crown', base: 0.02, streak: -0.16, tone: tone - 0.02, tipTone: 0.05, seg: 7, ao: 0, glow: (t) => 0.22 * (1 - t), skin: (p, { t }) => { const k = ss(0.1, 0.7, t); return [['head', 1 - k], ['crest', k]]; } }, R, 2);
  } });
}

function wings(S, jit) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const face = unit([o * 0.12, -1, 0.02]);
    // the arm: shoulder, up to the wrist, out along the hand
    const arm = [[2.4, 0.4, 15.6], [4.6, 0.9, 19.0], [7.0, 1.4, 23.2], [8.8, 1.8, 25.6], [11.6, 2.5, 28.0], [14.6, 3.2, 30.4]]; const A = (u) => X(spline(arm, u));
    const rig = (u) => { const b = ss(0.1, 0, u); const k = ss(0.42, 0.72, u); return [['chest', b], [`wing${s}`, (1 - b) * (1 - k)], [`wing2${s}`, (1 - b) * k]]; };
    S.sweep(`wing arm ${s}`, { pts: arm.map(X), seg: 18, sides: 9, up: face, width: (t) => spline1([1.9, 1.75, 1.35, 1.2, 0.8, 0.2], t), thick: (t) => spline1([1.6, 1.2, 0.9, 0.8, 0.55, 0.15], t), whole: true, ao: 0.4, bump: (t, a) => 0.06 * Math.abs(Math.sin(t * 40 + a * 2)), paint: ({ t, side: x, a }) => ({ m: 'plume', s: 0.8 + 0.12 * x * o - 0.14 * Math.abs(Math.sin(t * 40 + a * 2)) + 0.06 * t }), skin: (p, { t }) => rig(t) });
    // flight feathers: the primaries fan off the hand, the secondaries hang off the forearm
    const N = 16; const tips = [[17.6, 4.8, 37.6], [20.6, 5.0, 35.6], [21.8, 5.0, 31.8], [21.6, 4.9, 28.0], [20.2, 4.7, 23.9], [19.2, 4.5, 21.0], [17.9, 4.2, 18.5], [16.4, 3.9, 16.3], [14.8, 3.6, 14.4], [13.1, 3.3, 12.9], [11.4, 3.0, 11.8], [9.8, 2.7, 11.0], [8.2, 2.4, 10.6], [6.8, 2.1, 10.5], [5.5, 1.8, 10.8], [4.5, 1.5, 11.4]];
    for (let i = 0; i < N; i++) {
      const u = i < 9 ? mix(0.99, 0.62, i / 8) : mix(0.58, 0.12, (i - 9) / 6); const root = A(u); const tip = X([tips[i][0] + jit(0.25), tips[i][1], tips[i][2] + jit(0.25)]); const d = unit(sub(tip, root)); const side = cross(face, d);
      feather(S, `flight ${s}.${i}`, { root: add(root, [0, 0.35 + 0.05 * i, 0]), tip, W: mix(1.45, 1.25, i / 15), bow: add(mul(side, o * -0.55 * (1 - i / 11)), [0, 0.45, 0]), face, col: (t) => 0.06 + 0.94 * ss(0.1, 0.86, t) ** 1.05, seg: 9, tone: jit(0.03) - 0.04 * (i % 2), skin: () => rig(Math.max(0.14, u)) });
    }
    // coverts, in front and behind: crimson with orange tips, then a short amber row along the arm
    for (const y of [-1, 1]) for (const [row, [n, len, W, y0, c0, c1]] of [[11, 0.56, 1.25, 0.05, 0.2, 0.46], [10, 0.32, 1.05, -0.42, 0.46, 0.4]].entries()) for (let i = 0; i < n; i++) {
      const v = i / (n - 1); const u = mix(0.94, 0.12, v); const k = v * (N - 1); const a = Math.floor(k); const t0 = lerp3(X(tips[a]), X(tips[Math.min(N - 1, a + 1)]), k - a); const root = A(u); const tip = lerp3(root, t0, len * (1 + jit(0.06)) * mix(0.62, 1, ss(0, 0.45, v))); const off = y * (y < 0 ? 0.55 + (row === 1 ? 0.3 : 0) : 0.75 + (row === 1 ? 0.3 : 0));
      feather(S, `covert ${s}.${y}.${row}.${i}`, { root: add(root, [0, off * 0.8, 0]), tip: add(tip, [0, off * 0.5, 0]), W, bow: [0, off * 0.35, 0], face: mul(face, -y), m: 'plume', col: (t) => c0 + c1 * ss(0.15, 1, t) + y0 * 0.1, seg: 5, tone: jit(0.04) - 0.05 * (i % 2), skin: () => rig(Math.max(0.12, u)) });
    }
  }
}

function tail(S, jit) {
  // a long fan off the rump, laid over to its left where the sprites show it
  const W = (t) => { const k = ss(0.1, 0.6, t); return [['body', 1 - ss(0, 0.15, t)], ['tail1', ss(0, 0.15, t) * (1 - k)], ['tail2', k]]; };
  for (const [row, [n, L, w, y0, spread, m]] of [[9, 12.4, 1.35, 0, 0.62, 'quill'], [7, 8.2, 1.3, 0.5, 0.5, 'plume'], [5, 5.0, 1.2, 0.9, 0.42, 'plume']].entries()) for (let i = 0; i < n; i++) {
    const v = (i / (n - 1)) * 2 - 1; const d = unit([v * spread + 0.34, 1, -0.4 - 0.12 * Math.abs(v)]); const root = [v * 1.3, 3.0 + 0.2 * row, 8.4 + y0 * 0.9 - 0.3 * Math.abs(v)]; const len = L * (1 - 0.16 * Math.abs(v)) * (1 + jit(0.05));
    feather(S, `tail ${row}.${i}`, { root, tip: add(root, mul(d, len)), W: w, bow: [0.4, 0.3, 0.7 - 0.2 * row], face: across([v * 0.25, 0.3, 1], d), m, col: m === 'quill' ? (t) => 0.1 + 0.74 * ss(0.15, 1, t) : (t) => 0.26 + 0.52 * ss(0.1, 1, t), seg: 7, tone: jit(0.04) - 0.05 * (i % 2), skin: (p, { t }) => W(t * (row === 0 ? 1 : row === 1 ? 0.7 : 0.4)) });
  }
}

/** Ribbons of pale fire: a big double curl off the tail, small ones under the wings. */
function fire(S) {
  const curl = (name, pts, w, skin, seg = 18) => S.sweep(name, { pts, seg, sides: 5, up: [0, -1, 0.05], round: 0.4, caps: false, occludes: false, ao: 0, width: (t) => w * (0.1 + 0.9 * ss(0, 0.3, t)) * (1 - ss(0.55, 1, t) ** 1.4 * 0.98), thick: 0.2, paint: ({ side: x, t }) => ({ m: 'fire', s: 0.86 - 0.62 * Math.abs(x) ** 1.6 - 0.15 * t, glow: 0.22 }), skin });
  const pw = (p, { t }) => { const k = ss(0.25, 0.7, t); return [['tail2', 0.8 * ss(0.12, 0, t)], ['plume1', (1 - k) * (1 - 0.8 * ss(0.12, 0, t))], ['plume2', k]]; };
  curl('plume a', [[2.6, 9.0, 7.0], [6.4, 10.4, 9.0], [11.0, 10.4, 9.8], [14.8, 9.6, 8.6], [15.8, 9.0, 6.0], [13.8, 8.8, 4.0], [11.8, 8.8, 4.6], [12.2, 8.8, 5.8]], 1.1, pw, 26);
  curl('plume b', [[3.4, 9.8, 6.0], [7.0, 10.2, 7.2], [10.6, 9.8, 7.2], [11.8, 9.4, 5.8], [10.2, 9.2, 4.6], [8.6, 9.2, 5.2]], 0.85, pw, 20);
  curl('plume c', [[2.0, 10.4, 5.2], [5.0, 11.0, 4.8], [7.6, 10.8, 3.8], [9.4, 10.4, 3.0]], 0.62, pw, 12);
  for (const s of SIDES) { const o = sideOf(s); for (const [i, [x, z, L]] of [[8.6, 10.8, 4.6], [10.8, 11.8, 5.2], [13.2, 13.4, 5.6], [15.6, 15.6, 5.0]].entries()) curl(`wisp ${s}.${i}`, [[o * x, 2.6, z], [o * (x + 1.7), 2.4, z - 1.3], [o * (x + 2.3), 2.2, z - 3.0], [o * (x + 1.2), 2.0, z - L]], 0.62, () => [[`wisp${s}`, 1]], 9); }
}

function halo(S) {
  const c = J.halo; const w = () => [['halo', 1]]; const r = 7.6;
  S.sweep('halo', { pts: Array.from({ length: 25 }, (_, k) => { const a = (k / 24) * Math.PI * 2.004 + Math.PI / 2; return [c[0] + r * Math.cos(a), c[1], c[2] + r * Math.sin(a)]; }), seg: 48, sides: 5, caps: false, occludes: false, ao: 0, up: [0, -1, 0], width: () => 0.27, paint: ({ side: x }) => ({ m: 'gold', s: 0.84 + 0.1 * x, glow: 0.45 }), skin: w });
  for (const a of [38, 52, 128, 142, 218, 232, 308, 322]) S.sweep(`bead ${a}`, { pts: [-1, 0, 1].map((k) => [c[0] + r * Math.cos(a * DEG) - Math.sin(a * DEG) * 0.75 * k, c[1] - 0.05, c[2] + r * Math.sin(a * DEG) + Math.cos(a * DEG) * 0.75 * k]), seg: 4, sides: 5, caps: false, occludes: false, ao: 0, up: [0, -1, 0], width: (t) => 0.03 + 0.42 * Math.sin(Math.PI * t) ** 0.7, paint: () => ({ m: 'rose', s: 0.6, glow: 0.35 }), skin: w });
  SPARKS.forEach(([at, q], i) => { for (const [k, d] of [[0, [0, 0, 1]], [1, [1, 0, 0]]]) S.sweep(`spark ${i}.${k}`, { pts: [add(at, mul(d, -q)), at, add(at, mul(d, q))], seg: 4, sides: 4, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: (t) => 0.02 + 0.26 * q * (1 - Math.abs(t * 2 - 1)) ** 1.4, paint: ({ t }) => ({ m: 'gold', s: 1 - 0.3 * Math.abs(t * 2 - 1), glow: 0.6 }), skin: () => [[`spark${(i % 2) + 1}`, 1]] }); });
}

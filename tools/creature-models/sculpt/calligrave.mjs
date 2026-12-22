// Calligrave: the ink weasel, a master now. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a long, sleek slate-blue body that rises out of its own coil (one stroke of the brush, an enso), cream down the front and along the
// underside of the coil. A calm, narrow-eyed weasel's head: cream cheeks and jaw, a shut, faintly smiling mouth, pale eyes under slabs of inkstone, round ears pink
// inside, long whiskers. A great red seal of wax with a spiral on its breast; a paper scarf wound round the neck, its two ends blowing back, one of them
// rolled like a scroll; slate plates over the shoulders and a slate shell on the back; clawed hands, one held out; three brushes standing up out of the
// coil, bound in slate, cream bristles coming to a black, hooked point of ink. Its Majin form (sculpt/calligrave_majin.mjs) has the same body.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { decal, even, lockOf, mouthOf, pastBend, pushMesh, scaleW, spiral } from './lib/kit.mjs';

const RAMPS = {
  fur: [[0, '#191528'], [0.25, '#302b45'], [0.5, '#4c4a66'], [0.75, '#6a6883'], [1, '#a19dae']],
  cream: [[0, '#7a5030'], [0.3, '#b98a58'], [0.6, '#e2be86'], [0.85, '#f6daa8'], [1, '#ffeecc']],
  scarf: [[0, '#5c4434'], [0.3, '#9c7e60'], [0.6, '#d0b592'], [0.85, '#eed9b4'], [1, '#fff0d4']],
  slate: [[0, '#151312'], [0.3, '#3a3634'], [0.6, '#645e5a'], [0.85, '#968e86'], [1, '#ccc4b8']],
  ink: [[0, '#08060e'], [0.5, '#1c1826'], [1, '#4a4460']],
  plume: [[0, '#4a4048'], [0.2, '#1e1a24'], [0.6, '#131018'], [0.85, '#302c3a'], [1, '#645e74']],
  seal: [[0, '#5e100c'], [0.35, '#a82418'], [0.65, '#dc3c24'], [1, '#ff7a54']],
  inner: [[0, '#5a3230'], [0.5, '#a87266'], [1, '#d8a694']],
  mouth: [[0, '#3a0c1a'], [0.6, '#96303e'], [1, '#e07a80']],
  claw: [[0, '#0c0a12'], [0.6, '#2c2836'], [1, '#807a90']],
  tooth: [[0, '#b08a6a'], [1, '#fffaea']],
  eye: [[0, '#9c7a50'], [0.5, '#e8cf9a'], [1, '#fff2cc']],
};

// ---- the body's line: [x, y, z, radius], the head's end first --------------------------------------------------------------

const LINE = even([
  [0, -3.4, 33.6, 3.3], [0, -2.0, 30.4, 3.5], [0, -1.7, 27.0, 3.7], [0, -2.6, 23.2, 4.3], [0, -4.2, 18.8, 4.6], [0.2, -5.8, 14.2, 4.7], [0.9, -7.0, 9.6, 4.7],
  [3.6, -7.6, 5.4, 4.6], [8.6, -6.9, 4.35, 4.4], [13.4, -3.4, 4.3, 4.35], [15.2, 2.2, 4.4, 4.3], [12.4, 7.6, 4.6, 4.3], [6.4, 10.4, 4.8, 4.3], [-0.6, 10.8, 4.6, 4.1], [-7.4, 9.2, 4.2, 3.8],
  [-13.0, 5.4, 3.7, 3.4], [-15.4, 0.2, 3.1, 2.9], [-14.2, -5.0, 2.4, 2.2], [-10.4, -8.4, 1.5, 1.35], [-6.4, -9.8, 0.8, 0.3],
], 46);
const bodyAt = (u) => spline(LINE, u).slice(0, 3);
const bodyR = (u) => spline(LINE, u)[3];
const uAt = (test) => { for (let i = 0; i <= 500; i++) if (test(bodyAt(i / 500), i / 500)) return i / 500; return 1; };
// the pale side: forward up the torso, down and outwards along the coil
const PALE = [[0, [0, -1, -0.35]], [0.1, [0, -1, 0]], [0.28, [0, -1, 0.1]], [0.36, [-0.1, -1, -0.45]], [0.42, [0.15, -0.8, -0.8]], [0.52, [0.75, -0.3, -0.75]], [0.62, [0.6, 0.6, -0.75]], [0.74, [0, 0.7, -0.75]], [0.86, [-0.7, 0.3, -0.75]], [0.94, [-0.5, -0.6, -0.75]], [1, [0, -0.6, -0.8]]];
const paleAt = (u) => { let i = 0; while (i < PALE.length - 2 && u > PALE[i + 1][0]) i++; return unit(lerp3(PALE[i][1], PALE[i + 1][1], ss(PALE[i][0], PALE[i + 1][0], u))); };
const wide = (u) => 1 + 0.12 * ss(0.12, 0.2, u) * ss(0.42, 0.3, u);
/** A point of the skin: `u` along the body, `deg` round from the middle of the pale side towards the creature's left. */
function on(u, deg, lift = 0) {
  const c = bodyAt(u); const T = unit(sub(bodyAt(Math.min(1, u + 0.004)), bodyAt(Math.max(0, u - 0.004))));
  const F = across(paleAt(u), T); const B = cross(T, F); const a = deg * DEG; const r = bodyR(u);
  const n = unit(add(mul(F, Math.cos(a)), mul(B, -Math.sin(a) / wide(u))));
  return { p: add(add(c, add(mul(F, Math.cos(a) * r), mul(B, -Math.sin(a) * r * wide(u)))), mul(n, lift)), n, T };
}

// ---- the skeleton's numbers --------------------------------------------------------------------------------------------------

export const HEAD = { at: [0, -6.6, 34.4], pitch: 9, k: 1.1 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
const H = (p) => headPlace.p(p);
const EYE = [2.5, -4.0, 1.25];
const eyeAxes = (() => { const x = unit([0.8, 0.5, 0.36]); const y = across([0.55, -0.83, 0.05], x); return [x, y, cross(x, y)]; })();
export const eyeFrame = (s) => eyeAxes.map((a, i) => { const n = headPlace.n(a); return s === 'L' ? n : mul([-n[0], n[1], n[2]], i === 0 ? -1 : 1); });
const uHead = uAt((p) => p[2] < 30.6); const u3 = uAt((p) => p[2] < 22.4); const u2 = uAt((p) => p[2] < 15.4); const u1 = uAt((p) => p[2] < 8.6);
export const TAIL_JOINTS = 5;
const uTail = (i) => mix(0.68, 0.97, i / TAIL_JOINTS);
/** The brushes: base, the shaft's bend, the binding, which way the point hooks (tip), and its size (k). */
const BRUSH = {
  M: { pts: [[6.4, 9.8, 7.6], [7.4, 12.6, 12.4], [8.0, 13.6, 17.2]], tip: [2.6, 1.6, 13.5], k: 1.25 },
  L: { pts: [[10.6, 8.4, 7.4], [13.6, 10.6, 10.4], [15.6, 11.2, 13.6]], tip: [4.2, 0.6, 9.4], k: 0.95 },
  R: { pts: [[1.4, 10.6, 7.6], [0.2, 13.4, 11.6], [-1.4, 14.4, 15.4]], tip: [-3.0, 1.4, 9.8], k: 0.95 },
};
export const BRUSHES = Object.keys(BRUSH);
export const SCARF = {
  A: [[2.2, 1.6, 28.4], [3.8, 5.0, 29.8], [6.4, 8.2, 31.6], [8.0, 11.8, 31.4], [11.4, 14.4, 33.6]],
  B: [[0.6, 2.0, 27.0], [2.2, 5.8, 26.6], [5.4, 9.0, 27.6], [7.0, 12.4, 26.4], [10.6, 14.8, 27.4]],
};
export const J = {
  root: [2, 2, 3], spine1: bodyAt(u1), spine2: bodyAt(u2), spine3: bodyAt(u3), head: [0, -2.6, 31.4], jaw: H([0, 0.2, -1.2]),
  eye: { L: H(EYE), R: H([-EYE[0], EYE[1], EYE[2]]) }, ear: { L: H([3.0, 1.4, 3.6]), R: H([-3.0, 1.4, 3.6]) },
  shoulder: { L: [5.2, -2.7, 24.0], R: [-5.2, -2.7, 24.0] }, elbow: { L: [9.8, -3.0, 18.6], R: [-9.9, -4.2, 19.4] }, wrist: { L: [10.6, -8.4, 15.8], R: [-12.6, -9.4, 20.4] },
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => bodyAt(uTail(i))),
  brush: Object.fromEntries(BRUSHES.map((b) => [b, [BRUSH[b].pts[0], BRUSH[b].pts[2]]])),
};

// ---- skin weights --------------------------------------------------------------------------------------------------------------

const LINKS = [['head', -1], ['spine3', uHead], ['spine2', u3], ['spine1', u2], ['root', u1], ...Array.from({ length: TAIL_JOINTS }, (_, i) => [`tail${i + 1}`, uTail(i)])];
/** Along the body: each joint rules from its number to the next one's, changing hands smoothly round it. */
function bodyW(u) {
  let i = LINKS.length - 1; while (i > 0 && u < LINKS[i][1] - 0.04) i--;
  if (i === 0) return [['head', 1]];
  const f = ss(LINKS[i][1] - 0.04, LINKS[i][1] + 0.04, u);
  return [[LINKS[i - 1][0], 1 - f], [LINKS[i][0], f]];
}
const torsoW = (p) => bodyW(p[2] > 30.6 ? 0 : uAt((q) => q[2] < p[2]));
const chestW = () => [['spine3', 1]];
function armW(s, p) { const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 1.0); return [[`arm${s}`, 1 - f], [`fore${s}`, f]]; }
const headSkin = () => [['head', 1]];
const brushW = (b, z) => { const f = ss(J.brush[b][1][2] - 3.4, J.brush[b][1][2] + 0.6, z); return [[`brush${b}1`, 1 - f], [`brush${b}2`, f]]; };

// ---- the creature ---------------------------------------------------------------------------------------------------------------

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const R = rng(2318); const o = { R, jit: (a) => (R() * 2 - 1) * a };
  body(S, o); pale(S, o); seal(S, o); arms(S, o); armour(S, o); head(S); scarf(S, o); fur(S, o); brushes(S, o);
  return S.finish({ aoGain: 0.75, lift: 0.14, cull: 0.004 });
}

function body(S) {
  const seg = 96; const sides = 20;
  S.sweep('body', {
    pts: LINE.map((p) => p.slice(0, 3)), seg, sides, up: (t) => paleAt(t), width: (t) => bodyR(t) * wide(t), thick: (t) => bodyR(t),
    bump: (t, a) => 0.01 * Math.sin(a * 5 + 7 * Math.sin(t * 22)),
    paint: ({ t, a, n }) => ({ m: 'fur', ao: 0.6, s: 0.4 + 0.22 * n[2] - 0.05 * n[1] + 0.05 * Math.sin(a * 7 + Math.sin(t * 60) * 1.6) }),
    skin: (p, { t }) => bodyW(t),
  });
}

/** The pale front: a sheet just over the skin whose edges are brushwork, long and short strokes of fur. */
function pale(S, { R }) {
  const N = 104; const cols = 7; const v = []; const T = []; const rag = [0, 1].map(() => Array.from({ length: N + 1 }, (_, i) => (i % 2 ? 2 : -1.5) + (R() - 0.5) * 5));
  for (let i = 0; i <= N; i++) {
    const u = mix(0.012, 0.965, i / N);
    const half = mix(mix(58, 50, ss(0.05, 0.2, u)), 34, ss(0.36, 0.5, u)) * ss(1.0, 0.9, u);
    for (let j = 0; j <= cols; j++) {
      const x = (j / cols) * 2 - 1; const deg = x * half + (Math.abs(x) > 0.99 ? Math.sign(x) * rag[x > 0 ? 1 : 0][i] * ss(1, 0.9, u) : 0);
      const q = on(u, deg, Math.abs(x) > 0.99 ? -0.03 : 0.2);
      const coil = ss(0.36, 0.46, u);
      v.push({ p: q.p, n: q.n, m: 'cream', ao: 0.55, s: 0.86 - 0.2 * Math.abs(x) ** 2 - 0.3 * coil + 0.14 * q.n[2] + 0.05 * Math.sin(i * 1.9 + j * 2.1), skin: bodyW(u) });
      if (i && j) { const a = (i - 1) * (cols + 1) + j - 1; T.push(a, a + 1, a + cols + 2, a, a + cols + 2, a + cols + 1); }
    }
  }
  pushMesh(S, 'pale', v, T, 0.55);
}

const stroke = (S, name, list, o) => vein(S, name, list.map(([u, d]) => on(u, d, 0.1)), { seg: list.length * 2, flat: 0.1, lift: 0.03, skin: (p, { t }) => { const x = t * (list.length - 1); const i = Math.min(list.length - 2, Math.floor(x)); return bodyW(mix(list[i][0], list[i + 1][0], x - i)); }, ...o });

/** The seal on the breast: a broad pat of wax bent to the body, its rim squeezed up, a spiral pressed into it, two notches in the edge. */
function seal(S) {
  const u0 = uAt((p) => p[2] < 21.4); const q = on(u0, 0); const Y = across([0, 0, 1], q.n); const X = cross(Y, q.n); const pl = placeAt(add(q.p, mul(q.n, 0.3)), [X, Y, q.n]); const R0 = 3.15; const skin = (p) => torsoW(p);
  const bow = (x) => -0.085 * x * x;
  const f = field([-4.2, -4.2, -2], [4.2, 4.2, 1.4], 0.15); f.add({ lo: [-3.8, -3.8, -1.8], hi: [3.8, 3.8, 1.2], d: (x, y, z) => { const r = Math.hypot(x, y); const a = Math.atan2(y, x); const R1 = R0 + 0.1 * Math.sin(a * 5 + 1) + 0.07 * Math.sin(a * 11); const h = 0.32 + 0.22 * ss(R1 - 0.8, R1 - 0.45, r); return Math.hypot(Math.max(0, r - R1 + 0.3), Math.max(0, Math.abs(z - bow(x)) - h + 0.2)) - 0.26; } });
  S.surface('seal', f, { place: pl, tris: 620, ao: 0.2, crease: 0.5, whole: true, skin, paint: (p, n, { cav, ridge }) => ({ m: 'seal', s: 0.62 - 0.7 * cav + 0.3 * (ridge - 0.2) + 0.14 * n[1] }) });
  const lay = (name, pts, w) => decal(S, name, f, { pts: pts.map(([x, y]) => [x, y, bow(x) + 0.6]), w, seg: pts.length * 2, across: 1, m: 'seal', s: 0.14, lift: 0.06, ao: 0, place: pl, skin });
  lay('seal spiral', spiral([0, 0, 0], [1, 0, 0], [0, 1, 0], { r: 1.55, r1: 0.15, turns: 2.0, a0: 40, n: 18 }), 0.2);
  lay('seal ring', Array.from({ length: 15 }, (_, i) => { const a = mix(70, 380, i / 14) * DEG; return [Math.cos(a) * 2.15, Math.sin(a) * 2.15]; }), 0.17);
}

function basisOn(d, front) { const z = unit(d); const y = across(front, z); return [cross(y, z), y, z]; }

function arms(S) {
  // a hand in its own frame: x to the thumb, y along the fingers, z out of its back: four long, hooked claws spread wide
  const hand = field([-4.6, -1.8, -4.4], [4.4, 7.4, 2.4], 0.15); const tips = [];
  hand.add(cone([0, -1.2, 0], [0, 0.3, 0], 1.05, 1.0)); hand.add(ell([1.65, 1.6, 0.9], [0, 1.4, 0.05]), 0.6);
  for (const [x, l, sp] of [[-1.35, 0.92, -0.85], [-0.35, 1.08, -0.2], [0.7, 1.05, 0.38], [1.5, 0.86, 0.95]]) {
    const q = [[x, 2.0, 0.1], [x + sp * 0.9, 2.0 + 1.5 * l, 0.75], [x + sp * 1.5, 2.0 + 2.7 * l, 0.05], [x + sp * 1.75, 2.0 + 3.6 * l, -1.7]];
    hand.add(cone(q[0], q[1], 0.6, 0.52), 0.12); hand.add(cone(q[1], q[2], 0.54, 0.4), 0.05); hand.add(cone(q[2], q[3], 0.42, 0.04), 0.03); tips.push([q[2], q[3]]);
  }
  const th = [[1.0, 0.2, -0.2], [2.4, 0.8, -0.8], [3.1, 1.8, -1.5], [2.9, 2.6, -2.8]];
  hand.add(cone(th[0], th[1], 0.62, 0.52), 0.2); hand.add(cone(th[1], th[2], 0.52, 0.38), 0.05); hand.add(cone(th[2], th[3], 0.4, 0.04), 0.03); tips.push([th[2], th[3]]);
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1; const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]];
    const f = field([0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 3.6), [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 3.6), 0.22);
    f.add(ell([2.2, 2.4, 2.6], a)); f.add(cone(a, e, 1.9, 1.35), 0.6); f.add(cone(e, lerp3(e, w, 0.4), 1.4, 1.5), 0.4); f.add(cone(lerp3(e, w, 0.35), w, 1.5, 1.0), 0.4);
    S.surface(`arm ${s}`, f, {
      tris: 760, crease: 0.8, ao: 0.4, paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: Math.max(0.2, 0.52 + 0.26 * n[2] - 0.5 * cav + 0.2 * (ridge - 0.3) + 0.06 * Math.sin(p[2] * 4 + p[0] * 3)) }),
      skin: (p) => { const q = ss(1.2, 3.2, dot(sub(p, a), unit(sub(e, a))) + 1.4); return [...scaleW(chestW(), 1 - q), ...scaleW(armW(s, p), q)]; },
    });
    const y = unit(add(unit(sub(w, e)), s === 'R' ? [-0.12, -0.1, -0.2] : [0, -0.1, -0.35])); const z = across(s === 'R' ? [-0.2, -0.25, 1] : [0.35, -0.4, 1], y); const x0 = cross(y, z); const X = dot(x0, [-k, 0, 0]) > 0 ? x0 : mul(x0, -1);
    S.surface(`hand ${s}`, hand, {
      place: placeAt(w, [X, y, z], 1.08), tris: 860, crease: 0.5, ao: 0.35, error: 0.03, skin: () => [[`hand${s}`, 1]],
      paint: (p, n, { cav, ridge }) => {
        const c = tips.some(([q0, q1]) => { const d = sub(q1, q0); const t = dot(sub(p, q0), d) / dot(d, d); return t > 0.1 && t < 1.2 && len(sub(p, lerp3(q0, q1, t))) < 0.6; });
        return c ? { m: 'claw', s: 0.75 - 0.4 * cav + 0.2 * ridge } : { m: 'fur', s: 0.56 + 0.18 * n[2] - 0.6 * cav + 0.22 * ridge };
      },
    });
  }
}

/** Worn slate: a face of it, smooth, its edges catching the light. */
const slate = (base = 0.5) => (p, n, { cav, ridge }) => ({ m: 'slate', s: base - 0.8 * cav + 0.75 * (ridge - 0.28) + 0.2 * n[2] + 0.05 * Math.sin(p[0] * 2.1 + p[2] * 1.4) });
/** Slate: three plates lapped over each shoulder, and a shell of three slabs on the back. */
function armour(S) {
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1; const a = J.shoulder[s]; const d = unit(sub(J.elbow[s], a));
    for (let i = 0; i < 3; i++) {
      const c = add(add(a, mul(d, -0.7 + i * 1.9)), [k * (0.5 - 0.1 * i), 0.1, 0.55]); const B = basisOn(d, [k * 0.6, -0.15, 1]); const r = 3.5 - i * 0.32;
      const f = field(sub(c, [4.8, 4.8, 4.8]), add(c, [4.8, 4.8, 4.8]), 0.2);
      f.add(cone(sub(c, mul(d, 0.35)), add(c, mul(d, 0.8)), r * 0.93, r)); f.and(rbox([6, 6, 1.35], add(c, mul(d, 0.25)), 0.35, B), 0.25); f.sub(cone(sub(c, mul(d, 5)), add(c, mul(d, 5)), r - 0.75, r - 0.6), 0.1);
      f.sub(rbox([7, 6, 7], add(c, mul(B[1], -6.3)), 0.2, B), 0.25);                          // only over the outside of the arm
      S.surface(`shoulder plate ${s}.${i}`, f, { tris: 200, error: 0.05, crease: 0.7, ao: 0.45, skin: () => [[`arm${s}`, 0.75], ['spine3', 0.25]], paint: slate(0.6) });
    }
  }
  // the shell: a broad six-sided slab between the shoulder blades, a smaller one lapped under it, and one at the waist
  [[17.6, 2.0, 2.3, 0.0], [21.0, 2.7, 2.7, 0.35], [25.0, 3.9, 3.2, 0.7]].forEach(([z, w, h, out], i) => {
    const c0 = bodyAt(uAt((p) => p[2] < z)); const y = c0[1] + bodyR(uAt((p) => p[2] < z)) + out; const B = basisOn([0, 0.16, 1], [0, 1, 0]); const c = [c0[0], y - 0.3, z]; const g = field(sub(c, [w + 1.5, 3, h + 1.5]), add(c, [w + 1.5, 2, h + 1.5]), 0.2);
    g.add({ lo: g.lo, hi: g.hi, d: (x, yy, zz) => { const q = sub([x, yy, zz], c); const a = Math.abs(dot(B[0], q)); const v = dot(B[2], q); const t = dot(B[1], q) + 0.075 * a * a + 0.03 * v * v; const edge = Math.max(a - w, Math.abs(v) - h, (a * 0.72 + Math.abs(v) * 0.7) - (w * 0.72 + h * 0.7) * 0.74); return Math.hypot(Math.max(0, edge + 0.35), Math.max(0, Math.abs(t) - 0.35)) - 0.35; } });
    S.surface(`shell ${i}`, g, { tris: 300, error: 0.04, crease: 0.7, ao: 0.4, skin: (p) => torsoW(p), paint: slate(0.8) });
  });
}

function head(S) {
  const M = (q) => both(q); const at = { place: headPlace, whole: true };
  const f = field([-6.2, -9.4, -4.6], [6.2, 6.4, 6.0], 0.15);
  f.add(ell([4.5, 4.3, 3.7], [0, 1.0, 1.0]));
  f.add(cone([0, -1.4, 0.2], [0, -6.2, 0.15], 2.9, 1.7), 1.2);
  f.add(ell([1.7, 1.15, 1.15], [0, -6.9, 0.3]), 0.5);
  f.add(M(ell([1.9, 2.6, 2.0], [2.9, -0.3, -0.8])), 0.9);
  f.add(M(ell([1.0, 1.2, 0.9], [0.72, -6.6, -0.35])), 0.5); f.add(ell([2.0, 3.0, 1.5], [0, -3.8, -1.6]), 1.2); f.add(ell([3.6, 3.2, 3.8], [0, 2.4, -1.6]), 1.6);   // full lips, a chin, and the nape
  f.add(M(cone([0.9, -4.7, 1.85], [3.9, -1.8, 2.75], 0.5, 0.85)), 0.5);                       // brows
  f.sub(M(ell([1.5, 0.95, 0.62], EYE, eyeAxes)), 0.2);
  const lipZ = (x, y) => -1.05 + 0.055 * x * x - 0.05 * (y + 5);
  const mouth = mouthOf(f, { lipZ, xc: 1.75, yc: -4.3, yb: -2.0, deep: 1.15 }); const whole = field(f.lo, f.hi, f.h); whole.v.set(f.v); mouth.carve();
  const cream = (p) => { const jag = 0.35 * Math.sin(p[1] * 3.1 + Math.abs(p[0]) * 2); return p[1] < -1.6 ? p[2] < 0.1 + jag * 0.35 && Math.abs(p[0]) > 0.45 : p[2] < 0.55 + jag + 0.3 * (Math.abs(p[0]) - 3) && p[1] < 2.6 + jag * 2; };
  S.surface('head', f, {
    ...at, tris: 3300, crease: 0.7, error: 0.03, colour: 1.2, ao: 0.5, skin: headSkin,
    paint: (p, n, { cav, ridge }) => {
      const q = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]];
      if (Math.hypot(dot(eyeAxes[0], q) / 1.6, dot(eyeAxes[1], q) / 1.5, dot(eyeAxes[2], q) / 0.7) < 1) return { m: 'ink', s: 0.3 };
      const inner = p[1] > -1.8 && n[2] < 0 ? null : mouth.inside(p, n); if (inner) return inner;
      if (cream(p)) return { m: 'cream', s: Math.max(0.3, 0.86 - 0.7 * cav + 0.12 * ridge + 0.06 * Math.sin(p[1] * 5)) };
      return { m: 'fur', s: Math.max(0.16, 0.5 + 0.26 * n[2] - 0.6 * cav + 0.25 * (ridge - 0.3) + 0.05 * Math.sin(p[0] * 6 + p[1] * 2)) };
    },
  });
  const st = field([-1.8, -4.8, 2.0], [1.8, -0.6, 5.6], 0.13); st.add(ell([1.45, 1.35, 0.7], [0, -2.9, 3.6], [[1, 0, 0], unit([0, 1, 0.42]), unit([0, -0.42, 1])])); S.surface('brow stone', st, { ...at, tris: 200, error: 0.03, crease: 0.5, ao: 0.4, skin: headSkin, paint: slate(0.7) });   // and one between them
  const nose = field([-1.8, -9.2, -0.8], [1.8, -6.4, 2.2], 0.1);
  nose.add(ell([1.15, 0.72, 0.78], [0, -7.85, 0.75])); nose.sub(M(ell([0.24, 0.4, 0.2], [0.55, -8.5, 0.6])), 0.1);
  S.surface('nose', nose, { ...at, tris: 180, crease: 0.4, ao: 0.2, skin: headSkin, paint: (p, n, { cav }) => ({ m: 'ink', s: 0.35 + 0.65 * ss(0.4, 1, n[2]) - 0.5 * cav }) });
  mouth.finish(S, { place: headPlace, tris: 460, fur: 'cream', tone: 0.8, tongue: 'mouth', bone: 'tooth', teeth: 0.95, chin: [[cone([0, -1.4, -2.2], [0, -5.0, -1.8], 1.5, 0.95), 0.3]] });
  // the line of the shut mouth, tucked up into the cheek
  for (const m of [1, -1]) decal(S, `lip ${m}`, whole, { pts: [[1.5, -5.4], [2.1, -4.4], [2.9, -3.2], [3.6, -2.0]].map(([x, y], i) => [x * m, y, lipZ(x, y) + 0.12 * i ** 2 * 0.35]), w: (t) => 0.12 * (1 - 0.6 * t), seg: 9, m: 'ink', s: 0.6, lift: 0.06, ao: 0, place: headPlace, skin: headSkin });
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1;
    const e = field([0.4, -6.2, -0.4], [4.8, -1.6, 3.0], 0.09); e.add(ell([1.3, 0.55, 0.46], sub(EYE, mul(eyeAxes[1], -0.16)), eyeAxes));
    S.surface(`eye ${s}`, e, {
      place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 120, ao: 0,
      paint: (p) => { const q = sub(p, EYE); const a = dot(eyeAxes[0], q) + 0.15; const b = dot(eyeAxes[2], q); return Math.hypot((a - 0.05) / 0.24, b / 0.42) < 1 ? { m: 'ink', s: 0 } : { m: 'eye', s: 0.95 - 0.6 * Math.hypot(a / 1.1, b / 0.45) ** 2, glow: 0.12 }; },
    });
    // the ear: a round cup, red inside, on its own joint
    const ec = [3.3 * k, 1.4, 4.45]; const EB = [[Math.cos(24 * DEG), k * Math.sin(24 * DEG) * 0.9, 0], [0, 0, 0], [k * 0.26, 0.12, 1]]; EB[0] = unit(EB[0]); EB[2] = across(EB[2], EB[0]); EB[1] = cross(EB[2], EB[0]);
    const ear = field(sub(ec, [3, 3, 3.4]), add(ec, [3, 3, 3.4]), 0.15);
    ear.add(ell([1.6, 0.95, 1.7], ec, EB)); ear.add(ell([1.9, 1.3, 1.2], add(ec, [-0.35 * k, -0.1, -1.35]), EB), 0.8); ear.sub(ell([1.05, 0.95, 1.25], add(ec, mul(EB[1], -0.95)), EB), 0.2);
    S.surface(`ear ${s}`, ear, { ...at, tris: 420, crease: 0.6, ao: 0.4, skin: (p) => { const z = ss(headPlace.p([0, 1.5, 3.4])[2], headPlace.p([0, 1.5, 4.6])[2], p[2]); return [['head', 1 - z], [`ear${s}`, z]]; },
      paint: (p, n, { cav }) => { const q = sub(p, ec); const front = dot(EB[1], q) < 0.12 && Math.hypot(dot(EB[0], q) / 1.12, dot(EB[2], q) / 1.32) < 1; return front ? { m: 'inner', s: 0.62 - 0.5 * cav + 0.12 * dot(EB[2], q) } : { m: 'fur', s: 0.52 + 0.2 * n[2] }; } });
    // a long, worn stone over each eye, slanting to the nose, and a smaller one behind it
    {
      const X = unit([3.0 * k, 2.5, 1.0]); const Yb = across([0.55 * k, -0.7, 0.75], X); const Bk = [X, Yb, cross(X, Yb)]; const c = [2.75 * k, -3.2, 2.5]; const b = field(sub(c, [3.6, 3.4, 2.8]), add(c, [3.6, 3.6, 2.8]), 0.13);
      b.add(ell([2.0, 0.7, 0.82], c, Bk)); b.add(ell([1.05, 0.65, 0.72], add(c, mul(X, 2.35)), Bk), 0.05);
      S.surface(`brow stone ${s}`, b, { ...at, tris: 260, error: 0.03, crease: 0.5, ao: 0.4, skin: headSkin, paint: slate(0.74) });
    }
    for (let i = 0; i < 3; i++) S.sweep(`whisker ${s}.${i}`, { pts: [[1.7 * k, -6.9, -0.1 + i * 0.28], [3.4 * k, -7.7, 0.1 + i * 0.5], [5.2 * k, -7.6, -0.3 + i * 0.75]].map(H), seg: 5, sides: 3, occludes: false, ao: 0, caps: false, width: (t) => 0.09 * (1 - 0.8 * t), paint: () => ({ m: 'ink', s: 0.4 }), skin: headSkin });
  }
}

function scarf(S) {
  const loop = (name, z, r, tilt, ph) => {
    const c = bodyAt(uAt((p) => p[2] < z)); const at = (a) => [c[0] + Math.sin(a) * r * 1.02, c[1] - Math.cos(a) * r, z + tilt * Math.cos(a) + 0.25 * Math.sin(a * 2 + ph)];
    const pts = Array.from({ length: 25 }, (_, i) => at((i / 24) * Math.PI * 2 + 2.6)); const fold = (t, a) => Math.sin(a * 3 + 2.4 * Math.sin(t * 9 + ph)) * 0.5 + 0.5;
    S.sweep(name, { pts, seg: 38, sides: 10, caps: false, whole: true, up: (t) => { const a = t * Math.PI * 2 + 2.6; return [Math.sin(a), -Math.cos(a), 0.1]; }, width: () => 1.25, thick: () => 0.75, bump: (t, a) => 0.1 * fold(t, a), ao: 0.55, skin: chestish,
      paint: ({ t, a, top }) => { return { m: 'scarf', s: 0.44 + 0.34 * fold(t, a) + 0.12 * top }; } });
  };
  const chestish = () => [['spine3', 0.8], ['head', 0.2]];
  loop('scarf low', 26.9, 4.15, -0.7, 0); loop('scarf high', 28.6, 3.95, -0.2, 2);
  for (const k of ['A', 'B']) {
    const P = SCARF[k]; const w = (p, t) => { const b = ss(0.3, 0.62, t); const a = ss(0.0, 0.14, t); return [['spine3', 1 - a], [`scarf${k}1`, a * (1 - b)], [`scarf${k}2`, a * b]]; };
    // one end is rolled up like a scroll, the other cut in a swallow's tail
    const split = k === 'A' ? 0.9 : 0.74; const main = Array.from({ length: 7 }, (_, i) => spline(P, mix(0, split, i / 6)));
    const tone = (t, x) => 0.62 + 0.22 * Math.sin(t * 26 + x * 2) - 0.1 * Math.abs(x);
    const up = (t) => [0.25 * Math.sin(t * 7 + (k === 'A' ? 0 : 2)), -1, 0.55 + 0.35 * Math.sin(t * 8 + (k === 'A' ? 1 : 3))];
    S.sweep(`scarf ${k}`, { pts: main, seg: 18, sides: 6, caps: false, up, round: 0.4, width: (t) => 1.45 + 0.15 * Math.sin(t * 8), thick: 0.2, ao: 0.4, skin: (p, { t }) => w(p, t * split), paint: ({ t, side: x, top }) => ({ m: 'scarf', s: tone(t, x) - (top < 0 ? 0.12 : 0) }) });
    if (k === 'A') {
      const e0 = spline(P, split); const d = unit(sub(e0, spline(P, split - 0.04))); const u = across(up(1), d); const x = cross(d, u); const c = add(e0, mul(d, 0.5)); const A = add(c, mul(x, -1.5)); const B = add(c, mul(x, 1.5)); const tip = () => [[`scarf${k}2`, 1]];
      S.sweep('scarf roll', { pts: [A, c, B], seg: 6, sides: 12, up: u, ao: 0.3, whole: true, width: () => 1.0, skin: tip, paint: ({ n, t }) => ({ m: 'scarf', s: t < 0.02 || t > 0.98 ? 0.4 : 0.74 + 0.16 * n[2] }) });
      for (const [i, [e, n]] of [[A, mul(x, -1)], [B, x]].entries()) { const y = cross(n, u); S.sweep(`scarf coil ${i}`, { pts: spiral(add(e, mul(n, 0.3)), u, y, { r: 0.72, r1: 0.12, turns: 1.8 }), seg: 18, sides: 3, up: n, caps: false, ao: 0, width: () => 0.1, thick: 0.06, paint: () => ({ m: 'scarf', s: 0.08 }), skin: tip }); }
    } else for (const m of [1, -1]) {
      const e0 = spline(P, split - 0.02); const e1 = spline(P, 1); const d = sub(e1, e0); const side_ = across([0, 0.45, 1], unit(d));
      S.sweep(`scarf ${k} fork ${m}`, { pts: [add(e0, mul(side_, m * 0.35)), add(add(e0, mul(d, 0.5)), mul(side_, m * 0.95)), add(add(e0, mul(d, m > 0 ? 1.2 : 0.95)), add(mul(side_, m * 1.15), [0, 0, 0.4 * m])), add(add(e0, mul(d, m > 0 ? 1.55 : 1.2)), add(mul(side_, m * 2.1), [0, 0, 1.1 * m]))], seg: 8, sides: 6, up: up(1), round: 0.4, width: (t) => 1.0 * clamp(1 - t ** 1.8) ** 0.8 + 0.02, thick: 0.18, ao: 0.4, skin: (p, { t }) => w(p, split + t * 0.26), paint: ({ t }) => ({ m: 'scarf', s: 0.74 - 0.12 * t }) });
    }
  }
}

function fur(S, { R, jit }) {
  const tuft = (name, root, dir, end, out, L, W, skin, o = {}) => { const d = unit(dir); const p1 = add(root, mul(d, L * 0.45)); lockOf(S, name, { pts: [sub(root, mul(d, 0.3)), p1, add(p1, mul(unit(end), L * 0.55))], out: across(out, d), W, seg: 4, base: 0.46, tipS: 0.62, flank: 0.12, full: 0.35, ao: 0.3, m: 'fur', tone: jit(0.03), skin, ...o }, R, o.n ?? 2); };
  for (const k of [1, -1]) {
    [[[4.1, 0.6, 0.2], [0.12, 1, -0.05], 2.8], [[4.3, 0.3, -0.7], [0.12, 1, -0.3], 3.0], [[3.9, 0.1, -1.6], [0.1, 1, -0.55], 2.8], [[4.2, 1.6, 0.8], [0.6, 1, -0.1], 2.4]].forEach(([p, d, L], i) =>
      tuft(`cheek ${k}.${i}`, H([p[0] * k, p[1], p[2]]), headPlace.n([d[0] * k, d[1], d[2]]), headPlace.n([d[0] * k * 0.6, d[1] + 0.6, d[2] - 0.4]), [k, -0.3, 0.2], L * 0.9, 0.62, headSkin, i < 3 ? { m: 'cream', base: 0.76, tipS: 0.88 } : {}));
    const s = k > 0 ? 'L' : 'R'; const e = J.elbow[s];
    for (let i = 0; i < 3; i++) tuft(`elbow ${s}.${i}`, add(e, [k * 0.4, 0.6, 0.5 - i * 0.7]), [k * 0.6, 1, 0.1 - i * 0.35], [k * 0.4, 0.8, -0.5], [k, 0, 0.4], 3.0 - 0.3 * i, 0.7, () => [[`fore${s}`, 0.5], [`arm${s}`, 0.5]]);
  }
}

/** The three brushes: a dark shaft out of the coil, bound in slate, a swell of cream bristle, and the ink at its point. */
function brushes(S, { R, jit }) {
  for (const b of BRUSHES) {
    const { pts, tip, k } = BRUSH[b]; const top = pts[2]; const D = unit(sub(pts[2], pts[1])); const X = across([0, -1, 0], D); const Y = cross(D, X); const skin = (p) => brushW(b, p[2]);
    S.sweep(`brush ${b}`, { pts: [sub(pts[0], [0, 0, 2.4]), ...pts], seg: 14, sides: 9, up: [0, -1, 0], width: (t) => mix(1.9, 0.85, ss(0, 0.6, t)) * k, ao: 0.5, skin, paint: ({ n, a }) => ({ m: 'fur', s: 0.46 + 0.26 * n[2] + 0.08 * Math.sin(a * 4) }) });
    S.sweep(`binding ${b}`, { pts: [sub(top, mul(D, 0.4)), add(top, mul(D, 0.55)), add(top, mul(D, 1.5))], seg: 4, sides: 9, up: [0, -1, 0], width: () => 1.12 * k, bump: (t) => 0.07 * Math.sin(t * 12), ao: 0.4, skin, paint: ({ n, t }) => ({ m: 'slate', s: 0.58 + 0.18 * n[2] + 0.1 * Math.sin(t * 12) - 0.12 * n[1] }) });
    const base = add(top, mul(D, 1.4));
    S.sweep(`bristle ${b}`, { pts: [base, add(base, mul(D, 1.6 * k)), add(base, mul(D, 3.6 * k))], seg: 7, sides: 12, up: [0, -1, 0], skin, ao: 0.4, width: (t) => (0.95 + 1.0 * Math.sin(Math.PI * clamp(t * 0.62 + 0.06))) * k, bump: (t, a) => 0.05 * Math.sin(a * 6), paint: ({ t, a }) => ({ m: 'cream', s: 0.72 + 0.16 * Math.sin(a * 6) }) });
    // the ink: the bristles run together to a black point that hooks over like a comma
    const L = 5.4 * k; const hook = mul(unit([tip[0], 0.2, 0]), 1.7 * k); const p0 = add(base, mul(D, 2.0 * k)); const line = [p0, add(p0, mul(D, L * 0.4)), add(add(p0, mul(D, L * 0.78)), mul(hook, 0.25)), add(add(p0, mul(D, L)), hook)];
    const W = (t) => spline1([1.82, 1.72, 1.0, 0.05], t) * k; const jag = (a) => 0.05 * Math.sin(a * 5) + 0.035 * Math.sin(a * 9 + 1);
    S.sweep(`ink ${b}`, { pts: line, seg: 14, sides: 12, caps: false, up: [0, -1, 0], width: W, bump: (t, a) => 0.05 * Math.sin(a * 6), ao: 0.3, whole: true, skin, paint: ({ t, a, n }) => (t < 0.22 + jag(a) ? { m: 'cream', s: 0.8 + 0.14 * Math.sin(a * 6) + 0.1 * n[2] } : { m: 'plume', s: 0.4 + 0.3 * n[2] + 0.12 * Math.sin(a * 6) }) });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + jit(0.2); const o = add(mul(X, Math.cos(a)), mul(Y, Math.sin(a))); const at = (t, q) => add(spline(line, t), mul(o, W(t) * q)); const back = i % 2 === 0; lockOf(S, `hair ${b}.${i}`, { pts: back ? [at(0.34, 0.92), at(0.22, 1.04), at(0.08, 1.04)] : [at(0.12, 0.94), at(0.45, 1.06), at(0.8, 1.12)], out: o, W: 0.62 * k, seg: 4, m: 'plume', base: 0.42, tipS: 0.5, flank: 0.12, full: 0.35, ao: 0.3, skin }, R, 1); }
  }
}

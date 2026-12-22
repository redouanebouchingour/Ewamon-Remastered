// Calligrave Majin (a form of Calligrave, whose own model is still a scad): the ink weasel gone mad. Sculpted (src/sculpt.mjs).
//
// From the sprite: a long, sleek, plum-black body that rises out of its own coil, cream down the front and along the underside of
// the coil, everything run through with glowing crimson cracks. A roaring weasel's head: cream cheeks and jaw, a red maw full
// of fangs, burning eyes under two slabs of inkstone, round ears red inside. The seal on its breast is a red ring round an ink
// stroke, with the ink running down from it. A bloodied, tattered scarf blows back behind it in two ends; slate shoulder plates
// and a cracked slate shell on the back; long clawed arms held out, and three brushes standing up out of the coil, bound in
// slate, whose bristles (cream) have burst into tall black tongues of ink.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit,
} from '../src/sculpt.mjs';
import { clump, pastBend, scaleW } from './lib/parts.mjs';
import { even, pushMesh } from './hyoryu.mjs';
import { facet, mark, vein } from './kelvyre.mjs';

const RAMPS = {
  fur: [[0, '#160614'], [0.25, '#330e28'], [0.5, '#551a38'], [0.75, '#6c2640'], [1, '#904058']],
  cream: [[0, '#6e3428'], [0.3, '#b07c50'], [0.6, '#e0b87c'], [0.85, '#f6d8a2'], [1, '#ffeec8']],
  scarf: [[0, '#5a2020'], [0.3, '#96563c'], [0.6, '#cc9c6c'], [0.85, '#ecc898'], [1, '#ffe8c0']],
  blood: [[0, '#54101c'], [0.5, '#a8303a'], [1, '#e0685c']],
  slate: [[0, '#141418'], [0.3, '#34343c'], [0.6, '#5c5c64'], [0.85, '#8e8e94'], [1, '#c4c2c4']],
  ink: [[0, '#08030a'], [0.5, '#1c0a18'], [1, '#4a1c34']],
  plume: [[0, '#7a3a48'], [0.2, '#3a1428'], [0.6, '#260c1c'], [0.85, '#4a1830'], [1, '#8a3048']],
  crack: [[0, '#a00814'], [0.5, '#ee1220'], [1, '#ff3c30']],
  mouth: [[0, '#3a0410'], [0.6, '#b01c2c'], [1, '#e8505a']],
  claw: [[0, '#0c0410'], [0.6, '#30101f'], [1, '#8a5a68']],
  tooth: [[0, '#b08a6a'], [1, '#fffaea']],
  eye: [[0, '#d00c10'], [0.55, '#ff3428'], [1, '#ffb088']],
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
/** The brushes: base, the shaft's bend, the binding, where the bristles leave it, and how tall the ink stands. */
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
  body(S, o); pale(S, o); seal(S, o); cracks(S, o); arms(S, o); armour(S, o); head(S, o); scarf(S, o); fur(S, o); brushes(S, o);
  return S.finish({ aoGain: 0.75, lift: 0.14, cull: 0.004 });
}

function body(S) {
  const seg = 96; const sides = 20;
  S.sweep('body', {
    pts: LINE.map((p) => p.slice(0, 3)), seg, sides, up: (t) => paleAt(t), width: (t) => bodyR(t) * wide(t), thick: (t) => bodyR(t),
    bump: (t, a) => 0.014 * Math.sin(a * 5 + 7 * Math.sin(t * 22)) + 0.012 * Math.sin(t * 150 + a * 3),
    paint: ({ t, a, n }) => ({ m: 'fur', ao: 0.6, s: 0.4 + 0.22 * n[2] - 0.05 * n[1] + 0.09 * Math.sin(a * 7 + Math.sin(t * 60) * 1.6) }),
    skin: (p, { t }) => bodyW(t),
  });
}

/** The pale front: a sheet just over the skin whose edges are brushwork, long and short strokes of fur. */
function pale(S, { R }) {
  const N = 104; const cols = 7; const v = []; const T = []; const rag = [0, 1].map(() => Array.from({ length: N + 1 }, (_, i) => (i % 2 ? 7 : -5) + (R() - 0.5) * 13));
  for (let i = 0; i <= N; i++) {
    const u = mix(0.012, 0.965, i / N);
    const half = mix(mix(58, 50, ss(0.05, 0.2, u)), 34, ss(0.36, 0.5, u)) * ss(1.0, 0.9, u);
    for (let j = 0; j <= cols; j++) {
      const x = (j / cols) * 2 - 1; const deg = x * half + (Math.abs(x) > 0.99 ? Math.sign(x) * rag[x > 0 ? 1 : 0][i] * ss(1, 0.9, u) : 0);
      const q = on(u, deg, Math.abs(x) > 0.99 ? -0.03 : 0.11);
      const coil = ss(0.36, 0.46, u);
      v.push({ p: q.p, n: q.n, m: 'cream', ao: 0.55, s: 0.86 - 0.2 * Math.abs(x) ** 2 - 0.3 * coil + 0.14 * q.n[2] + 0.05 * Math.sin(i * 1.9 + j * 2.1), skin: bodyW(u) });
      if (i && j) { const a = (i - 1) * (cols + 1) + j - 1; T.push(a, a + 1, a + cols + 2, a, a + cols + 2, a + cols + 1); }
    }
  }
  pushMesh(S, 'pale', v, T, 0.55);
}

const stroke = (S, name, list, o) => vein(S, name, list.map(([u, d]) => on(u, d, 0.1)), { seg: list.length * 2, flat: 0.1, lift: 0.03, skin: (p, { t }) => { const x = t * (list.length - 1); const i = Math.min(list.length - 2, Math.floor(x)); return bodyW(mix(list[i][0], list[i + 1][0], x - i)); }, ...o });

/** The seal on the breast: a red ring round a stroke of ink, one slash across it, and the ink running down. */
function seal(S) {
  const u0 = uAt((p) => p[2] < 21.2); const ru = 0.029; const rd = 31;
  const ring = Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2 + 0.4; return [u0 + Math.cos(a) * ru, Math.sin(a) * rd]; });
  vein(S, 'seal', ring.map(([u, d]) => on(u, d, 0.1)), { m: 'crack', w: 0.62, glow: 0.45, seg: 30, flat: 0.1, lift: 0.03, skin: () => bodyW(u0) });
  // three broken strokes, a character that no longer means anything
  stroke(S, 'seal ink 1', [[u0 - 0.016, 15], [u0 - 0.009, 4], [u0 + 0.002, -1], [u0 + 0.016, -3]], { m: 'ink', w: 0.6, glow: 0 });
  stroke(S, 'seal ink 2', [[u0 - 0.012, -15], [u0 - 0.006, -11], [u0 + 0.002, -14]], { m: 'ink', w: 0.5, glow: 0 });
  stroke(S, 'seal ink 3', [[u0 + 0.004, 15], [u0 + 0.011, 12], [u0 + 0.018, 16]], { m: 'ink', w: 0.5, glow: 0 });
  stroke(S, 'seal slash', [[u0 - 0.026, 58], [u0 - 0.017, 32], [u0 - 0.006, 10]], { m: 'ink', w: 0.7, glow: 0 });
  const drips = [[[0.028, -16], [0.05, -20], [0.072, -30]], [[0.026, 12], [0.046, 9], [0.06, 2]], [[0.03, 40], [0.062, 30], [0.09, 12], [0.115, -8]], [[0.034, -46], [0.08, -34], [0.12, -26]]];
  drips.forEach((d, i) => { stroke(S, `drip ${i}`, d.map(([a, b]) => [u0 + a, b]), { m: 'ink', w: 0.75 - 0.08 * i, glow: 0 }); if (i > 1) stroke(S, `drip red ${i}`, d.map(([a, b]) => [u0 + a + 0.006, b + 2]), { m: 'crack', w: 0.28, glow: 0.4, lift: 0.08 }); });
  // red runs along the ragged edge of the pale front, and claw-like ink strokes reach in from it
  for (const m of [1, -1]) {
    const edge = Array.from({ length: 13 }, (_, i) => [mix(u0 + 0.03, 0.37, i / 12), m * (mix(52, 44, i / 12) + (i % 2 ? 8 : -5))]);
    stroke(S, `edge ${m}`, edge, { m: 'crack', w: 0.3, glow: 0.4 });
    for (const [a, l, w] of [[0.07, 26, 0.5], [0.13, 20, 0.42], [0.18, 32, 0.55], [0.245, 24, 0.45]]) stroke(S, `reach ${m} ${a}`, [[u0 + a - 0.008, m * 60], [u0 + a + 0.004, m * 52], [u0 + a + 0.016, m * (52 - l * 0.6)], [u0 + a + 0.036, m * (52 - l)]], { m: 'ink', w, glow: 0 });
  }
}

/** The cracks: a net of forked lines over the dark side of the coil and up the back. */
function cracks(S, { R }) {
  const starts = [];
  for (let i = 0; i < 12; i++) starts.push([mix(0.4, 0.9, i / 11), i % 2 ? 78 : -84]);
  for (let i = 0; i < 5; i++) starts.push([mix(0.05, 0.34, i / 4), i % 2 ? 128 : -140]);
  starts.forEach(([u, d], i) => {
    let p = [u, d]; const sg = Math.sign(d); const line = [p];
    for (let k = 0; k < 4; k++) { p = [clamp(p[0] + (k % 2 ? 0.012 : -0.006) + (R() - 0.5) * 0.016, 0.02, 0.95), p[1] + sg * (20 + 14 * R())]; line.push(p); }
    const w = 0.3 * (0.6 + 0.4 * bodyR(u) / 4.4);
    stroke(S, `crack ${i}`, line, { m: 'crack', w, glow: 0.42 });
    for (const [k, s] of [[1, 1], [3, -1]]) { const q = line[k]; stroke(S, `crack ${i}.${k}`, [q, [clamp(q[0] + s * 0.02, 0.02, 0.95), q[1] + sg * 8], [clamp(q[0] + s * 0.036, 0.02, 0.95), q[1] - sg * 6 + (R() - 0.5) * 16]], { m: 'crack', w: w * 0.8, glow: 0.4 }); }
  });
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
    // two forked cracks down each arm
    const B = basisOn(sub(e, a), [0, -1, 0.3]); const C = basisOn(sub(w, e), [0, -0.3, 1]);
    const lay = (name, from, to, ax, pts, r) => vein(S, name, pts.map(([t, d]) => { const n = unit(add(mul(ax[1], Math.cos(d * DEG)), mul(ax[0], Math.sin(d * DEG)))); return { p: add(lerp3(from, to, t), mul(n, r(t))), n }; }), { m: 'crack', w: 0.24, glow: 0.42, skin: (p) => armW(s, p) });
    lay(`arm crack ${s}`, a, e, B, [[0.45, 20 * k], [0.62, 50 * k], [0.78, 22 * k], [0.95, 46 * k]], (t) => mix(1.95, 1.42, t));
    lay(`fore crack ${s}`, e, w, C, [[0.05, 10 * k], [0.25, -22 * k], [0.45, 16 * k], [0.7, -12 * k], [0.92, 14 * k]], (t) => mix(1.5, 1.12, Math.abs(t - 0.4) * 1.4));
    lay(`fore fork ${s}`, e, w, C, [[0.45, 16 * k], [0.55, 52 * k], [0.75, 66 * k]], (t) => mix(1.52, 1.25, t));
  }
}

/** Inkstone: bands over the shoulders and a cracked shell on the back, all chipped into facets. */
function armour(S, { R, jit }) {
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1; const a = J.shoulder[s]; const d = unit(sub(J.elbow[s], a));
    for (let i = 0; i < 4; i++) {
      const c = add(add(a, mul(d, -1.0 + i * 1.45)), [k * (0.5 - 0.08 * i), 0.1, 0.55]); const B = basisOn(d, [k * 0.5, 0, 1]); const r = 3.35 - i * 0.24;
      const f = field(sub(c, [4.6, 4.6, 4.6]), add(c, [4.6, 4.6, 4.6]), 0.24);
      f.add(ell([r, r, 1.5], c, B)); f.sub(ell([r - 0.75, r - 0.75, 5], c, B), 0.1);
      f.sub(rbox([6, 6, 6], add(c, mul(B[1], -6.4)), 0.2, B), 0.2);                          // only over the outside of the arm
      const m0 = mark(S);
      S.surface(`shoulder plate ${s}.${i}`, f, { tris: 110, error: 0.7, colour: 0, skin: () => [[`arm${s}`, 0.75], ['spine3', 0.25]], paint: () => ({ m: 'slate', s: 0.7 }) });
      facet(S, m0, R, { m: 'slate', base: 0.54, spread: 0.18, flash: 0.2 });
    }
  }
  const slabs = [[25.6, -2.2, 2.6, 2.3], [25.4, 2.3, 2.5, 2.2], [21.8, -2.4, 2.7, 2.4], [21.5, 2.2, 2.6, 2.5], [18.0, 0, 3.0, 2.2]];
  slabs.forEach(([z, x, w, h], i) => {
    const u = uAt((p) => p[2] < z); const c = bodyAt(u); const y = c[1] + bodyR(u) * (1 - 0.055 * Math.abs(x)); const B = basisOn(unit([x * 0.05 + jit(0.06), 0.18, 1]), unit([x * 0.16, 1, 0]));
    const f = field([c[0] + x - 4, y - 2.4, z - 4], [c[0] + x + 4, y + 2.6, z + 4], 0.24);
    f.add(rbox([w, 0.75, h], [c[0] + x, y + 0.1, z], 0.55, B)); f.add(ell([w * 0.85, 0.9, h * 0.8], [c[0] + x, y + 0.5, z], B), 0.5);
    f.sub(cone([c[0] + x + jit(1.5), y + 1.6, z + h], [c[0] + x + jit(1.8), y + 1.5, z - h * 0.3], 0.16, 0.05), 0.15);
    const m0 = mark(S);
    S.surface(`shell ${i}`, f, { tris: 130, error: 0.7, colour: 0, skin: (p) => torsoW(p), paint: () => ({ m: 'slate', s: 0.7 }) });
    facet(S, m0, R, { m: 'slate', base: 0.52, spread: 0.18, flash: 0.18 });
  });
}

function head(S, { R }) {
  const M = (q) => both(q); const at = { place: headPlace, whole: true };
  const f = field([-6.2, -9.4, -4.6], [6.2, 6.4, 6.0], 0.15);
  f.add(ell([4.5, 4.3, 3.7], [0, 1.0, 1.0]));
  f.add(cone([0, -1.4, 0.2], [0, -6.2, 0.15], 2.9, 1.7), 1.2);
  f.add(ell([1.7, 1.15, 1.15], [0, -6.9, 0.3]), 0.5);
  f.add(M(ell([1.9, 2.6, 2.0], [2.9, -0.3, -0.8])), 0.9);
  f.add(M(cone([1.15, -6.7, -0.75], [3.4, -1.0, -1.0], 0.72, 1.05)), 0.4);                     // the lips, drawn back
  f.add(M(cone([0.9, -4.7, 1.85], [3.9, -1.8, 2.75], 0.5, 0.85)), 0.5);                       // brows
  for (let i = 0; i < 3; i++) f.sub(M(cone([0.75, -4.9 - i * 0.62, 1.35 - i * 0.2], [1.75, -4.5 - i * 0.62, 0.4 - i * 0.12], 0.1, 0.08)), 0.25);   // the snarl's wrinkles
  f.sub(M(ell([1.5, 0.95, 0.62], EYE, eyeAxes)), 0.2);
  f.sub(rbox([5, 5.4, 1.6], [0, -5.2, -3.0], 0.2), 0.12);
  f.sub(cone([0, -0.8, -1.35], [0, -6.0, -1.25], 1.75, 1.05), 0.3);
  const cream = (p) => { const jag = 0.35 * Math.sin(p[1] * 3.1 + Math.abs(p[0]) * 2); return p[1] < -1.6 ? p[2] < -0.05 + jag * 0.5 && Math.abs(p[0]) > 0.7 : p[2] < 0.55 + jag + 0.3 * (Math.abs(p[0]) - 3) && p[1] < 2.6 + jag * 2; };
  S.surface('head', f, {
    ...at, tris: 3300, crease: 0.7, error: 0.03, colour: 1.2, ao: 0.5, skin: headSkin,
    paint: (p, n, { cav, ridge }) => {
      const q = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]];
      if (Math.hypot(dot(eyeAxes[0], q) / 1.6, dot(eyeAxes[1], q) / 1.5, dot(eyeAxes[2], q) / 0.7) < 1) return { m: 'ink', s: 0.3 };
      if (p[2] < -0.95 && n[2] < -0.35 && Math.abs(p[0]) < 2.9 && p[1] < 0.6) return { m: 'mouth', s: 0.45 + 0.2 * Math.sin(p[1] * 6) };
      if (cream(p)) return { m: 'cream', s: Math.max(0.3, 0.86 - 0.7 * cav + 0.12 * ridge + 0.06 * Math.sin(p[1] * 5)) };
      return { m: 'fur', s: Math.max(0.16, 0.5 + 0.26 * n[2] - 0.6 * cav + 0.25 * (ridge - 0.3) + 0.05 * Math.sin(p[0] * 6 + p[1] * 2)) };
    },
  });
  const nose = field([-1.8, -9.2, -0.8], [1.8, -6.4, 2.2], 0.1);
  nose.add(ell([1.15, 0.72, 0.78], [0, -7.85, 0.75])); nose.sub(M(ell([0.24, 0.4, 0.2], [0.55, -8.5, 0.6])), 0.1);
  S.surface('nose', nose, { ...at, tris: 180, crease: 0.4, ao: 0.2, skin: headSkin, paint: (p, n, { cav }) => ({ m: 'ink', s: 0.35 + 0.65 * ss(0.4, 1, n[2]) - 0.5 * cav }) });
  // the jaw, on its own joint: the rig holds it wide open
  const j = field([-4.6, -8.6, -5.2], [4.6, 3.6, -0.4], 0.16);
  j.add(cone([0, 0.8, -2.5], [0, -5.4, -2.55], 2.0, 1.15)); j.add(M(cone([2.7, 0.5, -1.9], [0.95, -6.1, -2.2], 0.95, 0.6)), 0.5); j.add(ell([1.15, 0.95, 0.85], [0, -6.2, -2.55]), 0.5);
  j.sub(rbox([5, 7, 1.0], [0, -3.4, -0.5], 0.1), 0.1); j.sub(cone([0, -0.4, -1.55], [0, -5.7, -1.7], 1.5, 0.8), 0.25);
  S.surface('jaw', j, {
    ...at, skin: () => [['jaw', 1]], tris: 720, crease: 0.6, ao: 0.4,
    paint: (p, n, { cav }) => (n[2] > 0.15 && Math.hypot(p[0] / 1.75, (p[1] + 2.8) / 3.7) < 1 ? { m: 'mouth', s: 0.4 } : { m: 'cream', s: 0.82 - 0.5 * cav + 0.12 * n[2] }),
  });
  S.sweep('tongue', {
    pts: [[0, 0, -1.9], [0, -2.4, -1.45], [0, -4.6, -1.55], [0, -6.0, -1.9]].map(H), seg: 8, sides: 8, up: headPlace.n([0, 0, 1]), whole: true, ao: 0.2,
    width: (t) => 1.15 * Math.sqrt(1 - 0.9 * t ** 3), thick: 0.34, paint: ({ side: x, top }) => ({ m: 'mouth', s: 0.62 + 0.3 * Math.abs(x) + 0.08 * top }), skin: () => [['jaw', 1]],
  });
  const teeth = (name, list, joint, n) => {
    const t = field([-3.2, -8.8, -4], [3.2, 0.2, 0.2], 0.1); for (const [a, b, r] of list) t.add(a[0] === 0 ? cone(a, b, r, 0.03) : both(cone(a, b, r, 0.03)));
    S.surface(name, t, { ...at, skin: () => [[joint, 1]], tris: n, ao: 0.2, paint: (p) => ({ m: 'tooth', s: joint === 'head' ? ss(-0.9, -1.7, p[2]) * 0.5 + 0.6 : ss(-2.0, -1.4, p[2]) * 0.5 + 0.6 }) });
  };
  teeth('upper teeth', [[[1.15, -7.2, -1.15], [1.18, -7.4, -3.1], 0.38], [[0.42, -7.75, -1.0], [0.42, -7.9, -1.75], 0.2], [[1.95, -5.7, -1.2], [2.0, -5.75, -2.1], 0.27], [[2.4, -4.4, -1.25], [2.45, -4.4, -2.05], 0.26], [[2.75, -3.0, -1.25], [2.8, -3.0, -1.9], 0.25]], 'head', 420);
  teeth('lower teeth', [[[0.95, -6.35, -1.95], [1.0, -6.6, -0.35], 0.3], [[0.35, -6.7, -1.9], [0.35, -6.8, -1.3], 0.17], [[1.5, -5.0, -1.8], [1.55, -5.05, -1.05], 0.22], [[1.95, -3.7, -1.75], [2.0, -3.75, -1.1], 0.22]], 'jaw', 360);
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1;
    const e = field([0.4, -6.2, -0.4], [4.8, -1.6, 3.0], 0.09); e.add(ell([1.3, 0.55, 0.46], sub(EYE, mul(eyeAxes[1], -0.16)), eyeAxes));
    S.surface(`eye ${s}`, e, {
      place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 120, ao: 0,
      paint: (p) => { const q = sub(p, EYE); const a = dot(eyeAxes[0], q) + 0.15; const b = dot(eyeAxes[2], q); return Math.hypot(a / 0.13, b / 0.42) < 1 ? { m: 'ink', s: 0 } : { m: 'eye', s: 1 - 0.75 * Math.hypot(a / 1.1, b / 0.45) ** 2, glow: 0.85 }; },
    });
    // the ear: a round cup, red inside, on its own joint
    const ec = [3.3 * k, 1.4, 4.45]; const EB = [[Math.cos(24 * DEG), k * Math.sin(24 * DEG) * 0.9, 0], [0, 0, 0], [k * 0.26, 0.12, 1]]; EB[0] = unit(EB[0]); EB[2] = across(EB[2], EB[0]); EB[1] = cross(EB[2], EB[0]);
    const ear = field(sub(ec, [3, 3, 3.4]), add(ec, [3, 3, 3.4]), 0.15);
    ear.add(ell([1.6, 0.95, 1.7], ec, EB)); ear.add(ell([1.9, 1.3, 1.2], add(ec, [-0.35 * k, -0.1, -1.35]), EB), 0.8); ear.sub(ell([1.05, 0.95, 1.25], add(ec, mul(EB[1], -0.95)), EB), 0.2);
    S.surface(`ear ${s}`, ear, { ...at, tris: 420, crease: 0.6, ao: 0.4, skin: (p) => { const z = ss(headPlace.p([0, 1.5, 3.4])[2], headPlace.p([0, 1.5, 4.6])[2], p[2]); return [['head', 1 - z], [`ear${s}`, z]]; },
      paint: (p, n, { cav }) => { const q = sub(p, ec); const front = dot(EB[1], q) < 0.12 && Math.hypot(dot(EB[0], q) / 1.12, dot(EB[2], q) / 1.32) < 1; return front ? { m: 'blood', s: 0.62 - 0.5 * cav + 0.12 * dot(EB[2], q) } : { m: 'fur', s: 0.52 + 0.2 * n[2] }; } });
    // one slab of inkstone over each brow, cracked into blocks, bedded in the skull and scowling
    {
      const lo = k > 0 ? [0, -6.4, 0.8] : [-5.2, -6.4, 0.8]; const b = field(lo, add(lo, [5.2, 6.6, 3.9]), 0.15);
      [[[1.35, -4.35, 2.05], [1.15, 0.95, 0.62], -20], [[3.0, -3.0, 2.6], [1.15, 1.0, 0.66], -38], [[2.0, -2.7, 3.05], [1.2, 1.1, 0.5], -26], [[3.75, -1.4, 2.75], [0.75, 0.9, 0.55], -54]].forEach(([p, h, yaw]) => {
        const a = yaw * DEG * -k; const X = unit([Math.cos(a), Math.sin(a), 0.34 * k]); const Y = across([-Math.sin(a), Math.cos(a), 0.4], X); b.add(rbox(h, [p[0] * k, p[1], p[2]], 0.34, [X, Y, cross(X, Y)]), 0.18);
      });
      const m0 = mark(S);
      S.surface(`brow stone ${s}`, b, { ...at, tris: 260, error: 0.3, colour: 0, skin: headSkin, paint: (p, n, { cav }) => ({ m: 'slate', s: 0.8 - 1.0 * cav }) }); facet(S, m0, R, { m: 'slate', base: 0.44, spread: 0.18, flash: 0.14 });
    }
    for (let i = 0; i < 3; i++) S.sweep(`whisker ${s}.${i}`, { pts: [[1.7 * k, -6.9, -0.1 + i * 0.28], [3.4 * k, -7.7, 0.1 + i * 0.5], [5.2 * k, -7.6, -0.3 + i * 0.75]].map(H), seg: 5, sides: 3, occludes: false, ao: 0, caps: false, width: (t) => 0.09 * (1 - 0.8 * t), paint: () => ({ m: 'ink', s: 0.4 }), skin: headSkin });
  }
  // the cracks over the crown
  const g = (list) => list.map((p) => { const d = unit(sub(p, [0, 1, 0.6])); let q = add([0, 1, 0.6], mul(d, 9)); for (let i = 0; i < 160 && f.at(...q) > 0; i++) q = sub(q, mul(d, 0.05)); const n = f.grad(...q); return { p: H(q), n: headPlace.n(n) }; });
  [[[0.6, -3.4, 5], [0.2, -1, 6], [0.9, 1.5, 6], [0.1, 4, 4.4], [0.7, 6, 1.6]], [[0.9, 1.5, 6], [3, 3.4, 4.2], [3.4, 5, 1.6]], [[0.1, 4, 4.4], [-2.4, 5, 3], [-3, 5.4, 0.4]]].forEach((l, i) => vein(S, `crown crack ${i}`, g(l), { m: 'crack', w: 0.26, glow: 0.42, skin: headSkin }));
}

function scarf(S) {
  const loop = (name, z, r, tilt, ph) => {
    const c = bodyAt(uAt((p) => p[2] < z)); const at = (a) => [c[0] + Math.sin(a) * r * 1.02, c[1] - Math.cos(a) * r, z + tilt * Math.cos(a) + 0.25 * Math.sin(a * 2 + ph)];
    const pts = Array.from({ length: 25 }, (_, i) => at((i / 24) * Math.PI * 2 + 2.6)); const fold = (t, a) => Math.sin(a * 3 + 2.4 * Math.sin(t * 9 + ph)) * 0.5 + 0.5;
    S.sweep(name, { pts, seg: 38, sides: 10, caps: false, whole: true, up: (t) => { const a = t * Math.PI * 2 + 2.6; return [Math.sin(a), -Math.cos(a), 0.1]; }, width: () => 1.25, thick: () => 0.75, bump: (t, a) => 0.1 * fold(t, a), ao: 0.55, skin: chestish,
      paint: ({ t, a, top }) => { const stain = Math.sin(t * 17 + ph) > 0.72; return { m: stain ? 'blood' : 'scarf', s: 0.44 + 0.34 * fold(t, a) + 0.12 * top }; } });
  };
  const chestish = () => [['spine3', 0.8], ['head', 0.2]];
  loop('scarf low', 26.9, 4.15, -0.7, 0); loop('scarf high', 28.6, 3.95, -0.2, 2);
  for (const k of ['A', 'B']) {
    const P = SCARF[k]; const w = (p, t) => { const b = ss(0.3, 0.62, t); const a = ss(0.0, 0.14, t); return [['spine3', 1 - a], [`scarf${k}1`, a * (1 - b)], [`scarf${k}2`, a * b]]; };
    // the end tears into a fork
    const split = 0.74; const main = Array.from({ length: 7 }, (_, i) => spline(P, mix(0, split, i / 6)));
    const tone = (t, x) => 0.62 + 0.22 * Math.sin(t * 26 + x * 2) - 0.1 * Math.abs(x);
    const up = (t) => [0.2 + 0.5 * Math.sin(t * 7 + (k === 'A' ? 0 : 2)), -0.35, 1];
    S.sweep(`scarf ${k}`, { pts: main, seg: 18, sides: 6, caps: false, up, round: 0.4, width: (t) => 1.15 + 0.2 * Math.sin(t * 8), thick: 0.2, ao: 0.4, skin: (p, { t }) => w(p, t * split), paint: ({ t, side: x, top }) => ({ m: t > 0.93 || Math.sin(t * 21 + x) > 0.93 ? 'blood' : 'scarf', s: tone(t, x) - (top < 0 ? 0.12 : 0) }) });
    for (const m of [1, -1]) {
      const e0 = spline(P, split - 0.02); const e1 = spline(P, 1); const d = sub(e1, e0); const side_ = across([0, 0, 1], unit(d));
      S.sweep(`scarf ${k} fork ${m}`, { pts: [add(e0, mul(side_, m * 0.35)), add(add(e0, mul(d, 0.5)), mul(side_, m * 0.95)), add(add(e0, mul(d, m > 0 ? 1.2 : 0.95)), add(mul(side_, m * 1.15), [0, 0, 0.4 * m])), add(add(e0, mul(d, m > 0 ? 1.55 : 1.2)), add(mul(side_, m * 2.1), [0, 0, 1.1 * m]))], seg: 8, sides: 6, up: up(1), round: 0.4, width: (t) => 0.92 * clamp(1 - t ** 1.8) ** 0.8 + 0.02, thick: 0.18, ao: 0.4, skin: (p, { t }) => w(p, split + t * 0.26), paint: ({ t }) => ({ m: 'blood', s: 0.8 - 0.45 * t }) });
    }
  }
}

function fur(S, { R, jit }) {
  const tuft = (name, root, dir, end, out, L, W, skin, o = {}) => { const d = unit(dir); clump(S, name, { root, dir: d, end: unit(end), out: across(out, d), L, W, seg: 5, base: 0.3, depth: 0.4, m: 'fur', tone: -0.24 + jit(0.05), skin, ...o }, R, o.n ?? 2); };
  for (const k of [1, -1]) {
    [[[4.3, -0.4, 0.4], [1, 0.4, 0.0], 3.0], [[4.4, -0.6, -0.8], [1, 0.3, -0.5], 3.3], [[3.7, -0.8, -1.9], [0.8, 0.2, -1], 2.8], [[4.2, 1.2, 0.8], [1, 0.9, -0.1], 2.8]].forEach(([p, d, L], i) =>
      tuft(`cheek ${k}.${i}`, H([p[0] * k, p[1], p[2]]), headPlace.n([d[0] * k, d[1], d[2]]), headPlace.n([d[0] * k * 0.6, d[1] + 0.6, d[2] - 0.4]), [k * 0.4, -1, 0.2], L, 0.8, headSkin, i < 3 ? { m: 'cream', tone: -0.12, base: 0.5 } : {}));
    const s = k > 0 ? 'L' : 'R'; const e = J.elbow[s];
    for (let i = 0; i < 3; i++) tuft(`elbow ${s}.${i}`, add(e, [k * 0.4, 0.6, 0.5 - i * 0.7]), [k * 0.6, 1, 0.1 - i * 0.35], [k * 0.4, 0.8, -0.5], [k, 0, 0.4], 3.0 - 0.3 * i, 0.7, () => [[`fore${s}`, 0.5], [`arm${s}`, 0.5]]);
  }
}

/** The three brushes: a dark shaft out of the coil, bound in slate, a swell of cream bristle, and the ink standing up off it like fire. */
function brushes(S, { R, jit }) {
  for (const b of BRUSHES) {
    const { pts, tip, k } = BRUSH[b]; const top = pts[2]; const D = unit(sub(pts[2], pts[1])); const X = across([0, -1, 0], D); const Y = cross(D, X); const skin = (p) => brushW(b, p[2]);
    S.sweep(`brush ${b}`, { pts: [sub(pts[0], [0, 0, 2.4]), ...pts], seg: 14, sides: 9, up: [0, -1, 0], width: (t) => mix(1.9, 0.85, ss(0, 0.6, t)) * k, ao: 0.5, skin, paint: ({ n, a }) => ({ m: 'fur', s: 0.46 + 0.26 * n[2] + 0.08 * Math.sin(a * 4) }) });
    const m0 = mark(S);
    S.sweep(`binding ${b}`, { pts: [sub(top, mul(D, 0.4)), add(top, mul(D, 0.55)), add(top, mul(D, 1.5))], seg: 4, sides: 9, up: [0, -1, 0], width: () => 1.12 * k, bump: (t) => 0.1 * Math.sin(t * 12), ao: 0.4, skin, paint: () => ({ m: 'slate', s: 0.7 }) });
    facet(S, m0, R, { m: 'slate', base: 0.62, spread: 0.24 });
    const base = add(top, mul(D, 1.4));
    S.sweep(`bristle ${b}`, { pts: [base, add(base, mul(D, 1.6 * k)), add(base, mul(D, 3.6 * k))], seg: 7, sides: 12, up: [0, -1, 0], skin, ao: 0.4, width: (t) => (0.95 + 1.0 * Math.sin(Math.PI * clamp(t * 0.62 + 0.06))) * k, bump: (t, a) => 0.05 * Math.sin(a * 6), paint: ({ t, a }) => ({ m: 'cream', s: 0.72 + 0.16 * Math.sin(a * 6) - 0.4 * ss(0.7, 1, t) }) });
    const up = unit(tip); const L = len(tip);
    const root = add(base, mul(D, 1.5 * k));
    // tongues of ink: one tall, the rest licking up round it
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + jit(0.3); const o = add(mul(X, Math.cos(a)), mul(Y, Math.sin(a))); const big = i === 0 ? 1 : 0.5 + 0.34 * R();
      const p0 = add(root, mul(o, (i === 0 ? 0 : 1.15) * k)); const dir = unit(add(add(mul(D, 0.6), mul(up, 0.6)), mul(o, i === 0 ? 0 : 0.42))); const c = across(add(mul(X, jit(1)), mul(Y, jit(1))), up); const l = L * big;
      const line = [p0, add(add(p0, mul(dir, l * 0.3)), mul(c, l * 0.07)), add(add(p0, mul(unit(add(dir, up)), l * 0.66)), mul(c, -l * 0.07)), add(add(p0, mul(up, l)), mul(c, l * 0.1))];
      S.sweep(`ink ${b}.${i}`, { pts: line, seg: i === 0 ? 11 : 8, sides: 5, caps: false, up: o, round: 0.5, ao: 0.3, skin, width: (t) => (i === 0 ? 1.25 : 0.85) * k * (t < 0.3 ? mix(0.6, 1, ss(0, 0.3, t)) : clamp(1 - ((t - 0.3) / 0.7) ** 1.3) + 0.01), thick: (t) => 0.62 * k * (t < 0.3 ? mix(0.7, 1, ss(0, 0.3, t)) : clamp(1 - ((t - 0.3) / 0.7) ** 1.3) + 0.01), paint: ({ t, top: q }) => ({ m: 'plume', s: 0.18 + 0.78 * t + 0.08 * q }) });
      if (i < 3) { const out = i === 0 ? mul(X, 1) : o; vein(S, `ink crack ${b}.${i}`, [0.12, 0.3, 0.46, 0.62].map((t, j) => ({ p: add(spline(line, t), mul(out, (i === 0 ? 1.0 : 0.62) * k * (1 - t * 0.8) * 0.62 + (j % 2 ? 0.02 : 0.1))), n: out })), { m: 'crack', w: 0.22, glow: 0.42, skin }); }
    }
  }
}

// Flampling (Fire, the chick that will be Solpyre): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a ball of orange fluff, head and body in one, dark red-orange underneath, a paler mask over the brow and a ragged pale
// band across the breast; cross slanted eyes, dark-rimmed, red with a glint; a stub of a beak; a crest of fire coming to a point between the
// brows, red outside, yellow and cream within; short wings held out, their tips alight in yellow; a small flame for a tail; two dark little feet
// dangling. It hangs in the air: the fire under it in the art is scenery and not modelled (GROUND).
//
// The face changes by swapping parts, each on its own joint: the eyes, their shut and happy lines; the lower half of the beak opens.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, sideOf, snap } from './lib/kit.mjs';

export const GROUND = 3.4;

const RAMPS = {
  fluff: [[0, '#3c0c06'], [0.2, '#7e200c'], [0.42, '#c24014'], [0.62, '#fa6212'], [0.82, '#ff8a34'], [1, '#ffb066']],
  flame: [[0, '#a01008'], [0.22, '#e83008'], [0.45, '#ff6a0c'], [0.66, '#ffb01c'], [0.84, '#ffe24a'], [1, '#fff6b8']],
  tip: [[0, '#f07008'], [0.35, '#ffa412'], [0.7, '#ffdc34'], [1, '#fff6b8']],
  beak: [[0, '#5a2008'], [0.4, '#b85c1c'], [0.75, '#f0a046'], [1, '#ffc88e']],
  foot: [[0, '#140e10'], [0.4, '#3a2e32'], [0.75, '#6e585c'], [1, '#a08688']],
  ink: [[0, '#0a0404'], [0.6, '#2a0e0c'], [1, '#6a3028']],
  iris: [[0, '#3a0808'], [0.35, '#8e1814'], [0.7, '#d8381c'], [1, '#ff8a3c']],
  white: [[0, '#d8b8a0'], [0.5, '#f4e4d0'], [1, '#ffffff']],
  mouth: [[0, '#4a1018'], [0.5, '#a8323a'], [1, '#f08a84']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const HC = [0, 0, 23.8]; const HR = [9.3, 8.7, 8.4]; const BC = [0, 0.2, 16.6]; const BR = [10.5, 9.5, 6.8];   // the head, and the body it sits on
export const J = {
  body: [0, 0, 19.0], leg: lr([3.4, -1.2, 12.6]), foot: lr([3.6, -1.6, 9.8]), wing: lr([8.8, 0.6, 18.8]), wing2: lr([13.0, 0.2, 20.8]), tip: lr([15.2, 0, 22.0]),
  crest: [0, -2.6, 30.6], crest2: [0.6, -1.4, 34.6], tail: [-1.2, 9.0, 16.4], jaw: [0, -7.5, 22.0],
};
/** The front of the head at (x, z), pushed out by `k`. */
const faceAt = (x, z, k = 0) => { const q = Math.max(0.05, 1 - (x / HR[0]) ** 2 - ((z - HC[2]) / HR[2]) ** 2); const y = HC[1] - HR[1] * Math.sqrt(q); const n = unit([x / HR[0] ** 2, (y - HC[1]) / HR[1] ** 2, (z - HC[2]) / HR[2] ** 2]); return { p: add([x, y, z], mul(n, k)), n }; };
const EYE = [4.1, 24.4]; const TILT = 20 * DEG;
/** The eyes' frames: x across, y into the head, z up along the face, tipped so the outer corner is the higher one. */
export const EYES = Object.fromEntries(SIDES.map((s) => {
  const o = sideOf(s); const f = faceAt(o * EYE[0], EYE[1], -0.1); const y = mul(unit([f.n[0], f.n[1], f.n[2] * 0.5]), -1); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0);
  const c = Math.cos(o * TILT); const q = Math.sin(o * TILT); return [s, { at: f.p, axes: [add(mul(x0, c), mul(z0, q)), y, add(mul(z0, c), mul(x0, -q))] }];
}));
J.eye = { L: EYES.L.at, R: EYES.R.at };

const on = (j) => () => [[j, 1]];
/** A ragged edge: the zigzag of fluff tips along a, in [0, 1]. */
const tips = (a, f = 1) => { const q = a * f; const r = q - Math.floor(q); return (1 - Math.abs(2 * r - 1)) * (0.65 + 0.35 * Math.sin(Math.floor(q) * 12.9)); };
/** A flat lock of fluff to grow out of a field where the outline should break: `at` on the skin, along `d`, its broad side facing `out`, `L` long and 2 `W` wide. */
function tuft(at, d, out, L, W) {
  const t = unit(d); const n = across(out, t); const a = cross(t, n); const k = 1.9;
  return {
    lo: at.map((v) => v - L - W), hi: at.map((v) => v + L + W),
    d: (x, y, z) => {
      const q = [x - at[0], y - at[1], z - at[2]]; const u = dot(q, t); const r = Math.hypot(dot(q, a), dot(q, n) * k);
      return (u < 0 ? Math.hypot(r, u) - W : u > L ? Math.hypot(r, u - L) : r - W * (1 - u / L) ** 0.8) * 0.62;
    },
  };
}
/** Fire as one blended skin: `licks` are { pts, r }, each fat at its root and drawn out to a point. up(p) is how far up its own lick a point lies. */
function flames(f, licks, soft = 1.4) {
  const N = 9; const S9 = licks.map(({ pts, r }) => Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return { p: spline(pts, t), r: r * (t < 0.24 ? mix(0.84, 1, ss(0, 0.24, t)) : (1 - ((t - 0.24) / 0.76) ** 1.45)) + 0.08 }; }));
  for (const L of S9) for (let i = 0; i < N; i++) f.add(cone(L[i].p, L[i + 1].p, L[i].r, L[i + 1].r), i < 2 ? soft : 0.35);
  return (p) => { let m = 1e9; let t = 0; for (const L of S9) for (let i = 0; i < N; i++) { const a = L[i]; const b = L[i + 1]; const d = sub(b.p, a.p); const k = clamp(dot(sub(p, a.p), d) / dot(d, d)); const e = Math.hypot(p[0] - a.p[0] - d[0] * k, p[1] - a.p[1] - d[1] * k, p[2] - a.p[2] - d[2] * k) - mix(a.r, b.r, k); if (e < m) { m = e; t = (i + k) / N; } } return t; };
}

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  face(S, ball(S)); wings(S); crest(S); tail(S); feet(S);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

const FLUFF = (() => {
  const R = rng(505); const j = (a) => (R() * 2 - 1) * a; const T = [];
  const at = (a, z, k = 0.97) => { const q = Math.sqrt(Math.max(0.05, 1 - ((z - BC[2]) / BR[2]) ** 2)); return [Math.sin(a) * BR[0] * q * k, BC[1] - Math.cos(a) * BR[1] * q * k, z]; };   // a = 0 is straight ahead
  for (const [z, n, L, W, a0] of [[13.2, 11, 2.6, 2.0, 0]]) for (let i = 0; i < n; i++) { const a = ((i + a0) / n) * Math.PI * 2 + j(0.08); T.push([at(a, z + j(0.3), 0.93), [Math.sin(a) * 0.2, -Math.cos(a) * 0.2, -1], [Math.sin(a), -Math.cos(a), -0.2], L * (1 + j(0.2)), W]); }
  // the breast: small feathers lapping down in three rows, the pale band painted over them
  for (const [z, n, half] of [[19.4, 5, 34], [17.8, 6, 42], [16.2, 7, 46]]) for (let i = 0; i < n; i++) { const a = (mix(-half, half, i / (n - 1)) + j(3)) * DEG; T.push([at(a, z + j(0.3), 0.965), [Math.sin(a) * 0.12 + j(0.12), -0.06, -1], [Math.sin(a), -Math.cos(a), 0.1], 2.3 * (1 + j(0.25)), 1.25]); }
  return T;
})();

function ball(S) {
  const f = field([-14.4, -13.6, 8.6], [14.4, 13.4, 34.4], 0.24);
  f.add(ell(BR, BC)); f.add(ell(HR, HC), 1.3);
  for (const s of SIDES) { const o = sideOf(s); f.add(cone(add(faceAt(o * 1.3, 24.9).p, [0, 0.1, 0]), add(faceAt(o * 6.7, 27.9).p, [0, 0.3, 0]), 1.15, 0.85), 0.7); f.add(ell([1.9, 0.42, 1.7], EYES[s].at, EYES[s].axes), 0.4); }   // the scowl, and the ball of the eye under its lid
  for (const t of FLUFF) f.add(tuft(...t), 0.6);
  S.surface('ball', f, {
    tris: 5600, crease: 1.2, ao: 0.35, colour: 1.7, error: 0.03, whole: true, skin: on('body'),
    paint: (p, n, { cav, ridge }) => {
      const [x, y, z] = p; const a = Math.atan2(x, -y);
      const under = ss(0.5, -0.5, z - 13.4 - 1.6 * tips(a, 3.6)); const mask = y < 0 ? ss(0.12, -0.12, Math.hypot(x / 6.4, (z - 28.4) / 2.7) - 1 + 0.2 * tips(x, 0.6)) : 0.9 * ss(0.12, -0.12, Math.hypot((x - 1.5) / 5.0, (z - 29.2) / 2.2) - 1 + 0.2 * tips(x, 0.7));
      const hem = 15.0 + 0.05 * x * x + 1.1 * tips(x, 0.55) + 0.5 * tips(x + 0.7, 1.15); const band = y < 0 ? ss(7.2, 4.2, Math.abs(x)) * ss(20.2, 18.0, z) * ss(-0.5, 1.6, z - hem) : 0;   // soft above, feathering out below
      return { m: 'fluff', s: 0.68 - 0.18 * under + 0.22 * Math.max(mask, band) - 0.45 * cav + 0.16 * (ridge - 0.3) + 0.12 * n[2] };
    },
  });
  return f;
}

function face(S, h) {
  const look = !!process.env.LOOK;   // a still look shows the open eyes only
  const line = (name, joint, pts, w) => S.sweep(name, { pts, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.25 }), skin: () => [[joint, 1]] });
  for (const s of SIDES) {
    const E = EYES[s]; const place = placeAt(E.at, E.axes); const o = sideOf(s);
    // one glossy lens: cream at the inner corner, a red iris, a dark pupil, a glint; the brow cuts it off above
    const e = field([-2.8, -1.2, -2.6], [2.8, 1.2, 2.6], 0.11); e.add(ell([2.2, 0.72, 2.0], [0, 0, 0])); e.sub(rbox([4, 3, 1], [0, 0, 2.1], 0.2), 0.3);
    S.surface(`eye ${s}`, e, {
      tris: 760, place, ao: 0, occludes: false, colour: 3, error: 0.02, skin: on(`eye${s}`),
      paint: (p) => {
        const r = Math.hypot(p[0] / 2.2, p[2] / 2.0); const ix = p[0] + o * 0.15; if (Math.hypot((p[0] + 0.55) / 0.55, (p[2] - 0.45) / 0.55) < 1) return { m: 'white', s: 1, glow: 0.35 };
        if (Math.hypot((p[0] - 0.75) / 0.25, (p[2] + 0.75) / 0.25) < 1) return { m: 'white', s: 1, glow: 0.2 }; if (r > 0.93 || p[2] > 0.98) return { m: 'ink', s: 0.1 };
        const i = Math.hypot(ix / 1.55, p[2] / 1.9); if (Math.hypot(ix / 0.72, (p[2] - 0.1) / 1.05) < 1) return { m: 'ink', s: 0.03 };
        return i < 1 ? { m: 'iris', s: mix(0.35, 1.0, ss(0.8, -1.5, p[2])) - 0.3 * ss(0.8, 1, i), glow: 0.1 } : { m: 'white', s: 0.7 };
      },
    });
    if (look) continue;
    const at = (x, z) => snap(h, place.p([x, -0.5, z]), 0.06);
    line(`shut ${s}`, `shut${s}`, [[-2.0, 0.2], [-1.0, -0.55], [0, -0.8], [1.0, -0.55], [2.0, 0.2]].map(([x, z]) => at(x, z - 0.2)), 0.3); line(`happy ${s}`, `happy${s}`, [[-2.0, -0.9], [-1.0, 0.35], [0, 0.85], [1.0, 0.35], [2.0, -0.9]].map(([x, z]) => at(x, z - 0.1)), 0.34);
  }
  // the beak: a stub, hooked over a darker lower half
  const b = field([-2.6, -14.4, 19.4], [2.6, -5.6, 25], 0.13); b.add(cone([0, -7.9, 22.9], [0, -10.3, 22.4], 1.55, 1.0)); b.add(cone([0, -10.3, 22.4], [0, -11.2, 21.6], 1.0, 0.32), 0.3); b.sub(rbox([4, 6, 1.4], [0, -9, 20.4], 0.1), 0.15); b.sub(both(ell([0.18, 0.3, 0.16], [0.75, -9.8, 23.2])), 0.1);
  S.surface('beak', b, { tris: 420, ao: 0.2, whole: true, skin: on('body'), paint: (p, n, { cav }) => (n[2] < -0.6 && p[1] > -10.7 ? { m: 'mouth', s: 0.4 } : { m: 'beak', s: 0.72 - 0.6 * cav + 0.22 * n[2] - 0.2 * ss(-10.3, -11.3, p[1]) }) });
  const l = field([-2.2, -12.6, 18.8], [2.2, -5.6, 23.2], 0.13); l.add(cone([0, -7.7, 21.5], [0, -10.0, 21.2], 1.2, 0.6)); l.sub(rbox([4, 6, 1.4], [0, -9, 22.95], 0.1), 0.12);
  S.surface('beak low', l, { tris: 220, ao: 0.2, whole: true, skin: on('jaw'), paint: (p, n) => (n[2] > 0.6 ? { m: 'mouth', s: 0.7, glow: 0.1 } : { m: 'foot', s: 0.44 + 0.2 * n[2] }) });
}

/** Stub wings held out: three blunt feathers each, their ends alight. */
function wings(S) {
  const f = field([-2, -3.4, -5.4], [10.4, 3.4, 5.6], 0.2);   // its own frame: x out along the wing, y back, z up
  f.add(ell([4.0, 1.8, 3.2], [2.2, 0, 0])); for (const [x, z, a, L, r] of [[3.0, 1.2, 20, 5.4, 1.4], [3.2, -0.2, 4, 5.0, 1.45], [3.0, -1.8, -14, 4.4, 1.35]]) f.add(cone([x, -0.1, z], [x + L * Math.cos(a * DEG), -0.2, z + L * Math.sin(a * DEG)], r + 0.2, r * 0.62), 0.35);
  f.warp(f.lo, f.hi, (x, y, z) => 0.07 * Math.sin(z * 4.4 - x * 0.6) * ss(1, 3, x));
  for (const s of SIDES) {
    const o = sideOf(s); const x = unit(sub(J.wing2[s], J.wing[s])); const y = across([0, 1, 0], x); const z0 = cross(x, y); const z = z0[2] > 0 ? z0 : mul(z0, -1); const place = placeAt(add(J.wing[s], mul(x, -0.8)), [x, y, z], 1.12);
    S.surface(`wing ${s}`, f, {
      tris: 900, place, crease: 0.7, ao: 0.35, whole: true, skin: (p) => { const d = dot(sub(p, J.wing[s]), x); const a = ss(-0.6, 1.4, d); const b = ss(3.4, 5.8, d); return [['body', 1 - a], [`wing${s}`, a * (1 - b)], [`wing2${s}`, a * b]]; },
      paint: (p, n, { cav }) => ({ m: 'fluff', s: 0.62 + 0.14 * n[2] - 0.45 * cav + 0.2 * ss(1.5, 5, p[0]) - 0.16 * ss(0.4, -2.4, p[2]) }),
    });
    const g = field([-4.4, -4, -3], [5.4, 4, 9.6], 0.22); const up = flames(g, [{ pts: [[0, 0, 0], [0.9, 0, 2.2], [0.2, 0, 4.6], [1.6, 0, 7.6]], r: 1.9 }, { pts: [[-0.9, 0.3, 0.2], [-1.9, 0.3, 1.8], [-1.6, 0.2, 3.2], [-2.5, 0.2, 5.0]], r: 1.1 }, { pts: [[1.2, -0.3, 0], [2.6, -0.3, 1.4], [2.7, -0.3, 2.8], [3.8, -0.2, 4.4]], r: 1.1 }, { pts: [[0.2, -1.0, 0], [0.3, -1.9, 1.6], [-0.2, -1.7, 2.8], [0.2, -2.1, 4.2]], r: 0.9 }], 0.9);
    S.surface(`tip flame ${s}`, g, { tris: 460, error: 0.03, place: placeAt(J.tip[s], [[o, 0, 0], [0, 1, 0], [0, 0, 1]], 1.05), ao: 0, occludes: false, whole: true, skin: on(`tip${s}`), paint: (p) => { const v = 0.88 - 0.78 * ss(0.1, 1, up(p)); return { m: 'tip', s: v, glow: 0.36 * ss(0.1, 0.9, v) + 0.04 }; } });
  }
}

/** The crest: a V of fire between the brows, blazing up and over. Its heart is painted cream and yellow, its edge red. */
function crest(S) {
  const f = field([-8, -11.4, 25.6], [9.6, 7, 43], 0.24);
  const up = flames(f, [{ pts: [[0, -5.4, 29.6], [0.2, -4.6, 33.4], [1.2, -3.2, 37.0], [3.4, -1.8, 41.4]], r: 3.1 }, { pts: [[-1.6, -5.0, 29.8], [-3.6, -4.2, 32.6], [-3.4, -3.2, 34.8], [-4.8, -2.4, 37.6]], r: 2.0 }, { pts: [[1.8, -4.8, 29.8], [4.4, -4.0, 32.0], [4.8, -3.0, 34.2], [7.0, -2.4, 36.6]], r: 2.0 }, { pts: [[0.2, -1.6, 30.8], [-0.6, 0.2, 34.0], [0.4, 1.6, 36.4], [-0.6, 3.4, 39.0]], r: 2.4 }, { pts: [[-0.6, -6.6, 30.2], [-1.0, -6.6, 32.4], [-0.4, -6.0, 34.0], [-0.9, -5.8, 36.0]], r: 1.2 }], 1.6);
  f.add(cone([0, -6.6, 30.4], [0, -9.0, 26.6], 1.7, 0.2), 1.2);                          // its point, down between the brows
  S.surface('crest', f, {
    tris: 1900, error: 0.03, ao: 0, occludes: false, whole: true, colour: 1.4, skin: (p) => { const a = ss(29.6, 31.4, p[2]); const b = ss(33, 37, p[2]); return [['body', 1 - a], ['crest1', a * (1 - b)], ['crest2', a * b]]; },
    paint: (p) => { const c = Math.hypot((p[0] - 0.12 * Math.max(0, p[2] - 31)) / 3.3, (p[2] - 31.6) / 4.6); const v = 1.06 - 0.56 * Math.min(1.6, c) ** 1.4 - 0.3 * ss(0.45, 1, up(p)); return { m: 'flame', s: v, glow: 0.38 * ss(0.3, 0.95, v) + 0.04 }; },
  });
}

/** The little flame it sits on: its tail. */
function tail(S) {
  const f = field([-5, -4, -3], [5, 5, 10], 0.22); const up = flames(f, [{ pts: [[0, -0.6, 0], [-0.4, 1.0, 2.4], [0.5, 1.8, 5.0], [-0.5, 2.8, 8.4]], r: 2.3 }, { pts: [[1.2, -0.3, 0], [2.7, 0.8, 1.8], [2.5, 1.2, 3.4], [3.7, 1.8, 5.4]], r: 1.4 }, { pts: [[-1.2, -0.3, 0], [-2.6, 0.8, 1.6], [-2.4, 1.2, 3.0], [-3.4, 1.8, 4.6]], r: 1.3 }, { pts: [[0.2, 0.8, -0.2], [0.4, 2.4, 1.2], [0, 2.8, 2.6], [0.4, 3.6, 4.2]], r: 1.2 }], 1.0);
  S.surface('tail', f, { tris: 700, error: 0.03, place: placeAt(J.tail, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 1.05), ao: 0, occludes: false, whole: true, skin: on('tail1'), paint: (p) => { const v = 1.08 - 0.5 * Math.min(1.6, Math.hypot(p[0] / 2.4, (p[2] - 1.0) / 3.4)) ** 1.3 - 0.25 * ss(0.5, 1, up(p)); return { m: 'flame', s: v, glow: 0.36 * ss(0.3, 0.95, v) + 0.04 }; } });
}

/** Dark little feet, toes hanging. */
function feet(S) {
  const f = field([-2.6, -3.4, -4.6], [2.6, 2.4, 4.2], 0.13); f.add(cone([0, 0, 3.4], [0, -0.2, 0.2], 0.85, 0.72)); f.add(ell([1.05, 1.0, 0.8], [0, -0.2, 0]), 0.4);
  for (const x of [-1, 0, 1]) { f.add(cone([x * 0.5, -0.5, -0.2], [x * 1.15, -1.1, -1.7], 0.52, 0.46), 0.14); f.add(cone([x * 1.15, -1.1, -1.7], [x * 1.25, -0.9, -2.7], 0.44, 0.12), 0.1); } f.add(cone([0, 0.4, -0.2], [0, 1.2, -1.5], 0.45, 0.14), 0.14);
  for (const s of SIDES) S.surface(`foot ${s}`, f, { tris: 460, place: placeAt(J.foot[s], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 1.12), crease: 0.4, ao: 0.4, skin: (p) => { const w = ss(11.4, 10.0, p[2]); return [[`leg${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => ({ m: 'foot', s: 0.5 - 0.6 * cav + 0.2 * n[2] + 0.06 * Math.sin(p[2] * 7) }) });
}

export default { build, J, GROUND };

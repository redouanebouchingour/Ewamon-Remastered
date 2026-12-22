// Necrogeist Majin (Ghost, the feral form): sculpted (src/sculpt.mjs), a sculpt of its own; the base stays a scad.
//
// From the sprite: one big cracked indigo egg of a ghost, head and body in one, two horns at its top corners; blood-red slanted
// eyes and a wide crescent of a maw, red inside, dark fangs off the upper lip; a glossy red orb sunk in its belly with crimson cracks
// running from it over the belly, brow and back; thin arms with drooping claws; four torn bat wings behind it, the upper pair huge,
// purple between crimson veins and rimmed in pale cyan, holes in them; a ghost's tail that dips, humps and curls off to its left; a
// jagged crimson crown floating over the horns and a broken red ring above that.
// The stance is the game's: facing -Y, the wings spread symmetric behind the back.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { chainW, pastBend } from './lib/parts.mjs';
import { SIDES, sideOf } from './sunjaw.mjs';

const RAMPS = {
  skin: [[0, '#140820'], [0.22, '#311448'], [0.45, '#552a76'], [0.68, '#78449e'], [0.88, '#9c68c2'], [1, '#c096dc']],
  memb: [[0, '#1c0428'], [0.25, '#420c5c'], [0.5, '#7a1492'], [0.75, '#a42cba'], [1, '#cc62de']],
  rim: [[0, '#4a7a88'], [0.5, '#96ccd2'], [1, '#e0fbfa']],
  crim: [[0, '#2c0210'], [0.25, '#740628'], [0.5, '#b80a38'], [0.75, '#ee1c4c'], [1, '#ff7a94']],
  eye: [[0, '#8c0018'], [0.5, '#ff1838'], [1, '#ff9a8c']],
  ink: [[0, '#07020c'], [1, '#1e0c2c']],
  claw: [[0, '#38205a'], [1, '#c8b0e0']],
};

// ---- numbers -----------------------------------------------------------------------------------------------------------

const EGG = [[[6.7, 5.7, 7.0], [0, 0, 15.2]], [[7.0, 5.9, 5.8], [0, 0, 22.4]]];
export const TAIL = [[0, 0.4, 11.0], [2.0, 0.9, 7.2], [5.4, 1.4, 4.7], [8.6, 2.0, 6.4], [10.6, 2.2, 5.4], [10.5, 2.2, 2.7], [11.3, 2.2, 1.0], [12.9, 2.2, 1.9]];
const TAIL_R = [4.6, 3.5, 2.3, 1.75, 1.45, 1.15, 0.8, 0.2];
export const TAIL_JOINTS = 5;
export const J = {
  body: [0, 0, 13.0], head: [0, 0.2, 18.2], jaw: [0, 1.0, 20.6], core: [0, -5.0, 13.7],
  shoulder: { L: [6.0, -1.2, 18.2], R: [-6.0, -1.2, 18.2] }, elbow: { L: [9.8, -2.0, 16.0], R: [-9.8, -2.0, 16.0] }, wrist: { L: [11.4, -4.9, 17.0], R: [-11.6, -4.6, 16.4] },
  crown: [0, 0, 30.6], ring: [0, 0, 38.1],
  wing: { L: [2.2, 5.0, 20.4], R: [-2.2, 5.0, 20.4] }, hind: { L: [2.2, 5.0, 17.6], R: [-2.2, 5.0, 17.6] },
};
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, 0.1 + (i / TAIL_JOINTS) * 0.86));
const EYE = [3.4, 24.0];

/** The wings, in their own (x, z) as seen from the front, on its left: leading edge, then the trailing edge's spurs with the hollow between them. */
const WINGS = {
  wing: {
    lead: [[1.6, 21.0], [5.2, 24.4], [8.6, 29.4], [12.6, 33.6], [17.2, 36.3], [23.0, 37.4]],
    spurs: [[23.0, 37.4], [21.0, 30.6], [21.4, 27.0], [19.0, 23.0], [17.8, 18.8], [12.4, 17.2], [1.6, 18.6]],
    dips: [[20.2, 33.6], [18.9, 29.4], [18.2, 25.4], [16.2, 21.4], [14.4, 19.8], [7.4, 19.8]],
    veins: [[[3.0, 20.8], [9.0, 25.6], [14.6, 30.6], [20.4, 35.0]], [[9.0, 25.6], [14.0, 27.4], [20.2, 30.0]], [[3.0, 20.4], [9.6, 22.6], [15.2, 25.0], [20.4, 26.8]], [[9.6, 22.6], [14.0, 22.2], [18.0, 22.6]], [[3.0, 20.0], [9.4, 20.8], [13.2, 20.0], [16.8, 19.0]], [[11.6, 28.0], [12.0, 30.6], [11.4, 32.0]], [[15.2, 25.0], [16.8, 27.4], [16.6, 29.0]], [[9.4, 20.8], [11.6, 19.2], [12.2, 18.0]]],
    holes: [[18.4, 32.6, 0.85], [15.6, 21.4, 0.6], [16.9, 27.0, 0]],
  },
  hind: {
    lead: [[1.6, 17.8], [6.4, 18.4], [10.8, 17.2], [13.8, 14.6], [15.0, 11.8]],
    spurs: [[15.0, 11.8], [16.4, 6.2], [11.4, 6.6], [8.2, 8.0], [2.2, 14.4]],
    dips: [[14.7, 9.4], [13.2, 9.4], [9.6, 9.0], [6.0, 11.4]],
    veins: [[[3.0, 17.2], [8.0, 15.6], [12.0, 12.4], [14.4, 9.2], [15.8, 7.2]], [[8.0, 15.6], [11.4, 14.8], [14.0, 12.6]], [[3.0, 16.6], [7.6, 13.4], [10.2, 10.2], [11.2, 7.6]], [[6.2, 14.4], [7.2, 11.4], [7.8, 9.0]]],
    holes: [[11.6, 11.0, 0.55]],
  },
};
/** Where a wing's (x, z) lies in the world: behind the back, swept back towards the tips, cupped between the fingers. */
const lay = (name, x, z) => { const k = name === 'wing' ? 1 : 0; const r = Math.hypot(x - 1.6, z - (k ? 20 : 17)); const a = Math.atan2(z - (k ? 20 : 17), x - 1.6); return 5.0 + (k ? 0 : 0.7) + 0.2 * r + 0.0045 * r * r + 0.035 * r * Math.sin(a * 11 + (k ? 0.4 : 1.6)); };

// ---- skin weights ---------------------------------------------------------------------------------------------------

/** The share of the tail's length a point sits at. */
const tailU = (p) => { let b = 0; let m = 1e9; for (let i = 0; i <= 48; i++) { const c = spline(TAIL, i / 48); const d = Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) - 0.6 * spline1(TAIL_R, i / 48); if (d < m) { m = d; b = i / 48; } } return b; };
function eggW(p) {
  if (p[2] < 9.6) { const u = tailU(p); const t = ss(9.6, 7.4, p[2]); return [['body', 1 - t], ...chainW('tail', TAIL_JOINTS, 'body', clamp((u - 0.1) / 0.86)).map(([j, w]) => [j, w * t])]; }
  const h = ss(15.4, 20.4, p[2]);
  const jaw = 0.95 * ss(1.0, -3.4, p[1]) * ss(20.9, 19.6, p[2]) * ss(14.4, 18.0, p[2]) * ss(6.4, 4.0, Math.abs(p[0]));
  return [['body', (1 - h) * (1 - jaw)], ['head', h * (1 - jaw)], ['jaw', jaw]];
}
function armW(s, p) {
  const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 0.9);
  const b = ss(1.2, -0.6, dot(sub(p, J.shoulder[s]), unit(sub(J.elbow[s], J.shoulder[s]))));
  return [['body', b], [`arm${s}`, (1 - b) * (1 - f)], [`fore${s}`, (1 - b) * f]];
}

export function build() {
  const S = sculpture(RAMPS);
  const egg = body(S);
  cracks(S, egg); face(S); horns(S); arms(S); wings(S); crown(S);
  return S.finish({ aoGain: 0.7, lift: 0.16, cull: 0.003 });
}

/** The smile's line at x: its middle hangs, its corners run up the cheeks. */
const grin = (x) => 19.2 + 0.125 * x * x;

function body(S) {
  const f = field([-8.6, -7.4, -0.6], [14.6, 7.4, 29.6], 0.2);
  for (const [r, at] of EGG) f.add(ell(r, at), 3.0);
  f.add(both(cone([4.4, 0.4, 25.6], [5.6, 0.4, 27.6], 2.2, 1.5)), 1.4);                                        // the horns' roots
  for (let i = 0; i < 28; i++) { const a = i / 28; const b = (i + 1) / 28; f.add(cone(spline(TAIL, a), spline(TAIL, b), spline1(TAIL_R, a), spline1(TAIL_R, b)), i < 8 ? 2.2 : 0.3); }
  f.add(both(cone([0.9, -5.65, 23.95], [5.2, -4.0, 26.0], 0.8, 0.95)), 0.8);                                     // a heavy, slanted brow
  f.add(both(ell([1.7, 1.2, 1.2], [4.7, -3.9, 21.6])), 1.0);                                                  // cheeks bunched up by the grin
  f.sub(both(ell([1.95, 1.3, 1.02], [EYE[0], -5.6, EYE[1]], slant())), 0.25);
  // the maw: a crescent carved deep, wider below than above
  for (let i = 0; i < 16; i++) { const x0 = -4.7 + (9.4 * i) / 16; const x1 = -4.7 + (9.4 * (i + 1)) / 16; const y = (x) => -5.75 + 0.075 * x * x; const r = (x) => 0.16 + 1.25 * Math.sqrt(Math.max(0, 1 - (x / 4.75) ** 2)); f.sub(cone([x0, y(x0), grin(x0) + 0.32], [x1, y(x1), grin(x1) + 0.32], r(x0), r(x1)), 0.12); }
  f.sub(ell([2.62, 1.7, 2.62], [0, -6.1, 13.7]), 0.35);                                                       // the orb's socket
  S.surface('egg', f, {
    tris: 5600, crease: 1.1, ao: 0.4, colour: 1.0, whole: true, error: 0.03, skin: eggW,
    paint: (p, n, { cav, ridge }) => {
      if (p[1] < -2.5) {
        const T = slant(); const q = [Math.abs(p[0]) - EYE[0], p[1] + 5.1, p[2] - EYE[1]];
        if (Math.hypot(dot(T[0], q) / 2.05, dot(T[2], q) / 1.08) < 1) return { m: 'ink', s: 0.4 };
        const g = p[2] - grin(p[0]) - 0.32; const r = 0.16 + 1.25 * Math.sqrt(Math.max(0, 1 - (p[0] / 4.75) ** 2));
        if (Math.abs(p[0]) < 4.75 && Math.abs(g) < r * 1.02 && p[1] > -5.72 + 0.075 * p[0] * p[0]) return g < 0.1 ? { m: 'crim', s: mix(0.62, 0.8, ss(0.1, -0.8, g)), glow: 0.3 } : { m: 'crim', s: 0.2 };
        if (Math.hypot(p[0], p[2] - 13.7) < 2.5) return { m: 'crim', s: 0.12 };
      }
      return { m: 'skin', s: 0.5 - 0.75 * cav + 0.2 * (ridge - 0.2) + 0.22 * ss(20, 28, p[2]) * ss(0, 0.8, n[2]) + 0.14 * n[2] - 0.12 * ss(12, 7, p[2]) + 0.12 * ss(8, 3, p[2]) };
    },
  });
  return f;
}

/** Pulls a point onto the field's surface (and `k` past it). */
function snap(f, p, k = 0) { let q = p; for (let i = 0; i < 7; i++) { const d = f.at(...q); const g = f.grad(...q); q = sub(q, mul(g, clamp(d, -1.2, 1.2))); } return add(q, mul(f.grad(...q), k)); }

function cracks(S, f) {
  // each crack: points in (x, z) on the front (-1) or the back (1), pressed onto the skin
  const L = [
    [-1, 0.24, [[1.9, 15.4], [3.4, 16.4], [3.9, 17.7], [5.2, 18.2], [6.1, 19.6]]], [-1, 0.15, [[3.4, 16.4], [4.6, 15.6], [4.9, 14.2]]],
    [-1, 0.24, [[-1.9, 15.4], [-3.2, 16.2], [-3.8, 17.3], [-5.4, 18.0], [-6.2, 19.2]]], [-1, 0.14, [[-3.8, 17.3], [-4.9, 16.6], [-5.7, 16.9]]],
    [-1, 0.24, [[2.0, 12.0], [3.6, 11.4], [4.4, 10.2], [5.9, 10.6]]], [-1, 0.17, [[4.4, 10.2], [4.7, 8.9], [5.4, 7.9]]], [-1, 0.2, [[-1.9, 11.9], [-2.7, 10.7], [-2.5, 9.6], [-3.4, 8.9]]],
    [-1, 0.2, [[1.6, 28.2], [0.9, 27.0], [1.7, 26.0], [1.5, 25.0]]], [-1, 0.14, [[0.9, 27.0], [-0.3, 26.5]]],
    [1, 0.26, [[-1.8, 27.6], [-0.6, 26.2], [0.8, 26.4], [1.7, 25.0]]], [1, 0.17, [[-0.6, 26.2], [-0.9, 24.6]]], [1, 0.24, [[1.6, 21.0], [0.2, 20.4], [-1.4, 21.2]]],
    [1, 0.28, [[2.6, 16.4], [1.8, 14.6], [0.2, 13.4], [-1.2, 12.2], [-2.6, 11.8], [-3.6, 9.8]]], [1, 0.2, [[0.2, 13.4], [1.6, 12.2], [3.6, 11.4], [5.0, 9.4]]], [1, 0.17, [[-1.2, 12.2], [-1.0, 10.6], [-2.0, 9.6]]],
  ];
  L.forEach(([side, w, pts], i) => {
    const P = pts.map(([x, z]) => snap(f, [x, side * 5.2, z], 0.02));
    const fine = Array.from({ length: (P.length - 1) * 2 + 1 }, (_, k) => snap(f, k % 2 ? lerp3(P[(k - 1) / 2], P[(k + 1) / 2], 0.5) : P[k / 2], 0.02));
    S.sweep(`crack ${i}`, { pts: fine, seg: (fine.length - 1) * 2, sides: 4, up: (t) => f.grad(...spline(fine, t)), ao: 0, occludes: false, caps: false, width: (t) => w * (1 - 0.85 * t) + 0.02, thick: 0.1, paint: ({ top }) => ({ m: 'crim', s: 0.62 + 0.12 * top, glow: 0.35 }), skin: eggW });
  });
}

/** The eyes' axes: the inner corner low, the face curving off. */
function slant() { const x = unit([0.84, 0.4, 0.42]); const y = across([0.42, -0.9, 0.05], x); return [x, y, cross(x, y)]; }

function face(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const e = field([0.8, -7, 21.4], [6.2, -3.0, 25.8], 0.12); e.add(ell([1.8, 0.7, 0.8], [EYE[0], -4.95, EYE[1]], slant()));
    S.surface(`eye ${s}`, e, {
      tris: 260, ao: 0, skin: () => [[`eye${s}`, 1]], place: placeAt([0, 0, 0], [[o, 0, 0], [0, 1, 0], [0, 0, 1]]),
      paint: (p) => { const T = slant(); const q = [p[0] - EYE[0] + 0.45, 0, p[2] - EYE[1] + 0.1]; const d = Math.hypot(dot(T[0], q) / 0.34, dot(T[2], q) / 0.3); return { m: 'eye', s: d < 1 ? 0.95 : 0.5 - 0.1 * ss(0, 1, Math.abs(p[0] - EYE[0]) / 1.7), glow: 0.55 }; },
    });
  }
  // fangs: dark, off the upper lip; nubs of teeth along the lower one
  const up = field([-5, -7, 17.6], [5, -3.4, 23.4], 0.12); const low = field([-4.4, -7, 16.8], [4.4, -3.4, 22.4], 0.12); const Y = (x) => -5.55 + 0.075 * x * x;
  for (const [x, L, r] of [[1.6, 1.9, 0.52], [3.0, 1.0, 0.34]]) up.add(both(cone([x, Y(x), grin(x) + 1.45 * Math.sqrt(1 - (x / 4.75) ** 2) + 0.15], [x * 0.96, Y(x) - 0.1, grin(x) + 1.45 * Math.sqrt(1 - (x / 4.75) ** 2) - L], r, 0.04)));
  for (const [x, L, r] of [[0.95, 0.75, 0.3], [2.5, 0.85, 0.3]]) low.add(both(cone([x, Y(x) + 0.05, grin(x) - 1.0 * Math.sqrt(1 - (x / 4.75) ** 2) - 0.2], [x * 1.02, Y(x) - 0.05, grin(x) - 1.0 * Math.sqrt(1 - (x / 4.75) ** 2) + L], r, 0.04)));
  S.surface('fangs', up, { tris: 380, whole: true, ao: 0.2, skin: () => [['head', 1]], paint: (p, n) => ({ m: 'claw', s: 0.3 + 0.35 * ss(-0.2, -1, n[1]) }) });
  S.surface('low teeth', low, { tris: 260, whole: true, ao: 0.2, skin: () => [['jaw', 0.95], ['head', 0.05]], paint: (p, n) => ({ m: 'claw', s: 0.3 + 0.35 * ss(-0.2, -1, n[1]) }) });
  // the orb: glossy glass with a pink glint, a dark collar round it
  const o = field([-2.8, -2.8, -2.8], [2.8, 2.8, 2.8], 0.18); o.add(ell([2.32, 2.32, 2.32], [0, 0, 0]));
  S.surface('orb', o, { tris: 620, place: placeAt(J.core, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0.15, colour: 1.6, skin: () => [['core', 1]], paint: (p, n) => { const h = dot(n, unit([-0.42, -0.72, 0.6])); return { m: 'crim', s: h > 0.955 ? 1 : 0.34 + 0.4 * ss(-0.2, 0.9, h), glow: 0.3 + 0.2 * ss(0.4, 1, h) }; } });
  const R = 2.52; S.sweep('collar', { pts: Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * Math.PI * 2.02; return [R * Math.cos(a), -5.35 + 0.04 * (R * Math.cos(a)) ** 2, 13.7 + R * Math.sin(a)]; }), seg: 24, sides: 6, caps: false, up: [0, -1, 0], width: () => 0.42, paint: ({ top }) => ({ m: 'skin', s: 0.14 + 0.2 * top }), skin: eggW });
}

function horns(S) {
  for (const o of [1, -1]) S.sweep(`horn ${o}`, {
    pts: [[4.6, 0.4, 26.0], [6.2, 0.3, 28.2], [6.9, 0.2, 30.2], [6.7, 0.0, 32.0]].map(([x, y, z]) => [o * x, y, z]), seg: 12, sides: 10, up: [0, -1, 0.2], width: (t) => spline1([2.1, 1.5, 0.85, 0.03], t), bump: (t) => 0.03 * Math.sin(t * 44),
    paint: ({ t, n }) => ({ m: 'skin', s: 0.6 + 0.16 * t + 0.14 * n[2] + 0.03 * Math.sin(t * 44) * t }), skin: () => [['head', 1]],
  });
}

function arms(S) {
  const h = field([-2.6, -2.2, -3.4], [2.6, 4.8, 1.8], 0.13);
  h.add(cone([0, -1.2, 0], [0, 0.4, 0], 0.72, 0.85)); h.add(ell([1.25, 1.2, 0.75], [0, 1.0, 0]), 0.5);
  for (const [x, y, L, k] of [[-1.05, 1.3, 0.9, 0.5], [-0.05, 1.8, 1.05, 0.3], [0.95, 1.5, 0.95, 0.3], [1.35, 0.4, 0.75, 1.0]]) {
    const a = [x, y, 0]; const b = [x * (1.3 + 0.2 * k), y + 1.0 * L, 0.1]; const c = [x * (1.4 + 0.3 * k), y + 1.7 * L, -0.9]; const e = [x * (1.35 + 0.3 * k), y + 1.75 * L, -2.5 * L];
    h.add(cone(a, b, 0.5, 0.44), 0.2); h.add(cone(b, c, 0.44, 0.36), 0.1); h.add(cone(c, e, 0.36, 0.05), 0.1);
  }
  for (const s of SIDES) {
    const sh = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const y = unit(add(unit(sub(w, e)), [0, -0.2, -0.1])); const z = across([0, -0.2, 1], y); const x = mul(cross(y, z), sideOf(s));
    S.sweep(`arm ${s}`, { pts: [add(sh, [-sideOf(s) * 1.6, 0.4, 0.2]), lerp3(sh, e, 0.4), e, lerp3(e, w, 0.55), w], seg: 16, sides: 9, up: [0, 0, 1], whole: true, width: (t) => spline1([1.6, 1.15, 1.0, 0.85, 0.72], t), paint: ({ n, t }) => ({ m: 'skin', s: 0.5 + 0.2 * n[2] + 0.04 * Math.sin(t * 30) }), skin: (p) => armW(s, p) });
    S.surface(`hand ${s}`, h, { tris: 640, place: placeAt(w, [x, y, z], 1.15), crease: 0.5, whole: true, ao: 0.5, skin: () => [[`hand${s}`, 1]], paint: (p, n, { cav }) => (p[2] < -1.0 ? { m: 'claw', s: 0.35 + 0.5 * ss(-1.0, -2.4, p[2]) } : { m: 'skin', s: 0.58 - 0.8 * cav + 0.18 * n[2] }) });
  }
}

const arc = (a, m, b, n) => Array.from({ length: n }, (_, i) => { const t = i / n; const q = [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * (2 * m[k] - (a[k] + b[k]) / 2) + t * t * b[k]); return q; });
/** Signed distance to a closed polygon (negative inside), in 2D. */
function polyD(P, x, z) {
  let d = 1e9; let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[j]; const [bx, bz] = P[i]; const ex = bx - ax; const ez = bz - az; const t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez));
    d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t)); if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside ? -d : d;
}

function wings(S) {
  for (const [name, W] of Object.entries(WINGS)) {
    const edge = W.dips.map((m, i) => arc(W.spurs[i], m, W.spurs[i + 1], 6)); const lead = Array.from({ length: 14 }, (_, i) => spline(W.lead, i / 13));
    const poly = [...lead, ...edge.flat().slice(1), W.spurs.at(-1)]; const xs = poly.map((p) => p[0]); const zs = poly.map((p) => p[1]);
    const lo = [Math.min(...xs) - 0.6, 3.6, Math.min(...zs) - 0.6]; const hi = [Math.max(...xs) + 0.6, name === 'wing' ? 14.5 : 11.5, Math.max(...zs) + 0.6];
    const holes = W.holes.filter((h) => h[2] > 0);
    const f = field(lo, hi, 0.26);
    f.add({ lo, hi, d: (x, y, z) => { const q = Math.abs(y - lay(name, x, z)) * 0.93 - 0.17; if (q > 1.4) return q; let d = polyD(poly, x, z); for (const [hx, hz, r] of holes) d = Math.max(d, r - Math.hypot(x - hx, z - hz)); return Math.max(d, q); } });
    const at = (o) => ([x, z]) => [o * x, lay(name, x, z), z];
    for (const s of SIDES) {
      const o = sideOf(s); const root = J[name][s];
      const skin = (p) => { const r = Math.hypot(Math.abs(p[0]) - Math.abs(root[0]), p[2] - root[2]); const b = ss(1.6, 0, r) * 0.7; if (name === 'hind') return [['body', b], [`hind${s}`, 1 - b]]; const t = ss(8, 15, r); return [['body', b], [`wing${s}`, (1 - b) * (1 - t)], [`wing${s}2`, (1 - b) * t]]; };
      const flat = (nm, pts, w, th, m, sv, glow, seg, sides = 4) => S.sweep(`${name} ${nm} ${s}`, { pts: pts.map(at(o)), seg, sides, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: w, thick: th, paint: ({ t, top }) => ({ m, s: sv(t, top), glow }), skin });
      S.surface(`${name} membrane ${s}`, f, {
        tris: name === 'wing' ? 900 : 480, place: placeAt([0, 0, 0], [[o, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0.35, occludes: name === 'wing', colour: 0.9, error: 0.12, crease: 0.5, skin,
        paint: (p) => {
          // darkest along the leading edge and at the root, streaked along the fingers
          let d = 1e9; for (const q of lead) d = Math.min(d, Math.hypot(p[0] - q[0], p[2] - q[1])); const a = Math.atan2(p[2] - root[2], p[0] - 1.6); const r = Math.hypot(p[0] - 1.6, p[2] - root[2]);
          return { m: 'memb', s: 0.2 + 0.42 * ss(0.6, 6.5, d) * ss(1, 9, r) + 0.1 * Math.sin(a * 23 + r * 0.5) + 0.05 * ss(10, 20, r) };
        },
      });
      flat('lead', W.lead, (t) => mix(0.62, 0.16, t), (t) => mix(0.6, 0.18, t), 'memb', (t, top) => 0.34 + 0.18 * top, 0, 14, 6);
      flat('lead rim', W.lead.map(([x, z], i) => [x - 0.32 * (1 - i / 8), z + 0.42 * (1 - i / 8)]), (t) => mix(0.26, 0.16, t), 0.32, 'rim', () => 0.7, 0.1, 16);
      W.dips.forEach((m, i) => { const pts = [...edge[i], W.spurs[i + 1]].filter((_, k) => k % 2 === 0); flat(`rim ${i}`, pts, () => 0.17, 0.3, 'rim', () => 0.62, 0.1, 6); });
      holes.forEach(([x, z, r], i) => flat(`hole ${i}`, Array.from({ length: 7 }, (_, k) => [x + r * Math.cos((k / 6) * Math.PI * 2), z + r * Math.sin((k / 6) * Math.PI * 2)]), () => 0.14, 0.28, 'rim', () => 0.6, 0.05, 8));
      W.veins.forEach((v, i) => flat(`vein ${i}`, v, (t) => 0.2 * (1 - 0.7 * t), (t) => 0.36 - 0.08 * t, 'crim', () => 0.6, 0.25, v.length * 3 - 2));
    }
  }
}

function crown(S) {
  const spikes = (a) => { const x = ((a / (Math.PI * 2)) * 10 + 10.25) % 10; const i = Math.floor(x); const h = [4.6, 2.2, 3.4, 2.0, 4.0, 2.3, 3.2, 2.1, 4.2, 2.4][i]; return h * (1 - Math.abs((x - i) * 2 - 1)) ** 1.15; };
  const R = (z) => 5.0 + 0.2 * (z - 29.8);
  const f = field([-7.2, -7.2, 28.8], [7.2, 7.2, 36.2], 0.2);
  f.add({ lo: [-7, -7, 29], hi: [7, 7, 36], d: (x, y, z) => { const a = Math.atan2(y, x); const r = Math.hypot(x, y); return Math.max(Math.abs(r - R(z)) - 0.3, (z - 30.9 - spikes(a)) * 0.62, 29.6 - z); } });
  S.surface('crown', f, { tris: 1500, crease: 0.8, ao: 0.3, whole: true, skin: () => [['crown', 1]], error: 0.04, paint: (p, n, { ridge }) => ({ m: 'crim', s: 0.36 + 0.3 * ss(30.4, 34.5, p[2]) + 0.45 * (ridge - 0.25) - 0.14 * ss(0, 1, dot(n, unit([-p[0], -p[1], 0]))), glow: 0.12 }) });
  for (const [i, z] of [29.75, 30.95].entries()) S.sweep(`crown band ${i}`, { pts: Array.from({ length: 17 }, (_, k) => { const a = (k / 16) * Math.PI * 2.01 + 1.5; return [R(z) * Math.cos(a), R(z) * Math.sin(a), z]; }), seg: 30, sides: 5, caps: false, up: [0, 0, 1], width: () => 0.48, thick: 0.26, paint: ({ top }) => ({ m: 'crim', s: 0.62 + 0.2 * top, glow: 0.1 }), skin: () => [['crown', 1]] });
  // the broken ring: two crescents that no longer meet, chipped at the ends
  for (const [i, [a0, a1]] of [[62, 246], [-86, 44]].entries()) S.sweep(`ring ${i}`, {
    pts: Array.from({ length: 11 }, (_, k) => { const a = mix(a0, a1, k / 10) * DEG; return [1.75 * Math.cos(a), 0, 38.1 + 1.75 * Math.sin(a)]; }), seg: 18, sides: 6, up: [0, -1, 0], width: (t) => 0.1 + 0.34 * Math.sin(Math.PI * clamp(t, 0.06, 0.94)) ** 0.5, thick: 0.34, ao: 0.1, paint: ({ t, top }) => ({ m: 'crim', s: 0.56 + 0.14 * top + 0.08 * Math.sin(t * 30), glow: 0.25 }), skin: () => [['ring', 1]],
  });
}

// Devourest (Ghost, second stage): Malice grown long, horned and winged. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: an indigo ghost with a smaller head on a neck, its lick split into two horns that sweep up and curl out; slanted yellow
// eyes and a sickle of a grin under a heavy brow; long sleeves of arms that hang and end in dripping claws, violet running into pink and
// nearly white; a tall diamond of light in its belly with pink scrollwork curling either side of it, and more of it down the back; two great
// wings, each torn into four points, near black at the root and hot pink at the tips, edged in pale pink, a spiral in each; and a tail that dips,
// humps, doubles back and flicks up at the tip.
// The stance is the game's: facing -Y, afloat on its tail, the wings spread behind the back.
import {
  across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, chainW, decal, pastBend, sideOf, snap } from './lib/kit.mjs';

const RAMPS = {
  skin: [[0, '#120e1e'], [0.2, '#241c3c'], [0.42, '#3e3468'], [0.62, '#5a4488'], [0.82, '#8260a8'], [1, '#b08cd0']],
  // from the root of a wing or a sleeve to its tip
  dusk: [[0, '#1e162e'], [0.2, '#33284f'], [0.4, '#4c3c78'], [0.56, '#74489a'], [0.7, '#b054b0'], [0.83, '#dc68c4'], [0.93, '#f4a4e4'], [1, '#ffe0fa']],
  pink: [[0, '#541c50'], [0.3, '#a03c8c'], [0.55, '#dc64b8'], [0.8, '#f498d8'], [1, '#ffd4f4']],
  white: [[0, '#f49cd8'], [0.5, '#fcd0f0'], [1, '#fff4fc']],
  glow: [[0, '#d07838'], [0.35, '#f0b040'], [0.62, '#ffe068'], [0.85, '#fff4a4'], [1, '#fffbe0']],
  ink: [[0, '#08060e'], [1, '#221a34']],
};

// ---- numbers ----------------------------------------------------------------------------------------------------------

const HC = [0, -0.2, 29.4]; const HR = [5.7, 5.3, 5.2];
export const TAIL = [[0, 0.4, 9.6], [1.4, 0.9, 6.0], [4.6, 1.3, 4.0], [7.8, 1.5, 5.8], [10.2, 1.5, 6.4], [11.2, 1.4, 4.2], [10.8, 1.3, 2.0], [12.4, 1.1, 1.2], [14.4, 0.9, 2.8], [16.2, 0.8, 4.6], [17.4, 0.7, 5.6], [16.4, 0.6, 6.8]];
const TAIL_R = [3.6, 2.8, 2.2, 1.75, 1.6, 1.45, 1.25, 1.0, 0.72, 0.5, 0.34, 0.08];
export const TAIL_JOINTS = 7;
export const J = {
  body: [0, 0, 14.6], head: [0, 0, 23.4], core: [0, -5.0, 17.4],
  shoulder: { L: [4.3, -0.6, 20.8], R: [-4.3, -0.6, 20.8] }, elbow: { L: [8.0, -1.0, 16.8], R: [-8.0, -1.0, 16.8] }, wrist: { L: [10.4, -2.6, 12.4], R: [-10.4, -2.6, 12.4] },
  eye: { L: [2.5, -5.0, 29.6], R: [-2.5, -5.0, 29.6] }, mouth: [0, -5.3, 26.6],
  wing: { L: [2.4, 4.2, 23.4], R: [-2.4, 4.2, 23.4] }, wing2: { L: [11.6, 6.8, 30.6], R: [-11.6, 6.8, 30.6] },
  horn: { L: [3.4, 0, 33.2], R: [-3.4, 0, 33.2] },
};
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, 0.08 + (i / TAIL_JOINTS) * 0.86));

/** The wing on its left, in (x, z) as seen from the front: the leading edge, then the points along the trailing edge with the hollow between them. */
const WING = {
  lead: [[1.8, 23.0], [6.4, 25.2], [9.4, 28.6], [11.0, 32.4], [14.6, 35.4], [18.8, 37.2], [23.4, 40.6]],
  tips: [[23.4, 40.6], [23.2, 33.8], [20.4, 26.0], [13.4, 20.6], [2.4, 19.4]],
  // each feather: how its underside bulges, where the notch is, how the next one leaves it
  dips: [[[20.6, 34.6], [14.6, 31.6], [18.6, 32.0]], [[20.2, 29.6], [14.2, 27.2], [17.0, 26.9]], [[17.4, 24.3], [12.4, 23.7], [12.6, 22.2]], [[10.6, 21.9], [7.6, 22.4], [5.0, 21.4]]],
};
/** Where a wing's (x, z) lies: behind the back, swept back towards the tip, a little ribbed. */
const lay = (x, z) => { const r = Math.hypot(x - 1.8, z - 22); const a = Math.atan2(z - 22, x - 1.8); return 4.0 + 0.2 * r + 0.0045 * r * r + 0.03 * r * Math.sin(a * 9 + 0.6); };

// ---- skin weights -----------------------------------------------------------------------------------------------------

const tailU = (p) => { let b = 0; let m = 1e9; for (let i = 0; i <= 60; i++) { const c = spline(TAIL, i / 60); const d = Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) - 0.6 * spline1(TAIL_R, i / 60); if (d < m) { m = d; b = i / 60; } } return b; };
function bodyW(p) {
  if (p[2] < 11) { const t = ss(10.4, 7.4, p[2]); return [['body', 1 - t], ...chainW('tail', TAIL_JOINTS, 'body', clamp((tailU(p) - 0.08) / 0.86)).map(([j, w]) => [j, w * t])]; }
  const h = ss(21.6, 25.4, p[2]); return [['body', 1 - h], ['head', h]];
}
function armW(s, p) {
  const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 1.4); const b = ss(1.6, -0.8, dot(sub(p, J.shoulder[s]), unit(sub(J.elbow[s], J.shoulder[s])))); const h = ss(-1.0, 1.4, dot(sub(p, J.wrist[s]), unit(sub(J.wrist[s], J.elbow[s]))));
  return [['body', b], [`arm${s}`, (1 - b) * (1 - f)], [`fore${s}`, (1 - b) * f * (1 - h)], [`hand${s}`, (1 - b) * f * h]];
}

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const f = body(S); horns(S); arms(S); light(S, f); face(S, f); wings(S);
  return S.finish({ aoGain: 0.5, lift: 0.16, cull: 0.003 });
}

function body(S) {
  const f = field([-8.4, -7.2, -0.8], [19, 7.2, 36.4], 0.22);
  f.add(ell([6.0, 5.1, 6.2], [0, 0, 16.9])); f.add(cone([0, 0, 21.4], [0, 0, 25.4], 4.0, 3.9), 2.2); f.add(both(cone([0, 0, 21.6], [4.0, -0.2, 20.8], 2.4, 2.0)), 1.4);
  for (let i = 0; i < 48; i++) f.add(cone(spline(TAIL, i / 48), spline(TAIL, (i + 1) / 48), spline1(TAIL_R, i / 48), spline1(TAIL_R, (i + 1) / 48)), i < 12 ? 1.3 : 0.3);
  f.add(ell(HR, HC), 1.4); f.add(ell([5.0, 4.8, 3.6], [0, -0.3, 27.6]), 1.2);                                      // jowls
  f.add(both(cone([0.7, -5.2, 29.9], [4.3, -3.6, 32.0], 0.55, 0.7)), 0.7);                                       // the brow, slanting: no more mister nice ghost
  f.add(both(ell([1.3, 0.9, 0.9], [3.6, -3.9, 27.7])), 0.8);
  S.surface('ghost', f, {
    tris: 5600, crease: 1.3, ao: 0.34, whole: true, error: 0.02, skin: bodyW,
    paint: (p, n, { cav, ridge }) => {
      const spot = ss(1.15, 0.75, Math.hypot((p[0] + 1.6) / 2.6, (p[2] - 33.4) / 1.5)) * ss(0.5, -0.1, n[1]);
      const c = Math.hypot(p[0] / 1.1, (p[2] - J.core[2]) / 1.7); if (p[1] < -2 && c < 3.6 && p[2] > 9) return { m: 'skin', s: 0.42 - 0.24 * ss(3.6, 2.2, c) };
      return { m: 'skin', s: 0.4 - 0.75 * cav + 0.15 * (ridge - 0.2) + 0.14 * n[2] + 0.24 * spot + 0.16 * ss(0.6, 0.9, Math.abs(n[0])) - 0.12 * ss(12, 7, p[2]) + 0.16 * ss(6, 2.5, p[2]) };
    },
  });
  return f;
}

function horns(S) {
  for (const s of SIDES) { const o = sideOf(s); S.sweep(`horn ${s}`, {
    pts: [[2.6, 0.4, 31.6], [4.4, 0.5, 33.6], [5.0, 0.6, 36.0], [4.6, 0.4, 38.0], [5.6, 0.2, 39.8], [7.8, 0.0, 40.6]].map(([x, y, z]) => [o * x, y, z]), seg: 20, sides: 11, up: [0, -1, 0.2], width: (t) => spline1([2.6, 2.35, 1.6, 1.05, 0.62, 0.04], t), ao: 0.4,
    paint: ({ t, n }) => ({ m: 'skin', s: 0.36 + 0.24 * ss(0.3, 0.9, t) + 0.16 * n[2] }), skin: (p, { t }) => { const k = ss(0.1, 0.45, t); return [['head', 1 - k], [`horn${s}`, k]]; },
  }); }
}

/** Sleeves of arms, all one skin down to the claws: shoulder, elbow, a wide cuff of a wrist, then three long fingers and a thumb of light. */
function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const y = unit(sub(w, e)); const z = across([o, -0.5, 0.2], y); const x = mul(cross(y, z), o); const at = (u, v, q) => add(w, add(add(mul(x, u), mul(y, v)), mul(z, q)));
    const pts = [a, e, w]; for (let i = 0; i < 4; i++) { const u = [-1.3, -0.1, 1.15, 1.7][i]; const L = [6.0, 7.0, 5.8, 3.4][i]; pts.push(at(u * 1.6, L, -0.8)); }
    const lo = [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k])) - 3); const hi = [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])) + 3); const f = field(lo, hi, 0.2);
    f.add(cone(add(a, [-o * 0.6, 0, 0.2]), e, 2.0, 1.95)); f.add(cone(e, w, 1.95, 2.15), 0.8); f.add(ell([2.35, 2.2, 1.5], at(0, 0.9, 0), [x, y, z]), 0.7);
    for (let i = 0; i < 4; i++) { const u = [-1.3, -0.1, 1.15, 1.7][i]; const L = [6.0, 7.0, 5.8, 3.4][i]; const p1 = at(u, 1.6 - (i === 3 ? 1.6 : 0), 0); const p2 = at(u * 1.45, 1.6 + L * 0.42 - (i === 3 ? 1.4 : 0), 0.35); f.add(cone(p1, p2, i === 3 ? 0.85 : 1.0, 0.72), 0.35); f.add(cone(p2, at(u * 1.5, L, -0.8), 0.72, 0.08), 0.2); }
    const v = (p) => dot(sub(p, w), y);
    S.surface(`arm ${s}`, f, { tris: 1300, crease: 0.7, ao: 0.35, whole: true, error: 0.02, colour: 1.3, skin: (p) => armW(s, p), paint: (p, n, { cav }) => ({ m: 'dusk', s: clamp(mix(0.36, 0.52, ss(-7, -1, v(p))) + 0.42 * ss(-1.5, 4.6, v(p)) + 0.05 * Math.sin(dot(sub(p, w), x) * 4) * ss(0, 2, v(p)), 0, 0.97) - 0.55 * cav * ss(3, 0, v(p)) - 0.12 * cav + 0.08 * n[2], glow: 0.14 * ss(2, 5, v(p)) }) });
  }
}

const onFront = (f, x, z, side = -1) => { let y = side * 8; const d = -side * 0.04; for (let i = 0; i < 200 && f.at(x, y, z) > 0; i++) y += d; return snap(f, [x, y, z]); };

/** The diamond in its belly and the scrollwork. */
function light(S, f) {
  const c = J.core[2]; const pts = Array.from({ length: 11 }, (_, i) => onFront(f, 0, mix(c - 5.9, c + 4.7, i / 10)));
  // drawn like a drop of light: a round heart, needles above and below
  const w = (t) => { const z = mix(-5.9, 4.7, t); const r = Math.max(0, 1 - (z / 2.7) ** 2) ** 0.5 * 2.15; return Math.max(r, 0.75 * Math.max(0, 1 - Math.abs(z) / (z < 0 ? 5.9 : 4.7)) ** 0.8) + 0.02; };
  const layer = (name, k, m, s, glow, lift, shade) => decal(S, name, f, { pts, w: (t) => w(clamp(0.5 + (t - 0.5) * 1)) * k[0] + k[1] * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) ** 0.6, seg: 26, across: 6, m, s, glow, lift, ao: 0, shade, skin: () => [['core', 1]] });
  layer('core halo', [1, 0.95], 'pink', 0.2, 0.08, 0.06, (t, x) => 0.32 - 0.26 * Math.abs(x) ** 2); layer('core rim', [1, 0.42], 'pink', 0.62, 0.2, 0.12); layer('core light', [0.98, 0.02], 'white', 0.4, 0.28, 0.2, (t, x) => 0.84 - 0.45 * Math.abs(x) ** 2.2 - 0.5 * ss(0.3, 0.5, Math.abs(t - 0.55)));
  const curl = (name, l, W, side) => { for (const o of [1, -1]) decal(S, `${name} ${o}`, f, { pts: l.map(([x, z]) => onFront(f, o * x, z, side)), w: (t) => W * (0.35 + 0.65 * Math.sin(Math.PI * mix(0.12, 0.92, t)) ** 0.7), seg: Math.round(l.length * 2.4), across: 2, m: 'pink', glow: 0.16, lift: 0.08, ao: 0, shade: (t, x) => 0.66 - 0.14 * Math.abs(x), skin: bodyW }); };
  curl('scroll', [[3.0, 20.9], [2.5, 21.6], [3.0, 22.3], [3.8, 21.8], [3.9, 20.6], [3.5, 19.2], [3.9, 17.6], [3.9, 16.0], [3.0, 14.8], [2.5, 13.6], [3.0, 12.6], [4.0, 12.6], [4.3, 13.5], [3.6, 14.0]], 0.32, -1); curl('scroll leaf', [[3.6, 15.4], [4.6, 15.4], [5.3, 16.4], [5.5, 17.6]], 0.28, -1);
  curl('spine', [[0.7, 24.4], [1.0, 23.0], [0.7, 21.6], [1.3, 20.2], [2.4, 19.0], [2.4, 17.4], [1.4, 16.4], [1.0, 15.0], [1.3, 13.4], [0.9, 12.2]], 0.26, 1); curl('spine scroll', [[1.5, 21.2], [2.6, 21.8], [3.7, 21.0], [4.1, 19.2], [4.4, 17.2], [3.8, 15.4], [2.9, 14.2], [3.0, 12.8], [4.0, 12.6], [4.3, 13.6], [3.6, 14.2]], 0.24, 1);
}

function face(S, f) {
  const look = !!process.env.LOOK;
  /** A shape of light on the face, inked round: `pts` [x, z] its middle line, `up(t)` / `down(t)` how far it reaches either side of it. */
  const shape = (name, joint, pts, up, down, { seg = 16, rim = 0.26, m = 'glow', heart = 0.74, glow = 0.2, lift = 0.16, ink = true } = {}) => {
    const L = (t) => { const [x, z] = spline(pts, t); return [x, z + (up(t) - down(t)) / 2]; }; const P = Array.from({ length: 13 }, (_, i) => onFront(f, ...L(i / 12))); const h = (t) => (up(t) + down(t)) / 2 + 0.012; const skin = () => [[joint, 1]];
    if (ink) decal(S, `${name} rim`, f, { pts: P, w: (t) => h(t) + rim * (0.4 + 0.6 * Math.min(1, h(t) * 2)), seg, across: 4, m: 'ink', s: 0.25, lift: lift - 0.09, ao: 0, skin });
    decal(S, `${name} light`, f, { pts: P, w: h, seg, across: 4, m, glow, lift, ao: 0, skin, shade: (t, x) => heart - 0.2 * Math.abs(x) ** 3 - 0.1 * Math.abs(t * 2 - 1) ** 3 });
  };
  const hump = (t, a, b) => (t < a ? ss(0, a, t) : ss(1, b, t));
  for (const s of SIDES) { const o = sideOf(s); shape(`eye ${s}`, `eye${s}`, [[0.85, 28.5], [2.4, 29.35], [4.15, 30.7]].map(([x, z]) => [o * x, z]), (t) => 0.2 * hump(t, 0.4, 0.6), (t) => 1.5 * hump(t, 0.42, 0.5) ** 0.8); }
  shape('grin', 'grin', [[-3.7, 27.7], [-2.6, 26.9], [0, 26.35], [2.6, 26.9], [3.7, 27.7]], () => 0.02, (t) => 1.75 * Math.sin(Math.PI * clamp(t, 0.01, 0.99)) ** 0.75, { seg: 22 });
  if (look) return;
  // the maw it opens to laugh or to bite: a bigger sickle, black inside, points of light along both lips
  const top = [[-3.9, 27.6], [-2.6, 27.0], [0, 26.7], [2.6, 27.0], [3.9, 27.6]]; const deep = (t) => 3.3 * Math.sin(Math.PI * clamp(t, 0.01, 0.99)) ** 0.7;
  shape('maw', 'mouth', top, () => 0.02, deep, { seg: 20, heart: 0.7 }); shape('maw dark', 'mouth', top.map(([x, z]) => [x * 0.84, z - 0.45]), () => 0.02, (t) => Math.max(0.02, deep(t) * 0.8 - 0.4), { seg: 16, m: 'ink', heart: 0.5, glow: 0, lift: 0.25, ink: false });
  for (const [i, [x, z, h, d]] of [[-1.7, 26.5, 1.0, -1], [0, 26.3, 0.8, -1], [1.7, 26.5, 1.0, -1], [-0.9, 23.95, 0.8, 1], [0.9, 23.95, 0.8, 1]].entries()) decal(S, `fang ${i}`, f, { pts: [0, 0.5, 1].map((t) => onFront(f, x, z + d * h * t)), w: (t) => 0.42 * (1 - t) + 0.02, seg: 4, across: 2, m: 'glow', s: 0.72, glow: 0.18, lift: 0.34, ao: 0, skin: () => [['mouth', 1]] });
}

// ---- the wings --------------------------------------------------------------------------------------------------------

const arc = (a, m, b, n) => Array.from({ length: n }, (_, i) => { const t = i / n; return [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * (2 * m[k] - (a[k] + b[k]) / 2) + t * t * b[k]); });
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
  const lead = Array.from({ length: 18 }, (_, i) => spline(WING.lead, i / 17)); const edge = WING.dips.map(([m, q, k], i) => [...arc(WING.tips[i], m, q, 5), ...arc(q, k, WING.tips[i + 1], 4)]); const poly = [...lead, ...edge.flat().slice(1), WING.tips.at(-1)];
  const lo = [0.8, 2.6, 18.4]; const hi = [24.4, 14.6, 41.8]; const f = field(lo, hi, 0.25);
  f.add({ lo, hi, d: (x, y, z) => { const q = Math.abs(y - lay(x, z)) * 0.93 - 0.22; return q > 1.4 ? q : Math.max(polyD(poly, x, z), q); } });
  // how far out along the wing a point is: the dusk runs from the root to every tip
  const out = (x, z) => { const d = Math.hypot(x - 5, (z - 25) * 0.9); let e = 0; for (const [tx, tz] of WING.tips.slice(0, 3)) e = Math.max(e, ss(10, 1.5, Math.hypot(x - tx, z - tz))); return clamp(0.14 + 0.2 * ss(3, 9, d) + 0.16 * ss(8, 14, d) + 0.42 * e * ss(6, 12, d)); };
  for (const s of SIDES) {
    const o = sideOf(s); const r0 = J.wing[s]; const at = (off) => ([x, z]) => [o * x, lay(x, z) + off, z];
    const skin = (p) => { const r = Math.hypot(Math.abs(p[0]) - 2.4, p[2] - r0[2]); const b = 0.7 * ss(1.8, 0, r); const t = ss(8, 14.5, r); return [['body', b], [`wing${s}`, (1 - b) * (1 - t)], [`wing${s}2`, (1 - b) * t]]; };
    S.surface(`wing ${s}`, f, { tris: 1700, place: placeAt([0, 0, 0], [[o, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0.3, colour: 1.2, error: 0.06, crease: 0.5, skin, paint: (p) => { const a = Math.atan2(p[2] - 22, p[0] - 1.8); const k = out(p[0], p[2]); return { m: 'dusk', s: k + 0.035 * Math.sin(a * 26 + p[0] * 0.3) * ss(5, 12, p[0]), glow: 0.1 * ss(0.6, 0.85, k) }; } });
    const strip = (nm, pts, w, seg, th = 0.34, m = 'pink', sh = 0.92, glow = 0.12) => S.sweep(`wing ${nm} ${s}`, { pts: pts.map(at(0)), seg, sides: 4, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: w, thick: th, paint: () => ({ m, s: sh, glow }), skin });
    strip('lead rim', lead.filter((_, i) => i % 2 === 0 || i === 17), (t) => mix(0.42, 0.24, t), 24, 0.42); WING.dips.forEach((_, i) => strip(`rim ${i}`, [...edge[i], WING.tips[i + 1]].filter((__, k) => k !== 3), () => 0.24, 14, 0.36));
    // the spiral near the root, and its stalk
    const c = [9.6, 25.6]; const sp = Array.from({ length: 13 }, (_, i) => { const t = i / 12; const a = 2.6 - t * 7.4; const r = mix(2.1, 0.35, t ** 0.8); return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; });
    strip('spiral', [[4.6, 20.8], [5.8, 22.4], [6.8, 24.4], ...sp], (t) => 0.27 * (0.4 + 0.6 * Math.sin(Math.PI * mix(0.1, 0.9, t))), 34, 0.36, 'pink', 0.6, 0.12);
  }
}

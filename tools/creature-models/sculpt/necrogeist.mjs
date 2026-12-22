// Necrogeist (Ghost, final stage): the wraith that Malice grows into, broken open by its own light. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a violet demon of a ghost, all points: two horns sweeping up either side of a crest, a paler plate on the brow, barbs off the
// cheeks and shoulders; slanted yellow eyes and a jack-o'-lantern grin; a star of white and hot pink light burning through its chest, and out of its
// back; long arms, spiked along the forearm, with great hooked claws; near-black wings torn into three points with a claw at the wrist, pink
// veins running out into ice-blue arrowheads, edged in lilac; two smaller flaps at the hips with the same marks; a halo of pale gold rimmed in pink
// tipped over its horns; a waist that swells into a tail, curling off to its left. The burst of light behind it in the art is not modelled.
// The stance is the game's: facing -Y, afloat on its tail. Its Majin (sculpt/necrogeist_majin.mjs) keeps the horns, the four torn wings and the orb.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, chainW, decal, pastBend, sideOf, snap } from './lib/kit.mjs';

const RAMPS = {
  skin: [[0, '#12061e'], [0.2, '#241040'], [0.42, '#3e2066'], [0.62, '#5a3088'], [0.82, '#7e50ac'], [1, '#ac84d4']],
  memb: [[0, '#0e0618'], [0.3, '#1e0e34'], [0.6, '#351c56'], [1, '#5a3480']],
  pink: [[0, '#4c0c48'], [0.3, '#96287c'], [0.55, '#dc4cb0'], [0.8, '#f88cd4'], [1, '#ffd0f4']],
  white: [[0, '#f078c8'], [0.45, '#fcbce8'], [1, '#fff2fc']],
  // along a mark on the wing: pink, lilac, ice, white
  mark: [[0, '#c82c98'], [0.35, '#e45ccc'], [0.58, '#8c8cf0'], [0.78, '#5cc8f8'], [1, '#a4f0ff']],
  lilac: [[0, '#7c4c9c'], [0.5, '#bc84cc'], [1, '#ecc4f0']],
  halo: [[0, '#f070b8'], [0.4, '#f8a870'], [0.7, '#ffdc78'], [1, '#fff4b0']],
  glow: [[0, '#d07838'], [0.35, '#f0b040'], [0.62, '#ffe068'], [0.85, '#fff4a4'], [1, '#fffbe0']],
  claw: [[0, '#1c0c30'], [0.5, '#4c2c74'], [1, '#a488cc']],
  ink: [[0, '#08040e'], [1, '#24143a']],
};

// ---- numbers ----------------------------------------------------------------------------------------------------------

const HC = [0, -1.8, 26.0]; const HR = [4.9, 4.4, 4.7];
export const TAIL = [[0, 0.3, 13.4], [0.5, 0.7, 10.0], [3.2, 1.2, 7.6], [6.8, 1.6, 8.2], [9.4, 1.7, 7.6], [10.2, 1.6, 5.2], [11.0, 1.5, 3.4], [13.0, 1.3, 3.8], [15.0, 1.1, 6.0], [16.8, 1.0, 7.2]];
const TAIL_R = [3.3, 3.9, 3.1, 2.1, 1.75, 1.55, 1.35, 1.0, 0.6, 0.06];
export const TAIL_JOINTS = 6;
export const J = {
  body: [0, 0, 13.6], chest: [0, 0, 17.0], head: [0, -0.6, 22.6], core: [0, -4.2, 18.2], halo: [0, -0.4, 37.4],
  shoulder: { L: [5.0, -0.4, 21.0], R: [-5.0, -0.4, 21.0] }, elbow: { L: [9.2, 0.2, 17.6], R: [-9.2, 0.2, 17.6] }, wrist: { L: [11.8, -3.2, 14.6], R: [-11.8, -3.2, 14.6] },
  eye: { L: [2.2, -5.8, 26.0], R: [-2.2, -5.8, 26.0] }, mouth: [0, -6.1, 23.4],
  wing: { L: [2.6, 3.6, 21.6], R: [-2.6, 3.6, 21.6] }, wing2: { L: [10.8, 6.4, 30.4], R: [-10.8, 6.4, 30.4] }, hind: { L: [2.8, 1.8, 13.0], R: [-2.8, 1.8, 13.0] },
  horn: { L: [3.6, -1.0, 29.6], R: [-3.6, -1.0, 29.6] },
};
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, 0.08 + (i / TAIL_JOINTS) * 0.86));

/** The wings on its left, in (x, z) as seen from the front: leading edge, points, and between two points [bulge, notch, bulge]; `marks` [from, tip, back]. */
const WINGS = {
  wing: {
    lead: [[1.6, 21.2], [6.6, 24.8], [9.0, 28.6], [10.6, 32.4], [14.6, 36.2], [22.6, 40.6]],
    tips: [[22.6, 40.6], [22.2, 31.6], [15.2, 20.4], [1.8, 19.0]],
    dips: [[[19.4, 35.4], [16.4, 31.8], [19.2, 31.9]], [[19.2, 28.6], [15.0, 25.4], [15.6, 23.0]], [[12.0, 21.8], [8.6, 21.4], [5.0, 20.4]]],
    marks: [[[11.0, 29.2], [12.6, 33.0], [18.2, 37.0], [16.0, 33.2], [12.8, 30.4]], [[10.6, 28.2], [13.6, 29.6], [18.4, 30.0], [15.4, 27.8], [11.6, 26.6]], [[8.6, 24.6], [11.6, 24.8], [13.6, 22.6], [11.0, 22.9], [7.6, 22.9]]],
    veins: [[[3.4, 21.2], [7.2, 23.6], [10.0, 26.8], [11.2, 29.6]], [[7.2, 23.6], [9.0, 24.4]]],
    origin: [1.8, 21], y: 3.4,
  },
  hind: {
    lead: [[1.8, 14.4], [5.2, 14.6], [8.0, 12.2], [9.4, 8.8], [9.6, 4.6]],
    tips: [[9.6, 4.6], [5.8, 8.2], [1.8, 11.2]],
    dips: [[[8.6, 7.0], [7.2, 8.8], [6.6, 8.3]], [[4.8, 9.6], [4.0, 10.6], [2.9, 10.8]]],
    marks: [[[5.4, 12.6], [7.4, 10.8], [8.6, 7.4], [7.0, 9.6], [5.0, 11.4]]],
    veins: [[[2.6, 13.2], [4.4, 12.8], [5.6, 12.2]]],
    origin: [1.8, 13.4], y: 1.6,
  },
};
/** Where a wing's (x, z) lies: behind the back, swept back towards the tips, a little ribbed. */
const lay = (W, x, z) => { const r = Math.hypot(x - W.origin[0], z - W.origin[1]); const a = Math.atan2(z - W.origin[1], x - W.origin[0]); return W.y + 0.2 * r + 0.0045 * r * r + 0.03 * r * Math.sin(a * 9 + 0.6); };

// ---- skin weights -----------------------------------------------------------------------------------------------------

const tailU = (p) => { let b = 0; let m = 1e9; for (let i = 0; i <= 60; i++) { const c = spline(TAIL, i / 60); const d = Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) - 0.6 * spline1(TAIL_R, i / 60); if (d < m) { m = d; b = i / 60; } } return b; };
function bodyW(p) {
  if (p[2] < 13.2) { const t = ss(12.8, 9.6, p[2]); return [['body', 1 - t], ...chainW('tail', TAIL_JOINTS, 'body', clamp((tailU(p) - 0.08) / 0.86)).map(([j, w]) => [j, w * t])]; }
  const c = ss(13.4, 17.4, p[2]); return [['body', 1 - c], ['chest', c]];
}
const headW = (p) => { const h = ss(21.2, 23.4, p[2] - 0.25 * (p[1] + 2)); return [['chest', 1 - h], ['head', h]]; };
function armW(s, p) {
  const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 1.1); const b = ss(1.6, -0.8, dot(sub(p, J.shoulder[s]), unit(sub(J.elbow[s], J.shoulder[s])))); const h = ss(-0.8, 0.8, dot(sub(p, J.wrist[s]), unit(sub(J.wrist[s], J.elbow[s]))));
  return [['chest', b], [`arm${s}`, (1 - b) * (1 - f)], [`fore${s}`, (1 - b) * f * (1 - h)], [`hand${s}`, (1 - b) * f * h]];
}

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const f = body(S); const h = head(S); arms(S); star(S, f); face(S, h); wings(S); halo(S);
  return S.finish({ aoGain: 0.5, lift: 0.16, cull: 0.003 });
}
const spike = (f, a, m, b, r, k = 0.5) => { f.add(cone(a, m, r, r * 0.62), k); f.add(cone(m, b, r * 0.62, 0.05), 0.15); };

function body(S) {
  const f = field([-10.4, -6.4, 0.6], [18.4, 7.2, 28.4], 0.22);
  f.add(ell([5.0, 3.9, 4.2], [0, -0.1, 19.4])); f.add(cone([0, 0, 17], [0, 0.1, 13.4], 3.9, 3.2), 1.6); f.add(cone([0, -0.2, 21], [0, -0.9, 24], 3.4, 3.2), 1.4); f.add(both(cone([1.5, 0.2, 21.4], [5.4, -0.2, 21.2], 2.3, 2.1)), 1.1);
  for (let i = 0; i < 44; i++) f.add(cone(spline(TAIL, i / 44), spline(TAIL, (i + 1) / 44), spline1(TAIL_R, i / 44), spline1(TAIL_R, (i + 1) / 44)), i < 12 ? 1.4 : 0.3);
  // barbs off the shoulders: a tall one, two lower down behind it
  for (const o of [1, -1]) { spike(f, [o * 5.0, 0.4, 21.6], [o * 6.4, 0.7, 24.4], [o * 6.8, 0.6, 28.0], 1.55); spike(f, [o * 5.8, 0.6, 21.4], [o * 7.8, 1.0, 22.9], [o * 9.6, 1.2, 24.6], 1.15); spike(f, [o * 3.6, 1.8, 21.8], [o * 4.6, 3.4, 23.6], [o * 5.0, 4.0, 26.0], 1.15); }
  S.surface('ghost', f, {
    tris: 5200, crease: 1.1, ao: 0.36, whole: true, error: 0.02, skin: bodyW,
    paint: (p, n, { cav, ridge }) => {
      const c = Math.hypot(p[0], p[2] - J.core[2]); const lit = ss(6.4, 2.4, c) * ss(-0.6, 0.6, Math.abs(p[1]) - 1);
      if (c < 3.4 && Math.abs(p[1]) > 1.4) return { m: 'pink', s: mix(0.42, 0.06, ss(1.8, 3.4, c)), glow: 0.1 * ss(3.4, 2, c) };
      return { m: 'skin', s: 0.42 - 0.75 * cav + 0.3 * (ridge - 0.2) + 0.14 * n[2] + 0.14 * lit + 0.12 * ss(0.6, 0.9, Math.abs(n[0])) };
    },
  });
  return f;
}

function head(S) {
  const f = field([-9, -8.4, 19.6], [9, 5.4, 37.6], 0.2);
  f.add(ell(HR, HC)); f.add(ell([4.2, 3.8, 3.0], [0, -2.0, 23.8]), 1.0); f.add(cone([0, -1.4, 23.4], [0, -0.6, 21.4], 3.3, 3.0), 1.0);
  for (const o of [1, -1]) {
    // horns, in a lazy S; barbs off the cheeks
    const H = [[2.6, -1.0, 28.6], [4.6, -0.8, 30.4], [4.9, -0.5, 32.4], [4.4, -0.3, 34.0], [5.4, -0.3, 36.4]].map(([x, y, z]) => [o * x, y, z]); const R = [2.3, 1.9, 1.35, 0.95, 0.05]; for (let i = 0; i < 16; i++) f.add(cone(spline(H, i / 16), spline(H, (i + 1) / 16), Math.max(0.04, spline1(R, i / 16)), Math.max(0.04, spline1(R, (i + 1) / 16))), i < 4 ? 0.9 : 0.2);
    spike(f, [o * 4.0, -0.8, 26.4], [o * 5.8, -0.2, 27.2], [o * 7.8, 0.4, 28.6], 1.15); spike(f, [o * 3.9, -0.6, 24.8], [o * 5.4, 0.1, 25.0], [o * 6.8, 0.8, 25.8], 0.95);
    f.add(cone([o * 0.6, -6.0, 26.3], [o * 4.0, -4.7, 28.3], 0.55, 0.75), 0.6);                                     // the scowl
    f.add(ell([1.2, 0.8, 0.8], [o * 3.3, -4.6, 24.3]), 0.7);
  }
  spike(f, [0, -1.9, 29.4], [0, -1.6, 31.4], [0, -1.0, 34.2], 1.9, 0.8); spike(f, [0, 1.2, 28.4], [0, 2.4, 30.0], [0, 3.2, 32.4], 1.5, 0.8);     // the crest, and one behind it
  S.surface('head', f, {
    tris: 4200, crease: 0.9, ao: 0.36, whole: true, error: 0.02, colour: 1.1, skin: (p) => { if (p[2] > 30 && Math.abs(p[0]) > 2.6) { const k = ss(30, 32.4, p[2]); return [['head', 1 - k], [p[0] > 0 ? 'hornL' : 'hornR', k]]; } return headW(p); },
    paint: (p, n, { cav, ridge }) => {
      // the paler plate on the brow: a long hexagon from the crest down to between the eyes
      const hex = Math.max(Math.abs(p[0]) / 1.75, Math.abs(p[2] - 29.4) / 2.7 + Math.abs(p[0]) / 5.0); const plate = p[1] < -2.4 ? ss(1.05, 0.92, hex) : 0;
      return { m: 'skin', s: 0.4 - 0.75 * cav + 0.32 * (ridge - 0.2) + 0.12 * n[2] + 0.2 * plate + 0.14 * ss(30, 35, p[2]) + 0.08 * ss(0.6, 0.9, Math.abs(n[0])) };
    },
  });
  return f;
}

/** Long arms, spiked down the back of the forearm, and a hand that is mostly claws: one skin, a field for each. */
function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const y = unit(add(unit(sub(w, e)), [0, -0.1, 0])); const z = across([o * 0.5, -0.2, 1], y); const x = mul(cross(y, z), o); const at = (u, v, q) => add(w, add(add(mul(x, u), mul(y, v)), mul(z, q)));
    const claws = [[-1.5, 1.7, 5.0, 0.72], [-0.5, 2.1, 5.8, 0.76], [0.55, 2.1, 5.6, 0.76], [1.5, 1.7, 4.8, 0.7]]; const pts = [a, e, w, at(-3, 6, -4), at(3, 6, -4), at(0, 0, 3)];
    const lo = [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k])) - 2.8); const hi = [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])) + 2.8); const f = field(lo, hi, 0.18); const c = field(lo, hi, 0.16);
    f.add(cone(a, e, 1.9, 1.35)); f.add(cone(e, w, 1.4, 1.5), 0.5); f.add(ell([2.1, 1.9, 1.15], at(0, 0.9, 0), [x, y, z]), 0.6);
    for (const [i, [u, v, L, r]] of claws.entries()) { const p1 = at(u * 1.25, v + 1.3, 0.35); const p2 = at(u * 1.4, v + 2.4, -0.7); f.add(cone(at(u, v - 0.6, 0.1), p1, r, r * 0.9), 0.25); f.add(cone(p1, p2, r * 0.88, r * 0.66), 0.1); c.add(cone(at(u * 1.38, v + 2.1, -0.4), at(u * 1.42, v + 2.7, -1.9), r * 0.64, r * 0.46), 0.05); c.add(cone(at(u * 1.42, v + 2.7, -1.9), at(u * 1.3, v + 2.0 + 0.1 * i, -L * 0.82), r * 0.46, 0.04), 0.1); }
    f.add(cone(at(1.4, 0.2, -0.2), at(2.7, 1.2, -0.7), 0.75, 0.6), 0.3); c.add(cone(at(2.65, 1.15, -0.6), at(2.7, 1.8, -2.8), 0.5, 0.04));
    const B = unit(add(mul(z, 0.8), mul(x, -0.35))); for (const [t, L, r] of [[-0.05, 2.7, 0.95], [0.32, 2.4, 0.85], [0.66, 2.0, 0.72]]) { const q = add(lerp3(e, w, t), mul(B, 0.7)); spike(f, q, add(q, add(mul(B, L * 0.55), mul(y, -L * 0.25))), add(q, add(mul(B, L), mul(y, -L * 0.75))), r, 0.35); }
    const skin = (p) => armW(s, p); S.surface(`arm ${s}`, f, { tris: 1500, crease: 0.6, ao: 0.4, whole: true, error: 0.02, skin, paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.42 - 0.75 * cav + 0.3 * (ridge - 0.2) + 0.16 * n[2] + 0.12 * ss(-3, 1, dot(sub(p, w), y)) }) });
    S.surface(`claws ${s}`, c, { tris: 420, crease: 0.5, ao: 0.3, whole: true, skin: () => [[`hand${s}`, 1]], paint: (p, n, { ridge }) => ({ m: 'claw', s: 0.4 + 0.3 * n[2] + 0.4 * (ridge - 0.2) }) });
  }
}

const onFront = (f, x, z, side = -1) => { let y = side * 9; const d = -side * 0.04; for (let i = 0; i < 200 && f.at(x, y, z) > 0; i++) y += d; return snap(f, [x, y, z]); };

/** The star in its chest, seen front and back: a white disc, a hot ring, and rays burning along the skin, the longest one down. */
function star(S, f) {
  const c = J.core[2]; const skin = () => [['core', 1]];
  for (const side of [-1, 1]) {
    const k = side < 0 ? 1 : 0.82; const z0 = side < 0 ? c : c + 0.6; const name = side < 0 ? 'star' : 'back star'; const at = (a, r) => onFront(f, Math.cos(a) * r, z0 + Math.sin(a) * r, side);
    const line = Array.from({ length: 11 }, (_, i) => onFront(f, 0, z0 + mix(-1, 1, i / 10) * 2.35 * k, side)); const disc = (R, n, m, s, glow, lift, shade) => { const g = R / 2.35; decal(S, `${name} ${n}`, f, { pts: line.map((_, i) => onFront(f, 0, z0 + mix(-1, 1, i / 10) * 2.35 * k * g, side)), w: (t) => R * k * Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2)) + 0.01, seg: 16, across: 6, m, s, glow, lift, ao: 0, shade, skin }); };
    disc(2.6, 'ring', 'pink', 0.62, 0.2, 0.12, (t, x) => 0.4 + 0.3 * (1 - Math.abs(x) ** 3)); disc(2.0, 'heart', 'white', 0.8, 0.26, 0.2, (t, x) => 0.84 - 0.4 * Math.max(Math.abs(x), Math.abs(t * 2 - 1)) ** 4);
    for (const [i, [deg, L]] of [[-90, 6.0], [90, side < 0 ? 2.4 : 5.4], [0, 3.6], [180, 3.6], [45, 3.0], [135, 3.0], [-45, 2.6], [-135, 2.6]].entries()) { const a = deg * DEG; const R = i === 0 ? 0.6 : 0.38; decal(S, `${name} ray ${i}`, f, { pts: [1.7, 1.7 + L * 0.35, 1.7 + L * 0.7, 1.9 + L].map((r) => at(a, r * k)), w: (t) => R * (1 - t) ** 0.9 + 0.02, seg: 7, across: 2, m: 'white', glow: 0.24, lift: 0.16, ao: 0, shade: (t, x) => 0.7 - 0.45 * t - 0.25 * Math.abs(x), skin }); }
  }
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
  for (const s of SIDES) { const o = sideOf(s); shape(`eye ${s}`, `eye${s}`, [[0.75, 25.35], [2.1, 25.9], [3.7, 27.3]].map(([x, z]) => [o * x, z]), () => 0.05, (t) => 1.35 * (t < 0.55 ? ss(0, 0.55, t) : ss(1, 0.6, t)) ** 0.7, { heart: 0.72 }); }
  // the lantern grin: a sickle of light, black teeth biting into it from above and below in turn
  const lip = [[-3.5, 24.9], [-2.4, 23.9], [0, 23.2], [2.4, 23.9], [3.5, 24.9]]; const Z = (x) => spline(lip, (x + 3.5) / 7)[1]; const bite = (name, joint, xs, H, D) => xs.forEach(([x, d, h, w], i) => { const z = d < 0 ? Z(x) + 0.12 : Z(x) - D(x) - 0.12 - 0.3 * (x / 2.2) ** 2; decal(S, `${name} ${i}`, f, { pts: [0, 0.5, 1].map((t) => onFront(f, x, z + d * h * H * t)), w: (t) => w * (1 - t) + 0.02, seg: 3, across: 2, m: 'ink', s: 0.3, lift: 0.24, ao: 0, skin: () => [[joint, 1]] }); });
  const sickle = (d) => (t) => d * Math.sin(Math.PI * clamp(t, 0.01, 0.99)) ** 0.7; const depth = (d) => (x) => sickle(d)(clamp((x + 3.5) / 7));
  shape('grin', 'grin', lip, () => 0.02, sickle(1.75), { seg: 22, heart: 0.72 }); bite('tooth', 'grin', [[-2.3, -1, 0.75, 0.34], [-1.2, -1, 0.95, 0.42], [0, -1, 0.8, 0.4], [1.2, -1, 0.95, 0.42], [2.3, -1, 0.75, 0.34], [-1.75, 1, 0.65, 0.3], [-0.6, 1, 0.75, 0.34], [0.6, 1, 0.75, 0.34], [1.75, 1, 0.65, 0.3]], 1, depth(1.75));
  if (look) return;
  shape('maw', 'mouth', lip, () => 0.02, sickle(3.0), { seg: 22, heart: 0.72 }); bite('maw tooth', 'mouth', [[-2.4, -1, 1.0, 0.38], [-1.25, -1, 1.5, 0.5], [0, -1, 1.1, 0.46], [1.25, -1, 1.5, 0.5], [2.4, -1, 1.0, 0.38], [-1.85, 1, 0.9, 0.34], [-0.62, 1, 1.2, 0.42], [0.62, 1, 1.2, 0.42], [1.85, 1, 0.9, 0.34]], 1, depth(3.0));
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
  for (const [name, W] of Object.entries(WINGS)) {
    const big = name === 'wing'; const lead = Array.from({ length: 18 }, (_, i) => spline(W.lead, i / 17)); const edge = W.dips.map(([m, q, k], i) => [...arc(W.tips[i], m, q, 5), ...arc(q, k, W.tips[i + 1], 4)]); const poly = [...lead, ...edge.flat().slice(1), W.tips.at(-1)];
    const xs = poly.map((p) => p[0]); const zs = poly.map((p) => p[1]); const lo = [Math.min(...xs) - 0.7, W.y - 1.2, Math.min(...zs) - 0.7]; const hi = [Math.max(...xs) + 0.7, big ? 14.6 : 6.4, Math.max(...zs) + 0.7]; const f = field(lo, hi, big ? 0.25 : 0.2);
    f.add({ lo, hi, d: (x, y, z) => { const q = Math.abs(y - lay(W, x, z)) * 0.93 - 0.24; return q > 1.4 ? q : Math.max(polyD(poly, x, z), q); } });
    for (const s of SIDES) {
      const o = sideOf(s); const r0 = J[name][s]; const at = ([x, z]) => [o * x, lay(W, x, z), z];
      const skin = (p) => { const r = Math.hypot(Math.abs(p[0]) - Math.abs(r0[0]), p[2] - r0[2]); if (!big) { const b = 0.7 * ss(1.4, 0, r); return [['body', b], [`hind${s}`, 1 - b]]; } const b = 0.7 * ss(1.8, 0, r); const t = ss(8, 14, r); return [['chest', b], [`wing${s}`, (1 - b) * (1 - t)], [`wing${s}2`, (1 - b) * t]]; };
      S.surface(`${name} ${s}`, f, { tris: big ? 1300 : 420, place: placeAt([0, 0, 0], [[o, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0.3, colour: 1.0, error: 0.05, crease: 0.5, skin, paint: (p) => { const a = Math.atan2(p[2] - W.origin[1], p[0] - W.origin[0]); let d = 1e9; for (const q of lead) d = Math.min(d, Math.hypot(p[0] - q[0], p[2] - q[1])); return { m: 'memb', s: 0.3 + 0.3 * ss(5, 0.5, d) + 0.06 * Math.sin(a * 22 + p[0] * 0.4) }; } });
      const strip = (nm, pts, w, seg, th, paint, sides = 4) => S.sweep(`${name} ${nm} ${s}`, { pts: pts.map(at), seg, sides, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: w, thick: th, paint, skin });
      // the arm of the wing, round and lit; a lilac edge all along
      strip('arm', lead.filter((_, i) => i % 2 === 0 || i === 17), (t) => mix(big ? 0.85 : 0.5, 0.2, t ** 0.8), 22, (t) => mix(big ? 0.85 : 0.5, 0.26, t ** 0.8), ({ top, t }) => ({ m: 'skin', s: 0.46 + 0.16 * top + 0.1 * t }), 6);
      W.dips.forEach((_, i) => strip(`rim ${i}`, [...edge[i], W.tips[i + 1]].filter((__, k) => k !== 3), () => 0.17, 14, 0.34, () => ({ m: 'lilac', s: 0.72, glow: 0.1 })));
      W.veins.forEach((v, i) => strip(`vein ${i}`, v, (t) => 0.3 * (1 - 0.3 * t), v.length * 4, (t) => 0.42 - 0.06 * t, ({ t }) => ({ m: 'mark', s: 0.1 + 0.2 * t, glow: 0.18 })));
      // the marks: pink where they leave the vein, ice at the arrowhead
      W.marks.forEach((v, i) => strip(`mark ${i}`, v, (t) => (big ? 0.56 : 0.4) * (0.3 + 0.65 * (1 - Math.abs(t * 2 - 1))), 20, 0.4, ({ t }) => { const k = 1 - Math.abs(t * 2 - 1); return { m: 'mark', s: 0.12 + 0.84 * ss(0.1, 0.85, k), glow: 0.12 }; }));
    }
  }
  // the claw at each wrist of the wings
  for (const s of SIDES) { const o = sideOf(s); const W = WINGS.wing; const P = [[10.8, 31.0, 0], [9.6, 33.0, -0.5], [8.2, 32.9, -1.0], [7.5, 31.2, -1.2]].map(([x, z, y]) => [o * x, lay(W, 10.4, 32) + y, z]); S.sweep(`wing claw ${s}`, { pts: P, seg: 10, sides: 8, up: [0, -1, 0], caps: false, ao: 0.3, width: (t) => 0.95 * (1 - t) ** 0.7 + 0.03, paint: ({ t, n }) => ({ m: 'skin', s: 0.5 + 0.2 * n[2] + 0.12 * t }), skin: () => [[`wing${s}`, 0.7], [`wing${s}2`, 0.3]] }); }
}

/** The halo: a band of pale gold with a pink rim either side, tipped towards you. */
function halo(S) {
  const c = J.halo; const tip = 12 * DEG; const ring = (r, z = 0) => Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2.02; const y = Math.sin(a) * r; return add(c, [Math.cos(a) * r, y * Math.cos(tip) - z * Math.sin(tip), y * Math.sin(tip) + z * Math.cos(tip)]); }); const skin = () => [['halo', 1]];
  S.sweep('halo', { pts: ring(5.1), seg: 40, sides: 8, caps: false, occludes: false, ao: 0, up: [0, -Math.sin(tip), Math.cos(tip)], width: () => 0.62, thick: 0.3, paint: ({ side: x }) => (Math.abs(x) > 0.8 ? { m: 'halo', s: 0.04, glow: 0.2 } : { m: 'halo', s: 0.76 - 0.2 * Math.abs(x), glow: 0.14 }), skin });
}

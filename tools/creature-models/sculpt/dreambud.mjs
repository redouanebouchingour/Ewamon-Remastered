// Dreambud (Mystic / Light, first of Starwhim's line): a cloud that has not slept enough. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: one round cumulus in pale lavender, its crown and a belt of puffs round its middle candy pink, mauve below, two stub feet dangling; two
// weary eyes, half shut under heavy domed lids, a black line of lashes across each, the pupils hanging from it; a yellow crescent moon on the
// brow, a fat pink star pinned at either temple, a bead of drool at the belt; small stars and sparkles, blue, violet and pink, drifting round it.
// The stance is the game's: facing -Y, afloat a hand above the ground (GROUND); the little clouds and the shadow under it in the art are scenery.
import { DEG, across, add, cone, cross, ell, field, mul, placeAt, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, kit, sideOf, snap } from './lib/kit.mjs';
import { eyeOn, skinOf, sm } from './lib/skin.mjs';

export const GROUND = -3.0;
const RAMPS = {
  lav: [[0, '#6c4c90'], [0.22, '#9c7cbc'], [0.45, '#c8a8e0'], [0.66, '#e0c4f6'], [0.85, '#f0dcff'], [1, '#fcf4ff']],
  pink: [[0, '#a03878'], [0.22, '#d8609c'], [0.45, '#fc88bc'], [0.66, '#ffa8d0'], [0.85, '#ffc6e0'], [1, '#ffe8f2']],
  mauve: [[0, '#6c3c80'], [0.25, '#9c60a4'], [0.5, '#c888c4'], [0.75, '#e4acdc'], [1, '#f8d0f0']],
  star: [[0, '#9c2848'], [0.25, '#dc4c6c'], [0.5, '#ff7488'], [0.75, '#ff98a0'], [1, '#ffd0c8']],
  moon: [[0, '#a0601c'], [0.4, '#f4a430'], [0.7, '#ffc84c'], [1, '#ffeca0']],
  ink: [[0, '#08060e'], [0.6, '#1c1428'], [1, '#4c3c60']],
  white: [[0, '#b8b0dc'], [0.5, '#ece8fc'], [1, '#ffffff']],
  mouth: [[0, '#3c1438'], [0.5, '#a03c68'], [1, '#ff98a8']],
  blue: [[0, '#3c64a8'], [0.5, '#7cb4ec'], [1, '#c4e8ff']],
  violet: [[0, '#4c2c90'], [0.5, '#9468d4'], [1, '#d0b0ff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const on = (j) => () => [[j, 1]];
/** A drawn line: a lash, a lip. */
const line = (S, name, joint, pts, w, m = 'ink', s = 0.2) => S.sweep(name, { pts, seg: 14, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s }), skin: on(joint) });
/** The cloud: a core, and balls of vapour round it. [colour, x, y, z, r] */
const CORE = [11.4, 10.0, 10.6]; const CC = [0, 0.2, 15.8];
const PUFFS = [
  // the crown
  ['pink', 0.6, -1.8, 26.4, 4.7], ['pink', -4.9, -1.6, 24.6, 3.7], ['pink', 6.0, -1.2, 24.4, 4.3], ['pink', -8.6, -2.2, 21.0, 3.3], ['lav', 9.4, -0.6, 20.4, 3.5], ['pink', 0.4, 4.4, 25.0, 4.2], ['lav', -5.2, 4.6, 23.2, 4.0], ['lav', 5.4, 5.0, 22.8, 4.0], ['pink', -8.6, 3.2, 20.0, 3.4], ['lav', 9.2, 4.0, 19.4, 3.4],
  // the flanks and the back
  ['lav', -10.6, 0.6, 16.0, 3.4], ['lav', 10.8, 0.8, 15.6, 3.6], ['lav', 0, 8.4, 19.4, 4.4], ['lav', -6.0, 7.4, 16.4, 4.2], ['lav', 6.2, 7.4, 16.0, 4.4], ['pink', 1.8, 9.4, 14.4, 2.6], ['lav', -2.2, 8.8, 12.6, 4.0],
  // the belt, rising towards the sides
  ...[[-172, 8.4, 3.3], [-142, 9.0, 3.6], [-112, 10.2, 3.6], [-84, 11.0, 3.8], [-58, 9.6, 3.5], [-34, 8.4, 3.2], [-12, 7.8, 3.3], [13, 7.9, 3.5], [38, 8.6, 3.4], [62, 10.0, 3.8], [90, 11.2, 3.8], [118, 9.8, 3.5], [146, 8.8, 3.7]].map(([a, z, r]) => ['pink', Math.sin(a * DEG) * 9.9, -Math.cos(a * DEG) * 8.7, z, r]),
  // the underside
  ...[[-150, 5.6, 3.7], [-105, 5.8, 3.9], [-62, 5.7, 3.7], [-22, 5.4, 3.6], [22, 5.3, 3.8], [66, 5.7, 3.7], [110, 5.8, 3.9], [155, 5.6, 3.9]].map(([a, z, r]) => ['mauve', Math.sin(a * DEG) * 7.6, -Math.cos(a * DEG) * 6.7, z, r]), ['mauve', 0, 0, 5.4, 5.2],
];
const FACE = [[ell(CORE, CC), 0], [ell([9.0, 4.4, 7.6], [0, -5.4, 16.6]), 2.4], [ell([9.8, 6.4, 8.6], [0, 4.8, 17.0]), 2.4]]; const front = skinOf(FACE);   // the smooth part the face is drawn on
const EYE = [4.3, 14.7];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeOn(front.front(sideOf(s) * EYE[0], EYE[1], -0.05), sideOf(s), 0, 0.3)]));
const MOON = eyeOn(front.front(-0.3, 21.0, 0.15), 1, -6, 0.85);
export const J = {
  body: [0, 0, 12.0], eye: { L: EYES.L.at, R: EYES.R.at }, mouth: front.front(0, 11.6, 0).p, moon: MOON.at, star: lr([11.4, -4.6, 21.6]), foot: lr([4.0, -1.0, 3.4]),
  puffT: [0, 0, 21.0], puffL: [7.0, 0, 14.0], puffR: [-7.0, 0, 14.0], puffB: [0, 6.0, 15.0], belt: [0, 0, 9.0], drool: [4.8, -10.6, 7.8], skyA: [0, 0, 18], skyB: [0, 0, 18],
};
/** The vapour gives: crown, flanks, back and belt each have a joint that jiggles; the face stays with the body. */
const cloudW = (p) => { const back = ss(-3, 5, p[1]); const w = [['puffT', 0.8 * ss(20.5, 26, p[2])], ['puffL', 0.8 * ss(6.5, 12.5, p[0])], ['puffR', 0.8 * ss(6.5, 12.5, -p[0])], ['puffB', 0.8 * back * ss(4, 9, p[1])], ['belt', 0.8 * ss(10.6, 6.0, p[2])]]; const t = w.reduce((a, x) => a + x[1], 0); const k = t > 0.85 ? 0.85 / t : 1; return [['body', 1 - t * k], ...w.map(([j, x]) => [j, x * k])]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS);
  const f = cloud(S); face(S, f); moon(S); pins(S); feet(S); sky(S, K);
  return S.finish({ aoGain: 0.4, lift: 0.16, cull: 0.003 });
}

function cloud(S) {
  const f = field([-16, -14.4, -0.6], [16, 14.6, 32.6], 0.3); const g = field(f.lo, f.hi, f.h); for (const [q, k] of FACE) f.add(q, k);
  for (const [, x, y, z, r] of PUFFS) g.add(ell([r, r, r * 0.96], [x, y, z]), 0.42); for (let o = 0; o < f.v.length; o++) f.v[o] = sm(f.v[o], g.v[o], 0.5);
  // vapour, not balloons: the balls billow a little, except on the face
  f.warp(f.lo, f.hi, (x, y, z) => (y < -6 && Math.abs(x) < 8.4 && z > 10.6 && z < 23.4 ? 0 : 0.15 * Math.sin(x * 0.9 + 1.3 * Math.sin(z * 0.6)) * Math.sin(z * 0.95 + y * 0.5) + 0.08 * Math.sin(y * 1.5 + x * 0.6) * Math.sin(z * 1.7 - x)) * (y < -6 && z > 10.6 && z < 23.4 ? ss(8.4, 10, Math.abs(x)) : 1));
  for (const s of SIDES) f.add(ell([2.7, 0.95, 2.3], add(EYES[s].at, mul(EYES[s].axes[2], 0.75)), EYES[s].axes), 0.35);    // the heavy lids
  const core = (p) => Math.min(...FACE.map(([q]) => q.d(...p)));
  S.surface('cloud', f, {
    tris: 7200, crease: 1.5, ao: 0.4, whole: true, error: 0.012, colour: 1.5, skin: cloudW,
    paint: (p, n, { cav, ridge }) => {
      let m = 'lav'; let d = core(p) - 0.12; for (const [c, x, y, z, r] of PUFFS) { const e = Math.hypot(p[0] - x, p[1] - y, p[2] - z) - r; if (e < d) { d = e; m = c; } }
      const lid = p[1] < -5 && SIDES.some((s) => { const q = sub(p, add(EYES[s].at, mul(EYES[s].axes[2], 0.75))); const [X, , Z] = EYES[s].axes; return Math.hypot((q[0] * X[0] + q[1] * X[1] + q[2] * X[2]) / 2.75, (q[0] * Z[0] + q[1] * Z[1] + q[2] * Z[2]) / 2.35) < 1; });
      const blush = p[1] < -5 ? ss(1, 0.3, Math.hypot((Math.abs(p[0]) - 6.6) / 1.5, (p[2] - 12.2) / 0.8)) : 0; const s = 0.7 - 0.5 * cav + 0.14 * n[2] + 0.1 * (ridge - 0.3) - 0.1 * ss(0, -0.9, n[2]);
      return lid ? { m: 'lav', s: 0.36 + 0.12 * n[2] } : blush > 0.5 ? { m: 'pink', s: 0.72 } : { m, s };
    },
  });
  return f;
}

function face(S, f) {
  const look = !!process.env.LOOK;   // a still look shows the weary eyes only
  for (const s of SIDES) {
    const E = EYES[s]; const place = placeAt(E.at, E.axes); const o = sideOf(s); const W = 2.55;
    // half an eye: the ball cut off flat by the lid, the pupil hanging from the line
    const e = field([-3.2, -1.6, -2.6], [3.2, 1.6, 1.4], 0.11); e.add(ell([W, 1.15, 2.2], [0, 0, 0])); e.and({ d: (x, y, z) => z - 0.42 }, 0.1);
    S.surface(`eye ${s}`, e, { tris: 760, place, ao: 0, occludes: false, colour: 3, error: 0.008, skin: on(`eye${s}`), paint: ([x, , z]) => { const r = Math.hypot(x / W, z / 2.2); const px = x + o * 0.55; if (r > 0.87 || z > 0.1) return { m: 'ink', s: 0.12 }; if (Math.hypot(px + 0.42, z + 0.5) < 0.3) return { m: 'white', s: 1, glow: 0.2 }; if (Math.hypot(px / 1.05, (z - 0.15) / 1.3) < 1) return { m: 'ink', s: 0.2 }; return { m: 'white', s: 0.95 - 0.25 * ss(-0.4, 0.2, z) }; } });
    const L = (pts, w, j = `eye${s}`) => line(S, `lash ${s} ${pts[0][0]} ${j}`, j, pts.map(([x, z]) => place.p([o * x, -1.0 + 0.09 * x * x, z])), w);
    L([[-2.6, 0.12], [-1.2, 0.36], [0.4, 0.4], [1.8, 0.36], [3.3, 0.5]], 0.27); L([[2.4, 0.3], [2.9, 0.7], [3.3, 1.15]], 0.17); L([[2.2, -0.1], [2.8, -0.05], [3.4, 0.0]], 0.15);
    if (look) continue;
    const at = (x, z) => snap(f, place.p([x * o, -1.6, z]), 0.1); const D = (name, pts, w) => line(S, `${name} ${s} ${pts[0][0]}`, `${name}${s}`, pts.map(([x, z]) => at(x, z)), w);
    D('shut', [[-2.4, -0.3], [-1.2, -0.95], [0.2, -1.1], [1.5, -0.8], [2.7, 0]], 0.3); D('shut', [[1.3, -0.85], [1.7, -1.3], [2.0, -1.6]], 0.17); D('shut', [[2.3, -0.3], [2.9, -0.65], [3.3, -0.85]], 0.17);
    D('happy', [[-2.2, -0.9], [-1.2, 0.3], [0, 0.75], [1.2, 0.3], [2.4, -0.9]], 0.32);
  }
  // the bead of drool at the belt
  const d = field([-1.2, -1.2, -1.8], [1.2, 1.2, 2], 0.16); d.add(ell([0.78, 0.7, 0.85], [0, 0, -0.5])); d.add(cone([0, 0, -0.2], [0, 0.3, 1.3], 0.6, 0.15), 0.4); S.surface('drool', d, { tris: 160, place: placeAt(J.drool, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0, occludes: false, skin: on('drool'), paint: (p, n) => ({ m: 'white', s: 0.62 + 0.3 * n[2] - 0.2 * n[1] }) });
  if (look) return;
  const m = J.mouth; const g = field([-2.4, m[1] - 1.2, m[2] - 2.6], [2.4, m[1] + 1.4, m[2] + 1.6], 0.11); g.add(ell([1.55, 0.6, 1.7], add(m, [0, 0.1, -0.4])));
  S.surface('mouth', g, { tris: 280, ao: 0, occludes: false, colour: 2, skin: on('mouth'), paint: (p) => { const x = p[0] / 1.55; const z = (p[2] - m[2] + 0.4) / 1.7; return Math.hypot(x, z) > 0.88 ? { m: 'ink', s: 0.3 } : Math.hypot(x / 0.66, (z + 0.5) / 0.4) < 1 ? { m: 'mouth', s: 0.92 } : { m: 'mouth', s: 0.25 }; } });
}

/** The crescent on its brow: a mauve one behind, a yellow one on it. */
function moon(S) {
  const crescent = (R, r, dx, dz, th) => ({ lo: [-R - 1, -1.4, -R - 1], hi: [R + 1, 1.4, R + 1], d: (x, y, z) => { const e = Math.max(Math.hypot(x, z) - R, r - Math.hypot(x - dx, z - dz)); return Math.max(e, Math.abs(y + 0.028 * (x * x + z * z) * -1) - th * ss(0.1, -1.0, e)) * 0.8; } });
  for (const [name, R, r, th, m, s, y] of [['moon rim', 3.75, 2.55, 0.42, 'mauve', 0.42, 0.12], ['moon', 3.35, 2.85, 0.62, 'moon', 0.78, -0.12]]) { const f = field([-4.6, -1.4, -4.6], [4.6, 1.6, 4.6], 0.14); f.add(crescent(R, r, 1.35, 1.3, th)); S.surface(name, f, { tris: 480, place: placeAt(add(MOON.at, mul(MOON.axes[1], y)), MOON.axes), ao: 0.1, occludes: false, colour: 1, error: 0.015, skin: on('moon'), paint: (p, n) => ({ m, s: s + (m === 'moon' ? 0.16 * n[2] - 0.14 * ss(0.5, 1, n[0]) : 0), glow: m === 'moon' ? 0.1 : 0 }) }); }
}

/** A puffed-up five-pointed star, `R` to its tips, facing its own -y. */
const puffy = (R, th, k = 0.5) => { const P = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return [Math.sin(a), Math.cos(a)]; }); return (f) => { for (const [x, z] of P) f.add(cone([x * R * 0.1, 0, z * R * 0.1], [x * R * 0.8, 0, z * R * 0.8], th, th * 0.42), k); f.add(ell([R * 0.52, th * 1.05, R * 0.52], [0, 0, 0]), k); return f; }; };
function pins(S) {
  const f = puffy(4.6, 1.75, 0.9)(field([-5.6, -2.6, -5.4], [5.6, 2.6, 5.6], 0.2));
  for (const s of SIDES) { const o = sideOf(s); const y = mul(unit([o * 0.7, -0.72, 0.16]), -1); const z0 = across([o * 0.12, 0, 1], y); S.surface(`pin ${s}`, f, { tris: 640, place: placeAt(J.star[s], [cross(y, z0), y, z0]), ao: 0.25, crease: 1, occludes: true, whole: true, skin: on(`star${s}`), paint: (p, n, { ridge }) => ({ m: 'star', s: 0.62 + 0.2 * n[2] - 0.16 * n[1] + 0.12 * (ridge - 0.3) - 0.16 * ss(0.3, 1, n[1]) }) }); }
}

function feet(S) {
  for (const s of SIDES) { const [x, y] = J.foot[s]; const f = field([x - 3.6, y - 3.8, -2.6], [x + 3.4, y + 3.4, 5.4], 0.22); f.add(cone([x, y, 4], [x * 1.05, y - 0.3, 0], 2.5, 1.7)); f.add(ell([2.0, 2.1, 1.2], [x * 1.05, y - 0.8, -0.6]), 0.6); S.surface(`foot ${s}`, f, { tris: 320, ao: 0.4, whole: true, skin: (p) => { const k = ss(3.8, 1.8, p[2]); return [['belt', 0.8 * (1 - k)], ['body', 0.2 * (1 - k)], [`foot${s}`, k]]; }, paint: (p, n) => ({ m: 'mauve', s: 0.42 + 0.2 * n[2] }) }); }
}

/** Stars and sparkles adrift. */
function sky(S, K) {
  const stars = [[10.4, -3, 33.4, 2.0, 'blue', 'A'], [15.4, -1, 29.2, 2.3, 'violet', 'B'], [-15.4, -4, 7.6, 2.2, 'star', 'A'], [-12.8, -7, 3.6, 1.2, 'star', 'B'], [15.4, -5, 7.0, 1.3, 'blue', 'B'], [12.4, -7, 2.6, 1.9, 'violet', 'A'], [-13.6, 6, 27.6, 1.7, 'violet', 'A'], [13.0, 9, 13.6, 1.6, 'blue', 'B'], [-11.0, 10, 9.4, 1.5, 'star', 'B']];
  stars.forEach(([x, y, z, r, m, k], i) => { const f = puffy(r, r * 0.36, r * 0.18)(field([-r * 1.3, -r * 0.6, -r * 1.2], [r * 1.3, r * 0.6, r * 1.3], r * 0.075)); const t = 0.3 * Math.sin(i * 2.3); S.surface(`star ${i}`, f, { tris: 130, error: 0.04, place: placeAt([x, y, z], [[Math.cos(t), 0, Math.sin(t)], [0, 1, 0], [-Math.sin(t), 0, Math.cos(t)]]), ao: 0, occludes: false, skin: on(`sky${k}`), paint: (p, n) => ({ m, s: 0.62 + 0.2 * n[2] - 0.12 * n[1], glow: 0.08 }) }); });
  [[4.6, -2, 33.8, 1.2, 'pink', 'B'], [17.0, -3, 23.6, 0.9, 'pink', 'A'], [16.6, -3, 17.6, 1.3, 'violet', 'A'], [-16.4, -3, 16.0, 1.2, 'violet', 'B'], [-16.8, -2, 11.0, 0.9, 'blue', 'A'], [-9.4, -8, 0.9, 0.9, 'blue', 'B'], [9.0, -8, 0.9, 1.0, 'pink', 'B'], [-6.0, -2, 32.2, 1.0, 'blue', 'A']].forEach(([x, y, z, r, m, k], i) => K.star(`sparkle ${i}`, { at: [x, y, z], out: [0, -1, 0.15], up: [0, 0, 1], r, inner: 0.24, points: 4, h: 0.22 * r, m, s: 0.86, lo: 0.2, glow: 0.2, skin: on(`sky${k}`) }));
}

export default { build, J, GROUND };

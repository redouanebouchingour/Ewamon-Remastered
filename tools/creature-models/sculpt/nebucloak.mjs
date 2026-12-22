// Nebucloak (Ghost / Mystic): a sly little mint imp under an enormous hood. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a great round purple hood, paler down its right side, its tip flopping over to its left; deep in it a cream mask of a face under a
// mint skull, a bright teal V between the eyes and a dark teal band above; two big slanting magenta eyes, flat below, dark-rimmed, a pale light standing
// in each; a small crooked smirk; a capelet of points held by a magenta stone; a short lavender cape lined with magenta, flaring wide;
// a slim mint body with a cream belly and thighs, thin arms with big pale clawed hands thrown up beside it, legs that dangle to a cream point; pale
// blue crescents of wind round it all.
// The stance is the game's: facing -Y, hanging just off the ground (GROUND).
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, kit, sideOf, skinBy, snap } from './lib/kit.mjs';
import { eyeOn, patch, skinOf, sm } from './lib/skin.mjs';

export const GROUND = -1.8;
const RAMPS = {
  mint: [[0, '#1c3c44'], [0.25, '#3e7476'], [0.5, '#66aca2'], [0.75, '#86c8b8'], [1, '#bce8d4']],
  cream: [[0, '#7a5c38'], [0.3, '#c4a468'], [0.6, '#eed494'], [0.85, '#ffeab4'], [1, '#fff6d8']],
  pale: [[0, '#5a7470'], [0.4, '#a8c0ac'], [0.75, '#e0ead0'], [1, '#fcffee']],
  teal: [[0, '#0c4a58'], [0.4, '#1f7c84'], [0.7, '#34bca0'], [1, '#7ceacc']],
  hood: [[0, '#0e0626'], [0.22, '#221048'], [0.45, '#3c1f68'], [0.65, '#5a3488'], [0.85, '#7c54aa'], [1, '#a884d0']],
  cape: [[0, '#321852'], [0.25, '#5c3880'], [0.5, '#8a5aae'], [0.75, '#ac78c8'], [1, '#d0a8e4']],
  lining: [[0, '#2c0636'], [0.35, '#6a1468'], [0.65, '#a02a8c'], [1, '#d85cb4']],
  gem: [[0, '#40023c'], [0.35, '#94048a'], [0.65, '#d824c4'], [0.88, '#ff7cf0'], [1, '#ffe0ff']],
  ink: [[0, '#0a0614'], [0.6, '#20142e'], [1, '#4a3a58']],
  mouth: [[0, '#2a0a24'], [0.5, '#8a2a52'], [1, '#f08aa0']],
  wind: [[0, '#6ab4d0'], [0.5, '#a4dcec'], [1, '#e8fbff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const on = (j) => () => [[j, 1]];
/** A drawn line: a lash, a lip. */
const line = (S, name, joint, pts, w, m = 'ink', s = 0.2) => S.sweep(name, { pts, seg: 14, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s }), skin: on(joint) });
export const HC = [0, -0.6, 27.4];
const FACE = [[ell([7.3, 6.7, 6.9], HC), 0]]; const skull = skinOf(FACE);
const EYE = [3.35, 26.7];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeOn(skull.front(sideOf(s) * EYE[0], EYE[1], -0.1), sideOf(s), 20, 0.5)]));
export const TIP = [[0.2, 1.2, 35.0], [3.8, 1.4, 37.6], [7.6, 1.2, 38.0], [11.0, 0.8, 37.2]];
export const J = {
  body: [0, 0, 11.4], chest: [0, 0, 15.0], head: [0, 0, 20.6], tip1: TIP[1], tip2: TIP[2], eye: { L: EYES.L.at, R: EYES.R.at }, mouth: skull.front(0.2, 23.2).p,
  shoulder: lr([3.0, -0.2, 17.0]), elbow: lr([7.0, -0.9, 15.0]), wrist: lr([9.6, -2.4, 17.6]),
  hip: lr([2.3, 0, 9.8]), knee: { L: [4.4, -1.8, 6.0], R: [-4.7, -2.4, 6.2] }, ankle: { L: [4.2, 0.2, 2.2], R: [-3.3, 0.6, 2.4] },
  cape: [0, 1.6, 18.6], capeB: [0, 5.2, 14.4], capeL: [6.6, 2.2, 14.4], capeR: [-6.6, 2.2, 14.4], wind: [0, 0, 22], wind2: [0, 0, 8],
};

const BONES = [
  ['body', ell([4.0, 3.2, 3.6], [0, 0, 11.0])], ['chest', ell([3.4, 2.8, 3.4], [0, 0, 16.2])],
  ...SIDES.flatMap((s) => [[`arm${s}`, cone(J.shoulder[s], J.elbow[s], 1.3, 1.2)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.2, 1.1)], [`leg${s}`, cone(J.hip[s], J.knee[s], 2.4, 1.7)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 1.6, 1.0)], [`foot${s}`, cone(J.ankle[s], add(J.ankle[s], [0, -0.8, -2.0]), 1.0, 0.5)]]),
];
const bodyW = skinBy(BONES, 1.5);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS);
  body(S); hands(S); face(S); hood(S); capelet(S); cape(K); wind(S);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

function body(S) {
  const f = field([-11.4, -5.4, -0.9], [11.4, 4.4, 21.6], 0.2);
  f.add(ell([3.5, 2.8, 3.4], [0, 0, 16.2])); f.add(ell([4.3, 3.4, 3.3], [0, 0, 11.0]), 2.2); f.add(cone([0, 0, 18], [0, 0, 21], 2.0, 1.9), 1.0);
  for (const s of SIDES) {
    f.add(cone(J.shoulder[s], J.elbow[s], 1.45, 1.2), 0.9); f.add(cone(J.elbow[s], J.wrist[s], 1.2, 1.0), 0.4);
    f.add(cone(J.hip[s], J.knee[s], 2.7, 1.85), 0.8); f.add(cone(J.knee[s], J.ankle[s], 1.75, 1.15), 0.4); f.add(cone(J.ankle[s], add(J.ankle[s], [0, -1.5, -2.0]), 1.25, 0.75), 0.8);
  }
  S.surface('body', f, { tris: 3800, crease: 1.0, ao: 0.42, whole: true, skin: bodyW, paint: (p, n, { cav }) => (p[2] < 1.7 ? { m: 'cream', s: 0.8 + 0.1 * n[2] } : { m: 'mint', s: 0.6 - 0.6 * cav + 0.14 * n[2] - 0.1 * ss(0.2, 1, n[1]) }) });
  // the cream belly, a mint V let into it from the collar, running down the fronts of the thighs
  const sd = ([x, y, z]) => {
    const w = 3.5 + 0.35 * Math.sin((z - 8) * 0.5); const torso = Math.max((Math.abs(x) - w * ss(20, 15.4, z) - 0.6) * 0.8, 8.6 - z, z - 17.6 + 0.35 * Math.abs(x));
    const legs = Math.min(...SIDES.map((s) => { const a = J.hip[s]; const b = J.knee[s]; const t = clamp((z - b[2] - 0.6) / (a[2] - b[2]), 0, 1); return Math.hypot((x - mix(b[0], a[0], t)) / 1.75, Math.min(0, z - b[2] - 0.8) / 1.5) * 1.7 - 1.7; })); const v = 1.5 * ss(12.6, 17.0, z) + 0.05 - Math.abs(x);
    return Math.max(sm(torso, Math.max(legs, z - 11), 0.6), (z > 12.7 ? v : -1) * 0.8, (y + 0.9) * 0.9);
  };
  patch(S, 'belly', f, [-7.4, -5.4, 3.6], [7.4, 0.6, 18], sd, { tris: 1100, skin: bodyW, h: 0.19, ao: 0.42, paint: (p, n) => ({ m: 'cream', s: 0.84 + 0.08 * n[2] - 0.1 * ss(0.3, 0.9, Math.abs(n[0])) }) });
}

/** Big pale hands thrown up, palms to you: three fingers and a thumb, dark claws. Its own frame: y up the hand, z to its back, x to the thumb. */
export const HANDS = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit([o * 0.42, -0.3, 1]); const z = across([o * 0.25, 1, 0.2], y); return [s, [mul(cross(y, z), o), y, z]]; }));
function hands(S) {
  const F = [[[-1.05, 1.6, 0], [-1.9, 3.3, -0.3], [-2.2, 4.5, -1.0]], [[0, 1.9, 0], [-0.25, 4.1, -0.3], [-0.2, 5.6, -1.1]], [[1.0, 1.5, 0], [1.45, 3.4, -0.4], [1.7, 4.7, -1.1]], [[1.2, 0.2, -0.2], [2.5, 1.1, -0.8], [3.1, 2.2, -1.4]]];
  const f = field([-3.4, -2.4, -2.8], [4, 6.4, 1.9], 0.14); f.add(ell([1.7, 1.8, 1.05], [0, 0.7, 0])); f.add(cone([0, -1.4, 0], [0, 0, 0], 1.0, 1.15), 0.7);
  for (const [a, b, c] of F) { f.add(cone(a, b, 0.72, 0.6), 0.22); f.add(cone(b, lerp3(b, c, 0.7), 0.6, 0.46), 0.1); }
  for (const s of SIDES) {
    const place = placeAt(J.wrist[s], HANDS[s], 1.02);
    S.surface(`hand ${s}`, f, { tris: 900, place, crease: 0.55, ao: 0.4, whole: true, skin: on(`hand${s}`), paint: (p, n, { cav }) => ({ m: 'pale', s: 0.8 - 0.8 * cav + 0.1 * n[1] - 0.2 * ss(0, -1.6, p[1]) }) });
    F.forEach(([, b, c], i) => S.sweep(`claw ${s}${i}`, { pts: [lerp3(b, c, 0.5), lerp3(b, c, 0.85), add(c, [0, 0.25, -0.45])].map(place.p), seg: 4, sides: 6, up: place.n([0, 0, 1]), caps: false, whole: true, ao: 0.1, width: (t) => 0.5 * (1 - t ** 1.7) + 0.02, paint: ({ t, top }) => ({ m: 'ink', s: 0.3 + 0.3 * top - 0.1 * t }), skin: on(`hand${s}`) }));
  }
}

function face(S) {
  const look = !!process.env.LOOK;   // a still look shows the open eyes and the smirk only
  const f = field([-8.2, -8.6, 19.6], [8.2, 6.8, 35.2], 0.2); f.add(FACE[0][0]); f.add(ell([4.6, 3.2, 3.2], [0, -2.4, 23.2]), 1.6);
  for (const s of SIDES) f.add(ell([2.5, 0.62, 1.75], EYES[s].at, EYES[s].axes), 0.7);
  S.surface('skull', f, { tris: 1300, ao: 0.3, whole: true, skin: on('head'), keep: (p) => p[1] < 1.5, paint: (p, n) => ({ m: 'mint', s: 0.66 + 0.1 * n[2] - 0.12 * ss(4, 7, Math.abs(p[0])) }) });
  const V = (x, z) => 1.0 * (Math.abs(x) * 1.05 - (z - 27.7)) * 0.7;   // below 0 inside the bright V
  patch(S, 'mask', f, [-7.4, -8.6, 20], [7.4, -1, 33.4], ([x, y, z]) => Math.max((Math.hypot(x / 6.1, (z - 26.0) / 5.7) - 1) * 5.4, z - 30.9 + 0.62 * Math.max(0, Math.abs(x) - 3.0), -V(x, z) - 0.02, y + 1.6), { tris: 1700, h: 0.17, ao: 0.25, skin: on('head'), paint: (p, n) => ({ m: 'cream', s: 0.86 + 0.06 * n[2] - 0.08 * ss(3.4, 5.6, Math.abs(p[0])) }) });
  patch(S, 'vee', f, [-4, -8.6, 26.8], [4, -3, 33.6], ([x, , z]) => Math.max(V(x, z), z - 31.1, Math.abs(x) - 2.9), { tris: 260, h: 0.17, ao: 0.2, skin: on('head'), paint: (p) => ({ m: 'teal', s: 0.72 + 0.03 * (p[2] - 29) }) });
  patch(S, 'band', f, [-4.6, -8.2, 30.4], [4.6, -1, 35], ([x, , z]) => Math.max(31.1 - z, Math.abs(x) - 3.4 + 0.5 * (z - 31)), { tris: 200, h: 0.18, ao: 0.2, skin: on('head'), paint: () => ({ m: 'teal', s: 0.34 }) });
  for (const s of SIDES) {
    const E = EYES[s]; const place = placeAt(E.at, E.axes); const o = sideOf(s);
    // a slanting almond, flat below, its inner corner drawn down to a point
    const e = field([-3.4, -1.3, -2.6], [3.4, 1.3, 2.7], 0.1); e.add(ell([2.75, 0.95, 2.0], [0, 0, 0])); e.add(cone([-o * 1.2, 0, -0.5], [-o * 2.75, 0.1, -1.0], 0.75, 0.12), 0.6); e.and({ d: (x, y, z) => (-1.35 - z + 0.1 * o * x) * 0.95 }, 0.25);
    const out = (x, z) => Math.max(Math.hypot(x / 2.75, z / 2.0) - 0.8, (-0.98 - z + 0.1 * o * x) * 0.6);
    S.surface(`eye ${s}`, e, {
      tris: 900, place, ao: 0, occludes: false, colour: 3, error: 0.008, skin: on(`eye${s}`),
      paint: ([x, , z]) => {
        const q = out(x, z); if (q > 0 && !(o * x < -1.7 && z < 0 && z > -0.95 && Math.abs(z + 0.55) < 0.25)) return { m: 'ink', s: 0.12 };
        const l = Math.hypot((x + o * 0.2) / 0.6, (z + 0.1) / 1.3); if (l < 1) return { m: 'gem', s: mix(1, 0.84, l), glow: 0.4 };
        return { m: 'gem', s: mix(0.62, 0.34, ss(1.0, 3.2, l)) + 0.1 * ss(0.2, -1, z), glow: 0.24 };
      },
    });
    if (look) continue;
    // the shut lines, in the face's own level: [outwards, up] from the middle of the eye. Short, nearly flat, the outer corner lowest, for from above the round of the
    // face lifts whatever lies out to the side, and two bowls that meet read as one great grin
    const c = Math.cos(20 * DEG); const q = Math.sin(20 * DEG); const at = ([u, v]) => snap(f, place.p([(u * c + v * q) * o, -0.8, -u * q + v * c]), 0.2);
    line(S, `shut ${s}`, `shut${s}`, [[-1.25, 0.42], [-0.6, 0.24], [0.1, 0.1], [0.85, -0.16], [1.6, -0.62]].map(at), 0.3); line(S, `shut lash ${s}`, `shut${s}`, [[1.2, -0.35], [1.7, -0.95], [1.95, -1.35]].map(at), 0.16);
    line(S, `happy ${s}`, `happy${s}`, [[-1.3, -0.25], [-0.75, 0.45], [0, 0.7], [0.8, 0.25], [1.5, -0.75]].map(at), 0.34);
  }
  const lip = (l) => l.map(([x, z]) => snap(f, [x, -7.6, z], 0.18)); line(S, 'smirk', 'smirk', lip([[-1.1, 23.25], [-0.3, 23.1], [0.5, 23.2], [1.2, 23.6], [1.6, 24.0]]), 0.17);
  if (look) return;
  const m = J.mouth; const g = field([m[0] - 2, m[1] - 1.2, m[2] - 2], [m[0] + 2, m[1] + 1.4, m[2] + 1.4], 0.1); g.add(ell([1.55, 0.6, 1.25], add(m, [0, -0.02, -0.2]))); g.sub(rbox([4, 3, 1], add(m, [0, 0, 1.6]), 0.2), 0.2);
  S.surface('mouth', g, { tris: 260, ao: 0, occludes: false, colour: 2, skin: on('mouth'), paint: (p) => { const x = (p[0] - m[0]) / 1.55; const z = (p[2] - m[2] + 0.2) / 1.25; return Math.hypot(x, z) > 0.87 || z > 0.52 ? { m: 'ink', s: 0.1 } : Math.abs(Math.abs(x) - 0.42) < 0.16 - 0.35 * (0.5 - z) && z > 0.05 ? { m: 'pale', s: 1 } : Math.hypot(x / 0.62, (z + 0.55) / 0.42) < 1 ? { m: 'mouth', s: 0.9 } : { m: 'mouth', s: 0.25 }; } });
}

function hood(S) {
  const f = field([-11.6, -10.6, 18.4], [12.8, 12, 42.4], 0.24);
  f.add(ell([9.7, 9.3, 9.8], [0, 0.8, 29.4])); f.add(ell([6.6, 6.4, 5.4], [0.2, 1.4, 33.6]), 2.2); f.add(ell([6.4, 5.8, 4], [0, 0.8, 22.0]), 2);
  const R = [4.0, 2.4, 1.9, 0.75]; for (let i = 0; i < 12; i++) f.add(cone(spline(TIP, i / 12), spline(TIP, (i + 1) / 12), spline1(R, i / 12), spline1(R, (i + 1) / 12)), i < 4 ? 1.6 : 0.4);
  f.add(ell([8.0, 2.4, 8.2], [0, -4.4, 28.0]), 1.4);                                                            // the hem stands out round the face
  f.sub(ell([7.5, 7.7, 6.9], [0, -4.6, 26.9]), 0.7); f.sub(cone([0, -6.4, 30], [0, -9.6, 34.0], 4.6, 1.8), 1.4);  // the opening, coming to a peak
  f.sub(ell([7.35, 6.8, 7.0], HC), 0.2);
  const warp = (x, y, z) => (0.13 * Math.sin(0.8 * z + 0.7 * x + 0.3 * y) + 0.1 * Math.sin(0.5 * z - 0.9 * x)) * ss(-4, 3, y) * ss(36, 32, z); f.warp(f.lo, f.hi, warp);
  const inner = (p) => Math.hypot(p[0] / 7.5, (p[1] + 4.6) / 7.7, (p[2] - 26.9) / 6.9);
  S.surface('hood', f, {
    tris: 5200, crease: 1.6, ao: 0.45, whole: true, error: 0.02, colour: 1.2, skin: (p) => { const t = ss(2.0, 5.0, p[0] + 0.5 * (p[2] - 37)) * ss(34.6, 36.4, p[2]); const u = ss(5.6, 8.0, p[0]); const h = ss(18.6, 21.6, p[2]); return [['chest', (1 - h) * (1 - t)], ['head', h * (1 - t)], ['tip1', t * (1 - u)], ['tip2', t * u]]; },
    paint: (p, n, { cav, ridge }) => {
      if (inner(p) < 1.06 && n[1] < 0.6 && dot(n, unit(sub([0, -4.6, 26.9], p))) > 0.1) return { m: 'hood', s: 0.1 };
      const lamp = ss(0.5, -0.4, p[0] / 9.6 + 0.35 * Math.sin(p[2] * 0.35)) * ss(0.1, 0.5, -n[0] + 0.5 * n[2]);
      return { m: 'hood', s: 0.42 + 0.26 * lamp + 0.12 * n[2] - 0.55 * cav + 0.3 * ss(0.3, 0.8, ridge) * ss(1, -5, p[1]) - 0.14 * ss(2, 9, p[0]) };
    },
  });
}

/** The capelet's points and the stone that pins it. */
function capelet(S) {
  const teeth = (a) => { const q = (a / (Math.PI * 2)) * 9 + 0.5; const r = q - Math.floor(q); return 1 - Math.abs(2 * r - 1); };
  const f = field([-7.4, -7, 14.6], [7.4, 7.2, 23], 0.18); f.add(cone([0, 0.2, 21.4], [0, 0.2, 18.6], 3.4, 4.9)); f.add(both(ell([2.4, 2.3, 1.7], [3.6, -0.1, 18.4])), 1.0); f.sub(cone([0, 0.2, 20.4], [0, 0.2, 15.2], 2.6, 4.9), 0.2);
  f.and({ d: (x, y, z) => { const a = Math.atan2(x, -y); return (17.7 - 1.9 * teeth(a) - z) * 0.6; } }, 0.15);
  const w = (p) => { const h = ss(19.2, 21.6, p[2]); return [['chest', 1 - 0.6 * h], ['head', 0.6 * h]]; };
  S.surface('capelet', f, { tris: 1700, crease: 0.7, ao: 0.45, whole: true, skin: w, paint: (p, n, { cav }) => ({ m: 'hood', s: 0.46 - 0.5 * cav + 0.16 * n[2] - 0.08 * ss(17.4, 16.2, p[2]) }) });
  const at = [0, -5.35, 18.2]; const g = field([-1.6, -1.1, -2.1], [1.6, 1.1, 2.1], 0.12); g.add(ell([1.15, 0.8, 1.6], [0, 0, 0]));
  S.surface('stone', g, { tris: 420, place: placeAt(at, [[1, 0, 0], [0, 0.97, 0.22], [0, -0.22, 0.97]]), ao: 0, occludes: false, colour: 2, skin: on('chest'), paint: (p) => { const r = Math.hypot(p[0] / 1.15, p[2] / 1.6); const l = Math.hypot((p[0] + 0.3) / 0.3, (p[2] - 0.45) / 0.62); return r > 0.84 ? { m: 'ink', s: 0.2 } : l < 1 ? { m: 'gem', s: 1, glow: 0.4 } : { m: 'gem', s: 0.6 - 0.25 * p[2] / 1.6, glow: 0.2 }; } });
}

/** The cape: one flared sheet from shoulder to shoulder round the back, its folds deepening towards the hem. */
function cape(K) {
  const A = (u) => mix(52, 308, u) * DEG;   // 0 is ahead, 90 its left
  K.sheet('cape', {
    nu: 72, nv: 26, tris: 3200, error: 0.012, colour: 1.4, thick: () => 0.26, whole: true, ao: 0.4, out: (p) => [p[0], p[1] - 0.6, 1.2],
    at: (u, v) => { const a = A(u); const lift = ss(0.24, 0, Math.min(u, 1 - u)); const f = Math.sin(a * 5 + 0.7) * 0.75 * v ** 1.2; const r = mix(4.2, 10.2, v ** 0.9) + f + 1.8 * lift * v; return [Math.sin(a) * r * 1.06, 0.6 - Math.cos(a) * r * 0.86, mix(18.9, 8.4, v) + 2.2 * lift * v ** 1.5 + 0.45 * Math.sin(a * 5 + 0.2) * v]; },
    paint: ({ u, v, back }) => { const f = Math.sin(A(u) * 5 + 0.7); return back ? { m: 'lining', s: 0.58 + 0.16 * f * v - 0.3 * ss(0.5, 0, v) } : v > 0.955 ? { m: 'cape', s: 0.2 } : { m: 'cape', s: 0.66 + 0.24 * f * ss(0, 0.6, v) - 0.14 * ss(0.3, 0, v) + 0.05 * v }; },
    skin: (p, { u, v }) => { const low = ss(0.12, 0.8, v); const c = ss(0.16, 0.44, Math.min(u, 1 - u)); return [['chest', ss(0.1, 0, v)], ['cape', (1 - low) * ss(0, 0.1, v)], ['capeB', low * c], [u < 0.5 ? 'capeL' : 'capeR', low * (1 - c)]]; },
  });
}

/** Crescents of wind, their fat middles towards you. */
function wind(S) {
  const C = [
    ['wind', 30.5, 13.6, 62, 112, 0.95, -4, 1], ['wind', 33.6, 14.0, 58, 92, 0.45, 2, 1], ['wind', 28.0, 13.8, 246, 292, 0.9, 5, -1], ['wind', 32.6, 13.4, 262, 298, 0.5, -2, -1],
    ['wind2', 6.4, 12.4, 30, 96, 0.6, 5.0, 1], ['wind2', 3.0, 9.6, 24, 66, 0.4, 1.4, 1], ['wind2', 7.4, 12.0, 262, 326, 0.6, -5.4, -1], ['wind2', 3.6, 9.8, 296, 334, 0.4, -1.6, -1],
  ];
  C.forEach(([j, z, r, a0, a1, w, rise], i) => S.sweep(`gust ${i}`, { pts: Array.from({ length: 9 }, (_, k) => { const t = k / 8; const a = mix(a0, a1, t) * DEG; return [Math.sin(a) * r, -Math.cos(a) * r * 0.8, z + rise * (t - 0.5) + 0.8 * Math.sin(Math.PI * t)]; }), seg: 16, sides: 6, round: 0.4, caps: false, ao: 0, occludes: false, up: (t) => { const a = mix(a0, a1, t) * DEG; return [Math.sin(a), -Math.cos(a), 0.1]; }, width: (t) => w * Math.sin(Math.PI * clamp(t, 0.01, 0.99)) ** 0.9 + 0.01, thick: 0.12, paint: ({ side: x, t }) => ({ m: 'wind', s: 0.55 + 0.3 * x * Math.sign(rise) + 0.1 * Math.sin(Math.PI * t), glow: 0.12 }), skin: on(j) }));
}

export default { build, J, GROUND };

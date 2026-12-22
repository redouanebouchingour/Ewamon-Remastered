// Malice (Ghost, first stage): a round plum-coloured imp of a ghost, very pleased with itself. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a big ball of a head that runs up into one soft lick, down again and off to its left in a curl; two crescents of
// yellow light for eyes and a wide crescent of a grin, all rimmed in pink; a drop of a body with a burning core in its belly, white to yellow to
// hot pink to plum; two noodle arms with lighter mittens, their fingers pink underneath; and a tail that dips, humps and ends in a hook. Paler
// plum lights on the crown and along the left side.
// The stance is the game's: facing -Y, afloat just over the ground on its tail.
//
// The face is light laid on the skin in strips, a rim and a heart; it changes by swapping parts, each on its own joint: the crescents, round
// startled eyes, eyes squeezed shut, the grin and the open laugh.
import {
  across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, chainW, decal, pastBend, sideOf, snap } from './lib/kit.mjs';

const RAMPS = {
  skin: [[0, '#160a1a'], [0.2, '#2a1832'], [0.42, '#462c50'], [0.62, '#65466c'], [0.82, '#8c6690'], [1, '#b892b8']],
  mitt: [[0, '#38203e'], [0.35, '#6a4070'], [0.65, '#96609a'], [1, '#c494c4']],
  pink: [[0, '#4c1840'], [0.3, '#8c2c66'], [0.55, '#d04890'], [0.8, '#f47cb4'], [1, '#ffb8c8']],
  glow: [[0, '#d86848'], [0.35, '#f4a83c'], [0.62, '#ffd858'], [0.85, '#fff09c'], [1, '#fffbe0']],
  ink: [[0, '#0c0610'], [1, '#2c1834']],
};

// ---- numbers ----------------------------------------------------------------------------------------------------------

export const HC = [0, 0, 25.4]; const HR = [9.4, 8.5, 8.4];
export const TAIL = [[0, 0.4, 8.6], [2.0, 0.9, 4.4], [5.4, 1.3, 2.4], [8.4, 1.4, 3.6], [10.6, 1.3, 5.2], [12.4, 1.2, 3.2], [14.2, 1.0, 1.3], [16.0, 0.8, 2.2], [15.6, 0.7, 3.8]];
const TAIL_R = [4.6, 3.0, 2.0, 1.6, 1.5, 1.25, 0.95, 0.58, 0.12];
export const TAIL_JOINTS = 6;
export const LICK = [[1.0, 0.6, 30.2], [4.0, 1.2, 34.4], [7.4, 1.5, 34.6], [10.0, 1.4, 33.8], [11.6, 1.1, 36.0], [13.6, 0.8, 38.6], [15.6, 0.6, 39.2]];
const LICK_R = [4.6, 2.5, 1.75, 1.5, 1.2, 0.72, 0.1];
export const LICK_JOINTS = 4;
export const J = {
  body: [0, 0, 11.6], head: [0, 0.2, 18.2], core: [0, -5.0, 11.6],
  shoulder: { L: [4.9, -0.6, 16.0], R: [-4.9, -0.6, 16.0] }, elbow: { L: [8.6, -1.6, 14.2], R: [-8.6, -1.4, 13.2] }, wrist: { L: [11.2, -3.2, 15.4], R: [-11.4, -3.0, 13.2] },
  eye: { L: [3.9, -7.0, 26.8], R: [-3.9, -7.0, 26.8] }, mouth: [0, -7.6, 22.0],
};
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, 0.08 + (i / TAIL_JOINTS) * 0.88));
J.lick = Array.from({ length: LICK_JOINTS }, (_, i) => spline(LICK, 0.12 + (i / LICK_JOINTS) * 0.84));

// ---- skin weights -----------------------------------------------------------------------------------------------------

/** The share of a curve's length a point sits at. */
const along = (P, R) => (p) => { let b = 0; let m = 1e9; for (let i = 0; i <= 48; i++) { const c = spline(P, i / 48); const d = Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) - 0.6 * spline1(R, i / 48); if (d < m) { m = d; b = i / 48; } } return b; };
const tailU = along(TAIL, TAIL_R); const lickU = along(LICK, LICK_R);
function bodyW(p) {
  if (p[2] < 9) { const t = ss(8.6, 5.8, p[2]); return [['body', 1 - t], ...chainW('tail', TAIL_JOINTS, 'body', clamp((tailU(p) - 0.08) / 0.88)).map(([j, w]) => [j, w * t])]; }
  if (p[2] > 30.5) { const t = ss(31.4, 34.0, p[2] + 0.35 * Math.max(0, p[0] - 2)); return [['head', 1 - t], ...chainW('lick', LICK_JOINTS, 'head', clamp((lickU(p) - 0.12) / 0.84)).map(([j, w]) => [j, w * t])]; }
  const h = ss(16.2, 19.6, p[2]); return [['body', 1 - h], ['head', h]];
}
function armW(s, p) {
  const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 1.1); const b = ss(1.4, -0.8, dot(sub(p, J.shoulder[s]), unit(sub(J.elbow[s], J.shoulder[s]))));
  return [['body', b], [`arm${s}`, (1 - b) * (1 - f)], [`fore${s}`, (1 - b) * f]];
}

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const f = body(S); core(S); arms(S); face(S, f);
  return S.finish({ aoGain: 0.5, lift: 0.16, cull: 0.003 });
}

function body(S) {
  const f = field([-11, -9.8, -1.2], [17.4, 9.8, 40.6], 0.24);
  f.add(ell([6.7, 5.7, 6.0], [0, 0, 11.8])); f.add(cone([0, 0, 15.2], [0, 0, 18.4], 4.4, 4.0), 2.2); const run = (P, R, n, k) => { for (let i = 0; i < n; i++) f.add(cone(spline(P, i / n), spline(P, (i + 1) / n), spline1(R, i / n), spline1(R, (i + 1) / n)), i < n * 0.3 ? k : 0.35); };
  run(TAIL, TAIL_R, 40, 1.6); f.add(ell(HR, HC), 0.9); f.add(ell([8.2, 7.6, 6.0], [0, -0.3, 23.6]), 1.6); run(LICK, LICK_R, 34, 1.7);
  S.surface('ghost', f, {
    tris: 6200, crease: 1.6, ao: 0.34, whole: true, error: 0.018, skin: bodyW,
    paint: (p, n, { cav }) => {
      // the core's light on the belly around it
      const c = Math.hypot(p[0] / 1.02, p[2] - J.core[2]); if (p[1] < -1.2 && c < 6.6 && p[2] < 18) return c < 5.7 ? { m: 'pink', ...ember(c), ao: 0 } : { m: 'skin', s: 0.3 };
      // the art's soft plum lights: an oval on the crown, one on the lick, a band down the left side
      const spot = Math.max(ss(1.15, 0.75, Math.hypot((p[0] + 3.4) / 3.0, (p[2] - 30.6) / 2.1)) * ss(0.4, -0.2, n[1]), ss(1.15, 0.75, Math.hypot((p[0] - 4.2) / 2.8, (p[2] - 35.6) / 1.5)));
      const band = ss(0.55, 0.85, n[0]) * ss(0.7, 0.2, Math.abs(n[1]));
      return { m: 'skin', s: 0.4 - 0.8 * cav + 0.15 * n[2] + 0.26 * spot + 0.22 * band + 0.05 * ss(0.2, 1, n[1]) };
    },
  });
  return f;
}

/** The core's fall from hot pink to plum, the same on its lens and on the belly round it. */
const ember = (r) => ({ s: mix(0.84, 0.02, ss(2.8, 5.8, r)), glow: mix(0.26, 0, ss(2.8, 5.2, r)) });
/** The core: a shallow lens of light in the belly, white at the heart, then yellow, hot pink and plum. */
function core(S) {
  const o = field([-5, -1.6, -5], [5, 1.6, 5], 0.2); o.add(ell([4.55, 1.15, 4.55], [0, 0, 0]));
  S.surface('core', o, { tris: 900, place: placeAt(J.core, [[1, 0, 0], [0, 1, 0.02], [0, -0.02, 1]]), ao: 0, colour: 2.4, error: 0.015, occludes: false, skin: () => [['core', 1]], paint: (p) => { const r = Math.hypot(p[0], p[2]); return r < 2.75 ? { m: 'glow', s: mix(0.98, 0.58, ss(0.9, 2.2, r)), glow: mix(0.4, 0.22, ss(0.8, 2.4, r)) } : { m: 'pink', ...ember(r) }; } });
}

function arms(S) {
  // a mitten with three stubby fingers and a thumb, y along the arm, z out of its back
  const h = field([-3, -2, -2.4], [3, 5.2, 2.2], 0.16); h.add(cone([0, -1.2, 0], [0, 0.6, 0], 1.25, 1.5)); h.add(ell([1.85, 1.9, 1.25], [0, 1.3, 0]), 0.6);
  for (const [x, y, L] of [[-1.15, 2.0, 1.2], [0, 2.5, 1.35], [1.15, 2.0, 1.2]]) h.add(cone([x, y, 0], [x * 1.25, y + L, -0.45], 0.78, 0.5), 0.3); h.add(cone([1.3, 0.6, -0.1], [2.3, 1.6, -0.5], 0.7, 0.48), 0.35);
  for (const s of SIDES) {
    const o = sideOf(s); const sh = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s];
    S.sweep(`arm ${s}`, { pts: [add(sh, [-o * 1.8, 0.4, 0.4]), lerp3(sh, e, 0.35), e, lerp3(e, w, 0.55), w], seg: 14, sides: 11, up: [0, 0, 1], whole: true, ao: 0.4, width: (t) => spline1([2.2, 1.8, 1.45, 1.35, 1.25], t), paint: ({ n, t }) => ({ m: t > 0.86 ? 'mitt' : 'skin', s: (t > 0.86 ? 0.44 : 0.42) + 0.14 * n[2] }), skin: (p) => armW(s, p) });
    const y = unit(add(unit(sub(w, e)), [0, -0.25, 0.1])); const z = across([-o * 0.25, -0.25, 1], y); const x = mul(cross(y, z), o);
    S.surface(`mitt ${s}`, h, { tris: 640, place: placeAt(w, [x, y, z], 1.06), crease: 0.6, whole: true, ao: 0.35, error: 0.02, colour: 1.4, skin: () => [[`hand${s}`, 1]], paint: (p, n, { cav }) => (n[2] < -0.05 && p[1] > 0.6 ? { m: 'pink', s: 0.66 - 0.6 * cav - 0.1 * n[2] } : { m: 'mitt', s: 0.62 - 0.6 * cav + 0.18 * n[2] }) });
  }
}

// ---- the face ---------------------------------------------------------------------------------------------------------

function face(S, f) {
  const look = !!process.env.LOOK;   // a still look shows the crescents and the grin only
  const on = (x, z) => { let y = -10; while (f.at(x, y, z) > 0 && y < 0) y += 0.04; return snap(f, [x, y, z]); };
  /** A shape of light along `pts` ([x, z] on the face), `w(t)` half as wide: a pink rim, a yellow heart. */
  const light = (name, joint, pts, w, { seg = 18, rim = 0.32, heart = 0.78 } = {}) => {
    const P = pts.map(([x, z]) => on(x, z)); const skin = () => [[joint, 1]];
    decal(S, `${name} rim`, f, { pts: P, w: (t) => w(t) + rim * (0.35 + 0.65 * Math.min(1, w(t) * 1.6)), seg, across: 6, m: 'pink', s: 0.62, glow: 0.15, lift: 0.1, ao: 0, skin });
    decal(S, `${name} heart`, f, { pts: P, w: (t) => w(t), seg, across: 6, m: 'glow', lift: 0.2, ao: 0, glow: 0.18, skin, shade: (t, x) => heart - 0.28 * Math.abs(x) ** 3 - 0.2 * Math.abs(t * 2 - 1) ** 3 });
  };
  const bow = (W, k = 0.8) => (t) => W * Math.max(0.02, Math.sin(Math.PI * clamp(t, 0.01, 0.99))) ** k;
  for (const s of SIDES) {
    const o = sideOf(s); const X = (l) => l.map(([x, z]) => [o * x, z]);
    // crescents, fat on top, their inner ends hanging low: laughing at you
    light(`crescent ${s}`, `glee${s}`, X([[1.75, 24.9], [2.25, 26.7], [3.6, 27.7], [5.2, 27.4], [6.3, 26.2]]), (t) => 1.02 * Math.sin(Math.PI * clamp(0.06 + 0.88 * t, 0.02, 0.98)) ** 0.75);
    if (look) continue;
    light(`round ${s}`, `eye${s}`, X([[3.9, 24.9], [3.9, 26.6], [3.9, 28.3]]), (t) => 1.6 * Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2)) + 0.02);
    const k = field([-1, -0.6, -1], [1, 0.6, 1], 0.1); k.add(ell([0.5, 0.2, 0.7], [0, 0, 0])); const c = on(o * 3.7, 26.5); const n = f.grad(...c); const z = across([0, 0, 1], n); S.surface(`pupil ${s}`, k, { tris: 60, ao: 0, occludes: false, place: placeAt(add(c, mul(n, 0.26)), [cross(z, mul(n, -1)), mul(n, -1), z]), skin: () => [[`eye${s}`, 1]], paint: () => ({ m: 'ink', s: 0.2 }) });
    light(`squeeze a ${s}`, `shut${s}`, X([[5.6, 28.1], [3.9, 27.2], [2.3, 26.4]]), bow(0.34, 0.5), { seg: 8, rim: 0.2 }); light(`squeeze b ${s}`, `shut${s}`, X([[2.3, 26.4], [3.9, 25.8], [5.6, 25.0]]), bow(0.34, 0.5), { seg: 8, rim: 0.2 });
  }
  // the grin: a wide crescent, its corners up under the eyes
  light('grin', 'grin', [[-5.2, 23.2], [-3.9, 21.5], [-1.6, 20.6], [1.6, 20.6], [3.9, 21.5], [5.2, 23.2]], (t) => 1.08 * Math.sin(Math.PI * clamp(0.03 + 0.94 * t, 0.02, 0.98)) ** 0.9, { seg: 26 });
  if (look) return;
  // laughing out loud: a D of light, dark inside, two little fangs
  light('laugh', 'mouth', [[-4.6, 21.0], [-2.4, 20.55], [0, 20.4], [2.4, 20.55], [4.6, 21.0]], (t) => 2.2 * Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2)) ** 0.9 + 0.02, { seg: 20, heart: 0.8 });
  const P = [[-3.2, 20.55], [0, 20.1], [3.2, 20.55]].map(([x, z]) => on(x, z)); decal(S, 'laugh dark', f, { pts: P, w: (t) => 1.3 * Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2)) + 0.02, seg: 12, across: 4, m: 'pink', lift: 0.3, ao: 0, glow: 0.1, shade: (t, x) => 0.24 + 0.12 * x, skin: () => [['mouth', 1]] });
}

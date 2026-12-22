// Nerohat (Dark / Ghost, first of its line): a round soot-black pot of a ghost in a cowboy hat. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a big charcoal ball, warm brown-black, a paler grey mask over the brow and between the eyes; two slanting golden eyes with a red iris and a
// small black pupil; a golden zigzag that runs right round it, back and all, like the seam of a lid: that is its mouth, and here it opens; a blue hat
// with a pinched crown, a black band and a brim that curls up on its left; thin dark arms, elbows down, and big long-fingered hands, thumbs up.
// The stance is the game's: facing -Y, bobbing just off the ground (GROUND), its arms a little nearer than drawn.
//
// `hat` and `lidded` (a ball split along a zigzag) also make Fedoraith.
import { DEG, add, cone, ell, field, mix, placeAt, sculpture, spline, ss } from '../src/sculpt.mjs';
import { RAMPS as BASE, clawHand, eyePair, eyesOn, handAxes, limb, lr, on } from './darkone.mjs';
import { SIDES, sideOf } from './lib/kit.mjs';
import { patch, sm } from './lib/skin.mjs';

export const GROUND = -2;
export const RAMPS = {
  ...BASE,
  soot: [[0, '#0e0a0c'], [0.25, '#2a2224'], [0.5, '#443a3a'], [0.75, '#5e5352'], [1, '#8a7e7c']],
  mask: [[0, '#2a201e'], [0.35, '#5a4a48'], [0.65, '#82716c'], [1, '#aa9a92']],
  limb: [[0, '#0e0d14'], [0.3, '#272630'], [0.6, '#42414e'], [1, '#6c6a7a']],
  gold: [[0, '#5a2c08'], [0.3, '#a4540a'], [0.6, '#e6860e'], [0.85, '#ffa526'], [1, '#ffd070']],
  hat: [[0, '#14122a'], [0.28, '#2c2f58'], [0.55, '#355a9c'], [0.8, '#4474c0'], [1, '#7ca4e0']],
  band: [[0, '#08070c'], [1, '#34303c']],
  maw: [[0, '#3c040c'], [0.4, '#8c1018'], [0.75, '#d63a1c'], [1, '#ff8a3a']],
  tongue: [[0, '#5a1424'], [0.5, '#b83a48'], [1, '#f08a84']],
  ink: [[0, '#0a080a'], [0.18, '#141012'], [0.25, '#e8b438'], [1, '#ffe08a']],   // the line of a shut eye is gold here
};

const C = [0, 0, 15.6]; const R = [14.4, 13.9, 14.6]; const BALL = [[ell(R, C), 0]];
const EYE_R = [3.6, 1.45, 3.0];
export const EYES = eyesOn(BALL, 5.7, 17.6, 15, -0.3);
/** The seam: how high it runs at `deg` round the ball: seven teeth, a valley in front. */
export const tri = (x) => 4 * Math.abs(((x % 1) + 1) % 1 - 0.5) - 1;   // 1 at whole numbers, -1 halfway
const seam = (deg) => 10.4 - 2.8 * tri((deg * 7) / 360);
export const J = {
  body: [0, 0, 6], head: [0, 0, 14], jaw: [0, 12.4, 10.4], hat: [0, 0.4, 29.0], tongue1: [0, -3, 5.8],
  shoulder: lr([13.8, -0.6, 11.6]), elbow: lr([18.8, -1.6, 6.4]), wrist: lr([22.2, -3.6, 10.8]),
};
export const HANDS = Object.fromEntries(SIDES.map((s) => [s, handAxes([sideOf(s) * 0.78, -0.3, -0.34], [sideOf(s) * 0.1, 1, 0.3])]));

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const { top } = lidded(S, { C, R, seam, wall: 1.1, h: 0.42, eyes: [EYES, EYE_R], tris: [1700, 1300], teeth: 14, gold: 0.72, paint: soot });
  // the paler mask: over the brow, down between the eyes to the seam
  patch(S, 'mask', top, [-13, -15.4, 6], [13, -2, 27], ([x, y, z]) => Math.max(z - 25.0 + 0.024 * x * x, 8 - z, Math.abs(x) - 10.6 + 0.045 * (z - 18) ** 2, (seam(Math.atan2(x, -y) / DEG) + 0.3 - z) * 0.7, y + 4), { h: 0.27, th: 0.24, tris: 1100, ao: 0.3, skin: on('jaw'), paint: (p, n) => ({ m: 'mask', s: 0.66 + 0.16 * n[2] - 0.1 * ss(5, 10, Math.abs(p[0])) }) });
  eyePair(S, EYES, { r: EYE_R, brow: (x) => 0.66 + 0.4 * x, pupil: 'round', iris: [1.95, 2.0], slit: 0.17, m: 'eye', white: 'gold', glow: 0.3, lash: 0.42, tris: 460, look: 0.02, rim: 0.12 });
  hat(S, { at: J.hat, tilt: [4, -5], k: 1.36, tall: 0.8, skin: on('hat'), curl: [4.4, 1.8] }); arms(S, J, HANDS, { k: 1.5, r: [1.0, 0.85, 0.95], inner: 14.4 });
  const T = [[0, 3, 5.0], [0.1, -1, 5.8], [0.3, -5.0, 6.0], [0.3, -8.2, 5.4]]; S.sweep('tongue', { pts: T, seg: 8, sides: 8, up: [0, 0, 1], whole: true, occludes: false, ao: 0.1, width: (t) => 3.0 * (1 - 0.75 * t ** 3), thick: 0.8, paint: ({ top: u, side }) => ({ m: 'tongue', s: 0.5 + 0.2 * u - 0.25 * Math.exp(-((side / 0.12) ** 2)) * (u > 0 ? 1 : 0) }), skin: on('tongue1') });
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}
const soot = (p, n, { cav }) => { const g = n[0] * 0.55 + n[1] * 0.45 + n[2] * 0.7; return { m: 'soot', s: 0.5 + 0.14 * n[2] - 0.3 * cav + 0.16 * ss(0.9, 0.97, g) + 0.025 * Math.sin(p[0] * 1.1 + p[2] * 0.7) * Math.sin(p[2] * 0.9 - p[1]) }; };

/**
 * A hollow ball in two halves that part along `seam(deg)`: the upper one on `jaw` (its hinge at the back, so the ball opens like a pot), the lower one on `head`,
 * a gold line on both lips, `span` degrees to either side of the front. `teeth` corners of the zigzag along it. Returns the two fields { top, low }.
 */
export function lidded(S, { C: c, R: r, seam: z0, wall, h, eyes, tris, teeth, gold, paint, span = 180, tone = 0, extra = null, m = 'gold' }) {
  const degOf = (x, y) => Math.atan2(x - c[0], -(y - c[1])) / DEG; const halves = {};
  for (const [name, o, joint, n] of [['top', 1, 'jaw', tris[0]], ['low', -1, 'head', tris[1]]]) {
    const f = field([0, 1, 2].map((i) => c[i] - r[i] - 1.8), [0, 1, 2].map((i) => c[i] + r[i] + 1.8), h); f.add(ell(r, c)); if (o > 0 && eyes) for (const s of SIDES) f.add(ell([eyes[1][0] * 1.05, eyes[1][1] * 0.72, eyes[1][2] * 1.05], eyes[0][s].at, eyes[0][s].axes), 0.5);
    if (extra) extra(f, o); f.sub(ell(r.map((v) => v - wall), c), 0); f.and({ d: (x, y, z) => o * (z0(degOf(x, y)) - z) * 0.62 }, 0); halves[name] = f;
    S.surface(`${name} half`, f, { tris: n, crease: 1.6, ao: 0.4, whole: true, colour: 1.2, error: 0.02, skin: on(joint), paint: (p, nn, q) => { const d = Math.hypot((p[0] - c[0]) / (r[0] - wall), (p[1] - c[1]) / (r[1] - wall), (p[2] - c[2]) / (r[2] - wall)); return d < 1.012 ? { m: 'maw', s: 0.36 + 0.34 * ss(c[1] + 6, c[1] - r[1], p[1]) + 0.12 * nn[2], glow: 0.14 } : paint(p, nn, q); } });
  }
  for (const [o, joint] of [[1, 'jaw'], [-1, 'head']]) {
    const at = (i) => { const deg = span * (i / teeth - 1); const z = z0(deg) + o * gold * 0.44; const k = Math.sqrt(Math.max(0.01, 1 - ((z - c[2]) / r[2]) ** 2)); return [c[0] + Math.sin(deg * DEG) * r[0] * k, c[1] - Math.cos(deg * DEG) * r[1] * k, z]; };
    const N = teeth * 2; const mid = [c[0], c[1], c[2]]; const P = Array.from({ length: N + 1 }, (_, i) => at(i));
    S.sweep(`${m} lip ${o}`, { pts: P, seg: N * 2, sides: 5, up: (t) => { const p = spline(P, t); return [p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]]; }, whole: true, occludes: false, caps: false, ao: 0.1, width: () => gold * 0.86, thick: 0.4, paint: ({ top, p }) => ({ m, s: 0.62 + 0.16 * top + 0.14 * ss(4, -10, p[1]) + tone }), skin: on(joint) });
  }
  return halves;
}

/** A felt hat in its own frame: brim about 10 across each way, a pinched crown, a band. `tilt` [back, to its left] degrees, `curl` how far each side of the brim turns up, `torn` nicks its edge. */
export function hat(S, { at, tilt = [0, 0], k = 1, skin, curl = [3, 3], torn = 0, tall = 1, dip = 0.8, tris = 2100 }) {
  const [a, b] = tilt.map((v) => v * DEG); const X = [Math.cos(b), 0, -Math.sin(b)]; const Y = [Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b)]; const Z = [Math.sin(b) * Math.cos(a), -Math.sin(a), Math.cos(b) * Math.cos(a)];
  const place = placeAt(at, [X, Y.map((v) => v), Z], k); const lift = (x, y) => curl[0] * ss(3.6, 10.4, x) ** 1.4 + curl[1] * ss(3.6, 10.4, -x) ** 1.4 - dip * ss(3, 9, Math.abs(y)) * (1 - ss(3, 8, Math.abs(x)));
  const rimR = (g) => 1 + torn * (0.05 * Math.sin(g * 7) + 0.05 * Math.sin(g * 11 + 1) - 0.1 * Math.exp(-(((g - 0.9) / 0.1) ** 2)) - 0.12 * Math.exp(-(((g + 2.2) / 0.12) ** 2)));
  const f = field([-11.4, -9.8, -2], [11.4, 9.8, 4.4 * tall + 5], 0.23);
  f.add({ lo: f.lo, hi: [11.4, 9.8, 6.4], d: (x, y, z) => { const q = Math.hypot(x / 10.4, y / 8.6) / rimR(Math.atan2(x, -y)); return -sm(-(Math.abs(z - lift(x, y)) - 0.46 + 0.12 * q) * 0.72, -(q - 1) * 6, 0.5); } });
  f.add(cone([0, 0, 0.2], [0, 0, 4.4 * tall], 4.4, 3.5), 0.7); f.add(ell([1.9, 2.8, 1.7], [1.75, 0.1, 5.5 * tall]), 0.8); f.add(ell([1.9, 2.8, 1.7], [-1.75, 0.1, 5.5 * tall]), 0.8);
  f.sub(cone([0, -4.4, 7.9 * tall], [0, 4.2, 7.7 * tall], 0.9, 0.8), 1.6); for (const o of [1, -1]) f.sub(ell([1.0, 1.3, 2.0], [o * 3.0, -3.1, 4.8 * tall]), 0.9);
  S.surface('hat', f, { tris, place, crease: 1.0, ao: 0.42, whole: true, colour: 1.1, skin, paint: (p, n, { cav, ridge }) => { const r = Math.hypot(p[0], p[1]); const under = n[2] < -0.25; return { m: 'hat', s: under ? 0.24 : 0.56 + 0.2 * n[2] - 0.5 * cav + 0.3 * (ridge - 0.3) - 0.1 * ss(7, 10, r) * (n[2] > 0 ? 0 : 1) }; } });
  const ring = Array.from({ length: 21 }, (_, i) => { const g = (i / 19) * Math.PI * 2; return place.p([Math.sin(g) * 4.62, -Math.cos(g) * 4.62, 1.15]); });
  S.sweep('hat band', { pts: ring, seg: 22, sides: 5, up: (t) => { const g = t * (20 / 19) * Math.PI * 2; return place.n([Math.sin(g), -Math.cos(g), 0.1]); }, caps: false, whole: true, ao: 0.2, width: () => 0.55 * k, thick: 0.22 * k, paint: ({ top }) => ({ m: 'band', s: 0.4 + 0.3 * top }), skin });
  return place;
}

/** Thin dark arms and big hands, four long fingers fanned out and down, the thumb up. */
export function arms(S, P, H, { k, r, inner, tone = 0.52, claw = null, tris = 900, base = 'body', curlIn = 0, long = 1.2 }) {
  for (const s of SIDES) {
    limb(S, s, { a: P.shoulder[s], b: P.elbow[s], c: P.wrist[s], r, m: 'limb', tone, tris: 420, base, inner, h: 0.26 });
    const F = [[[1.1, 2.0, 0], [2.5, 3.9, 0.3], [3.0, 5.6, -0.3]], [[0.4, 2.3, 0.1], [0.9, 4.7, 0.5], [1.0, 6.5, -0.2]], [[-0.5, 2.2, 0.1], [-1.1, 4.5, 0.4], [-1.5, 6.2, -0.3]], [[-1.3, 1.6, 0], [-2.7, 3.2, 0.2], [-3.5, 4.5, -0.5]], [[1.3, 0.5, 0], [2.8, 1.0, 0.1], [4.2, 1.2, -0.2]]].map((q) => q.map(([x, y, z], i) => [x, y, z - curlIn * i]));
    clawHand(S, s, { at: add(P.wrist[s], [0, 0, 0]), axes: H[s], k, palm: [1.6, 1.8, 0.8], wrist: mix(0.6, 0.7, 0.5), m: 'limb', tone: tone + 0.06, claw, clawS: 0.3, long, r: [0.56, 0.5, 0.5], bend: 2.0, tris, h: 0.17, fingers: F });
  }
}

export default { build, J, EYES };

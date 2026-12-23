// Leafcoon (Bug / Grass, the second of Mantleaf's line): Sproutgrub sewn up in its leaves, hung from a twig. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: an egg of leaf strips wound round and round, all rising to its left, each with a light lower hem over the dark of the next; pale twine tied
// criss-cross over them, with little stitched stars; a slanting dark slit near the top with two yellow eyes glowing in it, the left one bigger; pointed leaves
// that stick out of the wrapping: high on its right, low on its right, on its left, and two at the bottom; a forked brown twig on top with one leaf, the
// cocoon hanging from it by a knot of the same twine. The back is the same, without the slit.
// The stance is the game's: facing -Y, the twig level over its head, the lowest leaf just off the ground.
import { DEG, across, add, cross, dot, ell, field, mix, mul, sculpture, spline, spline1, ss, unit } from '../src/sculpt.mjs';
import { lashes } from './grubolt.mjs';
import { SIDES, snap } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { veinLeaf } from './snapling.mjs';
import { GREENS } from './sproutgrub.mjs';

const RAMPS = {
  leaf: GREENS.leaf,
  bark: [[0, '#241008'], [0.25, '#4c2812'], [0.5, '#7c4420'], [0.75, '#a4642e'], [1, '#d09858']],
  wood: [[0, '#8a5a2c'], [1, '#e8c088']],
  twine: [[0, '#5c3c10'], [0.3, '#a47828'], [0.55, '#dca846'], [0.8, '#f8cc6c'], [1, '#ffe6a4']],
  dark: [[0, '#040a08'], [0.5, '#0e1c14'], [1, '#2c4420']],
  eye: [[0, '#b0500a'], [0.35, '#e6820a'], [0.65, '#fbb414'], [1, '#ffe47c']],
};
const LIGHT = unit([-0.4, -0.45, 0.8]);

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

/** The egg: its radius from the bottom (z 4.4) to the neck (z 32.4). */
const EGG = [0.4, 4.0, 6.2, 7.5, 8.3, 8.7, 8.7, 8.5, 8.0, 7.0, 5.0, 2.0]; const Z0 = 4.4; const Z1 = 32.6;
const eggR = (z) => spline1(EGG, (z - Z0) / (Z1 - Z0));
const egg = { lo: [-9, -9, Z0], hi: [9, 9, Z1], d: (x, y, z) => { const c = Math.min(Z1, Math.max(Z0, z)); const q = 0.05; const sl = (eggR(Math.min(Z1, c + q)) - eggR(Math.max(Z0, c - q))) / (2 * q); return Math.max((Math.hypot(x, y) - eggR(c)) / Math.sqrt(1 + sl * sl), z - Z1, Z0 - z); } };
const eyeAt = (x, z, y, tilt) => { const Y = unit([-x * 0.05, 1, -0.06]); const z0 = across([0, 0, 1], Y); const x0 = cross(Y, z0); const c = Math.cos(tilt * DEG); const s = Math.sin(tilt * DEG); return { at: [x, y, z], axes: [add(mul(x0, c), mul(z0, -s)), Y, add(mul(z0, c), mul(x0, s))] }; };
export const EYES = { L: eyeAt(2.4, 24.2, -7.65, 14), R: eyeAt(-2.7, 21.9, -7.7, 12) };
const ER = { L: [1.75, 2.35], R: [1.5, 1.95] };
export const J = {
  twig: [0, 0, 36.0], cocoon: [0, 0, 33.4], belly: [0, 0, 16.0], eye: { L: EYES.L.at, R: EYES.R.at }, tail: [-0.8, -1.4, 6.6], tailB: [1.6, 0.4, 6.8],
  leaf: { L: [7.6, -2.4, 15.4], R: [-7.2, -2.6, 22.6], B: [-6.0, -4.0, 12.6] }, twigLeaf: [-5.2, -0.4, 35.6],
};
/** The lower half bends after the upper one. */
const coonW = (p) => { const k = ss(20, 9, p[2]); return [['cocoon', 1 - k], ['belly', k]]; };
const one = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const top = wrapping(S); string(S, top); eyes(S); leaves(S); twig(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

/** Leaf strips, from the lowest up: [height at the middle, slope, half its width, how it swerves round the slit]. */
const slit = (x, y) => ss(7.6, 2.4, Math.abs(x + 0.3)) * ss(0, -4, y);
const STRIPS = [
  [6.6, 0.16, 2.5], [9.6, 0.34, 2.6], [12.8, 0.44, 2.7], [16.0, 0.5, 2.7],
  [19.5, 0.45, 2.8, 'under'], [25.5, 0.38, 3.2, 'over'], [30.4, 0.16, 2.5],
];
function wrapping(S) {
  const f = field([-11, -11, 3], [11, 11, 34], 0.22); f.add(egg);
  const core = field(f.lo, f.hi, f.h); core.v.set(f.v); core.sub(ell([7.6, 2.6, 3.0], [0, -9.2, 23.0], [unit([1, 0, 0.3]), [0, 1, 0], unit([-0.3, 0, 1])]), 0.8);
  S.surface('core', core, { tris: 1200, crease: 1, ao: 0.4, error: 0.03, whole: true, skin: coonW, paint: (p, n, { cav }) => (p[1] < -2 && p[2] > 18.6 && p[2] < 28 ? { m: 'dark', s: 0.42 - 0.3 * cav } : { m: 'leaf', s: 0.3 }) });
  const top = field(f.lo, f.hi, f.h); top.v.set(core.v);
  STRIPS.forEach(([z0, sl, w, how], i) => {
    const mid = (x, y) => z0 + sl * x + 0.35 * Math.sin(Math.atan2(x, -y) * 2 + i * 1.7) + (how === 'under' ? -1.3 * slit(x, y) : how === 'over' ? 3.0 * slit(x, y) : 0);
    const v = (p) => (p[2] - mid(p[0], p[1])) * Math.cos(Math.atan(sl));
    const g = field(f.lo, f.hi, f.h); const [nx, ny, nz] = g.n; let o = 0; const by = (d) => 0.28 + 0.85 * ss(w, -w, d) ** 1.7 + 0.02 * i + (i === STRIPS.length - 1 ? 0.25 : 0);   // the lower hem stands out over the strip below
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, o++) {
      const e = f.v[o]; if (e > 2.5 || e < -2) { g.v[o] = e > 0 ? 8 : 1; continue; }
      const p = [g.lo[0] + x * g.h, g.lo[1] + y * g.h, g.lo[2] + z * g.h]; const d = v(p); const wob = 0.12 * Math.sin(Math.atan2(p[0], p[1]) * 9 + i * 2.1);
      const s = Math.abs(d) - w + wob;
      const q = e - by(d); const k = 0.3; const h = Math.max(k - Math.abs(q - s), 0) / k; g.v[o] = Math.max(q, s) + h * h * k * 0.25;
    }
    S.surface(`strip ${i}`, g, { tris: 620, crease: 0.6, ao: 0.5, colour: 0.9, error: 0.03, whole: true, skin: coonW, keep: (p) => f.at(...p) > 0.05, paint: (p, n) => { const d = v(p); const a = Math.atan2(p[0], -p[1]); const grain = 0.045 * Math.sin(d * 5 + 0.6 * Math.sin(a * 3 + i)); return { m: 'leaf', s: 0.53 + 0.06 * Math.sin(i * 2.3) + 0.24 * dot(n, LIGHT) + 0.22 * ss(-w + 0.8, -w + 0.35, d) - 0.36 * ss(w - 2.2, w - 0.4, d) + grain - 0.4 * ss(0.3, 0.05, f.at(...p)) }; } });
    for (let j = 0; j < top.v.length; j++) if (g.v[j] < 7) top.v[j] = Math.min(top.v[j], g.v[j]);
  });
  return top;
}

const rope = (S, name, pts, w, seg, skin, twist = 1.1, up = [0, 0, 1]) => S.sweep(name, { pts, seg, sides: 6, up, width: () => w, caps: true, ao: 0.4, paint: ({ a, t, n }) => ({ m: 'twine', s: 0.6 + 0.2 * Math.sin(a + t * seg * twist) + 0.16 * dot(n, LIGHT) }), skin });
/** Twine laid on the wrapping: whole turns, tilted one way and the other, with stitches where it was sewn. */
function string(S, top) {
  const lay = (x, y, z) => { const r = eggR(z) + 0.7; const l = Math.hypot(x, y) || 1; let q = snap(top, [(x / l) * r, (y / l) * r, z]); q = snap(top, q); return add(q, mul(top.grad(...q, 0.6), 0.1)); };
  const turn = (nm, z0, sl) => { const pts = Array.from({ length: 31 }, (_, i) => { const a = ((i - 0.5) / 29) * Math.PI * 2; const z = z0 + sl * Math.sin(a) * 8.4; return lay(Math.sin(a), -Math.cos(a), z); }); rope(S, nm, pts, 0.27, 62, coonW, 1.3, (t) => { const c = spline(pts, t); return unit([c[0], c[1], 0.01]); }); };
  turn('twine a', 28.3, 0.34); turn('twine b', 28.4, -0.36); turn('twine c', 17.4, 0.48); turn('twine d', 13.6, -0.42);
  const star = (nm, a, z, k = 1) => { const c = lay(Math.sin(a), -Math.cos(a), z); const n = unit([c[0], c[1], 0]); const x = cross([0, 0, 1], n); for (const [i, g] of [10, 72, 130].entries()) { const d = add(mul(x, Math.cos(g * DEG)), [0, 0, Math.sin(g * DEG)]); const e = (q) => add(snap(top, add(c, mul(d, q * k))), mul(n, 0.16 + 0.05 * i)); rope(S, `${nm} ${i}`, [e(-1.15), e(0), e(1.15)], 0.2, 5, coonW, 1.3, n); } };
  star('star a', -0.12, 16.9); star('star b', 0.62, 20.0); star('star c', -0.75, 26.4, 0.9); star('star d', 2.7, 18.9); star('star e', 3.7, 15.2); star('star f', 3.4, 27.8, 0.9);
  // the neck: turns of twine round the gathered top, and the loops over the twig
  for (const [i, [z, r]] of [[32.0, 2.3], [32.8, 2.05], [33.6, 2.0]].entries()) rope(S, `neck ${i}`, Array.from({ length: 12 }, (_, k) => { const a = ((k - 0.5) / 10) * Math.PI * 2 + i; return [Math.sin(a) * r, -Math.cos(a) * r, z + 0.12 * Math.sin(a + i)]; }), 0.46, 24, one('cocoon'), 1.2);
  const loop = (nm, x0, x1) => rope(S, nm, [[x0, -1.7, 33.2], [mix(x0, x1, 0.5), -1.9, 34.8], [x1, -1.7, 36.6], [x1 * 1.08, -0.2, 37.8], [x1, 1.5, 36.6], [mix(x0, x1, 0.5), 1.8, 34.8], [x0, 1.7, 33.2]], 0.42, 24, (p) => { const k = ss(33.4, 35.2, p[2]); return [['cocoon', 1 - k], ['twig', k]]; }, 1.2, (t) => [0, Math.cos(t * Math.PI) * -1, Math.sin(t * Math.PI)]);
  loop('loop a', 0.3, -2.0); loop('loop b', -0.3, 2.1); loop('loop c', -0.1, -0.2);
}

function eyes(S) {
  for (const s of SIDES) glassEye(S, `eye ${s}`, EYES[s], 1, { r: ER[s], depth: 0.55, k: 0.98, rim: { m: 'eye', s: 0.08, glow: 0.05 }, joint: `eye${s}`, layers: [{ at: [0, 0], r: [ER[s][0] * 0.84, ER[s][1] * 0.86], m: 'eye', s: 0.5, glow: 0.22 }, { at: [0, 0.1], r: [ER[s][0] * 0.42, ER[s][1] * 0.5], m: 'eye', s: 0.86, glow: 0.24 }] });
  if (process.env.LOOK) return;
  // the lines they shut to lie in the same dark, a little proud of it
  const plane = { at: (x, y) => -8.3 - y }; for (const s of SIDES) lashes(S, plane, { ...EYES[s], s }, ER[s], { w: 0.34, m: 'eye', s: 0.55, off: 0.05 });
}

function leaves(S) {
  const L = (nm, root, tip, W, face, bow, joint, tone = 0.05) => veinLeaf(S, nm, { root, tip, W, face: unit(face), bow, cup: 0.3, n: 5, wide: 0.4, thick: 0.2, tone, vein: -0.18, skin: one(joint) });
  L('leaf R', J.leaf.R, [-13.2, -4.6, 27.0], 1.9, [-0.2, -0.75, 0.7], [0.5, 0, 0.6], 'leafR'); L('leaf B', J.leaf.B, [-12.0, -6.4, 13.8], 1.8, [0, -0.6, 0.8], [0, 0, 0.7], 'leafB'); L('leaf L', J.leaf.L, [13.4, -4.6, 17.0], 1.8, [0, -0.6, 0.8], [0, 0, 0.7], 'leafL');
  L('tail leaf', [-0.6, -1.6, 7.8], [-1.6, -2.4, 0.15], 2.3, [0.1, -1, 0.1], [0, -0.7, 0], 'tail1', 0.1); L('tail leaf b', [1.8, 0.2, 7.6], [3.0, -0.2, 2.2], 2.0, [0.35, -0.8, 0.1], [0.3, -0.4, 0], 'tail2', -0.05); L('tail leaf c', [-0.4, 2.0, 7.6], [0.6, 3.0, 1.6], 2.1, [0, 1, 0.1], [0, 0.6, 0], 'tail2', 0);
}

function twig(S) {
  const bark = (nm, pts, r, seg) => S.sweep(nm, { pts, seg, sides: 10, up: [0, 0, 1], whole: true, ao: 0.45, width: (t) => spline1(r, t), bump: (t, a) => 0.07 * Math.sin(a * 4 + 3 * Math.sin(t * 9)), paint: ({ t, a, n }) => ({ m: 'bark', s: 0.5 + 0.24 * dot(n, LIGHT) + 0.12 * Math.sin(a * 4 + 3 * Math.sin(t * 9)) }), skin: one('twig') });
  bark('twig', [[-9.4, 0.6, 39.6], [-6.8, 0.2, 37.6], [-3.4, 0, 36.2], [0, 0, 36.0], [4.0, 0, 36.2], [7.4, 0.3, 37.2], [9.4, 0.6, 38.2]], [1.35, 1.3, 1.2, 1.2, 1.15, 1.0, 0.95], 30);
  bark('fork', [[4.0, 0, 36.2], [6.6, -0.5, 35.0], [9.4, -1.0, 33.6], [12.2, -1.4, 32.2]], [0.95, 0.95, 0.85, 0.7], 16);
  // cut ends: pale wood
  for (const [i, [c, d, r]] of [[[-9.4, 0.6, 39.6], [-0.78, 0.12, 0.6], 1.2], [[9.4, 0.6, 38.2], [0.9, 0.13, 0.42], 0.85], [[12.2, -1.4, 32.2], [0.88, -0.13, -0.45], 0.6]].entries()) { const n = unit(d); S.sweep(`cut ${i}`, { pts: [add(c, mul(n, 0.1)), add(c, mul(n, 0.42))], seg: 1, sides: 10, up: across([0, 0, 1], n), width: () => r, ao: 0.1, paint: ({ t, side }) => ({ m: 'wood', s: 0.6 + 0.2 * t - 0.1 * side }), skin: one('twig') }); }
  S.sweep('knob', { pts: [[-4.6, -0.2, 36.4], [-5.0, -0.6, 35.8], [-5.2, -0.8, 35.0]], seg: 4, sides: 6, up: [0, -1, 0], width: (t) => 0.7 - 0.45 * t, ao: 0.3, paint: ({ n }) => ({ m: 'bark', s: 0.45 + 0.2 * dot(n, LIGHT) }), skin: one('twigLeaf') });
  veinLeaf(S, 'twig leaf', { root: [-5.2, -0.8, 35.2], tip: [-10.6, -1.8, 30.6], W: 2.3, face: unit([0.2, -0.9, 0.3]), bow: [-0.8, 0, 0.5], cup: 0.25, n: 6, thick: 0.2, tone: 0.06, vein: -0.2, skin: one('twigLeaf') });
}

export default { build, J };

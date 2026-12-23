// The Stonewright (Petra Stonewright of Marrowdig): runs the mine, runs the gym, does not run. Thirty-eight, short, strong as a jack post,
// and she will tell you what she thinks of your footwork.
//
// Reads as: copper-red hair cropped at the sides, a thick short tail under an ochre headscarf knotted over her left ear, a miner's lamp with
// a crystal in it pushed up on a band; a sand-coloured quilted vest over a dark green shirt; the LEFT arm in leather, a guard of three plates
// on the shoulder and a gauntlet, raw crystals growing out of both; a tool belt with chisels, a folding rule and a mallet; knee pads, iron caps.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, DEG, SKIN, SIDES, across, add, cloth, cone, cross, dot, ell, field, lerp3, mix, mul, only, onto, person, plan, rbox, rng, sg, spline, ss, sub, unit } from './_human.mjs';
import { armholes, buckle, crystal, laces, settle, slab, sunLines } from './_rough.mjs';

export const P = plan({ legs: 0.9, torso: 1.02, arms: 0.99, wide: 1.26, hips: 1.18, limb: 1.24, head: 1.06, stance: 1.1, spread: 1.1 });
const U = (z) => P.hipZ + (z - 18.5) * P.torso;
/** Where the tail of hair is tied, where the scarf is knotted, where the mallet hangs: the rig needs them. */
export const TAIL = P.h([0, 5.2, -0.3]);
export const KNOT = P.h([4.25, 2.3, 1.5]);
export const MALLET = [-4.6, 2.5, U(18.3)];

export const RAMPS = {
  ...BASE, skin: SKIN.tan,
  hair: [[0, '#3a0c0a'], [0.25, '#7a2210'], [0.5, '#bc4416'], [0.75, '#ea7428'], [1, '#ffb468']],
  crop: [[0, '#2e0c0a'], [0.4, '#6a2214'], [0.75, '#9c3a1c'], [1, '#cc6430']],
  iris: [[0, '#120706'], [0.35, '#40200f'], [0.7, '#7e4a22'], [1, '#d09a5c']],
  eyeW: [[0, '#a08c98'], [0.5, '#e8dfe0'], [1, '#fffaf4']],
  dust: [[0, '#b08058'], [0.5, '#e8c494'], [1, '#fff0d0']],
  print: [[0, '#b08058'], [0.5, '#e8c494'], [1, '#fff0d0']],
  vest: [[0, '#5e3018'], [0.28, '#96592c'], [0.55, '#cc8a4a'], [0.8, '#eab274'], [1, '#ffdcaa']],
  quilt: [[0, '#4a2210'], [0.5, '#8a4c24'], [1, '#c0844a']],
  shirt: [[0, '#0a2418'], [0.3, '#12452c'], [0.55, '#1f6a40'], [0.8, '#3c9258'], [1, '#84c890']],
  scarf: [[0, '#6a2206'], [0.28, '#a4420a'], [0.55, '#dc7410'], [0.8, '#f89a2c'], [1, '#ffc878']],
  trouser: [[0, '#1f1212'], [0.3, '#472c28'], [0.55, '#724c40'], [0.8, '#9e7462'], [1, '#d0a890']],
  hide: [[0, '#2c120c'], [0.3, '#5e2c18'], [0.55, '#8e4c28'], [0.8, '#ba7442'], [1, '#e8aa74']],
  boot: [[0, '#1e1210'], [0.3, '#4a2c22'], [0.6, '#7a5040'], [1, '#bc927a']],
  iron: [[0, '#1c1a20'], [0.35, '#47444c'], [0.65, '#7c787e'], [0.85, '#b2acae'], [1, '#e8e2de']],
  wood: [[0, '#4a2410'], [0.45, '#a0602c'], [0.8, '#d89a56'], [1, '#ffd296']],
  rule: [[0, '#9a4a08'], [0.5, '#f2a41c'], [1, '#ffe08a']],
  thread: [[0, '#8a5a36'], [0.5, '#e4b880'], [1, '#fff0cc']],
  crystal: [[0, '#06404e'], [0.35, '#0c8aa0'], [0.65, '#2cc8d8'], [0.85, '#86f0f0'], [1, '#e4fffb']],
  copper: [[0, '#4a1f16'], [0.4, '#a4532c'], [0.7, '#db8c4e'], [1, '#ffd3a0']],
  gem: [[0, '#0f4a5a'], [0.5, '#2fa8b8'], [0.8, '#7be4e0'], [1, '#e8fffb']],
  gem2: [[0, '#5a2408'], [0.5, '#d0701c'], [0.8, '#ffb450'], [1, '#fff0c0']],
};

export function make({ ramps = {} } = {}) {
  const RR = { ...RAMPS, ...ramps };
  const S = sculpture(RR); const T = person(S, P, RR); const { J } = P; const R = rng(41); const j = (a) => (R() * 2 - 1) * a;
  const trunk = T.near(['root', 'chest']); const hz = P.hipZ;
  face(T, P, S, j);
  headwear(T, P, S, j);

  // ---- the shirt: heavy, dark green, rolled over the elbow
  const sd = {}; const se = {}; const fd = {};
  for (const s of SIDES) { sd[s] = unit(sub(J.elbow[s], J.shoulder[s])); fd[s] = unit(sub(J.wrist[s], J.elbow[s])); se[s] = add(J.elbow[s], mul(sd[s], -0.5)); }
  T.garment('neck skin', { lo: [-3.6, -3, U(25)], hi: [3.6, 2.8, U(30.4)], h: 0.24, tris: 120, m: 'skin', skin: T.near(['chest', 'neck']), add: [[ell([3.1, 1.95, 2.2], [0, 0.05, U(26.5)]), 0], [cone([0, 0.35, U(27)], [0, 0.3, U(30.2)], 1.65, 1.42), 0.9]], paint: (p, n, { cav }) => ({ m: 'skin', s: 0.68 - 0.7 * cav + 0.1 * n[2] }) });
  const armCut = (x, y, z) => { const s = x > 0 ? 'L' : 'R'; return Math.min(dot(sub([x, y, z], se[s]), sd[s]), Math.abs(x) - 5.0); };
  T.garment('shirt', { lo: [-10, -3.8, U(24)], hi: [10, 4, U(30.2)], h: 0.22, tris: 420, whole: true, m: 'shirt', crease: 1.1, skin: T.near(['chest', 'neck']),
    add: [[ell([3.9, 2.45, 3.0], [0, 0.15, U(25.7)]), 0], [cone([-3.9, 0.35, P.shZ - 0.5], [3.9, 0.35, P.shZ - 0.5], 1.45), 1.4], [cone([0, 0.4, U(27.8)], [0, 0.4, U(29.6)], 1.9, 1.8), 0.8]], cut: (x, y, z) => Math.max(U(24.4) - z, z - U(28.5) - 0.25 * y, Math.min(1.1 * ss(U(27.0), U(28.9), z) + 0.05 - Math.abs(x), -0.5 - y, U(27.0) - z < 0 ? 9 : -9)), paint: cloth('shirt', { s: 0.6 }) });
  for (const s of SIDES) { const o = sg(s);
    T.garment(`sleeve ${s}`, { lo: [Math.min(o * 2.8, o * 9.6), -2.8, U(20.4)], hi: [Math.max(o * 2.8, o * 9.6), 3.6, U(29.8)], h: 0.2, tris: 420, whole: true, m: 'shirt', crease: 1.1, skin: T.near(['chest', `arm${s}`], 2),
      add: [[ell([1.6, 1.66, 1.6], add(J.shoulder[s], [-o * 0.1, 0, -0.72])), 0], [cone(add(J.shoulder[s], [o * 0.4, 0.1, -1.6]), add(J.elbow[s], mul(sd[s], 0.4)), 1.62, 1.78), 1.0]],
      folds: (x, y, z) => 0.13 * Math.sin(z * 2.7 + x * 1.4 + y * 1.3), cut: armCut, paint: cloth('shirt', { s: 0.6 }) });
    T.cuff(`roll ${s}`, add(se[s], mul(sd[s], o > 0 ? -0.55 : -0.25)), sd[s], 1.86, { w: o > 0 ? 0.5 : 0.72, t: 0.32, m: 'shirt', s: 0.74, n: 14, sides: 6, skin: T.near([`arm${s}`]) }); }
  T.garment('collar', { lo: [-4.2, -4, U(27)], hi: [4.2, 4, U(31)], h: 0.2, tris: 260, whole: true, m: 'shirt', hollow: 0.38, skin: T.near(['chest', 'neck']), add: [[cone([0, 0.45, U(27.3)], [0, 0.35, U(30.6)], 2.8, 2.3), 0]],
    cut: (x, y, z) => { const a = Math.abs(Math.atan2(x, -(y - 0.4))); return Math.max(U(28.2) - 0.5 * ss(1.4, 0.45, a) - z, z - U(29.7) - 0.12 * y, Math.min(0.8 + 0.5 * (z - U(28.4)) - Math.abs(x), -0.4 - y)); }, paint: cloth('shirt', { s: 0.76, cav: 0.5 }) });

  // ---- the vest: quilted, sand, closed to the breastbone
  const hole = (z) => 4.75 - 0.35 * ss(U(27.4), U(24.8), z) + 0.4 * ss(U(24.6), U(22), z);
  const vM = { lo: [-6, -4.6, U(17.6)], hi: [6, 4.4, U(30.2)] };
  const vA = [[ell([3.5, 2.65, 3.6], [0, 0.15, U(20.8)]), 0], [ell([4.3, 2.75, 3.2], [0, 0.15, U(25.4)]), 2], [ell([1.7, 1.2, 1.5], [1.55, -1.35, U(25.0)]), 1.3], [ell([1.7, 1.2, 1.5], [-1.55, -1.35, U(25.0)]), 1.3], [cone([-4.0, 0.35, P.shZ - 0.35], [4.0, 0.35, P.shZ - 0.3], 1.76), 1.4], [cone([0, 0.5, U(27.8)], [0, 0.45, U(29.2)], 2.5, 2.4), 0.8]];
  const neck = (z) => 0.12 + 1.75 * ss(U(26.0), U(28.7), z);
  const hem = (x, y) => U(19.3) + 0.12 * y;
  const vf0 = T.garment('vest0', { ...vM, h: 0.2, build: false, add: vA });
  const vf = T.garment('vest', { ...vM, h: 0.2, tris: 1300, whole: true, m: 'vest', hollow: 0.55, crease: 1.1, skin: T.near(['root', 'chest', 'neck']), add: vA,
    cut: (x, y, z) => Math.max(hem(x, y) - z, Math.min(2.55 - Math.hypot(x, y - 0.45), z - U(27.3) - 1.5 * ss(0.4, 2.2, y)), Math.min(neck(z) - Math.abs(x), -0.4 - y, z - U(25.8)), Math.abs(x) - hole(z)), paint: cloth('vest', { s: 0.6, ridge: 0.5 }) });
  armholes(S, vf0, hole, { z: U(25.7), skin: trunk, m: 'hide', s: 0.5, r: 0.3 });
  // the quilting: a lattice of stitched furrows, front and back
  for (const dir of [-1, 1]) for (const lean of [1, -1]) for (let i = -5; i <= 5; i++) {
    const pts = []; for (let q = 0; q <= 14; q++) { const z = mix(U(19.7), U(27.9), q / 14); const x = i * 1.6 + lean * (z - U(23.6)) * 0.62; if (Math.abs(x) > hole(z) - 0.34 || (dir < 0 && (Math.abs(x) < neck(z) + 0.5 || z > U(27.6)))) { if (pts.length > 2) break; pts.length = 0; continue; } pts.push(settle(vf0, [x, dir * 2.4, z])); }
    if (pts.length > 2) T.line(`quilt ${dir}${lean}${i}`, vf0, pts, { w: 0.075, m: 'quilt', s: 0.42, seg: Math.max(3, Math.round(pts.length * 0.75)), lift: 0.11, skin: trunk, ao: 0.2 });
  }
  T.ring('hem', vf0, { z: (a) => hem(0, -Math.cos(a * DEG) * 2.7) + 0.25, n: 24, w: 0.32, t: 0.17, off: 0.02, m: 'shirt', s: 0.5, sides: 5, skin: trunk });
  // the front: a green placket with brass snaps, the open collar edged
  const on = (x, z, off = 0) => onto(vf0, [x, -9, z], [0, 1, 0], off);
  T.strap('placket', vf0, [19.7, 21.5, 23.3, 25, 26.2].map((z) => on(0, U(z))), { w: 0.52, t: 0.15, off: 0.05, m: 'vest', s: 0.72, seg: 9, sides: 5, skin: trunk });
  for (const z of [20.9, 22.5, 24.1, 25.7]) T.ball(`snap ${z}`, on(0, U(z), 0.18), 0.27, { m: 'brass', flat: 0.5, seg: 7, rings: 3, skin: trunk });
  for (const o of [1, -1]) T.strap(`neck edge ${o}`, vf0, [26.0, 26.9, 27.8, 28.6].map((z) => settle(vf0, [o * (neck(U(z)) + 0.12), -2.4, U(z)])), { w: 0.25, t: 0.16, off: 0.02, m: 'shirt', s: 0.5, seg: 7, sides: 5, dense: 8, skin: trunk });
  // the mark of Marrowdig on the back: a cut stone in green felt, its heart a sliver of the real thing
  { const c = [0, U(21.95)]; const gem = (k) => (x, y, z) => { const a = Math.abs(x) / k; const b = (z - c[1]) / k; return Math.max(b - 1.35, a + (b > 0 ? 0.75 * b : -0.82 * b * 1.15) - 1.9, 0.5 - y) * 0.75 * k; };
    T.panel('mark', vf0, { lo: [-2.6, 0.4, c[1] - 2.8], hi: [2.6, 4.4, c[1] + 2.2], th: 0.2, tris: 130, m: 'shirt', skin: trunk, cut: gem(1), paint: cloth('shirt', { s: 0.62 }) });
    T.panel('mark heart', vf0, { lo: [-2, 0.4, c[1] - 2], hi: [2, 4.6, c[1] + 1.6], th: 0.34, tris: 70, m: 'crystal', skin: trunk, cut: gem(0.52), paint: (p) => ({ m: 'crystal', s: 0.5 + 0.18 * Math.sin(p[0] * 3 + p[2] * 2), glow: 0.15 }) }); }

  // ---- the right arm: bare, brown, a cloth round the wrist
  { const s = 'R'; const E = J.elbow.R; const W = J.wrist.R; const d = fd.R;
    T.garment('forearm R', { lo: [-10, -3, U(14.4)], hi: [-5, 3.2, U(24)], h: 0.19, tris: 260, whole: true, m: 'skin', ao: 0.4, skin: T.near(['armR', 'foreR']), add: [[cone(add(E, mul(sd.R, -1.6)), E, 1.2, 1.14), 0], [cone(E, W, 1.12, 0.8), 0.4], [ell([1.24, 1.25, 1.75], add(E, mul(sub(W, E), 0.27))), 0.5]], paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.74 - 0.6 * cav + 0.12 * (ridge - 0.3) + 0.06 * n[2] }) });
    T.hand(s, { size: 1.12, tris: 460, wristR: 0.74, curl: [0.5, 0.56, 0.62, 0.66], thumb: 0.5 });
    for (const [i, t] of [0.72, 0.82, 0.92].entries()) T.cuff(`wrap ${i}`, lerp3(E, W, t), add(d, [0.12 * (i % 2 ? 1 : -1), 0.12, 0]), 0.98 - i * 0.04, { w: 0.4, t: 0.16, m: 'scarf', s: 0.52 + 0.06 * (i % 2), n: 11, sides: 5, skin: only('foreR') }); }

  leftArm(T, P, S, { sd: sd.L, fd: fd.L, trunk, vf0, on });

  // ---- trousers: thick canvas, a seam down the side, pads on the knees
  const tf = T.garment('trousers', { lo: [-6.8, -4, 5.4], hi: [6.8, 4, U(21)], h: 0.22, tris: 950, whole: true, m: 'trouser', crease: 1.1,
    add: [[ell([3.75, 2.55, 2.3], [0, 0.15, hz + 0.5]), 0], ...SIDES.map((s) => [cone(J.hip[s], add(J.knee[s], [0, 0, 0.6]), 2.15, 1.92), 1.0]), ...SIDES.map((s) => [cone(J.knee[s], add(J.knee[s], [sg(s) * 0.1, 0.3, -3.2]), 1.85, 1.95), 0.8])],
    folds: (x, y, z) => { const a = Math.abs(x); return 0.17 * ss(10.5, 7.5, z) * Math.sin(z * 2.8 + Math.sin(a * 1.8 + y) * 1.5) + 0.1 * ss(10, 14, z) * Math.sin(z * 1.8 + a * 2.2 + y * 1.2); }, cut: (x, y, z) => 6.1 - z, paint: cloth('trouser', { s: 0.6, cav: 0.9 }) });
  for (const s of SIDES) { const k0 = J.knee[s]; const sk = T.near([`leg${s}`, `shin${s}`]);
    T.panel(`knee ${s}`, tf, { lo: [k0[0] - 2.4, -5, k0[2] - 2.8], hi: [k0[0] + 2.4, 0.2, k0[2] + 2.6], th: (x, y, z) => 0.3 + 0.3 * Math.max(0, 1 - Math.hypot((x - k0[0]) / 1.5, (z - k0[2]) / 1.7)), tris: 180, m: 'hide', skin: sk, cut: (x, y, z) => Math.max(Math.abs(x - k0[0]) + 0.35 * Math.max(0, Math.abs(z - k0[2]) - 0.7) - 1.5, Math.abs(z - k0[2]) - 1.65, y + 0.3), paint: cloth('hide', { s: 0.66, ridge: 0.7 }) });
    for (const q of [1, -1]) T.ring(`knee strap ${s}${q}`, tf, { c: [k0[0], 0], R: 3.4, z: k0[2] + q * 0.95, from: 38, to: 322, n: 13, w: 0.22, t: 0.13, off: 0.04, m: 'hide', s: 0.4, sides: 5, skin: sk });
    T.ball(`knee stud ${s}`, settle(tf, [k0[0], -3, k0[2]], 0.62), 0.42, { m: 'iron', s: 0.62, flat: 0.5, seg: 8, rings: 4, skin: sk }); }

  // ---- boots: iron over the toes, a turned cuff
  for (const s of SIDES) {
    const b = T.boot(s, { top: 6.3, r: 1.86, r0: 1.55, toe: 1.24, wide: 1.28, len: 1.04, tris: 420, turn: 11, soleH: 0.7, soleOut: 0.24, folds: (x, y, z) => 0.07 * ss(1.8, 3, z) * ss(6, 4.4, z) * Math.sin(z * 3.8 + y), paint: cloth('boot', { s: 0.56, ridge: 0.6 }) });
    T.panel(`toe cap ${s}`, b.f, { lo: [-2.9, -5, 0], hi: [2.9, -1, 3.4], place: b.place, th: 0.22, tris: 180, m: 'iron', skin: only(`foot${s}`), cut: (x, y, z) => Math.max(y + 2.35 - 0.1 * x * x, 0.45 - z), paint: (p, n, { ridge }) => ({ m: 'iron', s: 0.56 + 0.3 * n[2] + 0.3 * (ridge - 0.3) }) });
    T.cuff(`boot cuff ${s}`, b.place.p([0, 0.1, 6.1]), [0, 0, 1], 1.95, { w: 0.55, t: 0.28, m: 'hide', s: 0.62, n: 15, sides: 6, skin: only(`shin${s}`) });
    laces(T, b, s, { rows: 3, z0: 2.75, m: 'scarf', wide: 0.7, front: (z) => [-1.62, -1.5, -1.55][Math.round((z - 2.75) / 0.85)] });
  }

  toolBelt(T, P, S);
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}

// ---- the face: square, a nose that met a prop once, dust she has not noticed ---------------------------------------------------------
function face(T, P, S, j) {
  const { h, k } = P;
  T.head({ jaw: 1.07, chin: 1.12, cheek: 1.12, nose: 1.0, noseW: 1.25, blush: 0.8, brow: 0.15, neckR: 1.42, tris: 1400 });
  // the bump of the break, set over to one side
  const N = field(h([-1.1, -6.2, -2.4]), h([1.2, -3, 0.9]), 0.12 * k); N.add(T.hc([-0.08, -3.3, 0.55], [0.13, -3.86, -0.4], 0.44, 0.46), 0).add(T.hc([0.13, -3.86, -0.4], [-0.02, -4.12, -1.25], 0.46, 0.42), 0.4).add(T.he([0.5, 0.44, 0.38], [-0.03, -4.36, -1.42]), 0.35);
  S.surface('nose', N, { tris: 170, skin: only('head'), ao: 0.1, crease: 0.5, paint: (p, n) => { const q = mul(sub(p, P.C), 1 / k); return { m: 'skin', s: 0.8 + 0.1 * n[2] - 0.16 * Math.exp(-(((q[2] + 1.3) / 0.5) ** 2)) - 0.12 * ss(0.4, 0.9, Math.abs(n[0])) }; } });
  T.strip('nose scar', { joint: 'head', lift: 0.36 * k, m: 'skin', s: 0.42, n: 3, edge: (t) => { const x = mix(-0.2, 0.4, t); const z = -0.5 + 0.22 * t; const w = 0.045 * Math.sin(Math.PI * t) + 0.004; return [[x, z - w], [x, z + w]]; } });
  T.eye('L', { w: 1.1, h: 1.06, z: -0.42, tilt: 0.17, lid: 0.1, lash: 0.26, wing: 0.34, irisR: [0.74, 0.9], pupil: 0.95, shut: true });
  T.eye('R', { w: 1.1, h: 1.06, z: -0.42, tilt: 0.17, lid: 0.22, lash: 0.27, wing: 0.34, irisR: [0.74, 0.9], pupil: 0.95, shut: true });
  T.brow('L', { z: 1.44, from: 0.76, tilt: 0.14, arch: 0.32, w: 0.25, m: 'crop', tone: 0.36 }); T.brow('R', { z: 0.98, from: 0.72, tilt: 0.16, arch: 0.14, w: 0.25, m: 'crop', tone: 0.36 });
  for (const s of SIDES) sunLines(T, k, s, { deep: 0.55, x: 3.12, z: -0.7 });
  // the mouth: set, one corner giving her away
  const G = { w: 0.98, z: -2.72, curve: 0.06, skew: 0.15 }; const g = (x) => G.z + G.curve * (x / G.w) ** 2 + G.skew * (x / G.w);
  T.strip('lip up', { joint: 'mouth', lift: 0.05 * k, m: 'lip', s: 0.6, n: 10, puff: 0.03, edge: (t) => { const x = mix(-G.w * 0.86, G.w * 0.86, t); return [[x, g(x)], [x, g(x) + Math.sin(Math.PI * t) ** 0.7 * (0.2 - 0.06 * Math.exp(-((x / 0.2) ** 2)))]]; } });
  T.strip('lip low', { joint: 'mouth', lift: 0.05 * k, m: 'lip', s: 0.8, n: 10, puff: 0.05, edge: (t) => { const x = mix(-G.w * 0.76, G.w * 0.76, t); return [[x, g(x) - 0.25 * Math.sin(Math.PI * t)], [x, g(x)]]; } });
  T.mouth({ kind: 'smile', ...G, th: 0.085, lower: false });
  T.strip('dimple', { joint: 'head', lift: 0.035 * k, m: 'skin', s: 0.38, n: 5, edge: (t) => { const x = 1.3 + 0.16 * Math.sin(Math.PI * t); const z = mix(-2.2, -2.85, t); const w = 0.055 * Math.sin(Math.PI * t) + 0.004; return [[x - w, z], [x + w, z]]; } });
  // stone dust: the print of two fingers on her right cheek, a dab on the chin
  for (const [i, [x0, z0, x1, z1, q]] of [[-3.35, -1.25, -1.95, -1.95, 0.2], [-3.2, -1.95, -2.3, -2.45, 0.14], [0.5, -3.55, 1.1, -3.4, 0.13]].entries()) T.strip(`dust ${i}`, { joint: 'head', lift: 0.03 * k, m: 'dust', s: 0.55, n: 7, edge: (t) => { const x = mix(x0, x1, t); const z = mix(z0, z1, t); const e = q * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) ** 0.6 * (1 + 0.25 * Math.sin(t * 9 + i)); return [[x - e * 0.4, z - e], [x + e * 0.4, z + e]]; } });
  for (const s of SIDES) T.ball(`ear stud ${s}`, h([sg(s) * 4.25, -0.25, -1.75]), 0.27, { m: 'crystal', s: 0.6, glow: 0.2, seg: 6, rings: 4, skin: only('head') });

  // cropped at the sides: a thin cap, short strokes combed back over the ears
  T.scalp({ front: 2.9, temple: 0.05, nape: -3.1, th: 0.14, tris: 460, m: 'crop', paint: (p, n) => { const q = mul(sub(p, P.C), 1 / k); return { m: 'crop', s: 0.5 + 0.1 * n[2] + 0.08 * Math.sin(q[2] * 7 + q[1] * 2.5) }; } });
  for (const s of SIDES) { const o = sg(s); for (const [i, [a, e]] of [[58, 8], [72, 14], [86, 10], [100, 4], [74, 0], [116, -6], [104, -14], [128, -18]].entries()) T.lock(`crop ${s}${i}`, { path: [[o * a, e, 0.08], [o * (a + 12), e - 3, 0.24], [o * (a + 25), e - 7, 0.1]], W: 0.62, T: 0.3, seg: 4, sides: 5, m: 'crop', base: 0.46, end: 0.62, shine: 0.14, full: 0.45, tone: j(0.05) }); }
  // what falls out in front of the scarf: a short thick wave thrown to her right
  for (const [i, [a0, a, z, b, W, l]] of [[34, 42, 9, 56, 0.72, 0.8], [26, 12, 12, -6, 0.95, 1.0], [14, -8, 9, -28, 1.05, 1.2], [-4, -28, 8, -47, 1.0, 1.1], [-24, -46, 6, -60, 0.8, 0.8]].entries()) T.lock(`wave ${i}`, { path: [[a0, 41, 0.0], [mix(a0, a, 0.45), 32, l * 0.8], [a, 21, l], [b, z, 0.45]], W, full: 0.42, tip: 1.8, seg: 9, sides: 6, tone: 0.03 + j(0.04) });
  // the tail: five thick locks out of one band, blunt, curling up at the ends
  const loc = mul(sub(TAIL, P.C), 1 / k); const jt = (p, { t }) => { const e = ss(0.1, 0.55, t); return [['tail', 1 - 0.6 * e], ['tail2', 0.6 * e]]; };
  for (const [i, [x, y, z, W]] of [[0.2, 3.5, -4.0, 1.4], [1.5, 2.7, -3.0, 1.05], [-1.35, 2.9, -4.4, 1.15], [0.95, 1.8, -5.4, 1.2], [-0.6, 1.9, -5.0, 1.0], [-0.3, 3.3, -2.0, 1.0], [1.9, 2.0, -1.9, 0.75]].entries()) {
    const p = (a, b, c) => ({ p: add(loc, [a, b, c]) }); const up = i === 5 ? 0.55 : 0;
    T.lock(`tail ${i}`, { path: [p(x * 0.15, -0.3, 0.1), p(x * 0.7, y * 0.55, 0.45 + up), p(x * 1.05, y, z * 0.45 + up), p(x * 1.0, y * 0.92, z * 0.85), p(x * 1.25, y * 1.15 + 0.4, z)], W, T: 0.42, seg: 9, sides: 6, skin: jt, base: 0.36, end: 0.7, full: 0.4, tip: 1.9, root: 0.5, tone: j(0.05) });
  }
}

// ---- the headscarf, the band, the lamp ----------------------------------------------------------------------------------------------
function headwear(T, P, S, j) {
  const { h, k } = P; const loc = (p) => mul(sub(p, P.C), 1 / k); const sk = only('head');
  const line = (y, x) => mix(3.35, 0.55, ss(-4.4, 4.8, y)) - 0.05 * x;
  const kd = loc(KNOT); const lo = h([-5.6, -5.6, -0.4]); const hi = h([5.8, 6.4, 6.6]);
  const F = field(lo, hi, 0.2 * k); F.add(T.he([4.62, 5.02, 4.95], [0, 0.55, 0.72]), 0);
  // folds that run together into the knot
  F.warp(lo, hi, (x, y, z) => { const q = loc([x, y, z]); const v = sub(q, kd); const r = Math.hypot(...v); return 0.15 * ss(8.5, 1.5, r) * Math.sin(Math.atan2(v[2], v[1]) * 9) + 0.06 * Math.sin(q[1] * 2 + q[0]); });
  const [nx, ny, nz] = F.n; let i = 0; for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++, i++) { const q = loc([lo[0] + a * F.h, lo[1] + b * F.h, lo[2] + c * F.h]); F.v[i] = Math.max(F.v[i], (line(q[1], q[0]) - q[2]) * k * 0.95); }
  S.surface('scarf', F, { tris: 620, skin: sk, ao: 0.4, crease: 0.9, paint: cloth('scarf', { s: 0.62, cav: 0.9, ridge: 0.5 }) });
  // the pull of the knot, and a print of small pale stones
  const cl = (y, z, x = 0) => { const d = unit([x, y - 0.55, z - 0.72]); let q = h(add([0, 0.55, 0.72], mul(d, 7.4))); for (let s2 = 0; s2 < 60 && F.at(...q) > 0.02; s2++) q = add(q, mul(d, -Math.max(0.02, F.at(...q) * 0.8))); return q; };
  for (const [n, to] of [[-3.6, 4.4, 1.5], [-2.4, 5.2, 0.2], [-0.6, 5.6, -1.4], [1.6, 5.4, -2.2], [3.6, 4.4, -2.2], [5.2, 2.8, -1.6]].entries()) { const p = [0.1, 0.3, 0.55, 0.8, 1].map((t) => { const q = lerp3([4.1, 2.2, 2.0], [to[2], to[0], to[1]], t); return cl(q[1], q[2] + 0.9 * Math.sin(Math.PI * t), q[0]); }); T.line(`fold ${n}`, F, p, { w: (t) => 0.02 + 0.17 * (1 - t), m: 'scarf', s: 0.2, seg: 8, lift: 0.07, skin: sk, ao: 0.1 }); }
  for (let n = 0; n < 34; n++) { const y = 1 - (n + 0.5) / 34 * 1.0; const a = n * 2.399963; const r = Math.sqrt(1 - y * y); const q = loc(cl(0.55 + 7 * r * Math.cos(a), 0.72 + 7 * y, 7 * r * Math.sin(a))); if (q[2] < line(q[1], q[0]) + 0.9 || (q[1] < -1.6 && Math.abs(q[0]) < 2.4 && q[2] < 5.4)) continue; const p = h(q); const N = F.grad(...p, 0.4); T.ball(`print ${n}`, add(p, mul(N, 0.02)), 0.3 * k, { out: N, flat: 0.12, m: 'print', s: 0.62, seg: 5, rings: 2, ao: 0.1, skin: sk }); }
  // its rolled edge
  const ringP = (el, off) => Array.from({ length: 27 }, (_, q) => { const a = ((q - 1) / 24) * Math.PI * 2; const d = [Math.sin(a), -Math.cos(a), 0]; const r = 1 / Math.hypot(d[0] / 4.62, d[1] / 5.02); const y = 0.55 + d[1] * r; const z = el(y, d[0] * r); const f = Math.sqrt(Math.max(0.05, 1 - ((z - 0.72) / 4.95) ** 2)); return h([d[0] * (r * f + off), 0.55 + d[1] * (r * f + off), z]); });
  const upR = (pts) => (u) => unit(sub(spline(pts, u), h([0, 0.55, 1.2])));
  { const pts = ringP((y, x) => line(y, x) + 0.18, 0.0); S.sweep('scarf edge', { pts, seg: 26, sides: 6, caps: false, round: 0.8, ao: 0.3, skin: sk, up: upR(pts), width: (t) => 0.44 * k * (1 + 0.12 * Math.sin(t * 40)), thick: 0.3 * k, paint: ({ top, side, t }) => ({ m: 'scarf', s: 0.66 + 0.16 * top - 0.18 * Math.abs(side) ** 3 + 0.05 * Math.sin(t * 40) }) }); }
  // the knot over her left ear, two ends with a life of their own
  T.ball('knot', KNOT, 1.05 * k, { out: [0.9, 0.42, 0.1], flat: 0.75, m: 'scarf', s: 0.6, seg: 9, rings: 6, skin: sk });
  for (const [n, pts, W] of [['a', [[0.1, 0, 0.2], [1.5, 0.6, 1.0], [3.0, 1.3, 1.0], [4.3, 2.2, 0.1]], 1.05], ['b', [[0.1, 0.1, -0.2], [1.2, 0.9, -0.9], [1.9, 1.7, -2.5], [2.4, 2.8, -4.1]], 1.15]]) {
    const q = pts.map((p) => add(KNOT, mul(p, k))); const up = unit([0.25, -0.75, 0.6]); S.sweep(`scarf end ${n}`, { pts: q, seg: 8, sides: 8, round: 0.45, up: () => up, ao: 0.35, whole: true, skin: (p, { t }) => { const e = ss(0.05, 0.4, t); return [['head', 1 - e], ['knot', e]]; }, width: (t) => W * (0.38 + 0.72 * ss(0, 0.75, t)) * (t > 0.99 ? 0.8 : 1), thick: 0.3, bump: (t, a) => 0.06 * Math.sin(a * 4 + t * 8), paint: ({ top, side, t }) => ({ m: 'scarf', s: 0.62 + 0.12 * top + 0.12 * Math.sin(side * 5 + t * 3) - 0.12 * (t < 0.15 ? 1 : 0) }) }); }

  // the band and the lamp: brass, with a crystal instead of a flame
  { const pts = ringP((y) => 4.2 - 0.27 * (y + 4), 0.2); S.sweep('lamp band', { pts, seg: 26, sides: 5, caps: false, round: 0.6, ao: 0.3, skin: sk, up: upR(pts), width: () => 0.42 * k, thick: 0.15 * k, paint: ({ top, side }) => ({ m: 'boot', s: 0.56 + 0.14 * top - 0.2 * Math.abs(side) ** 3 }) }); }
  const out = unit([-0.12, -0.86, 0.5]); const at = h([-0.45, -3.95, 4.75]); const on = (d) => add(at, mul(out, d * k));
  T.cuff('lamp plate', on(-0.1), out, 1.3 * k, { w: 0.24, t: 0.5, m: 'boot', s: 0.5, n: 14, sides: 4, fwd: [0, 0, 1], skin: sk });
  T.ball('lamp back', on(0.2), 1.2 * k, { out, flat: 0.8, m: 'brass', s: 0.52, seg: 13, rings: 6, skin: sk });
  T.cuff('lamp drum', on(0.75), out, 1.22 * k, { w: 0.5, t: 0.24, m: 'brass', s: 0.56, n: 16, sides: 5, fwd: [0, 0, 1], skin: sk });
  T.cuff('lamp rim', on(1.25), out, 1.3 * k, { w: 0.2, t: 0.28, m: 'brass', s: 0.74, n: 16, sides: 5, fwd: [0, 0, 1], skin: sk });
  T.ball('lamp glass', on(1.0), 1.1 * k, { out, flat: 0.45, seg: 14, rings: 6, skin: sk, ao: 0, paint: (q) => { const r = Math.hypot(q[0], q[1]); return { m: 'crystal', s: r > 0.8 ? 0.35 : r > 0.45 ? 0.6 : 0.85, glow: r > 0.8 ? 0.2 : 0.42 }; } });
  for (const o of [1, -1]) { const X = unit(cross(out, [0, 0, 1])); T.ball(`lamp hinge ${o}`, add(on(0.7), mul(X, o * 1.42 * k)), 0.3 * k, { m: 'iron', s: 0.6, out: mul(X, o), flat: 0.7, seg: 6, rings: 4, skin: sk }); } void j;
}

// ---- her left arm: the one that holds the rock back ---------------------------------------------------------------------------------
function leftArm(T, P, S, { sd: u, fd: d, trunk, vf0, on }) {
  const { J } = P; const E = J.elbow.L; const W = J.wrist.L; const Sh = J.shoulder.L; const fore = only('foreL'); const arm = only('armL');
  const frame = (z) => { const f = across([0, -1, 0], z); const c = cross(z, f); return { f, o: mul(c, c[0] < 0 ? -1 : 1) }; };
  const Fu = frame(u); const Fd = frame(d);
  // the guard: a cap over the shoulder and two plates under it, each lapping the next
  const lame = (name, at, { t0, t1, r0, r1, span, nu = 12, nv = 3, sk, tone = 0, cap = false }) => slab(T, name, { nu, nv, th: 0.26, skin: sk, ao: 0.4, out: (p) => { const q = sub(p, at); return sub(q, mul(u, dot(q, u) - (cap ? 1.4 : 0))); },
    at: (q, w) => { const a = mix(-span, span, q) * DEG; const r = mix(r0, r1, cap ? Math.sin(w * Math.PI * 0.5) : w); const dip = 0.55 * Math.cos(a) ** 2 * w; const t = cap ? mix(t0, t1, 1 - Math.cos(w * Math.PI * 0.5)) : mix(t0, t1, w); return add(add(at, mul(u, t + dip)), add(mul(Fu.o, Math.cos(a) * r), mul(Fu.f, Math.sin(a) * r * 1.02))); },
    paint: ({ n, w, face, dir, u: q }) => (face === 'in' ? { m: 'hide', s: 0.1 } : face === 'rim' ? { m: dir === 'hem' ? 'scarf' : 'hide', s: 0.62 } : { m: 'hide', s: 0.56 + tone + 0.18 * n[2] + 0.05 * Math.sin(q * 17 + w * 5) - 0.16 * ss(0.25, 0, w) }) });
  const c0 = add(Sh, add(mul(Fu.o, 0.1), [0, 0, -0.25])); const both = () => [['armL', 0.6], ['chest', 0.4]];
  lame('guard low', c0, { t0: 2.3, t1: 4.0, r0: 2.35, r1: 2.6, span: 98, sk: arm, tone: -0.06 }); lame('guard mid', c0, { t0: 0.9, t1: 2.75, r0: 2.5, r1: 2.85, span: 106, sk: () => [['armL', 0.85], ['chest', 0.15]], tone: 0 });
  const G = T.garment('guard cap', { lo: [2.2, -3.6, Sh[2] - 2.6], hi: [9.4, 4.2, Sh[2] + 3.6], h: 0.2, tris: 560, whole: true, m: 'hide', hollow: 0.34, ao: 0.35, skin: both, add: [[ell([2.85, 3.05, 2.55], add(Sh, [0.35, 0, -0.2])), 0]], cut: (x, y, z) => { const q = sub([x, y, z], Sh); const t = dot(q, u); const e = dot(q, Fu.f); return Math.max(t - 1.3 + 0.075 * e * e, 3.05 - x - 0.25 * (z - Sh[2])); }, folds: (x, y, z) => { const q = sub([x, y, z], Sh); return 0.16 * Math.exp(-((dot(q, Fu.f) / 0.4) ** 2)); },
    paint: (p, n, { cav, ridge }) => { const e = Math.abs(dot(sub(p, Sh), Fu.f)); return { m: 'hide', s: 0.46 - 0.6 * cav + 0.3 * (ridge - 0.3) + 0.08 * n[2] + 0.12 * Math.exp(-((e / 0.45) ** 2)) }; } });
  for (const e of [-1.55, 1.55]) T.line(`guard seam ${e}`, G, [-1.2, -0.6, 0, 0.5, 0.9].map((t) => settle(G, add(add(Sh, [0.35, 0, -0.2]), add(mul(u, t), add(mul(Fu.o, 2.4 - 0.5 * Math.abs(t)), mul(Fu.f, e)))))), { w: 0.08, m: 'hide', s: 0.2, seg: 8, lift: 0.06, skin: both, ao: 0.2 });
  { const pts = Array.from({ length: 13 }, (_, i) => { const a = mix(-92, 92, i / 12) * DEG; const e = Math.sin(a) * 3.0; return settle(G, add(add(Sh, [0.35, 0, -0.2]), add(mul(u, 1.1 - 0.075 * e * e), add(mul(Fu.o, Math.cos(a) * 2.7), mul(Fu.f, e)))), 0.05); }); S.sweep('guard edge', { pts, seg: 16, sides: 5, ao: 0.3, skin: both, up: (t) => unit(sub(spline(pts, t), Sh)), width: () => 0.24, thick: 0.18, paint: ({ top }) => ({ m: 'scarf', s: 0.55 + 0.16 * top }) }); }
  for (const a of [-58, 58]) T.ball(`guard rivet ${a}`, settle(G, add(Sh, add(mul(u, 0.35), add(mul(Fu.o, Math.cos(a * DEG) * 3), mul(Fu.f, Math.sin(a * DEG) * 3)))), 0.08), 0.27, { m: 'brass', flat: 0.6, out: add(mul(Fu.o, Math.cos(a * DEG)), mul(Fu.f, Math.sin(a * DEG))), seg: 7, rings: 3, skin: both });
  // the crystals: they came with the leather and she has never found out why they grow
  for (const [i, [x, y, dx, dy, dz, l, r]] of [[0.9, -0.5, 0.35, -0.25, 1, 3.0, 0.62], [1.9, 0.5, 0.85, 0.2, 0.8, 2.4, 0.52], [0.1, 0.8, -0.15, 0.4, 1, 2.0, 0.46], [1.7, -1.4, 0.7, -0.8, 0.7, 1.9, 0.44], [2.5, -0.5, 1.1, -0.2, 0.35, 1.5, 0.38], [0.7, 1.9, 0.3, 0.95, 0.6, 1.4, 0.36]].entries()) crystal(T, `crystal ${i}`, settle(G, add(Sh, [x, y, 2.4]), -0.1), [dx, dy, dz], l, r, { skin: both, turn: i * 0.7 });
  // the strap that holds it, across the breast and under the other arm
  { const sk = trunk; const fr = [[3.5, -1.6, U(27.9)], [2.4, -2.6, U(27.0)], [0.4, -3, U(25.0)], [-1.9, -2.8, U(22.9)], [-3.9, -0.6, U(21.6)]]; const bk = [[3.6, 1.7, U(27.9)], [2.0, 2.9, U(26.6)], [-0.4, 3.2, U(24.3)], [-2.5, 2.7, U(22.4)], [-4.0, 0.4, U(21.6)]];
    for (const [n, p] of [['front', fr], ['back', bk]]) T.strap(`guard strap ${n}`, vf0, p, { w: 0.5, t: 0.16, off: 0.2, m: 'hide', s: 0.6, seg: 13, sides: 5, skin: sk }); const q = settle(vf0, [1.1, -3, U(25.75)], 0.42); buckle(S, 'guard buckle', q, vf0.grad(...q), 0.68, 0.5, sk); void on; }

  // the gauntlet: one sleeve of thick hide from the elbow to the knuckles, flared at the top
  T.garment('arm in glove', { lo: [5, -3, W[2] - 1], hi: [10, 3.4, E[2] + 2.6], h: 0.22, tris: 120, whole: true, m: 'hide', skin: T.near(['armL', 'foreL']), add: [[cone(sub(E, mul(u, 1.8)), E, 1.3, 1.35), 0], [cone(E, W, 1.35, 0.95), 0.4]], paint: () => ({ m: 'shirt', s: 0.3 }) });
  slab(T, 'gauntlet', { nu: 16, nv: 5, th: 0.26, closed: true, skin: fore, ao: 0.4, out: (p) => { const q = sub(p, E); return sub(q, mul(d, dot(q, d))); }, at: (q, w) => { const a = q * Math.PI * 2; const t = mix(0.35 - 0.8 * Math.max(0, Math.sin(a)) ** 2, 5.0, w); const r = mix(2.5, 1.3, ss(0, 0.8, w) ** 0.8) + 0.24 * ss(0.8, 1, w); return add(add(E, mul(d, t)), add(mul(Fd.f, Math.cos(a) * r), mul(Fd.o, Math.sin(a) * r * 1.03))); },
    paint: ({ n, w, face, dir, u: q }) => (face === 'in' ? { m: 'hide', s: 0.08 } : face === 'rim' ? { m: dir === 'top' ? 'scarf' : 'hide', s: 0.62 } : { m: 'hide', s: 0.55 + 0.16 * n[2] + 0.06 * Math.sin(q * 19 + w * 7) + 0.1 * ss(0.2, 0, w) }) });
  for (const [i, [t, r]] of [[1.6, 1.98], [3.5, 1.52]].entries()) T.cuff(`gauntlet strap ${i}`, add(E, mul(d, t)), d, r, { w: 0.3, t: 0.15, m: 'boot', s: 0.56, n: 14, sides: 5, skin: fore });
  for (const [i, [t, a, l, r]] of [[0.75, 78, 1.55, 0.42], [1.9, 96, 1.35, 0.38], [2.6, 66, 1.0, 0.3], [3.1, 100, 0.95, 0.3]].entries()) { const o = add(mul(Fd.f, Math.cos(a * DEG)), mul(Fd.o, Math.sin(a * DEG))); crystal(T, `crystal arm ${i}`, add(add(E, mul(d, t)), mul(o, mix(2.1, 1.45, t / 4.4) - 0.1)), add(o, mul(d, -0.55)), l, r, { skin: fore, turn: i }); }
  T.hand('L', { size: 1.2, tris: 440, wristR: 0.8, curl: [0.5, 0.56, 0.6, 0.64], thumb: 0.45, paint: (p, n, { cav, ridge }) => ({ m: 'hide', s: (p[2] > 1.7 ? 0.56 : 0.62) - 0.75 * cav + 0.35 * (ridge - 0.3) + 0.06 * n[2] }) });
}

// ---- the belt: everything she reaches for without looking ----------------------------------------------------------------------------
function toolBelt(T, P, S) {
  const root = only('root'); const bz = U(18.55); const bf = T.garment('belt0', { build: false, lo: [-6, -5, bz - 4], hi: [6, 5, bz + 3.4], h: 0.24, add: [[ell([4.35, 3.15, 6], [0, 0.12, bz]), 0]] });
  T.ring('belt', bf, { z: bz, w: 0.78, t: 0.22, off: 0.02, n: 26, m: 'boot', s: 0.52, sides: 6, skin: root }); T.ring('belt stitch', bf, { z: bz + 0.5, w: 0.07, t: 0.24, off: 0.05, n: 26, m: 'thread', s: 0.55, sides: 4, skin: root });
  buckle(S, 'belt buckle', onto(bf, [0, -9, bz], [0, 1, 0], 0.4), [0, -1, 0], 0.95, 0.8, root); T.ball('belt stone', onto(bf, [0, -9, bz], [0, 1, 0], 0.32), 0.5, { m: 'crystal', s: 0.5, glow: 0.2, flat: 0.6, seg: 6, rings: 4, skin: root });
  const at = (a, z, off) => { const e = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; const p = onto(bf, [e[0] * 9, e[1] * 9, bz], mul(e, -1), off); return { p: [p[0], p[1], z], e, x: [Math.cos(a * DEG), Math.sin(a * DEG), 0] }; };
  const leg = (s, w = 0.45) => () => [['root', 1 - w], [`leg${s}`, w]];
  /** A pouch on the belt: a rounded box and its flap. */
  const pouch = (n, a, w, hh, th, sk, m = 'hide') => { const q = at(a, bz - hh * 0.75, th * 0.6); const B = [q.x, q.e, [0, 0, 1]]; const lo = sub(q.p, [w + 1.2, w + 1.2, hh + 0.8]); const hi = add(q.p, [w + 1.2, w + 1.2, hh + 1.2]);
    T.garment(`pouch ${n}`, { lo, hi, h: 0.18, tris: 130, m, skin: sk, add: [[rbox([w, th, hh], q.p, 0.35, B), 0]], paint: cloth(m, { s: 0.52, ridge: 0.6 }) });
    T.garment(`pouch flap ${n}`, { lo, hi, h: 0.18, tris: 130, m, skin: sk, add: [[rbox([w + 0.13, th + 0.15, hh + 0.1], add(q.p, [0, 0, 0.1]), 0.4, B), 0]], cut: (x, y, z) => { const l = (x - q.p[0]) * q.x[0] + (y - q.p[1]) * q.x[1]; return q.p[2] + 0.1 + 0.32 * Math.abs(l) - z - 0.35; }, paint: cloth(m, { s: 0.7, ridge: 0.6 }) });
    T.ball(`pouch stud ${n}`, add(add(q.p, mul(q.e, th + 0.2)), [0, 0, 0.12]), 0.24, { m: 'brass', out: q.e, flat: 0.5, seg: 6, rings: 3, skin: sk }); return q; };
  pouch('side', 92, 1.25, 1.35, 0.75, leg('L', 0.4)); pouch('back', 158, 1.3, 1.2, 0.7, root);
  // two chisels in a holster on her right thigh
  { const q = pouch('chisels', -32, 1.05, 1.5, 0.45, leg('R', 0.45)); for (const [i, x] of [-0.45, 0.45].entries()) { const b = add(add(q.p, mul(q.x, x)), mul(q.e, -0.1)); const l = i ? 3.3 : 2.8; T.tube(`chisel ${i}`, [add(b, [0, 0, 1.2]), add(b, add([0, 0, l - 0.7], mul(q.e, 0.2)))], { r: 0.2, seg: 1, sides: 6, m: 'iron', s: 0.62, up: q.e, skin: leg('R', 0.45) }); T.tube(`chisel grip ${i}`, [add(b, add([0, 0, l - 0.8], mul(q.e, 0.2))), add(b, add([0, 0, l + 0.1], mul(q.e, 0.27))), add(b, add([0, 0, l + 0.95], mul(q.e, 0.33)))], { r: (t) => 0.3 + 0.08 * Math.sin(Math.PI * t), seg: 4, sides: 7, m: i ? 'wood' : 'scarf', s: 0.6, up: q.e, skin: leg('R', 0.45) }); } }
  // the folding rule in its loop, half open
  { const q = at(-70, bz, 0.42); const sk = leg('R', 0.5); const seg = (n, a, b, o) => T.tube(`rule ${n}`, [a, b].map((p) => add(p, mul(q.e, o))), { r: 0.42, thick: 0.1, seg: 1, sides: 4, m: 'rule', s: 0.62, up: q.e, skin: sk }); const p = (x, z) => add(q.p, add(mul(q.x, x), [0, 0, z]));
    seg('a', p(-0.25, 0.95), p(-0.35, -3.0), 0); seg('b', p(-0.35, -2.85), p(0.75, 0.6), 0.2); seg('c', p(0.72, 0.5), p(1.25, -2.6), 0.4); for (const [i, c] of [p(-0.35, -2.9), p(0.74, 0.55)].entries()) T.ball(`rule pin ${i}`, add(c, mul(q.e, 0.35 + i * 0.2)), 0.2, { m: 'brass', out: q.e, flat: 0.6, seg: 6, rings: 3, skin: sk });
    for (let i = 0; i < 5; i++) { const c = lerp3(p(-0.26, 0.6), p(-0.34, -2.7), i / 4); T.tube(`rule tick ${i}`, [add(add(c, mul(q.x, -0.36)), mul(q.e, 0.11)), add(add(c, mul(q.x, 0.02)), mul(q.e, 0.13))], { r: 0.05, thick: 0.03, seg: 1, sides: 3, caps: false, m: 'boot', s: 0.2, up: q.e, skin: sk, ao: 0 }); }
    T.strap('rule loop', null, [p(-1.0, -0.5), add(p(0.1, -0.5), mul(q.e, 0.62)), p(1.3, -0.5)], { w: 0.34, t: 0.12, m: 'hide', s: 0.6, seg: 5, sides: 5, dense: 5, skin: sk }); }
  // the mallet through its ring behind the right hip: a block of beech, banded with iron
  { const sk = only('mallet'); const a = add(MALLET, [0, 0.35, 0.9]); const d = unit([-0.16, 0.22, -1]); const X = unit([0.55, 0.84, 0]); const X2 = across(X, d); const pt = (t) => add(a, mul(d, t));
    T.tube('mallet haft', [pt(-0.6), pt(2.4), pt(5), pt(7.6)], { r: (t) => 0.34 + 0.07 * ss(0.55, 1, t), seg: 6, sides: 7, m: 'wood', s: 0.5, up: X2, skin: sk }); T.cuff('mallet grip', pt(6.5), d, 0.42, { w: 0.85, t: 0.13, m: 'hide', s: 0.5, n: 9, sides: 5, skin: sk });
    const c = pt(-0.9); const B = [X2, cross(d, X2), d]; T.garment('mallet head', { lo: sub(c, [3, 3, 2.4]), hi: add(c, [3, 3, 2.4]), h: 0.2, tris: 160, m: 'wood', skin: sk, add: [[rbox([1.95, 1.12, 1.2], c, 0.28, B), 0]], paint: (p, n, { ridge }) => ({ m: 'wood', s: 0.6 + 0.4 * (ridge - 0.3) + 0.12 * n[2] + 0.05 * Math.sin(dot(sub(p, c), B[1]) * 9) }) });
    for (const o of [1, -1]) { const pts = Array.from({ length: 15 }, (_, i) => { const q = ((i - 0.5) / 12) * Math.PI * 2; const e = (v) => Math.sign(v) * Math.abs(v) ** 0.5; return add(add(c, mul(X2, o * 1.35)), add(mul(B[1], e(Math.cos(q)) * 1.13), mul(d, e(Math.sin(q)) * 1.21))); }); S.sweep(`mallet band ${o}`, { pts, seg: 12, sides: 4, caps: false, round: 0.7, ao: 0.2, skin: sk, up: (t) => unit(sub(spline(pts, t), add(c, mul(X2, o * 1.35)))), width: () => 0.26, thick: 0.13, paint: ({ top }) => ({ m: 'iron', s: 0.6 + 0.2 * top }) }); }
    T.cuff('mallet ring', pt(1.0), d, 0.62, { w: 0.14, t: 0.15, m: 'iron', s: 0.6, n: 11, sides: 5, skin: root }); }
  // two orbs
  for (const [n, a, metal, gem] of [['orb1', 32, 'copper', 'gem2'], ['orb2', 60, 'iron', 'gem']]) { const q = at(a, bz - 1.75, 0.55); T.orb(n, q.p, 1.15, { out: add(q.e, [0, 0, 0.12]), metal, gem, glow: 0.2, skin: leg('L', 0.5) }); }
}

export const build = () => make();

// The Lineman (Stormrook's pylons, Forgewall's walls): twenty-eight, up a pole before breakfast, tells the storm jokes until it moves on.
//
// Reads as: long legs and a loose stance; a high crown of tight curls over a faded side, a pencil behind the ear, a gap in a wide
// grin; a cobalt boiler suit open over a cream vest, ochre at the knees and elbows; a climbing harness with brass carabiners and a coil
// of copper wire, ochre insulating gloves under the belt, a ceramic insulator round the neck, a rounded helmet on the back.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, DEG, SKIN, SIDES, across, add, cloth, cone, cross, dot, ell, field, mix, mul, only, person, plan, rng, sg, spline, ss, sub, unit } from './_human.mjs';
import { slabs } from './_workmen.mjs';

export const P = plan({ legs: 1.12, torso: 1.02, arms: 1.06, limb: 0.97, wide: 1.06, head: 0.96 });
/** How far this body stands above the one the clothes were cut for. */
const U = P.hipZ - 18.5;
export const RAMPS = {
  ...BASE, skin: SKIN.deep, teeth: [[0, '#d8c0a8'], [1, '#fff6e4']], eyeW: [[0, '#a08c98'], [0.5, '#ecdfdc'], [1, '#fffaf2']],
  hair: [[0, '#140b0c'], [0.3, '#2c1917'], [0.55, '#4a2a23'], [0.8, '#7c4a3a'], [1, '#b67c60']],
  fade: [[0, '#2c1917'], [0.5, '#4a281f'], [1, '#7c4934']],
  iris: [[0, '#2a1006'], [0.35, '#7a3c14'], [0.7, '#c47a34'], [1, '#f4c484']],
  suit: [[0, '#0c1650'], [0.28, '#1634a0'], [0.55, '#1f52d2'], [0.8, '#3a70ea'], [1, '#86b0ff']],
  suit2: [[0, '#0a1140'], [0.4, '#152a7c'], [0.75, '#2446ac'], [1, '#5a80d8']],
  vest: [[0, '#8e5c3c'], [0.3, '#cc9a66'], [0.55, '#f4cc90'], [0.8, '#ffe2b0'], [1, '#fff6e0']],
  ochre: [[0, '#6e2408'], [0.28, '#b84c0a'], [0.55, '#ee7c10'], [0.8, '#ffa030'], [1, '#ffd08a']],
  web: [[0, '#3a1a10'], [0.3, '#6e341a'], [0.55, '#a35628'], [0.8, '#cf7f42'], [1, '#f0b67c']],
  copper: [[0, '#4e1a0e'], [0.35, '#ac461a'], [0.65, '#ee8038'], [0.85, '#ffb372'], [1, '#ffe4c0']],
  brass: [[0, '#4a2010'], [0.3, '#964c18'], [0.55, '#dc8424'], [0.78, '#fdb040'], [1, '#ffe2a0']],
  glaze: [[0, '#3c0f0a'], [0.35, '#7c2414'], [0.65, '#b8431f'], [0.88, '#e88856'], [1, '#ffe8d4']],
  steel: [[0, '#2a2528'], [0.35, '#5f585a'], [0.65, '#9c938f'], [0.85, '#d2c8c0'], [1, '#fff8ee']],
  boot: [[0, '#26130e'], [0.3, '#50291b'], [0.55, '#7e452b'], [0.8, '#ab6a43'], [1, '#d89c70']],
};
/** Joints the rig needs: where things hang. */
export const BELT = 20.35 + U;
export const HELMET = [0, 3.0, 28.6 + U]; export const CHARM = [0, -2.95, 26.1 + U]; export const GLOVES = [2.35, -2.75, BELT]; export const COIL = [-3.9, 0.3, BELT - 0.5]; export const CARAB = [-1.95, -2.75, BELT - 0.6];

export function make({ ramps = {} } = {}) {
  const RM = { ...RAMPS, ...ramps }; const S = sculpture(RM); const T = person(S, P, RM); const { J, h, k } = P; const R = rng(47); const j = (a) => (R() * 2 - 1) * a;
  const slab = slabs(T); const root = only('root'); const chest = only('chest'); const trunk = T.near(['root', 'chest']);

  // ---- the face: long, easy, a wide grin with a gap in it
  T.head({ jaw: 1.1, chin: 1.2, cheek: 0.94, nose: 1.16, noseW: 1.4, blush: 0.6, neckR: 1.32, long: 0.42, tris: 1800 });
  T.eye('L', { w: 1.03, h: 1.08, lid: 0.03, tilt: 0.06, lash: 0.22, wing: 0.1, shut: true, irisR: [0.7, 0.88], pupil: 0.92 });
  T.eye('R', { w: 1.03, h: 1.08, tilt: 0.06, lash: 0.23, wing: 0.1, lid: 0.12, shut: true, irisR: [0.7, 0.88], pupil: 0.92 });
  T.brow('L', { z: 1.86, tilt: -0.06, arch: 0.36, w: 0.3, tone: 0.16 }); T.brow('R', { z: 1.45, tilt: 0.04, arch: 0.24, w: 0.31, tone: 0.16 });
  const G = { w: 1.5, z: -2.56, curve: 0.48, skew: 0.14, open: 0.86 }; const g0 = (x) => G.z + G.curve * (x / G.w) ** 2 + G.skew * (x / G.w); const g1 = (x) => g0(x) - G.open * Math.max(0, 1 - Math.abs(x / G.w) ** 2.2) ** 0.7;
  T.mouth({ kind: 'grin', ...G, th: 0.09, lower: false });
  const bite = (x) => Math.max(g1(x) + 0.05, g0(x) - 0.52 * G.open);
  T.strip('teeth full', { joint: 'mouth', lift: 0.095 * k, m: 'teeth', s: 0.92, n: 14, edge: (t) => { const x = mix(-G.w * 0.9, G.w * 0.9, t); return [[x, bite(x)], [x, g0(x) - 0.02]]; } });
  T.strip('gap', { joint: 'mouth', lift: 0.12 * k, m: 'lip', s: 0.02, n: 3, edge: (t) => { const x = mix(-0.02, 0.17, t); return [[x, bite(x) - 0.03], [x, g0(x) - 0.03]]; } });
  T.strip('lip up', { joint: 'mouth', lift: 0.105 * k, m: 'lip', s: 0.5, n: 14, puff: 0.05, edge: (t) => { const x = mix(-G.w, G.w, t); const q = Math.sin(Math.PI * t) ** 0.7; return [[x, g0(x) - 0.04], [x, g0(x) + 0.02 + q * (0.17 - 0.06 * Math.exp(-((x / 0.22) ** 2)))]]; } });
  T.strip('lip low', { joint: 'mouth', lift: 0.05 * k, m: 'lip', s: 0.64, n: 14, puff: 0.07, edge: (t) => { const x = mix(-G.w * 0.95, G.w * 0.95, t); const q = Math.sin(Math.PI * t); return [[x, g1(x) - 0.25 * q - 0.02], [x, g1(x) + 0.03]]; } });
  // a short chin beard, as tight as the hair
  { const f = field(h([-1.8, -5.4, -6]), h([1.8, -2, -3.4]), 0.13 * k); f.add(ell([0.95 * k, 0.6 * k, 0.6 * k], h([0, -3.5, -4.62])), 0); for (let i = 0; i < 22; i++) { const a = (i * 2.4); const q = Math.sqrt((i + 0.5) / 22); f.add(ell([0.24 * k, 0.24 * k, 0.24 * k], h([Math.sin(a) * q * 0.98, -3.98 + 0.35 * q * q + 0.12 * Math.cos(a) * q, -4.62 + Math.cos(a) * q * 0.5])), 0.06); }
    S.surface('chin beard', f, { tris: 260, skin: only('head'), ao: 0.35, crease: 0.8, keep: (p) => T.face.at(...p) > -0.02, paint: (p, n, { cav, ridge }) => ({ m: 'hair', s: 0.42 - 0.6 * cav + 0.6 * (ridge - 0.3) + 0.08 * n[2] }) }); }
  T.ball('stud', h([4.12, -0.35, -1.55]), 0.26, { m: 'brass', out: [1, -0.3, 0], s: 0.7, seg: 6, rings: 4, skin: only('head') });

  // ---- hair: shaved close at the sides, tight curls piled on top
  T.scalp({ th: 0.31, front: 3.1, temple: 0.1, nape: -4.0, m: 'fade', tris: 620, paint: (p) => { const z = (p[2] - P.C[2]) / k; return { m: 'fade', s: 0.97 - 0.92 * ss(-0.9, 2.7, z) }; } });
  { const f = field(h([-6.6, -7, 0.4]), h([6.6, 7.4, 8.8]), 0.2 * k); const at = (az, el, lift) => T.scalpAt(az, el, lift).p;
    const low = (az) => { const c = Math.cos(az * DEG); return c > 0 ? mix(39, 33, c) : mix(39, 12, -c); };
    f.add(ell([3.7 * k, 4.2 * k, 3.4 * k], h([0, 0.5, 2.55])), 0);
    const n = 118; for (let i = 0; i < n; i++) { const el = Math.asin(mix(0.18, 1, (i + 0.5) / n)) / DEG; const az = ((i * 137.508) % 360) - 180; if (el < low(az)) continue; const up = -0.2 + 1.75 * Math.sin(el * DEG) ** 2; const r = 0.62 + 0.26 * R();
      f.add(ell([r * k, r * k, r * k], add(at(az + j(5), el + j(3), up + j(0.22)), [0, 0, 0])), 0.1); }
    // under the curls nothing hangs below the fade line
    const [nx, ny, nz] = f.n; let i = 0; for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++, i++) { const q = mul(sub([f.lo[0] + a * f.h, f.lo[1] + b * f.h, f.lo[2] + c * f.h], P.C), 1 / k); f.v[i] = Math.max(f.v[i], (mix(2.0, 0.6, ss(-1, 4, q[1])) - q[2]) * k); }
    S.surface('curls', f, { tris: 1900, skin: only('head'), ao: 0.55, crease: 1.0, colour: 0.8, paint: (p, m, { cav, ridge }) => ({ m: 'hair', s: 0.5 - 0.8 * cav + 0.8 * (ridge - 0.3) + 0.2 * m[2] - 0.08 * m[1] }) }); }
  // a few that got away: little hooks over the forehead and at the crown
  for (const [i, [az, el, w, d]] of [[-34, 42, 0.36, 1], [-15, 36, 0.42, 1], [9, 42, 0.36, 1], [27, 37, 0.32, -1], [-60, 66, 0.36, 1], [150, 70, 0.38, 1]].entries()) {
    const b = T.scalpAt(az, el, i > 3 ? 1.3 : 0.55); const g = [0.9, 1.0, 0.7, 0.75, 0.9, 0.9][i]; const e = unit(cross([0, 0, 1], b.n)); const q = (x, y, z) => add(b.p, add(mul(b.n, y * k * g), add(mul(e, x * d * k * g), [0, 0, z * k * g])));
    const pts = [q(-0.5, -0.4, 0.6), q(-0.1, 0.45, 0.55), q(0.35, 0.65, 0), q(0.35, 0.55, -0.6), q(-0.1, 0.42, -0.85), q(-0.42, 0.4, -0.5)];
    S.sweep(`hook ${i}`, { pts, seg: 9, sides: 5, up: () => b.n, ao: 0.3, skin: only('head'), width: (t) => k * w * (1 - 0.72 * ss(0.35, 1, t)), paint: ({ top, t }) => ({ m: 'hair', s: 0.34 + 0.22 * top + 0.12 * t }) }); }
  // the pencil behind the ear
  { const a = h([-4.35, 1.9, 0.75]); const d = unit([-0.1, -1, 0.1]); const at = (t) => add(a, mul(d, t)); const sk = only('head');
    T.tube('pencil', [at(0), at(2.2), at(4.4)], { r: 0.23, seg: 1, sides: 6, m: 'ochre', s: 0.62, skin: sk }); T.tube('pencil tip', [at(4.35), at(4.75), at(5.2)], { r: (t) => 0.23 * (1 - t) + 0.02, seg: 2, sides: 6, m: 'vest', s: 0.6, skin: sk }); T.tube('pencil end', [at(-0.45), at(-0.2), at(0.02)], { r: 0.25, seg: 1, sides: 6, m: 'copper', s: 0.6, skin: sk }); }

  // ---- the cream vest, the throat above it
  T.garment('throat', { lo: [-3.6, -3, 25 + U], hi: [3.6, 2.8, 31.6 + U], h: 0.22, tris: 240, m: 'skin', skin: T.near(['chest', 'neck']), add: [[ell([3.05, 1.86, 2.8], [0, 0.05, 25.9 + U]), 0], [cone([0, 0.4, 27.6 + U], [0, 0.35, 30.8 + U], 1.75, 1.05), 1.0]],
    paint: (p, n, { cav }) => { const c = Math.exp(-(((p[2] - 27.3 - U + 0.12 * Math.abs(p[0])) / 0.16) ** 2)) * ss(0, -1, p[1]) * ss(0.25, 0.7, Math.abs(p[0])); return { m: 'skin', s: 0.78 - 0.6 * cav + 0.06 * n[2] - 0.18 * c }; } });
  const vf = T.garment('vest', { lo: [-4.2, -3.2, 18.6 + U], hi: [4.2, 3.2, 29 + U], h: 0.2, tris: 520, m: 'vest', skin: trunk, crease: 1.0,
    add: [[ell([2.75, 1.95, 2.8], [0, 0, 21.4 + U]), 0], [ell([3.15, 2.08, 3.0], [0, 0.05, 25.3 + U]), 1.5]],
    folds: (x, y, z) => 0.09 * ss(24.5 + U, 21 + U, z) * Math.sin(z * 2.6 + x * 1.1) + 0.035 * Math.sin(x * 11), cut: (x, y, z) => Math.max(19 + U - z, z - (26.7 + U + 0.32 * x * x)), paint: cloth('vest', { s: 0.68 }) });
  T.strap('vest neck', vf, [-1.75, -1.2, -0.6, 0, 0.6, 1.2, 1.75].map((x) => [x, -2, 26.55 + U + 0.32 * x * x]), { w: 0.2, t: 0.13, off: 0.02, seg: 12, sides: 5, m: 'vest', s: 0.84, skin: trunk });

  // ---- the boiler suit, its top half open to the belt, the sleeves rolled under the elbow
  const D = Object.fromEntries(SIDES.map((s) => [s, { up: unit(sub(J.elbow[s], J.shoulder[s])), fo: unit(sub(J.wrist[s], J.elbow[s])) }]));
  const end = Object.fromEntries(SIDES.map((s) => [s, add(J.elbow[s], mul(D[s].fo, 1.75))]));
  const armCut = (x, y, z) => { const s = x > 0 ? 'L' : 'R'; return Math.min(dot(sub([x, y, z], end[s]), D[s].fo), Math.abs(x) - 4.6); };
  const gap = (z) => 0.75 + 1.15 * ss(21 + U, 27.5 + U, z);
  const suitW = T.near(['root', 'chest', 'neck', 'arm*', 'fore*']);
  const jf = T.garment('top', { lo: [-9.6, -4.4, 18.6 + U], hi: [9.6, 4.2, 30.9 + U], h: 0.21, tris: 1900, m: 'suit', hollow: 0.42, whole: true, skin: suitW, crease: 1.1,
    add: [[ell([3.35, 2.55, 3.6], [0, 0.15, 21.2 + U]), 0], [ell([3.85, 2.6, 3.4], [0, 0.2, 25.6 + U]), 2], [cone([-3.4, 0.35, P.shZ - 0.5], [3.4, 0.35, P.shZ - 0.5], 1.42), 1.6],
      ...SIDES.map((s) => [cone(J.shoulder[s], J.elbow[s], 1.42, 1.45), 1.1]), ...SIDES.map((s) => [cone(J.elbow[s], add(J.elbow[s], mul(D[s].fo, 2.4)), 1.45, 1.4), 0.4]), [cone([0, 0.5, 28 + U], [0, 0.45, 30 + U], 2.1, 2.05), 0.8]],
    folds: (x, y, z) => { const a = Math.abs(x); const arm = ss(4.4, 5.6, a); const e = Math.exp(-(((z - J.elbow.L[2]) / 1.7) ** 2)); return arm * (0.2 * e * Math.sin(z * 3.4 + y * 1.3) + 0.08 * Math.sin(z * 2.3 + a * 1.7 + y)) + 0.15 * (1 - arm) * ss(25 + U, 20.5 + U, z) * Math.sin(z * 2.3 + a * 1.5 + Math.sin(y * 1.7)); },
    cut: (x, y, z) => Math.max(19.3 + U - z, z - 29.0 - U - 0.35 * y - 3 * ss(2.3, 3.4, Math.abs(x)), Math.min(gap(z) - Math.abs(x), -0.4 - y), armCut(x, y, z)), paint: cloth('suit', { s: 0.5, ridge: 0.45, up: 0.1 }) });
  // facing along the opening, brass poppers down one side
  for (const o of [1, -1]) T.strap(`facing ${o}`, jf, [[o * 2.05, -2.0, 28.2 + U], [o * 1.95, -2.6, 26.6 + U], [o * 1.35, -2.8, 23.6 + U], [o * 0.98, -2.6, 20.2 + U]], { w: 0.36, t: 0.13, off: 0.06, m: 'suit', s: 0.86, seg: 14, skin: trunk });
  for (const [i, z] of [26.0, 24.3, 22.6].entries()) { const x = gap(z + U) + 0.32; let y = -4; while (jf.at(x, y, z + U) > 0.02 && y < 0) y += 0.05; T.ball(`popper ${i}`, [x, y - 0.2, z + U], 0.27, { m: 'brass', s: 0.66, flat: 0.5, seg: 7, rings: 3, skin: trunk }); }
  // the collar, folded out
  slab('collar', { nu: 15, nv: 3, th: 0.26, ao: 0.4, skin: () => [['chest', 0.85], ['neck', 0.15]], out: (p, u, w) => [p[0], p[1] - 0.4, 1.2],
    at: (u, w) => { const a = mix(42, 318, u) * DEG; const b = (1 - Math.cos(a)) / 2; const pt = ss(0.84, 1, Math.abs(2 * u - 1)); const r = mix(1.95, 3.05 + 0.2 * pt, w); return [Math.sin(a) * r * 1.12, 0.4 - Math.cos(a) * r * (0.95 - 0.06 * w), 28.9 + U + 1.35 * b - w * w * (1.35 + 0.4 * pt) + 0.25 * Math.sin(Math.PI * w)]; },
    paint: ({ n, face, w }) => (face === 'in' ? { m: 'suit2', s: 0.4 } : { m: 'suit', s: (face === 'rim' ? 0.92 : 0.72) + 0.1 * n[2] - 0.08 * (1 - w) }) });
  // chest pocket with an ochre flap; a cream band round each upper arm and across the back, so he is seen on a pole at dusk
  T.panel('pocket', jf, { lo: [1.6, -4.4, 22.6 + U], hi: [4.4, 0, 26.6 + U], th: 0.22, tris: 110, m: 'suit', skin: trunk, paint: cloth('suit', { s: 0.72 }), cut: (x, y, z) => Math.max(Math.abs(x - 3.0) - 0.72, Math.abs(z - 24.4 - U) - 0.95, y + 0.5) });
  T.panel('pocket flap', jf, { lo: [1.4, -4.6, 23.8 + U], hi: [4.6, 0, 26.6 + U], th: 0.36, tris: 100, m: 'ochre', skin: trunk, cut: (x, y, z) => Math.max(Math.abs(x - 3.0) - 0.84, z - 25.55 - U, 24.75 + U + 0.22 * Math.abs(x - 3.0) - z, y + 0.5) });
  for (const s of SIDES) {
    const o = sg(s); const sh = J.shoulder[s]; const el = J.elbow[s]; const near = T.near([`arm${s}`, `fore${s}`]); const box = { lo: [o > 0 ? 3.6 : -9.8, -3.4, 19 + U], hi: [o > 0 ? 9.8 : -3.6, 4.2, 29 + U] };
    T.cuff(`arm band ${s}`, add(sh, mul(D[s].up, 3.0)), D[s].up, 1.5, { w: 0.42, t: 0.17, m: 'vest', s: 0.66, n: 16, sides: 6, skin: suitW });
    const back = unit([o * 0.35, 1, -0.1]); const c = add(el, mul(back, 1.4));
    T.panel(`elbow patch ${s}`, jf, { ...box, h: 0.18, th: 0.13, tris: 120, m: 'ochre', skin: suitW, crease: 0.15, cut: (x, y, z) => { const q = sub([x, y, z], c); const d = dot(q, back); const r = sub(q, mul(back, d)); return Math.max(Math.hypot(r[0], r[2] * 0.72) - 1.12, -1.4 - d); } });
    // three turns of the rolled sleeve: the paler inside of the cloth
    for (const [i, [t, r, w]] of [[0.1, 1.62, 0.5], [-0.62, 1.56, 0.36]].entries()) T.cuff(`roll ${s}${i}`, add(end[s], mul(D[s].fo, t)), D[s].fo, r, { w, t: 0.26, n: 14, sides: 6, m: 'suit', s: i ? 0.66 : 0.84, skin: only(`fore${s}`) });
    T.garment(`forearm ${s}`, { lo: [o > 0 ? 5 : -10.6, -3.4, 14.4 + U], hi: [o > 0 ? 10.6 : -5, 2.4, 23.4 + U], h: 0.17, tris: 260, m: 'skin', ao: 0.4, skin: only(`fore${s}`), add: [[cone(add(el, mul(D[s].fo, 0.5)), J.wrist[s], 0.98, 0.66), 0], [ell([0.98, 0.98, 1.6], add(el, mul(D[s].fo, 1.8))), 0.6]], paint: (p, n, { cav }) => ({ m: 'skin', s: 0.76 - 0.6 * cav + 0.06 * n[2] }) });
    T.hand(s, { size: 1.08, tris: 560, curl: s === 'L' ? [0.42, 0.5, 0.56, 0.6] : [0.3, 0.38, 0.46, 0.52] });
  }
  T.cuff('wrist strap', add(J.wrist.R, mul(D.R.fo, -0.55)), D.R.fo, 0.84, { w: 0.42, t: 0.16, m: 'web', s: 0.6, n: 12, sides: 5, skin: only('foreR') });
  T.cuff('wrist wire', add(J.wrist.L, mul(D.L.fo, -0.5)), D.L.fo, 0.82, { w: 0.12, t: 0.13, m: 'copper', s: 0.7, n: 12, sides: 4, skin: only('foreL') });

  // ---- the legs of the suit, bloused over the boots, ochre knees
  const mid = (s, t) => add(mul(J.knee[s], 1 - t), mul(J.ankle[s], t));
  const tf = T.garment('legs', { lo: [-5.8, -3.6, 5.8], hi: [5.8, 3.6, 21.2 + U], h: 0.21, tris: 1650, m: 'suit', crease: 1.1, skin: T.near(['root', 'leg*', 'shin*']),
    add: [[ell([3.15, 2.25, 2.4], [0, 0.1, 19.1 + U]), 0], ...SIDES.map((s) => [cone(J.hip[s], add(J.knee[s], [0, 0, 0.4]), 1.98, 1.62), 1.0]), ...SIDES.map((s) => [cone(J.knee[s], mid(s, 0.45), 1.62, 1.74), 0.6]), ...SIDES.map((s) => [ell([1.86, 1.84, 1.2], mid(s, 0.5)), 0.6])],
    folds: (x, y, z) => { const a = Math.abs(x); return 0.18 * ss(12.2, 8.6, z) * Math.sin(z * 2.8 + Math.sin(a * 1.9 + y) * 1.5) + 0.09 * ss(12, 17, z) * Math.sin(z * 1.7 + a * 2.1 + y * 1.2); }, cut: (x, y, z) => 6.3 - z, paint: cloth('suit', { s: 0.56, ridge: 0.5 }) });
  for (const s of SIDES) { const o = sg(s); const K = J.knee[s]; const lk = T.near([`leg${s}`, `shin${s}`]);
    T.panel(`knee ${s}`, tf, { lo: [K[0] - 2.4, -3.8, K[2] - 2.9], hi: [K[0] + 2.4, 0, K[2] + 2.7], h: 0.19, th: 0.2, tris: 180, m: 'ochre', skin: lk, crease: 0.4, cut: (x, y, z) => { const u = Math.abs(x - K[0]) / 1.14; const v = Math.abs(z - K[2] + 0.1) / 1.65; return Math.max((Math.hypot(u ** 2, v ** 2) ** 0.5 - 1) * 1.1, y + 0.4); } });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; const pt = (r) => { const e = (q) => Math.sign(q) * Math.abs(q) ** 0.62; const x = K[0] + e(Math.sin(a)) * 1.14 * r; const z = K[2] - 0.1 + e(Math.cos(a)) * 1.65 * r; let y = -3.6; while (tf.at(x, y, z) > 0.03 && y < 0) y += 0.05; return [x, y - 0.18, z]; }; T.tube(`knee stitch ${s}${i}`, [pt(0.82), pt(0.93), pt(1.04)], { r: 0.075, seg: 1, sides: 4, caps: false, m: 'vest', s: 0.85, up: [0, -1, 0], skin: lk, ao: 0 }); } }

  // ---- climbing boots: high laced shafts, a steel shank, spikes under the toe
  for (const s of SIDES) {
    const o = sg(s); const b = T.boot(s, { top: 6.9, r: 1.62, r0: 1.36, toe: 1.12, wide: 1.1, len: 1.04, tris: 520, soleH: 0.62, heel: 0.35, folds: (x, y, z) => 0.07 * ss(1.8, 3, z) * ss(6.4, 4.4, z) * Math.sin(z * 3.8 + y), paint: cloth('boot', { s: 0.56, ridge: 0.6 }) });
    const w = (q) => b.place.p(q); const ft = only(`foot${s}`); const sk = only(`shin${s}`);
    T.cuff(`boot cuff ${s}`, w([0, 0.1, 6.55]), [0, 0, 1], 1.68, { w: 0.42, t: 0.24, m: 'web', s: 0.62, n: 14, sides: 6, skin: sk });
    for (let i = 0; i < 4; i++) { const z = 2.35 + i * 0.88; const y = [-1.75, -1.36, -1.36, -1.4][i]; for (const q of [1, -1]) T.tube(`lace ${s}${i}${q}`, [w([-0.62 * q, y + 0.16, z - 0.18]), w([0, y - 0.1, z]), w([0.62 * q, y + 0.16, z + 0.3])], { r: 0.11, seg: 3, sides: 4, m: 'vest', s: 0.74, skin: i ? sk : ft }); }
    T.panel(`toe plate ${s}`, b.f, { lo: [-2.6, -5, 0], hi: [2.6, -1, 3], place: b.place, h: 0.18, th: 0.16, tris: 170, m: 'steel', skin: ft, cut: (x, y, z) => Math.max(y + 2.55 - 0.12 * x * x, 0.35 - z, z - 1.45), paint: (p, n, { ridge }) => ({ m: 'steel', s: 0.4 + 0.26 * n[2] + 0.3 * (ridge - 0.3) }) });
    T.cuff(`shank ${s}`, w([0, 0.1, 2.45]), [0, 0.4, 1], [1.5, 1.6], { w: 0.36, t: 0.18, m: 'web', s: 0.6, n: 14, sides: 5, skin: sk });
    // the gaff: a steel spur on the inside of the shank, for wooden poles
    T.tube(`spur bar ${s}`, [w([-o * 1.46, 0.4, 5.3]), w([-o * 1.5, 0.42, 3.8]), w([-o * 1.5, 0.45, 2.2])], { r: 0.27, thick: 0.13, seg: 4, sides: 5, m: 'steel', s: 0.5, up: [-o, 0, 0], skin: sk }); T.tube(`spur ${s}`, [w([-o * 1.45, 0.4, 2.7]), w([-o * 1.72, 0.34, 1.75]), w([-o * 1.8, 0.28, 0.6])], { r: (t) => 0.3 * (1 - t) + 0.02, seg: 4, sides: 6, m: 'steel', s: 0.62, skin: ft });
  }

  // ---- the harness: a broad padded belt, loops round the thighs, straps between them
  const bf = T.garment('hip', { build: false, lo: [-5, -4.2, 17 + U], hi: [5, 4.4, 24 + U], h: 0.24, add: [[ell([3.72, 2.86, 6], [0, 0.15, BELT]), 0]] });
  T.ring('belt', bf, { z: BELT, w: 0.98, t: 0.26, off: 0.08, n: 28, m: 'web', s: 0.58, sides: 7, skin: root });
  T.ring('belt web', bf, { z: BELT, w: 0.36, t: 0.12, off: 0.36, n: 28, m: 'ochre', s: 0.62, sides: 5, skin: root });
  const out = (a) => [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; const on = (a, z, off) => T.ringPts(bf, { z, from: a, to: a + 1, n: 1, off })[0];
  { const c = on(0, BELT, 0.62); const n = [0, -1, 0]; const e = (q) => Math.sign(q) * Math.abs(q) ** 0.5; const pts = Array.from({ length: 17 }, (_, i) => { const a = ((i - 0.5) / 14) * Math.PI * 2; return add(c, [e(Math.cos(a)) * 0.95, 0, e(Math.sin(a)) * 0.82]); });
    S.sweep('buckle', { pts, seg: 16, sides: 5, caps: false, round: 1, ao: 0.2, skin: root, up: () => n, width: () => 0.22, thick: 0.2, paint: ({ top }) => ({ m: 'brass', s: 0.64 + 0.2 * top }) }); T.tube('buckle bar', [add(c, [0.1, 0, -0.8]), add(c, [0.1, -0.05, 0]), add(c, [0.1, 0, 0.8])], { r: 0.15, seg: 2, sides: 5, m: 'brass', s: 0.6, up: n, skin: root }); }
  for (const s of SIDES) { const o = sg(s); const lg = only(`leg${s}`); const d = unit(sub(J.knee[s], J.hip[s])); const c = add(J.hip[s], mul(d, 3.9)); const tilt = unit(add(d, [o * 0.24, 0, 0]));
    T.cuff(`thigh ${s}`, add(c, [o * 0.16, 0, 0]), tilt, [1.93, 1.96], { w: 0.42, t: 0.2, m: 'web', s: 0.62, n: 18, sides: 6, skin: lg });
    const top = on(o * 26, BELT - 0.7, 0.3); const low = add(c, [o * 0.1, -2.02, 0.2]); T.strap(`riser ${s}`, null, [top, add(mul(add(top, low), 0.5), [0, -0.12, 0]), low], { w: 0.34, t: 0.14, seg: 6, sides: 5, m: 'web', s: 0.66, skin: (p) => { const t = ss(top[2], low[2], p[2]); return [['root', 1 - t], [`leg${s}`, t]]; } });
    const bt = on(o * 150, BELT - 0.7, 0.3); const bl = add(c, [o * 0.1, 2.0, 0.2]); T.strap(`riser back ${s}`, null, [bt, add(mul(add(bt, bl), 0.5), [0, 0.3, 0]), bl], { w: 0.34, t: 0.14, seg: 6, sides: 5, m: 'web', s: 0.66, skin: (p) => { const t = ss(bt[2], bl[2], p[2]); return [['root', 1 - t], [`leg${s}`, t]]; } }); }
  // carabiners, on a loop
  { const sk = only('carab'); for (const [i, [a, dz, m, l]] of [[-34, 0, 'brass', 1.12], [-51, -0.1, 'copper', 1.0], [-20, 0.05, 'steel', 0.86]].entries()) { const o = out(a); const c = add(on(a, BELT, 0.62), [0, 0, -0.95 - l + dz]); T.cuff(`carabiner ${i}`, c, unit(add(o, [0, 0, 0.12])), [l * 0.56, l], { w: 0.17, t: 0.18, m, s: 0.66, n: 16, sides: 5, fwd: [0, 0, 1], skin: sk }); const X = unit(cross([0, 0, 1], o)); T.ball(`carabiner gate ${i}`, add(c, mul(X, l * 0.56)), 0.24, { m, s: 0.86, out: [0, 0, 1], flat: 1.7, seg: 6, rings: 4, skin: sk }); } }
  // the coil of copper wire, tied twice
  { const sk = only('coil'); const o = unit([-0.96, 0.12, 0.06]); const c = add(on(-84, BELT, 0.95), [0, 0, -2.55]);
    for (let i = 0; i < 5; i++) T.cuff(`wire ${i}`, add(c, add(mul(o, (i % 3 - 1) * 0.3), [0, j(0.08), j(0.08)])), add(o, [0, j(0.1), j(0.08)]), 1.85 + (i < 3 ? 0 : 0.26) + j(0.05), { w: 0.2, t: 0.2, m: 'copper', s: 0.6 + j(0.12), n: 17, sides: 4, fwd: [0, 0, 1], skin: sk, ao: 0.5 });
    for (const [i, a] of [90, 215, 325].entries()) { const X = unit(cross(o, [0, 0, 1])); const d = add(mul(X, Math.cos(a * DEG)), [0, 0, Math.sin(a * DEG)]); const t = add(mul(X, -Math.sin(a * DEG)), [0, 0, Math.cos(a * DEG)]); T.cuff(`wire tie ${i}`, add(c, mul(d, 1.98)), t, [0.6, 0.46], { w: i ? 0.26 : 0.42, t: 0.13, m: i ? 'vest' : 'web', s: 0.66, n: 10, sides: 4, fwd: o, skin: sk }); } }
  gloves(T, S, on, out);
  helmet(T, S, slab);

  // ---- the insulator on its cord
  { const sk = only('charm'); const c = CHARM; const cord = (o) => T.strap(`cord ${o}`, null, [[o * 1.95, 0.6, 29.6 + U], [o * 1.85, -1.4, 28.4 + U], [o * 1.0, -2.45, 27.0 + U], [o * 0.12, -2.85, 26.0 + U]], { w: 0.13, t: 0.13, seg: 10, sides: 4, m: 'web', s: 0.5, skin: (p) => { const t = ss(27.4 + U, 26 + U, p[2]); return [['chest', 1 - t], ['charm', t]]; } }); cord(1); cord(-1);
    const turn = (n, prof, m, gl = 0) => { const pts = prof.map(([z]) => add(c, [0, -0.22, z])); S.sweep(`insulator ${n}`, { pts, seg: prof.length * 2, sides: 10, up: [0, -1, 0], ao: 0.25, skin: sk, width: (t) => { const x = t * (prof.length - 1); const i = Math.min(prof.length - 2, Math.floor(x)); return mix(prof[i][1], prof[i + 1][1], x - i); }, paint: ({ top, side }) => ({ m, s: 0.52 + 0.26 * top - 0.24 * side + (top > 0.75 ? 0.2 : 0), glow: gl }) }); };
    turn('cap', [[0.15, 0.2], [0, 0.36], [-0.32, 0.36], [-0.42, 0.3]], 'steel');
    turn('bell', [[-0.35, 0.34], [-0.55, 0.42], [-0.72, 0.86], [-0.92, 0.88], [-1.0, 0.46], [-1.2, 0.46], [-1.34, 0.74], [-1.52, 0.75], [-1.6, 0.4], [-1.82, 0.36], [-1.95, 0.2]], 'glaze'); }
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}
export const build = () => make();

/** Thick insulating gloves, tucked under the belt by the cuff, the fingers hanging (joint `gloves`). */
function gloves(T, S, on, out) {
  const sk = only('gloves');
  for (const [i, [a, dz, roll, off]] of [[41, -0.1, 0.12, 0.52], [60, 0.2, -0.16, 0.5]].entries()) {
    const o = out(a); const c = on(a, BELT, off); const Z = unit(add([0, 0, -1], mul(cross([0, 0, 1], o), roll))); const X = unit(cross(o, Z)); const place = { mirrored: dot(cross(X, o), Z) < 0, p: (p) => add(c, add(mul(X, p[0] * 0.94), add(mul(o, p[1] * (p[2] < 1 ? 0.62 : 0.9)), mul(Z, p[2] * 0.94 - dz)))), n: (n) => add(mul(X, n[0]), add(mul(o, n[1]), mul(Z, n[2]))) };
    const f = field([-2, -1, -2.6], [2.2, 1.2, 5.6], 0.17); const m = i ? -1 : 1;
    f.add(cone([0, 0, -1.0], [0, 0, 1.2], 1.12, 0.74), 0).add(ell([1.05, 0.5, 1.15], [0, 0.1, 2.0]), 0.5);
    for (let q = 0; q < 4; q++) f.add(cone([(-0.72 + q * 0.48), 0.1, 2.6], [(-0.98 + q * 0.62), 0.22 + 0.1 * (q % 2), [4.1, 4.5, 4.4, 3.9][q]], 0.3, 0.31), 0.1);
    f.add(cone([m * 0.8, 0.1, 1.5], [m * 1.4, 0.3, 2.9], 0.34, 0.33), 0.25);
    S.surface(`glove ${i}`, f, { tris: 450, place, skin: sk, ao: 0.4, crease: 0.6, paint: (p, n, { cav, ridge }) => ({ m: 'ochre', s: 0.6 - 0.8 * cav + 0.4 * (ridge - 0.3) + 0.12 * n[1] - (p[2] > 0.7 && p[2] < 0.95 ? 0.2 : 0) }) });
    T.ball(`glove mouth ${i}`, place.p([0, 0, -1.85]), 0.78, { out: Z, flat: 0.2, m: 'web', s: 0.02, seg: 8, rings: 3, skin: sk }); T.cuff(`glove cuff ${i}`, place.p([0, 0, -1.75]), Z, [0.66, 1.02], { w: 0.24, t: 0.18, m: 'web', s: 0.6, n: 12, sides: 5, skin: sk });
  }
  T.strap('glove loop', null, [on(28, BELT, 0.3), on(33, BELT, 1.02), on(41, BELT, 1.22), on(51, BELT, 1.12), on(61, BELT, 1.2), on(69, BELT, 0.98), on(74, BELT, 0.3)], { w: 0.4, t: 0.14, seg: 14, sides: 5, m: 'web', s: 0.7, skin: only('root') });
}

/** The work helmet, hung on the back by its chin strap (joint `helmet`): a round shell with a ridge and a short brim, a lamp on its brow. */
function helmet(T, S, slab) {
  const sk = only('helmet'); const c = add(HELMET, [0, 0.72, -3.3]); const Z = unit([0, 0.975, 0.22]); const X = [-1, 0, 0]; const Y = cross(Z, X);   // Z out of the crown, Y the brow, up
  const place = { mirrored: false, p: (p) => add(c, add(mul(X, p[0]), add(mul(Y, p[1]), mul(Z, p[2])))), n: (n) => add(mul(X, n[0]), add(mul(Y, n[1]), mul(Z, n[2]))) }; const B = place.p;
  const f = field([-4, -4.4, -0.6], [4, 4.4, 4.2], 0.2); f.add(ell([3.35, 3.7, 3.2], [0, 0, 0]), 0).add(ell([0.7, 3.5, 3.6], [0, 0, 0]), 0.5);
  const [nx, ny, nz] = f.n; let i = 0; for (let q = 0; q < nz; q++) for (let b = 0; b < ny * nx; b++, i++) f.v[i] = Math.max(f.v[i], 0.05 - (f.lo[2] + q * f.h));
  S.surface('helmet', f, { tris: 620, place, skin: sk, ao: 0.2, crease: 0.3, paint: (p, n, { cav }) => ({ m: 'ochre', s: 0.54 - 0.3 * cav + 0.14 * n[2] + 0.12 * n[1] + (Math.abs(p[0]) < 0.5 ? 0.14 : 0) }) });
  slab('helmet brim', { nu: 26, nv: 2, th: 0.26, closed: true, ao: 0.35, skin: sk, out: () => Z, at: (u, w) => { const a = u * Math.PI * 2; const s = Math.sin(a); const cc = Math.cos(a); const e = w * (0.55 + 0.75 * Math.max(0, cc) ** 2); return B([s * (3.25 + e), cc * (3.6 + e), 0.3 - 0.28 * w]); }, paint: ({ face }) => ({ m: 'ochre', s: face === 'rim' ? 0.86 : face === 'in' ? 0.3 : 0.66 }) });
  T.cuff('helmet band', B([0, 0, 0.62]), Z, [3.36, 3.7], { w: 0.28, t: 0.12, m: 'suit', s: 0.6, n: 24, sides: 5, fwd: Y, skin: sk });
  const l = B([0, 3.5, 1.35]); const lo = unit(add(mul(Y, 0.85), mul(Z, 0.5))); T.cuff('lamp ring', l, lo, 0.78, { w: 0.34, t: 0.2, m: 'copper', s: 0.64, n: 14, sides: 5, skin: sk }); T.ball('lamp', l, 0.72, { out: lo, flat: 0.5, m: 'vest', s: 0.8, glow: 0.15, seg: 10, rings: 5, skin: sk });
}

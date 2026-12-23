// The Stormrunner (Stormrook, the pylon town): nineteen, carries messages from pylon to pylon just ahead of the storm and
// catches whatever electric Ewamon the lightning leaves behind.
//
// Reads as: hair swept up and over to one side in charged blades (plum on top, cyan under them and at the tips) beside a shaved
// flank with a bolt cut into it; a cropped violet storm shell with coral lining and a white zigzag; a copper-coil pack with two
// lightning rods, wired to a gauntlet; thin dark legs in big white coil-soled runners; three orbs on the sling.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, DEG, SKIN, SIDES, across, add, cloth, cone, cross, dot, ell, field, mix, mul, only, person, plan, rbox, rng, sg, spline, ss, sub, unit, wind } from './_human.mjs';

export const P = plan({ wide: 0.97, limb: 0.92, legs: 1.06, head: 1.07, spread: 1.15 });
export const RAMPS = {
  ...BASE, skin: SKIN.tan,
  hair: [[0, '#12081c'], [0.3, '#27113a'], [0.55, '#43205c'], [0.8, '#6a3786'], [1, '#a469c0']],
  fuzz: [[0, '#1c0f26'], [0.5, '#3a2246'], [1, '#5c3b66']],
  cyan: [[0, '#04454e'], [0.3, '#058c9c'], [0.6, '#0cd0dc'], [0.85, '#52f4f4'], [1, '#c4fff8']],
  iris: [[0, '#03404a'], [0.35, '#04a0b0'], [0.7, '#1ce8e4'], [1, '#c4fff6']],
  violet: [[0, '#300c4c'], [0.28, '#601c98'], [0.55, '#9036d4'], [0.8, '#b464f0'], [1, '#dcaaff']],   // far redder than it should read: the game's light pulls violet to blue
  coral: [[0, '#a02434'], [0.28, '#e2444a'], [0.55, '#ff5c4c'], [0.8, '#ff8268'], [1, '#ffb79c']],
  white: [[0, '#6c6274'], [0.28, '#aa9ea6'], [0.55, '#ddd2cc'], [0.8, '#f8f0e6'], [1, '#fffdf6']],
  plaster: [[0, '#b98a72'], [0.3, '#dcb394'], [0.6, '#fbe3c8'], [1, '#fff6e8']],
  dark: [[0, '#0d0a14'], [0.35, '#1f1a2c'], [0.65, '#37304a'], [1, '#6a6080']],
  copper: [[0, '#4a1a10'], [0.35, '#a04a22'], [0.65, '#de8442'], [0.85, '#ffb377'], [1, '#ffe2b8']],
  gem: [[0, '#04506e'], [0.5, '#0a98c4'], [0.8, '#34d2f2'], [1, '#a4f4ff']],
  gem2: [[0, '#8a1424'], [0.5, '#e84a26'], [0.8, '#ff8438'], [1, '#ffd08e']],
  gem3: [[0, '#3a1070'], [0.5, '#7e34dc'], [0.8, '#a866fa'], [1, '#dcb8ff']],
  spark: [[0, '#0a86ac'], [0.5, '#20d2f4'], [1, '#a8f6ff']],
};

/**
 * A blade of charged hair: a ridged top face in one ramp and a flat under face in another, with a clean V where the tip changes colour. `path`: [azimuth, elevation, lift] on the
 * scalp or { p, n } in head-local units.
 */
function blade(T, name, { path, W, th = 0.36, tipAt = 0.72, tone = 0, top = 'hair', tip = 'cyan', under = 'cyan', full = 0.42, close = 1.9, root = 0.72, twist = 0, nA = 6, nB = 3, skin }) {
  const q = path.map((a) => (Array.isArray(a) ? T.scalpAt(...a) : { p: P.h(a.p), n: a.n ?? unit(sub(a.p, [0, 0.6, 0.4])) }));
  const pts = q.map((x) => x.p); const N = q.map((x) => x.n); const k = P.k;
  const prof = (t) => (t < full ? mix(root, 1, ss(0, full, t)) : Math.max(0.01, 1 - ((t - full) / (1 - full)) ** close));
  const frame = (t) => { const e = 0.004; const tan = unit(sub(spline(pts, Math.min(1, t + e)), spline(pts, Math.max(0, t - e)))); let U = across(spline(N, t), tan); const a = twist * t * DEG; if (a) U = add(mul(U, Math.cos(a)), mul(cross(tan, U), Math.sin(a))); return { c: spline(pts, t), U, B: cross(tan, U) }; };
  const at = (t, s, side) => { const f = frame(t); const w = W * k * prof(t); const h = W * k * th * prof(t) ** 0.8; const z = side > 0 ? h * (1 - Math.abs(s) ** 1.4) : -0.62 * h * (1 - s * s); return add(f.c, add(mul(f.B, s * w), mul(f.U, z))); };
  const v = []; const I = [];
  const patch = (cols, side, t0, t1, n, paint) => {
    const o = v.length; const C = cols.length;
    for (let i = 0; i <= n; i++) for (const s of cols) {
      const a = t0(s); const t = mix(a, t1(s), i / n); const d = 0.012; const e = 0.05;
      const dt = sub(at(Math.min(0.985, t + d), s, side), at(Math.max(0, Math.min(0.985, t) - d), s, side)); const s1 = Math.min(1, s + e); const s0 = Math.max(-1, s - e); const ds = sub(at(Math.min(t, 0.97), s1, side), at(Math.min(t, 0.97), s0, side));
      let nn = unit(cross(dt, ds)); if (dot(nn, frame(t).U) * side < 0) nn = mul(nn, -1);
      const p = at(t, s, side); v.push({ p, n: nn, ...paint(t, s, i / n), skin: skin(p, t) });
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < C - 1; j++) { const a = o + i * C + j; I.push(a, a + C, a + 1, a + 1, a + C, a + C + 1); }
  };
  const tb = (s) => tipAt + 0.1 * (1 - Math.abs(s)) - 0.05 * s; const cols = [-1, -0.5, 0, 0.5, 1];
  const lit = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
  patch(cols, 1, () => 0, tb, nA, (t, s) => ({ m: top, ao: 0.5, s: mix(0.36, 0.6, ss(0, 0.6, t)) + 0.3 * lit(t, 0.4, 0.12) * (1 - Math.abs(s)) - 0.16 * s * s + tone }));
  patch(cols, 1, tb, () => 1, nB, (t, s, u) => ({ m: tip, ao: 0.25, s: 0.56 + 0.22 * u - 0.12 * s * s + 0.16 * (1 - Math.abs(s)) }));
  patch([-1, 0, 1], -1, () => 0, () => 1, nA, (t) => ({ m: under, ao: 0.3, s: mix(0.26, 0.56, ss(0.1, 0.9, t)) }));
  wind(v, I); T.M.push(name, v, I, { whole: true });
}

export function make({ ramps = {} } = {}) {
  const RP = { ...RAMPS, ...ramps };
  const S = sculpture(RP); const T = person(S, P, RP); const { J } = P; const R = rng(23); const j = (a) => (R() * 2 - 1) * a;
  const chest = only('chest'); const root = only('root');

  // ---- face: one brow up, a crooked smirk, a plaster over the nose
  T.head({ blush: 0.45, jaw: 0.9, chin: 0.98, cheek: 0.92, nose: 1.02, tris: 2100 });
  for (const s of SIDES) T.eye(s, { w: 1.14, h: 1.3, lid: s === 'L' ? 0.26 : 0.13, tilt: 0.2, wing: 0.36, lash: 0.27, irisR: [0.78, 1.0], look: [-0.06, 0], shut: true });
  T.brow('R', { z: 1.98, tilt: 0.12, arch: 0.38, w: 0.25, tone: 0.34, from: 0.75, to: 3.0 });
  T.brow('L', { z: 1.52, tilt: 0.3, arch: 0.1, w: 0.26, tone: 0.34, from: 0.72, to: 3.0 });
  {
    const y0 = (x) => -2.72 + 0.1 * x + 0.2 * ss(0.1, 1.15, x) + 0.05 * (x < 0 ? x * x : 0);
    const gape = (x) => 0.24 * Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (x + 0.05) / 1.12)))) ** 0.8;
    T.strip('mouth hole', { joint: 'mouth', lift: 0.05 * P.k, m: 'teeth', s: 0.85, n: 12, edge: (t) => { const x = mix(-0.05, 1.07, t); return [[x, y0(x) - gape(x)], [x, y0(x)]]; } });
    T.strip('mouth line', { joint: 'mouth', lift: 0.08 * P.k, m: 'lip', s: 0.08, n: 14, edge: (t) => { const x = mix(-0.66, 1.16, t); const q = 0.08 * (0.35 + 0.65 * Math.sin(Math.PI * t)); return [[x, y0(x) - q], [x, y0(x) + q * 0.6]]; } });
    T.strip('mouth under', { joint: 'mouth', lift: 0.085 * P.k, m: 'lip', s: 0.12, n: 10, edge: (t) => { const x = mix(-0.05, 1.12, t); const y = y0(x) - gape(x); const q = 0.045; return [[x, y - q], [x, y + q * 0.6]]; } });
    T.strip('mouth dimple', { joint: 'mouth', lift: 0.05 * P.k, m: 'skin', s: 0.28, n: 5, edge: (t) => { const z = mix(-2.68, -2.2, t); const x = 1.24 + 0.12 * Math.sin(Math.PI * t); const q = 0.045 * Math.sin(Math.PI * mix(0.12, 0.9, t)); return [[x - q, z], [x + q, z]]; } });
  }
  T.strip('plaster', { joint: 'head', lift: 0.1 * P.k, m: 'plaster', s: 0.62, n: 16, edge: (t) => { const x = mix(-0.8, 0.8, t); const h = 0.27 * Math.min(1, Math.sqrt(Math.max(0, 1 - Math.abs(x / 0.81) ** 7)) + 0.06); const z = -1.22 + 0.14 * x; return [[x, z - h], [x, z + h]]; } });
  T.strip('plaster pad', { joint: 'head', lift: 0.15 * P.k, m: 'plaster', s: 0.2, n: 6, edge: (t) => { const x = mix(-0.27, 0.27, t); const z = -1.22 + 0.14 * x; return [[x, z - 0.17], [x, z + 0.17]]; } });
  for (const [x, z, r] of [[1.45, -2.0, 0.1], [1.95, -1.78, 0.085], [2.4, -2.05, 0.09], [1.9, -2.3, 0.075], [2.75, -1.7, 0.07]]) for (const o of [1, -1]) T.fan(`freckle${o}${x}`, { cx: o * x + (o < 0 ? 0.12 : 0), cz: z + (o < 0 ? 0.08 : 0), n: 6, rings: 1, lift: 0.05 * P.k, joint: 'head', inside: (a, b) => Math.hypot(a - o * x - (o < 0 ? 0.12 : 0), b - z - (o < 0 ? 0.08 : 0)) < r, paint: () => ({ m: 'skin', s: 0.36 }) });

  // ---- hair: the shaved flank with its bolt, then blades from a parting on their right, up and over to the left
  T.scalp({ th: 0.2, front: 2.75, temple: 0.1, nape: -3.3, side: -0.16, tris: 640, m: 'fuzz', paint: (p, n) => ({ m: 'fuzz', s: 0.5 + 0.16 * n[2] }) });
  {
    const pt = (az, el) => T.scalpAt(az, el, 0.05).p;
    T.line('bolt', T.cap, [pt(-52, 27), pt(-80, 34), pt(-76, 17), pt(-112, 26), pt(-108, 8), pt(-146, 14)], { line: true, w: (t) => 0.27 * (1 - 0.6 * t), m: 'cyan', s: 0.62, seg: 30, lift: 0.06, skin: only('head') });
  }
  const sk = (jn, a = 0.3, b = 0.85) => (p, t) => { const q = 0.9 * ss(a, b, t); return [['head', 1 - q], [jn, q]]; };
  const B = (n, W, jn, path, o = {}) => blade(T, `hair ${n}`, { path, W, tone: j(0.05), skin: sk(jn), ...o });
  const f = (x, y, z, n) => ({ p: [x, y, z], n: n && unit(n) }); const FR = [0.1, -0.85, 0.55]; const UP = [0, -0.45, 0.9]; const BK = [0.15, 0.55, 0.85]; const RE = [0.4, 0.85, 0.35]; const LE = [0.9, 0.1, 0.4];
  // the under layer: all cyan, a little longer than what lies on it
  B('u0', 1.3, 'hairF', [[34, 36, 0.1], [54, 22, 0.5], f(5.7, -2.6, 0.6, [0.7, -0.7, 0]), f(7.4, -2.8, -1.2, [0.6, -0.8, 0])], { top: 'cyan' });
  B('u1', 1.5, 'hairB', [[84, 40, 0.1], [90, 18, 0.5], f(5.7, 2.2, -1.2, LE), f(6.6, 3.0, -3.6, LE)], { top: 'cyan' });
  B('u2', 1.5, 'hairB', [[134, 36, 0.1], [136, 8, 0.5], f(4.5, 5.6, -2.4, RE), f(5.6, 6.8, -5.4, RE)], { top: 'cyan' });
  // the low row: over their left ear and round the back of the neck
  B('l1', 1.7, 'hairB', [[70, 50, 0.2], [76, 26, 0.9], f(6.0, 0.0, 0.6, LE), f(7.6, 0.4, -2.0, LE)]);
  B('l2', 1.8, 'hairB', [[106, 48, 0.2], [110, 20, 0.9], f(5.6, 3.6, -0.8, LE), f(7.2, 4.9, -3.8, LE)]);
  B('l3', 1.8, 'hairB', [[142, 46, 0.2], [144, 16, 0.9], f(3.5, 6.0, -1.6, RE), f(4.4, 7.4, -5.0, RE)]);
  B('l4', 1.7, 'hairB', [[176, 44, 0.2], [174, 14, 0.7], f(0.7, 6.4, -1.8, [0, 1, 0.1]), f(1.2, 7.3, -5.0, [0, 1, 0.1])]);
  // the middle row: out to the left
  B('m1', 1.9, 'hairF', [[24, 66, 0.3], [54, 50, 1.4], f(5.6, -0.9, 3.7, [0.4, -0.5, 0.8]), f(8.4, -0.8, 3.2, [0.3, -0.5, 0.8]), f(10.6, -0.2, 1.6, [0.4, -0.5, 0.8])]);
  B('m2', 2.0, 'hairB', [[104, 66, 0.3], [108, 44, 1.4], f(5.8, 3.5, 3.0, [0.6, 0.4, 0.7]), f(8.2, 5.0, 1.8, [0.6, 0.4, 0.7]), f(9.8, 6.4, -0.6, [0.6, 0.4, 0.7])]);
  B('m3', 1.9, 'hairB', [[160, 66, 0.3], [160, 40, 1.4], f(2.4, 6.9, 2.0, RE), f(4.2, 8.6, -0.2, RE), f(5.0, 9.4, -3.2, RE)]);
  // the dark mass the crest stands on: without it you look right through between the roots
  T.garment('hair core', { lo: P.h([-4, -5, 1.5]), hi: P.h([4.6, 6.6, 8]), h: 0.3, tris: 150, m: 'hair', whole: true, skin: only('head'), add: [[ell(mul([2.2, 3.7, 2.3], P.k), P.h([0.3, 0.9, 4.6])), 0], [ell(mul([2.7, 2.3, 2.5], P.k), P.h([-0.3, 3.7, 3.4])), 1.2]], paint: () => ({ m: 'hair', s: 0.4 }) });
  // the crest: a fan that leaves the parting ever steeper, so the tips step up into the air
  B('c1', 1.9, 'hairF', [[-64, 60, -0.7], [-58, 74, 1.6], f(0.2, -1.8, 8.0, [-0.5, -0.5, 0.7]), f(3.6, -2.2, 10.0, [-0.4, -0.5, 0.8]), f(8.2, -1.6, 10.2, [0, -0.5, 0.9])], { th: 0.5, root: 0.38 });
  B('c5', 1.0, 'hairF', [[-60, 66, -0.7], [-54, 82, 1.2], f(1.4, -2.6, 7.7, [-0.3, -0.7, 0.6]), f(4.4, -3.0, 8.6, [-0.2, -0.7, 0.7]), f(7.8, -2.4, 8.4, [0, -0.7, 0.7])], { th: 0.5, root: 0.38 });
  B('c2', 2.0, 'hairB', [[-104, 58, -0.7], [-118, 74, 1.5], f(1.2, 1.8, 8.0, [-0.3, 0.5, 0.8]), f(5.0, 2.8, 8.8, [-0.1, 0.5, 0.85]), f(9.4, 4.0, 7.2, BK)], { th: 0.5, root: 0.38 });
  B('c3', 1.9, 'hairB', [[-140, 56, -0.7], [-156, 62, 1.4], f(1.0, 5.4, 6.3, [0.1, 0.8, 0.6]), f(4.2, 7.4, 5.4, [0.2, 0.8, 0.6]), f(7.4, 8.8, 2.8, [0.3, 0.8, 0.5])], { th: 0.46, root: 0.38 });
  B('c4', 1.4, 'hairB', [[-158, 50, -0.7], [-166, 36, 0.8], f(-0.6, 6.7, 1.8, [0, 0.95, 0.3]), f(0.4, 8.0, -0.8, [0, 0.95, 0.3]), f(1.4, 8.6, -3.4, [0, 0.95, 0.3])], { root: 0.38 });
  // the edge of the shave: short blades combed straight up, over the roots of the crest
  [[-50, 1.1, -3.5, 6.6], [-68, 1.45, -2.0, 7.7], [-92, 1.55, 0.2, 7.9], [-118, 1.45, 2.6, 7.2], [-142, 1.25, 4.6, 5.8]].forEach(([a, w, y, z], i) => B(`e${i}`, w, i < 2 ? 'hairF' : 'hairB', [[a + 3, 36, -0.75], [a, 50, 0.3], f(-2.15, y * 0.95, z - 1.7, [-0.9, 0, 0.45]), f(-0.6 + j(0.3), y, z + 0.6, [-0.8, 0, 0.6])], { tip: 'hair', under: 'hair', th: 0.42, root: 0.3, full: 0.55, tone: -0.02, nA: 5, nB: 2 }));
  // the front: broad steps across the brow, each breaking off past the temple
  B('c0', 1.65, 'hairF', [[-50, 54, -0.7], [-32, 62, 1.5], f(1.4, -3.7, 6.3, [-0.1, -0.85, 0.55]), f(5.0, -4.1, 7.2, FR), f(9.0, -3.5, 6.6, FR)], { th: 0.5, root: 0.38 });
  B('f2', 0.9, 'hairF', [[-30, 56, -0.7], [0, 52, 1.6], f(3.6, -4.3, 4.9, FR), f(6.4, -4.3, 5.0, FR), f(9.0, -3.8, 4.0, FR)], { th: 0.5, root: 0.38 });
  B('f1', 1.5, 'hairF', [[-46, 46, -0.7], [-24, 46, 1.4], [12, 41, 1.9], f(4.7, -4.2, 3.2, FR), f(8.4, -3.9, 1.9, FR)], { nA: 8, th: 0.46, root: 0.38 });
  B('f0', 1.15, 'head', [[-38, 38, -0.7], [-16, 34, 1.0], [14, 28, 1.3], [44, 16, 1.5], f(6.1, -4.1, -0.8, FR)], { nA: 8, th: 0.42, root: 0.38 });
  B('f3', 0.62, 'head', [[-6, 34, 0.5], [18, 26, 1.7], [38, 14, 1.8], f(4.9, -4.3, -0.6, FR)], { nA: 5, th: 0.5, root: 0.4, tipAt: 0.6 });

  // ---- undershirt: black, high at the neck, bare of the jacket at the waist
  T.garment('undershirt', { lo: [-3.8, -3.0, 19], hi: [3.8, 3.2, 32], tris: 340, m: 'dark', skin: T.near(['root', 'chest', 'neck']),
    add: [[ell([2.6, 1.8, 3.0], [0, 0, 21.8]), 0], [ell([2.9, 1.9, 3.0], [0, 0.05, 26]), 1.5], [cone([0, 0.35, 28], [0, 0.25, 31.4], 1.75, 1.45), 0.9]], cut: (x, y, z) => z - 31.0 - 0.1 * y, paint: cloth('dark', { s: 0.5 }) });

  // ---- the storm shell: cropped, blown up, sleeves shoved to the elbow
  const dir = {}; const end = {}; const L0 = {};
  for (const s of SIDES) { dir[s] = unit(sub(J.elbow[s], J.shoulder[s])); L0[s] = Math.hypot(...sub(J.elbow[s], J.shoulder[s])); end[s] = add(J.elbow[s], mul(dir[s], -0.35)); }
  const alongArm = (x, y, z) => { const s = x > 0 ? 'L' : 'R'; return dot(sub([x, y, z], J.shoulder[s]), dir[s]); };
  const hemZ = 21.9; 
  
  const at = (s, k) => add(J.shoulder[s], mul(dir[s], k)); const endCut = (s) => (x, y, z) => dot(sub([x, y, z], end[s]), dir[s]);
  // the body of the shell only follows an arm at the very shoulder: lower down a lifted arm would drag the zigzag with it
  const trunk = T.near(['chest', 'root'], 1.3); const shellW = (p) => { const a = 0.45 * ss(3.0, 4.3, Math.abs(p[0])) * ss(26.6, 28.6, p[2]); return [...trunk(p).map(([q, w]) => [q, w * (1 - a)]), [p[0] > 0 ? 'armL' : 'armR', a * trunk(p).reduce((x, y) => x + y[1], 0)]]; };
  const jf = T.garment('shell', { lo: [-5.6, -4.2, 20.6], hi: [5.6, 4.4, 31], h: 0.19, tris: 1400, m: 'violet', crease: 1.0, whole: true, skin: shellW,
    add: [[ell([3.75, 2.75, 2.5], [0, 0.15, 23.4]), 0], [ell([3.95, 2.8, 3.2], [0, 0.25, 26.1]), 1.6], [cone([-3.0, 0.35, P.shZ - 0.5], [3.0, 0.35, P.shZ - 0.5], 1.5), 1.4]],
    folds: (x, y, z) => -0.2 * Math.exp(-(((z - 26.7 - 0.25 * Math.abs(x)) / 0.2) ** 2)) + 0.12 * ss(24.4, 22, z) * Math.sin(Math.atan2(x, -y) * 9 + z),
    cut: (x, y, z) => Math.max(hemZ - z, z - 30.3), paint: cloth('violet', { s: 0.6, cav: 1.0, ridge: 0.45 }) });
  for (const s of SIDES) { const o = sg(s); const m = s === 'L' ? 'coral' : 'violet';
    const slf = T.garment(`sleeve ${s}`, { lo: o > 0 ? [1.6, -3, 22.2] : [-9.4, -3, 22.2], hi: o > 0 ? [9.4, 4, 31.4] : [-1.6, 4, 31.4], h: 0.19, tris: 880, m, crease: 1.0, skin: T.near(['chest', `arm${s}`], 1.6),
      add: [[cone(at(s, 0.1), at(s, 1.0), 1.78, 1.95), 0], [cone(at(s, 1.4), at(s, 3.6), 2.02, 1.98), 0.6], [cone(at(s, 3.6), at(s, 5.2), 1.9, 1.45), 0.6]],
      folds: (x, y, z) => { const t = alongArm(x, y, z); return -0.36 * Math.exp(-(((t - 2.1) / 0.3) ** 2)) + 0.12 * ss(3.2, 4.2, t) * Math.sin(t * 5.5 + y * 1.2 + x) + 0.07 * Math.sin(x * 1.7 + z * 1.3 + y * 2); },
      cut: endCut(s), paint: cloth(m, { s: s === 'L' ? 0.7 : 0.62, cav: 0.9, ridge: 0.45 }) });
    if (s === 'R') { const b = [[-0.75, 0.5], [0.35, 1.7], [-0.25, 2.0], [0.85, 3.6]]; const side = unit(across([-1, -0.55, 0.2], dir[s])); const w = cross(side, dir[s]); T.line('sleeve bolt', slf, b.map(([u, v]) => add(add(at(s, v + 0.55), mul(side, 1.95)), mul(w, u))), { line: true, w: (q) => 0.34 * (1 - 0.75 * Math.abs(q - 0.45) * 1.6), m: 'white', s: 0.85, seg: 24, lift: 0.09, across: 2, skin: T.near(['chest', 'armR'], 1.6) }); } }
  // the reflective zigzag, right round the body
  const zz = (a) => { const u = ((a / (Math.PI * 2)) * 9 + 20.25) % 1; return u < 0.68 ? mix(-0.62, 0.62, u / 0.68) : mix(0.62, -0.62, (u - 0.68) / 0.32); };
  T.panel('zigzag', jf, { lo: [-4.8, -3.8, 22.2], hi: [4.8, 4.2, 26.4], h: 0.15, th: 0.2, tris: 900, m: 'white', colour: 0.2, skin: shellW, cut: (x, y, z) => Math.max((Math.abs(z - 24.3 - zz(Math.atan2(x, -y))) - 0.5) * 0.75, Math.abs(x) - 4.3), paint: cloth('white', { s: 0.86, cav: 0.4 }) });
  T.ring('hem', jf, { z: hemZ + 0.05, n: 30, w: 0.42, t: 0.24, off: -0.02, m: 'coral', s: 0.6, skin: T.near(['chest', 'root']) });
  for (const s of SIDES) T.cuff(`cuff ${s}`, end[s], dir[s], [1.45, 1.45], { w: 0.42, t: 0.3, m: s === 'L' ? 'violet' : 'coral', s: 0.6, n: 16, sides: 7, skin: T.near([`arm${s}`]) });

  // ---- the collar: tall, stiff, open in front of the chin, coral inside
  const cr = (z) => mix(3.05, 3.95, ss(29, 34, z)); const cc = 0.35;
  T.garment('collar', { lo: [-5.2, -5.2, 28], hi: [5.2, 5.4, 35.4], h: 0.19, tris: 800, m: 'violet', whole: true, hollow: 0, skin: (p) => { const t = 0.35 * ss(30, 33.5, p[2]); return [['chest', 1 - t], ['neck', t]]; }, crease: 0.6,
    add: [[{ d: (x, y, z) => { const a = Math.atan2(x, -(y - cc)); const puff = 0.32 + 0.14 * Math.sin(Math.PI * Math.min(1, Math.max(0, (z - 29) / 2.2))) + 0.05 * Math.max(0, Math.sin(Math.PI * (z - 31.2) / 2.6)) - 0.1 * Math.exp(-(((z - 31.2) / 0.2) ** 2)); return (Math.abs(Math.hypot(x, (y - cc) * 1.04) - cr(z)) - puff) * 0.9; }, lo: [-5.2, -5.2, 28], hi: [5.2, 5.4, 35.4] }, 0]],
    cut: (x, y, z) => { const front = -(y - cc); const top = 33.3 + 0.35 * ss(1, -4, front) - 0.5 * Math.exp(-((x / 2.6) ** 2)) * (front < 0 ? 1 : 0); const gap = front > 0 ? 0.12 + 2.55 * ss(29.6, 33.2, z) - Math.abs(x + 0.35 * ss(31, 29, z)) : -1; return Math.max(28.7 - z, z - top, gap); },
    paint: (p, n, q) => { const r = unit([p[0], p[1] - cc, 0]); const inn = Math.hypot(p[0], (p[1] - cc) * 1.04) < cr(p[2]) - 0.02 && dot(n, r) < 0.6; return cloth(inn ? 'coral' : 'violet', { s: inn ? 0.62 : 0.6 })(p, n, q); }, colour: 1.1 });

  {
    const on = (x, z, o) => [x, cc - o * Math.sqrt(Math.max(0, cr(z) ** 2 - x * x)) / 1.04, z]; const topAt = (x, front) => 33.3 + 0.35 * ss(1, -4, front) - 0.5 * Math.exp(-((x / 2.6) ** 2)) * (front < 0 ? 1 : 0);
    const half = (o) => { const out = Array.from({ length: 9 }, (_, i) => { const z = mix(28.8, 32.9, i / 8); const x = o * (0.12 + 2.55 * ss(29.6, 33.2, z)) - 0.35 * ss(31, 29, z); return on(x, z, 1); }); for (let i = 1; i <= 8; i++) { const a = mix(42, 180, i / 8) * DEG; const x = o * Math.sin(a) * cr(33.4); const y = -Math.cos(a) * cr(33.4) / 1.04; out.push([x, cc + y, topAt(x, -y)]); } return out; };
    const L = half(1); const Q = half(-1); S.sweep('collar piping', { pts: [...L, ...Q.reverse().slice(1)], seg: 46, sides: 5, ao: 0.25, up: (u) => { const p = spline([...L, ...Q.slice(1)], u); return unit([p[0], p[1] - cc, 0.3]); }, width: () => 0.32, thick: 0.56, skin: (p) => { const q = 0.35 * ss(30, 33.5, p[2]); return [['chest', 1 - q], ['neck', q]]; }, paint: ({ top }) => ({ m: 'coral', s: 0.62 + 0.12 * top }) });
  }

  // ---- arms: bare on the right, the gauntlet on the left
  for (const s of SIDES) {
    const o = sg(s); const el = J.elbow[s]; const wr = J.wrist[s]; const d = unit(sub(wr, el)); const xs = [o * 4.6, o * 10].sort((a, b) => a - b);
    T.garment(`forearm ${s}`, { lo: [xs[0], -2.8, 17.6], hi: [xs[1], 3.2, 25.4], h: 0.18, tris: s === 'L' ? 160 : 300, m: 'skin', ao: 0.4, skin: T.near([`arm${s}`, `fore${s}`]),
      add: [[cone(add(el, mul(dir[s], -1.4)), el, 0.92, 0.84), 0], [cone(el, wr, 0.84, 0.6), 0.4], [ell([0.86, 0.86, 1.4], add(el, mul(sub(wr, el), 0.28))), 0.6]], paint: (p, n, { cav }) => ({ m: 'skin', s: 0.76 - 0.6 * cav + 0.05 * n[2] }) });
    T.hand(s, { curl: s === 'L' ? [0.3, 0.4, 0.48, 0.55] : [0.42, 0.5, 0.56, 0.6], tris: 560, paint: (p, n, { cav, ridge }) => (p[2] < 2.25 && !(p[0] > 0.95 && p[2] > 1.35) ? { m: 'dark', s: 0.56 - 0.6 * cav + 0.3 * (ridge - 0.3) } : { m: 'skin', s: 0.8 - 0.7 * cav }) });
    if (s === 'R') { T.cuff('wristband', add(wr, mul(d, -0.75)), d, 0.78, { w: 0.62, t: 0.18, m: 'coral', s: 0.6, n: 14, sides: 6, skin: only('foreR') }); }
  }
  const gd = unit(sub(J.wrist.L, J.elbow.L)); const gAt = (t) => add(J.elbow.L, mul(sub(J.wrist.L, J.elbow.L), t)); const gOut = across(unit([0.62, -0.78, 0.1]), gd); const fL = only('foreL');
  T.garment('gauntlet', { lo: [4.8, -3.4, 17.6], hi: [10, 3, 24.6], h: 0.17, tris: 340, m: 'white', skin: fL, add: [[cone(gAt(0.3), gAt(0.93), 1.18, 0.98), 0]], cut: (x, y, z) => { const t = dot(sub([x, y, z], J.elbow.L), gd); return Math.max(1.0 - t, t - 4.75); }, paint: cloth('white', { s: 0.7 }) });
  for (const [i, t, m] of [[0, 0.24, 'violet'], [1, 0.92, 'violet']]) T.cuff(`gauntlet rim${i}`, gAt(t), gd, i ? 0.98 : 1.16, { w: 0.34, t: 0.26, m, s: 0.6, n: 14, sides: 6, skin: fL });
  const gauge = add(gAt(0.58), mul(gOut, 1.05));
  T.cuff('gauge ring', add(gauge, mul(gOut, 0.12)), gOut, 0.84, { w: 0.24, t: 0.24, m: 'copper', s: 0.6, n: 16, sides: 6, fwd: gd, skin: fL });
  T.ball('gauge glass', gauge, 0.82, { out: gOut, flat: 0.34, skin: fL, seg: 14, rings: 6, ao: 0.1, paint: (c) => { const r = Math.hypot(c[0], c[1]); const needle = Math.abs(c[0] * 0.8 - c[1] * 0.6) < 0.14 && c[0] * 0.6 + c[1] * 0.8 > -0.1; return needle && r < 0.8 ? { m: 'ink', s: 0.1 } : { m: 'spark', s: r > 0.75 ? 0.25 : 0.55, glow: 0.3 }; } });

  // ---- legs: thin and dark, short loose shorts, one knee guard
  T.garment('tights', { lo: [-4.6, -2.6, 3.8], hi: [4.6, 3.2, 20], h: 0.2, tris: 820, m: 'dark',
    add: [[ell([2.6, 1.8, 1.6], [0, 0.1, 19]), 0], ...SIDES.map((s) => [cone(J.hip[s], J.knee[s], 1.5, 1.14), 0.6]), ...SIDES.map((s) => [cone(J.knee[s], add(J.ankle[s], [0, 0, 1.2]), 1.08, 0.88), 0.4]), ...SIDES.map((s) => [ell([1.0, 1.08, 2.0], add(J.knee[s], [sg(s) * 0.12, 0.62, -2.5])), 0.8])],
    paint: (p, n, q) => { return cloth('dark', { s: 0.6 })(p, n, q); } });
  const legC = (s) => add(J.hip[s], [sg(s) * 0.25, -0.1, -4.2]);
  const sf = T.garment('shorts', { lo: [-5.4, -3.6, 13.6], hi: [5.4, 3.8, 21.6], h: 0.2, tris: 900, m: 'violet',
    add: [[ell([3.05, 2.2, 2.4], [0, 0.1, 19.8]), 0], [ell([2.4, 1.7, 1.4], [0, 0.1, 17.9]), 0.8], ...SIDES.map((s) => [cone(add(J.hip[s], [0, 0, -0.4]), add(legC(s), [0, 0, -1.6]), 1.9, 2.05), 0.5])],
    folds: (x, y, z) => 0.16 * ss(19.4, 16, z) * Math.sin(Math.atan2(Math.abs(x) - 2.1, -y) * 4 + z * 0.7) + 0.1 * ss(16, 19, z) * Math.sin(z * 2.4 + Math.abs(x) * 1.6),
    cut: (x, y, z) => Math.max(15.0 + 0.3 * Math.max(0, Math.abs(x) - 2.4) - z, z - 20.9), paint: cloth('violet', { s: 0.36, cav: 0.9 }) });
  T.panel('shorts stripe', sf, { lo: [-5.4, -3.6, 14.6], hi: [5.4, 3.8, 20.4], th: 0.12, tris: 320, m: 'coral', cut: (x, y, z) => Math.max(Math.abs(y - 0.1) - 0.5 - 0.09 * (20 - z), 2.4 - Math.abs(x), z - 20.0), paint: cloth('coral', { s: 0.58 }) });
  const hf = T.garment('hip', { build: false, lo: [-5, -4, 17], hi: [5, 4, 23], h: 0.25, add: [[ell([3.0, 2.15, 2.3], [0, 0.1, 19.9]), 0]] });
  T.ring('belt', hf, { z: 20.35, w: 0.42, t: 0.17, off: 0.12, m: 'white', s: 0.66, sides: 7, skin: root });
  T.garment('buckle', { lo: [-1.4, -3.4, 19.4], hi: [1.4, -1.4, 21.4], h: 0.12, tris: 90, m: 'violet', skin: root, add: [[rbox([0.72, 0.26, 0.52], [0, -2.34, 20.35], 0.16), 0]], paint: cloth('violet', { s: 0.6 }) });
  {
    const kn = J.knee.R; const kf = T.garment('kneefield', { build: false, lo: [kn[0] - 2.4, -4.4, 7.4], hi: [kn[0] + 2.4, 3, 14.6], h: 0.2, add: [[cone(J.hip.R, kn, 1.5, 1.2), 0], [cone(kn, J.ankle.R, 1.16, 0.95), 0.3], [ell([1.0, 0.7, 1.2], add(kn, [0, -0.85, 0.1])), 0.6], [ell([1.02, 1.12, 2.0], add(kn, [-0.12, 0.62, -2.5])), 0.8]] });
    const kW = (p) => { const t = ss(kn[2] - 0.8, kn[2] + 0.8, p[2]); return [['shinR', 1 - t], ['legR', t]]; };
    T.panel('knee band', kf, { lo: [kn[0] - 2.2, -2.8, 8.2], hi: [kn[0] + 2.2, 2.4, 13.4], th: 0.24, tris: 180, m: 'violet', skin: T.near(['legR', 'shinR']), cut: (x, y, z) => Math.abs(z - kn[2]) - 0.95, paint: cloth('violet', { s: 0.56 }) });
    T.panel('knee guard', kf, { lo: [kn[0] - 2.1, -3.2, 8.2], hi: [kn[0] + 2.1, 0.4, 13.6], th: 0.55, tris: 240, m: 'coral', skin: kW, cut: (x, y, z) => { const v = z - kn[2]; return Math.max(Math.abs(x - kn[0]) - 1.12 - 0.12 * v, Math.abs(v) - 1.55 + 0.45 * Math.abs(x - kn[0]) * (v < 0 ? 1.3 : 0.5), y + 0.15); }, paint: cloth('coral', { s: 0.62 }) });
  }

  // ---- the runners: big, high, on stacked coils
  for (const s of SIDES) {
    const o = sg(s); const a = 8 * DEG * o; const ank = J.ankle[s]; const k = J.knee[s]; const top = 6.4;
    const pl = { p: (q) => add([ank[0], ank[1], 0], [Math.cos(a) * q[0] - Math.sin(a) * q[1], Math.sin(a) * q[0] + Math.cos(a) * q[1], q[2]]), n: (v) => [Math.cos(a) * v[0] - Math.sin(a) * v[1], Math.sin(a) * v[0] + Math.cos(a) * v[1], v[2]], mirrored: false };
    const g = (z) => Math.max(0, (z - 2.6) / (k[2] - 2.6)); const place = { mirrored: false, n: pl.n, p: (q) => add(pl.p(q), [(k[0] - ank[0]) * g(q[2]), (k[1] - ank[1]) * g(q[2]), 0]) };
    const W = (p) => { const t = ss(2.6, 4.2, p[2]); return [[`foot${s}`, 1 - t], [`shin${s}`, t]]; }; const foot = only(`foot${s}`);
    const behind = (x, y, z) => (z - 4.15) * 0.72 + (y + 1.7) * 0.7 + 0.6 * ss(3.4, 1.8, z);
    const lo = [-2.8, -6.2, -0.4]; const hi = [2.8, 3.4, 7.2];
    const bf = T.garment(`boot ${s}`, { lo, hi, h: 0.18, tris: 540, m: 'white', place, skin: W, ao: 0.4, crease: 0.7,
      add: [[ell([1.9, 2.1, 1.55], [0, -3.0, 2.5]), 0], [ell([1.62, 1.8, 1.7], [0, 0.45, 2.6]), 0.9], [cone([0, -2.0, 2.7], [0, -0.35, 4.4], 1.28, 1.36), 0.8], [cone([0, 0.15, 3.2], [0, 0.25, top], 1.42, 1.66), 0.6]],
      folds: (x, y, z) => 0.1 * ss(3, 4, z) * ss(6, 5, z) * Math.sin(z * 4 + y), cut: (x, y, z) => Math.max(1.6 - z, z - top), colour: 1.2, paint: (p, n, q) => (behind(...p) > 0.12 ? cloth('violet', { s: 0.62 }) : cloth('white', { s: 0.76 }))(p, n, q) });
    T.panel(`boot heel ${s}`, bf, { lo: [-2.7, -3.6, 1.5], hi: [2.7, 3.0, 6.8], th: 0.2, tris: 300, m: 'violet', place, skin: W, cut: (x, y, z) => -behind(x, y, z), paint: cloth('violet', { s: 0.62 }) });
    T.panel(`boot toe ${s}`, bf, { lo: [-2.7, -6.0, 1.0], hi: [2.4, -1.8, 3.8], th: 0.14, tris: 160, m: 'violet', place, skin: foot, cut: (x, y, z) => Math.max(z - 2.55 + 0.18 * (y + 3), y + 2.6), paint: cloth('violet', { s: 0.6 }) });
    T.cuff(`boot collar ${s}`, place.p([0, 0.25, top - 0.05]), [0, 0, 1], 1.7, { w: 0.55, t: 0.4, m: 'violet', s: 0.6, n: 16, sides: 7, skin: only(`shin${s}`) });
    T.panel(`boot strap ${s}`, bf, { lo: [-2.7, -4.8, 2], hi: [2.7, 1.9, 6.2], th: 0.34, tris: 240, m: 'coral', place, skin: W, cut: (x, y, z) => Math.max(Math.abs((z - 4.15) * 0.72 + (y + 1.7) * 0.7) - 0.52, 2.5 - z), paint: cloth('coral', { s: 0.6 }) });
    T.tube(`boot tab ${s}`, [[0, 1.7, 5.4], [0, 2.3, 6.3], [0, 2.3, 7.35]].map(place.p), { seg: 4, sides: 6, m: 'coral', s: 0.6, up: [0, 1, 0], width: () => 0.45, thick: 0.17, skin: only(`shin${s}`) });
    // the sole: ribs like a wound spring, a cyan line in the groove
    const out2 = (x, y) => Math.min(bf.at(x, y, 2.1), bf.at(x, y, 2.5));
    const sole = field([-2.9, -6.3, -0.4], [2.9, 3.5, 2.2], 0.16); { let i = 0; const [nx, ny, nz] = sole.n; for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let q = 0; q < nx; q++, i++) { const x = -2.9 + q * 0.16; const y = -6.3 + b * 0.16; const z = -0.4 + c * 0.16; const rib = Math.abs(Math.sin(Math.PI * z / 0.64)); sole.v[i] = Math.max(out2(x, y) - 0.02 - 0.34 * rib ** 0.7, z - 1.92, -z); } }
    S.surface(`sole ${s}`, sole, { tris: 760, place: pl, skin: foot, ao: 0.3, crease: 0.4, colour: 1.4, paint: (p, n) => ({ m: p[2] < 0.64 ? 'dark' : p[2] < 1.28 ? 'coral' : 'white', s: (p[2] < 0.64 ? 0.55 : 0.64) + 0.2 * n[2] }) });
    const loop = Array.from({ length: 24 }, (_, i) => { const e = (i / 24) * Math.PI * 2; const dd = [Math.sin(e), -Math.cos(e)]; let r0 = 0; let r1 = 5.0; for (let q = 0; q < 20; q++) { const m = (r0 + r1) / 2; if (out2(dd[0] * m, -1.1 + dd[1] * m) < 0.16) r0 = m; else r1 = m; } return pl.p([dd[0] * r0, -1.1 + dd[1] * r0, 1.28]); });
    S.sweep(`sole line ${s}`, { pts: [loop[23], ...loop, loop[0], loop[1]], seg: 26, sides: 4, caps: false, ao: 0, skin: foot, up: [0, 0, 1], width: () => 0.12, thick: 0.11, paint: () => ({ m: 'spark', s: 0.6, glow: 0.4 }) });
  }

  // ---- the sling with three orbs, over their right shoulder to the left hip
  const over = T.garment('over', { build: false, lo: [-5.4, -4.6, 20], hi: [5.4, 5, 31], h: 0.24, add: [[ell([3.9, 2.9, 2.6], [0, 0.15, 23.4]), 0], [ell([4.05, 2.92, 3.2], [0, 0.25, 26.1]), 1.6], [cone([-3.0, 0.35, P.shZ - 0.5], [3.0, 0.35, P.shZ - 0.5], 1.68), 1.4]] });
  const sling = T.strap('sling front', over, [[-2.6, 0.4, 30.2], [-2.3, -2.0, 28.4], [-0.6, -3.0, 26.2], [1.9, -2.7, 23.8], [3.6, -0.3, 23.0]], { w: 0.62, t: 0.16, off: 0.24, m: 'dark', s: 0.62, seg: 20, skin: chest });
  T.strap('sling back', over, [[-2.6, 0.4, 30.2], [-2.3, 2.4, 28.6], [-1.0, 3.2, 27.0], [1.8, 3.0, 24.4], [3.6, -0.3, 23.0]], { w: 0.62, t: 0.16, off: 0.24, m: 'dark', s: 0.62, seg: 16, skin: chest });
  [['gem2', 0.44], ['gem', 0.6], ['gem3', 0.76]].forEach(([gem, t], i) => { const q = spline(sling, t); const n = over.grad(...q, 0.5); T.orb(`orb${i}`, add(q, mul(n, 0.42)), 0.95, { out: add(n, [0, 0, 0.12]), gem, metal: 'copper', glow: 0.1, skin: chest }); });

  // ---- the pack: a copper coil between ceramic caps, two rods
  const pk = [0, 4.35, 26.3];
  T.garment('pack', { lo: [-3, 2, 22.6], hi: [3, 6.4, 30], h: 0.2, tris: 420, m: 'dark', skin: chest, add: [[rbox([2.0, 1.05, 2.5], pk, 0.6), 0]], sub: [[cone([0, 5.7, 24.7], [0, 5.7, 27.9], 1.25), 0.2]], paint: cloth('dark', { s: 0.62 }) });
  T.tube('coil', Array.from({ length: 61 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [Math.cos(a) * 1.02, 5.5 + Math.sin(a) * 1.02, 24.75 + (i / 60) * 3.1]; }), { r: 0.27, seg: 60, sides: 4, m: 'copper', s: 0.58, skin: chest, up: [0, 0, 1], ao: 0.35 });
  T.tube('coil core', [[0, 5.5, 24.2], [0, 5.5, 28.4]], { r: 0.72, seg: 1, sides: 8, m: 'spark', s: 0.3, glow: 0.35, skin: chest });
  for (const [i, z] of [[0, 24.2], [1, 28.4]]) T.ball(`coil cap${i}`, [0, 5.5, z], 1.32, { m: 'white', out: [0, 0, 1], flat: 0.34, seg: 12, rings: 5, skin: chest });
  const rod = (n, pts, disks) => {
    const W2 = (p, { t }) => { const a = ss(0.05, 0.3, t); const b = ss(0.42, 0.72, t); return [['chest', 1 - a], [`rod${n}1`, a * (1 - b)], [`rod${n}2`, a * b]]; };
    T.tube(`rod ${n}`, pts, { r: (t) => mix(0.24, 0.15, t), seg: 12, sides: 6, m: 'dark', s: 0.7, skin: W2, up: [0, 1, 0] });
    T.ball(`rod socket ${n}`, add(pts[0], [0, 0, 0.1]), 0.52, { m: 'copper', out: [0, 0, 1], flat: 1.3, seg: 8, rings: 5, skin: chest });
    const tip = pts[pts.length - 1]; const up = unit(sub(tip, spline(pts, 0.9))); const tj = only(`rod${n}2`);
    for (let i = 0; i < disks; i++) T.ball(`rod insulator ${n}${i}`, sub(tip, mul(up, 0.75 + i * 0.62)), 0.66 - 0.05 * i * (i > 1 ? 1 : 0), { m: 'white', s: 0.7, out: up, flat: 0.36, seg: 10, rings: 4, skin: tj });
    T.ball(`rod tip ${n}`, tip, 0.44, { m: 'spark', s: 0.55, glow: 0.45, out: up, flat: 1.25, seg: 8, rings: 5, skin: tj });
  };
  rod('A', RODS.A, 4); rod('B', RODS.B, 3);

  // ---- the cable: from the pack, clipped to the sleeve, into the gauntlet
  const clip = [5.7, 3.0, 25.5]; const gp = add(gAt(0.34), mul(unit([0.5, 0.85, 0]), 1.2));
  T.tube('cable', [[1.9, 4.9, 25.9], [3.8, 4.8, 26.1], clip, [7.2, 3.1, 23.7], [7.5, 2.4, 22.6], gp], { r: 0.2, seg: 22, sides: 5, m: 'dark', s: 0.7, up: [0, 0, 1],
    skin: (p, { t }) => { const a = ss(0.05, 0.4, t); const b = ss(0.5, 0.92, t); return [['chest', 1 - a], ['armL', a * (1 - b)], ['foreL', b]]; } });
  T.ball('cable plug', gp, 0.4, { m: 'copper', skin: fL, seg: 7, rings: 4 }); T.ball('cable clip', clip, 0.34, { m: 'white', skin: only('armL'), seg: 6, rings: 4 });

  // ---- the loose strap at the back of the shell
  S.sweep('streamer', { pts: TAIL, seg: 16, ease: (u) => (u < 0.85 ? u * 0.838 / 0.8125 : u < 0.9 ? 0.845 : 0.845 + (u - 0.875) * 1.24), sides: 8, round: 0.4, ao: 0.35, up: (t) => unit([0.15, 1, 0.25 - 0.3 * t]), width: (t) => 0.62 + 0.12 * ss(0.3, 1, t), thick: 0.15,
    skin: (p, { t }) => { const a = ss(0.02, 0.18, t); const b = ss(0.28, 0.5, t); const c = ss(0.6, 0.82, t); return [['chest', 1 - a], ['tail1', a * (1 - b)], ['tail2', a * b * (1 - c)], ['tail3', a * b * c]]; },
    paint: ({ t, top, side }) => ({ m: t > 0.84 ? 'white' : 'coral', s: 0.6 + 0.12 * top - 0.14 * Math.abs(side) ** 2 + 0.05 * Math.sin(t * 17) }) });
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}
const mix3 = (a, b, t) => add(a, mul(sub(b, a), t));
/** Where the rods and the streamer run: the rig hangs its joints on them. */
export const RODS = { A: [[-1.55, 4.7, 28.6], [-2.7, 5.6, 32.4], [-4.8, 6.2, 38.4], [-6.0, 5.8, 44.6]], B: [[-1.95, 4.4, 27.4], [-3.7, 5.2, 29.8], [-6.2, 5.9, 33.0], [-8.2, 5.6, 37.2]] };
export const TAIL = [[1.5, 3.0, 22.0], [1.9, 4.2, 20.6], [2.2, 4.7, 17.4], [2.7, 5.2, 14.0], [3.4, 6.2, 10.6]];
export const build = () => make();

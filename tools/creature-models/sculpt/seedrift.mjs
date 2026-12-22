// Seedrift (Grass / Flying, first of Blossomsail's line): a dandelion clock that looks at you. Sculpted, not a scad.
//
// From the sprite: a ball of white down, all of it short round-tipped tufts that stream away from the face in front and from the middle of the back, meeting
// in a scalloped rim; cream in the hollows; two big round plum eyes, darker above and magenta below, with two green lights and dark lashes standing out round them; a
// little hand of white feathers for a wing on either side; two thin brown legs with tan toes, dangling; four seeds on their parachutes and a few plum
// pollen grains adrift about it. The puff of green pollen under it is its own: it shows when it blows. No mouth in the art, none here.
// The stance is the game's: facing -Y, afloat a hand above the ground.
import { DEG, across, add, cross, ell, field, lerp3, mix, mul, placeAt, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { endRings, line, roundEnd } from './glowtent.mjs';
import { SIDES, feather, mesh, sideOf, snap } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';

const RAMPS = {
  down: [[0, '#8a6a42'], [0.25, '#c8a470'], [0.5, '#f0d4a0'], [0.72, '#ffecc4'], [0.88, '#fff6de'], [1, '#fffdf2']],
  bark: [[0, '#34160c'], [0.35, '#6e3820'], [0.65, '#a05c36'], [1, '#cc8a5c']],
  tan: [[0, '#7c401a'], [0.4, '#c07838'], [0.75, '#f0b06c'], [1, '#ffd8a0']],
  ink: [[0, '#14060e'], [0.6, '#2c1024'], [1, '#5a2c4c']],
  iris: [[0, '#2c0c24'], [0.35, '#561c48'], [0.65, '#943c78'], [0.85, '#c8609c'], [1, '#f0a0c8']],
  spark: [[0, '#58a81c'], [0.6, '#a4ec48'], [1, '#e8ffb0']],
  grain: [[0, '#4c1c48'], [0.5, '#984b8c'], [1, '#e0a0d4']],
  pollen: [[0, '#3c7c10'], [0.4, '#74b82a'], [0.7, '#a9e44f'], [1, '#e0ff9c']],
};

/** A tuft of down: a soft spoon with a round tip along `pts`, its hollow side to the skin. `out(t)` the way it faces. */
export function tuft(S, name, { pts, out, W, seg = 5, m = 'down', base = 0.4, tip = 0.96, tone = 0, flank = 0.14, thick = 0.34, full = 0.62, skin, ao = 0.5, glow = 0, round = 0.75 }) {
  const v = []; const T = [];
  for (let i = 0; i <= seg; i++) {
    const t = 1 - (1 - i / seg) ** 1.5; const c = spline(pts, t); const tan = unit(sub(spline(pts, Math.min(1, t + 0.02)), spline(pts, Math.max(0, t - 0.02)))); const u = across(typeof out === 'function' ? out(t) : out, tan); const b = cross(tan, u);
    const w = W * (t < full ? mix(0.5, 1, ss(0, full, t)) : Math.sqrt(Math.max(0.0004, 1 - ((t - full) / (1 - full)) ** 2)));
    for (const x of [-1, 0, 1]) v.push({ p: add(c, add(mul(b, x * w), mul(u, x === 0 ? w * thick : 0))), n: add(u, add(mul(b, x * round), mul(tan, (round / 0.75) * 0.5 * ss(0.6, 1, t)))), m, s: mix(base, tip, ss(0.05, 0.7, t)) + tone - Math.abs(x) * flank * (1 - 0.4 * t), glow, ao: ao * (1 - 0.55 * ss(0.3, 0.9, t)), skin: skin(c, t) });
  }
  for (let i = 0; i < seg; i++) { const a = i * 3; for (const [q, r] of [[0, 1], [1, 2], [2, 0]]) T.push(a + q, a + r, a + 3 + q, a + r, a + 3 + r, a + 3 + q); }
  const g = cross(sub(v[1].p, v[0].p), sub(v[3].p, v[0].p)); if (g[0] * v[1].n[0] + g[1] * v[1].n[1] + g[2] * v[1].n[2] < 0) for (let i = 0; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
  mesh(S, name, v, T);
}

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const GROUND = 0.6;
export const C = [0, 0, 24.6]; const R0 = [12.2, 11.4, 11.9];
const BALL = [[ell(R0, C), 0]]; const skin0 = skinOf(BALL);
const EYE = [4.7, 24.0]; const ER = [2.95, 3.25];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeOn(skin0.front(sideOf(s) * EYE[0], EYE[1], 0.35), sideOf(s), 0, 0.6)]));
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
/** The seeds adrift: [middle of the tuft, foot of the seed, size]. */
export const SEEDS = [[[-14.6, -1, 38.4], [-12.0, -1.6, 34.0], 1], [[16.6, -1, 35.6], [18.8, -1.4, 31.6], 1], [[-13.4, -5, 10.2], [-10.4, -5.4, 7.0], 0.9], [[15.6, -4, 11.0], [12.2, -4.6, 7.4], 0.95]];
export const J = {
  body: C, eye: { L: EYES.L.at, R: EYES.R.at }, arm: lr([12.4, 0.4, 24.4]), hip: lr([3.4, 0, 14.2]), knee: lr([3.9, -0.3, 8.8]),
  fluff: C, seeds: SEEDS.map((q) => lerp3(q[0], q[1], 0.5)), puff: [0, 0, 4.2], grains: [0, 0, 20],
};
/** The down in four quarters round the rim, each on a joint of its own at the middle of the ball. */
const FL = [['fluffT', [0, 0, 1]], ['fluffL', [1, 0, 0]], ['fluffR', [-1, 0, 0]], ['fluffB', [0, 0, -1]]];
const downW = (p, t) => { const d = sub(p, C); const r = Math.hypot(d[0], d[2]) / 12; const k = 0.75 * ss(0.35, 1, r) * ss(0, 0.8, t); const u = unit([d[0], 0, d[2]]); const w = FL.map(([j, a]) => [j, Math.max(0, u[0] * a[0] + u[2] * a[2]) ** 2]); const sum = w.reduce((a, x) => a + x[1], 0) || 1; return [['body', 1 - k], ...w.map(([j, x]) => [j, (k * x) / sum])]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(515);
  const f = ball(S); down(S, f, R); face(S, f); wings(S); legs(S); adrift(S, R);
  return S.finish({ aoGain: 0.42, lift: 0.1, cull: 0.003 });
}

function ball(S) {
  const f = field([-13.8, -13.2, 11], [13.8, 13, 38], 0.32); f.add(BALL[0][0]);
  for (const s of SIDES) f.add(ell([2.8, 0.9, 3.0], EYES[s].at, EYES[s].axes), 1.6);   // lids for the eyes to shut under
  S.surface('ball', f, { tris: 1500, crease: 1.4, ao: 0.2, whole: true, skin: () => [['body', 1]], paint: (p, n, { cav }) => { const e = SIDES.some((s) => Math.hypot(...sub(p, EYES[s].at)) < 3.4 && n[1] < 0); return { m: 'down', s: e ? 0.84 : 0.66 - 0.3 * cav }; } });
  return f;
}

function down(S, f, R) {
  const jit = (a) => (R() * 2 - 1) * a;
  /** A tuft on the ball at `th` degrees from the pole (front or back) and `az` round it, streaming away from the pole. */
  const one = (name, back, th, az, L, W, o = {}) => {
    const pole = back ? [0, 1, 0] : [0, -1, 0]; const r = [Math.sin(az), 0, Math.cos(az)]; const at = (t) => { const a = t * DEG; const d = add(mul(pole, Math.cos(a)), mul(r, Math.sin(a))); const p = add(C, [d[0] * R0[0], d[1] * R0[1], d[2] * R0[2]]); return { p, n: unit([d[0] / R0[0], d[1] / R0[1], d[2] / R0[2]]) }; };
    const deg = (L / 12) / DEG; const end = Math.min(92, th + deg); const pts = [0, 0.33, 0.68, 1].map((t, i) => { const q = at(mix(th, Math.max(end, th + 6), t)); const over = Math.max(0, th + deg * t - 92) * DEG * 12; return add(add(q.p, mul(q.n, [-0.1, 0.55, 1.0, o.lift ?? 1.25][i])), mul(unit(add(r, mul(pole, 0.55 + 0.25 * Math.sin(az * 9)))), over)); });
    const n0 = at(th).n; const n1 = at(end).n; tuft(S, name, { pts, out: (t) => unit(lerp3(n0, n1, t)), W, tone: jit(0.05), skin: downW, ...o });
  };
  const near = (p, k) => SIDES.some((s) => { const d = sub(p, EYES[s].at); return Math.hypot(d[0] / ER[0], d[2] / ER[1]) < k && p[1] < 0; });
  // [degrees from the pole, how many, length, width]: the outer rows first in name only, each row's tips lie over the next one's roots
  const front = [[80, 26, 4.8, 1.8], [67, 25, 5.4, 1.8], [54, 22, 5.4, 1.85], [41, 19, 5.2, 1.75], [28, 15, 5.0, 1.65], [15, 10, 4.6, 1.5], [3, 7, 3.8, 1.3]];
  front.forEach(([th, n, L, W], r) => { for (let i = 0; i < n; i++) {
    const az = ((i + 0.5 * (r % 2)) / n) * Math.PI * 2 + jit(0.05); const a = (th + 0.5 * (L / 12) / DEG) * DEG; const mid = add(C, [Math.sin(az) * Math.sin(a) * R0[0], -Math.cos(a) * R0[1], Math.cos(az) * Math.sin(a) * R0[2]]); const root = add(C, [Math.sin(az) * Math.sin(th * DEG) * R0[0], -Math.cos(th * DEG) * R0[1], Math.cos(az) * Math.sin(th * DEG) * R0[2]]); const tip = add(root, mul(sub(mid, root), 2));
    if (near(mid, 1.22) || near(tip, 1.12) || near(root, 0.7)) continue; one(`front ${r}.${i}`, false, th, az, L * (1 + jit(0.12)), W * (1 + jit(0.1)));
  } });
  const rear = [[82, 26, 4.8, 1.8], [69, 25, 5.6, 1.85], [55, 22, 5.8, 1.85], [41, 19, 5.8, 1.75], [27, 15, 5.8, 1.6], [13, 11, 5.4, 1.35], [1, 8, 4.4, 1.05]];
  rear.forEach(([th, n, L, W], r) => { for (let i = 0; i < n; i++) one(`rear ${r}.${i}`, true, th, ((i + 0.5 * (r % 2)) / n) * Math.PI * 2 + jit(0.06), L * (1 + jit(0.14)), W * (1 + jit(0.1)), { tone: jit(0.05) - 0.03 }); });
  // a ring of short ones round each eye, streaming away from it
  for (const s of SIDES) { const E = EYES[s]; for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2 + 0.2; const d = add(mul(E.axes[0], Math.sin(a) * ER[0]), mul(E.axes[2], Math.cos(a) * ER[1])); const q = snap(f, add(E.at, mul(d, 0.98)), 0); const n = f.grad(...q); const g = unit(across(d, n)); const L = 3.0 + jit(0.4); tuft(S, `ring ${s}${i}`, { pts: [q, add(q, add(mul(g, L * 0.33), mul(n, 0.5))), add(q, add(mul(g, L * 0.68), mul(n, 0.75))), add(q, add(mul(g, L), mul(n, 0.6)))], out: n, W: 1.05 + jit(0.12), seg: 4, base: 0.5, tone: jit(0.04), skin: downW }); } }
}

function face(S, f) {
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const place = placeAt(E.at, E.axes);
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 1.75, joint: `eye${s}`, k: 0.93, layers: [
      { at: [0, 0], r: [2.62, 2.92], m: 'iris', s: (x, z) => 0.34 + 0.56 * ss(1.6, -2.5, z), glow: 0.1 },
      { at: [0, 0.35], r: [1.62, 1.85], m: 'iris', s: (x, z) => 0.02 + 0.1 * ss(0, -1.6, z) },
      { at: [0.85, 1.05], r: [0.74, 0.8], m: 'spark', s: 0.6, glow: 0.12 }, { at: [0.98, 1.24], r: [0.32, 0.34], m: 'spark', s: 1, glow: 0.3 },
      { at: [-0.95, -1.25], r: [0.46, 0.5], m: 'spark', s: 0.52, glow: 0.12 },
    ] });
    // dark lashes standing out round the top
    for (const [i, a] of [-62, -34, 26, 52, 80].entries()) { const g = a * DEG * o; const d = add(mul(E.axes[0], Math.sin(g) * ER[0]), mul(E.axes[2], Math.cos(g) * ER[1])); const q = add(E.at, add(mul(d, 0.94), mul(E.axes[1], -0.55))); S.sweep(`lash ${s}${i}`, { pts: [q, add(q, add(mul(d, 0.2), mul(E.axes[1], -0.5))), add(q, add(mul(d, 0.42 + 0.08 * (i % 2)), mul(E.axes[1], -0.65)))], seg: 3, sides: 4, up: [0, -1, 0], caps: false, ao: 0, occludes: false, width: (t) => 0.24 * (1 - t) + 0.02, paint: () => ({ m: 'ink', s: 0.4 }), skin: () => [[`eye${s}`, 1]] }); }
    if (process.env.LOOK) continue;
    const at = (x, z) => snap(f, place.p([x * o, -1.6, z]), 0.16);
    line(S, `shut ${s}`, `shut${s}`, [[-2.0, -0.35], [-1.0, -0.85], [0.3, -0.95], [2.2, -0.7]].map(([x, z]) => at(x, z)), 0.38, 'ink', 0.3);
    // down over the shut lid: it hangs to just above the lash line
    for (const [j, z1] of [['shut', 0.1], ['happy', 1.35]]) for (const x of [-1.9, 1.9, -1.0, 1.0, 0]) { const top = 3.1 - 0.16 * x * x; const q = [1, 0.66, 0.33, 0].map((t) => snap(f, place.p([x * mix(1.12, 0.62, t), -1.6, mix(z1 - 0.12 * x * x * (j === 'happy' ? 1 : 0.3), top, t)]), [0.35, 0.5, 0.45, 0.1][Math.round((t) * 3)])); tuft(S, `${j} lid ${s}${x}`, { pts: q, out: mul(E.axes[1], -1), W: 0.98, seg: 4, base: 0.6, tone: 0.02, ao: 0.1, skin: () => [[`${j}${s}`, 1]] }); }
    for (const [i, x] of [1.2, 2.1].entries()) line(S, `shut lash ${s}${i}`, `shut${s}`, [at(x, -0.85), at(x + 0.35, -1.25), at(x + 0.8, -1.55)], 0.24, 'ink', 0.3);
    line(S, `happy ${s}`, `happy${s}`, [[-2.0, -0.8], [-1.0, 0.45], [0, 0.85], [1.0, 0.45], [2.0, -0.8]].map(([x, z]) => at(x, z)), 0.4, 'ink', 0.3);
  }
}

function wings(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; const w = (p) => { const k = ss(12.2, 14.0, Math.abs(p[0])); return [['body', 1 - k], [`arm${s}`, k]]; };
    // six feathers fanned like the fingers of a hand, the longest on top; short ones over their roots
    const L = [[78, 6.2, 1.15], [54, 7.0, 1.2], [30, 7.0, 1.2], [6, 6.3, 1.15], [-18, 5.4, 1.05], [-42, 4.4, 0.95]];
    L.forEach(([a, len, W], i) => { const d = X([Math.cos(a * DEG), 0.12, Math.sin(a * DEG)]); const root = X([12.4, 0.5 + 0.12 * i, 24.4 + 0.12 * (3 - i)]); feather(S, `feather ${s}${i}`, { root, tip: add(root, mul(d, len)), W, bow: X([-0.1, 0, 0.5]), face: [0, -1, 0.1], seg: 6, T: 0.3, sharp: 3, m: 'down', col: (t) => 0.5 + 0.44 * ss(0.05, 0.6, t), ao: 0.3, tone: -0.05 * (i % 2), skin: w }); });
    [[62, 3.4], [30, 3.6], [-4, 3.2]].forEach(([a, len], i) => { for (const y of [-0.35, 1.3]) { const d = X([Math.cos(a * DEG), 0, Math.sin(a * DEG)]); const root = X([12.2, y, 24.4]); feather(S, `covert ${s}${i}${y > 0}`, { root, tip: add(root, mul(d, len)), W: 1.1, bow: [0, y > 0 ? 0.3 : -0.3, 0.2], face: [0, y > 0 ? 1 : -1, 0.1], seg: 4, T: 0.24, sharp: 3, m: 'down', col: (t) => 0.62 + 0.36 * ss(0.05, 0.6, t), ao: 0.3, skin: w }); } });
  }
}

function legs(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; const h = J.hip[s]; const k = J.knee[s];
    S.sweep(`leg ${s}`, { pts: [h, X([4.4, -0.1, 11.6]), k, X([3.5, -0.6, 5.8]), X([3.8, -0.9, 3.6])], seg: 14, sides: 8, up: [0, -1, 0], ao: 0.4, whole: true, ease: (u) => endRings(u, 0.93), width: (t) => spline1([0.7, 0.62, 0.7, 0.85, 1.1, 1.05], t) * roundEnd(t, 0.93), paint: ({ t, n }) => ({ m: t > 0.62 ? 'tan' : 'bark', s: 0.5 + 0.16 * n[2] - 0.12 * n[0] + 0.12 * ss(0.62, 0.9, t) + 0.05 * Math.sin(t * 40) }), skin: (p) => { const q = ss(9.8, 7.8, p[2]); return [[`leg${s}`, 1 - q], [`foot${s}`, q]]; } });
  }
}

function adrift(S, R) {
  SEEDS.forEach(([a, b, k], i) => {
    const sk = () => [[`seed${i + 1}`, 1]]; const d = unit(sub(b, a)); const x = unit(cross(d, [0, -1, 0]));
    S.sweep(`seed ${i}`, { pts: [a, lerp3(a, b, 0.5), b], seg: 10, sides: 6, up: [0, -1, 0], caps: false, ao: 0, occludes: false, width: (t) => k * (t < 0.55 ? 0.16 : 0.16 + 0.5 * Math.sin(Math.PI * Math.min(1, (t - 0.55) / 0.45)) ** 0.8) + 0.01, paint: ({ t, n }) => ({ m: t > 0.52 ? 'tan' : 'bark', s: 0.62 + 0.18 * n[2] }), skin: sk });
    // the parachute: spoons of down fanned out, some to the front, some to the back
    for (let j = 0; j < 9; j++) { const g = ((j / 8) * 2 - 1) * 1.15; const y = [0, -0.35, 0.35][j % 3]; const u = unit(add(add(mul(d, -Math.cos(g)), mul(x, Math.sin(g))), [0, y, 0])); const L = k * (3.7 + 0.5 * R()); tuft(S, `chute ${i}.${j}`, { pts: [a, add(a, mul(u, L * 0.35)), add(a, mul(u, L * 0.7)), add(a, mul(u, L))], out: [0, y > 0 ? 1 : -1, 0.2], W: k * 0.68, seg: 4, base: 0.6, thick: 0.3, ao: 0, skin: sk }); }
  });
  for (const [i, [x, y, z, r]] of [[-9.0, -3, 39.4, 0.75], [-15.2, -3, 14.6, 0.75], [17.4, -2, 16.6, 0.75], [10.8, -6, 9.4, 0.5], [18.2, 0, 29.4, 0.45], [-17.4, 0, 18.2, 0.42], [-15.8, 1, 30.4, 0.45]].entries()) { const g = field([-1.4, -1.4, -1.4], [1.4, 1.4, 1.4], 0.2); g.add(ell([1, 1, 1], [0, 0, 0])); S.surface(`grain ${i}`, g, { tris: 80, ao: 0, occludes: false, place: placeAt([x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], r), skin: () => [['grains', 1]], paint: (p, n) => ({ m: 'grain', s: 0.55 + 0.3 * n[2] - 0.15 * n[0], glow: 0.08 }) }); }
  if (process.env.LOOK) return;
  // the puff of pollen, folded away under it until it blows
  const f = field([-7.4, -5, 0.4], [7.4, 5, 9], 0.3); for (const [x, y, z, r] of [[0, 0, 4.2, 3.0], [-3.2, -0.4, 3.8, 2.4], [3.2, 0.2, 4.2, 2.5], [-1.4, -1.4, 6.0, 2.0], [1.9, -1.0, 6.3, 1.8], [-5.0, 0.6, 3.0, 1.5], [5.1, -0.6, 3.0, 1.5]]) f.add(ell([r, r * 0.9, r * 0.92], [x, y, z]), 0.25);
  S.surface('puff', f, { tris: 700, ao: 0, occludes: false, crease: 0.8, skin: () => [['puff', 1]], paint: (p, n, { cav }) => ({ m: 'pollen', s: 0.56 + 0.32 * n[2] - 0.5 * cav, glow: 0.12 }) });
}

export default { build, J };

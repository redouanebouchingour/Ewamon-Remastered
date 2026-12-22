// Embrock (Fire / Rock, the first of the lava lizards): a chubby lizard of warm grey stone. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a broad toad of a head held high and pleased with itself, heavy lids, big orange eyes with a slit, a wide shut smile that runs
// back to the cheeks; a wisp of fire curling out of each nostril; a dark maroon throat and belly; the chest up on two thick straight legs, the
// back sloping down in overlapping slabs of rock; lava running in the cracks round its neck like a collar, down the breast in a Y and along
// the flanks; a fat tail, maroon and cracked beneath, that swings out to its left, climbs, and ends in a molten hook. Four stubby toes on every foot.
// The stance is the game's: facing -Y, square on its four feet.
//
// The stone is one idea: Voronoi cells (`blocks`) that know where their middle lies, so a colour ends on a seam and not in saw teeth.
import {
  DEG, across, add, clamp, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, chainW, crackLine, sideOf, skinBy } from './lib/kit.mjs';

const RAMPS = {
  stone: [[0, '#0e0b0b'], [0.18, '#231d1b'], [0.36, '#3f3531'], [0.54, '#66594f'], [0.72, '#8f8074'], [0.88, '#b4a394'], [1, '#d4c4b2']],
  maroon: [[0, '#260806'], [0.3, '#5c1a12'], [0.6, '#96341e'], [1, '#d0603a']],
  vein: [[0, '#6a1002'], [0.4, '#b82804'], [0.7, '#f04e08'], [1, '#ff8a24']],
  lava: [[0, '#7a1404'], [0.3, '#d83c08'], [0.6, '#ff7410'], [0.85, '#ffb03c'], [1, '#ffe6a0']],
  eye: [[0, '#6a1404'], [0.35, '#d84808'], [0.65, '#ff9018'], [0.88, '#ffc850'], [1, '#fff0b0']],
  white: [[0, '#e8c8a8'], [1, '#ffffff']],
  ink: [[0, '#0e0808'], [1, '#3c2a24']],
  mouth: [[0, '#4a0c0c'], [0.5, '#a83424'], [1, '#f08058']],
};
const LIGHT = unit([-0.45, -0.5, 0.75]);

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const PIVOT = [0, 2, 12];
export const J = { chest: [0, 0.6, 13.4], neck: [0, -4.6, 18.6], head: [0, -7.2, 23.0], jaw: [0, -8.6, 23.0], flame: lr([3.1, -19.6, 26.8]) };
const F = lr([5.4, -4.6, 13.0]); const Fk = lr([8.4, -2.8, 7.8]); const Fa = lr([8.0, -5.4, 2.8]);
const B = lr([5.2, 7.4, 10.4]); const Bk = lr([9.0, 5.0, 7.0]); const Ba = lr([8.4, 8.6, 2.8]);
export const LEG = { FL: { hip: F.L, knee: Fk.L, ankle: Fa.L }, FR: { hip: F.R, knee: Fk.R, ankle: Fa.R }, BL: { hip: B.L, knee: Bk.L, ankle: Ba.L }, BR: { hip: B.R, knee: Bk.R, ankle: Ba.R } };
export const TAIL = [[0, 10.6, 9.6], [1.6, 16.2, 7.0], [6.0, 19.8, 6.4], [11.2, 19.8, 9.0], [14.0, 18.2, 14.4], [13.6, 17.0, 20.0], [11.4, 16.6, 24.4]];
const TAIL_R = [5.6, 4.7, 4.0, 3.5, 3.0, 2.4, 1.9];
export const TAIL_JOINTS = 6; const REACH = 0.94;
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * REACH));

const HC = [0, -9.4, 27.0];
const EYE = [4.75, -14.9, 30.0]; const ER = [2.5, 2.4];
/** The eyes' frames: x across, y into the head, z up. */
export const EYES = Object.fromEntries(SIDES.map((s) => { const m = sideOf(s); const y = unit([-m * 0.4, 0.9, -0.14]); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const t = m * 7 * DEG; return [s, { at: [m * EYE[0], EYE[1], EYE[2]], axes: [add(mul(x0, Math.cos(t)), mul(z0, Math.sin(t))), y, add(mul(z0, Math.cos(t)), mul(x0, -Math.sin(t)))] }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at };

// ---- skin weights ---------------------------------------------------------------------------------------------------

const tailPts = Array.from({ length: 49 }, (_, i) => spline(TAIL, i / 48));
const tailU = (p) => { let b = 0; let m = 1e9; tailPts.forEach((q, i) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d < m) { m = d; b = i; } }); return b / 48; };
const BONES = [
  ['body', ell([6.6, 6.4, 6.2], [0, 6.4, 10.4])], ['chest', ell([7.2, 6.4, 6.6], [0, -1.6, 13.4])], ['neck', cone([0, -5.0, 19.6], [0, -7.6, 23.6], 5.6, 5.4)], ['tail1', cone(tailPts[4], tailPts[40], 3.4, 1.2)],
  ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, 3.4, 3.2)], [`shin${n}`, cone(l.knee, l.ankle, 3.0, 2.7)], [`foot${n}`, cone(add(l.ankle, [0, 0, -1]), add(l.ankle, [0, -2.8, -1.4]), 2.4, 2.0)]]),
];
const near = skinBy(BONES, 2.0);
const bodyW = (p) => { const w = near(p); const t = w.find(([j]) => j === 'tail1'); return t ? [...w.filter(([j]) => j !== 'tail1'), ...chainW('tail', TAIL_JOINTS, 'body', tailU(p), REACH).map(([j, k]) => [j, k * t[1]])] : w; };
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); head(S); face(S); feet(S); tip(S); flames(S);
  return S.finish({ aoGain: 0.58, lift: 0.12, cull: 0.003 });
}

// ---- stone ---------------------------------------------------------------------------------------------------------------

const h3 = (i, j, k, n) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7 + n * 53.3) * 43758.5453; return s - Math.floor(s); };
/** Blocks of size c: `gap` to the seam with the next one, `tone` its own number 0..1, `at` its middle. */
function blocks(p, c, seed) {
  const g = p.map((v) => v / c); const f = g.map(Math.floor); let d1 = 9; let d2 = 9; let a = 0; let at = p;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const q = [f[0] + i, f[1] + j, f[2] + k]; const m = [q[0] + 0.15 + 0.7 * h3(...q, seed), q[1] + 0.15 + 0.7 * h3(...q, seed + 1), q[2] + 0.15 + 0.7 * h3(...q, seed + 2)]; const d = Math.hypot(m[0] - g[0], m[1] - g[1], m[2] - g[2]);
    if (d < d1) { d2 = d1; d1 = d; a = h3(...q, seed + 3); at = m; } else if (d < d2) d2 = d;
  }
  return { gap: (d2 - d1) * c * 0.6, tone: a, at: mul(at, c) };
}
/** A skin of blocks: `kind(at)` gives a block its ramp by where its middle lies; `rough(p)` 0..1 how far they stand apart there. */
function stony(S, name, f, { c = 2.9, seed = 1, deep = 0.26, step = 0.5, tone = 0, kind = () => 'stone', rough = () => 1, lit = (n) => n, mine = () => null, ...o }) {
  f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 1) return 0; const k = rough([x, y, z]); if (k <= 0) return 0; const q = blocks([x, y, z], c, seed); return k * (step * (q.tone - 0.5) - deep * ss(0.42, 0, q.gap)); });
  S.surface(name, f, { crease: 0.8, ao: 0.4, colour: 1.4, error: 0.035, ...o, paint: (p, n, i) => { const own = mine(p, n, i); if (own) return own; const q = blocks(p, c, seed); const k = rough(p); return { m: kind(q.at), s: 0.49 + tone + 0.2 * k * (q.tone - 0.5) + 0.32 * dot(lit(n), LIGHT) - 0.36 * k * ss(0.36, 0.06, q.gap) - 0.36 * i.cav + 0.22 * (i.ridge - 0.3) }; } });
}

function body(S) {
  const f = field([-13.4, -14.6, 1.6], [18, 24.6, 27.4], 0.3);
  f.add(ell([7.6, 7.2, 7.0], [0, -1.8, 13.4])); f.add(ell([7.0, 6.6, 6.2], [0, 6.2, 10.6]), 2.4); f.add(cone([0, -3.4, 16.4], [0, -7.4, 23.6], 6.6, 5.7), 1.8);
  for (let i = 0; i < 12; i++) { const a = i / 12; const b = (i + 1) / 12; f.add(cone(spline(TAIL, a), spline(TAIL, b), spline1(TAIL_R, a), spline1(TAIL_R, b)), 0.5); }
  for (const [n, l] of Object.entries(LEG)) { const hind = n[0] === 'B'; f.add(cone(l.hip, l.knee, hind ? 4.4 : 3.9, hind ? 3.7 : 3.2), 1.0); f.add(cone(l.knee, add(l.ankle, [0, 0, 0.2]), hind ? 3.4 : 3.1, 2.8), 0.5); }
  // slabs laid down the back, one over the other
  for (const [x, y, z, r] of [[0, -2.6, 20.2, 2.8], [3.0, -0.6, 19.0, 2.3], [-3.0, 0, 18.8, 2.3], [0.4, 2.2, 18.6, 2.6], [3.2, 4.0, 16.2, 2.3], [-3.0, 4.6, 16.0, 2.3], [0, 6.8, 16.0, 2.5], [2.4, 9.4, 13.8, 2.0], [-2.2, 10.0, 13.4, 2.0], [0.3, 12.6, 12.4, 1.9]]) f.add(ell([r, r * 1.05, r * 0.62], [x, y, z], [[1, 0, 0], unit([0, 1, -0.45]), unit([0, 0.45, 1])]), 0.15);
  const under = (at) => { const [x, y, z] = at; const u = tailU(at); if (y > 10 && u > 0.08) return z < spline(TAIL, u)[2] - 0.5 * spline1(TAIL_R, u) && u < 0.72; return Math.abs(x) < 6 && (z < 9.8 || (y < -7.4 && z > 14.2 && Math.abs(x) < 5.4)); };
  stony(S, 'body', f, { c: 3.1, seed: 19, tris: 6200, skin: bodyW, kind: (at) => (under(at) ? 'maroon' : 'stone'), whole: true });
  // the lava: a collar, a Y down the breast, forks along the flanks, rungs round the tail
  const run = (name, pts, w) => crackLine(S, name, f, pts, w * 1.55, (p) => bodyW(p), null, 0.26, 'vein');
  for (const m of [1, -1]) {
    const X = (l) => l.map(([x, y, z]) => [m * x, y, z]); const v = m > 0 ? 0 : 0.5;
    run(`collar ${m}`, X([[0.3, -11.4, 15.0], [2.2, -11.0, 16.6], [4.4, -9.0, 18.6], [6.0, -6.2, 20.4 + v], [6.4, -3.4, 21.6], [4.6, -0.6, 22.2], [2.0, 0.4, 22.0]]), 0.42);
    run(`collar b ${m}`, X([[4.4, -9.0, 18.6], [4.8, -8.8, 21.0], [6.2, -5.6, 23.2]]), 0.26); run(`breast ${m}`, X([[0.3, -11.4, 15.0], [0.2, -11.0, 12.6], [1.6, -10.2, 10.6], [4.4, -8.2, 9.6]]), 0.32); run(`breast b ${m}`, X([[2.2, -11.0, 16.6], [4.6, -9.6, 14.2], [5.4, -9.0, 12.0]]), 0.24);
    run(`flank ${m}`, X([[6.0, -6.2, 20.4 + v], [7.6, -3.0, 18.4], [8.0, 0.6, 17.4 - v], [8.2, 2.4, 14.2], [7.8, 1.6, 11.4], [8.0, 3.2, 8.6]]), 0.36); run(`flank b ${m}`, X([[8.0, 0.6, 17.4 - v], [6.8, 3.6, 18.0], [7.2, 7.0, 15.4], [7.8, 10.0, 13.4]]), 0.27); run(`flank c ${m}`, X([[8.2, 2.4, 14.2], [8.6, 5.0, 13.0]]), 0.22);
  }
  const ringAt = (u, a) => { const c = spline(TAIL, u); const t = unit(sub(spline(TAIL, Math.min(1, u + 0.01)), spline(TAIL, Math.max(0, u - 0.01)))); const up = across([0, 0, 1], t); const s2 = cross(up, t); const r = spline1(TAIL_R, u) + 0.3; return add(c, add(mul(up, Math.cos(a * DEG) * r), mul(s2, Math.sin(a * DEG) * r))); };
  for (const [i, [u, a0, a1]] of [[0.2, 60, 190], [0.36, 170, 300], [0.5, 40, 200], [0.62, 190, 330], [0.74, 20, 170], [0.86, 180, 340]].entries()) run(`tail ${i}`, Array.from({ length: 5 }, (_, k) => ringAt(u + 0.03 * Math.sin(k * 2.1 + i), mix(a0, a1, k / 4))), 0.28);
  for (const a of [140, 235]) run(`tail along ${a}`, Array.from({ length: 11 }, (_, k) => ringAt(mix(0.14, 0.98, k / 10), a + 14 * Math.sin(k * 2.3))), 0.27);
}

/** The line the lips meet along: a long, contented smile. */
const lip = (x, y) => 24.4 + 0.02 * x * x + 0.42 * ss(-14.5, -8.6, y) * 2.4 + 0.18 * Math.sin(y * 0.8);
function head(S) {
  const f = field([-9.4, -21, 17], [9.4, 0.6, 36.4], 0.22);
  f.add(ell([7.8, 7.4, 6.0], HC)); f.add(ell([6.7, 5.8, 4.5], [0, -14.0, 26.0]), 1.6); f.add(ell([4.8, 2.8, 2.4], [0, -17.6, 26.4]), 1.0); f.add(ell([7.4, 5.0, 4.0], [0, -9.6, 22.8]), 1.4);
  for (const s of SIDES) { const E = EYES[s]; const m = sideOf(s); f.add(ell([3.0, 1.9, 2.8], add(E.at, mul(E.axes[1], 1.3)), E.axes), 0.7); f.add(ell([3.2, 2.2, 1.2], add(E.at, add(mul(E.axes[1], 1.1), mul(E.axes[2], 2.55))), E.axes), 0.4); f.add(ell([1.2, 1.2, 0.9], [m * 2.9, -18.9, 26.4]), 0.5); }
  const g = field(f.lo, f.hi, f.h); g.v.set(f.v);                                    // the jaw is cut from the same head
  f.sub({ lo: [-9, -20.8, 17], hi: [9, -7.4, 30], d: (x, y, z) => Math.max((z - lip(x, y)) * 0.95, y + 8.6) }, 0.12); f.sub(ell([4.4, 5.3, 1.6], [0, -12.4, 24.6]), 0.2);
  for (const m of [1, -1]) f.sub(cone([m * 3.1, -20.4, 26.9], [m * 2.8, -18.2, 26.3], 0.42, 0.3), 0.15);
  const rough = (p) => 0.35 + 0.65 * ss(-13.4, -9, p[1] + 0.35 * (p[2] - 30));
  const roof = (p, n) => (p[2] < lip(p[0], p[1]) + 1.7 && n[2] < -0.05 && p[1] < -7.6 && Math.hypot(p[0] / 4.5, (p[1] + 12.4) / 5.4) < 1.02 ? { m: 'mouth', s: 0.4 } : null);
  stony(S, 'head', f, { c: 2.7, seed: 7, deep: 0.2, step: 0.32, rough, tris: 4200, whole: true, skin: headW, tone: 0.05, mine: roof, kind: (at) => (at[2] < 20.6 && Math.abs(at[0]) < 5 ? 'maroon' : 'stone') });
  g.and({ lo: g.lo, hi: g.hi, d: (x, y, z) => Math.max((z - lip(x, y) + 0.14) * 0.95, y + 7.0) }, 0.18); g.sub(ell([4.5, 5.4, 1.8], [0, -12.4, 24.3]), 0.2);
  const bowl = (p) => (p[2] > 22.2 && Math.hypot(p[0] / 4.65, (p[1] + 12.4) / 5.6, (p[2] - 24.3) / 1.95) < 1.05 ? { m: 'mouth', s: 0.5 } : null);
  stony(S, 'jaw', g, { c: 3.0, seed: 41, deep: 0.16, step: 0.26, rough: (p) => 0.4 + 0.6 * ss(-13, -9, p[1]), tris: 1500, whole: true, skin: () => [['jaw', 1]], mine: bowl, tone: 0.02, kind: (at) => (at[2] < 21.4 && Math.abs(at[0]) < 5.4 && at[1] > -17 ? 'maroon' : 'stone') });
  // the tongue, a glow at the back of the throat
  const t = field([-3.4, -19, 21.6], [3.4, -8, 25], 0.2); t.add(cone([0, -10, 23.2], [0, -16.4, 23.3], 2.2, 1.8)); t.and({ lo: t.lo, hi: t.hi, d: (x, y, z) => Math.abs(z - 23.1 - 0.05 * x * x) - 0.5 }, 0.3); S.surface('tongue', t, { tris: 220, whole: true, occludes: false, ao: 0.2, skin: () => [['jaw', 1]], paint: () => ({ m: 'mouth', s: 0.86 }) });
}

function face(S) {
  const look = !!process.env.LOOK;   // a still look shows the open eyes only
  const line = (name, joint, pts, w) => S.sweep(name, { pts, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.1 }), skin: () => [[joint, 1]] });
  for (const s of SIDES) {
    const m = sideOf(s); const E = EYES[s]; const place = placeAt(E.at, E.axes);
    const e = field([-3, -1.3, -2.9], [3, 1.3, 2.9], 0.12); e.add(ell([ER[0], 0.85, ER[1]], [0, 0, 0])); e.sub({ lo: [-3, -2, -1], hi: [3, 2, 3], d: (x, y, z) => 1.65 + 0.1 * x * m - z }, 0.15);    // the lid hangs a third of the way down
    S.surface(`eye ${s}`, e, {
      tris: 560, place, ao: 0, occludes: false, colour: 1.8, error: 0.02, skin: () => [[`eye${s}`, 1]],
      paint: (p) => {
        const r = Math.hypot(p[0] / ER[0], p[2] / ER[1]); const ix = p[0] + m * 0.25; const iz = p[2] + 0.1; if (r > 0.9 || p[2] > 1.46 + 0.1 * p[0] * m) return { m: 'ink', s: 0.08 };
        if (Math.hypot((ix + 0.72) / 0.5, (iz - 0.68) / 0.52) < 1) return { m: 'white', s: 1, glow: 0.35 }; if (Math.hypot((ix - 0.62) / 0.26, (iz + 0.8) / 0.28) < 1) return { m: 'white', s: 1, glow: 0.2 };
        if (Math.hypot(ix / 0.62, iz / 1.6) < 1) return { m: 'ink', s: 0.02 };
        return { m: 'eye', s: mix(0.36, 0.86, ss(1.2, -1.5, iz)) - 0.25 * ss(0.7, 0.9, r), glow: 0.16 };
      },
    });
    if (look) continue;
    const at = (x, z) => add(place.p([x, 0, z]), mul(E.axes[1], -1.02 + 0.13 * x * x + 0.05 * z * z));
    line(`shut ${s}`, `shut${s}`, [[-2.3, 0.1], [-1.2, -0.65], [0, -0.9], [1.2, -0.65], [2.3, 0.1]].map(([x, z]) => at(x, z)), 0.32);
    line(`happy ${s}`, `happy${s}`, [[-2.2, -0.8], [-1.2, 0.4], [0, 0.9], [1.2, 0.4], [2.2, -0.8]].map(([x, z]) => at(x, z)), 0.36);
  }
}

/** Four stubby toes on a round foot; the hind ones a little longer. */
function feet(S) {
  for (const [n, l] of Object.entries(LEG)) {
    const m = n[1] === 'L' ? 1 : -1; const hind = n[0] === 'B'; const a = l.ankle; const t = m * (hind ? 24 : 14) * DEG; const Q = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    const f = field([-5, -6.6, -0.5], [5, 4.6, 5.2], 0.2); f.add(cone([0, 0, 3.4], [0, 0, 1.6], 2.3, 2.8)); f.add(ell([3.3, 3.3, 1.9], [0, -1.0, 1.4]), 0.8);
    for (const i of [-1.5, -0.5, 0.5, 1.5]) f.add(cone([i * 1.35, -2.6 + Math.abs(i) * 0.4, 1.35], [i * 1.75, -4.7 + Math.abs(i) * 0.65, 0.95], 1.05, 0.72), 0.14); f.sub(rbox([9, 9, 3], [0, 0, -3], 0.05), 0.25);
    stony(S, `foot ${n}`, f, { c: 2.9, seed: 60 + n.charCodeAt(0) + m, deep: 0.1, step: 0.2, tris: 760, place: Q, lit: Q.n, whole: true, tone: 0.03, skin: (p) => { const w = ss(4.4, 2.4, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; } });
  }
}

/** The molten end of the tail: a hook of fire that curls out and back at once, so it has its curve from every side; it ends in a point, and two tongues lick off it. */
function tip(S) {
  const lick = (name, pts, w, k0, seg = 9, sides = 7) => S.sweep(name, { pts, seg, sides, up: [-0.6, -0.4, 0.6], caps: false, ao: 0.05, width: typeof w === 'function' ? w : (t) => w * (0.7 + 0.3 * ss(0, 0.25, t)) * (1 - t ** 1.5) + 0.02, paint: ({ t, top, p }) => { const k = mix(k0, 1, t) + 0.08 * Math.sin(p[2] * 1.9 + p[0]) - 0.1 * top; return { m: 'lava', s: 0.68 + 0.08 * Math.sin(p[2] * 2.6 + p[0] * 1.3) - 0.62 * ss(0.3, 1, k) - (k0 ? 0 : 0.4 * ss(0.14, -0.06, t)), glow: 0.36 * (1 - 0.6 * ss(0.4, 1, k)) * (k0 ? 1 : ss(0, 0.15, t)) }; }, skin: () => [['tip', 1]] });
  lick('tail tip', [spline(TAIL, 0.93), [10.8, 16.8, 25.4], [9.6, 16.2, 28.4], [10.4, 16.6, 31.6], [13.2, 18.6, 33.6], [16.4, 21.0, 33.0], [18.4, 22.6, 30.4]], (t) => spline1([1.85, 2.05, 2.25, 1.95, 1.35, 0.7, 0.02], t), 0, 22, 9);
  lick('tail lick a', [[9.9, 16.0, 28.6], [8.4, 15.0, 30.6], [8.9, 14.0, 33.0], [7.6, 13.2, 35.4]], 1.35, 0.3); lick('tail lick b', [[11.4, 17.2, 31.8], [11.8, 18.6, 34.0], [13.6, 18.8, 35.6], [13.4, 19.8, 37.6]], 1.2, 0.45);
  for (const [i, [x, y, z, r]] of [[18.6, 22.6, 27.4, 0.7], [17.2, 21.8, 25.0, 0.48]].entries()) S.sweep(`ember ${i}`, { pts: [[x, y, z - r], [x, y, z], [x, y, z + r * 1.3]], seg: 3, sides: 5, up: [0, -1, 0], width: (t) => r * Math.sin(Math.PI * clamp(t, 0.05, 0.95)), ao: 0, occludes: false, paint: ({ t }) => ({ m: 'lava', s: 0.4 + 0.3 * t, glow: 0.3 }), skin: () => [['ember', 1]] });
}
J.tip = spline(TAIL, 0.93); J.ember = [18.0, 22.2, 26.4];

/** Fire out of the nostrils: an S of a wisp each, a pale heart in a red-orange one, a spark above. */
function flames(S) {
  for (const s of SIDES) {
    const m = sideOf(s); const c = J.flame[s]; const X = ([x, y, z]) => add(c, [m * x, y, z]); const k = m > 0 ? 1 : 0.86;
    const wisp = (name, w, l, lo, hi, g) => S.sweep(name, { pts: [[-0.1, 0.7, -0.6], [0.1, -0.7, 0.3], [0.9, -1.5, 1.1 * l], [0.8, -1.9, 2.0 * l], [1.8, -2.2, 2.6 * l], [2.1, -2.2, 3.7 * l * k]].map(X), seg: 12, sides: 7, up: [0, -1, 0.2], caps: false, occludes: false, ao: 0, width: (t) => w * (0.35 + 0.65 * ss(0, 0.2, t)) * (1 - t ** 1.7) + 0.02, thick: (t) => w * 0.75 * (0.35 + 0.65 * ss(0, 0.2, t)) * (1 - t ** 1.7) + 0.02, paint: ({ t }) => ({ m: 'lava', s: mix(hi, lo, t), glow: g * (1 - 0.5 * t) }), skin: () => [[`flame${s}`, 1]] });
    wisp(`flame ${s}`, 1.2, 1, 0.14, 0.6, 0.36);
    S.sweep(`flame heart ${s}`, { pts: [[0.0, -0.3, -0.4], [0.1, -1.6, 0.3], [0.8, -2.2, 1.0], [0.8, -2.4, 1.9]].map(X), seg: 6, sides: 6, up: [0, -1, 0.2], caps: false, occludes: false, ao: 0, width: (t) => 0.72 * (0.3 + 0.7 * ss(0, 0.3, t)) * (1 - t ** 2) + 0.02, paint: ({ t }) => ({ m: 'lava', s: mix(0.98, 0.72, t), glow: 0.5 }), skin: () => [[`flame${s}`, 1]] });
    const q = X([3.3, -2.4, 3.1 * k]); S.sweep(`spark ${s}`, { pts: [add(q, [0, 0, -0.5]), q, add(q, [0, 0, 0.6])], seg: 2, sides: 4, up: [0, -1, 0], width: (t) => 0.42 * Math.sin(Math.PI * clamp(t, 0.05, 0.95)), ao: 0, occludes: false, paint: () => ({ m: 'lava', s: 0.45, glow: 0.35 }), skin: () => [[`flame${s}`, 1]] });
  }
}

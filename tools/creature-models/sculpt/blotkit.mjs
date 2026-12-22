// Blotkit: a kit of the ink weasels. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a round, slate-blue kit on four stubby legs, with a head nearly as big as its body: round ears with a cream rim and pink inside,
// enormous dark glossy eyes with a white crescent on the outside, two cream dots for brows, a red seal stamped on the forehead, a cream mask over muzzle and
// cheeks with a tiny plum nose and a small, serious mouth, two dashes of ink on each cheek; a cream bib and belly, paler toes; one thick tail standing up
// off the rump that ends in the black tip of a brush, a single drop of ink hanging under it. Here it faces -Y, its tail leaning out to its left.
//
// The face changes by swapping parts, each on its own joint: eyes, shut (∪) and happy (∩) lines, the mouth and the open mouth.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, pushMesh, sideOf, skinBy } from './lib/kit.mjs';

const RAMPS = {
  fur: [[0, '#191528'], [0.25, '#302b45'], [0.5, '#4c4a66'], [0.72, '#66647f'], [0.88, '#848199'], [1, '#a6a2b4']],
  cream: [[0, '#7a5030'], [0.3, '#bd8c56'], [0.6, '#e4bd80'], [0.85, '#f6d8a4'], [1, '#ffecc8']],
  brush: [[0, '#07060c'], [0.4, '#1c1a24'], [0.7, '#393743'], [1, '#6c6a7c']],
  drop: [[0, '#07040e'], [0.5, '#251a38'], [0.8, '#4e3f70'], [1, '#c8bce6']],
  inner: [[0, '#5a3230'], [0.5, '#a87266'], [1, '#d8a694']],
  seal: [[0, '#8c1a10'], [0.6, '#e03a22'], [1, '#ff6a48']],
  nose: [[0, '#2a1418'], [0.5, '#5e3238'], [1, '#c09a9a']],
  dash: [[0, '#4c3f3e'], [1, '#8a7a70']],
  ink: [[0, '#0b0816'], [1, '#2c2744']],
  eye: [[0, '#08060f'], [0.4, '#191732'], [0.7, '#3a3a6e'], [1, '#7c82c0']],
  white: [[0, '#8c88b0'], [1, '#ffffff']],
  mouth: [[0, '#3a0c1a'], [0.5, '#8c2a3a'], [1, '#ee8c8c']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
export const FEET = ['FL', 'FR', 'BL', 'BR'];
const M = (p, n) => (n[1] === 'L' ? p : [-p[0], p[1], p[2]]);
export const LEG = Object.fromEntries(FEET.map((n) => { const f = n[0] === 'F'; const step = { FL: -0.6, FR: 0.6, BL: 0.7, BR: -0.7 }[n]; const q = f ? { hip: [4.7, -4.4, 9.6], knee: [5.5, -3.7 + step * 0.5, 5.8], ankle: [5.6, -4.7 + step, 2.4] } : { hip: [4.8, 8.2, 9.6], knee: [5.9, 7.0 + step * 0.5, 5.8], ankle: [5.8, 8.8 + step, 2.4] }; return [n, Object.fromEntries(Object.entries(q).map(([k, p]) => [k, M(p, n)]))]; }));
export const PIVOT = [0, 1.8, 12];
const HC = [0, -9.2, 27.2]; const HR = [10.2, 8.6, 9.0];
const HF = (() => {
  const f = field([-13, -21.5, 15.6], [13, 1.6, 38.4], 0.22);
  f.add(ell(HR, HC)); f.add(both(ell([5.4, 5.2, 4.4], [5.0, -10.6, 23.4])), 2.2);          // broad, soft cheeks
  f.add(ell([3.7, 3.0, 2.5], [0, -16.2, 23.3]), 2.0); f.add(both(ell([1.7, 1.5, 1.35], [1.25, -18.2, 22.7])), 0.8); f.add(ell([3.4, 3, 2], [0, -14.6, 20.6]), 1.6);   // a short muzzle, a chin
  return f;
})();
/** The face's surface straight ahead at (x, z), and its normal. */
const faceAt = (x, z) => { let y = -22; while (HF.at(x, y, z) > 0.01) { y += clamp(HF.at(x, y, z) * 0.7, 0.02, 0.3); if (y > 2) throw new Error(`no face at ${x}, ${z}`); } return { p: [x, y, z], n: HF.grad(x, y, z, 0.6) }; };
const EYE = [5.2, 27.7];
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const f = faceAt(o * EYE[0], EYE[1]); const y = mul(unit([f.n[0] * 0.85, f.n[1], 0.05]), -1); const z = across([0, 0, 1], y); return [s, { at: add(f.p, mul(y, 0.1)), axes: [cross(y, z), y, z], yaw: Math.atan2(-y[0], y[1]) / DEG, pitch: Math.asin(z[1]) / DEG }]; }));
export const TAIL = [[0, 10.6, 17.4], [1.2, 13.8, 21.2], [3.2, 15.2, 26.4], [5.6, 15.4, 31.4], [8.8, 15.1, 35.6], [12.6, 14.7, 37.8], [16.2, 14.4, 37.0], [18.5, 14.2, 34.0], [19.3, 14.0, 30.4]];
const TAIL_R = [3.4, 3.7, 3.7, 3.6, 3.75, 3.7, 2.85, 1.55, 0.06];
export const TAIL_JOINTS = 5;
export const J = {
  body: [0, 3.0, 12.6], chest: [0, -3.0, 14.6], head: [0, -6.0, 20.8], eye: { L: EYES.L.at, R: EYES.R.at }, ear: { L: [7.6, -8.2, 33.4], R: [-7.6, -8.2, 33.4] }, mouth: [0, -18.6, 21.6],
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92)), drop: [19.4, 14.0, 30.6],
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const bodyW = skinBy([
  ['body', ell([8.9, 7.8, 7.4], [0, 5.4, 14.6])], ['chest', ell([7.8, 6.4, 7.0], [0, -4.0, 14.2])],
  ...FEET.flatMap((n) => [[`leg${n}`, cone(add(LEG[n].hip, [0, 0, -1.2]), LEG[n].knee, 2.9, 2.8)], [`shin${n}`, cone(LEG[n].knee, add(LEG[n].ankle, [0, 0, 1.6]), 2.6, 2.4)], [`foot${n}`, ell([2.4, 2.4, 1.8], add(LEG[n].ankle, [0, -0.2, -1.2]))]]),
], 2.2);
const headW = only('head'); const tailW = (t) => chainW('tail', TAIL_JOINTS, 'body', t);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(515);
  body(S); paws(S); head(S, R); face(S); ears(S); tail(S, R); drop(S);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}
const nap = (p) => 0.04 * Math.sin(p[0] * 2.6 + 1.6 * Math.sin(p[1] * 0.8)) * Math.sin(p[1] * 1.9 + p[2] * 1.2);
const furPaint = (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.52 - 0.6 * cav + 0.15 * (ridge - 0.3) + 0.24 * n[2] - 0.12 * ss(0, -0.9, n[2]) + nap(p) });

function body(S) {
  const f = field([-10.6, -13.4, 1.4], [10.6, 15.4, 25], 0.25);
  f.add(ell([8.9, 8.4, 8.2], [0, 5.4, 14.4])); f.add(ell([7.8, 6.8, 7.4], [0, -3.8, 14.0]), 3.0); f.add(cone([0, -5.4, 18], [0, -8.0, 23], 5.8, 5.6), 2.0); f.add(ell([4.2, 3.4, 4.2], [0, 10.2, 16.4]), 2.4);
  for (const n of FEET) { const q = LEG[n]; f.add(cone(q.hip, q.knee, 3.3, 2.75), 1.4); f.add(cone(q.knee, add(q.ankle, [0, 0, 0.4]), 2.7, 2.4), 0.8); }
  S.surface('body', f, {
    tris: 3000, crease: 1.5, ao: 0.4, colour: 1.5, whole: true, skin: bodyW,
    paint: (p, n, q) => {
      const jag = 0.35 * Math.sin(p[2] * 2.7 + p[0]) + 0.2 * Math.sin(p[2] * 6.1);
      const bib = p[1] < -4 && n[1] < 0.1 && Math.abs(p[0]) < 5.6 - 0.08 * (p[2] - 13) ** 2 * ss(13, 6, p[2]) + jag && p[2] > 7.0; const belly = n[2] < -0.45 && Math.abs(p[0]) < 4.2 + jag && p[2] > 5.6 && p[2] < 10;
      return bib || belly ? { m: 'cream', s: 0.86 - 0.5 * q.cav - 0.3 * ss(-0.15, -0.8, n[2]) - 0.12 * ss(17.4, 20.4, p[2]) } : furPaint(p, n, q);
    },
  });
}

function paws(S) {
  const f = field([-3.8, -5.4, -0.4], [3.8, 3.6, 5], 0.17);
  f.add(cone([0, 0.1, 3.2], [0, 0, 2.0], 2.35, 2.3)); f.add(ell([2.6, 2.7, 1.8], [0, -0.9, 1.5]), 0.9); for (const x of [-1.55, 0, 1.55]) f.add(ell([0.98, 1.25, 1.02], [x, -2.9 + 0.16 * x * x, 1.05]), 0.2); f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.2);
  for (const n of FEET) {
    const a = LEG[n].ankle; const t = (n[1] === 'L' ? 1 : -1) * 9 * DEG; const pl = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    S.surface(`paw ${n}`, f, { place: pl, tris: 430, crease: 0.7, ao: 0.45, whole: true, skin: (p) => { const k = ss(3.9, 2.2, p[2]); return [[`shin${n}`, 1 - k], [`foot${n}`, k]]; }, paint: (p, m, { cav }) => ({ m: 'fur', s: (p[1] < -1.9 ? 0.68 : 0.52) - 0.7 * cav + 0.2 * m[2] }) });
  }
}

/** Where the cream mask ends, over the face's own x: up between the eyes to the nose, under them, and up the cheeks. */
const maskZ = (x) => 23.9 + 2.3 * Math.exp(-((x / 2.5) ** 2)) + 2.2 * ss(6.2, 9.2, Math.abs(x));
function head(S, R) {
  S.surface('head', HF, {
    tris: 3300, crease: 1.4, ao: 0.32, colour: 2.4, error: 0.03, whole: true, skin: headW,
    paint: (p, n, { cav, ridge }) => {
      const jag = 0.2 * Math.sin(p[0] * 4.1) + 0.14 * Math.sin(p[0] * 9.3 + p[1]);
      if (p[1] < -8.6 + jag * 2 + 0.35 * (p[2] - 24) && p[2] < maskZ(p[0]) + jag) return { m: 'cream', s: 0.88 - 0.5 * cav + 0.06 * n[2] - 0.32 * ss(0, -0.85, n[2]) - 0.1 * ss(1, 0.4, Math.hypot((Math.abs(p[0]) - 6.6) / 1.9, (p[2] - 22.6) / 1.3)) };
      if (p[1] < -10 && Math.hypot((Math.abs(p[0]) - 3.3) / 0.78, (p[2] - 31.9) / 0.62) < 1) return { m: 'cream', s: 0.92 };
      return furPaint(p, n, { cav, ridge });
    },
  });
  // the seal, stamped on the forehead: a flat red disc that follows the skull, a paler ring let into it
  const c = faceAt(0, 33.0); const x = across([1, 0, 0], c.n); const y = cross(c.n, x); const ring = (r) => Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * 2 * Math.PI; return add(c.p, add(mul(x, Math.cos(a) * r), mul(y, Math.sin(a) * r))); });
  for (const [i, r] of [0.42, 1.12].entries()) decal(S, `seal ${i}`, HF, { pts: ring(r), w: 0.44, seg: 20, m: 'seal', s: 0.62, lift: 0.1, ao: 0.1, line: true, skin: headW });
  decal(S, 'seal ring', HF, { pts: ring(1.72), w: 0.24, seg: 26, across: 1, m: 'seal', s: 0.46, lift: 0.13, ao: 0.1, line: true, skin: headW });
  // two dashes of ink on each cheek
  for (const o of [1, -1]) {
    for (const [i, [z, x0, x1]] of [[23.8, 7.6, 9.4], [22.2, 7.2, 8.8]].entries()) decal(S, `dash ${o}${i}`, HF, { pts: [x0, (x0 + x1) / 2, x1].map((q) => { const p = [q * o, -20, z + 0.18 * (q - x0)]; let yy = -20; while (HF.at(p[0], yy, p[2]) > 0.05 && yy < 0) yy += 0.05; return [p[0], yy, p[2]]; }), w: 0.2, seg: 5, across: 1, m: 'dash', s: 0.4, lift: 0.07, ao: 0, line: true, skin: headW });
  }
}

function face(S) {
  const look = process.argv[1]?.endsWith('look.mjs');   // a still look shows the open eyes and the small mouth only
  const line = (name, joint, pts, w, m = 'ink') => S.sweep(name, { pts, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s: 0.25 }), skin: only(joint) });
  for (const s of SIDES) {
    const E = EYES[s]; const pl = placeAt(E.at, E.axes); const o = sideOf(s);
    const e = field([-3.2, -1.3, -3.6], [3.2, 1.3, 3.6], 0.12); e.add(ell([2.45, 0.8, 2.95], [0, 0, 0]));
    S.surface(`eye ${s}`, e, {
      tris: 640, place: pl, ao: 0, occludes: false, colour: 2.4, error: 0.04, skin: only(`eye${s}`),
      paint: (p) => {
        const x = p[0] * o; const r = Math.hypot(p[0] / 2.45, p[2] / 2.95);
        if (r > 0.93) return { m: 'ink', s: 0.1 };
        if (Math.hypot((p[0] + 0.55) / 0.62, (p[2] - 1.0) / 0.78) < 1) return { m: 'white', s: 1, glow: 0.35 };       // the glint, on the same side in both eyes
        if (Math.hypot((p[0] - 0.62) / 0.28, (p[2] + 0.95) / 0.36) < 1) return { m: 'white', s: 1, glow: 0.2 };
        if (x > 0 && Math.hypot((x + 0.42) / 2.15, p[2] / 2.65) > 1) return { m: 'white', s: 0.95 };                 // the white, a crescent on the outer side
        const i = Math.hypot((x + 0.25) / 1.0, (p[2] + 0.05) / 1.35); return { m: 'eye', s: i < 1 ? 0 : mix(0.16, 0.9, ss(0.6, -2.2, p[2])), glow: 0.1 * ss(0, -2, p[2]) };
      },
    });
    const at = (x, z) => add(pl.p([x, 0, z]), mul(E.axes[1], -0.42 + 0.055 * x * x));
    if (!look) { line(`shut ${s}`, `shut${s}`, [[-1.9, 0.0], [-1.0, -0.85], [0, -1.12], [1.0, -0.85], [1.9, 0.0]].map(([x, z]) => at(x, z - 0.2)), 0.32); line(`happy ${s}`, `happy${s}`, [[-1.9, -0.8], [-1.05, 0.5], [0, 1.05], [1.05, 0.5], [1.9, -0.8]].map(([x, z]) => at(x, z - 0.1)), 0.34); }
  }
  const N = faceAt(0, 24.6).p; const n = field(add(N, [-1.8, -1.4, -1.5]), add(N, [1.8, 1.4, 1.4]), 0.11); n.add(ell([1.15, 0.75, 0.72], add(N, [0, 0, 0.1]))); n.add(ell([0.5, 0.5, 0.55], add(N, [0, 0.05, -0.45])), 0.4);
  S.surface('nose', n, { tris: 240, ao: 0, skin: headW, colour: 1.5, paint: (p, q) => ({ m: 'nose', s: Math.hypot((p[0] + 0.3) / 0.5, (p[2] - N[2] - 0.55) / 0.2) < 1 ? 1 : 0.48 + 0.2 * q[2] }) });
  const L = (x, z) => { const q = faceAt(x, z); return add(q.p, mul(q.n, 0.05)); };
  line('philtrum', 'head', [add(N, [0, -0.1, -0.7]), L(0, 22.6)], 0.13, 'dash');
  line('smile', 'smile', [L(-2.3, 22.5), L(-1.5, 22.0), L(-0.7, 21.95), L(0, 22.5), L(0.7, 21.95), L(1.5, 22.0), L(2.3, 22.5)], 0.17, 'ink');
  const Q = faceAt(0, 21.6).p; const o = field(add(Q, [-2, -1.4, -2.2]), add(Q, [2, 1.8, 1.6]), 0.11); o.add(ell([1.45, 0.8, 1.35], add(Q, [0, 0.3, -0.3]))); o.sub(rbox([3, 3, 1], add(Q, [0, 0, 1.3]), 0.1), 0.15);
  if (!look) S.surface('mouth', o, { tris: 300, ao: 0, occludes: false, colour: 2, skin: only('mouth'), paint: (p) => { const z = p[2] - Q[2] + 0.3; return Math.hypot(p[0] / 1.24, (z + 0.02) / 1.14) > 1 || z > 0.5 ? { m: 'ink', s: 0.2 } : Math.hypot(p[0] / 0.86, (z + 0.85) / 0.62) < 1 ? { m: 'mouth', s: 0.95 } : { m: 'mouth', s: 0.3 }; } });
}

function ears(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const c = add(J.ear[s], [o * 0.7, -0.3, 1.4]); const n = unit([o * 0.42, -0.9, 0.12]); const x = across([1, 0, -0.35 * o], n); let z = cross(x, n); if (z[2] < 0) z = mul(z, -1);
    const e = field([-4, -2.2, -4], [4, 2.2, 4], 0.18); e.add(ell([3.1, 1.35, 3.3], [0, 0, 0])); e.sub(ell([2.2, 1.3, 2.35], [0, -1.15, -0.1]), 0.2);
    S.surface(`ear ${s}`, e, { place: placeAt(c, [x, mul(n, -1), z]), tris: 520, ao: 0.35, crease: 0.7, whole: true, colour: 1.8, skin: (p) => { const k = ss(-1.6, 0.6, dot(sub(p, J.ear[s]), z)); return [['head', 1 - k], [`ear${s}`, k]]; }, paint: (p, q, { cav }) => { const r = Math.hypot(p[0] / 2.25, (p[2] + 0.1) / 2.42); return p[1] < 0.25 ? (r < 0.97 ? { m: 'inner', s: 0.66 - 0.5 * cav + 0.08 * p[2] } : p[1] < -0.1 ? { m: 'cream', s: 0.86 } : { m: 'fur', s: 0.6 }) : { m: 'fur', s: 0.54 + 0.16 * q[2] }; } });
  }
}

const TIP = 0.55;   // where the brush begins
function tail(S, R) {
  const up = [0, -1, 0.2]; const wet = unit([-0.35, -0.6, 0.75]); const inkS = (n, a, t) => 0.3 + 0.2 * n[2] + 0.05 * Math.sin(a * 7 + 2.5 * t) + 0.42 * ss(0.8, 0.99, dot(n, wet)); const groove = (t, a) => 0.02 * Math.sin(a * 7 + 2.5 * t) * ss(TIP, TIP + 0.12, t) * ss(1, 0.86, t);
  S.sweep('tail', {
    pts: TAIL, seg: 62, sides: 22, up, ao: 0.35, whole: true, width: (t) => spline1(TAIL_R, t), bump: groove, skin: (p, { t }) => tailW(t),
    paint: ({ t, a, n }) => (t > TIP + 0.02 ? { m: 'brush', s: inkS(n, a, t), ao: 0 } : { m: 'fur', s: 0.53 + 0.22 * n[2] + 0.05 * Math.sin(a * 5 + t * 14) }),
  });
  // the edge of the ink: long and short runs of it, each drawn out to a point down the blue. A skin of its own, a hair above the tail, whose rim is the edge itself: paint would come out in steps
  const runs = Array.from({ length: 9 }, (_, i) => ({ a: ((i + (R() - 0.5) * 0.4) / 9) * 2 * Math.PI, l: 0.035 + (i % 2 ? 0.02 : 0.06) + 0.02 * R(), w: 0.34 + 0.1 * R() }));
  const edge = (a) => TIP - Math.max(...runs.map((r) => { const d = Math.abs(((a - r.a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) / r.w; return r.l * ss(1.15, 0, d) ** 1.25; }));
  const cols = 90; const rows = 5; const v = []; const T = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) {
    const a = (i / cols) * 2 * Math.PI; const t = mix(edge(a), TIP + 0.07, j / rows); const c = spline(TAIL, t); const tan = unit(sub(spline(TAIL, t + 0.004), spline(TAIL, t - 0.004))); const e = across(up, tan); const n = unit(add(mul(cross(tan, e), Math.cos(a)), mul(e, Math.sin(a))));
    v.push({ p: add(c, mul(n, spline1(TAIL_R, t) * (1 + groove(t, a)) + mix(0.07, -0.05, ss(0.75, 1, j / rows)))), n, m: 'brush', s: inkS(n, a, t), ao: 0, skin: tailW(t) });
    if (j) { const p0 = (j - 1) * cols + i; const p1 = (j - 1) * cols + ((i + 1) % cols); T.push(p0, p1, p1 + cols, p0, p1 + cols, p0 + cols); }
  }
  const face = dot(cross(sub(v[T[1]].p, v[T[0]].p), sub(v[T[2]].p, v[T[0]].p)), v[T[0]].n); if (face < 0) for (let i = 0; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
  pushMesh(S, 'ink', v, T, 0);
}

function drop(S) {
  const [x, y, z] = J.drop; const f = field([x - 1.8, y - 1.8, z - 6], [x + 1.8, y + 1.8, z - 0.4], 0.14); f.add(ell([1.15, 1.15, 1.3], [x, y, z - 4.2])); f.add(cone([x, y, z - 3.7], [x, y, z - 1.5], 0.85, 0.08), 0.5);
  S.surface('drop', f, { tris: 260, ao: 0.1, colour: 1.5, whole: true, occludes: false, skin: only('drop'), paint: (p, n) => ({ m: 'drop', s: Math.hypot((p[0] - x + 0.42) / 0.3, (p[2] - z + 3.85) / 0.5) < 1 && n[1] < 0 ? 1 : 0.42 + 0.25 * n[2] }) });
}

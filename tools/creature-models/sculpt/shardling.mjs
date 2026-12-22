// Shardling (the crystal knight's first stage): a stocky little golem of clear crystal. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a big round head like a cut ball, its crown plate coming down in a point between the brows, a flat grey-blue face with
// two slanted glowing aqua eyes under heavy ink brows and half a smirk; a barrel of a body panelled in big flat pentagons with dark
// seams; stubby block legs with a knee stone and capped feet; ball shoulders; its left arm a heavy gauntlet hanging to the hip, the
// right fist raised in front round a little prism sword; rainbow flecks caught in every plate, and slivers of colour floating round it.
// The stance is the game's: facing -Y, feet planted wide.
//
// Every block is a hull: an ellipsoid cut by planes (`hull`), its seams traced along the edges and laid on as strips. It is stone,
// so each block belongs to one joint and nothing stretches. The face swaps parts: eyes, happy lines, smirk and open mouth.
import {
  DEG, across, add, clamp, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, blade, decal, onto, pushMesh, shard, sideOf } from './lib/kit.mjs';

const RAMPS = {
  ice: [[0, '#242e40'], [0.18, '#4a5870'], [0.36, '#77859c'], [0.54, '#a2b0c0'], [0.72, '#cad8de'], [0.88, '#ecf8f6'], [1, '#ffffff']],
  seam: [[0, '#0c1422'], [0.5, '#22334c'], [1, '#4a6080']],
  ink: [[0, '#050810'], [1, '#26344c']],
  eye: [[0, '#1c8fa8'], [0.4, '#5fd8e6'], [0.75, '#a8f4f8'], [1, '#f2ffff']],
  mouth: [[0, '#101c30'], [0.5, '#2c4a68'], [1, '#7cc4d4']],
  c0: [[0, '#a83038'], [0.6, '#f0605c'], [1, '#ffa8a0']], c1: [[0, '#b06820'], [0.6, '#f8b04c'], [1, '#ffe0a0']], c2: [[0, '#a8a030'], [0.6, '#f0ec70'], [1, '#fcfcc0']],
  c3: [[0, '#309048'], [0.6, '#74e078'], [1, '#c0f8c0']], c4: [[0, '#2c78b8'], [0.6, '#68b8f4'], [1, '#bce4ff']], c5: [[0, '#7038a8'], [0.6, '#b87cf0'], [1, '#e4c8ff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.4, R: 0.4 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.4, 9.6], chest: [0, 0.4, 13.0], head: [0, 0.2, 21.4],
  hip: legAt([4.6, 0.3, 9.4], 0), knee: legAt([6.9, -1.0, 6.4], 0.6), ankle: legAt([7.6, 0.5, 3.2], 1),
  shoulder: { L: [9.7, 0.4, 19.6], R: [-9.7, 0.4, 19.6] }, elbow: { L: [13.4, 0.2, 15.4], R: [-13.0, -0.6, 15.0] }, wrist: { L: [14.6, -2.4, 10.8], R: [-13.4, -5.8, 14.2] },
  motes: [[-11, 3, 26], [12, 3, 24]],
};
export const HC = [0, -0.4, 28.2]; const HR = [9.3, 8.4, 8.3];
const foreDir = (s) => unit(sub(J.wrist[s], J.elbow[s]));
export const SWORD = unit([-0.42, -0.3, 0.86]);
J.grip = { L: add(J.wrist.L, mul(foreDir('L'), 2.1)), R: add(J.wrist.R, mul(foreDir('R'), 1.5)) };

const FLECKS = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5'];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const R = rng(515); const c = { S, R };
  head(c); face(c); torso(c); legs(c); arms(c); sword(c); motes(c);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

/** `n` directions spread evenly over the ball, knocked about a little. */
const spread = (n, R, j = 0.16, z0 = 1) => Array.from({ length: n }, (_, i) => { const z = z0 * (1 - (2 * (i + 0.5)) / n); const a = i * 2.39996 + 0.4; const r = Math.sqrt(Math.max(0, 1 - z * z)); return unit([Math.cos(a) * r + (R() - 0.5) * j, Math.sin(a) * r + (R() - 0.5) * j, z + (R() - 0.5) * j]); });

/**
 * A block of cut crystal: the ellipsoid `r` cut by a plane per direction in `dirs` ([x, y, z, bias] : a bias widens that plate). `soft` 0 is a
 * polyhedron, 1 the ball. Its seams are traced where two plates are equally near and laid on as dark strips, with flecks of colour between.
 */
function hull({ S, R }, name, { r, at, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], dirs, soft = 0.4, h = 0.24, tris = 300, joint, seam = 0.17, flecks = 3, tone = 0, tent = null, cut = [], skipFleck = null, whole = true, floor = -99, face = -1, light = [-0.5, -0.45, 0.75] }) {
  const U = dirs.map((d) => unit(d.slice(0, 3))); const B = dirs.map((d) => d[3] ?? 0); const rm = Math.min(...r); const place = placeAt(at, axes);
  const val = (q, i, t = true) => dot(q, U[i]) + B[i] + (t && tent ? tent(q, i) : 0);
  const top = (q) => { let a = -1; let b = -1; let va = -9; let vb = -9; for (let i = 0; i < U.length; i++) { const v = val(q, i); if (v > va) { b = a; vb = va; a = i; va = v; } else if (v > vb) { b = i; vb = v; } } return [a, b, va - vb]; };
  const tones = U.map(() => (R() - 0.5) * 0.3);
  const f = field(r.map((v) => -v * 1.12 - 0.4), r.map((v) => v * 1.12 + 0.4), h);
  f.add({ lo: r.map((v) => -v), hi: r, d: (x, y, z) => { const q = [x / r[0], y / r[1], z / r[2]]; const l = Math.hypot(...q); let m = -9; for (let i = 0; i < U.length; i++) m = Math.max(m, val(q, i, false)); return ((1 - soft) * (m - 0.94) + soft * (l - 1)) * rm; } });
  for (const q of cut) f.sub(q, 0.15);
  const L = unit([0, 1, 2].map((i) => dot(unit(light), axes[i])));
  const skin = () => [[joint, 1]];
  S.surface(name, f, {
    tris, place, crease: 0.8, ao: 0.4, colour: 1.0, error: 0.03, whole, skin,
    paint: (p, n) => {
      const q = unit([p[0] / r[0], p[1] / r[1], p[2] / r[2]]); const [a] = top(q);
      // each plate one tone, lighter towards the corner the light comes from, as the sprite draws its sheen
      const d = dot(sub(q, U[a]), L); const g = a === face ? 0.5 : 1; return { m: 'ice', s: 0.57 + tone + tones[a] * (a === face ? 0.2 : 1) + 0.2 * dot(U[a], L) + 0.4 * d * g + 0.16 * g * ss(0.1, 0.17, d) * ss(-0.2, 0.3, dot(U[a], L)) + 0.05 * n[2] };
    },
  });
  // the seams: along each pair's great circle, slid onto the place where the two are equal
  const drop = (q) => { const o = [q[0] * r[0], q[1] * r[1], q[2] * r[2]]; const d = unit(o); let t = Math.hypot(...o) * 1.1; while (t > 0.2 && f.at(...mul(d, t)) > 0) t -= 0.03; return mul(d, t); };
  if (seam) for (let i = 0; i < U.length; i++) for (let j = i + 1; j < U.length; j++) {
    const w = sub(U[j], U[i]); const wl = Math.hypot(...w); const ax = mul(w, 1 / wl); const mid = across(add(U[i], U[j]), ax); const sd = cross(ax, mid); const run = [];
    const flush = () => { if (run.length > 3) { const n = Math.max(2, Math.round(run.length / 7)); const pts = Array.from({ length: n + 1 }, (_, k) => drop(run[Math.round((k / n) * (run.length - 1))])).filter((p) => p[2] > floor); if (pts.length < 2) { run.length = 0; return; }
      const e = pts.length - 1; pts[0] = add(pts[0], mul(unit(sub(pts[0], pts[1])), 0.14)); pts[e] = add(pts[e], mul(unit(sub(pts[e], pts[e - 1])), 0.14)); decal(S, `${name} seam`, f, { pts, w: seam, seg: e, across: 1, line: true, m: 'seam', s: 0.35, lift: 0.05, ao: 0.1, skin, place }); } run.length = 0; };
    for (let k = -90; k <= 90; k += 1.5) {
      const a = k * DEG; let q = add(mul(mid, Math.cos(a)), mul(sd, Math.sin(a)));
      for (let e = 0; e < 14; e++) q = unit(add(q, mul(ax, clamp((val(q, i) - val(q, j)) / (wl + (tent ? 0.8 : 0)), -0.2, 0.2))));
      const [t0, t1, g] = top(q); if (g < (tent ? 0.008 : 0.03) && ((t0 === i && t1 === j) || (t0 === j && t1 === i))) run.push(q); else flush();
    }
    flush();
  }
  // flecks: short slanted dashes, now and then two side by side
  const spots = spread(Math.max(1, flecks * 2), R, 0.5); let made = 0;
  for (const q0 of spots.filter((_, i) => i % 2).concat(spots.filter((_, i) => !(i % 2)))) {
    const q = unit(q0); if (made >= flecks) break; if (skipFleck?.(q) || top(q)[2] < 0.1) continue; made++;
    const p = drop(q); if (p[2] < floor + 0.5) continue; const n = f.grad(...p); const e = across([0, 0, 1], n); const b = cross(n, e); const a = (35 + R() * 30) * DEG; const dir = add(mul(b, Math.cos(a)), mul(e, Math.sin(a))); const l = (0.55 + 0.5 * R()) * Math.min(1, 0.45 + rm * 0.1); const two = R() > 0.4;
    for (let k = 0; k < (two ? 2 : 1); k++) { const o = add(p, mul(cross(n, dir), k * 0.62)); decal(S, `${name} fleck`, f, { pts: [sub(o, mul(dir, l * (k ? 0.6 : 1))), add(o, mul(dir, l * (k ? 0.7 : 1)))], w: 0.26 + 0.12 * R(), seg: 1, across: 1, line: true, m: FLECKS[Math.floor(R() * 6)], s: 0.7, glow: 0.12, lift: 0.055, ao: 0.1, skin, place }); }
  }
  return { f, place, drop, top };
}

// ---- the head -----------------------------------------------------------------------------------------------------------

const HEAD_DIRS = [
  [0, -1, -0.16, 0.16], [0, -0.42, 0.95], [0.72, -0.4, 0.62], [-0.72, -0.4, 0.62], [1, -0.12, -0.1], [-1, -0.12, -0.1], [0.66, -0.35, -0.72], [-0.66, -0.35, -0.72], [0, -0.2, -1],
  [0.5, 0.45, 0.8], [-0.5, 0.45, 0.8], [0, 1, 0.42], [0.8, 0.72, 0.1], [-0.8, 0.72, 0.1], [0.45, 0.8, -0.6], [-0.45, 0.8, -0.6],
];
/** The face, in its own x and z about the head's middle. */
const EYE = [3.75, -0.95]; const ER = [2.3, 2.2];
let faceField = null;
function head(c) {
  // the crown plate's point between the brows
  const tent = (q, i) => (i === 1 && q[1] < 0 ? 0.34 * Math.max(0, 1 - Math.abs(q[0]) / 0.34) : 0);
  const g = hull(c, 'head', { r: HR, at: HC, dirs: HEAD_DIRS, soft: 0.76, h: 0.26, tris: 1700, joint: 'head', seam: 0.17, flecks: 30, tent, face: 0, whole: true, skipFleck: (q) => q[1] < -0.55 && Math.abs(q[0]) < 0.62 && q[2] < 0.32 && q[2] > -0.6 });
  faceField = g;
}
const frontAt = (x, z, k = 0) => { const { f } = faceField; const p = onto(f, [x, -11, z], [0, 1, 0]); return add(add(HC, p), mul(f.grad(...p), k)); };
/** The eyes' frames: x across, y into the head, z up along the skull. */
const eyeAxes = (m) => { const n = unit([m * EYE[0] / HR[0] ** 2, -HR[1] * 0.86 / HR[1] ** 2, 0]); const y = mul(n, -1); const z = across([0, 0, 1], y); return [cross(y, z), y, z]; };
export const EYES = Object.fromEntries(SIDES.map((s) => { const m = sideOf(s); const axes = eyeAxes(m); return [s, { at: add(HC, [m * EYE[0], -7.42, EYE[1]]), axes, yaw: Math.atan2(-axes[1][0], axes[1][1]) / DEG }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at }; J.mouth = add(HC, [0, -7.9, -4.3]);

function face({ S }) {
  const look = !!process.env.LOOK;   // a still look shows the open eyes and the smirk only
  const line = (name, joint, pts, w, m = 'ink', glow = 0, s = 0.3) => S.sweep(name, { pts, seg: 10, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.6, ao: 0, occludes: false, paint: () => ({ m, s, glow }), skin: () => [[joint, 1]] });
  for (const s of SIDES) {
    const m = sideOf(s); const E = EYES[s]; const place = placeAt(E.at, E.axes);
    const lid = (x) => 0.8 + 0.42 * x * m;                                                       // cut slanting by the brow: low at the nose, high outside
    const e = field([-2.4, -1.2, -2.4], [2.4, 1.2, 2.4], 0.1); e.add(ell([ER[0] - 0.12, 0.62, ER[1] - 0.12], [0, 0.1, 0])); e.sub({ lo: [-3, -2, -1], hi: [3, 2, 3], d: (x, y, z) => (lid(x) - z) * 0.92 }, 0.12);
    S.surface(`eye ${s}`, e, {
      tris: 360, place, ao: 0, occludes: false, colour: 2.5, error: 0.02, skin: () => [[`eye${s}`, 1]],
      paint: (p) => {
        const d = Math.hypot((p[0] + m * 0.14) / 1.9, (p[2] + 0.2) / 1.8);
        return { m: 'eye', s: mix(1, 0.06, ss(0.3, 1.12, d)), glow: mix(0.3, 0.1, ss(0.3, 1.0, d)) };
      },
    });
    const B = (x, z, o = 0.0) => add(place.p([x, -0.55 - o + 0.05 * x * x, z]), [0, 0, 0]);
    // the brow: a heavy tapered slab of ink, from beside the nose up and out
    S.sweep(`brow ${s}`, { pts: [B(-m * 2.35, -0.1), B(-m * 1.1, 0.42), B(m * 0.7, 1.2), B(m * 2.8, 2.15, -0.3)], seg: 8, sides: 6, up: E.axes[1].map((v) => -v), round: 0.7, width: (t) => 0.46 * (0.55 + 0.45 * Math.sin(Math.PI * clamp(t * 1.15 + 0.1))) * (1 - 0.7 * clamp((t - 0.7) / 0.3)), thick: 0.42, ao: 0, occludes: false, paint: ({ top }) => ({ m: 'ink', s: 0.2 + 0.3 * Math.max(0, top) }), skin: () => [[`brow${s}`, 1]] });
    if (!look) line(`happy ${s}`, `happy${s}`, [[-1.6, -0.7], [-0.9, 0.35], [0, 0.8], [0.9, 0.35], [1.6, -0.7]].map(([x, z]) => place.p([x, -0.2 + 0.06 * x * x, z])), 0.34, 'eye', 0.35, 0.8);
  }
  const M = (x, z, k = 0.06) => frontAt(x, z, k);
  line('smirk', 'smile', [M(-1.7, -4.35), M(-0.7, -4.5), M(0.5, -4.35), M(1.35, -3.85), M(1.75, -3.25)], 0.2);
  if (!look) {
    const o = field([-2.4, -1, -2], [2.4, 1, 1], 0.11); o.add(ell([1.75, 0.5, 1.5], [0, 0, -0.3])); o.sub(rbox([3, 2, 1], [0, 0, 1.15], 0.1), 0.15);
    S.surface('mouth', o, { tris: 220, ao: 0, occludes: false, colour: 2, place: placeAt(add(M(0, -4.4), [0, 0.12, 0]), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), skin: () => [['mouth', 1]], paint: (p) => (Math.hypot(p[0] / 1.5, (p[2] + 0.3) / 1.25) > 1 || p[2] > -0.02 ? { m: 'ink', s: 0.2 } : p[2] < -0.95 ? { m: 'mouth', s: 0.85 } : { m: 'mouth', s: 0.2 }) });
  }
}

// ---- body and limbs ------------------------------------------------------------------------------------------------------

function torso(c) {
  const dirs = [[0, -1, -0.14, 0.06], [0.6, -0.72, 0.5], [-0.6, -0.72, 0.5], [0.86, -0.6, -0.22], [-0.86, -0.6, -0.22], [0.42, -0.62, -0.8], [-0.42, -0.62, -0.8], [1, 0.1, 0.3], [-1, 0.1, 0.3], [0.85, 0.45, -0.4], [-0.85, 0.45, -0.4], [0, 1, 0.08, 0.06], [0.72, 0.75, 0.25], [-0.72, 0.75, 0.25], [0, 0.7, -0.75], [0, 0.65, 0.85], [0, -0.1, -1], [0, -0.35, 1]];
  hull(c, 'torso', { r: [9.2, 7.9, 7.7], at: [0, 0.4, 14.4], dirs, soft: 0.42, h: 0.27, tris: 1300, joint: 'chest', seam: 0.17, flecks: 44, whole: true });
  // the hips under it, seen between the legs
  hull(c, 'hips', { r: [6.6, 5.4, 3.4], at: [0, 0.5, 8.7], dirs: spread(12, c.R), soft: 0.4, tris: 260, joint: 'body', seam: 0.13, flecks: 3, tone: -0.14 });
}

function legs(c) {
  const { S, R } = c;
  for (const s of SIDES) {
    const m = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]];
    hull(c, `thigh ${s}`, { r: [4.0, 4.1, 3.5], at: add(lerp3(h, k, 0.5), [m * 0.2, 0, 0.1]), dirs: spread(11, R), soft: 0.35, tris: 220, joint: `leg${s}`, seam: 0.14, flecks: 5 });
    hull(c, `shin ${s}`, { r: [3.5, 3.5, 2.9], at: add(lerp3(k, a, 0.55), [0, 0.2, -0.1]), dirs: spread(10, R), soft: 0.3, tris: 200, joint: `shin${s}`, seam: 0.13, flecks: 3, tone: -0.06 });
    hull(c, `knee ${s}`, { r: [1.75, 1.35, 1.6], at: add(k, [m * 0.5, -2.7, -0.4]), dirs: spread(9, R), soft: 0.2, h: 0.18, tris: 110, joint: `shin${s}`, seam: 0, flecks: 0, tone: 0.16 });
    // the foot: a capped toe block and a heel, turned out
    const t = m * 20 * DEG; const axes = [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]; const P = placeAt([a[0], a[1], 0], axes).p; const ground = (z) => [rbox([8, 8, 4], [0, 0, z - 4], 0.02)];
    hull(c, `heel ${s}`, { r: [3.1, 2.9, 3.2], at: P([0, 0.9, 1.1]), axes, dirs: spread(9, R), soft: 0.2, h: 0.2, tris: 160, joint: `foot${s}`, seam: 0.12, flecks: 1, tone: -0.12, cut: ground(-1.1), floor: -1.02 });
    // the cap: two slanted plates meeting over the toes, a flat front
    hull(c, `toes ${s}`, { r: [3.45, 3.9, 2.9], at: P([0, -1.8, 0.5]), axes, dirs: [[0, -1, 0.1], [0.55, -0.4, 0.75], [-0.55, -0.4, 0.75], [1, -0.3, 0], [-1, -0.3, 0], [0, 0.6, 1]], soft: 0.3, h: 0.2, tris: 220, joint: `foot${s}`, seam: 0.13, flecks: 3, tone: 0.1, cut: ground(-0.5), floor: -0.42 });
  }
}

/** A closed fist of blocks: x along what it holds, y out of the knuckles, z the back of the hand. */
function fistField(k) {
  const f = field([-2.9 * k, -2.4 * k, -2.6 * k], [2.9 * k, 3 * k, 2.4 * k], 0.15 * k); const P = (v) => v.map((x) => x * k);
  f.add(rbox(P([1.8, 1.25, 1.2]), P([0, -0.2, 0.25]), 0.95 * k));
  for (let i = 0; i < 3; i++) { const x = 1.25 - i * 1.25; f.add(rbox(P([0.58, 0.85, 0.75]), P([x, 1.35, 0.75]), 0.22 * k), 0); f.add(rbox(P([0.56, 0.62, 0.9]), P([x, 1.75, -0.75]), 0.22 * k), 0); f.add(rbox(P([0.55, 0.85, 0.5]), P([x, 0.65, -1.65]), 0.2 * k), 0); }
  f.add(rbox(P([0.6, 1.15, 0.6]), P([1.95, 0.55, -0.95]), 0.25 * k, [unit([1, 0.2, 0]), unit([-0.2, 1, -0.4]), unit([0, 0.4, 1])]), 0);
  return f;
}
function arms(c) {
  const { S, R } = c;
  for (const s of SIDES) {
    const m = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const up = unit(sub(e, a)); const y = foreDir(s);
    const fr = (d) => { const z = across([m, 0.2, 0.3], d); return [cross(d, z), d, z]; };
    hull(c, `shoulder ${s}`, { r: [4.3, 4.3, 3.9], at: add(a, [m * 0.5, 0, 0.2]), dirs: spread(12, R), soft: 0.34, tris: 300, joint: `arm${s}`, seam: 0.15, flecks: 6, tone: 0.04 });
    hull(c, `upper arm ${s}`, { r: [3.0, 3.6, 3.0], at: lerp3(a, e, 0.78), axes: fr(up), dirs: spread(10, R), soft: 0.35, tris: 180, joint: `arm${s}`, seam: 0.13, flecks: 2, tone: -0.1 });
    // the left forearm is a great gauntlet, the right a plain block
    const big = s === 'L';
    hull(c, `forearm ${s}`, { r: big ? [4.3, 5.2, 4.3] : [3.0, 3.9, 3.0], at: lerp3(e, w, big ? 0.45 : 0.4), axes: fr(y), dirs: spread(big ? 13 : 10, R), soft: 0.36, tris: big ? 360 : 220, joint: `fore${s}`, seam: 0.15, flecks: big ? 8 : 3, tone: big ? 0.06 : 0 });
    // the hanging fist shows its back to the front, the thumb inwards; the other closes round the grip
    const gx = big ? across([-1, -0.45, 0], y) : SWORD; const gy = across(y, gx); let gz = cross(gx, gy); if (dot(gz, big ? [0.4, -1, 0] : [m, 0.2, 0.1]) < 0) gz = mul(gz, -1);
    const k = big ? 1.5 : 1.12;
    S.surface(`fist ${s}`, fistField(k), { tris: 620, crease: 0.45, ao: 0.45, error: 0.02, colour: 1.0, place: placeAt(sub(J.grip[s], mul(gy, 0.75 * k)), [gx, gy, gz]), skin: () => [[`hand${s}`, 1]], paint: (p, n, { cav, ridge }) => ({ m: 'ice', s: 0.68 + 0.16 * n[2] - 1.0 * cav + 0.45 * (ridge - 0.3) + 0.1 * Math.sin(p[0] * 2.4) }) });
  }
}

/** The little sword: a cut prism with the whole rainbow run through it, two crystal quillons and a stone for a pommel. */
function sword({ S, R }) {
  const X = SWORD; const Z = across([0.35, -1, 0.1], X); const Y = cross(Z, X); const P = placeAt(J.grip.R, [X, Y, Z]).p; const skin = () => [['sword', 1]];
  const W = (t) => 2.05 * (t < 0.72 ? mix(0.8, 1.06, t / 0.72) : 1.06 * (1 - (t - 0.72) / 0.28) ** 0.9) + 0.02;
  const bands = ['c5', 'c4', 'c3', 'c2', 'c1', 'c0', 'c5', 'c4', 'c3'];
  blade(S, 'sword blade', { pts: [P([2.4, 0, 0]), P([8, 0.1, 0]), P([13.2, 0, 0]), P([18.4, -0.2, 0])], up: Z, wl: W, wr: (t) => W(Math.min(1, t * 1.05)) , thick: (t) => 0.95 * (1 - 0.6 * Math.max(0, t - 0.6)) * (t > 0.99 ? 0.05 : 1), xs: [-1, -0.62, -0.12, 0.5, 1], hs: [0, 0.8, 1, 0.75, 0], seg: 16, ease: (u) => u, skin, ao: 0.1,
    // edges of clear ice, the bands slanting across the middle
    paint: ({ t, k }) => { if (k === 0 || t > 0.86) return { m: 'ice', s: 0.95 - 0.12 * (t > 0.93 && k > 1) }; const b = t * 9.5 + (k === 1 ? 0.6 : k === 2 ? 0 : -0.8); const i = Math.floor(b); if (k === 3 && i % 3 === 0) return { m: 'ice', s: 0.8 }; return { m: bands[((i % 9) + 9) % 9], s: k === 2 ? 0.7 : 0.95, glow: 0.06 }; } });
  for (const q of [1, -1]) shard(S, `quillon ${q}`, { at: P([2.2, 0.3 * q, 0]), dir: sub(P([3.4, 3.6 * q, 0.1]), P([2.2, 0.3 * q, 0])), out: Z, L: 4.1, W: 1.0, flat: 0.8, n: 6, skin, tone: 0.16, ao: 0.2 }, R);
  hull({ S, R }, 'sword collar', { r: [1.0, 1.35, 1.0], at: P([2.1, 0, 0]), axes: [X, Y, Z], dirs: spread(8, R), soft: 0.2, h: 0.15, tris: 60, joint: 'sword', seam: 0, flecks: 0, tone: -0.05 });
  S.sweep('sword grip', { pts: [P([2, 0, 0]), P([0, 0, 0]), P([-3.0, 0, 0])], seg: 3, sides: 6, up: Z, width: () => 0.6, paint: () => ({ m: 'ice', s: 0.35 }), skin });
  hull({ S, R }, 'sword pommel', { r: [1.15, 1.1, 1.1], at: P([-3.3, 0, 0]), axes: [X, Y, Z], dirs: spread(8, R), soft: 0.1, h: 0.15, tris: 60, joint: 'sword', seam: 0, flecks: 0, tone: 0.1 });
}

/** Slivers of colour hanging in the air round it, in two swarms, clear of the face. */
function motes({ S }) {
  const list = [[-14.5, 2, 28.5, 1.1, 'c1'], [-11.8, 4, 33.6, 0.9, 'c0'], [-16.5, 3, 22, 0.8, 'c4'], [-8.0, 6, 37.2, 0.9, 'c5'], [-15.6, 4, 9, 0.8, 'c2'], [12.6, 4, 32.4, 1.1, 'c5'], [15.6, 2, 26.6, 0.9, 'c0'], [8.0, 6, 37.0, 0.9, 'c3'], [18.4, 2, 19.4, 0.8, 'c1'], [17.6, 1, 6.6, 0.8, 'c4']];
  for (const [x, y, z, k, m] of list) {
    const d = unit([x * 0.6, 0, z - 16]); const b = [d[2], 0, -d[0]]; const c = [x, y, z]; const sk = [[x < 0 ? 'motes1' : 'motes2', 1]]; const v = []; const T = [];
    const tip = [add(c, mul(d, 1.15 * k)), add(c, mul(d, -1.0 * k))]; const ring = [add(c, mul(b, 0.52 * k)), add(c, [0, -0.45 * k, 0]), add(c, mul(b, -0.52 * k)), add(c, [0, 0.36 * k, 0])];
    for (const t of tip) for (let i = 0; i < 4; i++) { const q = [t, ring[i], ring[(i + 1) % 4]]; let n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (dot(n, sub(lerp3(q[1], q[2], 0.5), c)) < 0) n = mul(n, -1); q.forEach((p) => { T.push(v.length); v.push({ p, n, m, s: 0.68 + 0.2 * n[2] - 0.1 * n[0], glow: 0.25, ao: 0, skin: sk }); }); }
    pushMesh(S, 'mote', v, T, 0);
  }
}

// Coldplate (Ice / Steel, the first of the frost knights): a round little golem of ice in riveted bronze. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a barrel of a body panelled like a football, ice plates in every blue on the front and flanks, bronze ones with rivets at the
// collar, on its left breast and all over the back, dark seams between; a ridge of bronze vertebrae down the spine; a round helm, steel-blue at
// the sides, bronze over the brow with a pane of ice in the middle, a dark T of a visor and a bar of cold light in it; two domes of cut ice in
// riveted bronze frames for shoulders; ice upper arms, forearms half ice and half bronze, a bronze cuff, grey fists with bronze fingers; short
// ice legs with a bronze ball for a knee and broad bronze feet; slivers of ice and bronze hanging in the cold round it.
// The stance is the game's: facing -Y, feet planted wide, fists hanging.
//
// Every block is a hull: an ellipsoid cut by a plane per plate (`hull`), each plate its own material, the seams laid on as strips along the edges,
// so ice and bronze always part on a seam. It is all armour: each block belongs to one joint.
import {
  DEG, across, add, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, decal, pushMesh, sideOf } from './lib/kit.mjs';

const RAMPS = {
  ice: [[0, '#142a54'], [0.2, '#24508a'], [0.4, '#3c80bc'], [0.58, '#64aedc'], [0.76, '#9cdaf0'], [0.9, '#d4f6fa'], [1, '#ffffff']],
  bronze: [[0, '#28180e'], [0.2, '#583422'], [0.4, '#90583a'], [0.6, '#c28254'], [0.8, '#e6ae80'], [1, '#ffe0ba']],
  steel: [[0, '#161a22'], [0.25, '#363f4c'], [0.5, '#5e6c7c'], [0.75, '#8e9eac'], [1, '#ccd8de']],
  seam: [[0, '#0c1c3c'], [0.5, '#1c3c6c'], [1, '#4474a4']],
  frost: [[0, '#8cd0ec'], [1, '#f4ffff']],
  dark: [[0, '#05070c'], [1, '#222c3a']],
  eye: [[0, '#2c88b0'], [0.4, '#6ccce4'], [0.75, '#b4f4fc'], [1, '#ffffff']],
};
const LIGHT = unit([-0.45, -0.5, 0.75]);

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.4, R: 0.4 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  body: [0, 0.4, 11.4], chest: [0, 0.4, 14.6], head: [0, -0.8, 28.8],
  hip: legAt([4.2, 0.3, 11.2], 0), knee: legAt([7.0, -1.2, 7.6], 0.6), ankle: legAt([7.8, 0.5, 3.2], 1),
  shoulder: lr([10.2, 0.2, 25.6]), elbow: lr([14.0, 0.2, 19.2]), wrist: lr([14.8, -2.4, 12.8]),
  eyes: [0, -7.0, 33.6], motes: [[-12, 1, 12], [12, 1, 12]],
};
const HC = [0, -1.4, 33.6]; const HR = [6.1, 6.1, 6.6];
const foreDir = (s) => unit(sub(J.wrist[s], J.elbow[s]));

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const c = { S, R: rng(808) };
  torso(c); helm(c); shoulders(c); arms(c); legs(c); motes(c);
  return S.finish({ aoGain: 0.58, lift: 0.12, cull: 0.003 });
}

/** `n` directions spread evenly over the ball, knocked about a little. */
const spread = (n, R, j = 0.16) => Array.from({ length: n }, (_, i) => { const z = 1 - (2 * (i + 0.5)) / n; const a = i * 2.39996 + 0.4; const r = Math.sqrt(Math.max(0, 1 - z * z)); return unit([Math.cos(a) * r + (R() - 0.5) * j, Math.sin(a) * r + (R() - 0.5) * j, z + (R() - 0.5) * j]); });
/** Splinters for a limb: directions that lie along it (z), no two pushing equally hard, so long plates run beside short ones. */
const splinters = (n, R) => spread(n, R, 0.5).map(([x, y, z]) => { const l = Math.hypot(x, y) || 1; const k = Math.abs(z) > 0.86 ? 1 : 0.5; return [...unit([x / l, y / l, z * k * (Math.abs(z) > 0.86 ? 3 : 1)]), (R() - 0.5) * 0.22]; });
/** What a plate is painted with. Ice: `cut` is the tone of the kite it lies in, and a broad sheen; bronze is beaten metal, plain but for its light. */
const plate = (m, p, nn, i, tone, cut = 0) => {
  if (m !== 'ice') return { m, s: 0.5 + tone + 0.34 * dot(nn, LIGHT) + 0.3 * (i.ridge - 0.3) - 0.5 * i.cav + 0.03 * Math.sin(p[0] * 2.3 + p[2] * 1.7) };
  return { m, s: 0.5 + tone + cut + 0.32 * dot(nn, LIGHT) - 0.4 * i.cav };
};

/**
 * A block of plates: the ellipsoid `r` cut by a plane per direction in `dirs` ([x, y, z, bias, material]), `soft` 0 a polyhedron, 1 the ball. Its seams run
 * where two plates are equally near. An ice plate is cut into kites from a point near its middle to its corners, each its own blue, white
 * lines between; bronze plates stand proud and get `rivets` studs just inside their corners. `frost`: ice meets ice in a white line, not a dark one.
 */
function hull({ S, R }, name, { r, at, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], dirs, mat = 'ice', soft = 0.4, h = 0.24, tris = 300, joint, seam = 0.17, tone = 0, cut = [], rivets = 0, floor = -99, frost = false, step = 0.16 }) {
  const U = dirs.map((d) => unit(d.slice(0, 3))); const B = dirs.map((d) => d[3] ?? 0); const M = dirs.map((d) => d[4] ?? mat); const rm = Math.min(...r); const place = placeAt(at, axes);
  const val = (q, i) => dot(q, U[i]) + B[i];
  const top = (q) => { let a = -1; let b = -1; let va = -9; let vb = -9; for (let i = 0; i < U.length; i++) { const v = val(q, i); if (v > va) { b = a; vb = va; a = i; va = v; } else if (v > vb) { b = i; vb = v; } } return [a, b, va - vb]; };
  const tones = U.map((_, i) => (R() - 0.5) * (M[i] === 'ice' ? 0.26 : 0.12));
  // where two plates meet: great circles, slid onto the place where both are equally near
  const runs = []; const ends = [];
  for (let i = 0; i < U.length; i++) for (let j = i + 1; j < U.length; j++) {
    const w = sub(U[j], U[i]); const wl = Math.hypot(...w); const ax = mul(w, 1 / wl); const mid = across(add(U[i], U[j]), ax); const sd = cross(ax, mid); let run = [];
    const flush = () => { if (run.length > 3) { ends.push(run[0], run[run.length - 1]); runs.push({ i, j, run }); } run = []; };
    for (let k = -90; k <= 90; k += 1.5) {
      const a = k * DEG; let q = add(mul(mid, Math.cos(a)), mul(sd, Math.sin(a))); for (let e = 0; e < 14; e++) q = unit(add(q, mul(ax, clamp((val(q, i) - val(q, j)) / wl, -0.2, 0.2))));
      const [t0, t1, g] = top(q); if (g < 0.03 && ((t0 === i && t1 === j) || (t0 === j && t1 === i))) run.push(q); else flush();
    }
    flush();
  }
  const corners = U.map((u, i) => { const l = []; for (const q of ends) if (val(q, i) > val(q, top(q)[0]) - 0.05 && !l.some((o) => dot(o, q) > 0.985)) l.push(q); return l; });
  const kites = U.map((u, i) => { if (M[i] !== 'ice' || corners[i].length < 3) return null; const mid = corners[i].reduce((o, q) => add(o, q), [0, 0, 0]); const c0 = unit(add(mul(unit(mid), 1), mul(sub(corners[i][Math.floor(R() * corners[i].length)], unit(mid)), 0.5))); const X = across([0.3, 0.2, 1], c0); const Y = cross(c0, X); const an = (q) => Math.atan2(dot(q, Y), dot(q, X)); const list = corners[i].map((q) => ({ q, a: an(q) })).sort((a, b) => a.a - b.a); const t = list.map((_, k) => 0.17 * (k % 2 ? 1 : -1) * (0.5 + 0.5 * R()) + (R() > 0.78 ? 0.14 : 0)); return { c0, an, list, t }; });
  const kite = (a, q) => { const K = kites[a]; if (!K) return 0; const g = K.an(q); let k = K.list.length - 1; for (let i = 0; i < K.list.length; i++) if (g >= K.list[i].a) k = i; return K.t[k]; };
  const f = field(r.map((v) => -v * 1.12 - 0.5), r.map((v) => v * 1.12 + 0.5), h);
  f.add({ lo: r.map((v) => -v), hi: r, d: (x, y, z) => { const q = [x / r[0], y / r[1], z / r[2]]; let m = -9; for (let i = 0; i < U.length; i++) m = Math.max(m, val(q, i)); return ((1 - soft) * (m - 0.94) + soft * (Math.hypot(...q) - 1)) * rm; } });
  if (step) f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 0.8) return 0; const [a, , g] = top(unit([x / r[0], y / r[1], z / r[2]])); return (M[a] === 'bronze' ? step : 0) - 0.18 * ss(0.05, 0, g); });
  for (const q of cut) f.sub(q, 0.15);
  const skin = () => [[joint, 1]];
  S.surface(name, f, { tris, place, crease: 0.7, ao: 0.4, colour: 1.6, error: 0.03, whole: true, skin, paint: (p, n, i) => { const q = unit([p[0] / r[0], p[1] / r[1], p[2] / r[2]]); const [a] = top(q); return plate(M[a], p, place.n(n), i, tone + tones[a], kite(a, q)); } });
  const drop = (q) => { const o = [q[0] * r[0], q[1] * r[1], q[2] * r[2]]; const d = unit(o); let t = Math.hypot(...o) * 1.12; while (t > 0.2 && f.at(...mul(d, t)) > 0) t -= 0.03; return mul(d, t); };
  const lay = (nm, qs, w, m, sh, lift, over = 0.12) => { const pts = qs.map(drop).filter((p) => p[2] > floor); if (pts.length < 2) return; const e = pts.length - 1; pts[0] = add(pts[0], mul(unit(sub(pts[0], pts[1])), over)); pts[e] = add(pts[e], mul(unit(sub(pts[e], pts[e - 1])), over)); decal(S, `${name} ${nm}`, f, { pts, w, seg: e, across: 1, line: true, m, s: sh, lift, ao: 0.1, skin, place }); };
  kites.forEach((K) => { if (K && seam && rm > 4) for (const { q } of K.list) lay('flaw', [K.c0, unit(lerp3(K.c0, q, 0.5)), q], seam * 0.3, 'frost', 0.4, 0.04, 0); });
  if (seam) for (const { i, j, run } of runs) { const cold = frost && M[i] === 'ice' && M[j] === 'ice'; const mixed = M[i] !== M[j]; const n = Math.max(2, Math.round(run.length / (rm > 4 ? 8 : 12))); lay('seam', Array.from({ length: n + 1 }, (_, k) => run[Math.round((k / n) * (run.length - 1))]), cold ? seam * 0.6 : mixed ? seam * 1.15 : seam, cold ? 'frost' : 'seam', cold ? 0.7 : 0.3, mixed ? 0.14 : 0.12); }
  // rivets a little inside the corners of the bronze plates
  if (rivets) U.forEach((u, i) => { if (M[i] === 'bronze') for (const q of corners[i].slice(0, rivets)) { const c = drop(unit(lerp3(q, u, 0.3))); if (c[2] > floor) stud(S, `${name} rivet`, place.p(c), place.n(f.grad(...c)), skin); } });
  return { f, place, drop, top };
}
/** A rivet: a little dome of bronze. */
const stud = (S, name, c, n, skin, r = 0.24, m = 'bronze') => S.sweep(name, { pts: [add(c, mul(n, -0.1)), add(c, mul(n, 0.1)), add(c, mul(n, 0.2))], seg: 2, sides: 5, up: Math.abs(n[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1], width: (t) => r * (1 - 0.75 * t * t), ao: 0.1, caps: false, paint: ({ t }) => ({ m, s: 0.42 + 0.45 * t }), skin });
/** A band of bronze run along `pts`, square in section, with rivets every so often. */
function band(S, name, pts, w, th, up, skin, { seg = 20, rivets = 0, m = 'bronze', tone = 0 } = {}) {
  S.sweep(name, { pts, seg, sides: 6, up, round: 0.75, caps: false, width: () => w, thick: th, ao: 0.35, paint: ({ top, side, n }) => ({ m, s: 0.5 + tone + 0.26 * dot(n, LIGHT) + 0.1 * Math.max(0, top) - 0.1 * Math.abs(side) ** 4 }), skin });
  for (let i = 0; i < rivets; i++) { const u = (i + 0.5) / rivets * (pts.length - 1); const k = Math.min(pts.length - 2, Math.floor(u)); const c = lerp3(pts[k], pts[k + 1], u - k); const n = unit(typeof up === 'function' ? up(u / (pts.length - 1)) : up); stud(S, `${name} rivet ${i}`, add(c, mul(n, th * 0.98)), n, skin, 0.22); }
}
const ringAt = (c, x, y, r, n = 13, a0 = 0, a1 = 360) => Array.from({ length: n }, (_, i) => { const a = mix(a0, a1, i / (n - 1)) * DEG; return add(c, add(mul(x, Math.cos(a) * r), mul(y, Math.sin(a) * r))); });

// ---- the body ------------------------------------------------------------------------------------------------------------

function torso(c) {
  const { S } = c; const b = 'bronze'; const i = 'ice';
  // the front is no pattern: [azimuth (+ its left), height, how far the plate pushes its neighbours back, material], great plates among slivers
  const at = ([az, el, w, m]) => [Math.sin(az * DEG) * Math.cos(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), w * 0.5, m];
  const dirs = [
    ...[[-26, 16, 0.17, i], [-6, -27, 0.1, i], [-58, -6, 0.02, i], [-47, -31, -0.03, b], [-66, 27, -0.02, i], [-24, -56, 0, i], [16, -58, -0.03, i], [2, 47, -0.02, i], [-38, 52, 0.03, b],
      [33, 21, 0.17, b], [38, 54, 0.02, b], [54, -9, 0.03, b], [28, -20, -0.06, 'steel'], [70, 24, -0.03, b], [49, -38, 0.05, i], [92, 4, 0.05, i], [84, -34, -0.02, i], [100, 42, 0, i], [-92, -4, 0.09, i], [-84, -44, 0, i], [-98, 40, -0.02, i], [118, -20, 0, i], [-122, -26, -0.03, i]].map(at),
    [0.55, 0.9, 0.3, 0.06, b], [-0.55, 0.9, 0.3, 0.06, b], [0.5, 0.86, -0.42, 0.02, b], [-0.5, 0.86, -0.42, 0.02, b], [0.3, 0.6, 0.9, 0.02, b], [-0.3, 0.6, 0.9, 0.02, b], [0.4, 0.4, -0.95, 0, b], [-0.4, 0.4, -0.95, 0, b], [0, 0, 1], [0, -0.2, -1],
  ];
  hull(c, 'torso', { r: [10.0, 8.8, 9.6], at: [0, 0.4, 21.0], dirs, soft: 0.68, h: 0.3, tris: 2150, joint: 'chest', seam: 0.1, rivets: 4 });
  // the belt and the pelvis: three plates of bronze between the legs
  hull(c, 'pelvis', { r: [5.6, 5.0, 3.6], at: [0, 0.4, 11.4], dirs: [[0, -1, 0.1, 0.1], [0.8, -0.6, 0.1], [-0.8, -0.6, 0.1], [0, 1, 0.1, 0.1], [0.8, 0.6, 0.1], [-0.8, 0.6, 0.1], [0, 0, 1], [0, 0, -1], [0.5, -0.6, -0.8], [-0.5, -0.6, -0.8], [0.4, 0.7, -0.8], [-0.4, 0.7, -0.8]], mat: b, soft: 0.45, tris: 360, joint: 'body', seam: 0.15, rivets: 4 });
  // the spine: vertebrae like the plates of a lobster's tail, each lapping the next
  for (let k = 0; k < 6; k++) {
    const t = k / 5; const z = mix(29.2, 13.2, t); const y = 0.4 + 9.0 * Math.sqrt(Math.max(0.1, 1 - ((z - 21) / 10.2) ** 2)); const w = mix(1.9, 1.45, t) * (k ? 1 : 0.9); const n = unit([0, (y - 0.4) / 8.8 ** 2, (z - 21) / 9.6 ** 2]); const dn = across([0, 0, -1], n); const f = field([-3, -2.8, -2], [3, 2.8, 2.2], 0.18);
    f.add(ell([w * 1.15, 2.0, 0.95], [0, 0, 0])); f.and({ lo: f.lo, hi: f.hi, d: (x, y) => y - 1.45 + 0.35 * Math.abs(x) }, 0.2); f.add(cone([0, -1.7, 0.35], [0, 1.5, 0.95], 0.75, 0.6), 0.35);
    S.surface(`vertebra ${k}`, f, { tris: 150, place: placeAt([0, y, z], [cross(dn, n), dn, n]), crease: 0.5, ao: 0.4, colour: 1.1, whole: true, skin: () => [['chest', 1]], paint: (p, nn, { cav, ridge }) => ({ m: 'bronze', s: 0.5 - 0.3 * p[2] * 0.2 + 0.22 * nn[2] - 0.16 * nn[1] - 0.5 * cav + 0.3 * (ridge - 0.3) }) });
  }
  // straps across the small of the back
  for (const m of [1, -1]) for (const [q, z0, z1] of [[0, 18.6, 21.4], [1, 15.6, 17.6]]) { const pts = [[1.2 * m, z0], [4.4 * m, mix(z0, z1, 0.45)], [7.6 * m, z1]].map(([x, z]) => { const y = 0.4 + 9.25 * Math.sqrt(Math.max(0.05, 1 - (x / 10.5) ** 2 - ((z - 21) / 10.1) ** 2)); return [x, y, z]; }); band(S, `strap ${q}${m}`, pts, 0.75, 0.42, (t) => unit([pts[0][0] * 0.1 + m * t * 0.8, 1, -0.25]), () => [['chest', 1]], { seg: 8, rivets: 2, tone: -0.02 }); }
  // the collar the helm sits in
  band(S, 'collar', ringAt([0, -0.8, 29.2], [1, 0, 0], [0, 1, 0], 5.0, 17, 0, 367), 0.8, 0.7, [0, 0, 1], () => [['chest', 1]], { seg: 24, tone: -0.06 });
}

function helm({ S }) {
  const hs = () => [['head', 1]];
  const base = (k) => { const f = field([-7.4, -9, 26.4], [7.4, 6, 42], 0.18); f.add(ell(HR.map((v) => v + k), HC)); f.add(cone([0, -1.3, 33], [0, -1.3, 29.4], 5.75 + k, 5.2 + k), 0.6); f.add(cone([0, -3.4, 31.6], [0, -4.0, 29.2], 3.2 + k, 2.6 + k), 0.8); return f; };
  const T = [rbox([4.6, 3.4, 0.95], [0, -7.2, 33.9], 0.45), rbox([0.72, 3, 2.6], [0, -7.6, 31.2], 0.3)];                              // the dark T
  const inside = ell([5.2, 5.2, 5.6], [0, -1.2, 33.4]);
  const f = base(0); for (const q of T) f.sub(q, 0.12); f.sub(inside, 0.1); f.sub({ lo: [-7, -9, 26], hi: [7, 6, 30], d: (x, y, z) => z - 28.6 }, 0.2);
  const shell = (p) => Math.hypot(p[0] / 5.3, (p[1] + 1.2) / 5.3, (p[2] - 33.4) / 5.7) > 1;
  const metal = (m, tone = 0) => (p, n, { cav, ridge }) => ({ m, s: 0.52 + tone + 0.34 * dot(n, LIGHT) - 0.5 * cav + 0.3 * (ridge - 0.3) });
  S.surface('helm', f, { tris: 1300, crease: 0.6, ao: 0.35, colour: 1.0, error: 0.02, whole: true, skin: hs, keep: shell, paint: metal('steel') });
  // laid over it: the bronze brow, the pane of ice in its middle, the cheek plates, the ridge over the crown
  const over = (name, k, shape, m, tris, paint, eh = 0.2) => { const g = base(k); g.and({ lo: g.lo, hi: g.hi, d: shape }, eh); for (const q of T) g.sub({ ...q, d: (x, y, z) => q.d(x, y, z) - 0.28 }, 0.1); g.sub(ell(HR.map((v) => v - 0.35), HC), 0); S.surface(name, g, { tris, crease: 0.5, ao: 0.3, colour: 1.0, error: 0.025, skin: hs, paint }); return g; };
  const brow = over('helm brow', 0.32, (x, y, z) => Math.max((Math.abs(x) - 4.2 - 0.12 * (z - 35)) * 0.95, 35.1 - z, y - 1.2), 'bronze', 620, metal('bronze', 0.04));
  over('helm pane', 0.56, (x, y, z) => Math.max((Math.abs(x) - 1.75) * 0.95, 35.75 - z, y + 0.6), 'ice', 260, (p, n, i) => plate('ice', p, n, i, 0.16, 0.12 * Math.sign(p[0] - 0.4 * (p[2] - 38))));
  for (const m of [1, -1]) over(`helm cheek ${m}`, 0.3, (x, y, z) => Math.max(1.05 - m * x, m * x - 4.4, z - 32.35, 29.1 - z, y + 1.4), 'bronze', 300, metal('bronze', -0.02));
  over('helm band', 0.3, (x, y, z) => Math.max(Math.abs(x) - 1.5, 0.6 - y, 30 - z), 'bronze', 260, metal('bronze', -0.02));
  for (const [x, z] of [[-3.4, 35.9], [3.4, 35.9], [-3.2, 38], [3.2, 38]]) { let p = [x, -9, z]; while (brow.at(...p) > 0.01 && p[1] < 2) p = add(p, [0, 0.05, 0]); stud(S, `helm rivet ${x}${z}`, p, brow.grad(...p), hs, 0.24); }
  // the hollow behind the visor, and the bar of cold light in it
  const v = field([-5.8, -7.4, 27], [5.8, 5, 40], 0.4); v.add(ell([5.25, 5.25, 5.7], [0, -1.2, 33.4])); S.surface('helm dark', v, { tris: 200, ao: 0, whole: true, skin: hs, paint: () => ({ m: 'dark', s: 0.15 }) });
  const e = field([-4.6, -7.6, 32.6], [4.6, -3.4, 35.2], 0.1); for (const m of [1, -1]) e.add({ lo: [Math.min(m * 0.5, m * 4.2), -7.2, 32.9], hi: [Math.max(m * 0.5, m * 4.2), -4, 34.9], d: (x, y, z) => { const u = m * x - 2.25; const zz = z - 33.86 - 0.16 * u; const w = Math.hypot(Math.max(Math.abs(u) - 0.85, 0), Math.max(Math.abs(zz) - 0.12, 0)) - 0.52; const s = Math.hypot(x / 5.45, (y + 1.2) / 5.45, (z - 33.4) / 5.9); return Math.max(w, (s - 1) * 5, (0.93 - s) * 5); } });
  S.surface('eyes', e, { tris: 420, ao: 0, occludes: false, colour: 1.4, error: 0.02, skin: () => [['eyes', 1]], paint: (p) => { const u = Math.abs(p[0]) - 2.25; const d = Math.hypot(u / 1.3, (p[2] - 33.86) / 0.62); return { m: 'eye', s: mix(1, 0.45, ss(0.2, 1, d)), glow: 0.4 }; } });
}

/** Two great domes of cut ice, each in a riveted frame of bronze: a rim round its foot and one against the neck. */
function shoulders(c) {
  const { S } = c;
  for (const s of SIDES) {
    const m = sideOf(s); const at = add(J.shoulder[s], [m * 1.8, 0, 1.4]); const D = unit([m * 0.62, -0.06, 0.78]); const X = across([0, -1, 0], D); const Y = cross(D, X); const skin = () => [[`arm${s}`, 1]];
    const dirs = [[0, 0, 1, 0.02], ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2 + 0.3; return [Math.cos(a), Math.sin(a), 0.85]; }), ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return [Math.cos(a), Math.sin(a), 0.08]; }), [0, 0, -1]];
    hull(c, `dome ${s}`, { r: [5.9, 5.9, 5.2], at, axes: [X, Y, D], dirs, soft: 0.55, h: 0.24, tris: 760, joint: `arm${s}`, seam: 0.16, frost: true, tone: 0.06, cut: [rbox([9, 9, 3], [0, 0, -5.0], 0.05)] });
    // the frame: a band round the outer foot of the dome, and an arch over its inner side that starts and ends where the band does
    const c0 = add(at, mul(D, -1.5)); const V = across([-m * 0.42, 0, 0.9], X); const half = (Z2, name, r1, rv) => band(S, `${name} ${s}`, ringAt(c0, X, Z2, 5.8, 13, -4, 184).map((p) => add(p, mul(Z2, Math.max(0, dot(sub(p, c0), Z2)) * (r1 / 5.8 - 1)))), 1.05, 0.8, (t) => { const a = mix(-4, 184, t) * DEG; return add(mul(X, Math.cos(a)), mul(Z2, Math.sin(a))); }, skin, { seg: 18, rivets: rv });
    half(mul(Y, m), 'frame', 5.8, 6); half(V, 'arch', 6.4, 6);
  }
}

/** A closed fist: x across the knuckles, y out of them, z the back of the hand. Its body, and its fingers. */
function fistFields(k) {
  const P = (v) => v.map((x) => x * k); const box = () => field(P([-3, -2.8, -2.8]), P([3.2, 3.2, 2.6]), 0.17 * k);
  const palm = box(); palm.add(rbox(P([2.15, 1.7, 1.5]), P([0, -0.4, 0.2]), 0.8 * k)); palm.add(rbox(P([1.9, 1.0, 0.45]), P([0, -0.3, 1.6]), 0.35 * k), 0.15);
  const fing = box(); for (let i = 0; i < 4; i++) { const x = 1.6 - i * 1.07; fing.add(rbox(P([0.55, 0.75, 0.75]), P([x, 1.3, 0.8]), 0.26 * k), 0.05); fing.add(rbox(P([0.55, 0.62, 0.85]), P([x, 1.75, -0.6]), 0.26 * k), 0.05); fing.add(rbox(P([0.54, 0.85, 0.5]), P([x, 0.6, -1.6]), 0.22 * k), 0.05); }
  fing.add(rbox(P([0.55, 1.15, 0.6]), P([2.1, 0.5, -1.1]), 0.28 * k, [unit([1, 0.2, 0]), unit([-0.2, 1, -0.4]), unit([0, 0.4, 1])]), 0);
  return [palm, fing];
}
function arms(c) {
  const { S, R } = c; const [palm, fing] = fistFields(1.5);
  for (const s of SIDES) {
    const m = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const up = unit(sub(e, a)); const y = foreDir(s); const o = across([m, -0.35, 0], y); const f = across([0, -1, 0], y); const sk = (j) => () => [[j, 1]];
    hull(c, `upper arm ${s}`, { r: [3.1, 3.1, 4.2], at: lerp3(a, e, 0.66), axes: (() => { const z = up; const x = across([m, 0, 0], z); return [x, cross(z, x), z]; })(), dirs: splinters(10, R), soft: 0.5, tris: 240, joint: `arm${s}`, seam: 0.075, tone: -0.1 });
    // the forearm: ice outside and in front, bronze within, a ball of bronze at the elbow, a riveted cuff
    const ax = [o, cross(y, o), y]; const M = (d) => (d[0] > 0.1 || dot(add(mul(ax[0], d[0]), mul(ax[1], d[1])), f) > 0.8 ? 'ice' : 'bronze');
    hull(c, `forearm ${s}`, { r: [4.2, 4.2, 4.9], at: lerp3(e, w, 0.42), axes: ax, dirs: [...Array.from({ length: 6 }, (_, i) => { const g = (i / 6) * Math.PI * 2 + 0.35; return [Math.cos(g), Math.sin(g), 0.32]; }), ...Array.from({ length: 6 }, (_, i) => { const g = (i / 6) * Math.PI * 2 + 0.85; return [Math.cos(g), Math.sin(g), -0.5]; }), [0, 0, 1], [0, 0, -1]].map((d) => [d[0], d[1], d[2] + (R() - 0.5) * 0.5, (R() - 0.5) * 0.2, M(d)]), soft: 0.6, tris: 460, joint: `fore${s}`, seam: 0.08, rivets: 2, tone: 0.03 });
    const b = field([-2.4, -2.4, -2.4], [2.4, 2.4, 2.4], 0.2); b.add(ell([1.8, 1.8, 1.8], [0, 0, 0])); S.surface(`elbow ${s}`, b, { tris: 110, place: placeAt(add(e, [m * 0.5, 2.7, 0.2]), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0.4, skin: sk(`fore${s}`), paint: (p, n) => ({ m: 'bronze', s: 0.5 + 0.36 * dot(n, LIGHT) }) });
    band(S, `cuff ${s}`, ringAt(add(w, mul(y, -0.9)), ax[0], ax[1], 3.75, 17, 0, 367), 1.15, 0.7, (t) => { const g = t * 367 * DEG; return add(mul(ax[0], Math.cos(g)), mul(ax[1], Math.sin(g))); }, sk(`fore${s}`), { seg: 22, rivets: 8 });
    // the fist: the back of the hand out and forward, the thumb in front
    const gz = across([m, -0.45, 0.1], y); const gx = cross(y, gz); const X = gx[1] < 0 ? gx : mul(gx, -1); const place = placeAt(add(w, mul(y, 2.6)), [X, y, gz]); const lit = (n) => place.n(n);
    S.surface(`palm ${s}`, palm, { tris: 280, crease: 0.6, ao: 0.4, place, colour: 1, whole: true, skin: sk(`hand${s}`), paint: (p, n, { cav, ridge }) => ({ m: 'steel', s: 0.5 + 0.34 * dot(lit(n), LIGHT) - 0.5 * cav + 0.35 * (ridge - 0.3) }) });
    S.surface(`fingers ${s}`, fing, { tris: 520, crease: 0.45, ao: 0.45, place, colour: 1, whole: true, skin: sk(`hand${s}`), paint: (p, n, { cav, ridge }) => ({ m: 'bronze', s: 0.46 + 0.32 * dot(lit(n), LIGHT) - 0.8 * cav + 0.4 * (ridge - 0.3) }) });
    for (const q of [-1.6, 1.6]) stud(S, `hand rivet ${s}${q}`, place.p([q, -0.4, 3.05]), gz, sk(`hand${s}`), 0.26);
  }
}

function legs(c) {
  const { S, R } = c;
  for (const s of SIDES) {
    const m = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const fr = (d) => { const z = d; const x = across([1, 0, 0], z); return [x, cross(z, x), z]; };
    hull(c, `thigh ${s}`, { r: [3.7, 3.7, 4.2], at: add(lerp3(h, k, 0.5), [m * 0.1, 0, 0.2]), axes: fr(unit(sub(h, k))), dirs: splinters(11, R), soft: 0.5, tris: 260, joint: `leg${s}`, seam: 0.075, tone: 0.02 });
    hull(c, `shin ${s}`, { r: [3.4, 3.4, 3.4], at: add(lerp3(k, a, 0.6), [0, 0.2, 0]), dirs: splinters(9, R), soft: 0.4, tris: 220, joint: `shin${s}`, seam: 0.075, tone: -0.04 });
    // the knee: a bronze ball with three rivets
    const kc = add(k, [m * 0.3, -2.7, 0.1]); const b = field([-3, -3, -3], [3, 3, 3], 0.2); b.add(ell([2.35, 1.9, 2.35], [0, 0, 0])); S.surface(`knee ${s}`, b, { tris: 130, place: placeAt(kc, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0.4, skin: () => [[`leg${s}`, 0.4], [`shin${s}`, 0.6]], paint: (p, n) => ({ m: 'bronze', s: 0.5 + 0.38 * dot(n, LIGHT) }) });
    for (const [x, z] of [[-1.1, 0.7], [1.1, 0.7], [0, -1.2]]) { const q = [x, -1.9 * Math.sqrt(1 - (x / 2.35) ** 2 - (z / 2.35) ** 2), z]; stud(S, `knee rivet ${s}${x}`, add(kc, q), unit([x / 5.5, q[1] / 3.6, z / 5.5]), () => [[`leg${s}`, 0.4], [`shin${s}`, 0.6]], 0.24); }
    // the foot: a bronze shoe with three square toes and a strap over the instep
    const t = m * 18 * DEG; const axes = [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]; const Q = placeAt([a[0], a[1], 0], axes); const f = field([-4.6, -6.4, -0.5], [4.6, 4.4, 4.8], 0.2);
    f.add(rbox([3.2, 3.1, 1.6], [0, 0.4, 1.4], 0.9)); f.add(ell([3.1, 3.4, 2.3], [0, -0.6, 1.8]), 0.5); for (const i of [-1, 0, 1]) f.add(rbox([1.08, 1.7, 1.15], [i * 2.1, -3.6 + Math.abs(i) * 0.55, 1.1], 0.6), 0.1); f.sub(rbox([9, 9, 3], [0, 0, -3], 0.05), 0.2);
    S.surface(`foot ${s}`, f, { tris: 460, place: Q, crease: 0.6, ao: 0.4, colour: 1, whole: true, skin: () => [[`foot${s}`, 1]], paint: (p, n, { cav, ridge }) => ({ m: 'bronze', s: 0.42 + 0.34 * dot(Q.n(n), LIGHT) - 0.6 * cav + 0.35 * (ridge - 0.3) }) });
  }
}

/** Slivers of ice about its feet and fists, chips of bronze by its shoulders. */
function motes({ S }) {
  const list = [[-19.6, 0, 15.6, 1.3], [-18.2, -1, 10.6, 1.7], [-13.6, -3, 6.6, 1.3], [-17.0, 1, 5.4, 1.0], [-11.8, -4.6, 3.2, 0.8], [19.8, 0, 15.2, 1.3], [18.4, -1, 10.0, 1.7], [14.0, -3, 5.6, 1.3], [17.2, 1, 5.0, 1.1], [12.4, -4.6, 2.8, 0.8], [-18.8, 1, 26.4, 0.95, 'bronze'], [-20.4, 1, 23.0, 0.7, 'bronze'], [18.6, 1, 25.6, 0.95, 'bronze'], [20.2, 1, 22.6, 0.7, 'bronze']];
  for (const [x, y, z, k, m = 'ice'] of list) {
    const d = unit([x * 0.5, 0, 13]); const b = [d[2], 0, -d[0]]; const c = [x, y, z]; const sk = [[x < 0 ? 'motes1' : 'motes2', 1]]; const v = []; const T = [];
    const tip = [add(c, mul(d, 1.3 * k)), add(c, mul(d, -1.15 * k))]; const ring = [add(c, mul(b, 0.62 * k)), add(c, [0, -0.45 * k, 0]), add(c, mul(b, -0.62 * k)), add(c, [0, 0.4 * k, 0])];
    for (const t of tip) for (let i = 0; i < 4; i++) { const q = [t, ring[i], ring[(i + 1) % 4]]; let n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (dot(n, sub(lerp3(q[1], q[2], 0.5), c)) < 0) n = mul(n, -1); q.forEach((p) => { T.push(v.length); v.push({ p, n, m, s: 0.56 + 0.36 * dot(n, LIGHT), glow: 0.08, ao: 0, skin: sk }); }); }
    pushMesh(S, 'mote', v, T, 0);
  }
}

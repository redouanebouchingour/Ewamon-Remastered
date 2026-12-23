// Cryptorb (Electric / Ghost, first of its line): a knot of code round one red eye. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: in the middle a red eye with a white-hot heart, set in a ball of plum-grey steel that shows as crescents round it, pink where the light runs along
// their edges; about it a whirl of dark teal, strand over strand, throwing off lighter flecks; far out the shell it has come out of, seven curved plates of slate
// adrift in a ring, grey outside with a bright worn edge, plum inside with a red-hot rim, cracked, chipped, frayed wires hanging from them; and between shell and whirl what
// leaks out of it: rows of red and orange noughts and ones, two little red eyes, square bits, a cube of teal and red.
// The art draws it as a disc; here it is a ball: the plates are pieces of one sphere, some towards the front, some towards the back, the whirl is wound round the eye
// and closes behind it, the numbers lie on a sphere of their own. The stance is the game's: the eye faces -Y, the lowest plate hangs just off the ground.
import { DEG, across, add, cross, dot, ell, field, len, mix, mul, placeAt, rng, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { on } from './darkone.mjs';
import { pushMesh } from './lib/kit.mjs';

const RAMPS = {
  steel: [[0, '#100e12'], [0.2, '#29262b'], [0.42, '#433f45'], [0.62, '#605c62'], [0.82, '#8a888c'], [1, '#c4c4c6']],
  plum: [[0, '#120c12'], [0.3, '#2c2029'], [0.6, '#493845'], [1, '#75606c']],
  ember: [[0, '#4a1014'], [0.4, '#93282c'], [0.7, '#d44a44'], [1, '#ff9c84']],
  whirl: [[0, '#04090d'], [0.2, '#0a1c26'], [0.42, '#163440'], [0.62, '#2b5560'], [0.82, '#4c7f86'], [1, '#8cbcb8']],   // bluer than the art: the yellow rim light of its type pulls it to olive
  eye: [[0, '#2a0410'], [0.22, '#6a0a1e'], [0.42, '#b01028'], [0.62, '#ee2032'], [0.82, '#ff6068'], [1, '#ffd8d6']],
  code: [[0, '#5a0c14'], [0.4, '#c02430'], [0.7, '#ee4a3a'], [1, '#ff8a5c']],
  wire: [[0, '#6a2c1a'], [0.5, '#dc7446'], [1, '#ffc49c']],
};

export const C = [0, 0, 20.6];
export const EYE_AT = [0, -3.4, 20.6]; const EYE_R = 4.5; export const LID_ROLL = 24; export const LID_OPEN = 52;
const R0 = 18.4;
/** The shell's plates: [degrees round the ring from the top towards its left, degrees towards the back (> 0) or the front, half length, half width, roll]. */
const PLATES = [[-28, -19, 6.6, 4.3, 8], [44, -17, 6.4, 5.8, -12], [76, 16, 5.4, 4.0, 10], [117, -13, 7.6, 5.6, 14], [160, 15, 6.8, 4.6, -8], [207, -15, 6.2, 4.8, 12], [257, 13, 6.6, 4.4, -10], [14, 52, 4.6, 3.4, 20], [140, 55, 4.4, 3.6, -25], [262, 56, 4.0, 3.2, 30]];
const dirAt = (a, b) => [Math.sin(a * DEG) * Math.cos(b * DEG), Math.sin(b * DEG), Math.cos(a * DEG) * Math.cos(b * DEG)];
export const PLATE_N = PLATES.length;
export const PLATE_DIR = PLATES.map(([a, b]) => dirAt(a, b));
export const J = { body: C, head: C, eye: EYE_AT, plate: PLATE_DIR.map((d) => add(C, mul(d, R0))), whirl: C, code: C, bits: C };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(4041);
  eye(S); whirl(S, R); PLATES.forEach((q, i) => plate(S, q, i, R)); code(S); bits(S);
  return S.finish({ aoGain: 0.45, lift: 0.12, cull: 0.003 });
}

function eye(S) {
  const f = field(sub(EYE_AT, [5.4, 5.4, 5.4]), add(EYE_AT, [5.4, 5.4, 5.4]), 0.22); f.add(ell([EYE_R, EYE_R, EYE_R], EYE_AT));
  S.surface('eyeball', f, { tris: 1100, ao: 0, whole: true, occludes: false, colour: 2.4, error: 0.01, skin: on('head'), paint: (p) => { const d = unit(sub(p, EYE_AT)); const a = Math.acos(Math.max(-1, Math.min(1, -d[1]))) / DEG; const g = Math.hypot((d[0] + 0.1) , (d[2] - 0.12)) ; const ring = 0.05 * Math.sin(a * 0.42); const s = a < 15 ? 0.98 : a < 26 ? mix(0.96, 0.7, ss(15, 26, a)) : mix(0.66, 0.12, ss(26, 76, a)) + ring + 0.1 * ss(0.5, 0.2, g); return { m: 'eye', s, glow: 0.5 * ss(62, 18, a) }; } });
  // two half shells of steel are its lids: they stand open above and below, askew
  for (const [n, o] of [['T', 1], ['B', -1]]) {
    const g = field(sub(EYE_AT, [6, 6, 6]), add(EYE_AT, [6, 6, 6]), 0.24); const c = Math.cos(LID_ROLL * DEG); const q = Math.sin(LID_ROLL * DEG); const e = LID_OPEN * DEG; const up = unit([-q * Math.cos(e) * o, Math.sin(e), c * Math.cos(e) * o]);
    g.add({ lo: g.lo, hi: g.hi, d: (x, y, z) => { const p = sub([x, y, z], EYE_AT); return Math.max(Math.abs(len(p) - 5.0) - 0.3, 0.05 - dot(p, up)); } });
    S.surface(`lid ${n}`, g, { tris: 560, crease: 0.5, ao: 0.15, whole: true, occludes: false, colour: 1, error: 0.015, skin: on(`lid${n}`), paint: (p, m) => ({ m: 'plum', s: 0.5 + 0.2 * m[2] + 0.1 * Math.sin(dot(sub(p, EYE_AT), up) * 1.6) }) });
    // its edge glows where the light of the eye runs along it
    const X = [c, 0, q]; const f0 = cross(X, up); const F = f0[1] < 0 ? f0 : mul(f0, -1); const rim = Array.from({ length: 13 }, (_, k) => { const t = Math.PI * (k / 12); return add(EYE_AT, mul(add(mul(X, Math.cos(t)), mul(F, Math.sin(t))), 5.0)); });
    S.sweep(`lid edge ${n}`, { pts: rim, seg: 24, sides: 6, up, whole: true, occludes: false, ao: 0, width: () => 0.34, thick: 0.17, paint: ({ side, top }) => ({ m: 'ember', s: 0.62 + 0.2 * Math.abs(side) + 0.1 * top, glow: 0.08 }), skin: on(`lid${n}`) });
  }
}

/** The whirl: strands wound round the eye on a ball, a bowl in front, closing behind; flecks fly off it. */
function whirl(S, R) {
  const f = field(sub(C, [8, 8, 8]), add(C, [8, 8, 8]), 0.42); f.add(ell([7.0, 6.6, 7.0], add(C, [0, 0.8, 0]))); f.sub(ell([5.9, 6.4, 5.9], EYE_AT), 0.5);
  S.surface('whirl heart', f, { tris: 900, ao: 0.2, whole: true, skin: on('whirl'), paint: (p) => ({ m: 'whirl', s: 0.1 + 0.05 * Math.sin(Math.atan2(p[0], p[2] - C[2]) * 5 + p[1]) }) });
  const at = (th, ph, r) => add(C, [Math.sin(th * DEG) * Math.sin(ph * DEG) * r, -Math.cos(th * DEG) * r * 0.96, Math.sin(th * DEG) * Math.cos(ph * DEG) * r]);
  const strand = (nm, th0, th1, ph0, span, r0, r1, w, tone, joint = 'whirl') => S.sweep(nm, { pts: Array.from({ length: 6 }, (_, i) => { const t = i / 5; return at(mix(th0, th1, t) + 3 * Math.sin(t * 6 + ph0), ph0 + span * t, mix(r0, r1, t) + 0.35 * Math.sin(t * 5 + ph0)); }), seg: Math.max(6, Math.round(span / 14)), sides: 5, up: (t) => { const q = at(mix(th0, th1, t), ph0 + span * t, 1); return unit(sub(q, C)); }, round: 0.6, caps: false, whole: true, occludes: joint === 'whirl', ao: 0.25, width: (t) => w * Math.sin(Math.PI * (0.03 + 0.94 * t)) ** 0.7, thick: (t) => w * 0.42 * Math.sin(Math.PI * (0.03 + 0.94 * t)) ** 0.7, paint: ({ t, side, top }) => ({ m: 'whirl', s: tone + 0.16 * top - 0.12 * Math.abs(side) ** 2 + 0.14 * Math.sin(Math.PI * t) }), skin: on(joint) });
  let i = 0; for (const [th, n, w] of [[44, 9, 1.0], [58, 11, 1.15], [74, 12, 1.25], [92, 12, 1.25], [110, 11, 1.2], [128, 9, 1.15], [146, 6, 1.05], [162, 3, 0.9]]) for (let k = 0; k < n; k++, i++) { const ph = (k / n) * 360 + th * 1.7 + 14 * (R() - 0.5); const tone = [0.1, 0.34, 0.16, 0.58, 0.12, 0.44, 0.24][i % 7] + 0.1 * (R() - 0.5); strand(`strand ${i}`, th - 7 + 5 * R(), th + 9 + 7 * R(), ph, 62 + 60 * R(), 7.4 + 1.1 * R(), 7.9 + 1.5 * R(), w * (0.75 + 0.5 * R()), tone); }
  for (let k = 0; k < 22; k++) { const th = 50 + 84 * ((k * 0.618) % 1); strand(`fleck ${k}`, th, th + 8 * (R() - 0.4), k * 24 + 20 * R(), 16 + 36 * R(), 10.0 + 1.2 * R(), 10.6 + 1.3 * R(), 0.42 + 0.26 * R(), 0.6 + 0.16 * R(), 'flecks'); }
}

/** One plate of the shell: a chipped, bevelled piece of a sphere, worn bright along its edges, plum within, hot along the inner rim; cracks, and wires out of it. */
function plate(S, [a, b, L, W, roll], i, R) {
  const D = dirAt(a, b); const T0 = unit(cross([0, 1, 0], D)); const Y0 = cross(D, T0); const cr = Math.cos(roll * DEG); const sr = Math.sin(roll * DEG); const T = add(mul(T0, cr), mul(Y0, sr)); const Y = cross(D, T);
  /** The plate's own flat numbers (u along the ring, v across, w out) onto the sphere. */
  const P3 = (u, v, w) => { const A = u / R0; const B = v / R0; return add(C, mul(add(add(mul(D, Math.cos(A) * Math.cos(B)), mul(T, Math.sin(A) * Math.cos(B))), mul(Y, Math.sin(B))), R0 + w)); };
  // an uneven outline: a crooked rhomb with a bitten corner or two
  const n = 10; const k = Array.from({ length: n }, () => R()); const O = Array.from({ length: n }, (_, j) => { const g = ((j + 0.5 * (k[j] - 0.5)) / n) * Math.PI * 2; const c = Math.cos(g); const s = Math.sin(g); const e = 1 / (Math.abs(c) ** 1.25 + Math.abs(s) ** 1.25) ** (1 / 1.25); const bite = j === 2 + (i % 3) || j === 7 ? 0.74 : 1; return [c * L * e * (0.92 + 0.16 * k[(j + 3) % n]) * bite, s * W * e * (0.9 + 0.2 * k[(j + 5) % n]) * bite]; });
  const E = O.flatMap((p, j) => { const q = O[(j + 1) % n]; return [0, 0.5].map((t) => [mix(p[0], q[0], t) + (t ? 0.16 * (R() - 0.5) : 0), mix(p[1], q[1], t) + (t ? 0.16 * (R() - 0.5) : 0)]); });
  const th = i < 7 ? 0.85 : 0.65; const bev = 1 - 1.1 / Math.min(L, W); const M = E.length; const knot = [0.3 * L * (k[0] - 0.5), 0.4 * W * (k[1] - 0.5)]; const ends = [1, 4 + (i % 2), 8].map((j) => { const q = O[j % n]; const z = bev - 0.02; return [mix(knot[0], q[0], z), mix(knot[1], q[1], z)]; }); const piece = (u, v) => { const g = Math.atan2(v - knot[1], u - knot[0]); const A = ends.map((q) => Math.atan2(q[1] - knot[1], q[0] - knot[0])).sort((x, y) => x - y); return A.filter((x) => g > x).length % 3; };
  const J1 = [[`plate${i + 1}`, 1]]; const v = []; const tr = []; const out = (u, w) => unit(sub(P3(u, w, 0), C));
  const ring = (q, w, nrm, col) => { const o = v.length; for (const [u, x] of E) { const c = q === 0 ? knot : [mix(knot[0], u, q), mix(knot[1], x, q)]; const N = out(c[0], c[1]); const r = unit(sub(P3(u, x, 0), P3(knot[0], knot[1], 0))); v.push({ p: P3(c[0], c[1], w), n: unit(add(mul(N, nrm[0]), mul(r, nrm[1]))), ao: 0.25, skin: J1, ...col(c[0], c[1], N) }); } return o; };
  const strip = (o1, o2) => { for (let j = 0; j < M; j++) { const j2 = (j + 1) % M; tr.push(o1 + j, o2 + j, o2 + j2, o1 + j, o2 + j2, o1 + j2); } };
  const face = (extra) => (u, x, N) => ({ m: 'steel', s: 0.36 + 0.13 * piece(u, x) + 0.17 * N[2] + 0.05 * Math.sin(u * 1.3 + x * 0.9 + i) + extra }); const inner = (extra) => (u, x, N) => ({ m: 'plum', s: 0.5 + 0.06 * Math.sin(u * 0.9 + x * 1.4 + i) - 0.14 * N[2] + extra });
  { const q = [ring(0, th, [1, 0], face(0)), ring(0.5, th, [1, 0], face(0)), ring(bev, th, [1, 0], face(0.03))]; strip(q[0], q[1]); strip(q[1], q[2]); const e1 = ring(bev, th, [0.8, 0.6], () => ({ m: 'steel', s: 0.86 })); const e2 = ring(1, 0.15, [0.6, 0.8], (u, x, N) => ({ m: 'steel', s: 0.72 + 0.16 * N[2] })); strip(e1, e2); const f1 = ring(1, 0.15, [-0.1, 1], () => ({ m: 'plum', s: 0.35 })); const f2 = ring(0.97, -0.45, [-0.3, 0.95], () => ({ m: 'plum', s: 0.3 })); strip(f1, f2); const h1 = ring(0.97, -0.45, [-1, 0.2], () => ({ m: 'ember', s: 0.6, glow: 0.14 })); const h2 = ring(bev + 0.05, -0.62, [-1, 0], () => ({ m: 'ember', s: 0.42, glow: 0.08 })); strip(h1, h2); const g = [ring(bev + 0.05, -0.62, [-1, 0], inner(0.05)), ring(0.5, -0.7, [-1, 0], inner(0)), ring(0, -0.7, [-1, 0], inner(-0.04))]; strip(g[0], g[1]); strip(g[1], g[2]); }
  const from = S.M.idx.length; pushMesh(S, `plate ${i + 1}`, v, tr, 0.25); S.M.occ.push([from, S.M.idx.length]); S.M.keep.push([from, S.M.idx.length]);
  ends.forEach((q, j) => { const m1 = [mix(knot[0], q[0], 0.35) + 0.35 * (k[j] - 0.5) * 2, mix(knot[1], q[1], 0.35) + 0.35 * (k[j + 3] - 0.5) * 2]; const m2 = [mix(knot[0], q[0], 0.7) - 0.35 * (k[j + 1] - 0.5) * 2, mix(knot[1], q[1], 0.7) + 0.3 * (k[j + 5] - 0.5) * 2]; for (const w of [1, -1]) S.sweep(`crack ${i}.${j}${w}`, { pts: [knot, m1, m2, q].map(([u, x]) => P3(u, x, w > 0 ? th + 0.02 : -0.72)), seg: 6, sides: 4, up: mul(D, w), caps: false, whole: true, occludes: false, ao: 0, width: (t) => 0.17 * (1 - 0.3 * t), thick: 0.05, paint: () => (w > 0 ? { m: 'plum', s: 0.02 } : { m: 'ember', s: 0.3, glow: 0.06 }), skin: () => J1 }); });
  // a frayed wire or two, crooked, from the inner side towards the whirl
  if (i < 7) for (let q = 0; q < 2; q++) { const u = (q ? 0.5 : -0.35) * L * (0.7 + 0.5 * R()); const x = (R() - 0.5) * W; const H = 1.8 + 2.0 * R(); const jig = (t) => { const p = P3(u + 0.8 * Math.sin(t * 8 + i + q * 2), x + 0.7 * Math.sin(t * 6.3 + q), -0.6 - H * t); return p; }; S.sweep(`wire ${i}.${q}`, { pts: [0, 0.25, 0.5, 0.75, 1].map(jig), seg: 10, sides: 5, up: T, whole: true, occludes: false, ao: 0, width: (t) => 0.27 * (1 + 0.25 * Math.sin(t * 40)) * (1 - 0.35 * t), paint: ({ t, top }) => ({ m: 'wire', s: 0.36 + 0.34 * t + 0.16 * top, glow: 0.1 * t }), skin: () => J1 }); }
}

/** Little blocks in one mesh: [x0, z0, x1, z1] cells in a frame, `th` thick. */
function blocks(S, name, place, cells, th, col, skin) {
  const v = []; const T = []; const F = [[[0, 1, 2, 3], [0, -1, 0]], [[5, 4, 7, 6], [0, 1, 0]], [[4, 0, 3, 7], [-1, 0, 0]], [[1, 5, 6, 2], [1, 0, 0]], [[3, 2, 6, 7], [0, 0, 1]], [[4, 5, 1, 0], [0, 0, -1]]];
  for (const [x0, z0, x1, z1] of cells) { const Q = [[x0, -th, z0], [x1, -th, z0], [x1, -th, z1], [x0, -th, z1], [x0, th, z0], [x1, th, z0], [x1, th, z1], [x0, th, z1]]; for (const [ix, n] of F) { const o = v.length; for (const j of ix) v.push({ p: place.p(Q[j]), n: place.n(n), ...col(n, Q[j]), ao: 0, skin }); if (place.mirrored) T.push(o, o + 2, o + 1, o, o + 3, o + 2); else T.push(o, o + 1, o + 2, o, o + 2, o + 3); } }
  const from = S.M.idx.length; pushMesh(S, name, v, T, 0); S.M.occ.push([from, S.M.idx.length]); S.M.keep.push([from, S.M.idx.length]);
}
/** A frame on a ball round C: `lon` degrees from ahead towards its left, `lat` up, `r` out; x along the row, y inwards, z up. */
const seat = (lon, lat, r, roll = 0) => { const out = [Math.sin(lon * DEG) * Math.cos(lat * DEG), -Math.cos(lon * DEG) * Math.cos(lat * DEG), Math.sin(lat * DEG)]; const y = mul(out, -1); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const c = Math.cos(roll * DEG); const s = Math.sin(roll * DEG); return placeAt(add(C, mul(out, r)), [add(mul(x0, c), mul(z0, s)), y, add(mul(z0, c), mul(x0, -s))]); };
const K = 0.44; const GLYPH = { 0: [[-1.5, -2.5, -0.5, 2.5], [0.5, -2.5, 1.5, 2.5], [-0.5, 1.5, 0.5, 2.5], [-0.5, -2.5, 0.5, -1.5]], 1: [[-0.5, -1.5, 0.5, 2.5], [-1.5, 0.5, -0.5, 1.5], [-1.5, -2.5, 1.5, -1.5]] };
/** Rows of noughts and ones on the ball of code. [text, the middle of the row in degrees round from ahead towards its left, how high it sits, how far it looks up, distance, tone, roll] */
const ROWS = [['011100', -16, 62, 36, 15.2, 0.42, 0], ['01111000', -20, 49, 32, 15.4, 0.72, 0], ['000', -66, -10, 0, 13.8, 0.4, -6], ['01', 66, 18, 16, 13.6, 0.42, 4], ['0', 50, -20, -10, 13.6, 0.42, 0], ['0110', 128, -30, -10, 13.6, 0.42, 6], ['10', 108, 34, 28, 13.8, 0.7, -4], ['01001', 164, 50, 34, 14.4, 0.42, 0], ['110', 216, -34, -12, 13.6, 0.7, 5], ['0010', 226, 24, 20, 13.8, 0.42, -5]];
function code(S) {
  ROWS.forEach(([text, lon, lat, look, r, tone, roll], i) => { const at = add(C, mul([Math.sin(lon * DEG) * Math.cos(lat * DEG), -Math.cos(lon * DEG) * Math.cos(lat * DEG), Math.sin(lat * DEG)], r)); const F = seat(lon, look, 1, roll); [...text].forEach((c, k) => { const x = (k - (text.length - 1) / 2) * 1.82; const g = x / 13; const t = i === 1 && k > 4 ? 0.42 : tone; const place = placeAt(add(at, add(mul(F.n([1, 0, 0]), 13 * Math.sin(g)), mul(F.n([0, 1, 0]), 13 * (1 - Math.cos(g))))), [F.n([Math.cos(g), Math.sin(g), 0]), F.n([-Math.sin(g), Math.cos(g), 0]), F.n([0, 0, 1])]); blocks(S, `digit ${i}.${k}`, place, GLYPH[c].map((q) => q.map((v) => v * K)), 0.24, (n) => ({ m: 'code', s: t + (n[1] < 0 ? 0.12 : n[2] > 0 ? 0.2 : -0.2), glow: n[1] < 0 ? 0.3 : 0.1 }), [[i % 2 ? 'code2' : 'code1', 1]]); }); });
}

/** Two little red eyes, square bits, a cube of teal and red, crumbs of orange. */
function bits(S) {
  const J1 = [['bits', 1]];
  for (const [i, [lon, lat, r, q]] of [[-62, 40, 16.6, 1.55], [84, -34, 16.4, 1.45], [172, 6, 16.0, 1.3]].entries()) { const P = seat(lon, lat, r); const f = field([-2.2, -2.2, -2.2], [2.2, 2.2, 2.2], 0.22); f.add(ell([1.5, 1.5, 1.5], [0, 0, 0])); S.surface(`sentinel ${i}`, f, { tris: 240, place: { ...P, p: (v) => P.p(mul(v, q / 1.5)) }, ao: 0, occludes: false, colour: 2.4, skin: on('bits'), paint: (p) => { const d = Math.hypot(p[0] - 0.12, p[2] + 0.05); return p[1] < 0 && d < 0.72 ? { m: 'plum', s: 0.12 } : p[1] < 0 && d < 0.95 ? { m: 'ember', s: 0.95, glow: 0.3 } : { m: 'code', s: 0.55 + 0.3 * (p[2] - p[0]) / 2.1, glow: 0.12 }; } }); }
  const box = (nm, P, h, col) => blocks(S, nm, P, [[-h, -h, h, h]], h, col, J1); const ring = (h, w) => [[-h, -h, -h + w, h], [h - w, -h, h, h], [-h + w, h - w, h - w, h], [-h + w, -h, h - w, -h + w]];
  for (const [i, [lon, lat, r]] of [[-78, 26, 16.2], [-40, 58, 16.0], [70, 40, 15.6], [140, -10, 16.2], [-130, 40, 16.0]].entries()) blocks(S, `bit ${i}`, seat(lon, lat, r, 12 * i), ring(0.85, 0.42), 0.4, (n) => ({ m: 'code', s: 0.44 + 0.2 * n[2] - 0.1 * n[1], glow: 0.16 }), J1);
  box('cube', seat(-70, 12, 16.0, 14), 1.15, (n, p) => (p[0] * 0.8 + p[2] > 0.2 ? { m: 'whirl', s: 0.74 + 0.16 * n[2] - 0.1 * n[1] } : { m: 'code', s: 0.42 + 0.16 * n[2] - 0.1 * n[1], glow: 0.1 })); box('cube chip', seat(-66, 6, 15.4, 40), 0.42, () => ({ m: 'code', s: 0.5, glow: 0.1 }));
  for (const [i, [lon, lat, r, h]] of [[-54, 46, 14.8, 0.36], [-62, 18, 14.6, 0.5], [48, 30, 14.6, 0.4], [40, -34, 14.8, 0.55], [58, -46, 15.0, 0.36], [96, 8, 15.2, 0.4], [-96, -30, 15.0, 0.45], [190, -20, 15.0, 0.4], [-150, 8, 15.0, 0.42]].entries()) box(`crumb ${i}`, seat(lon, lat, r, 30 * i), h, (n) => ({ m: 'wire', s: 0.5 + 0.2 * n[2] - 0.1 * n[1], glow: 0.12 }));
}
export default { build, J };

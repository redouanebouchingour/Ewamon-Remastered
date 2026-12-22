// Resilithorn (Bug / Nature, the last of its line): the hunter turned into a walking thicket. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a beast on four thick legs with a second, upright chest and two long arms, all of it cased in mossy plates grained like bark, slate joints
// showing between them; a round helm of a head, two dark lines over it, a brown muzzle, amber round small red eyes, ragged plates along the jaw, two thin feelers;
// a great antler either side, dark wood, a leaf on every tine and a blue berry hanging under it; thorned shoulders with twigs growing out behind them; a back of
// overlapping bark plates, mossy on the ridges, narrowing from the hips into a hooked tail, brown beneath, blue-green fern leaves standing along it; a brown leaf of a bib; red claws
// everywhere, three to a hand and a foot.
// The stance is the game's: facing -Y, four feet planted, arms hanging ready.
import { across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { ID, lr, on } from './darkone.mjs';
import { SIDES, leaf, pastBend, pushMesh, sideOf } from './lib/kit.mjs';
import { antler, eyeFrames } from './lib/kit2.mjs';
import { skinOf } from './lib/skin.mjs';
import { compound, feeler } from './resilian.mjs';
import { RAMPS as BASE } from './resilith.mjs';

const RAMPS = {
  ...BASE,
  green: [[0, '#1a1c0c'], [0.25, '#434820'], [0.5, '#717c36'], [0.72, '#98a848'], [0.88, '#bece68'], [1, '#e0ec9e']],
  husk: [[0, '#140c06'], [0.22, '#33230f'], [0.42, '#544a20'], [0.62, '#707232'], [0.82, '#94984a'], [1, '#bcc070']],   // bark in its grooves, moss on its ridges
  bark: [[0, '#1c0f08'], [0.28, '#42291a'], [0.55, '#684a30'], [0.8, '#90704e'], [1, '#c0a07c']],
  fern: [[0, '#163c28'], [0.3, '#32704a'], [0.55, '#56a068'], [0.8, '#8cd08a'], [1, '#d0f4b8']],
  leaf: [[0, '#22401c'], [0.3, '#4c8038'], [0.55, '#80b050'], [0.8, '#b0d870'], [1, '#e0f6b0']],
  berry: [[0, '#182458'], [0.4, '#3458b0'], [0.7, '#5c8ce4'], [1, '#d0e4ff']],
};

const HEAD = [[ell([4.9, 5.1, 4.5], [0, -7.6, 21.6]), 0], [ell([2.5, 2.8, 2.1], [0, -11.4, 18.4]), 1.7]];
const skinH = skinOf(HEAD);
const EYE_R = [2.7, 1.25, 1.9];
export const EYES = (() => { const q = skinH.front(2.7, 20.0, 0); return eyeFrames(ID, add(q.p, [0.05, 0.25, 0]), unit([0.5, -0.85, 0.12]), 15); })();
/** The spine, from between the shoulders to the hook of the tail, and half its width there. */
export const SPINE = [[0, -0.6, 19.0], [0, 2.6, 18.0], [0, 5.8, 15.8], [0, 8.8, 13.4], [0.2, 11.6, 11.4], [0.8, 14.2, 10.2], [1.9, 16.6, 10.4], [3.2, 18.4, 12.2], [4.2, 19.2, 15.6]];
const GIRTH = [4.4, 4.8, 4.7, 4.1, 3.3, 2.6, 1.9, 1.2, 0.1];
const LG = { F: [[3.6, -1.4, 13.0], [7.2, -4.4, 9.6], [7.6, -4.2, 2.6]], B: [[3.8, 9.0, 11.6], [7.2, 8.0, 8.8], [7.4, 10.8, 2.6]] };
export const LEG = Object.fromEntries(Object.entries(LG).flatMap(([n, p]) => SIDES.map((s) => { const [hip, knee, ankle] = p.map(([x, y, z]) => [x * sideOf(s), y, z]); return [`${n}${s}`, { hip, knee, ankle }]; })));
const BEAM = [[2.9, -5.6, 24.4], [4.6, -4.8, 27.6], [6.4, -4.2, 31.0], [7.4, -4.0, 34.4], [6.8, -3.8, 37.0]];
const FEELER = [[1.6, -10.6, 24.6], [2.4, -11.8, 26.6], [4.4, -12.4, 28.4], [6.4, -13.2, 28.8]];
export const J = {
  body: [0, 6, 12.4], chest: [0, -0.6, 14.4], head: [0, -4.4, 20.2], jaw: [0, -9.6, 18.0], tail: [SPINE[4], SPINE[5], SPINE[6]], antler: lr(BEAM[0]), berries: lr([7.0, -4.2, 31.4]), ant1: lr(FEELER[0]), ant2: lr(FEELER[1]),
  shoulder: lr([6.0, -2.2, 19.0]), elbow: lr([9.6, -1.2, 15.8]), wrist: lr([11.2, -5.0, 11.8]), bib: [0, -4.4, 13.0],
};

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  trunk(S); chest(S); head(S); for (const s of SIDES) { antlers(S, s); arm(S, s); shoulder(S, s); } for (const n of Object.keys(LEG)) limbOf(S, n); ferns(S);
  return S.finish({ aoGain: 0.55, lift: 0.13, cull: 0.003 });
}

/** Mossy plate: grained along `g`, dark in the grain, light on every edge. */
const moss = (p, n, { cav, ridge }, g = p[0] * 1.3 + p[1] * 0.5, along = p[2], more = 0) => { const v = Math.sin(g * 2.1 + 0.7 * Math.sin(along * 0.9)); return { m: 'green', s: 0.57 + 0.2 * n[2] - 0.55 * cav + 0.42 * (ridge - 0.3) - 0.17 * Math.exp(-(((1 - v) / 0.18) ** 2)) + more }; };
const spike = (S, name, a, b, r, skin, { m = 'green', bow = [0, 0, 0], s = 0.5, seg = 5, sides = 7 } = {}) => S.sweep(name, { pts: [a, add(lerp3(a, b, 0.5), bow), b], seg, sides, up: [0, -1, 0.2], caps: false, whole: true, ao: 0.35, width: (t) => r * (1 - t ** 1.5) + 0.02, thick: (t) => r * 0.8 * (1 - t ** 1.5) + 0.02, paint: ({ top, side, t }) => ({ m, s: s + 0.12 * top + 0.1 * Math.abs(side) + 0.16 * t }), skin });

/** Weights along the spine: the trunk up to the fifth point, then the tail's three links. */
const spineW = (u) => { const x = u * 8; const w = [['body', 1 - ss(3.6, 4.4, x)], ['tail1', ss(3.6, 4.4, x) * (1 - ss(4.6, 5.4, x))], ['tail2', ss(4.6, 5.4, x) * (1 - ss(5.6, 6.6, x))], ['tail3', ss(5.6, 6.6, x)]]; const c = 0.75 * ss(1.1, 0.1, x); return [...w.map(([j, v]) => [j, v * (1 - c)]), ['chest', c]]; };
function trunk(S) {
  // the belly, brown and ridged
  const f = field([-6, -5, 6], [6, 15, 17.6], 0.3); f.add(cone([0, -1, 15], [0, 5, 13.0], 3.4, 3.9)); f.add(cone([0, 5, 13.0], [0, 10.4, 10.8], 3.9, 2.7), 1.5); f.add(both(ell([2.3, 2.5, 2.4], [3.0, 8.8, 11.6])), 1.0); f.add(both(ell([2.2, 2.3, 2.3], [2.9, -1.0, 13.2])), 1.0);
  f.warp(f.lo, f.hi, (x, y) => 0.16 * Math.cos(y * 2.2));
  S.surface('belly', f, { tris: 900, crease: 1, ao: 0.45, whole: true, skin: (p) => { const c = ss(1.4, -1.6, p[1]) * 0.6; const t = ss(10.0, 12.6, p[1]); return [['body', (1 - c) * (1 - t)], ['chest', c], ['tail1', (1 - c) * t]]; }, paint: (p, n, { cav }) => ({ m: 'bark', s: 0.36 + 0.1 * n[2] + 0.12 * Math.cos(p[1] * 2.2) - 0.4 * cav }) });
  for (let i = 7; i >= 0; i--) barkPlate(S, i);
}

/**
 * One plate of the back, bark and not a ring: its hind edge is broken and rides over the next one, grooves run along it, flakes stand off it; olive on the ridges, brown
 * in the grooves and down the flanks.
 */
function barkPlate(S, i) {
  const last = i === 7; const na = i < 3 ? 44 : i < 5 ? 36 : 26; const nt = last ? 7 : 6; const h = (x) => { const q = Math.sin(x * 12.9898 + i * 4.1) * 43758.5453; return q - Math.floor(q); };
  // the grooves: uneven strips round the plate, each with its own height and its own place to break off
  const N = i < 3 ? 13 : i < 5 ? 11 : 8; const strip = (a) => { const x = ((a / (Math.PI * 2)) * N + 0.35 * Math.sin(a * 2 + i) + 50) % N; const k = Math.floor(x); const f = x - k; return { k, f, gap: ss(0.24, 0.02, Math.min(f, 1 - f)) }; };
  const u0 = i / 8 - 0.025; const end = (a) => { const { k, f } = strip(a); return (i + 1) / 8 + (last ? 0 : 0.012 + 0.052 * h(k + 1) - 0.03 * (2 * f - 1) ** 2 - 0.012 * h(k * 3 + 2)); };
  const at = (t, a) => {
    const u = clamp(mix(u0, end(a), t)); const c = spline(SPINE, u); const T = unit(sub(spline(SPINE, Math.min(1, u + 0.01)), spline(SPINE, Math.max(0, u - 0.01)))); const U = across([0, 0.2, 1], T); const B = cross(T, U); const { k, gap } = strip(a); const R0 = spline1(GIRTH, u);
    const rough = last ? 0.3 : 1; const r = R0 * (1 + (last ? 0 : 0.05 + 0.1 * t ** 1.6 - 0.05 * (1 - t) ** 2)) + rough * ((0.34 * h(k * 7 + 5) - 0.1) * t - 0.34 * gap * (0.35 + 0.65 * t) * Math.min(1, R0 / 3) + 0.08 * Math.sin(t * 9 + k * 2)) + 0.1;
    return { p: add(c, add(mul(B, Math.cos(a) * r), mul(U, Math.sin(a) * r * 0.9))), u, gap, k, c };
  };
  const v = []; const tris = []; const ring = (t, dark, inset) => { for (let j = 0; j < na; j++) {
    const a = (j / na) * Math.PI * 2; const q = at(t, a); const e = 0.03; const p = inset ? lerp3(q.p, q.c, inset) : q.p; let n = unit(cross(sub(at(t, a + e).p, at(t, a - e).p), sub(at(Math.min(1, t + e), a).p, at(Math.max(0, t - e), a).p))); if (dot(n, sub(q.p, q.c)) < 0) n = mul(n, -1);
    const up = Math.sin(a) + 0.22 * (h(q.k * 5 + 9) - 0.5); const moss2 = ss(-0.1, 0.7, up); const under = up < -0.45;
    const s = dark ? 0.06 : under ? 0.34 + 0.1 * n[2] - 0.2 * q.gap : 0.27 + 0.27 * moss2 + 0.14 * n[2] + 0.12 * (h(q.k * 11 + 3) - 0.5) - 0.3 * q.gap + 0.12 * ss(0.55, 1, t) * moss2 - 0.24 * ss(0.3, 0, t) + (last ? 0.1 * t : 0);
    v.push({ p, n, m: under ? 'bark' : 'husk', s, ao: 0.4, skin: spineW(q.u) });
  } };
  for (let r = 0; r <= nt; r++) ring(r / nt, false, 0); if (!last) ring(1, true, 0.13);   // the broken edge has a thickness: it turns in, dark
  const rows = last ? nt : nt + 1; for (let r = 0; r < rows; r++) for (let j = 0; j < na; j++) { const a = r * na + j; const b = r * na + ((j + 1) % na); tris.push(a, b, b + na, a, b + na, a + na); }
  const from = S.M.idx.length; pushMesh(S, `plate ${i}`, v, tris, 0.4); S.M.keep.push([from, S.M.idx.length]);   // whole: the tail bends, and what lies under a plate shows
}

function chest(S) {
  const W = (p) => { const k = ss(12.6, 15.4, p[2]); return [['body', 1 - k], ['chest', k]]; };
  const f = field([-7.4, -8, 10.4], [7.4, 4.6, 24], 0.22); f.add(ell([5.2, 4.2, 4.4], [0, -2.0, 18.0])); f.add(ell([4.2, 3.4, 3.2], [0, -2.4, 14.4]), 1.0); f.add(cone([0, -2.6, 20.4], [0, -5.4, 21.0], 3.6, 3.2), 1.2); f.add(both(cone([3, -2, 19.2], [5.8, -2.2, 19.2], 2.2, 1.9)), 0.8);
  const band = (y, z) => { const x = (z + 0.35 * y) / 2.5; return x - Math.floor(x); }; f.warp([-7.4, -8, 11.4], [7.4, 0, 21.6], (x, y, z) => 0.42 * (1 - band(y, z)) * ss(0, 0.16, band(y, z)) * ss(0.4, -1.4, y));
  S.surface('chest', f, { tris: 1700, crease: 0.8, ao: 0.42, whole: true, skin: W, paint: (p, n, q) => { const b = band(p[1], p[2]); const seam = Math.exp(-((Math.min(b, 1 - b) / 0.06) ** 2)) * ss(0.4, -1.4, p[1]); if (Math.abs(p[0]) > 4.9 && p[2] < 20.6) return { m: 'slate', s: 0.44 + 0.2 * n[2] }; const g = moss(p, n, q, p[0] * 1.5, p[2], 0); return { ...g, s: g.s - 0.32 * seam + 0.1 * ss(0.4, 0.9, 1 - b) }; } });
  // the bib: one broad brown leaf with moss on it
  const g = field([-4, -7.8, 7.4], [4, -2.4, 14.8], 0.2); g.add({ lo: g.lo, hi: g.hi, d: (x, y, z) => { const t = clamp((z - 8) / 6); const w = 3.3 * Math.sin(Math.PI * clamp(0.02 + 0.62 * t)) ** 0.8; const c = -4.9 - 0.9 * t + 0.1 * x * x; return Math.max((Math.abs(y - c) - 0.5 + 0.1 * Math.abs(x)) * 0.8, (Math.abs(x) - w) * 0.8, z - 14.4, 8 - z); } });
  S.surface('bib', g, { tris: 420, ao: 0.35, whole: true, colour: 1.4, skin: on('bib'), paint: (p, n, { cav }) => { const e = Math.abs(p[0]); const spot = Math.sin(p[0] * 1.5 + p[2] * 0.9 + 1) * Math.sin(p[2] * 1.4 - p[0] * 0.8); return spot > 0.42 ? { m: 'green', s: 0.6 } : { m: 'bark', s: 0.68 - 0.22 * Math.exp(-((e / 0.2) ** 2)) - 0.12 * ss(1.4, 3, e) - 0.3 * cav }; } });
}

function head(S) {
  const f = field([-6.4, -15.6, 13.8], [6.4, -1.2, 27.4], 0.18); for (const [q, k] of HEAD) f.add(q, k);
  for (const s of SIDES) f.add(ell([EYE_R[0] * 1.03, EYE_R[1] * 0.74, EYE_R[2] * 1.03], EYES[s].at, EYES[s].axes), 0.28);
  f.add(both(cone([0.7, -12.4, 20.3], [4.3, -9.6, 22.6], 0.75, 0.7)), 0.6);   // the brow
  // ragged plates down the cheeks
  for (const [x, y, z, L, w] of [[4.3, -8.0, 18.6, 3.2, 1.1], [3.7, -9.8, 17.8, 2.8, 0.95], [4.4, -5.8, 19.0, 3.4, 1.2]]) f.add(both(cone([x, y, z], [x + 0.5, y - 0.9, z - L], w, 0.14)), 0.35);
  f.add(both(ell([0.42, 0.5, 0.34], [0.72, -13.7, 19.0])), 0.25); f.sub(both(ell([0.26, 0.5, 0.2], [0.72, -14.1, 19.0])), 0.08); f.sub(ell([1.6, 2.6, 0.5], [0, -13.2, 17.0]), 0.18);
  const line = (p) => Math.abs(Math.abs(p[0]) - 1.7 - 0.05 * (p[1] + 8)) ; f.warp([-3, -13, 21.6], [3, -2, 27.4], (x, y, z) => -0.2 * Math.exp(-((line([x, y, z]) / 0.2) ** 2)));
  S.surface('head', f, {
    tris: 2600, crease: 0.7, ao: 0.35, whole: true, colour: 1.4, skin: on('head'), paint: (p, n, q) => {
      if (Math.hypot(p[0] / 1.5, (p[2] - 17.0) / 0.5) < 1 && p[1] < -11.2 && n[2] < 0.5) return { m: 'maw', s: 0.3 }; if (p[1] < -13.5 && Math.hypot((Math.abs(p[0]) - 0.72) / 0.3, (p[2] - 19.0) / 0.22) < 1) return { m: 'ink', s: 0.05 };
      const muzzle = p[1] < -11.6 + 0.24 * Math.abs(p[0]) && p[2] < 20.1 && Math.abs(p[0]) < 2.7; if (muzzle) return { m: 'bark', s: 0.7 + 0.16 * n[2] - 0.5 * q.cav - 0.12 * Math.exp(-(((Math.sin(p[0] * 4.4) - 1) / 0.2) ** 2)) };
      if (line(p) < 0.24 && p[2] > 22.0 && p[1] < -3.4) return { m: 'slate', s: 0.3 }; return moss(p, n, q, p[0] * 1.4, p[1] + p[2], 0.08 - 0.1 * ss(19, 16, p[2]));
    },
  });
  const j = field([-2.8, -14.4, 14], [2.8, -8, 18.4], 0.16); j.add(ell([1.9, 2.5, 1.0], [0, -11.4, 16.5])); j.sub(ell([1.15, 1.8, 0.5], [0, -11.9, 17.4]), 0.18); j.add(both(cone([1.1, -13.2, 16.7], [0.8, -14.0, 17.8], 0.32, 0.07)), 0.14);
  S.surface('jaw', j, { tris: 420, crease: 0.6, ao: 0.3, whole: true, colour: 1.2, skin: on('jaw'), paint: (p, n, q) => (n[2] > 0.3 && Math.hypot(p[0] / 1.3, (p[1] + 11.9) / 1.9) < 1 ? { m: 'maw', s: 0.55 } : { m: 'bark', s: 0.6 + 0.16 * n[2] - 0.4 * q.cav }) });
  const pupil = (x, z) => { if (z > 0.42 + 0.5 * x) return { m: 'ink', s: 0.08 }; const q = Math.hypot((x + 0.18) / 0.4, (z + 0.08) / 0.46); if (q > 1.22) return null; if (q > 1) return { m: 'ink', s: 0.08 }; if (Math.hypot((x + 0.18) / 0.1, (z + 0.08) / 0.3) < 1) return { m: 'ink', s: 0.02 }; return { m: 'red', s: 0.62 + 0.24 * ss(0.2, -0.5, z), glow: 0.42 }; };
  for (const s of SIDES) { compound(S, s, EYES[s], EYE_R, { size: 1.3, pupil, tris: 520, lash: 0.26, look: -0.1 }); feeler(S, `feeler ${s}`, FEELER.map(([x, y, z]) => [x * sideOf(s), y, z]), s, { r: 0.24, tip: 'slate' }); }
}

/** A leaf of the thicket, with a stalk's worth of curl. */
const frond = (S, name, root, tip, w, face, skin, m = 'leaf', tone = 0, seg = 6) => { const d = sub(tip, root); leaf(S, name, { root, tip, W: w, bow: mul(unit(cross(d, face)), 0.16 * Math.hypot(...d)), face, skin, m, tone: tone + 0.1, seg, ao: 0.35 }); };
/** A berry on its stem, hung `drop` under `at`. */
function berry(S, name, at, r, drop, skin) {
  const c = add(at, [0, 0, -drop - r]);
  S.sweep(`${name} stem`, { pts: [at, add(at, [0, 0, -drop - r * 0.3])], seg: 1, sides: 4, up: [0, -1, 0], caps: false, whole: true, ao: 0.1, width: () => 0.14, paint: () => ({ m: 'bark', s: 0.4 }), skin });
  S.sweep(name, { pts: [add(c, [0, 0, r]), c, add(c, [0, 0, -r])], seg: 6, sides: 8, up: [0, -1, 0], caps: false, whole: true, ao: 0.15, width: (t) => r * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) + 0.02, paint: ({ n, t }) => ({ m: 'berry', s: 0.56 + 0.3 * ss(0.3, 0.95, n[0] * -0.4 + n[1] * -0.4 + n[2] * 0.8) + 0.12 * n[2] - 0.3 * ss(0.9, 1, t) }), skin });
}
function antlers(S, s) {
  const o = sideOf(s); const X = ([x, y, z]) => [x * o, y, z]; const W = on(`antler${s}`); const B = on(`berries${s}`);
  const T = [[0.36, [3.0, -5.8, 32.8], [-0.7, 0, -0.6]], [0.42, [12.0, -2.4, 32.6], [0.6, 0, -1.5]], [0.7, [11.6, -4.8, 37.0], [0.5, 0, -0.7]]];
  antler(S, `antler ${s}`, { beam: BEAM.map(X), tines: T.map(([at, end, bend]) => [at, X(end), X(bend)]), r: 1.25, skin: W, m: 'bark', tip: 0.36, sides: 8 });
  // a leaf on every tip, a berry under it
  [[BEAM[4], [4.6, -4.0, 41.0], 1.5], [T[0][1], [0.9, -6.6, 36.0], 1.25], [T[1][1], [15.8, -2.4, 35.0], 1.5], [T[2][1], [14.4, -5.4, 40.6], 1.5]].forEach(([a, b, w], i) => { const r = add(a, [0, -0.1, -0.5]); frond(S, `antler leaf ${s}${i}`, X(r), X(b), w, [0.15 * o, -1, 0.25], W, 'leaf', 0.04 * (i % 2)); berry(S, `berry ${s}${i}`, X(add(a, [i === 1 ? -0.7 : 0.75, -0.3, -0.2])), 0.92, 0.6, B); });
  if (o > 0) berry(S, 'berry extra', [9.6, -3.6, 29.6], 0.86, 0.5, B);
}

function shoulder(S, s) {
  const o = sideOf(s); const X = ([x, y, z]) => [x * o, y, z]; const W = () => [['chest', 0.55], [`arm${s}`, 0.45]];
  const c = X([6.9, -2.0, 20.6]); const f = field(sub(c, [5.4, 4.8, 4.8]), add(c, [5.4, 4.8, 6.4]), 0.22); f.add(ell([3.1, 3.2, 2.7], c)); f.add(cone(X([7.6, -2.0, 21.6]), X([10.6, -1.6, 25.6]), 1.7, 0.12), 0.8); f.add(cone(X([8.4, -2.4, 20.4]), X([11.8, -2.6, 20.0]), 1.4, 0.12), 0.7); f.add(cone(X([7.2, 0.2, 21.2]), X([8.4, 2.6, 24.0]), 1.2, 0.12), 0.6); f.sub(ell([2.5, 2.6, 2.2], add(c, [-0.6 * o, 0, -1.6])), 0.3);
  S.surface(`pauldron ${s}`, f, { tris: 760, crease: 0.8, ao: 0.4, whole: true, skin: W, paint: (p, n, q) => moss(p, n, q, (p[1] + 2) * 1.6 + p[2] * 0.3, p[0], 0.04) });
  // twigs out of its back
  const twig = (name, pts, leaves) => { const P = pts.map(X); S.sweep(name, { pts: P, seg: 9, sides: 6, up: [0, -1, 0.2], caps: false, whole: true, ao: 0.35, width: (t) => 0.72 * (1 - 0.62 * t) * (1 + 0.1 * Math.sin(t * 25)), paint: ({ top }) => ({ m: 'bark', s: 0.5 + 0.2 * top }), skin: on('chest') }); leaves.forEach(([t, d, w], i) => { const a = spline(P, t); frond(S, `${name} leaf ${i}`, a, add(a, X(d)), w, [0.1, -1, 0.3], on('chest'), i % 2 ? 'fern' : 'leaf', 0, 4); }); return P; };
  twig(`twig ${s}`, [[7.4, 0.4, 21.6], [10.0, 2.0, 21.4], [12.6, 2.2, 23.0], [14.0, 2.0, 25.8]], [[0.98, [0.4, -0.2, 3.0], 0.75], [0.9, [2.6, -0.2, 0.8], 0.75], [0.66, [2.4, 0, -1.2], 0.7], [0.62, [-1.0, -0.2, 2.6], 0.7]]);
  if (o > 0) { const P = twig('twig low', [[7.2, 1.4, 19.6], [10.4, 3.0, 20.4], [13.4, 3.2, 19.2], [16.4, 3.0, 19.4]], [[0.98, [1.0, -0.2, 2.6], 0.75], [0.96, [2.8, -0.2, -0.2], 0.75], [0.6, [0.6, -0.2, 2.2], 0.6]]); berry(S, 'twig berry', add(P[3], [-0.6, 0, 0]), 0.86, 0.6, on('chest')); }
}

/** Three red claws at the end of a limb. */
const talons = (S, name, list, r, skin) => list.forEach(([a, b, bow], i) => S.sweep(`talon ${name}${i}`, { pts: [a, add(lerp3(a, b, 0.5), bow), b], seg: 5, sides: 7, up: [0, 0, 1], caps: false, whole: true, ao: 0.25, width: (t) => r * (1 - t ** 1.7) * (0.85 + 0.3 * ss(0, 0.3, t)) + 0.02, paint: ({ top, t }) => ({ m: 'claw', s: 0.54 + 0.22 * top + 0.08 * t - 0.16 * ss(0.15, 0, t) }), skin }));

export const HANDS = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit(sub(J.wrist[s], J.elbow[s])); const z = across([o * 0.7, 0.2, 0.7], y); return [s, [cross(y, z), y, z]]; }));
function arm(S, s) {
  const o = sideOf(s); const [a, b, c] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const W = (p) => { const k = pastBend(p, b, sub(b, a), sub(c, b), 0.7); return [[`arm${s}`, 1 - k], [`fore${s}`, k]]; };
  S.sweep(`upper arm ${s}`, { pts: [a, lerp3(a, b, 0.5), b, lerp3(b, c, 0.3)], seg: 7, sides: 8, up: [0, -1, 0.2], whole: true, ao: 0.4, width: (t) => 1.35 - 0.2 * Math.sin(Math.PI * t), paint: ({ n }) => ({ m: 'slate', s: 0.5 + 0.22 * n[2] }), skin: W });
  // the gauntlet: bark plates swelling to a heavy fist, a thorn at the elbow
  const d = unit(sub(c, b)); const [, , Z] = HANDS[s]; const e = add(c, mul(d, 1.8)); const lo = [0, 1, 2].map((i) => Math.min(b[i], e[i]) - 4.6); const hi = [0, 1, 2].map((i) => Math.max(b[i], e[i]) + (i === 2 ? 6 : 4.6)); const f = field(lo, hi, 0.23);
  f.add(cone(add(b, mul(d, 0.2)), lerp3(b, c, 0.62), 1.7, 2.5)); f.add(cone(lerp3(b, c, 0.62), e, 2.5, 1.9), 0.8); f.add(cone(add(b, mul(Z, 0.8)), add(add(b, mul(Z, 2.6)), [0.5 * o, 0.9, 3.8]), 1.3, 0.1), 0.6);
  const ring = (p) => { const x = (dot(sub(p, b), d) + 0.6) / 2.7; return x - Math.floor(x); }; f.warp(lo, hi, (x, y, z) => { const p = [x, y, z]; if (dot(sub(p, b), Z) > 2.6) return 0; const u = ring(p); return 0.36 * u * ss(1, 0.88, u) - 0.1; });
  S.surface(`gauntlet ${s}`, f, { tris: 1000, crease: 0.7, ao: 0.4, whole: true, skin: on(`fore${s}`), paint: (p, n, q) => { const u = ring(p); const g = moss(p, n, q, dot(sub(p, b), HANDS[s][0]) * 1.7, dot(sub(p, b), d), 0.02); return dot(sub(p, b), Z) > 2.6 ? g : { ...g, s: g.s + 0.12 * ss(0.5, 0.86, u) - 0.24 * ss(0.1, 0, u) }; } });
  const [XH] = HANDS[s]; talons(S, `hand ${s}`, [-1, 0, 1].map((i) => { const r = add(add(e, mul(XH, i * 1.35)), mul(d, 0.5)); return [r, add(add(r, mul(d, 3.4)), add(mul(XH, i * 0.5), mul(Z, -1.3))), add(mul(d, 0.2), mul(Z, 0.5))]; }), 0.8, on(`hand${s}`));
}

function limbOf(S, n) {
  const { hip: a, knee: b, ankle: c } = LEG[n]; const o = Math.sign(a[0]); const back = n[0] === 'B'; const tone = back ? -0.06 : 0.02; const d = unit(sub(c, b)); const out = [o * 0.8, back ? 0.1 : -0.55, 0];
  const W = (p) => { const k = pastBend(p, b, sub(b, a), sub(c, b), 0.7); return [[`leg${n}`, 1 - k], [`shin${n}`, k]]; };
  S.sweep(`thigh ${n}`, { pts: [a, lerp3(a, b, 0.5), b, lerp3(b, c, 0.25)], seg: 7, sides: 9, up: [0, -1, 0.2], whole: true, ao: 0.4, width: (t) => 1.95 - 0.35 * t, paint: ({ n: q }) => ({ m: 'slate', s: 0.48 + 0.2 * q[2] }), skin: W });
  const lo = [Math.min(b[0], c[0]) - 4.4, Math.min(b[1], c[1]) - 4.6, 0]; const hi = [Math.max(b[0], c[0]) + 4.4, Math.max(b[1], c[1]) + 4.6, b[2] + 6.4]; const f = field([lo[0], lo[1], -0.4], hi, 0.24);
  f.add(ell([2.4, 2.4, 2.3], add(b, [0, 0, -0.4]))); f.add(cone(add(b, mul(d, 2.4)), add(c, [0, 0, 0.2]), 2.1, 2.5), 0.5); f.add(ell([2.6, 2.9, 1.9], [c[0] + 0.1 * o, c[1] - 0.5, 1.5]), 0.8); f.and({ d: (x, y, z) => 0.15 - z }, 0.15);
  f.add(cone(add(b, mul(unit(out), 0.9)), add(add(b, mul(unit(out), 2.6)), [0, 0, 4.0]), 1.35, 0.1), 0.6); f.add(cone(add(lerp3(b, c, 0.32), mul(unit(out), 1.7)), add(add(lerp3(b, c, 0.32), mul(unit(out), 3.5)), [0, 0, 2.3]), 1.0, 0.1), 0.5);
  const cut = lerp3(b, c, 0.42)[2]; f.warp(f.lo, f.hi, (x, y, z) => -0.42 * Math.exp(-(((z - cut) / 0.24) ** 2)));
  S.surface(`greave ${n}`, f, { tris: 1050, crease: 0.8, ao: 0.42, whole: true, skin: (p) => { const k = ss(3.4, 2.0, p[2]); return [[`shin${n}`, 1 - k], [`foot${n}`, k]]; }, paint: (p, q, i) => { const g = moss(p, q, i, Math.atan2(p[0] - c[0], -(p[1] - c[1])) * 3.4, p[2], tone); return { ...g, s: g.s - 0.24 * Math.exp(-(((p[2] - cut) / 0.24) ** 2)) + 0.1 * Math.exp(-(((p[2] - cut - 0.7) / 0.4) ** 2)) }; } });
  talons(S, `foot ${n}`, [-1, 0, 1].map((i) => { const y = [Math.sin(i * 0.62 + 0.12 * o), -Math.cos(i * 0.62), 0]; const r = [c[0] + y[0] * 2.1, c[1] - 0.5 + y[1] * 2.3, 0.95]; return [r, [r[0] + y[0] * 2.5, r[1] + y[1] * 2.5, 0.12], [0, 0, 0.35]]; }), 0.82, on(`foot${n}`));
}

/** Fern leaves standing along the spine, thick at the nape, thinning out to the tail, splayed left and right in turn so the back view shows them broad. */
function ferns(S) {
  const L = [[0.0, -2.0, 0.2, 5.0], [0.0, 2.0, 0.5, 5.0], [0.02, 0.2, 0.1, 6.2], [0.05, -3.0, 0.8, 4.4], [0.06, 3.0, 0.7, 4.6], [0.12, -1.3, 0.8, 5.4], [0.15, 1.4, 0.9, 5.4], [0.21, -1.2, 1.0, 5.6], [0.27, 1.1, 1.0, 5.6], [0.33, -1.1, 1.1, 5.4], [0.39, 1.0, 1.1, 5.2], [0.45, -0.9, 1.1, 5.0], [0.51, 0.9, 1.1, 4.7], [0.57, -0.7, 1.1, 4.3], [0.63, 0.6, 1.1, 3.9], [0.7, -0.4, 0.8, 3.3], [0.79, 0.3, 0.6, 2.7]];
  L.forEach(([u, x, lean, H], i) => {
    const c = spline(SPINE, u); const t = unit(sub(spline(SPINE, Math.min(1, u + 0.02)), spline(SPINE, Math.max(0, u - 0.02)))); const up = across([0, 0.15, 1], t); const R = spline1(GIRTH, u) * 0.86; const a = add(add(c, mul(up, R * Math.sqrt(Math.max(0.2, 1 - (x / (R + 1.4)) ** 2)) - 0.5)), [x, 0, 0]); const o = Math.sign(x) || 1;
    // down the back they stand straight up: square off the slope they would point at the camera
    const dir = u < 0.1 ? unit(add(add(up, mul(t, lean * 0.3)), [x * 0.16, 0, 0])) : unit([o * 0.42, 0.1, 1]); const tip = add(a, mul(dir, H));
    // each faces half to the side and half back, so neither view gets it edge-on
    frond(S, `fern ${i}`, a, add(tip, mul(dir, 0.5)), 1.3 + 0.1 * H, u < 0.1 ? [0.6 * (i % 2 ? 1 : -0.9), -0.9, 0.3] : [o * 0.75, 0.65, -0.1], () => spineW(u), 'fern', 0.06 + 0.04 * Math.sin(i * 3), 6);
  });
}

export default { build, J, EYES };

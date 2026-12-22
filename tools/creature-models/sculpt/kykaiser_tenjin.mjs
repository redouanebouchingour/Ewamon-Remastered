// Kykaiser, Tenjin form: a dragon knight of the sky. Sculpted, a body of its own (the base form stays a scad).
//
// From the sprite: slender steel-blue plate from neck to toe, its seams run with gold, a cream belly of chevron scutes, a breastplate
// with gold rims and scrolls, round gold-hemmed pauldrons, fins of white and gold on the forearms, a broad white-and-gold sword in each
// hand, a narrow dragon's head under a gold mask whose crest is three tall blades round a blue diamond, a gold eye, white fins behind the
// cheeks, a mane of broad teal and cream ribbons blowing to its left, coat-tails and a ribboned tail plume of the same, clawed three-toed
// feet, and a thin gold halo with a pearl.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { pastBend, scaleW } from './lib/parts.mjs';
import { decal, gem, plate, rim, shell, side, tailPivots, tailW } from './ravatar.mjs';

const RAMPS = {
  steel: [[0, '#1d2c44'], [0.2, '#43617f'], [0.42, '#7396b2'], [0.62, '#a3c0d2'], [0.82, '#d3e3ec'], [1, '#fbfeff']],
  cream: [[0, '#5f5e58'], [0.3, '#a3a08f'], [0.58, '#d8d5c2'], [0.8, '#f4f3e6'], [1, '#ffffff']],
  teal: [[0, '#1c4a5c'], [0.25, '#3f8095'], [0.5, '#76b6c6'], [0.72, '#a9dbe4'], [1, '#e6fbfd']],
  gold: [[0, '#4f2e0c'], [0.3, '#a06a1a'], [0.58, '#e6a42c'], [0.8, '#ffcf52'], [1, '#fff0a8']],
  blade: [[0, '#4a5d78'], [0.35, '#8ba0b8'], [0.65, '#c6d3e0'], [1, '#ffffff']],
  ink: [[0, '#0a0f1c'], [1, '#24334c']],
  eye: [[0, '#d99a1c'], [0.6, '#ffd84e'], [1, '#fff6c0']],
  gem: [[0, '#2f6f9e'], [0.5, '#7cc6ea'], [1, '#f0fdff']],
  mouth: [[0, '#1c1220'], [1, '#6a3a4c']],
};
const SIDES = ['L', 'R'];
const pair = (p, q = p) => ({ L: p, R: [-q[0], q[1], q[2]] });
const only = (j) => () => [[j, 1]];
export const J = {
  body: [0, 0.9, 13.0], chest: [0, 0.6, 17.4], head: [0, -0.4, 25.0],
  hip: pair([3.1, 1.0, 12.4]), knee: pair([5.9, -2.2, 8.2], [5.9, -2.9, 8.2]), ankle: pair([7.2, 1.0, 3.2], [7.2, -0.6, 3.2]),
  shoulder: pair([5.5, 0.4, 22.2]), elbow: pair([9.0, 1.0, 17.7]), wrist: pair([10.6, -2.4, 14.4]),
  mane: [[0.2, 1.2, 28.4], [3.2, 4.2, 33.2], [8.0, 6.0, 33.0]], halo: [0, 0.3, 33.4], coat: { L: [2.6, 3.4, 12.6], R: [-2.6, 3.4, 12.6] },
};
export const HEAD = { at: [0, -2.4, 26.8], pitch: 0 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const place = placeAt(HEAD.at, HB); const placeR = placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]]);
const EYE = [1.62, -1.75, 0.12];
const tiltEye = () => { const x = unit([0.62, 0.7, 0.3]); const y = across([0.8, -0.6, 0.05], x); return [x, y, cross(x, y)]; };
J.jaw = place.p([0, 0.4, -1.4]); J.eye = { L: place.p(EYE), R: place.p([-EYE[0], EYE[1], EYE[2]]) };
export const EYE_AXES = Object.fromEntries(SIDES.map((s) => { const [, y, z] = tiltEye().map((v) => place.n([side(s) * v[0], v[1], v[2]])); return [s, [cross(y, z), y, z]]; }));
/** Where the blades point from the hands: forwards, down and a little out. */
export const BLADE = pair(unit([0.3, -0.8, -0.5]));
export const TAIL = [[0.2, 3.0, 12.4], [2.4, 5.6, 9.0], [6.2, 7.0, 7.4], [9.6, 6.8, 9.0], [11.2, 6.2, 12.4], [11.6, 5.8, 16.0], [12.6, 5.6, 19.0]];
J.tail = tailPivots(TAIL);

// ---- skin weights ----------------------------------------------------------------------------------------------------

const torsoW = (p) => { const c = ss(14.2, 18.4, p[2]); const h = ss(24.4, 26.4, p[2]); return [['body', 1 - c], ['chest', c * (1 - h)], ['head', c * h]]; };
const armCone = Object.fromEntries(SIDES.map((s) => [s, cone(J.shoulder[s], J.elbow[s], 1.9, 1.6)]));
const trunk = ell([4.4, 3.5, 5.2], [0, 0.6, 20]);
function armW(s, p) { const d = sub(J.wrist[s], J.elbow[s]); const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), d, 1.1); const h = ss(-0.8, 0.5, dot(sub(p, J.wrist[s]), unit(d))); return [[`arm${s}`, 1 - f], [`fore${s}`, f * (1 - h)], [`hand${s}`, f * h]]; }
function bodyW(p) { const s = p[0] > 0 ? 'L' : 'R'; const a = ss(-0.8, 1.2, trunk.d(...p) - armCone[s].d(...p)) * Math.max(ss(3.9, 6.0, Math.abs(p[0])), ss(20.6, 19, p[2]) * ss(4.2, 5.2, Math.abs(p[0]))); return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a)]; }
function legW(p) {
  const s = p[0] >= 0 ? 'L' : 'R'; const o = s === 'L' ? 'R' : 'L'; const th = sub(J.knee[s], J.hip[s]); const t = dot(sub(p, J.hip[s]), th) / dot(th, th);
  const leg = ss(-0.15, 0.4, t) * ss(14.8, 12.2, p[2]); const shin = pastBend(p, J.knee[s], th, sub(J.ankle[s], J.knee[s]), 1.0); const foot = ss(4.2, 2.8, p[2]); const mid = 0.5 * ss(1.2, 0, Math.abs(p[0]));
  return [['body', 1 - leg], [`leg${s}`, leg * (1 - shin) * (1 - mid)], [`leg${o}`, leg * (1 - shin) * mid], [`shin${s}`, leg * shin * (1 - foot)], [`foot${s}`, leg * shin * foot]];
}
const maneW = (t) => { const a = ss(0.02, 0.22, t); const b = ss(0.28, 0.6, t); const c = ss(0.6, 0.95, t); return [['head', 1 - a], ['mane1', a * (1 - b)], ['mane2', b * (1 - c)], ['mane3', c]]; };

/** Polished plate: a bright band of sky along the upper side, deep blue in the seams and underneath. */
const polish = (m = 'steel', base = 0.6) => (p, n, { cav, ridge }) => ({ m, s: base - 0.9 * cav + 0.3 * (ridge - 0.3) + 0.18 * n[2] + 0.22 * ss(0.62, 0.95, n[2] * 0.55 - n[1] * 0.55 + Math.abs(n[0]) * 0.35) });
/** A broad ribbon: a smooth lens on a curve that swells, then runs out to a curled point, one long half lighter. */
function ribbon(S, name, { pts, out, W, T = 0.42, m = 'teal', tone = 0, skin, seg = 12, sides = 7, fat = 0.42, w0 = 0.45, line = false }) {
  S.sweep(name, { pts, seg, sides, up: out, round: 0.75, caps: false, ao: 0.4, width: (t) => W * (t < fat ? mix(w0, 1, ss(0, fat, t)) : (1 - (t - fat) / (1 - fat)) ** 0.8) + 0.03, thick: (t) => W * T * (t < fat ? mix(0.7, 1, ss(0, fat, t)) : 1 - ((t - fat) / (1 - fat)) ** 1.7) + 0.03,
    paint: ({ t, side: x, top }) => ({ m, s: 0.62 + 0.2 * x + 0.12 * Math.sin(x * 5 + 0.6) + 0.12 * ss(0, 0.5, t) - (top < -0.3 ? 0.14 : 0) + tone }), skin });
  if (line) S.sweep(`${name} line`, { pts: pts.map((p, i) => { const q = i / (pts.length - 1); const tan = unit(sub(spline(pts, Math.min(1, q + 0.03)), spline(pts, Math.max(0, q - 0.03)))); const u = across(typeof out === 'function' ? out(q, tan) : out, tan); return add(p, mul(u, W * T * 0.95 * (q > 0.9 ? 0.4 : 1))); }), seg: Math.max(6, seg - 3), sides: 3, up: out, caps: false, ao: 0, width: (t) => 0.13 * (1 - 0.8 * t), paint: () => ({ m: 'gold', s: 0.72 }), skin });
}

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(20); const jit = (a) => (R() * 2 - 1) * a;
  const b = body(S); const l = legs(S); feet(S); armourUp(S, b, l); seams(S, b, l); arms(S, b); head(S); crown(S); mane(S, jit); tail(S); coat(S); halo(S);
  return S.finish({ aoGain: 0.75, lift: 0.12, cull: 0.004 });
}

const belly = (x, z) => Math.abs(x) - (z > 17.5 ? 2.2 : 2.35 * Math.sqrt(clamp((z - 9.6) / 5.5)));
function body(S) {
  const f = field([-12.5, -5.5, 9], [12.5, 6.5, 28.6], 0.21);
  f.add(ell([4.5, 3.3, 3.7], [0, 0.5, 20.4])); f.add(ell([3.3, 2.8, 3.4], [0, 0.6, 15.6]), 2.0); f.add(ell([3.5, 3.0, 2.4], [0, 0.9, 12.4]), 1.4);
  f.add(cone([0, 0.8, 22.6], [0, -0.4, 26.4], 2.4, 1.9), 1.2); f.add(both(cone([1.0, 1.0, 24.0], [4.6, 0.6, 22.9], 1.4, 1.3)), 1.2); f.add(both(ell([1.6, 0.9, 1.9], [2.2, 3.0, 20.4])), 1.0);
  for (const s of SIDES) {
    const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const k = side(s); const d = unit(sub(w, e));
    f.add(ell([2.0, 2.0, 2.1], a), 0.4); f.add(cone(a, e, 1.65, 1.35), 0.4); f.add(ell([1.45, 1.5, 2.0], lerp3(a, e, 0.45)), 0.5); f.add(ell([1.45, 1.45, 1.45], e), 0.05); f.add(cone(add(e, mul(d, 0.8)), w, 1.55, 1.1), 0.06); f.add(ell([1.55, 1.55, 1.8], add(lerp3(e, w, 0.4), [k * 0.1, 0, 0])), 0.4);
  }
  // the belly scutes step like roof tiles; the neck has rings
  f.warp([-3, -5.5, 9], [3, 0.2, 25], (x, y, z) => { if (belly(x, z) > 0.1) return 0; const q = ((z - 0.55 * Math.abs(x)) / 1.45 + 20) % 1; return 0.2 * (1 - q) + 0.05; });
  f.warp([-3.5, -3, 23.6], [3.5, 4, 27], (x, y, z) => 0.13 * Math.sin(z * 4.4));
  const steel = polish();
  S.surface('body', f, { tris: 4300, crease: 0.7, ao: 0.4, error: 0.03, colour: 1, skin: bodyW, paint: (p, n, q) => {
    const b = belly(p[0], p[2]); if (p[1] < 0 && b < 0 && p[2] < 25.4) { const z = ((p[2] - 0.55 * Math.abs(p[0])) / 1.45 + 20) % 1; return { m: 'cream', s: 0.88 - 0.55 * q.cav - 0.3 * ss(0.82, 1, z) - 0.2 * ss(-0.35, 0, b) - 0.1 * ss(0.14, 0.02, Math.abs(p[0])) }; }
    return steel(p, n, q);
  } });
  return f;
}

function legs(S) {
  const f = field([-10.5, -6, 2.2], [10.5, 6, 15], 0.2);
  f.add(ell([3.5, 3.0, 2.2], [0, 0.9, 12.3]));
  for (const s of SIDES) { const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; f.add(cone(h, k, 2.55, 1.75), 0.8); f.add(ell([2.35, 2.5, 2.7], add(lerp3(h, k, 0.32), [side(s) * 0.35, 0, 0])), 0.8); f.add(ell([1.6, 1.6, 1.5], k), 0.05); f.add(cone(add(k, [0, 0.6, -0.9]), a, 1.6, 1.15), 0.05); f.add(ell([1.45, 1.7, 1.9], add(lerp3(k, a, 0.35), [0, 0.7, 0])), 0.4); }
  S.surface('legs', f, { tris: 1700, crease: 0.7, ao: 0.4, skin: legW, paint: polish() });
  return f;
}

function feet(S) {
  const foot = field([-4.2, -6.6, -0.5], [4.2, 4, 5], 0.16);
  foot.add(cone([0, 0, 4.4], [0, 0, 1.7], 1.2, 1.35)); foot.add(ell([1.7, 1.7, 1.15], [0, -0.2, 1.3]), 0.5);
  for (const g of [-34, 0, 34]) { const d = [Math.sin(g * DEG), -Math.cos(g * DEG), 0]; foot.add(cone([d[0] * 0.8, d[1] * 0.8, 1.45], [d[0] * 3.2, d[1] * 3.2, 0.95], 1.0, 0.85), 0.2); }
  foot.add(cone([0, 1.0, 1.3], [0, 2.3, 0.9], 0.9, 0.7), 0.3); foot.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.15); foot.warp([-2, -2, 2.2], [2, 2, 5], (x, y, z) => 0.1 * Math.sin(z * 5));
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = side(s) * 16 * DEG; const pl = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); const skin = (p) => { const f = ss(4.2, 2.8, p[2]); return [[`shin${s}`, 1 - f], [`foot${s}`, f]]; };
    S.surface(`foot ${s}`, foot, { tris: 620, place: pl, crease: 0.6, ao: 0.45, skin, paint: polish() });
    const c = (name, P, w) => S.sweep(name, { pts: P.map((p) => pl.p(p)), seg: 5, sides: 6, up: pl.n([0, 0, 1]), caps: false, ao: 0.2, width: (u) => w * (1 - u ** 1.9) + 0.03, paint: ({ t: u, top }) => ({ m: 'cream', s: 0.6 + 0.2 * u + 0.25 * Math.max(0, top) }), skin: only(`foot${s}`) });
    [-34, 0, 34].forEach((g, i) => { const d = [Math.sin(g * DEG), -Math.cos(g * DEG)]; c(`toe claw ${s}${i}`, [[d[0] * 3.0, d[1] * 3.0, 1.15], [d[0] * 4.5, d[1] * 4.5, 1.15], [d[0] * 5.7, d[1] * 5.7, 0.1]], 0.72); }); c(`heel claw ${s}`, [[0, 2.2, 1.0], [0, 3.2, 0.9], [0, 3.9, 0.1]], 0.55);
  }
}

function armourUp(S, b, l) {
  const g = { m: 'gold', s: 0.78 };
  // the breastplate: two plates meeting on a gold keel, hemmed and scrolled in gold
  const br = shell(S, 'breastplate', b, { c: [0, -2.8, 20.6], out: [0, -1, 0.08], rx: 4.75, ry: 3.1, R: (a) => 1 + 0.05 * Math.cos(4 * a) - 0.17 * Math.max(0, Math.sin(a)) ** 8 - 0.06 * Math.max(0, -Math.sin(a)) ** 10, th: 0.5, dome: 0.3, depth: 2.7, tris: 780, h: 0.18, skin: bodyW, paint: polish('steel', 0.62) });
  rim(S, 'breast rim', br, { ...g, w: 0.34, seg: 44, k: 0.93, skin: bodyW });
  decal(S, 'keel', br, { pts: [[0, -5, 22.5], [0, -5, 20.4], [0, -5, 17.9]], w: (t) => 0.34 + 0.16 * Math.sin(Math.PI * t), seg: 8, ...g, skin: bodyW, lift: 0.14 });
  const bk = shell(S, 'back plate', b, { c: [0, 3.6, 20.8], out: [0, 1, 0.06], rx: 4.75, ry: 3.6, R: (a) => 1 + 0.05 * Math.cos(4 * a), th: 0.42, dome: 0.3, depth: 2.7, tris: 520, h: 0.2, skin: bodyW, paint: polish('steel', 0.6) });
  rim(S, 'back rim', bk, { ...g, w: 0.32, seg: 40, k: 0.93, skin: bodyW });
  const web = (name, f, pts, skin, w = 0.13) => decal(S, name, f, { pts, w: (t) => w * (0.7 + 0.3 * Math.sin(Math.PI * t)), seg: Math.max(4, pts.length * 2), line: true, ...g, s: 0.7, skin, lift: 0.08 });
  // scales drawn in gold on the back plate
  for (const k of [1, -1]) [[[0, 23.2], [1.1, 22.6], [1.1, 21.4], [0, 20.8]], [[1.1, 22.6], [2.4, 23.2]], [[1.1, 21.4], [2.4, 20.8], [3.6, 21.4]], [[2.4, 20.8], [2.4, 19.5], [1.2, 18.9]], [[2.4, 19.5], [3.6, 19.0]], [[0, 20.8], [0, 19.4], [1.2, 18.9], [1.2, 17.9]]].forEach((q, i) => web(`back web ${k}${i}`, bk, q.map(([x, z]) => [x * k, 6, z]), bodyW));
  for (const s of SIDES) {
    const k = side(s); const aw = only(`arm${s}`);
    decal(S, `scroll ${s}`, br, { pts: [[0.7, 18.9], [1.9, 18.8], [3.2, 19.8], [3.35, 21.3], [2.4, 22.2], [1.45, 21.6], [1.6, 20.6], [2.35, 20.5], [2.45, 21.1]].map(([x, z]) => [k * x, -5, z]), w: (t) => 0.24 * (1 - 0.45 * t), seg: 30, ...g, skin: bodyW });
    // pauldrons
    const c = add(J.shoulder[s], [k * 0.35, -0.05, 0.3]); const out = unit([k * 0.9, -0.1, 0.42]);
    const pd = shell(S, `pauldron ${s}`, b, { c, out, rx: 2.85, ry: 2.95, th: 0.75, dome: 0.1, depth: 0.6, tris: 420, h: 0.19, skin: aw, paint: polish('steel', 0.62) });
    // gold round the cap's inner edge and its hem
    for (const [h2, ax, c0] of [['', out, add(c, mul(out, -0.45))], [' low', unit(sub(J.elbow[s], J.shoulder[s])), lerp3(J.shoulder[s], J.elbow[s], 0.36)]]) {
      const o1 = across([0, -1, 0], ax); const o2 = cross(ax, o1); const pts = Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI * 2; let q = add(c0, add(mul(o1, Math.cos(a) * 3), mul(o2, Math.sin(a) * 3))); for (let j = 0; j < 7; j++) { const n = pd.grad(...q); const v = sub(n, mul(ax, dot(n, ax))); q = sub(q, mul(v, clamp(pd.at(...q), -0.8, 0.8))); } return q; });
      S.sweep(`pauldron hem${h2} ${s}`, { pts, seg: 24, sides: 6, up: ax, caps: false, ao: 0.2, width: () => 0.32, thick: 0.44, paint: ({ side: q, top }) => ({ m: 'gold', s: 0.66 + 0.16 * q + 0.14 * top }), skin: aw });
    }
    const y = across([0, 0, 1], out); const x = cross(y, out); const P = (a, z) => add(c, add(add(mul(x, a), mul(y, z)), mul(out, 2.6)));
    [[[-2.2, 0.8], [-0.9, 0.5], [0.0, -0.4], [0.2, -2.0]], [[-0.9, 0.5], [-0.2, 2.0]], [[0.0, -0.4], [1.4, 0.0], [2.2, 0.9]]].forEach((q, i) => web(`pauldron web ${s}${i}`, pd, q.map(([a, z]) => P(a, z)), aw));
    // knees: a white guard with a gold hem, its point standing up and out
    const kn = J.knee[s]; const o = unit([k * 0.55, -1, 0.1]); const th = unit(sub(J.hip[s], kn));
    plate(S, `knee ${s}`, { root: add(kn, add(mul(o, 1.45), mul(th, -2.0))), dir: unit(add(th, mul(o, 0.24))), out: across(o, th), L: 4.4, W: 1.5, T: 0.42, m: 'cream', lit: 0.74, grain: 0.02, edge: { m: 'gold', s: 0.75 }, sides: 8, seg: 6, base: 0.35, waist: 0.4, tip: 1.5, skin: only(`leg${s}`) });
    void l;
  }
}

function seams(S, b, l) {
  let n = 0; const web = (f, skin, pts, w = 0.13) => decal(S, `seam ${n++}`, f, { pts, w: (t) => w * (0.7 + 0.3 * Math.sin(Math.PI * t)), seg: Math.max(4, Math.round(pts.length * 2.2)), m: 'gold', s: 0.7, skin, lift: 0.08 });
  for (const k of [1, -1]) {
    const s = k > 0 ? 'L' : 'R'; const m = (q) => q.map(([x, y, z]) => [x * k, y, z]); const h = J.hip[s]; const kn = J.knee[s]; const an = J.ankle[s]; const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s];
    web(b, bodyW, m([[2.5, -2.6, 17.4], [3.0, -1.8, 16.0], [2.7, -2.2, 14.4], [3.0, -1.8, 13.0]])); web(b, bodyW, m([[3.0, -1.8, 16.0], [3.6, 0.2, 16.6], [3.4, 2, 15.6]])); web(b, bodyW, m([[2.7, -2.2, 14.4], [3.6, 0, 13.8], [3.4, 2.4, 14.4], [1.8, 3.8, 13.6]])); web(b, bodyW, m([[1.6, 3.8, 17.0], [1.8, 3.6, 15.4], [3.4, 2, 15.6]]));
    web(l, legW, [add(h, [k * 0.4, -2.6, 0.2]), add(lerp3(h, kn, 0.35), [k * 1.2, -2.2, 0]), add(lerp3(h, kn, 0.55), [k * 2.2, -0.4, 0.4]), add(lerp3(h, kn, 0.4), [k * 2.0, 1.8, 0.6])]); web(l, legW, [add(h, [k * 2.4, 0.6, 1.0]), add(lerp3(h, kn, 0.55), [k * 2.2, -0.4, 0.4]), add(lerp3(h, kn, 0.8), [k * 1.4, -1.6, 0])]); web(l, legW, [add(h, [k * 0.8, 2.8, 0.4]), add(lerp3(h, kn, 0.5), [k * 0.6, 2.4, 0]), add(lerp3(h, kn, 0.85), [k * 1.2, 1.6, 0])]);
    web(l, legW, [add(lerp3(kn, an, 0.3), [k * -0.6, -1.6, 0]), add(lerp3(kn, an, 0.55), [k * 0.4, -1.4, 0]), add(lerp3(kn, an, 0.8), [0, -1.3, 0])]); web(l, legW, [add(lerp3(kn, an, 0.55), [k * 0.4, -1.4, 0]), add(lerp3(kn, an, 0.45), [k * 1.6, -0.2, 0]), add(lerp3(kn, an, 0.6), [k * 1.2, 1.4, 0])]);
    web(b, bodyW, [add(lerp3(a, e, 0.5), [k * 0.6, -1.6, 0]), add(lerp3(a, e, 0.62), [k * 1.6, -0.6, 0.2]), add(lerp3(a, e, 0.55), [k * 1.2, 1.2, 0.4])]); web(b, bodyW, [add(lerp3(e, w, 0.3), [k * -0.6, -1.4, 0]), add(lerp3(e, w, 0.5), [k * 0.4, -1.4, 0.6]), add(lerp3(e, w, 0.8), [k * 0.2, -1.2, 0.8])]);
  }
}

function arms(S, b) {
  // a fist round a hilt, a gold cuff, the white fin along the forearm, and the sword
  const fist = field([-2.4, -1.8, -2.4], [2.4, 3.6, 2.4], 0.13);
  fist.add(rbox([1.15, 1.0, 0.85], [0, 0.9, 0], 0.55)); for (let i = 0; i < 4; i++) { const x = 0.9 - i * 0.6; fist.add(cone([x, 1.7, 0.35], [x, 1.55, -0.95], 0.42, 0.38), 0.08); fist.add(cone([x, 0.9, 0.7], [x, 1.7, 0.35], 0.38, 0.42), 0.06); } fist.add(cone([1.2, 0.4, -0.4], [0.7, 1.3, -1.3], 0.45, 0.36), 0.12);
  void b;
  for (const s of SIDES) {
    const e = J.elbow[s]; const w = J.wrist[s]; const k = side(s); const fx = unit(sub(w, e)); const d = BLADE[s]; const hw = only(`hand${s}`); const fw = only(`fore${s}`);
    const xAx = across(d, fx); const zAx = across([k, 0.2, 0.3], fx); const X = across(xAx, zAx); const pl = placeAt(w, [mul(X, 1), fx, zAx], 1.08);
    S.surface(`fist ${s}`, fist, { tris: 480, place: pl, crease: 0.5, ao: 0.4, skin: hw, paint: polish('steel', 0.45) });
    S.sweep(`cuff ${s}`, { pts: [sub(w, mul(fx, 1.0)), sub(w, mul(fx, 0.55)), sub(w, mul(fx, 0.1))], seg: 3, sides: 14, up: zAx, caps: false, ao: 0.2, width: (t) => 1.5 + 0.2 * Math.sin(Math.PI * t) - 0.1 * t, paint: ({ t }) => ({ m: 'gold', s: 0.6 + 0.25 * Math.sin(Math.PI * t) }), skin: fw });
    const o = across([k, 0.15, 0.35], fx);
    plate(S, `vambrace ${s}`, { root: add(sub(w, mul(fx, 0.5)), mul(o, 1.25)), dir: unit(add(mul(fx, -1), mul(o, 0.16))), end: unit(add(mul(fx, -1), mul(o, 0.42))), out: across(o, fx), L: 6.4, W: 1.55, T: 0.36, m: 'cream', lit: 0.76, grain: 0.02, edge: { m: 'gold', s: 0.78 }, sides: 8, seg: 7, base: 0.7, waist: 0.5, tip: 1.3, skin: fw });
    plate(S, `vambrace b ${s}`, { root: add(sub(w, mul(fx, 0.6)), mul(across([0, -1, 0.2], fx), 1.2)), dir: unit(mul(fx, -1)), out: across([0, -1, 0.2], fx), L: 3.6, W: 1.0, T: 0.4, m: 'steel', lit: 0.66, grain: 0.02, edge: { m: 'gold', s: 0.75 }, sides: 8, seg: 5, base: 0.7, tip: 1.6, skin: fw });
    // the sword: flat side up and out, a gold edge all round, a fuller, two prongs of gold at the hilt
    const h = add(w, mul(fx, 1.35)); const flat = across([k * 0.15, -0.45, 0.88], d); const b2 = cross(d, flat);
    S.sweep(`hilt ${s}`, { pts: [add(h, mul(d, -2.0)), h, add(h, mul(d, 1.6))], seg: 3, sides: 7, up: flat, ao: 0.3, width: (t) => 0.42 + 0.16 * Math.abs(t - 0.5), paint: () => ({ m: 'gold', s: 0.55 }), skin: hw });
    const L = 15.5; const prof = (t) => 2.15 * (t < 0.12 ? mix(0.55, 1, ss(0, 0.12, t)) : t < 0.5 ? mix(1, 1.08, ss(0.12, 0.5, t)) : 1.08 * (1 - ((t - 0.5) / 0.5) ** 1.9)) + 0.02;
    S.sweep(`blade ${s}`, { pts: [add(h, mul(d, 1.1)), add(h, mul(d, 1.1 + L * 0.5)), add(h, mul(d, 1.1 + L))], seg: 14, sides: 10, up: flat, round: 0.2, caps: false, ao: 0.15, width: prof, thick: (t) => 0.42 * (1 - 0.7 * t ** 2), paint: ({ side: x }) => { const q = Math.abs(x); return q > 0.75 ? { m: 'gold', s: 0.72 } : q > 0.25 ? { m: 'blade', s: 0.9 } : { m: 'blade', s: 0.42 + 0.1 * x }; }, skin: hw });
    for (const q of [1, -1]) { plate(S, `guard ${s}${q}`, { root: add(h, add(mul(d, 0.9), mul(b2, q * 0.7))), dir: unit(add(mul(b2, q), mul(d, -0.25))), end: unit(add(mul(b2, q * 0.75), mul(d, -0.9))), out: cross(unit(add(mul(b2, q), mul(d, -0.25))), flat), L: 3.4, W: 0.62, T: 0.6, m: 'gold', lit: 0.66, grain: 0.02, sides: 6, seg: 5, base: 0.9, waist: 0.3, tip: 1.4, skin: hw }); }
    for (const q of [1, -1]) S.sweep(`rune ${s}${q}`, { pts: [[2.6, 0.2], [4.0, 0.75], [5.2, 0.25], [6.8, 0.6], [8.2, 0.15], [10.0, 0.35]].map(([a, v]) => add(add(h, mul(d, a)), add(mul(b2, v), mul(flat, q * 0.36)))), seg: 12, sides: 3, up: mul(flat, q), caps: false, ao: 0, width: (t) => 0.13 * (1 - 0.6 * t), paint: () => ({ m: 'gold', s: 0.8 }), skin: hw });
  }
}

function head(S) {
  const M = both; const f = field([-4.4, -7.4, -3.6], [4.4, 4.4, 4.4], 0.12);
  f.add(ell([2.35, 2.7, 2.1], [0, 0.8, 0.5])); f.add(cone([0, -1.0, 0.0], [0, -5.0, -1.45], 1.75, 0.72), 0.9); f.add(M(ell([1.2, 1.6, 1.1], [1.45, -0.2, -0.6])), 0.6);
  f.add(M(cone([0.9, -2.6, 0.55], [2.1, -0.6, 1.4], 0.45, 0.5)), 0.35); f.sub(M(ell([0.75, 0.95, 0.42], [1.85, -1.95, 0.08], tiltEye())), 0.12);
  f.sub({ d: (x, y, z) => Math.max((z - (-1.55 + 0.17 * (y + 1.5) + 0.06 * x * x)) * 0.95, y + 0.6), lo: [-4, -7.4, -3.6], hi: [4, -0.4, 0] }, 0.08);
  S.surface('head', f, { place, whole: true, skin: only('head'), tris: 1700, error: 0.03, crease: 0.6, colour: 1, ao: 0.4, paint: (p, n, q) => {
    const T = tiltEye(); const d = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; if (Math.hypot(dot(T[0], d) / 0.98, dot(T[1], d) / 1.2, dot(T[2], d) / 0.46) < 1) return { m: 'ink', s: 0.25 };
    if (n[2] < -0.6 && p[1] < -0.8) return { m: 'mouth', s: 0.4 };
    if (p[1] > -1.2 && p[2] < 0.2 && Math.abs(p[0]) > 1.4) return { m: 'cream', s: 0.84 - 0.7 * q.cav }; return polish('steel', 0.58)(p, n, q);
  } });
  const j = field([-3.2, -6.4, -4.4], [3.2, 2.4, 0], 0.13); j.add(cone([0, 0.2, -1.7], [0, -4.0, -2.45], 1.25, 0.55)); j.add(M(cone([1.5, 0.3, -1.4], [0.4, -3.9, -2.35], 0.7, 0.4)), 0.4);
  j.sub({ d: (x, y, z) => (-1.62 + 0.17 * (y + 1.5) + 0.06 * x * x - z) * 0.95, lo: [-3.2, -6.4, -3.2], hi: [3.2, 2.4, 0.2] }, 0.08);
  S.surface('jaw', j, { place, whole: true, skin: only('jaw'), tris: 420, crease: 0.5, ao: 0.4, paint: (p, n, { cav }) => (n[2] > 0.5 ? { m: 'mouth', s: 0.4 } : { m: 'cream', s: 0.82 - 0.7 * cav }) });
  const t = field([-1.6, -5.6, -3.4], [1.6, -1.5, -0.8], 0.07); t.add(M(cone([0.62, -3.9, -1.75], [0.62, -4.05, -2.6], 0.17, 0.03))); t.add(M(cone([0.95, -2.7, -1.5], [0.96, -2.75, -2.1], 0.14, 0.03)));
  S.surface('teeth', t, { place, whole: true, skin: only('head'), tris: 80, ao: 0, paint: () => ({ m: 'cream', s: 1 }) });
  for (const s of SIDES) {
    const e = field([0.4, -3.2, -0.6], [2.8, -0.4, 0.9], 0.07); e.add(ell([0.72, 0.4, 0.3], EYE, tiltEye())); const T = tiltEye();
    S.surface(`eye ${s}`, e, { place: s === 'L' ? place : placeR, skin: only(`eye${s}`), tris: 100, ao: 0, paint: (p) => { const d = sub(p, EYE); const u = dot(T[0], d); const v = dot(T[2], d); return Math.hypot((u + 0.1) / 0.11, v / 0.3) < 1 ? { m: 'ink', s: 0 } : { m: 'eye', s: 0.95 - 0.5 * Math.hypot(u / 0.8, v / 0.35), glow: 0.4 }; } });
  }
  // the fins behind the cheeks: white, gold-edged, swept back and up; a smaller jagged one below
  const D = (v) => place.n(unit(v));
  for (const m of [1, -1]) { const fin = (name, root, dir, end, L, W, tone) => plate(S, name, { root: place.p([root[0] * m, root[1], root[2]]), dir: D([dir[0] * m, dir[1], dir[2]]), end: D([end[0] * m, end[1], end[2]]), out: D([m, -0.5, 0.35]), L, W, T: 0.34, m: 'cream', lit: 0.76, tone, grain: 0.02, edge: { m: 'gold', s: 0.76 }, sides: 8, seg: 7, base: 0.75, waist: 0.35, tip: 1.3, skin: only('head') });
    fin(`cheek fin ${m}`, [1.7, 0.0, 0.2], [0.75, 0.8, 0.42], [0.55, 0.75, 0.85], 6.6, 1.15, 0); fin(`cheek fin b ${m}`, [1.6, 0.0, -0.8], [0.85, 0.75, -0.1], [0.75, 0.9, 0.2], 4.2, 0.85, -0.1); }
}

function crown(S) {
  // the gold mask: a V of plate from the brows down to a beak over the nose, and the three blades of the crest
  const g = field([-4.2, -8, -3.2], [4.2, 1.5, 4.4], 0.13);
  g.add(cone([0, -5.7, -1.55], [0, -3.2, 0.85], 0.42, 0.85)); g.add(cone([0, -3.2, 0.85], [0, -1.4, 2.1], 0.85, 0.95), 0.3); g.add(both(cone([0, -4.9, -0.75], [1.7, -2.55, 0.85], 0.42, 0.4)), 0.25); g.add(both(cone([1.7, -2.55, 0.85], [2.75, -0.2, 1.75], 0.4, 0.3)), 0.2); g.add(cone([0, -5.7, -1.55], [0, -6.5, -2.55], 0.42, 0.08), 0.2); g.add(both(cone([0.5, -5.3, -1.15], [1.7, -2.9, -0.75], 0.24, 0.12)), 0.12);
  const gold = (p, n, { cav, ridge }) => ({ m: 'gold', s: 0.62 - 0.7 * cav + 0.5 * (ridge - 0.3) + 0.2 * n[2] + 0.12 * ss(0.5, 0.9, -n[1]) });
  S.surface('mask', g, { place, skin: only('head'), tris: 800, crease: 0.5, ao: 0.3, paint: gold });
  const bl = (name, pts, W, teeth = 0) => S.sweep(name, { pts: pts.map((p) => place.p(p)), seg: 14, sides: 6, up: place.n([0.0, -1, 0.35]), round: 0.35, caps: false, ao: 0.2, width: (t) => W * (1 - t ** 1.5) * (1 + teeth * (((t * 5) % 1) - 0.4) * ss(0.95, 0.5, t)) + 0.03, thick: (t) => W * 0.6 * (1 - t ** 1.6) + 0.03, paint: ({ side: x, top, t }) => ({ m: 'gold', s: 0.6 + 0.22 * x + 0.14 * Math.max(0, top) + 0.12 * t }), skin: only('head') });
  bl('crest', [[0, -2.7, 1.2], [0, -2.3, 4.4], [0, -1.3, 8.0], [0, 0.2, 11.4]], 1.15, 0.34);
  for (const m of [1, -1]) bl(`crest ${m}`, [[1.1 * m, -2.9, 1.0], [2.5 * m, -1.9, 3.0], [3.5 * m, -0.9, 5.6], [3.5 * m, 0.2, 8.6]], 0.86, 0.3);
  gem(S, 'brow gem', { at: place.p([0, -3.95, 1.05]), out: place.n([0, -1, 0.45]), up: place.n([0, 0, 1]), w: 0.55, h: 0.95, t: 0.5, m: 'gem', glow: 0.3, skin: only('head') });
}

function mane(S, jit) {
  // broad ribbons that rise together off the back of the head, crest behind the crown and pour over to its left and down its back
  [[[-0.9, 1.0], [2.2, 2.4, 36.4], [9.6, 4.8, 35.0], 2.0, 0], [[-0.3, 1.2], [3.6, 3.0, 38.0], [12.8, 5.4, 33.6], 2.2, 1], [[0.3, 1.4], [4.6, 3.5, 36.8], [14.4, 5.8, 30.6], 2.35, 0], [[0.8, 1.7], [4.4, 4.1, 35.0], [13.0, 6.4, 27.8], 2.1, 1], [[1.0, 2.0], [3.8, 4.6, 33.2], [10.6, 7.0, 25.0], 2.25, 0], [[0.7, 2.4], [2.6, 5.1, 31.8], [7.0, 7.6, 23.4], 1.9, 1], [[0.0, 2.6], [0.8, 5.2, 31.2], [2.8, 8.0, 22.4], 2.0, 0], [[-1.0, 1.6], [-0.4, 3.8, 34.0], [4.4, 6.8, 31.4], 1.8, 1], [[-0.9, 2.4], [-1.2, 5.0, 30.8], [-1.6, 7.6, 23.6], 1.7, 1]].forEach(([[x, y], c, e, W, col], i) => {
    const r = place.p([x, y - 0.6, 1.5 - 0.1 * i]); const m = lerp3(c, e, 0.52);
    const pts = [r, add(lerp3(r, c, 0.55), [-0.4, 0, 0.8]), c, add(m, [0.3, 0.2, 1.5]), e, add(e, [1.9, 0.2, -0.5 + jit(0.3)])];
    ribbon(S, `mane ${i}`, { pts, out: (t) => [-0.05 + 0.25 * t, mix(-0.75, -0.55, t), mix(0.4, 0.75, t)], W, T: 0.4, m: col ? 'cream' : 'teal', tone: jit(0.05), seg: 15, sides: 8, w0: 0.5, fat: 0.5, line: i % 3 === 1 || i === 3, skin: (p, { t }) => maneW(t) });
  });
  // the scalp under them, so the back of the head is hair and not steel
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.75; const r = place.p([x, 1.9, 2.0 - 0.1 * x * x]); ribbon(S, `scalp ${i}`, { pts: [r, add(r, [x * 0.3 + 0.5, 1.6, 0.6]), add(r, [x * 0.6 + 1.4, 3.4, -0.6]), add(r, [x * 0.8 + 2.6, 4.6, -2.8])], out: [0, 0.5, 1], W: 0.95, T: 0.45, m: i % 2 ? 'cream' : 'teal', tone: -0.06, seg: 7, sides: 6, skin: (p, { t }) => maneW(t * 0.5) }); }
}

function tail(S) {
  const at = (u) => spline(TAIL, u);
  S.sweep('tail', { pts: TAIL, seg: 26, sides: 12, up: [0, 1, 0], width: (t) => 1.75 * (1 - 0.72 * t) + 0.1 + 0.12 * Math.abs(Math.sin(t * 30)), ao: 0.4, paint: ({ t, a, n }) => ({ m: 'steel', s: 0.62 + 0.24 * n[2] + 0.08 * Math.sin(a * 2) - 0.1 * t }), skin: (p, { t }) => tailW(t) });
  for (let i = 0; i < 6; i++) { const u = 0.1 + i * 0.13; const c = at(u); const d = unit(sub(at(u + 0.01), at(u - 0.01))); const r = 1.75 * (1 - 0.72 * u) + 0.2; S.sweep(`tail ring ${i}`, { pts: [-0.22, 0, 0.22].map((q) => add(c, mul(d, q))), seg: 2, sides: 12, up: [0, 1, 0], caps: false, ao: 0.2, width: (t) => r + 0.12 * Math.sin(Math.PI * t), paint: ({ t }) => ({ m: 'gold', s: 0.55 + 0.25 * Math.sin(Math.PI * t) }), skin: () => tailW(u) }); }
  // the plume: ribbons that leave the tail one after another and stream up beside it, the last ones curling out
  [[0.12, [3.0, 1.0, -2.6], [7.6, 1.2, -3.8], [11.6, 0.8, -2.4], 1.35, 0], [0.24, [4.2, 1.0, -1.8], [8.2, 1.2, -0.4], [10.4, 0.8, 3.2], 1.5, 1], [0.36, [4.2, 0.6, 0.2], [6.6, 0.6, 4.2], [8.2, 0.3, 8.8], 1.6, 0], [0.48, [2.8, 0.3, 2.6], [4.0, 0.1, 7.2], [7.4, 0.0, 10.2], 1.65, 1], [0.58, [0.8, 0.2, 4.0], [2.0, 0.0, 8.6], [6.4, 0.0, 10.8], 1.65, 0], [0.66, [-1.2, -0.3, 3.6], [-1.4, -0.4, 7.6], [0.8, -0.2, 11.0], 1.45, 1], [0.74, [0.9, -0.2, 3.0], [2.4, -0.3, 6.0], [6.2, -0.3, 7.2], 1.4, 0], [0.84, [-0.7, 0.2, 2.6], [-1.6, 0.2, 5.2], [-1.0, 0.1, 8.4], 1.15, 0]].forEach(([u, a, b, c, W, col], i) => {
    const r = at(u); const c2 = unit(sub(c, b));
    ribbon(S, `plume ${i}`, { pts: [r, add(r, a), add(r, b), add(r, c), add(add(r, c), add(mul(c2, 1.5), [0.9, 0, -0.3]))], out: [0.1, -0.95, 0.25], W: W * 1.25, T: 0.36, m: col ? 'cream' : 'teal', seg: 12, w0: 0.4, line: i % 2 === 1 || i === 2, skin: (p, { t }) => tailW(Math.min(0.98, u + 0.26 * t)) });
  });
}

function coat(S) {
  // coat-tails off the back of the hips
  for (const s of SIDES) { const k = side(s); [[2.6, 3.0, 12.8, 5.4, 5.0, 8.6, 7.6, 5.0, 3.6, 1.4, 'steel', 0.1], [1.6, 3.6, 12.4, 3.6, 6.2, 8.0, 4.8, 6.6, 3.0, 1.5, 'teal', 0], [3.4, 1.8, 13.2, 6.4, 3.0, 10.2, 9.4, 3.0, 6.4, 1.15, 'cream', 0]].forEach(([x, y, z, x1, y1, z1, x2, y2, z2, W, m, tone], i) => ribbon(S, `coat ${s}${i}`, { pts: [[k * x, y, z], [k * x1, y1, z1], [k * x2, y2, z2], [k * (x2 + 1.6), y2 + 0.3, z2 - 0.9]], out: [k * 0.6, 0.75, 0.3], W, T: 0.3, m, tone, seg: 9, w0: 0.6, line: i === 2, skin: (p, { t }) => { const w = ss(0.02, 0.4, t); return [['body', 1 - w], [`coat${s}`, w]]; } })); }
}

function halo(S) {
  const c = J.halo; const R = 6.3; const pts = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return add(c, [Math.sin(a) * R, 0.12 * Math.cos(a) * R, Math.cos(a) * R]); });
  S.sweep('halo', { pts, seg: 48, sides: 6, up: [0, 1, 0], caps: false, ao: 0, occludes: false, width: () => 0.24, paint: ({ side: x }) => ({ m: 'gold', s: 0.8 + 0.12 * x, glow: 0.3 }), skin: only('halo') });
  const p = add(c, [0, 0.12 * R, R]); for (const [i, r] of [[0, 1.0], [1, 0.72]]) gem(S, `pearl ${i}`, { at: add(p, [0, -0.12 - 0.12 * i, 0]), out: [0, -1, 0], w: r, h: r, t: 0.35 + 0.15 * i, m: i ? 'gem' : 'gold', glow: i ? 0.35 : 0.1, sides: 8, skin: only('halo') });
  for (const [i, r] of [[0, 1.0], [1, 0.72]]) gem(S, `pearl back ${i}`, { at: add(p, [0, 0.12 + 0.12 * i, 0]), out: [0, 1, 0], w: r, h: r, t: 0.35 + 0.15 * i, m: i ? 'gem' : 'gold', glow: i ? 0.35 : 0.1, sides: 8, skin: only('halo') });
}

export default { build, J };

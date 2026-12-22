// Alloylark (Steel / Flying, the first stage of Rivetalon): a stout little songbird in a knight's helm. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a round body of dark slate; a silver helm whose brow runs out into the beak and back into long blades, bright cyan eyes in the dark under it, a
// silver plate on each cheek; a breastplate of gold in five pieces that comes to a point, and a gold back piece with a collar; silver shoulders; wings of a few broad steel
// blades held up and half open, white at the tips, a small teal one under them; a fan of blades for a tail with two teal ones; round silver thighs, short dark legs, silver
// toes. The stance is the game's: facing -Y, on both feet.
//
// Shared with Rivetalon: `steelBlade` (a feather of folded steel), `wrapOn` + `quadPlate` (plates cut out round a body), RAMPS.
import { DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, pushMesh, sideOf, skinBy } from './lib/kit.mjs';
import { patch, skinOf } from './lib/skin.mjs';
import { buttonEyes, eyesOn, plateOf } from './grubolt.mjs';
import { ball, plateLeg, rivets } from './ironcarab.mjs';

export const RAMPS = {
  steel: [[0, '#151318'], [0.18, '#38343a'], [0.36, '#625c62'], [0.54, '#8e888a'], [0.72, '#bab3b0'], [0.88, '#e4deda'], [1, '#ffffff']],
  dark: [[0, '#0b0a10'], [0.22, '#1e1c26'], [0.45, '#34323e'], [0.66, '#4c4a58'], [0.85, '#6e6c7a'], [1, '#9a98a4']],
  gold: [[0, '#4e2204'], [0.2, '#92480a'], [0.42, '#cc7614'], [0.62, '#f2a228'], [0.8, '#ffca50'], [1, '#fff4c4']],
  teal: [[0, '#04343a'], [0.35, '#0c7a80'], [0.65, '#20bcb8'], [1, '#90f4e8']],
  eye: [[0, '#0a5a66'], [0.4, '#18b4c0'], [0.7, '#5ce8ec'], [1, '#e4ffff']],
  mouth: [[0, '#1c0c10'], [0.5, '#80343c'], [1, '#e08c88']],
  ink: [[0, '#07060a'], [1, '#262430']],
  white: [[0, '#d0d0dc'], [1, '#ffffff']],
};

/**
 * A feather of folded steel: a flat blade with a ridge down both faces, `root` to `tip`, W half wide, its face towards `face`, bent by `bow`. Every facet has one flat tone: one flank
 * light and one dark, a paler end from `pale` (0..1) on; `m` its ramp, `tone` lifts all of it.
 */
export function steelBlade(S, name, { root, tip, W, T = 0.24, bow = [0, 0, 0], face, skin, m = 'steel', tone = 0, seg = 5, pale = 0.68, full = 0.34, ao = 0.3, base = 0.42, sharp = 1.35, side = 1 }) {
  const mid = add(lerp3(root, tip, 0.5), bow); const pts = [root, mid, tip]; const ts = Array.from({ length: seg + 1 }, (_, i) => (i === seg - 1 ? Math.max(pale, 1 - 1.25 / seg) : i / seg)); const v = []; const F = [];
  const wide = (t) => W * (t < full ? mix(base, 1, ss(0, full, t)) : (1 - ((t - full) / (1 - full)) ** sharp) + 0.015);
  const ring = ts.map((t) => { const c = spline(pts, t); const d = unit(sub(spline(pts, Math.min(1, t + 0.01)), spline(pts, Math.max(0, t - 0.01)))); const n = across(face, d); const b = cross(d, n); const w = wide(t); const h = Math.min(T * W, w * 0.5) * (1 - 0.5 * t) + 0.015; const k = 0.12 * w; return [add(c, mul(b, w)), add(add(c, mul(n, h)), mul(b, k)), add(c, mul(b, -w)), add(add(c, mul(n, -h)), mul(b, k))]; });
  for (let i = 0; i < seg; i++) for (let j = 0; j < 4; j++) {
    const q = [ring[i][j], ring[i][(j + 1) % 4], ring[i + 1][(j + 1) % 4], ring[i + 1][j]]; let n = unit(cross(sub(q[2], q[0]), sub(q[3], q[1]))); const c = mul(q.reduce(add), 0.25); const axis = lerp3(spline(pts, ts[i]), spline(pts, ts[i + 1]), 0.5); if (dot(n, sub(c, axis)) < 0) n = mul(n, -1);
    const t = (ts[i] + ts[i + 1]) / 2; const lit = (j === 0 || j === 3 ? 1 : -1) * side; const s = 0.5 + 0.11 * lit + (t > pale ? 0.24 : 0.08 * t) - 0.16 * ss(0.24, 0, t) + tone + 0.05 * n[2]; const o = v.length; const sk = skin(c, t); for (const p of q) v.push({ p, n, m, s, ao, skin: sk }); F.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const from = S.M.idx.length; pushMesh(S, name, v, F, ao); S.M.keep.push([from, S.M.idx.length]);
}
/** Blades standing up the back of a head like shingles, the lower rows over the higher: `list` [[x, z, length], …], each on both sides, rooted in the skin `face` (skinOf). */
export function shingles(S, name, face, list, { W, skin, tone = 0, lean = 0.55, y1 = 9, depth = 0.7 }) {
  for (const [i, [x, z, L]] of list.entries()) for (const o of x ? [1, -1] : [1]) {
    let y = y1; while (face.d([o * x, y, z]) > 0.02 && y > -12) y -= 0.05; const p = [o * x, y, z]; const n = face.grad(p); const d = unit(add(across([o * 0.12 * x, 0, 1], n), mul(n, lean))); const r = add(p, mul(n, -depth));
    steelBlade(S, `${name} ${i}.${o}`, { root: r, tip: add(r, mul(d, L)), W, T: 0.3, bow: mul(n, 0.5), face: n, skin, seg: 4, side: o, tone: tone + (i % 2 ? -0.05 : 0.04), pale: 0.66, base: 0.7 });
  }
}
/** The skin of the field `f` seen from its upright axis at depth `y0`: (degrees from the front, height, how far out) => the point, put into the world by `place`. */
export const wrapOn = (f, y0 = 0, place = { p: (q) => q }) => (a, z, off = 0) => { const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; let lo = 0; let hi = 14; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (f.at(d[0] * m, y0 + d[1] * m, z) < 0) lo = m; else hi = m; } return place.p([d[0] * (lo + off), y0 + d[1] * (lo + off), z]); };
/** A plate laid round a body: `corners` [[degrees, z], …] top left, top right, bottom right, bottom left; it swells by `dome` in its middle. One broad light on it at `shine` [u, v, size]; `hem(u)` lets its lower edge down. */
export function quadPlate(S, name, wrap, corners, { m = 'gold', off = 0.35, dome = 0.3, th = 0.6, skin, s = 0.58, shine = null, y0 = 0, nu = 8, nv = 5, tilt = 0.16, paint = null, hem = () => 0 }) {
  const [a, b, c, d] = corners; const at = (u, v) => { const q = [0, 1].map((k) => mix(mix(a[k], b[k], u), mix(d[k], c[k], u), v)); return wrap(q[0], q[1] - hem(u) * v, off + dome * Math.sin(Math.PI * u) ** 0.6 * Math.sin(Math.PI * v) ** 0.6); };
  plateOf(S, name, at, { nu, nv, th, lip: 0.16, out: (p) => [p[0], p[1] - y0, 0.01], skin: () => skin, side: { m, s: 0.12 }, ao: 0.35, paint: (q) => paint?.(q) ?? ({ m, s: q.edge ? 0.78 : s + tilt * q.n[2] - 0.14 * q.v + (shine ? 0.42 * ss(shine[2], shine[2] * 0.6, Math.max(Math.abs(q.u - shine[0]), Math.abs(q.v - shine[1]))) : 0) }) });
}

// ---- Alloylark ----------------------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const HEAD = [[ell([6.2, 6.0, 5.8], [0, -3.6, 26.6]), 0], [ell([4.6, 3.2, 3.2], [0, -7.8, 24.8]), 1.8]];
const face = skinOf(HEAD);
export const EYES = eyesOn(face, 3.5, 26.6, { flat: 0.35, tilt: 6, k: 0.0 });
const WING = { arm: [[5.4, 0.6, 19.6], [8.4, 0.9, 22.2], [11.4, 1.2, 24.4]] };
/** The trunk is modelled upright and leaned forward: chest out over the feet, the back sloping down to a low tail. */
const LEAN = 28 * DEG; const BP = placeAt([0, 4.4, 12.7], [[1, 0, 0], [0, Math.cos(LEAN), Math.sin(LEAN)], [0, -Math.sin(LEAN), Math.cos(LEAN)]]); const B = ([x, y, z]) => BP.p([x, y - 0.8, z - 11]); const BODY = { p: B, n: BP.n, mirrored: false };
export const J = {
  body: [0, 4.6, 12.4], chest: B([0, 0, 15]), neck: [0, -1.0, 20.4], head: [0, -2.4, 22.4], jaw: [0, -7.4, 23.4], hip: lr([4.0, 4.6, 12.2]), knee: lr([5.2, 0.2, 8.6]), ankle: lr([5.2, 3.4, 2.4]),
  wing: lr([5.8, 0.7, 20.0]), wing2: lr([10.6, 1.1, 23.8]), crest: [0, -6.4, 31.0], tail: [0, 9.2, 9.8],
};
const headW = () => [['head', 1]]; const chestW = [['chest', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const f = body(S); harness(S, f); head(S); wings(S); tail(S); legs(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

function body(S) {
  const f = field([-9, -9, 3.4], [9, 10, 25], 0.24); f.add(ell([4.9, 4.8, 5.2], [0, 0.8, 11.0])); f.add(ell([6.9, 6.0, 5.4], [0, -0.6, 17.0]), 3.0); f.add(cone([0, -0.8, 19.6], [0, -1.2, 23.0], 5.0, 4.4), 2); f.add(cone([0, 1.4, 9.6], [0, 3.6, 5.4], 3.9, 1.7), 2.4);
  S.surface('body', f, { tris: 1500, place: BODY, crease: 1.0, ao: 0.45, error: 0.03, skin: skinBy([['body', ell([5, 6.4, 4.6], [0, 5.6, 11.4])], ['chest', ell([7, 6, 4.4], B([0, -0.6, 17.4]))], ['neck', ell([5, 5, 2.2], [0, -2.4, 21.6])], ['tail', ell([1.6, 1.8, 1.6], [0, 10.0, 9.0])]], 2.4), paint: (p, n, { cav }) => ({ m: 'dark', s: 0.56 - 0.5 * cav + 0.16 * n[2] + 0.12 * ss(0.5, 0.2, Math.abs(((p[2] - 0.12 * p[0] * p[0]) * 0.3) % 1 - 0.5)) * ss(12, 9, p[2]) }) });
  return f;
}

/** Gold: five pieces on the breast, three on the back. */
function harness(S, f) {
  const w = wrapOn(f, -0.4, BODY); const P = (nm, c, o = {}) => quadPlate(S, `gold ${nm}`, w, c, { skin: chestW, y0: -0.4, ...o });
  for (const o of [1, -1]) {
    const q = (l) => l.map(([a, z]) => [o * a, z]); P(`breast ${o}`, q([[1.4, 19.8], [52, 23.0], [57, 17.6], [1.4, 15.6]]), { shine: o > 0 ? null : [0.34, 0.42, 0.3], s: o > 0 ? 0.64 : 0.6 }); P(`rib ${o}`, q([[1.4, 15.0], [56, 17.0], [40, 13.0], [1.4, 10.8]]), { s: 0.5 }); P(`strap ${o}`, q([[55, 23.0], [84, 23.4], [84, 20.4], [60, 18.6]]), { s: 0.54, nu: 5 });
    rivets(S, `gold stud ${o}`, [[122, 17.6], [140, 14.6]].map(([a, z]) => { const p = w(o * a, z, 0.62); return { p, n: unit(sub(p, B([0, -0.4, z]))) }; }), 0.34, { m: 'gold', s: 0.3, skin: () => chestW });
  }
  P('collar', [[106, 23.2], [254, 23.2], [254, 20.2], [106, 20.2]], { s: 0.66, off: 0.6, nu: 14, shine: [0.5, 0.5, 0.2] }); P('back', [[110, 19.6], [250, 19.6], [244, 15.4], [116, 15.4]], { s: 0.58, nu: 22, shine: [0.5, 0.34, 0.17], hem: (u) => 2.6 * Math.max(ss(0.17, 0.06, Math.abs(u - 0.2)), ss(0.17, 0.06, Math.abs(u - 0.8))) - 0.5 * ss(0.14, 0.02, Math.abs(u - 0.5)) });
}

function head(S) {
  const f = field([-8, -13, 20], [8, 4.4, 34], 0.18); for (const [q, k] of HEAD) f.add(q, k); for (const s of SIDES) f.add(ell([2.3, 0.7, 2.5], add(EYES[s].at, mul(EYES[s].axes[1], 0.5)), EYES[s].axes), 0.6);
  S.surface('head', f, { tris: 1500, crease: 0.8, ao: 0.35, error: 0.02, whole: true, skin: headW, paint: (p, n, { cav }) => ({ m: 'dark', s: 0.5 - 0.6 * cav + 0.18 * n[2] }) });
  // the helm: over the crown, its brow falling to the beak
  const edge = (p) => 27.0 + 0.62 * Math.abs(p[0]) - 0.03 * p[0] * p[0] + 0.05 * (p[1] + 8); const helm = (p) => (p[1] > -1.4 ? Math.min((edge(p) - p[2]) * 0.8, Math.max(24.4 - p[2], -0.6 - p[1] - 0.4 * (28 - p[2]) * 0.2)) : (edge(p) - p[2]) * 0.8);
  patch(S, 'helm', f, [-7.4, -11, 23.6], [7.4, 4, 33.8], helm, { h: 0.22, th: 0.6, tris: 1500, m: 'steel', skin: headW, paint: (p, n, { cav, ridge }) => ({ m: 'steel', s: 0.62 - 0.5 * cav + 0.2 * n[2] + 0.2 * (ridge - 0.3) - 0.3 * ss(0.3, 0.06, Math.abs(Math.abs(p[0]) - 2.0 - 0.14 * (p[1] + 8))) * ss(28.4, 29.4, p[2]) }) });
  // the brow runs out over the beak like the peak of a cap
  const v = field([-6, -15.4, 24], [6, -5, 31], 0.16); for (const o of [1, -1]) v.add(cone([o * 4.6, -7.0, 29.4], [0, -13.6, 26.5], 0.6, 0.3), 0.5); v.add(cone([0, -8.0, 29.4], [0, -13.4, 26.7], 1.7, 0.45), 1.0); S.surface('peak', v, { tris: 480, crease: 0.5, ao: 0.25, whole: true, skin: headW, paint: (p, n, { cav, ridge }) => ({ m: 'steel', s: 0.66 - 0.5 * cav + 0.2 * n[2] + 0.2 * (ridge - 0.3) }) });
  // the beak: a silver wedge that runs on from the brow, a dark jaw under it
  const b = field([-3.4, -16, 21], [3.4, -6, 28.6], 0.13); b.add(cone([0, -8.2, 26.0], [0, -12.0, 24.6], 2.1, 1.2)); b.add(cone([0, -12.0, 24.6], [0, -14.6, 22.9], 1.2, 0.18), 0.5); b.sub({ d: (x, y, z) => z - 24.1 - 0.42 * (y + 11) * (y < -11 ? 1 : 0.1), lo: [-3.4, -16, 21], hi: [3.4, -6, 26] }, 0.12); b.sub(both(ell([0.2, 0.5, 0.2], [0.95, -11.4, 25.3])), 0.1);
  S.surface('beak', b, { tris: 480, crease: 0.5, ao: 0.2, whole: true, skin: headW, paint: (p, n, { cav }) => (n[2] < -0.5 ? { m: 'mouth', s: 0.3 } : { m: 'steel', s: 0.66 - 0.6 * cav + 0.24 * n[2] }) });
  const j = field([-3, -14, 20.6], [3, -5.4, 25], 0.13); j.add(cone([0, -7.6, 23.3], [0, -12.4, 22.8], 1.75, 0.4)); j.sub({ d: (x, y, z) => 23.7 - z, lo: [-3, -14, 23], hi: [3, -5, 25] }, 0.1); S.surface('jaw', j, { tris: 260, ao: 0.2, whole: true, skin: () => [['jaw', 1]], paint: (p, n) => (n[2] > 0.5 ? { m: 'mouth', s: 0.6 } : { m: 'steel', s: 0.4 + 0.16 * n[2] }) });
  const t = field([-2.4, -11, 21.4], [2.4, -5, 25.4], 0.16); t.add(ell([1.5, 2.2, 1.0], [0, -8.4, 23.8])); S.surface('throat', t, { tris: 120, ao: 0, whole: true, skin: () => [['head', 0.5], ['jaw', 0.5]], paint: () => ({ m: 'mouth', s: 0.2 }) });
  buttonEyes(S, f, EYES, [1.85, 2.0], { depth: 0.85, rim: { m: 'ink', s: 0.1 }, lash: 0.34, line: { m: 'steel', s: 0.86 }, lid: (x) => 1.25 + 0.22 * x, layers: [{ m: 'eye', s: (x, z) => 0.48 + 0.26 * ss(0.6, -1.6, z), glow: 0.3, at: [0, -0.05], r: [1.55, 1.7] }, { m: 'ink', s: 0.1, at: [-0.2, -0.05], r: [0.74, 1.05] }, { m: 'white', s: 1, glow: 0.3, at: [-0.5, 0.52], r: [0.5, 0.52], still: true }, { m: 'eye', s: 1, glow: 0.2, at: [0.45, -0.75], r: [0.26, 0.26], still: true }] });
  for (const s of SIDES) {
    const o = sideOf(s); // cheek plate, ear plate, and the brow blades
    const at = (x, z) => face.front(o * x, z, 0.1, -30); const c = at(4.7, 23.4); ball(S, `cheek ${s}`, add(c.p, mul(c.n, -0.3)), [1.7, 0.7, 1.3], { m: 'steel', s: 0.6, n: 10, rows: 7, B: frameOn(c.n), skin: headW });
    ball(S, `ear ${s}`, [o * 5.6, -1.4, 27.4], [1.0, 2.6, 2.0], { m: 'steel', s: 0.66, n: 12, rows: 8, skin: headW });
    steelBlade(S, `brow ${s}`, { root: [o * 1.5, -9.6, 28.0], tip: [o * 8.4, 8.8, 29.8], W: 1.9, T: 0.45, bow: [o * 1.5, 0.2, 3.2], face: unit([o * 0.8, -0.1, 0.8]), skin: () => [['crest', 0.55], ['head', 0.45]], base: 0.3, seg: 6, tone: 0.12, side: o });
    steelBlade(S, `tuft ${s}`, { root: [o * 4.2, -0.4, 29.4], tip: [o * 8.8, 6.6, 31.6], W: 1.4, T: 0.4, bow: [o * 0.5, 0, 0.6], face: unit([o * 0.7, -0.5, 0.7]), skin: headW, seg: 5, side: o, tone: -0.02 });
  }
  shingles(S, 'nape', face, [[0, 31.2, 6.4], [2.6, 30.6, 6.0], [1.4, 28.6, 6.0], [4.2, 28.4, 5.4], [0, 26.4, 5.6], [2.9, 26.2, 5.6], [1.5, 24.0, 5.0], [4.2, 24.2, 4.8]], { W: 1.75, skin: headW, tone: 0.06 });
  steelBlade(S, 'crest', { root: [0, -9.2, 29.6], tip: [0, 11.6, 34.2], W: 2.2, T: 0.5, bow: [0, -0.4, 4.4], face: unit([0.45, -0.2, 0.95]), skin: () => [['crest', 0.8], ['head', 0.2]], base: 0.4, seg: 6, tone: 0.08 });
}
const frameOn = (n) => { const x = across([1, 0, 0], n); return [x, n, cross(x, n)]; };

/** Few, broad blades: three great ones, coverts over their roots on both faces, a teal one below. */
function wings(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const face = unit([o * -0.42, -0.9, 0.16]); const A = (u) => X(spline(WING.arm, u)); const w = (u) => () => { const k = ss(0.4, 0.75, u); return [[`wing${s}`, 1 - k], [`wing2${s}`, k]]; };
    const put = (n, u, tip, W, o2 = {}) => steelBlade(S, `${n} ${s}`, { root: add(A(u), [0, o2.y ?? 0, 0]), tip: X(tip), W, bow: X([-0.6, 0.6, 0.9]), face, skin: w(u), seg: 6, side: o, ...o2 });
    put('flight 1', 1, [23.4, 5.2, 39.6], 2.9, { tone: 0.06 }); put('flight 2', 0.9, [26.0, 6.4, 31.6], 2.8, { y: 0.35 }); put('flight 3', 0.66, [23.2, 6.6, 24.0], 2.6, { y: 0.7, tone: 0.03 }); put('flight 4', 0.4, [18.6, 6.2, 18.2], 2.1, { y: 1.0, tone: -0.04 }); put('teal', 0.3, [15.6, 6.0, 14.8], 1.4, { y: 1.2, m: 'teal' });
    for (const y of [-1, 1]) for (const [i, [u, tip, W, tn]] of [[0.95, [16.8, 2.8, 32.8], 2.2, 0.12], [0.82, [18.0, 3.2, 28.0], 2.0, 0.02], [0.6, [16.4, 3.4, 23.2], 1.9, 0.08], [0.36, [13.8, 3.4, 18.8], 1.7, -0.02]].entries()) steelBlade(S, `covert ${s}.${y}.${i}`, { root: add(A(u), [0, y * 0.9, 0]), tip: add(X(tip), [0, y * 0.9, 0]), W, bow: [0, y * 0.4, 0.4], face: mul(face, y < 0 ? 1 : -1), skin: w(u), seg: 4, side: y < 0 ? o : -o, tone: tn, pale: 0.6 });
    // the shoulder: a round plate over a smaller one
    ball(S, `shoulder ${s}`, X([6.8, 0.2, 20.2]), [2.6, 3.1, 3.3], { m: 'steel', n: 14, rows: 9, skin: () => [['chest', 0.35], [`wing${s}`, 0.65]], col: (d) => ({ m: 'steel', s: 0.56 + 0.2 * d[2] + 0.34 * ss(0.86, 0.93, dot(d, unit([o * 0.25 - 0.3, -0.65, 0.65]))) }) });
    steelBlade(S, `arm ${s}`, { root: X([5.8, -1.2, 19.8]), tip: X([13.6, -0.4, 28.4]), W: 2.3, T: 0.6, bow: X([-0.5, -0.4, 0.8]), face, skin: w(0.25), seg: 5, base: 0.7, tone: 0.16, side: o });
  }
}

function tail(S) {
  const sk = () => [['tail', 1]]; for (const [i, [x, y, z, W, m, tn]] of [[0, 25.6, 9.0, 2.1, 'steel', 0.06], [4.6, 24.0, 8.4, 2.0, 'steel', 0], [8.0, 21.4, 8.0, 1.8, 'steel', 0.04], [2.6, 22.4, 5.4, 1.6, 'teal', 0], [6.2, 20.2, 4.8, 1.5, 'steel', -0.06]].entries()) for (const o of x ? [1, -1] : [1]) steelBlade(S, `tail ${i}.${o}`, { root: [o * (0.4 + 0.1 * x), 8.4, m === 'teal' || i === 4 ? 8.6 : 9.6], tip: [o * x, y, z], W, bow: [o * 0.3, 0, 1.0], face: unit([o * 0.05 * x, 0.1, 1]), skin: sk, m, tone: tn, side: o, seg: 5 });
  for (const o of [1, -1]) for (const [i, [x, y, z]] of [[1.5, 15.6, 11.6], [4.0, 14.2, 10.6]].entries()) steelBlade(S, `rump ${i}.${o}`, { root: [o * (0.5 + 0.3 * x), 7.4, 13.0], tip: [o * x, y, z], W: 1.7, T: 0.4, bow: [0, 0.4, 0.7], face: unit([o * 0.2, 0.3, 1]), skin: () => [['body', 0.5], ['tail', 0.5]], seg: 4, side: o, tone: 0.06 });
}

function legs(S) {
  for (const s of SIDES) {
    const o = sideOf(s); plateLeg(S, s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }, { m: 'dark', joint: 'dark', claw: 'steel', body: 'body', out: unit([o * 0.24, -1, 0]), thigh: [[0, 2.5], [0.55, 2.2], [1, 1.5]], shin: [[0, 1.45], [0.4, 1.1], [1, 1.15]], col: (t, x, top) => 0.5 + 0.2 * top, jr: 1.5, footR: 1.5, sole: 0.9, toes: [[-40, 4.6, 1.05], [0, 5.2, 1.1], [40, 4.6, 1.05], [180, 3.2, 0.85]], bend: 0.2, clawS: 0.62, sides: 10 });
    ball(S, `thigh plate ${s}`, add(J.hip[s], [o * 0.9, -1.4, -1.0]), [2.4, 3.5, 3.0], { m: 'steel', n: 14, rows: 9, skin: () => [['body', 0.3], [`leg${s}`, 0.7]], col: (d) => ({ m: 'steel', s: 0.5 + 0.2 * d[2] + 0.3 * ss(0.88, 0.94, dot(d, unit([o * 0.3 - 0.25, -0.75, 0.5]))) }) });
  }
}

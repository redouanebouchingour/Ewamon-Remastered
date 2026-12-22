// Rivetalon (Steel / Flying, what Alloylark grows into): a raptor in full plate. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a crown of steel blades raked back off a dark face, a fierce teal eye under a hard brow, a hooked golden beak; a golden breastplate in a V with a
// gorget; steel lames below it and round the hips; great wings held up, five long blades to a hand and two rows of shorter ones over them, white along the edges, the last
// ones teal, a golden rim round each shoulder; dark feathered thighs with steel knees, banded shanks, long steel talons; a long train of blades for a tail, some tipped teal.
// The stance is the game's: facing -Y, on both feet, a little crouched.
//
// Alloylark's own parts (sculpt/alloylark.mjs) grown up: the folded steel feathers, the plates cut round the body.
import { across, add, both, cone, cross, dot, ell, field, mix, mul, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, sideOf, skinBy } from './lib/kit.mjs';
import { patch, skinOf } from './lib/skin.mjs';
import { buttonEyes, eyesOn, horn } from './grubolt.mjs';
import { ball, plateLeg } from './ironcarab.mjs';
import { RAMPS as LARK, quadPlate, shingles, steelBlade, wrapOn } from './alloylark.mjs';

const RAMPS = {
  ...LARK,
  steel: [[0, '#141020'], [0.18, '#302b42'], [0.36, '#524c68'], [0.54, '#7e7894'], [0.72, '#aea9bf'], [0.88, '#dedae4'], [1, '#ffffff']],
  dark: [[0, '#0a0812'], [0.22, '#1b1828'], [0.45, '#2f2b40'], [0.66, '#48435c'], [0.85, '#6c6680'], [1, '#9a94aa']],
};
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const HEAD = [[ell([4.2, 4.5, 4.0], [0, -4.4, 30.4]), 0], [ell([3.1, 2.8, 2.6], [0, -7.4, 29.6]), 1.4], [cone([0.5, -8.5, 31.8], [4.0, -5.8, 33.0], 0.6, 0.7), 0.6], [cone([-0.5, -8.5, 31.8], [-4.0, -5.8, 33.0], 0.6, 0.7), 0.6]];
const face = skinOf(HEAD);
export const EYES = eyesOn(face, 2.75, 30.75, { flat: 0.7, tilt: 14, k: 0.12 });
const ARM = [[5.4, 0.4, 22.6], [9.4, 0.8, 26.4], [13.6, 1.2, 29.6]];
export const J = {
  body: [0, 0.8, 13.4], chest: [0, 0.2, 18.4], neck: [0, -1.2, 24.4], head: [0, -2.8, 27.6], jaw: [0, -7.0, 28.6], hip: lr([4.0, 1.2, 13.4]), knee: lr([5.8, -2.0, 8.8]), ankle: lr([5.8, 1.0, 3.0]),
  wing: lr([5.8, 0.5, 23.0]), wing2: lr([12.2, 1.1, 28.6]), crest: [0, -4.0, 33.4], tail: [0, 5.8, 13.2],
};
const headW = () => [['head', 1]]; const chestW = [['chest', 1]]; const bodyW = [['body', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(93); const jit = (a) => (R() * 2 - 1) * a;
  const f = body(S); armour(S, f); head(S); wings(S, jit); tail(S); legs(S, jit);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

function body(S) {
  const f = field([-9, -9, 6.6], [9, 10, 29], 0.24); f.add(ell([5.6, 5.4, 5.4], [0, 1.0, 14.0])); f.add(ell([6.6, 5.3, 5.2], [0, -0.8, 20.2]), 2.4); f.add(cone([0, -1.2, 23.4], [0, -3.2, 28.2], 4.0, 3.3), 2); f.add(cone([0, 3, 14], [0, 6.8, 13.4], 3.4, 2.0), 2);
  // plumage of dark steel: small scales lapping down it
  const lap = (x, y, z) => { const a = Math.atan2(x, -y) * 2.2; const v = z * 0.6 + 40; const r = Math.floor(v); return { t: v - r, q: Math.abs((((a + (r % 2) * 0.5) % 1) + 1) % 1 - 0.5) }; };
  S.surface('body', f, { tris: 1900, crease: 0.9, ao: 0.45, error: 0.03, skin: skinBy([['body', ell([6, 6, 5], [0, 1, 13.4])], ['chest', ell([7, 5, 4], [0, -0.8, 20.4])], ['neck', cone([0, -1.8, 25.4], [0, -3.0, 28], 3.6, 3.2)]], 2.4), paint: (p, n, { cav }) => { const s = lap(...p); return { m: 'dark', s: 0.5 - 0.5 * cav + 0.16 * n[2] + 0.18 * ss(0.5, 0.1, s.t + s.q * 0.8) }; } });
  return f;
}

/** The golden breastplate and gorget, steel lames below it, and the skirt round the hips. */
function armour(S, f) {
  const w = wrapOn(f, 0); const G = (nm, c, o = {}) => quadPlate(S, `gold ${nm}`, w, c, { skin: chestW, off: 0.4, ...o }); const steel = (nm, c, skin, o = {}) => quadPlate(S, `lame ${nm}`, w, c, { m: 'steel', skin, off: 0.45, s: 0.5, th: 0.8, ...o });
  for (const o of [1, -1]) {
    const q = (l) => l.map(([a, z]) => [o * a, z]);
    G(`breast ${o}`, q([[1.2, 22.4], [54, 25.0], [58, 20.2], [1.2, 18.4]]), { s: o > 0 ? 0.66 : 0.6, shine: o > 0 ? null : [0.3, 0.44, 0.28] }); G(`rib ${o}`, q([[1.2, 17.9], [57, 19.6], [44, 16.4], [1.2, 14.2]]), { s: 0.5 });
    G(`strap ${o}`, q([[56, 25.0], [96, 25.2], [96, 23.0], [60, 21.4]]), { s: 0.56, nu: 6 }); G(`gorget ${o}`, q([[1.2, 24.4], [70, 26.8], [70, 25.8], [1.2, 23.0]]), { s: 0.74, off: 0.55, dome: 0.1, nu: 9, nv: 2 });
    G(`back ${o}`, q([[104, 25.0], [179, 23.0], [179, 17.6], [118, 20.4]]), { s: 0.58, shine: o > 0 ? [0.8, 0.34, 0.2] : null });
    // lames: a V under the gold, then two rows round the hips, each over the next
    steel(`belly ${o}`, q([[1, 13.6], [46, 16.0], [48, 13.4], [1, 10.8]]), bodyW, { s: 0.52 }); steel(`side ${o}`, q([[46, 18.6], [104, 19.4], [100, 15.8], [48, 14.6]]), bodyW, { s: 0.58 });
    steel(`hip ${o}`, q([[42, 14.6], [108, 15.8], [106, 11.6], [52, 10.8]]), [['body', 0.7], [`leg${o > 0 ? 'L' : 'R'}`, 0.3]], { off: 1.1, s: 0.6 }); steel(`rump ${o}`, q([[106, 19.4], [179, 17.4], [179, 13.8], [108, 15.4]]), bodyW, { s: 0.62, off: 0.7 });
  }
}

function head(S) {
  const f = field([-6.4, -12, 24.6], [6.4, 2, 35.6], 0.15); for (const [q, k] of HEAD) f.add(q, k); for (const s of SIDES) f.add(ell([1.5, 0.5, 1.2], add(EYES[s].at, mul(EYES[s].axes[1], 0.35)), EYES[s].axes), 0.35);
  S.surface('head', f, { tris: 1700, crease: 0.6, ao: 0.35, error: 0.02, whole: true, skin: headW, paint: (p, n, { cav }) => ({ m: 'dark', s: 0.52 - 0.6 * cav + 0.18 * n[2] }) });
  const edge = (p) => 31.5 + 0.3 * Math.abs(p[0]) - 0.24 * (p[1] + 8); patch(S, 'brow', f, [-6, -11.6, 28.4], [6, 1.4, 35.4], (p) => (Math.min(34, Math.max(29.4, edge(p))) - p[2]) * 0.8, { h: 0.19, th: 0.5, tris: 1100, m: 'steel', skin: headW, paint: (p, n, { cav, ridge }) => ({ m: 'steel', s: 0.66 - 0.5 * cav + 0.2 * n[2] + 0.2 * (ridge - 0.3) }) });
  // the beak: gold, one taper to a hook, the jaw under it
  const b = field([-2.2, -14.6, 24.6], [2.2, -6.6, 31.6], 0.1); const arc = [[0, -7.6, 29.9, 1.05], [0, -9.6, 30.0, 0.95], [0, -11.1, 29.4, 0.78], [0, -12.1, 28.3, 0.5], [0, -12.5, 26.8, 0.05]]; for (let i = 0; i < 4; i++) b.add(cone(arc[i].slice(0, 3), arc[i + 1].slice(0, 3), arc[i][3], arc[i + 1][3]), 0.25); b.add(cone([0, -7.6, 29.0], [0, -11.2, 28.7], 0.9, 0.55), 0.3); b.sub({ d: (x, y, z) => Math.max(z - 28.3, -(y + 11.55)), lo: [-2.2, -12, 24.6], hi: [2.2, -6, 28.6] }, 0.12); b.sub(both(ell([0.12, 0.34, 0.13], [0.86, -9.4, 30.2])), 0.08);
  S.surface('beak', b, { tris: 620, crease: 0.4, ao: 0.2, whole: true, skin: headW, paint: (p, n, { cav }) => (n[2] < -0.5 && p[1] > -11.8 ? { m: 'mouth', s: 0.3 } : { m: 'gold', s: 0.6 - 0.6 * cav + 0.2 * n[2] - 0.56 * ss(29.8, 28.0, p[2] + 0.3 * (p[1] + 12)) }) });
  const j = field([-2, -12.2, 26.6], [2, -5.6, 29.4], 0.12); j.add(cone([0, -7.0, 28.0], [0, -11.2, 27.9], 1.05, 0.26)); j.sub({ d: (x, y, z) => 28.2 - z, lo: [-2, -12.2, 28], hi: [2, -5.6, 29.4] }, 0.08); S.surface('jaw', j, { tris: 220, ao: 0.2, whole: true, skin: () => [['jaw', 1]], paint: (p, n) => (n[2] > 0.5 ? { m: 'mouth', s: 0.6 } : { m: 'gold', s: 0.36 + 0.16 * n[2] }) });
  const t = field([-2, -10, 26.8], [2, -5, 29.8], 0.15); t.add(ell([0.95, 1.8, 0.7], [0, -7.8, 28.3])); S.surface('throat', t, { tris: 120, ao: 0, whole: true, skin: () => [['head', 0.5], ['jaw', 0.5]], paint: () => ({ m: 'mouth', s: 0.2 }) });
  buttonEyes(S, f, EYES, [1.6, 1.35], { depth: 0.75, rim: { m: 'ink', s: 0.1 }, lash: 0.24, line: { m: 'steel', s: 0.8 }, lid: (x) => 0.74 + 0.32 * x, layers: [{ m: 'eye', s: (x, z) => 0.5 + 0.24 * ss(0.4, -0.9, z), glow: 0.4, at: [0, -0.05], r: [1.4, 1.18] }, { m: 'ink', s: 0.08, at: [-0.22, -0.1], r: [0.44, 0.74] }, { m: 'white', s: 1, glow: 0.4, at: [-0.5, 0.3], r: [0.27, 0.25], still: true }] });
  // the crown: long blades off the brow, shorter ones behind and at the cheeks
  const C = [[0.0, -7.4, 33.4, 0, 0.55, 1, 9.6, 1.3, 1], [1.4, -7.8, 32.9, 0.22, 0.85, 0.85, 11.0, 1.35, 1], [2.7, -7.0, 32.3, 0.5, 1, 0.55, 10.4, 1.3, 1], [3.7, -5.8, 31.2, 0.75, 1, 0.22, 8.6, 1.2, 1], [1.2, -3.4, 33.8, 0.2, 0.9, 0.85, 8.4, 1.4, 0], [3.0, -2.6, 32.4, 0.6, 1, 0.45, 7.8, 1.4, 0], [3.8, -2.6, 30.0, 0.7, 1, 0.02, 7.0, 1.3, 0], [3.5, -3.2, 27.8, 0.6, 1, -0.35, 5.8, 1.2, 0]];
  shingles(S, 'nape', face, [[1.1, 33.0, 6.6], [0, 31.6, 6.6], [2.4, 31.4, 6.4], [1.2, 29.8, 6.2], [3.3, 29.6, 5.8], [0, 28.0, 5.8], [2.3, 27.8, 5.6]], { W: 1.45, skin: headW, tone: 0.06 });
  for (const [i, [x, y, z, dx, dy, dz, L, W, front]] of C.entries()) for (const o of x ? [1, -1] : [1]) { const d = unit([o * dx, dy, dz]); const r = [o * x, y, z]; const out = unit([o * (x * 0.24 + (x ? 0.1 : 0.6)), front ? -0.7 : 0.55, 0.75]); steelBlade(S, `crown ${i}.${o}`, { root: add(r, mul(d, -0.8)), tip: add(r, mul(d, L)), W, T: 0.42, bow: mul(out, 0.5), face: out, skin: front ? () => [['crest', 0.7], ['head', 0.3]] : headW, seg: 5, side: o, tone: front ? 0.12 : 0.02 - 0.05 * (i % 2), base: 0.5 }); }
}

/** Five long blades to a hand, two rows over them on both faces, teal at the armpit; a round steel shoulder in a golden rim. */
function wings(S, jit) {
  const TIPS = [[25.6, 5.4, 40.6], [28.8, 6.6, 34.4], [28.2, 7.4, 28.6], [25.4, 7.8, 23.8], [21.8, 7.6, 20.0], [18.0, 7.0, 17.4], [14.4, 6.2, 16.0]]; const U = [1, 0.92, 0.78, 0.6, 0.44, 0.3, 0.18];
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const face = unit([o * -0.4, -0.9, 0.18]); const A = (u) => X(spline(ARM, u)); const w = (u) => () => { const k = ss(0.5, 0.85, u); return [[`wing${s}`, 1 - k], [`wing2${s}`, k]]; };
    TIPS.forEach((tip, i) => steelBlade(S, `flight ${s}.${i}`, { root: add(A(U[i]), [0, 0.28 * i, 0]), tip: X(tip), W: [2.5, 2.5, 2.4, 2.2, 1.9, 1.6, 1.4][i], T: 0.2, bow: X([-1.0 + 0.2 * i, 0.7, 1.4 - 0.25 * i]), face, skin: w(U[i]), seg: 6, side: o, m: i > 4 ? 'teal' : 'steel', tone: i % 2 ? -0.05 : 0.04 }));
    for (const y of [-1, 1]) for (const [row, [n, len, W, off]] of [[6, 0.62, 1.8, 0.75], [6, 0.4, 1.6, 1.25]].entries()) for (let i = 0; i < n; i++) { const v = (i / (n - 1)) * (TIPS.length - 1.6); const a = Math.floor(v); const tip = X(TIPS[a].map((c, k) => mix(c, TIPS[Math.min(TIPS.length - 1, a + 1)][k], v - a))); const u = mix(U[a], U[Math.min(U.length - 1, a + 1)], v - a); const r = A(u); steelBlade(S, `covert ${s}.${y}.${row}.${i}`, { root: add(r, [0, y * off, 0]), tip: add(add(r, mul(sub(tip, r), len * (1 + jit(0.06)))), [0, y * off * 0.8, 0]), W, T: 0.24, bow: [0, y * 0.4, 0.5], face: mul(face, y < 0 ? 1 : -1), skin: w(u), seg: 4, side: y < 0 ? o : -o, tone: 0.02 + 0.06 * row + jit(0.05), pale: 0.62 }); }
    for (const y of [-1, 1]) steelBlade(S, `arm ${s}.${y}`, { root: X([5.6, y * 1.4, 22.4]), tip: add(X(ARM[2]), [o * 3.4, y * 0.9, 4.0]), W: 2.1, T: 0.6, bow: X([-0.8, y * 0.5, 1.2]), face: mul(face, -y), skin: w(0.35), seg: 5, base: 0.8, tone: 0.18, side: y < 0 ? o : -o });
    const sk = () => [['chest', 0.35], [`wing${s}`, 0.65]]; const chestOnly = () => chestW; const c = X([6.6, 0.1, 22.8]); const ax = unit([o * 1, -0.25, 0.35]); const x0 = across([0, -1, 0.2], ax); const z0 = cross(ax, x0);
    ball(S, `shoulder ${s}`, c, [2.6, 3.2, 3.4], { m: 'steel', n: 14, rows: 9, skin: sk, col: (d) => ({ m: 'steel', s: 0.56 + 0.2 * d[2] + 0.34 * ss(0.86, 0.93, dot(d, unit([o * 0.25 - 0.3, -0.65, 0.65]))) }) });
    horn(S, `rim ${s}`, { pts: Array.from({ length: 15 }, (_, i) => { const a = ((i - 1) / 12) * Math.PI * 2; return add(add(c, mul(ax, -1.5)), add(mul(x0, Math.cos(a) * 3.0), mul(z0, Math.sin(a) * 3.2))); }), R: () => 0.42, up: ax, seg: 28, sides: 6, m: 'gold', col: (t, _, top) => 0.6 + 0.2 * top, skin: chestOnly });
    steelBlade(S, `pauldron ${s}`, { root: X([4.6, -2.8, 24.6]), tip: X([10.4, -2.6, 20.6]), W: 1.9, T: 0.5, bow: X([0.9, -0.8, 1.0]), face: unit([o * 0.6, -0.8, 0.5]), skin: sk, seg: 4, side: o, base: 0.7, tone: 0.1 });
  }
}

/** The train: long blades fanned out behind and down, short ones over their roots. */
function tail(S) {
  const sk = () => [['tail', 1]];
  for (const [i, [x, y, z, W, m, tn]] of [[0, 25.4, 9.4, 1.9, 'steel', 0.06], [4.4, 24.6, 8.4, 1.9, 'steel', -0.02], [8.6, 22.6, 8.8, 1.8, 'steel', 0.05], [12.4, 19.4, 10.4, 1.7, 'steel', -0.02], [2.4, 21.8, 4.6, 1.5, 'teal', 0], [6.8, 20.2, 4.8, 1.5, 'steel', -0.06], [10.2, 17.4, 6.0, 1.4, 'teal', 0]].entries()) for (const o of x ? [1, -1] : [1]) steelBlade(S, `train ${i}.${o}`, { root: [o * (0.4 + 0.14 * x), 5.6, i > 3 ? 12.2 : 13.4], tip: [o * x, y, z], W, T: 0.22, bow: [o * 0.4, 0.3, 1.4], face: unit([o * 0.04 * x, -0.1, 1]), skin: sk, m, tone: tn, side: o, seg: 6 });
  for (const o of [1, -1]) for (const [i, [x, y, z]] of [[1.4, 13.8, 15.2], [4.2, 12.8, 14.2], [6.6, 10.6, 13.4]].entries()) steelBlade(S, `rump ${i}.${o}`, { root: [o * (0.5 + 0.36 * x), 4.6, 15.6], tip: [o * x, y, z], W: 1.6, T: 0.34, bow: [0, 0.6, 1.0], face: unit([o * 0.06 * x, 0, 1]), skin: () => [['body', 0.5], ['tail', 0.5]], seg: 4, side: o, tone: 0.06 });
}

function legs(S, jit) {
  for (const s of SIDES) {
    const o = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const leg = () => [[`leg${s}`, 1]]; const shin = () => [[`shin${s}`, 1]]; const foot = () => [[`foot${s}`, 1]];
    plateLeg(S, s, { hip: h, knee: k, ankle: a }, { m: 'dark', joint: 'dark', claw: 'steel', body: 'body', out: unit([o * 0.26, -1, 0]), thigh: [[0, 3.1], [0.5, 3.0], [1, 2.0]], shin: [[0, 1.7], [0.4, 1.25], [1, 1.35]], col: (t, x, top) => 0.46 + 0.2 * top, jr: 1.7, footR: 1.6, sole: 0.9, toes: [[-36, 6.0, 1.15], [0, 6.8, 1.25], [36, 6.0, 1.15], [180, 4.0, 0.95]], bend: 0.3, clawS: 0.6, sides: 11 });
    // feathers down the thigh, the outermost longest
    for (let i = 0; i < 9; i++) { const an = (i / 9) * Math.PI * 2 + 0.3; const out = [Math.cos(an), Math.sin(an), 0]; const r = add(add(mul(h, 0.45), mul(k, 0.55)), [out[0] * 2.0, out[1] * 2.0, 0.8]); const d = unit([out[0] * 0.4, out[1] * 0.4 + 0.12, -1]); steelBlade(S, `thigh ${s}.${i}`, { root: r, tip: add(r, mul(d, 4.6 + jit(0.6))), W: 1.25, T: 0.36, bow: mul(out, 0.5), face: across(out, d), skin: leg, seg: 3, m: 'dark', tone: 0.12, side: o }); }
    // steel knee, greave and band
    const front = unit([o * 0.26, -1, 0.2]); ball(S, `knee plate ${s}`, add(k, mul(front, 0.7)), [1.9, 1.7, 2.1], { m: 'steel', n: 12, rows: 8, skin: leg, col: (d) => ({ m: 'steel', s: 0.56 + 0.22 * d[2] + 0.28 * ss(0.86, 0.94, dot(d, unit([-0.3, -0.75, 0.55]))) }) });
    steelBlade(S, `greave ${s}`, { root: add(k, add(mul(front, 1.4), [0, 0, 0.9])), tip: add(a, add(mul(front, 1.4), [0, 0, -0.4])), W: 1.5, T: 0.5, bow: mul(front, 0.3), face: front, skin: shin, seg: 4, side: o, base: 0.85, tone: 0.12 });
    horn(S, `band ${s}`, { pts: Array.from({ length: 11 }, (_, i) => { const q = ((i - 1) / 8) * Math.PI * 2; return [a[0] + Math.cos(q) * 1.7, a[1] + Math.sin(q) * 1.7, a[2] + 0.9]; }), R: () => 0.62, up: [0, 0, 1], seg: 18, sides: 6, m: 'steel', col: (t, _, top) => 0.6 + 0.22 * top, skin: foot });
  }
}

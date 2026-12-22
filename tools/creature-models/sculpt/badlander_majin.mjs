// Badlander, Majin form: the outlaw beast gone to embers.
//
// From the sprite: a hunched black-furred bear of a badger under a battered hat with a red ring burnt into it; burning
// slanted eyes, a brown muzzle drawn back over clenched fangs, a glowing crack down the cheek; a red scarf whose knot
// streams away as two tongues of fire; a shaggy brown mantle over shoulders like a barn; two bandoliers crossed on the
// chest, glowing like coals between cream cartridges, meeting in a V on the back; blue-grey shirt in rags over the belt;
// black arms with red veins, spikes of fur off the elbows and forearms, long hooked claws; tan trousers, dark boots
// with spurs; a holster with a bone grip and a coil of rope, its ends alight, on the left hip; a torn khaki duster with
// grey patches down the back. The art crouches sideways; here it faces -Y, arms hanging, the hat pushed back so the
// eyes show from the game's camera.
import { DEG, across, add, both, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { pastBend } from './lib/parts.mjs';

const RAMPS = {
  fur: [[0, '#0b080a'], [0.2, '#1e1719'], [0.42, '#372c2d'], [0.62, '#51464a'], [0.83, '#7b7072'], [1, '#b0a6a2']],
  mantle: [[0, '#120907'], [0.2, '#2e1c14'], [0.45, '#543722'], [0.66, '#7a5230'], [0.87, '#a87a48'], [1, '#cfa670']],
  muzzle: [[0, '#1a1012'], [0.35, '#43312f'], [0.65, '#72564e'], [0.9, '#9c7b6e'], [1, '#c4a392']],
  tan: [[0, '#26160c'], [0.28, '#52371f'], [0.45, '#75512e'], [0.68, '#a47644'], [0.88, '#d0a168'], [1, '#efcc94']],
  leather: [[0, '#120b0b'], [0.25, '#2c2021'], [0.5, '#4c3831'], [0.78, '#7c5a42'], [1, '#b0865c']],
  blue: [[0, '#10151b'], [0.3, '#28343f'], [0.58, '#465866'], [0.85, '#748893'], [1, '#a8b8bc']],
  hat: [[0, '#140e08'], [0.25, '#322616'], [0.55, '#574428'], [0.82, '#7f673e'], [1, '#a88e5c']],
  grey: [[0, '#2a2a28'], [0.5, '#65655d'], [1, '#96968a']],
  bone: [[0, '#4c3a28'], [0.4, '#b0936e'], [0.75, '#e8dab8'], [1, '#fffaea']],
  ember: [[0, '#3a0508'], [0.25, '#7e1a22'], [0.45, '#c42822'], [0.62, '#f2481e'], [0.82, '#ff8e24'], [1, '#ffd860']],
  steel: [[0, '#1c1a1c'], [0.4, '#575356'], [0.75, '#9a9698'], [1, '#e4e0e0']],
  ink: [[0, '#060305'], [1, '#1c1012']],
};

const mir = (p) => [-p[0], p[1], p[2]];
const LR = (p) => ({ L: p, R: mir(p) });
const SIDES = [['L', 1], ['R', -1]];
const RIGHT = placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]);
const side = (m) => (m > 0 ? null : RIGHT);
export const J = {
  hip: LR([4.6, 0.8, 13.6]), knee: LR([6.7, -1.6, 8.6]), ankle: LR([7.1, 0.7, 3.2]),
  body: [0, 1.0, 14.6], chest: [0, 1.6, 20.4], head: [0, -2.4, 29.4],
  shoulder: LR([8.8, -0.4, 26.6]), elbow: LR([12.8, 0.8, 20.2]), wrist: LR([14.4, -3.0, 14.2]),
  cape1: [0, 4.6, 24.0], cape2: [0, 8.4, 15.6], capeL: [7.0, 5.0, 19.5], capeR: [-7.0, 5.0, 19.5],
  strip: LR([2.4, -3.4, 18.4]), rope: [8.8, 1.4, 14.2],
};
export const HEAD = { at: [0, -7.0, 31.0], pitch: 2, k: 1.16 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
J.jaw = headPlace.p([0, -0.4, -1.4]); J.eye = LR(headPlace.p([1.8, -3.15, 0.75]));
/** The burning tails of the scarf, off the knot behind its left ear. */
export const TAILS = [
  [[4.6, -1.4, 32.4], [6.2, 0.4, 34.6], [8.4, 2.4, 35.8], [10.8, 4.2, 37.6], [13.2, 5.6, 40.2]],
  [[4.8, -1.2, 31.8], [7.0, 0.8, 32.6], [9.8, 2.4, 32.8], [12.4, 3.8, 34.0], [14.8, 4.6, 36.2]],
];
J.fire = TAILS.map((T) => [T[0], spline(T, 0.4), spline(T, 0.72)]);
/** The paws' own frame [x, y, z], left: y out of the back of the hand, z the way the fingers point. */
export const PAW = (() => { const z = unit([0.02, -0.42, -1]); const y = across([0.82, -0.55, 0], z); return [cross(y, z), y, z]; })();
J.claw = LR(add(J.wrist.L, mul(PAW[2], 2.6)));

const one = (j) => () => [[j, 1]];
const torsoW = (p) => { const c = ss(16.4, 21.6, p[2]); return [['body', 1 - c], ['chest', c]]; };
const swap = (s, w) => (s === 'R' ? w.map(([j, x]) => [j.replace(/L$/, 'R'), x]) : w);
const W = (fn, s) => (p) => swap(s, fn(s === 'R' ? mir(p) : p));
const KN = J.knee.L; const HP = J.hip.L; const AN = J.ankle.L; const SH = J.shoulder.L; const EL = J.elbow.L; const WR = J.wrist.L;
const legW = (p) => { const t = dot(sub(p, HP), sub(KN, HP)) / dot(sub(KN, HP), sub(KN, HP)); const leg = ss(-0.2, 0.35, t); const mid = 0.5 * ss(1.4, 0, Math.abs(p[0])); const b = pastBend(p, KN, sub(KN, HP), sub(AN, KN), 1.8); return [['body', 1 - leg], ['legL', leg * (1 - b) * (1 - mid)], ['body', leg * (1 - b) * mid], ['shinL', leg * b]].reduce((a, [j, w]) => { const q = a.find((x) => x[0] === j); if (q) q[1] += w; else a.push([j, w]); return a; }, []); };
const armW = (p) => { const b = pastBend(p, EL, sub(EL, SH), sub(WR, EL), 1.6); return [['armL', 1 - b], ['foreL', b]]; };

// ---- pieces --------------------------------------------------------------------------------------------------------------

const drop = (f, q) => { let p = q; for (let k = 0; k < 10; k++) p = sub(p, mul(f.grad(...p, 0.4), Math.max(-0.8, Math.min(0.8, f.at(...p))))); return { p, n: f.grad(...p, 0.7) }; };
/** A tuft of coarse fur: a flat, pointed, slightly hooked blade, its tip and middle lighter. */
function tuft(S, name, { at, dir, out, L, w, m = 'mantle', tone = 0, seg = 4, hook = 0.25, skin }) {
  const d = unit(dir); const o = across(out, d); const p1 = add(at, add(mul(d, L * 0.4), mul(o, L * 0.1))); const p2 = add(at, add(mul(d, L * 0.76), mul(o, L * 0.02))); const p3 = add(at, add(mul(d, L), mul(o, L * hook * 0.5)));
  S.sweep(name, {
    pts: [add(at, mul(o, -0.45)), p1, p2, p3], seg, sides: 4, caps: false, up: (t, tan) => across(o, tan), round: 0.3, ao: 0.45, width: (t) => w * (t < 0.12 ? 0.9 : 1 - ((t - 0.12) / 0.88) ** 1.25) + 0.012, thick: (t, sa) => w * (sa > 0 ? 0.5 : 0.2) * (1 - 0.9 * t ** 1.4) + 0.01,
    paint: ({ t, top, side: x }) => ({ m, s: mix(0.3, 0.67, ss(0.02, 0.7, t)) + tone + (top > 0.2 ? 0.08 : -0.16 * Math.abs(x)) }), skin,
  });
}
/** Two or three tufts off one root, so the tips split. */
function shag(S, name, o, R, n = 2) {
  const b = unit(cross(unit(o.dir), unit(o.out)));
  for (let i = 0; i < n; i++) { const k = i === 0 ? 0 : i % 2 ? 1 : -1; tuft(S, `${name}.${i}`, { ...o, at: add(o.at, mul(b, k * o.w * 0.95)), dir: add(unit(o.dir), mul(b, k * (0.2 + 0.16 * R()))), L: o.L * (i ? 0.66 + 0.2 * R() : 1), w: o.w * (i ? 0.72 : 1), tone: (o.tone ?? 0) + (R() - 0.5) * 0.1 }); }
}
/** A red vein lying on a field. */
function vein(S, name, f, pts, w, skin, place = null, { m = 'ember', s = 0.52, glow = 0.45, n = 6, thick = 0.12, taper = true } = {}) {
  const on = Array.from({ length: n + 1 }, (_, i) => drop(f, spline(pts, i / n))); const P = place ? place.p : (p) => p; const N = place ? place.n : (v) => v;
  S.sweep(name, { pts: on.map((q) => P(add(q.p, mul(q.n, 0.05)))), seg: n, sides: 4, up: (t) => N(on[Math.round(t * n)].n), width: (t) => w * (taper ? 1.1 - 0.75 * t : 1), thick, ao: 0.05, caps: false, occludes: false, paint: () => ({ m, s, glow }), skin });
}
const loopOf = (c, x, y, Rx, Ry, N = 20) => { const a = (t) => ((t * (N + 2) - 1) / N) * 2 * Math.PI; return { pts: Array.from({ length: N + 3 }, (_, i) => { const g = ((i - 1) / N) * 2 * Math.PI; return add(c, add(mul(x, Rx * Math.cos(g)), mul(y, Ry * Math.sin(g)))); }), ease: (u) => (1 + u * N) / (N + 2), up: (t) => add(mul(x, Math.cos(a(t))), mul(y, Math.sin(a(t)))) }; };

export function build() {
  const S = sculpture(RAMPS); const R = rng(4177);
  const f = trunk(S);
  mantle(S, R, f); bandoliers(S, f); lower(S); boots(S); arms(S, R); belt(S); cape(S); head(S, R); hat(S); scarf(S);
  return S.finish({ aoGain: 0.8, lift: 0.14, cull: 0.004 });
}

function trunk(S) {
  const f = field([-11.6, -9, 12.4], [11.6, 9.4, 34.4], 0.3);
  f.add(ell([7.4, 5.6, 6.2], [0, -0.4, 24.0])); f.add(ell([7.8, 5.2, 4.8], [0, 1.6, 27.6]), 2.4); f.add(ell([5.4, 4.6, 4.6], [0, 0.4, 17.4]), 2.4);
  f.add(cone([0, 0.4, 29.4], [0, -4.4, 30.6], 4.0, 3.4), 1.8); f.add(both(ell([3.4, 3.4, 3.2], [7.6, 0.0, 27.4])), 1.4);
  S.surface('trunk', f, { tris: 900, error: 0.12, ao: 0.6, paint: (p, n, { cav }) => (p[1] < 0 && p[2] < 24 && Math.abs(p[0]) < 5.6 ? { m: 'fur', s: 0.4 - 0.4 * cav } : { m: 'mantle', s: 0.3 - 0.4 * cav + 0.1 * n[2] }), skin: torsoW });
  return f;
}

function mantle(S, R, f) {
  // rows of shag round the shoulders, the lowest first; the front ones part over the chest
  const rows = [[20.8, 15, 6.0, 1.2, 'mantle', -0.08], [23.6, 15, 6.2, 1.25, 'mantle', -0.02], [26.4, 15, 6.0, 1.25, 'mantle', 0.02], [29.0, 14, 5.4, 1.15, 'mantle', 0.05], [31.4, 10, 4.6, 1.0, 'fur', 0.06]];
  rows.forEach(([z, n, L, w, m, tone], r) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + (r % 2) * 0.5) / n) * 2 * Math.PI + (R() - 0.5) * 0.12; const x = Math.sin(a); const y = -Math.cos(a);
      if ((y < -0.55 && r > 2) || (y > 0.1 && r === 0)) continue;                                         // the head is there
      const q = drop(f, [x * 9.5, y * 7 + 0.4, z + (R() - 0.5) * 0.7]);
      const down = unit([x * 0.55 + q.n[0] * 0.25, y * 0.4 + q.n[1] * 0.25, -1]);
      const grey = r > 0 && r < 3 && R() > 0.72;
      shag(S, `mantle ${r}.${i}`, { at: q.p, dir: add(down, mul(q.n, y < -0.3 ? 0.0 : 0.16)), out: q.n, L: L * (0.85 + 0.35 * R()), w, m: grey ? 'grey' : m, tone: tone + (grey ? 0.05 : 0), skin: (p) => { const k = Math.max(0, ss(6.4, 9.6, Math.abs(q.p[0])) - 0.25); return [...torsoW(q.p).map(([j, v]) => [j, v * (1 - 0.6 * k)]), [`arm${q.p[0] > 0 ? 'L' : 'R'}`, 0.6 * k]]; } }, R, 3);
    }
  });
  // and over the nape, down between the straps
  [[0, 5.6, 32.4], [-2.4, 5.4, 32.0], [2.4, 5.4, 32.0], [-4.6, 4.6, 31.4], [4.6, 4.6, 31.4], [-1.2, 6.6, 30.0], [1.2, 6.6, 30.0], [-3.4, 6.2, 29.6], [3.4, 6.2, 29.6]].forEach((c, i) => { const q = drop(f, c); shag(S, `nape ${i}`, { at: q.p, dir: [c[0] * 0.05, 0.75, -0.8], out: add(q.n, [0, 0.2, 0.3]), L: 5.4, w: 0.95, m: i % 4 === 1 ? 'grey' : 'fur', tone: 0.04, skin: one('chest') }, R, 3); });
  // the scruff: from under the hat, over the neck and the scarf
  [[0, 0.6, 34], [2.2, 0.2, 33.8], [-2.2, 0.2, 33.8], [3.7, -0.8, 33], [-3.7, -0.8, 33], [0, 3.4, 33.0], [2.6, 2.8, 32.8], [-2.6, 2.8, 32.8]].forEach((c, i) => { const q = drop(f, c); shag(S, `scruff ${i}`, { at: q.p, dir: [c[0] * 0.14, 1, -0.5], out: add(q.n, [0, 0.3, 0.6]), L: i < 5 ? 5.4 : 4.6, w: 1.15, m: 'fur', tone: 0.04, skin: () => [['head', 0.6], ['chest', 0.4]] }, R, 3); });
  // spikes standing off the points of the shoulders
  for (const [s, m] of SIDES) [[8.6, -1.6, 29.2, 0.7, -0.35, 0.55], [9.6, 0.6, 28.8, 0.95, 0.1, 0.5], [8.6, 2.8, 29.2, 0.7, 0.6, 0.6], [10.2, -0.8, 27.0, 1, -0.2, 0.05], [10.2, 2.0, 27.0, 1, 0.45, 0.1]].forEach(([x, y, z, a, b, c], i) => { const q = drop(f, [x * m, y, z]); shag(S, `shoulder ${s}.${i}`, { at: q.p, dir: [a * m, b, c], out: [a * m * 0.2, -0.3, 1], L: 5.2 - 0.3 * i, w: 0.85, m: 'mantle', tone: 0.04, skin: () => [['chest', 0.5], [`arm${s}`, 0.5]] }, R, 3); });
}

function bandoliers(S, f) {
  // two straps over the fur, a rib of coals down the middle of each, cartridges across them; on the back they meet in a V
  const g = field(f.lo, f.hi, f.h); g.v.set(f.v.map((v) => v - 2.05));
  const A1 = [[7.4, -1.8, 30.6], [6.0, -5.2, 28.6], [3.0, -6.6, 25.4], [-0.6, -6.8, 21.8], [-4.2, -5.4, 18.2], [-5.6, -3.0, 16.2]];
  const A2 = [[-7.4, -1.8, 29.4], [-5.8, -5.2, 26.6], [-3.0, -6.6, 23.6], [0.6, -6.6, 20.8], [4.0, -5.2, 18.2], [5.6, -3.0, 16.4]];
  const B1 = [[7.2, -3.2, 30.0], [7.4, -1.6, 30.6], [6.8, 3.0, 30.0], [4.6, 6.2, 27.6], [2.2, 6.8, 24.6], [0.4, 6.4, 21.8]]; const B2 = [[-7.1, -3.2, 28.6], [-7.4, -1.6, 29.4], [-6.8, 3.0, 29.0], [-4.4, 6.2, 26.8], [-1.8, 6.8, 24.0], [0.2, 6.4, 21.4]];
  [[A1, 'a', 0, 16], [A2, 'b', -0.3, 16], [B1, 'c', 0, 12], [B2, 'd', -0.2, 12]].forEach(([P, n, sink, seg]) => {
    const on = Array.from({ length: seg + 1 }, (_, i) => drop(g, spline(P, i / seg))); const heat = (t) => 0.5 + 0.5 * Math.sin(t * 15 + P[1][0]);
    S.sweep(`strap ${n}`, { pts: on.map((q) => add(q.p, mul(q.n, 0.1 + sink))), seg, sides: 8, up: (t) => on[Math.round(t * seg)].n, round: 0.25, width: () => 1.3, thick: 0.34, ao: 0.3, caps: false, paint: ({ t, side: x, top }) => { const c = Math.abs(x) < 0.5 && top > 0; const coal = ss(-0.1, 0.35, Math.sin(t * (n < 'c' ? 40 : 24) + P[1][0])); return { m: 'ember', s: c ? 0.42 + (0.24 + 0.16 * heat(t)) * coal : 0.22 + 0.06 * heat(t), glow: c ? 0.3 * coal : 0 }; }, skin: torsoW });
    const count = n < 'c' ? 6 : 3;
    for (let i = 0; i < count; i++) { const u = (i + 0.7) / (count + 0.3); const k = Math.round(u * seg); const q = on[k]; const T = unit(sub(on[Math.min(seg, k + 1)].p, on[Math.max(0, k - 1)].p)); const x = cross(T, q.n); const c = add(q.p, mul(q.n, 0.36 + sink)); S.sweep(`cartridge ${n}.${i}`, { pts: [add(c, mul(x, -1.85)), add(c, add(mul(x, -0.6), mul(q.n, 0.22))), add(c, add(mul(x, 0.6), mul(q.n, 0.22))), add(c, mul(x, 1.85))], seg: 3, sides: 5, up: q.n, width: (t) => 0.36 * Math.min(1, 6 * Math.min(t + 0.07, 1.07 - t)), ao: 0.25, paint: ({ top, t }) => ({ m: 'bone', s: 0.56 + 0.24 * top + 0.08 * Math.sin(t * 9) }), skin: () => torsoW(q.p) }); }
  });
}

function lower(S) {
  const f = field([-12, -7, 4.8], [12, 7, 18], 0.27);
  f.add(ell([5.6, 4.6, 3.2], [0, 0.7, 14.2]));
  for (const [, m] of SIDES) {
    const h = [HP[0] * m, HP[1], HP[2]]; const k = [KN[0] * m, KN[1], KN[2]]; const a = [AN[0] * m, AN[1], AN[2]];
    f.add(cone(h, k, 4.2, 3.7), 1.2); f.add(cone(k, add(a, [0, -0.2, 3.6]), 3.6, 3.1), 0.8); f.add(ell([3.7, 3.6, 1.5], add(a, [0, -0.3, 4.4])), 0.5);
    f.warp([m > 0 ? 0.4 : -12, -7, 4.8], [m > 0 ? 12 : -0.4, 7, 16], (x, y, z) => { const g = Math.atan2(y - a[1], (x - a[0]) * m); const roll = Math.sin(z * 2.3 + 0.8 * Math.sin(g * 2) + g * 0.5) * ss(9.4, 7.0, z) * ss(5.4, 6.6, z); const q = [(x - k[0]) * m, y - k[1], z - k[2]]; const fan = Math.sin(Math.atan2(q[2] - 1, q[1] + q[0] * 0.5 + 5) * 13 + q[0] * 0.4) * ss(7, 3, len(q)) * ss(-1.5, 2.5, y - k[1] + 1); const cr = [x * m, y + 1.5, z - 13]; return 0.34 * roll + 0.3 * fan + 0.24 * Math.sin(Math.atan2(cr[2], cr[0]) * 8 + 0.6) * ss(8, 4, len(cr)) * ss(0.8, 2.4, len(cr)) * ss(0, -3, y); });
  }
  S.surface('trousers', f, { tris: 1850, crease: 1.1, ao: 0.6, paint: (p, n, { cav, ridge }) => ({ m: 'tan', s: 0.6 - 1.1 * cav + 0.55 * (ridge - 0.25) + 0.14 * ss(0, -0.9, n[1]) * ss(6, 10, p[2]) - 0.1 * ss(7.5, 5.6, p[2]) - 0.16 * ss(-0.1, 0.9, n[1]) }), skin: (p) => W(legW, p[0] >= 0 ? 'L' : 'R')(p) });
}

function boots(S) {
  const f = field([-4.4, -7.8, -0.4], [4.4, 5, 8.6], 0.21);
  f.add(cone([0, 0.5, 7.4], [0, 0.4, 2.6], 2.95, 2.5)); f.add(ell([2.6, 2.6, 1.9], [0, 0.9, 1.9]), 0.8); f.add(cone([0, -0.6, 2.2], [0, -4.4, 1.55], 2.3, 1.95), 0.9); f.add(ell([2.05, 1.7, 1.25], [0, -5.0, 1.5]), 0.4);
  f.add({ lo: [-3.8, -3.2, 3.6], hi: [3.8, 4.4, 5.2], d: (x, y, z) => { const r = Math.hypot(x, y - 0.45); return Math.hypot(Math.max(0, Math.abs(r - 2.75) - 0.2), Math.max(0, Math.abs(z - 4.35 - 0.12 * y) - 0.42)) - 0.12; } }, 0.05);   // the strap round the ankle
  f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.1); f.sub({ lo: [-4, -8, 0.4], hi: [4, 5, 1.1], d: (x, y, z) => Math.abs(z - 0.72) - 0.05 }, 0.12);   // the welt of the sole
  for (const [s, m] of SIDES) {
    const a = 14 * DEG * m; const place = placeAt([AN[0] * m, 0.3, 0], [[m * Math.cos(a), m * Math.sin(a), 0], [-Math.sin(a) * -1, -Math.cos(a) * -1, 0], [0, 0, 1]]);
    const sk = (p) => { const k = ss(5.4, 3.2, p[2]); return [[`shin${s}`, 1 - k], [`foot${s}`, k]]; };
    S.surface(`boot ${s}`, f, { place, tris: 620, crease: 0.8, ao: 0.5, paint: (p, n, { cav, ridge }) => ({ m: 'leather', s: (Math.abs(p[2] - 4.35 - 0.12 * p[1]) < 0.5 ? 0.68 : p[2] < 0.7 ? 0.24 : 0.5) - 0.8 * cav + 0.4 * (ridge - 0.2) + 0.16 * n[2] }), skin: sk });
    const P = (p) => place.p(p); const c = P([0, 4.6, 3.2]); const x = [m, 0, 0];
    S.sweep(`spur ${s}`, { pts: [P([0, 2.6, 3.4]), P([0, 3.7, 3.4]), c], seg: 3, sides: 5, up: x, width: () => 0.28, ao: 0.3, paint: ({ a: g }) => ({ m: 'steel', s: 0.5 + 0.2 * Math.sin(g) }), skin: one(`foot${s}`) });
    for (let i = 0; i < 5; i++) { const g = (i / 5) * 2 * Math.PI + 0.3; const d = [0, Math.cos(g), Math.sin(g)]; S.sweep(`rowel ${s}.${i}`, { pts: [add(c, mul(d, -0.1)), add(c, mul(d, 0.6)), add(c, mul(d, 1.25))], seg: 2, sides: 4, up: x, width: (t) => 0.42 * (1 - t) + 0.02, ao: 0.2, caps: false, paint: ({ t }) => ({ m: 'steel', s: 0.5 + 0.35 * t }), skin: one(`foot${s}`) }); }
  }
}

function arms(S, R) {
  const up = (u, o) => add(lerp3(SH, EL, u), o); const fo = (u, o) => add(lerp3(EL, WR, u), o);
  const f = field([4.6, -7.2, 11.6], [18.6, 5.4, 30.6], 0.24);
  f.add(ell([3.3, 3.2, 3.4], SH)); f.add(cone(SH, EL, 2.9, 2.4), 0.6); f.add(ell([2.6, 2.5, 3.2], up(0.45, [0.2, -0.7, 0])), 0.5);
  f.add(cone(EL, WR, 2.7, 1.9), 0.6); f.add(ell([2.9, 2.9, 3.4], fo(0.3, [0.3, 0, 0])), 0.7);
  const seam = 0.72;   // the sleeve ends in rags above the elbow
  const hand = field([-3.4, -3.8, -1.6], [3.6, 2.4, 8.2], 0.16);
  hand.add(cone([0, 0, -0.8], [0, 0, 0.8], 1.25, 1.4)); hand.add(rbox([1.6, 0.85, 1.3], [0, 0, 1.6], 0.75), 0.6);
  const F = [[[1.3, -0.2, 0.9], [2.4, -0.7, 2.0], [2.6, -1.5, 3.1], [2.1, -2.7, 3.9]], [[1.15, 0.05, 2.4], [1.75, 0.35, 4.0], [1.9, -0.3, 5.4], [1.6, -2.1, 6.7]], [[0.0, 0.1, 2.6], [0.05, 0.5, 4.3], [0.0, -0.2, 5.9], [-0.1, -2.1, 7.3]], [[-1.15, 0.05, 2.4], [-1.7, 0.35, 3.9], [-1.85, -0.3, 5.2], [-1.7, -2.0, 6.4]]];
  for (const q of F) { const r = [0.78, 0.7, 0.58, 0.05]; for (let j = 0; j < 3; j++) hand.add(cone(q[j], q[j + 1], r[j], r[j + 1]), j ? 0.1 : 0.3); }
  for (const [s, m] of SIDES) {
    const sk = W(armW, s); const X = (p) => (m > 0 ? p : mir(p));
    S.surface(`arm ${s}`, f, { place: side(m), tris: 950, crease: 0.9, ao: 0.5, skin: sk, paint: (p, n, { cav, ridge }) => { const u = dot(sub(p, SH), sub(EL, SH)) / dot(sub(EL, SH), sub(EL, SH)); const rag = seam + 0.1 * Math.sin(Math.atan2(p[1] - 0.2, p[0] - 11) * 5); return u < rag && p[2] > 19.4 ? { m: 'blue', s: 0.5 - 0.8 * cav + 0.4 * (ridge - 0.2) + 0.14 * n[2] + 0.06 * Math.sin(p[2] * 2.2 + p[0]) } : { m: 'fur', s: 0.44 - 0.6 * cav + 0.3 * ridge + 0.1 * n[2] }; } });
    // spikes of fur, back and up off the elbow and the outside of the forearm
    [[-0.1, 1.6, 1.8, 0.45, 0.7, 0.75, 5.0], [0.02, 2.4, 0.2, 0.95, 0.35, 0.8, 5.0], [0.12, 1.2, 2.4, 0.3, 1, 0.55, 4.6], [0.26, 2.5, 1.0, 0.95, 0.5, 0.6, 4.4], [0.34, 2.4, -1.0, 1, -0.05, 0.5, 4.0], [0.46, 1.4, 1.9, 0.5, 1, 0.4, 3.8], [0.56, 2.2, 0.2, 1, 0.3, 0.35, 3.4], [0.72, 1.4, 1.0, 0.7, 0.7, 0.1, 2.8], [0.2, -1.8, 1.6, -0.45, 0.9, 0.4, 3.4]].forEach(([u, x, y, a, b, c, L], i) => shag(S, `forearm ${s}.${i}`, { at: X(fo(u, [x * 0.85, y * 0.85, 0])), dir: X([a, b, c]), out: X([0.5, -1, 0.3]), L: L * 1.25, w: 0.68, m: 'fur', tone: 0.0, hook: 0.1, skin: one(`fore${s}`) }, R, 3));
    // the veins
    const v = (n, pts, w) => vein(S, `vein ${s}.${n}`, f, pts, w, sk, side(m));
    v(0, [up(0.2, [1.6, -2.8, 0]), up(0.45, [2.2, -2.4, 0]), up(0.75, [1.6, -2.4, 0])], 0.24); v(1, [fo(-0.1, [0.6, -2.8, 0]), fo(0.25, [1.4, -2.8, 0]), fo(0.5, [0.6, -2.7, 0]), fo(0.8, [1.0, -2.0, 0])], 0.26); v(2, [fo(0.25, [1.4, -2.8, 0]), fo(0.2, [2.6, -1.2, 0]), fo(0.05, [2.9, 0.4, 0])], 0.2); v(3, [fo(0.5, [0.6, -2.7, 0]), fo(0.62, [-0.8, -2.2, 0]), fo(0.85, [-1.2, -1.6, 0])], 0.2); v(4, [fo(0.36, [1.0, -2.8, 0]), fo(0.55, [2.0, -1.8, 0]), fo(0.8, [2.0, -0.6, 0])], 0.18);
    // the paw
    const PX = [PAW[0], PAW[1], PAW[2]].map((q) => X(q)); const place = placeAt(J.wrist[s], dot(PX[0], [-m, 0, 0]) > 0 ? PX : [mul(PX[0], -1), PX[1], PX[2]], 1.18);
    S.surface(`paw ${s}`, hand, {
      place, tris: 740, crease: 0.6, error: 0.03, ao: 0.4,
      paint: (p, n, { cav, ridge }) => { const c = F.some((q) => cone(q[2], q[3], 0.62, 0.1).d(...p) < 0.12 && dot(sub(p, q[2]), sub(q[3], q[2])) > 0.1); return c ? { m: 'steel', s: 0.3 + 0.28 * n[1] + 0.2 * ridge } : { m: 'fur', s: 0.5 - 0.8 * cav + 0.3 * (ridge - 0.1) + 0.14 * n[1] }; },
      skin: (p) => { const u = dot(sub(p, J.wrist[s]), X(PAW[2])); const h = ss(-0.9, 0.6, u); const c = ss(1.9, 3.6, u); return [[`fore${s}`, 1 - h], [`hand${s}`, h * (1 - c)], [`claw${s}`, h * c]]; },
    });
  }
}

function belt(S) {
  const b = one('body'); const c = [0, 0.7, 15.2];
  S.sweep('belt', { pts: [[0, 0.7, 14.2], [0, 0.7, 15.2], [0, 0.7, 16.2]], seg: 3, sides: 26, up: [0, -1, 0], width: () => 5.95, thick: () => 4.95, ao: 0.6, caps: false, paint: ({ t }) => ({ m: 'leather', s: 0.62 - 0.3 * Math.abs(2 * t - 1) }), skin: b });
  const q = field([-2.4, -6, 13], [2.4, -3, 17.4], 0.15); const fr = (x, z) => Math.max(Math.abs(x) - 1.55, Math.abs(z - c[2]) - 1.25);
  q.add({ lo: [-1.9, -5, 13.5], hi: [1.9, -3.9, 16.9], d: (x, y, z) => Math.max(Math.abs(fr(x, z) + 0.22) - 0.26, Math.abs(y + 4.5) - 0.28) }); q.add(cone([-1.3, -4.6, 15.2], [0.8, -4.7, 15.2], 0.16), 0.05);
  S.surface('buckle', q, { tris: 260, whole: true, crease: 0.4, ao: 0.3, paint: (p, n, { ridge }) => ({ m: 'bone', s: 0.5 + 0.4 * (ridge - 0.1) + 0.12 * n[2] }), skin: b });
  // the shirt in rags, parted over the buckle and falling either side; a few behind
  for (const [s, m] of SIDES) [[0.8, -4.9, 19.0, 3.6, -5.8, 13.2, 1.25], [2.0, -4.9, 19.4, 6.0, -5.4, 11.4, 1.45], [3.6, -4.2, 19.0, 8.0, -4.0, 11.6, 1.4], [5.0, -2.4, 18.4, 9.0, -1.6, 12.4, 1.35]].forEach(([x0, y0, z0, x1, y1, z1, w], i) => {
    const X = (p) => [p[0] * m, p[1], p[2]]; const a = [x0, y0, z0]; const e = [x1, y1, z1];
    S.sweep(`rag ${s}.${i}`, { pts: [a, add(lerp3(a, e, 0.4), [0.2, -0.5, 0.5]), add(lerp3(a, e, 0.75), [0.2, -0.4, 0.3]), e].map(X), seg: 8, sides: 6, up: X([0.35 + 0.2 * i, -1, 0.35]), round: 0.4, width: (t) => w * (t < 0.6 ? mix(0.5, 1, t / 0.6) : 1 - 0.95 * ((t - 0.6) / 0.4) ** 1.3), thick: 0.3, ao: 0.45, caps: false, paint: ({ t, side: x, top }) => ({ m: 'blue', s: 0.46 + 0.2 * t + 0.14 * Math.sin(x * 5 + t * 7 + i) - (top < -0.2 ? 0.2 : 0) }), skin: (p, { t }) => { const k = ss(0.15, 0.7, t); return [['body', 1 - k], [`strip${s}`, k]]; } });
  });
  // the holster on its left hip, a bone grip out of it; and the coil of rope, its ends alight
  const h = field([5, -5.4, 5.4], [11.6, 2.4, 18.4], 0.2);
  h.add(cone([7.7, -2.4, 14.4], [8.9, -3.0, 9.2], 1.55, 1.0)); h.add(rbox([1.55, 1.15, 1.0], [7.6, -2.3, 14.6], 0.45), 0.3); h.sub(cone([7.6, -2.3, 16.8], [7.8, -2.4, 14.8], 1.0, 0.8), 0.1);
  S.surface('holster', h, { tris: 330, crease: 0.7, ao: 0.45, paint: (p, n, { cav, ridge }) => ({ m: 'tan', s: 0.52 - 0.8 * cav + 0.5 * (ridge - 0.2) - (p[2] > 13.7 ? -0.12 : 0) }), skin: one('body') });
  S.sweep('grip', { pts: [[7.7, -2.4, 14.6], [7.7, -2.2, 16.4], [8.2, -1.8, 17.8], [9.4, -1.4, 18.4]], seg: 7, sides: 7, up: [1, 0, 0], width: (t) => 0.75 + 0.25 * t, thick: 0.62, ao: 0.3, paint: ({ t, a }) => ({ m: 'bone', s: 0.6 + 0.2 * Math.sin(a) + 0.08 * Math.sin(t * 12) }), skin: one('body') });
  const rope = ({ t, a }) => ({ m: 'tan', s: 0.6 + 0.22 * Math.sin(t * 110 + a * 2) });
  [[9.4, 1.5, 11.4, 1.7, 3.3, 0.1], [9.8, 2.1, 10.9, 1.9, 3.7, 0.35], [9.6, 2.7, 11.2, 1.6, 3.2, 0.6]].forEach(([x, y, z, rx, rz, tilt], i) => { const X = unit([Math.cos(tilt) * 0.5, Math.cos(tilt), 0.1]); S.sweep(`rope ${i}`, { ...loopOf([x, y, z], X, [0.12, 0, 1], rx, rz), seg: 18, sides: 4, width: () => 0.36, ao: 0.35, caps: false, paint: rope, skin: one('rope') }); });
  [[[9.9, 2.4, 8.0], [11.0, 2.6, 6.8], [11.6, 2.4, 5.8]], [[10.4, 3.4, 9.4], [12.0, 3.8, 9.4], [12.8, 3.9, 10.6]]].forEach((p, i) => { S.sweep(`rope end ${i}`, { pts: p, seg: 5, sides: 5, up: [1, 0, 0], width: () => 0.32, ao: 0.3, paint: rope, skin: one('rope') }); const e = p[2]; S.sweep(`rope fire ${i}`, { pts: [add(e, [-0.1, 0, i ? -0.3 : 0.5]), add(e, [0.1, 0, i ? 0.7 : -0.6]), add(e, [0.7, 0.1, i ? 1.9 : 0.4]), add(e, [0.5, 0.1, i ? 3.0 : 2.0])], seg: 7, sides: 6, up: [0, -1, 0], width: (t) => 0.75 * Math.sin(Math.PI * (0.2 + 0.79 * t)), thick: (t) => 0.5 * Math.sin(Math.PI * (0.2 + 0.79 * t)), ao: 0, caps: false, paint: ({ t, side: x }) => ({ m: 'ember', s: 0.92 - 0.4 * t - 0.15 * Math.abs(x), glow: 0.35 }), skin: one('rope') }); });
}

function cape(S) {
  // the duster: a flaring shell round the back, folded, torn along the hem
  const f = field([-15.4, -1.4, 3.6], [15.4, 14.4, 27], 0.29);
  const hem = (a) => 6.0 + 3.6 * Math.abs(a) ** 1.8 + 1.5 * Math.sin(a * 5.3 + 0.7) + 1.1 * Math.sin(a * 11.7 + 2) + 0.7 * Math.sin(a * 23 + 1);
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => {
    const a = Math.atan2(x, y + 1.2); const t = Math.min(1, Math.max(0, (25.5 - z) / 19)); const r = Math.hypot(x, y + 1.2);
    const Q = mix(8.6, 12.2, t ** 1.1) + (0.12 + 0.72 * t) * Math.sin(a * 8.2 + 0.6 * Math.sin(z * 0.4)) + 0.25 * t * Math.sin(a * 17 + 1);
    const holes = Math.min(Math.hypot((x - 9.6) / 0.55, (z - 12.2) / 1.5), Math.hypot((x + 7.4) / 0.5, (z - 9.6) / 1.4)) - 1;
    return Math.max(Math.abs(r - Q) * 0.9 - 0.24, (hem(a) - z) * 0.55, (Math.abs(a) - 1.62) * r * 0.9, z - 25.6, -holes * 0.5);
  } });
  const patch = (p) => { const u = p[0]; const z = p[2]; return p[1] > 0 && ((Math.abs(u + 3.4) < 2.4 && Math.abs(z - 14.2) < 2.6) || (Math.abs(u - 6.4) < 1.9 && Math.abs(z - 17.0) < 1.8)); };
  S.surface('duster', f, {
    tris: 1900, crease: 1.0, ao: 0.6, colour: 1.0, error: 0.08, occludes: true, whole: true,
    paint: (p, n, { cav, ridge }) => { const inn = n[0] * p[0] + n[1] * (p[1] + 1.2) < 0; const s = 0.36 - 0.9 * cav + 0.8 * (ridge - 0.45) + 0.1 * ss(22, 10, p[2]) + 0.13 * Math.sin(Math.atan2(p[0], p[1] + 1.2) * 16.4); return patch(p) && !inn ? { m: 'grey', s: s + 0.14 } : { m: 'tan', s: inn ? s - 0.2 : s }; },
    skin: (p) => { const a = ss(24.4, 18.5, p[2]); const b = ss(17.6, 9.5, p[2]); const sd = ss(3.5, 8.5, Math.abs(p[0])); const j = p[0] > 0 ? 'capeL' : 'capeR'; return [['chest', 1 - a], ['cape1', a * (1 - b) * (1 - sd)], ['cape2', a * b * (1 - sd)], [j, a * sd]]; },
  });
}

/** The eye's own axes: its outer corner raised. */
function eyeB() { const x = unit([0.84, 0.36, 0.42]); const y = across([0.38, -0.92, 0], x); return [x, y, cross(x, y)]; }
const EYE = [1.82, -3.3, 0.72];

function head(S, R) {
  const M = both; const at = { place: headPlace, whole: true, skin: one('head') };
  const f = field([-5, -8.6, -4], [5, 4.6, 5], 0.14);
  f.add(ell([3.5, 3.5, 3.1], [0, 0.5, 0.6])); f.add(cone([0, -1.4, -0.35], [0, -5.4, -0.95], 2.35, 1.45), 1.1); f.add(ell([1.65, 1.25, 1.0], [0, -5.7, -0.85]), 0.6);
  f.add(cone([0, -2.2, 1.2], [0, -6.0, 0.05], 0.75, 0.6), 0.8); f.add(M(cone([1.0, -5.9, -1.15], [2.9, -1.6, -0.75], 0.62, 0.85)), 0.5);        // the lips, hauled up over the teeth
  f.add(M(cone([0.55, -4.3, 0.95], [2.9, -2.4, 1.9], 0.42, 0.72)), 0.4); f.add(M(cone([2.4, -2.6, -0.1], [3.4, 0.2, 0.2], 0.7, 1.0)), 0.6);
  f.sub(M(ell([1.2, 0.8, 0.46], [1.95, -3.75, 0.72], eyeB())), 0.14);
  for (let i = 0; i < 4; i++) f.sub(M(cone([0.55, -3.9 - i * 0.62, 0.85 - i * 0.22], [1.75, -3.7 - i * 0.62, -0.1 - i * 0.14], 0.07, 0.06)), 0.24);                 // the snarl's wrinkles
  f.sub(rbox([4.6, 5.4, 1.4], [0, -5.0, -2.95], 0.2), 0.12);
  S.surface('head', f, {
    ...at, tris: 1950, crease: 0.65, error: 0.025, colour: 1.1, ao: 0.4,
    paint: (p, n, { cav, ridge }) => {
      const q = sub([Math.abs(p[0]), p[1], p[2]], [1.9, -3.5, 0.72]); const B = eyeB(); const e = Math.hypot(dot(B[0], q) / 1.35, dot(B[2], q) / 0.6);
      if (e < 1 && p[1] < -1.8) return { m: 'ink', s: 0.2 }; if (p[2] < -1.35 && n[2] < -0.6) return { m: 'ink', s: 0.7 };
      const mz = p[1] < -3.0 - 0.5 * Math.abs(p[0]) * 0.4 && p[2] < 1.0; const s = 0.56 - 1.0 * cav + 0.35 * (ridge - 0.2) + 0.18 * n[2]; return { m: mz ? 'muzzle' : 'fur', s: mz ? s + 0.04 : s - 0.04 };
    },
  });
  const nose = field([-1.6, -8.2, -1.4], [1.6, -5.4, 1.2], 0.13); nose.add(ell([1.05, 0.75, 0.68], [0, -6.75, -0.15])); nose.sub(M(ell([0.28, 0.5, 0.22], [0.5, -7.35, -0.3])), 0.1);
  S.surface('nose', nose, { ...at, tris: 220, ao: 0.2, paint: (p, n, { cav }) => ({ m: 'steel', s: 0.16 - 0.4 * cav + 0.34 * Math.max(0, n[2]) }) });
  const j = field([-4, -7.4, -5], [4, 2.4, -0.6], 0.14);
  j.add(cone([0, 0.2, -2.4], [0, -4.6, -2.75], 1.8, 1.1)); j.add(M(cone([2.6, 0.2, -1.9], [0.95, -5.2, -2.5], 0.85, 0.62)), 0.4); j.add(ell([1.25, 0.95, 0.75], [0, -5.2, -2.85]), 0.4); j.sub(rbox([4, 6, 1.0], [0, -3, -1.12], 0.1), 0.1); j.sub(cone([0, -0.4, -1.8], [0, -4.6, -2.0], 1.1, 0.7), 0.2);
  S.surface('jaw', j, { place: headPlace, whole: true, skin: one('jaw'), tris: 480, crease: 0.6, ao: 0.35, paint: (p, n, { cav, ridge }) => (n[2] > 0.4 && Math.hypot(p[0] / 1.5, (p[1] + 2.6) / 3.1) < 1 ? { m: 'ink', s: 1 } : { m: 'muzzle', s: 0.42 - 0.7 * cav + 0.3 * ridge }) });
  const teeth = (name, list, joint, tris) => { const t = field([-3.4, -7.6, -3.2], [3.4, -0.8, -0.4], 0.1); for (const [a, b, r] of list) t.add(M(cone(a, b, r, 0.06))); S.surface(name, t, { place: headPlace, whole: true, skin: one(joint), tris, ao: 0.25, paint: (p, n, { cav }) => ({ m: 'bone', s: 0.92 - 0.6 * cav }) }); };
  teeth('upper teeth', [[[0.36, -6.65, -1.45], [0.36, -6.75, -2.05], 0.22], [[1.05, -6.2, -1.45], [1.1, -6.35, -2.75], 0.34], [[1.55, -5.4, -1.45], [1.6, -5.5, -2.1], 0.24], [[1.9, -4.5, -1.4], [1.98, -4.55, -2.05], 0.25], [[2.25, -3.6, -1.35], [2.35, -3.6, -1.95], 0.25], [[2.55, -2.7, -1.25], [2.65, -2.7, -1.8], 0.23]], 'head', 380);
  teeth('lower teeth', [[[0.32, -5.95, -2.45], [0.32, -6.2, -1.75], 0.2], [[0.78, -5.7, -2.4], [0.85, -6.0, -1.25], 0.27], [[1.35, -4.9, -2.3], [1.5, -4.95, -1.6], 0.22], [[1.75, -3.95, -2.2], [1.95, -3.95, -1.55], 0.22], [[2.1, -3.0, -2.05], [2.3, -3.0, -1.5], 0.2]], 'jaw', 300);
  for (const [s, m] of SIDES) {
    const e = field([0.4, -5.2, -0.6], [3.4, -2.0, 2.0], 0.08); e.add(ell([0.98, 0.42, 0.34], EYE, eyeB())); const P = m > 0 ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k);
    S.surface(`eye ${s}`, e, { place: P, whole: true, skin: one(`eye${s}`), tris: 100, ao: 0, paint: (p) => { const q = sub(p, EYE); return { m: 'ember', s: 0.86 - 0.36 * Math.hypot((dot(eyeB()[0], q) + 0.1) / 0.98, dot(eyeB()[2], q) / 0.4), glow: 0.75 }; } });
    const X = (p) => headPlace.p([p[0] * m, p[1], p[2]]); const D = (v) => headPlace.n([v[0] * m, v[1], v[2]]);
    // the cheeks' ruff, the ears laid back under the brim, tufts at the temples
    [[2.9, -1.6, -0.6, 0.9, 0.5, -0.35, 3.4], [3.2, -0.6, 0.6, 1, 0.55, 0.0, 3.6], [2.8, -0.8, -1.8, 0.75, 0.45, -0.8, 3.6], [2.0, -1.2, -2.7, 0.45, 0.4, -1, 3.4], [3.2, 0.6, -0.8, 0.9, 0.9, -0.5, 3.6]].forEach(([x, y, z, a, b, c, L], i) => shag(S, `ruff ${s}.${i}`, { at: X([x, y, z]), dir: D([a, b, c]), out: D([0.5, -1, 0.2]), L: L * 1.1, w: 0.75, m: 'fur', tone: 0.02, skin: one(i > 1 && i < 4 ? 'jaw' : 'head') }, R, 2));
    S.sweep(`ear ${s}`, { pts: [[2.7, 0.4, 1.4], [3.9, 0.7, 2.0], [5.0, 1.3, 2.3], [5.7, 2.0, 2.3]].map(X), seg: 7, sides: 7, up: D([0.3, -1, 0.35]), round: 0.5, width: (t) => 1.25 * (1 - t ** 1.7) + 0.05, thick: (t, sa) => (sa > 0 ? 0.18 : 0.5) * (1 - 0.8 * t) + 0.03, ao: 0.4, caps: false, paint: ({ top, side: x, t }) => (top > 0 && Math.abs(x) < 0.6 && t < 0.8 ? { m: 'muzzle', s: 0.3 } : { m: 'fur', s: 0.5 + 0.12 * t }), skin: one('head') });
    // the crack in its cheek
    if (m > 0) [[[2.6, -3.4, 0.2], [2.9, -2.6, -0.2], [3.2, -1.7, 0.1], [3.4, -1.0, 0.5]], [[2.9, -2.6, -0.2], [3.0, -2.2, -0.9], [3.0, -1.4, -1.3]], [[3.2, -1.7, 0.1], [3.3, -1.2, -0.5]]].forEach((q, i) => vein(S, `cheek crack ${i}`, f, q, 0.17, one('head'), headPlace, { n: 4 }));
  }
  tuft(S, 'chin', { at: headPlace.p([0, -4.6, -3.2]), dir: [0, 0.35, -1], out: [0, -1, 0], L: 3.0, w: 1.0, m: 'fur', skin: one('jaw') });
}

function hat(S) {
  // in the head's frame, pushed back: the brim curls up at the sides, its edge bitten; the crown pinched
  const t = -11 * DEG; const ax = [[1, 0, 0], [0, Math.cos(t), Math.sin(t)], [0, -Math.sin(t), Math.cos(t)]]; const o = [0, 0.55, 2.35];
  const P = { p: (v) => headPlace.p(placeAt(o, ax).p(v)), n: (v) => headPlace.n(placeAt(o, ax).n(v)), mirrored: false };
  const f = field([-8.2, -7.4, -1.6], [8.2, 7.8, 7.6], 0.19);
  const H = (x, y) => 0.052 * x * x * (0.55 + 0.45 * ss(-6, 2, y)) - 0.012 * y * y + 0.12 * Math.sin(x * 1.1 + y * 0.7);
  f.add({ lo: [-7.9, -7.2, -1.4], hi: [7.9, 7.6, 4], d: (x, y, z) => { const a = Math.atan2(x, -y); const R = 1 + 0.035 * Math.sin(a * 7 + 1) + 0.03 * Math.sin(a * 13 + 2) - 0.13 * Math.exp(-(((a - 1.9) / 0.13) ** 2)) - 0.1 * Math.exp(-(((a + 1.2) / 0.1) ** 2)) - 0.1 * Math.exp(-(((a + 2.5) / 0.14) ** 2)); const r = Math.hypot(x / 7.4, y / 6.4) / R; return Math.hypot(Math.max(0, Math.abs(z - H(x, y)) * 0.85 - 0.1), Math.max(0, (r - 1) * 6.2)) - 0.16; } });
  f.add({ lo: [-4.4, -4.4, -0.6], hi: [4.4, 4.6, 6.6], d: (x, y, z) => { const k = 1 - 0.045 * z; const r = Math.hypot(x / (3.75 - 0.1 * z * ss(1, -3.5, y)), y / 3.75) / k; return Math.max((r - 1) * 3.4, z - 5.0 - 0.16 * Math.abs(y) + 0.02 * x * x) * 0.9; } }, 0.35);
  f.sub(ell([0.95, 3.6, 1.7], [0, 0.2, 6.0]), 0.9); f.sub(both(ell([1.3, 2.2, 1.9], [3.9, -2.4, 5.0])), 1.0);                 // the crease along the top, the pinch at the front
  f.add({ lo: [-4.6, -4.6, 0.1], hi: [4.6, 4.6, 2.2], d: (x, y, z) => { const r = Math.hypot(x / 3.85, y / 3.75); return Math.max(Math.abs(r - 1) * 3.6 - 0.14, Math.abs(z - 1.05 - 0.02 * x * x) - 0.62); } }, 0.04);
  S.surface('hat', f, { place: P, whole: true, tris: 1650, crease: 0.9, error: 0.035, ao: 0.45, skin: one('head'), paint: (p, n, { cav, ridge }) => { const r = Math.hypot(p[0] / 3.85, p[1] / 3.75); const band = Math.abs(p[2] - 1.05 - 0.02 * p[0] * p[0]) < 0.66 && r < 1.12; return { m: 'hat', s: (band ? 0.78 : n[2] < -0.3 && r > 1.1 ? 0.28 : 0.52) - 0.8 * cav + 0.5 * (ridge - 0.2) + 0.12 * n[2] }; } });
  // the ring burnt into the front of the crown, and its four ticks
  const at = (a, r) => [r * Math.sin(a), -3.55, 3.35 + r * 1.02 * Math.cos(a)];
  for (const k of [0, 1]) vein(S, `brand ${k}`, f, Array.from({ length: 7 }, (_, i) => at(k * Math.PI + (i / 6) * Math.PI, 1.05)), 0.17, one('head'), P, { n: 9, taper: false });
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; vein(S, `brand tick ${i}`, f, [at(a, 1.1), at(a, 1.4), at(a, 1.75)], 0.15, one('head'), P, { n: 2 }); }
}

function scarf(S) {
  // the band round the neck, the knot, and the two tails going up in fire
  const g = field([-8, -8.4, 24], [8, 6.6, 35.6], 0.35); g.add(cone([0, 0.6, 29.4], [0, -5.4, 30.8], 5.0, 4.3)); g.add(ell([6.4, 4.6, 3.0], [0, 0.4, 28.2]), 1.5);
  const n = 22; const ring = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * 2 * Math.PI; return drop(g, [6.6 * Math.sin(a), -2.0 - 5.6 * Math.cos(a), 28.6 + 1.6 * Math.cos(a) * -1 + 1.0 * Math.sin(a)]); });
  S.sweep('scarf', { pts: ring.map((q) => add(q.p, mul(q.n, 0.2))), seg: 26, sides: 7, up: (t) => ring[Math.round(t * n)].n, round: 0.5, width: (t) => 1.25 + 0.15 * Math.sin(t * 40), thick: 0.7, ao: 0.4, caps: false, paint: ({ t, side: x, top }) => ({ m: 'ember', s: 0.32 + 0.1 * Math.sin(x * 6 + t * 30) + 0.1 * top }), skin: () => [['chest', 0.6], ['head', 0.4]] });
  const k = add(TAILS[0][0], [-0.1, 0.1, -0.3]); const f = field(sub(k, [2.4, 2.4, 2.4]), add(k, [2.4, 2.4, 2.4]), 0.18); f.add(ell([1.35, 1.2, 1.15], k)); f.sub(cone(add(k, [-0.3, -1.4, 0.8]), add(k, [0.3, -1.4, -0.8]), 0.14), 0.3);
  S.surface('knot', f, { tris: 200, ao: 0.3, paint: (p, nn, { cav }) => ({ m: 'ember', s: 0.4 - 0.4 * cav + 0.1 * nn[2] }), skin: () => [['chest', 0.6], ['head', 0.4]] });
  TAILS.forEach((T, i) => {
    const sk = (p, { t }) => { const a = ss(0, 0.14, t); const b = ss(0.26, 0.5, t); const c = ss(0.58, 0.82, t); return [['chest', 0.6 * (1 - a)], ['head', 0.4 * (1 - a)], [`fire${i}1`, a * (1 - b)], [`fire${i}2`, a * b * (1 - c)], [`fire${i}3`, a * b * c]]; };
    const fl = (name, pts, w, skin, seg = 14, k0 = 0) => S.sweep(name, { pts, seg, sides: 7, up: [0.15, -1, 0.25], round: 0.6, width: (t) => spline1(w, t), thick: (t) => 0.45 * spline1(w, t), ao: 0.15, caps: false, paint: ({ t, side: x }) => { const u = k0 + t * (1 - k0); return { m: 'ember', s: 0.28 + 0.5 * ss(0.1, 0.75, u) - 0.16 * Math.abs(x) ** 1.5 * (1 - 0.4 * u) + 0.06 * Math.sin(u * 13 + x * 3), glow: 0.26 * ss(0.25, 0.8, u) }; }, skin });
    fl(`fire ${i}`, T, [0.5, 0.85, 1.15, 0.95, 0.03], sk, 18);
    const p = (t) => spline(T, t); const tip = (j) => (q, { t }) => [[`fire${i}2`, 1 - t], [`fire${i}${j}`, t]];
    fl(`fire tongue ${i}a`, [p(0.42), add(p(0.55), [-0.6, 0, 1.4]), add(p(0.68), [-1.5, 0.2, 2.8]), add(p(0.72), [-0.6, 0.4, 4.8])], [0.6, 0.75, 0.45, 0.02], tip(3), 9, 0.45);
    fl(`fire tongue ${i}b`, [p(0.5), add(p(0.66), [0.6, 0, -1.1]), add(p(0.84), [1.4, 0.2, -1.9]), add(p(1), [2.0, 0.4, -1.2])], [0.6, 0.7, 0.45, 0.02], tip(3), 9, 0.5);
  });
}

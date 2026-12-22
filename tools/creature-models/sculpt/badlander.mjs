// Badlander: the outlaw badger, grown up and gone bad. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a hunched bear of a badger under a battered olive hat with a grey band; a cream face with a dark brown band through narrow amber
// eyes, two red scars, a grey-brown nose, a shut, sour mouth with a stalk of wheat in its corner, ragged cream cheeks; a red bandana that
// hangs in a point on the chest and is knotted behind the left ear; a shaggy brown and grey pelt over shoulders like a barn; two bandoliers crossed
// on the chest, bone cartridges in them, meeting in a V on the back; blue shirt sleeves torn at the elbow, leather bracers, grey paws with long bone claws;
// the shirt hanging in rags over a belt with a square buckle; tan trousers, dark boots with spurs; a holster with a bone grip and a coil of rope on the left
// hip; a torn khaki duster with grey patches blowing out to its left. The art crouches sideways; here it faces -Y, arms hanging, the hat pushed back
// so the eyes show from the game's camera. Its Majin form (sculpt/badlander_majin.mjs) has the same build.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { decal, lockOf, mouthOf, pastBend, throat } from './lib/kit.mjs';

const RAMPS = {
  fur: [[0, '#120a09'], [0.22, '#2c1c17'], [0.45, '#4e3527'], [0.66, '#765438'], [0.86, '#a37a52'], [1, '#c9a274']],
  grey: [[0, '#1b1310'], [0.3, '#443529'], [0.6, '#74614f'], [0.85, '#9d8872'], [1, '#c6b196']],
  face: [[0, '#4e2f1e'], [0.28, '#94683f'], [0.55, '#cc9f6a'], [0.8, '#ecca94'], [1, '#ffe8c2']],
  mask: [[0, '#180d0b'], [0.3, '#3a241b'], [0.6, '#64432f'], [1, '#97704e']],
  tan: [[0, '#28170c'], [0.28, '#573a1f'], [0.48, '#80582f'], [0.7, '#ad7e48'], [0.88, '#d6a86a'], [1, '#f0cf96']],
  duster: [[0, '#1c0e06'], [0.28, '#432913'], [0.5, '#6b4520'], [0.72, '#8e6232'], [0.9, '#ae7f46'], [1, '#c99c60']],
  leather: [[0, '#1c0e09'], [0.28, '#4a2817'], [0.55, '#84502c'], [0.8, '#b57a45'], [1, '#e0ab70']],
  boot: [[0, '#130b0a'], [0.3, '#30201b'], [0.6, '#57392b'], [0.85, '#825a41'], [1, '#ab8058']],
  blue: [[0, '#10151a'], [0.3, '#273640'], [0.58, '#465d68'], [0.85, '#728a90'], [1, '#a4b2ac']],
  hat: [[0, '#14100a'], [0.25, '#332a1a'], [0.55, '#5a4a2e'], [0.82, '#826c44'], [1, '#aa9262']],
  bone: [[0, '#5a4028'], [0.4, '#b8946a'], [0.75, '#ecd8ac'], [1, '#fff6dc']],
  red: [[0, '#30080e'], [0.28, '#6a141e'], [0.55, '#a5272a'], [0.8, '#c94038'], [1, '#e46a54']],
  steel: [[0, '#1c1a1c'], [0.4, '#575356'], [0.75, '#9a9698'], [1, '#e4e0e0']],
  rope: [[0, '#33240f'], [0.4, '#77602f'], [0.75, '#b59a58'], [1, '#e2cd8c']],
  nose: [[0, '#181012'], [0.5, '#4a3e3e'], [1, '#a69a96']],
  ink: [[0, '#070405'], [1, '#241613']],
  mouth: [[0, '#2a0a10'], [1, '#8e3438']],
  tongue: [[0, '#6b2430'], [1, '#cf6c62']],
  scar: [[0, '#5a1414'], [1, '#a83a30']],
  eye: [[0, '#8a2c06'], [0.45, '#e87812'], [0.8, '#ffae2e'], [1, '#ffd878']],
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
  strip: LR([2.4, -3.4, 18.4]), rope: [8.8, 1.4, 14.2], knot: [5.4, 1.6, 32.0],
};
export const HEAD = { at: [0, -7.8, 30.6], pitch: 2, k: 1.32 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k); const headPlaceR = placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k);
const H = (p) => headPlace.p(p);
const EYE = [1.88, -2.66, 0.3];
const eyeB = (() => { const x = unit([0.8, 0.58, 0.3]); const y = across([0.55, -0.83, 0.1], x); return [x, y, cross(x, y)]; })();
/** The eyes' own frames: z across the lids, so a flat scale shuts them. */
export const EYE_AXES = Object.fromEntries(SIDES.map(([s, m]) => { const [, y, z] = eyeB.map((v) => headPlace.n([m * v[0], v[1], v[2]])); return [s, [cross(y, z), y, z]]; }));
J.jaw = H([0, 0.2, -2.2]); J.eye = LR(H(EYE)); J.ear = LR(H([3.5, 1.4, 1.5]));
// the hat's own frame: pushed back, so the brim does not hide the eyes from a camera that looks down
const hatPlace = (() => { const t = -14 * DEG; const X = HB[0]; const y = add(mul(HB[1], Math.cos(t)), mul(HB[2], Math.sin(t))); return placeAt(H([0, 1.0, 2.3]), [X, y, cross(X, y)], 1.22); })();
J.hat = hatPlace.p([0, 0, 0]);
const mouthZ = (x, y) => -2.0 - 0.035 * x * x - 0.06 * (y + 4);   // the corners pulled down: it is not pleased
const THROAT = throat([2.7, 4.4, 2.8], H([0, -2.8, -2.25]));
J.wheat = H([-1.3, -5.2, -2.1]);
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

const drop = (f, q) => { let p = q; for (let k = 0; k < 10; k++) p = sub(p, mul(f.grad(...p, 0.4), clamp(f.at(...p), -0.8, 0.8))); return { p, n: f.grad(...p, 0.7) }; };
/** A shag of coarse, soft hair: strands off one root that melt into their neighbours, leaving along `dir` and falling to `end`. */
function shag(S, name, { at, dir, end = dir, out, L, W, m = 'fur', tone = 0, seg = 4, base = 0.4, tipS = 0.72, skin }, R, n = 3) {
  const d = unit(dir); const e = unit(end); const p1 = add(at, mul(d, L * 0.45));
  lockOf(S, name, { pts: [sub(at, mul(unit(out), 0.35)), p1, add(p1, mul(e, L * 0.55))], out: unit(out), W, seg, m, base, tipS, tone, flank: 0.13, full: 0.35, spread: 0.95, skin, ao: 0.5 }, R, n);
}

const loopOf = (c, x, y, Rx, Ry, N = 20) => { const a = (t) => ((t * (N + 2) - 1) / N) * 2 * Math.PI; return { pts: Array.from({ length: N + 3 }, (_, i) => { const g = ((i - 1) / N) * 2 * Math.PI; return add(c, add(mul(x, Rx * Math.cos(g)), mul(y, Ry * Math.sin(g)))); }), ease: (u) => (1 + u * N) / (N + 2), up: (t) => add(mul(x, Math.cos(a(t))), mul(y, Math.sin(a(t)))) }; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(4177);
  const f = trunk(S);
  pelt(S, R, f); bandoliers(S, f); lower(S); boots(S); arms(S, R); belt(S, R); cape(S); head(S, R); hat(S); bandana(S); wheat(S);
  return S.finish({ aoGain: 0.75, lift: 0.14, cull: 0.004 });
}

function trunk(S) {
  const f = field([-11.6, -9, 12.4], [11.6, 9.4, 34.4], 0.3);
  f.add(ell([7.4, 5.6, 6.2], [0, -0.4, 24.0])); f.add(ell([7.8, 5.2, 4.8], [0, 1.6, 27.6]), 2.4); f.add(ell([5.3, 4.4, 4.6], [0, 0.5, 17.4]), 2.4);
  f.add(cone([0, 0.4, 29.4], [0, -4.4, 30.6], 4.2, 3.8), 1.8); f.add(both(ell([3.4, 3.4, 3.2], [7.6, 0.0, 27.4])), 1.4);
  const g = field(f.lo, f.hi, f.h); g.v.set(f.v); g.sub(THROAT.prim, 0.4);
  // the pelt's own mass, a warm brown the strands grow out of
  S.surface('trunk', g, { tris: 1500, error: 0.08, ao: 0.5, paint: (p, n, { cav }) => (THROAT.in(p) < 1.1 ? { m: 'ink', s: 0.4 } : p[1] < 0 && Math.abs(p[0]) < 0.5 + 0.55 * Math.max(0, 20.4 - p[2]) && p[2] < 20.6 ? { m: 'blue', s: 0.5 - 0.5 * cav } : { m: 'fur', s: 0.4 - 0.4 * cav + 0.1 * n[2] + 0.07 * Math.sin(p[0] * 4 + Math.sin(p[2]) * 2) }), skin: torsoW });
  return f;
}

function pelt(S, R, f) {
  // rows of shag round the shoulders, the lowest first: every tip lies over the next row's roots
  const rows = [[20.2, 15, 5.2, 1.25, -0.03], [23.4, 17, 5.6, 1.3, 0], [26.4, 17, 5.6, 1.3, 0.02], [29.2, 14, 5.2, 1.3, 0.03]];
  rows.forEach(([z, n, L, W, tone], r) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + (r % 2) * 0.5) / n) * 2 * Math.PI + (R() - 0.5) * 0.12; const x = Math.sin(a); const y = -Math.cos(a);
      if (y < -0.6 && r > 2) continue; if (y > 0.45 && r === 0) continue;                    // the head, and the duster, are there
      if ((r === 0 && y < -0.9) || (r === 2 && y < -0.75)) continue;                                                  // the shirt shows below the breast
      const q = drop(f, [x * 9.5, y * 7 + 0.4, z + (R() - 0.5) * 0.7]); const grey = Math.sin(q.p[0] * 0.75 + 1.4) * Math.sin(q.p[2] * 0.5 + q.p[1] * 0.25 + 0.6) > 0.42; const k = Math.max(0, ss(6.4, 9.6, Math.abs(q.p[0])) - 0.25);
      const dir = unit(add([x * 0.55, y * 0.4, -1], mul(q.n, y < -0.3 ? 0.3 : 0.5)));
      shag(S, `pelt ${r}.${i}`, { at: q.p, dir, end: unit(add([x * 0.3 + (R() - 0.5) * 0.3, y * 0.25, -1], mul(q.n, 0.05))), out: q.n, L: L * (0.95 + 0.4 * R()), W: W * 0.84, m: grey ? 'grey' : 'fur', base: 0.42, tipS: 0.66, tone: tone + (R() - 0.5) * 0.05, skin: () => [...torsoW(q.p).map(([j, v]) => [j, v * (1 - 0.6 * k)]), [`arm${q.p[0] > 0 ? 'L' : 'R'}`, 0.6 * k]] }, R, 3);
    }
  });
  // over the nape and between the straps, combed back and down; the scruff under the hat
  [[0, 5.8, 31.8, 0], [-2.6, 5.6, 31.4, 1], [2.6, 5.6, 31.4, 0], [-5, 4.8, 30.8, 0], [5, 4.8, 30.8, 1], [-1.4, 6.7, 28.8, 0], [1.4, 6.7, 28.8, 1], [-3.8, 6.4, 28.2, 1], [3.8, 6.4, 28.2, 0]].forEach(([x, y, z, g], i) => { const q = drop(f, [x, y, z]); shag(S, `nape ${i}`, { at: q.p, dir: [x * 0.05, 0.75, -0.6], end: [x * 0.05, 0.12, -1], out: q.n, L: 5.6, W: 1.2, m: g ? 'grey' : 'fur', base: 0.44, tipS: 0.66, tone: 0.02, skin: one('chest') }, R, 3); });
  [[0, 1.0, 34], [2.4, 0.4, 33.8], [-2.4, 0.4, 33.8], [4.2, -0.8, 32.8], [-4.2, -0.8, 32.8], [0, 3.6, 33.0], [2.8, 3.0, 32.8], [-2.8, 3.0, 32.8]].forEach(([x, y, z], i) => { const q = drop(f, [x, y, z]); shag(S, `scruff ${i}`, { at: q.p, dir: [x * 0.14, 1, 0], end: [x * 0.1, 0.8, -0.8], out: add(q.n, [0, 0.3, 0.6]), L: i < 5 ? 5.0 : 4.4, W: 1.15, m: 'fur', base: 0.44, tipS: 0.64, skin: () => [['head', 0.6], ['chest', 0.4]] }, R, 3); });
  // ragged points standing off the shoulders
  for (const [s, m] of SIDES) [[8.6, -1.8, 29.0, 0.8, -0.35, 0.1], [9.6, 0.4, 28.8, 1, 0.1, 0.05], [8.8, 2.8, 29.0, 0.8, 0.6, 0.1], [10.2, -0.8, 27.0, 1, -0.2, -0.35], [10.2, 2.0, 27.0, 1, 0.4, -0.3]].forEach(([x, y, z, a, b, c], i) => { const q = drop(f, [x * m, y, z]); shag(S, `shoulder ${s}.${i}`, { at: q.p, dir: [a * m, b, c + 0.25], end: [a * m, b, c - 0.55], out: [a * m * 0.4, -0.2, 1], L: 4.6 - 0.2 * i, W: 1.05, m: i === 3 ? 'grey' : 'fur', base: 0.42, tipS: 0.68, skin: () => [['chest', 0.45], [`arm${s}`, 0.55]] }, R, 3); });
}

function bandoliers(S, f) {
  // two straps over the pelt, bone cartridges across them; on the back they meet in a V
  const g = field(f.lo, f.hi, f.h); g.v.set(f.v.map((v) => v - 1.5));
  const A1 = [[7.4, -1.8, 30.6], [6.0, -5.2, 28.6], [3.0, -6.6, 25.4], [-0.6, -6.8, 21.8], [-4.2, -5.4, 18.2], [-5.6, -3.0, 16.2]];
  const A2 = [[-7.4, -1.8, 29.4], [-5.8, -5.2, 26.6], [-3.0, -6.6, 23.6], [0.6, -6.6, 20.8], [4.0, -5.2, 18.2], [5.6, -3.0, 16.4]];
  const B1 = [[7.2, -3.2, 30.0], [7.4, -1.6, 30.6], [6.8, 3.0, 30.0], [4.6, 6.2, 27.6], [2.2, 6.8, 24.6], [0.4, 6.4, 21.8]]; const B2 = [[-7.1, -3.2, 28.6], [-7.4, -1.6, 29.4], [-6.8, 3.0, 29.0], [-4.4, 6.2, 26.8], [-1.8, 6.8, 24.0], [0.2, 6.4, 21.4]];
  [[A1, 'a', 0.12, 16], [A2, 'b', -0.25, 16], [B1, 'c', 0.35, 12], [B2, 'd', 0.1, 12]].forEach(([P, n, sink, seg]) => {
    const on = Array.from({ length: seg + 1 }, (_, i) => drop(g, spline(P, i / seg)));
    S.sweep(`strap ${n}`, { pts: on.map((q) => add(q.p, mul(q.n, 0.1 + sink))), seg, sides: 8, up: (t) => on[Math.round(t * seg)].n, round: 0.3, width: () => 1.35, thick: 0.36, ao: 0.35, caps: false, paint: ({ t, side: x, top }) => ({ m: 'leather', s: (Math.abs(x) > 0.85 ? 0.3 : Math.abs(x) > 0.55 && top > 0 ? 0.66 : 0.52) + 0.07 * Math.sin(t * 26) }), skin: torsoW });
    const count = n < 'c' ? 6 : 3;
    for (let i = 0; i < count; i++) { const u = (i + 0.7) / (count + 0.3); const k = Math.round(u * seg); const q = on[k]; const T = unit(sub(on[Math.min(seg, k + 1)].p, on[Math.max(0, k - 1)].p)); const x = cross(T, q.n); const c = add(q.p, mul(q.n, 0.42 + sink)); S.sweep(`cartridge ${n}.${i}`, { pts: [add(c, mul(x, -1.9)), add(c, add(mul(x, -0.6), mul(q.n, 0.26))), add(c, add(mul(x, 0.6), mul(q.n, 0.24))), add(c, add(mul(x, 1.95), mul(q.n, -0.1)))], seg: 5, sides: 6, up: q.n, width: (t) => 0.42 * (t < 0.12 ? 0.75 : t < 0.7 ? 1 : 1 - 0.85 * ((t - 0.7) / 0.3) ** 1.6), ao: 0.25, paint: ({ top, t }) => ({ m: 'bone', s: 0.62 + 0.22 * top + 0.1 * t }), skin: () => torsoW(q.p) }); }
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
    S.surface(`boot ${s}`, f, { place, tris: 620, crease: 0.8, ao: 0.5, paint: (p, n, { cav, ridge }) => ({ m: 'boot', s: (Math.abs(p[2] - 4.35 - 0.12 * p[1]) < 0.5 ? 0.74 : p[2] < 0.7 ? 0.24 : 0.5) - 0.8 * cav + 0.4 * (ridge - 0.2) + 0.16 * n[2] }), skin: sk });
    const P = (p) => place.p(p); const c = P([0, 4.6, 3.2]); const x = [m, 0, 0];
    S.sweep(`spur ${s}`, { pts: [P([0, 2.6, 3.4]), P([0, 3.7, 3.4]), c], seg: 3, sides: 5, up: x, width: () => 0.28, ao: 0.3, paint: ({ a: g }) => ({ m: 'steel', s: 0.5 + 0.2 * Math.sin(g) }), skin: one(`foot${s}`) });
    for (let i = 0; i < 5; i++) { const g = (i / 5) * 2 * Math.PI + 0.3; const d = [0, Math.cos(g), Math.sin(g)]; S.sweep(`rowel ${s}.${i}`, { pts: [add(c, mul(d, -0.1)), add(c, mul(d, 0.6)), add(c, mul(d, 1.25))], seg: 2, sides: 4, up: x, width: (t) => 0.42 * (1 - t) + 0.02, ao: 0.2, caps: false, paint: ({ t }) => ({ m: 'steel', s: 0.5 + 0.35 * t }), skin: one(`foot${s}`) }); }
  }
}

function arms(S, R) {
  const fo = (u, o) => add(lerp3(EL, WR, u), o); const d = unit(sub(WR, EL)); const Lf = len(sub(WR, EL));
  const f = field([4.6, -7.2, 11.6], [18.6, 5.4, 30.6], 0.24);
  f.add(ell([3.4, 3.3, 3.5], SH)); f.add(cone(SH, EL, 3.1, 2.75), 0.6); f.add(ell([2.9, 2.8, 2.6], add(EL, [0, 0, 0.6])), 0.6); f.add(cone(EL, WR, 2.45, 1.8), 0.6);
  // the sleeve bags in rolls over the bracer
  f.warp([6.6, -5, 17.6], [18, 5, 27], (x, y, z) => { const q = sub([x, y, z], EL); const u = dot(q, unit(sub(SH, EL))); return 0.3 * Math.sin(u * 2.5 + 0.9 * Math.sin(Math.atan2(y, x - EL[0]) * 2) + 0.4) * ss(5.4, 2, Math.abs(u)); });
  const hand = field([-3.4, -3.8, -1.6], [3.6, 2.4, 5.8], 0.16); const tips = [];
  hand.add(cone([0, 0, -0.8], [0, 0, 0.8], 1.35, 1.5)); hand.add(rbox([1.75, 0.95, 1.3], [0, 0, 1.6], 0.8), 0.6);
  const F = [[[1.3, -0.2, 0.9], [2.4, -0.7, 2.0], [2.6, -1.4, 2.9], [2.2, -2.8, 4.3]], [[1.15, 0.05, 2.4], [1.75, 0.35, 3.8], [1.85, -0.2, 4.7], [1.6, -2.3, 6.9]], [[0.0, 0.1, 2.6], [0.05, 0.5, 4.1], [0.0, -0.1, 5.1], [-0.1, -2.3, 7.5]], [[-1.15, 0.05, 2.4], [-1.7, 0.35, 3.7], [-1.8, -0.2, 4.6], [-1.7, -2.2, 6.6]]];
  for (const q of F) { const r = [0.82, 0.78, 0.68]; for (let j = 0; j < 2; j++) hand.add(cone(q[j], q[j + 1], r[j], r[j + 1]), j ? 0.1 : 0.3); tips.push([lerp3(q[1], q[2], 0.7), add(lerp3(q[2], q[3], 0.45), [0, 0.35, 0.3]), q[3]]); }
  for (const [s, m] of SIDES) {
    const sk = W(armW, s); const X = (p) => (m > 0 ? p : mir(p)); const fore = one(`fore${s}`);
    S.surface(`arm ${s}`, f, { place: side(m), tris: 950, crease: 0.9, ao: 0.45, skin: sk, paint: (p, n, { cav, ridge }) => { const u = dot(sub(p, EL), d); const rag = 1.0 + 0.4 * Math.sin(Math.atan2(p[1], p[0] - 12.8) * 7); return u < rag ? { m: 'blue', s: 0.56 - 0.9 * cav + 0.5 * (ridge - 0.25) + 0.16 * n[2] + 0.05 * Math.sin(p[2] * 2.2 + p[0]) + (Math.sin(p[0] * 1.9 + p[2] * 0.7) > 0.86 ? 0.14 : 0) } : { m: 'grey', s: 0.42 }; } });
    // torn threads of the sleeve over the bracer, a tuft of fur at the elbow
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 2 * Math.PI + 0.3; const e1 = across([0, -1, 0.3], d); const e2 = cross(d, e1); const o = add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))); const p = add(add(EL, mul(d, 0.2)), mul(o, 2.75)); shag(S, `sleeve rag ${s}.${i}`, { at: X(p), dir: X(add(d, mul(o, 0.42))), end: X(add(d, mul(o, 0.12))), out: X(o), L: 2.1 + 0.8 * R(), W: 1.05, seg: 3, m: 'blue', base: 0.56, tipS: 0.74, skin: () => sk(X(p)) }, R, 2); }
    // the bracer: thick hide, a rolled edge at both ends, two straps
    const e0 = fo(0.12, [0, 0, 0]); const e1 = fo(0.96, [0, 0, 0]);
    S.sweep(`bracer ${s}`, { pts: [X(e0), X(lerp3(e0, e1, 0.5)), X(e1)], seg: 14, sides: 14, up: X([0.4, -1, 0]), caps: false, ao: 0.4, skin: (p) => { const h = 0.5 * ss(Lf * 0.72, Lf, dot(sub(m > 0 ? p : mir(p), EL), d)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, width: (t) => mix(3.15, 2.45, t) * (1 + 0.07 * (ss(0.12, 0, t) + ss(0.88, 1, t))) - (t < 0.01 || t > 0.99 ? 0.35 : 0), bump: (t) => 0.035 * (ss(0.06, 0.02, Math.abs(t - 0.32)) + ss(0.06, 0.02, Math.abs(t - 0.7))), paint: ({ t, a, n }) => ({ m: 'leather', s: (t < 0.1 || t > 0.9 ? 0.82 : Math.abs(t - 0.32) < 0.05 || Math.abs(t - 0.7) < 0.05 ? 0.36 : 0.62) + 0.14 * n[2] + 0.06 * Math.sin(a * 3 + t * 9) }) });
    // the paw: a grey, furred back and long hooked claws of bone
    const PX = PAW.map(X); const place = placeAt(J.wrist[s], dot(PX[0], [-m, 0, 0]) > 0 ? PX : [mul(PX[0], -1), PX[1], PX[2]], 1.2);
    const skin = (p) => { const u = dot(sub(p, J.wrist[s]), X(PAW[2])); const h = ss(-0.9, 0.6, u); const c = ss(1.9, 3.6, u); return [[`fore${s}`, 1 - h], [`hand${s}`, h * (1 - c)], [`claw${s}`, h * c]]; };
    S.surface(`paw ${s}`, hand, { place, tris: 620, crease: 0.6, error: 0.03, ao: 0.4, skin, paint: (p, n, { cav, ridge }) => ({ m: p[2] > 3.4 ? 'mask' : 'grey', s: (p[2] > 3.4 ? 0.62 : 0.66) - 0.8 * cav + 0.3 * (ridge - 0.1) + 0.14 * n[1] }) });
    tips.forEach((q, i) => S.sweep(`claw ${s}${i}`, { pts: q.map((p) => place.p(p)), seg: 6, sides: 6, up: place.n([0, 1, 0.4]), caps: false, ao: 0.2, width: (u) => 0.6 * (1 - u ** 1.8) + 0.02, paint: ({ t, top }) => ({ m: 'bone', s: 0.5 + 0.35 * t + 0.16 * top }), skin: one(`claw${s}`) }));
    for (let i = 0; i < 6; i++) { const a = mix(-1.3, 1.3, i / 5); const o = [Math.sin(a), Math.cos(a), 0]; const r = place.p([o[0] * 1.35, o[1] * 1.15, -0.3 + 0.3 * (i % 2)]); shag(S, `paw fur ${s}.${i}`, { at: r, dir: place.n([o[0] * 0.45, o[1] * 0.4, 1]), end: place.n([o[0] * 0.2, o[1] * 0.1, 1]), out: place.n(o), L: 2.7, W: 0.8, seg: 3, m: 'grey', base: 0.6, tipS: 0.86, skin: one(`hand${s}`) }, R, 2); }
    void fore;
  }
}

function belt(S, R) {
  const b = one('body'); const c = [0, 0.7, 15.2];
  S.sweep('belt', { pts: [[0, 0.7, 14.2], [0, 0.7, 15.2], [0, 0.7, 16.2]], seg: 3, sides: 26, up: [0, -1, 0], width: () => 5.95, thick: () => 4.95, ao: 0.6, caps: false, paint: ({ t }) => ({ m: 'leather', s: 0.62 - 0.3 * Math.abs(2 * t - 1) }), skin: b });
  const q = field([-2.4, -6, 13], [2.4, -3, 17.4], 0.15); const fr = (x, z) => Math.max(Math.abs(x) - 1.55, Math.abs(z - c[2]) - 1.25);
  q.add({ lo: [-1.9, -5, 13.5], hi: [1.9, -3.9, 16.9], d: (x, y, z) => Math.max(Math.abs(fr(x, z) + 0.22) - 0.26, Math.abs(y + 4.5) - 0.28) }); q.add(cone([-1.3, -4.6, 15.2], [0.8, -4.7, 15.2], 0.16), 0.05);
  S.surface('buckle', q, { tris: 260, whole: true, crease: 0.4, ao: 0.3, paint: (p, n, { ridge }) => ({ m: 'bone', s: 0.5 + 0.4 * (ridge - 0.1) + 0.12 * n[2] }), skin: b });
  // the shirt in rags, parted over the buckle and falling either side
  for (const [s, m] of SIDES) [[1.3, -5.2, 19.0, 4.6, -5.8, 13.2, 1.15], [2.6, -5.0, 18.6, 6.0, -5.4, 11.6, 1.35], [3.9, -4.4, 18.4, 7.6, -4.1, 11.2, 1.4], [5.2, -2.8, 18.0, 8.6, -1.8, 12.2, 1.35], [3.4, -4.8, 18.2, 5.6, -5.6, 12.4, 1.2]].forEach(([x0, y0, z0, x1, y1, z1, w], i) => {
    const X = (p) => [p[0] * m, p[1], p[2]]; const a = [x0, y0, z0]; const e = [x1, y1, z1];
    lockOf(S, `rag ${s}.${i}`, { pts: [a, add(lerp3(a, e, 0.4), [0.3, -0.5, 0.6]), add(lerp3(a, e, 0.75), [0.2, -0.4, 0.3]), e].map(X), out: X([0.35 + 0.2 * Math.min(3, i), -1, 0.35]), W: w, seg: 5, m: i === 2 ? 'fur' : 'blue', base: 0.42, tipS: 0.74, flank: 0.16, full: 0.45, spread: 0.8, ao: 0.4, skin: (p, { t }) => { const k = ss(0.15, 0.7, t); return [['body', 1 - k], [`strip${s}`, k]]; } }, R, 3);
  });
  // the holster on its left hip, a bone grip out of it; and the coil of rope
  const h = field([5, -5.4, 5.4], [11.6, 2.4, 18.4], 0.2);
  h.add(cone([7.7, -2.4, 14.4], [8.9, -3.0, 9.2], 1.55, 1.0)); h.add(rbox([1.55, 1.15, 1.0], [7.6, -2.3, 14.6], 0.45), 0.3); h.sub(cone([7.6, -2.3, 16.8], [7.8, -2.4, 14.8], 1.0, 0.8), 0.1);
  S.surface('holster', h, { tris: 330, crease: 0.7, ao: 0.45, paint: (p, n, { cav, ridge }) => ({ m: 'tan', s: 0.52 - 0.8 * cav + 0.5 * (ridge - 0.2) + (p[2] > 13.7 ? 0.14 : 0) }), skin: one('body') });
  S.sweep('grip', { pts: [[7.7, -2.4, 14.6], [7.7, -2.2, 16.4], [8.2, -1.8, 17.8], [9.4, -1.4, 18.4]], seg: 7, sides: 7, up: [1, 0, 0], width: (t) => 0.75 + 0.25 * t, thick: 0.62, ao: 0.3, paint: ({ t, a }) => ({ m: 'bone', s: 0.6 + 0.2 * Math.sin(a) + 0.08 * Math.sin(t * 12) }), skin: one('body') });
  const rope = ({ t, a }) => ({ m: 'rope', s: 0.56 + 0.24 * Math.sin(t * 110 + a * 2) });
  [[9.4, 1.5, 11.4, 1.7, 3.3, 0.1], [9.8, 2.1, 10.9, 1.9, 3.7, 0.35], [9.6, 2.7, 11.2, 1.6, 3.2, 0.6]].forEach(([x, y, z, rx, rz, tilt], i) => { const X = unit([Math.cos(tilt) * 0.5, Math.cos(tilt), 0.1]); S.sweep(`rope ${i}`, { ...loopOf([x, y, z], X, [0.12, 0, 1], rx, rz), seg: 18, sides: 4, width: () => 0.36, ao: 0.35, caps: false, paint: rope, skin: one('rope') }); });
  [[[9.9, 2.4, 8.0], [11.0, 2.6, 6.8], [11.6, 2.4, 5.8]], [[10.4, 3.4, 9.4], [12.0, 3.8, 9.4], [12.8, 3.9, 10.6]]].forEach((p, i) => { S.sweep(`rope end ${i}`, { pts: p, seg: 5, sides: 5, up: [1, 0, 0], width: () => 0.32, ao: 0.3, paint: rope, skin: one('rope') }); });
}

function cape(S) {
  // the duster: a flaring shell round the back, folded, torn along the hem
  const f = field([-15.4, -2.4, 3.6], [19.6, 15.4, 27], 0.3);
  const hem = (a) => 6.0 + 3.6 * Math.abs(a) ** 1.8 + 1.4 * Math.sin(a * 17 + 0.4) + 1.5 * Math.sin(a * 5.3 + 0.7) + 1.1 * Math.sin(a * 11.7 + 2) + 0.7 * Math.sin(a * 23 + 1);
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => {
    const a = Math.atan2(x, y + 1.2); const t = Math.min(1, Math.max(0, (25.5 - z) / 19)); const r = Math.hypot(x, y + 1.2);
    const Q = mix(8.6, 12.2, t ** 1.1) + 6.0 * ss(0.55, 1.65, a) * t ** 1.3 + (0.12 + 0.72 * t) * Math.sin(a * 8.2 + 0.6 * Math.sin(z * 0.4)) + 0.25 * t * Math.sin(a * 17 + 1);
    const holes = Math.min(Math.hypot((x - 9.6) / 0.55, (z - 12.2) / 1.5), Math.hypot((x + 7.4) / 0.5, (z - 9.6) / 1.4)) - 1;
    return Math.max(Math.abs(r - Q) * 0.9 - 0.24, (hem(a) - z) * 0.55, (Math.abs(a) - (a > 0 ? 1.66 : 1.6)) * r * 0.9, z - 25.6, -holes * 0.5);
  } });
  const patch = (p) => { const u = p[0]; const z = p[2]; return p[1] > 0 && ((Math.abs(u + 3.4) < 2.4 && Math.abs(z - 14.2) < 2.6) || (Math.abs(u - 6.4) < 1.9 && Math.abs(z - 17.0) < 1.8)); };
  S.surface('duster', f, {
    tris: 1900, crease: 1.0, ao: 0.6, colour: 1.0, error: 0.08, occludes: true, whole: true,
    paint: (p, n, { cav, ridge }) => { const inn = n[0] * p[0] + n[1] * (p[1] + 1.2) < 0; const s = 0.42 + 0.1 * Math.sin(Math.atan2(p[0], p[1] + 1.2) * 41 + p[2] * 0.3) - 0.9 * cav + 0.8 * (ridge - 0.45) + 0.1 * ss(22, 10, p[2]) + 0.13 * Math.sin(Math.atan2(p[0], p[1] + 1.2) * 16.4); return patch(p) && !inn ? { m: 'grey', s: s - 0.04 } : { m: 'duster', s: inn ? s - 0.2 : s }; },
    skin: (p) => { const a = ss(24.4, 18.5, p[2]); const b = ss(17.6, 9.5, p[2]); const sd = ss(3.5, 8.5, Math.abs(p[0])); const j = p[0] > 0 ? 'capeL' : 'capeR'; return [['chest', 1 - a], ['cape1', a * (1 - b) * (1 - sd)], ['cape2', a * b * (1 - sd)], [j, a * sd]]; },
  });
}

function head(S, R) {
  const M = both; const f = field([-5.6, -8, -5], [5.6, 6, 5], 0.14);
  f.add(ell([3.75, 3.8, 3.3], [0, 1.0, 0.2])); f.add(M(ell([1.8, 2.1, 1.75], [2.4, -0.6, -1.1])), 1.0); f.add(cone([0, -1.4, -0.7], [0, -4.8, -1.15], 2.3, 1.5), 1.2); f.add(M(ell([1.0, 1.15, 0.85], [0.75, -4.95, -1.4])), 0.5); f.add(cone([0, -1.6, 0.9], [0, -5.0, -0.25], 1.15, 0.85), 0.9);
  f.add(M(cone([0.65, -3.5, 0.72], [3.0, -1.8, 1.72], 0.42, 0.55)), 0.5); f.add(cone([0, 1.4, -1.6], [0, 3.2, -4.0], 3.2, 3.6), 1.2); f.sub(M(ell([0.98, 0.85, 0.4], [1.98, -2.9, 0.3], eyeB)), 0.14);
  f.add(M(cone([2.45, -1.5, -2.3], [2.9, 0.4, -2.3], 0.9, 1.05)), 0.4);
  for (let i = 0; i < 2; i++) f.sub(M(cone([0.6, -3.7 - i * 0.6, 0.6 - i * 0.2], [1.5, -3.6 - i * 0.6, -0.2 - i * 0.12], 0.06, 0.05)), 0.22);   // the wrinkles of a permanent sneer
  const mouth = mouthOf(f, { lipZ: mouthZ, xc: 1.85, yc: -3.0, yb: -0.9, deep: 1.3 }); const whole = field(f.lo, f.hi, f.h); whole.v.set(f.v); mouth.carve();
  const brown = (p) => { const x = Math.abs(p[0]); const jag = 0.16 * Math.sin(p[1] * 5 + p[2] * 3) + 0.1 * Math.sin(p[1] * 11 + x * 4); const band = p[2] > -0.42 + 0.16 * (p[1] + 2.4) + jag && x > 0.86 + 0.16 * Math.max(0, p[2] - 0.6) + jag * 0.5 && p[1] > -3.75 + jag; return band || p[1] > 1.3 + 2 * jag || p[2] < -3.1 + jag; };
  S.surface('head', f, { place: headPlace, whole: true, skin: one('head'), tris: 2500, error: 0.028, crease: 0.7, colour: 1.3, ao: 0.4, paint: (p, n, { cav, ridge }) => {
    const d = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; if (Math.hypot(dot(eyeB[0], d) / 1.18, dot(eyeB[1], d) / 1.2, dot(eyeB[2], d) / 0.5) < 1) return { m: 'ink', s: 0.4 };
    const inner = mouth.inside(p, n); if (inner) return inner;
    const s = 0.8 - 0.9 * cav + 0.25 * (ridge - 0.3) + 0.06 * Math.sin(p[1] * 5 + p[2] * 3); return brown(p) ? { m: 'mask', s: s - 0.32 + 0.12 * n[2] } : { m: 'face', s: s - 0.22 * ss(-0.1, -0.9, n[2]) };
  } });
  const nf = field([-1.9, -7.8, -2.2], [1.9, -4.4, 0.8], 0.11); nf.add(ell([1.2, 0.82, 0.8], [0, -6.0, -0.45])); nf.sub(M(ell([0.26, 0.4, 0.22], [0.56, -6.76, -0.56])), 0.08); S.surface('nose', nf, { place: headPlace, skin: one('head'), tris: 200, ao: 0.2, crease: 0.4, paint: (p, n) => ({ m: 'nose', s: 0.36 + 0.6 * ss(0.4, 0.95, n[2]) }) });
  mouth.finish(S, { place: headPlace, tris: 460, fur: 'face', tone: 0.76, tongue: 'tongue', bone: 'bone', teeth: 1.1, chin: [[cone([0, 0.0, -2.8], [0, -4.2, -2.5], 1.5, 0.95), 0.3]] });
  for (const [, m] of SIDES) {
    decal(S, `lip ${m}`, whole, { pts: [[0.9 * m, -4.6, mouthZ(0.9, -4.6)], [1.7 * m, -3.6, mouthZ(1.7, -3.6)], [2.4 * m, -2.8, mouthZ(2.4, -2.8) - 0.05], [3.0 * m, -2.1, mouthZ(3.0, -2.1) - 0.25]], w: (t) => 0.11 * (1 - 0.6 * t), seg: 8, m: 'ink', s: 0.6, place: headPlace, skin: one('head'), ao: 0, lift: 0.05 });
  }
  // the scars: across the cheek, over the bridge of the nose
  [[[2.0, -3.2, -0.55], [2.5, -2.7, -1.1], [2.7, -2.4, -1.7]], [[-0.5, -5, 0.5], [0.1, -5, 0.15], [0.7, -5, 0.35]], [[-1.7, -3.5, -0.75], [-2.2, -3.2, -1.1]]].forEach((pts, i) => decal(S, `scar ${i}`, whole, { pts, w: (t) => 0.17 * Math.sin(Math.PI * (0.15 + 0.75 * t)), seg: 6, line: true, m: 'scar', s: 0.7, place: headPlace, skin: one('head'), ao: 0, lift: 0.04 }));
  for (const [s, m] of SIDES) {
    const e = field([0.5, -4.1, -0.7], [3.3, -1.2, 1.3], 0.08); e.add(ell([0.95, 0.42, 0.37], EYE, eyeB));
    S.surface(`eye ${s}`, e, { place: m > 0 ? headPlace : headPlaceR, skin: one(`eye${s}`), tris: 170, ao: 0, colour: 1.6, paint: (p) => { const d = sub(p, EYE); const a = dot(eyeB[0], d) + 0.12; const b = dot(eyeB[2], d); return Math.hypot(a / 0.17, b / 0.3) < 1 ? { m: 'ink', s: 0 } : { m: 'eye', s: 1 - 0.75 * Math.hypot(a / 0.95, b / 0.42), glow: 0.4 }; } });
    const g = field([-2, -1.6, -1.6], [2, 1.6, 2], 0.13); g.add(ell([1.25, 0.6, 1.25], [0, 0, 0.4])); g.sub(ell([0.82, 0.5, 0.82], [0, -0.6, 0.45]), 0.12); const n = unit([m * 0.6, -0.8, 0.1]); const x = across([m, 0, 0.2], n); const z = cross(x, n);
    S.surface(`ear ${s}`, g, { place: placeAt(H([m * 3.75, 0.9, 1.35]), [x, mul(n, -1), z[2] > 0 ? z : mul(z, -1)], HEAD.k), skin: one(`ear${s}`), tris: 200, ao: 0.35, crease: 0.5, paint: (p, q, { cav }) => (p[1] < -0.02 ? (Math.hypot(p[0], p[2] - 0.45) < 0.8 ? { m: 'mask', s: 0.16 } : { m: 'face', s: 0.72 - 0.4 * cav }) : { m: 'mask', s: 0.5 }) });
    // the ragged cheeks: rows of cream running out over the dark neck, and a beard of it under the jaw
    const at = (z0, y) => { let q = 6; while (whole.at(q, y, z0) > 0.02 && q > 0) q -= 0.04; return q; };
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
      const z0 = 0.35 - i * 0.6 - r * 0.25; const y = (r ? 1.1 : 0.2) - 0.24 * i; const c = [at(z0, y), y, z0]; const nn = whole.grad(...c, 0.4); const dd = unit([0.05 - 0.05 * i, 1, -0.35 - 0.15 * i]); const L = 3.0 + 0.9 * R();
      const N = headPlace.n([nn[0] * m, nn[1], nn[2]]); const D = headPlace.n([dd[0] * m, dd[1], dd[2]]); shag(S, `cheek ${s}.${r}${i}`, { at: H([c[0] * m, c[1], c[2]]), dir: add(D, mul(N, 0.42)), end: D, out: N, L, W: 0.8, m: 'face', base: 0.72, tipS: r ? 0.72 : 0.86, tone: (R() - 0.5) * 0.06, skin: one('head') }, R, 2);
    }
  }
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.62; shag(S, `beard ${i}`, { at: H([x, -3.3 + 0.3 * Math.abs(x), -3.2]), dir: headPlace.n([x * 0.15, -0.1, -1]), end: headPlace.n([x * 0.1, 0.4, -1]), out: headPlace.n([x * 0.3, -1, 0]), L: 1.7 + 1.3 * R(), W: 0.55, seg: 3, m: 'face', base: 0.6, tipS: 0.72, skin: one('jaw') }, R, 3); }
}

function hat(S) {
  const skin = one('hat'); const f = field([-8.6, -7.8, -2.2], [8.6, 8, 7], 0.17);
  const brimZ = (x, y) => 0.044 * x * x - 0.02 * y * y * (y < 0 ? 0.6 : 0.8) + 0.12 * Math.sin(y * 1.2 + x * 0.8);
  f.add({ lo: f.lo, hi: [8.6, 8, 4.4], d: (x, y, z) => { const a = Math.atan2(y, x); const R0 = 1 + 0.025 * Math.sin(a * 5 + 1) + 0.02 * Math.sin(a * 13) - 0.13 * Math.exp(-(((a + 2.5) / 0.09) ** 2)) - 0.1 * Math.exp(-(((a - 0.6) / 0.08) ** 2)); const rho = Math.hypot(x / 7.5, y / (y < 0 ? 6.4 : 6.8)) / R0; return Math.max(Math.abs(z - brimZ(x, y)) * 0.93 - 0.36, (rho - 1) * 6.2); } });
  f.add({ lo: [-5, -5.2, -0.6], hi: [5, 5.2, 6.8], d: (x, y, z) => { const k = 1 - 0.03 * z; const a = (Math.hypot(x / (3.75 * k), y / (4.05 * k)) - 1) * 3.6 + 1.1; const b = z - 5.3 + 0.05 * y + 1.1; return Math.max(Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 1.1, -0.4 - z); } }, 0.6);
  f.sub(ell([1.0, 3.4, 1.7], [0, 0.2, 5.9]), 0.9); f.sub(both(ell([1.1, 1.8, 1.4], [3.7, -2.0, 4.2])), 1.0);
  S.surface('hat', f, { place: hatPlace, whole: true, tris: 1900, error: 0.03, crease: 0.9, ao: 0.4, skin, paint: (p, n, { cav, ridge }) => ({ m: 'hat', s: (n[2] < -0.4 && Math.hypot(p[0], p[1]) > 3.6 ? 0.24 : Math.hypot(p[0] / 7.5, p[1] / 6.5) > 0.93 ? 0.72 : 0.54) - 0.9 * cav + 0.45 * (ridge - 0.3) + 0.14 * n[2] + 0.06 * Math.sin(p[0] * 1.7 + p[1] * 1.1) }) });
  const ring = Array.from({ length: 27 }, (_, i) => { const a = ((i - 1) / 24) * Math.PI * 2; return hatPlace.p([Math.sin(a) * 3.76, -Math.cos(a) * 4.06, 1.15]); });
  S.sweep('hat band', { pts: ring, ease: (u) => (1 + u * 24) / 26, seg: 28, sides: 6, up: hatPlace.n([0, 0, 1]), caps: false, ao: 0.25, width: () => 0.24, thick: 0.78, paint: ({ top, t }) => ({ m: 'grey', s: 0.5 + 0.14 * top + 0.1 * Math.sin(((t * 26 - 1) / 24) * Math.PI * 8) }), skin });
}

function bandana(S) {
  const skin = (p) => { const h = 0.5 * ss(26.5, 30, p[2]); return [['chest', 1 - h], ['head', h]]; };
  const zc = (y) => 28.3 + 0.5 * (y + 2.4); const f = field([-8.8, -11.8, 18.2], [8.8, 6.4, 35.4], 0.24);
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const r = Math.hypot(x / 1.12, (y + 2.4) * 1.0); return Math.hypot((r - 5.7) * 0.95, (z - zc(y)) * 0.72) - 1.05; } });
  f.add({ lo: f.lo, hi: [8.6, -3, 27.6], d: (x, y, z) => { const t = clamp((27 - z) / 8.2); const half = mix(7.0, 0.25, t ** 0.95); const yc = -8.9 - 0.5 * Math.sin(Math.PI * 0.6 * t) + 0.06 * x * x; return Math.max(Math.abs(y - yc) - 0.62 * (1 - 0.4 * t), (Math.abs(x) - half) * 0.8, z - 27.4, 18.8 - z); } }, 0.9);
  f.warp(f.lo, f.hi, (x, y, z) => 0.32 * Math.sin((z - 0.13 * x * x + 0.3 * Math.sin(x)) * 1.9) * ss(0, -4, y) * ss(19, 21.5, z) + 0.22 * Math.sin((z - 0.5 * y) * 2.9) * ss(-3, 0, y));
  f.sub(THROAT.prim, 0.25);
  S.surface('bandana', f, { tris: 1300, crease: 0.9, ao: 0.35, whole: true, skin, paint: (p, n, { cav, ridge }) => (THROAT.in(p) < 1.08 ? { m: 'red', s: 0.12 } : { m: 'red', s: 0.62 - 0.9 * cav + 0.7 * (ridge - 0.3) + 0.16 * n[2] }) });
  const k = J.knot; const g = field(sub(k, [2.6, 2.6, 2.6]), add(k, [2.6, 2.6, 2.6]), 0.18); g.add(ell([1.35, 1.25, 1.3], k)); g.sub(cone(add(k, [0.4, -1.3, 1]), add(k, [0.9, -1.1, -1.2]), 0.13), 0.3);
  S.surface('knot', g, { tris: 180, ao: 0.3, skin, paint: (p, n, { cav }) => ({ m: 'red', s: 0.56 - 0.6 * cav + 0.2 * n[2] }) });
  [[[1.8, 1.0, 2.6], [3.2, 1.6, 5.4], 1.25], [[2.8, 1.0, 0.6], [5.8, 1.8, 1.6], 1.2]].forEach(([m, e, w], i) => S.sweep(`knot tail ${i}`, {
    pts: [add(k, [0.3, 0.2, 0]), add(k, mul(m, 0.62)), add(k, m), add(k, lerp3(m, e, 0.6)), add(k, e)], seg: 9, sides: 8, up: [0.1, -1, 0.3], round: 0.45, caps: false, ao: 0.25, width: (t) => w * Math.sin(Math.PI * (0.13 + 0.83 * t ** 0.9)) + 0.03, thick: (t) => 0.3 * (1 - 0.5 * t), bump: (t, a) => 0.1 * Math.sin(Math.cos(a) * 4 + t * 5),
    skin: (p, { t }) => { const q = ss(0, 0.35, t); return [['chest', 0.5 * (1 - q)], ['head', 0.5 * (1 - q)], [`knot${i}`, q]]; }, paint: ({ side: x, t, top }) => ({ m: 'red', s: 0.52 + 0.2 * Math.sin(x * 4 + t * 6 + i) - (top < -0.2 ? 0.14 : 0) }),
  }));
}

function wheat(S) {
  const a = J.wheat; const P = [add(a, [0.5, 0.9, 0.1]), a, add(a, [-1.6, -1.6, -0.1]), add(a, [-3.4, -2.8, -0.7]), add(a, [-5.0, -3.8, -1.8])]; const skin = one('wheat');
  S.sweep('stalk', { pts: P, seg: 9, sides: 5, up: [0, 0, 1], ao: 0.1, width: () => 0.17, paint: () => ({ m: 'rope', s: 0.72 }), skin });
  for (let i = 0; i < 7; i++) { const u = 0.64 + i * 0.055; const c = spline(P, Math.min(1, u)); const k = i % 2 ? 1 : -1; const d = unit([-1, -0.4, i === 6 ? -0.6 : -0.45 + k * 0.6]); S.sweep(`grain ${i}`, { pts: [c, add(c, mul(d, 0.7)), add(c, mul(d, 1.4))], seg: 4, sides: 5, up: [0, -1, 0], caps: false, ao: 0, width: (t) => 0.36 * Math.sin(Math.PI * (0.12 + 0.84 * t)), paint: ({ t, top }) => ({ m: 'rope', s: 0.66 + 0.2 * t + 0.1 * top }), skin }); }
}

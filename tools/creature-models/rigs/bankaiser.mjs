// Bankaiser's rig: the masked beast-swordsman. The model is a sculpt (sculpt/bankaiser.mjs) with its own smooth weights; every pivot comes from it.
//
// How it is posed: the feet stay planted by IK. The arms are not posed at all: a clip says where the cleaver is (`hold`: the grip's place, where the blade
// points, where its edge looks) and the right arm is solved to carry it, elbow, wrist and the roll of the forearm included; the left hand has places of its
// own or closes round the grip under the right one. All that hangs (coat, scarf, mane, tail, chain ends, bow) follows by itself through springs
// (lib/spring.mjs) under the clip's wind. `getsuga` is its signature: 3.6 s, played at its own speed; the cut lands at 1.61 s.
import { BLADE, GRIP, HAND_L, J, TAIL, TAIL_JOINTS } from '../sculpt/bankaiser.mjs';
import { K, TAU, clamp01, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { add, cross, dot, euler, lerp, matR, mm, mul, mv, sub, tr, unit } from './lib/limbs.mjs';
import { planted } from './lib/pose.mjs';
import { skeleton, springs } from './lib/spring.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [3, s === 'L' ? -17 : 17, 0] }, { name: `ear${s}`, parent: 'head', at: J.ear[s] }]),
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
  { name: 'claw1', parent: 'handL', at: J.claw[0] }, { name: 'claw2', parent: 'claw1', at: J.claw[1] },
  { name: 'blade', parent: 'handR', at: J.blade }, { name: 'pommel1', parent: 'blade', at: J.pommel[0] }, { name: 'pommel2', parent: 'pommel1', at: J.pommel[1] },
  { name: 'crest', parent: 'head', at: J.crest }, { name: 'mane1', parent: 'head', at: J.mane[0] }, { name: 'mane2', parent: 'mane1', at: J.mane[1] },
  ...SIDES.flatMap((s) => [{ name: `coat${s}1`, parent: 'body', at: J.coat[s][0] }, { name: `coat${s}2`, parent: `coat${s}1`, at: J.coat[s][1] }]), { name: 'coatB', parent: 'body', at: J.coatB },
  ...J.scarf.map((at, i) => ({ name: `scarf${i + 1}`, parent: i ? `scarf${i}` : 'chest', at })),
  ...tails.map((name, i) => ({ name, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })),
  { name: 'chainN', parent: 'chest', at: J.chainN }, ...SIDES.map((s) => ({ name: `chain${s}`, parent: `fore${s}`, at: J[`chain${s}`] })), { name: 'bow', parent: 'body', at: J.bow },
];
const SK = skeleton(joints);
const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));

// ---- arms that carry things --------------------------------------------------------------------------------------------------------------

const cols = (x, y, z) => tr([x, y, z]);                       // a matrix whose columns are the three
const quat = (M) => { const t = M[0][0] + M[1][1] + M[2][2]; const q = t > 0 ? (() => { const s = Math.sqrt(t + 1) * 2; return [(M[2][1] - M[1][2]) / s, (M[0][2] - M[2][0]) / s, (M[1][0] - M[0][1]) / s, s / 4]; })() : (() => { const i = M[0][0] > M[1][1] && M[0][0] > M[2][2] ? 0 : M[1][1] > M[2][2] ? 1 : 2; const j = (i + 1) % 3; const k = (i + 2) % 3; const s = Math.sqrt(1 + M[i][i] - M[j][j] - M[k][k]) * 2; const r = [0, 0, 0, 0]; r[i] = s / 4; r[j] = (M[j][i] + M[i][j]) / s; r[k] = (M[k][i] + M[i][k]) / s; r[3] = (M[k][j] - M[j][k]) / s; return r; })(); const l = Math.hypot(...q); return q.map((v) => v / l); };
const matQ = ([x, y, z, w]) => [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]];
const slerp = (a, b, t) => { let d = a.reduce((s, v, i) => s + v * b[i], 0); const o = d < 0 ? -1 : 1; d = Math.min(1, Math.abs(d)); const th = Math.acos(d); if (th < 1e-4) return b; const s = Math.sin(th); return a.map((v, i) => (Math.sin((1 - t) * th) * v + o * Math.sin(t * th) * b[i]) / s); };
const spin = (axis, ang) => { const [x, y, z] = axis; const c = Math.cos(ang); const s = Math.sin(ang); const t = 1 - c; return [[c + x * x * t, x * y * t - z * s, x * z * t + y * s], [y * x * t + z * s, c + y * y * t, y * z * t - x * s], [z * x * t - y * s, z * y * t + x * s, c + z * z * t]]; };
const level = (d, e) => { const x = unit(d); const y = unit(sub(e, mul(x, dot(e, x)))); return cols(x, y, cross(x, y)); };

const ARM = Object.fromEntries(SIDES.map((s) => { const sh = J.shoulder[s]; const el = J.elbow[s]; const wr = J.wrist[s]; const u = unit(sub(el, sh)); const f = unit(sub(wr, el)); const h = unit(cross(u, f)); const to = unit(sub(wr, sh)); const b = sub(el, sh); return [s, { sh, el, wr, a: Math.hypot(...b), b: Math.hypot(...sub(wr, el)), f, U: cols(u, h, cross(u, h)), F: cols(f, h, cross(f, h)), pole: unit(sub(b, mul(to, dot(b, to)))) }]; }));
/** Bends an arm so that its hand comes to `wrist` turned by `H` (both in the creature's frame); the elbow leans to `pole` (the chest's frame), the shoulder lifts by `shrug`. */
function reach(pose, s, wrist, H, pole = ARM[s].pole, shrug = [0, 0, 0]) {
  const A = ARM[s]; const C = SK.world(pose, 'chest'); const T = sub(add(mv(tr(C.R), sub(wrist, C.p)), J.chest), shrug);
  const to = sub(T, A.sh); const d = Math.min((A.a + A.b) * 0.996, Math.max(Math.abs(A.a - A.b) + 0.05, Math.hypot(...to))); const dir = unit(to);
  let q = sub(pole, mul(dir, dot(pole, dir))); if (Math.hypot(...q) < 0.05) q = sub([0, 0.4, -1], mul(dir, dot([0, 0.4, -1], dir))); q = unit(q);
  const x = (A.a * A.a - A.b * A.b + d * d) / (2 * d); const k = Math.sqrt(Math.max(0, A.a * A.a - x * x)); const el = add(mul(dir, x), mul(q, k)); const fore = sub(mul(dir, d), el);
  const h = unit(cross(q, dir)); const u = unit(el); const f = unit(fore);
  const Ru = mm(cols(u, h, cross(u, h)), tr(A.U)); let Rf = mm(tr(Ru), mm(cols(f, h, cross(f, h)), tr(A.F)));
  let Rh = mm(tr(mm(C.R, mm(Ru, Rf))), H);
  // the roll of the hand runs up the forearm, as bones do it
  const w = quat(Rh); let roll = 2 * Math.atan2(w[0] * A.f[0] + w[1] * A.f[1] + w[2] * A.f[2], w[3]); if (roll > Math.PI) roll -= TAU; if (roll < -Math.PI) roll += TAU;
  const part = spin(A.f, roll * 0.5); Rf = mm(Rf, part); Rh = mm(tr(part), Rh);
  return { [`arm${s}`]: { r: euler(Ru), p: shrug }, [`fore${s}`]: { r: euler(Rf) }, [`hand${s}`]: { r: euler(Rh) } };
}

/** How far a fist turns about the handle for its wrist (now at [y, z] across it) to lie towards `to`. */
const about = (to, [y, z]) => { const a = Math.atan2(to[2], to[1]) - Math.atan2(z, y); return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };

const G0 = cols(GRIP.d, GRIP.e, GRIP.n); const H0 = cols(...HAND_L);
const POLE = { R: ARM.R.pole, L: ARM.L.pole };
const EASE = { s: smooth, l: clamp01, i: (x) => clamp01(x) ** 2.2, o: (x) => 1 - (1 - clamp01(x)) ** 2.2, io: (x) => { const t = clamp01(x); return t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2; } };
/** Between two keys: [share, a, b]. A key's last field may name its ease (how it is reached). */
function between(t, keys) { let i = 0; while (i < keys.length - 1 && t > keys[i + 1].t) i++; const a = keys[i]; const b = keys[Math.min(i + 1, keys.length - 1)]; return [a === b || b.t === a.t ? 0 : EASE[b.ease ?? 's']((t - a.t) / (b.t - a.t)), a, b]; }
/** A place given in the chest's frame (`in: 'chest'`, the default) or the creature's (`in: 'world'`). */
const placed = (pose, k, at, M) => { if (k.in === 'world') return [at, M]; const C = SK.world(pose, 'chest'); return [add(C.p, mv(C.R, sub(at, J.chest))), mm(C.R, M)]; };
const REST = { g: GRIP.at, d: GRIP.d, e: GRIP.e }; const HANG = { w: J.wrist.L, y: HAND_L[1], z: HAND_L[2] };
/**
 * Both arms at time t. `right` keys: { t, g: the grip, d: to the point, e: the edge, pole, to: the side of the handle the wrist is on, in, ease }, any left out as at rest. `left` keys: { t, w: the
 * wrist, y: along the fingers, z: the back of the hand, pole, curl, in, ease }, or { t, grip: true, to } to close round the handle, its wrist on the side of the point `to`.
 */
function hold(pose, t, right, left = [{ t: 0 }], lift = 0) {
  const [u, a, b] = between(t, right); const at = (k) => { const q = { ...REST, ...k }; const [g, M] = placed(pose, q, q.g, level(q.d, q.e)); return { g, q: quat(M), pole: q.pole ?? POLE.R, roll: k.to ? about(mv(tr(M), sub(k.to, g)), [-2.6, -1.5]) : 0 }; };
  const A = at(a); const B = at(b); const g = lerp(A.g, B.g, u); const M = matQ(slerp(A.q, B.q, u)); const roll = A.roll + (B.roll - A.roll) * u; const H = mm(mm(M, spin([1, 0, 0], roll)), tr(G0));
  const out = reach(pose, 'R', add(g, mv(H, sub(J.wrist.R, GRIP.at))), H, unit(lerp(A.pole, B.pole, u)), [-0.1 * lift, 0, lift]);
  out.blade = { r: euler(mm(mm(G0, spin([1, 0, 0], -roll)), tr(G0))) };   // the fist may turn about the handle: the blade then turns back in it
  // the left one: where the grip really ended up counts
  const full = { ...pose, ...out }; const bl = SK.world(full, 'blade'); const BM = mm(bl.R, G0);
  const [v, c, d] = between(t, left);
  const lat = (k) => {
    if (k.grip) { const c0 = add(bl.p, mv(BM, [BLADE.left, 0, 0])); const L = mm(BM, spin([1, 0, 0], k.to ? about(mv(tr(BM), sub(k.to, c0)), [-2.75, 1.5]) : 0)); return { w: sub(c0, mv(L, [0, 2.75, -1.5].map((x) => x * 1.06))), q: quat(L), pole: k.pole ?? [0.5, 0.3, -1], curl: 1 }; }
    const q = { ...HANG, ...k }; const y = unit(q.y); const z = unit(sub(q.z, mul(y, dot(q.z, y)))); const [w, M1] = placed(pose, q, q.w, cols(cross(y, z), y, z)); return { w, q: quat(M1), pole: q.pole ?? POLE.L, curl: q.curl ?? 0 };
  };
  const C = lat(c); const E = lat(d); const Hl = mm(matQ(slerp(C.q, E.q, v)), tr(H0)); const curl = C.curl + (E.curl - C.curl) * v;
  return { ...out, ...reach(pose, 'L', lerp(C.w, E.w, v), Hl, unit(lerp(C.pole, E.pole, v)), [0.1 * lift, 0, lift]), claw1: { r: bend(78 * curl) }, claw2: { r: bend(88 * curl) } };
}

/** The fingers' joints shut about the hand's own cross axis. */
const bend = (deg) => euler(spin(HAND_L[0], (-deg * Math.PI) / 180));

/** The head looks where the clip says (degrees in the creature's own frame), whatever the chest does under it. */
const gaze = (pose, r) => { const C = SK.world(pose, 'chest'); return { head: { r: euler(mm(tr(C.R), matR(r))) } }; };
/** Eyes: 0 as sculpted, 1 shut, below 0 torn open. */
const eyes = (x = 0) => Object.fromEntries(SIDES.map((s) => { const v = x > 0 ? 1 - 0.95 * Math.min(1, x) : 1; const w = x < 0 ? 1 - x : 1; return [`eye${s}`, { s: [w, x > 0.6 ? 0.3 : 1, v * w] }]; }));
const ears = (back = 0, out = 0) => ({ earL: { r: [-back, out, 0] }, earR: { r: [-back, -out, 0] } });

// ---- what follows by itself ---------------------------------------------------------------------------------------------------------------

const end = (p, d, L) => add(p, mul(unit(d), L));
const LOOSE = {
  crest: { tip: end(J.crest, [0.1, 0.55, 0.9], 6), k: 220, c: 11, most: 36 }, mane1: { tip: end(J.mane[0], [0, 1, 0.15], 6), k: 190, c: 11, most: 34, out: [[0, 1, 0], -2.4] }, mane2: { tip: end(J.mane[1], [0, 0.7, -0.7], 5), k: 140, c: 9, most: 45, out: [[0, 1, 0], -1.4] },
  coatL1: { tip: J.coat.L[1], k: 110, c: 8, most: 78, out: [[0.9, 0.2, 0], -0.12] }, coatL2: { tip: end(J.coat.L[1], [0.6, 0.15, -0.8], 7), k: 60, c: 6, most: 92, out: [[0.9, 0.2, 0], -0.3], floor: 3 },
  coatR1: { tip: J.coat.R[1], k: 110, c: 8, most: 78, out: [[-0.9, 0.2, 0], -0.12] }, coatR2: { tip: end(J.coat.R[1], [-0.6, 0.15, -0.8], 7), k: 60, c: 6, most: 92, out: [[-0.9, 0.2, 0], -0.3], floor: 3 },
  coatB: { tip: end(J.coatB, [0.1, 0.55, -0.85], 13), k: 75, c: 7, most: 66, out: [[0, 1, 0], -1.4], floor: 3 },
  scarf1: { tip: J.scarf[1], k: 120, c: 10, most: 60, out: [[0, 1, 0], -0.5] }, scarf2: { tip: J.scarf[2], k: 80, c: 8, most: 55, out: [[0, 1, 0], -1.2] }, scarf3: { tip: end(J.scarf[2], [1, 0.1, -0.1], 7), k: 60, c: 6.5, most: 65, out: [[0, 1, 0], -2.4] },
  ...Object.fromEntries(tails.map((n, i) => [n, { tip: i < TAIL_JOINTS - 1 ? J.tail[i + 1] : TAIL.at(-1), k: 300 - i * 30, c: 19 - i * 1.6, most: 18 + i * 3 }])),
  chainN: { tip: end(J.chainN, [0.75, 0.2, 0.55], 6), k: 90, c: 6, most: 70 }, chainL: { tip: end(J.chainL, [0.4, 0, 1], 4), k: 110, c: 7, most: 34 }, chainR: { tip: end(J.chainR, [0, -0.2, -1], 4), k: 70, c: 5, most: 60, floor: 1.2 },
  pommel1: { tip: J.pommel[1], k: 80, c: 5, most: 100, floor: 1.2 }, pommel2: { tip: end(J.pommel[1], [0.2, 0, -1], 3.5), k: 60, c: 4.5, most: 80, floor: 1.2 }, bow: { tip: end(J.bow, [0, -0.2, -1], 5), k: 120, c: 7, most: 60, out: [[0, -1, 0], -0.4] },
};
/** How much wind each thing catches (light cloth much, a tail little). */
const CATCH = { crest: 1.0, mane1: 0.9, mane2: 0.9, coatL1: 1.0, coatR1: 1.0, coatL2: 1.0, coatR2: 1.0, coatB: 0.9, scarf1: 0.9, scarf2: 1.1, scarf3: 1.2, chainN: 0.55, chainL: 0.4, chainR: 0.6, pommel1: 0.8, pommel2: 0.9, bow: 0.8, ...Object.fromEntries(tails.map((n, i) => [n, 0.2 + 0.08 * i])) };
const ORDER = Object.fromEntries(Object.keys(LOOSE).map((n, i) => [n, i]));
/** A breeze off its right side, with whole gusts per loop. */
const breeze = (T, g = 1) => (t, n) => { const u = t / T; const p = ORDER[n] * 0.37; const k = CATCH[n] * g; const w = 0.5 + 0.5 * osc(u, 1, p * 0.2) + 0.4 * osc(u, 3, p); return [k * 62 * w, k * (26 * w + 16 * osc(u, 2, p)), k * (20 * osc(u, 3, p + 0.3) + 10 * osc(u, 5, p))]; };
/** Things that hang by a hand or arm stay plumb: turn back what is above them. */
function plumb(pose) {
  const out = {};
  for (const [n, share] of [['pommel1', 1], ['chainR', 0.85], ['chainL', 0.85]]) { const P = SK.world(pose, SK.at.get(n).parent).R; out[n] = { r: euler(matQ(slerp([0, 0, 0, 1], quat(tr(P)), share))) }; }
  return out;
}
const dress = (c) => ({ ...c, pose: (t, u) => { const p = c.pose(t, u); return merge(p, plumb(p)); } });
const follow = springs(joints, LOOSE);

// ---- the clips ------------------------------------------------------------------------------------------------------------------------------

/** One foot of a stride: v runs 0..1, planted for `down` of it. */
const stride = (v, s, A, down = 0.6) => {
  const x = (s === 'L' ? -1 : 1) * 1.7; const y0 = (J.ankle.L[1] + J.ankle.R[1]) / 2 - J.ankle[s][1];
  if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.6 * smooth((q - 0.8) / 0.2)], r: [-8 * smooth(1 - q / 0.16) + 15 * smooth((q - 0.76) / 0.24), 0, 0] }; }
  const q = (v - down) / (1 - down); return { p: [x * (1 - 0.3 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.6 * (1 - q) + 2.6 * Math.sin(Math.PI * q)], r: [K(q, [[0, 15], [0.4, 28], [0.85, -6], [1, -8]]), 0, 0] };
};
const v3 = (a, k) => a.map((x) => x * k);

const raw = {
  // It breathes like something that is waiting to be let go: the chest rises, the cleaver rides on the shoulder, the claw works
  idle: {
    seconds: 4, loop: true, wind: breeze(4),
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.24, 9], [0.46, 9], [0.56, -7], [0.82, -7], [0.94, 0]]);
      const pose = { ...stance([0.45 * osc(u, 1), 0, -0.45 - 0.28 * osc(u, 2, 0.25)], [0, 0.5 * osc(u, 1), 0]), body: { r: [0.7 * br, -0.5 * osc(u, 1), 1.0 * osc(u, 1, 0.1)] }, chest: { r: [-1.8 * osc(u, 2, 0.06), 0, 1.6 * osc(u, 1, 0.1)] } };
      return {
        ...pose, head: { r: [1.5 * osc(u, 2, 0.32), look * 0.3, look] }, jaw: { r: [1.5 + 2.2 * osc(u, 2, 0.4), 0, 0] }, ...eyes(blinks(u, [[0.34, 0.375], [0.87, 0.9]])), ...ears(7 * win(u, 0.4, 0.5, 0.03) + 5 * win(u, 0.74, 0.8, 0.02), 1.5 * osc(u, 1)),
        ...hold(pose, 0, [{ t: 0, g: add(GRIP.at, [0, -0.12 * osc(u, 2, 0.18), 0.28 * osc(u, 2, 0.12)]), d: add(GRIP.d, [0, 0, 0.02 * osc(u, 2, 0.2)]) }], [{ t: 0, w: add(J.wrist.L, [0.3 * osc(u, 1, 0.3), 0.3 * osc(u, 2, 0.2), 0.35 * osc(u, 2, 0.1)]), curl: 0.1 + 0.12 * osc(u, 2, 0.35) }]),
        tail1: { r: [2 * osc(u, 1), 0, 3 * osc(u, 1, 0.2)] }, tail3: { r: [0, 0, 4 * osc(u, 1, 0.05)] }, tail5: { r: [3 * osc(u, 2, 0.1), 0, 7 * osc(u, 1, -0.1)] },
      };
    },
  },

  // it walks as if nobody could stop it: shoulders rolling, the coat behind it
  walk: {
    seconds: 0.96, loop: true, wind: (t, n) => add(breeze(0.96, 0.5)(t, n), v3([0, 130, 30], CATCH[n])),
    pose: (t, u) => {
      const s = osc(u, 1, 0.22); const f = (q) => stride((((u + (q === 'L' ? 0 : 0.5)) % 1) + 1) % 1, q, 4.5);
      const pose = { ...stance([0.9 * osc(u, 1, 0.02), -0.4, -0.8 + 0.42 * osc(u, 2, -0.05)], [3, 1.6 * s, 2.5 * s], { L: f('L'), R: f('R') }), body: { r: [2, -1.2 * s, -3 * s] }, chest: { r: [3, 0, -6 * s] } };
      return {
        ...pose, ...gaze(pose, [2 + 1.2 * osc(u, 2, 0.1), 0, 1.2 * s]), jaw: { r: [2, 0, 0] }, ...eyes(0.08), ...ears(6, 0),
        ...hold(pose, 0, [{ t: 0, g: add(GRIP.at, [0, 0, 0.3 * osc(u, 2, 0.15)]) }], [{ t: 0, w: add(J.wrist.L, [0.3, -2.6 * s + 0.4, 0.8 * Math.abs(s)]), curl: 0.2 }]),
        tail1: { r: [0, 0, -7 * s] }, tail3: { r: [0, 0, -6 * osc(u, 1, 0.08)] },
      };
    },
  },

  // fidget: the head swings slowly to one side, then the other, the gold eye first
  idle_look: {
    seconds: 2.6, wind: breeze(2.6),
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.12, 1], [0.8, 1], [0.94, 0]]); const y = K(u, [[0.06, 0], [0.2, 1], [0.44, 1], [0.56, -1], [0.78, -1], [0.92, 0]]);
      const pose = { ...stance([0.6 * y, -0.4 * on, -0.45 - 0.4 * on + 0.12 * osc(u, 2)]), body: { r: [1 * on, 0, 3 * y] }, chest: { r: [1.5 * on, 0, 5 * y] } };
      return { ...pose, head: { r: [1.5 * on, 5 * y, 21 * y] }, jaw: { r: [1.5 + 5 * win(u, 0.5, 0.62, 0.03), 0, 0] }, ...eyes(0.25 * on * win(u, 0.1, 0.5, 0.06)), ...ears(9 * win(u, 0.46, 0.6, 0.04), 0), ...hold(pose, 0, [{ t: 0 }], [{ t: 0, curl: 0.25 * on }]), tail4: { r: [0, 0, 12 * y] } };
    },
  },

  // fidget: the cleaver comes off the shoulder, hangs a moment, and drops back on it with its whole weight
  idle_shoulder: {
    seconds: 2.8, wind: breeze(2.8),
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.16, 0.5], [0.34, 1], [0.5, 1], [0.64, 0]]); const thud = win(u, 0.62, 0.82, 0.05) * Math.exp(-Math.max(0, u - 0.66) * 14); const dip = win(u, 0.02, 0.24, 0.1);
      const pose = { ...stance([-0.5 * up, 0, -0.45 - 0.5 * dip + 0.3 * up - 1.5 * thud], [0, -1.5 * up, 0]), body: { r: [-1 * up + 3 * thud, -2 * up, -4 * up] }, chest: { r: [-3 * up + 4 * thud, -2 * up + 3 * thud, -6 * up] } };
      return {
        ...pose, ...gaze(pose, [-2 * up + 3 * thud, -5 * up, 5 * up]), jaw: { r: [2 + 9 * thud, 0, 0] }, ...eyes(0.5 * thud), ...ears(12 * thud, 0),
        ...hold(pose, u, [{ t: 0 }, { t: 0.16, g: [-12.4, -6.4, 28.2], d: [0.5, 0.55, 0.68], e: [-0.4, -0.5, 0.6] }, { t: 0.36, g: [-12.6, -6.0, 28.6], d: [0.02, 0.32, 0.95], e: [-0.2, -0.9, 0.3] }, { t: 0.5, g: [-12.5, -6.2, 28.4], d: [0.08, 0.36, 0.93], e: [-0.2, -0.9, 0.3] }, { t: 0.65, ease: 'i' }, { t: 0.7, g: add(GRIP.at, [0, 0, 0.5]), d: add(GRIP.d, [-0.02, 0, 0.07]), ease: 'o' }, { t: 0.78, ease: 'i' }], [{ t: 0 }, { t: 0.4, curl: 0.35 }, { t: 0.66, curl: 0.05 }, { t: 1 }]),
      };
    },
  },

  // fidget: it lifts the free claw before its eyes, spreads it, and shuts it on something only it can see
  idle_claw: {
    seconds: 3.2, wind: breeze(3.2, 1.2),
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.95, 0]]); const shut = K(u, [[0.5, 0], [0.56, 1], [0.76, 1], [0.86, 0]]); const q = Math.sin(TAU * 13 * u) * win(u, 0.55, 0.76, 0.05);
      const pose = { ...stance([0.4 * on, 0, -0.45 - 0.5 * on]), body: { r: [1 * on, 0, -3 * on] }, chest: { r: [2 * on, 0, -7 * on + 0.4 * q] } };
      return {
        ...pose, ...gaze(pose, [5 * on, 5 * on, 11 * on]), jaw: { r: [2 + 8 * shut, 0, 0] }, ...eyes(0.35 * on - 0.15 * shut), ...ears(10 * shut, 0),
        ...hold(pose, u, [{ t: 0 }], [{ t: 0 }, { t: 0.22, w: [9.2, -8.6, 23.4], y: [-0.2, -0.25, 1], z: [0.5, -0.85, 0], pole: [0.7, 0.2, -1], curl: 0.15 }, { t: 0.36, w: [9.0, -8.8, 23.8], y: [-0.35, -0.2, 1], z: [0.75, -0.6, 0], pole: [0.7, 0.2, -1], curl: -0.12 }, { t: 0.5, w: [9.0, -8.8, 23.8], y: [-0.2, -0.3, 1], z: [0.4, -0.9, 0], pole: [0.7, 0.2, -1], curl: -0.16 }, { t: 0.56, w: [8.8, -9.0, 23.4], y: [-0.2, -0.3, 1], z: [0.4, -0.9, 0], pole: [0.7, 0.2, -1], curl: 0.95, ease: 'i' }, { t: 0.76, w: [8.8, -9.0, 23.4], y: [-0.2, -0.3, 1], z: [0.4, -0.9, 0], pole: [0.7, 0.2, -1], curl: 0.95 }, { t: 0.95 }]),
      };
    },
  },

  // battle: the cleaver goes right back over the shoulder, the free claw measures the foe
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.9);
      const pose = { ...stance([-1.2 * w, 1.6 * w, -0.45 - 1.9 * w], [-2 * w, 0, -7 * w]), body: { r: [-2 * w, 0, -12 * w] }, chest: { r: [-3 * w, 0, -18 * w] } };
      return { ...pose, ...gaze(pose, [3 * w, 0, 0]), jaw: { r: [2 + 7 * w, 0, 0] }, ...eyes(0.25 * w), ...ears(14 * w, 0), ...hold(pose, u, [{ t: 0 }, { t: 0.92, g: [-10.8, 0.6, 32.6], d: [-0.12, 0.82, 0.55], e: [0.1, -0.5, 0.85], pole: [-1, 0.2, -0.4] }], [{ t: 0 }, { t: 0.9, w: [6.5, -11.6, 25.6], y: [-0.15, -0.9, 0.35], z: [0.25, 0.3, 0.9], pole: [1, 0, -0.6] }]) };
    },
  },

  // battle: one step and a cut from the shoulder through the foe; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.1, 0], [0.42, 1], [0.66, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.34, 0]]); const step = K(u, [[0.02, 0], [0.36, 1], [0.7, 1], [1, 0]]); const air = win(u, 0.02, 0.36, 0.14) + win(u, 0.72, 0.98, 0.12);
      const pose = { ...stance([-1.2 * pre + 0.6 * hit, 1.6 * pre - 3.4 * hit, -0.45 - 1.9 * pre - 2.4 * hit], [-2 * pre + 6 * hit, 0, -7 * pre + 8 * hit], { R: { p: [0.6 * step, -5.0 * step, 1.4 * air], r: [-10 * air, 0, 0] } }), body: { r: [-2 * pre + 7 * hit, 0, -12 * pre + 13 * hit] }, chest: { r: [-3 * pre + 9 * hit, 0, -18 * pre + 21 * hit] } };
      return {
        ...pose, ...gaze(pose, [3 * pre + 3 * hit, 0, 0]), jaw: { r: [9 + 24 * hit, 0, 0] }, ...eyes(0.25 * pre - 0.15 * hit), ...ears(14, 0),
        ...hold(pose, u, [{ t: 0, g: [-10.8, 0.6, 32.6], d: [-0.12, 0.82, 0.55], e: [0.1, -0.5, 0.85], pole: [-1, 0.2, -0.4] }, { t: 0.2, g: [-9.6, -5.6, 34.2], d: [0.0, 0.1, 1], e: [0.2, -1, 0.1], pole: [-1, 0, -0.4], ease: 'i' }, { t: 0.4, in: 'world', g: [-3.4, -13.4, 20.4], d: [0.12, -1, 0.02], e: [0.35, 0, -0.94], pole: [-0.9, 0.3, -0.6], ease: 'l' }, { t: 0.56, in: 'world', g: [0.6, -12.6, 15.4], d: [0.6, -0.76, -0.3], e: [0.55, 0.1, -0.8], pole: [-0.9, 0.3, -0.6], ease: 'o' }, { t: 0.7, in: 'world', g: [0.8, -12.4, 15.0], d: [0.64, -0.72, -0.31], e: [0.55, 0.1, -0.8], pole: [-0.9, 0.3, -0.6] }, { t: 1, d: [0.4, 0.2, 0.9], g: [-12, -6.4, 26.4] }],
          [{ t: 0, w: [6.5, -11.6, 25.6], y: [-0.15, -0.9, 0.35], z: [0.25, 0.3, 0.9], pole: [1, 0, -0.6] }, { t: 0.4, w: [13.2, 3.4, 21.6], y: [0.5, 0.3, -0.7], z: [0.8, -0.4, 0.4], pole: [0.4, 1, 0], curl: 0.2 }, { t: 0.7, w: [13.2, 3.4, 21.0], y: [0.5, 0.3, -0.7], z: [0.8, -0.4, 0.4], pole: [0.4, 1, 0], curl: 0.2 }, { t: 1 }]),
      };
    },
  },

  // battle: hit. The mask snaps aside, the cleaver is thrown off the shoulder
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.35]]); const sh = shake(u, 5);
      const pose = { ...stance([0.5 * sh, 2.0 * k, -0.45 - 1.3 * k], [-4 * k, 0, 2 * sh]), body: { r: [-7 * k, 2 * sh, 0] }, chest: { r: [-9 * k, 0, 5 * sh + 6 * k] } };
      return { ...pose, head: { r: [-11 * k, 13 * k + 5 * sh, 6 * sh - 14 * k] }, jaw: { r: [21 * k, 0, 0] }, ...eyes(u > 0.06 ? 0.85 : 0), ...ears(24 * k, 0), ...hold(pose, k, [{ t: 0 }, { t: 1, g: [-14.0, -4.0, 26.4], d: [-0.05, 0.75, 0.65], e: [-0.5, -0.5, 0.6] }], [{ t: 0 }, { t: 1, w: [15.6, -3.4, 24.6], y: [0.6, -0.7, 0.4], z: [0.3, 0.3, 0.9], pole: [0.4, 0.4, -1], curl: -0.1 }]), tail1: { r: [10 * k, 0, 0] } };
    },
  },

  // battle: a smaller blow, caught on the flat of the cleaver
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      const pose = { ...stance([0, 1.5 * k, -0.45 - 1.5 * k], [0, 0, 0]), body: { r: [3 * k, 0, 0] }, chest: { r: [4 * k, 0, 6 * k] } };
      return { ...pose, ...gaze(pose, [3 * k, 0, 0]), jaw: { r: [1.5, 0, 0] }, ...eyes(0.45 * k), ...ears(18 * k, 0), ...hold(pose, k, [{ t: 0 }, { t: 0.5, g: [-11.4, -8.6, 23.4], d: [0.45, 0.1, 0.9], e: [-0.8, -0.2, 0.4] }, { t: 1, g: [-9.4, -9.6, 18.4], d: [0.78, -0.12, 0.62], e: [-0.62, 0.05, 0.78], pole: [-1, 0.2, -0.5] }], [{ t: 0 }, { t: 1, w: [8.4, -9.4, 26.2], y: [-0.5, -0.45, 0.75], z: [0.3, 0.75, 0.65], pole: [1, 0, -0.5], curl: 0.1 }]) };
    },
  },

  // battle: beaten. The cleaver falls first; it goes down on a knee behind it, and the fire goes out of it
  faint: {
    seconds: 0.9, wind: () => [0, 0, 0],
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.14) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      const pose = { ...stance([0.8 * sway + 0.6 * d, 1.4 * jolt + 0.4 * d, -0.45 - 7.4 * d], [7 * d, 2 * sway, 0], { R: { p: [0.4 * d, 4.6 * d, 2.7 * d], r: [24 * d, 0, -6 * d] }, L: { p: [0.6 * d, -1.8 * d, 0], r: [0, 0, 6 * d] } }), body: { r: [-6 * jolt + 9 * d, 0, 0] }, chest: { r: [-7 * jolt + 13 * d, 3 * d, 4 * sway] } };
      return {
        ...pose, head: { r: [-12 * jolt + 9 * d, -13 * d, 6 * sway + 4 * d] }, jaw: { r: [16 * jolt + 12 * d, 0, 0] }, ...eyes(Math.max(d * 1.6 - 0.2, jolt * 0.8)), ...ears(18 * jolt + 26 * d, 10 * d),
        ...hold(pose, u, [{ t: 0 }, { t: 0.16, g: [-13.6, -5.4, 25.4], d: [-0.25, 0.4, 0.88], e: [-0.5, -0.8, 0.2] }, { t: 0.42, in: 'world', g: [-14.6, -9.2, 11.4], d: [-0.3, -0.8, 0.5], e: [-0.4, -0.5, -0.7], pole: [-1, 0.3, -0.3], ease: 'i' }, { t: 0.62, in: 'world', g: [-12.8, -10.2, 3.6], d: [-0.42, -0.9, 0.0], e: [-0.85, 0.45, -0.12], pole: [-1, 0.4, -0.1], ease: 'i' }, { t: 0.7, in: 'world', g: [-12.8, -10.2, 3.9], d: [-0.42, -0.9, 0.03], e: [-0.85, 0.45, -0.12], pole: [-1, 0.4, -0.1] }, { t: 0.78, in: 'world', g: [-12.8, -10.2, 3.6], d: [-0.42, -0.9, 0.0], e: [-0.85, 0.45, -0.12], pole: [-1, 0.4, -0.1] }],
          [{ t: 0 }, { t: 0.18, w: [14.6, -2.6, 23], y: [0.6, -0.7, 0.3], z: [0.3, 0.3, 0.9], curl: 0 }, { t: 0.7, in: 'world', w: [8.6, -9.4, 5.2], y: [0.05, -0.97, -0.24], z: [0.0, -0.24, 0.97], pole: [1, 0.3, 0.1], curl: 0.16 }]),
        tail1: { r: [22 * d, 0, 0] }, tail2: { r: [10 * d, 0, 0] }, coatB: { r: [20 * d, 0, 0] }, coatL1: { r: [0, -16 * d, 0] }, coatR1: { r: [0, 16 * d, 0] }, coatL2: { r: [0, -24 * d, 0] }, coatR2: { r: [0, 24 * d, 0] },
      };
    },
  },

  // battle / evolution: the cleaver to the sky and a roar
  celebrate: {
    seconds: 0.6, wind: (t, n) => v3([0, 40, 520 * win(t / 0.6, 0.2, 0.95, 0.12)], CATCH[n]),
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.14, 0], [0.34, 1], [0.84, 1], [1, 0]]); const q = Math.sin(TAU * 7 * u) * k;
      const pose = { ...stance([0.12 * q, 0, -0.45 - 1.8 * g + 0.25 * k]), body: { r: [5 * g - 5 * k, 0, 0.5 * q] }, chest: { r: [7 * g - 9 * k, 0, 0.8 * q - 4 * k] } };
      return { ...pose, ...gaze(pose, [6 * g - 9 * k, 0, 1.1 * q]), jaw: { r: [30 * k + 2 * q, 0, 0] }, ...eyes(0.5 * g - 0.2 * k), ...ears(12 * k, 4 * k), ...hold(pose, u, [{ t: 0 }, { t: 0.18, g: [-13.0, -6.4, 24.6], d: [0.2, 0.45, 0.85], e: [-0.6, -0.6, 0.3] }, { t: 0.36, g: [-11.0, -2.6, 36.0], d: [-0.12, 0.1, 1], e: [-0.2, -1, 0.1], pole: [-1, 0.2, -0.3] }, { t: 0.84, g: [-11.0, -2.6, 36.0], d: [-0.16, 0.12, 1], e: [-0.2, -1, 0.1], pole: [-1, 0.2, -0.3] }, { t: 1 }], [{ t: 0 }, { t: 0.18, w: [8.4, -7.4, 20], y: [-0.3, -0.7, -0.4], z: [0.6, -0.5, 0.6], curl: 0.8 }, { t: 0.36, w: [15.0, -4.4, 24.4], y: [0.4, -0.6, 0.75], z: [0.6, 0.7, 0.3], pole: [0.4, 0.5, -1], curl: 0.2 }, { t: 0.84, w: [15.0, -4.4, 24.4], y: [0.4, -0.6, 0.75], z: [0.6, 0.7, 0.3], pole: [0.4, 0.5, -1], curl: 0.2 }, { t: 1 }]) };
    },
  },

  // sent out: it lands crouched behind the cleaver, rises and throws it on its shoulder
  enter: {
    seconds: 0.45, wind: (t, n) => v3([0, 0, 420 * (1 - smooth(t / 0.2))], CATCH[n]),
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.24) / 0.5); const over = win(u, 0.5, 0.98, 0.18);
      const pose = { ...stance([0, -0.3 * c, -0.45 - 4.8 * c + 0.4 * over]), body: { r: [9 * c - 2 * over, 0, 0] }, chest: { r: [11 * c - 3 * over, 0, -8 * c] } };
      return { ...pose, ...gaze(pose, [7 * c - 3 * over, 0, 0]), jaw: { r: [2 + 11 * over, 0, 0] }, ...eyes(u < 0.2 ? 0.8 : 0), ...ears(16 * c, 0), ...hold(pose, u, [{ t: 0, in: 'world', g: [-11.6, -9.2, 11.6], d: [0.5, -0.86, -0.1], e: [0.86, 0.5, -0.1], pole: [-1, 0.3, -0.3] }, { t: 0.24, in: 'world', g: [-11.6, -9.2, 11.6], d: [0.5, -0.86, -0.1], e: [0.86, 0.5, -0.1], pole: [-1, 0.3, -0.3] }, { t: 0.62, g: [-12.6, -6.4, 27.8], d: [0.02, 0.05, 1], e: [-0.2, -1, 0.1] }, { t: 0.92 }], [{ t: 0, in: 'world', w: [9.0, -8.6, 5.4], y: [0, -0.95, -0.3], z: [0.0, -0.3, 0.95], pole: [1, 0.3, 0], curl: 0 }, { t: 0.24, in: 'world', w: [9.0, -8.6, 5.4], y: [0, -0.95, -0.3], z: [0.0, -0.3, 0.95], pole: [1, 0.3, 0], curl: 0 }, { t: 0.9 }]), coatL1: { r: [0, -10 * c, 0] }, coatR1: { r: [0, 10 * c, 0] }, coatL2: { r: [0, -14 * c, 0] }, coatR2: { r: [0, 14 * c, 0] } };
    },
  },

  // recalled: it turns its shoulder and is gone behind its own scarf
  exit: {
    seconds: 0.35, wind: (t, n) => v3([-60, -80, 90], CATCH[n] * smooth(t / 0.2)),
    pose: (t, u) => { const k = smooth(u / 0.7); const pose = { ...stance([0, 0.5 * k, -0.45 - 0.7 * k], [0, 0, 5 * k]), body: { r: [2 * k, 0, 9 * k] }, chest: { r: [4 * k, 0, 13 * k] } }; return { ...pose, head: { r: [6 * k, 0, 9 * k] }, jaw: { r: [1, 0, 0] }, ...eyes(0.75 * k), ...ears(8 * k, 0), ...hold(pose, 0, [{ t: 0 }], [{ t: 0, curl: 0.5 * k }]) }; },
  },
};

// ---- getsuga ----------------------------------------------------------------------------------------------------------------------------------

/** Rises to 1 over [a, b] and falls over [c, d] (seconds). */
const swell = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
const TT = 3.6;
raw.getsuga = {
  seconds: TT,
  // the pressure blows everything upwards, stops dead, and the cut takes it all along
  wind: (t, n) => {
    const p = ORDER[n] * 1.7; const up = 120 * swell(t, 0.02, 0.3, 0.7, 0.9) + 980 * swell(t, 0.5, 1.0, 1.42, 1.46); const f = 0.65 + 0.35 * Math.sin(t * 41 + p) + 0.28 * Math.sin(t * 67 + p * 2.3);
    const cut = (/^(tail|scarf|mane|crest)/.test(n) ? 380 : 900) * swell(t, 1.58, 1.63, 1.72, 2.05); const calm = 40 * swell(t, 2.0, 2.3, 3.2, 3.5); const side = { L: 1, R: -1 }[/[LR]\d?$/.exec(n)?.[0][0]] ?? 0.2;
    return v3([up * (0.32 * side + 0.22 * Math.sin(t * 33 + p)) + calm * (0.8 + 0.4 * Math.sin(t * 5 + p)), up * 0.2 * Math.sin(t * 29 + p * 1.3) - cut, up * f + 0.28 * cut + calm * 0.3 * Math.sin(t * 7 + p)], CATCH[n]);
  },
  stiff: (t) => 1 + 34 * swell(t, 1.42, 1.44, 1.57, 1.585), drag: (t) => 1 + 10 * swell(t, 1.42, 1.44, 1.57, 1.585), at: Array.from({ length: 19 }, (_, i) => 1.56 + i / 120),
  pose: (t) => {
    const sink = swell(t, 0.05, 0.36, 0.4, 0.8); const high = swell(t, 0.36, 0.8, 1.585, 1.62); const cut = swell(t, 1.585, 1.66, 2.55, 3.15); const strain = swell(t, 0.8, 0.95, 1.4, 1.45); const roar = swell(t, 0.78, 0.98, 1.38, 1.46);
    const shiver = (k, s) => strain * (0.6 * Math.sin(t * TAU * 14 + s) + 0.4 * Math.sin(t * TAU * 21.7 + s * 2.1)) * k; const settle = cut * Math.exp(-Math.max(0, t - 1.7) * 5) * Math.sin(Math.max(0, t - 1.7) * 17);
    const step = swell(t, 1.57, 1.63, 2.6, 3.0); const air = win(t, 1.56, 1.64, 0.035) + 0.8 * win(t, 2.6, 3.0, 0.16); const wide = swell(t, 0.05, 0.34, 2.6, 3.1);
    const pose = {
      ...stance(
        [-1.6 * sink - 0.7 * high + 1.2 * cut, 0.8 * sink + 1.0 * high - 4.6 * cut, -0.45 - 3.2 * sink - 1.5 * high - 3.9 * cut - 0.35 * settle],
        [2 * sink - 4 * high + 7 * cut, -2 * sink, -12 * sink - 3 * high + 10 * cut],
        { L: { p: [1.0 * wide, -1.4 * wide, 0], r: [0, 0, 6 * wide] }, R: { p: [-1.6 * wide + 1.4 * step, 1.0 * wide * (1 - step) - 5.4 * step, 1.7 * air], r: [-9 * air, 0, -8 * wide] } },
      ),
      body: { r: [3 * sink - 5 * high + 9 * cut, 0, -13 * sink - 3 * high + 14 * cut + shiver(0.3, 3)] },
      chest: { r: [6 * sink - 9 * high + 13 * cut + 1.2 * settle + shiver(0.5, 4), 0, -17 * sink - 6 * high + 24 * cut + shiver(0.5, 5)] },
    };
    const guard = { g: GRIP.at }; const HIGH = { in: 'world', d: [-0.38, 0.4, 0.835], e: [0.72, -0.7, 0], pole: [-1, -0.2, -0.35], to: [-7, 0, 27] }; const top = { ...HIGH, g: [-2.6, -6.6, 42.8] };
    const tense = { ...top, g: add(top.g, [0.15, 0.6, 0.5]).map((v, i) => v + shiver([0.12, 0.1, 0.14][i], 6 + i)), d: [-0.4 + shiver(0.008, 9), 0.42 + shiver(0.008, 10), 0.815] };
    const arms = hold(pose, t, [
      { t: 0.0, ...guard }, { t: 0.1, g: [-12.2, -6.6, 28.4], d: [0.45, 0.5, 0.74], e: [-0.5, -0.4, 0.6] }, { t: 0.22, g: [-14.2, -4.2, 25.4], d: [-0.45, 0.5, 0.74], e: [-0.75, -0.5, -0.1], ease: 'l' },
      { t: 0.36, in: 'world', g: [-14.6, -1.2, 14.4], d: [-0.72, 0.66, -0.22], e: [-0.35, -0.1, -0.93], pole: [-0.6, 1, 0], ease: 'o' }, { t: 0.46, in: 'world', g: [-14.8, -0.8, 14.8], d: [-0.72, 0.68, -0.14], e: [-0.35, -0.1, -0.93], pole: [-0.6, 1, 0] },
      { t: 0.62, g: [-13.0, 0.2, 29.0], d: [-0.6, 0.66, 0.45], e: [0.0, -0.8, 0.6], pole: [-1, 0.5, -0.2] }, { t: 0.8, ...top }, { t: 0.95, ...tense }, { t: 1.42, ...tense }, { t: 1.46, ...top, g: add(top.g, [0.2, 0.8, 0.5]), d: [-0.41, 0.44, 0.8] }, { t: 1.575, ...top, g: add(top.g, [0.2, 0.9, 0.5]), d: [-0.41, 0.46, 0.79] },
      { t: 1.592, in: 'world', g: [-4.6, -9.6, 31.0], d: [0.02, -0.45, 0.9], e: [0.3, -0.85, -0.42], pole: [-1, 0.1, -0.5], ease: 'l' }, { t: 1.612, in: 'world', g: [-2.0, -14.2, 18.6], d: [0.05, -1, -0.02], e: [0.42, 0.04, -0.9], pole: [-0.9, 0.3, -0.6], ease: 'l' },
      { t: 1.66, in: 'world', g: [0.4, -15.6, 15.8], d: [0.56, -0.72, -0.4], e: [0.6, 0.1, -0.75], pole: [-0.9, 0.3, -0.6], ease: 'o' }, { t: 1.76, in: 'world', g: [1.4, -15.6, 15.2], d: [0.92, -0.2, -0.37], e: [0.36, 0, -0.9], pole: [-0.9, 0.3, -0.6], ease: 'o' }, { t: 2.5, in: 'world', g: [1.2, -15.6, 15.4], d: [0.9, -0.25, -0.37], e: [0.36, 0, -0.9], pole: [-0.9, 0.3, -0.6] },
      { t: 2.82, g: [-6.6, -10.2, 21.0], d: [0.3, -0.85, 0.4], e: [0.3, -0.35, -0.9], pole: [-0.9, 0.2, -0.7], ease: 'i' }, { t: 3.02, g: [-12.4, -7.4, 27.0], d: [-0.1, -0.2, 1], e: [-0.2, -1, -0.2], ease: 'l' }, { t: 3.24, ease: 'o' }, { t: 3.31, g: add(GRIP.at, [0, 0, 0.45]), d: add(GRIP.d, [-0.02, 0, 0.05]) }, { t: 3.4 },
    ], [
      { t: 0 }, { t: 0.34, w: [11.4, -6.6, 22.6], y: [-0.3, -0.9, 0.1], z: [0.4, 0.1, 0.9], pole: [1, 0.3, -0.5], curl: 0.1 }, { t: 0.48, w: [8.4, -10.0, 21.8], y: [-0.7, -0.6, 0.2], z: [0.2, 0.1, 0.9], pole: [1, 0.2, -0.7], curl: 0.1 }, { t: 0.64, w: [11.0, -8.6, 30.5], y: [-0.6, 0, 0.8], z: [0.3, -0.9, 0.3], pole: [1, -0.3, -0.5], curl: 0.3 }, { t: 0.78, grip: true, to: [5, -4, 27], pole: [1, -0.35, -0.35] }, { t: 1.575, grip: true, to: [5, -4, 27], pole: [1, -0.35, -0.35] }, { t: 1.62, grip: true, pole: [1, 0.2, -0.6] }, { t: 2.5, grip: true, pole: [1, 0.2, -0.6] },
      { t: 2.78, w: [10.0, -8.4, 20.4], y: [-0.2, -0.85, -0.3], z: [0.5, -0.2, 0.8], pole: [1, 0.3, -0.5], curl: 0.35 }, { t: 3.3 },
    ], 2.7 * high);
    return {
      ...pose, ...arms, ...gaze(pose, [4 * sink - 7 * roar + 2 * high + 5 * cut + shiver(0.8, 11), 3 * roar, 2 * high + shiver(0.8, 12)]),
      jaw: { r: [2 + 4 * sink + 33 * roar + shiver(1.6, 13) + 26 * swell(t, 1.585, 1.62, 1.95, 2.3), 0, 0] }, ...eyes(0.3 * sink - 0.3 * roar - 0.22 * swell(t, 1.57, 1.6, 2.0, 2.3) + 0.9 * win(t, 2.42, 2.54, 0.05)), ...ears(10 * sink + 16 * roar + 20 * swell(t, 1.585, 1.62, 1.9, 2.3), 5 * roar),
      tail1: { r: [6 * sink + 10 * high + 8 * cut, 0, 5 * sink] }, tail2: { r: [8 * high + 6 * cut, 0, 0] }, ...Object.fromEntries([26, 20, 18].map((a, i) => [`scarf${i + 1}`, { r: [0, a * swell(t, 1.42, 1.48, 1.57, 1.6), 0] }])),
    };
  },
};

const clips = Object.fromEntries(Object.entries(raw).map(([n, c]) => [n, follow(dress(c))]));
/** The first and the last moment of what starts and ends at rest is the idle's own, joint by joint. */
const AT_REST = ['idle_look', 'idle_shoulder', 'idle_claw', 'getsuga'];
for (const n of AT_REST) {
  const c = clips[n]; const T = c.seconds; let home = null;
  clips[n] = { ...c, pose: (t, u) => { home ??= clips.idle.pose(0, 0); const k = Math.max(1 - smooth(t / 0.16), smooth((t - T + 0.3) / 0.3)); const p = c.pose(t, u); return k <= 0 ? p : Object.fromEntries(Object.keys({ ...home, ...p }).map((j) => [j, blend(p[j], home[j], k)])); } };
}
function blend(a = {}, b = {}, k = 0) {
  const s = (q) => { const v = q.s ?? 1; return Array.isArray(v) ? v : [v, v, v]; };
  return { r: euler(matQ(slerp(quat(matR(a.r ?? [0, 0, 0])), quat(matR(b.r ?? [0, 0, 0])), k))), ...(a.p || b.p ? { p: lerp(a.p ?? [0, 0, 0], b.p ?? [0, 0, 0], k) } : {}), ...(a.s !== undefined || b.s !== undefined ? { s: lerp(s(a), s(b), k) } : {}) };
}

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, { seconds, pose, at }]) => [n, { seconds, pose, at }])) });

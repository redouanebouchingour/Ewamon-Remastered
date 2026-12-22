// Scalewisp (Dragon / Flying, the wyvern hatchling): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a stubby teal wyvern crouched on two strong legs, its wings far too big for it: thin teal bones with a thumb spike, three long
// fingers and violet skin in scallops between them; a blunt wedge of a head hung low, two swept horns, spikes behind the cheeks, a hard little
// brow over glowing orange eyes; fine scales all over, a grey-green belly in bands, big oval thighs, pale claws; a file of small spikes down
// the back and a long tail that swings up behind it into a frond of quills.
// The stance is the game's: facing -Y, both wings up, the tail swung out to its left.
//
// Shared from here: batwing() (every winged dragon of this batch), coat() (scales laid on a field) and over() (a second skin with a clean edge).
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { claw, dragonEyes, eyeFrames, fangs, gums, halfAt, jawOf, lidOf, out, pair } from './budwing.mjs';
import { SIDES, chainW, kit, mesh, mouthOf, sideOf, skinBy } from './lib/kit.mjs';

export const RAMPS = {
  skin: [[0, '#08202c'], [0.2, '#123e4c'], [0.4, '#176468'], [0.58, '#1c8a82'], [0.76, '#30b49e'], [0.9, '#5ed2b8'], [1, '#a8f2da']],
  belly: [[0, '#1c4444'], [0.35, '#4a807a'], [0.65, '#7cb0a0'], [0.88, '#a8d0bc'], [1, '#d4ecdc']],
  web: [[0, '#26102e'], [0.25, '#4a2454'], [0.5, '#7c3c86'], [0.75, '#b05cae'], [1, '#e09ad4']],
  eye: [[0, '#8c1408'], [0.35, '#e84410'], [0.65, '#ff9420'], [0.88, '#ffcc48'], [1, '#fff0a8']],
  bone: [[0, '#5c8478'], [0.5, '#b4d0bc'], [1, '#f2fbea']],
  ink: [[0, '#041016'], [0.6, '#0c2630'], [1, '#2a5a60']],
  white: [[0, '#c8b890'], [1, '#fffdf0']],
  mouth: [[0, '#4a0c10'], [0.5, '#a83030'], [1, '#f08068']],
  tongue: [[0, '#a83430'], [1, '#ff9a84']],
};

// ==== shared parts ======================================================================================================

/**
 * A bat's wing for the left side (mirrored for 'R'): S shoulder, E elbow, W wrist, `tips` the ends of its fingers from the leading one
 * back, B where the skin joins the flank. Bones are sweeps, the skin one sheet over all panels, scalloped between the fingers by `cut`.
 * `bow` how far each finger arches (forward-up), `r` the bones' radii [shoulder, elbow, wrist, finger], `belly` how far the panels billow back.
 * Weights go to `wing<s>` (from the shoulder), `wing2<s>` (from the wrist) and `root` where it meets the body.
 */
export function batwing(S, K, s, { S: a, E: e, W: w, tips, B, bow = [], r = [1.5, 1.1, 1.0, 0.62], cut = 0.24, belly: sag = 1.2, m = 'skin', web = 'web', thumb = null, thumbM = 'bone', root = 'chest', tris = 1500, tone = 0, paint = null, face = [0.3, -1, 0.1], front = true, veins = 0.05, end = 0.12, claws = null, back = 0, fat = 1, sides = 7 }) {
  const o = sideOf(s); const X = (p) => [p[0] * o, p[1], p[2]]; const n = unit(face); const N = tips.length;
  const F = tips.map((t, i) => { const b = bow[i] ?? [0, 0, 1]; return [w, add(lerp3(w, t, 0.33), mul(b, 0.85)), add(lerp3(w, t, 0.68), mul(b, 0.8)), t]; });
  const inner = [w, lerp3(w, e, 0.55), e, lerp3(e, lerp3(a, B, 0.5), 0.6), B];
  const edge = (i, t) => (i < N ? spline(F[i], t) : spline(inner, t));
  const at = (U, v) => { const q = U * N; const i = Math.min(N - 1, Math.floor(q)); const x = q - i; const last = i === N - 1; const c = (last ? cut * 1.1 : cut) * Math.sin(Math.PI * x) ** 0.8; const t = v * (1 - c); return add(lerp3(edge(i, t), edge(i + 1, t), x), mul(n, -sag * Math.sin(Math.PI * x) * Math.sin(Math.PI * clamp(v * 0.9)) - 0.05)); };
  const share = (i, x, v) => { const two = ss(0, 0.22, v); if (i < N - 1) return [[`wing2${s}`, 0.5 + 0.5 * two], [`wing${s}`, 0.5 - 0.5 * two]]; const k = two * (1 - ss(0.0, 0.8, x)); const c = ss(0.45, 1, x) * ss(0.5, 1, v); return [[`wing2${s}`, k + (1 - two) * 0.5 * (1 - x)], [`wing${s}`, Math.max(0.001, 1 - k - (1 - two) * 0.5 * (1 - x) - c)], [root, c]]; };
  K.sheet(`web ${s}`, {
    nu: N * 10, nv: 13, tris, error: 0.006, colour: 1.1, ao: 0.4, rim: 0, whole: true, out: X(n), at: (u, v) => X(at(u, v)), thick: () => 0.16,
    paint: ({ u, v, back: bk }) => {
      const q = u * N; const i = Math.min(N - 1, Math.floor(q)); const x = q - i; const rib = Math.min(x, 1 - x);
      const base = paint ? paint({ i, x, v, back: bk }) : { m: web, s: 0.3 + 0.36 * ss(0.05, 0.55, x) * ss(0.12, 0.5, v) + 0.16 * ss(0.4, 1, v) - 0.14 * ss(0.12, 0, rib) - (i === N - 1 ? 0.12 : 0) + veins * Math.sin(x * 19 + v * 3) - (bk ? 0.05 + back : 0) + tone };
      return { ...base, i, x, v };
    },
    skin: (p, g) => share(g.i, g.x, g.v),
  });
  const arm = (p, t) => { const c = ss(0.14, 0, t); const f = ss(0.86, 1, t); return [[root, c], [`wing${s}`, (1 - c) * (1 - 0.5 * f)], [`wing2${s}`, 0.5 * f]]; };
  const lit = ({ n: q, t }) => 0.5 + 0.22 * q[2] - 0.1 * q[1] + 0.08 * Math.sin(t * 60);
  S.sweep(`wing arm ${s}`, { pts: [lerp3(a, B, 0.12), a, lerp3(a, e, 0.5), e, lerp3(e, w, 0.5), w].map(X), seg: 18, sides: sides + 1, up: X(n), whole: true, width: (t) => spline1([r[0] * 1.15, r[0], mix(r[0], r[1], 0.6), r[1] * 1.12, r[1] * 0.92, r[2] * 1.15], t) * fat, ao: 0.4, paint: (q) => ({ m, s: lit(q) + tone }), skin: (p, { t }) => arm(p, t) });
  F.forEach((c, i) => { const pale = claws && i < 9; S.sweep(`finger ${s}${i}`, { pts: c.map(X), seg: 11, sides, up: X(n), whole: true, caps: false, width: (t) => r[3] * (i ? 0.92 : 1.12) * mix(1.25, end, t ** 0.9) + 0.02, ao: 0.35, paint: (q) => (pale && q.t > 0.9 ? { m: claws, s: 0.7 } : { m, s: lit(q) + tone + 0.08 * q.t }), skin: (p, { t }) => { const f = 0.5 + 0.5 * ss(0, 0.2, t); return [[`wing2${s}`, f], [`wing${s}`, 1 - f]]; } }); });
  if (front) {   // the web before the elbow, from the shoulder to the wrist
    const lead = (t) => add(lerp3(lerp3(a, e, 0.1), w, t), mul(sub(lerp3(a, w, 0.5), e), 0.12 * Math.sin(Math.PI * t))); const rear = (t) => (t < 0.5 ? lerp3(a, e, t * 2) : lerp3(e, w, t * 2 - 1));
    K.sheet(`front web ${s}`, { nu: 10, nv: 4, tris: 60, out: X(n), rim: 0, whole: true, ao: 0.4, thick: () => 0.14, at: (u, v) => X(lerp3(rear(u), lead(u), v)), paint: ({ u, v, back: bk }) => ({ m: web, s: 0.44 + 0.22 * v - (bk ? 0.08 : 0) + tone, u }), skin: (p, g) => arm(p, g.u) });
  }
  if (thumb) S.sweep(`thumb ${s}`, { pts: [add(w, mul(sub(w, thumb), 0.12)), lerp3(w, thumb, 0.5), thumb].map(X), seg: 5, sides: 6, up: X(n), whole: true, width: (t) => r[2] * 0.95 * (1 - 0.94 * t ** 1.1), ao: 0.35, paint: ({ t, top }) => ({ m: t > 0.35 ? thumbM : m, s: 0.5 + 0.3 * t + 0.1 * top }), skin: () => [[`wing2${s}`, 0.7], [`wing${s}`, 0.3]] });
}

/**
 * Scales laid on a field like shingles: rows along `axis` (points), `per` across the arc `around` (degrees from `up`, both sides), each a
 * keeled six-sided plate of `size` [half width, length], its rear edge lifted by `lift`. `keep(p, n)` leaves some out, `bend` wraps them round a limb of that radius, `tone(p, i, j)` tints.
 */
export function coat(S, name, f, { axis, from = 0, to = 1, rows, around = [-90, 90], per, size, up = [0, 0, 1], m = 'skin', s = 0.7, tone = () => 0, lift = 0.16, keep = () => true, skin, place = null, ao = 0.35, step = 0.5, jitter = 0.03, point = 1, bend = 0 }) {
  const v = []; const T = []; const H = place ?? { p: (q) => q, n: (q) => q }; let k = 0;
  for (let i = 0; i < rows; i++) {
    const t = mix(from, to, rows > 1 ? i / (rows - 1) : 0); const c = spline(axis, t); const tan = unit(sub(spline(axis, Math.min(1, t + 0.01)), spline(axis, Math.max(0, t - 0.01)))); const u = across(up, tan); const b = cross(tan, u); const n0 = typeof per === 'function' ? per(t) : per;
    for (let j = 0; j < n0; j++) {
      const x = (j + (i % 2 ? step : 0) + 0.25) / n0; if (x > 1) continue; const a = mix(around[0], around[1], x) * DEG; const d = add(mul(u, Math.cos(a)), mul(b, Math.sin(a))); let h; try { h = out(f, c, d); } catch { continue; }
      if (!keep(h.p, h.n)) continue; k++;
      const n = h.n; const g0 = size0(size, t, x); if (f.at(...add(h.p, mul(n, g0))) < 0.7 * g0) continue;   // none in the hollows
      const y = across(tan, n); const q = cross(y, n); const [w, L] = typeof size === 'function' ? size(t, x) : size; const wob = jitter * Math.sin(k * 12.9); const sh = s + tone(h.p, i, j) + wob + 0.14 * H.n(n)[2];
      const at = (g, l, z) => add(add(add(h.p, mul(q, g * w)), mul(y, l * L)), mul(n, z - (bend ? (g * w) ** 2 / (2 * bend) : 0))); const sk = skin(H.p(h.p));
      const pts = [at(0, 0.1, lift * 1.5), at(0, -0.6, -0.08), at(0.8, -0.3, 0), at(1, 0.25, lift * 0.35), at(0, 0.62 * point, lift), at(-1, 0.25, lift * 0.35), at(-0.8, -0.3, 0)]; const o = v.length;
      pts.forEach((p, g) => v.push({ p: H.p(p), n: H.n(unit(add(n, g ? mul(unit(sub(p, h.p)), 0.45) : [0, 0, 0]))), m, s: sh + [0.1, -0.22, -0.12, -0.06, 0.02, -0.06, -0.12][g], ao, skin: sk }));
      for (let g = 1; g <= 6; g++) T.push(o, o + g, o + (g % 6) + 1);
    }
  }
  for (let t = 0; t < T.length; t += 3) if (dot(cross(sub(v[T[t + 1]].p, v[T[t]].p), sub(v[T[t + 2]].p, v[T[t]].p)), add(v[T[t]].n, add(v[T[t + 1]].n, v[T[t + 2]].n))) < 0) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  mesh(S, name, v, T);
}

/** A second skin a hair above the field, cut by `keep(x, y, z) < 0`, stepped into plates by `step(x, y, z)` 0..1 (1 the lip that hangs over the next). */
export function over(S, name, f, { lo, hi, h = 0.18, by = 0.12, keep, step = null, depth = 0.2, tris, paint, skin, crease = 0.6, ao = 0.4, place }) {
  const c = field(lo, hi, h); let i = 0;
  for (let z = 0; z < c.n[2]; z++) for (let y = 0; y < c.n[1]; y++) for (let x = 0; x < c.n[0]; x++, i++) { const p = [lo[0] + x * h, lo[1] + y * h, lo[2] + z * h]; const r = step ? step(...p) : 0; c.v[i] = f.at(...p) - by - depth * r ** 1.5 * ss(1, 0.9, r); }
  c.and({ d: keep }, 0.14);
  S.surface(name, c, { tris, crease, ao, error: 0.02, whole: true, skin, place, paint });
}
/** A thorn on the skin: from `p` out along `n`, leaning along `back`. */
export function thorn(S, name, { p, n, back = [0, 0, 0], L, W, m = 'skin', s = 0.44, tip = 0.3, flat = 1.2, skin, hook = 0.2, seg = 3, sides = 5 }) {
  const d = unit(add(n, back)); const b = len0(back) ? back : [0, 0, 1];
  S.sweep(name, { pts: [add(p, mul(n, -0.4)), add(p, mul(d, L * 0.45)), add(add(p, mul(d, L)), mul(back, L * hook))], seg, sides, caps: false, up: b, width: (t) => W * (1 - 0.95 * t ** 1.15), thick: (t) => W * flat * (1 - 0.95 * t ** 1.15), ao: 0.45, paint: ({ t, a }) => ({ m, s: s + tip * t + 0.1 * Math.sin(a * 2) }), skin });
}
const size0 = (size, t, x) => (typeof size === 'function' ? size(t, x) : size)[0];
const len0 = (v) => Math.hypot(...v) > 1e-6;

// ==== Scalewisp ===========================================================================================================

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const LEG = Object.fromEntries([['BL', 1, -0.7], ['BR', -1, 0.7]].map(([n, o, d]) => [n, { hip: [o * 3.4, 1.6, 10.4], knee: [o * 6.2, -1.6 + d * 0.5, 7.0], ankle: [o * 6.2, 1.4 + d, 3.4] }]));
export const HEAD = { at: [0, -10.2, 16.6], pitch: 4, k: 1.92 };
const c0 = Math.cos(HEAD.pitch * DEG); const s0 = Math.sin(HEAD.pitch * DEG);
const headPlace = placeAt(HEAD.at, [[1, 0, 0], [0, c0, s0], [0, -s0, c0]], HEAD.k);
export const EYE_R = [2.6, 1.05, 2.15];
export const EYES = eyeFrames(headPlace, [2.02, -2.0, 0.24], [0.56, -0.82, 0.16], 16);
export const TAIL = [[0, 4.4, 11.4], [1.0, 9.6, 9.6], [4.0, 15.0, 9.4], [8.6, 18.6, 12.4], [11.6, 19.8, 18.4], [11.0, 19.6, 25.2], [7.4, 19.4, 31.0]];
const TAIL_R = [3.6, 2.8, 2.15, 1.75, 1.45, 1.1, 0.25];
export const TAIL_JOINTS = 5;
const WING = { S: [3.2, -2.6, 16.2], E: [8.6, 0.6, 20.0], W: [6.4, 2.6, 27.6], tips: [[24.0, 8.4, 38.6], [25.0, 9.0, 27.6], [20.6, 7.8, 20.6]], B: [3.4, 3.4, 12.4], thumb: [5.8, 2.0, 31.6], thumbM: 'skin' };
export const J = {
  body: [0, 1.0, 10.8], chest: [0, -1.4, 12.4], head: [0, -5.8, 15.4], jaw: headPlace.p([0, -0.6, -1.4]), eye: { L: EYES.L.at, R: EYES.R.at },
  wing: { L: WING.S, R: [-WING.S[0], WING.S[1], WING.S[2]] }, wing2: { L: WING.W, R: [-WING.W[0], WING.W[1], WING.W[2]] },
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92)),
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', cone([0, 1.2, 11.2], [0, 5.0, 11.2], 4.4, 3.8)], ['chest', cone([0, -4.4, 13.0], [0, -2.0, 12.6], 4.4, 4.4)], ['head', cone([0, -7.6, 16.0], [0, -10, 16.6], 3.2, 4.0)],
  ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, 3.0, 2.2)], [`shin${n}`, cone(l.knee, l.ankle, 1.9, 1.4)], [`foot${n}`, cone(l.ankle, add(l.ankle, [0, -1.6, -1.8]), 1.4, 1.4)]]),
];
const bodyW = skinBy(BONES, 1.9); const headW = () => [['head', 1]];
const tailW = (t) => chainW('tail', TAIL_JOINTS, 'body', t);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS);
  body(S); feet(S); head(S); tail(S);
  for (const s of SIDES) batwing(S, K, s, { ...WING, bow: [[-3.0, -0.4, 2.6], [-0.4, 0, 1.4], [0.6, 0, 1.0]], tris: 1500, cut: 0.26 });
  return S.finish({ aoGain: 0.6, lift: 0.13, cull: 0.003 });
}

function body(S) {
  const f = field([-9, -10.6, 1.6], [9, 10.4, 21.4], 0.22);
  f.add(ell([4.7, 5.0, 4.7], [0, -3.4, 12.6])); f.add(ell([4.2, 4.6, 4.2], [0, 2.4, 11.4]), 2.4); f.add(cone([0, -5.2, 14.2], [0, -8.6, 16.4], 3.6, 3.0), 1.8);
  for (const s of SIDES) f.add(ell([1.8, 2.2, 1.9], [sideOf(s) * 2.8, -2.4, 15.2]), 1.4);
  for (const l of Object.values(LEG)) {
    const o = Math.sign(l.hip[0]);
    f.add(ell([2.15, 3.3, 4.0], add(lerp3(l.hip, l.knee, 0.45), [o * 0.1, 0.2, 0.3]), [[1, 0, 0], unit([0, 1, 0.5]), unit([0, -0.5, 1])]), 0.7);
    f.add(cone(l.knee, l.ankle, 1.75, 1.2), 0.5); f.add(ell([1.3, 1.5, 1.8], add(lerp3(l.knee, l.ankle, 0.3), [0, 0.3, 0.1])), 0.4);
  }
  S.surface('body', f, {
    tris: 3400, crease: 1.0, ao: 0.4, whole: true, skin: bodyW,
    paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.5 + 0.2 * n[2] - 0.7 * cav + 0.24 * (ridge - 0.2) + 0.14 * ss(0.4, 0.95, Math.abs(n[0])) * ss(8, 5.5, p[2]) }),
  });
  // the banded belly, from the throat back between the legs
  const wide = (y) => spline1([1.6, 2.6, 3.2, 3.1, 2.4, 1.4], clamp((y + 9.4) / 12.6)); const step = (x, y) => { const q = (y + 0.1 * x * x + 20) / 1.75; return 1 - (q - Math.floor(q)); };
  over(S, 'belly', f, { lo: [-4, -9.6, 5.6], hi: [4, 4.2, 15.4], keep: (x, y, z) => Math.max((Math.abs(x) - wide(y)) * 0.8, z - 13.2 - 0.2 * (-y - 4), -9.2 - y, y - 3.4), step: (x, y) => 1 - step(x, y), depth: 0.22, tris: 1100, skin: bodyW, paint: (p, n, { cav }) => { const r = 1 - step(p[0], p[1]); return { m: 'belly', s: 0.74 - 0.2 * r - 0.42 * ss(0.88, 0.97, r) - 0.34 * ss(0.05, 0, r) - 0.3 * cav }; } });
  const up = [[0, -8.2, 15.0], [0, -4, 13.0], [0, 1, 11.8], [0, 5.6, 11.0]];
  coat(S, 'back scales', f, { axis: up, rows: 13, from: 0.06, to: 0.98, around: [-112, 112], per: 11, size: [0.62, 1.15], skin: bodyW, s: 0.66, keep: (p, n) => n[2] > -0.35 && !(Math.abs(p[0]) > 4.4 && p[2] < 10.4) });
  for (const l of Object.values(LEG)) { const o = Math.sign(l.hip[0]); coat(S, `thigh scales ${o}`, f, { axis: [add(l.hip, [0, 1.4, 1.6]), lerp3(l.hip, l.knee, 0.6), add(l.knee, [-o * 0.5, -0.2, -0.6])], rows: 8, around: [-80, 80], per: 6, up: [o, 0, 0.1], size: [0.66, 1.2], skin: bodyW, s: 0.74, keep: (p) => Math.abs(p[0]) > 4.6 }); }
  for (let i = 0; i < 6; i++) { const y = mix(-6.0, 5.0, i / 5); const h = out(f, [0, y, 12.4], [0, 0, 1]); thorn(S, `dorsal ${i}`, { p: h.p, n: h.n, back: [0, 0.7, 0], L: 2.5 - 0.15 * i, W: 0.75, tip: 0.36, skin: bodyW }); }
  return f;
}

function feet(S) {
  const T = [-1.35, 0, 1.35];
  const f = field([-3.2, -4.8, -0.4], [3.2, 3.4, 4.8], 0.17); f.add(cone([0, 0.3, 3.8], [0, 0, 1.6], 0.9, 1.35)); f.add(ell([1.8, 1.8, 1.2], [0, -0.7, 1.15]), 0.7); for (const x of T) f.add(cone([x * 0.7, -1.2, 1.1], [x * 1.25, -3.4 + Math.abs(x) * 0.45, 0.75], 0.82, 0.66), 0.22); f.add(cone([0, 0.8, 1.1], [0, 2.2, 0.7], 0.8, 0.5), 0.3); f.sub(rbox([6, 8, 2], [0, 0, -2], 0.05), 0.15);
  const g = field([-3.2, -6.2, -0.2], [3.2, 4, 2], 0.12); for (const x of T) claw(g, [x * 1.25, -3.6 + Math.abs(x) * 0.45, 0.85], unit([x * 0.14, -1, 0]), 1.6, 0.52); claw(g, [0, 2.2, 0.75], [0, 1, 0], 1.2, 0.4);
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.ankle[0]); const a = o * 16 * DEG; const place = placeAt([l.ankle[0], l.ankle[1], 0], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], 1.1); const skin = (p) => { const w = ss(4.4, 2.6, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; };
    S.surface(`foot ${n}`, f, { tris: 460, place, skin, ao: 0.4, crease: 0.6, paint: (p, m, { cav }) => ({ m: 'skin', s: 0.46 - 0.75 * cav + 0.2 * m[2] }) });
    S.surface(`claws ${n}`, g, { tris: 130, place, skin, ao: 0.2, paint: (p, m) => ({ m: 'bone', s: 0.78 + 0.2 * m[2] }) });
  }
}

const lipZ = (x) => -1.42 + 0.06 * x * x;
function head(S) {
  const f = field([-4.4, -6.4, -3.7], [4.4, 4.0, 4.2], 0.115);
  f.add(ell([2.9, 2.8, 2.55], [0, 0.5, 0.6])); f.add(ell([2.85, 2.2, 1.7], [0, -0.3, -0.7]), 0.9);
  f.add(cone([0, -1.4, -0.4], [0, -3.8, -0.75], 1.95, 1.5), 0.9); f.add(ell([1.5, 0.8, 1.0], [0, -4.4, -0.55]), 0.5);
  f.add(cone([0, -1.2, 1.5], [0, -4.4, 0.2], 1.1, 0.7), 0.8);
  f.add(both(cone([0.9, -3.0, 1.0], [2.6, -0.9, 1.9], 0.3, 0.42)), 0.45);
  f.add(both(ell([0.34, 0.36, 0.28], [0.72, -5.0, -0.15])), 0.25);
  f.add(both(lidOf(EYES, EYE_R, HEAD.k)), 0.16);
  f.sub(both(ell([0.14, 0.3, 0.11], [0.78, -5.3, -0.12], [unit([1, 0.5, 0.5]), unit([-0.4, 1, 0]), unit([-0.5, -0.2, 1])])), 0.08);
  const yc = -1.8; const xc = halfAt(f, lipZ, yc) - 0.13;
  const mouth = mouthOf(f, { lipZ, xc, yc, yb: 0.1, deep: 1.3 }); mouth.carve(); const gum = gums(mouth, lipZ, 0.1);
  S.surface('head', f, {
    tris: 3400, place: headPlace, whole: true, crease: 0.55, ao: 0.32, error: 0.02, colour: 1.3, skin: headW,
    paint: (p, n, { cav, ridge }) => {
      const inn = gum(p, n); if (inn) return inn;
      const a = Math.abs(p[0]); if (Math.hypot((a - 0.79) / 0.2, (p[1] + 5.15) / 0.32, (p[2] + 0.13) / 0.12) < 1) return { m: 'ink', s: 0.2 };
      const brow = ss(1.0, 0.4, Math.hypot((a - 1.8) / 1.2, (p[2] - 1.55 - 0.45 * (a - 1.8)) / 0.45)) * ss(-0.4, -1.2, p[1]);
      return { m: 'skin', s: 0.58 + 0.18 * n[2] + 0.18 * brow - 0.65 * cav + 0.2 * (ridge - 0.25) + 0.1 * ss(-3, -4.4, p[1]) - 0.12 * ss(-1.2, -2.6, p[2]) - 0.08 * ss(1.0, 3.0, p[1]) };
    },
  });
  jawOf(S, mouth, lipZ, { yc, deep: 1.3, place: headPlace, fur: 'skin', tone: 0.52, tris: 860 });
  fangs(S, mouth, lipZ, headPlace, HEAD.k, pair([[16, 0.5, 0.16, 1], [40, 0.75, 0.19, 1], [28, 0.5, 0.16, 0]]));
  dragonEyes(S, EYES, { r: EYE_R, brow: (x) => 0.56 + 0.36 * x, slit: 0.15, lash: 0.26, glow: 0.24 });
  // scales down the snout and over the skull
  const skinH = () => [['head', 1]];
  coat(S, 'snout scales', f, { axis: [[0, -4.2, -0.6], [0, -2.6, -0.2], [0, -0.6, 0.6], [0, 1.6, 0.8], [0, 2.6, 0]], rows: 11, around: [-66, 66], per: 6, size: [0.32, 0.6], lift: 0.05, s: 0.7, place: headPlace, skin: skinH, keep: (p) => { const e = Math.hypot(Math.abs(p[0]) - 2.02, p[1] + 2.0, p[2] - 0.24); return e > 1.45 && p[2] > -0.3; } });
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => headPlace.p([p[0] * o, p[1], p[2]]);
    S.sweep(`horn ${s}`, { pts: [[1.5, 0.3, 2.3], [2.1, 1.0, 3.4], [2.7, 2.1, 4.3], [3.0, 3.6, 5.0]].map(X), seg: 9, sides: 7, up: [0, -1, 0.3], width: (t) => HEAD.k * 0.68 * (1 - 0.95 * t ** 1.2), bump: (t) => 0.06 * Math.sin(t * 40), ao: 0.35, paint: ({ t, top }) => ({ m: 'skin', s: 0.42 + 0.34 * t + 0.14 * top }), skin: headW });
    [[[2.5, 0.8, 0.8], [1, 0.9, 0.35], 1.9, 0.44], [[2.6, 0.7, -0.2], [1, 0.9, 0], 2.0, 0.46], [[2.5, 0.6, -1.1], [0.9, 0.9, -0.4], 1.6, 0.4]].forEach(([a, d, L, r], i) => { const D = unit([d[0] * o, d[1], d[2]]); const q = [a[0] * o, a[1], a[2]]; S.sweep(`spine ${s}${i}`, { pts: [0, 0.5, 1].map((t) => headPlace.p(add(add(q, mul(D, L * t)), [0, 0, 0.3 * t * t]))), seg: 4, sides: 6, up: [0, -1, 0.3], width: (t) => HEAD.k * r * (1 - t ** 1.3) + 0.03, ao: 0.35, paint: ({ t, top }) => ({ m: 'skin', s: 0.42 + 0.2 * top + 0.26 * t }), skin: headW }); });
  }
  for (let i = 0; i < 4; i++) { const a = mix(-8, 82, i / 3) * DEG; const h = out(f, [0, 0.4, 0.5], [0, Math.sin(a), Math.cos(a)]); thorn(S, `crest ${i}`, { p: headPlace.p(h.p), n: headPlace.n(h.n), back: headPlace.n([0, 0.8 * Math.cos(a), -0.8 * Math.sin(a)]), L: 1.9, W: 0.6, tip: 0.34, skin: headW }); }
}

function tail(S) {
  const rad = (t) => spline1(TAIL_R, t); const seg = 44; const sides = 12;
  const frame = (t) => { const c = spline(TAIL, t); const tan = unit(sub(spline(TAIL, Math.min(1, t + 0.01)), spline(TAIL, Math.max(0, t - 0.01)))); const mid = [5, 15, 20]; const n = across(add(mul([0, 0, 1], 1 - ss(0.25, 0.5, t)), mul(unit(sub(c, mid)), ss(0.25, 0.5, t))), tan); return { c, tan, n, b: cross(tan, n) }; };
  S.sweep('tail', { pts: TAIL, seg, sides, weave: true, up: [0, 0, 1], width: rad, ao: 0.42, skin: (p, { t }) => tailW(t), paint: ({ t, a, n }) => { const i = Math.round(t * seg); const j = Math.round((a / (Math.PI * 2)) * sides); const f = frame(t); return dot(n, f.n) < -0.72 && t < 0.62 ? { m: 'belly', s: 0.56 + 0.16 * n[2] - (i % 2 ? 0.14 : 0) } : { m: 'skin', s: 0.52 + 0.2 * n[2] + ((i + j) % 2 ? 0.07 : -0.07) + 0.12 * ss(0.6, 1, t) }; } });
  for (let i = 0; i < 9; i++) { const t = mix(0.06, 0.62, i / 8); const f = frame(t); thorn(S, `tail thorn ${i}`, { p: add(f.c, mul(f.n, rad(t) * 0.92)), n: f.n, back: mul(f.tan, 0.8), L: 1.9 - 0.06 * i, W: 0.6, tip: 0.34, skin: () => tailW(t) }); }
  // the frond: quills in three ranks round the last third, long in the middle, all sweeping to the tip
  for (let i = 0; i < 6; i++) { const t = mix(0.66, 0.96, i / 5); const f = frame(t); const L = 6.6 * Math.sin(Math.PI * mix(0.28, 0.9, i / 5)); for (const [k, d] of [[0, f.n], [1, unit(add(f.b, mul(f.n, 0.3)))], [2, unit(add(mul(f.b, -1), mul(f.n, 0.3)))]]) { if (k && i === 5) continue; const D = unit(add(d, mul(f.tan, 0.85))); const p = add(f.c, mul(d, rad(t) * 0.6)); S.sweep(`quill ${i}${k}`, { pts: [p, add(p, mul(D, L * 0.5)), add(add(p, mul(D, L)), mul(f.tan, L * 0.18))], seg: 4, sides: 5, caps: false, up: f.tan, width: (q) => 0.95 * (q < 0.35 ? 1 : 1 - ((q - 0.35) / 0.65) ** 1.4) + 0.02, thick: (q) => 0.42 * (1 - 0.9 * q), ao: 0.35, paint: ({ t: q, side }) => ({ m: 'skin', s: 0.5 + 0.34 * q - 0.14 * Math.abs(side) }), skin: () => tailW(t) }); } }
}

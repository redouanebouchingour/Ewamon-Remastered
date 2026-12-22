// Resilith (Bug / Nature, the second of its line): the nymph grown into a hunter. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: Resilian's green body, longer and heavier, a row of red spines down its back; the head under a brown mask with a green stripe, the big amber
// eyes set round two small, furious red ones; black feelers with orange ends; broad glassy wings in three blades a side, pale veins in lime, a crimson
// edge; the abdomen up behind in square segments with their red squares, on its end two sprigs of pale green crystal; long slate legs with red claws,
// the front pair thick in green armour with a red talon like a sickle, another green pair held up as hooks.
// The stance is the game's: facing -Y, up on its claws, hooks raised.
import { add, both, cone, ell, field, mul, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { ID, lr, on } from './darkone.mjs';
import { SIDES, kit, pastBend, sideOf } from './lib/kit.mjs';
import { eyeFrames } from './lib/kit2.mjs';
import { skinOf } from './lib/skin.mjs';
import { RAMPS as BASE, compound, feeler, leg, segments, shellPaint, wingBlade } from './resilian.mjs';

export const RAMPS = {
  ...BASE,
  green: [[0, '#161e0c'], [0.25, '#3c4c1a'], [0.5, '#6c8430'], [0.72, '#98b448'], [0.88, '#bcd468'], [1, '#e2f2a8']],
  brown: [[0, '#241408'], [0.3, '#5a3a1e'], [0.58, '#8c6034'], [0.82, '#b88a54'], [1, '#e4bc84']],
  crystal: [[0, '#2f6e3c'], [0.35, '#66b070'], [0.6, '#a4e09c'], [0.82, '#dcfac8'], [1, '#fffff0']],
  red: [[0, '#5c0408'], [0.5, '#e02420'], [1, '#ff8c6c']],
};

const HEAD = [[ell([5.0, 4.8, 4.0], [0, -9.2, 13.0]), 0], [ell([2.8, 3.2, 2.2], [0, -13.0, 10.6]), 1.5]];
const skinH = skinOf(HEAD);
const EYE_R = [3.4, 1.7, 2.7];
export const EYES = (() => { const q = skinH.front(3.5, 12.7, 0); return eyeFrames(ID, add(q.p, [0.1, 0.35, 0]), unit([0.66, -0.74, 0.12]), 10); })();
export const TAIL = [[0, 7.4, 13.8], [0, 11.4, 15.6], [0.4, 14.6, 19.0], [0.9, 16.2, 23.2], [1.1, 16.2, 27.4], [1.1, 15.2, 31.0]];
const P = {
  1: [[3.8, -3.6, 12.6], [10.2, -7.4, 14.6], [12.4, -11.2, 0.3]], 2: [[3.8, -0.4, 11.8], [9.6, -1.0, 12.8], [12.4, -2.4, 0.3]], 3: [[3.6, 4.4, 12.2], [9.4, 7.0, 12.6], [11.6, 9.6, 0.3]],
};
export const LEG = Object.fromEntries(Object.entries(P).flatMap(([n, p]) => SIDES.map((s) => { const [hip, knee, ankle] = p.map(([x, y, z]) => [x * sideOf(s), y, z]); return [`${n}${s}`, { hip, knee, ankle }]; })));
const HOOK = [[3.8, 1.8, 14.4], [9.6, 1.4, 19.0], [14.0, -2.4, 15.4]];
const FEELER = [[1.5, -10.6, 16.6], [2.6, -12.4, 20.4], [5.6, -13.0, 24.2], [8.0, -14.8, 25.0]];
export const J = {
  body: [0, 1.4, 11.8], head: [0, -5.4, 13.0], jaw: [0, -11.0, 10.2], tail: TAIL.slice(0, 5), wing: lr([3.0, 2.0, 16.4]), wing2: lr([3.4, 4.2, 15.4]), ant1: lr(FEELER[0]), ant2: lr(FEELER[1]),
  hook: lr(HOOK[0]), talon: lr(HOOK[1]), sprig: { L: [2.7, 15.0, 32.0], R: [-0.5, 15.0, 32.0] },
};

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS);
  thorax(S); head(S); segments(S, TAIL, { w: [4.0, 3.6, 3.2, 3.0, 2.6], h: [3.5, 3.0, 2.7, 2.4, 2.1], mark: 1.1, tris: 320 });
  for (const s of SIDES) {
    const X = ([x, y, z]) => [x * sideOf(s), y, z]; const o = sideOf(s);
    // the front pair in armour, two slate pairs, and the raised hooks
    leg(S, `1${s}`, P[1].map(X), { r: [1.7, 1.45, 1.2], claw: 5.2, hook: [-0.9 * o, 0.9, 0] }); greave(S, `1${s}`, P[1].map(X), { r: 1.95, claw: 5.2 });
    leg(S, `2${s}`, P[2].map(X), { r: [1.3, 1.05, 0.75], claw: 3.0 }); leg(S, `3${s}`, P[3].map(X), { r: [1.35, 1.1, 0.78], claw: 3.0 });
    const H = HOOK.map(X); const W = (p) => { const k = pastBend(p, H[1], sub(H[1], H[0]), sub(H[2], H[1]), 0.8); const c = ss(4.6, 3.4, Math.abs(p[0])); return [['body', c], [`hook${s}`, (1 - c) * (1 - k)], [`talon${s}`, (1 - c) * k]]; };
    S.sweep(`hook arm ${s}`, { pts: [H[0], add(H[0], mul(sub(H[1], H[0]), 0.55)), H[1], add(H[1], mul(sub(H[2], H[1]), 0.5)), add(H[1], mul(sub(H[2], H[1]), 0.86))], seg: 11, sides: 8, up: [0, -1, 0.2], whole: true, ao: 0.4, width: (t) => (t < 0.4 ? 1.15 : 1.15 + 0.6 * Math.sin(Math.PI * ss(0.4, 1.05, t))), paint: ({ t, n }) => ({ m: t > 0.44 ? 'green' : 'slate', s: 0.52 + 0.26 * n[2] - 0.2 * Math.exp(-(((t - 0.46) / 0.05) ** 2)) }), skin: W });
    const e = add(H[1], mul(sub(H[2], H[1]), 0.8)); S.sweep(`hook claw ${s}`, { pts: [e, add(e, [2.0 * o, -1.5, -0.8]), add(e, [2.9 * o, -2.5, -3.4]), add(e, [2.0 * o, -3.2, -5.8])], seg: 7, sides: 7, up: [0, -1, 0.2], caps: false, whole: true, ao: 0.2, width: (t) => 1.15 * (1 - t ** 1.7) + 0.02, paint: ({ top, t }) => ({ m: 'claw', s: 0.56 + 0.2 * top + 0.1 * t }), skin: on(`talon${s}`) });
    // three blades of wing a side: the great one, the second, and a small one under it that goes with the second
    const pane = (u) => ss(-0.12, 0.8, u) ** 1.15 * (1 - ss(0.72, 1, u) ** 2.2 * 0.92); const f = (v) => [v[0] * o, v[1], v[2]]; const opt = { shape: pane, vein: 1, notch: 0.03, border: 0.19, tris: 640, belly: 1.0 };
    wingBlade(S, K, `wing ${s}`, { root: J.wing[s], tip: f([20.0, 8.6, 37.0]), face: f([-0.55, -1, 0.42]), w: 5.0, joint: `wing${s}`, lead: 0.8 * o, ...opt });
    wingBlade(S, K, `wing2 ${s}`, { root: J.wing2[s], tip: f([23.4, 8.8, 26.0]), face: f([-0.3, -1, 0.6]), w: 4.2, joint: `wing2${s}`, tone: -0.02, ...opt }); wingBlade(S, K, `wing3 ${s}`, { root: add(J.wing2[s], [0.2 * o, 0.8, -0.8]), tip: f([19.6, 9.4, 17.4]), face: f([-0.15, -0.8, 0.8]), w: 3.2, joint: `wing2${s}`, tone: -0.04, ...opt, tris: 420 });
    feeler(S, `feeler ${s}`, FEELER.map(X), s, { r: 0.34 }); sprig(S, K, s);
  }
  return S.finish({ aoGain: 0.5, lift: 0.13, cull: 0.003 });
}

function thorax(S) {
  const f = field([-7, -7, 6.8], [7, 12, 20.6], 0.23); f.add(ell([4.7, 6.0, 4.1], [0, 0.6, 13.4])); f.add(ell([4.3, 4.6, 3.6], [0, 6.0, 13.6]), 1.4); f.add(cone([0, -4, 13.4], [0, -7, 13.0], 3.3, 2.7), 1.0);
  const plate = (y) => { const x = (y + 5.8) / 4.6; return x - Math.floor(x); }; f.warp([-7, -5.8, 12], [7, 10.4, 20.6], (x, y, z) => 0.45 * ss(0, 0.14, plate(y)) * (1 - 0.9 * plate(y)) * ss(12.6, 14.6, z));
  S.surface('thorax', f, { tris: 1700, crease: 0.8, ao: 0.4, whole: true, skin: on('body'), paint: (p, n, q) => { const u = plate(p[1]); const side = ss(14.8, 12.4, p[2]); return { m: 'green', s: shellPaint('green')(p, n, q).s + 0.06 - 0.22 * side - 0.26 * Math.exp(-((Math.min(u, 1 - u) / 0.05) ** 2)) * (1 - side) }; } });
  // red spines down the middle of the back, the tallest last
  [[-3.6, 17.2, 2.4], [-0.6, 17.6, 3.2], [2.6, 17.6, 4.0], [5.8, 17.0, 4.8]].forEach(([y, z, L], i) => S.sweep(`spine ${i}`, { pts: [[0, y, z - 0.9], [0, y + 0.25 * L, z + 0.5 * L], [0, y + 0.62 * L, z + 0.96 * L]], seg: 6, sides: 7, up: [0, 1, 0], caps: false, whole: true, ao: 0.3, width: (t) => 0.34 * L ** 0.7 * (1 - t ** 1.5) + 0.02, paint: ({ side, t }) => ({ m: 'claw', s: 0.52 + 0.2 * side + 0.16 * t }), skin: on('body') }));
}

function head(S) {
  const f = field([-7.6, -17.6, 7], [7.6, -3, 19], 0.18); for (const [q, k] of HEAD) f.add(q, k);
  for (const s of SIDES) f.add(ell([EYE_R[0] * 1.03, EYE_R[1] * 0.74, EYE_R[2] * 1.03], EYES[s].at, EYES[s].axes), 0.3);
  // the mask juts out over the eyes in one hard brow
  f.add(both(cone([0.9, -13.6, 13.0], [4.9, -10.6, 16.2], 0.75, 0.6)), 0.7); f.add(both(ell([0.5, 0.5, 0.4], [0.85, -15.6, 11.5])), 0.3); f.sub(both(ell([0.32, 0.6, 0.24], [0.85, -16.1, 11.5])), 0.1); f.sub(ell([1.8, 2.8, 0.6], [0, -15.0, 9.2]), 0.2);
  const mask = (p) => Math.min(ss(-6.2, -7.4, p[1]), ss(13.2, 13.8, p[2] + 0.35 * Math.max(0, 3.2 - Math.abs(p[0]))) + ss(-13.0, -13.8, p[1]) * ss(9.0, 9.8, p[2]));
  S.surface('head', f, {
    tris: 2300, crease: 0.7, ao: 0.35, whole: true, colour: 1.4, skin: on('head'), paint: (p, n, q) => {
      if (Math.hypot(p[0] / 1.7, (p[2] - 9.2) / 0.6) < 1 && p[1] < -12.8 && n[2] < 0.5) return { m: 'maw', s: 0.3 }; if (p[1] < -15.4 && Math.hypot((Math.abs(p[0]) - 0.85) / 0.34, (p[2] - 11.5) / 0.26) < 1) return { m: 'ink', s: 0.05 };
      const sh = shellPaint('green')(p, n, q).s; const stripe = Math.abs(p[0]) < 1.15 - 0.09 * Math.max(0, -10 - p[1]) * 2 && p[2] > 14.4; return mask(p) > 0.5 && !stripe ? { m: 'brown', s: sh + 0.12 - 0.12 * ss(12.4, 10.6, p[2]) } : { m: 'green', s: sh + 0.04 + (stripe ? 0.16 : 0) };
    },
  });
  const j = field([-3.2, -16.4, 6.2], [3.2, -9.4, 10.8], 0.17); j.add(ell([2.1, 2.7, 1.15], [0, -12.8, 8.7])); j.sub(ell([1.3, 2.0, 0.55], [0, -13.4, 9.8]), 0.2); j.add(both(cone([1.2, -15.0, 8.9], [0.7, -15.9, 10.1], 0.34, 0.08)), 0.15);
  S.surface('jaw', j, { tris: 440, crease: 0.6, ao: 0.3, whole: true, colour: 1.2, skin: on('jaw'), paint: (p, n, q) => (n[2] > 0.3 && Math.hypot(p[0] / 1.5, (p[1] + 13.4) / 2.1) < 1 ? { m: 'maw', s: 0.55 } : { m: 'brown', s: shellPaint('brown')(p, n, q).s - 0.08 }) });
  // amber eyes round a small red one, cut off by the brow
  const pupil = (x, z) => { if (z > 0.52 + 0.42 * x) return { m: 'ink', s: 0.08 }; const q = Math.hypot((x + 0.2) / 0.36, (z + 0.06) / 0.42); if (q > 1.24) return null; if (q > 1) return { m: 'ink', s: 0.08 }; if (Math.hypot((x + 0.2) / 0.09, (z + 0.06) / 0.28) < 1) return { m: 'ink', s: 0.02 }; return { m: 'red', s: 0.62 + 0.24 * ss(0.2, -0.5, z), glow: 0.4 }; };
  for (const s of SIDES) compound(S, s, EYES[s], EYE_R, { size: 1.5, pupil, tris: 640, lash: 0.3, look: -0.1 });
}

/** Armour on a leg's lower half: three green plates, each lapping over the next. */
export function greave(S, n, [a, b, c], { r, claw, m = 'green', plates = 3, tris = 520, tone = 0, spur = 0 }) {
  const d = unit(sub(c, b)); const end = add(c, mul(d, -claw * 0.94)); const L = Math.hypot(...sub(end, b)); const f = field([0, 1, 2].map((i) => Math.min(b[i], end[i]) - r - 1.6 - spur), [0, 1, 2].map((i) => Math.max(b[i], end[i]) + r + 1.6 + spur), 0.22);
  f.add(cone(add(b, mul(d, -0.3)), add(b, mul(d, L * 0.45)), r * 0.96, r * 1.14)); f.add(cone(add(b, mul(d, L * 0.45)), end, r * 1.14, r * 0.8), 0.6);
  if (spur) { const out = unit([c[0] - a[0], 0.5, 0.4]); f.add(cone(add(b, mul(out, r * 0.4)), add(add(b, mul(out, r + spur * 0.5)), [0, 0, spur * 0.9]), r * 0.5, 0.1), 0.6); }
  const at = (p) => { const t = ((p[0] - b[0]) * d[0] + (p[1] - b[1]) * d[1] + (p[2] - b[2]) * d[2]) / L; const x = Math.max(0, t) * plates; return [x - Math.floor(x), t]; };
  f.warp(f.lo, f.hi, (x, y, z) => { const [u, t] = at([x, y, z]); return t < 0.02 ? 0 : 0.34 * u * ss(1, 0.88, u) - 0.12; });
  S.surface(`greave ${n}`, f, { tris, crease: 0.6, ao: 0.4, whole: true, skin: on(`shin${n}`), paint: (p, q, { cav, ridge }) => { const [u] = at(p); return { m, s: 0.5 + 0.26 * q[2] * 0.7 - 0.45 * cav + 0.3 * (ridge - 0.3) + 0.16 * ss(0.5, 0.86, u) - 0.24 * ss(0.12, 0, u) + 0.1 * Math.abs(q[0]) + tone }; } });
}

/** One long six-sided crystal, every face its own shade. */
export function bud(S, K, name, at, dir, L, r, skin, m = 'crystal', tone = 0) {
  const D = unit(dir); const X = unit([D[2] + 0.01, 0.2, -D[0]]); const e = X.map((v, i) => v - D[i] * (X[0] * D[0] + X[1] * D[1] + X[2] * D[2])); const U = unit(e); const V = [D[1] * U[2] - D[2] * U[1], D[2] * U[0] - D[0] * U[2], D[0] * U[1] - D[1] * U[0]];
  const ring = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return add(add(at, mul(D, L * 0.56)), add(mul(U, Math.cos(a) * r), mul(V, Math.sin(a) * r * 0.72))); }); const lo = at; const hi = add(at, mul(D, L)); const v = []; const T = []; const mid = add(at, mul(D, L * 0.5));
  const face = (a, b, c, s, sc) => { let n = unit([(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])]); const w = sub(a, mid); const f = n[0] * w[0] + n[1] * w[1] + n[2] * w[2] < 0; if (f) n = mul(n, -1); const o = v.length; const lit = s + 0.14 * n[2] + 0.1 * n[0] + tone; for (const [q, k] of [[a, 0], [b, 0], [c, sc]]) v.push({ p: q, n, m, s: lit + k, glow: 0.05, skin: skin(q) }); T.push(o, ...(f ? [o + 2, o + 1] : [o + 1, o + 2])); };
  for (let i = 0; i < 6; i++) { face(ring[i], ring[(i + 1) % 6], lo, 0.6 + 0.07 * (i % 2), -0.34); face(ring[i], ring[(i + 1) % 6], hi, 0.74 - 0.08 * (i % 3), 0.2); }
  K.push(name, v, T, { ao: 0.15, whole: true, occludes: false });
}
/** A sprig on the end of the abdomen: a green stem, crystals in pairs up it and one on top. */
function sprig(S, K, s) {
  const o = sideOf(s); const a = [1.1 + o * 1.5, 15.0, 32.0]; const Q = [a, [1.1 + o * 3.0, 14.4, 34.6], [1.1 + o * 3.7, 14.2, 38.0], [1.1 + o * 3.7, 14.0, 41.0]]; const W = on(`sprig${s}`);
  S.sweep(`stem ${s}`, { pts: Q, seg: 9, sides: 6, up: [0, -1, 0], whole: true, ao: 0.3, width: (t) => 0.62 - 0.3 * t, paint: ({ top }) => ({ m: 'green', s: 0.4 + 0.2 * top }), skin: (p, { t }) => { const k = ss(0, 0.3, t); return [['tail5', 1 - k], [`sprig${s}`, k]]; } });
  const c = 1.1 + o * 3.7; [[36.0, 1, 3.8, -0.1], [36.2, -1, 3.8, 0.35], [39.0, 1, 3.6, 0.55], [39.2, -1, 3.6, 0.6]].forEach(([z, d, L, up], i) => bud(S, K, `bud ${s}${i}`, [c + d * 0.25 - (z < 37 ? o * 0.35 : 0), 14.2, z], [d, -0.18, up], L * 1.12, 1.95, W)); bud(S, K, `bud ${s}top`, [c, 14.0, 40.2], [0.05 * o, 0, 1], 5.6, 2.1, W);
}

export default { build, J, EYES };

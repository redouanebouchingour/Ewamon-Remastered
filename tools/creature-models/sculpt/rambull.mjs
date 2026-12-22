// Rambull (Normal / Fighting, the last of the sheep): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a ram gone to muscle, and a centaur of a ram: four legs on cloven hooves, a woolly rump with a round tail, and where the neck should be a bodybuilder's trunk:
// a barrel chest under a shaggy bib that falls in a V, slabs of shoulder, arms as thick as its thighs that hang wide and end in hooves for fists. A small head with a long
// pink face, one brow up, half-shut eyes and half a smirk; a mop of wool; an ear in the hollow of each horn; and the horns: enormous, a full curl each, ridged, straw-coloured
// outside and slate inside, the points flicked out. All of it in cream wool that shades to brown in the folds. The front and the back drawing both show the four legs.
// The stance is the game's: facing -Y, planted, the fists hanging ready. Face, wool, hooves and ears come up from Wooltug and Mufflo.
import { DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, rng, sculpture, spline1, ss, unit } from '../src/sculpt.mjs';
import { SIDES, sideOf, skinBy, snap } from './lib/kit.mjs';
import { cloven, fleece, lambEar, wool } from './mufflo.mjs';
import { hair } from './shiveruff.mjs';
import { RAMPS as RAM, dressFace, longFace } from './wooltug.mjs';

const RAMPS = { ...RAM, curl: [[0, '#5a3818'], [0.3, '#a0733e'], [0.6, '#dcb074'], [0.85, '#f8d8a0'], [1, '#ffecc4']], slate: [[0, '#1c1a18'], [0.35, '#3e3a36'], [0.65, '#645e56'], [1, '#989086']] };

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const FEET = ['FL', 'FR', 'BL', 'BR'];
export const LEG = Object.fromEntries(FEET.map((n) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -1.0, FR: 1.0, BL: 1.0, BR: -1.0 }[n]; const q = n[0] === 'F' ? { hip: [4.4, -3.6, 13.0], knee: [5.4, -3.2 + d * 0.5, 8.0], ankle: [5.8, -4.6 + d, 3.0] } : { hip: [4.8, 10.4, 13.0], knee: [5.8, 8.6 + d * 0.5, 8.4], ankle: [6.2, 11.4 + d, 3.2] }; return [n, Object.fromEntries(Object.entries(q).map(([k, p]) => [k, [o * p[0], p[1], p[2]]]))]; }));
export const PIVOT = [0, 3.4, 15];
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const FACE = longFace([0, -9.2, 32.6], { k: 1.58, lid: 0.34, slant: 0.02, tilt: 3, smirk: 0.4, open: 14 }); export const { EYES, JAW } = FACE; const H = FACE.H;
export const J = {
  body: [0, 5.0, 15.0], chest: [0, -1.4, 17.4], head: [0, -5.6, 28.4], jaw: H.p([0, ...JAW.hinge]), ear: lr([4.4, -8.2, 34.0]), tail: [0, 17.0, 20.4], bib: [0, -7.6, 27.0],
  shoulder: lr([8.4, -2.6, 26.4]), elbow: lr([12.8, -1.6, 19.4]), wrist: lr([13.6, -5.0, 12.8]),
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const trunkW = skinBy([['body', ell([6.8, 8.4, 5.6], [0, 7.4, 15.0])], ['chest', ell([7.4, 5.8, 7.4], [0, -2.8, 23.6])], ...FEET.map((n) => [`leg${n}`, cone(add(LEG[n].hip, [Math.sign(LEG[n].hip[0]) * 0.8, 0, -1.4]), LEG[n].knee, 2.6, 2.0)])], 3.4);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(4004);
  body(S, R); for (const s of SIDES) arm(S, s, R); mop(S, R); dressFace(S, FACE, { r: [1.6, 1.05], tone: 0.78, iris: 0.34 }); horns(S); tail(S, R);
  for (const s of SIDES) lambEar(S, s, { root: J.ear[s], out: [0.9, 0.1, -0.3], L: 5.0, w: 1.6, m: 'ear', inner: 'inner', innerTone: 0.55, face: [0.2, -0.95, -0.4], tris: 300 });
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.003 });
}

/** The bib: three falls of long combed wool grown out of the breast, each hanging from the shoulders in a V to a point on the breastbone; every fall stands off the one under it, so its hem casts the line the drawing has. */
function bib(f, R) {
  const j = (a) => (R() * 2 - 1) * a; const g = field(f.lo, f.hi, f.h); g.v.set(f.v); const lay = (p, k) => { const q = snap(g, p); return add(q, mul(g.grad(...q, 1.4), k)); };
  // [height of the point, how steep the V climbs, locks to a side, length, how far it stands off]
  for (const [z0, up, n, L, off] of [[13.0, 1.0, 4, 7.0, 0.05], [17.4, 0.92, 5, 7.4, 0.55], [22.0, 0.8, 5, 6.6, 1.05]]) for (const pad of off > 0.1 ? [1, 0] : [0]) for (let i = -n; i <= n; i++) {   // first a soft pad under the fall, or you look into the dark between its locks
    const x = i * 1.36 + j(0.12); const z = z0 + up * Math.abs(x) + j(0.3) + (i % 2 ? 0.55 : 0); const l = L * (1 + j(0.12)); const inw = -0.4 * Math.sign(i) * Math.min(1, Math.abs(i) / 2); const bow = Math.sign(i || 1) * 0.25;
    const at = (t, k0) => { const k = k0 - 1.75 * pad; const X = x - inw * l * (1 - t) + bow * Math.sin(Math.PI * t); return lay([X, -11.5 + 0.055 * X * X, z + l * (1 - t)], k); }; const pts = [at(0, -0.9), at(0.35, off * 0.8), at(0.7, 0.3 + off), at(1, 0.15 + off)];
    f.add(hair(pts, pad ? 1.7 : (i ? 1.15 : 1.6) + j(0.1), g.grad(...at(0.6, 0), 1.4), 1.25, pad ? 0.3 : 0.42), pad ? 0.7 : 0.14);
  }
}

const fur = (z0, z1, depth = 0.26) => fleece(z0, z1, { hi: 0.74, depth, deep: 0.55 });
function body(S, R) {
  const f = field([-13, -13.6, 5], [13, 20.4, 34.6], 0.26);
  // the ram: a deep barrel, round buttocks, thighs
  f.add(ell([6.6, 9.4, 5.6], [0, 4.6, 15.2])); f.add(both(ell([5.2, 6.0, 6.0], [3.2, 11.4, 15.6])), 1.0); f.add(ell([5.6, 4.6, 5.4], [0, -2.6, 15.4]), 2.0);
  // the man: belly, chest, the slabs of the breast, trapezius, the wings of the back
  f.add(ell([6.6, 5.2, 5.6], [0, -2.8, 20.0]), 1.6); f.add(ell([8.2, 5.8, 6.0], [0, -2.6, 24.6]), 1.4); f.add(both(ell([4.4, 2.8, 3.2], [3.7, -6.6, 25.0])), 0.5); f.add(both(cone([1.6, -2.6, 30.6], [7.4, -2.4, 27.6], 2.8, 2.6)), 1.2); f.add(both(ell([3.6, 2.8, 5.0], [5.2, 1.4, 22.8])), 0.7); f.add(cone([0, -3.4, 28.6], [0, -6.4, 31.4], 4.2, 3.4), 1.4);
  f.sub(cone([0, 3.6, 27.5], [0, 2.8, 19.0], 0.35, 0.5), 1.4);
  for (const n of FEET) { const q = LEG[n]; const o = Math.sign(q.hip[0]); f.add(ell(n[0] === 'F' ? [2.9, 3.6, 4.2] : [3.2, 4.2, 4.6], add(q.hip, [o * 0.9, -0.2, -1.2])), 0.6); f.add(cone(add(q.hip, [o * 0.8, -0.2, -2.2]), add(q.knee, [0, 0, 0.6]), 2.9, 2.0), 0.7); f.add(cone(add(q.knee, [0, 0, 0.6]), add(q.knee, [0, -0.2, -1.4]), 2.0, 1.7), 0.5); }
  // combed wool, down and back: over the rump and the flanks in broad curls, and short over the forelegs; the belly's flanks stay smooth over the muscle
  const s_ = { W: 1.7, curl: 0.6, puff: 0.4, flat: 1.9, k: 0.5, fine: 0.6 };
  wool(f, R, { ...s_, c: [0, 7.0, 15.2], r: [8.6, 10.6, 7.0], n: 66, L: 7.6, W: 1.9, puff: 0.6, k: 0.4, flat: 1.7, curl: 0.5, loose: 0.12, vary: 0.25, flow: () => [0, 0.8, -0.9], keep: (p) => p[1] > 1.4 && p[2] > 9.6 });
  for (const n of ['FL', 'FR']) { const q = LEG[n]; wool(f, R, { ...s_, c: add(q.hip, [Math.sign(q.hip[0]) * 0.9, -0.2, -2.0]), r: [3.4, 3.9, 4.2], n: 24, L: 5.0, W: 1.4, puff: 0.28, curl: 0.4, flow: () => [0, 0.35, -1], keep: (p) => p[2] < 13.0 && p[2] > 7.6 && p[1] < 2.4 && p[0] * q.hip[0] > 6 }); }
  bib(f, R);
  wool(f, R, { ...s_, c: [0, -1.0, 24.0], r: [9.2, 6.6, 8.6], n: 72, L: 7.4, W: 1.7, puff: 0.6, k: 0.35, flat: 1.6, curl: 0.35, loose: 0.16, vary: 0.3, flow: (p) => [0.08 * p[0], 0.1, -1], keep: (p) => p[1] > 0.4 && p[2] > 17 });
  S.surface('body', f, { tris: 9600, crease: 0.9, ao: 0.45, colour: 1.0, error: 0.045, whole: true, skin: trunkW, paint: fur(13.5, 6.6, 0.2) });
  for (const n of FEET) { const q = LEG[n]; cloven(S, `leg ${n}`, { knee: add(q.knee, [0, 0, 0.4]), ankle: q.ankle, r: [1.7, 1.4], h: 2.7, w: 1.85, pad: 1.65, turn: Math.sign(q.hip[0]) * 9, tone: 0.62, tris: 520, skin: (p) => { const w = ss(q.ankle[2] + 0.9, q.ankle[2] - 0.8, p[2]); const u = ss(6.8, 9.0, p[2]) * 0.5; return [[`leg${n}`, u], [`shin${n}`, (1 - u) * (1 - w)], [`foot${n}`, (1 - u) * w]]; } }); }
}

/** An arm of its own field, so nothing tears when it lifts: the cap of the shoulder, biceps and triceps, a forearm like a club shaggy with wool, a hoof for a fist. */
function arm(S, s, R) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const lo = [0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 5.6); const hi = [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 5.6); const f = field(lo, hi, 0.22);
  const y = unit(add(w, mul(e, -1))); const near = skinBy([[`arm${s}`, cone(add(a, [o * 0.6, 0, -0.6]), e, 2.8, 2.3)], [`fore${s}`, cone(e, w, 2.4, 2.0)]], 2.2);
  f.add(ell([3.7, 3.6, 3.8], add(a, [o * 1.3, 0, 0.2]))); f.add(cone(a, e, 2.6, 2.1), 0.8); f.add(ell([2.5, 2.4, 3.3], add(lerp3(a, e, 0.6), [o * -0.1, -1.8, 0])), 0.2); f.add(ell([2.3, 2.3, 3.2], add(lerp3(a, e, 0.55), [o * 0.7, 1.6, 0])), 0.25);
  f.add(cone(e, w, 2.35, 1.9), 0.5); f.add(ell([2.7, 2.7, 3.5], add(lerp3(e, w, 0.34), [o * 0.5, -0.1, 0])), 0.45);
  // the wool lies short and combed: a fall off the cap of the shoulder, long locks down the outside of the forearm; the biceps swells bare between them
  const s_ = { W: 1.55, curl: 0.4, puff: 0.55, flat: 1.6, k: 0.32, fine: 0.6 };
  wool(f, R, { ...s_, c: lerp3(e, w, 0.45), r: [3.4, 3.4, 4.6], n: 24, L: 6.6, flow: () => add(y, [0, 0.35, 0]), keep: (p) => dot(add(p, mul(e, -1)), y) > 0.2 }); wool(f, R, { ...s_, c: add(a, [o * 1.6, 0, 1.2]), r: [3.6, 3.8, 3.6], n: 16, L: 5.8, puff: 0.4, flow: (p, n) => [n[0] * 0.35, 0.3, -1], keep: (p, n) => n[2] > -0.2 && o * p[0] > 7.6 && p[2] > 25 });
  S.surface(`arm ${s}`, f, { tris: 2300, crease: 1.0, ao: 0.42, colour: 1.0, error: 0.05, whole: true, skin: (p) => { const c = ss(1.4, -1.8, o * (p[0] - a[0])) * 0.85; return [['chest', c], ...near(p).map(([j, v]) => [j, v * (1 - c)])]; }, paint: fur(17, 10, 0.12) });
  // the hoof: two thick toes, the split in front
  const z = across([0, -1, 0.2], y); const x = cross(y, z); const at = (i, j, k) => add(w, add(add(mul(x, i), mul(y, j)), mul(z, k))); const h = field(add(w, [-4, -4, -6]), add(w, [4, 4, 3]), 0.17); const B = [x, y, z];
  for (const q of [1, -1]) { h.add(cone(at(q * 0.7, 0.2, 0), at(q * 1.0, 1.9, 0.2), 1.35, 1.5), 0.2); h.add(ell([1.25, 1.2, 1.55], at(q * 1.02, 2.4, 0.3), B), 0.35); }
  S.surface(`fist ${s}`, h, { tris: 420, crease: 0.6, ao: 0.4, whole: true, skin: only(`hand${s}`), paint: (p, n, { cav, ridge }) => ({ m: 'hoof', s: 0.52 - 0.8 * cav + 0.32 * (ridge - 0.3) + 0.2 * n[2] }) });
}

/** The mop: wool over the crown and down behind the cheeks into the bib. */
function mop(S, R) {
  const f = field([-8.6, -16.4, 24], [8.6, 1.6, 42], 0.22); f.add(ell([4.7, 4.9, 4.2], [0, -7.0, 36.0])); f.add(ell([5.0, 4.4, 5.6], [0, -5.4, 31.4]), 2);
  const open = (x, y, z) => { const q = H.back([x, y, z]); return Math.hypot(q[0] / 2.55, (q[2] + 1.2) / 3.2); };
  wool(f, R, { c: [0, -6.2, 33], r: [5.4, 5.4, 7.8], n: 70, flow: (p, n) => [n[0] * 0.6, p[2] > 36 ? n[1] * 0.9 : 0.5, -1], L: 6.0, W: 1.4, curl: 0.6, puff: 0.42, k: 0.45, fine: 0.6, keep: (p) => open(...p) > 1.12 || p[1] > -6 });
  for (const [i, x] of [-3.2, -1.7, 0, 1.6, 3.1].entries()) { const y = -11.8 + 0.2 * x * x; const d = (i % 2) * 0.6; f.add(hair([[x * 0.6, y + 3.4, 39.8 - 0.14 * x * x], [x * 0.85, y + 0.6, 39.0 - 0.14 * x * x], [x + 0.1, y - 0.5, 36.8 - 0.06 * x * x], [x + 0.4, y - 0.2, 34.9 + d - 0.05 * x * x]], 1.35, [0, -1, 0.3], 1.4, 0.65), 0.35); }
  f.sub({ lo: f.lo, hi: [8.6, -7.8, 36.2], d: (x, y, z) => Math.max((open(x, y, z) - 1) * 4, y + 8.2) }, 0.5);
  S.surface('mop', f, { tris: 2500, crease: 1.0, ao: 0.42, colour: 1.0, error: 0.05, whole: true, skin: (p) => { const w = ss(26.6, 30.4, p[2]); return [['chest', 1 - w], ['head', w]]; }, paint: fur(32, 26, 0.12) });
}

/** The horns: a full curl each, turned to face half forwards, thick as an arm at the root; the point swings out to the side. */
const HORN = (o) => { const n = unit([0.72 * o, -0.66, 0.06]); const u = unit([0.66 * o, 0.72, 0]); const c = [7.0 * o, -5.0, 33.4]; return Array.from({ length: 15 }, (_, i) => { const t = i / 14; const a = mix(128, -168, t) * DEG; const r = mix(5.5, 4.3, t ** 0.8); const w = mix(-2.6, 2.0, ss(0, 0.75, t)) + 1.6 * ss(0.7, 1, t); const flick = ss(0.8, 1, t); return add(add(c, add(mul(u, Math.cos(a) * r), [0, 0, Math.sin(a) * r])), add(mul(n, w), [o * 4.6 * flick, -1.2 * flick, 0.2 * flick])); }); };
function horns(S) {
  for (const o of [1, -1]) {
    const pts = HORN(o); const c = [7.0 * o, -5.0, 33.4]; const n = unit([0.72 * o, -0.66, 0.06]);
    S.sweep(`horn ${o}`, {
      pts, seg: 62, sides: 14, whole: true, ao: 0.45, up: (t) => { const i = Math.min(14, t * 14); const p = lerp3(pts[Math.floor(i)], pts[Math.ceil(i)], i % 1); const d = add(p, mul(c, -1)); return unit(add(add(d, mul(n, -dot(d, n))), mul(n, 0.35))); },
      width: (t) => spline1([2.5, 2.6, 2.5, 2.2, 1.7, 1.0, 0.08], t), thick: (t) => spline1([2.3, 2.4, 2.3, 2.0, 1.5, 0.9, 0.08], t), bump: (t, a) => 0.1 * Math.abs(Math.sin(t * 44)) * (1 - t) * (0.6 + 0.4 * Math.sin(a)),
      paint: ({ t, top, side: x, n: N }) => { const r = Math.abs(Math.sin(t * 44)); return top - 0.25 * Math.abs(x) > -0.12 ? { m: 'curl', s: 0.52 + 0.24 * r + 0.16 * N[2] } : { m: 'slate', s: 0.42 + 0.28 * r + 0.16 * N[2] }; }, skin: only('head'),
    });
  }
}

/** The tail: a round pom of wool. */
function tail(S, R) {
  const f = field([-3.8, 13.8, 14.4], [3.8, 21.6, 24], 0.22); f.add(ell([2.3, 2.2, 2.8], [0, 17.8, 19.0])); wool(f, R, { c: [0, 17.8, 19.0], r: [2.5, 2.5, 3.0], n: 18, L: 3.8, W: 1.15, curl: 0.8, puff: 0.4, k: 0.4 });
  S.surface('tail', f, { tris: 420, crease: 0.9, ao: 0.4, whole: true, skin: (p) => { const w = ss(15.6, 17.4, p[1]); return [['body', 1 - w], ['tail1', w]]; }, paint: fur(19, 15, 0.14) });
}

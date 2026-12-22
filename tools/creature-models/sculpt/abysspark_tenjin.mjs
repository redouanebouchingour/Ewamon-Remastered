// Abysspark Tenjin (form): the deep-sea anglerfish ascended, a blunt-nosed navy leviathan that swims through the air.
//
// From the sprite: a broad whale's head with a long closed smile, teal light along its lips and brows, white-hot eyes that
// spark lightning, a cream cloud of foam curling along the jaw; a comb of thin fins over the snout and big navy fins
// swept back off the cheeks; yellow lightning in the hide; gold spikes in collars down the back; two wings of jade
// feathers under gold leading edges; long pectoral arms, spiked in gold, trailing jade feathers; navy pelvic fins;
// a plated tail with a forked jade fan; a gold arch with laurels and a grey pearl over the brow; and the lure, a sun in a
// rayed gold ring on a navy stalk, held out to its right so that it never hides the face. It hovers (GROUND).
import { across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { pastBend } from './lib/parts.mjs';

const RAMPS = {
  navy: [[0, '#050918'], [0.2, '#0d1a3a'], [0.4, '#1a3266'], [0.6, '#2a5490'], [0.78, '#3a86a8'], [0.92, '#5fd6c0'], [1, '#bdf6da']],
  jade: [[0, '#234f52'], [0.28, '#4d8c86'], [0.5, '#6bcdb6'], [0.7, '#97ecd0'], [0.87, '#c6f8de'], [1, '#f6fff4']],
  gold: [[0, '#3a2206'], [0.3, '#8a601e'], [0.56, '#c99c3a'], [0.8, '#f4d45c'], [1, '#fff3b0']],
  bolt: [[0, '#e6b414'], [0.5, '#ffe92e'], [1, '#fffcc0']],
  foam: [[0, '#a0783c'], [0.35, '#e2c88c'], [0.7, '#faf0cc'], [1, '#fffff6']],
  sun: [[0, '#e88a10'], [0.5, '#ffc632'], [0.85, '#fff0a0'], [1, '#fffbe0']],
  pearl: [[0, '#4a5444'], [0.6, '#9aa68c'], [1, '#eef4e0']],
  ink: [[0, '#040712'], [1, '#101c3a']],
};
export const GROUND = -1.5;

const mir = (p) => [-p[0], p[1], p[2]];
const LR = (p) => ({ L: p, R: mir(p) });
const SIDES = [['L', 1], ['R', -1]];
const RIGHT = placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]);

export const TAIL = [[0, 6.0, 20.0], [0.4, 10.4, 18.2], [1.6, 14.4, 16.6], [3.6, 18.0, 16.4], [5.8, 21.0, 18.0]];
export const TAIL_JOINTS = 4;
const STALK = [[0, -4.4, 26.6], [-0.8, -6.6, 31.6], [-3.2, -10.4, 35.4], [-6.6, -14.4, 35.6], [-9.0, -17.4, 33.2], [-9.6, -18.4, 30.4]];
export const J = {
  body: [0, 1.0, 20.5], head: [0, -3.2, 20.8], jaw: [0, -5.4, 17.8], eye: LR([4.5, -12.3, 21.9]), halo: [0, -5.4, 26.6],
  lure: [STALK[0], spline(STALK, 0.4), spline(STALK, 0.98)],
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, i / TAIL_JOINTS)), forkU: spline(TAIL, 1), forkD: spline(TAIL, 1),
  wing: LR([3.0, 2.4, 26.6]), wing2: LR([8.4, 5.6, 33.0]),
  pec: LR([5.0, -4.2, 17.4]), pec2: LR([9.8, -5.0, 13.6]), pel: LR([3.2, 4.2, 14.6]), feat: LR([9.0, -3.6, 13.4]),
};
export const BULB = [-9.7, -18.6, 27.4];

const headW = (p) => { const h = ss(0.5, -5.5, p[1]); const t = ss(5.5, 9.5, p[1]); return [['head', h], ['body', 1 - h - t], ['tail1', t]]; };
const one = (j) => () => [[j, 1]];

// ---- pieces --------------------------------------------------------------------------------------------------------------

const leaf = (W, a = 0.6, m = 0.35, p = 1.5) => (t) => W * (t < m ? mix(a, 1, ss(0, m, t)) : 1 - ((t - m) / (1 - m)) ** p) + 0.015;
/** A feather: a thin blade, jade at the root and pale at the end, with darker barbs across it. */
function feather(S, name, pts, w, up, skin, { m = 'jade', seg = 10, tone = 0, sides = 6, thick = 0.16, a = 0.6 } = {}) {
  S.sweep(name, {
    pts, seg, sides, up: (t, tan) => across(up, tan), round: 0.45, ao: 0.3, caps: false, width: leaf(w, a), thick: (t) => w * thick * (1 - 0.8 * t) + 0.03,
    paint: ({ t, side, top }) => (m === 'jade'
      ? { m, s: 0.34 + tone + 0.5 * ss(0.05, 0.75, t) + 0.14 * Math.sin(t * 17 + side * 4) * (1 - 0.4 * t) - 0.14 * ss(0.35, 0, Math.abs(side)) - (top < -0.2 ? 0.05 : 0) }
      : { m, s: 0.42 + tone + 0.3 * Math.abs(side) ** 2 + 0.16 * t }), skin,
  });
}
/** A tapering gold rib or horn along pts. */
const rib = (S, name, pts, r, skin, { m = 'gold', seg = 12, sides = 6, tone = 0, up = [0, -1, 0.3], end = 0.05 } = {}) => S.sweep(name, {
  pts, seg, sides, up: (t, tan) => across(up, tan), width: (t) => mix(r, end, t ** 1.2), ao: 0.4, caps: false, paint: ({ top, t, a }) => ({ m, s: 0.5 + tone + 0.24 * top + 0.16 * t + 0.05 * Math.cos(a * 2 + t * 9) }), skin,
});
/** A gold spike standing in a collar. */
function spike(S, name, at, dir, L, r, skin) {
  const d = unit(dir); const u = across([0, 1, 0.1], d); L *= 1.25; r *= 1.2;
  S.sweep(name, { pts: [add(at, mul(d, -0.5)), add(at, mul(d, L * 0.45)), add(add(at, mul(d, L)), [0, L * 0.18, 0])], seg: 5, sides: 7, up: u, width: (t) => r * (1 - t ** 1.1) + 0.03, ao: 0.4, caps: false, paint: ({ t, a }) => ({ m: 'gold', s: 0.54 + 0.26 * t + 0.2 * Math.sin(a + 0.6) }), skin });
  S.sweep(`${name} collar`, { pts: [add(at, mul(d, -0.35)), add(at, mul(d, 0.12)), add(at, mul(d, 0.5))], seg: 2, sides: 9, up: u, width: (t) => r * mix(1.55, 1.2, t), ao: 0.4, caps: true, paint: ({ a, t }) => ({ m: 'gold', s: 0.42 + 0.2 * Math.sin(a + 0.6) + 0.2 * t }), skin });
}
const ringPts = (c, x, y, R, N = 24) => ({ pts: Array.from({ length: N + 3 }, (_, i) => { const a = ((i - 1) / N) * 2 * Math.PI; return add(c, add(mul(x, R * Math.cos(a)), mul(y, R * Math.sin(a)))); }), ease: (u) => (1 + u * N) / (N + 2), up: (t) => { const a = ((t * (N + 2) - 1) / N) * 2 * Math.PI; return add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); } });
/** Light under the skin: a flat zigzag dropped onto the field, following it. */
function bolt(S, name, f, pts, w, skin, { m = 'bolt', s = 0.6, glow = 0.35, mirror = true, taper = true, lift = 0.05 } = {}) {
  const on = pts.map((q) => { let p = q; for (let k = 0; k < 8; k++) { const g = f.grad(...p, 0.4); p = sub(p, mul(g, f.at(...p))); } const g = f.grad(...p, 0.5); return { p: add(p, mul(g, lift)), g }; });
  const n = on.length - 1; const seg = n * 2;
  for (const [sd, k] of mirror ? SIDES : [['', 1]]) {
    const X = (p) => (k > 0 ? p : mir(p));
    S.sweep(`${name} ${sd}`, { pts: on.map((q) => X(q.p)), seg, sides: 4, up: (t) => X(on[Math.round(t * n)].g), width: (t) => w * (taper ? 1.05 - t : Math.sin(Math.PI * (0.12 + 0.76 * t))), thick: 0.09, caps: false, ao: 0.1, occludes: false, paint: () => ({ m, s, glow }), skin });
  }
}

export function build() {
  const S = sculpture(RAMPS);
  const f = trunk(S);
  face(S, f); plates(S, f); lights(S, f); fins(S); spikes(S, f); tail(S); wings(S); pectorals(S); arch(S); lure(S);
  return S.finish({ aoGain: 0.75, lift: 0.16, cull: 0.004 });
}

/** The upper edge of the brows, where the light lies. */
const BROW = [cone([1.0, -16.7, 22.2], [4.6, -12.1, 24.2], 0.3, 0.4), cone([4.6, -12.1, 24.2], [6.2, -5.7, 26.9], 0.4, 0.45)];
function trunk(S) {
  const f = field([-8.4, -18.4, 10], [8.4, 13, 31], 0.23);
  f.add(ell([6.3, 7.0, 6.0], [0, -6.6, 21.4])); f.add(ell([5.1, 5.0, 3.6], [0, -11.9, 21.2]), 2.6);           // the head, blunt as a whale's
  f.add(ell([6.0, 7.6, 7.2], [0, 0.4, 20.8]), 2.6); f.add(cone([0, 4.4, 20.4], [0.3, 10.0, 18.4], 4.9, 3.1), 2.0);
  f.add(ell([3.4, 6.4, 3.0], [0, -1.6, 26.4]), 2.4);                                                         // the hump the wings stand on
  f.add(both(cone([1.0, -16.6, 21.7], [4.6, -12.0, 23.5], 0.62, 0.95)), 0.55);                                 // hard brows over the eyes, back to the cheek fins
  f.add(both(cone([4.6, -12.0, 23.5], [6.2, -5.6, 26.0], 0.95, 1.1)), 0.7);
  f.add(cone([0, -16.6, 21.0], [0, -8.6, 27.2], 0.7, 1.0), 1.0);                                              // the keel of the skull
  f.add(both(cone([0.6, -16.4, 18.6], [4.8, -12.4, 18.9], 0.75, 0.8)), 0.5); f.add(both(cone([4.8, -12.4, 18.9], [6.4, -7.2, 20.2], 0.8, 0.6)), 0.5);   // the upper lip, a long smile
  f.sub(both(ell([1.9, 1.5, 0.95], [4.95, -12.9, 21.75], eyeB())), 0.25);
  f.sub(both(cone([5.9, -5.8, 18.0], [6.2, -4.4, 24.6], 0.24, 0.24)), 0.6);                                     // the gill's fold
  // folds of hide running back from the cheeks, like overlapping plates
  f.warp([-8.4, -6, 11], [8.4, 11, 31], (x, y, z) => { const q = (y * 0.52 - (z - 20) * 0.34 * (z > 20 ? 1 : -1)) / 1.9; const v = q - Math.floor(q); return 0.3 * (ss(0, 0.16, v) * (1 - v)) * ss(-5.5, -3.5, y) - 0.1; });
  f.sub({ lo: [-8.4, -18.4, 9.8], hi: [8.4, -5, 20], d: (x, y, z) => Math.max(z - (18.05 + 0.16 * Math.max(0, y + 14) + 0.012 * x * x), y + 5.6) * 0.95 }, 0.25);      // open underneath: the jaw is its own
  S.surface('body', f, {
    tris: 5200, crease: 1.1, ao: 0.45, error: 0.04, whole: true,
    paint: (p, n, { cav, ridge }) => {
      const q = sub([Math.abs(p[0]), p[1], p[2]], [4.8, -12.7, 21.75]); const B = eyeB(); const e = Math.hypot(dot(B[0], q) / 1.95, dot(B[2], q) / 0.92);
      if (e < 1 && p[1] < -9) return { m: 'ink', s: 0.4 };
      if (n[2] < -0.7 && p[1] < -6 && p[2] < 20) return { m: 'ink', s: 0.8 };
      const lip = p[1] < -6.5 ? ss(1.5, 0.3, Math.abs(p[2] - (19.0 + 0.17 * Math.max(0, p[1] + 14)))) : 0;
      const brow = p[1] < -4 ? ss(1.35, 0.5, Math.min(BROW[0].d(Math.abs(p[0]), p[1], p[2]), BROW[1].d(Math.abs(p[0]), p[1], p[2])) + 0.7) * ss(-0.1, 0.6, n[2]) : 0;
      return { m: 'navy', s: 0.42 + 0.34 * brow - 0.85 * cav + 0.95 * (ridge - 0.12) + 0.16 * n[2] + 0.22 * lip + 0.35 * ss(1.9, 1.0, e) * (p[1] < -8 ? 1 : 0) - 0.12 * ss(18, 14, p[2]) };
    },
    skin: headW,
  });
  // the lower jaw: a heavy cup, its lip riding up into the smile
  const j = field([-7.4, -17.4, 11.6], [7.4, -3.4, 21.2], 0.23);
  j.add(ell([5.6, 6.6, 4.0], [0, -8.8, 17.2])); j.add(ell([4.5, 4.4, 3.0], [0, -12.0, 16.8]), 1.6);
  j.and({ d: (x, y, z) => (z - (18.35 + 0.16 * Math.max(0, y + 14) + 0.012 * x * x)) * 0.95 }, 0.3);
  j.sub(ell([4.3, 5.6, 2.0], [0, -8.8, 19.0]), 0.3);
  S.surface('jaw', j, {
    tris: 1000, crease: 0.9, ao: 0.45, whole: true, skin: (p) => { const k = ss(-3.6, -6.4, p[1]); return [['jaw', k], ['head', 1 - k]]; },
    paint: (p, n, { cav, ridge }) => (n[2] > 0.35 && Math.hypot(p[0] / 4.2, (p[1] + 8.8) / 5.6) < 1 ? { m: 'ink', s: 1 } : { m: 'navy', s: 0.36 - 0.6 * cav + 0.8 * (ridge - 0.14) + 0.12 * n[2] + 0.12 * ss(-0.2, -0.9, n[1]) }),
  });
  f.jaw = j;
  return f;
}

/** The eye's own axes: turned to the side of the head, its outer corner raised. */
function eyeB() { const x = unit([0.68, 0.64, 0.36]); const y = across([0.68, -0.73, 0], x); return [x, y, cross(x, y)]; }
const EYE = [4.62, -12.75, 21.75];

function face(S, f) {
  for (const [s, m] of SIDES) {
    const e = field([2.0, -15.4, 19.8], [7.4, -9.8, 23.8], 0.12); e.add(ell([1.6, 0.6, 0.66], EYE, eyeB()));
    S.surface(`eye ${s}`, e, { place: m > 0 ? null : RIGHT, whole: true, tris: 120, ao: 0, skin: one(`eye${s}`), paint: (p) => { const q = sub(p, EYE); return { m: 'sun', s: 1.05 - 0.4 * Math.hypot(dot(eyeB()[0], q) / 1.45, dot(eyeB()[2], q) / 0.72), glow: 0.55 }; } });
  }
  // the foam along the jaw: curls of cloud, big at the corner of the smile, small at the chin
  const c = field([0.2, -18, 12.6], [8.4, -5.2, 21.4], 0.2);
  const line = [[1.0, -16.3, 15.6], [2.8, -15.4, 15.4], [4.4, -13.6, 15.9], [5.5, -11.4, 16.6], [6.1, -9.2, 17.6], [6.3, -7.6, 18.9]];
  for (let i = 0; i < 12; i++) { const u = i / 11; const p = spline(line, u); const r = (0.5 + 0.7 * u) * (1 + 0.2 * Math.sin(i * 2.4)); c.add(ell([r, r, r], add(p, [0.05, -0.05, 0.6 * Math.sin(i * 1.9) * (0.5 + u)])), 0.22); }
  for (const [u, dz, r] of [[0.3, -1.1, 0.42], [0.5, -1.35, 0.5], [0.68, -1.5, 0.46], [0.86, -1.5, 0.55], [0.95, 1.2, 0.5], [0.6, 1.05, 0.4]]) c.add(ell([r, r, r], add(spline(line, u), [0, 0, dz])), 0.1);
  for (const [s, m] of SIDES) S.surface(`foam ${s}`, c, { place: m > 0 ? null : RIGHT, tris: 900, error: 0.02, crease: 0.8, ao: 0.35, whole: true, skin: one('jaw'), paint: (p, n, { cav, ridge }) => ({ m: 'foam', s: 0.88 - 1.15 * cav + 0.12 * ridge + 0.12 * n[2] }) });
  // little navy barbs under the chin
  for (const [s, m] of SIDES) [[1.2, -13.4, 13.7, 3.0], [2.9, -11.2, 13.2, 3.4], [4.0, -8.6, 13.2, 3.4]].forEach(([x, y, z, L], i) => feather(S, `barb ${s}.${i}`, [[x * m, y, z + 0.8], [x * 1.1 * m, y + 1.2, z - L * 0.35], [x * 1.15 * m, y + 3.6, z - L * 0.75]], 0.72, [m * 0.5, -1, 0], one('jaw'), { m: 'navy', seg: 5, thick: 0.4 }));
  // the comb over the snout
  for (const [s, m] of SIDES) [[1.0, -15.6, 22.6, 2.4], [1.9, -14.0, 23.5, 3.0], [2.8, -12.0, 24.4, 3.6], [3.6, -9.8, 25.2, 4.0]].forEach(([x, y, z, L], i) => feather(S, `comb ${s}.${i}`, [[x * m, y, z - 0.7], [x * 1.25 * m, y + 0.7, z + L * 0.45], [x * 1.5 * m, y + 2.4, z + L]], 1.05, [m, -0.25, 0.1], one('head'), { m: 'navy', seg: 6, thick: 0.45, tone: 0.06 }));
}
/** Long plates of hide lying on the flanks, one over the next, teal along their edges, a slash of light in every other. */
function plates(S, f) {
  const P = [[[5.6, -5.0, 24.4], [5.4, -1.6, 26.0], [4.6, 2.2, 26.4], 1.35], [[6.4, -4.6, 21.8], [6.6, -0.8, 23.0], [5.8, 3.6, 23.0], 1.45], [[6.6, -4.4, 19.2], [6.6, -0.4, 19.8], [5.9, 4.2, 19.6], 1.5], [[5.8, -3.6, 16.2], [5.8, 0.4, 16.0], [5.0, 4.6, 16.0], 1.4], [[4.2, -3.0, 14.4], [4.0, 1.4, 13.8], [3.4, 5.4, 14.4], 1.3],
    [[5.2, 1.6, 24.4], [4.4, 5.0, 23.8], [3.4, 8.6, 21.8], 1.25], [[5.8, 2.2, 21.4], [4.9, 5.8, 20.6], [3.6, 9.6, 19.2], 1.3], [[5.2, 2.6, 17.6], [4.4, 6.0, 17.0], [3.2, 9.6, 16.8], 1.2]];
  for (const [s, m] of SIDES) P.forEach(([a, b, c, w], i) => {
    const on = [a, lerp3(a, b, 0.55), b, lerp3(b, c, 0.55), c].map((q) => { let p = q; for (let k = 0; k < 8; k++) p = sub(p, mul(f.grad(...p, 0.4), f.at(...p))); return { p, n: f.grad(...p, 0.7) }; });
    const X = (p) => [p[0] * m, p[1], p[2]]; const n = on.length - 1;
    S.sweep(`plate ${s}.${i}`, {
      pts: on.map((q, k) => X(add(q.p, mul(q.n, 0.02 + 0.1 * k)))), seg: 8, sides: 6, up: (t) => X(on[Math.round(t * n)].n), round: 0.4, ao: 0.5, caps: false, width: leaf(w, 0.7, 0.4, 1.7), thick: (t, sa) => (sa > 0 ? 0.34 : 0.3) * (1 - 0.5 * t),
      paint: ({ t, side, top }) => { const x = Math.abs(side); if (i % 2 === 1 && x < 0.3 && top > 0 && t > 0.3 && t < 0.72) return { m: 'bolt', s: 0.5, glow: 0.25 }; return { m: 'navy', s: 0.4 + 0.42 * ss(0.5, 1, x) + 0.14 * t }; }, skin: headW,
    });
  });
}

function lights(S, f) {
  const B = (n, pts, w, o) => bolt(S, n, f, pts, w, headW, o);
  // sparks off the eye, and lightning down the flank
  B('spark a', [[5.9, -10.8, 22.4], [6.2, -9.2, 23.2], [6.4, -7.8, 22.7], [6.4, -6.0, 23.4]], 0.16, { s: 1, glow: 0.6 }); B('spark b', [[6.2, -8.4, 22.8], [5.8, -7.4, 24.2], [6.0, -6.0, 24.6]], 0.13, { s: 1, glow: 0.6 });
  B('spark c', [[6.0, -9.6, 21.6], [6.4, -8.0, 21.2], [6.5, -6.4, 21.6]], 0.13, { s: 1, glow: 0.6 });
  B('flash a', [[6.6, -5.0, 20.8], [6.4, -3.6, 22.4], [6.5, -3.2, 21.6], [6.2, -1.6, 24.0]], 0.62); B('flash b', [[6.4, -0.6, 22.6], [6.2, 0.8, 21.6], [6.2, 1.0, 22.4], [5.8, 3.4, 20.0]], 0.56); B('flash c', [[6.0, -1.8, 17.6], [6.0, -0.4, 16.4], [6.0, 0.0, 17.2], [5.4, 2.2, 15.2]], 0.55); B('flash d', [[5.0, 4.4, 20.8], [4.6, 5.8, 19.6], [4.5, 6.2, 20.4], [3.8, 8.4, 18.6]], 0.42);
  B('vein a', [[2.0, -15.4, 21.8], [3.0, -13.6, 22.6], [2.6, -12.2, 23.4], [3.4, -10.6, 24.4], [2.8, -9.0, 25.4]], 0.12, { taper: false }); B('vein b', [[6.2, -2.6, 24.6], [5.4, -1.0, 25.4], [5.6, 0.4, 24.4], [4.8, 2.0, 25.0], [4.6, 3.8, 23.6]], 0.13, { taper: false });
  B('vein c', [[5.8, 1.4, 18.6], [5.4, 3.0, 17.6], [5.0, 3.6, 18.4], [4.4, 5.6, 17.0]], 0.12, { taper: false }); B('vein d', [[0.4, -12, 25.4], [1.0, -10.2, 26.2], [0.5, -8.6, 27.0], [1.0, -7.0, 27.6]], 0.12, { taper: false });
  const t = { m: 'navy', s: 0.95, glow: 0.12 };
  B('teal a', [[6.3, -4.4, 23.8], [5.6, -2.2, 26.0], [4.6, 0.2, 27.0]], 0.34, t); B('teal b', [[6.2, -1.0, 19.6], [6.0, 1.4, 18.4], [5.2, 3.8, 18.6]], 0.3, t); B('teal c', [[5.2, 3.0, 22.4], [4.6, 5.2, 21.8], [3.8, 7.6, 20.6]], 0.28, t);
}

function fins(S) {
  // navy fins swept back off the cheeks, a streak of light down each
  const F = [[[4.0, -4.4, 26.2], [5.2, -1.4, 29.2], [6.2, 2.6, 31.4], [7.0, 7.2, 32.6], 2.0], [[5.6, -3.6, 23.8], [7.8, -0.4, 25.6], [9.4, 3.8, 26.8], [10.4, 8.6, 27.0], 1.75], [[6.0, -2.8, 20.8], [8.0, 0.4, 21.4], [9.2, 4.0, 21.6], [9.8, 7.8, 21.0], 1.35]];
  for (const [s, m] of SIDES) F.forEach(([a, b, c, d, w], i) => {
    const pts = [a, b, c, d].map((p) => [p[0] * m, p[1], p[2]]); const up = [m, -0.35, 0.35];
    const sk = (p, { t }) => { const k = ss(0.5, 0, t); return [['head', 0.4 + 0.6 * k], ['body', 0.6 - 0.6 * k]]; };
    feather(S, `cheek fin ${s}.${i}`, pts, w, up, sk, { m: 'navy', seg: 11, sides: 8, thick: 0.42, tone: 0.0 });
    const o = across(up, unit(sub(pts[3], pts[0])));
    S.sweep(`fin streak ${s}.${i}`, { pts: [0.22, 0.4, 0.58, 0.76].map((t) => add(spline(pts, t), mul(o, w * 0.4 * (1 - 0.8 * t) + 0.05))), seg: 6, sides: 4, up: o, width: (t) => w * 0.24 * (1 - t) + 0.02, thick: 0.08, ao: 0.1, caps: false, occludes: false, paint: ({ t }) => (t < 0.45 ? { m: 'bolt', s: 0.6, glow: 0.3 } : { m: 'navy', s: 0.96, glow: 0.1 }), skin: sk });
  });
  // the pelvic fins: navy over jade, a gold edge
  for (const [s, m] of SIDES) {
    const X = (p) => [p[0] * m, p[1], p[2]]; const sk = (p, { t }) => { const k = ss(0, 0.25, t); return [['body', 1 - k], [`pel${s}`, k]]; };
    feather(S, `pelvic ${s}`, [[3.0, 3.6, 15.6], [4.6, 5.6, 11.6], [6.0, 8.2, 8.0], [7.2, 11.2, 4.6]].map(X), 1.9, X([1, -0.5, 0]), sk, { m: 'navy', seg: 10, sides: 8, thick: 0.3 });
    feather(S, `pelvic jade ${s}`, [[2.8, 4.6, 14.8], [3.8, 7.6, 11.4], [4.6, 10.8, 8.6], [5.6, 14.2, 6.2]].map(X), 1.5, X([1, -0.3, 0.3]), sk, { seg: 9 });
    rib(S, `pelvic rib ${s}`, [[3.6, 2.6, 15.0], [5.4, 4.2, 11.0], [6.8, 6.8, 7.4], [7.8, 10.2, 3.8]].map(X), 0.42, sk, { up: X([1, -0.5, 0]) });
  }
}

function spikes(S, f) {
  // two rows down the back, big over the shoulders, small towards the tail
  const drop = (q) => { let p = q; for (let k = 0; k < 8; k++) p = sub(p, mul(f.grad(...p, 0.4), f.at(...p))); return { p, n: f.grad(...p, 0.8) }; };
  [[4.6, -0.6, 28, 3.4, 0.9], [3.6, 3.4, 28, 4.2, 1.05], [5.8, 2.8, 24, 3.8, 1.0], [4.4, 6.6, 24, 3.4, 0.9], [3.2, 9.0, 21.6, 2.8, 0.78]].forEach(([x, y, z, L, r], i) => {
    for (const [s, m] of SIDES) { const q = drop([x, y, z]); const X = (p) => [p[0] * m, p[1], p[2]]; spike(S, `spike ${s}.${i}`, X(q.p), X(unit(add(q.n, [0, 0.75, 0.25]))), L, r, headW); }
  });
  [[0, 5.6, 27, 3.2, 0.85], [0, 8.6, 24, 2.6, 0.7]].forEach(([x, y, z, L, r], i) => { const q = drop([x, y, z]); spike(S, `spike mid ${i}`, q.p, unit(add(q.n, [0, 0.7, 0.2])), L, r, headW); });
}

function tailW(t) {
  const x = Math.min(TAIL_JOINTS - 1, Math.max(-0.5, t * TAIL_JOINTS - 0.5)); const i = Math.floor(x); const k = ss(0, 1, x - i); const nm = (q) => (q < 0 ? 'body' : `tail${q + 1}`);
  return i + 1 < TAIL_JOINTS ? [[nm(i), 1 - k], [nm(i + 1), k]] : [[nm(i), 1]];
}
function tail(S) {
  // plated: each ring steps out over the next
  const R = [4.1, 2.9, 2.1, 1.5, 1.15]; const saw = (t) => { const x = t * 8; return 1 - (x - Math.floor(x)); };
  S.sweep('tail', { pts: TAIL, seg: 32, sides: 12, up: [0, 0, 1], width: (t) => spline1(R, t) * 0.92, thick: (t) => spline1(R, t), bump: (t) => 0.12 * saw(t), ao: 0.5, paint: ({ t, top }) => ({ m: 'navy', s: 0.26 + 0.3 * saw(t) + 0.14 * top }), skin: (p, { t }) => tailW(t) });
  for (let i = 0; i < 6; i++) { const t = 0.2 + i * 0.14; const c = spline(TAIL, t); const r = spline1(R, t); const T = unit(sub(spline(TAIL, t + 0.03), spline(TAIL, t - 0.03))); const U = across([0, 0, 1], T); const B = cross(T, U); for (const k of [0.6, -0.6]) { const d = unit(add(mul(U, 1), mul(B, k * 1.2))); spike(S, `tail spike ${i}.${k}`, add(c, mul(d, r * 0.92)), unit(add(d, mul(T, 0.9))), 1.9 - i * 0.16, 0.5 - i * 0.045, () => tailW(t)); } }
  // the fan: two lobes standing on edge, jade over navy, a yellow stripe and gold along the leading edges
  const e = spline(TAIL, 0.97); const up = [1, -0.55, 0];
  for (const [n, k, tip] of [['U', 1, [10.2, 27.4, 27.6]], ['D', -1, [9.2, 27.0, 8.8]]]) {
    const sk = (p, { t }) => { const w = ss(0, 0.2, t); return [['tail4', 1 - w], [`fork${n}`, w]]; };
    const mid = add(lerp3(e, tip, 0.5), [0, 0.6, -k * 0.9]);
    feather(S, `fork ${n}`, [e, lerp3(e, mid, 0.55), mid, tip], 1.9, up, sk, { m: 'navy', seg: 10, sides: 8, thick: 0.2, tone: 0.02, a: 0.45 });
    rib(S, `fork edge ${n}`, [add(e, [0, -0.6, k * 0.5]), add(lerp3(e, mid, 0.6), [0, -0.9, k * 1.5]), add(mid, [0.1, -0.7, k * 1.7]), add(tip, [0.3, 0.2, k * 0.9])], 0.55, sk, { up });
    S.sweep(`fork stripe ${n}`, { pts: [0.3, 0.5, 0.7, 0.86].map((t) => add(spline([e, lerp3(e, mid, 0.55), mid, tip], t), mul(unit(up), 0.32 * (1 - 0.6 * t)))), seg: 6, sides: 4, up, width: (t) => 0.62 * Math.sin(Math.PI * (0.15 + 0.8 * t)), thick: 0.14, ao: 0.1, caps: false, paint: () => ({ m: 'bolt', s: 0.55, glow: 0.25 }), skin: sk });
    [0.95, 0.72, 0.5].forEach((q, i) => { const end = add(lerp3(e, tip, q), [1.4 - 0.1 * i, 3.0 + 0.8 * i, -k * (2.2 + 0.9 * i)]); feather(S, `fork jade ${n}.${i}`, [lerp3(e, mid, 0.5 - 0.12 * i), add(lerp3(e, tip, q * 0.62), [0.3, 1.0, -k * 0.6]), end], 1.35 - 0.12 * i, up, sk, { seg: 8, tone: 0.04 * i }); });
  }
}

function wings(S) {
  // each wing: a gold leading edge, and a fan of long jade feathers hung off it
  const E = [[2.6, 2.0, 26.0], [5.4, 3.0, 31.0], [9.0, 5.6, 35.2], [13.4, 9.6, 38.6], [17.2, 13.8, 40.6]];
  for (const [s, m] of SIDES) {
    const X = (p) => [p[0] * m, p[1], p[2]]; const sk = (p, { t }) => { const a = ss(0, 0.16, t); const b = ss(0.34, 0.66, t); return [['body', 1 - a], [`wing${s}1`, a * (1 - b)], [`wing${s}2`, a * b]]; };
    rib(S, `wing edge ${s}`, E.map(X), 0.95, sk, { seg: 16, sides: 7, up: X([0.2, -1, 0.4]), end: 0.06 });
    [[0.14, 1.7], [0.26, 1.9], [0.38, 1.6]].forEach(([t, L], i) => spike(S, `wing spike ${s}.${i}`, X(add(spline(E, t), [0, -0.3, 0.4])), X([-0.2, -0.35, 1]), L, 0.42, () => [[`wing${s}1`, 1]]));
    const tips = [[18.0, 15.6, 38.4, 1.7], [18.2, 17.4, 34.8, 1.9], [16.8, 17.8, 31.2, 1.9], [14.6, 17.4, 28.0, 1.85], [11.8, 16.4, 25.4, 1.7], [8.8, 14.6, 23.8, 1.5]];
    tips.forEach(([x, y, z, w], i) => {
      const u = 0.6 - i * 0.1; const a = spline(E, u); const b = [x, y, z]; const q = add(lerp3(a, b, 0.55), [0.3, 0.2, 1.1]);
      feather(S, `wing feather ${s}.${i}`, [a, lerp3(a, q, 0.5), q, add(lerp3(q, b, 0.7), [0, 0, 0.3]), b].map(X), w, X([0.35, -1, 0.35]), () => { const k = ss(0.3, 0.6, u); return [[`wing${s}1`, 1 - k], [`wing${s}2`, k]]; }, { seg: 10, tone: (i % 2) * 0.05 });
      if (i % 2 === 0) rib(S, `wing quill ${s}.${i}`, [lerp3(a, q, 0.2), q, lerp3(q, b, 0.8)].map((p) => X(add(p, [0.08, -0.3, 0.1]))), 0.2, () => { const k = ss(0.3, 0.6, u); return [[`wing${s}1`, 1 - k], [`wing${s}2`, k]]; }, { seg: 7, sides: 4, end: 0.03, up: X([0.35, -1, 0.35]) });
    });
  }
}

function pectorals(S) {
  const a = [4.4, -4.0, 18.0]; const e = J.pec2.L; const w = [15.4, -2.6, 9.8]; const tip = [17.6, -0.4, 7.4];
  const f = field([1.8, -8.6, 5.4], [19, 2.6, 22], 0.22);
  f.add(cone(a, e, 2.3, 1.75)); f.add(cone(e, w, 1.7, 1.05), 0.8); f.add(cone(w, tip, 1.0, 0.12), 0.5);
  f.add(ell([1.6, 1.8, 3.0], lerp3(a, e, 0.45), [across([1, 0, 0], unit(sub(e, a))), cross(unit(sub(e, a)), across([1, 0, 0], unit(sub(e, a)))), unit(sub(e, a))]), 0.6);
  const armW = (s) => (p) => { const q = s === 'R' ? mir(p) : p; const r = ss(4.0, 6.6, q[0]); const b = pastBend(q, e, sub(e, a), sub(w, e), 1.6); return [['body', 0.5 * (1 - r)], ['head', 0.5 * (1 - r)], [`pec${s}1`, r * (1 - b)], [`pec${s}2`, r * b]]; };
  for (const [s, m] of SIDES) {
    const X = (p) => [p[0] * m, p[1], p[2]]; const sk = armW(s);
    S.surface(`arm ${s}`, f, { place: m > 0 ? null : RIGHT, tris: 820, crease: 0.9, ao: 0.45, paint: (p, n, { cav, ridge }) => ({ m: 'navy', s: 0.4 - 0.7 * cav + 0.5 * (ridge - 0.1) + 0.24 * n[2] + 0.12 * ss(12, 17, p[0]) }), skin: sk });
    if (m > 0) { bolt(S, 'arm flash', f, [[7.4, -6.4, 16.2], [9.4, -7.0, 14.2], [9.0, -6.6, 13.4], [12.6, -5.8, 11.4]], 0.5, (p) => armW(p[0] > 0 ? 'L' : 'R')(p)); bolt(S, 'arm vein', f, [[6.0, -5.0, 19.0], [8.4, -5.6, 17.0], [10.0, -4.6, 15.6], [13.0, -4.4, 12.8]], 0.13, (p) => armW(p[0] > 0 ? 'L' : 'R')(p), { taper: false }); }
    [[0.18, 2.0], [0.4, 2.4], [0.62, 2.2], [0.84, 1.7]].forEach(([u, L], i) => { const c = add(spline([a, e, w], 0.2 + u * 0.8), [0.5, -0.7, 1.15 - 0.4 * u]); spike(S, `arm spike ${s}.${i}`, X(c), X([0.55, -0.5, 0.9]), L, 0.56 - 0.06 * i, () => sk(X(c))); });
    // the feathers hang off the arm's trailing edge, longest at the wrist
    const F = [[0.26, [6.6, 4.6, 7.2], 1.5], [0.44, [9.6, 6.2, 3.6], 1.75], [0.62, [13.0, 7.2, 1.4], 1.85], [0.78, [16.6, 7.4, 0.6], 1.8], [0.92, [19.6, 6.4, 1.8], 1.5]];
    F.forEach(([u, b, W], i) => {
      const r = spline([a, e, w], u); const q = add(lerp3(r, b, 0.5), [1.0, 0.2, 0.9]); const fw = (p, { t }) => { const k = ss(0.12, 0.7, t); return [...sk(X(r)).map(([j, v]) => [j, v * (1 - k)]), [`feat${s}`, k]]; };
      feather(S, `arm feather ${s}.${i}`, [r, lerp3(r, q, 0.5), q, add(lerp3(q, b, 0.65), [0.3, 0, 0.2]), b].map(X), W, X([0.6, -1, 0.15]), fw, { seg: 10, tone: (i % 2) * 0.05 });
      if (i !== 1) rib(S, `arm quill ${s}.${i}`, [r, q, lerp3(q, b, 0.85)].map((p) => X(add(p, [0.15, -0.35, 0]))), 0.27, fw, { seg: 8, sides: 4, end: 0.03, up: X([0.6, -1, 0.15]) });
    });
    // navy over the first feathers, as the hide runs down into them
    [0, 1, 2].forEach((i) => { const [u, b, W] = F[i + 1]; const r = add(spline([a, e, w], u), [0, -0.4, 0]); const end = add(lerp3(r, b, 0.52), [0.9, -0.5, 0.6]); feather(S, `arm hide ${s}.${i}`, [r, add(lerp3(r, end, 0.5), [0.3, -0.1, 0.3]), end].map(X), W * 0.85, X([0.6, -1, 0.15]), (p, { t }) => { const k = ss(0.2, 1, t) * 0.5; return [...sk(X(r)).map(([j, v]) => [j, v * (1 - k)]), [`feat${s}`, k]]; }, { m: 'navy', seg: 6, thick: 0.24 }); });
  }
}

function arch(S) {
  // the gold arch over the brow: laurels up its feet, a grey pearl at the crown
  const h = one('halo'); const c = [0, -5.6, 28.4]; const Rx = 5.4; const Rz = 7.6;
  const at = (a) => add(c, [Rx * Math.cos(a), 0.12 * Rz * Math.sin(a), Rz * Math.sin(a)]);
  const pts = Array.from({ length: 13 }, (_, i) => at(mix(-0.42, Math.PI + 0.42, i / 12)));
  S.sweep('arch', { pts, seg: 30, sides: 7, up: (t) => { const a = mix(-0.42, Math.PI + 0.42, t); return [Math.cos(a), 0, Math.sin(a)]; }, width: () => 0.42, thick: 0.36, ao: 0.25, whole: true, paint: ({ top, t }) => ({ m: 'gold', s: 0.62 + 0.22 * top + 0.08 * Math.sin(t * 12) }), skin: h });
  for (const k of [0, 1]) for (let i = 0; i < 5; i++) for (const o of [1, -1]) {
    const a = k ? Math.PI + 0.36 - i * 0.15 : -0.36 + i * 0.15; const p = at(a); const n = [Math.cos(a), 0, Math.sin(a)]; const T = [-Math.sin(a) * (k ? -1 : 1), 0, Math.cos(a) * (k ? -1 : 1)]; const d = unit(add(mul(T, 1.1), add(mul(n, 0.8 * (o > 0 ? 1 : 0.3)), [0, o > 0 ? 0 : -0.7, 0])));
    S.sweep(`laurel ${k}.${i}.${o}`, { pts: [p, add(p, mul(d, 0.8)), add(p, add(mul(d, 1.5), mul(T, 0.2)))], seg: 3, sides: 4, up: across([0, 1, 0], d), width: (t) => 0.46 * Math.sin(Math.PI * (0.2 + 0.78 * t)), thick: 0.16, ao: 0.2, caps: false, paint: ({ t, side }) => ({ m: 'gold', s: 0.5 + 0.3 * t + 0.1 * side }), skin: h });
  }
  const g = field([-2, -7.4, 33.6], [2, -3, 38.6], 0.15); const top = at(Math.PI / 2);
  g.add(ell([1.25, 0.6, 1.45], top)); g.sub(ell([0.85, 0.7, 1.05], add(top, [0, -0.5, 0])), 0.08); S.surface('bezel', g, { tris: 180, ao: 0.2, whole: true, crease: 0.4, paint: (p, n, { cav, ridge }) => ({ m: 'gold', s: 0.66 - 0.7 * cav + 0.4 * (ridge - 0.2) }), skin: h });
  const q = field([-1.6, -7.4, 34], [1.6, -3.4, 38], 0.14); q.add(ell([0.85, 0.75, 1.05], add(top, [0, -0.15, 0]))); S.surface('pearl', q, { tris: 100, ao: 0, whole: true, paint: (p, n) => ({ m: 'pearl', s: 0.55 + 0.45 * n[2] - 0.2 * n[0] }), skin: h });
}

function lure(S) {
  const sk = (p, { t }) => { const a = ss(0, 0.1, t); const b = ss(0.28, 0.52, t); return [['head', 1 - a], ['lure1', a * (1 - b)], ['lure2', a * b]]; };
  S.sweep('stalk', { pts: STALK, seg: 26, sides: 8, up: [0, -1, 0.2], width: (t) => mix(1.05, 0.5, t ** 0.7), ao: 0.35, paint: ({ top, t, a }) => ({ m: 'navy', s: 0.4 + 0.28 * top + 0.1 * Math.sin(a * 2 + t * 20) }), skin: sk });
  // a thread of lightning wound round the stalk
  const N = 14; const U = [0, -1, 0.2];
  S.sweep('stalk vein', { pts: Array.from({ length: N + 1 }, (_, i) => { const t = 0.08 + (i / N) * 0.86; const c = spline(STALK, t); const T = unit(sub(spline(STALK, t + 0.02), spline(STALK, t - 0.02))); const u = across(U, T); const b = cross(T, u); const a = t * 10; return add(c, mul(add(mul(u, Math.cos(a)), mul(b, Math.sin(a))), mix(1.05, 0.5, t ** 0.7) + 0.02)); }), seg: 28, sides: 3, up: U, width: () => 0.12, ao: 0, caps: false, occludes: false, paint: () => ({ m: 'bolt', s: 0.8, glow: 0.4 }), skin: (p, { t }) => sk(p, { t: 0.08 + t * 0.86 }) });
  const L = one('lure3'); const c = BULB;
  const f = field(sub(c, [3, 3, 3]), add(c, [3, 3, 3]), 0.2); f.add(ell([2.15, 2.15, 2.15], c));
  S.surface('sun', f, { tris: 260, ao: 0, whole: true, paint: (p, n) => ({ m: 'sun', s: 0.22 - 0.2 * n[1] + 0.16 * n[2], glow: 0.3 }), skin: L });
  // the ring faces half to the side the art is seen from
  const y = unit([0.42, 1, 0.1]); const x = across([1, 0, 0], y); const z = cross(x, y);
  const R = ringPts(c, x, z, 2.85); S.sweep('sun ring', { ...R, seg: 24, sides: 6, width: () => 0.42, thick: 0.3, ao: 0.15, caps: false, whole: true, paint: ({ top }) => ({ m: 'gold', s: 0.66 + 0.2 * top }), skin: L });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; const d = add(mul(x, Math.cos(a)), mul(z, Math.sin(a))); S.sweep(`ray ${i}`, { pts: [add(c, mul(d, 3.0)), add(c, mul(d, 3.6)), add(c, mul(d, 4.4))], seg: 2, sides: 4, up: y, width: (t) => 0.5 * (1 - t) + 0.02, ao: 0.1, caps: false, paint: ({ t }) => ({ m: 'gold', s: 0.6 + 0.3 * t }), skin: L }); }
}

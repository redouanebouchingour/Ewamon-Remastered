// Zaptus (Electric, first stage): a plump violet egg with a live wire for a topknot. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: one egg for head and body, widest low down, deep violet, paler where the light falls on the crown; two enormous upright
// oval eyes, a navy rim round turquoise with a big pale heart; the tiniest of mouths; cream markings: a grain on the brow, one on each flank, a hill over
// the belly whose foot runs round underneath, and at the back a stalk with a knob; stubby flippers held out, two stub feet; on the crown a knot of dark
// indigo leaves with one fat horn bending over to its left, from which pale blue lightning jumps, a zigzag and three loose sparks.
// The stance is the game's: facing -Y.
//
// The face changes by swapping parts, each on its own joint: the eyes, their shut and happy lines, the dot of a mouth and the open one.
import { DEG, across, add, clamp, cone, cross, ell, field, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, sideOf, snap } from './lib/kit.mjs';

const RAMPS = {
  hide: [[0, '#1c0a2c'], [0.2, '#3c1656'], [0.42, '#642c86'], [0.62, '#8a4aa8'], [0.8, '#a668c0'], [1, '#c898dc']],
  cream: [[0, '#6a4428'], [0.3, '#b88a4e'], [0.55, '#e0b870'], [0.8, '#fadc9c'], [1, '#fff0c4']],
  knot: [[0, '#0c0620'], [0.3, '#241244'], [0.6, '#46246e'], [0.85, '#7c48a6'], [1, '#a878d0']],
  bolt: [[0, '#5a6ad8'], [0.4, '#86aef4'], [0.75, '#b8dcff'], [1, '#f0fbff']],
  navy: [[0, '#081428'], [0.6, '#143a62'], [1, '#2a6490']],
  eye: [[0, '#0e6c78'], [0.35, '#20a8a4'], [0.6, '#3cd2c2'], [0.82, '#8af0e2'], [1, '#d8fff8']],
  white: [[0, '#c8e8f0'], [1, '#ffffff']],
  mouth: [[0, '#1c0a24'], [0.5, '#8a2a52'], [1, '#f08aa0']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const EGG = [[ell([11.0, 9.9, 10.6], [0, 0, 13.0]), 0], [ell([8.8, 8.2, 8.6], [0, 0.2, 19.9]), 3.6]];
const sm = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const egg = (p) => EGG.reduce((m, [q, k]) => sm(m, q.d(...p), k), 99);
/** The front of the egg at (x, z), pushed out by `k`: known before anything is built, so the rig's pivots can lie on it. */
const front = (x, z, k = 0) => { const p = [x, -16, z]; for (let i = 0; i < 90; i++) { const d = egg(p); if (d < 0.002) break; p[1] += d * 0.8; } const g = (i) => { const e = [0, 0, 0]; e[i] = 0.05; return egg(add(p, e)) - egg(sub(p, e)); }; const n = unit([g(0), g(1), g(2)]); return { p: add(p, mul(n, k)), n }; };
export const EYES = Object.fromEntries(SIDES.map((s) => { const f = front(sideOf(s) * 5.0, 17.5, -0.1); const y = mul(unit([f.n[0], f.n[1], f.n[2] * 0.7]), -1); const z = across([0, 0, 1], y); return [s, { at: f.p, axes: [cross(y, z), y, z] }]; }));
export const HORN = [[-0.6, 0.2, 27.6], [-0.4, 0.2, 31.4], [1.4, 0.1, 34.0], [4.4, 0, 35.8], [7.8, 0, 37.0]];
export const J = {
  body: [0, 0, 3.4], leg: lr([4.0, -0.4, 4.0]), foot: lr([4.2, -1.0, 1.2]), arm: lr([9.4, -0.6, 13.6]), arm2: lr([12.2, -1.0, 11.8]), eye: { L: EYES.L.at, R: EYES.R.at }, mouth: front(0, 13.3, 0).p,
  horn1: HORN[0], horn2: HORN[2], bolt: [6.4, 0, 33.0], spark: [5.0, 0, 38.6], spark2: [9.4, 0, 31.0],
};
const on = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const f = body(S); marks(S, f); face(S, f); limbs(S); knot(S); lightning(S);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

function body(S) {
  const f = field([-13, -11.8, 1.2], [13, 11.8, 30], 0.26); for (const [q, k] of EGG) f.add(q, k);
  for (const s of SIDES) f.add(ell([3.3, 0.7, 3.8], EYES[s].at, EYES[s].axes), 0.6);   // the balls of the eyes, for the lids
  S.surface('egg', f, {
    tris: 3000, crease: 1.6, ao: 0.42, whole: true, error: 0.012, skin: on('body'),
    paint: (p, n) => { const lamp = Math.max(ss(1.1, 0.5, Math.hypot((p[0] + 5.0) / 5.4, (p[2] - 23.6) / 5.0)) * (p[1] < 0 ? 0.7 : 1), 0); return { m: 'hide', s: 0.6 + 0.2 * lamp + 0.08 * n[2] - 0.18 * ss(12, 4, p[2]) - 0.1 * ss(0.35, 0.8, n[0]) }; },
  });
  return f;
}

/** A marking with a clean edge: the body's own skin pushed out a hair inside the outline `sd` (below 0 inside). */
function patch(S, name, f, lo, hi, sd, paint, tris) {
  const g = field(lo, hi, 0.22); let o = 0; const [nx, ny, nz] = g.n;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, o++) { const p = [lo[0] + i * g.h, lo[1] + j * g.h, lo[2] + k * g.h]; const e = sd(p); g.v[o] = Math.max(f.at(...p) - 0.03 - 0.12 * ss(0, -0.7, e), e); }
  S.surface(name, g, { tris, ao: 0.2, error: 0.012, colour: 1, keep: (p) => f.at(...p) > 0.012, skin: on('body'), paint });
}

function marks(S, f) {
  const box = (w, h, x, z, r) => { const a = Math.abs(x) - w + r; const b = Math.abs(z) - h + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
  const sd = ([x, y, z]) => {
    const hill = (z - 4.0 - (y < 0 ? 6.5 * Math.exp(-((x / 4.7) ** 2)) : 3.4 * Math.exp(-((x / 6.0) ** 2)))) * 0.62;
    if (y < 0) return hill;
    // the stalk up the back, its knob drooping over at both ends
    const knob = sm(box(2.5, 5, x, z - 9.6, 0.8), Math.max(Math.hypot(x / 4.3, (z - 13.4) / 3.0) - 1, 0.35 * (12.0 + 0.10 * x * x - z)) * 2.4, 0.6); return sm(hill, knob, 1.0);
  };
  patch(S, 'cream', f, [-12, -12, 1.6], [12, 12, 18.4], sd, (p, n) => ({ m: 'cream', s: 0.9 - 0.15 * ss(7.0, 6.6, p[2]) - 0.05 * ss(5, 3, p[2]) + 0.08 * n[2] }), 1500);
  const grain = (w) => (t) => w * Math.max(0.02, Math.sin(Math.PI * clamp(0.04 + 0.92 * t))) ** 0.62;
  const leaf = (name, a, b, w) => { const at = (t) => { const [x, z, bk] = [0, 1, 2].map((i) => mix(a[i], b[i], t)); return snap(f, bk ? [x, 9, z] : [x, -9, z], 0); }; decal(S, name, f, { pts: [at(0), at(0.5), at(1)], w: grain(w), seg: 18, across: 4, m: 'cream', lift: 0.09, ao: 0.3, skin: on('body'), shade: (t, x) => 0.9 - 0.16 * Math.abs(x) ** 3 - 0.1 * t }); };
  leaf('grain brow', [0.25, 26.2, 0], [-0.25, 20.6, 0], 1.5);
  for (const s of SIDES) { const o = sideOf(s); const side = (t) => { const a = mix(38, 62, t) * DEG; return snap(f, [o * Math.sin(a) * 11, -Math.cos(a) * 10, mix(8.0, 12.0, t)], 0); }; decal(S, `grain ${s}`, f, { pts: [side(0), side(0.5), side(1)], w: grain(1.4), seg: 18, across: 4, m: 'cream', lift: 0.09, ao: 0.3, skin: on('body'), shade: (t, x) => 0.9 - 0.16 * Math.abs(x) ** 3 }); const back = (t) => { const a = mix(142, 118, t) * DEG; return snap(f, [o * Math.sin(a) * 11, -Math.cos(a) * 10, mix(8.2, 12.2, t)], 0); }; if (o < 0) decal(S, `grain back ${s}`, f, { pts: [back(0), back(0.5), back(1)], w: grain(1.45), seg: 18, across: 4, m: 'cream', lift: 0.09, ao: 0.3, skin: on('body'), shade: (t, x) => 0.86 - 0.16 * Math.abs(x) ** 3 }); }
}

function face(S, f) {
  const look = !!process.env.LOOK;   // a still look shows the open eyes only
  for (const s of SIDES) {
    const E = EYES[s]; const place = placeAt(E.at, E.axes); const o = sideOf(s);
    const e = field([-4, -1.6, -4.4], [4, 1.6, 4.4], 0.13); e.add(ell([3.25, 1.15, 3.75], [0, 0, 0]));
    S.surface(`eye ${s}`, e, {
      tris: 1100, place, ao: 0, occludes: false, colour: 3, error: 0.008, skin: on(`eye${s}`),
      paint: (p) => {
        const r = Math.hypot(p[0] / 3.25, p[2] / 3.75); if (r > 0.82) return { m: 'navy', s: 0.42 - 0.3 * ss(0.9, 1, r) };
        if (Math.hypot((p[0] + 0.75) / 0.52, (p[2] - 1.55) / 0.68) < 1) return { m: 'white', s: 1, glow: 0.3 };
        const c = Math.hypot((p[0] + o * 0.25) / 1.5, (p[2] + 0.35) / 1.95); return { m: 'eye', s: c < 1 ? 0.86 + 0.1 * (1 - c) : mix(0.62, 0.42, ss(-0.5, 2.6, p[2])), glow: c < 1 ? 0.2 : 0.08 };
      },
    });
    if (look) continue;
    const at = (x, z) => snap(f, place.p([x, -1, z]), 0.08);
    const line = (name, pts, w) => S.sweep(`${name} ${s}`, { pts: pts.map(([x, z]) => at(x, z)), seg: 14, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m: 'navy', s: 0.2 }), skin: on(`${name}${s}`) });
    line('shut', [[-2.6, 0.2], [-1.4, -0.8], [0, -1.15], [1.4, -0.8], [2.6, 0.2]], 0.36); line('happy', [[-2.5, -1.2], [-1.4, 0.5], [0, 1.15], [1.4, 0.5], [2.5, -1.2]], 0.42);
  }
  const m = J.mouth; const dot = field([-1.2, m[1] - 0.8, m[2] - 1], [1.2, m[1] + 0.8, m[2] + 1], 0.09); dot.add(ell([0.62, 0.28, 0.36], m)); S.surface('mouth dot', dot, { tris: 90, ao: 0, occludes: false, skin: on('dot'), paint: () => ({ m: 'navy', s: 0.1 }) });
  if (look) return;
  const o = field([-2.4, m[1] - 1, m[2] - 2.4], [2.4, m[1] + 1.4, m[2] + 1.6], 0.11); o.add(ell([1.5, 0.5, 1.5], add(m, [0, 0.12, -0.4]))); o.sub(rbox([4, 3, 1], add(m, [0, 0, 1.55]), 0.2), 0.2);
  S.surface('mouth open', o, { tris: 260, ao: 0, occludes: false, colour: 2, skin: on('mouth'), paint: (p) => { const x = p[0] / 1.5; const z = (p[2] - m[2] + 0.4) / 1.5; return Math.hypot(x, z) > 0.86 || p[2] > m[2] + 0.4 ? { m: 'navy', s: 0.1 } : Math.hypot(x / 0.62, (z + 0.55) / 0.42) < 1 ? { m: 'mouth', s: 0.9 } : { m: 'mouth', s: 0.3 }; } });
}

function limbs(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]];
    S.sweep(`flipper ${s}`, { pts: [[8.2, -0.4, 14.4], [10.6, -0.8, 13.0], [12.8, -1.1, 11.4], [14.6, -1.3, 9.9]].map(X), seg: 12, sides: 12, up: [0, -1, 0.3], whole: true, ao: 0.5, width: (t) => spline1([2.1, 2.35, 2.3, 1.2], t) * Math.sqrt(1 - ss(0.86, 1.12, t)), thick: (t) => spline1([1.6, 1.5, 1.35, 0.8], t), paint: ({ n, t }) => ({ m: 'hide', s: 0.5 + 0.16 * n[2] + 0.08 * Math.sin(Math.PI * t) - 0.1 * ss(0.2, 0, t) }), skin: (p, { t }) => { const a = ss(0.05, 0.3, t); const b = ss(0.4, 0.75, t); return [['body', 1 - a], [`arm${s}`, a * (1 - b)], [`arm2${s}`, a * b]]; } });
    const f = field([Math.min(o * 0.6, o * 8), -5.4, -0.4], [Math.max(o * 0.6, o * 8), 3.2, 6.6], 0.18); const [x, y] = J.foot[s];
    f.add(cone([o * 3.6, -0.2, 5.0], [x, y + 0.2, 1.6], 2.1, 1.8)); f.add(ell([2.25, 2.6, 1.55], [x, y - 0.5, 1.4]), 0.9); for (const i of [-1, 0, 1]) f.add(ell([0.85, 0.95, 0.85], [x + i * 1.25, y - 2.6 + Math.abs(i) * 0.3, 0.95]), 0.35); f.sub(rbox([9, 9, 3], [0, 0, -3], 0.05), 0.3);
    S.surface(`foot ${s}`, f, { tris: 560, crease: 0.8, ao: 0.5, whole: true, skin: (p) => { const k = ss(4.6, 2.2, p[2]); return [[`leg${s}`, 1 - k], [`foot${s}`, k]]; }, paint: (p, n, { cav }) => ({ m: 'hide', s: 0.44 + 0.18 * n[2] - 0.6 * cav }) });
  }
}

/** The topknot: stubby dark leaves crowding the foot of one fat horn. */
function knot(S) {
  const hornW = (t) => chainW('horn', 2, 'body', t, 0.9); const run = (f, pts, r, n, k) => { for (let i = 0; i < n; i++) f.add(cone(spline(pts, i / n), spline(pts, (i + 1) / n), spline1(r, i / n), spline1(r, (i + 1) / n)), i === 0 ? k : 0.4); };
  const f = field([-6, -5.4, 25.6], [6.4, 5.6, 34.4], 0.18);
  const leaves = [[-55, 4.4, 5.0], [0, 3.9, 3.2], [52, 4.6, 3.4], [108, 3.8, 4.6], [165, 3.9, 4.4], [226, 4.2, 5.0]];   // [round, out, up]; 0 is ahead, 90 its left
  leaves.forEach(([a, L, H], i) => { const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; const g = field(f.lo, f.hi, f.h); run(g, [[0, 0, 27.6], add([0, 0, 29.4], mul(d, L * 0.62)), add([0, 0, 28.6 + H * 0.6], mul(d, L * 0.98)), add([0, 0, 28.0 + H], mul(d, L * 1.06))], [1.9, 1.75, 1.15, 0.2], 7, 0); for (let o = 0; o < f.v.length; o++) f.v[o] = i ? sm(f.v[o], g.v[o], 0.25) : g.v[o]; });
  S.surface('leaves', f, { tris: 1500, crease: 0.8, ao: 0.6, whole: true, skin: on('horn1'), paint: (p, n, { cav, ridge }) => ({ m: 'knot', s: 0.44 - 0.6 * cav + 0.3 * (ridge - 0.3) + 0.16 * n[2] }) });
  S.sweep('horn', {
    pts: HORN, seg: 20, sides: 12, up: [0, -1, 0], whole: true, ao: 0.4, width: (t) => spline1([2.0, 2.7, 2.75, 2.0, 0.25], t), thick: (t) => spline1([1.8, 2.2, 2.0, 1.4, 0.25], t),
    paint: ({ top, side: x, t }) => { const flame = ss(0.5, 0.2, Math.abs(x + 0.1)) * ss(0.22, 0.4, t) * ss(0.94, 0.8, t) * ss(0.05, 0.4, Math.abs(top)); return { m: 'knot', s: 0.48 + 0.42 * flame + 0.14 * t - 0.12 * Math.abs(x) ** 2 }; }, skin: (p, { t }) => hornW(t),
  });
}

/** Lightning: flat zigzags with hard corners. */
function lightning(S) {
  const zig = (name, joint, pts, w) => {
    const P = pts.flatMap((p, i) => (i === 0 || i === pts.length - 1 ? [p] : [mix3(p, pts[i - 1], 0.14), p, mix3(p, pts[i + 1], 0.14)]));
    S.sweep(name, { pts: P, seg: (P.length - 1) * 2, sides: 4, round: 0.4, up: [0, -1, 0], caps: false, ao: 0, occludes: false, width: (t) => w * spline1([0.12, 0.8, 1, 0.85, 0.05], t), thick: (t) => 0.5 * w * spline1([0.12, 0.8, 1, 0.85, 0.05], t), paint: ({ t, side: x }) => ({ m: 'bolt', s: 0.9 - 0.3 * Math.abs(x) - 0.25 * ss(0.6, 1, t), glow: 0.35 }), skin: on(joint) });
  };
  const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  zig('bolt', 'bolt', [[4.8, 0, 31.4], [8.4, -0.1, 33.4], [8.7, -0.1, 36.4], [11.2, 0, 37.0], [13.6, 0.1, 39.6]], 0.95);
  zig('spark a', 'spark', [[3.0, 0, 37.4], [5.0, 0, 38.9], [5.6, 0, 38.4], [7.9, 0, 40.0]], 0.5);
  zig('spark b', 'spark2', [[10.2, 0, 32.4], [11.4, 0, 31.6], [11.2, 0, 31.0], [12.2, 0, 30.0]], 0.4);
}

export default { build, J };

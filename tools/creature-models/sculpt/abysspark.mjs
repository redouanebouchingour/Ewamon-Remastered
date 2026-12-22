// Abysspark (last stage of Glimfin and Voltide): the deep-sea leviathan before its ascension. Sculpted (src/sculpt.mjs), not a scad.
//
// The body, the head and the way it swims are Abysspark Tenjin's (sculpt/abysspark_tenjin.mjs), without the gold and the jade. From the
// sprite: a hunched navy hulk with a gaping mouth, its lower jaw rimmed in lumpy white, teeth in both jaws, a forked red tongue;
// heavy brows over small burning eyes; three pairs of blade-like fins swept back off the skull and shoulders; yellow and sea-green
// lightning all over the hide; two huge ragged pectoral wings hanging to the ground, cyan patches along their backs; clawed little
// throat fins, navy hind fins; rows of great gold spikes down the back and round the end of the tail; a forked tail striped yellow; and
// a long stalk to a lamp in a dark ring, flares of yellow light bursting out of it to its right.
// It hangs in the air, the tips of its wings just brushing the ground (GROUND).
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { kit, pastBend } from './lib/kit.mjs';

const RAMPS = {
  navy: [[0, '#02061c'], [0.2, '#071640'], [0.42, '#102c6a'], [0.62, '#1c4490'], [0.8, '#2f68b4'], [1, '#7aa6dc']],
  sea: [[0, '#0c6a7c'], [0.5, '#2cc4b4'], [1, '#9cf6dc']],
  cyan: [[0, '#0a5c94'], [0.45, '#18b0dc'], [0.8, '#4ae8f8'], [1, '#d0fcff']],
  gold: [[0, '#5a3406'], [0.3, '#a86c10'], [0.56, '#e0a020'], [0.8, '#ffd23c'], [1, '#fff2a0']],
  bolt: [[0, '#e0a010'], [0.5, '#ffd824'], [1, '#fff8b0']],
  foam: [[0, '#5c6484'], [0.35, '#a8b0c8'], [0.7, '#e6eaf2'], [1, '#ffffff']],
  sun: [[0, '#e88a10'], [0.5, '#ffc632'], [0.85, '#fff0a0'], [1, '#fffbe0']],
  mouth: [[0, '#16020c'], [0.5, '#4c0a1c'], [0.8, '#b41424'], [1, '#f0484c']],
  ink: [[0, '#02040e'], [1, '#0a1434']],
};
export const GROUND = -1.2;

const mir = (p) => [-p[0], p[1], p[2]];
const LR = (p) => ({ L: p, R: mir(p) });
const SIDES = [['L', 1], ['R', -1]];
const RIGHT = placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]);

export const TAIL = [[0, 6.0, 20.0], [0.5, 11.0, 17.8], [2.2, 15.6, 16.0], [5.0, 19.6, 15.8], [8.0, 22.6, 17.8]];
export const TAIL_JOINTS = 4;
const STALK = [[0, -4.4, 26.6], [-0.6, -6.0, 33.0], [-3.0, -9.6, 38.0], [-7.4, -14.6, 39.2], [-10.8, -18.6, 36.4], [-11.8, -19.8, 32.4]];
export const BULB = [-12.2, -20.2, 28.6];
export const J = {
  body: [0, 1.0, 20.5], head: [0, -3.2, 20.8], jaw: [0, -5.4, 17.8], eye: LR([4.5, -12.3, 21.9]),
  lure: [STALK[0], spline(STALK, 0.4), spline(STALK, 0.98)], bulb: BULB,
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, i / TAIL_JOINTS)), forkU: spline(TAIL, 1), forkD: spline(TAIL, 1),
  crest: LR([3.4, -1.0, 27.0]), pec: LR([5.8, -1.6, 18.4]), pec2: LR([12.6, 4.6, 13.0]), claw: LR([3.6, -3.0, 14.6]), pel: LR([3.2, 6.4, 15.6]),
};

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

/**
 * A ribbed fin: rays from root(u) to tip(u), the web between them cut back by `cut`, thick along the rays. `bow(u, v)` bends it, `paint`
 * gets { u, v, rib 0..1, back }. Returns its middle surface, for marks to lie on.
 */
function ribbed(K, name, { root, tip, rays, cut = 0.24, bow = () => [0, 0, 0], out, thick = 0.9, paint, skin, tris = 900, nv = 16 }) {
  const rib = (u) => Math.abs(Math.cos(Math.PI * u * rays)); const reach = (u) => 1 - cut * Math.sin(Math.PI * ((u * rays) % 1)) ** 0.75;
  const at = (u, v) => { const w = v * reach(u); return add(lerp3(root(u), tip(u), w), bow(u, w)); }; const th = (u, v) => thick * (0.2 + 0.8 * rib(u) ** 5) * (1 - 0.86 * v) + 0.14;
  K.sheet(name, { nu: rays * 10, nv, out, tris, error: 0.006, colour: 1.0, ao: 0.4, rim: 0, whole: true, at, thick: th, paint: ({ u, v, n, back }) => paint({ u, v: v * reach(u), rib: rib(u) ** 3, n, back }), skin: (p, q) => skin(p, q) });
  return { at, th };
}
/** A torn streak of light lying on a fin: `pts` its zigzag in the fin's own (u, v), on the side `sd` of it that faces `out`. */
function streak(S, name, fin, out, pts, w, skin, { m = 'bolt', s = 0.6, glow = 0.3 } = {}) {
  const on = (q) => { const [u, v] = q; const e = 0.01; const n0 = unit(cross(sub(fin.at(u + e, v), fin.at(u - e, v)), sub(fin.at(u, v + e), fin.at(u, v - e)))); const n = dot(n0, out) < 0 ? mul(n0, -1) : n0; return { p: add(fin.at(u, v), mul(n, fin.th(u, v) / 2 + 0.1)), n }; };
  const q = pts.map(on); const k = q.length - 1;
  S.sweep(name, { pts: q.map((x) => x.p), seg: k * 3, sides: 4, up: (t) => q[Math.round(t * k)].n, width: (t) => w * Math.sin(Math.PI * clamp(0.1 + 0.86 * t)) ** 0.8 + 0.02, thick: 0.1, caps: false, ao: 0.1, occludes: false, paint: () => ({ m, s, glow }), skin });
}

export function build() {
  const S = sculpture(RAMPS); const K = kit(S, RAMPS);
  const f = trunk(S);
  face(S, f); plates(S, f); lights(S, f); crest(S); wings(S, K); under(S, K); spikes(S, f); tail(S, K); lure(S, K);
  return S.finish({ aoGain: 0.7, lift: 0.16, cull: 0.004 });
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
  f.add(cone([0, -16.2, 20.0], [0, -17.3, 17.9], 1.5, 0.5), 0.8);                                              // the hooked tip of the snout
  // folds of hide running back from the cheeks, like overlapping plates
  f.warp([-8.4, -6, 11], [8.4, 11, 31], (x, y, z) => { const q = (y * 0.52 - (z - 20) * 0.34 * (z > 20 ? 1 : -1)) / 1.9; const v = q - Math.floor(q); return 0.3 * (ss(0, 0.16, v) * (1 - v)) * ss(-5.5, -3.5, y) - 0.1; });
  f.sub({ lo: [-8.4, -18.4, 9.8], hi: [8.4, -5, 20.4], d: (x, y, z) => Math.max(z - (18.05 + 0.16 * Math.max(0, y + 14) + 0.012 * x * x), y + 5.6) * 0.95 }, 0.25);      // open underneath: the jaw is its own
  S.surface('body', f, {
    tris: 5200, crease: 1.1, ao: 0.45, error: 0.04, whole: true,
    paint: (p, n, { cav, ridge }) => {
      const q = sub([Math.abs(p[0]), p[1], p[2]], [4.8, -12.7, 21.75]); const B = eyeB(); const e = Math.hypot(dot(B[0], q) / 1.95, dot(B[2], q) / 0.92);
      if (e < 1 && p[1] < -9) return { m: 'ink', s: 0.4 };
      if ((n[2] < -0.7 && p[1] < -5 && p[2] < 20.4) || (n[1] < -0.4 && p[1] > -6.6 && p[1] < -4.6 && p[2] < 19.4 && Math.abs(p[0]) < 5.6)) return { m: 'mouth', s: 0.34 + 0.12 * Math.sin(p[1] * 5) - 0.24 * ss(-9, -5.4, p[1]) };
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
    paint: (p, n, { cav, ridge }) => (n[2] > 0.35 && Math.hypot(p[0] / 4.2, (p[1] + 8.8) / 5.6) < 1 ? { m: 'mouth', s: 0.4 } : { m: 'navy', s: 0.36 - 0.6 * cav + 0.8 * (ridge - 0.14) + 0.12 * n[2] + 0.12 * ss(-0.2, -0.9, n[1]) }),
  });
  f.jaw = j;
  return f;
}

/** The eye's own axes: turned to the side of the head, its outer corner raised. */
function eyeB() { const x = unit([0.68, 0.64, 0.36]); const y = across([0.68, -0.73, 0], x); return [x, y, cross(x, y)]; }
const EYE = [4.62, -12.75, 21.75];



function face(S, f) {
  for (const [s, m] of SIDES) {
    const e = field([2.0, -15.4, 19.8], [7.4, -9.8, 23.8], 0.11); e.add(ell([1.6, 0.6, 0.72], EYE, eyeB()));
    S.surface(`eye ${s}`, e, { place: m > 0 ? null : RIGHT, whole: true, tris: 160, ao: 0, colour: 2, skin: one(`eye${s}`), paint: (p) => { const q = sub(p, EYE); const a = dot(eyeB()[0], q); const b = dot(eyeB()[2], q); return Math.hypot((a + 0.2) / 0.17, b / 0.6) < 1 ? { m: 'ink', s: 0 } : { m: 'sun', s: 1.05 - 0.4 * Math.hypot(a / 1.45, b / 0.76), glow: 0.5 }; } });
  }
  // the lower lip: a rim of pale lumps, growing towards the corners of the mouth
  const c = field([-0.6, -18.4, 13.4], [8.6, -4.6, 21.8], 0.2);
  const line = [[0, -16.7, 17.5], [2.4, -15.9, 17.5], [4.2, -14.0, 17.8], [5.4, -11.6, 18.2], [6.0, -9.2, 18.7], [6.2, -7.0, 19.4]];
  for (let i = 0; i < 15; i++) { const u = i / 14; const p = spline(line, u); const r = (0.6 + 0.36 * u) * (1 + 0.26 * Math.sin(i * 2.4)); c.add(ell([r, r * 1.05, r * 0.9], add(p, [0, 0, -0.55 + 0.26 * Math.sin(i * 1.9)])), 0.3); }
  for (const [u, dz, r] of [[0.52, -1.15, 0.42], [0.72, -1.3, 0.5], [0.9, -1.3, 0.55]]) c.add(ell([r, r, r], add(spline(line, u), [-0.05, 0, dz])), 0.25);
  for (const [s, m] of SIDES) S.surface(`lip ${s}`, c, { place: m > 0 ? null : RIGHT, tris: 760, error: 0.02, crease: 0.8, ao: 0.35, whole: true, skin: one('jaw'), paint: (p, n, { cav, ridge }) => ({ m: 'foam', s: 0.84 - 0.95 * cav + 0.1 * ridge + 0.16 * n[2] }) });
  // teeth: long ones in front, on both jaws; and a tongue split in two
  const tooth = (name, at, dir, L, r, joint) => { const d = unit(dir); S.sweep(name, { pts: [add(at, mul(d, -0.5)), add(at, mul(d, L * 0.55)), add(add(at, mul(d, L)), [0, 0.18, 0])], seg: 3, sides: 6, up: across([0, -1, 0], d), caps: false, whole: true, ao: 0.1, width: (t) => r * (1 - t ** 1.4) + 0.02, paint: ({ t }) => ({ m: 'foam', s: 0.86 + 0.14 * t }), skin: one(joint) }); };
  for (const [s, m] of SIDES) {
    [[0.8, -16.6, 18.6, 1.7, 0.4], [2.2, -15.7, 18.3, 2.3, 0.5], [3.6, -14.3, 18.3, 1.6, 0.42], [4.7, -12.6, 18.4, 1.9, 0.46], [5.3, -10.6, 18.7, 1.4, 0.4], [5.6, -8.8, 19.0, 1.2, 0.36]].forEach(([x, y, z, L, r], i) => tooth(`fang ${s}${i}`, [x * m, y, z], [0.08 * m, -0.1, -1], L, r, 'head'));
    [[1.5, -15.7, 17.6, 1.9, 0.42], [3.1, -14.6, 17.8, 1.5, 0.4], [4.3, -12.8, 18.2, 1.7, 0.42], [5.0, -10.8, 18.6, 1.2, 0.36]].forEach(([x, y, z, L, r], i) => tooth(`tusk ${s}${i}`, [x * m * 0.94, y + 0.3, z], [0.06 * m, -0.08, 1], L, r, 'jaw'));
    S.sweep(`tongue ${s}`, { pts: [[0.3 * m, -6.4, 17.0], [0.6 * m, -9.8, 17.6], [1.0 * m, -12.6, 18.0], [1.8 * m, -15.0, 19.3]], seg: 9, sides: 8, up: [0, 0, 1], whole: true, ao: 0.2, width: (t) => spline1([1.7, 1.6, 0.95, 0.1], t), thick: (t) => 0.55 - 0.3 * t, paint: ({ side, t }) => ({ m: 'mouth', s: 0.76 + 0.14 * Math.abs(side) + 0.1 * t }), skin: one('jaw') });
    // barbs under the chin, and the comb over the snout
    [[1.2, -13.4, 13.7, 3.0], [2.9, -11.2, 13.2, 3.6], [4.0, -8.6, 13.2, 3.6]].forEach(([x, y, z, L], i) => feather(S, `barb ${s}.${i}`, [[x * m, y, z + 0.8], [x * 1.1 * m, y + 1.2, z - L * 0.35], [x * 1.15 * m, y + 3.6, z - L * 0.75]], 0.78, [m * 0.5, -1, 0], one('jaw'), { m: 'navy', seg: 5, thick: 0.4 }));
    [[1.0, -15.0, 22.9, 2.6], [1.9, -13.4, 24.0, 3.4], [2.8, -11.2, 25.0, 4.2], [3.6, -8.8, 25.8, 5.0]].forEach(([x, y, z, L], i) => feather(S, `comb ${s}.${i}`, [[x * m, y, z - 0.7], [x * 1.25 * m, y + 0.7, z + L * 0.45], [x * 1.55 * m, y + 2.8, z + L]], 1.1, [m, -0.25, 0.1], one('head'), { m: 'navy', seg: 6, thick: 0.45, tone: 0.06 }));
  }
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
  const B = (n, pts, w, o) => bolt(S, n, f, pts, w, headW, o); const sea = { m: 'sea', s: 0.72, glow: 0.12 };
  B('spark a', [[5.9, -10.8, 22.6], [6.2, -9.2, 23.6], [6.4, -7.8, 23.0], [6.4, -6.0, 24.0]], 0.3, { m: 'foam', s: 1, glow: 0.4 }); B('spark b', [[6.2, -9.6, 21.4], [6.4, -8.0, 20.8], [6.5, -6.0, 21.6]], 0.36);
  B('flash a', [[6.6, -5.0, 20.8], [6.4, -3.4, 22.8], [6.5, -3.0, 21.8], [6.2, -1.2, 24.8]], 0.95); B('flash b', [[6.4, -0.4, 23.6], [6.2, 1.0, 22.2], [6.2, 1.2, 23.0], [5.6, 4.0, 20.2]], 0.85); B('flash c', [[6.0, -2.4, 17.8], [6.0, -0.8, 16.4], [6.0, -0.4, 17.2], [5.4, 1.8, 14.8]], 0.7);
  B('flash d', [[5.0, 4.4, 21.4], [4.6, 5.8, 20.0], [4.5, 6.2, 20.8], [3.6, 9.0, 18.6]], 0.7); B('flash e', [[3.6, -3.0, 28], [3.4, -0.6, 27.6], [4.2, 0.6, 26.4]], 0.6);
  B('sea a', [[6.2, -3.4, 25.0], [5.6, -1.6, 26.6], [4.6, 0.6, 27.2]], 0.55, sea); B('sea b', [[6.2, -0.6, 19.8], [6.0, 1.6, 18.4], [5.2, 4.0, 18.6]], 0.5, sea); B('sea c', [[5.2, 3.0, 23.0], [4.4, 5.6, 22.2], [3.6, 8.2, 20.6]], 0.45, sea); B('sea d', [[4.6, -1.0, 14.6], [4.0, 1.6, 13.8], [3.4, 4.0, 14.2]], 0.45, sea);
}

/** Three pairs of great blades swept back off the skull and the shoulders, lightning in each. */
function crest(S) {
  const F = [[[2.6, -5.4, 25.8], [4.0, -0.6, 31.2], [5.4, 5.0, 36.0], [6.6, 11.8, 40.2], 3.1], [[4.4, -1.4, 25.4], [6.6, 3.0, 29.2], [8.2, 8.4, 32.2], [9.4, 14.6, 34.0], 2.6], [[4.8, 3.2, 23.4], [6.8, 7.2, 25.8], [8.2, 11.6, 27.6], [9.0, 16.6, 28.4], 2.0], [[5.4, -5.2, 23.4], [7.6, -2.2, 26.2], [9.4, 1.6, 28.4], [11.0, 6.2, 29.6], 1.7]];
  for (const [s, m] of SIDES) F.forEach(([a, b, c, d, w], i) => {
    const pts = [a, b, c, d].map((p) => [p[0] * m, p[1], p[2]]); const up = [m, -0.45, 0.3];
    const sk = (p, { t }) => { const k = ss(0.05, 0.4, t); return i === 3 ? [['head', 1]] : [[i === 0 ? 'head' : 'body', 0.5 * (1 - k)], ['body', 0.5 * (1 - k)], [`crest${s}`, k]]; };
    feather(S, `blade ${s}.${i}`, pts, w, up, sk, { m: 'navy', seg: 13, sides: 8, thick: 0.34, tone: 0.02, a: 0.7 });
    if (i === 3) return;
    const o = across(up, unit(sub(pts[3], pts[0]))); const side = cross(unit(sub(pts[3], pts[0])), o);
    const strip = (n, t0, t1, off, wd, mm) => S.sweep(`${n} ${s}.${i}`, { pts: [0, 0.34, 0.62, 1].map((q, k) => { const t = mix(t0, t1, q); const wt = w * (1 - Math.max(0, (t - 0.35) / 0.65) ** 1.5); return add(add(spline(pts, t), mul(side, off * wt + (k % 2 ? 0.18 : -0.18))), mul(o, wt * 0.34 * (1 - 0.8 * t) * (1 - Math.abs(off)) + 0.16)); }), seg: 6, sides: 4, up: o, width: (t) => wd * Math.sin(Math.PI * clamp(0.1 + 0.84 * t)), thick: 0.12, ao: 0.1, caps: false, occludes: false, paint: () => mm, skin: sk });
    strip('blade flash', 0.2, 0.5, 0.15, 0.55, { m: 'bolt', s: 0.6, glow: 0.3 }); strip('blade sea', 0.46, 0.82, -0.1, 0.42, { m: 'sea', s: 0.74, glow: 0.12 });
  });
}

function wings(S, K) {
  // each a ragged sail hung off a long front ray, its tips trailing on the ground
  const roots = [[5.6, -5.4, 20.6], [6.2, -3.4, 19.0], [6.4, -1.2, 17.4], [6.0, 1.2, 16.0], [5.0, 3.4, 15.0]];
  const tips = [[21.6, 13.4, 9.2], [21.0, 11.6, 4.0], [18.0, 8.4, 0.2], [13.8, 6.4, 0.2], [9.4, 6.8, 3.8]];
  for (const [s, m] of SIDES) {
    const X = (p) => [p[0] * m, p[1], p[2]]; const out = X([0.55, -1, 0.35]);
    const skin = (p) => { const t = Math.hypot(Math.abs(p[0]) - 5.6, Math.max(0, p[1] + 2), Math.max(0, 18 - p[2])); const a = ss(1.0, 4.4, t); const b = ss(8.5, 15.5, t); return [['body', 1 - a], [`pec${s}1`, a * (1 - b)], [`pec${s}2`, a * b]]; };
    const fin = ribbed(K, `wing ${s}`, {
      rays: 4, root: (u) => X(spline(roots, u)), tip: (u) => X(spline(tips, u)), out, cut: 0.34, thick: 2.6, tris: 1700, nv: 18, skin,
      bow: (u, v) => X([3.6 * Math.sin(Math.PI * v * 0.92) * (1 - 0.5 * u), -3.6 * Math.sin(Math.PI * v * 0.85) * (1 - 0.4 * u), 2.6 * Math.sin(Math.PI * v) * (1 - 0.6 * u)]),
      paint: ({ v, rib, back }) => (back && v > 0.5 && v < 0.86 && rib < 0.3 ? { m: 'cyan', s: 0.5 + 0.4 * ss(0.5, 0.8, v), glow: 0.08 } : { m: 'navy', s: 0.22 + 0.46 * rib + 0.1 * v - (back ? 0.06 : 0) }),
    });
    const go = (n, pts, w, o) => streak(S, `${n} ${s}`, fin, out, pts, w, skin, o); const sea = { m: 'sea', s: 0.74, glow: 0.12 };
    go('wing flash a', [[0.16, 0.2], [0.34, 0.36], [0.24, 0.42], [0.42, 0.62], [0.36, 0.68], [0.46, 0.84]], 1.0); go('wing flash b', [[0.34, 0.36], [0.5, 0.42], [0.46, 0.5], [0.62, 0.66]], 0.7); go('wing flash c', [[0.62, 0.2], [0.7, 0.36], [0.64, 0.42], [0.72, 0.6]], 0.6);
    go('wing sea a', [[0.1, 0.5], [0.14, 0.64], [0.1, 0.78]], 0.55, sea); go('wing sea b', [[0.5, 0.74], [0.54, 0.84], [0.5, 0.95]], 0.5, sea); go('wing sea c', [[0.84, 0.34], [0.8, 0.5], [0.86, 0.66]], 0.5, sea);
  }
}

/** Under the belly: the clawed throat fins, and the hind fins. */
function under(S, K) {
  const f = field([0.4, -8.6, 3.2], [9.4, 3.6, 17.4], 0.2);
  f.add(cone([3.4, -2.6, 15.4], [5.2, -4.2, 10.6], 1.9, 1.2)); f.add(ell([1.5, 1.2, 1.5], [5.4, -4.6, 9.6]), 0.6);
  [[3.9, -5.6, 5.6], [5.3, -6.8, 4.8], [6.9, -6.0, 5.2], [7.6, -4.0, 6.4]].forEach((p, i) => { const k = add([5.4, -4.7, 9.4], [(i - 1.4) * 0.8, -0.5, -0.9]); f.add(cone([5.4, -4.6, 9.8], k, 0.75, 0.72), 0.2); f.add(cone(k, p, 0.72, 0.1), 0.12); });
  for (const [s, m] of SIDES) {
    S.surface(`claw ${s}`, f, { place: m > 0 ? null : RIGHT, tris: 620, crease: 0.7, ao: 0.45, whole: true, skin: (p) => { const k = ss(14.6, 11.6, p[2]); return [['body', 1 - k], [`claw${s}`, k]]; }, paint: (p, n, { cav, ridge }) => ({ m: 'navy', s: 0.42 - 0.6 * cav + 0.4 * (ridge - 0.2) + 0.2 * n[2] - 0.2 * n[1] + 0.2 * ss(7, 5, p[2]) }) });
    const X = (p) => [p[0] * m, p[1], p[2]];
    ribbed(K, `hind fin ${s}`, { rays: 3, cut: 0.3, thick: 1.6, tris: 560, nv: 12, out: X([1, -0.6, 0.2]), root: (u) => X([mix(3.8, 3.0, u), mix(4.0, 8.6, u), mix(16.6, 15.6, u)]), tip: (u) => X(spline([[10.4, 12.4, 5.4], [8.8, 14.6, 4.0], [6.8, 16.4, 5.4], [5.0, 17.0, 8.6]], u)), bow: (u, v) => X([1.6 * Math.sin(Math.PI * v), -1.2 * Math.sin(Math.PI * v), 0]), skin: (p) => { const a = ss(15.6, 12.0, p[2]); return [['body', 1 - a], [`pel${s}`, a]]; }, paint: ({ rib, v, back }) => (back && v > 0.55 && v < 0.85 && rib < 0.25 ? { m: 'cyan', s: 0.6, glow: 0.06 } : { m: 'navy', s: 0.24 + 0.42 * rib + 0.12 * v }) });
  }
}

function spikes(S, f) {
  // rows of great spikes down the back, big over the shoulders, small towards the tail
  const drop = (q) => { let p = q; for (let k = 0; k < 8; k++) p = sub(p, mul(f.grad(...p, 0.4), f.at(...p))); return { p, n: f.grad(...p, 0.8) }; };
  [[3.0, 1.6, 28.6, 4.6, 1.35], [3.8, 5.4, 26, 4.8, 1.35], [3.2, 9.0, 22.6, 4.0, 1.1], [5.8, 4.6, 22.0, 3.0, 0.85]].forEach(([x, y, z, L, r], i) => { for (const [s, m] of SIDES) { const q = drop([x, y, z]); const X = (p) => [p[0] * m, p[1], p[2]]; spike(S, `spike ${s}.${i}`, X(q.p), X(unit(add(q.n, [0.15, 0.6, 0.3]))), L, r, headW); } });
}

function tail(S, K) {
  const R = [4.1, 3.0, 2.2, 1.6, 1.3]; const saw = (t) => { const x = t * 7; return 1 - (x - Math.floor(x)); };
  S.sweep('tail', { pts: TAIL, seg: 32, sides: 12, up: [0, 0, 1], width: (t) => spline1(R, t) * 0.92, thick: (t) => spline1(R, t), bump: (t) => 0.1 * saw(t), ao: 0.5, paint: ({ t, top }) => ({ m: 'navy', s: 0.26 + 0.26 * saw(t) + 0.2 * top }), skin: (p, { t }) => tailW(t) });
  const round = (t, k) => { const c = spline(TAIL, t); const T = unit(sub(spline(TAIL, Math.min(1, t + 0.03)), spline(TAIL, t - 0.03))); const U = across([0, 0, 1], T); const B = cross(T, U); const d = add(mul(U, Math.cos(k)), mul(B, Math.sin(k))); return { p: add(c, mul(d, spline1(R, t) * 0.9)), d, T }; };
  for (let i = 0; i < 3; i++) { const q = round(0.24 + i * 0.17, 0); spike(S, `tail spike ${i}`, q.p, add(q.d, mul(q.T, 0.9)), 2.4 - i * 0.3, 0.7 - i * 0.08, () => tailW(0.24 + i * 0.17)); }
  for (const [i, k] of [0.9, -0.9, 2.3, -2.3].entries()) { const q = round(0.86, k); spike(S, `tail thorn ${i}`, q.p, add(q.d, mul(q.T, 1.1)), 3.6, 0.8, () => tailW(0.86)); }
  // the fork: two ragged lobes on edge, a yellow stripe down each
  const e = spline(TAIL, 0.97); const out = unit([1, -0.72, 0.1]);
  for (const [n, k, tip, back] of [['U', 1, [13.6, 27.6, 31.0], [14.6, 29.4, 19.0]], ['D', -1, [11.6, 28.0, 7.4], [14.0, 29.6, 14.6]]]) {
    const sk = (p) => { const w = ss(0.4, 3.4, Math.hypot(...sub(p, e))); return [['tail4', 1 - w], [`fork${n}`, w]]; };
    const fin = ribbed(K, `fork ${n}`, { rays: 3, cut: 0.26, thick: 1.8, tris: 560, nv: 14, out, root: (u) => add(e, [0, 0, k * mix(1.1, -0.2, u)]), tip: (u) => spline([tip, lerp3(tip, back, 0.4), add(lerp3(tip, back, 0.75), [0, -0.8, 0]), back], u), bow: (u, v) => [0.3, 0.4, -k * (1 - u) * 2.2 * Math.sin(Math.PI * v)].map((x) => x), skin: sk, paint: ({ rib, v }) => ({ m: 'navy', s: 0.26 + 0.44 * rib + 0.12 * v }) });
    for (const sd of [1, -1]) { streak(S, `fork flash ${n}${sd}`, fin, mul(out, sd), [[0.06, 0.26], [0.13, 0.42], [0.05, 0.56], [0.09, 0.74], [0.04, 0.94]], 0.85, sk); streak(S, `fork sea ${n}${sd}`, fin, mul(out, sd), [[0.5, 0.34], [0.56, 0.48], [0.5, 0.62]], 0.45, sk, { m: 'sea', s: 0.74, glow: 0.1 }); }
  }
}


function tailW(t) {
  const x = Math.min(TAIL_JOINTS - 1, Math.max(-0.5, t * TAIL_JOINTS - 0.5)); const i = Math.floor(x); const k = ss(0, 1, x - i); const nm = (q) => (q < 0 ? 'body' : `tail${q + 1}`);
  return i + 1 < TAIL_JOINTS ? [[nm(i), 1 - k], [nm(i + 1), k]] : [[nm(i), 1]];
}

function lure(S, K) {
  const sk = (p, { t }) => { const a = ss(0, 0.1, t); const b = ss(0.28, 0.52, t); return [['head', 1 - a], ['lure1', a * (1 - b)], ['lure2', a * b]]; };
  S.sweep('stalk', { pts: STALK, seg: 28, sides: 8, up: [0, -1, 0.2], width: (t) => mix(1.15, 0.6, t ** 0.7), ao: 0.35, whole: true, paint: ({ top, t, a }) => ({ m: 'navy', s: 0.42 + 0.26 * top + 0.08 * Math.sin(a * 2 + t * 20) }), skin: sk });
  const L = one('lure3'); const c = BULB; const f = field(sub(c, [3.4, 3.4, 3.4]), add(c, [3.4, 3.4, 4.2]), 0.2); f.add(ell([2.75, 2.2, 2.75], c));
  const y = unit([0.36, 1, 0.12]); const x = across([1, 0, 0], y); const z = cross(x, y);
  S.surface('bulb', f, { tris: 360, ao: 0, whole: true, colour: 1.6, paint: (p, n) => { const g = -dot(n, y); return { m: 'sun', s: g > 0.72 ? 1 : 0.4 + 0.4 * clamp(g), glow: g > 0.72 ? 0.42 : 0.26 }; }, skin: L });
  S.sweep('bulb ring', { ...ringPts(c, x, z, 2.95), seg: 24, sides: 6, width: () => 0.42, thick: 0.34, ao: 0.1, caps: false, whole: true, paint: ({ top }) => ({ m: 'navy', s: 0.36 + 0.2 * top }), skin: L });
  // flares: ragged tongues of light all round it, longest away from the head
  const N = 11; for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + 0.2; const d = add(mul(x, Math.cos(a)), mul(z, Math.sin(a))); const e = add(mul(x, -Math.sin(a)), mul(z, Math.cos(a))); const l = [4.4, 2.4, 5.0, 2.8, 3.8, 2.4, 4.6, 3.0, 4.2, 2.4, 3.4][i]; const w = 0.95;
    const j = i % 2 ? 'sparkA' : 'sparkB'; const P = [[-w, 0], [w, 0], [w * 0.5, l * 0.42], [w * 0.95, l * 0.5], [0.12, l], [-w * 0.1, l * 0.56], [-w * 0.75, l * 0.44]]; const v = []; const T = [];
    for (const sd of [1, -1]) { const b = v.length; const n = mul(y, -sd); const at = (q, k = 0) => add(add(c, add(mul(d, 3.35 + q[1]), mul(e, q[0]))), mul(n, k)); v.push({ p: at([0, l * 0.3], 0.26), n, m: 'bolt', s: 0.9, glow: 0.45, skin: [[j, 1]] }); for (const q of P) v.push({ p: at(q), n, m: 'bolt', s: 0.5, glow: 0.35, skin: [[j, 1]] }); for (let q = 0; q < P.length; q++) { const t = [b, b + 1 + q, b + 1 + ((q + 1) % P.length)]; const g = dot(cross(sub(v[t[1]].p, v[t[0]].p), sub(v[t[2]].p, v[t[0]].p)), n); T.push(...(g < 0 ? [t[0], t[2], t[1]] : t)); } }
    K.push(`flare ${i}`, v, T, { ao: 0, occludes: false });
  }
}

// Roobrawler (Fighting, Joeyjab with the title): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a grown kangaroo in fighting trim: a smaller, longer head with a heavy brow, narrow brown eyes and a hard little smile; ears leaner than the joey's; a neck like a post, round shoulders, a V of a back with the
// blades standing out, a cream breast and a cream belly in relief; fists of bare knuckles, forearms wound with red tape from the knuckles to the elbow; a champion's belt, gold plates on brown leather, a gold disc in front;
// haunches twice a joey's, brown feet with three long cream claws; the tail in white bandage half its length, its tip free. The guard is lopsided: the right fist by the cheek, the left one before the chest.
// The stance is the game's: facing -Y, square on both feet, fists up. Head, legs, ears and tail come up from Joeyjab.
import { across, add, both, cone, cross, ell, field, lerp3, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { RAMPS as JOEY, dressRoo, furOf, rooEar, rooHead, rooLeg, rooTail, tailPivots } from './joeyjab.mjs';
import { SIDES, chainW, sideOf, skinBy, snap, wrap } from './lib/kit.mjs';
import { patch } from './lib/skin.mjs';
import { chunk } from './rimetusk.mjs';

const RAMPS = {
  ...JOEY,
  fur: [[0, '#481a08'], [0.2, '#783410'], [0.42, '#aa561e'], [0.64, '#d2782e'], [0.84, '#e69648'], [1, '#f8bc7c']],
  tape: [[0, '#3e0806'], [0.25, '#7c140e'], [0.5, '#b4281c'], [0.72, '#d83c28'], [0.9, '#ee6448'], [1, '#ffa48c']],
  gold: [[0, '#7c3c04'], [0.25, '#c86c08'], [0.5, '#f49a14'], [0.72, '#ffb428'], [0.9, '#ffcc5c'], [1, '#ffe8b0']],
  cloth: [[0, '#8c6c50'], [0.3, '#bc9c7c'], [0.6, '#e8d0b4'], [0.85, '#fcecd8'], [1, '#fff8ec']],
  leather: [[0, '#241004'], [0.4, '#5a2e10'], [0.75, '#8a4e22'], [1, '#b87840']],
  iris: [[0, '#1c0c04'], [0.5, '#5a2c10'], [1, '#a4602c']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
export const TAIL = [[0, 2.4, 9.6], [1.9, 7.4, 7.6], [5.8, 10.8, 7.6], [10.2, 11.6, 10.6], [12.4, 11.0, 15.4], [12.0, 10.6, 19.6], [10.8, 10.4, 22.0]];
const TAIL_R = [4.4, 4.0, 3.3, 2.65, 1.95, 1.15, 0.06];
const FACE = rooHead({ at: [0, -2.6, 28.4], k: 1.74, long: 0.45, skull: [2.72, 2.7, 2.95], brow: 0.75, eye: [1.4, 0.32], tilt: 12, er: [1.0, 0.8], open: 20, smirk: 0.22 }); export const { EYES, JAW } = FACE; const H = FACE.H;
export const J = {
  body: [0, 1.0, 11.4], chest: [0, 0.8, 17.0], head: [0, -0.4, 24.4], jaw: H.p([0, ...JAW.hinge]), hip: lr([3.6, 1.6, 11.6]), knee: lr([6.6, -1.8, 7.8], 0.5), ankle: lr([7.0, 1.8, 2.8], 0.9),
  shoulder: lr([5.9, 0.4, 21.6]), elbow: { L: [8.9, -0.6, 16.4], R: [-9.2, -1.0, 16.4] }, wrist: { L: [6.0, -5.4, 19.4], R: [-8.4, -5.0, 21.2] }, ear: { L: H.p([1.5, 0.6, 2.4]), R: H.p([-1.5, 0.6, 2.4]) }, tail: tailPivots(TAIL, 4),
};
const HOLD = { L: unit([-0.42, -0.42, 0.8]), R: unit([0.12, -0.3, 0.94]) };

const only = (j) => () => [[j, 1]];
const bodyW = (p) => { const c = ss(14.6, 18.6, p[2]); const h = ss(23.4, 26.0, p[2]) * ss(3.6, 2.4, Math.abs(p[0])); return [['body', 1 - c], ['chest', c * (1 - h)], ['head', c * h]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const f = torso(S); dressRoo(S, FACE, { r: [1.75, 1.42], tone: 0.7, lid: (x) => 0.55 + 0.34 * x, layers: (o) => [{ at: [0, 0], r: [1.75, 1.42], m: 'white', s: 0.86 }, { at: [-0.42 * o, -0.05], r: [0.98, 1.16], m: 'iris', s: (x, z) => 0.75 - 0.5 * ss(-0.7, 0.5, z) }, { at: [-0.45 * o, 0], r: [0.42, 0.56], m: 'ink', s: 0.02 }, { at: [-0.72 * o, 0.3], r: [0.24, 0.26], m: 'white', s: 1, glow: 0.3 }] });
  for (const s of SIDES) {
    const o = sideOf(s); const L = { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] };
    rooLeg(S, s, L, { k: 1.12, haunch: [2.5, 3.5, 5.6], seat: 0.52, claws: 1.15, cap: 1.14, tris: 1900, tone: 0.68, turn: 12, muscle: (g) => { g.add(ell([1.9, 1.8, 3.2], add(lerp3(L.hip, L.knee, 0.55), [o * 1.5, -1.6, 0.6])), 0.7); g.add(ell([1.7, 1.8, 2.6], add(lerp3(L.knee, L.ankle, 0.35), [o * 0.3, 1.1, 0.2])), 0.7); } });
    rooEar(S, s, { root: J.ear[s], w: 1.9, h: 7.8, lean: 0.4, tip: 1.6, tris: 760 }); arm(S, s);
  }
  rooTail(S, TAIL, TAIL_R, { up: (t) => unit([-0.5 * t, -0.2 - 0.6 * ss(0.3, 0.8, t), 1 - 0.7 * t]), tone: 0.7, own: ({ n, t }) => ({ m: 'fur', s: 0.7 + 0.14 * n[2] - 0.12 * ss(-0.1, -0.9, n[2]) + 0.06 * t }) }); bandage(S); belt(S, f);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

/** The trunk in relief: ribs over a narrow waist, two flat slabs of breast, four of belly, the traps, the blades of the back and the furrow between them. */
function torso(S) {
  const f = field([-9.6, -7.4, 3.4], [10.4, 14.6, 28], 0.22);
  f.add(ell([4.7, 4.3, 4.8], [0, 1.0, 11.2])); f.add(ell([3.7, 3.3, 4.2], [0, 0.4, 15.6]), 2.0); f.add(ell([5.6, 3.9, 4.7], [0, 0.6, 20.4]), 1.6); f.add(cone([0, 0.4, 23.0], [0, -0.8, 26.6], 2.9, 2.5), 1.6); f.add(both(cone([1.4, 0.6, 24.8], [5.4, 0.6, 22.4], 1.5, 1.5)), 1.2); 
  // the hips: wide and flat behind, and the root of the tail as wide as they are, all of it one slope: no cleft, no balls
  f.add(ell([5.8, 4.4, 3.6], [0, 1.2, 10.0]), 2.2); f.add(both(cone([3.2, 1.4, 10.6], [5.2, 0.2, 8.4], 3.0, 2.9)), 2.2); { const at = (t) => spline(TAIL, t); const w = (t) => 4.7 - 4.0 * t; for (let i = 0; i < 6; i++) f.add(cone(at(i * 0.05), at((i + 1) * 0.05), w(i * 0.05), w((i + 1) * 0.05)), 2.4); }
  f.add(both(ell([2.7, 1.5, 1.9], [2.55, -2.7, 21.2], [[0.96, 0.24, -0.1], [-0.24, 0.96, 0.1], [0.1, -0.1, 0.99]])), 0.45); for (const [z, y] of [[18.3, -2.95], [16.5, -2.75]]) f.add(both(ell([1.35, 0.75, 0.95], [1.32, y, z])), 0.35);
  f.add(both(ell([2.0, 3.0, 3.4], [4.0, 1.6, 18.6])), 1.0); f.add(both(ell([2.2, 1.1, 2.4], [2.9, 3.5, 21.0], [[0.94, -0.3, 0.16], [0.3, 0.95, 0], [-0.16, 0.05, 0.98]])), 1.1); f.add(both(ell([1.3, 1.0, 3.2], [1.5, 3.2, 17.0])), 0.5); f.sub(cone([0, 4.9, 23.4], [0, 4.5, 17.4], 0.3, 0.2), 1.1);
  const front = (p) => { const z = p[2]; const w = spline1([0.6, 2.7, 3.2, 3.0, 2.8, 3.1, 3.9, 4.5, 3.6, 2.4], Math.max(0, Math.min(1, (z - 6.8) / 18.6))); return Math.max(Math.abs(p[0]) - w + 0.15 * Math.sin(z * 1.9), (p[1] + 0.4) * 0.8, 6.9 - z, z - 25.2); };
  S.surface('torso', f, { tris: 3900, crease: 1.0, ao: 0.3, colour: 1.0, error: 0.025, whole: true, skin: (p) => { const v = 0.85 * ss(5.6, 9.6, p[1] + 0.4 * Math.max(0, 11 - p[2])) * ss(14, 12, p[2]); return v > 0 ? [...bodyW(p).map(([j, x]) => [j, x * (1 - v)]), ['tail1', v]] : bodyW(p); }, paint: (p, n, q) => (front(p) < 0.02 ? { m: 'cream', s: 0.7 } : furOf(0.68, 'fur', 0.5)(p, n, q)) });
  patch(S, 'front', f, [-5.6, -7, 6.4], [5.6, 0.6, 26], front, { h: 0.19, tris: 1300, whole: true, skin: bodyW, paint: (p, n, { cav }) => ({ m: 'cream', s: 0.78 - 1.0 * cav + 0.12 * n[2] - 0.14 * ss(-0.1, -0.9, n[2]) - 0.16 * ss(23, 25, p[2]) }) });
  return f;
}

/** A fighter's arm: a cap of a shoulder, biceps and triceps, a forearm wound in red tape up to the knuckles, a bare fist. */
function arm(S, s) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const lo = [0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 4.2); const hi = [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 4.2); const f = field(lo, hi, 0.19); const u = unit(sub(e, a)); const fr = across([0, -1, 0], u); const bk = mul(fr, -1);
  f.add(ell([2.7, 2.7, 2.9], add(a, [o * 0.7, 0, 0.1]))); f.add(cone(a, e, 2.0, 1.7), 0.8); f.add(ell([1.8, 1.7, 2.3], add(lerp3(a, e, 0.58), mul(fr, 0.75))), 0.35); f.add(ell([1.7, 1.7, 2.3], add(lerp3(a, e, 0.55), mul(bk, 0.75))), 0.35); f.add(ell([1.75, 1.75, 1.75], e), 0.5); f.add(cone(e, w, 1.95, 1.5), 0.5); f.add(ell([2.05, 2.05, 2.1], lerp3(e, w, 0.3)), 0.5);
  S.surface(`arm ${s}`, f, { tris: 1300, crease: 0.9, ao: 0.2, colour: 1.0, error: 0.025, whole: true, skin: skinBy([['chest', ell([4.6, 3.4, 4], [0, 0.6, 20])], [`arm${s}`, cone(a, e, 2.4, 1.8)], [`fore${s}`, cone(e, w, 1.8, 1.6)]], 1.4), paint: furOf(0.68, 'fur', 0.3) });
  const y = HOLD[s]; const z = across(s === 'L' ? [0.75, -0.55, 0.3] : [-0.55, -0.8, 0.2], y); const x = cross(y, z); const P = placeAt(add(w, mul(y, 0.1)), [x, y, z], 1.16); const th = s === 'L' ? 1 : -1;   // y along the knuckles' way, z the back of the hand
  const { paint, ...tape } = wrap(4.4, 0.13, 'tape'); const pts = [lerp3(e, w, 0.34), lerp3(e, w, 0.7), add(w, mul(y, 0.2)), add(w, mul(y, 2.0))]; S.sweep(`tape ${s}`, { pts, seg: 34, up: z, whole: true, ...tape, ao: 0.4, width: (t) => spline1([2.2, 2.2, 2.1, 2.2, 2.3], t), thick: (t) => spline1([2.2, 2.1, 1.9, 1.85, 1.85], t), paint: (q) => { const c = paint(q); return { m: 'tape', s: c.s * 0.86 + 0.16 * q.n[2] - 0.06 * q.n[0] }; }, skin: (p, { t }) => { const v = ss(0.5, 0.78, t); return [[`fore${s}`, 1 - v], [`hand${s}`, v]]; } });
  const g = field([-3.4, 0, -3], [3.4, 5.6, 3], 0.15); g.add(rbox([1.75, 1.5, 1.2], [0, 2.1, 0], 0.8));
  for (const [i, q] of [-1.32, -0.44, 0.44, 1.32].entries()) { const l = [0, 0.18, 0.12, -0.1][i]; g.add(cone([q, 2.6, 0.75], [q * 1.04, 3.75 + l, 0.45], 0.5, 0.58), 0.12); g.add(cone([q * 1.04, 3.75 + l, 0.45], [q * 1.02, 3.6 + l, -0.95], 0.58, 0.52), 0.08); g.add(cone([q * 1.02, 3.6 + l, -0.95], [q, 2.5, -1.25], 0.52, 0.46), 0.08); }
  g.add(cone([th * 1.7, 1.7, -0.6], [th * 1.5, 3.0, -1.55], 0.62, 0.56), 0.12); g.add(cone([th * 1.5, 3.0, -1.55], [th * 0.1, 3.3, -1.75], 0.56, 0.48), 0.1);
  S.surface(`fist ${s}`, g, { place: P, tris: 900, crease: 0.55, ao: 0.35, colour: 1.0, error: 0.02, whole: true, skin: only(`hand${s}`), paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.7 - 0.75 * cav + 0.16 * (ridge - 0.25) + 0.12 * P.n(n)[2] }) });
}

/** The bandage: a white band wound round the middle of the tail, its last turn standing off. */
function bandage(S) {
  const [t0, t1] = [0.27, 0.66]; const at = (v) => t0 + (t1 - t0) * v; const { paint, ...w } = wrap(4.6, 0.1, 'cloth');
  S.sweep('bandage', { pts: Array.from({ length: 9 }, (_, i) => spline(TAIL, at(i / 8))), seg: 34, up: (v) => { const t = at(v); return unit([-0.5 * t, -0.2 - 0.6 * ss(0.3, 0.8, t), 1 - 0.7 * t]); }, whole: true, ...w, ao: 0.4, width: (v) => spline1(TAIL_R, at(v)) + 0.16, thick: (v) => (spline1(TAIL_R, at(v)) + 0.16) * 0.97, paint: (q) => ({ m: 'cloth', s: 0.3 + 0.62 * paint(q).s + 0.12 * q.n[2] }), skin: (p, { t }) => chainW('tail', 4, 'body', at(t)) });
}

/** The belt: a strap round the waist, gold plates on it, the great disc in front with a ring and a boss. */
function belt(S, f) {
  const N = 40; const c = [0, 0.7, 14.2]; const ring = Array.from({ length: N + 3 }, (_, i) => { const a = ((i - 1) / N) * Math.PI * 2; const q = snap(f, add(c, [Math.sin(a) * 4.6, -Math.cos(a) * 4.4, -0.25 * Math.cos(a)])); return [q[0], q[1], c[2] - 0.3 * Math.cos(a)]; }); const e0 = 1 / (N + 2); const out = (t) => { const p = spline(ring, t); return unit([p[0] - c[0], p[1] - c[1], 0]); }; const W = only('body');
  S.sweep('strap', { pts: ring, ease: (v) => e0 + v * (1 - 2 * e0), seg: 40, sides: 8, caps: false, round: 0.3, up: out, width: () => 1.1, thick: () => 0.42, whole: true, ao: 0.35, paint: ({ side: x, top }) => ({ m: 'leather', s: 0.5 + 0.12 * top - 0.2 * ss(0.6, 0.95, Math.abs(x)) }), skin: W });
  const R = (() => { let i = 0; return () => 0.5 + 0.12 * Math.sin(i++ * 2.7); })();
  for (let i = 1; i < 10; i++) { const t = e0 + (i / 10) * (1 - 2 * e0); const p = spline(ring, t); const Z = out(t); const Y = [0, 0, 1]; const small = i === 1 || i === 9; chunk(S, `plate ${i}`, { at: add(p, mul(Z, 0.22)), axes: [cross(Y, Z), Y, Z], out: small ? [[-0.6, -0.9], [0.6, -0.9], [0.6, 0.9], [-0.6, 0.9]] : [[-1.08, -1.2], [1.08, -1.2], [1.2, 0], [1.08, 1.2], [-1.08, 1.2], [-1.2, 0]], h: 0.42, bevel: 0.36, inset: 0.78, m: 'gold', tone: 0.1, ao: 0.1, skin: W, R }); }
  const p = ring[1]; const P = placeAt([0, p[1] - 0.35, p[2] - 0.1], [[1, 0, 0], [0, 0, 1], [0, -1, 0]]); const g = field([-3.2, -3.2, -1], [3.2, 3.2, 1.6], 0.13); const cyl = (r, z0, z1) => ({ lo: [-r, -r, z0], hi: [r, r, z1], d: (x, y, z) => Math.max(Math.hypot(x, y) - r, z - z1, z0 - z) });
  g.add(cyl(2.55, -0.8, 0.45)); g.sub({ lo: [-2.2, -2.2, 0.1], hi: [2.2, 2.2, 1], d: (x, y, z) => Math.max(Math.abs(Math.hypot(x, y) - 1.72) - 0.2, 0.18 - z) }, 0.1); g.add(ell([1.15, 1.15, 0.5], [0, 0, 0.42]), 0.12);
  S.surface('buckle', g, { place: P, tris: 760, crease: 0.4, ao: 0.15, error: 0.015, colour: 1.0, whole: true, skin: W, paint: (q, n, { cav, ridge }) => ({ m: 'gold', s: 0.74 - 0.7 * cav + 0.3 * (ridge - 0.28) - 0.12 * n[0] + 0.16 * n[1] + (Math.hypot(q[0] + 0.45, q[1] - 0.45) < 0.32 && q[2] > 0.6 ? 0.3 : 0) }) });
}

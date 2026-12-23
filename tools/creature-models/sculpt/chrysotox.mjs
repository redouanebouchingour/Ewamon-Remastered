// Chrysotox (Poison, what Fibrostis grows into): a hulk of old fibre, gone hard and sharp with the years. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: an ape of a thing, wider than it is tall, all bundles of coarse grey-brown strands that lie over each other like muscles, black where they part,
// each bundle a pack of long splinters that lie along it; the head sunk low between enormous shoulders, a crown of strands swept up from the brow, two slanting violet eyes under it, a
// row of pale strands hanging like teeth over a black maw; shoulders that burst upwards; forearms like sheaves with long spikes at the elbow; hooked
// fingers nearly on the ground; short, thick legs on broad feet with splintered toes. Its left arm, breast and thigh are mouldy green. The back: a plait of
// bundles pointing down the spine. The haze round it is a puff of poison here, that comes out when it breathes, strikes or falls.
// The stance is the game's: facing -Y, hunched, arms hanging.
//
// The muscles are data: a bundle from a to b, how wide, how thick, which way it faces. One field takes them all; the grain runs along the nearest one.
import { across, add, clamp, cone, cross, dot, ell, field, lerp3, mul, rbox, rng, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { LIGHT, fibres, hitFrom, puff } from './fibrostis.mjs';
import { lashes } from './gnashfin.mjs';
import { SIDES, sideOf, skinBy } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeFrame, headFrame } from './shiveruff.mjs';

const RAMPS = {
  bark: [[0, '#140a0a'], [0.2, '#3e2a24'], [0.4, '#6e5244'], [0.6, '#9a7a62'], [0.8, '#c4a488'], [1, '#e8d2b2']],
  mould: [[0, '#0c1008'], [0.2, '#282e1a'], [0.4, '#525638'], [0.6, '#788058'], [0.8, '#a0a678'], [1, '#d0d2a6']],
  pale: [[0, '#2e1e18'], [0.35, '#806450'], [0.7, '#c8a684'], [1, '#f2dab4']],
  dust: [[0, '#6e6c4a'], [0.5, '#a8a67a'], [1, '#d8d6aa']],
  eye: [[0, '#4c0c7c'], [0.35, '#9424d4'], [0.65, '#cc58f4'], [1, '#f8c4ff']],
  ink: [[0, '#050306'], [1, '#241820']],
  maw: [[0, '#040205'], [0.6, '#1c0c20'], [1, '#4c2450']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
export const HEAD = { at: [0, -6.9, 28.6], pitch: 8, k: 2.05 };
const H = headFrame(HEAD);
const HF = (() => {
  const f = field([-3.4, -3.8, -3.6], [3.4, 3.0, 3.4], 0.1);
  f.add(ell([2.35, 2.0, 2.1], [0, 0.4, 0.5])); f.add(ell([1.9, 1.5, 1.5], [0, -0.5, -0.9]), 0.8); f.add(ell([0.55, 0.9, 1.0], [0, -1.75, -0.1]), 0.5);                      // skull, muzzle, the ridge of a nose
  for (const o of [1, -1]) { f.add(cone([0.3 * o, -2.1, 0.72], [2.1 * o, -1.25, 1.62], 0.42, 0.36), 0.3); f.add(ell([0.75, 0.7, 0.6], [1.35 * o, -1.35, -0.45]), 0.35); }     // a brow like a gable, cheeks
  f.sub(ell([1.25, 1.6, 0.85], [0, -2.3, -1.6]), 0.25);                                                                                                                      // the maw
  return f;
})();
const ER = [2.0, 1.35];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [1.14, 0.3], { sink: 0.0, tilt: 24, side: 0.75, flat: 0.45 })]));
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k, 0.3, ER[1] / HEAD.k], add(EYES[s].local.at, mul(EYES[s].local.axes[1], 0.16)), EYES[s].local.axes), 0.12);
export const J = {
  body: [0, 1.0, 13.2], chest: [0, 1.0, 18.6], head: [0, -3.6, 27.0], jaw: H.p([0, -0.6, -1.7]), eye: { L: EYES.L.at, R: EYES.R.at },
  hip: lr([5.0, 1.0, 12.6]), knee: lr([7.4, -1.6, 8.0], 0.3), ankle: lr([7.6, 0.6, 3.4], 0.7), shoulder: lr([9.8, 0.4, 26.0]), elbow: lr([14.2, 1.2, 17.6]), wrist: lr([15.2, -3.0, 10.2]), wisp: { L: [11.0, 4.6, 5.0], R: [-11.0, 4.6, 5.6], T: [0.6, 8.0, 27.0] },
};
const TRUNK = [['body', ell([5.4, 4.6, 4.0], [0, 1.0, 13.6])], ['chest', ell([9.0, 6.2, 6.4], [0, 0.6, 24.0])]];
const trunkW = skinBy([...TRUNK, ...SIDES.map((s) => [`leg${s}`, cone(lerp3(J.hip[s], J.knee[s], 0.3), J.knee[s], 3.4, 3.2)])], 2.8);
const armW = (s) => skinBy([['chest', ell([6.8, 5.4, 5.4], [0, 0.6, 24.6])], [`arm${s}`, cone(J.shoulder[s], J.elbow[s], 4.0, 3.2)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 3.6, 3.4)], [`hand${s}`, ell([3, 3, 3.4], add(J.wrist[s], [0, -1.0, -3.2]))]], 1.6);
const legW = (s) => skinBy([TRUNK[0], [`leg${s}`, cone(J.hip[s], J.knee[s], 3.8, 3.4)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 3.2, 3.0)], [`foot${s}`, ell([3.2, 4.0, 1.8], add(J.ankle[s], [0, -1.6, -1.8]))]], 1.6);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(409);
  trunk(S, R); for (const s of SIDES) { leg(S, R, s); arm(S, R, s); } head(S);
  if (!process.env.LOOK) { puff(S, 'haze L', 'wispL', J.wisp.L, 3.0, 260, 0.6); puff(S, 'haze R', 'wispR', J.wisp.R, 2.8, 240, 2.2); puff(S, 'haze T', 'wispT', J.wisp.T, 2.4, 220, 4.1); }
  return S.finish({ aoGain: 0.62, lift: 0.12, cull: 0.004 });
}

// ---- bundles ------------------------------------------------------------------------------------------------------------

/** Bundles [a, b, half width, half thickness, the way it faces, { green, tone, only: for the grain, not the shape }] made fit for the field and for the paint. */
const sheaf = (list) => list.map(([a, b, w, t, out, o = {}]) => { const d = unit(sub(b, a)); const z = across(out, d); const x = cross(d, z); const c = lerp3(a, b, 0.5); const h = Math.hypot(...sub(b, a)) / 2; return { q: ell([w, t, h * 1.12], c, [x, z, d]), x, d, c, w, h, ...o }; });
/** Which bundle a point belongs to, how far off the next one is, and where it lies across the grain: 0 in a groove, 1 on a strand. */
function grain(B, p) { let a = 99; let b = 99; let k = 0; for (let i = 0; i < B.length; i++) { const d = B[i].q.d(...p); if (d < a) { b = a; a = d; k = i; } else if (d < b) b = d; } const m = B[k]; const v = sub(p, m.c); const t = dot(v, m.d) / m.h; const x = dot(v, m.x) * (1 + 0.35 * t * t); const c = x / 1.02 + 0.45 * Math.sin(t * 2.6 + k) + k * 0.37; return { k, gap: b - a, on: Math.abs(Math.sin(Math.PI * c)) ** 0.7, id: Math.floor(c), t, m }; }
/** Adds them to a field, cuts the grain into it and lays it down as one skin. */
function bundles(S, name, f, B, { k = 0.18, tris, skin, tone = 0, deep = 0.34, ...o }) {
  for (const m of B) if (!m.only) f.add(m.q, k);
  f.warp(f.lo, f.hi, (x, y, z, d) => { if (Math.abs(d) > 0.9) return 0; const g = grain(B, [x, y, z]); return deep * (g.on - 0.62) - 0.5 * ss(0.55, 0.05, g.gap); });
  S.surface(name, f, { tris, crease: 0.7, ao: 0.5, colour: 1.1, error: 0.03, whole: true, skin, ...o, paint: (p, n, { cav }) => { const g = grain(B, p); const id = Math.sin(g.id * 12.9 + g.k * 4.1); return { m: g.m.green || (g.on < 0.22 && g.gap > 0.3) ? 'mould' : 'bark', s: 0.47 + tone + (g.m.tone ?? 0) + 0.2 * dot(n, LIGHT) + 0.2 * (g.on - 0.5) + 0.05 * id - 0.4 * ss(0.45, 0.05, g.gap) - 0.35 * cav - 0.08 * ss(0.5, 1, Math.abs(g.t)) }; } });
}
/** Long splinters laid down over the bundles, along their grain, each lapping over the next lower one: only their very ends stand off. */
function strips(S, name, f, B, R, seeds, skin, { L = 7, W = 0.85, floor = 0.6 } = {}) {
  const at = (p) => { const m = grain(B, p).m; return m.d[2] > 0 ? mul(m.d, -1) : m.d; }; const green = (p) => !!grain(B, p).m.green;
  for (const g of [true, false]) fibres(S, `${name} ${g ? 'mould' : 'bark'}`, f, R, seeds.filter((p) => green(p) === g), { flow: (p) => add(at(p), [0, 0, -0.12]), L: (p, r) => Math.max(1.6, Math.min(L * (0.62 + 0.8 * r), p[2] - floor)), W: (p, r) => W * (0.75 + 0.6 * r), lift: 0.55, hug: 0.72, wave: 0.12, steps: 5, seg: 5, thick: 0.55, m: g ? 'mould' : 'bark', base: 0.3, tipS: 0.62, flank: 0.2, tone: (p) => 0.03 * Math.sin(p[0] * 3 + p[2] * 2), skin });
}
/** Splinters: thick spikes off the skin of `f`, [root (from c along d), direction they leave in, length, half width, { green, bend }]. */
function splinters(S, name, list, skin, { seg = 5, sides = 5, base = 0.26 } = {}) {
  list.forEach(([p, d0, L, W, { green = false, bend = [0, 0, 0], tone = 0, m = null } = {}], i) => { const d = unit(d0); const mid = add(add(p, mul(d, L * 0.5)), mul(bend, L * 0.12)); const tip = add(add(p, mul(d, L)), mul(bend, L * 0.42)); const up = across(add(LIGHT, [0.2 * Math.sin(i * 2), 0, 0]), d);
    S.sweep(`${name} ${i}`, { pts: [add(p, mul(d, -W * 0.9)), mid, tip], seg, sides, up, caps: false, whole: true, ao: 0.5, width: (t) => W * (1 - clamp(t) ** 1.7) * (0.8 + 0.2 * ss(0, 0.3, t)) + 0.03, thick: (t) => 0.62 * W * (1 - clamp(t) ** 1.7) + 0.03, bump: (t, a) => 0.09 * Math.sin(a * 3 + i),
      paint: ({ t, a, n }) => ({ m: m ?? (green ? 'mould' : 'bark'), s: base + tone + 0.24 * ss(0, 0.6, t) + 0.22 * dot(n, LIGHT) + 0.1 * Math.sin(a * 3 + i) + 0.05 * Math.sin(i * 3.7) }), skin: typeof skin === 'function' ? skin : () => [[skin, 1]] }); });
}
const M2 = (l) => l.flatMap(([a, b, w, t, out, o = {}]) => [[a, b, w, t, out, { ...o, green: o.green === 1 || o.green === 2 }], [[-a[0], a[1], a[2]], [-b[0], b[1], b[2]], w, t, [-out[0], out[1], out[2]], { ...o, green: o.green === 2 }]]);   // green 1: only on its left, 2: on both

function trunk(S, R) {
  const f = field([-13, -9, 9], [13, 10, 34], 0.23); f.add(ell([8.2, 5.4, 5.6], [0, 0.8, 24.2])); f.add(ell([6.0, 4.4, 5.0], [0, 1.0, 16.6]), 2); f.add(ell([5.2, 4.2, 3.0], [0, 1.0, 12.8]), 1); f.add(cone([0, 1.4, 27.4], [0, -2.8, 29.8], 4.6, 3.8), 1.5);
  const B = sheaf([
    ...M2([
      [[0.6, -5.2, 22.4], [9.0, -3.4, 26.2], 2.7, 2.0, [0.2, -1, 0.1], { green: 1, tone: 0.06 }], [[0.7, -5.0, 24.9], [8.2, -3.0, 29.0], 2.1, 1.7, [0.1, -1, 0.4], { tone: 0.04 }], [[1.0, -4.6, 20.0], [8.6, -2.2, 22.6], 2.0, 1.7, [0.2, -1, -0.2], {}],   // the breast
      [[1.6, -3.4, 19.4], [1.0, -3.4, 12.6], 1.8, 1.5, [0.1, -1, 0], { green: 1 }], [[7.6, -1.2, 21.6], [2.6, -3.0, 13.6], 2.2, 1.7, [0.7, -0.8, 0], {}], [[8.4, 1.8, 21.4], [5.0, 0.8, 12.6], 2.4, 2.2, [1, 0.1, 0], { tone: -0.04 }],                  // belly and flanks
      [[0.8, 3.4, 31.0], [7.0, 5.6, 26.0], 2.5, 1.9, [0.1, 0.8, 0.6], { green: 1, tone: 0.05 }], [[7.4, 5.0, 28.0], [1.0, 6.4, 20.6], 2.5, 1.9, [0.3, 1, 0], { green: 1 }], [[8.6, 4.0, 23.6], [1.2, 5.8, 15.6], 2.4, 1.9, [0.4, 1, 0], { tone: -0.02 }], [[3.2, 5.2, 17.2], [2.4, 4.8, 11.4], 2.2, 1.7, [0.1, 1, 0], { green: 1 }],   // the plait down its back
      [[1.4, 0.2, 31.4], [8.8, 0.6, 29.2], 2.6, 2.4, [0, 0, 1], { tone: 0.04 }],
    ]), [[0, 5.8, 25.6], [0, 5.2, 16.0], 1.5, 1.6, [0, 1, 0], {}],
  ]);
  bundles(S, 'trunk', f, B, { tris: 3500, skin: trunkW });
  // long splinters down breast, belly, flanks and back
  const seeds = []; for (const [z, n, q] of [[29.4, 12, 0], [26.6, 15, 0.5], [23.6, 16, 0.2], [20.4, 15, 0.7], [17.2, 13, 0.3], [14.2, 12, 0.6]]) for (let i = 0; i < n; i++) { const v = ((i + q + 0.4 * (R() - 0.5)) / n) * Math.PI * 2; const p = hitFrom(f, [0, 0.8, z + 1.6 * (R() - 0.5)], [Math.sin(v), -Math.cos(v), 0], 13); if (p) seeds.push(p); }
  strips(S, 'strip', f, B, R, seeds, trunkW, { L: 7.4, W: 0.95, floor: 7.6 });
}

function leg(S, R, s) {
  const o = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const g = o > 0; const X = (p) => [o * p[0], p[1], p[2]]; const f = field([Math.min(o * 1, o * 14.6), -9, -0.5], [Math.max(o * 1, o * 14.6), 7.4, 17], 0.22);
  f.add(cone(h, k, 3.6, 3.2)); f.add(cone(k, a, 3.0, 3.0), 0.8); f.add(ell([3.2, 4.0, 1.9], [a[0], a[1] - 1.4, 1.7]), 0.8);
  const B = sheaf([[X([5.6, -1.8, 13.8]), X([7.4, -3.6, 7.6]), 2.4, 1.7, [0.1, -1, 0.3], { green: g, tone: 0.05 }], [X([8.0, 0.6, 14.0]), X([10.0, -0.6, 7.8]), 2.3, 1.8, [o, 0, 0.2], { green: g }], [X([4.4, 3.2, 13.4]), X([7.2, 2.6, 7.4]), 2.6, 1.8, [0, 1, 0.1], { green: g }], [X([3.6, -0.4, 12.0]), X([5.2, -1.0, 7.6]), 2.0, 1.6, [-o, 0, 0], {}],
    [X([6.4, -3.4, 8.4]), X([8.6, -2.6, 3.0]), 2.0, 1.5, [0.1, -1, 0.2], { tone: 0.03 }], [X([9.6, -1.4, 8.4]), X([7.4, -2.8, 3.2]), 1.9, 1.5, [o * 0.6, -0.8, 0], {}], [X([10.0, 1.0, 8.0]), X([9.4, 1.6, 2.4]), 2.0, 1.7, [o, 0.3, 0], {}], [X([6.6, 3.0, 8.0]), X([7.6, 3.6, 2.2]), 2.3, 1.7, [0, 1, 0], { green: g }], [X([5.0, 0.4, 7.6]), X([5.4, 0.8, 2.4]), 1.8, 1.7, [-o, 0, 0], {}]]);
  f.sub(rbox([20, 20, 3], [0, 0, -3], 0.05), 0.2); bundles(S, `leg ${s}`, f, B, { tris: 1700, skin: legW(s) });
  const seeds = []; for (const [t, n, q] of [[0.12, 9, 0], [0.42, 10, 0.5], [0.72, 10, 0.2]]) for (let i = 0; i < n; i++) { const c = t < 0.5 ? lerp3(h, k, t * 2) : lerp3(k, a, t * 2 - 1); const v = ((i + q + 0.4 * (R() - 0.5)) / n) * Math.PI * 2; const p = hitFrom(f, c, [Math.sin(v), -Math.cos(v), 0], 7); if (p && p[0] * o > 1.4) seeds.push(p); }
  strips(S, `leg strip ${s}`, f, B, R, seeds, legW(s), { L: 5.2, W: 0.85, floor: 0.7 });
  const toes = [[-2.4, -3.6, -0.3], [-0.8, -4.7, -0.08], [0.9, -4.7, 0.1], [2.5, -3.5, 0.36]]; splinters(S, `toe ${s}`, toes.map(([x, y, t]) => [[a[0] + o * x * 0.9, a[1] + y + 1.6, 1.7], [o * t, -1, -0.24], 3.6, 1.35, { tone: 0.12, bend: [0, 0, -0.3] }]), `foot${s}`);
}

function arm(S, R, s) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const g = o > 0; const X = (p) => [o * p[0], p[1], p[2]]; const lo = [Math.min(o * 5, o * 22), -9.4, 1.0]; const hi = [Math.max(o * 5, o * 22), 7.4, 32.6]; const f = field(lo, hi, 0.23); const W = armW(s);
  f.add(ell([4.4, 4.6, 4.4], add(a, [o * 0.6, 0, 0.4]))); f.add(cone(a, e, 3.2, 2.9), 0.8); f.add(ell([3.6, 3.6, 3.4], add(lerp3(e, w, 0.45), [o * 0.2, 0, 0])), 1.0); f.add(cone(e, w, 3.0, 2.9), 0.8); f.add(ell([2.8, 2.6, 2.6], add(w, [0, -0.7, -1.6])), 0.6);
  // hooked fingers and a thumb, bent in towards the palm
  const P = add(w, [0, -1.0, -2.6]); const F = [[-1.9, -1.5, 0], [-0.2, -2.3, 1], [1.7, -1.7, 2], [2.3, 0.4, 3]]; const hook = (q, d, L, r) => { const p1 = add(q, mul(unit(d), L * 0.5)); const p2 = add(p1, mul(unit(add(d, [0, -0.1, -0.7])), L * 0.42)); return [[q, p1, r, r * 0.86], [p1, p2, r * 0.86, r * 0.6], [p2, add(p2, [-o * 0.35, 0.75, -1.15]), r * 0.6, 0.1]]; };
  const parts = [...F.flatMap(([x, y]) => hook(add(P, [o * x, y, 0]), [o * x * 0.28, y * 0.3, -1], 3.1, 1.12)), ...hook(add(P, [-o * 2.2, 0.4, 0.8]), [-o * 0.9, -0.3, -1], 2.6, 1.0)]; for (const [i, [p, q, r0, r1]] of parts.entries()) f.add(cone(p, q, r0, r1), i % 3 ? 0.12 : 0.3);
  const B = sheaf([
    [X([8.0, -3.6, 29.4]), X([13.0, -3.0, 22.0]), 2.6, 1.8, [o * 0.3, -1, 0.3], { tone: 0.06 }], [X([10.0, 0.4, 31.2]), X([15.0, 0.6, 23.0]), 2.8, 2.0, [o, 0, 0.7], { tone: 0.05 }], [X([8.6, 4.0, 29.4]), X([13.4, 4.2, 21.8]), 2.7, 1.9, [o * 0.3, 1, 0.2], { green: g }],                    // the shoulder
    [X([11.0, -2.4, 23.4]), X([13.6, -1.4, 16.8]), 1.9, 1.5, [0, -1, 0], { green: g }], [X([14.0, 0.8, 23.2]), X([15.6, 1.4, 16.6]), 1.9, 1.7, [o, 0, 0], {}], [X([11.6, 3.2, 23.4]), X([13.8, 3.6, 16.6]), 2.0, 1.6, [0, 1, 0], { green: g }], [X([9.6, 0.4, 22.8]), X([12.0, 0.8, 16.8]), 1.8, 1.6, [-o, 0, 0], {}],
    [X([12.0, -3.0, 19.2]), X([14.4, -4.2, 13.8]), 1.9, 1.5, [0.1, -1, 0.2], { green: g }], [X([18.4, -2.4, 15.4]), X([13.2, -5.2, 9.6]), 1.8, 1.5, [0.1, -1, 0], { green: g, tone: 0.06 }], [X([17.0, -2.8, 18.4]), X([12.4, -5.6, 12.4]), 1.9, 1.5, [0.1, -1, 0], { green: g, tone: 0.05 }], [X([17.6, 0.6, 18.4]), X([18.0, -2.4, 9.8]), 2.3, 1.7, [o, 0, 0], { green: g }], [X([14.4, 3.6, 18.2]), X([15.4, 0.6, 9.4]), 2.5, 1.7, [0, 1, 0.2], {}], [X([11.6, 0.2, 17.8]), X([12.2, -3.0, 9.6]), 2.1, 1.6, [-o, 0, 0], {}], [X([14.4, -5.0, 14.0]), X([15.2, -5.6, 8.0]), 2.1, 1.4, [0, -1, 0], { green: g }],
  ]);
  for (let i = 0; i < parts.length; i += 3) B.push(...sheaf([[parts[i][0], parts[i + 2][1], 1.15, 1.15, [0, -1, 0.1], { green: g, tone: 0.06, only: true }]]));
  bundles(S, `arm ${s}`, f, B, { tris: 2750, skin: W });
  const seeds = []; for (const [c, ax, n, q] of [[a, 0, 11, 0], [lerp3(a, e, 0.45), 0, 9, 0.5], [lerp3(a, e, 0.85), 0, 9, 0.2], [lerp3(e, w, 0.3), 1, 10, 0.6], [lerp3(e, w, 0.7), 1, 9, 0.1]]) { const d = ax ? unit(sub(w, e)) : unit(sub(e, a)); const x = across([0, -1, 0.01], d); const y = cross(d, x); for (let i = 0; i < n; i++) { const v = ((i + q + 0.4 * (R() - 0.5)) / n) * Math.PI * 2; const p = hitFrom(f, c, add(mul(x, Math.cos(v)), mul(y, Math.sin(v))), 7); if (p && p[0] * o > 8.6) seeds.push(p); } }
  strips(S, `arm strip ${s}`, f, B, R, seeds, W, { L: 6.2, W: 0.9, floor: 5.4 });
  // free spikes only here: a burst off the shoulder, very unequal, and a few long ones at the elbow and round the cuff
  const fan = [[8.4, -3.0, 29.0, 0.35, -0.3, 1, 5.0, 1.7], [10.2, -1.6, 30.0, 0.55, -0.1, 1, 9.4, 2.4], [12.0, 0.4, 29.4, 0.85, 0.1, 0.9, 7.4, 2.1], [10.2, 2.6, 29.8, 0.5, 0.5, 1, 7.6, 2.0], [13.2, -2.0, 27.6, 1, -0.35, 0.55, 5.6, 1.7], [13.6, 1.8, 27.0, 1, 0.35, 0.35, 4.2, 1.5]];
  splinters(S, `fan ${s}`, fan.map(([x, yy, z, dx, dy, dz, L, r]) => [X([x, yy, z]), X([dx, dy, dz]), L * (0.95 + 0.1 * R()), r, { tone: 0.06, bend: [-o * 0.6, 0.35, 0.5] }]), W);
  splinters(S, `cuff ${s}`, [[[17.2, -2.6, 13.0], [0.5, -0.3, -1], 5.8, 1.5], [[17.6, -0.6, 13.0], [0.65, 0.1, -1], 7.0, 1.6], [[15.4, -5.0, 12.0], [0.15, -0.55, -1], 4.2, 1.3], [[15.8, 0.6, 12.6], [0.3, 0.6, -1], 5.0, 1.4]].map(([p, d, L, r]) => [X(p), X(d), L, r, { green: g, tone: 0.04, bend: [o * 0.2, 0, 0.4] }]), W, { seg: 4 });
  splinters(S, `elbow ${s}`, [[[16.8, 1.2, 16.0], [0.55, 0.2, 1], 9.6, 1.8], [[17.8, -0.8, 14.8], [0.8, -0.05, 1], 6.6, 1.5], [[16.6, 2.8, 14.8], [0.5, 0.75, 0.9], 5.2, 1.4], [[18.2, 0.6, 13.0], [1, 0.3, 0.6], 3.8, 1.2]].map(([p, d, L, r]) => [X(p), X(d), L, r, { green: g, tone: 0.05, bend: [-o * 0.2, 0, 0.4] }]), `fore${s}`);
}

function head(S) {
  const one = (j) => () => [[j, 1]];
  S.surface('head', HF, { place: H, tris: 2500, crease: 0.45, ao: 0.42, error: 0.02, colour: 1.3, whole: true, skin: one('head'), paint: (p, n, { cav, ridge }) => {
    if (p[2] < -0.72 && p[1] < -0.8 && Math.hypot(p[0] / 1.35, (p[2] + 1.6) / 0.98) < 1.02) return { m: 'maw', s: 0.25 + 0.2 * ss(-0.8, -2.4, p[1]) };
    const e = Math.min(...SIDES.map((s) => Math.hypot(...sub(p, EYES[s].local.at)))); const a = Math.atan2(p[0], p[2] + 0.4); const g = Math.sin(a * 13 + 1.2 * Math.sin(p[1] * 2.2 + p[2])); return { m: 'pale', s: 0.42 + 0.26 * dot(H.n(n), LIGHT) - 0.6 * cav + 0.3 * (ridge - 0.28) + 0.09 * g - 0.42 * ss(1.15, 0.7, e) - 0.2 * ss(0.6, 2.4, p[1]) }; } });
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const lid = (x) => 0.46 + 0.3 * x;
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.45, k: 0.9, rim: { m: 'ink', s: 0.1 }, lid, joint: `eye${s}`, layers: [{ m: 'eye', s: 0.35, glow: 0.35, at: [0, -0.1], r: [ER[0] * 0.88, ER[1] * 0.84] }, { m: 'eye', s: 0.62, glow: 0.45, at: [-0.05 * o, -0.14], r: [1.25, 0.76] }, { m: 'eye', s: 0.95, glow: 0.45, at: [-0.15 * o, -0.12], r: [0.62, 0.38] }] });
    lashes(S, { at: (x, y, z) => HF.at(...H.back([x, y, z])) * HEAD.k }, E, s, ER, { w: 0.2, kinds: ['shut'], m: 'eye', lift: 0.05 });
  }
  const P = (x, y, z) => H.p([x, y, z]); const D = (x, y, z) => H.n([x, y, z]);
  // the crown: swept up and back from the brow, row over row
  const crown = []; const rows = [[-1.95, 1.15, 6, 0.95, 5.2, 1.05, 0.42], [-1.35, 1.7, 6, 1.1, 6.6, 1.25, 0.8], [-0.5, 2.05, 6, 1.25, 6.8, 1.35, 1.3], [0.6, 2.0, 6, 1.35, 6.4, 1.35, 2.4]];
  rows.forEach(([y, z, n, spread, L, r, back], j) => { for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1; const q = u * spread; crown.push([P(Math.sin(q) * 1.95, y + 0.55 * u * u, z - 1.3 * (1 - Math.cos(q))), D(Math.sin(q) * 1.05, back + 0.15 * u * u, Math.cos(q) * (j > 2 ? 0.2 : 0.95)), L * (1 - 0.2 * Math.abs(u) + 0.32 * Math.sin(i * 5.3 + j * 2.1)), r, { m: j < 2 ? 'pale' : null, tone: j < 2 ? 0.08 : 0.04, bend: D(0, 0.35, j > 1 ? -0.9 : -0.2) }]); } });
  // the mane at the sides, behind the cheeks
  for (const o of [1, -1]) for (const [x, y, z, dx, dy, dz, L, r] of [[2.0, -0.8, 0.5, 1, 0.1, 0.5, 3.8, 1.0], [2.1, -0.6, -0.2, 1, 0.15, 0.05, 3.8, 1.0], [1.95, -0.6, -0.9, 0.95, 0.1, -0.5, 3.6, 1.0], [1.7, -0.4, -1.5, 0.6, 0.0, -1, 3.8, 1.0], [2.2, 0.4, 0.2, 1, 0.6, 0.1, 4.2, 1.15], [2.0, 0.5, -0.8, 0.9, 0.5, -0.5, 4.2, 1.15]]) crown.push([P(o * x, y, z), D(o * dx, dy, dz), L, r, { tone: 0.02, bend: D(0, 0.2, 0) }]);
  // and down the nape, over the gap between head and shoulders
  for (const [i, x] of [-1.7, -1.05, -0.4, 0.25, 0.9, 1.6].entries()) crown.push([P(x, 1.75 - 0.2 * x * x, 1.15 - 0.12 * x * x), D(x * 0.22, 1, -0.32), 6.4 + 1.6 * Math.sin(i * 2.7), 1.45, { tone: 0.03, bend: D(0, 0, -0.7) }]);
  splinters(S, 'crown', crown, 'head', { base: 0.32 });
  // what hangs over the maw: pale strands of very different lengths, thin at the end; and the ragged chin under it, on the jaw
  const hang = [[-1.38, 3.6, 0.62], [-1.1, 4.8, 0.7], [-0.82, 2.5, 0.42], [-0.6, 3.9, 0.6], [-0.26, 5.4, 0.72], [0.04, 3.1, 0.44], [0.3, 4.4, 0.62], [0.58, 2.6, 0.42], [0.86, 5.0, 0.7], [1.16, 3.4, 0.52], [1.42, 4.2, 0.6]];
  splinters(S, 'strand', hang.map(([x, L, r], i) => [P(x, -2.02 + 0.22 * x * x, -0.72 + 0.05 * Math.sin(i * 3)), D(0.12 * x, -0.12, -1), L, r, { m: 'pale', tone: 0.04 + 0.1 * (i % 2), bend: D(0.2 * Math.sin(i * 2), 0.12, 0) }]), 'head', { seg: 5, base: 0.4 });
  const c = field([-2.2, -2.8, -3.6], [2.2, 1.0, -1.2], 0.1); c.add(ell([1.55, 1.25, 0.6], [0, -0.95, -2.35])); S.surface('jaw', c, { place: H, tris: 380, ao: 0.4, crease: 0.5, whole: true, skin: one('jaw'), paint: (p, n, { cav }) => (n[2] > 0.3 ? { m: 'maw', s: 0.4 } : { m: 'bark', s: 0.36 + 0.26 * dot(H.n(n), LIGHT) - 0.5 * cav }) });
  splinters(S, 'chin', [-1.2, -0.75, -0.3, 0.2, 0.65, 1.15].map((x, i) => [P(x, -1.95 + 0.4 * x * x, -2.45), D(0.25 * x, -0.25, -1), 2.6 + 1.0 * Math.sin(i * 2.2) ** 2, 0.85, { tone: 0.1 }]), 'jaw', { seg: 4 }); splinters(S, 'stump', [-0.9, -0.45, 0.05, 0.5, 0.95].map((x, i) => [P(x, -1.85 + 0.4 * x * x, -2.0), D(0, -0.1, 1), 1.0 + 0.5 * (i % 2), 0.34, { m: 'pale', tone: 0.2 }]), 'jaw', { seg: 3 });
}
export default { build, J };

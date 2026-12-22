// Ravatar, avatar relic: all four elements on Ravatar's body (sculpt/ravatar.mjs). From the sprite: the arrow, the eyes and every
// marking blaze white-blue (a second arrow points down the nape and lines run all over the back), the antlers and the claws
// glow at their ends, the topknot has become a starry cloud streaming to its left, the tail a dark galaxy; its left fist is a
// roaring fire, a great wave curls up on its right, a ring of wind sweeps round behind it, and boulders hang in the air over
// a broken floor. The bark of the base form stays on hips and legs, its outer edges caught by the fire.
import { across, add, clamp, cross, dot, mul, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { J as BJ, arc, bodyW, decal, headPlace, make, mesh, rock, side, strand, stream, tailW, wisp } from './ravatar.mjs';
import { blaze } from './ravatar_fire.mjs';

const RAMPS = {
  light: [[0, '#37a9c9'], [0.5, '#93e8f6'], [1, '#f0ffff']],
  lightEye: [[0, '#7fe0f4'], [1, '#ffffff']],
  claw: [[0, '#1b4a58'], [0.4, '#48a8bc'], [0.75, '#a5ecf5'], [1, '#f2ffff']],
  sky: [[0, '#1c1a38'], [0.25, '#38335f'], [0.45, '#5d5784'], [0.65, '#8d87a8'], [0.85, '#c6c1d0'], [1, '#f2eef2']],
  rose: [[0, '#2c2148'], [0.4, '#604478'], [0.75, '#a06a9a'], [1, '#d9a8c0']],
  star: [[0, '#ffb060'], [1, '#fff6e0']],
  water: [[0, '#123c66'], [0.3, '#2b6b9e'], [0.56, '#5fa3cc'], [0.8, '#a8dbee'], [1, '#f4ffff']],
  wind: [[0, '#7f94ad'], [0.5, '#b9cde0'], [1, '#f4fbff']],
  flame: [[0, '#4a0d08'], [0.2, '#a81c08'], [0.45, '#e8480c'], [0.7, '#ff8c16'], [0.88, '#ffc22e'], [1, '#fff0a8']],
  ember: [[0, '#6b1406'], [0.4, '#d63c0a'], [0.75, '#ff7a14'], [1, '#ffc23a']],
  rock: [[0, '#33241c'], [0.35, '#664a37'], [0.65, '#96714f'], [1, '#c8a274']],
};
const SIDES = ['L', 'R'];
const only = (j) => () => [[j, 1]];
const TAIL = [[0.2, 3.0, 13.6], [2.6, 5.8, 9.6], [6.8, 7.4, 7.0], [11.4, 7.6, 7.4], [15.4, 7.0, 10.0], [17.6, 6.4, 13.6], [19.6, 6.0, 16.4]];
export const CLOUD = [[0.1, -1.6, 32.2], [0.9, 0.0, 35.4], [3.8, 1.4, 37.6], [7.6, 2.2, 37.2], [11.0, 2.6, 35.6], [14.4, 2.8, 36.4], [18.2, 2.8, 38.4]];
// the wave: out of the ground on its right, up, and curling back over towards the head
export const WAVE = [[-5.4, 6.2, 5.6], [-8.2, 5.6, 7.6], [-12.4, 4.6, 10.4], [-16.2, 3.6, 14.8], [-17.2, 2.6, 20.6], [-15.4, 1.8, 26.0], [-11.6, 1.4, 28.4], [-8.6, 1.2, 26.6], [-8.8, 1.0, 23.8]];
export const ROCKS = [
  { at: [-15.6, -5.6, 5.4], r: [2.6, 2.1, 2.7] }, { at: [-19.4, -1.0, 10.4], r: [1.7, 1.5, 1.9] }, { at: [-14.8, 4.0, 33.4], r: [1.9, 1.3, 1.2] },
  { at: [20.4, -2.6, 9.8], r: [1.8, 1.5, 2.0] }, { at: [17.0, -6.4, 6.4], r: [1.9, 1.5, 1.6] }, { at: [2.6, -9.6, 1.5], r: [1.0, 0.9, 0.9] }, { at: [18.6, 3.4, 4.2], r: [1.1, 1.0, 1.0] },
];

function extra(S, kit) {
  const { body, head, R, jit } = kit; const lit = { m: 'light', glow: 0.6, s: 0.85, ao: 0 };
  for (const k of [1, -1]) decal(S, `eye trail ${k}`, head, { pts: [[2.7 * k, -3.2, -0.1], [3.4 * k, -2.0, 0.3], [3.8 * k, -0.6, 0.8]], w: (t) => 0.42 * (1 - t) + 0.03, seg: 7, ...lit, s: 0.95, place: headPlace, skin: only('head'), lift: 0.1 });
  // light in the antlers' tips
  for (const m of [1, -1]) for (const [i, [pts, W]] of [[[[5.1, -1.2, 6.2], [5.1, -1.3, 7.9], [4.75, -1.6, 9.6]], 0.4], [[[3.95, -1.75, 5.0], [3.75, -1.65, 6.2], [3.5, -1.45, 7.3]], 0.34], [[[5.5, -0.75, 5.5], [6.0, -0.6, 6.3], [6.4, -0.4, 7.2]], 0.24]].entries()) strand(S, `antler light ${m}${i}`, { pts: pts.map(([x, y, z]) => headPlace.p([x * m, y, z])), out: [m * 0.2, -1, 0.2], W, seg: 5, head: 0.1, full: 0.4, m: 'light', base: 0.7, tipS: 1, flank: 0.1, glow: () => 0.5, ao: 0, skin: only('head') });
  // lines all over the back, running off the spine
  for (const s of SIDES) {
    const k = side(s); const taper = (w) => (t) => w * (0.3 + 0.7 * Math.sin(Math.PI * clamp(0.1 + 0.8 * t)));
    [[[0.6, 5, 18.6], [1.8, 5, 19.0], [2.6, 5, 17.8], [3.8, 4, 17.6], [4.8, 2.4, 18.8]], [[0.6, 5, 17.0], [1.6, 5, 17.4], [2.4, 4.6, 16.2], [3.6, 3.8, 16.4]], [[0.6, 5, 20.0], [1.6, 5, 20.6], [2.0, 5, 22.0], [3.6, 5, 23.0], [5.4, 4, 22.6]]].forEach((p, i) => decal(S, `back line ${s}${i}`, body, { pts: p.map(([x, y, z]) => [k * x, y, z]), w: taper(0.24), seg: 12, ...lit, skin: bodyW }));
    const d = BJ.shoulder[s]; decal(S, `arm line ${s}`, body, { pts: [[k * 2.2, 0, 1.4], [k * 3.2, -0.6, -1.6], [k * 4.2, -2.2, -4.0], [k * 4.8, -2.0, -6.4]].map((v) => add(d, v)), w: taper(0.24), seg: 12, ...lit, skin: bodyW });
  }
  // the arrow's head on the nape, over the fur
  { const P = (x, y, z) => headPlace.p([x, y, z]); strand(S, 'nape arrow', { pts: [P(0.4, 6.0, -1.0), P(0.4, 6.35, -1.9), P(0.4, 6.9, -3.4), P(0.4, 7.2, -4.6)], out: [0, 1, 0.3], W: 2.3, seg: 6, head: 1, full: 0.02, m: 'light', base: 0.95, tipS: 0.75, flank: 0.12, thick: 0.12, soft: 0.4, glow: () => 0.6, ao: 0, skin: (p) => { const h = ss(23.0, 26.4, p[2]); return [['head', h], ['chest', 1 - h]]; } }); }
  // the topknot turned to cloud: billows of mist over a night full of stars
  const sky = (name, path, radii, skin, opt) => {
    stream(S, name, { path, radii, W: 1.5, R, skin, core: () => ({ m: 'sky', s: 0.3 }), ...opt,
      style: (u, c, a, i, r) => { const w = (i * 3 + r * 2) % 7; const k = 0.5 + 0.5 * Math.sin(a * 2 + u * 9); return { m: w === 5 ? 'rose' : 'sky', base: 0.26 + 0.2 * k, tipS: 0.5 + 0.48 * k, tone: jit(0.05), lift: 0.3 + 0.7 * R(), swirl: 1.1 + jit(0.15), flank: 0.16, thick: 0.4, soft: 0.6, W: 0.9 + 0.35 * R(), tip: [0.4 + jit(0.4), 0, 0.4 + jit(0.4)] }; } });
    // the end frays into curling wisps
    const e = spline(path, 0.9); const d0 = unit(sub(spline(path, 1), e));
    [[0, 0.9, 6.4, 0.95], [1.3, 0.2, 5.6, 0.8], [-1.4, -0.5, 5.4, 0.8], [0.4, -1.4, 4.6, 0.7], [-0.6, 0.4, 7.2, 0.6]].forEach(([dz, dy, L, W], i) => { const q = add(e, [0, dy, dz]); const v = unit(add(d0, [0, 0, dz * 0.18])); const n = [-v[2], 0, v[0]]; strand(S, `${name} wisp ${i}`, { pts: [add(q, mul(d0, -2.4)), q, add(add(q, mul(v, L * 0.5)), mul(n, 0.8)), add(add(q, mul(v, L * 0.85)), mul(n, 0.2 + dz * 0.3)), add(add(q, mul(v, L * 1.15)), mul(n, 1.1))], out: [0, dy >= 0 ? 1 : -1, 0.3], W: W * 1.25, seg: 7, full: 0.3, m: 'sky', base: 0.4, tipS: 1, thick: 0.6, flank: 0.2, skin: (p) => skin(p, 0.97) }); });
    for (let i = 0; i < (opt.stars ?? 12); i++) {
      const u = 0.08 + 0.82 * ((i * 0.618) % 1); const c = spline(path, u); const g = i * 2.1; const rr = spline(radii.map((x) => [x]), u)[0]; const front = i % 3 ? -1 : 1;
      const o = unit([0.6 * Math.sin(g), front, 0.75 * Math.cos(g)]); star(S, `${name} star ${i}`, add(c, mul(o, rr * 1.12 + 0.35)), o, 0.34 + 0.34 * R(), (p) => skin(p, u));
    }
  };
  const cl = (p, u) => { const a = ss(0.06, 0.34, u); const b = ss(0.42, 0.85, u); return [['head', 1 - a], ['hair1', a * (1 - b)], ['hair2', a * b]]; };
  sky('cloud', CLOUD, [1.5, 3.5, 4.3, 3.9, 3.0, 2.7, 0.8], cl, { rows: 6, per: 6, W: 1.7, flow: 0.42, stars: 13, from: 0.01, to: 0.66 });
  sky('tail', TAIL, [1.5, 3.0, 4.3, 5.0, 4.9, 3.6, 0.7], (p, u) => tailW(u), { rows: 6, per: 6, W: 1.7, flow: 0.44, stars: 13, to: 0.66 });
  // the fire on its left fist, up the forearm
  { const e = BJ.elbow.L; const w = BJ.wrist.L; const y = unit(sub(w, e)); blaze(S, R, { c: add(w, mul(y, 0.9)), y, k: 1, joint: 'flameL', count: 25, size: 1.25 }); }
  // the wave on its right
  stream(S, 'wave', { path: WAVE, radii: [0.15, 1.1, 2.1, 2.6, 2.3, 2.0, 1.4, 0.3], rows: 6, per: 5, flow: 0.46, W: 1.7, R, from: 0, to: 0.7, skin: (p, u) => { const b = ss(0.35, 0.75, u); return [['wave1', 1 - b], ['wave2', b]]; }, core: () => ({ m: 'water', s: 0.4 }),
    style: (u, c, a, i) => ({ m: 'water', base: (i % 3 === 0 ? 0.88 : i % 3 === 1 ? 0.55 : 0.32) + jit(0.06), tipS: i % 3 === 0 ? 1 : i % 3 === 1 ? 0.75 : 0.45, lift: 0.2, swirl: 0.6, flank: 0.14, thick: 0.28, soft: 0.6 }) });
  // a second, smaller curl at its heart, by the hand
  for (let i = 0; i < 5; i++) { const c = [-13.0, 1.4, 15.0]; const a0 = 200 + i * 24; wisp(S, `curl ${i}`, { pts: arc(c, [1, 0.1, 0], [0, 0.1, 1], { r0: 3.7 - i * 0.55, r1: 2.0 - i * 0.36, a0, a1: a0 - 300 }), out: [0, -1, 0.15], W: 0.72 - i * 0.05, m: 'water', base: i % 2 ? 0.4 : 0.75, tipS: i % 2 ? 0.7 : 1, thick: 0.8, seg: 12, skin: only('wave1') }); }
  // the ring of wind, open at the front, sweeping up behind its head
  const rc = [0.5, 8.0, 18.5]; const rx = [1, 0, 0]; const rz = [0, 0.05, 1];
  [[18.6, 18.0, 205, 50, 0, 1.0], [17.4, 16.6, 190, 96, 0.9, 0.55], [19.6, 18.8, 150, 20, -0.7, 0.6], [18.4, 16.4, 62, -14, 0.2, 0.8]].forEach(([r0, r1, a0, a1, d, W], i) => wisp(S, `ring ${i}`, { pts: arc(add(rc, [0, d, 0]), rx, rz, { r0, r1, a0, a1, n: 13 }), out: [0, -1, 0.1], W, m: 'wind', tone: 0.05, seg: 16, thick: 0.6, skin: only('ring') }));
  // boulders in the air, and the floor breaking up under its feet
  ROCKS.forEach((q, i) => rock(S, `rock ${i + 1}`, { at: q.at, r: q.r, R, m: 'rock', skin: only(`rock${i + 1}`) }));
  for (const s of SIDES) { const k = side(s); const an = BJ.ankle[s]; [[5.0, 1.6, 0.6, 2.0, 1.2], [5.8, -1.8, 0.5, 1.6, 0.9], [3.2, 4.0, 0.6, 1.8, 1.1], [6.6, 0.6, 1.2, 1.1, 1.5]].forEach(([x, y, z, r, h], i) => rock(S, `shard ${s}${i}`, { at: add([an[0], an[1], 0], [k * x, y, z]), r: [r, r * 0.8, h], R, m: 'rock', turn: (() => { const zz = unit([k * 0.45, 0.1, 1]); const xx = across([1, 0, 0], zz); return [xx, cross(zz, xx), zz]; })(), skin: only('root') })); }
}

/** A four-pointed star, facing `out`. */
function star(S, name, at, out, r, skin) {
  const n = unit(out); const y = across([0, 0, 1], n); const x = cross(y, n); const v = [{ p: add(at, mul(n, r * 0.25)), n, m: 'star', s: 1, glow: 1, ao: 0, skin: skin(at) }]; const T = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const q = i % 2 ? 0.26 : 1; v.push({ p: add(at, add(mul(x, Math.cos(a) * r * q), mul(y, Math.sin(a) * r * q))), n, m: 'star', s: 0.35, glow: 0.8, ao: 0, skin: skin(at) }); T.push(0, 1 + i, 1 + ((i + 1) % 8)); }
  if (dot(cross(sub(v[1].p, v[0].p), sub(v[2].p, v[0].p)), n) < 0) for (let i = 0; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
  mesh(S, name, v, T, { ghost: true });
}

export const model = make({
  ramps: RAMPS, marks: { m: 'light', glow: 0.75, shade: (t) => 1 - 0.2 * t }, tats: { m: 'light', glow: 0.55, s: 0.85 }, eyes: 'lightEye', torsoTris: 1350, hair: false, tail: false, tailPath: TAIL, mantle: 'full', thinFur: true,
  barkEdge: (i) => (i % 4 === 2 ? { m: 'ember', s: 0.5, glow: 0.3 } : null), extra,
});
export const J = model.J;
export const build = model.build;
export default model;

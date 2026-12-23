// The Foreman (Karn Emberlitt, Ash-Forge Master of Cinderhold): forty-eight, runs the hottest yard in the land and its gym, and knows
// the name of everyone who works there.
//
// Reads as: a door of a man with his fists on his hips; a bald head with a soot smudge, a copper-red beard combed into two prongs, each
// through a brass ring; bare arms with a forged-ring band; a scorched hide apron over a charcoal-blue shirt, an anvil on a copper
// buckle, tongs still hot at the tips.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, DEG, SIDES, across, add, cloth, cone, cross, dot, ell, field, flip, lerp3, mix, mul, only, onto, person, plan, rbox, rng, sg, spline, ss, sub, unit } from './_human.mjs';
import { az, bell, hoops, manEye, mix3, reach, slabs } from './_workmen.mjs';

export const P = plan({ wide: 1.5, hips: 1.24, limb: 1.4, head: 0.95, legs: 1.06, torso: 1.1, spread: 1.4, stance: 1.08, arms: 1.06 });
/** How far this body stands above the one the clothes were cut for. */
const U = P.hipZ - 16.88;
export const RAMPS = {
  ...BASE,
  skin: [[0, '#651f14'], [0.3, '#ab452b'], [0.55, '#d06a42'], [0.75, '#e4875a'], [1, '#f8b088']],
  nose: [[0, '#7e2416'], [0.35, '#ba452b'], [0.7, '#d2633e'], [1, '#e48c60']],
  hair: [[0, '#4a0f08'], [0.28, '#96260c'], [0.52, '#d2430f'], [0.76, '#f46c1e'], [1, '#ffb060']],
  iris: [[0, '#5a1c04'], [0.35, '#b8580a'], [0.7, '#ffa826'], [1, '#ffe48e']],
  shirt: [[0, '#101728'], [0.3, '#1f2e4c'], [0.55, '#324a72'], [0.8, '#53709c'], [1, '#93acca']],
  hide: [[0, '#2c120c'], [0.25, '#6e361c'], [0.5, '#bc6f36'], [0.75, '#e49a54'], [1, '#ffcb8a']],
  hide2: [[0, '#1c0f0e'], [0.3, '#472720'], [0.6, '#74432f'], [1, '#a86e4a']],
  glove: [[0, '#260f0c'], [0.3, '#562317'], [0.55, '#873a22'], [0.8, '#b45c36'], [1, '#e09464']],
  trouser: [[0, '#191318'], [0.3, '#322830'], [0.55, '#4e3f47'], [0.8, '#74606a'], [1, '#a89298']],
  boot: [[0, '#1c100f'], [0.3, '#422620'], [0.55, '#6a4030'], [0.8, '#966048'], [1, '#c89274']],
  copper: [[0, '#4a1a10'], [0.35, '#a4461e'], [0.65, '#e8823a'], [0.85, '#ffb76e'], [1, '#ffe6bc']],
  brass: [[0, '#4a2010'], [0.3, '#964c18'], [0.55, '#d8781e'], [0.78, '#f79c30'], [1, '#ffd488']],
  iron: [[0, '#1b1414'], [0.3, '#3a3030'], [0.55, '#62544f'], [0.8, '#a08e84'], [1, '#e8d6c6']],
  ember: [[0, '#b02808'], [0.4, '#ff5a10'], [0.75, '#ff9a30'], [1, '#ffd884']],
  linen: [[0, '#6a4a3a'], [0.3, '#b08e70'], [0.6, '#e8cda4'], [1, '#fff2d8']],
  soot: [[0, '#2c2426'], [0.45, '#5c4240'], [0.75, '#a4664c'], [1, '#e08a60']],
  tattoo: [[0, '#1a1c30'], [0.5, '#2c3458'], [1, '#4c5a84']],
  gem: [[0, '#7a1604'], [0.5, '#e8500c'], [0.8, '#ff8f24'], [1, '#ffd884']],
  gem2: [[0, '#4a3006'], [0.5, '#c88a10'], [0.8, '#ffc93c'], [1, '#fff2b4']],
};

export const BELT = 17.9 + U; export const HEM = 8.3 + 0.75 * U;
/** The two prongs of the beard: their middle line, head-local, o = 1 for their left. t 0..1 from the chin to the tip. */
const PRONG = [[1.15, -3.0, -4.7], [1.55, -4.35, -6.6], [2.15, -5.15, -8.3], [2.65, -5.35, -9.7], [2.9, -5.1, -11.2]];
export const RING = 0.66;
export const prong = (o, t) => { const p = spline(PRONG, t); return P.h([o * p[0], p[1], p[2]]); };

export function make({ ramps = {} } = {}) {
  const RM = { ...RAMPS, ...ramps }; const S = sculpture(RM); const T = person(S, P, RM); const { J, h, k } = P; const R = rng(31); const j = (a) => (R() * 2 - 1) * a;
  const slab = slabs(T); const hoop = hoops(slab); const root = only('root'); const trunk = T.near(['root', 'chest']);
  face(T, P, S, j);

  // ---- the shirt: sleeveless, over a barrel of a chest
  const BODY = [[14.6 + U, 4.9, 4.0, 0], [BELT, 5.2, 4.2, -0.15], [20.4 + U, 5.5, 4.6, -0.4], [23.2 + U, 5.55, 4.6, -0.25], [25.8 + U, 5.5, 4.15, 0.05], [27.6 + U, 4.6, 3.2, 0.3], [29.2 + U, 2.9, 2.6, 0.35]];
  const masses = [[bell(BODY), 0], ...SIDES.map((s) => [ell([2.35, 2.55, 2.6], [sg(s) * 4.7, 0.3, 26.65 + U]), 1.0]), [cone([-3.4, 0.4, 27.8 + U], [3.4, 0.4, 27.8 + U], 1.7), 1.0]];
  const lo = [-7.4, -5.8, 14.4 + U]; const hi = [7.4, 5.4, 30.6 + U];
  const neckCut = (x, y, z) => (1 - Math.hypot(x / 2.7, (y - 0.3) / 2.5, (z - 29.9 - U) / 1.5)) * 1.5;
  const hole = (z) => 5.4 - 0.15 * ss(27 + U, 24 + U, z) + 0.06 * (Math.max(z, 24 + U) - 27 - U) + 2 * ss(24.3 + U, 22.9 + U, z);
  const armCut = (x, z) => Math.abs(x) - hole(z);
  const sf0 = T.garment('shirt0', { lo, hi, h: 0.24, build: false, add: masses });
  const sf = T.garment('shirt', { lo, hi, h: 0.24, tris: 1150, m: 'shirt', add: masses, skin: T.near(['root', 'chest', 'neck']), crease: 1.1,
    folds: (x, y, z) => 0.08 * ss(24 + U, 19 + U, z) * Math.sin(z * 2.3 + Math.abs(x) * 1.1 + y) + 0.07 * Math.sin(Math.abs(x) * 2.2 - z * 1.3 + y * 0.7),
    cut: (x, y, z) => Math.max(BELT - 1.2 - z, neckCut(x, y, z), armCut(x, z)), paint: cloth('shirt', { s: 0.58, ridge: 0.5 }) });
  // seams of the armholes and the neck
  for (const s of SIDES) { const o = sg(s); const c = [o * 5.1, 0.25, 26.2 + U]; const pts = Array.from({ length: 23 }, (_, i) => { const a = ((i - 1) / 20) * Math.PI * 2; const e = [0, Math.cos(a), Math.sin(a)]; let p = c; for (let q = 0; q < 70; q++) { if (sf0.at(...p) > -0.03) break; p = add(p, mul(e, 0.08)); p = [o * (hole(Math.max(p[2], 24.3 + U)) - 0.03), p[1], p[2]]; if (p[2] < 24.05 + U) break; } return p; });
    S.sweep(`armhole ${s}`, { pts, seg: 22, sides: 5, caps: false, round: 1, ao: 0.35, skin: only('chest'), up: (t) => unit(sub(spline(pts, t), c)), width: () => 0.27, paint: ({ top }) => ({ m: 'shirt', s: 0.78 + 0.16 * top }) }); }
  T.garment('neck skin', { lo: [-4.6, -3.6, 25.6 + U], hi: [4.6, 3.6, 31.2 + U], h: 0.24, tris: 240, m: 'skin', skin: T.near(['chest', 'neck']), add: [[ell([3.9, 2.6, 2.6], [0, 0.1, 26.8 + U]), 0], [cone([0, 0.5, 27.6 + U], [0, 0.4, 30.6 + U], 2.75, 1.5), 1.2]], paint: (p, n, { cav }) => ({ m: 'skin', s: 0.8 - 0.6 * cav + 0.05 * n[2] }) });
  { const pts = Array.from({ length: 27 }, (_, i) => { const a = ((i - 1) / 24) * Math.PI * 2; const d = [Math.sin(a), -Math.cos(a)]; let p = null; for (let z = 30.4 + U; z > 26 + U; z -= 0.05) { const q = [d[0] * 2.62, 0.3 + d[1] * 2.45, z]; if (sf0.at(...q) < 0) { p = q; break; } } return p ?? [d[0] * 2.62, 0.3 + d[1] * 2.45, 28.4 + U]; });
    S.sweep('neckline', { pts, seg: 26, sides: 6, caps: false, round: 0.9, ao: 0.35, skin: T.near(['chest', 'neck']), up: [0, 0, 1], width: () => 0.32, paint: ({ top }) => ({ m: 'shirt', s: 0.72 + 0.18 * top }) }); }

  // ---- arms: bare and heavy, a forged-ring band round each
  const D = Object.fromEntries(SIDES.map((s) => [s, { up: unit(sub(J.elbow[s], J.shoulder[s])), fo: unit(sub(J.wrist[s], J.elbow[s])) }]));
  for (const s of SIDES) {
    const o = sg(s); const sh = J.shoulder[s]; const el = J.elbow[s]; const wr = J.wrist[s]; const on = (t, q = [0, 0, 0]) => add(lerp3(sh, el, t), q); const of = (t, q = [0, 0, 0]) => add(lerp3(el, wr, t), q);
    const box = { lo: [o > 0 ? 3 : -13.8, -3.4, 15 + U], hi: [o > 0 ? 13.8 : -3, 4.4, 30.6 + U] };
    const len = Math.hypot(...sub(el, sh)); const along = (x, y, z) => (x - sh[0]) * D[s].up[0] + (y - sh[1]) * D[s].up[1] + (z - sh[2]) * D[s].up[2];
    // the middle of the upper arm belongs to its own bone alone, so the band never tears
    const skin = (p) => { const a = along(...p); const c = ss(1.7, -1.9, a) * ss(7.4, 5.2, o * p[0]); const f = ss(-1.5, 1.5, a - len + 0.6 * dot(sub(p, el), D[s].fo)); return [['chest', c], [`arm${s}`, (1 - c) * (1 - f)], [`fore${s}`, (1 - c) * f]]; };
    const af = T.garment(`arm ${s}`, { ...box, h: 0.21, tris: 620, m: 'skin', ao: 0.45, crease: 0.8, skin,
      add: [[ell([2.3, 2.4, 2.45], add(sh, [o * 0.3, 0, -0.45])), 0], [cone(add(sh, [-o * 1.9, 0, -0.1]), on(0.3), 1.3, 1.65), 1.0], [ell([1.6, 1.55, 2.05], on(0.52, [o * 0.05, -0.7, 0])), 0.8], [ell([1.55, 1.5, 2.1], on(0.54, [o * 0.2, 0.8, 0.1])), 0.8], [cone(on(0.6), el, 1.45, 1.35), 0.7], [cone(el, wr, 1.35, 1.0), 0.5], [ell([1.55, 1.5, 1.9], of(0.24, [o * 0.15, 0.05, 0])), 0.7]],
      paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.76 - 0.9 * cav + 0.14 * (ridge - 0.3) + 0.1 * n[2] - 0.05 * n[1] - 0.12 * ss(1.2, 2.6, dot(sub(p, el), D[s].fo)) }) });
    // the band: a broad ring between two thin ones, broken on the outside by a small open ring, as orbs are cast
    const ink = (n, a, w, tris) => T.panel(`band ${s}${n}`, af, { ...box, lo: [box.lo[0], -3.4, 21 + U], hi: [box.hi[0], 4.4, 26.6 + U], h: 0.16, th: 0.1, tris, m: 'tattoo', skin, ao: 0.3, crease: 0.2, cut: (x, y, z) => Math.abs(along(x, y, z) - a) - w, paint: (p, n2, { cav }) => ({ m: 'tattoo', s: 0.55 - 0.4 * cav + 0.2 * n2[2] }) });
    ink('a', 3.0, 0.45, 180); ink('b', 3.9, 0.2, 130);
  }

  // ---- forge gauntlets: a thick glove, a flared cuff with a copper lip
  for (const s of SIDES) {
    const W = J.wrist[s]; const d = D[s].fo; const back = mul(d, -1); const fore = only(`fore${s}`); const hand = only(`hand${s}`);
    const leather = (base) => ({ n, face, w, a }) => ({ m: 'glove', s: face === 'in' ? 0.1 : face === 'rim' ? 0.8 : base + 0.2 * n[2] - 0.08 * n[1] + 0.1 * ss(0.6, 1, w) });
    hoop(`gauntlet ${s}`, W, back, { h0: -0.35, h1: 3.35, r0: 1.45, r1: 2.3, belly: -0.12, nu: 14, nv: 3, th: 0.3, skin: fore, paint: leather(0.52) });
    T.cuff(`gauntlet lip ${s}`, add(W, mul(back, 3.3)), d, 2.26, { w: 0.34, t: 0.26, m: 'copper', s: 0.66, n: 18, sides: 6, skin: fore });
    T.cuff(`gauntlet strap ${s}`, add(W, mul(back, 0.45)), d, 1.6, { w: 0.4, t: 0.24, m: 'copper', s: 0.56, n: 16, sides: 6, skin: fore });
    const f = across([0, -1, 0], back); const c = cross(back, f);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5; const q = add(mul(f, Math.cos(a)), mul(c, Math.sin(a))); T.ball(`gauntlet stud ${s}${i}`, add(add(W, mul(back, 2.45)), mul(q, 2.02)), 0.27, { m: 'copper', s: 0.66, out: q, flat: 0.55, seg: 6, rings: 3, skin: fore }); }
    T.hand(s, { size: 1.52, wristR: 0.86, tris: 540, curl: [0.82, 0.86, 0.88, 0.9], thumb: 0.75, m: 'glove', paint: (p, n, { cav, ridge }) => ({ m: 'glove', s: 0.62 - 0.75 * cav + 0.4 * (ridge - 0.3) + 0.12 * n[2] }) });
  }

  // ---- trousers and boots
  T.garment('trousers', { lo: [-6.9, -4.4, 5.8], hi: [6.9, 4.6, 19.4 + U], h: 0.27, tris: 620, m: 'trouser', crease: 1.1, skin: T.near(['root', 'leg*', 'shin*']),
    add: [[ell([4.5, 3.5, 2.4], [0, 0.1, 16.9 + U]), 0], [bell([[BELT - 2.4, 5.0, 4.0, 0], [BELT + 0.3, 5.1, 4.1, -0.1]]), 0.6], ...SIDES.map((s) => [cone(J.hip[s], add(J.knee[s], [0, 0, 0.4]), 2.6, 2.3), 0.9]), ...SIDES.map((s) => [ell([2.45, 2.35, 2.1], add(J.knee[s], [0, 0.15, -1.5])), 1.0])],
    folds: (x, y, z) => 0.17 * ss(12.5, 8.5, z) * Math.sin(z * 2.5 + Math.sin(Math.abs(x) * 1.6 + y) * 1.5), cut: (x, y, z) => 6.4 - z, paint: cloth('trouser', { s: 0.58, cav: 0.9 }) });
  for (const s of SIDES) {
    const b = T.boot(s, { top: 7.6, r: 2.35, r0: 1.95, toe: 1.4, wide: 1.45, len: 1.16, tris: 520, turn: 11, soleH: 0.85, soleOut: 0.26, heel: 0.4, folds: (x, y, z) => 0.09 * ss(1.9, 3.2, z) * ss(6.4, 4.8, z) * Math.sin(z * 3.2 + y * 0.8), paint: cloth('boot', { s: 0.56, ridge: 0.6 }) });
    const w = (q) => b.place.p(q); const ft = only(`foot${s}`); const sk = only(`shin${s}`);
    T.panel(`toe cap ${s}`, b.f, { lo: [-3.4, -5.6, 0], hi: [3.4, -1, 4.2], place: b.place, h: 0.19, th: 0.24, tris: 260, m: 'copper', skin: ft, cut: (x, y, z) => Math.max(y + 2.75 - 0.09 * x * x, 0.55 - z), paint: (p, n, { ridge }) => ({ m: 'copper', s: 0.52 + 0.3 * n[2] + 0.35 * (ridge - 0.3) }) });
    T.cuff(`boot cuff ${s}`, w([0, 0.1, 7.45]), [0, 0, 1], 2.45, { w: 0.55, t: 0.3, m: 'hide', s: 0.56, n: 18, sides: 6, skin: sk });
    for (const [i, z] of [[1, 5.0]]) { T.cuff(`boot strap ${s}${i}`, w([0, 0.05, z]), [0, i ? 0.05 : 0.3, 1], [2.1 + 0.08 * i, 2.2], { w: 0.44, t: 0.2, m: 'boot', s: 0.82, n: 16, sides: 5, skin: sk }); T.ball(`boot buckle ${s}${i}`, w([sg(s) * 1.2, -1.78 + 0.05 * i, z - 0.2 * (1 - i)]), 0.44, { m: 'copper', s: 0.62, out: [sg(s) * 0.55, -0.85, 0], flat: 0.45, seg: 4, rings: 3, skin: sk }); }
  }

  // ---- the apron: bib, skirt, straps. One hide, scorched at the hem
  const bibW = (z) => mix(4.75, 2.95, ss(18 + U, 26.4 + U, z) ** 0.8);
  const bibTop = 26.7 + U;
  const hideP = (p, n, { cav, ridge }) => ({ m: 'hide', s: 0.6 - 0.35 * cav + 0.35 * (ridge - 0.3) + 0.12 * n[2] + 0.05 * Math.sin(p[0] * 1.7 + p[2] * 0.9) });
  const bib = T.panel('bib', sf, { lo: [-6.6, -6.6, BELT - 0.6], hi: [6.6, 0.4, 27.6 + U], h: 0.22, th: 0.34, tris: 520, m: 'hide', skin: trunk, crease: 0.4, ao: 0.16, cut: (x, y, z) => Math.max(Math.abs(x) - bibW(z), z - bibTop + 0.05 * Math.abs(x), y + 0.3), paint: hideP });
  const front = (x, z, off = 0) => { for (let y = -5.7; y < 0.5; y += 0.03) if (sf.at(x, y, z) < 0.02) return add([x, y, z], mul(sf.grad(x, y, z, 0.4), off)); throw new Error(`no shirt at ${x}, ${z}`); };
  const bibEdge = (o) => Array.from({ length: 9 }, (_, i) => { const z = mix(18.6 + U, bibTop - 0.25, i / 8); return front(o * (bibW(z) - 0.12), z, 0.36); });
  for (const o of [1, -1]) T.strap(`bib edge ${o}`, null, bibEdge(o), { w: 0.24, t: 0.17, seg: 14, sides: 5, m: 'hide2', s: 0.66, skin: trunk, dense: 14 });
  T.strap('bib top', null, [-2.75, -1.4, 0, 1.4, 2.75].map((x) => front(x, bibTop - 0.3 - 0.05 * Math.abs(x), 0.38)), { w: 0.34, t: 0.18, seg: 12, sides: 5, m: 'hide2', s: 0.66, skin: trunk });
  // straps: over the shoulders, crossed on the back through a copper ring
  for (const o of [1, -1]) {
    T.strap(`strap front ${o}`, sf, [[o * 2.55, -4.3, 26.2 + U], [o * 2.9, -3.2, 27.7 + U], [o * 3.2, -1.2, 29 + U], [o * 3.25, 0.6, 29.2 + U]], { w: 0.56, t: 0.16, off: 0.18, seg: 12, m: 'hide2', s: 0.7, skin: trunk });
    T.strap(`strap back ${o}`, sf, [[o * 3.25, 0.4, 29.2 + U], [o * 3.0, 2.6, 28.0 + U], [o * 1.4, 4.4, 25.4 + U], [-o * 0.8, 4.8, 22.4 + U], [-o * 3.0, 4.2, 18.6 + U]], { w: 0.56, t: 0.16, off: o > 0 ? 0.18 : 0.3, seg: 18, m: 'hide2', s: 0.7, skin: trunk });
    T.ball(`strap stud ${o}`, front(o * 2.5, 26.15 + U, 0.62), 0.46, { m: 'copper', s: 0.62, flat: 0.45, seg: 8, rings: 4, skin: trunk });
  }
  { const q = onto(sf, [0, 5.2, 23.55 + U], [0, -1, 0], 0.5); T.cuff('strap ring', q, [0, 1, 0.1], 0.72, { w: 0.2, t: 0.24, m: 'copper', s: 0.66, n: 14, sides: 5, fwd: [0, 0, 1], skin: only('chest') }); }
  // the skirt
  const rad = (z) => [mix(5.85, 7.4, ss(18 + U, HEM, z)), mix(4.75, 6.1, ss(18 + U, HEM, z))];
  const hang = (a, z, off = 0) => { const [rx, ry] = rad(z); const q = a * DEG; const f = off + 0.32 * ss(17 + U, HEM, z) * Math.sin(a * 0.085 + 0.5); return [Math.sin(q) * (rx + f), -0.15 - Math.cos(q) * (ry + f), z]; };
  const ow = (p) => [p[0], p[1], 0];
  const skirtW = (p) => { const t = ss(17.4 + U, 12 + U, p[2]); const l = ss(-2.2, 2.2, p[0]); return [['root', 1 - t], ['apronL', t * l], ['apronR', t * (1 - l)]]; };
  const hemZ = (a) => HEM + 0.3 * Math.sin(a * 0.11 + 1) + 0.18 * Math.sin(a * 0.31) + 2.4 * ss(48, 82, Math.abs(a)) ** 2;
  const skirt = (u, v, off = 0) => { const a = mix(-82, 82, u); return hang(a, mix(BELT + 0.2, hemZ(a), v), off + 0.1); };
  slab('apron', { nu: 22, nv: 8, th: 0.36, ao: 0.4, out: ow, skin: skirtW, at: skirt,
    paint: ({ n, face, u, w: v, dir }) => { const burn = ss(0.72 + 0.09 * Math.sin(u * 23 + 1) + 0.05 * Math.sin(u * 51), 0.98, v); return face === 'in' ? { m: 'hide2', s: 0.28 } : { m: 'hide', s: (face === 'rim' ? (dir === 'hem' ? 0.22 : 0.8) : 0.57 + 0.1 * Math.sin(u * 17 + v * 2)) - 0.42 * burn + 0.06 * n[2] }; } });
  T.tube('apron seam', Array.from({ length: 21 }, (_, i) => skirt(mix(0.03, 0.97, i / 20), 0.93, 0.03)), { r: 0.08, thick: 0.05, seg: 30, sides: 4, m: 'hide', s: 0.85, up: [0, 0, 1], skin: skirtW, ao: 0.1 });
  for (const o of [1, -1]) T.tube(`apron side ${o}`, Array.from({ length: 7 }, (_, i) => skirt(0.5 + o * 0.465, 0.08 + 0.82 * i / 6, 0.03)), { r: 0.08, thick: 0.05, seg: 10, sides: 4, m: 'hide', s: 0.9, up: [0, -1, 0], skin: skirtW, ao: 0.1 });
  // where sparks went through: small black spots, two of them mended with a copper rivet
  for (const [i, [a, z, r]] of [[-14, 0.52, 0.34], [9, 0.74, 0.27], [-31, 0.72, 0.3], [26, 0.42, 0.22], [-4, 0.33, 0.2]].entries()) { const p = hang(a, mix(BELT, HEM, z), 0.14); T.ball(`spark ${i}`, p, r, { m: 'hide', s: 0.05, out: [Math.sin(a * DEG), -Math.cos(a * DEG), 0], flat: 0.22, seg: 7, rings: 3, skin: skirtW, ao: 0 }); }

  // ---- the belt, its buckle with an anvil
  const bf = T.garment('belt0', { build: false, lo: [-7.6, -6.8, BELT - 2.4], hi: [7.6, 6.4, BELT + 2.4], h: 0.24, add: [[bell([[BELT - 2.2, 5.9, 4.95, -0.15], [BELT + 2.2, 5.95, 5.0, -0.25]]), 0]] });
  T.ring('belt', bf, { z: BELT, w: 0.98, t: 0.24, off: 0.08, n: 32, m: 'boot', s: 0.62, sides: 7, skin: root });
  for (const o of [1, -1]) T.line(`belt line ${o}`, bf, T.ringPts(bf, { z: BELT + o * 0.66, n: 36 }), { w: 0.06, m: 'hide', s: 0.8, seg: 40, lift: 0.34, skin: root });
  const bk = onto(bf, [0, -6.6, BELT], [0, 1, 0], 0.42);
  T.ball('buckle', bk, 1.78, { m: 'copper', flat: 0.24, seg: 18, rings: 5, skin: root, ao: 0.2, paint: (c) => ({ m: 'copper', s: 0.44 + 0.2 * c[1] + 0.12 * c[0] }) });
  T.cuff('buckle rim', add(bk, [0, -0.12, 0]), [0, -1, 0], 1.75, { w: 0.24, t: 0.27, m: 'copper', s: 0.74, n: 24, sides: 6, fwd: [0, 0, 1], skin: root });
  { const A = add(bk, [-0.1, -0.5, 0.02]); const f = field(sub(A, [1.7, 0.7, 1.3]), add(A, [1.9, 0.7, 1.3]), 0.1); f.add(rbox([0.82, 0.24, 0.27], add(A, [0, 0, 0.45]), 0.08), 0).add(cone(add(A, [0.7, 0, 0.45]), add(A, [1.38, 0, 0.62]), 0.25, 0.07), 0.12).add(rbox([0.36, 0.2, 0.4], add(A, [0, 0, 0]), 0.08), 0.16).add(rbox([0.72, 0.24, 0.2], add(A, [0, 0, -0.55]), 0.08), 0.12);
    S.surface('anvil', f, { tris: 260, skin: root, ao: 0.3, crease: 0.4, paint: (p, n, { ridge, cav }) => ({ m: 'iron', s: 0.4 + 0.55 * (ridge - 0.3) - 0.4 * cav + 0.3 * n[2] }) }); }

  // ---- on the belt: tongs, two orbs, a folded cloth; the apron strings tied behind
  const out = (a) => [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; const on = (a, z, off) => T.ringPts(bf, { z, from: a, to: a + 1, n: 1, off })[0];
  { const a = 40; const sk = only('tongs'); const o = out(a); const X = unit(cross([0, 0, 1], o)); const at = (x, z, y = 0) => add(TONGS, add(mul(X, x), add(mul(o, y), [0, 0, z])));
    for (const q of [1, -1]) {
      T.tube(`tong ${q}`, [at(q * 0.62, 1.2), at(q * 0.6, -0.8), at(q * 0.42, -2.8), at(0, -4.2, q * 0.12), at(-q * 0.62, -5.1), at(-q * 0.7, -6.0), at(-q * 0.16, -6.9)], { r: (t) => 0.23 + 0.06 * ss(0.5, 0.8, t), seg: 16, sides: 6, m: 'iron', s: 0.56, up: o, skin: sk });
      T.ball(`tong tip ${q}`, at(-q * 0.2, -6.85), 0.36, { m: 'ember', s: 0.5, glow: 0.75, seg: 7, rings: 5, skin: sk, ao: 0 });
    }
    T.ball('tong pivot', at(0, -4.2, 0.3), 0.4, { m: 'copper', out: o, flat: 0.6, seg: 8, rings: 4, skin: sk });
    T.strap('tong loop', null, [at(-1.1, -0.1, -0.2), at(-0.75, -0.1, 0.36), at(0, -0.1, 0.44), at(0.75, -0.1, 0.36), at(1.1, -0.1, -0.2)], { w: 0.42, t: 0.14, seg: 10, sides: 5, m: 'boot', s: 0.72, skin: root }); }
  for (const [i, a] of [-26, -46].entries()) T.orb(`orb${i}`, on(a, BELT - 1.75, 0.42), 1.2, { out: unit(add(out(a), [0, 0, 0.08])), gem: i ? 'gem2' : 'gem', metal: i ? 'iron' : 'copper', glow: 0.18, skin: root });
  { const sk = (p) => { const t = ss(BELT - 0.8, BELT - 4, p[2]); return [['root', 1 - t], ['cloth', t]]; };
    for (const [i, [a0, a1, z1, off]] of [[-88, -66, 11.4 + U, 0.42], [-80, -58, 13.0 + U, 0.75]].entries()) slab(`cloth ${i}`, { nu: 5, nv: 6, th: 0.2, out: ow, skin: sk, ao: 0.35, at: (u, v) => { const a = mix(a0, a1, u); const z = mix(BELT + 1.35, z1 + 0.5 * u, v); return hang(a, z, off + 0.45 * Math.sin(Math.PI * Math.min(1, v * 4)) + 0.2 * v * Math.sin(u * 8 + i * 2)); },
      paint: ({ face, u, w: v, n }) => ({ m: v > 0.74 && v < 0.9 ? 'shirt' : 'linen', s: face === 'in' ? 0.35 : face === 'rim' ? 0.85 : 0.64 + 0.12 * Math.sin(u * 8 + i * 2) + 0.08 * n[2] }) }); }
  { const kn = on(180, BELT, 0.6); T.ball('apron knot', kn, 0.7, { m: 'hide2', s: 0.66, out: [0, 1, 0], flat: 0.7, seg: 8, rings: 5, skin: root });
    for (const q of [1, -1]) { T.tube(`apron bow ${q}`, [kn, add(kn, [q * 1.1, 0.35, 0.7]), add(kn, [q * 2.1, 0.1, 0.15]), add(kn, [q * 1.2, 0.3, -0.5]), kn], { r: 0.26, thick: 0.13, seg: 12, sides: 5, m: 'hide2', s: 0.72, up: [0, 1, 0], skin: root }); T.tube(`apron end ${q}`, [kn, add(kn, [q * 0.5, 0.4, -1.6]), add(kn, [q * 0.9, 0.2, -3.6 - q * 0.4])], { r: 0.27, thick: 0.12, seg: 7, sides: 5, m: 'hide2', s: 0.7, up: [0, 1, 0], skin: root }); } }
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}
export const build = () => make();
/** Where the tongs hang (the rig's joint). */
export const TONGS = add([Math.sin(40 * DEG) * 6.75, -0.2 - Math.cos(40 * DEG) * 5.75, 0], [0, 0, BELT - 0.4]);

// ---- the face: fierce amber eyes under thick red brows, a broad nose, a booming grin in the middle of a forked beard --------------------------------
function face(T, P, S, j) {
  const { h, k } = P; const at = (x, z, l = 0) => { for (let c = 1; c > 0.4; c -= 0.08) try { const q = T.faceAt(x * c, z, l); return { p: add(mul(sub(q.p, P.C), 1 / k), [x * (1 - c), 0, 0]), n: q.n }; } catch { /* past the edge of the face */ } throw new Error(`no face at ${x}, ${z}`); };
  const lk = (n, path, o = {}) => T.lock(n, { path, seg: 8, sides: 5, tone: j(0.05), base: 0.42, end: 0.76, shine: 0.16, ring: 0.4, groove: 0.2, ao: 0.42, ...o });
  const hd = only('head');
  T.head({ jaw: 1.2, chin: 1.1, cheek: 1.16, nose: 1.1, noseW: 1.4, blush: 0.95, brow: 0.7, neckR: 1.95, tris: 1850 });
  const N = field(h([-1.8, -6.4, -3]), h([1.8, -3, 0.8]), 0.12 * k);
  N.add(T.hc([0, -3.85, 0.05], [0, -4.5, -0.75], 0.36, 0.42), 0).add(T.hc([0, -4.5, -0.75], [0, -4.8, -1.35], 0.42, 0.52), 0.25).add(T.he([0.8, 0.62, 0.55], [0, -4.88, -1.42]), 0.4).add([T.he([0.46, 0.46, 0.36], [0.66, -4.5, -1.56]), T.he([0.46, 0.46, 0.36], [-0.66, -4.5, -1.56])], 0.3);
  S.surface('nose', N, { tris: 260, skin: hd, ao: 0.15, crease: 0.5, paint: (p, n, { cav }) => { const q = mul(sub(p, P.C), 1 / k); const d = Math.hypot(q[0] / 1.05, (q[1] + 5.2) / 1.0, (q[2] + 1.55) / 0.8); return { m: 'nose', s: 0.6 + 0.4 * ss(0.3, 1.3, d) - 0.4 * cav + 0.14 * n[2] }; } });
  for (const s of SIDES) {
    const o = sg(s);
    manEye(T, k, s, { W: 1.06, up: 0.9, down: 0.72, tilt: 0.1, Z: -0.3 });
    for (const [i, [z0, z1, x1]] of [[0.05, 0.3, 3.55], [-0.3, -0.38, 3.62]].entries()) T.strip(`crow ${s}${i}`, { joint: 'head', lift: 0.05 * k, m: 'skin', s: 0.4, n: 5, edge: (t) => { const x = mix(3.22, x1, t); const z = mix(z0, z1, t); const w = 0.055 * Math.sin(Math.PI * mix(0.12, 1, t)) + 0.004; return [[o * x, z - w], [o * x, z + w]]; } });
    // thick brows, low at the nose and swept up: fierce, until he laughs
    const up = s === 'L' ? 0.22 : 0; const bp = [[0.55, 1.4 + up, 0.3], [1.2, 1.62 + up, 0.42], [2.1, 1.8 + up, 0.44], [2.95, 1.62 + up, 0.4], [3.5, 1.16 + up, 0.5]].map(([x, z, l]) => at(o * x, z, l));
    S.sweep(`brow ${s}`, { pts: bp.map((q) => h(q.p)), seg: 14, sides: 9, up: (t) => spline(bp.map((q) => q.n), t), round: 0.8, whole: true, occludes: false, ao: 0.15, skin: only(`brow${s}`), width: (t) => k * 0.58 * (0.75 + 0.4 * ss(0, 0.3, t)) * (1 - ss(0.5, 1.02, t) ** 1.4 * 1.08), thick: (t) => k * 0.44 * (1 - 0.7 * ss(0.5, 1, t)),
      bump: (t, a) => 0.12 * Math.sin(a * 4 + t * 9), paint: ({ t, a, top }) => ({ m: 'hair', s: 0.34 + 0.18 * top + 0.12 * Math.sin(a * 4 + t * 9) + 0.2 * ss(0.4, 1, t) }) });
    for (const [i, [x, z, dx, dz]] of [[0.95, 1.5, 1.0, 0.36], [1.95, 1.84, 1.2, 0.18]].entries()) lk(`browlock ${s}${i}`, [at(o * x, z + up - 0.1, 0.38), at(o * (x + dx * 0.5), z + up + dz * 0.6, 0.6), { p: add(at(o * (x + dx), z + up + dz, 0.55).p, [0, -0.08, 0.05]) }], { W: 0.38, T: 0.6, seg: 5, skin: only(`brow${s}`) });
  }
  // two lines across the brow, and the smudge where he wiped it with a black glove
  for (const [i, [z, w]] of [[2.65, 1.5], [3.15, 1.0]].entries()) T.strip(`frown ${i}`, { joint: 'head', lift: 0.03 * k, m: 'skin', s: 0.5, n: 8, edge: (t) => { const x = mix(-w, w, t) + 0.2; const q = 0.05 * Math.sin(Math.PI * t) + 0.004; const y = z + 0.1 * Math.cos(x * 1.5); return [[x, y - q], [x, y + q]]; } });
  // dark in the middle, gone into the skin at the edge; two finger marks run out of it
  const smudge = (n, cx, cz, a, l, w, deep) => { const c = Math.cos(a * DEG); const q = Math.sin(a * DEG); T.fan(`soot ${n}`, { cx, cz, n: 20, rings: 4, R: 2, lift: (0.03 + 0.02 * (n % 2 ? 0 : 1)) * k, joint: 'head', inside: (x, z) => { const u = ((x - cx) * c + (z - cz) * q) / l; const v = (-(x - cx) * q + (z - cz) * c) / w; return Math.hypot(u, v) < 1 + 0.12 * Math.sin(Math.atan2(v, u) * 5 + n); }, paint: (r) => ({ m: 'soot', s: mix(deep, 1, r ** 1.6) }) }); };
  smudge(1, -1.9, 3.05, 38, 1.35, 0.72, 0.3); smudge(2, -0.35, 3.75, 34, 0.55, 0.22, 0.6); smudge(3, 2.75, -1.45, 32, 0.75, 0.3, 0.4);
  T.cuff('earring', h([4.2, 0.0, -1.95]), [1, 0.25, 0], 0.5, { w: 0.15, t: 0.15, m: 'copper', s: 0.7, n: 12, sides: 5, skin: hd });
  // the grin
  const G = { w: 1.42, z: -2.82, curve: 0.42, skew: 0.06, open: 0.95 }; const g0 = (x) => G.z + G.curve * (x / G.w) ** 2 + G.skew * (x / G.w); const g1 = (x) => g0(x) - G.open * Math.max(0, 1 - Math.abs(x / G.w) ** 2.2) ** 0.7;
  T.mouth({ kind: 'grin', ...G, th: 0.09, lower: false });
  T.strip('teeth full', { joint: 'mouth', lift: 0.095 * k, m: 'teeth', s: 0.9, n: 14, edge: (t) => { const x = mix(-G.w * 0.9, G.w * 0.9, t); return [[x, Math.max(g1(x) + 0.05, g0(x) - 0.48 * G.open)], [x, g0(x) - 0.02]]; } });
  T.strip('lip low', { joint: 'mouth', lift: 0.06 * k, m: 'lip', s: 0.78, n: 14, puff: 0.09, edge: (t) => { const x = mix(-G.w * 0.92, G.w * 0.92, t); const q = Math.sin(Math.PI * t); return [[x, g1(x) - 0.25 * q - 0.02], [x, g1(x) + 0.03]]; } });

  // the beard: one mass from ear to ear, then locks that part under the chin into two prongs
  const he = T.he; const both = (q) => [q, flip(q)];
  const B = field(h([-6, -6.6, -8]), h([6, 3, 1.4]), 0.19 * k);
  B.add(both(T.hc([3.85, -0.5, -0.3], [3.35, -1.9, -2.9], 0.4, 0.92)), 0).add(both(T.hc([3.2, -1.9, -2.9], [1.5, -3.1, -4.4], 0.98, 1.2)), 0.8).add(he([2.9, 2.1, 1.35], [0, -2.1, -4.75]), 1.1);
  B.sub(he([1.62, 2.2, 0.95], [0, -4.7, -3.1]), 0.45);
  const on = (a, z, l) => { const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; const q = add(reach(B, h([d[0] * 7.2, -1.2 + d[1] * 5.7, z]), mul(d, -1)), mul(d, l * k)); return { p: mul(sub(q, P.C), 1 / k), n: B.grad(...q, 0.6) }; };
  S.surface('beard', B, { tris: 460, skin: hd, ao: 0.3, paint: (p, n, { cav }) => ({ m: 'hair', s: 0.26 - 0.3 * cav + 0.1 * n[2] }) });
  const loc = (p) => mul(sub(p, P.C), 1 / k);
  for (const s of SIDES) {
    const o = sg(s); const wt = (t) => { const a = ss(0.08, 0.4, t); const b = ss(0.52, 0.8, t); return [['head', 1 - a], [`beard${s}1`, a * (1 - b)], [`beard${s}2`, a * b]]; };
    const top = prong(o, 0)[2]; const low = prong(o, 1)[2]; const tOf = (z) => { let a = 0; let b = 1; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (prong(o, m)[2] > z) a = m; else b = m; } return a; };
    const bw = (p) => (p[2] > top ? [['head', 1]] : p[2] < low ? wt(1) : wt(tOf(p[2])));
    const ringAt = (t, phi, r) => { const c = prong(o, t); const d = unit(sub(prong(o, Math.min(1, t + 0.04)), prong(o, Math.max(0, t - 0.04)))); const f = across([0, -1, 0], d); const x = across([o, 0, 0], d); const n = add(mul(f, Math.cos(phi)), mul(x, Math.sin(phi))); return { p: loc(add(c, mul(n, r))), n }; };
    const RR = (t) => mix(1.5, 0.62, ss(0, RING, t)) + 0.3 * Math.sin(Math.PI * Math.min(1, t / RING));
    S.sweep(`prong ${s}`, { pts: Array.from({ length: 9 }, (_, i) => prong(o, i / 8 * 0.94)), seg: 12, sides: 8, up: [0, -1, 0], ao: 0.3, skin: bw, width: (t) => (t < 0.7 ? RR(t * 0.94) * 0.86 : 0.6 * (1 - ss(0.72, 1, t)) + 0.05), paint: ({ top: u }) => ({ m: 'hair', s: 0.24 + 0.12 * u }) });
    // the combed locks, from the jaw into the ring
    const L = [[16, -4.15, -0.55, 0.78], [34, -3.95, 0.15, 0.85], [54, -3.3, 0.85, 0.88], [72, -2.4, 1.55, 0.85], [10, -4.75, -1.35, 0.7], [90, -2.9, 2.4, 0.8]];
    L.forEach(([a, z, phi, W], i) => lk(`comb ${s}${i}`, [on(a * o, z, 0.0), on(a * o * 0.98, z - 0.75, 0.3), ringAt(0.24, phi, RR(0.24) + 0.05), ringAt(0.45, phi, RR(0.45) + 0.02), ringAt(RING + 0.01, phi, 0.42)], { W, T: 0.45, seg: 11, full: 0.45, tip: 3.2, root: 0.55, base: 0.34, end: 0.78, tone: [0.08, -0.06, 0.05, -0.04, -0.12, -0.1][i] + j(0.03), skin: bw, shine: 0.22 }));
    // below the ring: a tuft like a paint brush
    for (let i = 0; i < 6; i++) { const phi = i * (Math.PI / 3) + 0.3; const e = i % 2 ? 0.98 : 0.9; lk(`tuft ${s}${i}`, [ringAt(RING, phi, 0.3), ringAt(mix(RING, 1, 0.45), phi, 0.68), ringAt(e, phi, 0.42), { p: add(loc(prong(o, 1)), [o * 0.25 * Math.sin(phi), -0.15 * Math.cos(phi), -0.5 - 0.35 * (i % 3)]), n: ringAt(1, phi, 0.4).n }], { W: 0.62, T: 0.55, seg: 8, full: 0.42, tip: 2.2, base: 0.4, end: 0.92, skin: bw }); }
    const c = prong(o, RING); const d = sub(prong(o, RING + 0.04), prong(o, RING - 0.04)); const rw = wt(RING);
    T.cuff(`beard ring ${s}`, c, d, 0.86, { w: 0.5, t: 0.24, m: 'brass', s: 0.62, n: 16, sides: 7, skin: () => rw }); T.cuff(`beard ring lip ${s}`, add(c, mul(unit(d), -0.42)), d, 0.92, { w: 0.14, t: 0.24, m: 'brass', s: 0.8, n: 16, sides: 5, skin: () => rw });
    // cheeks and sideburns, laid back towards the ear
    for (const [i, [a, z, l, W]] of [[60, -1.75, 2.6, 0.8], [76, -0.9, 2.9, 0.82], [92, 0.25, 3.2, 0.72]].entries()) lk(`cheek ${s}${i}`, [on(a * o, z, -0.05), on(a * o, z - l * 0.35, 0.28), on(a * o * 0.97, z - l * 0.7, 0.4), on(a * o * 0.93, z - l, 0.5)], { W, T: 0.42, base: 0.34, end: 0.68, tone: -0.02 + j(0.05) });
    lk(`lip ${s}`, [at(o * 0.12, -4.2, 0.12), { p: [o * 0.4, -4.35, -4.7] , n: [0, -1, 0] }, { p: [o * 0.75, -4.6, -5.6], n: [0, -1, 0] }], { W: 0.55, T: 0.6, seg: 6, tone: 0.06 });
    // the moustache: two fat locks a side, the ends turned up
    lk(`moustache ${s}0`, [at(o * 0.02, -2.12, 0.34), at(o * 0.8, -2.2, 0.68), at(o * 1.8, -2.5, 0.72), { p: add(at(o * 2.7, -2.75, 0.78).p, [o * 0.15, -0.1, 0]) }, { p: add(at(o * 3.1, -2.3, 0.8).p, [o * 0.75, -0.15, 0.3]) }], { W: 0.68, T: 0.66, seg: 12, sides: 7, base: 0.4, end: 0.78, full: 0.36, tip: 2.2, root: 0.55, tone: 0.06, groove: 0.1 });
    lk(`moustache ${s}1`, [at(o * 0.2, -1.92, 0.36), at(o * 1.05, -1.95, 0.74), at(o * 2.0, -2.1, 0.76), { p: add(at(o * 2.85, -2.1, 0.8).p, [o * 0.35, -0.12, 0.1]) }], { W: 0.46, T: 0.7, seg: 8, base: 0.5, end: 0.88, full: 0.4, tone: 0.08 });
  }
}

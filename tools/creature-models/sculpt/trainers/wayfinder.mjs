// The Wayfinder (Mirevale's woods): nineteen, draws the paths that the thinning took off every map, and plants what grows back along them.
//
// Reads as: one heavy black-brown side braid over her left shoulder with a leaf-green ribbon, a sleeveless hooded tunic in moss with a cream
// hem and side slits, berry-red rolled sleeves, a map tube slung across her back, a compass on a cord, honey boots with berry laces.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, SKIN, SIDES, add, cloth, cone, ell, mix, mul, only, person, plan, rbox, rng, sg, spline, ss, sub, unit } from './_human.mjs';
import { road } from './_road.mjs';

export const P = plan({ wide: 0.93, hips: 1.0, head: 1.07, limb: 0.94, legs: 1.04 });
const { J } = P;
export const RAMPS = {
  ...BASE, skin: SKIN.tan,
  hair: [[0, '#150a0c'], [0.25, '#2c1716'], [0.5, '#4a2a22'], [0.75, '#744634'], [1, '#b47a54']],
  iris: [[0, '#1c2c08'], [0.35, '#4f6e14'], [0.7, '#a8b03a'], [1, '#f2e08a']],
  lip: [[0, '#5a1f1c'], [0.5, '#a8443a'], [1, '#d97662']],
  moss: [[0, '#241f0a'], [0.28, '#4a4410'], [0.55, '#766c16'], [0.8, '#a69a2c'], [1, '#dacb74']],
  cream: [[0, '#6a4c3e'], [0.28, '#a98a6c'], [0.55, '#dcc198'], [0.8, '#f6e3bd'], [1, '#fff3d8']],
  berry: [[0, '#430a22'], [0.28, '#801438'], [0.55, '#b3264e'], [0.8, '#d95272'], [1, '#f79aa4']],
  tights: [[0, '#1c1220'], [0.35, '#352538'], [0.65, '#544058'], [1, '#8d768c']],
  honey: [[0, '#4a2412'], [0.3, '#8c4a1c'], [0.55, '#c47a30'], [0.8, '#e6a656'], [1, '#ffd79a']],
  ribbon: [[0, '#255010'], [0.4, '#4f9a1c'], [0.75, '#96d23c'], [1, '#dcf490']],
  paper: [[0, '#7a5638'], [0.4, '#cfa872'], [0.75, '#f7dfae'], [1, '#fff4d6']],
  copper: [[0, '#4a1f16'], [0.4, '#a4532c'], [0.7, '#db8c4e'], [1, '#ffd3a0']],
  gem: [[0, '#1d5a14'], [0.5, '#5cb82e'], [0.8, '#a8ea62'], [1, '#f0ffd0']],
  gem2: [[0, '#6e0e2c'], [0.5, '#d83a5c'], [0.8, '#ff8a96'], [1, '#ffe6e0']],
  petal: [[0, '#a8821c'], [0.5, '#ffc844'], [1, '#fff0b0']],
};
/** The line of the braid, and where it turns (pivots in the rig). */
export const BRAID = [[2.9, 3.1, 34.2], [4.35, 2.3, 32.7], [4.85, 0.1, 31.0], [4.2, -2.5, 28.6], [3.4, -3.75, 25.2], [3.2, -3.75, 21.4]];
export const TUBE = { a: [2.7, 4.5, 18.6], b: [-4.3, 4.2, 30.6] };

export function make({ ramps = {} } = {}) {
  const R0 = { ...RAMPS, ...ramps }; const S = sculpture(R0); const T = person(S, P, R0); const G = road(S, T); const K = T.M; const R = rng(41); const j = (a) => (R() * 2 - 1) * a;
  const H = P.hipZ; const root = only('root'); const chest = only('chest');

  // ---- face: a level look, a small closed smile
  T.head({ jaw: 0.84, chin: 0.9, cheek: 0.94, nose: 0.9, blush: 0.6, neckR: 0.98, tris: 2100 });
  for (const s of SIDES) { T.eye(s, { w: 1.13, h: 1.36, shut: true, lash: 0.28, wing: 0.34, tilt: 0.13, lid: 0.06, irisR: [0.82, 1.08] }); T.brow(s, { z: 1.74, tilt: 0.05, arch: 0.3, w: 0.2, tone: 0.3, from: 0.85, to: 2.95 }); }
  T.fan('mouth fill', { cx: 0, cz: -2.78, n: 16, rings: 1, lift: 0.045 * P.k, joint: 'mouth', inside: (x, z) => Math.abs(x) < 0.46 && z < -2.6 + 0.3 * x * x && z > -2.6 - 0.28 * Math.sqrt(Math.max(0, 1 - (x / 0.46) ** 2)), paint: () => ({ m: 'lip', s: 0.66 }) });
  T.mouth({ w: 0.82, z: -2.62, curve: 0.3, skew: 0.02, th: 0.08, lower: false });
  for (const s of SIDES) T.ball(`stud ${s}`, P.h([sg(s) * 4.25, -0.05, -1.75]), 0.26, { m: 'brass', s: 0.7, out: [sg(s), 0, 0], skin: only('head'), seg: 6, rings: 4 });

  // ---- hair: parted right of the middle and combed round to the braid behind her left ear
  T.scalp({ th: 0.3, front: 2.7, temple: 0.5, nape: -3.5, tris: 320, s: 0.36 });
  const L = (n, path, o = {}) => T.lock(`hair ${n}`, { path: Array.from({ length: 9 }, (_, i) => spline(path, i / 8)), tone: j(0.04), T: 0.3, seg: 13, full: 0.4, tip: 2.6, root: 0.7, base: 0.34, end: 0.56, shine: 0.34, ...o });
  // right of the parting: over the crown, past the right ear, round the nape, every strand bending in to the braid
  const ROOT = [130, -34];
  G.mane('mane', { from: 297, to: 72, root: ROOT, strands: 17, nu: 96, nv: 18, tris: 1700, skin: only('head'), m: 'hair' });
  L('ear R', [[-24, 68, 0.35], [-48, 50, 0.65], [-68, 27, 0.6], [-83, 5, 0.6], [-104, -16, 0.65], [-136, -33, 0.75], [-172, -42, 0.6]], { W: 1.45, tone: 0.06 });
  // left of it: down and back over the left ear
  L('ear L', [[4, 68, 0.4], [38, 54, 0.8], [66, 32, 0.85], [86, 8, 0.85], [108, -14, 1.0], [126, -30, 1.3]], { W: 1.25, tone: 0.06 });
  // the fringe: a loose sweep to her left, a short one to the right, a strand before each ear
  const F = (n, path, o) => T.lock(`fringe ${n}`, { path, tone: 0.05 + j(0.03), T: 0.38, seg: 13, full: 0.42, tip: 2.1, root: 0.55, ...o });
  F('a', [[-14, 76, 0.4], [4, 57, 1.3], [24, 37, 1.35], [44, 19, 0.95], [61, 0, 0.6]], { W: 1.45 });
  F('b', [[-18, 74, 0.4], [-10, 52, 1.45], [6, 33, 1.5], [26, 17, 1.0]], { W: 1.3 });
  F('c', [[-18, 74, 0.4], [-28, 54, 1.0], [-42, 35, 0.85], [-57, 15, 0.62], [-68, -2, 0.42]], { W: 1.35 });
  F('d', [[-18, 72, 0.35], [-19, 51, 1.3], [-23, 34, 1.35], [-37, 18, 0.9]], { W: 1.0 });
  F('strand L', [[42, 40, 0.5], [60, 18, 0.72], [68, -6, 0.66], [65, -28, 0.75], [55, -46, 1.35]], { W: 0.66 });
  F('strand R', [[-44, 38, 0.5], [-60, 16, 0.6], [-69, -8, 0.6], [-66, -30, 0.75], [-54, -48, 1.4]], { W: 0.62 });

  // the braid: from behind the ear over the shoulder to the ribs, tied with a ribbon
  const braidW = (p) => { const a = ss(33, 30.4, p[2]); const b = ss(27.6, 24.6, p[2]); return [['head', 1 - a], ['braid1', a * (1 - b)], ['braid2', a * b]]; };
  G.plait('braid', BRAID, { w: (t) => mix(1.4, 0.96, ss(0.1, 1, t)), n: 10, front: (t) => unit([mix(0.9, 0.25, ss(0, 0.6, t)), mix(-0.2, -1, ss(0, 0.6, t)), mix(0.5, 0.1, t)]), skin: braidW, tris: 1500, s: 0.56 });
  const b2 = only('braid2'); const end = BRAID[5]; const dn = unit([0, 0.05, -1]); const loc = (p) => ({ p: mul(sub(p, P.C), 1 / P.k), n: [0.2, -1, 0.1] });
  for (const i of [0, 1]) T.cuff(`ribbon ${i}`, add(end, [0, 0, 0.1 - i * 0.5]), dn, 0.92, { w: 0.3, t: 0.24, m: 'ribbon', s: 0.62, n: 12, sides: 5, skin: b2 });
  for (const [i, [dx, dz, w]] of [[-0.75, -2.5, 0.62], [0.1, -3.3, 0.8], [0.8, -2.6, 0.6]].entries()) T.lock(`braid end${i}`, { path: [loc(add(end, [dx * 0.3, 0, -0.3])), loc(add(end, [dx * 1.1, -0.2, -1.4])), loc(add(end, [dx * 1.05 + 0.2, 0.1, dz])) ], W: w, T: 0.75, seg: 6, skin: b2, full: 0.45, base: 0.4, end: 0.6 });
  // the bow: two loops and two tails
  const bow = add(end, [0.1, -1.0, -0.15]); T.ball('bow knot', bow, 0.42, { m: 'ribbon', s: 0.55, skin: b2, seg: 7, rings: 4 });
  for (const o of [1, -1]) { T.cuff(`bow loop${o}`, add(bow, [o * 0.95, -0.05, 0.28]), unit([-o * 0.35, 0.3, 1]), [0.85, 0.32], { w: 0.44, t: 0.12, m: 'ribbon', s: 0.7, n: 12, sides: 5, skin: b2 });
    S.sweep(`bow tail${o}`, { pts: [bow, add(bow, [o * 0.5, -0.25, -1.0]), add(bow, [o * (0.95), 0.0, -2.3])], seg: 6, sides: 5, up: [0, -1, 0.1], round: 0.5, ao: 0.3, skin: b2, width: (t) => mix(0.3, 0.52, t), thick: 0.1, paint: ({ side }) => ({ m: 'ribbon', s: 0.66 + 0.1 * side }) }); }

  // ---- the berry shirt: a standing collar and rolled sleeves
  T.garment('shirt', { lo: [-4.6, -3.4, H + 5], hi: [4.6, 3.4, 32], tris: 420, m: 'berry', skin: T.near(['chest', 'neck', 'arm*']),
    add: [[ell([2.85, 1.8, 3.0], [0, 0.05, H + 7]), 0], [cone([-2.8, 0.35, P.shZ - 0.4], [2.8, 0.35, P.shZ - 0.4], 1.15), 1.2], [cone([0, 0.35, 28.4], [0, 0.2, 31.0], 1.5, 1.28), 0.8]], cut: (x, y, z) => z - 30.75 + 0.35 * y * (y < 0 ? 0.6 : 0) });
  const end1 = Object.fromEntries(SIDES.map((s) => [s, G.armAt(s, 0.86)]));
  for (const s of SIDES) { const o = sg(s); const d = G.upper(s);
    T.garment(`sleeve ${s}`, { lo: [Math.min(o * 2, o * 8.6), -2.8, 20.6], hi: [Math.max(o * 2, o * 8.6), 3.4, 30.6], h: 0.19, tris: 400, m: 'berry', whole: true, skin: T.near(['chest', `arm${s}`]), crease: 1.1,
      add: [[cone(add(J.shoulder[s], [-o * 0.9, 0, 0.1]), J.shoulder[s], 1.3, 1.42), 0], [cone(J.shoulder[s], end1[s], 1.4, 1.5), 0.8]],
      folds: (x, y, z) => { const a = Math.abs(x); return 0.15 * ss(27.8, 25.6, z) * Math.sin(z * 3.0 + a * 2.0 + y * 1.4) + 0.05 * Math.sin(a * 4 + y * 3); }, cut: (x, y, z) => (x - end1[s][0]) * d[0] + (y - end1[s][1]) * d[1] + (z - end1[s][2]) * d[2], paint: cloth('berry', { s: 0.62 }) });
    for (const i of [0, 1]) T.cuff(`roll ${s}${i}`, add(end1[s], mul(d, 0.05 + i * 0.42)), d, 1.56 - i * 0.18, { w: 0.42, t: 0.3, m: 'berry', s: 0.72 - i * 0.12, n: 13, sides: 5, wave: 0.05, skin: T.near([`arm${s}`]) });
    G.forearm(s, { r: 0.92 });
    T.hand(s, { size: 0.95, curl: s === 'L' ? [0.26, 0.34, 0.42, 0.48] : [0.4, 0.46, 0.52, 0.58], tris: 480 });
  }
  // a strip of berry cloth wound round the left wrist, a leather band on the right one
  for (const i of [0, 1, 2]) T.cuff(`wrap ${i}`, G.armAt('L', 1.7 + i * 0.11), add(G.lower('L'), [0.1 * (i - 1), 0.12, 0]), 0.86 - i * 0.03, { w: 0.34, t: 0.14, m: 'cream', s: 0.66, n: 10, sides: 4, skin: only('foreL') });
  T.cuff('band R', G.armAt('R', 1.84), G.lower('R'), 0.82, { w: 0.4, t: 0.16, m: 'leather', s: 0.6, n: 12, sides: 5, skin: only('foreR') });

  // ---- the tunic: a fitted bodice without sleeves, a skirt in two halves with slits at the sides
  const gap = (z) => 0.06 + 0.42 * Math.max(0, z - (H + 7.4));
  const W0 = [ell([2.7, 1.98, 3.0], [0, 0.08, H + 2.9]), 0]; const W1 = [ell([3.1, 2.3, 2.9], [0, -0.08, H + 6.8]), 1.8]; const W2 = [cone([-2.7, 0.35, P.shZ - 0.5], [2.7, 0.35, P.shZ - 0.5], 1.42), 1.5];
  const trunk = T.near(['root', 'chest']);
  const bod = T.garment('bodice', { lo: [-5, -3.6, H + 0.8], hi: [5, 3.8, 30.8], h: 0.19, tris: 1000, m: 'moss', hollow: 0.5, skin: T.near(['root', 'chest', 'neck']), add: [W0, W1, W2],
    folds: (x, y, z) => 0.09 * ss(H + 7, H + 3, z) * Math.sin(z * 2.4 + Math.abs(x) * 1.7 + Math.sin(y * 1.7)),
    cut: (x, y, z) => Math.max(H + 1.6 - z, z - 29.4, Math.min(gap(z) - Math.abs(x), -0.4 - y), Math.abs(x) - 3.05 - 0.16 * Math.max(0, H + 7.6 - z) - 0.05 * Math.abs(y)), paint: cloth('moss', { s: 0.62 }) });
  const over = T.garment('over', { build: false, lo: [-5.4, -4.4, H - 0.4], hi: [5.4, 5, 31], h: 0.24, add: [W0, W1, W2] });
  // cream facings down the front, cream round the armholes, leaf stitches on the breast
  for (const o of [1, -1]) T.strap(`facing ${o}`, over, [[o * 1.5, -1.9, 29], [o * 1.0, -2.4, 27.6], [o * 0.42, -2.4, H + 7.4], [o * 0.36, -2.3, H + 4.6], [o * 0.36, -2.1, H + 2.2]], { w: 0.46, t: 0.14, off: 0.06, m: 'cream', s: 0.72, seg: 14, sides: 5, skin: trunk });
  for (const s of SIDES) { const o = sg(s); const pts = Array.from({ length: 23 }, (_, i) => { const a = ((i - 1) / 20) * Math.PI * 2; return [o * 3.22, 0.35 + Math.sin(a) * 1.72, H + 8.35 + Math.cos(a) * 2.05]; });
    S.sweep(`armhole ${s}`, { pts: pts.map((p) => { let q = p; for (let i = 0; i < 6; i++) { const g = over.grad(...q); const d = over.at(...q); q = add(q, mul([0, g[1], g[2]], -Math.max(-0.4, Math.min(0.4, d)))); } return q; }), seg: 18, sides: 5, round: 0.6, caps: false, ao: 0.3, up: [o, 0, 0], skin: T.near(['chest', `arm${s}`], 1.0), width: () => 0.3, thick: 0.2, paint: ({ top }) => ({ m: 'cream', s: 0.68 + 0.12 * top }) }); }
  for (const i of [0, 1, 2]) { const z = H + 6.6 - i * 1.55; T.tube(`toggle ${i}`, [[-0.75, -3.4, z], [0, -3.5, z + 0.05], [0.75, -3.4, z]].map((p) => { let q = p; for (let k = 0; k < 8; k++) q = sub(q, mul(over.grad(...q), over.at(...q))); return add(q, mul(over.grad(...q), 0.26)); }), { r: 0.19, seg: 5, sides: 6, m: 'leather', s: 0.62, skin: trunk }); }

  const top = H + 2.35; const V = { top, rx: [2.9, 4.4], ry: [2.06, 3.3], folds: 0.34, n: 7, pw: 0.85 };
  const front = G.skirt({ ...V, a0: -91, a1: 91, open: 8, openAt: 0.36, hem: (a) => H - 4.6 + 0.5 * Math.cos(a / 28), ph: 0.6 }); const backS = G.skirt({ ...V, a0: 89, a1: 271, open: 8, openAt: 0.36, hem: (a) => H - 5.5 - 0.3 * Math.cos((a - 180) / 28), back: 0.35, ph: 1.4 });
  const skirtW = (p) => { const h = ss(H + 1.4, H - 2.6, p[2]) * (p[1] < 0 ? 0.86 : 0.7); const l = ss(-1.6, 1.6, p[0]); return [['root', 1 - h], ['legL', h * l], ['legR', h * (1 - l)]]; };
  for (const [n, at, a0, a1] of [['front', front, -91, 91], ['back', backS, 89, 271]]) {
    K.sheet(`tunic ${n}`, { nu: 40, nv: 14, at, thick: (u, v) => mix(0.3, 0.18, ss(0.9, 1, v)), tris: 640, out: (p) => [p[0], p[1], 0], rim: 0, ao: 0.4, whole: true, colour: 0.6, skin: skirtW, paint: ({ u, v, back }) => ({ m: back ? 'cream' : 'moss', s: back ? 0.4 : 0.6 + 0.16 * Math.sin(mix(a0, a1, u) * 7 / 57.3 + (n === 'front' ? 0.6 : 1.4)) * v - 0.12 * ss(0.3, 0, v) }) });
    // the hem runs up the slits too
    const hem = (t) => (t < 0.18 ? [0.016, mix(0.12, 0.93, t / 0.18)] : t > 0.82 ? [0.984, mix(0.93, 0.12, (t - 0.82) / 0.18)] : [mix(0.016, 0.984, (t - 0.18) / 0.64), 0.93]);
    G.band(`hem ${n}`, at, hem, { w: (t) => mix(0.4, 0.72, ss(0.1, 0.24, Math.min(t, 1 - t))), t: 0.3, lift: 0.0, m: 'cream', s: 0.72, n: 32, sides: 4, skin: skirtW });
    G.stitches(`hem stitch ${n}`, at, (t) => [mix(0.05, 0.95, t), 0.93 + 0.022 * Math.sign(Math.sin(t * 13 * Math.PI)) * 0], { n: 13, len: 0.5, w: 0.11, m: 'moss', s: 0.5, lift: 0.29, skin: skirtW });
  }
  // ---- the belt, a pouch with herbs, two orbs
  T.ring('belt', over, { z: H + 2.3, w: 0.56, t: 0.22, off: 0.2, m: 'leather', s: 0.58, n: 26, sides: 6, skin: root, R: 9 });
  T.garment('buckle', { lo: [-1.4, -3.4, H + 1.2], hi: [1.4, -1.6, H + 3.4], h: 0.13, tris: 130, m: 'brass', skin: root, add: [[rbox([0.8, 0.22, 0.72], [0, -2.5, H + 2.3], 0.18), 0]], sub: [[rbox([0.42, 0.6, 0.36], [0, -2.9, H + 2.3], 0.1), 0.05]] });
  const pAt = [3.45, 0.75, H - 0.1]; const pf = [unit([0.95, -0.25, 0]), unit([0.25, 0.95, 0]), [0, 0, 1]];
  T.garment('pouch', { lo: [1.6, -1.6, H - 2.4], hi: [5.4, 3.2, H + 2.4], h: 0.16, tris: 260, m: 'honey', skin: root, add: [[rbox([0.72, 1.3, 1.3], pAt, 0.5, pf), 0]], paint: cloth('honey', { s: 0.5 }) });
  T.garment('pouch flap', { lo: [1.6, -1.8, H - 1.6], hi: [5.6, 3.4, H + 2.6], h: 0.16, tris: 200, m: 'honey', skin: root, add: [[rbox([0.86, 1.4, 1.35], add(pAt, [0, 0, 0.12]), 0.5, pf), 0]], cut: (x, y, z) => H - 0.35 + 0.12 * (y - 0.6) ** 2 - z, paint: cloth('honey', { s: 0.68 }) });
  for (const [i, [dx, dy, l, r]] of [[0.0, -0.5, 2.3, -0.5], [0.15, 0.1, 2.9, 0.1], [0.05, 0.7, 2.2, 0.7]].entries()) { const b = add(pAt, [dx, dy, 1.0]); const e = add(b, [0.5, r * 1.3, l]);
    T.tube(`stem ${i}`, [b, add(mul(add(b, e), 0.5), [0.0, 0, 0.1]), e], { r: 0.08, seg: 4, sides: 4, m: 'ribbon', s: 0.35, skin: root });
    if (i === 1) { for (let q = 0; q < 5; q++) { const a = (q / 5) * 6.283; T.ball(`petal ${q}`, add(e, [0.1, Math.cos(a) * 0.34, Math.sin(a) * 0.34]), 0.27, { m: 'cream', s: 0.85, out: [1, 0, 0], flat: 0.5, seg: 6, rings: 3, skin: root }); } T.ball('flower', add(e, [0.22, 0, 0]), 0.24, { m: 'petal', s: 0.6, seg: 6, rings: 4, skin: root }); }
    else for (const [q, t] of [0.55, 0.8, 1].entries()) { const c = add(b, mul(sub(e, b), t)); const o = q % 2 ? 1 : -1; S.sweep(`herb ${i}${q}`, { pts: [c, add(c, [0.25, o * 0.45, 0.35]), add(c, [0.2, o * 0.85, 0.85])], seg: 5, sides: 4, up: [1, 0, 0.2], round: 0.4, caps: false, ao: 0.2, skin: root, width: (x) => 0.3 * Math.sin(Math.PI * Math.min(1, 0.15 + 0.85 * x)) + 0.01, thick: 0.08, paint: ({ side }) => ({ m: 'ribbon', s: 0.55 + 0.2 * side }) }); } }
  T.orb('orb1', [-2.3, -2.55, H + 0.75], 1.1, { out: [-0.55, -0.83, 0.1], gem: 'gem', skin: root }); T.orb('orb2', [-3.65, -0.7, H + 0.6], 1.1, { out: [-0.97, -0.2, 0.1], metal: 'steel', gem: 'gem2', skin: root });

  // ---- the hood, lying on her shoulders, lined in cream
  const around = (r, z, n = 20, y0 = 0.35, rad = 0.8, k = 0.12) => Array.from({ length: n }, (_, i) => { const at = (q) => { const a = (q / n) * Math.PI * 2; return [Math.sin(a) * r[0], -Math.cos(a) * r[1] + y0, z(a)]; }; return [cone(at(i), at(i + 1), rad, rad), k]; });
  const hz = (a) => 28.95 + 0.35 * (1 - Math.cos(a)) - 0.75 * Math.max(0, Math.cos(a)) ** 3;
  const hoodW = T.near(['chest', 'neck']);
  const hood = T.garment('hood', { lo: [-4.8, -4.0, 23.6], hi: [4.8, 5.6, 32.0], h: 0.2, tris: 1000, m: 'moss', skin: hoodW, crease: 1.0,
    add: [...around([2.75, 2.25], hz, 20, 0.35, 0.82), [ell([3.4, 1.7, 2.5], [0, 2.75, 28.0]), 0.9], [ell([1.9, 1.2, 1.7], [0, 3.1, 25.7]), 1.4]], sub: [[ell([2.5, 1.35, 1.7], [0, 2.75, 30.7]), 0.3]],
    folds: (x, y, z) => 0.1 * Math.sin(Math.abs(x) * 2.6 + z * 1.9) * ss(0.5, 2, y) + 0.05 * Math.sin(Math.atan2(x, -y) * 8 + z * 2), cut: (x, y) => (y < 0 ? 0.34 - Math.abs(x) + 0.25 * (y + 2.5) : -1), paint: cloth('moss', { s: 0.68 }) });
  T.garment('hood lining', { lo: [-3.6, -3.2, 28], hi: [3.6, 4.6, 31.8], h: 0.19, tris: 300, m: 'cream', skin: hoodW, add: [...around([2.15, 1.78], (a) => hz(a) + 0.42, 18, 0.35, 0.56), [ell([2.55, 1.25, 1.0], [0, 2.7, 29.2]), 0.5]], cut: (x, y) => (y < 0 ? 0.45 - Math.abs(x) + 0.25 * (y + 2.2) : -1), paint: cloth('cream', { s: 0.64 }) });

  { const pts = Array.from({ length: 13 }, (_, i) => { const a = mix(68, 292, i / 12) / 57.3; const d = [Math.sin(a), -Math.cos(a) * 0.62, 0]; const z = 30.05 - 0.25 * Math.cos(a) * Math.cos(a); let q = [d[0] * 2.75, 1.6 + d[1] * 4.2, z]; return q; });
    T.strap('hood rim', null, pts, { w: 0.34, t: 0.3, m: 'cream', s: 0.72, seg: 22, sides: 6, skin: hoodW }); }

  // ---- the map tube: leather, two brass caps, the maps sticking out over her right shoulder
  { const { a, b } = TUBE; const d = unit(sub(b, a)); const at = (t) => add(a, mul(sub(b, a), t)); const tw = only('tube');
    T.tube('tube', [a, at(0.5), b], { r: 1.02, seg: 6, sides: 12, m: 'honey', s: 0.5, skin: tw, up: [0, 1, 0] });
    for (const [i, [t, w, m]] of [[0.02, 0.5, 'leather'], [0.24, 0.2, 'leather'], [0.72, 0.2, 'leather'], [0.96, 0.5, 'leather']].entries()) T.cuff(`tube band ${i}`, at(t), d, 1.06, { w, t: 0.2, m, s: 0.6, n: 14, sides: 5, skin: tw });
    T.ball('tube cap', at(-0.02), 0.98, { m: 'brass', out: mul(d, -1), flat: 0.35, seg: 12, rings: 4, skin: tw });
    for (const [i, [dx, dy, l, r]] of [[-0.3, 0.1, 2.5, 0.42], [0.36, -0.12, 1.8, 0.36], [0.05, 0.42, 3.0, 0.34]].entries()) { const o = add(b, [dx, dy, 0]); const e = add(o, mul(unit(add(d, [dx * 0.12, dy * 0.12, 0])), l));
      T.tube(`map ${i}`, [o, e], { r, seg: 2, sides: 8, m: 'paper', s: 0.72 - i * 0.06, skin: tw }); T.ball(`map end ${i}`, e, r * 0.72, { m: 'paper', s: 0.2, out: d, flat: 0.12, seg: 8, rings: 2, skin: tw });
      if (i === 0) T.cuff('map tie', add(o, mul(d, 1.5)), d, r + 0.03, { w: 0.13, t: 0.08, m: 'berry', s: 0.6, n: 10, sides: 4, skin: tw }); }
    const ow = T.garment('over2', { build: false, lo: [-5.6, -4.8, H - 0.4], hi: [5.6, 6, 32], h: 0.26, add: [W0, W1, W2, ...around([2.75, 2.25], hz, 14, 0.35, 0.82)] });
    T.strap('sling front', ow, [[-3.0, 0.6, 29.8], [-2.75, -2.2, 28.4], [-1.4, -2.9, 26], [0.6, -2.7, 23.6], [2.4, -1.6, 21.9], [3.0, 0.6, 21.0]], { w: 0.42, t: 0.13, off: 0.18, m: 'leather', s: 0.56, seg: 22, skin: trunk });
    T.strap('sling back', null, [[-3.0, 0.6, 30.0], [-3.5, 2.4, 29.6], at(0.84)], { w: 0.42, t: 0.13, m: 'leather', s: 0.56, seg: 8, skin: chest }); T.strap('sling low', null, [[3.0, 0.4, 20.95], [3.4, 2.4, 20.3], at(0.12)], { w: 0.42, t: 0.13, m: 'leather', s: 0.56, seg: 8, skin: trunk });
  }
  // ---- the compass on its cord
  { const at = [-0.3, -3.0, 24.9]; const out = unit([0, -1, 0.18]); const cw = only('compass'); const cordW = (p) => { const t = ss(28.6, 26, p[2]); return [['chest', 1 - t], ['compass', t]]; };
    for (const o of [1, -1]) T.strap(`cord ${o}`, over, [[o * 1.75, -1.7, 29.0], [o * 1.15 - 0.1, -2.5, 27], [o * 0.3 - 0.28, -2.7, 26.0]], { w: 0.11, t: 0.1, off: 0.3, m: 'berry', s: 0.6, seg: 12, sides: 5, skin: cordW });
    T.cuff('compass ring', at, out, 0.98, { w: 0.3, t: 0.24, m: 'brass', s: 0.64, n: 20, sides: 6, fwd: [0, 0, 1], skin: cw });
    T.ball('compass face', at, 0.9, { out, flat: 0.3, skin: cw, seg: 16, rings: 6, ao: 0.1, paint: (c) => ({ m: 'cream', s: Math.hypot(c[0], c[1]) > 0.8 ? 0.5 : 0.92 }) });
    T.cuff('compass bail', add(at, [0, 0.1, 1.2]), [0, -1, 0], 0.24, { w: 0.09, t: 0.09, m: 'brass', s: 0.6, n: 8, sides: 4, fwd: [0, 0, 1], skin: cw });
    const c = add(at, mul(out, 0.36)); for (const [m, q] of [['berry', 1], ['tights', -1]]) S.sweep(`needle ${m}`, { pts: [c, add(c, [q * 0.33, 0, q * 0.6])], seg: 2, sides: 4, up: out, round: 0.3, ao: 0, caps: false, skin: cw, width: (t) => 0.17 * (1 - t) + 0.01, thick: 0.06, paint: () => ({ m, s: 0.6 }) }); }

  // ---- legs and boots
  T.garment('leggings', { lo: [-4.8, -2.8, 4.4], hi: [4.8, 3.4, H + 2.4], h: 0.2, tris: 700, m: 'tights',
    add: [[ell([2.35, 1.7, 1.8], [0, 0.1, H + 0.2]), 0], ...SIDES.map((s) => [cone(J.hip[s], J.knee[s], 1.22, 1.2), 0.6]), ...SIDES.map((s) => [cone(J.knee[s], add(J.ankle[s], [0, 0, 2]), 1.12, 0.95), 0.4]), ...SIDES.map((s) => [ell([1.06, 1.16, 2.1], add(J.knee[s], [sg(s) * 0.1, 0.6, -2.6])), 0.8])], paint: cloth('tights', { s: 0.58 }) });
  for (const s of SIDES) {
    const b = T.boot(s, { top: 6.6, r: 1.55, r0: 1.26, toe: 1.02, wide: 0.98, tris: 540, m: 'honey', folds: (x, y, z) => 0.1 * ss(1.8, 3, z) * ss(6, 4.4, z) * Math.sin(z * 4.0 + y + sg(s)), paint: (p, n, q) => { const cap = p[1] < -2.55 && p[2] < 1.7; return cap ? { m: 'leather', s: 0.5 - 0.5 * q.cav + 0.2 * n[2] } : cloth('honey', { s: 0.58, ridge: 0.5 })(p, n, q); } });
    const w = (q) => b.place.p(q); const sk = only(`shin${s}`);
    T.cuff(`boot cuff ${s}`, w([0, 0.1, 6.35]), [0, 0, 1], 1.56, { w: 0.62, t: 0.26, m: 'moss', s: 0.62, skin: sk });
    for (let i = 0; i < 4; i++) { const z = 2.3 + i * 0.82; const y = [-1.72, -1.3, -1.24, -1.26][i]; T.tube(`lace ${s}${i}`, [w([-0.6, y + 0.2, z]), w([0, y - 0.05, z + 0.1]), w([0.6, y + 0.2, z])], { r: 0.13, seg: 5, sides: 5, m: 'berry', s: 0.66, skin: i ? sk : only(`foot${s}`) }); }
  }
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}
export const build = () => make();

// Bloomsprite (Grass / Fairy): a flower fairy no bigger than a rose. Sculpted, not a scad.
//
// From the sprite: a small, sure-footed girl, barefoot; a rosebud worn as a hat, deep crimson in its folds, pink on its petals, with green sepals under
// it; a plum-grey bob, a jagged fringe, ends brushing the neck, straight at the back; pointed ears, violet eyes, a little smile; a bodice of leaves, a light
// chevron down the front and a light panel down the back, a leaf over each shoulder, a plum belt, a skirt of broad veined leaves over dark ones, plum
// shorts; in her right hand a staff of brown twig with an open rose on top; on her back two fans of petals for wings, large ones up, two down, pale at the
// tips, rose at the root, crimson along every edge and vein. The golden halo of the art is light, not a part: a few golden motes stand for it.
// The stance is the game's: facing -Y, feet apart, the staff out to her right.
import { DEG, across, add, cone, cross, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { line } from './glowtent.mjs';
import { SIDES, kit, leaf, sideOf, skinBy, snap, strand } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';
import { veinLeaf } from './snapling.mjs';

const RAMPS = {
  skin: [[0, '#8c3828'], [0.25, '#c86650'], [0.5, '#f09074'], [0.72, '#ffac8e'], [0.88, '#ffc0a4'], [1, '#ffdcc6']],
  hair: [[0, '#241420'], [0.25, '#442c3a'], [0.5, '#664656'], [0.72, '#8c6676'], [0.88, '#ac8894'], [1, '#d2b8c0']],
  petal: [[0, '#7a1c38'], [0.2, '#b44458'], [0.42, '#e88088'], [0.62, '#ffaaa8'], [0.82, '#ffcac4'], [1, '#ffe8e0']],
  rose: [[0, '#480c24'], [0.25, '#7e1c3a'], [0.45, '#b83c56'], [0.65, '#e4626e'], [0.82, '#ff8c90'], [1, '#ffc2c0']],
  leaf: [[0, '#1c3426'], [0.25, '#305638'], [0.5, '#52803e'], [0.75, '#7cac4c'], [1, '#b4d874']],
  dark: [[0, '#0e1c1c'], [0.5, '#22403a'], [1, '#48705c']],
  cloth: [[0, '#2a1c2e'], [0.5, '#5a465a'], [1, '#94809a']],
  bark: [[0, '#2e160a'], [0.35, '#5e3a20'], [0.65, '#8e6038'], [1, '#c4966a']],
  ink: [[0, '#140a14'], [0.6, '#2e1c2c'], [1, '#5c4456']],
  iris: [[0, '#1e0c24'], [0.35, '#4c2456'], [0.65, '#84488c'], [0.85, '#b87cc0'], [1, '#e8b8ec']],
  white: [[0, '#c0a8c8'], [0.6, '#f4e8f0'], [1, '#ffffff']],
  mouth: [[0, '#5a1420'], [0.5, '#b04450'], [1, '#ff9c98']],
  gold: [[0, '#c08830'], [0.5, '#f4cc70'], [1, '#fff2b8']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const LEG = { L: { hip: [1.9, 0.2, 10.4], knee: [2.9, -0.4, 6.0], ankle: [3.6, 0.1, 1.7] }, R: { hip: [-1.9, 0.2, 10.4], knee: [-2.9, 0.0, 6.0], ankle: [-3.6, 0.7, 1.7] } };
const HEAD = [[ell([4.35, 4.1, 4.2], [0, -0.3, 24.0]), 0], [ell([3.4, 3.0, 2.5], [0, -1.1, 21.9]), 1.6], [ell([1.7, 1.4, 1.2], [0, -2.5, 20.6]), 1.4]]; const skull = skinOf(HEAD);
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeOn(skull.front(sideOf(s) * 1.72, 23.2, -0.1), sideOf(s), 0, 0.4)]));
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  body: [0, 0.2, 11.4], chest: [0, 0.1, 15.0], head: [0, 0, 19.2], hat: [0, 0.2, 27.2], eye: { L: EYES.L.at, R: EYES.R.at }, mouth: skull.front(0, 21.1).p,
  shoulder: lr([2.7, 0.2, 17.6]), elbow: { L: [5.2, 0.4, 14.6], R: [-5.4, -0.3, 15.0] }, wrist: { L: [7.0, -0.8, 11.8], R: [-7.7, -2.7, 14.8] },
  wing: lr([1.2, 2.2, 17.8]), wing2: lr([1.2, 2.2, 16.6]), skirt: { F: [0, -2.2, 13.0], B: [0, 2.6, 13.0], L: [2.4, 0.2, 13.0], R: [-2.4, 0.2, 13.0] }, motes: [0, 0, 20],
};
/** The staff in her right fist: its foot, its head. */
const STAFF = [[-7.0, -3.4, 8.6], [-7.8, -3.2, 14.8], [-9.6, -3.0, 20.4], [-10.8, -3.1, 24.2]];
const BONES = [
  ['body', ell([2.9, 2.5, 2.6], [0, 0.2, 11.6])], ['chest', ell([2.7, 2.2, 2.8], [0, 0.1, 16.0])], ['head', cone([0, 0, 19.8], [0, -0.2, 22], 1.5, 2.6)],
  ...SIDES.flatMap((s) => [[`arm${s}`, cone(J.shoulder[s], J.elbow[s], 1.1, 0.95)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 0.95, 0.8)], [`leg${s}`, cone(LEG[s].hip, LEG[s].knee, 1.7, 1.3)], [`shin${s}`, cone(LEG[s].knee, LEG[s].ankle, 1.3, 1.0)]]),
];
const bodyW = skinBy(BONES, 1.3); const only = (re, dflt) => (p) => { const w = bodyW(p).filter(([j]) => re.test(j)); const t = w.reduce((a, x) => a + x[1], 0); return t > 0.01 ? w.map(([j, x]) => [j, x / t]) : [[dflt, 1]]; };
const on = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(1212); const K = kit(S, RAMPS);
  const b = dress(S); limbs(S); skirt(S, b); const h = head(S); face(S, h); hair(S, h, R); hat(S, K); staff(S, K); wings(S); motes(S);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

function dress(S) {
  // the bodice and the shorts in one trunk; belt, chevron and collar lie on it
  const f = field([-4.4, -3.6, 8.2], [4.4, 3.8, 20.4], 0.15); const W = only(/^(body|chest)/, 'body');
  f.add(ell([2.65, 2.05, 2.6], [0, 0.1, 16.4])); f.add(cone([0, 0.1, 13.2], [0, 0.1, 15], 2.05, 2.2), 1.2); f.add(ell([2.95, 2.5, 2.4], [0, 0.2, 11.6]), 1.4); f.add(cone([0, 0.1, 18.2], [0, 0, 20], 1.35, 1.15), 0.8);
  for (const s of SIDES) f.add(cone(LEG[s].hip, lerp3(LEG[s].hip, LEG[s].knee, 0.34), 1.95, 1.75), 0.6);
  S.surface('trunk', f, { tris: 1200, crease: 0.6, ao: 0.4, whole: true, colour: 2, skin: W, paint: (p, n, { cav }) => (p[2] > 18.5 - 0.35 * Math.abs(p[0]) - (p[1] < 0 ? 1.0 * ss(1.1, 0, Math.abs(p[0])) : 0) ? { m: 'skin', s: 0.6 + 0.1 * n[2] - 0.4 * cav } : p[2] < 12.9 ? { m: 'cloth', s: 0.42 + 0.14 * n[2] - 0.4 * cav + 0.06 * Math.sin(Math.atan2(p[0], p[1]) * 12) } : { m: 'leaf', s: 0.4 + 0.14 * n[2] - 0.4 * cav }) });
  // the light chevron in front: two narrow leaves meeting on a seam; a light panel behind
  const flat = (name, root, tip, w, face, tone) => veinLeaf(S, name, { root: snap(f, root, 0.12), tip: snap(f, tip, 0.14), W: w, face, bow: mul(face, 0.18), cup: -0.24, n: 4, tone, thick: 0.1, edge: -0.12, two: false, skin: W });
  flat('breast mid', [0, -2.4, 13.4], [0, -2.0, 18.3], 1.15, [0, -1, 0.1], 0.16); for (const o of [1, -1]) flat(`breast ${o}`, [o * 1.0, -2.2, 13.3], [o * 2.0, -1.4, 17.8], 0.9, unit([o * 0.7, -1, 0.1]), -0.02);
  flat('back mid', [0, 2.6, 13.4], [0, 2.2, 18.8], 1.3, [0, 1, 0.1], 0.14); for (const o of [1, -1]) flat(`back ${o}`, [o * 1.3, 2.3, 13.3], [o * 2.0, 1.5, 17.8], 0.95, unit([o * 0.7, 1, 0.1]), -0.06);
  const ring = Array.from({ length: 15 }, (_, i) => { const a = (i / 13) * Math.PI * 2; return [2.42 * Math.sin(a), 0.15 - 2.36 * Math.cos(a), 13.1 + 0.12 * Math.cos(a)]; });
  S.sweep('belt', { pts: ring, seg: 26, sides: 6, up: [0, 0, 1], caps: false, whole: true, ao: 0.3, width: () => 0.32, thick: 0.36, paint: ({ top }) => ({ m: 'cloth', s: 0.6 + 0.2 * top }), skin: on('body') });
  // a leaf over each shoulder, a smaller one behind it
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; const w = () => [['chest', 0.65], [`arm${s}`, 0.35]];
    veinLeaf(S, `collar ${s}`, { root: X([0.9, -1.0, 18.5]), tip: X([5.4, -1.0, 16.4]), W: 1.6, face: unit(X([0.25, -0.62, 0.8])), bow: X([0.2, -0.2, 0.75]), cup: -0.22, n: 4, tone: 0.02, skin: w });
    veinLeaf(S, `collar back ${s}`, { root: X([0.9, 1.1, 18.5]), tip: X([5.0, 1.5, 16.5]), W: 1.5, face: unit(X([0.25, 0.62, 0.8])), bow: X([0.2, 0.2, 0.75]), cup: -0.22, n: 4, tone: -0.04, skin: w });
  }
  return f;
}

function skirt(S) {
  const J4 = { F: [0, -1], B: [0, 1], L: [1, 0], R: [-1, 0] }; const w = (a) => (p, { t }) => { const d = [Math.sin(a), -Math.cos(a)]; const c = Object.entries(J4).map(([k, v]) => [`skirt${k}`, Math.max(0, v[0] * d[0] + v[1] * d[1]) ** 1.5]); const q = c.reduce((z, x) => z + x[1], 0); const m = ss(0, 0.3, t); return [['body', 1 - m], ...c.map(([j, x]) => [j, (m * x) / q])]; };
  const at = (deg, L, W, flare, drop, nm, o) => { const a = deg * DEG; const d = [Math.sin(a), -Math.cos(a), 0]; const root = add([0, 0.15, 13.0], mul(d, 2.0)); const tip = add(root, add(mul(d, flare * L), [0, 0, -drop * L])); veinLeaf(S, `skirt ${nm}`, { root, tip, W, face: unit(add(mul(d, 1), [0, 0, 0.55])), bow: add(mul(d, 0.12 * L), [0, 0, 0.1 * L]), cup: -0.2, wide: 0.5, skin: w(a), ...o }); };
  // the dark ones beneath, then the broad ones
  for (const [i, deg] of [36, -36, 100, -104, 154, -154].entries()) { const a = deg * DEG; const d = [Math.sin(a), -Math.cos(a), 0]; const root = add([0, 0.15, 13.0], mul(d, 1.8)); leaf(S, `under ${i}`, { root, tip: add(root, add(mul(d, 2.6), [0, 0, -5.8])), W: 1.55, face: d, bow: add(mul(d, 0.7), [0, 0, 0.4]), m: 'dark', seg: 5, skin: w(a) }); }
  for (const [i, [deg, L, W, fl, dr, tone]] of [[-6, 7.4, 2.35, 0.36, 0.93, 0.04], [62, 7.8, 2.3, 0.74, 0.7, 0], [-66, 7.8, 2.3, 0.74, 0.7, 0], [126, 7.4, 2.3, 0.6, 0.8, -0.02], [-128, 7.4, 2.3, 0.6, 0.8, -0.02], [180, 7.6, 2.4, 0.38, 0.92, 0.02]].entries()) at(deg, L, W, fl, dr, `leaf ${i}`, { n: 5, tone, edge: 0.06 });
}

function limbs(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const { hip, knee, ankle } = LEG[s];
    const f = field([Math.min(o * 0.2, o * 6.8), -4.4, -0.2], [Math.max(o * 0.2, o * 6.8), 2.8, 11], 0.15); f.add(cone(hip, knee, 1.6, 1.15)); f.add(cone(lerp3(knee, ankle, 0.22), ankle, 1.18, 0.86), 0.6); f.add(cone(knee, lerp3(knee, ankle, 0.3), 1.12, 1.14), 0.4);
    const t = o * 20 * DEG; const dir = [Math.sin(t), -Math.cos(t), 0]; const sd = [Math.cos(t), Math.sin(t), 0]; const c = [ankle[0], ankle[1], 0];
    f.add(ell([1.0, 1.2, 0.85], add(c, add(mul(dir, -0.1), [0, 0, 0.8])), [sd, mul(dir, -1), [0, 0, 1]]), 0.5); f.add(cone(add(c, add(mul(dir, 0.4), [0, 0, 0.85])), add(c, add(mul(dir, 2.0), [0, 0, 0.55])), 0.85, 0.72), 0.6);
    for (const i of [-1, 0, 1]) f.add(ell([0.42, 0.5, 0.42], add(c, add(add(mul(dir, 2.55 - 0.15 * Math.abs(i) + (i * o < 0 ? 0.1 : 0)), mul(sd, i * 0.56)), [0, 0, 0.42])), [sd, mul(dir, -1), [0, 0, 1]]), 0.12);
    f.sub(rbox([12, 9, 3], [0, 0, -3], 0.05), 0.2);
    S.surface(`leg ${s}`, f, { tris: 640, crease: 0.6, ao: 0.4, whole: true, skin: (p) => { const k = ss(7.2, 4.8, p[2]); const a = ss(2.3, 1.3, p[2]); return [[`leg${s}`, 1 - k], [`shin${s}`, k * (1 - a)], [`foot${s}`, k * a]]; }, paint: (p, n, { cav }) => ({ m: 'skin', s: 0.62 + 0.1 * n[2] - 0.45 * cav - 0.1 * ss(0, 1, n[1]) + 0.06 * ss(1.2, 0.4, Math.abs(p[2] - 6.2)) * ss(0, -0.6, n[1]) }) });
    // the arm
    const sh = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const g = field([Math.min(o * 1.4, o * 10.4), -5.6, 9.4], [Math.max(o * 1.4, o * 10.4), 2.2, 19.4], 0.14); g.add(cone(sh, e, 1.08, 0.86)); g.add(cone(e, w, 0.86, 0.66), 0.3);
    S.surface(`arm ${s}`, g, { tris: 420, crease: 0.6, ao: 0.4, whole: true, skin: only(new RegExp(`^(chest|arm${s}|fore${s})`), 'chest'), paint: (p, n, { cav }) => ({ m: 'skin', s: 0.64 + 0.1 * n[2] - 0.45 * cav - 0.08 * ss(0, 1, n[1]) }) });
    // the hand: open on the left, closed round the staff on the right
    if (s === 'L') {
      const y = unit(sub(w, e)); const z = across([0.7, -0.6, 0.3], y); const x = cross(y, z); const h = field([-1.8, -0.9, -1.2], [1.8, 3.4, 1.2], 0.11); h.add(ell([0.86, 0.95, 0.58], [0, 0.65, 0])); for (const [i, a, L] of [[-0.6, -0.22, 1.1], [-0.2, -0.06, 1.3], [0.2, 0.08, 1.28], [0.6, 0.24, 1.0]]) h.add(cone([i, 1.25, 0], [i + a * L, 1.25 + L, -0.22], 0.3, 0.24), 0.1); h.add(cone([-0.7, 0.4, 0], [-1.35, 1.25, -0.2], 0.32, 0.25), 0.2);
      S.surface('hand L', h, { tris: 400, place: placeAt(w, [x, y, z]), crease: 0.4, ao: 0.3, whole: true, skin: on('handL'), paint: (p, n, { cav }) => ({ m: 'skin', s: 0.68 - 0.4 * cav + 0.08 * n[2] }) });
    } else {
      const c0 = w; const z = unit(sub(STAFF[2], STAFF[1])); const y = across([-0.5, -0.86, 0], z); const x = cross(y, z); const h = field([-1.7, -1.7, -1.6], [1.7, 1.7, 1.6], 0.11); h.add(ell([0.95, 1.0, 1.0], [0, 0, 0])); for (const i of [-1.5, -0.5, 0.5, 1.5]) h.add(cone([-0.75, 0.55, i * 0.44], [0.8, 0.72, i * 0.44], 0.32, 0.3), 0.08); h.add(cone([0.85, -0.2, 0.7], [0.45, 0.85, 0.95], 0.33, 0.28), 0.12);
      S.surface('hand R', h, { tris: 400, place: placeAt(c0, [x, y, z]), crease: 0.4, ao: 0.3, whole: true, skin: on('handR'), paint: (p, n, { cav }) => ({ m: 'skin', s: 0.68 - 0.45 * cav + 0.08 * n[2] }) });
    }
  }
}

function head(S) {
  const f = field([-5.4, -5.6, 18.6], [5.4, 4.8, 29], 0.15); for (const [q, k] of HEAD) f.add(q, k); f.add(ell([0.34, 0.4, 0.3], skull.front(0, 22.1, 0.02).p), 0.45);
  S.surface('head', f, { tris: 1900, crease: 0.8, ao: 0.25, colour: 1.4, error: 0.02, whole: true, skin: on('head'), paint: (p, n, { cav }) => { const bl = Math.hypot((Math.abs(p[0]) - 2.7) / 1.0, (p[2] - 21.9) / 0.6); return { m: 'skin', s: 0.8 - 0.4 * cav - 0.2 * ss(-0.2, -0.9, n[2]) - 0.14 * ss(1.2, 0.2, bl) * ss(0, -1, n[1]) }; } });
  // pointed ears
  for (const s of SIDES) { const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; S.sweep(`ear ${s}`, { pts: [[3.6, 0.2, 22.6], [5.0, 0.5, 23.3], [6.2, 0.9, 24.6], [7.2, 1.3, 26.3]].map(X), seg: 9, sides: 9, up: unit([o * -0.3, -1, 0.2]), round: 0.6, whole: true, ao: 0.3, width: (t) => spline1([1.0, 1.25, 0.8, 0.05], t), thick: (t) => spline1([0.55, 0.5, 0.35, 0.05], t), paint: ({ top, side: x, t }) => ({ m: 'skin', s: top > 0.4 && Math.abs(x) < 0.75 && t > 0.15 && t < 0.8 ? 0.42 : 0.7 }), skin: on('head') }); }
  return f;
}

function face(S, f) {
  const look = !!process.env.LOOK;
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const place = placeAt(E.at, E.axes); const at = (x, z, l = 0.07) => snap(f, place.p([x * o, -0.5, z]), l);
    glassEye(S, `eye ${s}`, E, o, { r: [1.08, 1.32], depth: 0.42, joint: `eye${s}`, k: 0.97, rim: { m: 'hair', s: 0.22 }, lid: (x) => 1.02 + 0.06 * x, layers: [
      { at: [0, -0.08], r: [0.98, 1.2], m: 'white', s: (x, z) => 0.96 - 0.5 * ss(0.3, 1.1, z) }, { at: [-0.1 * o, -0.08], r: [0.78, 1.06], m: 'iris', s: 0.14 }, { at: [-0.1 * o, -0.1], r: [0.68, 0.96], m: 'iris', s: (x, z) => 0.34 + 0.56 * ss(0.4, -0.95, z), glow: 0.08 }, { at: [-0.1 * o, 0], r: [0.34, 0.5], m: 'iris', s: 0.02 }, { at: [-0.36, 0.42], r: [0.28, 0.32], m: 'white', s: 1, glow: 0.3 }, { at: [0.3, -0.5], r: [0.13, 0.15], m: 'white', s: 1, glow: 0.2 },
    ] });
    // the upper lash with its flick, and a slim, sure brow
    line(S, `lash ${s}`, `eye${s}`, [[-1.0, 0.72], [-0.4, 1.16], [0.45, 1.18], [1.25, 0.86]].map(([x, z]) => at(x, z, 0.32)), 0.15, 'ink', 0.2);
    line(S, `brow ${s}`, `brow${s}`, [[-0.85, 1.72], [0.1, 2.12], [1.2, 2.14]].map(([x, z]) => at(x, z, 0.06)), 0.15, 'hair', 0.12);
    if (look) continue;
    line(S, `shut ${s}`, `shut${s}`, [[-0.95, 0.05], [-0.4, -0.24], [0.35, -0.26], [1.15, 0.02]].map(([x, z]) => at(x, z - 0.1)), 0.17); line(S, `happy ${s}`, `happy${s}`, [[-0.95, -0.3], [-0.45, 0.26], [0, 0.42], [0.5, 0.26], [1.05, -0.3]].map(([x, z]) => at(x, z - 0.1)), 0.18);
  }
  const m = (x, z) => snap(f, [x, -5, z], 0.06); line(S, 'smile', 'smile', [m(-0.62, 21.12), m(-0.15, 20.9), m(0.35, 20.95), m(0.82, 21.25)], 0.12, 'mouth', 0.12);
  if (look) return;
  const y = J.mouth[1]; const g = field([-1.2, y - 0.9, 19.6], [1.2, y + 0.9, 22], 0.08); g.add(ell([0.78, 0.36, 0.72], [0, y + 0.08, 21.0])); g.sub(rbox([2, 2, 1], [0, y, 22.32], 0.1), 0.1);
  S.surface('mouth', g, { tris: 220, ao: 0, occludes: false, colour: 2, skin: on('mouth'), paint: (p) => { const x = p[0] / 0.78; const z = (p[2] - 21) / 0.72; return Math.hypot(x, z) > 0.88 || z > 0.36 ? { m: 'ink', s: 0.4 } : z > 0.16 ? { m: 'white', s: 1 } : Math.hypot(x / 0.6, (z + 0.6) / 0.42) < 1 ? { m: 'mouth', s: 0.95 } : { m: 'mouth', s: 0.35 }; } });
}

function hair(S, f, R) {
  const jit = (a) => (R() * 2 - 1) * a; const W = on('head');
  // the cap: the skull's own skin pushed out, open over the face
  const c = field([-5.6, -5.4, 19.6], [5.6, 5.4, 29.4], 0.16); c.add(ell([4.75, 4.55, 4.5], [0, 0.1, 24.2])); c.add(ell([4.55, 3.4, 3.4], [0, 1.4, 22.2]), 1.2);
  c.sub({ lo: [-4.2, -6, 18], hi: [4.2, 0.2, 26.6], d: (x, y, z) => Math.max(Math.hypot(x / 3.5, (z - 22.4) / 4.1) * 3.5 - 3.5, y - 0.2) }, 0.3); c.sub(rbox([6, 6, 1], [0, 0, 18.8], 0.1), 0.2);
  const comb = (p) => Math.sin(Math.atan2(p[0], p[1]) * 21 + 0.5 * Math.sin(p[2] * 1.3)); c.warp(c.lo, c.hi, (x, y, z) => 0.06 * comb([x, y, z]));
  S.surface('cap', c, { tris: 1300, crease: 0.5, ao: 0.4, whole: true, skin: W, paint: (p, n, { cav }) => ({ m: 'hair', s: 0.5 + 0.1 * comb(p) + 0.14 * n[2] - 0.4 * cav + 0.12 * ss(1.4, 0.4, Math.abs(p[2] - 25.0)) }) });
  const lock = (name, pts, out, w, tone = 0, seg = 5) => strand(S, name, { pts, out, W: w, seg, m: 'hair', base: 0.42, tipS: 0.66, flank: 0.14, thick: 0.34, full: 0.45, ao: 0.4, tone: tone + jit(0.04), skin: W });
  // the fringe: jagged, parted over her left eye
  for (const [i, [x0, x1, z1, w]] of [[-3.0, -3.5, 23.6, 0.85], [-2.1, -2.3, 24.5, 0.85], [-1.2, -1.1, 24.9, 0.8], [-0.4, 0.2, 24.6, 0.85], [0.7, 1.2, 25.1, 0.8], [1.6, 2.2, 24.7, 0.85], [2.6, 3.3, 24.0, 0.85], [3.3, 3.9, 22.9, 0.8]].entries()) { const p = (x, z, l) => skull.front(x, z, l).p; lock(`fringe ${i}`, [add(p(x0 * 0.7, 27.4, 0.5), [0, 0.3, 0]), p(x0, 26.6, 0.72), p(mix(x0, x1, 0.6), mix(26.6, z1, 0.55), 0.78), p(x1, z1, 0.5)], [x0 * 0.12, -1, 0.3], w); }
  // locks before the ears, down past the jaw
  for (const s of SIDES) { const o = sideOf(s); for (const [i, [x, y, z1, dx, w]] of [[3.7, -2.0, 20.0, 0.25, 0.8], [4.25, -1.1, 19.4, 0.5, 0.85], [4.5, 2.0, 18.8, 0.9, 1.0]].entries()) lock(`side ${s}${i}`, [[o * x * 0.86, y * 0.7, 26.4], [o * x * 1.06, y, 24.2], [o * (x * 1.08 + 0.1), y - 0.1, 21.8], [o * (x + dx), y - 0.3, z1]], [o, y * 0.25 - 0.3, 0.1], w, 0.02, 6); }
  // the back: straight, cut off level and ragged
  for (let r = 0; r < 2; r++) for (let i = 0; i < 11; i++) { const a = mix(-1.95, 1.95, (i + 0.5 * r) / 10.5) + Math.PI; const d = [Math.sin(a), -Math.cos(a), 0]; const k = r ? 1.06 : 1; lock(`back ${r}.${i}`, [add([0, 0.2, 27.0 - r * 1.2], mul(d, 3.4 * k)), add([0, 0.2, 24.6 - r], mul(d, 4.75 * k)), add([0, 0.2, 21.6], mul(d, 4.85 * k)), add([jit(0.25), 0.2, 18.9 + jit(0.5) + 0.5 * r], mul(d, 4.5 * k + 0.2))], d, 0.98, r ? 0.05 : -0.03, 6); }
}

/** A rose of wrapped petals on the axis `up` at `at`: `rings` = [[petals, radius, height, how far the lip curls out, phase, tone], …] from the outside in, and a coil in the heart. */
function rose(S, K, name, { at, up, r: R0, h: H, rings, skin, tris = 230, coil = true, close = 0.62, nu = 11, nv = 9 }) {
  const Z = unit(up); const x = across([1, 0, 0], Z); const y = cross(Z, x); const P = (a, q, z) => add(at, add(add(mul(x, Math.cos(a) * q), mul(y, Math.sin(a) * q)), mul(Z, z)));
  rings.forEach(([n, rr, hh, curl, ph, tone], k) => { for (let i = 0; i < n; i++) {
    const a0 = ph + (i / n) * Math.PI * 2; const span = ((Math.PI * 2) / n) * 0.72;
    const at2 = (u, v) => { const s = u * 2 - 1; const top = 1 - 0.3 * Math.abs(s) ** 2.2; const t = v * top; const bulge = 0.42 + 0.62 * Math.sin(Math.PI * (0.06 + close * t)) ** 0.9; const lip = curl * ss(0.72, 1, v) ** 1.5 * (1 - 0.35 * Math.abs(s)); return P(a0 + s * span * (0.55 + 0.45 * ss(0, 0.4, v)), R0 * rr * bulge + R0 * lip - R0 * 0.09 * s, H * hh * t - H * 0.09 * ss(0.86, 1, v) * (curl > 0.1 ? 1 : 0)); };
    K.sheet(`${name} ${k}.${i}`, { nu, nv, at: at2, thick: () => 0.05 * R0, tris, error: 0.03, colour: 0.8, out: (p) => { const d = sub(p, at); return sub(d, mul(Z, d[0] * Z[0] + d[1] * Z[1] + d[2] * Z[2])); }, ao: 0.4, whole: true, rim: 0.04, skin,
      paint: ({ u, v, back }) => { const s = Math.abs(u * 2 - 1); return back ? { m: 'rose', s: 0.24 + 0.3 * ss(0.5, 1, v) + tone } : { m: 'rose', s: 0.6 + 0.26 * Math.sin(Math.PI * Math.min(1, v * 1.1)) * ss(0.7, 0.1, s) - 0.3 * ss(0.6, 1, s) - 0.2 * ss(0.22, 0, v) + (v > 0.88 ? 0.2 : 0) + tone }; } });
  } });
  if (!coil) return; const r1 = R0 * 0.42;
  K.sheet(`${name} coil`, { nu: nu * 3, nv: 3, at: (u, v) => { const a = u * 13; const q = r1 * (1 - 0.88 * u); return P(a, q * (0.8 + 0.25 * v), H * (0.42 + v * (0.5 - 0.07 * u))); }, thick: () => 0.05 * R0, tris: Math.round(tris * 1.7), error: 0.03, colour: 0.6, out: (p) => sub(p, at), ao: 0.4, whole: true, skin, paint: ({ v, back }) => ({ m: 'rose', s: (back ? 0.2 : 0.36) + 0.5 * ss(0.55, 1, v) }) });
}

function hat(S, K) {
  const W = on('hat'); const at = [0, 0.4, 27.0]; const up = unit([0, 0.1, 1]);
  const f = field([-4, -3.8, 25.8], [4, 4.6, 33.6], 0.3); f.add(ell([3.0, 3.0, 3.0], [0, 0.6, 29.0])); S.surface('bud core', f, { tris: 260, ao: 0.3, whole: true, skin: W, paint: () => ({ m: 'rose', s: 0.16 }) });
  rose(S, K, 'bud', { at, up, r: 4.4, h: 8.8, close: 0.8, skin: W, tris: 260, rings: [[3, 1, 0.9, 0.24, -0.52, 0.06], [3, 0.86, 0.97, 0.16, 0.5, -0.04], [3, 0.66, 0.99, 0.08, 0.0, -0.06]] });
  // the sepals: some lying along the brow, some standing out like small horns of green
  for (const [i, [a, L, el, w]] of [[24, 3.0, 0.3, 0.85], [-24, 3.0, 0.3, 0.85], [66, 3.8, 0.45, 1.0], [-66, 3.8, 0.45, 1.0], [106, 3.6, 0.55, 1.0], [-106, 3.6, 0.55, 1.0], [146, 3.2, 0.5, 1.0], [-146, 3.2, 0.5, 1.0], [180, 3.0, 0.7, 1.0]].entries()) { const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; const r = add([0, 0.4, 27.2], mul(d, 2.9)); leaf(S, `sepal ${i}`, { root: r, tip: add(r, add(mul(d, L * 0.75), [0, 0, L * el])), W: w, bow: [0, 0, -0.5], face: unit(add(mul(d, 0.6), [0, 0, 1])), m: 'leaf', seg: 5, tone: 0.02 * (i % 3), skin: W }); }
}

function staff(S, K) {
  const W = on('handR'); const top = STAFF[3]; const up = unit(sub(STAFF[3], STAFF[2]));
  S.sweep('staff', { pts: STAFF, seg: 16, sides: 7, up: [0, -1, 0], ao: 0.3, whole: true, width: (t) => 0.42 - 0.08 * t, bump: (t, a) => 0.16 * Math.sin(t * 23 + a) * Math.sin(t * 9), paint: ({ top: u, t }) => ({ m: 'bark', s: 0.5 + 0.2 * u + 0.12 * Math.sin(t * 40) }), skin: W });
  rose(S, K, 'staff rose', { at: sub(top, mul(up, 0.3)), up: unit(add(up, [0.05, -0.45, 0])), r: 2.9, h: 4.8, skin: W, tris: 110, nu: 8, nv: 6, rings: [[4, 1, 0.8, 0.42, 0.3, 0.05], [4, 0.84, 0.94, 0.24, 1.0, 0], [3, 0.64, 1.0, 0.1, 0.4, -0.04]] });
  for (const [i, [d, L]] of [[[1, -0.2, -0.35], 2.7], [[-0.9, -0.5, -0.4], 2.5], [[-0.3, 0.9, -0.3], 2.5], [[0.4, -0.9, -0.6], 2.3]].entries()) { const u = unit(d); leaf(S, `staff leaf ${i}`, { root: top, tip: add(top, mul(u, L)), W: 0.75, bow: [0, 0, 0.5], face: across([0, 0, 1], u), m: 'leaf', seg: 5, tone: 0.03, skin: W }); }
  const q = lerp3(STAFF[1], STAFF[2], 0.62); leaf(S, 'staff leaf low', { root: q, tip: add(q, [2.2, -0.4, 1.0]), W: 0.65, bow: [0, 0, 0.4], face: [0, -0.5, 1], m: 'leaf', seg: 5, tone: 0.06, skin: W });
}

function wings(S) {
  // petals in two layers: long ones behind, broad ones before them; two below
  const P = [[[15.4, 6.6, 37.4], 2.9, 'wing', 0.02, 1.0], [[19.6, 6.4, 31.4], 2.9, 'wing', 0.0, 0.5], [[19.0, 5.8, 25.4], 2.7, 'wing', 0.02, 0.0], [[16.6, 5.0, 20.6], 2.4, 'wing', 0, -0.4], [[10.6, 4.6, 32.2], 3.0, 'wing', -0.05, 0.6], [[14.2, 4.6, 26.0], 2.9, 'wing', -0.04, 0.1], [[14.6, 5.2, 9.8], 3.1, 'wing2', 0.02, -0.4], [[10.6, 4.2, 10.4], 2.5, 'wing2', -0.05, -0.2]];
  for (const s of SIDES) { const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; P.forEach(([tip, W, j, tone, bw], i) => { const back = i < 4 || i === 6 ? 0.45 : 0; const root = X([0.9, 1.9 + back, j === 'wing' ? 17.8 : 16.6]); const w = (p) => { const k = ss(0.8, 2.6, Math.abs(p[0])); return [['chest', 1 - k], [`${j}${s}`, k]]; }; veinLeaf(S, `petal ${s}${i}`, { root, tip: X([tip[0], tip[1] + back, tip[2]]), W, face: unit(X([0.3, -1, 0.06])), bow: X([0, 0.7, bw]), cup: 0.12, wide: 0.6, n: 5, slant: 0.2, m: 'petal', tone: tone - 0.05, vein: -0.17, edge: -0.6, fade: 0.28, wave: 0.03, ao: 0.12, thick: 0.14, skin: w, glow: 0.05 }); }); }
}

function motes(S) {
  for (const [i, [x, y, z, r]] of [[-14.6, -2, 15.6, 0.42], [16.4, -1, 17.6, 0.34], [-6.4, -4, 36.4, 0.36], [7.4, -3, 36.0, 0.44], [11.6, -5, 11.4, 0.3], [-12.4, -4, 29.6, 0.3], [5.4, 7, 34.4, 0.36], [-9.2, 8, 12.6, 0.34]].entries()) { const g = field([-1.4, -1.4, -1.4], [1.4, 1.4, 1.4], 0.46); g.add(ell([1, 1, 1], [0, 0, 0])); S.surface(`mote ${i}`, g, { tris: 60, ao: 0, occludes: false, place: placeAt([x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], r), skin: on('motes'), paint: () => ({ m: 'gold', s: 0.6, glow: 0.4 }) }); }
}

export default { build, J };

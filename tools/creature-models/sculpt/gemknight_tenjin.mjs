// Gemknight Tenjin: the crystal knight turned holy. Sculpted (src/sculpt.mjs); its base is still a scad, so this is a body of its own.
//
// From the sprite: slim ivory plate laced with fine gold seams like mended porcelain; a round helm with a peaked brow plate, a dark T of a
// visor and breathing slots; tall gold-edged pauldrons, a tapered breastplate, a pointed fauld and tassets, gold-rimmed knees and
// pointed sabatons; a thin ring of light standing behind the helm; in the right hand a sword of pale gold light, on the left arm a
// great ivory kite shield, gold rim, gold cut lines and a pearl in a gold ring; a long cream cape with mauve folds and a pearly
// green-and-rose edge that blows out to its right, a cowl hanging in a V behind; a few motes of light.
// The stance is the game's: facing -Y, feet planted, the sword's point low on its right, the shield carried at its left.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { pastBend, scaleW } from './lib/parts.mjs';
import { disc, kit, onto } from './lumyth.mjs';

const RAMPS = {
  ivory: [[0, '#4c3c40'], [0.2, '#9a7a6c'], [0.42, '#d6b498'], [0.62, '#f8d8b0'], [0.8, '#ffeac4'], [1, '#fff8e0']],
  gold: [[0, '#4c3010'], [0.3, '#8c6224'], [0.58, '#c99a40'], [0.82, '#f0cc6c'], [1, '#fff0b4']],
  cloth: [[0, '#705460'], [0.25, '#a8848a'], [0.48, '#dcb8a8'], [0.7, '#f8dcb8'], [0.88, '#ffeecc'], [1, '#fff8e4']],
  mint: [[0, '#7aa890'], [0.6, '#bcecc4'], [1, '#e2ffe0']], rose: [[0, '#b08098'], [0.6, '#f8c8d8'], [1, '#ffe6ec']], sky: [[0, '#8890b8'], [0.6, '#c8d0f8'], [1, '#e8ecff']],
  dark: [[0, '#120d0a'], [0.6, '#33291f'], [1, '#5c4c3a']],
  light: [[0, '#d8a840'], [0.4, '#f6dc7c'], [0.75, '#fff4b4'], [1, '#fffee8']],
  pearl: [[0, '#8f9a9c'], [0.5, '#d2dedc'], [0.8, '#f2f8f4'], [1, '#ffffff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------------------

const side = (S) => (S === 'L' ? 1 : -1);
const STEP = { L: 0.7, R: -1.3 };
const legAt = (S, p, k = 1) => [side(S) * p[0], p[1] + STEP[S] * k, p[2]];
export const J = {
  body: [0, 0.2, 17.8], chest: [0, 0.2, 22.4], head: [0, 0.2, 30.0],
  hip: { L: legAt('L', [2.9, 0.2, 17.0], 0), R: legAt('R', [2.9, 0.2, 17.0], 0) },
  knee: { L: legAt('L', [5.0, -1.2, 10.6], 0.6), R: legAt('R', [5.0, -1.2, 10.6], 0.6) },
  ankle: { L: legAt('L', [6.2, 0.4, 3.4]), R: legAt('R', [6.2, 0.4, 3.4]) },
  shoulder: { L: [5.6, 0.2, 28.4], R: [-5.6, 0.2, 28.4] },
  elbow: { L: [8.0, -1.4, 23.0], R: [-7.9, 0.2, 22.8] },
  wrist: { L: [7.6, -5.4, 21.4], R: [-9.4, -2.6, 18.6] },
  halo: [0, 2.6, 34.9],
  cape: [0, 2.6, 28.6], cape2: [0, 5.6, 17.6], capeL: [7.0, 4.4, 17.0], capeR: [-7.0, 4.4, 18.6],
  motes: [[-9, 0, 26], [9, 0, 28]],
};
const foreDir = (s) => unit(sub(J.wrist[s], J.elbow[s]));
export const SWORD = unit([-0.6, -0.42, -0.68]);
/** Which way the shield's face looks. */
export const FACE = unit([0.34, -1, 0.06]);
J.grip = { L: add(J.wrist.L, mul(foreDir('L'), 1.0)), R: add(J.wrist.R, mul(foreDir('R'), 1.3)) };
const SHIELD = add(J.grip.L, [1.5, -1.5, -0.2]);

// ---- weights ----------------------------------------------------------------------------------------------------------------------------

const torsoW = (p) => { const c = ss(18.6, 22.6, p[2]); return [['body', 1 - c], ['chest', c]]; };
const armW = (s, p) => { const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 0.8); return [[`arm${s}`, 1 - f], [`fore${s}`, f]]; };
function legW(p) {
  const s = p[0] >= 0 ? 'L' : 'R'; const th = sub(J.knee[s], J.hip[s]); const t = dot(sub(p, J.hip[s]), th) / dot(th, th);
  const leg = ss(-0.15, 0.2, t); const shin = pastBend(p, J.knee[s], th, sub(J.ankle[s], J.knee[s]), 0.9); const foot = ss(3.6, 2.5, p[2]);
  return [['body', 1 - leg], [`leg${s}`, leg * (1 - shin)], [`shin${s}`, leg * shin * (1 - foot)], [`foot${s}`, leg * shin * foot]];
}
export function capeW(p) {
  const on = ss(29.8, 25.4, p[2]); const s = ss(4.0, 10.5, Math.abs(p[0])) * ss(26.5, 20, p[2]); const low = ss(22.5, 14, p[2]); const k = p[0] > 0 ? 'capeL' : 'capeR';
  return [['chest', 1 - on], ['cape1', on * (1 - s) * (1 - low)], ['cape2', on * (1 - s) * low], [k, on * s]];
}

export function build() {
  const S = sculpture(RAMPS); const K = kit(S, RAMPS); const c = { S, K };
  torso(c); helm(c); halo(c); arms(c); legs(c); sword(c); shield(c); cape(c); motes(c);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.004 });
}

const ivory = (p, n, { cav, ridge }) => ({ m: 'ivory', s: 0.86 - 0.95 * cav + 0.35 * (ridge - 0.33) - 0.16 * ss(0.1, -0.9, n[2]) - 0.1 * ss(0.2, 1, n[1]) });
/** A line of gold let into a plate: `pts` points near the skin, dropped onto it along `dir`. */
function inlay(S, name, f, pts, dir, skin, { w = 0.13, m = 'gold', s = 0.74, off = 0.03, seg = 0, th = 0.1 } = {}) {
  const d = unit(dir); const n = (pts.length - 1) * 4;
  const line = Array.from({ length: n + 1 }, (_, i) => onto(f, sub(spline(pts, i / n), mul(d, 7)), d, off));
  S.sweep(name, { pts: line, seg: seg || n, sides: 3, round: 1, caps: false, up: (t) => f.grad(...spline(line, t)), width: () => w, thick: th, ao: 0.25, paint: ({ top }) => ({ m, s: s + 0.1 * top }), skin });
}

function torso({ S }) {
  const f = field([-5.6, -5, 13], [5.6, 4.6, 32.4], 0.16);
  f.add(ell([4.9, 3.4, 3.4], [0, 0.1, 26.6])); f.add(ell([3.7, 2.7, 3.4], [0, 0, 22.4]), 0.9); f.add(cone([0, -1.4, 27.6], [0, -2.4, 22.6], 1.5, 0.75), 1.4);   // a keel down the breastplate
  f.add(cone([0, 0.2, 29.0], [0, 0.2, 31.2], 2.7, 2.35), 0.5); f.sub(cone([0, 0.1, 31.1], [0, 0.1, 33], 1.9, 2.4), 0.12);                          // the gorget
  f.add(cone([0, 0, 21.0], [0, 0, 20.2], 2.9, 3.1), 0.1); f.add(ell([3.9, 2.95, 0.85], [0, 0, 19.6]), 0.06); f.add(ell([3.9, 2.9, 1.6], [0, 0.1, 18.0]), 0.2);
  S.surface('cuirass', f, { tris: 2000, crease: 0.7, ao: 0.35, skin: torsoW, paint: ivory });
  const F = (name, l, o) => inlay(S, name, f, l.map(([x, z]) => [x, -3, z]), [0, 1, 0], torsoW, o);
  F('seam mid', [[0, 26.8], [0.25, 24.8], [0, 22.6], [0, 20.6]]);
  for (const m of [1, -1]) {
    const X = (l) => l.map(([x, z]) => [x * m, z]);
    F(`seam neck ${m}`, X([[0, 29.0], [1.2, 28.8], [2.6, 29.4]]), { w: 0.2 }); F(`seam a ${m}`, X([[0, 26.8], [1.6, 27.5], [3.4, 27.0]])); F(`seam b ${m}`, X([[0.2, 24.9], [1.7, 25.6], [1.6, 27.5]])); F(`seam c ${m}`, X([[1.7, 25.6], [3.0, 24.9], [3.9, 25.3]]));
    F(`seam d ${m}`, X([[0.1, 23.2], [1.5, 23.7], [3.0, 24.9]])); F(`seam e ${m}`, X([[1.5, 23.7], [1.7, 22.0], [3.0, 21.6]])); F(`seam f ${m}`, X([[0, 21.2], [0.9, 21.8], [1.7, 22.0]]));
    F(`seam belt ${m}`, X([[0, 19.0], [1.6, 19.2], [3.2, 19.7]]), { w: 0.16 });
    inlay(S, `seam back ${m}`, f, [[0.2 * m, 3, 28.4], [1.4 * m, 3, 27.4], [3.0 * m, 3, 27.8]], [0, -1, 0], torsoW);
  }
  // the fauld: a pointed plate down the middle, two tassets, two more round the hips
  const plate = (name, W, H, at, out, joint, tris) => {
    const g = field([-W - 0.6, -1.4, -H - 1], [W + 0.6, 1.2, 1.2], 0.14);
    const e = (x, z) => { const t = clamp(-z / H); const w = W * (t < 0.55 ? 0.86 + 0.14 * Math.sin((t / 0.55) * Math.PI * 0.5) : 1 - ((t - 0.55) / 0.45) ** 1.5); return Math.max(Math.abs(x) - w, z, -z - H); };
    g.add({ d: (x, y, z) => Math.max(e(x, z), Math.abs(y + 0.32 * (1 - (x / W) ** 2)) - 0.24) * 0.8, lo: [-W, -1, -H], hi: [W, 1, 0] });
    const y = mul(unit(out), -1); const z = across([0, 0, 1], y); const place = placeAt(at, [cross(y, z), y, z]);
    S.surface(name, g, { tris, crease: 0.4, ao: 0.4, error: 0.02, colour: 1.2, place, skin: joint, paint: (p, n, q) => (e(p[0], p[2]) > -0.34 && p[2] < -0.3 && n[1] < 0.4 ? { m: 'gold', s: 0.72 + 0.15 * q.ridge } : { m: 'ivory', s: 0.84 - 0.5 * q.cav - 0.16 * ss(0, 1, n[1]) - (p[0] > 0 ? 0.1 : 0) }) });
  };
  plate('fauld', 1.95, 7.0, [0, -3.0, 19.5], [0, -1, 0.1], () => [['body', 1]], 260);
  for (const [s, m] of [['L', 1], ['R', -1]]) {
    plate(`tasset ${s}`, 2.25, 6.6, [3.1 * m, -2.3, 19.1], [0.62 * m, -1, 0.34], () => [['body', 0.4], [`leg${s}`, 0.6]], 240);
    plate(`tasset side ${s}`, 2.0, 5.8, [4.1 * m, 0.4, 19.1], [1.0 * m, 0.1, 0.36], () => [['body', 0.4], [`leg${s}`, 0.6]], 200);
  }
}

function helm({ S }) {
  const hs = () => [['head', 1]];
  const f = field([-4.6, -5.6, 28.8], [4.6, 4.8, 38.8], 0.12);
  f.add(ell([3.35, 3.6, 3.7], [0, 0.1, 34.2])); f.add(cone([0, 0.2, 33.4], [0, 0.2, 30.8], 3.3, 3.05), 0.3);
  f.add(cone([0, -1.6, 33.0], [0, -2.1, 30.9], 2.45, 1.95), 0.5);                              // the face guard, coming to an edge
  f.add(cone([0, -3.5, 32.8], [0, -3.75, 30.9], 0.55, 0.45), 0.7);
  // the brow plate: a peaked shell a step above the dome, its lower edge the top of the visor
  f.add({ d: (x, y, z) => { const ax = Math.abs(x); return Math.max(ell([3.6, 3.95, 3.95], [0, 0.0, 34.15]).d(x, y, z), 33.72 + 0.2 * ax - z, z - (37.6 - 1.05 * ax), y - 0.4) * 0.9; }, lo: [-3.6, -4, 33.4], hi: [3.6, 0.4, 38] }, 0.05);
  f.add(cone([0, -3.55, 35.9], [0, -4.1, 33.9], 0.3, 0.42), 0.5);
  const sl = 9 * DEG; const B = (m) => [[Math.cos(sl), 0, m * Math.sin(sl)], [0, 1, 0], [-m * Math.sin(sl), 0, Math.cos(sl)]];
  for (const m of [1, -1]) {
    f.sub(rbox([1.25, 2.2, 0.27], [1.55 * m, -3.6, 33.35], 0.05, B(m)), 0.03);                  // the eye slits
    for (const [x, h] of [[0.85, 0.75], [1.4, 0.7], [1.95, 0.55]]) f.sub(rbox([0.11, 1.6, h], [x * m, -3.8, 31.6], 0.04), 0.03);
  }
  f.sub(rbox([0.24, 1.6, 1.25], [0, -4.2, 32.2], 0.05), 0.03);                                  // and the nasal, a dark T
  f.sub(ell([2.75, 2.95, 3.2], [0, 0.2, 33.4]), 0.05);                                         // hollow
  S.surface('helm', f, { tris: 3000, crease: 0.45, ao: 0.35, error: 0.015, colour: 1.0, whole: true, skin: hs, keep: (p) => Math.hypot(p[0] / 2.85, (p[1] - 0.2) / 3.05, (p[2] - 33.4) / 3.3) > 1.0, paint: (p, n, q) => ({ m: 'ivory', s: 0.92 - 0.55 * q.cav + 0.3 * (q.ridge - 0.33) - 0.14 * ss(0.1, -0.9, n[2]) - 0.1 * ss(0.2, 1, n[1]) }) });
  const v = field([-3.2, -3.4, 30], [3.2, 3.4, 37], 0.3); v.add(ell([2.85, 3.05, 3.3], [0, 0.2, 33.4]));
  S.surface('helm dark', v, { tris: 160, ao: 0, whole: true, skin: hs, paint: () => ({ m: 'dark', s: 0.2 }) });
  const G = (name, l, dir, o) => inlay(S, name, f, l, dir, hs, o);
  for (const m of [1, -1]) {
    G(`helm brow ${m}`, [[0.12 * m, -4, 34.0], [1.4 * m, -4, 34.25], [2.8 * m, -3, 34.6]], [0, 1, 0], { w: 0.16 }); G(`helm peak ${m}`, [[0.1 * m, -3, 37.0], [1.15 * m, -3, 35.9], [0.3 * m, -4, 34.3]], [0, 1, 0]);
    G(`helm side ${m}`, [[3 * m, -1.7, 34.7], [3 * m, -0.6, 36.0], [3 * m, 1.0, 36.5]], [-m, 0, 0]); G(`helm cheek ${m}`, [[3 * m, -1.9, 32.7], [3 * m, -1.5, 31.8], [3 * m, -1.6, 31.0]], [-m, 0, 0]);
    G(`helm ear ${m}`, [[3 * m, 0.7, 36.2], [3 * m, 0.9, 33.6], [3 * m, 0.6, 31.2]], [-m, 0, 0]); G(`helm back ${m}`, [[0.3 * m, 3, 37.0], [1.6 * m, 3, 34.8], [1.1 * m, 3, 31.8]], [0, -1, 0]);
  }
  S.sweep('helm collar', { pts: Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2.03 + Math.PI; return [Math.sin(a) * 3.2, -0.1 - Math.cos(a) * 3.35 - 0.45 * Math.max(0, Math.cos(a)) ** 3, 30.45 - 0.3 * Math.max(0, Math.cos(a))]; }), seg: 24, sides: 5, caps: false, up: [0, 0, 1], width: () => 0.24, ao: 0.4, paint: ({ top }) => ({ m: 'gold', s: 0.68 + 0.16 * top }), skin: hs });
}

function halo({ S }) {
  const c = J.halo; const r = 5.5;
  S.sweep('halo', { pts: Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2.02 + Math.PI; return add(c, [Math.sin(a) * r, 0, Math.cos(a) * r]); }), seg: 44, sides: 6, caps: false, up: [0, -1, 0], width: () => 0.27, thick: 0.2, ao: 0, occludes: false, paint: ({ side: x }) => ({ m: 'light', s: 0.62 + 0.2 * Math.abs(x), glow: 0.4 }), skin: () => [['halo', 1]] });
}

function arms({ S }) {
  // the pauldron, built on the left: a cap over two lames, a tall gold-edged collar standing up against the helm
  const g = field([2.2, -4, 23.4], [10.4, 4.4, 33.6], 0.15);
  const A = [[0.88, 0, 0.47], [0, 1, 0], [-0.47, 0, 0.88]];
  g.add(ell([2.75, 2.8, 2.1], [6.1, 0.2, 29.0], A)); g.add(ell([2.6, 2.65, 1.5], [6.9, 0.2, 27.6], A), 0.04); g.add(ell([2.4, 2.5, 1.3], [7.4, 0.2, 26.3], A), 0.04);
  g.sub(ell([2.3, 2.3, 3.0], [6.2, 0.2, 24.6], A), 0.12);
  const collar = field([2.2, -4, 28], [6.6, 4.4, 33.8], 0.14);
  collar.add({ d: (x, y, z) => { const q = Math.hypot((y - 0.2) / 2.7); const top = 32.6 - 2.3 * q * q; const X = 4.0 - 0.28 * (z - 29); return Math.max(Math.abs(x - X) - 0.24, z - top, 29.0 - z, Math.abs(y - 0.2) - 2.7) * 0.85; }, lo: [2.6, -2.6, 29], hi: [5, 3, 33] });
  const v = field([-2.6, -2.2, -2.6], [2.6, 6.2, 2.6], 0.14);                                 // vambrace, in the forearm's frame
  v.add(cone([0, -0.2, 0], [0, 4.2, 0], 1.45, 1.15)); v.add(cone([0, 3.6, 0], [0, 4.4, 0], 1.25, 1.55), 0.08); v.add(ell([1.5, 1.3, 1.5], [0, -0.3, 0]), 0.1); v.add(cone([0, -0.6, 1.0], [0, -0.7, 2.1], 0.7, 0.1), 0.25); v.add(cone([0, 0.6, 0.6], [0, 3.6, 0.35], 1.0, 0.9), 0.12);
  // a gauntlet closed round a grip: x along what it holds
  const f = field([-2.8, -1.8, -2.4], [2.8, 3.8, 2.2], 0.13);
  f.add(rbox([1.4, 1.15, 0.85], [0, 0.5, 0.3], 0.6)); for (let i = 0; i < 4; i++) { const x = 1.1 - i * 0.73; const y = 1.4; const q = [[x, y - 0.8, 0.85], [x, y, 0.85], [x, y + 0.75, 0.1], [x, y + 0.35, -0.95], [x, y - 0.7, -1.1]]; const r = [0.46, 0.5, 0.45, 0.42, 0.38]; for (let j = 0; j < 4; j++) f.add(cone(q[j], q[j + 1], r[j], r[j + 1]), 0.04); }
  f.add([cone([1.3, 0, -0.2], [1.6, 1.1, -0.9], 0.52, 0.48), cone([1.6, 1.1, -0.9], [0.7, 1.8, -1.4], 0.45, 0.28)], 0.12);
  for (const s of ['L', 'R']) {
    const m = side(s); const [a, e] = [J.shoulder[s], J.elbow[s]]; const mir = placeAt([0, 0, 0], [[m, 0, 0], [0, 1, 0], [0, 0, 1]]);
    const sh = () => [['chest', 0.5], [`arm${s}`, 0.5]];
    S.surface(`pauldron ${s}`, g, { tris: 680, crease: 0.5, ao: 0.4, error: 0.025, place: mir, skin: sh, paint: ivory });
    S.surface(`collar ${s}`, collar, { tris: 200, crease: 0.4, ao: 0.4, error: 0.02, colour: 1.2, place: mir, skin: () => [['chest', 0.8], [`arm${s}`, 0.2]], paint: (p, n) => { const q = (p[1] - 0.2) / 2.7; return p[2] > 32.6 - 2.3 * q * q - 0.75 || Math.abs(p[1] - 0.2) > 2.1 ? { m: 'gold', s: 0.7 + 0.12 * n[2] } : { m: 'ivory', s: n[0] > 0 ? 0.8 : 0.5 }; } });
    const G = (name, l0, o) => { const n = (l0.length - 1) * 4; const l = Array.from({ length: n + 1 }, (_, i) => spline(l0, i / n)); const q = l.map((p) => { const d = unit(sub([6.6, 0.2, 27.7], p)); return onto(g, sub(p, mul(d, 4)), d, 0.03); }).map((p) => mir.p(p)); S.sweep(`${name} ${s}`, { pts: q, seg: n, sides: 3, round: 1, caps: false, up: (t) => sub(spline(q, t), mir.p([6.6, 0.2, 27.7])), width: () => o ?? 0.13, thick: 0.1, ao: 0.25, paint: ({ top }) => ({ m: 'gold', s: 0.7 + 0.12 * top }), skin: sh }); };
    G('pauldron rim', [[7.6, -2.6, 25.6], [8.9, -1.4, 25.3], [9.5, 0.2, 25.1], [8.9, 1.8, 25.3], [7.6, 3.0, 25.6]], 0.17);
    G('pauldron a', [[5.2, -2, 30.4], [6.6, -2.4, 29.4], [8.6, -1.6, 29.0]]); G('pauldron b', [[6.6, -2.4, 29.4], [6.4, -2.6, 28.0], [7.0, -2.6, 26.8]]); G('pauldron c', [[8.6, -1.4, 29.4], [9.2, 0, 28.4], [9.3, 1.0, 26.8]]); G('pauldron d', [[6.2, 2.4, 30], [7.2, 2.8, 28.6], [6.8, 2.8, 27.0]]);
    S.sweep(`upper arm ${s}`, { pts: [a, lerp3(a, e, 0.6), e], seg: 5, sides: 8, up: [0, -1, 0], width: (t) => 1.5 - 0.15 * t, ao: 0.5, paint: ({ t, a: q }) => ({ m: 'cloth', s: 0.24 + 0.12 * Math.sin(t * 40) * Math.cos(q * 4) }), skin: (p) => armW(s, p) });
    const y = foreDir(s); const z = across(s === 'L' ? [1, 0.2, 0.2] : [-1, 0.3, 0.3], y); const pl = placeAt(e, [cross(y, z), y, z]);
    S.surface(`vambrace ${s}`, v, { tris: 480, crease: 0.45, ao: 0.4, place: pl, skin: () => [[`fore${s}`, 1]], paint: ivory });
    for (const [i, [t, r]] of [[0.35, 1.52], [4.15, 1.52]].entries()) S.sweep(`cuff ${s}${i}`, { pts: Array.from({ length: 11 }, (_, k) => { const q = (k / 10) * Math.PI * 2; return pl.p([Math.cos(q) * r, t, Math.sin(q) * r]); }), seg: 14, sides: 4, caps: false, up: y, width: () => 0.14, ao: 0.3, paint: () => ({ m: 'gold', s: 0.74 }), skin: () => [[`fore${s}`, 1]] });
    const gx = s === 'R' ? SWORD : unit([0.2, 0.1, 1]); const gy = across(y, gx); let gz = cross(gx, gy); if (dot(gz, [m, 0.2, 0.2]) < 0) gz = mul(gz, -1);
    S.surface(`gauntlet ${s}`, f, { tris: 480, crease: 0.4, ao: 0.4, place: placeAt(sub(J.grip[s], mul(gy, 1.3)), [gx, gy, gz]), skin: () => [[`hand${s}`, 1]], paint: ivory });
  }
}

function legs({ S }) {
  const f = field([-9.4, -7.6, -0.4], [9.4, 4.4, 18.6], 0.17);
  for (const s of ['L', 'R']) {
    const m = side(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]];
    f.add(cone(h, k, 2.35, 1.6)); f.add(cone(add(lerp3(h, k, 0.15), [0, -0.4, 0]), add(lerp3(h, k, 0.74), [0, -0.3, 0]), 2.4, 2.1), 0.04);
    f.add(ell([1.95, 1.9, 1.75], add(k, [0, -0.4, 0])), 0.04); f.add(cone(add(k, [m * 1.2, 0.2, 0]), add(k, [m * 2.7, 0.9, 0.4]), 0.9, 0.12), 0.3);   // the poleyn and its wing
    f.add(cone(add(k, [0, -0.2, -1.6]), add(a, [0, 0, 0.6]), 2.0, 1.35), 0.04); f.add(ell([1.3, 1.5, 2.3], add(lerp3(k, a, 0.34), [0, 0.5, 0])), 0.4); f.add(cone(add(lerp3(k, a, 0.2), [0, -1.3, 0]), add(lerp3(k, a, 0.9), [0, -0.9, 0]), 0.45, 0.35), 0.5);
    f.add(cone(add(a, [0, 0, 0.3]), add(a, [0, 0, -0.6]), 1.3, 1.65), 0.08);
    const u = m * 0.22; const P = (d, x = 0) => [a[0] + u * d + x, a[1] - d, 0];
    f.add(ell([1.6, 2.1, 1.35], add(P(0.7), [0, 0, 1.2])), 0.1); f.add(cone(add(P(1.6), [0, 0, 1.0]), add(P(4.6), [0, 0, 0.45]), 1.35, 0.22), 0.25); f.add(ell([1.2, 1.1, 1.0], add(P(-0.9), [0, 0, 1.0])), 0.4);
  }
  f.sub(rbox([12, 12, 3], [0, 0, -3], 0.05), 0.1);
  S.surface('legs', f, { tris: 2600, crease: 0.6, ao: 0.4, error: 0.025, skin: legW, paint: ivory });
  for (const s of ['L', 'R']) {
    const m = side(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const F = (name, l, o) => inlay(S, `${name} ${s}`, f, l.map(([p, x, z]) => add(p, [x * m, -1.5, z])), [0, 1, 0], legW, o);
    F('knee top', [[k, -1.2, 1.1], [k, 0, 1.45], [k, 1.2, 1.1]], { w: 0.15 }); F('knee low', [[k, -1.3, -1.2], [k, 0, -1.65], [k, 1.3, -1.2]], { w: 0.17 }); const mid = lerp3(h, k, 0.5);
    F('cuisse', [[mid, -1.2, 1.4], [mid, 0.2, 0.4], [mid, 1.2, 1.0]]); F('cuisse b', [[mid, 0.2, 0.4], [mid, 0.1, -0.9], [mid, -0.7, -1.7]]);
    const c = lerp3(k, a, 0.55); F('greave', [[c, -0.7, 2.0], [c, -0.1, 0.4], [c, -0.6, -1.6]]); F('greave b', [[c, -0.1, 0.4], [c, 0.8, -0.4], [c, 0.7, -1.8]]); F('ankle', [[a, -1.2, 0.35], [a, 0, 0.1], [a, 1.2, 0.35]], { w: 0.15 });
    inlay(S, `toe ${s}`, f, [[a[0] - 0.8 + m * 0.55, a[1] - 2.5, -3], [a[0] + m * 0.65, a[1] - 3.0, -3], [a[0] + 0.8 + m * 0.55, a[1] - 2.5, -3]], [0, 0, -1], legW, { w: 0.12 });
  }
}

function sword({ S }) {
  const X = SWORD; const Z = across([0, -0.75, 0.6], X); const Y = cross(Z, X); const place = placeAt(J.grip.R, [X, Y, Z]); const P = (p) => place.p(p); const skin = () => [['sword', 1]];
  S.sweep('sword blade', { pts: [P([1.9, 0, 0]), P([8, 0, 0]), P([14, 0, 0]), P([18.6, 0, 0])], seg: 16, sides: 8, round: 0.4, caps: false, up: Z, width: (t) => (t < 0.88 ? 1.18 - 0.16 * t : 1.04 * ((1 - t) / 0.12) ** 0.75) + 0.02, thick: (t) => 0.34 * (1 - 0.5 * t), ao: 0, occludes: false, paint: ({ side: x, top }) => ({ m: 'light', s: Math.abs(x) < 0.3 ? 0.42 : Math.abs(x) < 0.8 ? 0.7 : 0.98 - 0.05 * top, glow: 0.4 }), skin });
  const br = ({ top, t }) => ({ m: 'gold', s: 0.62 + 0.22 * top + 0.06 * Math.sin(t * 50) });
  S.sweep('sword guard', { pts: [[2.5, -2.9, 0], [1.8, -1.6, 0], [1.6, 0, 0], [1.8, 1.6, 0], [2.5, 2.9, 0]].map(P), seg: 12, sides: 6, up: Z, width: (t) => 0.38 + 0.3 * Math.exp(-(((t - 0.5) / 0.12) ** 2)) + 0.16 * (Math.abs(t - 0.5) > 0.42 ? 1 : 0), ao: 0.3, paint: br, skin });
  S.sweep('sword grip', { pts: [[1.5, 0, 0], [-1, 0, 0], [-3.6, 0, 0]].map(P), seg: 12, sides: 6, up: Z, width: () => 0.38, bump: (t, a) => 0.12 * Math.sin(t * 50 + a), ao: 0.4, paint: ({ t, a }) => ({ m: 'gold', s: 0.4 + 0.2 * Math.sin(t * 50 + a) }), skin });
  S.sweep('sword pommel', { pts: [[-3.4, 0, 0], [-4.0, 0, 0], [-4.7, 0, 0]].map(P), seg: 5, sides: 7, up: Z, width: (t) => 0.4 + 0.42 * Math.sin(Math.PI * t), ao: 0.3, paint: br, skin });
}

/** The kite shield, in its own frame: x across, z up, its face to -y. */
const KITE = [[0, 11.6], [5.9, 4.7], [5.5, -5.2], [0, -11.8]];
const kiteD = (x, z) => { const ax = Math.abs(x); let d = -9; for (let i = 0; i < 3; i++) { const [a, b] = [KITE[i], KITE[i + 1]]; const e = [b[0] - a[0], b[1] - a[1]]; const l = Math.hypot(...e); d = Math.max(d, ((ax - a[0]) * -e[1] + (z - a[1]) * e[0]) / l); } return d; };
function shield({ S, K }) {
  const y = mul(FACE, -1); const z = across([0.03, 0, 1], y); const place = placeAt(SHIELD, [cross(y, z), y, z]); const skin = () => [['shield', 1]];
  const dome = (x, zz) => -0.95 * (1 - (x / 7.4) ** 2 - 0.35 * (zz / 12) ** 2) - 0.45 * Math.max(0, 1 - Math.abs(x) / 2.2);   // bowed out, with a keel down the middle
  const f = field([-6.8, -2.6, -12.8], [6.8, 1.4, 12.6], 0.2);
  f.add({ d: (x, yy, zz) => Math.max(kiteD(x, zz) + 0.5, Math.abs(yy - dome(x, zz)) - 0.26) * 0.85, lo: [-6, -2, -12], hi: [6, 1, 12] });
  S.surface('shield face', f, { tris: 700, crease: 0.6, ao: 0.4, error: 0.03, place, skin, paint: (p, n) => (n[1] > 0.3 ? { m: 'ivory', s: 0.34 } : { m: 'ivory', s: 0.9 - (p[0] * n[2] > 0 ? 0.02 : 0) - 0.16 * ss(0, 0.35, n[0]) - 0.06 * ss(4, -10, p[2]) }) });
  const r = field([-7, -2.8, -13], [7, 1.6, 12.8], 0.2);
  r.add({ d: (x, yy, zz) => { const k = kiteD(x, zz); return Math.max(k, -k - 0.95, Math.abs(yy - dome(x, zz) + 0.1) - 0.46) * 0.85; }, lo: [-6, -2, -12], hi: [6, 1, 12] });
  S.surface('shield rim', r, { tris: 760, crease: 0.6, ao: 0.4, error: 0.03, place, skin, paint: (p, n, q) => ({ m: 'gold', s: 0.74 + 0.2 * q.ridge - 0.12 * ss(0, 1, n[0]) - 0.2 * ss(0.2, 1, n[1]) - 0.4 * q.cav }) });
  const at = (x, zz, o = 0.3) => place.p([x, dome(x, zz) - o, zz]); const up = place.n([0, -1, 0]);
  const line = (name, l, w = 0.13) => S.sweep(name, { pts: l.map(([x, zz]) => at(x, zz)), seg: Math.max(4, l.length * 3), sides: 4, round: 0.7, caps: false, up, width: () => w, thick: 0.1, ao: 0.2, paint: ({ top }) => ({ m: 'gold', s: 0.68 + 0.14 * top }), skin });
  for (const m of [1, -1]) { line(`cut a ${m}`, [[2.0 * m, 2.6], [2.6 * m, 4.6], [4.9 * m, 4.6]]); line(`cut b ${m}`, [[2.6 * m, 4.6], [2.2 * m, 6.4], [3.0 * m, 7.2]]); line(`cut c ${m}`, [[2.1 * m, -1.9], [3.0 * m, -4.0], [4.7 * m, -5.0]]); line(`cut d ${m}`, [[3.0 * m, -4.0], [2.3 * m, -6.2], [2.9 * m, -7.6]]); }
  line('cut keel top', [[0, 3.6], [0, 7.0], [0, 10.0]], 0.09); line('cut keel low', [[0, -2.4], [0, -6], [0, -10.2]], 0.09);
  const c = [0, 0.5];
  for (const [rr, w] of [[2.75, 0.42], [1.95, 0.2]]) S.sweep(`boss ring ${rr}`, { pts: Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI * 2.02; return place.p([c[0] + Math.cos(a) * rr, dome(0, c[1]) - 0.34 + 0.02 * rr, c[1] + Math.sin(a) * rr]); }), seg: 28, sides: 6, caps: false, up, width: () => w, thick: 0.36, ao: 0.3, paint: ({ top, side: x }) => ({ m: 'gold', s: 0.62 + 0.25 * top + 0.06 * x }), skin });
  K.sheet('pearl', { nu: 24, nv: 24, back: false, out: up, tris: 220, error: 0.01, ao: 0.1, skin, at: (u, v) => { const [a, b] = disc(u, v); const q = Math.min(1, Math.hypot(a, b)); return place.p([c[0] + a * 1.85, dome(0, c[1]) - 0.3 - 0.85 * Math.sqrt(1 - q * q), c[1] + b * 1.85]); }, thick: () => 0, paint: ({ u, v }) => { const [a, b] = disc(u, v); const g = Math.hypot(a + 0.32, b - 0.36); const q = Math.hypot(a, b); return g < 0.3 ? { m: 'pearl', s: 1, glow: 0.2 } : q > 0.62 && a > 0.1 ? { m: b > 0 ? 'mint' : 'rose', s: 0.6 } : { m: 'pearl', s: 0.86 - 0.4 * q }; } });
}

/** The cape: gathered at the shoulders, blown out to its right, the hem rippling. */
export function capeAt(u, v) {
  const s = u * 2 - 1; const as = Math.abs(s); const th = s * 96 * DEG;
  const top = [Math.sin(th) * 5.2, 1.0 + Math.cos(th) * 2.4, 29.6 - 0.8 * (1 - as)];
  const blow = ss(0.1, -1, s);                                       // the right side flies
  const hem = [s * (13.6 + 5.8 * blow), 5.4 + 2.6 * (1 - as * as) + 1.2 * blow, 5.2 + 1.2 * as + 9.6 * blow ** 2.2 + 1.0 * Math.sin(s * 8 + 0.6)];
  const k = v ** 1.15; const p = [mix(top[0], hem[0], k), mix(top[1], hem[1], v ** 0.8), mix(top[2], hem[2], v ** (1 + 0.35 * blow))];
  const bell = Math.sin(Math.PI * v); const amp = 0.8 * v ** 1.1;
  return add(p, [0.25 * amp * Math.cos(s * 17), amp * (Math.sin(s * 17 + 0.5) + 0.2 * Math.sin(s * 31 + 2)) + 0.7 * bell * (1 - as), 3.4 * blow * bell]);
}
function cape({ S, K }) {
  K.sheet('cape', {
    nu: 130, nv: 60, at: capeAt, thick: () => 0.3, rim: 0.015, out: (p) => [p[0] * 0.3, 1, 0.2], tris: 3600, error: 0.012, colour: 0.9, ao: 0.6, skin: capeW,
    paint: ({ u, v, back }) => {
      const s = u * 2 - 1; const edge = Math.min(1 - Math.abs(s), 9) * 13;                    // how far from the side edges, in units
      const w = Math.sin(s * 17 + 0.5) + 0.2 * Math.sin(s * 31 + 2); const f = back ? -w : w;
      if (v > 0.1 && edge < 2.6 && edge > 0.35) { const b = (edge - 0.35) / 2.25; return b < 0.33 ? { m: 'sky', s: 0.75 } : b < 0.7 ? { m: 'mint', s: 0.72 } : { m: 'rose', s: 0.78 }; }
      return { m: 'cloth', s: (back ? 0.56 : 0.76) + 0.26 * f * ss(0.05, 0.4, v) + 0.06 * Math.sin(s * 60) };
    },
  });
  // the cowl: soft folds hanging in a V between the shoulders
  for (const [i, [d, y, w]] of [[1.4, 4.3, 1.0], [3.0, 5.1, 1.1], [4.8, 6.0, 1.2]].entries()) S.sweep(`cowl ${i}`, { pts: [[-4.8, 1.8, 29.8], [-2.6, y - 0.6, 29.0 - d * 0.62], [0, y, 28.6 - d], [2.6, y - 0.6, 29.0 - d * 0.62], [4.8, 1.8, 29.8]], seg: 18, sides: 6, round: 0.8, up: (t, tan) => across([0, 1, 0.35], tan), width: (t) => 0.35 + w * Math.sin(Math.PI * t) ** 0.7, thick: (t) => 0.3 + 0.35 * Math.sin(Math.PI * t), ao: 0.6, paint: ({ side: x, top }) => ({ m: 'cloth', s: 0.72 + 0.16 * top - 0.18 * Math.abs(x) }), skin: () => [['chest', 0.8], ['cape1', 0.2]] });
  // the round clasps in front of the shoulders
  for (const m of [1, -1]) { const e = field([-1.2, -1.2, -1.2], [1.2, 1.2, 1.2], 0.12); e.add(ell([0.88, 0.7, 0.88], [0, 0, 0])); S.surface(`clasp ${m}`, e, { tris: 120, ao: 0.3, place: placeAt([3.9 * m, -2.5, 28.0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), skin: () => [['chest', 1]], paint: (p, n) => ({ m: 'ivory', s: 0.8 + 0.2 * n[2] }) }); }
}

function motes({ K }) {
  [[-12.5, -2, 31, 0.5, 0], [-15.5, 1, 11, 0.4, 0], [-6.5, 3, 36.5, 0.35, 0], [-11, -4, 23.5, 0.32, 0], [7.4, 1, 37.4, 0.5, 1], [15.4, -3, 30.5, 0.42, 1], [16.4, -1, 20, 0.34, 1], [12.5, 2, 34, 0.3, 1]].forEach(([x, y, z, r, k], i) => K.star(`mote ${i}`, { at: [x, y, z], out: [0.3, -1, 0.1], up: [0, 0, 1], r, inner: 0.42, points: 4, h: r * 0.42, m: 'light', s: 0.9, lo: 0.2, glow: 0.6, skin: () => [[`motes${k + 1}`, 1]] }));
}

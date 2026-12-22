// Hollowmane Rage: Hollowmane torn open by fury. Sculpted (src/sculpt.mjs); its base is still a scad, so this is a body of its own.
//
// From the sprite: a crouching beast in black chitin over maroon flesh; a beast's skull for a face, split by glowing red cracks, slits of red
// for eyes, the jaw hanging open on a black throat full of teeth; one pair of horns sweeping up, one curling out and down, spines between;
// a huge white and grey mane streaked with blood that pours over the back to the knees; long bone blades raking up and out from behind
// the shoulders, spikes on the pauldrons; the heart gem burst into a red star of cracks; long arms with serrated scythes of bone
// and maroon along the forearms, a red vein in each, small hooked hands; bone spikes on the knees, bone claws, and crimson and
// violet fire round the feet, the scythes and the mane. The stance is the game's: facing -Y, crouched on planted feet, blades out.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { clump, pastBend, scaleW } from './lib/parts.mjs';
import { kit, onto } from './lumyth.mjs';

const RAMPS = {
  shell: [[0, '#040405'], [0.3, '#151417'], [0.58, '#2e2c30'], [0.8, '#544f54'], [1, '#8c858a']],
  flesh: [[0, '#0e0408'], [0.3, '#2c1018'], [0.6, '#54242e'], [0.85, '#7c4048'], [1, '#a86a6e']],
  bone: [[0, '#2a201c'], [0.22, '#6e6054'], [0.45, '#b8a27e'], [0.7, '#ecd8a8'], [0.88, '#fff0c8'], [1, '#fff9e4']],
  horn: [[0, '#0a0809'], [0.35, '#2c2626'], [0.65, '#574c4a'], [0.88, '#8c7e76'], [1, '#c4b6a8']],
  mane: [[0, '#2e2834'], [0.2, '#746a76'], [0.42, '#b2a6aa'], [0.62, '#e8dcd4'], [0.82, '#fff6ea'], [1, '#fffdf6']],
  blood: [[0, '#1e0410'], [0.3, '#5a0a20'], [0.6, '#a41430'], [0.85, '#dc2c40'], [1, '#ff7478']],
  rune: [[0, '#70040e'], [0.4, '#d40e1c'], [0.7, '#ff2c30'], [1, '#ff9a88']],
  fire: [[0, '#380a34'], [0.35, '#741450'], [0.65, '#c81c40'], [0.88, '#ff3c40'], [1, '#ff9a7c']],
  eye: [[0, '#a00412'], [0.5, '#ff1c2c'], [1, '#ffb090']],
  ink: [[0, '#020102'], [1, '#160c10']],
  mouth: [[0, '#0c0206'], [1, '#64101e']],
};

// ---- the skeleton's numbers -----------------------------------------------------------------------------------------------------------

const side = (S) => (S === 'L' ? 1 : -1);
const STEP = { L: 0.9, R: -1.7 };
const legAt = (S, p, k = 1) => [side(S) * p[0], p[1] + STEP[S] * k, p[2]];
const LR = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  body: [0, 1.4, 14.6], chest: [0, 0.2, 19.6], head: [0, -5.2, 27.2],
  hip: { L: legAt('L', [3.7, 1.4, 13.8], 0), R: legAt('R', [3.7, 1.4, 13.8], 0) }, knee: { L: legAt('L', [8.0, -3.0, 9.8], 0.6), R: legAt('R', [8.0, -3.0, 9.8], 0.6) }, ankle: { L: legAt('L', [8.8, 1.2, 4.2]), R: legAt('R', [8.8, 1.2, 4.2]) },
  shoulder: LR([7.4, -1.8, 25.6]), elbow: LR([11.8, -1.4, 19.8]), wrist: LR([12.2, -5.8, 14.6]),
  crest: [0, -5.4, 33.0], mane: [[0, 0.6, 31.0], [0, 5.0, 26.0], [0, 6.8, 18.4]], maneSide: LR([4.4, -4.0, 30.0]), spine: LR([5.2, 3.0, 27.4]),
  flame: { footL: legAt('L', [9.0, 0, 1]), footR: legAt('R', [9.0, 0, 1]), bladeL: [17.0, 0, 12], bladeR: [-17.0, 0, 12] },
};
export const HEAD = { at: [0, -8.6, 29.4], pitch: 13 };
const HK = 1.18;
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HK);
/** How far the jaw hangs open in the model (degrees); the rig closes it from there. */
export const GAPE = 30;
const JAW = [0, 0.2, -1.5];
J.jaw = headPlace.p(JAW);
J.eye = { L: headPlace.p([1.55, -3.0, 0.55]), R: headPlace.p([-1.55, -3.0, 0.55]) };
const foreDir = (s) => unit(sub(J.wrist[s], J.elbow[s]));

// ---- weights ----------------------------------------------------------------------------------------------------------------------------------

const torsoW = (p) => { const c = ss(16.2, 21.2, p[2]); const h = ss(25.6, 28.4, p[2]) * ss(-1.6, -5.2, p[1]); return [['body', 1 - c], ['chest', c * (1 - h)], ['head', c * h]]; };
const armW = (s, p) => { const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 1.2); return [[`arm${s}`, 1 - f], [`fore${s}`, f]]; };
function legW(p) {
  const s = p[0] >= 0 ? 'L' : 'R'; const o = s === 'L' ? 'R' : 'L'; const th = sub(J.knee[s], J.hip[s]); const t = dot(sub(p, J.hip[s]), th) / dot(th, th);
  const leg = ss(-0.2, 0.42, t) * ss(16.8, 13.8, p[2]); const shin = pastBend(p, J.knee[s], th, sub(J.ankle[s], J.knee[s]), 1.4); const foot = shin * pastBend(p, J.ankle[s], sub(J.ankle[s], J.knee[s]), [0, -0.5, -1], 0.8); const mid = 0.5 * ss(1.6, 0, Math.abs(p[0]));
  return [['body', 1 - leg], [`leg${s}`, leg * (1 - shin) * (1 - mid)], [`leg${o}`, leg * (1 - shin) * mid], [`shin${s}`, leg * (shin - foot)], [`foot${s}`, leg * foot]];
}
const maneW = (p, t) => {
  const k = ss(0.08, 0.9, t); const back = ss(-4.2, 0.6, p[1]); const a = ss(30.6, 26.4, p[2]); const b = ss(24.0, 17.6, p[2]); const s = p[0] > 0 ? 'maneL' : 'maneR'; const wide = ss(2.0, 5.0, Math.abs(p[0]));
  return [['head', (1 - back) * (1 - 0.7 * k)], ['crest', (1 - back) * 0.7 * k * (1 - wide)], [s, (1 - back) * 0.7 * k * wide], ['chest', back * (1 - a) * 0.35], ['mane1', back * ((1 - a) * 0.65 + a * (1 - b) * 0.3)], ['mane2', back * (a * (1 - b) * 0.7 + b * 0.3)], ['mane3', back * b * 0.7]];
};

export function build() {
  const S = sculpture(RAMPS); const K = kit(S, RAMPS); const R = rng(4711); const jit = (a) => (R() * 2 - 1) * a; const c = { S, K, R, jit };
  torso(c); legs(c); feet(c); arms(c); scythes(c); head(c); horns(c); spines(c); mane(c); flames(c);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.004 });
}

const shell = (p, n, { cav, ridge }) => ({ m: 'shell', s: 0.56 - 0.7 * cav + 1.6 * Math.max(0, ridge - 0.34) + 0.16 * n[2] });
const flesh = (p, n, { cav, ridge }) => ({ m: 'flesh', s: 0.62 - 0.9 * cav + 0.5 * (ridge - 0.33) + 0.1 * n[2] });
const bone = (p, n, { cav, ridge }) => ({ m: 'bone', s: 0.84 - 1.0 * cav + 0.3 * (ridge - 0.33) - 0.12 * ss(0.1, -0.9, n[2]) });
/** A crack that glows. */
function crack(S, name, pts, up, skin, w = 0.14, { glow = 0.4, s = 0.6, whole = false, m = 'rune' } = {}) { S.sweep(name, { pts, seg: Math.max(4, (pts.length - 1) * 3), sides: 4, round: 0.6, caps: false, up, width: (t) => 0.015 + w * (1 - 0.85 * t) * ss(0, 0.12, t + 0.06), thick: 0.08, ao: 0, occludes: false, whole, paint: () => ({ m, s, glow }), skin }); }
/** A curved spike. */
function spike(S, name, pts, r, m, skin, { seg = 7, sides = 6, flat = 1, up = [0, -1, 0], paint = null, rough = 0 } = {}) { S.sweep(name, { pts, seg, sides, caps: false, up, width: (t) => r * clamp(1 - t) ** 0.8 + 0.02, thick: (t) => r * flat * clamp(1 - t) ** 0.8 + 0.02, bump: rough ? (t, a) => rough * Math.sin(t * 40 + a * 2) : null, ao: 0.45, paint: paint ?? (({ t, top, side: x }) => ({ m, s: 0.42 + 0.3 * t + 0.18 * top + 0.1 * x })), skin }); }

function torso({ S, K }) {
  const f = field([-14, -9.6, 11], [14, 7, 30.4], 0.22);
  f.add(ell([4.5, 3.6, 3.0], [0, 1.4, 14.6])); f.add(ell([3.7, 3.0, 3.2], [0, 0.4, 17.8]), 1.2); f.add(ell([6.2, 4.5, 4.4], [0, -1.4, 23.0]), 1.6); f.add(ell([6.4, 4.0, 3.4], [0, 0.6, 25.8]), 2);
  f.add(cone([0, -1.8, 25.8], [0, -6.4, 28.0], 3.5, 2.9), 1.4);
  // chitin ribs over the chest and hard bands down the belly
  for (const [i, z] of [25.0, 23.2, 21.5].entries()) f.add(both(cone([0.5, -5.5 + i * 0.35, z - 0.9], [4.8 - i * 0.4, -3.4 + i * 0.4, z + 0.5], 0.95, 0.85)), 0.1);
  for (const [i, z] of [19.7, 18.2, 16.7].entries()) f.add(both(cone([0, -3.2 + i * 0.55, z - 0.35], [2.7, -1.9 + i * 0.5, z + 0.35], 0.8, 0.66)), 0.08);
  for (const s of ['L', 'R']) { const [a, b] = [J.shoulder[s], J.elbow[s]]; f.add(ell([2.7, 2.7, 2.6], a), 1.0); f.add(cone(a, b, 1.95, 1.35), 0.5); f.add(cone(b, lerp3(b, J.wrist[s], 0.9), 1.5, 1.0), 0.3); f.add(ell([1.55, 1.7, 2.4], add(lerp3(a, b, 0.5), [side(s) * 0.4, 0.5, 0.3])), 0.3); f.add(ell([1.6, 1.6, 1.6], b), 0.1); }
  const trunk = ell([6.4, 4.8, 6.2], [0, -1, 23.4]); const arm = Object.fromEntries(['L', 'R'].map((s) => [s, cone(J.shoulder[s], J.elbow[s], 2.4, 1.7)]));
  const skin = (p) => { const s = p[0] > 0 ? 'L' : 'R'; const a = ss(-1.0, 1.5, trunk.d(...p) - arm[s].d(...p)) * Math.max(ss(5.4, 8.0, Math.abs(p[0])), ss(23.6, 22.0, p[2]) * ss(4.4, 6, Math.abs(p[0]))); return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a)]; };
  const lames = (p) => { const s = p[0] > 0 ? 'L' : 'R'; const d = sub(J.elbow[s], J.shoulder[s]); const t = dot(sub(p, J.shoulder[s]), d) / dot(d, d); if (Math.abs(p[0]) < 8.0 || t < 0.1) return -1; const u = t * 2.8; return u - Math.floor(u); };
  f.warp([-14, -8, 14], [14, 5, 26], (x, y, z) => 0.22 * Math.max(0, lames([x, y, z])));
  // over the ribs the shell is ribbed too, in arcs that fall away from the heart
  f.warp([-6, -8, 17.4], [6, -1.5, 26.4], (x, y, z) => { const q = (26.6 - z - 0.09 * x * x) / 1.75; return z > 20.6 ? 0.26 * (q - Math.floor(q)) : 0; });
  const rib = (p) => { const q = (26.6 - p[2] - 0.09 * p[0] * p[0]) / 1.75; return p[1] < -1.8 && p[2] > 20.6 && p[2] < 26.4 && Math.abs(p[0]) < 5.6 ? q - Math.floor(q) : -1; };
  const raw = (p, n) => (p[2] < 20.4 && p[2] > 15.4 && p[1] < -0.6 && Math.abs(p[0]) < 2.9) || (Math.abs(p[0]) > 8.6 && n[1] < 0.25 && p[2] > 16 && p[2] < 23.4 && n[0] * Math.sign(p[0]) < 0.45);
  S.surface('torso', f, { tris: 2300, crease: 0.8, ao: 0.4, colour: 1.0, skin, paint: (p, n, q) => { if (raw(p, n)) return flesh(p, n, q); const l = Math.max(lames(p), rib(p)); return l < 0 ? shell(p, n, q) : { m: 'shell', s: 0.28 + 0.46 * l ** 2.2 - 0.35 * q.cav + 0.14 * n[2] }; } });
  // the burst heart
  const F = (x, z) => onto(f, [x, -10, z], [0, 1, 0], 0.06); const at = F(0, 22.9); const chest = () => [['chest', 1]];
  K.star('heart', { at: add(at, [0, -0.25, 0]), out: [0, -1, 0.05], up: [0.2, 0, 1], r: 1.7, inner: 0.42, points: 7, h: 0.3, m: 'rune', s: 0.74, lo: 0.2, glow: 0.5, back: false, skin: chest });
  [[12, 5.2], [48, 3.4], [80, 2.4], [118, 3.2], [160, 5.0], [196, 5.4], [228, 4.4], [262, 3.2], [300, 4.6], [336, 5.4]].forEach(([d, L], i) => { const q = (r, o) => F(Math.cos((d + o) * DEG) * r, 22.9 + Math.sin((d + o) * DEG) * r * 0.82); crack(S, `heart crack ${i}`, [q(0.7, 0), q(L * 0.4, 9 * (i % 2 ? 1 : -1)), q(L * 0.7, -6 * (i % 2 ? 1 : -1)), q(L, 4)], [0, -1, 0], skin, 0.26); });
  // pauldrons: black shells with a crown of spikes, cracked red
  const g = field([3, -7, 21.4], [13.4, 4, 31.4], 0.19); const A = [[0.86, 0, -0.5], [0, 1, 0], [0.5, 0, 0.86]];
  g.add(ell([3.4, 3.3, 2.5], [8.2, -1.8, 26.6], A)); g.add(ell([3.2, 3.1, 1.9], [9.0, -1.8, 25.0], A), 0.05); g.sub(ell([3.0, 2.9, 3.0], [7.6, -1.7, 23.6], A), 0.12); g.sub(cone([6.2, -5.4, 26.6], [10.6, -4.6, 26.2], 0.1, 0.1), 0.2);
  for (const [k, m] of [['L', 1], ['R', -1]]) {
    const sk = () => [['chest', 0.4], [`arm${k}`, 0.6]]; const X = (l) => l.map((p) => [p[0] * m, p[1], p[2]]);
    S.surface(`pauldron ${k}`, g, { tris: 500, crease: 0.6, ao: 0.4, place: placeAt([0, 0, 0], [[m, 0, 0], [0, 1, 0], [0, 0, 1]]), skin: sk, paint: shell });
    [[[[6.8, -2.6, 28.4], [7.3, -3.2, 31.0], [7.0, -3.4, 34.4]], 1.0], [[[8.8, -2.6, 28.4], [9.9, -3.2, 30.4], [10.2, -3.4, 32.8]], 0.8], [[[10.4, -2.2, 27.2], [12.2, -2.6, 28.4], [13.4, -2.8, 30.2]], 0.7], [[[8.0, -0.2, 28.6], [8.7, 0.2, 31.0], [8.8, 0.6, 33.2]], 0.75]].forEach(([p, r], i) => spike(S, `pauldron spike ${k}${i}`, X(p), r, 'horn', sk));
    const G = (x, y, z) => { const d = unit(sub([8.4, -1.8, 25.6], [x, y, z])); const q = onto(g, sub([x, y, z], mul(d, 3)), d, 0.05); return [q[0] * m, q[1], q[2]]; };
    crack(S, `pauldron crack ${k}`, [G(6.6, -4.8, 28.0), G(7.6, -5.0, 27.0), G(8.0, -5.0, 26.0), G(9.4, -4.8, 25.4)], [m * 0.3, -1, 0.4], sk, 0.17); crack(S, `pauldron crack b ${k}`, [G(7.6, -5.0, 27.0), G(8.8, -4.8, 27.4), G(9.6, -4.2, 27.0)], [m * 0.3, -1, 0.4], sk, 0.13);
  }
}

function legs({ S }) {
  const f = field([-13.2, -7.8, 1.2], [13.2, 6.6, 17.6], 0.2);
  f.add(ell([4.6, 3.6, 2.7], [0, 1.4, 14.2])); f.add(both(cone([3.9, -0.6, 16.0], [0, -2.3, 14.6], 0.75, 0.95)), 0.08); f.add(both(cone([3.7, -0.2, 14.4], [0, -1.7, 13.1], 0.7, 0.85)), 0.08);   // two broad bands of chitin over the hips
  for (const s of ['L', 'R']) {
    const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const m = side(s);
    f.add(cone(h, k, 3.0, 1.9), 0.9); f.add(ell([1.8, 1.9, 2.9], add(lerp3(h, k, 0.5), [m * 0.8, -1.1, 0])), 0.25); f.add(ell([1.8, 1.7, 1.6], k), 0.15);
    f.add(cone(k, a, 1.75, 1.15), 0.3); f.add(ell([1.3, 1.6, 2.1], add(lerp3(k, a, 0.36), [0, 0.8, 0])), 0.35); f.add(cone(add(lerp3(k, a, 0.15), [0, -1.0, 0]), add(lerp3(k, a, 0.9), [0, -0.7, 0]), 0.95, 0.75), 0.1); f.add(cone(a, [a[0] + m * 0.1, a[1] - 2.2, 1.9], 1.2, 1.15), 0.3);
  }
  const lames = (p) => { const s = p[0] >= 0 ? 'L' : 'R'; const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const t = (A, B) => { const d = sub(B, A); return dot(sub(p, A), d) / dot(d, d); }; const u = p[2] > k[2] ? 0.3 + t(h, k) * 2.6 : 4.1 + t(k, a) * 3.0; return Math.abs(p[0]) < 3.6 ? 0.4 : u - Math.floor(u); };
  f.warp([-13.2, -7.8, 4.4], [13.2, 6.6, 15], (x, y, z) => 0.24 * lames([x, y, z]));
  const raw = (p) => { const s = p[0] > 0 ? 'L' : 'R'; const k = J.knee[s]; return (p[2] > k[2] - 1.2 && p[2] < k[2] + 1.0 && p[1] > k[1] - 0.6) || (p[2] < 4.6 && p[1] < J.ankle[s][1] - 0.2) || (Math.abs(p[0]) < 3.2 && Math.abs(p[0]) > 1.4 && p[2] < 13.6); };
  S.surface('legs', f, { tris: 2000, crease: 0.8, ao: 0.4, colour: 1.0, skin: legW, paint: (p, n, q) => (raw(p) ? flesh(p, n, q) : { m: 'shell', s: 0.3 + 0.44 * lames(p) ** 2.2 - 0.35 * q.cav + 0.9 * Math.max(0, q.ridge - 0.36) + 0.14 * n[2] }) });
  for (const s of ['L', 'R']) {
    const m = side(s); const [k, a] = [J.knee[s], J.ankle[s]]; const kn = () => [[`leg${s}`, 0.5], [`shin${s}`, 0.5]]; const sh = () => [[`shin${s}`, 1]];
    spike(S, `knee spike ${s}`, [[k[0], k[1] - 0.9, k[2] + 0.1], [k[0] + m * 0.5, k[1] - 2.8, k[2] + 1.0], [k[0] + m * 1.4, k[1] - 4.6, k[2] + 2.8]], 1.35, 'bone', kn, { sides: 7, paint: ({ t, top }) => ({ m: 'bone', s: 0.62 + 0.3 * t + 0.12 * top }) }); spike(S, `knee spike low ${s}`, [[k[0] - m * 0.2, k[1] - 0.9, k[2] - 0.8], [k[0] - m * 0.1, k[1] - 2.0, k[2] - 1.4], [k[0], k[1] - 3.2, k[2] - 1.5]], 0.75, 'bone', kn, { paint: ({ t, top }) => ({ m: 'bone', s: 0.58 + 0.3 * t + 0.12 * top }) });
    spike(S, `heel spike ${s}`, [[a[0], a[1] + 0.6, a[2] + 0.4], [a[0] + m * 0.2, a[1] + 1.9, a[2] + 1.2], [a[0] + m * 0.4, a[1] + 2.6, a[2] + 3.0]], 0.72, 'bone', sh, { up: [0, 1, 0] });
    for (const [i, t] of [0.35, 0.6].entries()) { const p = lerp3(J.hip[s], k, t); spike(S, `thigh spike ${s}${i}`, [add(p, [m * 1.8, 0.4, 1.2]), add(p, [m * 3.0, 0.9, 2.3]), add(p, [m * 3.7, 1.2, 3.9])], 0.62, 'horn', legW); }
  }
}

function feet({ S }) {
  const f = field([-3.4, -6.4, -0.6], [3.4, 2.6, 3.4], 0.17);
  f.add(ell([1.8, 2.1, 1.25], [0, -1.2, 1.35])); f.add(ell([1.2, 1.2, 1.05], [0, 0.6, 1.2]), 0.6); for (const [o, y] of [[-1.6, -2.9], [0, -3.5], [1.6, -2.9]]) f.add(cone([o * 0.7, -1.4, 1.7], [o, y, 1.1], 0.88, 0.76), 0.12); f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.12);
  for (const s of ['L', 'R']) {
    const a = J.ankle[s]; const m = side(s); const t = m * 16 * DEG; const place = placeAt([a[0] + m * 0.1, a[1] - 1.8, 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); const sk = () => [[`foot${s}`, 1]];
    S.surface(`foot ${s}`, f, { tris: 480, crease: 0.55, ao: 0.4, place, skin: sk, paint: flesh });
    for (const [i, [o, y]] of [[-1.75, -3.6], [0, -4.2], [1.75, -3.6]].entries()) spike(S, `claw ${s}${i}`, [[o, y + 0.6, 1.25], [o * 1.06, y - 0.9, 1.35], [o * 1.1, y - 2.3, 0.1]].map((p) => place.p(p)), 0.66, 'bone', sk, { up: [0, 0, 1], paint: ({ t: q, top }) => ({ m: 'bone', s: 0.6 + 0.2 * q + 0.2 * top }) });
    spike(S, `spur ${s}`, [[0, 1.3, 1.3], [0, 2.5, 1.2], [0, 3.2, 0.15]].map((p) => place.p(p)), 0.55, 'bone', sk, { up: [0, 0, 1] });
  }
}

function arms({ S }) {
  // the forearm's shell, and a small hooked hand: three fingers and a thumb
  const v = field([-2.6, -2.2, -2.8], [2.6, 7.4, 2.8], 0.16); v.add(cone([0, 0.2, 0.2], [0, 5.6, 0.2], 1.75, 1.2)); v.add(cone([0, -0.3, 0.6], [0, 3.0, 0.9], 1.25, 0.95), 0.12); v.sub(cone([-2.4, 2.8, 1.4], [2.4, 3.4, 1.4], 0.12, 0.12), 0.2); v.sub(rbox([3, 5, 2], [0, 3, -2.6], 0.1), 0.15);
  const h = field([-2.6, -1.2, -3.4], [2.6, 4.6, 2], 0.14); h.add(ell([1.25, 1.2, 0.8], [0, 0.5, 0]));
  for (const x of [-0.85, 0, 0.85]) { h.add(cone([x, 1.0, 0.25], [x * 1.4, 2.5, 0.35], 0.5, 0.42), 0.08); h.add(cone([x * 1.4, 2.5, 0.35], [x * 1.5, 3.5, -0.7], 0.42, 0.34), 0.05); h.add(cone([x * 1.5, 3.5, -0.7], [x * 1.4, 3.3, -2.5], 0.36, 0.04), 0.05); } h.add([cone([1.0, 0.3, -0.2], [1.8, 1.2, -1.0], 0.42, 0.34), cone([1.8, 1.2, -1.0], [1.4, 2.0, -2.2], 0.34, 0.04)], 0.08);
  for (const s of ['L', 'R']) {
    const m = side(s); const [e, w] = [J.elbow[s], J.wrist[s]]; const y = foreDir(s); const z = across([m, 0.25, 0.5], y); const x = cross(y, z); const pl = placeAt(e, [x, y, z]);
    S.surface(`vambrace ${s}`, v, { tris: 440, crease: 0.55, ao: 0.4, place: pl, skin: () => [[`fore${s}`, 1]], paint: shell });
    [[[0, -0.4, 1.4], [0, -1.6, 2.9], [0, -1.9, 4.6]], [[0.2, 1.2, 1.7], [0.3, 0.6, 3.2], [0.3, 0.6, 4.7]]].forEach((p, i) => spike(S, `elbow spike ${s}${i}`, p.map((q) => pl.p(q)), 0.68 - 0.12 * i, 'horn', () => [[`fore${s}`, 1]]));
    const hz = across([m * 0.8, -0.1, 0.6], y); const hx = cross(y, hz);
    S.surface(`hand ${s}`, h, { tris: 460, crease: 0.4, ao: 0.4, place: placeAt(add(w, mul(y, -0.1)), [dot(hx, [-m, -0.4, 0]) > 0 ? hx : mul(hx, -1), y, hz], 1.12), skin: () => [[`hand${s}`, 1]], paint: (p, n, q) => (p[2] < -1.2 ? { m: 'horn', s: 0.6 } : flesh(p, n, q)) });
  }
}

/** The scythes: a maroon blade edged in bone, barbed, a red vein down the middle. */
export const EDGE = [[12.0, -0.6, 21.4], [15.6, -0.4, 18.2], [18.0, -1.6, 12.6], [18.4, -3.2, 7.0], [16.6, -4.6, 1.6]];
function scythes({ S }) {
  for (const [k, m] of [['L', 1], ['R', -1]]) {
    const X = (p) => [p[0] * m, p[1], p[2]]; const pts = EDGE.map(X); const sk = () => [[`fore${k}`, 1]]; const N = [m * 0.25, -1, 0.12];
    const w = (t) => spline1([1.0, 1.9, 2.15, 1.6, 0.03], t);
    // which side of the section looks outwards
    const out = (x) => -x * m;
    S.sweep(`scythe ${k}`, { pts, seg: 26, sides: 8, round: 0.3, caps: false, up: N, width: w, thick: (t) => 0.5 * (1 - 0.6 * t), ao: 0.35, paint: ({ side: x, t }) => { const o = out(x); return o > 0.2 ? { m: 'bone', s: (o > 0.9 ? 0.9 : 0.72) + 0.06 * Math.sin(t * 30) } : { m: 'flesh', s: (o < -0.9 ? 0.86 : 0.5) + 0.05 * Math.sin(t * 26) }; }, skin: sk });
    const at = (t, o, y = -0.55) => { const c = spline(pts, t); const tan = unit(sub(spline(pts, Math.min(1, t + 0.01)), spline(pts, Math.max(0, t - 0.01)))); const n = across(N, tan); let b = cross(tan, n); if (b[0] * m < 0) b = mul(b, -1); return { p: add(add(c, mul(b, w(t) * o)), mul(n, -y)), b, tan }; };
    [[0.08, 2.6, 0.62], [0.26, 3.4, 0.8], [0.44, 3.2, 0.85], [0.62, 2.7, 0.75], [0.78, 2.0, 0.55]].forEach(([t, L, r], i) => { const a = at(t, 0.55, 0); spike(S, `barb ${k}${i}`, [a.p, add(a.p, add(mul(a.b, L * 0.55), mul(a.tan, -L * 0.18))), add(a.p, add(mul(a.b, L * 0.85), mul(a.tan, -L * 0.72)))], r, 'bone', sk, { up: N, flat: 0.5, paint: ({ t: q, top }) => ({ m: 'bone', s: 0.7 + 0.22 * q + 0.08 * top }) }); });
    [[0.36, 1.5], [0.56, 1.6], [0.74, 1.2]].forEach(([t, L], i) => { const a = at(t, -0.7, 0); spike(S, `tooth ${k}${i}`, [a.p, add(a.p, add(mul(a.b, -L * 0.5), mul(a.tan, L * 0.1))), add(a.p, add(mul(a.b, -L), mul(a.tan, L * 0.55)))], 0.45, 'flesh', sk, { up: N, flat: 0.5, seg: 4 }); });
    for (const sd of [-1, 1]) { const c = (t, o) => at(t, o, 0.5 * (1 - 0.6 * t) * sd * -1).p; crack(S, `vein ${k}${sd}`, [c(0.06, -0.1), c(0.2, 0.12), c(0.36, -0.08), c(0.52, 0.12), c(0.7, -0.05), c(0.88, 0)], mul(N, sd), sk, 0.27); for (const [i, t] of [0.2, 0.36, 0.52].entries()) crack(S, `vein branch ${k}${sd}${i}`, [c(t, 0), c(t + 0.05, i % 2 ? -0.45 : 0.4), c(t + 0.11, i % 2 ? -0.7 : 0.65)], mul(N, sd), sk, 0.15); }
  }
}

function head({ S }) {
  const T = (() => { const x = unit([0.84, 0.4, 0.5]); const y = across([0.4, -0.9, 0], x); return [x, y, cross(x, y)]; })();
  const f = field([-5, -9, -3.6], [5, 4, 5.6], 0.14); const hs = () => [['head', 1]];
  f.add(ell([3.0, 3.1, 2.7], [0, 0.4, 0.8])); f.add(cone([0, -1.6, 0.0], [0, -5.6, -0.75], 1.95, 1.15), 0.8); f.add(ell([1.3, 0.9, 0.72], [0, -5.9, -0.9]), 0.3);   // a long, blunt muzzle
  f.add(cone([0, -2.0, 1.9], [0, -5.4, 0.05], 0.8, 0.45), 0.5); f.add(both(cone([0.4, -3.4, 1.2], [2.6, -1.8, 2.35], 0.5, 0.6)), 0.4); f.add(both(cone([1.5, -3.6, -0.5], [3.0, -0.6, -0.4], 0.55, 0.75)), 0.35); f.add(both(cone([3.0, -0.6, -0.4], [3.3, 0.4, -1.6], 0.65, 0.4)), 0.3);
  f.add(both(cone([0.95, -5.4, -1.2], [2.3, -1.6, -1.35], 0.5, 0.6)), 0.3);                    // the upper lip of bone
  f.sub(both(ell([1.12, 1.4, 0.44], [1.65, -3.5, 0.52], T)), 0.14); f.sub(both(ell([0.26, 0.8, 0.42], [0.46, -6.3, -0.4], [[0.93, 0, 0.36], [0, 1, 0], [-0.36, 0, 0.93]])), 0.1); f.sub(both(cone([1.1, -5.0, -0.1], [1.9, -3.6, -0.75], 0.12, 0.08)), 0.24);
  f.sub(rbox([4, 6.4, 1.3], [0, -4.4, -2.95], 0.15), 0.1);
  const eye = (p) => { const q = [Math.abs(p[0]) - 1.65, p[1] + 3.2, p[2] - 0.52]; return Math.hypot(dot(T[0], q) / 1.22, dot(T[1], q) / 1.8, dot(T[2], q) / 0.55); };
  S.surface('skull', f, { tris: 1800, crease: 0.6, error: 0.025, ao: 0.4, place: headPlace, whole: true, skin: hs, paint: (p, n, { cav, ridge }) => { if (eye(p) < 1) return { m: 'ink', s: 0.3 }; if (Math.hypot((Math.abs(p[0]) - 0.46) / 0.34, (p[2] + 0.4) / 0.5) < 1 && p[1] < -5.4) return { m: 'ink', s: 0.4 }; if (p[2] < -1.55 && n[2] < -0.6) return { m: 'mouth', s: 0.4 }; return { m: 'bone', s: 0.88 - 0.95 * cav + 0.3 * (ridge - 0.33) - 0.3 * ss(1.35, 1, eye(p)) - 0.45 * ss(-0.4, 1.2, p[1]) }; } });
  // the jaw, hanging open
  const g = GAPE * DEG; const jp = placeAt(headPlace.p(JAW), [HB[0], headPlace.n([0, Math.cos(g), Math.sin(g)]), headPlace.n([0, -Math.sin(g), Math.cos(g)])], HK); const js = () => [['jaw', 1]];
  const j = field([-3.4, -7.2, -2.8], [3.4, 1.2, 0.9], 0.14);
  j.add(cone([0, -0.4, -0.9], [0, -5.2, -1.0], 1.3, 0.95)); j.add(both(cone([2.5, 0.0, -0.3], [0.85, -5.5, -0.85], 0.6, 0.5)), 0.35); j.add(ell([1.15, 0.75, 0.7], [0, -5.5, -1.0]), 0.3); j.sub(rbox([3.6, 6.5, 0.8], [0, -2.6, 0.55], 0.1), 0.08); j.sub(cone([0, -0.4, -0.2], [0, -4.8, -0.35], 0.95, 0.6), 0.2);
  S.surface('jaw', j, { tris: 420, crease: 0.5, ao: 0.35, place: jp, whole: true, skin: js, paint: (p, n, { cav }) => (n[2] > 0.4 && Math.hypot(p[0] / 1.2, (p[1] + 2.6) / 2.9) < 1 ? { m: 'mouth', s: 0.6 } : { m: 'bone', s: 0.78 - 0.8 * cav }) });
  S.sweep('tongue', { pts: [[0, -0.6, -0.35], [0, -2.4, 0.15], [0, -4.2, -0.05]].map((p) => jp.p(p)), seg: 5, sides: 6, up: jp.n([0, 0, 1]), whole: true, ao: 0.3, width: (t) => 0.8 * Math.sqrt(1 - 0.9 * t ** 3), thick: 0.25, paint: ({ side: x }) => ({ m: 'blood', s: 0.4 + 0.2 * Math.abs(x) }), skin: js });
  // the dark of the throat, and the rows of teeth
  S.sweep('throat', { pts: [[0, -1.6, -1.9], [0, 0.4, -2.2], [0, 1.6, -2.6]].map((p) => headPlace.p(p)), seg: 4, sides: 8, up: headPlace.n([0, 0, 1]), whole: true, ao: 0, width: () => 2.0, thick: 1.5, paint: () => ({ m: 'ink', s: 0.2 }), skin: hs });
  const teeth = (name, place, list, sk) => { const t = field([-2.6, -7.4, -3.4], [2.6, -0.8, 2.0], 0.1); for (const [a, b, r] of list) t.add(both(cone(a, b, r, 0.04))); S.surface(name, t, { place, whole: true, skin: sk, tris: 44 * list.length, paint: () => ({ m: 'bone', s: 0.94 }), ao: 0.25 }); };
  teeth('teeth', headPlace, [[[0.35, -6.4, -1.3], [0.34, -6.5, -2.2], 0.22], [[0.95, -6.1, -1.3], [0.95, -6.3, -3.0], 0.28], [[1.4, -5.0, -1.4], [1.42, -5.0, -2.3], 0.2], [[1.7, -4.1, -1.4], [1.72, -4.1, -2.5], 0.22], [[2.0, -3.1, -1.4], [2.02, -3.1, -2.1], 0.18]], hs);
  teeth('teeth low', jp, [[[0.32, -5.9, -0.6], [0.32, -6.1, 0.3], 0.2], [[0.9, -5.5, -0.5], [0.94, -5.8, 1.2], 0.26], [[1.3, -4.3, -0.4], [1.34, -4.4, 0.5], 0.18], [[1.6, -3.2, -0.4], [1.64, -3.3, 0.6], 0.19]], js);
  for (const s of ['L', 'R']) { const e = field([0.2, -5, -0.8], [3.3, -1.6, 1.9], 0.09); e.add(ell([0.95, 0.5, 0.24], [1.65, -3.1, 0.52], T)); S.surface(`eye ${s}`, e, { place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HK), skin: () => [[`eye${s}`, 1]], tris: 110, ao: 0, whole: true, paint: (p) => ({ m: 'eye', s: 1 - 0.65 * Math.hypot((p[0] - 1.45) / 0.8, (p[2] - 0.45) / 0.34), glow: 0.8 }) }); }
  // the cracks: up from the sockets over the brow, down the cheeks
  const H = (x, z) => headPlace.p(onto(f, [x, -9, z], [0, 1, 0], 0.05)); const up = headPlace.n([0, -1, 0.3]);
  crack(S, 'skull crack', [H(0.15, 1.2), H(-0.15, 1.8), H(0.35, 2.4), H(0.1, 3.0)], up, hs, 0.2, { glow: 0.5 });
  for (const m of [1, -1]) { const Z = (n, l, w = 0.17) => crack(S, `${n} ${m}`, l.map(([x, z]) => H(x * m, z)), up, hs, w, { glow: 0.5 }); Z('skull crack a', [[1.5, 1.1], [1.2, 1.8], [1.6, 2.3], [1.3, 2.9]]); Z('skull crack b', [[2.2, 1.3], [2.3, 1.9], [2.0, 2.4]]); Z('skull crack c', [[1.2, 1.8], [0.7, 2.1], [0.6, 2.7]], 0.12); Z('skull crack d', [[1.9, -0.1], [1.6, -0.6], [2.0, -1.0]], 0.14); }
}

function horns({ S }) {
  const hs = () => [['head', 1]]; const E = (p) => headPlace.p(p);
  const ridged = (name, pts, r, seg, sides = 7) => S.sweep(name, { pts: pts.map(E), seg, sides, caps: false, up: [0, -1, 0.2], width: (t) => mix(r, 0.05, t ** 1.15), bump: (t) => 0.1 * Math.abs(Math.sin(t * 34)) * (1 - t), ao: 0.5, paint: ({ t, top, side: x }) => ({ m: 'horn', s: 0.3 + 0.26 * Math.abs(Math.sin(t * 34)) + 0.16 * top + 0.06 * x + 0.16 * t }), skin: hs });
  for (const m of [1, -1]) {
    const X = (l) => l.map(([x, y, z]) => [x * m, y, z]);
    ridged(`horn up ${m}`, X([[2.0, -0.6, 2.2], [4.4, -0.2, 3.0], [6.1, 0.8, 5.0], [6.0, 1.8, 7.8], [4.6, 2.2, 10.0]]), 1.35, 18); ridged(`horn out ${m}`, X([[2.7, 0.2, 0.9], [5.0, 0.4, 0.6], [7.2, -0.2, -1.0], [9.2, -1.4, -1.6], [10.6, -2.6, -0.4]]), 1.15, 16);
    spike(S, `crown spine ${m}`, X([[1.1, -1.4, 2.8], [1.5, -1.0, 4.2], [1.4, -0.2, 5.8]]).map(E), 0.6, 'horn', hs); spike(S, `temple spine ${m}`, X([[2.9, -0.2, 1.8], [4.6, 0.6, 2.0], [6.2, 1.8, 2.9]]).map(E), 0.65, 'horn', hs);
  }
}

/** The blades that rake up and out from behind the shoulders. */
function spines({ S }) {
  for (const [k, m] of [['L', 1], ['R', -1]]) {
    const X = (l) => l.map(([x, y, z]) => [x * m, y, z]); const sk = () => [[`spine${k}`, 1]];
    [[[[5.2, 3.0, 27.0], [9.6, 4.8, 31.6], [14.0, 5.8, 36.2], [18.2, 6.2, 41.0]], 1.5, 0.52], [[[5.8, 3.2, 26.0], [10.6, 5.2, 28.6], [15.4, 6.2, 31.2], [20.0, 6.6, 34.8]], 1.3, 0.55], [[[6.0, 3.4, 24.6], [10.4, 5.4, 25.4], [14.4, 6.4, 25.8], [18.0, 6.8, 27.2]], 1.0, 0.5]].forEach(([l, r, thorn], i) => {
      const pts = X(l);
      S.sweep(`spine ${k}${i}`, { pts, seg: 14, sides: 6, round: 0.45, caps: false, up: [0, -1, 0.1], width: (t) => r * (t < 0.42 ? mix(0.7, 1.05, ss(0, 0.42, t)) : 1.05 * clamp(1 - (t - 0.42) / 0.58) ** 0.85) + 0.02, thick: (t) => 0.6 * (1 - 0.8 * t), ao: 0.4, paint: ({ side: x, t }) => { const o = x * m; return o < -0.3 && t < 0.72 ? { m: 'flesh', s: 0.46 + 0.2 * Math.abs(x) } : { m: 'horn', s: 0.58 + 0.34 * t + 0.12 * Math.abs(x) }; }, skin: sk });
      const c = spline(pts, thorn); const tan = unit(sub(spline(pts, thorn + 0.02), c)); const b = across([0.2 * m, 0, -1], tan);
      spike(S, `spine thorn ${k}${i}`, [add(c, mul(b, 0.4)), add(c, add(mul(b, 1.6), mul(tan, 0.2))), add(c, add(mul(b, 2.7), mul(tan, 1.6)))], 0.62, 'horn', sk, { up: [0, -1, 0], flat: 0.5 }); if (i < 2) spike(S, `spine thorn b ${k}${i}`, [add(c, mul(b, -0.4)), add(c, add(mul(b, -1.4), mul(tan, 0.3))), add(c, add(mul(b, -2.1), mul(tan, 1.5)))], 0.5, 'horn', sk, { up: [0, -1, 0], flat: 0.5 });
      const v = (t, o) => add(spline(pts, t), add(mul(b, o), [0, -0.62 * (1 - 0.7 * t), 0.06])); crack(S, `spine vein ${k}${i}`, [v(0.05, 0.1), v(0.2, 0.4), v(0.34, 0.1), v(0.5, 0.3), v(0.66, 0.1)], [0, -1, 0.1], sk, 0.2);
    });
  }
}

/** The mane: white over grey, blood between, pouring from the brow over the back. */
function mane({ S, R, jit }) {
  const C = [0, -4.4, 29.8]; const E = [4.6, 5.0, 4.9];
  const f = field([-8, -10, 10], [8, 9, 36], 0.34); f.add(ell(E, C)); f.add(ell([5.6, 3.6, 5.0], [0, 1.2, 26.2]), 2); f.add(ell([4.0, 2.0, 5.4], [0, 4.4, 19.8]), 2); f.sub(ell([3.4, 4, 3.8], [0, -11.6, 29.2]), 0.4);
  S.surface('mane mass', f, { tris: 500, error: 0.2, paint: () => ({ m: 'mane', s: 0.62 }), skin: (p) => maneW(p, 0.3) });
  const red = (r, i) => (i * 7 + r * 5) % 11 < 2;
  const rows = [[56, 11, 4.6, 0.7], [78, 12, 7.6, 0.85], [102, 11, 9.8, 0.95], [126, 9, 10.2, 1.05], [148, 7, 9.4, 1.1], [169, 5, 8.6, 1.15]];
  rows.forEach(([th, n, L0, W], r) => { for (let i = 0; i < n; i++) {
    const a = (((i + (r % 2) * 0.5) / n) * 360 + jit(5)) * DEG; const t = (th + jit(4)) * DEG; const [sn, cs] = [Math.sin(a), Math.cos(a)]; if (sn < -0.45 && r < 4) continue;
    const d = [Math.sin(t) * cs, -Math.cos(t), Math.sin(t) * sn]; const root = add(C, [d[0] * E[0], d[1] * E[1], d[2] * E[2]]); const nrm = unit([d[0] / E[0], d[1] / E[1], d[2] / E[2]]); const hi = Math.max(0, sn); const lo = ss(0.35, -0.35, sn);
    const flow = across(r > 3 ? [cs * 0.4, 0.4, -1] : [0, 1, 0.1 + 0.4 * hi], nrm); const dir = unit(add(mul(flow, 1), mul(nrm, 0.75 - 0.1 * r))); const end = unit(add(dir, [cs * 0.3 + jit(0.15), 0.62, (0.42 - 0.24 * r) * hi - 0.85 * lo - 0.08 * r + jit(0.12)])); const b = red(r, i);
    clump(S, `mane ${r}.${i}`, { root, dir, end, out: across(nrm, dir), L: L0 * (1 + 0.14 * hi + jit(0.16)), W: W * (1 + jit(0.12)), seg: 6, m: b ? 'blood' : 'mane', base: b ? 0.3 : 0.42, tone: (b ? -0.2 : 0.02) + jit(0.05), depth: 0.5, skin: (p, { t: q }) => maneW(p, q) }, R, r === 0 ? 2 : 3);
  } });
  // the fall down the back, the lower rows first; it thins to points over the thighs
  const back = [[29.8, 6, 5.0, 10.0, 2.2], [26.6, 8, 6.4, 10.4, 3.8], [22.8, 8, 6.0, 10.0, 4.8], [19.0, 7, 4.8, 9.2, 5.2]];
  back.forEach(([z, n, half, L0, y0], r) => { for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1; const nrm = unit([u * 0.7, 1, 0.2]); const dir = unit([u * 0.42 + jit(0.1), 0.55 - 0.1 * Math.abs(u) - 0.05 * r, -0.95]); const b = (i * 5 + r * 3) % 11 < 2;
    clump(S, `back ${r}.${i}`, { root: [u * half + jit(0.3), y0 + 1.6 - 1.7 * u * u, z + jit(0.4)], dir, end: unit(add(dir, [u * 0.35 + 0.3 * Math.sin(i * 1.9 + r) + jit(0.16), -0.05, -0.35])), tip: [0.5 * Math.sin(i * 2.7 + r * 1.3), 0.3, 0.35], out: across(nrm, dir), L: L0 * (1 - 0.12 * Math.abs(u) + jit(0.1)), W: 1.12 + jit(0.12), seg: 6, m: b ? 'blood' : 'mane', base: b ? 0.34 : 0.56, tone: (b ? -0.16 : 0) + jit(0.05), depth: 0.6, skin: (p, { t }) => maneW(p, t) }, R, i % 2 ? 2 : 3);
  } });
  // locks over the shoulders in front, and the beard under the skull
  for (const m of [1, -1]) for (const [i, [p, d, L]] of [[[4.6, -4.6, 28.2], [0.75, -0.1, -0.75], 6.4], [[4.2, -5.6, 27.0], [0.5, -0.3, -0.9], 5.6], [[2.2, -6.4, 26.4], [0.2, -0.3, -1], 4.6]].entries()) { const dir = unit([d[0] * m + jit(0.06), d[1], d[2]]); clump(S, `front lock ${m}${i}`, { root: [p[0] * m, p[1], p[2]], dir, end: unit(add(dir, [0.1 * m, 0.2, -0.35])), out: across([m * 0.5, -1, 0.1], dir), L, W: 1.15, seg: 6, m: 'mane', base: 0.44, tone: jit(0.04), skin: (q, { t }) => maneW(q, t) }, R, 2); }
}

/** Crimson fire with violet roots: round the feet, off the scythes, in the mane. */
function flames({ S }) {
  const tongue = (name, pts, w, sk) => S.sweep(name, { pts, seg: 7, sides: 4, round: 0.6, caps: false, up: (t, tan) => across([0.2, -1, 0.1], tan), width: (t) => w * (t < 0.3 ? mix(0.6, 1, t / 0.3) : clamp(1 - (t - 0.3) / 0.7) ** 0.8) + 0.02, thick: (t) => 0.32 * (1 - t) + 0.02, ao: 0, occludes: false, paint: ({ t, side: x }) => ({ m: 'fire', s: 0.86 - 0.62 * t - 0.12 * Math.abs(x), glow: 0.3 * (1 - t) }), skin: sk });
  for (const s of ['L', 'R']) { const m = side(s); const c = J.flame[`foot${s}`]; for (let i = 0; i < 7; i++) { const a = (150 + i * 40) * DEG; const p = [c[0] + Math.cos(a) * 2.5, c[1] - 0.9 + Math.sin(a) * 2.7 * -1, 0.35]; const h = 2.8 + 1.5 * Math.abs(Math.sin(i * 2.3 + m)); const o = [Math.cos(a), -Math.sin(a)]; tongue(`fire foot ${s}${i}`, [p, add(p, [o[0] * 0.9, o[1] * 0.7, h * 0.4]), add(p, [o[0] * 0.8 + 0.5 * Math.sin(i * 3), o[1] * 1.0, h * 0.75]), add(p, [o[0] * 1.6, o[1] * 1.3, h * 1.15])], 0.72, (q, { t }) => [[`foot${s}`, 1 - 0.8 * t], [`fire_foot${s}`, 0.8 * t]]); } }
  for (const [k, m] of [['L', 1], ['R', -1]]) [[[16.4, 0.4, 19.0], 2.7], [[18.8, 0, 15.0], 3.2], [[19.8, -0.8, 10.6], 3.0], [[19.6, -2.0, 6.6], 2.6], [[16.4, -1.6, 10.6], 1.9], [[17.0, -3.0, 6.0], 1.7]].forEach(([p, h], i) => { const o = i > 3 ? -0.7 : 1; const q = [p[0] * m, p[1], p[2]]; tongue(`fire blade ${k}${i}`, [q, add(q, [m * o * 1.0, 0.4, h * 0.35]), add(q, [m * o * 0.9, 0.7, h * 0.75]), add(q, [m * o * 1.8, 0.8, h * 1.25])], 0.62, (r, { t }) => [[`fore${k}`, 1 - 0.8 * t], [`fire_blade${k}`, 0.8 * t]]); });
  [[[-1.8, -2.4, 35.0], [-0.2, 0.1, 1]], [[2.6, -0.6, 34.6], [0.45, 0.3, 1]], [[-4.8, 0.2, 33.2], [-0.6, 0.4, 0.9]], [[5.6, 1.6, 32.2], [0.8, 0.5, 0.7]], [[1.0, 2.6, 34.0], [0.3, 0.8, 0.9]]].forEach(([p, d], i) => { const u = unit(d); tongue(`fire mane ${i}`, [p, add(p, mul(u, 1.5)), add(p, add(mul(u, 2.8), [0.5 * Math.sin(i * 2), 0.4, 0])), add(p, add(mul(u, 4.4), [0.9 * Math.cos(i * 2), 1.0, 0]))], 0.72, (q, { t }) => maneW(q, t)); });
}

// Bankaiser (Dark / Steel, legendary): a hulking reaper buried in a mantle of black feathers. Sculpted (src/sculpt.mjs).
//
// From the sprite: a horned white beast skull with red slashes for eyes, low between the shoulders in a shaggy black hood and a wound
// scarf, ONE great horn on its right and a broken stump on its left; a huge mantle of black and grey feather blades, long over
// its left shoulder, ragged at the hem; a red gem on the chest in a fan of crimson feathers; bone armour on the left arm down to a bone claw,
// spikes of bone on that shoulder; the right arm in black plate with a beaked skull on the shoulder, holding a great white crescent; black
// armoured legs with red seams, bone knees, three red talons a foot; red fire curling off it; on the back a spine and ribs of bone
// and a second gem. The stance is the game's: facing -Y, hunched on planted feet, the crescent standing at its right side.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { clump, lock, pastBend, scaleW } from './lib/parts.mjs';
import { kit, onto } from './lumyth.mjs';

const RAMPS = {
  plume: [[0, '#040405'], [0.25, '#101114'], [0.5, '#24262b'], [0.72, '#42454d'], [0.9, '#6c707a'], [1, '#9498a2']],
  plate: [[0, '#050507'], [0.3, '#17181c'], [0.6, '#34363d'], [0.82, '#64676f'], [1, '#b4b7be']],
  bone: [[0, '#1c1a1c'], [0.2, '#5c585a'], [0.45, '#a89e94'], [0.7, '#e2d8ca'], [0.88, '#fdf5e6'], [1, '#ffffff']],
  blade: [[0, '#1c1e22'], [0.3, '#54585e'], [0.55, '#9a9ea4'], [0.8, '#dcdedf'], [1, '#ffffff']],
  crimson: [[0, '#1c0204'], [0.3, '#5c060c'], [0.6, '#ae1418'], [0.85, '#e02c26'], [1, '#ff6a58']],
  fire: [[0, '#5c0612'], [0.4, '#b41a26'], [0.7, '#e83c40'], [1, '#ff9a90']],
  gem: [[0, '#5a0412'], [0.35, '#b81024'], [0.65, '#f2364a'], [0.88, '#ff8c98'], [1, '#ffffff']],
  eye: [[0, '#a00410'], [0.5, '#ff1c24'], [1, '#ff9a80']],
  ink: [[0, '#020203'], [1, '#17171b']],
  mouth: [[0, '#14040a'], [1, '#6c1424']],
};

// ---- the skeleton's numbers -----------------------------------------------------------------------------------------------------

const side = (S) => (S === 'L' ? 1 : -1);
const STEP = { L: 0.9, R: -1.5 };
const legAt = (S, p, k = 1) => [side(S) * p[0], p[1] + STEP[S] * k, p[2]];
export const J = {
  body: [0, 1, 14.4], chest: [0, 0.6, 20.0], head: [0, -2.6, 30.6],
  hip: { L: legAt('L', [4.4, 0.6, 13.4], 0), R: legAt('R', [4.4, 0.6, 13.4], 0) },
  knee: { L: legAt('L', [7.6, -3.4, 8.8], 0.6), R: legAt('R', [7.6, -3.4, 8.8], 0.6) },
  ankle: { L: legAt('L', [8.2, -0.8, 3.6]), R: legAt('R', [8.2, -0.8, 3.6]) },
  shoulder: { L: [8.0, -0.8, 27.6], R: [-8.0, -0.8, 27.6] },
  elbow: { L: [11.4, -2.4, 21.4], R: [-11.6, -2.6, 21.6] },
  wrist: { L: [10.6, -6.0, 16.8], R: [-12.4, -6.6, 18.2] },
  hood: [0, 0.4, 35.4],
  capeB: [[0, 5.0, 28.0], [0, 7.6, 18.0]], capeL: [[8.4, 3.0, 27.0], [13.4, 4.4, 19.0]], capeR: [[-8.4, 3.0, 27.0], [-13.4, 4.4, 19.0]],
  flame: [[-7.4, 4.6, 30.6], [7.0, 4.8, 30.0], [-12.6, 5.0, 14.4], [12.8, 4.6, 12.0], [0.6, 6.8, 13.0]],
};
export const HEAD = { at: [0, -5.4, 33.4], pitch: 12 };
const HK = 1.16;
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HK);
J.jaw = headPlace.p([0, -0.6, -1.7]);
J.eye = { L: headPlace.p([1.5, -3.1, 0.35]), R: headPlace.p([-1.5, -3.1, 0.35]) };
const foreDir = (s) => unit(sub(J.wrist[s], J.elbow[s]));
/** The crescent's upper point as seen from the fist, and where the fist holds it. */
export const BLADE = unit([-0.12, 0.02, 1]);
J.grip = { L: add(J.wrist.L, mul(foreDir('L'), 1.6)), R: add(J.wrist.R, mul(foreDir('R'), 1.8)) };

// ---- weights --------------------------------------------------------------------------------------------------------------------------

const torsoW = (p) => { const c = ss(16.0, 21.5, p[2]); const h = ss(29.0, 31.6, p[2]) * ss(1.0, -3.0, p[1]); return [['body', 1 - c], ['chest', c * (1 - h)], ['head', c * h]]; };
const armW = (s, p) => { const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 1.4); return [[`arm${s}`, 1 - f], [`fore${s}`, f]]; };
function legW(p) {
  const s = p[0] >= 0 ? 'L' : 'R'; const o = s === 'L' ? 'R' : 'L';
  const th = sub(J.knee[s], J.hip[s]); const t = dot(sub(p, J.hip[s]), th) / dot(th, th);
  const leg = ss(-0.2, 0.42, t) * ss(16.4, 13.4, p[2]); const shin = pastBend(p, J.knee[s], th, sub(J.ankle[s], J.knee[s]), 1.4); const mid = 0.5 * ss(1.6, 0, Math.abs(p[0]));
  return [['body', 1 - leg], [`leg${s}`, leg * (1 - shin) * (1 - mid)], [`leg${o}`, leg * (1 - shin) * mid], [`shin${s}`, leg * shin]];
}
/** The mantle: three drops (back, left, right) of two links each, hung from the chest. */
function capeW(p) {
  const s = ss(3.5, 10.5, Math.abs(p[0])); const k = p[0] > 0 ? 'capeL' : 'capeR'; const on = ss(30.5, 25.5, p[2] + 0.12 * Math.abs(p[0])); const low = ss(23, 14, p[2]);
  return [['chest', 1 - on], ['capeB1', on * (1 - s) * (1 - low)], ['capeB2', on * (1 - s) * low], [`${k}1`, on * s * (1 - low)], [`${k}2`, on * s * low]];
}

export function build() {
  const S = sculpture(RAMPS); const K = kit(S, RAMPS); const R = rng(913); const jit = (a) => (R() * 2 - 1) * a;
  const c = { S, K, R, jit };
  torso(c); legs(c); feet(c); arms(c); boneArm(c); skullShoulder(c); head(c); hood(c); mantle(c); chest(c); backbone(c); crescent(c); flames(c);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.004 });
}

/** A red seam along a plate. */
function seam(S, name, pts, up, skin, w = 0.13) {
  S.sweep(name, { pts, seg: Math.max(4, (pts.length - 1) * 3), sides: 4, round: 0.6, caps: false, up, width: (t) => 0.02 + w * Math.sin(Math.PI * clamp(0.1 + 0.85 * t)) ** 0.5, thick: 0.08, ao: 0.2, paint: () => ({ m: 'fire', s: 0.52, glow: 0.12 }), skin });
}
const plate = (p, n, { cav, ridge }) => ({ m: 'plate', s: 0.56 - 0.7 * cav + 1.9 * Math.max(0, ridge - 0.33) + 0.16 * n[2] });
const bone = (p, n, { cav, ridge }) => ({ m: 'bone', s: 0.84 - 1.0 * cav + 0.3 * (ridge - 0.33) - 0.12 * ss(0.1, -0.9, n[2]) });

function torso({ S }) {
  const f = field([-14, -8, 10.6], [14, 7, 32], 0.23);
  f.add(ell([4.8, 3.9, 3.2], [0, 0.8, 14.0]));
  f.add(ell([4.6, 3.7, 3.6], [0, 0.3, 17.6]), 1.4);
  f.add(ell([6.6, 5.0, 4.8], [0, 0.0, 23.6]), 1.8);
  f.add(ell([7.0, 4.4, 3.6], [0, 1.2, 27.0]), 2);
  f.add(cone([0, -0.6, 28.4], [0, -3.4, 31.6], 4.0, 3.4), 1.6);
  f.add(both(ell([3.2, 1.6, 2.0], [2.9, -4.2, 24.2])), 0.4);
  for (const [i, z] of [21.2, 19.4, 17.6].entries()) f.add(both(cone([0.3, -4.2 + i * 0.35, z - 0.5], [3.7 - i * 0.2, -3.0 + i * 0.3, z + 0.5], 0.75, 0.62)), 0.12);
  for (const s of ['L', 'R']) {
    const [a, b, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]];
    f.add(ell([2.9, 2.9, 2.8], a), 1.0); f.add(cone(a, b, 2.3, 1.8), 0.6); f.add(cone(b, lerp3(b, w, 0.7), 1.75, 1.45), 0.4);
  }
  const trunk = ell([6.8, 5.0, 6.4], [0, 0.2, 24]); const arm = Object.fromEntries(['L', 'R'].map((s) => [s, cone(J.shoulder[s], J.elbow[s], 2.5, 1.9)]));
  const skin = (p) => { const s = p[0] > 0 ? 'L' : 'R'; const a = ss(-1.0, 1.5, trunk.d(...p) - arm[s].d(...p)) * Math.max(ss(5.6, 8.4, Math.abs(p[0])), ss(24.4, 22.8, p[2]) * ss(4.6, 6.2, Math.abs(p[0]))); return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a)]; };
  const lames = (p) => { const s = p[0] > 0 ? 'L' : 'R'; const d = sub(J.elbow[s], J.shoulder[s]); const t = dot(sub(p, J.shoulder[s]), d) / dot(d, d); if (Math.abs(p[0]) < 8.2 || t < 0.05) return -1; const u = t * 3.2; return u - Math.floor(u); };
  f.warp([-14, -8, 14], [14, 7, 29], (x, y, z) => 0.24 * Math.max(0, lames([x, y, z])));
  S.surface('torso', f, { tris: 2200, crease: 0.8, ao: 0.5, skin, paint: (p, n, q) => { const l = lames(p); return l < 0 ? plate(p, n, q) : { m: 'plate', s: 0.3 + 0.46 * l ** 2.2 - 0.3 * q.cav + 0.12 * n[2] }; } });
  const F = (x, z) => onto(f, [x, -9, z], [0, 1, 0], 0.05);
  const trim = (name, l) => S.sweep(name, { pts: l.map(([x, z]) => F(x, z)), seg: l.length * 3, sides: 4, round: 0.6, caps: false, up: [0, -1, 0], width: (t) => 0.03 + 0.16 * Math.sin(Math.PI * clamp(0.1 + 0.8 * t)) ** 0.5, thick: 0.1, ao: 0.3, paint: ({ side: x }) => ({ m: 'plate', s: 0.86 - 0.14 * x }), skin });
  for (const m of [1, -1]) { trim(`trim breast ${m}`, [[0.35, 25.6], [0.6, 23.4], [2.6, 22.6], [5.0, 23.5], [5.8, 25.2]].map(([x, z]) => [x * m, z])); trim(`trim belly ${m}`, [[0.5, 20.4], [2.2, 20.9], [4.0, 21.8]].map(([x, z]) => [x * m, z])); }
  for (const m of [1, -1]) {
    seam(S, `seam breast ${m}`, [[0.5, 22.4], [2.4, 22.1], [4.6, 22.9]].map(([x, z]) => F(x * m, z)), [0, -1, 0], skin);
    seam(S, `seam waist ${m}`, [[0.4, 18.4], [2.0, 18.9], [3.7, 19.8]].map(([x, z]) => F(x * m, z)), [0, -1, 0], skin); seam(S, `seam hip ${m}`, [[1.0, 13.4], [2.8, 14.8], [4.4, 15.4]].map(([x, z]) => F(x * m, z)), [0, -1, 0], skin);
  }
  // bone plates laced over the belly
  const b = field([-4.4, -6.4, 13.6], [4.4, -1, 21.6], 0.16);
  for (const [x, z, w] of [[0, 17.6, 1.15], [2.0, 18.1, 0.95], [-2.0, 18.1, 0.95]]) { b.add(ell([w, 0.7, 0.85], [x, -4.35 + 0.16 * x * x, z]), 0.06); }
  b.add(cone([0, -4.6, 17.0], [0, -3.9, 14.4], 0.7, 0.08), 0.25); b.add(both(cone([1.2, -4.2, 19.2], [3.2, -3.4, 20.2], 0.55, 0.12)), 0.15);
  S.surface('belly bone', b, { tris: 420, crease: 0.5, ao: 0.4, skin: torsoW, paint: bone });
}

function legs({ S }) {
  const f = field([-12.6, -7.6, 1.6], [12.6, 5.4, 17], 0.2);
  f.add(ell([4.8, 3.8, 2.8], [0, 0.6, 13.6]));
  for (const s of ['L', 'R']) {
    const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]];
    f.add(cone(add(h, [side(s) * 0.4, 0, 0]), k, 3.3, 2.3), 0.9); f.add(cone(k, a, 2.15, 1.55), 0.35);
    f.add(ell([1.7, 1.8, 2.2], add(lerp3(k, a, 0.4), [0, 0.7, 0])), 0.4);
    for (const t of [0.42, 0.74]) { const q = lerp3(k, a, t); const d = unit(sub(a, k)); f.add(cone(sub(q, mul(d, 0.3)), add(q, mul(d, 0.3)), 1.7, 2.25 - t * 0.25), 0.05); }   // greaves, plate over plate
    for (const t of [0.45, 0.72]) { const q = lerp3(h, k, t); const d = unit(sub(k, h)); f.add(cone(sub(q, mul(d, 0.3)), add(q, mul(d, 0.3)), 2.6, 3.3 - t * 0.5), 0.06); }
  }
  // plate over plate: each one light at its lower lip, in shadow where it slides under the next
  const lames = (p) => {
    const s = p[0] >= 0 ? 'L' : 'R'; const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]];
    const t = (A, B) => { const d = sub(B, A); return dot(sub(p, A), d) / dot(d, d); };
    const u = p[2] > k[2] - 0.4 ? t(h, k) * 3.2 : 4 + t(k, a) * 3.4; return u < 0.1 ? 0.5 : u - Math.floor(u);
  };
  f.warp([-12.6, -7.6, 3.6], [12.6, 5.4, 15], (x, y, z) => 0.24 * lames([x, y, z]));
  S.surface('legs', f, { tris: 2100, crease: 0.8, ao: 0.4, skin: legW, colour: 1.1, paint: (p, n, { cav, ridge }) => ({ m: 'plate', s: 0.3 + 0.46 * lames(p) ** 2.2 - 0.3 * cav + 0.8 * Math.max(0, ridge - 0.36) + 0.12 * n[2] }) });
  for (const s of ['L', 'R']) {
    const m = side(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]];
    const at = (A, B, t, x) => onto(f, add(lerp3(A, B, t), [x * m, -7, 0.6]), unit([0, 1, -0.05]), 0.05);
    seam(S, `seam thigh ${s}`, [at(h, k, 0.3, 1.8), at(h, k, 0.55, 0.9), at(h, k, 0.8, 1.6)], [0, -1, 0.2], legW); seam(S, `seam shin ${s}`, [at(k, a, 0.3, 1.2), at(k, a, 0.55, 0.3), at(k, a, 0.62, -0.9)], [0, -1, 0], legW); seam(S, `seam shin b ${s}`, [at(k, a, 0.62, 1.3), at(k, a, 0.86, 0.4), at(k, a, 0.94, -0.8)], [0, -1, 0], legW);
    // the knee: a small horned skull of bone
    const g = field([-2.6, -2.4, -2.6], [2.6, 1.6, 3.2], 0.16);
    g.add(ell([1.5, 1.0, 1.4], [0, -0.2, 0])); g.add(cone([0, -0.7, -0.6], [0, -0.7, -2.2], 0.75, 0.2), 0.4); g.add(both(cone([0.8, -0.4, 0.8], [1.8, -0.6, 2.7], 0.6, 0.06)), 0.35); g.add(cone([0, -0.8, 0.7], [0, -1.2, 2.2], 0.45, 0.06), 0.3);
    g.sub(cone([-1.3, -1.1, 0.35], [1.3, -1.1, 0.35], 0.07, 0.07), 0.15); g.sub(ell([2, 1, 2], [0, 1.4, -0.2]), 0.1);
    S.surface(`knee ${s}`, g, { tris: 380, crease: 0.45, ao: 0.4, place: placeAt(add(k, [m * 0.1, -1.75, 0.2]), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), skin: () => [[`leg${s}`, 0.5], [`shin${s}`, 0.5]], paint: bone });
  }
}

function feet({ S }) {
  const f = field([-3.6, -6.4, -0.6], [3.6, 3.2, 5], 0.17);
  f.add(ell([1.9, 2.2, 1.4], [0, -1.0, 1.5])); f.add(cone([0, 0.4, 3.6], [0, 0.2, 1.8], 1.65, 1.8), 0.4); f.add(ell([1.3, 1.3, 1.1], [0, 1.4, 1.2]), 0.5);
  for (const [o, y] of [[-1.7, -2.9], [0, -3.5], [1.7, -2.9]]) { f.add(cone([o * 0.7, -1.2, 1.9], [o, y, 1.25], 0.95, 0.85), 0.1); f.add(cone([o * 0.72, -0.9, 2.2], [o * 0.85, -1.9, 2.0], 0.7, 0.6), 0.08); }
  f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.12);
  for (const s of ['L', 'R']) {
    const a = J.ankle[s]; const m = side(s); const t = m * 16 * DEG; const place = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    const skin = (p) => { const w = ss(4.4, 3.0, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }; const foot = () => [[`foot${s}`, 1]];
    S.surface(`foot ${s}`, f, { tris: 560, crease: 0.55, ao: 0.4, place, skin, paint: plate });
    for (const [i, [o, y]] of [[-1.85, -3.6], [0, -4.2], [1.85, -3.6]].entries()) S.sweep(`talon ${s}${i}`, { pts: [[o, y + 0.5, 1.35], [o * 1.06, y - 1.0, 1.4], [o * 1.12, y - 2.4, 0.1]].map((p) => place.p(p)), seg: 6, sides: 6, caps: false, up: [0, 0, 1], width: (q) => 0.62 * (1 - q) ** 0.7 + 0.02, ao: 0.3, paint: ({ t: q, top }) => ({ m: 'crimson', s: 0.6 + 0.2 * top + 0.15 * q }), skin: foot });
    S.sweep(`spur ${s}`, { pts: [[0, 2.0, 1.4], [0, 3.2, 1.2], [0, 3.9, 0.15]].map((p) => place.p(p)), seg: 4, sides: 5, caps: false, up: [0, 0, 1], width: (q) => 0.5 * (1 - q) ** 0.7 + 0.02, ao: 0.3, paint: ({ top }) => ({ m: 'crimson', s: 0.6 + 0.2 * top }), skin: foot });
  }
}

/** The right arm: black plates, red seams and the fist on the crescent. */
function arms({ S }) {
  const s = 'R'; const [e, w] = [J.elbow.R, J.wrist.R]; const y = foreDir(s);
  const b = field([-3.4, -3, -3.4], [3.4, 6.6, 4], 0.17);
  for (const [t, r] of [[0.0, 2.2], [1.5, 2.1], [3.0, 1.95], [4.3, 1.9]]) b.add(cone([0, t - 0.5, 0], [0, t + 0.6, 0], r * 0.86, r), 0.08);
  b.add(cone([0, -0.2, 1.6], [0, -2.6, 2.6], 0.95, 0.08), 0.4);
  const Z = across([-1, 0.1, 0.3], y);
  S.surface('vambrace', b, { tris: 520, crease: 0.5, ao: 0.4, place: placeAt(e, [cross(y, Z), y, Z]), skin: () => [['foreR', 1]], paint: plate });
  // the fist: x along the haft (up), y on from the forearm, z out of the back of the hand
  const f = field([-3.4, -2.2, -2.8], [3.4, 4.6, 2.6], 0.15);
  f.add(rbox([1.75, 1.4, 1.0], [0, 0.6, 0.35], 0.75));
  for (let i = 0; i < 4; i++) {
    const x = 1.35 - i * 0.9; const yy = 1.7 - Math.abs(i - 1.2) * 0.12; const q = [[x, yy - 1.0, 1.0], [x, yy, 1.0], [x, yy + 0.95, 0.1], [x, yy + 0.45, -1.2], [x, yy - 0.9, -1.35]]; const r = [0.55, 0.62, 0.56, 0.52, 0.45];
    for (let j = 0; j < 4; j++) f.add(cone(q[j], q[j + 1], r[j], r[j + 1]), 0.05);
  }
  f.add([cone([1.6, 0.0, -0.3], [2.0, 1.3, -1.1], 0.66, 0.6), cone([2.0, 1.3, -1.1], [0.9, 2.3, -1.75], 0.56, 0.3)], 0.15);
  const gx = BLADE; const gy = across(y, gx); let gz = cross(gx, gy); if (gz[0] > 0) gz = mul(gz, -1);
  S.surface('fist R', f, { tris: 700, crease: 0.5, ao: 0.4, place: placeAt(sub(J.grip.R, mul(add(mul(gy, 1.75), mul(gz, -0.25)), 1.08)), [gx, gy, gz], 1.08), skin: () => [['handR', 1]], paint: plate });
}

/** The left arm in bone: spikes on the shoulder, shells down the arm, a claw. */
function boneArm({ S }) {
  const [a, e, w] = [J.shoulder.L, J.elbow.L, J.wrist.L]; const y = foreDir('L'); const u = unit(sub(e, a));
  const g = field([3, -6, 22], [16, 4, 37], 0.19);
  g.add(ell([3.3, 3.2, 2.7], [8.6, -1.4, 28.6])); g.sub(ell([3.1, 3.0, 2.8], [8.0, -1.2, 26.6]), 0.15);
  for (const [p, q, r] of [[[6.4, -2.6, 30.4], [4.6, -4.6, 35.4], 1.15], [[8.4, -2.0, 30.8], [8.2, -2.8, 35.6], 1.1], [[10.4, -1.2, 30.0], [12.6, -1.6, 34.0], 1.0], [[11.4, -0.6, 28.2], [15.0, -0.4, 30.0], 0.8]]) { const m = add(lerp3(p, q, 0.55), [0, -0.6, 0]); g.add(cone(p, m, r, r * 0.62), 0.5); g.add(cone(m, q, r * 0.62, 0.06), 0.3); }
  g.add(ell([3.0, 2.9, 2.2], [9.6, -1.4, 26.8]), 0.05); g.sub(ell([2.8, 2.8, 2.6], [8.8, -1.2, 25.2]), 0.12);
  g.warp([3, -6, 22], [16, 4, 30.6], (x, y, z) => { const q = (30.8 - z + 0.35 * (x - 8.6)) / 1.7; return 0.3 * (q - Math.floor(q)); });
  S.surface('bone shoulder', g, { tris: 900, crease: 0.6, ao: 0.4, skin: () => [['chest', 0.4], ['armL', 0.6]], paint: bone });
  const h = field([6, -9, 14], [16, 3, 27], 0.18);
  const front = across([0.2, -1, 0.1], u);
  h.add(cone(add(lerp3(a, e, 0.42), mul(front, 1.1)), add(lerp3(a, e, 0.86), mul(front, 1.0)), 1.25, 1.05), 0.1); h.add(cone(add(lerp3(a, e, 0.45), [1.6, 0, 0]), add(lerp3(a, e, 0.6), [3.2, 0.4, 1.2]), 0.8, 0.06), 0.3);
  h.add(ell([1.6, 1.6, 1.5], add(e, [0.6, 0.5, 0])), 0.15); h.add(cone(add(e, [0.9, 0.9, 0]), add(e, [2.4, 2.4, 0.9]), 0.8, 0.06), 0.3);
  const fr = across([0.75, -0.7, 0.2], y);
  for (const [t, r] of [[0.32, 1.35], [0.62, 1.25], [0.92, 1.15]]) h.add(cone(add(lerp3(e, w, t - 0.12), mul(fr, 0.75)), add(lerp3(e, w, t + 0.1), mul(fr, 0.95)), r * 0.85, r), 0.08);
  S.surface('bone arm', h, { tris: 780, crease: 0.5, ao: 0.4, skin: (p) => armW('L', p), paint: bone });
  // the claw: long bones, hanging open
  const c = field([-2.8, -1.6, -2.6], [2.8, 6.8, 2.2], 0.14);
  c.add(ell([1.45, 1.35, 0.8], [0, 0.6, 0.1]));
  for (let i = 0; i < 4; i++) { const x = 1.2 - i * 0.8; const q = [[x * 0.8, 1.2, 0.35], [x * 1.15, 2.6, 0.5], [x * 1.3, 3.9, -0.2], [x * 1.35, 5.3 - 0.25 * Math.abs(i - 1), -1.5]]; for (let j = 0; j < 3; j++) c.add(cone(q[j], q[j + 1], [0.5, 0.42, 0.36][j], [0.36, 0.34, 0.04][j]), 0.06); c.add(ell([0.46, 0.46, 0.46], q[1]), 0.06); }
  c.add([cone([1.1, 0.2, 0], [2.0, 1.4, -0.7], 0.5, 0.4), cone([2.0, 1.4, -0.7], [1.9, 2.9, -1.8], 0.38, 0.04)], 0.1);
  const cz = across([0.8, -0.2, 0.4], y); const cx = cross(y, cz);
  S.surface('bone claw', c, { tris: 760, crease: 0.45, ao: 0.4, place: placeAt(add(w, mul(y, -0.2)), [dot(cx, [0, -1, 0]) > 0 ? cx : mul(cx, -1), y, cz], 1.1), skin: () => [['handL', 1]], paint: bone });
}

/** The beaked skull on the right shoulder, looking back. */
function skullShoulder({ S }) {
  const f = field([-3.6, -6.6, -3.6], [3.6, 4, 3.6], 0.17);
  f.add(ell([2.3, 2.6, 2.2], [0, 0.4, 0.2])); f.add(cone([0, -1.4, 0.0], [0, -4.0, -0.7], 1.6, 0.95), 0.8); f.add(cone([0, -4.0, -0.7], [0, -5.9, -2.4], 0.9, 0.08), 0.5);
  f.add(both(cone([0.7, -2.0, 1.2], [2.3, 0.2, 1.5], 0.5, 0.4)), 0.4); f.sub(both(ell([0.6, 1.0, 0.7], [2.0, -1.2, 0.3])), 0.2); f.sub(both(ell([0.16, 0.7, 0.2], [0.85, -3.4, -0.2])), 0.12);
  f.sub(both(cone([1.8, 0.4, -1.4], [0.6, -5.0, -1.6], 0.1, 0.1)), 0.2);
  const o = unit([-0.62, 0.74, -0.12]); const z = across([0, 0, 1], o); const y = mul(o, -1);
  const place = placeAt([-9.4, 1.0, 29.6], [cross(y, z), y, z], 1.12); const skin = () => [['chest', 0.4], ['armR', 0.6]];
  S.surface('shoulder skull', f, { tris: 700, crease: 0.6, ao: 0.4, place, skin, paint: bone });
  for (const m of [1, -1]) { const e = field([-0.8, -0.8, -0.8], [0.8, 0.8, 0.8], 0.12); e.add(ell([0.42, 0.42, 0.42], [0, 0, 0])); S.surface(`shoulder eye ${m}`, e, { tris: 50, ao: 0, place: placeAt(place.p([1.65 * m, -1.35, 0.3]), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), skin, paint: () => ({ m: 'eye', s: 0.55, glow: 0.4 }) }); }
}

/** The skull. */
function head({ S }) {
  const T = (() => { const x = unit([0.86, 0.38, 0.52]); const y = across([0.4, -0.9, 0], x); return [x, y, cross(x, y)]; })();
  const f = field([-5, -8.4, -4], [5, 4, 7.4], 0.14);
  f.add(ell([2.9, 2.9, 2.6], [0, 0.4, 0.6]));
  f.add(cone([0, -1.6, -0.2], [0, -4.6, -1.0], 1.75, 1.05), 0.7); f.add(ell([1.15, 0.8, 0.7], [0, -4.9, -1.15]), 0.3);
  f.add(cone([0, -1.9, 1.7], [0, -4.7, -0.3], 0.75, 0.42), 0.4);
  f.add(both(cone([0.45, -3.2, 1.05], [2.5, -1.9, 2.35], 0.5, 0.55)), 0.35);                    // hard brows
  f.add(both(cone([1.5, -3.2, -0.6], [2.8, -0.8, -0.3], 0.55, 0.7)), 0.35);                    // cheekbones
  f.add(both(cone([2.8, -0.8, -0.3], [3.7, 0.2, 0.5], 0.55, 0.08)), 0.3);
  for (const [p, q, r] of [[[0.0, -2.2, 2.6], [0, -2.0, 4.4], 0.75], [[1.1, -1.9, 2.8], [1.7, -1.7, 4.0], 0.6], [[-0.9, -1.9, 2.8], [-1.0, -1.6, 3.6], 0.5]]) f.add(cone(p, q, r, 0.08), 0.35);   // the jagged crest
  f.sub(both(ell([1.15, 1.3, 0.5], [1.6, -3.3, 0.35], T)), 0.14); f.sub(both(ell([0.2, 0.7, 0.34], [0.42, -5.4, -0.55], [[0.95, 0, 0.3], [0, 1, 0], [-0.3, 0, 0.95]])), 0.1);
  f.sub(both(cone([0.95, -4.3, -0.1], [1.5, -3.5, -0.9], 0.08, 0.06)), 0.2); f.sub(cone([0.6, -3.0, 2.2], [1.6, -1.6, 3.1], 0.05, 0.04), 0.14); f.sub(cone([-1.7, -2.6, 1.9], [-2.2, -1.5, 2.8], 0.05, 0.04), 0.14);
  f.sub(rbox([4, 5.4, 1.3], [0, -4.2, -3.1], 0.15), 0.1);
  const hs = () => [['head', 1]];
  S.surface('skull', f, {
    tris: 2000, crease: 0.6, error: 0.025, ao: 0.4, place: headPlace, whole: true, skin: hs,
    paint: (p, n, { cav, ridge }) => {
      const q = [Math.abs(p[0]) - 1.6, p[1] + 3.1, p[2] - 0.35]; const e = Math.hypot(dot(T[0], q) / 1.24, dot(T[1], q) / 1.7, dot(T[2], q) / 0.6);
      if (e < 1) return { m: 'ink', s: 0.3 };
      if (Math.hypot((Math.abs(p[0]) - 0.42) / 0.26, (p[2] + 0.55) / 0.4) < 1 && p[1] < -4.6) return { m: 'ink', s: 0.4 };
      if (p[2] < -1.7 && n[2] < -0.6) return { m: 'mouth', s: 0.4 };
      return { m: 'bone', s: 0.92 - 0.9 * cav + 0.3 * (ridge - 0.33) - 0.3 * ss(1.35, 1, e) - 0.5 * ss(-0.6, 0.8, p[1]) };
    },
  });
  const j = field([-3, -6.4, -4.2], [3, 1.6, -1], 0.14);
  j.add(cone([0, 0.0, -2.5], [0, -4.0, -2.5], 1.2, 0.75)); j.add(both(cone([1.9, 0.2, -1.9], [0.6, -4.3, -2.35], 0.55, 0.4)), 0.35); j.sub(rbox([3.4, 6, 0.9], [0, -2.6, -0.95], 0.1), 0.08); j.sub(cone([0, -0.4, -1.7], [0, -3.9, -1.8], 0.7, 0.4), 0.2);
  S.surface('jaw', j, { tris: 340, crease: 0.5, ao: 0.4, place: headPlace, whole: true, skin: () => [['jaw', 1]], paint: (p, n, { cav }) => (n[2] > 0.45 && Math.hypot(p[0] / 0.9, (p[1] + 2.2) / 2.2) < 1 ? { m: 'mouth', s: 0.6 } : { m: 'bone', s: 0.78 - 0.7 * cav }) });
  const teeth = (name, list, joint) => { const t = field([-2.2, -6.4, -3.4], [2.2, -1.5, -0.8], 0.09); for (const [a, b, r] of list) t.add(both(cone(a, b, r, 0.04))); S.surface(name, t, { place: headPlace, whole: true, skin: () => [[joint, 1]], tris: 48 * list.length, paint: () => ({ m: 'bone', s: 0.9 }), ao: 0.3 }); };
  teeth('teeth', [[[0.35, -5.35, -1.5], [0.35, -5.4, -2.25], 0.19], [[0.85, -5.0, -1.5], [0.85, -5.05, -2.5], 0.22], [[1.2, -4.0, -1.5], [1.2, -4.0, -2.1], 0.17]], 'head'); teeth('lower teeth', [[[0.6, -4.5, -2.1], [0.62, -4.6, -1.5], 0.15], [[1.0, -3.4, -2.0], [1.02, -3.4, -1.5], 0.14]], 'jaw');
  for (const s of ['L', 'R']) {
    const e = field([0.2, -4.8, -0.8], [3.2, -1.6, 1.7], 0.09); e.add(ell([0.95, 0.5, 0.24], [1.6, -2.95, 0.35], T));
    S.surface(`eye ${s}`, e, { place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HK), skin: () => [[`eye${s}`, 1]], tris: 110, ao: 0, whole: true, paint: (p) => ({ m: 'eye', s: 0.95 - 0.6 * Math.hypot((p[0] - 1.45) / 0.8, (p[2] - 0.3) / 0.35), glow: 0.7 }) });
  }
  const E = (p) => headPlace.p(p); const horn = (name, pts, r, seg) => S.sweep(name, { pts: pts.map(E), seg, sides: 8, caps: false, up: [0, -1, 0.2], width: (t) => mix(r, 0.05, t ** 1.3), bump: (t, a) => 0.05 * Math.sin(t * 34 + a), ao: 0.4, paint: ({ t, a, top }) => ({ m: 'bone', s: 0.5 + 0.42 * ss(0, 0.35, t) + 0.08 * Math.sin(a * 3 + t * 9) + 0.08 * top }), skin: hs });
  horn('horn', [[-1.9, -0.8, 2.2], [-3.4, -0.6, 3.6], [-4.2, -0.4, 5.6], [-3.9, -0.4, 7.6], [-3.0, -0.6, 9.2]], 1.3, 14);
  horn('stump', [[2.0, -0.8, 2.2], [3.1, -0.6, 3.2], [3.5, -0.5, 4.3]], 0.95, 5);
}

/** The shaggy hood round the skull and the scarf wound under it. */
function hood({ S, R, jit }) {
  const C = [0, -2.9, 33.2]; const E = [4.5, 4.4, 4.7]; const w = (p, t) => { const k = 0.7 * ss(0.1, 0.9, t); const low = ss(31, 28.5, p[2]); return [['head', (1 - k) * (1 - low)], ['hood', k * (1 - low)], ['chest', low]]; };
  const f = field([-7, -8.6, 26], [7, 5, 39], 0.3); f.add(ell(E, C)); f.add(ell([5.6, 4.6, 3.0], [0, -1.6, 29.6]), 1.6); f.sub(ell([3.2, 4, 3.6], [0, -8.2, 33.4]), 0.3);
  S.surface('hood mass', f, { tris: 500, error: 0.15, paint: () => ({ m: 'plume', s: 0.18 }), skin: (p) => w(p, 0) });
  const rows = [[52, 11, 3.6, 0.8], [76, 11, 5.6, 0.95], [104, 9, 7.0, 1.1], [134, 8, 7.4, 1.2]]; const ax = [0, -1, 0];
  rows.forEach(([th, n, L0, W], r) => { for (let i = 0; i < n; i++) {
    const a = (((i + (r % 2) * 0.5) / n) * 360 + jit(5)) * DEG; const t = (th + jit(4)) * DEG; const [sn, cs] = [Math.sin(a), Math.cos(a)]; if (sn < -0.55) continue;
    const d = [Math.sin(t) * cs, Math.cos(t) * ax[1], Math.sin(t) * sn]; const root = add(C, [d[0] * E[0], d[1] * E[1], d[2] * E[2]]); const nrm = unit([d[0] / E[0], d[1] / E[1], d[2] / E[2]]);
    const flow = across([0, 1, 0.1 + 0.35 * Math.max(0, sn)], nrm); const dir = unit(add(mul(flow, 1), mul(nrm, 0.62 - 0.08 * r))); const end = unit(add(dir, [cs * 0.2 + jit(0.12), 0.5, 0.3 * Math.max(0, sn) - 0.7 * ss(0.4, -0.3, sn) - 0.12 * r + jit(0.1)]));
    clump(S, `hood ${r}.${i}`, { root, dir, end, out: across(nrm, dir), L: L0 * (1 + jit(0.16)), W: W * (1 + jit(0.1)), seg: 5, m: 'plume', base: 0.2, tone: -0.2 + jit(0.1), depth: 0.4, skin: (p, { t: q }) => w(p, q) }, R, r === 0 ? 2 : 3);
  } });
  // the scarf: loose rolls of cloth across the throat
  for (const [i, [z, r, y, tilt]] of [[30.4, 5.0, -1.6, 0.14], [29.0, 5.9, -1.2, -0.12], [27.6, 6.7, -0.8, 0.16]].entries()) S.sweep(`scarf ${i}`, {
    pts: Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * r, y + Math.sin(a) * r * -0.86, z + Math.cos(a) * r * tilt + 0.5 * Math.sin(a) - 0.4]; }),
    seg: 26, sides: 8, round: 0.8, up: (t, tan) => across([0, 0, 1], tan), width: (t) => 1.05 + 0.25 * Math.sin(t * 19 + i), thick: 0.95, bump: (t, a) => 0.2 * Math.sin(a * 3 + t * 30), ao: 0.45, paint: ({ a, t, top }) => ({ m: 'plume', s: 0.34 + 0.42 * Math.max(0, Math.sin(a * 3 + t * 30)) + 0.14 * top }), skin: (p) => { const h = ss(28.6, 30.6, p[2]) * 0.5; return [['chest', 1 - h], ['head', h]]; },
  });
}

/** The mantle: a dark lining, then tier on tier of feather blades, longest over the left shoulder. */
function mantle({ S, K, R, jit }) {
  const at = (u, v) => { const th = (u * 2 - 1) * 126 * DEG; const wd = Math.sin(th); const r = mix(6.4, 13.2 - 4.4 * Math.cos(th) ** 2, v ** 0.8); return [wd * r, 1.2 + Math.cos(th) * mix(4.4, 8.4, v ** 0.9), mix(29.4, 8.6 + 1.0 * Math.abs(wd), v)]; };
  // the lining stops short of the blades that cover it, most at its two front corners: it must not show when the mantle flares
  K.sheet('lining', { nu: 40, nv: 20, at: (u, v) => at(mix(0.03, 0.97, u), v * (0.86 - 0.34 * ss(0.62, 1, Math.abs(u * 2 - 1)) - 0.05 * Math.max(0, Math.sin(u * 60)))), thick: () => 0.5, out: (p) => [p[0], p[1] - 0.5, 1], tris: 700, error: 0.05, ao: 0.4, skin: capeW, paint: ({ u, v, back }) => ({ m: 'plume', s: (back ? 0.24 : 0.14) + 0.12 * Math.max(0, Math.sin(u * 70)) * v }) });
  // [height on the lining, how many, length, width, lift off it]
  const rows = [[0.9, 16, 5.4, 1.4, 0.18], [0.7, 16, 8.0, 1.55, 0.24], [0.5, 15, 9.0, 1.65, 0.3], [0.3, 14, 9.4, 1.7, 0.4], [0.1, 13, 8.8, 1.7, 0.5]];
  rows.forEach(([v, n, L0, W, lift], r) => { for (let i = 0; i < n; i++) {
    const u = clamp((i + (r % 2 ? 0.5 : 0.15)) / n + jit(0.012), 0.01, 0.99); const p = at(u, v + jit(0.02)); const th = (u * 2 - 1) * 126 * DEG;
    const out = unit([Math.sin(th), Math.cos(th) * 0.9, 0.25]); const down = unit(sub(at(u, Math.min(1, v + 0.1)), at(u, Math.max(0, v - 0.1))));
    if (r > 1 && Math.abs(th) < 34 * DEG) continue;                                                            // the bone back shows between its halves
    const left = ss(0.2, 0.9, Math.sin(th)); const right = ss(0.2, 0.9, -Math.sin(th));                            // the long blades swept out over its left shoulder; the right ones hang low
    const dir = unit(add(add(down, mul(out, lift + 0.6 * left)), [0, 0, 0.55 * left * ss(4, 1, r)])); const end = unit(add(dir, [0.25 * left - 0.15 * right, 0, -0.45 + 0.25 * left]));
    const L = L0 * (1 + 0.28 * left + 0.1 * right + jit(0.14));
    clump(S, `feather ${r}.${i}`, { root: add(p, mul(out, 0.2)), dir, end, out: across(out, dir), L, W: W * (1 + jit(0.1)), T: 0.3, seg: 5, m: 'plume', base: 0.24, tone: -0.2 + jit(0.13), depth: 0.4, skin: capeW }, R, r === 0 && i % 2 ? 2 : 3);
  } });
  // coat tails in front of the thighs
  for (const m of [1, -1]) for (const [i, [x, y, z, dx, L]] of [[1.0, -3.4, 14.2, 0.05, 6.8], [2.6, -3.2, 14.6, 0.2, 7.4], [5.6, -1.2, 14.6, 0.55, 8.0]].entries()) { const dir = unit([dx * m + jit(0.06), -0.22, -1]); clump(S, `tail ${m}${i}`, { root: [x * m, y, z], dir, end: unit(add(dir, [0, 0.1, -0.3])), out: across([m * dx, -1, 0], dir), L, W: 1.2, T: 0.3, seg: 5, m: 'plume', base: 0.3, tone: -0.12 + jit(0.08), skin: (p, { t }) => { const s = m > 0 ? 'L' : 'R'; return [['body', 1 - 0.55 * t], [`leg${s}`, 0.55 * t]]; } }, R, 3); }
}

/** The gem on the chest in its fan of crimson feathers. */
function chest({ S, jit }) {
  const at = [-0.2, -7.9, 26.2]; const skin = () => [['chest', 1]];
  for (const [i, [deg, L]] of [[190, 8.4], [205, 8.6], [220, 8.0], [236, 7.0], [252, 6.0], [270, 5.4], [288, 5.8], [304, 6.6], [320, 7.0], [337, 6.6]].entries()) { const d = [Math.cos(deg * DEG), Math.sin(deg * DEG)]; const dir = unit([d[0], 0.06 + 0.2 * Math.abs(d[0]), d[1]]); lock(S, `crimson ${i}`, { root: add(at, [d[0] * 0.8, 0.3 + 0.12 * (i % 2), d[1] * 0.7]), dir, end: unit(add(dir, [0, 0.3 * Math.abs(d[0]) + 0.05, -0.35])), out: across([d[0] * 0.3, -1, 0.15], dir), L: L + jit(0.3), W: 0.98, T: 0.35, seg: 6, m: 'crimson', base: 0.3, tone: -0.14 + 0.12 * (i % 2), skin }); }
  gem(S, 'gem', at, [0, -1, 0.12], 1.75, skin);
}
/** A cut stone in a thin dark setting. */
function gem(S, name, at, out, r, skin) {
  const n = unit(out); const u = across([0, 0, 1], n); const b = cross(u, n); const f = field([-r * 1.3, -r * 1.3, -r], [r * 1.3, r * 1.3, r], r * 0.1);
  f.add(ell([r * 0.95, r * 1.1, r * 0.62], [0, 0, 0]));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; const d = unit([Math.cos(a), Math.sin(a), 0.9]); f.and({ d: (x, y, z) => x * d[0] + y * d[1] + z * d[2] - r * 0.74, lo: [0, 0, 0], hi: [0, 0, 0] }, 0.03); }
  S.surface(name, f, { tris: 200, error: 0.02, ao: 0.1, place: placeAt(at, [b, u, n]), skin, paint: (p, m) => ({ m: 'gem', s: 0.5 + 0.34 * dot(m, unit([0.4, 0.6, 0.5])) + 0.35 * ss(0.5, 0, Math.hypot(p[0] - 0.3 * r, p[1] - 0.4 * r) / r), glow: 0.18 }) });
  S.sweep(`${name} setting`, { pts: Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return add(add(at, mul(n, -r * 0.1)), add(mul(b, Math.cos(a) * r), mul(u, Math.sin(a) * r * 1.14))); }), seg: 16, sides: 5, caps: false, up: n, width: () => r * 0.16, ao: 0.4, paint: ({ top }) => ({ m: 'plate', s: 0.6 + 0.3 * top }), skin });
}

/** A spine and ribs of bone down the back, seen between the halves of the mantle, and the second gem. */
function backbone({ S }) {
  const P = (z) => [0, spline1([6.7, 7.6, 8.5, 9.4], (28.6 - z) / 12.6), z]; const f = field([-6.4, 3.4, 14.6], [6.4, 12, 31], 0.2);
  for (let i = 0; i < 7; i++) { const p = P(28.4 - i * 1.85); f.add(ell([0.8, 0.75, 0.72], p), 0.12); f.add(cone(p, add(p, [0, 1.2, -0.5]), 0.42, 0.08), 0.15); }
  f.add(both(ell([2.0, 0.8, 1.7], [2.9, 6.4, 27.6])), 0.1);
  for (let i = 0; i < 4; i++) { const p = P(25.4 - i * 1.85); f.add(both(cone(add(p, [0.4, 0, 0]), add(p, [2.3, -0.2, -0.7]), 0.5, 0.42)), 0.15); f.add(both(cone(add(p, [2.3, -0.2, -0.7]), add(p, [3.7 - i * 0.3, -1.0, -2.2]), 0.42, 0.08)), 0.12); }
  S.surface('backbone', f, { tris: 1500, crease: 0.55, ao: 0.4, skin: capeW, paint: bone });
  gem(S, 'back gem', add(P(15.4), [0, 0.3, 0]), [0, 1, 0.1], 1.25, capeW);
}

/** The crescent: a moon of white steel, black along its inner edge, bound to the fist. */
export const MOON = [[-10.6, -7.0, 37.4], [-15.6, -7.0, 34.4], [-18.9, -6.9, 29.2], [-19.8, -6.9, 23.2], [-17.6, -7.0, 17.2], [-12.8, -7.2, 13.2], [-6.6, -7.5, 12.4]];
function crescent({ S }) {
  const skin = () => [['blade', 1]]; const N = [0.06, -1, 0.02];
  const wide = (t) => spline1([0.03, 1.75, 2.75, 3.15, 2.85, 1.75, 0.03], t);
  S.sweep('blade', { pts: MOON, seg: 38, sides: 8, round: 0.25, caps: false, up: N, width: wide, thick: (t) => 0.15 + 0.4 * Math.sin(Math.PI * t), ao: 0.2, paint: ({ side: x }) => ({ m: 'blade', s: x < -0.9 ? 0.06 : x < -0.5 ? 0.36 : x < 0.3 ? 0.8 : x < 0.9 ? 1 : 0.86 }), skin });
  // the haft: a black grip spanning the hollow through the fist, and the bindings on the blade
  const g = J.grip.R; const a = spline(MOON, 0.3); const b = spline(MOON, 0.86);
  S.sweep('haft', { pts: [a, add(lerp3(a, g, 0.5), [0.9, 0, 1.6]), add(g, mul(BLADE, 1.6)), sub(g, mul(BLADE, 1.8)), add(lerp3(g, b, 0.6), [0.7, 0, 0.4]), b], seg: 24, sides: 6, up: N, width: (t) => 0.62 + 0.5 * (Math.abs(t - 0.5) * 2) ** 3, bump: (t, q) => 0.1 * Math.sin(t * 70 + q), ao: 0.4, paint: ({ t, a: q }) => ({ m: 'plate', s: 0.46 + 0.25 * Math.sin(t * 70 + q) }), skin });
}

/** Red fire curling off the mantle. */
function flames({ S }) {
  const list = [
    [0, [[-7.0, 4.8, 30.0], [-9.4, 4.6, 32.6], [-7.8, 4.4, 35.0], [-9.8, 4.2, 37.0], [-8.4, 4.0, 39.2]], 0.95], [0, [[-8.6, 4.4, 29.0], [-11.6, 4.0, 30.8], [-11.0, 3.8, 33.2], [-12.6, 3.6, 34.8]], 0.7],
    [1, [[6.8, 5.0, 29.6], [9.4, 5.0, 31.8], [8.8, 4.8, 34.4], [10.8, 4.6, 36.4]], 0.8], [2, [[-11.8, 5.4, 15.4], [-15.2, 5.2, 14.4], [-17.4, 5.0, 16.2], [-16.8, 4.8, 18.6], [-18.2, 4.6, 20.0]], 0.9],
    [3, [[11.6, 5.0, 12.4], [14.6, 4.8, 10.6], [17.4, 4.6, 12.0], [18.6, 4.4, 14.6], [17.8, 4.2, 16.6]], 0.95], [3, [[10.0, 5.2, 9.6], [12.6, 5.0, 7.8], [15.0, 4.8, 8.6], [16.6, 4.6, 7.4]], 0.65], [4, [[-2.6, 8.2, 11.0], [-0.4, 8.6, 8.8], [2.0, 8.4, 9.4], [3.8, 8.2, 7.4], [5.8, 8.0, 7.8]], 0.7],
  ];
  list.forEach(([j, pts, w], i) => S.sweep(`flame ${i}`, { pts, seg: 14, sides: 5, round: 0.6, caps: false, up: (t, tan) => across([0.15, pts[0][2] > 25 ? -1 : 1, 0.2], tan), width: (t) => 0.03 + w * Math.sin(Math.PI * clamp(0.06 + 0.94 * t ** 0.75)) * (1 - 0.3 * t), thick: (t) => 0.4 * (1 - 0.7 * t), ao: 0.1, occludes: false, paint: ({ t, side: x }) => ({ m: 'fire', s: 0.5 + 0.35 * t + 0.14 * (1 - Math.abs(x)), glow: 0.22 }), skin: (p, { t }) => { const k = ss(0.05, 0.5, t); return [...scaleW(capeW(p), 1 - k), [`flame${j + 1}`, k]]; } }));
}

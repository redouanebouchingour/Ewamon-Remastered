// Hollowmane: a lean demon in black chitin that wears a dead man's grin. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a human skull for a face, domed and seamed, brow drawn down over small red eyes, two rows of clenched teeth, a sharp chin;
// a pair of ridged ram's horns curling out and down beside it; an enormous white mane, grey in its folds, that rises off the brow, sweeps back
// and to its left in long licks with hooked tips and falls to the knees; black shells over maroon flesh, two horns on each
// pauldron, a red orb of a heart sunk in the breastbone; long arms with spikes at the elbow that end not in hands but in smooth
// crescent scythes of bone; bone spikes on the knees and behind the shins, bone claws; crimson embers round the feet and the blades.
// The stance is the game's: facing -Y, crouched on planted feet, blades hanging ready.
//
// Its Rage form (sculpt/hollowmane_rage.mjs) is this body torn open: both stand on the same pivots, limbs and mane joints.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit,
} from '../src/sculpt.mjs';
import { J as RAGE } from './hollowmane_rage.mjs';
import { lockOf, onto, pastBend, scaleW, snap } from './lib/kit.mjs';

const RAMPS = {
  shell: [[0, '#060506'], [0.28, '#1b191c'], [0.52, '#38343a'], [0.76, '#615a60'], [1, '#a29a9e']],
  flesh: [[0, '#10050a'], [0.3, '#32121c'], [0.58, '#5c2834'], [0.84, '#864650'], [1, '#b27478']],
  bone: [[0, '#2a201c'], [0.22, '#6e6054'], [0.45, '#b8a27e'], [0.7, '#ecd8a8'], [0.88, '#fff0c8'], [1, '#fff9e4']],
  horn: [[0, '#0a0809'], [0.35, '#2c2626'], [0.65, '#574c4a'], [0.88, '#8c7e76'], [1, '#c4b6a8']],
  mane: [[0, '#38302e'], [0.2, '#84746e'], [0.42, '#c2aea2'], [0.62, '#f0dcc8'], [0.82, '#fff2e0'], [1, '#fffaf0']],
  fire: [[0, '#5a103c'], [0.4, '#a01444'], [0.7, '#e02440'], [1, '#ff7a60']],
  heart: [[0, '#5a0410'], [0.4, '#c80c20'], [0.7, '#ff2a38'], [1, '#ffb0a0']],
  eye: [[0, '#a00412'], [0.5, '#ff1c2c'], [1, '#ffb090']],
  ink: [[0, '#020102'], [1, '#160c10']],
};

// ---- the skeleton's numbers ------------------------------------------------------------------------------------------------

const side = (S) => (S === 'L' ? 1 : -1);
export const HEAD = { at: [0, -8.5, 29.2], pitch: -5 };
const HK = 1.3;
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HK);
/** The human jaw hinges under the ear; it is modelled clenched. */
const JAW = [0, 0.3, -1.5]; const EYE = [1.16, -2.75, 0.22];
export const J = { ...RAGE, jaw: headPlace.p(JAW), eye: { L: headPlace.p(EYE), R: headPlace.p([-EYE[0], EYE[1], EYE[2]]) } };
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
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(1912); const jit = (a) => (R() * 2 - 1) * a; const c = { S, R, jit };
  torso(c); legs(c); feet(c); arms(c); scythes(c); skull(c); horns(c); mane(c); embers(c);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.004 });
}

const shell = (p, n, { cav, ridge }) => ({ m: 'shell', s: 0.6 - 0.7 * cav + 1.6 * Math.max(0, ridge - 0.34) + 0.16 * n[2] });
const flesh = (p, n, { cav, ridge }) => ({ m: 'flesh', s: 0.62 - 0.9 * cav + 0.5 * (ridge - 0.33) + 0.1 * n[2] });
/** A curved spike. */
function spike(S, name, pts, r, m, skin, { seg = 7, sides = 6, flat = 1, up = [0, -1, 0], paint = null, rough = 0 } = {}) { S.sweep(name, { pts, seg, sides, caps: false, up, width: (t) => r * clamp(1 - t) ** 0.8 + 0.02, thick: (t) => r * flat * clamp(1 - t) ** 0.8 + 0.02, bump: rough ? (t, a) => rough * Math.sin(t * 40 + a * 2) : null, ao: 0.45, paint: paint ?? (({ t, top, side: x }) => ({ m, s: 0.42 + 0.3 * t + 0.18 * top + 0.1 * x })), skin }); }

function torso({ S }) {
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
  // the heart: a red orb in a collar of raw flesh, sunk between the plates of the chest
  const at = onto(f, [0, -10, 21.6], [0, 1, 0], 0); const chest = () => [['chest', 1]]; const c = add(at, [0, 0.35, 0]);
  const g0 = field([-3, -8.6, 18.6], [3, -1.6, 24.6], 0.13); g0.add(ell([2.35, 1.0, 2.35], add(c, [0, 0.2, 0]))); g0.sub(ell([1.62, 1.6, 1.62], add(c, [0, -0.9, 0])), 0.2);
  S.surface('heart collar', g0, { tris: 420, crease: 0.5, ao: 0.3, skin: chest, paint: (p, n, q) => { const r = Math.hypot(p[0] - c[0], p[2] - c[2]); return r < 1.72 ? { m: 'ink', s: 0.3 } : flesh(p, n, { ...q, cav: q.cav * 0.6 }); } });
  const o = field([-1.8, -8.8, 19.4], [1.8, -2.6, 23.8], 0.12); o.add(ell([1.22, 1.0, 1.22], add(c, [0, -0.35, 0])));
  S.surface('heart', o, { tris: 300, ao: 0, occludes: false, skin: chest, paint: (p) => { const r = Math.hypot(p[0] - c[0] - 0.12, p[2] - c[2] - 0.12); return { m: 'heart', s: mix(1, 0.42, ss(0.15, 1.05, r)), glow: 0.5 }; } });
  // pauldrons: black shells, a long horn and a short one on each
  const g = field([3, -7, 21.4], [13.4, 4, 31.4], 0.19); const A = [[0.86, 0, -0.5], [0, 1, 0], [0.5, 0, 0.86]];
  g.add(ell([3.4, 3.3, 2.5], [8.2, -1.8, 26.6], A)); g.add(ell([3.2, 3.1, 1.9], [9.0, -1.8, 25.0], A), 0.05); g.sub(ell([3.0, 2.9, 3.0], [7.6, -1.7, 23.6], A), 0.12); g.sub(cone([6.2, -5.4, 26.6], [10.6, -4.6, 26.2], 0.1, 0.1), 0.2);
  for (const [k, m] of [['L', 1], ['R', -1]]) {
    const sk = () => [['chest', 0.4], [`arm${k}`, 0.6]]; const X = (l) => l.map((p) => [p[0] * m, p[1], p[2]]);
    S.surface(`pauldron ${k}`, g, { tris: 500, crease: 0.6, ao: 0.4, place: placeAt([0, 0, 0], [[m, 0, 0], [0, 1, 0], [0, 0, 1]]), skin: sk, paint: shell });
    [[[[7.6, -2.4, 28.2], [8.3, -3.0, 30.6], [8.0, -3.4, 33.6]], 1.35], [[[10.0, -2.4, 27.4], [11.4, -2.8, 28.6], [12.0, -3.0, 30.6]], 0.95]].forEach(([p, r], i) => spike(S, `pauldron spike ${k}${i}`, X(p), r, 'horn', sk));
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
  S.surface('legs', f, { tris: 2000, crease: 0.8, ao: 0.4, colour: 1.0, skin: legW, paint: (p, n, q) => (raw(p) ? flesh(p, n, q) : { m: 'shell', s: 0.34 + 0.46 * lames(p) ** 2.2 - 0.35 * q.cav + 0.9 * Math.max(0, q.ridge - 0.36) + 0.14 * n[2] }) });
  for (const s of ['L', 'R']) {
    const m = side(s); const [k, a] = [J.knee[s], J.ankle[s]]; const kn = () => [[`leg${s}`, 0.5], [`shin${s}`, 0.5]]; const sh = () => [[`shin${s}`, 1]];
    spike(S, `knee spike ${s}`, [[k[0], k[1] - 0.9, k[2] + 0.1], [k[0] + m * 0.5, k[1] - 2.8, k[2] + 1.0], [k[0] + m * 1.4, k[1] - 4.6, k[2] + 2.8]], 1.35, 'bone', kn, { sides: 7, paint: ({ t, top }) => ({ m: 'bone', s: 0.62 + 0.3 * t + 0.12 * top }) }); spike(S, `knee spike low ${s}`, [[k[0] - m * 0.2, k[1] - 0.9, k[2] - 0.8], [k[0] - m * 0.1, k[1] - 2.0, k[2] - 1.4], [k[0], k[1] - 3.2, k[2] - 1.5]], 0.75, 'bone', kn, { paint: ({ t, top }) => ({ m: 'bone', s: 0.58 + 0.3 * t + 0.12 * top }) });
    spike(S, `heel spike ${s}`, [[a[0], a[1] + 0.6, a[2] + 0.4], [a[0] + m * 0.2, a[1] + 1.9, a[2] + 1.2], [a[0] + m * 0.4, a[1] + 2.6, a[2] + 3.0]], 0.72, 'bone', sh, { up: [0, 1, 0] });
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
  // the forearm: a black shell on the outside, flesh within, spikes from the elbow down its back
  const v = field([-2.8, -2.4, -3], [2.8, 8.6, 2.8], 0.16); v.add(cone([0, 0.2, 0.2], [0, 6.4, 0.2], 1.75, 1.5)); v.add(cone([0, -0.3, 0.6], [0, 3.0, 0.9], 1.25, 1.0), 0.12); v.add(cone([0, 3.4, 0.5], [0, 6.6, 0.6], 1.2, 1.15), 0.08); v.sub(cone([-2.4, 3.2, 1.5], [2.4, 3.8, 1.5], 0.12, 0.12), 0.2);
  for (const s of ['L', 'R']) {
    const m = side(s); const e = J.elbow[s]; const y = foreDir(s); const z = across([m, 0.25, 0.5], y); const x = cross(y, z); const pl = placeAt(e, [x, y, z]); const sk = () => [[`fore${s}`, 1]];
    S.surface(`vambrace ${s}`, v, { tris: 620, crease: 0.55, ao: 0.4, colour: 1.4, place: pl, skin: sk, paint: (p, n, q) => (p[2] < -0.15 + 0.14 * Math.sin(p[1] * 1.6) ? flesh(p, n, q) : shell(p, n, q)) });
    [[[0, -0.5, 1.4], [0, -1.7, 2.9], [0, -2.2, 5.0]], [[0.2, 1.4, 1.7], [0.3, 0.7, 3.2], [0.3, 0.5, 5.0]], [[0, 3.4, 1.5], [0.1, 2.9, 2.8], [0.1, 2.9, 4.1]]].forEach((p, i) => spike(S, `elbow spike ${s}${i}`, p.map((q) => pl.p(q)), 0.82 - 0.14 * i, 'horn', sk));
  }
}

/** The scythes: one smooth crescent of bone each, on from the wrist, out and down: its outer side sharp, a groove along the flat. */
export const EDGE = [[12.0, -4.4, 16.6], [13.6, -5.6, 14.6], [16.2, -6.8, 11.2], [17.5, -7.5, 7.0], [17.2, -7.7, 2.6]];
function scythes({ S }) {
  for (const [k, m] of [['L', 1], ['R', -1]]) {
    const pts = EDGE.map((p) => [p[0] * m, p[1], p[2]]); const sk = () => [[`fore${k}`, 1]]; const N = [m * 0.3, -1, 0.25]; const w = (t) => (t < 0.18 ? mix(1.35, 1.75, ss(0, 0.18, t)) : 1.75 * (1 - ((t - 0.18) / 0.82) ** 1.7)) + 0.03;
    S.sweep(`scythe ${k}`, { pts, seg: 26, sides: 12, round: 0.25, up: N, width: w, thick: (t) => 0.72 * (1 - 0.8 * t) + 0.03, ao: 0.3, paint: ({ side: x, t, top }) => { const o = -x * m; return { m: 'bone', s: 0.7 + 0.2 * o - 0.34 * ss(0.2, 0.02, Math.abs(o + 0.12)) * Math.abs(top) * ss(0.95, 0.75, t) - 0.3 * ss(0.12, 0, t) }; }, skin: sk });
    // the flesh it grows out of
    S.sweep(`root ${k}`, { pts: [add(pts[0], [0, 0.9, 1.0]), pts[0], lerp3(pts[0], pts[1], 0.55)], seg: 4, sides: 9, up: N, ao: 0.3, width: (t) => 1.75 - 0.25 * t, thick: (t) => 1.35 - 0.4 * t, paint: ({ n }) => ({ m: 'flesh', s: 0.5 + 0.2 * n[2] }), skin: sk });
  }
}

/** The lip of the clenched teeth in the head's frame: the grin climbs to its corners. */
const bite = (a) => -2.42 + 0.5 * Math.abs(a / 70) ** 1.8; const arcAt = (a, r) => [Math.sin(a * DEG) * r, -0.95 - Math.cos(a * DEG) * r * 1.22];
function skull({ S }) {
  const T = (() => { const x = unit([0.86, 0.34, 0.46]); const y = across([0.36, -0.92, 0], x); return [x, y, cross(x, y)]; })(); const hs = () => [['head', 1]]; const js = () => [['jaw', 1]]; const M = both;
  const f = field([-4.4, -5.2, -3.6], [4.4, 4, 5.4], 0.12);
  f.add(ell([2.7, 3.0, 2.65], [0, 0.35, 1.65])); f.add(ell([2.35, 2.4, 2.0], [0, -0.9, 1.0]), 0.8); f.add(ell([1.75, 1.3, 2.0], [0, -1.95, -0.5]), 0.7);                    // the dome, the brow, the face under it
  f.add(M(cone([0.42, -3.1, 0.92], [2.15, -2.25, 1.85], 0.46, 0.52)), 0.3); f.add(M(cone([1.15, -2.95, -0.95], [2.35, -1.3, -0.35], 0.46, 0.52)), 0.3); f.add(M(cone([2.35, -1.3, -0.35], [2.5, 0.3, -0.5], 0.5, 0.45)), 0.3);   // brow bones, cheekbones
  f.add(cone([0, -3.05, 0.6], [0, -3.35, -0.15], 0.34, 0.3), 0.3); f.add(ell([1.62, 1.35, 0.7], [0, -1.7, -1.55]), 0.35);                                               // the bridge of the nose, the upper jaw
  f.sub(M(ell([0.92, 1.25, 0.6], [1.2, -3.1, 0.24], T)), 0.12); f.sub(M(ell([0.24, 0.7, 0.42], [0.27, -3.5, -0.72], [[0.94, 0, 0.34], [0, 1, 0], [-0.34, 0, 0.94]])), 0.08); f.sub(M(ell([0.5, 1.1, 0.95], [2.85, -1.2, 0.75])), 0.35); f.sub(M(ell([0.5, 0.8, 0.45], [1.95, -2.6, -1.35])), 0.3);   // sockets, nose, temples, the hollow of the cheek
  f.sub({ d: (x, y, z) => (z + 2.0 - 0.3 * Math.min(1, Math.abs(x) / 1.7) ** 1.8) * 0.95, lo: [-4.4, -5.2, -3.6], hi: [4.4, 0.6, -1.4] }, 0.06);
  const eye = (p) => { const q = [Math.abs(p[0]) - 1.2, p[1] + 2.75, p[2] - 0.24]; return Math.hypot(dot(T[0], q) / 1.0, dot(T[1], q) / 1.6, dot(T[2], q) / 0.68); };
  S.surface('skull', f, { tris: 2500, crease: 0.55, error: 0.02, colour: 1.2, ao: 0.4, place: headPlace, whole: true, skin: hs, paint: (p, n, { cav, ridge }) => {
    if (eye(p) < 1) return { m: 'ink', s: 0.25 }; if (Math.hypot((Math.abs(p[0]) - 0.27) / 0.3, (p[2] + 0.72) / 0.5) < 1 && p[1] < -2.6) return { m: 'ink', s: 0.35 }; if (n[2] < -0.6 && p[2] < -1.5) return { m: 'ink', s: 0.4 };
    return { m: 'bone', s: 0.86 - 0.95 * cav + 0.3 * (ridge - 0.33) - 0.34 * ss(1.4, 1, eye(p)) - 0.4 * ss(0.4, 2.4, p[1]) - 0.16 * ss(-0.6, -1.9, p[2]) + 0.06 * n[2] };
  } });
  // the seams of the skull: up from the nose over the dome, one off to each side
  const H = (x, z, y = -8) => headPlace.p(onto(f, [x, y, z], [0, 1, 0], 0.02)); const up = headPlace.n([0, -1, 0.4]);
  const seam = (name, pts, wd = 0.1) => S.sweep(name, { pts, seg: (pts.length - 1) * 3, sides: 4, round: 0.6, caps: false, up, width: (t) => 0.015 + wd * (1 - 0.7 * t), thick: 0.05, ao: 0, occludes: false, paint: () => ({ m: 'bone', s: 0.3 }), skin: hs });
  seam('seam', [H(0.1, 1.2), H(-0.16, 1.9), H(0.2, 2.6), H(-0.1, 3.2), H(0.14, 3.8)]); for (const m of [1, -1]) { seam(`seam a ${m}`, [H(1.5 * m, 1.9), H(1.3 * m, 2.6), H(1.6 * m, 3.1), H(1.2 * m, 3.6)], 0.09); seam(`seam b ${m}`, [H(0.5 * m, -0.5), H(0.72 * m, -0.95), H(0.62 * m, -1.5)], 0.07); }
  // the jaw: a narrow horseshoe down to a sharp chin
  const j = field([-3.2, -4.4, -5.6], [3.2, 1.6, -0.6], 0.12);
  j.add(M(cone([2.15, 0.2, -1.3], [2.0, -0.2, -2.6], 0.5, 0.56))); j.add(M(cone([2.0, -0.2, -2.6], [0.62, -2.6, -3.55], 0.56, 0.6)), 0.35); j.add(cone([-0.6, -2.65, -3.5], [0.6, -2.65, -3.5], 0.62, 0.62), 0.3); j.add(ell([0.68, 0.5, 0.75], [0, -2.72, -3.95]), 0.4);
  S.surface('jaw', j, { tris: 620, crease: 0.5, ao: 0.35, place: headPlace, whole: true, skin: js, paint: (p, n, { cav }) => ({ m: 'bone', s: 0.8 - 0.8 * cav + 0.06 * n[2] - 0.2 * ss(-1.2, 0.4, p[1]) }) });
  // teeth: two rows clenched on each other, long and flat like a grinning man's, the dark of the mouth behind them
  const rows = (name, dn, sk) => { const t = field([-2.6, -4.0, -4.2], [2.6, 0.6, -1.0], 0.085); for (let i = -5; i <= 4; i++) { const a = (i + 0.5) * 13.4; const [x, y] = arcAt(a, 1.72); const z = bite(a); const L = dn ? -0.62 : 0.66; const r = 0.225 - 0.012 * Math.abs(i + 0.5); t.add(cone([x, y, z + (dn ? -0.13 : 0.13) - 0.0], [x * 0.98, y + 0.1, z + L], r, r * 0.9)); } S.surface(name, t, { place: headPlace, whole: true, skin: sk, tris: 620, crease: 0.3, ao: 0.1, paint: (p, n, { cav }) => ({ m: 'bone', s: 0.96 - 0.7 * cav }) }); };
  rows('teeth up', false, hs); rows('teeth low', true, js);
  const dark = field([-2.2, -3.4, -4], [2.2, 1.4, -0.6], 0.2); dark.add(ell([1.6, 1.9, 1.15], [0, -0.9, -2.3])); S.surface('dark', dark, { place: headPlace, whole: true, tris: 200, ao: 0, paint: () => ({ m: 'ink', s: 0.15 }), skin: (p) => { const k = ss(-1.6, -3.2, sub(p, HEAD.at)[2] / HK); return [['head', 1 - k], ['jaw', k]]; } });
  for (const s of ['L', 'R']) { const e = field([0.2, -4.4, -0.8], [2.4, -1.4, 1.3], 0.075); e.add(ell([0.5, 0.4, 0.27], EYE, T)); S.surface(`eye ${s}`, e, { place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HK), skin: () => [[`eye${s}`, 1]], tris: 110, ao: 0, whole: true, paint: (p) => ({ m: 'eye', s: 0.95 - 0.6 * Math.hypot((p[0] - EYE[0]) / 0.5, (p[2] - EYE[2]) / 0.3), glow: 0.7 }) }); }
}

/** Ram's horns: out of the temples, round and down, ridged like a tree root, their points flicking out. */
function horns({ S }) {
  for (const m of [1, -1]) S.sweep(`horn ${m}`, {
    pts: [[2.0, 0.3, 2.3], [3.9, 0.3, 3.5], [5.7, 0.0, 3.4], [6.7, -0.5, 1.8], [6.3, -1.0, -0.2], [6.1, -1.3, -1.6], [6.9, -1.4, -3.1]].map(([x, y, z]) => headPlace.p([x * m, y, z])), seg: 34, sides: 9, caps: false, up: headPlace.n([0, -1, 0.2]), whole: true,
    width: (t) => 1.34 * (1 - t ** 1.7) ** 0.9 + 0.03, bump: (t) => 0.13 * Math.abs(Math.sin(t * 38)) * (1 - t), ao: 0.45, paint: ({ t, n }) => ({ m: 'horn', s: 0.34 + 0.3 * Math.abs(Math.sin(t * 38)) + 0.2 * n[2] + 0.12 * t }), skin: () => [['head', 1]],
  });
}

/**
 * The mane: a hidden mass that swells behind the skull, leans to its left and tapers down the back; long soft strands lie over it, each
 * row's tips over the next row's roots, following one wind, and lift off at the end; a dozen big licks with hooked tips break the outline.
 */
function mane({ S, R, jit }) {
  const f = field([-11, -11, 7], [13, 13, 39], 0.36); f.add(ell([4.6, 5.0, 4.4], [0, -4.0, 31.6])); f.add(ell([7.0, 5.0, 6.4], [0.6, 0.6, 30.2]), 2.5); f.add(ell([7.8, 4.4, 7.4], [1.0, 4.6, 24.6]), 3); f.add(ell([5.2, 2.8, 6.4], [0.8, 6.6, 16.6]), 2.5);
  f.sub(ell([3.6, 4.4, 4.4], [0, -12.0, 28.4]), 0.4);
  S.surface('mane mass', f, { tris: 600, error: 0.2, paint: () => ({ m: 'mane', s: 0.62 }), skin: (p) => maneW(p, 0.3) });
  /** The mass's skin, going out from its spine: a point past the field's reach has no slope to follow home. */
  const out = (c, d) => { let p = c; const u = unit(d); for (let k = 0; k < 90 && f.at(...p) < 0; k++) p = add(p, mul(u, 0.25)); return p; };
  const lay = (name, from, flow, L, W, n, o = {}) => {
    const root = snap(f, from, -0.25); const g = f.grad(...root, 1.2); const d = across(flow, g); const lift = o.lift ?? 0.12;
    const at = (u, k) => { const p = add(root, mul(d, L * u)); const q = add(snap(f, snap(f, p)), [0, 0, 0]); return add(lerp3(p, q, 0.75 * (1 - u * 0.5)), mul(g, k)); };
    const end = add(at(1, 0.9 + lift * L), o.hook ?? [0, 0, 0]);
    lockOf(S, name, { pts: [root, at(0.3, 0.75), at(0.66, 0.95), end], out: (t, p) => { const q = f.grad(...p, 1.2); return unit(add(q, mul(g, 0.5))); }, W, m: 'mane', base: 0.46, tipS: 0.98, flank: 0.26, soft: 0.7, thick: 0.45, spread: 0.95, full: 0.3, tone: jit(0.06) + (o.tone ?? 0), ao: 0.5, seg: 6, skin: (p, { t }) => maneW(p, t) }, R, n);
  };
  // off the brow: up and straight back over the dome, two rows deep and fine enough to read as hair, not petals
  for (let i = 0; i < 13; i++) { const u = (i / 12) * 2 - 1; lay(`brow ${i}`, [u * 3.9, -8.4 + 1.5 * u * u, 33.6 - 3.0 * u * u], [u * 0.45 + 0.12, 1, 0.45 - 0.25 * Math.abs(u)], 9.6 - 1.4 * Math.abs(u) + jit(1.1), 1.0, 3, { lift: 0.1 + 0.05 * (i % 3), hook: [0.5 * Math.sin(i * 1.7), 0.2, 0.5 * Math.cos(i * 2.3)] }); }
  for (let i = 0; i < 11; i++) { const u = (i / 10) * 2 - 1; lay(`dome ${i}`, [u * 5.0, -5.4, 36.2 - 2.6 * u * u], [u * 0.5 + 0.2, 1, -0.15], 10.4 + jit(1.0), 1.15, 3, { lift: 0.1, hook: [0.6 * Math.sin(i * 2.1), 0, 0.4] }); }
  for (let i = 0; i < 8; i++) { const u = (i / 7) * 2 - 1; const from = out([0.6 + u * 3.5, 0.4, 31], [u * 0.8, 0.15, 1]); lay(`cap ${i}`, from, [u * 0.45 + 0.25, 1, -0.45], 10.5 + jit(0.9), 1.6, 3, { lift: 0.06 }); }
  // the back, in rows that hang and swing to its left
  [[34.6, 9, 12.4], [31.4, 11, 13.4], [28.0, 12, 13.0], [24.4, 12, 12.4], [20.8, 11, 9.6], [17.0, 9, 7.6]].forEach(([z, n, L], r) => { for (let i = 0; i < n; i++) {
    const u = ((i + (r % 2 ? 0.45 : 0.05)) / (n - 0.5)) * 2 - 1; const a = u * 96 * DEG; const from = out([0.8, 2.5, Math.min(z, 33)], [Math.sin(a), Math.cos(a), (z - 31) * 0.12]);
    lay(`back ${r}.${i}`, [from[0], from[1], from[2] + jit(0.5)], [u * 0.25 + 0.3 + 0.2 * Math.sin(r * 1.3 + i * 0.8), 0.15, -1], L * (1 - 0.12 * Math.abs(u) + jit(0.12)), 1.3 + jit(0.15), i % 4 ? 3 : 2, { lift: 0.05 + 0.07 * Math.abs(u), hook: [u * 1.0 + 0.7 * Math.sin(i * 2.1 + r), 0.3, 0.3], tone: -0.04 * (r > 3 ? 1 : 0) });
  } });
  // big licks that stand off the outline, hooked at the tip
  [[[-3.4, -4.0, 35.2], [-0.5, 0.3, 1], [1.3, 0, 1.2], 6.0], [[-0.8, -2.6, 36.0], [-0.1, 0.35, 1], [-1.4, 0, 0.8], 6.4], [[2.2, -1.8, 35.8], [0.45, 0.5, 0.85], [1.8, 0.2, -1.0], 7.2], [[4.8, 0.2, 34.4], [0.75, 0.5, 0.55], [0.3, 0, 1.8], 6.8], [[7.0, 2.0, 31.4], [1, 0.4, 0.15], [0.9, 0, 1.5], 7.0], [[8.4, 3.4, 27.4], [1, 0.3, -0.35], [1.2, 0, 1.0], 6.8], [[-5.6, 0.2, 33.6], [-0.9, 0.5, 0.5], [0.2, 0, 1.6], 5.8], [[-6.9, 2.4, 29.6], [-1, 0.4, -0.05], [-0.7, 0, 1.4], 6.0], [[-7.2, 4.0, 25.0], [-0.9, 0.3, -0.6], [-1.1, 0, 0.8], 5.8], [[8.2, 5.0, 22.4], [0.8, 0.2, -0.75], [1.2, 0, 0.6], 6.4], [[1.6, 7.4, 13.4], [0.1, 0.15, -1], [0.6, 0.3, -0.4], 6.2], [[-1.4, 7.2, 14.0], [-0.15, 0.1, -1], [-0.5, 0.3, -0.4], 5.4]].forEach(([p, d, hook, L], i) => {
    const root = snap(f, p, -0.3); const dir = unit(d); const g = f.grad(...root, 1.2); const q = (u, k) => add(add(root, mul(dir, L * u)), mul(hook, k));
    lockOf(S, `lick ${i}`, { pts: [root, add(q(0.34, -0.15), mul(g, 0.6)), q(0.72, -0.1), add(q(1, 0.45), mul(g, 0.2)), q(1.12, 1.35)], out: across([0.1, -0.7, 0.7], dir), W: 1.15, m: 'mane', base: 0.5, tipS: 1, flank: 0.24, soft: 0.7, thick: 0.5, spread: 0.55, full: 0.35, tone: jit(0.03), ao: 0.4, seg: 9, skin: (s, { t }) => maneW(s, t) }, R, 3);
  });
  // locks hanging beside the skull, over the front of the shoulders
  for (const m of [1, -1]) for (const [i, [p, d, L]] of [[[3.9, -7.4, 29.6], [0.12, -0.14, -1], 8.4], [[4.5, -6.0, 29.4], [0.3, 0, -1], 7.4], [[3.4, -7.4, 28.0], [-0.02, -0.08, -1], 6.6]].entries()) { const dir = unit([d[0] * m, d[1], d[2]]); const r = [p[0] * m, p[1], p[2]]; const q = (u, o) => add(add(r, mul(dir, L * u)), [m * o, -0.2 * Math.sin(u * 3), 0]); lockOf(S, `front ${m}${i}`, { pts: [r, q(0.35, 0.5), q(0.7, 0.35), q(1, -0.35)], out: [m * 0.35, -1, 0.15], W: 1.05, m: 'mane', base: 0.5, tipS: 0.97, flank: 0.3, thick: 0.45, spread: 0.8, tone: jit(0.05), ao: 0.4, seg: 6, skin: (s, { t }) => maneW(s, t) }, R, 3); }
}

/** Crimson embers: slivers that hang in the air round the feet and off the backs of the blades. */
function embers({ S }) {
  const sliver = (name, c, d, L, joint) => S.sweep(name, { pts: [add(c, mul(d, -L)), c, add(c, add(mul(d, L), [0.25 * L, 0, 0]))], seg: 4, sides: 4, round: 0.6, caps: false, up: [0, -1, 0.1], occludes: false, ao: 0, width: (t) => 0.34 * Math.sin(Math.PI * (0.04 + 0.92 * t)) ** 0.8 + 0.01, thick: 0.16, paint: ({ t }) => ({ m: 'fire', s: 0.8 - 0.6 * t, glow: 0.35 }), skin: () => [[joint, 1]] });
  for (const s of ['L', 'R']) {
    const m = side(s); const c = J.flame[`foot${s}`]; [[2.9, -1.6, 2.2, 1.1], [2.6, 0.8, 4.0, 0.8], [-2.7, -1.2, 2.6, 0.95], [-2.3, 1.2, 4.6, 0.75], [3.6, -0.2, 5.4, 0.7]].forEach(([x, y, z, L], i) => sliver(`ember foot ${s}${i}`, add(c, [m * x, y, z - 1]), unit([m * 0.25 * (i % 2 ? -1 : 1), 0, 1]), L, `fire_foot${s}`));
    [[18.6, -5.4, 15.4, 1.3], [20.0, -6.4, 11.6, 1.0], [15.4, -8.0, 7.6, 0.9], [20.2, -7.2, 7.4, 0.8]].forEach(([x, y, z, L], i) => sliver(`ember blade ${s}${i}`, [m * x, y, z], unit([m * 0.35, 0, 1]), L, `fire_blade${s}`));
  }
}

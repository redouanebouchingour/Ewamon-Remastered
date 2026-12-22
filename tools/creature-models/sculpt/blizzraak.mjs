// Blizzraak (Dragon / Ice, the grown frost dragon): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: Glacifang grown heavy and dark: steel-blue, low on four thick legs, its head thrust forward and down, jaws open on cream
// teeth, a small pale furious eye; a crown of pale crystal spikes swept up and back; faceted royal-blue crystal over the nape, the shoulders and
// the hips, and on each shoulder a great pale orb set in a ring of them; a white banded breast, pale cells on the haunches, white
// claws; huge wings on spurred wrists, streaked with light, frost blowing off their edges; a file of ice down the back, and a slim tail
// that falls to the ground on its left, runs round behind it and rises on its right in one tall ragged blade of ice.
// The stance is the game's: facing -Y on all fours, the blade beside the head.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { claw, dragonEyes, eyeFrames, fangs, gums, halfAt, jawOf, lidOf, out, pair } from './budwing.mjs';
import { puffs } from './glacifang.mjs';
import { batwing, coat, over } from './scalewisp.mjs';
import { SIDES, blade, chainW, even, kit, mouthOf, shard, sideOf, skinBy } from './lib/kit.mjs';

export const RAMPS = {
  skin: [[0, '#0a1e38'], [0.2, '#163e60'], [0.4, '#28668e'], [0.58, '#448eb4'], [0.76, '#74b8d2'], [0.9, '#aee0ec'], [1, '#ecfcf8']],
  cell: [[0, '#3c78ac'], [0.35, '#84bcdc'], [0.65, '#c4e6f0'], [1, '#fcfff8']],
  belly: [[0, '#2a5480'], [0.35, '#6498bc'], [0.65, '#a0cce0'], [0.88, '#d4eef4'], [1, '#fafffc']],
  gem: [[0, '#101e5c'], [0.25, '#2040a0'], [0.5, '#3c6cd0'], [0.75, '#74aeec'], [1, '#d8f4ff']],
  ice: [[0, '#2060b0'], [0.25, '#3c98dc'], [0.5, '#7cd0f0'], [0.75, '#c0f0fa'], [1, '#ffffff']],
  web: [[0, '#143a60'], [0.3, '#2c729c'], [0.6, '#5cb0cc'], [0.85, '#a8e4ec'], [1, '#f0fefa']],
  eye: [[0, '#7ca8b8'], [0.5, '#e0f4f0'], [1, '#ffffff']],
  bone: [[0, '#a89068'], [0.5, '#f0e0b8'], [1, '#fffcec']],
  ink: [[0, '#050e20'], [0.6, '#0e2244'], [1, '#2c5486']],
  white: [[0, '#a8b8c8'], [1, '#ffffff']],
  mouth: [[0, '#500c14'], [0.5, '#b03840'], [1, '#f08c84']],
  tongue: [[0, '#b83c48'], [1, '#ffa8a4']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const FEET = { FL: [1, -0.9], FR: [-1, 1.0], BL: [1, 0.8], BR: [-1, -0.8] };
export const LEG = Object.fromEntries(Object.entries(FEET).map(([n, [o, d]]) => {
  const q = n[0] === 'F' ? [[4.6, -5.6, 12.6], [7.6, -4.2, 8.2], [7.6, -6.6, 3.6]] : [[4.4, 7.2, 12.4], [7.4, 4.0, 8.4], [7.4, 8.4, 4.0]];
  const [hip, knee, ankle] = q.map(([x, y, z], i) => [o * x, y + d * [0, 0.5, 1][i], z]); return [n, { hip, knee, ankle }];
}));
export const HEAD = { at: [0, -15.0, 17.2], pitch: 8, k: 1.84 };
const c0 = Math.cos(HEAD.pitch * DEG); const s0 = Math.sin(HEAD.pitch * DEG);
const headPlace = placeAt(HEAD.at, [[1, 0, 0], [0, c0, s0], [0, -s0, c0]], HEAD.k);
export const EYE_R = [1.65, 0.75, 0.95];
export const EYES = eyeFrames(headPlace, [1.9, -2.4, 0.5], [0.58, -0.81, 0.14], 25);
/** The tail: [x, y, z, radius] down to the ground on its left, round behind, and up on its right. */
const LINE = even([[0, 9.6, 12.2, 3.6], [3.2, 14.6, 11.4, 3.3], [8.0, 17.2, 9.0, 3.0], [12.0, 17.2, 5.2, 2.6], [11.6, 18.8, 2.5, 2.3], [6.0, 21.2, 2.1, 2.05], [-1.4, 21.8, 1.9, 1.85], [-9.0, 18.8, 1.75, 1.7], [-15.4, 12.6, 1.65, 1.55], [-19.4, 5.0, 1.8, 1.4], [-20.2, -1.0, 4.0, 1.25], [-19.8, -3.6, 8.4, 1.1]], 40);
export const TAIL_JOINTS = 8;
const tailAt = (u) => spline(LINE, u).slice(0, 3); const tailR = (u) => spline(LINE, u)[3]; const tan = (u) => unit(sub(tailAt(Math.min(1, u + 0.01)), tailAt(Math.max(0, u - 0.01))));
const WING = { S: [3.8, -2.0, 17.8], E: [10.0, 1.2, 22.4], W: [8.6, 3.0, 32.4], tips: [[27.6, 10.2, 41.0], [28.6, 10.8, 31.4], [25.0, 10.0, 23.2], [18.6, 8.4, 18.2]], B: [4.2, 6.6, 15.0], thumb: [4.8, 1.4, 37.2] };
export const PUFF = headPlace.p([0, -6.6, -1.6]);
export const J = {
  body: [0, 1.4, 12.6], chest: [0, -2.8, 14.0], head: [0, -9.0, 16.4], jaw: headPlace.p([0, -0.6, -1.4]), eye: { L: EYES.L.at, R: EYES.R.at },
  wing: { L: WING.S, R: [-WING.S[0], WING.S[1], WING.S[2]] }, wing2: { L: WING.W, R: [-WING.W[0], WING.W[1], WING.W[2]] },
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92)),
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', cone([0, 2.0, 12.8], [0, 8.0, 12.4], 5.4, 4.8)], ['chest', cone([0, -6.2, 14.2], [0, -2.8, 14.0], 5.8, 5.8)], ['head', cone([0, -11.0, 16.6], [0, -14.6, 17.2], 3.8, 4.2)],
  ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, 3.4, 2.6)], [`shin${n}`, cone(l.knee, l.ankle, 2.4, 1.9)], [`foot${n}`, cone(l.ankle, add(l.ankle, [0, -1.8, -2.0]), 1.9, 1.8)]]),
];
const bodyW = skinBy(BONES, 2.1); const headW = () => [['head', 1]]; const tailW = (u) => chainW('tail', TAIL_JOINTS, 'body', u);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS); const R = rng(5252);
  body(S, R); feet(S); head(S, R); tail(S, R); puffs(S, PUFF, 1.15);
  for (const s of SIDES) {
    batwing(S, K, s, {
      ...WING, bow: [[-2.6, -0.4, 3.0], [0, 0, 1.6], [0.8, 0, 0.8], [1.0, 0, 0]], r: [1.8, 1.35, 1.2, 0.72], tris: 1900, cut: 0.24, thumbM: 'ice', tone: -0.04, claws: 'ice',
      paint: ({ i, x, v, back }) => { const rib = Math.min(x, 1 - x); const streak = 0.3 * ss(0.3, 1, Math.sin(x * 21 + i * 2.6 + v * 3)) * ss(0.12, 0.36, v); return { m: 'web', s: 0.3 + 0.2 * ss(0.1, 0.8, v) + streak + 0.2 * ss(0.82, 1, v) - 0.18 * ss(0.14, 0, rib) - (back ? 0.08 : 0) - (i === 3 ? 0.06 : 0) }; },
    });
    // frost blowing off the trailing edge
    const o = sideOf(s); [[27.4, 9.0, 26.6, 2.6], [25.6, 9.6, 19.8, 2.2], [28.6, 9.4, 22.4, 1.7], [22.4, 8.6, 16.6, 1.9], [29.6, 9.6, 28.2, 1.5]].forEach(([x, y, z, L], i) => shard(S, `spray ${s}${i}`, { at: [x * o, y, z], dir: [o * (0.5 + 0.2 * (i % 2)), 0.15, -1], out: [0, -1, 0], L, W: 0.34, flat: 0.5, n: 4, ao: 0, tone: 0.16, skin: () => [[`wing2${s}`, 1]] }, R));
  }
  return S.finish({ aoGain: 0.75, lift: 0.16, cull: 0.003 });
}

function body(S, R) {
  const f = field([-11.0, -14.6, 1.8], [11.0, 15.4, 24.0], 0.25);
  f.add(ell([6.0, 5.8, 5.8], [0, -5.0, 14.2])); f.add(ell([5.2, 6.8, 5.2], [0, 2.0, 13.4]), 2.6); f.add(ell([5.2, 5.2, 5.2], [0, 7.8, 12.8]), 2.4); f.add(cone([0, -7.6, 15.4], [0, -12.8, 17.0], 4.5, 3.6), 2.0);
  for (const s of SIDES) f.add(ell([2.3, 2.8, 2.3], [sideOf(s) * 3.4, -1.8, 17.2]), 1.6);
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.hip[0]); const B = n[0] === 'B';
    f.add(ell([2.7, B ? 4.2 : 3.8, B ? 5.2 : 4.8], add(lerp3(l.hip, l.knee, 0.42), [o * 0.1, 0.1, 0.3]), [[1, 0, 0], unit([0, 1, B ? 0.55 : -0.2]), unit([0, B ? -0.55 : 0.2, 1])]), 0.8);
    f.add(cone(l.knee, l.ankle, 2.3, 1.8), 0.6); f.add(ell([1.9, 2.0, 2.3], add(lerp3(l.knee, l.ankle, 0.3), [0, 0.2, 0.1])), 0.4);
  }
  S.surface('body', f, { tris: 3600, crease: 1.1, ao: 0.36, whole: true, skin: bodyW, paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.5 + 0.24 * n[2] - 0.7 * cav + 0.26 * (ridge - 0.2) + 0.05 * Math.sin(p[1] * 2.3 + p[2] * 3.1) - 0.1 * ss(8, 4, p[2]) * (Math.abs(p[0]) < 6 ? 1 : 0) }) });
  const wide = (y) => spline1([2.2, 3.4, 4.0, 3.6, 3.0, 2.0], clamp((y + 12.6) / 18)); const row = (x, y) => { const q = (y + 0.07 * x * x + 30) / 2.2; return q - Math.floor(q); };
  over(S, 'belly', f, { lo: [-4.8, -13.2, 6.6], hi: [4.8, 6.6, 17.6], keep: (x, y, z) => Math.max((Math.abs(x) - wide(y)) * 0.8, z - 14.0 - 0.24 * (-y - 5), -12.6 - y, y - 5.4), step: (x, y) => row(x, y), depth: 0.26, tris: 1200, skin: bodyW, paint: (p, n, { cav }) => { const r = row(p[0], p[1]); return { m: 'belly', s: 0.84 - 0.24 * r - 0.42 * ss(0.88, 0.97, r) - 0.34 * ss(0.05, 0, r) - 0.3 * cav - 0.2 * ss(-6, 4, p[1]) }; } });
  coat(S, 'back scales', f, { axis: [[0, -10.6, 16.0], [0, -5.0, 14.4], [0, 2, 13.8], [0, 10.6, 12.6]], rows: 13, from: 0.3, to: 0.98, around: [-104, 104], per: 9, size: [0.95, 1.5], lift: 0.06, skin: bodyW, s: 0.52, ao: 0.6, keep: (p, n) => n[2] > -0.2 && !(Math.abs(p[0]) > 5.4 && p[2] < 14) });
  for (const [n, l] of Object.entries(LEG)) { const o = Math.sign(l.hip[0]); const B = n[0] === 'B'; coat(S, `cells ${n}`, f, { axis: [add(l.hip, [0, B ? 1.8 : -0.6, B ? 2.8 : -0.6]), lerp3(l.hip, l.knee, B ? 0.55 : 0.75), add(l.knee, [-o * 0.6, 0, B ? -0.8 : -2.2])], rows: 8, to: B ? 0.6 : 0.62, around: B ? [-70, 70] : [-60, 60], per: B ? 5 : 4, up: [o, B ? 0 : -0.4, 0.12], size: [1.08, 1.5], lift: 0.05, bend: 7, point: 0.8, m: 'cell', skin: bodyW, s: B ? 0.52 : 0.36, ao: 0.5, keep: (p) => Math.abs(p[0]) > 5.4 }); }
  // the armour: chunks of royal blue over the nape, the shoulders and the hips, taller shards along the spine
  const put = (nm, c, d, dir, L, W, o = {}) => { const h = out(f, c, d); shard(S, nm, { at: add(h.p, mul(h.n, -0.6)), dir: unit(add(h.n, dir)), out: across([0, -1, 0.3], h.n), L, W, flat: 0.86, n: 6, m: 'gem', girdle: 0.42, neck: 0.72, tone: -0.04, skin: bodyW, ...o }, R); };
  let k = 0;
  for (const [y, as, L, W] of [[-10.6, [-52, 0, 52], 2.5, 1.35], [-8.4, [-72, -30, 30, 72], 2.9, 1.6], [-6.0, [-56, 0, 56], 3.4, 1.8], [-3.4, [-78, -34, 34, 78], 3.6, 1.8], [-0.6, [-40, 0, 40], 3.2, 1.7], [2.2, [-22, 22], 2.8, 1.5]]) for (const a of as.filter((x) => Math.abs(x) < 70)) put(`armour ${k++}`, [0, y, y < -7 ? 15.2 : 14.0], [Math.sin(a * DEG), 0, Math.cos(a * DEG)], [0, 0.5, 0.1], L * (1.15 + 0.3 * R()), W * 1.22, { m: k % 5 === 2 ? 'ice' : 'gem' });
  [[0, -7.2, 6.4, 1.6], [1.2, -5.0, 7.6, 1.8], [-1.2, -4.0, 8.8, 1.9], [0.4, -1.6, 7.4, 1.8], [-0.4, 1.0, 6.0, 1.6]].forEach(([x, y, L, W], i) => put(`spire ${i}`, [x * 0.5, y, 14], [x * 0.08, 0, 1], [x * 0.12, 0.45, 0.6], L, W, { m: 'ice', flat: 0.74, tone: -0.1, girdle: 0.32 }));
  for (let i = 0; i < 6; i++) put(`spine ice ${i}`, [0, mix(3.4, 11.4, i / 5), 12.6], [i % 2 ? 0.1 : -0.1, 0, 1], [0, 0.9, 0], 3.2 - 0.12 * i, 1.1, { m: 'ice', tone: -0.06 });
  for (const s of SIDES) {
    const o = sideOf(s);
    // the orb on the shoulder, in its collar
    const h = out(f, [0, -6.0, 15.2], [o, -0.12, 0.18]); const n = unit(add(h.n, [0, -0.35, 0.1])); const c = add(h.p, mul(n, 0.75)); const g = field([-2.7, -2.7, -2.2], [2.7, 2.7, 2.2], 0.17); g.add(ell([2.15, 2.15, 1.6], [0, 0, 0])); const up = across([0, 0, 1], n);
    S.surface(`orb ${s}`, g, { tris: 260, place: placeAt(c, [cross(up, n), up, n]), ao: 0.1, colour: 1.4, whole: true, skin: bodyW, paint: (p, m) => { const q = Math.hypot(p[0] + 0.5, p[1] - 0.6); return { m: 'ice', s: 0.98 - 0.42 * ss(0.5, 1.9, q) + 0.06 * m[1], glow: 0.14 * ss(1.4, 0.2, q) }; } });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.2; const d = add(mul(cross(up, n), Math.cos(a)), mul(up, Math.sin(a))); shard(S, `collar ${s}${i}`, { at: add(c, add(mul(d, 1.75), mul(n, -0.7))), dir: unit(add(d, mul(n, 0.4))), out: n, L: 2.6 + (d[2] > 0.3 ? 1.2 : 0) + 0.5 * R(), W: 1.15, flat: 0.8, n: 6, m: 'gem', girdle: 0.4, neck: 0.72, skin: bodyW }, R); }
    // the hips
    [[7.0, 30], [8.8, 52], [6.4, 58], [9.8, 26]].forEach(([y, a], i) => put(`hip ${s}${i}`, [0, y, 12.6], [o * Math.sin(a * DEG), 0, Math.cos(a * DEG)], [0, 0.5, 0], 2.6, 1.4, { tone: -0.12 }));
  }
}

function feet(S) {
  const T = [-1.95, -0.66, 0.66, 1.95];
  const f = field([-4.0, -5.8, -0.4], [4.0, 3.6, 5.4], 0.2); f.add(cone([0, 0.2, 4.0], [0, 0, 1.9], 1.4, 2.0)); f.add(ell([2.6, 2.6, 1.6], [0, -0.8, 1.55]), 0.8); for (const x of T) f.add(cone([x * 0.8, -1.8, 1.35], [x * 1.16, -3.8 + Math.abs(x) * 0.3, 0.95], 0.98, 0.8), 0.16); f.sub(rbox([6, 8, 2], [0, 0, -2], 0.05), 0.15);
  const g = field([-4.0, -7.6, -0.2], [4.0, -1.6, 2.6], 0.13); for (const x of T) claw(g, [x * 1.16, -4.1 + Math.abs(x) * 0.3, 1.1], unit([x * 0.09, -1, 0]), 2.3, 0.64);
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.ankle[0]); const a = o * 12 * DEG; const place = placeAt([l.ankle[0], l.ankle[1], 0], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], 1.04); const skin = (p) => { const w = ss(4.8, 2.8, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; };
    S.surface(`foot ${n}`, f, { tris: 420, place, skin, ao: 0.4, crease: 0.6, paint: (p, m, { cav }) => ({ m: 'skin', s: 0.56 - 0.75 * cav + 0.24 * m[2] }) });
    S.surface(`claws ${n}`, g, { tris: 120, place, skin, ao: 0.2, paint: (p, m) => ({ m: 'cell', s: 0.82 + 0.2 * m[2] }) });
  }
}

const lipZ = (x, y = 0) => -1.4 + 0.06 * x * x + 0.05 * Math.max(0, -y - 3.6);
function head(S, R) {
  const f = field([-4.6, -8.0, -4.2], [4.6, 4.0, 4.4], 0.115); const H = headPlace;
  f.add(ell([2.75, 2.8, 2.3], [0, 0.4, 0.4])); f.add(ell([2.85, 2.4, 1.8], [0, -0.3, -0.75]), 0.8);
  f.add(cone([0, -1.4, -0.5], [0, -5.0, -0.75], 2.1, 1.6), 0.8); f.add(rbox([1.5, 1.0, 1.0], [0, -5.4, -0.55], 0.7), 0.5);
  f.add(cone([0, -1.2, 1.35], [0, -5.4, 0.2], 1.05, 0.7), 0.6);
  f.add(both(cone([0.7, -3.8, 0.85], [2.7, -1.2, 1.85], 0.44, 0.62)), 0.35); f.add(both(ell([0.42, 0.46, 0.32], [0.78, -6.1, 0.0])), 0.25); f.add(both(lidOf(EYES, EYE_R, HEAD.k)), 0.12);
  f.sub(both(ell([0.15, 0.32, 0.12], [0.84, -6.45, 0.05], [unit([1, 0.5, 0.5]), unit([-0.4, 1, 0]), unit([-0.5, -0.2, 1])])), 0.08);
  const yc = -2.0; const xc = halfAt(f, lipZ, yc) - 0.14;
  const mouth = mouthOf(f, { lipZ, xc, yc, yb: 0.0, deep: 1.6 }); mouth.carve(); const gum = gums(mouth, lipZ, 0.0);
  S.surface('head', f, {
    tris: 3200, place: H, whole: true, crease: 0.55, ao: 0.3, error: 0.02, colour: 1.3, skin: headW,
    paint: (p, n, { cav, ridge }) => {
      const inn = gum(p, n); if (inn) return inn;
      const a = Math.abs(p[0]); if (Math.hypot((a - 0.85) / 0.2, (p[1] + 6.3) / 0.34, (p[2] - 0.04) / 0.13) < 1) return { m: 'ink', s: 0.2 };
      const pale = ss(1.0, 0.3, Math.hypot(a / 1.3, (p[2] - 0.9 - 0.18 * (p[1] + 3)) / 0.9)) * ss(-0.6, -1.8, p[1]); const line = p[1] < -0.8 && p[2] > 0 ? 0.12 * ss(0.7, 1, Math.sin((p[2] - 0.35 * (p[1] + 6) - 0.5 * a) * 6)) : 0;
      return { m: 'skin', s: 0.58 + 0.24 * n[2] + 0.16 * pale - 0.7 * cav + 0.26 * (ridge - 0.25) - line };
    },
  });
  jawOf(S, mouth, lipZ, { yc, deep: 1.6, place: H, fur: 'skin', tone: 0.52, tris: 1050 });
  fangs(S, mouth, lipZ, H, HEAD.k, pair([[8, 0.6, 0.18, 1], [20, 0.7, 0.19, 1], [33, 0.95, 0.22, 1], [47, 0.6, 0.18, 1], [62, 0.6, 0.17, 1], [14, 0.6, 0.18, 0], [27, 0.75, 0.19, 0], [41, 0.6, 0.17, 0], [55, 0.5, 0.16, 0]]), { inset: 0.34 });
  dragonEyes(S, EYES, { r: EYE_R, brow: (x) => 0.26 + 0.4 * x, slit: 0.13, lash: 0.2, happy: false, glow: 0.3, tris: 300, glint: 0 });
  // the crown: pale spikes in three ranks, swept up and back, and the beard of them behind the cheeks
  const spike = (nm, a, d, L, W, m = 'ice') => shard(S, nm, { at: H.p(a), dir: H.n(unit(d)), out: H.n([0, -1, 0.4]), L: L * HEAD.k, W: W * HEAD.k, flat: 0.78, n: 5, m, tone: -0.06, girdle: 0.28, skin: headW }, R);
  [[0, -2.3, 1.5, 0, 0.35, 1, 2.0], [0, -0.9, 2.3, 0, 0.6, 1, 3.2], [0, 0.8, 2.4, 0, 0.95, 0.8, 3.6]].forEach(([x, y, z, a, b, c, L], i) => spike(`crown m${i}`, [x, y, z], [a, b, c], L, 0.5));
  for (const o of [1, -1]) [[0.95, -1.8, 1.7, 0.2, 0.45, 1, 2.8, 0.46], [1.5, -0.5, 2.0, 0.35, 0.75, 1, 4.2, 0.56], [1.4, 1.2, 1.9, 0.3, 1, 0.7, 4.0, 0.52], [2.5, -0.6, 1.5, 0.62, 0.9, 0.75, 3.6, 0.5], [2.6, 0.6, 0.7, 0.8, 1, 0.35, 3.2, 0.48], [2.7, 0.5, -0.3, 0.9, 1, -0.05, 2.8, 0.46], [2.5, 0.4, -1.3, 0.8, 1, -0.45, 2.2, 0.42]].forEach(([x, y, z, a, b, c, L, W], i) => spike(`crown ${o}${i}`, [o * x, y, z], [o * a, b, c], L, W, i > 3 && i % 2 ? 'gem' : 'ice'));
}

function tail(S, R) {
  const seg = 66; const sides = 12; const T = LINE.map((p) => p.slice(0, 3));
  S.sweep('tail', { pts: T, seg, sides, weave: true, up: [0, 0, 1], width: (t) => tailR(t), ao: 0.42, whole: true, skin: (p, { t }) => tailW(t), paint: ({ t, a, n }) => { const i = Math.round(t * seg); const j = Math.round((a / (Math.PI * 2)) * sides); return { m: 'skin', s: 0.5 + 0.22 * n[2] + ((i + j) % 2 ? 0.08 : -0.08) }; } });
  for (let i = 0; i < 17; i++) { const u = mix(0.04, 0.88, i / 16); const d = tan(u); const n = across([0, 0, 1], d); const side = cross(d, n); const k = i % 2 ? 0.22 : -0.22; shard(S, `tail ice ${i}`, { at: add(tailAt(u), mul(n, tailR(u) * 0.75)), dir: unit(add(add(n, mul(side, k)), mul(d, 0.7))), out: d, L: 2.9 - 0.07 * i, W: 0.9 - 0.02 * i, flat: 0.8, n: 5, m: i % 3 === 1 ? 'gem' : 'ice', tone: -0.06, skin: () => tailW(u) }, R); }
  // the blade: one tall ragged slab of ice, teeth down its edges
  const e = T.at(-1); const skin = () => [[`tail${TAIL_JOINTS}`, 1]]; const pts = [[0, 0.4, -2.0], [0.3, -0.2, 4.0], [-0.6, -0.3, 11.0], [1.4, 0, 18.5], [3.6, 0.6, 25.4]].map((q) => add(e, q));
  const jag = (t, p) => 1 + 0.2 * (((t * 5.5 + p) % 1) - 0.4) * ss(0, 0.2, t);
  const w = (t) => 2.5 * (t < 0.3 ? mix(0.36, 1, ss(0, 0.3, t)) : (1 - ((t - 0.3) / 0.7) ** 1.5)) + 0.02;
  blade(S, 'tail blade', { pts, up: [0.35, -1, 0.05], wl: (t) => w(t) * jag(t, 0), wr: (t) => w(t) * 0.86 * jag(t, 0.5), thick: (t) => 0.95 * (1 - 0.8 * t), seg: 18, xs: [-1, -0.6, 0.02, 0.62, 1], hs: [0, 0.6, 1, 0.55, 0], ao: 0.25, skin, paint: ({ t, k }) => ({ m: 'ice', s: (k === 0 ? 0.74 : k === 1 ? 0.5 : k === 2 ? 0.3 : 0.62) + 0.2 * t + 0.07 * Math.sin(t * 40 + k) }) });
  [[-1.4, -0.4, 1.0, -0.6, 0.1, 1, 4.4], [1.5, 0.2, 0.6, 0.55, 0, 1, 4.8], [-0.4, 0.9, -0.4, -0.2, 0.5, 1, 3.8], [0.4, -1.0, -0.2, 0.1, -0.5, 1, 4.0]].forEach(([x, y, z, a, b, c, L], i) => shard(S, `blade foot ${i}`, { at: add(e, [x * 0.6, y * 0.7, z]), dir: [a, b, c], out: [0, -1, 0], L, W: 0.85, flat: 0.7, n: 5, skin }, R));
}

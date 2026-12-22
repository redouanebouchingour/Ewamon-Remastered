// Clementar Majin (a form of Clementar, whose own model is still a scad): the orchard keeper turned blood-orange fiend. Sculpted.
//
// From the sprite: a snarling fennec with enormous ragged ears, red inside, and burning eyes; a cracked dark-red fez with a green
// star; a torn olive robe with a hood thrown back, glowing cracks through the cloth and a broken, burning seal on the breast; a
// chequered sash (red, gold, green) whose two fringed ends blow out to its right; wide torn sleeves; both hands held up, each
// with three blood oranges split open to the glowing flesh, leaves on top; and thorny vines round the wrists, the left leg, the
// ankles, the back and the great brush of a tail that curls up on its left.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { chainW, clump, pastBend, scaleW } from './lib/parts.mjs';
import { blade, pushMesh, shard } from './hyoryu.mjs';
import { hit, vein } from './kelvyre.mjs';

const RAMPS = {
  fur: [[0, '#200e08'], [0.25, '#542812'], [0.5, '#88441e'], [0.75, '#b4622e'], [1, '#e29a56']],
  tan: [[0, '#542812'], [0.35, '#a85e2e'], [0.65, '#d8964e'], [1, '#fad092']],
  robe: [[0, '#1c180c'], [0.3, '#48401e'], [0.55, '#6c6230'], [0.8, '#908444'], [1, '#b8ac66']],
  fez: [[0, '#260408'], [0.35, '#5e0e10'], [0.7, '#94201a'], [1, '#cc4432']],
  green: [[0, '#0c2410'], [0.5, '#2c6a30'], [1, '#68b050']],
  leaf: [[0, '#0e1e0a'], [0.4, '#2e541c'], [0.75, '#52862e'], [1, '#96bc54']],
  gold: [[0, '#6a3c0c'], [0.5, '#c8881c'], [1, '#f6cc58']],
  red: [[0, '#4c0c0a'], [0.5, '#a82418'], [1, '#e05a38']],
  orange: [[0, '#4c1006'], [0.35, '#8e2006'], [0.65, '#cc420a'], [0.88, '#ee701a'], [1, '#ffac58']],
  rind: [[0, '#d87828'], [1, '#ffe2a4']],
  pulp: [[0, '#7c0608'], [0.45, '#d81818'], [1, '#ff6c48']],
  crack: [[0, '#a4100c'], [0.5, '#f0301a'], [1, '#ff6a3c']],
  vine: [[0, '#1c0c08'], [0.35, '#563020'], [0.7, '#94603e'], [1, '#d8a878']],
  inner: [[0, '#3c060a'], [0.4, '#8c1612'], [0.75, '#cc3020'], [1, '#ec6a48']],
  ink: [[0, '#060304'], [1, '#2c1a16']],
  mouth: [[0, '#30040a'], [0.6, '#a8202a'], [1, '#e06058']],
  tooth: [[0, '#b88a60'], [1, '#fff8e8']],
  eye: [[0, '#d40c08'], [0.55, '#ff3818'], [1, '#ffc070']],
};

// ---- the skeleton's numbers --------------------------------------------------------------------------------------------------

export const HEAD = { at: [0, -5.6, 27.4], pitch: 9, k: 1.14 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k); const H = (p) => headPlace.p(p); const HN = (v) => headPlace.n(unit(v));
const EYE = [2.15, -3.1, 0.75];
const eyeAxes = (() => { const x = unit([0.8, 0.5, 0.42]); const y = across([0.55, -0.83, 0.05], x); return [x, y, cross(x, y)]; })();
export const eyeFrame = (s) => eyeAxes.map((a, i) => { const n = headPlace.n(a); return s === 'L' ? n : mul([-n[0], n[1], n[2]], i === 0 ? -1 : 1); });
export const TAIL = [[1.0, 3.2, 11.4], [4.6, 6.6, 7.8], [9.8, 8.6, 6.0], [14.8, 8.0, 7.6], [17.6, 6.6, 12.4], [17.6, 5.8, 17.6], [15.6, 5.6, 21.6]];
const TAIL_R = [1.5, 2.3, 3.0, 3.5, 3.5, 2.7, 0.9]; export const TAIL_JOINTS = 5; const tailAt = (u) => spline(TAIL, u); const tailR = (u) => spline1(TAIL_R, u);
export const SASH = [[[-4.6, -3.6, 13.8], [-7.4, -4.8, 12.6], [-10.6, -5.2, 11.0], [-14.2, -5.4, 9.0]], [[-4.2, -4.2, 13.4], [-6.0, -5.8, 10.8], [-7.6, -6.4, 8.2], [-9.4, -6.8, 5.4]]];
const pair = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  body: [0, 0.2, 13.2], chest: [0, 0.2, 17.6], head: [0, -2.2, 24.6], jaw: H([0, 0.1, -0.95]),
  eye: { L: H(EYE), R: H([-EYE[0], EYE[1], EYE[2]]) }, ear: { L: H([2.7, 0.9, 2.5]), R: H([-2.7, 0.9, 2.5]) },
  hip: { L: [3.4, 0.4, 11.4], R: [-3.4, 0.2, 11.4] }, knee: { L: [7.0, -1.8, 7.4], R: [-6.8, -3.0, 7.4] }, ankle: { L: [8.6, 1.6, 3.4], R: [-8.4, -0.2, 3.4] },
  shoulder: pair([5.2, -0.4, 21.4]), elbow: { L: [10.8, -0.6, 16.8], R: [-10.8, -1.4, 16.6] }, wrist: { L: [14.0, -4.6, 20.8], R: [-13.8, -5.8, 20.2] },
  cuff: { L: [10.8, -0.6, 14.6], R: [-10.8, -1.4, 14.4] }, skirtF: [0, -4.4, 13], skirtB: [0, 4.4, 13],
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92)),
};

// ---- skin weights ---------------------------------------------------------------------------------------------------------------

const torsoW = (p) => { const c = ss(14.4, 18.4, p[2]); return [['body', 1 - c], ['chest', c]]; };
function armW(s, p) { const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 1.2); return [[`arm${s}`, 1 - f], [`fore${s}`, f]]; }
const armBone = { L: cone(J.shoulder.L, J.elbow.L, 2.6, 2.6), R: cone(J.shoulder.R, J.elbow.R, 2.6, 2.6) }; const trunk = ell([5.6, 4.4, 6.2], [0, 0, 18.6]);
function robeW(p) { const s = p[0] >= 0 ? 'L' : 'R'; const a = ss(-1.0, 1.4, trunk.d(...p) - armBone[s].d(...p)) * ss(3.6, 6.2, Math.abs(p[0])); return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a)]; }
function legW(s, p) { const th = sub(J.knee[s], J.hip[s]); const sh = sub(J.ankle[s], J.knee[s]); const shin = pastBend(p, J.knee[s], th, sh, 1.2); const foot = ss(4.0, 2.6, p[2]); return [[`leg${s}`, 1 - shin], [`shin${s}`, shin * (1 - foot)], [`foot${s}`, shin * foot]]; }
/** The skirt: its lower part follows the leg under it, front and back swing on their own. */
function skirtW(p) { const d = ss(13.4, 8.0, p[2]); const s = p[0] >= 0 ? 'L' : 'R'; const l = 0.5 * d * ss(1.0, 5.5, Math.abs(p[0])); const f = d * 0.8 * (1 - l); const front = ss(2.5, -2.5, p[1]); return [['body', 1 - l - f], [`leg${s}`, l], ['skirtF', f * front], ['skirtB', f * (1 - front)]]; }
const headSkin = () => [['head', 1]]; const handSkin = (s) => () => [[`hand${s}`, 1]]; const tailW = (u) => chainW('tail', TAIL_JOINTS, 'body', u);

// ---- the creature -----------------------------------------------------------------------------------------------------------------

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(4411); const o = { R, jit: (a) => (R() * 2 - 1) * a };
  robe(S, o); skirt(S, o); sash(S, o); legs(S, o); for (const s of ['L', 'R']) { sleeve(S, s, o); hand(S, s, o); }
  head(S, o); ears(S, o); fez(S, o); tail(S, o); vines(S, o);
  return S.finish({ aoGain: 0.75, lift: 0.14, cull: 0.004 });
}
function basisOn(d, front) { const z = unit(d); const y = across(front, z); return [cross(y, z), y, z]; }

function robe(S, { jit }) {
  const f = field([-14.5, -7.2, 11.5], [14.5, 6.8, 27.5], 0.25);
  f.add(ell([5.7, 4.5, 4.8], [0, 0, 18.8])); f.add(ell([5.0, 4.1, 3.4], [0, 0, 14.6]), 2);
  f.add(cone([0, 0.2, 21], [0, -2.0, 25.2], 3.3, 2.7), 1.4);
  for (const s of ['L', 'R']) { const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; f.add(cone(a, e, 2.7, 2.9), 1.6); f.add(cone(e, lerp3(e, w, 0.5), 2.7, 2.5), 0.8); f.add(cone(lerp3(a, e, 0.75), add(e, [0, 0.4, -2.0]), 2.0, 1.7), 1.0); }
  // cloth: creases dragging from the shoulders to the sash and round the elbows
  f.warp(f.lo, f.hi, (x, y, z) => { const a = Math.atan2(y, x); const s = x > 0 ? 'L' : 'R'; const q = len(sub([x, y, z], J.elbow[s])); return 0.2 * Math.sin(a * 6 + z * 0.9 + 1.2 * Math.sin(z * 0.7)) * ss(24, 19, z) * ss(9, 6, Math.abs(x)) + 0.26 * Math.sin(q * 2.3 + a) * ss(6.5, 2, q) + 0.14 * Math.sin((Math.abs(x) - z) * 1.7) * ss(4, 7, Math.abs(x)); });
  S.surface('robe', f, { tris: 1700, crease: 1.0, ao: 0.55, skin: robeW, paint: (p, n, { cav, ridge }) => ({ m: 'robe', s: 0.6 + 0.24 * n[2] - 0.05 * n[1] - 1.0 * cav + 0.45 * (ridge - 0.28) }) });
  // the hood, thrown back: a thick roll round the neck, a slack bag behind
  const roll = (t) => { const a = t * Math.PI * 2 + Math.PI; return [Math.sin(a) * 4.5, 0.2 - Math.cos(a) * 4.0, 23.6 - 0.9 * Math.cos(a) + 0.2 * Math.sin(a * 3)]; };
  S.sweep('hood roll', { pts: Array.from({ length: 21 }, (_, i) => roll(i / 20)), seg: 26, sides: 8, caps: false, up: (t) => { const a = t * Math.PI * 2 + Math.PI; return [Math.sin(a), -Math.cos(a), 0.3]; }, width: (t) => 1.7 + 0.25 * Math.sin(t * 23), thick: (t) => 1.25 + 0.2 * Math.sin(t * 17), bump: (t, a) => 0.1 * Math.sin(a * 3 + t * 30), skin: () => [['chest', 0.85], ['head', 0.15]], ao: 0.55, paint: ({ t, a, top }) => ({ m: 'robe', s: 0.52 + 0.2 * Math.sin(a * 3 + t * 30) + 0.12 * top }) });
  const bag = field([-6, -0.6, 15.6], [6, 8, 26], 0.27); bag.add(ell([4.6, 2.2, 3.2], [0, 3.8, 22.2])); bag.add(cone([0, 4.4, 21.6], [0.3, 5.2, 18.0], 2.2, 0.5), 1.4); bag.warp(bag.lo, bag.hi, (x, y, z) => 0.24 * Math.sin(x * 2.0 + z * 0.8) + 0.16 * Math.sin(z * 2.3 - Math.abs(x)));
  S.surface('hood', bag, { tris: 460, crease: 0.9, ao: 0.5, skin: () => [['chest', 1]], paint: (p, n, { cav, ridge }) => ({ m: 'robe', s: 0.58 + 0.2 * n[2] - 0.9 * cav + 0.4 * (ridge - 0.28) }) });
  for (let i = 0; i < 9; i++) { const a = mix(-2.4, 2.4, i / 8); const p = [Math.sin(a) * 4.9, 0.2 + Math.cos(a) * 4.5, 23.0]; rag(S, `hood rag ${i}`, p, unit([Math.sin(a) * 0.8, Math.cos(a) * 0.8, -0.7 + jit(0.3)]), [Math.sin(a), Math.cos(a), 0.4], 2.3 + jit(0.6), 0.95, () => [['chest', 1]]); }
  // the seal: a burning ring round a dead heart, split from top to bottom
  const on = (x, z) => hit(f, [x, -7, z], [0, 1, 0], 9); const zc = 19.2; const r = 2.35;
  const lie = (name, pts, o) => { const h = pts.map(([x, z]) => on(x, z)).filter(Boolean); if (h.length > 1) vein(S, name, h, { skin: robeW, flat: 0.12, lift: 0.04, ...o }); };
  {
    const rings = [0.98, 0.5]; const v = [{ q: on(0, zc) }]; for (const k of rings) for (let i = 0; i < 18; i++) { const an = (i / 18) * Math.PI * 2; v.push({ q: on(Math.sin(an) * r * k, zc + Math.cos(an) * r * k) }); }
    const T = []; for (let i = 0; i < 18; i++) { const n = (i + 1) % 18; T.push(1 + i, 1 + n, 19 + n, 1 + i, 19 + n, 19 + i, 19 + i, 19 + n, 0); }
    pushMesh(S, 'seal heart', v.map(({ q }) => ({ p: add(q.p, mul(q.n, 0.1)), n: q.n, m: 'ink', s: 0.45, ao: 0.2, skin: robeW(q.p) })), T, 0.2);
  }
  lie('seal ring', Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [Math.sin(a) * r, zc + Math.cos(a) * r]; }), { m: 'crack', w: 0.42, glow: 0.55, seg: 26 });
  lie('seal crack', [[0.1, zc + 2.4], [-0.6, zc + 1.3], [0.5, zc + 0.5], [-0.45, zc - 0.4], [0.5, zc - 1.2], [-0.05, zc - 2.5]], { m: 'crack', w: 0.46, glow: 0.6, lift: 0.1 });
  [[[2.4, 19.9], [3.4, 20.6], [3.6, 21.6], [4.6, 22.0]], [[2.3, 18.4], [3.4, 17.6], [4.4, 17.9], [4.8, 16.4]], [[-2.4, 19.6], [-3.5, 20.0], [-4.0, 21.2]], [[-2.2, 18.2], [-3.0, 17.0], [-4.2, 16.8]], [[0.8, 21.6], [1.4, 22.6], [0.9, 23.4]]].forEach((l, i) => lie(`robe crack ${i}`, l, { m: 'crack', w: 0.24, glow: 0.5 }));
  const back = (x, z) => hit(f, [x, 6.6, z], [0, -1, 0], 9);
  [[[-1.6, 17.6], [-0.4, 16.4], [-1.4, 15.2]], [[2.0, 18.6], [3.0, 17.2], [2.2, 15.8], [3.4, 14.8]], [[-3.0, 19.8], [-4.2, 18.4], [-3.4, 17]]].forEach((l, i) => { const h = l.map(([x, z]) => back(x, z)).filter(Boolean); if (h.length > 1) vein(S, `back crack ${i}`, h, { m: 'crack', w: 0.24, glow: 0.5, flat: 0.12, skin: robeW }); });
  for (const s of ['L', 'R']) { const [a, e] = [J.shoulder[s], J.elbow[s]]; const B = basisOn(sub(e, a), [0, -1, 0.4]); [[[0.25, -30], [0.42, 5], [0.55, -20], [0.75, 12]], [[0.42, 5], [0.52, 45], [0.7, 60]], [[0.3, 150], [0.5, 175], [0.62, 145], [0.85, 170]]].forEach((l, i) => { const h = l.map(([t, d]) => { const n = unit(add(mul(B[1], Math.cos(d * DEG)), mul(B[0], Math.sin(d * DEG)))); return hit(f, add(lerp3(a, e, t), mul(n, 5)), mul(n, -1), 5); }).filter(Boolean); if (h.length > 1) vein(S, `sleeve crack ${s}.${i}`, h, { m: 'crack', w: 0.24, glow: 0.5, flat: 0.12, skin: (p) => armW(s, p) }); }); }
}

/** A torn strip of cloth: broad where it hangs on, frayed to a point. */
function rag(S, name, at, dir, out, L, W, skin, tone = 0) {
  const d = unit(dir);
  S.sweep(name, { pts: [add(at, mul(d, -0.6)), add(at, mul(d, L * 0.45)), add(add(at, mul(d, L)), mul(unit(out), 0.25))], seg: 3, sides: 4, caps: false, up: across(out, d), round: 0.4, width: (t) => W * (1 - t ** 1.5) + 0.02, thick: 0.2, skin, ao: 0.45, paint: ({ t, top, side: x }) => ({ m: 'robe', s: 0.6 - 0.22 * t - (top < 0 ? 0.25 : 0) + 0.12 * x + tone }) });
}

function skirt(S, { jit }) {
  const C = 54; const ROWS = 6; const hem = Array.from({ length: C }, (_, i) => (i % 3 === 0 ? 5.4 : i % 3 === 1 ? 7.6 : 6.7) + jit(1.1));
  const at = (i, v) => {
    const a = (i / C) * Math.PI * 2; const h0 = Math.floor(i); const z = mix(14.2, mix(hem[(h0 + C) % C], hem[(h0 + 1 + C) % C], i - h0), v); const fl = v ** 0.8; const fold = 0.42 * v * Math.sin(a * 11 + 1.4 * Math.sin(a * 3)); const slit = Math.exp(-(((a - 0.62) / 0.14) ** 2)) * v * 2.6;   // open over the left leg
    return [Math.sin(a) * (mix(4.9, 9.4, fl) + fold), 0.2 - Math.cos(a) * (mix(4.1, 6.6, fl) + fold - slit), z + slit * 1.1];
  };
  for (const side of [1, -1]) {
    const v = []; const T = [];
    for (let i = 0; i <= C; i++) for (let j = 0; j <= ROWS; j++) {
      const p = at(i, j / ROWS); const e = 0.02; const du = sub(at(i + 1, j / ROWS), at(i - 1, j / ROWS)); const dv = sub(at(i, Math.min(1, j / ROWS + e)), at(i, Math.max(0, j / ROWS - e))); let n = unit(cross(du, dv)); const o = [p[0], p[1], 0]; if (dot(n, o) < 0) n = mul(n, -1);
      const a = (i / C) * Math.PI * 2; const crease = Math.sin(a * 11 + 1.4 * Math.sin(a * 3));
      v.push({ p: add(p, mul(n, side > 0 ? 0.08 : -0.08)), n: mul(n, side), m: 'robe', ao: 0.5, s: side > 0 ? 0.54 + 0.2 * crease * (j / ROWS) + 0.1 * n[2] : 0.16, skin: skirtW(p) });
      if (i && j) { const q = (i - 1) * (ROWS + 1) + j - 1; T.push(q, q + 1, q + ROWS + 2, q, q + ROWS + 2, q + ROWS + 1); }
    }
    pushMesh(S, side > 0 ? 'skirt' : 'skirt lining', v, T, 0.5);
  }
  // cracks climbing out of the hem
  [[4, [0.95, 0.78, 0.6, 0.45, 0.25]], [9, [0.98, 0.8, 0.62]], [17, [0.95, 0.75, 0.55, 0.3]], [24, [0.95, 0.7, 0.5, 0.28]], [31, [0.96, 0.78, 0.58, 0.36, 0.2]], [38, [0.96, 0.74, 0.5]], [46, [0.96, 0.76, 0.6, 0.38]], [51, [0.97, 0.8, 0.6]]].forEach(([i, l], q) => {
    const h = l.map((w, k) => { const p = at(i + (k % 2 ? 1.1 : -0.5) + 0.4 * k, w * 0.94); return { p: add(p, mul(unit([p[0], p[1], 1]), 0.2)), n: unit([p[0], p[1], 2]) }; }); vein(S, `skirt crack ${q}`, h, { m: 'crack', w: 0.25, glow: 0.5, flat: 0.12, skin: skirtW });
    if (h.length > 3) { const p = at(i + 3.4, l[2] * 0.94 + 0.14); vein(S, `skirt fork ${q}`, [h[1], h[2], { p: add(p, mul(unit([p[0], p[1], 1]), 0.1)), n: h[2].n }], { m: 'crack', w: 0.2, glow: 0.5, flat: 0.12, skin: skirtW }); }
  });
}

/** Chequered cloth, a flat colour per square: `grid(i, j)` gives the corners, W squares across, L along. */
function plaid(S, name, L, W, grid, skin, { back = true } = {}) {
  const tone = (i, j) => { const k = (i * 5 + j * 3 + ((i * j) % 3)) % 7; return k < 2 ? ['gold', 0.62] : k < 4 ? ['red', 0.5] : k < 6 ? ['green', 0.5] : ['red', 0.25]; };
  for (const side of back ? [1, -1] : [1]) { const v = []; const T = []; for (let i = 0; i < L; i++) for (let j = 0; j < W; j++) { const q = [grid(i, j), grid(i + 1, j), grid(i + 1, j + 1), grid(i, j + 1)]; let n = unit(cross(sub(q[1].p, q[0].p), sub(q[3].p, q[0].p))); if (dot(n, q[0].n) < 0) n = mul(n, -1); const [m, s] = tone(i, j); const o = v.length; for (const c of q) v.push({ p: add(c.p, mul(n, side * 0.09)), n: mul(n, side), m, s: s + 0.14 * n[2] * side + (c.s ?? 0) - (side < 0 ? 0.2 : 0), ao: 0.45, skin: skin(c.p, c.t) }); T.push(o, o + 1, o + 2, o, o + 2, o + 3); } pushMesh(S, `${name} ${side}`, v, T, 0.45); }
}
function sash(S) {
  const N = 44; const W = 4;
  plaid(S, 'sash', N, W, (i, j) => { const a = (i / N) * Math.PI * 2; const z = 12.6 + (j / W) * 2.9 + 0.25 * Math.sin(a * 2 + 0.6); const b = 0.5 * Math.sin((j / W) * Math.PI) + 0.12 * Math.sin(a * 13 + j); const n = [Math.sin(a), -Math.cos(a), 0]; return { p: [Math.sin(a) * (5.45 + b), 0.1 - Math.cos(a) * (4.55 + b), z], n, s: 0.12 * Math.sin((j / W) * Math.PI) }; }, () => [['body', 1]], { back: false });
  const k = field([-7.6, -8, 11], [-1.4, -2, 17], 0.22); k.add(ell([1.5, 1.2, 1.4], [-4.0, -4.5, 14.0])); k.sub(cone([-4.6, -5.8, 13.0], [-3.4, -5.8, 15.0], 0.14), 0.25);
  S.surface('sash knot', k, { tris: 160, crease: 0.6, colour: 1, paint: (p, n, { cav }) => { const c = (Math.floor(p[0] * 1.4 + 20) + Math.floor(p[2] * 1.4)) % 3; return { m: ['gold', 'red', 'green'][c], s: 0.6 - 0.6 * cav + 0.1 * n[2] }; }, skin: () => [['body', 1]] });
  SASH.forEach((P, e) => {
    const L = 13; const w4 = 4; const skin = (p, t = 0) => { const b = ss(0.36, 0.72, t); const a = ss(0, 0.18, t); return [['body', 1 - a], [`sash${e + 1}a`, a * (1 - b)], [`sash${e + 1}b`, a * b]]; };
    const g = (i, j) => { const t = clamp(i / L); const c = spline(P, t); const T_ = unit(sub(spline(P, Math.min(1, t + 0.02)), spline(P, Math.max(0, t - 0.02)))); const up = unit([0.1 + 0.25 * Math.sin(t * 7 + e), -1, 0.35 + 0.3 * Math.cos(t * 6 + e * 2)]); const U = across(up, T_); const B = cross(T_, U); const x = (j / w4) * 2 - 1; return { p: add(add(c, mul(B, x * (1.0 + 1.0 * t))), mul(U, 0.35 * Math.sin(x * 2.4 + t * 9))), n: U, t, s: 0.1 * Math.sin(x * 2.4 + t * 9) }; };
    plaid(S, `sash end ${e + 1}`, L, w4, g, skin);
    for (let j = 0; j < 5; j++) { const q = g(L, j * 0.92 + 0.15); const d = unit(add(sub(P[3], P[2]), [0, 0, -1.2 + 0.3 * (j % 2)])); S.sweep(`fringe ${e}.${j}`, { pts: [add(q.p, mul(d, -0.3)), add(q.p, mul(d, 0.9)), add(add(q.p, mul(d, 2.0)), [0.15 * (j - 2), 0, -0.2])], seg: 3, sides: 4, caps: false, up: q.n, width: (t) => 0.34 * (1 - 0.7 * t), skin: (p) => skin(p, 1), ao: 0.3, paint: () => ({ m: 'gold', s: 0.62 + 0.1 * (j % 2) }) }); }
  });
}

function legs(S, { R, jit }) {
  const foot = field([-3.4, -6.6, -0.5], [3.4, 3.4, 5.2], 0.2); foot.add(cone([0, 0.2, 4.4], [0, 0.2, 2.2], 1.6, 1.7)); foot.add(ell([2.2, 3.0, 1.45], [0, -1.6, 1.4]), 1.0); for (const x of [-1.35, 0, 1.35]) foot.add(ell([0.92, 1.7, 0.98], [x, -4.1, 0.98]), 0.12); foot.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.15);
  for (const s of ['L', 'R']) {
    const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const sd = s === 'L' ? 1 : -1;
    const f = field([0, 1, 2].map((i) => Math.min(h[i], k[i], a[i]) - 3.6), [0, 1, 2].map((i) => Math.max(h[i], k[i], a[i]) + 3.6), 0.27); f.add(cone(h, k, 3.0, 2.4)); f.add(cone(k, a, 2.3, 1.55), 0.8);
    S.surface(`leg ${s}`, f, { tris: 380, skin: (p) => legW(s, p), ao: 0.5, paint: (p, n, { cav }) => ({ m: 'fur', s: 0.44 + 0.2 * n[2] - 0.5 * cav + 0.08 * Math.sin(p[2] * 3 + p[0] * 2) }) });
    const t = sd * 28 * DEG; const pl = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    S.surface(`foot ${s}`, foot, { place: pl, tris: 480, skin: (p) => { const w = ss(4.6, 3.0, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, ao: 0.45, crease: 0.7, paint: (p, n, { cav }) => ({ m: 'fur', s: 0.6 + 0.24 * n[2] - 0.8 * cav }) });
    for (const x of [-1.35, 0, 1.35]) S.sweep(`toe claw ${s}${x}`, { pts: [[x, -5.3, 1.1], [x * 1.05, -6.2, 0.9], [x * 1.08, -6.7, 0.2]].map(pl.p), seg: 3, sides: 5, up: [0, 0, 1], width: (u) => 0.36 * (1 - 0.95 * u), skin: () => [[`foot${s}`, 1]], paint: () => ({ m: 'ink', s: 0.5 }) });
    for (let i = 0; i < 4; i++) { const an = (i / 4) * Math.PI * 2 + 0.3; const n = [Math.sin(an), Math.cos(an), 0]; const d = unit([n[0] * 0.5, n[1] * 0.5, -1]); clump(S, `ankle fur ${s}.${i}`, { root: add(lerp3(k, a, 0.62), mul(n, 1.6)), dir: d, end: unit([n[0] * 0.25, n[1] * 0.25, -1]), out: across(n, d), L: 2.9 + jit(0.4), W: 0.85, seg: 4, base: 0.4, depth: 0.3, m: 'fur', tone: -0.2 + jit(0.05), skin: () => [[`shin${s}`, 1]] }, R, 2); }
  }
}

/** The torn mouth of the sleeve, hanging open under the forearm. */
function sleeve(S, s, { jit }) {
  const k = s === 'L' ? 1 : -1; const [e, w] = [J.elbow[s], J.wrist[s]]; const D = unit(sub(w, e)); const c = lerp3(e, w, 0.5); const B = basisOn(D, [0, 0, 1]);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const n = add(mul(B[1], Math.cos(a)), mul(B[0], Math.sin(a))); const low = ss(0.3, -0.9, Math.cos(a)); rag(S, `cuff ${s}.${i}`, add(c, mul(n, 2.15)), add(add(mul(D, 0.55 - 0.4 * low), mul(n, 0.25)), [0, 0, -0.9 * low]), n, 2.4 + 2.8 * low + jit(0.6), 1.55, () => (low > 0.4 ? [[`fore${s}`, 0.35], [`cuff${s}`, 0.65]] : [[`fore${s}`, 1]])); }
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.95; rag(S, `drape ${s}.${i}`, [e[0] + x * 0.8 - k * 0.6, e[1] + 0.2 + 0.5 * Math.sin(i * 2), e[2] - 2.9 + 0.12 * Math.abs(i - 2)], [x * 0.12, 0.05 + jit(0.15), -1], [0, i % 2 ? -1 : 1, 0.1], 4.0 + jit(1.2), 1.7, () => [[`cuff${s}`, 1]], 0.02 * (i % 2)); }
}

function hand(S, s, { R, jit }) {
  const k = s === 'L' ? 1 : -1; const [e, w] = [J.elbow[s], J.wrist[s]]; const skin = handSkin(s);
  const fo = field([0, 1, 2].map((i) => Math.min(e[i], w[i]) - 2.4), [0, 1, 2].map((i) => Math.max(e[i], w[i]) + 2.4), 0.24); fo.add(cone(lerp3(e, w, 0.3), w, 1.6, 1.25));
  S.surface(`forearm ${s}`, fo, { tris: 240, ao: 0.5, skin: (p) => { const h = ss(-0.8, 0.6, dot(sub(p, w), unit(sub(w, e)))); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, paint: (p, n) => ({ m: 'fur', s: 0.5 + 0.2 * n[2] + 0.08 * Math.sin(p[2] * 5) }) });
  // palm up under the fruit: x to the thumb, y along the fingers, z out of the back (down)
  const y = unit([k * 0.3, -0.75, 0.62]); const z = across([k * 0.1, -0.2, -1], y); const x0 = cross(y, z); const X = dot(x0, [-k, 0, 0]) > 0 ? x0 : mul(x0, -1);
  const f = field([-3.8, -1.6, -5.0], [3.8, 6.0, 1.8], 0.16); f.add(cone([0, -0.8, 0], [0, 0.4, 0], 1.15, 1.2)); f.add(ell([1.9, 1.8, 0.95], [0, 1.6, -0.1]), 0.6);
  for (const [x, l, sp] of [[-1.5, 0.92, -0.7], [-0.5, 1.05, -0.2], [0.5, 1.05, 0.2], [1.45, 0.92, 0.65]]) { const q = [[x, 2.3, -0.1], [x + sp, 2.3 + 1.6 * l, -0.5], [x + sp * 1.5, 2.3 + 2.3 * l, -1.9], [x + sp * 1.5, 2.3 + 2.2 * l, -3.2]]; f.add(cone(q[0], q[1], 0.66, 0.6), 0.12); f.add(cone(q[1], q[2], 0.6, 0.5), 0.06); f.add(cone(q[2], q[3], 0.5, 0.1), 0.05); }
  f.add(cone([1.5, 0.5, -0.3], [2.9, 1.0, -1.3], 0.7, 0.58), 0.2); f.add(cone([2.9, 1.0, -1.3], [3.2, 1.4, -3.0], 0.58, 0.12), 0.06);
  const pl = placeAt(w, [X, y, z], 1.05); S.surface(`hand ${s}`, f, { place: pl, tris: 640, crease: 0.6, ao: 0.35, error: 0.04, skin, paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.6 - 0.7 * cav + 0.25 * ridge - 0.35 * ss(-2.4, -3.2, p[2]) }) });
  // three oranges, split open
  const c = add(w, add(mul(y, 2.0), [0, 0, 2.6])); const F = [[[-1.95, -0.7, 0], 2.15, [-0.35, -1, 0.1]], [[1.95, -0.5, 0.2], 2.2, [0.45, -1, 0.05]], [[0.1, 0.5, 3.1], 2.05, [0.1, -1, 0.45]]];
  F.forEach(([q, r, d], i) => {
    const o = add(c, q); const g = field(sub(o, [2.7, 2.7, 2.7]), add(o, [2.7, 2.7, 2.7]), 0.2); const ph = R() * 6;
    g.add(ell([r, r, r * 0.95], o)); g.sub(ell([r * 0.3, r * 0.3, r * 0.3], add(o, mul(unit([0, 0.2, 1]), r * 1.1))), 0.2);
    S.surface(`orange ${s}.${i}`, g, { tris: 240, crease: 0.5, ao: 0.4, colour: 1.4, error: 0.08, skin, paint: (p, n, { cav }) => { return { m: 'orange', s: 0.66 + 0.24 * n[2] - 0.5 * cav + 0.04 * Math.sin(p[0] * 9) * Math.sin(p[2] * 9) }; } });
    // split before and behind: a torn star of burning flesh with a pale rim
    for (const bd of [unit(d), unit([d[0] * 1.2, 1, 0.1])]) { const BA = across([0, 0, 1], bd); const BE = cross(bd, BA); const star = Array.from({ length: 13 }, (_, j) => { const a = (j / 12) * Math.PI * 2; const l = 0.62 + 0.18 * Math.cos(4 * a + ph) + 0.1 * Math.cos(6 * a); const n = unit(add(bd, add(mul(BA, Math.cos(a) * l), mul(BE, Math.sin(a) * l)))); return { p: add(o, mul(n, r)), n }; });
    const v = [{ p: add(o, mul(bd, r + 0.05)), n: bd, m: 'pulp', s: 0.85, glow: 0.5, ao: 0, skin: skin() }, ...star.map((h, j) => ({ p: add(h.p, mul(h.n, 0.05)), n: h.n, m: 'pulp', s: j % 2 ? 0.3 : 0.6, glow: 0.4, ao: 0, skin: skin() }))]; const T = []; for (let j = 1; j < 13; j++) T.push(0, j, j + 1); pushMesh(S, `split ${s}.${i}`, v, T, 0); vein(S, `split rim ${s}.${i}`, star, { m: 'rind', w: 0.26, glow: 0.1, skin, seg: 12 }); }
  });
  const top = add(c, [0.1, 0.5, 5.0]);
  [[[-0.9, -0.5, 0.75], 3.4], [[0.8, -0.35, 0.95], 3.6], [[1.1, 0.4, 0.15], 3.2], [[-0.6, 0.9, 0.5], 3.0]].forEach(([d, L], i) => { const D = unit(d); blade(S, `leaf ${s}.${i}`, { pts: [top, add(top, add(mul(D, L * 0.5), [0, 0, 0.35])), add(top, add(mul(D, L), [0, 0, -0.35]))], up: across([0, -0.25, 1], D), wl: (t) => 0.9 * Math.sin(Math.PI * clamp(0.12 + 0.88 * t)) ** 0.8 + 0.01, thick: () => 0.12, xs: [-1, 0, 1], hs: [0.5, -0.6, 0.5], seg: 4, skin, ao: 0.3, paint: ({ t, x, k: q }) => ({ m: 'leaf', s: 0.6 + 0.2 * t + (x === 0 ? 0.2 : 0) - 0.15 * q }) }); });
  for (let i = 0; i < 4; i++) { const an = (i / 4) * Math.PI * 2; const Bf = basisOn(sub(w, e), [0, 0, 1]); const n = add(mul(Bf[1], Math.cos(an)), mul(Bf[0], Math.sin(an))); const d = unit(add(mul(unit(sub(e, w)), 0.9), mul(n, 0.55))); clump(S, `wrist fur ${s}.${i}`, { root: add(lerp3(e, w, 0.86), mul(n, 1.1)), dir: d, end: unit(add(d, [0, 0, -0.3])), out: across(n, d), L: 2.5 + jit(0.4), W: 0.75, seg: 4, base: 0.4, depth: 0.3, m: 'fur', tone: -0.18, skin: () => [[`fore${s}`, 0.6], [`hand${s}`, 0.4]] }, R, 2); }
}

function head(S, { R, jit }) {
  const M = (q) => both(q); const at = { place: headPlace, whole: true }; const f = field([-5.6, -9.6, -4.2], [5.6, 5.8, 5.0], 0.14);
  f.add(ell([4.0, 3.8, 3.1], [0, 0.9, 0.8])); f.add(cone([0, -1.4, 0.1], [0, -7.2, -0.35], 2.4, 1.1), 1.2); f.add(ell([1.1, 0.9, 0.85], [0, -7.6, -0.15]), 0.4);
  f.add(M(ell([1.8, 2.3, 1.7], [2.75, -0.2, -0.75])), 0.8); f.add(M(cone([0.8, -7.2, -1.0], [3.0, -0.9, -0.95], 0.46, 0.85)), 0.4); f.add(M(cone([0.7, -3.9, 1.2], [3.5, -1.3, 2.05], 0.42, 0.8)), 0.45); f.add(cone([0, -2.6, 1.3], [0, -6.6, 0.4], 0.75, 0.5), 0.6);
  for (let i = 0; i < 4; i++) f.sub(M(cone([0.55, -4.5 - i * 0.6, 0.85 - i * 0.14], [1.4, -4.2 - i * 0.6, 0.05 - i * 0.08], 0.08, 0.07)), 0.22);
  f.sub(M(ell([1.4, 0.9, 0.52], EYE, eyeAxes)), 0.18); f.sub(rbox([4.8, 5.8, 1.5], [0, -5.4, -2.8], 0.2), 0.12); f.sub(cone([0, -0.7, -1.2], [0, -6.4, -1.15], 1.45, 0.75), 0.25);
  const tan = (p) => { const jag = 0.3 * Math.sin(p[1] * 3.7 + Math.abs(p[0]) * 2.4); return p[2] < (p[1] < -2.6 ? 0.1 : -0.35) + jag && p[1] < 2.2 + jag; };
  S.surface('head', f, { ...at, tris: 2500, crease: 0.65, error: 0.03, colour: 1.1, ao: 0.5, skin: headSkin,
    paint: (p, n, { cav, ridge }) => {
      const q = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; if (Math.hypot(dot(eyeAxes[0], q) / 1.5, dot(eyeAxes[1], q) / 1.5, dot(eyeAxes[2], q) / 0.6) < 1) return { m: 'ink', s: 0.1 };
      if (p[2] < -0.85 && n[2] < -0.35 && Math.abs(p[0]) < 2.5 && p[1] < 0.5) return { m: 'mouth', s: 0.4 + 0.2 * Math.sin(p[1] * 6) };
      if (p[1] < -7.6 && p[2] > -0.75) return { m: 'ink', s: 0.4 + 0.6 * ss(0.4, 1, n[2]) };
      const strands = 0.07 * Math.sin(p[0] * 6 + p[1] * 2.2); return tan(p) ? { m: 'tan', s: Math.max(0.25, 0.72 - 0.7 * cav + 0.15 * ridge + strands) } : { m: 'fur', s: Math.max(0.16, 0.54 + 0.24 * n[2] - 0.55 * cav + 0.3 * (ridge - 0.3) + strands) };
    } });
  const j = field([-4, -9, -4.6], [4, 3.2, -0.3], 0.16); j.add(cone([0, 0.6, -2.0], [0, -5.9, -2.05], 1.6, 0.72)); j.add(M(cone([2.2, 0.4, -1.6], [0.6, -6.5, -1.85], 0.8, 0.42)), 0.4); j.add(ell([0.75, 0.7, 0.6], [0, -6.7, -2.05]), 0.4); j.sub(rbox([4.6, 7.4, 1.0], [0, -3.6, -0.35], 0.1), 0.1); j.sub(cone([0, -0.4, -1.25], [0, -6.0, -1.45], 1.2, 0.5), 0.22);
  S.surface('jaw', j, { ...at, skin: () => [['jaw', 1]], tris: 560, crease: 0.6, ao: 0.4, paint: (p, n, { cav }) => (n[2] > 0.15 && Math.hypot(p[0] / 1.4, (p[1] + 3.0) / 3.7) < 1 ? { m: 'mouth', s: 0.35 } : { m: 'tan', s: 0.66 - 0.5 * cav + 0.12 * n[2] }) });
  S.sweep('tongue', { pts: [[0, 0, -1.6], [0, -2.6, -1.15], [0, -5.0, -1.3], [0, -6.2, -1.6]].map(H), seg: 7, sides: 8, up: HN([0, 0, 1]), whole: true, ao: 0.2, width: (t) => 0.92 * Math.sqrt(1 - 0.9 * t ** 3), thick: 0.28, paint: ({ side: x }) => ({ m: 'mouth', s: 0.66 + 0.28 * Math.abs(x) }), skin: () => [['jaw', 1]] });
  const teeth = (name, list, joint, n) => { const t = field([-3, -9, -3.6], [3, 0.2, 0.2], 0.09); for (const [a, b, r] of list) t.add(both(cone(a, b, r, 0.03))); S.surface(name, t, { ...at, skin: () => [[joint, 1]], tris: n, ao: 0.2, paint: () => ({ m: 'tooth', s: 1 }) }); };
  teeth('upper teeth', [[[0.75, -7.0, -0.95], [0.78, -7.15, -2.5], 0.3], [[0.28, -7.7, -0.85], [0.28, -7.8, -1.5], 0.16], [[1.25, -5.6, -1.0], [1.3, -5.65, -1.85], 0.23], [[1.65, -4.4, -1.0], [1.7, -4.4, -1.7], 0.22], [[2.0, -3.2, -1.05], [2.05, -3.2, -1.6], 0.22]], 'head', 330);
  teeth('lower teeth', [[[0.6, -6.6, -1.5], [0.64, -6.8, -0.25], 0.24], [[1.0, -5.3, -1.45], [1.04, -5.35, -0.8], 0.18], [[1.4, -4.0, -1.4], [1.45, -4.05, -0.85], 0.18]], 'jaw', 200);
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1; const e = field([0.2, -5.2, -0.8], [4.2, -1.0, 2.4], 0.08); e.add(ell([1.22, 0.5, 0.4], sub(EYE, mul(eyeAxes[1], -0.15)), eyeAxes));
    S.surface(`eye ${s}`, e, { place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 120, ao: 0, paint: (p) => { const q = sub(p, EYE); const a = dot(eyeAxes[0], q) + 0.18; const b = dot(eyeAxes[2], q); return Math.hypot(a / 0.13, b / 0.38) < 1 ? { m: 'ink', s: 0 } : { m: 'eye', s: 1 - 0.8 * Math.hypot(a / 1.0, b / 0.4) ** 2, glow: 0.85 }; } });
    [[[3.9, -0.4, -0.1], [1, 0.45, 0.05], 3.6, 'fur'], [[4.0, -0.6, -1.0], [1, 0.3, -0.4], 3.9, 'tan'], [[3.4, -0.8, -1.9], [0.8, 0.2, -0.9], 3.4, 'tan'], [[4.0, 1.2, 0.6], [0.9, 0.9, 0.1], 3.6, 'fur'], [[3.6, 2.0, -0.8], [0.7, 0.9, -0.6], 3.8, 'fur']].forEach(([p, d, L, m], i) => { const dd = HN([d[0] * k, d[1], d[2]]); clump(S, `cheek ${s}.${i}`, { root: H([p[0] * k, p[1], p[2]]), dir: dd, end: HN([d[0] * k * 0.6, d[1] + 0.7, d[2] - 0.3]), out: across([k * 0.4, -1, 0.25], dd), L, W: 0.85, seg: 5, base: 0.45, depth: 0.4, m, tone: (m === 'fur' ? -0.18 : -0.14) + jit(0.04), skin: headSkin }, R, 2); });
  }
  for (let i = 0; i < 8; i++) { const a = mix(-1.15, 1.15, i / 7); const n = [Math.sin(a), Math.cos(a), 0]; const dd = HN([n[0] * 0.5, n[1] * 0.75, -0.75]); clump(S, `nape ${i}`, { root: H([n[0] * 3.3, 0.9 + n[1] * 3.2, 1.8 - 1.1 * (i % 2)]), dir: dd, end: HN([n[0] * 0.3, 0.35, -1]), out: across(headPlace.n([n[0], n[1], 0.3]), dd), L: 4.4 + jit(0.5), W: 1.0, seg: 5, base: 0.4, m: 'fur', tone: -0.18 + jit(0.05), skin: headSkin }, R, 2); }
}

/** The ears: long cupped blades, red inside, their rims ragged. Each on its own joint. */
function ears(S, { R, jit }) {
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1; const root = [2.9 * k, 0.9, 2.4]; const tip = [9.0 * k, 1.7, 12.6]; const D = unit(sub(tip, root)); const B = basisOn(D, [k * 0.42, -1, 0]); const L = len(sub(tip, root)); const at = (t, x = 0, y = 0) => add(add(add(root, mul(D, L * t)), mul(B[0], x)), mul(B[1], y));
    const f = field([0, 1, 2].map((i) => Math.min(root[i], tip[i]) - 3.2), [0, 1, 2].map((i) => Math.max(root[i], tip[i]) + 3.2), 0.21);
    f.add(ell([3.0, 1.15, 4.9], at(0.4), B)); f.add(cone(at(0.5), at(0.98), 1.7, 0.12), 1.4); f.add(cone(at(0), at(0.25), 1.6, 2.0), 1.0); f.sub(ell([2.1, 1.0, 4.4], at(0.42, 0, 1.15), B), 0.25); f.sub(cone(at(0.6, 0, 1.0), at(0.9, 0, 0.55), 0.9, 0.1), 0.3);
    const skin = (p) => { const w = ss(0.02, 0.3, dot(sub(p, H(root)), headPlace.n(D)) / (L * HEAD.k)); return [['head', 1 - w], [`ear${s}`, w]]; };
    S.surface(`ear ${s}`, f, { place: headPlace, whole: true, tris: 560, crease: 0.8, ao: 0.4, colour: 1.0, skin, paint: (p, n, { cav }) => { const q = sub(p, at(0)); const t = dot(D, q) / L; const x = dot(B[0], q); const w = 2.3 * Math.sin(Math.PI * clamp(0.12 + 0.86 * t)) ** 0.7; return dot(B[1], n) > 0.1 && Math.abs(x) < w * 0.82 && dot(B[1], q) > -0.6 && t > 0.03 && t < 0.92 ? { m: 'inner', s: 0.72 - 0.5 * cav - 0.25 * Math.abs(x / w) + 0.16 * Math.sin(x * 5 + t * 6) } : { m: 'fur', s: 0.52 + 0.14 * n[2] - 0.3 * ss(0.85, 1, t) + 0.08 * Math.sin(t * 40) }; } });
    // tufts: out along both rims, and pale ones rooted low inside the cup
    for (let i = 0; i < 8; i++) { const t = mix(0.1, 0.8, (i >> 1) / 3) + (i % 2) * 0.05; const m = i % 2 ? 1 : -1; const w = 2.7 * Math.sin(Math.PI * clamp(0.16 + 0.82 * t)) ** 0.9; const d = headPlace.n(unit(add(mul(B[0], m * 0.5), D))); clump(S, `ear tuft ${s}.${i}`, { root: H(at(t, m * w * 0.66, -0.1)), dir: d, end: headPlace.n(unit(add(mul(B[0], m * 0.4), D))), out: across(headPlace.n(B[1]), d), L: 3.1 + jit(0.5), W: 0.7, seg: 4, base: 0.5, depth: 0.2, m: 'fur', tone: -0.2 + jit(0.05), skin }, R, 2); }
    for (let i = 0; i < 3; i++) { const d = headPlace.n(unit(add(mul(B[0], (i - 1) * 0.3), add(D, mul(B[1], 0.12))))); clump(S, `ear down ${s}.${i}`, { root: H(at(0.04 + 0.03 * i, (i - 1) * 0.9, 0.55)), dir: d, out: across(headPlace.n(B[1]), d), L: 3.8 - 0.4 * Math.abs(i - 1), W: 0.6, seg: 4, base: 0.5, depth: 0.2, m: 'tan', tone: -0.16, skin }, R, 2); }
  }
}

/** The fez: a stiff red drum, split by a black crack, a green star on its right. */
function fez(S) {
  const up = HN([-0.06, 0.05, 1]); const c = H([0, -0.5, 2.9]); const X = across([1, 0, 0], up); const Y = cross(up, X); const Ht = 5.6; const rad = (h) => mix(3.35, 2.7, h) + 0.08 * Math.sin(h * 9); const at = (a, h, o = 0) => { const n = add(mul(X, Math.sin(a)), mul(Y, -Math.cos(a))); return { p: add(add(c, mul(up, h * Ht)), mul(n, rad(h) + o)), n }; };
  const v = []; const T = []; const C = 26; const rows = [0, 0.05, 0.3, 0.6, 0.93, 1]; rows.forEach((h, j) => { for (let i = 0; i < C; i++) { const q = at((i / C) * Math.PI * 2, h, j === 0 || j === rows.length - 1 ? -0.12 : 0); v.push({ p: q.p, n: j === rows.length - 1 ? add(q.n, up) : q.n, m: 'fez', ao: 0.4, s: 0.6 + 0.14 * Math.sin((i / C) * Math.PI * 2 * 3 + 1) + (j < 2 ? -0.2 : 0.06 * j) + 0.05 * Math.sin(i * 2.4), skin: headSkin() }); if (j) { const b = (j - 1) * C + i; const b2 = (j - 1) * C + ((i + 1) % C); T.push(b, b2, b2 + C, b, b2 + C, b + C); } } });
  const o = v.length; for (let i = 0; i < C; i++) { const q = at((i / C) * Math.PI * 2, 1, -0.12); v.push({ p: q.p, n: up, m: 'fez', s: 0.86, ao: 0.3, skin: headSkin() }); } v.push({ p: add(c, mul(up, Ht + 0.12)), n: up, m: 'fez', s: 0.7, ao: 0.3, skin: headSkin() }); for (let i = 0; i < C; i++) T.push(o + i, o + ((i + 1) % C), o + C); pushMesh(S, 'fez', v, T, 0.4);
  for (const [name, a0, m, w] of [['front', 0.3, 'ink', 0.5], ['back', Math.PI - 0.1, 'ink', 0.5]]) { const h = [1.0, 0.84, 0.68, 0.52, 0.36, 0.2, 0.03].map((t, i) => at(a0 + (i % 2 ? 0.14 : -0.1), t, 0.02)); vein(S, `fez crack ${name}`, h, { m, w, glow: 0, skin: headSkin, flat: 0.14, tone: -0.4 }); }
  vein(S, 'fez crack top', [[0.3, 0.98], [0.5, 0.5], [2.6, 0.4], [Math.PI - 0.1, 0.98]].map(([a, r]) => ({ p: add(add(c, mul(up, Ht + 0.06)), add(mul(X, Math.sin(a) * 2.6 * r), mul(Y, -Math.cos(a) * 2.6 * r))), n: up })), { m: 'ink', w: 0.42, glow: 0, skin: headSkin, tone: -0.4 });
  for (const [name, a0] of [['front', -0.48], ['back', Math.PI + 0.55]]) for (let i = 0; i < 5; i++) { const pt = (j) => { const a = (j * 4 * Math.PI) / 5; return at(a0 + (Math.sin(a) * 1.15) / 3.1, 0.47 + (Math.cos(a) * 1.15) / Ht, 0.03); }; vein(S, `star ${name}.${i}`, [pt(i), at(a0 + (Math.sin((i * 4 * Math.PI) / 5) + Math.sin(((i + 1) * 4 * Math.PI) / 5)) * 0.575 / 3.1, 0.47 + ((Math.cos((i * 4 * Math.PI) / 5) + Math.cos(((i + 1) * 4 * Math.PI) / 5)) * 0.575) / Ht, 0.03), pt(i + 1)], { m: 'green', w: 0.24, glow: 0, skin: headSkin, seg: 3, flat: 0.1 }); }
}

/** The brush: one full body of hair, grooved along its length and stepped where it grows in tufts, with a few heavy locks laid over it. */
function tail(S, { R, jit }) {
  const step = (t) => { const x = t * 6.5; return x - Math.floor(x); };
  S.sweep('tail', {
    pts: TAIL, seg: 40, sides: 20, up: [0, -0.5, 1], width: (t) => tailR(t) * 1.06, ao: 0.4, skin: (p, { t }) => tailW(t),
    bump: (t, a) => 0.11 * Math.abs(Math.sin(a * 5.5 + 2.2 * Math.sin(t * 9))) - 0.03 + 0.05 * (step(t + 0.05 * Math.sin(a * 4)) - 0.5) * ss(0.02, 0.15, t) * ss(1, 0.85, t),
    paint: ({ t, a, n }) => { const g = Math.abs(Math.sin(a * 5.5 + 2.2 * Math.sin(t * 9))); return { m: 'fur', s: 0.3 + 0.34 * g + 0.12 * step(t + 0.05 * Math.sin(a * 4)) + 0.12 * n[2] }; },
  });
  const lay = (name, u, a, L, W, splay) => { const c = tailAt(u); const T = unit(sub(tailAt(Math.min(1, u + 0.02)), tailAt(u - 0.02))); const X = across([0, -0.5, 1], T); const Y = cross(T, X); const o = add(mul(X, Math.cos(a)), mul(Y, Math.sin(a))); const ahead = unit(sub(tailAt(Math.min(1, u + 0.22)), c)); const d = unit(add(T, mul(o, splay))); clump(S, name, { root: add(c, mul(o, tailR(u) * 0.86)), dir: d, end: unit(add(ahead, mul(o, splay * 0.5 + jit(0.1)))), out: across(o, d), L: L * (1 + jit(0.12)), W, T: 0.5, tip: mul(o, 0.3), seg: 5, base: 0.7, depth: 0.7, m: 'fur', tone: jit(0.04) - 0.3, skin: (p, { t }) => tailW(Math.min(1, u + 0.14 * t)) }, R, 3); };
  for (let i = 0; i < 9; i++) lay(`lock ${i}`, mix(0.16, 0.8, i / 8), i * 2.3 + jit(0.2), 8.4, 1.35, 0.13);
  for (let i = 0; i < 9; i++) lay(`plume ${i}`, mix(0.68, 0.92, (i % 3) / 2), i * 2.4, 7.4 - 1.2 * (i % 3), 1.4, 0.14);
}

/** A vine of old thorn wood: knotted, tapering to a hook, with thorns all round it. */
function vine(S, name, pts, r, skin, { R, jit }, thorns = 8) {
  const w = (t) => r * (0.55 + 0.45 * Math.sin(Math.PI * clamp(t * 0.9 + 0.1))) * (1 - 0.75 * ss(0.8, 1, t)) * (0.9 + 0.16 * Math.sin(t * 31));
  S.sweep(name, { pts, seg: Math.max(12, pts.length * 3), sides: 6, width: w, ao: 0.5, skin: (p, { t }) => skin(p, t), bump: (t, a) => 0.1 * Math.sin(a * 2 + t * 26), paint: ({ t, top, a }) => ({ m: 'vine', s: 0.5 + 0.22 * top + 0.12 * Math.sin(a * 2 + t * 26) }) });
  for (let i = 0; i < thorns; i++) { const t = (i + 0.5) / thorns * 0.94; const c = spline(pts, t); const T = unit(sub(spline(pts, Math.min(1, t + 0.02)), spline(pts, Math.max(0, t - 0.02)))); const n = across([jit(1), jit(1), jit(1) + 0.2], T); shard(S, `${name} thorn ${i}`, { at: add(c, mul(n, w(t) * 0.6)), dir: add(n, mul(T, 0.45)), out: T, L: 1.9 + jit(0.4), W: 0.4, n: 3, flat: 0.8, girdle: 0.1, neck: 0.5, m: 'vine', tone: 0.12, skin: () => skin(c, t) }, R); }
}
function vines(S, o) {
  const round = (P, rad, t0, t1, a0, turns, n, B0 = null) => Array.from({ length: n }, (_, i) => { const q = i / (n - 1); const t = mix(t0, t1, q); const c = P(t); const T = unit(sub(P(Math.min(1, t + 0.02)), P(Math.max(0, t - 0.02)))); const X = across(B0 ?? [0, -0.5, 1], T); const Y = cross(T, X); const a = a0 + q * turns * Math.PI * 2; return add(c, mul(add(mul(X, Math.cos(a)), mul(Y, Math.sin(a))), rad(t))); });
  vine(S, 'tail vine', round(tailAt, (t) => tailR(t) + 0.75, 0.12, 0.84, 1.2, 2.3, 17), 0.62, (p, t) => tailW(mix(0.12, 0.84, t)), o, 14);
  for (const s of ['L', 'R']) {
    const [e, w, k, a] = [J.elbow[s], J.wrist[s], J.knee[s], J.ankle[s]]; const m = s === 'L' ? 1 : -1;
    vine(S, `wrist vine ${s}`, round((t) => lerp3(e, w, t), () => 1.75, 0.55, 1.02, 0.5, 1.7 * m, 11), 0.42, () => [[`fore${s}`, 0.8], [`hand${s}`, 0.2]], o, 7);
    vine(S, `ankle vine ${s}`, round((t) => lerp3(k, a, t), (t) => 2.3 - 0.2 * t, 0.55, 1.12, 1.0, 1.6 * m, 11), 0.44, () => [[`shin${s}`, 0.85], [`foot${s}`, 0.15]], o, 7);
  }
  // the great one, climbing out of the skirt, over the left thigh and down to the ground
  vine(S, 'thigh vine', [[3.6, -5.0, 13.4], [6.4, -6.0, 12.6], [9.0, -4.8, 10.6], [9.8, -1.4, 8.4], [8.4, -0.4, 6.4], [5.8, -3.6, 5.6], [5.0, -5.6, 3.6], [6.0, -6.8, 1.6], [7.8, -7.2, 1.0]], 0.88, (p, t) => { const l = ss(0.0, 0.3, t); return [['body', 0.6 * (1 - l)], ['legL', 0.4 + 0.6 * l]]; }, o, 17);
  vine(S, 'back vine', [[4.4, 4.2, 24.4], [2.0, 6.9, 23.0], [-1.8, 7.0, 20.8], [-3.0, 6.4, 18.2], [-0.6, 6.0, 16.6], [2.4, 5.7, 15.4], [4.6, 4.4, 14.4]], 0.62, (p) => torsoW(p), o, 8);
}

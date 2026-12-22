// Blighthex (Poison / Bug, what Hexroach grows into): a hulking blight beetle that walks on its knuckles. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a hunched violet back of cobbled plates with thorns on every hem and light seeping through the cracks; swollen sour sacs in pairs on its
// shoulders and flanks, one more under the belly; a crown of thorns raked back off a wedge of a head, burning orange eyes under it, two great yellow fangs and small ones
// between; long feelers that arch over the back; huge thorny forearms with three yellow talons and a thumb, four thick legs on yellow claws. From behind: dark cobbles, violet seams.
// The stance is the game's: facing -Y, talons resting on the ground in front of it.
//
// Hexroach's own parts (sculpt/hexroach.mjs) grown up: the loaf, the hoops, the sacs, the feelers, the eyes.
import { DEG, across, add, cone, cross, ell, field, len, mix, mul, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, sideOf, skinBy } from './lib/kit.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';
import { eyesOn, horn, loafOf, mouthDisc } from './grubolt.mjs';
import { ball, limbPlate, plateLeg, strokeOn } from './ironcarab.mjs';
import { RAMPS as HEX, cobble, feeler, hoops, orangeEyes, sac, under } from './hexroach.mjs';

const RAMPS = {
  ...HEX,
  shell: [[0, '#080510'], [0.2, '#1c1130'], [0.4, '#36204e'], [0.58, '#54326e'], [0.76, '#7c5294'], [0.9, '#aa82bc'], [1, '#e0c4e8']],
  stone: [[0, '#08060c'], [0.2, '#1c1826'], [0.4, '#373042'], [0.58, '#534a60'], [0.76, '#766a84'], [0.9, '#a296ae'], [1, '#d8cede']],
  acid: [[0, '#1c2606'], [0.2, '#47540c'], [0.42, '#8c9410'], [0.62, '#ccc818'], [0.8, '#f4ea34'], [1, '#fffcbc']],
  talon: [[0, '#4a3606'], [0.25, '#8a6c0e'], [0.5, '#c4a31a'], [0.75, '#eed640'], [1, '#fffab0']],
};

export const LOAF = loafOf([[0, -9.6, 17.0], [0, -4.4, 19.0], [0, 3.6, 18.4], [0, 11.4, 15.8], [0, 18.0, 11.8], [0, 22.6, 8.6]], [8.6, 12.0, 13.4, 12.6, 9.2, 3.0], [8.4, 11.6, 12.8, 12.2, 8.6, 2.4]);
const HEAD = [[ell([6.0, 5.6, 4.8], [0, -15.6, 17.6]), 0], [ell([4.2, 4.0, 3.0], [0, -20.2, 14.6]), 2.0], [cone([1.2, -20.6, 18.4], [5.6, -16.4, 20.6], 1.0, 1.4), 0.9], [cone([-1.2, -20.6, 18.4], [-5.6, -16.4, 20.6], 1.0, 1.4), 0.9], [ell([2.2, 2.6, 1.8], [3.8, -17.6, 13.8]), 1.0], [ell([2.2, 2.6, 1.8], [-3.8, -17.6, 13.8]), 1.0]];
const face = skinOf(HEAD);
export const EYES = eyesOn(face, 4.0, 17.0, { flat: 0.3, tilt: 24, k: 0.02 });
export const MOUTH = eyeOn(face.front(0, 13.0, 0.05, -34), 1, 0, 0.6);
const leg = (h, k, a) => ({ L: { hip: h, knee: k, ankle: a }, R: Object.fromEntries(Object.entries({ hip: h, knee: k, ankle: a }).map(([n, p]) => [n, [-p[0], p[1], p[2]]])) });
export const LEGS = { 1: leg([9.4, -7.4, 15.0], [18.6, -11.4, 20.4], [20.6, -20.6, 9.0]), 2: leg([8.4, 1.0, 10.6], [15.8, -1.4, 13.4], [17.6, -4.6, 3.0]), 3: leg([8.6, 10.8, 10.6], [16.4, 13.8, 13.6], [20.8, 18.4, 3.0]) };
export const ANT = { L: [[2.6, -15.4, 21.6], [5.6, -18.6, 28.4], [8.4, -16.4, 35.4], [12.6, -9.0, 39.8], [18.4, -1.6, 40.0]], R: [[-2.6, -15.4, 21.6], [-7.6, -20.0, 26.4], [-12.6, -20.4, 32.0], [-14.8, -15.4, 37.0], [-12.4, -9.6, 38.6]] };
const SACS = [[7.6, 1.6, 27.0, 5.7], [9.4, 10.0, 22.6, 4.7], [6.8, 16.8, 18.0, 2.7], [10.8, -3.8, 23.4, 2.2], [12.4, 8.4, 13.6, 3.2]];
export const J = {
  head: [0, -10.6, 17.6], abdomen: [0, 3, 15], mand: { L: [2.9, -21.4, 13.0], R: [-2.9, -21.4, 13.0] }, jaw: [0, -20.4, 12.8], ant: Object.fromEntries(SIDES.map((s) => [s, [0, 0.307, 0.613].map((t) => spline(ANT[s], t))])),
  sac: Object.fromEntries(SIDES.map((s) => [s, [sideOf(s) * 7.6, 5.0, 19.0]])), belly: [0, 1, 11],
};

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(95);
  under(S, LOAF, { lo: [-15, -19, 4], hi: [15, 26, 34], low: 9, skin: skinBy([['root', ell([10, 9, 10], [0, -4, 17])], ['abdomen', ell([11, 9, 10], [0, 12, 14])]], 3), k: 0.92 });
  back(S, R); bags(S); head(S); limbs(S);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.003 });
}

/** The cobbled plates, thorns along their hems, and violet light in the cracks. */
function back(S, R) {
  const LIST = [[0.03, 0.27, 98, 'root'], [0.2, 0.42, 102, 'root'], [0.35, 0.57, 104, 'abdomen'], [0.5, 0.72, 104, 'abdomen'], [0.65, 0.86, 106, 'abdomen'], [0.79, 0.985, 118, 'abdomen']]; const B = 7;
  hoops(S, LOAF, LIST, { R, blocks: B, rows: 2, nu: 28, nv: 8, peak: 0.03, lift: 0.1, flare: (g) => 0.12 * ss(0.76, 1, g), drips: 5, hemW: 0.3, th: 0.8, paint: ({ g, v, n, k, edge }) => {
    const { q, h } = cobble(g, v, k, B, 2); const f = ss(0.1, 0.5, (k + v) / 6 + 0.12 * h);   // violet over the shoulders, stone behind
    return { m: f > 0.42 ? 'stone' : 'shell', s: (edge ? 0.56 : 0.44) + 0.16 * n[2] + 0.08 * h - 0.34 * (1 - q) - 0.3 * ss(0.3, 0.04, v) + 0.1 * ss(0.5, 0.75, v) * q };
  } });
  LIST.forEach(([t0, t1, a, j], k) => {
    if (k > 4) return; const N = [6, 6, 5, 5, 4][k];
    for (let i = 0; i < N; i++) {
      const g = ((i + 0.5) / N) * 2 - 1 + (R() - 0.5) * 0.12; const p = LOAF.round(t1 - 0.02, g * a * DEG, 1.1); const [, d, z] = LOAF.frame(t1); const out = unit(sub(p, LOAF.at(t1))); const way = unit(add(mul(out, 0.75), add(mul(d, 0.8), mul(z, 0.2)))); const L = (2.6 + 1.5 * R()) * (k === 0 ? 1.25 : 1) * (Math.abs(g) > 0.75 ? 1.25 : 1); if (SACS.some(([x, y, z, r]) => len(sub([Math.abs(p[0]), p[1], p[2]], [x, y, z])) < r + 0.9)) continue;
      horn(S, `thorn ${k}.${i}`, { pts: [add(p, mul(out, -0.8)), add(p, add(mul(way, L * 0.45), mul(out, 0.3))), add(p, mul(way, L))], R: 0.95, flat: 0.75, up: out, seg: 5, sides: 6, m: k > 2 ? 'stone' : 'shell', col: (t) => 0.36 + 0.42 * t, skin: () => [[j, 1]] });
    }
    // cracks with light in them, on the shoulders and flanks
    if (k < 3) for (const o of [1, -1]) { const at = (u, v) => LOAF.round(mix(t0, t1, v), (u * 2 - 1) * a * DEG, 1.045 + 0.1 * v ** 1.2); const u0 = 0.5 + o * (0.2 + 0.1 * R()); const z = [0, 0.03, -0.02, 0.035, 0.01]; strokeOn(S, `crack ${k}.${o}`, at, z.map((x, i) => [u0 + o * (x + i * 0.022), mix(0.86, 0.34, i / 4)]), (t) => 0.3 * (1 - t) + 0.08, { m: 'violet', s: 0.72, glow: 0.35, out: (p) => sub(p, LOAF.at((t0 + t1) / 2)), skin: () => [[j, 1]], seg: 8, lift: 0.25 }); }
  });
}

/** The sacs: sour yellow, mottled green round the rim, one bright light each; the great one under the belly half hidden. */
function bags(S) {
  const acid = (d, l) => { const sp = Math.sin(d[0] * 17 + 2) * Math.sin(d[1] * 15) * Math.sin(d[2] * 19 + 1); const low = ss(0.45, -0.5, l); return { m: low + 0.5 * sp > 0.72 ? 'green' : 'acid', s: low + 0.5 * sp > 0.72 ? 0.3 + 0.4 * (l + 0.6) : 0.62 + 0.24 * l + 0.3 * ss(0.92, 0.98, l) - 0.12 * low, glow: 0.05 + 0.1 * ss(0.5, 1, l) }; };
  for (const s of SIDES) SACS.forEach(([x, y, z, r], i) => sac(S, `sac ${s}.${i}`, [sideOf(s) * x, y, z], r, { acid, skin: () => [[`sac${s}`, 1]], n: r > 4 ? 16 : 10, rows: r > 4 ? 11 : 7 }));
  ball(S, 'belly', [0, 2.6, 10.2], [8.2, 8.6, 5.6], { m: 'acid', n: 18, rows: 11, skin: () => [['belly', 1]], ao: 0.5, col: (d) => { const r = Math.abs(Math.sin(d[1] * 5.4)); return r < 0.3 || Math.abs(d[0]) > 0.8 ? { m: 'shell', s: 0.36 } : { m: 'acid', s: 0.32 + 0.24 * r - 0.1 * d[2] }; } });
}

function head(S) {
  const sk = () => [['head', 1]]; const f = field([-8.4, -25.6, 10], [8.4, -9, 24.4], 0.18); for (const [q, k] of HEAD) f.add(q, k);
  for (const s of SIDES) f.add(ell([2.3, 0.7, 1.5], add(EYES[s].at, mul(EYES[s].axes[1], 0.5)), EYES[s].axes), 0.4);
  f.warp(f.lo, f.hi, (x, y, z) => -0.26 * Math.exp(-((x / 0.3) ** 2)) * ss(15, 18, z) + 0.1 * Math.sin(x * 2.6 + z) * Math.sin(y * 2.2 + z * 1.4) * ss(-20, -16, y));
  S.surface('head', f, { tris: 2100, crease: 0.7, ao: 0.45, error: 0.02, whole: true, skin: sk, paint: (p, n, { cav, ridge }) => ({ m: 'shell', s: 0.5 - 0.8 * cav + 0.2 * n[2] + 0.26 * (ridge - 0.3) + 0.08 * ss(0.5, 1, -n[1]) - 0.2 * ss(15, 11.6, p[2]) }) });
  orangeEyes(S, f, EYES, [2.35, 1.55], (x) => 0.72 - 0.26 * x);
  mouthDisc(S, MOUTH, [2.3, 1.4]);
  // the crown of thorns, raked back
  for (const [i, [x, y, z, dx, dy, dz, L, r]] of [[0, -17.6, 21.2, 0, 0.75, 0.85, 7.4, 1.35], [2.6, -16.8, 21.4, 0.3, 0.8, 0.8, 7.8, 1.3], [5.0, -15.8, 20.6, 0.65, 0.8, 0.6, 7.2, 1.25], [6.0, -15.0, 18.0, 0.95, 0.75, 0.25, 6.0, 1.2], [5.6, -15.4, 15.2, 0.95, 0.6, -0.15, 4.6, 1.05]].entries()) for (const o of x ? [1, -1] : [1]) { const d = unit([o * dx, dy, dz]); const p = [o * x, y, z]; horn(S, `crown ${i}.${o}`, { pts: [add(p, mul(d, -1.2)), add(p, mul(d, L * 0.4)), add(p, add(mul(d, L * 0.8), [0, 0, -0.3])), add(p, add(mul(d, L), [0, 0.3, -0.9]))], R: (t) => r * (1 - t ** 1.7) + 0.02, flat: 0.7, up: [0, -0.4, 1], seg: 8, sides: 7, m: 'shell', col: (t, _, top) => 0.4 + 0.18 * top + 0.32 * t, skin: sk }); }
  // two great fangs and the small ones between
  for (const s of SIDES) { const o = sideOf(s); const [x, y, z] = J.mand[s]; horn(S, `fang ${s}`, { pts: [[x, y + 1.6, z + 1.0], [x + o * 1.2, y - 0.4, z + 0.2], [x + o * 1.5, y - 2.0, z - 2.0], [x + o * 0.6, y - 2.6, z - 4.6], [x - o * 0.9, y - 2.2, z - 6.6]], R: (t) => 1.35 * (0.8 + 0.2 * ss(0, 0.3, t)) * (1 - ss(0.3, 1, t) ** 1.4 * 0.97), up: [o, -0.4, 0.3], seg: 14, sides: 8, m: 'talon', col: (t, x1, top) => 0.48 + 0.18 * top + 0.24 * t, skin: () => [[`mand${s}`, 1]] }); }
  for (const x of [-1.5, -0.55, 0.55, 1.5]) horn(S, `tooth ${x}`, { pts: [[x, -22.0, 12.6], [x, -22.7, 11.6], [x * 1.05, -22.5, 10.2]], R: 0.5, seg: 4, sides: 6, m: 'talon', col: (t) => 0.5 + 0.35 * t, skin: () => [['jaw', 1]] });
  for (const s of SIDES) feeler(S, `feeler ${s}`, ANT[s], { joint: `ant${s}`, R: 1.0, m: 'shell', tip: 'violet' });
}

/** Rough armour on every limb: a few great plates of different size, ragged at the hem, over a dark arm; thorns at the shoulder and the elbow, yellow spines down the forearm. */
function limbs(S) {
  const under1 = (t, x, top) => 0.26 + 0.14 * top; const col = ({ g, v, n, edge }) => (edge ? 0.84 : 0.42 + 0.14 * n[2] + 0.2 * ss(0.24, 0.05, Math.abs(g)) - 0.28 * ss(0.32, 0.04, v) + 0.1 * Math.sin(g * 11 + v * 5) * Math.sin(v * 7 + g * 4) + 0.1 * ss(0.6, 0.95, v) - 0.14 * ss(0.6, 1, Math.abs(g)));
  const at = (a, b, t) => add(mul(a, 1 - t), mul(b, t)); const thorn = (nm, p, d, L, w, j, m = 'shell') => horn(S, nm, { pts: [add(p, mul(d, -0.25 * L)), add(p, mul(d, 0.45 * L)), add(add(p, mul(d, L)), [0, 0, -0.1 * L])], R: w, flat: 0.75, up: [0, 0, 1], seg: 5, sides: 6, m, col: (t, _, top) => (m === 'talon' ? 0.4 : 0.38) + 0.12 * top + 0.4 * t, skin: () => [[j, 1]] });
  for (const [i, big] of [[1, true], [2, false], [3, false]]) for (const s of SIDES) {
    const o = sideOf(s); const n = `${i}${s}`; const L = LEGS[i][s]; const { hip, knee, ankle } = L; const k = big ? 1.18 : 0.92; const way = unit([ankle[0] - hip[0], ankle[1] - hip[1], 0]); const up1 = [way[0] * 0.5, way[1] * 0.5, 1]; const up2 = unit(add(way, [0, 0, 0.5])); const bend = big ? 0.8 : 0.6; const q = i * 3 + (s === 'L' ? 0 : 1);
    plateLeg(S, n, L, { m: 'shell', joint: 'shell', claw: 'talon', thigh: [[0, 2.0 * k], [0.3, 2.5 * k], [0.75, 2.3 * k], [1, 1.8 * k]], shin: [[0, 1.8 * k], [0.2, 2.4 * k], [0.7, 2.2 * k], [1, 2.0 * k]], col: under1, jr: 2.1 * k, footR: big ? 2.9 : 2.2, sole: 0.9, toes: big ? [] : [[-38, 5.2, 1.15], [-4, 5.8, 1.2], [32, 5.2, 1.15], [176, 3.2, 0.9]], bend, clawS: 0.5, sides: 8, seg: [5, 6] });
    const P = (nm, x) => limbPlate(S, `${nm} ${n}`, { m: 'shell', col, side: { m: 'shell', s: 0.4 }, rough: 0.07, th: 0.8, close: 0.3, nu: big ? 12 : 10, ...x }); const thigh = { a: hip, b: knee, up: up1, bow: bend * 0.5, skin: [[`leg${n}`, 1]] }; const shin = { a: knee, b: ankle, up: up2, bow: bend, skin: [[`shin${n}`, 1]] };
    // the long one below first, the great one over it: no two alike
    P('thigh low', { ...thigh, t0: 0.42, t1: 1.0, arc: 112, r: (t) => k * (2.7 - 0.3 * t), jag: 1.8, teeth: 3, seed: q, flare: 0.05, turn: o * 14 }); P('thigh top', { ...thigh, t0: 0.02, t1: 0.6, arc: 104, r: (t) => k * (3.0 + 0.3 * t), jag: 2.4, teeth: 4, seed: q + 3, flare: 0.06, keel: 0.22, turn: o * -10 });
    P('shin low', { ...shin, t0: 0.5, t1: 1.0, arc: 132, r: (t) => k * (2.7 - 0.2 * t), jag: 1.5, teeth: 5, seed: q + 5, flare: 0.04, turn: o * -12 }); if (big) P('shin mid', { ...shin, t0: 0.3, t1: 0.72, arc: 96, r: (t) => k * (3.2 - 0.5 * t), jag: 2.2, teeth: 3, seed: q + 8, flare: 0.06, keel: 0.22, turn: o * 26 }); P('shin top', { ...shin, t0: -0.06, t1: big ? 0.44 : 0.58, arc: 120, r: (t) => k * (2.9 + 0.7 * t), jag: 2.6, teeth: 4, seed: q + 6, flare: 0.05, keel: 0.24, turn: o * 4 });
    // knobs of horn on the great plates
    for (const [j, [seg, t, a, rr]] of [[thigh, 0.28, -46, 0.8], [thigh, 0.36, 34, 0.62], [shin, 0.14, 52, 0.75], [shin, 0.3, -40, 0.6], [shin, 0.56, 18, 0.55]].slice(big ? 0 : 1, big ? 5 : 3).entries()) { const dd = unit(sub(seg.b, seg.a)); const x = across(seg.up, dd); const y = cross(dd, x); const c = Math.cos((o * a * Math.PI) / 180); const e = Math.sin((o * a * Math.PI) / 180); const p = add(add(at(seg.a, seg.b, t), mul(x, 4 * seg.bow * t * (1 - t) * 0.8)), add(mul(x, c * k * 3.15), mul(y, e * k * 3.15))); ball(S, `knob ${n}.${j}`, p, [rr * 1.5 * k, rr * 1.5 * k, rr * 1.1 * k], { m: 'shell', s: 0.52, n: 7, rows: 5, skin: () => seg.skin }); }
    // thorns off the shoulder and back off the elbow, spines down the outside of the forearm
    const bk = unit([way[0] * 0.35 + o * 0.25, 0.7, 0.75]); const outw = [o, 0.1, 0]; thorn(`elbow ${n}`, add(knee, mul(bk, 1.7 * k)), bk, (big ? 5.4 : 3.6), 1.05 * k, `leg${n}`); thorn(`elbow low ${n}`, add(at(knee, ankle, 0.16), mul(unit(add(bk, [0, 0, -0.6])), 2.3 * k)), unit(add(bk, [0, 0, -0.5])), big ? 4.2 : 3.0, 0.9 * k, `shin${n}`);
    if (big) {
      for (const [j, [t, dx, dz, l]] of [[0.24, 0.35, 1, 4.6], [0.46, 0.75, 0.8, 3.8], [0.3, -0.35, 0.9, 3.4]].entries()) { const d = unit([o * dx, 0.55, dz]); thorn(`shoulder ${n}.${j}`, add(at(hip, knee, t), mul(d, 2.9)), d, l, 1.0, `leg${n}`); }
      for (const [j, t] of [0.24, 0.42, 0.6, 0.77].entries()) { const d = unit(add(mul(outw, 0.75), [0, 0.6, 0.12])); thorn(`spine ${n}.${j}`, add(at(knee, ankle, t), add(mul(way, 0.7), mul(d, 2.9))), unit(add(d, [0, 0, -0.35])), 3.4 - 0.35 * j, 0.72, `shin${n}`, 'talon'); }
    }
  }
  for (const s of SIDES) {
    const o = sideOf(s); const n = `1${s}`; const L = LEGS[1][s]; const C = () => [[`foot${n}`, 1]]; const [x, y, z] = L.ankle;
    // knuckles, then three talons and a thumb
    for (const [i, [dx, dy, l, r]] of [[1.9, -0.8, 1.0, 1.25], [0.0, -1.9, 1.08, 1.35], [-1.9, -1.2, 0.98, 1.25]].entries()) { const a = [x + o * dx, y + dy, z - 0.4]; horn(S, `talon ${s}.${i}`, { pts: [add(a, [0, 1.0, 1.2]), add(a, [o * dx * 0.16, -1.9 * l, 0.2]), add(a, [o * dx * 0.24, -3.4 * l, -2.6 * l]), add(a, [o * dx * 0.12, -3.6 * l, -5.8 * l]), add(a, [o * dx * -0.1, -2.7 * l, -8.2 * l])], R: (t) => r * (0.8 + 0.2 * ss(0, 0.25, t)) * (1 - ss(0.3, 1, t) ** 1.35 * 0.97), flat: 0.85, up: [o * 0.3, -1, 0.3], seg: 14, sides: 8, m: 'talon', col: (t, x1, top) => 0.44 + 0.22 * top + 0.14 * t - 0.3 * ss(0.12, 0.02, t), skin: C }); }
    horn(S, `thumb ${s}`, { pts: [[x - o * 2.0, y + 0.6, z - 0.2], [x - o * 3.6, y + 0.2, z - 1.8], [x - o * 3.8, y - 0.6, z - 4.2], [x - o * 2.8, y - 1.4, z - 6.0]], R: 1.1, seg: 9, sides: 7, m: 'talon', col: (t, x1, top) => 0.42 + 0.2 * top + 0.2 * t, skin: C });
  }

}


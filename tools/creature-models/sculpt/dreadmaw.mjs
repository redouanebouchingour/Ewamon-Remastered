// Dreadmaw (Water / Dark, Gnashfin grown up): the pirate of the reef. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: the same shark, taller and heavier, coal-black over deep blue: a long pointed snout, a narrow slanted eye with a violet iris and a scar
// through the brow over its left one, the grin with its two rows of interlocking fangs, blue on the lips and the chin; a tall dorsal fin torn in two peaks and
// a flat fin on each side of the head; a purple bandana, one torn point on the breast with a cream shark's tooth on it, a bigger one down the back, knotted at
// the nape on its left with two torn blue ends; flipper arms that hang, their lower half blue in jagged points; a blue belly, stout black legs with three
// cream claws; the tail raised on its left, blue underneath, a rusty chain wound round it and an anchor hanging from the end.
// The stance is the game's: facing -Y on both feet.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { along, eyeFront, finOf, grinOf, inlay, lashes, outline } from './gnashfin.mjs';
import { SIDES, decal, sideOf, skinBy } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { sm } from './lib/skin.mjs';

const RAMPS = {
  coal: [[0, '#09080c'], [0.25, '#1d1b21'], [0.5, '#36323a'], [0.75, '#544e56'], [1, '#8a848a']],
  blue: [[0, '#121830'], [0.25, '#25304e'], [0.5, '#3e4f7c'], [0.75, '#5c709c'], [1, '#94a6cc']],
  cloth: [[0, '#1e1028'], [0.25, '#3c264e'], [0.5, '#5c4074'], [0.75, '#7c5e96'], [1, '#aa90c0']],
  tooth: [[0, '#8c7048'], [0.4, '#e0c590'], [0.75, '#ffecbe'], [1, '#fff8dc']],
  rust: [[0, '#3a120a'], [0.3, '#7b3420'], [0.55, '#b95a36'], [0.8, '#dc7c4c'], [1, '#ffb484']],
  ink: [[0, '#040306'], [0.5, '#0e0c14'], [1, '#2a2634']],
  eye: [[0, '#4a0a5c'], [0.4, '#8c1c9c'], [0.75, '#d04cd4'], [1, '#ffa8f4']],
  mouth: [[0, '#2c040c'], [0.4, '#681220'], [0.75, '#b4303c'], [1, '#f07468']],
  scar: [[0, '#6c4a40'], [0.5, '#b89080'], [1, '#e8c8b4']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
export const TAIL = [[0, 6.4, 8.4], [2.6, 12.0, 7.4], [6.4, 15.4, 9.6], [8.8, 16.6, 13.4]]; const TAIL_R = [5.0, 3.5, 2.4, 1.8];
export const J = {
  body: [0, 1.0, 8.0], chest: [0, 0.8, 13.0], head: [0, 0.8, 18.0], jaw: [0, -1.2, 22.0],
  hip: lr([4.8, 0.6, 7.8]), knee: lr([5.7, -0.7, 4.9], 0.25), ankle: lr([5.9, 0, 2.3], 0.5),
  shoulder: lr([8.0, 0.4, 15.8]), elbow: lr([11.4, -1.0, 11.4]), wrist: lr([12.6, -2.6, 6.8]),
  dorsal: [0, 3.0, 30.0], ear: lr([8.0, 2.2, 27.0]), tail: TAIL.slice(0, 3), fan: TAIL[3], anchor: [14.6, 16.0, 12.6], knot: [4.6, 8.4, 17.6],
};

const mk = () => field([-13.6, -18.4, 1.4], [13.6, 20, 32.6], 0.25);
const T0 = mk();   // the trunk alone: what the bandana is cut from
T0.add(ell([9.4, 7.8, 8.4], [0, 1.0, 10.8])); T0.add(ell([8.6, 6.8, 4.8], [0, 1.0, 15.8]), 2.4); T0.add(cone([0, 0.8, 16], [0, 0.4, 21], 6.6, 6.2), 1.5);
const F = mk(); F.v.set(T0.v);
F.add(ell([9.0, 9.4, 7.2], [0, 0, 23.6]), 0.8); F.add(cone([0, -5.0, 24.2], [0, -14.8, 24.6], 6.1, 1.9), 3.6); F.add(ell([8.4, 9.2, 5.2], [0, -2.6, 19.2]), 2.4);
for (let i = 0; i < 9; i++) F.add(cone(spline(TAIL, i / 9), spline(TAIL, (i + 1) / 9), spline1(TAIL_R, i / 9), spline1(TAIL_R, (i + 1) / 9)), i ? 0.4 : 2.0);
for (const s of SIDES) { F.add(cone(J.hip[s], J.knee[s], 3.9, 3.4), 0.9); F.add(cone(J.knee[s], add(J.ankle[s], [0, 0.1, 0]), 3.3, 3.1), 0.8); }
const MW = 71; const lipTop = (a) => 20.6 + 4.6 * (Math.abs(a) / MW) ** 2.2; const lipLow = (a) => 16.4 + 8.9 * (Math.abs(a) / MW) ** 2.4;
const G = grinOf(F, { c: [0, -1], top: lipTop, low: lipLow, A: MW, deep: 2.3, chin: 4.6 });
const ER = [2.9, 2.3];
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFront(F, sideOf(s) * 5.3, 25.9, { sink: 0.12, side: 0.85, flat: 0.35, tilt: 17 })]));
J.eye = { L: EYES.L.at, R: EYES.R.at };
for (const s of SIDES) { const E = EYES[s]; const o = sideOf(s); F.add(ell([2.8, 0.5, 2.15], E.at, E.axes), 0.45); F.add(cone(add(E.at, add(mul(E.axes[0], -2.6 * o), mul(E.axes[2], 0.9))), add(E.at, add(mul(E.axes[0], 2.2 * o), mul(E.axes[2], 2.0))), 0.6, 0.3), 1.3); }   // the ball under the lid, a brow over it
G.carve();

// ---- weights -----------------------------------------------------------------------------------------------------------

const TAILS = [['tail1', cone(TAIL[0], TAIL[1], 4.4, 3.4)], ['tail2', cone(TAIL[1], TAIL[2], 3.4, 2.4)], ['tail3', cone(TAIL[2], TAIL[3], 2.4, 1.8)]];
const trunk = skinBy([
  ['head', ell([8.8, 9.4, 7.0], [0, -0.8, 23.4])], ['chest', ell([8.8, 7.0, 4.6], [0, 1.0, 15.2])], ['body', ell([9.2, 7.6, 5.2], [0, 1.0, 8.6])], ...TAILS,
  ...SIDES.flatMap((s) => [[`leg${s}`, cone(add(J.hip[s], [0, 0, -1.6]), J.knee[s], 3.4, 3.3)], [`shin${s}`, cone(J.knee[s], add(J.ankle[s], [0, 0, 1.2]), 3.2, 3.0)], [`foot${s}`, ell([3, 3.4, 1.8], add(J.ankle[s], [0, -0.4, -1.0]))]]),
], 2.0);
const bodyW = (p) => { const j = p[2] > 12.4 && p[1] < 3 ? G.jaw(p) : 0; const w = trunk(p); if (j <= 0) return w; const sum = w.reduce((a, x) => a + x[1], 0); return [['jaw', j], ...w.map(([n, k]) => [n, (k / sum) * (1 - j)])]; };
const clothW = (p) => { const k = ss(18.4, 20.4, p[2]); const b = ss(12.4, 8.4, p[2]); return [['head', 0.5 * k], ['chest', (1 - 0.5 * k) * (1 - 0.7 * b)], ['body', 0.7 * b]]; };
const tailW = skinBy(TAILS, 1.6);
const one = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); face(S); fins(S); bandana(S); chainAndAnchor(S); for (const s of SIDES) { arm(S, s); foot(S, s); }
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

const smax = (a, b, k) => -sm(-a, -b, k);
const jag = (x, n = 1, r = 0.34) => { const q = (((x * n) % 1) + 1) % 1; const i = Math.floor(x * n); const h = 0.7 + 0.3 * Math.sin(i * 12.9 + 1); return h * (q < r ? q / r : (1 - q) / (1 - r)); };   // a torn edge: uneven teeth, 0 where two meet
const belowTail = (p) => { let b = 9; let u = 0; for (let i = 0; i < 12; i++) { const [a, q] = [spline(TAIL, i / 12), spline(TAIL, (i + 1) / 12)]; const v = sub(q, a); const t = clamp(dot(sub(p, a), v) / dot(v, v)); const d = Math.hypot(...sub(p, add(a, mul(v, t)))); if (d < b) { b = d; u = (i + t) / 12; } } return [u, (p[2] - spline(TAIL, u)[2]) / spline1(TAIL_R, u)]; };
function mask(p) {
  const a = Math.abs(G.az(p)); let e = 9;
  if (p[1] < 3 && p[2] > 12) { const up = along([[0, 23.0], [20, 22.7], [34, 22.6], [46, 22.4], [60, 23.0]], a); const down = along([[0, 10], [40, 12], [54, 18.0], [68, 21.8]], a); e = smax(smax(p[2] - up, down - p[2], 0.6), (a - 66) * 0.16, 1.4); if (p[2] > 18.5 && a > 40) e = Math.max(e, p[2] - lipLow(Math.min(MW, a)) + 0.1); }
  if (p[2] < 14 && p[1] < 2) e = Math.min(e, Math.max((Math.abs(p[0]) - 6.4 * Math.sqrt(Math.max(0, 1 - ((p[2] - 10) / 6.8) ** 2))) * 0.85, p[2] - 15));
  if (p[1] > 4 && p[2] < 15) { const [u, k] = belowTail(p); if (u > 0.02) e = Math.min(e, Math.max((k + 0.42 - 0.75 * jag(u * 5.5, 1, 0.6)) * 2.4, (0.05 - u) * 14, (u - 0.93) * 12)); }
  return Math.max(e, G.F0.at(...p) < -0.5 ? 0.6 : -9, p[2] > 14 ? -(G.slit(p) + 0.1) : -9);
}
function body(S) {
  S.surface('body', F, {
    tris: 5400, crease: 1.1, ao: 0.4, error: 0.02, colour: 1.5, whole: true, skin: bodyW,
    paint: (p, n, { cav, ridge }) => { const q = p[2] > 14 && p[1] < 2 ? G.inside(p) : null; if (q) return q; if (mask(p) < -1) return { m: 'blue', s: 0.5 }; return { m: 'coal', s: 0.46 + 0.24 * n[2] - 0.6 * cav + 0.2 * (ridge - 0.25) }; },
  });
  inlay(S, 'blue', F, [-11, -17.4, 2.2], [13, 19.6, 25], mask, { h: 0.22, tris: 3400, skin: bodyW, crease: 1.0, paint: (p, n, { cav }) => ({ m: 'blue', s: 0.52 + 0.24 * n[2] - 0.5 * cav }) });
}

function face(S) {
  const R = [[-60, 6.0, 2.7], [-45, 7.4, 3.4], [-29, 8.0, 3.8], [-12, 8.6, 4.1], [6, 8.8, 4.2], [23.5, 8.4, 3.9], [40, 7.8, 3.5], [55, 6.8, 2.9], [66.5, 4.4, 1.8]]; const L = [[-52, 7.2, 2.9], [-37, 7.6, 3.5], [-20.5, 8.4, 3.9], [-3, 8.8, 4.1], [14.8, 8.6, 4.0], [32, 8.0, 3.7], [47.5, 7.2, 3.1], [61, 5.0, 2.2]];
  G.teeth(S, 'fang', R.map((q) => [...q, 1]), { skin: bodyW }); G.teeth(S, 'lower fang', L.map((q) => [...q, 0]), { skin: bodyW });
  const t = field([-5, -13.4, 14.6], [5, -1.6, 19], 0.26); t.add(ell([3.2, 4.0, 0.9], [0, -6.0, 15.8])); S.surface('tongue', t, { tris: 150, whole: true, ao: 0.1, skin: one('jaw'), paint: (p, n) => ({ m: 'mouth', s: 0.7 + 0.2 * n[2] }) });
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const lid = (x) => 0.55 + 0.42 * x;
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.8, k: 0.88, lid, joint: `eye${s}`, layers: [
      { at: [0, 0], r: ER, m: 'tooth', s: (x, z) => 0.92 - 0.4 * ss(lid(x * o) - 0.9, lid(x * o), z), glow: 0.06 }, { at: [-0.7 * o, -0.35], r: [1.3, 1.45], m: 'ink', s: 0.1, rings: 3 }, { at: [-0.7 * o, -0.4], r: [1.08, 1.24], m: 'eye', s: (x, z) => 0.3 + 0.5 * ss(0.3, -1.4, z), glow: 0.28, rings: 3 },
      { at: [-0.68 * o, -0.4], r: [0.26, 0.86], m: 'ink', s: 0.03 }, { at: [-1.1 * o, -0.02], r: [0.28, 0.36], m: 'tooth', s: 1, glow: 0.35 },
    ] });
    lashes(S, F, E, s, ER, { w: 0.42, m: 'scar', low: -0.1 });
  }
  const slash = (name, pts, w, m = 'scar', s = 0.55) => decal(S, name, F, { pts, w: (t) => w * Math.sin(Math.PI * clamp(0.06 + 0.88 * t)) ** 0.7 + 0.02, seg: 10, m, s, lift: 0.1, ao: 0, skin: bodyW });
  slash('scar', [[25, 26.6], [31, 27.6], [38, 28.6], [46, 29.9]].map(([a, z]) => G.at(a, z).p), 0.3);
  for (const o of [1, -1]) slash(`nostril ${o}`, [[7, 25.4], [9.5, 25.6], [12, 25.4]].map(([a, z]) => G.at(a * o, z).p), 0.16, 'ink', 0.1);
}

// ---- fins --------------------------------------------------------------------------------------------------------------

const DORSAL = outline([[[-6.2, -3.4], [-4.4, 1.6], [-2.6, 5.2]], [[-2.6, 5.2], [-2.0, 3.6], [-1.2, 3.0]], [[-1.2, 3.0], [-0.6, 5.4], [-1.0, 6.2]], [[-1.0, 6.2], [2.4, 8.8], [5.8, 10.6]], [[5.8, 10.6], [5.2, 8.2], [4.4, 7.0]], [[4.4, 7.0], [5.6, 6.6], [5.0, 5.4]], [[5.0, 5.4], [4.4, 4.4], [6.0, 3.8]], [[6.0, 3.8], [5.6, 0.8], [6.6, -3.6]], [[6.6, -3.6], [-6.2, -3.4]]]);
const CAUDAL = outline([[[-1.4, -2.0], [0.6, -4.6], [3.0, -6.4]], [[3.0, -6.4], [2.8, -4.2], [2.4, -2.4]], [[2.4, -2.4], [3.6, -1.6], [2.8, -0.6]], [[2.8, -0.6], [4.2, 0.6], [5.0, 2.4]], [[5.0, 2.4], [4.4, 3.4], [6.0, 4.0]], [[6.0, 4.0], [6.6, 6.6], [8.2, 10.4]], [[8.2, 10.4], [3.4, 8.2], [0.2, 4.6], [-1.6, 1.4]], [[-1.6, 1.4], [-1.4, -2.0]]]);
const EAR = outline([[[-1.4, 2.0], [2.4, 1.6], [6.8, 1.9]], [[6.8, 1.9], [4.8, 0.0], [3.4, -1.0]], [[3.4, -1.0], [1.4, -2.4], [-1.4, -2.8]], [[-1.4, -2.8], [-1.4, 2.0]]]);
const ARM = outline([[[-1.6, 3.0], [3.0, 3.5], [7.4, 2.8], [11.2, 0.8], [13.4, -1.4]], [[13.4, -1.4], [11.8, -1.0], [10.8, -0.8]], [[10.8, -0.8], [11.4, -2.6], [11.0, -4.0]], [[11.0, -4.0], [9.6, -2.8], [8.6, -2.4]], [[8.6, -2.4], [8.4, -3.8], [7.6, -4.6]], [[7.6, -4.6], [6.0, -3.6], [2.0, -3.4], [-1.6, -2.8]], [[-1.6, -2.8], [-1.6, 3.0]]]);
const CUFF = outline([[[5.0, 3.3], [7.4, 2.95], [11.2, 0.95], [13.6, -1.4]], [[13.6, -1.4], [11.8, -0.9], [10.9, -0.75]], [[10.9, -0.75], [11.5, -2.6], [11.1, -4.2]], [[11.1, -4.2], [9.6, -2.95], [8.7, -2.55]], [[8.7, -2.55], [8.5, -3.9], [7.7, -4.75]], [[7.7, -4.75], [6.4, -4.0], [4.2, -3.6]], [[4.2, -3.6], [6.6, -2.0]], [[6.6, -2.0], [3.4, -0.6]], [[3.4, -0.6], [6.9, 0.7]], [[6.9, 0.7], [5.0, 3.3]]]);
const coal = (s0 = 0.4) => (p, n, { cav, e }) => ({ m: 'coal', s: s0 + 0.26 * ss(-0.8, -0.05, e) - 0.3 * cav });
function fins(S) {
  const back = unit([0.5, 0.86, -0.12]); const up = across([0, 0.1, 1], back);
  finOf(S, 'dorsal', { poly: DORSAL, T: 0.85, place: placeAt([-0.6, 0.8, 30.0], [back, up, cross(back, up)]), tris: 560, paint: coal(0.4), skin: (p) => { const k = ss(29.4, 32.6, p[2]); return [['head', 1 - k], ['dorsal', k]]; } });
  const d = unit([0.66, 0.52, 0.5]); const z = across([-0.25, 0, 1], d);
  finOf(S, 'caudal', { poly: CAUDAL, T: 0.95, place: placeAt(add(TAIL[3], mul(d, -0.8)), [d, z, cross(d, z)]), tris: 520, paint: (p, n, i) => (p[0] < 3.4 && p[1] < 1.2 - 0.6 * jag(p[0], 0.7) ? { m: 'blue', s: 0.5 + 0.2 * ss(-0.8, 0, i.e) } : coal(0.4)(p, n, i)), skin: (p) => { const k = ss(-0.4, 2.2, dot(sub(p, TAIL[3]), d)); return [['tail3', 1 - k], ['fan', k]]; } });
  for (const s of SIDES) { const o = sideOf(s); const x = unit([o * 0.78, 0.62, 0.06]); const y = across([o * -0.1, -0.3, 1], x); finOf(S, `ear ${s}`, { poly: EAR, T: 0.75, place: placeAt(J.ear[s], [x, y, cross(x, y)]), tris: 260, paint: coal(0.42), skin: (p) => { const k = ss(0.2, 2.4, dot(sub(p, J.ear[s]), x)); return [['head', 1 - k], [`ear${s}`, k]]; } }); }
}
function arm(S, s) {
  const o = sideOf(s); const x = unit(sub(J.wrist[s], J.shoulder[s])); const nrm = across([o * 0.62, -0.72, 0.1], x); const y = o > 0 ? cross(nrm, x) : cross(x, nrm);
  const bones = skinBy([['chest', ell([7.6, 6.0, 4.4], [0, 1, 15])], [`arm${s}`, cone(J.shoulder[s], J.elbow[s], 3.0, 2.8)], [`fore${s}`, cone(J.elbow[s], add(J.wrist[s], mul(x, 3)), 2.8, 1.8)]], 2.4); const place = placeAt(add(J.shoulder[s], mul(x, -0.4)), [x, y, cross(x, y)]); const front = Math.sign(dot(place.n([0, 0, 1]), nrm));
  const thick = (u) => mix(2.5, 0.9, ss(0, 10, u)); const camber = (u) => 0.012 * u * u * -front;
  finOf(S, `arm ${s}`, { poly: ARM, T: thick, rim: 0.2, soft: 0.6, camber, place, h: 0.22, tris: 900, skin: bones, paint: (p, n, { cav, e }) => ({ m: 'coal', s: 0.5 + 0.2 * ss(-0.9, -0.1, e) * (p[1] > 0 ? 1 : 0.3) - 0.5 * cav }) });
  finOf(S, `cuff ${s}`, { poly: CUFF, T: (u) => thick(u) + 0.12, rim: 0.3, soft: 0.6, camber, place, h: 0.2, tris: 760, skin: bones, paint: (p, n, { cav, e }) => ({ m: 'blue', s: 0.54 + 0.2 * ss(-0.9, -0.1, e) - 0.4 * cav - 0.08 * Math.sin(p[1] * 2.6) * ss(6, 10, p[0]) }) });
}
function foot(S, s) {
  const o = sideOf(s); const a = J.ankle[s]; const t = o * 16 * DEG; const Q = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); const skin = (p) => { const k = ss(3.8, 2.2, p[2]); return [[`shin${s}`, 1 - k], [`foot${s}`, k]]; };
  const f = field([-4.4, -6.4, -0.3], [4.4, 4.2, 5.0], 0.19); f.add(ell([3.3, 3.5, 2.6], [0, 0, 1.9])); f.add(ell([3.3, 3.2, 1.7], [0, -1.8, 1.4]), 1.0); for (const x of [-1.9, 0, 1.9]) f.add(ell([1.05, 1.4, 1.1], [x, -4.0 + 0.16 * x * x, 1.15]), 0.25); f.sub(rbox([8, 9, 3], [0, 0, -3], 0.05), 0.25);
  S.surface(`foot ${s}`, f, { tris: 420, place: Q, crease: 0.8, ao: 0.4, whole: true, skin, paint: (p, n, { cav }) => ({ m: 'coal', s: 0.46 + 0.24 * n[2] - 0.6 * cav }) });
  for (const x of [-1.9, 0, 1.9]) S.sweep(`claw ${s} ${x}`, { pts: [[x, -4.6 + 0.16 * x * x, 1.35], [x * 1.04, -5.6 + 0.16 * x * x, 1.25], [x * 1.06, -6.4 + 0.16 * x * x, 0.35]].map(Q.p), seg: 4, sides: 6, up: [0, 0, 1], width: (u) => 0.8 * (1 - u ** 2) + 0.05, thick: (u) => 0.62 * (1 - u ** 2) + 0.05, ao: 0.1, paint: ({ top }) => ({ m: 'tooth', s: 0.76 + 0.16 * top }), skin });
}

/** The bandana: cloth off the trunk's own shape, two torn points, a rolled upper edge, the knot and its two blue ends. */
function bandana(S) {
  const az = (p) => Math.atan2(p[0], -(p[1] - 1)) / DEG; const low = (a) => { const m = Math.abs(a); const front = 7.7 + 0.108 * m; const b = Math.abs(((a - 168 + 540) % 360) - 180); const rear = 7.6 + 0.1 * b; return Math.min(front, rear, 16.4) + 1.1 * jag(a / 26 + 0.5, 1, 0.4); };
  const g = mk(); const [nx, ny, nz] = g.n; let i = 0;
  for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++, i++) {
    const p = [g.lo[0] + a * g.h, g.lo[1] + b * g.h, g.lo[2] + c * g.h]; const d = T0.v[i]; if (d > 2 || d < -2 || p[2] < 6) { g.v[i] = 4; continue; }
    const t = az(p); const m = Math.abs(t); const l = low(t); const fold = 0.17 * Math.sin((p[2] - 0.055 * m * (p[1] < 1 ? 1 : 0.4)) * 2.1) * ss(l + 0.6, l + 3, p[2]); const roll = 0.55 * ss(3.4, 1.4, Math.abs(p[2] - (17.6 + 0.012 * m)));
    g.v[i] = Math.max(Math.abs(d - 0.28 - fold - 0.5 * roll) - 0.34 - 0.5 * roll, (l - p[2]) * 0.55, p[2] - 20.2);
  }
  S.surface('bandana', g, { tris: 3200, crease: 0.9, ao: 0.45, error: 0.03, whole: true, keep: (p) => T0.at(...p) > 0.02, skin: clothW, paint: (p, n, { cav, ridge }) => ({ m: 'cloth', s: 0.5 + 0.22 * n[2] - 0.75 * cav + 0.3 * (ridge - 0.25) }) });
  const K = J.knot; const k = field(add(K, [-2.6, -2.6, -2.6]), add(K, [2.6, 2.6, 2.6]), 0.2); k.add(ell([1.7, 1.5, 1.5], K)); k.warp(k.lo, k.hi, (x, y, z) => 0.1 * Math.sin((x - z) * 3)); S.surface('knot', k, { tris: 260, ao: 0.4, skin: one('chest'), paint: (p, n, { cav }) => ({ m: 'cloth', s: 0.58 + 0.2 * n[2] - 0.7 * cav + 0.06 * Math.sin((p[0] - p[2]) * 3) }) });
  const RAG = outline([[[-0.4, 0.8], [2.4, 1.9], [5.6, 2.0]], [[5.6, 2.0], [4.8, 0.9]], [[4.8, 0.9], [6.6, 0.2]], [[6.6, 0.2], [4.6, -0.5]], [[4.6, -0.5], [4.9, -2.3]], [[4.9, -2.3], [2.2, -1.5], [-0.4, -0.8]], [[-0.4, -0.8], [-0.4, 0.8]]]);
  for (const [nm, d, y0] of [['ragA', [0.86, 0.42, 0.26], [0, 0.2, 1]], ['ragB', [0.0, 0.42, -0.9], [1, 0.1, 0]]]) { const x = unit(d); const y = across(y0, x); finOf(S, nm, { poly: RAG, T: 0.3, rim: 0.16, camber: (u, v) => 0.24 * Math.sin(v * 1.9 + u * 0.4), place: placeAt(add(K, mul(x, 0.7)), [x, y, cross(x, y)]), tris: 340, h: 0.18, skin: (p) => { const w = ss(0.6, 2.4, dot(sub(p, K), x)); return [['chest', 1 - w], [nm, w]]; }, paint: (p, n, { cav, e }) => ({ m: 'blue', s: 0.5 + 0.12 * Math.sin(p[1] * 1.9 + p[0] * 0.4) + 0.14 * ss(-0.6, 0, e) - 0.5 * cav }) }); }
  // the tooth on its breast: two roots and a blunt point
  const y1 = (() => { let y = -14; while (T0.at(0, y, 12.6) > 0.7) y += 0.05; return y; })(); const P = placeAt([0, y1 - 0.15, 12.7], [[1, 0, 0], [0, 0.97, -0.2], [0, 0.2, 0.97]]);
  const q = field([-2.6, -1.4, -3.2], [2.6, 1.4, 2.4], 0.14); q.add(both(cone([0.35, 0, 0.35], [1.2, 0, 1.0], 0.75, 0.72)), 0.2); q.add(cone([0, 0, 0.4], [0.1, 0, -2.0], 0.85, 0.4), 0.3); S.surface('tooth pendant', q, { tris: 260, place: P, ao: 0.15, skin: clothW, paint: (p, n, { cav }) => ({ m: 'tooth', s: 0.84 + 0.14 * n[2] - 0.5 * cav }) });
}

/** The rusty chain round the tail, and the anchor. */
function chainAndAnchor(S) {
  const links = (name, at, n, k, skin) => { for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; const c = at(u); const d = unit(sub(at(Math.min(1, u + 0.3 / n)).p, at(Math.max(0, u - 0.3 / n)).p)); const f = i % 2 ? across(c.n, d) : cross(d, across(c.n, d)); const x = cross(d, f); const w = skin(c.p); S.sweep(`${name}.${i}`, { pts: Array.from({ length: 9 }, (_, q) => { const g = (q / 8) * 2 * Math.PI; return add(c.p, add(mul(d, k * 1.2 * Math.cos(g)), mul(x, k * 0.74 * Math.sin(g)))); }), seg: 8, sides: 4, up: f, width: () => 0.4 * k, ao: 0.25, caps: false, paint: ({ a }) => ({ m: 'rust', s: 0.54 + 0.24 * Math.sin(a) + 0.06 * Math.sin(i * 5) }), skin: () => w }); } };
  const wind = (t) => { const u = mix(0.28, 0.94, t); const c = spline(TAIL, u); const tan = unit(sub(spline(TAIL, Math.min(1, u + 0.01)), spline(TAIL, Math.max(0, u - 0.01)))); const a0 = across([0, 0, 1], tan); const b0 = cross(tan, a0); const g = (t * 1.9 + 0.35) * 2 * Math.PI; const n = add(mul(a0, Math.cos(g)), mul(b0, Math.sin(g))); return { p: add(c, mul(n, spline1(TAIL_R, u) + 0.35)), n }; };
  links('chain', wind, 26, 0.98, tailW);
  const end = wind(1).p; const A = J.anchor; const hang = (t) => ({ p: add(lerp3(end, A, t), [0, 0, -0.8 * Math.sin(Math.PI * t)]), n: [0, -0.6, 0.8] }); links('chain b', hang, Math.max(3, Math.round(Math.hypot(...sub(A, end)) / 1.5)), 0.98, (p) => { const k = ss(0.35, 0.95, Math.hypot(...sub(p, end)) / Math.hypot(...sub(A, end))); return [['tail3', 1 - k], ['anchor', k]]; });
  const P = placeAt(add(A, [0, 0, -1.0]), [[0.8, 0.6, 0], [-0.6, 0.8, 0], [0, 0, 1]], 1.15); const f = field([-4.6, -1.2, -7.2], [4.6, 1.2, 1.6], 0.16);
  for (let i = 0; i < 10; i++) { const g = (q) => [Math.cos((q / 10) * 2 * Math.PI) * 0.78, 0, 0.3 + Math.sin((q / 10) * 2 * Math.PI) * 0.78]; f.add(cone(g(i), g(i + 1), 0.28, 0.28), 0.05); }
  f.add(cone([0, 0, -0.4], [0, 0, -5.6], 0.48, 0.6), 0.1); f.add(cone([-1.7, 0, -1.4], [1.7, 0, -1.4], 0.42, 0.42), 0.15); f.add(both(cone([0, 0, -5.8], [2.2, 0, -5.1], 0.7, 0.56)), 0.3); f.add(both(cone([2.2, 0, -5.1], [3.3, 0, -3.5], 0.56, 0.3)), 0.2); f.add(both(cone([2.1, 0, -3.9], [3.5, 0, -3.2], 0.24, 0.2)), 0.25);
  S.surface('anchor', f, { tris: 700, place: P, ao: 0.25, crease: 0.5, whole: true, skin: one('anchor'), paint: (p, n, { cav, ridge }) => ({ m: 'rust', s: 0.55 + 0.2 * n[2] - 0.6 * cav + 0.24 * (ridge - 0.2) + 0.07 * Math.sin(p[0] * 3 + p[2] * 4) }) });
}

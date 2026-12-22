// Ampmite (Electric / Bug, the first stage of Luxtrik): a mossy little beetle that carries two charged globes. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a big round head, olive over the crown with a rust-red collar and cheeks, two huge golden eyes in golden rings, a grille of slate teeth and two
// yellow tusks; feelers of slate that end in forked lightning; a back of olive plates engraved with lighter lines, rust and yellow studs showing along the
// flanks, a tail that tapers to a pair of rust hooks; on its back two gold globes in cages of wire, each in an olive socket, sparks forking off them; slate
// legs that widen like bells, with rust-red claws.
// The stance is the game's: facing -Y, six feet planted; the globes sit side by side.
//
// `bolt` (forked lightning) and `cage` (wire round a ball) are this file's own.
import { DEG, across, add, cross, ell, field, mix, mul, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, sideOf, skinBy } from './lib/kit.mjs';
import { eyeOn, patch, skinOf } from './lib/skin.mjs';
import { buttonEyes, eyesOn, horn, loafOf, mouthDisc } from './grubolt.mjs';
import { ball, plateLeg, rivets, strokeOn } from './ironcarab.mjs';
import { feeler, hoops, under } from './hexroach.mjs';

const RAMPS = {
  shell: [[0, '#16160a'], [0.2, '#383614'], [0.4, '#5e5a20'], [0.58, '#837f2e'], [0.76, '#aca644'], [0.9, '#d6ce78'], [1, '#f4eeb4']],
  line: [[0, '#8e8630'], [1, '#e0d878']],
  rust: [[0, '#260b04'], [0.22, '#5a200e'], [0.45, '#8e3a16'], [0.65, '#bc5c26'], [0.85, '#e28c48'], [1, '#f8c08a']],
  gold: [[0, '#4c2404'], [0.22, '#8c4c0c'], [0.45, '#c47e18'], [0.65, '#eaaa30'], [0.84, '#ffd466'], [1, '#fff6c8']],
  slate: [[0, '#0e0c12'], [0.2, '#2a2430'], [0.42, '#463c4a'], [0.62, '#675c6a'], [0.8, '#948a98'], [1, '#d8d0da']],
  spark: [[0, '#e87c08'], [0.4, '#ffb01e'], [0.75, '#ffd450'], [1, '#fff0a8']],
  mouth: [[0, '#200c0a'], [0.5, '#7c3024'], [1, '#e08a70']],
  ink: [[0, '#0c0806'], [1, '#3a2a1c']],
  white: [[0, '#e8dcc0'], [1, '#ffffff']],
};

/** Forked lightning from `at` along `dir`, `L` long: a zigzag of flat splinters and its forks, deterministic by `seed`. */
export function bolt(S, name, { at, dir, L, R = 0.5, forks = 4, seed = 1, skin, glow = 0.32, m = 'spark', steps = 5, wild = 0.34, up = [0, -1, 0] }) {
  const r = rng(seed); const stick = (nm, a, b, w0, w1, s) => S.sweep(nm, { pts: [a, b], seg: 1, sides: 4, caps: false, ao: 0, whole: true, occludes: false, up, round: 1, width: (t) => mix(w0, w1, t), thick: (t) => mix(w0, w1, t) * 0.7, paint: ({ t }) => ({ m, s: s + 0.14 * t, glow }), skin: () => skin });
  const x = across([1, 0.2, 0.1], dir); const y = cross(dir, x); let p = at; let n = 0;
  for (let i = 0; i < steps; i++) {
    const t = i / steps; const k = (i % 2 ? 1 : -1) * wild * (0.7 + 0.6 * r()); const d = unit(add(dir, add(mul(x, k), mul(y, (r() - 0.5) * wild)))); const l = (L / steps) * (0.85 + 0.35 * r()); const q = add(p, mul(d, l)); const w = R * (1 - 0.8 * t);
    stick(`${name} ${i}`, add(p, mul(d, -w * 0.4)), q, w, i === steps - 1 ? 0.03 : R * (1 - 0.8 * ((i + 1) / steps)), 0.5 + 0.4 * t);
    if (n < forks && i < steps - 1) { const f = unit(add(mul(dir, 0.75), add(mul(x, -Math.sign(k) * (0.75 + 0.4 * r())), mul(y, (r() - 0.5) * 0.9)))); const fl = L * (0.32 + 0.18 * r()) * (1 - 0.4 * t); const e = add(q, mul(f, fl * 0.55)); stick(`${name} f${i}`, add(q, mul(f, -w * 0.3)), e, w * 0.8, w * 0.6, 0.62); stick(`${name} g${i}`, add(e, mul(f, -0.05)), add(e, add(mul(f, fl * 0.35), mul(dir, fl * 0.35))), w * 0.6, 0.03, 0.8); n++; }
    p = q;
  }
}
/** Wire round a ball: rings and meridians lying on it, laid over a lat-long frame with its pole along `pole`. */
export function cage(S, name, at, r, { pole = [0, 0, 1], m, s, w = 0.14, skin, rings = [0.3, 0.5, 0.7], ribs = 6 }) {
  const z = unit(pole); const x = across([0, -1, 0.2], z); const y = cross(z, x); const on = (u, v) => { const a = u * Math.PI * 2; const b = v * Math.PI; return add(at, add(mul(add(mul(x, Math.cos(a)), mul(y, Math.sin(a))), Math.sin(b) * r), mul(z, Math.cos(b) * r))); }; const out = (p) => sub(p, at);
  for (const [i, v] of rings.entries()) for (const h of [0, 0.5]) strokeOn(S, `${name} ring ${i}.${h}`, on, [0, 0.125, 0.25, 0.375, 0.5].map((u) => [Math.min(0.999, Math.max(0.001, h + u)), v + 0.03 * Math.sin((h + u) * Math.PI * 2 * ribs / 2)]), w, { m, s, out, skin, seg: 14, lift: 0.07 });
  for (let i = 0; i < ribs; i++) strokeOn(S, `${name} rib ${i}`, on, [0, 1, 2, 3, 4].map((k) => { const v = mix(rings[0], rings[rings.length - 1], k / 4); return [((i + (k % 2 ? 0.5 : 0.18)) / ribs) % 1, v]; }), w, { m, s, out, skin, seg: 9, lift: 0.07 });
}

// ---- Ampmite ------------------------------------------------------------------------------------------------------------

const LOAF = loafOf([[0, -9.6, 13.0], [0, -4.6, 13.8], [0, 2.6, 14.4], [0, 9.6, 13.0], [0, 16.6, 10.0], [0, 22.6, 7.2]], [5.8, 6.8, 9.0, 8.8, 6.0, 2.2], [5.6, 6.6, 8.2, 7.8, 5.4, 2.0]);
const HEAD = [[ell([7.6, 6.6, 6.8], [0, -14.4, 13.4]), 0], [ell([5.0, 3.6, 3.6], [0, -18.0, 10.2]), 2.0]];
const face = skinOf(HEAD);
export const EYES = eyesOn(face, 4.9, 14.6, { flat: 0.2, k: 0.0 });
export const MOUTH = eyeOn(face.front(0, 8.4, 0.05, -34), 1, 0, 0.6);
const leg = (h, k, a) => ({ L: { hip: h, knee: k, ankle: a }, R: Object.fromEntries(Object.entries({ hip: h, knee: k, ankle: a }).map(([n, p]) => [n, [-p[0], p[1], p[2]]])) });
export const LEGS = { 1: leg([5.4, -6.6, 9.6], [11.8, -10.6, 13.4], [15.6, -15.4, 3.0]), 2: leg([6.8, 0.8, 9.6], [14.0, 0.0, 13.4], [18.4, -0.8, 2.8]), 3: leg([6.6, 8.6, 9.6], [13.0, 11.8, 13.0], [17.0, 16.4, 2.8]) };
const ANT = { L: [[2.6, -15.0, 19.4], [4.6, -17.2, 23.4], [7.8, -17.0, 27.2], [10.4, -15.4, 30.4]], R: [[-2.6, -15.0, 19.4], [-5.4, -17.8, 23.0], [-9.2, -17.6, 26.2], [-12.0, -15.6, 29.0]] };
const GLOBE = { L: [7.9, 4.8, 25.6], R: [-7.9, 4.8, 25.6] }; const GR = 5.7;
export const J = {
  head: [0, -9.6, 13.4], abdomen: [0, 3, 13], mand: { L: [2.6, -20.0, 8.2], R: [-2.6, -20.0, 8.2] }, ant: Object.fromEntries(SIDES.map((s) => [s, [0, 0.4, 0.86].map((t) => spline(ANT[s], t))])), globe: { L: [5.8, 4.4, 21.0], R: [-5.8, 4.4, 21.0] },
  spark: Object.fromEntries(SIDES.flatMap((s) => [[`${s}1`, add(GLOBE[s], [sideOf(s) * 0.6, 0, GR - 0.4])], [`${s}2`, add(GLOBE[s], [sideOf(s) * (GR - 0.5), 1.0, 1.6])]])), tail: [0, 19.6, 8.4],
};

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(28);
  under(S, LOAF, { lo: [-11, -16, 2], hi: [11, 25.6, 24], low: 6, k: 0.97, tris: 1700, skin: skinBy([['root', ell([7, 8, 8], [0, -3, 13])], ['abdomen', ell([8, 9, 8], [0, 10, 12])], ['tail', ell([4, 3.4, 4], [0, 20.6, 8])]], 2.4), belly: (p, n, cav) => (Math.abs(Math.sin((p[1] * Math.PI) / 3)) < 0.24 ? { m: 'slate', s: 0.3 } : { m: 'rust', s: 0.5 - 0.5 * cav + 0.16 * n[2] }) });
  shell(S, R); globes(S); head(S); feelers(S); legs(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

function shell(S, R) {
  const LIST = [[0.02, 0.26, 78, 'root'], [0.2, 0.44, 82, 'root'], [0.37, 0.6, 84, 'abdomen'], [0.54, 0.74, 86, 'abdomen'], [0.69, 0.86, 90, 'abdomen'], [0.82, 0.985, 96, 'tail']];
  hoops(S, LOAF, LIST, { R, drips: 0, side: { m: 'shell', s: 0.12 }, nu: 24, nv: 6, peak: 0.02, lift: 0.1, th: 0.7, tone: 0.06 });
  LIST.forEach(([t0, t1, a, j], k) => {
    const at = (u, v) => LOAF.round(mix(t0, t1, v), (u * 2 - 1) * a * DEG, 1 + 0.1 * v ** 1.2 + 0.03 * Math.sin(Math.PI * v)); const o = { out: (p) => sub(p, LOAF.at((t0 + t1) / 2)), skin: () => [[j, 1]] };
    // engraved lines: a frame set in from the edge, as on the sprite's plates
    for (const m of [1, -1]) { const U = (g) => 0.5 + m * g * 0.5; strokeOn(S, `engraving ${k}.${m}`, at, [[U(0.16), 0.42], [U(0.2), 0.8], [U(0.42), 0.84], [U(0.66), 0.78], [U(0.72), 0.44]], 0.13, { m: 'line', s: 0.6, ...o, seg: 14, lift: 0.06 }); if (k < 5) strokeOn(S, `engraving ${k}.${m}b`, at, [[U(0.36), 0.42], [U(0.38), 0.66]], 0.11, { m: 'line', s: 0.5, ...o, seg: 3, lift: 0.06 }); }
  });
  // yellow studs along the flanks, under the hems
  const studs = []; for (const o of [1, -1]) for (const [t, a, k] of [[0.3, 100, 1.0], [0.46, 102, 1.02], [0.62, 104, 1.0], [0.76, 106, 0.98]]) { const p = LOAF.round(t, o * a * DEG, k); studs.push({ p, n: unit(sub(p, LOAF.at(t))) }); }
  for (const [i, q] of studs.entries()) rivets(S, `stud ${i}`, [q], 1.25, { m: 'gold', s: 0.72, skin: () => [[i % 4 < 1 ? 'root' : 'abdomen', 1]] });
  for (const s of SIDES) { const o = sideOf(s); horn(S, `hook ${s}`, { pts: [[o * 1.2, 21.6, 6.6], [o * 2.6, 23.8, 6.0], [o * 2.6, 26.2, 5.0], [o * 1.2, 27.8, 4.4]], R: (t) => 1.15 * (1 - t ** 1.8) + 0.03, seg: 9, m: 'rust', col: (t, _, top) => 0.5 + 0.2 * top + 0.24 * t, skin: () => [['tail', 1]] }); }
}

/** The two globes: gold, lit from the upper front, in a cage of wire and an olive socket, sparks forking off the top and the outer side. */
function globes(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const c = GLOBE[s]; const sk = () => [[`globe${s}`, 1]]; const L = unit([-0.35, -0.5, 0.85]); const pole = unit([o * 0.35, 0, 1]);
    ball(S, `globe ${s}`, c, GR, { m: 'gold', n: 20, rows: 14, skin: sk, ao: 0.3, col: (d) => { const l = d[0] * L[0] + d[1] * L[1] + d[2] * L[2]; return { m: 'gold', s: 0.46 + 0.24 * l + 0.34 * ss(0.88, 0.95, l) + 0.16 * ss(-0.55, -0.95, l), glow: 0.1 + 0.12 * ss(0.2, 1, l) }; } });
    cage(S, `cage ${s}`, c, GR, { pole, m: 'gold', s: 0.27, skin: sk, w: 0.11, rings: [0.2, 0.42, 0.64], ribs: 7 });
    // the socket: a ring of shell and a slate clamp
    const f = sub(c, mul(pole, GR * 0.72)); ball(S, `socket ${s}`, f, [4.4, 4.4, 2.2], { m: 'shell', s: 0.5, n: 16, rows: 7, B: [across([1, 0, 0], pole), cross(pole, across([1, 0, 0], pole)), pole], skin: () => [[`globe${s}`, 0.5], ['root', 0.5]] });
    for (const a of [30, 150, 270]) { const x = across([1, 0, 0], pole); const d = add(mul(x, Math.cos(a * DEG)), mul(cross(pole, x), Math.sin(a * DEG))); const q = (r, h) => add(f, add(mul(d, r), mul(pole, h))); horn(S, `clamp ${s}.${a}`, { pts: [q(3.2, -0.4), q(4.9, 0.8), q(5.6, 3.0), q(5.3, 4.8)], R: 0.75, flat: 0.7, up: d, seg: 7, sides: 6, m: 'slate', col: (t, _, top) => 0.5 + 0.2 * top + 0.2 * t, skin: sk }); }
    bolt(S, `spark ${s}1`, { at: J.spark[`${s}1`], dir: unit([o * 0.12, 0, 1]), L: 8.4, R: 0.95, seed: 5 + o, forks: 3, steps: 4, skin: [[`spark${s}1`, 1]] });
    bolt(S, `spark ${s}2`, { at: J.spark[`${s}2`], dir: unit([o * 1, 0.1, 0.42]), L: 6.6, R: 0.8, seed: 15 + o, forks: 3, steps: 4, skin: [[`spark${s}2`, 1]] });
  }
}

function head(S) {
  const sk = () => [['head', 1]]; const f = field([-9.4, -23, 5.4], [9.4, -6.6, 21.4], 0.18); for (const [q, k] of HEAD) f.add(q, k);
  for (const s of SIDES) f.add(ell([3.6, 1.0, 3.8], add(EYES[s].at, mul(EYES[s].axes[1], 0.7)), EYES[s].axes), 0.8);
  const inRing = (p) => { const E = EYES[p[0] > 0 ? 'L' : 'R']; const d = sub(p, E.at); return Math.hypot(d[0] * E.axes[0][0] + d[1] * E.axes[0][1] + d[2] * E.axes[0][2], d[0] * E.axes[2][0] + d[1] * E.axes[2][1] + d[2] * E.axes[2][2]) < 3.5 && p[1] < -13; };
  S.surface('head', f, { tris: 1700, colour: 1.2, crease: 0.8, ao: 0.4, error: 0.02, whole: true, skin: sk, paint: (p, n, { cav }) => (inRing(p) ? { m: 'shell', s: 0.56 - 0.5 * cav + 0.14 * n[2] } : { m: 'rust', s: 0.58 - 0.6 * cav + 0.18 * n[2] - 0.3 * ss(0.3, 0, Math.abs(((Math.abs(p[0]) * 0.62 + p[2] * 0.3) % 1) - 0.5)) * ss(11, 9.6, p[2]) * ss(-15, -13, p[1]) }) });
  // (inside the golden rings the skin is olive: that is the lid of a shut eye)
  // the olive crown, coming down between the eyes to a point
  const edge = (p) => { const x = Math.abs(p[0]); return 11.4 + 1.3 * x - 0.13 * x * x - 0.24 * Math.max(0, p[1] + 14); };
  patch(S, 'crown', f, [-9.2, -21.6, 7], [9.2, -6.8, 21.2], (p) => (edge(p) - p[2]) * 0.8, { h: 0.24, th: 0.42, tris: 1500, m: 'shell', skin: sk, paint: (p, n, { cav }) => { const x = Math.abs(p[0]); const g = Math.min(Math.abs(x - 1.5 - 0.05 * (p[2] - 12)), Math.abs(x)); return { m: 'shell', s: 0.54 - 0.4 * cav + 0.16 * n[2] - 0.26 * ss(0.32, 0.05, g) + 0.18 * ss(0.5, 0.1, edge(p) + 0.5 - p[2] < 0.5 && p[2] - edge(p) < 0.8 ? 0 : 1) }; } });
  for (const s of SIDES) { const E = EYES[s]; const at = (a, r, d) => add(E.at, add(mul(E.axes[0], Math.cos(a) * 3.35 * r), add(mul(E.axes[2], Math.sin(a) * 3.55 * r), mul(E.axes[1], d)))); horn(S, `ring ${s}`, { pts: Array.from({ length: 19 }, (_, i) => at(((i - 1) / 16) * Math.PI * 2, 1.0, 0.1)), R: () => 0.42, up: mul(E.axes[1], -1), seg: 40, sides: 6, m: 'gold', col: (t, _, top) => 0.56 + 0.24 * top, skin: sk }); }
  buttonEyes(S, f, EYES, [3.2, 3.4], { depth: 1.35, rim: { m: 'gold', s: 0.14 }, lash: 0.4, layers: [
    { m: 'gold', s: (x, z) => 0.5 + 0.3 * ss(-1.4, 2.6, z) - 0.2 * ss(-1, -3, z), at: [0, 0], r: [3.0, 3.2], glow: 0.06 }, { m: 'gold', s: 0.05, at: [-0.4, -0.25], r: [1.65, 2.1] }, { m: 'gold', s: 0.4, at: [-0.4, -1.45], r: [1.0, 0.62] }, { m: 'white', s: 1, glow: 0.3, at: [-0.95, 1.05], r: [0.9, 0.95], still: true }, { m: 'white', s: 0.95, glow: 0.15, at: [0.75, -1.25], r: [0.38, 0.38], still: true },
  ] });
  // the grille of slate teeth, and the tusks
  for (const x of [-2.1, -0.75, 0.75, 2.1]) { const p = face.front(x, 9.2, 0, -34).p; horn(S, `tooth ${x}`, { pts: [add(p, [0, 0.8, 1.6]), add(p, [0, -0.5, 0.7]), add(p, [x * 0.05, -0.8, -1.0]), add(p, [x * 0.02, -0.4, -2.2 + 0.2 * Math.abs(x)])], R: (t) => 0.78 * (1 - ss(0.4, 1, t) ** 1.5 * 0.9), flat: 0.8, up: [0, -1, 0], seg: 7, sides: 7, m: 'slate', col: (t, _, top) => 0.5 + 0.24 * top - 0.12 * t, skin: () => [[`mand${x > 0 ? 'L' : 'R'}`, 1]] }); }
  mouthDisc(S, MOUTH, [1.7, 1.15]);
  for (const s of SIDES) { const o = sideOf(s); const [x, y, z] = J.mand[s]; horn(S, `tusk ${s}`, { pts: [[x + o * 0.5, y + 1.2, z + 0.8], [x + o * 1.3, y - 0.4, z - 0.4], [x + o * 0.9, y - 1.3, z - 2.0], [x - o * 0.3, y - 1.5, z - 3.2]], R: (t) => 1.05 * (1 - t ** 1.7) + 0.03, up: [o, -0.4, 0.3], seg: 9, m: 'gold', col: (t, _, top) => 0.6 + 0.16 * top + 0.2 * t, skin: () => [[`mand${s}`, 1]] }); }
}

function feelers(S) {
  for (const s of SIDES) {
    feeler(S, `feeler ${s}`, ANT[s], { joint: `ant${s}`, R: 1.0, m: 'slate', tip: 'slate', seg: 16 }); const e = ANT[s][3]; const d = unit(sub(e, spline(ANT[s], 0.9))); const sk = [[`ant${s}3`, 1]];
    ball(S, `bud ${s}`, e, [1.0, 1.0, 1.5], { m: 'shell', s: 0.5, n: 8, rows: 5, skin: () => sk });
    bolt(S, `flash ${s}`, { at: e, dir: unit(add(mul(d, 0.35), [sideOf(s) * -0.08, 0, 1])), L: 10.4, R: 1.4, seed: s === 'L' ? 3 : 8, forks: 4, steps: 5, wild: 0.42, skin: sk });
  }
}

function legs(S) {
  const col = (t, x, top, nm) => (nm === 'shin' && t > 0.86 ? { m: 'rust', s: 0.52 + 0.2 * top } : 0.5 + 0.22 * top + 0.12 * ss(0.4, 0.05, Math.abs(x - 0.5)) - 0.3 * ss(0.05, 0, Math.abs(t - (nm === 'shin' ? 0.84 : 0.22))));
  for (const [i, k] of [[1, 1.05], [2, 0.95], [3, 0.95]]) for (const s of SIDES) plateLeg(S, `${i}${s}`, LEGS[i][s], { m: 'slate', joint: 'slate', claw: 'rust', thigh: [[0, 1.4 * k], [0.4, 1.75 * k], [0.8, 1.5 * k], [1, 1.1 * k]], shin: [[0, 1.1 * k], [0.3, 1.45 * k], [0.8, 2.2 * k], [0.86, 1.7 * k], [1, 1.5 * k]], col, jr: 1.35 * k, footR: 1.6 * k, sole: 0.8, toes: [[-40, 4.2 * k, 1.05 * k], [0, 4.7 * k, 1.1 * k], [40, 4.2 * k, 1.05 * k]], bend: 0.4, clawS: 0.52, sides: 10 });
}


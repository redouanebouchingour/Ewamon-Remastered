// Glimmereen Tenjin: the pearl fairy ascended. Sculpted (src/sculpt.mjs); its base is still a scad, so this is a body of its own.
//
// From the sprite: a round pearl of a body, cream on the crown, rosy across the face, lavender to periwinkle under the belly, mended with fine
// gold seams; two stub legs and two paddle arms with the same sheen; eyes closed in a serene smile with a flick of lash, a small mouth,
// round blushes; a pink and lavender bow on the crown, out of whose knot a gold stalk curls to its right with a little sun at the
// end; two pale gold streamers; a great gold halo tilted round the head with a small ring on its far edge; two pairs of butterfly wings,
// cream, sky blue, mint and peach at the pointed tips, rimmed in gold; stars of light drifting round it.
// The stance is the game's: facing -Y, everything but the sun, the streamers and the seams mirrored.
import { DEG, across, add, both, clamp, cone, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { disc, kit, onto, sky, skyRamps } from './lumyth.mjs';

const RAMPS = {
  bow: [[0, '#70407c'], [0.25, '#ac70b8'], [0.5, '#e09cd0'], [0.75, '#ffb8d4'], [1, '#ffdce8']],
  gold: [[0, '#5c3c10'], [0.3, '#a07224'], [0.58, '#d8a844'], [0.82, '#f8d878'], [1, '#fff6c8']],
  silk: [[0, '#a07830'], [0.35, '#e0bc60'], [0.7, '#fceea0'], [1, '#fffbe0']],
  sun: [[0, '#c87818'], [0.4, '#f0a830'], [0.75, '#ffd45c'], [1, '#fffbe0']],
  ink: [[0, '#2c1848'], [1, '#5c4478']],
  blush: [[0, '#f0707c'], [1, '#ffb4a8']],
  light: [[0, '#f0c850'], [0.6, '#fff0a0'], [1, '#ffffff']],
  mouth: [[0, '#5c2848'], [1, '#c05c7c']],
  // the wings, root to tip
  ...skyRamps([[0, [[0, '#6c94c8'], [0.5, '#a4d8fa'], [1, '#eafaff']]], [0.4, [[0, '#6cb080'], [0.5, '#a0ecae'], [1, '#e8ffe0']]], [0.7, [[0, '#b89050'], [0.5, '#ffdc88'], [1, '#fff6d8']]], [1, [[0, '#b86c38'], [0.5, '#ffac5c'], [1, '#ffdcac']]]], 12, 'w'),
  // the pearl: 0 cream, 1/3 rose, 2/3 lavender, 1 periwinkle
  ...skyRamps([
    [0, [[0, '#8c7888'], [0.35, '#d8c4c4'], [0.7, '#ffeccc'], [1, '#fffbec']]], [1 / 3, [[0, '#8c6884'], [0.35, '#e0aebc'], [0.7, '#ffc4b4'], [1, '#ffe8dc']]],
    [2 / 3, [[0, '#685084'], [0.35, '#b890c4'], [0.7, '#eab4e0'], [1, '#fae0f6']]], [1, [[0, '#465484'], [0.35, '#7e90c4'], [0.7, '#b0c2ec'], [1, '#dce8ff']]],
  ], 12, 'b'),
};

// ---- the skeleton's numbers ---------------------------------------------------------------------------------------------------------

const LR = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const X = (p, m) => [p[0] * m, p[1], p[2]];
const BC = [0, 0, 16.8]; const BR = [10.4, 9.4, 9.8];
export const J = {
  body: [0, 0, 8.4], leg: LR([4.0, -0.2, 8.0]), arm: LR([8.8, -0.8, 13.6]),
  bow: [0, -1.4, 26.2], loop: LR([1.1, -1.6, 27.0]),
  ant: [[0, -1.0, 27.4], [-2.2, -0.8, 32.4]], sun: [-5.6, -0.8, 37.0],
  rib: [[[0.5, -0.6, 27.2], [2.2, 0.2, 33.4]], [[1.6, -0.4, 26.8], [8.0, 0.8, 30.4]]],
  halo: [0, 0.4, 28.2],
  wing: LR([2.6, 7.4, 18.6]), tip: LR([12.2, 10.4, 28.2]), low: LR([2.6, 7.6, 14.0]),
  eyes: [0, -8.6, 17.4], mouth: [0, -9.0, 14.2],
  motes: [[-10, 0, 20], [10, 0, 20]],
};
export const HALO_TILT = [20, 7, 0];

const bodyW = (p) => { const m = p[0] >= 0 ? 'L' : 'R'; const l = ss(8.6, 6.2, p[2]); const a = ss(9.2, 11.0, Math.abs(p[0]) + 0.25 * Math.max(0, 14 - p[2])) * ss(17.5, 14.5, p[2]) * ss(7, 9, p[2]); return [['body', (1 - l) * (1 - a)], [`leg${m}`, l], [`arm${m}`, (1 - l) * a]]; };

export function build() {
  const S = sculpture(RAMPS); const K = kit(S, RAMPS); const c = { S, K };
  const f = body(c); face(c, f); seams(c, f); bow(c); sun(c); streamers(c); halo(c); wings(c); motes(c);
  return S.finish({ aoGain: 0.55, lift: 0.1, cull: 0.004 });
}

function body({ S }) {
  const f = field([-16.6, -11.4, -0.4], [16.6, 11.4, 28.2], 0.27);
  f.add(ell(BR, BC)); f.add(ell([8.4, 7.8, 6.0], [0, 0, 11.6]), 3);
  f.add(both(cone([4.0, -0.2, 8.4], [4.15, -0.5, 3.0], 2.75, 2.35)), 1.1); f.add(both(ell([2.0, 2.2, 2.4], [4.2, -0.6, 2.3])), 0.8);
  const t = -26 * DEG; const A = [[Math.cos(t), 0, Math.sin(t)], [0, 1, 0], [-Math.sin(t), 0, Math.cos(t)]];
  f.add(both(ell([3.6, 1.95, 2.35], [12.0, -1.0, 12.4], A)), 0.7);
  const shade = (p, n) => {
    const [x, , z] = p; const arm = Math.abs(x) > 10.2 && z < 16; const leg = z < 7.4;
    // the pearl's bands: a cream crown, a rosy face, lavender and periwinkle underneath, each with its own soft edge
    const w = z + 0.10 * x - 1.6 * n[1] * -1 + 0.5 * Math.sin(x * 0.45);
    let h = mix(0, 1 / 3, ss(23.5, 18.5, w)) + mix(0, 1 / 3, ss(13.4, 10.6, w)) + mix(0, 1 / 3, ss(10.4, 7.6, w));
    let s = 0.86;
    if (leg) { const g = Math.hypot((Math.abs(x) - 4.3) / 1.5, (z - 4.2) / 2.2); const k = p[1] < 0 ? ss(1.15, 0.75, g) : 0; h = mix(z < 2.6 ? 1 : 0.86, 0.1, k); s = mix(0.8, 0.95, k); }
    if (arm) { const g = Math.hypot((Math.abs(x) - 12.6) / 2.4, (z - 12.9) / 1.3); const k = ss(1.25, 0.6, g); h = mix(0.72, 0.06, k); s = mix(0.8, 0.95, k); }
    const glint = Math.exp(-(((x + 3.6) / 2.6) ** 2) - ((z - 23.4) / 1.3) ** 2) * (p[1] < 0 ? 1 : 0);
    return { h: h * (1 - 0.7 * glint), s: s + 0.12 * glint + 0.06 * n[2] };
  };
  S.surface('body', f, { tris: 3600, crease: 1.0, ao: 0.4, error: 0.012, colour: 1.6, skin: bodyW, paint: (p, n, { cav }) => { const c = shade(p, n); return { m: sky(c.h, 12, 'b'), s: c.s - 0.8 * cav }; } });
  return f;
}

/** A point on the body, straight back from in front of it. */
const front = (f, off = 0) => (x, z) => onto(f, [x, -12, z], [0, 1, 0], off);

function face({ S, K }, f) {
  const F = front(f, 0.1); const I = front(f, -1.4);
  const stroke = (name, l, w, at, joint, m = 'ink', seg = 14) => S.sweep(name, { pts: l.map(([x, z]) => at(x, z)), seg, sides: 5, round: 0.6, caps: false, up: [0, -1, 0.1], width: w, thick: 0.14, ao: 0, whole: true, occludes: false, paint: () => ({ m, s: 0.35 }), skin: () => [[joint, 1]] });
  for (const m of [1, -1]) {
    stroke(`eye ${m}`, [[2.0, 17.75], [2.5, 17.35], [3.3, 16.75], [4.5, 16.4], [5.7, 16.65], [6.6, 17.25], [7.5, 17.75]].map(([x, z]) => [x * m, z]), (t) => 0.03 + 0.37 * Math.sin(Math.PI * t) ** 0.75, F, 'eyesA', 'ink', 20);
    stroke(`lash ${m}`, [[6.0, 16.75], [6.7, 16.85], [7.3, 17.1]].map(([x, z]) => [x * m, z]), (t) => 0.2 * (1 - t) + 0.02, F, 'eyesA', 'ink', 5);
    // > < and an open mouth wait inside the pearl until a clip brings them out
    stroke(`squeeze a ${m}`, [[6.3, 18.3], [4.8, 17.6], [3.4, 17.0]].map(([x, z]) => [x * m, z]), (t) => 0.14 + 0.16 * t, I, 'eyesB', 'ink', 6); stroke(`squeeze b ${m}`, [[6.3, 15.7], [4.8, 16.4], [3.4, 17.0]].map(([x, z]) => [x * m, z]), (t) => 0.14 + 0.16 * t, I, 'eyesB', 'ink', 6);
    K.sheet(`blush ${m}`, { nu: 22, nv: 4, back: false, out: [0, -1, 0], tris: 9999, error: 0, ao: 0, skin: () => [['body', 1]], at: (u, v) => { const a = u * Math.PI * 2; return front(f, 0.07)((6.4 + Math.cos(a) * v * 1.5) * m, 14.5 + Math.sin(a) * v * 1.1); }, thick: () => 0, paint: ({ u, v }) => ({ m: 'blush', s: 0.55 + 0.3 * v ** 2 + (v > 0.2 && v < 0.8 && Math.abs(u - 0.36) < 0.09 ? 0.3 : 0) }) });
  }
  stroke('smile', [[-1.6, 14.35], [-1.2, 13.75], [0, 13.4], [1.2, 13.75], [1.6, 14.35]], (t) => 0.08 + 0.16 * Math.sin(Math.PI * t), F, 'mouthA', 'ink', 12);
  K.sheet('mouth open', { nu: 9, nv: 9, back: false, out: [0, -1, 0], tris: 90, error: 0, ao: 0, whole: true, occludes: false, skin: () => [['mouthB', 1]], at: (u, v) => { const [a, b] = disc(u, v); return I(a * 0.95, 13.5 + b * 0.85); }, thick: () => 0.05, paint: ({ u, v }) => { const [a, b] = disc(u, v); return Math.hypot(a, b) > 0.8 ? { m: 'ink', s: 0.4 } : { m: 'mouth', s: b < -0.1 ? 1 : 0.3 }; } });
}

/** The mended cracks: fine gold lines that branch over the pearl. */
function seams({ S }, f) {
  const c = [0, 0, 16];
  const line = (name, l, w = 0.13) => {
    // each point is [degrees round from the face to its left, height]; the line runs over the skin between them
    const n = (l.length - 1) * 5; const pts = Array.from({ length: n + 1 }, (_, i) => { const [a, z] = spline(l, i / n); const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; return onto(f, add([0, 0, z], mul(d, 15)), mul(d, -1), 0.02); });
    S.sweep(name, { pts, seg: n, sides: 3, caps: false, up: (t) => sub(spline(pts, t), c), width: (t) => w * (0.35 + 0.65 * Math.sin(Math.PI * clamp(0.08 + 0.84 * t)) ** 0.5), thick: 0.12, ao: 0.1, paint: ({ top }) => ({ m: 'gold', s: 0.68 + 0.12 * top }), skin: bodyW });
  };
  line('seam a', [[34, 25.2], [44, 22.6], [60, 19.8], [66, 18.0], [60, 15.0], [48, 12.0], [46, 10.4]], 0.17); line('seam b', [[60, 19.8], [72, 22.2], [74, 24.0]]); line('seam c', [[66, 18.0], [80, 16.8], [94, 16.4]]); line('seam d', [[46, 10.4], [34, 8.9], [24, 8.4]]); line('seam e', [[46, 10.4], [54, 9.2], [57, 8.6]]);
  line('seam f', [[-36, 25.0], [-44, 22.4], [-42, 21.0], [-35, 19.6]], 0.14); line('seam g', [[-44, 22.4], [-55, 21.0], [-64, 20.6]]); line('seam h', [[-42, 11.6], [-50, 10.2], [-58, 9.6]]);
  line('seam i', [[196, 25.0], [186, 22.0], [172, 18.0], [168, 13.8], [172, 11.6]], 0.16); line('seam j', [[172, 11.6], [182, 9.8], [186, 9.0]]); line('seam k', [[172, 11.6], [160, 9.8], [150, 9.0]]); line('seam l', [[172, 18.0], [160, 19.4], [148, 22.4]]);
}

function bow({ S }) {
  const f = field([-1.2, -3, -3.4], [7.6, 3, 5.4], 0.17);
  // one loop: a plump leaf gathered into the knot, dented where the folds run in
  f.add(ell([3.3, 1.45, 2.3], [3.5, 0, 0.9], [[0.93, 0, 0.36], [0, 1, 0], [-0.36, 0, 0.93]])); f.add(cone([0.4, 0, -0.1], [2.6, 0, 0.6], 0.8, 1.5), 0.8); f.add(ell([1.8, 1.2, 1.3], [4.6, 0, 2.2]), 0.8); f.add(ell([2.2, 1.15, 1.15], [3.4, 0, -1.0], [[0.95, 0, -0.3], [0, 1, 0], [0.3, 0, 0.95]]), 0.45);
  f.sub(cone([0.9, -1.35, 0.3], [3.4, -1.75, 1.2], 0.16, 0.06), 0.35); f.sub(cone([0.9, -1.3, -0.3], [3.0, -1.6, -0.5], 0.14, 0.05), 0.3); f.sub(cone([0.9, 1.35, 0.3], [3.4, 1.75, 1.2], 0.16, 0.06), 0.35);
  for (const [k, m] of [['L', 1], ['R', -1]]) S.surface(`loop ${k}`, f, { tris: 620, crease: 0.7, ao: 0.35, error: 0.02, colour: 1.2, place: placeAt(add(J.bow, [0.5 * m, -0.2, 0.9]), [[m, 0.12, 0], [-0.12 * m, 1, 0], [0, 0, 1]]), skin: () => [[`loop${k}`, 1]], paint: (p, n, { cav }) => ({ m: 'bow', s: 0.36 + 0.5 * ss(-1.6, 1.6, p[2] + 0.15 * p[0]) - 0.9 * cav + 0.1 * n[2] }) });
  const k = field([-2, -2.4, -2], [2, 2.4, 2], 0.15); k.add(rbox([1.05, 1.25, 1.1], [0, 0, 0], 0.7)); k.sub(cone([-0.3, -1.4, -1.1], [-0.2, -1.4, 1.1], 0.06, 0.06), 0.2); k.sub(cone([0.4, -1.4, -1.1], [0.35, -1.4, 0.6], 0.05, 0.05), 0.2);
  S.surface('knot', k, { tris: 260, crease: 0.5, ao: 0.35, place: placeAt(add(J.bow, [0, -0.3, 0.9]), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), skin: () => [['bow', 1]], paint: (p, n, { cav }) => ({ m: 'bow', s: 0.5 + 0.28 * ss(-1, 1, p[2]) - 0.7 * cav }) });
}

function sun({ S, K }) {
  const pts = [[0, -1.2, 27.2], [-0.4, -1.0, 29.6], [-1.6, -0.9, 32.0], [-3.4, -0.8, 34.4], [-4.8, -0.8, 36.0]];
  const w = (t) => { const k = ss(0.3, 0.7, t); return [['ant1', 1 - k], ['ant2', k]]; };
  S.sweep('stalk', { pts, seg: 18, sides: 8, up: [0, -1, 0], width: (t) => 0.62 + 0.22 * t, ao: 0.4, paint: ({ side: x, top }) => ({ m: 'gold', s: 0.62 + 0.24 * top + 0.14 * x }), skin: (p, { t }) => w(t) });
  const c = J.sun; const skin = () => [['ant2', 1]];
  const f = field(sub(c, [3, 3, 3]), add(c, [3, 3, 3]), 0.22); f.add(ell([2.35, 2.35, 2.35], c));
  S.surface('sun', f, { tris: 520, ao: 0, skin, error: 0.01, paint: (p, n) => { const g = dot(n, unit([-0.35, -0.75, 0.6])); return { m: 'sun', s: g > 0.93 ? 1 : 0.4 + 0.42 * Math.max(0, g), glow: 0.14 }; } });
  // the glory: eight blunt rays on a thin disc of light behind the bead
  K.star('glory', { at: c, out: [0, -1, 0.1], up: [0, 0, 1], r: 3.05, inner: 0.985, points: 10, h: 0.1, m: 'light', s: 0.5, lo: 0, glow: 0.3, skin });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const d = [Math.sin(a), 0, Math.cos(a)]; S.sweep(`ray ${i}`, { pts: [add(c, mul(d, 2.7)), add(c, mul(d, 3.4)), add(c, mul(d, 4.15))], seg: 3, sides: 5, up: [0, -1, 0], width: (t) => 0.42 - 0.22 * t, ao: 0, occludes: false, paint: ({ t }) => ({ m: 'light', s: 0.45 + 0.35 * t, glow: 0.3 }), skin }); }
}

/** Two streamers of pale gold silk with swallow tails. */
function streamers({ S }) {
  const list = [[[0.3, -0.6, 27.2], [1.6, -0.2, 29.6], [2.0, 0.2, 32.6], [2.2, 0.4, 35.8], [3.6, 0.4, 38.4], [6.0, 0.2, 39.6]], [[1.2, -0.2, 26.7], [4.4, 0.4, 27.0], [7.2, 0.8, 29.2], [8.6, 0.9, 32.4], [10.4, 0.9, 35.6], [13.4, 0.6, 37.6]]];
  list.forEach((pts, i) => {
    const sk = (p, { t }) => { const a = ss(0, 0.18, t); const b = ss(0.4, 0.75, t); return [['bow', 1 - a], [`rib${i + 1}a`, a * (1 - b)], [`rib${i + 1}b`, a * b]]; };
    S.sweep(`streamer ${i}`, { pts, seg: 22, sides: 6, round: 0.45, up: (t, tan) => across([Math.sin(t * 3.4 + i), -1.2, 0.3], tan), width: (t) => mix(0.5, 1.05, ss(0, 0.5, t)), thick: 0.2, ao: 0.4, paint: ({ side: x, t, top }) => ({ m: 'silk', s: 0.46 + 0.4 * ss(0.05, 0.6, t) + 0.16 * x - (top < 0 ? 0.12 : 0) - 0.3 * Math.max(0, Math.abs(x) - 0.85) }), skin: sk });
    const e = pts[pts.length - 1]; const d = unit(sub(e, pts[pts.length - 2])); const b = across([0, 0, 1], d);
    for (const m of [1, -1]) S.sweep(`swallow ${i}${m}`, { pts: [add(e, mul(b, 0.42 * m)), add(e, add(mul(d, 0.8), mul(b, 0.62 * m))), add(e, add(mul(d, 1.5), mul(b, 0.95 * m)))], seg: 4, sides: 4, round: 0.5, caps: false, up: [0, -1, 0.2], width: (t) => 0.62 * (1 - t ** 1.6) + 0.02, thick: 0.18, ao: 0.2, paint: () => ({ m: 'silk', s: 0.88 }), skin: () => [[`rib${i + 1}b`, 1]] });
  });
}

function halo({ S }) {
  const M = placeAt(J.halo, (() => { const [a, b] = [HALO_TILT[0] * DEG, HALO_TILT[1] * DEG]; return [[Math.cos(b), 0, -Math.sin(b)], [Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b)], [Math.cos(a) * Math.sin(b), -Math.sin(a), Math.cos(a) * Math.cos(b)]]; })());
  const skin = () => [['halo', 1]]; const paint = ({ top, side: x }) => ({ m: 'gold', s: 0.62 + 0.28 * top + 0.06 * x });
  S.sweep('halo', { pts: Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2.02; return M.p([Math.sin(a) * 9.6, -Math.cos(a) * 9.2, 0]); }), seg: 48, sides: 7, caps: false, up: M.n([0, 0, 1]), width: () => 0.52, thick: 0.52, ao: 0.2, occludes: false, paint, skin });
  const c = [1.6, 9.1, 1.0];
  S.sweep('halo link', { pts: Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2.06; return M.p(add(c, [Math.sin(a) * 1.2, 0, Math.cos(a) * 1.2])); }), seg: 16, sides: 6, caps: false, up: M.n([0, -1, 0]), width: () => 0.5, thick: 0.55, ao: 0.2, occludes: false, paint, skin });
}

/** Two pairs of wings: a painted skin inside a gold rim. */
const UP = { c: [9.6, 23.4], o: [[3.4, 17.0], [2.4, 20.4], [4.4, 24.9], [8.8, 28.7], [13.6, 32.0], [17.6, 35.9], [19.8, 37.6], [21.0, 36.3], [20.0, 30.8], [17.8, 25.8], [14.9, 22.2], [15.9, 20.0], [14.4, 17.6], [9.4, 16.5], [5.6, 16.4], [3.4, 17.0]] };
const LOW = { c: [8.6, 11.0], o: [[3.4, 15.7], [7.6, 15.4], [11.9, 13.0], [15.4, 9.8], [18.0, 6.0], [18.8, 3.9], [17.4, 2.9], [13.8, 4.6], [9.4, 7.0], [5.4, 9.2], [3.2, 12.2], [3.4, 15.7]] };
function wings({ S, K }) {
  for (const [k, m] of [['L', 1], ['R', -1]]) for (const [name, w, root] of [['wing', UP, J.wing.L], ['low', LOW, J.low.L]]) {
    const y = (x, z) => 6.6 + 0.34 * (x - 2.6) + (name === 'low' ? 0.5 : 0) - 0.5 * Math.sin(clamp((x - 2) / 17) * Math.PI) + 0.02 * (z - 18);
    const P = (x, z, o = 0) => [x * m, y(x, z) + o, z];
    const edge = (u) => spline(w.o, u); // the wing is star-shaped about `c`: the unit square goes onto the disc, and each ray of that out to the rim
    const polar = (u, v) => { const [a, b] = disc(u, v); return [((Math.atan2(b, a) / (Math.PI * 2)) % 1 + 1) % 1, Math.min(1, Math.hypot(a, b))]; };
    const at = (u, v) => { const [t, r] = polar(u, v); const [x, z] = lerp3([...w.c, 0], [...edge(t), 0], r); return P(x, z); };
    const skin = name === 'low' ? () => [[`low${k}`, 1]] : (p) => { const f = ss(8.5, 15.5, Math.abs(p[0]) * 0.8 + p[2] * 0.2 - 0.6); return [[`wing${k}`, 1 - f], [`tip${k}`, f]]; };
    K.sheet(`${name} ${k}`, {
      nu: 40, nv: 40, at, thick: () => 0.22, rim: 0, out: [0, -1, 0], tris: 900, error: 0.01, colour: 1.4, ao: 0.25, skin,
      paint: ({ u, v: v0, p }) => {
        const v = polar(u, v0)[1]; const d = Math.hypot(Math.abs(p[0]) - root[0], p[2] - root[2]) / (name === 'wing' ? 25 : 19.5); const h = clamp((d - 0.16) / 0.72);
        const white = Math.max(ss(0.7, 0.92, v) * (1 - ss(0.55, 0.85, d)), ss(0.34, 0.12, d));
        const vein = 0.05 * Math.cos(Math.atan2(p[2] - root[2], Math.abs(p[0]) - root[0]) * 22) * ss(0.1, 0.3, d);
        return { m: sky(mix(h, 0.72, white * 0.6), 12, 'w'), s: 0.74 + 0.22 * white + vein + 0.04 * Math.sin(d * 24) };
      },
    });
    S.sweep(`${name} rim ${k}`, { pts: Array.from({ length: 49 }, (_, i) => { const [x, z] = edge(i / 48); return P(x, z); }), seg: 52, sides: 5, caps: false, up: [0, -1, 0], width: () => 0.36, thick: 0.34, ao: 0.2, paint: ({ top }) => ({ m: 'gold', s: 0.74 + 0.16 * Math.abs(top) }), skin });
    const list = name === 'wing' ? [[8.4, 22.4, 1.1], [13.6, 26.0, 0.55], [6.2, 19.4, 0.5], [16.4, 31.0, 0.6], [11.4, 19.6, 0.5], [10.6, 27.6, 0.4]] : [[6.8, 12.4, 0.8], [11.8, 9.6, 0.5], [15.2, 6.8, 0.4]];
    list.forEach(([x, z, r], i) => { for (const sd of [1, -1]) K.star(`glint ${name} ${k}${i}${sd}`, { at: P(x, z, -0.17 * sd), out: [0, -sd, 0], up: [0, 0, 1], r, inner: 0.22, points: 4, h: 0.04, m: 'light', s: 1, glow: 0.35, back: false, skin }); });
  }
}

function motes({ K }) {
  [[-15.5, -3, 23.5, 0.8, 0], [-17.4, 2, 13.2, 0.5, 0], [-13.0, -5, 5.4, 0.55, 0], [-14.6, 0, 31, 0.45, 0], [15.6, -4, 24.4, 0.75, 1], [18.6, -2, 15.6, 0.85, 1], [9.6, -7, 5.2, 0.6, 1], [15.4, 2, 33.6, 0.5, 1], [16.6, -5, 11.0, 0.4, 1]].forEach(([x, y, z, r, k], i) => K.star(`mote ${i}`, { at: [x, y, z], out: [0.3, -1, 0.1], up: [0, 0, 1], r, inner: 0.4, points: 4, h: r * 0.42, m: 'light', s: 0.7, lo: 0.3, glow: 0.45, skin: () => [[`motes${k + 1}`, 1]] }));
}

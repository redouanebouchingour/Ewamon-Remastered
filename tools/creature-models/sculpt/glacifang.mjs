// Glacifang (Dragon / Ice, the frost hatchling): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a white-blue drake on all fours, its big head low and forward, a grin full of cream teeth and slanted green eyes under
// a hard brow; two pale curved horns, small crest spikes between them and jagged frills at the cheeks; frost bubbling off its breath; ice
// in cracked cream cells over the shoulders and thighs, a grey-green belly in bands, white claws; a sheaf of tall crystals between the
// shoulders and a file of small ones down the back; two bat wings on high wrists, each with a spur, cream and sky blue in front,
// lilac and aqua behind; a thick tail that swings up behind it, bristling with ice, into a frond of crystal blades.
// The stance is the game's: facing -Y, all four feet planted, the tail to its left.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { claw, dragonEyes, eyeFrames, fangs, gums, halfAt, jawOf, lidOf, out, pair } from './budwing.mjs';
import { batwing, coat, over } from './scalewisp.mjs';
import { SIDES, chainW, kit, mouthOf, shard, sideOf, skinBy } from './lib/kit.mjs';

export const RAMPS = {
  skin: [[0, '#142c58'], [0.2, '#2c5890'], [0.4, '#5084ba'], [0.58, '#84b2da'], [0.76, '#bcdaee'], [0.9, '#ebf4f6'], [1, '#fffef6']],
  cell: [[0, '#6c98c8'], [0.35, '#b4d2ea'], [0.65, '#e8f2f4'], [1, '#fffef2']],
  belly: [[0, '#2c4458'], [0.35, '#64808e'], [0.65, '#94acb2'], [0.88, '#bcced0'], [1, '#e0ecea']],
  ice: [[0, '#1a58b0'], [0.25, '#2c8cdc'], [0.5, '#64c0f0'], [0.75, '#b0ecfa'], [1, '#ffffff']],
  web: [[0, '#4478b0'], [0.3, '#80b6dc'], [0.6, '#c4e6f2'], [0.85, '#f2faf4'], [1, '#fffcea']],
  lilac: [[0, '#6460ac'], [0.3, '#9c96d2'], [0.6, '#aadcea'], [0.85, '#ccf2f4'], [1, '#f4ffff']],
  horn: [[0, '#2c5486'], [0.35, '#6c98c4'], [0.65, '#acd0e8'], [1, '#f2fbff']],
  eye: [[0, '#0e5a18'], [0.4, '#2ca42c'], [0.75, '#6cdc4c'], [1, '#c8f89c']],
  bone: [[0, '#a89068'], [0.5, '#f0e0b8'], [1, '#fffcec']],
  ink: [[0, '#081424'], [0.6, '#162e50'], [1, '#3c6494']],
  white: [[0, '#a8b8c8'], [1, '#ffffff']],
  mouth: [[0, '#500c14'], [0.5, '#b03840'], [1, '#f08c84']],
  tongue: [[0, '#b83c48'], [1, '#ffa8a4']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const FEET = { FL: [1, -0.7], FR: [-1, 0.8], BL: [1, 0.7], BR: [-1, -0.7] };
export const LEG = Object.fromEntries(Object.entries(FEET).map(([n, [o, d]]) => {
  const q = n[0] === 'F' ? [[3.9, -5.0, 11.2], [6.4, -3.6, 7.2], [6.6, -5.6, 3.2]] : [[3.9, 6.2, 11.2], [6.6, 3.4, 7.6], [6.6, 7.2, 3.6]];
  const [hip, knee, ankle] = q.map(([x, y, z], i) => [o * x, y + d * [0, 0.5, 1][i], z]); return [n, { hip, knee, ankle }];
}));
export const HEAD = { at: [0, -13.0, 17.0], pitch: 4, k: 2.02 };
const c0 = Math.cos(HEAD.pitch * DEG); const s0 = Math.sin(HEAD.pitch * DEG);
const headPlace = placeAt(HEAD.at, [[1, 0, 0], [0, c0, s0], [0, -s0, c0]], HEAD.k);
export const EYE_R = [2.6, 1.1, 2.1];
export const EYES = eyeFrames(headPlace, [1.98, -2.12, 0.36], [0.56, -0.82, 0.16], 19);
export const TAIL = [[0, 9.0, 11.4], [1.2, 14.2, 9.8], [5.0, 18.6, 10.0], [9.8, 20.4, 13.8], [12.2, 20.2, 20.0], [11.4, 19.6, 26.4], [8.0, 19.0, 31.4]];
const TAIL_R = [3.4, 3.1, 2.5, 2.05, 1.7, 1.25, 0.3];
export const TAIL_JOINTS = 5;
const WING = { S: [3.2, -1.8, 16.4], E: [8.8, 1.2, 20.6], W: [7.6, 2.8, 29.6], tips: [[25.4, 9.4, 37.6], [24.2, 9.4, 25.6], [17.2, 7.6, 18.0]], B: [3.6, 5.4, 13.4], thumb: [4.6, 1.6, 33.4] };
export const PUFF = headPlace.p([0, -5.8, -1.6]);
export const J = {
  body: [0, 1.4, 11.4], chest: [0, -2.4, 12.6], head: [0, -7.8, 15.4], jaw: headPlace.p([0, -0.6, -1.4]), eye: { L: EYES.L.at, R: EYES.R.at },
  wing: { L: WING.S, R: [-WING.S[0], WING.S[1], WING.S[2]] }, wing2: { L: WING.W, R: [-WING.W[0], WING.W[1], WING.W[2]] },
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92)),
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', cone([0, 2.0, 11.6], [0, 7.0, 11.4], 4.8, 4.4)], ['chest', cone([0, -5.4, 12.8], [0, -2.6, 12.6], 5.0, 5.0)], ['head', cone([0, -9.4, 15.8], [0, -12.6, 17.0], 3.6, 4.4)],
  ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, 3.0, 2.3)], [`shin${n}`, cone(l.knee, l.ankle, 2.1, 1.7)], [`foot${n}`, cone(l.ankle, add(l.ankle, [0, -1.6, -1.8]), 1.7, 1.6)]]),
];
const bodyW = skinBy(BONES, 1.9); const headW = () => [['head', 1]]; const tailW = (t) => chainW('tail', TAIL_JOINTS, 'body', t);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS); const R = rng(5188);
  body(S, R); feet(S); head(S, R); tail(S, R); puffs(S);
  for (const s of SIDES) batwing(S, K, s, { ...WING, bow: [[-2.6, -0.4, 2.8], [0.2, 0, 1.4], [0.8, 0, 0.4]], r: [1.55, 1.15, 1.05, 0.66], tris: 1500, cut: 0.24, thumbM: 'horn', tone: -0.1, paint: iceWeb });
  return S.finish({ aoGain: 0.8, lift: 0.16, cull: 0.003 });
}

/** The web of an ice wing: streaks of light down each panel, cream and sky in front, lilac and aqua behind. */
export function iceWeb({ i, x, v, back }) {
  const rib = Math.min(x, 1 - x); const streak = 0.16 * ss(0.35, 1, Math.sin(x * 15 + i * 2 + v * 2.4)) * ss(0.16, 0.4, v) * ss(1, 0.72, v);
  return back ? { m: 'lilac', s: 0.26 + 0.42 * ss(0.25, 0.8, v + 0.25 * Math.sin(x * 5 + i)) + streak - 0.12 * ss(0.12, 0, rib) } : { m: 'web', s: 0.36 + 0.4 * ss(0.05, 0.6, x) * ss(0.1, 0.5, v) + 1.8 * streak - 0.24 * ss(0.14, 0, rib) - (i === 2 ? 0.12 : 0) };
}

function body(S, R) {
  const f = field([-9.8, -13.2, 1.6], [9.8, 14.0, 22.0], 0.24);
  f.add(ell([5.1, 5.0, 5.1], [0, -4.4, 12.6])); f.add(ell([4.5, 6.0, 4.6], [0, 1.8, 12.0]), 2.4); f.add(ell([4.7, 4.8, 4.7], [0, 6.8, 11.6]), 2.2); f.add(cone([0, -6.6, 14.2], [0, -11.0, 16.8], 4.1, 3.5), 1.8);
  for (const s of SIDES) f.add(ell([1.9, 2.4, 2.0], [sideOf(s) * 2.8, -1.6, 15.8]), 1.4);
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.hip[0]); const B = n[0] === 'B';
    f.add(ell([2.3, B ? 3.7 : 3.1, B ? 4.6 : 4.1], add(lerp3(l.hip, l.knee, 0.42), [o * 0.1, 0.1, 0.3]), [[1, 0, 0], unit([0, 1, B ? 0.55 : -0.2]), unit([0, B ? -0.55 : 0.2, 1])]), 0.7);
    f.add(cone(l.knee, l.ankle, 2.0, 1.6), 0.6); f.add(ell([1.6, 1.7, 1.9], add(lerp3(l.knee, l.ankle, 0.3), [0, 0.2, 0.1])), 0.4);
  }
  S.surface('body', f, { tris: 4000, crease: 1.0, ao: 0.36, whole: true, skin: bodyW, paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.6 + 0.26 * n[2] - 0.75 * cav + 0.22 * (ridge - 0.2) - 0.1 * ss(7, 3, p[2]) * (Math.abs(p[0]) < 5 ? 1 : 0) - 0.1 * ss(4.4, 5.6, Math.abs(p[0])) * ss(5.5, 7.5, p[2]) }) });
  const wide = (y) => spline1([1.8, 2.9, 3.6, 3.4, 3.0, 2.2], clamp((y + 11) / 17)); const row = (x, y) => { const q = (y + 0.08 * x * x + 30) / 2.0; return q - Math.floor(q); };
  over(S, 'belly', f, { lo: [-4.4, -11.6, 5.6], hi: [4.4, 7.2, 15.6], keep: (x, y, z) => Math.max((Math.abs(x) - wide(y)) * 0.8, z - 12.6 - 0.24 * (-y - 5), -11.0 - y, y - 6.4), step: (x, y) => row(x, y), depth: 0.22, tris: 1200, skin: bodyW, paint: (p, n, { cav }) => { const r = row(p[0], p[1]); return { m: 'belly', s: 0.74 - 0.2 * r - 0.4 * ss(0.88, 0.97, r) - 0.34 * ss(0.05, 0, r) - 0.3 * cav }; } });
  coat(S, 'back scales', f, { axis: [[0, -9.6, 15.4], [0, -4.4, 13.0], [0, 2, 12.4], [0, 9.6, 11.6]], rows: 14, from: 0.08, to: 0.98, around: [-104, 104], per: 9, size: [0.82, 1.35], lift: 0.05, skin: bodyW, s: 0.72, ao: 0.6, keep: (p, n) => n[2] > -0.2 && !(Math.abs(p[0]) > 4.8 && p[2] < 12.6) });
  // cracked cream cells over the shoulders and the thighs
  for (const [n, l] of Object.entries(LEG)) { const o = Math.sign(l.hip[0]); coat(S, `cells ${n}`, f, { axis: [add(l.hip, [0, n[0] === 'B' ? 1.6 : -0.6, 2.6]), lerp3(l.hip, l.knee, 0.55), add(l.knee, [-o * 0.6, 0, -0.8])], rows: 9, to: 0.6, around: [-84, 84], per: 7, up: [o, 0, 0.12], size: [0.82, 1.12], lift: 0.05, bend: 5, point: 0.8, m: 'cell', skin: bodyW, s: 0.52, ao: 0.5, keep: (p) => Math.abs(p[0]) > 4.6 }); }
  // the crystals: a sheaf between the shoulders, then a file down the spine
  const put = (nm, x, y, d, L, W, tone = 0) => { const h = out(f, [x * 0.6, y, 12.4], [x * 0.4, 0, 1]); shard(S, nm, { at: add(h.p, mul(h.n, -0.7)), dir: d, out: [0, -1, 0.2], L, W, flat: 0.72, n: 6, tone: tone - 0.12, skin: bodyW }, R); };
  [[0, -2.6, [0.02, 0.24, 1], 12.6, 2.1, 0.06], [1.9, -3.4, [0.24, 0.1, 1], 9.2, 1.7], [-1.9, -3.4, [-0.24, 0.1, 1], 9.8, 1.7], [0.6, -5.8, [0.08, -0.12, 1], 7.2, 1.45], [2.8, -1.2, [0.5, 0.42, 1], 7.0, 1.4], [-2.8, -1.2, [-0.5, 0.42, 1], 6.6, 1.4], [0, 0.6, [0, 0.72, 1], 8.6, 1.6], [-0.9, -7.4, [-0.1, -0.2, 1], 4.6, 1.1], [1.8, 0.8, [0.4, 0.9, 1], 5.4, 1.2], [-1.8, 0.8, [-0.4, 0.9, 1], 5.2, 1.2]].forEach(([x, y, d, L, W, t], i) => put(`crystal ${i}`, x, y, d, L, W, t));
  for (let i = 0; i < 5; i++) put(`spine ice ${i}`, i % 2 ? 0.5 : -0.5, mix(2.8, 9.6, i / 4), [i % 2 ? 0.12 : -0.12, 0.7, 1], 4.0 - 0.25 * i, 1.15, 0.02);
  return f;
}

function feet(S) {
  const T = [-1.7, -0.58, 0.58, 1.7];
  const f = field([-3.6, -5.0, -0.4], [3.6, 3.2, 4.8], 0.18); f.add(cone([0, 0.2, 3.6], [0, 0, 1.7], 1.2, 1.8)); f.add(ell([2.3, 2.3, 1.45], [0, -0.7, 1.4]), 0.8); for (const x of T) f.add(cone([x * 0.8, -1.6, 1.2], [x * 1.16, -3.3 + Math.abs(x) * 0.3, 0.85], 0.86, 0.72), 0.16); f.sub(rbox([6, 8, 2], [0, 0, -2], 0.05), 0.15);
  const g = field([-3.6, -6.4, -0.2], [3.6, -1.4, 2.2], 0.12); for (const x of T) claw(g, [x * 1.16, -3.6 + Math.abs(x) * 0.3, 0.95], unit([x * 0.1, -1, 0]), 1.8, 0.56);
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.ankle[0]); const a = o * 12 * DEG; const place = placeAt([l.ankle[0], l.ankle[1], 0], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], 1.04); const skin = (p) => { const w = ss(4.2, 2.4, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; };
    S.surface(`foot ${n}`, f, { tris: 440, place, skin, ao: 0.4, crease: 0.6, paint: (p, m, { cav }) => ({ m: 'skin', s: 0.64 - 0.75 * cav + 0.2 * m[2] }) });
    S.surface(`claws ${n}`, g, { tris: 120, place, skin, ao: 0.2, paint: (p, m) => ({ m: 'cell', s: 0.8 + 0.2 * m[2] }) });
  }
}

const lipZ = (x) => -1.45 + 0.075 * x * x;
function head(S, R) {
  const f = field([-4.6, -7.0, -4.0], [4.6, 4.0, 4.2], 0.115); const H = headPlace;
  f.add(ell([2.95, 2.8, 2.45], [0, 0.4, 0.5])); f.add(ell([2.9, 2.3, 1.75], [0, -0.3, -0.75]), 0.9);
  f.add(cone([0, -1.4, -0.5], [0, -4.0, -0.8], 2.15, 1.7), 0.8); f.add(rbox([1.5, 0.9, 0.9], [0, -4.5, -0.6], 0.7), 0.5);
  f.add(cone([0, -1.2, 1.4], [0, -4.6, 0.15], 1.1, 0.75), 0.7);
  f.add(both(cone([0.8, -3.3, 0.95], [2.7, -1.0, 1.9], 0.36, 0.5)), 0.4); f.add(both(ell([0.4, 0.4, 0.3], [0.78, -5.2, -0.1])), 0.25); f.add(both(lidOf(EYES, EYE_R, HEAD.k)), 0.16);
  f.sub(both(ell([0.14, 0.3, 0.12], [0.84, -5.5, -0.06], [unit([1, 0.5, 0.5]), unit([-0.4, 1, 0]), unit([-0.5, -0.2, 1])])), 0.08);
  const yc = -1.8; const xc = halfAt(f, lipZ, yc) - 0.14;
  const mouth = mouthOf(f, { lipZ, xc, yc, yb: 0.1, deep: 1.5 }); mouth.carve(); const gum = gums(mouth, lipZ, 0.1);
  S.surface('head', f, {
    tris: 3400, place: H, whole: true, crease: 0.55, ao: 0.3, error: 0.02, colour: 1.3, skin: headW,
    paint: (p, n, { cav, ridge }) => {
      const inn = gum(p, n); if (inn) return inn;
      const a = Math.abs(p[0]); if (Math.hypot((a - 0.85) / 0.2, (p[1] + 5.35) / 0.32, (p[2] + 0.07) / 0.13) < 1) return { m: 'ink', s: 0.3 };
      const brow = ss(1.0, 0.4, Math.hypot((a - 1.8) / 1.3, (p[2] - 1.45 - 0.5 * (a - 1.8)) / 0.5)) * ss(-0.4, -1.4, p[1]);
      const crack = p[1] < -0.6 && p[2] > 0.4 ? 0.12 * ss(0.8, 1, Math.sin((p[2] + 0.4 * p[1]) * 5.4 + 1.6 * Math.sin(a * 3))) : 0;
      return { m: 'skin', s: 0.68 + 0.24 * n[2] + 0.18 * brow - 0.75 * cav + 0.22 * (ridge - 0.25) - crack - 0.12 * ss(-1.2, -2.8, p[2]) - 0.1 * ss(0.8, 3.0, p[1]) };
    },
  });
  jawOf(S, mouth, lipZ, { yc, deep: 1.5, place: H, fur: 'skin', tone: 0.62, tris: 1000 });
  fangs(S, mouth, lipZ, H, HEAD.k, pair([[10, 0.5, 0.17, 1], [24, 0.72, 0.2, 1], [40, 0.55, 0.18, 1], [56, 0.6, 0.18, 1], [17, 0.5, 0.17, 0], [32, 0.65, 0.18, 0], [48, 0.45, 0.16, 0]]), { inset: 0.36 });
  dragonEyes(S, EYES, { r: EYE_R, brow: (x) => 0.5 + 0.38 * x, slit: 0.15, lash: 0.26, glow: 0.16 });
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => H.p([p[0] * o, p[1], p[2]]);
    S.sweep(`horn ${s}`, { pts: [[1.6, 0.1, 2.1], [2.3, 0.7, 3.5], [2.7, 1.6, 4.7], [2.5, 2.4, 6.4]].map(X), seg: 12, sides: 7, up: [0, -1, 0.3], width: (t) => HEAD.k * 0.72 * (1 - 0.95 * t ** 1.3), bump: (t) => 0.07 * ss(0.4, 1, (t * 7) % 1), ao: 0.3, paint: ({ t, top }) => ({ m: 'horn', s: 0.46 + 0.34 * t + 0.16 * top - 0.14 * ss(0.2, 0, (t * 7) % 1) }), skin: headW });
    // frills of ice at the cheek, laid back
    [[[2.5, 0.6, 1.0], [0.9, 0.9, 0.5], 2.5, 0.52], [[2.65, 0.5, 0.0], [1, 0.95, 0.05], 2.9, 0.56], [[2.55, 0.5, -0.95], [0.95, 0.95, -0.35], 2.4, 0.5], [[2.1, 0.5, -1.8], [0.7, 0.95, -0.6], 1.7, 0.42]].forEach(([a, d, L, W], i) => shard(S, `frill ${s}${i}`, { at: X(a), dir: H.n([d[0] * o, d[1], d[2]]), out: H.n([o * 0.4, -0.8, 0.3]), L: L * HEAD.k, W: W * HEAD.k, flat: 0.5, n: 5, m: 'horn', tone: 0.1, skin: headW }, R));
  }
  // the crest: short crystals from between the brows back
  for (let i = 0; i < 5; i++) { const a = mix(-30, 88, i / 4) * DEG; const h = out(f, [0, 0.4, 0.4], [0, Math.sin(a), Math.cos(a)]); shard(S, `crest ${i}`, { at: H.p(add(h.p, mul(h.n, -0.2))), dir: H.n(unit(add(h.n, [0, 0.55 * Math.cos(a), -0.55 * Math.sin(a)]))), out: H.n([0, -1, 0.3]), L: [2.4, 3.6, 4.0, 3.6, 3.2][i], W: 0.8, flat: 0.8, n: 5, skin: headW }, R); }
}

function tail(S, R) {
  const rad = (t) => spline1(TAIL_R, t); const seg = 46; const sides = 12;
  const frame = (t) => { const c = spline(TAIL, t); const tan = unit(sub(spline(TAIL, Math.min(1, t + 0.01)), spline(TAIL, Math.max(0, t - 0.01)))); const k = ss(0.2, 0.5, t); const n = across(add(mul([0, 0, 1], 1 - k), mul(unit(sub(c, [4, 16.5, 22])), k)), tan); return { c, tan, n, b: cross(tan, n) }; };
  S.sweep('tail', { pts: TAIL, seg, sides, weave: true, up: [0, 0, 1], width: rad, ao: 0.4, skin: (p, { t }) => tailW(t), paint: ({ t, a, n }) => { const i = Math.round(t * seg); const j = Math.round((a / (Math.PI * 2)) * sides); const f = frame(t); return dot(n, f.n) < -0.62 && t < 0.7 ? { m: 'belly', s: 0.58 + 0.14 * n[2] - (i % 2 ? 0.12 : 0) } : { m: 'skin', s: 0.62 + 0.18 * n[2] + ((i + j) % 2 ? 0.08 : -0.08) }; } });
  for (let i = 0; i < 9; i++) for (const k of i % 2 ? [0] : [1, -1]) { const t = mix(0.05, 0.66, i / 8); const f = frame(t); const d = unit(add(add(f.n, mul(f.b, k * 0.55)), mul(f.tan, 0.6))); shard(S, `tail ice ${i}${k}`, { at: add(f.c, mul(unit(add(f.n, mul(f.b, k * 0.55))), rad(t) * 0.8)), dir: d, out: f.tan, L: 3.5 - 0.12 * i, W: 0.95 - 0.04 * i, flat: 0.8, n: 5, skin: () => tailW(t) }, R); }
  // the frond: crystal blades in a feather round the tip
  for (let i = 0; i < 6; i++) { const t = mix(0.7, 0.97, i / 5); const f = frame(t); const L = 7.4 * Math.sin(Math.PI * mix(0.3, 0.86, i / 5)); for (const [k, d] of [[0, f.n], [1, unit(add(f.b, mul(f.n, 0.2)))], [2, unit(add(mul(f.b, -1), mul(f.n, 0.2)))]]) { if (k && i === 5) continue; shard(S, `blade ${i}${k}`, { at: add(f.c, mul(d, rad(t) * 0.5)), dir: unit(add(d, mul(f.tan, 1.2 + 0.1 * i))), out: k ? f.n : f.b, L, W: 0.86, flat: 0.5, n: 5, girdle: 0.36, tone: 0.04, skin: () => tailW(t) }, R); } }
}

/** Its breath: bubbles of frost on two joints before the mouth, drawn in until the rig lets them out. */
export function puffs(S, at = PUFF, k = 1) {
  if (process.env.LOOK) return;
  [[0.6, -1.6, -1.2, 0.9, 1], [-1.8, -2.4, -0.6, 0.7, 2], [2.4, -2.8, -0.8, 0.6, 2], [-0.4, -4.2, -1.0, 1.0, 1], [-3.0, -4.4, -1.4, 0.5, 1], [2.0, -5.2, -0.4, 0.66, 2], [-1.4, -6.0, -0.2, 0.5, 1]].forEach(([x, y, z, r, j], i) => {
    const c = add(at, mul([x, y, z], k)); const f = field(sub(c, [r * k + 0.4, r * k + 0.4, r * k + 0.4]), add(c, [r * k + 0.4, r * k + 0.4, r * k + 0.4]), 0.2 * k); f.add(ell([r * k, r * k, r * k], c));
    S.surface(`puff ${i}`, f, { tris: 60, ao: 0, occludes: false, skin: () => [[`puff${j}`, 1]], paint: (p, n) => { const g = dot(n, unit([-0.3, -0.5, 0.8])); return { m: 'ice', s: g > 0.8 ? 1 : 0.56 + 0.3 * (1 - Math.abs(n[1])), glow: 0.12 }; } });
  });
}

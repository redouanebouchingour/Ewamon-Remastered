// Frofloe (Ice, Slushpup grown): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a great wolf of ice, stalking low on wide-set forelegs; glacier blue over the back and the skull, near white on muzzle, cheeks, brows, legs and
// belly; a scowl of white brows over narrow eyes of cyan light, pale strokes up the forehead; round the face a mane of ice shards, twice as long on top, a
// beard of them under the jaw; a second cluster on each shoulder; shards at elbows and hocks, claws of ice; a plume of a tail that curls up and over; crystals
// of frost adrift around it. The art turns the head and crouches; the model stands square, facing -Y.
import { DEG, add, both, cone, ell, field, lerp3, mix, mul, rbox, rng, sculpture, ss, unit } from '../src/sculpt.mjs';
import { SIDES, decal, shard, sideOf, skinBy, snap } from './lib/kit.mjs';
import { brush, foxEar, glassEye, openMouth, pelt, shag } from './lib/kit2.mjs';
import { eyeFrame, hair, headFrame, inkLine } from './shiveruff.mjs';

const RAMPS = {
  fur: [[0, '#1d3c5c'], [0.18, '#3a6088'], [0.36, '#5b90b2'], [0.54, '#86bed4'], [0.7, '#acd4e4'], [0.86, '#dcf3fa'], [1, '#fbffff']],
  ice: [[0, '#234e78'], [0.25, '#4a82ac'], [0.5, '#84bcd6'], [0.75, '#bce4f0'], [1, '#f6ffff']],
  ear: [[0, '#2f567e'], [0.5, '#5b8cae'], [1, '#a0d0e2']],
  ink: [[0, '#0a1420'], [0.6, '#1c3048'], [1, '#5c88a8']],
  eye: [[0, '#0c3c78'], [0.4, '#1c84d4'], [0.75, '#48ccff'], [1, '#d8faff']],
  white: [[0, '#8fb2c8'], [0.5, '#e2f2f8'], [1, '#ffffff']],
  mouth: [[0, '#4a1226'], [0.5, '#a83450'], [1, '#ea7288']],
  tongue: [[0, '#8c3450'], [0.6, '#dc6c82'], [1, '#ffa8b0']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const FEET = ['FL', 'FR', 'BL', 'BR'];
export const LEG = Object.fromEntries(FEET.map((n) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -0.9, FR: 0.9, BL: 1.0, BR: -1.0 }[n]; const q = n[0] === 'F' ? { hip: [4.6, -5.4, 16.6], knee: [6.6, -4.6 + d * 0.5, 10.4], ankle: [7.4, -7.0 + d, 3.6] } : { hip: [4.2, 8.6, 16.6], knee: [5.6, 6.0 + d * 0.5, 10.6], ankle: [5.8, 11.2 + d, 4.8] }; return [n, Object.fromEntries(Object.entries(q).map(([k, p]) => [k, [o * p[0], p[1], p[2]]]))]; }));
export const PIVOT = [0, 1.5, 18];
export const HEAD = { at: [0, -14.2, 24.4], pitch: 0, k: 2.0 };
const H = headFrame(HEAD); const hl = H.back;
const HF = (() => {
  const f = field([-5.6, -6.8, -5.0], [5.6, 5.0, 4.8], 0.12);
  f.add(ell([3.7, 3.5, 3.0], [0, 0.6, 0.6])); f.add(both(ell([1.9, 2.1, 1.6], [2.0, -0.3, -0.7])), 1.0); f.add(ell([2.8, 2.6, 2.4], [0, 1.2, -1.1]), 1.0);
  f.add(cone([0, -1.4, -0.5], [0, -3.95, -1.05], 2.2, 1.32), 1.0); f.add(both(ell([0.8, 0.9, 0.66], [0.6, -4.3, -1.12])), 0.35); f.add(ell([0.9, 0.9, 0.55], [0, -3.9, -2.05]), 0.5);
  f.add(both(cone([0.55, -3.0, 0.35], [2.35, -2.1, 1.35], 0.42, 0.45)), 0.6);                       // the scowl
  return f;
})();
const lipZ = (x, y) => -1.62 - 0.06 * Math.abs(x) + 0.03 * (y + 4) * -1;
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [1.72, 0.42], { sink: 0.0, tilt: 20, flat: 0.25, side: 0.85 })]));
const ER = [2.25, 1.7];
for (const s of SIDES) HF.add(ell([0.95, 0.18, 0.7], EYES[s].local.at, EYES[s].local.axes), 0.3);
export const JAW = { hinge: [-1.0, -1.6], open: 25 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 1.3, yc: -2.3, yb: -1.6, dome: [0.45, 0.4], wall: 0.28 });
for (const [a, b, c, w] of [[[2.7, -0.9, 0.5], [4.1, 0.2, 0.5], [4.9, 1.6, 0.7], 0.75], [[2.5, -1.1, -0.4], [4.2, -0.3, -0.8], [5.2, 1.0, -1.0], 0.9], [[2.3, -1.2, -1.2], [3.7, -0.7, -2.1], [4.5, 0.4, -2.8], 0.85], [[1.7, -1.3, -1.8], [2.6, -1.0, -2.8], [3.0, -0.2, -3.6], 0.7]]) HF.add(both(hair([a, b, c], w, [0.75, -0.8, 0.15], 2.2, 0.95)), 0.25);
export const TAIL = [[0.2, 11.6, 20.8], [1.2, 15.0, 21.2], [3.0, 18.8, 24.0], [4.2, 20.4, 29.0], [4.2, 18.4, 34.2], [3.0, 13.6, 37.0], [1.8, 8.8, 36.6]];
export const J = {
  body: [0, 3.6, 18.2], chest: [0, -3.6, 19.8], head: [0, -9.8, 22.6], jaw: H.p([0, ...JAW.hinge]), ear: { L: H.p([2.2, 0.3, 2.55]), R: H.p([-2.2, 0.3, 2.55]) },
  maneT: [0, -8.8, 26.0], maneB: [0, -10.0, 18.0], maneS: { L: [4.6, -8.8, 22.0], R: [-4.6, -8.8, 22.0] }, plate: { L: [5.6, -3.2, 21.0], R: [-5.6, -3.2, 21.0] },
  tail: [TAIL[0], [3.0, 18.8, 24.0], [4.2, 18.8, 33.4], [2.6, 12.4, 37.0]], bits: { L: [14, -2, 22], R: [-14, -2, 24] },
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const bodyW = skinBy([
  ['body', ell([4.8, 5.4, 5.0], [0, 8.0, 18.6])], ['chest', ell([5.4, 6.0, 6.4], [0, -4.8, 19.2])],
  ...FEET.flatMap((n) => [[`leg${n}`, cone(add(LEG[n].hip, [0, 0, -1.4]), LEG[n].knee, 2.7, 2.1)], [`shin${n}`, cone(LEG[n].knee, add(LEG[n].ankle, [0, 0, 1.4]), 2.0, 1.6)], [`foot${n}`, ell([2.0, 2.4, 1.8], add(LEG[n].ankle, [0, -0.6, -1.8]))]]),
], 1.8);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(6121);
  const f = body(S, R); head(S, R); mane(S, R); plates(S, R, f); brush(S, 'tail', R, { pts: TAIL, radii: [1.5, 2.3, 3.2, 3.5, 2.9, 1.7, 0.1], n: 4, dip: 0.52, rows: 8, per: 6, W: 1.35, flow: 0.28, dark: 'fur', light: 'fur', y: [1, 0, 0.1] }); bits(S, R);
  return S.finish({ aoGain: 0.5, lift: 0.14, cull: 0.003 });
}

/** The coat: glacier blue along the back, running out in strokes into the pale flanks, belly and legs. */
const coat = (p, n, { cav, ridge }) => {
  const st = Math.sin(p[1] * 2.3 + 1.5 * Math.sin(p[2] * 0.8)) * Math.sin(p[2] * 1.5 + p[0]); const top = ss(0.05, 0.62, n[2] + 0.22 * st) * ss(15.5, 19.5, p[2]); const leg = ss(15, 11, p[2]);
  const inner = ss(0.2, -0.75, n[0] * Math.sign(p[0] || 1)) * leg; return { m: 'fur', s: 0.94 - 0.4 * top - 0.6 * cav + 0.16 * (ridge - 0.25) - 0.26 * ss(0.0, -0.9, n[2]) - 0.2 * inner - 0.14 * ss(0.4, 1, n[1]) * leg + 0.05 * st };
};

/** A paw's own ground plan: x across it, y back from the toes, z up, turned a little outwards. */
const pawAt = (n) => { const o = Math.sign(LEG[n].hip[0]); const t = o * (n[0] === 'F' ? 12 : 8) * DEG; const a = LEG[n].ankle; return (x, y, z) => [a[0] + x * Math.cos(t) - y * Math.sin(t), a[1] + x * Math.sin(t) + y * Math.cos(t), z]; };

function body(S, R) {
  const f = field([-13, -16, -0.5], [13, 18, 30], 0.23);
  f.add(ell([5.9, 6.4, 6.8], [0, -4.4, 19.0])); f.add(ell([4.6, 6.6, 4.9], [0, 3.0, 18.4]), 2.6); f.add(ell([4.9, 5.2, 5.2], [0, 9.0, 18.6]), 2.4); f.add(cone([0, -6.6, 21.4], [0, -11.4, 23.8], 4.7, 3.8), 1.8);
  for (const n of FEET) { const q = LEG[n]; const o = Math.sign(q.hip[0]); if (n[0] === 'F') f.add(cone(q.hip, q.knee, 3.4, 2.6), 1.2); else { f.add(ell([2.9, 4.4, 5.2], add(q.hip, [o * 0.5, -0.8, -1.0])), 1.0); f.add(cone(add(q.hip, [0, -1.2, -2.4]), q.knee, 3.1, 2.2), 1.0); } f.add(cone(q.knee, q.ankle, n[0] === 'F' ? 2.4 : 2.1, n[0] === 'F' ? 1.9 : 1.55), 0.7); }
  // the paws belong to the same skin: broad, four toes, claws of ice
  for (const n of FEET) { const q = pawAt(n); const k = n[0] === 'F' ? 1.3 : 1.12; f.add(ell([2.05 * k, 2.4 * k, 1.5 * k], q(0, -0.9, 1.3 * k)), 0.9); f.add(cone(LEG[n].ankle, q(0, 0.1 * k, 1.7 * k), n[0] === 'F' ? 2.1 : 1.6, n[0] === 'F' ? 2.2 : 1.8), 0.9); for (const x of [-1.5, -0.52, 0.52, 1.5]) f.add(ell([0.66 * k, 1.15 * k, 0.9 * k], q(x * k, (-2.7 + 0.24 * x * x) * k, 0.95 * k)), 0.14); }
  f.sub(rbox([30, 40, 3], [0, 0, -3], 0.05), 0.2);
  pelt(f, [1, -1].flatMap((o) => [[5.0, 5.0, 21.8, 0.15, 0.8, -0.9, 7.4, 1.8], [5.6, 9.0, 17.0, 0.02, 0.5, -1, 6.2, 1.5], [4.8, 11.6, 18.6, 0, 0.35, -1, 6.0, 1.4], [2.2, 13.4, 20.0, 0, 0.3, -1, 5.6, 1.6], [5.2, 0.6, 20.6, 0.15, 0.9, -0.8, 7.4, 1.9], [4.6, 2.6, 16.6, 0.05, 0.9, -0.7, 6.0, 1.7], [2.2, 3.6, 23.4, 0.1, 1, -0.2, 6.6, 1.7]].map(([x, y, z, dx, dy, dz, L, W]) => [[x * o, y, z], [dx * o, dy, dz], L * (o > 0 ? 1 : 0.9), W])), { k: 0.8, flat: 3.4, lift: 0.4 });
  S.surface('body', f, { tris: 6000, crease: 0.9, ao: 0.32, colour: 1.1, error: 0.03, whole: true, skin: bodyW, paint: coat });
  // hair that hangs free: under the belly, down the backs of the thighs; combed strokes over the back and the haunches
  let k = 0; for (const o of [1, -1]) for (const [x, y, z, dx, dy, dz, L, W] of [[2.4, 2.4, 14.0, 0.1, 0.8, -0.9, 4.2, 1.1], [2.8, -1.0, 13.6, 0.1, 0.7, -1, 4.4, 1.2], [1.2, 5.2, 14.0, 0.0, 0.8, -0.8, 3.8, 1.0], [5.6, 10.4, 13.0, 0.1, 0.8, -1, 4.2, 1.05], [5.2, 12.2, 15.8, 0.05, 0.7, -1, 4.4, 1.1]]) shag(S, `hang ${k++}`, f, { at: [x * o, y, z], flow: [dx * o, dy, dz], L, W, n: 3, R, lift: 0.7, base: 0.6, tipS: 0.86, flank: 0.24, sink: 0.4, skin: bodyW });
  const j = (a) => (R() * 2 - 1) * a; for (let i = 0; i < 46; i++) { const o = i % 2 ? 1 : -1; const a = mix(0.1, 1.5, ((i * 0.618) % 1)); const y = mix(-0.5, 13.5, (i + 0.5) / 46); const p = snap(f, [o * Math.sin(a) * 6, y, 18.6 + Math.cos(a) * 6], 0); const pale = i % 3 !== 0; shag(S, `stroke ${i}`, f, { at: p, flow: [o * (0.25 + 0.3 * a), 1, -0.35 - 0.9 * a / 1.5], L: 5.2 * (1 + j(0.25)), W: 0.46, n: 1, R, seg: 5, hug: 0.8, lift: 0.25, sink: 0.2, head: 0.08, full: 0.4, thick: 0.22, flank: 0.08, base: pale ? 0.62 : 0.52, tipS: pale ? 0.76 : 0.6, ao: 0.3, skin: bodyW }); }
  for (const n of FEET) { const q = pawAt(n); const k = n[0] === 'F' ? 1.3 : 1.12; for (const [i, x] of [-1.5, -0.52, 0.52, 1.5].entries()) { const y = -3.55 + 0.24 * x * x; S.sweep(`claw ${n}${i}`, { pts: [q(x * k, y * k, 1.15 * k), q(x * 1.04 * k, (y - 0.85) * k, 0.95 * k), q(x * 1.08 * k, (y - 1.45) * k, 0.12)], seg: 3, sides: 5, up: [0, 0, 1], caps: false, ao: 0.1, width: (u) => 0.4 * k * (1 - u ** 1.6) + 0.02, paint: ({ t }) => ({ m: 'ice', s: 0.55 + 0.4 * t }), skin: only(`foot${n}`) }); } }
  // shards breaking out at the elbows and the hocks
  for (const n of FEET) { const q = LEG[n]; const o = Math.sign(q.hip[0]); const F = n[0] === 'F'; for (const [i, [t, L, up]] of (F ? [[0.1, 3.8, 0.9], [0.38, 3.2, 0.75], [0.64, 2.5, 0.6]] : [[0.5, 3.4, 0.9], [0.8, 2.6, 0.7]]).entries()) { const c = lerp3(q.knee, q.ankle, t); shard(S, `spur ${n}${i}`, { at: snap(f, add(c, [o * 1.2, 2.2, 0]), -0.35), dir: [o * 0.4, 0.75, up], out: [o, 0.4, 0], L, W: 1.0, flat: 0.62, n: 5, ao: 0.2, tone: 0.16, skin: only(`shin${n}`) }, R); } }
  return f;
}

function head(S, R) {
  const F0 = MOUTH.F0;
  S.surface('head', HF, {
    place: H, tris: 4300, crease: 0.7, ao: 0.32, colour: 1.6, error: 0.02, whole: true, skin: (p) => MOUTH.weights(hl(p)),
    paint: (p, n, q) => {
      const x = Math.abs(p[0]); const st = 0.22 * Math.sin(p[0] * 7 + 2 * Math.sin(p[2] * 3)); const cap = ss(0.95, 1.7, p[2] + 0.35 * (x - 1.6) * (x > 1.6 ? -0.4 : 0) + st * 0.6) * ss(-3.4, -2.4, p[1]);   // the blue skull, its edge in strokes above the white brows
      const nose = ss(0.62, 0.2, x) * ss(-0.75, -0.2, p[2]) * ss(-4.6, -3.6, p[1]) * 0.6; return MOUTH.inside(p) ?? { m: 'fur', s: Math.max(0.24, 0.97 - 0.42 * Math.max(cap, nose) - 0.62 * q.cav + 0.16 * (q.ridge - 0.25) - 0.3 * ss(-0.1, -0.95, n[2]) - 0.12 * ss(0.4, 1, n[1])) };
    },
  });
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -3.0, -2.05], tongueR: [0.66, 1.3, 0.24], teeth: [['fang', 0.82, -4.3, 0.85, 1, 0.36], ['side', 1.05, -3.6, 0.45, 1, 0.28], ['mid', 0.32, -4.75, 0.34, 1, 0.24], ['low fang', 0.66, -4.35, 0.7, 0, 0.32], ['low', 0.95, -3.7, 0.4, 0, 0.26]], lip: lipZ });
  MOUTH.seam(S, H, { reach: 1.4, lip: lipZ, w: 0.085, s: 0.2 });
  MOUTH.nose(S, H, { at: [0, -5.25, -0.62], r: [0.58, 0.42, 0.4] });
  const only1 = only('head');
  for (const o of [1, -1]) {
    // the white brow, a bar that dives to the nose; a crease beside the muzzle
    decal(S, `brow ${o}`, F0, { pts: [[0.62, 0.72], [1.5, 1.32], [2.5, 1.95], [3.05, 2.1]].map(([x, z]) => MOUTH.front(x * o, z)), w: (t) => 0.36 * Math.sin(Math.PI * mix(0.14, 0.96, t)) ** 0.7, seg: 9, across: 2, m: 'fur', s: 1, lift: 0.05, ao: 0, place: H, skin: only1 });
    decal(S, `scowl ${o}`, F0, { pts: [[0.5, 0.35], [0.8, 0.42], [1.15, 0.7]].map(([x, z]) => MOUTH.front(x * o, z)), w: 0.075, seg: 5, across: 1, m: 'fur', s: 0.05, lift: 0.06, ao: 0, place: H, skin: only1 });
    decal(S, `snarl ${o}`, F0, { pts: [[0.62, -0.35], [1.0, -0.62], [1.35, -1.2]].map(([x, z]) => MOUTH.front(x * o, z)), w: (t) => 0.07 * Math.sin(Math.PI * mix(0.1, 0.9, t)), seg: 6, across: 1, m: 'fur', s: 0.48, lift: 0.04, ao: 0, place: H, skin: only1 });
    decal(S, `streak ${o}`, F0, { pts: [[0.5, 1.5], [0.75, 2.2], [1.25, 2.9]].map(([x, z]) => MOUTH.front(x * o, z)), w: (t) => 0.15 * Math.sin(Math.PI * mix(0.12, 0.9, t)), seg: 6, across: 1, m: 'fur', s: 0.92, lift: 0.04, ao: 0, place: H, skin: only1 });
  }
  decal(S, 'blaze', F0, { pts: [[0, 0.9], [0, 1.8], [0, 2.9]].map(([x, z]) => MOUTH.front(x, z)), w: (t) => 0.2 * Math.sin(Math.PI * mix(0.1, 0.92, t)), seg: 7, across: 2, m: 'fur', s: 0.96, lift: 0.04, ao: 0, place: H, skin: only1 });
  // the skull runs back into the mane in split locks
  const j = (a) => (R() * 2 - 1) * a; let i = 0; for (const [el, m, w] of [[1.15, 4, 0.9], [0.6, 6, 1.35], [0.0, 6, 1.5]]) for (let q = 0; q < m; q++) { const az = mix(-w, w, (q + 0.5) / m) + j(0.1); shag(S, `nape ${i++}`, F0, { at: [Math.sin(az) * Math.cos(el) * 3.9, 0.6 + Math.cos(az) * Math.cos(el) * 3.7, 0.6 + Math.sin(el) * 3.2], flow: [Math.sin(az) * 0.5, 1, -0.6], L: 3.2 * (1 + j(0.2)), W: 1.0, n: 2, R, place: H, lift: 0.3, hug: 0.7, base: 0.52, tipS: 0.72, flank: 0.14, skin: only1 }); }
  const look = process.argv[1]?.endsWith('look.mjs');
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s);
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.7, k: 0.9, joint: `eye${s}`, lid: (x) => 0.74 + 0.12 * x, low: (x) => -1.1 + 0.1 * Math.abs(x), layers: [
      { at: [0, 0], r: [ER[0] * 0.96, ER[1] * 0.96], m: 'eye', s: 0.12 }, { at: [-0.2 * o, -0.05], r: [1.42, 1.5], m: 'eye', s: (x, z) => mix(0.55, 0.95, ss(0.5, -0.9, z)), glow: 0.5, rings: 4 }, { at: [-0.2 * o, 0], r: [0.36, 0.72], m: 'ink', s: 0 }, { at: [-0.55, 0.28], r: [0.26, 0.24], m: 'white', s: 1, glow: 0.35 },
    ] });
    inkLine(S, `lash ${s}`, `eye${s}`, [[-2.0, -0.1], [-1.1, 0.5], [0.2, 0.75], [1.4, 0.85], [2.3, 0.75]].map(([x, z]) => E.on(x * o, z, 0.12)), 0.2);
    if (look) continue;
    inkLine(S, `shut ${s}`, `shut${s}`, [[-1.7, -0.35], [-0.6, -0.6], [0.5, -0.45], [1.7, 0.1]].map(([x, z]) => E.on(x * o, z)), 0.24);
  }
  for (const s of SIDES) { const o = sideOf(s); foxEar(S, `ear ${s}`, { root: J.ear[s], D: unit([o * 0.36, 0.1, 0.94]), F: [o * 0.42, -1, 0.1], o, w: 2.5, h: 8.4, lining: 'ear', joint: `ear${s}`, tris: 560, back: 0.7 }); }
}

/** One shard of the mane, its root sunk into the neck. */
function mane(S, R) {
  const C = [0, -9.8, 23.8]; const j = (a) => (R() * 2 - 1) * a; let no = 0;
  const owner = (a, share = 1) => { const c = Math.cos(a); const s = Math.sin(a); const T = ss(0.35, 0.85, c); const B = ss(-0.25, -0.75, c); const sd = Math.max(0, 1 - T - B); const w = [['maneT', T], ['maneB', B], [`mane${s > 0 ? 'L' : 'R'}`, sd]].filter((q) => q[1] > 0.01); return () => (share < 1 ? [['chest', 1 - share], ...w.map(([n, x]) => [n, x * share])] : w); };
  // rings round the face, each further back and longer: [how many, radius, how far back, lean back, scale, from, to]
  for (const [n, r, y, lean, k, W, half] of [[15, 5.7, -1.8, 0.2, 0.6, 1.8, 180], [14, 5.4, 0.2, 0.42, 0.9, 2.5, 160], [11, 5.0, 2.6, 0.8, 0.98, 2.6, 140], [8, 4.4, 5.2, 1.15, 0.9, 2.4, 95]]) for (let i = 0; i < n; i++) {
    const deg = mix(-half, half, (i + 0.5) / n) + j(5); const a = deg * DEG; const s = Math.sin(a); const c = Math.cos(a); const len_ = mix(5.2, mix(8.2, 13.6, ss(0.1, 0.95, c)), ss(-0.9, 0.1, c)) * k * (1 + j(0.13));
    const at = add(C, [s * r, y, c * r * 1.02]); const dir = unit([s * (1 - 0.12 * ss(0.4, 1, c)), lean + j(0.08), c - 0.1]);
    shard(S, `mane ${no++}`, { at: add(at, mul(dir, -1.2)), dir, out: unit([s * 0.35, -1, c * 0.35 + 0.15]), L: len_ + 1.2, W: W * (0.85 + 0.3 * R()) * (c < -0.4 ? 0.85 : 1), flat: 0.44, n: 6, m: 'ice', girdle: 0.46, neck: 0.78, tone: -0.12 + j(0.07) + (y < 0 ? 0.06 : y > 2 ? -0.05 : 0), ao: 0.4, skin: owner(a) }, R);
  }
  // the beard, split and hanging
  for (const [x, L] of [[0, 7.0], [1.9, 5.8], [-1.9, 6.0], [3.7, 4.8], [-3.6, 4.6]]) shard(S, `beard ${no++}`, { at: [x, -12.4 + 0.12 * x * x, 20.2], dir: [x * 0.1, -0.24, -1], out: [x * 0.1, -1, 0.1], L, W: 1.65, flat: 0.5, n: 6, girdle: 0.4, neck: 0.72, tone: -0.1, ao: 0.4, skin: only('maneB') }, R);
}

/** The second cluster: shards lying back over each shoulder like plates, a few running down the withers. */
function plates(S, R, f) {
  let no = 0; for (const s of SIDES) { const o = sideOf(s); for (const [x, y, z, dx, dy, dz, L, W] of [[4.6, -4.2, 24.4, 0.5, 0.55, 0.9, 8.4, 2.1], [5.8, -2.8, 22.4, 0.85, 0.6, 0.62, 8.0, 2.1], [5.6, -0.8, 23.4, 0.6, 0.85, 0.6, 7.2, 1.9], [6.4, -4.6, 19.8, 1, 0.45, 0.22, 6.8, 1.9], [6.4, -2.0, 19.2, 0.9, 0.7, -0.05, 6.6, 1.8], [6.0, -5.6, 17.0, 0.8, 0.25, -0.6, 5.6, 1.7], [6.0, -3.2, 16.4, 0.75, 0.55, -0.6, 5.4, 1.6]]) shard(S, `plate ${s}${no++}`, { at: snap(f, [o * x, y, z], -0.6), dir: [o * dx, dy, dz], out: [o, -0.35, 0.35], L: L * (0.93 + 0.14 * R()), W, flat: 0.46, n: 6, girdle: 0.42, neck: 0.74, tone: -0.12 + (R() - 0.5) * 0.1, ao: 0.4, skin: () => [[`plate${s}`, 1]] }, R); }
  for (const [x, y, dx, L] of [[0, -1.6, 0, 7.6], [1.9, 0.0, 0.3, 6.4], [-1.9, 0.2, -0.3, 6.2], [0.3, 2.4, 0.05, 5.4]]) shard(S, `withers ${no++}`, { at: snap(f, [x, y, 27], -0.5), dir: [dx, 1, 0.75], out: [0, -0.4, 1], L, W: 1.8, flat: 0.5, n: 6, girdle: 0.42, neck: 0.74, tone: -0.14, ao: 0.4, skin: only('chest') }, R);
}

/** Frost crystals adrift, half on each side. */
function bits(S, R) {
  for (const s of SIDES) { const o = sideOf(s); for (const [i, [x, y, z, r]] of [[12.4, -7, 32.0, 0.85], [14.4, 1, 25.4, 1.05], [13.0, -8, 16.0, 0.8], [11.6, 7, 11.4, 0.7], [15.4, -3, 13.6, 0.55]].entries()) { const c = [o * x, y + (o < 0 ? 2 : 0), z + (o < 0 ? 1.6 : 0)]; const d = unit([o * 0.4, 0.1, 1]); shard(S, `bit ${s}${i}`, { at: add(c, mul(d, -r * 1.4)), dir: d, out: [0, -1, 0], L: r * 2.8, W: r, flat: 0.7, n: 6, girdle: 0.35, neck: 0.72, tone: 0.1, ao: 0, glow: 0.1, skin: only(`bits${s}`) }, R); } }
}

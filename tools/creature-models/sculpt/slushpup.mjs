// Slushpup (Ice, the pup that becomes Frofloe): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a ball of silver-white down that sits like a bear cub, half seal, half puppy; a big round head with black button eyes under two
// dark dots of brows, a small black nose, freckled lips and a wide shut smile; two leaf-shaped ears of cut ice; stubby front paws with dark lines
// between the toes; its hind paws stuck out before it, soles up, with pale blue pads; a fan of ice crystals for a tail; a cloud of frost breath.
// The stance is the game's: sitting square, facing -Y, the fan upright behind it. It gets up on all fours only to hop along.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, ss, unit } from '../src/sculpt.mjs';
import { SIDES, blade, decal, shard, sideOf, skinBy, snap } from './lib/kit.mjs';
import { eyeFrame, hair, headFrame, inkLine } from './shiveruff.mjs';
import { glassEye, openMouth, pelt, shag } from './lib/kit2.mjs';

const RAMPS = {
  fur: [[0, '#44566a'], [0.2, '#7a8898'], [0.42, '#b0bcc6'], [0.64, '#d8e1e6'], [0.84, '#f2f8fa'], [1, '#ffffff']],
  ice: [[0, '#2f6288'], [0.28, '#6ba3c6'], [0.52, '#a2d0e6'], [0.78, '#d2f0fa'], [1, '#ffffff']],
  pad: [[0, '#3f78a8'], [0.5, '#7db8e2'], [1, '#c4e6fa']],
  puff: [[0, '#7fa2ba'], [0.4, '#b8d2e0'], [0.75, '#e6f5fa'], [1, '#ffffff']],
  ink: [[0, '#0a0d14'], [0.6, '#222b36'], [1, '#76889a']],
  eye: [[0, '#0a0d14'], [0.5, '#2a3542'], [1, '#6e8496']],
  white: [[0, '#9fb0c4'], [0.5, '#e4eef6'], [1, '#ffffff']],
  mouth: [[0, '#5a1420'], [0.5, '#b4404c'], [1, '#f08a88']],
  tongue: [[0, '#b04450'], [0.6, '#f0807e'], [1, '#ffb6a8']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const HEAD = { at: [0, -9.0, 21.4], pitch: 0, k: 2.55 };
const H = headFrame(HEAD); const hl = H.back;
const HF = (() => {
  const f = field([-6.0, -6.6, -5.4], [6.0, 5.6, 5.2], 0.13);
  f.add(ell([4.15, 3.75, 3.5], [0, 0.5, 0.45])); f.add(both(ell([2.3, 2.2, 1.9], [2.05, -0.1, -0.95])), 1.2); f.add(ell([3.6, 3.2, 2.4], [0, 1.0, -1.3]), 1.0);
  f.add(cone([0, -1.8, -0.8], [0, -3.1, -1.1], 2.05, 1.4), 1.0); f.add(both(ell([1.0, 0.8, 0.72], [0.68, -3.95, -1.05])), 0.35); f.add(ell([1.15, 0.9, 0.6], [0, -3.4, -2.0]), 0.5);
  return f;
})();
const lipZ = (x, y) => -1.72 + 0.2 * Math.min(1.8, Math.abs(x)) ** 2 - 0.02 * (y + 4);
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [2.0, 0.62], { sink: 0.05 })]));
const ER = [2.45, 2.6];
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k * 0.9, 0.2, ER[1] / HEAD.k * 0.9], EYES[s].local.at, EYES[s].local.axes), 0.35);
export const JAW = { hinge: [-0.9, -1.7], open: 24 };
const MOUTH = openMouth(HF, { ...JAW, lip: lipZ, w: 1.55, yc: -2.3, yb: -1.6, dome: [0.45, 0.42], wall: 0.3 });
// cheeks and nape in short, soft points
for (const [a, b, c, w] of [[[3.1, -0.3, 0.2], [4.15, 0.3, -0.7], [4.4, 0.9, -1.9], 0.8], [[3.0, -0.8, -0.6], [3.9, -0.3, -1.6], [4.0, 0.3, -2.7], 0.8], [[2.6, -1.1, -1.3], [3.3, -0.8, -2.3], [3.3, -0.2, -3.3], 0.75], [[1.9, -1.4, -1.9], [2.4, -1.2, -2.8], [2.3, -0.7, -3.6], 0.65], [[3.1, 0.9, 0.9], [4.1, 1.5, 0.0], [4.4, 2.0, -1.1], 0.8]]) HF.add(both(hair([a, b, c], w, [0.75, -0.8, 0.15], 2.1, 0.95)), 0.3);

export const PIVOT = [0, 5, 9];                                               // the trunk turns and rocks about its seat
export const LEG = Object.fromEntries(['FL', 'FR'].map((n) => { const o = n[1] === 'L' ? 1 : -1; return [n, { hip: [o * 6.8, -8.0, 10.6], knee: [o * 8.0, -11.6, 6.8], ankle: [o * 7.4, -14.0, 2.7] }]; }));
/** The hind paws: the heel, and where the foot's own x (across), y (away from the sole) and z (to the toes) point while it sits. */
export const HIND = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit([-o * 0.42, 1, -0.16]); const z = across([o * 0.34, 0, 1], y); return [s, { at: [o * 13.4, -6.6, 3.0], axes: [mul(cross(z, y), -1), y, z] }]; }));
const EAR = Object.fromEntries(SIDES.map((s) => [s, H.p([sideOf(s) * 2.7, 0.3, 2.45])]));
const TAIL = [0, 19.8, 7.0];
export const J = { chest: [0, -3.4, 12.4], head: [0, -5.6, 17.4], jaw: H.p([0, ...JAW.hinge]), ear: EAR, breath: H.p([-1.5, -4.1, -1.55]), tail: TAIL, eye: lr(EYES.L.at) };

// ---- skin weights ---------------------------------------------------------------------------------------------------

const only = (j) => () => [[j, 1]];
const bodyW = skinBy([['body', ell([11, 11, 9.6], [0, 7.4, 11.4])], ['chest', ell([7.4, 5.6, 7.6], [0, -5.4, 14.6])]], 5);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(4107);
  const f = body(S, R); arms(S, R); hinds(S); head(S, R, f); ears(S); tail(S, R, f); breath(S);
  return S.finish({ aoGain: 0.42, lift: 0.12, cull: 0.003 });
}

/** Down painted in short strokes that run along the coat: light tips over a cool ground. */
const down = (hi = 0.86, fz = 0.62) => (p, n, { cav, ridge }) => {
  const a = Math.atan2(p[0], p[1] - 5) * 11; const v = p[2] * fz + 1.3 * Math.sin(a * 0.9) + 0.6 * Math.sin(a * 2.3 + 1); const stroke = Math.sin(a * 2.1 + 1.7 * Math.sin(p[2] * 0.5)) * Math.sin(v * 2.2);
  return { m: 'fur', s: hi - 0.38 * cav + 0.12 * (ridge - 0.25) - 0.34 * ss(0.15, -0.8, n[2]) - 0.1 * ss(9, 2, p[2]) + 0.1 * stroke * ss(-0.95, -0.2, n[2]) + 0.08 * ss(0.3, 0.9, n[2]) };
};

function body(S, R) {
  const f = field([-18, -18, -0.4], [18, 25, 29.6], 0.28); const j = (a) => (R() * 2 - 1) * a;
  f.add(ell([14.4, 14.4, 13.2], [0, 6.6, 13.0])); f.add(ell([10.4, 8.4, 9.4], [0, -5.0, 11.2]), 4); f.add(cone([0, -1.0, 15.4], [0, -5.4, 18.4], 9.0, 7.8), 3);
  f.add(both(ell([5.4, 6.8, 7.0], [10.6, 1.4, 7.4])), 1.0);                     // the haunches
  f.sub(rbox([30, 40, 5], [0, 0, -4.4], 0.1), 2.0);
  // the outline breaks into short points down the flanks
  const list = [];
  for (const [z, n] of [[21.0, 7], [15.0, 8], [9.0, 8]]) for (let i = 0; i < n; i++) { const a = mix(-2.0, 2.0, (i + 0.5) / n) + j(0.12); const s = Math.sin(a); const c = Math.cos(a); list.push([[s * 14, 6.6 + c * 14, z + j(1.2)], [s * 0.35, c * 0.4, -1], 4.2 * (1 + j(0.2)), 1.3]); }
  pelt(f, list, { k: 0.9, flat: 3.4, lift: 0.5, sink: 0.4, bend: 0.2 });
  S.surface('body', f, { tris: 3000, crease: 1.1, ao: 0.4, colour: 1.1, error: 0.035, whole: true, skin: bodyW, paint: down() });
  // the coat: short light strokes of down lying on the skin, each a flat tuft in nearly the skin's own tone
  let k = 0; for (let i = 0; i < 190; i++) { const a = -2.3 + 4.6 * ((i * 0.6180339) % 1); const e = mix(1.35, -0.62, (i + 0.5) / 190); const s = Math.sin(a) * Math.cos(e); const c = Math.cos(a) * Math.cos(e); const at = [s * 14.4, 6.6 + c * 14.4, 13.0 + Math.sin(e) * 13.2]; if (at[2] < 3 || Math.hypot(at[0], at[1] + 5) < 8.6) continue; tuftOn(S, `down ${k++}`, f, { at, flow: [Math.sin(a) * mix(1.4, 0.3, ss(1.2, 0.4, e)) + j(0.2), Math.cos(a) * mix(1.4, 0.35, ss(1.2, 0.4, e)), -1], L: 3.8 * (1 + j(0.25)), W: 0.6, R, skin: bodyW, tone: j(0.05) - 0.3 * ss(12, 3, at[2]) }); }
  // a bib under the chin
  for (let i = 0; i < 9; i++) { const a = mix(-1.05, 1.05, i / 8); shag(S, `bib ${i}`, f, { at: [Math.sin(a) * 9, -5 - Math.cos(a) * 8, 12.6 + 1.4 * Math.abs(a) + j(0.6)], flow: [Math.sin(a) * 0.4 + j(0.15), -Math.cos(a) * 0.2, -1], L: 4.4 * (1 + j(0.2)), W: 1.2, n: 3, R, lift: 0.7, base: 0.66, tipS: 0.95, flank: 0.24, sink: 0.4, skin: bodyW }); }
  return f;
}

/** One stroke of down: a small flat lock pressed on the skin of `f`, its tip barely lifting. */
export function tuftOn(S, name, f, { at, flow, L, W, R, skin, place = null, tone = 0, lift = 0.3, n = 1, ...o }) { shag(S, name, f, { at, flow, L, W, n, R, place, lift, hug: 0.8, sink: 0.24, seg: 4, base: 0.84, tipS: 0.97, flank: 0.07, thick: 0.22, head: 0.08, full: 0.42, ao: 0.2, tone, skin, ...o }); }

/** The front legs, each a skin of its own so a raised paw never tears the breast. */
function arms(S, R) {
  for (const n of ['FL', 'FR']) {
    const { hip, knee, ankle } = LEG[n]; const o = Math.sign(hip[0]); const f = field([Math.min(hip[0], knee[0]) - 5.6, -21, -0.3], [Math.max(hip[0], knee[0]) + 5.6, -1.4, 17.6], 0.2);
    const T = o * 10 * DEG; const q = (x, y, z) => [ankle[0] + x * Math.cos(T) - y * Math.sin(T), ankle[1] + x * Math.sin(T) + y * Math.cos(T), z];
    f.add(cone(hip, knee, 4.2, 3.7)); f.add(cone(knee, ankle, 3.7, 3.0), 1.4); f.add(ell([3.3, 3.6, 2.5], q(0, -1.0, 2.3)), 1.2); for (const x of [-1.95, 0, 1.95]) f.add(ell([1.15, 1.8, 1.45], q(x, -3.7 + 0.12 * x * x, 1.45)), 0.16);
    f.sub(rbox([30, 40, 3], [0, 0, -3], 0.05), 0.3);
    S.surface(`arm ${n}`, f, { tris: 1150, crease: 0.8, ao: 0.4, colour: 1.1, error: 0.03, whole: true, skin: skinBy([['chest', ell([2.4, 2.4, 2.4], add(hip, [-o * 2.6, 2.0, 2.2]))], [`leg${n}`, cone(hip, knee, 3.4, 3.0)], [`shin${n}`, cone(knee, add(ankle, [0, 0, 1.4]), 3.0, 2.6)], [`foot${n}`, ell([3, 4, 2], q(0, -1.6, 1.6))]], 2.2), paint: (p, g, i) => { const c = down(0.92)(p, g, i); return { ...c, s: c.s - 0.55 * i.cav * ss(4, 2, p[2]) + 0.06 * ss(4, 2, p[2]) }; } });
    for (const [i, [x, y, z, dx]] of [[3.4, -1.6, 10.6, 0.3], [1.2, -4.2, 9.6, 0.1], [-1.6, -4.0, 9.4, -0.1], [3.6, -2.0, 7.0, 0.1], [0.4, -4.4, 6.6, 0], [-2.2, -3.6, 6.4, -0.1], [2.4, -3.6, 5.2, 0.1]].entries()) tuftOn(S, `arm down ${n} ${i}`, f, { at: [knee[0] + o * x, knee[1] + y, z], flow: [o * dx, -0.2, -1], L: 2.6, W: 0.62, R, tone: 0.02, skin: (p) => [[`leg${n}`, ss(5.6, 8.0, p[2])], [`shin${n}`, 1 - ss(5.6, 8.0, p[2])]] });
  }
}

/** The hind paws: soft planks, soles to the front, with beans of pale blue. */
function hinds(S) {
  const f = field([-5.4, -4.4, -4.0], [5.4, 9.4, 11.8], 0.2);
  f.add(ell([3.3, 2.3, 4.4], [0, 0, 3.8])); f.add(ell([2.8, 2.7, 2.9], [0, 0.4, 0]), 1.4); for (const [x, z] of [[-2.5, 7.2], [-0.85, 8.3], [0.9, 8.3], [2.5, 7.2]]) f.add(ell([1.15, 1.6, 1.5], [x, 0.0, z]), 0.2);
  f.add(cone([0, 1.4, 1.2], [0, 7.2, 3.6], 2.6, 3.0), 1.6); f.warp([-6, -4, 1], [6, 0, 7], (x, y, z) => (y < -1 ? 0.18 : 0) * ss(3.6, 1, Math.hypot(x, z - 3.6)));
  const disc = (r, c, d = 0.5) => ell([r[0], d, r[1]], c);
  for (const s of SIDES) {
    const place = placeAt(HIND[s].at, HIND[s].axes); const o = sideOf(s); const skin = () => [[`paw${s}`, 1]];
    S.surface(`hind ${s}`, f, { place, tris: 1050, crease: 0.8, ao: 0.4, colour: 1.1, error: 0.03, whole: true, skin, paint: (p, n, { cav }) => ({ m: 'fur', s: (n[1] < -0.35 && p[1] < 0 ? 0.68 : 0.84) - 0.62 * cav + 0.12 * n[2] + 0.05 * Math.sin(p[2] * 2.6 + Math.sin(p[0] * 3) * 1.4) }) });
    const pad = (nm, prims, k = 0.3, tris = 150) => { const g = field([-3.6, -3.4, -2.6], [3.6, -0.6, 10.2], 0.15); prims.forEach((q, i) => g.add(q, i ? k : 0)); S.surface(`${nm} ${s}`, g, { place, tris, crease: 0.5, ao: 0.15, error: 0.02, whole: true, skin, paint: (p, n) => ({ m: 'pad', s: 0.62 + 0.3 * (n[2] * 0.7 + n[0] * -0.3 * o) }) }); };
    pad('pad main', [disc([1.35, 1.15], [0.0, -2.2, 4.7], 0.55), disc([0.8, 0.8], [-1.05, -2.2, 3.85], 0.5), disc([0.8, 0.8], [1.05, -2.2, 3.85], 0.5), disc([0.8, 0.75], [0, -2.25, 3.7], 0.5)], 0.6, 220); pad('pad heel', [disc([1.25, 1.15], [0, -2.25, 0.5], 0.5)], 0, 110);
    for (const [i, [x, z]] of [[-2.4, 7.3], [-0.82, 8.3], [0.85, 8.3], [2.4, 7.3]].entries()) pad(`bean ${i}`, [disc([0.62, 0.86], [x, -1.35, z], 0.5)], 0, 70);
  }
}

function head(S, R, bodyF) {
  const F0 = MOUTH.F0; void bodyF;
  S.surface('head', HF, {
    place: H, tris: 4000, crease: 0.75, ao: 0.32, colour: 1.4, error: 0.022, whole: true, skin: (p) => MOUTH.weights(hl(p)),
    paint: (p, n, q) => MOUTH.inside(p) ?? { m: 'fur', s: Math.max(0.32, 0.92 - 0.6 * q.cav + 0.14 * (q.ridge - 0.25) - 0.32 * ss(0.0, -0.95, n[2]) + 0.06 * ss(0.2, 0.9, n[2]) + 0.05 * Math.sin(p[0] * 5 + 2 * Math.sin(p[2] * 2)) * Math.sin(p[2] * 4 + p[1] * 2) * ss(-3.2, -2, p[1])) },
  });
  MOUTH.fill(S, H, HEAD.k, { tongueAt: [0, -2.8, -2.2], tongueR: [0.95, 1.3, 0.26], teeth: [], lip: lipZ });
  MOUTH.seam(S, H, { reach: 1.72, lip: lipZ, w: 0.085, m: 'ink', s: 0.25 });
  // the nose: a small dark triangle, the cleft under it
  const n = field([-1.3, -5.6, -1.4], [1.3, -3.6, 0.6], 0.07); n.add(both(ell([0.36, 0.36, 0.26], [0.36, -4.62, -0.28]))); n.add(ell([0.5, 0.36, 0.28], [0, -4.66, -0.28]), 0.2); n.add(ell([0.26, 0.3, 0.3], [0, -4.68, -0.6]), 0.25);
  S.surface('nose', n, { place: H, tris: 240, ao: 0, skin: only('head'), paint: (p, g) => ({ m: 'ink', s: Math.hypot((p[0] + 0.14) / 0.3, (p[2] + 0.12) / 0.12) < 1 ? 1 : 0.3 + 0.25 * g[2] }) });
  decal(S, 'cleft', F0, { pts: [-0.85, -1.25, lipZ(0, -4.4) + 0.02].map((z) => MOUTH.front(0, z)), w: 0.06, seg: 5, across: 1, m: 'ink', s: 0.35, lift: 0.03, ao: 0, place: H, skin: only('head') });
  for (const o of [1, -1]) {
    decal(S, `brow ${o}`, F0, { pts: [[1.2, 2.0], [1.55, 2.2], [1.95, 2.16]].map(([x, z]) => MOUTH.front(x * o, z)), w: (t) => 0.21 * Math.sin(Math.PI * mix(0.16, 0.88, t)) ** 0.6, seg: 6, across: 2, m: 'fur', s: 0.1, lift: 0.04, ao: 0, place: H, skin: only('head') });
    for (const [x, z] of [[0.95, -1.0], [1.25, -1.22], [0.85, -1.36]]) { const c = MOUTH.front(x * o, z); decal(S, `freckle ${x} ${o}`, F0, { pts: [add(c, [-0.07, 0, 0]), c, add(c, [0.07, 0, 0])], w: 0.065, seg: 2, across: 1, m: 'ink', s: 0.7, lift: 0.03, ao: 0, place: H, skin: only('head') }); }
  }
  // the back of the head: soft split locks, so no seam shows where it meets the shoulders
  const j = (a) => (R() * 2 - 1) * a; let i = 0;
  for (const [el, m, w, L, W] of [[1.0, 5, 1.0, 1.7, 0.5], [0.45, 7, 1.35, 1.9, 0.52], [-0.1, 8, 1.6, 2.0, 0.54], [-0.6, 8, 1.75, 1.8, 0.5]]) for (let q = 0; q < m; q++) { const az = mix(-w, w, (q + 0.5) / m) + j(0.1); const e = el + j(0.07); shag(S, `nape ${i++}`, F0, { at: [Math.sin(az) * Math.cos(e) * 5, 0.5 + Math.cos(az) * Math.cos(e) * 5, 0.4 + Math.sin(e) * 5], flow: [Math.sin(az) * 0.4 + j(0.2), 0.4, -1], L: L * HEAD.k * 0.86 * (1 + j(0.2)), W: W * HEAD.k * 0.85, n: 2, R, place: H, lift: 0.26, hug: 0.75, sink: 0.2, end: [Math.sin(az) * 0.6 + j(0.2), 0.5, -1], base: 0.76, tipS: 0.97, flank: 0.2, skin: only('head') }); }
  // three short tufts on the crown
  for (const [x, dx, L] of [[0.1, 0.05, 2.6], [-0.7, -0.3, 2.2]]) shag(S, `crown ${x}`, F0, { at: [x, -0.4, 4], flow: [dx, 1, 0.2], end: [dx * 1.2, 1, -0.2], L, W: 0.8, n: 2, R, place: H, lift: 0.3, hug: 0.3, sink: 0.25, base: 0.86, tipS: 1, flank: 0.2, skin: only('head') });
  // strokes of down over the brow and the cheeks
  for (const [n, [x, z, dx, dz]] of [[0, 3.1, 0.1, 1], [0.75, 3.0, 0.4, 1], [-0.8, 2.9, -0.4, 1], [0.35, 2.4, 0.15, 1], [-0.4, 2.3, -0.2, 1], [1.6, 2.7, 0.8, 0.8], [-1.6, 2.7, -0.8, 0.8], [3.2, 0.6, 1, -0.3], [-3.2, 0.6, -1, -0.3], [3.1, -0.2, 1, -0.6], [-3.1, -0.2, -1, -0.6], [2.7, -0.9, 0.9, -0.8], [-2.7, -0.9, -0.9, -0.8], [2.3, -1.5, 0.7, -1], [-2.3, -1.5, -0.7, -1], [3.4, 1.4, 1, 0.1], [-3.4, 1.4, -1, 0.1]].entries()) tuftOn(S, `face down ${n}`, F0, { at: MOUTH.front(x, z), flow: [dx, 0.5, dz], L: 2.6, W: 0.6, R, place: H, lift: 0.12, tone: 0.02, skin: only('head') });
  const look = process.argv[1]?.endsWith('look.mjs');
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s);
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 1.05, k: 0.93, joint: `eye${s}`, layers: [
      { at: [0, -0.1], r: [ER[0] * 0.93, ER[1] * 0.93], m: 'eye', s: (x, z) => mix(0.2, 0.98, ss(-0.2, -2.3, z)), rings: 4 }, { at: [0, 0.14], r: [1.62, 1.78], m: 'eye', s: 0.04 },
      { at: [-0.62, 0.95], r: [0.72, 0.8], m: 'white', s: 1, glow: 0.35 }, { at: [0.78, -0.95], r: [0.3, 0.34], m: 'white', s: 0.85, glow: 0.2 },
    ] });
    if (look) continue;
    const row = (pts, nm, w) => inkLine(S, `${nm} ${s}`, `${nm}${s}`, pts.map(([x, z]) => E.on(x * o, z)), w);
    row([[-1.75, 0.1], [-0.9, -0.55], [0, -0.75], [0.9, -0.65], [1.8, -0.2]], 'shut', 0.3); row([[-1.75, -0.8], [-0.95, 0.45], [0, 0.85], [0.95, 0.45], [1.75, -0.8]], 'happy', 0.34);
  }
}

/** Leaf ears of cut ice: facets run lengthwise, the rim bright, the hollow a shade deeper. */
function ears(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const r = EAR[s]; const D = unit([o * 0.62, 0.05, 0.8]); const F = across([o * 0.85, -1, 0.15], D); const X = mul(unit(cross(F, D)), 1);
    const w = (t) => 3.0 * Math.sin(Math.PI * clamp(0.2 + 0.74 * t)) ** 0.6 * ss(1.04, 0.86, t) ** 0.5 + 0.02; const tones = [0.8, 0.5, 0.72, 0.58, 0.46, 0.84];
    blade(S, `ear ${s}`, { pts: [add(r, mul(D, -1.6)), add(r, mul(D, 2.0)), add(add(r, mul(D, 5.0)), mul(F, 0.4)), add(add(r, mul(D, 8.8)), mul(F, 0.5))], up: F, wl: w, thick: (t) => 0.75 * (1 - 0.5 * t), xs: [-1, -0.74, -0.3, 0.06, 0.42, 0.76, 1], hs: [0.1, 1.0, 0.35, 0.62, 0.3, 1.0, 0.1], back: 0.75, seg: 8, ao: 0.25, skin: (p) => { const u = ss(-0.4, 1.8, dot([p[0] - r[0], p[1] - r[1], p[2] - r[2]], D)); return [['head', 1 - u], [`ear${s}`, u]]; }, paint: ({ t, k, face }) => ({ m: 'ice', s: tones[o > 0 ? k : 5 - k] + (face > 0 ? 0 : 0.1) + 0.12 * t - 0.2 * ss(0.2, 0, t) }) });
    void X;
    for (const [i, [x, t, L, W]] of [[-1.2, 0.4, 4.8, 0.8], [1.2, 0.0, 4.2, 0.75]].entries()) shard(S, `ear crystal ${s}${i}`, { at: add(add(r, mul(unit(cross(D, F)), x * o)), add(mul(D, t), mul(F, 0.35))), dir: add(D, mul(unit(cross(D, F)), x * 0.08 * o)), out: F, L, W, flat: 0.7, n: 5, m: 'ice', tone: 0.08, ao: 0.2, skin: only(`ear${s}`) }, rng(70 + i));
    shag(S, `ear foot ${s}`, MOUTH.F0, { at: [o * 2.3, -0.9, 2.9], flow: [o * 0.6, 0.1, 1], end: [o * 0.8, -0.1, 0.9], L: 1.9, W: 0.9, n: 2, R: rng(9), place: H, lift: 0.5, hug: 0.4, sink: 0.25, base: 0.84, tipS: 1, flank: 0.2, skin: only('head') });
  }
}

/** The tail: a fan of long crystals standing off the rump, icicles under it. */
function tail(S, R, f) {
  const root = snap(f, TAIL, -0.6); const skin = only('tail'); let i = 0;
  for (const [y, z, rows] of [[0.2, 0.4, [[-50, 8.6], [-33, 10.8], [-16, 12.6], [0, 13.8], [16, 12.8], [33, 11.0], [50, 8.8]]], [1.5, -0.2, [[-44, 6.8], [-26, 8.8], [-8, 10.4], [9, 10.6], [26, 8.6], [44, 7.0]]], [2.7, -0.8, [[-38, 5.2], [-15, 6.8], [9, 7.2], [34, 5.4]]]]) for (const [a, L] of rows) {
    const q = a * DEG; const d = unit([Math.sin(q), 0.34 + 0.12 * y, Math.cos(q)]); shard(S, `fan ${i++}`, { at: add(root, [Math.sin(q) * 1.7, y, z + 0.6 * Math.cos(q)]), dir: d, out: [0, 1, -0.2], L: L * (0.95 + 0.1 * R()), W: 1.75, flat: 0.6, n: 6, m: 'ice', girdle: 0.5, neck: 0.86, tone: 0.1 + 0.04 * (y - 1), ao: 0.35, skin }, R);
  }
  for (const [x, L] of [[-1.6, 3.6], [0.1, 4.4], [1.7, 3.4]]) shard(S, `icicle ${i++}`, { at: add(root, [x, 1.2, -0.2]), dir: [x * 0.12, 0.35, -1], out: [0, 1, 0.2], L, W: 0.95, flat: 0.7, n: 5, m: 'ice', girdle: 0.3, neck: 0.6, tone: 0.06, ao: 0.3, skin }, R);
}

/** Frost breath: a little cloud on a wisp, blown from the corner of its mouth. It stands on a joint of its own, so a clip can blow it out and let it go. */
export const CLOUD = [-8.4, -22.6, 13.8];
function breath(S) {
  const c = CLOUD; const m = J.breath; const f = field([-13.6, -27.8, 8.6], [-2.4, -16.8, 19.8], 0.2);
  f.add([ell([2.3, 2.1, 2.1], c), ell([1.8, 1.7, 1.7], add(c, [-1.9, -0.4, 0.9])), ell([1.8, 1.7, 1.8], add(c, [0.4, -0.6, 2.1])), ell([1.5, 1.5, 1.5], add(c, [-1.6, -0.6, -1.3])), ell([1.5, 1.5, 1.4], add(c, [1.2, -0.5, -1.4])), ell([1.3, 1.3, 1.3], add(c, [-0.9, -1.6, 0.4]))], 0.22);
  f.add(cone(m, lerp3(m, c, 0.75), 0.3, 1.0), 0.5);
  S.surface('puff', f, { tris: 900, crease: 0.9, ao: 0.1, colour: 1.0, error: 0.03, occludes: false, skin: only('breath'), paint: (p, n, { cav }) => ({ m: 'puff', s: 0.82 - 0.75 * cav + 0.2 * n[2], glow: 0.06 }) });
}

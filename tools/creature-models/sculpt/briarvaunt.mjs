// Briarvaunt (Grass / Ghost, grown from Nettlewisp): a great forest lion with a stag's crown. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a heavy lion on four thick legs, teal and moss green, the coat fading to blue-grey on the legs, where pale stripes of light
// wind round them down to big paws with lilac claws; a pale mint lion's face, stern, with slanting eyes and a nose of glowing teal and small fangs; a
// ruff of moss, its outer edge and the ridge of the back lilac; a wide crown of grey branches hung with little lights, blue, lilac and mint, and
// green leaves, a dark wisp curling up between them; on the breast a shield of bark with two flames for eyes and a star of light; bright veins fanning over the
// shoulders, brown vines over the flanks; a plume of a tail that sweeps down, out to its left and up into a crest, thorny twigs climbing round it; spirit lights adrift.
// The stance is the game's: facing -Y, four feet planted, the head straight.
import { DEG, across, add, clamp, cone, cross, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, leaf, lockOf, mouthOf, sideOf, skinBy, sky, skyRamps, snap, strand, stream } from './lib/kit.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';

const RAMPS = {
  coat: [[0, '#14282a'], [0.22, '#2a4a48'], [0.45, '#4a7468'], [0.65, '#6e9a84'], [0.85, '#9cc0a4'], [1, '#cfe6cc']],
  moss: [[0, '#1c3818'], [0.25, '#3a6430'], [0.5, '#649248'], [0.72, '#8ab864'], [0.9, '#b4d88c'], [1, '#dcf0bc']],
  blue: [[0, '#1c302e'], [0.3, '#3e5e56'], [0.6, '#76958a'], [0.85, '#a8c4b4'], [1, '#d8ecdc']],
  lilac: [[0, '#3c4470'], [0.35, '#6e78ac'], [0.65, '#a0a8dc'], [0.88, '#ccd0f8'], [1, '#f0f0ff']],
  face: [[0, '#38583c'], [0.3, '#74a47c'], [0.6, '#aad4a8'], [0.85, '#d0ecc8'], [1, '#f0fce8']],
  wood: [[0, '#241c18'], [0.3, '#4c4238'], [0.55, '#7a6e5c'], [0.8, '#a89c84'], [1, '#d0c6ac']],
  bark: [[0, '#1a100a'], [0.3, '#3e2a1c'], [0.6, '#6a4e36'], [0.85, '#967654'], [1, '#bc9c74']],
  leaf: [[0, '#1c3c14'], [0.3, '#3e7424'], [0.6, '#6aa438'], [0.85, '#98cc54'], [1, '#ccec84']],
  ink: [[0, '#04100e'], [0.6, '#0e2a28'], [1, '#285450']],
  glow: [[0, '#0c7068'], [0.35, '#18b098'], [0.65, '#3ce4c0'], [0.88, '#9cfce0'], [1, '#ecfff8']],
  sky: [[0, '#1c6898'], [0.4, '#30a0cc'], [0.75, '#6cd4f0'], [1, '#d4f8ff']],
  orbL: [[0, '#6c3ca0'], [0.5, '#a86cdc'], [1, '#dcb4ff']],
  orbB: [[0, '#1c50a8'], [0.5, '#3c88e4'], [1, '#98ccff']],
  orbM: [[0, '#0c8850'], [0.5, '#34d07c'], [1, '#a8ffc4']],
  bone: [[0, '#8a9484'], [1, '#fcfff4']],
  mouth: [[0, '#2c0c14'], [0.5, '#8c3040'], [1, '#d8747c']],
};
// from the moss of the brow to the mint of the muzzle without a border: f0 � f8
Object.assign(RAMPS, skyRamps([[0, RAMPS.moss], [1, RAMPS.face]], 8, 'f'));

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const on = (j) => () => [[j, 1]];
/** A drawn line: a lash, a lip. */
const line = (S, name, joint, pts, w, m = 'ink', s = 0.2) => S.sweep(name, { pts, seg: 14, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s }), skin: on(joint) });
const FEET = { FL: [1, -0.9], FR: [-1, 0.9], BL: [1, 0.9], BR: [-1, -0.9] };
/** Four legs: shoulder, elbow, wrist in front; hip, knee, hock behind. */
export const LEG = Object.fromEntries(Object.entries(FEET).map(([n, [o, d]]) => { const q = n[0] === 'F' ? [[4.4, -6.0, 15.0], [5.1, -4.6, 9.4], [5.3, -6.0, 3.9]] : [[4.2, 7.6, 14.4], [5.2, 5.4, 9.6], [5.2, 9.0, 4.6]]; const [hip, knee, ankle] = q.map(([x, y, z], i) => [o * x, y + d * [0, 0.55, 1][i], z]); return [n, { hip, knee, ankle }]; }));
export const HEAD = { at: [0, -12.4, 26.0], pitch: 3, k: 1.22 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]]; const headPlace = placeAt(HEAD.at, HB, HEAD.k);
// the skull's masses in the head's own frame
const SKULL = [[rbox([3.1, 2.8, 2.7], [0, 0.3, 0.8], 1.7), 0], [rbox([1.95, 2.3, 1.55], [0, -2.9, -0.55], 1.05), 1.1], [cone([0, -1.9, 1.9], [0, -4.7, 0.45], 1.15, 0.85), 0.8], ...[1, -1].flatMap((o) => [[ell([1.15, 0.95, 0.85], [o * 0.9, -4.75, -0.5]), 0.4], [ell([1.2, 1.9, 1.5], [o * 2.6, -0.8, -0.9]), 0.8]])];
const skull = skinOf(SKULL); const EYE = Object.fromEntries(SIDES.map((s) => [s, eyeOn(skull.front(sideOf(s) * 2.0, 1.1, 0.05, -8), sideOf(s), 20, 0.3)]));
export const EYES = Object.fromEntries(SIDES.map((s) => [s, { at: headPlace.p(EYE[s].at), axes: EYE[s].axes.map(headPlace.n) }]));
export const TAIL = [[0, 9.4, 16.6], [2.4, 15.2, 13.4], [7.2, 17.4, 11.0], [12.0, 17.2, 13.0], [13.6, 16.0, 18.4], [11.8, 15.2, 23.6], [12.2, 14.6, 28.0], [15.2, 14.2, 30.6], [18.6, 14.0, 30.4]];
const TAIL_R = [1.5, 1.75, 1.75, 1.9, 2.1, 2.4, 2.5, 1.7, 0.3];
export const TAIL_JOINTS = 6;
export const J = {
  body: [0, 2.0, 15.6], chest: [0, -2.4, 17.0], head: [0, -9.0, 22.8], jaw: headPlace.p([0, -0.9, -1.7]), eye: { L: EYES.L.at, R: EYES.R.at }, ear: { L: headPlace.p([2.7, 0.4, 2.7]), R: headPlace.p([-2.7, 0.4, 2.7]) },
  mane: lr([4.4, -7.4, 23.4]), maneT: [0, -6.0, 26.6], maneC: [0, -11.0, 19.4], wisp: headPlace.p([0, -0.6, 3.2]), hang: { L: [10.0, -9.0, 34.0], R: [-10.0, -9.0, 34.0] }, core: [0, -11.9, 15.0], motes: [0, 0, 22],
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, 0.03 + (i / TAIL_JOINTS) * 0.88)),
};
const tailW = (u) => chainW('tail', TAIL_JOINTS, 'body', u);
const BONES = [
  ['body', ell([4.6, 6.0, 4.8], [0, 6.0, 15.6])], ['chest', ell([5.4, 5.6, 5.8], [0, -5.4, 17.0])],
  ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, 3.0, 2.4)], [`shin${n}`, cone(l.knee, l.ankle, 2.3, 1.8)], [`foot${n}`, cone(l.ankle, [l.ankle[0], l.ankle[1] - 1.6, 1.4], 1.9, 2.0)]]),
];
const trunkW = skinBy(BONES, 1.8); const only = (re) => (p) => { const w = trunkW(p).filter(([j]) => re.test(j)); const t = w.reduce((a, x) => a + x[1], 0); return t > 0.02 ? w.map(([j, x]) => [j, x / t]) : [['chest', 1]]; };
const coreW = only(/^(body|chest)$/);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(613); const jit = (a) => (R() * 2 - 1) * a;
  const f = trunk(S); paws(S); head(S); crown(S, jit); mane(S, R, jit); ridge(S, f, R, jit); shield(S); veins(S, f); tail(S, R, jit); motes(S);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.003 });
}

function trunk(S) {
  const f = field([-9.4, -12.8, 1.8], [9.4, 14.4, 27.6], 0.26);
  f.add(ell([5.8, 6.0, 6.4], [0, -5.0, 16.8])); f.add(ell([4.9, 7.0, 5.0], [0, 2.4, 16.0]), 2.6); f.add(ell([5.1, 5.2, 5.4], [0, 7.4, 15.8]), 2.4); f.add(cone([0, -6.4, 20.0], [0, -9.8, 25.4], 4.8, 3.8), 1.8); f.add(cone([0, -3, 21.8], [0, 8.6, 20.4], 1.2, 1.1), 1.4);
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.hip[0]); const F = n[0] === 'F';
    f.add(ell(F ? [2.4, 3.3, 4.8] : [2.5, 3.9, 4.9], add(l.hip, [o * 0.4, F ? 0.2 : -0.5, F ? 0.8 : -0.6])), 0.9); f.add(cone(l.hip, l.knee, F ? 3.1 : 3.3, 2.45), 0.9); f.add(cone(l.knee, l.ankle, 2.4, 1.85), 0.5); f.add(ell([1.85, 2.0, 2.4], add(lerp3(l.knee, l.ankle, 0.3), [o * 0.1, F ? 0.2 : 0.5, 0])), 0.5); f.add(cone(l.ankle, [l.ankle[0], l.ankle[1] - 1.0, 2.2], 1.85, 2.0), 0.6);
  }
  const grain = (x, y, z) => Math.sin(z * 1.5 - Math.abs(y) * 0.5 + Math.abs(x) * 0.7 + 0.8 * Math.sin(y * 0.9 + z * 0.4)); f.warp(f.lo, f.hi, (x, y, z) => 0.1 * grain(x, y, z));
  S.surface('trunk', f, {
    tris: 2150, crease: 1.2, ao: 0.42, whole: true, skin: trunkW, colour: 1.1,
    paint: (p, n, { cav, ridge }) => { const s = 0.54 - 0.7 * cav + 0.18 * (ridge - 0.2) + 0.12 * n[2] - 0.16 * ss(0, -0.9, n[2]) + 0.05 * grain(...p); return p[2] < 8.6 + 0.7 * Math.sin(p[0] * 2 + p[1] * 1.3) ? { m: 'blue', s: s + 0.04 } : { m: 'coat', s: s - 0.04 }; },
  });
  return f;
}

/** Big blue-grey paws, lilac claws, and the bands of light wound round each lower leg. */
function paws(S) {
  const f = field([-3.4, -5.6, -0.5], [3.4, 3.0, 4.6], 0.18); f.add(cone([0, 0.3, 3.4], [0, 0, 1.8], 1.6, 1.9)); f.add(ell([2.45, 2.7, 1.7], [0, -1.2, 1.5]), 0.8); const T = [-1.75, -0.6, 0.6, 1.75]; for (const x of T) f.add(ell([0.82, 1.45, 1.15], [x, -2.9 + Math.abs(x) * 0.28, 1.15]), 0.12); f.sub(rbox([6, 8, 3], [0, 0, -3], 0.05), 0.2);
  const c = field([-3, -6.2, -0.3], [3, -2.6, 2.2], 0.13); for (const x of T) { const y = -3.9 + Math.abs(x) * 0.28; c.add(cone([x, y, 1.3], [x * 1.05, y - 1.0, 0.8], 0.46, 0.3), 0.1); c.add(cone([x * 1.05, y - 1.0, 0.8], [x * 1.06, y - 1.5, 0.1], 0.3, 0.06), 0.1); }
  for (const [n, l] of Object.entries(LEG)) {
    const a = l.ankle; const t = Math.sign(a[0]) * 7 * DEG; const place = placeAt([a[0], a[1] - (n[0] === 'F' ? 0.4 : 0.9), 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], 1.1); const skin = (p) => { const w = ss(a[2] + 1.2, a[2] - 0.9, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; };
    S.surface(`paw ${n}`, f, { tris: 360, place, skin, crease: 0.6, ao: 0.5, paint: (p, m, { cav }) => ({ m: 'blue', s: 0.62 - 0.8 * cav + 0.16 * m[2] + 0.07 * Math.sin(p[0] * 7 + p[1] * 5) }) }); S.surface(`claws ${n}`, c, { tris: 110, place, skin, ao: 0.2, paint: () => ({ m: 'lilac', s: 0.8 }) });
  }
}

/** Points wound round a limb from `a` to `b`, `r` out. */
const wind = (a, b, r0, r1, a0, turns, n = 14) => { const d = unit(sub(b, a)); const u = across([0, -1, 0], d); const v = cross(d, u); return Array.from({ length: n }, (_, i) => { const t = i / (n - 1); const g = (a0 + turns * 360 * t) * DEG; const r = mix(r0, r1, t); return add(lerp3(a, b, t), add(mul(u, Math.cos(g) * r), mul(v, Math.sin(g) * r))); }); };
function veins(S, f) {
  const strip = (name, P, w, m, s, glow, skin = trunkW, seg = 0, over = 0.05) => { const Q = P.map((p) => snap(f, p, over)); S.sweep(name, { pts: Q, seg: seg || (Q.length - 1) * 2, sides: 4, up: (t) => f.grad(...spline(Q, t)), caps: false, ao: 0, occludes: false, width: (t) => w * (0.25 + 0.75 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) ** 0.6), thick: 0.13, paint: ({ top }) => ({ m, s: s + 0.12 * top, glow }), skin }); };
  // light wound round the lower legs, slanting
  for (const [n, l] of Object.entries(LEG)) { const o = Math.sign(l.hip[0]); for (let i = 0; i < 4; i++) { const a = lerp3(l.knee, l.ankle, -0.2 + i * 0.24); const b = lerp3(l.knee, l.ankle, 0.22 + i * 0.24); strip(`band ${n}${i}`, wind(a, b, 3.2, 2.6, o * (100 + i * 14), -o * 0.62, 9), 0.26, 'sky', 0.62, 0.05, trunkW, 8); } }
  // veins fanning from the withers over the shoulders, front and behind, and on down the flank
  for (const o of [1, -1]) {
    const V = [[[-1.0, 23.0], [-3.2, 20.4], [-5.2, 17.0], [-5.6, 13.0]], [[-0.4, 22.8], [-1.4, 20.0], [-2.6, 17.0], [-3.0, 13.4]], [[0.2, 22.6], [0.8, 20.0], [0.6, 17.4], [-0.2, 14.6]], [[0.8, 22.4], [2.6, 20.2], [3.2, 18.0], [2.6, 15.8]]];
    V.forEach((l, i) => strip(`vein ${o}${i}`, Array.from({ length: 9 }, (_, k) => { const [y, z] = spline(l, k / 8); const t = k / 8; return [o * mix(1.2, 7.6, ss(0, 0.5, t)), y, z]; }), 0.2, 'sky', 0.62, 0.08, trunkW, 11, 0.62));
    // brown vines over the flanks and thighs
    [[[-8.6, 11.4], [-6.4, 13.4], [-4.0, 16.0], [-1.4, 15.2], [1.6, 13.0]]].forEach((l, i) => strip(`vine ${o}${i}`, Array.from({ length: 10 }, (_, k) => { const [y, z] = spline(l, k / 9); return [o * 8.4, y, z]; }), 0.3, 'wood', 0.5, 0, trunkW, 13));
    // two vines of bark lying on the leaves, over the flank and round the thigh
    [[[-0.6, 12.4], [1.4, 15.0], [3.8, 17.6], [6.8, 19.4], [9.8, 18.4]], [[3.8, 17.6], [5.8, 15.0], [8.0, 12.6], [9.6, 9.6]]].forEach((l, i) => { const Q = Array.from({ length: 10 }, (_, k) => { const [y, z] = spline(l, k / 9); return snap(f, [o * 8.6, y, z], 0.62 + 0.14 * Math.sin(k * 1.9)); }); S.sweep(`bark vine ${o}${i}`, { pts: Q, seg: 16, sides: 5, up: (t) => f.grad(...spline(Q, t)), caps: false, whole: true, ao: 0.3, width: (t) => 0.4 * (1 - 0.5 * t) + 0.03 * Math.sin(t * 40), paint: ({ top, t }) => ({ m: 'wood', s: 0.44 + 0.18 * top + 0.08 * Math.sin(t * 34) }), skin: trunkW }); });
  }
}

function head(S) {
  const at = { place: headPlace, whole: true }; const H = on('head'); const f = field([-4.9, -7.2, -3.6], [4.9, 4.4, 4.8], 0.14); for (const [q, k] of SKULL) f.add(q, k);
  for (const s of SIDES) { const o = sideOf(s); f.add(ell([1.6, 0.4, 0.95], EYE[s].at, EYE[s].axes), 0.35); f.add(cone(add(skull.front(o * 0.8, 1.75, 0, -8).p, [0, 0.05, 0]), add(skull.front(o * 3.0, 2.95, 0, -8).p, [0, 0.15, 0]), 0.42, 0.5), 0.5); }
  const lipZ = (x, y) => -1.28 + 0.06 * x * x - 0.05 * (y + 5); const mouth = mouthOf(f, { lipZ, xc: 1.66, yc: -4.15, yb: -2.0, deep: 1.25 }); const whole = field(f.lo, f.hi, f.h); whole.v.set(f.v); mouth.carve();
  S.surface('head', f, { ...at, tris: 2200, crease: 0.8, error: 0.018, ao: 0.35, skin: H, paint: (p, n, { cav, ridge }) => { const inner = p[1] > -1.2 && n[2] < 0 ? null : mouth.inside(p, n); if (inner) return inner; 
    // pale all over, darker green only about the eyes, over the brows and back towards the ruff, every change a soft one
    const ax = Math.abs(p[0]); const e = Math.hypot((ax - 2.1) / 1.5, (p[2] - 1.35) / 1.15); const mint = clamp(1.06 - 0.8 * ss(1.55, 0.7, e) * ss(-0.5, -1.6, p[1]) - 0.9 * ss(-1.7, 1.4, p[1] + 0.25 * ax) - 0.34 * ss(1.9, 3.4, p[2]) + 0.05 * Math.sin(p[2] * 5 + ax * 4));
    return { m: sky(mint, 8, 'f'), s: Math.max(0.2, mix(0.5, 0.7, mint) - 0.45 * cav + 0.14 * (ridge - 0.3) + 0.12 * n[2] - 0.08 * ss(1.3, 0.5, e)) }; } });
  mouth.finish(S, { place: headPlace, tris: 480, fur: 'f8', tone: 0.68, tongue: 'mouth', bone: 'bone', teeth: 1.0, chin: [[ell([1.15, 0.9, 0.75], [0, -4.9, -2.35]), 0.5]] });
  const nose = field([-1.5, -6.6, -0.6], [1.5, -4.4, 1.3], 0.09); nose.add(rbox([0.85, 0.5, 0.26], [0, -5.45, 0.55], 0.24)); nose.add(cone([0, -5.55, 0.4], [0, -5.6, -0.1], 0.42, 0.18), 0.25); S.surface('nose', nose, { ...at, tris: 160, ao: 0, skin: H, paint: (p) => ({ m: 'glow', s: 0.3 + 0.3 * ss(0.45, 0.8, p[2]), glow: 0.12 }) });
  for (const s of SIDES) {
    const E = EYE[s]; const o = sideOf(s); const w = placeAt(E.at, E.axes); const place = placeAt(headPlace.p(E.at), E.axes.map(headPlace.n), HEAD.k);
    const e = field([-1.9, -0.8, -1.2], [1.9, 0.8, 1.2], 0.09); e.add(ell([1.55, 0.6, 0.86], [0, 0, 0])); e.and({ d: (x, y, z) => z - 0.6 - 0.08 * o * x }, 0.12);
    S.surface(`eye ${s}`, e, { tris: 280, place, ao: 0, occludes: false, colour: 2.4, error: 0.02, skin: on(`eye${s}`), paint: ([x, , z]) => { const r = Math.hypot(x / 1.55, z / 0.86); if (r > 0.8 || z > 0.42 + 0.08 * o * x) return { m: 'ink', s: 0.12 }; const q = Math.hypot((x + o * 0.12) / 0.27, z / 0.75); return q < 1 ? { m: 'ink', s: 0.1 } : { m: 'glow', s: 0.82 - 0.3 * r, glow: 0.3 }; } });
    if (process.env.LOOK) continue;
    const q = (l) => l.map(([x, z]) => headPlace.p(snap(whole, w.p([x * o, -0.4, z]), 0.1))); line(S, `shut ${s}`, `shut${s}`, q([[-1.2, -0.25], [-0.5, -0.4], [0.3, -0.3], [1.3, 0.2]]), 0.2); line(S, `happy ${s}`, `happy${s}`, q([[-1.1, -0.35], [-0.5, 0.12], [0.2, 0.3], [1.2, 0.05]]), 0.22);
  }
  // leafy ears, and the dark wisp curling off the crown
  for (const s of SIDES) { const o = sideOf(s); for (const [i, [a, b, W, m]] of [[[2.5, 0.2, 2.4], [5.2, 0.6, 4.6], 1.35, 'moss'], [[2.7, 0.0, 2.2], [4.9, 0.0, 3.6], 0.8, 'face']].entries()) leaf(S, `ear ${s}${i}`, { root: headPlace.p([o * a[0], a[1], a[2]]), tip: headPlace.p([o * b[0], b[1], b[2]]), W: W * HEAD.k, bow: [0, -0.3 - 0.3 * i, 0.5], face: [o * 0.2, -1, 0.35], m, tone: 0.06, seg: 6, skin: on(`ear${s}`) }); }
  S.sweep('wisp', { pts: [[0, 0.6, 2.8], [0.9, 0.5, 4.2], [0.5, 0.3, 5.5], [-0.7, 0.2, 6.3], [-0.9, 0.2, 7.5], [0.1, 0.2, 8.0], [0.5, 0.2, 7.3]].map(headPlace.p), seg: 16, sides: 7, up: [0, -1, 0], caps: false, whole: true, ao: 0.2, width: (t) => spline1([0.95, 0.6, 0.55, 0.48, 0.36, 0.26, 0.05], t), paint: ({ side: x }) => ({ m: 'ink', s: 0.8 + 0.2 * x }), skin: (p, { t }) => { const k = ss(0.05, 0.6, t); return [['head', 1 - k], ['wisp', k]]; } });
}

/** The crown of branches, lights hung in it and leaves about its tips. */
function crown(S, jit) {
  const T = [
    [[2.0, -10.4, 29.2], [6.2, -9.2, 31.0], [10.6, -8.6, 33.0], [13.0, -8.4, 36.6], [11.2, -8.8, 40.0], 1.15, 0.42], [[5.6, -9.4, 30.8], [6.9, -9.6, 33.6], [6.6, -9.8, 36.8], [4.8, -10.2, 38.8], [2.9, -10.4, 38.6], 0.82, 0.32], [[9.6, -8.8, 32.6], [9.7, -8.4, 35.0], [8.7, -8.4, 37.4], [8.4, -8.6, 39.6], [7.5, -8.8, 40.6], 0.66, 0.28],
    [[11.8, -8.5, 34.2], [13.6, -8.2, 34.4], [15.4, -8.0, 35.6], [16.6, -8.0, 35.4], [17.4, -8.0, 36.2], 0.56, 0.24], [[3.8, -9.9, 30.0], [3.7, -10.8, 31.4], [2.9, -11.3, 32.8], [3.2, -11.4, 34.2], [2.5, -11.4, 35.0], 0.6, 0.24], [[8.0, -9.0, 31.8], [9.8, -9.6, 31.2], [11.6, -10.0, 31.6], [13.0, -10.2, 30.8], [14.2, -10.2, 31.2], 0.5, 0.2],
  ];
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; const f = field([Math.min(o * 0.6, o * 18), -12.6, 27.6], [Math.max(o * 0.6, o * 18), -6.8, 41.6], 0.18);
    for (const q of T) { const P = q.slice(0, 5).map(X); for (let i = 0; i < 9; i++) f.add(cone(spline(P, i / 9), spline(P, (i + 1) / 9), mix(q[5], q[6], i / 9), mix(q[5], q[6], (i + 1) / 9)), 0.3); }
    f.warp(f.lo, f.hi, (x, y, z) => 0.08 * Math.sin(x * 3.1 + z * 2.3) + 0.05 * Math.sin(z * 5.3 - x * 2));
    S.surface(`antler ${s}`, f, { tris: 920, crease: 0.5, ao: 0.35, whole: true, error: 0.03, skin: on('head'), paint: (p, n, { cav, ridge }) => ({ m: 'wood', s: 0.54 - 0.5 * cav + 0.2 * (ridge - 0.3) + 0.1 * Math.sin(p[0] * 3.1 + p[2] * 2.3) + 0.12 * n[2] }) });
    // lights: they hang by a thread's length and swing together
    [[[3.0, -10.6, 37.2], 0.85, 'orbM'], [[6.6, -10.2, 35.0], 0.75, 'orbB'], [[9.0, -9.2, 35.4], 0.8, 'orbL'], [[5.0, -10.4, 32.2], 0.72, 'orbL'], [[12.0, -9.2, 32.2], 0.95, 'orbB'], [[13.6, -8.8, 35.2], 0.7, 'orbL'], [[10.8, -9.4, 38.2], 0.7, o > 0 ? 'orbB' : 'orbM'], [[11.6, -10.2, 28.8], 0.62, 'orbM']].forEach(([a, r, m], i) => {
      const g = field([-1.2, -1.2, -1.4], [1.2, 1.2, 1.9], 0.2); g.add(ell([r, r, r], [0, 0, 0])); g.add(cone([0, 0, r * 0.6], [0, 0, r * 1.9], r * 0.45, 0.05), 0.4); S.surface(`light ${s}${i}`, g, { tris: 46, place: placeAt(X(a), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0, occludes: false, skin: on(`hang${s}`), paint: (p, n) => ({ m, s: 0.62 - 0.36 * n[1] - 0.1 * p[2], glow: 0.16 }) });
    });
    [[[11.2, -8.8, 40.0], [-0.6, 0, 0.5]], [[13.0, -8.4, 37.4], [1, -0.1, 0.6]], [[16.8, -8.0, 35.6], [0.8, 0, -0.5]], [[8.2, -8.6, 40.0], [-0.7, 0, 0.8]], [[14.0, -10.2, 31.2], [0.8, -0.2, -0.7]], [[4.4, -10.2, 38.8], [0.2, -0.2, 1]], [[2.6, -11.4, 35.0], [-0.8, -0.2, 0.6]], [[9.6, -9.0, 31.4], [0.4, -0.2, -1]], [[15.2, -8.0, 35.6], [0.1, 0, 1]]].forEach(([a, d], i) => { const r = X(a); leaf(S, `crown leaf ${s}${i}`, { root: r, tip: add(r, mul(unit(X(d)), 1.9 + jit(0.4))), W: 0.62, bow: [0, -0.3, 0.2], face: [0, -1, 0.5], m: 'leaf', seg: 4, tone: jit(0.1), skin: on('head') }); });
  }
}

/** A lock grown out of a field along `d`. */
function tuftOf(S, name, f, q, d, L, W, R, o) {
  const n = f.grad(...q); const t = unit(across(d, n)); const lift = o.lift ?? 0.25; const u = o.curl ?? 0.8;
  lockOf(S, name, { seg: 5, base: 0.3, tipS: 0.82, flank: 0.2, full: 0.36, thick: 0.34, ao: 0.45, spread: 1.0, ...o, W, out: n, pts: [q, add(q, add(mul(t, L * 0.36), mul(n, L * lift * 0.8))), add(q, add(mul(t, L * 0.72), mul(n, L * lift))), add(q, add(mul(t, L), mul(n, L * lift * u)))] }, R, o.n ?? 2);
}
function mane(S, R, jit) {
  const f = field([-8.6, -14, 13], [8.6, 0.6, 31], 0.3); f.add(ell([5.2, 4.0, 5.4], [0, -8.6, 23.4])); f.add(ell([5.9, 4.8, 5.8], [0, -6.0, 21.2]), 2.0); f.add(ell([3.4, 2.4, 4.0], [0, -10.8, 19.2]), 1.6);
  const w = (p) => { const h = ss(17, 24, p[2]) * ss(-3, -9, p[1]); return [['head', h], ['chest', 1 - h]]; };
  S.surface('mane mass', f, { tris: 420, error: 0.12, ao: 0.4, skin: w, paint: (p, n) => ({ m: 'coat', s: 0.36 + 0.1 * Math.sin(Math.atan2(p[0], p[2] - 22) * 16) + 0.06 * n[2] }) });
  const part = (p, k) => { const s = Math.abs(p[0]) / 6; const up = ss(24, 28, p[2]); const dn = ss(21, 18, p[2]) * ss(5, 2, Math.abs(p[0])); const j = up > 0.5 && s < 0.7 ? 'maneT' : dn > 0.5 ? 'maneC' : p[0] > 0 ? 'maneL' : 'maneR'; return [...w(p).map(([a, x]) => [a, x * (1 - k)]), [j, k]]; };
  // three wreaths round the neck, each behind the last: moss next to the face, then coat and moss, the outermost lilac
  const rings = [[-10.6, 5.0, 17, 4.6, 1.2, -0.55, 0.45], [-8.2, 5.6, 16, 5.4, 1.4, -0.4, 0.8], [-5.8, 6.0, 15, 5.0, 1.4, -0.3, 1.0], [-3.4, 6.0, 14, 4.6, 1.25, -0.3, 1.0]];
  rings.forEach(([y, r, n, L, W, out, back], k) => { for (let i = 0; i < n; i++) {
    const a = ((i + 0.5 * (k % 2)) / n) * Math.PI * 2 + jit(0.1); const c = [0, y, 22.6]; const at = snap(f, add(c, [Math.sin(a) * (r + 1), 0, Math.cos(a) * (r + 1)]), -0.2); const low = Math.cos(a) < -0.75; if (k > 1 && Math.cos(a) < (k === 3 ? 0 : -0.45)) continue;
    const m = k === 0 ? 'moss' : k === 1 ? (R() < 0.45 ? 'moss' : 'coat') : R() < (k === 3 ? 0.8 : 0.4) ? 'lilac' : R() < 0.5 ? 'coat' : 'moss'; const len = L * (1 + jit(0.3)) * (low ? 0.8 : 1);
    tuftOf(S, `mane ${k}.${i}`, f, at, [Math.sin(a) * 0.5 + jit(0.25), back, Math.cos(a) * 0.35 + out + jit(0.2)], len, W * (1 + jit(0.15)), R, { m, tone: (k === 0 ? 0.02 : -0.02) + jit(0.07), lift: 0.3 + 0.05 * k, curl: 0.5 + 0.9 * R(), n: R() < (k === 0 ? 0.6 : 0.35) ? 2 : 1, skin: (p, { t }) => part(p, 0.85 * ss(0.05, 0.8, t)) });
  } });
  for (let i = 0; i < 17; i++) { const z = 27.4 - Math.floor(i / 6) * 2.4 + jit(0.3); const x = mix(-4.2, 4.2, ((i % 6) + 0.5 * (Math.floor(i / 6) % 2)) / 5.5); tuftOf(S, `nape ${i}`, f, snap(f, [x, 0.4, z], -0.2), [x * 0.1 + jit(0.2), 0.5, -1], 3.9 + jit(0.8), 1.25, R, { m: i % 3 === 0 ? 'lilac' : i % 3 === 1 ? 'coat' : 'moss', tone: jit(0.06), lift: 0.26, n: 1, skin: (p, { t }) => part(p, 0.6 * ss(0.05, 0.8, t)) }); }
  for (let i = 0; i < 9; i++) { const x = mix(-3.4, 3.4, i / 8); tuftOf(S, `beard ${i}`, f, snap(f, [x, -13, 21.6 + 0.06 * x * x], -0.2), [x * 0.08 + jit(0.2), -0.1, -1], 3.3 - 0.1 * x * x + jit(0.6), 1.15, R, { m: i % 3 === 1 ? 'coat' : 'moss', tone: jit(0.06), lift: 0.2, n: 2, skin: (p, { t }) => part(p, 0.85 * ss(0.05, 0.8, t)) }); }
}
/** Lilac and green tufts along the spine and over the hips and shoulders. */
function ridge(S, f, R, jit) {
  for (const o of [1, -1]) for (let i = 0; i < 16; i++) { const y = mix(-7.6, 2.4, (i % 4) / 3) + jit(0.6); const z = 18.6 - Math.floor(i / 4) * 2.3 + jit(0.5); tuftOf(S, `flank ${o}${i}`, f, snap(f, [o * 9, y, z], -0.15), [o * 0.05, 0.4, -1 + jit(0.2)], 2.9 + jit(0.6), 1.05, R, { m: i % 3 ? 'coat' : 'moss', tone: -0.04 + jit(0.08), lift: 0.1, n: 1, seg: 4, skin: trunkW }); }
  for (let i = 0; i < 13; i++) { const y = mix(-1.0, 10.4, i / 12); const x = (i % 2 ? 1 : -1) * (0.7 + jit(0.4)); tuftOf(S, `ridge ${i}`, f, snap(f, [x, y, 24], -0.15), [x * 0.35, 1, 0.1], 3.6 + jit(0.8), 1.05, R, { m: i % 4 === 3 ? 'moss' : 'lilac', tone: jit(0.06), lift: 0.42, n: 2, skin: coreW }); }
  // the coat runs on: shingles of leaf from the shoulders over back, flank and rump down the thigh, smaller the further they go
  const lay = (name, q, d, L, W, i) => { const n = f.grad(...q); const t = unit(across(d, n)); const m = R(); strand(S, name, { seg: 3, base: 0.32, tipS: 0.8, flank: 0.2, full: 0.36, thick: 0.34, ao: 0.4, m: m < 0.5 ? 'moss' : m < 0.93 ? 'coat' : 'lilac', tone: jit(0.08) - 0.02, W, out: n, skin: trunkW, pts: [q, add(q, add(mul(t, L * 0.5), mul(n, 0.42))), add(q, add(mul(t, L), mul(n, 0.3 + 0.12 * (i % 3))))] }); };
  for (let k = 0; k < 10; k++) { const y = 13.0 - k * 1.55; const small = mix(1, 0.72, ss(1, 11, y)); for (let i = 0; i < 13; i++) { const th = (-126 + (252 * (i + 0.5 * (k % 2) + 0.25 + jit(0.14))) / 13) * DEG; if ((Math.abs(th) < 0.16 && k > 2) || (k === 0 && Math.abs(th) > 1.5)) continue; const q = snap(f, [Math.sin(th) * 8.6, y + jit(0.35), 16.2 + Math.cos(th) * 7.4], -0.12); const down = Math.abs(Math.sin(th)); lay(`coat ${k}.${i}`, q, [jit(0.2), mix(1, 0.75, down), -0.75 * down], 3.3 * small * (1 + jit(0.18)), 1.12 * small * (1 + jit(0.1)), i); } }
  for (const o of [1, -1]) for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const y = 3.9 + i * 1.9 + 0.8 * (k % 2) + jit(0.3); lay(`thigh ${o}${k}.${i}`, snap(f, [o * 9, y, 14.4 - k * 1.55 + jit(0.25)], -0.12), [0, 0.45, -1], 2.4 - 0.2 * k + jit(0.3), 0.92 - 0.06 * k, i + k); }
  for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) { const x = (i - 2 + 0.5 * (k % 2)) * 1.9 + jit(0.25); if (Math.abs(x) < 1.0 && (k === 1 || k === 2)) continue; lay(`rump ${k}.${i}`, snap(f, [x, 13.6, 18.4 - k * 1.9 + jit(0.25)], -0.12), [x * 0.08, 0.2, -1], 2.6 - 0.15 * k + jit(0.3), 0.98, i + k); }
}

/** The shield of bark on its breast: two flames, a star, a few runes of light. */
function shield(S) {
  const c = [0, -11.15, 15.0]; const n = unit([0, -1, -0.17]); const up = across([0, 0, 1], n); const P = placeAt(c, [cross(up, n), up, n]);   // its frame: x across, y up, z out
  const out = (x, y) => { const ax = Math.abs(x); const top = 4.6 - 1.5 * ss(3.4, 1.0, ax) + 0.9 * ss(2.8, 4.2, ax); const w = y > 1 ? 4.3 : 4.3 * Math.sqrt(Math.max(0, 1 - ((y - 1) / 6.9) ** 2)); return Math.max((ax - w) * 0.85, (y - top) * 0.8, -5.9 - y); };
  const f = field([-5.4, -6.8, -3.2], [5.4, 6.6, 1.6], 0.2); const groove = (x, y) => Math.sin(x * 3.4 + 0.7 * Math.sin(y * 1.1)) ** 4;
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const e = out(x, y); const h = 0.55 - 0.055 * x * x - 0.02 * y * y; return Math.max(e, Math.abs(z - h) - 0.5 + 0.16 * groove(x, y)) * 0.85; } });
  S.surface('shield', f, { tris: 760, place: P, crease: 0.5, ao: 0.4, whole: true, error: 0.03, skin: on('chest'), paint: (p, m, { cav }) => { const e = out(p[0], p[1]); return { m: 'bark', s: e > -0.5 ? 0.2 : 0.56 - 0.3 * groove(p[0], p[1]) - 0.4 * cav + 0.05 * Math.sin(p[1] * 4) }; } });
  const top = (x, y) => 0.55 - 0.055 * x * x - 0.02 * y * y + 0.5; const at = (x, y, k = 0.05) => P.p([x, y, top(x, y) + k]);
  const flat = (name, pts, w, m, s, glow) => S.sweep(name, { pts: pts.map(([x, y]) => at(x, y)), seg: 8, sides: 6, round: 0.6, up: n, caps: false, ao: 0, occludes: false, width: w, thick: (t) => 0.4 * w(t) + 0.02, paint: ({ side: x, t }) => ({ m, s: s - 0.35 * Math.abs(x) - 0.1 * t, glow }), skin: on('core') });
  for (const o of [1, -1]) flat(`flame ${o}`, [[o * 2.2, 0.5], [o * 2.1, 1.6], [o * 2.45, 2.6], [o * 2.1, 3.8]], (t) => 0.92 * Math.sin(Math.PI * clamp(0.12 + 0.88 * t)) ** 0.8 * (1 - 0.45 * t) + 0.01, 'orbM', 0.8, 0.22);
  const g = field([-1.3, -1.3, -0.5], [1.3, 1.3, 0.8], 0.13); g.add(ell([0.95, 0.95, 0.5], [0, 0, 0])); S.surface('star', g, { tris: 160, place: placeAt(at(0, -0.5, 0.1), [P.n([1, 0, 0]), P.n([0, 1, 0]), P.n([0, 0, 1])]), ao: 0, occludes: false, skin: on('core'), paint: (p) => ({ m: 'sky', s: 1.02 - 0.45 * Math.hypot(p[0], p[1]), glow: 0.26 }) });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; flat(`ray ${i}`, [[Math.sin(a) * 0.9, -0.5 + Math.cos(a) * 0.9], [Math.sin(a) * 1.5, -0.5 + Math.cos(a) * 1.5], [Math.sin(a) * 2.2, -0.5 + Math.cos(a) * 2.2]], (t) => 0.3 * (1 - t) + 0.01, 'sky', 0.75, 0.14); }
  [[[-2.7, -0.9], [-1.8, -1.3], [-2.2, -2.2]], [[2.7, -0.9], [1.7, -1.2], [2.3, -2.2]], [[-1.1, -2.6], [-0.2, -2.9], [-0.7, -3.9]], [[0.7, -2.4], [1.1, -3.3], [0.4, -4.3]]].forEach((l, i) => flat(`rune ${i}`, l, () => 0.17, 'sky', 0.7, 0.1));
}

function tail(S, R, jit) {
  stream(S, 'plume', { path: TAIL, radii: TAIL_R, rows: 9, per: 6, flow: 0.24, W: 1.25, R, y: [0, 1, 0.1], from: 0.05, to: 0.87, n: 2, skin: (p, u) => tailW(u), core: (t, a) => ({ m: 'coat', s: 0.42 + 0.1 * Math.cos(5 * a) }), style: (u, c, a, i) => ({ m: i % 7 === 3 && u > 0.3 ? 'lilac' : (i + Math.round(u * 9)) % 3 === 0 ? 'moss' : 'coat', base: 0.36, tipS: 0.86, tone: jit(0.06) - 0.02, lift: 0.5 + 1.1 * ss(0.5, 0.8, u), seg: 4, n: i % 2 ? 1 : 2, ao: 0.4 }) });
  // twigs climbing round it, with leaves
  const twig = (name, t0, t1, a0, turns, r) => { const at = (q) => { const t = mix(t0, t1, q); const c = spline(TAIL, t); const tan = unit(sub(spline(TAIL, Math.min(1, t + 0.01)), spline(TAIL, Math.max(0, t - 0.01)))); const U = across([0, 1, 0], tan); const B = cross(tan, U); const a = (a0 + turns * 360 * q) * DEG; const k = spline1(TAIL_R, t) + r + 0.5 * Math.sin(q * 9); return { p: add(c, add(mul(U, Math.cos(a) * k), mul(B, Math.sin(a) * k))), t, n: add(mul(U, Math.cos(a)), mul(B, Math.sin(a))) }; };
    S.sweep(name, { pts: Array.from({ length: 13 }, (_, i) => at(i / 12).p), seg: 20, sides: 5, up: [0, 0, 1], caps: false, ao: 0.3, whole: true, width: (q) => 0.42 * (1 - 0.7 * q) + 0.02, paint: ({ top, t }) => ({ m: 'wood', s: 0.46 + 0.16 * top + 0.08 * Math.sin(t * 40) }), skin: (p, { t }) => tailW(at(t).t) });
    for (let i = 0; i < 8; i++) { const q = 0.12 + i * 0.12; const e = at(q); const d = unit(add(e.n, [jit(0.5), jit(0.3), 0.4])); leaf(S, `${name} leaf ${i}`, { root: e.p, tip: add(e.p, mul(d, 1.9 + jit(0.4))), W: 0.66, bow: [0, 0, 0.3], face: across([0, -1, 0.4], d), m: 'leaf', seg: 4, tone: jit(0.1), skin: () => tailW(e.t) }); } };
  twig('twig a', 0.12, 0.8, 40, 1.1, 1.1); twig('twig b', 0.24, 0.66, 210, 0.8, 1.5);
}

/** Spirit lights adrift: little flames, and orbs. */
function motes(S) {
  [[[-14.0, -7, 17.0], 0.8, 'orbM', 1], [[13.6, -9, 18.6], 0.75, 'orbB', 1], [[-12.6, 3, 27.4], 0.95, 'orbL', 0], [[10.8, 4, 31.0], 1.0, 'orbL', 0], [[-13.4, -10, 25.0], 0.55, 'orbB', 0], [[15.0, 1, 24.0], 0.5, 'orbM', 0], [[-11.6, 8, 12.0], 0.7, 'orbB', 1]].forEach(([a, r, m, fl], i) => { const g = field([-1.3, -1.3, -1.4], [1.3, 1.3, 3.2], 0.2); g.add(ell([r, r, r], [0, 0, 0])); if (fl) { g.add(cone([0, 0, 0.3], [0.2, 0, r * 2.0], r * 0.7, 0.25), 0.4); g.add(cone([0.2, 0, r * 2.0], [-0.1, 0, r * 3.2], 0.25, 0.05), 0.3); } S.surface(`mote ${i}`, g, { tris: 100, place: placeAt(a, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0, occludes: false, skin: on(i % 2 ? 'motes' : 'motes2'), paint: (p, n) => ({ m, s: 0.6 - 0.34 * n[1] - 0.12 * p[2], glow: 0.16 }) }); });
}

export default { build, J };

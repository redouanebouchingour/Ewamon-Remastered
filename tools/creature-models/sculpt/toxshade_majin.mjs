// Toxshade Majin (Poison / Dark, the corrupted form): sculpted (src/sculpt.mjs), a sculpt of its own; the base stays a scad.
//
// From the sprite: a huge hunched rat, all hump and haunches, its charcoal pelt lifting off its back in tongues of black smoke; crimson
// crystals with violet flanks bursting out of the hump and shoulders, dull violet growths among them; red light webbing the hide from
// a burning star in its chest; a long whiskered muzzle with a mauve nose and two pale incisors, red slits of eyes in bruised lids, a rune
// ring burnt into its brow, blood-red drool; thin arms with long mauve fingers dipped in red; long bare feet; a ringed tail that
// swings out to its left, up and over into a barbed hook. The puddle of ground smoke in the art is scenery and not modelled.
// The stance is the game's: facing -Y, crouched on its haunches, one hand reaching, the other held to its chest.
import {
  DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { chainW, pastBend } from './lib/parts.mjs';
import { snap } from './raidori_tenjin.mjs';
import { crackLine } from './raikoni_majin.mjs';
import { SIDES, flameClump, sideOf, skinBy } from './sunjaw.mjs';

const RAMPS = {
  fur: [[0, '#09080d'], [0.2, '#1b1a22'], [0.4, '#34343e'], [0.6, '#50525c'], [0.8, '#747a84'], [1, '#a4acb2']],
  hide: [[0, '#1a1220'], [0.25, '#3c2e40'], [0.5, '#64505f'], [0.75, '#937c8c'], [1, '#c4aeb8']],
  crim: [[0, '#3a0206'], [0.3, '#960a0a'], [0.55, '#ec2010'], [0.8, '#ff5a24'], [1, '#ffb070']],
  crystal: [[0, '#2c0230'], [0.25, '#5c0a52'], [0.45, '#8c0e4c'], [0.65, '#cc1c4c'], [0.85, '#f45468'], [1, '#ffa6a4']],
  tox: [[0, '#1e0c2e'], [0.35, '#44206a'], [0.65, '#6e3e9a'], [1, '#a87cd0']],
  tooth: [[0, '#7a6480'], [1, '#f0e2f0']],
  ink: [[0, '#060409'], [1, '#221c2a']],
  mouth: [[0, '#1c040c'], [1, '#8a2436']],
  eye: [[0, '#b00808'], [0.5, '#ff2414'], [1, '#ffa870']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.7, R: 0.8 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 3.0, 9.4], chest: [0, 2.0, 15.4], head: [0, -4.8, 20.4], hump: [0, 3.4, 27.4],
  hip: legAt([4.2, 3.2, 8.8], 0), knee: legAt([7.2, -2.6, 7.4], 0.6), ankle: legAt([6.4, 2.0, 2.3], 1),
  shoulder: { L: [6.2, -2.6, 20.0], R: [-6.2, -2.6, 20.0] }, elbow: { L: [10.6, -2.4, 15.2], R: [-10.6, -3.0, 15.6] }, wrist: { L: [6.8, -8.8, 13.6], R: [-10.2, -9.8, 13.8] },
  core: [0, -5.4, 13.4],
};
export const HEAD = { at: [0, -8.6, 21.6], pitch: 16, k: 1.62 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
const EYE = [1.38, -1.95, 0.62];
J.jaw = headPlace.p([0, -0.6, -1.3]); J.drool = headPlace.p([0.2, -3.4, -1.7]);
J.eye = { L: headPlace.p(EYE), R: headPlace.p([-EYE[0], EYE[1], EYE[2]]) };
J.ear = { L: headPlace.p([2.0, 0.4, 1.7]), R: headPlace.p([-2.0, 0.4, 1.7]) };
export const TAIL = [[0, 8.0, 6.4], [2.6, 11.0, 3.2], [7.4, 11.8, 2.4], [11.8, 10.4, 5.0], [13.2, 8.8, 9.8], [12.2, 7.8, 15.0], [12.8, 7.2, 19.8], [15.4, 6.8, 22.4], [18.2, 6.6, 21.2], [19.0, 6.6, 17.6]];
export const TAIL_JOINTS = 7;
const tailAt = (u) => spline(TAIL, u);
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92));
J.wisp = [[0, 3.0, 30.6], [5.6, 5.0, 25.0], [-5.6, 5.0, 25.0]];

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([5.8, 6.0, 6.2], [0, 3.2, 9.6])], ['chest', ell([6.4, 6.4, 8.0], [0, 1.6, 21.0])],
  ...SIDES.flatMap((s) => [
    [`arm${s}`, cone(J.shoulder[s], J.elbow[s], 2.2, 1.7)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.7, 1.2)],
    [`leg${s}`, cone(J.hip[s], J.knee[s], 3.6, 2.6)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.0, 1.2)], [`foot${s}`, cone(J.ankle[s], add(J.ankle[s], [0, -4, -1.4]), 1.2, 1.1)],
  ]),
];
const bodyW = skinBy(BONES, 1.9);
const headW = () => [['head', 1]];
/** The trunk's own weights: never the arms', however near they lie. */
const trunkW = (p) => { const w = bodyW(p).filter(([j]) => !/^(arm|fore)/.test(j)); return w.length ? w : [['chest', 1]]; };
const humpW = (p, t = 0) => { const k = 0.8 * ss(0.05, 0.7, t) * ss(17, 22, p[2]); const b = ss(18, 11, p[2]); return [['chest', (1 - b) * (1 - k)], ['body', b * (1 - k)], ['hackle', k]]; };

export function build() {
  const S = sculpture(RAMPS);
  const R = rng(1313);
  const jit = (a) => (R() * 2 - 1) * a;
  const f = trunk(S);
  const A = limbs(S); cracks(S, f); feet(S); hands(S); head(S); headFur(S, R, jit); pelt(S, f, R, jit); rough(S, f, A, R, jit); crystals(S, f); core(S, f); tail(S); smoke(S, f, jit);
  return S.finish({ aoGain: 0.7, lift: 0.18, cull: 0.004 });
}

function trunk(S) {
  const f = field([-13.4, -9.4, 1.0], [13.4, 11.4, 34], 0.3);
  f.add(ell([6.0, 6.2, 6.4], [0, 3.2, 9.8])); f.add(ell([6.7, 6.3, 8.5], [0, 2.6, 22.6], [[1, 0, 0], unit([0, 1, 0.35]), unit([0, -0.35, 1])]), 2.6);
  f.add(ell([4.6, 3.6, 5.0], [0, -2.4, 16.0]), 1.8); f.add(cone([0, -2.0, 20.8], [0, -7.2, 21.4], 4.6, 3.4), 2.0); f.add(cone([0, 7.0, 7.6], [0, 9.4, 5.2], 2.2, 1.5), 1.2);
  for (const s of SIDES) {
    const o = sideOf(s); const a = J.shoulder[s]; const h = J.hip[s]; const k = J.knee[s]; const n = J.ankle[s];
    f.add(ell([2.7, 3.2, 3.4], add(a, [o * 0.4, 0.4, 0.4])), 0.7);
    f.add(ell([3.3, 5.0, 4.8], lerp3(h, k, 0.42), [[1, 0, 0], unit([0, 1, 0.3]), unit([0, -0.3, 1])]), 0.9); f.add(cone(h, k, 3.4, 2.3), 0.8); f.add(cone(k, n, 1.9, 1.0), 0.5);
  }
  // the pelt's grain, running down and back
  f.warp([-13.4, -9.4, 1.0], [13.4, 11.4, 34], (x, y, z) => 0.13 * Math.sin(Math.atan2(x, -(y - 2)) * 17 + z * 0.9 + 1.2 * Math.sin(z * 0.6)));
  const grain = (p) => Math.sin(Math.atan2(p[0], -(p[1] - 2)) * 17 + p[2] * 0.9 + 1.2 * Math.sin(p[2] * 0.6));
  S.surface('trunk', f, {
    tris: 4300, crease: 0.9, ao: 0.42, whole: true, error: 0.04, skin: trunkW,
    paint: (p, n, { cav, ridge }) => {
      if (p[2] < 3.4 && Math.abs(p[0]) > 3) return { m: 'hide', s: 0.5 - 0.7 * cav + 0.2 * n[2] };
      return { m: 'fur', s: 0.46 - 0.8 * cav + 0.12 * grain(p) + 0.2 * (ridge - 0.2) + 0.2 * n[2] + 0.06 * ss(0, -0.9, n[1]) };
    },
  });
  return f;
}

/** The arms are fields of their own: resting so near the haunches, one skin over both would tear when they lift. */
function limbs(S) {
  const out = {};
  for (const s of SIDES) {
    const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const o = sideOf(s); const y = unit(sub(w, e)); const z = across([o, 0, 0.6], y);
    const lo = [0, 1, 2].map((k) => Math.min(a[k], e[k], w[k]) - 3.4); const hi = [0, 1, 2].map((k) => Math.max(a[k], e[k], w[k]) + 3.4); const f = field(lo, hi, 0.24);
    f.add(ell([2.3, 2.6, 2.8], a)); f.add(cone(a, e, 2.15, 1.5), 0.8); f.add(cone(e, w, 1.5, 0.9), 0.4); f.add(ell([1.6, 2.4, 1.5], add(lerp3(e, w, 0.32), mul(z, 0.2)), [cross(y, z), y, z]), 0.4);
    f.warp(lo, hi, (x, v, q) => 0.09 * Math.sin((q - v) * 3.1 + 1.4 * Math.sin(x * 2)));
    const skin = (p) => { const k = pastBend(p, e, sub(e, a), sub(w, e), 1.2); const b = ss(0.6, -1.6, dot(sub(p, a), unit(sub(e, a)))); return [['chest', b], [`arm${s}`, (1 - b) * (1 - k)], [`fore${s}`, (1 - b) * k]]; };
    S.surface(`arm ${s}`, f, { tris: 760, crease: 0.8, ao: 0.4, whole: true, skin, paint: (p, n, { cav, ridge }) => { const t = dot(sub(p, e), y) / Math.hypot(...sub(w, e)); return t > 0.6 + 0.06 * Math.sin(p[0] * 5 + p[2] * 4) ? { m: 'hide', s: 0.5 - 0.7 * cav + 0.2 * n[2] } : { m: 'fur', s: 0.46 - 0.8 * cav + 0.2 * (ridge - 0.2) + 0.2 * n[2] + 0.06 * Math.sin((p[2] - p[1]) * 3.1) }; } });
    crackLine(S, `crack arm ${s}`, f, [add(a, [o * 2, -1.6, 2.2]), add(a, [o * 2.4, -1.6, 0]), add(lerp3(a, e, 0.45), [o * 1.6, -1.6, 0.4]), add(lerp3(a, e, 0.75), [o * 2, -1.2, 0]), add(lerp3(e, w, 0.15), [o * 1.6, -0.6, 0.8]), add(lerp3(e, w, 0.45), [o * 1.2, 0, 1.2])], 0.24, skin, null, 0.45);
    out[s] = f;
  }
  return out;
}

function cracks(S, f) {
  const V = (n, side, pts, w) => crackLine(S, `crack ${n}`, f, pts.map(([x, z, y]) => [x, y ?? side * 7.4, z]), w, trunkW, null, 0.45);
  const front = [[[0.4, 14.4], [1.8, 16.4], [1.4, 18.4], [3.0, 20.0], [2.8, 22.2]], [[1.4, 18.4], [-0.4, 19.6]], [[-0.8, 14.2], [-2.6, 15.6], [-3.4, 17.6], [-5.0, 18.6]], [[1.2, 12.8], [3.0, 12.0], [3.8, 10.2]], [[-0.8, 12.2], [-2.2, 10.6], [-1.6, 8.8]]]; front.forEach((L, i) => V(`f${i}`, -1, L, i ? 0.22 : 0.3));
  const back = [[[0.8, 28.6], [-0.6, 26.6], [0.8, 24.6], [-0.8, 22.4], [1.0, 20.0], [0.2, 17.6]], [[0.8, 24.6], [3.0, 23.6], [4.0, 21.4], [5.4, 20.6]], [[-0.8, 22.4], [-3.0, 21.6], [-4.2, 19.4], [-3.8, 17.4]], [[0.2, 17.6], [2.0, 16.0], [1.6, 13.8], [3.2, 12.0], [3.0, 10.2]], [[0.2, 17.6], [-1.8, 15.4], [-1.4, 13.0], [-2.8, 11.2]], [[-0.6, 26.6], [-2.8, 26.2], [-4.4, 24.6]]]; back.forEach((L, i) => V(`b${i}`, 1, L, i === 0 || i === 3 ? 0.3 : 0.22));
  for (const s of SIDES) { const o = sideOf(s); V(`s${s}1`, 0, [[o * 9, 12.4, 2.6], [o * 9, 10.6, 1.4], [o * 9.6, 9.0, 2.0], [o * 9.4, 7.0, 0.6]], 0.22); }
}

function feet(S) {
  const f = field([-3, -7.6, -0.4], [3, 2.6, 3.8], 0.16); f.add(cone([0, 0.4, 2.3], [0, 0.2, 1.0], 1.05, 1.0)); f.add(cone([0, 0.4, 0.8], [0, -3.4, 0.75], 0.95, 1.15), 0.5);
  const T = [-1.35, 0, 1.35]; for (const x of T) { f.add(cone([x * 0.6, -3.4, 0.8], [x * 1.15, -4.9, 0.85], 0.56, 0.5), 0.2); f.add(cone([x * 1.15, -4.9, 0.85], [x * 1.3, -6.0, 0.4], 0.5, 0.36), 0.1); }
  const c = field([-2.8, -8.2, -0.3], [2.8, -5, 1.2], 0.11); for (const x of T) c.add(cone([x * 1.3, -5.9, 0.42], [x * 1.42, -7.4, 0.05], 0.38, 0.05));
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 16 * DEG; const place = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], 1.12); const skin = (p) => { const w = ss(3.4, 1.8, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; };
    S.surface(`foot ${s}`, f, { tris: 520, place, skin, crease: 0.5, ao: 0.4, paint: (p, n, { cav }) => ({ m: 'hide', s: 0.56 - 0.8 * cav + 0.22 * n[2] }) }); S.surface(`toe claws ${s}`, c, { tris: 130, place, skin, ao: 0.2, paint: () => ({ m: 'crim', s: 0.44 }) });
  }
}

function hands(S) {
  // long bony fingers, hooked: y along the arm, z out of the back of the hand
  const f = field([-3, -1.8, -4.6], [3.2, 5.6, 1.6], 0.13); const c = field([-3.6, 1, -7.2], [3.8, 6.4, 0.6], 0.11); f.add(cone([0, -1.0, 0], [0, 0.6, 0], 0.85, 0.95)); f.add(ell([1.35, 1.35, 0.7], [0, 1.1, 0]), 0.5);
  for (const [x, y, L] of [[-1.15, 1.6, 0.92], [-0.38, 2.0, 1.08], [0.38, 2.0, 1.05], [1.12, 1.6, 0.92]]) { const a = [x, y, 0.1]; const b = [x * 1.35, y + 1.5 * L, 0.35]; const d = [x * 1.55, y + 2.2 * L, -1.1 * L]; const e = [x * 1.55, y + 2.0 * L, -2.3 * L]; f.add(cone(a, b, 0.46, 0.42), 0.14); f.add(cone(b, d, 0.44, 0.34), 0.08); f.add(cone(d, e, 0.34, 0.28), 0.08); c.add(cone(add(e, [0, 0, 0.2]), [x * 1.5, y + 1.5 * L, -4.3 * L], 0.32, 0.04)); }
  f.add(cone([1.1, 0.5, -0.2], [2.2, 1.3, -0.7], 0.46, 0.38), 0.2); f.add(cone([2.2, 1.3, -0.7], [2.3, 1.9, -1.8], 0.38, 0.3), 0.08); c.add(cone([2.3, 1.85, -1.6], [2.1, 1.7, -3.2], 0.3, 0.04));
  for (const s of SIDES) {
    const o = sideOf(s); const w = J.wrist[s]; const y = unit(add(unit(sub(w, J.elbow[s])), [0, 0, 0.15])); const z = across([s === 'L' ? 0.35 : 0, -0.3, 1], y); const x = mul(cross(y, z), o); const place = placeAt(w, [x, y, z], 1.3); const hand = () => [[`hand${s}`, 1]];
    S.surface(`hand ${s}`, f, { tris: 900, place, crease: 0.45, ao: 0.5, whole: true, error: 0.02, skin: hand, paint: (p, n, { cav, ridge }) => ({ m: 'hide', s: 0.56 - 0.8 * cav + 0.3 * (ridge - 0.2) + 0.16 * n[2] - 0.2 * ss(-1.4, -2.4, p[2]) }) });
    S.surface(`claws ${s}`, c, { tris: 260, place, skin: hand, ao: 0.1, paint: (p) => ({ m: 'crim', s: 0.34 + 0.26 * ss(-2.4, -4.2, p[2]), glow: 0.12 }) });
  }
}

/** The eyes' axes: the inner corner low, round the side of the snout. */
function tiltEye() { const x = unit([0.72, 0.56, 0.42]); const y = across([0.58, -0.8, 0.1], x); return [x, y, cross(x, y)]; }

function head(S) {
  const at = { place: headPlace, whole: true, skin: headW }; const M = both; const f = field([-3.8, -6.8, -2.8], [3.8, 3.4, 3.4], 0.12);
  f.add(ell([2.35, 2.7, 2.05], [0, 0.2, 0.3])); f.add(cone([0, -1.4, -0.1], [0, -4.9, -0.75], 1.6, 0.72), 1.1); f.add(M(ell([1.25, 1.7, 1.2], [1.55, -0.9, -0.55])), 0.7); f.add(M(ell([0.72, 1.0, 0.6], [0.55, -4.4, -0.95])), 0.4);
  f.add(M(cone([0.5, -2.5, 0.95], [1.9, -1.4, 1.5], 0.36, 0.5)), 0.4); f.add(M(cone([1.9, -1.4, 1.5], [2.3, -0.2, 1.7], 0.5, 0.3)), 0.4); f.add(ell([0.52, 0.42, 0.4], [0, -5.6, -0.5]), 0.14);
  f.sub(M(ell([0.86, 0.6, 0.36], [EYE[0] + 0.05, -2.2, EYE[2]], tiltEye())), 0.12); f.sub(M(ell([0.12, 0.2, 0.1], [0.28, -5.95, -0.45])), 0.06); f.sub(cone([0, -5.95, -0.8], [0, -5.5, -1.5], 0.07, 0.07), 0.12); f.sub(rbox([4, 5, 1.0], [0, -4.6, -2.55], 0.1), 0.12);
  f.warp([-3.8, -6.8, -2.8], [3.8, 3.4, 3.4], (x, y, z) => 0.06 * Math.sin(Math.atan2(z, Math.abs(x)) * 12 + y * 2.4) * ss(-4.6, -2.8, y));
  S.surface('head', f, {
    ...at, tris: 2700, crease: 0.5, error: 0.02, colour: 1.2,
    paint: (p, n, { cav, ridge }) => {
      const T = tiltEye(); const q = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; const e = Math.hypot(dot(T[0], q) / 0.92, dot(T[1], q) / 1.1, dot(T[2], q) / 0.44); if (e < 1) return { m: 'ink', s: 0.3 };
      if (Math.hypot(p[0] / 0.62, (p[1] + 5.7) / 0.5, (p[2] + 0.5) / 0.48) < 1.05) return { m: 'hide', s: 0.82 - 0.8 * cav + 0.16 * n[2] }; if (p[2] < -1.4 && n[2] < -0.6 && p[1] < -0.6) return { m: 'mouth', s: 0.4 };
      if (e < 1.7) return { m: 'hide', s: 0.62 - 0.6 * cav - 0.3 * ss(1.25, 1, e) };
      return { m: 'fur', s: 0.6 - 0.8 * cav + 0.3 * (ridge - 0.2) + 0.16 * n[2] + 0.07 * Math.sin(Math.atan2(p[2], Math.abs(p[0])) * 12 + p[1] * 2.4) };
    },
  });
  const j = field([-2.6, -5.4, -3.2], [2.6, 1.2, -0.8], 0.12); j.add(cone([0, -0.2, -1.95], [0, -4.1, -1.85], 1.05, 0.55)); j.add(M(cone([1.55, 0, -1.5], [0.5, -4.0, -1.7], 0.65, 0.4)), 0.35); j.sub(rbox([4, 5, 0.8], [0, -3, -0.72], 0.1), 0.06); j.sub(cone([0, -0.8, -1.5], [0, -3.8, -1.55], 0.62, 0.36), 0.12);
  S.surface('jaw', j, { place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 380, crease: 0.45, paint: (p, n, { cav }) => (n[2] > 0.45 && Math.abs(p[0]) < 0.75 && p[1] > -4.1 ? { m: 'mouth', s: 0.7 } : { m: 'fur', s: 0.44 - 0.7 * cav }) });
  const t = field([-1.4, -6, -3.2], [1.4, -2.2, -1.0], 0.08); t.add(M(rbox([0.24, 0.2, 0.62], [0.27, -5.0, -1.85], 0.12))); for (const [x, y] of [[0.85, -4.0], [1.05, -3.2]]) t.add(M(cone([x, y, -1.4], [x, y, -2.0], 0.17, 0.04))); S.surface('teeth', t, { ...at, tris: 200, ao: 0.2, paint: () => ({ m: 'tooth', s: 0.8 }) });
  const l = field([-1.2, -4.6, -2.3], [1.2, -2.2, -0.9], 0.08); l.add(M(rbox([0.18, 0.14, 0.42], [0.21, -4.05, -1.5], 0.09))); S.surface('low teeth', l, { place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 90, ao: 0.2, paint: () => ({ m: 'tooth', s: 0.7 }) });
  for (const s of SIDES) {
    const o = sideOf(s); const e = field([0.3, -3.2, -0.3], [2.6, -0.8, 1.7], 0.06); e.add(ell([0.72, 0.4, 0.29], [EYE[0], EYE[1], EYE[2]], tiltEye()));
    S.surface(`eye ${s}`, e, { place: o > 0 ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 140, ao: 0, paint: (p) => ({ m: 'eye', s: 0.45 + 0.5 * ss(0.5, 0.12, Math.hypot(p[0] - EYE[0] + 0.12, (p[2] - EYE[2]) * 1.6)), glow: 0.65 }) });
    // round ears, thin-skinned, a nick out of one
    const g = field([-1.8, -1.0, -1.8], [1.8, 1.0, 1.9], 0.13); g.add(ell([1.35, 0.42, 1.45], [0, 0, 0])); g.sub(ell([1.02, 0.45, 1.1], [0, -0.42, -0.05]), 0.14); if (s === 'R') g.sub(cone([1.4, -1, 0.9], [1.4, 1, 0.9], 0.42, 0.42), 0.05);
    const y = unit([-o * 0.5, 1, 0.1]); const z = across([o * 0.65, 0.1, 1], y); S.surface(`ear ${s}`, g, { place: placeAt(add(J.ear[s], mul(z, 0.9)), [cross(y, z), y, z], 1.7), tris: 320, whole: true, ao: 0.3, skin: () => [[`ear${s}`, 1]], paint: (p) => (p[1] < 0 && Math.hypot(p[0] / 1.05, p[2] / 1.12) < 1 ? { m: 'hide', s: 0.72 - 0.3 * ss(0.9, 0.1, Math.hypot(p[0], p[2])) } : { m: 'fur', s: 0.5 }) });
    for (const [i, [z0, dx, dz]] of [[-0.55, 1, 0.42], [-0.75, 1, 0.08], [-0.95, 1, -0.24], [-0.6, 0.8, 0.75]].entries()) S.sweep(`whisker ${s}.${i}`, { pts: [[0.7, -4.5, z0], [0.7 + 1.3 * dx, -4.9, z0 + 0.9 * dz], [0.7 + 2.7 * dx, -4.7, z0 + 1.2 * dz - 0.3]].map(([x, yy, zz]) => headPlace.p([o * x, yy, zz])), seg: 4, sides: 3, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: (u) => 0.1 * (1 - u) + 0.02, paint: () => ({ m: 'fur', s: 0.9 }), skin: headW });
  }
  // the rune: a ring burnt into the brow, two rays running back from it
  const X = (n, pts, w) => crackLine(S, `rune ${n}`, f, pts, w, headW, headPlace, 0.55); const c = [0, -1.9, 1.55]; const ringPt = (a) => [0.92 * Math.cos(a), c[1] - 0.85 * Math.sin(a), 2.4 - 0.45 * Math.sin(a)];
  for (const [i, [a0, a1]] of [[-1.35, 1.7], [1.8, 4.8]].entries()) X(`ring ${i}`, Array.from({ length: 5 }, (_, k) => ringPt(mix(a0, a1, k / 4))), 0.2); X('ray a', [[0.6, -1.4, 2.4], [1.0, -0.6, 2.6], [1.1, 0.4, 2.8]], 0.12); X('ray b', [[-0.6, -1.4, 2.4], [-0.9, -0.5, 2.6], [-1.3, 0.3, 2.8]], 0.12); X('ray c', [[0.1, -2.55, 1.9], [-0.1, -3.1, 1.6], [0.1, -3.6, 1.2]], 0.12);
  // blood-red drool off both corners
  for (const [i, [x, y, L]] of [[0.95, -3.4, 2.3], [0.6, -4.0, 3.1], [-0.85, -3.6, 2.7], [-0.45, -4.3, 1.7]].entries()) { const a = headPlace.p([x, y, -1.45]); S.sweep(`drool ${i}`, { pts: [a, add(a, [0.1, 0, -L * 0.6]), add(a, [0, 0, -L * 1.25]), add(a, [0, 0, -L * 1.6])], seg: 8, sides: 5, up: [0, -1, 0], occludes: false, ao: 0, width: (t) => mix(0.3, 0.1, ss(0, 0.6, t)) + 0.16 * ss(0.72, 0.9, t) * ss(1.02, 0.93, t), paint: ({ t }) => ({ m: 'crim', s: 0.56 + 0.2 * t, glow: 0.35 }), skin: (p, { t }) => { const k = ss(0.05, 0.6, t); return [['head', 1 - k], ['drool', k]]; } }); }
}

function headFur(S, R, jit) {
  const H = (p) => headPlace.p(p); const D = (v) => headPlace.n(unit(v));
  const tuft = (name, p, d, e, o, L, W) => flameClump(S, name, { root: H(p), dir: D(d), end: D(e), out: across(D(o), D(d)), hook: mul(D([d[0], 0.5, 0.2]), 0.1 * L), L, W, seg: 5, depth: 0.4, base: 0.22, streak: 0.3, tone: -0.22 + jit(0.06), skin: headW }, R, 2);
  for (const o of [1, -1]) { tuft(`cheek ${o}.0`, [o * 2.2, 0.0, 0.0], [o * 0.9, 1, 0.1], [o * 0.6, 1, 0], [o, -0.3, 0.4], 3.6, 0.9); tuft(`cheek ${o}.1`, [o * 2.3, -0.2, -0.8], [o * 0.9, 0.9, -0.35], [o * 0.6, 1, -0.4], [o, -0.3, 0.2], 3.8, 0.95); tuft(`cheek ${o}.2`, [o * 1.8, -0.2, -1.5], [o * 0.6, 0.8, -0.8], [o * 0.3, 0.8, -0.8], [o, -0.5, -0.2], 3.4, 0.9); tuft(`crown ${o}`, [o * 0.8, 1.0, 1.9], [o * 0.25, 1, 0.75], [o * 0.2, 1, 0.3], [0, -0.3, 1], 4.0, 0.95); }
  tuft('crown', [0, 0.4, 2.2], [0, 1, 0.9], [0, 1, 0.4], [0, -0.4, 1], 4.2, 1.0);
}

/** The pelt: rows of rough clumps flowing back over the hump and down the back and flanks. */
function pelt(S, f, R, jit) {
  const rows = [[30.4, 7, 0.6, 6.2, 0.75], [28.4, 12, 1.0, 6.8, 0.5], [25.4, 15, 2.2, 7.0, 0.36], [22.4, 12, 2.6, 6.6, 0.3], [19.2, 12, 2.8, 6.4, 0.26], [16.0, 11, 3.0, 6.0, 0.24], [12.6, 10, 3.6, 5.6, 0.24]];
  rows.forEach(([z, n, y0, L, lift], r) => { for (let i = 0; i < n; i++) {
    const wide = r < 3 ? 1.3 : 0.62; const a = mix(-wide, Math.PI + wide, i / (n - 1)) + jit(0.08); const dx = Math.cos(a); const dy = Math.sin(a); if (r > 2 && dy < -0.35) continue;
    const q = snap(f, [dx * 7.5, y0 + dy * 7.5, z + jit(0.5)], 0); const g = f.grad(...q); const d = unit(add(mul(g, lift + 0.35), [dx * 0.2 + jit(0.12), 0.35 + 0.3 * Math.max(0, dy), r === 0 ? 0.4 : -0.85])); const e = unit(add(d, [0, 0.35, -0.4 + jit(0.2)]));
    flameClump(S, `pelt ${r}.${i}`, { root: q, dir: d, end: e, out: across(g, d), hook: add(mul(g, 0.12 * L), [jit(0.4), 0, 0.3]), L: L * (1 + jit(0.15)), W: 1.15 * (1 + jit(0.2)), full: 1.35, seg: 5, base: 0.2, streak: 0.34, tone: -0.2 + jit(0.09), skin: (p, { t }) => humpW(p, t) }, R, 2);
  } });
}

/** Rough fur over the crown of the hump, the shoulders, the elbows and the haunches. */
function rough(S, f, A, R, jit) {
  const put = (name, p, flow, L, W, skin, F = f) => { const q = snap(F, p, 0); const g = F.grad(...q); const d = unit(add(mul(g, 0.55), flow)); flameClump(S, `rough ${name}`, { root: q, dir: d, end: unit(add(d, add(mul(flow, 0.6), [0, 0.1, -0.1]))), out: across(add(g, [0, -0.1, 0.2]), d), hook: mul(g, 0.12 * L), L: L * 1.1, W: W * 0.9, full: 1.35, seg: 5, base: 0.2, streak: 0.34, tone: -0.2 + jit(0.08), skin }, R, 2); };
  for (const [i, [x, y]] of [[0, -2.4], [2.0, -1.6], [-2.0, -1.6], [0.8, 0.6], [-1.0, 0.8], [2.8, 1.4], [-3.0, 1.6], [0.2, 3.0], [1.9, 3.6], [-1.8, 3.8]].entries()) put(`top ${i}`, [x, y, 30.8], [x * 0.12, 0.75, 0.35], 5.2, 1.3, (p, { t }) => humpW(p, t));
  for (const s of SIDES) {
    const o = sideOf(s); const a = J.shoulder[s]; const e = J.elbow[s]; const h = J.hip[s]; const k = J.knee[s];
    for (const [i, [x, y, z]] of [[2.6, -1.6, 2.4], [3.0, 0.8, 1.6], [2.8, -2.4, 0.2], [3.0, 0.2, -0.8], [2.4, 2.0, -1.0]].entries()) put(`sh ${s}.${i}`, add(a, [o * x, y, z]), [o * 0.1, 0.35, -0.95], 4.0, 1.15, () => [['chest', 0.45], [`arm${s}`, 0.55]], A[s]);
    for (const [i, [x, y, z]] of [[1.4, 1.4, 0.4], [0.4, 1.6, -0.6]].entries()) put(`el ${s}.${i}`, add(e, [o * x, y, z]), [o * 0.2, 0.9, -0.6], 3.2, 0.9, () => [[`arm${s}`, 1]], A[s]);
    for (const [i, [u, x, y, z]] of [[0.1, 3.4, 1.0, 2.6], [0.45, 3.0, 0.4, 2.6], [0.8, 2.4, 0.4, 1.8], [0.2, 3.4, 2.6, -0.4], [0.6, 3.0, 2.2, -0.8], [0.35, 3.6, 0.6, 0.6]].entries()) put(`ha ${s}.${i}`, add(lerp3(h, k, u), [o * x, y, z]), [o * 0.1, 0.55, -0.8], 3.8, 1.15, (p) => trunkW(p));
  }
}

function crystals(S, f) {
  const L = [
    [[0, -3, 28], [0, -0.45, 1], 5.0, 1.15], [[-0.4, 0.4, 30.6], [0.05, -0.05, 1], 6.0, 1.35], [[1.8, 4, 30.6], [0.35, 0.45, 1], 7.6, 1.95], [[-2.6, 3.4, 30], [-0.5, 0.35, 1], 6.4, 1.6], [[4.4, 1.0, 29], [0.8, 0.05, 0.9], 6.6, 1.65], [[-5.0, -0.4, 28], [-0.9, 0, 0.8], 5.4, 1.4],
    [[6.4, 0.8, 24], [1, 0.1, 0.55], 6.0, 1.55], [[-6.6, 2.6, 24], [-1, 0.35, 0.5], 5.6, 1.45], [[4.6, 6.4, 25], [0.6, 0.9, 0.55], 5.6, 1.45], [[-3.6, 7.0, 25], [-0.45, 1, 0.5], 5.0, 1.35], [[0.4, 8.4, 22], [0.05, 1, 0.35], 4.4, 1.2], [[5.8, 5.4, 17.4], [0.8, 0.8, 0.2], 3.2, 0.95], [[-5.6, 5.6, 16], [-0.8, 0.8, 0.15], 3.0, 0.9],
    [[7.6, -3, 21], [1, -0.4, 0.35], 2.8, 0.85], [[-7.6, -2.6, 20.4], [-1, -0.3, 0.3], 2.8, 0.85], [[7.0, 1.6, 20], [1, 0.3, 0.1], 2.6, 0.8], [[0.4, 9.4, 15.4], [0, 1, 0.1], 2.8, 0.85],
  ];
  L.forEach(([p, d0, len, r], i) => {
    const q = snap(f, p, -0.6); const d = unit(d0); const side = across([1, 0.2, 0], d); const T = add(q, mul(d, len)); const skin = () => humpW(q, 0.15 * (q[2] > 24 ? 1 : 0));
    // two cuts of a gem: a rose face and a violet one, a bright edge between them
    S.sweep(`crystal ${i}`, { pts: [q, add(q, mul(d, len * 0.3)), add(q, mul(d, len * 0.62)), T], seg: 4, sides: 6, up: side, caps: false, ao: 0.3, width: (t) => r * (t < 0.28 ? mix(0.82, 1, t / 0.28) : 1 - (t - 0.28) / 0.72) + 0.02, paint: ({ a, t, n }) => { const k = Math.cos(a - 0.9); return { m: 'crystal', s: (k > 0.55 ? 0.82 : k > -0.1 ? 0.6 : 0.24) + 0.1 * t + 0.06 * n[2] - 0.2 * ss(0.15, 0, t), glow: 0.1 }; }, skin });
    if (i % 2 === 0 && i < 13) { const s2 = unit(add(d, mul(side, 0.9))); const b = add(q, mul(side, r * 0.8)); S.sweep(`shard ${i}`, { pts: [b, add(b, mul(s2, len * 0.22)), add(b, mul(s2, len * 0.42))], seg: 3, sides: 5, up: side, caps: false, ao: 0.4, width: (t) => 0.62 * r * (1 - t) + 0.02, paint: ({ a }) => ({ m: 'tox', s: Math.cos(a) > 0.2 ? 0.86 : 0.45 }), skin }); }
  });
  // violet growths on the haunches and the shoulders
  const g = field([-1.9, -1.2, -2.4], [1.9, 1.2, 2.4], 0.2); g.add(ell([1.15, 0.62, 1.6], [0, 0, 0])); g.add(ell([0.75, 0.6, 0.8], [0.75, 0, -0.9]), 0.2); g.add(ell([0.6, 0.55, 0.7], [-0.7, 0, 0.8]), 0.2); g.warp(g.lo, g.hi, (x, y, z) => 0.1 * Math.sin(x * 4) * Math.sin(z * 4));
  [[[9.4, 0.4, 11.6], 1.25], [[-9.4, -0.2, 9.2], 1.0], [[8.6, 3.4, 8.0], 0.85], [[7.0, 4.4, 20.6], 1.1], [[-7.4, 1.8, 18.4], 0.95], [[3.6, 9.4, 11.4], 1.0], [[-9.0, 3.0, 12.4], 1.0]].forEach(([p, k], i) => { const q = snap(f, p, 0.05); const n = f.grad(...q); const z = across([0.3 * Math.sin(i * 2), 0, 1], n); S.surface(`growth ${i}`, g, { tris: 110, place: placeAt(q, [cross(z, n), mul(n, 1), z], k), ao: 0.4, crease: 0.6, skin: () => trunkW(q), paint: (v, m, { ridge }) => ({ m: 'tox', s: 0.5 + 0.3 * m[1] + 0.12 * m[2] + 0.3 * (ridge - 0.3) }) }); });
}

/** The burning star in its chest. */
function core(S, f) {
  const c = snap(f, J.core, 0.1); const n = f.grad(...c); const u = across([0, 0, 1], n); const v = cross(u, n); const skin = () => [['core', 1]];
  const g = field([-1.8, -1.2, -1.8], [1.8, 1.2, 1.8], 0.16); g.add(ell([1.25, 0.75, 1.25], [0, 0, 0])); S.surface('core', g, { tris: 260, place: placeAt(c, [v, n, u]), ao: 0, colour: 1.6, skin, paint: (p) => ({ m: 'crim', s: 1.0 - 0.42 * Math.hypot(p[0], p[2]) / 1.25, glow: 0.6 }) });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; const L = i % 2 ? 2.0 : 3.6; const d = add(mul(u, Math.sin(a)), mul(v, Math.cos(a))); const p1 = add(c, mul(d, 0.7)); const p2 = snap(f, add(c, mul(d, 0.7 + L)), 0.12); S.sweep(`core ray ${i}`, { pts: [add(p1, mul(n, 0.25)), add(lerp3(p1, p2, 0.5), mul(n, 0.22)), p2], seg: 4, sides: 4, up: n, caps: false, occludes: false, ao: 0, width: (t) => 0.5 * (1 - t) ** 1.3 + 0.02, thick: 0.16, paint: ({ t }) => ({ m: 'crim', s: 0.86 - 0.4 * t, glow: 0.5 }), skin }); }
}

function tail(S) {
  const r = (t) => spline1([1.75, 1.5, 1.3, 1.15, 1.02, 0.9, 0.78, 0.66, 0.52, 0.3], t); const skin = (u) => chainW('tail', TAIL_JOINTS, 'body', u);
  S.sweep('tail', { pts: TAIL, seg: 64, sides: 9, up: [0, 0.4, 1], width: r, bump: (t) => 0.09 * Math.sin(t * Math.PI * 64), ao: 0.5, paint: ({ t, n }) => ({ m: 'hide', s: 0.5 + 0.13 * Math.sin(t * Math.PI * 64) + 0.2 * n[2] - 0.2 * ss(0.1, 0, t) }), skin: (p, { t }) => skin(t) });
  // the hook: one long barb down, two swept back off its root
  const e = tailAt(1); for (const [i, [d1, d2, L, w]] of [[[0.2, 0, -1], [-0.35, 0, -1], 4.6, 0.78], [[1, 0, 0.5], [0.8, 0, 1], 2.6, 0.55], [[-0.9, 0, 0.4], [-0.9, 0, 1], 2.2, 0.5]].entries()) { const a = i ? add(e, [0, 0, 0.6]) : add(e, [0, 0, 0.5]); const m = add(a, mul(unit(d1), L * 0.5)); S.sweep(`barb ${i}`, { pts: [a, m, add(m, mul(unit(d2), L * 0.55))], seg: 6, sides: 6, up: [0, -1, 0], caps: false, ao: 0.3, width: (t) => w * (1 - t) ** 0.8 + 0.02, thick: (t) => 0.7 * w * (1 - t) + 0.02, paint: ({ t, side: x }) => ({ m: i ? 'crystal' : 'hide', s: i ? 0.6 + 0.3 * x : 0.42 - 0.3 * t }), skin: () => skin(1) }); }
}

/** Tongues of black smoke lifting off the hump, thin and curling. */
function smoke(S, f, jit) {
  const L = [[0, [-1.4, 1.6, 29.6], [-0.4, 0.4, 1], 7.4], [0, [1.6, 3.0, 29.8], [0.5, 0.5, 1], 8.2], [0, [0.2, 6.0, 28.6], [0.1, 1, 0.9], 7.2], [0, [0.6, -1.8, 30.0], [0.2, -0.1, 1], 6.0], [1, [5.2, 3.4, 27.6], [0.9, 0.4, 0.9], 7.0], [1, [6.4, 5.0, 23.6], [1, 0.7, 0.5], 6.8], [1, [6.0, 6.4, 19.0], [1, 0.8, 0.3], 6.0], [1, [5.0, 7.4, 14.6], [0.9, 0.9, 0.3], 5.4], [2, [-5.2, 3.4, 27.0], [-0.9, 0.4, 0.9], 7.0], [2, [-6.4, 5.0, 23.0], [-1, 0.7, 0.5], 6.6], [2, [-6.0, 6.6, 18.4], [-1, 0.8, 0.3], 6.0], [2, [-3.4, 8.0, 24.6], [-0.5, 1, 0.6], 6.4]];
  L.forEach(([g, p0, d0, len], i) => {
    const p = snap(f, p0, -0.4);
    const d = unit(d0); const s = across([d[1], -d[0], 0.2], d); const w = 0.62 + jit(0.1); const pts = Array.from({ length: 7 }, (_, k) => { const t = k / 6; return add(add(p, mul(add(mul(d, 1 - 0.45 * t), [0, 0.1 * t, 0.6 * t]), len * t)), mul(s, 1.25 * t * Math.sin(t * 7.5 + i * 1.9))); });
    S.sweep(`smoke ${i}`, { pts, seg: 14, sides: 5, up: across([0.2, -1, 0.3], d), round: 0.5, caps: false, occludes: false, ao: 0, width: (t) => 1.75 * w * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.15))) * (1 - t) ** 0.75 + 0.02, thick: (t) => 0.55 * w * (1 - t) + 0.03, paint: ({ t, side: x }) => ({ m: 'fur', s: 0.3 + 0.2 * Math.abs(x) - 0.08 * t }), skin: (q, { t }) => { const k = ss(0.05, 0.6, t); return [['chest', 1 - k], [`wisp${g + 1}`, k]]; } });
  });
}

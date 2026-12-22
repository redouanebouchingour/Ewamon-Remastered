// Toxshade (Poison / Dark): Murkrat grown huge, gaunt and poisoned through. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a great hunched rat, all hump and haunches, in a shaggy charcoal pelt whose streaks sweep back over the hump and lift off
// it in curling tongues of black smoke; wounds of glowing violet toxin showing through the fur on the hump, shoulder, flank, haunch, forearm
// and brow; a long whiskered muzzle with a mauve nose and pale incisors, violet eyes in bruised mauve lids, violet slaver; round thin ears;
// long mauve fingers with dripping violet claws, one hand reaching, one held to its chest; long bare feet; a ringed tail that swings out to
// its left, up, and over in a hook. The puddle of ground smoke in the art is scenery and not modelled.
// The body, pivots and stance are Toxshade Majin's (sculpt/toxshade_majin.mjs): the form is this rat with the corruption burst out of it.
import {
  DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, chainW, decal, lockOf, pastBend, pushMesh, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  fur: [[0, '#0c0b10'], [0.2, '#211f27'], [0.4, '#3a3b40'], [0.6, '#565b58'], [0.8, '#778078'], [1, '#a2ab9c']],
  hide: [[0, '#1e1420'], [0.25, '#443042'], [0.5, '#6e5262'], [0.75, '#9c8090'], [1, '#ccb2bc']],
  tox: [[0, '#2a0c44'], [0.3, '#5c2496'], [0.55, '#9048d8'], [0.8, '#c08cff'], [1, '#f0dcff']],
  smoke: [[0, '#0c0b11'], [0.3, '#1a1922'], [0.5, '#2a2b34'], [0.7, '#505a56'], [0.85, '#727e74'], [1, '#98a090']],
  tooth: [[0, '#7a6480'], [1, '#f4e8ec']],
  ink: [[0, '#060409'], [1, '#221c2a']],
  mouth: [[0, '#1c0818'], [1, '#7c3a64']],
  eye: [[0, '#6414a0'], [0.5, '#c044ff'], [1, '#ffd0ff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.7, R: 0.8 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 3.0, 9.4], chest: [0, 2.0, 15.4], head: [0, -4.8, 20.4], hump: [0, 3.4, 27.4],
  hip: legAt([4.2, 3.2, 8.8], 0), knee: legAt([7.2, -2.6, 7.4], 0.6), ankle: legAt([6.4, 2.0, 2.3], 1),
  shoulder: { L: [6.2, -2.6, 20.0], R: [-6.2, -2.6, 20.0] }, elbow: { L: [10.6, -2.4, 15.2], R: [-10.6, -3.0, 15.6] }, wrist: { L: [6.8, -8.8, 13.6], R: [-10.2, -9.8, 13.8] },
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
J.wisp = [[0, 4.0, 29.6], [5.6, 5.0, 24.0], [-5.6, 5.0, 24.0]];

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
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const R = rng(1313);
  const jit = (a) => (R() * 2 - 1) * a;
  const f = trunk(S);
  const A = limbs(S); feet(S); hands(S); head(S); headFur(S, R, jit); pelt(S, f, R, jit); rough(S, f, A, R, jit); toxin(S, f, A, R); tail(S); smoke(S, f, jit);
  return S.finish({ aoGain: 0.55, lift: 0.18, cull: 0.004 });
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
    tris: 3700, crease: 0.9, ao: 0.42, whole: true, error: 0.04, skin: trunkW,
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
    out[s] = f;
  }
  return out;
}

function feet(S) {
  const f = field([-3, -7.6, -0.4], [3, 2.6, 3.8], 0.16); f.add(cone([0, 0.4, 2.3], [0, 0.2, 1.0], 1.05, 1.0)); f.add(cone([0, 0.4, 0.8], [0, -3.4, 0.75], 0.95, 1.15), 0.5);
  const T = [-1.35, 0, 1.35]; for (const x of T) { f.add(cone([x * 0.6, -3.4, 0.8], [x * 1.15, -4.9, 0.85], 0.56, 0.5), 0.2); f.add(cone([x * 1.15, -4.9, 0.85], [x * 1.3, -6.0, 0.4], 0.5, 0.36), 0.1); }
  const c = field([-2.8, -8.2, -0.3], [2.8, -5, 1.2], 0.11); for (const x of T) c.add(cone([x * 1.3, -5.9, 0.42], [x * 1.42, -7.4, 0.05], 0.38, 0.05));
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 16 * DEG; const place = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], 1.12); const skin = (p) => { const w = ss(3.4, 1.8, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; };
    S.surface(`foot ${s}`, f, { tris: 520, place, skin, crease: 0.5, ao: 0.4, paint: (p, n, { cav }) => ({ m: 'hide', s: 0.56 - 0.8 * cav + 0.22 * n[2] }) }); S.surface(`toe claws ${s}`, c, { tris: 130, place, skin, ao: 0.2, paint: () => ({ m: 'tox', s: 0.5 }) });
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
    S.surface(`claws ${s}`, c, { tris: 260, place, skin: hand, ao: 0.1, paint: (p) => (p[2] > -2.2 ? { m: 'hide', s: 0.36 } : { m: 'tox', s: 0.42 + 0.3 * ss(-2.4, -4.2, p[2]), glow: 0.2 }) });
    // toxin running off the claws
    for (const [i, [x, y, zz, L]] of [[-1.7, 3.0, -3.9, 1.7], [-0.55, 3.6, -4.5, 2.6], [0.6, 3.6, -4.4, 1.5], [1.6, 3.0, -3.8, 2.1]].entries()) { const q = place.p([x, y, zz]); const D = [0, 0, -1]; S.sweep(`drip ${s}.${i}`, { pts: [add(q, [0, 0, 0.5]), add(q, mul(D, L * 0.5)), add(q, mul(D, L))], seg: 6, sides: 5, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: (t) => mix(0.24, 0.1, ss(0, 0.5, t)) + 0.2 * ss(0.55, 0.85, t) * ss(1.02, 0.9, t), paint: ({ t }) => ({ m: 'tox', s: 0.5 + 0.3 * t, glow: 0.3 }), skin: () => [[`drip${s}`, 1]] }); }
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
  { const q = snap(f, [-0.62, -1.75, 1.9], 0.03); const n = f.grad(...q); wound(S, 'toxin brow', { q: headPlace.p(q), n: headPlace.n(n), z: headPlace.n(across([-0.6, 0.3, 1], n)), k: 0.62, R: rng(5), skin: headW }); }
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
  // violet slaver off both corners
  for (const [i, [x, y, L]] of [[0.95, -3.4, 2.3], [0.6, -4.0, 3.1], [-0.85, -3.6, 2.7], [-0.45, -4.3, 1.7]].entries()) { const a = headPlace.p([x, y, -1.45]); S.sweep(`drool ${i}`, { pts: [a, add(a, [0.1, 0, -L * 0.6]), add(a, [0, 0, -L * 1.25]), add(a, [0, 0, -L * 1.6])], seg: 8, sides: 5, up: [0, -1, 0], occludes: false, ao: 0, width: (t) => mix(0.3, 0.1, ss(0, 0.6, t)) + 0.16 * ss(0.72, 0.9, t) * ss(1.02, 0.93, t), paint: ({ t }) => ({ m: 'tox', s: 0.56 + 0.22 * t, glow: 0.35 }), skin: (p, { t }) => { const k = ss(0.05, 0.6, t); return [['head', 1 - k], ['drool', k]]; } }); }
}

function headFur(S, R, jit) {
  const H = (p) => headPlace.p(p); const D = (v) => headPlace.n(unit(v));
  const tuft = (name, p, d, e, o, L, W) => { const a = H(p); const u = D(d); const v = D(e); lockOf(S, name, { pts: [add(a, mul(u, -0.3)), add(a, mul(u, L * 0.4)), add(add(a, mul(u, L * 0.6)), mul(v, L * 0.45))], out: across(D(o), u), W: W * 0.85, seg: 5, base: 0.4, tipS: 0.58, flank: 0.14, tone: jit(0.05), skin: headW }, R, 3); };
  for (const o of [1, -1]) { tuft(`cheek ${o}.0`, [o * 2.2, 0.0, 0.0], [o * 0.9, 1, 0.1], [o * 0.6, 1, 0], [o, -0.3, 0.4], 3.6, 0.9); tuft(`cheek ${o}.1`, [o * 2.3, -0.2, -0.8], [o * 0.9, 0.9, -0.35], [o * 0.6, 1, -0.4], [o, -0.3, 0.2], 3.8, 0.95); tuft(`cheek ${o}.2`, [o * 1.8, -0.2, -1.5], [o * 0.6, 0.8, -0.8], [o * 0.3, 0.8, -0.8], [o, -0.5, -0.2], 3.4, 0.9); tuft(`crown ${o}`, [o * 0.8, 1.0, 1.9], [o * 0.25, 1, 0.75], [o * 0.2, 1, 0.3], [0, -0.3, 1], 4.0, 0.95); }
  tuft('crown', [0, 0.4, 2.2], [0, 1, 0.9], [0, 1, 0.4], [0, -0.4, 1], 4.2, 1.0);
}

/** The pelt: long shaggy locks lying along the body, sweeping back over the hump and down the flanks, their ends lifting. */
function pelt(S, f, R, jit) {
  const rows = [[30.6, 7, 0.4, 6.6], [28.6, 11, 1.0, 7.4], [25.6, 13, 2.2, 7.8], [22.4, 11, 2.6, 7.4], [19.2, 11, 2.8, 7.0], [16.0, 10, 3.0, 6.6], [12.8, 9, 3.6, 6.0]];
  rows.forEach(([z, n, y0, L0], r) => { for (let i = 0; i < n; i++) {
    const wide = r < 3 ? 1.25 : 0.55; const a = mix(-wide, Math.PI + wide, i / (n - 1)) + jit(0.1); const dx = Math.cos(a); const dy = Math.sin(a); const L = L0 * (1 + jit(0.18));
    const flow = unit([dx * 0.25 + jit(0.14), 0.75 + 0.35 * Math.max(0, -dy), r === 0 ? 0.45 : r === 1 ? 0.05 : r === 2 ? -0.45 : -0.95]);
    const on = (p, k) => snap(f, p, k); const q = on([dx * 7.5, y0 + dy * 7.5, z + jit(0.6)], -0.2); const p1 = on(add(q, mul(flow, L * 0.36)), 0.42); const p2 = on(add(p1, mul(flow, L * 0.34)), 0.75); const g = f.grad(...p2);
    const p3 = add(p2, add(mul(flow, L * 0.26), add(mul(g, L * (r < 3 ? 0.16 : 0.1)), [jit(0.35), 0, r < 3 ? 0.5 : 0.15])));
    lockOf(S, `pelt ${r}.${i}`, { pts: [q, p1, p2, p3], out: (t, c) => f.grad(...c), W: 0.9 * (1 + jit(0.2)), seg: 5, base: 0.26, tipS: 0.56, flank: 0.17, spread: 1.0, thick: 0.36, tone: jit(0.09), skin: (p, { t }) => humpW(p, t) }, R, 3);
  } });
}

/** Rough fur over the crown of the hump, the shoulders, the elbows and the haunches. */
function rough(S, f, A, R, jit) {
  const put = (name, p, flow, L, W, skin, F = f) => { const q = snap(F, p, 0); const g = F.grad(...q); const d = unit(add(mul(g, 0.32), flow)); lockOf(S, `rough ${name}`, { pts: [add(q, mul(g, -0.2)), add(q, mul(d, L * 0.45)), add(q, add(mul(d, L * 0.8), mul(unit(flow), L * 0.3)))], out: across(g, d), W: W * 0.72, seg: 5, base: 0.3, tipS: 0.56, flank: 0.16, thick: 0.36, tone: jit(0.08), skin }, R, 3); };
  for (const [i, [x, y]] of [[0, -2.4], [2.0, -1.6], [-2.0, -1.6], [0.8, 0.6], [-1.0, 0.8], [2.8, 1.4], [-3.0, 1.6], [0.2, 3.0], [1.9, 3.6], [-1.8, 3.8]].entries()) put(`top ${i}`, [x, y, 30.8], [x * 0.12, 0.75, 0.35], 5.2, 1.3, (p, { t }) => humpW(p, t));
  for (const s of SIDES) {
    const o = sideOf(s); const a = J.shoulder[s]; const e = J.elbow[s]; const h = J.hip[s]; const k = J.knee[s];
    for (const [i, [x, y, z]] of [[2.6, -1.6, 2.4], [3.0, 0.8, 1.6], [2.8, -2.4, 0.2], [3.0, 0.2, -0.8], [2.4, 2.0, -1.0]].entries()) put(`sh ${s}.${i}`, add(a, [o * x, y, z]), [o * 0.1, 0.35, -0.95], 4.0, 1.15, () => [['chest', 0.45], [`arm${s}`, 0.55]], A[s]);
    for (const [i, [x, y, z]] of [[1.4, 1.4, 0.4], [0.4, 1.6, -0.6]].entries()) put(`el ${s}.${i}`, add(e, [o * x, y, z]), [o * 0.2, 0.9, -0.6], 3.2, 0.9, () => [[`arm${s}`, 1]], A[s]);
    for (const [i, [u, x, y, z]] of [[0.1, 3.4, 1.0, 2.6], [0.45, 3.0, 0.4, 2.6], [0.8, 2.4, 0.4, 1.8], [0.2, 3.4, 2.6, -0.4], [0.6, 3.0, 2.2, -0.8], [0.35, 3.6, 0.6, 0.6]].entries()) put(`ha ${s}.${i}`, add(lerp3(h, k, u), [o * x, y, z]), [o * 0.1, 0.55, -0.8], 3.8, 1.15, (p) => trunkW(p));
  }
}

/** A wound at `q` (`n` out of the skin, `z` along it): a jagged pane of violet glass in flat facets, its rim sunk under the fur. */
function wound(S, name, { q, n, z, k, R, skin, w = 0.72, l = 1.25 }) {
  const x = cross(z, n); const at = (a, r, h) => add(q, add(add(mul(x, Math.cos(a) * r * w * k), mul(z, Math.sin(a) * r * l * k)), mul(n, h * k))); const N = 9;
  const rim = Array.from({ length: N }, (_, i) => at((i / N) * Math.PI * 2, (i % 2 ? 1.12 : 0.78) + 0.34 * R(), -0.12)); const mid = Array.from({ length: N }, (_, i) => at((i / N) * Math.PI * 2 + 0.2, 0.6 + 0.16 * R(), 0.24 + 0.06 * R())); const c = at(1.2, 0.2, 0.36);
  const v = []; const T = []; const tri = (a, b, d, s) => { let m = unit(cross(sub(b, a), sub(d, a))); if (dot(m, n) < 0) m = mul(m, -1); for (const p of [a, b, d]) { T.push(v.length); v.push({ p, n: m, m: 'tox', s, glow: 0.14 + 0.2 * s, ao: 0.1, skin: skin() }); } };
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; const e = 0.34 + 0.24 * R(); tri(rim[i], rim[j], mid[i], e); tri(rim[j], mid[j], mid[i], e + 0.08); tri(mid[i], mid[j], c, 0.62 + 0.36 * R()); }
  pushMesh(S, name, v, T, 0.1);
}

/** Where the poison shows through: flat facets of violet glass sunk in the fur, each a few shards wide. */
function toxin(S, f, A, R) {
  const list = [
    [f, [3.2, -2.2, 28.4], 1.35, 60], [f, [7.0, 1.0, 25.6], 1.35, -40], [f, [8.6, 3.6, 18.4], 1.1, 10], [f, [9.4, -0.6, 10.6], 1.6, 20], [f, [-8.6, -2.2, 9.6], 1.0, -10], [f, [-5.0, -1.0, 27.0], 1.1, -50],
    [f, [-4.6, 7.6, 25.6], 1.5, 30], [f, [3.6, 8.8, 25.0], 1.4, -40], [f, [-0.6, 9.8, 19.4], 1.4, 15], [f, [-7.8, 5.0, 18.4], 1.35, -15], [f, [5.6, 8.4, 14.8], 1.4, 25], [f, [-6.6, 7.0, 11.4], 1.25, 60], [f, [-9.6, 2.6, 8.6], 1.1, 10],
    [A.L, [9.4, -5.2, 20.6], 1.45, -10], [A.R, [-9.4, -4.2, 19.6], 1.15, 25], [A.L, [10.6, -6.0, 15.0], 0.7, 70], [A.R, [-12, -6.6, 15.6], 0.75, 80],
  ];
  list.forEach(([F, p, k, turn], i) => {
    const q = snap(F, p, 0.14); const n = F.grad(...q); const z0 = across([0, 0, 1], n); const x0 = cross(z0, n); const a = turn * DEG; const z = add(mul(z0, Math.cos(a)), mul(x0, Math.sin(a)));
    const s = F === A.L ? 'L' : F === A.R ? 'R' : null; const lowArm = s && p[2] < 17;
    wound(S, `toxin ${i}`, { q: add(q, mul(n, p[1] > 4 ? 0.95 : i < 3 || i === 5 ? 0.5 : 0)), n, z, k: k * 1.28, R, skin: () => (s ? [[lowArm ? `fore${s}` : `arm${s}`, 1]] : trunkW(q)) });
  });
}

function tail(S) {
  const r = (t) => spline1([1.75, 1.5, 1.3, 1.15, 1.02, 0.9, 0.78, 0.66, 0.48, 0.12], t); const skin = (u) => chainW('tail', TAIL_JOINTS, 'body', u);
  S.sweep('tail', { pts: TAIL, seg: 64, sides: 9, up: [0, 0.4, 1], width: r, bump: (t) => 0.09 * Math.sin(t * Math.PI * 64), ao: 0.5, paint: ({ t, n }) => ({ m: 'hide', s: 0.5 + 0.13 * Math.sin(t * Math.PI * 64) + 0.2 * n[2] - 0.2 * ss(0.1, 0, t) }), skin: (p, { t }) => skin(t) });
}

/**
 * The smoke lifting off the hump: tongues that climb in S-curves and roll over at the tip, melted together at the foot, with the grey-green
 * swirls inside them laid on as long licks. Thinner and more torn than Murkrat's billow: here it comes out of the pelt itself.
 */
function smoke(S, f0, jit) {
  // root, lean, length, width at the foot, sway, the roll of the tip (degrees), phase, joint
  const L = [
    [[0.4, 4.6, 29.0], [0.1, 0.5], 14, 2.3, 0.45, 250, 0.3, 0], [[-2.4, 2.6, 29.4], [-0.25, 0.2], 10, 1.7, -0.45, -260, 0.9, 0], [[2.8, 3.4, 28.8], [0.45, 0.35], 12, 1.9, 0.5, -240, 2.2, 0], [[0.6, 0.6, 30.4], [0.05, -0.15], 7.5, 1.3, 0.5, 260, 1.4, 0],
    [[5.4, 4.4, 25.4], [0.95, 0.45], 11.5, 1.8, 0.5, -260, 0.4, 1], [[6.4, 5.8, 21.0], [1.3, 0.7], 10, 1.6, 0.45, 250, 1.8, 1], [[5.8, 7.4, 16.4], [1.3, 0.9], 8.5, 1.4, 0.5, -250, 0.8, 1],
    [[-5.4, 4.4, 25.0], [-0.95, 0.45], 11, 1.8, -0.5, 260, 0.2, 2], [[-6.4, 5.8, 20.6], [-1.3, 0.7], 9.5, 1.6, -0.45, -250, 1.9, 2], [[-2.6, 7.6, 25.4], [-0.35, 1.2], 10.5, 1.9, -0.45, 240, 1.1, 0], [[2.4, 8.4, 22.6], [0.4, 1.3], 9, 1.6, 0.45, -240, 2.6, 0],
  ];
  const runs = L.map(([p, [lx, ly], len, r, sway, roll, ph]) => {
    let q = snap(f0, p, -1.4); const out = []; const n = 26; const a0 = Math.atan(lx);
    for (let k = 0; k <= n; k++) {
      const t = k / n; out.push({ p: q, r: r * 0.86 * (0.55 + 0.45 * ss(0, 0.2, t)) * (1 - ss(0.1, 1, t) ** 0.8 * 0.955) });
      const a = a0 * (1 - ss(0.1, 0.75, t)) + sway * 1.7 * Math.sin(t * 9 + ph) * ss(0, 0.25, t) + roll * DEG * ss(0.68, 1, t) ** 1.3;
      q = add(q, mul(unit([Math.sin(a), ly * (1 - 0.7 * t), Math.cos(a)]), (len / n) * (1 - 0.4 * ss(0.6, 1, t))));
    }
    return out;
  });
  const f = field([-17, -3, 12], [18, 20, 43], 0.3);
  for (const q of runs) { const g = field(f.lo, f.hi, f.h); for (let k = 0; k + 1 < q.length; k++) g.add(cone(q[k].p, q[k + 1].p, q[k].r + 0.09, q[k + 1].r + 0.09), 0.25); for (let o = 0; o < f.v.length; o++) { const a = f.v[o]; const b = g.v[o]; const h = Math.max(0.9 - Math.abs(a - b), 0) / 0.9; f.v[o] = Math.min(a, b) - h * h * 0.225; } }
  const on = (p) => { let m = 1e9; let c = [0, 0]; runs.forEach((q, i) => { for (let k = 0; k < q.length; k++) { const l = Math.hypot(p[0] - q[k].p[0], p[1] - q[k].p[1], p[2] - q[k].p[2]) - q[k].r; if (l < m) { m = l; c = [i, k / (q.length - 1)]; } } }); return c; };
  const skin = (p) => { const [i, t] = on(p); const k = ss(0.1, 0.6, t); return [['chest', 0.35 * (1 - k)], ['hackle', 0.65 * (1 - k)], [`wisp${L[i][7] + 1}`, k]]; };
  S.surface('smoke', f, { tris: 3000, crease: 1.2, ao: 0.35, error: 0.03, whole: true, skin, paint: (p, n, { cav, ridge }) => ({ m: 'smoke', s: 0.4 - 0.5 * cav + 0.16 * (ridge - 0.2) + 0.1 * n[2] }) });
  runs.forEach((q, i) => { for (const [j, dir] of [[0, -1, 0], [0, 1, 0]].entries()) {
    const P = (t) => { const x = t * (q.length - 1); const k = Math.min(q.length - 2, Math.floor(x)); const w = lerp3(q[k].p, q[k + 1].p, x - k); const r = mix(q[k].r, q[k + 1].r, x - k); const tan = unit(sub(q[k + 1].p, q[k].p)); const n = across(dir, tan); return add(w, add(mul(n, r), mul(cross(tan, n), r * 0.4 * Math.sin(t * 9 + i * 2 + j)))); };
    const t0 = 0.24 + 0.05 * (i % 3); const pts = Array.from({ length: 9 }, (_, k) => P(mix(t0, 0.8, k / 8))); if (pts.some((p) => f.at(...p) < -0.6)) continue;
    const wide = 0.36 * q[Math.round(0.5 * (q.length - 1))].r + 0.06; decal(S, `lick ${i}.${j}`, f, { pts, w: (t) => wide * Math.sin(Math.PI * mix(0.04, 0.97, t)) ** 0.8 + 0.02, seg: 11, across: 2, m: 'smoke', lift: 0.11, ao: 0.15, skin, shade: (t, x) => 0.82 - 0.1 * Math.abs(x) - 0.12 * t });
  } });
  for (const [i, [p, d, len, w, g]] of [[[-8.8, 5, 34.0], [0.5, 0, 1], 3.6, 0.5, 2], [[9.6, 6, 35.0], [-0.5, 0, 1], 3.6, 0.5, 1], [[-14.4, 7, 24.4], [-0.2, 0, 1], 2.8, 0.42, 2], [[13.2, 7.4, 29.0], [0.3, 0, 1], 2.8, 0.42, 1]].entries()) {
    const D = unit(d); const s = [D[2], 0, -D[0]]; const pts = Array.from({ length: 6 }, (_, k) => { const t = k / 5; return add(add(p, mul(D, len * t)), mul(s, 0.8 * Math.sin(t * 5 + i * 2) + jit(0.05))); });
    S.sweep(`scrap ${i}`, { pts, seg: 9, sides: 5, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: (t) => w * Math.sin(Math.PI * mix(0.06, 1, t)) ** 0.8 + 0.02, thick: (t) => 0.7 * w * Math.sin(Math.PI * mix(0.06, 1, t)) + 0.02, paint: ({ side: x }) => ({ m: 'smoke', s: 0.42 + 0.18 * x }), skin: () => [[`wisp${g + 1}`, 1]] });
  }
}

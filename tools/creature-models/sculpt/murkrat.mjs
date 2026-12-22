// Murkrat (Poison / Dark, first stage): a round little charcoal rat with a chimney fire's worth of smoke on its back. Sculpted, not a scad.
//
// From the sprite: a smooth slate-grey rat hunched on its haunches, pale highlights on the haunch and the shoulder, big round thin ears, a
// long muzzle with a grey-mauve nose and whiskers, sly yellow-green eyes, green slaver hanging from the corner of its mouth, one thin
// hand reaching and one held to its chest, long bare hind feet, a ringed bare tail that swings out to its left and curls up; and
// off its back a great billow of smoke, near-black at its edges, grey-green swirls inside, its tongues curling over.
// The stance is the game's: facing -Y, sat up on its haunches. A pup of the line: the head big, the eyes bigger, the muzzle short; it sits,
// reaches and drools the way Toxshade does.
import {
  DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, chainW, decal, lockOf, mouthOf, pastBend, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  fur: [[0, '#14131a'], [0.2, '#2c2c33'], [0.4, '#4a4d50'], [0.6, '#6b706a'], [0.8, '#8e968a'], [1, '#b8bfae']],
  hide: [[0, '#1c161c'], [0.25, '#3e363c'], [0.5, '#665c62'], [0.75, '#92868c'], [1, '#c0b4b6']],
  smoke: [[0, '#0e0d14'], [0.3, '#1c1b25'], [0.5, '#2c2d38'], [0.7, '#58605a'], [0.85, '#7c8678'], [1, '#a0a894']],
  ink: [[0, '#07080a'], [1, '#22242c']],
  eye: [[0, '#2c6a08'], [0.35, '#7cc414'], [0.7, '#d8f030'], [1, '#fcffb0']],
  slime: [[0, '#2c7a10'], [0.5, '#76d824'], [1, '#d4ff78']],
  mouth: [[0, '#1c0a14'], [0.5, '#54283c'], [1, '#a05c70']], tongue: [[0, '#5c2c40'], [1, '#c47c8c']],
  bone: [[0, '#8c8468'], [1, '#f4ecd0']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.4, R: 0.4 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 2.6, 7.0], chest: [0, 0.6, 10.6], head: [0, -4.4, 15.4],
  hip: legAt([3.8, 3.0, 6.4], 0), knee: legAt([6.5, -2.0, 5.6], 0.6), ankle: legAt([5.9, 1.6, 1.9], 1),
  shoulder: { L: [4.5, -2.8, 12.2], R: [-4.5, -2.8, 12.2] }, elbow: { L: [7.7, -3.8, 8.9], R: [-7.9, -4.2, 9.4] }, wrist: { L: [5.4, -8.2, 8.0], R: [-7.8, -9.0, 8.6] },
};
export const HEAD = { at: [0, -7.0, 17.4], pitch: 6 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB);
const EYE = [2.95, -4.15, 0.75];
const tiltEye = () => { const x = unit([0.8, 0.58, 0.1]); const y = across([-0.55, 0.8, -0.22], x); return [x, y, cross(x, y)]; };
export const EYE_AXES = Object.fromEntries(SIDES.map((s) => { const [, y, z] = tiltEye().map((v) => headPlace.n([sideOf(s) * v[0], v[1], v[2]])); return [s, [cross(y, z), y, z]]; }));
J.jaw = headPlace.p([0, -1.6, -2.9]); J.drool = headPlace.p([1.9, -5.2, -3.5]);
J.eye = { L: headPlace.p(EYE), R: headPlace.p([-EYE[0], EYE[1], EYE[2]]) };
J.ear = { L: headPlace.p([3.7, 0.2, 3.4]), R: headPlace.p([-3.7, 0.2, 3.4]) };
export const TAIL = [[0, 7.6, 5.0], [2.6, 10.6, 2.6], [7.4, 11.0, 2.0], [11.6, 8.8, 3.4], [13.2, 6.0, 7.0], [12.4, 4.2, 10.6], [13.2, 3.4, 13.8], [15.4, 3.2, 14.8]];
export const TAIL_JOINTS = 6;
const tailAt = (u) => spline(TAIL, u);
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92));
J.smoke = [[0, 4.4, 14.0], [1.0, 6.4, 22.0]]; J.curl = [[-4.6, 5.0, 21.0], [5.0, 6.0, 21.0]];

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([5.6, 6.0, 5.4], [0, 2.8, 7.4])], ['chest', ell([4.9, 4.8, 5.2], [0, -0.4, 12.6])], ['head', ell([4.6, 4.2, 4.4], [0, -6.0, 16.6])],
  ...SIDES.flatMap((s) => [[`leg${s}`, cone(J.hip[s], J.knee[s], 3.4, 2.4)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 1.8, 1.2)], [`foot${s}`, cone(J.ankle[s], add(J.ankle[s], [0, -3, -1.2]), 1.1, 1.0)]]),
];
const bodyW = skinBy(BONES, 1.9);
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const R = rng(2026); const c = { S, R, jit: (a) => (R() * 2 - 1) * a };
  const f = trunk(c); limbs(c); feet(c); hands(c); head(c); tufts(c, f); tail(c); smoke(c, f);
  return S.finish({ aoGain: 0.55, lift: 0.16, cull: 0.004 });
}

/** The coat's lie: faint combed streaks running back over the body. */
const grain = (p) => Math.sin(Math.atan2(p[0], -(p[1] - 1)) * 13 + p[2] * 1.1 + 1.3 * Math.sin(p[2] * 0.8));

function trunk({ S }) {
  const f = field([-11, -9, 0.6], [11, 10.6, 20], 0.26);
  f.add(ell([5.8, 6.2, 5.8], [0, 2.8, 7.6])); f.add(ell([5.0, 5.0, 5.4], [0, 0.2, 12.4], [[1, 0, 0], unit([0, 1, 0.4]), unit([0, -0.4, 1])]), 2.4); f.add(cone([0, -1.6, 14.0], [0, -5.2, 16.0], 3.9, 3.6), 1.6); f.add(cone([0, 6.0, 6.0], [0, 8.6, 4.4], 1.9, 1.15), 1.2);
  for (const s of SIDES) { const h = J.hip[s]; const k = J.knee[s]; f.add(ell([3.1, 4.5, 4.1], lerp3(h, k, 0.42), [[1, 0, 0], unit([0, 1, 0.25]), unit([0, -0.25, 1])]), 0.45); f.add(cone(k, J.ankle[s], 1.9, 1.05), 0.5); }
  f.warp(f.lo, f.hi, (x, y, z) => 0.07 * grain([x, y, z]));
  S.surface('trunk', f, {
    tris: 3300, crease: 1.0, ao: 0.4, whole: true, error: 0.035, skin: bodyW,
    paint: (p, n, { cav, ridge }) => {
      if (p[2] < 2.6 && Math.abs(p[0]) > 3) return { m: 'hide', s: 0.5 - 0.7 * cav + 0.2 * n[2] };
      // the art's pale lights: on the round of the haunch and down the breast
      const s = p[0] > 0 ? 'L' : 'R'; const q = sub(p, add(lerp3(J.hip[s], J.knee[s], 0.45), [0, 0, 0.6])); const ha = ss(3.0, 0.6, Math.hypot(q[1], q[2])) * ss(0.35, 0.8, Math.abs(n[0])); const br = ss(3.4, 1.0, Math.hypot(p[0], (p[2] - 8.6) * 0.7)) * ss(-0.3, -0.8, n[1]);
      return { m: 'fur', s: 0.5 - 0.8 * cav + 0.05 * grain(p) + 0.16 * (ridge - 0.2) + 0.16 * n[2] + 0.3 * ha + 0.2 * br };
    },
  });
  return f;
}

function limbs({ S }) {
  for (const s of SIDES) {
    const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const o = sideOf(s); const y = unit(sub(w, e));
    const lo = [0, 1, 2].map((k) => Math.min(a[k], e[k], w[k]) - 3); const hi = [0, 1, 2].map((k) => Math.max(a[k], e[k], w[k]) + 3); const f = field(lo, hi, 0.2);
    f.add(ell([2.3, 2.5, 2.6], a)); f.add(cone(a, e, 1.95, 1.4), 0.8); f.add(cone(e, w, 1.4, 0.85), 0.4);
    const skin = (p) => { const k = pastBend(p, e, sub(e, a), sub(w, e), 1.0); const b = ss(0.6, -1.4, dot(sub(p, a), unit(sub(e, a)))); return [['chest', b], [`arm${s}`, (1 - b) * (1 - k)], [`fore${s}`, (1 - b) * k]]; };
    S.surface(`arm ${s}`, f, { tris: 560, crease: 0.8, ao: 0.4, whole: true, skin, paint: (p, n, { cav }) => { const t = dot(sub(p, e), y) / Math.hypot(...sub(w, e)); return { m: t > 0.62 + 0.07 * Math.sin(p[0] * 5 + p[2] * 4) ? 'hide' : 'fur', s: 0.52 - 0.7 * cav + 0.18 * n[2] + 0.2 * ss(0.4, 0.9, n[0] * o) * ss(2, 0, Math.hypot(p[1] - a[1], p[2] - a[2])) }; } });
  }
}

function feet({ S }) {
  const f = field([-2.6, -6.4, -0.4], [2.6, 2.4, 3.2], 0.14); f.add(cone([0, 0.3, 1.9], [0, 0.2, 0.9], 1.0, 0.95)); f.add(cone([0, 0.3, 0.75], [0, -2.6, 0.7], 0.9, 1.15), 0.5);
  const T = [-1.15, 0, 1.15]; for (const x of T) f.add(cone([x * 0.7, -2.6, 0.75], [x * 1.15, -4.5, 0.5], 0.62, 0.46), 0.14);
  const c = field([-2.4, -6.8, -0.2], [2.4, -4, 1], 0.1); for (const x of T) c.add(cone([x * 1.15, -4.6, 0.5], [x * 1.22, -5.7, 0.12], 0.32, 0.06));
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 18 * DEG; const place = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], 1.12); const skin = (p) => { const w = ss(2.9, 1.5, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; };
    S.surface(`foot ${s}`, f, { tris: 420, place, skin, crease: 0.5, ao: 0.35, paint: (p, n, { cav }) => ({ m: 'hide', s: 0.6 - 0.8 * cav + 0.22 * n[2] }) }); S.surface(`toe claws ${s}`, c, { tris: 100, place, skin, ao: 0.1, paint: () => ({ m: 'bone', s: 0.35 }) });
  }
}

function hands({ S }) {
  // small and thin-fingered: y along the arm, z out of the back of the hand
  const f = field([-2.6, -1.6, -3], [2.6, 4, 1.4], 0.12); const c = field([-2.8, 0.8, -4], [2.8, 4.2, 0.4], 0.1); f.add(cone([0, -0.8, 0], [0, 0.5, 0], 0.72, 0.82)); f.add(ell([1.15, 1.1, 0.68], [0, 0.95, 0]), 0.4);
  for (const [x, y, L] of [[-0.95, 1.5, 0.85], [0, 1.85, 1], [0.95, 1.5, 0.85]]) { const a = [x, y, 0.05]; const b = [x * 1.3, y + 1.05 * L, 0.15]; const d = [x * 1.4, y + 1.35 * L, -1.0 * L]; f.add(cone(a, b, 0.46, 0.42), 0.14); f.add(cone(b, d, 0.42, 0.34), 0.08); c.add(cone(add(d, [0, 0, 0.15]), [x * 1.35, y + 0.95 * L, -2.1 * L], 0.3, 0.05)); }
  f.add(cone([0.9, 0.5, -0.2], [1.75, 1.1, -0.8], 0.42, 0.34), 0.18); c.add(cone([1.75, 1.1, -0.7], [1.7, 1.1, -1.6], 0.27, 0.05));
  for (const s of SIDES) {
    const o = sideOf(s); const w = J.wrist[s]; const y = unit(add(unit(sub(w, J.elbow[s])), [0, 0, 0.25])); const z = across([s === 'L' ? 0.35 : -0.15, -0.3, 1], y); const x = mul(cross(y, z), o); const place = placeAt(w, [x, y, z], 1.22); const hand = () => [[`hand${s}`, 1]];
    S.surface(`hand ${s}`, f, { tris: 560, place, crease: 0.45, ao: 0.4, whole: true, error: 0.02, skin: hand, paint: (p, n, { cav, ridge }) => ({ m: 'hide', s: 0.62 - 0.8 * cav + 0.3 * (ridge - 0.2) + 0.16 * n[2] }) }); S.surface(`claws ${s}`, c, { tris: 130, place, skin: hand, ao: 0.1, paint: () => ({ m: 'bone', s: 0.4 }) });
  }
}

const mouthZ = (x) => -3.35 + 0.1 * x * x;                       // the lip line, its corners up in a sly grin
function head({ S, R }) {
  const M = both; const f = field([-6.8, -11.4, -6.4], [6.8, 6, 6.4], 0.17);
  f.add(ell([5.5, 5.0, 4.8], [0, -0.4, 0.2])); f.add(cone([0, -3.0, -1.0], [0, -7.0, -1.95], 3.2, 1.75), 1.5); f.add(M(ell([2.3, 2.6, 2.2], [2.9, -2.4, -1.9])), 1.1); f.add(M(ell([1.1, 1.35, 0.95], [0.75, -7.1, -2.25])), 0.5);
  f.add(M(cone([1.2, -4.9, 1.75], [4.3, -3.0, 3.2], 0.45, 0.75)), 0.55);                          // brows, up and out: sly
  f.sub(M(ell([1.75, 1.0, 1.55], add(EYE, [0, -0.35, 0]), tiltEye())), 0.2);
  const mouth = mouthOf(f, { lipZ: mouthZ, xc: 2.2, yc: -4.7, yb: -2.6, deep: 1.25 }); const whole = field(f.lo, f.hi, f.h); whole.v.set(f.v); mouth.carve();
  f.warp(f.lo, f.hi, (x, y, z) => 0.05 * Math.sin(Math.atan2(z, Math.abs(x)) * 10 + y * 1.6) * ss(-7, -4, y));
  S.surface('head', f, {
    place: headPlace, whole: true, skin: headW, tris: 3000, crease: 0.7, error: 0.025, colour: 1.1, ao: 0.35,
    paint: (p, n, { cav, ridge }) => {
      const T = tiltEye(); const q = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; const e = Math.hypot(dot(T[0], q) / 1.72, dot(T[1], q) / 1.7, dot(T[2], q) / 1.52); if (e < 1) return { m: 'ink', s: 0.3 };
      const inner = mouth.inside(p, n); if (inner) return inner;
      const cheek = ss(1.7, 0.5, Math.hypot(Math.abs(p[0]) - 4.4, p[2] + 0.9)) * ss(0.5, -1.5, p[1]); const muz = ss(-4.6, -6.6, p[1]);
      return { m: 'fur', s: 0.55 - 0.8 * cav + 0.22 * (ridge - 0.2) + 0.14 * n[2] + 0.14 * cheek + 0.12 * muz - 0.24 * ss(1.35, 1.02, e) - 0.16 * ss(-0.1, -0.9, n[2]) + 0.04 * Math.sin(Math.atan2(p[2], Math.abs(p[0])) * 10 + p[1] * 1.6) };
    },
  });
  mouth.finish(S, { place: headPlace, tris: 420, tone: 0.52, teeth: 0.8, strips: [], chin: [[cone([0, -1.6, -4.0], [0, -5.4, -4.0], 1.5, 0.95), 0.4]] });
  // two long front teeth over the lip
  const t = field([-1.2, -9.2, -6], [1.2, -6.4, -2.6], 0.09); t.add(M([0, 1, 2].map((i) => ell([0.34, 0.22, 0.42], [0.36, -7.75, -3.35 - i * 0.32]))[0])); for (let i = 1; i < 4; i++) t.add(M(ell([0.34, 0.22, 0.42], [0.36, -7.75 + 0.03 * i, -3.35 - i * 0.3])), 0.1);
  S.surface('incisors', t, { place: headPlace, whole: true, skin: headW, tris: 160, ao: 0.1, paint: (p) => ({ m: 'bone', s: 0.92 - 0.3 * ss(-4.0, -3.0, p[2]) }) });
  const nf = field([-1.6, -10.4, -3], [1.6, -7, 0.4], 0.11); nf.add(ell([0.98, 0.78, 0.68], [0, -8.7, -1.35])); nf.sub(M(ell([0.2, 0.4, 0.17], [0.48, -9.4, -1.45])), 0.08); S.surface('nose', nf, { place: headPlace, skin: headW, tris: 180, ao: 0.2, crease: 0.4, paint: (p, n, { cav }) => ({ m: 'hide', s: 0.62 - 0.9 * cav + 0.3 * n[2] }) });
  for (const s of SIDES) {
    const o = sideOf(s); const E = EYE_AXES[s]; const place = placeAt(J.eye[s], [E[0], E[1], E[2]]);
    // the big glassy lens, the brow cutting slanting across its top; a drop of a pupil and a glint
    const ux = dot(E[0], [1, 0, 0]) > 0 ? 1 : -1; const e = field([-2, -1, -1.9], [2, 1, 1.9], 0.09); e.add(ell([1.55, 0.62, 1.4], [0, 0, 0])); e.sub({ lo: [-3, -2, -1], hi: [3, 2, 3], d: (x, y, z) => 0.62 + 0.38 * x * o * ux - z }, 0.1);
    S.surface(`eye ${s}`, e, { place, skin: () => [[`eye${s}`, 1]], tris: 380, ao: 0, occludes: false, colour: 2, error: 0.02, paint: (p) => { const r = Math.hypot((p[0] * ux + o * 0.12) / 1.5, (p[2] + 0.1) / 1.35); return { m: 'eye', s: mix(0.88, 0.2, ss(0.3, 1.0, r)), glow: 0.3 * ss(1, 0.5, r) }; } });
    // the slit of a pupil and a glint, laid on the glass
    const on = (x, zz) => [x * ux, -0.62 * Math.sqrt(Math.max(0, 1 - (x / 1.55) ** 2 - (zz / 1.4) ** 2)), zz];
    for (const [name, x, zz, a, b, m, sh, gl] of [['pupil', -0.12 * o, -0.2, 0.36, 0.74, 'ink', 0.05, 0], ['glint', -0.12 * o - 0.36, 0.22, 0.22, 0.24, 'eye', 1, 0.4]]) { const q = field([-1, -0.6, -1], [1, 0.6, 1], 0.09); q.add(ell([a, 0.14, b], [0, 0, 0])); S.surface(`${name} ${s}`, q, { place: placeAt(place.p(on(x, zz)), E), tris: 80, ao: 0, occludes: false, skin: () => [[`eye${s}`, 1]], paint: () => ({ m, s: sh, glow: gl }) }); }
    // the ears: big thin saucers
    const g = field([-2.9, -1.6, -2.6], [2.9, 1.6, 3.2], 0.17); g.add(ell([2.35, 0.62, 2.5], [0, 0, 0.3])); g.sub(ell([1.85, 0.75, 1.95], [0, -0.72, 0.25]), 0.2); if (s === 'R') g.sub(cone([2.2, -1.5, 1.6], [2.2, 1.5, 1.6], 0.6, 0.6), 0.08);
    const y = unit([-o * 0.42, 1, 0.12]); const z = across([o * 0.62, 0.14, 1], y); S.surface(`ear ${s}`, g, { place: placeAt(add(J.ear[s], mul(z, 1.7)), [cross(y, z), y, z], 1.22), tris: 460, whole: true, ao: 0.25, colour: 1.4, skin: () => [[`ear${s}`, 1]], paint: (p) => (p[1] < 0.1 && Math.hypot(p[0] / 1.95, (p[2] - 0.25) / 2.05) < 1 ? { m: 'hide', s: 0.72 - 0.42 * ss(1.0, 0.1, Math.hypot(p[0] / 1.9, (p[2] + 0.4) / 2.0)) } : { m: 'fur', s: 0.56 }) });
    for (const [i, [z0, dx, dz]] of [[-1.7, 1, 0.5], [-2.1, 1, 0.05], [-2.5, 0.9, -0.35]].entries()) S.sweep(`whisker ${s}.${i}`, { pts: [[1.2, -7.4, z0], [1.2 + 1.9 * dx, -8.0, z0 + 1.0 * dz], [1.2 + 3.7 * dx, -7.7, z0 + 1.3 * dz - 0.4]].map(([x, v, w]) => headPlace.p([o * x, v, w])), seg: 4, sides: 3, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: (u) => 0.11 * (1 - u) + 0.025, paint: () => ({ m: 'fur', s: 0.95 }), skin: headW });
  }
  // green slaver from the corner of the grin: it runs along the lip and hangs in strings
  const lip = (x) => { const y = -4.7 - Math.sqrt(Math.max(0, 1 - (x / 2.45) ** 2)) * 3.0; return snap(whole, [x, y, mouthZ(x) - 0.05], 0.1); };
  S.sweep('slaver lip', { pts: [2.2, 1.9, 1.5, 1.0, 0.55].map((x) => headPlace.p(lip(x))), seg: 10, sides: 5, up: headPlace.n([0, -1, 0]), occludes: false, ao: 0, width: (t) => 0.26 * Math.sin(Math.PI * (0.12 + 0.8 * t)) + 0.05, paint: () => ({ m: 'slime', s: 0.62, glow: 0.25 }), skin: headW });
  for (const [i, [x, L, w]] of [[1.95, 3.0, 0.34], [1.35, 1.7, 0.27], [0.8, 1.0, 0.2]].entries()) { const a = headPlace.p(lip(x)); S.sweep(`slaver ${i}`, { pts: [add(a, [0, 0, 0.15]), add(a, [0.08, 0, -L * 0.5]), add(a, [0, 0, -L])], seg: 8, sides: 6, up: [0, -1, 0], occludes: false, ao: 0, width: (t) => w * (mix(1, 0.42, ss(0, 0.55, t)) + 0.55 * ss(0.62, 0.86, t) * ss(1.06, 0.9, t)) + 0.01, paint: ({ side: q, t }) => ({ m: 'slime', s: 0.55 + 0.25 * t - 0.2 * q, glow: 0.3 }), skin: (p, { t }) => { const k = ss(0.05, 0.6, t); return [['head', 1 - k], ['drool', k]]; } }); }
  // soft tufts: behind the cheeks, a cowlick between the ears
  const tuft = (name, p, d, e, L, W, n = 2) => { const a = headPlace.p(p); const D = headPlace.n(unit(d)); const Q = headPlace.n(unit(e)); lockOf(S, name, { pts: [a, add(a, mul(D, L * 0.45)), add(add(a, mul(D, L * 0.6)), mul(Q, L * 0.5))], out: across(headPlace.n([p[0], -0.6, p[2] * 0.4 + 0.5]), D), W, seg: 5, base: 0.42, tipS: 0.6, flank: 0.1, skin: headW }, R, n); };
  for (const o of [1, -1]) { tuft(`cheek ${o}.0`, [o * 4.6, -0.8, -1.6], [o, 0.5, -0.35], [o * 0.6, 1, -0.3], 3.2, 0.62, 3); tuft(`cheek ${o}.1`, [o * 4.0, -0.9, -2.9], [o * 0.9, 0.4, -0.7], [o * 0.4, 1, -0.6], 3.0, 0.6, 3); }
  tuft('cowlick', [0, -1.0, 4.6], [0, 0.3, 1], [0, 1, 0.8], 3.4, 0.55, 3);
}

/** A few soft tufts where the coat breaks: the breast, the elbows, the ridge of the back under the smoke. */
function tufts({ S, R, jit }, f) {
  const put = (name, p, d, L, W, n = 2) => { const q = snap(f, p, -0.15); const g = f.grad(...q); const D = unit(add(mul(unit(d), 1), mul(g, 0.35))); lockOf(S, name, { pts: [q, add(q, mul(D, L * 0.5)), add(q, add(mul(D, L * 0.85), mul(unit(d), L * 0.2)))], out: across(g, D), W, seg: 5, base: 0.4, tipS: 0.58, flank: 0.1, tone: jit(0.04), skin: () => bodyW(q) }, R, n); };
  [[0, -5.0, 11.6], [1.3, -4.6, 11.4], [-1.3, -4.6, 11.4]].forEach((p, i) => put(`breast ${i}`, p, [p[0] * 0.2, -0.12, -1], 3.4, 0.6, 3));
  for (const s of [1, -1]) [[4.6, 5.6, 9.6], [5.0, 6.0, 6.8], [3.0, 7.6, 7.4], [5.6, 3.0, 11.2]].forEach(([x, y, z], i) => put(`flank ${s}.${i}`, [s * x, y, z], [s * 0.25, 0.75, -0.75], 3.4, 0.62, 3));
}

function tail({ S }) {
  const r = (t) => spline1([1.3, 1.15, 1.0, 0.92, 0.8, 0.66, 0.5, 0.16], t); const N = 34;
  S.sweep('tail', { pts: TAIL, seg: 68, sides: 9, up: [0, 0.4, 1], width: r, bump: (t) => 0.07 * Math.sin(t * Math.PI * 2 * N), ao: 0.4, paint: ({ t, n }) => ({ m: 'hide', s: 0.52 + 0.13 * Math.sin(t * Math.PI * 2 * N) + 0.2 * n[2] - 0.2 * ss(0.12, 0, t) }), skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t) });
}

/**
 * The smoke: a cloud of many thin licks, no two as tall, rising off the ridge of the back in three layers and swaying each its own way, with gaps
 * between them where the coat shows. Near black at the edges, a grey-green swirl running up the inside of each.
 */
function smoke({ S, R, jit }, f) {
  // [layer: where along the back (y, z), how many, how far to the sides, lengths, width]
  const rows = [[1.8, 17.2, 5, 2.7, [18.5, 12.0, 23.5, 14.0, 20.0], 2.0], [4.6, 15.6, 6, 3.7, [14.5, 19.5, 10.5, 17.0, 12.0, 18.0], 1.8], [7.0, 12.2, 5, 3.6, [13.0, 8.5, 14.5, 9.5, 11.5], 1.5]];
  let id = 0;
  rows.forEach(([y, z, n, half, lens, W], r) => { for (let i = 0; i < n; i++) {
    const v = ((i + (r % 2 ? 0.5 : 0.35)) / n) * 2 - 1; const x = v * half + jit(0.25); const len = lens[i] * (1 + jit(0.06)); const w = W * (0.62 + 0.024 * lens[i]) * (1 + jit(0.1)); const no = id++;
    const q0 = snap(f, [x, y + jit(0.5), z - 0.09 * x * x], -1.5); const g = f.grad(...q0); let a = Math.atan2(g[0] * 0.75 + v * 0.35, 1); let q = q0; const ph = R() * 6; const sway = (0.5 + 0.25 * R()) * (no % 2 ? 1 : -1); const P = []; const N = 12; const lean = 0.35 + 0.16 * r;
    // out of the coat, then up, swinging from side to side, the tip just turning over
    for (let k = 0; k <= N; k++) { const t = k / N; P.push(q); const b = a * (1 - 0.8 * t) + sway * Math.sin(t * 7.5 + ph) * ss(0, 0.3, t) + sway * 1.7 * ss(0.78, 1, t); q = add(q, mul(unit([Math.sin(b), lean * (1 - 0.65 * t) + 0.22 * Math.sin(t * 6 + ph * 1.7), Math.cos(b)]), len / N)); } a = 0;
    const side = Math.abs(x) > 2 && r > 0 ? (x < 0 ? 'curl1' : 'curl2') : null; const swirl = R() * 6;
    // fullest a quarter of the way up, pinched and swelling as it climbs, drawn out to a wisp
    const wide = (t) => w * (0.34 + 0.66 * ss(0, 0.28, t)) * (1 - ss(0.22, 1, t) ** 0.85 * 0.97) * (1 + 0.15 * Math.sin(t * 12 + ph)); const skin = (p, { t }) => { const k = ss(0.3, 0.9, t); return [['smoke1', 1 - 0.85 * k], [side ?? 'smoke2', 0.85 * k]]; };
    S.sweep(`lick ${no}`, { pts: P, seg: 15, sides: 8, up: [0, -1, 0.15], caps: false, ao: 0.25, whole: true, width: wide, thick: (t) => 0.8 * wide(t), paint: ({ t, side: u }) => ({ m: 'smoke', s: 0.38 + 0.1 * Math.abs(u) - 0.1 * t }), skin });
    // the swirl inside it, seen from the front and from behind
    for (const o of [1, -1]) {
      const [t0, t1] = [0.1 + 0.1 * R(), 0.68 + 0.14 * R()]; const at = (t) => { const c = spline(P, t); const tan = unit(sub(spline(P, Math.min(1, t + 0.02)), spline(P, Math.max(0, t - 0.02)))); const n = across([0, -o, 0.15], tan); const b = cross(tan, n); const e = 0.34 * Math.sin(t * 9 + swirl + o); return add(c, add(mul(n, (0.8 * Math.sqrt(1 - e * e) + 0.03) * wide(t)), mul(b, e * wide(t)))); };
      S.sweep(`swirl ${no}.${o}`, { pts: Array.from({ length: 9 }, (_, k) => at(mix(t0, t1, k / 8))), seg: 9, sides: 4, up: [0, -o, 0.15], round: 0.3, caps: false, occludes: false, ao: 0.1, width: (t) => 0.34 * wide(mix(t0, t1, t)) * Math.sin(Math.PI * mix(0.08, 0.96, t)) ** 0.6 + 0.02, thick: 0.1, paint: ({ side: x }) => ({ m: 'smoke', s: 0.82 - 0.12 * Math.abs(x) }), skin: (p, { t }) => skin(p, { t: mix(t0, t1, t) }) });
    }
  } });
  // three thin wisps let go of the cloud, and a puff or two between them
  for (const [i, [p, d, len]] of [[[-5.6, 4, 28.5], [-0.3, 0, 1], 3.0], [[6.4, 5, 26.5], [0.35, 0, 1], 2.6], [[2.4, 4, 37.6], [0.2, 0, 1], 2.4]].entries()) {
    const D = unit(d); const e = [D[2], 0, -D[0]]; S.sweep(`wisp ${i}`, { pts: Array.from({ length: 6 }, (_, k) => { const t = k / 5; return add(add(p, mul(D, len * t)), mul(e, 0.55 * Math.sin(t * 5 + i * 2))); }), seg: 9, sides: 5, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: (t) => 0.27 * Math.sin(Math.PI * mix(0.08, 1, t)) ** 0.8 + 0.015, paint: ({ side: x }) => ({ m: 'smoke', s: 0.5 + 0.14 * x }), skin: () => [[i === 0 ? 'curl1' : i === 1 ? 'curl2' : 'smoke2', 1]] });
  }
}

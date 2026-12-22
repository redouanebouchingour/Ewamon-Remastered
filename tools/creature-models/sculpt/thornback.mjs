// Thornback (Grass / Rock, the last of the thorn bears): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a mountain of a bear grown out of dark bark in rounded plates; a small stern face with a pale muzzle and red eyes, a tuft
// of leaves on its crown and antlers like boughs; a shaggy thatch of green leaves over the shoulders and all the way down the back; big
// bone-coloured thorns on shoulders, forearms and shins and round the amber heart-stone in its breast, bone claws; a second stone glows between
// the shoulders in a yoke of bark. Leaves sprout from its forearms, hips and belly.
// It is Thornback Tenjin before it ascended: the same skeleton, bark and way of standing (sculpt/thornback_tenjin.mjs), in earthly colours.
// The stance is the game's: facing -Y, upright on short legs, the great forearms hanging before it.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  bark: [[0, '#150a05'], [0.2, '#331c0f'], [0.4, '#5a3419'], [0.6, '#854f27'], [0.8, '#b1763c'], [1, '#d8a066']],
  leaf: [[0, '#081c0c'], [0.2, '#143a18'], [0.4, '#2a6122'], [0.6, '#4c8c2c'], [0.8, '#7cb43c'], [1, '#bade62']],
  bone: [[0, '#7c4a2c'], [0.35, '#c08450'], [0.7, '#ecb47e'], [1, '#ffe0b0']],
  amber: [[0, '#8a2404'], [0.3, '#d85c04'], [0.55, '#ffa812'], [0.8, '#ffd838'], [1, '#fff8b8']],
  tan: [[0, '#6a4028'], [0.35, '#b88058'], [0.65, '#ecbe90'], [0.88, '#ffe2b8'], [1, '#fff2d8']],
  ink: [[0, '#080403'], [1, '#3a2418']],
  mouth: [[0, '#4a0e14'], [0.5, '#a8323a'], [1, '#f08c86']],
  eye: [[0, '#7a0808'], [0.6, '#e81c1c'], [1, '#ff7a5a']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const STEP = { L: -0.7, R: 0.7 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.6, 10.0], chest: [0, 0.6, 15.6], head: [0, -3.4, 23.4],
  hip: legAt([4.6, 0.8, 9.4], 0), knee: legAt([8.0, -3.0, 6.8], 0.6), ankle: legAt([8.0, 0.4, 3.0], 1),
  shoulder: lr([8.4, 0.4, 20.8]), elbow: lr([13.0, 0.2, 15.6]), wrist: lr([12.8, -5.0, 10.8]),
  man: lr([4.8, -1.4, 23.6]), manB: [0, 4.6, 23.0], tuft: [0, -6.4, 28.4],
  cape: [[0, 5.6, 19.0], [0, 7.6, 14.0], [0, 8.4, 9.6]], heart: [0, -7.0, 16.1], heartB: [0, 9.2, 20.6],
};
export const HEAD = { at: [0, -6.4, 25.2], pitch: 5, k: 1.36 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
J.jaw = headPlace.p([0, -0.8, -1.5]);
const EYE = [1.42, -2.62, 0.42];
J.eye = { L: headPlace.p(EYE), R: headPlace.p([-EYE[0], EYE[1], EYE[2]]) };
J.ear = { L: headPlace.p([2.3, -0.2, 2.0]), R: headPlace.p([-2.3, -0.2, 2.0]) };

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([6.8, 5.8, 5.4], [0, 0.6, 11.0])], ['chest', ell([7.6, 5.4, 5.6], [0, 0.4, 19.4])],
  ...SIDES.flatMap((s) => [
    [`arm${s}`, cone(add(J.shoulder[s], [sideOf(s) * 0.9, 0, 0]), J.elbow[s], 3.4, 2.9)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 3.1, 3.0)],
    [`leg${s}`, cone(J.hip[s], J.knee[s], 3.3, 2.9)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.7, 2.2)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -0.6]), add(J.ankle[s], [0, -3, -1.8]), 2.1, 2.0)],
  ]),
];
const bodyW = skinBy(BONES, 2.0);
/** The body's weights for the joints a part may follow, made whole again: a sliver left alone would count as no weight at all. */
const only = (re) => (p) => { const w = bodyW(p).filter(([j]) => re.test(j)); const sum = w.reduce((a, x) => a + x[1], 0); return sum > 1e-6 ? w.map(([j, k]) => [j, k / sum]) : [['body', 1]]; };
const headW = () => [['head', 1]];

/** Bark: the plane parted into rounded plates. 0 in the seams, 1 on a plate's crown. */
const h3 = (x, y, z, k) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 53.3) * 43758.5453; return s - Math.floor(s); };
function bark(x, y, z, size = 3.0) {
  const [a, b, c] = [x / size, y / size, z / (size * 1.35)]; const [i, j, k] = [Math.floor(a), Math.floor(b), Math.floor(c)]; let d1 = 9; let d2 = 9;
  for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) { const [p, q, r] = [i + u, j + v, k + w]; const d = Math.hypot(p + 0.15 + 0.7 * h3(p, q, r, 1) - a, q + 0.15 + 0.7 * h3(p, q, r, 2) - b, r + 0.15 + 0.7 * h3(p, q, r, 3) - c); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return ss(0, 0.42, d2 - d1);
}
const barkPaint = (p, n, { cav, ridge }) => { const b = bark(...p); const grain = Math.sin(p[2] * 2.1 + 2.2 * Math.sin(p[0] * 1.3 + p[1])); return { m: 'bark', s: 0.3 + 0.44 * b - 0.6 * cav + 0.2 * (ridge - 0.2) + 0.18 * n[2] + 0.05 * grain + 0.06 * ss(0, -0.9, n[1]) }; };

export function build() {
  const S = sculpture(RAMPS);
  const R = rng(6161); const jit = (a) => (R() * 2 - 1) * a;
  const t = trunk(S); const l = legs(S);
  feet(S); paws(S); thorns(S, t, l); head(S); antlers(S); thatch(S, t, jit); mantle(S, t, jit); hearts(S, t);
  return S.finish({ aoGain: 0.75, lift: 0.15, cull: 0.004 });
}

function trunk(S) {
  const f = field([-17.6, -10, 5.4], [17.6, 7.4, 26.4], 0.3);
  f.add(ell([7.2, 6.0, 6.6], [0, 0.4, 12.4])); f.add(ell([7.6, 5.2, 5.4], [0, 0.4, 19.6]), 2.6); f.add(cone([0, 0, 21.4], [0, -4.0, 24.0], 4.4, 3.4), 2);
  for (const s of SIDES) {
    const a = J.shoulder[s]; const b = J.elbow[s]; const w = J.wrist[s]; const o = sideOf(s); const y = unit(sub(w, b)); const z = across([o, 0, 0.4], y);
    f.add(ell([3.9, 4.0, 4.0], add(a, [o * 0.8, 0, 0.4])), 0.5); f.add(cone(a, b, 3.2, 2.7), 1.0);
    f.add(cone(b, w, 2.7, 2.9), 0.6); f.add(ell([3.3, 3.9, 3.1], add(lerp3(b, w, 0.5), mul(z, 0.5)), [cross(y, z), y, z]), 0.8);
  }
  f.warp([-17.6, -10, 5.4], [17.6, 7.4, 26.4], (x, y, z) => 0.62 * bark(x, y, z) - 0.42);
  S.surface('trunk', f, { tris: 3700, crease: 0.9, ao: 0.4, whole: true, error: 0.05, skin: only(/^(body|chest|arm|fore)/), paint: barkPaint });
  return f;
}

function legs(S) {
  const f = field([-12.6, -8, 1.4], [12.6, 6.2, 12.6], 0.28); f.add(ell([6.0, 4.6, 3.4], [0, 0.6, 9.6]));
  for (const s of SIDES) { const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; f.add(cone(h, k, 3.4, 3.0), 1.2); f.add(cone(k, a, 2.8, 2.4), 0.8); f.add(cone(a, add(a, [0, -0.4, -1.2]), 2.4, 2.5), 0.8); }
  f.warp([-12.6, -8, 1.4], [12.6, 6.2, 12.6], (x, y, z) => 0.55 * bark(x, y, z, 2.7) - 0.36);
  S.surface('legs', f, { tris: 1500, crease: 0.9, ao: 0.5, error: 0.05, skin: only(/^(body|leg|shin|foot)/), paint: barkPaint });
  return f;
}

/** The claws and the thing they grow from share a frame: x across, -y ahead. */
function feet(S) {
  const f = field([-4.4, -7.4, -0.6], [4.4, 4.2, 5], 0.22); f.add(cone([0, 0.3, 3.4], [0, 0.2, 1.8], 2.3, 2.4)); f.add(ell([3.0, 3.3, 1.9], [0, -1.5, 1.7]), 1.0);
  const T = [-2.1, -0.7, 0.7, 2.1]; for (const o of T) f.add(ell([0.98, 1.5, 1.2], [o, -4.1 + Math.abs(o) * 0.28, 1.1]), 0.14); f.warp([-4.4, -7.4, 0.4], [4.4, 4.2, 5], (x, y, z) => 0.4 * bark(x, y, z, 2.2) - 0.26); f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.25);
  const c = field([-3.6, -8.4, -0.3], [3.6, -4, 2.8], 0.15); for (const o of T) { const y = -5.0 + Math.abs(o) * 0.28; c.add(cone([o, y, 1.4], [o * 1.06, y - 1.2, 1.1], 0.66, 0.5), 0.1); c.add(cone([o * 1.06, y - 1.2, 1.1], [o * 1.08, y - 2.3, 0.15], 0.5, 0.06), 0.12); }
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 18 * DEG; const place = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], 1.06); const skin = (p) => { const w = ss(4.6, 2.6, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; };
    S.surface(`foot ${s}`, f, { tris: 560, place, skin, crease: 0.7, ao: 0.5, paint: barkPaint }); S.surface(`toe claws ${s}`, c, { tris: 240, place, skin, ao: 0.2, paint: (p, n) => ({ m: 'bone', s: 0.5 + 0.22 * n[2] + 0.2 * ss(-5.0, -6.4, p[1]) }) });
  }
}

function paws(S) {
  // hanging, half curled: y along the arm, z the back of the paw
  const f = field([-4, -3, -3.4], [4, 5.4, 3], 0.2); f.add(cone([0, -1.4, 0], [0, 0.8, 0], 2.0, 2.2)); f.add(ell([2.6, 2.3, 1.75], [0, 1.6, 0]), 0.8);
  const T = [-1.9, -0.65, 0.65, 1.9]; for (const x of T) f.add(ell([0.92, 1.4, 1.1], [x, 3.3 - Math.abs(x) * 0.25, -0.2]), 0.14); f.add(ell([0.9, 1.4, 0.95], [2.6, 1.2, -0.8], [unit([1, 0.5, 0]), unit([-0.5, 1, 0]), [0, 0, 1]]), 0.3); f.warp([-4, -1, -3], [4, 5, 3], (x, y, z) => 0.36 * bark(x + 9, y, z, 2.2) - 0.24);
  const c = field([-4.4, 2, -4.6], [4.8, 7.4, 1.6], 0.15); for (const x of T) { const y = 4.2 - Math.abs(x) * 0.25; c.add(cone([x, y, -0.1], [x * 1.06, y + 0.9, -0.6], 0.64, 0.52), 0.1); c.add(cone([x * 1.06, y + 0.9, -0.6], [x * 1.05, y + 1.3, -1.9], 0.52, 0.06), 0.14); } c.add(cone([3.3, 2.2, -1.0], [3.7, 3.4, -2.2], 0.55, 0.06));
  for (const s of SIDES) {
    const o = sideOf(s); const w = J.wrist[s]; const y = unit(add(unit(sub(w, J.elbow[s])), [-o * 0.1, 0, -0.25])); const z = across([o * 0.5, -1, 0.3], y); const x = mul(cross(y, z), o); const place = placeAt(w, [x, y, z], 1.24); const hand = () => [[`hand${s}`, 1]];
    S.surface(`paw ${s}`, f, { tris: 640, place, crease: 0.6, ao: 0.5, whole: true, skin: (p) => { const h = ss(-1.8, 0.8, dot(sub(p, w), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, paint: barkPaint }); S.surface(`claws ${s}`, c, { tris: 260, place, skin: hand, ao: 0.2, paint: (p, n) => ({ m: 'bone', s: 0.56 + 0.2 * n[2] + 0.22 * ss(4.4, 5.8, p[1]) }) });
  }
}

/** The eyes' axes: the inner corner a little low: stern, not angry. */
function tiltEye() { const x = unit([0.88, 0.4, 0.26]); const y = across([0.38, -0.92, 0], x); return [x, y, cross(x, y)]; }

function head(S) {
  const at = { place: headPlace, whole: true, skin: headW }; const M = both; const f = field([-4.6, -6, -3.4], [4.6, 3.8, 4.2], 0.13);
  f.add(ell([3.0, 2.9, 2.55], [0, 0.2, 0.5])); f.add(M(ell([1.6, 1.9, 1.7], [2.2, -0.6, -0.8])), 1.0); f.add(ell([1.65, 1.8, 1.2], [0, -3.0, -0.75]), 0.45); f.add(cone([0, -1.7, 1.2], [0, -3.7, 0.0], 0.95, 0.75), 0.7);
  f.add(M(cone([0.55, -2.75, 1.05], [2.2, -2.1, 1.5], 0.45, 0.6)), 0.4); f.add(M(cone([2.2, -2.1, 1.5], [3.0, -0.8, 1.7], 0.6, 0.4)), 0.4); f.add(ell([0.78, 0.5, 0.48], [0, -4.6, -0.1]), 0.15);
  f.sub(M(ell([0.9, 0.7, 0.32], [EYE[0], -2.9, EYE[2]], tiltEye())), 0.14); f.sub(cone([0, -4.95, -0.5], [0, -4.6, -1.5], 0.08, 0.08), 0.15); f.sub(rbox([4.4, 5, 1.2], [0, -4.4, -3.0], 0.1), 0.14); f.sub(M(cone([0.3, -3.2, 1.3], [0.35, -2.0, 2.2], 0.08, 0.08)), 0.22);
  // brushed fur: ridges running back off the face
  f.warp([-4.6, -6, -3.4], [4.6, 3.8, 4.2], (x, y, z) => (y > -2.6 ? 0.1 * Math.sin(Math.atan2(z - 0.2, Math.abs(x)) * 13 + y * 1.4) * ss(-2.6, -1.2, y) : 0));
  S.surface('head', f, {
    ...at, tris: 2550, crease: 0.55, error: 0.022, colour: 1.2,
    paint: (p, n, { cav, ridge }) => {
      const T = tiltEye(); const q = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; const e = Math.hypot(dot(T[0], q) / 1.0, dot(T[1], q) / 1.4, dot(T[2], q) / 0.42); if (e < 1) return { m: 'ink', s: 0.3 };
      if (p[1] < -4.45 && p[2] > -0.5 && Math.hypot(p[0] / 0.82, (p[2] + 0.1) / 0.5) < 1.05) return { m: 'ink', s: 0.35 + 0.6 * ss(0.3, 0.9, n[2]) }; if (p[2] < -1.55 && n[2] < -0.6 && p[1] < -0.8) return { m: 'mouth', s: 0.5 };
      if (Math.hypot(p[0] / 1.95, (p[1] + 3.7) / 1.95, (p[2] + 0.75) / 1.42) < 1) return { m: 'tan', s: 0.76 - 0.8 * cav + 0.16 * n[2] - 0.2 * ss(-0.8, -1.6, p[2]) };
      return { m: 'bark', s: 0.6 - 0.9 * cav + 0.34 * (ridge - 0.2) + 0.14 * n[2] - 0.25 * ss(1.6, 1, e) };
    },
  });
  const j = field([-3.2, -5, -4], [3.2, 1.6, -1], 0.14); j.add(cone([0, -0.4, -2.3], [0, -3.4, -2.35], 1.35, 0.95)); j.add(M(cone([1.9, 0, -1.9], [0.9, -3.4, -2.0], 0.8, 0.55)), 0.4); j.sub(rbox([4, 5, 1.0], [0, -3, -0.82], 0.1), 0.08); j.sub(cone([0, -0.8, -1.75], [0, -3.4, -1.8], 0.75, 0.5), 0.15);
  S.surface('jaw', j, { place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 380, crease: 0.5, paint: (p, n, { cav }) => (n[2] > 0.45 && Math.abs(p[0]) < 0.95 && p[1] > -3.7 ? { m: 'mouth', s: Math.abs(p[0]) < 0.7 && p[1] < -0.9 ? 0.95 : 0.45, glow: 0.18 } : p[1] < -1.8 ? { m: 'tan', s: 0.5 - 0.6 * cav } : { m: 'bark', s: 0.5 - 0.6 * cav }) });
  // what is behind the jaw when it drops
  const h = field([-2.2, -1.8, -3.4], [2.2, 1.2, 0], 0.18); h.add(ell([1.7, 0.7, 1.3], [0, -0.4, -1.7])); S.surface('throat', h, { place: headPlace, whole: true, occludes: false, tris: 100, ao: 0.2, skin: () => [['head', 0.5], ['jaw', 0.5]], paint: () => ({ m: 'mouth', s: 0.3 }) });
  const t = field([-1.6, -4.8, -2.9], [1.6, -2.4, -1.3], 0.09); for (const [x, y, L, r] of [[0.95, -3.85, 0.62, 0.2]]) t.add(M(cone([x, y, -1.6], [x, y, -1.6 - L], r, 0.04))); S.surface('fangs', t, { ...at, tris: 60, ao: 0.2, paint: () => ({ m: 'bone', s: 0.95 }) });
  for (const s of SIDES) {
    const o = sideOf(s); const e = field([0.3, -3.8, -0.6], [2.6, -1.4, 1.5], 0.07); e.add(ell([0.78, 0.42, 0.26], [EYE[0], EYE[1], EYE[2]], tiltEye())); S.surface(`eye ${s}`, e, { place: o > 0 ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 90, ao: 0, paint: () => ({ m: 'eye', s: 0.8, glow: 0.45 }) });
    const g = field([-1.7, -1.2, -1.6], [1.7, 1.2, 1.8], 0.14); g.add(ell([1.2, 0.6, 1.25], [0, 0, 0])); g.sub(ell([0.8, 0.6, 0.85], [0, -0.55, -0.05]), 0.18); const y = unit([-o * 0.35, 1, 0.05]); const z = across([o * 0.5, 0, 1], y);
    S.surface(`ear ${s}`, g, { place: placeAt(J.ear[s], [cross(y, z), y, z], 1.42), tris: 240, skin: () => [[`ear${s}`, 1]], ao: 0.4, whole: true, paint: (p) => (Math.hypot(p[0] / 0.62, p[2] / 0.68) < 1 && p[1] < 0 ? { m: 'ink', s: 0.7 } : { m: 'bark', s: 0.62 }) });
  }
}

/** A bone thorn standing off the bark, a little hooked, its root still brown. */
function thorn(S, name, f, p, dir, L, r, skin) {
  const q = snap(f, p, -0.35); const d = unit(dir); L *= 0.88; r *= 1.1;
  S.sweep(name, { pts: [q, add(q, mul(d, L * 0.5)), add(add(q, mul(d, L)), [0, 0, L * 0.12])], seg: 5, sides: 6, up: across([0, 0, 1], d), caps: false, width: (t) => r * (1 - t) ** 0.8 + 0.02, bump: (t, a) => 0.05 * Math.sin(t * 30 + a), ao: 0.4, paint: ({ t, n }) => ({ m: 'bone', s: 0.24 + 0.5 * ss(0.05, 0.45, t) + 0.2 * n[2] }), skin });
}
function thorns(S, t, l) {
  const tw = only(/^(body|chest|arm|fore)/); const lw = only(/^(leg|shin)/);
  for (const s of SIDES) {
    const o = sideOf(s); const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const q = (k, v) => add(lerp3(e, w, k), v); const one = (p) => { const x = tw(p); return () => x; };
    const T = [['s0', add(a, [o * 2.4, -1.8, 3.4]), [o * 0.8, -0.35, 1], 5.2, 1.6], ['s1', add(a, [o * 4.4, -1.6, 0.8]), [o * 1, -0.25, 0.35], 4.2, 1.35], ['s2', add(a, [o * 3.0, 2.4, 2.4]), [o * 0.8, 0.6, 0.8], 4.0, 1.3],
      ['f0', q(0.02, [o * 3.0, 0.4, 1.6]), [o * 1, 0.2, 0.9], 4.4, 1.3], ['f1', q(0.34, [o * 3.4, -0.4, 1.0]), [o * 1, -0.2, 0.55], 4.0, 1.25], ['f2', q(0.68, [o * 3.2, -0.6, 0.6]), [o * 1, -0.3, 0.2], 3.2, 1.1], ['f3', q(0.38, [o * 0.8, -2.4, 2.8]), [o * 0.35, -0.9, 0.7], 3.6, 1.25], ['f4', q(0.72, [o * 0.2, -2.6, 2.4]), [o * 0.1, -0.9, 0.7], 3.0, 1.1], ['f5', q(0.25, [o * 2.0, 2.8, 0.4]), [o * 0.7, 0.9, 0.2], 2.8, 1.0]];
    for (const [n, p, d, L, r] of T) thorn(S, `thorn ${s} ${n}`, t, p, d, L, r, one(snap(t, p)));
    const k = J.knee[s]; for (const [n, p, d, L, r] of [['l0', add(k, [o * 0.4, -3.0, 0.4]), [o * 0.2, -1, 0.6], 3.6, 1.15], ['l1', add(k, [o * 2.8, -0.8, 0.2]), [o * 1, -0.2, 0.4], 2.8, 1.0]]) { const x = lw(snap(l, p)); thorn(S, `thorn ${s} ${n}`, l, p, d, L, r, () => x); }
  }
}

function antlers(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const k = o > 0 ? 0 : 0.5;
    const bough = (name, pts, r0, r1, seg) => S.sweep(`bough ${s} ${name}`, { pts: pts.map(X), seg, sides: 7, up: [0, -1, 0.2], width: (t) => mix(r0, r1, t ** 0.85), bump: (t, a) => 0.1 * Math.sin(t * 17 + a * 2) + 0.07 * Math.sin(a * 3), ao: 0.4, paint: ({ t, n, a }) => ({ m: 'bark', s: 0.54 + 0.22 * n[2] + 0.08 * Math.sin(a * 3 + t * 20) + 0.16 * t }), skin: headW });
    bough('beam', [[1.8, -5.4, 27.6], [4.4, -5.0, 29.6], [8.0, -4.6, 31.2], [11.0, -4.0, 33.4], [13.6, -3.6, 36.6], [15.4, -3.4, 38.6 - k]], 1.95, 0.4, 16);
    bough('t0', [[4.6, -5.1, 29.6], [5.0, -5.4, 32.0], [4.8, -5.4, 35.0]], 1.25, 0.32, 7); bough('t1', [[8.0, -4.6, 31.0], [8.8, -4.6, 33.8], [8.2, -4.6, 36.6], [9.0, -4.6, 39.6 - k]], 1.35, 0.32, 9); bough('t2', [[11.2, -4.0, 33.6], [11.8, -4.0, 36.2], [11.6, -4.0, 40.0]], 1.15, 0.32, 7);
    bough('t3', [[10.0, -4.2, 32.4], [13.2, -4.4, 33.0], [16.6, -4.4, 34.6 + k]], 1.2, 0.32, 7); bough('t4', [[6.4, -4.8, 30.4], [10.0, -5.2, 29.8], [13.6, -5.2, 30.6 + k]], 1.2, 0.32, 7);
  }
}

/** One leaf: broad at a third of its length, drawn out to a point, its edges a little notched; lit on one side of the midrib. */
function leaf(S, name, { root, tip, W, bow = [0, 0, 0], face, skin, tone = 0, seg = 5, ao = 0.45 }) {
  S.sweep(name, {
    pts: [root, add(lerp3(root, tip, 0.33), mul(bow, 0.9)), add(lerp3(root, tip, 0.68), mul(bow, 0.8)), tip], seg, sides: 6, up: face, round: 0.3, caps: false, ao,
    width: (t) => W * (t < 0.36 ? mix(0.3, 1, ss(0, 0.36, t)) : (1 - ((t - 0.36) / 0.64) ** 1.55) * (1 + 0.09 * Math.sin(t * 34))) + 0.012, thick: (t) => 0.2 * W * (1 - 0.75 * t),
    paint: ({ t, side: x, top }) => ({ m: 'leaf', s: 0.3 + 0.4 * ss(0, 0.5, t) * (1 - 0.5 * Math.abs(x)) + (x > 0.1 ? 0.1 : x < -0.1 ? -0.1 : -0.02) - (Math.abs(x) > 0.9 ? 0.1 : 0) + 0.1 * t - (top < -0.2 ? 0.2 : 0) + tone }), skin,
  });
}

/** The thatch: a dark mass from the shoulders to the thighs, leaves lapping over it row by row. */
const capeW = (p) => { const x = clamp((22 - p[2]) / 4.6, 0, 3); const nm = ['chest', 'cape1', 'cape2', 'cape3']; const i = Math.min(2, Math.floor(x)); const f = ss(0, 1, x - i); return [[nm[i], 1 - f], [nm[i + 1], f]]; };
function thatch(S, t, jit) {
  const f = field([-13.6, -0.6, 6.4], [13.6, 11.2, 27], 0.36); f.add(ell([8.2, 5.4, 4.8], [0, 2.8, 20.4])); f.add(ell([11.4, 6.6, 8.6], [0, 2.4, 14.2]), 3);
  f.sub({ lo: f.lo, hi: f.hi, d: (x, y) => y - 0.6 - 0.02 * x * x }, 0.6); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => z - 8.2 }, 0.8);
  S.surface('thatch', f, { tris: 700, ao: 0.5, skin: capeW, paint: (p, n) => ({ m: 'leaf', s: 0.16 + 0.1 * n[2] + 0.05 * Math.sin(Math.atan2(p[0], p[1]) * 14 + p[2]) }) });
  const rows = [[8.6, 13, 112, 6.2, 2.0, 0.34], [11.0, 13, 110, 6.0, 2.0, 0.28], [13.4, 12, 106, 6.0, 1.95, 0.24], [15.8, 12, 104, 5.8, 1.9, 0.22], [18.2, 11, 100, 5.6, 1.85, 0.22], [20.6, 10, 96, 5.2, 1.8, 0.25]];
  rows.forEach(([z, n, a0, L, W, lift], r) => { for (let i = 0; i < n; i++) {
    const v = ((i + [0.1, 0.45, 0.0, 0.55, 0.2, 0.5][r]) / (n - 0.4)) * 2 - 1; const a = v * a0 * DEG + jit(0.09); if (r === 5 && Math.abs(v) < 0.2) continue;
    const root = snap(f, [Math.sin(a) * 12, 2.6 + Math.cos(a) * 7, z + jit(0.4)], 0.1); const g = f.grad(...root, 0.8); const d = unit(add(sub([Math.sin(a) * 0.3 + jit(0.12), 0, -1], mul(g, dot([Math.sin(a) * 0.3, 0, -1], g))), mul(g, lift))); const w = capeW(root);
    leaf(S, `thatch ${r}.${i}`, { root: sub(root, mul(d, 0.8)), tip: add(root, mul(d, L * (1 + jit(0.14)))), W: W * (1 + jit(0.14)), bow: mul(g, 0.8), face: across(g, d), tone: ((i * 5 + r * 3) % 7 < 3 ? 0.14 : -0.1) + jit(0.05), skin: () => w });
  } });
  // over the yoke, from the nape down to the stone
  for (const [r, [y, z, n, half, L, dy]] of [[7.4, 23.4, 9, 8.0, 5.4, 0.5], [5.4, 25.2, 8, 7.0, 5.0, 0.8], [2.6, 26.6, 7, 5.0, 5.2, 1.1]].entries()) for (let i = 0; i < n; i++) {
    const v = (i / (n - 1)) * 2 - 1; const x = v * half + jit(0.3); if (r === 0 && Math.abs(v) < 0.4) continue; const root = snap(f, [x, y - 0.04 * x * x, z], 0.4 + 0.4 * r); const d = unit([v * 0.55 + jit(0.1), dy, -0.85]); const mid = r === 1 ? ss(0.6, 0.2, Math.abs(v)) : 0;
    leaf(S, `nape ${r}.${i}`, { root: sub(root, mul(d, 0.6)), tip: add(root, mul(d, L * (1 + jit(0.12)) * (1 - 0.42 * mid))), W: 1.8 * (1 + jit(0.12)), bow: [0, 0.8, 0.4], face: across([v * 0.4, 1, 0.5], d), tone: ((i + r) % 3 ? 0 : 0.16) + jit(0.05), skin: (p, { t: u }) => { const k = 0.7 * ss(0.05, 0.6, u); return [['chest', 1 - k], ['manB', k]]; } });
  }
}

function mantle(S, t, jit) {
  // over the shoulders in three shaggy rows, open at the breast for the stone
  const rows = [[22.4, 15, 7.4, 1.8, 0.12], [24.4, 14, 6.8, 1.75, 0.3], [26.2, 12, 5.6, 1.6, 0.6]];
  rows.forEach(([z, n, L, W, lift], r) => { for (let i = 0; i < n; i++) {
    const a = mix(-1.1, Math.PI + 1.1, i / (n - 1)) + jit(0.07); const dx = Math.cos(a); const dy = Math.sin(a);   // from the left breast round the back to the right
    const q = snap(t, [dx * [8.6, 6.6, 5.0][r], [-0.4, -1.4, -2.2][r] + dy * [5.6, 4.8, 4.2][r], z], 0.2); const g = t.grad(...q, 0.8); const back = ss(0.55, 0.95, dy); if (r === 0 && back > 0.6) continue;
    const d = unit([dx * (0.62 + lift * 0.5) + jit(0.14), dy * (0.5 + lift * 0.4) - 0.1, -1 + 0.35 * lift]); const s = q[0] > 0 ? 'manL' : 'manR';
    leaf(S, `mantle ${r}.${i}`, { root: sub(q, mul(d, 0.5)), tip: add(q, mul(d, L * (1 + jit(0.16)) * (1 - 0.3 * back))), W: W * (1 + jit(0.12)), bow: add(mul(g, 0.9), [0, 0, 0.7]), face: across(add(g, [dx * 0.5, dy * 0.5, 0.3]), d), tone: ((i * 7 + r * 3) % 5 < 2 ? 0.2 : 0) + jit(0.05), seg: 6, skin: (p, { t: u }) => { const k = ss(0.05, 0.6, u) * 0.8; return [['chest', 1 - k], [s, k * (1 - back)], ['manB', k * back]]; } });
  } });
  // a ruff at the jaw, and the tuft between the antlers: bright leaves standing up in front, falling back behind
  for (const o of [1, -1]) for (const [i, [x, y, z, dx, dz, L]] of [[3.9, -4.6, 26.4, 0.95, -0.35, 5.0], [3.8, -5.2, 24.8, 0.75, -0.8, 5.8], [3.2, -5.8, 23.2, 0.5, -1, 5.6], [3.6, -3.2, 27.6, 1, 0.0, 4.8]].entries()) { const d = unit([o * dx, -0.05 + 0.02 * i, dz]); leaf(S, `ruff ${o}.${i}`, { root: [o * x, y, z], tip: add([o * x, y, z], mul(d, L)), W: 1.4, bow: [o * 0.4, -0.7, 0.3], face: across([o * 0.4, -1, 0.35], d), tone: (i % 2 ? 0.2 : 0.04) + jit(0.05), skin: (p, { t: u }) => { const k = 0.5 * ss(0.1, 0.7, u); return [['head', 1 - k], [o > 0 ? 'manL' : 'manR', k]]; } }); }
  for (const [i, [x, y, z, dx, dy, dz, L, W]] of [[0, -8.6, 28.6, 0, -0.35, 0.85, 3.6, 1.6], [1.0, -8.0, 28.4, 0.5, 0.2, 1, 5.4, 1.3], [-1.0, -8.0, 28.4, -0.4, 0.2, 1, 5.8, 1.3], [0.2, -7.2, 28.8, 0.1, 0.5, 1, 4.6, 1.3], [1.6, -6.2, 28.2, 0.8, 0.9, 0.5, 4.8, 1.3], [-1.6, -6.2, 28.2, -0.8, 0.9, 0.5, 4.8, 1.3], [0, -5.0, 28.6, 0, 1, 0.2, 5.0, 1.6], [1.6, -4.0, 27.6, 0.5, 1, -0.5, 5.8, 1.7], [-1.6, -4.0, 27.6, -0.5, 1, -0.5, 5.8, 1.7], [0, -3.2, 27.4, 0, 1, -0.8, 6.0, 1.7]].entries()) { const d = unit([dx, dy, dz]); leaf(S, `tuft ${i}`, { root: [x, y, z], tip: add([x, y, z], mul(d, L)), W, bow: [dx * 0.4, i > 6 ? 0.5 : -0.5, 0.45], face: across(i > 6 ? [dx, 0.6, 1] : [0, -1, 0.7], d), tone: i < 4 ? 0.24 : 0.04 + jit(0.08), skin: (p, { t: u }) => { const k = ss(0.05, 0.6, u); return [['head', 1 - k], ['tuft', k]]; } }); }
  // shoots on the forearms, the hips and under the stone
  const sprig = (name, f, at, dir, L, W, joints) => { const q = snap(f, at, 0); const w = joints ?? bodyW(q); const g = f.grad(...q, 0.8); const d = unit(dir); leaf(S, name, { root: q, tip: add(q, mul(d, L)), W, bow: mul(g, 0.7), face: across(g, d), tone: 0.14 + jit(0.08), skin: () => w }); };
  for (const o of [1, -1]) {
    sprig(`belly ${o}a`, t, [o * 1.6, -6.4, 13.0], [o * 0.35, -0.2, -1], 3.6, 1.2); sprig(`belly ${o}b`, t, [o * 0.4, -6.6, 13.2], [o * 0.1, -0.25, -1], 4.2, 1.3); sprig(`hip ${o}a`, t, [o * 5.4, -4.8, 12.6], [o * 0.1, -0.2, -1], 6.0, 1.4, [['body', 1]]); sprig(`hip ${o}b`, t, [o * 4.2, -5.4, 11.6], [o * 0.05, -0.2, -1], 4.8, 1.2, [['body', 1]]);
    const e = o > 0 ? J.elbow.L : J.elbow.R; sprig(`arm ${o}a`, t, add(e, [-o * 0.6, -3.4, 0.6]), [-o * 0.2, -0.5, -1], 4.0, 1.1); sprig(`arm ${o}b`, t, add(e, [o * 0.6, -3.4, 1.4]), [o * 0.3, -0.5, -1], 3.4, 1.0);
  }
}

/** The heart-stones: a glowing egg in a socket of bark, thorns about the one in its breast, a yoke of bark holding the one behind. */
function hearts(S, t) {
  const f = field([-3, -2, -4], [3, 2, 4], 0.2); f.add(ell([2.35, 1.35, 3.1], [0, 0, 0]));
  for (const [name, at, dir, joint] of [['heart', J.heart, -1, 'heart'], ['heart back', J.heartB, 1, 'heartB']]) {
    const c = dir < 0 ? snap(t, at, 0.3) : J.heartB; const n = unit([0, dir, dir < 0 ? 0.12 : 0.25]); const up = across([0, 0, 1], n); const x = cross(up, n); const place = placeAt(c, [x, mul(n, -1), up], dir < 0 ? 1 : 0.88); const skin = () => [[joint, 1]];
    S.surface(name, f, { tris: 460, place, ao: 0, colour: 1.6, skin, paint: (p) => { const r = Math.hypot(p[0] / 2.35, p[2] / 3.1); const hl = Math.hypot((p[0] + 0.55) / 0.7, (p[2] - 1.0) / 1.0); const low = Math.hypot(p[0] / 1.5, (p[2] + 0.9) / 1.3) < 1 && p[2] < -0.9 - 0.25 * Math.abs(p[0]); return { m: 'amber', s: hl < 1 ? 1 : low ? 0.12 : 0.9 - 0.5 * ss(0.3, 0.95, r), glow: low ? 0.1 : 0.42 - 0.22 * r }; } });
    const base = () => [['chest', 1]]; const k = dir < 0 ? 1 : 0.88; const pt = (a, r, h) => add(c, add(add(mul(x, Math.cos(a) * r * 0.8 * k), mul(up, Math.sin(a) * r * k)), mul(n, h)));
    const wood = ({ n: m, t: u, a }) => ({ m: 'bark', s: 0.5 + 0.24 * m[2] + 0.1 * Math.sin(u * 40 + a * 2) });
    S.sweep(`${name} socket`, { pts: Array.from({ length: 21 }, (_, i) => pt(Math.PI / 2 + (i / 20) * Math.PI * 2.004, 3.5, -0.1)), seg: 22, sides: 6, caps: false, up: n, width: () => 0.75, thick: 0.85, bump: (u, a) => 0.12 * Math.sin(u * 44 + a * 2), ao: 0.4, paint: wood, skin: base });
    if (dir < 0) for (const [i, [a, L, r]] of [[20, 3.2, 0.95], [-14, 3.6, 1.05], [-52, 3.4, 0.95], [160, 2.6, 0.85], [196, 2.8, 0.9], [-128, 2.8, 0.85]].entries()) { const q = pt(a * DEG, 3.7, 0); const d = unit(add(sub(pt(a * DEG, 5, 0), pt(a * DEG, 2, 0)), mul(n, 1.6))); S.sweep(`heart thorn ${i}`, { pts: [sub(q, mul(d, 0.6)), add(q, mul(d, L * 0.5)), add(add(q, mul(d, L)), [0, 0, 0.3])], seg: 4, sides: 6, up: across([0, 0, 1], d), caps: false, width: (u) => r * (1 - u) ** 0.8 + 0.02, ao: 0.3, paint: ({ t: u, n: m }) => ({ m: 'bone', s: 0.3 + 0.45 * ss(0, 0.45, u) + 0.2 * m[2] }), skin: base }); }
    else for (const o of [1, -1]) S.sweep(`yoke ${o}`, { pts: [pt(o > 0 ? -0.5 : Math.PI + 0.5, 3.4, -0.2), [o * 5.4, 7.8, 19.6], [o * 9.0, 5.4, 21.0], [o * 11.4, 2.4, 23.6]].map((p, i) => (i ? p : [Math.abs(p[0]) * o, p[1], p[2]])), seg: 12, sides: 8, up: [0, 1, 0.4], width: (u) => 1.5 - 0.3 * u, thick: 1.2, bump: (u, a) => 0.14 * Math.sin(u * 26 + a * 2), ao: 0.4, paint: wood, skin: base });
  }
}

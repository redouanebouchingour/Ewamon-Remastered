// Dondon: a chubby little thunder imp with a drum for a belly. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a round indigo head as wide as its body, two ribbed tan feelers ending in gold balls, pointed goblin ears, big
// scowling eyes (ink towards the nose, a bright cyan crescent outside), a cheeky flat smile with one fang; a pear of a body on
// stump legs with three round toes, short arms flexed, both fists up; a taiko drum strapped to the belly as big as itself: a gold
// skin with the three black commas of thunder, a cream rim with black studs, a red-brown barrel, held by a straw rope with a bow at the back; a
// small pointed tail off to its left, and little bolts crackling round it.
// The face changes by swapping parts on joints of their own (as elemutt does): eyes, shut and happy lines, the smile, the open mouth.
// Its evolutions: sculpt/thundrum.mjs, sculpt/raikoni.mjs.
import { DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, mesh, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  skin: [[0, '#15142e'], [0.2, '#2a2b5a'], [0.42, '#3f4594'], [0.62, '#525cb8'], [0.82, '#6c7ad4'], [1, '#a4b2f4']],
  gold: [[0, '#7a3606'], [0.35, '#d87e14'], [0.62, '#ffac20'], [0.84, '#ffc848'], [1, '#ffecaa']],
  tan: [[0, '#4a2410'], [0.35, '#945428'], [0.65, '#cf8a48'], [0.88, '#eeb478'], [1, '#ffdcae']],
  cream: [[0, '#6a5034'], [0.35, '#b89a70'], [0.65, '#ead2a4'], [0.88, '#fdf0cc'], [1, '#fffcec']],
  wood: [[0, '#28100c'], [0.35, '#5e281a'], [0.65, '#984628'], [1, '#d07a48']],
  ink: [[0, '#0b0a18'], [0.6, '#1c1b34'], [1, '#4a4a7a']],
  eye: [[0, '#0b0a18'], [0.3, '#1a5a80'], [0.55, '#2cb8dc'], [0.8, '#6cf0fc'], [1, '#dcffff']],
  white: [[0, '#a8a4c8'], [1, '#ffffff']],
  mouth: [[0, '#3a0c1c'], [0.5, '#a02a40'], [1, '#f08088']],
};
const pair = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const one = (j) => () => [[j, 1]];

// ---- the skeleton's numbers ------------------------------------------------------------------------------------------------

export const J = {
  body: [0, 0.6, 8.6], chest: [0, 0.6, 15.2], head: [0, 0.2, 20.6],
  hip: pair([4.0, 0.7, 7.4]), knee: pair([5.4, -0.7, 4.9]), ankle: pair([5.5, 0.5, 2.5]),
  shoulder: pair([6.2, 0.5, 17.6]), elbow: pair([10.8, 1.0, 14.4]), wrist: pair([12.7, -1.8, 16.6]),
  drum: [0, -7.0, 12.0], bow: [0, 7.6, 11.6],
};
export const HC = [0, -0.4, 27.8]; const HR = [8.4, 7.4, 7.5];
/** The skull's front at (x, z), pushed out by `k`. */
const faceAt = (x, z, k = 0) => { const q = Math.max(0.05, 1 - (x / HR[0]) ** 2 - ((z - HC[2]) / HR[2]) ** 2); const y = HC[1] - HR[1] * Math.sqrt(q); const n = unit([x / HR[0] ** 2, (y - HC[1]) / HR[1] ** 2, (z - HC[2]) / HR[2] ** 2]); return { p: add([x, y, z], mul(n, k)), n }; };
const EYE = [3.75, 26.9];
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const f = faceAt(o * EYE[0], EYE[1], -0.24); const y = mul(unit([f.n[0], f.n[1], f.n[2] * 0.4]), -1); const z = across([0, 0, 1], y); return [s, { at: f.p, axes: [cross(y, z), y, z], yaw: Math.atan2(-y[0], y[1]) / DEG, pitch: Math.asin(z[1]) / DEG }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at };
J.ear = pair([7.4, 0.4, 28.2]); J.mouth = [0, -7.2, 22.8];
/** The feelers: root, bend, ball. */
export const FEELER = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); return [s, [[3.7, -0.4, 33.6], [4.7, -0.6, 35.6], [5.9, -0.6, 37.4], [7.2, -0.4, 39.0]].map(([x, y, z]) => [o * x, y, z])]; }));
J.feel = Object.fromEntries(SIDES.map((s) => [s, [FEELER[s][0], lerp3(FEELER[s][1], FEELER[s][2], 0.5)]]));
export const TAIL = [[1.2, 6.4, 8.2], [4.6, 9.4, 6.4], [9.2, 9.6, 6.4], [12.6, 8.0, 8.4], [14.6, 6.8, 11.4]];
export const TAIL_JOINTS = 3;
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92));
/** The bolts that crackle round it: [centre, size, tilt]; each on a joint, shrunk away between crackles. */
export const BOLTS = [[[-15.2, -2, 27.6], 1.15, 18], [[15.8, -2, 25.4], 1.25, -24], [[11.6, -1, 35.6], 0.85, 28], [[-14.6, -3, 10.6], 0.85, -14]];

const BONES = [
  ['body', ell([7.8, 6.4, 5.6], [0, 0.6, 10.6])], ['chest', ell([6.4, 5.2, 4.2], [0, 0.6, 17.2])],
  ...SIDES.flatMap((s) => [[`leg${s}`, cone(J.hip[s], J.knee[s], 3.2, 3.0)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.9, 2.7)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -0.6]), add(J.ankle[s], [0, -2.6, -1.4]), 2.4, 2.0)], [`arm${s}`, cone(J.shoulder[s], J.elbow[s], 2.3, 2.1)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 2.1, 2.0)]]),
];
const bodyW = skinBy(BONES, 2.0);
const only = (re) => (p) => { const w = bodyW(p).filter(([j]) => re.test(j)); return w.length ? w : [['body', 1]]; };

/** Rubbery hide: light from above, the undersides in deep indigo. */
const hide = (p, n, { cav }) => ({ m: 'skin', s: 0.62 - 0.7 * cav + 0.17 * n[2] - 0.12 * ss(-0.1, -0.9, n[2]) });

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); arms(S); head(S); face(S); feelers(S); drum(S); rope(S); tail(S); bolts(S);
  return S.finish({ aoGain: 0.6, lift: 0.13, cull: 0.004 });
}

function body(S) {
  const f = field([-11, -8, -0.4], [11, 9, 23.4], 0.24);
  f.add(ell([7.7, 6.4, 6.2], [0, 0.6, 10.8])); f.add(ell([6.2, 5.2, 4.6], [0, 0.6, 17.4]), 3.2); f.add(cone([0, 0.4, 19], [0, 0, 22], 4.4, 4.2), 1.5);
  for (const s of SIDES) {
    const o = sideOf(s); const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; f.add(cone(h, k, 3.7, 3.3), 1.2); f.add(cone(k, add(a, [0, 0, -0.4]), 3.0, 2.8), 0.7); f.add(ell([2.9, 3.3, 1.9], add(a, [o * 0.2, -1.5, -0.9])), 0.8);
    for (const i of [-1, 0, 1]) f.add(ell([1.15, 1.5, 1.2], add(a, [o * 0.25 + i * 1.65, -4.2 + Math.abs(i) * 0.5, -1.35])), 0.22);
  }
  f.sub(rbox([14, 12, 3], [0, 0, -3], 0.05), 0.25);
  S.surface('body', f, { tris: 3200, crease: 1.2, ao: 0.42, skin: only(/^(body|chest|leg|shin|foot)/), paint: (p, n, q) => { const c = hide(p, n, q); return p[2] < 2.6 && p[1] < -3.4 && n[2] > 0.2 ? { ...c, s: c.s + 0.12 } : c; } });
}

function arms(S) {
  // a mitten of a fist: x to the thumb side, y along the forearm, z out of the back of the hand
  const fist = field([-3.2, -2.4, -3], [3.2, 4.8, 2.8], 0.16); fist.add(ell([1.9, 1.8, 1.55], [0, 1.2, 0])); fist.add(cone([0, -1.5, 0], [0, 0.6, 0], 1.4, 1.5), 0.7);
  for (let i = 0; i < 4; i++) { const x = 1.35 - i * 0.9; const y = 2.5 - Math.abs(i - 1.4) * 0.16; fist.add([cone([x, y - 0.6, 0.75], [x, y + 0.45, 0.1], 0.62, 0.74), cone([x, y + 0.45, 0.1], [x, y - 0.4, -1.2], 0.74, 0.62)], 0.12); }
  fist.add([cone([1.75, 0.5, -0.5], [1.75, 1.9, -1.4], 0.82, 0.76), cone([1.75, 1.9, -1.4], [0.5, 2.3, -1.85], 0.76, 0.6)], 0.18);
  for (const s of SIDES) {
    const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const o = sideOf(s);
    const f = field([Math.min(o * 2.5, o * 17), -6, 9.5], [Math.max(o * 2.5, o * 17), 5, 22], 0.22); f.add(ell([2.7, 2.7, 2.7], a)); f.add(cone(a, e, 2.5, 2.2), 0.6); f.add(ell([2.35, 2.4, 2.3], e), 0.5); f.add(cone(e, w, 2.2, 1.95), 0.6); f.add(ell([2.0, 1.9, 1.7], add(lerp3(a, e, 0.55), [0, 0, 1.0])), 0.5);
    S.surface(`arm ${s}`, f, { tris: 640, crease: 1.0, ao: 0.42, skin: only(new RegExp(`^(chest|arm${s}|fore${s})`)), paint: hide });
    const y = unit(add(unit(sub(w, e)), [0, 0, 0.35])); const z = across([o * 0.5, 0.9, 0.1], y); const x = mul(cross(y, z), o);   // the back of the hand looks away: its fingers curl towards you, as drawn
    S.surface(`fist ${s}`, fist, { tris: 900, place: placeAt(add(w, mul(y, 0.4)), [x, y, z], 1.32), crease: 0.6, ao: 0.45, error: 0.03, skin: (p) => { const h = ss(-1.2, 0.8, dot(sub(p, w), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.66 - 0.9 * cav + 0.2 * (ridge - 0.2) + 0.12 * n[2] }) });
  }
}

/** The head's field: a ball with full cheeks, the brow drawn down in a scowl. */
function headField() {
  const f = field([-9.6, -9, 19.2], [9.6, 8, 36.6], 0.22); f.add(ell(HR, HC)); f.add(ell([7.4, 6.4, 4.8], [0, -0.6, 25.0]), 1.6);
  f.add(both(cone([1.5, -7.1, 28.9], [5.6, -5.6, 31.0], 0.55, 0.45)), 1.2);
  return f;
}
function head(S) {
  const f = headField();
  S.surface('head', f, { tris: 3600, crease: 1.2, ao: 0.4, error: 0.03, whole: true, skin: one('head'), paint: (p, n, q) => { const c = hide(p, n, q); const sh = Math.hypot((p[0] - 2.4 - (p[2] - 33) * 0.6) / 2.2, (p[2] - 32.9) / 0.95); return p[1] < 0 ? { ...c, s: c.s + 0.3 * ss(1.0, 0.75, sh) } : c; } });
  for (const s of SIDES) {
    const o = sideOf(s); const X = (l) => l.map(([x, y, z]) => [o * x, y, z]);
    // a cupped leaf, full at the back, that stands up as much as out: a thin one pointing at the camera read as a card stuck to the head
    S.sweep(`ear ${s}`, { pts: X([[4.6, 0.3, 26.2], [7.6, 0.3, 27.7], [9.9, 0.4, 29.9], [11.3, 0.7, 32.4], [12.2, 1.4, 35.2]]), seg: 14, sides: 12, up: (t) => unit([o * mix(0.3, 0.55, t), -0.85, 0.1]), round: 0.8, whole: true, ao: 0.45, caps: false, width: (t) => spline1([1.6, 2.6, 2.5, 1.5, 0.04], t), thick: (t, sa) => spline1([1.7, 1.7, 1.35, 0.8, 0.04], t) * (sa > 0 ? 0.4 : 1), paint: ({ t, top, side: x }) => { const hollow = ss(0.25, 0.6, top) * ss(0.95, 0.7, Math.abs(x)) * ss(0.14, 0.28, t) * ss(0.97, 0.8, t); return { m: 'skin', s: 0.6 + 0.1 * t - 0.34 * hollow - 0.2 * ss(0.1, -0.5, top) }; }, skin: (p, { t }) => { const k = ss(0.25, 0.5, t); return [['head', 1 - k], [`ear${s}`, k]]; } });
  }
}

function face(S) {
  const look = !!process.env.LOOK;   // a still look shows the open eyes and the smile only
  const line = (name, joint, pts, w, m = 'ink') => S.sweep(name, { pts, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s: 0.2 }), skin: one(joint) });
  for (const s of SIDES) {
    const E = EYES[s]; const place = placeAt(E.at, E.axes); const o = sideOf(s);
    // one lens, painted: the ink rim with a heavy slanted lid, ink towards the nose, the cyan crescent round the outside, two glints
    const e = field([-2.7, -1.2, -2.8], [2.7, 1.2, 2.8], 0.095); e.add(ell([2.2, 0.62, 2.25], [0, 0, 0]));
    const lid = (x) => 1.35 + 0.5 * x;   // x runs outwards: the lid drops towards the nose
    e.and({ d: (x, y, z) => (z - lid(o * x)) * 0.9 }, 0.12);
    S.surface(`eye ${s}`, e, {
      tris: 900, place, ao: 0, occludes: false, colour: 3, error: 0.02, skin: one(`eye${s}`),
      paint: (p) => {
        const x = o * p[0]; const z = p[2]; if (Math.hypot(x / 2.2, z / 2.25) > 0.9 || z > lid(x) - 0.34) return { m: 'ink', s: 0.1 };
        if (Math.hypot((x + 0.35) / 0.42, (z - 0.42) / 0.46) < 1) return { m: 'white', s: 1, glow: 0.3 };
        const pupil = Math.hypot((x + 0.62) / 1.25, (z - 0.22) / 1.45); if (pupil < 1) return { m: 'ink', s: 0.15 };
        if (Math.hypot((x - 1.1) / 0.26, (z + 0.7) / 0.3) < 1) return { m: 'white', s: 1, glow: 0.2 };
        return { m: 'eye', s: 0.6 + 0.22 * ss(0.8, -1.4, z) + 0.1 * ss(0, 1.6, x), glow: 0.22 };
      },
    });
    const at = (x, z) => add(place.p([o * x, 0, z]), mul(E.axes[1], -0.32 + 0.055 * x * x));
    if (!look) line(`shut ${s}`, `shut${s}`, [[-1.8, -0.5], [-0.9, -0.95], [0, -0.95], [0.9, -0.6], [1.9, 0.1]].map(([x, z]) => at(x, z)), 0.34);
    if (!look) line(`happy ${s}`, `happy${s}`, [[-1.8, -0.9], [-0.95, 0.35], [0, 0.85], [0.95, 0.4], [1.8, -0.7]].map(([x, z]) => at(x, z - 0.1)), 0.38);
  }
  const f = headField(); const m = (x, z, k = 0.06) => snap(f, [x, -8.4, z], k);
  line('smile', 'smile', [m(-3.4, 23.5), m(-2.7, 22.6), m(-1.3, 22.25), m(0, 22.2), m(1.3, 22.25), m(2.7, 22.6), m(3.4, 23.5)], 0.24);
  S.sweep('fang', { pts: [m(2.05, 22.3), m(2.1, 22.8, 0.2), m(2.15, 23.35, 0.12)], seg: 3, sides: 6, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: (t) => 0.42 * (1 - t ** 1.5) + 0.03, paint: () => ({ m: 'white', s: 1 }), skin: one('smile') });
  // the open mouth: a wide D on the muzzle, a tongue in it, the fang and its twin; hidden until it shouts
  if (!look) {
    const c = m(0, 22.6, -0.05); const g = field([-3.2, -1.1, -2.9], [3.2, 1.1, 1.4], 0.11); g.add(ell([2.8, 0.7, 2.6], [0, 0, 0.1])); g.sub(rbox([4, 3, 2], [0, 0, 2.5], 0.1), 0.2);
    S.surface('mouth', g, { tris: 420, place: placeAt(c, [[1, 0, 0], [0, 1, -0.16], [0, 0.16, 1]]), ao: 0, occludes: false, colour: 2.4, skin: one('mouth'), paint: (p) => (Math.hypot(p[0] / 2.5, (p[2] - 0.1) / 2.3) > 1 || p[2] > 0.24 ? { m: 'ink', s: 0.1 } : Math.abs(Math.abs(p[0]) - 1.7) < 0.36 * ss(-0.75, -0.1, p[2]) && p[2] > -0.75 ? { m: 'white', s: 1 } : Math.hypot(p[0] / 1.5, (p[2] + 1.9) / 1.0) < 1 ? { m: 'mouth', s: 0.95 } : { m: 'mouth', s: 0.2 }) });
  }
}

function feelers(S) {
  for (const s of SIDES) {
    const P = FEELER[s]; const skin = (p, { t }) => { const a = ss(0, 0.2, t); const b = ss(0.45, 0.75, t); return [['head', 1 - a], [`feel${s}1`, a * (1 - b)], [`feel${s}2`, a * b]]; };
    S.sweep(`feeler ${s}`, { pts: P, seg: 20, sides: 9, up: [0, -1, 0], ao: 0.4, width: (t) => mix(1.35, 0.82, t) * (0.9 + 0.13 * Math.abs(Math.sin(t * Math.PI * 5))), paint: ({ t, n }) => ({ m: 'tan', s: 0.36 + 0.36 * Math.abs(Math.sin(t * Math.PI * 5)) + 0.16 * n[2] - 0.1 * n[0] }), skin });
    const c = P[3]; S.sweep(`ball ${s}`, { pts: [add(c, [0, 0, -1.55]), c, add(c, [0, 0, 1.55])], seg: 8, sides: 10, up: [0, -1, 0], caps: false, ao: 0.2, ease: (u) => (1 - Math.cos(Math.PI * u)) / 2, width: (t) => 1.55 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) + 0.02, paint: ({ n }) => ({ m: 'gold', s: 0.6 + 0.34 * Math.max(0, dot(n, unit([0.3, -0.6, 0.75]))), glow: 0.12 }), skin: one(`feel${s}2`) });
  }
}

/**
 * A taiko drum turned on a lathe about y, its skins and all: `c` its middle, `r` the radius of the rim, `D` half its depth. The front skin
 * carries the three commas of thunder: each a strip that starts as a fat round head and whips out into a tail.
 */
function taiko(S, name, { c, r, D, skin, sides = 28, studs = 16 }) {
  const ts = [0, 0.015, 0.05, 0.1, 0.13, 0.22, 0.26, 0.4, 0.5, 0.62, 0.76, 0.86, 0.94, 1]; const rs = [0.0005, 0.62, 0.83, 0.86, 0.97, 1, 1.01, 1.06, 1.07, 1.05, 1.0, 0.97, 0.84, 0.0005].map((x) => x * r);
  const rad = (t) => { for (let i = 1; i < ts.length; i++) if (t <= ts[i] + 1e-6) return mix(rs[i - 1], rs[i], (t - ts[i - 1]) / (ts[i] - ts[i - 1])); return rs.at(-1); };
  S.sweep(name, { pts: [add(c, [0, -D, 0]), add(c, [0, D, 0])], seg: ts.length - 1, sides, caps: false, up: [0, 0, 1], ease: (u) => ts[Math.round(u * (ts.length - 1))], width: rad, ao: 0.3, whole: true, skin, paint: ({ t, n }) => (t < 0.09 ? { m: 'gold', s: 0.74 + 0.08 * n[2], glow: 0.06 } : t < 0.24 ? { m: 'cream', s: 0.84 + 0.12 * n[2] } : { m: 'wood', s: 0.52 + 0.26 * n[2] + 0.06 * Math.sin(t * 40) }) });
  const y = (q) => c[1] - D * (1 - 0.07 * (q / (0.83 * r)) ** 2) - 0.12;
  for (let k = 0; k < 3; k++) {
    // a flat strip that lies on the skin and looks straight ahead, so no light catches its edge
    const P = [[0.4, -32], [0.4, 0], [0.45, 30], [0.57, 58], [0.7, 82], [0.76, 106]]; const N = 15; const v = []; const T = []; const head = 0.29 * r;
    const at = (t) => { const [q, g] = spline(P, t); const b = (90 + k * 120 + g) * DEG; return [q * r * Math.cos(b), q * r * Math.sin(b)]; };
    for (let i = 0; i <= N; i++) {
      const t = (i / N) ** 1.4; const p = at(t); const p1 = at(Math.min(1, t + 0.01)); const p0 = at(Math.max(0, t - 0.01)); const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); const w = t < 0.3 ? head * Math.sqrt(Math.max(0, 1 - ((0.3 - t) / 0.3) ** 2)) : head * (1 - (t - 0.3) / 0.7) ** 1.3;
      for (const j of [1, 0, -1]) { const x = p[0] - ((p1[1] - p0[1]) / l) * w * j; const z = p[1] + ((p1[0] - p0[0]) / l) * w * j; const q = [c[0] + x, y(Math.hypot(x, z)), c[2] + z]; v.push({ p: q, n: [0, -1, 0], m: 'ink', s: 0.25, ao: 0, skin: skin(q) }); }
      if (i < N) for (const j of [0, 1]) { const o = i * 3 + j; T.push(o, o + 1, o + 3, o + 1, o + 4, o + 3); }
    }
    if (dot(cross(sub(v[4].p, v[3].p), sub(v[6].p, v[3].p)), [0, -1, 0]) < 0) for (let i = 0; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
    mesh(S, `${name} comma ${k}`, v, T, { ghost: true });
  }
  for (let i = 0; i < studs; i++) { const a = (i / studs) * 2 * Math.PI; const d = [Math.cos(a), 0, Math.sin(a)]; const p = add(add(c, mul(d, 1.0 * r)), [0, -D * 0.62, 0]); S.sweep(`${name} stud ${i}`, { pts: [add(p, mul(d, -0.1)), add(p, mul(d, 0.14)), add(p, mul(d, 0.24))], seg: 2, sides: 5, up: [0, 1, 0], caps: false, ao: 0, width: (t) => 0.3 * (1 - t * t) + 0.01, paint: () => ({ m: 'ink', s: 0.35 }), skin }); }
}
function drum(S) { taiko(S, 'drum', { c: J.drum, r: 7.0, D: 2.5, skin: one('drum') }); }

/** Straw rope along `pts`: two strands twisted together. */
function twine(S, name, pts, w, skin, { seg = 40, turns = 14, up = [0, 0, 1] } = {}) {
  S.sweep(name, { pts, seg, sides: 7, caps: true, up, width: () => w, ao: 0.4, bump: (t, a) => 0.2 * Math.abs(Math.sin(a + t * turns * Math.PI)) - 0.08, paint: ({ t, a }) => ({ m: 'cream', s: 0.32 + 0.52 * Math.abs(Math.sin(a + t * turns * Math.PI)) }), skin });
}
function rope(S) {
  const f = field([-11, -8, 7], [11, 9, 16], 0.3); f.add(ell([7.7, 6.4, 6.2], [0, 0.6, 10.8])); f.add(ell([6.2, 5.2, 4.6], [0, 0.6, 17.4]), 3.2);
  const pts = Array.from({ length: 15 }, (_, i) => { const a = mix(-62, 242, i / 14) * DEG; return snap(f, [8 * Math.cos(a), 0.6 + 7 * Math.sin(a), 11.9 - 0.9 * Math.cos(a) * 0.4], 0.45); });
  twine(S, 'rope', pts, 0.82, one('body'), { seg: 44, turns: 22 });
  const b = J.bow; for (const k of [1, -1]) { twine(S, `loop ${k}`, [[0.2 * k, 7.6, 11.8], [1.8 * k, 8.3, 13.0], [3.3 * k, 8.2, 12.6], [2.6 * k, 8.3, 11.4], [0.4 * k, 7.9, 11.6]], 0.55, one('bow'), { seg: 12, turns: 5, up: [0, 1, 0] }); twine(S, `end ${k}`, [add(b, [0.3 * k, 0.2, -0.2]), add(b, [1.3 * k, 0.7, -1.6]), add(b, [(k > 0 ? 2.5 : 1.7) * k, 0.4, -3.9])], 0.58, one('bow'), { seg: 9, turns: 4, up: [0, 1, 0] }); }
  S.sweep('knot', { pts: [add(b, [-0.9, 0.4, 0]), add(b, [0, 0.7, 0.1]), add(b, [0.9, 0.4, 0])], seg: 4, sides: 8, up: [0, 0, 1], width: (t) => 0.7 + 0.4 * Math.sin(Math.PI * t), ao: 0.3, paint: ({ n }) => ({ m: 'cream', s: 0.7 + 0.2 * n[2] }), skin: one('bow') });
}

function tail(S) {
  S.sweep('tail', { pts: TAIL, seg: 18, sides: 9, up: [0, 0.4, 1], ao: 0.45, caps: false, width: (t) => spline1([2.1, 1.6, 1.15, 0.85, 0.03], t), paint: ({ n, t }) => ({ m: 'skin', s: 0.56 + 0.2 * n[2] + 0.12 * t }), skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t) });
}

function bolts(S) {
  BOLTS.forEach(([c, k, tilt], i) => {
    const t = tilt * DEG; const P = [[-1.0, 2.4], [0.3, 0.75], [-0.75, 0.25], [0.9, -2.5]].map(([x, z]) => add(c, [k * (x * Math.cos(t) - z * Math.sin(t)), 0, k * (x * Math.sin(t) + z * Math.cos(t))]));
    for (let j = 0; j < 3; j++) S.sweep(`bolt ${i}.${j}`, { pts: [P[j], P[j + 1]], seg: 1, sides: 4, up: [0, -1, 0], occludes: false, ao: 0, width: (q) => k * [mix(0.12, 0.5, q), 0.46, mix(0.5, 0.05, q)][j], thick: k * 0.28, paint: ({ top }) => ({ m: 'gold', s: 0.72 + 0.16 * top, glow: 0.4 }), skin: one(`bolt${i + 1}`) });
  });
}

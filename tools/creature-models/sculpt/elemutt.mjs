// Elemutt (mythical, the pup of the four elements): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a chubby cream puppy with a huge round head, floppy ears, enormous glossy eyes with a teal lower half, a tiny nose and
// a w of a smile; a grey arrow on the brow running back into a stripe over the head and down the spine, grey flicks over and
// under the eyes, grey swirls on the backs of its forearms; a bushy knot of grey curls in an ochre band, off to its left; brown
// boots of fur with ochre stones grown round the knees and cream claws; a short tail curling up on its left.
// The stance is the game's: facing -Y, feet apart, its arms out in the sprite's open-handed bender's pose.
//
// The face changes by swapping parts, each on its own joint: the eyes, their shut (∪) and happy (∩) lines, the smile and the open mouth.
import {
  DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { chainW } from './lib/parts.mjs';
import { SIDES, flameLock, sideOf, skinBy } from './sunjaw.mjs';

const RAMPS = {
  fur: [[0, '#7a3a20'], [0.25, '#bc6e42'], [0.48, '#e8a26c'], [0.7, '#f8b87e'], [0.88, '#ffca8e'], [1, '#ffe0b6']],
  pale: [[0, '#a87850'], [0.5, '#f0d4a8'], [1, '#fffaee']],
  mark: [[0, '#4c5660'], [0.5, '#8494a0'], [1, '#b8c6d0']],
  bun: [[0, '#2c1e18'], [0.28, '#58443a'], [0.52, '#8a7262'], [0.78, '#b89e88'], [1, '#dcc8b2']],
  boot: [[0, '#26120c'], [0.35, '#5a3220'], [0.65, '#8a5636'], [0.88, '#b47a50'], [1, '#d8a478']],
  rock: [[0, '#4a2408'], [0.3, '#8a5210'], [0.55, '#c07c1c'], [0.8, '#e8a83c'], [1, '#ffd684']],
  inner: [[0, '#6a2c24'], [0.6, '#b0685a'], [1, '#dc9c88']],
  ink: [[0, '#140a14'], [0.6, '#2a1822'], [1, '#6a4a5a']],
  eye: [[0, '#0c0e1c'], [0.35, '#1c2438'], [0.6, '#44686e'], [0.82, '#8cbab4'], [1, '#d2f0e6']],
  white: [[0, '#8a88c0'], [0.5, '#d6d6f2'], [1, '#ffffff']],
  mouth: [[0, '#4a1018'], [0.5, '#9a2c34'], [1, '#f08a84']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.5, R: 0.5 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.2, 9.4], chest: [0, 0.2, 14.6], head: [0, -0.2, 20.0],
  hip: legAt([3.1, 0.1, 9.0], 0), knee: legAt([5.5, -1.5, 6.2], 0.6), ankle: legAt([6.1, 0.4, 2.9], 1),
  shoulder: { L: [3.7, 0, 17.6], R: [-3.7, 0, 17.6] }, elbow: { L: [7.5, -0.9, 16.6], R: [-7.5, -0.9, 16.2] }, wrist: { L: [10.4, -2.3, 18.5], R: [-10.6, -2.6, 16.2] },
  bun: [0.9, 0.4, 32.8],
};
export const HC = [0, -0.6, 26.2]; const HR = [7.9, 7.0, 7.2];
/** The skull's front surface at (x, z), pushed out by `k`. */
const faceAt = (x, z, k = 0) => { const q = Math.max(0.05, 1 - (x / HR[0]) ** 2 - ((z - HC[2]) / HR[2]) ** 2); const y = HC[1] - HR[1] * Math.sqrt(q); const n = unit([x / HR[0] ** 2, (y - HC[1]) / HR[1] ** 2, (z - HC[2]) / HR[2] ** 2]); return { p: add([x, y, z], mul(n, k)), n }; };
const EYE = [3.75, 24.6];
/** The eyes' frames: x across, y into the head, z up along the skull. */
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const f = faceAt(o * EYE[0], EYE[1], -0.06); const y = mul(unit([f.n[0], f.n[1], f.n[2] * 0.35]), -1); const z = across([0, 0, 1], y); return [s, { at: f.p, axes: [cross(y, z), y, z], yaw: Math.atan2(-y[0], y[1]) / DEG, pitch: Math.asin(z[1]) / DEG }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at };
J.ear = { L: [5.6, 0.4, 31.2], R: [-5.6, 0.4, 31.2] };
J.mouth = [0, -7.7, 21.0];
export const TAIL = [[0.4, 3.6, 8.6], [4.0, 6.2, 7.6], [8.2, 6.2, 8.4], [11.2, 5.2, 11.6], [11.4, 5.0, 14.8]];
export const TAIL_JOINTS = 4;
const tailAt = (u) => spline(TAIL, u);
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92));

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([5.4, 4.7, 4.6], [0, 0.2, 11.0])], ['chest', ell([4.0, 3.6, 3.4], [0, 0.2, 17.0])],
  ...SIDES.flatMap((s) => [
    [`arm${s}`, cone(J.shoulder[s], J.elbow[s], 1.7, 1.6)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.6, 1.6)],
    [`leg${s}`, cone(J.hip[s], J.knee[s], 2.6, 2.2)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.2, 1.9)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -0.6]), add(J.ankle[s], [0, -2.6, -1.6]), 1.8, 1.6)],
  ]),
];
const bodyW = skinBy(BONES, 1.8);
const only = (re) => (p) => { const w = bodyW(p).filter(([j]) => re.test(j)); return w.length ? w : [['body', 1]]; };
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS);
  const R = rng(4040);
  body(S); legs(S, R); arms(S); head(S); face(S); ears(S); bun(S); tail(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

/** The stripe down the back: a slow S. */
const stripe = (p) => Math.abs(p[0] - 0.95 * Math.sin((p[2] - 11) * 0.7)) < 0.95 - 0.5 * ss(12.4, 10.6, p[2]);

function body(S) {
  const f = field([-10, -6.4, 4.6], [10, 6.4, 21.6], 0.2);
  f.add(ell([4.0, 3.6, 3.5], [0, 0.2, 17.2])); f.add(ell([5.5, 4.8, 5.0], [0, 0.2, 11.4]), 3.0);
  f.add(cone([0, 0.1, 18], [0, -0.1, 21], 3.0, 2.6), 1.2);
  for (const s of SIDES) { f.add(cone(J.shoulder[s], J.elbow[s], 1.75, 1.6), 1.1); f.add(cone(J.elbow[s], lerp3(J.elbow[s], J.wrist[s], 0.45), 1.6, 1.62), 0.5); f.add(cone(J.hip[s], lerp3(J.hip[s], J.knee[s], 0.7), 2.7, 2.35), 1.4); }
  for (const [x, z, L] of [[0, 16.2, 1.9], [1.2, 16.5, 1.5], [-1.2, 16.5, 1.5]]) f.add(cone([x, -2.9, z], [x * 1.1, -3.95, z - L], 0.7, 0.2), 0.5);   // the chest's little tuft
  S.surface('body', f, {
    tris: 3200, crease: 1.2, ao: 0.32, whole: true, colour: 1.4,
    paint: (p, n, { cav }) => {
      if (p[1] > 0 && Math.abs(p[0]) < 3 && p[2] > 10.4 && stripe(p)) return { m: 'mark', s: 0.62 - 0.5 * cav + 0.15 * n[2] };
      const belly = ss(1.05, 0.75, Math.hypot(p[0] / 4.4, (p[2] - 11.6) / 5.4)) * ss(0.1, -0.5, n[1]);
      return { m: 'fur', s: 0.86 + 0.1 * belly - 0.3 * cav - 0.2 * ss(0, -0.9, n[2]) - 0.1 * ss(0.2, 1, n[1])  };
    },
    skin: only(/^(body|chest|arm|fore|leg)/),
  });
}

function legs(S, R) {
  for (const s of SIDES) {
    const k = J.knee[s]; const a = J.ankle[s]; const o = sideOf(s); const t = o * 24 * DEG;
    const f = field([Math.min(o * 2.2, o * 11), -6.6, -0.6], [Math.max(o * 2.2, o * 11), 4.6, 9.4], 0.18);
    f.add(cone(add(k, [0, 0.2, 0.6]), a, 2.2, 1.95)); f.add(cone(a, add(a, [0, 0, -1.4]), 1.95, 2.0), 0.6);
    const dir = [Math.sin(t), -Math.cos(t), 0]; const sd = [Math.cos(t), Math.sin(t), 0];
    f.add(ell([2.15, 2.7, 1.55], add([a[0], a[1], 1.45], mul(dir, 1.6)), [sd, mul(dir, -1), [0, 0, 1]]), 0.8);
    const toe = (i) => add(add([a[0], a[1], 1.1], mul(dir, 3.6 - Math.abs(i) * 0.4)), mul(sd, i * 1.3));
    for (const i of [-1, 0, 1]) f.add(ell([0.85, 1.05, 0.95], toe(i), [sd, mul(dir, -1), [0, 0, 1]]), 0.2);
    f.sub(rbox([12, 9, 3], [0, 0, -3], 0.05), 0.3);
    S.surface(`boot ${s}`, f, {
      tris: 1150, crease: 0.9, ao: 0.5, skin: only(new RegExp(`^(leg|shin|foot)${s}`)),
      paint: (p, n, { cav }) => (p[2] < 3.0 && n[2] > 0.1 && dot(sub(p, a), dir) > 0.6 ? { m: 'rock', s: 0.55 - 0.7 * cav + 0.2 * n[2] } : { m: 'boot', s: 0.56 - 0.8 * cav + 0.16 * n[2] + 0.05 * Math.sin(p[2] * 5 + p[0] * 4) }),
    });
    const c = field([Math.min(o * 3, o * 12), -7.6, -0.3], [Math.max(o * 3, o * 12), -0.4, 2.4], 0.11);
    for (const i of [-1, 0, 1]) { const q = toe(i); c.add(cone(add(q, mul(dir, 0.62)), add(add(q, mul(dir, 1.65)), [0, 0, -0.75]), 0.44, 0.1)); }
    S.surface(`claws ${s}`, c, { tris: 150, ao: 0.2, skin: () => [[`foot${s}`, 1]], paint: () => ({ m: 'pale', s: 0.98 }) });
    // stones grown round the knee: faceted lumps, the big ones at the front
    const stones = [[-0.5, -1.35, 1.4, 1.9], [1.55, -0.7, 0.5, 1.95], [-0.5, -1.4, -0.9, 1.55], [1.5, 0.6, 2.2, 1.6], [1.7, 1.0, -0.9, 1.4]];
    stones.forEach(([x, y, z, r], i) => {
      const g = field([-2.6, -2.6, -2.6], [2.6, 2.6, 2.6], 0.22); const B = [unit([1, R() - 0.5, R() - 0.5])]; B[1] = across([R() - 0.5, 1, R() - 0.5], B[0]); B[2] = cross(B[0], B[1]);
      g.add(rbox([r * 0.86, r * 0.74, r * 0.8], [0, 0, 0], 0.45 * r, B)); g.and(ell([r * 1.12, r * 1.05, r * 1.1], [0, 0, 0]), 0.2);
      S.surface(`stone ${s}.${i}`, g, { tris: 150, place: placeAt(add(k, [o * x, y, z]), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0.6, crease: 0.5, skin: () => [[`leg${s}`, z > 0 ? 0.7 : 0.35], [`shin${s}`, z > 0 ? 0.3 : 0.65]], paint: (p, n, { ridge }) => ({ m: 'rock', s: 0.46 + 0.1 * Math.sin(i * 2.3) + 0.26 * n[2] - 0.14 * n[1] + 0.35 * (ridge - 0.3) }) });
    });
  }
}

function arms(S) {
  for (const s of SIDES) {
    const e = J.elbow[s]; const w = J.wrist[s]; const o = sideOf(s); const y = unit(sub(w, e)); const z = across([0, 1, 0.35], y); const x = cross(y, z);   // z the back of the hand: to the rear
    const g = placeAt(w, [x, y, z]);
    const f = field([-3.2, -3.6, -2.9], [3.2, 4.4, 2.6], 0.16);
    f.add(cone([0, -2.6, 0], [0, 0.2, 0], 1.6, 1.62)); f.add(ell([1.95, 1.9, 1.55], [0, 1.1, 0]), 0.7);
    const up = dot(x, [0, 0, 1]) > 0 ? 1 : -1;
    for (const i of [-1, 0, 1]) f.add(ell([0.82, 1.05, 0.95], [i * 1.12, 2.5 - Math.abs(i) * 0.35, -0.1]), 0.14);
    f.add(ell([0.72, 1.0, 0.8], [up * 1.75, 0.9, -0.5], [unit([1, up * 0.4, 0]), unit([-up * 0.4, 1, 0]), [0, 0, 1]]), 0.3);
    S.surface(`paw ${s}`, f, {
      tris: 900, place: g, crease: 0.8, ao: 0.4, colour: 1.5, whole: true, skin: (p) => { const h = ss(-1.4, 0.6, dot(sub(p, w), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; },
      paint: (p, n, { cav }) => {
        // pads on the palm, grey swirls on the back of the forearm
        if (n[2] < -0.35 && (Math.hypot(p[0] / 1.0, (p[1] - 0.8) / 0.8) < 1 || [-1, 0, 1].some((i) => Math.hypot(p[0] - i * 1.12, p[1] - 2.55 + Math.abs(i) * 0.3) < 0.46))) return { m: 'inner', s: 0.72 - 0.4 * cav };
        if (n[2] > 0.1 && p[1] < 0.9) { const v = p[1] + 0.95 * Math.sin(p[0] * 1.9 + 0.6); if (Math.abs(v + 1.7) < 0.36 || Math.abs(v + 0.35) < 0.36) return { m: 'mark', s: 0.66 }; }
        return { m: 'fur', s: 0.88 - 0.75 * cav + 0.08 * n[2] };
      },
    });
  }
}

/** The grey on the brow, in the face's own x and z: the arrow, and the flicks round the eyes. */
function brow(x, z) {
  const ax = Math.abs(x);
  if (z > 29.9 && ax < 1.15 + 0.12 * (z - 30)) return true;
  if (z <= 29.9 && z > 26.9 && ax < 0.06 + 2.75 * ((z - 26.9) / 3.0)) return true;
  if (Math.abs(z - (28.5 + (ax - 4.0) * 0.32)) < 0.36 + 0.1 * (4.6 - ax) && ax > 3.0 && ax < 5.0) return true;     // over the eyes
  if (ax > 2.35 && ax < 3.6 && Math.abs(z - (31.6 - (ax - 2.35) * 0.55)) < 0.3) return true;
  return (Math.hypot((ax - 5.75) / 0.42, (z - 21.7) / 0.6) < 1) || (Math.hypot((ax - 6.35) / 0.32, (z - 22.8) / 0.45) < 1);
}

function head(S) {
  const f = field([-9, -9.4, 17.6], [9, 7.4, 34.4], 0.2);
  f.add(ell(HR, HC)); f.add(ell([7.0, 6.3, 4.9], [0, -0.7, 23.4]), 1.5);          // full cheeks
  f.add(ell([2.7, 1.7, 1.75], [0, -6.5, 22.0]), 1.3);                             // the short muzzle
  f.add(both(ell([1.25, 0.9, 1.0], [0.85, -7.35, 21.45])), 0.4);
  S.surface('head', f, {
    tris: 4600, crease: 1.1, ao: 0.4, colour: 2.4, error: 0.03, whole: true, skin: headW,
    paint: (p, n, { cav }) => {
      if (p[1] < -1.5 && brow(p[0], p[2])) return { m: 'mark', s: 0.7 };
      if (p[1] >= -1.6 && p[2] > 19.5 && Math.abs(p[0]) < 1.1 - 0.15 * ss(24, 20, p[2])) return { m: 'mark', s: 0.62 };
      const muz = Math.hypot(p[0] / 1.5, (p[2] - 23.35) / 0.62); if (muz < 1 && p[1] < -6) return { m: 'pale', s: 0.95 };
      const blush = Math.hypot((Math.abs(p[0]) - 5.3) / 1.6, (p[2] - 21.6) / 1.1);
      return { m: 'fur', s: 0.9 - 0.7 * cav - 0.13 * ss(1, 0.4, blush) * ss(0, -3, p[1]) - 0.22 * ss(-0.2, -0.9, n[2]) - 0.1 * ss(0.3, 1, n[1]) + 0.06 * ss(0.4, 1, n[2]) };
    },
  });
}

function face(S) {
  const look = !!process.env.LOOK;   // a still look shows the open eyes and the smile only
  const line = (name, joint, pts, w, m = 'ink') => S.sweep(name, { pts, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s: 0.3 }), skin: () => [[joint, 1]] });
  for (const s of SIDES) {
    const E = EYES[s]; const place = placeAt(E.at, E.axes); const o = sideOf(s);
    // one lens, everything on it painted: the dark rim (heavier along the top lid), the white, the big iris and its glints
    const e = field([-2.5, -1.2, -2.8], [2.5, 1.2, 2.8], 0.1); e.add(ell([1.92, 0.62, 2.22], [0, 0, 0]));
    S.surface(`eye ${s}`, e, {
      tris: 900, place, ao: 0, occludes: false, colour: 3, error: 0.02, skin: () => [[`eye${s}`, 1]],
      paint: (p) => {
        const r = Math.hypot(p[0] / 1.92, p[2] / 2.22); const lid = Math.hypot(p[0] / 1.75, (p[2] + 0.34) / 2.1);
        if (r > 0.93 || (lid > 0.9 && p[2] > 0.2)) return { m: 'ink', s: 0.15 };
        const ix = p[0] + o * 0.14; const iz = p[2] + 0.12; const i = Math.hypot(ix / 1.32, iz / 1.68);   // the iris, a little inwards
        if (Math.hypot((ix + 0.5) / 0.44, (iz - 0.62) / 0.56) < 1) return { m: 'white', s: 1, glow: 0.35 };
        if (Math.hypot((ix - 0.62) / 0.22, (iz + 0.62) / 0.28) < 1) return { m: 'white', s: 1, glow: 0.2 };
        if (i < 1) return { m: 'eye', s: i > 0.88 ? 0.05 : Math.hypot(ix / 0.62, (iz + 0.05) / 0.8) < 1 ? 0.03 : mix(0.3, 0.86, ss(0.5, -1.4, iz)), glow: 0.12 * ss(0, -1.2, iz) };
        return { m: 'white', s: 0.98 - 0.6 * ss(0.6, 1.6, p[2]) };
      },
    });
    const at = (x, z) => add(place.p([x, 0, z]), mul(E.axes[1], -0.3 + 0.13 * x * x * 0.4));
    if (!look) line(`shut ${s}`, `shut${s}`, [[-1.7, 0.25], [-0.9, -0.55], [0, -0.8], [0.9, -0.55], [1.7, 0.25]].map(([x, z]) => at(x, z - 0.4)), 0.3);
    if (!look) line(`happy ${s}`, `happy${s}`, [[-1.7, -0.7], [-0.95, 0.45], [0, 0.95], [0.95, 0.45], [1.7, -0.7]].map(([x, z]) => at(x, z - 0.2)), 0.34);
  }
  const n = field([-1.6, -9.6, 21.6], [1.6, -7, 24], 0.1); n.add(ell([0.98, 0.6, 0.5], [0, -8.2, 22.95])); n.add(ell([0.45, 0.5, 0.42], [0, -8.15, 22.45]), 0.4);
  S.surface('nose', n, { tris: 220, ao: 0, skin: headW, paint: (p) => ({ m: 'ink', s: Math.hypot(p[0] + 0.3, (p[2] - 23.2) * 1.8) < 0.26 ? 1 : 0.35 }) });
  const m = (x, z) => [x, -8.18 + 0.13 * x * x, z];
  line('smile', 'smile', [m(-1.7, 21.55), m(-1.2, 21.0), m(-0.6, 20.9), m(0, 21.45), m(0.6, 20.9), m(1.2, 21.0), m(1.7, 21.55)], 0.17);
  // the open mouth: a rounded D pressed on the muzzle, a tongue in it; hidden until it cheers or yelps
  const o = field([-1.8, -8.9, 18.8], [1.8, -6.6, 22], 0.1); o.add(ell([1.25, 0.5, 1.15], [0, -7.85, 20.6])); o.sub(rbox([3, 2, 1], [0, -8, 22.2], 0.1), 0.15);
  if (!look) S.surface('mouth', o, { tris: 300, ao: 0, occludes: false, colour: 2, skin: () => [['mouth', 1]], paint: (p) => (Math.hypot(p[0] / 1.05, (p[2] - 20.55) / 0.95) > 1 || p[2] > 21.05 ? { m: 'ink', s: 0.2 } : Math.hypot(p[0] / 0.75, (p[2] - 19.85) / 0.55) < 1 ? { m: 'mouth', s: 0.95 } : { m: 'mouth', s: 0.3 }) });
}

function ears(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]];
    S.sweep(`ear ${s}`, {
      pts: [[4.4, 0.6, 31.0], [6.8, 0.2, 32.6], [9.2, -0.2, 31.4], [10.6, -0.8, 28.6], [10.6, -1.2, 25.6]].map(X), seg: 16, sides: 12, up: (t) => unit([o * mix(0.1, 0.75, t), mix(-0.35, -0.75, t), mix(1, 0.25, t)]), round: 0.75, whole: true, ao: 0.5,
      width: (t) => spline1([1.7, 2.5, 3.0, 2.9, 1.5], t), thick: (t) => spline1([1.0, 0.95, 0.8, 0.68, 0.25], t),
      paint: ({ t, top, side }) => (top < -0.35 && Math.abs(side) < 0.82 && t > 0.3 && t < 0.93 ? { m: 'inner', s: 0.75 - 0.3 * Math.abs(side) } : { m: 'fur', s: 0.88 - 0.16 * ss(0.5, 1, t) - 0.1 * Math.abs(side) ** 3 - 0.14 * ss(0.15, 0, t) }),
      skin: (p, { t }) => { const a = ss(0.06, 0.3, t); const b = ss(0.4, 0.8, t); return [['head', 1 - a], [`ear${s}a`, a * (1 - b)], [`ear${s}b`, a * b]]; },
    });
  }
}

function bun(S) {
  // a bushy knot of chunky curls: commas of hair laid over each other from the band up, their tips breaking out of the outline
  const C = [1.2, 0.7, 36.2]; const at = (az, el, r) => add(C, [1.24 * r * Math.sin(az * DEG) * Math.cos(el * DEG), -r * Math.cos(az * DEG) * Math.cos(el * DEG), 0.92 * r * Math.sin(el * DEG)]);   // az 0 ahead, 90 to its left
  // [from az, to az, from el, to el, thickness, how far the tip stands out, how fine it is]
  const curls = [[-20, -104, -36, 44, 1.5, 2.1, 0.88], [-64, 18, -28, 62, 1.4, 1.7, 0.82], [-6, 78, -34, 38, 1.5, 1.8, 0.84], [44, 128, -40, -12, 1.65, 1.5, 0.78], [30, 122, 12, 52, 1.35, 2.2, 0.88], [104, 186, -34, 42, 1.5, 1.5, 0.8], [172, 266, -34, 22, 1.5, 1.6, 0.8], [236, 316, -18, 58, 1.4, 1.8, 0.84], [-84, 60, 48, 76, 1.35, 2.1, 0.86], [136, 262, 46, 74, 1.3, 1.9, 0.86]]
    .map(([a0, a1, e0, e1, r, out, fine]) => Array.from({ length: 11 }, (_, k) => { const t = k / 10; return { p: at(mix(a0, a1, t), mix(e0, e1, Math.sin((t * Math.PI) / 2)), 2.75 + out * ss(0.5, 1, t) ** 1.2 + 0.35 * Math.sin(Math.PI * t)), r: r * (0.75 + 0.25 * ss(0, 0.3, t)) * (1 - fine * ss(0.45, 1, t)) }; }));
  // what is left of the coil: one curl wound in on itself low on the back, off to its right
  const n = unit(sub(at(206, 4, 1), C)); const u = across([0, 0, 1], n); const v = cross(u, n); const c0 = at(206, 4, 3.45);
  curls.push(Array.from({ length: 19 }, (_, k) => { const t = k / 18; const a = 2.2 + t * 8.2; const r = mix(2.0, 0.25, t ** 0.8); return { p: add(c0, add(add(mul(u, Math.sin(a) * r), mul(v, Math.cos(a) * r)), mul(n, 0.45 + 0.7 * t))), r: mix(0.62, 0.36, t) }; }));
  const f = field([-6.6, -6.2, 31.2], [8.8, 7.8, 43], 0.18); f.add(ell([3.3, 3.0, 3.0], C)); f.add(ell([2.5, 2.4, 1.6], [0.95, 0.5, 33.9]), 0.8);
  for (const q of curls) { const g = field(f.lo, f.hi, f.h); for (let k = 0; k + 1 < q.length; k++) g.add(cone(q[k].p, q[k + 1].p, q[k].r, q[k + 1].r), 0.3); for (let o = 0; o < f.v.length; o++) { const a = f.v[o]; const b = g.v[o]; const h = Math.max(0.22 - Math.abs(a - b), 0) / 0.22; f.v[o] = Math.min(a, b) - h * h * 0.055; } }
  // which curl a point lies on, how far along it, and the comb of strands running down it: 1 on a strand, 0 in the groove beside it
  const axis = curls.map((q) => q.map((w, k) => { const tan = unit(sub(q[Math.min(q.length - 1, k + 1)].p, q[Math.max(0, k - 1)].p)); const out = across(sub(w.p, C), tan); return { ...w, out, side: cross(tan, out) }; }));
  const on = (p) => { let m = 1e9; let c = [0, 0, 0.5]; axis.forEach((q, i) => { for (let k = 0; k < q.length; k++) { const w = q[k]; const d = [p[0] - w.p[0], p[1] - w.p[1], p[2] - w.p[2]]; const l = Math.hypot(...d) - w.r; if (l < m) { m = l; c = [i, k / (q.length - 1), Math.abs(Math.sin(2.6 * Math.atan2(dot(d, w.side), dot(d, w.out)) + i))]; } } }); return c; };
  f.warp(f.lo, f.hi, (x, y, z, d) => (Math.abs(d) < 0.6 ? 0.3 * on([x, y, z])[2] ** 0.6 - 0.18 : 0));
  S.surface('bun', f, { tris: 3600, crease: 0.45, ao: 0.6, colour: 1.0, whole: true, skin: () => [['bun', 1]], paint: (p, m, { cav, ridge }) => { const [i, t, c] = on(p); return { m: 'bun', s: 0.27 + 0.08 * Math.sin(i * 2.4) + 0.38 * c - 0.7 * cav + 0.3 * (ridge - 0.25) + 0.16 * m[2] + 0.06 * t }; } });
  // loose ends: a few short locks escaping between the curls and out from under the band
  for (const [i, [az, el, L, dx, dz]] of [[-92, 60, 2.1, -0.6, 0.9], [92, 6, 1.9, 1, 0.1], [200, 60, 2.0, -0.4, 0.8]].entries()) { const root = at(az, el, 3.2); const out = unit(sub(root, C)); const d = unit(add(out, [dx * 0.7, 0, dz * 0.7])); flameLock(S, `loose ${i}`, { root, dir: d, end: unit(add(d, [dx * 0.5, 0, 0.2])), out: across([0, -1, 0.2], d), hook: [dx * 0.5, 0, -0.35], L, W: 0.62, T: 0.7, seg: 5, m: 'bun', base: 0.45, tone: -0.12, streak: 0.24, depth: 0.5, skin: () => [['bun', 1]] }); }
  const ring = Array.from({ length: 13 }, (_, k) => { const a = Math.PI / 2 + (k / 12) * Math.PI * 2.06; return [0.9 + 2.75 * Math.cos(a), 0.5 + 2.6 * Math.sin(a), 33.1 - 0.12 * Math.cos(a)]; });
  S.sweep('band', { pts: ring, seg: 24, sides: 7, caps: false, up: [0, 0, 1], width: () => 0.62, paint: ({ a, t }) => ({ m: 'rock', s: 0.5 + 0.22 * Math.sin(a) + 0.08 * Math.sin(t * 60) }), skin: () => [['head', 0.6], ['bun', 0.4]] });
}

function tail(S) {
  S.sweep('tail', {
    pts: TAIL, seg: 20, sides: 11, up: [0, 0.3, 1], width: (t) => spline1([1.5, 1.85, 1.95, 1.5, 0.12], t), ao: 0.5,
    paint: ({ n }) => ({ m: 'fur', s: 0.82 + 0.16 * n[2] - 0.2 * ss(0.1, -0.8, n[2]) }), skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t),
  });
}

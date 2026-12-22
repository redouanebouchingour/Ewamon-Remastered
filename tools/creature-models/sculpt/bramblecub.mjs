// Bramblecub (Grass, the first of the thorn bears): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a round, mossy bear cub, nearly all head; fur in two greens with a sunlit yellow-green crown; ears like broad leaves with
// a brown hollow; a little crown of antler twigs; dark slanted eye patches with a glint and a warm brown lower half; a ragged cream mask, a
// brown wedge of a nose and a smirk; a cream belly and cream hind paws, brown knuckles on green forepaws, one of them raised to swat. The back
// shows a brown yoke under the head, a cream rump, and a vine for a tail, wound in brown and green, that ends in a leaf.
// The stance is the game's: facing -Y, planted on two short legs, one paw up.
//
// The face changes by swapping parts, each on its own joint: the eyes, their shut and happy lines, the smirk and the open mouth.
// The fur's points are flat locks grown out of the same field as the skin (`tuft`), so they flow from it and cost almost nothing.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, chainW, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  fur: [[0, '#0b2810'], [0.2, '#1c4c16'], [0.4, '#37761a'], [0.58, '#5f9e1c'], [0.76, '#8cbe20'], [0.9, '#b2d42a'], [1, '#d6ea54']],
  cream: [[0, '#6e4c2a'], [0.32, '#c2924c'], [0.62, '#f0c87e'], [0.86, '#ffe3a0'], [1, '#fff0c4']],
  wood: [[0, '#26130a'], [0.3, '#54331c'], [0.55, '#7e5230'], [0.78, '#a87646'], [1, '#d2a06c']],
  mask: [[0, '#0d1509'], [0.3, '#26321a'], [0.6, '#4c5828'], [1, '#86904a']],
  ink: [[0, '#070d08'], [0.6, '#16261a'], [1, '#48604a']],
  eye: [[0, '#0a0706'], [0.4, '#2a1810'], [0.7, '#84502c'], [1, '#d89a5a']],
  white: [[0, '#8a88c0'], [0.5, '#d6d6f2'], [1, '#ffffff']],
  mouth: [[0, '#4a1018'], [0.5, '#9a2c34'], [1, '#f08a84']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.5, R: 0.5 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.6, 7.6], chest: [0, 0.4, 11.6], head: [0, -0.4, 15.4],
  hip: legAt([4.4, 0.6, 7.0], 0), knee: legAt([6.7, -1.8, 5.2], 0.6), ankle: legAt([6.9, 0.4, 2.4], 1),
  shoulder: { L: [6.0, -0.8, 13.2], R: [-6.0, -0.8, 13.2] }, elbow: { L: [9.6, -2.8, 10.8], R: [-9.9, -2.6, 11.4] }, wrist: { L: [9.4, -6.2, 9.2], R: [-11.2, -6.0, 13.2] },
  twigs: [0, -1.4, 31.2],
};
export const HC = [0, -2.2, 22.6]; const HR = [10.4, 8.6, 8.8];
/** The skull's front surface at (x, z), pushed out by `k`. */
const faceAt = (x, z, k = 0) => { const q = Math.max(0.05, 1 - (x / HR[0]) ** 2 - ((z - HC[2]) / HR[2]) ** 2); const y = HC[1] - HR[1] * Math.sqrt(q); const n = unit([x / HR[0] ** 2, (y - HC[1]) / HR[1] ** 2, (z - HC[2]) / HR[2] ** 2]); return { p: add([x, y, z], mul(n, k)), n }; };
const EYE = [4.6, 21.7]; const TILT = 20 * DEG;
/** The eyes' frames: x across, y into the head, z up along the skull, tipped so the outer corner is the higher one. */
export const EYES = Object.fromEntries(SIDES.map((s) => {
  const o = sideOf(s); const f = faceAt(o * EYE[0], EYE[1], -0.1); const y = mul(unit([f.n[0], f.n[1], f.n[2] * 0.4]), -1); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0);
  const c = Math.cos(o * TILT); const q = Math.sin(o * TILT); return [s, { at: f.p, axes: [add(mul(x0, c), mul(z0, q)), y, add(mul(z0, c), mul(x0, -q))] }];
}));
J.eye = { L: EYES.L.at, R: EYES.R.at };
J.ear = { L: [7.6, -0.6, 28.0], R: [-7.6, -0.6, 28.0] };
J.mouth = [0, -10.4, 17.4];
export const TAIL = [[0.4, 4.2, 7.6], [4.6, 9.8, 6.0], [10.4, 10.6, 7.6], [13.6, 9.8, 12.0], [12.6, 9.2, 16.8], [13.4, 8.6, 21.4], [16.6, 8.0, 23.4], [18.8, 7.8, 21.6]];
export const TAIL_JOINTS = 4;
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92));

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([7.4, 6.4, 5.4], [0, 0.6, 7.6])], ['chest', ell([6.2, 5.2, 4.0], [0, 0.2, 13.2])],
  ...SIDES.flatMap((s) => [
    [`arm${s}`, cone(add(J.shoulder[s], [sideOf(s) * 1.0, 0, 0]), J.elbow[s], 2.6, 2.5)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 2.5, 2.4)],
    [`leg${s}`, cone(J.hip[s], J.knee[s], 3.1, 2.9)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.7, 2.3)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -0.6]), add(J.ankle[s], [0, -3, -1.0]), 2.0, 1.9)],
  ]),
];
const bodyW = skinBy(BONES, 1.9);
/** The body's weights for the joints a part may follow, made whole again: a sliver left alone would count as no weight at all. */
const only = (re) => (p) => { const w = bodyW(p).filter(([j]) => re.test(j)); const sum = w.reduce((a, x) => a + x[1], 0); return sum > 1e-6 ? w.map(([j, k]) => [j, k / sum]) : [['body', 1]]; };
const headW = () => [['head', 1]];
/** A ragged edge: the zigzag of fur tips along a, in [0, 1]. */
const tips = (a, f = 1) => { const q = a * f; const r = q - Math.floor(q); return (1 - Math.abs(2 * r - 1)) * (0.65 + 0.35 * Math.sin(Math.floor(q) * 12.9)); };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);   // the kit's raw meshes look their ramps up by name
  body(S); feet(S); paws(S); face(S, head(S)); ears(S); crown(S); tail(S);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.003 });
}

function body(S) {
  const f = field([-13.4, -9.4, 1.0], [13.4, 8.6, 18.6], 0.22);
  f.add(ell([7.4, 6.4, 6.0], [0, 0.6, 8.0])); f.add(ell([6.4, 5.4, 4.4], [0, 0.2, 13.0]), 2.4);
  for (const s of SIDES) {
    f.add(cone(J.hip[s], J.knee[s], 3.3, 3.0), 1.2); f.add(cone(J.knee[s], add(J.ankle[s], [0, 0, 0.4]), 2.8, 2.2), 0.8);
    f.add(ell([2.9, 2.9, 2.9], add(J.shoulder[s], [sideOf(s) * 0.4, 0, 0])), 1.2); f.add(cone(J.shoulder[s], J.elbow[s], 2.7, 2.5), 0.8); f.add(cone(J.elbow[s], lerp3(J.elbow[s], J.wrist[s], 0.55), 2.5, 2.35), 0.5);
  }
  for (const t of BODY_TUFTS) f.add(tuft(...t), 0.6);
  S.surface('body', f, {
    tris: 4200, crease: 1.3, ao: 0.45, whole: true, colour: 1.5, skin: only(/^(body|chest|arm|fore|leg|shin)/),
    paint: (p, n, { cav, ridge }) => {
      const [x, y, z] = p; const a = Math.atan2(x, -y); const trunk = Math.abs(x) < 7.2;
      if (Math.abs(x) < 6 && y < 0.6 && Math.hypot(x / 5.0, (Math.max(z, 5) - 7.6) / 5.4) < 1 - 0.14 * tips(a, 7) - 0.3 * ss(-2, 0.6, y)) return { m: 'cream', s: 0.86 - 0.7 * cav + 0.08 * n[2] };
      if (trunk && y > 1.6 && z > 11.6 - 1.5 * tips(x, 0.55)) return { m: 'wood', s: 0.6 - 0.6 * cav + 0.1 * Math.sin(x * 3 + z) - 0.2 * ss(14, 16.5, z) };
      if (trunk && y > 2.2 && Math.abs(x) < 6.6 && z > 4.4 + 0.8 * tips(x, 0.7)) return { m: 'cream', s: 0.84 - 0.6 * cav - 0.16 * ss(7, 4.5, z) };
      const sun = ss(0.2, -0.2, Math.hypot((Math.abs(x) - 10.2) / 2.6, (y + 3.2) / 3.6, (z - 12.6) / 2.6) - 1 + 0.4 * tips(z + y, 0.6)) + ss(0.2, -0.2, Math.hypot((Math.abs(x) - 9.0) / 2.4, (y + 1.6) / 2.6, (z - 7.4) / 1.8) - 1 + 0.4 * tips(y - z, 0.7));
      return { m: 'fur', s: 0.5 + 0.24 * sun - 0.62 * cav + 0.2 * n[2] + 0.1 * ridge - 0.1 * ss(0.2, 1, n[1]) + 0.04 * Math.sin(x * 1.7 + z * 2.3) };
    },
  });
  return f;
}

/** Cream hind paws with three round toes. */
function feet(S) {
  const f = field([-4, -7.4, -0.6], [4, 3.8, 5.2], 0.18);
  f.add(cone([0, 0.2, 3.2], [0, 0, 1.8], 2.2, 2.3)); f.add(ell([3.0, 3.5, 2.0], [0, -1.7, 1.7]), 0.9);
  for (const i of [-1, 0, 1]) f.add(ell([1.15, 1.35, 1.35], [i * 1.7, -4.5 + Math.abs(i) * 0.45, 1.4]), 0.18);
  f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.3);
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 20 * DEG;
    S.surface(`foot ${s}`, f, {
      tris: 760, crease: 0.8, ao: 0.45, colour: 1.4, place: placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]),
      skin: (p) => { const w = ss(4.2, 2.4, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; },
      paint: (p, n, { cav }) => (p[1] < 0.2 - 1.2 * tips(p[0], 0.8) - 0.9 * ss(1.6, 3.4, p[2]) ? { m: 'cream', s: 0.92 - 1.0 * cav + 0.08 * n[2] } : { m: 'fur', s: 0.42 - 0.5 * cav + 0.14 * n[2] }),
    });
  }
}

/** The hand's frame: y along the fingers, z the back of the paw. The raised right paw shows its palm. */
const PAW = {
  L: (() => { const y = unit([-0.25, -1, -0.45]); const z = across([0.5, -0.2, 1], y); return [cross(y, z), y, z]; })(),
  R: (() => { const y = unit([0.12, -0.75, 0.75]); const z = across([-0.3, 0.7, 0.7], y); return [cross(y, z), y, z]; })(),
};
function paws(S) {
  const f = field([-3.6, -3.8, -3], [3.6, 5.2, 3], 0.16);
  f.add(cone([0, -2.0, 0], [0, 0.2, 0], 2.3, 2.45)); f.add(ell([2.6, 2.3, 2.0], [0, 1.0, 0]), 0.7);
  const D = [-1.75, -0.6, 0.6, 1.75]; const at = (x) => [x, 2.6 - Math.abs(x) * 0.28, 0.15];
  for (const x of D) f.add(ell([0.86, 1.15, 1.0], at(x)), 0.16);
  const k = field([-3.6, 1.2, -2], [3.6, 5.6, 2], 0.13); for (const x of D) { const q = at(x); k.add(cone(add(q, [0, 0.5, 0.1]), add(q, [0, 1.45, -0.25]), 0.86, 0.6)); }
  for (const s of SIDES) {
    const w = J.wrist[s]; const place = placeAt(w, PAW[s]); const y = PAW[s][1];
    S.surface(`paw ${s}`, f, {
      tris: 700, place, crease: 0.7, ao: 0.4, whole: true, colour: 1.3, skin: (p) => { const h = ss(-1.4, 0.7, dot(sub(p, w), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; },
      paint: (p, n, { cav }) => (n[2] < -0.2 && Math.hypot(p[0] / 1.9, (p[1] - 0.9) / 1.7) < 1 ? { m: 'cream', s: 0.84 - 0.5 * cav } : { m: 'fur', s: 0.62 - 0.7 * cav + 0.2 * place.n(n)[2] }),
    });
    S.surface(`knuckles ${s}`, k, { tris: 340, place, ao: 0.3, crease: 0.5, skin: () => [[`hand${s}`, 1]], paint: (p, n, { cav }) => ({ m: 'wood', s: 0.62 - 0.6 * cav + 0.24 * place.n(n)[2] }) });
  }
}

/** The dark patch round an eye and the ragged line the cream mask climbs to, in the face's own x and z. */
const patch = (p) => { const s = p[0] > 0 ? 'L' : 'R'; const E = EYES[s]; const d = sub(p, E.at); return Math.hypot((dot(d, E.axes[0]) - 0.1 * sideOf(s)) / 2.75, (dot(d, E.axes[2]) + 0.15) / (dot(d, E.axes[2]) > -0.15 ? 2.35 : 3.1)); };
const maskTop = (x) => { const a = Math.abs(x); return 19.7 + 2.2 * Math.exp(-((a / 1.4) ** 2)) + 1.1 * ss(5.4, 8.8, a) - 0.9 * tips(a, 0.62); };

function head(S) {
  const f = field([-12.4, -13.6, 12.4], [12.4, 7.8, 32.6], 0.22);
  f.add(ell(HR, HC)); f.add(ell([9.8, 7.6, 5.8], [0, -2.4, 19.2]), 1.6);                    // full cheeks
  f.add(ell([4.0, 2.2, 2.6], [0, -8.9, 17.9]), 1.6); f.add(both(ell([1.9, 1.3, 1.5], [1.35, -10.0, 17.3])), 0.6);
  for (const s of SIDES) { const o = sideOf(s); f.add(cone(add(faceAt(o * 1.9, 21.9).p, [0, 0.1, 0]), add(faceAt(o * 7.3, 25.4).p, [0, 0.35, 0]), 1.15, 0.85), 0.8); }   // the scowl
  for (const t of HEAD_TUFTS) f.add(tuft(...t), 0.6);
  for (const s of SIDES) f.add(ell([1.8, 0.42, 1.9], EYES[s].at, EYES[s].axes), 0.4);          // the ball of the eye under its lid
  S.surface('head', f, {
    tris: 6200, crease: 1.1, ao: 0.4, colour: 2.0, error: 0.03, whole: true, skin: headW,
    paint: (p, n, { cav, ridge }) => {
      const [x, y, z] = p;
      if (y < -3 && patch(p) < 1) return { m: 'mask', s: 0.8 - 0.4 * cav + 0.12 * n[2] + 0.07 * Math.sin(x * 5.2 + 1.3 * Math.sin(z * 2.1)) - 0.42 * ss(0.62, 0.95, patch(p)) };   // dark fur, and the lid when it shuts
      if (y < 0.4 - 1.4 * tips(z, 0.6) && z < maskTop(x)) return { m: 'cream', s: 0.93 - 0.7 * cav - 0.3 * ss(16.4, 13.8, z) };
      // the crown catches the sun: ragged yellow-green over the brow and down the back of the skull
      const lit = y < 1 ? ss(0.35, -0.25, Math.hypot(x / 7.4, (z - 29.6) / 3.8) - 1 + 0.4 * tips(Math.atan2(x, 29.6 - z), 3.2)) : ss(0.12, -0.12, Math.hypot(x / 6.8, (z - 26.8) / 4.6) - 1 + 0.42 * tips(x + 0.25 * z, 0.62) + 0.14 * Math.sin(x * 2.3 + 1));
      const out = Math.hypot(x / HR[0], (y - HC[1]) / HR[1], (z - HC[2]) / HR[2]) - 1;   // the tips of the tufts catch it too
      return { m: 'fur', s: 0.55 + 0.6 * clamp(out, 0, 0.35) + 0.27 * lit - (z > 23 ? 0.2 : 0.6) * cav + 0.18 * (ridge - 0.3) + 0.14 * n[2] - 0.12 * ss(0.3, 1, n[1]) * (1 - lit) };
    },
  });
  return f;
}

function face(S, h) {
  const look = !!process.env.LOOK;   // a still look shows the open eyes and the smirk only
  const line = (name, joint, pts, w, m = 'ink', s = 0.3, seg = 12) => S.sweep(name, { pts, seg, sides: 6, up: [0, -1, 0], width: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s }), skin: () => [[joint, 1]] });
  for (const s of SIDES) {
    const E = EYES[s]; const place = placeAt(E.at, E.axes); const o = sideOf(s);
    // one glossy lens in the dark patch: black above, warm brown below, a big glint and a small one
    const e = field([-2.6, -1.2, -2.8], [2.6, 1.2, 2.8], 0.11); e.add(ell([1.95, 0.72, 2.15], [0, 0, -0.1])); e.sub(rbox([4, 3, 1], [0, 0, 2.2], 0.2), 0.3);
    S.surface(`eye ${s}`, e, {
      tris: 620, place, ao: 0, occludes: false, colour: 3, error: 0.02, skin: () => [[`eye${s}`, 1]],
      paint: (p) => {
        const r = Math.hypot(p[0] / 1.95, (p[2] + 0.1) / 2.15);
        if (Math.hypot((p[0] + 0.45) / 0.56, (p[2] - 0.62) / 0.62) < 1) return { m: 'white', s: 1, glow: 0.35 };
        if (Math.hypot((p[0] - 0.7) / 0.26, (p[2] + 1.0) / 0.28) < 1) return { m: 'white', s: 1, glow: 0.2 };
        if (r > 0.9) return { m: 'eye', s: 0.02 };
        return Math.hypot((p[0] + o * 0.1) / 0.95, (p[2] - 0.1) / 1.05) < 1 ? { m: 'eye', s: 0.05 } : { m: 'eye', s: mix(0.3, 0.92, ss(0.5, -1.5, p[2])), glow: 0.1 * ss(0, -1.3, p[2]) };
      },
    });
    if (look) continue;
    const at = (x, z) => snap(h, place.p([x, -0.5, z]), 0.06);
    line(`shut ${s}`, `shut${s}`, [[-1.8, 0.35], [-0.9, -0.5], [0, -0.75], [0.9, -0.5], [1.8, 0.35]].map(([x, z]) => at(x, z - 0.2)), 0.36, 'ink', 0);
    line(`happy ${s}`, `happy${s}`, [[-1.8, -0.8], [-0.95, 0.4], [0, 0.9], [0.95, 0.4], [1.8, -0.8]].map(([x, z]) => at(x, z - 0.2)), 0.4, 'ink', 0);
  }
  const n = field([-2.2, -13, 18], [2.2, -9, 21.4], 0.12); n.add(ell([1.45, 0.8, 0.62], [0, -11.35, 19.9])); n.add(ell([0.62, 0.7, 0.62], [0, -11.4, 19.2]), 0.5);
  S.surface('nose', n, { tris: 240, ao: 0, skin: headW, paint: (p, g) => ({ m: 'wood', s: 0.34 + 0.3 * ss(0.2, 0.9, g[2]) }) });
  const mz = (x, z) => [x, -11.62 + 0.14 * x * x, z];
  line('philtrum', 'smile', [mz(0, 18.9), mz(0, 18.3), mz(0.05, 17.7)], 0.17, 'wood', 0.2, 3);
  line('smirk', 'smile', [mz(-2.1, 16.7), mz(-1.1, 17.15), mz(0, 17.45), mz(1.1, 17.1), mz(2.0, 17.2), mz(2.9, 17.9)], 0.2, 'wood', 0.2);
  for (const [x, z] of [[-2.5, 18.5], [-3.2, 17.7], [2.7, 18.9], [3.4, 18.2]]) { const q = snap(h, [x, -10.4, z], 0.05); S.sweep(`freckle ${x}`, { pts: [q, add(q, [0, 0.5, 0])], seg: 1, sides: 5, up: [0, 0, 1], width: () => 0.19, ao: 0, occludes: false, paint: () => ({ m: 'wood', s: 0.5 }), skin: headW }); }
  if (look) return;
  const o = field([-2.4, -12.4, 14.2], [2.4, -9.4, 18.8], 0.12); o.add(ell([1.7, 0.75, 1.5], [0, -11.0, 17.0])); o.sub(rbox([4, 2, 1], [0, -11, 19.0], 0.1), 0.2);
  S.surface('mouth', o, { tris: 320, ao: 0, occludes: false, colour: 2, skin: () => [['mouth', 1]], paint: (p) => (Math.hypot(p[0] / 1.42, (p[2] - 16.95) / 1.24) > 1 || p[2] > 17.7 ? { m: 'ink', s: 0.2 } : Math.hypot(p[0] / 1.0, (p[2] - 16.0) / 0.75) < 1 ? { m: 'mouth', s: 0.95 } : { m: 'mouth', s: 0.3 }) });
  for (const k of [1, -1]) S.sweep(`fang ${k}`, { pts: [[k * 0.85, -11.62, 17.95], [k * 0.82, -11.7, 17.1]], seg: 1, sides: 5, up: [0, -1, 0], caps: false, ao: 0, occludes: false, width: (t) => 0.3 * (1 - t) + 0.02, paint: () => ({ m: 'white', s: 0.95 }), skin: () => [['mouth', 1]] });
}

/** Ears like broad leaves: cupped, a midrib up the back, a brown hollow at the root in front. */
function ears(S) {
  const f = field([-5.4, -2.2, -1.8], [5.4, 2.2, 11.6], 0.2);
  f.add(ell([4.0, 1.4, 3.9], [0, 0.1, 3.8])); const t = unit([0.24, -0.04, 1]); const x = across([1, 0, 0], t); f.add(ell([2.5, 0.95, 4.9], [0.95, 0, 6.5], [x, cross(t, x), t]), 1.2);
  f.sub(ell([2.9, 1.0, 3.7], [0.15, -1.3, 4.5]), 0.6); f.sub(cone([0.1, 1.5, 1.0], [0.8, 0.9, 9.2], 0.14, 0.1), 0.4);
  for (const s of SIDES) {
    const o = sideOf(s); const z = unit([o * 0.86, 0.12, 0.62]); const y = across([o * -0.42, 1, 0.1], z); const place = placeAt(add(J.ear[s], [-o * 0.7, 0, -0.9]), [mul(cross(y, z), o), y, z], 1.04);
    S.surface(`ear ${s}`, f, {
      tris: 980, place, crease: 0.8, ao: 0.4, whole: true, colour: 1.6, skin: (p) => { const w = ss(0.4, 2.6, dot(sub(p, J.ear[s]), z) + 0.9); return [['head', 1 - w], [`ear${s}`, w]]; },
      paint: (p, n, { cav, ridge }) => {
        const [x, yy, zz] = p; const front = n[1] < 0.05 && yy < 0.7;
        const hole = Math.hypot(x / 1.75, (zz - 2.7) / 2.3); if (front && hole < 1) return { m: 'wood', s: 0.5 - 0.34 * ss(0.5, 1, hole) };
        const vein = Math.abs(Math.sin((zz - Math.abs(x - 0.09 * zz) * 0.9) * 1.25)) < 0.16 ? 0.12 : 0;
        if (front) return { m: 'fur', s: 0.7 + 0.16 * ss(3, 7, zz) - 0.5 * cav + 0.2 * (ridge - 0.3) - 0.14 * ss(1.35, 1.0, hole) - vein * 0.6 };
        return { m: 'fur', s: (x * 1 > 0.09 * zz ? 0.46 : 0.7) - 0.4 * cav - vein + 0.1 * (ridge - 0.3) };
      },
    });
  }
}

/** The crown: two forked antler twigs and the low sprigs between them. */
function crown(S) {
  const twig = (name, pts, r0, r1, seg = 6) => S.sweep(`twig ${name}`, { pts, seg, sides: 6, up: [0, -1, 0.2], width: (t) => mix(r0, r1, t ** 0.8), bump: (t, a) => 0.1 * Math.sin(t * 15 + a * 2), ao: 0.4, paint: ({ t, n, a }) => ({ m: 'wood', s: 0.54 + 0.24 * n[2] + 0.08 * Math.sin(a * 3 + t * 18) + 0.12 * t }), skin: () => [['twigs', 1]] });
  for (const o of [1, -1]) {
    const X = ([x, y, z]) => [o * x, y, z]; const k = o > 0 ? 0 : 0.35;
    twig(`${o} beam`, [[2.2, -2.6, 30.2], [2.9, -2.8, 32.2], [4.4, -3.0, 33.8], [5.0, -3.0, 36.0 + k], [5.8 - k, -3.0, 37.8]].map(X), 1.0, 0.36, 9);
    twig(`${o} fork`, [[4.2, -3.0, 33.5], [6.2, -2.8, 34.4], [7.6 + k, -2.6, 35.2]].map(X), 0.7, 0.3, 5);
    twig(`${o} inner`, [[3.4, -2.9, 32.8], [2.7, -3.0, 34.6], [3.0, -3.0, 36.4 - k]].map(X), 0.66, 0.28, 5);
  }
  twig('low', [[-3.0, -2.9, 31.6], [-1.0, -3.6, 32.4], [1.2, -3.4, 32.2], [3.0, -2.9, 31.8]], 0.62, 0.62, 6); twig('sprig', [[-0.4, -3.5, 32.2], [-0.2, -3.6, 33.4], [0.3, -3.6, 34.4]], 0.5, 0.2, 4);
}

/** A flat lock of fur to grow out of a field where the outline should break: `at` on the skin, along `d`, its broad side facing `out`, `L` long and 2 `W` wide. */
function tuft(at, d, out, L, W) {
  const t = unit(d); const n = across(out, t); const a = cross(t, n); const k = 1.9;
  return {
    lo: at.map((v) => v - L - W), hi: at.map((v) => v + L + W),
    d: (x, y, z) => {
      const q = [x - at[0], y - at[1], z - at[2]]; const u = dot(q, t); const r = Math.hypot(dot(q, a), dot(q, n) * k);
      return (u < 0 ? Math.hypot(r, u) - W : u > L ? Math.hypot(r, u - L) : r - W * (1 - u / L) ** 0.8) * 0.62;
    },
  };
}
const HEAD_TUFTS = (() => {
  const R = rng(1717); const j = (a) => (R() * 2 - 1) * a; const T = [];
  const skull = (a, z, k = 1) => { const q = Math.sqrt(Math.max(0.05, 1 - ((z - HC[2]) / HR[2]) ** 2)); return [Math.sin(a) * HR[0] * q * k, HC[1] + Math.cos(a) * HR[1] * q * k, z]; };
  // the ruff: from cheek to cheek round the back, two rows; a = 0 is straight back
  for (const [z, n, L, r0, off] of [[16.8, 11, 3.6, 1.8, 0], [20.0, 10, 3.4, 1.8, 0.5]]) for (let i = 0; i < n; i++) { const a = mix(-104, 104, (i + off) / (n - 0.5)) * DEG; const e = Math.abs(Math.sin(a)); T.push([skull(a, z + j(0.3), 0.97), [Math.sin(a) * (0.5 + 0.4 * e), Math.cos(a) * 0.4, -0.95 + 0.4 * e], [Math.sin(a), Math.cos(a), 0.2], L * (1 + j(0.15)), r0]); }
  for (const o of [1, -1]) {
    for (const [x, y, z, dx, dz, L] of [[8.4, -5.2, 19.0, 1, -0.28, 3.9], [8.0, -5.4, 17.0, 0.9, -0.62, 3.6], [6.0, -6.0, 15.4, 0.6, -0.9, 3.0], [9.2, -3.8, 21.6, 1, -0.02, 3.2]]) T.push([[o * x, y, z], [o * dx, 0.2, dz], [o * 0.45, -1, 0.1], L * (1 + j(0.1)), 1.5]);
    for (const [x, z, L] of [[1.4, 28.2, 2.7], [4.0, 28.2, 2.4], [6.6, 27.4, 2.1]]) { const f = faceAt(o * x, z); T.push([add(f.p, mul(f.n, -0.35)), sub([o * 0.22, 0, -1], mul(f.n, dot([o * 0.22, 0, -1], f.n) - 0.16)), f.n, L * 1.2, 1.25]); }
  }
  // the back of the skull: shaggy rows lying down over one another, no two the same
  for (const [z, n, half, L] of [[29.6, 4, 24, 3.0], [27.6, 5, 40, 3.4], [25.2, 6, 52, 3.6], [23.0, 7, 60, 3.2]]) for (let i = 0; i < n; i++) {
    const a = (mix(-half, half, i / (n - 1)) + j(6)) * DEG; const p = skull(a, z + j(0.7), 0.975); const nn = unit([p[0] / HR[0] ** 2, (p[1] - HC[1]) / HR[1] ** 2, (p[2] - HC[2]) / HR[2] ** 2]); const d = [Math.sin(a) * 0.35 + j(0.15), 0.1, -1];
    T.push([p, sub(d, mul(nn, dot(d, nn) - 0.13)), nn, L * (1 + j(0.22)), 1.55 + j(0.25)]);
  }
  return T;
})();
const BODY_TUFTS = [1, -1].flatMap((o) => [[8.0, -1.6, 14.8, 0.9, 0, -0.5, 2.6], [9.0, 0.6, 13.0, 0.9, 0.4, -0.6, 2.8], [10.6, -0.8, 11.2, 0.9, 0.5, -0.5, 2.2], [7.6, 3.2, 8.6, 0.8, 0.5, -0.6, 2.6], [8.6, 1.0, 7.0, 1, 0.3, -0.5, 2.4], [7.2, 4.0, 5.6, 0.7, 0.6, -0.7, 2.2]].map(([x, y, z, dx, dy, dz, L]) => [[o * x, y, z], [o * dx, dy, dz], [o, 0.2, 0.6], L * 1.15, 1.4]))
  .concat([[0, 2.2], [1.8, 1.9], [-1.8, 1.9], [3.6, 1.6], [-3.6, 1.6]].map(([x, L]) => [[x, -4.7 + 0.08 * x * x, 13.4 - 0.12 * Math.abs(x)], [x * 0.08, -0.3, -0.95], [0, -1, 0.2], L * 1.2, 1.15]));

/** The vine: green and brown by turns, a leaf at the top of its curl and a bud at its end. */
function tail(S) {
  S.sweep('tail', {
    pts: TAIL, seg: 34, sides: 9, up: [0, 0.3, 1], width: (t) => spline1([1.75, 1.6, 1.4, 1.3, 1.2, 1.15, 1.05, 0.95], t), bump: (t, a) => 0.07 * Math.sin(t * 60 + a), ao: 0.5,
    paint: ({ n, t, a }) => (Math.sin(t * 25 + 0.7 * Math.sin(a) - 1.6) > 0.15 && t < 0.93 ? { m: 'wood', s: 0.58 + 0.24 * n[2] } : { m: 'fur', s: 0.54 + 0.24 * n[2] }), skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t),
  });
  const skin = () => [[`tail${TAIL_JOINTS}`, 1]];
  const b = field([-1.6, -1.6, -1.8], [1.6, 1.6, 1.8], 0.2); b.add(ell([1.2, 1.2, 1.35], [0, 0, 0])); S.surface('bud', b, { tris: 120, place: placeAt([19.0, 7.8, 21.0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), skin, paint: (p, n) => ({ m: 'fur', s: 0.6 + 0.22 * n[2] }) });
  const leaf = (name, root, tip, W, tone) => {
    const d = unit(sub(tip, root)); const out = across([-0.25, -1, 0.35], d);
    S.sweep(name, { pts: [root, add(lerp3(root, tip, 0.4), [0, -0.5, 0.5]), tip], seg: 9, sides: 8, up: out, round: 0.35, caps: false, ao: 0.3, width: (t) => W * Math.sin(Math.PI * clamp(0.1 + 0.9 * t ** 0.85)) ** 0.75 * (1 + 0.1 * Math.sin(t * 24)) + 0.02, thick: (t) => 0.45 * (1 - 0.7 * t), paint: ({ t, side: x, top }) => ({ m: 'fur', s: 0.74 + tone + (x > 0 ? 0.1 : -0.08) - (Math.abs(x) < 0.15 ? 0.2 : 0) - (top < -0.2 ? 0.14 : 0) + 0.1 * t }), skin });
  };
  leaf('leaf big', [15.6, 8.1, 23.4], [21.6, 7.0, 29.6], 2.3, 0.06); leaf('leaf small', [16.4, 8.0, 23.6], [22.4, 7.2, 24.8], 1.35, -0.06);
}

// Cindercap (Fire, the first of the ember mushrooms): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a small, soft, charcoal-grey salamander pup standing under a mushroom cap far too big for it; the cap a dome of red and
// orange with glowing yellow spots, a dark rim and tan gills beneath; tall fiery eyes with a dark slit and a glint; a plain blunt face; a
// belly that glows like a coal, cream in the middle and red at its edge; stubby arms and feet with white claws; a thick tail curling round
// to its left with a flame burning on its tip.
// The stance is the game's: facing -Y on two short legs. The cap tips back, so the camera, which looks down on it, sees the face.
//
// The face changes by swapping parts, each on its own joint: the eyes, their shut and happy lines, the smile and the open mouth.
import {
  DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, chainW, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  coal: [[0, '#08070a'], [0.2, '#1c191f'], [0.42, '#37333a'], [0.65, '#5a5256'], [0.85, '#867a78'], [1, '#b4a8a2']],
  cap: [[0, '#3a060c'], [0.2, '#7c0c10'], [0.42, '#c81c0c'], [0.62, '#f24408'], [0.8, '#ff7a0c'], [0.92, '#ffb62a'], [1, '#ffe67c']],
  gill: [[0, '#241008'], [0.4, '#6c4022'], [0.75, '#b67e44'], [1, '#e0b070']],
  ember: [[0, '#6e0c0a'], [0.22, '#d8300a'], [0.45, '#ff7c10'], [0.68, '#ffba38'], [0.86, '#ffe58c'], [1, '#fff8d2']],
  flame: [[0, '#8a0c08'], [0.25, '#e02c08'], [0.5, '#ff6a0c'], [0.75, '#ffb01e'], [1, '#ffe870']],
  ink: [[0, '#0a0608'], [0.6, '#201619'], [1, '#6a5a5c']],
  iris: [[0, '#5c0808'], [0.3, '#c41c08'], [0.6, '#ff7408'], [0.85, '#ffb422'], [1, '#ffe27a']],
  claw: [[0, '#8a6a50'], [0.5, '#e8cba4'], [1, '#fff2d8']],
  white: [[0, '#a89a98'], [0.5, '#e6dcd4'], [1, '#ffffff']],
  mouth: [[0, '#4a1018'], [0.5, '#a8323a'], [1, '#f08a84']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.5, R: 0.5 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.6, 7.8], chest: [0, 0.4, 11.4], head: [0, 0.2, 15.2],
  hip: legAt([3.5, 0.6, 7.2], 0), knee: legAt([5.8, -1.6, 5.2], 0.6), ankle: legAt([6.0, 0.4, 2.4], 1),
  shoulder: { L: [4.2, -0.2, 12.8], R: [-4.2, -0.2, 12.8] }, elbow: { L: [7.4, -1.6, 10.6], R: [-7.6, -1.4, 11.0] }, wrist: { L: [8.6, -4.2, 10.0], R: [-9.4, -3.8, 11.8] },
  cap: [0, 0.6, 24.6],
};
export const HC = [0, -0.8, 20.2]; const HR = [7.3, 6.3, 5.9];
/** The skull's front surface at (x, z), pushed out by `k`. */
const faceAt = (x, z, k = 0) => { const q = Math.max(0.05, 1 - (x / HR[0]) ** 2 - ((z - HC[2]) / HR[2]) ** 2); const y = HC[1] - HR[1] * Math.sqrt(q); const n = unit([x / HR[0] ** 2, (y - HC[1]) / HR[1] ** 2, (z - HC[2]) / HR[2] ** 2]); return { p: add([x, y, z], mul(n, k)), n }; };
const EYE = [3.5, 20.3]; const TILT = 7 * DEG;
/** The eyes' frames: x across, y into the head, z up along the skull, tipped so the outer corner is the higher one. */
export const EYES = Object.fromEntries(SIDES.map((s) => {
  const o = sideOf(s); const f = faceAt(o * EYE[0], EYE[1], -0.05); const y = mul(unit([f.n[0], f.n[1], f.n[2] * 0.4]), -1); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0);
  const c = Math.cos(o * TILT); const q = Math.sin(o * TILT); return [s, { at: f.p, axes: [add(mul(x0, c), mul(z0, q)), y, add(mul(z0, c), mul(x0, -q))] }];
}));
J.eye = { L: EYES.L.at, R: EYES.R.at };
J.mouth = [0, -7.4, 16.9];
export const TAIL = [[0.4, 2.6, 7.8], [4.4, 7.2, 5.4], [9.6, 8.2, 5.6], [13.6, 7.0, 8.4], [15.2, 6.2, 12.2]];
export const TAIL_JOINTS = 4;
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92));
J.flame = [15.3, 6.1, 12.6];

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([5.4, 4.8, 4.6], [0, 0.4, 7.8])], ['chest', ell([4.4, 3.8, 3.4], [0, 0.2, 12.8])],
  ...SIDES.flatMap((s) => [
    [`arm${s}`, cone(add(J.shoulder[s], [sideOf(s) * 0.5, 0, 0]), J.elbow[s], 1.8, 1.7)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.7, 1.7)],
    [`leg${s}`, cone(J.hip[s], J.knee[s], 2.6, 2.4)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.2, 1.9)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -0.6]), add(J.ankle[s], [0, -2.6, -1.0]), 1.8, 1.6)],
  ]),
];
const bodyW = skinBy(BONES, 1.7);
/** The body's weights for the joints a part may follow, made whole again: a sliver left alone would count as no weight at all. */
const only = (re) => (p) => { const w = bodyW(p).filter(([j]) => re.test(j)); const sum = w.reduce((a, x) => a + x[1], 0); return sum > 1e-6 ? w.map(([j, k]) => [j, k / sum]) : [['body', 1]]; };
const headW = () => [['head', 1]];
/** The hide: soft, a little sooty, paler where it is worn. */
const hide = (p, n, cav, s = 0.44) => ({ m: 'coal', s: s + 0.12 - 0.6 * cav + 0.2 * n[2] - 0.08 * ss(0.2, 1, n[1]) + 0.035 * Math.sin(p[0] * 1.7 + p[2] * 1.3 + 2 * Math.sin(p[1])) });

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); feet(S); hands(S); face(S, head(S)); cap(S); tail(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

function body(S) {
  const f = field([-11, -7.4, 1.0], [11, 7.6, 17.6], 0.2);
  f.add(ell([5.4, 4.8, 5.0], [0, 0.4, 7.8])); f.add(ell([4.4, 3.8, 3.8], [0, 0.2, 12.6]), 2.4); f.add(cone([0, 0.2, 14], [0, -0.2, 17.4], 3.2, 3.6), 1.4);
  for (const s of SIDES) {
    f.add(cone(J.hip[s], J.knee[s], 2.7, 2.5), 1.2); f.add(cone(J.knee[s], add(J.ankle[s], [0, 0, 0.4]), 2.3, 1.9), 0.7);
    f.add(cone(J.shoulder[s], J.elbow[s], 1.95, 1.75), 1.0); f.add(cone(J.elbow[s], lerp3(J.elbow[s], J.wrist[s], 0.6), 1.75, 1.7), 0.5);
  }
  f.add(ell([3.5, 1.5, 4.5], [0, -3.7, 8.4]), 0.35);                                      // the coal in its belly
  S.surface('body', f, {
    tris: 3400, crease: 1.1, ao: 0.4, whole: true, colour: 1.6, skin: only(/^(body|chest|arm|fore|leg|shin)/),
    paint: (p, n, { cav }) => {
      const [x, y, z] = p; const a = Math.atan2(x, z - 8.4); const r = Math.hypot(x / 3.75, (z - 8.4) / 4.7) + 0.035 * Math.sin(a * 5 + 1) + 0.025 * Math.sin(a * 11);
      if (y < -1.6 && r < 1) return { m: 'ember', s: 1.0 - 0.8 * ss(0.35, 1, r) - 0.12 * ss(0, -3, z - 6), glow: 0.42 * ss(1.0, 0.3, r) + 0.06, ao: 0.1 };
      const worn = ss(0.25, -0.2, Math.hypot((Math.abs(x) - 5.8) / 2.2, (y + 3.6) / 2.2, (z - 6.6) / 1.8) - 1) + ss(0.25, -0.2, Math.hypot((Math.abs(x) - 6.0) / 2.0, (y + 1.6) / 2.2, (z - 13.0) / 1.3) - 1);
      return hide(p, n, cav, 0.4 + 0.2 * worn);
    },
  });
}

const claws = (S, name, list, place, skin, w = 0.52) => list.forEach(([a, b, c], i) => S.sweep(`${name}${i}`, { pts: [a, b, c].map((p) => place.p(p)), seg: 4, sides: 6, up: place.n([0, 0, 1]), caps: false, ao: 0.15, width: (t) => w * (1 - t ** 2) + 0.03, paint: ({ t, top }) => ({ m: 'claw', s: 0.55 + 0.3 * t + 0.1 * top }), skin }));

function feet(S) {
  const f = field([-3.4, -5.6, -0.6], [3.4, 3.4, 4.6], 0.16);
  f.add(cone([0, 0.2, 3.0], [0, 0, 1.7], 1.9, 1.95)); f.add(ell([2.4, 2.8, 1.6], [0, -1.3, 1.4]), 0.8);
  for (const i of [-1, 0, 1]) f.add(ell([0.95, 1.15, 1.05], [i * 1.4, -3.4 + Math.abs(i) * 0.4, 1.1]), 0.16);
  f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.3);
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 20 * DEG; const place = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    S.surface(`foot ${s}`, f, { tris: 520, crease: 0.8, ao: 0.4, place, skin: (p) => { const w = ss(3.8, 2.2, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; }, paint: (p, n, { cav }) => hide(p, n, cav, 0.46) });
    claws(S, `toe claw ${s}`, [-1, 0, 1].map((i) => { const y = -4.1 + Math.abs(i) * 0.4; return [[i * 1.42, y, 1.2], [i * 1.5, y - 0.9, 1.05], [i * 1.55, y - 1.5, 0.3]]; }), place, () => [[`foot${s}`, 1]]);
  }
}

/** The hands' frames: y along the fingers, z the back of the hand. */
const HAND = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); const y = unit(add(unit(sub(J.wrist[s], J.elbow[s])), [-o * 0.1, -0.2, o > 0 ? -0.15 : 0.1])); const z = across([o * 0.4, 0.1, 1], y); return [s, [cross(y, z), y, z]]; }));
function hands(S) {
  const f = field([-2.8, -2.6, -2.2], [2.8, 3.6, 2.2], 0.14);
  f.add(cone([0, -1.4, 0], [0, 0.2, 0], 1.7, 1.75)); f.add(ell([1.9, 1.7, 1.45], [0, 0.8, 0]), 0.6);
  for (const i of [-1, 0, 1]) f.add(ell([0.72, 1.0, 0.8], [i * 1.15, 2.0 - Math.abs(i) * 0.25, 0.05]), 0.14);
  for (const s of SIDES) {
    const w = J.wrist[s]; const place = placeAt(w, HAND[s]); const y = HAND[s][1];
    S.surface(`hand ${s}`, f, { tris: 460, place, crease: 0.6, ao: 0.35, whole: true, skin: (p) => { const h = ss(-1.1, 0.5, dot(sub(p, w), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, paint: (p, n, { cav }) => hide(p, place.n(n), cav, 0.5) });
    claws(S, `claw ${s}`, [-1, 0, 1].map((i) => { const q = 2.7 - Math.abs(i) * 0.25; return [[i * 1.16, q, 0.1], [i * 1.2, q + 0.7, 0], [i * 1.2, q + 1.2, -0.5]]; }), place, () => [[`hand${s}`, 1]], 0.44);
  }
}

function head(S) {
  const f = field([-8.6, -9.4, 13.2], [8.6, 6.6, 27.4], 0.2);
  f.add(ell(HR, HC)); f.add(ell([6.6, 5.4, 3.8], [0, -1.0, 18.0]), 1.4); f.add(ell([3.4, 1.8, 2.0], [0, -6.0, 17.6]), 1.4);      // cheeks, a short blunt snout
  for (const s of SIDES) f.add(cone(add(faceAt(sideOf(s) * 1.6, 23.2).p, [0, 0.25, 0]), add(faceAt(sideOf(s) * 5.4, 23.8).p, [0, 0.3, 0]), 0.6, 0.5), 0.8);
  for (const s of SIDES) f.add(ell([1.55, 0.38, 2.1], EYES[s].at, EYES[s].axes), 0.4);          // the ball of the eye under its lid
  f.sub(both(ell([0.22, 0.4, 0.17], [0.85, -7.75, 18.55])), 0.12);
  S.surface('head', f, {
    tris: 3000, crease: 1.0, ao: 0.35, colour: 1.8, error: 0.03, whole: true, skin: headW,
    paint: (p, n, { cav }) => {
      const [x, y, z] = p; const s = x > 0 ? 'L' : 'R'; const E = EYES[s]; const d = sub(p, E.at);
      const lid = y < -2 ? ss(1.15, 0.8, Math.hypot(dot(d, E.axes[0]) / 1.8, dot(d, E.axes[2]) / 2.5)) : 0;   // paler skin: the lid, seen when the eye shuts
      const pale = ss(0.3, -0.3, Math.hypot(x / 3.2, (z - 21.6) / 3.4) - 1) * ss(-3, -5, y) + 0.8 * ss(0.3, -0.3, Math.hypot((Math.abs(x) - 5.0) / 1.8, (z - 17.4) / 1.4) - 1) * ss(-1, -3, y);   // the worn, paler brow and cheeks
      return hide(p, n, cav, Math.max(0.45 + 0.17 * pale, 0.68 * lid));
    },
  });
  return f;
}

function face(S, h) {
  const look = !!process.env.LOOK;   // a still look shows the open eyes and the smile only
  const line = (name, joint, pts, w, m = 'ink', s = 0.1, seg = 12) => S.sweep(name, { pts, seg, sides: 6, up: [0, -1, 0], width: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s }), skin: () => [[joint, 1]] });
  for (const s of SIDES) {
    const E = EYES[s]; const place = placeAt(E.at, E.axes); const o = sideOf(s);
    // one glossy lens: a red rim running to amber, a dark slit, a glint
    const e = field([-2.2, -1.1, -2.9], [2.2, 1.1, 2.9], 0.1); e.add(ell([1.72, 0.66, 2.42], [0, 0, 0])); e.sub(rbox([4, 3, 1], [0, 0, 2.95], 0.2), 0.3);
    S.surface(`eye ${s}`, e, {
      tris: 700, place, ao: 0, occludes: false, colour: 3, error: 0.02, skin: () => [[`eye${s}`, 1]],
      paint: (p) => {
        const ix = p[0] + o * 0.12; const r = Math.hypot(p[0] / 1.72, p[2] / 2.42);
        if (Math.hypot((p[0] + 0.52) / 0.46, (p[2] - 0.86) / 0.6) < 1) return { m: 'white', s: 1, glow: 0.35 };
        if (Math.hypot((p[0] - 0.62) / 0.22, (p[2] + 1.1) / 0.28) < 1) return { m: 'white', s: 1, glow: 0.2 };
        if (r > 0.92) return { m: 'ink', s: 0.1 };
        if (Math.hypot(ix / 0.58, (p[2] - 0.05) / 1.6) < 1) return { m: 'ink', s: 0.05 };
        return { m: 'iris', s: mix(0.34, 0.98, ss(1.1, -1.7, p[2])) - 0.4 * ss(0.78, 0.96, r), glow: 0.16 + 0.12 * ss(0, -1.6, p[2]) };
      },
    });
    if (look) continue;
    const at = (x, z) => snap(h, place.p([x, -0.5, z]), 0.05);
    line(`shut ${s}`, `shut${s}`, [[-1.5, 0.2], [-0.8, -0.5], [0, -0.75], [0.8, -0.5], [1.5, 0.2]].map(([x, z]) => at(x, z - 0.3)), 0.28);
    line(`happy ${s}`, `happy${s}`, [[-1.5, -0.8], [-0.8, 0.35], [0, 0.85], [0.8, 0.35], [1.5, -0.8]].map(([x, z]) => at(x, z - 0.2)), 0.32);
  }
  const mz = (x, z) => snap(h, [x, -8.4, z], 0.02);
  line('smile', 'smile', [[-2.3, 17.5], [-1.5, 16.9], [-0.7, 16.75], [0, 16.8], [0.7, 16.75], [1.5, 16.9], [2.3, 17.5]].map(([x, z]) => mz(x, z)), 0.2);
  if (look) return;
  const o = field([-2.2, -9, 14.2], [2.2, -5.8, 18.4], 0.11); o.add(ell([1.5, 0.7, 1.35], [0, -7.3, 16.5])); o.sub(rbox([4, 2, 1], [0, -7.4, 18.2], 0.1), 0.2);
  S.surface('mouth', o, { tris: 300, ao: 0, occludes: false, colour: 2, skin: () => [['mouth', 1]], paint: (p) => (Math.hypot(p[0] / 1.26, (p[2] - 16.45) / 1.12) > 1 || p[2] > 17.05 ? { m: 'ink', s: 0.1 } : Math.hypot(p[0] / 0.9, (p[2] - 15.6) / 0.7) < 1 ? { m: 'mouth', s: 0.95 } : { m: 'mouth', s: 0.3 }) });
}

// ---- the cap: a dome in its own frame, the middle of its rim at the origin, tipped back on the head -----------------------

const CAP = { r: [15.2, 14.4, 11.4], tilt: -18 * DEG };
const capPlace = placeAt([0, 1.8, 24.6], [[1, 0, 0], [0, Math.cos(CAP.tilt), Math.sin(CAP.tilt)], [0, -Math.sin(CAP.tilt), Math.cos(CAP.tilt)]]);
/** Its spots, [angle from the front, height 0..1 up the dome, size]: yellow-hot in the middle, orange round about. */
const SPOTS = [[-34, 0.5, 3.1], [30, 0.52, 3.4], [-4, 0.3, 2.1], [-2, 0.86, 2.0], [64, 0.24, 2.4], [-74, 0.26, 2.5], [104, 0.5, 3.0], [-112, 0.52, 3.0], [150, 0.28, 2.8], [-160, 0.3, 2.7], [178, 0.62, 2.9], [128, 0.16, 1.7]]
  .map(([a, h, r]) => { const el = h * 80 * DEG; const az = a * DEG; return { c: [CAP.r[0] * Math.sin(az) * Math.cos(el), -CAP.r[1] * Math.cos(az) * Math.cos(el), CAP.r[2] * Math.sin(el)], r }; });
const spotAt = (p) => { let m = 9; for (const { c, r } of SPOTS) { const d = sub(p, c); m = Math.min(m, Math.hypot(...d) / r + 0.05 * Math.sin(Math.atan2(d[2], d[0]) * 3 + c[0])); } return m; };

function cap(S) {
  const [rx, ry, rz] = CAP.r; const f = field([-17, -16.2, -3.4], [17, 16.2, 12.6], 0.3); const wave = (a) => 0.5 * Math.sin(a * 3 + 0.8) + 0.3 * Math.sin(a * 5 + 2);
  f.add(ell(CAP.r, [0, 0, 0])); f.sub({ lo: f.lo, hi: f.hi, d: (x, y, z) => z + 1.5 - 0.5 * wave(Math.atan2(x, -y)) }, 1.4);           // the skirt of the dome, a little wavy
  f.sub(ell([rx - 1.9, ry - 1.9, 4.0], [0, 0, -2.4]), 0.8);
  f.warp(f.lo, f.hi, (x, y, z) => { const r = Math.hypot(x / rx, y / ry); const s = spotAt([x, y, z]); const under = ss(0.6, -0.4, z) * ss(0.94, 0.86, r); return 0.14 * ss(1.4, 0.2, s) * ss(0.5, 2, z) + under * 0.45 * Math.sin(Math.atan2(x, -y) * 30); });
  S.surface('cap', f, {
    tris: 5200, crease: 0.9, ao: 0.35, place: capPlace, colour: 1.5, error: 0.03, whole: true, skin: () => [['cap', 1]],
    paint: (p, n, { cav, ridge }) => {
      const [x, y, z] = p; const r = Math.hypot(x / rx, y / ry); const a = Math.atan2(x, -y);
      if (n[2] < -0.12 && r < 0.95) return r > 0.87 ? { m: 'gill', s: 0.14 } : { m: 'gill', s: 0.62 + 0.28 * Math.sin(a * 30) - 0.4 * cav + 0.2 * (ridge - 0.3) - 0.35 * ss(0.62, 0.35, r) };
      const s = spotAt(p); const h = z / rz;
      if (s < 1) return { m: 'cap', s: 1.02 - 0.22 * ss(0.35, 1, s), glow: 0.3 * ss(1.1, 0.35, s) + 0.02, ao: 0.15 };
      const flick = 0.05 * Math.sin(a * 13 + z * 0.8) + 0.04 * Math.sin(a * 29);
      return { m: 'cap', s: 0.22 + 0.36 * ss(-0.06, 0.3, h + flick) + 0.24 * ss(1.6, 1.0, s + 0.5 * flick) - 0.08 * ss(0.8, 1, h) - 0.4 * cav + 0.08 * n[2] - 0.22 * ss(0.02, -0.12, h + flick), glow: 0.1 * ss(1.5, 1.05, s) };
    },
  });
}

function tail(S) {
  S.sweep('tail', {
    pts: TAIL, seg: 20, sides: 12, up: [0, 0.3, 1], width: (t) => spline1([3.4, 3.0, 2.3, 1.75, 1.3], t), ao: 0.4,
    paint: ({ n, t }) => (t > 0.94 ? { m: 'ember', s: 0.3 + 0.6 * ss(0.94, 1, t), glow: 0.3 } : { m: 'coal', s: 0.42 + 0.24 * n[2] + 0.12 * ss(0.4, 0.9, t) }), skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t),
  });
  // the flame: one licking teardrop, its side tongues grown out of it, yellow at the heart and red at the tips
  const skin = (p) => { const k = ss(1.5, 6.5, p[2] - J.flame[2]); return [['flame', 1 - k], ['flame2', k]]; }; const f = field([-5, -4.4, -2.2], [6, 4.4, 13], 0.24);
  const lick = (pts, r, k) => { for (let i = 0; i < 9; i++) { const a = spline(pts, i / 9); const b = spline(pts, (i + 1) / 9); const w = (t) => r * (t < 0.3 ? mix(0.82, 1, ss(0, 0.3, t)) : (1 - ((t - 0.3) / 0.7) ** 1.4)) + 0.08; f.add(cone(a, b, w(i / 9), w((i + 1) / 9)), i ? 0.4 : k); } };
  lick([[0, 0, 0.6], [0.2, 0, 3.2], [-0.5, 0, 6.2], [0.9, 0, 9.0], [0.5, 0, 12.2]], 2.7, 0);
  lick([[1.3, 0, 1.4], [2.7, 0.2, 3.6], [2.6, 0.2, 5.8], [3.9, 0.3, 8.0]], 1.35, 0.9); lick([[-1.4, 0.2, 1.4], [-2.8, 0, 3.4], [-2.6, 0, 5.2], [-3.6, -0.2, 7.2]], 1.3, 0.9); lick([[0, -1.4, 1.2], [0.3, -2.6, 3.0], [-0.3, -2.4, 4.6], [0.2, -3.0, 6.4]], 1.2, 0.9); lick([[0, 1.4, 1.2], [-0.4, 2.6, 3.0], [0.4, 2.4, 4.8], [-0.2, 3.1, 6.6]], 1.2, 0.9);
  S.surface('flame', f, { tris: 900, error: 0.03, place: placeAt(J.flame, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0, occludes: false, whole: true, skin, paint: (p) => { const v = 1.04 - 0.5 * Math.min(1.5, Math.hypot(p[0] / 2.9, p[1] / 6, (p[2] - 2.4) / 5.4)) ** 1.3; return { m: 'flame', s: v, glow: 0.38 * ss(0.2, 0.9, v) + 0.05 }; } });
}

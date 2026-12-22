// Sunjaw (Fire / Fighting, legendary): a golden lion brawler. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a huge windswept golden mane that runs down into a beard on the chest, a scowling lion face with narrow
// red eyes, a cream muzzle and gritted teeth, a bare muscled golden body with pale claw scars over the chest, a red sash
// with a knot and a loincloth that drapes over the thighs, two enormous iron gauntlets (a ringed cuff with a gold line, a
// plated fist, four glowing ember knuckles on the outer side) trailing smoke and flame, a scarf of white smoke round the
// neck that billows into a cloud over the left shoulder, big clawed feet and a long tail with a flame of a tuft.
// The stance is the game's: facing -Y, feet planted wide, both gauntlets held ready before the hips.
//
// Everything the rig needs is exported from here; the skin weights are written per vertex (skinBy).
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { chainW, clump, lock } from './lib/parts.mjs';

const RAMPS = {
  fur: [[0, '#300a06'], [0.18, '#7c2208'], [0.36, '#bc4408'], [0.54, '#ec6e0a'], [0.72, '#ff9018'], [0.88, '#ffb532'], [1, '#ffe07a']],
  cream: [[0, '#5a3020'], [0.35, '#b88a66'], [0.65, '#eccba2'], [0.88, '#ffedcf'], [1, '#fffaea']],
  red: [[0, '#3a0406'], [0.3, '#84100a'], [0.55, '#c81e10'], [0.8, '#f03a20'], [1, '#ff6a44']],
  iron: [[0, '#0e0706'], [0.22, '#31201b'], [0.42, '#5a4035'], [0.62, '#8a6a58'], [0.82, '#b89a84'], [1, '#e2cfba']],
  gold: [[0, '#5a2a08'], [0.5, '#d08a1c'], [1, '#ffd860']],
  ember: [[0, '#a81804'], [0.45, '#f2500a'], [0.8, '#ff9a1e'], [1, '#ffd85a']],
  smoke: [[0, '#6e5a58'], [0.3, '#a8948a'], [0.55, '#d8c8b4'], [0.78, '#f8ead4'], [1, '#fffbee']],
  ink: [[0, '#0c0304'], [1, '#2c100c']],
  nose: [[0, '#3c0f0c'], [0.6, '#7c2c20'], [1, '#b85a44']],
  mouth: [[0, '#1c0408'], [1, '#8a2028']],
  eye: [[0, '#7c0406'], [0.5, '#ec1c10'], [1, '#ff6a3c']],
};

// ---- helpers the other sculpts of this batch borrow --------------------------------------------------------------------

/**
 * Skin weights by nearness: `bones` are [joint, distance prim] pairs; the nearest shape owns the point and a neighbour
 * within `soft` of it shares in. Bones that overlap in a ball at their joint bend smoothly there.
 */
export function skinBy(bones, soft = 1.4) {
  return (p) => {
    const d = bones.map(([j, q]) => [j, q.d(p[0], p[1], p[2])]);
    const m = Math.min(...d.map((x) => x[1]));
    const w = new Map();
    for (const [j, x] of d) { const k = clamp(1 - (x - m) / soft); if (k > 0) w.set(j, Math.max(w.get(j) ?? 0, k * k * (3 - 2 * k))); }
    return [...w];
  };
}
/**
 * A flame of hair: like parts.mjs's lock, but full to well past the middle, bending in an S and hooked at the tip. `dir` leaves the
 * skin, `end` is the wind, `hook` the offset of the tip, `streak` how dark the hollows beside the ridge go.
 */
export function flameLock(S, name, { root, dir, end = dir, out, L, W, T = 0.36, hook = [0, 0, 0], tone = 0, seg = 8, skin, depth = 0.6, base = 0.2, m = 'fur', glow = 0, streak = 0.44, full = 1.9, tipTone = 0, ao = 0.7 }) {
  const mid = unit(add(dir, end));
  const p1 = add(root, mul(dir, L * 0.28)); const p2 = add(add(p1, mul(mid, L * 0.28)), mul(hook, -0.22)); const p3 = add(p2, mul(end, L * 0.26));
  S.sweep(name, {
    pts: [add(root, mul(out, -depth)), p1, p2, add(p3, mul(hook, 0.25)), add(add(p3, mul(end, L * 0.18)), hook)], seg, sides: 4, caps: false, up: (t, tan) => across(out, tan), round: 0.25, ease: (u) => 1 - (1 - u) ** 1.15,
    width: (t) => W * mix(0.62, 1, ss(0, 0.4, t)) * ((1 - t ** full) + 0.012), thick: (t, sa) => W * T * (sa > 0 ? 1 : 0.5) * mix(0.7, 1, ss(0, 0.35, t)) * ((1 - t ** full) + 0.012),
    paint: ({ t, top, side: x }) => ({
      m, glow: typeof glow === 'function' ? glow(t) : glow, ao: (top < -0.2 ? 0.45 : ao) * (1 - 0.5 * ss(0.3, 0.8, t)),
      s: mix(top < -0.2 ? base + 0.16 : base, 0.98, ss(0, 0.42, t)) - (top < -0.2 ? 0.14 : streak * Math.abs(x) ** 1.5 * (1 - 0.45 * t)) + tone + tipTone * ss(0.6, 1, t),
    }),
    skin,
  });
}
/** Two or three flames off one root, fanning out. */
export function flameClump(S, name, o, R, n = 2) {
  const b = unit(cross(o.dir, o.out)); const end = o.end ?? o.dir;
  for (let i = 0; i < n; i++) {
    const side = i === 0 ? 0 : i % 2 ? 1 : -1; const fan = side * (0.24 + 0.14 * R());
    flameLock(S, `${name}.${i}`, {
      ...o, root: add(add(o.root, mul(b, side * o.W * 0.7)), mul(o.out, i === 0 ? 0.14 : -0.06 * i)), dir: unit(add(o.dir, mul(b, fan))), end: unit(add(end, mul(b, fan * 1.4))),
      L: o.L * (i === 0 ? 1 : 0.7 + 0.16 * R()), W: o.W * (i === 0 ? 1 : 0.74), tone: (o.tone ?? 0) - (i === 0 ? 0 : 0.07) + (R() - 0.5) * 0.06, seg: i === 0 ? o.seg : Math.max(4, (o.seg ?? 8) - 2),
    });
  }
}
/** A part's frame: y along `dir`, z as near `back` as it goes, x the third. */
export const along = (at, dir, back, k = 1) => { const y = unit(dir); const z = across(back, y); return placeAt(at, [cross(y, z), y, z], k); };
export const sideOf = (S) => (S === 'L' ? 1 : -1);
export const SIDES = ['L', 'R'];

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const STEP = { L: -0.7, R: 1.1 };   // the left foot a little ahead
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.8, 16.6], chest: [0, 0.8, 21.4], head: [0, -0.6, 27.4],
  hip: legAt([3.7, 0.9, 15.2], 0), knee: legAt([8.0, -2.4, 9.8], 0.7), ankle: legAt([8.8, 1.6, 4.0], 1),
  shoulder: lr([7.3, 0.7, 25.0]), elbow: lr([12.4, 2.8, 21.4]), wrist: lr([14.6, -2.0, 20.4]),
  crest: [0, 1.0, 34], maneSide: lr([4.6, 1.2, 29.4]), beard: [0, -4.6, 24.6], mane: [[0, 4.6, 29.6], [0, 5.8, 25.2]],
};
export const HEAD = { at: [0, -3.5, 29.6], pitch: 4, k: 1.14 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
J.jaw = headPlace.p([0, -0.4, -1.9]);
const EYE = [1.95, -3.25, 0.68];
J.eye = { L: headPlace.p(EYE), R: headPlace.p([-EYE[0], EYE[1], EYE[2]]) };

export const TAIL = [[0, 3.6, 14.4], [2.6, 8.0, 10.6], [7.6, 10.2, 6.8], [13.2, 8.6, 5.4], [17.0, 4.6, 7.2], [17.6, 2.0, 10.8], [16.0, 1.8, 13.6]];
export const TAIL_JOINTS = 6;
const tailAt = (u) => spline(TAIL, u);
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92));

/** The smoke: over the left shoulder into the cloud (scarfL1..3), and up beside the face on the right (scarfR1..2). */
export const SCARF = {
  L: [[4.9, -4.4, 22.4], [7.2, -2.6, 25.8], [7.4, 1.6, 28.8], [9.6, 5.0, 30.6], [13.2, 6.0, 31.0], [17.2, 5.6, 32.0], [19.0, 5.0, 34.8], [16.8, 5.0, 37.0], [13.8, 5.4, 36.0], [13.4, 5.6, 34.0]],
  R: [[-4.7, -4.6, 21.8], [-7.6, -2.8, 25.0], [-9.2, -0.4, 27.8], [-11.4, 0.6, 30.6], [-11.0, 0.8, 33.8], [-8.9, 0.6, 35.0], [-8.4, 0.4, 33.4]],
};
J.scarfL = [SCARF.L[2], SCARF.L[4], SCARF.L[6]];
J.scarfR = [SCARF.R[2], SCARF.R[4]];
export const SASH = [
  [[-0.9, -4.9, 17.2], [-1.5, -6.0, 14.8], [-1.7, -6.3, 12.4], [-2.2, -6.5, 10.0]],
  [[0.7, -4.9, 17.2], [1.2, -5.9, 14.6], [1.3, -6.0, 12.0], [1.9, -6.2, 9.2]],
];
/** The gauntlets' frames: y along the forearm, z to the back of the hand (outwards), x to the thumb (up). */
export const GLOVE = Object.fromEntries(SIDES.map((s) => {
  const k = sideOf(s); const y = unit(add(sub(J.wrist[s], J.elbow[s]), [-k * 0.9, -0.6, 0])); const z = across([k, 0.1, -0.12], y);
  return [s, placeAt(J.wrist[s], [mul(cross(y, z), k), y, z], 2.1)];
}));
J.wisp = Object.fromEntries(SIDES.map((s) => [s, GLOVE[s].p([1.7, 1.6, 1.9])]));

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([4.6, 3.8, 4.2], [0, 0.8, 16.8])], ['chest', ell([6.2, 4.2, 5.0], [0, 0.8, 24.2])],
  ...SIDES.flatMap((s) => [
    [`arm${s}`, cone(J.shoulder[s], J.elbow[s], 2.6, 2.1)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 2.1, 2.2)],
    [`leg${s}`, cone(J.hip[s], J.knee[s], 3.4, 2.9)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.7, 1.8)], [`foot${s}`, cone(J.ankle[s], add(J.ankle[s], [0, -4, -2.8]), 1.8, 1.8)],
  ]),
];
const bodyW = skinBy(BONES, 1.7);
const legW = (p) => { const w = bodyW(p).filter(([j]) => !/^(arm|fore|chest)/.test(j)); return w.length ? w : [['body', 1]]; };
function headHairW(p, t) {
  const k = 0.75 * ss(0.15, 0.9, t);
  const up = ss(30.5, 35, p[2]); const c = ss(0.5, 3.2, Math.abs(p[0]));
  const s = p[0] > 0 ? 'maneL' : 'maneR';
  return [['head', 1 - k], ['crest', k * (up + (1 - up) * (1 - c))], [s, k * (1 - up) * c]];
}
const backHairW = (p) => { const a = ss(28.6, 24.0, p[2]); const top = ss(28.0, 31, p[2]); return [['chest', 0.35 * (1 - a) * (1 - top)], ['mane1', (1 - a * 0.8) * (1 - 0.6 * top)], ['mane2', a * 0.8], ['head', 0.6 * top]]; };
const tailW = (u) => chainW('tail', TAIL_JOINTS, 'body', u);

// ---- the parts ------------------------------------------------------------------------------------------------------

export function build() {
  const S = sculpture(RAMPS);
  const R = rng(2207);
  const jit = (a) => (R() * 2 - 1) * a;
  torso(S); legs(S, R); feet(S); cloth(S); gauntlets(S); head(S); mane(S, R, jit); tail(S, R, jit); smoke(S);
  return S.finish({ aoGain: 0.8, lift: 0.14, cull: 0.004 });
}

/** Three claw scars over the left of the chest, pale and thin. */
const scar = (p) => {
  if (p[1] > -1 || p[2] > 25.8 || p[2] < 19.6) return 0;
  let k = 0;
  for (const [i, x0] of [1.6, 3.0, 4.3].entries()) {
    const d = Math.abs((p[0] - x0 + 0.4) - (p[2] - 23 + i * 0.4) * 0.62); const e = Math.abs(p[2] - 23 + i * 0.5);
    k = Math.max(k, ss(0.3, 0.14, d) * ss(2.1, 1.3, e));
  }
  return k;
};

function torso(S) {
  const f = field([-16.5, -7, 14.5], [16.5, 7, 30], 0.25);
  f.add(ell([6.3, 4.2, 4.6], [0, 0.8, 24.2]));
  f.add(ell([4.9, 3.7, 4.6], [0, 0.8, 18.6]), 2.2);
  f.add(both(ell([2.4, 2.7, 4.0], [4.9, 1.6, 23.2])), 1.4);                               // lats
  f.add(cone([0, 0.8, 26], [0, -1.6, 29.0], 3.6, 3.2), 1.6);
  f.add(both(cone([1.6, 1.6, 28.4], [6.6, 1.0, 26.8], 2.0, 1.8)), 1.4);                    // traps
  f.add(both(ell([3.1, 1.5, 2.2], [2.75, -2.6, 24.6])), 0.6);                             // pecs
  f.add(both(ell([1.6, 2.2, 2.3], [3.5, -0.6, 20.2])), 1.2);
  for (const [i, z] of [21.6, 19.9, 18.2].entries()) f.add(both(ell([1.3 - i * 0.04, 0.85, 0.9], [1.3, -2.75 + i * 0.05, z])), 0.22);
  for (let i = 0; i < 3; i++) f.add(both(ell([0.8, 1.3, 0.55], [5.0 - i * 0.3, -1.5 + i * 0.1, 22.4 - i * 1.15])), 0.7);
  f.add(both(ell([1.6, 1.0, 2.8], [2.0, 4.6, 21.6])), 0.8);                                // the back's long muscles
  f.add(both(ell([2.4, 1.0, 2.0], [3.4, 4.4, 25.0])), 0.8);
  for (const s of SIDES) {
    const a = J.shoulder[s]; const b = J.elbow[s]; const k = sideOf(s);
    const ax = unit(sub(b, a)); const front = across(sub(J.wrist[s], b), ax);
    const B = [front, cross(ax, front), ax];
    f.add(ell([2.9, 3.1, 3.0], add(a, [k * 0.5, 0, 0.3])), 0.12);                         // delt
    f.add(cone(a, b, 2.3, 1.9), 0.8);
    f.add(ell([1.65, 1.95, 2.6], add(lerp3(a, b, 0.62), mul(front, 1.0)), B), 0.14);       // biceps
    f.add(ell([1.6, 1.9, 2.9], add(lerp3(a, b, 0.55), mul(front, -1.0)), B), 0.14);
    f.add(cone(b, lerp3(b, J.wrist[s], 0.7), 2.1, 2.3), 0.5);
  }
  f.sub(cone([0, -4.0, 22.8], [0, -3.8, 26.2], 0.3, 0.5), 0.7);
  f.sub(cone([0, 5.6, 17.5], [0, 5.6, 27], 0.3, 0.5), 0.9);                                // the spine
  S.surface('torso', f, {
    tris: 2300, crease: 0.9, ao: 0.26, whole: true,
    paint: (p, n, { cav, ridge }) => {
      const sc = scar(p);
      if (sc > 0.4) return { m: 'cream', s: 0.55 + 0.35 * sc };
      return { m: 'fur', s: 0.8 - 1.25 * cav + 0.3 * (ridge - 0.2) + 0.12 * ss(0, -0.9, n[1]) - 0.16 * ss(0.1, 1, n[1]) - 0.26 * ss(0.1, -0.9, n[2]) + 0.05 * Math.sin(p[2] * 5 + p[0] * 2) * ss(1.5, 0, Math.abs(ridge)) };
    },
    skin: bodyW,
  });
}

function legs(S, R) {
  const f = field([-13, -7.5, 1.8], [13, 7, 18.2], 0.25);
  f.add(ell([5.4, 4.0, 3.2], [0, 1.0, 15.4]));
  for (const s of SIDES) {
    const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; const o = sideOf(s);
    f.add(cone(add(h, [o * 0.4, 0, 0]), k, 3.4, 2.7), 1.3);
    f.add(ell([2.4, 1.9, 3.5], add(lerp3(h, k, 0.56), [o * 0.5, -1.2, 0.1]), [unit([1, 0, 0.5 * o]), [0, 1, 0], unit([-0.5 * o, 0.35, 1])]), 0.5);   // the thigh's front
    f.add(ell([1.5, 2.6, 2.9], add(lerp3(h, k, 0.5), [o * 1.9, 0.4, 0.2])), 0.6);
    f.add(ell([1.6, 1.1, 1.5], add(k, [0, -1.7, 0.1])), 0.5);                              // the kneecap
    f.add(cone(k, a, 2.5, 1.7), 0.8);
    f.add(ell([1.8, 1.7, 2.6], add(lerp3(k, a, 0.3), [o * 0.2, 1.3, 0])), 0.6);            // the calf
    f.add(cone(a, add(a, [0, -0.6, -2.0]), 1.75, 1.9), 0.8);
  }
  S.surface('legs', f, {
    tris: 1560, crease: 1.1, ao: 0.6,
    paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.76 - 1.2 * cav + 0.35 * (ridge - 0.2) + 0.12 * ss(0, -0.9, n[1]) - 0.12 * ss(0.1, 1, n[1]) + 0.03 * Math.sin(p[2] * 9 + p[0] * 2) * Math.sin(p[0] * 5 + p[1] * 4) - 0.2 * ss(7, 3, p[2]) }),
    skin: legW,
  });
  // tufts off the calves and the outside of the thighs
  for (const s of SIDES) {
    const o = sideOf(s); const k = J.knee[s]; const a = J.ankle[s];
    for (let i = 0; i < 4; i++) {
      const c = lerp3(k, a, 0.12 + i * 0.2); const dir = unit([o * (0.3 + 0.25 * i), 0.8 - 0.15 * i, -0.8]);
      clump(S, `calf ${s}.${i}`, { root: add(c, [o * (0.6 + 0.3 * i), 1.7 - i * 0.35, 0.2]), dir, end: unit(add(dir, [0, 0.2, -0.6])), out: across([o * 0.4, 1, 0.2], dir), L: 2.8, W: 0.85, seg: 5, base: 0.4, tone: -0.12, skin: () => [[`shin${s}`, 1]] }, R, 2);
    }
  }
}

function feet(S) {
  const foot = field([-5.4, -8, -0.6], [5.4, 4.4, 5.4], 0.2);
  foot.add(cone([0, 0.2, 4.6], [0, 0.1, 2.0], 1.8, 2.0));
  foot.add(ell([2.7, 3.2, 1.8], [0, -1.6, 1.7]), 1.2);
  for (const o of [-2.4, -0.8, 0.8, 2.4]) foot.add(ell([1.0, 1.8, 1.15], [o * 1.05, -4.0 + Math.abs(o) * 0.32, 1.15], [unit([1, o * 0.1, 0]), unit([-o * 0.1, 1, 0]), [0, 0, 1]]), 0.12);
  foot.sub(rbox([7, 9, 3], [0, 0, -3], 0.05), 0.25);
  const claws = field([-4.4, -8.6, -0.4], [4.4, -3.6, 2.4], 0.13);
  for (const o of [-2.4, -0.8, 0.8, 2.4]) { const y = -5.1 + Math.abs(o) * 0.32; claws.add(cone([o * 1.12, y, 1.35], [o * 1.22, y - 1.3, 1.0], 0.5, 0.36), 0.1); claws.add(cone([o * 1.22, y - 1.3, 1.0], [o * 1.26, y - 2.1, 0.2], 0.36, 0.08), 0.12); }
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 20 * DEG;
    const place = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], 1.08);
    const skin = (p) => { const w = ss(5.4, 3.2, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; };
    S.surface(`foot ${s}`, foot, { tris: 440, place, skin, crease: 0.8, ao: 0.6, paint: (p, n, { cav }) => ({ m: 'fur', s: 0.62 - 1.1 * cav + 0.2 * n[2] + 0.1 * ss(-2, -4.5, p[1]) }) });
    S.surface(`claws ${s}`, claws, { tris: 220, place, skin, ao: 0.3, paint: (p) => ({ m: 'cream', s: mix(0.45, 1, ss(-4.6, -6.0, p[1])) }) });
  }
}

/** The red cloth: a wound belt, a loincloth draped over both thighs and round the back, a knot and two loose ends. */
function cloth(S) {
  const fold = (t, a) => Math.sin(t * 11 + Math.sin(a * 2) * 2.0 + a) * 0.5 + 0.5;
  S.sweep('belt', {
    pts: [[0, 0.8, 15.9], [0, 0.8, 17.4], [0, 0.8, 18.9]], seg: 6, sides: 24, up: [0, -1, 0],
    width: (t) => 5.5 + 0.55 * Math.sin(Math.PI * t) ** 0.5 + 0.35 * (1 - t), thick: (t) => 4.35 + 0.5 * Math.sin(Math.PI * t) ** 0.5 + 0.3 * (1 - t),
    bump: (t, a) => 0.04 * fold(t, a), paint: ({ t, a }) => ({ m: 'red', s: 0.44 + 0.42 * fold(t, a) }), skin: () => [['body', 1]],
  });
  // the drape: a flared shell with folds; its hem opens at the front, hangs lowest over the outer thighs
  const hem = (a) => { const f = Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))); return spline1([16.6, 15.2, 11.6, 10.4, 11.4, 11.0, 10.2], f / Math.PI) + 0.35 * Math.sin(a * 13) + 0.3 * Math.sin(a * 5 + 1); };
  const shell = {
    d: (x, y, z) => {
      const q = clamp((17.4 - z) / 7, 0, 1);
      const a = Math.atan2((y - 0.8) * 1.15, x);
      const wob = (0.2 + 0.7 * q) * Math.sin(a * 11 + 1.2 * Math.sin(a * 2) + z * 0.2) + 0.3 * q * Math.sin(a * 19 + 2);
      const rx = 5.5 + 6.6 * q ** 0.5 + wob; const ry = 4.7 + 4.3 * q ** 0.5 + wob;
      const r = Math.hypot(x / rx, (y - 0.8) / ry);
      const k = Math.hypot(x, y - 0.8) / Math.max(r, 1e-6);
      return Math.max((Math.abs(r - 1) * k) * 0.86 - 0.3, (hem(a) - z) * 0.8, z - 17.4);
    }, lo: [-14, -10.4, 9.2], hi: [14, 11, 17.8],
  };
  const f = field([-14.2, -10.6, 9], [14.2, 11.2, 18], 0.25);
  f.add(shell);
  S.surface('loincloth', f, {
    tris: 1300, crease: 1.0, ao: 0.7, error: 0.08,
    paint: (p) => {
      const a = Math.atan2((p[1] - 0.8) * 1.15, p[0]); const q = clamp((17.4 - p[2]) / 7);
      const w = Math.sin(a * 11 + 1.2 * Math.sin(a * 2) + p[2] * 0.2);
      return { m: 'red', s: 0.6 + (0.12 + 0.16 * q) * w + 0.05 * Math.sin(a * 29 + p[2]) - 0.06 * q };
    },
    skin: (p) => { const s = p[0] > 0 ? 'L' : 'R'; const w = 0.92 * ss(17.2, 13.6, p[2]) * ss(0.8, 4.5, Math.abs(p[0])) * mix(0.45, 1, ss(7, 1, p[1])); return [['body', 1 - w], [`leg${s}`, w]]; },
  });
  const k = field([-3.6, -7.2, 15], [3.6, -2.6, 20.4], 0.17);
  k.add(ell([1.15, 1.0, 1.35], [0, -5.05, 17.5]));
  k.add(both(cone([0.7, -5.0, 17.9], [2.3, -4.7, 18.3], 0.45, 0.8)), 0.25);
  k.sub(cone([-0.5, -6.1, 16.7], [0.4, -6.1, 18.6], 0.15, 0.15), 0.3);
  S.surface('knot', k, { tris: 340, crease: 0.6, paint: (p, n, { cav, ridge }) => ({ m: 'red', s: 0.86 - 0.7 * cav + 0.15 * ridge }), skin: () => [['body', 1]] });
  SASH.forEach((pts, i) => S.sweep(`sash end ${i + 1}`, {
    pts, seg: 12, sides: 6, up: [0, -1, 0.2], round: 0.3, width: (t) => mix(0.6, 1.55, ss(0, 0.4, t)) + 0.15 * Math.sin(t * 9 + i * 2), thick: 0.28,
    paint: ({ t, side: x, top }) => ({ m: 'red', s: 0.78 + 0.22 * Math.sin(x * 5 + t * 4 + i) - (top < -0.1 ? 0.35 : 0) }),
    skin: (p, { t }) => { const w = ss(0.05, 0.4, t); const b = ss(0.4, 0.85, t); return [['body', 1 - w], ['sash1', w * (1 - b)], ['sash2', w * b]]; },
  }));
}

function gauntlets(S) {
  // the fist in its own frame (GLOVE): plated fingers, the ember knuckles on the back edge
  const fist = field([-3.2, -2.2, -3.0], [3.6, 4.6, 2.6], 0.12);
  fist.add(rbox([1.95, 1.7, 1.3], [0, 1.3, 0], 0.6));
  fist.add(rbox([1.75, 1.2, 0.35], [0, 1.0, 1.35], 0.25), 0.1);
  const X = (i) => 1.5 - i * 1.0;
  for (let i = 0; i < 4; i++) {
    const y = 3.15 - Math.abs(i - 1.3) * 0.12;
    const g = [rbox([0.47, 0.62, 0.62], [X(i), y - 0.05, 0.62], 0.26), rbox([0.45, 0.6, 0.72], [X(i), y + 0.14, -0.72], 0.24), rbox([0.43, 0.95, 0.5], [X(i), y - 0.75, -1.65], 0.22)];
    for (const q of g) fist.add(q, 0.03);
  }
  for (let i = 0; i < 3; i++) fist.sub(cone([X(i) - 0.5, 3.9, 1.2], [X(i) - 0.5, 3.95, -1.6], 0.09, 0.09), 0.08);
  fist.add([rbox([0.6, 0.9, 0.6], [2.25, 1.6, -0.5], 0.3, [unit([1, 0.2, 0]), unit([-0.2, 1, 0]), [0, 0, 1]]), rbox([0.55, 0.85, 0.55], [2.35, 2.9, -0.95], 0.28, [unit([1, -0.2, 0.2]), unit([0.2, 1, -0.3]), unit([-0.2, 0.3, 1])])], 0.04);
  const studs = field([-2.4, 2.0, 0.4], [2.4, 4.8, 2.4], 0.11);
  for (let i = 0; i < 4; i++) studs.add(ell([0.42, 0.42, 0.42], [X(i), 3.5 - Math.abs(i - 1.3) * 0.12, 1.12]));
  // the cuff: a lathe of rings, flaring to its rim
  const prof = [[0, 1.55], [0.08, 1.85], [0.2, 1.95], [0.24, 1.85], [0.42, 2.12], [0.46, 2.28], [0.56, 2.3], [0.6, 2.12], [0.7, 2.4], [0.76, 2.9], [0.86, 2.98], [0.88, 2.8], [0.92, 2.7], [0.94, 2.45], [1, 2.05]];
  const pf = (t) => { for (let i = 1; i < prof.length; i++) if (t <= prof[i][0]) return mix(prof[i - 1][1], prof[i][1], (t - prof[i - 1][0]) / (prof[i][0] - prof[i - 1][0])); return prof.at(-1)[1]; };
  for (const s of SIDES) {
    const g = GLOVE[s]; const hand = () => [[`hand${s}`, 1]];
    S.surface(`fist ${s}`, fist, {
      tris: 900, place: g, skin: hand, crease: 0.5, error: 0.02, ao: 0.6,
      paint: (p, n, { cav, ridge }) => {
        const hot = Math.min(...[0, 1, 2, 3].map((i) => Math.hypot(p[0] - X(i), p[1] - 3.4, p[2] - 1.0)));
        if (hot < 0.68) return { m: 'ember', s: 0.35, glow: 0.25 };
        return { m: 'iron', s: 0.62 - 1.1 * cav + 0.7 * (ridge - 0.12) + 0.14 * n[0] + 0.06 * Math.sin(p[1] * 9 + p[2] * 7) };
      },
    });
    S.surface(`embers ${s}`, studs, { tris: 200, place: g, skin: hand, ao: 0, paint: (p, n) => ({ m: 'ember', s: 0.5 + 0.5 * ss(-0.2, 0.9, n[2] * 0.6 + n[1] * 0.6), glow: 0.75 }) });
    S.sweep(`cuff ${s}`, {
      pts: [[0, -2.5, 0], [0, -0.9, 0], [0, 0.7, 0]].map((p) => g.p(p)), seg: 18, sides: 16, up: g.n([0, 0, 1]), width: (t) => pf(t) * 2.1, ao: 0.6,
      paint: ({ t, a }) => {
        const band = (t > 0.44 && t < 0.58) || (t > 0.72 && t < 0.87) || (t > 0.89 && t < 0.93);
        const gold = (t > 0.6 && t < 0.66) || (t > 0.2 && t < 0.25);
        const w = 0.05 * Math.sin(a * 7 + t * 30);
        return gold ? { m: 'gold', s: 0.62 + w } : { m: 'iron', s: (band ? 0.84 : 0.34) + w + (t > 0.95 ? -0.2 : 0) };
      },
      skin: (p, { t }) => { const w = ss(0.1, 0.35, t); return [[`fore${s}`, 1 - w], [`hand${s}`, w]]; },
    });
    // smoke and flame curling off the outer rim: one up, one under it
    const curl = (name, pts, W, seg = 16, phase = 0) => S.sweep(name, {
      pts: pts.map((p) => g.p(p)), seg, sides: 6, up: g.n([0, -1, 0]), round: 0.6, occludes: false, ao: 0,
      width: (t) => W * (0.35 + 0.65 * Math.sin(Math.PI * clamp(t * 0.8 + 0.18)) ** 0.8) * (1 - 0.94 * ss(0.62, 1, t)), thick: (t) => 0.62 * W * (1 - 0.9 * ss(0.6, 1, t)),
      paint: ({ t, side: x }) => {
        const fl = ss(0.35, 0.95, Math.abs(x + 0.35 * Math.sin(t * 12 + phase))) * ss(0.95, 0.5, t) + ss(0.22, 0, t);
        return fl > 0.45 ? { m: 'ember', s: 0.5 + 0.35 * fl, glow: 0.4 * fl } : { m: 'smoke', s: 0.85 - 0.45 * t + 0.1 * x };
      },
      skin: (p, { t }) => { const w = ss(0.05, 0.6, t); return [[`hand${s}`, 1 - w], [`wisp${s}`, w]]; },
    });
    curl(`wisp up ${s}`, [[1.2, 1.4, 2.2], [2.2, 1.2, 2.7], [3.0, 0.9, 2.5], [3.6, 0.7, 1.9], [4.3, 0.5, 1.9], [4.6, 0.3, 2.6], [5.3, 0.1, 2.7]], 0.62, 18, 0.4);
    curl(`wisp low ${s}`, [[-1.4, 1.5, 2.2], [-2.5, 1.3, 2.2], [-3.2, 1.0, 1.4], [-3.4, 0.8, 0.4], [-3.0, 0.6, -0.5], [-3.4, 0.5, -1.2]], 0.55, 16, 2);
  }
}

function head(S) {
  const at = { place: headPlace, whole: true, skin: () => [['head', 1]] };
  const M = both;
  const f = field([-5.6, -8, -4.4], [5.6, 5, 5.4], 0.14);
  f.add(ell([3.5, 3.6, 3.1], [0, 0.6, 0.4]));
  f.add(cone([0, -1.9, 1.35], [0, -5.0, 0.15], 1.25, 0.85), 1.0);                             // the long flat nose
  f.add(M(ell([1.55, 1.65, 1.3], [1.0, -4.5, -1.15])), 0.35);                                // the muzzle's two pads
  f.add(M(ell([0.7, 0.55, 0.45], [0.55, -5.65, 0.02])), 0.3);                                // the nose leather's wings
  f.add(M(cone([2.0, -3.0, -0.7], [3.9, 0.2, 0.3], 1.0, 1.1)), 0.8);                          // cheeks
  f.add(M(cone([0.55, -4.35, 1.2], [2.5, -3.2, 1.8], 0.5, 0.74)), 0.4);
  f.add(M(cone([2.5, -3.2, 1.8], [3.9, -1.3, 2.6], 0.74, 0.3)), 0.4);                         // the scowl
  f.add(M(cone([0.5, -2.6, 2.3], [2.4, -1.0, 2.9], 0.9, 0.9)), 0.9);
  f.sub(M(ell([1.28, 0.95, 0.4], [2.0, -3.75, 0.66], tiltEye())), 0.2);
  f.sub(M(cone([0.35, -5.2, 1.55], [0.3, -4.4, 2.1], 0.1, 0.1)), 0.3);                        // the frown's furrows
  for (let i = 0; i < 2; i++) f.sub(M(cone([0.95, -4.9 + i * 0.7, 0.35 + i * 0.25], [2.2, -4.6 + i * 0.7, -0.25 + i * 0.3], 0.07, 0.05)), 0.25);   // the snarl
  f.sub(rbox([4.6, 5, 1.6], [0, -4.4, -3.85], 0.2), 0.12);                                    // the mouth's roof
  f.sub(M(cone([1.5, -5.4, -2.35], [2.9, -3.0, -1.75], 0.3, 0.5)), 0.2);                       // the lip pulled up off the teeth
  f.sub(cone([0, -6.4, -0.55], [0, -6.0, -2.2], 0.1, 0.1), 0.25);
  S.surface('head', f, {
    ...at, tris: 2300, crease: 0.7, error: 0.03, colour: 1.1,
    paint: (p, n, { cav, ridge }) => {
      const T = tiltEye(); const q = [Math.abs(p[0]) - 2.0, p[1] + 3.4, p[2] - 0.72];
      const e = Math.hypot(dot(T[0], q) / 1.38, dot(T[1], q) / 1.7, (dot(T[2], q) + 0.04) / 0.52);
      if (e < 1) return { m: 'ink', s: 0.3 };
      if (p[2] < -2.05 && n[2] < -0.6) return { m: 'mouth', s: 0.3 };
      const nose = Math.max((Math.abs(p[0]) - 0.22) / 1.45 + (0.45 - p[2]) * 0.38, (p[2] - 0.42) * 2, (-0.75 - p[2]) * 3, (p[1] + 5.0) * 1.6);
      if (nose < 0.62) return { m: 'nose', s: 0.6 - 0.5 * cav + 0.35 * n[2] };
      const lash = ss(1.5, 1.0, e) * 0.35;
      const brow = Math.hypot((Math.abs(p[0]) - 2.5) / 1.35, (p[2] - 2.15 - (Math.abs(p[0]) - 2.5) * 0.45) / 0.42);
      const muzzle = Math.hypot(p[0] / 2.9, (p[1] + 4.9) / 2.4, (p[2] + 1.55) / 1.75);
      if (muzzle < 1) return { m: 'cream', s: 0.95 - 0.9 * cav + 0.1 * ridge - 0.2 * ss(0.75, 1, muzzle) };
      if (brow < 1 && n[1] < 0.2) return { m: 'cream', s: 0.8 - 0.5 * cav };
      return { m: 'fur', s: 0.84 - 1.0 * cav + 0.25 * (ridge - 0.2) - lash + 0.06 * ss(1, 0, Math.abs(p[0])) };
    },
  });
  // the jaw: its own joint; cream, with a tuft of beard under it
  const j = field([-4, -7, -5.6], [4, 3, -1.2], 0.15);
  j.add(cone([0, 0.4, -2.95], [0, -3.8, -3.2], 1.7, 1.4));
  j.add(M(cone([2.5, 0.4, -2.4], [1.0, -4.3, -3.0], 0.9, 0.75)), 0.5);
  j.add(ell([1.45, 1.05, 0.95], [0, -4.6, -3.5]), 0.5);
  j.sub(rbox([4.2, 6, 1.0], [0, -3, -1.32], 0.1), 0.1);
  j.sub(cone([0, -0.5, -2.5], [0, -4.2, -2.55], 0.95, 0.75), 0.2);
  S.surface('jaw', j, {
    place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 560, crease: 0.6,
    paint: (p, n, { cav }) => (n[2] > 0.45 && Math.hypot(p[0] / 1.5, (p[1] + 2.4) / 3.0) < 1 ? { m: 'mouth', s: 0.6 } : { m: 'cream', s: 0.86 - 0.8 * cav - 0.3 * ss(-3.4, -1.5, p[1]) }),
  });
  S.sweep('tongue', {
    pts: [[0, -0.8, -2.7], [0, -2.4, -2.55], [0, -3.8, -2.6], [0, -4.4, -2.8]].map((p) => headPlace.p(p)), seg: 5, sides: 6, up: [0, 0, 1], whole: true, ao: 0.3,
    width: (t) => 0.95 * Math.sqrt(1 - 0.92 * t ** 3), thick: 0.2, paint: ({ side: x }) => ({ m: 'mouth', s: 0.75 + 0.25 * Math.abs(x) }), skin: () => [['jaw', 1]],
  });
  // gritted teeth along the lips' curve, the fangs longer
  const arc = (d) => [1.95 * Math.sin(d * DEG), -3.25 - 1.95 * Math.cos(d * DEG)];
  const row = (name, joint, list, z0, z1) => {
    const t = field([-3, -7, -4], [3, -2, -1.2], 0.1);
    for (const [d, L, r] of list) { const [x, y] = arc(d); t.add(cone([x, y, z0], [x * 1.01, y - 0.03, z0 + (z1 - z0) * L], r, L > 1.2 ? 0.06 : r * 0.72), 0.02); }
    S.surface(name, t, { place: headPlace, whole: true, skin: () => [[joint, 1]], tris: 36 * list.length, paint: (p, n, { cav }) => ({ m: 'cream', s: 1 - 0.7 * cav }), ao: 0.35 });
  };
  const sym = (l) => l.flatMap(([d, L, r]) => (d === 0 ? [[d, L, r]] : [[d, L, r], [-d, L, r]]));
  row('teeth', 'head', sym([[8, 1, 0.27], [35, 2.2, 0.36], [54, 1.1, 0.33], [74, 1, 0.3]]), -1.9, -2.42);
  row('lower teeth', 'jaw', sym([[7, 0.8, 0.22], [22, 1.9, 0.3], [47, 0.8, 0.3], [66, 0.8, 0.28]]), -2.75, -2.3);
  // narrow eyes: white, a red iris, a slit
  for (const s of SIDES) {
    const e = field([0.4, -5, -0.6], [3.7, -1.8, 2.0], 0.08);
    e.add(ell([1.06, 0.6, 0.31], [1.98, -3.28, 0.66], tiltEye()));
    S.surface(`eye ${s}`, e, {
      place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 130, ao: 0,
      paint: (p) => {
        const d = Math.hypot((p[0] - 1.78) / 0.44, (p[2] - 0.6) / 0.4);
        if (Math.hypot((p[0] - 1.74) / 0.13, (p[2] - 0.6) / 0.26) < 1) return { m: 'ink', s: 0 };
        return d < 1 ? { m: 'eye', s: 0.95 - 0.5 * d, glow: 0.8 } : { m: 'cream', s: 0.98, glow: 0.3 };
      },
    });
  }
  // round ears, half lost in the mane
  for (const s of SIDES) {
    const o = sideOf(s);
    const e = field([-2, -1.6, -1.8], [2, 1.6, 2], 0.16);
    e.add(ell([1.45, 0.7, 1.5], [0, 0, 0])); e.sub(ell([0.95, 0.7, 1.0], [0, -0.62, -0.05]), 0.2);
    const y = unit([-o * 0.45, 1, 0.1]); const z = across([o * 0.55, -0.1, 1], y);
    S.surface(`ear ${s}`, e, {
      place: placeAt(headPlace.p([o * 3.75, -0.9, 3.5]), [cross(y, z), y, z], 1.15), tris: 240, skin: () => [['head', 1]], ao: 0.5,
      paint: (p) => (Math.hypot(p[0] / 1.0, p[2] / 1.05) < 1 && p[1] < 0 ? { m: 'nose', s: 0.75 - 0.35 * ss(0.9, 0.2, Math.hypot(p[0], p[2])) } : { m: 'fur', s: 0.88 }),
    });
  }
}
/** The eye's own axes: turned out to the side of the head, its outer corner raised. */
function tiltEye() {
  const x = unit([0.88, 0.4, 0.34]);
  const y = across([0.4, -0.9, 0], x);
  return [x, y, cross(x, y)];
}

function mane(S, R, jit) {
  const C = [0, 0.6, 29.6]; const E = [5.4, 4.6, 5.3];
  const f = field([-8.5, -6, 18], [8.5, 9, 37], 0.32);
  f.add(ell(E, C));
  f.add(ell([5.8, 3.0, 4.6], [0, 3.6, 26.0]), 2);
  S.surface('mane mass', f, { tris: 700, error: 0.2, paint: (p) => ({ m: 'fur', s: p[1] > 1 ? 0.5 : 0.26 }), skin: (p) => (p[2] > 28.5 || p[1] < 0 ? headHairW(p, 0) : backHairW(p)) });
  // rows round the face, front to back: [angle from straight ahead, how many, splay, length, width, first angle]
  const rows = [
    [47, 14, 0.6, 4.2, 0.95, 0], [63, 13, 0.55, 6.6, 1.25, 13], [82, 12, 0.5, 8.4, 1.5, 0], [104, 10, 0.42, 9.4, 1.7, 16], [130, 8, 0.3, 9.0, 1.8, 0],
  ];
  rows.forEach(([th, n, splay, L0, W0, off], r) => {
    for (let i = 0; i < n; i++) {
      const a = ((i / n) * 360 + off + jit(5)) * DEG; const t = (th + jit(5)) * DEG;
      const sn = Math.sin(a); const cs = Math.cos(a);
      const below = sn < -0.62;
      if ((r > 2 && sn < -0.3) || (below && r > 1)) continue;
      const root = [C[0] + E[0] * Math.sin(t) * cs, C[1] - E[1] * Math.cos(t), C[2] + E[2] * Math.sin(t) * sn];
      const nrm = unit([(root[0] - C[0]) / E[0] ** 2, (root[1] - C[1]) / E[1] ** 2, (root[2] - C[2]) / E[2] ** 2]);
      const flow = unit([E[0] * Math.cos(t) * cs, E[1] * Math.sin(t), E[2] * Math.cos(t) * sn]);
      const low = ss(0.35, -0.45, sn); const high = ss(0.25, 0.95, sn);
      // out of the skin, then the wind: up and back over the crown with a flick at the tips, down along the cheeks
      const dir = unit(add(add(flow, mul(nrm, splay)), [cs * 0.1 + jit(0.1), 0, sn * 0.12 + jit(0.1)]));
      const end = unit(add(mul(dir, 0.4), [cs * 0.42 + jit(0.16), 1.15, 0.34 * high - 0.95 * low + jit(0.14)]));
      const L = L0 * (below ? 0.95 : 1) * (1 + 0.16 * high) * (1 + jit(0.16));
      flameClump(S, `mane ${r}.${i}`, {
        root, dir, end, out: across(add(nrm, [0, -0.25, 0]), dir), L, W: W0 * (1 + jit(0.14)), hook: mul([cs * mix(0.8, 0.35, ss(-0.3, 0.3, sn)), 0.08, mix(0, 1.1 + jit(0.4), ss(-0.2, 0.45, sn))], 0.17 * L), base: r > 2 ? 0.44 : 0.14, tone: jit(0.08) - 0.05 * (i % 2),
        seg: r < 1 ? 6 : 8, skin: (p, { t: u }) => headHairW(p, u),
      }, R, r === 0 ? 2 : 3);
    }
  });
  const H = (p) => headPlace.p(p); const D = (v) => headPlace.n(unit(v));
  const z0 = (d) => (d[2] > 0 ? 1.1 : 0.15);
  const tuft = (name, p, d, e, o, L, W, seg = 6, n = 2, skin = (q, { t }) => headHairW(q, t * 0.6)) => flameClump(S, name, { hook: mul(D([d[0], 0.2, z0(d)]), 0.14 * L), root: H(p), dir: D(d), end: D(e), out: across(D(o), D(d)), L, W, seg, depth: 0.45, tone: jit(0.05), skin }, R, n);
  // the forelock streaming back off the brow
  tuft('forelock 0', [0, -2.0, 3.0], [0, 0.1, 1], [0, 1.5, 0.45], [0, -1, 0.6], 8.4, 1.3, 9, 3);
  for (const m of [1, -1]) {
    tuft(`forelock 1 ${m}`, [1.2 * m, -1.7, 3.0], [0.35 * m, 0.1, 1], [0.35 * m, 1.4, 0.4], [0.3 * m, -1, 0.6], 7.8, 1.25, 8, 3);
    tuft(`forelock 2 ${m}`, [0.6 * m, -2.6, 2.7], [0.2 * m, 0, 1], [0.2 * m, 1.3, 0.5], [0.1 * m, -1, 0.5], 4.4, 0.85);
    tuft(`temple ${m}`, [2.6 * m, -1.3, 2.7], [0.7 * m, 0.1, 0.8], [0.7 * m, 1.4, 0.2], [0.5 * m, -1, 0.5], 6.4, 1.15, 8, 3);
    tuft(`cheek 1 ${m}`, [3.7 * m, -0.9, 0.6], [1 * m, 0.0, -0.1], [0.55 * m, 0.7, -0.8], [0.4 * m, -1, 0.2], 4.6, 1.15);
    tuft(`cheek 2 ${m}`, [3.4 * m, -1.3, -0.8], [0.9 * m, -0.05, -0.6], [0.3 * m, 0.3, -1], [0.5 * m, -1, 0.1], 4.6, 1.15);
    tuft(`scalp ${m}`, [1.0 * m, 0.9, 3.5], [0.1 * m, 0.3, 1], [0.15 * m, 1.2, 0.6], [0.1 * m, -1, 0.4], 6.0, 1.5);
  }
  // the beard: long locks off the jaw's underside and the cheeks, down onto the chest
  const beardW = (p, { t }) => { const w = ss(0.1, 0.7, t); return [['head', 0.75 * (1 - w)], ['jaw', 0.25 * (1 - w)], ['beard', w]]; };
  for (const [i, [x, y, z, L, W, fx]] of [
    [0, -3.4, -4.1, 4.6, 1.2, 0], [1.5, -2.9, -3.8, 4.2, 1.1, 0.1], [-1.5, -2.9, -3.8, 4.2, 1.1, -0.1],
    [0.8, -1.8, -4.0, 5.2, 1.3, 0.05], [-0.8, -1.8, -4.0, 5.2, 1.3, -0.05], [2.9, -1.6, -2.8, 5.0, 1.2, 0.3], [-2.9, -1.6, -2.8, 5.0, 1.2, -0.3], [3.6, -0.6, -1.7, 6.4, 1.35, 0.5], [-3.6, -0.6, -1.7, 6.4, 1.35, -0.5],
  ].entries()) tuft(`beard ${i}`, [x, y, z], [fx, -0.3, -1], [-fx * 0.5, 0.12, -1], [x * 0.25, -1, -0.1], L, W, 8, 3, beardW);
  // down the back: overlapping rows
  const back = [[34.4, 5, 3.6, 8.0], [31.4, 6, 5.2, 8.0], [27.0, 6, 5.4, 8.0]];
  back.forEach(([z, n, half, L0], r) => {
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1; const x = u * half + jit(0.35);
      const y = (z > 33 ? 4.0 : z > 30 ? 5.2 : 6.0) - 0.1 * x * x;
      const nrm = unit([x * 0.16, 1, 0.12]);
      const dir = unit([u * 0.42 + jit(0.1), (z > 33 ? 0.8 : z > 30 ? 0.6 : 0.42) - 0.12 * Math.abs(u), z > 33 ? -0.6 : -1]);
      flameClump(S, `back ${r}.${i}`, {
        root: [x, y - 0.5 + (r < 1 ? 0.4 : 0), z + jit(0.4)], dir, end: unit(add(dir, [u * 0.2 + jit(0.14), z > 30 ? 0 : 0.3, z > 30 ? -0.5 : 0.12])), out: across(nrm, dir), L: L0 * (1 - 0.14 * Math.abs(u) + jit(0.12)), W: 1.6 + jit(0.14), hook: [u * 0.8 + jit(0.4), 0.7, -0.1],
        base: r < 1 ? 0.62 : 0.46, depth: r < 1 ? 0.1 : 0.6, tone: jit(0.08) + 0.02, seg: 6, skin: (p) => backHairW(p),
      }, R, 3);
    }
  });
}

function tail(S, R, jit) {
  S.sweep('tail', {
    pts: TAIL, seg: 26, sides: 9, up: [0, 0.4, 1], width: (t) => spline1([1.9, 1.55, 1.3, 1.15, 1.05, 1.0, 0.7], t),
    paint: ({ t, a, n }) => ({ m: 'fur', s: 0.72 + 0.06 * Math.sin(t * 60 + Math.sin(a) * 2) + 0.14 * n[2] - 0.15 * ss(0.12, 0, t) }), skin: (p, { t }) => tailW(t),
  });
  for (let i = 0; i < 12; i++) {
    const u = mix(0.82, 1, i / 11); const c = tailAt(u); const tan = unit(sub(tailAt(u), tailAt(u - 0.03)));
    const a = i * 2.4 + 0.5; const e1 = across([0, 1, 0], tan); const e2 = cross(tan, e1);
    const s = unit(add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))));
    const dir = unit(add(tan, mul(s, 0.75 - 0.3 * (i / 11))));
    flameClump(S, `tuft ${i}`, { root: add(c, mul(s, 0.4)), dir, end: unit(add(add(tan, mul(s, -0.1)), [-0.5, 0, 0.45])), out: across(s, dir), L: mix(4.2, 6.2, i / 11) * (1 + jit(0.12)), W: 1.35, hook: [-0.9, 0, 0.7], depth: 0.4, base: 0.2, tone: jit(0.06), seg: 6, skin: (p, { t }) => tailW(Math.min(0.94, u + 0.05 * t)) }, R, 2);
  }
}

/** White smoke: a thick rope of three strands twisting round each other, thinning out into curls. */
function smoke(S) {
  const rope = (name, pts, R0, n, seg, skin, tw = 2.2) => {
    for (let k = 0; k < n; k++) {
      const ph = (k / n) * Math.PI * 2;
      const P = Array.from({ length: 19 }, (_, i) => {
        const t = i / 18; const c = spline(pts, t); const tan = unit(sub(spline(pts, Math.min(1, t + 0.02)), spline(pts, Math.max(0, t - 0.02))));
        const e1 = across([0, 0.3, 1], tan); const e2 = cross(tan, e1); const a = ph + t * tw * Math.PI * 2;
        const r = R0(t) * 0.62;
        return add(c, add(mul(e1, Math.cos(a) * r), mul(e2, Math.sin(a) * r)));
      });
      S.sweep(`${name} ${k}`, {
        pts: P, seg, sides: 8, up: [0, 0.2, 1], ao: 0.5, width: (t) => R0(t) * (k === 0 ? 0.82 : 0.66),
        bump: (t, a) => 0.13 * Math.sin(t * 38 + ph * 2 + Math.sin(a) * 1.5), paint: ({ t, n: nn, a }) => ({ m: 'smoke', s: 0.8 + 0.2 * nn[2] + 0.1 * Math.sin(t * 38 + ph * 2 + Math.sin(a) * 1.5) - 0.08 * k }),
        skin: (p) => skin(p),
      });
    }
  };
  // which stretch of the curve a point belongs to: the band lies on the chest, the rest streams
  const near = (pts, p) => { let b = 0; let m = 1e9; for (let i = 0; i <= 40; i++) { const d = sub(spline(pts, i / 40), p); const l = dot(d, d); if (l < m) { m = l; b = i / 40; } } return b; };
  const chain = (nm, pts, us) => (p) => {
    const u = near(pts, p); const names = ['chest', ...us.map((_, i) => `${nm}${i + 1}`)]; let i = 0; while (i < us.length && u > us[i]) i++;
    const lo = i === 0 ? 0 : us[i - 1]; const hi = i < us.length ? us[i] : 1; const f = i < us.length ? ss(0.3, 1.15, (u - lo) / (hi - lo)) : 0;
    return i < us.length ? [[names[i], 1 - f], [names[i + 1], f]] : [[names[i], 1]];
  };
  // puffs along a curve, blended into one billow and coloured by its own hollows
  const billow = (name, pts, R0, n, tris, skin, seed, box) => {
    const Q = rng(seed); const f = field(box[0], box[1], 0.27);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1); const c = spline(pts, t); const r = R0(t); const a = i * 2.4;
      f.add(cone(c, spline(pts, Math.min(1, t + 1 / n)), r * 0.72, R0(Math.min(1, t + 1 / n)) * 0.72), 0.6);
      f.add(ell([r * 0.78, r * 0.72, r * 0.74], add(c, [Math.cos(a) * r * 0.5, Math.sin(a * 1.3) * r * 0.35, Math.sin(a) * r * 0.5 + Q() * 0.2])), 0.28);
    }
    S.surface(name, f, { tris, crease: 1.3, ao: 0.4, error: 0.08, skin, paint: (p, m, { cav, ridge }) => ({ m: 'smoke', s: 0.86 - 1.1 * cav + 0.35 * (ridge - 0.25) + 0.12 * m[2] }) });
  };
  billow('scarf L', SCARF.L, (t) => spline1([0.35, 0.95, 1.35, 1.6, 1.9, 2.3, 2.1, 1.6, 1.0, 0.3], t), 30, 950, chain('scarfL', SCARF.L, [2 / 9, 4 / 9, 6 / 9]), 5, [[3, -6.5, 20.5], [23, 9.5, 40]]);
  billow('scarf puff', [[15.6, 5.6, 31.4], [18.6, 5.0, 30.2], [21.0, 4.6, 30.8], [21.4, 4.6, 32.6]], (t) => 1.1 - 0.75 * t, 9, 260, () => [['scarfL2', 0.4], ['scarfL3', 0.6]], 8, [[13, 2, 27.5], [23.5, 8, 34.5]]);
  billow('scarf R', SCARF.R, (t) => spline1([0.35, 0.9, 1.2, 1.35, 1.15, 0.75, 0.3], t), 20, 470, chain('scarfR', SCARF.R, [2 / 6, 4 / 6]), 6, [[-14, -6.5, 20], [-3, 3, 37]]);
  // behind the neck, over the mane
  rope('scarf back', [[-7.6, 0.2, 27.2], [-5.6, 5.4, 27.6], [-1.6, 8.4, 28.4], [3.0, 8.0, 29.4], [6.6, 4.8, 29.8], [8.6, 3.0, 29.8]], (t) => 1.15 + 0.3 * t, 2, 13, () => [['chest', 1]], 1.4);
}

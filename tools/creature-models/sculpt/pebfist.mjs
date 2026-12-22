// Pebfist (Rock / Fighting, the first of the stone boxers): a very small, very cross boxer of fired clay. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a bald egg of a head as big as its chest, blotched darker on the crown; brows that dive into a deep V over glaring brown
// eyes, a button of a nose, a mouth turned hard down, small round ears; a stocky body all muscle, drawn as pebbles set in clay: breast, a
// six-pack, broad traps and shoulder blades, two round buttocks; short thick arms; two round slate-grey gloves nearly the size of its head, one
// up beside the face, one out before the chest; bowed legs in a wide crouch on broad bare feet with four toes.
// The stance is the game's: facing -Y, crouched, gloves up.
//
// The face changes by swapping parts, each on its own joint: the eyes, their shut and happy lines, the frown, the grin and the open mouth.
import {
  DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, cell, sideOf, skinBy, snap } from './lib/kit.mjs';

const RAMPS = {
  clay: [[0, '#241008'], [0.18, '#4e2a1a'], [0.36, '#80502f'], [0.54, '#b07a4c'], [0.72, '#d6a470'], [0.88, '#f2cc9a'], [1, '#ffeac8']],
  glove: [[0, '#121618'], [0.2, '#2e3436'], [0.42, '#545c5e'], [0.62, '#7e8482'], [0.8, '#aeb0a8'], [0.92, '#dad8cc'], [1, '#fffcf2']],
  ink: [[0, '#120806'], [1, '#4a2c1e']],
  eye: [[0, '#1a0a04'], [0.4, '#5c2c10'], [0.7, '#a85c24'], [1, '#f0b060']],
  white: [[0, '#a88468'], [0.5, '#e8d4b8'], [1, '#fffaf0']],
  mouth: [[0, '#3c0c0c'], [0.5, '#96302a'], [1, '#ec8a74']],
};
const LIGHT = unit([-0.45, -0.5, 0.75]);

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -0.6, R: 0.6 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.6, 12.8], chest: [0, 0.6, 16.6], head: [0, -0.6, 23.0],
  hip: legAt([2.9, 0.6, 12.2], 0), knee: legAt([7.4, -2.4, 8.4], 0.6), ankle: legAt([8.2, 0.6, 2.9], 1),
  shoulder: { L: [5.9, 0.4, 20.8], R: [-5.9, 0.4, 20.8] }, elbow: { L: [11.2, -1.2, 15.6], R: [-11.2, -0.6, 16.4] }, wrist: { L: [9.8, -6.6, 16.0], R: [-13.0, -4.4, 20.6] },
};
const HC = [0, -1.4, 31.4]; const HR = [7.5, 7.2, 7.9];
/** The gloves' own frames: x across, y on from the forearm, z the back of the hand. */
export const GLOVE = Object.fromEntries(SIDES.map((s) => { const y = s === 'L' ? unit([-0.55, -0.8, 0.35]) : unit([-0.08, -0.4, 1]); const z = across(s === 'L' ? [0.6, -0.6, 0.75] : [-0.75, -0.35, 0.1], y); return [s, [cross(y, z), y, z]]; }));
const EYE = [3.15, 30.6]; const ER = [2.0, 1.75];
/** The eyes' frames: x across, y into the head, z up. */
export const EYES = Object.fromEntries(SIDES.map((s) => { const m = sideOf(s); const y = unit([-m * 0.34, 0.94, 0.03]); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const t = m * 6 * DEG; return [s, { at: [m * EYE[0], -7.55, EYE[1]], axes: [add(mul(x0, Math.cos(t)), mul(z0, Math.sin(t))), y, add(mul(z0, Math.cos(t)), mul(x0, -Math.sin(t)))] }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at }; J.mouth = [0, -7.6, 26.0];

// ---- skin weights ---------------------------------------------------------------------------------------------------

const TRUNK = [['body', ell([4.0, 3.2, 3.4], [0, 0.6, 12.6])], ['chest', ell([5.8, 3.8, 4.8], [0, 0.5, 19.2])]];
const LIMB = (s) => [[`leg${s}`, cone(J.hip[s], J.knee[s], 2.7, 2.3)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.1, 1.6)], [`foot${s}`, cone([J.ankle[s][0], J.ankle[s][1] + 0.6, 1.3], [J.ankle[s][0] + sideOf(s) * 1.2, J.ankle[s][1] - 3.2, 1.0], 1.7, 1.5)]];
const trunkW = skinBy([...TRUNK, ...SIDES.flatMap((s) => [[`leg${s}`, cone(J.hip[s], J.knee[s], 2.7, 2.3)]])], 1.8);
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  trunk(S); legs(S); arms(S); gloves(S); face(S, head(S));
  return S.finish({ aoGain: 0.58, lift: 0.12, cull: 0.003 });
}

/** Fired clay: a warm light, dark in the creases, blotched here and there. */
const clay = (tone = 0, lit = (n) => n, blot = 0.05) => (p, n, { cav, ridge }) => { const q = cell(p, 3.4, 12); return { m: 'clay', s: 0.56 + tone + 0.27 * dot(lit(n), LIGHT) - 0.85 * cav * (p[1] < -1 && Math.abs(p[0]) < 3.6 && p[2] > 12.6 && p[2] < 18.6 ? 0.4 : 1) + 0.3 * (ridge - 0.3) - blot * ss(0.5, 0.9, q.tone) * ss(0, 0.8, q.gap) }; };

function trunk(S) {
  const f = field([-8.4, -6, 8], [8.4, 6.4, 26], 0.18); const B = (r, x, y, z, k) => f.add(both(ell(r, [x, y, z])), k);
  f.add(ell([5.4, 3.6, 4.4], [0, 0.5, 19.4])); f.add(ell([4.0, 3.0, 3.6], [0, 0.6, 14.6]), 1.4); f.add(ell([4.3, 3.3, 2.7], [0, 0.6, 12.2]), 1.2); f.add(cone([0, 0.2, 21.6], [0, -0.4, 25], 3.4, 3.0), 1.0);
  B([2.75, 1.5, 2.0], 2.35, -2.55, 20.3, 0.16); f.add(both(cone([1.2, 1.6, 24.2], [5.6, 0.8, 21.8], 1.7, 1.5)), 0.4);                                                                 // breast, traps
  for (const [z, w] of [[17.3, 1.35], [15.6, 1.25], [13.9, 1.1]]) B([w, 0.95, 0.9], w * 0.92, -2.75 + (17.3 - z) * 0.05, z, 0.1);                                                    // six pebbles
  B([1.3, 2.1, 2.7], 3.3, -0.4, 16.0, 0.9); B([2.6, 1.5, 2.9], 2.7, 2.6, 19.8, 0.16); B([1.7, 1.3, 1.7], 1.5, 3.1, 16.2, 0.2); B([2.4, 2.1, 2.3], 2.05, 2.5, 12.4, 0.14);             // flanks, shoulder blades, small of the back, buttocks
  f.sub(cone([0, 4.3, 23], [0, 4.2, 15], 0.3, 0.3), 0.5); for (const s of SIDES) f.add(cone(J.hip[s], lerp3(J.hip[s], J.knee[s], 0.45), 2.9, 2.7), 0.35);
  S.surface('trunk', f, { tris: 2900, crease: 0.9, ao: 0.4, colour: 1.0, error: 0.03, skin: trunkW, paint: clay() });
}

function legs(S) {
  for (const s of SIDES) {
    const m = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const t = m * 24 * DEG; const axes = [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]; const Q = placeAt([a[0], a[1], 0], axes);
    const f = field([Math.min(0, m * 13.4), -8, -0.5], [Math.max(0, m * 13.4), 5, 16], 0.19); const C = (p, d) => add(p, d);
    f.add(cone(lerp3(h, k, 0.1), k, 2.9, 2.2)); f.add(ell([1.7, 1.6, 2.4], C(lerp3(h, k, 0.5), [m * 1.0, -1.1, 0.6])), 0.18); f.add(ell([1.5, 1.4, 2.0], C(lerp3(h, k, 0.62), [-m * 0.6, -1.4, -0.9])), 0.18);     // the thigh's two heads
    f.add(ell([1.75, 1.35, 1.6], C(k, [m * 0.25, -1.0, 0.2])), 0.12);                                                                                                                                       // the kneecap
    f.add(cone(k, a, 1.95, 1.45), 0.3); f.add(ell([1.7, 1.75, 2.3], C(lerp3(k, a, 0.35), [m * 0.3, 0.9, 0])), 0.25);                                                                                          // the calf
    f.add(cone(C(a, [0, 0, 0.2]), C(a, [0, 0.4, -1.4]), 1.5, 1.7), 0.6); f.add(ell([2.2, 3.1, 1.45], Q.p([0, -1.4, 1.25]), axes), 1.4); f.add(cone(C(a, [0, -0.3, 0.8]), Q.p([0, -2.4, 1.5]), 1.1, 1.1), 1.0); f.add(ell([1.4, 1.3, 1.2], Q.p([0, 1.6, 1.1]), axes), 0.4);
    for (const [i, r] of [[-1.5, 0.98], [-0.5, 0.82], [0.4, 0.76], [1.2, 0.68]]) f.add(cone(Q.p([m * i * 1.0, -3.6 + Math.abs(i + 0.6) * 0.22, 1.0]), Q.p([m * i * 1.12, -4.9 + Math.abs(i + 0.8) * 0.34, 0.82]), r * 0.95, r), 0.08);
    f.sub(rbox([20, 20, 3], [0, 0, -3], 0.05), 0.2);
    S.surface(`leg ${s}`, f, { tris: 1900, crease: 0.8, ao: 0.42, colour: 1.0, error: 0.03, whole: true, skin: skinBy([TRUNK[0], ...LIMB(s)], 1.5), paint: clay(0.0) });
  }
}

function arms(S) {
  for (const s of SIDES) {
    const m = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const u = unit(sub(e, a)); const y = unit(sub(w, e)); const o = across([m, -0.4, 0.5], u); const fr = across([0, -1, 0.2], u);
    const f = field([0, 1, 2].map((q) => Math.min(a[q], e[q], w[q]) - 4), [0, 1, 2].map((q) => Math.max(a[q], e[q], w[q]) + 4), 0.18);
    f.add(ell([2.7, 2.6, 2.6], add(a, [m * 0.5, 0, 0.2]))); f.add(cone(a, e, 1.9, 1.6), 0.2); f.add(ell([1.5, 1.5, 1.9], add(lerp3(a, e, 0.58), mul(fr, 1.0)), [across([1, 0, 0], u), cross(u, across([1, 0, 0], u)), u]), 0.16); f.add(ell([1.45, 1.45, 2.0], add(lerp3(a, e, 0.58), mul(fr, -0.9)), [across([1, 0, 0], u), cross(u, across([1, 0, 0], u)), u]), 0.16);
    f.add(ell([1.65, 1.65, 1.65], e), 0.15); const ox = across(o, y); f.add(cone(lerp3(e, w, 0.1), w, 1.9, 1.55), 0.2); f.add(ell([1.5, 1.4, 2.2], add(lerp3(e, w, 0.36), mul(ox, 0.9)), [ox, cross(y, ox), y]), 0.15); f.add(ell([1.4, 1.4, 2.1], add(lerp3(e, w, 0.38), mul(ox, -0.8)), [ox, cross(y, ox), y]), 0.15);
    S.surface(`arm ${s}`, f, { tris: 1150, crease: 0.8, ao: 0.42, colour: 1.0, error: 0.03, skin: skinBy([['chest', ell([4.6, 3.4, 4], [0, 0.5, 19.4])], [`arm${s}`, cone(a, e, 2.2, 1.7)], [`fore${s}`, cone(e, w, 1.8, 1.6)]], 1.4), paint: clay(0.02) });
  }
}

/** The gloves: a fat ball with a thumb laid along it, stitched where the fingers fold, a stiff cuff. */
function gloves(S) {
  const f = field([-6.4, -2.4, -6.4], [6.4, 11, 6.4], 0.2); f.add(ell([4.9, 4.9, 4.7], [0, 4.8, 0.1])); f.add(ell([4.5, 3.4, 3.4], [0, 6.4, -1.5]), 0.8);
  f.warp(f.lo, f.hi, (x, y, z, d) => (Math.abs(d) > 1 || z > 0.5 ? 0 : -0.42 * ss(0.5, -1.2, z) * (Math.exp(-(((y - 7.7 + 0.05 * x * x) / 0.42) ** 2)) + 0.7 * Math.exp(-(((y - 4.9 + 0.03 * x * x) / 0.36) ** 2)))));   // where the fingers fold under
  const th = field(f.lo, f.hi, 0.2); th.add(cone([3.4, 1.8, -2.4], [4.3, 5.2, -3.3], 1.75, 1.7)); th.add(ell([1.65, 1.5, 1.5], [3.9, 6.2, -3.5]), 0.5);
  const cu = field([-4.6, -3, -4.6], [4.6, 2.6, 4.6], 0.2); cu.add(cone([0, -0.9, 0], [0, 0.8, 0], 2.55, 3.0)); cu.sub({ lo: [-5, -3, -5], hi: [5, 3, 5], d: (x, y) => y + 1.5 }, 0.2); cu.add({ lo: [-3.4, -1.7, -3.4], hi: [3.4, -0.3, 3.4], d: (x, y, z) => Math.hypot(Math.hypot(x, z) - 2.6, y + 1.05) - 0.5 }, 0.1);
  for (const s of SIDES) {
    const G = GLOVE[s]; const fl = sideOf(s); const P = placeAt(J.wrist[s], [mul(G[0], fl), G[1], G[2]]); const hand = () => [[`hand${s}`, 1]];
    // a broad soft light, a hard one on top: leather over stone
    const hide = (tone) => (p, n, { cav, ridge }) => { const l = dot(P.n(n), LIGHT); return { m: 'glove', s: 0.46 + tone + 0.27 * l + 0.1 * ss(0.5, 0.62, l) + 0.15 * ss(0.95, 0.975, l) - 0.75 * cav + 0.2 * (ridge - 0.3) }; };
    S.surface(`glove ${s}`, f, { tris: 1100, place: P, crease: 0.9, ao: 0.35, colour: 1.2, whole: true, skin: hand, paint: hide(0) }); S.surface(`thumb ${s}`, th, { tris: 300, place: P, crease: 0.6, ao: 0.4, whole: true, skin: hand, paint: hide(0.03) });
    S.surface(`cuff ${s}`, cu, { tris: 320, place: P, crease: 0.5, ao: 0.4, whole: true, skin: hand, paint: hide(-0.12) });
  }
}

function head(S) {
  const f = field([-10, -11, 21], [10, 7.4, 40.4], 0.2);
  f.add(ell(HR, HC)); f.add(ell([6.2, 5.8, 4.6], [0, -1.9, 26.9]), 1.8); f.add(ell([3.4, 2.2, 1.8], [0, -5.6, 24.1]), 1.4);                                                       // the egg, the jaw, the chin
  f.add(both(ell([1.9, 1.2, 1.2], [4.0, -5.9, 27.6])), 1.6); f.add(both(ell([0.72, 0.6, 0.55], [0.72, -8.5, 28.15])), 0.4); f.add(ell([0.85, 1.0, 0.95], [0, -8.7, 28.5]), 0.6);        // cheeks, nose
  for (const s of SIDES) {
    const m = sideOf(s); const E = EYES[s]; f.add(ell([2.3, 1.3, 2.05], add(E.at, mul(E.axes[1], 0.75)), E.axes), 0.5);                                                           // the ball under the lid
    f.add(cone([m * 0.7, -8.45, 31.3], [m * 5.0, -6.55, 33.7], 1.25, 0.6), 0.6); f.add(cone([m * 0.9, -7.9, 33.0], [m * 2.8, -7.1, 34.7], 0.4, 0.2), 0.9);                          // the scowl, and the furrow over it
    f.sub(cone([m * 0.62, -8.9, 32.6], [m * 0.7, -8.3, 34.4], 0.16, 0.12), 0.25);
    f.add(ell([1.05, 1.3, 2.1], [m * 7.5, 0.3, 29.6], [unit([1, m * 0.5, 0]), unit([-m * 0.5, 0.95, 0.3]), unit([0, -0.3, 1])]), 0.25); f.sub(ell([0.95, 0.55, 1.15], [m * 8.3, -0.85, 29.8], [[1, 0, 0], unit([0, 0.95, 0.3]), unit([0, -0.3, 1])]), 0.3);  // ears
  }
  S.surface('head', f, {
    tris: 4200, crease: 0.9, ao: 0.35, colour: 1.3, error: 0.025, whole: true, skin: headW,
    paint: (p, n, i) => { const c = clay(0.03)(p, n, i); const v = Math.sin(p[0] * 0.75 + 1.1 * Math.sin(p[1] * 0.6 + 2)) + Math.sin(p[1] * 0.8 + 0.9 * Math.sin(p[2] * 0.7)) + 0.7 * Math.sin(p[2] * 0.9 + p[0] * 0.4 + 1); const top = Math.min(1, ss(33.5, 35.5, p[2]) + ss(1, 3, p[1]) * ss(27, 29, p[2])); return { ...c, s: c.s - 0.14 * top * ss(0.75, 1.0, v) }; },
  });
  return f;
}

function face(S, h) {
  const look = !!process.env.LOOK;   // a still look shows the open eyes and the frown only
  const line = (name, joint, pts, w, m = 'ink', s = 0.1) => S.sweep(name, { pts, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s }), skin: () => [[joint, 1]] });
  const on = (x, z, k = 0.05) => snap(h, [x, -8.4 + 0.06 * x * x, z], k);
  for (const s of SIDES) {
    const m = sideOf(s); const E = EYES[s]; const place = placeAt(E.at, E.axes);
    const lid = (x) => 0.95 + 0.44 * x * m;                                                                    // cut slanting by the brow
    const e = field([-2.4, -1.1, -2.2], [2.4, 1.1, 2.2], 0.1); e.add(ell([ER[0], 0.7, ER[1]], [0, 0, 0])); e.sub({ lo: [-3, -2, -2], hi: [3, 2, 3], d: (x, y, z) => (lid(x) - z) * 0.9 }, 0.1);
    S.surface(`eye ${s}`, e, {
      tris: 520, place, ao: 0, occludes: false, colour: 1.8, error: 0.02, skin: () => [[`eye${s}`, 1]],
      paint: (p) => {
        const r = Math.hypot(p[0] / ER[0], p[2] / ER[1]); const ix = p[0] + m * 0.3; const iz = p[2] + 0.12; const i = Math.hypot(ix / 1.12, iz / 1.2); if (r > 0.92 || p[2] > lid(p[0]) - 0.22) return { m: 'ink', s: 0.05 };
        if (Math.hypot((ix + 0.42) / 0.32, (iz - 0.32) / 0.34) < 1) return { m: 'white', s: 1, glow: 0.3 };
        if (i < 1) return { m: 'eye', s: i > 0.86 ? 0.05 : Math.hypot(ix / 0.55, iz / 0.6) < 1 ? 0.02 : mix(0.5, 0.95, ss(0.5, -1.0, iz)), glow: 0.06 };
        return { m: 'white', s: 0.9 - 0.35 * ss(0.2, 1.1, p[2] - 0.44 * p[0] * m) };
      },
    });
    if (look) continue;
    const at = (x, z) => add(place.p([x, 0, z]), mul(E.axes[1], -0.66 + 0.12 * x * x + 0.06 * z * z));
    line(`shut ${s}`, `shut${s}`, [[-1.8, 0.1 - m * 0.45], [-0.9, -0.5 - m * 0.2], [0, -0.68], [0.9, -0.5 + m * 0.2], [1.8, 0.1 + m * 0.45]].map(([x, z]) => at(x, z)), 0.3); line(`happy ${s}`, `happy${s}`, [[-1.7, -0.7], [-0.9, 0.2], [0, 0.55], [0.9, 0.2], [1.7, -0.7]].map(([x, z]) => at(x, z)), 0.32);
  }
  line('frown', 'frown', [[-2.3, 24.9], [-1.5, 25.9], [0, 26.25], [1.5, 25.9], [2.3, 24.9]].map(([x, z]) => on(x, z)), 0.27); line('lip', 'frown', [on(-0.8, 24.95), on(0, 24.8), on(0.8, 24.95)], 0.16, 'clay', 0.16);
  if (look) return;
  line('grin', 'grin', [[-2.5, 26.4], [-1.5, 25.4], [0, 25.05], [1.5, 25.4], [2.5, 26.4]].map(([x, z]) => on(x, z)), 0.27);
  // the open mouth: a dark D on the jaw, teeth above, a tongue below
  const c = on(0, 25.7, 0.0); const y = mul(h.grad(...c), -1); const z = across([0, 0, 1], y); const P = placeAt(c, [cross(y, z), y, z]); const o = field([-3, -1.2, -2.2], [3, 1.2, 1.8], 0.11); o.add(ell([2.2, 0.6, 1.7], [0, 0.05, -0.1])); o.sub(rbox([4, 3, 1], [0, 0, 1.85], 0.1), 0.25);
  S.surface('mouth', o, { tris: 460, place: P, ao: 0, occludes: false, colour: 2.2, skin: () => [['mouth', 1]], paint: (p) => (Math.hypot(p[0] / 1.95, (p[2] + 0.1) / 1.45) > 1 || p[2] > 0.76 ? { m: 'ink', s: 0.1 } : p[2] > 0.25 && Math.abs(p[0]) < 1.55 ? { m: 'white', s: 0.9 } : Math.hypot(p[0] / 1.25, (p[2] + 1.25) / 0.75) < 1 ? { m: 'mouth', s: 0.9 } : { m: 'mouth', s: 0.2 }) });
}

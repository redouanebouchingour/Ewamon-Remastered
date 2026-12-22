// Tidalfang (Dragon / Water, the sea dragon pup): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a slender turquoise pup covered in fine scales, with a sweet broad face, great dark eyes with a lilac light low in them, a
// smile, two ridged grey-teal horns and webbed fins for ears; a pale grey breast in plates; small arms with a fin along them and one
// long claw, two bird-like feet; a body that arches away behind it, falls in a loop to the ground on its left and comes round behind to its
// right, where the thin tail curls up like a fern, a pale fringe along the inside; over the back a great sail, mint above, lilac at its foot,
// on teal rays; and drops of water hanging in the air.
// The stance is the game's: facing -Y, upright on two feet, the loop and the sail to its left.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { claw, dragonEyes, eyeFrames, fangs, gums, halfAt, jawOf, lidOf, pair } from './budwing.mjs';
import { clawArm, sail } from './rexaloft.mjs';
import { coat, over } from './scalewisp.mjs';
import { SIDES, chainW, even, kit, mouthOf, sideOf, skinBy } from './lib/kit.mjs';

export const RAMPS = {
  skin: [[0, '#042c34'], [0.2, '#0a5458'], [0.4, '#128480'], [0.58, '#20aca2'], [0.76, '#48cfbe'], [0.9, '#8cecd6'], [1, '#ccfeee']],
  belly: [[0, '#3c3e54'], [0.35, '#74788e'], [0.65, '#a6a8b8'], [0.88, '#d0d0d8'], [1, '#f2f2f4']],
  mint: [[0, '#2a8c94'], [0.35, '#5cc8b8'], [0.65, '#9cecd2'], [0.88, '#c4fae4'], [1, '#ecfff6']],
  lilac: [[0, '#5a5890'], [0.4, '#8e8cc0'], [0.75, '#b8b6de'], [1, '#e0def4']],
  horn: [[0, '#1c4450'], [0.35, '#4a7c80'], [0.65, '#80aea8'], [1, '#c8e4d8']],
  water: [[0, '#1c4c9c'], [0.4, '#3c8cd4'], [0.75, '#7cc4f0'], [1, '#e8fbff']],
  eye: [[0, '#4a3c74'], [0.4, '#7c6cae'], [0.75, '#b0a2dc'], [1, '#e6dcfa']],
  bone: [[0, '#8cb0b0'], [1, '#fbffff']],
  ink: [[0, '#040c14'], [0.6, '#0a2836'], [1, '#1e5a68']],
  white: [[0, '#8c90b8'], [0.5, '#d8daee'], [1, '#ffffff']],
  mouth: [[0, '#4a0c18'], [0.5, '#a83440'], [1, '#f08a80']],
  tongue: [[0, '#b03c44'], [1, '#ffa49a']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const LEG = Object.fromEntries([['BL', 1, -0.7], ['BR', -1, 0.7]].map(([n, o, d]) => [n, { hip: [o * 2.7, 0.8, 11.0], knee: [o * 5.2, -2.4 + d * 0.5, 7.6], ankle: [o * 5.2, 1.2 + d, 3.7] }]));
export const HEAD = { at: [0, -5.4, 27.8], pitch: 2, k: 2.0 };
const c0 = Math.cos(HEAD.pitch * DEG); const s0 = Math.sin(HEAD.pitch * DEG);
const headPlace = placeAt(HEAD.at, [[1, 0, 0], [0, c0, s0], [0, -s0, c0]], HEAD.k);
export const EYE_R = [2.35, 1.0, 2.55];
export const EYES = eyeFrames(headPlace, [1.95, -1.95, 0.3], [0.56, -0.83, 0.12], -3);
/** The body behind the hips: [x, y, z, radius] over the arch, down the loop, round behind and into the fern at the tip. */
const LINE = even([[0, 1.6, 11.6, 2.6], [0.8, 6.0, 13.2, 3.3], [4.4, 10.4, 15.6, 3.5], [10.2, 12.2, 16.0, 3.4], [15.4, 11.2, 12.0, 3.15], [16.2, 10.0, 7.2, 2.95], [14.6, 10.6, 4.2, 2.8], [10.6, 12.4, 2.8, 2.6], [4.6, 15.0, 2.4, 2.3], [-2.6, 15.4, 2.1, 2.0], [-8.8, 12.6, 1.9, 1.7], [-14.0, 9.2, 3.2, 1.45], [-17.0, 7.2, 7.4, 1.2], [-15.6, 6.4, 12.0, 0.98], [-11.6, 6.0, 12.8, 0.78], [-9.8, 6.0, 10.0, 0.6], [-11.4, 6.0, 8.2, 0.3], [-12.8, 6.0, 9.2, 0.08]], 56);
export const TAIL_JOINTS = 8;
const tailAt = (u) => spline(LINE, u).slice(0, 3); const tailR = (u) => spline(LINE, u)[3];
export const J = {
  body: [0, 0.8, 11.2], chest: [0, -0.4, 14.0], head: [0, -2.6, 23.0], jaw: headPlace.p([0, -0.6, -1.4]), eye: { L: EYES.L.at, R: EYES.R.at },
  shoulder: { L: [3.2, -1.5, 18.2], R: [-3.2, -1.5, 18.2] }, elbow: { L: [6.4, -0.8, 15.2], R: [-6.6, -0.8, 15.6] }, wrist: { L: [7.0, -4.4, 16.6], R: [-8.2, -3.8, 18.2] },
  ear: { L: headPlace.p([2.6, 0.6, 0.6]), R: headPlace.p([-2.6, 0.6, 0.6]) }, sail: [4.0, 8.0, 18.0], sail2: [8.0, 11.0, 26.0],
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92)), drops: [[-12, -4, 16], [12, 4, 20]],
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const TRUNK = [['body', ell([3.2, 3.2, 3.2], [0, 0.8, 11.2])], ['chest', cone([0, -0.8, 14.8], [0, -1.6, 19.0], 3.2, 2.7)], ['head', cone([0, -3.2, 23.8], [0, -4.8, 27.0], 2.0, 3.4)]];
const LEGB = Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, 2.4, 1.8)], [`shin${n}`, cone(l.knee, l.ankle, 1.5, 1.1)], [`foot${n}`, cone(l.ankle, add(l.ankle, [0, -1.8, -2]), 1.2, 1.2)]]);
const bodyW = skinBy([...TRUNK, ...LEGB], 1.9); const trunkW = skinBy(TRUNK, 2.4); const headW = () => [['head', 1]]; const tailW = (u) => chainW('tail', TAIL_JOINTS, 'body', u);
const armBones = Object.fromEntries(SIDES.map((s) => [s, skinBy([['chest', ell([2.7, 2.8, 3.0], [sideOf(s) * 0.5, -1.0, 17.4])], [`arm${s}`, cone(J.shoulder[s], J.elbow[s], 1.4, 1.1)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.1, 0.9)]], 1.2)]));

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS);
  body(S); feet(S); head(S, K); tail(S, K); back(S, K); drops(S);
  for (const s of SIDES) {
    clawArm(S, s, { a: J.shoulder[s], e: J.elbow[s], w: J.wrist[s], bones: armBones[s], k: 0.8, size: 0.98, open: 0.14, cm: 'bone', cs: 0.66, spur: false, tris: [520, 420], hold: [0.6, 0.2, 0.7] });
    const o = sideOf(s); const e = J.elbow[s]; const w = J.wrist[s]; const d = unit(sub(e, lerp3(J.shoulder[s], w, 0.5)));
    // the fin along the forearm
    sail(S, K, `arm fin ${s}`, { roots: [lerp3(e, w, 0.0), lerp3(e, w, 0.35), lerp3(e, w, 0.75)], tips: [add(e, add(mul(d, 3.8), [o * 0.6, 0.6, -0.4])), add(lerp3(e, w, 0.3), add(mul(d, 3.4), [o * 1.4, 0.2, 0.2])), add(lerp3(e, w, 0.7), add(mul(d, 2.2), [o * 1.4, 0, 0.4]))], r: 0.3, cut: 0.3, reach: 0.9, face: [o * 0.3, -0.6, 0.7], tris: 120, nv: 4, nu: 5, seg: 5, sides: 5, s: 0.5, skin: () => [[`fore${s}`, 1]], paint: ({ v, rib }) => ({ m: 'mint', s: 0.3 + 0.5 * v - 0.16 * ss(0.12, 0, rib) }) });
  }
  return S.finish({ aoGain: 0.58, lift: 0.13, cull: 0.003 });
}

function body(S) {
  const f = field([-8.2, -8.2, 2.0], [8.2, 8.6, 29.4], 0.22);
  f.add(ell([3.3, 3.1, 4.0], [0, -1.0, 16.6])); f.add(ell([3.2, 3.2, 3.6], [0, 0.2, 12.2]), 2.0); f.add(cone([0, -1.4, 19.2], [0, -4.2, 26.6], 2.45, 2.2), 1.8); f.add(cone([0, 1.4, 12.0], [0.6, 5.2, 13.0], 3.0, 2.8), 1.6);
  for (const s of SIDES) f.add(ell([1.5, 1.6, 1.7], [sideOf(s) * 2.6, -1.2, 18.2]), 1.2);
  for (const l of Object.values(LEG)) {
    const o = Math.sign(l.hip[0]);
    f.add(ell([1.8, 2.6, 3.4], add(lerp3(l.hip, l.knee, 0.45), [o * 0.1, 0.2, 0.2]), [[1, 0, 0], unit([0, 1, 0.55]), unit([0, -0.55, 1])]), 0.7);
    f.add(cone(l.knee, l.ankle, 1.4, 0.95), 0.5); f.add(ell([1.1, 1.25, 1.7], add(lerp3(l.knee, l.ankle, 0.3), [0, 0.3, 0.1])), 0.4);
  }
  S.surface('body', f, { tris: 3200, crease: 1.0, ao: 0.4, whole: true, skin: bodyW, paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.54 + 0.2 * n[2] - 0.7 * cav + 0.24 * (ridge - 0.2) }) });
  // the grey breast: broad plates, split down the middle
  const wide = (z) => spline1([1.4, 2.1, 2.6, 2.7, 2.4, 2.0, 1.75, 1.7], clamp((z - 8.6) / 17)); const row = (x, z) => { const q = (z - 0.05 * x * x + 0.3) / 1.95; return 1 - (q - Math.floor(q)); };
  over(S, 'belly', f, { lo: [-3.4, -7.2, 7.6], hi: [3.4, 0.8, 26.4], h: 0.17, by: 0.14, keep: (x, y, z) => Math.max((Math.abs(x) - wide(z)) * 0.8, 8.4 - z, z - 25.6, y - 0.2), step: (x, y, z) => row(x, z), depth: 0.24, tris: 1600, skin: (p) => bodyW([p[0] * 0.5, p[1], p[2]]), paint: (p, n, { cav }) => { const r = row(p[0], p[2]); return { m: 'belly', s: 0.88 - 0.22 * r - 0.42 * ss(0.88, 0.97, r) - 0.36 * ss(0.05, 0, r) - 0.24 * ss(0.16, 0.04, Math.abs(p[0])) - 0.3 * cav - 0.18 * ss(13, 8.5, p[2]) - 0.14 * ss(23, 26, p[2]) }; } });
  coat(S, 'back scales', f, { axis: [[0, 3.6, 12.8], [0, 0.8, 13.6], [0, -0.8, 18.2], [0, -2.0, 21.4], [0, -3.4, 25.0]], rows: 17, around: [-126, 126], per: 9, up: [0, 1, 0.2], size: [0.52, 1.0], skin: trunkW, s: 0.68, keep: (p) => !(Math.abs(p[0]) > 3.0 && p[2] < 12.0) });
  for (const l of Object.values(LEG)) { const o = Math.sign(l.hip[0]); coat(S, `thigh scales ${o}`, f, { axis: [add(l.hip, [0, 1.4, 1.2]), lerp3(l.hip, l.knee, 0.6), add(l.knee, [-o * 0.4, -0.2, -0.6])], rows: 8, around: [-74, 74], per: 5, up: [o, 0, 0.1], size: [0.58, 1.1], skin: bodyW, s: 0.76, keep: (p) => Math.abs(p[0]) > 3.8 }); }
}

function feet(S) {
  const T = [-1.3, 0, 1.3];
  const f = field([-3.2, -5.2, -0.4], [3.2, 3.2, 5], 0.17); f.add(cone([0, 0.3, 4.0], [0, 0, 1.6], 0.7, 1.15)); f.add(ell([1.6, 1.7, 1.1], [0, -0.6, 1.05]), 0.7); for (const x of T) f.add(cone([x * 0.7, -1.1, 1.05], [x * 1.4, -3.8 + Math.abs(x) * 0.5, 0.7], 0.72, 0.56), 0.22); f.add(cone([0, 0.8, 1.0], [0, 2.2, 0.62], 0.7, 0.42), 0.3); f.sub(rbox([6, 8, 2], [0, 0, -2], 0.05), 0.15);
  const g = field([-3.4, -6.4, -0.2], [3.4, 4.2, 2], 0.12); for (const x of T) claw(g, [x * 1.4, -4.0 + Math.abs(x) * 0.5, 0.8], unit([x * 0.16, -1, 0]), 1.5, 0.45); claw(g, [0, 2.2, 0.7], [0, 1, 0], 1.1, 0.36);
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.ankle[0]); const a = o * 14 * DEG; const place = placeAt([l.ankle[0], l.ankle[1], 0], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], 1.04); const skin = (p) => { const w = ss(4.6, 2.8, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; };
    S.surface(`foot ${n}`, f, { tris: 420, place, skin, ao: 0.4, crease: 0.6, paint: (p, m, { cav }) => ({ m: 'skin', s: 0.5 - 0.75 * cav + 0.2 * m[2] }) });
    S.surface(`claws ${n}`, g, { tris: 120, place, skin, ao: 0.2, paint: (p, m) => ({ m: 'bone', s: 0.6 + 0.3 * m[2] }) });
  }
}

const lipZ = (x) => -1.42 + 0.085 * x * x;                        // a smile
function head(S, K) {
  const f = field([-4.4, -6.2, -3.8], [4.4, 4.0, 4.2], 0.115); const H = headPlace;
  f.add(ell([2.9, 2.75, 2.6], [0, 0.4, 0.6])); f.add(ell([2.75, 2.2, 1.7], [0, -0.3, -0.6]), 0.9);
  f.add(cone([0, -1.4, -0.5], [0, -3.7, -0.9], 1.8, 1.25), 0.9); f.add(ell([1.4, 0.8, 0.85], [0, -4.1, -0.75]), 0.5);
  f.add(cone([0, -1.2, 1.2], [0, -4.0, -0.2], 0.95, 0.6), 0.8);
  f.add(both(ell([0.3, 0.34, 0.26], [0.62, -4.6, -0.42])), 0.25); f.add(both(lidOf(EYES, EYE_R, HEAD.k)), 0.18);
  f.sub(both(ell([0.12, 0.28, 0.1], [0.66, -4.9, -0.38], [unit([1, 0.5, 0.5]), unit([-0.4, 1, 0]), unit([-0.5, -0.2, 1])])), 0.08);
  const yc = -1.75; const xc = halfAt(f, lipZ, yc) - 0.2;
  const mouth = mouthOf(f, { lipZ, xc, yc, yb: 0.1, deep: 1.35 }); mouth.carve(); const gum = gums(mouth, lipZ, 0.1);
  S.surface('head', f, {
    tris: 3200, place: H, whole: true, crease: 0.55, ao: 0.32, error: 0.02, colour: 1.3, skin: headW,
    paint: (p, n, { cav, ridge }) => {
      const inn = gum(p, n); if (inn) return inn;
      const a = Math.abs(p[0]); if (Math.hypot((a - 0.67) / 0.18, (p[1] + 4.76) / 0.3, (p[2] + 0.39) / 0.11) < 1) return { m: 'ink', s: 0.2 };
      const lid = Math.hypot((a - 1.95) / 1.25, (p[1] + 1.95) / 0.9, (p[2] - 0.3) / 1.35); if (lid < 1) return { m: 'skin', s: 0.74 + 0.1 * n[2] - 0.3 * cav * lid, ao: 0.1 };
      return { m: 'skin', s: 0.62 + 0.18 * n[2] - 0.55 * cav + 0.2 * (ridge - 0.25) + 0.1 * ss(-2.6, -4.0, p[1]) - 0.1 * ss(-1.2, -2.6, p[2]) };
    },
  });
  jawOf(S, mouth, lipZ, { yc, deep: 1.35, place: H, fur: 'skin', tone: 0.6, tris: 860 });
  fangs(S, mouth, lipZ, H, HEAD.k, pair([[30, 0.55, 0.16, 1], [44, 0.4, 0.14, 0]]));
  dragonEyes(S, EYES, { r: EYE_R, pupil: 'round', slit: 0.44, iris: [1.62, 1.95], lash: 0.26, glow: 0.1, look: 0.13, rim: 0.12, glint: 1.25, brow: () => 0.97 });
  coat(S, 'brow scales', f, { axis: [[0, -3.4, -0.4], [0, -2.2, 0.2], [0, -0.4, 0.6], [0, 1.6, 0.8], [0, 2.7, 0]], rows: 12, around: [-70, 70], per: 7, size: [0.27, 0.5], lift: 0.05, s: 0.68, place: H, skin: headW, keep: (p) => Math.hypot(Math.abs(p[0]) - 1.95, p[1] + 1.95, p[2] - 0.3) > 1.55 && p[2] > -0.2 });
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => H.p([p[0] * o, p[1], p[2]]);
    S.sweep(`horn ${s}`, { pts: [[1.35, 0.3, 2.5], [1.8, 0.7, 3.7], [2.4, 0.9, 4.7], [2.5, 0.5, 6.1]].map(X), seg: 16, sides: 8, up: [0, -1, 0.2], width: (t) => HEAD.k * 0.62 * (1 - 0.9 * t ** 1.4), bump: (t) => 0.1 * ss(0.3, 1, (t * 8) % 1), ao: 0.35, paint: ({ t, top }) => ({ m: 'horn', s: 0.42 + 0.3 * t + 0.14 * top - 0.2 * ss(0.2, 0, (t * 8) % 1) }), skin: headW });
    // the ears: four rays, mint web, lilac at the root; full to the front
    const A = [[2.35, 0.5, 1.5], [2.6, 0.5, 0.8], [2.65, 0.5, 0.0], [2.5, 0.5, -0.8]]; const B = [[4.4, 1.5, 3.7], [5.6, 1.3, 2.0], [5.5, 1.1, 0.0], [4.4, 1.0, -1.7]];
    sail(S, K, `ear ${s}`, { roots: A.map(X), tips: B.map(X), bows: B.map(() => [0, -0.4, 0.3]), r: 0.42, cut: 0.34, reach: 0.84, face: [o * 0.35, -1, 0.1], tris: 260, nv: 5, nu: 6, seg: 6, s: 0.5, skin: (p, u, v) => { const k = ss(0.05, 0.4, v); return [['head', 1 - k], [`ear${s}`, k]]; }, paint: ({ v, rib }) => (v < 0.36 ? { m: 'lilac', s: 0.6 } : { m: 'mint', s: 0.66 + 0.16 * v - 0.2 * ss(0.12, 0, rib) }) });
  }
}

function tail(S, K) {
  const seg = 84; const sides = 14; const tan = (u) => unit(sub(tailAt(Math.min(1, u + 0.008)), tailAt(Math.max(0, u - 0.008))));
  /** The pale underside: inside the loop, then down on the ground, then inside the fern. */
  const under = (u) => { const c = tailAt(u); const loop = sub([9.4, 11.6, 8.6], c); const fern = sub([-13.2, 6.4, 9.6], c); const a = ss(0.44, 0.5, u); const b = ss(0.62, 0.68, u); return across(add(add(mul(unit(loop), 1 - a), mul([0, 0, -1], a * (1 - b))), mul(unit(fern), b)), tan(u)); };
  S.sweep('tail', { pts: LINE.map((p) => p.slice(0, 3)), seg, sides, weave: true, up: [0, 0, 1], width: (t) => tailR(t), ao: 0.42, whole: true, skin: (p, { t }) => tailW(t), paint: ({ t, a, n }) => { const i = Math.round(t * seg); const j = Math.round((a / (Math.PI * 2)) * sides); return dot(n, under(t)) > 0.62 && t > 0.06 && (t < 0.4 || t > 0.67) ? { m: 'belly', s: 0.62 + 0.12 * n[2] - (i % 2 ? 0.12 : 0) } : { m: 'skin', s: 0.56 + 0.18 * n[2] + ((i + j) % 2 ? 0.11 : -0.08) }; } });
  // the fringe: a scalloped pale fin along the inside of the loop and of the fern
  const fringe = (name, u0, u1, W, N) => K.sheet(name, { nu: N * 5, nv: 3, tris: N * 30, out: [0.2, -1, 0.1], rim: 0, whole: true, ao: 0.3, thick: () => 0.13, at: (a, v) => { const u = mix(u0, u1, a); const x = (a * N) % 1; const h = W * Math.sin(Math.PI * clamp(a * 0.96 + 0.02)) ** 0.5 * (0.55 + 0.45 * (1 - x)); return add(tailAt(u), mul(under(u), tailR(u) * 0.86 + h * v)); }, paint: ({ u, v }) => ({ ...(v < 0.4 ? { m: 'lilac', s: 0.62 } : { m: 'mint', s: 0.72 + 0.2 * v }), u }), skin: (p, g) => tailW(mix(u0, u1, g.u)) });
  fringe('loop fringe', 0.36, 0.5, 1.9, 4); fringe('fern fringe', 0.7, 0.95, 1.9, 7);
}

/** The great sail over the back, its rays rooted along the arch of the body. */
function back(S, K) {
  const roots = [[0, -0.6, 22.6], [0, 2.0, 17.6], [1.4, 6.6, 16.6], [4.8, 10.4, 18.6], [9.4, 12.0, 19.2], [13.2, 11.8, 17.4], [15.8, 11.2, 14.4]];
  const tips = [[1.0, 5.2, 41.0], [5.6, 10.2, 40.4], [10.6, 13.8, 37.4], [15.0, 16.0, 33.0], [18.4, 16.6, 27.8], [20.2, 15.6, 22.6], [20.0, 13.6, 17.8]];
  sail(S, K, 'sail', {
    roots, tips, bows: tips.map((_, i) => [-1.4 + 0.3 * i, 0.4, 1.6 - 0.2 * i]), r: 0.58, cut: 0.22, reach: 0.9, face: [0.55, -0.85, 0], tris: 1500, nv: 14, nu: 8, thick: 0.18, s: 0.5, seg: 9, puff: -0.5,
    skin: (p, u, v) => { const k = ss(0.12, 0.45, v); const k2 = ss(0.4, 0.8, v); const w = u < 0.2 ? [['chest', 1 - u * 5], ['body', u * 5]] : tailW(mix(0.0, 0.3, (u - 0.2) / 0.8)); return [...w.map(([j, x]) => [j, x * (1 - k)]), ['sail', k * (1 - k2)], ['sail2', k * k2]]; },
    paint: ({ i, x, v, rib, back: bk }) => {
      const foot = 0.34 + 0.07 * Math.sin(i * 2.4) + 0.12 * Math.abs(Math.sin(x * Math.PI * 2 + i)); const vein = Math.min(Math.abs(x - 0.34 - 0.1 * v), Math.abs(x - 0.68 + 0.08 * v)) < 0.05 && v < 0.86;
      return v < foot || (vein && v < 0.8) ? { m: 'lilac', s: 0.62 - 0.12 * ss(0.3, 0, v) - (bk ? 0.05 : 0) } : { m: 'mint', s: 0.74 + 0.12 * v - 0.18 * ss(0.12, 0, rib) - (bk ? 0.04 : 0) };
    },
  });
}

/** Drops of water in the air, on two joints that drift. */
function drops(S) {
  [[-13.6, -5, 21.6, 1.25], [-11.8, -6, 18.0, 0.95], [-13.4, -4, 14.6, 0.65], [20.6, 2, 26.4, 0.8], [21.4, 1, 22.2, 1.05], [23.6, 3, 18.4, 1.2], [8.6, -8, 6.2, 0.9], [-7.0, -9, 5.4, 0.7]].forEach(([x, y, z, k], i) => {
    const d = unit([Math.sin(i * 2.1) * 0.5, 0.2, 1]);
    S.sweep(`drop ${i}`, { pts: [-1, -0.4, 0.4, 1.5].map((t) => add([x, y, z], mul(d, t * k))), seg: 6, sides: 7, up: [0, -1, 0], caps: true, occludes: false, ao: 0, width: (t) => k * (0.12 + 0.88 * Math.sin(Math.PI * clamp(t * 0.92 + 0.08) ** 0.62)) * (1 - 0.6 * t * t), paint: ({ n, t }) => { const g = dot(n, unit([-0.4, -0.7, 0.6])); return { m: 'water', s: g > 0.86 ? 1 : 0.5 + 0.24 * g + 0.14 * t, glow: g > 0.86 ? 0.4 : 0.12 }; }, skin: () => [[`drops${(i % 2) + 1}`, 1]] });
  });
}

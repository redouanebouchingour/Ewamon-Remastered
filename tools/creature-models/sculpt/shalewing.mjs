// Shalewing (the hatchling of the cliff pterosaurs): half out of its egg and already in a hurry. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a slate-grey chick of a pterosaur with a round head and a huge hooked orange beak that will not stay shut; amber eyes with a cream
// white and a heavy dark rim; the top of its egg still on its head like a helmet, tan with brown specks, broken off in a zigzag that is highest over the
// brow; the rest of the egg worn as breeches, its rim zigzag too; two bat's wings held half open, slate arms, tan skin in two panels, a horn thumb at the bend;
// two slate feet with tan claws poking out under the shell. The back: both halves of the shell and a slate nape and shoulders between them.
// The stance is the game's: facing -Y, on its own two feet.
//
// `billOf` (a hooked beak in two halves with a hollow inside) is Petraptor's too.
import { DEG, add, both, cone, dot, ell, field, mix, mul, rbox, sculpture, ss } from '../src/sculpt.mjs';
import { SIDES, decal, kit, sideOf, skinBy } from './lib/kit.mjs';
import { batwing, glassEye } from './lib/kit2.mjs';
import { layEye, lids, on } from './burrowyrm.mjs';
import { eyeFrame, headFrame } from './shiveruff.mjs';

export const RAMPS = {
  slate: [[0, '#241f1f'], [0.2, '#423b3a'], [0.4, '#605856'], [0.58, '#7f7672'], [0.76, '#9b928e'], [0.9, '#b8afa9'], [1, '#d6cec8']],
  shell: [[0, '#4a2816'], [0.2, '#7c4a2c'], [0.4, '#a87044'], [0.6, '#cc905c'], [0.78, '#e6ae76'], [0.92, '#f8ca98'], [1, '#ffe2c0']],
  beak: [[0, '#74300a'], [0.25, '#b8601a'], [0.5, '#e6882a'], [0.72, '#fca03a'], [0.9, '#ffba60'], [1, '#ffdca0']],
  claw: [[0, '#6e4a28'], [0.4, '#b88850'], [0.75, '#e8bc80'], [1, '#ffe2b4']],
  eye: [[0, '#7a3204'], [0.4, '#c8640c'], [0.7, '#f28e1c'], [1, '#ffc050']],
  ink: [[0, '#0e1016'], [0.5, '#22262e'], [1, '#4a4e58']],
  white: [[0, '#b89a78'], [0.5, '#f6dfbc'], [1, '#fffaf0']],
  mouth: [[0, '#3e1008'], [0.5, '#8e2c18'], [1, '#c85a34']],
  tongue: [[0, '#a8402c'], [0.6, '#e87658'], [1, '#ffa88c']],
};

// ---- shared with Petraptor ----------------------------------------------------------------------------------------------

/**
 * A beak in the head's own frame H (scaled by k): `up` and `low` the bill's masses [[prim, blend], …], lip(y) the line they meet on, `yc` how far back the gape reaches, `half(y)` half its width
 * inside; `hook(y)` how far the upper one comes down over it at the tip. Each half is hollowed out and red within; the lower one hangs on `jaw`. paint(p, n, info, lower) for the outside.
 */
export function billOf(S, H, { up, low, lip, hook = () => 0, yc, half, yf = -99, lo, hi, h = 0.11, deep = [0.5, 0.45], paint, tris = [900, 600], tongue = null, m = 'mouth' }) {
  const red = (p) => ({ m, s: mix(0.62, 0.12, ss(yc - 1.4, yc + 0.2, p[1])) });
  for (const [nm, list, s] of [['bill', up, 1], ['bill low', low, -1]]) {
    const f = field(lo, hi, h); for (const [q, k] of list) f.add(q, k);
    f.and({ d: (x, y, z) => (s > 0 ? lip(y) - hook(y) - z : z - lip(y) + 0.05) * (hook(y) > 0.02 ? 0.6 : 0.94) }, 0.06);
    const hollow = (x, y, z) => { const w = half(y); const a = (x / w) ** 2; return a > 1 ? 0.3 : ((s * (z - lip(y))) - deep[s > 0 ? 0 : 1] * Math.sqrt(1 - a)) * 0.8; };
    f.sub({ lo, hi, d: (x, y, z) => Math.max(hollow(x, y, z), (Math.abs(x) - half(y)) * 0.8, y - yc, yf - y) }, 0.06);
    S.surface(nm, f, { tris: tris[s > 0 ? 0 : 1], place: H, crease: 0.6, ao: 0.2, colour: 1.4, error: 0.015, whole: true, skin: on(s > 0 ? 'head' : 'jaw'), paint: (p, n, q) => (Math.abs(p[0]) < half(p[1]) + 0.02 && s * (p[2] - lip(p[1])) < deep[s > 0 ? 0 : 1] + 0.05 && s * n[2] < 0.45 && s * n[2] < 0.2 + 0.25 && p[1] < yc + 0.1 && s * (p[2] - lip(p[1])) > -0.1 && inner(p, n, s) ? red(p) : paint(p, n, q, s < 0)) });
  }
  function inner(p, n, s) { return s * n[2] < -0.25 || (n[0] * p[0] < 0 && Math.abs(p[0]) > 0.05); }
  if (tongue) { const g = field(add(tongue.at, mul(tongue.r, -1.6)), add(tongue.at, mul(tongue.r, 1.6)), 0.09); g.add(ell(tongue.r, tongue.at)); S.surface('tongue', g, { place: H, tris: 160, ao: 0.1, whole: true, skin: on('jaw'), paint: (p, n) => ({ m: 'tongue', s: 0.6 + 0.2 * n[2] }) }); }
}

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const HEAD = { at: [0, -1.2, 27.4], pitch: 0, k: 2.35 };
const H = headFrame(HEAD);
const HF = (() => {
  const f = field([-4.4, -4.6, -4.4], [4.4, 4.4, 4.4], 0.12);
  f.add(ell([3.3, 3.15, 3.15], [0, 0, 0.1])); f.add(ell([2.7, 2.4, 1.9], [0, -0.5, -1.0]), 0.9);
  return f;
})();
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [1.95, 0.35], { sink: 0, flat: 0.4, side: 1, tilt: 4 })]));
const ER = [2.7, 2.95];
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k * 0.92, 0.12, ER[1] / HEAD.k * 0.92], EYES[s].local.at, EYES[s].local.axes), 0.35);
const lip = (y) => -1.5 + 0.1 * (y + 2.4);
const HINGE = [-1.9, -1.55];
export const J = {
  hip: lr([4.4, 0.2, 7.6]), knee: lr([6.8, -3.0, 5.2]), ankle: lr([7.0, -3.4, 2.4]), body: [0, 0, 1.6], chest: [0, 0.2, 12], neck: [0, 0.0, 18.6], head: [0, -0.4, 22.4], jaw: H.p([0, ...HINGE]),
  crest: [0, -0.4, 28.4], wing: lr([5.0, 0.8, 17.6]), wing2: lr([12.6, 2.2, 25.0]), tail: [0, 6, 8],
};
/** The broken rims: the height of the edge round the lower shell and round the cap, by the angle from straight ahead. */
const zig = (V) => (a) => { const d = ((a / DEG) % 360 + 360) % 360; let i = V.length - 1; while (i > 0 && V[i][0] > d) i--; const n = V[i + 1] ?? [V[0][0] + 360, V[0][1]]; return mix(V[i][1], n[1], (d - V[i][0]) / (n[0] - V[i][0])); };
const CUP = zig([[0, 14.8], [17, 11.6], [36, 14.6], [47, 12.6], [70, 15.6], [96, 12.4], [112, 14.2], [134, 11.6], [160, 14.4], [181, 11.4], [203, 14.8], [222, 12.4], [246, 15.4], [262, 13.2], [284, 15.2], [306, 11.8], [322, 13.6], [341, 10.2]]);
const CAP = zig([[0, 33.6], [16, 31.4], [34, 34.4], [52, 29.4], [66, 31.0], [88, 26.6], [108, 30.0], [132, 27.6], [155, 30.8], [178, 28.2], [204, 31.2], [228, 27.8], [250, 30.2], [272, 26.8], [292, 31.2], [306, 29.6], [324, 34.8], [343, 31.8]]);
const CUPC = [0, 0, 11.4]; const CUPR = [10.7, 10.3, 10.2]; const CAPC = [0, 0.2, 29.6]; const CAPR = [9.6, 9.5, 10.2];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); shells(S); head(S); eyes(S); wings(S); feet(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

function body(S) {
  const f = field([-11, -10.6, 4], [11, 10.6, 26], 0.24);
  f.add(ell([9.5, 9.1, 5.2], [0, 0, 9.4])); f.add(ell([6.9, 6.0, 5.6], [0, 0.2, 14.8]), 2.2); f.add(cone([0, 0.2, 17], [0, -0.6, 23.5], 4.2, 3.9), 2.0);
  f.add(both(cone([3.6, 0.6, 16.6], [6.2, 1.0, 18.4], 2.5, 1.5)), 1.4);
  const W = skinBy([['body', ell([9.4, 9, 4.6], [0, 0, 8.4])], ['chest', ell([6.6, 5.8, 4.0], [0, 0.2, 15.4])], ['neck', cone([0, 0.2, 19.8], [0, -0.4, 23.6], 3.8, 3.8)]], 3.2);
  S.surface('body', f, { tris: 1700, crease: 1.4, ao: 0.5, whole: true, skin: W, paint: (p, n, { cav }) => ({ m: 'slate', s: 0.62 + 0.18 * n[2] - 0.5 * cav + 0.1 * ss(3.4, 1.0, Math.abs(p[0])) * ss(-2, -5, p[1]) - 0.3 * ss(13.4, 10.6, p[2]) }) });
}

/** The two halves of the egg: broken shells with a thickness to them, pale outside, dark within, brown specks. */
function shells(S) {
  const half = (nm, C, R, rim, top, joint, lo, hi, tris) => {
    // the cup is fuller at its foot than an ellipsoid: it stands low over the feet
    const pw = top ? 2 : 2.6; const egg = (x, y, z) => ((Math.hypot((x - C[0]) / R[0], (y - C[1]) / R[1]) ** pw + Math.abs((z - C[2]) / R[2]) ** pw) ** (1 / pw) - 1) * Math.min(...R) * 0.96;
    const f = field(lo, hi, 0.21); const th = 0.75; const skin = on(joint); const at = (x, y) => rim(Math.atan2(x - C[0], -(y - C[1])));
    f.add({ lo, hi, d: (x, y, z) => { const q = egg(x, y, z); const e = (top ? at(x, y) - z : z - at(x, y)) * 0.62; return Math.max(q, -q - th, e); } });
    S.surface(nm, f, { tris, crease: 0.8, ao: 0.45, whole: true, colour: 1.2, error: 0.02, skin, paint: (p, n, { cav }) => { const q = egg(...p); if (q < -0.3 && dot(n, [p[0] - C[0], p[1] - C[1], p[2] - C[2]]) < 0.1) return { m: 'shell', s: 0.1 }; const e = Math.abs(p[2] - at(p[0], p[1])); return { m: 'shell', s: 0.6 + 0.16 * n[2] - 0.1 * n[0] - 0.1 * n[1] - 0.3 * cav + 0.16 * ss(0.8, 0.1, e) + 0.03 * Math.sin(p[0] * 1.7 + p[2]) * Math.sin(p[1] * 1.9) - (top ? 0 : 0.14 * ss(6, 2, p[2])) }; } });
    return { f, skin };
  };
  const cup = half('cup', CUPC, CUPR, CUP, false, 'body', [-11.4, -11, 0.6], [11.4, 11, 17], 2300); const cap = half('cap', CAPC, CAPR, CAP, true, 'crest', [-10.4, -10.2, 25.4], [10.4, 10.4, 40.6], 2500);
  const speck = (nm, { f, skin }, C, R, az, z, w, l) => { const r = Math.sqrt(Math.max(0, 1 - Math.abs((z - C[2]) / R[2]) ** (C === CUPC ? 2.6 : 2))) + 0.03; const d = [Math.sin(az * DEG), -Math.cos(az * DEG)]; const t = [Math.cos(az * DEG), Math.sin(az * DEG)]; const p = (k) => [C[0] + d[0] * R[0] * r + t[0] * k * w, C[1] + d[1] * R[1] * r + t[1] * k * w, z + 0.18 * k * w]; decal(S, nm, f, { pts: [p(-1), p(0), p(1)], w: (u) => l * Math.sqrt(Math.max(0.004, 1 - (2 * u - 1) ** 2)) * (1 + 0.14 * Math.sin(u * 9 + az)), seg: 9, across: 2, m: 'shell', s: 0.27, lift: 0.05, ao: 0.2, skin }); };
  for (const [i, [a, z, w, l]] of [[-26, 7.8, 0.95, 1.1], [10, 5.6, 0.95, 1.0], [40, 8.0, 1.5, 1.2], [88, 5.4, 0.9, 1.0], [126, 8.2, 1.1, 1.2], [168, 6.2, 0.9, 0.9], [206, 8.0, 1.2, 1.2], [246, 5.2, 0.8, 0.8], [292, 9.0, 1.0, 1.1]].entries()) speck(`speck ${i}`, cup, CUPC, CUPR, a, z, w, l);
  for (const [i, [a, z, w, l]] of [[22, 37.0, 1.5, 0.9], [62, 34.0, 0.95, 1.2], [118, 35.4, 1.2, 1.1], [162, 33.2, 1.0, 1.0], [214, 36.0, 1.3, 1.0], [262, 33.4, 0.9, 1.1], [320, 38.2, 0.9, 0.6]].entries()) speck(`fleck ${i}`, cap, CAPC, CAPR, a, z, w, l);
}

function head(S) {
  const f = HF; f.sub(ell([1.0, 1.5, 0.72], [0, -2.7, -1.6]), 0.1);
  S.surface('head', f, { place: H, tris: 2200, crease: 0.8, ao: 0.4, colour: 1.4, error: 0.02, whole: true, skin: on('head'), paint: (p, n, { cav, ridge }) => (Math.hypot(p[0] / 1.02, (p[1] + 2.7) / 1.52, (p[2] + 1.6) / 0.74) < 1.03 ? { m: 'mouth', s: 0.2 } : { m: 'slate', s: 0.6 + 0.17 * n[2] - 0.5 * cav + 0.2 * (ridge - 0.28) - 0.05 * n[0] + 0.1 * ss(1.7, 1.2, Math.hypot((Math.abs(p[0]) - 1.95) / 1.0, (p[2] - 0.35) / 1.1)) }) });
  billOf(S, H, {
    lo: [-2.4, -7.6, -4.6], hi: [2.4, -1.2, 1.6], lip, yc: -2.2, half: (y) => mix(1.0, 0.1, ss(-2.8, -5.7, y)), yf: -5.0, hook: (y) => 1.7 * ss(-5.0, -6.1, y), tris: [1000, 640], deep: [0.42, 0.42],
    up: [[ell([1.42, 1.5, 1.7], [0, -2.5, -0.65]), 0], [cone([0, -2.9, -0.35], [0, -4.9, -0.95], 1.05, 0.72), 0.7], [both(cone([0.55, -2.9, -1.1], [0.3, -5.0, -1.3], 0.85, 0.6)), 0.4], [cone([0, -4.9, -1.0], [0, -6.2, -2.0], 0.8, 0.42), 0.6], [cone([0, -6.2, -2.0], [0, -6.45, -3.1], 0.42, 0.07), 0.25]],
    low: [[ell([1.28, 1.2, 0.8], [0, -2.6, -1.7]), 0], [cone([0, -3.0, -1.85], [0, -4.6, -1.95], 0.95, 0.6), 0.6], [cone([0, -4.6, -1.95], [0, -5.5, -1.95], 0.55, 0.14), 0.3]],
    tongue: { at: [0, -3.6, -1.95], r: [0.62, 1.1, 0.16] },
    paint: (p, n, { cav }, under) => ({ m: 'beak', s: 0.58 + 0.18 * n[2] - 0.5 * cav - 0.12 * n[0] + (under ? -0.12 : 0.12 * ss(-0.9, 0.3, p[2]) - 0.14 * ss(-4.8, -6, p[1])) }),
  });
  // the nostrils, two short slits high on the beak
  for (const o of [1, -1]) S.sweep(`nostril ${o}`, { pts: [[0.78, -3.7, 0.3], [0.86, -4.1, 0.08], [0.9, -4.45, -0.2]].map(([x, y, z]) => H.p([o * x, y, z])), seg: 4, sides: 5, up: [o * 0.6, 0, 0.8], whole: true, ao: 0, width: (t) => 0.34 * Math.sin(Math.PI * mix(0.15, 0.9, t)), thick: 0.16, paint: () => ({ m: 'ink', s: 0.5 }), skin: on('head') });
}
function eyes(S) {
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const [rx, rz] = ER;
    layEye(S, E, HF, H, HEAD.k, () => glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.42, k: 0.86, joint: `eye${s}`, layers: [
      { at: [0, 0], r: [rx * 0.92, rz * 0.92], m: 'white', s: (x, z) => 0.62 + 0.2 * ss(0.5, -2, z), rings: 4 }, { at: [-0.4 * o, -0.05], r: [1.72, 2.2], m: 'eye', s: (x, z) => mix(0.36, 0.95, ss(1.2, -1.8, z)), glow: (x, z) => 0.12 * ss(0, -1.8, z), rings: 4 }, { at: [-0.45 * o, 0.1], r: [0.86, 1.16], m: 'ink', s: 0.02 },
      { at: [-0.95, 0.85], r: [0.62, 0.62], m: 'white', s: 1, glow: 0.35 }, { at: [0.15, -1.05], r: [0.28, 0.3], m: 'white', s: 1, glow: 0.2 },
    ] }), { lens: [...ER, 0.42], keep: 0.35 });
    lids(S, s, E, ER, 0.36, 'ink', { tone: 0.1 });
  }
}

/** Bat's wings, half open: a slate arm up to the bend, a long finger that curves down, tan skin in two panels with a strut between. */
function wings(S) {
  const K = kit(S, RAMPS);
  for (const s of SIDES) {
    batwing(S, K, s, { S: [4.4, 0.7, 17.2], E: [8.4, 1.6, 20.0], W: [12.6, 2.2, 25.0], tips: [[19.4, 4.6, 8.4], [13.4, 4.2, 12.6]], B: [5.4, 1.6, 14.4], bow: [[2.6, 0, 2.4], [0.6, 0, 0]], r: [1.95, 1.45, 1.3, 0.92], cut: 0.2, belly: 1.0, m: 'slate', web: 'shell', thumb: [14.6, 1.2, 27.8], thumbM: 'claw', tris: 900, face: [0.25, -1, 0.1], end: 0.3, sides: 8, veins: 0.02, paint: ({ x, v, back }) => ({ m: 'shell', s: 0.52 + 0.14 * ss(0.05, 0.5, x) + 0.1 * ss(0.4, 1, v) - 0.2 * ss(0.3, 0, v) - (back ? 0.06 : 0) }) });
  }
}

function feet(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const t = o * 20 * DEG; const X = [Math.cos(t), Math.sin(t), 0]; const Y = [Math.sin(t), -Math.cos(t), 0]; const P = (x, y, z) => add([a[0], a[1], z], add(mul(X, x), mul(Y, y)));
    const f = field([Math.min(h[0], k[0], a[0]) - 5, -11, -0.4], [Math.max(h[0], k[0], a[0]) + 5, 4, 11], 0.19); f.add(cone(h, k, 2.2, 2.1)); f.add(cone(k, a, 2.1, 1.7), 0.6); f.add(ell([2.5, 2.7, 1.5], P(0, 0.5, 1.5), [X, mul(Y, -1), [0, 0, 1]]), 0.8);
    for (const x of [-1.5, 0, 1.5]) f.add(cone(P(x * 0.7, 1.4, 1.3), P(x * 1.2, 3.3 - 0.2 * x * x * 0.6, 1.0), 1.0, 0.85), 0.35);
    f.sub(rbox([20, 20, 3], [0, 0, -3], 0.05), 0.2);
    const W = skinBy([[`leg${s}`, cone(h, k, 2, 2)], [`shin${s}`, cone(k, add(a, [0, 0, 0.6]), 1.9, 1.5)], [`foot${s}`, ell([2.4, 3.2, 1.3], P(0, 1.0, 1.2))]], 1.8);
    S.surface(`foot ${s}`, f, { tris: 760, crease: 0.8, ao: 0.45, whole: true, skin: W, paint: (p, n, { cav }) => ({ m: 'slate', s: 0.56 + 0.18 * n[2] - 0.55 * cav }) });
    for (const [i, x] of [-1.5, 0, 1.5].entries()) { const y = 3.3 - 0.12 * x * x; S.sweep(`claw ${s}${i}`, { pts: [P(x * 1.15, y - 0.3, 1.2), P(x * 1.3, y + 1.0, 1.25), P(x * 1.42, y + 1.9, 0.75), P(x * 1.46, y + 2.3, 0.1)], seg: 6, sides: 7, up: [0, 0, 1], caps: false, whole: true, ao: 0.2, width: (u) => 0.86 * (1 - 0.3 * u) * (1 - ss(0.5, 1, u) ** 1.6 * 0.95), paint: ({ top, t: u }) => ({ m: 'claw', s: 0.62 + 0.2 * top + 0.12 * u }), skin: on(`foot${s}`) }); }
  }
}

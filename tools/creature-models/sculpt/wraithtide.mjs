// Wraithtide (Ghost / Water): the drowned fish. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a deep-bodied ghost of a fish in sea green, banded light and dark like water, with a human skull set into its front for a face: a high bone-white
// dome, a scowl of a brow, two dark sockets with a turquoise light in each and a wisp of it curling out and up, a black hole of a nose, no lower jaw, only a row of
// worn teeth; a tall dorsal fin swept back and torn, a wide forked tail, two pairs of fins below, all rayed, light along the front edge and in rags behind;
// from the belly down it goes to slate-grey smoke that rolls down in one thick S to a curl above the ground, thin strands beside it.
// The stance is the game's: facing -Y, hovering on its smoke, the tail turned to its left.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { finOf, inlay, outline } from './gnashfin.mjs';
import { SIDES, chainW, sideOf, skinBy } from './lib/kit.mjs';

const RAMPS = {
  teal: [[0, '#0a3038'], [0.2, '#165a60'], [0.42, '#2f8886'], [0.6, '#52b0a8'], [0.8, '#86dccc'], [1, '#c8fff0']],
  slate: [[0, '#1e2022'], [0.22, '#40444a'], [0.45, '#686e72'], [0.68, '#919894'], [0.88, '#b8beb4'], [1, '#dce2d6']],
  bone: [[0, '#4c4840'], [0.22, '#86806f'], [0.45, '#b8b19c'], [0.68, '#dcd4bc'], [0.88, '#f4ecd6'], [1, '#fffaec']],
  glow: [[0, '#08847c'], [0.4, '#10c0a8'], [0.75, '#3ce8c8'], [1, '#c0fff0']],
  ink: [[0, '#04080a'], [0.5, '#0c1c20'], [1, '#1c4a4c']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

export const TAIL = [[0, 5.0, 25.4], [1.6, 11.0, 25.4], [5.0, 14.8, 26.0], [8.2, 16.4, 26.6]]; const TAIL_R = [7.4, 4.4, 2.5, 1.7];
export const SMOKE = [[0, 0.4, 19.4], [-0.8, 1.0, 15.4], [1.0, 1.4, 12.2], [5.4, 1.4, 10.6], [8.0, 1.0, 7.4], [5.6, 0.4, 4.8], [1.2, 0, 4.2], [-1.6, -0.4, 2.8], [-0.4, -0.8, 0.4]]; const SMOKE_R = [6.6, 5.2, 3.7, 2.6, 2.1, 1.7, 1.3, 0.85, 0.12];
export const SMOKE_JOINTS = 6; const REACH = 0.95;
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const HEAD = { at: [0, -6.5, 27.2], pitch: 15, k: 1.27 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]]; const HP = placeAt(HEAD.at, HB, HEAD.k);
const SOCK = [2.05, -4.1, 0.15];
export const J = {
  body: [0, 1.0, 25.0], head: [0, -5.4, 26.4], eye: lr(HP.p([SOCK[0], -4.25, SOCK[2] - 0.2])), flame: lr(HP.p([SOCK[0] + 1.3, -3.9, SOCK[2] + 0.2])), dorsal: [0, 2.6, 34.0], tail: TAIL.slice(0, 3), fan: TAIL[3], pec: lr([6.6, -1.6, 20.6]), pel: lr([4.8, 5.4, 18.8]),
  smoke: Array.from({ length: SMOKE_JOINTS }, (_, i) => spline(SMOKE, (i / SMOKE_JOINTS) * REACH)),
};
export const FACE_PITCH = HEAD.pitch;
const smokeW = (u) => chainW('smoke', SMOKE_JOINTS, 'body', u, REACH); const nearU = (p) => { let b = 1e9; let u = 0; for (let i = 0; i < 24; i++) { const [a, q] = [spline(SMOKE, i / 24), spline(SMOKE, (i + 1) / 24)]; const v = sub(q, a); const t = clamp(dot(sub(p, a), v) / dot(v, v)); const d = Math.hypot(...sub(p, add(a, mul(v, t)))); if (d < b) { b = d; u = (i + t) / 24; } } return u; };
const bodyW = skinBy([['body', ell([7.4, 9.0, 9.2], [0, 0.4, 25.2])], ['tail1', cone(lerp3(TAIL[0], TAIL[1], 0.55), TAIL[1], 5.4, 4.2)], ['tail2', cone(TAIL[1], TAIL[2], 4.2, 2.4)], ['tail3', cone(TAIL[2], TAIL[3], 2.4, 1.6)]], 2.6);
const one = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); smoke(S); skull(S); eyes(S); fins(S);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

/** Bands of light and dark that run along it like water: `v` across them, `u` along. */
const water = (u, v) => 0.13 * Math.sin(v * 1.5 + 1.3 * Math.sin(u * 0.42 + v * 0.3)) + 0.08 * Math.sin(v * 3.1 - u * 0.5 + 1.7 * Math.sin(u * 0.3));
function body(S) {
  const f = field([-10, -11.4, 12.6], [11.6, 19.4, 37], 0.25); f.add(ell([7.9, 10.0, 9.6], [0, 0, 25.6])); f.add(ell([7.2, 6.0, 8.6], [0, -4.4, 25.4]), 2.5);
  for (let i = 0; i < 9; i++) f.add(cone(spline(TAIL, i / 9), spline(TAIL, (i + 1) / 9), spline1(TAIL_R, i / 9), spline1(TAIL_R, (i + 1) / 9)), i ? 0.5 : 3.0);
  f.warp(f.lo, f.hi, (x, y, z) => 0.5 * water(y, z - 0.25 * y));
  const near = (p) => { const q = mul(sub(p, HEAD.at), 1 / HEAD.k); const l = HB.map((v) => dot(v, q)); return SKULL.reduce((d, m) => Math.min(d, m.d(...l)), 9) * HEAD.k; };
  f.sub(ell([5.1, 5.6, 5.0], [0, -7.0, 28.0]), 0.2); f.sub(ell([4.0, 3.4, 3.0], [0, -9.6, 26.6]), 0.3);   // the hollow the skull sits in: without it the fish shows through the sockets
  S.surface('body', f, { tris: 3600, crease: 1.2, ao: 0.4, error: 0.02, colour: 1.4, whole: true, skin: bodyW, paint: (p, n, { cav, ridge }) => { if (p[1] < -1 && near(p) < -0.2) return { m: 'glow', s: 0.42, glow: 0.06 };   // the hollow is lined with the same light: it shows when the skull leaves it
    const low = ss(20, 16.4, p[2]); return { m: low > 0.5 + 0.3 * Math.sin(p[0] * 1.1 + p[1]) ? 'slate' : 'teal', s: 0.5 + 0.2 * n[2] + 0.75 * water(p[1], p[2] - 0.25 * p[1]) - 0.45 * cav + 0.16 * (ridge - 0.25) + 0.2 * ss(31, 35, p[2]) - 0.14 * ss(6, 12, p[1]) }; } });
  // where the skull breaks out of it the body shines: a band that follows the bone, fading outwards
  inlay(S, 'shine', f, [-9, -11.4, 16], [9, -2, 35.4], (p) => Math.max(near(p) - 1.0 - 0.16 * Math.sin(p[0] * 2 + p[2] * 1.4), -0.9 - near(p)), { h: 0.24, by: 0.1, tris: 900, ao: 0, skin: bodyW, paint: (p) => ({ m: 'glow', s: 0.62 - 0.34 * ss(0, 1, near(p)), glow: 0.22 * ss(1, 0, near(p)) }) });
}

function smoke(S) {
  const f = field([-11, -8.4, -0.6], [12, 10.4, 25], 0.26); const M = 26;
  for (let i = 0; i < M; i++) { const a = i / M; const b = (i + 1) / M; const r = (u) => spline1(SMOKE_R, u) * (1 + 0.1 * Math.sin(u * 21)); f.add(cone(spline(SMOKE, a), spline(SMOKE, b), r(a), r(b)), 0.6); }
  // billows on the outside of the bends, licks up the fish's belly
  for (const [r, p] of [[2.8, [-4.4, 0.4, 14.4]], [2.3, [-3.0, -2.0, 11.8]], [2.4, [4.2, 0.0, 14.4]], [1.9, [-1.6, 3.4, 11.4]], [1.7, [1.6, -1.6, 10.4]], [1.2, [9.2, 1.2, 9.0]]]) f.add(ell([r, r, r * 0.9], p), 1.2);
  for (const [a, m, b, r] of [[[-4.6, -4.4, 17.4], [-5.6, -4.6, 20.6], [-5.0, -5.0, 23.4], 1.7], [[0.4, -6.0, 16.6], [-0.4, -6.6, 18.6], [0.8, -6.8, 20.6], 1.6], [[5.2, -2.6, 17.6], [6.6, -2.4, 20.4], [6.4, -3.2, 22.8], 1.6], [[-5.6, 2.8, 17.4], [-6.8, 3.2, 20.0], [-6.8, 2.4, 22.6], 1.6], [[2.4, 6.6, 17.6], [3.0, 7.8, 20.0], [2.0, 8.4, 22.2], 1.6]]) { f.add(cone(a, m, r, r * 0.75), 1.4); f.add(cone(m, b, r * 0.75, 0.15), 0.4); }
  f.warp(f.lo, f.hi, (x, y, z) => { const u = nearU([x, y, z]); return 0.26 * Math.sin(Math.atan2(y - 1, x - 0.6) * 3 + u * 16 + z * 0.35) * ss(1, 0.7, u); });
  const swirl = (p) => { const u = nearU(p); const c = spline(SMOKE, u); const a = Math.atan2(p[1] - c[1], p[0] - c[0]); return 0.2 * Math.sin(a * 3 + u * 16 + p[2] * 0.35) + 0.1 * Math.sin(a * 5 - u * 23); };
  S.surface('smoke', f, { tris: 3600, crease: 1.2, ao: 0.4, error: 0.02, colour: 1.4, whole: true, skin: (p) => { const u = nearU(p); return u < 0.06 ? [['body', 1]] : smokeW(u); }, paint: (p, n, { cav, ridge }) => ({ m: 'slate', s: 0.54 + 0.2 * n[2] + swirl(p) - 0.5 * cav + 0.2 * (ridge - 0.25) - 0.1 * ss(8, 0, p[2]) }) });
  const strand = (nm, pts, w, j) => S.sweep(nm, { pts, seg: 14, sides: 7, up: [0, -1, 0.2], width: (t) => w * (1 - t ** 1.5) * mix(0.75, 1, ss(0, 0.3, t)) + 0.05, thick: (t) => 0.75 * w * (1 - t ** 1.5) + 0.05, ao: 0.3, paint: ({ top, t, a }) => ({ m: 'slate', s: 0.42 + 0.18 * top + 0.14 * t + 0.08 * Math.sin(a * 2 + t * 9) }), skin: (p, { t }) => { const k = ss(0.15, 0.8, t); return [[`smoke${j}`, 1 - k], [`smoke${j + 1}`, k]]; } });
  strand('strand a', [[-5.2, -1.6, 18.0], [-7.6, -2.0, 14.6], [-7.8, -2.2, 11.4], [-5.8, -2.6, 9.0], [-4.6, -2.8, 7.4]], 1.25, 1); strand('strand b', [[5.4, -1.0, 17.0], [7.6, -0.8, 14.8], [8.8, -0.4, 12.8], [10.6, -0.2, 12.2]], 1.0, 1); strand('strand c', [[1.0, 5.2, 16.0], [-0.6, 7.6, 13.0], [0.8, 8.4, 10.4], [3.0, 8.2, 9.2]], 1.1, 1); strand('strand d', [[-3.4, 0.8, 10.4], [-5.2, 0.8, 8.0], [-4.6, 0.4, 6.0], [-3.0, 0.2, 5.4]], 0.8, 2);
  for (const [i, [p, r]] of [[[-6.8, -2.0, 5.2], 0.6], [[9.4, 0.4, 4.2], 0.5], [[8.4, 2.6, 13.8], 0.5]].entries()) S.sweep(`wisp ${i}`, { pts: [add(p, [-2.2 * r, 0, 0.6 * r]), p, add(p, [2.2 * r, 0, -0.9 * r])], seg: 5, sides: 5, up: [0, -1, 0], width: (t) => r * Math.sin(Math.PI * mix(0.06, 0.94, t)), ao: 0, paint: ({ top }) => ({ m: 'slate', s: 0.5 + 0.2 * top }), skin: one(i === 2 ? 'smoke2' : 'smoke4') });
}

const SKULL = [ell([4.55, 4.9, 4.2], [0, 0.4, 1.5]), ell([3.7, 2.6, 2.6], [0, -2.4, 0.4]), rbox([2.3, 1.6, 1.9], [0, -3.3, -3.3], 0.9), cone([3.9, -1.9, -0.9], [4.2, 0.4, -0.4], 0.55, 0.5), cone([-3.9, -1.9, -0.9], [-4.2, 0.4, -0.4], 0.55, 0.5)];
/** The skull, in its own frame: dome, brow, cheekbones, the worn teeth; sockets, nose and temples cut out of it. */
function skull(S) {
  const f = field([-5.6, -6.6, -6.6], [5.6, 5.6, 6.6], 0.135); f.add(ell([4.55, 4.9, 4.2], [0, 0.4, 1.5])); f.add(ell([3.7, 2.6, 2.6], [0, -2.4, 0.4]), 1.2);
  f.add(both(cone([0.7, -4.75, 1.25], [3.5, -3.3, 2.1], 0.62, 0.72)), 0.5); f.add(both(cone([1.6, -4.0, -1.65], [3.9, -1.9, -0.9], 0.8, 0.62)), 0.5); f.add(rbox([2.15, 1.5, 1.35], [0, -3.3, -2.9], 0.9), 0.8); f.add(both(cone([3.9, -1.9, -0.9], [4.2, 0.4, -0.4], 0.55, 0.5)), 0.4); f.add(cone([0, -4.6, 0.8], [0, -5.0, -0.5], 0.55, 0.6), 0.5);
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.86; const y = -4.35 + 0.16 * x * x; f.add(rbox([0.36, 0.42, 1.0], [x, y, -4.35 + 0.12 * Math.abs(i - 2) + (i === 3 ? -0.14 : 0)], 0.3), 0.08); }
  const tilt = (o) => { const g = 12 * DEG * o; return [[Math.cos(g), 0, Math.sin(g)], [0, 1, 0], [-Math.sin(g), 0, Math.cos(g)]]; };
  for (const o of [1, -1]) { f.sub(ell([1.62, 1.9, 1.32], [SOCK[0] * o, SOCK[1] - 0.2, SOCK[2]], tilt(o)), 0.2); f.sub(cone([0.42 * o, -5.6, -1.75], [0.05 * o, -5.4, -0.85], 0.36, 0.2), 0.12); f.sub(ell([0.8, 1.5, 1.2], [5.0 * o, -1.4, 0.9]), 0.7); }
  S.surface('skull', f, { tris: 3800, place: HP, crease: 0.7, ao: 0.36, error: 0.016, colour: 1.7, whole: true, skin: one('head'), paint: (p, n, { cav, ridge }) => {
    for (const o of [1, -1]) { const T = tilt(o); const q = sub(p, [SOCK[0] * o, SOCK[1] - 0.2, SOCK[2]]); const e = Math.hypot(dot(q, T[0]) / 1.62, q[1] / 1.9, dot(q, T[2]) / 1.32); if (e < 1.05) return { m: 'ink', s: 0.3 + 0.6 * ss(-4.4, -2.6, p[1]) }; }
    { const t = (-0.55 - p[2]) / 1.5; const x = Math.abs(p[0]); if (p[1] < -3.6 && t > 0 && t < 1 - 0.55 * ss(0.3, 0, x) && x < 0.14 + 0.62 * t) return { m: 'ink', s: 0.08 }; }
    if (p[2] < -3.5 && p[1] < -3) { const x = ((p[0] + 0.43 + 8.6) % 0.86) - 0.43; if (Math.abs(x) > 0.34) return { m: 'bone', s: 0.12 }; return { m: 'bone', s: 0.8 + 0.12 * n[2] - 0.2 * ss(-4.2, -5.2, p[2]) }; }
    return { m: 'bone', s: 0.7 + 0.26 * n[2] - 0.75 * cav + 0.22 * (ridge - 0.25) - 0.14 * ss(-0.5, 0.9, n[1]) }; } });
  for (const [i, pts] of [[[2.4, -2.6, 4.6], [2.9, -2.2, 3.9], [2.6, -2.7, 3.4], [3.1, -2.4, 2.9]], [[-3.2, 0, 4.8], [-3.7, 0.4, 4.0], [-3.4, 1.0, 3.4]]].entries()) { const on = (q) => { let r = q; for (let k = 0; k < 10; k++) r = sub(r, mul(f.grad(...r), clamp(f.at(...r), -0.8, 0.8))); return r; }; const l = pts.map(on); S.sweep(`crack ${i}`, { pts: l.map((q) => HP.p(q)), seg: 9, sides: 4, up: HP.n(f.grad(...l[1], 1)), width: (t) => 0.13 * (1 - 0.7 * t), thick: 0.08, ao: 0, paint: () => ({ m: 'bone', s: 0.08 }), skin: one('head') }); }
}

/** The lights in the sockets: a core that can go out, a line for when it does, an arc for when it is pleased, and the wisp that curls away. */
function eyes(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const c = [SOCK[0] * o, -4.25, SOCK[2] - 0.2]; const f = field([-1.6, -1.4, -1.5], [1.6, 1.4, 1.5], 0.11); f.add(ell([0.9, 0.7, 0.85], [0, 0, 0])); S.surface(`eye ${s}`, f, { tris: 220, place: placeAt(HP.p(c), HB, HEAD.k), ao: 0, occludes: false, whole: true, colour: 1.5, skin: one(`eye${s}`), paint: (p, n) => { const q = Math.hypot(p[0], p[2]); return { m: 'glow', s: q < 0.36 ? 0.92 : 0.5 - 0.1 * q, glow: q < 0.36 ? 0.42 : 0.26 }; } });
    if (!process.env.LOOK) { const line = (nm, l) => S.sweep(`${nm} ${s}`, { pts: l.map(([x, z]) => HP.p([c[0] + x * o, -4.7, c[2] + z])), seg: 10, sides: 6, up: HP.n([0, -1, 0]), width: (t) => 0.3 * (0.4 + 0.6 * Math.sin(Math.PI * t)), thick: 0.22, ao: 0, occludes: false, paint: () => ({ m: 'glow', s: 0.62, glow: 0.3 }), skin: one(`${nm}${s}`) }); line('shut', [[-1.0, -0.2], [0, -0.32], [1.05, 0.12]]); line('happy', [[-1.0, -0.45], [-0.5, 0.2], [0, 0.4], [0.5, 0.2], [1.0, -0.45]]); }
    // two thin tongues from the outer corner of the socket: one curls up past the temple, a short one under it
    for (const [q, pts, w] of [[0, [[1.35, -3.9, 0.3], [2.3, -3.6, 0.7], [3.1, -3.1, 1.8], [2.6, -2.8, 3.3], [3.4, -2.5, 4.8], [2.9, -2.4, 6.3]], 0.72], [1, [[1.3, -4.0, 0.7], [2.0, -3.8, 1.4], [2.1, -3.6, 2.4], [1.6, -3.5, 3.3]], 0.4]]) S.sweep(`flame ${s}${q}`, { pts: pts.map(([x, y, z]) => HP.p([(SOCK[0] + x) * o, y, z])), seg: q ? 12 : 22, sides: 6, up: HP.n([0.5 * o, -1, 0.1]), round: 0.5, whole: true, occludes: false, width: (t) => w * Math.sin(Math.PI * mix(0.16, 1, t)) ** 0.9 * (1 - 0.35 * t) + 0.03, thick: (t) => 0.3 * (1 - t) + 0.04, ao: 0, paint: ({ side, t }) => ({ m: 'glow', s: 0.72 - 0.26 * Math.abs(side) - 0.12 * t, glow: 0.26 }), skin: (p, { t }) => { const k = q ? 0 : ss(0.35, 0.75, t); return [[`flame${s}`, 1 - k], [`flick${s}`, k]]; } });
    for (const [i, [q, r]] of [[[SOCK[0] + 3.7, -2.7, 7.4], 0.26], [[SOCK[0] + 2.6, -2.7, 8.1], 0.18]].entries()) { const g = field([-0.6, -0.6, -0.6], [0.6, 0.6, 0.6], 0.12); g.add(ell([r, r, r * 1.2], [0, 0, 0])); S.surface(`spark ${s}${i}`, g, { tris: 24, place: placeAt(HP.p([q[0] * o, q[1], q[2]]), HB, HEAD.k), ao: 0, occludes: false, whole: true, skin: one(`flick${s}`), paint: () => ({ m: 'glow', s: 0.6, glow: 0.25 }) }); }
  }
}
J.flick = lr(HP.p([SOCK[0] + 2.6, -3.4, 2.8]));

// ---- fins --------------------------------------------------------------------------------------------------------------

const DORSAL = outline([[[-5.6, -3.4], [-4.4, 0.4], [-2.4, 4.0], [1.0, 6.2], [5.0, 6.2], [8.6, 5.0]], [[8.6, 5.0], [6.4, 4.8], [4.4, 3.8]], [[4.4, 3.8], [7.0, 3.2], [9.6, 1.0]], [[9.6, 1.0], [7.4, 1.6], [6.0, 1.2]], [[6.0, 1.2], [7.6, -0.8], [8.4, -3.4]], [[8.4, -3.4], [6.2, -1.8], [4.0, -2.4]], [[4.0, -2.4], [3.0, -5.0]], [[3.0, -5.0], [-5.6, -3.4]]], 4);
const CAUDAL = outline([[[-1.0, 1.7], [2.2, 4.2], [5.6, 7.4], [9.6, 8.8], [13.0, 8.6]], [[13.0, 8.6], [10.4, 7.2], [8.6, 5.6]], [[8.6, 5.6], [10.8, 5.6], [12.0, 5.0]], [[12.0, 5.0], [8.6, 3.6], [7.0, 1.6]], [[7.0, 1.6], [9.4, 1.4], [10.8, 0.4]], [[10.8, 0.4], [7.0, -0.6], [5.0, -1.0]], [[5.0, -1.0], [7.8, -3.2], [10.2, -6.4]], [[10.2, -6.4], [8.0, -5.6], [7.2, -5.4]], [[7.2, -5.4], [9.4, -8.4], [12.4, -11.0]], [[12.4, -11.0], [7.6, -9.8], [3.8, -6.4], [0.8, -3.0], [-1.0, -1.7]], [[-1.0, -1.7], [-1.0, 1.7]]], 4);
const PEC = outline([[[-1.2, 1.8], [2.6, 2.6], [6.6, 1.8], [10.2, -0.8], [12.2, -1.6]], [[12.2, -1.6], [9.2, -2.2], [7.4, -2.2]], [[7.4, -2.2], [8.0, -3.6], [8.6, -4.2]], [[8.6, -4.2], [5.8, -3.4], [4.6, -3.2]], [[4.6, -3.2], [5.0, -4.4], [5.2, -5.2]], [[5.2, -5.2], [2.4, -3.2], [-1.2, -1.8]], [[-1.2, -1.8], [-1.2, 1.8]]], 4);
/** A rayed fin: light along the leading edge, dark between the rays, its rags fading. `R` the point the rays fan out from. */
const rayed = (R0, n, lead = () => 0, tone = 0) => (p, m, { e, cav }) => { const a = Math.atan2(p[1] - R0[1], p[0] - R0[0]); const ray = Math.sin(a * n); const d = Math.hypot(p[0] - R0[0], p[1] - R0[1]); return { m: 'teal', s: 0.46 + tone + 0.13 * ray + 0.05 * Math.sin(a * n * 2.3 + d * 0.8) + 0.34 * ss(-1.1, -0.1, e) * lead(p) + 0.1 * ss(-0.6, 0, e) - 0.3 * cav + 0.03 * d * 0.4 }; };
function fins(S) {
  const back = unit([0.42, 0.9, -0.06]); const up = across([0, 0.1, 1], back); const rays = (R0, n, h) => (x, y) => h * Math.sin(Math.atan2(y - R0[1], x - R0[0]) * n);
  finOf(S, 'dorsal', { poly: DORSAL, T: 0.62, rim: 0.12, place: placeAt([0.2, 0.6, 34.2], [back, up, cross(back, up)]), h: 0.2, tris: 1000, camber: rays([-7, -8], 26, 0.12), paint: rayed([-7, -8], 26, (p) => (p[1] > 0 && p[0] < 6 ? 1 : 0.2)), skin: (p) => { const k = ss(32.6, 36.4, p[2]); return [['body', 1 - k], ['dorsal', k]]; } });
  const d = unit([0.8, 0.56, 0.06]); const z = across([0.1, 0, 1], d); const at = add(TAIL[3], mul(d, -0.8)); finOf(S, 'caudal', { poly: CAUDAL, T: 0.7, rim: 0.12, place: placeAt(at, [d, z, cross(d, z)]), h: 0.2, tris: 1400, camber: rays([-4, 0], 16, 0.14), paint: rayed([-4, 0], 16, (p) => (Math.abs(p[1]) > 0.62 * p[0] ? 1 : 0.2)), skin: (p) => { const q = sub(p, TAIL[3]); const t = dot(q, d); const k = ss(-0.6, 2.4, t); const v = dot(q, z); const tip = ss(4, 9, t); return [['tail3', 1 - k], ['fan', k * (1 - tip)], [v > 0 ? 'fanU' : 'fanD', k * tip]]; } });
  for (const s of SIDES) {
    const o = sideOf(s); for (const [nm, r, dir, k, t] of [['pec', J.pec[s], [0.62 * o, 0.46, -0.64], 1, 0], ['pel', J.pel[s], [0.44 * o, 0.66, -0.6], 0.72, -0.1]]) {
      const x = unit(dir); const y = across([o * 0.75, -0.62, 0.2], x); const zz = cross(x, y); finOf(S, `${nm} ${s}`, { poly: PEC, T: 0.6, rim: 0.12, place: placeAt(add(r, mul(x, -0.4)), [x, y, zz], k), h: 0.2, tris: nm === 'pec' ? 620 : 420, camber: (u, v) => 0.1 * Math.sin(Math.atan2(v, u + 4) * 18) + 0.02 * u * u * Math.sign(zz[2] || 1), paint: rayed([-4, 0], 18, (p) => (p[1] > 0 ? 1 : 0.15), t), skin: (p) => { const q = dot(sub(p, r), x); const a = ss(-0.4, 1.8, q); return [['body', 1 - a], [`${nm}${s}`, a]]; } });
    }
  }
}
J.fanU = add(TAIL[3], mul(unit([0.8, 0.56, 0.06]), 4.6)); J.fanD = add(J.fanU, [0, 0, -3]); J.fanU = add(J.fanU, [0, 0, 3]);

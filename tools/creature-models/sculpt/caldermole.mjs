// Caldermole (Fire / Rock, Coalette grown up): the volcano kaiju. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a towering, heavy-legged saurian of near black coal in great plates, lava running bright in the seams between them; a blunt boxy muzzle, a grim shut
// mouth, small orange eyes under a slab of a brow; a mane of fire that starts on the forehead and streams up and back; on its breast a burning heart whose light runs
// out along the ribs, up the throat and down to the belt; ball shoulders, thick forearms, tan claws; four great fans of flame down the spine, smaller ones along the tail;
// a tail in broad rings with a lava seam along its top, that swings out to its left, climbs and ends in a tall blaze. The molten floor and the smoke are scenery.
//
// Body: `saurian` (sculpt/tidespine.mjs); head, tufts of fire and the coal: Coalette's.
import { DEG, across, add, both, clamp, cone, cross, ell, field, lerp3, mix, mul, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { RAMPS as COAL, flameTuft, headOf, slabs, slitEye } from './coalette.mjs';
import { fire } from './darkone.mjs';
import { inlay } from './gnashfin.mjs';
import { SIDES, crackLine, sideOf, skinBy, snap } from './lib/kit.mjs';
import { clawArm, fangs } from './lib/kit2.mjs';
import { saurian } from './tidespine.mjs';

const RAMPS = {
  ...COAL,
  belly: [[0, '#0a080c'], [0.25, '#1f1822'], [0.5, '#3a2f3d'], [0.75, '#594a58'], [1, '#84707f']],
  vein: [[0, '#8a2004'], [0.4, '#e05808'], [0.7, '#ff9010'], [1, '#ffc832']],
  eye: [[0, '#a83404'], [0.4, '#ec7008'], [0.75, '#ffa820'], [1, '#ffd870']],
};
const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
const SP = [[0, -7.0, 28.0, 3.7], [0, -4.8, 26.0, 4.3], [0, -2.0, 23.0, 5.3], [0, 0.8, 19.4, 6.3], [0, 3.8, 15.6, 6.7], [0, 7.8, 12.4, 6.1], [0.5, 12.2, 9.8, 5.0], [3.4, 16.2, 8.3, 4.2], [8.0, 18.2, 8.2, 3.6], [12.8, 17.6, 10.8, 3.1], [15.6, 16.6, 15.6, 2.6], [15.6, 15.8, 21.0, 2.0], [14.4, 15.2, 25.0, 1.0]];
const BELLY = [[0, [0, -1, -0.5]], [0.25, [0, -1, -0.35]], [0.42, [0, -0.6, -1]], [0.55, [0, 0, -1]], [0.68, [0, 0.2, -1]], [0.78, [1, 0.2, -0.6]], [1, [1, 0, 0]]];
const N = SP.length - 1; const TU = [6, 7.2, 8.4, 9.6, 10.8].map((i) => i / N);
export const TAIL_JOINTS = TU.length;
export const J = {
  body: [0, 7.4, 13.6], chest: [0, 1.8, 18.8], neck: [0, -2.4, 23.4], head: [0, -6.0, 27.6], hip: lr([4.2, 7.0, 13.2]), knee: lr([7.0, 1.6, 9.0], 0.6), ankle: lr([7.0, 5.0, 3.6], 1.2),
  shoulder: lr([6.6, -1.6, 21.4]), elbow: lr([10.6, -0.4, 16.8]), wrist: lr([10.6, -6.4, 13.6]), sail: [0, 4.6, 20.0], tail: TU.map((u) => spline(SP, u).slice(0, 3)), fan: spline(SP, 10.9 / N).slice(0, 3),
};
const plates = slabs(4.6, 5, (p) => 0.5 + 0.5 * ss(-3, 2, p[1]), 0.26);
const B = saurian({
  SP, BELLY, J, box: [[-12.6, -12.6, 1.8], [19.4, 23.4, 34]], leg: [5.1, 3.9, 3.2, 2.8], toe: 7.4, half: (u) => mix(30, 40, ss(0.1, 0.3, u)) + 14 * ss(0.5, 0.62, u) - 6 * ss(0.8, 0.95, u), neckU: 0.14, chestU: 0.2, bodyU: 0.36, tailU: TU, tris: [5400, 1300, 460], clawM: 'claw', foot: 0.44, seat: 2.6,
  mass: [[ell([7.0, 5.4, 5.6], [0, 0.2, 20.2]), 1.6], [ell([6.6, 6.2, 5.4], [0, 6.6, 14.2]), 1.8], [both(ell([3.4, 1.9, 2.5], [3.0, -4.0, 22.2])), 0.7], [both(ell([1.9, 1.5, 1.5], [1.9, -4.6, 17.0])), 0.5], [both(ell([1.8, 1.5, 1.4], [1.8, -3.0, 13.8])), 0.5], [both(ell([2.2, 3.4, 3.6], [5.6, 2.6, 18.6])), 0.7]],
  marks: (p) => { const u = B.X.near(p); const t = (u - 0.45) * 15; const f = t - Math.floor(t); const k = ss(0.46, 0.54, u); return plates(p) * (1 - k) - 0.32 * k * ss(0.14, 0.02, Math.min(f, 1 - f)) + 0.1 * k * (f - 0.4); },
});
const { F, X } = B;

const HF = field([-3.6, -6.6, -3.8], [3.6, 4.0, 3.2], 0.11);
HF.add(ell([2.4, 2.7, 1.8], [0, 0.5, 0.3])); HF.add(ell([2.5, 2.2, 1.6], [0, 0, -0.75]), 0.8); HF.add(cone([0, -1.2, -0.35], [0, -4.0, -0.78], 1.85, 1.35), 0.9); HF.add(ell([1.5, 1.0, 1.08], [0, -4.5, -0.7]), 0.5);
HF.add(both(cone([1.8, -1.25, 1.02], [0.8, -2.9, 0.46], 0.52, 0.46)), 0.45); HF.add(both(cone([1.9, -1.0, -0.7], [1.2, -3.8, -0.55], 0.5, 0.36)), 0.4);   // the slab over the eyes, the muzzle's edge under them
HF.add(both(ell([0.42, 0.42, 0.32], [0.7, -5.1, -0.22])), 0.25); HF.sub(both(ell([0.14, 0.32, 0.12], [0.78, -5.42, -0.18])), 0.08);
const lipZ = (x, y = 0) => -1.34 + 0.02 * x * x + 0.13 * Math.max(0, y + 3.4) + 0.06 * Math.sin((y + 5.4) * 2.1);
const ER = [1.75, 1.35];
const HEAD = headOf({ F: HF, at: [0, -9.6, 30.2], pitch: 1, k: 1.98, lipZ, yc: -1.5, deep: 1.05, r: ER, eye: [1.62, 0.3, { sink: 0.06, side: 0.7, flat: 0.35, tilt: 18 }], jawAt: [0, -0.2, -1.0], bulge: 0.22 });
export const EYES = HEAD.EYES; J.eye = HEAD.eye; J.jaw = HEAD.jaw; J.crest = HEAD.H.p([0, 0.2, 1.8]); J.plume = add(J.fan, [-0.4, 0, 5.0]);
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  B.draw(S); heart(S); lava(S); head(S); for (const s of SIDES) arm(S, s); flames(S);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

/** The burning heart on the breast: a flame-shaped leaf of light, ragged at its edge. */
function heart(S) {
  const zig = (z) => 0.32 * Math.abs(((z * 0.9) % 1 + 1) % 1 - 0.5) * 2; const w = (z) => (z > 17.4 ? 3.3 * (1 - clamp((z - 17.4) / 5.2)) ** 1.25 : 3.3 * (1 - clamp((17.4 - z) / 4.6) ** 1.7)); const q = (p) => Math.abs(p[0]) - w(p[2]) * (1 - zig(p[2] + Math.abs(p[0]) * 0.7));
  inlay(S, 'heart', F, [-4.4, -9, 12], [4.4, 1, 23.6], (p) => (p[1] > 1 ? 6 : Math.max(q(p) * 0.8, 12.6 - p[2], p[2] - 22.8)), { h: 0.18, by: 0.3, tris: 800, colour: 1.6, crease: 0.8, skin: B.w, ao: 0, paint: (p) => { const r = Math.max(Math.abs(p[0]) / 3.0, 0) + 0.7 * Math.abs(p[2] - 17.6) / 5; const s = 1.0 - 0.8 * ss(0.1, 1.0, r) - 0.2 * ss(-0.5, 0.05, q(p)); return { m: 'core', s, glow: 0.42 * ss(0.35, 0.9, s) }; } });
}

/** Lava in the seams: along the ribs, up the throat, over thighs and knees, down the spine and the tail. */
function lava(S) {
  const front = (x, z) => { const p = [x, -16, z]; for (let i = 0; i < 80 && F.at(...p) > 0.02; i++) p[1] += clamp(F.at(...p) * 0.8, 0.02, 1); return p; }; let n = 0;
  const skin = { ...F, at: (...p) => F.at(...p) - 0.2 };   // over the belly plate as well
  const run = (pts, w = 0.3) => crackLine(S, `lava ${n++}`, skin, pts, w * 1.25, (p) => B.w(p), null, 0.4, 'vein'); const F2 = (l) => l.map(([x, z]) => front(x, z));
  run(F2([[0, 21.6], [0.25, 22.8], [-0.2, 24.2], [0.15, 25.4]]), 0.34); run(F2([[0, 13.4], [-0.3, 12.2], [0.2, 11.0]]), 0.3);
  for (const o of [1, -1]) {
    const v = o > 0 ? 0 : 0.35; const M = (l) => F2(l.map(([x, z]) => [x * o, z + v]));
    run(M([[0.1, 21.6], [1.4, 22.2], [2.4, 23.4], [3.8, 24.2], [4.6, 25.4]]), 0.36); run(M([[0.8, 20.4], [2.4, 20.2], [3.6, 21.2], [5.2, 21.0], [6.2, 22.0]]), 0.34); run(M([[3.6, 21.2], [4.2, 22.4], [5.4, 23.0]]), 0.24); run(M([[1.8, 18.8], [3.2, 18.5], [4.4, 19.3], [5.8, 18.9], [6.4, 17.6]]), 0.32); run(M([[2.4, 17.0], [3.6, 16.3], [4.6, 16.9], [5.8, 16.4]]), 0.3); run(M([[3.6, 16.3], [3.4, 15.0], [4.4, 14.0]]), 0.24); run(M([[1.5, 14.6], [2.2, 13.5], [1.9, 12.2]]), 0.24); run(M([[2.4, 23.4], [1.6, 24.4], [2.2, 25.6]]), 0.24);
    const k = J.knee[o > 0 ? 'L' : 'R']; const T = (l) => l.map(([x, y, z]) => snap(F, add(k, [x * o, y, z])));
    run(T([[-3.4, -1.2, 5.6], [-1.6, -2.4, 4.4], [-0.6, -3.2, 2.8], [0.8, -3.6, 1.8], [0.3, -4.2, 0.2], [1.0, -3.8, -1.6]]), 0.34); run(T([[0.8, -3.6, 1.8], [2.6, -2.4, 2.8], [3.6, -0.6, 2.2], [4.2, 1.2, 3.2], [4.4, 3.8, 2.4]]), 0.32); run(T([[2.6, -2.4, 2.8], [2.4, -1.8, 4.6], [3.4, 0.2, 5.8]]), 0.24); run(T([[-0.6, -3.2, 2.8], [-2.2, -2.6, 2.0], [-2.8, -1.6, 0.6]]), 0.24); run(T([[4.2, 1.2, 3.0], [3.8, 1.8, 5.4], [3.2, 3.4, 7.0]]), 0.24);
    const D = (l) => l.map(([u, g]) => X.back(F, u, g * o).p); run(D([[0.17, 34], [0.22, 46], [0.27, 40], [0.32, 52], [0.38, 44]]), 0.28); run(D([[0.27, 40], [0.285, 66], [0.31, 84]]), 0.24); run(D([[0.38, 44], [0.41, 60], [0.45, 72]]), 0.22);
  }
  for (const [a, b] of [[0.5, 0.86]]) run(Array.from({ length: 16 }, (_, i) => X.back(F, mix(a, b, i / 15), 26 + 7 * Math.sin(i * 1.9)).p), 0.3);
}

function head(S) {
  const coal = slabs(1.7, 17, (p) => ss(-2.2, 0.2, p[1]), 0.2);
  HEAD.draw(S, {
    tris: 3200, jawTris: 700, jawM: 'skin', jawTone: 0.44, chin: [[ell([1.35, 1.0, 0.55], [0, -4.0, -2.2]), 0.5]], tongue: [[0, -2.9, -1.86], [0.95, 1.7, 0.24]], depth: 0.65, lash: 0.27, lashM: 'ember', layers: slitEye(ER, { pupil: [0.22, 0.85], glow: 0.3 }), lid: (x) => 0.44 + 0.34 * x,
    teeth: (mouth, H) => fangs(S, mouth, lipZ, H, 1.98, [12, 27, 42, 57].flatMap((a, i) => [1, -1].flatMap((o) => [[o, a, [0.5, 0.72, 0.5, 0.44][i], 0.17, 1], [o, a + 7, [0.45, 0.55, 0.42, 0.36][i], 0.15, 0]])), { inset: 0.34 }),
    paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.5 + 0.27 * n[2] - 0.6 * cav + 0.26 * (ridge - 0.25) + coal(p) }),
  });
  for (const o of [1, -1]) crackLine(S, `cheek lava ${o}`, HF, [[2.3, 0.8, 0.9], [2.45, 0.9, -0.2], [2.4, 0.5, -1.2]].map(([x, y, z]) => snap(HF, [x * o, y, z])), 0.17, headW, HEAD.H, 0.4, 'vein');
}

/** Ball shoulders and thick forearms, each its own plate of coal, lava between them; the hand is the line's. */
function arm(S, s) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const bones = skinBy([['chest', ell([6.0, 5.2, 5.6], [0, 0.2, 20.0])], [`arm${s}`, cone(a, e, 3.0, 2.3)], [`fore${s}`, cone(e, w, 2.6, 2.2)]], 1.6);
  clawArm({ ...S, surface: (n, f, q) => (n.startsWith('arm') ? 0 : S.surface(n, f, q)) }, s, { a, e, w, bones, size: 1.72, m: 'skin', cm: 'claw', cs: 0.6, open: 0.08, long: 0.85, hold: [0.55, -0.35, 0.8], tris: [700, 460], tone: -0.02 });
  const f = field([0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 4.4), [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 4.4), 0.2); const y = unit(sub(w, e));
  f.add(ell([3.2, 3.3, 3.5], add(a, [o * 0.5, 0, 0]))); f.add(cone(a, e, 2.6, 2.1), 0.35); f.add(ell([2.3, 2.5, 2.6], add(lerp3(a, e, 0.56), [o * 0.2, -0.7, 0])), 0.35); f.add(ell([2.0, 2.0, 2.0], e), 0.3); f.add(cone(add(e, mul(y, 0.6)), lerp3(e, w, 0.62), 2.5, 2.5), 0.25); f.add(cone(lerp3(e, w, 0.62), w, 2.4, 1.75), 0.4);
  const coal = slabs(4.0, 31, () => 1, 0.18);
  S.surface(`arm ${s}`, f, { tris: 820, crease: 0.9, ao: 0.32, whole: true, skin: bones, paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.5 + 0.26 * n[2] - 0.75 * cav + 0.24 * (ridge - 0.2) + coal(p) }) });
  const z = across([o * 0.75, -0.3, 0.6], y); const x = cross(y, z); const P = (t, g, r = 3.2) => snap(f, add(lerp3(e, w, t), add(mul(z, Math.cos(g * DEG) * r), mul(x, Math.sin(g * DEG) * r)))); const Q = (dx, dy, dz) => snap(f, add(a, [dx * o, dy, dz])); const run = (nm, pts, wd) => crackLine(S, `${nm} ${s}`, f, pts, wd * 1.25, bones, null, 0.4, 'vein');
  run('fore a', [P(0.1, -50), P(0.3, -10), P(0.42, 20), P(0.7, 34), P(0.95, 20)], 0.32); run('fore b', [P(0.3, -10), P(0.55, -34), P(0.8, -50)], 0.26); run('fore c', [P(0.42, 20), P(0.3, 60), P(0.2, 96)], 0.24); run('ball', [Q(0.4, -3, 3.2), Q(2.6, -2.2, 2.6), Q(3.8, -1.2, 0.6), Q(3.9, -0.4, -1.8)], 0.28); run('ball b', [Q(1.0, 3.2, 2.6), Q(3.2, 2.4, 1.0), Q(3.6, 1.6, -1.6)], 0.24);
}

function flames(S) {
  const H = HEAD.H; const L = (k, ...l) => ({ pts: l.map((q) => H.p(q)), r: [0.8, 1, 0.62, 0.02].map((v) => v * k) });
  // the mane: it catches on the forehead and streams up and back
  fire(S, 'mane', [
    L(1.15, [0, -1.9, 0.9], [0.15, -2.0, 2.1], [-0.25, -1.3, 3.1], [0.3, -0.2, 4.6]), L(0.95, [-0.6, -1.5, 1.0], [-1.05, -1.5, 1.9], [-0.95, -0.9, 2.7], [-1.6, 0.1, 3.6]), L(0.95, [0.65, -1.5, 1.0], [1.15, -1.4, 2.0], [1.0, -0.7, 2.9], [1.8, 0.4, 4.0]),
    L(1.45, [0, -0.7, 1.4], [-0.2, -0.4, 3.0], [0.4, 0.8, 4.4], [-0.1, 2.4, 6.6]), L(1.0, [-0.9, -0.5, 1.2], [-1.5, 0.0, 2.3], [-1.3, 1.1, 3.2], [-2.2, 2.4, 4.3]), L(1.0, [0.9, -0.5, 1.2], [1.4, 0.2, 2.4], [1.3, 1.4, 3.5], [2.1, 3.0, 5.2]),
    L(1.35, [0.1, 0.6, 1.5], [0.4, 1.4, 2.9], [0.0, 2.8, 4.0], [0.7, 4.8, 5.8]), L(0.95, [-0.8, 0.8, 1.3], [-1.2, 1.9, 2.1], [-0.9, 3.0, 2.8], [-1.6, 4.6, 3.8]), L(0.95, [0.9, 1.0, 1.2], [1.4, 2.0, 1.9], [1.2, 3.2, 2.5], [2.0, 4.9, 3.4]), L(1.0, [0, 1.8, 1.2], [-0.2, 2.9, 1.9], [0.2, 4.0, 2.2], [-0.4, 5.4, 3.0]),
  ], { tris: 2000, h: 0.24, soft: 0.8, soften: 0.6, top: 1.0, tip: 0.76, edge: 0.4, glow: 0.34, skin: () => [['crest', 1]] });
  const back = (u, g, k = -0.2) => X.back(F, u, g, k); const lean = [0.42, 0.42, 0.95];
  for (const [i, [u, g, l, w, b, nn]] of [[0.12, 8, 7.4, 2.1, 0.13, 5], [0.2, -8, 10.4, 2.8, -0.12, 5], [0.28, 10, 11.2, 3.0, 0.12, 5], [0.36, -8, 9.6, 2.7, -0.13, 5], [0.43, 8, 7.4, 2.2, 0.13, 5]].entries()) { const q = back(u, g); flameTuft(S, `spine ${i}`, { at: q.p, up: add(mul(q.n, 0.7), lean), side: [0.75, 0.65, -0.3], L: l, W: w, bow: b, n: nn, tris: 380, h: 0.26, sink: 1.4, skin: (p) => { const k = ss(0.4, 3, Math.hypot(...sub(p, q.p))); const j = u > 0.33 ? 'body' : 'chest'; return u > 0.4 ? [['body', 1]] : [[j, 1 - k], ['sail', k]]; } }); }
  for (const [i, [u, g, l, w, b]] of [[0.5, -6, 5.4, 1.6, -0.14], [0.565, 8, 5.0, 1.5, 0.14], [0.63, -8, 4.6, 1.4, -0.14], [0.7, 8, 4.4, 1.3, 0.14], [0.76, -10, 3.8, 1.15, -0.14]].entries()) { const q = back(u, g); const w0 = B.w(q.p); flameTuft(S, `tail flame ${i}`, { at: q.p, up: add(mul(q.n, 0.8), [0, 0, 0.8]), side: [0.9, -0.4, 0], L: l, W: w, bow: b, skin: () => w0 }); }
  const c = X.at(0.88); const P = (x, y, z) => add(c, [x, y, z]); const K = (k, ...l) => ({ pts: l.map((q) => P(...q)), r: [0.8, 1, 0.62, 0.02].map((v) => v * k) });
  fire(S, 'plume', [
    { pts: [P(-0.4, 0.4, -0.6), P(1.4, 0.4, 5.0), P(-0.8, 0.2, 10.2), P(1.6, 0, 14.6), P(-0.6, 0, 19.4)], r: [2.5, 2.5, 1.9, 1.1, 0.04] }, { pts: [P(1.4, 0.5, 2.0), P(2.2, 0.5, 7.4), P(1.0, 0.4, 10.6), P(3.2, 0.3, 15.4)], r: [2.0, 1.9, 1.1, 0.03] }, K(1.6, [1.6, 0.4, -0.6], [3.9, 0.2, 3.0], [3.7, 0, 6.4], [6.6, -0.2, 11.0]), K(1.5, [-1.8, 0.2, 0], [-3.9, 0, 3.4], [-3.4, 0, 7.0], [-6.0, 0, 12.0]), K(1.4, [2.6, 0, -2.6], [5.0, -0.2, 0.2], [4.8, -0.2, 2.8], [7.2, -0.2, 6.0]), K(1.4, [-2.0, 0, -2.4], [-4.4, -0.2, 0], [-4.4, -0.2, 2.2], [-6.6, -0.2, 5.0]),
    K(1.7, [0.4, 2.0, -0.4], [0.8, 3.6, 3.4], [-0.2, 3.4, 7.0], [1.4, 4.0, 11.0]), K(1.5, [-0.4, -1.8, 1.0], [0.4, -3.0, 4.4], [-0.8, -2.8, 7.4], [0.4, -3.0, 11.6]),
  ], { tris: 1700, h: 0.3, soft: 1.1, soften: 1.0, N: 16, top: 1.02, tip: 0.78, edge: 0.42, glow: 0.34, skin: (p) => { const a = ss(c[2] - 2.5, c[2] + 1.5, p[2]); const b = ss(c[2] + 5, c[2] + 12, p[2]); return [['tail5', 1 - a], ['fan', a * (1 - b)], ['plume', a * b]]; } });
}
export default { build, J };

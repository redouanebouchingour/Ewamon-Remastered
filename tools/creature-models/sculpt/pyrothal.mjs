// Pyrothal (Dragon, Serpyre grown legs): the armoured sky drake on two feet. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a lean, muscular blue dragon in a fighter's stance, one clawed fist raised, the other hand hanging open; a long wedge of a head with a yellow jaw whose edge zigzags
// up over the cheek, a small amber eye under a hard brow, a golden double blade of a horn on the nose, notched along its front; long blue spikes swept back from the skull; a golden
// yellow front from throat to belt and on under the tail; shards of ice behind the shoulders, along the forearms, on the knees and in a row down the spine and tail; a yellow oval
// between the shoulder blades; great hooked claws of dark horn on hands and feet, one more behind each heel.
// The stance is the game's: facing -Y, the tail swung to its left.
//
// Body: `saurian` (sculpt/tidespine.mjs), head: `headOf` (sculpt/coalette.mjs), horn and nape: Serpyre's.
import { DEG, across, add, both, cone, cross, ell, field, lerp3, mix, mul, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { headOf, slitEye } from './coalette.mjs';
import { inlay, outline } from './gnashfin.mjs';
import { horn } from './grubolt.mjs';
import { SIDES, shard, sideOf, skinBy, snap } from './lib/kit.mjs';
import { clawArm, fangs } from './lib/kit2.mjs';
import { sm } from './lib/skin.mjs';
import { goldBlade } from './serpyre.mjs';
import { saurian } from './tidespine.mjs';

const RAMPS = {
  skin: [[0, '#061426'], [0.22, '#0c2c4a'], [0.45, '#164c78'], [0.65, '#2470a2'], [0.85, '#469cc6'], [1, '#8ecce8']],
  belly: [[0, '#5c340a'], [0.3, '#ac681a'], [0.55, '#e4982a'], [0.8, '#fdbc42'], [1, '#ffdc84']],
  gold: [[0, '#6c3c08'], [0.3, '#b46c16'], [0.58, '#ec9e28'], [0.82, '#ffc44c'], [1, '#ffe49c']],
  ice: [[0, '#1a5478'], [0.3, '#3a8ab0'], [0.55, '#5cb0d2'], [0.8, '#84d4ea'], [1, '#b4ecfa']],
  claw: [[0, '#120e10'], [0.35, '#342c2e'], [0.65, '#5a4e50'], [1, '#9a8c8a']],
  stone: [[0, '#0c1634'], [0.5, '#24447c'], [1, '#5c8ec4']],
  eye: [[0, '#7a3c06'], [0.4, '#d8860c'], [0.75, '#ffb828'], [1, '#ffe08a']],
  ink: [[0, '#03050e'], [0.5, '#0c1430'], [1, '#30508c']],
  white: [[0, '#b0b8c8'], [1, '#ffffff']],
  bone: [[0, '#b0a890'], [1, '#fffcee']],
  mouth: [[0, '#38080c'], [0.5, '#943038'], [1, '#e87c74']],
  tongue: [[0, '#a83c48'], [1, '#f49088']],
};
const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
const SP = [[0, -7.4, 28.0, 2.9], [0, -5.2, 26.0, 3.3], [0, -2.4, 23.2, 4.3], [0, 0.6, 19.6, 5.1], [0, 3.6, 16.0, 4.7], [0, 7.4, 13.0, 5.5], [0.4, 11.4, 10.6, 5.0], [3.0, 15.4, 9.0, 4.0], [7.2, 17.4, 8.7, 3.0], [11.4, 17.0, 11.0, 2.2], [13.8, 16.0, 15.4, 1.8], [14.2, 15.2, 20.4, 1.35], [12.8, 14.6, 25.4, 0.5]];
const BELLY = [[0, [0, -1, -0.5]], [0.25, [0, -1, -0.35]], [0.42, [0, -0.6, -1]], [0.55, [0, 0, -1]], [0.68, [0, 0.2, -1]], [0.78, [1, 0.2, -0.6]], [1, [1, 0, 0]]];
const N = SP.length - 1; const TU = [6, 7.2, 8.4, 9.6, 10.8].map((i) => i / N);
export const TAIL_JOINTS = TU.length;
export const J = {
  body: [0, 7.2, 13.6], chest: [0, 1.8, 18.6], neck: [0, -2.6, 23.6], head: [0, -6.4, 27.2], hip: lr([4.4, 5.6, 13.2]), knee: lr([6.7, 1.0, 9.8], 0.7), ankle: lr([6.9, 5.2, 3.8], 1.4),
  shoulder: lr([5.6, -1.2, 21.6]), elbow: { L: [9.4, 0.2, 17.0], R: [-9.9, -1.6, 17.8] }, wrist: { L: [10.4, -5.2, 13.8], R: [-12.6, -6.2, 21.0] }, sail: [0, 4.0, 21.0], tail: TU.map((u) => spline(SP, u).slice(0, 3)), fan: spline(SP, 11.2 / N).slice(0, 3),
};
const B = saurian({
  SP, BELLY, J, box: [[-11.8, -13.0, 1.8], [17.4, 22.6, 33]], leg: [3.3, 3.0, 2.7, 2.15], toe: 7.4, half: () => -30, neckU: 0.14, chestU: 0.2, bodyU: 0.36, tailU: TU, tris: [5800, 2000, 560], clawM: 'claw', foot: 0.48,
  mass: [[ell([6.0, 4.8, 4.8], [0, 0.0, 20.6]), 1.6], [ell([5.8, 5.8, 5.0], [0, 7.4, 14.4]), 2.2], [both(ell([2.0, 3.0, 3.6], [4.6, 1.6, 19.2])), 0.7]],
  marks: (p) => { const u = B.X.near(p); const t = (u - 0.5) * 24; const f = t - Math.floor(t); const k = ss(0.52, 0.6, u); return -0.22 * k * ss(0.14, 0.02, Math.min(f, 1 - f)) + 0.08 * k * (f - 0.4) + 0.12 * ss(5.4, 3, Math.hypot((Math.abs(p[0]) - 8) * 0.8, p[1] - 2.4, (p[2] - 11.8) * 0.7)); },
});
const { F, X } = B;
// the haunches run into the thighs and the tail root is as wide as the hips: one slope from the waist to the tail, no cleft
F.add(cone([0, 7.6, 13.8], [0.3, 12.6, 10.6], 6.3, 5.4), 3.0); F.add(both(cone([4.2, 7.0, 14.6], [6.3, 3.6, 9.6], 3.6, 3.0)), 3.4); F.add(both(ell([3.4, 4.6, 4.4], [3.6, 9.4, 12.4])), 3.6); F.add(both(ell([2.6, 3.4, 3.6], [4.4, 4.0, 16.6])), 3.0);

const HF = field([-3.5, -7.4, -3.6], [3.5, 4.0, 3.2], 0.11);
HF.add(ell([2.2, 2.7, 1.75], [0, 0.4, 0.3])); HF.add(ell([2.35, 2.2, 1.5], [0, 0, -0.65]), 0.8); HF.add(cone([0, -1.2, -0.2], [0, -4.6, -0.72], 1.62, 1.1), 0.9); HF.add(ell([1.25, 1.0, 0.95], [0, -5.3, -0.66]), 0.5);
HF.add(both(cone([2.0, -0.8, 1.3], [0.62, -3.2, 0.52], 0.48, 0.4)), 0.4); HF.add(both(cone([2.0, -0.8, 1.3], [2.4, 1.0, 1.7], 0.46, 0.2)), 0.35); HF.add(both(ell([0.4, 0.42, 0.3], [0.62, -5.8, -0.16])), 0.25); HF.sub(both(ell([0.13, 0.32, 0.11], [0.7, -6.12, -0.12])), 0.08);
const zig = (y) => { const t = ((y + 6.4) * 0.72) % 1; return 1 - Math.abs(2 * (t < 0 ? t + 1 : t) - 1); };
const lipZ = (x, y = 0) => -1.36 + 0.03 * x * x + 0.17 * Math.max(0, y + 4.0) + 0.05 * Math.sin((y + 6.0) * 2.2);
const ER = [1.65, 1.3];
const HEAD = headOf({ F: HF, at: [0, -9.4, 30.4], pitch: -3, k: 1.86, lipZ, yc: -1.7, deep: 1.0, r: ER, eye: [1.52, 0.44, { sink: 0.04, side: 0.7, flat: 0.35, tilt: 20 }], jawAt: [0, -0.3, -1.0], bulge: 0.22 });
const H = HEAD.H; export const EYES = HEAD.EYES; J.eye = HEAD.eye; J.jaw = HEAD.jaw; J.crest = H.p([0, 0.8, 1.6]); J.frill = { L: H.p([1.9, 0.9, 0.2]), R: H.p([-1.9, 0.9, 0.2]) };
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(2404);
  B.draw({ ...S, surface: (n, f, q) => (n === 'belly' ? 0 : S.surface(n, f, q)) }); shield(S); head(S); mane(S); for (const s of SIDES) { arm(S, s, R); heel(S, s); } ice(S, R); backplate(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

/** Its golden front: one long shield, widest across the breast, that narrows between the legs and runs on as a band under the tail. */
const WIDE = [1.1, 1.25, 1.9, 2.8, 3.7, 4.35, 4.6, 4.2, 3.4, 2.8, 2.5];   // half its width from z = 8 up to 30
const shieldAt = (p) => {
  const u = X.near(p); const a = X.round(p, u); const r = X.r(u); const front = Math.max(Math.abs(p[0] - X.at(u)[0]) - spline1(WIDE, (p[2] - 8) / 22), (a - 100) * 0.09, (u - 0.6) * 40);
  const tail = Math.max((a - 40 * ss(0.44, 0.7, u)) * DEG * r * 1.05, (0.44 - u) * 40); return Math.max(sm(front, tail, 1.2), (u - 0.985) * 30);
};
function shield(S) { inlay(S, 'belly', F, F.lo, F.hi, shieldAt, { h: 0.2, by: 0.16, tris: 2000, skin: B.w, crease: 0.9, paint: (p, n, { cav }) => { const u = X.near(p); const t = u * 24; const q = t - Math.floor(t); return { m: 'belly', s: 0.66 + 0.2 * n[2] - 0.1 * n[1] - 0.5 * cav - 0.2 * ss(0.12, 0.02, Math.min(q, 1 - q)) * ss(0.56, 0.66, u) }; } }); }

function head(S) {
  HEAD.draw(S, {
    tris: 3200, jawTris: 700, jawTone: 0.68, chin: [[ell([1.1, 0.95, 0.5], [0, -4.6, -2.05]), 0.5]], tongue: [[0, -3.2, -1.84], [0.8, 1.9, 0.24]], depth: 0.62, lash: 0.27, layers: slitEye(ER, { pupil: [0.24, 0.85], glow: 0.2 }), lid: (x) => 0.42 + 0.34 * x,
    cheek: { lo: [-3.3, -2.6, -3.2], hi: [3.3, 2.6, 0.9], sd: (p) => Math.max(Math.hypot((p[1] + 0.3) * 0.72, (p[2] + 1.0) * 0.9) - 1.5, p[2] - 0.1 - 0.5 * zig(p[1])), tris: 520 },
    teeth: (mouth) => fangs(S, mouth, lipZ, H, 1.86, [[1, 10, 0.55, 0.17, 1], [-1, 10, 0.55, 0.17, 1], [1, 24, 0.85, 0.22, 1], [-1, 24, 0.85, 0.22, 1], [1, 38, 0.5, 0.16, 1], [-1, 38, 0.5, 0.16, 1], [1, 52, 0.62, 0.18, 1], [-1, 52, 0.62, 0.18, 1], [1, 17, 0.6, 0.17, 0], [-1, 17, 0.6, 0.17, 0], [1, 32, 0.5, 0.15, 0], [-1, 32, 0.5, 0.15, 0], [1, 46, 0.5, 0.15, 0], [-1, 46, 0.5, 0.15, 0]], { inset: 0.24 }),
    paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.54 + 0.25 * n[2] - 0.55 * cav + 0.24 * (ridge - 0.25) }),
  });
  // the horn: a short blade in front of a tall one, notched down its leading edge
  goldBlade(S, H, { pts: outline([[[-5.2, 0.0], [-5.1, 2.9]], [[-5.1, 2.9], [-4.5, 1.9]], [[-4.5, 1.9], [-4.2, 2.7], [-3.9, 2.65]], [[-3.9, 2.65], [-3.6, 3.6], [-3.3, 3.55]], [[-3.3, 3.55], [-3.0, 4.6], [-2.7, 4.55]], [[-2.7, 4.55], [-2.4, 5.3], [-1.7, 6.6]], [[-1.7, 6.6], [-1.8, 4.6], [-1.9, 2.8], [-2.4, 0.6]], [[-2.4, 0.6], [-5.2, 0.0]]]), T: (y, z) => mix(0.78, 0.24, ss(0.2, 5.2, z)), tris: 620, skin: headW, ridge: 1.1, lean: [0.5, 1] });
}

/** The mane: long flat spikes swept back from the skull, the tallest in the middle. */
function mane(S) {
  // [x, y, z in the head's numbers, the way it points, length, half width, joint]
  const L = [[0, 0.2, 1.7, 0, 0.8, 1.0, 5.6, 0.95, 'crest'], [0, 1.6, 1.6, 0, 1, 0.62, 4.6, 0.85, 'crest'], [0, 2.5, 0.8, 0, 1, 0.1, 3.4, 0.8, 'crest'], [0, 2.7, -0.4, 0, 1, -0.4, 2.6, 0.75, 'crest']];
  for (const o of [1, -1]) { const j = `frill${o > 0 ? 'L' : 'R'}`; L.push([1.1 * o, 0.7, 1.45, 0.42 * o, 0.85, 0.85, 4.7, 0.85, 'crest'], [1.65 * o, 0.7, 0.95, 0.7 * o, 0.85, 0.5, 4.2, 0.8, j], [2.0 * o, 0.8, 0.2, 0.85 * o, 0.85, 0.14, 3.5, 0.72, j], [1.95 * o, 0.9, -0.6, 0.85 * o, 0.85, -0.2, 2.7, 0.64, j], [1.7 * o, 0.9, -1.4, 0.75 * o, 0.8, -0.5, 2.0, 0.56, j], [1.1 * o, 2.2, 0.9, 0.35 * o, 1, 0.35, 3.8, 0.8, 'crest'], [1.3 * o, 2.2, -0.2, 0.5 * o, 1, -0.1, 3.0, 0.74, 'crest'], [0.8 * o, 2.5, -1.0, 0.3 * o, 1, -0.55, 2.4, 0.7, 'crest']); }
  L.forEach(([x, y, z, dx, dy, dz, l, w, j], i) => { const a = snap(HF, [x, y, z], -0.35); const d = unit([dx, dy, dz]); const up = across([0, -0.2, 1], d); const p = (t, k = 0) => H.p(add(add(a, mul(d, l * t)), mul(up, k * l))); const c = H.p(a); horn(S, `spike ${i}`, { pts: [p(0), p(0.33, -0.035), p(0.68, -0.02), p(1, 0.06)], R: (t) => 1.86 * w * (t < 0.22 ? mix(0.8, 1, t / 0.22) : 1 - ((t - 0.22) / 0.78) ** 1.35) + 0.03, flat: 0.5, up: H.n(up), seg: 7, sides: 6, round: 0.6, m: 'skin', col: (t, side, top) => 0.4 + 0.2 * ss(-0.2, 0.9, top) + 0.16 * t - 0.12 * Math.abs(side), skin: (q) => { const k = ss(0.3, 2.6, Math.hypot(...sub(q, c))); return [['head', 1 - k], [j, k]]; } }); });
}

/** Lean, hard arms; three great hooks and a thumb on each hand; ice along the outside of the forearm. */
function arm(S, s, R) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const bones = skinBy([['chest', ell([5.0, 4.6, 5.0], [0, 0.0, 20.4])], [`arm${s}`, cone(a, e, 2.6, 1.9)], [`fore${s}`, cone(e, w, 2.1, 1.7)]], 1.5); const raised = s === 'R';
  clawArm({ ...S, surface: (n, f, q) => (n.startsWith('arm') ? 0 : S.surface(n, f, q)) }, s, { a, e, w, bones, size: 1.75, m: 'skin', cm: 'claw', cs: 0.5, spur: false, open: 0.14, long: 1.12, hold: raised ? [0.75, 0.55, 0.2] : [0.6, -0.3, 0.75], tris: [700, 480], tone: 0 });
  const f = field([0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 4.2), [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 4.2), 0.2); const y = unit(sub(w, e));
  f.add(ell([2.7, 2.8, 3.0], add(a, [o * 0.3, 0, 0]))); f.add(cone(a, e, 2.3, 1.75), 0.5); f.add(ell([1.9, 2.1, 2.3], add(lerp3(a, e, 0.55), [o * 0.1, -0.6, 0])), 0.45); f.add(ell([1.7, 1.7, 1.7], e), 0.4); f.add(cone(add(e, mul(y, 0.4)), lerp3(e, w, 0.5), 1.9, 2.15), 0.45); f.add(cone(lerp3(e, w, 0.5), w, 2.1, 1.45), 0.5);
  S.surface(`arm ${s}`, f, { tris: 820, crease: 0.9, ao: 0.32, whole: true, skin: bones, paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.5 + 0.26 * n[2] - 0.7 * cav + 0.24 * (ridge - 0.2) }) });
  const out = across(raised ? [o * 0.55, 0.3, -0.8] : [o * 0.9, 0.45, 0.1], y); const fore = () => [[`fore${s}`, 1]];
  for (const [i, [t, L, W]] of [[0.12, 2.9, 1.0], [0.4, 3.3, 1.1], [0.7, 2.6, 0.9]].entries()) { const p = snap(f, add(lerp3(e, w, t), mul(out, 3)), -0.4); shard(S, `fore ice ${s}${i}`, { at: p, dir: add(out, mul(y, -0.55)), out: cross(out, y), L, W, flat: 0.6, n: 5, girdle: 0.35, neck: 0.8, skin: fore, m: 'ice', tone: 0.04 * (i - 1) }, R); }
}
/** The claw behind each heel. */
function heel(S, s) { const a = J.ankle[s]; const o = sideOf(s); horn(S, `heel claw ${s}`, { pts: [[a[0] - 0.2 * o, a[1] + 1.4, 1.7], [a[0] - 0.4 * o, a[1] + 2.9, 1.9], [a[0] - 0.5 * o, a[1] + 4.0, 1.1], [a[0] - 0.5 * o, a[1] + 4.4, 0.2]], R: (t) => 0.95 * (1 - t ** 1.9) + 0.03, m: 'claw', col: (t, x, top) => 0.42 + 0.2 * top + 0.1 * t, skin: () => [[`foot${s}`, 1]], seg: 6, up: [1, 0, 0] }); }

function ice(S, R) {
  const chest = () => [['chest', 1]];
  for (const s of SIDES) {
    const o = sideOf(s); for (const [i, [x, y, z, dx, dy, dz, L, W]] of [[4.6, 2.4, 23.6, 0.45, 0.6, 1, 7.4, 1.5], [6.0, 2.0, 22.6, 0.8, 0.6, 0.75, 6.2, 1.3], [3.2, 3.2, 23.6, 0.1, 0.75, 0.9, 5.6, 1.25], [6.2, 2.4, 20.8, 0.8, 0.8, 0.2, 4.2, 1.1]].entries()) { const p = snap(F, [x * o, y, z], -0.8); shard(S, `shoulder ice ${s}${i}`, { at: p, dir: [dx * o, dy, dz], out: [0.3 * o, -0.8, 0.5], L, W, flat: 0.6, n: 6, girdle: 0.32, neck: 0.8, skin: chest, m: 'ice', tone: 0.04 * (i % 2) }, R); }
    const k = J.knee[s]; const p = snap(F, add(k, [0.9 * o, -3.4, 0.2]), -0.5); const w0 = [[`shin${s}`, 0.6], [`leg${s}`, 0.4]]; shard(S, `knee ice ${s}`, { at: add(p, [0, 0.2, -1.8]), dir: [0.18 * o, -0.42, 1], out: [0.35 * o, -1, 0], L: 4.6, W: 1.6, flat: 0.6, n: 6, girdle: 0.4, neck: 0.72, skin: () => w0, m: 'ice', tone: 0.05 }, R); shard(S, `knee ice b ${s}`, { at: add(p, [0.8 * o, 0.8, -1.2]), dir: [0.7 * o, -0.2, 0.8], out: [0.7 * o, -0.7, 0], L: 2.8, W: 0.95, flat: 0.6, n: 5, skin: () => w0, m: 'ice' }, R);
  }
  // down the spine, from between the hips to the tail's end: small kites, each leaning on the next
  // (on the back they stand up rather than out, or from behind they are lumps)
  const K = 17; for (let i = 0; i < K; i++) { const u = mix(0.365, 0.94, i / (K - 1)); const q = X.back(F, u, i % 2 ? 4 : -4, -0.45); const w0 = B.w(q.p); const k = ss(0.6, 0.44, u); const L = 3.6 * (1 - 0.45 * ss(0.5, 0.95, u)) * (i % 2 ? 0.86 : 1.08); const d = lerp3(unit(add(q.n, mul(q.tan, 0.75))), unit([i % 2 ? 0.34 : -0.3, 0.5, 1]), k); shard(S, `spine ${i}`, { at: q.p, dir: d, out: lerp3(unit(cross(q.tan, q.n)), q.n, k), L, W: L * 0.36, flat: 0.72, n: 5, girdle: 0.36, neck: 0.8, skin: () => w0, m: 'ice', tone: 0.05 * (i % 3 - 1) - 0.16 * k }, R); }
}

/** The yellow oval between the shoulder blades. */
function backplate(S) { const c = X.back(F, 0.265, 0, 0); inlay(S, 'back oval', F, add(c.p, [-4, -4, -5]), add(c.p, [4, 4, 5]), (p) => { const d = sub(p, c.p); const v = d[0] * c.tan[0] + d[1] * c.tan[1] + d[2] * c.tan[2]; return (Math.hypot(d[0] / 1.9, v / 3.2) - 1) * 1.9; }, { h: 0.18, by: 0.2, tris: 320, skin: B.w, paint: (p, n, { cav }) => ({ m: 'belly', s: 0.66 + 0.2 * n[2] - 0.4 * cav }) }); }
export default { build, J };

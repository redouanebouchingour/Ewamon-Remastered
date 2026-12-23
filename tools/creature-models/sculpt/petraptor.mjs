// Petraptor (what Shalewing becomes once it is out of its egg): a pterosaur half turned to fossil. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a slim slate-grey flier that stands up on two strong legs; a hooked beak of bare tan bone whose colour runs back under the eye and up behind
// it; a narrow amber eye under a slate brow; an immense pointed crest swept back from the brow, slate, with a tan strip along its front edge and a drop of
// amber at the foot of it; a row of bone thorns down either side of the neck, then one row of round studs down the spine to the tip of the short tail; a tan breastplate in three
// chevrons; on each shoulder a plate of old bone with a hole through it; arms that end in three-clawed hands, and from the wrist a wing: a pierced knuckle
// of bone, a bone bar down the leading edge, and long slate feathers hanging in two layers.
// The stance is the game's: facing -Y, feet apart, the wings hanging half open.
import { DEG, across, add, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, sideOf, skinBy } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { layEye, lids, on, skinPatch } from './burrowyrm.mjs';
import { RAMPS as CHICK, billOf } from './shalewing.mjs';
import { eyeFrame, headFrame } from './shiveruff.mjs';

const RAMPS = {
  ...CHICK, slate: [[0, '#221d20'], [0.2, '#3e373a'], [0.4, '#5b5355'], [0.58, '#787072'], [0.76, '#958d8e'], [0.9, '#b2aaaa'], [1, '#d2cccc']],
  bone: [[0, '#4e2a18'], [0.2, '#84502e'], [0.4, '#b47446'], [0.6, '#dc9864'], [0.78, '#f4b480'], [0.92, '#ffcea4'], [1, '#ffe8cc']],
  amber: [[0, '#8a3a04'], [0.3, '#cc6c0c'], [0.55, '#f2931c'], [0.78, '#ffb63e'], [1, '#fff0c0']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const HEAD = { at: [0, -2.2, 26.4], pitch: 0, k: 1.82 };
const H = headFrame(HEAD);
const lip = (y) => -1.05 + 0.44 * (y + 1.2);
const HF = (() => {
  const f = field([-3.0, -4.0, -3.2], [3.0, 4.0, 3.2], 0.1);
  f.add(ell([1.85, 2.3, 1.75], [0, 0.1, 0.1])); f.add(ell([1.55, 1.9, 1.25], [0, -0.5, -0.7]), 0.7); f.add(cone([0, -0.8, 0.5], [0, -2.0, -0.05], 1.25, 0.95), 0.8);
  f.add([cone([0.7, -2.0, 0.6], [1.62, -0.6, 1.05], 0.3, 0.36), cone([-0.7, -2.0, 0.6], [-1.62, -0.6, 1.05], 0.3, 0.36)], 0.4);   // the brows
  return f;
})();
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeFrame(HF, H, HEAD.k, sideOf(s), [1.22, 0.12], { sink: 0, flat: 0.3, side: 1, tilt: 16 })]));
const ER = [2.1, 1.75];
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k * 0.92, 0.12, ER[1] / HEAD.k * 0.92], EYES[s].local.at, EYES[s].local.axes), 0.25);
const HINGE = [-0.7, -1.15];
export const TAIL = [[0, 4.4, 10.6], [0.8, 8.4, 8.0], [2.6, 12.2, 5.8], [5.0, 15.2, 5.0], [6.6, 16.6, 5.2]]; const TR = [4.3, 3.0, 1.9, 1.0, 0.25];
export const J = {
  hip: lr([3.8, 0.8, 11.0]), knee: lr([5.4, -2.0, 7.0]), ankle: { L: [5.4, 0.2, 2.8], R: [-5.4, 1.0, 2.8] }, body: [0, 1.2, 11], chest: [0, 0.6, 15.6], neck: [0, -0.2, 20.0], head: [0, -0.6, 24.6], jaw: H.p([0, ...HINGE]), crest: H.p([0, 0, 0.8]),
  wing: lr([4.4, 0.6, 18.2]), wing2: lr([11.0, -0.8, 16.6]), tail: TAIL[0], tail2: spline(TAIL, 0.42),
};
const SPINE = [[0, 4.6, 11.6], [0, 0.6, 16.0], [0, 0.0, 20.0], [0, -1.0, 25.4]];   // the middle of the trunk and the neck

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const f = trunk(S); head(S); crest(S); eyes(S); studs(S, f); for (const s of SIDES) { leg(S, s); wing(S, s); }
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

const tailU = (p) => { let m = 1e9; let u = 0; for (let i = 0; i <= 24; i++) { const d = Math.hypot(...sub(p, spline(TAIL, i / 24))); if (d < m) { m = d; u = i / 24; } } return u; };
const tailW = (p) => { const c = chainW('tail', 2, 'body', tailU(p), 0.84); return c.map(([j, w]) => [j === 'tail1' ? 'tail' : j, w]); };
const core = skinBy([['body', ell([4.8, 4.8, 4.6], [0, 1.6, 11.2])], ['chest', ell([4.6, 3.8, 3.4], [0, 0.2, 17.0])], ['neck', cone([0, -0.1, 21.2], [0, -0.8, 23.6], 2.6, 2.4)], ['head', ell([2.6, 3, 2.2], [0, -1.8, 26.6])]], 2.6);
const trunkW = (p) => { const k = ss(4.4, 7.4, p[1]) * ss(14.5, 11.5, p[2]); return k <= 0 ? core(p) : [...core(p).map(([j, w]) => [j, w * (1 - k)]), ...tailW(p).map(([j, w]) => [j, w * k])]; };
function trunk(S) {
  const f = field([-9.4, -6.4, 3.0], [9.4, 18, 27.4], 0.21);
  f.add(ell([4.4, 4.5, 5.2], [0, 1.5, 11.6])); f.add(ell([4.7, 4.0, 4.6], [0, 0.0, 16.6]), 2.4); f.add(cone([0, 0.0, 18.6], [0, -0.4, 22.4], 3.1, 2.45), 2.0); f.add(cone([0, -0.4, 22.4], [0, -1.2, 26.4], 2.45, 2.35), 1.0);
  for (const o of [1, -1]) f.add(cone([o * 2.4, 0.4, 17.8], [o * 5.2, 0.6, 18.0], 2.3, 1.8), 1.2);
  for (let i = 0; i < 24; i++) f.add(cone(spline(TAIL, i / 24), spline(TAIL, (i + 1) / 24), spline1(TR, i / 24), spline1(TR, (i + 1) / 24)), i ? 0.3 : 1.6);
  const sh = (p, n, { cav, ridge }) => 0.58 + 0.17 * n[2] - 0.5 * cav + 0.2 * (ridge - 0.28) - 0.05 * n[0];
  S.surface('trunk', f, { tris: 2800, crease: 1.2, ao: 0.45, whole: true, skin: trunkW, paint: (p, n, q) => ({ m: 'slate', s: sh(p, n, q) }) });
  // the breastplate: broad over the breast, a blunt top, drawn in at the waist; darker below its last chevron
  const half = (z) => spline1([0.9, 2.5, 3.1, 3.2, 2.7, 2.3, 1.5], clamp((z - 6.6) / 13.4)); const Vz = (x, z) => z - 0.55 * Math.abs(x); const L = [9.2, 12.6, 15.9];
  f.warp([-4, -7, 5], [4, 0, 21], (x, y, z) => -0.28 * L.reduce((m, l) => Math.max(m, Math.exp(-(((Vz(x, z) - l) / 0.3) ** 2))), 0) * ss(half(z) + 0.4, half(z) - 0.4, Math.abs(x)));
  skinPatch(S, 'plate', f, [-4.2, -5.4, 5.4], [4.2, 1.2, 21], (p) => Math.max((Math.abs(p[0]) - half(p[2])) * 0.85, p[2] - 19.9 + 0.5 * Math.abs(p[0]), 6.6 - p[2] + 0.5 * Math.abs(p[0]) * 0, p[1] - 0.4), { h: 0.17, by: 0.16, tris: 1100, skin: trunkW, paint: (p, n, q) => { const v = Vz(p[0], p[2]); const e = Math.max(...L.map((l) => (v < l ? ss(l - 1.5, l, v) : 0))); return { m: 'bone', s: (v < L[0] ? 0.42 : 0.64) + 0.12 * n[2] - 0.7 * q.cav - 0.2 * e }; } });
  for (const [i, l] of L.entries()) decal(S, `chevron ${i}`, f, { pts: [-1, -0.5, 0, 0.5, 1].map((t) => { const w = half(l + 1.2) - 0.25; const z = l + 0.55 * Math.abs(t * w); let y = -6; while (f.at(t * w, y, z) > 0 && y < 2) y += 0.05; return [t * w, y, z]; }), w: (t) => 0.17 * Math.sin(Math.PI * mix(0.08, 0.92, t)) ** 0.4, seg: 12, line: true, m: 'bone', s: 0.08, lift: 0.2, ao: 0, skin: trunkW });
  return f;
}

/** Below 0 where the face is bare bone: from the beak back under the eye, and up behind it. */
const boneOf = (p) => { const a = Math.abs(p[0]); const back = p[1] - 0.55; const strip = p[2] + 0.62; const hook = Math.max(Math.abs(Math.hypot(p[1] + 0.85, (p[2] - 0.1) / 0.85) - 1.42) - 0.3, p[2] - 0.85, 0.7 - a, -0.7 - p[1]); return Math.max(Math.min(Math.max(strip, back), hook), -1.75 - p[2]); };
function head(S) {
  const f = HF; const F0 = field(f.lo, f.hi, f.h); F0.v.set(f.v); f.sub(ell([0.62, 1.1, 0.42], [0, -1.5, -1.35]), 0.06);
  const sh = (p, n, { cav, ridge }) => 0.58 + 0.17 * n[2] - 0.5 * cav + 0.25 * (ridge - 0.28);
  S.surface('head', f, { place: H, tris: 2000, crease: 0.6, ao: 0.08, colour: 1.2, error: 0.02, whole: true, skin: on('head'), paint: (p, n, q) => (Math.hypot(p[0] / 0.64, (p[1] + 1.5) / 1.12, (p[2] + 1.35) / 0.44) < 1.04 ? { m: 'mouth', s: 0.15 } : { m: boneOf(p) < -0.25 ? 'bone' : 'slate', s: Math.max(0.4, sh(p, n, q)) }) });
  skinPatch(S, 'cheek', F0, [-2.6, -3.4, -2.2], [2.6, 1.8, 1.6], (p) => Math.max(boneOf(p), Math.hypot(p[0] / 0.7, (p[1] + 1.8) / 0.9, (p[2] + 1.35) / 0.3) < 1 ? 0.3 : -1), { h: 0.09, by: 0.07, tris: 900, place: H, skin: on('head'), paint: (p, n, q) => ({ m: 'bone', s: sh(p, n, q) + 0.04 }) });
  billOf(S, H, {
    lo: [-1.7, -6.0, -4.9], hi: [1.7, -0.4, 1.3], h: 0.085, lip, yc: -1.1, half: (y) => mix(0.72, 0.06, ss(-1.8, -3.7, y)), yf: -3.4, hook: (y) => 1.3 * ss(-3.3, -4.2, y), tris: [1000, 560], deep: [0.24, 0.24],
    up: [[ell([1.0, 1.1, 1.0], [0, -1.5, -0.45]), 0], [cone([0, -1.7, -0.1], [0, -3.2, -0.95], 0.86, 0.62), 0.5], [cone([0, -3.2, -1.0], [0, -4.15, -2.2], 0.62, 0.36), 0.5], [cone([0, -4.15, -2.2], [0, -4.4, -3.7], 0.36, 0.05), 0.3]],
    low: [[ell([0.9, 0.9, 0.5], [0, -1.2, -1.25]), 0], [cone([0, -1.4, -1.35], [0, -3.0, -2.05], 0.62, 0.36), 0.4], [cone([0, -3.0, -2.05], [0, -3.7, -2.4], 0.34, 0.08), 0.2]],
    tongue: { at: [0, -2.1, -1.55], r: [0.36, 0.8, 0.1] }, paint: (p, n, { cav }, under) => ({ m: 'bone', s: 0.62 + 0.17 * n[2] - 0.5 * cav - 0.1 * n[0] - (under ? 0.2 : 0) + (under ? 0 : 0.1 * ss(-0.4, 0.5, p[2])) }),
  });
  for (const o of [1, -1]) S.sweep(`nostril ${o}`, { pts: [[0.5, -2.3, 0.0], [0.56, -2.7, -0.22], [0.54, -3.05, -0.5]].map(([x, y, z]) => H.p([o * x * 1.02, y, z])), seg: 4, sides: 5, up: [o * 0.8, 0, 0.6], whole: true, ao: 0, width: (t) => 0.2 * Math.sin(Math.PI * mix(0.12, 0.9, t)), thick: 0.12, paint: () => ({ m: 'ink', s: 0.5 }), skin: on('head') });
}
function eyes(S) {
  const lid = (x) => 0.5 * ER[1] + 0.22 * x;
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const [rx, rz] = ER;
    layEye(S, E, HF, H, HEAD.k, () => glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.3, k: 0.87, lid, joint: `eye${s}`, layers: [
      { at: [0.1 * o, -0.05], r: [rx * 0.9, rz * 0.92], m: 'white', s: 0.94, rings: 4 }, { at: [-0.35 * o, -0.1], r: [0.98, 1.2], m: 'eye', s: (x, z) => mix(0.36, 0.95, ss(0.6, -1.1, z)), glow: 0.1, rings: 3 }, { at: [-0.4 * o, -0.02], r: [0.42, 0.66], m: 'ink', s: 0.02 }, { at: [-0.62, 0.3], r: [0.26, 0.26], m: 'white', s: 1, glow: 0.3 },
    ] }), { lens: [...ER, 0.3] });
    lids(S, s, E, ER, 0.26, 'ink', { tone: 0.05 });
    const pts = [[-1.0, 0.08], [-0.5, 0.42], [0.1, 0.66], [0.7, 0.8], [1.12, 0.62]].map(([x, z]) => E.on(x * o * rx, z * rz, 0.04)); S.sweep(`lid ${s}`, { pts, seg: 10, sides: 6, up: mul(E.axes[1], -1), width: (t) => 0.08 + 0.16 * Math.sin(Math.PI * clamp(t * 0.85 + 0.1)), thick: 0.16, ao: 0, whole: true, paint: () => ({ m: 'ink', s: 0.1 }), skin: on(`eye${s}`) });
  }
}

/** The crest: a blade that sweeps back from the brow, slate on both flanks, a strip of bone along its upper edge; the amber sits at the foot of the strip, between the brows. */
const FRONT = [[0, -2.1, 0.75], [0, -0.7, 2.05], [0, 2.0, 3.05], [0, 5.5, 3.75]]; const BACK = [[0, 0.9, 0.2], [0, 1.9, 0.75], [0, 3.4, 2.0], [0, 5.5, 3.6]];
function crest(S) {
  const f = field([-2.6, -3.6, -1.6], [2.6, 6.4, 4.8], 0.105); const N = 34; const row = (k, r, b) => { const P = [0, 1, 2, 3].map((i) => lerp3(FRONT[i], BACK[i], k)); for (let i = 0; i < N; i++) f.add(cone(spline(P, i / N), spline(P, (i + 1) / N), Math.max(0.04, r(i / N)), Math.max(0.04, r((i + 1) / N))), i ? 0.3 : b); };
  row(0, (t) => mix(0.62, 0.05, t ** 1.3), 0.3); row(0.3, (t) => mix(1.2, 0.05, t ** 0.9), 0.5); row(0.62, (t) => mix(1.45, 0.05, t ** 0.8), 0.5); row(1, (t) => mix(1.2, 0.05, t ** 0.85), 0.5);
  const mid = Array.from({ length: 31 }, (_, i) => spline(FRONT, i / 30)); const at = (p) => { let m = 1e9; let u = 0; for (let i = 0; i < 30; i++) { const c = mid[i]; const d = sub(mid[i + 1], c); const k = clamp(((p[1] - c[1]) * d[1] + (p[2] - c[2]) * d[2]) / (d[1] ** 2 + d[2] ** 2)); const e = Math.hypot(p[1] - c[1] - k * d[1], p[2] - c[2] - k * d[2]); if (e < m) { m = e; u = (i + k) / 30; } } const a = spline(FRONT, u); const b = spline(BACK, u); return { u, back: dot(sub(p, a), unit(sub(b, a))) }; };
  const wide = (u) => mix(0.72, 0.2, ss(0.12, 0.6, u)); const bone = (p) => { const q = at(p); return Math.max(Math.abs(p[0]) - wide(q.u) * (1 - 0.5 * ss(0.8, 1, q.u)), (q.back - 0.75) * 0.7); }; const skin = on('crest');
  S.surface('crest', f, { place: H, tris: 1500, crease: 0.8, ao: 0.35, colour: 1.0, error: 0.02, whole: true, skin, paint: (p, n, { cav, ridge }) => { const q = at(p); return { m: q.u > 0.96 ? 'bone' : 'slate', s: 0.58 + 0.2 * n[2] - 0.35 * cav + 0.2 * (ridge - 0.3) + 0.05 * Math.sin(q.back * 3 + q.u * 5) }; } });
  skinPatch(S, 'crest bone', f, [-1.4, -3.3, 0.2], [1.4, 6.2, 4.7], bone, { h: 0.095, by: 0.09, tris: 900, place: H, skin, paint: (p, n, { cav }) => ({ m: 'bone', s: 0.62 + 0.14 * n[2] - 0.35 * cav - 0.08 * n[0] }) });
  // the amber: a drop pressed onto the strip where it leaves the brow, dark round its rim, lit from the upper left
  const c = spline(FRONT, 0.24); const t = unit(sub(spline(FRONT, 0.4), spline(FRONT, 0.08))); const out = across([0, -1, 1], t); const E = { at: H.p(add(c, mul(out, 0.6))), axes: [[1, 0, 0], mul(out, -1), t] }; const R = [0.98, 2.15];
  layEye(S, E, f, H, HEAD.k, () => glassEye(S, 'amber', E, 1, { r: R, depth: 0.6, k: 0.86, joint: 'crest', layers: [{ at: [0, 0], r: [0.9, 2.05], m: 'amber', s: (x, z) => 0.52 - 0.1 * x + 0.24 * ss(0.3, -1.8, z), glow: 0.16, rings: 5 }, { at: [-0.3, 0.55], r: [0.18, 0.78], m: 'amber', s: 1, glow: 0.35 }, { at: [0.26, -1.05], r: [0.13, 0.28], m: 'amber', s: 0.95, glow: 0.25 }] }), { lens: [...R, 0.6], keep: 0.8, off: 0.22 });
}

/** Bone thorns down either side of the neck, then a row of round studs down the spine. */
function studs(S, f) {
  const thornAt = (nm, p, n, L, W, up) => S.sweep(nm, { pts: [add(p, mul(n, -0.5)), add(p, mul(n, L * 0.45)), add(add(p, mul(n, L)), mul(up, L * 0.28))], seg: 5, sides: 7, up: across(up, n), whole: true, ao: 0.3, width: (t) => W * (1 - ss(0.1, 1, t) ** 1.2 * 0.93), paint: ({ t, n: q }) => ({ m: 'bone', s: 0.5 + 0.24 * t + 0.16 * q[2] }), skin: trunkW });
  for (const o of [1, -1]) for (const [i, [z, L]] of [[20.0, 2.6], [22.0, 2.7], [24.0, 2.7], [26.0, 2.5]].entries()) { const c = spline(SPINE, clamp((z - 11.6) / 13.8)); const a = 128 * DEG; const d = [o * Math.sin(a), -Math.cos(a), 0.08]; let r = 0; while (f.at(...add([0, c[1], z], mul(d, r))) < 0 && r < 7) r += 0.05; thornAt(`thorn ${o}${i}`, add([0, c[1], z], mul(d, r - 0.15)), unit(d), L, 1.12 - 0.05 * i, [0, 0, 1]); }
  const list = [[19.2, 1.35], [16.6, 1.6], [13.9, 1.55], [11.4, 1.4]].map(([z, r]) => { let y = 9; while (f.at(0, y, z) > 0) y -= 0.05; return [[0, y, z], r]; }).concat([[0.22, 1.3], [0.4, 1.15], [0.56, 0.95], [0.7, 0.75], [0.82, 0.55]].map(([u, r]) => { const c = spline(TAIL, u); return [add(c, mul(unit([0, 0.3, 1]), spline1(TR, u))), r]; }));
  for (const [i, [p, r]] of list.entries()) { const n = f.grad(...p, 0.5); const g = field([-2.4, -2.4, -1.4], [2.4, 2.4, 1.6], 0.2); g.add(ell([r * 0.92, r * 1.08, r * 0.8], [0, 0, 0])); const Y = across([0, 0.6, -1], n); S.surface(`stud ${i}`, g, { place: placeAt(p, [cross(Y, n), Y, n]), tris: 90, ao: 0.5, whole: true, skin: () => trunkW(p), paint: (q, m) => ({ m: 'bone', s: 0.62 + 0.2 * m[2] - 0.12 * m[1] }) }); }
}

function leg(S, s) {
  const o = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const t = o * 14 * DEG; const X = [Math.cos(t), Math.sin(t), 0]; const Y = [Math.sin(t), -Math.cos(t), 0]; const P = (x, y, z) => add([a[0], a[1], z], add(mul(X, x), mul(Y, y)));
  const f = field([Math.min(h[0], a[0]) - 5.4, -7.6, -0.4], [Math.max(h[0], a[0]) + 5.4, 6.6, 16.4], 0.2);
  f.add(ell([2.7, 3.6, 4.2], add(h, [o * 0.3, -0.9, -0.3]))); f.add(cone(add(h, [0, 0, -1.5]), k, 2.8, 2.0), 1.4); f.add(cone(k, a, 1.9, 1.45), 0.8); f.add(ell([2.0, 2.4, 1.4], P(0, 0.4, 1.5), [X, mul(Y, -1), [0, 0, 1]]), 0.8);
  for (const x of [-1.5, 0, 1.5]) f.add(cone(P(x * 0.6, 1.2, 1.35), P(x * 1.15, 3.0 - 0.14 * x * x, 1.0), 0.95, 0.82), 0.3); f.add(cone(P(0, -1.2, 1.2), P(0, -2.3, 0.9), 0.8, 0.6), 0.3); f.sub(rbox([20, 20, 3], [0, 0, -3], 0.05), 0.2);
  const W = skinBy([[`leg${s}`, cone(h, k, 2.8, 2.0)], [`shin${s}`, cone(k, add(a, [0, 0, 0.5]), 1.8, 1.4)], [`foot${s}`, ell([2.0, 3.2, 1.2], P(0, 0.8, 1.1))]], 1.8);
  S.surface(`leg ${s}`, f, { tris: 1250, crease: 0.9, ao: 0.45, whole: true, skin: W, paint: (p, n, { cav }) => ({ m: 'slate', s: 0.59 + 0.17 * n[2] - 0.55 * cav + 0.08 * ss(9, 12, p[2]) }) });
  for (const [i, [x, y, d, L]] of [[-1.5, 2.7, 1, 2.7], [0, 3.0, 1, 3.0], [1.5, 2.7, 1, 2.7], [0, -2.2, -1, 1.7]].entries()) S.sweep(`claw ${s}${i}`, { pts: [P(x * 1.1, y - 0.3 * d, 1.2), P(x * 1.24, y + 0.36 * L * d, 1.3), P(x * 1.36, y + 0.75 * L * d, 0.8), P(x * 1.4, y + 0.95 * L * d, 0.06)], seg: 6, sides: 7, up: [0, 0, 1], caps: false, whole: true, ao: 0.2, width: (u) => 0.92 * (1 - 0.3 * u) * (1 - ss(0.45, 1, u) ** 1.5 * 0.95), paint: ({ top, t: u }) => ({ m: 'bone', s: 0.66 + 0.2 * top + 0.12 * u }), skin: on(`foot${s}`) });
}

/** A plate of old bone with a hole through it: an uneven loop in its own frame, `at`, facing `out`. `arms` more bone running off it [[x, y], [x, y], r0, r1]. */
function pierced(S, name, { at, out, up, r: [rx, ry], hole, arms = [], skin, tris, th = 0.62, seed = 1 }) {
  const Z = unit(out); const Y = across(up, Z); const X = cross(Y, Z); const R = Math.max(rx, ry, ...arms.flatMap(([a, b]) => [...a, ...b].map(Math.abs))) + 1.2; const f = field([-R, -R, -1.4], [R, R, 1.4], 0.17);
  f.add(ell([rx, ry, th], [0, 0, 0])); f.warp(f.lo, f.hi, (x, y) => 0.16 * Math.sin(Math.atan2(y, x) * 3 + seed) + 0.1 * Math.sin(Math.atan2(y, x) * 5 + seed * 2)); for (const [a, b, r0, r1] of arms) f.add(cone([...a, 0], [...b, 0], r0, r1), 0.5);
  const cut = { lo: [-2, -2, -1.4], hi: [2, 2, 1.4], d: (x, y, z) => (Math.hypot((x - hole[0]) / hole[2], (y - hole[1]) / hole[3]) - 1 - 0.12 * z) * Math.min(hole[2], hole[3]) }; f.sub(cut, 0.18);
  S.surface(name, f, { place: placeAt(at, [X, Y, Z]), tris, crease: 0.6, ao: 0.45, whole: true, error: 0.03, skin, paint: (p, n, { cav, ridge }) => ({ m: cut.d(...p) < 0.06 ? 'bone' : 'bone', s: (cut.d(...p) < 0.08 ? 0.2 : 0.62) + 0.14 * n[1] + 0.08 * n[2] - 0.5 * cav + 0.25 * (ridge - 0.3) }) });
}

function wing(S, s) {
  const o = sideOf(s); const X = (p) => [p[0] * o, p[1], p[2]]; const [a, w] = [J.wing.L, J.wing2.L]; const e = [8.0, 1.2, 14.6];
  const armW = (p) => { const x = Math.abs(p[0]); const c = ss(5.6, 3.6, x); const h = ss(9.8, 11.6, x) * 0.5; return [['chest', c], [`wing${s}`, (1 - c) * (1 - h)], [`wing2${s}`, (1 - c) * h]]; };
  const f = field([2, -3.4, 11.6], [13.4, 4.2, 21], 0.18); f.add(cone(a, e, 1.85, 1.4)); f.add(cone(e, w, 1.4, 1.1), 0.8); f.add(ell([1.35, 1.2, 1.2], add(w, [0.2, -0.3, -0.2])), 0.5);
  const FN = [[[10.0, -1.8, 16.2], [9.5, -3.2, 15.4], [9.2, -3.7, 13.9]], [[11.0, -1.9, 16.0], [10.9, -3.4, 15.2], [10.8, -4.0, 13.6]], [[11.9, -1.5, 16.2], [12.3, -2.8, 15.4], [12.4, -3.4, 14.0]]]; const fing = (g) => { for (const [i, q] of FN.entries()) { g.add(cone(w, q[0], 0.8, 0.62), i ? 0.2 : 0.4); g.add(cone(q[0], q[1], 0.62, 0.55), 0.15); } };
  const ff = field([2, -5, 11.6], [14, 4.2, 21], 0.18); ff.add(cone(a, e, 1.85, 1.4)); ff.add(cone(e, w, 1.4, 1.1), 0.8); ff.add(ell([1.35, 1.2, 1.2], add(w, [0.2, -0.3, -0.2])), 0.5); fing(ff);
  S.surface(`arm ${s}`, ff, { place: { p: X, n: X, mirrored: o < 0 }, tris: 900, crease: 0.8, ao: 0.4, whole: true, skin: armW, paint: (p, n, { cav }) => ({ m: 'slate', s: 0.6 + 0.17 * n[2] - 0.5 * cav }) });
  for (const [i, q] of FN.entries()) S.sweep(`finger claw ${s}${i}`, { pts: [lerp3(q[0], q[1], 0.6), q[1], lerp3(q[1], q[2], 0.6), q[2]].map(X), seg: 5, sides: 6, up: [0, -1, 0.5], caps: false, whole: true, ao: 0.2, width: (t) => 0.72 * (1 - ss(0.2, 1, t) ** 1.3 * 0.95), paint: ({ top, t }) => ({ m: 'bone', s: 0.64 + 0.18 * top + 0.12 * t }), skin: on(`wing${s}`) });
  // bone: the plate on the shoulder, the knuckle over the wrist and the bar down the leading edge
  pierced(S, `shoulder ${s}`, { at: X([5.2, -0.9, 19.4]), out: X([0.42, -0.72, 0.55]), up: [0, 0, 1], r: [2.35, 1.9], hole: [0.2 * o, 0.3, 0.8, 0.66], arms: [[[1.2 * o, -0.6], [2.6 * o, -1.8], 0.7, 0.3], [[-1.2 * o, 0.3], [-2.2 * o, 1.6], 0.75, 0.3], [[-1.0 * o, -0.8], [-1.6 * o, -2.2], 0.6, 0.25]], skin: (p) => { const k = ss(5.4, 6.8, Math.abs(p[0])) * 0.4; return [['chest', 1 - k], [`wing${s}`, k]]; }, tris: 460, seed: 1.2 });
  const KN = [12.6, 0.0, 21.6]; const W2 = (p) => { const k = ss(15.6, 17.4, p[2]); return [[`wing${s}`, 0.5 * (1 - k)], [`wing2${s}`, 0.5 + 0.5 * k]]; };
  pierced(S, `knuckle ${s}`, { at: X(KN), out: X([0.12, -1, 0.12]), up: [0, 0, 1], r: [1.75, 2.0], hole: [0, 0.2, 0.62, 0.72], arms: [[[-0.6 * o, -1.2], [-1.5 * o, -5.0], 0.85, 0.6], [[0.8 * o, 0.4], [4.0 * o, -3.0], 1.1, 0.9], [[4.0 * o, -3.0], [7.0 * o, -8.0], 0.9, 0.35]], skin: on(`wing2${s}`), tris: 760, th: 0.8, seed: 2.6 });
  // the feathers: five long ones off the bar and the arm, a row of shorter ones over their roots, in front and behind
  const face = X([0.14, -1, 0.1]); const F = [[[18.4, 0.6, 15.8], [22.0, 3.0, 8.0], 1.9], [[17.0, 0.8, 18.0], [21.2, 3.6, 3.0], 2.4], [[14.8, 1.0, 19.4], [17.6, 3.8, 2.0], 2.5], [[12.6, 1.2, 18.4], [13.8, 3.6, 4.8], 2.4], [[10.2, 1.4, 16.0], [10.4, 3.2, 7.4], 2.1], [[8.0, 1.5, 14.8], [7.8, 2.8, 9.6], 1.7]];
  const roots = (i, j) => (j < 4 ? [[`wing2${s}`, 1]] : j === 4 ? [[`wing2${s}`, 0.5], [`wing${s}`, 0.5]] : [[`wing${s}`, 1]]); const quill = (nm, r, t, Wd, tone, i, seg = 9) => S.sweep(nm, { pts: [r, add(lerp3(r, t, 0.4), [0.5, 0.3, 0]), t].map(X), seg, sides: 6, up: face, whole: true, caps: false, round: 0.35, ao: 0.42, width: (u) => Wd * (u < 0.55 ? mix(0.6, 1, ss(0, 0.45, u)) : (1 - ss(0.55, 1, u) ** 1.7 * 0.94)), thick: (u) => 0.34 * Wd * (1 - 0.6 * u) * (u > 0.97 ? 0.3 : 1), paint: ({ t: u, side, top }) => ({ m: 'slate', s: tone + 0.5 + 0.1 * Math.abs(top) - 0.3 * Math.abs(side) ** 5 - 0.22 * ss(0.2, 0, u) + 0.14 * u + 0.05 * side }), skin: () => roots(0, i) });
  F.forEach(([r, t, Wd], i) => quill(`feather ${s}${i}`, r, t, Wd, [0.06, 0, 0.05, -0.03, 0.02, -0.05][i], i)); F.slice(0, 5).forEach(([r, t, Wd], i) => { for (const b of [-1, 1]) quill(`covert ${s}${i}${b}`, add(r, [-0.5, b * 0.55 + 0.1, 0.4]), add(lerp3(r, t, 0.5), [-0.2, b * 0.6, 0]), Wd * 0.92, [-0.06, -0.12, -0.07, -0.13, -0.09][i], i, 6); });
}

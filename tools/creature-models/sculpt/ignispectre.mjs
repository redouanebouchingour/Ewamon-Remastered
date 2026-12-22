// Ignispectre (Fire / Ghost, what Wickling burns down to): a skeleton in a robe that is turning to blue flame. Sculpted, not a scad.
//
// From the sprite: a tan skull with blue fire standing in its sockets and licking up its brow, an open grin of teeth, a blaze of blue behind and over it; a cowl
// and a mantle of blue rags, flames rising off the shoulders; under them bare ribs with embers glowing through and a yellow-hot heart where the breastbone ends, a
// glowing spine and an empty bowl of a pelvis; long bare arms with huge hooked hands, the left thrown up, the right hanging low; from the hips a robe
// of torn strips, black in its folds, blowing out to its left and breaking on the ground into curls of pale fire. Lone flames, blue and orange, hang about it.
// The stance is the game's: facing -Y, afloat on its own hem. The smoke at its foot in the art is scenery and left out.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, pastBend, sideOf } from './lib/kit.mjs';

const RAMPS = {
  bone: [[0, '#2e1c10'], [0.22, '#6e4c30'], [0.45, '#a88258'], [0.66, '#d4b484'], [0.85, '#f0dcb0'], [1, '#fff6dc']],
  cloth: [[0, '#060c14'], [0.2, '#122e44'], [0.42, '#2a5e7e'], [0.62, '#4890ac'], [0.82, '#6cbcd0'], [1, '#aeecf4']],
  fire: [[0, '#143c78'], [0.25, '#1e64a8'], [0.48, '#30a0d0'], [0.68, '#4cccec'], [0.86, '#88ecfa'], [1, '#e0ffff']],
  ember: [[0, '#1c0806'], [0.25, '#5c1808'], [0.48, '#c04410'], [0.68, '#f88420'], [0.86, '#ffc848'], [1, '#fff8c0']],
  ink: [[0, '#06080e'], [1, '#2a2c3c']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] }); const on = (j) => () => [[j, 1]];
export const HEAD = { at: [0, -1.8, 32.4], pitch: 2, k: 1.12 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]]; const headPlace = placeAt(HEAD.at, HB, HEAD.k);
export const J = {
  body: [0, 0.4, 19.6], chest: [0, 0.6, 23.4], head: [0, 0.2, 29.2], jaw: headPlace.p([0, -0.6, -1.3]), eye: { L: headPlace.p([1.4, -3.0, 0.1]), R: headPlace.p([-1.4, -3.0, 0.1]) }, core: [0, -1.8, 23.0], halo1: [0, 1.4, 31.4], halo2: [0.8, 1.6, 36.0],
  shoulder: lr([4.5, 0.4, 27.2]), elbow: { L: [9.0, -0.2, 24.6], R: [-9.0, 0, 22.8] }, wrist: { L: [12.0, -2.6, 28.4], R: [-12.8, -2.6, 19.6] }, mantle: lr([5.0, 1.4, 27.6]), mantleB: [0, 3.4, 27.0],
  robeF: [0, -2.8, 16.4], robeB: [0, 3.0, 16.4], robeL: [3.0, 0, 16.4], robeR: [-3.0, 0, 16.4], hemL: [7.2, 0, 9.0], hemR: [-6.0, 0, 7.0], wispA: [-11, 0, 30], wispB: [10, 0, 24],
};

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  skull(S); halo(S); ribs(S); pelvis(S); arms(S); mantle(S); robe(S); wisps(S);
  return S.finish({ aoGain: 0.65, lift: 0.12, cull: 0.003 });
}

/** Licks of fire or torn strips as one skin: { pts, r: [root â€¦ tip], k }. up(p) says how far along its own lick a point lies, and which one it is. */
function licks(f, list, soft = 1.2, N = 12) {
  const L = list.map(({ pts, r }) => Array.from({ length: N + 1 }, (_, i) => ({ p: spline(pts, i / N), r: Math.max(0.05, spline1(r, i / N)) })));
  L.forEach((q, j) => { for (let i = 0; i < N; i++) f.add(cone(q[i].p, q[i + 1].p, q[i].r, q[i + 1].r), i < 2 ? soft : (list[j].k ?? 0.25)); });
  return (p) => { let m = 1e9; let t = 0; let w = 0; L.forEach((q, j) => { for (let i = 0; i < N; i++) { const a = q[i]; const b = q[i + 1]; const d = sub(b.p, a.p); const k = clamp(dot(sub(p, a.p), d) / (dot(d, d) || 1)); const e = Math.hypot(p[0] - a.p[0] - d[0] * k, p[1] - a.p[1] - d[1] * k, p[2] - a.p[2] - d[2] * k) - mix(a.r, b.r, k); if (e < m) { m = e; t = (i + k) / N; w = j; } } }); return [t, w]; };
}

function skull(S) {
  const at = { place: headPlace, whole: true }; const M = both; const H = on('head');
  const f = field([-4.4, -5.2, -3.4], [4.4, 4.6, 5.2], 0.14);
  f.add(ell([3.25, 3.6, 3.1], [0, 0.3, 1.5])); f.add(ell([2.6, 2.0, 1.6], [0, -1.6, 0.6]), 0.8); f.add(M(cone([0.5, -3.1, 1.15], [2.6, -1.9, 1.35], 0.5, 0.5)), 0.5); f.add(M(cone([2.75, -1.2, -0.5], [1.4, -2.9, -1.0], 0.5, 0.55)), 0.5);
  f.add(rbox([1.3, 1.1, 0.75], [0, -2.35, -1.35], 0.5), 0.6); f.add(cone([0, -3.2, 0.7], [0, -3.65, -0.15], 0.36, 0.28), 0.3);
  f.sub(M(ell([1.08, 1.3, 0.98], [1.4, -3.15, 0.05], [unit([1, 0.2, 0.12]), unit([-0.2, 1, 0]), [0, 0, 1]])), 0.22); f.sub(M(cone([0.3, -3.8, -0.75], [0.14, -3.5, -0.2], 0.3, 0.12)), 0.12); f.sub(M(ell([0.7, 1.6, 0.9], [3.5, -1.0, 0.5])), 0.7); f.sub(ell([1.3, 1.8, 0.9], [0, -0.8, -2.5]), 0.4);
  S.surface('skull', f, { ...at, tris: 2000, crease: 0.7, ao: 0.5, error: 0.02, colour: 1.2, skin: H, paint: (p, n, { cav, ridge }) => { const ax = Math.abs(p[0]); if (Math.hypot((ax - 1.4) / 0.98, (p[2] - 0.05) / 0.88) < 1 && p[1] > -3.2 && p[1] < -1.2) return { m: 'ink', s: 0.1 }; if (p[1] < -2.6 && p[1] > -3.72 && Math.hypot((ax - 0.22) / 0.36, (p[2] + 0.5) / 0.55) < 1 && n[1] > -0.75) return { m: 'ink', s: 0.1 }; return { m: 'bone', s: 0.72 - 0.85 * cav + 0.24 * (ridge - 0.3) + 0.12 * n[2] - 0.14 * ss(1, 4, p[1]) + 0.04 * Math.sin(p[0] * 3 + p[2] * 2) }; } });
  // the jaw, and two rows of long teeth; it hangs a little open: that is its smile
  const j = field([-3.4, -4.6, -4.7], [3.4, 1.4, -0.4], 0.14); j.add(M(cone([2.45, -0.3, -1.0], [2.2, -0.9, -2.7], 0.5, 0.55))); j.add(M(cone([2.2, -0.9, -2.7], [1.1, -2.7, -3.35], 0.58, 0.6)), 0.3); j.add(cone([-0.9, -2.9, -3.45], [0.9, -2.9, -3.45], 0.72, 0.72), 0.4);
  S.surface('jaw', j, { ...at, tris: 620, crease: 0.6, ao: 0.5, skin: on('jaw'), paint: (p, n, { cav }) => ({ m: 'bone', s: 0.64 - 0.8 * cav + 0.14 * n[2] }) });
  const row = (name, joint, z, h, y0) => { const t = field([-1.9, -4.2, z - 0.8], [1.9, -1.4, z + 0.8], 0.09); for (let i = -3; i <= 3; i++) { const a = i * 0.36; const c = [Math.sin(a) * 1.45, y0 - Math.cos(a) * 1.35, z]; t.add(rbox([0.2, 0.18, h], c, 0.1, [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]])); } S.surface(name, t, { ...at, tris: 260, ao: 0.3, skin: on(joint), paint: (p) => ({ m: 'bone', s: 0.94 - 0.4 * ss(0.1, h, Math.abs(p[2] - z) * (name === 'teeth' ? Math.sign(p[2] - z) : Math.sign(z - p[2]))) }) }); };
  row('teeth', 'head', -2.2, 0.42, -2.05); row('lower teeth', 'jaw', -2.95, 0.34, -1.95);
  const d = field([-1.8, -3.2, -3.4], [1.8, 0.6, -1.4], 0.2); d.add(ell([1.35, 1.3, 0.8], [0, -1.3, -2.4])); S.surface('maw', d, { ...at, tris: 120, ao: 0, skin: H, paint: () => ({ m: 'ink', s: 0.05 }) });
  // the fires in its sockets, each with a tongue up over the brow
  for (const s of SIDES) { const o = sideOf(s); const g = field([-1.2, -1.4, -1.1], [1.6, 1.0, 3.8], 0.12); g.add(ell([0.72, 0.5, 0.66], [0, 0, -0.05])); const up = licks(g, [{ pts: [[0, -0.1, 0], [-0.12 * o, -0.75, 1.0], [0.2 * o, -0.75, 1.9], [0.05 * o, -0.35, 3.2]], r: [0.6, 0.42, 0.26, 0.04] }, { pts: [[0.3 * o, -0.1, 0.1], [0.6 * o, -0.45, 0.9], [0.5 * o, -0.4, 1.7]], r: [0.4, 0.22, 0.03] }], 0.4, 8); S.surface(`eye ${s}`, g, { tris: 340, place: placeAt(J.eye[s], HB, HEAD.k), ao: 0, occludes: false, colour: 2, skin: on(`eye${s}`), paint: (p) => { const h = Math.hypot(p[0] / 0.75, (p[2] + 0.05) / 0.8); const v = h < 1 ? 1 - 0.28 * h : 0.68 - 0.5 * ss(0.1, 0.9, up(p)[0]); return { m: 'fire', s: v, glow: h < 1 ? 0.42 : 0.16 }; } }); }
}

/** The blaze behind the skull: tongues that rise from the nape, bending to its left at the tips. */
function halo(S) {
  const a = (x0, x1, x2, x3, z0, z1, z2, z3, y, r) => ({ pts: [[x0, y, z0], [x1, y + 0.3, z1], [x2, y + 0.2, z2], [x3, y - 0.2, z3]], r: [r, r * 0.86, r * 0.5, 0.05], k: 0.35 });
  const L = [
    a(-2.4, -4.4, -4.0, -6.2, 30.2, 32.6, 35.0, 38.0, 1.2, 1.5), a(-1.6, -3.4, -2.0, -3.4, 32.0, 35.4, 37.6, 40.4, 1.4, 1.7), a(-0.2, -0.8, 1.6, 0.8, 33.4, 37.0, 39.0, 42.4, 1.4, 1.9), a(1.6, 3.6, 3.2, 5.8, 32.6, 35.6, 38.0, 40.6, 1.4, 1.75), a(2.4, 5.0, 5.2, 8.2, 31.2, 33.4, 35.2, 37.6, 1.2, 1.5), a(2.6, 5.2, 6.6, 8.8, 29.6, 30.6, 31.8, 34.4, 1.4, 1.1), a(-2.6, -4.6, -5.6, -7.2, 29.4, 30.2, 31.4, 33.8, 1.4, 1.05),
    a(-1.8, -3.2, -2.4, -4.4, 30.4, 33.4, 35.2, 38.4, 3.2, 1.6), a(0, 0.8, -0.6, 0.6, 31.4, 34.8, 37.0, 40.2, 3.4, 1.7), a(1.6, 3.0, 2.4, 4.4, 30.6, 33.8, 35.8, 39.0, 3.2, 1.6), a(-0.8, -1.8, -0.8, -2.0, 29.0, 31.0, 33.4, 36.2, 4.4, 1.4), a(1.0, 1.6, 2.6, 2.2, 29.0, 31.2, 33.0, 35.8, 4.4, 1.4),
  ];
  const f = field([-8.4, -1.6, 27.0], [10, 7.0, 43], 0.25); f.add(ell([3.5, 1.9, 3.7], [0, 2.0, 32.4])); f.add(ell([2.4, 1.7, 2.6], [0.2, 2.6, 35.6]), 1); const up = licks(f, L, 1.1);
  S.surface('halo', f, { tris: 2300, error: 0.025, crease: 1.0, ao: 0, occludes: false, whole: true, colour: 1.4, skin: (p) => { const h = ss(34.6, 37.6, p[2]); return [['halo1', 1 - h], ['halo2', h]]; }, paint: (p, n, { cav }) => { const [t] = up(p); const q = Math.hypot(p[0] / 4.8, (p[2] - 33.4) / 5.2); const s = 1.0 - 0.5 * ss(0.6, 1.4, q) - 0.42 * ss(0.35, 1, t) - 0.45 * cav - 0.36 * ss(1.8, 4.2, p[1]) * (1 - 0.5 * t) + 0.05 * Math.sin(p[0] * 3 + p[2] * 1.4); return { m: 'fire', s, glow: 0.03 + 0.13 * ss(0.5, 0.95, s) }; } });
}

function ribs(S) {
  const C = on('chest'); const bone = ({ top, side: x, t }) => ({ m: 'bone', s: 0.66 + 0.2 * top - 0.12 * Math.abs(x) - 0.12 * ss(0.4, 0, t) });
  [[2.7, 0], [3.5, 0], [4.0, 0], [4.1, 0], [3.9, 1], [3.3, 2]].forEach(([w, short], i) => { const z = 28.2 - i * 1.28; for (const o of [1, -1]) { const P = [[0.3, 2.8, z + 0.9], [w * 0.75, 2.6, z + 0.9], [w, 0.2, z + 0.1], [w * 0.8, -2.2, z - 0.6], ...(short === 2 ? [] : short ? [[w * 0.45, -2.9, z - 0.7]] : [[0.5, -3.1, z - 0.3]])].map(([x, y, q]) => [o * x, y, q]); S.sweep(`rib ${o}${i}`, { pts: P, seg: 11, sides: 5, up: (t) => { const c = spline(P, t); return [c[0], c[1], 0.01]; }, caps: false, whole: true, ao: 0.5, width: (t) => 0.46 * (short ? 1 - 0.7 * ss(0.75, 1, t) : 1), thick: 0.3, paint: bone, skin: C }); } });
  const st = field([-1.4, -4.2, 21.6], [1.4, -2.2, 29.4], 0.16); st.add(rbox([0.62, 0.32, 1.1], [0, -3.2, 27.9], 0.25)); st.add(rbox([0.46, 0.3, 1.8], [0, -3.35, 25.6], 0.25), 0.3); st.add(cone([0, -3.3, 24.0], [0, -3.1, 22.9], 0.35, 0.14), 0.3); S.surface('breastbone', st, { tris: 260, ao: 0.4, whole: true, skin: C, paint: (p, n, { cav }) => ({ m: 'bone', s: 0.78 - 0.5 * cav + 0.1 * n[2] - 0.2 * ss(24.4, 23, p[2]) }) });
  for (const o of [1, -1]) S.sweep(`collarbone ${o}`, { pts: [[0.4, -3.0, 28.6], [2.4, -2.6, 28.9], [4.6, -0.4, 28.2]].map((p) => [o * p[0], p[1], p[2]]), seg: 6, sides: 6, up: [0, 0, 1], whole: true, ao: 0.4, width: () => 0.4, thick: 0.36, paint: bone, skin: C });
  // the furnace within: dark red behind the ribs, orange towards the heart
  const f = field([-4, -3, 20.6], [4, 3.2, 29.2], 0.24); f.add(ell([3.1, 2.3, 3.8], [0, 0.1, 25.2])); f.warp(f.lo, f.hi, (x, y, z) => 0.16 * Math.sin(x * 2.4 + z * 1.7) * Math.sin(z * 2.2 - y));
  S.surface('embers', f, { tris: 700, ao: 0, occludes: false, whole: true, colour: 1.3, skin: C, paint: (p) => { const h = Math.hypot(p[0] / 3.4, (p[2] - 22.8) / 5.4); const s = 0.88 - 0.52 * h + 0.16 * Math.sin(p[0] * 2.4 + p[2] * 1.7) * Math.sin(p[2] * 2.2); return { m: 'ember', s, glow: 0.12 + 0.24 * ss(0.3, 0.75, s) }; } });
  const h = field([-2.4, -4.4, 20.4], [2.4, 0.6, 25.6], 0.15); h.add(ell([1.25, 1.1, 1.3], [0, -1.8, 22.8])); const up = licks(h, [{ pts: [[-0.2, -2.0, 22.8], [-0.7, -2.6, 23.8], [-0.2, -2.8, 25.0]], r: [0.9, 0.5, 0.05] }, { pts: [[0.4, -2.0, 22.6], [0.9, -2.6, 23.4], [0.8, -2.8, 24.3]], r: [0.8, 0.4, 0.05] }, { pts: [[0, -1.6, 22.4], [0.2, -1.2, 21.4], [0.1, -0.4, 20.6]], r: [0.9, 0.6, 0.3] }], 0.6, 8);
  S.surface('heart', h, { tris: 460, ao: 0, occludes: false, whole: true, colour: 1.4, skin: on('core'), paint: (p) => { const s = 1.02 - 0.28 * Math.hypot(p[0], p[2] - 22.8) - 0.2 * up(p)[0]; return { m: 'ember', s, glow: 0.18 + 0.26 * ss(0.6, 1, s) }; } });
}

/** The spine under the ribs, still hot, and the bowl of the pelvis at the robe's edge. */
function pelvis(S) {
  const f = field([-1.6, -1.4, 17.4], [1.6, 2.4, 23], 0.17); for (let i = 0; i < 4; i++) { const z = 18.4 + i * 1.15; f.add(rbox([0.85, 0.75, 0.36], [0, 0.4 + 0.12 * i, z], 0.3), 0.15); f.add(cone([0, 0.8, z], [0, 1.7, z - 0.3], 0.3, 0.18), 0.2); }
  S.surface('spine', f, { tris: 480, crease: 0.5, ao: 0.3, whole: true, skin: (p) => { const k = ss(19, 22, p[2]); return [['body', 1 - k], ['chest', k]]; }, paint: (p, n, { cav }) => (cav > 0.35 ? { m: 'ember', s: 0.7, glow: 0.2 } : { m: 'bone', s: 0.5 + 0.12 * n[2] }) });
  const g = field([-4.8, -3.6, 16.4], [4.8, 4.0, 22.2], 0.18); g.add(ell([3.7, 2.7, 2.2], [0, 0.2, 18.6])); g.add(both(ell([1.4, 2.0, 1.5], [2.9, 0.3, 20.2], [unit([1, 0, 0.5]), [0, 1, 0], unit([-0.5, 0, 1])])), 0.8); g.sub(ell([3.0, 2.2, 2.3], [0, -0.3, 20.8]), 0.35); g.sub(ell([1.6, 2.0, 1.2], [0, -2.6, 21.2]), 0.5);
  S.surface('pelvis', g, { tris: 900, crease: 0.8, ao: 0.6, whole: true, skin: on('body'), paint: (p, n, { cav, ridge }) => { const inside = Math.hypot(p[0] / 3.1, (p[1] + 0.3) / 2.3, (p[2] - 20.8) / 2.4) < 1.06; return inside ? { m: 'ember', s: 0.3 + 0.1 * n[2] } : { m: 'bone', s: 0.56 - 0.5 * cav + 0.4 * (ridge - 0.3) + 0.12 * n[2] }; } });
}

/** The hands' frames: y along the hand, z out of its back, x to the thumb. */
export const HANDS = { L: (() => { const y = unit([0.45, -0.15, 1]); const z = across([0.5, 0.9, 0], y); return [cross(y, z), y, z]; })(), R: (() => { const y = unit([-0.6, -0.3, -0.9]); const z = across([-0.5, -0.6, 0.7], y); return [mul(cross(y, z), -1), y, z]; })() };
function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const sh = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s];
    const lo = [0, 1, 2].map((i) => Math.min(sh[i], e[i], w[i]) - 2); const hi = [0, 1, 2].map((i) => Math.max(sh[i], e[i], w[i]) + 2); const f = field(lo, hi, 0.17); const d = unit(sub(w, e)); const u = across([0, -0.4, 1], d);
    f.add(ell([1.15, 1.1, 1.1], sh)); f.add(cone(sh, e, 0.72, 0.62), 0.5); f.add(ell([1.0, 0.95, 0.95], e), 0.5); f.add(cone(add(e, mul(u, 0.5)), add(w, mul(u, 0.38)), 0.52, 0.42), 0.2); f.add(cone(add(e, mul(u, -0.5)), add(w, mul(u, -0.38)), 0.46, 0.4), 0.2); f.add(ell([0.85, 0.85, 0.8], w), 0.4);
    S.surface(`arm ${s}`, f, { tris: 700, crease: 0.6, ao: 0.4, whole: true, skin: (p) => { const k = pastBend(p, e, sub(e, sh), sub(w, e), 0.7); return [[`arm${s}`, 1 - k], [`fore${s}`, k]]; }, paint: (p, n, { cav }) => ({ m: 'bone', s: 0.66 - 0.75 * cav + 0.16 * n[2] }) });
    // the hand: long bones with knuckles, every finger hooked, a dark claw at the end of each
    const h = field([-4, -1.4, -4.6], [4.8, 8.2, 2.0], 0.15); const claws = [];
    const F = [[-1.35, 2.3, -0.5, 2.3], [-0.5, 2.7, -0.18, 2.7], [0.45, 2.7, 0.16, 2.6], [1.3, 2.3, 0.48, 2.2]];
    h.add(ell([0.95, 0.8, 0.6], [0, 0.4, 0])); for (const [x, y, dx, L] of F) { const k = [x, y, 0]; h.add(cone([x * 0.45, 0.4, 0], k, 0.42, 0.44), 0.2); h.add(ell([0.55, 0.55, 0.55], k), 0.15); const a = add(k, [dx * 1.5, L * 0.8, 0.35]); h.add(cone(k, a, 0.4, 0.36), 0.12); h.add(ell([0.46, 0.46, 0.46], a), 0.12); const b = add(a, [dx * 0.8, L * 0.5, -1.5]); h.add(cone(a, b, 0.36, 0.32), 0.12); claws.push([b, add(b, [dx * 0.1, -0.1, -1.0]), add(b, [-dx * 0.2, -0.9, -1.8])]); }
    { const k = [1.5, 0.9, -0.3]; h.add(cone([0.4, 0.2, 0], k, 0.42, 0.42), 0.2); const a = add(k, [1.5, 1.0, 0]); h.add(cone(k, a, 0.38, 0.36), 0.12); h.add(ell([0.44, 0.44, 0.44], a), 0.12); const b = add(a, [0.6, 1.1, -0.9]); h.add(cone(a, b, 0.34, 0.3), 0.12); claws.push([b, add(b, [-0.1, 0.6, -0.8]), add(b, [-0.7, 0.8, -1.6])]); }
    const place = placeAt(w, HANDS[s], 0.98); const skin = (p) => { const y = dot(sub(p, w), unit(HANDS[s][1])); const k = ss(2.2, 3.4, y); return [[`hand${s}`, 1 - k], [`claw${s}`, k]]; };
    S.surface(`hand ${s}`, h, { tris: 800, place, crease: 0.45, ao: 0.4, whole: true, skin, paint: (p, n, { cav, ridge }) => ({ m: 'bone', s: 0.62 - 0.6 * cav + 0.2 * (ridge - 0.3) + 0.14 * n[2] }) });
    claws.forEach((c, i) => S.sweep(`claw ${s}${i}`, { pts: c.map(place.p), seg: 5, sides: 6, up: place.n([0, 1, 0.2]), caps: false, whole: true, ao: 0.2, width: (t) => 0.4 * (1 - t ** 1.5) + 0.02, paint: ({ t, top }) => ({ m: 'bone', s: 0.42 - 0.34 * t + 0.1 * top }), skin }));
  }
}

const angle = (x, y, y0) => Math.atan2(x, y0 - y) / DEG;   // round the body in degrees: 0 ahead, 90 its left
/** Uneven cells round the body between the angles in `V` ([degrees, value], …): where in its cell an angle lies (u 0..1), how wide that is (w) and the values either side. */
const cells = (V) => (deg) => { const d = ((deg - V[0][0]) % 360 + 360) % 360 + V[0][0]; let i = V.length - 1; while (i > 0 && V[i][0] > d) i--; const next = V[i + 1] ?? [V[0][0] + 360, V[0][1]]; const w = next[0] - V[i][0]; return { u: (d - V[i][0]) / w, w, l: V[i][1], r: next[1], i }; };
/** One cloth's folds: a crease of its own depth at every angle in `V`, broad swells between them, and a finer pleat riding on the broad ones. Height, and how deep in a crease. */
const pleats = (V) => { const at = cells(V); return (deg) => { const { u, w, l, r, i } = at(deg); const e = (x) => Math.exp(-((x * w / 6.5) ** 2)); const gap = l * e(u) + r * e(1 - u); const swell = Math.sin(Math.PI * u) ** 0.8 * Math.min(0.75, w / 80); const fine = w > 34 ? 0.13 * Math.sin(u * Math.PI * 2 * Math.round(w / 17) + i) : 0; return { h: swell + fine - gap, gap, lit: Math.exp(-(((u - 0.3) * w / 6) ** 2)) * Math.min(1, w / 30) + (w > 40 ? 0.6 * Math.exp(-(((u - 0.72) * w / 4) ** 2)) : 0) }; }; };
/** A torn edge: rags of uneven width between the angles in `V` ([degrees, how low its tip hangs]), `cut` the height they are torn up to. */
const torn = (V, cut) => { const at = cells(V); return (deg) => { const { u, l, i } = at(deg); const c = 0.35 + 0.3 * ((i * 0.618) % 1); const x = u < c ? (c - u) / c : (u - c) / (1 - c); return mix(l, cut, x ** 1.25) + 0.25 * Math.sin(deg * 0.9); }; };
const cloth = (n, q, { lit = 0, gap = 0, h = 0 }, more = 0) => ({ m: 'cloth', s: 0.47 + 0.15 * h + 0.32 * lit - 0.6 * gap * gap - 0.1 * gap - 0.35 * q.cav + 0.12 * n[2] + more });
/** Flat rags along splines, broad across `w` ({ pts, r, w, wide }): their distance, and find(p) = [how far along, which, where across -1..1]. */
function rags(list, N = 12) {
  const L = list.map(({ pts, r, w, wide = 2.4 }) => ({ w: unit(w), wide, q: Array.from({ length: N + 1 }, (_, i) => ({ p: spline(pts, i / N), r: Math.max(0.04, spline1(r, i / N)) })) }));
  const one = ({ w, wide, q }, p) => { let m = 1e9; let t = 0; let c = 0; for (let i = 0; i < N; i++) { const a = q[i]; const e = q[i + 1]; const d = sub(e.p, a.p); const k = clamp(dot(sub(p, a.p), d) / (dot(d, d) || 1)); const v = sub(p, add(a.p, mul(d, k))); const x = dot(v, across(w, unit(d))); const r = mix(a.r, e.r, k); const n = Math.sqrt(Math.max(0, dot(v, v) - x * x)); const z = Math.hypot(x / wide, n) - r; if (z < m) { m = z; t = (i + k) / N; c = x / (wide * r + 0.01); } } return [m, t, c]; };
  return { prims: L.map((l) => { const P = l.q.map((k) => k.p); const R = Math.max(...l.q.map((k) => k.r)) * l.wide + 0.6; return { lo: [0, 1, 2].map((i) => Math.min(...P.map((k) => k[i])) - R), hi: [0, 1, 2].map((i) => Math.max(...P.map((k) => k[i])) + R), d: (x, y, z) => one(l, [x, y, z])[0] * 0.8 }; }), find: (p) => { let m = [1e9]; L.forEach((l, i) => { const [d, t, c] = one(l, p); if (d < m[0]) m = [d, t, i, c]; }); return m; } };
}
const rag = (p, n, { cav, ridge }, t, tip = 0.4, f = 0) => ({ m: 'cloth', s: 0.5 + 0.24 * f - 0.8 * cav + 0.4 * (ridge - 0.28) + 0.12 * n[2] + tip * ss(0.45, 1, t) });
/** The cowl in heavy rolls round the neck, the mantle over the shoulders, its strips hanging and its edges alight. */
function mantle(S) {
  const W = (p) => { const a = ss(2.6, 6.2, Math.abs(p[0])); const b = ss(1.0, 3.4, p[1]) * (1 - a); return [['chest', 1 - 0.85 * Math.max(a, b)], [p[0] > 0 ? 'mantleL' : 'mantleR', 0.85 * a], ['mantleB', 0.85 * b * (a < 1 ? 1 : 0)]]; };
  [[3.3, 29.6, 1.05, 1.2, 0.2], [4.0, 28.6, 1.1, 1.5, 1.7], [4.7, 27.7, 0.95, 1.7, 3.0]].forEach(([r, z, w, dip, ph], i) => { const P = Array.from({ length: 22 }, (_, k) => { const a = (k / 21) * Math.PI * 2.02; return [Math.sin(a) * r * 1.08, 0.4 - Math.cos(a) * r * 0.86 + 0.25 * Math.sin(a * 3 + ph), z - dip * (0.5 + 0.5 * Math.cos(a)) + 0.3 * Math.sin(a * 4 + ph)]; }); S.sweep(`roll ${i}`, { pts: P, seg: 26, sides: 8, up: [0, 0, 1], caps: false, whole: true, ao: 0.5, width: (t) => w * (1 + 0.18 * Math.sin(t * 23 + ph)), thick: (t) => 0.8 * w * (1 + 0.18 * Math.sin(t * 19 + ph)), paint: ({ top, a, t }) => ({ m: 'cloth', s: 0.5 + 0.26 * top + 0.16 * Math.sin(a * 3 + t * 30) }), skin: (p) => { const h = i === 0 ? 0.6 : 0; return [['head', h], ['chest', 1 - h]]; } }); });
  // the cape: one cloth over back and shoulders, drawn in at the neck, its folds uneven, its edge torn
  const fold = pleats([[62, 0.2], [84, 0.5], [101, 0.12], [128, 0.9], [139, 0.25], [181, 0.35], [196, 1.0], [231, 0.2], [247, 0.7], [272, 0.15], [298, 0.2]]); const hem = torn([[60, 21.8], [80, 19.6], [92, 22.6], [117, 20.4], [127, 18.4], [146, 21.6], [174, 19.0], [186, 21.2], [207, 17.8], [219, 21.4], [240, 19.2], [262, 21.8], [274, 19.4], [290, 21.0]], 24.6);
  const R = (z) => spline1([6.6, 6.3, 5.9, 5.2, 3.5], clamp((z - 18) / 11)); const turned = (x, y, z) => angle(x / 1.16, y / 0.8, 0.7) - 2.2 * (27 - z) * (x > 0 ? 1 : 0.6); const shape = (x, y, z) => (Math.hypot(x / 1.16, (y - 0.6) / 0.8) - R(z) - 0.62 * fold(turned(x, y, z)).h * ss(28.8, 25.5, z)) * 0.62;
  const f = field([-9.4, -5.4, 16.8], [9.4, 7.6, 29.8], 0.22); f.add({ lo: f.lo, hi: [9.4, 7.6, 29.2], d: (x, y, z) => { const d = shape(x, y, z); return Math.max(d, -(d + 0.75), (hem(turned(x, y, z)) - z) * 0.45, z - 28.6); } }); f.add(ell([5.2, 3.3, 1.6], [0, 0.9, 27.6]), 0.8); f.sub(ell([4.6, 3.3, 5.4], [0, -0.4, 23.4]), 0.3); f.sub(cone([0, -5, 27.2], [0, -5, 20], 3.4, 4.8), 0.4);
  S.surface('mantle', f, { tris: 2700, crease: 0.8, ao: 0.4, whole: true, error: 0.02, colour: 1.2, skin: W, paint: (p, n, q) => { if (shape(...p) < -0.3 && p[2] < 27.6) return { m: 'cloth', s: 0.06 }; const k = fold(turned(...p)); const e = p[2] - hem(turned(...p)); return e < 0.9 ? { m: 'cloth', s: 0.72 - 0.4 * k.gap } : cloth(n, q, k); } });
  // torn sleeves, trailing off the upper arms
  for (const s of SIDES) {
    const o = sideOf(s); const sh = J.shoulder[s]; const e = J.elbow[s]; const at = (t, z = 0) => add(lerp3(sh, e, t), [0, 0.1, z]); const tip = (t, dx, z, y = 0.4) => add(lerp3(sh, e, t), [o * dx, y, z]);
    const Q = s === 'L' ? [[0.35, 1.2, -4.6], [0.6, 2.4, -6.0], [0.8, 4.2, -5.0], [0.95, 5.2, -3.2], [0.5, 0.2, -7.6]] : [[0.3, 0.2, -5.0], [0.55, 0.4, -7.4], [0.75, 0.9, -5.6], [0.95, 0.8, -7.0]];
    const g = field([0, 1, 2].map((i) => Math.min(sh[i], e[i]) - [6.6, 3.2, 8.6][i]), [0, 1, 2].map((i) => Math.max(sh[i], e[i]) + [6.6, 3.2, 3.4][i]), 0.22); g.add(cone(at(-0.1, 0.1), at(0.85, -0.1), 2.15, 1.7)); const lk = licks(g, Q.map(([t, dx, z], i) => ({ pts: [at(t * 0.9, -0.4), tip(t, dx * 0.3, z * 0.5, 0.5 + 0.3 * Math.sin(i * 2)), tip(t, dx, z, 0.3 + 0.5 * Math.cos(i * 3))], r: [1.5, 1.05, 0.08] })), 0.8); g.sub(cone(at(0.45, -0.1), at(1.3, -0.4), 0.95, 1.5), 0.3);
    S.surface(`sleeve ${s}`, g, { tris: 1000, crease: 0.8, ao: 0.4, whole: true, skin: (p) => { const k = ss(0.2, 2.4, o * (p[0] - sh[0])); return [[`mantle${s}`, 0.6 * (1 - k)], [`arm${s}`, 1 - 0.6 * (1 - k)]]; }, paint: (p, n, q) => { const c = add(lerp3(sh, e, 0.95), [0, 0, -0.3]); return Math.hypot(...sub(p, c)) < 1.7 && dot(n, unit(sub(c, p))) > 0.2 ? { m: 'cloth', s: 0.05 } : rag(p, n, q, lk(p)[0], 0.25, Math.sin((p[0] - sh[0]) * o * 3.4 + p[1] * 1.5 + 0.8 * Math.sin(p[2]))); } });
    // and the fire standing off the shoulder
    const v = field([sh[0] - 5, -2.6, 26.4], [sh[0] + 5, 4.0, 35.6], 0.22); const X = (x, y, z) => [sh[0] + o * x, y, z]; const fl = licks(v, [{ pts: [X(0.2, 0.6, 28.0), X(1.4, 0.8, 30.0), X(1.0, 0.8, 31.6), X(2.2, 0.6, 34.4)], r: [1.4, 1.0, 0.6, 0.05] }, { pts: [X(1.8, 0.4, 27.8), X(3.0, 0.5, 29.0), X(3.0, 0.5, 30.4), X(4.2, 0.4, 32.2)], r: [1.2, 0.75, 0.45, 0.05] }, { pts: [X(-1.0, 1.0, 28.4), X(-0.6, 1.4, 30.2), X(-1.2, 1.4, 32.0)], r: [1.2, 0.7, 0.05] }], 0.8, 9);
    S.surface(`shoulder fire ${s}`, v, { tris: 560, ao: 0, occludes: false, whole: true, colour: 1.3, skin: on(`mantle${s}`), paint: (p) => { const t = fl(p)[0]; return { m: t < 0.12 ? 'cloth' : 'fire', s: t < 0.12 ? 0.6 : 0.82 - 0.66 * ss(0.25, 1, t), glow: 0.14 * ss(0.8, 0.2, t) }; } });
  }
}

/** The robe: one torn cloth, gathered at the hip, its folds wandering round the legs and out over the ground; the wind has its left side, and only its hem burns. */
function robe(S) {
  const fold = pleats([[-18, 1.1], [2, 0.15], [41, 0.5], [55, 0.12], [103, 1.2], [116, 0.3], [160, 0.2], [184, 0.95], [199, 0.18], [243, 0.6], [258, 0.12], [302, 1.0], [318, 0.3]]);
  // how far out the cloth reaches: [the tear, how far in it goes, the rag after it, where between the tears its tip is]
  const E = [[-14, 4.7, 7.8, 0.55], [24, 5.9, 10.8, 0.5], [52, 7.8, 12.6, 0.62], [92, 6.6, 10.4, 0.4], [128, 7.4, 9.4, 0.6], [158, 4.9, 7.6, 0.45], [188, 5.8, 8.8, 0.55], [214, 7.0, 10.6, 0.4], [240, 6.8, 12.4, 0.6], [282, 7.0, 10.2, 0.5], [312, 6.2, 9.0, 0.42]];
  const rim = (deg) => { const d = ((deg - E[0][0]) % 360 + 360) % 360 + E[0][0]; let i = E.length - 1; while (i > 0 && E[i][0] > d) i--; const n = E[i + 1] ?? [E[0][0] + 360, E[0][1]]; const u = (d - E[i][0]) / (n[0] - E[i][0]); const c = E[i][3]; return u < c ? mix(E[i][2], E[i][1], ((c - u) / c) ** 1.3) : mix(E[i][2], n[1], ((u - c) / (1 - c)) ** 1.3); };
  const mid = (z) => [1.3 * ss(16, 3, z), 0.3]; const R = (z) => spline1([12.6, 9.6, 7.4, 6.0, 5.1, 4.4, 3.9, 3.45, 3.1, 2.9], clamp((z - 0.6) / 18)); const turned = (x, y, z) => angle(x - mid(z)[0], y / 0.88, mid(z)[1]) - 3.6 * (18.6 - z) - 9 * Math.sin(z * 0.4);
  const plan = (x, y, z) => { const [cx, cy] = mid(z); return [Math.hypot(x - cx, (y - cy) / 0.88), angle(x - cx, y / 0.88, cy)]; };
  const shape = (x, y, z) => { const [q] = plan(x, y, z); return (q - R(z) - (0.5 + 0.5 * ss(17, 7, z)) * fold(turned(x, y, z)).h * ss(19, 16.6, z) * ss(0.2, 2.6, z)) * mix(0.42, 0.58, ss(4, 10, z)); };
  const edge = (p) => { const [q, a] = plan(...p); return rim(a) - q; };   // how much cloth is left before the torn hem
  const T = [
    { pts: [[1.4, -1.6, 16.8], [4.0, -2.2, 13.4], [7.4, -1.8, 11.4], [10.6, -1.0, 12.6], [13.8, -0.8, 11.6]], r: [0.45, 0.55, 0.45, 0.32, 0.04], w: [-0.4, 0.1, 1], wide: 3.6 }, { pts: [[2.2, 0.2, 14.4], [5.0, 0, 10.6], [8.8, 0.2, 8.4], [12.4, 0.6, 9.2], [15.0, 0.8, 7.2]], r: [0.5, 0.62, 0.52, 0.34, 0.04], w: [-0.3, 0.2, 1], wide: 3.4 }, { pts: [[2.6, 1.6, 12.4], [5.8, 2.6, 8.8], [9.2, 2.8, 6.6], [12.2, 2.4, 6.6], [14.4, 2.0, 5.0]], r: [0.5, 0.6, 0.46, 0.3, 0.04], w: [-0.3, 0.3, 1], wide: 3.4 },
    { pts: [[2.0, 1.4, 17.0], [4.2, 2.0, 15.2], [6.4, 1.8, 15.0], [7.6, 1.6, 16.8]], r: [0.4, 0.42, 0.3, 0.03], w: [-0.3, 0.2, 1], wide: 2.6 }, { pts: [[-1.8, -1.4, 16.4], [-4.0, -2.0, 12.6], [-6.2, -1.8, 9.0], [-6.8, -1.6, 5.6]], r: [0.4, 0.5, 0.42, 0.04], w: [0.8, -0.6, 0.3], wide: 3.2 },
  ];
  const G = rags(T); const f = field([-12.6, -11.0, -0.2], [15.6, 11.6, 19.4], 0.27);
  f.add({ lo: f.lo, hi: [15.6, 11.6, 19.2], d: (x, y, z) => { const d = shape(x, y, z); return Math.max(d, -(d + 0.75), -edge([x, y, z]) * 0.5, z - 18.5, 0.3 - z); } }); for (const q of G.prims) f.add(q, 0.7); f.sub(ell([3.05, 2.35, 2.6], [0, 0.0, 20.2]), 0.25);
  const W = (p) => { const k = 0.92 * ss(17.2, 8.0, p[2]); const a = Math.atan2(p[0], -p[1]); const w = [['robeF', Math.max(0, Math.cos(a))], ['robeB', Math.max(0, -Math.cos(a))], ['robeL', Math.max(0, Math.sin(a))], ['robeR', Math.max(0, -Math.sin(a))]]; const t = w.reduce((q, x) => q + x[1], 0) || 1; const h = p[0] > 0 ? ss(6.4, 10.0, p[0]) : ss(5.4, 9.0, -p[0]); return [['body', 1 - k], ...w.map(([j, x]) => [j, ((k * x) / t) * (1 - h)]), [p[0] > 0 ? 'hemL' : 'hemR', k * h]]; };
  S.surface('robe', f, { tris: 6200, crease: 0.9, ao: 0.35, whole: true, error: 0.018, colour: 1.2, skin: W, paint: (p, n, q) => {
    const d = shape(...p); const [e, t, i, c] = G.find(p); const h = edge(p);
    if (e < 0.25 && (d > 0.35 || h < 0)) return { m: 'cloth', s: 0.5 + 0.18 * Math.cos(c * 5.6 + i) + 0.26 * Math.exp(-(((c - 0.35) / 0.18) ** 2)) - 0.3 * q.cav + 0.1 * n[2] + 0.16 * ss(0.6, 1, t) };
    if (d < -0.22 && p[2] < 17.4 && h > 0.25) return { m: 'cloth', s: 0.05 };   // the inside, seen through the tears
    const k = fold(turned(...p)); const g = turned(...p); const w = mix(0.35, 2.6, ss(7.5, 2, p[2])) * (0.75 + 0.3 * Math.sin(g * 0.31) + 0.25 * Math.sin(g * 0.13 + 1));   // the fire eats up into it unevenly, further where it lies low
    if (h < w) return { m: 'fire', s: mix(0.86, 0.3, ss(0.1, 1, h / w)) - 0.25 * k.gap, glow: 0.06 * ss(0.7, 0.1, h / w), ao: 0.15 }; return cloth(n, q, k);
  } });
  // tongues of fire standing up off the hem wherever a rag's tip lies on the ground
  const low = (r) => { let a = 0.6; let b = 12; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (R(m) > r) a = m; else b = m; } return Math.max(0.7, a - 0.3); }; const at = (a, r) => [mid(1)[0] + Math.sin(a * DEG) * r, mid(1)[1] - Math.cos(a * DEG) * r * 0.88]; const v = field([-13.2, -11.6, -0.1], [16.4, 12.2, 9.6], 0.27);
  const fl = licks(v, [[8, 7.0, 3.0, 0.7], [38, 9.8, 4.4, 0.9], [66, 11.4, 6.4, 1.1], [78, 11.2, 4.2, 0.9], [106, 9.4, 5.0, 0.95], [146, 8.4, 3.6, 0.8], [204, 7.8, 4.6, 0.85], [225, 9.4, 3.2, 0.75], [258, 11.2, 6.2, 1.1], [270, 10.8, 3.8, 0.85], [296, 9.2, 4.8, 0.95], [326, 8.2, 3.4, 0.8]].map(([a, r, h, w], i) => { const g = i % 2 ? 1 : -1; const P = (da, dr, z) => [...at(a + da, r + dr), z]; return { pts: [P(-4 * g, -1.6, low(r - 1.2)), P(0, 0.1, low(r)), P(6 * g, 1.2, low(r) + 0.36 * h), P(2 * g, 0.6, low(r) + 0.64 * h), P(10 * g, 1.5, low(r) + h)], r: [w * 0.55, w * 0.95, w * 0.8, w * 0.45, 0.04], k: 0.3 }; }), 0.5, 9);
  S.surface('hem fire', v, { tris: 1300, ao: 0, occludes: false, whole: true, colour: 1.3, skin: W, paint: (p) => { const t = fl(p)[0]; return { m: 'fire', s: 0.82 - 0.62 * ss(0.3, 1, t), glow: 0.06 * ss(0.8, 0.2, t) }; } });
}

/** Lone flames, and splinters of bone. */
function wisps(S) {
  const flame = (name, joint, at, k, m, hot) => { const f = field([-2, -1.6, -1.8], [2.2, 1.6, 5.4], 0.2); f.add(ell([1.1, 0.95, 1.15], [0, 0, 0])); const up = licks(f, [{ pts: [[0, 0, 0.2], [-0.4, 0, 1.6], [0.5, 0, 2.8], [0.1, 0, 4.8]], r: [1.0, 0.8, 0.42, 0.04] }, { pts: [[0.5, 0, 0.2], [1.1, 0, 1.4], [1.0, 0, 2.6]], r: [0.7, 0.4, 0.04] }], 0.6, 8); S.surface(name, f, { tris: 150, place: placeAt(at, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], k), ao: 0, occludes: false, colour: 1.4, skin: on(joint), paint: (p) => { const h = Math.hypot(p[0], p[1] * 0.6, p[2] + 0.2) / 1.25; const s = h < 1 ? 1 - 0.3 * h : 0.68 - 0.5 * ss(0.2, 0.95, up(p)[0]); return { m: h < 0.8 ? hot : m, s, glow: 0.1 + 0.22 * ss(0.6, 1, s) }; } }); };
  flame('wisp a', 'wispA', [-12.6, -1.4, 31.0], 0.95, 'fire', 'fire'); flame('wisp b', 'wispB', [12.6, 1.0, 34.6], 0.7, 'ember', 'ember'); flame('wisp c', 'wispB', [-11.0, -3.0, 13.4], 0.85, 'ember', 'fire'); flame('wisp d', 'wispA', [8.0, -4.0, 18.4], 0.66, 'fire', 'ember'); flame('wisp e', 'wispB', [-9.0, 5.0, 25.0], 0.55, 'fire', 'fire'); flame('wisp f', 'wispA', [5.0, 8.0, 14.0], 0.6, 'fire', 'fire');
  [[[9.6, -1, 35.0], [1, 0, -0.9], 'A'], [[10.4, -3, 15.2], [1, 0.2, -1], 'B'], [[-13.6, 0, 25.8], [1, 0, 0.8], 'B'], [[-9.6, 1, 35.6], [0.5, 0, 1], 'A']].forEach(([c, d, k], i) => S.sweep(`splinter ${i}`, { pts: [sub(c, mul(unit(d), 0.9)), c, add(c, mul(unit(d), 0.9))], seg: 4, sides: 5, up: [0, -1, 0.1], ao: 0, occludes: false, width: (t) => 0.36 + 0.14 * Math.abs(t * 2 - 1), paint: ({ top }) => ({ m: 'bone', s: 0.66 + 0.2 * top }), skin: on(`wisp${k}`) }));
}

export default { build, J };

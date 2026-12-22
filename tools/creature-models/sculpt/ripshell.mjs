// Ripshell (Water / Fighting): the wandering turtle brawler. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a green fighter in a wide crouch, all plates and muscle; a rhino's head with tall ears dark inside, a curved teal horn on the snout, narrow
// cyan eyes, wrinkles over the brow and an olive lower jaw; gold and olive plates on breast and belly; steel-blue forearms like guards and fists of cobbles, the
// right one up before its shoulder, the left one low; round kneecaps, flared shins with two spines on the outside, gold claws; on its back a great golden
// shell with a thick rim, dark blue inside, its scutes finely ribbed; strapped on top of that a brown leather backpack with pockets, brass buckles, a coil of
// rope, a loose strap in the wind and a glass flask on top.
// The stance is the game's: facing -Y, crouched on both feet. No dust.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { eyeFront, inlay, lashes } from './gnashfin.mjs';
import { SIDES, decal, mouthOf, sideOf, skinBy, snap } from './lib/kit.mjs';
import { foxEar, glassEye, gums, jawOf } from './lib/kit2.mjs';
import { toWorld, tongueOf, worldField } from './tidespine.mjs';

const RAMPS = {
  green: [[0, '#0a2028'], [0.2, '#163f42'], [0.4, '#28684f'], [0.6, '#44926a'], [0.8, '#70c488'], [1, '#b0f0b4']],
  steel: [[0, '#081a28'], [0.2, '#163848'], [0.42, '#2c5a68'], [0.62, '#4c8088'], [0.82, '#86b6b6'], [1, '#c8ecea']],
  gold: [[0, '#4a2408'], [0.2, '#8a4c10'], [0.42, '#c47e1e'], [0.62, '#e8a834'], [0.82, '#ffcc58'], [1, '#ffeca0']],
  olive: [[0, '#223420'], [0.4, '#4c6e40'], [0.7, '#6f955c'], [1, '#a4c488']],
  navy: [[0, '#040a18'], [0.5, '#0c1c36'], [1, '#1e3c60']],
  seam: [[0, '#381a06'], [1, '#6c3a10']],
  leather: [[0, '#241008'], [0.22, '#46241a'], [0.45, '#6e4028'], [0.65, '#92583a'], [0.85, '#ba7c54'], [1, '#e0a880']],
  rope: [[0, '#5a3818'], [0.5, '#a87840'], [1, '#e4c080']],
  glass: [[0, '#1c3c40'], [0.4, '#3e6c70'], [0.75, '#6c9c9c'], [1, '#c4e4de']],
  horn: [[0, '#062c30'], [0.3, '#0c5854'], [0.6, '#1a9484'], [0.85, '#48d4b8'], [1, '#a8fce4']],
  eye: [[0, '#0c6c90'], [0.5, '#2cc8e8'], [1, '#c0fcff']],
  ink: [[0, '#04080e'], [0.5, '#0c1a24'], [1, '#284450']],
  bone: [[0, '#a89868'], [1, '#fff6d4']],
  mouth: [[0, '#38080c'], [0.5, '#943038'], [1, '#e87c74']],
  tongue: [[0, '#a83c48'], [1, '#f49088']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
export const J = {
  body: [0, 1.4, 14.6], chest: [0, 1.2, 18.8], head: [0, -1.6, 26.6], hip: lr([3.4, 1.4, 14.0]), knee: lr([8.0, -2.6, 9.6], 0.5), ankle: lr([9.0, 1.2, 3.6], 1.0),
  shoulder: lr([7.4, 0.2, 24.0]), elbow: { L: [12.0, -0.6, 18.2], R: [-12.4, -1.2, 19.4] }, wrist: { L: [12.6, -5.0, 13.6], R: [-12.4, -6.2, 25.0] }, shell: [0, 4.0, 22.0], pack: [2.2, 9.6, 27.6], strap: [6.4, 10.0, 33.2],
};
const TRUNK = [['body', ell([4.6, 3.8, 4.0], [0, 1.2, 14.2])], ['chest', ell([7.0, 4.8, 5.4], [0, 0.8, 22.6])]];
const LIMB = (s) => [[`leg${s}`, cone(J.hip[s], J.knee[s], 3.4, 2.8)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.7, 2.6)], [`foot${s}`, cone(add(J.ankle[s], [0, 0.4, -1.6]), add(J.ankle[s], [sideOf(s) * 1.2, -3.6, -2.4]), 2.0, 1.6)]];
const trunkW = skinBy([...TRUNK, ...SIDES.map((s) => [`leg${s}`, cone(J.hip[s], J.knee[s], 3.2, 2.7)])], 2.0);
const one = (j) => () => [[j, 1]]; const headW = one('head');

export const HEAD = { at: [0, -4.4, 29.4], pitch: 2, k: 1.78 };
const HP = placeAt(HEAD.at, [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]], HEAD.k);
const lipZ = (x, y = 0) => -1.25 + 0.03 * x * x + 0.2 * Math.max(0, y + 3.6);
const HF = field([-3.8, -6.0, -3.6], [3.8, 4.0, 3.8], 0.11);
HF.add(ell([2.35, 2.5, 2.1], [0, 0.6, 0.55])); HF.add(ell([2.35, 2.1, 1.5], [0, -0.1, -0.6]), 0.9); HF.add(cone([0, -1.1, -0.1], [0, -3.7, -0.7], 1.7, 1.3), 0.9); HF.add(ell([1.4, 0.9, 0.95], [0, -4.1, -0.75]), 0.5); HF.add(ell([0.95, 1.0, 0.8], [0, -3.5, 0.15]), 0.5);
HF.add(both(cone([0.5, -2.7, 0.75], [2.1, -1.0, 1.7], 0.36, 0.5)), 0.35); HF.add(both(ell([0.42, 0.4, 0.34], [0.72, -4.55, -0.35])), 0.25); HF.add(both(ell([0.75, 0.9, 0.7], [1.9, -0.9, -0.4])), 0.5);
HF.sub(both(ell([0.15, 0.32, 0.13], [0.82, -4.9, -0.3], [unit([1, 0.5, 0.5]), unit([-0.4, 1, 0]), unit([-0.5, -0.2, 1])])), 0.08);
HF.warp([-2.2, -2.2, 1.2], [2.2, 1.4, 3], (x, y, z) => -0.09 * ss(0.55, 1, Math.sin((y + 0.16 * x * x) * 5.2)) * ss(2.2, 1.4, Math.abs(x)));   // the wrinkles over its brow
const ER = [1.45, 0.95];
const E0 = Object.fromEntries(SIDES.map((s) => [s, eyeFront(HF, sideOf(s) * 1.55, 0.62, { sink: 0.03, side: 0.8, flat: 0.35, tilt: 18 })]));
export const EYES = Object.fromEntries(SIDES.map((s) => [s, toWorld(E0[s], HP)]));
for (const s of SIDES) HF.add(ell([ER[0] / HEAD.k, 0.22, ER[1] / HEAD.k], E0[s].at, E0[s].axes), 0.2);
J.eye = { L: EYES.L.at, R: EYES.R.at }; J.jaw = HP.p([0, -0.3, -0.9]); J.ear = { L: HP.p([1.65, 0.8, 2.0]), R: HP.p([-1.65, 0.8, 2.0]) };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  trunk(S); head(S); for (const s of SIDES) { leg(S, s); arm(S, s); } shell(S); pack(S);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.003 });
}
const LIGHT = unit([-0.4, -0.45, 0.8]);
/** Plated hide: broad light on top, dark blue-green in the seams. */
const hide = (m, tone = 0, lit = (n) => n) => (p, n, { cav, ridge }) => ({ m, s: 0.5 + tone + 0.3 * dot(lit(n), LIGHT) - 1.0 * cav + 0.3 * (ridge - 0.25) });

function trunk(S) {
  const f = field([-10.4, -6.4, 9.6], [10.4, 7.4, 29.4], 0.2); const B = (r, x, y, z, k) => f.add(both(ell(r, [x, y, z])), k);
  f.add(ell([6.4, 4.4, 5.0], [0, 1.0, 22.4])); f.add(ell([4.7, 3.7, 4.6], [0, 1.2, 17.0]), 1.4); f.add(rbox([4.0, 3.0, 2.0], [0, 1.2, 13.6], 1.4), 1.0); f.add(cone([0, 0.4, 25], [0, -1.6, 28], 3.7, 3.1), 0.8);
  B([3.3, 1.7, 2.6], 2.95, -2.6, 23.6, 0.16); for (const [z, w] of [[19.8, 2.0], [17.0, 1.85], [14.9, 1.7]]) B([w, 1.0, 1.4], w * 0.95, -2.35, z, 0.1);
  B([1.6, 2.6, 3.0], 4.6, 0.2, 18.4, 0.3); B([2.2, 2.4, 2.8], 5.8, 1.0, 24.6, 0.4); B([2.6, 1.8, 1.8], 3.8, 1.2, 27.0, 0.5); f.add(rbox([3.1, 1.0, 1.25], [0, -2.0, 12.5], 0.5), 0.12);
  for (const s of SIDES) f.add(cone(J.hip[s], lerp3(J.hip[s], J.knee[s], 0.4), 3.2, 3.0), 0.3);
  S.surface('trunk', f, { tris: 2900, crease: 0.9, ao: 0.42, colour: 1.0, error: 0.03, skin: trunkW, paint: hide('green') });
  // breast and belly plates, gold with an olive heart
  const P = [[3.0, 23.7, 2.75, 2.1, 0.9], [1.95, 19.9, 1.8, 1.35, 0.45], [1.85, 17.0, 1.7, 1.2, 0.45], [1.7, 14.85, 1.55, 0.72, 0.35]];
  const box = (p) => { const x = Math.abs(p[0]); let e = 9; let k = 0; P.forEach(([cx, cz, w, h, r], i) => { const a = Math.abs(x - cx) - w + r; const b = Math.abs(p[2] - cz - (i ? 0 : 0.12 * (x - cx))) - h + r; const d = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; if (d < e) { e = d; k = i; } }); return [p[1] > 0 ? 9 : e, k]; };
  inlay(S, 'plates', f, [-6.4, -6, 13.4], [6.4, 0.4, 26.8], (p) => box(p)[0], { h: 0.16, by: 0.3, tris: 1500, colour: 2.2, crease: 0.5, skin: trunkW, paint: (p, n, { cav }) => { const [e, k] = box(p); const inner = k ? e < -0.34 : e < -0.3 && p[2] < 22.7 + 0.35 * Math.abs(Math.abs(p[0]) - 2.6); return inner ? { m: 'olive', s: 0.62 + 0.3 * dot(n, LIGHT) } : { m: 'gold', s: 0.58 + 0.3 * dot(n, LIGHT) - 0.3 * cav }; } });
}

function leg(S, s) {
  const m = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const t = m * 22 * DEG; const axes = [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]; const Q = placeAt([a[0], a[1], 0], axes); const W = skinBy([TRUNK[0], ...LIMB(s)], 1.4);
  const f = field([Math.min(0, m * 16), -9, -0.4], [Math.max(0, m * 16), 6.4, 18.2], 0.2); const mid = lerp3(h, k, 0.5);
  f.add(cone(lerp3(h, k, 0.08), lerp3(h, k, 0.86), 3.5, 3.0)); f.add(ell([2.4, 1.8, 2.4], add(mid, [m * 0.2, -1.7, 0.9])), 0.14); f.add(ell([1.7, 2.4, 2.4], add(mid, [m * 1.9, 0.4, 0.2])), 0.14);
  f.add(cone(k, a, 2.2, 2.0), 0.2);
  f.add(cone(add(a, [0, 0, 0.4]), Q.p([0, 0.2, 1.8]), 2.05, 2.3), 0.1); f.add(ell([2.7, 3.5, 1.7], Q.p([0, -1.5, 1.4]), axes), 0.8);
  for (const x of [-1.75, 0, 1.75]) f.add(cone(Q.p([x, -3.0 + Math.abs(x) * 0.2, 1.25]), Q.p([x * 1.2, -4.9 + Math.abs(x) * 0.4, 1.1]), 1.12, 1.05), 0.1); f.sub(rbox([24, 24, 3], [0, 0, -3], 0.05), 0.2);
  // the kneecap, and the flared guard under it with a rolled lip
  const c1 = add(k, [m * 0.25, -1.55, 0.1]); const kf = field(sub(c1, [3.2, 3.2, 3.2]), add(c1, [3.2, 3.2, 3.2]), 0.2); kf.add(ell([2.45, 2.0, 2.45], c1)); S.surface(`knee ${s}`, kf, { tris: 260, ao: 0.4, crease: 0.8, whole: true, skin: () => [[`leg${s}`, 0.5], [`shin${s}`, 0.5]], paint: hide('green', 0.12) });
  const ax = unit(sub(a, k)); const top = add(k, mul(ax, 1.3)); const low = add(a, mul(ax, -0.7)); const len0 = Math.hypot(...sub(low, top)); const g = field(sub(lerp3(top, low, 0.5), [5, 5, 5]), add(lerp3(top, low, 0.5), [5, 5, 5]), 0.2); const on = (p) => dot(sub(p, top), ax);
  g.add(cone(top, low, 2.55, 3.15)); g.add({ lo: g.lo, hi: g.hi, d: (...p) => { const v = on(p) - len0 + 0.35; const q = sub(p, add(top, mul(ax, on(p)))); return Math.hypot(Math.hypot(...q) - 2.9, v) - 0.55; } }, 0.25); g.and({ d: (...p) => Math.max(-0.7 - on(p), on(p) - len0 - 0.2) }, 0.25);
  S.surface(`shin guard ${s}`, g, { tris: 420, ao: 0.42, crease: 0.7, whole: true, skin: one(`shin${s}`), paint: hide('green', -0.02) });
  S.surface(`leg ${s}`, f, { tris: 1300, crease: 0.8, ao: 0.42, colour: 1.0, error: 0.03, whole: true, skin: W, paint: hide('green', 0) });
  for (const x of [-1.75, 0, 1.75]) { const p0 = [x * 1.24, -5.4 + Math.abs(x) * 0.4, 1.35]; S.sweep(`claw ${s}${x}`, { pts: [p0, add(p0, [x * 0.08, -1.2, 0.05]), add(p0, [x * 0.12, -2.2, -1.15])].map(Q.p), seg: 4, sides: 6, up: [0, 0, 1], width: (u) => 0.98 * (1 - u ** 2.2) + 0.04, ao: 0.1, paint: ({ top }) => ({ m: 'gold', s: 0.62 + 0.24 * top }), skin: one(`foot${s}`) }); }
  for (const [i, u] of [0.3, 0.58].entries()) { const c = snap(f, add(lerp3(k, a, u), [m * 3.4, 0.6, 0])); const d = unit([m, 0.1, 0.5]); S.sweep(`shin spine ${s}${i}`, { pts: [add(c, mul(d, -0.4)), add(c, mul(d, 1.0)), add(c, add(mul(d, 1.7), [0, 0, 0.9]))], seg: 4, sides: 6, up: [0, 1, 0], width: (v) => 0.85 * (1 - v ** 1.6) + 0.04, ao: 0.3, paint: ({ t: v }) => ({ m: 'green', s: 0.5 + 0.35 * v }), skin: one(`shin${s}`) }); }
  const line = (nm, pts) => decal(S, `${nm} ${s}`, f, { pts, w: 0.14, seg: 9, m: 'navy', s: 0.5, lift: 0.05, ao: 0, skin: W }); line('thigh seam', [[m * 9.4, -1.6, 13.6], [m * 8.6, 0.4, 14.4], [m * 7.2, 2.2, 15.4]].map((p) => snap(f, p)));
}

/** Upper arm of hide, forearm in a steel guard, a fist of cobbles. */
function arm(S, s) {
  const m = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const y = unit(sub(w, e)); const L = Math.hypot(...sub(w, e)); const lo = [0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 5.4); const hi = [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 5.4);
  const f = field(lo, hi, 0.2); f.add(ell([3.1, 3.0, 2.9], add(a, [m * 0.7, 0, 0.1]))); f.add(cone(a, e, 2.4, 2.0), 0.14); const fr = across([0, -1, 0.3], unit(sub(e, a))); f.add(ell([1.8, 1.8, 2.3], add(lerp3(a, e, 0.62), mul(fr, 0.9))), 0.14); f.add(ell([1.8, 1.8, 1.8], e), 0.2);
  S.surface(`arm ${s}`, f, { tris: 900, crease: 0.8, ao: 0.42, colour: 1.0, error: 0.03, whole: true, skin: skinBy([['chest', ell([5.6, 4.4, 4.8], [0, 0.8, 22.4])], [`arm${s}`, cone(a, e, 2.6, 2.2)], [`fore${s}`, cone(e, w, 2.2, 2.2)]], 1.4), paint: hide('green', 0.02) });
  const out = across([m, -0.1, 0.35], y); const X = cross(y, out); const P = placeAt(e, [X, y, out]); const fore = one(`fore${s}`);
  const g = field([-5, -3.4, -5], [5, L + 2.4, 5], 0.2); g.add(cone([0, 0.6, 0], [0, L * 0.86, 0], 2.7, 3.3)); g.add(rbox([2.5, 2.6, 1.3], [0, L * 0.42, 1.9], 1.0), 0.14); g.add(rbox([1.3, 2.2, 2.0], [2.0, L * 0.4, 0.3], 0.8), 0.12); g.add(rbox([1.3, 2.2, 2.0], [-2.0, L * 0.4, 0.3], 0.8), 0.12); g.add(cone([0, L * 0.86, 0], [0, L * 1.02, 0], 3.5, 3.2), 0.08); g.add(cone([0, 0.8, 1.6], [0, -2.5, 2.7], 1.5, 0.22), 0.4);
  S.surface(`guard ${s}`, g, { tris: 900, place: P, crease: 0.7, ao: 0.4, colour: 1.0, error: 0.03, whole: true, skin: fore, paint: hide('steel', 0.02, P.n) });
  const k = 1.75; const hf = field([-3.1 * k, -2.3 * k, -2.6 * k], [3.1 * k, 3.0 * k, 2.6 * k], 0.24); const q = (v) => v.map((c) => c * k); hf.add(rbox(q([1.95, 1.4, 1.35]), q([0, -0.1, 0]), 0.9 * k));
  for (let i = 0; i < 4; i++) { const x = -1.62 + i * 1.08; const l = [0.92, 1.04, 1.02, 0.9][i]; hf.add(ell(q([0.62, 0.78, 0.74]), q([x, 1.0 * l, 0.92])), 0.05); hf.add(ell(q([0.6, 0.72, 0.78]), q([x, 1.62 * l, -0.12])), 0.05); hf.add(ell(q([0.58, 0.74, 0.62]), q([x, 0.82 * l, -1.18])), 0.05); hf.add(ell(q([0.6, 0.9, 0.62]), q([x, -0.2, 1.05])), 0.05); }
  hf.add(cone(q([-m * 1.95, -0.5, -0.4]), q([-m * 2.1, 0.9, -0.9]), 0.72 * k, 0.66 * k), 0.05); hf.add(ell(q([0.85, 0.6, 0.58]), q([-m * 1.3, 1.35, -1.45])), 0.05);
  const Fp = placeAt(add(w, mul(y, 0.8)), [X, y, out]); S.surface(`fist ${s}`, hf, { tris: 1050, place: Fp, crease: 0.9, ao: 0.42, colour: 1.0, error: 0.03, whole: true, skin: one(`hand${s}`), paint: hide('steel', 0.05, Fp.n) });
}

function head(S) {
  const yc = -1.6; let xc = 0.2; while (HF.at(xc, yc, lipZ(xc, yc)) < 0) xc += 0.03; xc -= 0.13;
  const mouth = mouthOf(HF, { lipZ, xc, yc, yb: 0.1, deep: 0.95 }); mouth.carve(); const gum = gums(mouth, lipZ, 0.1);
  S.surface('head', HF, { tris: 3400, place: HP, whole: true, crease: 0.5, ao: 0.34, error: 0.02, colour: 1.2, skin: headW, paint: (p, n, i) => { const inn = gum(p, n); if (inn) return inn; if (Math.hypot((Math.abs(p[0]) - 0.84) / 0.22, (p[1] + 4.72) / 0.32, (p[2] + 0.3) / 0.15) < 1) return { m: 'ink', s: 0.2 }; return hide('green', 0.04)(p, n, i); } });
  jawOf(S, mouth, lipZ, { yc, deep: 0.95, place: HP, fur: 'olive', tone: 0.72, tris: 720, chin: [[ell([1.2, 0.9, 0.5], [0, -3.2, -1.85]), 0.4]] }); tongueOf(S, HP, [0, -2.4, -1.7], [1.0, 1.5, 0.26]);
  for (const o of [1, -1]) for (const [i, [a, L]] of [[24, 0.42], [40, 0.36], [55, 0.32]].entries()) { const [x, y] = mouth.lipAt(a * o * DEG, 0.12); const z = lipZ(x, y); S.sweep(`tooth ${o}${i}`, { pts: [[x, y, z - 0.12], [x, y, z + L * 0.6], [x, y + 0.03, z + L]].map(HP.p), seg: 2, sides: 5, up: [0, -1, 0], caps: false, whole: true, ao: 0, width: (t) => HEAD.k * 0.17 * (1 - t ** 1.6) + 0.02, paint: () => ({ m: 'bone', s: 0.85 }), skin: one('jaw') }); }
  S.sweep('horn', { pts: [[0, -3.3, 0.5], [0, -4.3, 1.6], [0, -5.0, 3.0], [0, -5.2, 5.0]].map(HP.p), seg: 14, sides: 9, up: [0, -1, 0], width: (t) => 1.75 * (1 - t ** 1.35) + 0.05, thick: (t) => 1.95 * (1 - t ** 1.35) + 0.05, ao: 0.3, whole: true, paint: ({ t, a, side }) => ({ m: 'horn', s: 0.26 + 0.6 * t + 0.1 * side - 0.06 * Math.sin(a * 6), glow: 0.1 * ss(0.5, 1, t) }), skin: headW });
  const WF = worldField(HF, HP, HEAD.at, HEAD.k, HEAD.pitch);
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const lid = (x) => 0.3 + 0.3 * x;
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.6, k: 0.86, lid, joint: `eye${s}`, layers: [{ at: [0, 0], r: ER, m: 'eye', s: (x, z) => 0.45 + 0.25 * ss(0.3, -0.7, z), glow: 0.34 }, { at: [-0.25 * o, -0.12], r: [0.42, 0.42], m: 'eye', s: 1, glow: 0.45 }] }); lashes(S, WF, E, s, [ER[0], ER[1] * 1.3], { w: 0.26, low: -0.05 });
    foxEar(S, `ear ${s}`, { root: J.ear[s], D: unit([o * 0.34, 0.1, 1]), F: unit([o * 0.35, -1, 0.1]), o, w: 1.75, h: 7.6, lining: 'navy', m: 'green', joint: `ear${s}`, tris: 460, back: 0.66 });
  }
}

// ---- the shell ---------------------------------------------------------------------------------------------------------

const SH = { c: [0, 3.4, 20.6], r: [12.6, 8.0, 14.0] }; const TILT = -11 * DEG; const SA = [[1, 0, 0], [0, Math.cos(TILT), Math.sin(TILT)], [0, -Math.sin(TILT), Math.cos(TILT)]]; const SP = placeAt(SH.c, SA);
/** Half the shell's width at height v (its own frame): a pear, broad below. */
const wide = (v) => SH.r[0] * Math.sqrt(Math.max(0, 1 - (v / SH.r[2]) ** 2)) * (1 - 0.012 * v);
function shell(S) {
  const [rx, ry, rz] = SH.r; const body = (x, y, z, d) => { const w = 1 - 0.012 * z; return ell([rx * w - d, ry - d, rz - d], [0, 0, 0]).d(x, y, z); };
  const f = field([-14.4, -1.6, -15.4], [14.4, 9.2, 15.4], 0.3); f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.max(body(x, y, z, 0), -body(x, y, z, 0.85), -y - 0.2) });
  const skin = one('shell'); const seams = SCUTES();
  const near = (x, z) => { let b = 9; for (const l of seams) for (let i = 0; i + 1 < l.length; i++) { const [a, c] = [l[i], l[i + 1]]; const vx = c[0] - a[0]; const vz = c[1] - a[1]; const t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz)); b = Math.min(b, Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t)); } return b; };
  f.warp([-13, 0.4, -14.4], [13, 9.2, 14.4], (x, y, z) => { if (body(x, y, z, 0) < -0.4) return 0; const e = near(x, z); return 0.42 * ss(0.15, 2.0, e) - 0.12 * ss(0.4, 0, e); });   // every scute is a cushion
  S.surface('shell', f, { tris: 2300, place: SP, crease: 1.0, ao: 0.4, error: 0.03, colour: 0.8, whole: true, skin, paint: (p, n, { cav }) => { if (body(...p, 0) < -0.45 || n[1] < -0.35) return { m: 'navy', s: 0.42 + 0.2 * n[2] }; const e = near(p[0], p[2]); return { m: 'gold', s: 0.5 + 0.26 * dot(SP.n(n), LIGHT) + 0.08 * n[1] - 0.24 * ss(0.8, 0.1, e) - 0.2 * cav - 0.16 * ss(4, -13, p[2]) }; } });
  const on = ([x, z]) => { const y = SH.r[1] * Math.sqrt(Math.max(0, 1 - (x / (rx * (1 - 0.012 * z))) ** 2 - (z / rz) ** 2)); return [x, y, z]; };
  seams.forEach((l, i) => decal(S, `seam ${i}`, f, { pts: l.map(on), line: true, w: 0.17, seg: Math.max(4, Math.round(l.length * 2.4)), across: 1, m: 'seam', s: 0.1, lift: 0.05, ao: 0, place: SP, skin }));
  RIBS().forEach((l, i) => decal(S, `rib ${i}`, f, { pts: l.map(on), w: (t) => 0.1 * Math.sin(Math.PI * mix(0.15, 0.85, t)) + 0.02, seg: 5, across: 1, m: 'seam', s: 0.75, lift: 0.05, ao: 0, place: SP, skin }));
  const N = 40; const ring = Array.from({ length: N + 3 }, (_, i) => { const g = ((i - 1) / N) * 2 * Math.PI; const z = Math.sin(g) * rz * 1.0; return [Math.cos(g) * rx * (1 - 0.012 * z), 0.15, z]; });
  S.sweep('rim', { pts: ring.map(SP.p), seg: 48, sides: 7, up: SP.n([0, 1, 0]), caps: false, whole: true, width: () => 0.95, thick: 1.0, ao: 0.4, paint: ({ n, top }) => ({ m: 'gold', s: 0.52 + 0.3 * dot(n, LIGHT) + 0.1 * top }), skin });
}
/** The seams between the scutes in the shell's own x and z: a column of plates down the middle, four to a side, a border of small ones. */
function SCUTES() {
  const edge = (g, k = 0.84) => { const z = Math.sin(g * DEG) * SH.r[2] * k; return [Math.cos(g * DEG) * wide(0) * k * (1 - 0.012 * z), z]; }; const L = [];
  L.push(Array.from({ length: 33 }, (_, i) => edge((i / 32) * 360)));
  const mid = [[3.2, 11.2], [4.4, 6.4], [3.4, 2.0], [4.8, -2.6], [3.4, -7.2], [2.9, -11.0]]; for (const o of [1, -1]) { L.push(mid.map(([x, z]) => [x * o, z])); for (const [i, g] of [[1, 34], [3, -13], [4, -44]]) { const e = edge(g); L.push([[mid[i][0] * o, mid[i][1]], [(mid[i][0] + e[0]) / 2 * o, (mid[i][1] + e[1]) / 2 + 0.4], [e[0] * o, e[1]]]); } }
  for (const i of [0, 2, 4]) L.push([[-mid[i][0], mid[i][1]], [0, mid[i][1] - 0.3], [mid[i][0], mid[i][1]]]);
  for (const g of [68, 90, 112, 48, 132, 24, 156, 0, 180, -22, 202, -44, 224, -64, 244, -80, 260]) { const a = edge(g); const b = edge(g, 0.98); L.push([a, b]); }
  return L;
}
/** Fine growth lines inside the scutes. */
function RIBS() {
  const L = []; for (const o of [1, -1]) for (const [a, b, c, d] of [[[4.9, 5.0], [5.0, -1.4], [9.6, 5.2], [10.0, -1.4]], [[5.0, -4.0], [4.2, -7.0], [9.6, -4.6], [7.8, -8.4]], [[4.0, 9.8], [4.9, 7.2], [6.8, 8.4], [8.2, 6.4]]]) for (const t of [0.22, 0.5, 0.78]) { const p = lerp3([...a, 0], [...b, 0], t); const q = lerp3([...c, 0], [...d, 0], t); L.push([[p[0] * o, p[1]], [((p[0] + q[0]) / 2) * o, (p[1] + q[1]) / 2 + 0.25], [q[0] * o, q[1]]]); }
  for (const [z0, z1, w] of [[1.0, -6.0, 2.2], [-8.4, -10.8, 1.8], [5.8, 2.6, 2.0]]) for (const x of [-w, -w / 3, w / 3, w]) L.push([[x * 0.86, z0], [x * 1.05, (z0 + z1) / 2], [x * 0.86, z1]]);
  return L;
}

// ---- the backpack ------------------------------------------------------------------------------------------------------

function pack(S) {
  const y = unit([0.12, 0.62, 0.42]); const z = across([-0.05, -0.5, 1], y); const x = cross(y, z); const P = placeAt([2.2, 9.8, 28.2], [x, y, z], 1.2); const skin = one('pack'); const pl = (tone, lit = P.n) => (p, n, { cav, ridge }) => ({ m: 'leather', s: 0.46 + tone + 0.3 * dot(lit(n), LIGHT) - 0.7 * cav + 0.3 * (ridge - 0.25) });
  const f = field([-6.6, -3.6, -6.6], [6.6, 5.6, 6.6], 0.2); f.add(rbox([4.0, 2.5, 4.6], [0, 0.2, -0.4], 1.5)); f.add(ell([4.4, 3.0, 2.6], [0, 0.3, -2.8]), 0.8); f.add(rbox([2.5, 0.95, 1.7], [0, 2.9, -2.2], 0.6), 0.14); f.add(rbox([1.0, 1.4, 1.9], [4.4, 0.4, -2.2], 0.6), 0.14); f.add(rbox([1.0, 1.4, 1.9], [-4.4, 0.4, -2.2], 0.6), 0.14);
  S.surface('pack', f, { tris: 1000, place: P, crease: 0.7, ao: 0.42, error: 0.03, whole: true, skin, paint: pl(0) });
  const fl = field([-6, -3.8, -1.4], [6, 5, 6.4], 0.2); fl.add(rbox([4.3, 2.9, 2.6], [0, 0.4, 2.6], 1.5)); fl.sub(rbox([3.9, 2.45, 2.7], [0, 0.2, 1.7], 1.3), 0.1); fl.sub({ lo: fl.lo, hi: fl.hi, d: (a, b, c) => c - 0.4 - 0.07 * a * a + (b < 1.4 ? -1.6 : 0) }, 0.1); S.surface('flap', fl, { tris: 700, place: P, crease: 0.6, ao: 0.4, error: 0.03, whole: true, skin, paint: pl(0.1) });
  const pf = field([-3.4, 1.8, -3], [3.4, 5.2, 0.6], 0.16); pf.add(rbox([2.65, 1.15, 0.75], [0, 2.95, -0.75], 0.45)); S.surface('pocket flap', pf, { tris: 220, place: P, crease: 0.5, ao: 0.4, whole: true, skin, paint: pl(0.14) });
  const band = (nm, pts, w, m = 'leather', s = 0.3) => S.sweep(nm, { pts: pts.map(P.p), seg: 12, sides: 6, up: (t) => P.n(unit([0, 1, t < 0.4 ? 0.8 : 0.1])), round: 0.5, width: () => w, thick: 0.24, ao: 0.25, paint: ({ top }) => ({ m, s: s + 0.16 * top }), skin });
  band('strap a', [[0, 1.4, 5.4], [0, 3.1, 4.0], [0, 3.6, 1.4], [0, 3.7, -0.4], [0, 4.4, -1.4]], 0.5); band('strap b', [[-2.6, 0.8, 5.4], [-2.6, 3.0, 3.6], [-2.6, 3.4, 1.4]], 0.4);
  const buckle = (nm, at, k) => { const N = 4; const pts = Array.from({ length: 7 }, (_, i) => { const g = (i - 1) * 90 * DEG + 45 * DEG; return add(at, [Math.cos(g) * 0.95 * k, 0, Math.sin(g) * 0.8 * k]); }); for (let i = 1; i <= N; i++) S.sweep(`${nm} ${i}`, { pts: [pts[i], lerp3(pts[i], pts[i + 1], 0.5), pts[i + 1]].map(P.p), seg: 2, sides: 5, up: P.n([0, 1, 0]), width: () => 0.22 * k, thick: 0.26 * k, ao: 0.1, paint: ({ top }) => ({ m: 'gold', s: 0.72 + 0.2 * top }), skin }); };
  buckle('buckle a', [0, 3.95, 0.9], 0.95); buckle('buckle b', [-2.6, 3.65, 1.7], 0.75); buckle('buckle c', [0, 4.55, -1.5], 0.7);
  // a coil of rope on its right flank
  for (let i = 0; i < 3; i++) S.sweep(`rope ${i}`, { pts: Array.from({ length: 13 }, (_, j) => { const g = ((j - 1) / 10) * 2 * Math.PI; return P.p([-4.7 - 0.26 * i, 0.9 + (1.15 + 0.16 * i) * Math.cos(g), 0.4 - 0.5 * i * 0.3 + (3.2 - 0.3 * i) * Math.sin(g)]); }), seg: 18, sides: 5, up: P.n([-1, 0, 0]), caps: false, width: () => 0.34, ao: 0.35, paint: ({ a, t }) => ({ m: 'rope', s: 0.5 + 0.24 * Math.sin(a * 1 + t * 90) }), skin });
  // the flask: glass, a leather sleeve and a cork
  const c = [-0.2, 0.2, 6.4]; const up1 = (v, h) => add(c, [v, 0, h]); const g = field(add(c, [-2.8, -2.8, -2.6]), add(c, [2.8, 2.8, 5]), 0.17); g.add(ell([2.0, 2.0, 1.9], c)); g.add(cone(up1(0, 1.2), up1(0, 2.9), 1.15, 0.8), 0.8); g.add(cone(up1(0, 2.8), up1(0, 3.1), 1.05, 1.05), 0.1);
  S.surface('flask', g, { tris: 420, place: P, ao: 0.25, error: 0.02, colour: 1.6, whole: true, skin, paint: (p, n) => (p[2] < c[2] + 1.0 + 0.2 * Math.sin(p[0] * 2 + p[1]) ? { m: 'leather', s: 0.5 + 0.28 * dot(P.n(n), LIGHT) - (Math.abs(((p[0] - p[2] + 9) % 1.5) - 0.75) < 0.12 ? 0.2 : 0) } : { m: 'glass', s: 0.5 + 0.36 * dot(P.n(n), LIGHT) }) });
 const ck2 = field(add(c, [-1.4, -1.4, 2.5]), add(c, [1.4, 1.4, 5]), 0.14); ck2.add(cone(up1(0, 3.1), up1(0, 3.8), 0.62, 0.72)); S.surface('cork', ck2, { tris: 90, place: P, ao: 0.2, skin, paint: (p, n) => ({ m: 'rope', s: 0.6 + 0.3 * n[2] }) });
  // the loose strap
  const a0 = J.strap; S.sweep('loose strap', { pts: [add(a0, [-1.6, -0.4, -0.4]), add(a0, [1.4, 0.4, 0.5]), add(a0, [4.2, 0.8, -0.8]), add(a0, [6.8, 0.6, -1.4]), add(a0, [8.8, 0.8, -3.6])], seg: 18, sides: 6, up: [0, 0.6, 1], round: 0.6, width: (t) => mix(0.7, 1.25, ss(0.3, 1, t)), thick: 0.36, bump: (t) => 0.08 * Math.sin(t * 40), ao: 0.25, paint: ({ top, t }) => ({ m: 'leather', s: 0.5 + 0.2 * top + 0.08 * Math.sin(t * 40) }), skin: (p, { t }) => { const k = ss(0.1, 0.35, t); const q = ss(0.45, 0.75, t); return [['pack', 1 - k], ['strap1', k * (1 - q)], ['strap2', k * q]]; } });
}

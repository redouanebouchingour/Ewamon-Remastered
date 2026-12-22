// Kykaiser: Kygra grown into its armour, an emperor's guard of a bird-dragon. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a lean deep-blue dragon knight; the head under a thin gold mask whose crest is three barbed blades round a blue
// stone, a narrow yellow eye, a long light-blue fin sweeping back from the cheek; a mane of broad dark ribbons with a light streak
// each, thrown up off the crown and falling to its left, every tip hooked; a gold-hemmed breastplate with gold scrolls, round
// pauldrons hemmed in gold above and below, a back plate; a grey belly of scutes; no hands but two long blades of wings, near
// black with one edge of light and a crystal spur; light guards standing off the knees, white claws, and a great plume of a tail
// that sweeps down behind it and up again to its left, light at the tips, with dark feathers hanging by the hips.
// Its Tenjin form (sculpt/kykaiser_tenjin.mjs) has the same body, stance and head.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, decal, gem, lockOf, pastBend, plate, rim, scaleW, shell, sideOf as side, stream } from './lib/kit.mjs';

const RAMPS = {
  blue: [[0, '#050a26'], [0.2, '#15285a'], [0.42, '#26499a'], [0.62, '#3c6ec8'], [0.82, '#5f9cec'], [1, '#aedcff']],
  dark: [[0, '#02040f'], [0.28, '#0e1c44'], [0.55, '#1a3a74'], [0.8, '#2f66a6'], [1, '#6cacdf']],
  navy: [[0, '#050a1c'], [0.35, '#101d40'], [0.65, '#153a74'], [1, '#2f64ac']],
  light: [[0, '#2c5aa4'], [0.35, '#5c98ec'], [0.7, '#9ccefd'], [1, '#e6f7ff']],
  gold: [[0, '#6e3a10'], [0.28, '#ba7420'], [0.55, '#f4a82c'], [0.8, '#ffc852'], [1, '#ffeaa4']],
  grey: [[0, '#2a3044'], [0.35, '#5d6880'], [0.65, '#97a0b0'], [0.88, '#ccd0d8'], [1, '#f0f0f2']],
  white: [[0, '#8688a0'], [0.5, '#dcdce2'], [1, '#ffffff']],
  ink: [[0, '#04060f'], [1, '#1a2444']],
  mouth: [[0, '#4a1424'], [0.5, '#9a3448'], [1, '#e07a80']],
  eye: [[0, '#c87a10'], [0.6, '#ffd43a'], [1, '#fff6b0']],
};
const pair = (p, q = p) => ({ L: p, R: [-q[0], q[1], q[2]] });
const only = (j) => () => [[j, 1]];
export const J = {
  body: [0, 0.9, 13.0], chest: [0, 0.6, 17.4], head: [0, -0.4, 25.0],
  hip: pair([3.1, 1.0, 12.4]), knee: pair([5.9, -2.2, 8.2], [5.9, -2.9, 8.2]), ankle: pair([7.2, 1.0, 3.2], [7.2, -0.6, 3.2]),
  shoulder: pair([5.5, 0.4, 22.2]), elbow: pair([8.4, 1.1, 18.3]), wrist: pair([9.95, -0.05, 16.7]),
  mane: [[0.2, 1.0, 28.6], [3.6, 3.6, 34.4], [8.6, 5.4, 33.2]], coat: { L: [2.6, 3.4, 12.6], R: [-2.6, 3.4, 12.6] },
};
export const HEAD = { at: [0, -2.4, 26.9], pitch: -9 };   // tipped back: the game's camera looks down on it
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const place = placeAt(HEAD.at, HB); const placeR = placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]]);
const EYE = [1.62, -1.75, 0.12];
const tiltEye = () => { const x = unit([0.62, 0.7, 0.3]); const y = across([0.8, -0.6, 0.05], x); return [x, y, cross(x, y)]; };
J.jaw = place.p([0, 0.4, -1.4]); J.eye = { L: place.p(EYE), R: place.p([-EYE[0], EYE[1], EYE[2]]) };
export const EYE_AXES = Object.fromEntries(SIDES.map((s) => { const [, y, z] = tiltEye().map((v) => place.n([side(s) * v[0], v[1], v[2]])); return [s, [cross(y, z), y, z]]; }));
/** Where the blades point (on from the forearms), and which way their flat side looks. */
export const BLADE = { dir: pair(unit([0.68, -0.44, -0.62])), flat: pair([-0.1, -0.8, 0.55]) };
/** The plume: down behind the heels and up again at its left. */
export const TAIL = [[0.1, 2.8, 12.6], [1.6, 6.0, 9.6], [5.2, 8.4, 8.0], [9.8, 9.0, 9.4], [12.8, 8.4, 13.4], [13.6, 7.8, 18.0], [15.6, 7.4, 22.4]];
export const TAIL_JOINTS = 6;
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92));
const tailW = (u) => chainW('tail', TAIL_JOINTS, 'body', u);

// ---- skin weights ----------------------------------------------------------------------------------------------------

const torsoW = (p) => { const c = ss(14.2, 18.4, p[2]); const h = ss(24.4, 26.4, p[2]); return [['body', 1 - c], ['chest', c * (1 - h)], ['head', c * h]]; };
const armCone = Object.fromEntries(SIDES.map((s) => [s, cone(J.shoulder[s], J.elbow[s], 1.9, 1.6)]));
const trunk = ell([4.4, 3.5, 5.2], [0, 0.6, 20]);
function armW(s, p) { const d = sub(J.wrist[s], J.elbow[s]); const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), d, 1.1); const h = ss(-0.8, 0.5, dot(sub(p, J.wrist[s]), unit(d))); return [[`arm${s}`, 1 - f], [`fore${s}`, f * (1 - h)], [`hand${s}`, f * h]]; }
function bodyW(p) { const s = p[0] > 0 ? 'L' : 'R'; const a = ss(-0.8, 1.2, trunk.d(...p) - armCone[s].d(...p)) * Math.max(ss(3.9, 6.0, Math.abs(p[0])), ss(20.6, 19, p[2]) * ss(4.2, 5.2, Math.abs(p[0]))); return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a)]; }
function legW(p) {
  const s = p[0] >= 0 ? 'L' : 'R'; const o = s === 'L' ? 'R' : 'L'; const th = sub(J.knee[s], J.hip[s]); const t = dot(sub(p, J.hip[s]), th) / dot(th, th);
  const leg = ss(-0.15, 0.4, t) * ss(14.8, 12.2, p[2]); const shin = pastBend(p, J.knee[s], th, sub(J.ankle[s], J.knee[s]), 1.0); const foot = ss(4.2, 2.8, p[2]); const mid = 0.5 * ss(1.2, 0, Math.abs(p[0]));
  return [['body', 1 - leg], [`leg${s}`, leg * (1 - shin) * (1 - mid)], [`leg${o}`, leg * (1 - shin) * mid], [`shin${s}`, leg * shin * (1 - foot)], [`foot${s}`, leg * shin * foot]];
}
const maneW = (t) => { const a = ss(0.02, 0.22, t); const b = ss(0.28, 0.6, t); const c = ss(0.6, 0.95, t); return [['head', 1 - a], ['mane1', a * (1 - b)], ['mane2', b * (1 - c)], ['mane3', c]]; };

/** Polished plate and sleek hide: a bright band of sky along the upper side, near black in the seams and underneath. */
const polish = (m = 'blue', base = 0.56) => (p, n, { cav, ridge }) => ({ m, s: base - 0.9 * cav + 0.34 * (ridge - 0.3) + 0.18 * n[2] + 0.22 * ss(0.62, 0.95, n[2] * 0.55 - n[1] * 0.55 + Math.abs(n[0]) * 0.35) });
/** A ribbon of the mane: a broad lens that swells, narrows and hooks at its tip, one flank in shadow, a streak of light down the other. */
function ribbon(S, name, { pts, out, W, T = 0.42, m = 'blue', tone = 0, skin, seg = 12, sides = 7, fat = 0.42, w0 = 0.45, streak = 0.13, tipTone = 0 }) {
  S.sweep(name, { pts, seg, sides, up: out, round: 0.75, caps: false, ao: 0.45, width: (t) => W * (t < fat ? mix(w0, 1, ss(0, fat, t)) : (1 - (t - fat) / (1 - fat)) ** 0.75) + 0.03, thick: (t) => W * T * (t < fat ? mix(0.7, 1, ss(0, fat, t)) : 1 - ((t - fat) / (1 - fat)) ** 1.7) + 0.03,
    paint: ({ t, side: x, top }) => ({ m, s: 0.44 + 0.3 * x * (top < -0.1 ? -1 : 1) + 0.16 * ss(0, 0.4, t) - (top < -0.3 ? 0.06 : 0) + tone + tipTone * ss(0.45, 0.95, t) }), skin });
  if (!streak) return;
  const at = (q) => { const c = spline(pts, q); const tan = unit(sub(spline(pts, Math.min(1, q + 0.02)), spline(pts, Math.max(0, q - 0.02)))); const u = across(typeof out === 'function' ? out(q, tan) : out, tan); return add(c, add(mul(u, W * T * (q < fat ? mix(0.78, 0.96, q / fat) : 0.96 * (1 - ((q - fat) / (1 - fat)) ** 1.5))), mul(cross(tan, u), W * 0.34 * (1 - q * 0.6)))); };
  S.sweep(`${name} streak`, { pts: Array.from({ length: 9 }, (_, i) => at(0.06 + (i / 8) * 0.84)), seg: seg - 2, sides: 4, up: out, caps: false, ao: 0.1, width: (t) => W * streak * 1.6 * Math.sin(Math.PI * (0.06 + 0.9 * t)) + 0.02, thick: 0.12, paint: ({ t }) => ({ m: 'blue', s: 0.8 + 0.14 * Math.sin(Math.PI * t) + tone }), skin });
}

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(20); const jit = (a) => (R() * 2 - 1) * a;
  const b = body(S); legs(S); feet(S); armourUp(S, b); wings(S); head(S); crown(S); mane(S, jit); tail(S, R, jit); feathers(S);
  return S.finish({ aoGain: 0.7, lift: 0.12, cull: 0.004 });
}

const belly = (x, z) => Math.abs(x) - (z > 17.5 ? 2.2 : 2.35 * Math.sqrt(clamp((z - 9.6) / 5.5)));
function body(S) {
  const f = field([-12.5, -5.5, 9], [12.5, 6.5, 28.6], 0.21);
  f.add(ell([4.5, 3.3, 3.7], [0, 0.5, 20.4])); f.add(ell([3.3, 2.8, 3.4], [0, 0.6, 15.6]), 2.0); f.add(ell([3.5, 3.0, 2.4], [0, 0.9, 12.4]), 1.4);
  f.add(cone([0, 0.8, 22.6], [0, -0.4, 26.4], 2.4, 1.9), 1.2); f.add(both(cone([1.0, 1.0, 24.0], [4.6, 0.6, 22.9], 1.4, 1.3)), 1.2); f.add(both(ell([1.6, 0.9, 1.9], [2.2, 3.0, 20.4])), 1.0);
  for (const s of SIDES) {
    const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const k = side(s); const d = unit(sub(w, e));
    f.add(ell([2.0, 2.0, 2.1], a), 0.4); f.add(cone(a, e, 1.65, 1.35), 0.4); f.add(ell([1.45, 1.5, 2.0], lerp3(a, e, 0.45)), 0.5); f.add(ell([1.4, 1.4, 1.4], e), 0.1); f.add(cone(e, add(w, mul(d, 0.6)), 1.35, 1.5), 0.2); void k;
  }
  // the belly scutes step like roof tiles; the neck has rings
  f.warp([-3, -5.5, 9], [3, 0.2, 25], (x, y, z) => { if (belly(x, z) > 0.1) return 0; const q = ((z - 0.55 * Math.abs(x)) / 1.45 + 20) % 1; return 0.2 * (1 - q) + 0.05; });
  f.warp([-3.5, -3, 23.6], [3.5, 4, 27], (x, y, z) => 0.13 * Math.sin(z * 4.4));
  const steel = polish('blue', 0.44);
  S.surface('body', f, { tris: 4300, crease: 0.7, ao: 0.4, error: 0.03, colour: 1, skin: bodyW, paint: (p, n, q) => {
    const b = belly(p[0], p[2]); if (p[1] < 0 && b < 0 && p[2] < 25.4) { const z = ((p[2] - 0.55 * Math.abs(p[0])) / 1.45 + 20) % 1; return { m: 'grey', s: 0.8 - 0.6 * q.cav - 0.3 * ss(0.82, 1, z) - 0.2 * ss(-0.35, 0, b) - 0.1 * ss(0.14, 0.02, Math.abs(p[0])) }; }
    return steel(p, n, q);
  } });
  return f;
}

function legs(S) {
  const f = field([-10.5, -6, 2.2], [10.5, 6, 15], 0.2);
  f.add(ell([3.5, 3.0, 2.2], [0, 0.9, 12.3]));
  for (const s of SIDES) { const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; f.add(cone(h, k, 2.55, 1.75), 0.8); f.add(ell([2.35, 2.5, 2.7], add(lerp3(h, k, 0.32), [side(s) * 0.35, 0, 0])), 0.8); f.add(ell([1.6, 1.6, 1.5], k), 0.05); f.add(cone(add(k, [0, 0.6, -0.9]), a, 1.6, 1.15), 0.05); f.add(ell([1.45, 1.7, 1.9], add(lerp3(k, a, 0.35), [0, 0.7, 0])), 0.4); }
  S.surface('legs', f, { tris: 1700, crease: 0.7, ao: 0.4, skin: legW, paint: (p, n, q) => polish('blue', mix(0.4, 0.62, ss(8.6, 10.6, p[2])))(p, n, q) });
}

function feet(S) {
  const foot = field([-4.2, -6.6, -0.5], [4.2, 4, 5], 0.16);
  foot.add(cone([0, 0, 4.4], [0, 0, 1.7], 1.2, 1.35)); foot.add(ell([1.7, 1.7, 1.15], [0, -0.2, 1.3]), 0.5);
  for (const g of [-34, 0, 34]) { const d = [Math.sin(g * DEG), -Math.cos(g * DEG), 0]; foot.add(cone([d[0] * 0.8, d[1] * 0.8, 1.45], [d[0] * 3.2, d[1] * 3.2, 0.95], 1.0, 0.85), 0.2); }
  foot.add(cone([0, 1.0, 1.3], [0, 2.3, 0.9], 0.9, 0.7), 0.3); foot.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.15); foot.warp([-2, -2, 2.2], [2, 2, 5], (x, y, z) => 0.1 * Math.sin(z * 5));
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = side(s) * 16 * DEG; const pl = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); const skin = (p) => { const f = ss(4.2, 2.8, p[2]); return [[`shin${s}`, 1 - f], [`foot${s}`, f]]; };
    S.surface(`foot ${s}`, foot, { tris: 620, place: pl, crease: 0.6, ao: 0.45, skin, paint: polish('blue', 0.5) });
    const c = (name, P, w) => S.sweep(name, { pts: P.map((p) => pl.p(p)), seg: 5, sides: 6, up: pl.n([0, 0, 1]), caps: false, ao: 0.2, width: (u) => w * (1 - u ** 1.9) + 0.03, paint: ({ t: u, top }) => ({ m: 'white', s: 0.62 + 0.2 * u + 0.25 * Math.max(0, top) }), skin: only(`foot${s}`) });
    [-34, 0, 34].forEach((g, i) => { const d = [Math.sin(g * DEG), -Math.cos(g * DEG)]; c(`toe claw ${s}${i}`, [[d[0] * 3.0, d[1] * 3.0, 1.15], [d[0] * 4.5, d[1] * 4.5, 1.15], [d[0] * 5.7, d[1] * 5.7, 0.1]], 0.72); }); c(`heel claw ${s}`, [[0, 2.2, 1.0], [0, 3.2, 0.9], [0, 3.9, 0.1]], 0.55);
  }
}

function armourUp(S, b) {
  const g = { m: 'gold', s: 0.78 };
  // the breastplate: two plates meeting on a gold keel, hemmed and scrolled in gold
  const br = shell(S, 'breastplate', b, { c: [0, -2.8, 20.6], out: [0, -1, 0.08], rx: 4.75, ry: 3.1, R: (a) => 1 + 0.05 * Math.cos(4 * a) - 0.17 * Math.max(0, Math.sin(a)) ** 8 - 0.06 * Math.max(0, -Math.sin(a)) ** 10, th: 0.5, dome: 0.3, depth: 2.7, tris: 780, h: 0.18, skin: bodyW, paint: polish('dark', 0.6) });
  rim(S, 'breast rim', br, { ...g, w: 0.26, seg: 44, k: 0.93, skin: bodyW });
  decal(S, 'keel', br, { pts: [[0, -5, 22.5], [0, -5, 20.4], [0, -5, 17.9]], w: (t) => 0.34 + 0.16 * Math.sin(Math.PI * t), seg: 8, ...g, skin: bodyW, lift: 0.14 });
  const bk = shell(S, 'back plate', b, { c: [0, 3.6, 20.8], out: [0, 1, 0.06], rx: 4.75, ry: 3.6, R: (a) => 1 + 0.05 * Math.cos(4 * a), th: 0.42, dome: 0.3, depth: 2.7, tris: 520, h: 0.2, skin: bodyW, paint: polish('dark', 0.5) });
  rim(S, 'back rim', bk, { ...g, w: 0.24, seg: 40, k: 0.93, skin: bodyW });
  const web = (name, f, pts, skin, w = 0.13) => decal(S, name, f, { pts, w: (t) => w * (0.7 + 0.3 * Math.sin(Math.PI * t)), seg: Math.max(4, pts.length * 3), m: 'ink', s: 0.4, skin, lift: 0.08 });
  for (const x of [0, 1, -1]) web(`back line ${x}`, bk, [[x * 1.9, 5, 23.6], [x * 1.6, 5, 21.4], [x * 1.7, 5, 19.2]], bodyW, x ? 0.16 : 0.2);
  for (const s of SIDES) {
    const k = side(s); const aw = only(`arm${s}`);
    decal(S, `scroll ${s}`, br, { pts: [[0.7, 18.9], [1.9, 18.8], [3.2, 19.8], [3.35, 21.3], [2.4, 22.2], [1.45, 21.6], [1.6, 20.6], [2.35, 20.5], [2.45, 21.1]].map(([x, z]) => [k * x, -5, z]), w: (t) => 0.24 * (1 - 0.45 * t), seg: 30, ...g, skin: bodyW });
    // pauldrons
    const c = add(J.shoulder[s], [k * 0.35, -0.05, 0.3]); const out = unit([k * 0.9, -0.1, 0.42]);
    const pd = shell(S, `pauldron ${s}`, b, { c, out, rx: 2.85, ry: 2.95, th: 0.75, dome: 0.1, depth: 0.6, tris: 420, h: 0.19, skin: aw, paint: polish('dark', 0.6) });
    // gold round the cap's inner edge and its hem
    for (const [h2, ax, c0] of [['', out, add(c, mul(out, -0.45))], [' low', unit(sub(J.elbow[s], J.shoulder[s])), lerp3(J.shoulder[s], J.elbow[s], 0.36)]]) {
      const o1 = across([0, -1, 0], ax); const o2 = cross(ax, o1); const pts = Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI * 2; let q = add(c0, add(mul(o1, Math.cos(a) * 3), mul(o2, Math.sin(a) * 3))); for (let j = 0; j < 7; j++) { const n = pd.grad(...q); const v = sub(n, mul(ax, dot(n, ax))); q = sub(q, mul(v, clamp(pd.at(...q), -0.8, 0.8))); } return q; });
      S.sweep(`pauldron hem${h2} ${s}`, { pts, seg: 24, sides: 6, up: ax, caps: false, ao: 0.2, width: () => 0.26, thick: 0.4, paint: ({ side: q, top }) => ({ m: 'gold', s: 0.66 + 0.16 * q + 0.14 * top }), skin: aw });
    }
    const y = across([0, 0, 1], out); const x = cross(y, out); const P = (a, z) => add(c, add(add(mul(x, a), mul(y, z)), mul(out, 2.6)));
    [[[-2.2, 0.8], [-0.9, 0.5], [0.0, -0.4], [0.2, -2.0]], [[-0.9, 0.5], [-0.2, 2.0]], [[0.0, -0.4], [1.4, 0.0], [2.2, 0.9]]].forEach((q, i) => web(`pauldron web ${s}${i}`, pd, q.map(([a, z]) => P(a, z)), aw));
    // knees: a white guard with a gold hem, its point standing up and out
    const kn = J.knee[s]; const o = unit([k * 0.55, -1, 0.1]); const th = unit(sub(J.hip[s], kn));
    plate(S, `knee ${s}`, { root: add(kn, add(mul(o, 1.45), mul(th, -2.0))), dir: unit(add(th, mul(o, 0.24))), out: across(o, th), L: 4.4, W: 1.5, T: 0.42, m: 'light', lit: 0.46, grain: 0.02, sides: 8, seg: 6, base: 0.35, waist: 0.4, tip: 1.5, skin: only(`leg${s}`) });
  }
}

/** Distance to a polygon in the plane, negative inside. */
function poly(P, x, y) {
  let d = 1e9; let s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0]; const ey = P[j][1] - P[i][1]; const wx = x - P[i][0]; const wy = y - P[i][1]; const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t)); const a = y >= P[i][1]; const b = y < P[j][1]; const c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * d;
}
/** A second colour with a clean edge: the field's skin where g < 0, lifted a hair, as its own surface. */
function inlay(S, name, f, g, { lift = 0.05, ...o }) {
  const q = field(f.lo, f.hi, f.h); const [nx, ny, nz] = f.n; let i = 0;
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) { const d = f.v[i] - lift; q.v[i] = d > 1 ? d : Math.max(d, g(f.lo[0] + x * f.h, f.lo[1] + y * f.h, f.lo[2] + z * f.h)); }
  S.surface(name, q, { crease: 0.4, ao: 0.35, error: 0.02, ...o });
}

// the blade in its own plane: x across it (+ the leading edge), z down its length from the wrist
const OUT = [[-0.9, -3.0], [1.1, -3.2], [2.0, -2.0], [2.7, 0.2], [3.1, 3.2], [3.1, 6.6], [2.7, 10.0], [1.8, 13.2], [0.3, 16.4], [-1.0, 13.6], [-2.0, 10.2], [-2.6, 6.4], [-2.6, 2.4], [-2.0, -0.8]];
function wings(S) {
  const f = field([-4.2, -1.4, -4], [5.4, 1.4, 17.2], 0.16); const n = 1 / Math.hypot(1, 0.42);
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const d = poly(OUT, x, z); return Math.max((Math.max(d, -1.8) + Math.abs(y) * 2.0) * 0.44, d * n, Math.abs(y) - 0.8); } });
  const lead = (x, y, z) => { const d = poly(OUT, x, z); const w = x > 0.04 * (z - 9) ? mix(0.9, 1.35, ss(2, 13, z)) : 0.4; return Math.max(-d - w, -0.8 - z) * 0.9; };
  for (const s of SIDES) {
    const d = BLADE.dir[s]; const y = mul(across(BLADE.flat[s], d), -1); const x0 = cross(y, d); const up = x0[2] > 0 ? x0 : mul(x0, -1); const pl = placeAt(add(J.wrist[s], mul(d, 1.2)), [up, y, d], 1.04); const skin = only(`hand${s}`);
    S.surface(`blade ${s}`, f, { tris: 520, place: pl, crease: 0.6, ao: 0.25, whole: true, skin, paint: (p, q, { ridge }) => ({ m: 'navy', s: 0.34 + 0.3 * ss(3, -3, p[0]) + 0.2 * (ridge - 0.2) + 0.14 * ss(2, 14, p[2]) }) });
    inlay(S, `edge ${s}`, f, lead, { place: pl, lift: 0.06, tris: 720, ao: 0.15, whole: true, skin, paint: (p, q, { ridge }) => ({ m: 'light', s: (p[0] > 0.2 ? 0.5 : 0.12) + 0.32 * ss(0, 12, p[2]) + 0.25 * (ridge - 0.2) + (q[1] < 0 ? 0.06 : -0.06) }) });
    // the crystal spur standing off the leading edge
    S.sweep(`spur ${s}`, { pts: [[1.9, 0, 2.4], [3.8, 0, 2.0], [6.2, 0, -1.0]].map((p) => pl.p(p)), seg: 4, sides: 4, up: pl.n([0, -1, 0]), caps: false, ao: 0.15, round: 1, width: (t) => 1.9 * (1 - t) + 0.03, thick: (t) => 0.95 * (1 - t) + 0.03, paint: ({ side: q, top, t }) => ({ m: 'light', s: 0.56 + 0.24 * q + 0.14 * top + 0.12 * t }), skin });
  }
}

function head(S) {
  const M = both; const f = field([-4.4, -7.4, -3.6], [4.4, 4.4, 4.4], 0.12);
  f.add(ell([2.35, 2.7, 2.1], [0, 0.8, 0.5])); f.add(cone([0, -1.0, 0.0], [0, -5.0, -1.45], 1.75, 0.72), 0.9); f.add(M(ell([1.2, 1.6, 1.1], [1.45, -0.2, -0.6])), 0.6);
  f.add(M(cone([0.9, -2.6, 0.55], [2.1, -0.6, 1.4], 0.45, 0.5)), 0.35); f.sub(M(ell([0.92, 0.95, 0.52], [1.85, -1.95, 0.08], tiltEye())), 0.12);
  f.sub({ d: (x, y, z) => Math.max((z - (-1.55 + 0.17 * (y + 1.5) + 0.06 * x * x)) * 0.95, y + 0.6), lo: [-4, -7.4, -3.6], hi: [4, -0.4, 0] }, 0.08);
  S.surface('head', f, { place, whole: true, skin: only('head'), tris: 1700, error: 0.03, crease: 0.6, colour: 1, ao: 0.4, paint: (p, n, q) => {
    const T = tiltEye(); const d = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; if (Math.hypot(dot(T[0], d) / 1.12, dot(T[1], d) / 1.2, dot(T[2], d) / 0.58) < 1) return { m: 'ink', s: 0.25 };
    if (n[2] < -0.6 && p[1] < -0.8) return { m: 'mouth', s: 0.4 };
    if (p[1] > -1.2 && p[2] < 0.2 && Math.abs(p[0]) > 1.4) return { m: 'grey', s: 0.66 - 0.7 * q.cav }; return polish('blue', 0.46)(p, n, q);
  } });
  const j = field([-3.2, -6.4, -4.4], [3.2, 2.4, 0], 0.13); j.add(cone([0, 0.2, -1.7], [0, -4.0, -2.45], 1.25, 0.55)); j.add(M(cone([1.5, 0.3, -1.4], [0.4, -3.9, -2.35], 0.7, 0.4)), 0.4);
  j.sub({ d: (x, y, z) => (-1.62 + 0.17 * (y + 1.5) + 0.06 * x * x - z) * 0.95, lo: [-3.2, -6.4, -3.2], hi: [3.2, 2.4, 0.2] }, 0.08);
  S.surface('jaw', j, { place, whole: true, skin: only('jaw'), tris: 420, crease: 0.5, ao: 0.4, paint: (p, n, { cav }) => (n[2] > 0.5 ? { m: 'mouth', s: 0.4 } : { m: 'grey', s: 0.72 - 0.7 * cav }) });
  const t = field([-1.6, -5.6, -3.4], [1.6, -1.5, -0.8], 0.07); t.add(M(cone([0.62, -3.9, -1.75], [0.62, -4.05, -2.6], 0.17, 0.03))); t.add(M(cone([0.95, -2.7, -1.5], [0.96, -2.75, -2.1], 0.14, 0.03)));
  S.surface('teeth', t, { place, whole: true, skin: only('head'), tris: 80, ao: 0, paint: () => ({ m: 'white', s: 1 }) });
  for (const s of SIDES) {
    const e = field([0.4, -3.2, -0.6], [2.8, -0.4, 0.9], 0.07); e.add(ell([0.86, 0.44, 0.42], EYE, tiltEye())); const T = tiltEye();
    S.surface(`eye ${s}`, e, { place: s === 'L' ? place : placeR, skin: only(`eye${s}`), tris: 100, ao: 0, paint: (p) => { const d = sub(p, EYE); const u = dot(T[0], d); const v = dot(T[2], d); return Math.hypot((u + 0.1) / 0.11, v / 0.3) < 1 ? { m: 'ink', s: 0 } : { m: 'eye', s: 0.95 - 0.5 * Math.hypot(u / 0.95, v / 0.48), glow: 0.4 }; } });
  }
  // the fins behind the cheeks, swept back and up; a smaller one below
  const D = (v) => place.n(unit(v));
  for (const m of [1, -1]) { const fin = (name, root, dir, end, L, W, tone) => plate(S, name, { root: place.p([root[0] * m, root[1], root[2]]), dir: D([dir[0] * m, dir[1], dir[2]]), end: D([end[0] * m, end[1], end[2]]), out: D([m, -0.5, 0.35]), L, W, T: 0.34, m: 'light', lit: 0.56, tone, grain: 0.02, sides: 8, seg: 7, base: 0.75, waist: 0.35, tip: 1.3, skin: only('head') });
    fin(`cheek fin ${m}`, [1.7, 0.0, 0.2], [0.75, 0.8, 0.42], [0.55, 0.75, 0.85], 6.6, 1.15, 0); fin(`cheek fin b ${m}`, [1.6, 0.0, -0.8], [0.85, 0.75, -0.1], [0.75, 0.9, 0.2], 4.2, 0.85, -0.1); }
}

function crown(S) {
  // the gold mask: a V of plate from the brows down to a beak over the nose, and the three blades of the crest
  const g = field([-4.2, -8, -3.2], [4.2, 1.5, 4.4], 0.13);
  g.add(cone([0, -5.7, -1.55], [0, -3.2, 0.85], 0.42, 0.85)); g.add(cone([0, -3.2, 0.85], [0, -1.4, 2.1], 0.85, 0.95), 0.3); g.add(both(cone([0, -4.9, -0.75], [1.7, -2.55, 0.85], 0.42, 0.4)), 0.25); g.add(both(cone([1.7, -2.55, 0.85], [2.75, -0.2, 1.75], 0.4, 0.3)), 0.2); g.add(cone([0, -5.7, -1.55], [0, -6.5, -2.55], 0.42, 0.08), 0.2); g.add(both(cone([0.5, -5.3, -1.15], [1.7, -2.9, -0.75], 0.24, 0.12)), 0.12);
  const gold = (p, n, { cav, ridge }) => ({ m: 'gold', s: 0.62 - 0.7 * cav + 0.5 * (ridge - 0.3) + 0.2 * n[2] + 0.12 * ss(0.5, 0.9, -n[1]) });
  S.surface('mask', g, { place, skin: only('head'), tris: 800, crease: 0.5, ao: 0.3, paint: gold });
  // three blades: the middle one a spearhead, the outer two barbed on the inside
  const bl = (name, pts, w, thick) => S.sweep(name, { pts: pts.map((p) => place.p(p)), seg: 16, sides: 7, up: place.n([0.0, -1, 0.35]), round: 0.35, caps: false, ao: 0.2, width: w, thick, paint: ({ side: x, top, t }) => ({ m: 'gold', s: 0.56 + 0.2 * x + 0.16 * Math.max(0, top) + 0.14 * t }), skin: only('head') });
  bl('crest', [[0, -2.9, 0.9], [0, -2.5, 3.6], [0, -1.6, 6.8], [0, -0.2, 10.6]], (t) => (t < 0.3 ? 0.74 : t < 0.5 ? mix(0.74, 1.35, ss(0.3, 0.5, t)) : 1.35 * (1 - ((t - 0.5) / 0.5) ** 1.3)) + 0.03, (t) => 0.55 * (1 - 0.85 * t) + 0.03);
  for (const m of [1, -1]) {
    bl(`crest ${m}`, [[1.0 * m, -3.0, 0.8], [2.5 * m, -2.0, 2.6], [3.5 * m, -1.1, 5.2], [3.6 * m, -0.1, 8.8]], (t) => (t < 0.55 ? mix(0.62, 0.55, t) : t < 0.68 ? mix(0.55, 0.92, ss(0.55, 0.68, t)) : 0.92 * (1 - ((t - 0.68) / 0.32) ** 1.3)) + 0.03, (t) => 0.5 * (1 - 0.85 * t) + 0.03);
    bl(`crest barb ${m}`, [[3.1 * m, -1.45, 4.3], [2.35 * m, -1.35, 5.1], [2.1 * m, -1.0, 6.5]], (t) => 0.46 * (1 - t ** 1.5) + 0.03, 0.28);
  }
  gem(S, 'brow gem', { at: place.p([0, -3.95, 1.05]), out: place.n([0, -1, 0.45]), up: place.n([0, 0, 1]), w: 0.55, h: 0.95, t: 0.5, m: 'light', glow: 0.2, skin: only('head') });
}

function mane(S, jit) {
  // it leaves the crown behind the crest, throws itself up and falls to its left and down its back, each ribbon hooked at the end
  const M = [
    [[-0.7, -0.4], [1.4, 0.8, 37.2], [9.4, 3.2, 38.0], [15.0, 4.4, 33.4], [1.9, 0, 0.9], 2.15], [[0.0, 0.0], [2.4, 1.8, 36.2], [9.2, 4.0, 36.0], [13.6, 5.2, 30.6], [1.8, 0, 0.2], 2.3], [[0.6, 0.6], [2.8, 2.8, 34.6], [8.2, 5.0, 33.0], [11.4, 6.2, 26.8], [1.9, 0.2, -0.7], 2.2],
    [[0.9, 1.4], [2.6, 3.8, 33.0], [6.0, 6.0, 30.4], [8.2, 7.2, 24.6], [1.6, 0.3, -1.1], 2.0], [[0.4, 1.9], [1.6, 4.4, 32.2], [3.2, 6.6, 28.6], [4.2, 7.6, 22.8], [1.3, 0.5, -1.3], 1.9], [[-0.5, 1.9], [-0.4, 4.4, 32.0], [0.2, 6.4, 27.8], [0.4, 7.4, 22.6], [0.9, 0.7, -1.2], 1.75],
    [[-1.2, 0.8], [-0.4, 2.6, 34.8], [4.0, 5.0, 34.0], [8.4, 6.6, 29.4], [1.5, 0.2, -0.3], 1.9], [[-1.5, 1.5], [-1.7, 3.8, 31.6], [-1.9, 5.6, 27.6], [-1.6, 6.6, 23.2], [0.5, 0.8, -1.0], 1.5],
  ];
  M.forEach(([[x, y], a, b, c, h, W], i) => {
    const r = place.p([x, y - 0.6, 1.5]);
    ribbon(S, `mane ${i}`, { pts: [r, lerp3(r, a, 0.62), a, lerp3(a, b, 0.55), b, lerp3(add(b, [1.2, 0.2, 0]), c, 0.6), c, add(c, h)], out: (t) => [-0.05 + 0.3 * t, mix(-0.8, -0.5, t), mix(0.35, 0.8, t)], W, T: 0.4, tone: jit(0.05) - 0.02 * i, seg: 16, sides: 8, w0: 0.5, fat: 0.45, streak: i < 5 ? 0.12 : 0.09, skin: (p, { t }) => maneW(t) });
  });
  // the scalp under them, and the strands brushed up between the blades of the crest
  for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.7; const r = place.p([x, 1.7, 2.0 - 0.1 * x * x]); ribbon(S, `scalp ${i}`, { pts: [r, add(r, [x * 0.3 + 0.4, 1.7, 0.4]), add(r, [x * 0.5 + 0.9, 3.4, -1.6]), add(r, [x * 0.6 + 1.4, 4.0, -4.6])], out: [0, 0.5, 1], W: 1.05, T: 0.45, tone: -0.08, seg: 7, sides: 6, streak: 0, skin: (p, { t }) => maneW(t * 0.4) }); }
  for (const x of [-1.5, -0.5, 0.6, 1.6]) { const r = place.p([x, -1.4, 1.7]); ribbon(S, `fringe ${x}`, { pts: [r, add(r, [x * 0.3, 0.2, 2.6]), add(r, [x * 0.3 + 0.6, 1.5, 5.2]), add(r, [x * 0.2 + 2.4, 3.4, 6.6])], out: [0, -1, 0.5], W: 1.05, T: 0.5, tone: 0.02, seg: 8, sides: 6, streak: 0.12, skin: (p, { t }) => maneW(t * 0.5) }); }
}

function tail(S, R, jit) {
  const at = (u) => spline(TAIL, u); const skin = (p, u) => tailW(u);
  stream(S, 'tail', {
    path: TAIL, radii: [1.5, 2.3, 2.9, 3.0, 2.4, 1.6, 0.6], rows: 8, per: 9, R, W: 1.65, flow: 0.42, from: 0.02, to: 0.62, n: 2, skin, y: [0, 1, 0.2], core: () => ({ m: 'blue', s: 0.22 }),
    style: (u, c, a) => ({ m: 'blue', base: 0.24 + 0.1 * u, tipS: 0.56 + 0.22 * u + 0.12 * Math.sin(a * 2 + u * 9), flank: 0.24, lift: 0.5 + 0.5 * u, spread: 0.7, swirl: 0.25 }),
  });
  // its end breaks up in broad ribbons that fan out and curl over, light at the tips
  [
    [0.5, [13.5, 8.2, 17.0], [16.5, 7.8, 22.4], [20.5, 7.4, 23.6], [1.7, 0, -1.4], 2.2], [0.56, [12.6, 8.0, 18.0], [13.6, 7.6, 23.0], [16.8, 7.2, 26.4], [1.9, 0, 0.1], 2.1], [0.5, [11.2, 8.2, 16.4], [10.8, 8.0, 21.0], [12.2, 7.6, 25.4], [1.0, 0, 1.7], 1.8],
    [0.42, [15.2, 9.0, 13.2], [18.4, 8.8, 16.2], [21.0, 8.4, 19.6], [1.5, 0, 0.5], 1.95], [0.34, [14.2, 9.8, 9.8], [17.6, 9.4, 11.4], [20.2, 9.0, 14.6], [1.3, 0, 0.8], 1.6], [0.45, [9.4, 8.4, 14.0], [8.6, 8.0, 18.0], [8.9, 7.6, 21.6], [-0.7, 0, 1.6], 1.45],
    [0.52, [14.0, 6.6, 16.6], [16.2, 6.0, 20.0], [19.2, 5.8, 20.2], [1.4, 0, -0.9], 1.75], [0.52, [13.4, 10.4, 16.8], [14.8, 10.2, 21.2], [18.0, 9.8, 23.4], [1.6, 0.2, -0.4], 2.0], [0.4, [11.6, 10.6, 14.6], [11.4, 10.6, 18.8], [13.0, 10.2, 22.4], [0.9, 0.2, 1.2], 1.7],
  ].forEach(([u, p1, p2, p3, h, W], i) => ribbon(S, `tongue ${i}`, {
    pts: [at(u), lerp3(at(u), p1, 0.55), p1, p2, p3, add(p3, h)], out: (q) => [0.1 - 0.3 * q, -0.95, 0.25 + 0.4 * q], W, T: 0.42, seg: 13, w0: 0.6, fat: 0.45, tone: jit(0.05), tipTone: 0.24, streak: i < 5 ? 0.12 : 0, skin: (p, { t: q }) => tailW(Math.min(0.97, u + 0.42 * q)),
  }));
}

function feathers(S) {
  // dark feathers hanging off the hips and under the tail
  for (const s of SIDES) { const k = side(s); [[2.7, 2.6, 12.6, 5.2, 4.6, 8.8, 7.6, 5.4, 5.0, 1.35, 0], [1.7, 3.4, 12.0, 3.4, 5.8, 8.0, 4.8, 6.6, 3.8, 1.4, -0.08], [3.3, 1.6, 12.6, 6.0, 3.2, 9.8, 9.0, 3.8, 6.9, 1.05, 0.06]].forEach(([x, y, z, x1, y1, z1, x2, y2, z2, W, tone], i) => ribbon(S, `feather ${s}${i}`, { pts: [[k * x, y, z], [k * x1, y1, z1], [k * x2, y2, z2], [k * (x2 + 1.5), y2 + 0.4, z2 - 0.7]], out: [k * 0.6, 0.75, 0.3], W, T: 0.3, m: 'dark', tone, seg: 8, w0: 0.6, streak: 0, skin: (p, { t }) => { const w = ss(0.02, 0.4, t); return [['body', 1 - w], [`coat${s}`, w]]; } })); }
  for (const [i, x] of [-1.3, 0, 1.3].entries()) lockOf(S, `rump ${i}`, { pts: [[x, 3.0, 11.4], [x * 1.3, 4.8, 9.2], [x * 1.6, 5.8, 6.4]], out: [0, 0.8, 0.5], W: 1.1, m: 'dark', base: 0.3, tipS: 0.7, seg: 5, skin: only('body') }, rng(5 + i), 2);
}

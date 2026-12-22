// Fennorange (first stage of Berkest and Clementar): a fennec kit in a fez, hugging an orange as big as its belly. Sculpted, not a scad.
//
// From the sprite: a sandy pup with a round head, a cream mask under the eyes and over the cheeks, tufted cheeks, a tiny black nose, a
// lopsided smirk, big sure-of-itself red-brown eyes and two pale flicks for brows; enormous ears, orange behind and at the tips, which
// curl inwards, orange inside with a green band along the inner side; a crimson fez with a green star and a black tassel; a green and red
// checked scarf, one end flying off to its left; an orange belly; stubby paws with dark toes; a brush of a tail standing up on its left,
// dipped in orange; and the orange itself, a green star on it, a stalk and a leaf, held to its right side.
// The stance is the game's: facing -Y on both feet, the right arm under the orange and the left hand laid on it.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, leaf, onto, pushMesh, sideOf, skinBy, snap, vein } from './lib/kit.mjs';

const RAMPS = {
  fur: [[0, '#5c2c0e'], [0.25, '#a4602a'], [0.48, '#c67e36'], [0.7, '#e09c4a'], [0.88, '#f2b464'], [1, '#ffd694']],
  cream: [[0, '#a87040'], [0.4, '#f0bc84'], [0.75, '#ffdeb0'], [1, '#fff4e0']],
  orange: [[0, '#7c2404'], [0.3, '#cc4c06'], [0.58, '#fa7c10'], [0.82, '#ff9c34'], [1, '#ffd08a']],
  green: [[0, '#0c2c12'], [0.4, '#22662c'], [0.75, '#4c9a3a'], [1, '#9ccc60']],
  leaf: [[0, '#12340e'], [0.4, '#33701e'], [0.75, '#66a432'], [1, '#b4d868']],
  olive: [[0, '#3c4410'], [0.5, '#7c8c30'], [1, '#b4bc58']],
  fez: [[0, '#38040c'], [0.35, '#740c1c'], [0.65, '#a81c2c'], [1, '#dc5050']],
  red: [[0, '#4c0c10'], [0.5, '#a42c2c'], [1, '#dc6450']],
  ink: [[0, '#0c0504'], [0.6, '#26120e'], [1, '#6a4a40']],
  eye: [[0, '#1c0406'], [0.35, '#6c1418'], [0.7, '#b83c34'], [1, '#f0906c']],
  white: [[0, '#b08c8c'], [0.5, '#f0dcd4'], [1, '#ffffff']],
  mouth: [[0, '#38080c'], [0.5, '#98303a'], [1, '#f08a80']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const LR = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const ORANGE = [-3.5, -6.3, 12.4]; const OR = 4.35;
export const TAIL = [[0.6, 3.4, 6.8], [4.4, 6.2, 5.2], [9.2, 6.8, 6.4], [12.4, 6.0, 10.6], [12.6, 5.2, 15.4], [12.2, 4.8, 18.6], [13.2, 4.6, 21.0], [16.0, 4.4, 22.4]];
export const TAIL_JOINTS = 4; const TAIL_R = [1.3, 2.5, 3.6, 4.0, 3.6, 2.7, 1.5, 0.08];
const tailAt = (u) => spline(TAIL, u);
export const J = {
  body: [0, 0.3, 6.6], chest: [0, 0.2, 11.4], head: [0, -0.4, 16.8],
  hip: LR([2.9, 0.2, 7.0]), knee: LR([4.3, -1.3, 4.6]), ankle: LR([4.3, 0.5, 2.1]),
  shoulder: LR([3.4, -0.5, 14.8]), elbow: { L: [6.2, -3.6, 11.8], R: [-7.7, -2.0, 10.4] }, wrist: { L: [1.7, -7.5, 12.2], R: [-7.5, -6.6, 9.3] },
  orange: ORANGE, scarf: [[3.4, -2.2, 16.4], [6.6, -2.2, 16.2]], scarfC: [-0.6, 4.0, 15.6], fez: [0, -0.3, 26.2], tassel: [3.35, -1.1, 32.5],
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92)),
};
export const HC = [0, -0.8, 22.0];
// the head is made first: the face and the fur lie on its skin
const HEAD = field([-10.6, -10, 14.6], [10.6, 7, 28.8], 0.18);
HEAD.add(ell([7.3, 6.1, 5.7], HC)); HEAD.add(ell([6.9, 5.2, 3.7], [0, -1.2, 20.0]), 1.6); HEAD.add(both(ell([1.9, 2.6, 1.9], [5.6, -1.0, 20.2])), 1.4);
HEAD.add(cone([0, -5.2, 20.5], [0, -7.5, 20.3], 2.2, 1.2), 1.5); HEAD.add(both(ell([1.0, 0.9, 0.9], [0.75, -7.1, 19.6])), 0.6);
HEAD.add(cone([0, -4.2, 24.4], [0, -7.2, 21.2], 1.3, 0.8), 1.2);
for (const [a, b, r] of [[[6.0, -0.6, 21.4], [9.7, 0.3, 22.4], 1.7], [[6.0, -0.8, 19.8], [9.6, 0, 19.6], 1.6], [[5.2, -0.9, 18.6], [7.8, -0.3, 17.0], 1.4]]) HEAD.add(both(cone(a, b, r, 0.12)), 0.5);   // tufted cheeks
const face = (x, z, k = 0) => onto(HEAD, [x, -9.8, z], [0, 1, 0], k);
const EYE = [3.5, 22.1]; const ER = [2.0, 2.25];
export const EYES = Object.fromEntries(SIDES.map((s) => { const p = face(sideOf(s) * EYE[0], EYE[1], -0.12); const g = HEAD.grad(...p, 1.4); const y = mul(unit([g[0] * 0.8, g[1], g[2] * 0.3]), -1); const z = across([0, 0, 1], y); return [s, { at: p, axes: [cross(y, z), y, z], yaw: Math.atan2(-y[0], y[1]) / DEG, pitch: Math.asin(z[1]) / DEG }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at }; J.mouth = [0, -7.4, 18.8];
const EAR = { root: [4.3, 0.6, 25.4], mid: [9.8, 0.9, 32.2] }; J.ear = LR(EAR.root); J.earTip = LR([11.8, 0.6, 35.4]);

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([4.8, 4.2, 4.4], [0, 0.3, 8.2])], ['chest', ell([3.7, 3.3, 3.6], [0, 0, 13.4])],
  ...SIDES.flatMap((s) => [[`arm${s}`, cone(J.shoulder[s], J.elbow[s], 1.3, 1.2)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.2, 1.1)], [`leg${s}`, cone(J.hip[s], J.knee[s], 2.1, 1.7)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 1.6, 1.3)], [`foot${s}`, cone(add(J.ankle[s], [0, 0, -0.6]), add(J.ankle[s], [0, -2.6, -1]), 1.3, 1.2)]]),
];
const near = skinBy(BONES, 1.3); const only = (re) => (p) => { const w = near(p).filter(([j]) => re.test(j)); return w.length ? w : [['body', 1]]; };
const one = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  body(S); for (const s of SIDES) { leg(S, s); arm(S, s); ear(S, s); } head(S); features(S); fez(S); scarf(S); orange(S); tail(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

function body(S) {
  const f = field([-6.6, -5.6, 2.6], [6.6, 5.8, 18.6], 0.2);
  f.add(ell([4.7, 4.2, 4.5], [0, 0.3, 8.0])); f.add(ell([3.7, 3.3, 3.8], [0, 0, 12.8]), 2.2); f.add(cone([0, -0.1, 14.6], [0, -0.5, 17.8], 2.7, 2.6), 1.2);
  for (const s of SIDES) f.add(cone(J.hip[s], lerp3(J.hip[s], J.knee[s], 0.75), 2.3, 1.95), 1.2);
  const belly = (x, z) => Math.hypot(x / 3.5, (z - 8.6) / 4.6);
  S.surface('body', f, { tris: 1900, crease: 1.1, ao: 0.4, whole: true, skin: only(/^(body|chest|leg)/), paint: (p, n, { cav }) => (p[1] < -0.8 && belly(p[0], p[2]) < 0.92 ? { m: 'orange', s: 0.6 } : { m: 'fur', s: 0.72 - 0.4 * cav + 0.14 * n[2] - 0.12 * ss(0.2, 1, n[1]) + 0.03 * Math.sin(p[2] * 4 + p[0] * 5) }) });
  // the orange belly is a skin of its own, so its edge stays a clean line
  const g = field(f.lo, f.hi, f.h); for (let i = 0; i < g.v.length; i++) g.v[i] = f.v[i] - 0.17;
  g.and({ d: (x, y, z) => Math.max((belly(x, z) - 1 - 0.03 * Math.sin(Math.atan2(x, z - 8.6) * 9)) * 3.2, y + 0.5) }, 0.12);
  S.surface('belly', g, { tris: 460, crease: 1, ao: 0.35, skin: only(/^(body|chest|leg)/), paint: (p, n, { cav }) => ({ m: 'orange', s: 0.62 + 0.2 * n[2] - 0.12 * ss(0.6, 1, belly(p[0], p[2])) - 0.3 * cav }) });
}

function leg(S, s) {
  const k = sideOf(s); const [kn, a] = [J.knee[s], J.ankle[s]]; const t = k * 20 * DEG; const dir = [Math.sin(t), -Math.cos(t), 0]; const sd = [Math.cos(t), Math.sin(t), 0];
  const f = field([Math.min(k * 0.8, k * 8.6), -6, -0.5], [Math.max(k * 0.8, k * 8.6), 3.4, 7.2], 0.16);
  f.add(cone(add(kn, [0, 0.2, 0.6]), a, 1.75, 1.35)); f.add(ell([1.5, 2.3, 1.15], add([a[0], a[1], 1.1], mul(dir, 1.3)), [sd, mul(dir, -1), [0, 0, 1]]), 0.8);
  const toe = (i) => add(add([a[0], a[1], 0.86], mul(dir, 3.0 - Math.abs(i) * 0.35)), mul(sd, i * 0.95)); for (const i of [-1, 0, 1]) f.add(ell([0.66, 1.0, 0.8], toe(i), [sd, mul(dir, -1), [0, 0, 1]]), 0.12);
  f.sub(rbox([12, 9, 3], [0, 0, -3], 0.05), 0.15);
  S.surface(`foot ${s}`, f, { tris: 620, crease: 0.7, ao: 0.28, skin: only(new RegExp(`^(leg|shin|foot)${s}`)), paint: (p, n, { cav }) => ({ m: 'fur', s: 0.74 + 0.12 * n[2] - 0.65 * cav }) });
}

function arm(S, s) {
  const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const y = unit(sub(w, e)); const to = unit(sub(ORANGE, w)); const z = mul(across(to, y), -1); const x = cross(y, z);
  const f = field([0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 3.4), [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 3.4), 0.16);
  f.add(cone(a, e, 1.5, 1.3)); f.add(cone(e, w, 1.3, 1.15), 0.5); const at = (q) => add(w, add(add(mul(x, q[0]), mul(y, q[1])), mul(z, q[2])));
  f.add(ell([1.45, 1.4, 1.1], at([0, 0.9, 0]), [x, y, z]), 0.5); for (const i of [-1, 0, 1]) f.add(ell([0.6, 0.95, 0.62], at([i * 0.82, 2.0 - Math.abs(i) * 0.3, -0.3]), [x, y, z]), 0.12);
  const up = dot(x, [0, 0, 1]) > 0 ? 1 : -1; f.add(ell([0.55, 0.85, 0.6], at([up * 1.35, 0.7, -0.5]), [x, y, z]), 0.2);
  S.surface(`arm ${s}`, f, { tris: 820, crease: 0.8, ao: 0.4, whole: true, skin: (p) => { const h = ss(-0.8, 0.7, dot(sub(p, w), y)); const sh = ss(1.6, -0.4, dot(sub(p, a), unit(sub(e, a)))) * 0.5; const v = near(p).filter(([j]) => j === `arm${s}` || j === `fore${s}`); const t = v.reduce((q, r) => q + r[1], 0) || 1; return h > 0.02 ? [[`fore${s}`, 1 - h], [`hand${s}`, h]] : [['chest', sh], ...(v.length ? v : [[`arm${s}`, 1]]).map(([j, q]) => [j, (q / t) * (1 - sh)])]; }, paint: (p, n, { cav }) => ({ m: 'fur', s: 0.76 + 0.14 * n[2] - 0.8 * cav - 0.08 * ss(0.2, 1, n[1]) }) });
}

/** Where the cream mask ends, by how far off the middle. */
const maskTop = (x) => spline1([20.9, 21.5, 21.0, 20.9, 22.2, 23.4], clamp(Math.abs(x) / 7.6)) + 0.12 * Math.sin(Math.abs(x) * 6);
function head(S) {
  S.surface('head', HEAD, { tris: 2700, crease: 1.0, ao: 0.35, error: 0.03, colour: 1.4, whole: true, skin: one('head'), paint: (p, n, { cav }) => ({ m: 'fur', s: 0.8 - 0.5 * cav + 0.1 * n[2] - 0.14 * ss(0.1, 1, n[1]) }) });
  const g = field(HEAD.lo, HEAD.hi, HEAD.h); for (let i = 0; i < g.v.length; i++) g.v[i] = HEAD.v[i] - 0.15;
  g.and({ d: (x, y, z) => Math.max((z - maskTop(x)) * 0.8, y - 0.8 - 0.3 * Math.sin(z * 3)) }, 0.1);
  S.surface('mask', g, { tris: 1300, crease: 0.9, ao: 0.32, error: 0.02, whole: true, skin: one('head'), paint: (p, n, { cav }) => ({ m: 'cream', s: 0.76 - 0.5 * cav + 0.1 * n[2] + 0.1 * ss(-5.6, -7.4, p[1]) }) });
}

function features(S) {
  const look = !!process.env.LOOK;
  const line = (name, joint, pts, w, m = 'ink', t0 = 0.4) => S.sweep(name, { pts, seg: 12, sides: 6, up: [0, -1, 0], width: (t) => w * (t0 + (1 - t0) * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s: m === 'ink' ? 0.3 : 0.95 }), skin: one(joint) });
  for (const s of SIDES) {
    const E = EYES[s]; const pl = placeAt(E.at, E.axes); const k = sideOf(s); const lid = (x) => 1.5 + 0.16 * x;
    const e = field([-2.2, -1, -2.4], [2.2, 1, 2.4], 0.09); e.add(ell([ER[0], 0.6, ER[1]], [0, 0, 0])); e.and({ d: (x, y, z) => (z - lid(x * k) - 0.25) * 0.95 }, 0.2);
    S.surface(`eye ${s}`, e, {
      tris: 700, place: pl, ao: 0, occludes: false, colour: 3, error: 0.012, skin: one(`eye${s}`),
      paint: (p) => {
        const x = p[0] * k; const z = p[2]; const r = Math.hypot(x / ER[0], z / ER[1]); if (r > 0.94 || z > lid(x) - 0.14) return { m: 'ink', s: 0.15 };
        const ix = x + 0.3; const i = Math.hypot(ix / 1.24, (z + 0.1) / 1.75);
        if (Math.hypot((p[0] + 0.36 + 0.3 * k) / 0.44, (z - 0.55) / 0.48) < 1) return { m: 'white', s: 1, glow: 0.3 };
        if (i < 1) return { m: 'eye', s: i > 0.88 ? 0.05 : Math.hypot(ix / 0.56, (z + 0.05) / 0.86) < 1 ? 0.02 : 0.4 + 0.5 * ss(0.2, -1.5, z), glow: 0.08 };
        return { m: 'white', s: 0.96 - 0.35 * ss(0.3, 1.2, z) };
      },
    });
    const at = (x, z) => pl.p([x, -0.56 + 0.11 * x * x, z]);
    if (!look) { line(`shut ${s}`, `shut${s}`, [[-1.6, 0.1], [-0.9, -0.55], [0, -0.8], [0.9, -0.55], [1.6, 0.1]].map(([x, z]) => at(x, z)), 0.26); line(`happy ${s}`, `happy${s}`, [[-1.6, -0.7], [-0.9, 0.4], [0, 0.85], [0.9, 0.4], [1.6, -0.7]].map(([x, z]) => at(x, z)), 0.3); }
    line(`brow ${s}`, 'head', [[2.2, 25.0], [3.3, 25.7], [4.7, 25.7]].map(([x, z]) => face(x * k, z, 0.06)), 0.42, 'cream', 0.3);
  }
  const n = field([-1.4, -9.8, 19.6], [1.4, -6.8, 22], 0.09); n.add(ell([0.86, 0.55, 0.52], [0, -8.55, 20.85])); n.add(ell([0.42, 0.45, 0.4], [0, -8.5, 20.4]), 0.35);
  S.surface('nose', n, { tris: 220, ao: 0, skin: one('head'), paint: (p) => ({ m: 'ink', s: Math.hypot(p[0] + 0.25, (p[2] - 21.1) * 1.8) < 0.24 ? 1 : 0.35 }) });
  // the smirk climbs higher on its left
  line('smile', 'smile', [[-1.9, 19.35], [-1.2, 18.85], [-0.5, 18.95], [0, 19.5], [0.6, 18.9], [1.7, 18.8], [2.7, 19.5], [3.0, 20.0]].map(([x, z]) => face(x, z, 0.2)), 0.2);
  const o = field([-1.7, -8.4, 16.4], [1.9, -5.4, 20], 0.1); const c = face(0.1, 18.3); o.add(ell([1.15, 0.5, 1.1], add(c, [0, 0.12, 0]))); o.sub(rbox([3, 2, 1], [0, -7, 20.0], 0.1), 0.15);
  if (!look) S.surface('mouth', o, { tris: 260, ao: 0, occludes: false, colour: 2, skin: one('mouth'), paint: (p) => { const x = p[0] - c[0]; const z = p[2] - c[2]; return Math.hypot(x / 0.98, z / 0.92) > 1 || z > 0.55 ? { m: 'ink', s: 0.2 } : Math.hypot(x / 0.7, (z + 0.7) / 0.5) < 1 ? { m: 'mouth', s: 0.95 } : { m: 'mouth', s: 0.3 }; } });
}

/** An ear: a deep cup on a stem, its tip curling back over the head. Orange behind, a green band down the inner side of the cup. */
function ear(S, s) {
  const k = sideOf(s); const X = (p) => [p[0] * k, p[1], p[2]]; const r = EAR.root; const D = unit([0.6, 0.05, 0.8]); const B = [across([0.28, -1, 0], D)]; B.unshift(cross(B[0], D)); if (B[0][0] < 0) B[0] = mul(B[0], -1);   // B0 outwards across, B1 the open side
  const at = (t, x = 0, y = 0) => add(add(add(r, mul(D, t)), mul(B[0], x)), mul(B[1], y));
  const f = field([1.6, -4, 22.6], [18.4, 4.6, 41.4], 0.21); const flat = (q) => ({ lo: q.lo, hi: q.hi, d: (x, y, z) => q.d(x, 0.7 + (y - 0.7) * 1.9, z) / 1.35 }); const bas = [B[0], B[1], D];
  f.add(cone(at(-0.6), at(2.6), 1.7, 2.4)); f.add(ell([4.5, 1.7, 6.2], at(5.9, 0.4), bas), 1.4);
  const curl = [at(7.6, 0.9), [12.6, 0.9, 34.6], [13.6, 0.8, 37.6], [12.6, 0.6, 39.6], [10.4, 0.4, 40.0]]; for (let i = 0; i < 4; i++) f.add(flat(cone(curl[i], curl[i + 1], [3.3, 2.3, 1.45, 0.85][i], [2.3, 1.45, 0.85, 0.1][i])), i ? 0.4 : 1.6);
  f.sub(ell([3.5, 1.4, 5.6], at(5.9, 0.4, 1.5), bas), 0.3); f.sub(cone(at(8, 0.8, 1.5), at(11.6, 1.0, 1.1), 1.5, 0.5), 0.5);
  S.surface(`ear ${s}`, f, {
    tris: 1500, place: k > 0 ? null : placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]), crease: 1.0, ao: 0.4, colour: 1.8, error: 0.025, whole: true,
    skin: (p) => { const q = sub(X(p), r); const a = ss(-0.2, 3.0, dot(q, D)); const b = ss(6.8, 12.2, dot(q, D)); return [['head', 1 - a], [`ear${s}a`, a * (1 - b)], [`ear${s}b`, a * b]]; },
    paint: (p, n, { cav, ridge }) => {
      const q = sub(p, r); const t = dot(q, D); const x = dot(q, B[0]) - 0.4; const open = dot(n, B[1]); const w = 3.7 * Math.sqrt(Math.max(0.02, 1 - ((t - 5.9) / 6.3) ** 2));
      if (dot(q, B[1]) > -0.4 && open > 0.05 && t > 0.6 && t < 12 && Math.abs(x) < w * 0.93) { if (x < -w * 0.42) return { m: 'olive', s: 0.5 + 0.25 * ss(-0.95, -0.45, x / w) - 0.3 * cav }; return { m: 'orange', s: 0.56 - 0.5 * cav + 0.16 * Math.sin(x * 2.6 + t * 0.7) + 0.12 * ss(0, 0.8, x / w) }; }
      if (t > 10.2 + 0.4 * Math.sin(x * 4)) return { m: 'orange', s: 0.68 + 0.16 * n[2] - 0.3 * cav };
      if (open < -0.12 && t > 1.0) return { m: 'orange', s: 0.6 + 0.16 * n[2] - 0.2 * ss(4, 1, t) };
      return { m: 'fur', s: 0.78 + 0.1 * n[2] - 0.4 * cav + 0.12 * (ridge - 0.2) };
    },
  });
}

/** The fez: a soft-shouldered crimson drum, a green star outlined on it, a black cord from the button to a tassel on its left. */
function fez(S) {
  const up = unit([0.02, 0.1, 1]); const c = [0, -0.3, 26.2]; const Ht = 7.2; const X = across([1, 0, 0], up); const Y = cross(up, X); const sk = one('fez');
  const R = (t) => spline1([3.75, 3.7, 3.55, 3.4, 3.3, 3.15, 2.3, 0.3], t);
  S.sweep('fez', { pts: [c, add(c, mul(up, Ht * 0.5)), add(c, mul(up, Ht * 0.9)), add(c, mul(up, Ht + 0.15))], seg: 16, sides: 24, up: Y, width: R, ao: 0.4, caps: true, whole: true, paint: ({ t, a }) => ({ m: 'fez', s: 0.52 + 0.1 * Math.sin(a * 2 + 0.6) + 0.22 * ss(0.8, 1, t) - 0.18 * ss(0.12, 0, t) }), skin: sk });
  const on = (a, h, k = 0.05) => { const t = h; const n = add(mul(X, Math.sin(a)), mul(Y, -Math.cos(a))); return { p: add(add(c, mul(up, h * Ht)), mul(n, R(t) + k)), n }; };
  const st = (a0, h0, r, nm) => { for (let i = 0; i < 5; i++) { const pt = (j) => { const a = (j * 4 * Math.PI) / 5; return [a0 + (Math.sin(a) * r) / 3.5, h0 + (Math.cos(a) * r) / Ht]; }; const [p, q] = [pt(i), pt(i + 1)]; vein(S, `${nm}.${i}`, [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], q].map(([a, h]) => on(a, h)), { m: 'green', w: 0.24, glow: 0, skin: sk, seg: 4, flat: 0.1, tone: -0.12 }); } };
  st(-0.36, 0.44, 1.5, 'star');
  // cord and tassel
  const cord = [add(c, mul(up, Ht + 0.2)), add(on(1.0, 0.99, -1.4).p, mul(up, 0.45)), on(1.15, 0.9, 0.35).p, on(1.2, 0.72, 0.4).p];
  S.sweep('cord', { pts: cord, seg: 9, sides: 6, up: Y, width: () => 0.3, ao: 0.3, paint: () => ({ m: 'ink', s: 0.5 }), skin: (p, { t }) => { const w = ss(0.55, 0.8, t); return [['fez', 1 - w], ['tassel', w]]; } });
  S.sweep('tassel', { pts: [on(1.2, 0.76, 0.4).p, on(1.21, 0.6, 0.6).p, on(1.22, 0.36, 0.62).p], seg: 6, sides: 9, up: Y, width: (t) => spline1([0.5, 0.42, 0.72, 0.8], t), bump: (t, a) => 0.12 * Math.sin(a * 4.5) * ss(0.2, 0.5, t), ao: 0.3, paint: ({ a }) => ({ m: 'ink', s: 0.42 + 0.2 * Math.sin(a * 4.5) }), skin: one('tassel') });
}

/** Checked cloth, a flat colour per square: `grid(i, j)` gives the corners { p, n, t }, L squares along, W across. */
function checks(S, name, L, W, grid, skin, tone, { back = true } = {}) {
  for (const side of back ? [1, -1] : [1]) { const v = []; const T = []; for (let i = 0; i < L; i++) for (let j = 0; j < W; j++) { const q = [grid(i, j), grid(i + 1, j), grid(i + 1, j + 1), grid(i, j + 1)]; const [m, s] = tone(i, j); const o = v.length; const n0 = cross(sub(q[1].p, q[0].p), sub(q[3].p, q[0].p)); const f = dot(n0, q[0].n) * side < 0; for (const c of q) v.push({ p: add(c.p, mul(c.n, side * 0.14)), n: mul(c.n, side), m, s: s + 0.14 * c.n[2] * side + (c.s ?? 0) - (side < 0 ? 0.12 : 0), ao: 0.4, skin: skin(c.p, c.t ?? 0) }); T.push(o, ...(f ? [o + 2, o + 1] : [o + 1, o + 2]), o, ...(f ? [o + 3, o + 2] : [o + 2, o + 3])); } pushMesh(S, `${name} ${side}`, v, T, 0.4); }
}
const plaid = (i, j) => ((i + j) % 2 ? ['green', 0.44] : (i % 4 < 2) === (j % 4 < 2) ? ['red', 0.5] : ['green', 0.28]);
function scarf(S) {
  const C = 30; const W = 7;
  checks(S, 'scarf', C, W, (i, j) => { const a = (i / C) * Math.PI * 2; const b = mix(-0.5, 1.28, j / W) * Math.PI - Math.PI * 0.4; const r = 1.25 + 0.14 * Math.sin(a * 5); const dir = [Math.sin(a), -Math.cos(a), 0]; const n = add(mul(dir, Math.cos(b)), [0, 0, Math.sin(b)]); const c = [Math.sin(a) * 3.3, -0.4 - Math.cos(a) * 3.1, 16.2 - 0.5 * Math.cos(a) + 0.2 * Math.sin(a * 2)]; return { p: add(c, mul(n, r)), n }; }, one('chest'), plaid, { back: false });
  // one end flies off to its left, a short one hangs down the back
  const end = (name, P, L, w0, w1, face0, joint) => { const g = (i, j) => { const t = i / L; const c = spline(P, t); const T_ = unit(sub(spline(P, Math.min(1, t + 0.02)), spline(P, Math.max(0, t - 0.02)))); const U = across(face0(t), T_); const B = cross(T_, U); const x = (j / 4) * 2 - 1; return { p: add(add(c, mul(B, x * mix(w0, w1, t))), mul(U, 0.22 * Math.sin(x * 2.4 + t * 8))), n: U, t }; }; checks(S, name, L, 4, g, (p, t) => { const a = ss(0, 0.2, t); const b = joint.length > 1 ? ss(0.4, 0.8, t) : 0; return [['chest', 1 - a], [joint[0], a * (1 - b)], ...(b ? [[joint[1], a * b]] : [])]; }, plaid);
    for (let j = 0; j < 4; j++) { const q = g(L, j + 0.5); const d = unit(sub(P[P.length - 1], P[P.length - 2])); S.sweep(`${name} fringe ${j}`, { pts: [q.p, add(q.p, mul(d, 0.7)), add(add(q.p, mul(d, 1.3)), [0, 0, -0.15 * (j % 2)])], seg: 2, sides: 4, caps: false, up: q.n, width: (t) => 0.24 * (1 - 0.6 * t), ao: 0.3, paint: () => ({ m: j % 2 ? 'red' : 'green', s: 0.5 }), skin: one(joint[joint.length - 1]) }); } };
  end('scarf end', [[3.2, -2.8, 16.4], [5.2, -3.0, 16.6], [7.2, -2.4, 15.6], [9.2, -2.2, 13.8]], 8, 0.9, 1.35, (t) => [0.25, -1, 0.35 + 0.3 * Math.sin(t * 6)], ['scarfA', 'scarfB']);
  end('scarf back', [[-0.6, 3.6, 16.6], [-0.8, 4.4, 14.8], [-0.8, 4.6, 12.6], [-0.9, 5.0, 10.8]], 8, 1.1, 1.3, () => [0, 1, 0.1], ['scarfC']);
}

function orange(S) {
  const c = ORANGE; const r = OR; const sk = one('orange'); const f = field(sub(c, [5, 5, 5]), add(c, [5, 5, 5]), 0.24);
  f.add(ell([r, r, r * 0.95], c)); f.sub(ell([1.0, 1.0, 0.7], add(c, [0, 0, r + 0.12])), 0.6);
  S.surface('orange', f, { tris: 900, crease: 0.8, ao: 0.35, colour: 1.0, error: 0.03, skin: sk, paint: (p, n, { cav }) => ({ m: 'orange', s: 0.62 + 0.2 * n[2] - 0.5 * cav + 0.1 * ss(0.7, 0.95, dot(n, unit([0.3, -0.75, 0.6]))) + 0.045 * Math.sin(p[0] * 7.1 + p[2] * 3) * Math.sin(p[2] * 7.3 + p[1] * 6.1) }) });
  const nC = unit([-0.42, -0.9, 0.12]); const U = across([0, 0, 1], nC); const V = cross(U, nC);
  for (let i = 0; i < 5; i++) { const pt = (j) => { const a = (j * 4 * Math.PI) / 5; return add(mul(V, Math.sin(a) * 0.36), mul(U, Math.cos(a) * 0.36)); }; const l = [pt(i), lerp3(pt(i), pt(i + 1), 0.5), pt(i + 1)].map((q) => { const n = unit(add(nC, q)); return { p: add(c, [n[0] * r, n[1] * r, n[2] * r * 0.95]), n }; }); vein(S, `orange star ${i}`, l, { m: 'green', w: 0.24, glow: 0, skin: sk, seg: 4, flat: 0.12, tone: -0.12, lift: 0.08 }); }
  const top = add(c, [0, 0, r * 0.86]);
  S.sweep('stem', { pts: [top, add(top, [0.1, 0, 0.8]), add(top, [-0.3, -0.2, 1.7])], seg: 4, sides: 6, up: [0, -1, 0], width: (t) => 0.42 - 0.12 * t, paint: () => ({ m: 'leaf', s: 0.36 }), skin: sk });
  leaf(S, 'leaf a', { root: add(top, [-0.2, -0.2, 1.4]), tip: add(top, [-5.0, -2.2, 2.2]), W: 1.25, bow: [0, 0, 0.9], face: [0, -0.3, 1], skin: sk, seg: 7, tone: 0.08 }); leaf(S, 'leaf b', { root: add(top, [0, 0, 1.0]), tip: add(top, [1.9, -1.5, 1.1]), W: 0.75, bow: [0, 0, 0.5], face: [0, -0.3, 1], skin: sk, seg: 5 });
}

/** The brush: grooved along its length like combed hair, orange from the bend up. */
function tail(S) {
  const r = (t) => spline1(TAIL_R, t); const g = (t, a) => Math.abs(Math.sin(a * 4.5 + 2.0 * Math.sin(t * 7))); const dip = (t, a) => t > 0.58 + 0.05 * Math.abs(((a * 7) / (Math.PI * 2)) % 1 - 0.5) * 2;
  S.sweep('tail', { pts: TAIL, seg: 40, sides: 21, up: [0, -0.5, 1], width: r, ao: 0.35, caps: false, whole: true, bump: (t, a) => 0.07 * g(t, a) - 0.02, paint: ({ t, a, n }) => ({ m: dip(t, a) ? 'orange' : 'fur', s: (dip(t, a) ? 0.52 : 0.6) + 0.16 * g(t, a) + 0.14 * n[2] - 0.12 * ss(0.12, 0, t) }), skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t) });
}

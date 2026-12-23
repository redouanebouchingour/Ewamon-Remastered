// Serpyre (Dragon, the serpent that will be Pyrothal): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a young sea-green serpent that rears up out of its own coil, the belly pale lime in broad plates from the throat down and on along the under edge of the coil;
// a dragon's head with a round snout, red eyes under a frown, an olive cheek, white fangs; a stepped golden blade of a horn on the nose; a mane of pointed fins, two blues, that
// fans out behind the head; a collar of frost, white at the top, ice blue points below; two thin arms held out, the hands hanging, long pale claws; a tail that lifts out of the
// coil behind it on its left and ends in a barbed leaf. From behind: green rings, the fins, the frost.
// The stance is the game's: facing -Y, the tail to its left so that it shows.
//
// The head is `headOf` (sculpt/coalette.mjs), the spine a `stem` (sculpt/tidespine.mjs). Shared from here with Pyrothal: `goldBlade`, `shingles`, the way the fins are painted (`finPaint`).
import { DEG, add, both, cone, cross, dot, ell, field, mix, mul, placeAt, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { headOf, slitEye } from './coalette.mjs';
import { finOf, inlay, outline } from './gnashfin.mjs';
import { SIDES, sideOf, skinBy, snap } from './lib/kit.mjs';
import { clawArm, collar, fangs } from './lib/kit2.mjs';
import { merged } from './shiveruff.mjs';
import { stem } from './tidespine.mjs';

const RAMPS = {
  skin: [[0, '#06201f'], [0.22, '#114140'], [0.45, '#246853'], [0.65, '#418c60'], [0.85, '#70b078'], [1, '#b0d8a0']],
  belly: [[0, '#4c4c20'], [0.3, '#94924c'], [0.58, '#ced078'], [0.82, '#eaeca4'], [1, '#fbfacc']],
  olive: [[0, '#3c3c18'], [0.5, '#8c8a4c'], [1, '#c8c684']],
  fin: [[0, '#0c1430'], [0.25, '#1c2c58'], [0.5, '#2a4c8c'], [0.75, '#4470b4'], [1, '#86aade']],
  gold: [[0, '#6a3c08'], [0.3, '#b8741c'], [0.58, '#f0a030'], [0.82, '#ffcc60'], [1, '#ffe8a4']],
  frost: [[0, '#4c7c9c'], [0.3, '#86b4cc'], [0.58, '#b8dce8'], [0.82, '#e0f2f8'], [1, '#ffffff']],
  eye: [[0, '#5c0c10'], [0.4, '#c4242a'], [0.75, '#f0484a'], [1, '#ff9c94']],
  ink: [[0, '#040a0c'], [0.5, '#0c2024'], [1, '#2c5450']],
  white: [[0, '#a8c4d0'], [1, '#ffffff']],
  bone: [[0, '#9cbccc'], [1, '#ffffff']],
  mouth: [[0, '#38080c'], [0.5, '#943038'], [1, '#e87c74']],
  tongue: [[0, '#a83c48'], [1, '#f49088']],
};

// ==== shared by the line ================================================================================================

/** A flat fin's colour: lighter along its ribs (`ribs` lines from [0, 0] at these degrees), dark between them. */
export const finPaint = (ribs, { m = 'fin', s = 0.32, lit = 0.34 } = {}) => (p, n, { e, cav }) => { const a = Math.atan2(p[1], p[0]) / DEG; const r = Math.hypot(p[0], p[1]); const d = Math.min(...ribs.map((q) => Math.abs(a - q))) * DEG * r; return { m, s: s + lit * ss(1.5, 0.1, d) + 0.14 * ss(-0.5, 0, e) - 0.3 * cav }; };
/** A golden blade of a horn that stands on a snout in the middle plane: `pts` its outline [y, z] in the head's numbers, ridged along its length. */
export function goldBlade(S, H, { name = 'horn', pts, T = 0.42, tris = 420, skin, ridge = 1.7, lean = [0.35, 1] }) {
  // the plane: x back along the head, y up; z out of its right side
  const place = placeAt(H.p([0, 0, 0]), [H.n([0, 1, 0]), H.n([0, 0, 1]), H.n([1, 0, 0])], Math.hypot(...sub(H.p([0, 0, 1]), H.p([0, 0, 0])))); const L = Math.hypot(...lean);
  finOf(S, name, { poly: pts, T, rim: 0.09, soft: 1.6, place, h: 0.09, tris, skin, paint: (p, n, { e, cav }) => { const q = (p[0] * lean[1] - p[1] * lean[0]) / L; return { m: 'gold', s: 0.52 + 0.16 * Math.sin(q * ridge * Math.PI * 2) + 0.2 * ss(-0.35, 0, e) + 0.1 * n[1] - 0.3 * cav }; } });
}

// ==== Serpyre ===========================================================================================================

const SP = [
  [0, -4.2, 28.8, 2.9], [0, -2.6, 25.8, 2.9], [0, -2.0, 21.8, 3.2], [0, -2.6, 17.6, 3.8], [0, -4.0, 13.2, 4.5], [0.2, -5.2, 8.8, 4.95], [1.6, -5.0, 5.4, 4.8], [5.6, -3.2, 4.6, 4.5], [9.8, 0.8, 4.4, 4.3], [10.6, 6.4, 4.3, 4.1], [7.0, 11.0, 4.2, 3.8], [1.8, 12.4, 4.4, 3.3],
  [0.2, 14.6, 7.0, 2.7], [3.4, 16.2, 10.4, 2.2], [7.4, 15.6, 13.6, 1.8], [9.4, 14.8, 18.0, 1.4], [9.4, 14.6, 22.6, 0.9],
];
const BELLY = [[0, [0, -1, -0.4]], [0.3, [0, -1, 0]], [0.37, [0, -0.6, -1]], [0.45, [0.1, -0.2, -1]], [0.66, [0, 0, -1]], [0.76, [0.2, 0.7, -0.6]], [1, [0.5, 0.8, 0]]];
const N = SP.length - 1; const X = stem(SP, BELLY, 80); const at = (i) => spline(SP, i / N).slice(0, 3);
export const TAIL_JOINTS = 4; const TU = [12, 13, 14, 15];
const HF = field([-3.7, -6.6, -3.7], [3.7, 4.0, 3.4], 0.11);
HF.add(ell([2.35, 2.6, 2.0], [0, 0.5, 0.3])); HF.add(cone([0, 1.3, 0], [0, 2.35, -1.9], 1.7, 1.2), 1.4); HF.add(ell([2.45, 2.1, 1.5], [0, 0, -0.65]), 0.8); HF.add(cone([0, -1.1, -0.15], [0, -3.9, -0.55], 1.72, 1.32), 1.0); HF.add(ell([1.62, 1.05, 1.15], [0, -4.4, -0.45]), 0.5);
HF.add(both(cone([1.95, -1.0, 1.2], [0.75, -2.8, 0.62], 0.46, 0.4)), 0.5); HF.add(both(ell([0.5, 0.45, 0.4], [0.8, -5.0, 0.0])), 0.3); HF.sub(both(ell([0.15, 0.3, 0.13], [0.95, -5.38, 0.06])), 0.08);
const lipZ = (x, y = 0) => -1.16 + 0.02 * x * x + 0.2 * Math.max(0, y + 3.0) - 0.16 * Math.exp(-(((y + 5.0) / 0.7) ** 2));
const ER = [2.05, 1.9];
const HEAD = headOf({ F: HF, at: [0, -6.4, 30.8], pitch: -8, k: 2.05, lipZ, yc: -1.7, deep: 0.95, r: ER, eye: [1.46, 0.36, { sink: 0.06, side: 0.42, flat: 0.38, tilt: 16 }], jawAt: [0, -0.3, -0.9] });
const H = HEAD.H; export const EYES = HEAD.EYES;
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  spine1: at(5.4), spine2: at(4.0), neck: at(2.9), neck2: at(1.4), head: [0, -4.6, 28.6], jaw: HEAD.jaw, eye: HEAD.eye, shoulder: lr([3.0, -3.2, 17.8]), elbow: lr([7.0, -3.4, 18.6]), wrist: lr([9.0, -6.6, 17.0]),
  ruff: [0, -2.0, 23.0], crest: H.p([0, 0.8, 1.8]), frill: lr(H.p([1.9, 1.0, 0.4])), tail: TU.map(at), fan: at(15.6),
};
const headW = () => [['head', 1]];
const bone = (j, a, b, n = 2) => Array.from({ length: n }, (_, i) => { const p = mix(a, b, i / n) / N; const q = mix(a, b, (i + 1) / n) / N; return [j, cone(X.at(p), X.at(q), X.r(p) * 0.92, X.r(q) * 0.92)]; });
const w0 = skinBy([...bone('head', 0, 0.35, 1), ...bone('neck2', 0.35, 1.5), ...bone('neck', 1.5, 2.9), ...bone('spine2', 2.9, 4.0), ...bone('spine1', 4.0, 5.3), ...bone('root', 5.3, 12, 7), ...bone('tail1', 12, 13), ...bone('tail2', 13, 14), ...bone('tail3', 14, 15), ...bone('tail4', 15, 16)], 2.2);
const half = (u) => mix(60, 62, ss(0.02, 0.2, u)) - 18 * ss(0.42, 0.56, u) - 16 * ss(0.72, 0.85, u);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(733);
  const f = body(S); head(S); for (const s of SIDES) { arm(S, s); frill(S, s); } crest(S); shingles(S, H, HF, NAPE.slice().reverse(), { skin: headW }); ruff(S, R, f); leaf(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

function body(S) {
  const f = field([-6.6, -11.6, -0.8], [16.6, 19.6, 32.6], 0.25); const M = 48;
  for (let i = 0; i < M; i++) { const a = i / M; const b = (i + 1) / M; f.add(cone(X.at(a), X.at(b), X.r(a), X.r(b)), 0.3); }
  for (const s of SIDES) f.add(ell([1.9, 1.9, 2.0], add(J.shoulder[s], [-sideOf(s) * 0.6, 0.3, 0])), 1.0);
  const ringOf = (u) => { const t = u * 30; return t - Math.floor(t); };
  S.surface('body', f, { tris: 5200, crease: 1.0, ao: 0.42, error: 0.02, colour: 1.0, whole: true, skin: w0, paint: (p, n, { cav, ridge }) => {
    const u = X.near(p); const ao = mix(0.06, 0.42, ss(0.1, 0.26, u)); if (u < 0.01 && p[2] > 30) return { m: 'mouth', s: 0.12, ao };   // the top of the neck, seen only through the open mouth
    if (X.round(p, u) < half(u) - 12) return { m: 'belly', s: 0.6, ao }; const q = ringOf(u); const seam = ss(0.12, 0.02, Math.min(q, 1 - q)) * ss(0.12, 0.2, u); const back = X.round(p, u); return { m: 'skin', s: 0.5 + 0.08 * ss(0.2, 0.05, u) + 0.22 * n[2] - 0.55 * cav + 0.2 * (ridge - 0.25) - 0.2 * seam + 0.06 * (q - 0.5) + 0.07 * ss(120, 80, back), ao }; } });
  inlay(S, 'belly', f, f.lo, f.hi, (p) => { const u = X.near(p); return Math.max((X.round(p, u) - half(u)) * DEG * X.r(u) * 1.05, (u - 0.93) * 40, (0.004 - u) * 40, u < 0.01 ? p[2] - 30 : -9); }, { h: 0.2, by: 0.16, tris: 2600, skin: w0, crease: 0.9, paint: (p, n, { cav }) => { const u = X.near(p); const t = u * 26; const q = t - Math.floor(t); const top = ss(0.22, 0.08, u); return { m: 'belly', s: 0.64 + 0.1 * top + 0.18 * n[2] * (1 - 0.7 * top) - 0.1 * n[1] - 0.5 * cav * (1 - top) - 0.34 * ss(0.1, 0.02, Math.min(q, 1 - q)) - 0.05 * q, ao: mix(0.35, 0.05, top) }; } });
  return f;
}

function head(S) {
  // the walls beside the jaw in the colour of the cheek, or black slits open there with the mouth
  const calm = (f) => (p, n, i) => { const q = f(p, n, i); return q.m === 'ink' && Math.abs(p[0]) > 0.9 && p[1] > -2.6 ? { m: 'belly', s: 0.34 } : q; };
  HEAD.draw({ ...S, surface: (n, f, q) => S.surface(n, f, n === 'head' ? { ...q, paint: calm(q.paint) } : q) }, {
    tris: 3200, jawTris: 640, jawTone: 0.62, chin: [[ell([1.2, 0.9, 0.5], [0, -3.7, -1.95]), 0.5]], tongue: [[0, -2.8, -1.7], [0.85, 1.5, 0.23]], depth: 0.72, lash: 0.3, layers: (o) => [{ at: [0, 0], r: ER, m: 'white', s: (x, z) => 0.95 - 0.4 * ss(0.3, 1.3, z) }, ...slitEye([1.42, 1.72], { pupil: [0.3, 0.72], look: 0.12, glow: 0.12 })(o)], lid: (x) => 0.82 + 0.34 * x,
    cheek: { lo: [-3.4, -2.6, -3.2], hi: [3.4, 2.4, 0.3], sd: (p) => Math.hypot((p[1] + 0.35) * 0.85, p[2] + 1.35) - 1.25 },
    teeth: (mouth) => fangs(S, mouth, lipZ, H, 2.05, [[1, 11, 0.66, 0.23, 1], [-1, 11, 0.66, 0.23, 1], [1, 36, 1.05, 0.3, 1], [-1, 36, 1.05, 0.3, 1], [1, 23, 0.62, 0.22, 0], [-1, 23, 0.62, 0.22, 0]], { inset: 0.22 }),
    paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.55 + 0.24 * n[2] - 0.5 * cav + 0.2 * (ridge - 0.25) + 0.12 * ss(-3.4, -4.6, p[1]) * ss(-0.4, 0.6, n[2]) }),
  });
  // the horn: a stepped golden blade between the nostrils and the brow
  goldBlade(S, H, { pts: outline([[[-5.4, 0.0], [-5.35, 1.3]], [[-5.35, 1.3], [-5.0, 1.3], [-4.97, 2.5]], [[-4.97, 2.5], [-4.65, 2.5], [-4.62, 3.7]], [[-4.62, 3.7], [-4.3, 3.75], [-4.2, 5.1]], [[-4.2, 5.1], [-4.0, 3.4], [-3.95, 1.8], [-4.05, 0.4]], [[-4.05, 0.4], [-5.4, 0.0]]]), T: (y, z) => mix(0.34, 0.2, ss(0.4, 3.6, z)), skin: headW });
}

/** The mane: a fan of pointed fins either side, standing off the head so that it frames the face. */
const FRILL = outline([[[-0.8, -1.4], [-1.0, 1.4], [0.2, 4.8], [2.6, 8.8]], [[2.6, 8.8], [2.7, 6.2], [3.5, 5.0]], [[3.5, 5.0], [5.4, 6.2], [8.6, 7.4]], [[8.6, 7.4], [7.0, 5.0], [6.4, 3.0]], [[6.4, 3.0], [8.0, 2.8], [10.4, 2.0]], [[10.4, 2.0], [7.6, 0.6], [5.6, -0.6]], [[5.6, -0.6], [6.6, -1.8], [8.2, -4.4]], [[8.2, -4.4], [5.0, -3.4], [3.0, -3.0]], [[3.0, -3.0], [3.0, -4.4], [3.4, -6.2]], [[3.4, -6.2], [1.0, -4.2], [-0.8, -1.4]]], 4);
const RIBS = [73, 41, 11, -28, -61];
function frill(S, s) {
  const o = sideOf(s); const c = J.frill[s];
  for (const [nm, k, back, off, tone] of [['outer', 1.0, 0.72, 0, 0.3], ['inner', 0.66, 0.5, -0.5, 0.42]]) {
    const x = unit([o * 1.0, back, 0.05]); const y = unit([o * 0.1, 0.35, 1]); const z = cross(x, y); const place = placeAt(add(c, [0, off, 0]), [x, cross(z, x), z], k);
    finOf(S, `frill ${nm} ${s}`, { poly: FRILL, T: 0.5, rim: 0.1, soft: 0.9, camber: (u, v) => Math.sign(z[1]) * 0.012 * (u * u + v * v), place, h: 0.19, tris: nm === 'outer' ? 720 : 420, paint: finPaint(RIBS, { s: tone }), skin: (p) => { const q = ss(0.6, 3.4, Math.hypot(...sub(p, c))); return [['head', 1 - q], [`frill${s}`, q]]; } });
  }
}
/** The crest in the middle: three points that rise off the crown and run down the nape. */
const CREST = outline([[[-1.6, -1.4], [-0.8, 2.4], [1.4, 6.8]], [[1.4, 6.8], [1.8, 4.6], [2.8, 3.4]], [[2.8, 3.4], [4.4, 4.0], [6.8, 4.2]], [[6.8, 4.2], [5.4, 2.0], [4.8, 0.2]], [[4.8, 0.2], [6.0, -0.4], [7.6, -2.0]], [[7.6, -2.0], [4.4, -2.6], [1.0, -2.6], [-1.6, -1.4]]], 4);
function crest(S) { const x = unit([0.3, 1, -0.05]); const y = unit([0.05, 0, 1]); const z = cross(x, y); const c = J.crest; finOf(S, 'crest', { poly: CREST, T: 0.6, rim: 0.11, soft: 0.9, place: placeAt(c, [x, cross(z, x), z], 1.05), h: 0.19, tris: 480, paint: finPaint([76, 32, -14], { s: 0.38 }), skin: (p) => { const q = ss(0.4, 3, p[2] - c[2]); return [['head', 1 - q], ['crest', q]]; } }); }

/** The mane goes on over the back of the skull: flat blades that lie down like shingles, `list` of [x, y, z, how far it splays, length, half width] in the head's numbers, over the field `f`. */
export function shingles(S, H, f, list, { m = 'fin', skin, tone = 0, drop = -0.75, lift = 0.5 }) {
  list.forEach(([x, y, z, sx, L, W], i) => { const a = snap(f, [x, y, z], -0.12); const n = f.grad(...a, 0.8); const d = unit(add(unit([sx, 0.75, drop]), mul(n, 0.1))); const p = (t, k) => H.p(add(add(a, mul(d, L * t)), mul(n, k))); S.sweep(`shingle ${i}`, { pts: [p(0, 0), p(0.35, 0.22 * lift), p(0.7, 0.4 * lift), p(1, 0.9 * lift)], seg: 6, sides: 6, up: H.n(n), round: 0.35, caps: false, whole: true, ao: 0.4, width: (t) => W * (t < 0.35 ? mix(0.6, 1, t / 0.35) : 1 - ((t - 0.35) / 0.65) ** 1.4) + 0.03, thick: (t) => 0.34 * W * (1 - 0.7 * t) + 0.02, paint: ({ t, side, top }) => ({ m, s: 0.34 + tone + 0.3 * ss(0.5, 0, Math.abs(side)) * (top > 0 ? 1 : 0.3) + 0.12 * t + 0.05 * Math.sin(i * 2.6) }), skin }); });
}
const NAPE = [[0, 2.0, 1.9, 0, 2.9, 1.5], [1.2, 1.7, 1.7, 0.35, 2.7, 1.4], [-1.2, 1.7, 1.7, -0.35, 2.7, 1.4], [0.6, 2.9, 0.9, 0.15, 2.6, 1.4], [-0.7, 2.9, 0.8, -0.18, 2.7, 1.4], [1.7, 2.3, 0.5, 0.5, 2.5, 1.3], [-1.7, 2.3, 0.5, -0.5, 2.5, 1.3], [0, 3.2, -0.5, 0, 2.4, 1.3], [1.1, 2.9, -0.7, 0.3, 2.2, 1.2], [-1.1, 2.9, -0.7, -0.3, 2.2, 1.2]];

/** The collar of frost: a thick white ring of ice with rows of points under it. */
function ruff(S, R, bodyF) {
  const f = field([-7.6, -9.6, 17], [7.6, 5.6, 27], 0.26); const c = [0, -2.0]; f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => Math.hypot(Math.hypot(x, y - c[1]) - 3.5, (z - 22.8 - 0.1 * (y - c[1])) * 0.8) - 1.45 }); const on = merged(f, bodyF, 1.4);
  const skin = () => [['ruff', 1]];
  S.surface('ruff mass', f, { tris: 900, error: 0.04, crease: 0.9, ao: 0.35, whole: true, skin, paint: (p, n, { cav }) => ({ m: 'frost', s: 0.76 + 0.2 * n[2] - 0.4 * cav + 0.05 * Math.sin(Math.atan2(p[0], p[1] - c[1]) * 11) }) });
  const o = { c, r: [4.6, 4.6], skin, m: 'frost', splay: 1.0, front: 0.2, back: 0.3, jit: 0.05, base: 0.84, tipS: 0.5, flank: 0.3, seg: 5 };
  collar(S, 'ruff low', on, R, { ...o, z: 22.0, n: 13, L: 4.4, W: 1.35, lift: 0.7, tone: -0.12 }); collar(S, 'ruff top', on, R, { ...o, z: 23.4, n: 12, L: 4.6, W: 1.4, lift: 1.4, tone: 0.06 });
}

function arm(S, s) {
  const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const bones = skinBy([['spine2', ell([3.4, 3.4, 4.2], [0, -2.6, 17.0])], [`arm${s}`, cone(a, e, 1.5, 1.2)], [`fore${s}`, cone(e, w, 1.2, 1.0)]], 1.2);
  clawArm(S, s, { a, e, w, k: 0.98, bones, size: 1.35, m: 'skin', cm: 'frost', cs: 0.72, spur: false, open: 0.1, long: 1.15, hold: [0.3, -0.3, 0.9], tris: [560, 460], tone: 0.0 });
}

/** The barbed leaf at the end of the tail, its face to the camera. */
const LEAF = outline([[[-0.5, -2.2], [-1.6, 0.0], [-2.9, 2.0], [-3.2, 5.0]], [[-3.2, 5.0], [-2.2, 4.4], [-1.5, 4.8]], [[-1.5, 4.8], [-1.4, 8.0], [0, 12.0]], [[0, 12.0], [1.4, 8.0], [1.5, 4.0]], [[1.5, 4.0], [2.2, 3.6], [3.2, 4.0]], [[3.2, 4.0], [2.9, 1.4], [1.6, -0.6], [0.5, -2.2]], [[0.5, -2.2], [-0.5, -2.2]]], 4);
function leaf(S) {
  const a = at(15.3); const y = unit(sub(at(16), at(15))); const z = unit([0.5, -0.86, 0]); const x = unit(cross(y, z)); const P = placeAt(a, [x, y, cross(x, y)]);
  finOf(S, 'leaf', { poly: LEAF, T: 0.75, rim: 0.12, soft: 0.8, place: P, h: 0.18, tris: 700, skin: (p) => { const k = ss(-0.4, 2.4, dot(sub(p, a), y)); return [['tail4', 1 - k], ['fan', k]]; }, paint: (p, n, { e, cav }) => ({ m: 'skin', s: 0.4 + 0.3 * ss(0.7, 0.2, Math.abs(p[0])) + 0.16 * ss(-0.6, 0, e) + (p[0] > 0 ? 0.08 : -0.02) - 0.3 * cav }) });
}
export default { build, J };

// Fibrostis (Poison, the first of Chrysotox's line): a small walking haystack of fibres, out of an old roof. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a great round head grown straight into a round body, all of it under long, wavy, grey strands with a hint of lilac in the shadows; on the
// head they spring from one point between and just under the eyes, up over the crown, out to the sides and down over the chest, palest round the face,
// flying loose behind; two calm round eyes with a dark rim, a big dark iris and one light; hairy arms that hang at its sides and end in fingers of
// strands; short shaggy legs on stubby feet with pale toes; curls of pale dust about it (here they are puffs that come out when it is shaken). The back is the same coat, falling.
// The stance is the game's: facing -Y, feet apart, arms hanging.
//
// `fibres` lays strands along the skin of any field, following a flow; Chrysotox is made with it too.
import { DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, rbox, rng, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { lashes } from './gnashfin.mjs';
import { SIDES, lockOf, sideOf, skinBy, snap } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { mouthDisc } from './grubolt.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';
import { eyeFrame, merged } from './shiveruff.mjs';

const RAMPS = {
  fur: [[0, '#2a182a'], [0.2, '#584052'], [0.4, '#8e7472'], [0.6, '#cea894'], [0.8, '#f3cca9'], [1, '#ffe5c9']],
  toe: [[0, '#64485a'], [0.5, '#c8aa8c'], [1, '#fae2b8']],
  dust: [[0, '#7c6c50'], [0.5, '#b4a27c'], [1, '#e2d2a8']],
  eye: [[0, '#0c0a10'], [0.35, '#2c2a30'], [0.65, '#5e625c'], [1, '#a4aa9a']],
  white: [[0, '#8c8894'], [0.5, '#d6d4cc'], [1, '#fffcf0']],
  ink: [[0, '#0a060c'], [1, '#3a3040']],
  mouth: [[0, '#241018'], [0.5, '#7c3c48'], [1, '#d88c8c']],
};
export const LIGHT = unit([-0.4, -0.5, 0.78]);

// ---- strands along a skin -----------------------------------------------------------------------------------------------

/** Where the ray from `c` along `d` comes out of the field, or null. */
export function hitFrom(f, c, d, r = 16) { let p = null; for (let l = 0; l < r; l += 0.25) { const q = add(c, mul(d, l)); if (f.at(...q) < 0) p = q; } return p && snap(f, p); }
/** `n` directions spread evenly over the sphere, each a little off. */
export const sphere = (n, R, jit = 0.35) => Array.from({ length: n }, (_, i) => { const z = 1 - (2 * (i + 0.5)) / n; const a = i * 2.399963 + jit * (R() - 0.5); const s = Math.sqrt(1 - z * z); return [s * Math.cos(a), s * Math.sin(a), z]; });
/**
 * Strands on the skin of `f`: from every seed one runs `L(p, r)` along flow(p) (a direction, worked out again at every step, so it bends with the coat), hugs the skin for
 * `hug` of its way and then stands off by `lift`. `W(p)` half its width, `n` strands to a clump, `wave` how far it snakes, `tone(p)` its place on the ramp.
 */
export function fibres(S, name, f, R, seeds, { flow, L, W, lift = 0.6, hug = 0.55, wave = 0.3, steps = 5, seg = 5, n = 1, tone = () => 0, skin, end = null, sink = 0.3, ...o }) {
  seeds.forEach((s, i) => {
    let q = s; const pts = []; const outs = []; const len = L(s, R()); const ph = R() * 6.28; let last = f.grad(...s, 0.8);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps; const g = t <= hug ? f.grad(...q, 0.8) : last; last = g; const fl = across(flow(q), g); const b = cross(g, fl); outs.push(g);
      pts.push(add(q, add(mul(g, k === 0 ? -sink : 0.12 + lift * Math.max(0, t - 0.25) ** 1.6 * 1.6), mul(b, wave * Math.sin(ph + t * 5.2) * (0.3 + t))))); if (k === steps) break;
      const d = t >= hug && end ? unit(add(fl, mul(end(q), t))) : fl; const nx = add(q, mul(d, len / steps)); q = t < hug ? snap(f, nx) : nx;
    }
    const out = (t) => { const x = Math.min(0.999, Math.max(0, t)) * steps; const j = Math.floor(x); return unit(lerp3(outs[j], outs[j + 1], x - j)); };
    lockOf(S, `${name} ${i}`, { base: 0.42, tipS: 0.86, flank: 0.3, thick: 0.42, full: 0.42, head: 0.7, ao: 0.45, spread: 0.9, ...o, pts, out, W: W(s, R()), seg, tone: tone(s) + 0.13 * (R() - 0.5), skin }, R, typeof n === 'function' ? n(s, R()) : n);
  });
}

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p, d = 0) => ({ L: [p[0], p[1] - d, p[2]], R: [-p[0], p[1] + d, p[2]] });
const HC = [0, 0.2, 28.6];
const HEAD = [[ell([9.3, 8.4, 8.6], HC), 0], [ell([7.4, 6.0, 5.6], [0, -2.0, 24.6]), 3.0], [ell([2.4, 1.6, 1.9], [0, -7.2, 24.0]), 1.6], [ell([5.3, 4.7, 4.6], [0, 0.5, 19.6]), 3.6]];   // skull, jowls, nose, and a neck for the hair to run down
const face = skinOf(HEAD);
const HF = (() => { const f = field([-12, -12, 8.6], [12, 11, 40], 0.24); for (const [q, k] of HEAD) f.add(q, k); return f; })();
export const FACE = [0, -8.4, 24.6];   // the point all the hair of the head springs from
const same = { p: (p) => p, n: (p) => p };
export const EYES = Object.fromEntries(SIDES.map((s) => { const E = eyeFrame(HF, same, 1, sideOf(s), [4.05, 27.0], { sink: 0.0, side: 0.85, flat: 0.5 }); return [s, E]; }));
export const MOUTH = eyeOn(face.front(0, 21.9, 0.35, -20), 1, 0, 0.6);
export const J = {
  body: [0, 0.6, 8.6], chest: [0, 0.4, 14.4], head: [0, 0.4, 20.4], jaw: MOUTH.at, eye: { L: EYES.L.at, R: EYES.R.at }, crest: [0, 3.0, 33.0], tuft: lr([8.0, 2.0, 27.0]),
  hip: lr([3.9, 0.6, 8.6], 0), knee: lr([4.8, -0.7, 5.6], 0.3), ankle: lr([5.1, 0.6, 2.7], 0.5), shoulder: lr([6.8, 0.2, 18.8]), elbow: lr([10.0, 0.9, 13.8]), wrist: lr([11.2, -1.0, 9.2]), wisp: { L: [11.0, 3.4, 13.0], R: [-11.0, 4.0, 16.0], T: [5.6, 6.4, 27.0] },
};
const bodyW = skinBy([['body', ell([6.0, 5.4, 4.0], [0, 0.6, 10.0])], ['chest', ell([6.4, 5.4, 4.6], [0, 0.4, 16.6])], ['head', ell([8.4, 7.6, 7.4], [0, 0.2, 28.0])]], 3.4);
const legW = (s) => skinBy([['body', ell([5, 5, 2.4], [0, 0.6, 11.6])], [`leg${s}`, cone(J.hip[s], J.knee[s], 3.0, 2.8)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 2.7, 2.4)], [`foot${s}`, ell([2.6, 3.4, 1.6], add(J.ankle[s], [0, -1.2, -1.4]))]], 1.6);
const armW = (s) => skinBy([['chest', ell([4.8, 4.6, 4.4], [0, 0.4, 18.4])], [`arm${s}`, cone(J.shoulder[s], J.elbow[s], 2.2, 2.0)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 2.0, 1.8)], [`hand${s}`, ell([2, 2, 2.6], add(J.wrist[s], [0, -0.3, -2.4]))]], 1.5);
/** The hair of the head: held at the root, its loose half on the crest or on the tufts at the sides. */
const hairW = (p, { t }) => { const k = 0.85 * ss(0.3, 1, t) * ss(-4.5, 0.5, p[1]); const sd = ss(3.0, 7.5, Math.abs(p[0])) * ss(36, 31, p[2]); const low = ss(21.4, 17.6, p[2]); return [['head', (1 - k) * (1 - low)], ['chest', low * (1 - k)], [`tuft${p[0] > 0 ? 'L' : 'R'}`, k * sd], ['crest', k * (1 - sd)]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(77);
  const f = body(S, R); for (const s of SIDES) { leg(S, R, s); arm(S, R, s); } head(S, R, f); eyes(S); dust(S);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.004 });
}
const under = (tone = 0) => (p, n, { cav }) => ({ m: 'fur', s: 0.42 + tone + 0.16 * dot(n, LIGHT) - 0.4 * cav });

function body(S, R) {
  const f = field([-10, -9, 4.4], [10, 9.6, 25], 0.26); f.add(ell([7.0, 6.0, 6.0], [0, 0.6, 12.4])); f.add(ell([6.6, 5.6, 5.4], [0, 0.4, 17.4]), 3); f.add(both(ell([3.0, 3.0, 2.6], [5.0, 0.3, 18.6])), 1.6);
  S.surface('body', f, { tris: 900, crease: 1.4, ao: 0.4, error: 0.08, whole: true, skin: bodyW, paint: under() });
  const seeds = []; for (const [z, n, r0] of [[21.6, 22, 0], [19.4, 25, 0.5], [17.0, 27, 0.2], [14.4, 27, 0.7], [11.6, 25, 0.3]]) for (let i = 0; i < n; i++) { const a = ((i + r0 + 0.5 * (R() - 0.5)) / n) * Math.PI * 2; const p = hitFrom(f, [0, 0.4, z + 1.2 * (R() - 0.5)], [Math.sin(a), -Math.cos(a), 0], 12); if (p) seeds.push(p); }
  // down it falls, parted on the chest, drifting to its left as in a breeze
  const flow = (p) => [0.16 * Math.sign(p[0]) * ss(0, 3, Math.abs(p[0])) * (p[1] < 0 ? 1 : 0.2) + 0.32 * Math.sin(p[2] * 0.42 + p[0] * 0.3), 0, -1];
  fibres(S, 'coat', f, R, seeds, { flow, L: (p, r) => Math.min(10.0 + 4.0 * r, p[2] - 3.4), W: (p, r) => 0.44 + 0.2 * r, lift: 0.34, hug: 0.82, wave: 0.62, seg: 5, steps: 6, skin: bodyW, tone: (p) => 0.02 + 0.1 * ss(1, -5, p[1]) - 0.1 * ss(13, 6, p[2]) });
  return f;
}

function leg(S, R, s) {
  const o = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const skin = legW(s); const t = o * 14 * DEG; const B = [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]; const c = [a[0], a[1], 0]; const Q = (x, y, z) => add(c, add(add(mul(B[0], x), mul(B[1], y)), [0, 0, z]));
  const f = field([Math.min(0, o * 11), -7, -0.4], [Math.max(0, o * 11), 6, 12], 0.2); f.add(cone(h, k, 2.9, 2.7)); f.add(cone(k, a, 2.6, 2.4), 0.8); f.add(ell([2.6, 3.3, 1.7], Q(0, -0.9, 1.5), B), 1.0); for (const x of [-1.6, -0.1, 1.4]) f.add(cone(Q(x * 0.9, -2.8, 1.2), Q(x * 1.15, -4.5 + 0.2 * Math.abs(x), 0.8), 0.95, 0.72), 0.12); f.sub(rbox([14, 14, 3], [0, 0, -3], 0.05), 0.2);
  S.surface(`leg ${s}`, f, { tris: 720, crease: 0.8, ao: 0.45, error: 0.04, colour: 1.2, whole: true, skin, paint: (p, n, i) => { const y = dot(sub(p, c), B[1]); return y < -2.6 && p[2] < 2.6 ? { m: 'toe', s: 0.6 + 0.3 * dot(n, LIGHT) - 0.8 * i.cav } : under(-0.02)(p, n, i); } });
  const seeds = []; for (const [z, n, d] of [[9.6, 11, 0], [7.2, 12, 0.5], [4.8, 12, 0.2]]) for (let i = 0; i < n; i++) { const g = ((i + d) / n) * Math.PI * 2 + 0.25 * (R() - 0.5); const m = z > k[2] ? lerp3(k, h, (z - k[2]) / (h[2] - k[2])) : lerp3(a, k, (z - a[2]) / (k[2] - a[2])); const p = hitFrom(f, [m[0], m[1], z], [Math.sin(g), -Math.cos(g), 0], 6); if (p && p[0] * o > 0.4) seeds.push(p); }
  fibres(S, `leg fur ${s}`, f, R, seeds, { flow: (p) => [0.22 * Math.sin(p[2] * 1.1 + p[1]), p[2] < 4 ? 0.25 * Math.sign(p[1] - a[1]) : 0, -1], L: (p, r) => Math.min(5.2 + 1.6 * r, p[2] - 0.7), W: (p, r) => 0.66 + 0.24 * r, lift: 0.35, wave: 0.34, skin, tone: () => -0.08 });
}

function arm(S, R, s) {
  const o = sideOf(s); const [a, e, w] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const skin = armW(s); const lo = [0, 1, 2].map((i) => Math.min(a[i], e[i], w[i]) - 4); const hi = [0, 1, 2].map((i) => Math.max(a[i], e[i], w[i]) + 3.4); lo[2] = 2.6;
  const f = field(lo, hi, 0.18); f.add(cone(a, e, 2.3, 1.95)); f.add(cone(e, w, 1.95, 1.75), 0.7); f.add(ell([1.7, 1.75, 1.9], add(w, [0, -0.2, -0.9])), 0.6);
  // fingers: thick strands that taper and curl in a little
  const F = [[-1.05, -0.9, 0.1], [0.0, -1.35, 0], [1.05, -0.75, 0.05], [1.15, 0.6, 0.3]]; for (const [x, y, sh] of F) { const r = add(w, [o * x, y, -1.8]); const q = add(r, [o * x * 0.42, y * 0.35 - 0.15, -1.7 + sh]); f.add(cone(r, q, 0.72, 0.6), 0.2); f.add(cone(q, add(q, [-o * 0.15, -0.35, -1.5 + sh]), 0.6, 0.16), 0.1); }
  S.surface(`arm ${s}`, f, { tris: 900, crease: 0.7, ao: 0.4, error: 0.03, whole: true, skin, paint: (p, n, i) => (p[2] < w[2] - 1.6 ? { m: 'fur', s: 0.62 + 0.24 * dot(n, LIGHT) - 0.7 * i.cav + 0.06 * Math.sin(p[2] * 5 + p[0] * 4) } : under(0.04)(p, n, i)) });
  const seeds = []; const ax = [unit(sub(e, a)), unit(sub(w, e))]; for (const [t, n, d] of [[0.1, 7, 0], [0.34, 8, 0.5], [0.58, 8, 0.1], [0.8, 8, 0.6], [0.98, 7, 0.3]]) for (let i = 0; i < n; i++) { const u = t < 0.55 ? 0 : 1; const m = u ? lerp3(e, w, (t - 0.55) / 0.45) : lerp3(a, e, t / 0.55); const x = across([0, -1, 0], ax[u]); const y = cross(ax[u], x); const g = ((i + d) / n) * Math.PI * 2 + 0.2 * (R() - 0.5); const p = hitFrom(f, m, add(mul(x, Math.cos(g)), mul(y, Math.sin(g))), 5); if (p && !(t < 0.3 && p[0] * o < a[0] * o - 1.4)) seeds.push(p); }
  for (let i = 0; i < 12; i++) { const g = (i / 12) * Math.PI * 2; const p = hitFrom(f, a, unit([o * (0.5 + 0.8 * Math.sin(g)), 0.9 * Math.cos(g), 0.9]), 5); if (p) seeds.push(p); }
  fibres(S, `arm fur ${s}`, f, R, seeds, { flow: (p) => add(p[2] > e[2] ? ax[0] : ax[1], [0.18 * Math.sin(p[2] * 1.2), 0.2 * Math.sin(p[2] * 0.9 + 1), 0]), L: (p, r) => 5.6 + 2.0 * r, W: (p, r) => 0.6 + 0.24 * r, lift: 0.6, wave: 0.4, skin, tone: () => 0.0, end: () => [o * 0.25, 0.1, -0.2] });
}

function head(S, R, bodyF) {
  const f = HF; for (const s of SIDES) f.add(ell([2.7, 1.0, 2.7], add(EYES[s].at, mul(EYES[s].axes[1], 0.5)), EYES[s].axes), 0.5);
  S.surface('head', f, { tris: 2200, crease: 1.2, ao: 0.35, error: 0.04, whole: true, skin: (p) => { const k = ss(21.6, 18.4, p[2]); return [['head', 1 - k], ['chest', k]]; }, paint: (p, n, i) => { const e = Math.min(...SIDES.map((s) => Math.hypot(...sub(p, EYES[s].at)))); return under(0.1 * ss(2, -6, p[1]) + 0.3 * ss(3.6, 2.6, e) + 0.4 * ss(7, 3, Math.hypot(...sub(p, FACE))))(p, n, i); } });
  // away from the middle of the face on every side; on the crown it lies back, at the back it falls
  const flow = (p) => { const d = unit(sub(p, FACE)); const g = ss(-7.5, 5, p[1]) * ss(37, 29, p[2]) + 0.25 * ss(1, 6, p[1]); const low = ss(24, 19, p[2]); const h = 0.2 * Math.sin(p[2] * 0.7 + p[0] * 0.5); return add(mul(d, 1 - 0.7 * Math.min(1, g)), [h * g, 0.42 * g * (1 - low), -1.15 * g - 0.8 * low]); };
  const free = (p) => Math.min(...SIDES.map((s) => Math.hypot(...sub(p, EYES[s].at))));
  const seeds = []; const inner = []; sphere(270, R).forEach((d) => { const p = hitFrom(f, [0, -0.6, 26.8], d, 14); if (!p || p[2] < 16.4) return; const e = free(p); if (e < 2.75) return; const r = Math.hypot(...sub(p, FACE)); if (r > 5.0) seeds.push(p); });
  for (const [r, n] of [[0.5, 6], [1.3, 10], [2.4, 15], [3.6, 20], [4.8, 24]]) for (let i = 0; i < n; i++) { const a = ((i + 0.5 * r) / n) * Math.PI * 2 + 0.2 * R(); const p = snap(f, snap(f, [FACE[0] + Math.sin(a) * r, FACE[1] + 0.1 * r, FACE[2] + Math.cos(a) * r])); if (free(p) > 2.6) inner.push(p); }
  const clear = (p, L) => { const e = free(p); const d = flow(p); const to = SIDES.map((s) => { const v = sub(EYES[s].at, p); return dot(unit(v), unit(d)) > 0.55 ? Math.hypot(...v) - 2.5 : 99; }); return Math.max(1.1, Math.min(L, ...to, e < 3.4 ? 3.4 : 99)); };   // hair stops short of an eye
  const T = (p) => 0.05 + 0.2 * ss(9, 2, Math.hypot(...sub(p, FACE))) + 0.08 * ss(1, -5, p[1]) - 0.08 * ss(2, 8, p[1]);
  fibres(S, 'face fur', f, R, inner, { flow, L: (p, r) => clear(p, 4.6 + 2.2 * r), W: (p, r) => 0.42 + 0.16 * r, lift: 0.08, wave: 0.12, hug: 0.95, sink: 0.2, thick: 0.28, skin: hairW, tone: (p) => T(p) - 0.04, base: 0.62 });
  const on = merged(f, bodyF, 1.6);   // the hair runs on over nape and shoulders: no hem
  for (let i = 0; i < 22; i++) { const a = ((i + 0.6 * R()) / 22) * Math.PI * 2; const p = hitFrom(on, [0, 0.4, 20.4 + 2.4 * (R() - 0.5)], [Math.sin(a), -Math.cos(a), 0], 12); if (p && p[1] > -5.6) seeds.push(p); }
  fibres(S, 'hair', on, R, seeds, { flow, L: (p, r) => clear(p, 8.0 + 4.0 * r + 3.0 * r * r * ss(-3, 3, p[1])), W: (p, r) => 0.66 + 0.26 * r, lift: 0.38, hug: 0.82, wave: 0.55, n: 1, seg: 5, steps: 6, skin: hairW, tone: T });
  // round each eye the fur stands away from it like the rays of a sun
  for (const s of SIDES) { const E = EYES[s]; const rays = []; for (let i = 0; i < 17; i++) { const a = ((i + 0.4 * R()) / 17) * Math.PI * 2; const p = snap(f, snap(f, add(E.at, add(mul(E.axes[0], Math.cos(a) * 2.75), mul(E.axes[2], Math.sin(a) * 2.75))))); if (Math.hypot(...sub(p, FACE)) > 3.4) rays.push(p); } fibres(S, `lashes of fur ${s}`, f, R, rays, { flow: (p) => add(unit(sub(p, E.at)), mul(unit(flow(p)), 0.9)), L: (p, r) => Math.max(1.6, clear(add(p, mul(unit(sub(p, E.at)), 0.8)), 4.2 + 2 * r)), W: (p, r) => 0.55 + 0.2 * r, lift: 0.3, wave: 0.2, hug: 0.85, skin: hairW, tone: T, base: 0.58 }); }
  // the loose ones that fly: off the crown and the back of the head, hooked at the end
  const wild = []; for (const [x, y, z] of [[-2.5, 1, 1], [2.0, 0.5, 1], [5, 2, 0.9], [-5, 2.4, 0.8], [0.4, 3.4, 1], [7, 3, 0.45], [-7, 3, 0.4], [2.6, 5, 0.9], [-2.6, 5, 0.85], [7.4, 2, 0.1], [-7.4, 2, 0.05]]) { const p = hitFrom(f, HC, unit([x, y, z * 7]), 14); if (p) wild.push(p); }
  fibres(S, 'flyaway', f, R, wild, { flow, L: (p, r) => 5.4 + 2.2 * r, W: () => 0.52, lift: 1.7, hug: 0.3, wave: 0.7, seg: 6, steps: 6, skin: hairW, tone: () => -0.14, end: (q) => add(mul(unit(sub(q, HC)), 0.8), [0, 0.25, 0.35]) });
}

function eyes(S) {
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const r = 2.35;
    glassEye(S, `eye ${s}`, E, o, { r: [r, r], depth: 0.8, k: 0.96, rim: { m: 'ink', s: 0.08 }, joint: `eye${s}`, layers: [
      { m: 'white', s: (x, z) => 0.82 - 0.35 * ss(0.4, 1.9, z), at: [0, 0], r: [r * 0.82, r * 0.82] }, { m: 'eye', s: 0.14, at: [-0.16 * o, -0.04], r: [1.62, 1.7] }, { m: 'eye', s: (x, z) => 0.42 + 0.4 * ss(0.3, -1.3, z), at: [-0.16 * o, -0.06], r: [1.42, 1.5] }, { m: 'eye', s: 0.02, at: [-0.16 * o, 0], r: [0.96, 1.04] }, { m: 'white', s: 1, glow: 0.3, at: [-0.62, 0.62], r: [0.46, 0.46] }, { m: 'white', s: 0.85, at: [0.5, -0.66], r: [0.2, 0.2] },
    ] }); lashes(S, HF, E, s, [r, r * 0.9], { w: 0.4, lift: 0.3 });
  }
  if (!process.env.LOOK) mouthDisc(S, MOUTH, [1.15, 0.85], { joint: 'jaw' });
}

/** A little cloud of ramp `m` round `c`, on a joint of its own that keeps it folded away. */
export function puff(S, nm, joint, c, r, tris, seed, m = 'dust') { const f = field(sub(c, [r * 2.1, r * 1.5, r * 2.0]), add(c, [r * 2.1, r * 1.5, r * 2.0]), 0.24); for (let i = 0; i < 7; i++) { const a = i * 2.4 + seed; const k = i ? 0.55 + 0.4 * ((i * 0.38) % 1) : 0; f.add(ell(mul([1.1, 0.8, 0.85], r * (i ? 0.4 + 0.34 * ((i * 0.618) % 1) : 0.8)), add(c, [Math.cos(a) * r * k * 1.25, 0.25 * r * Math.sin(i * 1.7), Math.sin(a) * r * k * 0.7])), i ? 0.55 : 0); }
    S.surface(nm, f, { tris, crease: 0.8, ao: 0.15, error: 0.05, occludes: false, skin: () => [[joint, 1]], paint: (p, n, { cav }) => ({ m, s: 0.6 + 0.26 * dot(n, LIGHT) - 0.6 * cav }) });
}
/** Puffs of dust, until something shakes them out of it. */
function dust(S) {
  if (!process.env.LOOK) { puff(S, 'dust L', 'wispL', J.wisp.L, 2.6, 260, 0.4); puff(S, 'dust R', 'wispR', J.wisp.R, 2.3, 240, 2); puff(S, 'dust T', 'wispT', J.wisp.T, 2.0, 220, 4); }
}
export default { build, J };

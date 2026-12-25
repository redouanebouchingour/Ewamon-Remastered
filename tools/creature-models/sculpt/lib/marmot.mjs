// What Marmug and Marmettle share: a marmot's head (wide, flat, a dark cap, cream cheeks, two teeth in front), and blue enamel ware: turned walls with a white
// rolled rim, flecks laid on one by one, chips where a knock took the enamel off and the steel shows.
// Frame and units as everywhere: Z up, facing -Y, +X its own left, about 40 units tall.
import { DEG, across, add, cone, cross, ell, field, lerp3, mix, mul, rng, ss, sub, unit } from '../../src/sculpt.mjs';
import { disk, line } from '../glowtent.mjs';
import { pushMesh, snap } from './kit.mjs';
import { patch } from './skin.mjs';
import { ballEye, soft } from './snail.mjs';

export const RAMPS = {
  fur: [[0, '#2c140a'], [0.2, '#5c3016'], [0.42, '#935526'], [0.62, '#bd7b3c'], [0.82, '#e0a660'], [1, '#ffd69c']],
  cap: [[0, '#1a0d09'], [0.3, '#38201a'], [0.6, '#5c3a2c'], [0.85, '#835844'], [1, '#ab7c62']],
  cream: [[0, '#8a6446'], [0.25, '#c49c70'], [0.5, '#ecd2a6'], [0.75, '#fbecd0'], [1, '#fffaee']],
  enamel: [[0, '#081232'], [0.2, '#132c6e'], [0.42, '#2150b0'], [0.62, '#3474dc'], [0.82, '#6fa4f6'], [1, '#c6dcff']],
  rim: [[0, '#5a6884'], [0.3, '#9ca9c2'], [0.6, '#dce4ee'], [1, '#ffffff']],
  steel: [[0, '#15171e'], [0.3, '#3a4050'], [0.6, '#6b7486'], [1, '#b8c0ce']],
  rose: [[0, '#6a2a38'], [0.3, '#b4585e'], [0.6, '#e8908a'], [1, '#ffc6b8']],
  white: [[0, '#a8aabc'], [0.5, '#eceaee'], [1, '#ffffff']],
  iris: [[0, '#140907'], [0.2, '#5a280c'], [0.5, '#b2641c'], [0.8, '#eaa23a'], [1, '#ffd27a']],
  ink: [[0, '#0b0910'], [0.6, '#221c28'], [1, '#4a4254']],
  mouth: [[0, '#2c0a14'], [0.5, '#84283a'], [1, '#d86a70']], tongue: [[0, '#8c3038'], [0.6, '#e07070'], [1, '#ffaca0']],
  water: [[0, '#2a7cb0'], [0.4, '#58b0dc'], [0.75, '#a6def4'], [1, '#f2fcff']],
};

// ---- enamel ware ---------------------------------------------------------------------------------------------------------

/** A flat spot of paint on a wall: at `p`, facing `n`, `r` wide, its outline uneven by `rough`. */
export function spot(S, name, { p, n, r, m = 'rim', s = 0.92, k = 7, rough = 0.18, lift = 0.07, seed = 1, skin }) {
  const R = rng(seed); const x = unit(across(Math.abs(n[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], n)); const y = cross(n, x); const c = add(p, mul(n, lift)); const V = [{ p: c, n, m, s, skin: skin(c) }]; const T = [];
  for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2; const q = r * (1 - rough + 2 * rough * R()); const w = add(c, add(mul(x, Math.cos(a) * q), mul(y, Math.sin(a) * q))); V.push({ p: w, n, m, s, skin: skin(w) }); T.push(0, 1 + i, 1 + ((i + 1) % k)); }
  const from = S.M.idx.length; pushMesh(S, name, V, T, 0.1); S.M.occ.push([from, S.M.idx.length]); S.M.keep.push([from, S.M.idx.length]);
}
/** A chip: a dark edge, and steel in it. */
export function chip(S, name, { p, n, r, seed = 2, skin }) {
  spot(S, `${name} edge`, { p, n, r, m: 'steel', s: 0.06, k: 9, rough: 0.2, lift: 0.06, seed, skin }); spot(S, `${name} steel`, { p, n, r: r * 0.76, m: 'steel', s: 0.62, k: 9, rough: 0.2, lift: 0.11, seed, skin });
}
/** Flecks and chips round a turned wall: `at(a, h)` => { p, n } (degrees from the front towards its left, height). */
export function speckle(S, name, at, flecks, chips, skin) {
  for (const [i, [a, h, r]] of flecks.entries()) spot(S, `${name} fleck ${i}`, { ...at(a, h), r, seed: 11 + i, skin });
  for (const [i, [a, h, r]] of chips.entries()) chip(S, `${name} chip ${i}`, { ...at(a, h), r, seed: 31 + i, skin });
}

/** A mug's strap: flat metal bent into an ear, a pad at both ends. */
export function strap(S, name, { pts, w = 1.9, th = 0.85, up, skin }) {
  S.sweep(name, { pts, seg: 26, sides: 10, up, round: 0.75, ao: 0.4, whole: true, width: (t) => w * (1 + 0.28 * (ss(0.10, 0, t) + ss(0.90, 1, t))), thick: (t) => th * (1 - 0.3 * (ss(0.08, 0, t) + ss(0.92, 1, t))), paint: ({ top, side }) => ({ m: 'enamel', s: 0.56 + 0.16 * top - 0.1 * Math.abs(side) }), skin });
}
/** A rolled rim round `c`, its axis A. */
export function rolled(S, name, { c, R, r, A = [0, 0, 1], skin, n = 44, notch = null }) {
  const x = unit(across([1, 0, 0], unit(A))); const y = cross(unit(A), x); const at = (t) => { const a = t * Math.PI * 2; return add(c, add(mul(x, Math.cos(a) * R), mul(y, Math.sin(a) * R))); };
  S.sweep(name, { pts: Array.from({ length: n + 3 }, (_, i) => at((i - 1) / n)), seg: n + 2, sides: 7, up: A, caps: false, ao: 0.3, whole: true, width: () => r, paint: ({ top, p }) => (notch && notch(p) ? { m: 'steel', s: 0.5 + 0.15 * top } : { m: 'rim', s: 0.78 + 0.18 * top }), skin });
}

// ---- the head ------------------------------------------------------------------------------------------------------------

/** Where a head at `c` keeps its parts. */
export const headAt = (c, { eye = [4.75, -7.3, 0.9], ear = [9.0, 1.2, 4.6] } = {}) => { const P = (o, [x, y, z]) => add(c, [o * x, y, z]); return { E: { L: P(1, eye), R: P(-1, eye) }, ear: { L: P(1, ear), R: P(-1, ear) }, mouth: add(c, [0, -10.4, -5.2]) }; };

/**
 * A marmot's head round `c`: `er` the eyes, `lid` how far the lids hang, `frown` tilts them, `jowl` how full the cheeks are, `down` how long the neck is. Joints:
 * head, ear*, stalk* (and the eyes'), smile, mouth, and brow* with `brows`.
 */
export function head(S, { c, er, lid = -52, slant = 14, iris = 60, pupil = 42, jowl = 1, down = 9, brows = false, look = false, gaze = 0.08, seed = 4, neckR = 7.0, tuft = true }) {
  const P = (x, y, z) => add(c, [x, y, z]); const on = () => [['head', 1]]; const H = headAt(c); const j = jowl;
  const f = field(P(-15, -13, -11 - down * 0.4), P(15, 11.5, 11.5), 0.3);
  f.add(ell([10.1, 8.7, 7.6], c)); f.add(ell([8.2, 7.4, 5.0], P(0, 0.4, 3.0)), 2.0);
  for (const o of [1, -1]) {
    f.add(ell([5.3 * j, 4.7 * j, 4.4 * j], P(o * 5.1, -3.8, -3.6)), 2.0);
    // the fur of the cheeks stands out in points
    for (const [x, y, z, dx, dy, dz, r] of [[8.4, -2.6, -2.2, 4.3, 1.2, -1.6, 2.5], [8.0, -2.4, -4.6, 3.9, 0.9, -3.0, 2.3], [6.2, -3.0, -6.4, 2.4, 0.4, -3.2, 2.1], [8.6, 0.6, 0.6, 3.0, 2.2, -0.6, 2.4]]) f.add(cone(P(o * x, y, z), P(o * (x + dx), y + dy, z + dz), r, 0.3), 1.4);
  }
  f.add(cone(P(0, 1.0, -3), P(0, 1.6, -down), neckR, neckR), 2.0);
  const capped = (p) => { const [x, y, z] = sub(p, c); const a = Math.atan2(x, -y); return 3.5 + 0.10 * Math.abs(x) + 0.55 * Math.sin(a * 9 + 1.2 * Math.sin(a * 4 + seed)) - 1.9 * ss(0.9, 2.4, Math.abs(a)) - z; };
  const creamy = (p) => { const [x, y, z] = sub(p, c); return Math.max((Math.hypot(x / 7.7, (z + 4.7) / 4.3) - 1) * 4.0 + 0.4 * Math.sin(Math.atan2(z + 4.7, x) * 11), y + 2.6); };
  const fleck = (p) => soft(p[0] * 1.5, p[1] * 1.5, p[2] * 0.9, 1.5);
  const tone = (p, n, cav, ridge) => 0.56 + 0.16 * n[2] - 0.42 * cav + 0.12 * (ridge - 0.25) - 0.08 * ss(-5, 7, p[1] - c[1]) - 0.12 * ss(0, -0.9, n[2]) + 0.05 * fleck(p);
  S.surface('head', f, { tris: 5200, crease: 1.1, ao: 0.42, whole: true, colour: 1.4, error: 0.025, skin: on, paint: (p, n, { cav, ridge }) => ({ m: capped(p) < -0.6 ? 'cap' : creamy(p) < -0.6 ? 'cream' : 'fur', s: tone(p, n, cav, ridge) + (creamy(p) < -0.6 ? 0.14 : 0) }) });
  patch(S, 'cap', f, P(-12, -10.5, 0.5), P(12, 11.4, 11.5), capped, { h: 0.26, th: 0.24, tris: 1100, crease: 0.9, skin: on, paint: (p, n, { cav, ridge }) => ({ m: 'cap', s: 0.5 + 0.2 * n[2] - 0.35 * cav + 0.12 * (ridge - 0.25) + 0.07 * fleck(p) }) });
  patch(S, 'cheeks', f, P(-12.5, -12, -10.5), P(12.5, -2.2, 0.4), creamy, { h: 0.24, th: 0.24, tris: 1100, crease: 0.9, skin: on, paint: (p, n, { cav }) => ({ m: 'cream', s: 0.72 + 0.12 * n[2] - 0.32 * cav + 0.05 * fleck(p) }) });
  // the crown: hair that was combed once, falling forward and to one side
  if (tuft) for (const [i, [x, y, z, dx, dy, dz, w]] of [[0.2, -2.6, 6.6, 1.2, -4.6, 1.0, 1.7], [2.2, -1.8, 6.5, 3.0, -3.6, 0.9, 1.45], [-1.7, -2.0, 6.7, -0.6, -4.0, 1.5, 1.45]].entries()) S.sweep(`lock ${i}`, { pts: [P(x, y + 1.6, z - 0.9), P(x + dx * 0.3, y + dy * 0.25, z + 1.0 + dz * 0.6), P(x + dx * 0.7, y + dy * 0.72, z + 0.9 + dz * 0.7), P(x + dx, y + dy, z - 0.4 + dz * 0.5)], seg: 9, sides: 7, up: [0, 0, 1], round: 0.7, ao: 0.3, whole: true, width: (t) => w * (1 - t ** 1.8) * (0.7 + 0.5 * ss(0, 0.3, t)) + 0.03, thick: (t) => 0.62 * w * (1 - t ** 1.6) + 0.03, paint: ({ top, t }) => ({ m: 'cap', s: 0.5 + 0.2 * top + 0.12 * t }), skin: on });
  // the muzzle, the nose, the teeth it leads with
  const m = field(P(-6, -14, -8.6), P(6, -5, 1.6), 0.2); for (const o of [1, -1]) m.add(ell([3.2, 2.7, 2.5], P(o * 1.9, -8.2, -3.4)), o > 0 ? 0 : 0.8); m.add(ell([2.4, 2.4, 1.8], P(0, -8.6, -1.6)), 1.0); m.add(ell([2.6, 1.9, 1.5], P(0, -7.7, -5.7)), 0.9);
  S.surface('muzzle', m, { tris: 900, crease: 0.8, ao: 0.3, whole: true, skin: on, paint: (p, n, { cav }) => ({ m: 'cream', s: 0.80 + 0.1 * n[2] - 0.4 * cav - 0.1 * ss(0.1, -0.9, n[2]) }) });
  const ns = field(P(-3, -13.6, -3.2), P(3, -8.8, 1.4), 0.15); ns.add(ell([2.1, 1.3, 1.25], P(0, -10.9, -0.9))); ns.add(ell([0.9, 1.0, 0.9], P(0, -10.8, -1.9)), 0.5);
  S.surface('nose', ns, { tris: 320, ao: 0.1, skin: on, paint: (p, n) => ({ m: 'ink', s: Math.hypot(p[0] - c[0] + 0.7, p[2] - c[2] + 0.2) < 0.46 ? 1 : 0.42 + 0.3 * n[2] }) });
  const at = (x, z) => snap(m, P(x, -13, z), 0.1);
  line(S, 'lip', 'smile', [[0, -2.6], [0, -3.4], [0, -4.1]].map(([x, z]) => at(x, z)), 0.22, 'ink', 0.25);
  for (const o of [1, -1]) line(S, `smile ${o}`, 'smile', [[0, -4.1], [1.1, -4.8], [2.6, -4.8], [4.0, -3.9]].map(([x, z]) => at(o * x, z)), 0.27, 'ink', 0.2);
  for (const o of [1, -1]) { const q = at(o * 1.0, -4.7); S.sweep(`tooth ${o}`, { pts: [add(q, [0, 0.5, 0.6]), add(q, [0, -0.12, -0.6]), add(q, [0, 0.05, -2.3])], seg: 6, sides: 8, up: [0, -1, 0], round: 0.5, ao: 0.1, whole: true, width: (t) => 0.98 * (1 - 0.12 * ss(0.86, 1, t)), thick: 0.42, paint: ({ t, side }) => ({ m: 'white', s: 0.86 + 0.1 * t - 0.45 * ss(0.6, 1, -o * side) }), skin: on }); }
  if (!look) disk(S, 'mouth', m, { at: P(0, -10.4, -5.6), r: [2.5, 2.0], n: 20, rows: 3, lift: 0.12, skin: () => [['mouth', 1]], bands: [[0.55, 'tongue', 0.6], [0.8, 'mouth', 0.3], [1, 'mouth', 0.05]] });
  // whiskers would be noise at this size: three dots a side
  for (const s of ['L', 'R']) {
    const o = s === 'L' ? 1 : -1; ballEye(S, s, { at: H.E[s], r: er, gaze: [o * gaze, -1, -0.02], iris, pupil, cup: 88, lid, slant, look, skinM: 'fur', skinS: 0.58 });
    // small round ears, low on the side
    const e = H.ear[s]; const g = field(add(e, [-4, -3, -3.4]), add(e, [4, 3, 4.6]), 0.2); const D = unit([o * 0.62, -0.28, 0.5]); const u = unit([o * 0.7, 0.1, 0.72]); const F = unit(cross(u, cross([o * 0.25, -1, 0.1], u)));
    const q = (a, b) => add(e, add(mul(u, a), mul(F, b))); g.add(ell([2.7, 1.25, 2.7], q(1.0, 0), [unit(cross(F, u)), F, u])); g.sub(ell([1.9, 1.0, 1.9], q(1.25, 1.0), [unit(cross(F, u)), F, u]), 0.3); g.add(cone(q(-2.0, -0.2), q(0, -0.1), 1.7, 1.5), 0.8); void D;
    const inn = (p) => { const w = sub(p, q(1.25, 0.6)); const d = w[0] * F[0] + w[1] * F[1] + w[2] * F[2]; return d > -0.65 && Math.hypot(...sub(w, mul(F, d))) < 1.75; };
    S.surface(`ear ${s}`, g, { tris: 520, crease: 0.7, ao: 0.4, whole: true, colour: 1.2, skin: () => [[`ear${s}`, 1]], paint: (p, n, { cav }) => (inn(p) ? { m: 'rose', s: 0.6 - 0.25 * cav } : { m: 'fur', s: 0.54 + 0.16 * n[2] - 0.3 * cav }) });
    if (brows) { const b = H.E[s]; const pts = [[-3.6, -er[1] * 0.98, er[2] * 0.72], [-1.2, -er[1] * 1.22, er[2] * 1.05], [1.6, -er[1] * 1.0, er[2] * 1.24], [3.9, -er[1] * 0.2, er[2] * 1.12]].map(([x, y, z]) => add(b, [o * x, y, z])); S.sweep(`brow ${s}`, { pts, seg: 12, sides: 7, up: [0, -1, 0.4], ao: 0.15, whole: true, width: (t) => 1.05 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.84 * t)) ** 0.6 + 0.05, thick: 0.62, paint: ({ top, t }) => ({ m: 'cap', s: 0.4 + 0.15 * top + 0.08 * Math.sin(t * 40) }), skin: () => [[`brow${s}`, 1]] }); }
  }
  return f;
}

/** The ruff: rolls of cream fur that come over a rim like the cream on cocoa. `drops` [[degrees, how far it hangs], …] are the ones that got over it. */
export function froth(S, { c, R, r, n = 12, drops = [], skin, tris = 2600, seed = 3, fill = 0.72 }) {
  const g = rng(seed); const f = field(add(c, [-R - r - 2.6, -R - r - 2.6, -r - 4.4]), add(c, [R + r + 2.6, R + r + 2.6, r + 3]), 0.3);
  f.add(ell([R * fill + r * 0.6, R * fill + r * 0.6, r * 0.9], c));
  for (let i = 0; i < n; i++) { const a = ((i + 0.25 * g()) / n) * Math.PI * 2; const k = mix(0.84, 1.14, g()); f.add(ell([r * k, r * k, r * k * 0.86], add(c, [R * Math.sin(a), -R * Math.cos(a), mix(-0.5, 0.7, g())])), 0.55); }
  for (let i = 0; i < n - 3; i++) { const a = ((i + 0.6) / (n - 3)) * Math.PI * 2; f.add(ell([r * 0.8, r * 0.8, r * 0.7], add(c, [R * 0.72 * Math.sin(a), -R * 0.72 * Math.cos(a), r * 0.62])), 0.5); }
  for (const [a, h, w = 1.5] of drops) { const q = a * DEG; const d = [Math.sin(q), -Math.cos(q), 0]; const rr = R + r * 0.86; f.add(cone(add(c, add(mul(d, rr - 0.7), [0, 0, 0.6])), add(c, add(mul(d, rr + 0.35), [0, 0, -h])), w, w * 0.72), 0.9); }
  S.surface('froth', f, { tris, crease: 1.0, ao: 0.4, whole: true, skin, paint: (p, n, { cav, ridge }) => ({ m: 'cream', s: 0.74 + 0.14 * n[2] - 0.46 * cav + 0.06 * (ridge - 0.25) - 0.08 * ss(0, -0.8, n[2]) + 0.03 * soft(...p, 1.3) }) });
}

/** A bushy tail along `pts`, dark at the end, its hair in rows of points. `w(t)` the half width; `skin(p, { t })`. */
export function brushTail(S, { pts, w, skin, dark = 0.68, seg = 26, tufts = 6, at, seed = 6 }) {
  const R = rng(seed); const tone = (t, top) => { const d = t > dark + 0.03 * Math.sin(top * 9); return { m: d ? 'cap' : 'fur', s: (d ? 0.46 : 0.52) + 0.14 * top - 0.1 * Math.sin(t * 34) * 0.5 }; };
  S.sweep('tail', { pts, seg, sides: 12, up: [1, 0, 0], ao: 0.45, whole: true, width: w, paint: ({ t, a }) => tone(t, Math.cos(a * 2) * 0.6), skin });
  for (let i = 0; i < tufts; i++) for (let k = 0; k < 7; k++) {
    const t = 0.24 + 0.66 * (i / (tufts - 1)); const a = ((k + 0.5 * (i % 2)) / 7) * Math.PI * 2 + 0.3 * R(); const p = at(t); const q = at(Math.min(1, t + 0.02)); const d = unit(sub(q, p)); const x = unit(across([1, 0, 0], d)); const y = cross(d, x); const out = add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); const l = 3.6 + 1.6 * R(); const base = add(p, mul(out, w(t) * 0.72));
    S.sweep(`tuft ${i}.${k}`, { pts: [base, add(base, add(mul(d, l * 0.5), mul(out, 1.0))), add(base, add(mul(d, l), mul(out, 1.15)))], seg: 4, sides: 5, up: out, round: 0.5, caps: false, ao: 0.3, whole: true, width: (u) => 1.25 * (1 - u ** 1.6) + 0.03, thick: (u) => 0.55 * (1 - u ** 1.4) + 0.03, paint: ({ t: u, top }) => { const c = tone(Math.min(1, t + 0.10 * u), 0.4 * top); return { ...c, s: c.s + 0.12 * u - 0.04 }; }, skin: () => skin(base, { t }) });
  }
}

/** A paw of three toes: `c` its middle, toes forward along -Y. */
export function pawField(c, { r = [3.4, 4.4, 2.2], toes = 1.35, reach = 3.2, o = 1 } = {}) {
  const f = field(add(c, [-r[0] - 2.4, -r[1] - reach, -r[2] - 0.6]), add(c, [r[0] + 2.4, r[1] + 2.4, r[2] + 4.2]), 0.24); f.add(ell(r, c)); for (const i of [-1, 0, 1]) f.add(ell([toes, toes * 1.5, toes * 0.95], add(c, [i * r[0] * 0.62 + o * 0.2, -r[1] * 0.82 - (i === 0 ? 0.6 : 0), -r[2] * 0.34])), 0.6); return f;
}
export { lerp3 };

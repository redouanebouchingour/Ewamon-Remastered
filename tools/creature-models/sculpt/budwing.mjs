// Budwing (Dragon / Grass, the first of the grove dragons): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a hatchling that is nearly all head: a broad green skull with a blunt snout, a long smirk of a mouth and big slanted
// orange eyes; cobbles of brown bark over the crown, down the back of the neck and all over the back, the ones along its flanks marked
// with glowing square spirals, two more on the temples; twig antlers; an upright neck of stacked green rings; three pairs of stumpy legs
// with red claws; two little wings of long leaves dipped in red; a stalk at the end of the tail with two leaves and an orange bud.
// The stance is the game's: facing -Y, the body straight back, the tail swung out to its left so the bud shows.
//
// The line's shared parts are exported from here (cobble, runes, quill, antler, eyes): Bloomdrake and Florasage grow out of them, and the
// other dragons of this batch borrow the eyes.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, blade, chainW, leaf, mesh, mouthOf, sideOf, skinBy, snap } from './lib/kit.mjs';

export const RAMPS = {
  skin: [[0, '#1c240c'], [0.2, '#3a4a1a'], [0.4, '#5c742a'], [0.58, '#7e9a3a'], [0.76, '#a2bc52'], [0.9, '#c4d678'], [1, '#e2eeaa']],
  bark: [[0, '#2c1206'], [0.22, '#643012'], [0.45, '#9c5c2c'], [0.65, '#c48446'], [0.84, '#e2aa6c'], [1, '#f6d09a']],
  wood: [[0, '#24120c'], [0.3, '#523020'], [0.6, '#8a5c38'], [0.85, '#b88a58'], [1, '#dab484']],
  leaf: [[0, '#14241a'], [0.25, '#2c4c2a'], [0.5, '#527a34'], [0.75, '#80a844'], [1, '#b4d068']],
  red: [[0, '#5c0f12'], [0.4, '#b02a22'], [0.75, '#e2483a'], [1, '#ff8a6c']],
  rune: [[0, '#1c9c34'], [0.5, '#44dc4c'], [1, '#90ff74']],
  eye: [[0, '#a01c0c'], [0.35, '#e8481a'], [0.65, '#ff8c20'], [0.88, '#ffc23c'], [1, '#ffec94']],
  bud: [[0, '#8c1c0c'], [0.35, '#d8480f'], [0.65, '#f8801c'], [0.88, '#ffb040'], [1, '#ffe08c']],
  ink: [[0, '#0a0f08'], [0.6, '#16220f'], [1, '#3a5228']],
  white: [[0, '#c8b890'], [1, '#fffdf0']],
  bone: [[0, '#b8a078'], [1, '#fff6dc']],
  mouth: [[0, '#4a0c08'], [0.5, '#b0301c'], [1, '#f08058']],
  tongue: [[0, '#a83420'], [1, '#ff9a7c']],
};

// ==== the line's shared parts ==========================================================================================

/**
 * A rounded cobble lying on the skin: `at` its foot, `n` the way out, `up` its long axis, half sizes `a` across and `b` along, `h` high.
 * Returns the surface function (u, v in -1..1) so runes can be laid on it.
 */
export function cobble(S, name, { at, n, up, a, b, h, m = 'bark', tone = 0, skin, seed = 0, sides = 11, square = 3, sink = 0.5 }) {
  const N = unit(n); const Y = across(up, N); const X = cross(Y, N);
  const wob = (t) => 1 + 0.05 * Math.sin(3 * t + seed) + 0.04 * Math.sin(5 * t + seed * 2.3);
  const rho = (u, v) => (Math.abs(u) ** square + Math.abs(v) ** square) ** (1 / square) / wob(Math.atan2(v, u));
  const top = (u, v) => { const r = clamp(rho(u, v)); return h * ((1 - r ** 3.4) ** 0.62) * (1 + 0.1 * Math.sin(u * 2.6 + seed) * Math.cos(v * 2.2 + seed * 1.7)); };
  const P = (u, v, k = 0) => add(at, add(add(mul(X, u * a), mul(Y, v * b)), mul(N, top(u, v) + k)));
  const nrm = (u, v) => { const e = 0.04; const q = unit(cross(sub(P(u + e, v), P(u - e, v)), sub(P(u, v + e), P(u, v - e)))); return dot(q, N) < 0 ? mul(q, -1) : q; };
  const v = []; const T = []; const w = skin(at);
  const put = (u, q, r) => { const nn = r < 0.05 ? N : r > 0.95 ? unit(add(mul(nrm(u * 0.93, q * 0.93), 0.6), mul(unit(add(mul(X, u), mul(Y, q))), 0.8))) : nrm(u, q); const p = r > 0.95 ? add(P(u, q), mul(N, -sink)) : P(u, q); v.push({ p, n: nn, m, s: (r > 0.95 ? 0.06 : r > 0.8 ? 0.36 : 0.68) + 0.24 * nn[2] * (r > 0.95 ? 0.2 : 1) + 0.05 * Math.sin(seed * 5 + u * 7 + q * 5) + tone, ao: 0.4, skin: w }); };
  put(0, 0, 0); const R = [0.5, 0.86, 1];
  for (const r of R) for (let i = 0; i < sides; i++) { const t = (i / sides) * Math.PI * 2 + 0.3; const c = Math.cos(t); const q = Math.sin(t); const k = (r * wob(t)) / (Math.abs(c) ** square + Math.abs(q) ** square) ** (1 / square); put(c * k, q * k, r); }
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; T.push(0, 1 + i, 1 + j); for (let k = 0; k < R.length - 1; k++) { const o = 1 + k * sides; T.push(o + i, o + sides + i, o + sides + j, o + i, o + sides + j, o + j); } }
  if (dot(cross(sub(v[1].p, v[0].p), sub(v[2].p, v[0].p)), N) < 0) for (let t = 0; t < T.length; t += 3) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  mesh(S, name, v, T);
  return (u, q, k = 0) => ({ p: P(u, q, k), n: nrm(u, q) });
}

/** The square spirals: strokes in a -1..1 square. One line each, wound one way: never two hooks turning round a middle. */
export const RUNES = [
  [[[0.62, 0.7], [-0.7, 0.7], [-0.7, -0.7], [0.7, -0.7], [0.7, 0.16], [-0.12, 0.16], [-0.12, -0.12]]],
  [[[-0.7, 0.2], [-0.7, 0.7], [0.7, 0.7], [0.7, -0.7], [-0.4, -0.7], [-0.4, 0.0], [0.16, 0.0]]],
  [[[-0.7, 0.7], [0.7, 0.7], [0.7, -0.7], [-0.7, -0.7], [-0.7, 0.7]], [[-0.13, 0], [0.13, 0]]],
  [[[0.7, -0.2], [0.7, -0.7], [-0.7, -0.7], [-0.7, 0.7], [0.7, 0.7], [0.7, 0.3], [-0.05, 0.3], [-0.05, -0.1]]],
  [[[-0.7, -0.7], [-0.7, 0.7], [0.7, 0.7], [0.7, -0.4], [-0.12, -0.4], [-0.12, 0.12]]],
];
/** Strokes of light with square ends and corners: `at(u, v)` gives { p, n } on whatever they lie on. */
export function runes(S, name, lines, { at, size = 0.6, w = 0.12, lift = 0.07, m = 'rune', glow = 0.3, s = 0.62, skin, cut = 2, aspect = 1 }) {
  const v = []; const T = [];
  const put = (x, y) => { const q = at(x * size, y * size); v.push({ p: add(q.p, mul(q.n, lift)), n: q.n, m, s, glow, ao: 0, skin: skin(q.p) }); };
  for (const l of lines) for (let i = 0; i + 1 < l.length; i++) {
    const [a, b] = [l[i], l[i + 1]]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; const k = w / size; const n = Math.max(1, Math.round(cut * L)); const o = v.length;
    for (let j = 0; j <= n; j++) { const t = -k + ((L + 2 * k) * j) / n; for (const e of [-1, 1]) put(a[0] + d[0] * t - d[1] * e * k * aspect, a[1] + d[1] * t + d[0] * e * k * aspect); }
    for (let j = 0; j < n; j++) { const q = o + j * 2; T.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  }
  for (let t = 0; t < T.length; t += 3) if (dot(cross(sub(v[T[t + 1]].p, v[T[t]].p), sub(v[T[t + 2]].p, v[T[t]].p)), v[T[t]].n) < 0) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  mesh(S, name, v, T, { ghost: true });
}
/** A patch of a field's skin as a -1..1 square of half size `r` round `c`, `up` its v axis. */
export const patchOn = (f, c, up, r) => { const c0 = snap(f, c); const n = f.grad(...c0, 0.8); const Y = across(up, n); const X = cross(Y, n); return (u, v) => { const p = snap(f, add(c0, add(mul(X, u * r), mul(Y, v * r)))); return { p, n: f.grad(...p, 0.5) }; }; };

/**
 * One long leaf of a wing: a keeled blade from `root` to `tip`, a dark midrib, its tip dipped in `dip` from share `from` on and along one
 * edge (`edge` = 1 or -1, 0 for none) a little earlier. `face` is the way its front looks.
 */
export function quill(S, name, { root, tip, bow = [0, 0, 0], W, face, skin, m = 'leaf', dip = 'red', from = 0.72, edge = 1, tone = 0, seg = 8, T = 0.16, notch = 0, wide = 0.45 }) {
  const cuts = [0, 0.2, 0.42, 0.58, from - 0.012, from + 0.012, 0.88, 1]; while (cuts.length > seg + 1) cuts.splice(2, 1);
  const prof = (t) => (t < wide ? mix(0.42, 1, ss(0, wide, t)) : 1 - ((t - wide) / (1 - wide)) ** 1.8) + 0.004;
  const jag = (t, e) => 1 - notch * (e ? 1 : 0.6) * (Math.abs(t - from) < 0.03 ? (t < from ? 0 : 0.8) : 0);
  blade(S, name, {
    pts: [0, 0.33, 0.66, 1].map((t) => add(lerp3(root, tip, t), mul(bow, Math.sin(Math.PI * t)))), up: face, wl: (t) => W * prof(t) * jag(t, edge < 0), wr: (t) => W * prof(t) * jag(t, edge > 0), thick: (t) => W * T * 2 * (1 - 0.7 * t),
    xs: [-1, -0.62, -0.07, 0.07, 0.62, 1], hs: [0, 0.6, 1, 1, 0.6, 0], seg: cuts.length - 1, ease: (u) => cuts[Math.round(u * (cuts.length - 1))], ao: 0.35, skin,
    paint: ({ t, k, face: f }) => {
      const rim = k === 0 || k === 4; const rib = k === 2; const out = (k - 2) * edge;
      const dark = f < 0 ? 0.08 : 0;
      if (t > from || (out > 1 && t > from - 0.28)) return { m: dip, s: (rib ? 0.36 : rim ? 0.62 : 0.78) - dark + 0.16 * (t - from) };
      return { m, s: (rib ? 0.16 : rim ? 0.44 : k === 1 ? 0.76 : 0.6) - dark + tone - 0.36 * ss(0.34, 0, t) + 0.1 * t };
    },
  });
}

/** A branching twig: `beam` its points, `tines` [[share along the beam, tip, bend], …], thick `r` at the root. */
export function antler(S, name, { beam, tines, r, skin, m = 'wood', tip = 0.32, sides = 7 }) {
  const paint = (k) => ({ t, a, n }) => ({ m, s: mix(0.34, 0.74, k + (1 - k) * t) + 0.16 * n[2] - 0.1 * n[1] + 0.1 * Math.sin(a * 3 + t * 9) });
  const rad = (t) => r * mix(1, tip, t ** 0.85);
  S.sweep(name, { pts: beam, seg: beam.length * 3, sides, up: [0, -1, 0.1], width: (t) => rad(t) * (1 + 0.1 * Math.sin(t * 31)), paint: paint(0), skin, ao: 0.45, bump: (t, a) => 0.07 * Math.sin(a * 2 + t * 22) });
  tines.forEach(([at, end, bend = [0, 0, 0]], i) => {
    const a = spline(beam, at); const r0 = rad(at) * 0.8;
    S.sweep(`${name} tine ${i}`, { pts: [a, add(lerp3(a, end, 0.5), bend), end], seg: 5, sides: 6, up: [0, -1, 0.1], width: (t) => mix(r0, r * 0.26, t), paint: paint(at), skin, ao: 0.45 });
  });
}

/**
 * Both eyes' frames { L: { at, axes }, R }: `at` the left eye in the head's own numbers, `out` the way it looks, `tilt` how far (degrees) its
 * outer corner is pulled up. Axes: x to the creature's left, y into the head, z up along the lids.
 */
export function eyeFrames(place, at, out, tilt = 0) {
  const y = unit(mul(out, -1)); const z0 = across([0, 0, 1], y); const x0 = cross(y, z0); const c = Math.cos(tilt * DEG); const q = Math.sin(tilt * DEG);
  const local = { at, axes: [add(mul(x0, c), mul(z0, q)), y, add(mul(z0, c), mul(x0, -q))] };
  const Y = place.n(y); const Z = unit(place.n(local.axes[2])); const flipX = (v) => [-v[0], v[1], v[2]];
  const p = place.p(at); const L = { at: p, axes: [cross(Y, Z), Y, Z] }; const yr = flipX(Y); const zr = flipX(Z);
  return { L, R: { at: flipX(p), axes: [cross(yr, zr), yr, zr] }, local };
}
/** The bulge under an eye, to blend into the head's own field: the lid it shuts behind. In the head's own numbers. */
export const lidOf = (E, [rx, ry, rz], k) => ell([(rx / k) * 1.05, (ry / k) * 0.72, (rz / k) * 1.05], E.local.at, E.local.axes);
/**
 * A pair of eyes as lenses on the joints eyeL / eyeR, everything on them painted, with the shut line (and the happy one) on joints of their own.
 * r = [across, depth, up] in world units; `brow(x)` cuts the lens off along the top (x towards the outer corner); `pupil` 'slit' or 'round'.
 */
export function dragonEyes(S, E, { r: [rx, ry, rz], brow = () => 9, pupil = 'slit', m = 'eye', tris = 420, glow = 0.16, slit = 0.17, happy = true, lift = 0.02, lash = 0.28, look = 0.1, glint = 1, iris = null, white = 'white', rim = 0.1, low = 1 }) {
  const quiet = !!process.env.LOOK;
  for (const s of SIDES) {
    const o = sideOf(s); const place = placeAt(E[s].at, E[s].axes); const b = (x) => Math.min(rz * 1.2, brow((x * o) / rx) * rz);
    const e = field([-rx - 0.5, -ry - 0.4, -rz - 0.5], [rx + 0.5, ry + 0.4, rz + 0.5], Math.max(0.06, rx / 26)); e.add(ell([rx, ry, rz], [0, 0, 0])); e.and({ d: (x, y, z) => (z - b(x)) * 0.85 }, 0.1 * rz);
    S.surface(`eye ${s}`, e, {
      tris, place, ao: 0, occludes: false, whole: true, colour: 2, error: 0.05, skin: () => [[`eye${s}`, 1]],
      paint: (p) => {
        const x = (p[0] * o) / rx; const z = p[2] / rz; const q = Math.hypot(x, z);
        if (q > 1 - rim || p[2] > b(p[0]) - rim * 1.7 * rz) return { m: 'ink', s: 0.12 };
        if (glint && Math.hypot((x + 0.3 - look) / 0.2, (z - 0.26) / 0.24) < glint) return { m: 'white', s: 1, glow: 0.3 };
        const ix = x + look; const iz = z + 0.05;
        if (iris && Math.hypot((ix * rx) / iris[0], (iz * rz) / iris[1]) > 1) return { m: white, s: 0.95 - 0.5 * ss(0.1, 0.9, z) };
        const pu = pupil === 'slit' ? Math.hypot(ix / slit, iz / 0.72) : Math.hypot((ix * rx) / (slit * rx), (iz * rz) / (slit * 1.25 * rx));
        if (pu < 1) return { m: 'ink', s: 0.05 };
        if (glint && Math.hypot((x - 0.34 - look) / 0.12, (z + 0.36) / 0.12) < glint) return { m: 'white', s: 0.95, glow: 0.2 };
        return { m, s: mix(0.12, 0.94, ss(0.55, -0.6 * low, z)) - (iris && Math.hypot((ix * rx) / iris[0], (iz * rz) / iris[1]) > 0.84 ? 0.35 : 0), glow };
      },
    });
    if (quiet) continue;
    // the lines a shut eye shows: they lie on the lid, a hair in front of it
    const on = (x, z) => { const y = -0.72 * ry * 1.02 * Math.sqrt(Math.max(0.04, 1 - (x / (rx * 1.05)) ** 2 - (z / (rz * 1.05)) ** 2)) - lift - 0.06; return place.p([x, y, z]); };
    const line = (nm, pts) => S.sweep(`${nm} ${s}`, { pts: pts.map(([x, z]) => on(x * rx, z * rz)), seg: 12, sides: 6, up: mul(E[s].axes[1], -1), width: (t) => lash * (0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.7), thick: lash * 0.6, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.25 }), skin: () => [[`${nm}${s}`, 1]] });
    line('shut', [[-0.9, 0.12], [-0.45, -0.3], [0, -0.44], [0.45, -0.3], [0.9, 0.12]]);
    if (happy) line('happy', [[-0.86, -0.4], [-0.48, 0.14], [0, 0.36], [0.48, 0.14], [0.86, -0.4]]);
  }
}
/** Where a walk from inside the field at `c` along `d` comes out: the skin there. */
export function out(f, c, d, far = 14) { const u = unit(d); for (let t = 0; t < far; t += 0.05) { const p = add(c, mul(u, t)); if (f.at(...p) > 0) return { p, n: f.grad(...p, f.h * 3) }; } throw new Error(`no way out from ${c}`); }
/** What mouthOf() leaves unpainted of its hollow: gum colour for anything inside the lips. */
export const gums = (mouth, lipZ, yb) => (p, n) => {
  const q = mouth.inside(p, n); if (q) return q.m === 'mouth' && q.s < 0.25 ? { m: 'ink', s: 0.3 } : q;   // the hollow behind the jaw is dark: from below it shows at rest
  return p[1] < yb && p[2] < lipZ(p[0], p[1]) + 0.8 && mouth.lat(p[0], p[1]) < -0.16 && n[2] < 0.35 ? { m: 'mouth', s: 0.45 } : null;
};
/**
 * mouthOf()'s jaw for a long, narrow muzzle: there the hollow comes out through the tapering sides, so its floor is raised towards the walls
 * before the skin is made. `deep` and `yc` as given to mouthOf(), the rest goes to its finish().
 */
export function jawOf(S, mouth, lipZ, { yc, deep, ...o }) {
  const fill = (f) => f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => {
    const dep = lipZ(x, y) + 0.2 - z; const H = mix(deep + 0.2, deep + 0.75, ss(yc - 2, yc + 1, y)); const l = mouth.lat(x, y); const in2 = 1 - Math.sqrt(Math.max(0, 1 - clamp(dep / H) ** 2));
    return Math.max((l + 0.09 + in2 * (y < yc ? 1.8 : 1.1)) * 0.85, 0.26 + 0.46 * ss(0.5, 1.2, -l) - dep, dep - H + 0.02, y - 0.6);
  } }, 0.06);
  mouth.finish({ ...S, surface: (name, f, q) => S.surface(name, name === 'jaw' ? fill(f) : f, q) }, { strips: true, ...o });
}
/** A few good teeth instead of a comb: [side, degrees round the lip, length, thickness, 1 above / 0 below], in the head's own numbers. */
export function fangs(S, mouth, lipZ, H, k, list, { inset = 0.42, m = 'bone', hook = 0 } = {}) {
  list.forEach(([x, th, L, r, top], i) => { const [a, y] = mouth.lipAt(th * x * DEG, inset); const e = top ? -1 : 1; const z = lipZ(a, y) + (top ? 0.2 : -0.1); S.sweep(`fang ${i}`, { pts: [[a, y, z], [a, y - 0.1, z + e * L * 0.6], [a, y + hook, z + e * L]].map((q) => H.p(q)), seg: 3, sides: 6, up: H.n([0, -1, 0]), caps: false, whole: true, ao: 0.1, width: (t) => k * r * (1 - t ** 1.5) + 0.03, paint: ({ t }) => ({ m, s: 0.8 + 0.18 * t }), skin: () => [[top ? 'head' : 'jaw', 1]] }); });
}
/** The same tooth on both sides. */
export const pair = (list) => list.flatMap((q) => [[1, ...q], [-1, ...q]]);
/** Half the width of the field at height z(x, y) and depth y. */
export const halfAt = (f, z, y) => { let x = 0.2; while (x < 12 && f.at(x, y, z(x, y)) < 0) x += 0.03; return x; };

/** A small red claw on a toe: from `a` out along `d`, hooked down to the ground. */
export const claw = (f, a, d, L, r) => { f.add(cone(a, add(add(a, mul(d, L * 0.6)), [0, 0, -0.1 * L]), r, r * 0.72)); f.add(cone(add(add(a, mul(d, L * 0.6)), [0, 0, -0.1 * L]), add(add(a, mul(d, L)), [0, 0, -0.55 * L]), r * 0.72, r * 0.12), 0.08); };

// ==== Budwing ===========================================================================================================

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const PAIRS = { F: [-3.8, 5.0], M: [3.4, 5.0], B: [10.0, 4.5] };
/** Six stumps: { hip, knee, ankle } by name (FL, FR, ML, …), each foot a little off square. */
export const LEG = Object.fromEntries(Object.entries(PAIRS).flatMap(([n, [y, x]], i) => SIDES.map((s) => { const o = sideOf(s); const d = o * (i % 2 ? 0.5 : -0.5); return [`${n}${s}`, { hip: [o * (x - 1.0), y, 7.0], knee: [o * (x + 0.5), y - 0.5 + d * 0.5, 4.3], ankle: [o * (x + 0.7), y + d, 1.9] }]; })));
export const HEAD = { at: [0, -5.2, 24.0], pitch: 0, k: 2.3 };
const headPlace = placeAt(HEAD.at, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], HEAD.k);
export const EYE_R = [3.35, 1.3, 3.0];
export const EYES = eyeFrames(headPlace, [2.25, -2.42, 0.16], [0.52, -0.86, 0.14], 15);
export const TAIL = [[0, 10.8, 7.5], [1.6, 16.2, 6.6], [5.2, 18.6, 6.0], [9.0, 18.4, 7.4], [11.2, 17.6, 10.4]];
export const STALK = [[10.9, 17.7, 9.8], [11.9, 17.3, 12.4], [11.8, 17.0, 15.2]];
export const BUD = [11.7, 16.9, 17.6];
export const TAIL_JOINTS = 3;
export const J = {
  body: [0, 3, 7.6], chest: [0, -3.0, 9.0], head: [0, -3.2, 17.4], jaw: headPlace.p([0, -0.6, -1.5]),
  eye: { L: EYES.L.at, R: EYES.R.at }, wing: { L: [2.8, 0.2, 16.6], R: [-2.8, 0.2, 16.6] }, wing2: { L: [8.6, 3.2, 22.2], R: [-8.6, 3.2, 22.2] },
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92)), bud: STALK[1], twig: { L: headPlace.p([1.7, -0.2, 3.2]), R: headPlace.p([-1.7, -0.2, 3.2]) },
};

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', cone([0, 1.5, 7.6], [0, 12, 7.6], 5.0, 3.8)], ['chest', cone([0, -3.4, 8.6], [0, -3.0, 17.4], 4.9, 4.2)],
  ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, 2.0, 1.9)], [`shin${n}`, cone(l.knee, l.ankle, 1.8, 1.7)], [`foot${n}`, cone(add(l.ankle, [0, 0, -0.4]), add(l.ankle, [0, -1.2, -0.8]), 1.6, 1.5)]]),
];
const bodyW = skinBy(BONES, 1.7);
const trunkOnly = (p) => { const c = ss(3.0, -1.4, p[1]); return [['body', 1 - c], ['chest', c]]; };
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(1212);
  const F = body(S); feet(S); stones(S, F, R); const H = head(S); crownStones(S, H, R); antlers(S);
  for (const s of SIDES) wing(S, s);
  tail(S, R);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

/** The rings of the neck and the belly: 0 at the top of a ring to 1 at its lower lip. */
const ring = ([x, y, z]) => { const q = (z + 0.05 * x * x * 0.6 + 0.12 * Math.max(0, y + 6)) / 2.55; return 1 - (q - Math.floor(q)); };
function body(S) {
  const f = field([-9, -10.6, 0.4], [9, 18.2, 20.6], 0.23);
  f.add(cone([0, -3.4, 8.4], [0, -3.2, 18.4], 5.0, 4.1)); f.add(ell([5.4, 5.0, 4.8], [0, -3.2, 8.2]), 1.6);
  f.add(ell([5.2, 6.2, 4.5], [0, 3.2, 7.8]), 2.2); f.add(ell([4.6, 5.6, 4.1], [0, 9.6, 7.5]), 2.2);
  for (const l of Object.values(LEG)) { f.add(cone(l.hip, l.knee, 2.15, 2.0), 0.7); f.add(cone(l.knee, add(l.ankle, [0, 0, -0.2]), 2.0, 1.75), 0.5); }
  // stacked rings: each one's lower lip stands out over the next
  f.warp([-7, -10, 2.4], [7, 1.5, 19.6], (x, y, z) => { const w = ss(1.0, -3.4, y) * ss(6.6, 5.2, Math.abs(x)) * ss(2.6, 4.4, z); const r = ring([x, y, z]); return w * (0.42 * r ** 1.6 * ss(1.0, 0.9, r) - 0.12); });
  S.surface('body', f, {
    tris: 3800, crease: 0.9, ao: 0.42, whole: true, colour: 1.1, skin: bodyW,
    paint: (p, n, { cav, ridge }) => {
      const front = ss(0.6, -2.6, p[1]) * ss(5.8, 4.6, Math.abs(p[0])) * ss(2.6, 3.8, p[2]); const r = ring(p);
      const s = 0.62 + 0.2 * n[2] - 0.7 * cav + 0.18 * (ridge - 0.25);
      const under = Math.max(p[1] > 0.6 && p[1] < 15 && p[2] > 7.2 ? 1 : 0, p[1] > -2.6 && p[2] > 11.6 && p[2] < 19 ? 1 : 0); if (under) return { m: 'bark', s: 0.12 };
      if (front > 0.4) return { m: 'skin', s: 1.0 - 0.5 * r - 0.5 * ss(0.86, 0.96, r) * ss(1, 0.99, r) - 0.5 * ss(0.07, 0, r) - 0.18 * ss(5.5, 3.0, p[2]) - 0.3 * cav * (1 - ss(0.86, 1, r)) };
      return { m: 'skin', s: s + 0.12 * ss(0.3, 0.9, Math.abs(n[0])) * ss(8.5, 4, p[2]) };
    },
  });
  return f;
}

/** Two red toes in front, one to the side, on a stump. */
function feet(S) {
  for (const [n, l] of Object.entries(LEG)) {
    const o = Math.sign(l.ankle[0]); const a = o * 26 * DEG; const c = [l.ankle[0], l.ankle[1], 0];
    const f = field([-2.6, -3.0, -0.3], [2.6, 2.6, 3.2], 0.16); f.add(ell([1.95, 2.1, 1.5], [0, -0.2, 1.1])); for (const x of [-1.05, 0, 1.05]) f.add(ell([0.72, 0.95, 0.8], [x, -1.6 + Math.abs(x) * 0.3, 0.75]), 0.2); f.sub(rbox([5, 5, 2], [0, 0, -2], 0.05), 0.15);
    const g = field([-2.6, -4.2, -0.2], [2.6, -0.8, 1.8], 0.11); for (const x of [-1.05, 0, 1.05]) claw(g, [x, -2.1 + Math.abs(x) * 0.3, 0.8], unit([x * 0.18, -1, 0]), 1.5, 0.5);
    const place = placeAt(c, [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]]); const skin = (p) => { const w = ss(2.9, 1.5, p[2]); return [[`shin${n}`, 1 - w], [`foot${n}`, w]]; };
    S.surface(`foot ${n}`, f, { tris: 190, place, skin, ao: 0.4, crease: 0.6, paint: (p, m, { cav }) => ({ m: 'skin', s: 0.54 - 0.7 * cav + 0.16 * m[2] }) });
    S.surface(`claws ${n}`, g, { tris: 90, place, skin, ao: 0.2, paint: (p, m) => ({ m: 'red', s: 0.74 + 0.2 * m[2] }) });
  }
}

/** The cobbles over the back and down the neck, the big ones along the flanks marked with spirals. */
function stones(S, f, R) {
  const jit = (a) => (R() * 2 - 1) * a; let k = 0;
  const lay = (c, d, up, a, b, h, rune = -1) => { const { p, n } = out(f, c, d); const i = k++; const q = cobble(S, `stone ${i}`, { at: add(p, mul(n, -0.18)), n, up, a: a * (1.06 + jit(0.05)), b: b * (1.1 + jit(0.05)), h: h * (1 + jit(0.12)), seed: i * 1.7, tone: jit(0.05) - 0.03, skin: trunkOnly }); if (rune >= 0) runes(S, `rune ${i}`, RUNES[rune], { at: (u, v) => q(d[0] < 0 ? -u : u, v), size: 0.62, w: 0.115, skin: trunkOnly }); };
  // rows across the back: [y, the angles over from the top, half length along the body]
  const rows = [[2.0, [-88, -46, 0, 46, 88], 1.6], [5.0, [-92, -56, -19, 19, 56, 92], 1.6], [8.0, [-88, -44, 0, 44, 88], 1.6], [10.9, [-90, -50, -17, 17, 50, 90], 1.55], [13.6, [-72, -24, 24, 72], 1.45]];
  rows.forEach(([y, as, b], r) => { const c = [0, y, 7.8]; const wide = [2.2, 2.1, 2.2, 1.85, 1.75][r]; as.forEach((a) => { const d = [Math.sin(a * DEG), 0, Math.cos(a * DEG)]; const flank = Math.abs(a) > 60; lay(c, d, [0, -1, 0], wide * (flank ? 1.0 : 0.94), b, flank ? 0.95 : 1.05, flank && r < 4 ? (r + (a > 0 ? 0 : 2)) % 5 : -1); }); });
  // up the back of the neck: [z, the angles round from straight back, half height]
  [[13.3, [-88, -48, 0, 48, 88], 1.35], [15.6, [-70, -23, 23, 70], 1.3], [17.8, [-86, -44, 0, 44, 86], 1.25]].forEach(([z, as, b], r) => as.forEach((a) => { const d = [Math.sin(a * DEG), Math.cos(a * DEG), 0]; const flank = Math.abs(a) > 60; lay([0, -3.2, z], d, [0, 0, 1], flank ? 1.55 : 1.7, b, 0.95, flank ? (r + (a > 0 ? 1 : 3)) % 5 : -1); }));
}

const lipZ = (x) => -1.62 + 0.035 * x * x;                       // a long smirk, its corners up
function head(S) {
  const f = field([-4.8, -6.4, -3.7], [4.8, 4.2, 4.2], 0.115);
  f.add(ell([3.5, 3.15, 2.95], [0, 0.2, 0.5])); f.add(ell([3.45, 2.7, 1.75], [0, -0.7, -0.95]), 1.0);          // a wide skull, wider cheeks
  f.add(ell([2.55, 2.0, 1.45], [0, -2.9, -1.05]), 1.3); f.add(ell([1.9, 1.2, 0.95], [0, -4.0, -0.75]), 0.9);     // the blunt snout
  f.add(cone([0, -1.6, 1.5], [0, -4.2, 0.0], 1.35, 0.95), 1.0);                                                  // its bridge
  f.add(both(cone([0.95, -3.1, 1.12], [3.0, -1.35, 2.1], 0.3, 0.34)), 0.6);                                   // the brows
  f.add(both(ell([0.42, 0.4, 0.3], [0.78, -4.85, -0.42])), 0.35);
  f.add(both(lidOf(EYES, EYE_R, HEAD.k)), 0.18);
  f.sub(both(ell([0.15, 0.3, 0.12], [0.8, -5.2, -0.36], [unit([1, 0.5, 0.5]), unit([-0.4, 1, 0]), unit([-0.5, -0.2, 1])])), 0.08);
  const yc = -1.75; const xc = halfAt(f, lipZ, yc) - 0.14;
  const mouth = mouthOf(f, { lipZ, xc, yc, yb: 0.2, deep: 1.3 }); mouth.carve(); const gum = gums(mouth, lipZ, 0.2);
  S.surface('head', f, {
    tris: 4200, place: headPlace, whole: true, crease: 0.55, ao: 0.32, error: 0.02, colour: 1.4, skin: headW,
    paint: (p, n, { cav, ridge }) => {
      const inn = gum(p, n); if (inn) return inn;
      const a = Math.abs(p[0]); if (Math.hypot((a - 0.8) / 0.2, (p[1] + 5.05) / 0.3, (p[2] + 0.38) / 0.13) < 1) return { m: 'ink', s: 0.2 };
      const brow = ss(1.0, 0.4, Math.hypot((a - 2.1 - 0.1 * p[1]) / 1.5, (p[2] - 1.75 - 0.2 * (a - 2)) / 0.55)) * ss(0, -1, p[1]); const nose = ss(1.4, 0.3, Math.hypot(a / 1.5, (p[2] + 0.15) / 0.8)) * ss(-2.6, -3.6, p[1]);
      // a scowl's wrinkles over the snout
      const fold = p[1] < -1.6 && p[2] > 0.25 && a < 1.5 ? 0.13 * ss(0.8, 1, Math.sin((p[2] - 0.35 * a) * 6.5)) : 0;
      return { m: 'skin', s: 0.6 + 0.17 * n[2] + 0.17 * brow + 0.2 * nose - 0.8 * cav + 0.2 * (ridge - 0.25) - fold - 0.1 * ss(-1.2, -2.6, p[2]) - 0.12 * ss(1.0, 3.0, p[1]) };
    },
  });
  jawOf(S, mouth, lipZ, { yc, deep: 1.3, place: headPlace, fur: 'skin', tone: 0.6, tris: 700, chin: [[ell([1.7, 1.2, 0.6], [0, -3.4, -2.25]), 0.5]] });
  dragonEyes(S, EYES, { r: EYE_R, brow: (x) => 0.6 + 0.4 * x, slit: 0.14, lash: 0.3 });
  // milk teeth: two fangs above, two nubs below, and one of them peeping out of the smirk
  fangs(S, mouth, lipZ, headPlace, HEAD.k, [[1, 24, 0.62, 0.2, 1], [-1, 24, 0.8, 0.22, 1], [1, 38, 0.42, 0.17, 0], [-1, 38, 0.42, 0.17, 0]]);
  return f;
}

function crownStones(S, f, R) {
  const jit = (a) => (R() * 2 - 1) * a; const H = headPlace; let k = 0;
  const lay = (c, d, up, a, b, h) => { const { p, n } = out(f, c, d); const i = k++; cobble(S, `crown ${i}`, { at: H.p(add(p, mul(n, -0.08))), n: H.n(n), up, a: a * (1 + jit(0.06)), b: b * (1 + jit(0.06)), h: h * (1 + jit(0.1)), seed: 40 + i * 2.1, tone: jit(0.05), skin: headW, sides: 12 }); };
  // over the crown and down the back of the skull: [degrees back from straight up, the x of each, half sizes]
  const c = [0, 0.2, 0.4];
  [[-34, [0], 1.9, 1.75], [-6, [-1.0, 1.0], 1.9, 1.8], [24, [-1.95, 0, 1.95], 1.95, 1.9], [54, [-2.5, -0.9, 0.9, 2.5], 1.8, 1.9], [84, [-2.7, -0.95, 0.95, 2.7], 1.9, 1.85], [114, [-1.85, 0, 1.85], 1.95, 1.7]].forEach(([deg, xs, a, b]) => xs.forEach((x) => { const d = [x * 0.29, Math.sin(deg * DEG), Math.cos(deg * DEG)]; lay(c, d, H.n([0, Math.cos(deg * DEG), -Math.sin(deg * DEG)]), a, b, 1.15); }));
  for (const o of [1, -1]) for (const [i, [q, r]] of [[[3.6, 0.55, 1.35], 0.62], [[3.6, 0.35, -0.35], 0.66]].entries()) { const at = patchOn(f, [o * q[0], q[1], q[2]], [0, 0, 1], r); runes(S, `temple ${o}${i}`, RUNES[i ? 0 : 2], { at: (u, v) => { const g = at(o < 0 ? -u : u, v); return { p: H.p(g.p), n: g.n }; }, size: 1, w: 0.17, lift: 0.08, skin: headW }); }
}

function antlers(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (l) => l.map((q) => headPlace.p([q[0] * o, q[1], q[2]])); const sk = (p) => { const w = ss(30.2, 32.2, p[2]); return [['head', 1 - w], [`twig${s}`, w]]; };
    antler(S, `antler ${s}`, { beam: X([[1.6, -0.5, 2.6], [1.95, -0.4, 3.8], [2.7, -0.2, 4.7], [2.9, -0.1, 5.8], [2.75, -0.1, 7.0]]), tines: [[0.52, ...X([[4.3, -0.1, 5.2]]), [0.2, 0, -0.35]], [0.66, ...X([[1.95, -0.35, 6.0]])]], r: 1.02, skin: sk });
    const e = X([[4.0, -0.1, 5.05]])[0]; S.sweep(`antler twig ${s}`, { pts: [e, add(e, [o * 0.5, 0, 1.4]), add(e, [o * 0.35, 0, 2.7])], seg: 4, sides: 6, up: [0, -1, 0], width: (t) => mix(0.5, 0.26, t), ao: 0.4, paint: ({ t, n }) => ({ m: 'wood', s: 0.6 + 0.2 * t + 0.1 * n[2] }), skin: sk });
  }
}

/** A frond of five long leaves, up and out behind the head. */
function wing(S, s) {
  const o = sideOf(s); const X = (p) => [p[0] * o, p[1], p[2]]; const r = J.wing.L; const face = X(unit([0.25, -1, 0.15]));
  const sk = (p) => { const w = ss(0.5, 2.4, Math.abs(p[0]) - 1.6); const f = ss(-1.6, 2.6, (Math.abs(p[0]) - J.wing2.L[0]) * 0.75 + (p[2] - J.wing2.L[2]) * 0.65); return [['chest', 1 - w], [`wing${s}`, w * (1 - f)], [`wing2${s}`, w * f]]; };
  [[[0.6, 0.2, 0.8], [15.0, 6.2, 14.2], 2.5, 1.6, 0.76], [[1.4, 0.5, 0.6], [16.4, 6.6, 9.2], 2.45, 0.9, 0.78], [[1.6, 0.7, 0.0], [15.0, 6.4, 4.4], 2.15, 0.2, 0.78], [[1.3, 0.9, -0.6], [11.8, 5.8, 0.6], 1.75, -0.4, 0.8], [[0.4, 1.0, 1.4], [10.0, 5.4, 15.4], 1.9, 1.5, 0.8]].forEach(([a, b, W, up, from], i) =>
    quill(S, `quill ${s}${i}`, { root: X(add(r, a)), tip: X(add(r, b)), bow: X([-0.5 * up, -0.4, 1.1 * up]), W, face: add(face, [0, 0, (2 - i) * 0.08]), skin: sk, edge: o, from, tone: i === 4 ? -0.12 : 0.04 - 0.04 * i, notch: 0.35 }));
  S.sweep(`wing stem ${s}`, { pts: [[1.4, -0.4, 15.6], [3.6, 0.6, 17.6], [6.6, 2.2, 20.8], [9.6, 3.8, 23.6]].map(X), seg: 9, sides: 7, up: face, width: (t) => 1.25 * (1 - 0.86 * t), ao: 0.5, paint: ({ t, n }) => ({ m: 'leaf', s: 0.3 + 0.26 * t + 0.14 * n[2] }), skin: sk });
}

function tail(S, R) {
  const w = (t) => chainW('tail', TAIL_JOINTS, 'body', t);
  S.sweep('tail', {
    pts: TAIL, seg: 26, sides: 12, up: [0, 0, 1], width: (t) => spline1([3.3, 2.7, 2.2, 1.55, 0.7], t), ao: 0.45, skin: (p, { t }) => w(t),
    bump: (t) => 0.1 * ss(0.5, 1, (t * 8) % 1), paint: ({ t, n }) => { const r = (t * 8) % 1; return { m: 'skin', s: 0.58 + 0.2 * n[2] - 0.16 * r - 0.22 * ss(0.14, 0, r) }; },
  });
  // cobbles dwindling along the top of the tail
  for (let i = 0; i < 7; i++) for (const k of i < 5 ? [1, -1] : [0]) { const t = 0.1 + i * 0.115; const c = spline(TAIL, t); const tan = unit(sub(spline(TAIL, t + 0.02), spline(TAIL, t - 0.02))); const sd = unit(cross(tan, [0, 0, 1])); const n = unit(add([0, 0, 1], mul(sd, k * 0.72))); const r = spline1([3.3, 2.7, 2.2, 1.55, 0.7], t); cobble(S, `tail stone ${i}${k}`, { at: add(c, mul(n, r * 0.86)), n, up: tan, a: r * (k ? 0.52 : 0.62), b: 1.35 - 0.08 * i, h: 0.75 - 0.04 * i, seed: 90 + i * 3 + k, tone: (R() - 0.5) * 0.1, sides: 9, skin: () => w(t) }); }
  const bw = (p) => { const f = ss(11.2, 13.4, p[2]); return [['tail3', 1 - f], ['bud', f]]; };
  S.sweep('stalk', { pts: STALK, seg: 8, sides: 7, up: [0, -1, 0], width: (t) => 0.72 - 0.18 * t, ao: 0.4, paint: ({ t, a }) => ({ m: 'wood', s: 0.42 + 0.12 * Math.sin(a) + 0.2 * t }), skin: bw });
  [[[3.1, -0.5, 0.9], 1.1], [[-3.0, -0.6, 0.7], 1.1], [[0.4, 2.4, 0.4], 0.9]].forEach(([d, W], i) => { const r = add(STALK[2], [0, 0, 0.1]); leaf(S, `bud leaf ${i}`, { root: r, tip: add(r, d), W, bow: [0, 0, -0.5], face: [0, -0.3, 1], skin: bw, m: 'leaf', tone: 0.12 }); });
  // the bud: an egg of folded petals, light at the heart of each
  const f = field(sub(BUD, [3, 3, 3.2]), add(BUD, [3, 3, 3.8]), 0.15); f.add(ell([2.05, 2.05, 2.2], BUD)); f.add(cone(BUD, add(BUD, [0.1, 0, 2.7]), 1.5, 0.35), 0.7);
  const petal = (p) => { const a = Math.atan2(p[0] - BUD[0], p[1] - BUD[1]) + 0.32 * (p[2] - BUD[2]); return Math.abs((((a / (Math.PI * 2)) * 5) % 1 + 1) % 1 - 0.5) * 2; };
  f.warp(f.lo, f.hi, (x, y, z) => -0.3 * petal([x, y, z]) ** 6);
  S.surface('bud', f, { tris: 700, ao: 0.2, crease: 0.4, skin: bw, colour: 1.4, paint: (p, n, { cav }) => { const q = petal(p); return { m: 'bud', s: 0.7 - 0.45 * q ** 3 + 0.16 * ss(-1, 1.6, p[2] - BUD[2]) - 0.3 * cav + 0.1 * n[2], glow: 0.12 * (1 - q) }; } });
}

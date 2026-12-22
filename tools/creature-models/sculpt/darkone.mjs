// Darkone (Dark / Ghost, first of its line): a little shadow that peeps out of a collar of teeth. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a black shell of a hood, open to the front, its rim set with broad white fangs that lean in towards the face, blood red between them;
// in it a small dark head with a pointed chin and one big red eye, the other under a plume of blue fire that falls over the brow and streams up in an S, its
// tip to the left; round shoulders with a wisp of blue on each; thin arms, big hanging claws that each pinch a drop of fire; a ragged skirt, a torn
// lappet of it curling up behind on its left; under the skirt no legs but a mist of blue fire that ends in a point. The back is the plain black shell
// with a red edge along its top.
// The stance is the game's: facing -Y, afloat on the tip of its mist.
//
// This file also holds what the ghosts of this batch share: licks of fire, torn cloth, clawed hands, a skin that splits along a zigzag.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, pastBend, sideOf, snap } from './lib/kit.mjs';
import { dragonEyes, eyeFrames, glassEye, lidOf } from './lib/kit2.mjs';
import { skinOf } from './lib/skin.mjs';

// ---- what the ghosts share ----------------------------------------------------------------------------------------------

export const ID = { p: (v) => v, n: (v) => v };
export const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const on = (j) => () => [[j, 1]];
/** A pair of eyes on a head given as blended masses (skinOf): `x`, `z` where, `k` how far proud, `tilt` the outer corner up. */
export const eyesOn = (mass, x, z, tilt = 0, k = 0) => { const f = skinOf(mass).front(x, z, k); return eyeFrames(ID, f.p, f.n, tilt); };

/**
 * dragonEyes() with a shut line of its own: short and flat, the outer corner lowest, so two of them never make a grin (`lashes` for a single eye, which
 * would still read as a mouth). `one`: only the left eye. `glass`: a glassEye() of discs instead, { depth, k, lid, layers(o) }. Ink on dark skin does not show: such a creature's 'ink' ramp turns to an ember from 0.25 on.
 */
export function eyePair(S, E, { one = false, lashes = false, lash = 0.28, line = 1, glass = null, ...o }) {
  const [rx, ry, rz] = o.r; if (glass) { for (const s of one ? ['L'] : SIDES) glassEye(S, `eye ${s}`, E[s], sideOf(s), { r: [rx, rz], depth: ry, joint: `eye${s}`, ...glass, layers: glass.layers(sideOf(s)) }); } const skip = (fn) => (n, ...a) => (n.startsWith('shut') || (one && n.endsWith(' R')) ? 0 : fn(n, ...a));
  if (!glass) dragonEyes({ ...S, surface: skip(S.surface), sweep: skip(S.sweep) }, E, { lash, ...o });
  if (process.env.LOOK) return;
  for (const s of one ? ['L'] : SIDES) {
    const q = sideOf(s); const place = placeAt(E[s].at, E[s].axes); const at = ([x, z]) => place.p([x * q * rx, -0.76 * ry * Math.sqrt(Math.max(0.04, 1 - (x / 1.05) ** 2 - (z / 1.05) ** 2)) - 0.1, z * rz]);
    const draw = (n, pts, w, j = 'shut') => S.sweep(`${j} ${s}${n}`, { pts: pts.map(at), seg: n ? 3 : 10, sides: 6, up: mul(E[s].axes[1], -1), width: (t) => w * (n ? 1 - 0.7 * t : 0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.6, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.25 }), skin: on(`${j}${s}`) });
    if (glass) draw('', [[-0.8, -0.36], [-0.45, 0.12], [0, 0.3], [0.45, 0.12], [0.8, -0.36]], lash, 'happy');
    draw('', [[-0.74 * line, -0.08], [-0.25 * line, -0.2], [0.3 * line, -0.26], [0.8 * line, -0.3]], lash);
    if (lashes) [[-0.42, -0.18, -0.5, -0.56], [0.12, -0.24, 0.12, -0.68], [0.62, -0.29, 0.74, -0.66]].forEach(([a, b, c, d], i) => draw(`.${i + 1}`, [[a, b], [c, d]], lash * 0.8));
  }
}

/**
 * Tongues that melt into one another: `list` of { pts, r: [root ... tip], k }. Adds them to `f` (or makes the field: `h` its voxel) and returns
 * { f, find }: find(p) = { t: how far along its own tongue, w: which, c: -1..1 across it as seen from the front }.
 */
export function licks(list, { f = null, h = 0.25, soft = 1, N = 12, pad = 0.6, soften = 0.45 } = {}) {
  const L = list.map(({ pts, r }) => Array.from({ length: N + 1 }, (_, i) => ({ p: spline(pts, i / N), r: Math.max(0.045, spline1(r, i / N)) })));
  if (!f) { const A = L.flat(); f = field([0, 1, 2].map((i) => Math.min(...A.map((a) => a.p[i] - a.r)) - pad - h), [0, 1, 2].map((i) => Math.max(...A.map((a) => a.p[i] + a.r)) + pad + h), h); }
  L.forEach((q, j) => { for (let i = 0; i < N; i++) f.add(cone(q[i].p, q[i + 1].p, q[i].r, q[i + 1].r), i < 2 ? soft : (list[j].k ?? 0.3)); });
  const find = (p) => {
    // the nearest point of every tongue, shared out softly, so no colour jumps where two of them meet
    const O = L.map((q) => { let m = 1e9; let o = null; for (let i = 0; i < N; i++) { const a = q[i]; const b = q[i + 1]; const d = sub(b.p, a.p); const k = clamp(dot(sub(p, a.p), d) / (dot(d, d) || 1)); const v = sub(p, add(a.p, mul(d, k))); const r = mix(a.r, b.r, k); const e = len(v) - r; if (e < m) { m = e; o = [e, (i + k) / N, v, d, r]; } } return o; });
    const m = Math.min(...O.map((o) => o[0])); let sum = 0; let t = 0; let c = 0; let w = 0;
    O.forEach(([e, u, v, d, r], j) => { const g = Math.exp(-(e - m) / soften); if (e === m) w = j; sum += g; t += g * u; c += g * clamp(dot(v, unit(cross(d, [0, 1, 0.01]))) / r, -1, 1); });
    return { t: t / sum, w, c: c / sum };
  };
  return { f, find };
}
/** Fire as a surface: bright in the middle of each tongue, deep at its flanks and tips. */
export function fire(S, name, list, { skin, tris = 900, m = 'fire', top = 0.96, tip = 0.5, edge = 0.4, glow = 0.16, ao = 0, tone = 0, shade = null, ...o }) {
  const { f, find } = licks(list, o);
  S.surface(name, f, { tris, ao, occludes: false, whole: true, colour: 1.4, error: 0.02, crease: 0.9, skin, paint: (p, n, { cav }) => { const q = find(p); const s = top - tip * ss(0.25, 1, q.t) - edge * ss(0.35, 0.95, Math.abs(q.c + 0.15)) - 0.3 * cav + tone + (shade ? shade(p, q) : 0); return { m, s, glow: glow * ss(0.45, 0.9, s) }; } });
  return { f, find };
}

/** Uneven cells round a body between the angles in `V` ([degrees, value]): where in its cell an angle lies (u), how wide it is (w), the values either side. */
export const cells = (V) => (deg) => { const d = ((deg - V[0][0]) % 360 + 360) % 360 + V[0][0]; let i = V.length - 1; while (i > 0 && V[i][0] > d) i--; const next = V[i + 1] ?? [V[0][0] + 360, V[0][1]]; const w = next[0] - V[i][0]; return { u: (d - V[i][0]) / w, w, l: V[i][1], r: next[1], i }; };
/** The folds of one cloth: a crease of its own depth at every angle in `V`, swells between. h its height, gap how deep in a crease, lit the lighter flank. */
export const pleats = (V) => { const at = cells(V); return (deg) => { const { u, w, l, r, i } = at(deg); const e = (x) => Math.exp(-((x * w / 6.5) ** 2)); const gap = l * e(u) + r * e(1 - u); const fine = w > 30 ? 0.14 * Math.sin(u * Math.PI * 2 * Math.round(w / 15) + i) : 0; return { h: Math.sin(Math.PI * u) ** 0.8 * Math.min(0.75, w / 70) + fine - gap, gap, lit: Math.exp(-(((u - 0.32) * w / 7) ** 2)) * ss(10, 24, w) }; }; };
/** A torn edge: rags between the angles in `V` ([degrees, how low its tip hangs]), torn up to `cut` between them. */
export const torn = (V, cut) => { const at = cells(V.map(([a], i) => [a, i])); return (deg) => { const { u, i } = at(deg); const a = V[i][1]; const c = 0.38 + 0.26 * ((i * 0.618) % 1); const x = u < c ? (c - u) / c : (u - c) / (1 - c); const up = typeof cut === 'function' ? cut(i) : cut; return mix(a, up, x ** 1.2); }; };
export const turnOf = (x, y) => Math.atan2(x, -y) / DEG;   // round the body in degrees: 0 ahead, 90 its left

/**
 * A skirt, a gown, a shroud: one cloth hung round an axis. `R` radii from `z0` (the hem) up to `z1`, `mid(z)` its middle, `sy` how flat it is, `V` its pleats,
 * `E` its torn edge ([degrees, z]) up to `cut`, `twist` degrees the folds wander per unit, `th` thickness, `depth` of the folds. paint(p, n, info) with info
 * { deg, k: the fold, edge: how far above its own torn edge, inside }; slit(deg, z, radius) above 0 cuts it open.
 */
export function gown(S, name, { z0, z1, R, mid = () => [0, 0], sy = 0.88, V, E, cut, twist = 0, th = 0.6, depth = 0.7, h = 0.25, tris = 3000, skin, paint, lo, hi, prims = null, top = null, crease = 0.9, colour = 1.2, slit = null, ...o }) {
  const fold = pleats(V); const hem = torn(E, cut); const rad = (z) => spline1(R, clamp((z - z0) / (z1 - z0)));
  const plan = (x, y, z) => { const [cx, cy] = mid(z); return [Math.hypot(x - cx, (y - cy) / sy), turnOf(x - cx, (y - cy) / sy)]; };
  const turned = (x, y, z) => plan(x, y, z)[1] - twist * (z1 - z);
  const shape = (x, y, z) => (plan(x, y, z)[0] - rad(z) - depth * fold(turned(x, y, z)).h * ss(z1, z1 - (z1 - z0) * 0.25, z)) * 0.6;
  const f = field(lo, hi, h);
  f.add({ lo, hi, d: (x, y, z) => { const d = shape(x, y, z); return Math.max(d, -(d + th), (hem(plan(x, y, z)[1]) - z) * 0.5, z - z1, slit ? slit(plan(x, y, z)[1], z, plan(x, y, z)[0]) : -9); } });
  if (prims) prims(f);
  if (top) f.add(top, 0.5);
  S.surface(name, f, { tris, crease, ao: 0.4, whole: true, error: 0.02, colour, skin, ...o, paint: (p, n, q) => { const deg = turned(...p); return paint(p, n, { ...q, deg, k: fold(deg), edge: p[2] - hem(plan(...p)[1]), inside: shape(...p) < -0.6 * th && p[2] < z1 - 0.8 }); } });
  return { f, shape, plan };
}
/** Cloth's shading from its folds. */
export const folded = (m, n, { k, cav, ridge = 0.28 }, more = 0) => ({ m, s: 0.48 + 0.14 * k.h + 0.24 * k.lit - 0.42 * k.gap ** 2 - 0.4 * cav + 0.25 * (ridge - 0.28) + 0.12 * n[2] + more });

/** Weights of a skirt in four parts (`<name>F / B / L / R`), taking over from `top` between the heights z1 and z2. */
export const quarters = (name, top, z1, z2, mid = [0, 0]) => (p) => {
  const k = 0.94 * ss(z1, z2, p[2]); const a = Math.atan2(p[0] - mid[0], -(p[1] - mid[1])); const w = [['F', Math.max(0, Math.cos(a))], ['B', Math.max(0, -Math.cos(a))], ['L', Math.max(0, Math.sin(a))], ['R', Math.max(0, -Math.sin(a))]]; const t = w.reduce((q, x) => q + x[1], 0) || 1;
  return [[top, 1 - k], ...w.map(([j, x]) => [`${name}${j}`, (k * x) / t])];
};

/** A hand's frame, right-handed on both sides: y along the hand, z out of its back. */
export const handAxes = (dir, back) => { const y = unit(dir); const z = across(back, y); return [cross(y, z), y, z]; };
/**
 * A clawed hand in its own frame, x towards the thumb (`o` 1 or -1 mirrors it): `fingers` [[knuckle, joint, tip], ...], a claw on every tip. The fingers follow
 * `grip<s>` past `bend`, the rest `hand<s>`.
 */
export function clawHand(S, s, { at, axes, k = 1, palm = [1.5, 1.6, 0.9], fingers, r = [0.6, 0.5, 0.4], m = 'dark', tone = 0.5, claw = 'claw', clawS = 0.5, long = 1.2, fat = 1, bend = 1.8, tris = 700, h = 0.14, wrist = 0.9, extra = null }) {
  const o = sideOf(s); const X = (p) => [p[0] * o, p[1], p[2]]; const F = fingers.map((q) => q.map(X)); const all = F.flat();
  const f = field([0, 1, 2].map((i) => Math.min(-palm[i], ...all.map((p) => p[i])) - 1.4), [0, 1, 2].map((i) => Math.max(palm[i], ...all.map((p) => p[i])) + 1.4), h);
  f.add(ell(palm, [0, palm[1] * 0.35, 0])); f.add(cone([0, -1.2, 0], [0, 0.4, 0], wrist, wrist * 1.05), 0.5);
  for (const [a, b, c] of F) { f.add(cone(lerp3([0, 0.3, 0], a, 0.45), a, r[0] * 0.95, r[0]), 0.3); f.add(cone(a, b, r[0], r[1]), 0.12); f.add(cone(b, c, r[1], r[2]), 0.12); }
  if (extra) extra(f, o);
  const place = placeAt(at, axes, k); const Y = unit(axes[1]); const skin = (p) => { const g = ss(bend * k - 0.6, bend * k + 0.6, dot(sub(p, at), Y)); return [[`hand${s}`, 1 - g], [`grip${s}`, g]]; };
  S.surface(`hand ${s}`, f, { tris, place, crease: 0.5, ao: 0.4, whole: true, skin, paint: (p, n, { cav, ridge }) => ({ m, s: tone - 0.5 * cav + 0.22 * (ridge - 0.3) + 0.12 * n[2] }) });
  if (claw) F.forEach(([, b, c], i) => { const d = unit(sub(c, b)); const P = [add(c, mul(d, -0.3)), add(c, mul(d, long * 0.5)), add(add(c, mul(d, long)), [0, 0, -0.3 * long])]; S.sweep(`claw ${s}${i}`, { pts: P.map(place.p), seg: 4, sides: 6, up: place.n([0, 0.2, 1]), caps: false, whole: true, ao: 0.2, width: (t) => r[2] * 1.05 * k * fat * (1 - t ** 1.6) + 0.02, paint: ({ t, top }) => ({ m: claw, s: clawS + 0.2 * top + 0.12 * t }), skin }); });
}
/** An arm: shoulder, elbow, wrist, the radii at each; inside |x| < `inner` its root belongs to the joint `base`. */
export function limb(S, s, { a, b, c, r, base = null, inner = 0, m = 'dark', tone = 0.44, tris = 600, prims = null, h = 0.2, paint = null, root = `arm${s}`, soft = 0.9 }) {
  const R = Math.max(...r) + 1.4; const f = field([0, 1, 2].map((i) => Math.min(a[i], b[i], c[i]) - R), [0, 1, 2].map((i) => Math.max(a[i], b[i], c[i]) + R), h);
  f.add(cone(a, b, r[0], r[1])); f.add(cone(b, c, r[1], r[2]), 0.5); if (prims) prims(f);
  S.surface(`arm ${s}`, f, { tris, crease: 0.8, ao: 0.4, whole: true, skin: (p) => { const k = pastBend(p, b, sub(b, a), sub(c, b), soft); const g = base ? ss(inner, inner - 1.6, Math.abs(p[0])) : 0; return [[root, (1 - k) * (1 - g)], [`fore${s}`, k], ...(g ? [[base, (1 - k) * g]] : [])]; }, paint: paint ?? ((p, n, { cav, ridge }) => ({ m, s: tone - 0.5 * cav + 0.25 * (ridge - 0.3) + 0.14 * n[2] })) });
}

/** A line laid on a skin (trim, a scar, an emblem), as wide all along: `pts` near the field, settled onto it. */
export function trace(S, name, f, pts, { w = 0.16, m = 'steel', s = 0.7, glow = 0, skin, cut = 2, thick = 0.12, taper = 0, smooth = false, lift = 0.02 }) {
  const n = (pts.length - 1) * cut; const at = (i) => (smooth ? spline(pts, i / n) : lerp3(pts[Math.min(pts.length - 2, Math.floor(i / cut))], pts[Math.min(pts.length - 1, Math.floor(i / cut) + 1)], i / cut - Math.min(pts.length - 2, Math.floor(i / cut))));
  const P = Array.from({ length: n + 1 }, (_, i) => snap(f, at(i), lift));
  S.sweep(name, { pts: P, seg: n, sides: 4, up: (t) => f.grad(...spline(P, t)), ao: 0.1, occludes: false, whole: true, caps: false, width: (t) => w * (1 - taper * Math.abs(2 * t - 1) ** 2), thick, paint: ({ top }) => ({ m, s: s + 0.14 * top, glow }), skin });
}

// ---- Darkone ------------------------------------------------------------------------------------------------------------

export const RAMPS = {
  dark: [[0, '#0c0b12'], [0.25, '#201f2a'], [0.5, '#3a3740'], [0.75, '#58525a'], [1, '#7e767c']],
  shell: [[0, '#0a0a10'], [0.35, '#1c1c26'], [0.65, '#32313c'], [1, '#5a5864']],
  fang: [[0, '#4c6072'], [0.3, '#90a6b4'], [0.6, '#ccdae4'], [0.85, '#f0f6fc'], [1, '#ffffff']],
  blood: [[0, '#2c0408'], [0.4, '#7a1218'], [0.7, '#b01c22'], [1, '#e83a34']],
  fire: [[0, '#04306e'], [0.25, '#0560c0'], [0.5, '#0c96dc'], [0.72, '#22c8ec'], [0.88, '#5cecf6'], [1, '#c0fcff']],
  mist: [[0, '#1c50a8'], [0.35, '#3a80d4'], [0.65, '#6caaec'], [1, '#b8d6fa']],
  eye: [[0, '#5a0408'], [0.4, '#b8141a'], [0.7, '#ee3828'], [1, '#ff8a60']],
  white: [[0, '#9ab0c0'], [1, '#ffffff']],
  ink: [[0, '#08070c'], [0.18, '#120f16'], [0.25, '#d2382c'], [1, '#ff7a5c']],   // from 0.25 on: the line of a shut eye, an ember on dark skin
  claw: [[0, '#1c1a22'], [0.5, '#4a4650'], [1, '#8a848c']],
};

const C = [0, 0.4, 20.8]; const OUT = unit([0, -0.93, 0.36]); const UP = unit(cross([1, 0, 0], mul(OUT, 1)).map((v) => -v)); const RIM = [6.5, 7.7];
/** A point on the collar: `a` degrees round its mouth (0 the bottom, 90 its left), `q` out to the rim, `d` ahead of its plane. */
const rimAt = (a, q, d) => add(add(C, mul(OUT, d)), add([Math.sin(a * DEG) * RIM[0] * q, 0, 0], mul(UP, -Math.cos(a * DEG) * RIM[1] * q)));
const HEAD = [[ell([4.1, 3.7, 3.7], [0, -2.9, 23.0]), 0], [cone([0, -4.6, 21.4], [0, -5.8, 18.9], 2.2, 0.5), 1.8]];
const EYE_R = [2.0, 0.9, 1.8];
export const EYES = eyesOn(HEAD, 1.0, 22.2, 10, -0.1);
export const J = {
  body: [0, 0, 13], chest: [0, 0.6, 16.5], head: [0, -1.6, 21], plume1: [-0.4, -2.0, 26.2], plume2: [1.6, 0.6, 32.6], fringe: [-1.4, -5.0, 25.6],
  shoulder: lr([8.7, 0.6, 22.2]), elbow: lr([11.0, 0.8, 17.2]), wrist: lr([14.6, -1.6, 14.0]), wisp: lr([9.6, 1.2, 24.6]), drop: lr([16.2, -3.4, 9.8]),
  skirtF: [0, -2.4, 14], skirtB: [0, 2.6, 14], skirtL: [3, 0, 14], skirtR: [-3, 0, 14], flap1: [3.0, 3.6, 12.4], flap2: [8.6, 5.4, 14.4], mist1: [0, 0.4, 9.4], mist2: [0, 0.4, 5],
};
export const HANDS = Object.fromEntries(SIDES.map((s) => [s, handAxes([sideOf(s) * 0.42, -0.3, -0.9], [sideOf(s) * 0.8, -0.35, 0.5])]));
const skirtW = quarters('skirt', 'body', 14, 9);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  collar(S); head(S); plume(S); skirt(S); arms(S);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

/** The hood: a deep black cup, red inside, with white fangs standing on its rim. */
function collar(S) {
  const W = on('chest'); const f = field([-8.4, -8.4, 11], [8.4, 8.4, 30.4], 0.24);
  f.add(ell([6.9, 7.2, 8.5], C)); f.add(cone([0, 1.6, 14.0], [0, 0.6, 11.4], 4.0, 3.4), 1.4);
  f.and({ d: (x, y, z) => dot(sub([x, y, z], C), OUT) - 1.0 }, 0.25); f.sub(ell([6.1, 6.4, 7.7], add(C, mul(OUT, 0.5))), 0.12);
  S.surface('collar', f, {
    tris: 2300, crease: 1.2, ao: 0.45, whole: true, colour: 1.6, skin: W, paint: (p, n, { cav, ridge }) => {
      const q = sub(p, add(C, mul(OUT, 0.5))); const inside = Math.hypot(q[0] / 6.1, q[1] / 6.4, q[2] / 7.7) < 1.035 && dot(n, q) < 0; if (inside) return { m: 'blood', s: 0.42 - 0.2 * ss(0, -5, dot(q, OUT)) };
      return { m: 'shell', s: 0.5 + 0.16 * n[2] - 0.4 * cav + 0.5 * (ridge - 0.3) + 0.12 * ss(0.4, 1, Math.abs(n[0])) };
    },
  });
  // the fangs: broad plates, the biggest under the chin; each leans in and up to a blunt point, red showing where two meet
  const T = [[0, 3.9, 0.3], [31, 3.4, 0.32], [-31, 3.4, 0.32], [60, 3.0, 0.4], [-60, 3.0, 0.4], [86, 2.6, 0.48], [-86, 2.6, 0.48], [110, 2.3, 0.54], [-110, 2.3, 0.54], [133, 2.0, 0.6], [-133, 2.0, 0.6], [155, 1.8, 0.66], [-155, 1.8, 0.66]];
  T.forEach(([a, w, q], i) => {
    const P = [rimAt(a, 1.02, -0.3), rimAt(a, 1.03, 1.0), rimAt(a, mix(q, 1, 0.55), 1.7), rimAt(a, q, 1.5)]; const mid = rimAt(a, 0, 0);
    S.sweep(`fang ${i}`, { pts: P, seg: 7, sides: 8, up: (t) => unit(add(mul(OUT, 1), mul(unit(sub(rimAt(a, 1, 0), mid)), mix(0.9, -0.3, t)))), round: 0.7, whole: true, ao: 0.35, width: (t) => w * 0.56 * (1 - 0.86 * t ** 2.4), thick: (t) => 0.62 * (1 - 0.6 * t ** 2), paint: ({ t, side, top }) => ({ m: 'fang', s: 0.92 - 0.36 * Math.abs(side) ** 3 - (top < -0.2 ? 0.4 : 0) - 0.22 * ss(0.8, 1.6, Math.abs(a) / 90) - 0.1 * ss(0.12, 0, t) }), skin: W });
  });
  // red gums between the roots, and the ribbed red edge that shows along the top from behind
  for (let i = 0; i < 12; i++) { const a = [15, 44, 71, 96, 120, 142][i % 6] * (i < 6 ? 1 : -1); S.sweep(`gum ${i}`, { pts: [rimAt(a, 1.0, 0.7), rimAt(a, 0.9, 1.25), rimAt(a, 0.74, 0.9)], seg: 4, sides: 5, up: OUT, caps: false, whole: true, ao: 0.3, width: (t) => 0.42 * (1 - t ** 2) + 0.03, thick: 0.34, paint: ({ top }) => ({ m: 'blood', s: 0.62 + 0.2 * top }), skin: W }); }
  for (let i = -3; i <= 3; i++) S.sweep(`red edge ${i}`, { pts: [rimAt(180 + i * 12.5, 0.9, 0.7), rimAt(180 + i * 12.5, 1.04, 0.7), rimAt(180 + i * 12.5, 1.08, -0.7)], seg: 5, sides: 6, up: UP, whole: true, ao: 0.3, width: (t) => 1.3 * (0.8 + 0.2 * Math.sin(Math.PI * t)), thick: 0.5, paint: ({ top, side }) => ({ m: 'blood', s: 0.6 + 0.24 * top - 0.3 * Math.abs(side) ** 3 }), skin: W });
}

function head(S) {
  const f = field([-5, -8, 17.4], [5, 2, 27.8], 0.17); for (const [q, k] of HEAD) f.add(q, k); f.add(cone([0, -1.5, 20.5], [0, 1.5, 17], 2.4, 2.6), 1); f.add(lidOf(EYES, EYE_R, 1), 0.3);
  f.add(both(cone([0.7, -6.6, 23.3], [3.3, -4.9, 25.0], 0.4, 0.5)), 0.4);   // a brow
  S.surface('head', f, { tris: 1500, crease: 0.8, ao: 0.3, whole: true, skin: on('head'), paint: (p, n, { cav, ridge }) => ({ m: 'dark', s: 0.5 + 0.16 * n[2] - 0.6 * cav + 0.35 * (ridge - 0.3) }) });
  eyePair(S, EYES, { one: true, lashes: true, r: EYE_R, brow: (x) => 0.62 + 0.36 * x, slit: 0.24, pupil: 'round', lash: 0.3, glow: 0.3, tris: 420, low: 1 });
}

/** The plume: it falls over the right half of the face and streams up and back in an S. */
function plume(S) {
  const W = (p) => { const b = ss(30.6, 34.2, p[2]); const down = ss(26.4, 24.2, p[2]) * ss(-3.2, -4.6, p[1]); return [['fringe', down], ['plume1', (1 - b) * (1 - down)], ['plume2', b * (1 - down)]]; };
  fire(S, 'plume', [
    { pts: [[-0.6, -2.6, 25.4], [-0.9, -1.4, 28.6], [1.6, 0.2, 32.0], [0.6, 1.0, 35.2], [4.6, 2.0, 40.4]], r: [3.0, 3.0, 2.0, 1.55, 0.05], k: 0.6 },
    { pts: [[-1.0, -3.2, 26.6], [-2.6, -4.3, 25.2], [-3.4, -4.9, 22.6], [-2.8, -5.7, 19.2]], r: [2.4, 1.95, 1.35, 0.05], k: 0.6 },
    { pts: [[-2.4, -2.6, 26.2], [-4.2, -3.2, 24.4], [-4.9, -3.6, 21.6]], r: [1.9, 1.15, 0.05], k: 0.5 },
    { pts: [[0.8, 0.6, 32.6], [-1.2, 0.9, 34.4], [-2.8, 0.9, 35.2], [-1.4, 1.2, 37.6]], r: [1.6, 1.15, 0.8, 0.05], k: 0.5 }, { pts: [[0.6, -0.4, 29.6], [3.2, 0.2, 31.2], [4.4, 0.6, 33.6]], r: [1.8, 0.9, 0.05], k: 0.5 },
    { pts: [[-0.6, -0.6, 26.6], [-0.4, 1.6, 28.6], [0.6, 3.4, 31.4]], r: [2.4, 1.4, 0.05], k: 0.6 },
  ], { h: 0.24, soft: 1.4, tris: 2500, skin: W, tip: 0.42, edge: 0.42, glow: 0.2 });
}

function skirt(S) {
  gown(S, 'skirt', {
    z0: 3.6, z1: 13.4, R: [9.3, 8.9, 8.1, 6.9, 5.4, 4.0], sy: 0.92, th: 0.7, depth: 0.9, twist: 1.5, h: 0.25, tris: 2700, lo: [-11.6, -10.8, 2.6], hi: [11.6, 10.8, 14.4], skin: skirtW,
    V: [[-14, 0.7], [16, 0.3], [47, 0.8], [81, 0.35], [112, 0.8], [149, 0.3], [186, 0.7], [221, 0.35], [255, 0.8], [291, 0.3], [322, 0.7]], cut: (i) => 8.8 + (i % 3) * 0.6,
    E: [[-22, 5.0], [6, 7.0], [30, 5.6], [66, 7.4], [88, 5.8], [122, 7.0], [146, 5.2], [184, 7.0], [206, 5.6], [246, 6.8], [268, 5.8], [306, 7.2]],
    paint: (p, n, q) => (q.inside ? { m: 'fire', s: 0.2 } : folded('dark', n, q, 0.03 + 0.1 * ss(1.4, 0.2, q.edge))),
  });
  // a cape of points on top, where the shell sits
  gown(S, 'cape', {
    z0: 8.6, z1: 13.6, R: [8.9, 7.6, 6.0, 4.4], sy: 0.92, th: 0.6, depth: 0.5, h: 0.24, tris: 1100, lo: [-11, -10.4, 7.6], hi: [11, 10.4, 14.4], skin: (p) => { const k = 0.6 * ss(12.6, 9, p[2]); return [['chest', 1 - k], ...skirtW([p[0], p[1], 9]).map(([j, w]) => [j, w * k])]; },
    V: [[-20, 0.4], [28, 0.5], [70, 0.4], [118, 0.5], [165, 0.4], [214, 0.5], [262, 0.4], [306, 0.5]], cut: (i) => 11.0 + (i % 3) * 0.7, E: [[-24, 7.8], [14, 10.4], [34, 8.0], [82, 9.6], [104, 7.7], [152, 9.0], [176, 10.2], [206, 7.8], [256, 9.8], [280, 7.9], [318, 9.8]],
    paint: (p, n, q) => (q.inside ? { m: 'dark', s: 0.08 } : folded('dark', n, q, 0.12 + 0.12 * ss(1.2, 0.2, q.edge))),
  });
  // the lappet that curls up behind, on its left
  S.sweep('lappet', { pts: [[1.4, 3.6, 12.6], [5.0, 5.0, 12.0], [9.0, 5.6, 14.0], [11.6, 5.4, 17.0], [13.6, 5.0, 20.8]], seg: 12, sides: 8, up: (t) => unit([-0.5 * t, 0.7, 1 - 0.4 * t]), round: 0.55, whole: true, ao: 0.4, width: (t) => 2.9 * (1 - t ** 1.7) * (1 + 0.12 * Math.sin(t * 19)) + 0.03, thick: (t) => 0.95 * (1 - t ** 1.8) + 0.03, paint: ({ side, top, t }) => ({ m: 'dark', s: 0.46 + 0.14 * top - 0.2 * Math.abs(side) ** 2 + 0.14 * ss(0.5, 1, t) + 0.06 * Math.sin(side * 7) }), skin: (p, { t }) => { const b = ss(0.34, 0.62, t); const a = ss(0, 0.2, t); return [['body', 1 - a], ['flap1', a * (1 - b)], ['flap2', a * b]]; } });
  // the mist it hangs on: fire that burns downwards
  const Wm = (p) => { const b = ss(6.6, 3.4, p[2]); const a = ss(11, 8, p[2]); return [['body', 1 - a], ['mist1', a * (1 - b)], ['mist2', a * b]]; }; const D = (a, r0, r1, z, w, b = 0) => { const at = (r, y, q = 0) => [Math.sin((a + q) * DEG) * r, 0.3 - Math.cos((a + q) * DEG) * r * 0.85, y]; return { pts: [at(r0 * 0.7, 10), at(r0, mix(10, z, 0.45), b), at(r1, mix(10, z, 0.78), b * 1.6), at(r1 * 0.96, z, b * 0.4)], r: [w * 0.8, w * 0.9, w * 0.55, 0.05], k: 0.7 }; };
  fire(S, 'mist', [{ pts: [[0, 0.2, 11.4], [0.4, 0.2, 7.4], [-0.6, 0.2, 3.6], [0.2, 0.2, -0.6]], r: [3.8, 5.2, 3.6, 0.1], k: 1 }, D(20, 5.2, 5.6, 0.8, 2.1, 12), D(62, 5.6, 7.4, 2.6, 2.1, -12), D(104, 5.6, 6.6, 0.9, 2.1, 12), D(150, 5.2, 6.6, 1.9, 2.1, -12), D(196, 5.2, 5.8, 0.4, 2.1, 12), D(240, 5.6, 7.2, 2.4, 2.1, -12), D(288, 5.6, 6.6, 0.8, 2.1, 12), D(330, 5.2, 6.4, 2.2, 2.0, -12)], { h: 0.3, soft: 1.6, tris: 1900, skin: Wm, m: 'mist', top: 0.72, tip: -0.34, edge: 0.36, glow: 0.1, tone: 0, shade: (p) => -0.34 * ss(6, 9.4, p[2]) + 0.1 * Math.sin(p[0] * 1.6 + p[2] * 1.2) });
}

function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [a, b, c] = [J.shoulder[s], J.elbow[s], J.wrist[s]]; const pad = add(a, [o * 0.1, 0, 0.4]);
    limb(S, s, { a, b, c, r: [1.9, 1.15, 1.25], tris: 1000, base: 'chest', inner: 7.4, prims: (f) => { f.add(ell([3.1, 2.9, 3.0], pad), 0.7); f.add(cone([o * 5.6, 0.8, 20.6], a, 1.5, 1.7), 0.8); }, paint: (p, n, { cav }) => ({ m: 'dark', s: 0.36 + 0.24 * ss(2.4, 1.0, len(sub(p, add(pad, [o * 0.4, -2.2, 1.6])))) + 0.16 * n[2] - 0.45 * cav + 0.16 * ss(16.4, 14, p[2]) }) });
    clawHand(S, s, { at: c, axes: HANDS[s], k: 1.05, palm: [1.5, 1.7, 1.0], wrist: 1.15, tone: 0.56, long: 1.3, clawS: 0.52, r: [0.68, 0.58, 0.46], tris: 820, fingers: [[[-1.1, 2.0, 0.1], [-1.7, 3.7, -0.2], [-1.3, 4.9, -1.1]], [[0, 2.3, 0.2], [0, 4.2, 0], [0.1, 5.5, -1.0]], [[1.05, 1.9, 0.1], [1.5, 3.6, -0.3], [1.2, 4.8, -1.2]], [[1.1, 0.8, -0.6], [1.7, 2.2, -1.7], [1.2, 3.6, -2.4]]] });
    fire(S, `drop ${s}`, [{ pts: [add(J.drop[s], [0, 0, -1.0]), add(J.drop[s], [-0.1, 0, 0.6]), add(J.drop[s], [0.25, 0, 2.0]), add(J.drop[s], [-0.1, 0, 3.4])], r: [1.45, 1.15, 0.5, 0.05] }, { pts: [add(J.drop[s], [-0.5, 0, -0.8]), add(J.drop[s], [-1.4, 0, 0.6]), add(J.drop[s], [-1.3, 0, 1.6])], r: [1.0, 0.45, 0.05] }], { h: 0.18, soft: 0.6, tris: 300, skin: on(`drop${s}`), tip: 0.5, edge: 0.3, glow: 0.3 });
    const w = J.wisp[s]; const Q = ([x, y, z]) => [w[0] + o * x, w[1] + y, w[2] + z];
    fire(S, `wisp ${s}`, [{ pts: [Q([-0.6, 0, -0.8]), Q([1.0, 0.2, 0.8]), Q([1.0, 0.4, 2.6]), Q([2.6, 0.6, 5.4])], r: [1.4, 1.3, 0.75, 0.05] }, { pts: [Q([1.0, 0, -0.6]), Q([2.6, 0.2, 0.6]), Q([3.2, 0.2, 2.2])], r: [1.2, 0.7, 0.05] }], { h: 0.22, soft: 0.8, tris: 420, skin: on(`wisp${s}`), top: 0.84, tip: 0.36, edge: 0.34, glow: 0.12 });
  }
}

export default { build, J, EYES };

// Ravatar (Katamute's final form): a tan, tattooed beast warrior. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a low broad bear-wolf head with a scowl and a smirk, a blue-grey arrow down the forehead that runs on
// over the crown and the nape as a wavy stripe to the belt, a wild dark topknot in a gold tie blowing to its left, dark
// antlers of overlapping blades, small round ears, a cream ruff ending in a ragged V on the chest, eye-shaped swirls on
// the pecs, the shoulders and the shoulder blades, tiger stripes on arms and flanks, long arms ending in dark clawed
// hands, a skirt, thigh plates and greaves of pointed bark, splayed clawed feet, and a huge bushy tail, grey inside and
// cream along its outer edge, sweeping out to its left and up. The stance is the game's: facing -Y, feet planted wide.
//
// make(opts) builds the relic forms too (sculpt/ravatar_*.mjs): they swap ramps, drop plates and add their armour in
// `extra(S, kit)`. Everything the rig needs is exported; the skin weights are written per vertex.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { chainW, clump, lock, pastBend, scaleW } from './lib/parts.mjs';

export const RAMPS = {
  fur: [[0, '#3a2018'], [0.2, '#7d4f33'], [0.4, '#ac7844'], [0.58, '#d29f62'], [0.74, '#e9be80'], [0.88, '#f8dfa8'], [1, '#fff3cf']],
  hair: [[0, '#151116'], [0.25, '#2f2624'], [0.5, '#4c4038'], [0.75, '#71634f'], [1, '#988869']],
  tailG: [[0, '#1d1718'], [0.3, '#3f342f'], [0.6, '#655849'], [0.85, '#8b7c65'], [1, '#a99a7a']],
  tailC: [[0, '#463530'], [0.3, '#80664e'], [0.55, '#b4966b'], [0.8, '#efd69c'], [1, '#fff2c6']],
  bark: [[0, '#170e12'], [0.25, '#38241f'], [0.5, '#614430'], [0.75, '#906b47'], [1, '#bd9763']],
  antler: [[0, '#1d171b'], [0.35, '#443a39'], [0.65, '#6d5e56'], [1, '#a8978a']],
  mark: [[0, '#2a343d'], [0.5, '#576672'], [1, '#8a9aa5']],
  tat: [[0, '#221f22'], [0.5, '#45423e'], [1, '#6a665b']],
  claw: [[0, '#130f17'], [0.4, '#372d31'], [0.75, '#66574f'], [1, '#a8957c']],
  paw: [[0, '#1d1418'], [0.4, '#4c3631'], [0.75, '#7d5c4b'], [1, '#b08a66']],
  ink: [[0, '#08070f'], [1, '#1f1a26']],
  nose: [[0, '#0b0a14'], [0.6, '#23262f'], [1, '#74879a']],
  eye: [[0, '#b7a37c'], [1, '#f7ecca']],
  iris: [[0, '#1c2832'], [0.6, '#4f6675'], [1, '#86a3b3']],
  mouth: [[0, '#220a10'], [1, '#8a3a3a']],
  tongue: [[0, '#6b2430'], [1, '#c96a62']],
  bone: [[0, '#8f7a5e'], [1, '#fff6da']],
  gold: [[0, '#2b1a0c'], [0.5, '#765023'], [1, '#c8963c']],
};

// ---- the skeleton's numbers ------------------------------------------------------------------------------------------

export const side = (s) => (s === 'L' ? 1 : -1);
const SIDES = ['L', 'R'];
const pair = (p, q = p) => ({ L: p, R: [-q[0], q[1], q[2]] });
export const J = {
  body: [0, 0.8, 14.6], chest: [0, 0.8, 18.6], head: [0, -0.2, 24.6],
  hip: pair([3.7, 0.9, 13.6]), knee: pair([7.7, -2.3, 8.7], [7.7, -2.9, 8.7]), ankle: pair([9.0, 0.9, 3.5], [9.0, -0.4, 3.5]),
  shoulder: pair([7.5, 0.5, 22.7]), elbow: pair([11.9, 0.3, 17.6]), wrist: pair([14.0, -3.3, 13.4]),
  hair: [[0.1, 0.2, 32.4], [2.0, 1.6, 36.0]],
};
export const HEAD = { at: [0, -2.7, 27.6], pitch: -4 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
export const headPlace = placeAt(HEAD.at, HB);
const EYE = [2.05, -3.55, -0.42];
J.jaw = headPlace.p([0, 0.2, -2.4]);
J.eye = { L: headPlace.p(EYE), R: headPlace.p([-EYE[0], EYE[1], EYE[2]]) };
J.ear = { L: headPlace.p([3.7, 0.4, 1.4]), R: headPlace.p([-3.7, 0.4, 1.4]) };

export const TAIL = [[0.2, 3.0, 13.6], [2.2, 5.6, 9.6], [6.6, 7.4, 6.6], [12.0, 7.2, 6.9], [16.0, 6.0, 10.6], [17.0, 5.0, 15.6], [16.4, 4.6, 20.0], [17.4, 4.6, 23.8]];
export const TAIL_R = [1.5, 2.2, 2.9, 3.2, 3.0, 2.4, 1.5, 0.3];
export const TAIL_JOINTS = 7;
export const tailPivots = (path) => Array.from({ length: TAIL_JOINTS }, (_, i) => spline(path, (i / TAIL_JOINTS) * 0.92));
J.tail = tailPivots(TAIL);

// the hand's own frame: x to the thumb side (forward), y along the forearm, z out of the back of the hand
const handAxes = Object.fromEntries(SIDES.map((s) => {
  const y = unit(add(unit(sub(J.wrist[s], J.elbow[s])), [0, 0.1, -0.45]));
  const z = across([side(s) * 1, -0.35, 0.25], y);
  let x = cross(y, z);
  if (x[1] > 0) x = mul(x, -1);
  return [s, [x, y, z]];
}));
export const handPlace = Object.fromEntries(SIDES.map((s) => [s, placeAt(J.wrist[s], handAxes[s], 1.0)]));
/** Right-handed axes for the joints whose own frame matters: curling the fingers is a turn about x, a lid shuts along z. */
export const HAND_AXES = Object.fromEntries(SIDES.map((s) => [s, [cross(handAxes[s][1], handAxes[s][2]), handAxes[s][1], handAxes[s][2]]]));
J.fing = Object.fromEntries(SIDES.map((s) => [s, handPlace[s].p([0, 2.7, 0.1])]));

// ---- skin weights ----------------------------------------------------------------------------------------------------

export const torsoW = (p) => { const c = ss(15.6, 20.4, p[2]); return [['body', 1 - c], ['chest', c]]; };
export function armW(s, p) {
  const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 1.5);
  const y = unit(sub(J.wrist[s], J.elbow[s]));
  const h = ss(-1.0, 0.7, dot(sub(p, J.wrist[s]), y));
  return [[`arm${s}`, 1 - f], [`fore${s}`, f * (1 - h)], [`hand${s}`, f * h]];
}
export function legW(p) {
  const s = p[0] >= 0 ? 'L' : 'R';
  const o = s === 'L' ? 'R' : 'L';
  const th = sub(J.knee[s], J.hip[s]);
  const t = dot(sub(p, J.hip[s]), th) / dot(th, th);
  const leg = ss(-0.15, 0.4, t) * ss(16.2, 13.6, p[2]);
  const shin = pastBend(p, J.knee[s], th, sub(J.ankle[s], J.knee[s]), 1.6);
  const foot = ss(4.6, 3.0, p[2]);
  const mid = 0.5 * ss(1.4, 0, Math.abs(p[0]));
  return [['body', 1 - leg], [`leg${s}`, leg * (1 - shin) * (1 - mid)], [`leg${o}`, leg * (1 - shin) * mid], [`shin${s}`, leg * shin * (1 - foot)], [`foot${s}`, leg * shin * foot]];
}
export const shinW = (s) => (p) => { const f = ss(4.4, 2.8, p[2]); return [[`shin${s}`, 1 - f], [`foot${s}`, f]]; };
export const tailW = (u) => chainW('tail', TAIL_JOINTS, 'body', u);
const only = (j) => () => [[j, 1]];
const armCone = Object.fromEntries(SIDES.map((s) => [s, cone(J.shoulder[s], J.elbow[s], 2.4, 2.0)]));
const trunk = ell([5.9, 4.2, 5.8], [0, 0.6, 20]);
export function bodyW(p) {
  const s = p[0] > 0 ? 'L' : 'R';
  const a = ss(-1.0, 1.6, trunk.d(...p) - armCone[s].d(...p)) * Math.max(ss(5.2, 8.2, Math.abs(p[0])), ss(21.2, 19.6, p[2]) * ss(4.6, 6.0, Math.abs(p[0])));
  return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a)];
}
const hairW = (p, t) => { const k = ss(0.05, 0.4, t); const b = ss(0.4, 0.95, t); return [['head', 1 - k], ['hair1', k * (1 - b)], ['hair2', k * b]]; };

// ---- helpers the forms share --------------------------------------------------------------------------------------------

/** The space behind a jaw: an ellipsoid `r` round `at`. `in(p)` is below 1 inside it; what lies there is painted as throat. */
export const throat = (r, at) => ({ at, prim: ell(r, at), in: (p) => Math.hypot((p[0] - at[0]) / r[0], (p[1] - at[1]) / r[1], (p[2] - at[2]) / r[2]) });

/** Pushes a hand-made mesh into the sculpture: v = [{ p, n, m, s, glow, ao, skin }]. */
export function mesh(S, name, v, T, { ghost = false } = {}) {
  const M = S.M; const names = S.names; const base = M.pos.length / 3;
  for (const q of v) {
    M.pos.push(...q.p); M.nrm.push(...unit(q.n)); M.mat.push(names.indexOf(q.m)); M.s.push(q.s ?? 0.9); M.glow.push(q.glow ?? 0); M.ao.push(q.ao ?? 0.4);
    const w = q.skin.filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = w.reduce((a, x) => a + x[1], 0) || 1;
    M.skin.push(w.map(([j, x]) => [j, x / sum]));
  }
  if (M.mat.includes(-1)) throw new Error(`${name}: unknown ramp`);
  if (ghost) { M.occ.push([M.idx.length, M.idx.length + T.length]); M.keep.push([M.idx.length, M.idx.length + T.length]); }   // casts no shadow, never culled
  for (const i of T) M.idx.push(base + i);
  M.parts.push({ name, triangles: T.length / 3 });
}

/**
 * Paint that hugs a field's skin: a strip along `pts` (near the surface), `w(t)` half as wide, laid `lift` above it. A tattoo
 * stays crisp this way at a tenth of the triangles that painting the skin itself would take.
 */
export function decal(S, name, f, { pts, w, seg = 16, across: na = 2, m = 'tat', s = 0.6, glow = 0, lift = 0.1, skin, place = null, ao = 0.4, shade = null, line = false }) {
  const settle = (p) => {
    let q = p;
    for (let i = 0; i < 5; i++) { const g = f.grad(...q); const d = clamp(f.at(...q), -1, 1); q = sub(q, mul(g, d)); }
    const n = f.grad(...q, f.h * 1.6);
    return { p: add(q, mul(n, lift)), n };
  };
  const at = (t) => (line ? (() => { const x = clamp(t) * (pts.length - 1); const i = Math.min(pts.length - 2, Math.floor(x)); return lerp3(pts[i], pts[i + 1], x - i); })() : spline(pts, t));
  const v = [];
  const T = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const c = settle(at(t));
    const tan = unit(sub(at(Math.min(1, t + 0.01)), at(Math.max(0, t - 0.01))));
    const b = unit(cross(c.n, tan));
    const half = typeof w === 'function' ? w(t) : w;
    for (let j = 0; j <= na; j++) {
      const x = (j / na) * 2 - 1;
      const q = settle(add(sub(c.p, mul(c.n, lift)), mul(b, half * x)));
      const p = place ? place.p(q.p) : q.p;
      v.push({ p, n: place ? place.n(q.n) : q.n, m, s: shade ? shade(t, x) : s, glow: typeof glow === 'function' ? glow(t, x) : glow, ao, skin: skin(p) });
    }
  }
  const k = na + 1;
  for (let i = 0; i < seg; i++) for (let j = 0; j < na; j++) {
    const a = i * k + j;
    T.push(a, a + k, a + 1, a + 1, a + k, a + k + 1);
  }
  // b = n x tan: counter-clockwise from outside is a, a + 1, a + k
  const [p0, p1, p2] = [v[0].p, v[k].p, v[1].p];
  let agree = 0;
  for (let t = 0; t < T.length; t += 3) agree += dot(cross(sub(v[T[t + 1]].p, v[T[t]].p), sub(v[T[t + 2]].p, v[T[t]].p)), v[T[t]].n);
  if (agree < 0 && p0 && p1 && p2) for (let t = 0; t < T.length; t += 3) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  mesh(S, name, v, T);
}

/** A spiral in the plane of `x` and `y` round `c`: from its outer end inwards, `turns` times round. */
export const spiral = (c, x, y, { r = 1.3, r1 = 0.25, turns = 1.4, a0 = 0, squash = 1, n = 14, dir = 1 }) => Array.from({ length: n }, (_, i) => {
  const t = i / (n - 1); const a = (a0 + dir * turns * 360 * t) * DEG; const q = mix(r, r1, t ** 0.85);
  return add(c, add(mul(x, Math.cos(a) * q), mul(y, Math.sin(a) * q * squash)));
});

/** A pointed plate (bark, obsidian, scale): a bowed leaf with a lit and a shaded face either side of its ridge. */
export function plate(S, name, { root, dir, end = dir, out, L, W, T = 0.42, bow = 0.12, m = 'bark', tone = 0, skin, seg = 5, sides = 6, waist = 0.42, base = 0.7, tip = 1.5, glow = null, edge = null, flip: fl = 1, grain = 0.1, ao = 0.7, lit = 0.62 }) {
  const D = unit(dir); const E = unit(end);
  const mid = add(add(root, mul(D, L * 0.5)), mul(out, L * bow));
  const pts = [root, mid, add(mid, mul(E, L * 0.5))];
  const prof = (t) => (t < waist ? mix(base, 1, ss(0, waist, t)) : 1 - ((t - waist) / (1 - waist)) ** tip) + 0.015;
  S.sweep(name, {
    pts, seg, sides, caps: false, up: (t, tan) => across(out, tan), round: 0.35, ao,
    width: (t) => W * prof(t), thick: (t, sa) => W * T * (sa > 0 ? 1 : 0.55) * prof(t) ** 0.8,
    paint: ({ t, top, side: x }) => (edge && Math.abs(x) > 0.9 ? { m: edge.m, s: edge.s ?? 0.75, glow: edge.glow ?? 0, ao: 0.2 } : {
      m, glow: glow ? glow(t, x, top) : 0,
      s: top < -0.2 ? 0.16 : lit + 0.2 * t + (x * fl > 0 ? 0.12 : -0.12) - 0.34 * ss(0.6, 1, Math.abs(x)) + grain * Math.sin(t * 17 + x * 9 + root[0] * 3) + tone,
    }),
    skin,
  });
}

/** A wisp of wind, water or flame: a strand that starts and ends in a point, lit along its middle, that shades nothing. */
export const wisp = (S, name, o) => strand(S, name, { head: 0.06, full: 0.4, base: 0.55, tipS: 0.95, flank: 0.3, ao: 0, ghost: true, seg: 10, thick: 0.35, ...o });
/** Points on an arc round `c` in the plane of `x`, `y`: from a0 to a1 degrees, the radius going r0 to r1, rising `rise` along `z`. */
export const arc = (c, x, y, { r0, r1 = r0, a0 = 0, a1 = 270, rise = 0, z = [0, 0, 1], n = 9 }) => Array.from({ length: n }, (_, i) => {
  const t = i / (n - 1); const a = mix(a0, a1, t) * DEG; const r = mix(r0, r1, t); return add(c, add(add(mul(x, Math.cos(a) * r), mul(y, Math.sin(a) * r)), mul(z, rise * t)));
});
/**
 * A flowing body along `path` (a tail of flame, water, cloud): rows of long strands riding round it to its tip. `style(u, c, a, i)` says how each
 * strand looks, from where it starts (u 0..1), and where it lies (c = 1 on the side `across(y, tangent)` points to, -1 opposite).
 */
export function stream(S, name, { path, radii, rows = 7, per = 8, flow = 0.36, W = 1.3, R, style, core = null, skin = (p, u) => tailW(u), y = [0, 1, 0], from = 0.03, to = 0.74, n = 2 }) {
  const at = (u) => spline(path, u); const RT = (u) => spline1(radii, u); const j = (a) => (R() * 2 - 1) * a;
  const fr = (u) => { const tan = unit(sub(at(Math.min(1, u + 0.01)), at(Math.max(0, u - 0.01)))); const e = across(y, tan); return [cross(tan, e), e]; };
  if (core) S.sweep(`${name} core`, { pts: path, seg: 24, sides: 8, up: y, width: (t) => RT(t) * 0.84, ao: 0.4, paint: ({ t, a }) => core(t, a), skin: (p, { t }) => skin(p, t) });
  for (let r = 0; r < rows; r++) {
    const u0 = mix(from, to, r / Math.max(1, rows - 1));
    for (let i = 0; i < per; i++) {
      const a = ((i + (r % 2) * 0.5) / per) * Math.PI * 2 + j(0.14); const st = style(u0, Math.cos(a), a, i, r); if (!st) continue;
      const du = flow * (st.flow ?? 1) * (1 + j(0.15)); const sw = (st.swirl ?? 0) + j(0.12); const lift = st.lift ?? 0.35;
      const dirAt = (u, t) => { const [e1, e2] = fr(u); const g = a + sw * t; return add(mul(e1, Math.cos(g)), mul(e2, Math.sin(g))); };
      const pt = (t, k) => { const u = Math.min(0.99, u0 + du * t); return add(at(u), mul(dirAt(u, t), RT(u) * k + lift * t * t)); };
      const pts = [pt(0, 0.82), pt(0.33, 1.0), pt(0.66, 1.06), pt(1, 1.05)]; if (st.tip) pts[3] = add(pts[3], st.tip);
      lockOf(S, `${name} ${r}.${i}`, { seg: 5, full: 0.35, spread: 0.8, flank: 0.2, ...st, pts, out: (t) => dirAt(Math.min(0.99, u0 + du * t), t), W: W * (st.W ?? 1) * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, u0 + 0.15))) * (1 + j(0.1)), skin: (p, { t }) => skin(p, Math.min(0.97, u0 + du * t)) }, R, st.n ?? n);
    }
  }
}
/** A tube wound into a curl, fat at its foot: cloud scrolls, armour volutes. */
export function curl(S, name, { c, x, y, r = 1.6, r1 = 0.35, turns = 1.35, a0 = 0, dir = 1, w = 0.5, w1 = 0.25, seg = 16, sides = 6, m = 'cloud', s = 0.75, glow = 0, skin, lead = null, ao = 0.5 }) {
  const n = cross(x, y); const pts = spiral(c, x, y, { r, r1, turns, a0, dir, n: 14 });
  if (lead) pts.unshift(...lead);
  S.sweep(name, { pts, seg, sides, up: n, round: 1, ao, width: (t) => mix(w, w1, t) * (0.35 + 0.65 * ss(0, 0.25, t)), paint: ({ top, t, side: q }) => ({ m, s: s - 0.22 * (1 - Math.abs(top)) + 0.15 * t + 0.1 * q, glow }), skin });
}
/** A hanging cloth or scale panel along `pts`, coming to a point, with lit edges. */
export function panel(S, name, { pts, out, W, seg = 8, m = 'steel', edge = null, tone = 0, skin, point = 0.55, folds = 3, thick = 0.2 }) {
  S.sweep(name, {
    pts, seg, sides: 10, up: out, round: 0.4, caps: false, ao: 0.6, width: (t) => W * (t < point ? mix(0.8, 1, t / point) : 1 - ((t - point) / (1 - point)) ** 1.5) + 0.02, thick,
    bump: (t, a) => 0.06 * Math.sin(Math.cos(a) * folds * 3 + t * 4),
    paint: ({ t, side: x, top }) => (edge && (Math.abs(x) > 0.9 || t > 0.95) ? { m: edge.m, s: edge.s ?? 0.75, glow: edge.glow ?? 0, ao: 0.2 } : { m, s: 0.6 + 0.18 * Math.sin(x * folds * 3 + t * 4) - (top < -0.1 ? 0.25 : 0) + tone }), skin,
  });
}

/** A gem or a glowing stud set in armour: a small faceted lens. */
export function gem(S, name, { at, out, up: u = [0, 0, 1], w = 0.6, h = 0.8, t = 0.35, m = 'gem', glow = 0.9, skin, sides = 6 }) {
  const n = unit(out); const y = across(u, n); const x = cross(y, n);
  const v = [{ p: add(at, mul(n, t)), n, m, s: 1, glow, ao: 0, skin: skin(at) }];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2; const d = add(mul(x, Math.cos(a) * w), mul(y, Math.sin(a) * h));
    v.push({ p: add(at, d), n: unit(add(mul(n, 0.6), unit(d))), m, s: 0.45 + 0.35 * Math.sin(a + 0.6), glow: glow * 0.6, ao: 0, skin: skin(at) });
  }
  const T = [];
  for (let i = 0; i < sides; i++) T.push(0, 1 + i, 1 + ((i + 1) % sides));
  const g = dot(cross(sub(v[1].p, v[0].p), sub(v[2].p, v[0].p)), n);
  if (g < 0) for (let i = 0; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
  mesh(S, name, v, T);
}

/**
 * One strand of fur or hair along `pts`: a soft three-sided blade, its ridge towards `out(t, p)`, whose normals fan over the
 * ridge so neighbours melt into each other. `base` its shade at the root, `flank` how much darker its edges are.
 */
export function strand(S, name, { pts, out, W, seg = 5, m = 'fur', base = 0.5, tipS = 0.95, flank = 0.16, tone = 0, thick = 0.4, skin, full = 0.35, glow = null, ao = 0.6, soft = 0.8, head: w0 = 0.62, ghost = false, dark = null }) {
  const v = []; const T = [];
  for (let i = 0; i <= seg; i++) {
    const t = 1 - (1 - i / seg) ** 1.15;
    const c = spline(pts, t); const tan = unit(sub(spline(pts, Math.min(1, t + 0.01)), spline(pts, Math.max(0, t - 0.01))));
    const u = across(typeof out === 'function' ? out(t, c) : out, tan); const b = cross(tan, u);
    const w = W * (t < full ? mix(w0, 1, ss(0, full, t)) : (1 - ((t - full) / (1 - full)) ** 1.7) + 0.01);
    const sh = mix(base, tipS, ss(0.05, 0.75, t)) + tone;
    for (const x of [-1, 0, 1]) {
      const p = add(c, add(mul(b, x * w), mul(u, x === 0 ? w * thick : 0)));
      v.push({ p, n: add(u, mul(b, x * soft)), m, s: dark?.(p) ? 0.06 : sh - Math.abs(x) * flank * (1 - 0.5 * t), glow: glow ? glow(t, x) : 0, ao: ao * (1 - 0.5 * ss(0.3, 0.9, t)), skin: skin(p, { t }) });
    }
  }
  for (let i = 0; i < seg; i++) { const a = i * 3; for (const [q, r] of [[0, 1], [1, 2], [2, 0]]) T.push(a + q, a + r, a + 3 + q, a + r, a + 3 + r, a + 3 + q); }
  // outwards: the first face must agree with its normals
  const g = dot(cross(sub(v[1].p, v[0].p), sub(v[3].p, v[0].p)), v[1].n);
  if (g < 0) for (let i = 0; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
  mesh(S, name, v, T, { ghost });
}
/** Two or three strands off one root whose tips split: `spread` how far the tips part, across the strand. */
export function lockOf(S, name, o, R, n = 2) {
  for (let i = 0; i < n; i++) {
    const k = i === 0 ? 0 : i % 2 ? 1 : -1; const far = Math.ceil(i / 2);
    const tan = unit(sub(o.pts[o.pts.length - 1], o.pts[0])); const u = typeof o.out === 'function' ? o.out(0.5, spline(o.pts, 0.5)) : o.out; const b = unit(cross(tan, u));
    const sp = (o.spread ?? 0.9) * o.W * k * (0.8 + 0.4 * R()); const last = o.pts.length - 1; const cutT = i === 0 ? 1 : 0.72 + 0.2 * R();
    const pts = o.pts.map((p, j) => { const q = i === 0 ? p : spline(o.pts, (j / last) * cutT); return add(add(q, mul(b, sp * (0.45 + 1.1 * (j / last)))), mul(u, i === 0 ? 0.08 : -0.05 * far)); });
    strand(S, `${name}.${i}`, { ...o, pts, W: o.W * (i === 0 ? 1 : 0.76), tone: (o.tone ?? 0) - (i === 0 ? 0 : 0.05) + (R() - 0.5) * 0.05, seg: i === 0 ? o.seg : Math.max(3, (o.seg ?? 5) - 1) });
  }
}

/**
 * Armour cut from the body itself: the skin of `f` pushed out by `th` inside an outline round `c`, seen along `out`. `R(a)` shapes the outline
 * (1 = the ellipse rx, ry; a = 0 to its side, 90 up), `dome` rounds the plate off towards its edge, `rough(x, y, z)` roughens it.
 * Returns the plate's field, so rims and signs can be laid on it (`rim`, decal).
 */
export function shell(S, name, f, { c, out, up = [0, 0, 1], rx, ry, R = () => 1, th = 0.45, dome = 0.5, depth = 2.6, h = 0.2, tris = 300, rough = null, m = 'metal', paint = null, skin, crease = 0.6, ao = 0.5, s: sh = 0.62 }) {
  const Z = unit(out); const Y = across(up, Z); const X = cross(Y, Z); const r = Math.max(rx, ry) * 1.25 + 1.2;
  const g = field(sub(c, [r, r, r]), add(c, [r, r, r]), h);
  const [nx, ny, nz] = g.n; const mn = Math.min(rx, ry);
  let o = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, o++) {
    const p = [g.lo[0] + i * h, g.lo[1] + j * h, g.lo[2] + k * h]; const q = sub(p, c);
    const a = dot(q, X); const b = dot(q, Y); const z = dot(q, Z); const rho = Math.hypot(a / rx, b / ry) / R(Math.atan2(b / ry, a / rx));
    const edge = (rho - 1) * mn;
    if (edge > 1.2 || z < -depth - 1) { g.v[o] = Math.max(0.6, edge); continue; }
    const body = f.at(...p) - th * (1 - dome * clamp(rho) ** 3) - (rough ? rough(...p, rho) : 0);
    g.v[o] = Math.max(body, edge * 0.8, -depth - z);
  }
  S.surface(name, g, { tris, crease, ao, skin, paint: paint ? (p, n, q) => paint(p, n, { ...q, rho: Math.hypot(dot(sub(p, c), X) / rx, dot(sub(p, c), Y) / ry) / R(Math.atan2(dot(sub(p, c), Y) / ry, dot(sub(p, c), X) / rx)) }) : (p, n, { cav, ridge }) => ({ m, s: sh - 0.7 * cav + 0.3 * (ridge - 0.3) + 0.16 * n[2] }) });
  g.frame = { c, X, Y, Z, rx, ry, R };
  return g;
}
/** A bright line round a plate made by shell(), `k` of the way out. */
export function rim(S, name, g, { k = 0.86, w = 0.2, seg = 30, a0 = 0, a1 = 360, m = 'aqua', s = 0.8, glow = 0, skin, lift = 0.07, ...o }) {
  const { c, X, Y, Z, rx, ry, R } = g.frame;
  const pts = Array.from({ length: seg + 1 }, (_, i) => { const a = mix(a0, a1, i / seg) * DEG; const r = R(a) * k; return add(c, add(add(mul(X, Math.cos(a) * rx * r), mul(Y, Math.sin(a) * ry * r)), mul(Z, 0.6))); });
  decal(S, name, g, { pts, w, seg, m, s, glow, skin, lift, line: true, ao: glow ? 0 : 0.4, ...o });
}
/** A faceted stone: an icosahedron split `split` times and knocked about, flat-shaded like the art's blocky rocks. */
export function rock(S, name, { at, r, R, split = 0, m = 'stone', tone = 0, turn = null, skin, knock = 0.16, glow = 0 }) {
  const g = (1 + Math.sqrt(5)) / 2;
  let P = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(unit);
  let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let q = 0; q < split; q++) { const key = new Map(); const mid = (a, b) => { const k = a < b ? `${a},${b}` : `${b},${a}`; if (!key.has(k)) { key.set(k, P.length); P.push(unit(add(P[a], P[b]))); } return key.get(k); }; F = F.flatMap(([a, b, c]) => { const [x, y, z] = [mid(a, b), mid(b, c), mid(c, a)]; return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; }); }
  const rad = Array.isArray(r) ? r : [r, r, r]; const B = turn ?? (() => { const z = unit([R() - 0.5, R() - 0.5, R() + 0.2]); const x = across([1, 0.3, 0], z); return [x, cross(z, x), z]; })();
  P = P.map((p) => { const k = 1 + (R() * 2 - 1) * knock; const q = [p[0] * rad[0] * k, p[1] * rad[1] * k, p[2] * rad[2] * k]; return add(at, add(add(mul(B[0], q[0]), mul(B[1], q[1])), mul(B[2], q[2]))); });
  const v = []; const T = [];
  for (const [a, b, c] of F) { const n = unit(cross(sub(P[b], P[a]), sub(P[c], P[a]))); const s = 0.42 + 0.3 * n[2] - 0.14 * n[0] + (R() - 0.5) * 0.12 + tone; for (const q of [a, b, c]) { T.push(v.length); v.push({ p: P[q], n, m, s, glow, ao: 0.4, skin: skin(P[q]) }); } }
  mesh(S, name, v, T);
}

// ---- the creature ----------------------------------------------------------------------------------------------------------

/**
 * opts: ramps (laid over RAMPS), seed, marks { m, glow } for the arrow and the stripe, tats { m, glow } or null, eyes
 * 'iris' | a ramp name that glows, skirt / thighs / greaves / ruff / tail / hands: false to leave a part out,
 * spine: how far down the stripe shows, extra(S, kit) for the form's own parts.
 */
export function make(opts = {}) {
  const o = { ramps: {}, seed: 4127, marks: { m: 'mark', glow: 0 }, tats: { m: 'tat', glow: 0 }, eyes: null, skirt: true, thighs: true, greaves: true, tail: true, tailPath: TAIL, tailR: TAIL_R, hair: true, fists: false, mantle: 'full', chestTats: true, spine: 15.8, chestV: true, ...opts };
  function build() {
    const ramps = { ...RAMPS, ...o.ramps };
    const S = sculpture(ramps);
    S.names = Object.keys(ramps);
    const R = rng(o.seed);
    const kit = { S, R, jit: (a) => (R() * 2 - 1) * a, o };
    kit.body = torso(kit);
    kit.legs = legs(kit);
    feet(kit);
    if (o.fists !== true) hands(kit);
    tattoos(kit);
    kit.head = head(kit);
    antlers(kit);
    if (o.hair) topknot(kit);
    ruff(kit);
    if (o.skirt) skirt(kit);
    if (o.thighs) thighs(kit);
    if (o.greaves) greaves(kit);
    if (o.tail) tail(kit);
    o.extra?.(S, kit);
    return S.finish({ aoGain: 0.8, lift: 0.12, cull: 0.004 });
  }
  return { J: { ...J, tail: tailPivots(o.tailPath) }, HEAD, build };
}

const THROAT = throat([2.9, 3.2, 2.7], headPlace.p([0, -2.4, -3.2]));
function torso({ S, o }) {
  const f = field([-17, -7, 11.5], [17, 8, 27.5], 0.23);
  f.add(ell([5.9, 3.9, 4.2], [0, 0.6, 20.8]));
  f.add(ell([4.5, 3.4, 3.6], [0, 0.7, 16.0]), 2.0);
  f.add(both(ell([2.3, 2.6, 3.9], [4.7, 1.3, 20.2])), 1.3);                              // lats
  f.add(cone([0, 0.8, 23.4], [0, -1.6, 26.4], 3.6, 3.2), 1.6);                           // a bull neck
  f.add(both(cone([1.4, 1.4, 24.9], [6.4, 1.0, 23.8], 2.1, 1.9)), 1.4);                  // traps
  f.add(both(ell([3.0, 1.55, 2.0], [2.75, -2.5, 21.4])), 0.6);                           // pecs
  f.add(both(ell([2.0, 1.0, 2.2], [3.1, 4.1, 21.0])), 1.2);                              // shoulder blades
  f.add(both(ell([1.3, 2.1, 2.2], [3.3, -0.6, 17.4])), 1.2);                             // obliques
  for (const [i, z] of [18.6, 17.1, 15.6].entries()) f.add(both(ell([1.16 - i * 0.04, 0.75, 0.8], [1.18, -2.75 + i * 0.05, z])), 0.2);   // abs
  for (let i = 0; i < 3; i++) f.add(both(ell([0.75, 1.2, 0.5], [4.7 - i * 0.25, -1.6 + i * 0.1, 19.4 - i * 1.05])), 0.7);               // ribs
  for (const s of SIDES) {
    const a = J.shoulder[s]; const b = J.elbow[s]; const w = J.wrist[s]; const k = side(s);
    const ax = unit(sub(b, a)); const fx = unit(sub(w, b));
    const front = across([0, -1, 0.2], ax);
    const B = [front, cross(ax, front), ax];
    f.add(ell([3.0, 3.0, 3.1], add(a, [k * 0.4, -0.1, 0.0])), 0.12);                       // delt
    f.add(cone(a, b, 2.3, 1.95), 0.7);
    f.add(ell([1.6, 1.85, 2.7], add(lerp3(a, b, 0.62), mul(front, 0.95)), B), 0.12);       // biceps
    f.add(ell([1.6, 1.9, 2.8], add(lerp3(a, b, 0.55), mul(front, -1.0)), B), 0.14);        // triceps
    const fr2 = across([k, -0.2, 0.4], fx); const B2 = [fr2, cross(fx, fr2), fx];
    f.add(cone(b, w, 2.1, 1.62), 0.6);
    f.add(ell([1.7, 1.95, 2.6], add(lerp3(b, w, 0.32), mul(fr2, 0.7)), B2), 0.5);          // the brachioradialis: a heavy forearm
    f.add(ell([1.35, 1.8, 2.3], add(lerp3(b, w, 0.4), mul(fr2, -0.9)), B2), 0.5);
    f.add(cone(w, handPlace[s].p([0, 1.4, 0]), 1.62, 1.5), 0.5);
  }
  f.sub(cone([0, -4.0, 20.0], [0, -3.9, 23.0], 0.3, 0.45), 0.7);
  f.sub(cone([0, 5.2, 15.5], [0, 5.4, 23.0], 0.35, 0.5), 1.2);                             // the spine's furrow
  f.sub(THROAT.prim, 0.4);                        // room behind the jaw, or the neck shows in the open mouth
  S.surface('torso', f, {
    tris: o.torsoTris ?? 2900, crease: 0.85, ao: 0.25,
    paint: (p, n, { cav, ridge }) => {
      if (THROAT.in(p) < 1.08) return { m: 'fur', s: 0.07 };
      const belly = ss(3.6, 1.4, Math.abs(p[0])) * ss(0.2, -0.7, n[1]) * ss(21, 18, p[2]);
      const palm = ss(0.2, 1.2, Math.hypot(p[0], 0) - 13.0) * ss(14, 12, p[2]);
      return { m: 'fur', s: 0.74 - 0.95 * cav + 0.42 * (ridge - 0.3) + 0.12 * Math.max(0, n[2]) + 0.16 * belly - 0.1 * ss(0.1, 1, n[1]) - 0.24 * ss(0.1, -0.9, n[2]) - 0.12 * palm };
    },
    skin: bodyW,
  });
  // fur breaking the line of the forearms and the elbows
  return f;
}

function tattoos({ S, o, body: f, R, jit }) {
  // ragged fur along the backs of the forearms and the elbows
  for (const s of SIDES) {
    const e = J.elbow[s]; const w = J.wrist[s]; const k = side(s); const fx = unit(sub(w, e));
    [[-0.05, 2.3], [0.2, 2.4], [0.44, 2.2], [0.68, 1.9]].forEach(([u, L], i) => {
      if (o.bracers && (u > 0 || o.fists)) return;
      const out = across([k * 0.6, 0.9, 0.35], fx); const r = mix(1.9, 1.5, u); const c = add(lerp3(e, w, u), mul(out, r));
      const d1 = unit(add(mul(fx, 0.8), mul(out, 0.5)));
      lockOf(S, `arm fur ${s}.${i}`, { pts: [sub(c, mul(out, 0.3)), add(c, mul(d1, L * 0.5)), add(add(c, mul(d1, L * 0.5)), mul(unit(add(fx, mul(out, 0.45))), L * 0.55))], out: add(out, [0, 0, 0.3]), W: 0.75, seg: 4, base: 0.62, tipS: 0.84, tone: jit(0.03), flank: 0.14, skin: u < 0.1 ? only(`arm${s}`) : only(`fore${s}`) }, R, 3);
    });
  }
  const t = o.tats; if (!t) return;
  const put = (name, pts, w, seg, extra = {}) => decal(S, name, f, { pts, w, seg, m: t.m, s: t.s ?? 0.55, glow: t.glow ?? 0, skin: bodyW, ao: t.glow ? 0 : 0.4, ...extra });
  const taper = (w) => (u) => w * (0.25 + 0.75 * Math.sin(Math.PI * clamp(0.12 + u * 0.8)));
  for (const s of SIDES) {
    const k = side(s);
    if (o.chestTats !== false) {
      // the pecs: an almond eye with a swirl in it
      const c = [k * 2.95, -4.2, 21.3];
      const X = [k, 0.2, 0.32]; const Y = [0, 0, 1];
      const rim = Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2; const r = Math.abs(Math.sin(a)) ** 1.25 * Math.sign(Math.sin(a)); return add(c, add(mul(X, Math.cos(a) * 2.0), mul(Y, r * 1.18))); });
      put(`pec ${s}`, rim, 0.24, 28);
      put(`pec swirl ${s}`, spiral(add(c, [0, 0, 0]), X, Y, { r: 0.95, r1: 0.16, turns: 1.15, a0: 200, squash: 0.8, dir: 1 }), 0.2, 14);
    }
    if (o.shoulderTats !== false) {
      const d = J.shoulder[s];
      const n = unit([k * 0.82, -0.55, 0.32]); const y = across([0, 0, 1], n); const x = cross(y, n);
      put(`shoulder ${s}`, spiral(add(add(d, [k * 0.4, 0, 0]), mul(n, 3.0)), x, y, { r: 1.8, r1: 0.25, turns: 1.5, a0: 150, dir: k }), taper(0.38), 24);
    }
    if (o.backTats !== false) {
      const c = [k * 3.2, 5.0, 20.7]; const y = [0, 0, 1]; const x = [-k, 0, 0];
      put(`blade ${s}`, spiral(c, x, y, { r: 1.45, r1: 0.2, turns: 1.5, a0: 30, dir: 1 }), taper(0.27), 24);
      put(`blade line ${s}`, [[k * 1.6, 4.9, 18.2], [k * 2.8, 4.8, 17.9], [k * 4.0, 4.0, 18.3]], taper(0.2), 8);
    }
    if (o.flankTats !== false) [[18.2, 0], [16.9, 0.15], [15.7, 0.3]].forEach(([z, d], i) => put(`flank ${s}.${i}`, [[k * 2.5, -3.2, z - 0.5], [k * 3.6, -2.6, z + 0.25], [k * (4.5 - d), -1.3, z + 0.8]], taper(0.2), 7));
    if (!o.bracers) {
      const e = J.elbow[s]; const w = J.wrist[s]; const fx = unit(sub(w, e));
      [0.3, 0.52, 0.72].forEach((u, i) => {
        const c = lerp3(e, w, u); const n = across([k * 0.8, -0.75, 0.5], fx); const b = cross(fx, n);
        const pt = (a, v) => add(add(c, mul(fx, v)), add(mul(n, Math.cos(a) * 2.2), mul(b, Math.sin(a) * 2.2)));
        put(`stripe ${s}.${i}`, [pt(-1.05, -0.5), pt(-0.35, 0.15), pt(0.35, 0.15), pt(1.0, -0.5)], taper(0.36 - i * 0.03), 8);
      });
    }
  }
}

function legs({ S, o }) {   // returns its field: the plates are laid on it
  // where the plates lie the skin under them is bark too: below the knee, and the outside of the thigh
  const under = (p) => {
    const s = p[0] > 0 ? 'L' : 'R'; const h = J.hip[s]; const k = J.knee[s]; const x = Math.abs(p[0]);
    const t = clamp((p[2] - k[2]) / (h[2] - k[2])); const c = lerp3(k, h, t);
    if ((o.greaves || o.legRamp) && p[2] < k[2] - 0.3) return true;
    if (o.legRamp) return p[2] < 16 && (x - Math.abs(c[0]) > -1.3 + 0.35 * Math.sin(p[2] * 1.4) || p[1] > c[1] + 2.4);
    return o.thighs && t < 0.72 - 0.4 * ss(0.5, 1.8, p[1] - c[1]) && x - Math.abs(c[0]) > -0.5 + 0.25 * (p[1] - c[1]) * (p[1] < c[1] ? 1 : -0.2) + 1.6 * ss(0.45, 0.72, t);
  };
  const f = field([-14, -7.5, 2.4], [14, 6.5, 17], 0.24);
  f.add(ell([4.7, 3.7, 2.8], [0, 0.7, 14.2]));
  f.add(both(ell([2.6, 2.4, 2.4], [2.4, 2.2, 13.4])), 1.4);
  for (const s of SIDES) {
    const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; const m = side(s);
    f.add(cone(add(h, [m * 0.3, 0, 0]), k, 3.3, 2.5), 1.0);
    f.add(ell([1.9, 1.7, 3.2], add(lerp3(h, k, 0.5), [m * 0.3, -1.4, 0.6]), (() => { const z = unit(sub(k, h)); const y = across([0, 1, 0], z); return [cross(y, z), y, z]; })()), 0.5);   // quads
    f.add(cone(k, a, 2.25, 1.75), 0.8);
    f.add(ell([1.7, 1.8, 2.3], add(lerp3(k, a, 0.4), [0, 1.2, 0])), 0.9);
  }
  S.surface('legs', f, {
    tris: 1150, crease: 1.0, ao: 0.4,
    paint: (p, n, { cav, ridge }) => (under(p) ? (o.legRamp ? { m: o.legRamp, s: 0.62 - 0.9 * cav + 0.3 * (ridge - 0.3) + 0.12 * Math.sin(p[2] * 2.2 + p[0]) } : { m: 'bark', s: 0.3 }) : { m: 'fur', s: 0.68 - 1.1 * cav + 0.3 * (ridge - 0.3) - 0.22 * ss(0.1, -0.9, n[2]) }),
    skin: legW,
  });
  return f;
}

function feet({ S }) {
  const foot = field([-4.6, -7.6, -0.6], [4.6, 4.2, 5.2], 0.17);
  foot.add(cone([0, 0.2, 3.3], [0, 0.4, 2.2], 1.75, 1.9));
  foot.add(ell([2.0, 1.9, 1.4], [0, 1.3, 1.3]), 0.7);
  foot.add(ell([2.7, 2.5, 1.45], [0, -1.6, 1.5]), 0.9);
  for (const x of [-2.1, -0.72, 0.72, 2.1]) {
    const y = -3.6 + 0.16 * x * x;
    foot.add(cone([x * 0.8, -1.9, 1.7], [x * 1.05, y, 1.2], 0.85, 0.88), 0.14);
  }
  foot.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.2);
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = side(s) * 20 * DEG;
    const place = placeAt([a[0], a[1] - 0.2, 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    S.surface(`foot ${s}`, foot, { tris: 480, place, crease: 0.7, ao: 0.6, skin: shinW(s), paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.64 - 0.95 * cav + 0.22 * ridge + 0.1 * n[2] }) });
    [-2.1, -0.72, 0.72, 2.1].forEach((x, i) => {
      const y = -3.6 + 0.16 * x * x - 0.45;
      const P = [[x * 1.05, y + 0.3, 1.45], [x * 1.13, y - 0.9, 1.35], [x * 1.18, y - 1.95, 0.12]].map((p) => place.p(p));
      S.sweep(`toe claw ${s}${i}`, { pts: P, seg: 4, sides: 5, up: place.n([0, 0, 1]), caps: false, ao: 0.4, width: (u) => 0.55 * (1 - u ** 1.7) + 0.03, thick: (u) => 0.6 * (1 - u ** 1.7) + 0.03, paint: ({ t: u, top }) => ({ m: 'claw', s: 0.35 + 0.3 * u + 0.35 * Math.max(0, top) }), skin: only(`foot${s}`) });
    });
  }
}

function hands({ S, o }) {
  // a big loose claw: broad palm, four thick fingers curling in, a thumb to the front
  const palm = field([-3.8, -1.6, -3], [3.8, 4.6, 2.6], 0.15);
  palm.add(cone([0, -0.8, 0], [0, 0.6, 0], 1.55, 1.6));
  palm.add(rbox([1.95, 1.7, 1.1], [0, 1.6, 0], 0.85), 0.6);
  for (let i = 0; i < 4; i++) { const x = 1.55 - i * 1.03; palm.add(ell([0.62, 0.75, 0.62], [x, 3.05 - Math.abs(i - 1.3) * 0.18, 0.55]), 0.35); }
  palm.add(cone([1.5, 0.7, -0.4], [2.4, 1.6, -0.9], 0.95, 0.85), 0.5);
  const fing = field([-4.4, 1.2, -4.4], [4.4, 7.6, 2.4], 0.15);
  const tips = [];
  for (let i = 0; i < 4; i++) {
    const x = 1.55 - i * 1.03; const y0 = 2.9 - Math.abs(i - 1.3) * 0.18; const L = [0.95, 1.1, 1.05, 0.86][i]; const sp = 1 + 0.12 * (1.5 - i) * 0.4;
    const q = [[x, y0, 0.25], [x * 1.12 * sp, y0 + 1.5 * L, 0.35], [x * 1.18 * sp, y0 + 2.5 * L, -0.55]];
    fing.add(cone(q[0], q[1], 0.78, 0.72), 0.06); fing.add(cone(q[1], q[2], 0.72, 0.58), 0.06);
    tips.push([q[2], [x * 1.2 * sp, y0 + 3.4 * L, -1.95]]);
  }
  const thumb = [[2.4, 1.5, -0.9], [2.85, 2.9, -1.5], [2.5, 3.9, -2.1]];
  fing.add(cone(thumb[0], thumb[1], 0.86, 0.72), 0.06); fing.add(cone(thumb[1], thumb[2], 0.72, 0.56), 0.06);
  tips.push([thumb[2], [2.0, 4.8, -3.1]]);
  for (const s of SIDES) {
    const place = handPlace[s];
    const hand = () => [[`hand${s}`, 1]];
    const fw = (p) => { const y = dot(sub(p, J.fing[s]), handAxes[s][1]); const w = ss(-0.5, 0.7, y); return [[`hand${s}`, 1 - w], [`fing${s}`, w]]; };
    const dark = (y) => ss(0.4, 2.6, y);
    S.surface(`palm ${s}`, palm, { tris: 380, place, skin: (p) => { const y = dot(sub(p, J.wrist[s]), handAxes[s][1]); const w = ss(-1.4, 0.2, y); return [[`fore${s}`, 1 - w], ...scaleW(hand(), w)]; }, ao: 0.55, crease: 0.7, paint: (p, n, { cav, ridge }) => ({ m: o.glove ?? (p[1] > 2.0 + 0.5 * Math.sin(p[0] * 4) ? 'paw' : 'fur'), s: 0.74 - 0.34 * dark(p[1]) - 0.8 * cav + 0.2 * ridge - 0.2 * ss(0, -1, n[2]) }) });
    S.surface(`fingers ${s}`, fing, { tris: 520, place, skin: fw, ao: 0.5, crease: 0.55, paint: (p, n, { cav, ridge }) => ({ m: o.glove ?? 'paw', s: 0.62 - 0.75 * cav + 0.28 * ridge - 0.2 * ss(0, -1, n[2]), glow: o.handGlow ? o.handGlow * ss(3, 6, p[1]) : 0 }) });
    tips.forEach(([a, b], i) => {
      const mid = add(lerp3(a, b, 0.5), [0, 0.25, 0.22]);
      S.sweep(`claw ${s}${i}`, { pts: [a, mid, b].map((p) => place.p(p)), seg: 4, sides: 5, up: place.n([0, 0.4, 1]), caps: false, ao: 0.3, width: (u) => 0.46 * (1 - u ** 1.6) + 0.02, paint: ({ t: u, top }) => ({ m: 'claw', s: 0.3 + 0.3 * u + 0.4 * Math.max(0, top) }), skin: only(`fing${s}`) });
    });
  }
}

/**
 * A mouth that opens as one muzzle. Both lips follow the same outline: where the head's skin `f` (blended, not yet carved) crosses the lip line
 * `lipZ(x, y)`, as far back as the corners at (+-xc, yc), where the muzzle meets the cheek. All in the head's own frame.
 *   const m = mouthOf(f, spec); m.carve();      cuts the opening and an arched palate out of f; then S.surface(f) with m.inside(p, n) in its paint
 *   m.finish(S, { place, … })                   the jaw, as wide as the upper lip; the throat, a red lining weighted from the head to the jaw that
 *                                               stretches as it opens and keeps the corners joined; teeth along both lips; the tongue
 * `up` / `down` (x) part the lips where a grin shows its teeth at rest, `deep` is how thick the jaw is in front, `yb` where the throat ends.
 */
export function mouthOf(f, { lipZ, xc, yc, yb = yc + 1.9, up = () => 0, down = () => 0, deep = 1.3 }) {
  const N = 48; const R = Array.from({ length: N + 1 }, (_, i) => {
    const th = (i / N - 0.5) * Math.PI; let r = 0.4;
    for (; r < 6; r += 0.05) { const x = Math.sin(th) * r; const y = yc - Math.cos(th) * r; if (f.at(x, y, lipZ(x, y) + 0.12) > 0) break; }
    return Math.min(r - 0.05, xc / Math.max(1e-3, Math.abs(Math.sin(th))));
  });
  const rim = (th) => { const q = clamp(th / Math.PI + 0.5) * N; const i = Math.min(N - 1, Math.floor(q)); return mix(R[i], R[i + 1], q - i); };
  /** How far outside (> 0) or inside the lips a point lies, seen from above. */
  const lat = (x, y) => (y <= yc ? Math.hypot(x, y - yc) - rim(Math.atan2(x, yc - y)) : Math.abs(x) - xc);
  const zu = (x, y) => lipZ(x, y) + up(x); const zd = (x, y) => lipZ(x, y) + 0.2 - (down(x) > 0 ? Math.min(0.24, down(x) * 4) : 0) - down(x);   // the jaw's rim stands up behind the upper lip
  const box = { lo: [-xc - 1, yc - 6, -6.5], hi: [xc + 1, yb + 1.5, 0] };
  const lipAt = (th, inset) => { const r = rim(th) - inset; return [Math.sin(th) * r, yc - Math.cos(th) * r]; };
  return {
    lat, lipAt,
    carve() {
      f.sub({ ...box, d: (x, y, z) => Math.max((z - zu(x, y)) * 0.95, (y < yc ? Math.abs(x) - xc - 0.3 : Math.abs(x) - xc) * 0.9, y - yb) }, 0.08);
      f.sub({ ...box, d: (x, y, z) => Math.max((z - zu(x, y) - 0.62 * Math.max(0, 1 - (x / (xc + 0.2)) ** 2)) * 0.9, lat(x, y) + 0.5, y - yb) }, 0.12);
    },
    /** The paint of the roof of the mouth and the gum under the lip, or null on the outside. */
    inside(p, n) {
      if (Math.abs(p[0]) < xc - 0.05 && p[1] > yb - 0.1 && p[1] < yb + 1.6 && p[2] < zu(p[0], p[1]) - 0.1) return { m: 'mouth', s: 0.12 };   // under the skull, behind the throat
      if (p[1] > yb + 0.15 || Math.abs(p[0]) > xc + 0.1 || p[2] > zu(p[0], p[1]) + 0.72) return null; const l = lat(p[0], p[1]);
      if (l < -0.4 && (n[2] < 0.1 || p[2] < zu(p[0], p[1]) + 0.66)) return { m: 'mouth', s: 0.62 - 0.4 * ss(yc - 0.5, yb, p[1]) + 0.1 * Math.sin(p[1] * 7) };
      if (p[1] > yc - 0.25 && p[2] < zu(p[0], p[1]) + 0.05 && (n[0] * p[0] < 0 || n[1] < -0.6)) return { m: 'mouth', s: 0.24 };   // the walls beside the jaw
      return n[2] < -0.55 && p[2] < zu(p[0], p[1]) + 0.12 ? { m: 'ink', s: 0.5 } : null;
    },
    finish(S, { place, tris = 520, chin = [], fur = 'fur', tone = 0.82, tongue: tg = 'tongue', bone = 'bone', teeth: size = 1, strips = null }) {
      const jaw = field([-xc - 1, yc - 5, -6], [xc + 1, 2.4, -0.8], 0.15); const H = (y) => mix(deep + 0.2, deep + 0.75, ss(yc - 2, yc + 1, y));
      const dep = (x, y, z) => zd(x, y) - z;
      jaw.add({ lo: jaw.lo, hi: jaw.hi, d: (x, y, z) => { const q = dep(x, y, z) / H(y); const in2 = 1 - Math.sqrt(Math.max(0, 1 - clamp(q) ** 2)); return Math.max((lat(x, y) + 0.07 + in2 * (y < yc ? 1.8 : 1.1)) * 0.85, dep(x, y, z) - H(y), y - 0.7); } });
      for (const [q, k] of chin) jaw.add(q, k);
      jaw.sub({ lo: jaw.lo, hi: [xc + 1, 2.4, 0], d: (x, y, z) => (z - zd(x, y)) * -0.95 }, 0.08);
      jaw.sub({ lo: jaw.lo, hi: jaw.hi, d: (x, y, z) => Math.max(lat(x, y) + 0.46 + 0.9 * (1 - Math.sqrt(Math.max(0, 1 - clamp(dep(x, y, z) / H(y)) ** 2))), dep(x, y, z) - 0.92, y - yb + 0.2) }, 0.15);
      S.surface('jaw', jaw, {
        place, whole: true, skin: only('jaw'), tris, crease: 0.6, ao: 0.4,
        paint: (p, n, { cav }) => {
          const l = lat(p[0], p[1]); const d = dep(...p);
          const outw = n[0] * p[0] + n[1] * (p[1] - yc);
          if (l < -0.3 && d < 1.05 && (n[2] > 0.6 || outw < 0.1) && n[2] > -0.3) return { m: 'mouth', s: 0.6 - 0.35 * ss(yc - 0.4, yb, p[1]) };
          return d < 0.22 ? { m: 'ink', s: 0.5 } : { m: fur, s: tone - 0.7 * cav - 0.3 * ss(0, -0.9, n[2]) };
        },
      });
      // the lining: from corner to corner round the back of the mouth, both faces, its front edges drawn in so the open corner is round
      const path = [[xc - 0.1, yc - 0.12], [xc - 0.12, yc + 0.6], [xc - 0.25, yb - 0.75], [xc * 0.55, yb - 0.45], [0, yb - 0.4]]; const run = [...path, ...path.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; const nu = 14; const nv = 4;
      for (const face of [1, -1]) {
        const v = []; const T = [];
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
          const u = i / nu; const t = j / nv; let [x, y] = spline(run, u); const edge = ss(0.16, 0, Math.min(u, 1 - u)); y += 0.62 * edge * Math.sin(Math.PI * t);
          const d = sub([...spline(run, Math.min(1, u + 0.02)), 0], [...spline(run, Math.max(0, u - 0.02)), 0]); const n = unit([-d[1], d[0], 0]); const inw = n[0] * x + n[1] * (y - yc - 0.6) > 0 ? mul(n, -1) : n;
          const p = add([x, y, mix(zu(x, y) + 0.3, zd(x, y) - 0.3, t)], mul(inw, 0.03 * face));
          v.push({ p: place.p(p), n: place.n(mul(inw, face)), m: face > 0 ? 'mouth' : 'ink', s: face > 0 ? 0.5 * edge + 0.16 : 0.6, ao: 0.1, skin: [['head', 1 - t], ['jaw', t]] });
        }
        const k = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * k + i; T.push(a, a + 1, a + k, a + 1, a + k + 1, a + k); }
        if (dot(cross(sub(v[T[1]].p, v[T[0]].p), sub(v[T[2]].p, v[T[0]].p)), v[T[0]].n) < 0) for (let i = 0; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
        mesh(S, `lining ${face}`, v, T, { ghost: true });
      }
      // teeth: along the lips, rooted in the gum, hidden behind the other lip while the mouth is shut
      const tooth = (name, th, L, r, top) => {
        const [x, y] = lipAt(th * DEG, 0.62); const z = top ? zu(x, y) + 0.2 : zd(x, y) - 0.25; const e = top ? -1 : 1; const [ox, oy] = lipAt(th * DEG, 0.7);
        S.sweep(name, { pts: [[x, y, z], [ox, oy, z + e * L * 0.6], [ox, oy + 0.05, z + e * L]].map((p) => place.p(p)), seg: 2, sides: 5, up: place.n([0, -1, 0]), caps: false, whole: true, ao: 0.1, width: (t) => r * (1 - t ** 1.5) + 0.02, paint: ({ t }) => ({ m: bone, s: 0.82 + 0.16 * t }), skin: only(top ? 'head' : 'jaw') });
      };
      if (!strips) for (const k of [1, -1]) {
        [[7, 0.5, 0.15], [20, 0.55, 0.16], [35, 0.92, 0.25], [51, 0.62, 0.19], [66, 0.55, 0.18]].forEach(([a, L, r], i) => tooth(`tooth ${k}${i}`, a * k, L * size, r * size, true));
        [[9, 0.45, 0.14], [27, 0.9, 0.22], [43, 0.55, 0.18], [59, 0.5, 0.17]].forEach(([a, L, r], i) => tooth(`lower tooth ${k}${i}`, a * k, L * size, r * size, false));
      }
      S.sweep('tongue', { pts: [[0, yb - 0.3, zd(0, yb) - 0.55], [0, (yb + yc) / 2 - 0.5, zd(0, yc) - 0.4], [0, lipAt(0, 1.05)[1], zd(0, yc - 1) - 0.62]].map((p) => place.p(p)), seg: 4, sides: 6, up: place.n([0, 0, 1]), whole: true, ao: 0.2, width: (t) => Math.max(0.78, xc - 1.35) * Math.sqrt(1 - 0.85 * t ** 3), thick: 0.2, paint: ({ side: x }) => ({ m: tg, s: 0.6 + 0.2 * Math.abs(x) }), skin: only('jaw') });
    },
  };
}

const mouthZ = (x) => -2.72 + 0.05 * x * x;                       // the lip line: a smirk, its corners up
const tiltEye = () => { const x = unit([0.9, 0.4, 0.4]); const y = across([0.38, -0.92, 0.05], x); return [x, y, cross(x, y)]; };

export const EYE_AXES = Object.fromEntries(SIDES.map((s) => { const [, y, z] = tiltEye().map((v) => headPlace.n([side(s) * v[0], v[1], v[2]])); return [s, [cross(y, z), y, z]]; }));

function head({ S, R, jit, o }) {
  const M = (q) => both(q);
  const f = field([-6, -8, -5.4], [6, 6, 6.2], 0.14);
  f.add(ell([3.75, 3.7, 3.5], [0, 0.8, 0.9]));
  f.add(cone([0, 0.4, 2.0], [0, 1.0, 4.0], 2.7, 1.9), 1.2);                                    // the high crown the hair is tied on
  f.add(M(ell([1.75, 2.0, 1.75], [2.35, -1.2, -1.5])), 0.9);                                     // broad cheeks
  f.add(cone([0, -1.6, -1.45], [0, -4.35, -1.75], 1.95, 1.25), 1.1);                             // a short, square muzzle
  f.add(M(ell([0.95, 1.0, 0.8], [0.85, -4.6, -2.05])), 0.35);                                    // the two pads of the upper lip
  f.add(M(cone([1.1, -4.4, -2.2], [2.9, -1.9, -1.9], 0.55, 0.75)), 0.5);                         // the lip running back
  f.add(cone([0, -1.9, 0.7], [0, -4.7, -0.85], 0.95, 0.72), 0.8);                                // the bridge
  f.add(M(cone([0.45, -3.7, -0.02], [2.2, -3.1, 0.75], 0.44, 0.6)), 0.5);                       // the brows: a hard V
  f.add(M(cone([2.2, -3.1, 0.75], [3.5, -1.6, 1.6], 0.6, 0.3)), 0.5);
  f.add(M(ell([1.0, 0.8, 0.5], [2.6, -2.35, -1.05])), 0.6);                                      // the cheekbone under the eye
  f.sub(M(ell([1.16, 0.9, 0.31], [2.05, -3.72, -0.42], tiltEye())), 0.18);
  f.add(M(cone([2.8, -1.2, -2.55], [3.0, 0.2, -2.4], 0.82, 0.95)), 0.4);                          // the cheek beside the jaw
  const mouth = mouthOf(f, { lipZ: mouthZ, xc: 2.35, yc: -2.75, yb: -0.9 }); const whole = field(f.lo, f.hi, f.h); whole.v.set(f.v); mouth.carve();
  S.surface('head', f, {
    place: headPlace, whole: true, skin: only('head'), tris: 2250, crease: 0.7, error: 0.03, colour: 1.1, ao: 0.6,
    paint: (p, n, { cav, ridge }) => {
      const x = Math.abs(p[0]);
      const T = tiltEye(); const q = [x - EYE[0], p[1] - EYE[1], p[2] - EYE[2]];
      const e = Math.hypot(dot(T[0], q) / 1.32, dot(T[1], q) / 1.5, (dot(T[2], q) - 0.04) / 0.4);
      if (e < 1) return { m: 'ink', s: 0.35 };
      const inner = mouth.inside(p, n); if (inner) return inner;
      if (p[1] < -3.6 && Math.hypot(x, (p[2] + 1.95) * 0.35) < 0.13 && p[2] < -1.35) return { m: 'ink', s: 0.8 };   // the cleft under the nose
      // the art's mask: a cream V over the brows, a light muzzle, the crown and the cheeks darker towards the ruff
      const vee = ss(0.75, 0.2, Math.abs(p[2] - (0.78 + (x - 1.4) * 0.52))) * ss(4.2, 3.0, x) * ss(0.4, 0.9, x) * ss(-0.5, -1.4, p[1]);
      const muz = ss(-2.6, -3.8, p[1]);
      return { m: 'fur', s: 0.78 - 0.85 * cav + 0.2 * (ridge - 0.3) + 0.2 * vee + 0.12 * muz - 0.1 * ss(-0.5, 1.6, p[1]) - 0.2 * ss(1.3, 1.0, e) };
    },
  });
  // the nose
  const nf = field([-1.6, -7, -2.4], [1.6, -4, 0.4], 0.1);
  nf.add(ell([0.86, 0.62, 0.52], [0, -5.45, -1.02])); nf.add(ell([0.5, 0.5, 0.42], [0, -5.5, -1.35]), 0.3);
  nf.sub(both(ell([0.2, 0.35, 0.15], [0.42, -6.0, -1.12])), 0.08);
  S.surface('nose', nf, { place: headPlace, skin: only('head'), tris: 150, ao: 0.2, crease: 0.4, paint: (p, n) => ({ m: 'nose', s: 0.25 + 0.75 * ss(0.35, 0.95, n[2]) }) });
  mouth.finish(S, { place: headPlace, chin: [[cone([0, 0.2, -3.2], [0, -3.4, -3.3], 1.5, 1.0), 0.3], [ell([1.15, 0.8, 0.7], [0, -4.15, -3.35]), 0.4]] });
  // the smirk runs on over the cheek
  for (const m of [1, -1]) decal(S, `smirk ${m}`, whole, { pts: [[2.05 * m, -3.6, mouthZ(2.05)], [2.7 * m, -3.2, mouthZ(2.7) + 0.05], [3.4 * m, -2.4, mouthZ(3.4) + 0.12]], w: (t) => 0.1 * (1 - 0.8 * t), seg: 6, m: 'ink', s: 0.6, place: headPlace, skin: only('head'), ao: 0, lift: 0.05 });
  for (const s of SIDES) {
    const e = field([0.4, -5, -1.6], [3.7, -2.0, 0.9], 0.08);
    e.add(ell([1.02, 0.46, 0.31], [EYE[0], EYE[1], EYE[2]], tiltEye()));
    const T = tiltEye();
    S.surface(`eye ${s}`, e, {
      place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]]), skin: only(`eye${s}`), tris: 150, ao: 0,
      paint: (p) => {
        const q = [p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; const u = dot(T[0], q); const v = dot(T[2], q);
        if (o.eyes) return { m: o.eyes, s: 1 - 0.5 * Math.hypot(u / 1.1, v / 0.5), glow: o.eyeGlow ?? 1 };
        const d = Math.hypot(u + 0.12, v - 0.04);
        return d < 0.2 ? { m: 'ink', s: 0 } : d < 0.47 ? { m: 'iris', s: 0.85 - 0.6 * ss(-0.1, 0.4, v) } : { m: 'eye', s: 0.95 - 0.5 * ss(0.1, 0.4, v), glow: 0.12 };
      },
    });
  }
  // ears: small, round, brown inside
  for (const s of SIDES) {
    const k = side(s);
    const g = field([-2.4, -1.6, -1.6], [2.4, 1.6, 2.4], 0.13);
    g.add(ell([1.25, 0.62, 1.25], [0, 0, 0.6])); g.sub(ell([0.85, 0.5, 0.85], [0, -0.62, 0.68]), 0.15);
    const n = unit([k * 0.55, -0.85, 0.05]); const x = across([k, 0, 0.35], n); const z = cross(x, n);
    const place = placeAt(headPlace.p([k * 4.0, 0.2, 1.2]), [x, mul(n, -1), z[2] > 0 ? z : mul(z, -1)]);
    S.surface(`ear ${s}`, g, { place, skin: only(`ear${s}`), tris: 170, crease: 0.5, ao: 0.5, paint: (p, q, { cav }) => (p[1] < -0.02 && Math.hypot(p[0], p[2] - 0.66) < 0.82 ? { m: 'paw', s: 0.6 } : { m: 'fur', s: 0.72 - 0.4 * cav }) });
  }
  // the arrow: down the forehead to a point between the eyes; the shaft runs up under the tie and on over the crown
  const mk = { m: o.marks.m, glow: o.marks.glow ?? 0, place: headPlace, skin: only('head'), ao: o.marks.glow ? 0 : 0.35, lift: 0.09, across: 4 };
  const top = [[0, -1.0, 4.9], [0, -2.0, 3.6], [0, -2.8, 2.5], [0, -3.0, 1.75]];
  const sh = o.marks.shade ?? ((t) => 0.62 - 0.14 * t);
  const ag = o.marks.glowAt ? { glow: (t, x) => o.marks.glowAt(t, x) } : {};
  decal(S, 'arrow shaft', f, { ...mk, ...ag, pts: top, w: (t) => 0.62 + 0.18 * t, seg: 8, shade: sh });
  decal(S, 'arrow head', f, { ...mk, pts: [[0, -3.0, 1.95], [0, -3.4, 1.0], [0, -4.1, 0.05]], w: (t) => 1.95 * (1 - t) + 0.03, seg: 8, line: true, shade: (t) => 0.55 + 0.1 * t });
  decal(S, 'crown stripe', f, { ...mk, pts: [[0, 2.6, 4.6], [0.15, 3.9, 3.0], [0.35, 4.4, 1.2], [0.5, 4.4, -0.4]], w: 0.62, seg: 8, shade: sh, across: 2 });
  for (const m of [1, -1]) decal(S, `brow ${m}`, f, { pts: [[0.42 * m, -4.3, -0.35], [1.2 * m, -4.0, 0.0], [2.2 * m, -3.6, 0.42], [3.35 * m, -2.4, 0.98]], w: (t) => 0.3 * (1 - 0.75 * t ** 2) * (0.6 + 0.4 * ss(0, 0.2, t)), seg: 10, m: 'ink', s: 0.35, place: headPlace, skin: only('head'), ao: 0, lift: 0.07 });
  // cheek fur: jagged tufts from under the ear to the chin, framing the face
  const H = (p) => headPlace.p(p); const D = (v) => headPlace.n(unit(v));
  for (const m of [1, -1]) {
    [[3.55, -0.6, 0.2, 1, 0.55, -0.35, 2.5], [3.6, -0.9, -0.9, 1, 0.45, -0.6, 2.8], [3.4, -1.1, -2.0, 0.85, 0.35, -0.85, 2.8], [3.3, -1.0, -2.9, 0.6, 0.15, -1, 2.6], [1.6, -2.3, -4.05, 0.3, 0.3, -1, 2.0], [0.55, -2.5, -4.3, 0.1, 0.25, -1, 2.1]].forEach(([x, y, z, dx, dy, dz, L], i) => {
      const l = L * 1.15 * (1 + jit(0.08)); const a = H([x * m, y, z]); const b = add(a, mul(D([dx * m, dy, dz]), l * 0.5));
      lockOf(S, `cheek ${m}.${i}`, { pts: [a, b, add(b, mul(D([dx * m * 0.6, dy + 0.35, dz - 0.35]), l * 0.55))], out: D([m * 0.55, -1, 0.1]), W: 0.88, seg: 4, base: 0.6, tipS: 0.86, flank: 0.17, tone: -0.03 * (i % 2), full: 0.3, skin: only(i > 3 ? 'jaw' : 'head') }, R, o.thinFur ? 2 : 3);
    });
  }
  return f;
}

/** Antlers that grow like overlapping blades of bark: a long outer one and two shorter ones before it. */
function antlers({ S }) {
  const H = (p) => headPlace.p(p);
  for (const m of [1, -1]) {
    const X = (p) => H([p[0] * m, p[1], p[2]]);
    const horn = (name, pts, r0, seg) => S.sweep(name, {
      pts: pts.map(X), seg, sides: 7, up: [0, -1, 0.2], caps: false, width: (t) => r0 * (1 - t ** 1.9) * (1 - 0.35 * ss(0, 0.5, t)) + 0.04, thick: (t) => r0 * 0.82 * (1 - t ** 1.9) * (1 - 0.35 * ss(0, 0.5, t)) + 0.04, ao: 0.6,
      bump: (t, a) => 0.09 * Math.sin(a * 3 + t * 5), paint: ({ t, a }) => ({ m: 'antler', s: 0.34 + 0.42 * ss(0, 0.8, t) + 0.16 * Math.sin(a * 3 + t * 5) }), skin: only('head'),
    });
    horn(`antler ${m}`, [[2.6, 0.0, 2.6], [4.0, -0.2, 4.0], [5.0, -0.4, 6.0], [5.0, -0.7, 7.9], [4.7, -1.1, 9.3]], 1.25, 12);
    horn(`antler b ${m}`, [[2.5, -0.9, 2.7], [3.4, -1.1, 4.0], [3.9, -1.0, 5.4], [3.5, -0.9, 7.0]], 0.98, 8);
    horn(`antler c ${m}`, [[4.4, -0.2, 4.8], [5.6, -0.2, 5.6], [6.3, -0.1, 6.9]], 0.62, 6);
    horn(`antler d ${m}`, [[1.7, -1.0, 3.4], [2.1, -1.3, 4.6], [2.0, -1.1, 5.7]], 0.72, 6);
  }
}

function topknot({ S, R, jit }) {
  const at = headPlace.p([0, 1.0, 4.8]);
  S.sweep('tie', { pts: [add(at, [0, 0, -0.5]), add(at, [0.05, 0.05, 0.2]), add(at, [0.15, 0.1, 0.9])], seg: 4, sides: 12, up: [0, -1, 0], width: (t) => 1.75 + 0.22 * Math.sin(Math.PI * t), paint: ({ t, a }) => ({ m: 'gold', s: 0.55 + 0.25 * Math.sin(a * 9 + t * 8) }), skin: only('head'), ao: 0.6 });
  // the strands run over an egg of hair along meridians, from the tie at its near end to where the wind takes them off it
  const A = unit([0.74, 0.5, 0.5]); const E1 = across([0, 0, 1], A); const E2 = cross(A, E1);
  const La = 4.9; const Lb = 4.2; const C = add(add(at, mul(A, 4.1)), [0, 0.7, 0]);
  const on = (th, ph, k = 1) => add(C, add(mul(A, -Math.cos(th) * La * k), mul(add(mul(E1, Math.cos(ph)), mul(E2, Math.sin(ph))), Math.sin(th) * Lb * k)));
  const f = field(add(C, [-6.5, -6, -6]), add(C, [6.5, 6, 6]), 0.35);
  f.add(ell([La * 0.86, Lb * 0.84, Lb * 0.84], C, [A, E1, E2]));
  f.add(cone(add(at, [0, 0, 0.2]), C, 1.5, 2.2), 0.8);
  S.surface('hair mass', f, { tris: 400, error: 0.2, paint: () => ({ m: 'hair', s: 0.3 }), skin: (p) => hairW(p, 0.7 * ss(-4, 4, dot(sub(p, C), A))) });
  const wind = unit([0.9, 0.3, -0.22]);
  // [how many, where they let go of the egg (degrees from the tie), free length, width, lift]
  [[12, 48, 4.4, 1.15, 1.25, 0], [13, 80, 4.4, 1.25, 0.8, 0.5], [12, 112, 4.6, 1.3, 0.45, 0.2], [7, 142, 4.8, 1.25, 0.2, 0.6]].forEach(([n, off, free, W, lift, a0], r) => {
    for (let i = 0; i < n; i++) {
      const ph = ((i + a0) / n) * Math.PI * 2 + jit(0.14); const te = (off + jit(9)) * DEG;
      const k = 1.0 + 0.05 * (3 - r) + jit(0.02);
      const pts = [0.06, 0.4, 0.75, 1].map((q) => on(q * te, ph, k));
      const tan = unit(sub(on(te, ph, k), on(te - 0.12, ph, k))); const rad = unit(sub(pts[3], C));
      const low = ss(0.1, -0.7, rad[2]);
      const near = pts[3][1] < 1.9 && pts[3][0] > 0.8 && pts[3][2] < 37;   // the left antler stands clear of it: these swing back early
      if (near && r === 0) continue;
      const go = unit(add(add(mul(tan, 1), mul(rad, near ? 0.05 : lift)), near ? [0.2, 0.9, 0.35] : mul(wind, 0.5)));
      const L = free * (near ? 0.75 : 1) * (1 + jit(0.2)) * (1 + 0.1 * r);
      const p4 = add(pts[3], mul(go, L * 0.55));
      const p5 = add(p4, mul(unit(add(add(go, mul(wind, 0.35)), [0, 0, 0.35 - 1.0 * low + jit(0.35)])), L * 0.45));
      lockOf(S, `hair ${r}.${i}`, { pts: [...pts, p4, p5], out: (t, p) => sub(p, C), W: W * (1 + jit(0.12)), m: 'hair', base: 0.4, tipS: 0.82, flank: 0.4, tone: (i % 2 ? 0.12 : -0.08) + jit(0.08), seg: 6, full: 0.45, spread: 0.85, thick: 0.45, skin: (p, { t }) => hairW(p, t) }, R, 2);
    }
  });
}

const THROAT_Z = headPlace.p([0, -2, -3.7])[2];   // what stands above the jaw's underside there is inside the mouth's space
/** The ruff: rows of tufts round the neck, lying over the shoulders, a ragged V on the chest and a mantle down the back. */
function ruff({ S, R, jit, o, body: f }) {
  const settle = (p) => { let q = p; for (let i = 0; i < 6; i++) q = sub(q, mul(f.grad(...q), clamp(f.at(...q), -1.5, 1.5))); return { p: q, n: f.grad(...q, 0.5) }; };
  const tuft = (name, p, down, L, W, opt = {}, n = 2) => {
    const q = settle(p); const flow = across(down, q.n); const l = L * (1 + jit(0.14));
    const a = settle(add(q.p, mul(flow, l * 0.45))); const b = settle(add(a.p, mul(across(flow, a.n), l * 0.55)));
    lockOf(S, name, { pts: [add(q.p, mul(q.n, -0.15)), add(a.p, mul(a.n, 0.42)), add(b.p, mul(b.n, 0.5))], out: (t, c) => add(f.grad(...c, 0.8), [0, 0, 0.1]), W: W * (1 + jit(0.12)), seg: 4, base: 0.66, tipS: 0.88, flank: 0.17, tone: jit(0.05), full: 0.3, skin: (v) => bodyW(v), ...opt, dark: (v) => THROAT.in(v) < 1.2 && v[2] > THROAT_Z - (v[1] > THROAT.at[1] + 1.4 ? 1.8 : 0) }, R, o.thinFur ? 2 : n);
  };
  if (o.chestV) {
    // the V: three rows, lowest first, cream
    [[20.9, 2, 0.4, 2.9], [22.0, 3, 1.5, 3.1], [23.0, 5, 3.0, 3.2], [24.0, 6, 4.4, 3.2], [25.0, 6, 4.4, 2.8]].forEach(([z, n, half, L], r) => {
      for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; tuft(`vee ${r}.${i}`, [u * half, -4, z + 0.5 * Math.abs(u)], [-u * 0.45, -0.1, -1], L, 0.82, { tone: 0.12 + jit(0.04) - 0.04 * r }, 3); }
    });
  }
  // over the shoulders and round the back; the middle of the back carries the stripe
  const rows = [[22.6, 7, 5.6, 3.4], [23.9, 8, 6.0, 3.4], [25.1, 8, 5.2, 3.4], [26.2, 6, 3.6, 3.4]];
  const full = o.mantle === 'full';
  if (full) rows.forEach(([z, n, half, L], r) => {
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1; const x = u * half;
      tuft(`mantle ${r}.${i}`, [x + jit(0.2), 5.0 - 0.12 * x * x, z - 0.5 * u * u], [u * 0.35, 0.2, -1], L, 0.95, { base: 0.56, tipS: 0.8, tone: jit(0.05) }, 3);
    }
  });
  for (const m of [1, -1]) for (let i = 0; i < 6; i++) {
    const a = mix(-62, 62, i / 5) * DEG;
    if (full) tuft(`collar ${m}.${i}`, [m * (4.4 + 0.7 * Math.cos(a)), 0.4 + Math.sin(a) * 3.2, 25.2], [m * 0.9, Math.sin(a) * 0.5, -0.75], 3.4, 0.95, { base: 0.58, tipS: 0.84 }, 3);
    if (i < 5) tuft(`collar b ${m}.${i}`, [m * 3.4, 0.2 + Math.sin(a) * 2.6, 26.4], [m * 0.8, Math.sin(a) * 0.5, -0.8], 3.0, 0.95, { base: 0.6, tipS: 0.86 }, 2);
  }
  // the nape: from under the crown down onto the mantle, riding the head
  for (const [r, [z, n, half]] of [[-1.5, 5, 2.7], [0.2, 6, 3.3], [2.0, 5, 3.0]].entries()) for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1; const x = u * half; const y = 0.8 + 3.7 * Math.sqrt(Math.max(0.05, 1 - (x / 3.9) ** 2 - ((z - 0.9) / 3.8) ** 2));
    const p = headPlace.p([x, y - 0.2, z]); const nn = headPlace.n(unit([x * 0.3, 1, 0.1 * z])); const d1 = unit([u * 0.25, 0.5, -1]); const d2 = unit([u * 0.35, 0.28, -1]);
    const q = add(p, mul(d1, 2.0));
    lockOf(S, `nape ${r}.${i}`, { pts: [p, q, add(q, mul(d2, 2.2))], out: nn, W: 1.05, seg: 4, base: 0.6, tipS: 0.8, flank: 0.15, tone: jit(0.05), full: 0.3, skin: (v, { t }) => [['head', 1 - 0.5 * t], ['chest', 0.5 * t]] }, R, 2);
  }
  // the stripe over the fur: a ribbon of its own from the crown to the mantle's hem
  const mk = { m: o.marks.m, glow: o.marks.glow ? () => o.marks.glow : null, ao: o.marks.glow ? 0 : 0.35 };
  const rib = [[0.1, 3.4, 3.7], [0.3, 4.75, 2.0], [0.6, 5.35, 0.2]].map((p) => headPlace.p(p)).concat((full ? [27.0, 25.4, 23.8, 22.2, 20.8, 19.4] : [27.0, 25.8, 24.6]).map((z) => { const q = settle([0.45 * Math.sin((z - 15) * 0.8) + 0.25 * ss(24, 27, z), 6.5, z]); return add(q.p, mul(q.n, mix(0.25, 1.05, ss(19.8, 22.5, z)))); }));
  strand(S, 'nape stripe', { pts: rib, out: [0, 1, 0.25], W: 0.78, seg: 14, base: 0.62, tipS: 0.5, flank: 0.08, full: 0.02, thick: 0.18, soft: 0.5, ...mk, skin: (p) => { const h = ss(24.2, 27.4, p[2]); return [['head', h], ...scaleW(bodyW(p), 1 - h)]; } });
  if (o.spine > 20) return;
  // the stripe down the spine, a slow wave
  const sp = Array.from({ length: 7 }, (_, i) => { const z = mix(20.9, o.spine, i / 6); return [0.45 * Math.sin((z - 15) * 0.8), 5, z]; });
  decal(S, 'spine stripe', f, { pts: sp, w: 0.62, seg: 14, m: o.marks.m, s: 0.55, glow: o.marks.glow ?? 0, skin: bodyW, ao: o.marks.glow ? 0 : 0.4, lift: 0.12 });
}

const HIPS = [0, 0.7]; const beltAt = (a, r = 1) => [Math.sin(a) * 5.5 * r, HIPS[1] - Math.cos(a) * 4.35 * r];   // a = 0 in front, + to its left
/** Which way a skirt plate moves: the front and the back flap each hang from their own joint, the sides from the thighs. */
export const skirtW = (a) => (p) => {
  const h = 0.92 * ss(15.0, 11.0, p[2]); const c = Math.cos(a); const s = Math.sin(a) > 0 ? 'L' : 'R';
  const fr = ss(0.45, 0.85, c); const bk = ss(0.45, 0.85, -c); const sd = 1 - fr - bk;
  return [['body', 1 - h], ['skirtF', h * fr], ['skirtB', h * bk], [`leg${s}`, h * sd * 0.8], ['body', h * sd * 0.2]];
};
function skirt({ S, jit, o }) {
  const row = (name, n, z, L, W, off, tone, lean, len = () => 1) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + off) / n) * Math.PI * 2; const [x, y] = beltAt(a);
      const out = unit([Math.sin(a), -Math.cos(a), 0.1]);
      const dir = unit(add([0, 0, -1], mul(out, lean)));
      plate(S, `${name} ${i}`, { root: add([x, y, z + jit(0.15)], mul(out, -0.25)), dir, end: [0, 0, -1], out: across(out, dir), L: L * len(a) * (1 + jit(0.06)), W, edge: o.barkEdge ? o.barkEdge(i) : null, tone: tone + jit(0.05), flip: i % 2 ? 1 : -1, seg: 4, skin: skirtW(a) });
    }
  };
  const long = (a) => 0.72 + 0.62 * ss(0.55, 0.98, Math.cos(a)) + 0.3 * ss(0.5, 0.95, -Math.cos(a));
  row('skirt low', 11, 14.0, 6.2, 1.6, 0.5, -0.1, 0.16, long);
  row('skirt', 11, 14.8, 5.0, 1.7, 0, 0.06, 0.26, long);
  // the belt: a crown of short blades standing up round the waist
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2; const [x, y] = beltAt(a, 1.0); const out = unit([Math.sin(a), -Math.cos(a), 0]);
    const dir = unit([Math.sin(a) * 0.02 + jit(0.12), -Math.cos(a) * 0.02, 1]);
    plate(S, `belt ${i}`, { root: add([x, y, 13.3 - (i % 2) * 0.4], mul(out, 0.15 + 0.2 * (i % 2))), dir, out: across(out, dir), L: 3.4 + (i % 2) * 0.5 + jit(0.2), W: 1.35, tone: (i % 2 ? 0.1 : -0.04) + jit(0.06), flip: i % 2 ? 1 : -1, skin: only('body'), seg: 4 });
  }
}

/** A point pushed out onto a field's skin, with the way out there. */
export const settleOn = (f) => (p) => { let q = p; for (let i = 0; i < 8; i++) q = sub(q, mul(f.grad(...q), clamp(f.at(...q), -1.5, 1.5))); return { p: q, n: f.grad(...q, 0.6) }; };

/** Bark laid over the thighs like feathers: three rows, tips up and out, the outer ones standing off the hip. */
function thighs({ S, jit, legs: f, o }) {
  const on = settleOn(f);
  for (const s of SIDES) {
    const h = J.hip[s]; const k = J.knee[s]; const m = side(s); const up = unit(sub(h, k));
    const fwd = across([m * 0.15, -1, 0], up); const outw = across([m, 0, 0.5], up);
    const put = (name, u, g, L, W, lift, spread, tone) => {
      const r = add(mul(fwd, Math.cos(g)), mul(outw, Math.sin(g)));
      const q = on(add(lerp3(k, h, u), mul(r, 3.2)));
      const flow = unit(add(across(up, q.n), mul(outw, spread)));
      const dir = unit(add(flow, mul(q.n, lift)));
      plate(S, `thigh ${s}${name}`, { root: add(q.p, mul(q.n, 0.1)), dir, end: unit(add(dir, [m * 0.12 * spread, 0, 0.3])), out: across(q.n, dir), L: L * (1 + jit(0.05)), W, T: 0.36, tone: tone + jit(0.05), flip: name % 2 ? 1 : -1, skin: only(`leg${s}`), seg: 4, edge: o.barkEdge ? o.barkEdge(name) : null });
    };
    // upper row first, so the lower ones lie over it
    [[0.5, 0.25, 4.6, 1.45], [0.46, 0.95, 5.0, 1.5], [0.4, 1.65, 4.8, 1.45], [0.34, 2.4, 4.6, 1.5]].forEach(([u, g, L, W], i) => put(i, u, g, L, W, 0.2, 0.12, -0.06));
    [[0.2, -0.1, 5.2, 1.5], [0.17, 0.6, 5.8, 1.6], [0.12, 1.3, 6.2, 1.6], [0.06, 2.0, 5.6, 1.5], [0.02, 2.75, 4.6, 1.5]].forEach(([u, g, L, W], i) => put(4 + i, u, g, L, W, 0.3, 0.22 + 0.08 * i, 0.03));
    [[-0.12, 0.3, 4.4, 1.35], [-0.14, 1.0, 5.6, 1.45], [-0.16, 1.7, 5.2, 1.4]].forEach(([u, g, L, W], i) => put(9 + i, u, g, L, W, 0.36, 0.3 + 0.12 * i, 0.08));
  }
}

function greaves({ S, jit }) {
  for (const s of SIDES) {
    const k = J.knee[s]; const a = J.ankle[s]; const ax = unit(sub(k, a));
    const c0 = add(a, [0, 0.1, -1.2]); const saw = (t) => { const x = t * 4.2; return x - Math.floor(x); };
    // bark wound round the shin in overlapping rolls, then blades standing up it
    S.sweep(`greave ${s}`, {
      pts: [c0, lerp3(c0, k, 0.35), lerp3(c0, k, 0.7), lerp3(c0, k, 1.05)], seg: 13, sides: 14, up: [0, -1, 0], caps: false, ao: 0.6,
      width: (t) => 2.2 + 0.55 * t + 0.34 * (1 - saw(t)), paint: ({ t, a: g }) => ({ m: 'bark', s: 0.62 - 0.42 * saw(t) + 0.1 * Math.sin(g * 5 + t * 9) }), skin: shinW(s),
    });
    for (let i = 0; i < 8; i++) {
      const g = ((i + 0.5) / 8) * Math.PI * 2; const r = [Math.sin(g), -Math.cos(g), 0]; const out = across(r, ax);
      const dir = unit(add(ax, mul(out, 0.2)));
      plate(S, `shin ${s}${i}`, { root: add(lerp3(a, k, 0.16 + 0.16 * (i % 2)), mul(out, 2.35 + 0.1 * (i % 2))), dir, end: unit(add(ax, mul(out, 0.26))), out: across(out, dir), L: 5.0 + (i % 2) * 0.6 + jit(0.25), W: 1.3, tone: (i % 2 ? 0.08 : -0.04) + jit(0.05), flip: i % 2 ? 1 : -1, seg: 4, skin: only(`shin${s}`) });
    }
  }
}

/** The tail: a core hidden under rows of long tufts that flow to the tip, grey on the inside of the curl, cream outside. */
export function tail({ S, R, jit, o }) {
  const tailAt = (u) => spline(o.tailPath, u); const RT = (u) => spline1(o.tailR, u); const [ox, oz] = o.tailInner ?? [7.5, 17];
  const frame = (u) => ({ tan: unit(sub(tailAt(Math.min(1, u + 0.01)), tailAt(Math.max(0, u - 0.01)))) });
  // e1 points to the inside of the curl or the outside: the outside is away from (8, _, 16)
  const outer = (u) => { const c = tailAt(u); const { tan } = frame(u); return across([c[0] - ox, 0, c[2] - oz], tan); };
  const mats = o.tailRamps ?? ['tailG', 'tailC'];
  S.sweep('tail core', { pts: o.tailPath, seg: 26, sides: 10, up: (t) => outer(t), width: (t) => RT(t) * 0.86, ao: 0.6, paint: ({ top, t }) => ({ m: top > 0.35 ? mats[1] : mats[0], s: 0.4 + 0.15 * t }), skin: (p, { t }) => tailW(t) });
  const rows = o.tailRows ?? 8; const per = 8;
  for (let r = 0; r < rows; r++) {
    const u0 = mix(0.03, 0.74, r / (rows - 1));
    for (let i = 0; i < per; i++) {
      const a = ((i + (r % 2) * 0.5) / per) * Math.PI * 2 + jit(0.12);
      const cream = Math.cos(a) > 0.12; const du = (o.tailFlow ?? 1) * (cream ? 0.27 : 0.25) * (1 + jit(0.15)); const swirl = jit(0.12);
      const at = (t, k) => { const u = Math.min(0.985, u0 + du * t); const c = tailAt(u); const up = outer(u); const b = cross(frame(u).tan, up); const g = a + swirl * t; return add(c, mul(add(mul(up, Math.cos(g)), mul(b, Math.sin(g))), RT(u) * k + (cream ? 0.9 : 0.35) * t * t)); };
      const pts = [at(0, 0.82), at(0.33, 1.0), at(0.66, 1.05), at(1, cream ? 1.12 : 1.02)];
      lockOf(S, `tail ${r}.${i}`, {
        pts, out: (t) => { const u = Math.min(0.985, u0 + du * t); const up = outer(u); return add(mul(up, Math.cos(a)), mul(cross(frame(u).tan, up), Math.sin(a))); },
        W: mix(0.95, 1.35, Math.sin(Math.PI * Math.min(1, u0 + 0.12))) * (1 + jit(0.1)) * (o.tailWide ?? 1), m: cream ? mats[1] : mats[0], base: cream ? 0.5 : 0.45, tipS: cream ? 0.95 : 0.8, flank: 0.2, tone: jit(0.09), seg: 5, full: 0.35, spread: 0.8, skin: (p, { t }) => tailW(Math.min(0.97, u0 + du * t)),
      }, R, 2);
    }
  }
  // the tip: a brush ending in one dark, curved point
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2; const u = 0.84; const c = tailAt(u); const { tan } = frame(u); const up = outer(u); const q = add(mul(up, Math.cos(a)), mul(cross(tan, up), Math.sin(a)));
    const e = add(tailAt(1), [0.9, 0, 0.5]);
    strand(S, `tail tip ${i}`, { pts: [add(c, mul(q, RT(u) * 0.8)), add(tailAt(0.93), mul(q, 0.8)), add(tailAt(1), mul(q, 0.32)), add(e, mul(q, 0.05))], out: q, W: 1.0, m: mats[0], base: 0.5, tipS: 0.3, seg: 5, full: 0.25, skin: () => tailW(1) });
  }
}

const base = make();
export const build = base.build;
export default base;

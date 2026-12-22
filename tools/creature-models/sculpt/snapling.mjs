// Snapling (Grass / Poison, first of Venobulb's line): a lizard with a flytrap for a head. Sculpted, not a scad.
//
// From the sprite: a gaping trap of two bowls, bigger than all the rest, bright lime round its rolled lips, long cream teeth, dark green and ribbed within,
// a lighter tongue with a furrow, black where the throat begins; no eyes at all; a broad leaf standing behind each corner of the mouth and a small one
// under it; a chubby body, scales over the back of the head and down the back, thighs with lighter patches of scales, broad feet with pale toes; a fat tail
// that swings out to its left, up and over, and carries a purple seed pod with thorns.
// The stance is the game's: facing -Y on four feet, the trap sculpted open: the clips shut it.
import { DEG, across, add, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, mesh, sideOf, skinBy } from './lib/kit.mjs';
import { coat } from './lib/kit2.mjs';

export const RAMPS = {
  skin: [[0, '#1c4414'], [0.2, '#357018'], [0.4, '#5a9c1a'], [0.6, '#80c81c'], [0.8, '#a2e62a'], [1, '#d0fc62']],
  lip: [[0, '#4a8a14'], [0.4, '#86cc1c'], [0.7, '#b0f22c'], [1, '#e0ff80']],
  scale: [[0, '#1e4a16'], [0.4, '#46861a'], [0.7, '#6cb01e'], [1, '#a6e63a']],
  in: [[0, '#020c08'], [0.2, '#0a3a22'], [0.45, '#186c36'], [0.7, '#2c8e42'], [1, '#58bc58']],
  tongue: [[0, '#1c5a28'], [0.4, '#3c9438'], [0.7, '#62c04c'], [1, '#a4e87c']],
  tooth: [[0, '#b0742c'], [0.35, '#ecb868'], [0.7, '#fbdc94'], [1, '#fff2bc']],
  leaf: [[0, '#163c10'], [0.25, '#2e6a16'], [0.5, '#4c961a'], [0.75, '#74be22'], [1, '#aae83c']],
  pod: [[0, '#1c0c2c'], [0.3, '#3c1c56'], [0.55, '#5e3480'], [0.8, '#8c58b0'], [1, '#c498e0']],
  speck: [[0, '#8a8450'], [1, '#e0d890']],
  ink: [[0, '#020604'], [1, '#12241a']],
};

// ---- what Venobulb and others borrow --------------------------------------------------------------------------------------

const rotX = (p, a) => { const c = Math.cos(a); const s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; };
/**
 * A flytrap's mouth in its own frame: the hinge at the origin, the mouth ahead along -y, z up. Shut it is an ellipsoid `r` whose middle lies `c` ahead of the hinge, cut
 * in two by the plane z = 0; it is sculpted open, the upper bowl swung up by `up` degrees and the lower one down by `low`, joined by a web of skin
 * that reaches `web` ahead of the hinge. Turning joint `top` by +up and `bottom` by -low shuts it, lip on lip.
 */
export function trapOf({ r: [rx, ry, rz], c, up, low, web, wall = 1.1 }) {
  const UA = up * DEG; const LA = low * DEG; const E = ell([rx, ry, rz], [0, -c, 0]);
  /** Where a point sat while the trap was shut, and which bowl it belongs to: 1 the upper, 0 the lower, between them the web. */
  const fold = (p) => { const a = Math.atan2(p[2], -p[1]); if (a >= UA) return [rotX(p, UA), 1]; if (a <= -LA) return [rotX(p, -LA), 0]; return [[p[0], -Math.hypot(p[1], p[2]), 0], (a + LA) / (UA + LA)]; };
  /** How far ahead the web reaches: less in the middle, so the corner is a C. */
  const webAt = (f) => web * (1 - 0.5 * Math.sin(Math.PI * f));
  /** The other way: a point of the shut trap, on the bowl `f`. */
  const open = (q, f) => rotX(q, -(f * (UA + LA) - LA));
  const nOpen = open;
  const weights = (j) => (p) => { let f = fold(p)[1]; const a = Math.atan2(p[2], -p[1]) / DEG; if (Math.abs(a) > 105) f = mix(f, 0.5, ss(105, 180, Math.abs(a))); return [[j.top, f], [j.bottom, 1 - f]]; };   // behind the hinge the two meet
  /** The rim of the lips at `th` degrees from the front, `inset` within the skin. */
  const rimAt = (th, inset = wall / 2) => [(rx - inset) * Math.sin(th * DEG), -c - (ry - inset) * Math.cos(th * DEG), 0];
  return {
    fold, open, rimAt, weights, E, up, low, wall,
    build(S, name, { place, joints: j, h = 0.24, tris = 4200, m = { skin: 'skin', lip: 'lip', in: 'in' }, lip = 0.95, paint = null, folds = 11, bumps = null, lipSeg = 92, lipSides = 7, gum = null }) {
      const W = weights(j); const R = Math.max(rx, ry + c, rz) + 2; const hiY = Math.max(2.5, rz * 0.75);
      const f = field([-rx - 1.4, -(ry + c) - 1.2, -R * Math.sin(LA) - rz * 0.95 - 1], [rx + 1.4, hiY, R * Math.sin(UA) + rz * 0.95], h); let o = 0; const [nx, ny, nz] = f.n;
      for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, o++) {
        const p = [f.lo[0] + x * h, f.lo[1] + y * h, f.lo[2] + z * h]; const [q, g] = fold(p); const e = E.d(...q); let d = Math.max(e - (bumps ? bumps(q, g) : 0), -(e + wall)); if (g > 0 && g < 1) d = Math.max(d, Math.hypot(p[1], p[2]) - webAt(g)); f.v[o] = Math.min(8, d);
      }
      S.surface(name, f, {
        tris, place, whole: true, ao: 0.4, crease: 1.2, colour: 1.3, skin: (p) => W(place.back(p)),
        paint: (p, n, { cav }) => {
          const [q, g] = fold(p); const e = E.d(...q); const far = Math.hypot(q[1], q[2]);
          if (e < -wall * 0.5) { const a = Math.atan2(q[0], c + 0.4 * ry + q[1] * 0.6); return { m: m.in, s: 0.56 + 0.12 * Math.sin(a * folds) - 0.62 * ss(web * 2.0, web * 0.75, far + 0.5 * Math.sin(a * folds)) + 0.16 * ss(-wall * 1.6, -wall * 0.7, e), glow: 0.05 }; }
          return paint ? paint(q, n, g, cav) : { m: m.skin, s: 0.62 + 0.14 * n[2] - 0.4 * cav };
        },
      });
      // the lips: one rolled edge, up one side of the mouth, round its corner and down the other
      const th1 = Math.acos((web - c) / (ry - wall / 2)) / DEG; const loop = [];
      const leg = (f0, dz, a, b, n) => { for (let i = 0; i < n; i++) { const q = rimAt(mix(a, b, i / n)); loop.push(open([q[0], q[1], dz], f0)); } };
      const side = (o2, f0, f1) => { for (let i = 0; i < 6; i++) { const g = mix(f0, f1, i / 6); const q = rimAt((o2 * Math.acos(clamp((webAt(g) - c) / (ry - wall / 2), -1, 1))) / DEG); loop.push(open([q[0], q[1], (g - 0.5) * lip], g)); } };
      leg(1, 0.5 * lip, 0, th1, 12); side(1, 1, 0); leg(0, -0.5 * lip, th1, -th1, 24); side(-1, 0, 1); leg(1, 0.5 * lip, -th1, 0, 12); loop.push(loop[0], loop[1]);
      const mid = [0, -c, 0]; const upOf = (t) => { const p = spline(loop, t); const [q, g] = fold(p); return nOpen(unit([q[0] - mid[0], q[1] - mid[1], 0.001]), g); };
      S.sweep(`${name} lip`, { pts: loop.map((p) => place.p(p)), seg: lipSeg, sides: lipSides, caps: false, whole: true, ao: 0.3, up: (t) => place.n(upOf(t)), width: () => lip * 0.86, thick: () => lip * 0.98, paint: ({ top, side: x }) => ({ m: m.lip, s: 0.66 + 0.22 * top - 0.08 * Math.abs(x) }), skin: (p) => W(place.back(p)) });
      // the gum: a second, thinner roll inside the first
      if (gum) { const inner = loop.map((p) => { const [q, g] = fold(p); const to = unit([-q[0], -c - q[1], 0]); return open([q[0] + to[0] * wall * 0.95, q[1] + to[1] * wall * 0.95, q[2] * 0.7], g); }); S.sweep(`${name} gum`, { pts: inner.map((p) => place.p(p)), seg: Math.round(lipSeg * 0.8), sides: 5, caps: false, whole: true, ao: 0.3, up: (t) => place.n(upOf(t)), width: () => lip * 0.62, paint: ({ top }) => ({ m: gum, s: 0.6 + 0.15 * top }), skin: (p) => W(place.back(p)) }); }
      return f;
    },
    /** Teeth: [degrees from the front, length, thickness] along a bowl's rim. */
    teeth(S, name, list, top, { place, joints: j, k = 1, m = 'tooth', lean = 0.22, seg = 4, sides = 6 }) {
      list.forEach(([th, L, w], i) => {
        const a = rimAt(th, wall * 1.0); const inw = unit([-a[0] * 0.8, -c - a[1], 0]); const e = top ? -1 : 1;
        const pts = [[a[0], a[1], -0.7 * e], add(a, [inw[0] * L * lean * 0.25, inw[1] * L * lean * 0.25, e * L * 0.5]), add(a, [inw[0] * L * lean, inw[1] * L * lean, e * L])].map((p) => place.p(open(p, top ? 1 : 0)));
        S.sweep(`${name} ${i}`, { pts, seg, sides, up: place.n(open(mul(inw, -1), top ? 1 : 0)), caps: false, whole: true, ao: 0.25, width: (t) => k * w * (1 - t ** 1.7) + 0.03, thick: (t) => k * w * 0.85 * (1 - t ** 1.7) + 0.03, paint: ({ t, top: u }) => ({ m, s: 0.42 + 0.5 * ss(0.05, 0.6, t) + 0.1 * u, glow: 0.06 }), skin: () => [[top ? j.top : j.bottom, 1]] });
      });
    },
    /**
     * The back of the throat: what the neck `f` (in the world) pushes into the open mouth, wrapped in black `by` thick. It moves with the bowls, so it goes into the
     * mouth when that shuts and leaves the nape in its own skin. Its normals all face out of the mouth: no rim of light draws its outline.
     */
    lining(S, name, f, { place, joints: j, by = 0.8, m = 'in', tris = 320, h = 0.3 }) {
      const W = weights(j); const from = S.M.nrm.length; const N = place.n(unit([0, -1, 0.3])); const g = field([-rx, -web * 2, -rz * 1.2], [rx, ry - c + 1, rz * 1.4], h); let o = 0; const [nx, ny, nz] = g.n;
      for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, o++) { const p = [g.lo[0] + x * h, g.lo[1] + y * h, g.lo[2] + z * h]; const [q, u] = fold(p); const corner = Math.abs(p[0]) > rx * 0.55 ? Math.hypot(p[1], p[2]) - webAt(Math.min(1, Math.max(0, u))) + 0.7 : -9; g.v[o] = Math.min(8, Math.max(f.at(...place.p(p)) - by, E.d(...q) + wall * 0.6, corner)); }   // behind the web at the corners of the mouth
      S.surface(name, g, { tris, place, ao: 0, whole: true, occludes: false, skin: (p) => W(place.back(p)), paint: () => ({ m, s: 0 }) });
      for (let i = from; i < S.M.nrm.length; i += 3) for (let k = 0; k < 3; k++) S.M.nrm[i + k] = N[k];
    },
    /** A tongue lying in the lower bowl, a furrow down its middle. */
    tongue(S, { place, joints: j, w = 0.52, from = 0.02, to = 0.86, m = 'tongue', thick = 1.1 }) {
      const L = ry + c; const Z = (y) => -rz * Math.sqrt(Math.max(0, 1 - ((y + c) / ry) ** 2)) + wall; const y0 = -L * from; const y1 = -L * to;
      const pts = Array.from({ length: 6 }, (_, i) => { const y = mix(y0, y1, i / 5); return [0, y, Z(y) * 0.72 + (i === 5 ? 0.9 : 0)]; }).map((p) => place.p(open(p, 0)));
      S.sweep('tongue', { pts, seg: 12, sides: 12, up: place.n(open([0, 0, 1], 0)), whole: true, ao: 0.3, width: (t) => rx * w * (0.55 + 0.45 * ss(0, 0.4, t)) * Math.sqrt(Math.max(0.01, 1 - Math.max(0, (t - 0.4) / 0.61) ** 2.4)), thick: (t) => thick * (0.4 + 0.6 * ss(0, 0.3, t)) * (1 - 0.45 * t), bump: (t, a) => -0.3 * ss(0.38, 0.0, Math.abs(Math.cos(a))) * (Math.sin(a) > 0 ? 1 : 0) * ss(1, 0.75, t), paint: ({ side: x, top, t }) => ({ m, s: (0.42 + 0.3 * ss(0.02, 0.3, Math.abs(x)) + 0.12 * top + 0.12 * t) * ss(-0.05, 0.4, t), glow: 0.05 }), skin: () => [[j.bottom, 1]] });
    },
  };
}
/** placeAt with the way back. */
export function frameOf(at, axes, k = 1) { const F = placeAt(at, axes, k); const [X, Y, Z] = axes.map(unit); F.back = (p) => { const q = sub(p, at); return [dot(q, X) / k, dot(q, Y) / k, dot(q, Z) / k]; }; return F; }

/**
 * A broad leaf with its veins cut in: the midrib and `n` slanting veins a side are strips of their own, so they stay crisp. `W` half its width, `cup` lifts its
 * edges, `bow` bends it, `wide` where it is widest (0..1), `face` the way its upper side looks, `edge` a lighter hem.
 */
export function veinLeaf(S, name, { root, tip, W, face = [0, 0, 1], bow = [0, 0, 0], cup = 0.18, wide = 0.42, n = 5, slant = 0.26, m = 'leaf', tone = 0, vein = -0.26, skin, wave: wv = 0.05, ao = 0.45, edge = 0.1, thick = 0.12, curl = 0, two = true, glow = 0, fade = 0.1 }) {
  const mid = (t) => add(add(lerp3(root, tip, t), mul(bow, 4 * t * (1 - t))), mul(unit(face), -curl * t ** 3)); const L = Math.hypot(...sub(tip, root));
  const prof = (t) => W * (t < wide ? Math.sin((t / wide) * Math.PI * 0.5) ** 0.75 : Math.cos(((t - wide) / (1 - wide)) * Math.PI * 0.5) ** 1.1);
  const at = (t0, x) => {
    const t = Math.min(1, t0 + slant * Math.abs(x) * (1 - t0) ** 0.8); const e = 0.01; const tan = unit(sub(mid(Math.min(1, t + e)), mid(Math.max(0, t - e)))); const U = across(face, tan); const B = cross(tan, U); const w = prof(t);
    return add(mid(t), add(mul(B, x * w), mul(U, cup * W * x * x * Math.sin(Math.PI * Math.min(1, t + 0.1)) + wv * W * Math.sin(t * 17 + (x > 0 ? 1 : 0)) * Math.abs(x) ** 2)));
  };
  const xs = [0, 0.09, 0.5, 0.88, 1]; const v = []; const T = []; const rows = []; for (let i = 0; i < n; i++) { const a = (i / n) ** 0.95; const b = ((i + 1) / n) ** 0.95; const g = Math.min(0.03, (b - a) * 0.22); const h = i === n - 1 ? [0.45, 0.75, 1] : [1]; rows.push([a, a + g, 1]); h.reduce((q, k) => { const e = mix(a + g, b, k); rows.push([q, e, 0]); return e; }, a + g); }
  const N = (t, x) => { const e = 0.02; const p = at(Math.min(1, t + e), x); const q = at(Math.max(0, t - e), x); const r = at(t, Math.min(1, x + e)); const s = at(t, Math.max(-1, x - e)); const g = cross(sub(r, s), sub(p, q)); const u = unit(g); return dot(u, face) < 0 ? mul(u, -1) : u; };
  for (const sd of two ? [1, -1] : [1]) for (const o of [1, -1]) for (const [a, b, rib] of rows) for (let k = 0; k < 4; k++) {
    const isRib = k === 0 || (rib && k < 3); const o0 = v.length;
    for (const [t, x] of [[a, xs[k]], [a, xs[k + 1]], [b, xs[k + 1]], [b, xs[k]]]) { const nn = N(Math.min(0.985, t), o * x); const p = add(at(t, o * x), mul(nn, sd * (thick / 2) * (1 - 0.8 * x) + (k === 0 ? sd * thick * 0.35 : 0))); const s = 0.6 + tone + (isRib ? vein : 0) + (k === 3 ? edge : 0) + fade * ss(0, 1, t) - 0.1 * (1 - x) * (isRib ? 0 : 1) - (sd < 0 ? 0.12 : 0); v.push({ p, n: mul(nn, sd), m, s, glow, ao, skin: skin(p, { t }) }); }
    T.push(o0, o0 + 1, o0 + 2, o0, o0 + 2, o0 + 3);
  }
  for (let t = 0; t < T.length; t += 3) if (dot(cross(sub(v[T[t + 1]].p, v[T[t]].p), sub(v[T[t + 2]].p, v[T[t]].p)), v[T[t]].n) < 0) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  mesh(S, name, v, T); return L;
}

// ==== Snapling ============================================================================================================

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const foot = (n, [hx, hy, hz], [kx, ky, kz], [ax, ay, az]) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -0.6, FR: 0.6, BL: 0.6, BR: -0.6 }[n]; return [n, { hip: [o * hx, hy, hz], knee: [o * kx, ky + d * 0.4, kz], ankle: [o * ax, ay + d, az] }]; };
export const LEG = Object.fromEntries([...['FL', 'FR'].map((n) => foot(n, [4.6, 0.2, 11.6], [7.6, 1.4, 7.4], [7.8, -0.8, 2.5])), ...['BL', 'BR'].map((n) => foot(n, [4.4, 9.0, 11.2], [7.2, 6.8, 7.2], [7.0, 10.2, 2.5]))]);
export const PIVOT = [0, 4.4, 12.6];
export const HINGE = [0, -4.4, 17.2];
export const TRAP = trapOf({ r: [9.6, 10.6, 8.3], c: 6.6, up: 48, low: 29, web: 3.6 });
export const TAIL = [[0.2, 9.4, 12.6], [3.4, 15.4, 11.4], [8.6, 17.0, 13.4], [11.8, 15.6, 18.6], [10.0, 14.6, 24.2], [6.6, 14.0, 28.8], [7.4, 13.6, 33.6], [10.2, 13.2, 35.8]];
const TAIL_R = [4.4, 3.5, 2.9, 2.5, 2.1, 1.75, 1.35, 1.0];
export const TAIL_JOINTS = 6;
export const J = {
  body: [0, 3.4, 12.4], chest: [0, 0.8, 13.6], head: HINGE, tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, 0.02 + (i / TAIL_JOINTS) * 0.92)), bud: spline(TAIL, 1), leaf: { L: [7.0, -2.4, 19.2], R: [-7.0, -2.4, 19.2] },
};
const JT = { top: 'trap', bottom: 'jaw' };
const BONES = [
  ['body', ell([5.8, 6.4, 5.4], [0, 7.4, 12.8])], ['chest', ell([5.0, 4.4, 4.8], [0, 1.6, 14.0])], ['head', ell([4.6, 3.0, 4.2], [0, 0.4, 17.2])], ['tail1', cone(spline(TAIL, 0.1), spline(TAIL, 0.17), 3.8, 3.4)],
  ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(add(l.hip, [n[1] === 'L' ? 0.9 : -0.9, 0, 0]), l.knee, n[0] === 'F' ? 2.4 : 2.9, 2.2)], [`shin${n}`, cone(l.knee, l.ankle, 2.0, 1.7)], [`foot${n}`, cone(add(l.ankle, [0, 0, -0.8]), add(l.ankle, [0, -2.6, -1.6]), 1.7, 1.4)]]),
];
export const bodyW = skinBy(BONES, 2.0);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(21);
  const f = body(S); head(S, f, R); tail(S);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

function body(S) {
  const f = field([-12.4, -9.6, -0.4], [12.4, 19.6, 23.4], 0.26);
  f.add(ell([5.9, 6.6, 5.6], [0, 6.8, 13.0])); f.add(ell([5.4, 4.4, 4.9], [0, 2.4, 14.0]), 2.6); f.add(ell([5.4, 3.4, 4.7], [0, 2.3, 17.0]), 2.4); f.add(ell([4.6, 4.2, 4.0], [0.2, 10.8, 12.6]), 2); f.add(cone(TAIL[0], spline(TAIL, 0.1), 4.4, 3.4), 2.4);
  for (const [n, l] of Object.entries(LEG)) {
    const o = n[1] === 'L' ? 1 : -1; const F = n[0] === 'F';
    f.add(ell(F ? [2.6, 2.8, 3.6] : [3.0, 3.8, 4.2], lerp3(l.hip, l.knee, 0.55)), 1.2); f.add(cone(lerp3(l.hip, l.knee, 0.6), l.knee, 2.4, 2.0), 0.8); f.add(cone(l.knee, l.ankle, 2.0, 1.75), 0.8);
    const t = o * 16 * DEG; const dir = [Math.sin(t), -Math.cos(t), 0]; const sd = [Math.cos(t), Math.sin(t), 0]; const c = [l.ankle[0], l.ankle[1], 0]; f.add(ell([2.3, 2.6, 1.4], add(add(c, mul(dir, 1.0)), [0, 0, 1.2]), [sd, mul(dir, -1), [0, 0, 1]]), 0.8);
    for (const i of [-1, 0, 1]) { const q = add(add(c, mul(dir, 2.6 - Math.abs(i) * 0.4)), add(mul(sd, i * 1.45), [0, 0, 1.0])); f.add(cone(q, add(q, add(mul(add(dir, mul(sd, i * 0.35)), 1.5), [0, 0, -0.2])), 0.88, 0.72), 0.25); }
  }
  f.sub(rbox([16, 18, 3], [0, 2, -3], 0.05), 0.3);
  S.surface('body', f, {
    tris: 5200, crease: 1.4, ao: 0.4, whole: true, colour: 1.2, skin: bodyW,
    paint: (p, n, { cav }) => {
      const [q0, g0] = TRAP.fold(sub(p, HINGE)); if (TRAP.E.d(...q0) < -0.6 && g0 < 1) return { m: 'in', s: 0 };   // what the open trap looks in on; above it lies the nape, behind the lining
      const l = Object.values(LEG); const toe = p[2] < 2.3 && l.some((q) => p[1] < q.ankle[1] - 2.7 && p[1] > q.ankle[1] - 6 && Math.abs(p[0] - q.ankle[0]) < 3.4);
      const under = ss(-0.1, -0.8, n[2]) * ss(3.4, 5.4, p[2]) + 0.6 * ss(6.4, 3.4, Math.abs(p[0])) * ss(9.5, 7.5, p[2]);
      return { m: 'skin', s: (toe ? 0.78 : 0.62) - 0.34 * Math.min(1, under) + 0.14 * n[2] - 0.5 * cav + 0.05 * Math.sin(p[0] * 1.7 + p[2] * 1.3) * Math.sin(p[1] * 1.5) };
    },
  });
  // scales: shingles over the back, a lighter patch on every thigh
  coat(S, 'back scales', f, { axis: [[0, 0.2, 16.6], [0, 6, 13], [0.2, 12.6, 12.6]], from: 0, to: 0.92, rows: 15, around: [-78, 78], per: 11, size: (t, x) => [0.78 - 0.16 * Math.abs(x - 0.5) * 2, 1.0], m: 'scale', s: 0.56, tone: (p, i, j) => 0.1 * Math.sin(i * 2.7 + j * 1.9), lift: 0.12, skin: bodyW, keep: (p, n) => n[2] > 0.12 && (p[2] > 14.6) });
  for (const [n, l] of Object.entries(LEG)) { const o = n[1] === 'L' ? 1 : -1; const c = lerp3(l.hip, l.knee, 0.5); coat(S, `thigh scales ${n}`, f, { axis: [add(c, [0, 0, 2.6]), add(c, [0, 0, -2.4])], rows: 4, around: [-34, 34], per: 4, size: [0.66, 0.78], up: [o, -0.25, 0], m: 'lip', s: 0.36, lift: 0.1, skin: bodyW, tone: (p, i, j) => 0.08 * ((i + j) % 2) }); }
  return f;
}

function head(S, f, R) {
  const place = frameOf(HINGE, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]); const o = { place, joints: JT };
  TRAP.build(S, 'trap', { ...o, tris: 4600, lip: 1.0, paint: (q, n, g, cav) => ({ m: 'skin', s: 0.64 + 0.16 * n[2] - 0.4 * cav - 0.16 * ss(-0.1, -0.9, n[2]) + 0.04 * Math.sin(q[0] * 1.5) * Math.sin(q[1] * 1.3 + q[2]) }) });
  TRAP.lining(S, 'throat', f, o);
  // no two teeth alike: long ones between short ones, the lower row set in the gaps of the upper
  const upper = [[0, 2.3, 0.62], [15, 3.3, 0.8], [30, 2.1, 0.62], [45, 3.0, 0.76], [61, 2.2, 0.62], [77, 2.6, 0.66], [93, 1.7, 0.5], [108, 1.3, 0.42]]; const lower = [[7.5, 3.0, 0.78], [22.5, 2.2, 0.64], [38, 3.2, 0.78], [54, 2.1, 0.62], [70, 2.6, 0.66], [86, 1.6, 0.5], [101, 1.2, 0.42]];
  const pairs = (l) => l.flatMap(([a, L, w]) => (a ? [[a, L * (0.94 + 0.12 * R()), w], [-a, L * (0.94 + 0.12 * R()), w]] : [[a, L, w]]));
  TRAP.teeth(S, 'upper tooth', pairs(upper), true, o); TRAP.teeth(S, 'lower tooth', pairs(lower), false, o); TRAP.tongue(S, { ...o, w: 0.5 });
  // scales over the crown of the trap
  const solid = field([-10.4, -19.4, -1], [10.4, 2, 9.4], 0.3); solid.add(TRAP.E); const A = -TRAP.up * DEG; const turned = { p: (p) => place.p(rotX(p, A)), n: (p) => rotX(p, A) };
  coat(S, 'crown scales', solid, { axis: [[0, -14.6, 0.4], [0, -8, 0.4], [0, -0.6, 0.4]], from: 0.02, to: 0.98, rows: 12, around: [-64, 64], per: 11, size: [0.8, 0.98], m: 'scale', s: 0.62, tone: (p, i, j) => 0.1 * Math.sin(i * 1.9 + j * 2.3), lift: 0.1, place: turned, skin: () => [['trap', 1]], keep: (p) => Math.hypot(p[0] / 8.4, (p[1] + 6.4) / 7.6) < 1 });
  for (const s of SIDES) {
    const q = sideOf(s); const X = (p) => [q * p[0], p[1], p[2]]; const sk = () => [[`leaf${s}`, 1]]; const root = X([8.2, -3.0, 20.6]);
    S.sweep(`stalk ${s}`, { pts: [X([6.6, -2.2, 18.6]), root, X([9.4, -2.0, 22.4])], seg: 5, sides: 6, up: [0, -1, 0], ao: 0.3, width: (t) => 0.7 - 0.35 * t, paint: () => ({ m: 'leaf', s: 0.5 }), skin: sk });
    veinLeaf(S, `leaf ${s}`, { root, tip: X([15.4, 2.4, 30.4]), W: 3.9, face: unit(X([0.45, -0.85, 0.2])), bow: X([-0.9, 0.7, 0.7]), cup: 0.2, n: 6, tone: 0.02, skin: sk, curl: -0.6 });
    veinLeaf(S, `leaflet ${s}`, { root: X([8.0, -2.4, 18.6]), tip: X([14.2, 2.2, 15.6]), W: 2.0, face: unit(X([0.35, -0.75, 0.6])), bow: X([0.2, 0, 0.9]), cup: 0.2, n: 4, tone: -0.06, skin: sk });
  }
}

function tail(S) {
  const w = (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t, 0.94);
  S.sweep('tail', { pts: TAIL, seg: 44, sides: 14, up: [0, 0.3, 1], ao: 0.4, whole: true, width: (t) => spline1(TAIL_R, t), paint: ({ t, a, n }) => ({ m: 'skin', s: 0.6 + 0.18 * n[2] - 0.1 * n[1] - 0.16 * ss(-0.2, -0.9, n[2]) + 0.05 * Math.sin(t * 60 + 2 * Math.sin(a * 3)) }), skin: w });
  // the pod: a spindle of a seed with a thorn at each end and five round its waist
  const c = add(J.bud, [1.5, -0.2, 1.4]); const d = unit([0.8, -0.1, -0.62]); const x = across([0, -1, 0], d); const y = cross(d, x); const f = field([-7.2, -4.4, -4.4], [7.2, 4.4, 4.4], 0.19); f.add(ell([3.3, 1.95, 1.95], [0, 0, 0]));
  f.add(cone([-2.2, 0, 0.2], [-6.4, 0, 1.4], 1.2, 0.1), 0.9); f.add(cone([2.2, 0, 0], [6.0, 0, -0.9], 1.2, 0.1), 0.9);
  for (let i = 0; i < 7; i++) { const a = i * 2.399 + 0.3; const u = [((i % 3) - 1) * 1.5, Math.cos(a), Math.sin(a)]; const r = [u[0], u[1] * 1.6, u[2] * 1.6]; f.add(cone(r, add(r, [((i % 3) - 1) * 0.6, u[1] * 2.1, u[2] * 2.1]), 0.62, 0.08), 0.5); }
  S.surface('pod', f, { tris: 900, place: placeAt(c, [d, x, y]), ao: 0.4, crease: 0.7, whole: true, skin: () => [['bud', 1]], paint: (p, n, { cav, ridge }) => ({ m: Math.abs(p[0]) < 2.2 && Math.sin(p[0] * 5 + p[1] * 2) * Math.sin(p[1] * 4.2 + p[2] * 3) > 0.86 ? 'speck' : 'pod', s: 0.5 - 0.5 * cav + 0.3 * (ridge - 0.25) + 0.16 * n[1] + 0.03 * Math.abs(p[0]) }) });
}

export default { build, J };

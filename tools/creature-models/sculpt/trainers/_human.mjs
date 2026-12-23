// The person kit: what every sculpted trainer shares (sculpt/trainers/<id>.mjs). Same kernel and frame as the Ewamons
// (src/sculpt.mjs): Z up, the person faces -Y, +X is their own left, about 40 units from the soles to the bare crown.
//
//   const P = plan({ legs, torso, arms, wide, hips, head })   the landmarks (J, head centre) of one build of person
//   const T = person(S, P, ramps)                             the builders below, bound to that body
//   T.head({ … })  T.eye / brow / mouth                       a stylised face: flat, crisp eyes laid on the skin
//   T.scalp(…)  T.lock(name, { path, W, … })                  hair: a cap and big combed locks over it
//   T.garment(name, { add, cut, folds, … })                   clothes: blended masses cut by a function
//   T.hand(side, …)  T.boot(side, …)  T.belt / ring / orb     the rest
//
// Joints: root > legL/R > shinL/R > footL/R; root > chest > neck > head > eyeL/R, browL/R, mouth;
// chest > armL/R > foreL/R > handL/R. A trainer adds its own (scarf, coat, hair) under these.
import {
  DEG, across, add, cone, cross, dot, ell, field, flip, lerp3, mix, mul, placeAt, rbox, rng, spline, ss, sub, unit,
} from '../../src/sculpt.mjs';
import { decal, kit as meshKit, onto, skinBy } from '../lib/kit.mjs';

export const SIDES = ['L', 'R'];
export const sg = (s) => (s === 'L' ? 1 : -1);
const mx = (s, p) => [p[0] * sg(s), p[1], p[2]];

/** Ramps every person has; a trainer spreads its own over them. */
export const SKIN = {   // redder and deeper than they look right in look.mjs: the game's noon light washes skin out
  fair: [[0, '#7d3528'], [0.3, '#c46a4c'], [0.55, '#e8946c'], [0.75, '#f7b48a'], [1, '#ffd9b8']],
  tan: [[0, '#5f291c'], [0.3, '#a05633'], [0.55, '#c97f4e'], [0.75, '#e09f6b'], [1, '#f4c597']],
  brown: [[0, '#3a1a16'], [0.3, '#6b3524'], [0.55, '#935033'], [0.75, '#ae6b45'], [1, '#d0936a']],
  deep: [[0, '#240f0c'], [0.3, '#4a241a'], [0.55, '#6b3a28'], [0.75, '#855038'], [1, '#ad775a']],
  pale: [[0, '#7d4a5a'], [0.3, '#bf7f86'], [0.55, '#e2a49c'], [0.75, '#f3c4b6'], [1, '#ffe2d6']],
};
export const BASE = {
  ink: [[0, '#120d14'], [0.6, '#221a26'], [1, '#43364a']],
  eyeW: [[0, '#8f93b4'], [0.5, '#dcdff0'], [1, '#ffffff']],
  shine: [[0, '#ffffff'], [1, '#ffffff']],
  lip: [[0, '#4a1c20'], [0.5, '#8a3a38'], [1, '#c9675b']],
  teeth: [[0, '#cfd2de'], [1, '#ffffff']],
  brass: [[0, '#4a2a16'], [0.3, '#8c5a22'], [0.55, '#c98d35'], [0.78, '#eec263'], [1, '#fff0b8']],
  steel: [[0, '#262b36'], [0.35, '#566071'], [0.65, '#8f9bac'], [0.85, '#c4cdd8'], [1, '#f2f6fa']],
  leather: [[0, '#2a1611'], [0.3, '#54301f'], [0.55, '#7f4c2d'], [0.8, '#a96f43'], [1, '#d09a66']],
  sole: [[0, '#1c181d'], [0.5, '#39333a'], [1, '#6a626a']],
};

/** The landmarks of one build. All numbers are multipliers of a slim teenager, about 4.3 heads tall. */
export function plan({ legs = 1, torso = 1, arms = 1, wide = 1, hips = 1, head = 1, limb = 1, stance = 1, lean = 0, spread = 1 } = {}) {
  const ankleZ = 2.3; const kneeZ = ankleZ + 8.1 * legs; const hipZ = ankleZ + 16.2 * legs;
  const shZ = hipZ + 9.3 * torso; const neckZ = hipZ + 10.5 * torso;
  const C = [0, -0.1 + lean, neckZ + 1.45 + 4.85 * head];
  const J = { hip: {}, knee: {}, ankle: {}, shoulder: {}, elbow: {}, wrist: {} };
  for (const s of SIDES) {
    J.hip[s] = mx(s, [1.95 * hips, 0.2, hipZ]);
    J.knee[s] = mx(s, [2.35 * hips * stance, -0.35, kneeZ]);
    J.ankle[s] = mx(s, [2.6 * hips * stance, 0.4, ankleZ]);
    J.shoulder[s] = mx(s, [4.0 * wide, 0.35, shZ]);
    J.elbow[s] = add(J.shoulder[s], mx(s, [2.0 * spread * arms, 0.75 * arms, -5.3 * arms]));
    J.wrist[s] = add(J.elbow[s], mx(s, [1.0 * spread * arms, -1.5 * arms, -4.8 * arms]));
  }
  J.chest = [0, 0.1, hipZ + 2.9 * torso]; J.neck = [0, 0.3, neckZ]; J.head = [0, 0.2, neckZ + 1.5];
  const h = (p) => add(C, mul(p, head));
  J.eye = Object.fromEntries(SIDES.map((s) => [s, h([sg(s) * 1.86, -3.9, -0.5])]));
  J.brow = Object.fromEntries(SIDES.map((s) => [s, h([sg(s) * 1.8, -4.1, 1.5])]));
  J.mouth = h([0, -4.1, -2.62]);
  return { J, C, h, k: head, hipZ, shZ, neckZ, kneeZ, ankleZ, wide, hips, limb, torso, legs, arms };
}

/** The bones as shapes: the weights of anything lying near the body come from these. */
export function bones(P) {
  const { J, C, limb } = P;
  const B = [
    ['root', ell([3.0 * P.hips, 2.1, 2.2], [0, 0.1, P.hipZ + 0.9])],
    ['chest', ell([2.6 * P.wide, 1.9, 2.0], [0, 0, P.hipZ + 4.4 * P.torso])],
    ['chest', ell([3.3 * P.wide, 2.1, 2.9], [0, 0.05, P.hipZ + 7.0 * P.torso])],
    ['neck', cone([0, 0.4, P.neckZ - 0.4], [0, 0.2, P.neckZ + 1.2], 1.1, 1.05)],
    ['head', ell([4.2 * P.k, 4.6 * P.k, 4.9 * P.k], add(C, [0, 0.2, 0.2]))],
  ];
  for (const s of SIDES) {
    B.push([`arm${s}`, cone(J.shoulder[s], J.elbow[s], 1.35 * limb, 1.05 * limb)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.05 * limb, 0.8 * limb)]);
    const d = unit(sub(J.wrist[s], J.elbow[s]));
    B.push([`hand${s}`, cone(J.wrist[s], add(J.wrist[s], mul(d, 3)), 0.8, 0.9)]);
    B.push([`leg${s}`, cone(J.hip[s], J.knee[s], 1.8 * limb, 1.3 * limb)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 1.3 * limb, 1.0 * limb)]);
    B.push([`foot${s}`, cone([J.ankle[s][0], 0.8, 1.0], [J.ankle[s][0] + sg(s) * 0.3, -2.4, 0.8], 1.2, 1.0)]);
  }
  return B;
}

/** The joint list a rig starts from (rigs/trainers/_people.mjs). */
export function jointsOf({ J }) {
  // `node`: the name the game's poses aim by (render stage/actors.ts: riding, surfing, emotes, the battle acts)
  const out = [{ name: 'root', at: [0, 0, 0] }, { name: 'spine', parent: 'root', at: J.chest, leaf: true }, { name: 'chest', parent: 'spine', at: J.chest }, { name: 'neck', parent: 'chest', at: J.neck }, { name: 'head', parent: 'neck', at: J.head }, { name: 'mouth', parent: 'head', at: J.mouth }];
  for (const s of SIDES) {
    out.push({ name: `eye${s}`, parent: 'head', at: J.eye[s] }, { name: `brow${s}`, parent: 'head', at: J.brow[s] });
    const q = s.toLowerCase(); const tip = add(J.wrist[s], mul(unit(sub(J.wrist[s], J.elbow[s])), 1.6));
    out.push({ name: `arm${s}`, node: `upperarm${q}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, node: `lowerarm${q}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, node: `wrist${q}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `tip${s}`, node: `hand${q}`, parent: `hand${s}`, at: tip, leaf: true });
    out.push({ name: `leg${s}`, node: `upperleg${q}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, node: `lowerleg${q}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, node: `foot${q}`, parent: `shin${s}`, at: J.ankle[s] }, { name: `toe${s}`, node: `toes${q}`, parent: `foot${s}`, at: add(J.ankle[s], [0, -3, -1.6]), leaf: true });
  }
  return out;
}

/** Shading of cloth and leather: creases dark, ridges worn light, tops lit. */
export const cloth = (m, { s = 0.66, cav: kc = 0.95, ridge: kr = 0.4, up = 0.14, grad = null } = {}) => (p, n, { cav, ridge }) => ({ m, s: s - kc * cav + kr * (ridge - 0.3) + up * n[2] + (grad ? grad(p, n) : 0) });
export const only = (j) => () => [[j, 1]];

export function person(S, P, ramps) {
  S.names ??= Object.keys(ramps);   // the older mesh helpers (decal) look the ramps up here
  const M = meshKit(S, ramps); const { J, h, k } = P;
  const bodyW = skinBy(bones(P), 1.5);
  /** Weights from only these joints: a vest takes `trunk`, a sleeve its arm. */
  const near = (names, soft = 1.5) => { const B = bones(P).filter(([j]) => names.some((n) => (n.endsWith('*') ? j.startsWith(n.slice(0, -1)) : j === n))); return skinBy(B, soft); };
  const T = { M, J, P, bodyW, near };

  // ---- clothes ---------------------------------------------------------------------------------------------------------

  /**
   * Blended masses `add` ([[prim | [prims], k], …]) with `folds(x, y, z)` pushed out of them, `hollow` leaving a shell that thick, and
   * everything where `cut(x, y, z)` is above 0 taken away. Returns the field, so trims and pockets can be laid on it.
   */
  T.garment = (name, { lo, hi, h: vox = 0.22, add: masses, sub: holes = [], cut = null, folds = null, hollow = 0, tris, m, paint = null, skin = bodyW, ao = 0.5, crease = 0.9, build = true, ...o }) => {
    const f = field(lo, hi, vox);
    for (const [q, r = 0.6] of masses) f.add(q, r);
    if (folds) f.warp(lo, hi, folds);
    const [nx, ny, nz] = f.n; let i = 0;
    if (hollow || cut) for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++, i++) {
      let d = f.v[i]; if (d > 2.5) continue;
      if (hollow) d = Math.max(d, -(d + hollow));
      if (cut) d = Math.max(d, cut(lo[0] + a * vox, lo[1] + b * vox, lo[2] + c * vox));
      f.v[i] = d;
    }
    for (const [q, r = 0.1] of holes) f.sub(q, r);
    if (build) S.surface(name, f, { tris, crease, ao, skin, paint: paint ?? cloth(m), ...o });
    return f;
  };
  /** The skin of `f` pushed out by `th` inside `cut` (below 0): a panel, a pocket, a yoke, a knee patch with a clean edge. */
  T.panel = (name, f, { lo, hi, h: vox = 0.18, th = 0.18, cut, tris, m, paint = null, skin = bodyW, ao = 0.4, crease = 0.6, ...o }) => {
    const g = field(lo, hi, vox); const [nx, ny, nz] = g.n; let i = 0;
    for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++, i++) {
      const p = [lo[0] + a * vox, lo[1] + b * vox, lo[2] + c * vox]; const e = cut(...p);
      const t = typeof th === 'function' ? th(...p) : th;
      const d = f.at(...p); g.v[i] = e > 1 ? e : Math.max(d - t * (0.55 + 0.45 * ss(0, -0.35, e)), e, -(d + 0.5));
    }
    S.surface(name, g, { tris, crease, ao, skin, paint: paint ?? cloth(m), keep: (p) => f.at(...p) > 0.01, ...o });
    return g;
  };
  /** Points of a ring on `f` at height z(a), a = 0 at the front (-Y), 90 at +X; `from`..`to` degrees. */
  T.ringPts = (f, { z, c = [0, 0], from = 0, to = 360, n = 28, off = 0, R = 11 }) => Array.from({ length: n + 1 }, (_, i) => {
    const a = mix(from, to, i / n) * DEG; const d = [Math.sin(a), -Math.cos(a), 0]; const H = typeof z === 'function' ? z(a / DEG) : z;
    return onto(f, [c[0] + d[0] * R, c[1] + d[1] * R, H], mul(d, -1), off);
  });
  /** A belt, hem or cuff round a field: `w` half its height, `t` half its thickness. */
  T.ring = (name, f, { z, c, from, to, n = 28, off = 0.05, R, w = 0.5, t = 0.18, m = 'leather', s = 0.62, seg = n, sides = 8, skin = bodyW, round = 0.6, paint = null, ao = 0.4 }) => {
    const pts = T.ringPts(f, { z, c, from, to, n, off, R }); const closed = (to ?? 360) - (from ?? 0) >= 359.9;
    if (closed) { pts.unshift(pts[pts.length - 2]); pts.push(pts[2]); }
    const o = [c?.[0] ?? 0, c?.[1] ?? 0];
    S.sweep(name, { pts, seg: closed ? seg + 2 : seg, sides, round, caps: !closed, ao, skin, width: typeof w === 'function' ? w : () => w, thick: t,
      up: (u) => { const p = spline(pts, u); return unit([p[0] - o[0], p[1] - o[1], 0]); },
      paint: paint ?? (({ top, side }) => ({ m, s: s + 0.14 * top - 0.22 * Math.abs(side) ** 3 })) });
    return pts;
  };
  /** A strap or cord through points; each is pressed onto `f` when given. `w` half its width, lying flat on the body. */
  T.strap = (name, f, pts, { w = 0.42, t = 0.13, off = 0.1, seg = 26, sides = 6, m = 'leather', s = 0.6, skin = bodyW, edge = 0.25, dense = 14, paint = null, ao = 0.4 }) => {
    let P2 = Array.from({ length: dense + 1 }, (_, i) => spline(pts, i / dense)); let N = null;
    if (f) { const st = P2.map((p) => { let q = p; for (let i = 0; i < 10; i++) q = sub(q, mul(f.grad(...q), Math.max(-1.2, Math.min(1.2, f.at(...q))))); return { q, n: f.grad(...q, 0.5) }; }); N = st.map((x) => x.n); P2 = st.map((x) => add(x.q, mul(x.n, off))); }
    S.sweep(name, { pts: P2, seg, sides, round: 0.5, ao, skin, width: typeof w === 'function' ? w : () => w, thick: t, up: N ? (u) => spline(N, u) : [0, 0, 1], paint: paint ?? (({ top, side }) => ({ m, s: s + 0.12 * top - edge * Math.abs(side) ** 3 })) });
    return P2;
  };
  /** A thin line of paint on a field (seams, piping, stitching): decal() with this body's weights. */
  T.line = (name, f, pts, { w = 0.09, m, s = 0.3, seg = 18, lift = 0.05, skin = bodyW, across: na = 1, ...o }) => decal(S, name, f, { pts, w, m, s, seg, lift, skin, across: na, ...o });
  /** A swept tube with the shading of cord, pipe or horn. */
  T.tube = (name, pts, { r = 0.2, seg = 12, sides = 7, m, s = 0.6, skin = bodyW, glow = 0, up = [0, 0, 1], ao = 0.5, ...o }) => S.sweep(name, { pts, seg, sides, up, ao, skin, width: typeof r === 'function' ? r : () => r, paint: ({ top }) => ({ m, s: s + 0.2 * top, glow }), ...o });
  /** A ball: a button, a bead, a glass float. `flat` squashes it along `out`. */
  T.ball = (name, at, r, { m, s = 0.62, out = [0, -1, 0], flat = 1, skin, glow = 0, seg = 8, rings = 5, ao = 0.4, paint = null, whole = false }) => {
    const Z = unit(out); const X = unit(Math.abs(Z[2]) > 0.9 ? [1, 0, 0] : cross([0, 0, 1], Z)); const Y = cross(Z, X); const v = []; const I = [];
    for (let i = 0; i <= rings; i++) for (let j = 0; j < seg; j++) {
      const e = (i / rings) * Math.PI; const a = (j / seg) * Math.PI * 2; const c = [Math.sin(e) * Math.cos(a), Math.sin(e) * Math.sin(a), Math.cos(e)];
      const n = add(add(mul(X, c[0]), mul(Y, c[1])), mul(Z, c[2] / flat)); const p = add(at, mul(add(add(mul(X, c[0]), mul(Y, c[1])), mul(Z, c[2] * flat)), r));
      v.push({ p, n, skin: (skin ?? bodyW)(p), ...(paint ? paint(c, p) : { m, s: s + 0.3 * unit(n)[2], glow }) });
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j; const b = i * seg + ((j + 1) % seg); if (i > 0) I.push(a, a + seg, b); if (i < rings - 1) I.push(b, a + seg, b + seg); }
    wind(v, I); M.push(name, v, I, { ao, whole });
  };
  /**
   * An orb on a belt, as the game throws them (render worldfx/thrownOrb.ts): a faceted pentagon gem in a thick ring. `out` where the gem
   * faces, `metal` / `gem` its ramps, `glow` how much the gem shines.
   */
  T.orb = (name, at, r, { out, metal = 'copper', gem = 'gem', skin = bodyW, glow = 0.3, up = [0, 0, 1] }) => {
    const Z = unit(out); const Y = across(up, Z); const X = cross(Y, Z); const pt = (a, q, d) => add(at, add(add(mul(X, Math.cos(a) * q), mul(Y, Math.sin(a) * q)), mul(Z, d)));
    const n = 20; const pts = Array.from({ length: n + 3 }, (_, i) => pt(((i - 1) / n) * Math.PI * 2, r * 0.76, 0)); const sk = skin(at);
    S.sweep(`${name} ring`, { pts, seg: n + 2, sides: 7, caps: false, ao: 0.35, skin: () => sk, up: () => Z, width: () => r * 0.25, thick: r * 0.36, paint: ({ top, side }) => ({ m: metal, s: 0.52 + 0.28 * top + 0.1 * side }) });
    const v = []; const I = []; const L = unit([-0.4, -0.5, 0.75]);
    const face = (a, b2, c) => { let nn = unit(cross(sub(b2, a), sub(c, a))); if (dot(nn, sub(add(a, add(b2, c)), mul(at, 3))) < 0) nn = mul(nn, -1); const q = v.length; for (const p of [a, b2, c]) v.push({ p, n: nn, m: gem, s: 0.55 + 0.42 * dot(nn, L), glow, skin: sk, ao: 0 }); I.push(q, q + 1, q + 2); };
    const five = (q, d, o = 0) => Array.from({ length: 5 }, (_, i) => pt(Math.PI / 2 + o + (i / 5) * Math.PI * 2, r * q, r * d)); const A = five(0.34, 0.5); const B = five(0.62, 0.16); const C2 = five(0.5, -0.3);
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; face(pt(0, 0, r * 0.5), A[i], A[j]); face(A[i], B[i], B[j]); face(A[i], B[j], A[j]); face(B[i], C2[i], C2[j]); face(B[i], C2[j], B[j]); }
    wind(v, I); M.push(`${name} gem`, v, I, { ao: 0 });
  };
  /** A round band across a limb: a rolled cuff, a bracelet, a strap. `at` its middle, `dir` along the limb, `r` its radius (or [rx, ry]). */
  T.cuff = (name, at, dir, r, { w = 0.45, t = 0.2, m = 'leather', s = 0.62, n = 18, sides = 8, skin = bodyW, fwd = [0, -1, 0], round = 0.7, paint = null, ao = 0.4, wave = 0 }) => {
    const Z = unit(dir); const Y = across(fwd, Z); const X = cross(Y, Z); const [rx, ry] = Array.isArray(r) ? r : [r, r];
    const pts = Array.from({ length: n + 3 }, (_, i) => { const a = ((i - 1) / n) * Math.PI * 2; return add(at, add(add(mul(X, Math.cos(a) * rx), mul(Y, Math.sin(a) * ry)), mul(Z, wave * Math.sin(a * 3)))); });
    S.sweep(name, { pts, seg: n + 2, sides, round, caps: false, ao, skin, width: () => w, thick: t, up: (u) => unit(sub(spline(pts, u), at)), paint: paint ?? (({ top, side }) => ({ m, s: s + 0.14 * top - 0.2 * Math.abs(side) ** 3 })) });
  };

  // ---- hands and feet ------------------------------------------------------------------------------------------------------

  /**
   * A hand at the end of the forearm, half curled at rest. `curl` 0 flat to 1 a fist (one number or one per finger), `size`, `paint(p, n, q)` in the hand's own frame
   * (fingers along +z from the wrist, thumb at +x, palm facing +y): a cut-off glove is a paint that changes at z 2.
   */
  T.hand = (s, { size = 1, curl = 0.4, paint = null, tris = 620, thumb = 0.4, turn = 0, wristR = 0.68, m = 'skin' } = {}) => {
    const f = field([-1.6, -1.3, -1.0], [2.2, 2.5, 4.4], 0.115);
    f.add(rbox([0.82, 0.42, 0.95], [0, 0, 1.1], 0.38), 0).add(cone([0, 0, -0.9], [0, 0, 0.6], wristR, 0.62), 0.5).add(ell([0.5, 0.45, 0.75], [0.55, 0.22, 0.8]), 0.4);
    const tips = [];
    for (let i = 0; i < 4; i++) {
      const c = Array.isArray(curl) ? curl[i] : curl; const L = [0.98, 1.08, 1.0, 0.8][i]; const r = [0.265, 0.275, 0.265, 0.235][i];
      let p = [0.6 - i * 0.4, 0.02, 1.85]; let a = c * 32 + 4; const side = (0.6 - i * 0.4) * 0.14 * (1 - c);
      for (let q = 0; q < 3; q++) {
        const l = L * [0.72, 0.58, 0.46][q]; const d = [side, Math.sin(a * DEG), Math.cos(a * DEG)]; const e = add(p, mul(unit(d), l));
        f.add(cone(p, e, r * (1 - q * 0.05), r * (0.95 - q * 0.06)), q === 0 ? 0.1 : 0.04); p = e; a += c * [78, 72, 0][q] + 5;
      }
      tips.push(p);
    }
    const th = [[0.72, 0.1, 0.6], [1.22, 0.32 + 0.3 * thumb, 1.25], [1.22 - 0.35 * thumb, 0.5 + 0.8 * thumb, 1.95], [1.02 - 0.55 * thumb, 0.55 + 1.15 * thumb, 2.35]];
    for (let q = 0; q < 3; q++) f.add(cone(th[q], th[q + 1], 0.33 - q * 0.03, 0.3 - q * 0.03), q === 0 ? 0.35 : 0.05);
    const z = unit(sub(J.wrist[s], J.elbow[s])); const fwd = across([0, -1, 0], z); const inw = cross(z, fwd); const c = Math.cos(turn * DEG); const q = Math.sin(turn * DEG);
    // thumb forward, palm to the thigh: +y of the hand's frame has to point inwards on both sides
    const palm = mul(inw, dot(inw, [-sg(s), 0, 0]) < 0 ? -1 : 1); const x = add(mul(fwd, c), mul(palm, -q)); const y = add(mul(palm, c), mul(fwd, q));
    const place = placeAt(J.wrist[s], [x, y, z], size);
    S.surface(`hand ${s}`, f, { tris, place, skin: only(`hand${s}`), ao: 0.45, crease: 0.4, colour: 1.2, paint: paint ?? ((p, n, { cav, ridge }) => ({ m, s: 0.76 - 0.75 * cav + 0.2 * (ridge - 0.3) + 0.05 * n[2] })) });
    return { place, tips };
  };
  /**
   * A boot or shoe standing on the floor under the ankle. `top` where the shaft ends, `r` the shaft's radius there, `len` / `wide` the
   * foot's size, `round` a fuller toe. `paint` works in the foot's own frame (y back, z up from the floor). Returns { f, place }.
   */
  T.boot = (s, { top = 6, r = 1.5, r0 = 1.2, len: L = 1, wide = 1, toe = 1, turn = 9, m = 'leather', paint = null, tris = 700, sole = 'sole', soleH = 0.55, soleOut = 0.16, folds = null, skin = null, ao = 0.45, solePaint = null, heel = 0 } = {}) => {
    const o = sg(s); const a = turn * DEG * o; const x0 = J.ankle[s][0];
    const place = placeAt([x0, J.ankle[s][1], 0], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]]);
    const lo = [-2.6 * wide, -4.6 * L, -0.4]; const hi = [2.6 * wide, 2.6, top + 1.2];
    const f = field(lo, hi, 0.17);
    f.add(ell([1.28 * wide, 1.55 * L, 1.05 * toe], [0, -2.0 * L, 0.95]), 0).add(ell([1.1 * wide, 1.3, 1.15], [0, 0.35, 0.95]), 0.8).add(cone([0, -1.4 * L, 1.15], [0, 0.0, 2.1], 1.05 * wide, 1.15), 0.9).add(cone([0, 0.1, 1.6], [0, 0.1, top], r0, r), 0.7);
    if (folds) f.warp(lo, hi, folds);
    const lean = (z) => (J.knee[s][0] - x0) * Math.max(0, (z - 2.3) / (J.knee[s][2] - 2.3)); const leanY = (z) => (J.knee[s][1] - J.ankle[s][1]) * Math.max(0, (z - 2.3) / (J.knee[s][2] - 2.3));
    const bent = { mirrored: false, n: place.n, p: (p) => add(place.p(p), [lean(p[2]), leanY(p[2]), 0]) };
    const g = field(lo, hi, 0.17); g.v.set(f.v); let i = 0; const [nx, ny, nz] = g.n;
    for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let q = 0; q < nx; q++, i++) { const z = lo[2] + c * 0.17; g.v[i] = Math.max(g.v[i], soleH - 0.15 - z, z - top); }
    const W = skin ?? ((p) => { const t = ss(1.6, 3.4, p[2]); return [[`foot${s}`, 1 - t], [`shin${s}`, t]]; });
    S.surface(`boot ${s}`, g, { tris, place: bent, skin: W, ao, crease: 0.7, paint: paint ?? cloth(m, { s: 0.58, ridge: 0.5 }) });
    if (sole) {
      const q2 = field(lo, [hi[0], hi[1], 1.6], 0.15); const [mX, mY, mZ] = q2.n; let j = 0;
      for (let c = 0; c < mZ; c++) for (let b = 0; b < mY; b++) for (let q = 0; q < mX; q++, j++) {
        const p = [lo[0] + q * 0.15, lo[1] + b * 0.15, lo[2] + c * 0.15]; const arch = heel ? heel * ss(0.35, 0.0, Math.abs(p[1] + 0.75)) : 0;
        q2.v[j] = Math.max(Math.min(f.at(p[0], p[1], 0.95), f.at(p[0], p[1], 0.7)) - soleOut, p[2] - soleH, arch - p[2]);
      }
      S.surface(`sole ${s}`, q2, { tris: 200, place, skin: only(`foot${s}`), ao: 0.3, paint: solePaint ?? ((p, n) => ({ m: sole, s: 0.42 + 0.35 * n[2] })) });
    }
    return { f: g, place: bent };
  };

  // ---- the head ------------------------------------------------------------------------------------------------------------

  /** Head-local ellipsoid / capsule prims, scaled with the head. */
  const he = (r, p, b) => ell(mul(r, k), h(p), b); const hc = (a, b, ra, rb) => cone(h(a), h(b), ra * k, rb * k);
  T.he = he; T.hc = hc;
  /** The scalp as an ellipsoid: hair is laid out on it by azimuth (0 the front, 90 their left) and elevation, in degrees. */
  const SC = { r: [4.3, 4.72, 4.55], c: [0, 0.55, 0.75] };
  T.scalpAt = (az, el, lift = 0) => {
    const d = [Math.sin(az * DEG) * Math.cos(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG)];
    const r = 1 / Math.hypot(d[0] / SC.r[0], d[1] / SC.r[1], d[2] / SC.r[2]); const p = add(SC.c, mul(d, r)); const n = unit([0, 1, 2].map((i) => (p[i] - SC.c[i]) / SC.r[i] ** 2));
    return { p: h(add(p, mul(n, lift))), n };
  };
  /**
   * The bare head: skull, cheeks, jaw, chin, nose, ears. `jaw` how broad (0.8 fine to 1.25 heavy), `chin` its size, `cheek` how full, `nose` its size, `blush` 0..1.
   * Returns the field the eyes, brows and mouth are laid on.
   */
  T.head = ({ jaw = 1, chin = 1, cheek = 1, nose = 1, noseW = 1, blush = 0.5, tris = 2300, ears = true, brow = 0, neckR = 1.12, m = 'skin', paint = null, long = 0 } = {}) => {
    const lo = h([-5.2, -5.9, -6.2]); const hi = h([5.2, 5.9, 5.9]);
    const f = field(lo, hi, 0.165 * k);
    f.add(he([4.0, 4.4, 4.2], [0, 0.6, 0.85]), 0).add(he([3.66, 3.3, 3.5], [0, -0.95, -0.7]), 1.6 * k);
    f.add(he([2.4 * jaw, 2.3, 1.7], [0, -1.55, -2.72 - long]), 1.7 * k).add(he([0.95 * chin * jaw, 0.8, 0.72 * chin], [0, -3.2, -3.78 - long]), 1.5 * k);
    f.add(both2(he([1.15 * cheek, 0.95, 1.1 * cheek], [2.05, -2.62, -1.7])), 1.5 * k);
    if (brow) f.add(both2(hc([0.7, -4.0, 1.25], [2.6, -3.35, 1.45], 0.35 * (1 + brow), 0.3)), 0.9 * k);
    f.sub(both2(he([1.3, 0.5, 1.1], [1.8, -4.82, -0.4])), 1.1 * k);
    f.add(hc([0, -4.0, -0.5], [0, -4.45 - 0.2 * nose, -1.5], 0.16 * noseW, 0.27 * nose * noseW), 0.8 * k);
    if (noseW > 1.05) f.add(both2(he([0.26 * noseW * nose, 0.3, 0.22 * nose], [0.36 * noseW * nose, -4.32, -1.62])), 0.35 * k);
    if (ears) for (const s of SIDES) {
      const o = sg(s); const b = [unit([o * 0.9, 0.42, 0]), unit([-o * 0.42, 0.9, -0.12]), unit([0, 0.13, 1])];
      f.add(he([0.42, 0.78, 1.12], [o * 3.92, 0.1, -0.75], b), 0.35 * k); f.sub(he([0.3, 0.42, 0.68], [o * 4.32, -0.12, -0.65], b), 0.25 * k);
    }
    f.add(cone(add(J.neck, [0, 0.35, -0.6]), h([0, 0.6, -3.6]), neckR, neckR * 0.98), 0.7);
    const W = (p) => { const t = ss(J.neck[2] + 0.2, J.head[2] + 0.5, p[2]); return Math.hypot(p[0], p[1] - 0.4) < 2.2 && p[2] < J.head[2] + 0.6 ? [['neck', 1 - t], ['head', t]] : [['head', 1]]; };
    const local = (p) => mul(sub(p, P.C), 1 / k);
    const face = paint ?? ((p, n, { cav, ridge }) => {
      const q = local(p); const front = ss(-1.5, -3.2, q[1]);
      const cheeks = blush * front * Math.exp(-(((Math.abs(q[0]) - 2.25) / 0.95) ** 2) - ((q[2] + 1.75) / 0.75) ** 2);
      const tip = 0.35 * blush * Math.exp(-((q[0] / 0.6) ** 2) - ((q[2] + 1.25) / 0.45) ** 2) * front;
      const under = 0.26 * ss(-3.6, -4.9, q[2]) * ss(0.2, -0.7, n[2]);
      return { m, s: 0.84 - 0.55 * cav * (1 - 0.75 * front) + 0.06 * (ridge - 0.3) - 0.2 * (cheeks + tip) - under + 0.05 * n[2] };
    });
    S.surface('head', f, { tris, paint: face, skin: W, ao: 0.32, crease: 0.7, colour: 1.1, whole: false });
    T.face = f; return f;
  };
  /** The point of the face straight ahead at head-local (x, z), `lift` above it, with its normal. */
  const faceAt = (x, z, lift = 0) => { const from = h([x, -7, z]); const p = onto(T.face, from, [0, 1, 0]); const n = T.face.grad(...p, 0.5); return { p: add(p, mul(n, lift)), n }; };
  T.faceAt = faceAt;
  /** A filled shape on the face, star-shaped round (cx, cz): `inside(x, z)` its outline; paint(rho 0..1, x, z). */
  const fan = (name, { cx, cz, inside, R = 2.4, n = 24, rings = 2, lift, paint, joint, ao = 0 }) => {
    const v = []; const I = []; const c = faceAt(cx, cz, lift); const sk = [[joint, 1]];
    v.push({ ...c, ...paint(0, cx, cz), skin: sk, ao });
    const rad = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; let u = 0; let w = R; for (let q = 0; q < 22; q++) { const m = (u + w) / 2; if (inside(cx + Math.cos(a) * m, cz + Math.sin(a) * m)) u = m; else w = m; } return u; });
    for (let r = 1; r <= rings; r++) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const q = rad[i] * (r / rings); const x = cx + Math.cos(a) * q; const z = cz + Math.sin(a) * q; v.push({ ...faceAt(x, z, lift), ...paint(r / rings, x, z), skin: sk, ao }); }
    for (let i = 0; i < n; i++) I.push(0, 1 + i, 1 + ((i + 1) % n));
    for (let r = 0; r < rings - 1; r++) for (let i = 0; i < n; i++) { const a = 1 + r * n + i; const b = 1 + r * n + ((i + 1) % n); I.push(a, a + n, b, b, a + n, b + n); }
    wind(v, I); M.push(name, v, I, { whole: true, occludes: false });
  };
  T.fan = fan;
  /** A strip on the face between two edges: edge(t) => [[x, z], [x, z]]. */
  const strip = (name, { edge, n = 14, lift, m, s = 0.3, joint, puff = 0 }) => {
    const v = []; const I = []; const sk = [[joint, 1]];
    for (let i = 0; i <= n; i++) { const t = i / n; const [a, b] = edge(t); const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const q = typeof s === 'function' ? s(t) : s; for (const [e, l, y] of [[a, 0, -0.08], [c, puff, 0.06], [b, 0, 0]]) v.push({ ...faceAt(e[0], e[1], lift + l), m, s: q + y, skin: sk, ao: 0 }); }
    for (let i = 0; i < n; i++) for (const o of [0, 1]) { const a = i * 3 + o; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    wind(v, I); M.push(name, v, I, { whole: true, occludes: false });
  };
  T.strip = strip;
  /**
   * One eye, laid flat on the face in crisp layers: white, iris, pupil, two glints, lash line, lid crease. `w` / `h` half its size, `x` / `z` its place, `tilt` lifts the outer corner,
   * `lid` 0 wide open to 0.6 half shut, `lash` the line's weight, `wing` how far it runs past the corner, `look` where the iris sits.
   */
  T.eye = (s, { w = 1.12, h: H = 1.36, x: X = 1.86, z: Z = -0.5, tilt = 0.1, lid = 0, lash = 0.24, wing = 0.22, iris = 'iris', irisR = [0.8, 1.06], look = [-0.08, -0.02], low = 0.3, crease = true, shut = false, pupil = 1, flat = 0.6, lashM = 'ink' } = {}) => {
    const o = sg(s); const j = `eye${s}`; const e = Math.max(1e-4, 1);
    const topOf = (u) => H * (1 - lid) * Math.max(0, e - Math.abs(u / w) ** 2.5) ** flat + tilt * u; const botOf = (u) => -H * 0.84 * Math.max(0, e - Math.abs(u / w) ** 2.7) ** 0.72 + tilt * u;
    const uv = (x, z) => [o * x - X, z - Z];
    const inEye = (x, z, m = 0) => { const [u, v] = uv(x, z); return Math.abs(u) < w - m && v < topOf(u) - m && v > botOf(u) + m; };
    const at = (u, v) => [o * (X + u), Z + v];
    const c0 = at(0, (topOf(0) + botOf(0)) / 2);
    fan(`${j} white`, { cx: c0[0], cz: c0[1], inside: inEye, lift: 0.075 * k, rings: 3, joint: j, n: 26, paint: (r, x, z) => { const [u, v] = uv(x, z); return { m: 'eyeW', s: 0.95 - 0.55 * ss(0.45, 1, v / Math.max(0.2, topOf(u))) }; } });
    const ic = at(look[0], look[1] - lid * 0.32); const ir = irisR;
    fan(`${j} iris`, { cx: ic[0], cz: Math.min(ic[1], Z + topOf(0) - 0.35), rings: 4, n: 26, lift: 0.11 * k, joint: j, inside: (x, z) => inEye(x, z, 0.02) && Math.hypot((x - ic[0]) / ir[0], (z - ic[1]) / ir[1]) < 1,
      paint: (r, x, z) => { const q = Math.hypot((x - ic[0]) / ir[0], (z - ic[1]) / ir[1]); const v = (z - ic[1]) / ir[1]; return { m: iris, s: q > 0.88 ? 0.06 : 0.5 - 0.42 * v - 0.1 * q, glow: 0.05 }; } });
    if (pupil) fan(`${j} pupil`, { cx: ic[0], cz: ic[1], n: 16, rings: 1, lift: 0.14 * k, joint: j, inside: (x, z) => inEye(x, z, 0.03) && Math.hypot((x - ic[0]) / (0.38 * pupil), (z - ic[1] - 0.04) / (0.54 * pupil)) < 1, paint: () => ({ m: 'ink', s: 0.05 }) });
    const spot = (nm, dx, dz, rx, rz, g) => fan(`${j} ${nm}`, { cx: ic[0] + dx, cz: ic[1] + dz, n: 12, rings: 1, lift: 0.175 * k, joint: j, R: 1, inside: (x, z) => Math.hypot((x - ic[0] - dx) / rx, (z - ic[1] - dz) / rz) < 1, paint: () => ({ m: 'shine', s: 1, glow: g }) });
    spot('glint', -0.28, 0.42 * (1 - lid * 1.1), 0.27, 0.32 * (1 - 0.4 * lid), 0.3); spot('spark', 0.3, -0.46, 0.14, 0.14, 0.15);
    const uAt = (t) => mix(-w * 0.99, w * 0.985 + wing, t);
    strip(`${j} lash`, { joint: j, lift: 0.17 * k, m: lashM, s: 0.12, n: 18, puff: 0.03, edge: (t) => { const u = uAt(t); const cu = Math.min(u, w * 0.985); const past = Math.max(0, u - w * 0.985); const v = topOf(cu) + past * 0.35; const th = lash * mix(0.35, 1.15, ss(0, 0.75, t)) * (past > 0 ? Math.max(0.05, 1 - (past / (wing + 1e-6)) ** 1.3) : 1); return [at(u, v - 0.07), at(u, v + th)]; } });
    if (low) strip(`${j} low`, { joint: j, lift: 0.12 * k, m: 'skin', s: 0.12, n: 8, edge: (t) => { const u = mix(-w * low, w * 0.93, t); const v = botOf(u); const th = 0.075 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.12)); return [at(u, v - th), at(u, v + 0.02)]; } });
    // the shut eye: a lash line that waits on the skin under the white; the rig (people({ sinkEyes: true })) sinks the eye behind it
    if (shut) strip(`${j} shut`, { joint: 'head', lift: 0.045 * k, m: lashM, s: 0.15, n: 12, edge: (t) => { const u = mix(-w * 0.88, w, t); const v = -H * 0.05 - H * 0.22 * (1 - (u / w) ** 2) + tilt * u; const q = 0.04 + 0.085 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.12)); return [at(u, v - q), at(u, v + q)]; } });
    if (crease) strip(`${j} crease`, { joint: 'head', lift: 0.04 * k, m: 'skin', s: 0.4, n: 10, edge: (t) => { const u = mix(-w * 0.62, w * 0.98, t); const v = topOf(u) + lash + 0.24 - 0.1 * t; const th = 0.05 * Math.sin(Math.PI * t) + 0.004; return [at(u, v - th), at(u, v + th)]; } });
  };
  /** A brow: a short thick stroke. `z` its height, `tilt` > 0 lifts the outer end (stern), `arch`, `w` half its thickness, `from` / `to` its ends. */
  T.brow = (s, { z = 1.78, from = 0.85, to = 3.0, tilt = 0.12, arch = 0.22, w = 0.24, m = 'hair', tone = 0.3, thick = 0.17 } = {}) => {
    const o = sg(s); const n = 6; const q = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return faceAt(o * mix(from, to, t), z + tilt * (t - 0.4) * 2 + arch * Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.06 * k); });
    S.sweep(`brow ${s}`, { pts: q.map((x) => x.p), seg: 8, sides: 6, up: (t) => spline(q.map((x) => x.n), t), round: 0.6, ao: 0.1, whole: true, occludes: false, width: (t) => k * w * (0.75 + 0.45 * ss(0, 0.3, t)) * (1 - 0.82 * ss(0.45, 1, t)), thick: (t) => k * thick * (1 - 0.6 * t), paint: ({ top }) => ({ m, s: tone + 0.14 * top }), skin: only(`brow${s}`) });
  };
  /** The mouth: 'smile' (a line, `curve` its lift at the corners, `skew` a crooked one), or 'grin' (open, with teeth). */
  T.mouth = ({ kind = 'smile', w = 0.9, z = -2.62, curve = 0.26, skew = 0, th = 0.085, open = 0.55, m = 'lip', lower = true, s = 0.12 } = {}) => {
    const v0 = (x) => z + curve * (x / w) ** 2 + skew * (x / w);
    if (kind === 'grin') {
      const bot = (x) => v0(x) - open * Math.max(0, 1 - Math.abs(x / w) ** 2.2) ** 0.7; const inM = (x, y) => Math.abs(x) < w && y < v0(x) && y > bot(x);
      const c = (v0(0) + bot(0)) / 2;
      fan('mouth hole', { cx: 0, cz: c, inside: inM, n: 24, lift: 0.04 * k, joint: 'mouth', paint: (r, x, y) => ({ m, s: 0.02 + 0.75 * ss(v0(0) - open * 0.45, v0(0) - open * 1.0, y) * ss(0.75, 0.3, Math.abs(x / w)) }) });
      strip('mouth teeth', { joint: 'mouth', lift: 0.07 * k, m: 'teeth', s: 0.9, n: 12, edge: (t) => { const x = mix(-w * 0.86, w * 0.86, t); const y = v0(x) - 0.02; return [[x, Math.max(bot(x) + 0.02, y - open * 0.36)], [x, y]]; } });
    }
    strip('mouth line', { joint: 'mouth', lift: 0.08 * k, m, s, n: 14, edge: (t) => { const x = mix(-w, w, t); const q = th * (0.45 + 0.55 * Math.sin(Math.PI * t)); return [[x, v0(x) - q], [x, v0(x) + q * 0.6]]; } });
    if (lower) strip('mouth lower', { joint: 'mouth', lift: 0.03 * k, m: 'skin', s: 0.5, n: 6, edge: (t) => { const x = mix(-w * 0.36, w * 0.36, t); const y = z - (kind === 'grin' ? open : 0) - 0.4; const q = 0.055 * Math.sin(Math.PI * t) + 0.004; return [[x, y - q], [x, y + q]]; } });
  };

  // ---- hair ------------------------------------------------------------------------------------------------------------------

  /**
   * The cap the locks grow from: the scalp pushed out by `th` above the hairline. `front` / `temple` / `nape` how low it comes (head-local z).
   */
  T.scalp = ({ th = 0.32, front = 2.5, temple = 0.35, nape = -3.4, m = 'hair', tris = 700, s = 0.4, paint = null, skin = only('head'), side = 0 } = {}) => {
    const lo = h([-5.4, -5.6, -4.6]); const hi = h([5.4, 6.2, 6.3]);
    const line = (y, x) => (y < -1.4 ? mix(temple, front, ss(-1.4, -3.4, y)) + side * x : mix(temple, nape, ss(-1.0, 1.9, y)));
    const f = field(lo, hi, 0.2 * k);
    f.add(ell(SC.r.map((r) => (r + th - 0.25) * k), h(SC.c)), 0).add(he([3.4, 2.4, 2.6], [0, 2.0, -1.5]), 1.6 * k);
    const [nx, ny, nz] = f.n; let i = 0;
    for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++, i++) { const p = mul(sub([lo[0] + a * f.h, lo[1] + b * f.h, lo[2] + c * f.h], P.C), 1 / k); f.v[i] = Math.max(f.v[i], (line(p[1], p[0]) - p[2]) * k * 0.8); }
    S.surface('scalp', f, { tris, skin, ao: 0.5, paint: paint ?? ((p, n) => ({ m, s: s + 0.12 * n[2] })) });
    T.cap = f; return f;
  };
  /**
   * A lock of hair along `path`: points [azimuth, elevation, lift] on the scalp, or { p: [x, y, z] } free in head-local units. A broad, flat blade
   * with a ridge, dark at the root and in its edges, with the light band that makes hair read as hair (`ring` where along it, `shine` how strong).
   * `W` half its width, `T` its thickness against that, `full` where it is widest, `tip` how fast it closes, `twist` turns it.
   */
  T.lock = (name, { path, W = 1.0, T: th = 0.34, seg = 11, sides = 6, m = 'hair', tone = 0, ring = 0.34, shine = 0.3, full = 0.3, tip = 1.7, root = 0.55, base = 0.36, end = 0.62, twist = 0, skin = only('head'), ao = 0.5, glow = null, out = null, groove = 0.2 }) => {
    const q = path.map((a) => (Array.isArray(a) ? T.scalpAt(...a) : { p: h(a.p), n: a.n ?? null }));
    const pts = q.map((x) => x.p); const mid = h([0, 0.6, 0.2]);
    const N = q.map((x, i) => x.n ?? unit(add(unit([pts[i][0] - mid[0], pts[i][1] - mid[1], (pts[i][2] - mid[2]) * 0.35]), [0, 0, 0.001])));
    const upAt = (t, tan) => { const u = out ? (typeof out === 'function' ? out(t) : out) : unit(spline(N, t)); const a = twist * t * DEG; const e = across(u, tan); return a ? add(mul(e, Math.cos(a)), mul(cross(tan, e), Math.sin(a))) : e; };
    const prof = (t) => (t < full ? mix(root, 1, ss(0, full, t)) : Math.max(0.012, 1 - ((t - full) / (1 - full)) ** tip));
    S.sweep(name, { pts, seg, sides, caps: false, round: 0.45, ao, skin, up: upAt, width: (t) => W * k * prof(t), thick: (t, sa) => W * k * th * (sa > 0 ? 1 : 0.45) * prof(t) ** 0.8,
      paint: ({ t, top, side, p }) => { const lit = Math.exp(-(((t - ring) / 0.13) ** 2)); const mm = typeof m === 'function' ? m(t, side, p) : m; return { m: mm, glow: glow ? glow(t) : 0, s: mix(base, end, ss(0.02, 0.75, t)) + shine * lit * Math.max(0, top) - groove * Math.abs(side) ** 2 - (top < -0.1 ? 0.2 : 0) + tone, ao: (top < -0.1 ? 0.8 : 0.55) * (1 - 0.4 * t) }; } });
  };
  return T;
}

const both2 = (q) => [q, flip(q)];
/** Turns a hand-made mesh's triangles to agree with its normals. */
export function wind(v, I) {
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [v[I[t]], v[I[t + 1]], v[I[t + 2]]]; if (dot(cross(sub(b.p, a.p), sub(c.p, a.p)), add(a.n, add(b.n, c.n))) < 0) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; }
}
export { DEG, across, add, cone, cross, dot, ell, field, flip, lerp3, mix, mul, onto, placeAt, rbox, rng, spline, ss, sub, unit };

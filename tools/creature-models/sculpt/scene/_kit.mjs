// The kit of the cutscene set pieces (sculpt/scene/<id>.mjs -> public/scene-models/<id>.glb, src/scene-build.mjs). It adds to the
// kernel (src/sculpt.mjs) what furniture, stone and brass need and creatures do not: boxes with worn edges, turned profiles, sheets of
// paper, carved strokes, and joints that are plain rigid parts.
//
// Same frame as every sculpt: Z up, the front faces -Y, +X is the viewer's right (the GLB: Y up, front +Z). Every file works in its own unit
// (`unit` = units per metre), chosen so the piece is 40 to 120 units long: the kernel's tolerances are made for that size.
//
//   const K = kit({ unit: 20, ramps: { … } });
//   K.box / K.lathe / K.ball / K.tube / K.sheet / K.stroke / K.surface      parts, on the joint `K.on(name)` set last
//   K.joint('disc', [x, y, z], { parent, basis })                            a part a scene can turn, about that point
//   return K.finish()
import { across, add, clamp, cross, dot, field, len, lerp3, mix, mul, rng, sculpture, sub, unit } from '../../src/sculpt.mjs';

export { across, add, clamp, cross, dot, field, len, lerp3, mix, mul, rng, sub, unit };
export { cone, ell, rbox, spline, ss } from '../../src/sculpt.mjs';

/** Colours several pieces share: the brass, leather and paper of the sculpted people, so a token matches the coat it hangs on. */
export const RAMPS = Object.freeze({
  brass: [[0, '#431c0a'], [0.3, '#874414'], [0.55, '#bc6a18'], [0.78, '#dc8c28'], [1, '#f4bc5c']],
  iron: [[0, '#13141a'], [0.3, '#2b2e38'], [0.55, '#484c58'], [0.8, '#70747e'], [1, '#aeb0b4']],
  oak: [[0, '#24100a'], [0.28, '#542a16'], [0.55, '#8a4e28'], [0.8, '#b87842'], [1, '#e2ae74']],
  leather: [[0, '#2a0e0c'], [0.3, '#5c2418'], [0.55, '#8e3e26'], [0.8, '#bc6240'], [1, '#e29a70']],
  paper: [[0, '#6e4a2a'], [0.35, '#ae8450'], [0.7, '#d8b880'], [1, '#eedab0']],
  ink: [[0, '#1c1418'], [0.5, '#4a3434'], [1, '#8a6a58']],
  glass: [[0, '#0b2c3e'], [0.3, '#15627c'], [0.6, '#38b0c2'], [0.82, '#98ecea'], [1, '#f4fffb']],
  wax: [[0, '#a8794e'], [0.4, '#dcb98a'], [0.75, '#f8e6c4'], [1, '#fffaf0']],
  flame: [[0, '#ff6a14'], [0.5, '#ffb52e'], [1, '#fff3b0']],
});
/** How polished a ramp's surface is (0 = the usual matt, 1 = glass): the `_GLOSS` attribute. */
export const GLOSS = Object.freeze({ brass: 0.62, iron: 0.35, glass: 1, wax: 0.3, leather: 0.18 });

const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** A frame [x, y, z] whose z points along `z` and whose x lies as near `x` as it can. */
export function frame(z, x = [1, 0, 0]) {
  const Z = unit(z); const X = Math.abs(dot(unit(x), Z)) > 0.98 ? across([0, 0, 1], Z) : across(x, Z);
  return [X, cross(Z, X), Z];
}
/** The frame turned about the axis x (degrees): how a lectern's top leans. */
export const lean = (deg) => { const a = (deg * Math.PI) / 180; return [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]]; };
export const inFrame = (at, B, p) => add(at, add(add(mul(B[0], p[0]), mul(B[1], p[1])), mul(B[2], p[2])));
const turnIn = (B, v) => add(add(mul(B[0], v[0]), mul(B[1], v[1])), mul(B[2], v[2]));

export function kit({ unit: U, ramps, gloss = {} }) {
  const S = sculpture(ramps); const names = Object.keys(ramps); const G = { ...GLOSS, ...gloss };
  const joints = {}; let on = 'body';
  const skin = () => { const w = [[on, 1]]; return () => w; };

  /** An indexed mesh, its triangles turned to agree with its normals. v = [{ p, n, m, s, glow, ao }]. `ghost`: casts no baked shadow. */
  function mesh(name, v, T, { ghost = false, whole = on !== 'body' } = {}) {
    const M = S.M; const base = M.pos.length / 3; const w = [[on, 1]]; const from = M.idx.length;
    for (const q of v) {
      const m = names.indexOf(q.m); if (m < 0) throw new Error(`${name}: no ramp '${q.m}'`);
      M.pos.push(...q.p); M.nrm.push(...unit(q.n)); M.mat.push(m); M.s.push(q.s ?? 0.6); M.glow.push(q.glow ?? 0); M.ao.push(q.ao ?? 0.8); M.skin.push(w);
    }
    for (let t = 0; t < T.length; t += 3) {
      const [a, b, c] = [T[t], T[t + 1], T[t + 2]];
      const g = cross(sub(v[b].p, v[a].p), sub(v[c].p, v[a].p));
      if (dot(g, add(v[a].n, add(v[b].n, v[c].n))) < 0) M.idx.push(base + a, base + c, base + b); else M.idx.push(base + a, base + b, base + c);
    }
    if (ghost) M.occ.push([from, M.idx.length]);
    if (ghost || whole) M.keep.push([from, M.idx.length]);
    M.parts.push({ name, triangles: T.length / 3 });
  }

  /**
   * A box of half extents `half` with edges cut by `r`. The cut edges are `edge` lighter than the faces (wear), `sides` leaves faces out
   * ('-z' for one that stands on something), `shape(p, local)` bends the finished points (a warped plank, a tapering post).
   */
  function box(name, { at, half, r = 0.3, basis = AXES, m, s = 0.55, edge = 0.16, skip = '', shape = (p) => p, paint = null, div = [1, 1, 1], ...o }) {
    const v = []; const T = []; const k = Math.min(r, ...half.map((h) => h * 0.95));
    const put = (l, n, ds) => { const q = shape(l); const p = inFrame(at, basis, q); v.push({ p, n: turnIn(basis, n), m, s: s + ds + (paint ? paint(q, n) : 0) }); return v.length - 1; };
    const ax = [0, 1, 2];
    for (const a of ax) for (const g of [-1, 1]) {
      if (skip.includes(`${g < 0 ? '-' : '+'}${'xyz'[a]}`)) continue;
      const [b, c] = ax.filter((i) => i !== a); const n = [0, 0, 0]; n[a] = g; const nb = div[b]; const nc = div[c]; const o0 = v.length;
      for (let i = 0; i <= nb; i++) for (let j = 0; j <= nc; j++) { const l = [0, 0, 0]; l[a] = g * half[a]; l[b] = (half[b] - k) * (2 * i / nb - 1); l[c] = (half[c] - k) * (2 * j / nc - 1); put(l, n, 0); }
      for (let i = 0; i < nb; i++) for (let j = 0; j < nc; j++) { const q = o0 + i * (nc + 1) + j; T.push(q, q + nc + 1, q + nc + 2, q, q + nc + 2, q + 1); }
    }
    if (k > 0) {
      const gone = (a, g) => skip.includes(`${g < 0 ? '-' : '+'}${'xyz'[a]}`);
      for (const a of ax) for (const gb of [-1, 1]) for (const gc of [-1, 1]) {            // the 12 edges
        const [b, c] = ax.filter((i) => i !== a); if (gone(b, gb) || gone(c, gc)) continue;
        const o0 = v.length; const N = div[a]; const n1 = [0, 0, 0]; n1[b] = gb; n1[c] = gc * 0.45; const n2 = [0, 0, 0]; n2[c] = gc; n2[b] = gb * 0.45;
        for (let i = 0; i <= N; i++) { const x = (half[a] - k) * (2 * i / N - 1); const p = [0, 0, 0]; p[a] = x; p[b] = gb * half[b]; p[c] = gc * (half[c] - k); const q = [0, 0, 0]; q[a] = x; q[b] = gb * (half[b] - k); q[c] = gc * half[c]; put(p, n1, edge); put(q, n2, edge); }
        for (let i = 0; i < N; i++) { const q = o0 + i * 2; T.push(q, q + 1, q + 3, q, q + 3, q + 2); }
      }
      for (const gx of [-1, 1]) for (const gy of [-1, 1]) for (const gz of [-1, 1]) {       // the 8 corners
        if (gone(0, gx) || gone(1, gy) || gone(2, gz)) continue;
        const g = [gx, gy, gz]; const o0 = v.length;
        for (const a of ax) put(g.map((x, i) => x * (i === a ? half[i] : half[i] - k)), g, edge * 1.2);
        T.push(o0, o0 + 1, o0 + 2);
      }
    }
    mesh(name, v, T, o);
  }

  /**
   * A turned piece: the profile `prof` = [[radius, height, s?, m?, glow?], …] goes round `axis` from `at`. Walk it from the middle of the
   * bottom, out, up the outside and in over the top; `closed` joins its end to its start (a ring). Corners sharper than 40 degrees stay sharp.
   * `sheen`: light and dark round the turn, how polished metal is painted.
   */
  function lathe(name, { at, axis = [0, 0, 1], fwd = [1, 0, 0], prof, n = 16, closed = false, m, s = 0.6, sheen = 0, from = 0, to = Math.PI * 2, scale = [1, 1], paint = null, crease = 40, ...o }) {
    const B = frame(axis, fwd); const P = closed ? [...prof, prof[0]] : prof; const v = []; const T = []; const full = Math.abs(to - from - Math.PI * 2) < 1e-6;
    const seg = P.slice(1).map((q, i) => { const d = [q[0] - P[i][0], q[1] - P[i][1]]; const l = Math.hypot(...d) || 1; return [d[1] / l, -d[0] / l]; });
    const cos = Math.cos((crease * Math.PI) / 180); const near = (a, b) => a && b && a[0] * b[0] + a[1] * b[1] > cos;
    const N = seg.length;
    for (let i = 0; i < N; i++) {
      const prev = i > 0 ? seg[i - 1] : closed ? seg[N - 1] : null; const next = i < N - 1 ? seg[i + 1] : closed ? seg[0] : null; const me = seg[i];
      const n0 = near(prev, me) ? [prev[0] + me[0], prev[1] + me[1]] : me; const n1 = near(next, me) ? [next[0] + me[0], next[1] + me[1]] : me; const o0 = v.length;
      for (let j = 0; j <= n; j++) {
        const a = from + ((to - from) * j) / n; const ca = Math.cos(a) * scale[0]; const sa = Math.sin(a) * scale[1];
        for (const [q, nn] of [[P[i], n0], [P[i + 1], n1]]) {
          const l = [q[0] * ca, q[0] * sa, q[1]]; const nl = [nn[0] * ca, nn[0] * sa, nn[1]];
          v.push({ p: inFrame(at, B, l), n: turnIn(B, nl), m: q[3] ?? m, glow: q[4] ?? 0, s: (q[2] ?? s) + sheen * (Math.abs(nn[0]) > 0.5 ? Math.cos(2 * a + 0.9) : 0.55 * Math.cos(2 * a - 0.6)) + (paint ? paint(a, l, nl) : 0) });
        }
      }
      for (let j = 0; j < n; j++) { const q = o0 + j * 2; if (P[i][0] > 1e-4) T.push(q, q + 2, q + 1); if (P[i + 1][0] > 1e-4) T.push(q + 1, q + 2, q + 3); }
    }
    void full;
    mesh(name, v, T, o);
  }

  /** An ellipsoid of radii `r`; paint(unit point) => ds or { m, s, glow }. `cut` keeps only the part above that share of its height (a dome: 0). */
  function ball(name, { at, r, axis = [0, 0, 1], fwd, seg = 12, rings = 6, m, s = 0.6, glow = 0, cut = -1, paint = null, ...o }) {
    const B = frame(axis, fwd); const R = Array.isArray(r) ? r : [r, r, r]; const v = []; const T = []; const top = Math.acos(clamp(cut, -1, 1));
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
      const th = (top * i) / rings; const a = (Math.PI * 2 * j) / seg; const c = [Math.sin(th) * Math.cos(a), Math.sin(th) * Math.sin(a), Math.cos(th)];
      const q = paint ? paint(c) : 0; const e = typeof q === 'number' ? { m, s: s + q, glow } : { m, glow, ...q };
      v.push({ p: inFrame(at, B, [c[0] * R[0], c[1] * R[1], c[2] * R[2]]), n: turnIn(B, [c[0] / R[0], c[1] / R[1], c[2] / R[2]]), ...e });
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j; const b = a + seg + 1; if (i > 0) T.push(a, b, a + 1); if (i < rings - 1 || cut > -1) T.push(a + 1, b, b + 1); }
    mesh(name, v, T, o);
  }

  /** A tube through `pts`; r a number or t => radius. */
  function tube(name, pts, { r, seg = 8, sides = 6, m, s = 0.6, paint = null, ghost = false, whole = on !== 'body', flat = 1, ...o }) {
    const R = typeof r === 'function' ? r : () => r; const d0 = unit(sub(pts[1], pts[0]));
    S.sweep(name, { pts, seg, sides, up: Math.abs(d0[2]) > 0.9 ? [0, -1, 0] : [0, 0, 1], width: R, thick: (t) => R(t) * flat, occludes: !ghost, whole, skin: skin(), paint: (i) => ({ m, s: s + 0.14 * i.top + (typeof paint === 'function' ? paint(i) : 0), ao: 0.8 }), ...o });
  }

  /**
   * A sheet of paper, cloth or leather: f(u, v) => point for u, v in 0..1, the side its normal (du x dv) shows painted by paint(u, v, 1), the back by
   * paint(u, v, -1). `thick` 0 draws one side only.
   */
  function sheet(name, { nu, nv, f, thick = 0.12, m, s = 0.8, paint = null, us = null, vs = null, ...o }) {
    const v = []; const T = []; const e = 1e-3; const uu = us ?? Array.from({ length: nu + 1 }, (_, i) => i / nu); const vv = vs ?? Array.from({ length: nv + 1 }, (_, i) => i / nv);
    const W = vv.length; const nrm = (u, w) => unit(cross(sub(f(Math.min(1, u + e), w), f(Math.max(0, u - e), w)), sub(f(u, Math.min(1, w + e)), f(u, Math.max(0, w - e)))));
    const look = (u, w, g) => { const q = paint ? paint(u, w, g) : 0; return typeof q === 'number' ? { m, s: s + q } : { m, s, ...q }; };
    for (const g of thick > 0 ? [1, -1] : [1]) for (const u of uu) for (const w of vv) { const n = nrm(u, w); v.push({ p: add(f(u, w), mul(n, g < 0 ? -thick : 0)), n: mul(n, g), ...look(u, w, g) }); }
    const H = uu.length * W;
    for (const o0 of thick > 0 ? [0, H] : [0]) for (let i = 0; i < uu.length - 1; i++) for (let j = 0; j < W - 1; j++) { const a = o0 + i * W + j; T.push(a, a + W, a + W + 1, a, a + W + 1, a + 1); }
    if (thick > 0) {
      const rim = [...uu.map((_, i) => i * W), ...vv.slice(1).map((_, j) => (uu.length - 1) * W + j + 1), ...uu.slice(0, -1).map((_, i) => (uu.length - 2 - i) * W + W - 1), ...vv.slice(0, -1).map((_, j) => W - 2 - j)];
      const mid = mul(rim.reduce((a, i) => add(a, v[i].p), [0, 0, 0]), 1 / rim.length); const o0 = v.length;
      for (const i of rim) { const n = sub(v[i].p, mid); v.push({ ...v[i], n, s: v[i].s - 0.12 }, { ...v[i + H], n, s: v[i].s - 0.12 }); }
      for (let i = 0; i < rim.length - 1; i++) { const a = o0 + i * 2; T.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
    mesh(name, v, T, o);
  }

  /** Flat strokes laid on a surface (ink, carving): each { p, x, y, n } is a quad with half axes x and y at p. They cast no baked shadow. */
  function strokes(name, list, { m, s = 0.2, ao = 0.5 }) {
    const v = []; const T = [];
    for (const q of list) { const b = v.length; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v.push({ p: add(q.p, add(mul(q.x, a), mul(q.y, c))), n: q.n, m: q.m ?? m, s: q.s ?? s, ao, glow: q.glow ?? 0 }); T.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    if (T.length > 0) mesh(name, v, T, { ghost: true });
  }

  return {
    S, U, mesh, box, lathe, ball, tube, sheet, strokes,
    /** The kernel's blended field (`field()`), on the current joint. */
    surface: (name, f, o) => S.surface(name, f, { skin: skin(), whole: on !== 'body', ...o }),
    /** A rigid part that turns about `at` (units). `basis`: its own axes at rest ([x, y, z], sculpt frame): in the GLB its z is +Y and its -y is +Z. */
    joint(name, at, { parent = 'body', basis = null } = {}) { joints[name] = { at, parent, basis }; return name; },
    on(name) { if (name !== 'body' && !joints[name]) throw new Error(`no joint '${name}'`); on = name; },
    finish(o = {}) {
      const g = S.M.mat.map((i) => G[names[i]] ?? 0);
      return { ...S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.003, ...o }), gloss: g, joints, unit: U };
    },
  };
}

// Cloth, hair, tails and chain ends that follow by themselves: spring bones, worked out once per clip before it is baked (rigs/bankaiser.mjs
// is the first to use it). Every loose joint has a point at the end of its bone that wants to be where the posed body puts it, is pulled there
// by a spring, held back by drag, blown by the clip's wind, and kept at the bone's length; the joint then turns to look at its point.
// Loops are run until they repeat themselves.
import { add, cross, dot, euler, matR, mm, mul, mv, sub, tr, unit } from './limbs.mjs';

const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const matOf = (v) => {
  const a = Math.hypot(...v); if (a < 1e-7) return I;
  const [x, y, z] = mul(v, 1 / a); const c = Math.cos(a); const s = Math.sin(a); const t = 1 - c;
  return [[c + x * x * t, x * y * t - z * s, x * z * t + y * s], [y * x * t + z * s, c + y * y * t, y * z * t - x * s], [z * x * t - y * s, z * y * t + x * s, c + z * z * t]];
};
/** The turn from unit a to unit b as a rotation vector, no more than `most` radians. */
const between = (a, b, most) => { const x = cross(a, b); const n = Math.hypot(...x); if (n < 1e-9) return [0, 0, 0]; return mul(x, Math.min(most, Math.atan2(n, dot(a, b))) / n); };

/** Where every joint stands in a pose: { name: { R, p } } (rotations and offsets, no scales). */
export function skeleton(joints) {
  const at = new Map(joints.map((j) => [j.name, { ...j, R0: matR(j.rot ?? [0, 0, 0]) }]));
  for (const j of at.values()) j.W0 = j.parent ? mm(at.get(j.parent).W0, j.R0) : j.R0;   // the rest frame
  /** A joint in the frame of its parent `up`: rest turn, then the pose's own. */
  const step = (j, q, up) => { const from = j.parent ? at.get(j.parent) : null; const rel = from ? mv(tr(from.W0), sub(j.at, from.at)) : j.at; const off = mv(j.R0, q?.p ?? [0, 0, 0]); return { R: mm(up.R, mm(j.R0, matR(q?.r ?? [0, 0, 0]))), p: add(up.p, mv(up.R, add(rel, off))) }; };
  const ROOT = { R: I, p: [0, 0, 0] };
  const world = (pose, name, memo = {}) => (memo[name] ??= step(at.get(name), pose[name], at.get(name).parent ? world(pose, at.get(name).parent, memo) : ROOT));
  return { at, world, step };
}

/**
 * springs(joints, loose) returns wrap(clip): the same clip with the loose joints following. `loose`: { joint: { tip: [x, y, z] (the end of its bone at
 * rest), k: how stiff (1/s2), c: drag (1/s), most: degrees, out?: [dir, least] the furthest its point may come in against `dir` (in the parent's frame), floor?: how low its point may hang } }.
 * A clip may bring wind(t, joint) => acceleration (units/s2), stiff(t) and drag(t) multipliers, and loop: true.
 */
export function springs(joints, loose, { hz = 240 } = {}) {
  const sk = skeleton(joints); const names = joints.map((j) => j.name).filter((n) => loose[n]);
  const bone = Object.fromEntries(names.map((n) => { const j = sk.at.get(n); const v = sub(loose[n].tip, j.at); return [n, { L: Math.hypot(...v), d: mv(tr(j.W0), unit(v)) }]; }));
  return function wrap(clip) {
    let table = null;
    const run = () => {
      const N = Math.max(1, Math.round(clip.seconds * hz)); const dt = clip.seconds / N; const P = {}; const V = {}; const out = [];
      const once = (keep) => {
        for (let f = 0; f <= N; f++) {
          const t = f * dt; const pose = clip.pose(t, t / clip.seconds); const memo = {}; const row = {};
          const kk = clip.stiff?.(t) ?? 1; const cc = clip.drag?.(t) ?? 1;
          for (const n of names) {
            const o = loose[n]; const b = bone[n]; const j = sk.at.get(n); const up = sk.world(pose, j.parent, memo); const w = sk.step(j, pose[n], up);
            const goalDir = mv(w.R, b.d); const goal = add(w.p, mul(goalDir, b.L));
            if (!P[n]) { P[n] = goal; V[n] = [0, 0, 0]; }
            const wind = clip.wind?.(t, n) ?? [0, 0, 0];
            const A = sub(add(mul(sub(goal, P[n]), o.k * kk), wind), mul(V[n], o.c * cc));
            V[n] = add(V[n], mul(A, dt)); let q = add(P[n], mul(V[n], dt));
            if (o.out) { const dir = mv(up.R, mv(tr(sk.at.get(j.parent).W0), o.out[0])); const e = dot(sub(q, goal), dir); if (e < o.out[1]) q = add(q, mul(dir, o.out[1] - e)); }
            if (o.floor !== undefined && q[2] < o.floor) q = [q[0], q[1], o.floor];
            const turn = between(goalDir, unit(sub(q, w.p)), (o.most ?? 70) * Math.PI / 180); const S = matOf(turn);
            q = add(w.p, mul(mv(S, goalDir), b.L)); V[n] = mul(sub(q, P[n]), 1 / dt); P[n] = q;
            memo[n] = { R: mm(S, w.R), p: w.p };
            if (keep) row[n] = mv(tr(w.R), turn);   // the turn in the posed joint's own frame
          }
          if (keep) out.push(row);
        }
      };
      if (clip.loop) { for (let i = 0; i < 3; i++) once(false); once(true); } else once(true);
      if (clip.loop) for (const n of names) { const gap = sub(out[0][n], out[N][n]); for (let f = 0; f <= N; f++) out[f][n] = add(out[f][n], mul(gap, (f / N) ** 3)); }   // the last hair's breadth
      return out;
    };
    return {
      ...clip,
      pose: (t, u) => {
        table ??= run(); const base = clip.pose(t, u); const x = Math.min(1, Math.max(0, t / clip.seconds)) * (table.length - 1); const i = Math.min(table.length - 2, Math.floor(x)); const pose = { ...base };
        for (const n of names) { const v = add(mul(table[i][n], 1 - (x - i)), mul(table[i + 1][n], x - i)); pose[n] = { ...base[n], r: euler(mm(matR(base[n]?.r ?? [0, 0, 0]), matOf(v))) }; }
        return pose;
      },
    };
  };
}

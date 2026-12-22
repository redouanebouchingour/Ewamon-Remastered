// Limbs by direction instead of by angle: for rest poses that are not symmetric (a raised guard, a forearm across the
// chest) template rotations do not read, so a pose says where the upper arm and the forearm should point (aimArm), or
// where a planted foot stays while the hips move (legIk).
const DEG = Math.PI / 180;
export const add = (a, b) => a.map((v, i) => v + b[i]);
export const sub = (a, b) => a.map((v, i) => v - b[i]);
export const mul = (a, k) => a.map((v) => v * k);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => mul(a, 1 / Math.hypot(...a));
export const lerp = (a, b, t) => add(a, mul(sub(b, a), t));

const matOf = (axis, ang) => {
  const [x, y, z] = axis; const c = Math.cos(ang); const s = Math.sin(ang); const t = 1 - c;
  return [[c + x * x * t, x * y * t - z * s, x * z * t + y * s], [y * x * t + z * s, c + y * y * t, y * z * t - x * s], [z * x * t - y * s, z * y * t + x * s, c + z * z * t]];
};
export const mv = (M, v) => M.map((r) => dot(r, v));
export const tr = (M) => M[0].map((_, i) => M.map((r) => r[i]));
/** The rotation taking direction a onto b, k of the way, as a matrix. */
export const turn = (a, b, k = 1) => {
  const u = unit(a); const w = unit(b);
  const ax = cross(u, w); const n = Math.hypot(...ax);
  if (n < 1e-6) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return matOf(mul(ax, 1 / n), Math.atan2(n, dot(u, w)) * k);
};
/** OpenSCAD rotate([rx, ry, rz]) angles (Rz Ry Rx) of a rotation matrix. */
export const euler = (M) => [Math.atan2(M[2][1], M[2][2]) / DEG, Math.asin(Math.max(-1, Math.min(1, -M[2][0]))) / DEG, Math.atan2(M[1][0], M[0][0]) / DEG];
/** { arm, fore } rotations that point the upper arm along `up` and the forearm along `fore` (k = share of the way). */
export const aimArm = (A, up, fore, k = 1) => {
  const Ra = turn(sub(A.el, A.sh), up, k);
  const g = mv(tr(Ra), lerp(unit(mv(Ra, sub(A.wr, A.el))), unit(fore), k));
  const Rf = turn(sub(A.wr, A.el), g);
  return { arm: euler(Ra), fore: euler(Rf) };
};
export const mirrorDir = ([x, y, z]) => [-x, y, z];
export const mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
/** OpenSCAD rotate([rx, ry, rz]) as a matrix. */
export const matR = ([x, y, z]) => mm(matOf([0, 0, 1], z * DEG), mm(matOf([0, 1, 0], y * DEG), matOf([1, 0, 0], x * DEG)));
/**
 * Two-bone leg IK. The leg { hip, knee, ankle } hangs off a joint moved by { p, r } about `pivot`; `foot` is where the ankle
 * should be (default: where it rests) and `footR` its rotation there. Returns { leg, shin, foot } rotations; the knee
 * keeps bending the way it is modelled.
 */
export function legIk({ hip, knee, ankle }, { p = [0, 0, 0], r = [0, 0, 0], pivot = [0, 0, 0] } = {}, foot = ankle, footR = [0, 0, 0]) {
  const inv = tr(matR(r));
  const T = add(pivot, mv(inv, sub(sub(foot, pivot), p)));   // the ankle's goal in the moved joint's own frame
  const a = Math.hypot(...sub(knee, hip)); const b = Math.hypot(...sub(ankle, knee));
  const to = sub(T, hip);
  const d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, Math.hypot(...to)));
  const dir = unit(to);
  // where the knee points: the modelled bend, carried along as the leg swings. Measured against the swung leg itself it
  // turns over once the leg passes the thigh's own direction, and the knee snaps backwards for a few frames.
  const rest = unit(sub(ankle, hip)); const bend = sub(knee, hip);
  const pole = mv(turn(rest, dir), unit(sub(bend, mul(rest, dot(bend, rest)))));
  const along = (a * a - b * b + d * d) / (2 * d);
  const K = add(hip, add(mul(dir, along), mul(pole, Math.sqrt(Math.max(0, a * a - along * along)))));
  const A = add(hip, mul(dir, d));
  const L = turn(sub(knee, hip), sub(K, hip));
  const Sw = mm(turn(mv(L, sub(ankle, knee)), sub(A, K)), L);
  return { leg: euler(L), shin: euler(mm(tr(L), Sw)), foot: euler(mm(tr(Sw), mm(inv, matR(footR)))) };
}

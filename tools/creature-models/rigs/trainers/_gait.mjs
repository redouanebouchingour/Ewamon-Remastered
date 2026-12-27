// How the people walk, jog and run (rigs/trainers/_people.mjs makes the clips from this). Lengths are sculpt units for a leg of LEG units and scale with
// the leg; angles are degrees; u 0..1 is one cycle, two steps, the left foot landing at u = 0.
//
// `far` is the ground one cycle covers, so the cadence at the game's speeds is chosen here and not left to a sped-up clip: a grown-up jogs at 4.2 m/s in
// about 1.9 cycles a second and sprints at 7 m/s in about 2.4. The planted foot goes back at exactly that pace, which leaves `on`, the share of the
// cycle a foot stands: 2 x reach / far. Under a half there is a moment with both feet in the air.
//   reach   half the way a foot travels while it stands     back    how far behind the hips the middle of that lies
//   strike  the toes up as the heel lands (below 0)         off     the heel up as the toe leaves
//   kick    the ankle's height behind, just after leaving   knee    its height as the thigh comes forward
//   drop    how far the hips sink                           bob     how much they go up and down round that
import { mul, sub } from '../lib/limbs.mjs';

export const LEG = 16.5;
export const GAITS = {
  walk: { reach: 5.3, on: 0.6, back: 0.2, strike: -20, off: 44, kick: 2.7, knee: 1.5, trail: 0.5, ahead: 0.4, drop: 0.66, bob: 0.42, lean: 3, twist: 6, roll: 1.6, arms: 1, wind: 0.45 },
  jog: { reach: 6.1, far: 58, back: 0.7, strike: -7, off: 50, kick: 7.2, knee: 5.0, trail: 2.0, ahead: 0.9, drop: 1.55, bob: 0.85, lean: 9, twist: 8, roll: 2, arms: 0.8, wind: 0.75 },
  run: { reach: 7.0, far: 77, back: 1.3, strike: -4, off: 56, kick: 10.2, knee: 7.4, trail: 2.6, ahead: 1.6, drop: 1.95, bob: 1.0, lean: 18, twist: 11, roll: 2.4, arms: 1, wind: 1 },
};
const D = Math.PI / 180;
/** Where the foot turns, from the ankle: the ball of the foot when the heel comes up, the heel when the toes do. */
const BALL = [-3, -2.3]; const HEEL = [1.1, -2.3];

/** A smooth curve through keys [[k, v], …] that never overshoots them (monotone cubic); `m0`, `m1`: the slopes at the ends. */
export function through(keys, k, m0 = 0, m1 = 0) {
  const n = keys.length; const d = keys.slice(1).map(([a, v], i) => (v - keys[i][1]) / (a - keys[i][0]));
  const m = keys.map((_, i) => { if (i === 0) return m0; if (i === n - 1) return m1; const [p, q] = [d[i - 1], d[i]]; return p * q <= 0 ? 0 : (2 * p * q) / (p + q); });
  let i = 0; while (i < n - 2 && k > keys[i + 1][0]) i++;
  const h = keys[i + 1][0] - keys[i][0]; const x = Math.min(1, Math.max(0, (k - keys[i][0]) / h)); const y = 1 - x;
  return y * y * (1 + 2 * x) * keys[i][1] + x * x * (3 - 2 * x) * keys[i + 1][1] + h * (x * y * y * m[i] - x * x * y * m[i + 1]);
}

/** The ankle over a foot pitched by `r` whose sole touches the ground `y` from its resting place. */
function over(y, r) {
  const [a, b] = r > 0 ? BALL : HEEL; const c = Math.cos(r * D); const s = Math.sin(r * D);
  return [y + a - (a * c - b * s), b - (a * s + b * c)];
}

/** The numbers of one person's gait: the lengths by their leg, and their own manner on top. */
export function gaitOf(name, J, { reach = 1, lift = 1, far = 1, lean = 0, twist = 1, bob = 1, wind = 1, arms = 1, ...own } = {}) {
  const g = { ...GAITS[name], ...own[name] }; const leg = Math.hypot(...sub(J.hip.L, J.ankle.L)) / LEG; const out = { ...g };
  for (const k of ['back', 'trail', 'ahead', 'drop']) out[k] = g[k] * leg;
  const up = name === 'walk' ? (1 + lift) / 2 : lift;   // a walk has little to spare: the toes would drag
  out.reach = g.reach * leg * reach; out.bob = g.bob * leg * bob; out.kick = g.kick * leg * up; out.knee = g.knee * leg * up;
  // short legs step quicker, but not as much quicker as they are short: they fly further
  if (g.far) out.on = (2 * out.reach) / (g.far * Math.sqrt(leg) * far);
  out.lean = g.lean + lean * (name === 'walk' ? 0.4 : 1); out.twist = g.twist * twist; out.wind = g.wind * wind; out.arms = g.arms * arms;
  return out;
}

/** One foot at `u` of its own cycle (0: it lands): the offset of its ankle and its pitch. */
export function foot(u, g) {
  const stand = (k) => { const r = k < 0.2 ? g.strike * (1 - k / 0.2) ** 2 : g.off * Math.max(0, (k - 0.5) / 0.5) ** 1.7; return [...over(g.back + g.reach * (2 * k - 1), r), r]; };
  if (u < g.on) { const [y, z, r] = stand(u / g.on); return { p: [0, y, z], r: [r, 0, 0] }; }
  const k = (u - g.on) / (1 - g.on); const a = stand(1); const b = stand(0); const pace = Math.min(10, (2 * g.reach * (1 - g.on)) / g.on);
  const y = through([[0, a[0]], [0.16, a[0] + g.trail], [0.5, (a[0] + b[0]) / 2 - 0.6], [0.86, b[0] - g.ahead], [1, b[0]]], k, pace, pace);
  const flying = g.on < 0.5;
  const z = through(flying ? [[0, a[1]], [0.3, g.kick], [0.62, g.knee], [1, b[1]]] : [[0, a[1]], [0.24, g.kick], [0.62, g.knee], [1, b[1]]], k, 4, -2);
  const r = through(flying ? [[0, a[2]], [0.24, g.off + 26], [0.62, 18], [0.88, g.strike - 6], [1, b[2]]] : [[0, a[2]], [0.18, g.off + 5], [0.6, 2], [0.86, g.strike - 2], [1, b[2]]], k, 40, 0);
  return { p: [0, y, z], r: [r, 0, 0] };
}

/** How high the hips ride: over a planted foot highest in a walk, lowest in a run. */
export const hips = (u, g) => -g.drop + (g.on < 0.5 ? -1 : 1) * g.bob * Math.cos(Math.PI * 4 * (u - g.on / 2));

/** The share `k` an eased pose-to-pose move (smooth) needs to come out as `x`: the arms swing like a pendulum, without dwelling at the ends. */
export const uneased = (x) => 0.5 - Math.sin(Math.asin(1 - 2 * Math.min(1, Math.max(0, x))) / 3);
/** The way a part `up` units over the ground moves when a body leaned by `deg` keeps its hips over its feet, `keep` of the lean left. */
export const tipped = (up, deg, keep) => mul([0, up * Math.sin(deg * D), 0], 1 - keep);

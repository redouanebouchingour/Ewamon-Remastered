// What the long clips of the signature films share (rigs/noxmyth.mjs, voidraxis.mjs, ravatar.mjs, kelvyre.mjs): a clip that leaves and
// comes back to the idle's own first frame joint by joint, and chains (hair, tails, cloth) that follow by themselves (spring.mjs).
import { TAU, merge, smooth } from './anim.mjs';
import { add, mul, sub, unit } from './limbs.mjs';
import { springs } from './spring.mjs';

/** Rises to 1 over [a, b] and falls over [c, d] (seconds). */
export const swell = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
/** A strained tremble, two uneven beats, -1..1. */
export const strainOf = (t, s = 0) => 0.6 * Math.sin(t * TAU * 13 + s) + 0.4 * Math.sin(t * TAU * 20.7 + s * 2.1);
/** The film's clock on the body: 3.6 s, the release at 1.6. `KEYS` are the extra samples the snap of the release needs. */
export const TT = 3.6;
export const KEYS = Array.from({ length: 8 }, (_, i) => 1.575 + i / 90);

const v3 = (s) => { const v = s ?? 1; return Array.isArray(v) ? v : [v, v, v]; };
const lerp = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
/** From pose `a` to pose `b`; the short way round for a joint that turns on and on (the discs, the whirls). */
export function blend(a = {}, b = {}, k = 0) {
  const near = (x, y) => y + ((((x - y) % 360) + 540) % 360) - 180;
  const ra = a.r ?? [0, 0, 0]; const rb = b.r ?? [0, 0, 0];
  return {
    r: ra.map((x, i) => rb[i] + (near(x, rb[i]) - rb[i]) * (1 - k)),
    ...(a.p || b.p ? { p: lerp(a.p ?? [0, 0, 0], b.p ?? [0, 0, 0], k) } : {}), ...(a.s !== undefined || b.s !== undefined ? { s: lerp(v3(a.s), v3(b.s), k) } : {}),
  };
}
/** `def` (rigDef's) with its clip `name` starting and ending in the idle's first frame. */
export function atHome(def, name = 'signature', { into = 0.18, back = 0.42 } = {}) {
  const c = def.clips[name]; const idle = def.clips.idle; let home = null;
  const pose = (t, u) => {
    home ??= idle.pose(0, 0);
    const k = Math.max(1 - smooth(t / into), smooth((t - c.seconds + back) / back)); const p = c.pose(t, u);
    return k <= 0 ? p : Object.fromEntries(Object.keys({ ...home, ...p }).map((j) => [j, blend(p[j], home[j], k)]));
  };
  return { ...def, clips: { ...def.clips, [name]: { ...c, pose } } };
}
/** One clip of `def` with chains that follow: `lists` is [[joint names in order, { k, c, most, end? (the last bone's own direction), floor? (how low they may hang) }], ...]. */
export function trailing(def, lists, opts = {}, name = 'signature') {
  const at = new Map(def.joints.map((j) => [j.name, j.at])); const loose = {};
  for (const [names, o] of lists) names.forEach((n, i) => {
    if (!at.has(n)) return;
    const next = at.get(names[i + 1]); const prev = at.get(names[i - 1]); const here = at.get(n);
    const tip = next ?? (o.end ? add(here, o.end) : add(here, mul(unit(prev ? sub(here, prev) : [0, 0.6, -0.6]), 5)));
    loose[n] = { tip, k: o.k * (1 - 0.1 * i), c: o.c * (1 - 0.06 * i), most: (o.most ?? 40) + i * 4, ...(o.floor === undefined ? {} : { floor: o.floor }) };
  });
  return { ...def, clips: { ...def.clips, [name]: { ...springs(def.joints, loose)({ ...def.clips[name], ...opts }), at: def.clips[name].at } } };
}
export { merge };

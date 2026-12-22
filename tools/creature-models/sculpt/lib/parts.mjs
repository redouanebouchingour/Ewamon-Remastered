// Parts and skin weights the sculpts share (sculpt/<id>.mjs; the kernel is src/sculpt.mjs). SCULPTING.md explains when to
// use which.
import { across, add, clamp, cross, dot, mix, mul, ss, sub, unit } from '../../src/sculpt.mjs';

// ---- weights ----------------------------------------------------------------------------------------------------------

export const scaleW = (list, k) => list.map(([j, w]) => [j, w * k]);
/** How far along the bend at `at` (between the bones `into` and `out`) the point lies: 0 before it, 1 past it. */
export const pastBend = (p, at, into, out, soft) => ss(-soft, soft, dot(sub(p, at), unit(add(unit(into), unit(out)))));
/** Weights along a chain of `n` joints `<name>1…`, hung off `parent`, for the point at share `u` of the curve; the joints sit at u = i / n * reach. */
export function chainW(name, n, parent, u, reach = 0.92) {
  const x = clamp((u / reach) * n - 0.5, -0.5, n - 1);
  const i = Math.floor(x); const f = ss(0, 1, x - i);
  const nm = (k) => (k < 0 ? parent : `${name}${k + 1}`);
  return i + 1 < n ? [[nm(i), 1 - f], [nm(i + 1), f]] : [[nm(i), 1]];
}

// ---- fur and cloth ------------------------------------------------------------------------------------------------------

/**
 * One lock of fur: a curved, pointed blade that leaves `root` along `dir` and bends round to `end`, its broad side facing
 * `out`, coloured along the ramp `m`. Four-sided: a white ridge down the middle, its flanks falling into the blue the sprite draws between the locks.
 */
export function lock(S, name, { root, dir, end = dir, out, L, W, T = 0.4, tip = [0, 0, 0], tone = 0, seg = 8, sides = 4, skin, depth = 0.6, base = 0.22, m = 'fur', glow = 0 }) {
  const p1 = add(root, mul(dir, L * 0.33));
  const p2 = add(p1, mul(unit(add(dir, end)), L * 0.34));
  const pts = [add(root, mul(out, -depth)), p1, add(p2, mul(tip, 0.3)), add(add(p2, mul(end, L * 0.33)), tip)];
  S.sweep(name, {
    pts, seg, sides, caps: false, up: (t, tan) => across(out, tan), round: 0.25, ease: (u) => 1 - (1 - u) ** 1.2,
    width: (t) => W * (t < 0.34 ? mix(0.7, 1, ss(0, 0.34, t)) : (1 - ((t - 0.34) / 0.66) ** 1.6) + 0.012),
    thick: (t, sa) => W * T * (sa > 0 ? 1 : 0.5) * (t < 0.34 ? mix(0.7, 1, ss(0, 0.34, t)) : (1 - ((t - 0.34) / 0.66) ** 1.8) + 0.012),
    paint: ({ t, top, side: x }) => ({
      m, glow, ao: (top < -0.2 ? 0.45 : 0.75) * (1 - 0.55 * ss(0.3, 0.8, t)),
      s: mix(top < -0.2 ? 0.45 : base, 1.04, ss(0.0, 0.36, t)) - (top < -0.2 ? 0.12 : 0.46 * Math.abs(x) ** 1.5 * (1 - 0.6 * t)) + tone,
    }),
    skin,
  });
}

/** A clump: a long middle strand and shorter ones fanning off either side of the same root, so the tips split. */
export function clump(S, name, o, R, n = 3) {
  const b = unit(cross(o.dir, o.out));
  const end = o.end ?? o.dir;
  for (let i = 0; i < n; i++) {
    const side = i === 0 ? 0 : i % 2 ? 1 : -1;
    const far = Math.ceil(i / 2);
    const fan = side * (0.2 + 0.12 * R()) * far;
    lock(S, `${name}.${i}`, {
      ...o, root: add(add(o.root, mul(b, side * o.W * 0.62 * far)), mul(o.out, i === 0 ? 0.12 : -0.05 * i)),
      dir: unit(add(o.dir, mul(b, fan))), end: unit(add(end, mul(b, fan * 1.5 + (R() - 0.5) * 0.2))),
      L: o.L * (i === 0 ? 1 : 0.9 - 0.17 * far + 0.14 * R()), W: o.W * (i === 0 ? 0.92 : 0.72), tone: (o.tone ?? 0) - (i === 0 ? 0 : 0.05) + (R() - 0.5) * 0.05,
      seg: i === 0 ? o.seg : Math.max(4, o.seg - 2),
    });
  }
}

/** Cloth wound round a limb: `turns` overlapping bands, each a step up on the last, its lower edge in shadow. */
export function wrap(turns, depth, m = 'orange') {
  const saw = (t, a) => { const x = t * turns + a / (Math.PI * 2) + 0.1 * Math.sin(a * 2 + t * 5); return x - Math.floor(x); };
  const step = (x) => ss(0, 0.3, x) * (1 - 0.35 * ss(0.3, 1, x));   // up out of the last band, then settling onto the arm
  return {
    bump: (t, a) => depth * step(saw(t, a)),
    ao: 0.55, sides: 20,
    paint: ({ t, a }) => { const x = saw(t, a); return { m, s: 0.36 + 0.52 * step(x) + 0.05 * Math.sin(a * 4 + t * 20) }; },
  };
}

// The old rod: a bent stick somebody planed smooth, a cork grip gone dark, whipping in red thread, a tin reel, a line to a red and white float.
// Stands upright and leans over to the front at its tip; the origin is the grip, just above the reel. The line with the float is the
// joint `line` (it swings from the tip).
import { RAMPS, add, cross, kit, mul, spline, sub, unit } from './_kit.mjs';

const U = 36;

export function build() {
  const K = kit({ unit: U, gloss: { tin: 0.5, float: 0.5, floatw: 0.5 }, ramps: { ...RAMPS, cork: [[0, '#4a2a16'], [0.4, '#96643a'], [0.75, '#cf9c64'], [1, '#f0cc98']], thread: [[0, '#4a0c10'], [0.5, '#b02c28'], [1, '#f08468']], tin: [[0, '#23262e'], [0.4, '#5c626e'], [0.75, '#9aa2ac'], [1, '#e2e6e6']], line: [[0, '#8a8478'], [1, '#fffaf0']], float: [[0, '#5c0a0c'], [0.45, '#c8202a'], [0.8, '#ff6a58'], [1, '#ffd0c0']], floatw: [[0, '#a08a78'], [0.5, '#efe2d0'], [1, '#ffffff']] } });
  const V = (x, y, z) => [x * U, y * U, z * U]; const rod = [[0, 0, -0.3], [0, 0, 0.1], [0.006, -0.005, 0.5], [-0.006, -0.03, 0.9], [0.004, -0.09, 1.28], [0, -0.21, 1.62]].map((p) => V(...p)); const at = (t) => spline(rod, t); const dir = (t) => unit(sub(at(Math.min(1, t + 0.01)), at(Math.max(0, t - 0.01))));
  const thick = (t) => (0.0185 - 0.0125 * t) * U; const knots = [0.36, 0.5, 0.63, 0.75, 0.86];
  K.tube('rod', rod, { r: thick, seg: 26, sides: 6, m: 'oak', s: 0.6, up: [0, -1, 0], bump: (t) => 0.16 * knots.reduce((a, k) => a + Math.exp(-(((t - k) / 0.006) ** 2)), 0), paint: ({ t, a }) => 0.08 * Math.sin(t * 70 + a) + 0.1 * Math.sin(a * 3 + t * 9) - 0.2 * knots.reduce((s, k) => s + Math.exp(-(((t - k - 0.012) / 0.008) ** 2)), 0) });
  // ---- the grip: cork rings worn waisted, a butt cap, a collar
  const cork = []; const n = 6; for (let i = 0; i < n; i++) { const z = -0.17 + i * 0.0585; const r = 0.027 - 0.0035 * Math.sin((i / (n - 1)) * Math.PI); cork.push([r * 0.94, z, 0.42], [r, z + 0.008, 0.62], [r, z + 0.0495, 0.66], [r * 0.94, z + 0.0585, 0.4]); }
  K.lathe('cork', { at: V(0, 0, 0), n: 8, m: 'cork', s: 0.6, crease: 70, prof: cork.map(([a, b, s]) => [a * U, b * U, s]), paint: (a, l) => 0.1 * Math.sin(a * 3 + l[2] * 1.7) + 0.06 * Math.sin(a * 7 + l[2] * 3) });
  K.lathe('butt', { at: V(0, 0, -0.335), n: 9, m: 'brass', s: 0.6, sheen: 0.12, prof: [[0, 0, 0.4], [0.019, 0.004, 0.55], [0.022, 0.016, 0.8], [0.02, 0.05, 0.7], [0.0165, 0.056, 0.5]].map(([a, b, s]) => [a * U, b * U, s]) });
  for (const [i, z] of [-0.18, 0.185].entries()) K.lathe(`collar ${i}`, { at: V(0, 0, z - 0.008), n: 9, m: 'brass', s: 0.64, sheen: 0.12, prof: [[0.016, 0, 0.4], [0.0285, 0.002, 0.7], [0.0285, 0.016, 0.8], [0.016, 0.02, 0.6]].map(([a, b, s]) => [a * U, b * U, s]) });
  // ---- the reel, under the grip: a foot, two tin plates, the line wound between them, a crank
  const c = V(0, -0.078, -0.235); const ax = [1, 0, 0];
  K.box('foot', { at: V(0, -0.022, -0.235), half: [0.008 * U, 0.006 * U, 0.05 * U], r: 0.1, m: 'tin', s: 0.55 }); K.tube('post', [V(0, -0.02, -0.235), V(0, -0.05, -0.235)], { r: 0.009 * U, seg: 1, sides: 5, m: 'tin', s: 0.5 });
  K.lathe('reel', { at: c, axis: ax, n: 16, m: 'tin', s: 0.6, sheen: 0.14, prof: [[0, -0.02, 0.4], [0.03, -0.021, 0.5], [0.043, -0.019, 0.6], [0.043, -0.012, 0.85], [0.032, -0.011, 0.4, 'line'], [0.034, 0, 0.6, 'line'], [0.032, 0.011, 0.4, 'line'], [0.043, 0.012, 0.6], [0.043, 0.019, 0.9], [0.034, 0.021, 0.7], [0.012, 0.022, 0.55], [0.01, 0.03, 0.8], [0, 0.031, 0.9]].map(([a, b, ...o]) => [a * U, b * U, ...o]) });
  { const d = unit([0, -0.6, 0.8]); const e = add(add(c, mul(ax, 0.031 * U)), mul(d, 0.034 * U)); K.tube('crank', [add(c, mul(ax, 0.029 * U)), add(add(c, mul(ax, 0.033 * U)), mul(d, 0.018 * U)), e], { r: 0.0042 * U, seg: 3, sides: 5, m: 'tin', s: 0.7 }); K.ball('knob', { at: add(e, mul(ax, 0.012 * U)), r: [0.009 * U, 0.009 * U, 0.014 * U], axis: ax, seg: 7, rings: 5, m: 'oak', s: 0.65, paint: (q) => 0.15 * q[2] }); }
  // ---- whipping and eyes, the line through them
  const eyes = [0.3, 0.47, 0.64, 0.81, 0.975]; const pts = [add(c, V(0, -0.03, 0.02))];
  for (const [i, t] of eyes.entries()) { const p = at(t); const d = dir(t); const out = unit(cross(d, [1, 0, 0])); const o = out[1] < 0 ? out : mul(out, -1); const r = thick(t); const e = (0.0145 - 0.0016 * i) * U;
    K.tube(`whip ${i}`, [add(p, mul(d, -0.02 * U)), add(p, mul(d, 0.02 * U))], { r: r * 1.22, seg: 2, sides: 6, m: 'thread', s: 0.6, paint: ({ t: q }) => 0.14 * Math.cos(q * 25) }); const mid = add(p, mul(o, r + e * 0.95)); const ring = []; for (let k = 0; k <= 9; k++) { const a = (k / 8) * 6.2832; ring.push(add(mid, add(mul(o, Math.cos(a) * e), mul([1, 0, 0], Math.sin(a) * e)))); } K.tube(`eye ${i}`, ring, { r: 0.0026 * U, seg: 8, sides: 3, m: 'brass', s: 0.66, caps: false }); pts.push(mid); }
  K.tube('line up', pts, { r: 0.0022 * U, seg: 18, sides: 3, m: 'line', s: 0.75, caps: false, up: [1, 0, 0] });
  // ---- the drop: line, float, hook
  const tip = pts[pts.length - 1]; K.joint('line', tip); K.on('line'); const D = (y, z) => add(tip, V(0, y, z));
  K.tube('drop', [tip, D(-0.03, -0.12), D(-0.036, -0.34), D(-0.03, -0.52), D(-0.03, -0.66)], { r: 0.0022 * U, seg: 8, sides: 3, m: 'line', s: 0.75, caps: false });
  K.ball('float', { at: D(-0.031, -0.54), r: [0.027 * U, 0.027 * U, 0.031 * U], seg: 12, rings: 8, m: 'float', paint: (q) => (q[2] > -0.05 ? { m: 'float', s: 0.55 + 0.3 * q[2] + (Math.hypot(q[0] + 0.4, q[1] + 0.6) < 0.35 ? 0.4 : 0) } : { m: 'floatw', s: 0.6 + 0.25 * q[2] }) }); K.tube('peg', [D(-0.031, -0.5), D(-0.031, -0.585)], { r: 0.0045 * U, seg: 1, sides: 5, m: 'oak', s: 0.6 });
  K.tube('hook', [D(-0.03, -0.66), D(-0.03, -0.69), D(-0.044, -0.705), D(-0.055, -0.69), D(-0.052, -0.676)], { r: (t) => 0.0032 * U * (1 - 0.6 * t), seg: 8, sides: 4, m: 'tin', s: 0.75 });
  return K.finish({ aoGain: 0.45 });
}

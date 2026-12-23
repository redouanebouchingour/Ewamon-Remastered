// Varn's name-card: a visiting card she reads her own name from. Cream, soft from twenty years in a pocket: a turned corner, a fold across it,
// a thumb's grey, two lines of hand and a little brass eye printed over them. Upright, facing the front; the origin is the middle of its lower
// edge, where the fingers hold it.
import { RAMPS, add, cross, kit, mul, sub, unit } from './_kit.mjs';

const U = 420; const cm = U / 100; const W = 10.4; const H = 6.6;

export function build() {
  const K = kit({ unit: U, ramps: { ...RAMPS, card: [[0, '#5c3e26'], [0.35, '#977248'], [0.7, '#cdb07c'], [1, '#e8d6aa']], pen: [[0, '#1c2450'], [1, '#6470a0']] } });
  const f = (u, w) => { const x = (u - 0.5) * W; const z = w * H; const fold = 0.16 * Math.exp(-((x + 1.1) ** 2) * 2.2); const c = Math.max(0, x / (W / 2) + z / H - 1.5); const d = Math.max(0, -x / (W / 2) + (H - z) / H - 1.6); return [(x - c * c * 2.4) * cm, (0.022 * x * x * 0.55 - 0.35 - fold - 5.5 * c * c + 4.5 * d * d) * cm, (z - c * c * 2.6) * cm]; };
  const us = Array.from({ length: 19 }, (_, i) => i / 18); const vs = Array.from({ length: 11 }, (_, i) => i / 10);
  const age = (u, w) => { const x = (u - 0.5) * W; const rim = Math.max(0, Math.abs(u - 0.5) * 2 - 0.84) * 2.2 + Math.max(0, Math.abs(w - 0.5) * 2 - 0.8) * 1.8; const thumb = 0.34 * Math.exp(-((x - 2.2) ** 2 + ((w * H - 0.8) * 1.2) ** 2) * 0.7); return 0.86 - rim - thumb - 0.34 * Math.exp(-((x + 1.1) ** 2) * 14) + 0.06 * Math.sin(u * 17 + w * 9) * Math.sin(w * 23); };
  K.sheet('card', { nu: 18, nv: 10, us, vs, thick: 0.07 * cm, m: 'card', f, paint: (u, w, g) => age(u, w) - 0.8 - (g < 0 ? 0.06 : 0) });
  // ---- the hand: a first name, a last name, the office under them. Loops and strokes; no letters
  const list = []; const mark = (x0, z0, x1, z1, w, m, s) => { const P = (x, z) => { const u = x / W + 0.5; const v = z / H; const e = 0.004; const p = f(u, v); const n = unit(cross(sub(f(u + e, v), f(u - e, v)), sub(f(u, v + e), f(u, v - e)))); return { p: add(p, mul(n, 0.035 * cm)), n }; }; const a = P(x0, z0); const b = P(x1, z1); const d = sub(b.p, a.p); const y = unit(cross(a.n, d)); list.push({ p: mul(add(a.p, b.p), 0.5), x: mul(d, 0.54), y: mul(y, w * cm), n: a.n, m, s }); };
  // a run of loops as a fast hand draws them; `tall` / `deep`: which of them rise over the line or drop under it
  const word = (x0, z, n, h, tall, deep, m, w) => { let last = null; const N = 9; for (let i = 0; i <= n * N; i++) { const k = Math.min(n - 1, Math.floor(i / N)); const t = (i / N) * 6.283; const up = tall.includes(k) ? 2.1 : 1; const down = deep.includes(k) ? 1.3 : 0; const c = Math.sin(t - 1.5708); const p = [x0 + h * (0.105 * t - 0.26 * Math.cos(t - 1.5708) + 0.28 * c), z + h * (c > 0 ? 0.5 + 0.5 * c * (2 * up - 1) : 0.5 + 0.5 * c * (1 + 2 * down))]; if (last) mark(last[0], last[1], p[0], p[1], w * (0.75 + 0.5 * Math.max(0, Math.cos(t + 2.4))), m, 0.2 + 0.25 * (0.5 + 0.5 * Math.sin(i * 0.7))); last = p; } };
  word(-3.6, 3.0, 5, 0.85, [0, 2], [], 'pen', 0.07); word(0.2, 3.0, 5, 0.85, [0], [4], 'pen', 0.07); word(-2.2, 1.45, 9, 0.36, [0, 4, 7], [2], 'ink', 0.032);
  for (let i = 0; i < 9; i++) mark(-3.8 + i * 0.86, 2.35 + 0.03 * Math.sin(i), -3.8 + (i + 1) * 0.86, 2.35 + 0.03 * Math.sin(i + 1), 0.022, 'brass', 0.4);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; const b = ((i + 1) / 12) * 6.283; mark(3.0 + Math.cos(a) * 0.48, 5.2 + Math.sin(a) * 0.48, 3.0 + Math.cos(b) * 0.48, 5.2 + Math.sin(b) * 0.48, 0.07, 'brass', 0.45); if (i % 2) mark(3.0 + Math.cos(a) * 0.12, 5.2 + Math.sin(a) * 0.12, 3.0 + Math.cos(a) * 0.26, 5.2 + Math.sin(a) * 0.26, 0.05, 'brass', 0.4); }
  K.strokes('hand', list, { m: 'ink', ao: 0.1 });
  return K.finish({ aoGain: 0.3, lift: 0.05 });
}

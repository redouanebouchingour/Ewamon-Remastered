// The old hedge of the routes: a century uncut. Crooked stems, a dark uneven mass with holes the light comes through, a coat of folded leaves
// and dog roses in small groups. `hedgerow` is six metres of it and repeats end to end (its outline is periodic); `hedgerow_end` is the
// two metres in which it lets go. It must read without its colour: dark hollows, light leaf tips, pale flowers.
import { RAMPS, add, clamp, cone, cross, ell, field, kit, mix, mul, rng, ss, sub, unit, across } from './_kit.mjs';

const U = 20;                                     // units per metre
const L = 5.8;                                    // metres after which the outline repeats
const wave = (x, a) => a.reduce((s, [k, amp, ph]) => s + amp * Math.sin((2 * Math.PI * k * x) / L + ph), 0);
const height = (x) => 2.12 + wave(x, [[1, 0.13, 0.4], [2, 0.11, 2.1], [3, 0.08, 4.0], [5, 0.05, 1.0]]);
const depth = (x) => 0.56 + wave(x, [[1, 0.05, 2.2], [2, 0.06, 0.3], [4, 0.04, 3.0]]);
const foot = (x) => 0.06 + 0.42 * Math.max(0, wave(x, [[2, 0.55, 5.2], [3, 0.6, 0.9], [5, 0.35, 2.4]]) - 0.35);

export const HEDGE_RAMPS = {
  ...RAMPS,
  deep: [[0, '#14280f'], [0.4, '#24461a'], [0.7, '#3c6a26'], [1, '#5e8c38']],
  leaf: [[0, '#1c3c18'], [0.25, '#386824'], [0.5, '#5a9030'], [0.72, '#80ac40'], [0.88, '#a8c858'], [1, '#d2e088']],
  under: [[0, '#1a3616'], [0.35, '#305a22'], [0.65, '#4a7c2e'], [1, '#76a442']],
  olive: [[0, '#2c3a14'], [0.3, '#5a6c20'], [0.6, '#8a942e'], [0.85, '#b4b44a'], [1, '#dcd68a']],
  rust: [[0, '#4a2410'], [0.4, '#8c5020'], [0.75, '#c08838'], [1, '#e6c47c']],
  bark: [[0, '#1c0e0a'], [0.35, '#4a2c1c'], [0.65, '#7c5236'], [0.88, '#aa7e56'], [1, '#d8b48a']],
  rose: [[0, '#a83c62'], [0.35, '#e47a98'], [0.7, '#ffc4cc'], [1, '#fff4f0']],
  pollen: [[0, '#b06410'], [0.6, '#ffc02e'], [1, '#fff0a0']],
};

/**
 * `from`..`to` metres along x. `fade(x)`: 0..1, how much hedge is left. `holes`: [x, z, half width, half height] in metres. `at(x)`: where on the
 * repeating outline x lies.
 */
export function hedge({ from, to, seed, stems, leaves, under, roses, holes, core, fade = () => 1, at = (x) => x }) {
  const K = kit({ unit: U, ramps: HEDGE_RAMPS }); const R = rng(seed); const r = (a, b) => a + (b - a) * R(); const V = (x, y, z) => [x * U, y * U, z * U];
  const H = (x) => height(at(x)) * mix(0.42, 1, fade(x)); const D = (x) => depth(at(x)) * mix(0.45, 1, fade(x)); const F = (x) => foot(at(x)) * mix(0.35, 1, fade(x));
  const pad = 0.6;
  const f = field(V(from - pad, -1.15, -0.1), V(to + pad, 1.15, 2.95), 1.15);
  // ---- the mass: puffs laid along the outline, rows of them, the biggest in the shoulders
  const step = 0.42; const n = Math.round((to - from) / step);
  for (let i = 0; i <= n; i++) {
    const x = from + ((to - from) * i) / n; const edge = i === 0 || i === n; const j = edge ? 0 : 1;           // the ends stay put, so two pieces meet
    const h = H(x); const d = D(x); const lo = F(x);
    f.add(ell([0.42 * U, d * U * 0.92, (h - lo) * 0.42 * U], V(x, 0, (h + lo) / 2)), 3);
    for (const g of [-1, 1]) {
      f.add(ell([r(0.28, 0.4) * U, r(0.3, 0.36) * U, r(0.28, 0.38) * U], V(x + j * r(-0.12, 0.12), g * (d - 0.26 + j * r(-0.06, 0.1)), mix(lo, h, 0.34 + j * r(-0.08, 0.08)))), 2.2);
      f.add(ell([r(0.26, 0.42) * U, r(0.26, 0.36) * U, r(0.26, 0.36) * U], V(x + j * r(-0.14, 0.14), g * (d * 0.72 - 0.12 + j * r(-0.06, 0.08)), mix(lo, h, 0.72 + j * r(-0.08, 0.06)))), 2);
    }
    for (const g of [-1, 1]) f.add(ell([r(0.26, 0.36) * U, r(0.26, 0.34) * U, 0.27 * U], V(x + j * r(-0.1, 0.1), g * (d - 0.3 + j * r(-0.08, 0.06)), lo + 0.2)), 2);
    f.add(ell([r(0.24, 0.38) * U, 0.32 * U, r(0.2, 0.34) * U], V(x + j * r(-0.12, 0.12), j * r(-0.14, 0.14), h - 0.22 + j * r(-0.04, 0.12))), 1.8);
  }
  for (const [x, z, w, h] of holes) for (const g of [-1, 1]) f.sub(cone(V(x, 0, z), V(x + g * 0.05, g * 1.2, z + 0.03), w * U, w * 1.5 * U), 1.6), f.sub(ell([w * U, 1.2 * U, h * U], V(x, 0, z)), 1.2);
  const open = (p) => holes.some(([x, z, w, h]) => Math.hypot((p[0] / U - x) / (w * 1.25), (p[2] / U - z) / (h * 1.2)) < 1);           // nothing grows across a gap
  const lump = (p) => 0.5 * Math.sin(p[0] * 0.55 + p[2] * 0.4) * Math.sin(p[1] * 0.6 + 1.3) * Math.sin(p[2] * 0.7 + p[0] * 0.2);
  K.surface('core', f, { tris: core, error: 0.2, crease: 3.2, colour: 0.4, paint: (p, _n, { cav, ridge }) => ({ m: 'deep', s: 0.66 - 0.9 * cav + 0.12 * ridge + 0.14 * lump(p) }) });

  // ---- the stems: several from one stool, crossing, up into the leaves; the ground shows between them
  for (const [i, x] of stems.entries()) for (let k = 0; k < 2; k++) {
    const y = r(-0.16, 0.16) + (k ? 0.16 : -0.12); const h = H(x) * r(0.68, 0.84); const lx = clamp(x + (k ? 1 : -1) * r(0.1, 0.4), from + 0.1, to - 0.1); const w = r(0.055, 0.085) * (k ? 0.75 : 1) * mix(0.7, 1, fade(x)) * U;
    const a = V(x + (k ? 0.07 : -0.05), y * 0.7, -0.05);
    K.tube(`stem ${i}.${k}`, [a, V(mix(x, lx, 0.15) + r(-0.07, 0.07), y * 1.2, h * 0.28), V(mix(x, lx, 0.6) + r(-0.08, 0.08), y * 0.6, h * 0.6), V(lx, y * 0.3, h)], { r: (t) => w * (1.35 - 1.3 * ss(0, 0.14, t) * 0.35 - 0.75 * t), seg: 4, sides: 4, m: 'bark', s: 0.6, caps: false, paint: ({ t, a: q }) => 0.18 * Math.sin(q * 2 + t * 17 + i) - 0.12 * t });
  }

  // ---- a flat dark coat close to the skin, so no bare mass shows between the light leaves
  const uv = []; const ut = [];
  for (let i = 0; i < under * 30 && uv.length < under * 4; i++) {
    let p = V(r(from - 0.48, to + 0.48), r(-1, 1), r(0.02, 2.7)); if (Math.abs(f.at(...p)) > 4) continue;
    for (let k = 0; k < 5; k++) p = sub(p, mul(f.grad(...p), f.at(...p) * 0.9));
    if (Math.abs(f.at(...p)) > 0.2 || p[2] < 1 || open(p)) continue;
    const nn = f.grad(...p, 2.2); const side = unit(cross(nn, [0, 0, 1])); const up = cross(side, nn); const a = r(0, 6.3); const d = unit(add(add(mul(up, Math.cos(a)), mul(side, Math.sin(a))), mul(nn, 0.16))); const B = unit(cross(d, nn)); const l = r(5, 7.5); const w = l * 0.3; const o = add(p, mul(nn, 0.12)); const t = r(-0.14, 0.14); const b = uv.length;
    for (const [q, k] of [[o, 0.36], [add(add(o, mul(d, l * 0.45)), mul(B, w)), 0.66], [add(o, mul(d, l)), 0.84], [add(add(o, mul(d, l * 0.45)), mul(B, -w)), 0.5]]) uv.push({ p: q, n: nn, m: 'under', s: k + t, ao: 0.9 });
    ut.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  K.mesh('under leaves', uv, ut);

  // ---- the leaves: points on the skin, spread evenly, each a folded blade that lifts off it
  const spots = []; const cell = new Map(); const gap = 2.7; const key = (p) => p.map((c) => Math.floor(c / gap)).join();
  const free = (p, m) => { const c = p.map((q) => Math.floor(q / gap)); for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (const q of cell.get([c[0] + x, c[1] + y, c[2] + z].join()) ?? []) if (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < m) return false; return true; };
  for (let tries = 0; spots.length < leaves && tries < leaves * 60; tries++) {
    let p = V(r(from - 0.48, to + 0.48), r(-1, 1), r(0.02, 2.7)); if (Math.abs(f.at(...p)) > 5) continue;
    for (let i = 0; i < 5; i++) p = sub(p, mul(f.grad(...p), f.at(...p) * 0.9));
    if (Math.abs(f.at(...p)) > 0.2 || p[2] < 1 || p[0] < (from - 0.46) * U || p[0] > (to + 0.46) * U || open(p)) continue;
    const m = mix(1.5, 2.65, 1 - (tries / (leaves * 60)) ** 0.5); if (!free(p, m)) continue;
    spots.push(p); const k = key(p); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(p);
  }
  const v = []; const T = [];
  for (const p of spots) {
    const nn = f.grad(...p, 1.5); const side = unit(cross(nn, [0, 0, 1])); const up = cross(side, nn); const a = r(-1.25, 1.25) + (R() < 0.18 ? Math.PI * r(0.6, 1.4) : 0);
    const flow = add(mul(up, Math.cos(a)), mul(side, Math.sin(a))); const d = unit(add(flow, mul(nn, r(0.45, 1.05)))); const B = unit(cross(d, nn)); const out = cross(B, d);
    const l = r(4.1, 6.3) * mix(0.8, 1, fade(p[0] / U)); const w = l * r(0.26, 0.33); const o = add(p, mul(nn, -0.5)); const hue = R(); const m = hue < 0.16 ? 'olive' : hue < 0.172 ? 'rust' : 'leaf'; const tone = r(-0.15, 0.12) + 0.12 * clamp((p[2] / U - 0.7) / 1.5);
    const bend = (t) => add(add(o, mul(d, l * t)), mul(out, -l * 0.2 * t * t)); const nU = unit(add(nn, mul(out, 0.9)));
    const b = v.length; const q = (pt, n, s) => v.push({ p: pt, n, m, s: s + tone, ao: 0.75 }); const side2 = (g, t, k) => add(add(bend(t), mul(B, g * w * k)), mul(out, 0.38 * w * k));
    q(o, nU, 0.34); q(bend(1), unit(add(nU, mul(d, 0.4))), 0.86);
    for (const g of [1, -1]) { const n = unit(add(nU, mul(B, -0.6 * g))); q(side2(g, 0.3, 0.92), n, g > 0 ? 0.62 : 0.42); q(side2(g, 0.66, 0.8), n, g > 0 ? 0.82 : 0.58); }
    T.push(b, b + 2, b + 3, b, b + 3, b + 1, b, b + 5, b + 4, b, b + 1, b + 5);
  }
  K.mesh('leaves', v, T);

  // ---- dog roses, in twos to fives, more on the light side of the top
  const fv = []; const ft = []; let made = 0;
  for (let g = 0; g < 400 && made < roses; g++) {
    const c = spots[Math.floor(R() * spots.length)]; if (c[2] < 0.75 * U * mix(0.5, 1, fade(c[0] / U)) || Math.abs(c[1]) < 2) continue;
    const near = spots.filter((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < 6.5).filter((_, i) => i % 5 === 0).slice(0, 2 + Math.floor(R() * 3));
    for (const p of near) {
      if (made++ >= roses) break;
      const nn = unit(add(f.grad(...p, 1.5), [0, 0, 0.25])); const X = across([0.3, 0.2, 1], nn); const Y = cross(nn, X); const o = add(p, mul(nn, r(2.4, 3.2))); const s = r(1.35, 1.9); const turn = r(0, 6); const tone = r(-0.12, 0.06);
      for (let i = 0; i < 5; i++) {
        const dir = (a) => add(mul(X, Math.cos(a)), mul(Y, Math.sin(a))); const a = turn + (i * Math.PI * 2) / 5; const b = fv.length; const q = (pt, k) => fv.push({ p: pt, n: add(nn, mul(dir(a), -0.25)), m: 'rose', s: k + tone, ao: 0.4 });
        q(add(o, mul(dir(a), 0.1 * s)), 0.42); q(add(add(o, mul(dir(a - 0.66), s * 0.86)), mul(nn, 0.34 * s)), 0.88); q(add(add(o, mul(dir(a), s * 1.06)), mul(nn, 0.2 * s)), 0.8); q(add(add(o, mul(dir(a + 0.66), s * 0.86)), mul(nn, 0.34 * s)), 0.98);
        ft.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      const b = fv.length; for (let i = 0; i < 3; i++) { const a = turn + i * 2.094; fv.push({ p: add(add(o, mul(add(mul(X, Math.cos(a)), mul(Y, Math.sin(a))), 0.42 * s)), mul(nn, 0.12 * s)), n: nn, m: 'pollen', s: 0.5 + 0.2 * i, ao: 0.2 }); }
      fv.push({ p: add(o, mul(nn, 0.36 * s)), n: nn, m: 'pollen', s: 0.95, ao: 0 }); ft.push(b, b + 1, b + 3, b + 1, b + 2, b + 3, b + 2, b, b + 3);
    }
  }
  K.mesh('roses', fv, ft, { whole: true });
  return K.finish({ aoGain: 0.75, lift: 0.22, cull: 0.02 });
}

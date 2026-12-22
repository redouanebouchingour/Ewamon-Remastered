// Lumyth Tenjin: the dawn form. Lumyth's body and pose (sculpt/lumyth.mjs `make`) in pearl, lilac and rose, with gold in
// it: thin gold seams through the hair, the rope and the cape's spiral, a gold hem and lapels, pearl wings edged in gold with gold
// moons, calm gold eyes. The crown of stars has become one whole ring of light with ticks round it and a lens, and the rope of
// hair coils round a small sun held between two gold leaves.
import { DEG, add, ell, field, mix, mul, sub } from '../src/sculpt.mjs';
import { DISC, HALO_TILT, J, LUMYTH, make } from './lumyth.mjs';

const GOLD = { m: 'gold', s: 0.8, w: 0.36 };
const TENJIN = {
  ...LUMYTH,
  ramps: {
    skin: [[0, '#7a4a88'], [0.3, '#c08cc0'], [0.6, '#f0c8dc'], [0.82, '#ffe6ec'], [1, '#fffaf6']],
    pale: [[0, '#b07cb0'], [0.35, '#eac4dc'], [0.7, '#ffeef0'], [1, '#fffcf8']],
    ink: [[0, '#24123c'], [1, '#4a2c66']],
    eye: [[0, '#6e3a14'], [0.16, '#b8782c'], [0.35, '#eab04c'], [0.55, '#fbd478'], [0.78, '#ffefb8'], [1, '#ffffff']],
    gold: [[0, '#5e3a10'], [0.3, '#a8762a'], [0.6, '#deaa4c'], [0.85, '#fbdc80'], [1, '#fff6cc']],
    star: [[0, '#f8e2a8'], [1, '#ffffff']],
    moon: [[0, '#b9883c'], [0.6, '#f4cd70'], [1, '#fff0b8']],
  },
  sky: [
    [0, [[0, '#341848'], [0.3, '#6f3f8c'], [0.6, '#a868ba'], [0.85, '#d094d6'], [1, '#e8b8e6']]],
    [1 / 3, [[0, '#553270'], [0.3, '#aa74b8'], [0.6, '#e2aed8'], [0.85, '#f8d4ea'], [1, '#fff2f6']]],
    [2 / 3, [[0, '#662a68'], [0.3, '#cc6498'], [0.6, '#ff9cba'], [0.85, '#ffc4c8'], [1, '#ffe6de']]],
    [1, [[0, '#7a4c88'], [0.3, '#d2a0c4'], [0.6, '#fcdcdc'], [0.85, '#fff2e8'], [1, '#fffcf4']]],
  ],
  hair: [[0, 0, 0.5], [0.12, 0.1, 0.72], [0.27, 0.62, 0.8], [0.4, 0.68, 0.92], [0.5, 0.96, 0.9], [0.62, 0.34, 0.76], [0.78, 0, 0.46], [0.9, 0.16, 0.62]],
  rope: [{ h: 0.04, s: 0.56 }, { h: 0.14, s: 0.7 }, { h: 0.36, s: 0.82 }, { h: 0.96, s: 0.94 }, GOLD, { h: 0.66, s: 0.9 }, { h: 0.98, s: 0.96 }, { h: 0.64, s: 0.82 }, GOLD, { h: 0.12, s: 0.7 }, { h: 0.36, s: 0.86 }, { h: 0.04, s: 0.6 }, { h: 0.6, s: 0.84 }, { h: 0.2, s: 0.66 }],
  curl: [{ h: 0.06, s: 0.6 }, { h: 0.62, s: 0.86 }, { h: 0.96, s: 0.9 }, { h: 0.1, s: 0.62 }, { h: 0.36, s: 0.82 }, { h: 0, s: 0.5 }, { h: 0.6, s: 0.8 }],
  locks: [{ h: 0.2, s: 0.74 }, { h: 0.6, s: 0.8 }, { h: 0.06, s: 0.56 }],
  rim: [{ m: 'pale', s: 1 }, { h: 0.66, s: 0.92 }, { h: 0.36, s: 0.88 }],
  loose: [{ h: 0.1, s: 0.62 }, { h: 0.96, s: 0.86 }, { h: 0.1, s: 0.58 }, { h: 0.2, s: 0.66 }],
  cape: [[0, 0, 0.5], [0.1, 0.06, 0.68], [0.2, 0.36, 0.82], [0.3, 0.64, 0.84], [0.38, 0.68, 0.96], [0.46, 0.96, 0.88], [0.58, 0.1, 0.66], [0.66, 0.36, 0.82], [0.74, 0.6, 0.8], [0.84, 0.1, 0.64], [0.93, 0, 0.48]],
  capeCore: { h: 0.98, s: 1 },
  lining: { h: 0.02, s: 0.36 },
  ribbon: { h: 0.44, s: 1, tip: 0.86 },
  wing: { rim: { h: 0.9, s: 0.9 }, tip: { h: 0.92, s: 0.86 }, mid: { h: 0.96, s: 0.95 }, root: { h: 0.72, s: 0.98 }, sheen: { h: 0.62, s: 1 }, edge: true },
  trim: true,
  seam: { hair: [[0.1, 0.35, 1.55], [0.62, 0.5, 1.6]], cape: [[0.55, 1.1, 9], [1.62, 1.6, 9]] },
  halo, coil,
};

export function build() { return make(TENJIN); }

/** One whole ring over the head, spikes in and out of it all round, and a round lens. */
function halo({ S }) {
  const c = J.halo; const t = HALO_TILT[0] * DEG; const r = 4.75;
  const P = (a, q = r, h = 0) => { const y = -Math.cos(a) * q; return add(c, [Math.sin(a) * q, y * Math.cos(t) - h * Math.sin(t), y * Math.sin(t) + h * Math.cos(t)]); };
  const skin = () => [['halo', 1]];
  S.sweep('halo ring', { pts: Array.from({ length: 25 }, (_, i) => P((i / 24) * Math.PI * 2)), seg: 44, sides: 6, caps: false, up: [0, 0, 1], width: () => 0.27, thick: 0.3, ao: 0.25, occludes: false, paint: ({ top, side }) => ({ m: 'gold', s: 0.66 + 0.22 * top + 0.08 * side, glow: 0.1 }), skin });
  for (let i = 0; i < 14; i++) {
    const a = ((i + 0.5) / 14) * Math.PI * 2; const long = i % 2 ? 1 : 0.7;
    S.sweep(`halo tick ${i}`, { pts: [P(a, r - 0.95 * long), P(a, r), P(a, r + 1.35 * long)], seg: 4, sides: 4, caps: false, up: [0, 0, 1], width: (q) => 0.03 + 0.34 * Math.sin(Math.PI * q) ** 1.4, thick: (q) => 0.03 + 0.34 * Math.sin(Math.PI * q) ** 1.4, ao: 0.2, occludes: false, paint: ({ t: q }) => ({ m: 'gold', s: 0.62 + 0.3 * Math.abs(q - 0.5) * 2 }), skin });
  }
  const at = P(Math.PI); const f = field(sub(at, [1.3, 1.3, 1.3]), add(at, [1.3, 1.3, 1.3]), 0.12);
  f.add(ell([0.92, 0.5, 0.92], at)); f.sub(ell([0.66, 0.9, 0.66], add(at, [0, 0.95, 0])), 0.06); f.sub(ell([0.66, 0.9, 0.66], add(at, [0, -0.95, 0])), 0.06); f.add(ell([0.52, 0.42, 0.52], at), 0.02);
  S.surface('halo lens', f, { tris: 220, ao: 0.2, occludes: false, skin, paint: (p) => { const q = Math.hypot(p[0] - at[0], p[2] - at[2]); return { m: 'gold', s: q < 0.55 ? 1 - 0.2 * q : 0.6, glow: q < 0.55 ? 0.45 : 0 }; } });
}

/** The small sun in the coil. */
function coil({ S, K }) {
  const at = DISC.at; const skin = () => [['disc', 1]];
  const f = field(sub(at, [1.7, 1.7, 1.7]), add(at, [1.7, 1.7, 1.7]), 0.14);
  f.add(ell([1.3, 1.1, 1.3], at));
  f.warp(sub(at, [1.7, 1.7, 1.7]), add(at, [1.7, 1.7, 1.7]), (x, y, z) => 0.02 * Math.cos(Math.atan2(z - at[2], x - at[0]) * 8));
  S.surface('sun', f, { tris: 420, ao: 0.2, skin, paint: (p) => { const q = Math.hypot(p[0] - at[0] + 0.3, p[2] - at[2] - 0.35); return { m: 'gold', s: 1 - 0.34 * q, glow: 0.35 * Math.max(0, 1 - q) }; } });
  for (const [i, a] of [[0, 128], [1, -52]]) for (const s of [-1, 0, 1]) {
    const q = (deg, r) => add(at, [Math.cos(deg * DEG) * r, 0, Math.sin(deg * DEG) * r]);
    S.sweep(`leaf ${i}${s}`, { pts: [q(a + s * 4, 1.62), q(a + s * 17, 1.95), q(a + s * 30, 2.35 - 0.12 * Math.abs(s))], seg: 6, sides: 4, round: 0.6, caps: false, up: [0, -1, 0], width: (t) => 0.03 + 0.23 * Math.sin(Math.PI * mix(0.2, 1, t)), thick: 0.16, ao: 0.2, paint: ({ side }) => ({ m: 'gold', s: 0.86 - 0.2 * Math.abs(side) }), skin });
  }
  // the light it draws out of its chest
  const c = J.orb;
  K.sheet('orb', {
    nu: 20, nv: 20, back: false, out: [0, -1, 0], tris: 180, error: 0.01, ao: 0, whole: true, occludes: false, skin: () => [['orb', 1]],
    at: (u, v) => { const a = u * 2 - 1; const b = v * 2 - 1; const x = a * Math.sqrt(1 - (b * b) / 2); const z = b * Math.sqrt(1 - (a * a) / 2); return add(c, mul([x, -0.08 - 0.45 * Math.sqrt(Math.max(0, 1 - x * x - z * z)), z], 0.78)); }, thick: () => 0,
    paint: ({ p }) => { const q = Math.hypot(p[0] - c[0], p[2] - c[2]) / 0.78; return { m: 'gold', s: 1 - 0.45 * q, glow: 0.5 }; },
  });
}

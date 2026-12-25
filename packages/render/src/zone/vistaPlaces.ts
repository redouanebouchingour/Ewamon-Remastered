/**
 * What stands on each zone's horizon (`vista.ts`). A place is always outside the zone, on the side where the road or a flight brings you anyway: Ewa
 * Utopia gets the volcano, the ice range, the outer isles; a route gets the sign of the town it leads to, so the way shows where it goes.
 * x grows east, z grows south, metres from the zone's middle.
 */
import { createPrng } from './prng.js';
import { mixRgb, rgb, scaleRgb } from './vistaShapes.js';
import type { FarGeometry, RGB, Skin } from './vistaShapes.js';

export type FarPlace =
  | { readonly kind: 'volcano' | 'peak' | 'butte' | 'mushroom' | 'greatTree' | 'lighthouse' | 'coil' | 'spires' | 'keep' | 'basilica' | 'ribs' | 'storm' | 'shrine'; readonly x: number; readonly z: number; readonly h: number; readonly w?: number }
  | { readonly kind: 'isle' | 'crystal'; readonly x: number; readonly z: number; readonly h: number; readonly w?: number; /** its foot over the ground (m) */ readonly up?: number };

/** The land round a zone, by the compass: `at` degrees from north over east, its colours low and high, and how high it rises. */
export interface FarLand { readonly at: number; readonly low: string; readonly high: string; readonly rise: number; /** flat tops (0 ridges … 1 tables) */ readonly table?: number; /** open sea: flat, and it carries the sky */ readonly sea?: boolean; /** what grows there */ readonly wood?: 'fir' | 'leaf' | 'cap' | 'dead' | 'none' }

export interface VistaDef { readonly land: readonly FarLand[]; readonly places: readonly FarPlace[]; /** how much of the haze the clear air takes away, on the ground (0..1) */ readonly clear: number; /** its water shows the horizon as it is seen from here; `r`: how far off that stands (m) */ readonly mirror?: { readonly x: number; readonly z: number; readonly r: number } }

const grove: Pick<FarLand, 'low' | 'high'> = { low: '#4a6b33', high: '#5d7a52' };

export const VISTAS: Readonly<Record<string, VistaDef>> = Object.freeze({
  ewa_utopia: {
    clear: 0.5, mirror: { x: 0, z: 90, r: 560 },
    land: [
      { at: 0, low: '#8c96a6', high: '#dfe6ee', rise: 70, wood: 'fir' }, { at: 38, low: '#4d4038', high: '#6b3a2c', rise: 60, wood: 'dead' },
      { at: 70, low: '#3f342d', high: '#5c4a40', rise: 46, wood: 'dead' }, { at: 105, low: '#4b4450', high: '#5b5266', rise: 40, wood: 'none' },
      { at: 135, low: '#3d3348', high: '#7a5f93', rise: 62, wood: 'none' }, { at: 180, low: '#80664a', high: '#a98860', rise: 48, table: 0.7, wood: 'none' },
      { at: 225, low: '#94694a', high: '#b38660', rise: 66, table: 1, wood: 'none' }, { at: 270, low: '#4a5546', high: '#5f5670', rise: 46, wood: 'cap' },
      { at: 312, low: '#8fa3b8', high: '#f2f6fa', rise: 150, wood: 'fir' },
    ],
    places: [
      { kind: 'volcano', x: 500, z: -470, h: 210, w: 210 }, { kind: 'peak', x: -470, z: -520, h: 250, w: 190 }, { kind: 'peak', x: -620, z: -380, h: 190, w: 170 }, { kind: 'peak', x: -300, z: -640, h: 170, w: 160 },
      { kind: 'isle', x: -150, z: -520, h: 60, w: 46, up: 105 }, { kind: 'isle', x: 40, z: -610, h: 90, w: 74, up: 135 }, { kind: 'isle', x: 170, z: -500, h: 40, w: 30, up: 92 }, { kind: 'isle', x: -40, z: -455, h: 26, w: 20, up: 78 }, { kind: 'isle', x: 250, z: -600, h: 52, w: 40, up: 158 },
      { kind: 'crystal', x: 560, z: 330, h: 190, w: 62 }, { kind: 'crystal', x: 470, z: 430, h: 110, w: 40 }, { kind: 'crystal', x: 620, z: 210, h: 96, w: 34 },
      { kind: 'butte', x: -560, z: 300, h: 120, w: 84 }, { kind: 'butte', x: -480, z: 440, h: 92, w: 60 }, { kind: 'butte', x: -660, z: 180, h: 80, w: 52 },
      { kind: 'mushroom', x: -540, z: -60, h: 150, w: 96 }, { kind: 'mushroom', x: -600, z: 40, h: 104, w: 66 }, { kind: 'mushroom', x: -500, z: 30, h: 70, w: 44 },
      { kind: 'storm', x: 330, z: -700, h: 210, w: 150 },
    ],
  },
  // the eight roads: east stands where you are going, west where you came from
  mire_route: {
    clear: 0.12, land: [{ at: 0, ...grove, rise: 46, wood: 'leaf' }, { at: 90, low: '#5a5a3c', high: '#6b5444', rise: 40, wood: 'leaf' }, { at: 180, ...grove, rise: 34, wood: 'leaf' }, { at: 270, ...grove, rise: 38, wood: 'leaf' }],
    places: [{ kind: 'volcano', x: 430, z: -90, h: 175, w: 190 }, { kind: 'greatTree', x: -330, z: 40, h: 130, w: 120 }],
  },
  ash_route: {
    clear: 0.12, land: [{ at: 0, low: '#5c4a40', high: '#7a5c4c', rise: 70, wood: 'dead' }, { at: 52, low: '#3c5a6a', high: '#3c5a6a', rise: 0, sea: true }, { at: 78, low: '#3c5a6a', high: '#3c5a6a', rise: 0, sea: true }, { at: 115, low: '#8c8468', high: '#7a7a62', rise: 26, wood: 'none' }, { at: 180, low: '#6a5a4a', high: '#7a5c4c', rise: 40, wood: 'dead' }, { at: 270, low: '#4d4038', high: '#5f4538', rise: 60, wood: 'dead' }],
    places: [{ kind: 'lighthouse', x: 350, z: -60, h: 120, w: 34 }, { kind: 'volcano', x: -400, z: -70, h: 190, w: 200 }],
  },
  tide_route: {
    clear: 0.12, land: [{ at: 0, low: '#3c5a6a', high: '#3c5a6a', rise: 0, sea: true }, { at: 58, low: '#3c5a6a', high: '#3c5a6a', rise: 0, sea: true }, { at: 100, low: '#6a7066', high: '#5c666a', rise: 44, wood: 'fir' }, { at: 180, low: '#7a8260', high: '#6b7a5a', rise: 46, wood: 'fir' }, { at: 262, low: '#b8a478', high: '#8a8a64', rise: 22, wood: 'none' }, { at: 300, low: '#3c5a6a', high: '#3c5a6a', rise: 0, sea: true }],
    places: [{ kind: 'coil', x: 380, z: -60, h: 165, w: 50 }, { kind: 'lighthouse', x: -330, z: -80, h: 120, w: 34 }],
  },
  galvan_route: {
    clear: 0.14, land: [{ at: 0, low: '#4f5c50', high: '#6a747c', rise: 80, wood: 'fir' }, { at: 90, low: '#a58560', high: '#b39a74', rise: 44, table: 0.8, wood: 'none' }, { at: 180, low: '#56604e', high: '#6a747c', rise: 40, wood: 'fir' }, { at: 270, low: '#4f5c50', high: '#5e6870', rise: 56, wood: 'fir' }],
    places: [{ kind: 'ribs', x: 340, z: -50, h: 105, w: 110 }, { kind: 'coil', x: -380, z: -40, h: 170, w: 52 }],
  },
  deepcut_route: {
    clear: 0.14, land: [{ at: 0, low: '#947252', high: '#b08a64', rise: 60, table: 0.9, wood: 'none' }, { at: 90, low: '#5a5a4a', high: '#5a566a', rise: 50, wood: 'dead' }, { at: 180, low: '#947252', high: '#b08a64', rise: 74, table: 1, wood: 'none' }, { at: 270, low: '#a58560', high: '#b89a74', rise: 40, table: 0.6, wood: 'none' }],
    places: [{ kind: 'spires', x: 370, z: -40, h: 135, w: 95 }, { kind: 'ribs', x: -350, z: -40, h: 100, w: 105 }, { kind: 'isle', x: 90, z: -430, h: 74, w: 58, up: 120 }, { kind: 'isle', x: -60, z: -520, h: 46, w: 36, up: 150 }],
  },
  hollow_route: {
    clear: 0.16, land: [{ at: 0, low: '#46503e', high: '#565066', rise: 56, wood: 'dead' }, { at: 90, low: '#5a5a54', high: '#6e6c6a', rise: 46, wood: 'fir' }, { at: 180, low: '#46503e', high: '#565066', rise: 40, wood: 'dead' }, { at: 270, low: '#46503e', high: '#4e4a5e', rise: 48, wood: 'dead' }],
    places: [{ kind: 'keep', x: 340, z: -30, h: 118, w: 82 }, { kind: 'spires', x: -370, z: 30, h: 130, w: 90 }],
  },
  siege_route: {
    clear: 0.14, land: [{ at: 0, low: '#66664e', high: '#7c7a70', rise: 70, wood: 'fir' }, { at: 75, low: '#8c98a6', high: '#e6edf4', rise: 130, wood: 'fir' }, { at: 120, low: '#8c98a6', high: '#e6edf4', rise: 90, wood: 'fir' }, { at: 180, low: '#66664e', high: '#7c7a70', rise: 40, wood: 'fir' }, { at: 270, low: '#66664e', high: '#74726c', rise: 44, wood: 'fir' }],
    places: [{ kind: 'shrine', x: 450, z: -110, h: 330, w: 210 }, { kind: 'keep', x: -340, z: 0, h: 118, w: 82 }],
  },
  ascent_route: {
    clear: 0.16, land: [{ at: 0, low: '#9aa8b8', high: '#f2f6fa', rise: 150, wood: 'fir' }, { at: 90, low: '#8a9a78', high: '#a8ac90', rise: 34, wood: 'leaf' }, { at: 180, low: '#9aa8b8', high: '#eef3f8', rise: 90, wood: 'fir' }, { at: 270, low: '#9aa8b8', high: '#f2f6fa', rise: 120, wood: 'fir' }],
    places: [{ kind: 'basilica', x: 400, z: -40, h: 190, w: 130 }, { kind: 'shrine', x: -440, z: -120, h: 320, w: 210 }, { kind: 'peak', x: 120, z: -480, h: 240, w: 190 }],
  },
});

const jitter = (r: () => number, k: number): number => 1 + (r() * 2 - 1) * k;

/** Rows from the foot to the top of a mountain: how wide at each share of its height. */
const slope = (x: number, y: number, z: number, h: number, w: number, prof: readonly (readonly [number, number])[]): [number, number, number, number][] => prof.map(([t, q]) => [x, y + h * t, z, w * q]);

export function buildPlace(g: FarGeometry, p: FarPlace, ground: number, seed: number): void {
  const rng = createPrng(seed); const r = (): number => rng.next(); const w = p.w ?? p.h * 0.6; const { x, z, h } = p; const y = ground - 4;
  const rough = (n: number, k: number): ((a: number, b: number) => number) => { const t = Array.from({ length: n * 32 }, () => jitter(r, k)); return (a, b) => t[(a * 32 + b) % t.length]!; };
  switch (p.kind) {
    case 'peak': {
      const rock = rgb('#66788c'); const shade = rgb('#4c5b70'); const snow = rgb('#f4f8fc');
      const f = rough(6, 0.2); const line = rough(6, 0.25);
      g.rings(slope(x, y, z, h, w, [[0, 1], [0.22, 0.74], [0.45, 0.47], [0.68, 0.26], [0.87, 0.1], [1, 0]]), 11, (a, k) => ({ color: a * line(a, k) > 1.9 ? snow : mixRgb(shade, rock, r()) }), f);
      for (let i = 0; i < 3; i++) { const an = r() * 6.28; const q = w * 0.7; g.rings(slope(x + Math.sin(an) * q, y, z + Math.cos(an) * q, h * (0.4 + r() * 0.25), w * 0.52, [[0, 1], [0.4, 0.55], [0.75, 0.22], [1, 0]]), 8, (a) => ({ color: a > 1 ? snow : rock }), rough(4, 0.22)); }
      break;
    }
    case 'volcano': {
      const rock = rgb('#3a2f2c'); const ash = rgb('#5a463e'); const hot = rgb('#ff7a2a'); const crust = rgb('#c2401c');
      const f = rough(6, 0.1); const rows = slope(x, y, z, h, w, [[0, 1], [0.25, 0.68], [0.5, 0.43], [0.75, 0.25], [1, 0.155]]);
      g.rings(rows, 14, () => ({ color: mixRgb(rock, ash, r() * 0.8) }), f);
      // lava runs down three of its ridges, narrower the lower it comes
      for (const [k, end] of [[7, 1], [9, 2], [4, 3]] as const) {
        const an = (k / 14) * Math.PI * 2; const sx = Math.sin(an); const cz = Math.cos(an);
        const side = (a: number, s: number): readonly [number, number, number] => { const [, yy, , q] = rows[a]!; const d = q * f(a, k) + 2.5; const half = s * w * (a === end ? 0.004 : 0.012 + 0.006 * a); return [x + sx * d + cz * half, yy + 1, z + cz * d - sx * half]; };
        for (let a = end; a < 4; a++) { const lo = { color: a === end ? crust : hot, glow: 0.9 }; const hi = { color: hot, glow: 1.1 }; g.quad(side(a, -1), side(a, 1), side(a + 1, 1), side(a + 1, -1), lo, lo, hi, hi); }
      }
      const top = y + h; g.rings([[x, top, z, w * 0.155], [x, top - h * 0.07, z, w * 0.1], [x, top - h * 0.08, z, 0]], 14, () => ({ color: hot, glow: 1.2 }));
      // its plume: a column that boils up, then leans over and spreads with the wind; dark at the foot and lit from under
      for (let i = 0; i < 20; i++) {
        const t = i / 19; const s = w * (0.075 + 0.2 * t) * jitter(r, 0.3); const loose = w * (0.02 + 0.16 * t);
        const lean = t * t * w * 1.15;
        ball(g, x + lean + (r() - 0.5) * loose * 2, top + h * (0.02 + 0.66 * Math.pow(t, 0.72)) + (r() - 0.5) * loose, z + t * w * 0.3 + (r() - 0.5) * loose * 2, s, r, { color: mixRgb(rgb('#4a403e'), rgb('#a39a98'), Math.min(1, t * 0.9 + r() * 0.2)), glow: t < 0.12 ? 0.3 : 0 });
      }
      break;
    }
    case 'butte': {
      const bands = ['#7d5647', '#966a50', '#a98264', '#8a6250', '#b89a78'].map(rgb); const f = rough(6, 0.14);
      g.rings([...slope(x, y, z, h, w, [[0, 1.25], [0.22, 0.86], [0.3, 0.72], [0.62, 0.66], [0.64, 0.61], [0.97, 0.57], [1, 0.52]]), [x, y + h, z, 0]], 12, (a) => ({ color: bands[a % bands.length]! }), f);
      break;
    }
    case 'mushroom': {
      const stem = rgb('#b9b2a2'); const cap = rgb('#4b3f63'); const spot = rgb('#c79cf0'); const gill = rgb('#9fe6da'); const lean = (r() - 0.5) * w * 0.3;
      g.rings([[x, y, z, w * 0.17], [x + lean * 0.4, y + h * 0.4, z, w * 0.1], [x + lean, y + h * 0.8, z, w * 0.12]], 8, () => ({ color: stem }));
      g.rings([[x + lean, y + h * 0.76, z, w * 0.1], [x + lean, y + h * 0.72, z, w * 0.52]], 14, () => ({ color: gill, glow: 0.8 }));
      g.rings([[x + lean, y + h * 0.72, z, w * 0.52], [x + lean, y + h * 0.82, z, w * 0.48], [x + lean, y + h * 0.93, z, w * 0.3], [x + lean, y + h, z, 0]], 14, (a, k) => ((a * 5 + k * 3) % 7 === 0 ? { color: spot, glow: 0.5 } : { color: cap }), rough(4, 0.05));
      break;
    }
    case 'crystal': {
      const a = rgb('#8f74c9'); const b = rgb('#cfe0f2');
      for (let i = 0; i < 6; i++) { const q = i === 0 ? 0 : w * (0.35 + r() * 0.5); const an = r() * 6.28; const hh = i === 0 ? h : h * (0.25 + r() * 0.4); const ww = (i === 0 ? w * 0.24 : w * 0.13) * jitter(r, 0.2); const tx = Math.sin(an) * hh * 0.18 * (i ? 1 : 0.2); const tz = Math.cos(an) * hh * 0.18 * (i ? 1 : 0.2); const cx = x + Math.sin(an) * q; const cz = z + Math.cos(an) * q; const up = y + (p.up ?? 0);
        g.rings([[cx, up, cz, ww * 0.8], [cx + tx * 0.5, up + hh * 0.5, cz + tz * 0.5, ww], [cx + tx, up + hh, cz + tz, 0]], 6, (rr, k) => ({ color: mixRgb(a, b, ((k * 7 + i) % 5) / 6 + rr * 0.12), glow: rr === 0 ? 0.08 : 0.26 })); }
      break;
    }
    case 'isle': {
      const rock = rgb('#8d95a2'); const dark = rgb('#6d7688'); const grass = rgb('#7fa86a'); const snow = rgb('#eef4f8'); const fall = rgb('#e8f6ff'); const top = ground + (p.up ?? 90);
      const f = rough(6, 0.2);
      // a slab torn out of the ground: a broken rim, and roots of rock of every length under it (one cone looks like a spinning top)
      g.rings([[x, top - h * 0.5, z, 0], [x, top - h * 0.42, z, w * 0.5], [x + w * 0.05, top - h * 0.24, z, w * 0.86], [x, top, z, w]], 13, (a, k) => ({ color: mixRgb(dark, rock, a / 3 + (k % 3) * 0.12) }), f);
      for (let i = 0; i < 6; i++) { const an = i * 2.4 + r(); const q = w * (i === 0 ? 0.08 : 0.3 + 0.3 * r()); const deep = h * (i === 0 ? 0.95 : 0.5 + 0.32 * r()); const kx = x + Math.sin(an) * q; const kz = z + Math.cos(an) * q; const kw = w * (i === 0 ? 0.36 : 0.2 + 0.12 * r());
        g.rings([[kx + (r() - 0.5) * w * 0.12, top - deep, kz, 0], [kx, top - deep * 0.7, kz, kw * 0.5], [kx, top - h * 0.24, kz, kw]], 7, (a, k) => ({ color: mixRgb(dark, rock, a / 3 + (k % 2) * 0.14) }), rough(3, 0.2)); }
      g.rings([[x, top, z, w], [x, top + h * 0.07, z, w * 0.82], [x - w * 0.12, top + h * 0.24, z, w * 0.3], [x - w * 0.14, top + h * 0.32, z, 0]], 11, (a, k) => ({ color: a > 1 ? snow : (k * 5) % 4 === 0 ? snow : grass }), (a, k) => (a === 0 ? f(3, k) : f(a, k)));
      for (let i = 0; i < 5; i++) { const an = r() * 6.28; const q = w * (0.25 + r() * 0.45); fir(g, x + Math.sin(an) * q, top + h * 0.05, z + Math.cos(an) * q, w * 0.26 * jitter(r, 0.3), rgb('#3f5f4a')); }
      // water falls off its rim and is mist before it is anywhere
      const an = 0.4 + r() * 0.8; const rx = x + Math.sin(an) * w * 0.97; const rz = z + Math.cos(an) * w * 0.97; const s = w * 0.045; const px = Math.cos(an) * s; const pz = -Math.sin(an) * s;
      g.quad([rx - px * 1.7, top - h * 1.25, rz - pz * 1.7], [rx + px * 1.7, top - h * 1.25, rz + pz * 1.7], [rx + px, top, rz + pz], [rx - px, top, rz - pz], { color: scaleRgb(fall, 0.7), glow: 0.1 }, { color: scaleRgb(fall, 0.7), glow: 0.1 }, { color: fall, glow: 0.16 }, { color: fall, glow: 0.16 });
      break;
    }
    case 'storm': {
      const lowC = rgb('#59627a'); const highC = rgb('#d3dbe6');
      for (let i = 0; i < 22; i++) { const t = i / 21; const an = r() * 6.28; const q = w * (t < 0.55 ? 0.28 : 0.75) * Math.sqrt(r()); ball(g, x + Math.sin(an) * q, ground + 120 + h * t * 0.85, z + Math.cos(an) * q, w * (0.26 + 0.14 * t), r, { color: mixRgb(lowC, highC, t * t * (3 - 2 * t)), glow: t < 0.6 ? -1 : -0.4 }); }
      break;
    }
    case 'greatTree': {
      const bark = rgb('#4a3a2b'); const leaf = rgb('#4f7a3a'); const lit = rgb('#7fa552');
      g.rings([[x, y, z, w * 0.16], [x, y + h * 0.12, z, w * 0.085], [x + w * 0.02, y + h * 0.6, z, w * 0.06]], 8, () => ({ color: bark }));
      for (let i = 0; i < 9; i++) { const an = i * 2.4; const q = w * 0.3 * Math.sqrt(i / 9); ball(g, x + Math.sin(an) * q, y + h * (0.62 + 0.24 * (1 - q / (w * 0.3)) + r() * 0.06), z + Math.cos(an) * q, w * 0.2 * jitter(r, 0.15), r, { color: mixRgb(leaf, lit, r()) }); }
      break;
    }
    case 'lighthouse': {
      const wall = rgb('#e6e0d2'); const band = rgb('#b5442e'); const rock = rgb('#6b6f6c');
      g.rings([[x, y, z, w * 1.5], [x, y + h * 0.16, z, w * 0.95], [x, y + h * 0.18, z, 0]], 9, () => ({ color: rock }), rough(3, 0.2));
      const n = 6; g.rings(Array.from({ length: n + 1 }, (_, i) => [x, y + h * (0.16 + 0.66 * (i / n)), z, w * (0.36 - 0.12 * (i / n))] as const), 10, (a) => ({ color: a % 2 === 0 ? wall : band }));
      g.rings([[x, y + h * 0.82, z, w * 0.3], [x, y + h * 0.84, z, w * 0.3], [x, y + h * 0.84, z, w * 0.18], [x, y + h * 0.92, z, w * 0.18]], 10, (a) => (a > 1 ? { color: rgb('#ffdf9a'), glow: 1.6 } : { color: wall }));
      g.rings([[x, y + h * 0.92, z, w * 0.24], [x, y + h, z, 0]], 10, () => ({ color: band }));
      break;
    }
    case 'coil': {
      const metal = rgb('#4b5563'); const brass = rgb('#b98a45'); const glass = rgb('#8fd8ff');
      g.rings([[x, y, z, w * 0.62], [x, y + h * 0.18, z, w * 0.34], [x, y + h * 0.78, z, w * 0.14]], 8, () => ({ color: metal }));
      for (let i = 0; i < 6; i++) { const t = 0.24 + i * 0.09; g.rings([[x, y + h * t, z, w * 0.36], [x, y + h * (t + 0.018), z, w * 0.42], [x, y + h * (t + 0.036), z, w * 0.36]], 12, () => ({ color: brass, glow: 0.1 })); }
      ball(g, x, y + h * 0.88, z, w * 0.26, r, { color: glass, glow: 1.2 });
      for (const s of [-1, 1]) g.rings([[x + s * w * 1.1, y, z, w * 0.16], [x + s * w * 1.1, y + h * 0.55, z, w * 0.05], [x + s * w * 1.1, y + h * 0.62, z, 0]], 6, () => ({ color: metal }));
      break;
    }
    case 'spires': {
      const wall = rgb('#4e4a5a'); const roof = rgb('#2f2b3a'); const pane = rgb('#ffb45e');
      for (let i = 0; i < 7; i++) { const an = i * 2.4; const q = i === 0 ? 0 : w * (0.3 + r() * 0.5); const hh = i === 0 ? h : h * (0.35 + r() * 0.35); const ww = w * (i === 0 ? 0.13 : 0.09); const cx = x + Math.sin(an) * q; const cz = z + Math.cos(an) * q * 0.5;
        g.rings([[cx, y, cz, ww], [cx, y + hh * 0.5, cz, ww], [cx, y + hh * 0.54, cz, ww * 0.98], [cx, y + hh * 0.62, cz, ww]], 6, (a) => (a === 1 || a === 2 ? { color: pane, glow: 0.9 } : { color: wall })); g.rings([[cx, y + hh * 0.62, cz, ww * 1.35], [cx, y + hh, cz, 0]], 6, () => ({ color: roof })); }
      break;
    }
    case 'keep': {
      // the Great Gate as it stands in Forgewall: two towers, a gatehouse with the anvil on its roof, and the wall that runs off to both sides. It faces the road.
      const wall = rgb('#827f7b'); const pale = rgb('#96928c'); const dark = rgb('#3d3b3e'); const fire = rgb('#ff8a3c');
      const block = (dx: number, z0: number, z1: number, y0: number, y1: number, c: RGB, glow = 0): void => {
        const a = x - w * dx; const b = x + w * dx; const n = z + w * z0; const f = z + w * z1; const u = y + h * y0; const t = y + h * y1; const k = { color: c, glow };
        g.quad([a, u, f], [b, u, f], [b, t, f], [a, t, f], k); g.quad([b, u, n], [a, u, n], [a, t, n], [b, t, n], k); g.quad([b, u, f], [b, u, n], [b, t, n], [b, t, f], k);
        g.quad([a, u, n], [a, u, f], [a, t, f], [a, t, n], k); g.quad([a, t, f], [b, t, f], [b, t, n], [a, t, n], k);
      };
      const teeth = (dx: number, z0: number, z1: number, n: number, y0: number, up: number, c: RGB): void => { const q = (z1 - z0) / (n * 2 - 1); for (let i = 0; i < n; i++) block(dx, z0 + q * i * 2, z0 + q * (i * 2 + 1), y0, y0 + up, c); };
      for (const s of [-1, 1]) {
        const m = s * 0.44; block(0.15, m - 0.15, m + 0.15, 0, 0.78, wall); block(0.19, m - 0.19, m + 0.19, 0.78, 0.9, pale); teeth(0.19, m - 0.19, m + 0.19, 4, 0.9, 0.07, pale);
        for (const v of [0.36, 0.56]) block(0.155, m - 0.022, m + 0.022, v, v + 0.09, fire, 1);
        const e0 = s > 0 ? 0.59 : -1.5; const e1 = s > 0 ? 1.5 : -0.59; block(0.07, e0, e1, 0, 0.33, wall); teeth(0.075, e0, e1, 11, 0.33, 0.045, pale);
        block(0.12, s * 1.5 - 0.12, s * 1.5 + 0.12, 0, 0.46, wall); teeth(0.13, s * 1.5 - 0.13, s * 1.5 + 0.13, 3, 0.46, 0.05, pale);
      }
      block(0.03, -0.3, 0.3, 0, 0.36, dark); block(0.11, -0.3, 0.3, 0.34, 0.6, wall); teeth(0.12, -0.27, 0.27, 5, 0.6, 0.045, pale);
      block(0.05, -0.05, 0.05, 0.6, 0.68, dark); block(0.07, -0.13, 0.13, 0.68, 0.74, dark);
      break;
    }
    case 'basilica': {
      const wall = rgb('#e8e0cc'); const gold = rgb('#d8a840'); const pane = rgb('#ffd98a');
      g.rings([[x, y, z, w * 0.62], [x, y + h * 0.34, z, w * 0.62], [x, y + h * 0.36, z, w * 0.34], [x, y + h * 0.5, z, w * 0.34]], 8, (a) => ({ color: wall, glow: a === 1 ? 0.05 : 0 }));
      g.rings([[x, y + h * 0.5, z, w * 0.36], [x, y + h * 0.62, z, w * 0.34], [x, y + h * 0.72, z, w * 0.24], [x, y + h * 0.79, z, w * 0.06], [x, y + h, z, 0]], 12, () => ({ color: gold, glow: 0.12 }));
      for (let i = 0; i < 4; i++) { const an = i * Math.PI / 2 + Math.PI / 4; const cx = x + Math.sin(an) * w * 0.72; const cz = z + Math.cos(an) * w * 0.72; g.rings([[cx, y, cz, w * 0.1], [cx, y + h * 0.52, cz, w * 0.09], [cx, y + h * 0.56, cz, w * 0.1], [cx, y + h * 0.6, cz, w * 0.09]], 6, (a) => (a === 2 ? { color: pane, glow: 1 } : { color: wall })); g.rings([[cx, y + h * 0.6, cz, w * 0.11], [cx, y + h * 0.78, cz, 0]], 6, () => ({ color: gold })); }
      break;
    }
    case 'ribs': {
      const bone = rgb('#e6dcc4'); const sand = rgb('#b98d5c');
      g.rings(slope(x, y, z, h * 0.3, w * 1.6, [[0, 1], [0.6, 0.7], [1, 0]]), 12, () => ({ color: sand }), rough(3, 0.1));
      for (let i = 0; i < 7; i++) { const cz = z; const cx = x + (i - 3) * w * 0.34; const hh = h * (1 - Math.abs(i - 3) * 0.13); for (const s of [-1, 1]) { const pts = Array.from({ length: 6 }, (_, k) => { const t = k / 5; return [cx, y + h * 0.1 + hh * 0.9 * Math.sin(t * 1.75), cz + s * w * (0.72 - 0.6 * t * t), w * 0.055 * (1.1 - t * 0.8)] as const; }); g.rings(pts, 5, () => ({ color: bone })); } }
      break;
    }
    case 'shrine': {
      const stone = rgb('#dfe6ee'); const roof = rgb('#3d5b86'); const gold = rgb('#e2b64e');
      buildPlace(g, { kind: 'peak', x, z, h: h * 0.72, w }, ground, seed + 1);
      const b = y + h * 0.66; for (let i = 0; i < 4; i++) { const s = 1 - i * 0.2; const t = b + i * h * 0.075; g.rings([[x, t, z, w * 0.1 * s], [x, t + h * 0.045, z, w * 0.1 * s]], 8, () => ({ color: stone, glow: 0.12 })); g.rings([[x, t + h * 0.045, z, w * 0.17 * s], [x, t + h * 0.075, z, w * 0.08 * s]], 8, () => ({ color: roof })); }
      g.rings([[x, b + h * 0.3, z, w * 0.03], [x, b + h * 0.42, z, 0]], 6, () => ({ color: gold, glow: 0.8 }));
      break;
    }
  }
}

/** A heap of cloud, smoke or leaves: a rough ball of fifty triangles. */
function ball(g: FarGeometry, x: number, y: number, z: number, s: number, r: () => number, skin: Skin): void {
  const t = Array.from({ length: 40 }, () => jitter(r, 0.16));
  g.round = [x, y - s * 0.15, z];
  g.rings([[x, y - s * 0.8, z, 0], [x, y - s * 0.45, z, s * 0.75], [x, y + s * 0.1, z, s], [x, y + s * 0.62, z, s * 0.66], [x, y + s * 0.92, z, 0]], 7, () => skin, (a, k) => t[(a * 7 + k) % 40]!);
  g.round = null;
}

/** A fir as the horizon sees it. */
export function fir(g: FarGeometry, x: number, y: number, z: number, h: number, c: RGB): void {
  g.rings([[x, y + h * 0.12, z, h * 0.26], [x, y + h, z, 0]], 5, (a) => ({ color: a === 0 ? scaleRgb(c, 0.75) : c }), undefined, x);
}
/** A round crown on a stem that nobody sees. */
export function leafTree(g: FarGeometry, x: number, y: number, z: number, h: number, c: RGB): void {
  g.rings([[x, y + h * 0.28, z, h * 0.12], [x, y + h * 0.55, z, h * 0.38], [x, y + h, z, 0]], 5, (a) => ({ color: a === 0 ? scaleRgb(c, 0.6) : c }), undefined, z);
}
/** A mushroom of the Lanternwood. */
export function capTree(g: FarGeometry, x: number, y: number, z: number, h: number, c: RGB): void {
  g.rings([[x, y, z, h * 0.07], [x, y + h * 0.72, z, h * 0.06]], 3, () => ({ color: rgb('#a79f92') }));
  g.rings([[x, y + h * 0.7, z, h * 0.42], [x, y + h * 0.82, z, h * 0.36], [x, y + h, z, 0]], 6, () => ({ color: c }));
}
export const FAR_GROVE = grove;

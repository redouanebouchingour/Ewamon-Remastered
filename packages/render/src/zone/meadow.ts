/**
 * The meadow map (render IMPLEMENTATION-NOTES "The ground comes alive"): what grows where in a zone, baked once with the
 * zone from the data the terrain is drawn from (the layer fields, the heightfield, the water mask, the plan). The GPU
 * carpet (`worldfx/meadow.ts`) reads it in its vertex stage, so the blades round the player cost no CPU a frame.
 *
 * One fixed-size square of `MEADOW_RES`² texels over the field and `MEADOW_PAD_M` of its skirt (the textures are shared by
 * every zone and only refilled). Two layers:
 * - `ground` (4 half floats): the terrain height (m), the cover (metres to the nearest thing grass keeps off, less than 0 =
 *   bare), the blade height (m), the flower density 0..1;
 * - `tint` (sRGB bytes): the blade colour, and how white its tip is with frost.
 * Pure (no GPU object), resumable like the rest of the build.
 */
import { DataUtils } from 'three/webgpu';
import type { Biome, HeightfieldData, RegionLook } from '../contracts.js';
import type { Steps } from '../steps.js';
import { distToPolyline, footprintDistance, inPocket, inSetPiece, type SplatContext, type ZoneLayoutPlan } from './layout.js';
import { valueNoise } from './prng.js';

export const MEADOW_RES = 640;
export const MEADOW_PAD_M = 24;

/** How a biome's ground grows. Colours are sRGB. */
export interface MeadowStyle {
  /** Two blade colours the ground drifts between (lush and dry, or two heathers). */
  readonly tips: readonly [string, string];
  /** Blade height (m) before the drift noise. */
  readonly height: number;
  /** Blade width, as a share of the lawn's (wire grass and sedge are thin). */
  readonly width: number;
  /** Share of the open ground that grows (1 = a closed carpet, less = patches). */
  readonly cover: number;
  /** Patch size (1 / m) of a broken cover. */
  readonly patch: number;
  /** 0..1 frost on the tips. */
  readonly frost: number;
  /** 0..1 flowers in the drifts (0 = none). */
  readonly flowers: number;
  /** Flower head colours, one per drift. */
  readonly petals: readonly [string, string, string, string];
  /** Emissive colour of the tips after dark (null = none). */
  readonly glow: string | null;
}

const MEADOW_PETALS = ['#f7f3ea', '#ffd75a', '#f08fb0', '#b79af0'] as const;
const HEATH_PETALS = ['#c9a3dd', '#e9dff0', '#a98ad0', '#d9c9a0'] as const;

export const MEADOW_STYLES: Readonly<Record<Biome, MeadowStyle>> = {
  grove: { tips: ['#557d35', '#71903f'], height: 0.25, width: 1, cover: 1, patch: 0.05, frost: 0, flowers: 0.75, petals: MEADOW_PETALS, glow: null },
  capital: { tips: ['#54793a', '#66863f'], height: 0.23, width: 1.1, cover: 1, patch: 0.05, frost: 0, flowers: 0.6, petals: ['#fff8ec', '#ffd75a', '#f3a0b4', '#8fb4f0'], glow: null },
  // dune grass: islands of pale marram on open sand
  salt: { tips: ['#a39c6c', '#8a9464'], height: 0.36, width: 0.62, cover: 0.45, patch: 0.085, frost: 0, flowers: 0.12, petals: ['#f3e6f0', '#e8b7d0', '#fff6dc', '#c7b0e0'], glow: null },
  // moor: dark sedge with heather
  storm: { tips: ['#5c7048', '#7c7c50'], height: 0.24, width: 0.8, cover: 0.86, patch: 0.06, frost: 0, flowers: 0.4, petals: HEATH_PETALS, glow: null },
  vesper: { tips: ['#566c44', '#6f7a58'], height: 0.22, width: 0.95, cover: 0.84, patch: 0.06, frost: 0, flowers: 0.3, petals: ['#cfd6ea', '#a9b6e6', '#e8e6f4', '#b99ad6'], glow: null },
  // wire grass on ash: thin, scorched
  cinder: { tips: ['#63543f', '#7a5c3a'], height: 0.19, width: 0.55, cover: 0.3, patch: 0.1, frost: 0, flowers: 0.1, petals: ['#ff9d4a', '#ff7436', '#ffc36a', '#e8583a'], glow: null },
  marrow: { tips: ['#bb9f66', '#a08a55'], height: 0.24, width: 0.65, cover: 0.38, patch: 0.09, frost: 0, flowers: 0.16, petals: ['#ffd98a', '#ff9f6b', '#fff0cc', '#e8785a'], glow: null },
  forge: { tips: ['#5e6340', '#726c46'], height: 0.18, width: 0.8, cover: 0.55, patch: 0.075, frost: 0, flowers: 0.14, petals: ['#ffe08a', '#f4efe2', '#e07a4a', '#ffd05a'], glow: null },
  // tussocks through the snow
  sky: { tips: ['#6f8570', '#87957f'], height: 0.23, width: 0.75, cover: 0.42, patch: 0.095, frost: 0.85, flowers: 0.1, petals: ['#dfe9ff', '#a9c4ff', '#ffffff', '#c8b8f4'], glow: null },
  // star sedge and void grass: few, and lit from inside at night
  shrine: { tips: ['#3f7180', '#5a86a0'], height: 0.2, width: 0.6, cover: 0.42, patch: 0.1, frost: 0, flowers: 0.14, petals: ['#9fe8ff', '#c9f4ff', '#8fb8ff', '#d8c8ff'], glow: '#3fd0e8' },
  rift: { tips: ['#6a4f8e', '#8a5aa0'], height: 0.22, width: 0.65, cover: 0.42, patch: 0.1, frost: 0, flowers: 0.12, petals: ['#e08cff', '#b48cff', '#ff8ce0', '#d8c8ff'], glow: '#a050f0' },
};

/** Zones and region looks that grow their own way over their biome's style. */
const PALETTE_STYLES: Readonly<Record<string, Partial<MeadowStyle>>> = {
  grove_mire: { tips: ['#507733', '#6f8a3b'], height: 0.28 },
  // the spire stands on pale cloud stone: gold sedge, not void grass
  shrine_spire: { tips: ['#c4b070', '#d8c890'], glow: '#ffd890', petals: ['#fff4d8', '#ffe08a', '#fff', '#ffd0a0'] },
};
const LOOK_STYLES: Readonly<Record<RegionLook, Partial<MeadowStyle>>> = {
  fungal: { tips: ['#4f6a5c', '#6a6488'], glow: '#38c8b0', petals: ['#8ff4e0', '#c08cff', '#b8ffe8', '#e0a8ff'], flowers: 0.35 },
  crystal: { tips: ['#5a7f9c', '#8a78b8'], glow: '#7ab0ff' },
  cloud: {},
};

export function meadowStyleOf(biome: Biome, palette: string, look: RegionLook | undefined = undefined): MeadowStyle {
  const base = MEADOW_STYLES[biome] ?? MEADOW_STYLES.grove;
  return { ...base, ...(PALETTE_STYLES[palette] ?? {}), ...(look !== undefined ? LOOK_STYLES[look] : {}) };
}

/** The baked map of one zone. */
export interface MeadowMap {
  /** half floats, 4 a texel: height, cover, blade height, flower density */
  readonly ground: Uint16Array;
  /** sRGB bytes, 4 a texel: blade colour, frost */
  readonly tint: Uint8Array;
  /** world edge of the square (m), centred on the origin */
  readonly size: number;
  readonly styleAt: (x: number, z: number) => MeadowStyle;
  /** any ground that grows at all */
  readonly grows: boolean;
}

export interface MeadowInput {
  readonly h: HeightfieldData;
  readonly plan: ZoneLayoutPlan;
  readonly splat: SplatContext;
  /** The terrain mesh's layer fields at the heightfield's samples (plaza, path, detail; res² each). */
  readonly fields: { readonly plaza: Float32Array; readonly path: Float32Array; readonly detail: Float32Array };
  /** The skirt's height past the field. */
  readonly skirtY: (x: number, z: number) => number;
  readonly styleAt: (x: number, z: number) => MeadowStyle;
  /** Set-pieces that cover their ground (true = nothing grows on their footprint). */
  readonly solidSetPiece: boolean;
  /** Hand-placed and roadside flower patches: centre and radius (m). */
  readonly patches: readonly { readonly x: number; readonly z: number; readonly r: number }[];
  readonly salt: number;
}

/** The cover is stored no deeper than this (m); the shader eases a blade in over the first half metre. */
const COVER_MAX = 1.5;
/** Slope over which grass gives way to rock (rise per metre). */
const SLOPE_FULL = 0.62; const SLOPE_NONE = 0.95;

const _rgb = [0, 0, 0];
function hexBytes(hex: string, out: number[]): void {
  const s = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  const v = Number.parseInt(s.slice(1), 16);
  out[0] = (v >> 16) & 255; out[1] = (v >> 8) & 255; out[2] = v & 255;
}

/** `valueNoise` (-1..1) as 0..1; half of it lies between 0.37 and 0.6. */
const noise01 = (x: number, z: number, salt: number): number => valueNoise(x, z, salt) * 0.5 + 0.5;

/** A deck runs 1.2 m past its last points: how much of that a point near either end lies under. */
function endReach(pts: readonly (readonly [number, number])[], x: number, z: number): number {
  const a = pts[0]!; const b = pts[pts.length - 1]!;
  return Math.min(Math.hypot(x - a[0], z - a[1]), Math.hypot(x - b[0], z - b[1])) < 3 ? 1.3 : 0;
}

/** The bake as resumable steps: a yield every 4 rows. */
export function* meadowSteps(i: MeadowInput): Steps<MeadowMap> {
  const { h, plan, splat, fields } = i;
  const n = MEADOW_RES;
  const size = h.size + 2 * MEADOW_PAD_M;
  const texel = size / n;
  const half = h.size / 2;
  const ground = new Uint16Array(n * n * 4);
  const tint = new Uint8Array(n * n * 4);
  const half16 = DataUtils.toHalfFloat;
  const res = h.res;
  // the skirt's hills change slowly: every 4th texel, bilinear between
  const S = 4; const sn = Math.ceil(n / S) + 1;
  const sy = new Float32Array(sn * sn);
  for (let r = 0; r < sn; r++) {
    const z = -size / 2 + (r * S + 0.5) * texel;
    for (let c = 0; c < sn; c++) {
      const x = -size / 2 + (c * S + 0.5) * texel;
      if (Math.max(Math.abs(x), Math.abs(z)) > half - S * texel - 1) sy[r * sn + c] = i.skirtY(x, z);
    }
    if ((r & 15) === 15) yield 'meadow:skirt';
  }
  const styles = new Map<MeadowStyle, { a: number[]; b: number[] }>();
  const colorsOf = (s: MeadowStyle): { a: number[]; b: number[] } => {
    let c = styles.get(s);
    if (c === undefined) { c = { a: [0, 0, 0], b: [0, 0, 0] }; hexBytes(s.tips[0], c.a); hexBytes(s.tips[1], c.b); styles.set(s, c); }
    return c;
  };
  const buildings = splat.buildings;
  // decks: a sculpted bridge's strip run onto both banks, a pond's pier (builder.ts bridgeSteps, waterDressingSteps)
  const decks = plan.bridges.filter((b) => b.points.length > 1);
  const piers = plan.water.flatMap((w) => (w.boardwalk === null ? [] : [w.boardwalk]));
  let grows = false;
  for (let r = 0; r < n; r++) {
    const z = -size / 2 + (r + 0.5) * texel;
    // the buildings, water bodies and patches that can matter in this row
    const blds = buildings.filter((b) => Math.abs(b.z - z) < Math.hypot(b.w, b.d) / 2 + 3);
    const discs = i.patches.filter((p) => Math.abs(p.z - z) < p.r);
    for (let c = 0; c < n; c++) {
      const x = -size / 2 + (c + 0.5) * texel;
      const o = (r * n + c) * 4;
      const style = i.styleAt(x, z);
      const out = Math.max(Math.abs(x), Math.abs(z)) - half;
      let y: number; let cover = COVER_MAX; let slope = 0;
      if (out < 0) {
        const fx = (x - h.originX) / h.step; const fz = (z - h.originZ) / h.step;
        const c0 = Math.min(res - 2, Math.max(0, Math.floor(fx))); const r0 = Math.min(res - 2, Math.max(0, Math.floor(fz)));
        const u = fx - c0; const v = fz - r0;
        const k = r0 * res + c0;
        const w00 = (1 - u) * (1 - v); const w10 = u * (1 - v); const w01 = (1 - u) * v; const w11 = u * v;
        const H = h.heights;
        const a = H[k]!; const b = H[k + 1]!; const d = H[k + res]!; const e = H[k + res + 1]!;
        y = a * w00 + b * w10 + d * w01 + e * w11;
        slope = Math.hypot((b + e - a - d) / (2 * h.step), (d + e - a - b) / (2 * h.step));
        const P = fields.plaza; const Q = fields.path; const D = fields.detail;
        const plaza = P[k]! * w00 + P[k + 1]! * w10 + P[k + res]! * w01 + P[k + res + 1]! * w11;
        const path = Q[k]! * w00 + Q[k + 1]! * w10 + Q[k + res]! * w01 + Q[k + res + 1]! * w11;
        const detail = D[k]! * w00 + D[k + 1]! * w10 + D[k + res]! * w01 + D[k + res + 1]! * w11;
        // the path's rim keeps a ragged fringe of blades, the plaza's curb none; worn earth thins the grass
        cover = Math.min(cover, 0.28 - path, -plaza - 0.5, 0.42 - detail * 0.8);
        // wet samples (and the bank within a step of them) stay bare
        const W = h.water;
        const wet = W[k]! * w00 + W[k + 1]! * w10 + W[k + res]! * w01 + W[k + res + 1]! * w11;
        if (wet > 0) cover = Math.min(cover, 0.15 - wet);
        for (const bl of blds) { const fd = footprintDistance(bl, x, z); if (fd < 2) cover = Math.min(cover, fd - 0.3); }
        for (const b of decks) { const d = distToPolyline(b.points, x, z) - b.width / 2; if (d < 1.8) cover = Math.min(cover, d - 0.35 - (d < 1.5 ? endReach(b.points, x, z) : 0)); }
        for (const w of piers) if (x > w.x0 - 1 && x < w.x1 + 2 && z > w.z0 - 0.8 && z < w.z1 + 0.8) cover = -1;
        if (splat.pockets.length > 0 && inPocket(splat.pockets, x, z, 0.3)) cover = -1;
        if (i.solidSetPiece && inSetPiece(plan, x, z, -0.4)) cover = -1;
      } else {
        const gx = (c + 0) / S; const gz = r / S;
        const c0 = Math.min(sn - 2, Math.floor(gx)); const r0 = Math.min(sn - 2, Math.floor(gz));
        const u = gx - c0; const v = gz - r0; const k = r0 * sn + c0;
        const a = sy[k]!; const b = sy[k + 1]!; const d = sy[k + sn]!; const e = sy[k + sn + 1]!;
        y = (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + e * u) * v;
        slope = Math.hypot((b + e - a - d) / (2 * S * texel), (d + e - a - b) / (2 * S * texel));
      }
      if (slope > SLOPE_FULL) cover = Math.min(cover, ((SLOPE_NONE - slope) / (SLOPE_NONE - SLOPE_FULL)) * 0.6);
      const bare = cover < -0.4;   // nothing near enough to blend with: no noise needed
      const drift = bare ? 0.5 : noise01(x * 0.045, z * 0.045, i.salt + 3) * 0.6 + noise01(x * 0.16, z * 0.16, i.salt + 5) * 0.4;
      if (style.cover < 1 && cover > 0) {
        const p = noise01(x * style.patch, z * style.patch, i.salt + 11) * 0.62 + noise01(x * style.patch * 3.1, z * style.patch * 3.1, i.salt + 12) * 0.38;
        // the threshold that leaves `cover` of this noise above it (its quantiles, measured)
        const t = 0.48 + (0.5 - style.cover) * 0.47;
        cover = Math.min(cover, (p - t) * 7);
      }
      if (cover > 0) grows = true;
      let flower = 0;
      if (cover > 0.1) {
        if (style.flowers > 0) {
          const f = noise01(x * 0.075, z * 0.075, i.salt + 21) * 0.65 + noise01(x * 0.23, z * 0.23, i.salt + 22) * 0.35;
          flower = Math.min(1, Math.max(0, (f - (0.7 - style.flowers * 0.26)) * 6)) * Math.min(1, 0.35 + style.flowers);
        }
        for (const p of discs) {
          const d = Math.hypot(p.x - x, p.z - z) / p.r;
          if (d < 1) flower = Math.max(flower, Math.min(1, (1 - d) * 2.2));
        }
      }
      ground[o] = half16(y);
      ground[o + 1] = half16(Math.max(-1, Math.min(COVER_MAX, cover)));
      ground[o + 2] = half16(style.height * (0.62 + 0.76 * drift));
      ground[o + 3] = half16(flower);
      const col = colorsOf(style);
      const m = bare ? 0.5 : Math.min(1, Math.max(0, (noise01(x * 0.06, z * 0.06, i.salt + 31) * 0.7 + noise01(x * 0.4, z * 0.4, i.salt + 32) * 0.3 - 0.28) * 2));
      _rgb[0] = col.a[0]! + (col.b[0]! - col.a[0]!) * m; _rgb[1] = col.a[1]! + (col.b[1]! - col.a[1]!) * m; _rgb[2] = col.a[2]! + (col.b[2]! - col.a[2]!) * m;
      tint[o] = _rgb[0]; tint[o + 1] = _rgb[1]; tint[o + 2] = _rgb[2]; tint[o + 3] = Math.round(style.frost * 255);
    }
    if ((r & 3) === 3) yield 'meadow:rows';
  }
  return { ground, tint, size, styleAt: i.styleAt, grows };
}

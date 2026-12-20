/**
 * Regions inside one zone (Ewa Utopia, `.design/ewa-utopia.md`): a `wild` zone holds many kinds of land, so the
 * things a zone used to decide once (biome, weather, encounter table, level tier, water kind) are decided per region.
 * Zones without regions behave as before: `regionAt` answers null and callers fall back to the zone.
 *
 * Borders are organic and deterministic: a point is domain-warped by two octaves of value noise (seeded by the zone)
 * and belongs to the region of the nearest site. Sites may repeat a region (several sites shape one region). Pure,
 * shared by the server (spawn tables, battle weather, lava) and the client (weather look, region name toast, dex).
 */
import type { WeatherKind } from '@ewa/core';
import type { Biome, ZoneId } from './types';

/** How a region's spawns are levelled (`utopiaLevel`): by the viewer's badges, or fixed (overlevel roamers). */
export type RegionTier = 'low' | 'mid' | 'high' | 'top';

/** What a region's open water is: a lake or river (surfable), lava (never walkable), or none to speak of. */
export type RegionWater = 'pond' | 'lava' | 'sea' | 'bog';

/**
 * A region's own look in render (2026-12-20), drawn over its biome: the biome still decides the scatter solids, the
 * spawns, the battle stage and every rule; the look only changes what is drawn there and the air (render
 * `REGION_LOOKS`). `fungal`: giant glowing mushrooms and spore fog; `crystal`: glowing crystal spires; `cloud`: a cloud
 * sea in the chasms.
 */
export type RegionLook = 'fungal' | 'crystal' | 'cloud';

export interface RegionDef {
  readonly id: string;
  readonly name: string;
  /** drives the ground generators, scatter, roofs and lights like a zone's biome */
  readonly biome: Biome;
  /** render palette id (10-render.md descriptors), as `ZoneDef.palette` */
  readonly palette: string;
  readonly tier: RegionTier;
  /** relative weights of the region's weather (server `weatherAt` per region) */
  readonly weather: Readonly<Partial<Record<WeatherKind, number>>>;
  readonly water: RegionWater;
  /** the region's own look over its biome (render only; absent = the biome's look) */
  readonly look?: RegionLook;
  /** sites (x, z) in zone metres; the region owns the points nearest to one of them after the warp */
  readonly sites: readonly (readonly [number, number])[];
}

export interface RegionMap {
  readonly zone: ZoneId;
  /** warp amplitude (m) and wavelength (m) of the borders */
  readonly warpM: number;
  readonly warpWaveM: number;
  readonly seed: number;
  /** half the zone's field side (m): the region raster covers it plus `RASTER_REACH` */
  readonly half: number;
  readonly regions: readonly RegionDef[];
}

/** The region raster reaches this far past the field (the skirt's scatter reads it too). */
export const RASTER_REACH = 64;

/** Ewa Utopia's eleven regions (the brief's map: x east, z south, the gate on the south edge). */
export const UTOPIA_REGIONS: readonly RegionDef[] = [
  { id: 'commons', name: 'Verdant Commons', biome: 'grove', palette: 'grove_mire', tier: 'low', weather: { none: 50, sun: 25, rain: 25 }, water: 'pond',
    sites: [[0, 280], [-70, 230], [80, 225], [0, 190]] },
  { id: 'mirrorlake', name: 'Mirrorlake', biome: 'salt', palette: 'salt_tide', tier: 'low', weather: { none: 45, rain: 40, sun: 15 }, water: 'pond',
    sites: [[0, 70], [-80, 40], [80, 40], [0, 0]] },
  { id: 'lanternwood', name: 'Lanternwood', biome: 'vesper', palette: 'vesper_hollow', tier: 'mid', weather: { none: 55, rain: 45 }, water: 'bog', look: 'fungal',
    sites: [[-280, -20], [-250, 70], [-200, 0]] },
  { id: 'mesa', name: 'Sunscar Mesa', biome: 'marrow', palette: 'marrow_deepcut', tier: 'mid', weather: { none: 45, sun: 25, sand: 30 }, water: 'pond',
    sites: [[-280, 280], [-200, 310], [-260, 200]] },
  { id: 'prism', name: 'Prism Canyon', biome: 'shrine', palette: 'shrine_spire', tier: 'mid', weather: { none: 75, sun: 25 }, water: 'pond', look: 'crystal',
    sites: [[280, 280], [210, 310], [270, 200]] },
  { id: 'ashen', name: 'Ashen Flats', biome: 'forge', palette: 'forge_siege', tier: 'mid', weather: { none: 45, sun: 35, sand: 20 }, water: 'lava',
    sites: [[280, 40], [250, -60], [200, 60]] },
  { id: 'caldera', name: 'Emberfall Caldera', biome: 'cinder', palette: 'cinder_ash', tier: 'high', weather: { none: 35, sun: 50, sand: 15 }, water: 'lava',
    sites: [[280, -280], [210, -300], [290, -190]] },
  { id: 'thunderhead', name: 'Thunderhead Plateau', biome: 'storm', palette: 'storm_galvan', tier: 'high', weather: { rain: 70, none: 20, hail: 10 }, water: 'pond',
    sites: [[0, -140], [-80, -110], [80, -110]] },
  { id: 'glacier', name: 'Frosthorn Glacier', biome: 'sky', palette: 'sky_ascent', tier: 'high', weather: { none: 35, hail: 55, sun: 10 }, water: 'pond',
    sites: [[-280, -280], [-210, -300], [-290, -190]] },
  { id: 'skywell', name: 'Skywell Isles', biome: 'sky', palette: 'sky_skyrend', tier: 'high', weather: { none: 60, sun: 40 }, water: 'pond', look: 'cloud',
    sites: [[-90, -250], [0, -240], [90, -250]] },
  { id: 'grove', name: 'Starlit Grove', biome: 'shrine', palette: 'shrine_eclipse', tier: 'top', weather: { none: 100 }, water: 'pond',
    sites: [[0, -335]] },
];

export const REGION_MAPS: Readonly<Partial<Record<ZoneId, RegionMap>>> = {
  ewa_utopia: { zone: 'ewa_utopia', warpM: 26, warpWaveM: 90, seed: 0x5e7a_0717, half: 384, regions: UTOPIA_REGIONS },
};

/** The region map of a zone, or null (a zone without regions). */
export function regionMapOf(zone: ZoneId): RegionMap | null {
  return REGION_MAPS[zone] ?? null;
}

function hash2(ix: number, iz: number, seed: number): number {
  let h = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x); const iz = Math.floor(z);
  const fx = x - ix; const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx); const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed); const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed); const d = hash2(ix + 1, iz + 1, seed);
  return (a + (b - a) * ux) * (1 - uz) + (c + (d - c) * ux) * uz;   // 0..1
}

/** The warped point a region lookup uses (exported for the debug map). */
export function warpPoint(m: RegionMap, x: number, z: number): [number, number] {
  const w = m.warpWaveM;
  const n = (sx: number, sz: number, s: number): number =>
    (valueNoise(sx / w, sz / w, s) - 0.5) + 0.5 * (valueNoise((sx * 2.1) / w, (sz * 2.1) / w, s + 7) - 0.5);
  return [x + 2 * m.warpM * n(x, z, m.seed), z + 2 * m.warpM * n(x + 1000, z - 1000, m.seed + 13)];
}

/** The region of `zone` at (x, z), or null when the zone has none. */
export function regionAt(zone: ZoneId, x: number, z: number): RegionDef | null {
  const m = regionMapOf(zone);
  if (m === null) return null;
  return regionIn(m, x, z);
}

/** `regionAt` on a known map: the 1 m raster inside the field (+ `RASTER_REACH`), the exact lookup outside it. */
export function regionIn(m: RegionMap, x: number, z: number): RegionDef {
  return m.regions[regionIndexIn(m, x, z)]!;
}

const RASTERS = new WeakMap<RegionMap, Uint8Array>();

/**
 * The map rasterised at 1 m (sample (col, row) is the point (−half − reach + col, −half − reach + row), each answered
 * exactly), built once per process (~0.7 M samples). Every caller (content's solids, the server, the client, render)
 * reads the same raster, so they always agree, borders included.
 */
function raster(m: RegionMap): Uint8Array {
  let r = RASTERS.get(m);
  if (r !== undefined) return r;
  const n = 2 * (m.half + RASTER_REACH) + 1;
  const o = -m.half - RASTER_REACH;
  r = new Uint8Array(n * n);
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) r[row * n + col] = exactIndex(m, o + col, o + row);
  RASTERS.set(m, r);
  return r;
}

function exactIndex(m: RegionMap, x: number, z: number): number {
  const [wx, wz] = warpPoint(m, x, z);
  let best = 0;
  let bestD = Infinity;
  m.regions.forEach((r, i) => {
    for (const [sx, sz] of r.sites) {
      const d = (wx - sx) * (wx - sx) + (wz - sz) * (wz - sz);
      if (d < bestD) { bestD = d; best = i; }
    }
  });
  return best;
}

/** A region by id in a zone's map, or null. */
export function regionById(zone: ZoneId, id: string): RegionDef | null {
  return regionMapOf(zone)?.regions.find((r) => r.id === id) ?? null;
}

/** A region's bounding box (zone metres), padded: the scatter of a region runs over it, masked to the region. */
export interface RegionBox { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }

const BOX_CACHE = new WeakMap<RegionMap, readonly RegionBox[]>();

/**
 * Each region's box, in `m.regions` order, over the field grown by `reach` metres (the skirt's treeline and rocks):
 * the map sampled every 4 m, each region's extent padded by 6 m. Content's solid scatter and render's scatter both
 * iterate a region's jittered grid over exactly this box, so their trees and rocks agree (`plan.ts` `planSolids`,
 * render `scatterSteps`). Deterministic; memoised per map.
 */
export function regionBoxes(m: RegionMap, half: number, reach = 26): readonly RegionBox[] {
  const hit = BOX_CACHE.get(m);
  if (hit !== undefined) return hit;
  const lo = -half - reach; const hi = half + reach;
  const ext = m.regions.map(() => ({ x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }));
  const ids = new Map(m.regions.map((r, i) => [r.id, i]));
  for (let z = lo; z <= hi; z += 4) {
    for (let x = lo; x <= hi; x += 4) {
      const e = ext[ids.get(regionIn(m, x, z).id)!]!;
      if (x < e.x0) e.x0 = x; if (x > e.x1) e.x1 = x; if (z < e.z0) e.z0 = z; if (z > e.z1) e.z1 = z;
    }
  }
  const out = ext.map((e) => (e.x0 === Infinity ? { x0: 0, x1: 0, z0: 0, z1: 0 } : {
    x0: Math.max(lo, e.x0 - 6), x1: Math.min(hi, e.x1 + 6), z0: Math.max(lo, e.z0 - 6), z1: Math.min(hi, e.z1 + 6),
  }));
  BOX_CACHE.set(m, out);
  return out;
}

/** The index of the region at (x, z) in `m.regions` (render takes indices, not ids). */
export function regionIndexIn(m: RegionMap, x: number, z: number): number {
  const lim = m.half + RASTER_REACH;
  const col = Math.round(x + lim); const row = Math.round(z + lim);
  const n = 2 * lim + 1;
  if (col < 0 || row < 0 || col >= n || row >= n) return exactIndex(m, x, z);
  return raster(m)[row * n + col]!;
}

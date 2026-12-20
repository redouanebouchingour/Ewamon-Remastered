/**
 * SPEC §10.5.12 (2026-12-20): a wild zone's region looks. A region may carry a look (`ZoneRegion.look`, content
 * `RegionLook`) that is drawn over its biome: the biome still decides the scatter points (content's tree and rock solids),
 * the densities, the spawns and the battle stage; the look swaps what stands on those points, the region's ground
 * layers, and adds its air (`worldfx/regionAir.ts`) and, for `cloud`, a cloud sea (`zone/cloudSea.ts`).
 *
 * - `fungal` (Lanternwood, over `vesper`): giant parasol mushrooms with glowing gills and lantern spots, clumps of
 *   violet glowing caps, and lantern-bell mushrooms where the willows stood by the water.
 * - `crystal` (Prism Canyon, over `shrine`): glowing crystal spires where the dead trees stood, crystal-studded rocks,
 *   and crystal clusters in place of the cliff boulders, so the outcrop spires and the canyon walls read as crystal.
 * - `cloud` (the Skywell Isles, over `sky`): the sky set as it is, plus the cloud sea.
 *
 * Every surface is an existing library row (no new bake); the glow is the emissive rows' own (`void_glass`, `rift_shard`,
 * `candle_wax`), which reads as light once the day falls.
 */
import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { RegionLook } from '../../contracts.js';
import type { SurfaceId } from '../../materials/surfaces.js';
import { lathe, type Parts } from '../geo.js';
import { createPrng, type Prng } from '../prng.js';
import type { PropGeo } from '../types.js';
import { addPropTier, disposeProp, finish, tiers3 } from './common.js';
import { buildRock, TREE_SHAPES, type RockShape } from './nature.js';
import { SHRINE_SET } from './shrine.js';
import type { BiomeSet } from './set.js';
import { SKY_SET } from './sky.js';
import { VESPER_SET } from './vesper.js';

const TAU = Math.PI * 2;
const _q = new Quaternion();
const _up = new Vector3(0, 1, 0);
const _d = new Vector3();

/** A +Y-built part at `o`, its axis along (dx, dy, dz), turned `spin` about that axis. */
function along(o: readonly [number, number, number], dx: number, dy: number, dz: number, spin = 0): Matrix4 {
  _q.setFromUnitVectors(_up, _d.set(dx, dy, dz).normalize());
  const m = new Matrix4().makeRotationY(spin);
  return new Matrix4().compose(new Vector3(o[0], o[1], o[2]), _q, new Vector3(1, 1, 1)).multiply(m);
}

// ---- fungal ----------------------------------------------------------------------------------------------------

/**
 * The fungal look's surfaces: pale stems; a dark scaled cap (the stone's cells read as a parasol's scales) with teal
 * glowing gills and warm glowing spots; violet glowing caps on the clumps; warm lantern bells.
 */
export const FUNGAL = Object.freeze({
  stem: 'plaster' as SurfaceId,
  cap: 'eclipse_stone' as SurfaceId,
  gill: 'void_glass' as SurfaceId,
  spot: 'candle_wax' as SurfaceId,
  glowCap: 'rift_shard' as SurfaceId,
  bell: 'candle_wax' as SurfaceId,
});

/** One mushroom into the tiers: stem from the origin up `h` (bent by `lean`), a cap of radius `r`; lod2 keeps a cone. */
function mushroom(t: readonly Parts[], p: Prng, o: { readonly h: number; readonly r: number; readonly stemR: number; readonly lean: number; readonly cap: SurfaceId; readonly gill: SurfaceId | null; readonly spots: number; readonly dome: number }, m?: Matrix4): void {
  const { h, r, stemR, lean } = o;
  const la = p.next() * TAU;
  const axis = (y: number): readonly [number, number] => { const k = (y / h) * (y / h) * lean; return [Math.cos(la) * k, Math.sin(la) * k]; };
  const stem: [number, number][] = [[stemR * 1.9, -0.3], [stemR * 1.75, 0.15], [stemR * 1.3, 0.55], [stemR * 1.05, h * 0.25], [stemR, h * 0.6], [stemR * 0.92, h - 0.2]];
  const [tx, tz] = axis(h);
  const local = (x: number, y: number, z: number): Matrix4 => { const mm = new Matrix4().makeTranslation(x, y, z); return m ? m.clone().multiply(mm) : mm; };
  const segs = [14, 9, 6] as const;
  for (let k = 0; k < 3; k++) {
    const parts = t[k]!;
    const prof = k === 0 ? stem : stem.filter((_, i) => i % 2 === 0 || i === stem.length - 1);
    lathe(parts, FUNGAL.stem, prof, { segments: segs[k]!, axis, smooth: true, capTop: true }, m);
    const capSeg = [22, 12, 7][k]!;
    // the cap: a lip under the rim, then the dome over it to the crown
    const d = o.dome;
    const cap: [number, number][] = k === 2
      ? [[r * 0.85, h - 0.1], [r, h - 0.2], [r * 0.6, h + d * 0.8], [0.001, h + d]]
      : [[r * 0.86, h - 0.08], [r, h - 0.22], [r * 1.02, h + 0.06], [r * 0.92, h + d * 0.42], [r * 0.7, h + d * 0.78], [r * 0.38, h + d * 0.96], [0.001, h + d]];
    lathe(parts, o.cap, cap, { segments: capSeg, smooth: true }, local(tx, 0, tz));
    // the cap's own underside, facing down over the gills: an open dome casts only its far rim into the sun's map
    // (the shadow pass draws back faces) and the glowing gills cast nothing, so this closes the cap's shadow
    lathe(parts, o.cap, [[stemR * 0.95, h - 0.02], [r * 0.88, h - 0.06]], { segments: capSeg, smooth: true }, local(tx, 0, tz));
    // the gills: the cap's underside from the stem out to the lip, facing down; they glow
    const gill = o.gill ?? o.cap;
    lathe(parts, gill, [[stemR * 0.9, h - 0.35], [r * 0.5, h - 0.2], [r * 0.86, h - 0.08]], { segments: capSeg, smooth: true }, local(tx, 0, tz));
    if (k === 0) {
      // a ring (annulus) on the stem
      const ry = h * 0.62;
      const [ax, az] = axis(ry);
      lathe(parts, FUNGAL.stem, [[stemR * 1.0, 0.25], [stemR * 1.9, -0.15], [stemR * 1.75, -0.25]], { segments: 12, smooth: true }, local(ax, ry, az));
    }
  }
  // glowing spots on the dome (lod0 all, lod1 half)
  for (let i = 0; i < o.spots; i++) {
    const a = p.next() * TAU; const f = 0.28 + p.next() * 0.55;
    const y = h + o.dome * Math.cos(f * Math.PI / 2) * 0.98 + 0.02;
    const rr = r * Math.sin(f * Math.PI / 2) * 0.95;
    const nrm: [number, number, number] = [Math.cos(a) * f, 1 - f * 0.6, Math.sin(a) * f];
    const s = r * (0.08 + p.next() * 0.06);
    const at = along([tx + Math.cos(a) * rr, y, tz + Math.sin(a) * rr], nrm[0], nrm[1], nrm[2]);
    const mm = m ? m.clone().multiply(at) : at;
    lathe(t[0]!, FUNGAL.spot, [[s, -0.04], [s * 0.8, 0.05], [0.001, 0.09]], { segments: 6, smooth: true }, mm);
    if (i % 2 === 0) lathe(t[1]!, FUNGAL.spot, [[s, -0.04], [0.001, 0.08]], { segments: 5, smooth: true }, mm);
  }
}

/** `tree_shroom`: a giant parasol mushroom (7..10 m), a scaled cap of 2.6..3.4 m radius, teal glowing gills, warm glowing spots. */
export function buildParasolShroom(seed: number): PropGeo {
  const p = createPrng(seed);
  const t = tiers3();
  const h = 7 + p.next() * 3;
  mushroom(t, p, { h, r: 2.6 + p.next() * 0.8, stemR: 0.34, lean: 0.6 + p.next() * 0.5, cap: FUNGAL.cap, gill: FUNGAL.gill, spots: 14, dome: 1.25 });
  return finish(t, [...new Set([FUNGAL.stem, FUNGAL.cap, FUNGAL.gill, FUNGAL.spot])]);
}

/** `tree_shroom_clump`: three or four mushrooms (2.5..5 m) leaning out of one root, violet glowing caps. */
export function buildShroomClump(seed: number): PropGeo {
  const p = createPrng(seed);
  const t = tiers3();
  const n = 3 + Math.floor(p.next() * 2);
  const a0 = p.next() * TAU;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + (p.next() - 0.5) * 0.6;
    const d = i === 0 ? 0 : 0.5 + p.next() * 0.4;
    const tilt = i === 0 ? 0.08 : 0.22 + p.next() * 0.2;
    const m = along([Math.cos(a) * d, 0, Math.sin(a) * d], Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt), p.next() * TAU);
    const h = i === 0 ? 4.4 + p.next() * 0.8 : 2.4 + p.next() * 1.6;
    mushroom(t, p, { h, r: h * (0.26 + p.next() * 0.06), stemR: 0.16 + h * 0.02, lean: 0.25, cap: FUNGAL.glowCap, gill: FUNGAL.stem, spots: 0, dome: h * 0.2 }, m);
  }
  return finish(t, [FUNGAL.stem, FUNGAL.glowCap]);
}

/** `tree_willow` (fungal): a lantern-bell mushroom by the water, a bent stem and a hanging bell that glows warm. */
export function buildLanternShroom(seed: number): PropGeo {
  const p = createPrng(seed);
  const t = tiers3();
  const h = 3.4 + p.next() * 1.2;
  const lean = 0.9 + p.next() * 0.4;
  const la = p.next() * TAU;
  const axis = (y: number): readonly [number, number] => { const k = Math.pow(Math.max(0, y / h), 2.2) * lean; return [Math.cos(la) * k, Math.sin(la) * k]; };
  const stem: [number, number][] = [[0.42, -0.3], [0.36, 0.2], [0.24, h * 0.3], [0.19, h * 0.7], [0.16, h]];
  const [tx, tz] = axis(h);
  for (let k = 0; k < 3; k++) {
    lathe(t[k]!, FUNGAL.stem, k === 0 ? stem : [stem[0]!, stem[2]!, stem[4]!], { segments: [10, 7, 5][k]!, axis, smooth: true, capTop: true });
    // the bell hangs from the stem's tip: a rounded top, flaring to a skirt below it
    const r = 0.95 + (k === 0 ? 0 : -0.02);
    const bell: [number, number][] = [[r * 1.1, -1.25], [r * 1.02, -1.05], [r * 0.9, -0.6], [r * 0.82, -0.1], [r * 0.6, 0.25], [r * 0.28, 0.42], [0.001, 0.46]];
    lathe(t[k]!, FUNGAL.bell, k === 2 ? [bell[0]!, bell[3]!, bell[6]!] : bell, { segments: [16, 10, 6][k]!, smooth: true }, new Matrix4().makeTranslation(tx, h, tz));
    // the inside of the bell (seen from below and from the side): the stem's pale flesh
    if (k < 2) lathe(t[k]!, FUNGAL.stem, [[0.001, 0.2], [r * 0.78, -0.12], [r * 1.0, -1.2]], { segments: [16, 10][k]!, smooth: true }, new Matrix4().makeTranslation(tx, h, tz));
  }
  return finish(t, [FUNGAL.stem, FUNGAL.bell]);
}

/** Lanternwood: the vesper set with its trees grown into mushrooms (same kinds' weights, same densities as content). */
export const FUNGAL_SET: BiomeSet = {
  ...VESPER_SET,
  trees: [
    { kind: 'tree_willow', shape: TREE_SHAPES.willow, bark: FUNGAL.stem, leaf: FUNGAL.bell, weight: 0.25, nearWater: true, build: buildLanternShroom },
    { kind: 'tree_shroom', shape: TREE_SHAPES.dead, bark: FUNGAL.stem, leaf: FUNGAL.cap, weight: 0.45, build: buildParasolShroom },
    { kind: 'tree_shroom_clump', shape: TREE_SHAPES.dead, bark: FUNGAL.stem, leaf: FUNGAL.glowCap, weight: 0.3, build: buildShroomClump },
  ],
};

// ---- crystal ---------------------------------------------------------------------------------------------------

/**
 * The crystal look's surfaces: three glowing hues of crystal (violet, teal, a warm gold) and the dark stone they grow
 * from. Every one is a row the zone already binds for another region (Utopia sits near the 48-material cap, §10.2.7).
 */
export const CRYSTAL = Object.freeze({
  violet: 'rift_shard' as SurfaceId,
  teal: 'void_glass' as SurfaceId,
  gold: 'candle_wax' as SurfaceId,
  stone: 'eclipse_stone' as SurfaceId,
});

/** One hexagonal crystal (a prism with a pointed tip) of radius `r` and length `h` along its +Y. */
function prism(parts: Parts, surface: SurfaceId, r: number, h: number, seg: number, m: Matrix4, phase: number): void {
  lathe(parts, surface, [[0.001, -0.5], [r * 0.85, -0.42], [r, 0], [r * 0.96, h * 0.74], [0.001, h]], { segments: seg, smooth: false, phase }, m);
}

/**
 * A cluster: one long crystal and `n` shorter ones splayed round it; lod1 keeps the first three, lod2 the core. A
 * `minor` cluster (one of several on a rock) draws at lod0 only.
 */
function crystalCluster(t: readonly Parts[], p: Prng, o: { readonly h: number; readonly r: number; readonly n: number; readonly hues: readonly SurfaceId[]; readonly splay: number; readonly minor?: boolean }, base?: Matrix4): void {
  const at = (m: Matrix4): Matrix4 => (base ? base.clone().multiply(m) : m);
  const lean = (p.next() - 0.5) * 0.18;
  const la = p.next() * TAU;
  const core = at(along([0, 0, 0], Math.cos(la) * lean, 1, Math.sin(la) * lean, p.next()));
  const ph = p.next();
  prism(t[0]!, o.hues[0]!, o.r, o.h, 6, core, ph);
  if (o.minor !== true) { prism(t[1]!, o.hues[0]!, o.r, o.h, 6, core, ph); prism(t[2]!, o.hues[0]!, o.r, o.h, 4, core, ph); }
  for (let i = 0; i < o.n; i++) {
    const a = (i / o.n) * TAU + p.next() * 0.9;
    const tilt = o.splay * (0.6 + p.next() * 0.6);
    const d = o.r * (0.7 + p.next() * 0.6);
    const m = at(along([Math.cos(a) * d, 0, Math.sin(a) * d], Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt), p.next()));
    const hh = o.h * (0.35 + p.next() * 0.4); const rr = o.r * (0.45 + p.next() * 0.3);
    const hue = o.hues[(i + 1) % o.hues.length]!;
    const phi = p.next();
    prism(t[0]!, hue, rr, hh, 6, m, phi);
    if (i < 3 && o.minor !== true) prism(t[1]!, hue, rr, hh, 5, m, phi);
  }
}

/** `tree_prism`: a crystal spire 4.5..7 m with five splayed shards, two hues. */
export function buildCrystalSpire(hues: readonly SurfaceId[]): (seed: number) => PropGeo {
  return (seed) => {
    const p = createPrng(seed);
    const t = tiers3();
    crystalCluster(t, p, { h: 4.5 + p.next() * 2.5, r: 0.55 + p.next() * 0.15, n: 5, hues, splay: 0.42 });
    return finish(t, [...new Set(hues)]);
  };
}

/** A look rock with crystals: `a` a dark stone studded with three crystals; `b` a shard clump; `cliff` a cluster bedded in the face. */
export function buildCrystalRock(role: 'a' | 'b' | 'cliff', seed: number, shape: RockShape): PropGeo {
  const p = createPrng(seed);
  const t = tiers3();
  if (role === 'a') {
    const rock = buildRock(CRYSTAL.stone, seed, shape);
    for (let k = 0; k < 3; k++) addPropTier(t[k]!, rock, k as 0 | 1 | 2);
    disposeProp(rock);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + p.next();
      const base = new Matrix4().makeTranslation(Math.cos(a) * shape.size * 0.35, shape.size * shape.squash * 0.45, Math.sin(a) * shape.size * 0.35);
      crystalCluster(t, p, { h: shape.size * (0.9 + p.next() * 0.6), r: shape.size * 0.16, n: 2, hues: [CRYSTAL.teal, CRYSTAL.gold], splay: 0.5, minor: i > 0 }, base);
    }
    return finish(t, [CRYSTAL.stone, CRYSTAL.teal, CRYSTAL.gold]);
  }
  if (role === 'b') {
    crystalCluster(t, p, { h: shape.size * 1.4, r: shape.size * 0.2, n: 3, hues: [CRYSTAL.gold, CRYSTAL.violet], splay: 0.6 });
    return finish(t, [CRYSTAL.gold, CRYSTAL.violet]);
  }
  // the cliff faces: long crystals out of the rock, violet and teal, so a spire reads as one crystal mass
  crystalCluster(t, p, { h: shape.size * (2.2 + p.next() * 1.2), r: shape.size * 0.34, n: 4, hues: [CRYSTAL.violet, CRYSTAL.teal, CRYSTAL.violet, CRYSTAL.gold], splay: 0.5 });
  return finish(t, [CRYSTAL.violet, CRYSTAL.teal, CRYSTAL.gold]);
}

/** Prism Canyon: the shrine set (same densities as content) with crystal spires and crystal rocks. */
export const CRYSTAL_SET: BiomeSet = {
  ...SHRINE_SET,
  trees: [
    { kind: 'tree_prism', shape: TREE_SHAPES.dead, bark: CRYSTAL.violet, leaf: CRYSTAL.violet, weight: 0.5, build: buildCrystalSpire([CRYSTAL.violet, CRYSTAL.teal]) },
    { kind: 'tree_prism_b', shape: TREE_SHAPES.dead, bark: CRYSTAL.teal, leaf: CRYSTAL.teal, weight: 0.5, build: buildCrystalSpire([CRYSTAL.teal, CRYSTAL.gold]) },
  ],
  rockGeo: buildCrystalRock,
};

// ---- the table -------------------------------------------------------------------------------------------------

export interface RegionLookDef {
  /** what stands on the region's scatter points (the biome's densities, so content's solids still match) */
  readonly set: BiomeSet;
  /** the region's terrain layers [ground, path, detail] over its palette's (null keeps the palette's) */
  readonly ground: readonly [SurfaceId, SurfaceId, SurfaceId] | null;
  /** a cloud sea over the region's low ground: its top (m) and its grid (m); null = none */
  readonly cloudSea: { readonly y: number; readonly cell: number } | null;
}

export const REGION_LOOKS: Readonly<Record<RegionLook, RegionLookDef>> = Object.freeze({
  fungal: { set: FUNGAL_SET, ground: null, cloudSea: null },
  crystal: { set: CRYSTAL_SET, ground: ['eclipse_stone', 'canyon_dust', 'obsidian'], cloudSea: null },
  // the Skywell's chasms fall 36 m from the isles (8 m) to the Well's floor: the sea lies 13 m under the rim, its
  // crests (`CLOUD_SEA.billowM`) up to 6.5 m over that
  cloud: { set: SKY_SET, ground: null, cloudSea: { y: -5, cell: 2 } },
});

/** Every surface a look may bind beyond its set's (`zoneSurfaces`). */
export function lookSurfaces(look: RegionLook): SurfaceId[] {
  const d = REGION_LOOKS[look];
  const out = new Set<SurfaceId>(d.ground ?? []);
  if (look === 'fungal') for (const s of Object.values(FUNGAL)) out.add(s);
  if (look === 'crystal') for (const s of Object.values(CRYSTAL)) out.add(s);
  return [...out].sort();
}

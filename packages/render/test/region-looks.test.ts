/**
 * SPEC §10.5.12 (2026-12-20): a wild zone's region looks. Ewa Utopia's Lanternwood (`fungal`), Prism Canyon
 * (`crystal`) and the Skywell Isles (`cloud`) draw their own scatter, ground, air and cloud sea over their biomes, while
 * every scatter point stays where content's solids put it, and the zone stays inside the 48-material cap (§10.2.7).
 */
import { describe, expect, it } from 'vitest';
import type { Mesh, Vector3 } from 'three/webgpu';
import type { ZoneSpec } from '../src/contracts.js';
import { DayCycle, type DayCycleTargets } from '../src/lighting/daycycle.js';
import { countMaterials } from '../src/materials/library.js';
import { loadZone, type ZoneHandleImpl } from '../src/zone/builder.js';
import { buildCloudSea } from '../src/zone/cloudSea.js';
import { CRYSTAL_SET, FUNGAL_SET, REGION_LOOKS, buildCrystalRock, buildCrystalSpire, buildLanternShroom, buildParasolShroom, buildShroomClump, lookSurfaces } from '../src/zone/generators/looks.js';
import { SHRINE_SET } from '../src/zone/generators/shrine.js';
import { SKY_SET } from '../src/zone/generators/sky.js';
import { VESPER_SET } from '../src/zone/generators/vesper.js';
import { AMBIENT_PROFILES, biomeProfile } from '../src/worldfx/ambient.js';
import { REGION_AIR } from '../src/worldfx/regionAir.js';
import { mockLibrary, realSpec } from './zone-helpers.js';

const noLooks = (s: ZoneSpec): ZoneSpec => ({ ...s, regions: { ...s.regions!, list: s.regions!.list.map(({ look: _l, ...r }) => r) } });

/** Every tree and rock instance's position (cm), sorted: what content's solids must match. */
function solidPoints(h: ZoneHandleImpl): string[] {
  const out: string[] = [];
  for (const k of h.scatterInstances()) {
    if (!(k.kind.startsWith('tree_') || k.kind === 'rock_a')) continue;
    for (let i = 0; i < k.matrices.length; i += 16) out.push(`${Math.round(k.matrices[i + 12]! * 100)},${Math.round(k.matrices[i + 14]! * 100)}`);
  }
  return out.sort();
}

describe('region looks (SPEC §10.5.12)', () => {
  it('keep their base biome and its densities, so the scatter points stay content\'s', () => {
    expect(FUNGAL_SET.biome).toBe('vesper');
    expect(FUNGAL_SET.density).toEqual(VESPER_SET.density);
    expect(FUNGAL_SET.trees.filter((t) => t.nearWater)).toHaveLength(1);
    expect(CRYSTAL_SET.biome).toBe('shrine');
    expect(CRYSTAL_SET.density).toEqual(SHRINE_SET.density);
    expect(REGION_LOOKS.cloud.set).toBe(SKY_SET);
    for (const d of Object.values(REGION_LOOKS)) for (const t of d.set.trees) expect(t.weight).toBeGreaterThan(0);
  });

  it('build mushrooms and crystals with three LOD tiers and their own surfaces', () => {
    for (const [build, surf] of [[buildParasolShroom, 'eclipse_stone'], [buildShroomClump, 'rift_shard'], [buildLanternShroom, 'candle_wax'], [(s: number) => buildCrystalRock('cliff', s, { size: 1, squash: 0.8, elongate: 1.3, cuts: [3, 5] }), 'void_glass'], [buildCrystalSpire(['rift_shard', 'void_glass']), 'rift_shard']] as const) {
      const g = build(11);
      expect(g.surfaces).toContain(surf);
      const n = [g.lod0, g.lod1, g.lod2].map((x) => x.getAttribute('position').count);
      for (const x of [g.lod0, g.lod1, g.lod2]) expect((x.getAttribute('position').array as Float32Array).every(Number.isFinite)).toBe(true);
      expect(n[0]).toBeGreaterThan(n[1]!);
      expect(n[1]).toBeGreaterThanOrEqual(n[2]!);
      expect(n[2]).toBeGreaterThan(0);
    }
    const parasol = buildParasolShroom(3);
    parasol.lod0.computeBoundingBox();
    expect(parasol.lod0.boundingBox!.max.y).toBeGreaterThan(7);
    expect(parasol.lod0.boundingBox!.max.x - parasol.lod0.boundingBox!.min.x).toBeGreaterThan(4.5);
    for (const role of ['a', 'b', 'cliff'] as const) expect(buildCrystalRock(role, 5, { size: 1, squash: 0.62, elongate: 1.3, cuts: [3, 5] }).surfaces.length).toBeGreaterThan(1);
    expect(lookSurfaces('crystal')).toEqual(expect.arrayContaining(['eclipse_stone', 'canyon_dust', 'obsidian', 'rift_shard', 'void_glass', 'candle_wax']));
  });

  it('draws Utopia with the looks on the same scatter points, a cloud sea, and at most 48 materials', async () => {
    const lib = await mockLibrary();
    const spec = realSpec('ewa_utopia');
    expect(spec.regions!.list.filter((r) => r.look !== undefined).map((r) => `${r.id}:${r.look}`)).toEqual(['lanternwood:fungal', 'prism:crystal', 'skywell:cloud']);
    const looked = await loadZone(spec, { materials: lib });
    const plain = await loadZone(noLooks(spec), { materials: lib });
    try {
      const kinds = new Set(looked.scatterInstances().map((k) => k.kind));
      for (const k of ['tree_shroom', 'tree_shroom_clump', 'tree_prism', 'tree_prism_b']) expect(kinds.has(k)).toBe(true);
      expect(solidPoints(looked)).toEqual(solidPoints(plain));
      const sea = looked.group.getObjectByName('ewa:cloudsea:skywell') as Mesh | undefined;
      expect(sea).toBeDefined();
      sea!.geometry.computeBoundingBox();
      const bb = sea!.geometry.boundingBox!;
      expect(bb.min.y).toBeCloseTo(REGION_LOOKS.cloud.cloudSea!.y, 3);
      // the Well at (0, -286) and the west chasm lie under it; the plateau road at (0, -120) does not
      expect(bb.min.x).toBeLessThan(-100); expect(bb.max.x).toBeGreaterThan(100);
      expect(bb.max.z).toBeLessThan(-150);
      expect(countMaterials(looked.group)).toBeLessThanOrEqual(48);
    } finally {
      looked.dispose();
      plain.dispose();
    }
  }, 300_000);

  it('lays the cloud sea only over ground below it', () => {
    const size = 40; const n = 41;
    const heights = new Float32Array(n * n).fill(8);
    for (let j = 0; j < n; j++) for (let i = 18; i <= 22; i++) heights[j * n + i] = -20;   // a chasm along z
    const h = { zoneId: 't', size, step: 1, res: n, originX: -20, originZ: -20, heights, walkable: new Uint8Array(n * n), water: new Uint8Array(n * n), digest: '' };
    const m = buildCloudSea(h, { x0: -20, x1: 20, z0: -20, z1: 20 }, -3, 2, undefined)!;
    m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox!;
    expect(bb.min.x).toBeGreaterThan(-8); expect(bb.max.x).toBeLessThan(8);
    expect(buildCloudSea(h, { x0: -20, x1: -10, z0: -20, z1: 20 }, -3, 2, undefined)).toBeNull();
  });
});

describe('region air (SPEC §10.5.12)', () => {
  it('gives each look its motes by day and night, every profile real', () => {
    expect(biomeProfile('vesper', 0.9, 'fungal')).toBe('sporeFog');
    expect(biomeProfile('vesper', 0.1, 'fungal')).toBe('sporeGlow');
    expect(biomeProfile('shrine', 0.1, 'crystal')).toBe('prism');
    expect(biomeProfile('sky', 0.9, 'cloud')).toBe('cloudWisp');
    expect(biomeProfile('vesper', 0.9)).toBe('spores');
    for (const a of Object.values(REGION_AIR)) for (const id of a.motes) expect(AMBIENT_PROFILES[id].density).toBeGreaterThan(0);
  });

  it('eases the fog toward the region\'s and back when it clears', () => {
    const out = { fogDensity: 0, fog: [0, 0, 0] as number[] };
    const targets = {
      rig: { setFocus: () => undefined, applyDirectional: () => undefined, setPunctualMultiplier: () => undefined, setHemisphere: () => undefined },
      sky: { harvestShare: 0, cover: 0.35, setPaint: () => undefined, advance: () => undefined, setMoonDirection: () => undefined, setCloudCoverage: () => undefined, setSunDirection: () => undefined, setEnvironmentIntensity: () => undefined, bake: () => undefined, dispose: () => undefined },
      fog: { uniforms: { fogColor: { value: { setRGB: (r: number, g: number, b: number) => void (out.fog = [r, g, b]) } }, fogDensity: { get value() { return out.fogDensity; }, set value(v: number) { out.fogDensity = v; } }, fogStart: { value: 0 }, fogBase: { value: 0 }, fogFalloff: { value: 0 }, aerialDensity: { value: 0 }, aerialStart: { value: 0 } } },
      shared: { timeOfDay: { value: 0 }, wetness: { value: 0 } },
    } as unknown as DayCycleTargets;
    const day = new DayCycle(targets);
    const focus = { x: 0, y: 0, z: 0 } as unknown as Vector3;
    day.update(16, 0.016, focus);
    const clear = out.fogDensity;
    day.setRegionAir(REGION_AIR.fungal);
    day.update(16, 0.016, focus);
    expect(out.fogDensity).toBeGreaterThan(clear);
    expect(out.fogDensity).toBeLessThan(clear * 1.2);   // eased, not cut
    for (let i = 0; i < 600; i++) day.update(16, 0.016, focus);
    expect(day.regionAirWeight).toBeCloseTo(REGION_AIR.fungal.mix, 2);
    expect(out.fogDensity).toBeCloseTo(clear * (1 + (REGION_AIR.fungal.densityMul - 1) * REGION_AIR.fungal.mix), 4);
    day.setRegionAir(null);
    for (let i = 0; i < 900; i++) day.update(16, 0.016, focus);
    expect(day.regionAirWeight).toBe(0);
    expect(out.fogDensity).toBeCloseTo(clear, 9);
  });
});

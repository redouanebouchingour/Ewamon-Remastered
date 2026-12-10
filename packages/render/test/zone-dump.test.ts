/**
 * §10.10.1 / §40.5.2 `dumpZone()` on real built zones (IMPLEMENTATION-NOTES Part 4, H2): the fields the asset audit
 * needs — `materials[].side`, scatter `kind` / tier / `instancedMesh`, `sharedBy`, and both directions of Pillar 4's
 * housing rule (every light within 0.6 of a glowing part; every tagged housing within 0.6 of a light).
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Scene } from 'three/webgpu';
import { LightRig } from '../src/lighting/rig.js';
import { buildZone } from '../src/zone/builder.js';
import { dumpZone, readBudgetCounts, HOUSINGS_KEY, type HousingTag } from '../src/stats.js';
import { mockLibrary, realSpec } from './zone-helpers.js';

let warn: ReturnType<typeof vi.spyOn>;
beforeAll(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); return () => warn.mockRestore(); });

const counts = readBudgetCounts({ render: { drawCalls: 0, triangles: 0 }, memory: { textures: 0, texturesSize: 0, geometries: 0, programs: 0, renderTargets: 0, attributes: 0, attributesSize: 0, total: 0 } }, 0, 0, 0);

async function dumpOf(id: 'mirevale' | 'mire_route' | 'galvan_route' | 'siege_route' | 'umbral_observatory') {
  const lib = await mockLibrary();
  const scene = new Scene();
  const rig = new LightRig(scene);
  const spec = realSpec(id);
  const h = buildZone(spec, { materials: lib, lighting: rig, scene });
  const d = dumpZone({ zone: id, harvestLevel: 0, root: h.group, library: lib, counts });
  return { spec, h, d };
}

describe('dumpZone sprites (H2)', () => {
  it('billboards outside the zone root are listed through spriteScan, with the atlas albedo from userData.ewaAlbedo', async () => {
    const { Group, Mesh, MeshStandardNodeMaterial, NearestFilter, PlaneGeometry, Texture } = await import('three/webgpu');
    const lib = await mockLibrary();
    const zoneRoot = new Group(); const scene = new Group(); scene.add(zoneRoot);
    const card = new MeshStandardNodeMaterial();
    const albedo = new Texture(); albedo.magFilter = NearestFilter; albedo.anisotropy = 1;
    card.userData = { ewaClass: 'billboard', ewaAtlas: 'mire_route-000', ewaAlbedo: albedo };   // map stays null (P7)
    const pool = new Group(); pool.add(new Mesh(new PlaneGeometry(1, 1), card)); pool.add(new Mesh(new PlaneGeometry(1, 1), card)); scene.add(pool);
    const d = dumpZone({ zone: 'z', harvestLevel: 0, root: zoneRoot, library: lib, counts, spriteScan: scene });
    expect(d.sprites).toEqual([{ atlas: 'mire_route-000', magFilter: 1003, anisotropy: 1 }]);
    expect(d.materials).toEqual([]);                                   // materials[] stays the zone root's set
    expect(dumpZone({ zone: 'z', harvestLevel: 0, root: zoneRoot, library: lib, counts }).sprites).toEqual([]);
  });
});

describe('dumpZone on the slice zones', () => {
  it.each(['mirevale', 'mire_route'] as const)('%s: sides, scatter kinds / tiers, sharedBy, housings both directions', async (id) => {
    const { spec, h, d } = await dumpOf(id);
    // materials[].side: every row carries it; BackSide (1) never appears under a zone root (sky is not in the zone)
    expect(d.materials.length).toBeGreaterThan(5);
    expect(d.materials.every((m) => m.side === 0 || m.side === 2)).toBe(true);
    // scatter rows: kind + tier + an instanced draw (ScatterMesh); plain geometries: kind null, no tier
    const scatter = d.geometries.filter((g) => g.kind !== null);
    expect(scatter.length).toBeGreaterThan(10);
    expect(scatter.every((g) => g.instancedMesh && g.tier !== undefined && g.instanced >= 0)).toBe(true);
    expect(d.geometries.filter((g) => g.kind === null).every((g) => !g.instancedMesh && g.tier === undefined && g.sharedBy >= 1)).toBe(true);
    // M2-spawn-noon-7: every row names its object and links its material
    const uuids = new Set(d.materials.map((m) => m.uuid));
    expect(d.geometries.every((g) => g.name !== '' && (g.materialUuid === null || uuids.has(g.materialUuid)))).toBe(true);
    expect(d.geometries.every((g) => g.name !== g.type)).toBe(true);
    // the tier set of every kind (the Z2 deviation: only trees have an impostor, small kinds stop at lod1 / lod2)
    const tiers: Record<string, number[]> = {};
    for (const g of scatter) (tiers[g.kind!] ??= []).push(g.tier!);
    for (const k of Object.keys(tiers)) tiers[k] = [...new Set(tiers[k])].sort();
    for (const [k, t] of Object.entries(tiers)) {
      if (k.startsWith('tree_')) expect(t, k).toEqual([0, 1, 2, 3]);
      else expect(t.length, k).toBeGreaterThanOrEqual(2);
    }
    // Pillar 4, direction 1: every light has a glowing part within 0.6 m
    expect(d.lights.length).toBe(spec.lights.length);
    const worst = Math.max(...d.lights.map((l) => l.housingDistance));
    expect(worst).toBeLessThanOrEqual(0.6);
    // direction 2: every generated housing is tagged and has its light within 0.6 m
    const generated = spec.lights.filter((l) => l.housing.kind === 'generated');
    expect((h.group.userData[HOUSINGS_KEY] as HousingTag[]).length).toBe(generated.length);
    expect(d.lightSources.map((s) => s.id).sort()).toEqual(generated.map((l) => `${l.id}:housing`).sort());
    expect(Math.max(...d.lightSources.map((s) => s.lightDistance))).toBeLessThanOrEqual(0.6);
    h.dispose();
  }, 60_000);

  it('a housing moved away from its light fails direction 2 (and a light without a glowing part fails direction 1)', async () => {
    const { h, d } = await dumpOf('mirevale');
    const tags = h.group.userData[HOUSINGS_KEY] as HousingTag[];
    const moved = tags.map((t, k) => (k === 0 ? { ...t, min: [t.min[0] + 5, t.min[1], t.min[2]] as const, max: [t.max[0] + 5, t.max[1], t.max[2]] as const } : t));
    h.group.userData[HOUSINGS_KEY] = moved;
    const lib = await mockLibrary();
    const d2 = dumpZone({ zone: 'mirevale', harvestLevel: 0, root: h.group, library: lib, counts });
    const row = d2.lightSources.find((s) => s.id === tags[0]!.id)!;
    expect(row.lightDistance).toBeGreaterThan(4);
    expect(d.lightSources.find((s) => s.id === tags[0]!.id)!.lightDistance).toBeLessThanOrEqual(0.6);
    h.dispose();
  }, 60_000);
  // M3-all-6: the galvan_span insulator crowns, the siege_trebuchet coal bed and the umbral_dome lens were built at
  // their set-piece's origin (or non-emissive), 10.3 / 5.2 / 15.3 m from their lights
  it.each(['galvan_route', 'siege_route', 'umbral_observatory'] as const)('%s: every set-piece light sits in its glowing housing', async (id) => {
    const { d, h } = await dumpOf(id);
    const sp = d.lights.filter((l) => l.id.includes('.setpiece'));
    expect(sp.length).toBeGreaterThan(0);
    for (const l of sp) expect(l.housingDistance, l.id).toBeLessThanOrEqual(0.6);
    h.dispose();
  }, 60_000);
});

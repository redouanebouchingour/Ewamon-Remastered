/**
 * The meadow (IMPLEMENTATION-NOTES "The ground comes alive"): what the map lets grow where, and the carpet drawn from it.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ZoneId } from '@ewa/content';
import { DataUtils, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { createSharedUniforms } from '../src/materials/harvest.js';
import { MEADOW, Meadow, meadowGeometries } from '../src/worldfx/meadow.js';
import { roadDistance, footprintDistance, inPocket } from '../src/zone/layout.js';
import { setMeadowShare } from '../src/zone/detail.js';
import { MEADOW_RES, MEADOW_STYLES, meadowStyleOf, type MeadowMap } from '../src/zone/meadow.js';
import { COVER, SCATTER_MASK_SLOTS, ScatterMask, scatterMaskFor } from '../src/zone/scatter.js';
import { waterAt } from '../src/terrain/field.js';
import { buildZone, type ZoneHandleImpl } from '../src/zone/builder.js';
import { mockLibrary, realSpec } from './zone-helpers.js';

const ZONES_FOR_MEADOW: readonly ZoneId[] = ['mirevale', 'mire_route', 'ash_route'];
const BUILT = new Map<ZoneId, ZoneHandleImpl>();
let lib: Awaited<ReturnType<typeof mockLibrary>>;
beforeAll(async () => { lib = await mockLibrary(); });
const builtZone = (id: ZoneId): ZoneHandleImpl => {
  let z = BUILT.get(id);
  if (z === undefined) { z = buildZone(realSpec(id), { materials: lib, lighting: null, scene: null }); BUILT.set(id, z); }
  return z;
};

const texel = (m: MeadowMap, x: number, z: number): number => {
  const n = MEADOW_RES;
  const c = Math.min(n - 1, Math.max(0, Math.floor(((x + m.size / 2) / m.size) * n)));
  const r = Math.min(n - 1, Math.max(0, Math.floor(((z + m.size / 2) / m.size) * n)));
  return (r * n + c) * 4;
};
const coverAt = (m: MeadowMap, x: number, z: number): number => DataUtils.fromHalfFloat(m.ground[texel(m, x, z) + 1]!);

describe('the meadow map', () => {
  it.each(ZONES_FOR_MEADOW)('%s: nothing grows on a road, a plaza, water, a floor or a wall', (id) => {
    const z = builtZone(id);
    const m = z.meadow; const s = z.splat; const h = z.spec.heightfield;
    const half = h.size / 2 - 2;
    const streets = s.roads.filter((r) => r.kind !== 'path');   // a garden path may keep a tuft
    let checked = 0; let green = 0;
    for (let x = -half; x < half; x += 1.7) {
      for (let q = -half; q < half; q += 1.7) {
        const c = coverAt(m, x, q);
        if (c > 0) green++;
        const plaza = s.plan.plaza !== null && Math.hypot(x - s.plan.plaza.x, q - s.plan.plaza.z) < s.plan.plaza.r;
        const wall = s.buildings.some((b) => footprintDistance(b, x, q) < 0.05);
        if (roadDistance(streets, x, q) < -0.7 || plaza || wall || inPocket(s.pockets, x, q) || waterAt(h, x, q)) { checked++; expect(c, `${x},${q}`).toBeLessThanOrEqual(0.05); }
      }
    }
    expect(checked).toBeGreaterThan(100);
    expect(green).toBeGreaterThan(50);
    expect(m.grows).toBe(true);
  });

  it('a grove is a closed carpet, ash and snow grow in patches, and every biome has its own style', () => {
    const share = (id: ZoneId): number => {
      const m = builtZone(id).meadow; let n = 0; let g = 0;
      for (let i = 1; i < m.ground.length; i += 4 * 37) { n++; if (DataUtils.fromHalfFloat(m.ground[i]!) > 0) g++; }
      return g / n;
    };
    expect(share('mire_route')).toBeGreaterThan(share('ash_route') + 0.25);
    expect(new Set(Object.values(MEADOW_STYLES).map((s) => s.tips.join())).size).toBe(Object.keys(MEADOW_STYLES).length);
    expect(meadowStyleOf('vesper', 'vesper_hollow', 'fungal').glow).not.toBeNull();
  });
});

describe('the carpet', () => {
  it('costs what the budget says, all three layers in one vertex layout (one program)', () => {
    const g = meadowGeometries();
    const verts = [g.near, g.far, g.flowers].reduce((a, x) => a + x.getAttribute('position').count * x.instanceCount, 0);
    expect(verts).toBeLessThan(480_000);
    const layout = (x: typeof g.near): string => Object.entries(x.attributes).map(([k, a]) => `${k}${a.itemSize}`).sort().join();
    expect(layout(g.far)).toBe(layout(g.near));
    expect(layout(g.flowers)).toBe(layout(g.near));
  });

  it('shows over a zone, hides in a hall and without one, and thins on demand', () => {
    const cam = new PerspectiveCamera(44, 1.6); cam.position.set(0, 3, 9); cam.updateMatrixWorld();
    const w = new Meadow({ camera: cam, uniforms: createSharedUniforms() });
    const near = w.root.children[0]!;
    w.update(0.016, new Vector3(), 1);
    expect(near.visible).toBe(false);
    const z = builtZone('mirevale');
    w.onZone(z);
    w.update(0.016, new Vector3(), 1);
    expect(near.visible).toBe(true);
    z.interiors!.setActive(z.spec.interiors![0]!.id);
    w.update(0.016, new Vector3(), 1);
    expect(near.visible).toBe(false);
    z.interiors!.setActive(null);
    const mesh = near as unknown as { geometry: { instanceCount: number } };
    const all = mesh.geometry.instanceCount;
    setMeadowShare(0.5);
    w.update(0.016, new Vector3(), 1);
    setMeadowShare(1);
    expect(mesh.geometry.instanceCount).toBe(Math.round(all / 2));
    w.onZone(null);
    w.update(0.016, new Vector3(), 1);
    expect(near.visible).toBe(false);
    w.dispose();
  });

  it("takes the ground-cover discs as the scatter does (the arena's ring lies flat)", () => {
    const m = new ScatterMask();
    m.set(3, 2, -1, 3, 5, 0, COVER.ground);
    m.set(SCATTER_MASK_SLOTS - 1, -4, 4, 1, 2, 0.2, COVER.tree);
    const n = MEADOW.maskRes; const cell = MEADOW.maskCell; const x0 = -n * cell / 2;
    const out = new Uint8Array(n * n);
    m.rasterise(out, n, x0, x0, cell, COVER.ground);
    for (let r = 0; r < n; r += 3) for (let c = 0; c < n; c += 3) {
      const f = m.factor(x0 + (c + 0.5) * cell, x0 + (r + 0.5) * cell, COVER.ground);
      expect(Math.abs(out[r * n + c]! / 255 - f)).toBeLessThan(0.01);
    }
    expect(scatterMaskFor).toBeTypeOf('function');
  });
});

/**
 * The meadow (IMPLEMENTATION-NOTES "The ground comes alive"): what the map lets grow where, and the carpet drawn from it.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ZoneId } from '@ewa/content';
import { DataUtils, Group, PerspectiveCamera, Vector3, type BufferGeometry } from 'three/webgpu';
import { EDGE_BAND_M, TERRAIN_EDGE, TERRAIN_EDGE_ATTRIBUTE } from '../src/materials/terrainEdge.js';
import { createSharedUniforms } from '../src/materials/harvest.js';
import { MEADOW, Meadow, meadowGeometries } from '../src/worldfx/meadow.js';
import { roadDistance, footprintDistance, inEllipse, inPocket } from '../src/zone/layout.js';
import { setDetailFocus, setDetailRadius, setMeadowShare } from '../src/zone/detail.js';
import { MEADOW_RES, MEADOW_STYLES, meadowStyleOf, type MeadowMap } from '../src/zone/meadow.js';
import { COVER, SCATTER_MASK_SLOTS, ScatterMask, scatterMaskFor } from '../src/zone/scatter.js';
import { TREE_SHAPES, buildTree, buildTussock, grassShapeOf } from '../src/zone/generators/nature.js';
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
    expect(verts).toBeLessThan(520_000);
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

describe('trees and bushes at eye level', () => {
  const box = (g: BufferGeometry, group: number): { min: number; max: number; wide: number } => {
    const p = g.getAttribute('position'); const gr = g.groups.find((x) => x.materialIndex === group)!;
    let min = Infinity; let max = -Infinity; let wide = 0;
    for (let i = gr.start; i < gr.start + gr.count; i++) {
      const v = g.index ? g.index.getX(i) : i;
      min = Math.min(min, p.getY(v)); max = Math.max(max, p.getY(v)); wide = Math.max(wide, Math.hypot(p.getX(v), p.getZ(v)));
    }
    return { min, max, wide };
  };

  it.each(['oak', 'birch', 'pine'] as const)('%s: the crown reaches down the trunk at every tier (no ball or shelf on a bare pole)', (k) => {
    for (const seed of [3, 77, 1204]) {
      const t = buildTree('grove_bark', 'grove_leaf_canopy', TREE_SHAPES[k], seed);
      for (const g of [t.lod0, t.lod1, t.lod2]) {
        const leaf = box(g, t.surfaces.indexOf('grove_leaf_canopy'));
        const trunk = box(g, t.surfaces.indexOf('grove_bark'));
        expect(leaf.min).toBeLessThan(trunk.max * 0.68);
        expect(leaf.max - leaf.min).toBeGreaterThan(leaf.wide * 0.7);
      }
    }
  });

  it('a grass biome grows tussocks of blades, not sheaves of cards', () => {
    const t = buildTussock('tall_grass', 5, grassShapeOf('salt'));
    const n = (g: BufferGeometry): number => g.getAttribute('position').count;
    expect(n(t.lod0)).toBeGreaterThan(n(t.lod1));
    expect(n(t.lod1)).toBeGreaterThan(n(t.lod2));
    const b = box(t.lod0, 0);
    expect(b.max).toBeGreaterThan(0.6);
    expect(b.max).toBeLessThan(1.2);
  });
});

describe('scatter draws the near things first', () => {
  it('the slices of a tier buffer lie nearest the focus first, so near crowns hide the forest behind them', () => {
    const z = builtZone('mire_route');
    setDetailFocus(60, 0);
    setDetailRadius(16);
    const cam = new PerspectiveCamera(44, 1.6); cam.position.set(60, 60, 0); cam.updateMatrixWorld();
    z.updateLod(cam.position, new Group());
    const m = z.instanced.find((x) => x.name.startsWith('ewa:scatter:tree_oak:t1'))!;
    const a = m.instanceMatrix.array as Float32Array;
    const d = (i: number): number => Math.hypot(a[i * 16 + 12]! - 60, a[i * 16 + 14]!);
    const mean = (from: number, to: number): number => { let s = 0; for (let i = from; i < to; i++) s += d(i); return s / (to - from); };
    const q = Math.floor(m.instances / 4);
    expect(q).toBeGreaterThan(5);
    expect(mean(0, q)).toBeLessThan(mean(m.instances - q, m.instances) - 10);
    setDetailRadius(Infinity);
    setDetailFocus(0, 0);
  });
});

describe('terrain layers', () => {
  it('overlap by the band their pixels choose in, and leave no hole (each spot of ground holds the layer its fields name)', () => {
    const z = builtZone('mirevale');
    let over = 0; let samples = 0;
    for (const g of z.geometries.filter((x) => x.getAttribute(TERRAIN_EDGE_ATTRIBUTE) !== undefined).slice(0, 40)) {
      const p = g.getAttribute('position'); const e = g.getAttribute(TERRAIN_EDGE_ATTRIBUTE); const idx = g.index!;
      for (let i = 0; i < idx.count; i += 3 * 11) {
        const v = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)];
        const layer = e.getZ(v[0]!);
        expect(e.getZ(v[1]!)).toBe(layer); expect(e.getZ(v[2]!)).toBe(layer);
        const path = (e.getX(v[0]!) + e.getX(v[1]!) + e.getX(v[2]!)) / 3; const detail = (e.getY(v[0]!) + e.getY(v[1]!) + e.getY(v[2]!)) / 3;
        samples++;
        if (layer === 1) { expect(path).toBeGreaterThan(-EDGE_BAND_M.path - 1e-4); if (path < 0) over++; }
        if (layer >= 2) expect(path).toBeLessThan(EDGE_BAND_M.path + 1e-4);
        if (layer === 2) expect(detail).toBeGreaterThan(-EDGE_BAND_M.detail - 1e-4);
        if (layer === 3) expect(detail).toBeLessThan(EDGE_BAND_M.detail + 1e-4);
        expect(Number.isFinite(p.getY(v[0]!))).toBe(true);
      }
    }
    expect(samples).toBeGreaterThan(1000);
    expect(over).toBeGreaterThan(5);
    // the noise never asks for a layer past the band it was given
    expect(TERRAIN_EDGE.path * 0.8).toBeLessThan(EDGE_BAND_M.path);
    expect(TERRAIN_EDGE.detail * 0.76).toBeLessThanOrEqual(EDGE_BAND_M.detail);
  });
});

describe('the beds of tall grass', () => {
  it.each(['mire_route', 'ash_route', 'tide_route'] as const)('%s: no worn earth breaks through a bed, and the ground there is damp', (id) => {
    const z = builtZone(id);
    let inBed = 0;
    for (const g of z.geometries) {
      const e = g.getAttribute(TERRAIN_EDGE_ATTRIBUTE);
      if (e === undefined) continue;
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i += 3) {
        if (!z.splat.plan.grassPatches.some((q) => inEllipse(q, p.getX(i), p.getZ(i), -0.8))) continue;
        inBed++;
        expect(e.getY(i)).toBeLessThan(-EDGE_BAND_M.detail);
        expect(e.getW(i)).toBeGreaterThan(id === 'tide_route' ? 0.5 : 0.2);
      }
    }
    expect(inBed).toBeGreaterThan(200);
  });

  it('a coast has no layer of its own for worn earth: damp sand, never slabs of rock', () => {
    const p = builtZone('tide_route').palette.terrainLayers;
    expect(p[2]).toBe(p[0]);
  });
});

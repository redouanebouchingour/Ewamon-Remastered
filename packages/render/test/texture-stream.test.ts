/**
 * What a visit downloads (zone/textureStream.ts): the arrival's own regions first, the others as they come near, the fine size only close to the
 * lens, and nothing that nobody wears.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { statSync } from 'node:fs';
import { TEXTURE_STREAM, TextureStream, UNDRAWN, firstSurfaces, surfacesNear, wornIn } from '../src/zone/textureStream.js';
import { buildZone, zoneSurfaces, type ZoneHandleImpl } from '../src/zone/builder.js';
import type { ZoneSpec } from '../src/contracts.js';
import type { SurfaceId } from '../src/materials/surfaces.js';
import { mockLibrary, realSpec } from './zone-helpers.js';

const mb = (ids: readonly SurfaceId[], tier: 'field' | 'hero'): number => {
  let n = 0;
  for (const id of ids) for (const m of ['albedo', 'orm', 'normal']) { try { n += statSync(new URL(`../../client/public/materials/${id}.${tier}_${m}.ktx2`, import.meta.url)).size; } catch { /* no fine size, or no baked files here */ } }
  return n / 1e6;
};
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('Ewa Utopia', () => {
  let spec: ZoneSpec; let h: ZoneHandleImpl;
  const gate = { x: 0, z: 340 };
  beforeAll(async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    spec = realSpec('ewa_utopia');
    h = buildZone(spec, { materials: await mockLibrary(), lighting: null, scene: null });
  }, 120_000);

  it('nothing on the list of what nobody wears is worn; what is not on it yet is little', () => {
    const worn = new Set(wornIn(h).map((w) => w.surface));
    expect(UNDRAWN.ewa_utopia!.filter((s) => worn.has(s))).toEqual([]);
    // a biome that learns a new surface does not have to come here: it only costs its download until somebody adds it to the list
    const forgotten = zoneSurfaces(spec).filter((s) => !worn.has(s) && !UNDRAWN.ewa_utopia!.includes(s)); if (forgotten.length > 0) console.log('not worn, not on the list:', forgotten.join(' '));
    expect(mb(forgotten, 'field')).toBeLessThan(1.5);
  });

  it('the first picture asks for the gate\'s regions, not for the glacier\'s', () => {
    const first = firstSurfaces(spec, gate);
    expect(first).toContain('grove_moss'); expect(first).not.toContain('snow'); expect(first).not.toContain('lava_glow');
    expect(surfacesNear(spec, null, 0).length).toBe(zoneSurfaces(spec).filter((s) => !UNDRAWN.ewa_utopia!.includes(s)).length);
  });

  it('a first visit at the gate, all there is to load at low: less than a third of what it was', async () => {
    const first = firstSurfaces(spec, gate); const got: SurfaceId[] = []; const fine: SurfaceId[] = [];
    const s = new TextureStream(h, { preload: async (l) => { got.push(...l); }, preloadHero: async (l) => { fine.push(...l); } }, first);
    // the first minute: up the road to the fork and back
    for (const z of [347, 330, 300, 270, 240, 207, 240, 300]) for (let i = 0; i < 30; i++) { s.update(500, 0, z, 3, 'low'); await settle(); }
    const now = mb([...first, ...got], 'field') + mb(fine, 'hero'); const was = mb(zoneSurfaces(spec), 'field') + mb(zoneSurfaces(spec), 'hero');
    console.log(`first ${mb(first, 'field').toFixed(1)}, then ${mb(got, 'field').toFixed(1)} (${got.join(' ')}), fine ${mb(fine, 'hero').toFixed(1)} (${fine.join(' ')}) = ${now.toFixed(1)} MB, was ${was.toFixed(1)}`);
    if (was > 0) expect(now / was).toBeLessThan(0.34);
    expect(new Set([...first, ...got]).size).toBe(first.length + got.length);
  });

  it('asking costs next to nothing (a look every 400 ms on the main thread)', () => {
    const s = new TextureStream(h, { preload: async () => {}, preloadHero: async () => {} }, firstSurfaces(spec, gate));
    s.next(0, 300, 3, 'high');
    const t0 = performance.now(); for (let i = 0; i < 50; i++) s.next(-200 + i * 8, 300 - i * 12, 3, 'high');
    const ms = (performance.now() - t0) / 50; console.log(`a look: ${ms.toFixed(2)} ms`);
    expect(ms).toBeLessThan(3);
  });

  it('whoever walks to a region has its pictures before standing in it; from high up nothing fine is asked for', async () => {
    const got = new Set<SurfaceId>(firstSurfaces(spec, gate));
    const s = new TextureStream(h, { preload: async (l) => { for (const x of l) got.add(x); }, preloadHero: async () => {} }, [...got]);
    for (let i = 0; i < 80; i++) { s.update(500, -200, -140, 60, 'low'); await settle(); }
    expect(got.has('snow')).toBe(true); expect(s.fine).toEqual([]);
    for (let i = 0; i < 40; i++) { s.update(500, -250, -260, 2, 'low'); await settle(); }
    expect(s.fine).toContain('snow');
  });
});

describe('every other zone', () => {
  it('has all of its normal size at the first picture; low takes the fine size of the ground only, high of what stands there too', async () => {
    const spec = realSpec('mire_route'); const h = buildZone(spec, { materials: await mockLibrary(), lighting: null, scene: null });
    expect(firstSurfaces(spec, { x: 0, z: 0 })).toEqual(zoneSurfaces(spec));
    const run = async (q: 'low' | 'high'): Promise<readonly SurfaceId[]> => { const s = new TextureStream(h, { preload: async () => {}, preloadHero: async () => {} }, zoneSurfaces(spec)); for (let i = 0; i < 60; i++) { s.update(500, -70, 24, 3, q); await settle(); } return s.fine; };
    const low = await run('low'); const high = await run('high');
    expect(low).toContain('grove_moss'); expect(low).not.toContain('grove_bark'); expect(high).toContain('grove_bark');
    expect(TEXTURE_STREAM.fine.low.solid).toBe(0);
  }, 60_000);
});

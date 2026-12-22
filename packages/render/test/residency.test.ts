/**
 * Creature texture residency, render's half (render IMPLEMENTATION-NOTES Part 9; node, no GPU): three 0.186's `Info`
 * counts each sprite map's level 0 twice (`mipmaps[0]` is level 0) and `infoOvercountBytes` is exactly that surplus, so
 * the corrected §50.2.2 metric reads a creature atlas at its GPU bytes; the pool's overcount follows its loaded sets;
 * `atlasUsers` / `atlasRefs` report binds and samplers, so a released atlas stays while a card samples it and leaves once
 * the card turns away from it.
 */
import { describe, expect, it } from 'vitest';
import Info from 'three/src/renderers/common/Info.js';
import type { Texture } from 'three/webgpu';
import type { SpriteDescriptor } from '../src/contracts.js';
import { infoOvercountBytes, loadAtlasTextures, type AtlasDecoder, type AtlasSet, type AtlasTextures } from '../src/sprites/atlas.js';
import { BillboardPool } from '../src/sprites/billboard.js';

function fakeDecoder(normalScale: 0.5 | 1 = 0.5): AtlasDecoder {
  return {
    decode: async (url) => {
      const lv = /\.m(\d)\./.exec(url);
      const level = lv ? Number(lv[1]) : 0;
      const k = url.includes('.normal.') ? normalScale : 1;
      return { width: (2048 * k) >> level, height: (2048 * k) >> level, close: () => {} };
    },
  };
}

function atlasSet(id: string, normalScale: 0.5 | 1 = 0.5): AtlasSet {
  const m = (k: string) => ({ url: `/c/${id}.${k}.webp`, mips: [1, 2, 3].map((i) => `/c/${id}.${k}.m${i}.webp`) });
  return { id, albedo: m('albedo'), normal: m('normal'), emissive: m('emissive'), size: 2048, normalScale };
}

/** A creature whose front and back live in two atlases. */
function desc(id: string): SpriteDescriptor {
  const f = (x: number, atlas: string) => ({ atlas, rect: [x, 0.5, x + 0.5, 1] as const, px: [x * 2048, 0, 1024, 1024] as const, footV: 0.08, aspect: 1 });
  return { id, front: f(0.5, 'a-035'), back: f(0, 'a-036'), heightM: 1.376, types: ['Dragon'], isAlpha: false };
}

const rectOf = (b: { userDataRecord: { rect: { x: number; y: number; z: number; w: number } } }): number[] => {
  const r = b.userDataRecord.rect;
  return [r.x, r.y, r.z, r.w];
};

/** three's own per-texture count (`Info._getTextureMemorySize`, the one `renderer.info.memory.texturesSize` sums). */
function infoCount(t: AtlasTextures): number {
  const info = new Info() as unknown as { _getTextureMemorySize(t: Texture): number };
  return info._getTextureMemorySize(t.albedo) + info._getTextureMemorySize(t.normal) + info._getTextureMemorySize(t.emissive);
}

describe('the §50.2.2 texture metric reads a sprite atlas at its GPU bytes', () => {
  it('three counts each map\'s level 0 twice; infoOvercountBytes is exactly that surplus (half and full size normals)', async () => {
    const half = await loadAtlasTextures(atlasSet('a-1'), fakeDecoder());
    const full = await loadAtlasTextures(atlasSet('a-2', 1), fakeDecoder(1));
    for (const t of [half, full]) {
      const l0 = t.albedo.image.width * t.albedo.image.height * 4 + t.normal.image.width * t.normal.image.height * 4 + t.emissive.image.width * t.emissive.image.height;
      expect(infoOvercountBytes(t)).toBe(l0);
      expect(infoCount(t)).toBe(t.bytes + l0);                // 1.75 × the four-level chains
      expect(infoCount(t) - infoOvercountBytes(t)).toBe(t.bytes);
    }
    expect(infoCount(half) / half.bytes).toBeCloseTo(1.753, 3);
  });

  it('the pool\'s overcount follows its loaded sets: binds add, releases and dispose take it back to 0', async () => {
    const pool = new BillboardPool({ decoder: fakeDecoder() });
    await pool.bindAtlas(atlasSet('a-035'));
    await pool.bindAtlas(atlasSet('a-036'));
    const one = infoOvercountBytes(await loadAtlasTextures(atlasSet('a-035'), fakeDecoder()));
    expect(pool.infoOvercountBytes()).toBe(2 * one);
    expect(pool.atlasRefs('a-035')).toBe(1);
    pool.releaseAtlas('a-036');
    expect(pool.infoOvercountBytes()).toBe(one);
    // released while loading: disposed on arrival, never counted
    const p = pool.bindAtlas(atlasSet('a-037'));
    pool.releaseAtlas('a-037');
    await p;
    expect(pool.infoOvercountBytes()).toBe(one);
    pool.dispose();
    expect(pool.infoOvercountBytes()).toBe(0);
  });
});

describe('a released atlas and the cards that sample it (client residency)', () => {
  it('stays while a card shows it, leaves once the card turns to its other side, and comes back with a new bind', async () => {
    const pool = new BillboardPool({ decoder: fakeDecoder() });
    await pool.bindAtlas(atlasSet('a-035'));
    await pool.bindAtlas(atlasSet('a-036'));
    const b = pool.acquire(desc('legend:1'));
    expect([pool.atlasUsers('a-035'), pool.atlasUsers('a-036')]).toEqual([1, 0]);
    pool.releaseAtlas('a-035');
    expect(pool.atlasRefs('a-035')).toBe(0);
    expect(pool.stats().atlases).toBe(2);                      // the card still samples it
    b.setFacing('back');
    expect(b.bound).toBe(true);
    expect(rectOf(b)).toEqual([0, 0.5, 0.5, 1]);
    expect([pool.atlasUsers('a-035'), pool.atlasUsers('a-036')]).toEqual([0, 1]);
    expect(pool.stats().atlases).toBe(1);                      // nothing binds or samples it any more
    // back to the released side: hidden until its atlas lands again, then re-pointed once
    b.setFacing('front');
    expect(b.bound).toBe(false);
    await pool.bindAtlas(atlasSet('a-035'));
    expect(b.bound).toBe(true);
    expect(rectOf(b)).toEqual([0.5, 0.5, 1, 1]);
    b.dispose();
    pool.dispose();
  });
});

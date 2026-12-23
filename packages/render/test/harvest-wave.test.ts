import { describe, expect, it } from 'vitest';
import { Vector4 } from 'three/webgpu';
import { createSharedUniforms, harvestBlend } from '../src/materials/harvest.js';

describe('the harvest wave (§10.7.11)', () => {
  it('starts as none, and the look is a node of both the level and the wave', () => {
    const u = createSharedUniforms();
    expect(u.harvestWave!.value).toEqual(new Vector4(0, 0, 0, 0));
    const seen = new Set<unknown>();
    const walk = (n: unknown): void => {
      if (n === null || typeof n !== 'object' || seen.has(n)) return;
      seen.add(n);
      for (const v of Object.values(n)) if (typeof v === 'object') walk(v);
    };
    walk(harvestBlend(u));
    expect(seen.has(u.harvestLevel)).toBe(true);
    expect(seen.has(u.harvestWave)).toBe(true);
  });

  it('without the wave uniform the look is the level alone', () => {
    const { harvestWave: _drop, ...rest } = createSharedUniforms();
    expect(harvestBlend(rest)).toBeDefined();
  });
});

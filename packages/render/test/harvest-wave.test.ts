import { describe, expect, it } from 'vitest';
import { Vector4 } from 'three/webgpu';
import { HARVEST_CIRCLES, HARVEST_CIRCLE_SOFT_M, circleShare, createSharedUniforms, harvestBlend } from '../src/materials/harvest.js';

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

describe('the circles of colour (§10.7.18)', () => {
  it('start as none, and the look reads every one of them', () => {
    const u = createSharedUniforms();
    expect(u.harvestCircles).toHaveLength(HARVEST_CIRCLES);
    const seen = new Set<unknown>();
    const walk = (n: unknown): void => { if (n === null || typeof n !== 'object' || seen.has(n)) return; seen.add(n); for (const v of Object.values(n)) if (typeof v === 'object') walk(v); };
    walk(harvestBlend(u));
    for (const c of u.harvestCircles!) { expect(c.value).toEqual(new Vector4(0, 0, 0, 0)); expect(seen.has(c)).toBe(true); }
  });

  it('give all of the colour inside, none outside, and a soft edge between', () => {
    const c = [{ x: 10, z: 0, r: 26 }, { x: 0, z: 0, r: 0 }];
    expect(circleShare(c, 10, 0)).toBe(1); expect(circleShare(c, 10 + 26 - HARVEST_CIRCLE_SOFT_M, 0)).toBe(1);
    expect(circleShare(c, 10 + 26 - HARVEST_CIRCLE_SOFT_M / 2, 0)).toBeCloseTo(0.5); expect(circleShare(c, 37, 0)).toBe(0);
    expect(circleShare([], 0, 0)).toBe(0); expect(circleShare([{ x: 0, z: 0, r: 0 }], 0, 0)).toBe(0);
  });
});

/** Where a wild battle stands (scene/wildSpot.ts): it stays where it began unless that spot cannot hold the two. */
import { describe, expect, it } from 'vitest';
import { getHeightfield, isWalkable, isWater, sampleHeight, zonePlan, ZONES } from '@ewa/content';
import { arenaOcclusion } from '../src/scene/SceneDirector';
import { SPOT, pickWildSpot, spotCost } from '../src/scene/wildSpot';
import type { SpotGround } from '../src/scene/wildSpot';

const flat: SpotGround = { sample: () => 0, blocked: () => false };

describe('the spot of a wild battle', () => {
  it('open, level ground: right where it began, with the player\'s own heading', () => {
    for (const h of [0, 1, 2, 3]) expect(pickWildSpot(flat, 4, -7, h, arenaOcclusion)).toEqual({ x: 4, z: -7, heading: h });
    expect(pickWildSpot(null, 1, 2, 5, arenaOcclusion)).toEqual({ x: 1, z: 2, heading: 1 });
  });
  it('a slope: the two stand across it, not one above the other', () => {
    const hill: SpotGround = { ...flat, sample: (x, z) => (x + z) * 0.35 };
    const cost = (h: number): number => spotCost(hill, 0, 0, h, Infinity, false, arenaOcclusion);
    const worst = [0, 1, 2, 3].reduce((a, b) => (cost(b) > cost(a) ? b : a));
    const s = pickWildSpot(hill, 0, 0, worst, arenaOcclusion);
    expect(s.heading).not.toBe(worst);
    expect(spotCost(hill, s.x, s.z, s.heading, Infinity, false, arenaOcclusion)).toBeLessThan(cost(worst));
  });
  it('a wall: a few steps aside, never farther than allowed', () => {
    const wall: SpotGround = { ...flat, blocked: (x) => x > 0.5 };
    const s = pickWildSpot(wall, 0, 0, 0, arenaOcclusion);
    expect(Math.hypot(s.x, s.z)).toBeLessThanOrEqual(SPOT.reachM + 1e-9);
    expect(spotCost(wall, s.x, s.z, s.heading, Infinity, false, arenaOcclusion)).toBeLessThan(spotCost(wall, 0, 0, 0, Infinity, false, arenaOcclusion));
  });
  it('a battle begun on the water stays on the water', () => {
    const lake: SpotGround = { ...flat, onWater: (x) => x < 3, passable: (x) => x >= 3 };
    const s = pickWildSpot(lake, 0, 0, 0, arenaOcclusion);
    expect(spotCost(lake, s.x, s.z, s.heading, Infinity, true, arenaOcclusion)).toBeLessThan(SPOT.water);
  });

  it('in the tall grass of every zone the two stand on open ground, near level', () => {
    let n = 0; let bad = 0;
    for (const z of ZONES) {
      if (z.encounterTable === null || z.kind === 'wild') continue;
      const h = getHeightfield(z.id); const half = h.size / 2;
      const g: SpotGround = { sample: (x, y) => sampleHeight(h, x, y), blocked: (x, y) => !isWalkable(h, x, y) && !isWater(h, x, y), onWater: (x, y) => isWater(h, x, y) && !isWalkable(h, x, y) };
      for (const e of zonePlan(z.id).grassPatches) for (let i = 0; i < 6; i++) {
        const r = Math.sqrt((i + 0.5) / 6) * 0.85; const x = e.x + Math.cos(i * 2.4) * r * Math.min(e.rx, e.rz); const y = e.z + Math.sin(i * 2.4) * r * Math.min(e.rx, e.rz);
        if (!isWalkable(h, x, y)) continue;
        n++;
        const s = pickWildSpot(g, x, y, i & 3, arenaOcclusion, half);
        if (spotCost(g, s.x, s.z, s.heading, half, false, arenaOcclusion) > SPOT.water) bad++;
      }
    }
    expect(n).toBeGreaterThan(200);
    expect(bad / n).toBeLessThan(0.02);
  }, 60_000);
});

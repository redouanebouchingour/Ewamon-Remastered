/**
 * Ewa Utopia's traversal layer (SPEC §3.22, `data/utopiaTravel.ts`): the camps fast travel reaches and the raid dens. A
 * layer of its own: nothing here moves the zone's heightfield.
 */
import { describe, expect, it } from 'vitest';
import {
  ALL_RAID_DENS, CAMP_FIND_M, FLAG_IDS, RAID_HOTSPOTS, SPECIES, UTOPIA_CAMPS, UTOPIA_DENS, getZoneSurface, isWalkable, reachFromSpawn, regionAt,
  utopiaCamp, utopiaCampFlag,
} from '../src/index';
import { UTOPIA_SCULPT } from '../src/data/utopiaSculpt';

const h = getZoneSurface('ewa_utopia').heightfield;
const reach = reachFromSpawn('ewa_utopia');
const reached = (x: number, z: number): boolean => reach[Math.round((z - h.originZ) / h.step) * h.res + Math.round((x - h.originX) / h.step)] === 1;

describe('Ewa Utopia camps', () => {
  it('names the four campfires of the sculpt, each with a landing beside it on ground the gate reaches', () => {
    const fires = (UTOPIA_SCULPT.props ?? []).filter((p) => p.kind === 'campfire');
    expect(UTOPIA_CAMPS).toHaveLength(4);
    expect(fires).toHaveLength(4);
    for (const c of UTOPIA_CAMPS) {
      expect(fires.some((f) => f.x === c.x && f.z === c.z), c.id).toBe(true);
      expect(Math.hypot(c.land.x - c.x, c.land.z - c.z)).toBeLessThan(CAMP_FIND_M);
      expect(isWalkable(h, c.land.x, c.land.z), c.id).toBe(true);
      expect(reached(c.land.x, c.land.z), c.id).toBe(true);
    }
  });

  it('each camp has a registered server flag and is found by id', () => {
    for (const c of UTOPIA_CAMPS) {
      expect(FLAG_IDS.has(utopiaCampFlag(c.id))).toBe(true);
      expect(utopiaCamp(c.id)).toBe(c);
    }
    expect(utopiaCamp('nowhere')).toBeNull();
  });
});

describe('Ewa Utopia raid dens', () => {
  it('eight dens of their own (the routes keep their eight), each a non-legendary final giant in a different region', () => {
    expect(UTOPIA_DENS).toHaveLength(8);
    expect(RAID_HOTSPOTS).toHaveLength(8);
    expect(ALL_RAID_DENS).toEqual([...RAID_HOTSPOTS, ...UTOPIA_DENS]);
    const regions = new Set<string>();
    for (const d of UTOPIA_DENS) {
      const sp = SPECIES.find((x) => x.id === d.boss.species)!;
      expect(sp.legendary, d.id).toBe(false);
      expect(sp.evolution, d.id).toBeNull();
      expect(d.boss.level).toBeGreaterThanOrEqual(60);
      expect(d.minBadges).toBe(4);
      regions.add(regionAt('ewa_utopia', d.x, d.z)!.id);
    }
    expect(regions.size).toBe(8);
  });

  it('one den is lit at a time: the windows never overlap and open every three hours', () => {
    const starts = UTOPIA_DENS.map((d) => d.window.utcHour).sort((a, b) => a - b);
    for (let i = 1; i < starts.length; i++) expect(starts[i]! - starts[i - 1]!).toBe(3);
    for (const d of UTOPIA_DENS) expect(d.window.minutes).toBeLessThan(180);
  });
});

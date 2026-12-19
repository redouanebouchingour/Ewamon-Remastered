/**
 * Ewa Utopia's traversal layer (SPEC §3.22, `data/utopiaTravel.ts`): the camps fast travel reaches. A layer of its own:
 * nothing here moves the zone's heightfield.
 */
import { describe, expect, it } from 'vitest';
import {
  CAMP_FIND_M, FLAG_IDS, UTOPIA_CAMPS, getZoneSurface, isWalkable, reachFromSpawn, utopiaCamp, utopiaCampFlag,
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

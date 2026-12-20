/**
 * Ewa Utopia's traversal layer (SPEC §3.22, `data/utopiaTravel.ts`): the camps fast travel reaches and the raid dens. A
 * layer of its own: nothing here moves the zone's heightfield.
 */
import { describe, expect, it } from 'vitest';
import {
  ALL_RAID_DENS, CAMP_FIND_M, FLAG_IDS, RAID_HOTSPOTS, SPECIES, UPDRAFT, UTOPIA_CAMPS, UTOPIA_DENS, UTOPIA_UPDRAFTS, getZoneSurface, isWalkable,
  RIDEABLE_SPECIES, canRideSpecies, hasTrails, onTrail, reachFromSpawn, regionAt, updraftFlightMs, updraftHeading, updraftPose, utopiaCamp, utopiaCampFlag, utopiaUpdraft,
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

describe('Ewa Utopia updrafts', () => {
  it('columns on the Thunderhead plateau and the Mirrorlake shore carry a trainer to the Skywell isles; the walk reaches every landing', () => {
    expect(UTOPIA_UPDRAFTS.map((u) => regionAt('ewa_utopia', u.x, u.z)!.id)).toEqual(expect.arrayContaining(['thunderhead', 'mirrorlake']));
    for (const u of UTOPIA_UPDRAFTS) {
      expect(['skywell', 'grove']).toContain(regionAt('ewa_utopia', u.to.x, u.to.z)!.id);
      expect(u.to.z).toBeLessThan(-290); // across the Skywell chasm, on the north isles
      for (const [x, z] of [[u.x, u.z], [u.to.x, u.to.z]] as const) {
        expect(isWalkable(h, x, z), u.id).toBe(true);
        expect(reached(x, z), u.id).toBe(true);
      }
      expect(utopiaUpdraft(u.id)).toBe(u);
    }
    expect(utopiaUpdraft('nowhere')).toBeNull();
  });

  it('a flight rises up the column, then glides onto the landing; its length is bounded', () => {
    for (const u of UTOPIA_UPDRAFTS) {
      const ms = updraftFlightMs(u);
      expect(ms).toBeGreaterThanOrEqual(UPDRAFT.riseMs + UPDRAFT.glideMinMs);
      expect(ms).toBeLessThanOrEqual(UPDRAFT.riseMs + UPDRAFT.glideMaxMs);
      const p = { x: 0, y: 0, z: 0, heading: 0 };
      updraftPose(u, 0, 2, 9, p);
      expect([p.x, p.y, p.z]).toEqual([u.x, 2, u.z]);
      let last = p.y;
      for (let t = 100; t < UPDRAFT.riseMs; t += 100) {
        updraftPose(u, t, 2, 9, p);
        expect(p.y).toBeGreaterThan(last);
        expect(Math.hypot(p.x - u.x, p.z - u.z)).toBeLessThanOrEqual(UPDRAFT.spiralM + 1e-9);
        last = p.y;
      }
      updraftPose(u, UPDRAFT.riseMs, 2, 9, p);
      expect(p.y).toBeCloseTo(2 + UPDRAFT.peakM, 6);
      expect(p.heading).toBeCloseTo(updraftHeading(u), 9);
      updraftPose(u, ms, 2, 9, p);
      expect(p.x).toBeCloseTo(u.to.x, 9);
      expect(p.z).toBeCloseTo(u.to.z, 9);
      expect(p.y).toBeCloseTo(9, 9);
    }
  });
});

describe('Ewa Utopia riding and trails', () => {
  it('the rideable species are big non-legendary finals; a small one is not', () => {
    expect(RIDEABLE_SPECIES.length).toBeGreaterThanOrEqual(10);
    for (const id of RIDEABLE_SPECIES) {
      const sp = SPECIES.find((x) => x.id === id)!;
      expect(sp, id).toBeDefined();
      expect(sp.legendary).toBe(false);
      expect(sp.evolution).toBeNull();
      expect(sp.heightM).toBeGreaterThanOrEqual(1.5);
      expect(canRideSpecies(id)).toBe(true);
    }
    expect(canRideSpecies('bramblecub')).toBe(false);
  });

  it('the trails are the sculpt roads and paths (plus their verge); only a wild zone has them', () => {
    expect(hasTrails('ewa_utopia')).toBe(true);
    expect(hasTrails('mire_route')).toBe(false);
    expect(onTrail('mire_route', 50, 50)).toBe(true);
    expect(onTrail('ewa_utopia', 0, 300)).toBe(true);      // the gate road
    expect(onTrail('ewa_utopia', 0, -30)).toBe(true);      // the causeway
    expect(onTrail('ewa_utopia', 3.2, 280)).toBe(true);    // within its 2 m half-width and the 1.5 m verge
    expect(onTrail('ewa_utopia', 5, 280)).toBe(false);
    expect(onTrail('ewa_utopia', 200, 300)).toBe(false);   // the meadow
    expect(onTrail('ewa_utopia', 999, 0)).toBe(false);
  });
});


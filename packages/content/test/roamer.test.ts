/**
 * The season's roamer (roamer.ts) and a trainer's own trail of it (roamerTrail.ts, SPEC §3.32): one species a season, in turn, that the
 * world already holds; every route has a trail for everybody, on ground they can reach and see, each track near the last and pointing
 * at the next; two trainers never share one; every tale fits the box it is read in.
 */
import { describe, expect, it } from 'vitest';
import { BADGE_ORDER, LEGENDARY_STATICS, ROAMERS, ROAMER_TALES, ROAMER_TRAIL, ROAM_ZONES, getHeightfield, interiorAt, isWalkable, isWater, reachFromSpawn, roamerOf, roamerTrail, trailMends, trailZone, windOf, zone } from '../src/index';
import type { ZoneId } from '../src/index';

const SIX = BADGE_ORDER.slice(0, 6);
const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('the roaming legendary', () => {
  it('each season has its roamer, in turn, and the world already holds it', () => {
    expect([1, 2, 3, 4].map(roamerOf)).toEqual([ROAMERS[0], ROAMERS[1], ROAMERS[2], ROAMERS[0]]);
    expect(roamerOf(0)).toBe(ROAMERS[ROAMERS.length - 1]);
    const statics = new Set(LEGENDARY_STATICS.map((s) => s.species));
    for (const r of ROAMERS) expect(statics.has(r)).toBe(true);
  });

  it('leads over every open route before one comes back, never the same twice running, never through a gate that is shut', () => {
    for (let p = 0; p < 40; p++) {
      const open = ROAM_ZONES.filter((z) => { const g = zone(z as ZoneId).gate; return g === null || SIX.includes(g); });
      const legs = Array.from({ length: open.length * 3 }, (_v, i) => trailZone(id(p), 4, i, SIX));
      expect(new Set(legs.slice(0, open.length)).size).toBe(open.length);
      legs.forEach((z, i) => { expect(open).toContain(z); if (i > 0) expect(z).not.toBe(legs[i - 1]); });
    }
    expect(new Set(Array.from({ length: 80 }, (_v, p) => trailZone(id(p), 4, 0, BADGE_ORDER))).size).toBe(ROAM_ZONES.length);
  });

  it('every trail lies on ground the road leads to, dry and in the open, one track in sight of the next', () => {
    let far = 0; let shut = 0; let legs = 0;
    for (const z of ROAM_ZONES as readonly ZoneId[]) {
      const h = getHeightfield(z); const reach = reachFromSpawn(z);
      for (let p = 0; p < 12; p++) {
        const t = roamerTrail(id(p), 2, p % 3, z);
        expect(roamerTrail(id(p), 2, p % 3, z)).toEqual(t);
        const all = [...t.tracks, t.lair];
        expect(all).toHaveLength(ROAMER_TRAIL.tracks + 1);
        all.forEach((s, i) => {
          const where = `${z} ${p} ${i}`;
          expect(isWalkable(h, s.x, s.z) && !isWater(h, s.x, s.z), where).toBe(true);
          expect(reach[Math.round((s.z - h.originZ) / h.step) * h.res + Math.round((s.x - h.originX) / h.step)], where).toBe(1);
          expect(interiorAt(z, s.x, s.z), where).toBeNull();
          if (i === 0) return;
          const from = all[i - 1]!; const d = Math.hypot(s.x - from.x, s.z - from.z);
          expect(d, where).toBeGreaterThan(8); far = Math.max(far, d);
          // no cliff in between: straight from one to the next is ground, but for a rock on a narrow route
          for (let k = 1; k < d * 2; k++) if (!isWalkable(h, from.x + ((s.x - from.x) * k) / (d * 2), from.z + ((s.z - from.z) * k) / (d * 2))) shut++;
          legs++;
          expect(Math.cos(from.yaw - Math.atan2(s.x - from.x, s.z - from.z)), where).toBeCloseTo(1, 6);
        });
      }
    }
    expect(far).toBeLessThan(120);
    expect(shut / legs).toBeLessThan(0.5);
    expect(roamerTrail(id(1), 2, 0, 'mire_route')).not.toEqual(roamerTrail(id(2), 2, 0, 'mire_route'));
  });

  it('keeps what was done to it, comes back whole after a fall, and is never found on its last breath', () => {
    expect([100, 60, 3, 0].map(trailMends)).toEqual([100, 75, ROAMER_TRAIL.least + ROAMER_TRAIL.mends, 100]);
  });

  it('says which way the tracks go, and tells its tale in lines that fit', () => {
    expect([0, Math.PI / 2, Math.PI, -Math.PI / 2, -Math.PI, Math.PI / 4].map(windOf)).toEqual(['south', 'east', 'north', 'west', 'north', 'south-east']);
    for (const r of ROAMERS) {
      const t = ROAMER_TALES[r]!;
      for (const l of [...t.tracks, t.near, t.rumour('Hollow Road')]) { expect(l.length, l).toBeLessThanOrEqual(150); expect(l).not.toContain(String.fromCharCode(0x2014)); }
    }
  });
});

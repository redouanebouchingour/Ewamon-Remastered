/**
 * The Giant Den's plan and chamber floors (content giantDen.ts, denFloor.ts): the week's legend, the forks' giants
 * (distinct, two types a fork), the den ids, and a chamber floor through every zone accessor like a dream floor.
 */
import { describe, expect, it } from 'vitest';
import {
  DEN_GIANTS,
  DEN_LEGENDS,
  DREAM_BOSS_POINT,
  GIANT_DEN,
  arrivalPoint,
  createContentIndex,
  denFloorBuild,
  denKeyOf,
  denLegend,
  denPlan,
  denWeek,
  denWeekStartMs,
  denZoneId,
  dreamFloorProblems,
  encounterTableFor,
  getZoneSurface,
  harvestStateFor,
  interiorsFor,
  isDenZoneId,
  isDreamZoneId,
  parseDenZoneId,
  setPieceFor,
  staticsFor,
  zone,
} from '../src/index';

const content = createContentIndex();

describe('giant den plan', () => {
  it('legends are the eleven legendaries, giants fully evolved and never legendary', () => {
    expect(DEN_LEGENDS).toHaveLength(11);
    for (const id of DEN_LEGENDS) expect(content.species(id).legendary).toBe(true);
    for (const id of DEN_GIANTS) {
      const s = content.species(id);
      expect(s.legendary).toBe(false);
      expect(s.evolution).toBeNull();
    }
  });

  it('the legend changes every Monday 00:00 UTC and cycles', () => {
    const mon = Date.UTC(2026, 11, 14);   // a Monday
    expect(denWeek(mon)).toBe(denWeek(mon + 6 * 86_400_000 + 86_399_999));
    expect(denWeek(mon - 1)).toBe(denWeek(mon) - 1);
    expect(denWeekStartMs(denWeek(mon))).toBe(mon);
    expect(denLegend(0)).toBe(DEN_LEGENDS[0]);
    expect(denLegend(DEN_LEGENDS.length + 3)).toBe(DEN_LEGENDS[3]);
  });

  it('a run: three forks of two distinct giants of two types, levels by depth, the legend last', () => {
    for (const seed of [0, 7, 0xdeadbeef]) {
      const p = denPlan(denKeyOf(seed), 5);
      expect(p).toEqual(denPlan(denKeyOf(seed), 5));
      expect(p.forks).toHaveLength(GIANT_DEN.forks);
      const all = p.forks.flatMap((f) => f.map((t) => t.species));
      expect(new Set(all).size).toBe(all.length);
      p.forks.forEach(([a, b], i) => {
        expect(a.type).not.toBe(b.type);
        expect(a.level).toBe(GIANT_DEN.bossLevels[i]);
        expect(a.type).toBe(content.species(a.species).types[0]);
      });
      expect(p.legend).toEqual({ species: denLegend(5), type: content.species(denLegend(5)).types[0], level: GIANT_DEN.legendLevel });
      expect(p.chambers).toEqual([0, 1, 2, 3].map((c) => denZoneId(p.key, c)));
    }
    expect(() => denPlan('XYZ', 0)).toThrow(RangeError);
  });

  it('den ids', () => {
    const id = denZoneId('0a1b2c3d', 2);
    expect(id).toBe('den_0a1b2c3d_2');
    expect(isDenZoneId(id)).toBe(true);
    expect(isDreamZoneId(id)).toBe(false);
    expect(parseDenZoneId(id)).toEqual({ key: '0a1b2c3d', chamber: 2 });
    expect(parseDenZoneId('den_0a1b2c3d_4')).toBeNull();
    expect(() => denZoneId('0a1b2c3d', 4)).toThrow(RangeError);
    expect(denKeyOf(0xdeadbeef)).toBe('deadbeef');
    expect(denKeyOf(1)).toBe('00000001');
  });
});

describe('a den chamber floor', () => {
  it('resolves through every zone accessor; the boss point is reachable', () => {
    const id = denZoneId(denKeyOf(42), 3);
    const b = denFloorBuild(id);
    expect(b.problems).toEqual([]);
    expect(b.fallback).toBe(false);
    expect(dreamFloorProblems(b.zone, b.surface)).toEqual([]);
    expect(zone(id).name).toBe('The Legend’s Hollow');
    expect(zone(id).spawn).toEqual({ x: 0, z: -70 });
    expect(getZoneSurface(id)).toBe(b.surface);
    expect(encounterTableFor(id)).toBeNull();
    expect(setPieceFor(id)).toBe('rift_maw');
    expect(harvestStateFor(id, new Set())).toBe('thinning');
    expect(interiorsFor(id)).toEqual([]);
    expect(staticsFor(id)).toEqual([]);
    expect(arrivalPoint(id).zoneId).toBe(id);
    expect(DREAM_BOSS_POINT).toEqual({ x: 0, z: 12 });
  });

  it('is pure from the id and differs between runs', () => {
    const a = denFloorBuild(denZoneId(denKeyOf(1), 0));
    const b = denFloorBuild(denZoneId(denKeyOf(2), 0));
    expect(JSON.stringify(a.sculpt)).not.toBe(JSON.stringify(b.sculpt));
    expect(a.zone.layoutSeed).not.toBe(b.zone.layoutSeed);
  });
});

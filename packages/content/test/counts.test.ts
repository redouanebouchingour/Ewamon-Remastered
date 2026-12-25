import { describe, expect, it } from 'vitest';
import { TYPE_NAMES } from '@ewa/core';
import {
  ABILITIES,
  BATTLE_PASS,
  BODIES,
  CONSUMABLES,
  DAILY_SWARMS,
  ENCOUNTER_TABLES,
  ITEMS,
  LEAGUE,
  LEGENDARY_STATICS,
  MOVES,
  ORBS,
  QUESTS,
  RAID_HOTSPOTS,
  SEASONAL_EVENTS,
  SPECIES,
  STORY,
  TALES,
  TYPE_CHART,
  ZONES,
  ZONE_ORDER,
  getHeightfield,
} from '../src/index';

describe('counts', () => {
  it('187 species with dense dex numbers', () => {
    expect(SPECIES.length).toBe(187);
    const dex = SPECIES.map((s) => s.dexNumber).sort((a, b) => a - b);
    expect(dex).toEqual(Array.from({ length: 187 }, (_, i) => i + 1));
    expect(SPECIES.filter((s) => s.legendary).length).toBe(16);
  });
  it('201 moves (193 legacy - Cosmic Pyre, Sparking Grace + Hollow Crescent, Vendetta Volley, Crimson Lotus Prison, Cosmic Convergence, Comet Tap, Demon Lord\'s Descent, Thermal Shock, Chainbreaker, Fourfold Halo, Soulchain), 32 abilities, 17 items, 10 orbs, 23 consumables', () => {
    expect(MOVES.length).toBe(201);
    expect(ABILITIES.length).toBe(32);
    expect(ITEMS.length).toBe(17);
    expect(ORBS.length).toBe(10);
    expect(CONSUMABLES.length).toBe(23);
  });
  it('19 types and a chart row for each', () => {
    expect(TYPE_NAMES.length).toBe(19);
    expect(Object.keys(TYPE_CHART).sort()).toEqual([...TYPE_NAMES].sort());
  });
  it('22 zones in ZONE_ORDER (21 + Ewa Utopia)', () => {
    expect(ZONES.length).toBe(22);
    expect(ZONES.map((z) => z.id)).toEqual([...ZONE_ORDER]);
  });
  it('15 encounter tables, 10 statics, 12 league, 18 story quests + 46 achievements + the First Day checklist, ≥ 24 beats (34), live-ops 4/7/8, 100 battle-pass levels', () => {
    expect(ENCOUNTER_TABLES.length).toBe(15);
    expect(LEGENDARY_STATICS.length).toBe(10);
    expect(LEAGUE.length).toBe(12);
    const tale = new Set(TALES.map((t) => t.id));
    expect(QUESTS.filter((q) => (q.kind ?? 'story') === 'story' && !tale.has(q.id)).length).toBe(18);
    expect(QUESTS.filter((q) => tale.has(q.id)).length).toBe(6);
    expect(QUESTS.filter((q) => q.kind === 'checklist').length).toBe(1);
    expect(QUESTS.filter((q) => q.kind === 'achievement').length).toBe(46);
    expect(STORY.length).toBeGreaterThanOrEqual(24);
    expect(STORY.length).toBe(34);
    expect(SEASONAL_EVENTS.length).toBe(4);
    expect(DAILY_SWARMS.length).toBe(7);
    expect(RAID_HOTSPOTS.length).toBe(8);
    expect(BATTLE_PASS.length).toBe(100);
    expect(BODIES.length).toBeGreaterThanOrEqual(10);
  });
  it('22 heightfields build, one per zone, with the §3.11 resolutions', () => {
    const res = { town: 321, route: 481, story: 401, wild: 769 } as const;
    let n = 0;
    for (const z of ZONES) {
      const h = getHeightfield(z.id);
      expect(h.zoneId).toBe(z.id);
      expect(h.res).toBe(res[z.kind]);
      expect(h.heights.length).toBe(h.res * h.res);
      n++;
    }
    expect(n).toBe(22);
  });
});

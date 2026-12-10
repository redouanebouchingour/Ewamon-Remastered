/**
 * The Dreamrift (`.design/dreamrift.md` §3): ids, the day plan, the generated floors through the zone pipeline, the
 * relics, and the authored zones left exactly as they were.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { formsOf } from '@ewa/core';
import { describe, expect, it } from 'vitest';
import {
  DREAMRIFT,
  DREAMRIFT_FIRST_DAY,
  DREAM_BOSS_POINT,
  DREAM_CACHES,
  DREAM_FLOOR_ATTEMPTS,
  DREAM_HELD_RELICS,
  DREAM_RELICS,
  DREAM_UNNAMED_NAMES,
  LOOKS,
  SET_PIECE_BY_ZONE,
  SPECIES,
  TrainerDefSchema,
  ZONES,
  arrivalPoint,
  buildZoneSurface,
  createContentIndex,
  draftDreamFloor,
  dreamFloorBuild,
  dreamFloorProblems,
  dreamSculpt,
  dreamZone,
  dreamZoneId,
  dreamriftDay,
  dreamriftDayAfter,
  dreamriftDayKey,
  dreamriftDayStartMs,
  dreamriftNumber,
  encounterTable,
  encounterTableFor,
  generateDreamFloor,
  getHeightfield,
  getZoneSurface,
  harvestStateFor,
  interiorAt,
  interiorsFor,
  isDreamZoneId,
  parseDreamZoneId,
  reachableWithin,
  setPieceFor,
  staticsFor,
  walkableComponent,
  walkableRatio,
  zone,
  zonePlan,
} from '../src/index';
import type { HeightfieldJson, ZoneDef, ZoneId } from '../src/index';
import { SCULPTS } from '../src/data/sculpts';

const SPECIES_BY_ID = new Map(SPECIES.map((s) => [s.id, s]));
const DAYS = 120;
const BUDGET_MS = 400;

/** Every point a floor must reach, checked here independently of the generator's own validation. */
function unreachable(z: ZoneDef): string[] {
  const s = getZoneSurface(z.id);
  const h = s.heightfield;
  const reach = walkableComponent(h, z.spawn.x, z.spawn.z);
  const out: string[] = [];
  const at = (what: string, x: number, zz: number): void => { if (!reachableWithin(h, reach, x, zz, 3)) out.push(`${what} (${x}, ${zz})`); };
  at('spawn', z.spawn.x, z.spawn.z);
  for (const t of z.trainers) at(t.id, t.x, t.z);
  for (const i of z.items) at(i.id, i.x, i.z);
  for (const l of z.lore) at(l.id, l.x, l.z);
  for (const w of z.warps) at(w.id, w.x, w.z);
  for (const g of s.plan.grassPatches) at('grass', g.x, g.z);
  if (z.warps.length === 0) at('boss', DREAM_BOSS_POINT.x, DREAM_BOSS_POINT.z);
  return out;
}

describe('Dreamrift ids', () => {
  it('formats, tests and parses dream zone ids', () => {
    const id = dreamZoneId('2026-12-10', 2);
    expect(id).toBe('dream_20261210_2');
    expect(isDreamZoneId(id)).toBe(true);
    expect(parseDreamZoneId(id)).toEqual({ dayKey: '2026-12-10', floor: 2 });
    expect(isDreamZoneId('mirevale')).toBe(false);
    expect(isDreamZoneId('dream_20261210_4')).toBe(false);
    expect(parseDreamZoneId('mirevale')).toBeNull();
    expect(parseDreamZoneId('dream_20261332_0')).toBeNull();   // a dream shape, not a date
    expect(() => dreamZoneId('2026-12-1', 0)).toThrow(RangeError);
    expect(() => dreamZoneId('2026-12-10', 4)).toThrow(RangeError);
  });

  it('numbers the days from the first dream and keys them in UTC', () => {
    expect(dreamriftNumber(DREAMRIFT_FIRST_DAY)).toBe(1);
    expect(dreamriftNumber('2026-12-11')).toBe(2);
    expect(dreamriftNumber('2027-12-10')).toBe(366);
    expect(dreamriftDayKey(Date.UTC(2026, 11, 10, 23, 59, 59))).toBe('2026-12-10');
    expect(dreamriftDayKey(Date.UTC(2026, 11, 11))).toBe('2026-12-11');
    expect(dreamriftDayStartMs('2028-02-29')).toBe(Date.UTC(2028, 1, 29));
    expect(dreamriftDayAfter('2028-02-28', 1)).toBe('2028-02-29');
    expect(dreamriftDayAfter('2026-12-31', 1)).toBe('2027-01-01');
    for (let ms = Date.UTC(2020, 0, 1), k = 0; k < 4000; k++, ms += 86_400_000) expect(dreamriftDayKey(ms)).toBe(new Date(ms).toISOString().slice(0, 10));
  });

  it('unknown zones still throw; malformed dream ids throw as unknown zones', () => {
    const bad = 'nowhere' as ZoneId;
    const badDream = 'dream_20261332_0' as ZoneId;
    for (const id of [bad, badDream]) {
      expect(() => zone(id), id).toThrow(RangeError);
      expect(() => getZoneSurface(id), id).toThrow(RangeError);
      expect(() => encounterTableFor(id), id).toThrow(RangeError);
      expect(() => arrivalPoint(id), id).toThrow(RangeError);
      expect(() => harvestStateFor(id, new Set()), id).toThrow(RangeError);
      expect(() => setPieceFor(id), id).toThrow(RangeError);
      expect(() => interiorsFor(id), id).toThrow(RangeError);
    }
    expect(() => encounterTable('enc_nowhere')).toThrow(RangeError);
  });
});

describe('the day plan', () => {
  it('is deterministic: the same day plans the same dream after the memo forgets it', () => {
    const first = JSON.stringify(dreamriftDay('2027-01-01'));
    for (let i = 0; i < 20; i++) dreamriftDay(dreamriftDayAfter('2030-01-01', i));   // evict it
    expect(JSON.stringify(dreamriftDay('2027-01-01'))).toBe(first);
  });

  it('different days dream differently', () => {
    const plans = Array.from({ length: 14 }, (_, i) => dreamriftDay(dreamriftDayAfter(DREAMRIFT_FIRST_DAY, i)));
    const keys = new Set(plans.map((d) => `${d.title}|${d.floors.map((f) => f.source).join(',')}|${d.boss.species}`));
    expect(keys.size).toBeGreaterThan(10);
  });

  it(`${DAYS} days: sources, pools, echoes, relics, caches and the boss are valid`, () => {
    let legendary = 0;
    let masked = 0;
    const unnamedWithBands: string[] = [];
    for (let i = 0; i < DAYS; i++) {
      const day = dreamriftDay(dreamriftDayAfter(DREAMRIFT_FIRST_DAY, i));
      expect(day.number).toBe(i + 1);
      expect(day.title).toMatch(/Dream of \S.* and \S/);
      expect(day.floors).toHaveLength(DREAMRIFT.floors);
      const boss = SPECIES_BY_ID.get(day.boss.species)!;
      expect(formsOf(boss).some((f) => f.kind === 'majin'), day.boss.species).toBe(true);
      expect(day.boss.level).toBe(55);
      if (boss.legendary) legendary++;
      const strata = day.floors.filter((f) => !f.deep);
      masked += strata.filter((f) => f.source === 'celestial_spire' || f.source === 'umbral_observatory' || f.source === 'solenne').length;
      const sources = strata.map((f) => ZONES.find((z) => z.id === f.source)!);
      expect(new Set(sources.map((s) => s.id)).size).toBe(3);
      expect(sources.some((s) => s.id === 'the_rift')).toBe(false);
      expect(sources.filter((s) => s.kind === 'town').length).toBeLessThanOrEqual(1);
      expect(new Set(sources.map((s) => s.biome)).size).toBe(3);
      const relics = strata.flatMap((f) => f.relics);
      expect(new Set(relics).size).toBe(9);
      for (const f of day.floors) {
        expect(f.zoneId).toBe(dreamZoneId(day.dayKey, f.index));
        expect(new Set(f.caches).size).toBe(2);
        for (const c of f.caches) expect(DREAM_CACHES.some((x) => x.id === c)).toBe(true);
        if (f.deep) {
          expect(f).toMatchObject({ index: 3, source: null, biome: 'rift', palette: 'rift_rift', pool: [], echoes: [], relics: [], encounterTable: null });
          continue;
        }
        expect(f.pool.length).toBeGreaterThan(0);
        expect(f.pool.length).toBeLessThanOrEqual(12);
        expect(new Set(f.pool).size).toBe(f.pool.length);
        for (const sp of f.pool) expect(SPECIES_BY_ID.has(sp), sp).toBe(true);
        expect(f.encounterTable!.id).toBe(`enc_${f.zoneId}`);
        for (const sl of f.encounterTable!.slots) expect([sl.levelMin, sl.levelMax]).toEqual([...f.levels]);
        expect(f.relics).toHaveLength(3);
        for (const r of f.relics) expect(DREAM_RELICS.some((x) => x.id === r)).toBe(true);
        expect(f.echoes.map((e) => e.team.length)).toEqual([2, 3, 3]);
        for (const e of f.echoes) {
          expect(TrainerDefSchema.safeParse(e).success, e.id).toBe(true);
          expect(e.name.startsWith('Echo of ')).toBe(true);
          // no spoilers: never the Provision's named faces, the Wardens or the Champion
          for (const n of DREAM_UNNAMED_NAMES) expect(e.name, `${e.id} is ${e.name}`).not.toContain(n);
          if (/Echo of an? /.test(e.name) && e.bands !== undefined) unnamedWithBands.push(e.id);
          expect(LOOKS).toContain(e.look);
          expect(e).toMatchObject({ reward: 0, rematchDays: null });
          for (const m of e.team) {
            expect(SPECIES_BY_ID.has(m.species), m.species).toBe(true);
            expect(m.level).toBe(f.levels[1]);
          }
        }
      }
    }
    // strangers (the masked faces among them) carry no bands; the sweep met masked sources
    expect(unnamedWithBands).toEqual([]);
    expect(masked).toBeGreaterThan(0);
    // zenryu and hyoryu weighted 3 of 16: about three days in eight
    expect(legendary).toBeGreaterThan(DAYS * 0.2);
    expect(legendary).toBeLessThan(DAYS * 0.6);
  });

  it('pools are evolved for the band, echo teams for their level', () => {
    const day = dreamriftDay(DREAMRIFT_FIRST_DAY);
    for (const f of day.floors.filter((x) => !x.deep)) {
      for (const sp of [...f.pool, ...f.echoes.flatMap((e) => e.team.map((m) => m.species))]) {
        const e = SPECIES_BY_ID.get(sp)!.evolution;
        if (e !== null && e.kind === 'level') expect(e.atLevel, sp).toBeGreaterThan(f.levels[0]);
      }
    }
  });
});

describe('the floors', () => {
  it(`${DAYS} consecutive days: every floor passes within ${DREAM_FLOOR_ATTEMPTS} attempts, reaches every point, builds in < ${BUDGET_MS} ms`, () => {
    const times: number[] = [];
    const attempts = new Map<number, number>();
    for (let i = 0; i < DAYS; i++) {
      const dayKey = dreamriftDayAfter(DREAMRIFT_FIRST_DAY, i);
      for (let f = 0; f < 4; f++) {
        const id = dreamZoneId(dayKey, f);
        let t0 = performance.now();
        let b = generateDreamFloor(id);
        let ms = performance.now() - t0;
        if (ms >= BUDGET_MS) { t0 = performance.now(); b = generateDreamFloor(id); ms = performance.now() - t0; }   // once more, on a loaded machine
        times.push(ms);
        expect(b.fallback, `${id}: ${b.rejected.join('; ')}`).toBe(false);
        expect(b.attempt).toBeLessThan(DREAM_FLOOR_ATTEMPTS);
        expect(b.problems).toEqual([]);
        expect(ms, id).toBeLessThan(BUDGET_MS);
        attempts.set(b.attempt, (attempts.get(b.attempt) ?? 0) + 1);
        const z = b.zone;
        expect(z).toMatchObject({ id, kind: 'story', links: {}, gate: null, npcs: [], shop: null, healer: false, gym: null, harvestState: 'thinning' });
        expect(z.items.map((it) => it.id)).toEqual([`${id}.cache0`, `${id}.cache1`]);
        expect(z.lore.map((l) => l.id)).toEqual([`${id}.lore`]);
        if (f === 3) {
          expect(z).toMatchObject({ biome: 'rift', palette: 'rift_rift', encounterTable: null, trainers: [], warps: [], spawn: { x: 0, z: -70 } });
          expect(b.surface.plan.setPiece.id).toBe('rift_maw');
        } else {
          expect(z.trainers.map((t) => t.id)).toEqual([0, 1, 2].map((n) => `${id}.echo${n}`));
          expect(z.warps).toEqual([expect.objectContaining({ id: `${id}.stair`, label: 'The Waking Stair', toX: z.spawn.x, toZ: z.spawn.z })]);
          const stair = z.warps[0]!;
          expect(Math.hypot(stair.x - z.spawn.x, stair.z - z.spawn.z), id).toBeGreaterThan(110);
          const sp = b.surface.plan.setPiece;
          expect(Math.hypot(sp.x - stair.x, sp.z - stair.z), id).toBeLessThan(26);
          expect(b.surface.plan.grassPatches.length, id).toBeGreaterThanOrEqual(4);
          expect(b.surface.plan.grassPatches.length, id).toBeLessThanOrEqual(7);
        }
        expect(walkableRatio(b.surface.heightfield)).toBeGreaterThanOrEqual(0.45);
        for (const c of [...b.sculpt.roads!.flatMap((r) => r.points), ...(b.sculpt.lifts ?? []).flatMap((l) => l.poly ?? l.line?.points ?? [[l.circle!.x, l.circle!.z] as const])]) {
          expect(Math.round(c[0] * 4)).toBe(c[0] * 4);
          expect(Math.round(c[1] * 4)).toBe(c[1] * 4);
        }
      }
    }
    times.sort((a, b) => a - b);
    const mean = times.reduce((a, b) => a + b, 0) / times.length;
    console.info(`dreamrift floors: ${times.length} built, mean ${mean.toFixed(0)} ms, median ${times[times.length >> 1]!.toFixed(0)} ms, p95 ${times[Math.floor(times.length * 0.95)]!.toFixed(0)} ms, max ${times[times.length - 1]!.toFixed(0)} ms; attempts ${JSON.stringify(Object.fromEntries([...attempts].sort((a, b) => a[0] - b[0])))}`);
  }, 180_000);

  it('the fallback (the skeleton alone) passes on its own', () => {
    for (let i = 0; i < DAYS; i += 4) {
      const dayKey = dreamriftDayAfter(DREAMRIFT_FIRST_DAY, i);
      for (let f = 0; f < 4; f++) {
        const id = dreamZoneId(dayKey, f);
        const dr = draftDreamFloor(id, DREAM_FLOOR_ATTEMPTS);
        expect(dreamFloorProblems(dr.zone, buildZoneSurface(dr.zone, { sculpt: dr.sculpt, setPiece: setPieceFor(id) })), id).toEqual([]);
      }
    }
  }, 60_000);

  it('every point of a floor is reachable from its spawn (checked independently)', () => {
    for (let i = 0; i < 10; i++) {
      const dayKey = dreamriftDayAfter(DREAMRIFT_FIRST_DAY, i * 11);
      for (let f = 0; f < 4; f++) expect(unreachable(dreamZone(dreamZoneId(dayKey, f))), dreamZoneId(dayKey, f)).toEqual([]);
    }
  }, 60_000);

  it('is deterministic: the same id builds the same ZoneDef, sculpt and heightfield; other days differ', () => {
    for (const id of [dreamZoneId('2026-12-10', 0), dreamZoneId('2027-06-21', 2), dreamZoneId('2027-06-21', 3)]) {
      const a = generateDreamFloor(id);
      const b = generateDreamFloor(id);
      expect(b.zone).toEqual(a.zone);
      expect(b.sculpt).toEqual(a.sculpt);
      expect(b.surface.heightfield.digest).toBe(a.surface.heightfield.digest);
      // the pipeline rebuilds it from the ZoneDef and sculpt alone
      expect(buildZoneSurface(a.zone, { sculpt: a.sculpt, setPiece: setPieceFor(id) }).heightfield.digest).toBe(a.surface.heightfield.digest);
      expect(buildZoneSurface(a.zone).heightfield.digest).toBe(a.surface.heightfield.digest);
    }
    const digests = new Set(Array.from({ length: 8 }, (_, i) => getHeightfield(dreamZoneId(dreamriftDayAfter('2027-02-01', i), 1)).digest));
    expect(digests.size).toBe(8);
  });

  it('resolves through the zone accessors', () => {
    const id = dreamZoneId('2026-12-10', 1);
    const floor = dreamriftDay('2026-12-10').floors[1]!;
    const z = zone(id);
    expect(z).toBe(dreamZone(id));
    expect(getZoneSurface(id)).toBe(dreamFloorBuild(id).surface);
    expect(getHeightfield(id).zoneId).toBe(id);
    expect(zonePlan(id).grassPatches).toHaveLength(dreamSculpt(id).grass!.length);
    expect(encounterTableFor(id)).toBe(floor.encounterTable);
    expect(encounterTable(`enc_${id}`)).toBe(floor.encounterTable);
    expect(z.encounterTable).toBe(`enc_${id}`);
    expect(arrivalPoint(id)).toMatchObject({ zoneId: id, x: z.spawn.x, z: z.spawn.z, rule: 'spawn' });
    expect(harvestStateFor(id, new Set(['anything']))).toBe('thinning');
    expect(interiorsFor(id)).toEqual([]);
    expect(interiorAt(id, 0, 0)).toBeNull();
    expect(staticsFor(id)).toEqual([]);
    expect(setPieceFor(id)).toBe(SET_PIECE_BY_ZONE[floor.source!]);
    expect(z.biome).toBe(ZONES.find((x) => x.id === floor.source)!.biome);
    // the day plan's echoes, placed
    expect(z.trainers.map(({ x: _x, z: _z, ...rest }) => rest)).toEqual(floor.echoes.map(({ x: _x, z: _z, ...rest }) => rest));
    const deep = dreamZoneId('2026-12-10', 3);
    expect(encounterTableFor(deep)).toBeNull();
    expect(setPieceFor(deep)).toBe('rift_maw');
  });

  it('keeps at most eight floors built and rebuilds an evicted one identically', () => {
    const first = dreamZoneId('2028-01-01', 0);
    const digest = getHeightfield(first).digest;
    const held = getZoneSurface(first);
    for (let i = 1; i <= 2; i++) for (let f = 0; f < 4; f++) getZoneSurface(dreamZoneId(dreamriftDayAfter('2028-01-01', i), f));
    const again = getZoneSurface(first);
    expect(again).not.toBe(held);
    expect(again.heightfield.digest).toBe(digest);
  }, 30_000);

  it('the generator reads no transcendental maths, no Math.random and no clock', () => {
    for (const file of ['dreamFloor.ts', 'dreamrift.ts']) {
      const src = readFileSync(fileURLToPath(new URL(`../src/${file}`, import.meta.url)), 'utf8').replace(/\/\*\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      expect(src, file).not.toMatch(/Math\.(sin|cos|tan|asin|acos|atan|atan2|pow|exp|log|hypot|random|cbrt)\b/);
      expect(src, file).not.toMatch(/\bDate\b|performance\./);
    }
  });
});

describe('relics and caches', () => {
  it('the held relics are held items with existing hooks, resolvable through the content index', () => {
    const content = createContentIndex();
    expect(DREAM_RELICS).toHaveLength(11);
    expect(DREAM_RELICS.filter((r) => r.kind === 'held').map((r) => r.id)).toEqual(DREAM_HELD_RELICS.map((i) => i.id));
    for (const r of DREAM_HELD_RELICS) {
      expect(content.item(r.id)).toBe(r);
      expect(r).toMatchObject({ slot: 'held', price: null, fieldVerb: null });
      expect(r.hooks.length).toBeGreaterThan(0);
    }
    for (const r of DREAM_RELICS.filter((x) => x.kind === 'run')) expect(r.effect).not.toBeNull();
    expect(DREAM_CACHES.map((c) => c.id)).toEqual(['dream_cache_spring', 'dream_cache_ether', 'dream_cache_ember']);
  });
});

describe('the authored zones are untouched', () => {
  it('build to the committed heightfields, with or without the layout options spelled out', () => {
    const dir = fileURLToPath(new URL('../dist/heightfields/', import.meta.url));
    const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
    expect(files).toHaveLength(21);
    for (const z of ZONES) {
      const json = JSON.parse(readFileSync(`${dir}${z.id}.json`, 'utf8')) as HeightfieldJson;
      expect(getHeightfield(z.id).digest, z.id).toBe(json.digest);
      const spelled = buildZoneSurface(z, { sculpt: SCULPTS[z.id]!, setPiece: SET_PIECE_BY_ZONE[z.id] });
      expect(spelled.heightfield.digest, z.id).toBe(json.digest);
      expect(JSON.stringify(spelled.plan)).toBe(JSON.stringify(zonePlan(z.id)));
      expect(setPieceFor(z.id)).toBe(SET_PIECE_BY_ZONE[z.id]);
    }
  }, 60_000);
});

/**
 * The first battles of an account (`game/kindEncounter.ts`, .design/first-hour.md): somebody who only presses the first move wins the
 * first one with every starter, by day and by night. Shares: `pnpm --filter @ewa/server sim:first-battles`.
 */
import { describe, expect, it } from 'vitest';
import { ENCOUNTER_TABLES, ROUND_FLAGS, encounterTableFor, lampGuests } from '@ewa/content';
import { createRng, typeMultiplier } from '@ewa/core';
import { newCreature } from '../src/game/creatures';
import { GENTLE_WINS, WANTED_CHANCE, gentleWild, guestWild, hasQuestSpecies, wantedWild } from '../src/game/kindEncounter';
import { rollWild } from '../src/rooms/spawnDirector';
import { STARTERS, firstBattles } from '../scripts/first-battles';
import { content } from './helpers';

const TIMES = { day: 0.5, night: 0 } as const;
const lead = (s: string) => newCreature(content, s, 5, { ownerId: 'me', moves: 'default' });

describe('what a quest asks for (.design/third-hour.md)', () => {
  const siege = encounterTableFor('siege_route')!;
  const roll = (table: typeof siege, i: number, medium: 'land' | 'water', at: number) => rollWild(table, medium, createRng(`q:${i}`), content, at, { x: 0, z: 0 }, 'w', 0)!;
  const share = (table: typeof siege, species: string, wanted: string[], at = 0.5, medium: 'land' | 'water' = 'land') => {
    let n = 0;
    for (let i = 0; i < 2000; i++) if (wantedWild(roll(table, i, medium, at), table, new Set(wanted), at, content, createRng(`w:${i}`)).speciesId === species) n++;
    return n / 2000;
  };

  it('an acier comes about once in five while somebody asks for it, once in thirty when nobody does', () => {
    expect(share(siege, 'acier', [])).toBeLessThan(0.06);
    expect(share(siege, 'acier', ['acier'])).toBeGreaterThan(WANTED_CHANCE * 0.9);
    expect(share(siege, 'acier', ['acier'])).toBeLessThan(0.3);
  });

  it('only at its hour and in its element, inside its own levels, and never in the place of a rare light or a legend', () => {
    const hollow = encounterTableFor('hollow_route')!;
    expect(share(hollow, 'miscarmen', ['miscarmen'], 0.5)).toBe(0);
    expect(share(hollow, 'miscarmen', ['miscarmen'], 0)).toBeGreaterThan(WANTED_CHANCE * 0.9);
    expect(share(encounterTableFor('saltmourn')!, 'wraithtide', ['wraithtide'], 0, 'water')).toBeGreaterThan(WANTED_CHANCE * 0.9);
    for (let i = 0; i < 500; i++) {
      const base = { ...roll(siege, i, 'land', 0.5), isAlpha: false, isShiny: false };
      const r = wantedWild(base, siege, new Set(['acier']), 0.5, content, createRng(`l:${i}`));
      if (r !== base) expect(r.level >= 33 && r.level <= 35 && content.species('acier').abilities.includes(r.ability)).toBe(true);
      for (const rare of [{ ...base, isShiny: true }, { ...base, isAlpha: true }, { ...base, speciesId: 'raikitsune' }]) {
        expect(wantedWild(rare, siege, new Set(['acier']), 0.5, content, createRng(`l:${i}`))).toBe(rare);
      }
    }
  });

  it('a serpyre comes to the lamps of Skyrend: now and then unasked, often when asked for, never to the tarn or to whoever lit nothing', () => {
    const town = encounterTableFor('skyrend')!;
    const lit = lampGuests('skyrend', new Set([ROUND_FLAGS.lamps]));
    const meet = (guests: typeof lit, wanted: string[], medium: 'land' | 'water' = 'land'): number => {
      let n = 0;
      for (let i = 0; i < 3000; i++) {
        const r = guestWild(roll(town, i, medium, 0.5), town, guests, new Set(wanted), 0.5, content, createRng(`s:${i}`));
        if (r.speciesId !== 'serpyre') continue;
        n++;
        expect(r.level >= 39 && r.level <= 42).toBe(true);
      }
      return n / 3000;
    };
    expect(meet([], ['serpyre'])).toBe(0);
    expect(meet(lit, [])).toBeGreaterThan(0.05);
    expect(meet(lit, [])).toBeLessThan(0.12);
    expect(meet(lit, ['serpyre'])).toBeGreaterThan(WANTED_CHANCE * 0.9);
    expect(meet(lit, ['serpyre'], 'water')).toBe(0);
  });

  it('a place no quest looks at asks the database nothing', () => {
    expect(hasQuestSpecies(siege)).toBe(true);
    expect(hasQuestSpecies(encounterTableFor('solenne')!)).toBe(false);
  });
});

describe('the first battles in the grass', () => {
  it('pressing the first move wins the first battle, and mostly the next two', () => {
    for (const starter of STARTERS) {
      for (const time of ['day', 'night'] as const) {
        const [first, second, third] = firstBattles(starter, { runs: 300, time, heals: true, seed: 'test' }).won;
        expect(first, `${starter}, ${time}, first`).toBeGreaterThanOrEqual(0.95);
        expect(second, `${starter}, ${time}, second`).toBeGreaterThanOrEqual(0.75);
        expect(third, `${starter}, ${time}, third`).toBeGreaterThanOrEqual(0.75);
      }
    }
  });

  it('a kind one: from this grass at this hour, no weak spot, nothing resisted, no stalling, low; more than one kind of creature', () => {
    const table = encounterTableFor('mire_route')!;
    for (const starter of STARTERS) {
      const me = lead(starter);
      for (const [time, at] of Object.entries(TIMES)) {
        const met = new Set<string>();
        for (let i = 0; i < 200; i++) {
          const rolled = rollWild(table, 'land', createRng(`roll:${i}`), content, at, { x: 1, z: 2 }, `w${i}`, 7)!;
          const r = gentleWild(rolled, table, 0, me, at, content, createRng(`kind:${i}`));
          met.add(r.speciesId);
          const slot = table.slots.find((s) => s.species === r.speciesId && (s.medium ?? 'land') === 'land' && s.tier !== 'alpha' && (s.timeOfDay === 'any' || s.timeOfDay === time))!;
          expect(slot, `${r.speciesId} by ${time}`).toBeDefined();
          expect(r).toMatchObject({ id: rolled.id, x: 1, z: 2, level: slot.levelMin, isAlpha: false });
          const own = content.species(starter).types;
          for (const m of newCreature(content, r.speciesId, r.level).moves.map((v) => content.move(v.id))) {
            if (m.power > 0) expect(typeMultiplier(content.typeChart, m.type, own), `${r.speciesId} ${m.id} on ${starter}`).toBeLessThanOrEqual(1);
          }
          for (const m of me.moves.map((v) => content.move(v.id))) {
            if (m.power > 0) expect(typeMultiplier(content.typeChart, m.type, content.species(r.speciesId).types), `${starter} ${m.id} on ${r.speciesId}`).toBeGreaterThanOrEqual(1);
          }
        }
        expect(met.size, `${starter}, ${time}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('the same draws give the same creature; after three wins the grass is itself again', () => {
    const table = encounterTableFor('mire_route')!;
    const rolled = rollWild(table, 'land', createRng('a'), content, 0.5, { x: 0, z: 0 }, 'w', 0)!;
    const kind = (wins: number) => gentleWild(rolled, table, wins, lead('bramblecub'), 0.5, content, createRng('k'));
    expect(kind(0)).toEqual(kind(0));
    expect(kind(GENTLE_WINS)).toBe(rolled);
  });

  it('has an answer in every zone, whatever leads', () => {
    for (const table of ENCOUNTER_TABLES) {
      for (const at of Object.values(TIMES)) {
        const rolled = rollWild(table, 'land', createRng(`z:${table.zoneId}`), content, at, { x: 0, z: 0 }, 'w', 0);
        if (rolled === null) continue;
        for (const s of [...STARTERS, 'mufflo', 'coalette']) {
          const r = gentleWild(rolled, table, 0, lead(s), at, content, createRng('k'));
          expect(table.slots.some((v) => v.species === r.speciesId && v.levelMin === r.level), `${table.zoneId} ${s}`).toBe(true);
        }
      }
    }
  });
});

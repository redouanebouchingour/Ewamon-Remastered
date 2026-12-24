/**
 * The first battles of an account (`game/kindEncounter.ts`, .design/first-hour.md): somebody who only presses the first move wins the
 * first one with every starter, by day and by night. Shares: `pnpm --filter @ewa/server sim:first-battles`.
 */
import { describe, expect, it } from 'vitest';
import { ENCOUNTER_TABLES, encounterTableFor } from '@ewa/content';
import { createRng, typeMultiplier } from '@ewa/core';
import { newCreature } from '../src/game/creatures';
import { GENTLE_WINS, gentleWild } from '../src/game/kindEncounter';
import { rollWild } from '../src/rooms/spawnDirector';
import { STARTERS, firstBattles } from '../scripts/first-battles';
import { content } from './helpers';

const TIMES = { day: 0.5, night: 0 } as const;
const lead = (s: string) => newCreature(content, s, 5, { ownerId: 'me', moves: 'default' });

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

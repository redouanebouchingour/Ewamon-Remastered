/**
 * Migration 0051_wonder_guard (2027-01-01): Wonder Guard left the game. Every save that names it gets the ability its
 * species keeps; other creatures stay as they were. Like getsuga.test: old rows are seeded first and the statements run
 * again in one transaction.
 */
import { readFileSync } from 'node:fs';
import { SPECIES } from '@ewa/content';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AnyDb } from '../src/db';
import { creatureFixture, mkCreature, mkPlayer, openTestDb } from './helpers';

let db: AnyDb;
beforeAll(async () => {
  db = await openTestDb();
});
afterAll(async () => {
  await db.close();
});

const statements = readFileSync(new URL('../drizzle/0051_wonder_guard.sql', import.meta.url), 'utf8')
  .split('--> statement-breakpoint')
  .map((s) => s.trim())
  .filter((s) => s.length > 0);

const HOLDERS = ['lumyth', 'voidraith', 'mismagmen', 'yasprime'];
const kept = (species: string): readonly string[] => SPECIES.find((s) => s.id === species)!.abilities;

describe('0051_wonder_guard', () => {
  it('gives every holder the ability its species keeps, in the box, a camp and a ghost, and touches nothing else', async () => {
    await db.transaction(async (tx) => {
      const p = await mkPlayer(tx);
      const had = [];
      for (const speciesId of HOLDERS) had.push(await mkCreature(tx, p, { kind: 'box', index: 'nextBox' }, { speciesId, ability: 'Wonder Guard' }));
      const plain = await mkCreature(tx, p, { kind: 'box', index: 'nextBox' });
      const party = [creatureFixture(p), ...HOLDERS.map((speciesId) => creatureFixture(p, { speciesId, ability: 'Wonder Guard' }))].map((c, i) => ({ ...c, id: `g${i}` }));
      const json = JSON.stringify(party);
      await tx.execute(sql`insert into ghosts (player_id, name, zone_id, party, top_level) values (${p}, 'x', 'mirevale', ${json}::jsonb, 60)`);
      await tx.execute(sql`insert into camps (zone_id, owner_id, owner_name, name, guard, guard_top) values ('mirevale', ${p}, 'x', 'x', ${json}::jsonb, 60)`);

      for (const s of statements) await tx.execute(sql.raw(s));

      const abilityOf = async (id: string): Promise<string> => [...(await tx.execute<{ ability: string }>(sql`select ability from creature_instances where id = ${id}`)).rows][0]!.ability;
      for (const c of had) expect([await abilityOf(c.id)], c.speciesId).toEqual(kept(c.speciesId));
      expect(await abilityOf(plain.id)).toBe(plain.ability);

      const want = party.map((c, i) => (i === 0 ? c : { ...c, ability: kept(c.speciesId)[0] }));
      expect([...(await tx.execute<{ party: unknown }>(sql`select party from ghosts where player_id = ${p}`)).rows][0]!.party).toEqual(want);
      expect([...(await tx.execute<{ guard: unknown }>(sql`select guard from camps where owner_id = ${p}`)).rows][0]!.guard).toEqual(want);
    });
  });
});

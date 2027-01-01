/**
 * Migration 0049_getsuga (2027-01-01): Bankai Sever left the game for Getsuga. Every save that names the old move gets the
 * new one in the same slot, with the PP it had left; other moves stay as they were. The migration runs on an empty
 * database in every scratch template; this test seeds old rows first and runs its statements again in one transaction.
 */
import { readFileSync } from 'node:fs';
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

const statements = readFileSync(new URL('../drizzle/0049_getsuga.sql', import.meta.url), 'utf8')
  .split('--> statement-breakpoint')
  .map((s) => s.trim())
  .filter((s) => s.length > 0);

const OLD = [{ id: 'Shadow Sneak', pp: 30, ppMax: 30 }, { id: 'Bankai Sever', pp: 2, ppMax: 5 }];
const NEW = [{ id: 'Shadow Sneak', pp: 30, ppMax: 30 }, { id: 'Getsuga', pp: 2, ppMax: 5 }];

describe('0049_getsuga', () => {
  it('renames the move in creatures and in a ghost’s party, and touches nothing else', async () => {
    await db.transaction(async (tx) => {
      const p = await mkPlayer(tx);
      const has = await mkCreature(tx, p, { kind: 'box', index: 'nextBox' }, { moves: OLD });
      const plain = await mkCreature(tx, p, { kind: 'box', index: 'nextBox' });
      const party = [creatureFixture(p, { moves: OLD }), creatureFixture(p)].map((c, i) => ({ ...c, id: `g${i}` }));
      await tx.execute(sql`insert into ghosts (player_id, name, zone_id, party, top_level) values (${p}, 'x', 'mirevale', ${JSON.stringify(party)}::jsonb, 60)`);

      for (const s of statements) await tx.execute(sql.raw(s));

      const movesOf = async (id: string): Promise<unknown> => [...(await tx.execute<{ moves: unknown }>(sql`select moves from creature_instances where id = ${id}`)).rows][0]!.moves;
      expect(await movesOf(has.id)).toEqual(NEW);
      expect(await movesOf(plain.id)).toEqual(plain.moves);
      const ghost = [...(await tx.execute<{ party: typeof party }>(sql`select party from ghosts where player_id = ${p}`)).rows][0]!;
      expect(ghost.party[0]!.moves).toEqual(NEW);
      expect(ghost.party[1]).toEqual(party[1]);
    });
  });
});

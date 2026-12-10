/**
 * Migration 0029_legendary_trio (2026-12-10): Galaxion, Voltaura and Glacinid left the game for Titanox, Vespera and
 * Necrion. Every save row that named one is remapped (galaxion -> necrion, voltaura -> vespera, glacinid -> titanox):
 * a creature takes the new species' ability and its moves at its level, the old static flags go, a season roamer
 * record names the new season's roamer. The migration runs on an empty database in every scratch template; this test
 * seeds old rows first and runs its statements again in one transaction.
 */
import { readFileSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AnyDb } from '../src/db';
import { T0, creatureFixture, mkCreature, mkPlayer, openTestDb } from './helpers';

let db: AnyDb;
beforeAll(async () => {
  db = await openTestDb();
});
afterAll(async () => {
  await db.close();
});

const statements = readFileSync(new URL('../drizzle/0029_legendary_trio.sql', import.meta.url), 'utf8')
  .split('--> statement-breakpoint')
  .map((s) => s.trim())
  .filter((s) => s.length > 0);

interface Row {
  readonly species_id: string;
  readonly ability: string;
  readonly level: number;
  readonly hp: number;
  readonly moves: { id: string; pp: number; ppMax: number }[];
  readonly nickname: string | null;
}

describe('0029_legendary_trio', () => {
  it('remaps creatures, snapshots, the dex, the roamer record and the old static flags', async () => {
    await db.transaction(async (tx) => {
      const p = await mkPlayer(tx);
      const old = (species: string, level: number, move: string, nickname: string | null = null) =>
        mkCreature(tx, p, { kind: 'box', index: 'nextBox' }, { speciesId: 'bramblecub', level, nickname, moves: [{ id: move, pp: 5, ppMax: 5 }, { id: 'Flamethrower', pp: 15, ppMax: 15 }] })
          .then(async (c) => {
            await tx.execute(sql`update creature_instances set species_id = ${species} where id = ${c.id}`);
            return c.id;
          });
      const galaxion = await old('galaxion', 55, 'Cosmic Pyre', 'Star');
      const voltaura = await old('voltaura', 30, 'Sparking Grace');
      const glacinid = await old('glacinid', 8, 'Aurora Requiem');
      const plain = await mkCreature(tx, p, { kind: 'box', index: 'nextBox' });

      await tx.execute(sql`insert into dex_entries (player_id, species_id, seen_at, caught_at) values (${p}, 'galaxion', ${T0}, ${T0}), (${p}, 'voltaura', ${T0}, null), (${p}, 'glacinid', ${T0}, null), (${p}, 'titanox', ${T0}, ${T0})`);
      await tx.execute(sql`insert into story_flags (player_id, flag) values (${p}, 'leg_galaxion'), (${p}, 'leg_voltaura'), (${p}, 'leg_sunjaw'), (${p}, 'ledger_read')`);
      await tx.execute(sql`insert into quest_progress (player_id, quest_id, objective_id, count, done) values (${p}, 'ach_statics', 'leg_galaxion', 1, true), (${p}, 'ach_statics', 'leg_sunjaw', 1, true)`);
      await tx.execute(sql`insert into season_legends (season, species, player_id, player_name) values (900001, 'voltaura', ${p}, 'x'), (900002, 'sunjaw', ${p}, 'x'), (900003, 'glacinid', ${p}, 'x')`);
      const party = [creatureFixture(p, { speciesId: 'galaxion', level: 60 }), creatureFixture(p)].map((c, i) => ({ ...c, id: `g${i}` }));
      await tx.execute(sql`insert into ghosts (player_id, name, zone_id, party, top_level) values (${p}, 'x', 'mirevale', ${JSON.stringify(party)}::jsonb, 60)`);

      for (const s of statements) await tx.execute(sql.raw(s));

      const list = async <T extends Record<string, unknown>>(q: ReturnType<typeof sql>): Promise<T[]> => [...(await tx.execute<T>(q)).rows];
      const rows = async (id: string): Promise<Row> =>
        (await list<Row & Record<string, unknown>>(sql`select species_id, ability, level, hp, moves, nickname from creature_instances where id = ${id}`))[0]!;
      const n = await rows(galaxion);
      expect(n.species_id).toBe('necrion');
      expect(n.ability).toBe('Last Name');
      expect(n.nickname).toBe('Star');
      // rested at the new species' max hp: floor(145 * 55 / 50) + 55 + 20
      expect(n.hp).toBe(234);
      // its moves at Lv 55: the last four distinct learnable at or below it, newest last
      expect(n.moves).toEqual([
        { id: 'Shadow Sneak', pp: 30, ppMax: 30 },
        { id: 'Eclipse Void', pp: 5, ppMax: 5 },
        { id: 'Poltergeist', pp: 5, ppMax: 5 },
        { id: 'Soulchain', pp: 5, ppMax: 5 },
      ]);
      const v = await rows(voltaura);
      expect(v.species_id).toBe('vespera');
      expect(v.ability).toBe('Halo Sight');
      expect(v.moves.map((m) => m.id)).toEqual(['Mind Crush', 'Shadow Ball', 'Eclipse Void', 'Calm Mind']);
      const t = await rows(glacinid);
      expect(t.species_id).toBe('titanox');
      expect(t.ability).toBe('Unchained');
      expect(t.moves.map((m) => m.id)).toEqual(['Mach Punch', 'Iron Fist', 'Knockout Blow', 'Prime Uppercut']);
      const b = await rows(plain.id);
      expect(b.species_id).toBe('bramblecub');
      expect(b.moves.map((m) => m.id)).toEqual(['tackle', 'growl']);

      // the dex: galaxion's entry becomes necrion's; glacinid's goes where titanox already has one
      expect((await list<{ species_id: string }>(sql`select species_id from dex_entries where player_id = ${p} order by species_id`)).map((r) => r.species_id)).toEqual(['necrion', 'titanox', 'vespera']);
      expect((await list<{ flag: string }>(sql`select flag from story_flags where player_id = ${p} order by flag`)).map((r) => r.flag)).toEqual(['ledger_read', 'leg_sunjaw']);
      expect((await list<{ objective_id: string }>(sql`select objective_id from quest_progress where player_id = ${p}`)).map((r) => r.objective_id)).toEqual(['leg_sunjaw']);
      expect((await list<{ species: string }>(sql`select species from season_legends where season > 900000 order by season`)).map((r) => r.species)).toEqual(['raikitsune', 'sunjaw', 'hyoryu']);
      const [ghost] = await list<{ party: { speciesId: string; ability: string; hp: number; moves: { id: string }[] }[] }>(sql`select party from ghosts where player_id = ${p}`);
      expect(ghost!.party.map((c) => c.speciesId)).toEqual(['necrion', 'bramblecub']);
      expect(ghost!.party[0]!.ability).toBe('Last Name');
      expect(ghost!.party[0]!.hp).toBe(Math.floor((145 * 60) / 50) + 60 + 20);
      expect(ghost!.party[0]!.moves.at(-1)!.id).toBe('Soulchain');
      // the scaffolding is gone
      expect(await list(sql`select 1 from pg_tables where tablename like 'ewa_trio%'`)).toEqual([]);
      expect(await list(sql`select 1 from pg_proc where proname like 'ewa_trio%'`)).toEqual([]);
    });
  });
});

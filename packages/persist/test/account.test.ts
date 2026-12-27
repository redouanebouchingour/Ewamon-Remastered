/** Deleting an account: nothing of the player is left, and nobody else loses anything by it. */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AnyDb, Tx } from '../src/db';
import { createRepos } from '../src/repos/index';
import type { Repos } from '../src/repos/index';
import { T0, at, mkCreature, mkPlayer, openTestDb } from './helpers';

let db: AnyDb;
let repos: Repos;
beforeAll(async () => {
  db = await openTestDb();
  repos = createRepos(db);
});
afterAll(async () => {
  await db.close();
});

const rows = async (tx: Tx, q: ReturnType<typeof sql>): Promise<Record<string, unknown>[]> => ((await tx.execute(q)) as unknown as { rows: Record<string, unknown>[] }).rows;
const money = async (tx: Tx, id: string): Promise<number> => (await repos.players.byId(tx, id))!.money;

describe('deleting an account', () => {
  it('pays back what others had in it, and leaves no row and no name behind', async () => {
    await db.transaction(async (tx) => {
      const [gone, seller, bidder, friend] = [await mkPlayer(tx, 'goneaway', 50_000), await mkPlayer(tx, undefined, 50_000), await mkPlayer(tx, undefined, 50_000), await mkPlayer(tx, undefined, 50_000)];
      const list = async (sellerId: string) => {
        await mkCreature(tx, sellerId, { kind: 'party', index: 0 });
        const c = await mkCreature(tx, sellerId, { kind: 'box', index: 'nextBox' });
        return { c, l: await repos.market.create(tx, { sellerId, creatureId: c.id, startingBid: 1000, buyNowPrice: null, durationHours: 24 }, T0) };
      };
      const theirs = await list(gone);
      const other = await list(seller);
      await repos.market.placeBid(tx, theirs.l.id, bidder, 2000, at(1));
      await repos.market.placeBid(tx, other.l.id, gone, 3000, at(2));
      const before = await money(tx, bidder);
      const g = await repos.social.createGuild(tx, { leaderId: gone, name: 'Stay Here', tag: 'STAY', cost: 0 }, T0);
      await repos.social.joinGuild(tx, g.id, friend, at(1));
      await repos.social.sendMessage(tx, gone, friend, 'bye', at(3));
      const given = await mkCreature(tx, gone, { kind: 'box', index: 'nextBox' });
      await repos.creatures.transferCreature(tx, given.id, gone, friend, 'trade', at(4));
      await repos.history.recordTrade(tx, { tradeId: '00000000-0000-4000-8000-000000000001', playerId: friend, partnerId: gone, sent: [], received: [], moneySent: 0, moneyReceived: 0, completedAt: at(4) });
      await repos.feedback.write(tx, { playerId: gone, kind: 'bug', text: 'hello', context: { page: '/play', zoneId: null, build: 'x', browser: 'x', quality: null } }, at(5));
      // where only the name was written: a ghost fight, a shared replay, a companion's book, a camp's wall, a journal, the audit log
      const json = (v: unknown) => sql`${JSON.stringify(v)}::jsonb`;
      await tx.execute(sql`insert into battle_history (battle_id, player_id, opponent, format, result, turns, rewards, seed, actions, start) values (gen_random_uuid(), ${friend}, 'ghost:goneaway', 'trainer', 'win', 3, '{}', '[]', '[]', ${json({ zoneId: 'goneaway', sides: [{ trainerId: friend }, { trainerId: 'ghost:goneaway' }] })})`);
      for (const [token, format, label] of [['t1', 'trainer', 'campguard:goneaway'], ['t2', 'pvp', 'goneaway']]) await tx.execute(sql`insert into battle_shares (token, player_id, battle_id, replay) values (${token}, ${friend}, gen_random_uuid(), ${json({ format, labels: ['me', label] })})`);
      for (const [kind, detail] of [['firstWin', { foeKind: 'trainer', foe: 'ghost:goneaway' }], ['closeCall', { foeKind: 'player', foe: 'goneaway' }], ['shared', { with: 'goneaway' }], ['firstCamp', { host: 'goneaway' }]] as const) {
        await tx.execute(sql`insert into companion_memories (creature_id, owner_id, kind, detail) values (${given.id}, ${friend}, ${kind}, ${json({ kind, ...detail })})`);
      }
      await tx.execute(sql`insert into camps (zone_id, owner_id, owner_name, name, guard, guard_top, trophies) values ('mire_route', ${friend}, 'x', 'x', '[]', 1, ${json([{ id: 'b', kind: 'bounty', label: 'Brought in goneaway' }])})`);
      await tx.execute(sql`insert into journal_entries (player_id, day, day_number, text, facts) values (${friend}, '2026-09-18', 1, 'What a day: goneaway is caught!', ${json([{ text: 'I brought in goneaway for a 1,250 bounty.' }])})`);
      await repos.audit.write(tx, { actorId: friend, action: 'bounty.claim', subject: 'b', detail: { target: 'goneaway', poster: 'goneaway' } }, at(6));
      await repos.audit.write(tx, { actorId: gone, action: 'camp.edit', subject: 'mire_route', detail: { name: "goneaway's camp" } }, at(6));

      const r = await repos.account.erase(tx, gone, at(10));

      expect(r.refunds).toEqual([{ playerId: bidder, amount: 2000 }]);
      expect(await money(tx, bidder)).toBe(before + 2000);
      expect(await repos.players.byId(tx, gone)).toBeNull();
      expect(await repos.market.byId(tx, theirs.l.id)).toBeNull();
      expect(await repos.market.byId(tx, other.l.id)).toMatchObject({ status: 'active', currentBid: null });
      expect((await repos.social.guildById(tx, g.id))!.leaderId).toBe(friend);
      expect((await repos.creatures.byId(tx, given.id))?.ownerId).toBe(friend);
      expect(await rows(tx, sql`select partner_id from trade_history where player_id = ${friend}`)).toEqual([{ partner_id: null }]);
      expect(await repos.feedback.open(tx)).toEqual([]);
      // no column of any table holds the id or the name, but for the audit log's bare id
      const cols = await rows(tx, sql`select table_name t, column_name c from information_schema.columns where table_schema = 'public' and data_type in ('uuid', 'character varying', 'text', 'jsonb')`);
      const left: string[] = [];
      for (const { t, c } of cols as { t: string; c: string }[]) {
        const [n] = await rows(tx, sql`select count(*)::int n from ${sql.identifier(t)} where ${sql.identifier(c)}::text ilike ${'%goneaway%'} or ${sql.identifier(c)}::text like ${`%${gone}%`}`);
        if (Number(n!['n']) > 0) left.push(`${t}.${c}`);
      }
      // the replay's zone is called the same, and is none of our business
      expect(left.filter((x) => !x.startsWith('audit_log.'))).toEqual(['battle_history.start']);
      expect(await rows(tx, sql`select start ->> 'zoneId' z, start -> 'sides' -> 1 ->> 'trainerId' t from battle_history where player_id = ${friend}`)).toEqual([{ z: 'goneaway', t: 'ghost:a trainer' }]);
      expect(await rows(tx, sql`select 1 from audit_log where detail::text ilike '%goneaway%'`)).toEqual([]);
      expect(await rows(tx, sql`select text from journal_entries`)).toEqual([{ text: 'What a day: a trainer is caught!' }]);
    });
  });

  it('pays back a bounty somebody put on their ghost, and frees the name and the address', async () => {
    await db.transaction(async (tx) => {
      const [gone, poster] = [await mkPlayer(tx, 'second_one'), await mkPlayer(tx, undefined, 9000)];
      await tx.execute(sql`insert into bounties (id, kind, target_id, target_name, species_id, level, zone_id, poster_id, poster_name, reward, fee, expires_at) values (gen_random_uuid(), 'player', ${gone}, 'second_one', 'bramblecub', 5, 'mirevale', ${poster}, 'x', 1000, 100, ${at(9_000_000).toISOString()})`);
      expect((await repos.account.erase(tx, gone, at(1))).refunds).toEqual([{ playerId: poster, amount: 1100 }]);
      expect(await money(tx, poster)).toBe(10_100);
      await mkPlayer(tx, 'second_one');
    });
  });
});

describe('faults of the game', () => {
  it('counts the same fault once, and drops what was quiet for long', async () => {
    await db.transaction(async (tx) => {
      const e = { fingerprint: 'a', kind: 'error', message: 'x is not a function', stack: '', build: '1', page: '/play', browser: 'Chrome 140' };
      for (const t of [1, 2, 3]) await repos.feedback.fault(tx, e, at(t));
      await repos.feedback.fault(tx, { ...e, fingerprint: 'b' }, at(9));
      expect((await repos.feedback.faults(tx)).map((f) => [f.count, f.lastAt.getTime()])).toEqual([[1, at(9).getTime()], [3, at(3).getTime()]]);
      expect(await repos.feedback.purge(tx, at(5), at(5))).toEqual({ faults: 1, notes: 0 });
      expect(await repos.feedback.faults(tx)).toHaveLength(1);
    });
  });
});

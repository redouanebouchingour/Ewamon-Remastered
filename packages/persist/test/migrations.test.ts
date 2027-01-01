import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AnyDb } from '../src/db';
import { runMigrations } from '../src/db';
import { openTestDb } from './helpers';

const EXPECTED_TABLES = [
  'arrival_totals',
  'audit_log',
  'badges',
  'battle_history',
  'battle_pass',
  'battle_shares',
  'bids',
  'bounties',
  'camp_raids',
  'camps',
  'client_errors',
  'companion_memories',
  'companions',
  'creature_events',
  'creature_instances',
  'daily_results',
  'daycare',
  'daycare_stays',
  'den_legend_catches',
  'den_members',
  'den_rewards',
  'den_runs',
  'dex_entries',
  'dex_rewards',
  'dreamrift_members',
  'dreamrift_rewards',
  'dreamrift_runs',
  'eco_takes',
  'eggs',
  'email_tokens',
  'feedback',
  'fire_guests',
  'flowers',
  'friendships',
  'ghost_battles',
  'ghosts',
  'greetings',
  'guild_members',
  'guild_paid',
  'guild_work',
  'guilds',
  'home_walks',
  'inventory_items',
  'journal_entries',
  'listings',
  'messages',
  'nemeses',
  'night_lines',
  'npc_memories',
  'npc_quests',
  'orb_rings',
  'player_arrivals',
  'player_banners',
  'player_blocks',
  'player_mutes',
  'player_reports',
  'player_streaks',
  'players',
  'quest_progress',
  'refresh_tokens',
  'rivals',
  'roamer_trails',
  'round_bests',
  'run_splits',
  'season_factions',
  'season_legends',
  'season_results',
  'seasons',
  'story_flags',
  'tower_runs',
  'tower_weeks',
  'trade_history',
  'world_honor',
];

const EXPECTED_ENUMS = ['battle_format', 'friendship_status', 'guild_role', 'listing_status', 'slot_kind'];

let db: AnyDb;

beforeAll(async () => {
  db = await openTestDb();
});
afterAll(async () => {
  await db.close();
});

describe('migrations (§5.4)', () => {
  it('creates the 18 tables of §5.1 plus email_tokens (0002), player_streaks (0004), battle_shares (0006), creature_events (0007), daily_results (0008), run_splits (0009), seasons and season_results (0011), world_honor (0012), season_factions (0013), season_legends (0014), ghosts and ghost_battles (0015), daycare and eggs (0016), nemeses (0017), eco_takes (0018), bounties (0019), camps and camp_raids (0020), npc_memories (0021), npc_quests (0022), rivals (0023), journal_entries (0024), dex_rewards (0025), player_blocks (0026), dreamrift_runs, dreamrift_members and dreamrift_rewards (0030), den_runs, den_members, den_rewards and den_legend_catches (0034), fire_guests and flowers (0035), companions and companion_memories (0036), round_bests (0037), tower_weeks, roamer_trails and daycare_stays (0038), orb_rings (0040), night_lines (0042), player_reports and player_mutes (0043), home_walks (0045), feedback and client_errors (0048), arrival_totals and player_arrivals (0050)', async () => {
    const rows = await db.transaction(async (tx) => {
      const r = await tx.execute<{ table_name: string }>(
        sql`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`,
      );
      return [...r.rows].map((x) => x.table_name).filter((n) => n !== '__drizzle_migrations');
    });
    expect(rows).toEqual(EXPECTED_TABLES);
  });

  it('creates the 5 enums', async () => {
    const rows = await db.transaction(async (tx) => {
      const r = await tx.execute<{ typname: string }>(sql`select typname from pg_type where typtype = 'e' order by typname`);
      return [...r.rows].map((x) => x.typname);
    });
    expect(rows).toEqual(EXPECTED_ENUMS);
  });

  it('carries the slot unique index, the party-slot / hp / level checks and the canonical friendship pair index', async () => {
    const names = await db.transaction(async (tx) => {
      const idx = await tx.execute<{ indexname: string }>(sql`select indexname from pg_indexes where schemaname = 'public'`);
      const ck = await tx.execute<{ conname: string }>(sql`select conname from pg_constraint where contype = 'c'`);
      return { idx: [...idx.rows].map((r) => r.indexname), ck: [...ck.rows].map((r) => r.conname) };
    });
    expect(names.idx).toEqual(expect.arrayContaining(['creature_owner_slot_uq', 'friendships_pair_uq', 'listings_creature_active_uq', 'guild_members_player_uq', 'players_username_lower_uq', 'players_email_uq']));
    expect(names.ck).toEqual(expect.arrayContaining(['creature_level_ck', 'creature_hp_ck', 'creature_party_slot_ck', 'inventory_qty_ck', 'friendship_not_self_ck', 'players_money_ck']));
  });

  it('0002_email_tokens: players.email_verified_at is a nullable timestamptz; email_tokens carries the hash unique index and the kind check', async () => {
    const r = await db.transaction(async (tx) => {
      const col = await tx.execute<{ data_type: string; is_nullable: string }>(
        sql`select data_type, is_nullable from information_schema.columns where table_name = 'players' and column_name = 'email_verified_at'`,
      );
      const cols = await tx.execute<{ column_name: string }>(sql`select column_name from information_schema.columns where table_name = 'email_tokens' order by ordinal_position`);
      const idx = await tx.execute<{ indexname: string }>(sql`select indexname from pg_indexes where tablename = 'email_tokens'`);
      const ck = await tx.execute<{ conname: string }>(sql`select conname from pg_constraint where contype = 'c' and conname = 'email_tokens_kind_ck'`);
      return { col: [...col.rows], cols: [...cols.rows].map((x) => x.column_name), idx: [...idx.rows].map((x) => x.indexname), ck: [...ck.rows].length };
    });
    expect(r.col).toEqual([{ data_type: 'timestamp with time zone', is_nullable: 'YES' }]);
    expect(r.cols).toEqual(['id', 'player_id', 'kind', 'token_hash', 'expires_at', 'used_at', 'created_at']);
    expect(r.idx).toEqual(expect.arrayContaining(['email_tokens_hash_uq', 'email_tokens_player_kind_idx']));
    expect(r.ck).toBe(1);
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`insert into players (username, username_lower, email, password_hash) values ('kind_probe', 'kind_probe', 'kind@probe.test', 'x')`);
        await tx.execute(sql`insert into email_tokens (player_id, kind, token_hash, expires_at) select id, 'login', 'h', now() from players where username_lower = 'kind_probe'`);
      }),
    ).rejects.toThrow();
  });

  it('is idempotent: running the migrator again is a no-op', async () => {
    await expect(runMigrations(db)).resolves.toBeUndefined();
    const n = await db.transaction(async (tx) => {
      const r = await tx.execute<{ n: number }>(sql`select count(*)::int as n from drizzle.__drizzle_migrations`);
      return Number([...r.rows][0]?.n);
    });
    // one row per committed migration (0000_init, 0001_battle_replay, 0002_email_tokens, …), none added by the second run
    const journal = JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json', import.meta.url), 'utf8')) as { entries: unknown[] };
    expect(n).toBe(journal.entries.length);
  });

  it('gets there while others save without a pause, and loses none of what they save', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ewa-migrate-'));
    const names = ['saver_1', 'saver_2', 'saver_3', 'saver_4'];
    let on = true;
    try {
      mkdirSync(join(dir, 'meta'));
      writeFileSync(join(dir, 'meta', '_journal.json'), JSON.stringify({ version: '7', dialect: 'postgresql', entries: [{ idx: 0, version: '7', when: 4_000_000_000_000, tag: '0000_probe', breakpoints: true }] }));
      // as most of ours: first a table that points at players, then a column on players itself
      writeFileSync(join(dir, '0000_probe.sql'), 'CREATE TABLE "probe" ("player_id" uuid REFERENCES "players"("id"));--> statement-breakpoint\nSELECT pg_sleep(0.2);--> statement-breakpoint\nALTER TABLE "players" ADD COLUMN "probe" integer DEFAULT 7 NOT NULL;');
      for (const u of names) await db.pool.query(`insert into players (username, username_lower, email, password_hash, money) values ($1, $1, $2, 'x', 0)`, [u, `${u}@probe.test`]);
      const saves = names.map(async (u) => {
        let saved = 0;
        while (on) {
          const c = await db.pool.connect();
          try {
            await c.query('begin');
            await c.query('select money from players where username_lower = $1 for update', [u]);
            await new Promise((r) => setTimeout(r, 5));
            await c.query('update players set money = money + 1 where username_lower = $1', [u]);
            await c.query('commit');
            saved++;
          } catch {
            await c.query('rollback');
          } finally {
            c.release();
          }
        }
        return saved;
      });
      await new Promise((r) => setTimeout(r, 200));
      await expect(runMigrations(db, dir)).resolves.toBeUndefined();
      on = false;
      const saved = await Promise.all(saves);
      expect(Math.min(...saved)).toBeGreaterThan(0);
      const rows = (await db.pool.query<{ money: string; probe: number }>(`select money, probe from players where username_lower like 'saver_%' order by username_lower`)).rows;
      expect(rows.map((r) => [Number(r.money), r.probe])).toEqual(saved.map((n) => [n, 7]));
    } finally {
      on = false;
      await db.pool.query(`drop table if exists probe; alter table players drop column if exists probe; delete from drizzle.__drizzle_migrations where created_at = 4000000000000; delete from players where username_lower like 'saver_%'`);
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

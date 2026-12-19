/**
 * Progression seeding: put a player's save at a recorded story point. The rows come from the headless progression
 * walk's fixtures (server `test/fixtures/progression/<leg>.json`, snake_case column names as the walk read them);
 * the server's admin story jump and the `seed:progression` script both write through here.
 *
 * Raw SQL on purpose: a fixture is a dump of whole rows, and the live schema may have gained or lost columns since it
 * was recorded (a dropped column is skipped, a new one takes its default).
 */
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import type { Tx } from '../db';

/** the per-player tables a fixture carries besides `players` (all keyed by `player_id`, creatures by `owner_id`) */
export const SEED_TABLES = ['creature_instances', 'inventory_items', 'badges', 'story_flags', 'dex_entries', 'quest_progress', 'battle_pass'] as const;
export type SeedTable = (typeof SEED_TABLES)[number];
/** the `players` columns that are progression (copied from the fixture); login, look, admin and history stay */
export const SEED_PLAYER_COLUMNS = ['money', 'zone_id', 'x', 'z', 'angle', 'title', 'trainer_exp'] as const;

export type SeedRows = Readonly<Record<'players' | SeedTable, readonly Readonly<Record<string, unknown>>[]>>;

/** JSON columns (moves, status, ribbons, ...) go in as JSON text; everything else verbatim. */
function sqlValue(v: unknown): unknown {
  return v !== null && typeof v === 'object' ? JSON.stringify(v) : v;
}

export const seedRepo = {
  async columnsOf(tx: Tx, table: string): Promise<Set<string>> {
    const res = await tx.execute(sql`select column_name from information_schema.columns where table_schema = current_schema() and table_name = ${table}`);
    return new Set((res.rows as Record<string, unknown>[]).map((r) => String(r['column_name'])));
  },

  /** Inserts one dumped row, keeping only the columns `live` (the table's current columns) has. */
  async insertRow(tx: Tx, table: string, live: ReadonlySet<string>, row: Readonly<Record<string, unknown>>): Promise<void> {
    const cols = Object.keys(row).filter((c) => live.has(c));
    await tx.execute(
      sql`insert into ${sql.identifier(table)} (${sql.join(
        cols.map((c) => sql.identifier(c)),
        sql.raw(', '),
      )}) values (${sql.join(
        cols.map((c) => sql`${sqlValue(row[c])}`),
        sql.raw(', '),
      )})`,
    );
  },

  /**
   * Replaces `playerId`'s progression with the fixture's: the progression columns of `players`, then every row of
   * the seven per-player tables (deleted, then inserted with fresh creature ids). The walk's own catches name the
   * walk's account as their original trainer; those now name `username`.
   */
  async replaceProgression(tx: Tx, playerId: string, username: string, rows: SeedRows): Promise<void> {
    const src = rows.players[0];
    if (src === undefined) throw new RangeError('seed rows have no players row');
    const cols = SEED_PLAYER_COLUMNS.filter((c) => c in src);
    if (cols.length > 0) {
      await tx.execute(
        sql`update players set ${sql.join(
          cols.map((c) => sql`${sql.identifier(c)} = ${sqlValue(src[c])}`),
          sql.raw(', '),
        )} where id = ${playerId}`,
      );
    }
    for (const t of SEED_TABLES) {
      const key = t === 'creature_instances' ? 'owner_id' : 'player_id';
      await tx.execute(sql`delete from ${sql.identifier(t)} where ${sql.identifier(key)} = ${playerId}`);
      const live = await seedRepo.columnsOf(tx, t);
      for (const row of rows[t] ?? []) {
        const r: Record<string, unknown> = { ...row, [key]: playerId };
        if (t === 'creature_instances') {
          r['id'] = randomUUID();
          if (r['original_trainer_id'] === src['id']) {
            r['original_trainer_id'] = playerId;
            r['original_trainer_name'] = username;
          }
        }
        await seedRepo.insertRow(tx, t, live, r);
      }
    }
  },
};

export type SeedRepo = typeof seedRepo;

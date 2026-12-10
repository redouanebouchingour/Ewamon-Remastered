import { check, index, integer, jsonb, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { players } from './players';

/**
 * Phase D14 (migration 0004): the battle tower streak — `current` = wins in the run in progress (0 once a run ends),
 * `best` = the longest streak ever (never lowered). One row per player, created on the first tower result.
 */
export const playerStreaks = pgTable(
  'player_streaks',
  {
    playerId: uuid('player_id')
      .primaryKey()
      .references(() => players.id, { onDelete: 'cascade' }),
    current: integer('current').notNull().default(0),
    best: integer('best').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('player_streaks_best_idx').on(t.best),
    check('player_streaks_current_ck', sql`${t.current} >= 0`),
    check('player_streaks_best_ck', sql`${t.best} >= ${t.current}`),
  ],
);

/**
 * The battle tower run in progress (migration 0030, HANDOFF item 6): one row per player while a run lives, so a server
 * restart, a reconnect or another process does not lose it. Its wins are `player_streaks.current`; the row holds what
 * the streak cannot: the run id (the foes' seed), the three picks and the zone. `updated_at` moves on every start, win
 * and resume; a row idle past the server's limit is ended on the next look (towerSession `TOWER_RUN_IDLE_MS`).
 */
export const towerRuns = pgTable(
  'tower_runs',
  {
    playerId: uuid('player_id')
      .primaryKey()
      .references(() => players.id, { onDelete: 'cascade' }),
    runId: uuid('run_id').notNull(),
    zoneId: varchar('zone_id', { length: 32 }).notNull(),
    picks: jsonb('picks').$type<string[]>().notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('tower_runs_updated_idx').on(t.updatedAt)],
);

export type TowerRunRow = typeof towerRuns.$inferSelect;

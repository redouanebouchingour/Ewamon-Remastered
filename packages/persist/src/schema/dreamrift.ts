import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, pgTable, primaryKey, smallint, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { players } from './players';

/**
 * The Dreamrift (migration 0030, `.design/dreamrift.md`): one row per finished run of a UTC day's dream. `depth` 0..4 is
 * the deepest floor the crew reached, +1 for a clear (the Deep's boss beaten); `time_ms` the run's clock (begin to the
 * clear or the end); `reason` how it ended (protocol `DREAM_END_REASONS`). The day's board ranks runs by depth desc,
 * then time asc (then the earlier end); a run with a banned member is left off it.
 */
export const dreamriftRuns = pgTable(
  'dreamrift_runs',
  {
    id: uuid('id').primaryKey(),
    dayKey: varchar('day_key', { length: 10 }).notNull(),
    /** the crew's leader at the end (null once that account is gone) */
    leaderId: uuid('leader_id').references(() => players.id, { onDelete: 'set null' }),
    crewSize: smallint('crew_size').notNull(),
    depth: smallint('depth').notNull(),
    cleared: boolean('cleared').notNull().default(false),
    timeMs: integer('time_ms').notNull(),
    reason: varchar('reason', { length: 12 }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('dreamrift_runs_day_idx').on(t.dayKey, t.depth, t.timeMs),
    check('dreamrift_runs_depth_ck', sql`${t.depth} between 0 and 4`),
    check('dreamrift_runs_crew_ck', sql`${t.crewSize} between 1 and 4`),
    check('dreamrift_runs_time_ck', sql`${t.timeMs} >= 0`),
  ],
);

/** The crew of a run: each member with their name at the time; `seat` 0 is the leader, then in joining order. */
export const dreamriftMembers = pgTable(
  'dreamrift_members',
  {
    runId: uuid('run_id')
      .notNull()
      .references(() => dreamriftRuns.id, { onDelete: 'cascade' }),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 40 }).notNull(),
    seat: smallint('seat').notNull(),
    /** the run's day, kept here too so a player's day reads one table */
    dayKey: varchar('day_key', { length: 10 }).notNull(),
    /** left the run before its end (migration 0031): on the run's crew, but no best, clear day or leaderboard credit */
    left: boolean('left').notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.runId, t.playerId], name: 'dreamrift_members_pk' }), index('dreamrift_members_player_idx').on(t.playerId, t.dayKey)],
);

/**
 * The Dreamrift's rewards are paid once per player per day per depth (1..3 reached, 4 = a clear): one row per depth
 * paid, written in the run's end transaction (`ON CONFLICT DO NOTHING` decides who is first).
 */
export const dreamriftRewards = pgTable(
  'dreamrift_rewards',
  {
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    dayKey: varchar('day_key', { length: 10 }).notNull(),
    depth: smallint('depth').notNull(),
    runId: uuid('run_id').notNull(),
    grantedAt: timestamp('granted_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.dayKey, t.depth], name: 'dreamrift_rewards_pk' }), check('dreamrift_rewards_depth_ck', sql`${t.depth} between 1 and 4`)],
);

export type DreamriftRunRow = typeof dreamriftRuns.$inferSelect;
export type DreamriftMemberRow = typeof dreamriftMembers.$inferSelect;

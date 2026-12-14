import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, pgTable, primaryKey, smallint, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { players } from './players';

/**
 * The Giant Den (migration 0034, spec §30.4.12): one row per finished den run. `week` is content `denWeek` (the
 * legend's week); `depth` 0..4 the chambers beaten (4 = the legend too: a clear); `time_ms` begin to the end.
 */
export const denRuns = pgTable(
  'den_runs',
  {
    id: uuid('id').primaryKey(),
    week: integer('week').notNull(),
    leaderId: uuid('leader_id').references(() => players.id, { onDelete: 'set null' }),
    crewSize: smallint('crew_size').notNull(),
    depth: smallint('depth').notNull(),
    cleared: boolean('cleared').notNull().default(false),
    timeMs: integer('time_ms').notNull(),
    reason: varchar('reason', { length: 12 }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('den_runs_week_idx').on(t.week, t.depth, t.timeMs),
    check('den_runs_depth_ck', sql`${t.depth} between 0 and 4`),
    check('den_runs_crew_ck', sql`${t.crewSize} between 1 and 4`),
    check('den_runs_time_ck', sql`${t.timeMs} >= 0`),
  ],
);

/** The crew of a den run, `seat` 0 the leader; `left`: out before the end (no rewards). */
export const denMembers = pgTable(
  'den_members',
  {
    runId: uuid('run_id')
      .notNull()
      .references(() => denRuns.id, { onDelete: 'cascade' }),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 40 }).notNull(),
    seat: smallint('seat').notNull(),
    left: boolean('left').notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.runId, t.playerId], name: 'den_members_pk' }), index('den_members_player_idx').on(t.playerId)],
);

/** Den rewards are paid once per player per UTC day per depth (1..4), in the run's end transaction. */
export const denRewards = pgTable(
  'den_rewards',
  {
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    dayKey: varchar('day_key', { length: 10 }).notNull(),
    depth: smallint('depth').notNull(),
    runId: uuid('run_id').notNull(),
    grantedAt: timestamp('granted_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.dayKey, t.depth], name: 'den_rewards_pk' }), check('den_rewards_depth_ck', sql`${t.depth} between 1 and 4`)],
);

/**
 * The week's legend is caught at most once per player per week (the chamber giants as often as they are beaten): the
 * row is written in the catch's own transaction, before the creature, `ON CONFLICT DO NOTHING` deciding who is first.
 */
export const denLegendCatches = pgTable(
  'den_legend_catches',
  {
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    week: integer('week').notNull(),
    species: varchar('species', { length: 32 }).notNull(),
    runId: uuid('run_id').notNull(),
    caughtAt: timestamp('caught_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.week], name: 'den_legend_catches_pk' })],
);

export type DenRunRow = typeof denRuns.$inferSelect;

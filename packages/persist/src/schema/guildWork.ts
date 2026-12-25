import { index, integer, pgTable, primaryKey, smallint, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { players } from './players';
import { guilds } from './social';

/**
 * A guild's week (migration 0041; content guildGround.ts): what each member added to it. The guild's total is the sum of its rows, so no row is
 * written by two people at once. `week` counts Mondays (UTC) since 1970; `day` and `dayPoints` hold the daily cap. A row stays when its trainer
 * leaves the guild: what they built stands.
 */
export const guildWork = pgTable(
  'guild_work',
  {
    guildId: uuid('guild_id')
      .notNull()
      .references(() => guilds.id, { onDelete: 'cascade' }),
    week: integer('week').notNull(),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    points: integer('points').notNull().default(0),
    day: integer('day').notNull(),
    dayPoints: smallint('day_points').notNull().default(0),
  },
  // the index: a trainer's own week over every guild they were in, asked for with every deed (migration 0047)
  (t) => [primaryKey({ columns: [t.guildId, t.week, t.playerId] }), index('guild_work_player_week_idx').on(t.playerId, t.week)],
);

/** A stage a trainer was paid for: once a week per stage, whatever guild they were in. */
export const guildPaid = pgTable(
  'guild_paid',
  {
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    week: integer('week').notNull(),
    stage: smallint('stage').notNull(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.week, t.stage] })],
);

/**
 * People who waved at each other (migration 0041; .design/together.md): one row each way, written only when a wave was answered, so nobody is in somebody's
 * list who did not mean to be. The rows stay for good, so two people meet for the first time once; a block only hides them.
 */
export const greetings = pgTable(
  'greetings',
  {
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    otherId: uuid('other_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    zoneId: varchar('zone_id', { length: 32 }).notNull(),
    times: integer('times').notNull().default(1),
    metAt: timestamp('met_at', { withTimezone: true }).notNull().defaultNow(),
    lastAt: timestamp('last_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.otherId] }), index('greetings_recent_idx').on(t.playerId, t.lastAt)],
);

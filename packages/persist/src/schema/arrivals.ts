import { boolean, date, index, integer, pgTable, primaryKey, uuid, varchar } from 'drizzle-orm/pg-core';
import { players } from './players';

/**
 * How many people came to the site from where (migration 0050), a row per UTC day and source, and how far they got. `day` is the day they
 * came for the visits, and the day they signed up for everything after it. Totals only: nothing here leads to a player.
 */
export const arrivalTotals = pgTable(
  'arrival_totals',
  {
    day: date('day', { mode: 'string' }).notNull(),
    /** protocol ARRIVAL_SOURCES */
    source: varchar('source', { length: 16 }).notNull(),
    visits: integer('visits').notNull().default(0),
    signups: integer('signups').notNull().default(0),
    /** of those who signed up that day: finished a battle, were there the next day, were there a week later (day 7 to 13) */
    battled: integer('battled').notNull().default(0),
    nextDay: integer('next_day').notNull().default(0),
    weekLater: integer('week_later').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.source] })],
);

/** Where a new player came from, kept for two weeks: only as long as it takes to count the steps above (`jobs/tokenPurge.ts` drops it). */
export const playerArrivals = pgTable(
  'player_arrivals',
  {
    playerId: uuid('player_id')
      .primaryKey()
      .references(() => players.id, { onDelete: 'cascade' }),
    source: varchar('source', { length: 16 }).notNull(),
    day: date('day', { mode: 'string' }).notNull(),
    battled: boolean('battled').notNull().default(false),
    nextDay: boolean('next_day').notNull().default(false),
    weekLater: boolean('week_later').notNull().default(false),
  },
  (t) => [index('player_arrivals_day_idx').on(t.day)],
);

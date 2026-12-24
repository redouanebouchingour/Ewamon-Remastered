import { index, integer, pgTable, primaryKey, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { players } from './players';

/**
 * Flying rounds against the clock (migration 0037; the bells of Skyrend): one row per player and round, the best time the server measured and how
 * often the round was finished. Of two equal times the earlier one stands higher.
 */
export const roundBests = pgTable(
  'round_bests',
  {
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    round: varchar('round', { length: 24 }).notNull(),
    bestMs: integer('best_ms').notNull(),
    flown: integer('flown').notNull().default(1),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.round] }), index('round_bests_board_idx').on(t.round, t.bestMs, t.at)],
);

export type RoundBestRow = typeof roundBests.$inferSelect;

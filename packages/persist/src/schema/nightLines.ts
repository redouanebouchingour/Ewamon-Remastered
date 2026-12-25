import { index, integer, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { players } from './players';

/** The night line of Stormrook (migration 0042): each trainer's shortest whole line, as the posts it goes by (content `nightLine.ts`), and its length. The shortest of all hangs over the town. */
export const nightLines = pgTable(
  'night_lines',
  {
    playerId: uuid('player_id')
      .primaryKey()
      .references(() => players.id, { onDelete: 'cascade' }),
    path: varchar('path', { length: 160 }).notNull(),
    /** decimetres, rounded up: nobody is told a line shorter than theirs */
    dm: integer('dm').notNull(),
    strung: integer('strung').notNull().default(1),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('night_lines_board_idx').on(t.dm, t.at)],
);

export type NightLineRow = typeof nightLines.$inferSelect;

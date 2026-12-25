import { boolean, date, index, pgTable, primaryKey, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { players } from './players';

/** The walk home in Vesperveil (migration 0045): who was walked to which door by whom, one a day (content `homeward.ts`). The last names hang on each door's cord. */
export const homeWalks = pgTable(
  'home_walks',
  {
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    /** the UTC day */
    day: date('day', { mode: 'string' }).notNull(),
    light: varchar('light', { length: 16 }).notNull(),
    door: varchar('door', { length: 16 }).notNull(),
    /** without looking round and without a wrong door */
    front: boolean('front').notNull().default(false),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.day] }), index('home_walks_door_idx').on(t.door, t.at)],
);

export type HomeWalkRow = typeof homeWalks.$inferSelect;

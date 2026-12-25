import { boolean, index, pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { players } from './players';

/**
 * Rings somebody made at the anvil of Cinderhold (migration 0040): the look as a word (content `ringCode`), which Ewamon worked the bellows, and whether it
 * is the one round their orbs. At most one of a trainer's is worn; the room keeps the number small (content `RING_FORGE.keep`).
 */
export const orbRings = pgTable(
  'orb_rings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    code: varchar('code', { length: 8 }).notNull(),
    speciesId: varchar('species_id', { length: 40 }).notNull(),
    worn: boolean('worn').notNull().default(false),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('orb_rings_player_idx').on(t.playerId, t.at),
    index('orb_rings_at_idx').on(t.at),
    uniqueIndex('orb_rings_worn_idx').on(t.playerId).where(sql`worn`),
  ],
);

export type OrbRingRow = typeof orbRings.$inferSelect;

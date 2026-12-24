import { bigserial, boolean, check, index, integer, jsonb, pgTable, primaryKey, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { creatureInstances } from './creatures';
import { players } from './players';

/**
 * A creature and one trainer it belonged to (migration 0036, content companions.ts): what they did together. Keyed by both, so a creature that is
 * traded starts afresh with its new trainer and finds its old story when it comes back. Counts only go up.
 */
export const companions = pgTable(
  'companions',
  {
    creatureId: uuid('creature_id')
      .notNull()
      .references(() => creatureInstances.id, { onDelete: 'cascade' }),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    walkedM: integer('walked_m').notNull().default(0),
    wins: integer('wins').notNull().default(0),
    camps: integer('camps').notNull().default(0),
    mends: integer('mends').notNull().default(0),
    campedAt: timestamp('camped_at', { withTimezone: true }),
    /** kept since the day it came to this trainer: only then is the first win we see its first */
    whole: boolean('whole').notNull().default(false),
    since: timestamp('since', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.creatureId, t.ownerId], name: 'companions_pk' }),
    index('companions_owner_idx').on(t.ownerId),
    check('companions_counts_ck', sql`${t.walkedM} >= 0 and ${t.wins} >= 0 and ${t.camps} >= 0 and ${t.mends} >= 0`),
  ],
);

/** A page of the book of a creature and its trainer (migration 0036): a fact the server saw, once per `kind` and `ref`. */
export const companionMemories = pgTable(
  'companion_memories',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    creatureId: uuid('creature_id')
      .notNull()
      .references(() => creatureInstances.id, { onDelete: 'cascade' }),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    kind: varchar('kind', { length: 16 }).notNull(),
    ref: varchar('ref', { length: 64 }).notNull().default(''),
    detail: jsonb('detail').$type<Record<string, unknown>>().notNull().default({}),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('companion_memories_uq').on(t.creatureId, t.ownerId, t.kind, t.ref)],
);

export type CompanionRow = typeof companions.$inferSelect;

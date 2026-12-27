import { bigserial, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { players } from './players';

/** Where a player was when they wrote: the page, the zone, the version of the game, the browser and the picture quality. */
export interface FeedbackContext {
  readonly page: string;
  readonly zoneId: string | null;
  readonly build: string;
  readonly browser: string;
  readonly quality: string | null;
}

/** What players tell the people who run the game (Settings, Account). Goes with the account. */
export const feedback = pgTable(
  'feedback',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    kind: varchar('kind', { length: 16 }).notNull(),
    text: varchar('text', { length: 1000 }).notNull(),
    context: jsonb('context').$type<FeedbackContext>().notNull(),
    status: varchar('status', { length: 8 }).notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('feedback_status_idx').on(t.status, t.createdAt), index('feedback_player_idx').on(t.playerId)],
);

/**
 * Faults of the game in somebody's browser. One row per fault and version, with how often it happened: who it happened to is not
 * kept, no player, no address.
 */
export const clientErrors = pgTable(
  'client_errors',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    /** sha-256 over the version, the message and the first lines of the stack */
    fingerprint: varchar('fingerprint', { length: 64 }).notNull(),
    kind: varchar('kind', { length: 16 }).notNull(),
    message: varchar('message', { length: 300 }).notNull(),
    stack: text('stack').notNull(),
    build: varchar('build', { length: 64 }).notNull(),
    /** the page and the browser of the last time */
    page: varchar('page', { length: 64 }).notNull(),
    browser: varchar('browser', { length: 40 }).notNull(),
    count: integer('count').notNull().default(1),
    firstAt: timestamp('first_at', { withTimezone: true }).notNull().defaultNow(),
    lastAt: timestamp('last_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('client_errors_fingerprint_uq').on(t.fingerprint), index('client_errors_last_idx').on(t.lastAt)],
);

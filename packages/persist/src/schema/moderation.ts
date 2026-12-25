import { sql } from 'drizzle-orm';
import { bigserial, check, index, jsonb, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { players } from './players';

/** What the server saw when a report came in: the names and texts of the reported player, and what they last said. */
export interface ReportContext {
  readonly motto: string;
  readonly guild: { readonly name: string; readonly tag: string; readonly motd: string } | null;
  readonly camp: string | null;
  readonly nicknames: readonly string[];
  readonly zoneId: string | null;
  /** their last lines in the world or a dream, as they typed them */
  readonly chat: readonly { readonly at: number; readonly text: string }[];
  /** the last messages between the two, oldest first */
  readonly dms: readonly { readonly at: number; readonly mine: boolean; readonly text: string }[];
}

/** A player pointed at another player. One open report per pair: reporting again renews it. */
export const playerReports = pgTable(
  'player_reports',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    targetId: uuid('target_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    kind: varchar('kind', { length: 16 }).notNull(),
    note: varchar('note', { length: 200 }).notNull().default(''),
    context: jsonb('context').$type<ReportContext>().notNull(),
    status: varchar('status', { length: 8 }).notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    handledBy: uuid('handled_by').references(() => players.id, { onDelete: 'set null' }),
    handledAt: timestamp('handled_at', { withTimezone: true }),
  },
  (t) => [
    index('player_reports_status_idx').on(t.status, t.createdAt),
    index('player_reports_target_idx').on(t.targetId),
    uniqueIndex('player_reports_open_uq')
      .on(t.reporterId, t.targetId)
      .where(sql`${t.status} = 'open'`),
    check('player_reports_not_self_ck', sql`${t.reporterId} <> ${t.targetId}`),
  ],
);

/** Players who may not talk to others until a moment (chat, messages, the guild message). */
export const playerMutes = pgTable('player_mutes', {
  playerId: uuid('player_id')
    .primaryKey()
    .references(() => players.id, { onDelete: 'cascade' }),
  until: timestamp('until', { withTimezone: true }).notNull(),
  reason: text('reason').notNull().default(''),
  byId: uuid('by_id').references(() => players.id, { onDelete: 'set null' }),
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
});

export type PlayerReportRow = typeof playerReports.$inferSelect;

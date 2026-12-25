import { index, integer, pgTable, primaryKey, smallint, timestamp, uuid } from 'drizzle-orm/pg-core';
import { creatureInstances } from './creatures';
import { players } from './players';

/**
 * What a trainer does after the title (migration 0038, `.design/after-the-title.md`).
 *
 * The tower by the week: how high they stood that week (`best`, wins in one climb) and up to which floor its reward was paid
 * (`floors`), so a floor pays once a week however often it is climbed.
 */
export const towerWeeks = pgTable(
  'tower_weeks',
  {
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    week: integer('week').notNull(),
    best: integer('best').notNull().default(0),
    floors: smallint('floors').notNull().default(0),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.week] }), index('tower_weeks_board_idx').on(t.week, t.best, t.at)],
);

/**
 * A trainer's own trail of the season's roamer: which stretch they are on (`leg`: it moves on when it gets away), how many
 * tracks of it they found, what is left of its health, and when they caught it.
 */
export const roamerTrails = pgTable(
  'roamer_trails',
  {
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    season: integer('season').notNull(),
    leg: integer('leg').notNull().default(0),
    found: smallint('found').notNull().default(0),
    /** the share of its health it has left, in hundredths */
    hpPct: smallint('hp_pct').notNull().default(100),
    caughtAt: timestamp('caught_at', { withTimezone: true }),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.season] })],
);

/** When a creature was left with the Daycare's keeper (no row: left before this was written down). What it learned there follows from it. */
export const daycareStays = pgTable('daycare_stays', {
  creatureId: uuid('creature_id')
    .primaryKey()
    .references(() => creatureInstances.id, { onDelete: 'cascade' }),
  leftAt: timestamp('left_at', { withTimezone: true }).notNull(),
});

export type TowerWeekRow = typeof towerWeeks.$inferSelect;
export type RoamerTrailRow = typeof roamerTrails.$inferSelect;

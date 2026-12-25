import { bigserial, boolean, index, jsonb, pgTable, primaryKey, real, smallint, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import type { CreatureInstance } from '../types';
import { players } from './players';

/**
 * Ghost trainers (migration 0015): the party a trainer left the world with, haunting the zone they left (one row per
 * trainer, replaced on every leave), and the fights other trainers had with it.
 */
export const ghosts = pgTable(
  'ghosts',
  {
    playerId: uuid('player_id')
      .primaryKey()
      .references(() => players.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 20 }).notNull(),
    zoneId: varchar('zone_id', { length: 32 }).notNull(),
    party: jsonb('party').$type<CreatureInstance[]>().notNull(),
    topLevel: smallint('top_level').notNull(),
    leftAt: timestamp('left_at', { withTimezone: true }).notNull().defaultNow(),
    /** where they stopped (migration 0035): their fire burns there; null before that */
    x: real('x'),
    z: real('z'),
  },
  (t) => [index('ghosts_zone_idx').on(t.zoneId, t.leftAt)],
);

export const ghostBattles = pgTable(
  'ghost_battles',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    ghostId: uuid('ghost_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    challenger: varchar('challenger', { length: 20 }).notNull(),
    zoneId: varchar('zone_id', { length: 32 }).notNull(),
    /** the ghost's side won */
    won: boolean('won').notNull(),
    /** 'fight' = against the challenger; 'raid' = beside them (migration 0035) */
    kind: varchar('kind', { length: 8 }).notNull().default('fight'),
    seen: boolean('seen').notNull().default(false),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('ghost_battles_ghost_idx').on(t.ghostId, t.seen, t.at)],
);

/** Who rested at a trainer's fire while they were away (migration 0035): once each until the owner is told. */
export const fireGuests = pgTable(
  'fire_guests',
  {
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    visitorId: uuid('visitor_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 20 }).notNull(),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.ownerId, t.visitorId] }), index('fire_guests_visitor_idx').on(t.visitorId)],
);

/** A flower where a challenge run lost a creature for good (migration 0035); the species and the level, never a nickname. */
export const flowers = pgTable(
  'flowers',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 20 }).notNull(),
    zoneId: varchar('zone_id', { length: 32 }).notNull(),
    x: real('x').notNull(),
    z: real('z').notNull(),
    speciesId: varchar('species_id', { length: 32 }).notNull(),
    level: smallint('level').notNull(),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('flowers_zone_idx').on(t.zoneId, t.at)],
);

export type GhostRow = typeof ghosts.$inferSelect;

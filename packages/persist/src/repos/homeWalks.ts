import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { homeWalks, players } from '../schema/index';

/** The walk home in Vesperveil (migration 0045): one a day per trainer. */
export const homeWalkRepo = {
  async done(tx: Tx, playerId: string, day: string): Promise<boolean> {
    const rows = await tx.select({ day: homeWalks.day }).from(homeWalks).where(and(eq(homeWalks.playerId, playerId), eq(homeWalks.day, day))).limit(1);
    return rows.length > 0;
  },

  /** False when that day already has one: nothing is written. */
  async record(tx: Tx, playerId: string, w: { readonly day: string; readonly light: string; readonly door: string; readonly front: boolean }, now: Date): Promise<boolean> {
    const rows = await tx.insert(homeWalks).values({ playerId, ...w, at: now }).onConflictDoNothing().returning({ day: homeWalks.day });
    return rows.length > 0;
  },

  /** Who last walked somebody to this door, each trainer once, newest first; and how many walks ended here. Whoever is banned is not on the cord. */
  async cord(tx: Tx, door: string, limit: number): Promise<{ readonly names: readonly string[]; readonly walks: number }> {
    const last = sql<Date>`max(${homeWalks.at})`;
    const rows = await tx
      .select({ name: players.username, last })
      .from(homeWalks)
      .innerJoin(players, eq(players.id, homeWalks.playerId))
      .where(and(eq(homeWalks.door, door), isNull(players.bannedAt)))
      .groupBy(players.id, players.username)
      .orderBy(desc(last), players.username)
      .limit(Math.min(20, Math.max(1, limit)));
    const [n] = await tx.select({ n: sql<number>`count(*)::int` }).from(homeWalks).where(eq(homeWalks.door, door));
    return { names: rows.map((r) => r.name), walks: n?.n ?? 0 };
  },
};

export type HomeWalkRepo = typeof homeWalkRepo;

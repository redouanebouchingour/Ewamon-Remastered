import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { nightLines, players } from '../schema/index';

export interface LineRow { readonly name: string; readonly dm: number; readonly path: string }

/** The night line of Stormrook (migration 0042): the shortest whole line per trainer. */
export const nightLineRepo = {
  /** One whole line; the shorter one stays. Returns the best now, and what it was before (null: the first). */
  async record(tx: Tx, playerId: string, path: string, dm: number, now: Date): Promise<{ readonly best: number; readonly before: number | null }> {
    const [prev] = await tx.select({ dm: nightLines.dm }).from(nightLines).where(eq(nightLines.playerId, playerId)).for('update').limit(1);
    const better = sql`excluded.dm < ${nightLines.dm}`;
    const [row] = await tx
      .insert(nightLines)
      .values({ playerId, path, dm, at: now })
      .onConflictDoUpdate({
        target: nightLines.playerId,
        set: {
          dm: sql`least(${nightLines.dm}, excluded.dm)`,
          path: sql`case when ${better} then excluded.path else ${nightLines.path} end`,
          at: sql`case when ${better} then excluded.at else ${nightLines.at} end`,
          strung: sql`${nightLines.strung} + 1`,
        },
      })
      .returning({ best: nightLines.dm });
    return { best: row!.best, before: prev?.dm ?? null };
  },

  /** The shortest, best first; of two as short the earlier one. Whoever is banned is not on it. */
  async board(tx: Tx, limit: number): Promise<LineRow[]> {
    return tx
      .select({ name: players.username, dm: nightLines.dm, path: nightLines.path })
      .from(nightLines)
      .innerJoin(players, eq(players.id, nightLines.playerId))
      .where(isNull(players.bannedAt))
      .orderBy(asc(nightLines.dm), asc(nightLines.at), asc(players.usernameLower))
      .limit(Math.min(50, Math.max(1, limit)));
  },

  /** Your own shortest and your place among everybody who is not banned; null before the first. */
  async mine(tx: Tx, playerId: string): Promise<{ readonly dm: number; readonly rank: number; readonly path: string } | null> {
    const [me] = await tx.select().from(nightLines).where(eq(nightLines.playerId, playerId)).limit(1);
    if (me === undefined) return null;
    const [n] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(nightLines)
      .innerJoin(players, eq(players.id, nightLines.playerId))
      .where(and(isNull(players.bannedAt), sql`(${nightLines.dm}, ${nightLines.at}) < (${me.dm}, ${me.at.toISOString()}::timestamptz)`));
    return { dm: me.dm, rank: (n?.n ?? 0) + 1, path: me.path };
  },
};

export type NightLineRepo = typeof nightLineRepo;

import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { players, roundBests } from '../schema/index';

export interface RoundRow { readonly name: string; readonly ms: number }

/** Flying rounds against the clock (migration 0037): the best time per player and round. */
export const roundRepo = {
  /** One finished round: the better time stays. Returns the best now, and what it was before (null: the first). */
  async record(tx: Tx, playerId: string, round: string, ms: number, now: Date): Promise<{ readonly best: number; readonly before: number | null }> {
    const [prev] = await tx.select({ ms: roundBests.bestMs }).from(roundBests).where(and(eq(roundBests.playerId, playerId), eq(roundBests.round, round))).for('update').limit(1);
    const [row] = await tx
      .insert(roundBests)
      .values({ playerId, round, bestMs: ms, at: now })
      .onConflictDoUpdate({
        target: [roundBests.playerId, roundBests.round],
        set: {
          bestMs: sql`least(${roundBests.bestMs}, excluded.best_ms)`,
          at: sql`case when excluded.best_ms < ${roundBests.bestMs} then excluded.at else ${roundBests.at} end`,
          flown: sql`${roundBests.flown} + 1`,
        },
      })
      .returning({ best: roundBests.bestMs });
    return { best: row!.best, before: prev?.ms ?? null };
  },

  /** The fastest, best first; whoever is banned is not on it. */
  async board(tx: Tx, round: string, limit: number): Promise<RoundRow[]> {
    return tx
      .select({ name: players.username, ms: roundBests.bestMs })
      .from(roundBests)
      .innerJoin(players, eq(players.id, roundBests.playerId))
      .where(and(eq(roundBests.round, round), isNull(players.bannedAt)))
      .orderBy(asc(roundBests.bestMs), asc(roundBests.at), asc(players.usernameLower))
      .limit(Math.min(100, Math.max(1, limit)));
  },

  /** Your own best and your place among everybody who is not banned; null before the first round. */
  async mine(tx: Tx, playerId: string, round: string): Promise<{ readonly ms: number; readonly rank: number } | null> {
    const [me] = await tx.select().from(roundBests).where(and(eq(roundBests.playerId, playerId), eq(roundBests.round, round))).limit(1);
    if (me === undefined) return null;
    const [n] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(roundBests)
      .innerJoin(players, eq(players.id, roundBests.playerId))
      .where(and(eq(roundBests.round, round), isNull(players.bannedAt), sql`(${roundBests.bestMs}, ${roundBests.at}) < (${me.bestMs}, ${me.at.toISOString()}::timestamptz)`));
    return { ms: me.bestMs, rank: (n?.n ?? 0) + 1 };
  },
};

export type RoundRepo = typeof roundRepo;

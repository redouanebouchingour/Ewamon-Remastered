import { and, count, desc, eq, gte, isNull, notExists, or, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { greetings, playerBlocks, players } from '../schema/index';

export interface Met { readonly playerId: string; readonly name: string; readonly body: string; readonly zoneId: string; readonly lastAt: Date }

/** People who waved at each other (migration 0041). */
export const greetingRepo = {
  /** An answered wave between two players, both ways. True when they had never met. */
  async meet(tx: Tx, a: string, b: string, zoneId: string, now: Date): Promise<boolean> {
    // one order for everybody, so two pairs written at once never wait for each other
    const [x, y] = a < b ? [a, b] : [b, a];
    let first = false;
    for (const [playerId, otherId] of [[x, y], [y, x]] as const) {
      const [r] = await tx
        .insert(greetings)
        .values({ playerId, otherId, zoneId, metAt: now, lastAt: now })
        .onConflictDoUpdate({ target: [greetings.playerId, greetings.otherId], set: { times: sql`${greetings.times} + 1`, zoneId, lastAt: now } })
        .returning({ times: greetings.times });
      first = r!.times === 1;
    }
    return first;
  },

  /** How many a player met for the first time since `from`. */
  async newSince(tx: Tx, playerId: string, from: Date): Promise<number> {
    const [r] = await tx.select({ n: count() }).from(greetings).where(and(eq(greetings.playerId, playerId), gte(greetings.metAt, from)));
    return r?.n ?? 0;
  },

  /** The latest first; whoever is banned, or blocked either way, is not in it. */
  async recent(tx: Tx, playerId: string, limit: number): Promise<Met[]> {
    return tx
      .select({ playerId: greetings.otherId, name: players.username, body: players.body, zoneId: greetings.zoneId, lastAt: greetings.lastAt })
      .from(greetings)
      .innerJoin(players, eq(players.id, greetings.otherId))
      .where(and(eq(greetings.playerId, playerId), isNull(players.bannedAt), notExists(tx.select({ one: sql`1` }).from(playerBlocks).where(or(
        and(eq(playerBlocks.blockerId, playerId), eq(playerBlocks.blockedId, greetings.otherId)),
        and(eq(playerBlocks.blockedId, playerId), eq(playerBlocks.blockerId, greetings.otherId)),
      )))))
      .orderBy(desc(greetings.lastAt))
      .limit(limit);
  },
};

export type GreetingRepo = typeof greetingRepo;

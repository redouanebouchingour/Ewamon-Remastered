import { and, asc, desc, eq, gte, isNull, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { auditLog, players } from '../schema/index';
import { auditRepo } from './audit';

const ACTION = 'healers.give';
const amount = sql`(${auditLog.detail} ->> 'amount')::numeric`;

/**
 * The box for the Healers on every shop counter (content healersBox.ts). A gift is its audit row and nothing else (`healers.give { amount }`): the
 * log is never cleared, and its indexes (action + time, actor + time) answer everything asked here. `since`: the start of the season.
 */
export const healerGiftRepo = {
  /** Writes a gift down. The caller holds the player's row and has taken the money. */
  async give(tx: Tx, playerId: string, money: number, now: Date): Promise<void> {
    await auditRepo.write(tx, { actorId: playerId, action: ACTION, subject: null, detail: { amount: money } }, now);
  },

  /** What a trainer gave: this season, and in all. */
  async of(tx: Tx, playerId: string, since: Date): Promise<{ readonly season: number; readonly total: number }> {
    const [r] = await tx
      .select({ total: sql<string>`coalesce(sum(${amount}), 0)`, season: sql<string>`coalesce(sum(${amount}) filter (where ${auditLog.at} >= ${since.toISOString()}::timestamptz), 0)` })
      .from(auditLog)
      .where(and(eq(auditLog.actorId, playerId), eq(auditLog.action, ACTION)));
    return { season: Number(r?.season ?? 0), total: Number(r?.total ?? 0) };
  },

  /** Everybody together, this season. */
  async all(tx: Tx, since: Date): Promise<number> {
    const [r] = await tx.select({ n: sql<string>`coalesce(sum(${amount}), 0)` }).from(auditLog).where(and(eq(auditLog.action, ACTION), gte(auditLog.at, since)));
    return Number(r?.n ?? 0);
  },

  /** Who gave most this season; of two alike the one who was there first. Nobody banned. */
  async list(tx: Tx, since: Date, limit: number): Promise<{ readonly name: string; readonly total: number }[]> {
    const total = sql<string>`sum(${amount})`;
    const rows = await tx
      .select({ name: players.username, total })
      .from(auditLog)
      .innerJoin(players, eq(players.id, auditLog.actorId))
      .where(and(eq(auditLog.action, ACTION), gte(auditLog.at, since), isNull(players.bannedAt)))
      .groupBy(players.id, players.username)
      .orderBy(desc(total), asc(sql`max(${auditLog.at})`), asc(players.username))
      .limit(Math.min(50, Math.max(1, limit)));
    return rows.map((r) => ({ name: r.name, total: Number(r.total) }));
  },
};

export type HealerGiftRepo = typeof healerGiftRepo;

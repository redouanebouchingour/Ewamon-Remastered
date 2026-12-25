import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { guildMembers, guildPaid, guildWork, players } from '../schema/index';

export interface GuildWorkRow { readonly playerId: string; readonly name: string; readonly points: number }

/** A guild's week (migration 0041): each member's own row, summed when it is read. */
export const guildWorkRepo = {
  /** The guild of a player, id only (the hot path: every won battle asks). */
  async guildIdOf(tx: Tx, playerId: string): Promise<string | null> {
    const [m] = await tx.select({ id: guildMembers.guildId }).from(guildMembers).where(eq(guildMembers.playerId, playerId)).limit(1);
    return m?.id ?? null;
  },

  /** Adds `points` for a day that allows `cap` in all, over every guild the trainer was in that day. Returns what was added and what is theirs in this guild now. */
  async add(tx: Tx, p: { readonly guildId: string; readonly week: number; readonly day: number; readonly playerId: string; readonly points: number; readonly cap: number }): Promise<{ readonly added: number; readonly mine: number }> {
    await tx.insert(guildWork).values({ guildId: p.guildId, week: p.week, playerId: p.playerId, day: p.day }).onConflictDoNothing();
    const rows = await tx.select().from(guildWork).where(and(eq(guildWork.playerId, p.playerId), eq(guildWork.week, p.week))).for('update');
    const today = rows.reduce((n, r) => n + (r.day === p.day ? r.dayPoints : 0), 0);
    const own = rows.find((r) => r.guildId === p.guildId)!;
    const added = Math.max(0, Math.min(p.points, p.cap - today));
    if (added === 0) return { added, mine: own.points };
    const mine = own.points + added;
    await tx
      .update(guildWork)
      .set({ points: mine, day: p.day, dayPoints: (own.day === p.day ? own.dayPoints : 0) + added })
      .where(and(eq(guildWork.guildId, p.guildId), eq(guildWork.week, p.week), eq(guildWork.playerId, p.playerId)));
    return { added, mine };
  },

  async total(tx: Tx, guildId: string, week: number): Promise<number> {
    const [r] = await tx.select({ n: sql<number>`coalesce(sum(${guildWork.points}), 0)::int` }).from(guildWork).where(and(eq(guildWork.guildId, guildId), eq(guildWork.week, week)));
    return r?.n ?? 0;
  },

  /** The totals of several guilds in one week (the rooms' look, twice a minute). */
  async totals(tx: Tx, guildIds: readonly string[], week: number): Promise<Map<string, number>> {
    if (guildIds.length === 0) return new Map();
    const rows = await tx
      .select({ id: guildWork.guildId, n: sql<number>`sum(${guildWork.points})::int` })
      .from(guildWork)
      .where(and(inArray(guildWork.guildId, [...guildIds]), eq(guildWork.week, week)))
      .groupBy(guildWork.guildId);
    return new Map(rows.map((r) => [r.id, r.n]));
  },

  /** Every week this guild reached `points` in: its works stand for good. */
  async weeksOver(tx: Tx, guildId: string, points: number): Promise<number[]> {
    const rows = await tx
      .select({ week: guildWork.week })
      .from(guildWork)
      .where(eq(guildWork.guildId, guildId))
      .groupBy(guildWork.week)
      .having(sql`sum(${guildWork.points}) >= ${points}`)
      .orderBy(guildWork.week);
    return rows.map((r) => r.week);
  },

  /** Who added what this week, most first. */
  async hands(tx: Tx, guildId: string, week: number): Promise<GuildWorkRow[]> {
    return tx
      .select({ playerId: guildWork.playerId, name: players.username, points: guildWork.points })
      .from(guildWork)
      .innerJoin(players, eq(players.id, guildWork.playerId))
      .where(and(eq(guildWork.guildId, guildId), eq(guildWork.week, week), sql`${guildWork.points} > 0`))
      .orderBy(sql`${guildWork.points} desc`, players.usernameLower);
  },

  async paid(tx: Tx, playerId: string, week: number): Promise<number[]> {
    return (await tx.select({ stage: guildPaid.stage }).from(guildPaid).where(and(eq(guildPaid.playerId, playerId), eq(guildPaid.week, week)))).map((r) => r.stage);
  },

  /** Marks a stage as paid; false when it already was. */
  async pay(tx: Tx, playerId: string, week: number, stage: number): Promise<boolean> {
    return (await tx.insert(guildPaid).values({ playerId, week, stage }).onConflictDoNothing().returning({ stage: guildPaid.stage })).length > 0;
  },
};

export type GuildWorkRepo = typeof guildWorkRepo;

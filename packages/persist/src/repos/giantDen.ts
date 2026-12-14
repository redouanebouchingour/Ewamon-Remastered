import { and, asc, desc, eq } from 'drizzle-orm';
import type { Tx } from '../db';
import { denLegendCatches, denMembers, denRewards, denRuns } from '../schema/index';

/** One finished den run as the room writes it (members in seat order: the leader first). */
export interface NewDenRun {
  readonly id: string;
  readonly week: number;
  readonly leaderId: string;
  readonly depth: number;
  readonly cleared: boolean;
  readonly timeMs: number;
  readonly reason: string;
  readonly members: readonly { readonly playerId: string; readonly name: string; readonly left?: boolean }[];
}

/** A player's best den run of a week. */
export interface DenBest {
  readonly runId: string;
  readonly depth: number;
  readonly cleared: boolean;
  readonly timeMs: number;
}

export const giantDenRepo = {
  /** Writes a finished run and its crew. */
  async record(tx: Tx, run: NewDenRun, now: Date): Promise<void> {
    await tx.insert(denRuns).values({
      id: run.id,
      week: run.week,
      leaderId: run.leaderId,
      crewSize: run.members.length,
      depth: run.depth,
      cleared: run.cleared,
      timeMs: Math.max(0, Math.round(run.timeMs)),
      reason: run.reason,
      endedAt: now,
    });
    if (run.members.length > 0) {
      await tx.insert(denMembers).values(run.members.map((m, seat) => ({ runId: run.id, playerId: m.playerId, name: m.name.slice(0, 40), seat, left: m.left === true })));
    }
  },

  /** The player's best run of a week they stayed in to its end (depth desc, time asc), or null. */
  async bestOf(tx: Tx, playerId: string, week: number): Promise<DenBest | null> {
    const [row] = await tx
      .select({ id: denRuns.id, depth: denRuns.depth, cleared: denRuns.cleared, timeMs: denRuns.timeMs })
      .from(denMembers)
      .innerJoin(denRuns, eq(denRuns.id, denMembers.runId))
      .where(and(eq(denMembers.playerId, playerId), eq(denRuns.week, week), eq(denMembers.left, false)))
      .orderBy(desc(denRuns.depth), asc(denRuns.timeMs), asc(denRuns.endedAt), asc(denRuns.id))
      .limit(1);
    return row === undefined ? null : { runId: row.id, depth: row.depth, cleared: row.cleared, timeMs: row.timeMs };
  },

  /** The depths (1..4) the player was already rewarded for on the day. */
  async rewardedDepths(tx: Tx, playerId: string, dayKey: string): Promise<number[]> {
    const rows = await tx
      .select({ depth: denRewards.depth })
      .from(denRewards)
      .where(and(eq(denRewards.playerId, playerId), eq(denRewards.dayKey, dayKey)))
      .orderBy(asc(denRewards.depth));
    return rows.map((r) => r.depth);
  },

  /** Marks `depths` rewarded for the day (once each); returns the depths this call was first to mark, ascending. */
  async markRewarded(tx: Tx, playerId: string, dayKey: string, depths: readonly number[], runId: string, now: Date): Promise<number[]> {
    if (depths.length === 0) return [];
    const rows = await tx
      .insert(denRewards)
      .values([...new Set(depths)].sort((a, b) => a - b).map((depth) => ({ playerId, dayKey, depth, runId, grantedAt: now })))
      .onConflictDoNothing()
      .returning({ depth: denRewards.depth });
    return rows.map((r) => r.depth).sort((a, b) => a - b);
  },

  /** The legend the player caught in a den this week, or null. */
  async legendCaught(tx: Tx, playerId: string, week: number): Promise<string | null> {
    const [row] = await tx
      .select({ species: denLegendCatches.species })
      .from(denLegendCatches)
      .where(and(eq(denLegendCatches.playerId, playerId), eq(denLegendCatches.week, week)))
      .limit(1);
    return row?.species ?? null;
  },

  /** Claims this week's legend catch for the player: true when this call was first (the catch may go ahead). */
  async claimLegend(tx: Tx, playerId: string, week: number, species: string, runId: string, now: Date): Promise<boolean> {
    const rows = await tx
      .insert(denLegendCatches)
      .values({ playerId, week, species, runId, caughtAt: now })
      .onConflictDoNothing()
      .returning({ week: denLegendCatches.week });
    return rows.length === 1;
  },
};

export type GiantDenRepo = typeof giantDenRepo;

/**
 * Phase D14 — the battle tower streak (`player_streaks`, migration 0004). `current` counts the wins of the run in
 * progress and drops to 0 when the run ends (a loss, retiring, leaving); `best` is the longest streak ever and is
 * never lowered. Rows are created on the first write; a player without one reads `{ current: 0, best: 0 }`.
 */
import { and, asc, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { players, playerStreaks, towerRuns } from '../schema/index';
import type { PlayerRow } from '../schema/index';

export interface StreakState {
  readonly current: number;
  readonly best: number;
}

/** A battle tower run in progress (`tower_runs`, migration 0032). */
export interface TowerRunState {
  readonly runId: string;
  readonly zoneId: string;
  readonly picks: readonly string[];
  readonly startedAt: Date;
  readonly updatedAt: Date;
}

export interface StreakBoardRow {
  readonly player: PlayerRow;
  readonly current: number;
  readonly best: number;
}

const NONE: StreakState = Object.freeze({ current: 0, best: 0 });

export const streakRepo = {
  async get(tx: Tx, playerId: string): Promise<StreakState> {
    const [row] = await tx.select({ current: playerStreaks.current, best: playerStreaks.best }).from(playerStreaks).where(eq(playerStreaks.playerId, playerId)).limit(1);
    return row ?? NONE;
  },

  /** Streak rows for several players (leaderboard rows of the other modes); a missing id reads 0 / 0. */
  async byPlayers(tx: Tx, ids: readonly string[]): Promise<Map<string, StreakState>> {
    const out = new Map<string, StreakState>();
    if (ids.length === 0) return out;
    const rows = await tx
      .select({ playerId: playerStreaks.playerId, current: playerStreaks.current, best: playerStreaks.best })
      .from(playerStreaks)
      .where(inArray(playerStreaks.playerId, [...new Set(ids)]));
    for (const r of rows) out.set(r.playerId, { current: r.current, best: r.best });
    return out;
  },

  /** One more win in the run: current + 1, best = max(best, current + 1). Returns the new state. */
  async recordWin(tx: Tx, playerId: string, now: Date): Promise<StreakState> {
    const [row] = await tx
      .insert(playerStreaks)
      .values({ playerId, current: 1, best: 1, updatedAt: now })
      .onConflictDoUpdate({
        target: playerStreaks.playerId,
        set: {
          current: sql`${playerStreaks.current} + 1`,
          best: sql`greatest(${playerStreaks.best}, ${playerStreaks.current} + 1)`,
          updatedAt: now,
        },
      })
      .returning({ current: playerStreaks.current, best: playerStreaks.best });
    return row!;
  },

  /** The run ended: current = 0; best kept; the `tower_runs` row (if any) is deleted. Returns the new state. */
  async endRun(tx: Tx, playerId: string, now: Date): Promise<StreakState> {
    await tx.delete(towerRuns).where(eq(towerRuns.playerId, playerId));
    const [row] = await tx
      .insert(playerStreaks)
      .values({ playerId, current: 0, best: 0, updatedAt: now })
      .onConflictDoUpdate({ target: playerStreaks.playerId, set: { current: 0, updatedAt: now } })
      .returning({ current: playerStreaks.current, best: playerStreaks.best });
    return row!;
  },

  /** A new run (after `endRun` reset the streak): replaces any row the player had. */
  async openRun(tx: Tx, playerId: string, run: { readonly runId: string; readonly zoneId: string; readonly picks: readonly string[] }, now: Date): Promise<void> {
    const values = { playerId, runId: run.runId, zoneId: run.zoneId, picks: [...run.picks], startedAt: now, updatedAt: now };
    await tx.insert(towerRuns).values(values).onConflictDoUpdate({ target: towerRuns.playerId, set: { runId: values.runId, zoneId: values.zoneId, picks: values.picks, startedAt: now, updatedAt: now } });
  },

  /** The player's run in progress, or null. */
  async run(tx: Tx, playerId: string): Promise<TowerRunState | null> {
    const [row] = await tx.select().from(towerRuns).where(eq(towerRuns.playerId, playerId)).limit(1);
    return row === undefined ? null : { runId: row.runId, zoneId: row.zoneId, picks: row.picks, startedAt: row.startedAt, updatedAt: row.updatedAt };
  },

  /** Marks the run active at `now` (a win, a resume). No-op without a run. */
  async touchRun(tx: Tx, playerId: string, now: Date): Promise<void> {
    await tx.update(towerRuns).set({ updatedAt: now }).where(eq(towerRuns.playerId, playerId));
  },

  /**
   * `GET /leaderboard?mode=towerStreak`: players with a best streak > 0, best desc, then current desc, then
   * username_lower; banned excluded in SQL (pages stay full). pageSize clamped 1..100.
   */
  async leaderboard(tx: Tx, page: number, pageSize: number): Promise<StreakBoardRow[]> {
    const size = Math.min(100, Math.max(1, pageSize));
    const offset = Math.max(0, page - 1) * size;
    const rows = await tx
      .select({ player: players, current: playerStreaks.current, best: playerStreaks.best })
      .from(playerStreaks)
      .innerJoin(players, eq(players.id, playerStreaks.playerId))
      .where(and(isNull(players.bannedAt), gt(playerStreaks.best, 0)))
      .orderBy(desc(playerStreaks.best), desc(playerStreaks.current), asc(players.usernameLower))
      .limit(size)
      .offset(offset);
    return rows;
  },
};

export type StreakRepo = typeof streakRepo;

import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { dreamriftMembers, dreamriftRewards, dreamriftRuns, players } from '../schema/index';
import type { PlayerRow } from '../schema/index';

/** One finished run as the room writes it (members in seat order: the leader first). */
export interface NewDreamriftRun {
  readonly id: string;
  readonly dayKey: string;
  readonly leaderId: string;
  readonly depth: number;
  readonly cleared: boolean;
  readonly timeMs: number;
  readonly reason: string;
  /** `left`: out of the run before its end (still on the crew; no best, clear day or leaderboard credit) */
  readonly members: readonly { readonly playerId: string; readonly name: string; readonly left?: boolean }[];
}

/** A run on a day's board. */
export interface DreamriftBoardEntry {
  readonly rank: number;
  readonly runId: string;
  readonly depth: number;
  readonly cleared: boolean;
  readonly timeMs: number;
  /** member names at the time, leader first */
  readonly crew: readonly string[];
}

/** A player's best run of a day (any run, placed or not; `rank` null when it is not on the board). */
export interface DreamriftBest {
  readonly runId: string;
  readonly depth: number;
  readonly cleared: boolean;
  readonly timeMs: number;
  readonly rank: number | null;
}

/**
 * The runs that place on a day's board: depth ≥ 1 (a crew that never left the first stratum did not place) and no
 * banned member. `ord` is the board order (depth desc, time asc, the earlier end, then id).
 */
function placedRuns(dayKey: string) {
  return sql`
    select r.id, r.depth, r.cleared, r.time_ms, r.ended_at,
      row_number() over (order by r.depth desc, r.time_ms asc, r.ended_at asc, r.id asc)::int as rank
    from ${dreamriftRuns} r
    where r.day_key = ${dayKey} and r.depth >= 1
      and not exists (
        select 1 from ${dreamriftMembers} m join ${players} p on p.id = m.player_id
        where m.run_id = r.id and p.banned_at is not null
      )`;
}

export const dreamriftRepo = {
  /** Writes a finished run and its crew (one row per member). */
  async record(tx: Tx, run: NewDreamriftRun, now: Date): Promise<void> {
    await tx.insert(dreamriftRuns).values({
      id: run.id,
      dayKey: run.dayKey,
      leaderId: run.leaderId,
      crewSize: run.members.length,
      depth: run.depth,
      cleared: run.cleared,
      timeMs: Math.max(0, Math.round(run.timeMs)),
      reason: run.reason,
      endedAt: now,
    });
    if (run.members.length > 0) {
      await tx.insert(dreamriftMembers).values(run.members.map((m, seat) => ({ runId: run.id, playerId: m.playerId, name: m.name.slice(0, 40), seat, dayKey: run.dayKey, left: m.left === true })));
    }
  },

  /** A day's board, best first (`limit` rows from `offset`). */
  async board(tx: Tx, dayKey: string, limit: number, offset = 0): Promise<DreamriftBoardEntry[]> {
    const r = await tx.execute<{ id: string; depth: number; cleared: boolean; time_ms: number; rank: number }>(
      sql`select * from (${placedRuns(dayKey)}) b order by b.rank limit ${Math.max(0, limit)} offset ${Math.max(0, offset)}`,
    );
    const rows = [...r.rows];
    const crews = await crewsOf(tx, rows.map((x) => x.id));
    return rows.map((x) => ({ rank: Number(x.rank), runId: x.id, depth: Number(x.depth), cleared: x.cleared, timeMs: Number(x.time_ms), crew: crews.get(x.id) ?? [] }));
  },

  /** A run's place on its day's board, or null when it did not place. */
  async rankOf(tx: Tx, dayKey: string, runId: string): Promise<number | null> {
    const r = await tx.execute<{ rank: number }>(sql`select b.rank from (${placedRuns(dayKey)}) b where b.id = ${runId}`);
    const row = r.rows[0];
    return row === undefined ? null : Number(row.rank);
  },

  /** One placed run as a board entry (null when it did not place). */
  async entry(tx: Tx, dayKey: string, runId: string): Promise<DreamriftBoardEntry | null> {
    const r = await tx.execute<{ id: string; depth: number; cleared: boolean; time_ms: number; rank: number }>(sql`select * from (${placedRuns(dayKey)}) b where b.id = ${runId}`);
    const x = r.rows[0];
    if (x === undefined) return null;
    const crews = await crewsOf(tx, [x.id]);
    return { rank: Number(x.rank), runId: x.id, depth: Number(x.depth), cleared: x.cleared, timeMs: Number(x.time_ms), crew: crews.get(x.id) ?? [] };
  },

  /** The player's best run of the day (depth desc, time asc) they stayed in to its end, with its place; null before the first. */
  async bestOf(tx: Tx, playerId: string, dayKey: string): Promise<DreamriftBest | null> {
    const [row] = await tx
      .select({ id: dreamriftRuns.id, depth: dreamriftRuns.depth, cleared: dreamriftRuns.cleared, timeMs: dreamriftRuns.timeMs })
      .from(dreamriftMembers)
      .innerJoin(dreamriftRuns, eq(dreamriftRuns.id, dreamriftMembers.runId))
      .where(and(eq(dreamriftMembers.playerId, playerId), eq(dreamriftMembers.dayKey, dayKey), eq(dreamriftMembers.left, false)))
      .orderBy(sql`${dreamriftRuns.depth} desc`, asc(dreamriftRuns.timeMs), asc(dreamriftRuns.endedAt), asc(dreamriftRuns.id))
      .limit(1);
    if (row === undefined) return null;
    return { runId: row.id, depth: row.depth, cleared: row.cleared, timeMs: row.timeMs, rank: await dreamriftRepo.rankOf(tx, dayKey, row.id) };
  },

  /** How many runs ended on the day, and how many of them cleared (banned members' runs left out, as on the board). */
  async counts(tx: Tx, dayKey: string): Promise<{ readonly runs: number; readonly clears: number }> {
    const r = await tx.execute<{ runs: number; clears: number }>(sql`
      select count(*)::int as runs, count(*) filter (where r.cleared)::int as clears
      from ${dreamriftRuns} r
      where r.day_key = ${dayKey}
        and not exists (select 1 from ${dreamriftMembers} m join ${players} p on p.id = m.player_id where m.run_id = r.id and p.banned_at is not null)`);
    const row = r.rows[0];
    return { runs: Number(row?.runs ?? 0), clears: Number(row?.clears ?? 0) };
  },

  /** The depths (1..4) the player was already rewarded for on the day. */
  async rewardedDepths(tx: Tx, playerId: string, dayKey: string): Promise<number[]> {
    const rows = await tx
      .select({ depth: dreamriftRewards.depth })
      .from(dreamriftRewards)
      .where(and(eq(dreamriftRewards.playerId, playerId), eq(dreamriftRewards.dayKey, dayKey)))
      .orderBy(asc(dreamriftRewards.depth));
    return rows.map((r) => r.depth);
  },

  /** Marks `depths` rewarded for the day (once each); returns the depths this call was first to mark, ascending. */
  async markRewarded(tx: Tx, playerId: string, dayKey: string, depths: readonly number[], runId: string, now: Date): Promise<number[]> {
    if (depths.length === 0) return [];
    const rows = await tx
      .insert(dreamriftRewards)
      .values([...new Set(depths)].sort((a, b) => a - b).map((depth) => ({ playerId, dayKey, depth, runId, grantedAt: now })))
      .onConflictDoNothing()
      .returning({ depth: dreamriftRewards.depth });
    return rows.map((r) => r.depth).sort((a, b) => a - b);
  },

  /** The distinct days on which the player was in a crew that cleared the dream (and stayed to the clear). */
  async clearDays(tx: Tx, playerId: string): Promise<number> {
    const r = await tx.execute<{ n: number }>(sql`
      select count(distinct m.day_key)::int as n
      from ${dreamriftMembers} m join ${dreamriftRuns} r on r.id = m.run_id
      where m.player_id = ${playerId} and r.cleared and not m."left"`);
    return Number(r.rows[0]?.n ?? 0);
  },

  /**
   * `GET /leaderboard?mode=dreamrift`: each player's best run of the day (depth desc, time asc, the earlier end), best
   * first; only runs that place on the day's board (depth ≥ 1, no banned member) and that the player stayed in count.
   */
  async leaderboard(tx: Tx, dayKey: string, page: number, pageSize: number): Promise<{ player: PlayerRow; depth: number; timeMs: number }[]> {
    const size = Math.min(100, Math.max(1, pageSize));
    const r = await tx.execute<{ player_id: string; depth: number; time_ms: number }>(sql`
      select b.player_id, b.depth, b.time_ms from (
        select distinct on (m.player_id) m.player_id, r.depth, r.time_ms, r.ended_at
        from ${dreamriftMembers} m join ${dreamriftRuns} r on r.id = m.run_id join ${players} p on p.id = m.player_id
        where m.day_key = ${dayKey} and r.depth >= 1 and p.banned_at is null and not m."left"
          and not exists (select 1 from ${dreamriftMembers} m2 join ${players} p2 on p2.id = m2.player_id where m2.run_id = r.id and p2.banned_at is not null)
        order by m.player_id, r.depth desc, r.time_ms asc, r.ended_at asc
      ) b
      order by b.depth desc, b.time_ms asc, b.ended_at asc, b.player_id asc
      limit ${size} offset ${Math.max(0, page - 1) * size}`);
    const rows = [...r.rows];
    if (rows.length === 0) return [];
    const ps = await tx.select().from(players).where(inArray(players.id, rows.map((x) => x.player_id)));
    const byId = new Map(ps.map((p) => [p.id, p]));
    return rows.flatMap((x) => {
      const player = byId.get(x.player_id);
      return player === undefined ? [] : [{ player, depth: Number(x.depth), timeMs: Number(x.time_ms) }];
    });
  },
};

/** Member names per run, leader first (seat order). */
async function crewsOf(tx: Tx, runIds: readonly string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (runIds.length === 0) return out;
  const rows = await tx
    .select({ runId: dreamriftMembers.runId, name: dreamriftMembers.name })
    .from(dreamriftMembers)
    .where(inArray(dreamriftMembers.runId, [...runIds]))
    .orderBy(asc(dreamriftMembers.runId), asc(dreamriftMembers.seat));
  for (const r of rows) out.set(r.runId, [...(out.get(r.runId) ?? []), r.name]);
  return out;
}

export type DreamriftRepo = typeof dreamriftRepo;

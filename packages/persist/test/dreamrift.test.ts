/**
 * The Dreamrift (migration 0030): a run and its crew are written once; the day's board ranks runs by depth desc, then
 * time asc, leaves out depth-0 runs and runs with a banned member, and names the crew leader first; a player's best of
 * a day carries its place; counts; the rewards are marked once per player per day per depth; clear days count distinct
 * days; the per-player leaderboard takes each player's best run.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AnyDb } from '../src/db';
import { dreamriftRepo } from '../src/repos/dreamrift';
import { playerRepo } from '../src/repos/players';
import { T0, at, mkPlayer, openTestDb } from './helpers';

let db: AnyDb;
beforeAll(async () => {
  db = await openTestDb();
});
afterAll(async () => {
  await db.close();
});

const DAY = '2026-12-10';

describe('dreamrift', () => {
  it('records runs; the board ranks depth desc then time asc, depth 0 and banned crews left out; best, counts', async () => {
    await db.transaction(async (tx) => {
      const a = await mkPlayer(tx, 'dra');
      const b = await mkPlayer(tx, 'drb');
      const c = await mkPlayer(tx, 'drc');
      const banned = await mkPlayer(tx, 'drbanned');
      const run = (depth: number, timeMs: number, members: string[], day = DAY, cleared = depth === 4) => ({
        id: randomUUID(),
        dayKey: day,
        leaderId: members[0]!,
        depth,
        cleared,
        timeMs,
        reason: cleared ? 'cleared' : 'woken',
        members: members.map((m) => ({ playerId: m, name: m === a ? 'dra' : m === b ? 'drb' : m === c ? 'drc' : 'drbanned' })),
      });
      const r1 = run(2, 600_000, [a]);
      const r2 = run(4, 1_500_000, [b, a]);
      const r3 = run(2, 500_000, [c]);
      const r4 = run(0, 100_000, [a]);
      const r5 = run(4, 100_000, [banned, c]);
      const r6 = run(3, 100_000, [a], '2026-12-11');
      for (const [i, r] of [r1, r2, r3, r4, r5, r6].entries()) await dreamriftRepo.record(tx, r, at(i * 1000));
      await playerRepo.ban(tx, banned, 'test', T0);

      const board = await dreamriftRepo.board(tx, DAY, 10);
      expect(board.map((x) => [x.rank, x.runId])).toEqual([
        [1, r2.id],
        [2, r3.id],
        [3, r1.id],
      ]);
      expect(board[0]).toMatchObject({ depth: 4, cleared: true, timeMs: 1_500_000, crew: ['drb', 'dra'] });
      expect(await dreamriftRepo.board(tx, DAY, 1, 1)).toHaveLength(1);
      expect(await dreamriftRepo.rankOf(tx, DAY, r3.id)).toBe(2);
      expect(await dreamriftRepo.rankOf(tx, DAY, r4.id)).toBeNull();
      expect(await dreamriftRepo.rankOf(tx, DAY, r5.id)).toBeNull();
      expect(await dreamriftRepo.entry(tx, DAY, r1.id)).toMatchObject({ rank: 3, crew: ['dra'] });

      expect(await dreamriftRepo.bestOf(tx, a, DAY)).toEqual({ runId: r2.id, depth: 4, cleared: true, timeMs: 1_500_000, rank: 1 });
      expect(await dreamriftRepo.bestOf(tx, c, DAY)).toMatchObject({ runId: r5.id, rank: null });
      expect(await dreamriftRepo.bestOf(tx, b, '2026-12-11')).toBeNull();
      expect(await dreamriftRepo.counts(tx, DAY)).toEqual({ runs: 4, clears: 1 });

      const lb = await dreamriftRepo.leaderboard(tx, DAY, 1, 10);
      // each player's best placed run (a crew with a banned member does not count): a and b share the clear, then c
      expect(lb.slice(0, 2).map((x) => x.player.id).sort()).toEqual([a, b].sort());
      expect(lb.map((x) => [x.depth, x.timeMs])).toEqual([
        [4, 1_500_000],
        [4, 1_500_000],
        [2, 500_000],
      ]);
      expect(lb[2]!.player.id).toBe(c);
    });
  });

  it('rewards are marked once per player per day per depth; clear days are distinct days', async () => {
    await db.transaction(async (tx) => {
      const p = await mkPlayer(tx);
      const run1 = randomUUID();
      expect(await dreamriftRepo.rewardedDepths(tx, p, DAY)).toEqual([]);
      expect(await dreamriftRepo.markRewarded(tx, p, DAY, [2, 1], run1, T0)).toEqual([1, 2]);
      expect(await dreamriftRepo.markRewarded(tx, p, DAY, [1, 2, 3], randomUUID(), T0)).toEqual([3]);
      expect(await dreamriftRepo.rewardedDepths(tx, p, DAY)).toEqual([1, 2, 3]);
      expect(await dreamriftRepo.rewardedDepths(tx, p, '2026-12-11')).toEqual([]);
      expect(await dreamriftRepo.markRewarded(tx, p, DAY, [], run1, T0)).toEqual([]);

      const mk = (day: string, cleared: boolean) => ({ id: randomUUID(), dayKey: day, leaderId: p, depth: cleared ? 4 : 1, cleared, timeMs: 1000, reason: 'x', members: [{ playerId: p, name: 'n' }] });
      expect(await dreamriftRepo.clearDays(tx, p)).toBe(0);
      for (const r of [mk('2026-12-01', true), mk('2026-12-01', true), mk('2026-12-02', true), mk('2026-12-03', false)]) await dreamriftRepo.record(tx, r, T0);
      expect(await dreamriftRepo.clearDays(tx, p)).toBe(2);
    });
  });

  it('a member who left the run stays on its crew but earns no best, clear day or leaderboard place (migration 0031)', async () => {
    await db.transaction(async (tx) => {
      const stay = await mkPlayer(tx);
      const gone = await mkPlayer(tx);
      const id = randomUUID();
      await dreamriftRepo.record(tx, { id, dayKey: '2026-12-20', leaderId: stay, depth: 4, cleared: true, timeMs: 9_000, reason: 'cleared', members: [{ playerId: stay, name: 'stay' }, { playerId: gone, name: 'gone', left: true }] }, T0);
      expect((await dreamriftRepo.board(tx, '2026-12-20', 10))[0]!.crew).toEqual(['stay', 'gone']);
      expect(await dreamriftRepo.bestOf(tx, stay, '2026-12-20')).toMatchObject({ runId: id, rank: 1 });
      expect(await dreamriftRepo.bestOf(tx, gone, '2026-12-20')).toBeNull();
      expect(await dreamriftRepo.clearDays(tx, stay)).toBe(1);
      expect(await dreamriftRepo.clearDays(tx, gone)).toBe(0);
      expect((await dreamriftRepo.leaderboard(tx, '2026-12-20', 1, 10)).map((r) => r.player.id)).toEqual([stay]);
    });
  });
});

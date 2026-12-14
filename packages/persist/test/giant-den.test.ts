/**
 * The Giant Den (migration 0034): a run and its crew are written once; a player's best of a week (runs they left out);
 * rewards are marked once per player per day per depth; the week's legend is claimed once per player per week.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AnyDb } from '../src/db';
import { giantDenRepo } from '../src/repos/giantDen';
import { at, mkPlayer, openTestDb } from './helpers';

let db: AnyDb;
beforeAll(async () => {
  db = await openTestDb();
});
afterAll(async () => {
  await db.close();
});

describe('giant den', () => {
  it('records runs; best of a week is depth desc then time asc, left runs not counted', async () => {
    await db.transaction(async (tx) => {
      const a = await mkPlayer(tx, 'dena');
      const b = await mkPlayer(tx, 'denb');
      const run = (depth: number, timeMs: number, week: number, leftA = false) => ({
        id: randomUUID(), week, leaderId: a, depth, cleared: depth === 4, timeMs, reason: depth === 4 ? 'cleared' : 'lost',
        members: [{ playerId: a, name: 'dena', left: leftA }, { playerId: b, name: 'denb' }],
      });
      const r1 = run(2, 600_000, 10);
      const r2 = run(3, 900_000, 10);
      const r3 = run(3, 700_000, 10, true);
      const r4 = run(4, 100_000, 11);
      for (const [i, r] of [r1, r2, r3, r4].entries()) await giantDenRepo.record(tx, r, at(i * 1000));
      expect(await giantDenRepo.bestOf(tx, a, 10)).toEqual({ runId: r2.id, depth: 3, cleared: false, timeMs: 900_000 });
      expect((await giantDenRepo.bestOf(tx, b, 10))!.runId).toBe(r3.id);
      expect((await giantDenRepo.bestOf(tx, a, 11))!.cleared).toBe(true);
      expect(await giantDenRepo.bestOf(tx, a, 12)).toBeNull();
    });
  });

  it('rewards once per day per depth; the legend once per week', async () => {
    await db.transaction(async (tx) => {
      const p = await mkPlayer(tx, 'denc');
      const run = randomUUID();
      expect(await giantDenRepo.markRewarded(tx, p, '2026-12-14', [2, 1, 2], run, at(0))).toEqual([1, 2]);
      expect(await giantDenRepo.markRewarded(tx, p, '2026-12-14', [1, 2, 3], run, at(1))).toEqual([3]);
      expect(await giantDenRepo.rewardedDepths(tx, p, '2026-12-14')).toEqual([1, 2, 3]);
      expect(await giantDenRepo.rewardedDepths(tx, p, '2026-12-15')).toEqual([]);
      expect(await giantDenRepo.legendCaught(tx, p, 40)).toBeNull();
      expect(await giantDenRepo.claimLegend(tx, p, 40, 'zenryu', run, at(2))).toBe(true);
      expect(await giantDenRepo.claimLegend(tx, p, 40, 'zenryu', run, at(3))).toBe(false);
      expect(await giantDenRepo.legendCaught(tx, p, 40)).toBe('zenryu');
      expect(await giantDenRepo.claimLegend(tx, p, 41, 'hyoryu', run, at(4))).toBe(true);
    });
  });
});

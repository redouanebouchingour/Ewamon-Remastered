/** Where new players come from and how far they get: totals that stay, and the one row per player that goes. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AnyDb } from '../src/db';
import { createRepos } from '../src/repos/index';
import type { Repos } from '../src/repos/index';
import { mkPlayer, openTestDb } from './helpers';

let db: AnyDb;
let repos: Repos;
beforeAll(async () => {
  db = await openTestDb();
  repos = createRepos(db);
});
afterAll(async () => {
  await db.close();
});

const ROW = { visits: 0, signups: 0, battled: 0, nextDay: 0, weekLater: 0 };

describe('arrivals', () => {
  it('counts a step once per player, on the day of the sign-up, and only on the days that mean something', async () => {
    await db.transaction(async (tx) => {
      const a = repos.arrivals;
      const [one, two] = [await mkPlayer(tx), await mkPlayer(tx)];
      for (let i = 0; i < 3; i++) await a.visit(tx, '2027-02-27', 'tiktok');
      await a.visit(tx, '2027-02-27', 'direct');
      await a.signup(tx, one, '2027-02-27', 'tiktok');
      await a.signup(tx, two, '2027-02-27', 'tiktok');
      for (let i = 0; i < 3; i++) await a.battled(tx, one);
      await a.back(tx, one, '2027-02-27');
      expect(await a.totals(tx, '2027-02-27')).toEqual([
        { day: '2027-02-27', source: 'tiktok', ...ROW, visits: 3, signups: 2, battled: 1 },
        { day: '2027-02-27', source: 'direct', ...ROW, visits: 1 },
      ]);
      // the next day is the day after, over the end of a month too, and twice that day is once
      await a.back(tx, one, '2027-02-28');
      await a.back(tx, one, '2027-02-28');
      // the day after that and the sixth day count for nothing, a week later is day 7 to 13
      for (const day of ['2027-03-01', '2027-03-05', '2027-03-06', '2027-03-08']) await a.back(tx, one, day);
      await a.back(tx, two, '2027-03-12');
      expect((await a.totals(tx, '2027-02-27'))[0]).toEqual({ day: '2027-02-27', source: 'tiktok', visits: 3, signups: 2, battled: 1, nextDay: 1, weekLater: 2 });
    });
  });

  it('a player nobody knows the source of changes nothing', async () => {
    await db.transaction(async (tx) => {
      const old = await mkPlayer(tx);
      await repos.arrivals.battled(tx, old);
      await repos.arrivals.back(tx, old, '2028-01-02');
      expect(await repos.arrivals.totals(tx, '2028-01-01')).toEqual([]);
    });
  });

  it('forgets the player and keeps the total, and a deleted account leaves only the total too', async () => {
    await db.transaction(async (tx) => {
      const a = repos.arrivals;
      const [early, late, gone] = [await mkPlayer(tx), await mkPlayer(tx), await mkPlayer(tx)];
      await a.signup(tx, early, '2029-05-01', 'reddit');
      await a.signup(tx, late, '2029-05-02', 'reddit');
      await a.signup(tx, gone, '2029-05-02', 'reddit');
      await repos.account.erase(tx, gone, new Date('2029-05-03T10:00:00Z'));
      expect(await a.forget(tx, '2029-05-02')).toBeGreaterThanOrEqual(1);
      await a.battled(tx, early);
      await a.battled(tx, late);
      expect((await a.totals(tx, '2029-05-01')).map((r) => [r.day, r.signups, r.battled])).toEqual([['2029-05-02', 2, 1], ['2029-05-01', 1, 0]]);
    });
  });
});

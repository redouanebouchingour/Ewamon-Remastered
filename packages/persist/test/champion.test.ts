/** After the title (migration 0038): the tower by the week, a trainer's own trail of the roamer, the Daycare's stays. */
import { readFileSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AnyDb } from '../src/db';
import { championRepo as repo } from '../src/repos/champion';
import { at, mkCreature, mkPlayer, openTestDb } from './helpers';

let db: AnyDb;
beforeAll(async () => {
  db = await openTestDb();
});
afterAll(async () => {
  await db.close();
});

describe('after the title', () => {
  it('a floor of the tower pays once a week, the best climb of the week stays, and the earlier of two stands higher', async () => {
    await db.transaction(async (tx) => {
      const a = await mkPlayer(tx, 'climber_a');
      const b = await mkPlayer(tx, 'climber_b');
      expect(await repo.towerWeek(tx, a, 7)).toEqual({ best: 0, floors: 0 });
      expect(await repo.towerPay(tx, a, 7, 1, at(0))).toBe(true);
      expect(await repo.towerPay(tx, a, 7, 1, at(1))).toBe(false);
      expect(await repo.towerPay(tx, a, 7, 2, at(2))).toBe(true);
      expect(await repo.towerPay(tx, a, 7, 1, at(3))).toBe(false);
      expect(await repo.towerPay(tx, a, 8, 1, at(4))).toBe(true); // a new week
      await repo.towerReached(tx, a, 7, 9, at(5));
      expect(await repo.towerReached(tx, a, 7, 4, at(6))).toEqual({ best: 9, floors: 2 });
      await repo.towerReached(tx, b, 7, 9, at(7));
      await repo.towerReached(tx, b, 7, 9, at(1)); // as high again is no news
      expect(await repo.towerBoard(tx, 7, 10)).toEqual([{ name: 'climber_a', best: 9 }, { name: 'climber_b', best: 9 }]);
      expect(await repo.towerBoard(tx, 8, 10)).toEqual([]);
    });
  });

  it('everybody has a trail of their own, each season a new one', async () => {
    await db.transaction(async (tx) => {
      const [a, b] = [await mkPlayer(tx, 'tracker_a'), await mkPlayer(tx, 'tracker_b')];
      await repo.setTrail(tx, a, 3, { leg: 1, found: 2, hpPct: 40, caughtAt: null }, at(0));
      await repo.setTrail(tx, a, 3, { leg: 1, found: 2, hpPct: 40, caughtAt: at(9) }, at(9));
      expect(await repo.trail(tx, a, 3)).toEqual({ leg: 1, found: 2, hpPct: 40, caughtAt: at(9) });
      expect(await repo.trail(tx, b, 3)).toEqual({ leg: 0, found: 0, hpPct: 100, caughtAt: null });
      expect(await repo.trail(tx, a, 4)).toEqual({ leg: 0, found: 0, hpPct: 100, caughtAt: null });
    });
  });

  it('0046: whoever caught a roamer before the trails has caught it, and nobody else; twice is the same as once', async () => {
    const step = readFileSync(new URL('../drizzle/0046_roamer_caught_before.sql', import.meta.url), 'utf8');
    await db.transaction(async (tx) => {
      const trails = async (): Promise<number> => (await tx.execute(sql`select 1 from roamer_trails`)).rows.length;
      const before = await trails();
      // no catches at all: nothing happens
      await tx.execute(sql.raw(step));
      expect(await trails()).toBe(before);
      const [a, b, c] = [await mkPlayer(tx, 'caught_a'), await mkPlayer(tx, 'caught_b'), await mkPlayer(tx, 'caught_c')];
      // the last one belongs to an account that is gone
      await tx.execute(sql`insert into season_legends (season, species, player_id, player_name, caught_at) values (3, 'hyoryu', ${a}, 'a', ${at(5)}), (2, 'sunjaw', ${b}, 'b', ${at(1)}), (1, 'sunjaw', null, 'gone', ${at(0)})`);
      await repo.setTrail(tx, b, 2, { leg: 2, found: 1, hpPct: 40, caughtAt: null }, at(0));
      await repo.setTrail(tx, c, 3, { leg: 1, found: 2, hpPct: 60, caughtAt: null }, at(0));
      for (let i = 0; i < 2; i++) await tx.execute(sql.raw(step));
      expect((await repo.trail(tx, a, 3)).caughtAt).toEqual(at(5));
      expect(await repo.trail(tx, b, 2)).toEqual({ leg: 2, found: 1, hpPct: 40, caughtAt: at(1) });
      expect(await repo.trail(tx, b, 3)).toEqual({ leg: 0, found: 0, hpPct: 100, caughtAt: null });
      expect(await repo.trail(tx, c, 3)).toEqual({ leg: 1, found: 2, hpPct: 60, caughtAt: null });
      expect(await trails()).toBe(before + 3);
    });
  });

  it('a stay at the Daycare is known by its creature and ends with it', async () => {
    await db.transaction(async (tx) => {
      const p = await mkPlayer(tx, 'keeper_guest');
      const c = await mkCreature(tx, p, { kind: 'party', index: 0 });
      await repo.stayBegins(tx, c.id, at(0));
      await repo.stayBegins(tx, c.id, at(5));
      expect(await repo.stays(tx, [c.id])).toEqual(new Map([[c.id, at(5)]]));
      await repo.stayEnds(tx, c.id);
      expect((await repo.stays(tx, [c.id])).size).toBe(0);
    });
  });
});

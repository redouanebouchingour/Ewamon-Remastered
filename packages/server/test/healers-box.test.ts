/**
 * The box for the Healers on every shop counter (content healersBox.ts): a gift leaves the purse once and for good, in a town with a shop; the season's
 * list names who gave most, nobody banned; what somebody gave over all seasons earns its titles, each with the gift that passes its line.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BOX_TITLES, nextBoxTitle, boxFlags, seasonAt } from '@ewa/content';
import type { Tx } from '@ewa/persist';
import { api, enter, placePlayer, rawQuery, register, startServer } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 180_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const tx = <T>(fn: (t: Tx) => Promise<T>): Promise<T> => s.repos.db.transaction(fn);
const money = async (a: Account): Promise<number> => (await tx((t) => s.repos.players.byId(t, a.id)))!.money;
const give = (a: Account, amount: number) => api(s, 'POST', '/healers-box', a.access, { amount });
async function rich(purse: number, zoneId: 'mirevale' | 'mire_route' = 'mirevale'): Promise<{ a: Account; j: Joined }> {
  const a = await register(s);
  await tx((t) => s.repos.players.addMoney(t, a.id, purse));
  await placePlayer(s, a.id, zoneId, 0, 6);
  return { a, j: await enter(s, a, zoneId) };
}

describe('the box for the Healers', () => {
  it('the lines: each title once, the next one named', () => {
    expect([99_999, 100_000, 5_000_000].map((n) => boxFlags(n).length)).toEqual([0, 1, 3]);
    expect([nextBoxTitle(0)!.title, nextBoxTitle(5_000_000)]).toEqual([BOX_TITLES[0]!.title, null]);
  });

  it('takes a gift where there is a shop, no more than there is, and as often as it is given', async () => {
    const { a, j } = await rich(10_000);
    const before = await money(a);
    expect((await api(s, 'GET', '/healers-box', a.access)).body.you).toEqual({ season: 0, total: 0 });
    expect(await give(a, 99)).toMatchObject({ status: 400 });
    expect(await give(a, 1_000_001)).toMatchObject({ status: 400 });
    expect(await give(a, 900_000)).toMatchObject({ status: 409, body: { code: 'InsufficientFunds' } });
    // more at once than the purse holds: as many go in as it can pay for, never one more
    const at = await Promise.all(Array.from({ length: 6 }, () => give(a, 3_000)));
    const went = at.filter((r) => r.status === 200).length;
    expect(went).toBe(Math.floor(before / 3_000));
    expect(await money(a)).toBe(before - went * 3_000);
    expect((await api(s, 'GET', '/healers-box', a.access)).body.you).toEqual({ season: went * 3_000, total: went * 3_000 });
    expect(await rawQuery(s.db, "select count(*)::int as n from audit_log where actor_id = $1 and action = 'healers.give'", [a.id])).toEqual([{ n: went }]);
    await j.room.leave(true);

    const far = await rich(10_000, 'mire_route');
    expect(await give(far.a, 1_000)).toMatchObject({ status: 409, body: { code: 'noShopHere' } });
    await far.j.room.leave(true);
  }, 60_000);

  it('a title comes with the gift that passes its line, last season\'s gifts counted, and can be worn', async () => {
    const { a, j } = await rich(200_000);
    await tx((t) => s.repos.healerGifts.give(t, a.id, 95_000, new Date(seasonAt(s.time.clock()).startsAt - 1)));
    const wear = () => api(s, 'POST', '/profile', a.access, { title: BOX_TITLES[0]!.title });
    expect((await wear()).status).not.toBe(200);
    expect((await give(a, 4_999)).body).toMatchObject({ flags: [], you: { season: 4_999, total: 99_999 } });
    expect((await give(a, 100)).body).toMatchObject({ flags: [BOX_TITLES[0]!.flag], you: { season: 5_099, total: 100_099 } });
    expect((await give(a, 100)).body.flags).toEqual([]);
    expect((await wear()).status).toBe(200);
    await j.room.leave(true);
  }, 60_000);

  it('the list is this season\'s, the most generous first, five names, nobody banned', async () => {
    const season = seasonAt(s.time.clock());
    const now = new Date(s.time.clock());
    const people = await Promise.all(Array.from({ length: 7 }, () => register(s)));
    await tx(async (t) => {
      for (const [i, p] of people.entries()) await s.repos.healerGifts.give(t, p.id, 1_000_000 * (i + 1), now);
      await s.repos.healerGifts.give(t, people[0]!.id, 90_000_000, new Date(season.startsAt - 1));
      await s.repos.players.ban(t, people[6]!.id, 'test', now);
    });
    const v = (await api(s, 'GET', '/healers-box', people[0]!.access)).body;
    expect(v.list.map((r: { name: string; total: number }) => [r.name, r.total])).toEqual([5, 4, 3, 2, 1].map((i) => [people[i]!.username, 1_000_000 * (i + 1)]));
    expect(v.season).toBe(season.number);
    expect(v.all).toBeGreaterThanOrEqual(28_000_000);
    expect(v.you).toEqual({ season: 1_000_000, total: 91_000_000 });
  }, 60_000);
});

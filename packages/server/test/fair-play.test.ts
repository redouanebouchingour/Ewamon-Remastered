/**
 * Fair play over REST: whatever two requests do to one save at the same moment, nothing is made out of nothing and
 * nothing gets stuck.
 *
 * - every edit of a creature waits for the one before it (an item given back is given back once)
 * - a creature that is on the market or at the Daycare is not edited, locked or taken back by another road
 * - one listing that cannot be settled never holds up the others, and the money bid on it goes back
 * - a stack that is full never stops a login, a reward or somebody else's payout
 * - what villagers give away has an end every day, however often they are asked
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { zone } from '@ewa/content';
import { NPC_GIFT_CREATURES_PER_DAY, NPC_GIFT_MONEY_PER_DAY } from '@ewa/protocol';
import type { Tx } from '@ewa/persist';
import { newCreature } from '../src/game/creatures';
import { runMarketExpiry } from '../src/jobs/marketExpiry';
import { silentLogger } from '../src/log';
import { dayKey } from '../src/liveops/schedule';
import { api, content, enter, rawQuery, registerBadged as register, sleep, startServer } from './helpers';
import type { Account, TestServer } from './helpers';

const HOUR = 3_600_000;
const HELD = 'Charcoal';

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const tx = <T>(fn: (t: Tx) => Promise<T>): Promise<T> => s.repos.db.transaction(fn);
const moneyOf = async (id: string): Promise<number> => (await tx((t) => s.repos.players.byId(t, id)))!.money;

async function boxed(owner: Account, species = 'glimp', level = 12): Promise<string> {
  return tx(async (t) => (await s.repos.creatures.insert(t, newCreature(content, species, level, { ownerId: owner.id }), { kind: 'box', index: 'nextBox' })).id);
}

/**
 * Holds a row lock while `during` sends its requests, one after the other so that they queue in that order, and
 * returns their answers once the lock is gone.
 */
async function behindLock(sql: string, param: string, during: readonly (() => Promise<{ status: number; body: { code?: string } }>)[]) {
  const c = await s.db.pool.connect();
  try {
    await c.query('begin');
    await c.query(sql, [param]);
    const sent: Promise<{ status: number; body: { code?: string } }>[] = [];
    for (const go of during) {
      sent.push(go());
      await sleep(150);
    }
    await c.query('commit');
    return await Promise.all(sent);
  } finally {
    c.release();
  }
}

describe('two edits of one creature', () => {
  it('an item taken off a creature is in the bag or on the creature, never both', async () => {
    const a = await register(s);
    const cid = await boxed(a);
    await tx((t) => s.repos.inventory.add(t, a.id, HELD, 1));
    const ability = (await tx((t) => s.repos.creatures.byId(t, cid)))!.ability;
    expect((await api(s, 'POST', `/creature/${cid}/setup`, a.access, { ability, heldItem: HELD })).status).toBe(200);
    const move = (await tx((t) => s.repos.creatures.byId(t, cid)))!.moves[0]!.id;

    for (const other of [
      () => api(s, 'POST', `/creature/${cid}/nickname`, a.access, { nickname: 'Pip' }),
      () => api(s, 'POST', `/creature/${cid}/moves`, a.access, { moves: [move] }),
      () => api(s, 'POST', `/creature/${cid}/flags`, a.access, { favorite: true }),
    ]) {
      const [off, edit] = await behindLock('select id from creature_instances where id = $1 for update', cid, [
        () => api(s, 'POST', `/creature/${cid}/setup`, a.access, { ability, heldItem: null }),
        other,
      ]);
      expect(off!.status).toBe(200);
      expect(edit!.status).toBe(200);
      const [bag, on] = await tx(async (t) => [await s.repos.inventory.qty(t, a.id, HELD), (await s.repos.creatures.byId(t, cid))!.heldItem] as const);
      expect({ bag, on }).toEqual({ bag: 1, on: null });
      expect((await api(s, 'POST', `/creature/${cid}/setup`, a.access, { ability, heldItem: HELD })).status).toBe(200);
    }
  }, 60_000);
});

describe('a creature on the market', () => {
  it('is taken back only by cancelling: withdrawing it in the same moment does not put it in the party as well', async () => {
    const a = await register(s);
    const cid = await boxed(a);
    const [listed, back] = await behindLock('select id from players where id = $1 for update', a.id, [
      () => api(s, 'POST', '/marketplace/list', a.access, { creatureId: cid, startingBid: 100, buyNowPrice: null, durationHours: 12 }),
      () => api(s, 'POST', '/party/withdraw', a.access, { id: cid }),
    ]);
    expect(listed!.status).toBe(200);
    expect(back).toMatchObject({ status: 409, body: { code: 'InvalidSlot' } });
    expect((await tx((t) => s.repos.creatures.recordById(t, cid)))!.slotKind).toBe('listing');
  }, 60_000);

  it('is not edited while somebody can bid on it: no lock, no new name, no moves, no item', async () => {
    const a = await register(s);
    const cid = await boxed(a);
    const c = (await tx((t) => s.repos.creatures.byId(t, cid)))!;
    expect((await api(s, 'POST', '/marketplace/list', a.access, { creatureId: cid, startingBid: 100, buyNowPrice: null, durationHours: 12 })).status).toBe(200);
    await tx((t) => s.repos.inventory.addMany(t, a.id, { [HELD]: 1, rarecandy: 1 }));
    for (const [path, body] of [
      ['flags', { locked: true }],
      ['nickname', { nickname: 'Mine' }],
      ['moves', { moves: [c.moves[0]!.id] }],
      ['setup', { ability: c.ability, heldItem: HELD }],
    ] as const) {
      expect(await api(s, 'POST', `/creature/${cid}/${path}`, a.access, body), path).toMatchObject({ status: 409, body: { code: 'InvalidSlot' } });
    }
    expect(await api(s, 'POST', '/item/use', a.access, { item: 'rarecandy', target: cid, qty: 1 })).toMatchObject({ status: 409, body: { code: 'InvalidSlot' } });
    expect(await tx((t) => s.repos.inventory.qty(t, a.id, 'rarecandy'))).toBe(1);
    expect((await tx((t) => s.repos.creatures.recordById(t, cid)))!).toMatchObject({ locked: false, nickname: null, level: c.level });
  }, 60_000);

  it('a listing that cannot be settled is closed with its bid paid back, and the ones after it are settled as ever', async () => {
    const [seller, buyer, other] = [await register(s), await register(s), await register(s)];
    const [first, second] = [await boxed(seller), await boxed(other)];
    const list = (who: Account, creatureId: string) => api(s, 'POST', '/marketplace/list', who.access, { creatureId, startingBid: 100, buyNowPrice: null, durationHours: 12 });
    const l1 = (await list(seller, first)).body.id as string;
    const l2 = (await list(other, second)).body.id as string;
    for (const l of [l1, l2]) expect((await api(s, 'POST', `/marketplace/${l}/bid`, buyer.access, { amount: 400 })).status).toBe(200);
    const bid = await moneyOf(buyer.id);
    // a save from before the rule above: the creature stands in the party while its listing runs
    await rawQuery(s.db, "update creature_instances set owner_id = $2, slot_kind = 'box', slot_index = 77 where id = $1", [first, other.id]);

    const now = new Date(s.time.clock() + 13 * HOUR);
    expect(await runMarketExpiry({ repos: s.repos, clock: s.time.clock, log: silentLogger() }, now)).toBeGreaterThanOrEqual(2);
    const rows = await rawQuery(s.db, 'select id, status from listings where id = any($1)', [[l1, l2]]);
    expect(Object.fromEntries(rows.map((r) => [r['id'], r['status']]))).toEqual({ [l1]: 'cancelled', [l2]: 'sold' });
    expect(await moneyOf(buyer.id)).toBe(bid + 400);
    expect((await tx((t) => s.repos.creatures.recordById(t, second)))!.ownerId).toBe(buyer.id);
    expect((await tx((t) => s.repos.creatures.recordById(t, first)))!.ownerId).toBe(other.id);
  }, 60_000);

  it('a lock from before the rule does not spoil a sale: the buyer gets it, unlocked', async () => {
    const [seller, buyer] = [await register(s), await register(s)];
    const cid = await boxed(seller);
    const l = (await api(s, 'POST', '/marketplace/list', seller.access, { creatureId: cid, startingBid: 100, buyNowPrice: 500, durationHours: 12 })).body.id as string;
    await rawQuery(s.db, 'update creature_instances set locked = true where id = $1', [cid]);
    expect((await api(s, 'POST', `/marketplace/${l}/buy-now`, buyer.access)).status).toBe(200);
    expect((await tx((t) => s.repos.creatures.recordById(t, cid)))!).toMatchObject({ ownerId: buyer.id, locked: false });
  }, 60_000);

  it('a price nobody could hold is refused before the database sees it', async () => {
    const a = await register(s);
    const cid = await boxed(a);
    for (const p of [
      { startingBid: 3_000_000_000, buyNowPrice: null },
      { startingBid: 100, buyNowPrice: 3_000_000_000 },
      { startingBid: -100, buyNowPrice: null },
      { startingBid: 100.5, buyNowPrice: null },
    ]) {
      expect((await api(s, 'POST', '/marketplace/list', (await register(s)).access, { creatureId: cid, durationHours: 12, ...p })).status).toBe(400);
    }
    const l = (await api(s, 'POST', '/marketplace/list', a.access, { creatureId: cid, startingBid: 100, buyNowPrice: null, durationHours: 12 })).body.id as string;
    expect((await api(s, 'POST', `/marketplace/${l}/bid`, (await register(s)).access, { amount: 3_000_000_000 })).status).toBe(400);
  }, 60_000);
});

describe('a full stack', () => {
  it('never keeps a player out: the login works and the streak goes on', async () => {
    const a = await register(s);
    await tx(async (t) => {
      await s.repos.inventory.add(t, a.id, 'prism_orb', 999);
      const flags = (await s.repos.progress.flags(t, a.id)).filter((f) => f.startsWith('streak:'));
      await s.repos.progress.clearFlags(t, a.id, flags);
      await s.repos.progress.setFlags(t, a.id, ['streak:9', 'streak:last:2020-01-01'], new Date(s.time.clock()));
    });
    const before = await moneyOf(a.id);
    expect((await api(s, 'POST', '/auth/login', null, { username: a.username, password: 'correct horse battery' })).status).toBe(200);
    expect(await moneyOf(a.id)).toBe(before + 500);
    const [flags, qty] = await tx(async (t) => [await s.repos.progress.flags(t, a.id), await s.repos.inventory.qty(t, a.id, 'prism_orb')] as const);
    expect(flags).toContain('streak:10');
    expect(flags).toContain(`streak:last:${dayKey(s.time.clock())}`);
    expect(qty).toBe(999);
  }, 60_000);
});

describe('what villagers give away', () => {
  it('ends for the day, over every villager together and however fast they are asked; what they were given comes back', async () => {
    const a = await register(s);
    const j = await enter(s, a, 'mirevale');
    const npcs = zone('mirevale').npcs.map((n) => n.id);
    expect(npcs.length).toBeGreaterThan(1);
    const give = (npcId: string) => api(s, 'POST', '/npc/act', a.access, { npcId, action: 'giveMoney' });
    const start = await moneyOf(a.id);
    await Promise.all(npcs.flatMap((n) => [give(n), give(n), give(n), give(n)]));
    for (const n of npcs) await give(n);
    expect(await moneyOf(a.id)).toBeLessThanOrEqual(start + NPC_GIFT_MONEY_PER_DAY);
    expect(await give(npcs[0]!)).toMatchObject({ status: 409, body: { code: 'npcPurseEmpty' } });
    // a purse that rests an hour fills again, the day's end does not
    s.time.advance(2 * HOUR);
    for (const n of npcs) await give(n);
    const all = await rawQuery(s.db, "select coalesce(sum((detail->>'amount')::int), 0)::int as n from audit_log where actor_id = $1 and action = 'npc.giveMoney'", [a.id]);
    expect(all[0]!['n']).toBeLessThanOrEqual(NPC_GIFT_MONEY_PER_DAY * 2); // the two hours may cross midnight
    // money lent to a villager is not theirs to keep
    const had = await moneyOf(a.id);
    expect((await api(s, 'POST', '/npc/act', a.access, { npcId: npcs[0]!, action: 'takeMoney', amount: 700 })).status).toBe(200);
    expect((await api(s, 'POST', '/npc/act', a.access, { npcId: npcs[0]!, action: 'giveMoney', amount: 700 })).body).toMatchObject({ amount: 700, money: had });
    await j.room.leave(true);
  }, 60_000);

  it('an Ewamon from a villager: once each, a few a day', async () => {
    const a = await register(s);
    const j = await enter(s, a, 'mirevale');
    const npcs = zone('mirevale').npcs.map((n) => n.id);
    const one = await Promise.all([0, 1, 2, 3].map(() => api(s, 'POST', '/npc/act', a.access, { npcId: npcs[0]!, action: 'giveCreature' })));
    expect(one.filter((r) => r.status === 200)).toHaveLength(1);
    let got = 1;
    for (let round = 0; round < 3; round++) {
      s.time.advance(11 * 60_000);
      for (const n of npcs) if ((await api(s, 'POST', '/npc/act', a.access, { npcId: n, action: 'giveCreature' })).status === 200) got++;
    }
    expect(got).toBeLessThanOrEqual(NPC_GIFT_CREATURES_PER_DAY * 2); // (midnight)
    await j.room.leave(true);
  }, 60_000);
});

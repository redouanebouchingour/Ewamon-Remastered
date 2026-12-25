/**
 * Money changes hands between trainers from the first badge on (content purse.ts; SPEC §30.7.5):
 *
 * - before it a trade is a swap: Ewamon for Ewamon, no money, nothing in their hands
 * - the market is for looking: nobody lists, bids or buys; the market's own stall is open to everybody
 * - who wears a badge trades and sells as ever, and what was already up for sale ends as it always did
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BADGE_ORDER, getHeightfield, nearestWalkable } from '@ewa/content';
import type { Tx } from '@ewa/persist';
import { newCreature } from '../src/game/creatures';
import { api, content, enter, ofType, placePlayer, register, startServer, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

const HELD = 'Charcoal';
let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 180_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const tx = <T>(fn: (t: Tx) => Promise<T>): Promise<T> => s.repos.db.transaction(fn);
const badge = (a: Account): Promise<unknown> => tx((t) => s.repos.progress.awardBadge(t, a.id, BADGE_ORDER[0]!, new Date(s.time.clock())));
const money = async (a: Account): Promise<number> => (await tx((t) => s.repos.players.byId(t, a.id)))!.money;
const owner = async (id: string): Promise<string> => (await tx((t) => s.repos.creatures.recordById(t, id)))!.ownerId;
const give = (a: Account, species: string, held: string | null = null): Promise<string> =>
  tx(async (t) => (await s.repos.creatures.insert(t, { ...newCreature(content, species, 9, { ownerId: a.id }), heldItem: held }, { kind: 'box', index: 'nextBox' })).id);

interface Trader { readonly acc: Account; readonly j: Joined }
async function side(x: number, badged: boolean): Promise<Trader> {
  const acc = await register(s);
  if (badged) await badge(acc);
  const p = nearestWalkable(getHeightfield('mirevale'), x, 6, 12)!;
  await placePlayer(s, acc.id, 'mirevale', p[0], p[1]);
  return { acc, j: await enter(s, acc, 'mirevale') };
}
const last = (t: Trader) => ofType(t.j.msgs, 'tradeUpdate').at(-1)!;
const refusals = (t: Trader): (string | null)[] => ofType(t.j.msgs, 'error').map((m) => m.detail);

/** Two trainers with a trade open between them. */
async function atTheTable(aBadge: boolean, bBadge: boolean): Promise<[Trader, Trader, string]> {
  const [a, b] = [await side(0, aBadge), await side(1.5, bBadge)];
  await waitFor(() => a.j.room.state.players.has(b.acc.id) && b.j.room.state.players.has(a.acc.id), 5_000);
  a.j.room.send('tradeRequest', { targetId: b.acc.id });
  await waitFor(() => ofType(b.j.msgs, 'tradeUpdate').length === 1, 5_000);
  const { tradeId } = last(b);
  b.j.room.send('tradeReply', { tradeId, accept: true });
  await waitFor(() => last(a).phase === 'open', 5_000);
  return [a, b, tradeId];
}
async function agree(a: Trader, b: Trader, tradeId: string): Promise<void> {
  const { offerHash } = last(a);
  for (const t of [a, b]) t.j.room.send('tradeConfirm', { tradeId, offerHash });
}

describe('a trade before the first badge', () => {
  it('is a swap: two who start together trade an Ewamon each, and no money goes over', async () => {
    const [a, b, tradeId] = await atTheTable(false, false);
    expect(last(a).barter).toBe(true);
    const [mine, theirs] = [await give(a.acc, 'glimp'), await give(b.acc, 'mossling')];
    const before = [await money(a.acc), await money(b.acc)];
    a.j.room.send('tradeOffer', { tradeId, creatureIds: [], money: 1 });
    await waitFor(() => refusals(a).includes('firstBadge'), 5_000);
    a.j.room.send('tradeOffer', { tradeId, creatureIds: [mine], money: 0 });
    await waitFor(() => last(b).offers.some((o) => o.creatureIds.includes(mine)), 5_000);
    b.j.room.send('tradeOffer', { tradeId, creatureIds: [theirs], money: 0 });
    await waitFor(() => last(a).offers.some((o) => o.creatureIds.includes(theirs)), 5_000);
    await agree(a, b, tradeId);
    await waitFor(() => last(a).phase === 'complete' && last(b).phase === 'complete', 5_000);
    expect([await owner(mine), await owner(theirs)]).toEqual([b.acc.id, a.acc.id]);
    expect([await money(a.acc), await money(b.acc)]).toEqual(before);
    for (const t of [a, b]) await t.j.room.leave(true);
  }, 60_000);

  it('carries nothing in its hands either, also when the item is put there after the offer', async () => {
    const [a, b, tradeId] = await atTheTable(false, true);
    const [holding, bare] = [await give(a.acc, 'glimp', HELD), await give(a.acc, 'mossling')];
    a.j.room.send('tradeOffer', { tradeId, creatureIds: [holding], money: 0 });
    await waitFor(() => refusals(a).includes('firstBadgeItem'), 5_000);
    // the one with the badge cannot pay into it either: it is one trade
    b.j.room.send('tradeOffer', { tradeId, creatureIds: [], money: 500 });
    await waitFor(() => refusals(b).includes('firstBadge'), 5_000);

    a.j.room.send('tradeOffer', { tradeId, creatureIds: [bare], money: 0 });
    await waitFor(() => last(b).offers.some((o) => o.creatureIds.includes(bare)), 5_000);
    await tx((t) => s.repos.inventory.add(t, a.acc.id, HELD, 1));
    const { ability } = (await tx((t) => s.repos.creatures.byId(t, bare)))!;
    expect((await api(s, 'POST', `/creature/${bare}/setup`, a.acc.access, { ability, heldItem: HELD })).status).toBe(200);
    const n = refusals(b).length;
    await agree(a, b, tradeId);
    await waitFor(() => refusals(b).length > n, 5_000);
    expect(refusals(b).slice(n)).toContain('firstBadgeItem');
    expect(await owner(bare)).toBe(a.acc.id);
    for (const t of [a, b]) await t.j.room.leave(true);
  }, 60_000);

  it('from the first badge on, on both sides, money and items go over as they always did', async () => {
    const [a, b, tradeId] = await atTheTable(true, true);
    expect(last(a).barter).toBeUndefined();
    const holding = await give(a.acc, 'glimp', HELD);
    const before = [await money(a.acc), await money(b.acc)] as const;
    a.j.room.send('tradeOffer', { tradeId, creatureIds: [holding], money: 0 });
    await waitFor(() => last(b).offers.some((o) => o.creatureIds.includes(holding)), 5_000);
    b.j.room.send('tradeOffer', { tradeId, creatureIds: [], money: 500 });
    await waitFor(() => last(a).offers.some((o) => o.money === 500), 5_000);
    await agree(a, b, tradeId);
    await waitFor(() => last(a).phase === 'complete', 5_000);
    expect([await money(a.acc), await money(b.acc)]).toEqual([before[0] + 500, before[1] - 500]);
    expect((await tx((t) => s.repos.creatures.byId(t, holding)))!.heldItem).toBe(HELD);
    for (const t of [a, b]) await t.j.room.leave(true);
  }, 60_000);
});

describe('the market before the first badge', () => {
  it('is for looking; the stall sells to everybody; with a badge it opens', async () => {
    const [seller, fresh] = [await register(s), await register(s)];
    const cid = await give(seller, 'glimp');
    const up = { creatureId: cid, startingBid: 100, buyNowPrice: 900, durationHours: 12 };
    expect(await api(s, 'POST', '/marketplace/list', seller.access, up)).toMatchObject({ status: 409, body: { code: 'firstBadge' } });
    await badge(seller);
    const l = (await api(s, 'POST', '/marketplace/list', seller.access, up)).body.id as string;
    const before = await money(fresh);
    expect(await api(s, 'POST', `/marketplace/${l}/bid`, fresh.access, { amount: 100 })).toMatchObject({ status: 409, body: { code: 'firstBadge' } });
    expect(await api(s, 'POST', `/marketplace/${l}/buy-now`, fresh.access)).toMatchObject({ status: 409, body: { code: 'firstBadge' } });
    expect(await money(fresh)).toBe(before);
    expect((await api(s, 'GET', `/marketplace/${l}`, fresh.access)).status).toBe(200);
    expect((await api(s, 'GET', '/marketplace', fresh.access)).body.listings.some((x: { id: string }) => x.id === l)).toBe(true);

    await tx((t) => s.repos.players.addMoney(t, fresh.id, 50_000));
    const stall = (await api(s, 'GET', '/marketplace/stall', fresh.access)).body;
    expect((await api(s, 'POST', '/marketplace/stall/buy', fresh.access, { slot: stall.offers[0].slot, dayKey: stall.dayKey })).status).toBe(200);

    await badge(fresh);
    expect((await api(s, 'POST', `/marketplace/${l}/buy-now`, fresh.access)).status).toBe(200);
    expect(await owner(cid)).toBe(fresh.id);
  }, 60_000);

  it('what somebody without a badge already had up for sale can be taken back', async () => {
    const a = await register(s);
    const cid = await give(a, 'glimp');
    const l = await tx((t) => s.repos.market.create(t, { sellerId: a.id, creatureId: cid, startingBid: 100, buyNowPrice: null, durationHours: 12 }, new Date(s.time.clock())));
    expect((await api(s, 'POST', `/marketplace/${l.id}/cancel`, a.access)).status).toBe(200);
    expect((await tx((t) => s.repos.creatures.recordById(t, cid)))!.slotKind).toBe('box');
  }, 30_000);
});

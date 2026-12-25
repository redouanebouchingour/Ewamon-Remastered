/**
 * What one player can do to another (real server, REST and SDK clients):
 *
 * - names and texts: nothing blocked over a creature, nothing unseen in a motto, no guild that only looks like another
 * - a "no" is good for a while; a stranger who gets no answer stops after three messages; blocking always works
 * - a trade shows what is given, and what was agreed to is what changes hands
 * - where somebody is, is for friends
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Tx } from '@ewa/persist';
import { newCreature } from '../src/game/creatures';
import { ASK_WAIT_MS, Asked } from '../src/rooms/asked';
import { mailbox } from '../src/rest/routes/auth';
import { STRANGER_DMS } from '../src/rest/routes/social';
import { api, content, enter, ofType, placePlayer, registerBadged as register, sleep, startServer, uniqueName, waitFor } from './helpers';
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
let spot = 0;
async function inTown(acc?: Account): Promise<{ acc: Account; j: Joined }> {
  const a = acc ?? (await register(s));
  await placePlayer(s, a.id, 'mirevale', (spot++ % 4) * 0.8, 6);
  return { acc: a, j: await enter(s, a, 'mirevale') };
}
const errors = (j: Joined): (string | null)[] => ofType(j.msgs, 'error').map((m) => m.detail);

describe('names and texts', () => {
  it('a creature, a motto and a guild go by the rules of a message', async () => {
    const a = await register(s);
    const cid = (await api(s, 'GET', '/me', a.access)).body.party[0].id as string;
    expect(await api(s, 'POST', `/creature/${cid}/nickname`, a.access, { nickname: 'b1tch' })).toMatchObject({ status: 400, body: { code: 'blockedWord' } });
    expect((await api(s, 'POST', `/creature/${cid}/nickname`, a.access, { nickname: '\u3164\u200b\u2800' })).status).toBe(400);
    expect((await api(s, 'POST', `/creature/${cid}/nickname`, a.access, { nickname: 'Pip\u202E' })).body.nickname).toBe('Pip');
    expect((await api(s, 'POST', '/profile', a.access, { motto: 'left\u202Eright\u200b  now' })).body.motto).toBe('leftright now');
    expect((await api(s, 'POST', '/profile', a.access, { motto: '' })).body.motto).toBe('');
    await tx((t) => s.repos.players.addMoney(t, a.id, 20_000));
    for (const name of ['\u200b\u200b\u200b', 'Ew\u0430mon fans', 'Two  spaces', '\u202Eabc', 'b1tches', 'The Ewamon Team']) {
      expect((await api(s, 'POST', '/guilds', a.access, { name, tag: 'QQ1' })).status, name).toBe(400);
    }
    const ok = uniqueName('Été ');
    expect((await api(s, 'POST', '/guilds', a.access, { name: ok, tag: `Q${String(Date.now()).slice(-3)}` })).status).toBe(200);
  }, 60_000);
});

describe('asking', () => {
  it('waits longer each time, forgets it after a yes or a quiet while, and never holds back the other way round', () => {
    const q = new Asked();
    expect(q.wait('a', 'b', 0)).toBe(0);
    q.no('a', 'b', 0);
    expect(q.wait('a', 'b', 0)).toBe(ASK_WAIT_MS);
    expect(q.wait('b', 'a', 0)).toBe(0);
    expect(q.wait('a', 'c', 0)).toBe(0);
    q.no('a', 'b', ASK_WAIT_MS);
    expect(q.wait('a', 'b', ASK_WAIT_MS)).toBe(2 * ASK_WAIT_MS);
    for (let i = 0; i < 20; i++) q.no('a', 'b', ASK_WAIT_MS);
    expect(q.wait('a', 'b', ASK_WAIT_MS)).toBe(15 * 60_000);
    q.yes('a', 'b');
    expect(q.wait('a', 'b', ASK_WAIT_MS)).toBe(0);
  });

  it('in the room: after a no, neither a battle nor a trade is asked again at once', async () => {
    const [a, b] = [await inTown(), await inTown()];
    a.j.room.send('challenge', { targetId: b.acc.id });
    await waitFor(() => ofType(b.j.msgs, 'challengeReceived').length === 1, 5000);
    b.j.room.send('challengeReply', { fromId: a.acc.id, accept: false });
    await waitFor(() => ofType(a.j.msgs, 'challengeResult').length === 1, 5000);
    s.time.advance(6_000); // past the message limits
    a.j.room.send('challenge', { targetId: b.acc.id });
    a.j.room.send('tradeRequest', { targetId: b.acc.id });
    await waitFor(() => errors(a.j).filter((d) => d === 'askedJustNow').length === 2, 5000);
    expect(ofType(b.j.msgs, 'challengeReceived')).toHaveLength(1);
    expect(ofType(b.j.msgs, 'tradeUpdate')).toHaveLength(0);
    // the one who said no may change their mind
    b.j.room.send('challenge', { targetId: a.acc.id });
    await waitFor(() => ofType(a.j.msgs, 'challengeReceived').length === 1, 5000);
    for (const x of [a, b]) await x.j.room.leave(true);
  }, 60_000);

  it('a stranger leaves three messages and waits for an answer; a block empties the list; blocking has room when everything else is used up', async () => {
    const [a, b] = [await register(s), await register(s)];
    const say = (from: Account, to: Account, text: string) => api(s, 'POST', `/messages/${to.username}`, from.access, { text });
    for (let i = 0; i < STRANGER_DMS; i++) expect((await say(a, b, `hello ${i}`)).status).toBe(200);
    expect(await say(a, b, 'hello?')).toMatchObject({ status: 409, body: { code: 'waitForAnswer' } });
    expect((await say(b, a, 'hi')).status).toBe(200);
    expect((await say(a, b, 'there you are')).status).toBe(200);
    expect((await api(s, 'GET', '/conversations', b.access)).body.conversations).toHaveLength(1);
    // the friend requests of the hour are spent: the block still goes through
    for (let i = 0; i < 20; i++) await s.booted.runtime.limiter.allow(b.id, 'friendReq');
    expect((await api(s, 'POST', '/social/block', b.access, { username: a.username })).status).toBe(200);
    expect((await api(s, 'GET', '/conversations', b.access)).body.conversations).toEqual([]);
    expect((await api(s, 'GET', '/me', b.access)).body.unreadDm).toEqual({});
    expect((await say(a, b, 'why')).body.code).toBe('dmsClosed');
  }, 60_000);
});

describe('a trade', () => {
  it('shows both sides what is given; a creature changed after that is shown again, and nobody has agreed to it', async () => {
    const [a, b] = [await inTown(), await inTown()]; // both wear a badge: money and a held item may change hands
    const cid = await tx(async (t) => {
      const c = await s.repos.creatures.insert(t, { ...newCreature(content, 'titanox', 44, { ownerId: a.acc.id }), heldItem: HELD }, { kind: 'box', index: 'nextBox' });
      return c.id;
    });
    const updates = (j: Joined) => ofType(j.msgs, 'tradeUpdate');
    a.j.room.send('tradeRequest', { targetId: b.acc.id });
    await waitFor(() => updates(b.j).length > 0, 5000);
    const tradeId = updates(b.j)[0]!.tradeId;
    b.j.room.send('tradeReply', { tradeId, accept: true });
    await waitFor(() => updates(a.j).at(-1)?.phase === 'open', 5000);
    a.j.room.send('tradeOffer', { tradeId, creatureIds: [cid], money: 0 });
    b.j.room.send('tradeOffer', { tradeId, creatureIds: [], money: 500 });
    const refused = () => [...errors(a.j), ...errors(b.j)];
    await waitFor(() => refused().length > 0 || (updates(b.j).at(-1)!.offers.some((o) => o.creatureIds.length === 1) && updates(b.j).at(-1)!.offers.some((o) => o.money === 500)), 5000);
    expect(refused()).toEqual([]); // a refusal says so here, and not as a wait that runs out
    expect(updates(b.j).at(-1)!.creatures).toMatchObject([{ id: cid, speciesId: 'titanox', level: 44, heldItem: HELD }]);
    // b agrees; a takes the item off and agrees to the same ids
    b.j.room.send('tradeConfirm', { tradeId, offerHash: updates(b.j).at(-1)!.offerHash });
    await waitFor(() => updates(a.j).at(-1)?.phase === 'confirming', 5000);
    const c = (await tx((t) => s.repos.creatures.byId(t, cid)))!;
    expect((await api(s, 'POST', `/creature/${cid}/setup`, a.acc.access, { ability: c.ability, heldItem: null })).status).toBe(200);
    a.j.room.send('tradeConfirm', { tradeId, offerHash: updates(a.j).at(-1)!.offerHash });
    await waitFor(() => errors(a.j).includes('offerChanged'), 5000);
    expect((await tx((t) => s.repos.creatures.byId(t, cid)))!.ownerId).toBe(a.acc.id);
    expect(updates(b.j).at(-1)).toMatchObject({ phase: 'open', creatures: [{ id: cid, heldItem: null }] });
    expect(updates(b.j).at(-1)!.offers.some((o) => o.confirmed)).toBe(false);
    // both look again and agree
    s.time.advance(2_000);
    for (const x of [a, b]) {
      x.j.room.send('tradeConfirm', { tradeId, offerHash: updates(x.j).at(-1)!.offerHash });
      await sleep(300);
    }
    await waitFor(() => updates(b.j).at(-1)?.phase === 'complete', 5000);
    expect((await tx((t) => s.repos.creatures.byId(t, cid)))!.ownerId).toBe(b.acc.id);
    for (const x of [a, b]) await x.j.room.leave(true);
  }, 60_000);
});

describe('where somebody is', () => {
  it('is for friends: a request nobody answered shows neither place nor time', async () => {
    const a = await register(s);
    const b = await inTown();
    await api(s, 'POST', '/friends/request', a.access, { username: b.acc.username });
    const wait = (await api(s, 'GET', '/friends', a.access)).body.outgoing[0];
    expect(wait).toMatchObject({ username: b.acc.username, online: false, zoneId: null, inBattle: false });
    await api(s, 'POST', '/friends/accept', b.acc.access, { username: a.username });
    expect((await api(s, 'GET', '/friends', a.access)).body.friends[0]).toMatchObject({ online: true, zoneId: 'mirevale' });
    await b.j.room.leave(true);
  }, 60_000);
});

describe('accounts', () => {
  it('two sign-ups for one name at the same moment: one account, one "taken"', async () => {
    const name = uniqueName('twin');
    const go = (i: number) => s.booted.rest.inject({ method: 'POST', url: '/auth/register', payload: { username: name, email: `${name}${i}@t.test`, password: 'correct horse battery' }, remoteAddress: `10.9.${i}.1` });
    const r = await Promise.all([go(1), go(2), go(3)]);
    expect(r.map((x) => x.statusCode).sort()).toEqual([200, 409, 409]);
    for (const x of r) if (x.statusCode === 409) expect(x.json()).toMatchObject({ code: 'taken', field: 'username' });
  }, 60_000);

  it('a plus sign is no second mailbox', () => {
    expect(mailbox('Name+1@Host.test')).toBe('name@host.test');
    expect(mailbox('name@host.test')).toBe('name@host.test');
  });
});

/**
 * What somebody can do about another player (real server, REST and SDK clients): a report reaches an admin with what was
 * said; a mute holds in the world, in messages and over a restart; an admin takes words down; a ban takes the name off
 * the walls and leaves the guild to the others.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Tx } from '@ewa/persist';
import { RECENT_LINES, RECENT_MS, RecentChat, muteText } from '../src/chat/speech';
import { api, enter, ofType, placePlayer, rawQuery, register, startServer, uniqueName, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 180_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const tx = <T>(fn: (t: Tx) => Promise<T>): Promise<T> => s.repos.db.transaction(fn);
let spot = 0;
async function inTown(): Promise<{ acc: Account; j: Joined }> {
  const acc = await register(s);
  await placePlayer(s, acc.id, 'mirevale', (spot++ % 4) * 0.8, 6);
  return { acc, j: await enter(s, acc, 'mirevale') };
}
async function admin(): Promise<Account> {
  const a = await register(s);
  await tx((t) => s.repos.players.setAdmin(t, a.id, true));
  return a;
}

describe('somebody can do something about it', () => {
  it('a report reaches an admin with what was said, once per pair; a mute holds everywhere; both end when an admin says so', async () => {
    const boss = await admin();
    const [a, b] = [await inTown(), await inTown()];
    a.j.room.send('chat', { text: 'I will find out where you live' });
    await waitFor(() => ofType(b.j.msgs, 'chat').length === 1, 5000);
    await api(s, 'POST', `/messages/${b.acc.username}`, a.acc.access, { text: 'answer me' });
    for (const note of ['he threatens me', 'he goes on']) expect((await api(s, 'POST', '/social/report', b.acc.access, { username: a.acc.username, kind: 'chat', note })).status).toBe(204);
    expect((await api(s, 'POST', '/social/report', b.acc.access, { username: b.acc.username, kind: 'chat' })).status).toBe(409);
    expect((await api(s, 'GET', '/admin/reports', b.acc.access)).status).toBe(403);
    const mine = async () => (await api(s, 'GET', '/admin/reports', boss.access)).body.reports.filter((r: { target: string }) => r.target === a.acc.username);
    const [r, ...more] = await mine();
    expect(more).toEqual([]);
    expect(r).toMatchObject({ reporter: b.acc.username, kind: 'chat', note: 'he goes on', others: 1, mutedUntil: null, context: { zoneId: 'mirevale', chat: [{ text: 'I will find out where you live' }], dms: [{ mine: false, text: 'answer me' }] } });

    expect((await api(s, 'POST', '/admin/mute', b.acc.access, { username: a.acc.username, minutes: 60 })).status).toBe(403);
    expect((await api(s, 'POST', '/admin/mute', boss.access, { username: a.acc.username, minutes: 60, reason: 'threats' })).status).toBe(204);
    a.j.room.send('chat', { text: 'can you hear me' });
    await waitFor(() => ofType(a.j.msgs, 'toast').some((t) => t.text.startsWith('An admin has muted you')), 5000);
    expect(ofType(b.j.msgs, 'chat')).toHaveLength(1);
    await api(s, 'POST', `/messages/${a.acc.username}`, b.acc.access, { text: 'stop' });
    expect(await api(s, 'POST', `/messages/${b.acc.username}`, a.acc.access, { text: 'no' })).toMatchObject({ status: 403, body: { code: 'muted' } });
    // a new process knows it too
    await s.booted.runtime.mutes.refresh();
    expect(s.booted.runtime.mutes.mutedUntil(a.acc.id)).not.toBeNull();
    expect((await mine())[0].mutedUntil).not.toBeNull();

    expect((await api(s, 'POST', '/admin/reports/close', boss.access, { id: r.id, all: true })).status).toBe(204);
    expect(await mine()).toEqual([]);
    expect((await api(s, 'POST', '/admin/mute', boss.access, { username: a.acc.username, minutes: 0 })).status).toBe(204);
    expect((await api(s, 'POST', `/messages/${b.acc.username}`, a.acc.access, { text: 'sorry' })).status).toBe(200);
    for (const x of [a, b]) await x.j.room.leave(true);
  }, 90_000);

  it('an admin takes a player\'s words down; a ban frees the camp, leaves the guild to the others and takes the name off the walls', async () => {
    const boss = await admin();
    const [a, b] = [await register(s), await register(s)];
    const now = new Date(s.time.clock());
    const cid = (await api(s, 'GET', '/me', a.access)).body.party[0].id as string;
    await api(s, 'POST', `/creature/${cid}/nickname`, a.access, { nickname: 'Rude' });
    await api(s, 'POST', '/profile', a.access, { motto: 'rude too' });
    const guild = await tx(async (t) => {
      await s.repos.players.addMoney(t, a.id, 10_000);
      const g = await s.repos.social.createGuild(t, { leaderId: a.id, name: uniqueName('Wardens '), tag: `W${String(Date.now()).slice(-3)}`, cost: 0 }, now);
      await s.repos.social.joinGuild(t, g.id, b.id, now);
      await s.repos.social.setMotd(t, g.id, a.id, 'rude as well');
      await s.repos.camps.claim(t, { zoneId: 'mire_route', ownerId: a.id, ownerName: a.username, name: 'Rude camp', guard: await s.repos.creatures.party(t, a.id) }, now);
      await s.repos.legends.claim(t, 9_001, 'zenryu', a.id, a.username, now);
      return g.id;
    });
    expect((await api(s, 'POST', '/admin/clean', boss.access, { username: a.username, what: ['motto', 'nicknames', 'camp', 'guildMessage'] })).status).toBe(204);
    const seen = await tx(async (t) => ({ motto: (await s.repos.players.byId(t, a.id))!.motto, nick: (await s.repos.creatures.byId(t, cid))!.nickname, camp: (await s.repos.camps.byOwner(t, a.id))!.name, motd: (await s.repos.social.guildById(t, guild))!.motd }));
    expect(seen).toMatchObject({ motto: '', nick: null, motd: '' });
    expect(seen.camp).not.toBe('Rude camp');

    expect((await api(s, 'POST', '/admin/ban', boss.access, { username: a.username, reason: 'test' })).status).toBe(204);
    const after = await tx(async (t) => ({ camp: await s.repos.camps.of(t, 'mire_route'), guild: (await s.repos.social.guildById(t, guild))!, legend: await s.repos.legends.of(t, 9_001) }));
    expect(after).toMatchObject({ camp: null, guild: { leaderId: b.id, memberCount: 1 }, legend: { playerName: 'a trainer' } });
    expect((await api(s, 'POST', '/admin/unban', boss.access, { username: a.username })).status).toBe(204);
    expect(await tx((t) => s.repos.legends.of(t, 9_001))).toMatchObject({ playerName: a.username });
    expect(await rawQuery(s.db, "select action from audit_log where subject = $1 and action like 'admin.%' order by id", [a.id])).toEqual([{ action: 'admin.clean' }, { action: 'admin.ban' }, { action: 'admin.unban' }]);
  }, 60_000);

  it('what was said is kept for half an hour, ten lines a head; a mute says how long', () => {
    let now = 0;
    const r = new RecentChat(() => now);
    for (let i = 0; i < 15; i++) r.said('a', `line ${i}`);
    expect(r.of('a')).toHaveLength(RECENT_LINES);
    expect(r.of('a').at(-1)!.text).toBe('line 14');
    now = RECENT_MS + 1;
    r.said('b', 'hello');
    expect(r.of('a')).toEqual([]);
    expect(muteText(60_000, 0)).toContain('1 minute.');
    expect(muteText(3 * 3_600_000, 0)).toContain('3 hours');
    expect(muteText(3 * 86_400_000, 0)).toContain('3 days');
  });
});

/**
 * §30.7 social against a real server: friends (FriendView online/zoneId/inBattle from presence), persisted DMs
 * pushed live as `dm` to the recipient's room, the DM filter (hard reject), mark-read → /me unreadDm, and the
 * `ewa:profile` refresh of `PlayerState.guildTag` / `body` while the player is in a room.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api, enter, ofType, register, sleep, startServer, waitFor } from './helpers';
import type { TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

describe('friends (§30.7.1)', () => {
  it('request → incoming/outgoing; accept → friends with presence fields; decline, remove; self 409, banned/unknown 404; a reverse request accepts', async () => {
    const a = await register(s);
    const b = await register(s);
    const c = await register(s);
    const req = await api(s, 'POST', '/friends/request', a.access, { username: b.username.toUpperCase() });
    expect(req.status).toBe(200);
    expect(req.body.outgoing.map((f: { id: string }) => f.id)).toEqual([b.id]);
    const bView = await api(s, 'GET', '/friends', b.access);
    expect(bView.body.incoming.map((f: { id: string }) => f.id)).toEqual([a.id]);
    expect((await api(s, 'GET', '/me', b.access)).body.friendRequests).toBe(1);
    // b is offline; after b enters a zone the friend view says online + zone
    const acc = await api(s, 'POST', '/friends/accept', b.access, { username: a.username });
    expect(acc.body.friends.map((f: { id: string }) => f.id)).toEqual([a.id]);
    let aView = (await api(s, 'GET', '/friends', a.access)).body.friends[0];
    expect(aView).toMatchObject({ id: b.id, username: b.username, online: false, zoneId: null, inBattle: false });
    expect(typeof aView.lastSeenAt).toBe('string');
    const jb = await enter(s, b, 'mirevale');
    aView = (await api(s, 'GET', '/friends', a.access)).body.friends[0];
    expect(aView).toMatchObject({ online: true, zoneId: 'mirevale', inBattle: false });
    await jb.room.leave(true);
    await sleep(200);
    expect((await api(s, 'GET', '/friends', a.access)).body.friends[0].online).toBe(false);
    // errors
    expect((await api(s, 'POST', '/friends/request', a.access, { username: a.username })).status).toBe(409);
    expect((await api(s, 'POST', '/friends/request', a.access, { username: 'nobody_here_x' })).status).toBe(404);
    expect((await api(s, 'POST', '/friends/request', a.access, { username: b.username })).body.code).toBe('AlreadyFriends');
    // c asks a; a asking c back accepts the pending row instead of inserting a mirror
    await api(s, 'POST', '/friends/request', c.access, { username: a.username });
    const back = await api(s, 'POST', '/friends/request', a.access, { username: c.username });
    expect(back.body.friends.map((f: { id: string }) => f.id).sort()).toEqual([b.id, c.id].sort());
    expect((await api(s, 'POST', '/friends/remove', a.access, { username: c.username })).body.friends.map((f: { id: string }) => f.id)).toEqual([b.id]);
    // decline an incoming request
    const d = await register(s);
    await api(s, 'POST', '/friends/request', d.access, { username: a.username });
    expect((await api(s, 'POST', '/friends/decline', a.access, { username: d.username })).body.incoming).toEqual([]);
    // a banned player is indistinguishable from an unknown one
    await s.repos.db.transaction((tx) => s.repos.players.ban(tx, d.id, 'x', new Date()));
    expect((await api(s, 'POST', '/friends/request', a.access, { username: d.username })).status).toBe(404);
  }, 60_000);
});

describe('DMs (§30.7.2)', () => {
  it('friends only when the recipient says so; sanitised; blocked words rejected; stored and pushed live as `dm`; thread paging; mark read clears unreadDm', async () => {
    const a = await register(s);
    const b = await register(s);
    const stranger = await register(s);
    // talking to other players: DMs are open by default; friends-only closes them to strangers
    await api(s, 'POST', '/social/prefs', b.access, { dmsFrom: 'friends' });
    await api(s, 'POST', '/social/prefs', stranger.access, { dmsFrom: 'friends' });
    expect((await api(s, 'POST', `/messages/${b.username}`, a.access, { text: 'hi' })).body.code).toBe('dmsClosed');
    await api(s, 'POST', '/friends/request', a.access, { username: b.username });
    await api(s, 'POST', '/friends/accept', b.access, { username: a.username });
    const jb = await enter(s, b, 'mirevale');
    const sent = await api(s, 'POST', `/messages/${b.username}`, a.access, { text: '  hello ​  there  ' });
    expect(sent.status).toBe(200);
    expect(sent.body).toMatchObject({ fromId: a.id, toId: b.id, text: 'hello there', readAt: null });
    await waitFor(() => ofType(jb.msgs, 'dm').length === 1, 3000);
    const dm = ofType(jb.msgs, 'dm')[0]!;
    expect(dm).toEqual({ type: 'dm', id: sent.body.id, fromId: a.id, fromName: a.username, text: 'hello there', sentAt: Date.parse(sent.body.sentAt) });
    // the hard reject: nothing stored, nothing pushed
    const bad = await api(s, 'POST', `/messages/${b.username}`, a.access, { text: 'you b1tch' });
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe('blockedWord');
    expect((await api(s, 'POST', `/messages/${b.username}`, a.access, { text: '​​' })).status).toBe(400);
    await api(s, 'POST', `/messages/${a.username}`, b.access, { text: 'hey back' });
    await api(s, 'POST', `/messages/${b.username}`, a.access, { text: 'third' });
    await sleep(100);
    expect(ofType(jb.msgs, 'dm')).toHaveLength(2);
    const thread = await api(s, 'GET', `/messages/${a.username}?limit=2`, b.access);
    expect(thread.body.messages.map((m: { text: string }) => m.text)).toEqual(['third', 'hey back']);
    const older = await api(s, 'GET', `/messages/${a.username}?before=${encodeURIComponent(thread.body.messages[1].sentAt)}`, b.access);
    expect(older.body.messages.map((m: { text: string }) => m.text)).toEqual(['hello there']);
    expect((await api(s, 'GET', '/me', b.access)).body.unreadDm).toEqual({ [a.id]: 2 });
    expect((await api(s, 'POST', '/messages/read', b.access, { username: a.username })).status).toBe(204);
    expect((await api(s, 'GET', '/me', b.access)).body.unreadDm).toEqual({});
    expect((await api(s, 'POST', `/messages/${stranger.username}`, a.access, { text: 'x' })).status).toBe(409);
    await jb.room.leave(true);
  }, 60_000);
});

describe('ewa:profile (§30.5, §30.7.3)', () => {
  it('founding a guild and changing body refresh PlayerState.guildTag / body in the room', async () => {
    const a = await register(s);
    await s.repos.db.transaction((tx) => s.repos.players.addMoney(tx, a.id, 5_000));
    const j = await enter(s, a, 'mirevale');
    expect(j.room.state.players.get(a.id)!.guildTag).toBe('');
    const tag = `P${Math.floor(Math.random() * 900 + 100)}`;
    expect((await api(s, 'POST', '/guilds', a.access, { name: `Prof ${tag}`, tag })).status).toBe(200);
    await waitFor(() => j.room.state.players.get(a.id)!.guildTag === tag, 3000);
    const bodies = ['ranger_f', 'ranger_m'];
    const next = bodies.find((b) => b !== j.room.state.players.get(a.id)!.body)!;
    const prof = await api(s, 'POST', '/profile', a.access, { body: next });
    expect(prof.status).toBe(200);
    await waitFor(() => j.room.state.players.get(a.id)!.body === next, 3000);
    await j.room.leave(true);
  }, 60_000);
});

describe('guilds (§30.7.3)', () => {
  it('GET /guilds/mine follows founding, joining, promotion, kick and the last member leaving', async () => {
    const [a, b, c] = [await register(s), await register(s), await register(s)];
    await s.repos.db.transaction((tx) => s.repos.players.addMoney(tx, a.id, 20_000));
    const mine = async (u: { access: string }) => (await api(s, 'GET', '/guilds/mine', u.access)).body.guild as { id: string; members: { playerId: string; role: string }[] } | null;
    expect(await mine(a)).toBeNull();
    const tag = a.id.replace(/-/g, '').slice(0, 4).toUpperCase();
    const { id } = (await api(s, 'POST', '/guilds', a.access, { name: `Mine ${tag}`, tag })).body as { id: string };
    for (const u of [b, c]) expect((await api(s, 'POST', `/guilds/${id}/join`, u.access, {})).status).toBe(200);
    const roles = async () => Object.fromEntries((await mine(a))!.members.map((m) => [m.playerId, m.role]));
    expect(await roles()).toEqual({ [a.id]: 'leader', [b.id]: 'member', [c.id]: 'member' });

    const act = async (u: { access: string }, what: string, playerId?: string) => (await api(s, 'POST', `/guilds/${id}/${what}`, u.access, playerId === undefined ? {} : { playerId })).status;
    // a member may do nothing, an officer removes members only, the leader hands over by promoting an officer
    expect(await act(b, 'kick', c.id)).toBe(403);
    expect(await act(a, 'promote', b.id)).toBe(200);
    expect(await act(b, 'kick', a.id)).toBe(403);
    expect(await act(b, 'kick', c.id)).toBe(200);
    expect(await mine(c)).toBeNull();
    expect(await act(a, 'leave')).toBe(409);
    expect(await act(a, 'promote', b.id)).toBe(200);
    expect(await roles()).toEqual({ [a.id]: 'officer', [b.id]: 'leader' });
    expect(await act(a, 'leave')).toBe(200);
    expect(await act(b, 'leave')).toBe(200);
    expect(await mine(b)).toBeNull();
    expect((await api(s, 'GET', `/guilds/${id}`, b.access)).status).toBe(404);
  }, 60_000);

  /** a leader with an officer, a member and a player outside the guild; the tag comes from the leader's id */
  async function crew() {
    const [leader, officer, member, outsider] = [await register(s), await register(s), await register(s), await register(s)];
    await s.repos.db.transaction((tx) => s.repos.players.addMoney(tx, leader.id, 20_000));
    const tag = leader.id.replace(/-/g, '').slice(0, 4).toUpperCase();
    const name = `Crew ${tag}`;
    const { id } = (await api(s, 'POST', '/guilds', leader.access, { name, tag })).body as { id: string };
    for (const u of [officer, member]) expect((await api(s, 'POST', `/guilds/${id}/join`, u.access, {})).status).toBe(200);
    expect((await api(s, 'POST', `/guilds/${id}/promote`, leader.access, { playerId: officer.id })).status).toBe(200);
    const post = async (u: { access: string }, what: string, body: Record<string, unknown>) => {
      const r = await api(s, 'POST', `/guilds/${id}/${what}`, u.access, body);
      return r.status === 200 ? 200 : `${r.status} ${r.body.code as string}`;
    };
    const guild = async () => (await api(s, 'GET', `/guilds/${id}`, outsider.access)).body as { motd: string; leaderId: string; members: { playerId: string; role: string }[] };
    const role = async (u: { id: string }) => (await guild()).members.find((m) => m.playerId === u.id)?.role;
    return { id, name, leader, officer, member, outsider, post, guild, role };
  }

  it('demoting: the leader only, never yourself, a plain member or somebody outside; the officer is told', async () => {
    const { leader, officer, member, outsider, name, post, role } = await crew();
    const j = await enter(s, officer, 'mirevale');
    for (const u of [officer, member, outsider]) expect(await post(u, 'demote', { playerId: officer.id })).toBe('403 Forbidden');
    expect(await post(officer, 'demote', { playerId: leader.id })).toBe('403 Forbidden');
    expect(await post(leader, 'demote', { playerId: leader.id })).toBe('400 InvalidArgument');
    expect(await post(leader, 'demote', { playerId: member.id })).toBe('409 notOfficer');
    expect(await post(leader, 'demote', { playerId: outsider.id })).toBe('404 NotFound');
    expect(await post(leader, 'demote', {})).toBe('400 invalidPayload');
    expect(await role(officer)).toBe('officer');
    expect(ofType(j.msgs, 'toast').filter((m) => m.text.includes(name))).toEqual([]);

    expect(await post(leader, 'demote', { playerId: officer.id })).toBe(200);
    expect(await role(officer)).toBe('member');
    await waitFor(() => ofType(j.msgs, 'toast').some((m) => m.text === `You are no longer an officer of ${name}. You are still a member.`), 3000);
    // the officer's rights are gone
    expect(await post(officer, 'kick', { playerId: member.id })).toBe('403 Forbidden');
    await j.room.leave(true);
  }, 60_000);

  it('demoting leaves the hand-over and leaving rules as they were', async () => {
    const { leader, officer, post, role, guild } = await crew();
    expect(await post(leader, 'demote', { playerId: officer.id })).toBe(200);
    expect(await post(leader, 'leave', {})).toBe('409 leaderMustPromote');
    // a demoted officer climbs again one step at a time, and takes over
    expect(await post(leader, 'promote', { playerId: officer.id })).toBe(200);
    expect(await role(officer)).toBe('officer');
    expect(await post(leader, 'promote', { playerId: officer.id })).toBe(200);
    expect((await guild()).leaderId).toBe(officer.id);
    // the old leader is an officer now and can be demoted by the new one, not the other way round
    expect(await post(leader, 'demote', { playerId: officer.id })).toBe('403 Forbidden');
    expect(await post(officer, 'demote', { playerId: leader.id })).toBe(200);
    expect(await role(leader)).toBe('member');
    expect(await post(leader, 'leave', {})).toBe(200);
  }, 60_000);

  it('the guild message: the leader and officers write it, trimmed, filtered and capped; the others online are told once', async () => {
    const { leader, officer, member, outsider, name, post, guild } = await crew();
    const j = await enter(s, member, 'mirevale');
    const told = () => ofType(j.msgs, 'toast').filter((m) => m.text.includes(name)).map((m) => m.text);
    expect(await post(member, 'motd', { motd: 'hi' })).toBe('403 Forbidden');
    expect(await post(outsider, 'motd', { motd: 'hi' })).toBe('409 NotGuildMember');
    expect(await post(leader, 'motd', { motd: 'you b1tch' })).toBe('400 blockedWord');
    expect(await post(leader, 'motd', { motd: 'x'.repeat(201) })).toMatch(/^400 /);
    expect((await guild()).motd).toBe('');
    expect(told()).toEqual([]);

    expect(await post(officer, 'motd', { motd: '  Raid on \n Friday  ' })).toBe(200);
    expect((await guild()).motd).toBe('Raid on Friday');
    await waitFor(() => told().length === 1, 3000);
    expect(told()).toEqual([`${officer.username} wrote a new message for ${name}. Read it under Guild.`]);
    // the same text again and clearing it are not news
    expect(await post(leader, 'motd', { motd: 'Raid on Friday' })).toBe(200);
    expect(await post(leader, 'motd', { motd: '   ' })).toBe(200);
    expect((await guild()).motd).toBe('');
    expect(await post(leader, 'motd', { motd: 'x'.repeat(200) })).toBe(200);
    await waitFor(() => told().length === 2, 3000);
    await j.room.leave(true);
  }, 60_000);
});

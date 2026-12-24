/**
 * The admin page's tools (§4.7, §20.9.12): the player inspector, creature and item grants (reaching a player in a zone
 * room at once), the story jump, kick, announcements and the audit log. Every write leaves an `admin.*` audit row with
 * the admin as actor and the player as subject.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CLOSE_CODES } from '@ewa/protocol';
import { api, enter, ofType, rawQuery, register, startServer, waitFor } from './helpers';
import type { Account, TestServer } from './helpers';

let s: TestServer;
let admin: Account;

beforeAll(async () => {
  s = await startServer();
  admin = await register(s);
  await s.repos.db.transaction((tx) => s.repos.players.setAdmin(tx, admin.id, true));
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

async function auditOf(subject: string): Promise<Record<string, unknown>[]> {
  return rawQuery(s.db, "select actor_id, action, detail from audit_log where subject = $1 and action like 'admin.%' order by id", [subject]);
}

describe('admin tools', () => {
  it('a non-admin is refused every tool (403)', async () => {
    const p = await register(s);
    for (const [method, url, body] of [
      ['GET', `/admin/players/${p.id}`, undefined],
      ['POST', '/admin/grant/creature', { username: p.username, speciesId: 'glimfin', level: 5 }],
      ['POST', '/admin/grant/item', { username: p.username, itemId: 'potion', qty: 1 }],
      ['POST', '/admin/story', { username: p.username, leg: 'act1' }],
      ['POST', '/admin/kick', { username: p.username }],
      ['POST', '/admin/announce', { text: 'hi' }],
      ['GET', '/admin/audit', undefined],
    ] as const) {
      expect((await api(s, method, url, p.access, body)).status, url).toBe(403);
    }
  }, 60_000);

  it('the inspector shows the save: party, bag, dex, online', async () => {
    const p = await register(s, 'glimfin');
    const r = await api(s, 'GET', `/admin/players/${p.id}`, admin.access);
    expect(r.status).toBe(200);
    expect(r.body.player).toMatchObject({ id: p.id, username: p.username, isAdmin: false, bannedAt: null, trainerLevel: 1 });
    expect(r.body.party).toHaveLength(1);
    expect(r.body.party[0]).toMatchObject({ speciesId: 'glimfin', level: 5 });
    expect(r.body.party[0].slotKind).toBeUndefined();
    expect(r.body.box).toEqual([]);
    expect(r.body.inventory).toEqual({ potion: 5, spark_orb: 10 });
    expect(r.body.dex).toEqual({ seen: 1, caught: 1, shiny: 0 });
    expect(r.body.online).toBeNull();
    expect((await api(s, 'GET', '/admin/players/00000000-0000-4000-8000-000000000000', admin.access)).status).toBe(404);
  }, 60_000);

  it('grants a creature to the party, then the box when the party is full; refuses unknown species and moves', async () => {
    const p = await register(s);
    const g = await api(s, 'POST', '/admin/grant/creature', admin.access, { username: p.username, speciesId: 'glimfin', level: 30, shiny: true });
    expect(g.status).toBe(200);
    expect(g.body.placement).toBe('party');
    expect(g.body.creature).toMatchObject({ speciesId: 'glimfin', level: 30, isShiny: true, ownerId: p.id });
    for (let i = 0; i < 4; i++) expect((await api(s, 'POST', '/admin/grant/creature', admin.access, { username: p.username, speciesId: 'bramblecub', level: 5 })).body.placement).toBe('party');
    const full = await api(s, 'POST', '/admin/grant/creature', admin.access, { username: p.username, speciesId: 'cindercap', level: 5, moves: ['Tackle'] });
    expect(full.body.placement).toBe('box');
    expect(full.body.creature.moves.map((m: { id: string }) => m.id)).toEqual(['Tackle']);
    expect((await api(s, 'POST', '/admin/grant/creature', admin.access, { username: p.username, speciesId: 'mewtwo', level: 5 })).body).toEqual({ code: 'unknownSpecies' });
    expect((await api(s, 'POST', '/admin/grant/creature', admin.access, { username: p.username, speciesId: 'glimfin', level: 5, moves: ['nope'] })).body).toEqual({ code: 'unknownMove' });
    expect((await api(s, 'POST', '/admin/grant/creature', admin.access, { username: 'nobody_here_x', speciesId: 'glimfin', level: 5 })).status).toBe(404);
    const insp = await api(s, 'GET', `/admin/players/${p.id}`, admin.access);
    expect(insp.body.party).toHaveLength(6);
    expect(insp.body.box).toHaveLength(1);
    expect(insp.body.dex.shiny).toBe(1);
    const audit = await auditOf(p.id);
    expect(audit.filter((a) => a['action'] === 'admin.grantCreature')).toHaveLength(6);
    expect(audit.every((a) => a['actor_id'] === admin.id)).toBe(true);
  }, 60_000);

  it('grants items (capped at 999 held), sets exact counts, refuses unknown items', async () => {
    const p = await register(s);
    const add = await api(s, 'POST', '/admin/grant/item', admin.access, { username: p.username, itemId: 'potion', qty: 10 });
    expect(add.body).toEqual({ itemId: 'potion', before: 5, after: 15 });
    expect((await api(s, 'POST', '/admin/grant/item', admin.access, { username: p.username, itemId: 'potion', qty: 999 })).body.after).toBe(999);
    expect((await api(s, 'POST', '/admin/grant/item', admin.access, { username: p.username, itemId: 'potion', qty: 3, set: true })).body).toEqual({ itemId: 'potion', before: 999, after: 3 });
    expect((await api(s, 'POST', '/admin/grant/item', admin.access, { username: p.username, itemId: 'potion', qty: 0, set: true })).body.after).toBe(0);
    expect((await api(s, 'POST', '/admin/grant/item', admin.access, { username: p.username, itemId: 'potion', qty: 0 })).body).toEqual({ code: 'badQty' });
    expect((await api(s, 'POST', '/admin/grant/item', admin.access, { username: p.username, itemId: 'nope', qty: 1 })).body).toEqual({ code: 'unknownItem' });
    expect((await auditOf(p.id)).filter((a) => a['action'] === 'admin.grantItem')).toHaveLength(4);
  }, 60_000);

  it('a player in a zone room hears grants and announcements at once; a kick closes with `kicked`', async () => {
    const p = await register(s);
    const j = await enter(s, p, 'mirevale');
    await waitFor(() => s.booted.runtime.presenceStore.isOnline(p.id));
    expect((await api(s, 'GET', `/admin/players/${p.id}`, admin.access)).body.online).toMatchObject({ zoneId: 'mirevale' });
    await api(s, 'POST', '/admin/grant/item', admin.access, { username: p.username, itemId: 'spark_orb', qty: 5 });
    await waitFor(() => ofType(j.msgs, 'inventoryDelta').some((m) => m.items['spark_orb'] === 15));
    const g = await api(s, 'POST', '/admin/grant/creature', admin.access, { username: p.username, speciesId: 'glimfin', level: 12 });
    await waitFor(() => ofType(j.msgs, 'inventoryDelta').some((m) => m.creaturesAdded.some((c) => c.id === g.body.creature.id)));
    const delta = ofType(j.msgs, 'inventoryDelta').find((m) => m.creaturesAdded.length > 0)!;
    expect(delta.placement).toEqual({ [g.body.creature.id]: 'party' });
    expect(ofType(j.msgs, 'toast').some((t) => t.text.startsWith('An admin sent you'))).toBe(true);

    expect((await api(s, 'POST', '/admin/announce', admin.access, { text: '  Maintenance at noon  ' })).status).toBe(204);
    await waitFor(() => ofType(j.msgs, 'toast').some((t) => t.text === 'From the Ewamon team: Maintenance at noon'));

    // the story jump waits for the player to be offline: a live session would save over it
    expect((await api(s, 'POST', '/admin/story', admin.access, { username: p.username, leg: 'act1' })).body).toEqual({ code: 'playerOnline' });
    expect((await api(s, 'POST', '/admin/kick', admin.access, { username: p.username, reason: 'testing' })).status).toBe(204);
    await waitFor(() => j.left.code !== null);
    expect(j.left.code).toBe(CLOSE_CODES.kicked);
    expect(ofType(j.msgs, 'toast').some((t) => t.text === 'An admin disconnected you: testing')).toBe(true);
    await waitFor(() => !s.booted.runtime.presenceStore.isOnline(p.id));
    const actions = (await auditOf(p.id)).map((a) => a['action']);
    expect(actions).toEqual(['admin.grantItem', 'admin.grantCreature', 'admin.kick']);
  }, 60_000);

  it('the story jump replaces an offline player\'s progression with the act1 point', async () => {
    const p = await register(s);
    const r = await api(s, 'POST', '/admin/story', admin.access, { username: p.username, leg: 'act1' });
    expect(r.status).toBe(200);
    expect(r.body.badges).toBe(3);
    const insp = await api(s, 'GET', `/admin/players/${p.id}`, admin.access);
    expect(insp.body.player.username).toBe(p.username);
    expect(insp.body.player.zoneId).toBe(r.body.zoneId);
    expect(insp.body.badges).toHaveLength(3);
    expect(insp.body.flags).toBe(r.body.flags);
    expect(insp.body.party.length + insp.body.box.length).toBe(r.body.creatures);
    expect(insp.body.party.every((c: { ownerId: string }) => c.ownerId === p.id)).toBe(true);
    // the login still works: only progression changed
    expect((await api(s, 'POST', '/auth/login', null, { username: p.username, password: 'correct horse battery' })).status).toBe(200);
    expect((await auditOf(p.id)).map((a) => a['action'])).toEqual(['admin.story']);
  }, 60_000);

  it('admins cannot kick other admins; the audit log filters by player and action and pages by id', async () => {
    const other = await register(s);
    await s.repos.db.transaction((tx) => s.repos.players.setAdmin(tx, other.id, true));
    expect((await api(s, 'POST', '/admin/kick', admin.access, { username: other.username })).body).toEqual({ code: 'adminNotKickable' });
    const p = await register(s);
    for (let i = 0; i < 3; i++) await api(s, 'POST', '/admin/grant/item', admin.access, { username: p.username, itemId: 'potion', qty: 1 });
    const all = await api(s, 'GET', `/admin/audit?username=${p.username}&action=admin.grantItem`, admin.access);
    expect(all.status).toBe(200);
    expect(all.body.rows).toHaveLength(3);
    expect(all.body.rows[0]).toMatchObject({ action: 'admin.grantItem', actorId: admin.id, actorName: admin.username, subject: p.id, subjectName: p.username });
    expect(all.body.rows[0].id).toBeGreaterThan(all.body.rows[1].id);
    expect(all.body.next).toBeNull();
    const older = await api(s, 'GET', `/admin/audit?username=${p.username}&action=admin.grantItem&before=${all.body.rows[0].id}`, admin.access);
    expect(older.body.rows.map((r: { id: number }) => r.id)).toEqual(all.body.rows.slice(1).map((r: { id: number }) => r.id));
    const announces = await api(s, 'GET', '/admin/audit?action=admin.announce', admin.access);
    expect(announces.body.rows.every((r: { action: string }) => r.action === 'admin.announce')).toBe(true);
    expect((await api(s, 'GET', '/admin/audit?username=nobody_here_x', admin.access)).body).toEqual({ rows: [], next: null });
  }, 60_000);
});

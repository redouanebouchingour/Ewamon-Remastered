/** The launch basics (real server, REST and SDK clients): deleting an account from inside the world, a word to us, faults of the game. */
import Fastify from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLogger } from '../src/log';
import { browserOf, scrub } from '../src/rest/routes/account';
import { api, enter, placePlayer, rawQuery, register, startServer, waitFor } from './helpers';
import type { TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 180_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const PASSWORD = 'correct horse battery';
const note = { kind: 'bug', text: 'The door of the inn is shut.', page: '/play/settings', build: 'index-abc.js', quality: 'low' };
const fault = { kind: 'error', message: 'x is not a function', stack: 'at f (/assets/a.js:1:2)', page: '/play', build: 'index-abc.js' };

describe('deleting an account', () => {
  it('wants the password, takes the player out of the world, and leaves nothing to log in with', async () => {
    const [a, b] = [await register(s), await register(s)];
    await placePlayer(s, a.id, 'mirevale', 0, 6);
    await placePlayer(s, b.id, 'mirevale', 1, 6);
    const [ja, jb] = [await enter(s, a, 'mirevale'), await enter(s, b, 'mirevale')];
    let closed = false;
    ja.room.onLeave(() => (closed = true));
    expect(await api(s, 'POST', '/me/delete', a.access, { password: 'something else' })).toMatchObject({ status: 403, body: { code: 'wrongPassword' } });
    expect((await api(s, 'GET', '/me', a.access)).status).toBe(200);

    expect((await api(s, 'POST', '/me/delete', a.access, { password: PASSWORD })).status).toBe(204);
    await waitFor(() => closed && !jb.room.state.players.has(a.id), 5000);
    expect((await api(s, 'GET', '/me', a.access)).status).toBe(403);
    expect((await api(s, 'POST', '/auth/login', null, { username: a.username, password: PASSWORD })).body.code).toBe('badCredentials');
    expect((await api(s, 'POST', '/auth/refresh', null, { refresh: a.refresh })).status).toBe(401);
    // what the room writes when somebody leaves came first, or found nobody
    await new Promise((r) => setTimeout(r, 500));
    for (const [table, col] of [['players', 'id'], ['ghosts', 'player_id'], ['creature_instances', 'owner_id'], ['story_flags', 'player_id']] as const) {
      expect((await rawQuery(s.repos.db, `select 1 from ${table} where ${col} = '${a.id}'`)).length, table).toBe(0);
    }
    expect((await api(s, 'GET', '/me', b.access)).status).toBe(200);
    await jb.room.leave();
    // the name is free again
    await register(s, 'glimfin', a.username);
  }, 60_000);
});

describe('a word to us', () => {
  it('reaches an admin with where it was written, and is gone once it is closed', async () => {
    const [boss, a] = [await register(s), await register(s)];
    await s.repos.db.transaction((tx) => s.repos.players.setAdmin(tx, boss.id, true));
    expect((await api(s, 'POST', '/feedback', a.access, note)).status).toBe(204);
    expect((await api(s, 'POST', '/feedback', a.access, { ...note, page: '/play/players/x?y=1' })).status).toBe(400);
    const { notes } = (await api(s, 'GET', '/admin/feedback', boss.access)).body;
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ username: a.username, kind: 'bug', text: note.text, context: { page: '/play/settings', quality: 'low' } });
    expect((await api(s, 'POST', '/admin/feedback/close', boss.access, { what: 'note', id: notes[0].id })).status).toBe(204);
    expect((await api(s, 'GET', '/admin/feedback', boss.access)).body.notes).toEqual([]);
  }, 60_000);

  it('a fault is counted without anybody\'s name, address or token in it', async () => {
    const boss = await register(s);
    await s.repos.db.transaction((tx) => s.repos.players.setAdmin(tx, boss.id, true));
    for (const n of [12, 13]) expect((await api(s, 'POST', '/client-errors', null, { ...fault, message: `row ${n} of ann@example.com is missing` })).status).toBe(204);
    const { faults } = (await api(s, 'GET', '/admin/feedback', boss.access)).body;
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatchObject({ count: 2, message: 'row 12 of [email] is missing' });
    expect((await api(s, 'POST', '/admin/feedback/close', boss.access, { what: 'crash', id: faults[0].id })).status).toBe(204);
    expect((await api(s, 'POST', '/admin/feedback/close', boss.access, { what: 'crash', id: faults[0].id })).status).toBe(404);
  }, 60_000);

  it('knows a browser by its name and nothing more', () => {
    expect(browserOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36')).toBe('Chrome 140, Windows');
    expect(browserOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0')).toBe('Edge 140, Windows');
    expect(browserOf('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1')).toBe('Safari 26, iOS');
    expect(browserOf('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0')).toBe('Firefox 140, Linux');
    expect(browserOf(undefined)).toBe('unknown system');
    expect(scrub('GET /reset?token=abc123 by 0f8fad5b-d9cb-469f-a165-70867728950e')).toBe('GET /reset? by [id]');
  });
});

describe('the log', () => {
  it('keeps neither the address of a request nor whose page it was', () => {
    const lines: string[] = [];
    const app = Fastify({ loggerInstance: createLogger({ LOG_LEVEL: 'info', NODE_ENV: 'production' }, {}, { write: (l: string) => void lines.push(l) }) });
    app.get('/players/:username', async () => 'ok');
    return app.inject({ url: '/players/ann?q=home', remoteAddress: '203.0.113.7' }).then(() => {
      expect(lines.length).toBeGreaterThan(0);
      expect(lines.join('')).toContain('/players/:username');
      expect(lines.join('')).not.toMatch(/ann|home|203\.0\.113/);
    });
  });
});

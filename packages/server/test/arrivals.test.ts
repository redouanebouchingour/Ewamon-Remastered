/** Who comes from where (real server): the count of visits, the sign-up that says it, the days after it, and that it is forgotten in time. */
import { matchMaker } from '@colyseus/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ARRIVAL_KEEP_DAYS, runTokenPurge } from '../src/jobs/tokenPurge';
import { dailyLogin } from '../src/liveops/login';
import { silentLogger } from '../src/log';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { api, content, enter, ofType, rawQuery, register, sleep, startServer, uniqueName, waitFor } from './helpers';
import type { TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 180_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const DAY = 86_400_000;
const PASSWORD = 'correct horse battery';
const visit = async (from: string, ua: string): Promise<number> => (await s.booted.rest.inject({ method: 'POST', url: '/arrivals', payload: { from }, headers: { 'user-agent': ua } })).statusCode;

describe('arrivals', () => {
  it('counts visits, the sign-up and the days after, for admins only', async () => {
    const boss = await register(s);
    await s.repos.db.transaction((tx) => s.repos.players.setAdmin(tx, boss.id, true));
    expect(await visit('tiktok', 'Mozilla/5.0 (iPhone)')).toBe(204);
    expect(await visit('tiktok', 'Mozilla/5.0 (iPhone)')).toBe(204);
    // a program that draws a preview of the link is no visitor, and a source nobody listed is refused
    expect(await visit('tiktok', 'facebookexternalhit/1.1')).toBe(204);
    expect(await visit('somewhere', 'Mozilla/5.0')).toBe(400);

    const name = uniqueName('arr');
    const made = await api(s, 'POST', '/auth/register', null, { username: name, email: `${name}@arr.test`, password: PASSWORD, starter: 'bramblecub', from: 'tiktok' });
    expect(made.status).toBe(200);
    const id = made.body.player.id as string;
    expect((await api(s, 'GET', '/admin/arrivals', made.body.access)).status).toBe(403);

    const row = async () => (await api(s, 'GET', '/admin/arrivals', boss.access)).body.rows.find((r: { source: string }) => r.source === 'tiktok');
    expect(await row()).toMatchObject({ visits: 2, signups: 1, battled: 0, nextDay: 0, weekLater: 0 });
    // an older client says nothing about where it came from
    expect((await api(s, 'GET', '/admin/arrivals', boss.access)).body.rows.find((r: { source: string }) => r.source === 'direct').signups).toBeGreaterThanOrEqual(1);

    const now = s.time.clock();
    for (const d of [1, 2, 8]) await s.repos.db.transaction((tx) => dailyLogin(tx, s.repos, id, now + d * DAY));
    expect(await row()).toMatchObject({ signups: 1, nextDay: 1, weekLater: 1 });

    // kept through the last day that counts, gone the day after
    const kept = async (): Promise<number> => (await rawQuery(s.repos.db, `select 1 from player_arrivals where player_id = '${id}'`)).length;
    const deps = { repos: s.repos, clock: s.time.clock, log: silentLogger() };
    await runTokenPurge(deps, now + (ARRIVAL_KEEP_DAYS - 1) * DAY);
    expect(await kept()).toBe(1);
    expect((await runTokenPurge(deps, now + ARRIVAL_KEEP_DAYS * DAY)).arrivals).toBeGreaterThanOrEqual(1);
    expect(await kept()).toBe(0);
    expect(await row()).toMatchObject({ visits: 2, signups: 1 });
  }, 60_000);

  it('a battle fought to its end is the first one, and the second one counts for nothing', async () => {
    const acc = await register(s);
    const day = new Date(s.time.clock()).toISOString().slice(0, 10);
    const battled = async (): Promise<number> => Number((await rawQuery(s.repos.db, `select battled from arrival_totals where day = '${day}' and source = 'direct'`))[0]?.['battled'] ?? 0);
    const before = await battled();
    const j = await enter(s, acc, 'mirevale');
    const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
    for (let fight = 1; fight <= 2; fight++) {
      const wild = { id: `arr:${fight}`, speciesId: 'mossling', level: 2, isAlpha: false, ability: content.species('mossling').abilities[0]!, medium: 'land' as const, x: 0, z: 6, bornAt: 0, engagedBy: null, engagedAt: null, despawnAt: 1e15 };
      expect((await room.battles.startWild({ playerId: acc.id, sessionId: j.room.sessionId }, wild, { x: 0, z: 6 })).ok).toBe(true);
      await waitFor(() => ofType(j.msgs, 'battleStart').length === fight, 3000);
      const bs = ofType(j.msgs, 'battleStart')[fight - 1]!;
      const strongest = [...bs.state.sides[0].party[0]!.creature.moves].sort((a, b) => content.move(b.id).power - content.move(a.id).power)[0]!.id;
      const told = ofType(j.msgs, 'battleEvents').length;
      for (let turn = 1; turn <= 20 && ofType(j.msgs, 'battleEnd').length < fight; turn++) {
        j.room.send('battleAction', { battleId: bs.battleId, turn, action: { kind: 'move', move: strongest } });
        await waitFor(() => ofType(j.msgs, 'battleEvents').length >= told + turn || ofType(j.msgs, 'battleEnd').length >= fight, 5000);
        await sleep(270); // battleAction: four a second, over both fights
      }
      await waitFor(() => ofType(j.msgs, 'battleEnd').length === fight, 5000);
      expect(await battled()).toBe(before + 1);
    }
    await j.room.leave(true);
  }, 60_000);
});

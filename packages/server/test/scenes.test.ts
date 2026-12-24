/**
 * Cutscenes on the server: an account that registers without a starter and starts in the opening (`POST /start`), the
 * seen flags (`POST /scenes/seen/:id`), and the protection a running scene gives in the world (`sceneState`).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { BADGE_ORDER, BODIES, SCENE_IDS, SIGHT_IDS, getHeightfield, isWalkable, nearestWalkable, zone as zoneById, zonePlan } from '@ewa/content';
import type { PlanEllipse, TrainerDef, ZoneId } from '@ewa/content';
import { SceneIdSchema } from '@ewa/protocol';
import type { ServerMessage } from '@ewa/protocol';
import { SIGHT_M, SPOT_TIMEOUT_MS, inTallGrass } from '../src/rooms/encounters';
import { SCENE, SceneGuard } from '../src/rooms/sceneGuard';
import { isStoryTrainer } from '../src/rooms/storyBeats';
import type { ZoneClient, ZoneRoom, ZoneUserData } from '../src/rooms/ZoneRoom';
import { START_EXP, START_MONEY, api, enter, ofType, placePlayer, rawQuery, register, sleep, startServer, storyOnly, uniqueName, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

describe('SceneGuard (pure)', () => {
  const MIN = 60_000;

  it('protects for 180 s from the last on; the same scene renews it once', () => {
    const g = new SceneGuard();
    expect(g.start('p', 'opening', 0)).toBe('ok');
    expect(g.active('p', SCENE.maxMs - 1)).toBe(true);
    expect(g.active('p', SCENE.maxMs)).toBe(false);
    expect(g.active('q', 0)).toBe(false);
    expect(g.start('p', 'opening', 100_000)).toBe('ok');
    expect(g.active('p', 279_999)).toBe(true);
    // a second renewal changes nothing: the scene keeps the end it had
    expect(g.start('p', 'opening', 200_000)).toBe('spent');
    expect(g.expire(279_999)).toEqual([]);
    expect(g.expire(280_000)).toEqual(['p']);
    expect(g.active('p', 280_000)).toBe(false);
  });

  it('a scene that ran out does not come straight back; another may start', () => {
    const g = new SceneGuard();
    g.start('p', 'opening', 0);
    g.expire(SCENE.maxMs);
    expect(g.start('p', 'opening', SCENE.maxMs + 1)).toBe('spent');
    expect(g.start('p', 'first_witness', SCENE.maxMs + 1)).toBe('ok');
  });

  it('off ends only its own scene', () => {
    const g = new SceneGuard();
    g.start('p', 'opening', 0);
    g.start('p', 'first_witness', 1_000);
    expect(g.end('p', 'opening', 2_000)).toBe(false);
    expect(g.active('p', 2_000)).toBe(true);
    expect(g.end('p', 'first_witness', 3_000)).toBe(true);
    expect(g.end('p', null, 3_000)).toBe(false);
  });

  it('nobody hides forever: changing ids, or off and on again, runs into the budget of the window', () => {
    for (const next of [(i: number) => `scene_${i}`, () => 'opening']) {
      const g = new SceneGuard();
      let hidden = 0;
      for (let t = 0, i = 0; t < SCENE.windowMs; t += MIN, i++) {
        g.expire(t);
        g.end('p', null, t);
        if (g.start('p', next(i), t) === 'ok') hidden += 1;
      }
      expect(hidden * MIN).toBe(SCENE.budgetMs);
      // the window moves on and the player may watch films again
      expect(g.start('p', 'later', 2 * SCENE.windowMs)).toBe('ok');
    }
  });

  it('the last protection is cut to what the budget has left', () => {
    const g = new SceneGuard();
    g.start('p', 'a1', 0);
    g.start('p', 'b1', 170_000);
    g.start('p', 'c1', 340_000);
    g.start('p', 'd1', 510_000);
    expect(g.active('p', SCENE.budgetMs - 1)).toBe(true);
    expect(g.active('p', SCENE.budgetMs)).toBe(false);
  });
});

let s: TestServer;
beforeAll(async () => {
  s = await startServer({ WILD_ENCOUNTERS: 'grass', TRAINER_SIGHT: 'on', RIVAL: 'always' });
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

let ip = 0;
/** An account that registered without a starter (the client's sign-up since the opening). */
async function registerBare(extra: Record<string, unknown> = {}): Promise<Account> {
  ip += 1;
  const name = uniqueName('sc');
  const res = await s.booted.rest.inject({ method: 'POST', url: '/auth/register', payload: { username: name, email: `${name}@test.ewa`, password: 'correct horse battery', ...extra }, remoteAddress: `198.51.100.${ip}` });
  expect(res.statusCode, res.body).toBe(200);
  const b = res.json() as { access: string; refresh: string; player: { id: string; username: string } };
  return { id: b.player.id, username: b.player.username, access: b.access, refresh: b.refresh };
}

const BODY = BODIES[BODIES.length - 1]!.id;

/** The rows a start writes, without ids and times. */
async function startRows(id: string): Promise<unknown> {
  const q = (sql: string) => rawQuery(s.db, sql, [id]);
  return {
    creatures: await q("select species_id, level, slot_kind, slot_index from creature_instances where owner_id = $1"),
    items: await q('select item_id, qty from inventory_items where player_id = $1 order by item_id'),
    dex: await q('select species_id, counters, caught_at is not null as caught from dex_entries where player_id = $1'),
    flags: storyOnly((await q('select flag from story_flags where player_id = $1 order by flag')).map((r) => r['flag'])),
    quests: await q('select quest_id, objective_id, count, done from quest_progress where player_id = $1 order by quest_id, objective_id'),
    splits: (await q('select split from run_splits where player_id = $1')).map((r) => r['split']),
    beats: await q("select action, subject, detail from audit_log where actor_id = $1 and action = 'story.beat'"),
  };
}

describe('registration without a starter', () => {
  it('makes the account with no creature, items or dex marks; the rest of a new account is as before', async () => {
    const acc = await registerBare({ challenge: 'nuzlocke' });
    const me = await api(s, 'GET', '/me', acc.access);
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ party: [], box: [], inventory: {}, badges: [], money: START_MONEY, trainerExp: START_EXP, liveOps: { loginStreak: 1 } });
    expect(me.body.flags).toEqual(expect.arrayContaining(['visited:mirevale', 'streak:1', 'challenge:nuzlocke']));
    expect((await api(s, 'GET', '/dex', acc.access)).body).toMatchObject({ seen: [], caught: [] });
    const [audit] = await rawQuery(s.db, "select detail from audit_log where actor_id = $1 and action = 'auth.register'", [acc.id]);
    expect(audit!['detail']).toEqual({ challenge: 'nuzlocke' });
    // the screens that read the party answer an empty one
    for (const url of ['/banner', '/daycare', '/arena', '/battle-pass', '/rival', `/players/${acc.username}`]) expect((await api(s, 'GET', url, acc.access)).status, url).toBe(200);
    await rawQuery(s.db, 'update players set is_admin = true where id = $1', [acc.id]);
    expect((await api(s, 'GET', `/admin/players/${acc.id}`, acc.access)).body).toMatchObject({ party: [] });
    const login = await s.booted.rest.inject({ method: 'POST', url: '/auth/login', payload: { username: acc.username, password: 'correct horse battery' }, remoteAddress: '198.51.100.200' });
    expect(login.statusCode).toBe(200);
  }, 60_000);

  it('cannot join the world before the opening: 409 noParty', async () => {
    const acc = await registerBare();
    await expect(enter(s, acc, 'mirevale')).rejects.toMatchObject({ code: 409, message: expect.stringContaining('noParty') });
    expect(s.booted.runtime.presenceStore.get(acc.id)).toBeNull();
  }, 60_000);
});

describe('POST /start', () => {
  it('grants what registration grants, sets the look, and completes first_witness as Wynn does in the world', async () => {
    const acc = await registerBare();
    const r = await api(s, 'POST', '/start', acc.access, { starter: 'glimfin', body: BODY });
    expect(r.status).toBe(200);
    expect(r.body).toEqual((await api(s, 'GET', '/me', acc.access)).body);
    expect(r.body).toMatchObject({ body: BODY, inventory: { potion: 5, spark_orb: 10 }, party: [{ speciesId: 'glimfin', level: 5, ownerId: acc.id }] });
    expect(r.body.flags).toEqual(expect.arrayContaining(['met_wynn', 'beat:first_witness:done']));

    const world = await register(s, 'glimfin');
    const wynn = zoneById('mirevale').npcs.find((n) => n.id === 'mirevale.wynn')!;
    const p = nearestWalkable(getHeightfield('mirevale'), wynn.x + 1.5, wynn.z, 3)!;
    await placePlayer(s, world.id, 'mirevale', p[0], p[1]);
    const j = await enter(s, world, 'mirevale');
    j.room.send('interact', { kind: 'npc', targetId: 'mirevale.wynn' });
    await waitFor(() => ofType(j.msgs, 'storyBeat').some((m) => m.phase === 'complete'), 5000);
    expect(await startRows(acc.id)).toEqual(await startRows(world.id));
    await j.room.leave(true);

    // and the world takes them
    const mine = await enter(s, acc, 'mirevale');
    expect(mine.room.state.players.get(acc.id)!.body).toBe(BODY);
    await mine.room.leave(true);
  }, 60_000);

  it('happens once: a second call, and the loser of a race, get 409 alreadyStarted and nothing more', async () => {
    const acc = await registerBare();
    const both = await Promise.all((['bramblecub', 'cindercap'] as const).map((starter) => api(s, 'POST', '/start', acc.access, { starter, body: BODY })));
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(both.find((r) => r.status === 409)!.body).toEqual({ code: 'alreadyStarted' });
    const before = await startRows(acc.id);
    expect(await api(s, 'POST', '/start', acc.access, { starter: 'glimfin', body: BODIES[0]!.id })).toEqual({ status: 409, body: { code: 'alreadyStarted' } });
    expect(await startRows(acc.id)).toEqual(before);
    const me = (await api(s, 'GET', '/me', acc.access)).body;
    expect(me).toMatchObject({ body: BODY, inventory: { potion: 5, spark_orb: 10 } });
    expect(me.party).toHaveLength(1);
  }, 60_000);

  it('refuses an account that has a starter, or whose first beat is done', async () => {
    const old = await register(s);
    const before = await startRows(old.id);
    expect(await api(s, 'POST', '/start', old.access, { starter: 'glimfin', body: BODY })).toEqual({ status: 409, body: { code: 'alreadyStarted' } });
    expect(await startRows(old.id)).toEqual(before);
    const met = await registerBare();
    await s.repos.db.transaction((tx) => s.repos.progress.setFlags(tx, met.id, ['beat:first_witness:done'], new Date()));
    expect((await api(s, 'POST', '/start', met.access, { starter: 'glimfin', body: BODY })).status).toBe(409);
  }, 60_000);

  it('checks the starter and the body (400), needs a token (401) and is limited per player (429)', async () => {
    const acc = await registerBare();
    for (const bad of [{ starter: 'voidraxis', body: BODY }, { starter: 'glimfin', body: 'nobody' }, { starter: 'glimfin' }, { body: BODY }, {}]) {
      expect(await api(s, 'POST', '/start', acc.access, bad), JSON.stringify(bad)).toMatchObject({ status: 400, body: { code: 'invalidPayload' } });
    }
    expect((await api(s, 'GET', '/me', acc.access)).body.party).toEqual([]);
    expect((await api(s, 'POST', '/start', null, { starter: 'glimfin', body: BODY })).status).toBe(401);
    for (let i = 0; i < 5; i++) await api(s, 'POST', '/start', acc.access, {});
    expect((await api(s, 'POST', '/start', acc.access, { starter: 'glimfin', body: BODY })).status).toBe(429);
  }, 60_000);
});

describe('POST /scenes/seen/:id', () => {
  it('records a scene once, answers every flag; 404 for an unknown scene, 400 for a malformed id', async () => {
    const acc = await register(s);
    const first = await api(s, 'POST', '/scenes/seen/opening', acc.access, {});
    expect(first.status).toBe(200);
    expect(first.body.flags).toEqual(expect.arrayContaining(['visited:mirevale', 'seen:scene:opening']));
    expect(await api(s, 'POST', '/scenes/seen/opening', acc.access)).toEqual(first);
    expect((await api(s, 'GET', '/me', acc.access)).body.flags.filter((f: string) => f.startsWith('seen:'))).toEqual(['seen:scene:opening']);
    expect(await api(s, 'POST', '/scenes/seen/nowhere', acc.access, {})).toEqual({ status: 404, body: { code: 'NotFound' } });
    expect((await api(s, 'POST', '/scenes/seen/Rift-Edge', acc.access, {})).status).toBe(400);
    // the wire takes every id content has
    for (const id of SCENE_IDS) expect(SceneIdSchema.safeParse(id).success, id).toBe(true);
  }, 60_000);
});

describe('POST /sights/:id', () => {
  it('keeps a sight of the wild once; 404 for none of them, 409 for one that waits for the title', async () => {
    const acc = await register(s);
    const first = await api(s, 'POST', '/sights/crossing', acc.access, {});
    expect(first.status).toBe(200);
    expect(first.body.flags).toContain('seen:sight:crossing');
    expect(await api(s, 'POST', '/sights/crossing', acc.access, {})).toEqual(first);
    expect(await api(s, 'POST', '/sights/nothing', acc.access, {})).toEqual({ status: 404, body: { code: 'NotFound' } });
    expect(await api(s, 'POST', '/sights/serpent', acc.access, {})).toEqual({ status: 409, body: { code: 'notYet' } });
    expect((await api(s, 'POST', '/sights/crossing', null, {})).status).toBe(401);
    for (const id of SIGHT_IDS) expect(SceneIdSchema.safeParse(id).success, id).toBe(true);
  }, 60_000);
});

// ---- sceneState ----------------------------------------------------------------------------------------------------

const ZONE: ZoneId = 'mire_route';
const H = getHeightfield(ZONE);
const GRASS = zonePlan(ZONE).grassPatches;

function roomOf(j: Joined): ZoneRoom {
  return matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
}
function dataOf(j: Joined, acc: Account): ZoneUserData {
  return roomOf(j).clientOf(acc.id)!.userData!;
}
function me(j: Joined, acc: Account): { x: number; z: number; seq: number; inScene: boolean } {
  return j.room.state.players.get(acc.id)!;
}
async function at(acc: Account, x: number, z: number, zoneId: ZoneId = ZONE): Promise<Joined> {
  const p = nearestWalkable(getHeightfield(zoneId), x, z, 12)!;
  await placePlayer(s, acc.id, zoneId, p[0], p[1]);
  return enter(s, acc, zoneId);
}
async function step(j: Joined, acc: Account, x: number, z: number): Promise<boolean> {
  const p = me(j, acc);
  const seq = p.seq + 1;
  j.room.send('input', { seq, x, z, angle: Math.atan2(x - p.x, z - p.z), running: true, dtMs: 50 });
  await waitFor(() => me(j, acc).seq >= seq, 3000);
  await sleep(55);
  const q = me(j, acc);
  return Math.hypot(q.x - x, q.z - z) < 0.05;
}
async function scene(j: Joined, acc: Account, on: boolean, id = 'first_harvest'): Promise<void> {
  j.room.send('sceneState', { on, id });
  await waitFor(() => me(j, acc).inScene === on, 3000);
}
/** What the player hears as an error after `act`. */
async function errorAfter(j: Joined, act: () => void): Promise<Extract<ServerMessage, { type: 'error' }>> {
  const n = j.msgs.length;
  act();
  await waitFor(() => ofType(j.msgs.slice(n), 'error').length > 0, 3000);
  return ofType(j.msgs.slice(n), 'error')[0]!;
}
/** Advances the clock for `run`, then puts it back. */
async function later<T>(ms: number, run: () => Promise<T>): Promise<T> {
  s.time.advance(ms);
  try {
    return await run();
  } finally {
    s.time.advance(-ms);
  }
}

/** A plain trainer of the route and a walkable, grass-free, clear spot `d` m from it. */
function trainerApproach(d: number): { t: TrainerDef; x: number; z: number; ux: number; uz: number } {
  for (const t of zoneById(ZONE).trainers) {
    if (isStoryTrainer(t.id)) continue;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 16) {
      const ux = Math.sin(a);
      const uz = Math.cos(a);
      let ok = true;
      for (let r = 1; r <= d && ok; r += 0.25) ok = isWalkable(H, t.x + ux * r, t.z + uz * r) && !inTallGrass(GRASS, t.x + ux * r, t.z + uz * r);
      if (ok) return { t, x: t.x + ux * d, z: t.z + uz * d, ux, uz };
    }
  }
  throw new Error('no plain trainer with a clear approach');
}

function openLine(len: number): { x: number; z: number } {
  for (let x = -90; x <= 90; x += 3) {
    for (let z = -90; z <= 90; z += 3) {
      let ok = zoneById(ZONE).trainers.every((t) => Math.hypot(t.x - x, t.z - z) > SIGHT_M + len);
      for (let d = 0; d <= len && ok; d += 0.25) ok = isWalkable(H, x + d, z) && !inTallGrass(GRASS, x + d, z);
      if (ok) return { x, z };
    }
  }
  throw new Error('no open line');
}

describe('sceneState in the world', () => {
  it('holds the player without counting against them, shows them as inScene, and lets go on off', async () => {
    const acc = await register(s);
    const line = openLine(6);
    const j = await at(acc, line.x, line.z);
    const p = { x: me(j, acc).x, z: me(j, acc).z };
    await scene(j, acc, true);
    expect(s.booted.runtime.presenceStore.get(acc.id)!.scene).toBe(true);
    const rejected = { ...roomOf(j).metrics.rejectedInputs };
    // 40 inputs that would be kicked for (far too fast) outside a scene
    for (let i = 1; i <= 40; i++) {
      j.room.send('input', { seq: me(j, acc).seq + i, x: p.x + 50, z: p.z, angle: 0, running: true, dtMs: 50 });
      await sleep(40);
    }
    await sleep(200);
    expect(j.left.code).toBeNull();
    expect(roomOf(j).metrics.rejectedInputs).toEqual(rejected);
    expect(dataOf(j, acc).rejects).toEqual([]);
    expect(me(j, acc)).toMatchObject(p);
    // an off for another scene is stale; the scene's own ends it and the player walks on
    j.room.send('sceneState', { on: false, id: 'opening' });
    await sleep(200);
    expect(me(j, acc).inScene).toBe(true);
    await scene(j, acc, false);
    expect(s.booted.runtime.presenceStore.get(acc.id)!.scene).toBeUndefined();
    expect(await step(j, acc, p.x + 0.3, p.z)).toBe(true);
    await j.room.leave(true);
  }, 60_000);

  it('runs out after 180 s, renews once, and does not come back at once', async () => {
    const acc = await register(s);
    const j = await at(acc, 0, 6, 'mirevale');
    await scene(j, acc, true);
    await later(100_000, async () => {
      j.room.send('sceneState', { on: true, id: 'first_harvest' });
      await sleep(200);
    });
    await later(200_000, async () => {
      await sleep(200);
      expect(me(j, acc).inScene).toBe(true);
      expect(await errorAfter(j, () => j.room.send('sceneState', { on: true, id: 'first_harvest' }))).toMatchObject({ code: 'notAllowed', detail: 'sceneSpent' });
    });
    await later(285_000, async () => {
      await waitFor(() => !me(j, acc).inScene, 3000);
      expect(s.booted.runtime.presenceStore.get(acc.id)!.scene).toBeUndefined();
      expect(await errorAfter(j, () => j.room.send('sceneState', { on: true, id: 'first_harvest' }))).toMatchObject({ code: 'notAllowed', detail: 'sceneSpent' });
      expect(me(j, acc).inScene).toBe(false);
    });
    await j.room.leave(true);
  }, 60_000);

  it('ends when the player leaves, and when a new client takes the avatar over', async () => {
    const acc = await register(s);
    const j = await at(acc, 0, 6, 'mirevale');
    await scene(j, acc, true);
    const j2 = await enter(s, acc, 'mirevale');
    await waitFor(() => !me(j2, acc).inScene, 3000);
    await scene(j2, acc, true, 'opening');
    await j2.room.leave(true);
    await waitFor(() => s.booted.runtime.presenceStore.get(acc.id) === null, 3000);
    const j3 = await enter(s, acc, 'mirevale');
    expect(me(j3, acc).inScene).toBe(false);
    expect(s.booted.runtime.presenceStore.get(acc.id)!.scene).toBeUndefined();
    await j3.room.leave(true);
  }, 60_000);

  it('no wild encounter: the grass never rolls while it runs', async () => {
    const patch: PlanEllipse = GRASS.find((e) => isWalkable(H, e.x, e.z) && isWalkable(H, e.x + 0.3, e.z))!;
    const acc = await register(s);
    const j = await at(acc, patch.x, patch.z);
    const ud = dataOf(j, acc);
    ud.encounterGraceM = 0;
    await scene(j, acc, true);
    for (let i = 0; i < 30; i++) await step(j, acc, patch.x + (i % 2 === 0 ? 0.3 : 0), patch.z);
    expect(ofType(j.msgs, 'battleStart')).toEqual([]);
    expect(ud.battleId).toBeNull();
    await scene(j, acc, false);
    for (let i = 0; i < 200 && ofType(j.msgs, 'battleStart').length === 0; i++) await step(j, acc, patch.x + (i % 2 === 0 ? 0.3 : 0), patch.z);
    expect(ofType(j.msgs, 'battleStart')).toHaveLength(1);
    // in a fight there is nothing to protect
    expect(await errorAfter(j, () => j.room.send('sceneState', { on: true, id: 'opening' }))).toMatchObject({ code: 'busy', detail: 'inBattle' });
    await j.room.leave(true);
  }, 60_000);

  it('no trainer sight; one who had already seen the player waits, and has the whole time again afterwards', async () => {
    const { t, x, z, ux, uz } = trainerApproach(SIGHT_M - 1);
    const acc = await register(s);
    const j = await at(acc, x, z);
    const spotted = (): number => ofType(j.msgs, 'trainerSpotted').length;
    await scene(j, acc, true);
    await step(j, acc, x - ux * 0.3, z - uz * 0.3);
    await sleep(200);
    expect(spotted()).toBe(0);
    await scene(j, acc, false);
    await step(j, acc, x - ux * 0.3, z - uz * 0.3);
    await waitFor(() => spotted() === 1, 3000);
    expect(ofType(j.msgs, 'trainerSpotted')[0]!.trainerId).toBe(t.id);

    await scene(j, acc, true, 'opening');
    await later(SPOT_TIMEOUT_MS + 5_000, async () => {
      await sleep(300);
      expect(ofType(j.msgs, 'battleStart')).toEqual([]);
      await scene(j, acc, false, 'opening');
      await later(SPOT_TIMEOUT_MS - 5_000, async () => {
        await sleep(300);
        expect(ofType(j.msgs, 'battleStart')).toEqual([]);
      });
      await later(SPOT_TIMEOUT_MS + 1_000, () => waitFor(() => ofType(j.msgs, 'battleStart').length === 1, 5000));
    });
    await j.room.leave(true);
  }, 60_000);

  it('a look that was still being checked when the scene began finds nobody', async () => {
    const { x, z, ux, uz } = trainerApproach(SIGHT_M - 1);
    const acc = await register(s);
    const j = await at(acc, x, z);
    const seq = me(j, acc).seq + 1;
    // both arrive before the room has read the party
    j.room.send('input', { seq, x: x - ux * 0.3, z: z - uz * 0.3, angle: 0, running: true, dtMs: 50 });
    j.room.send('sceneState', { on: true, id: 'opening' });
    await waitFor(() => me(j, acc).inScene, 3000);
    await sleep(300);
    if (ofType(j.msgs, 'trainerSpotted').length === 0) expect(dataOf(j, acc).spotted).toBeNull();
    await scene(j, acc, false, 'opening');
    if (ofType(j.msgs, 'trainerSpotted').length === 0) await step(j, acc, me(j, acc).x - ux * 0.3, me(j, acc).z - uz * 0.3);
    await waitFor(() => ofType(j.msgs, 'trainerSpotted').length === 1, 3000);
    await j.room.leave(true);
  }, 60_000);

  it('no recurring rival: it steps out after the scene', async () => {
    const acc = await register(s);
    await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, acc.id, BADGE_ORDER[0]!, new Date()));
    const line = openLine(6);
    const j = await at(acc, line.x, line.z);
    await waitFor(() => dataOf(j, acc).rival !== null, 5000);
    dataOf(j, acc).rival!.leftM = 0;
    const p = { x: me(j, acc).x, z: me(j, acc).z };
    await scene(j, acc, true);
    await step(j, acc, p.x + 0.3, p.z);
    expect(ofType(j.msgs, 'rival')).toEqual([]);
    await scene(j, acc, false);
    await step(j, acc, p.x + 0.3, p.z);
    await waitFor(() => ofType(j.msgs, 'rival').some((m) => m.phase === 'approach'), 5000);
    await j.room.leave(true);
  }, 60_000);

  it("the player's own fight starts and ends the scene", async () => {
    const { t, x, z } = trainerApproach(2);
    const acc = await register(s);
    const j = await at(acc, x, z);
    await scene(j, acc, true);
    j.room.send('interact', { kind: 'npc', targetId: t.id });
    await waitFor(() => ofType(j.msgs, 'battleStart').length === 1, 5000);
    await waitFor(() => !me(j, acc).inScene, 3000);
    expect(s.booted.runtime.presenceStore.get(acc.id)!.scene).toBeUndefined();
    await j.room.leave(true);
  }, 60_000);

  it('no challenge and no trade: the asker hears busy; what was asked before cannot be accepted meanwhile', async () => {
    const a = await register(s);
    const b = await register(s);
    const ja = await at(a, 0, 6, 'mirevale');
    const jb = await at(b, 1.5, 6, 'mirevale');
    await waitFor(() => ja.room.state.players.has(b.id) && jb.room.state.players.has(a.id), 5000);
    await scene(jb, b, true);
    await waitFor(() => me(ja, b).inScene, 3000); // others see it
    expect(await errorAfter(ja, () => ja.room.send('challenge', { targetId: b.id }))).toMatchObject({ code: 'busy', detail: 'inScene' });
    expect(await errorAfter(ja, () => ja.room.send('tradeRequest', { targetId: b.id }))).toMatchObject({ code: 'busy', detail: 'inScene' });
    expect(ofType(jb.msgs, 'challengeReceived')).toEqual([]);
    expect(ofType(jb.msgs, 'tradeUpdate')).toEqual([]);
    await scene(jb, b, false);

    // b had challenged a; b's scene begins; a accepts
    jb.room.send('challenge', { targetId: a.id });
    await waitFor(() => ofType(ja.msgs, 'challengeReceived').length === 1, 3000);
    await scene(jb, b, true, 'opening');
    ja.room.send('challengeReply', { fromId: b.id, accept: true });
    await waitFor(() => ofType(ja.msgs, 'challengeResult').length === 1, 3000);
    expect(ofType(ja.msgs, 'challengeResult')[0]).toMatchObject({ result: 'unavailable', reason: { code: 'inScene', playerId: b.id } });
    expect(ofType(jb.msgs, 'battleStart')).toEqual([]);
    await scene(jb, b, false, 'opening');
    await ja.room.leave(true);
    await jb.room.leave(true);
  }, 60_000);

  it('no match and no invite: both queues keep the player waiting and match them afterwards', async () => {
    const a = await register(s);
    const b = await register(s);
    const ja = await at(a, 0, 6, 'mirevale');
    const jb = await at(b, 2, 6, 'mirevale');
    const rt = s.booted.runtime;

    // the arena's queues and a friend's invite
    await scene(jb, b, true);
    const now = s.time.clock();
    for (const x of [a, b]) await rt.arena.queue.join('standard', { playerId: x.id, name: x.username, rating: 1000, joinedAt: now });
    const seen = ofType(ja.msgs, 'arenaStatus').filter((m) => m.state === 'matched').length;
    await sleep(1_300);
    await rt.arena.tick();
    expect(await rt.arena.queue.find(a.id)).toMatchObject({ mode: 'standard' });
    expect(await rt.arena.queue.find(b.id)).toMatchObject({ mode: 'standard', entry: { joinedAt: now } });
    await s.repos.db.transaction(async (tx) => {
      await s.repos.social.requestFriend(tx, a.id, b.id, new Date());
      await s.repos.social.acceptFriend(tx, b.id, a.id);
    });
    expect(await api(s, 'POST', '/arena/invite', a.access, { username: b.username, rules: 'standard' })).toMatchObject({ status: 409, body: { code: 'friendBusy' } });
    await scene(jb, b, false);
    await waitFor(() => ofType(ja.msgs, 'arenaStatus').filter((m) => m.state === 'matched').length > seen, 5000);

    // the ranked queue in the world
    await scene(jb, b, true, 'opening');
    ja.room.send('rankedQueue', { action: 'join' });
    jb.room.send('rankedQueue', { action: 'join' });
    await waitFor(() => [ja, jb].every((j) => ofType(j.msgs, 'rankedStatus').some((m) => m.state === 'queued')), 5000);
    await sleep(1_300);
    await rt.matchQueue.tick();
    expect(await rt.matchQueue.get(a.id)).not.toBeNull();
    expect(await rt.matchQueue.get(b.id)).not.toBeNull();
    await scene(jb, b, false, 'opening');
    await waitFor(() => ofType(jb.msgs, 'rankedStatus').some((m) => m.state === 'matched') && ofType(jb.msgs, 'battleStart').length === 1, 8000);
    await ja.room.leave(true);
    await jb.room.leave(true);
  }, 60_000);

  it('no charge from a roamer of Ewa Utopia, and no hunting it from inside a scene', async () => {
    const acc = await register(s);
    for (const b of BADGE_ORDER.slice(0, 4)) await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, acc.id, b, new Date()));
    const j = await at(acc, 0, 300, 'ewa_utopia');
    const room = roomOf(j);
    const free = () => room.wild!.all.find((r) => r.medium === 'land' && r.engagedBy === null);
    await waitFor(() => free() !== undefined, 30_000);
    await scene(j, acc, true);
    // the director is told to leave them alone
    const tick = room.wild!.tick.bind(room.wild!);
    let busy: boolean | null = null;
    room.wild!.tick = (now, tod, viewers) => {
      busy = viewers.find((v) => v.id === acc.id)?.busy ?? null;
      return tick(now, tod, viewers);
    };
    await waitFor(() => busy === true, 3000);
    // and a charge that lands in this very tick lets go
    const rec = free()!;
    expect(room.wild!.engage(rec.id, acc.id, s.time.clock())).toBe('ok');
    await (room as unknown as { engageWild(c: ZoneClient, id: string, charged: boolean): Promise<void> }).engageWild(room.clientOf(acc.id)!, rec.id, true);
    expect(room.wild!.get(rec.id)?.engagedBy ?? null).toBeNull();
    expect(ofType(j.msgs, 'battleStart')).toEqual([]);
    expect(await errorAfter(j, () => j.room.send('leadStrike', { spawnId: rec.id }))).toMatchObject({ code: 'busy', detail: 'inScene' });
    expect(await errorAfter(j, () => j.room.send('throwOrb', { orb: 'spark_orb', yaw: 0, pitch: 0.2 }))).toMatchObject({ code: 'busy', detail: 'inScene' });
    await scene(j, acc, false);
    await waitFor(() => busy === false, 3000);
    await j.room.leave(true);
  }, 90_000);
});

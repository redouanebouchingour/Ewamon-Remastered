/**
 * The lights go out in the middle: nothing a player saw happen is lost, and nothing is paid twice.
 *
 * Two cuts, on the one transaction each deed is written in: `before` (the save never got it) and `after` (it did, and only the answer was lost).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BADGE_ORDER, ROAMER_TRAIL, TOWER, ZONES, roamerTrail, seasonAt, trailZone, zone } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { createRng } from '@ewa/core';
import type { Action } from '@ewa/core';
import type { Db, Repos, Tx } from '@ewa/persist';
import type { ServerMessage } from '@ewa/protocol';
import { newCreature, withSyntheticId } from '../src/game/creatures';
import { silentLogger } from '../src/log';
import { createRoomMetrics } from '../src/metrics';
import { BattleCoordinator } from '../src/rooms/battleSession';
import type { BattleHost, BattleSession } from '../src/rooms/battleSession';
import { RaidRunner } from '../src/rooms/raidSession';
import type { RaidSession } from '../src/rooms/raidSession';
import type { SpawnRecord } from '../src/rooms/spawnDirector';
import { api, content, enter, ofType, placePlayer, rawQuery, register, sleep, startServer, uniqueName, waitFor } from './helpers';
import type { TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer({ ROAMING_ENCOUNTERS: 'on' });
}, 180_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const tx = <T>(fn: (t: Tx) => Promise<T>): Promise<T> => s.repos.db.transaction(fn);
type Cut = 'before' | 'after';

/** The same repositories on a database whose next transactions go wrong as told; what comes after them goes as ever. */
function failing(): { readonly repos: Repos & { readonly db: Db }; cut(...how: Cut[]): void } {
  const due: Cut[] = [];
  const real = s.repos.db;
  const transaction = async <T>(fn: (t: Tx) => Promise<T>): Promise<T> => {
    const how = due.shift();
    if (how === undefined) return real.transaction(fn);
    await real.transaction(async (t) => {
      await fn(t);
      if (how === 'before') throw new Error('the lights went out');
    });
    throw new Error('the answer was lost');
  };
  const db = new Proxy(real, { get: (o, k) => (k === 'transaction' ? transaction : Reflect.get(o, k)) });
  return { repos: { ...s.repos, db }, cut: (...how) => void due.push(...how) };
}

let clockAt = 1_800_000_000_000;
interface Bench { readonly c: BattleCoordinator; readonly msgs: ServerMessage[]; readonly ended: string[]; cut(...how: Cut[]): void }
function bench(zoneId: ZoneId = 'mire_route'): Bench {
  const { repos, cut } = failing();
  const msgs: ServerMessage[] = [];
  const ended: string[] = [];
  const host: BattleHost = { send: (_p, m) => void msgs.push(m), onStart: () => undefined, onEnd: (_b, how) => void ended.push(typeof how === 'string' ? how : String(how.winner)), onProgress: () => undefined };
  return { c: new BattleCoordinator(createRng('crash'), { repos, content, clock: () => clockAt, log: silentLogger(), zone: zone(zoneId), host, metrics: createRoomMetrics('r', zoneId, 0) }), msgs, ended, cut };
}
async function trainer(level = 100): Promise<string> {
  return tx(async (t) => {
    const name = uniqueName('c');
    const { id } = await s.repos.players.create(t, { username: name, email: `${name}@c.test`, passwordHash: 'x' }, new Date(clockAt));
    await s.repos.creatures.insert(t, newCreature(content, 'titanox', level, { ownerId: id }), { kind: 'party', index: 0 });
    await s.repos.inventory.add(t, id, 'aether_orb', 30);
    return id;
  });
}
const seat = (playerId: string) => ({ playerId, sessionId: `s:${playerId}` });
const at = { x: 0, z: 0 };
const strongest = (b: BattleSession): Action => {
  const me = b.state.sides[0].party[b.state.sides[0].active]!;
  return { kind: 'move', move: [...me.creature.moves].filter((m) => m.pp > 0).sort((x, y) => (content.move(y.id).power ?? 0) - (content.move(x.id).power ?? 0))[0]!.id };
};
async function turn(b: Bench, pid: string, id: string, a: Action): Promise<void> {
  expect(b.c.action(pid, id, b.c.get(id)!.state.turn + 1, a)).toBeNull();
  await waitFor(() => b.c.get(id)?.resolving !== true, 10_000, 5);
}
const spawnOf = (speciesId: string, level: number, id = `crash:${Math.random()}`): SpawnRecord => ({
  id, speciesId, level, isAlpha: false, ability: content.species(speciesId).abilities[0]!, medium: 'land', x: 0, z: 0, bornAt: 0, engagedBy: null, engagedAt: null, despawnAt: null,
});
const owned = async (pid: string): Promise<string[]> => (await tx((t) => s.repos.creatures.byOwner(t, pid))).map((c) => c.speciesId).sort();
const money = async (pid: string): Promise<number> => (await tx((t) => s.repos.players.byId(t, pid)))!.money;

describe('the last turn of a battle', () => {
  it('a catch that was saved is one catch, though nobody said so', async () => {
    const b = bench();
    const p = await trainer();
    const r = await b.c.startWild(seat(p), spawnOf('mossling', 2), at);
    if (!r.ok) throw new Error(r.detail ?? 'refused');
    b.cut('after');
    // an orb that never misses would hide it: throw until it holds, the first cut takes whichever turn is first
    for (let i = 0; i < 20 && b.c.get(r.session.id) !== null; i++) await turn(b, p, r.session.id, { kind: 'catch', orb: 'aether_orb' });
    expect(await owned(p)).toEqual(['mossling', 'titanox']);
    expect(await rawQuery(s.db, 'select result from battle_history where player_id = $1', [p])).toEqual([{ result: 'caught' }]);
    // the player hears of it as if nothing had happened: the creature, the end, and no way to throw once more
    expect(b.msgs.filter((m) => m.type === 'battleEnd')).toMatchObject([{ outcome: { winner: 'caught' } }]);
    expect(b.msgs.flatMap((m) => (m.type === 'inventoryDelta' ? m.creaturesAdded : [])).map((c) => c.speciesId)).toEqual(['mossling']);
    expect(b.ended).toEqual(['caught']);
  }, 60_000);

  it('prize money: once when only the answer was lost, once when the turn has to be played again', async () => {
    const t = ZONES.flatMap((z) => z.trainers).find((x) => x.reward > 0 && x.team.length === 1)!;
    for (const how of ['after', 'before'] as const) {
      const b = bench();
      const p = await trainer();
      const before = await money(p);
      const r = await b.c.startNpc(seat(p), { kind: 'trainer', trainer: t, rematch: false }, null, at);
      if (!r.ok) throw new Error(r.detail ?? 'refused');
      for (let i = 0; i < 10 && b.c.get(r.session.id) !== null; i++) {
        if (i === 0) b.cut(how);
        await turn(b, p, r.session.id, strongest(b.c.get(r.session.id)!));
      }
      expect(await money(p), how).toBe(before + t.reward);
      expect(await rawQuery(s.db, 'select count(*)::int as n from battle_history where player_id = $1', [p]), how).toEqual([{ n: 1 }]);
      expect(b.msgs.filter((m) => m.type === 'battleEnd'), how).toMatchObject([{ outcome: { winner: 0 }, rewards: { money: t.reward } }]);
    }
  }, 60_000);

  it('when even the question goes unanswered it is asked again before the turn is played a second time', async () => {
    const b = bench();
    const p = await trainer();
    const r = await b.c.startWild(seat(p), spawnOf('mossling', 2), at);
    if (!r.ok) throw new Error(r.detail ?? 'refused');
    // saved, the answer lost; then the first question fails as well
    b.cut('after', 'before');
    for (let i = 0; i < 20 && b.c.get(r.session.id) !== null; i++) await turn(b, p, r.session.id, { kind: 'catch', orb: 'aether_orb' });
    expect(await owned(p)).toEqual(['mossling', 'titanox']);
    expect(b.ended).toEqual(['caught']);
  }, 60_000);

  it('the tower: one win is one win, and the climb goes on from it', async () => {
    const b = bench('solenne' as ZoneId);
    const p = await trainer();
    const mine = await tx((t) => s.repos.creatures.party(t, p));
    const foe = withSyntheticId(newCreature(content, 'mossling', 2), 'tower:foe:0');
    const r = b.c.startTower(seat(p), [withSyntheticId(mine[0]!, 'tower:mine')], [foe], 'tower:climber:0', { week: 1, floor: 1 }, at);
    if (!r.ok) throw new Error(r.detail ?? 'refused');
    b.cut('after');
    for (let i = 0; i < 5 && b.c.get(r.session.id) !== null; i++) await turn(b, p, r.session.id, strongest(b.c.get(r.session.id)!));
    expect(await tx((t) => s.repos.streaks.get(t, p))).toMatchObject({ current: 1 });
    expect(r.session.towerResult).toMatchObject({ won: true, streak: { current: 1 } });
    expect(TOWER.setLength).toBeGreaterThan(1);
  }, 60_000);
});

describe('a catch outside a battle', () => {
  it('after a raid: saved once is caught once, and a try that was never written down is given back', async () => {
    for (const how of ['after', 'before'] as const) {
      const { repos, cut } = failing();
      const p = await trainer();
      const msgs: ServerMessage[] = [];
      const seatOf = { damage: 10, caughtAttempted: false };
      // the parts of a raid its catch touches; the boss holds still
      const raid = {
        id: `raid:${uniqueName('x')}`, phase: 3, round: 3, participants: new Map([[p, seatOf]]),
        catchAttempt: () => (seatOf.caughtAttempted ? 'attempted' : ((seatOf.caughtAttempted = true), 'ok')),
        catchFailed: () => void (seatOf.caughtAttempted = false),
        rollCatch: () => ({ caught: true, creature: newCreature(content, 'mossling', 5, { ownerId: p }), events: [], stateDigest: '00000000' }),
      };
      const runner = new RaidRunner(raid as unknown as RaidSession, {
        repos, content, clock: () => (clockAt += 1_000), log: silentLogger(), zone: zone('mire_route'), metrics: createRoomMetrics('r', 'mire_route', 0),
        host: { send: (_p: string, m: ServerMessage) => void msgs.push(m), setFighting: () => undefined, onInventory: () => undefined },
      } as unknown as ConstructorParameters<typeof RaidRunner>[1]);
      (runner as unknown as { inventory: Map<string, Record<string, number>> }).inventory.set(p, { aether_orb: 30 });
      cut(how);
      const first = await runner.catchAttempt(p, 'aether_orb');
      expect(first, how).toEqual(how === 'after' ? null : { code: 'internal', detail: null });
      expect(await runner.catchAttempt(p, 'aether_orb'), how).toEqual(how === 'after' ? { code: 'notAllowed', detail: 'attempted' } : null);
      expect(await owned(p), how).toEqual(['mossling', 'titanox']);
      expect(msgs.flatMap((m) => (m.type === 'inventoryDelta' ? m.creaturesAdded : [])).map((c) => c.speciesId), how).toEqual(['mossling']);
      expect(await tx((t) => s.repos.inventory.qty(t, p, 'aether_orb')), how).toBe(29);
    }
  }, 60_000);
});

describe('the box for the Healers', () => {
  it('a gift is whole or not at all', async () => {
    const a = await register(s);
    await tx((t) => s.repos.players.addMoney(t, a.id, 10_000));
    await placePlayer(s, a.id, 'mirevale', 0, 6);
    const j = await enter(s, a, 'mirevale');
    await sleep(300);
    const before = await money(a.id);
    const real = s.repos.healerGifts.give;
    (s.repos.healerGifts as { give: typeof real }).give = async (...x) => {
      await real(...x);
      throw new Error('the lights went out');
    };
    try {
      expect((await api(s, 'POST', '/healers-box', a.access, { amount: 5_000 })).status).toBe(500);
    } finally {
      (s.repos.healerGifts as { give: typeof real }).give = real;
    }
    expect(await money(a.id)).toBe(before);
    expect((await api(s, 'GET', '/healers-box', a.access)).body.you).toEqual({ season: 0, total: 0 });
    await j.room.leave(true);
  }, 60_000);
});

describe('the roamer\'s trail', () => {
  const season = (): number => seasonAt(s.time.clock()).number;
  /** Somebody at the end of their trail, in the world. */
  async function atTheLair(found = ROAMER_TRAIL.tracks) {
    const acc = await register(s);
    await tx(async (t) => {
      for (const b of BADGE_ORDER.slice(0, 6)) await s.repos.progress.awardBadge(t, acc.id, b, new Date());
      await s.repos.champion.setTrail(t, acc.id, season(), { leg: 0, found, hpPct: 100, caughtAt: null }, new Date());
    });
    const zoneId = trailZone(acc.id, season(), 0, BADGE_ORDER.slice(0, 6));
    const plan = roamerTrail(acc.id, season(), 0, zoneId);
    const p = found >= ROAMER_TRAIL.tracks ? plan.lair : plan.tracks[found]!;
    await placePlayer(s, acc.id, zoneId, p.x, p.z);
    const j = await enter(s, acc, zoneId);
    await waitFor(() => ofType(j.msgs, 'roamerTrail').length > 0, 8_000);
    return { acc, j };
  }

  it('is what the save says, not what the room remembers: a caught one does not wait there a second time', async () => {
    const { acc, j } = await atTheLair();
    await tx((t) => s.repos.champion.setTrail(t, acc.id, season(), { leg: 0, found: ROAMER_TRAIL.tracks, hpPct: 60, caughtAt: new Date() }, new Date()));
    j.room.send('interact', { targetId: 'lair', kind: 'trail' });
    await waitFor(() => ofType(j.msgs, 'error').some((e) => e.code === 'notFound') || ofType(j.msgs, 'battleStart').length > 0, 8_000);
    expect(ofType(j.msgs, 'battleStart')).toEqual([]);
    expect(ofType(j.msgs, 'roamerTrail').at(-1)).toMatchObject({ caught: true });
    await j.room.leave(true);
  }, 60_000);

  it('a track read late does not take the trail back to where it was', async () => {
    const { acc, j } = await atTheLair(0);
    await tx((t) => s.repos.champion.setTrail(t, acc.id, season(), { leg: 3, found: 2, hpPct: 45, caughtAt: null }, new Date()));
    j.room.send('interact', { targetId: 'track:0', kind: 'trail' });
    await sleep(600);
    expect(await tx((t) => s.repos.champion.trail(t, acc.id, season()))).toMatchObject({ leg: 3, found: 2, hpPct: 45 });
    await j.room.leave(true);
  }, 60_000);

  it('a fight that outlasts its season belongs to the season it began in', async () => {
    const b = bench();
    const p = await trainer();
    const now = seasonAt(clockAt);
    const r = await b.c.startWild(seat(p), spawnOf('mossling', 2, `mire_route:roamer:${now.number}:0`), at);
    if (!r.ok) throw new Error(r.detail ?? 'refused');
    const was = clockAt;
    clockAt = now.endsAt + 1_000;
    try {
      for (let i = 0; i < 20 && b.c.get(r.session.id) !== null; i++) await turn(b, p, r.session.id, { kind: 'catch', orb: 'aether_orb' });
    } finally {
      clockAt = was;
    }
    expect((await tx((t) => s.repos.champion.trail(t, p, now.number))).caughtAt).not.toBeNull();
    expect(await tx((t) => s.repos.champion.trail(t, p, now.number + 1))).toMatchObject({ leg: 0, caughtAt: null });
  }, 60_000);
});

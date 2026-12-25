/**
 * The season's roamer (SPEC §3.32): every trainer with six badges has a trail of their own. The room tells it on joining; the tracks are read in order and
 * from nearby; the last one leads to the creature, on its own ground; a fight that does not catch it sends the trail on with what is left of its health;
 * a catch ends the season's trail for that trainer and for nobody else; the season's first catcher is recorded once.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BADGE_ORDER, ROAMER_LEVEL, ROAMER_TRAIL, roamerOf, roamerTrail, seasonAt, trailZone, zone } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { createRng } from '@ewa/core';
import type { ServerMessage } from '@ewa/protocol';
import { createRoomMetrics } from '../src/metrics';
import { silentLogger } from '../src/log';
import { BattleCoordinator } from '../src/rooms/battleSession';
import type { BattleHost } from '../src/rooms/battleSession';
import type { SpawnRecord } from '../src/rooms/spawnDirector';
import { newCreature } from '../src/game/creatures';
import { api, content, enter, ofType, placePlayer, register, sleep, startServer, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer({ ROAMING_ENCOUNTERS: 'on' });
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const SIX = BADGE_ORDER.slice(0, 6);
const season = (): number => seasonAt(s.time.clock()).number;
const trailOf = (acc: Account, at = season()) => s.repos.db.transaction((tx) => s.repos.champion.trail(tx, acc.id, at));
const last = (j: Joined) => ofType(j.msgs, 'roamerTrail').at(-1);

async function badges(acc: Account, n: number): Promise<void> {
  await s.repos.db.transaction(async (tx) => { for (const b of BADGE_ORDER.slice(0, n)) await s.repos.progress.awardBadge(tx, acc.id, b, new Date()); });
}
/** A trainer on their own trail, standing `at` the given spot of it. */
async function onTrail(found: number, spot: (p: ReturnType<typeof roamerTrail>) => { readonly x: number; readonly z: number }, leg = 0, hpPct = 100): Promise<{ acc: Account; j: Joined; zoneId: ZoneId }> {
  const acc = await register(s);
  await badges(acc, 6);
  await s.repos.db.transaction((tx) => s.repos.champion.setTrail(tx, acc.id, season(), { leg, found, hpPct, caughtAt: null }, new Date()));
  const zoneId = trailZone(acc.id, season(), leg, SIX);
  const p = spot(roamerTrail(acc.id, season(), leg, zoneId));
  await placePlayer(s, acc.id, zoneId, p.x, p.z);
  const j = await enter(s, acc, zoneId);
  await waitFor(() => last(j) !== undefined, 8000);
  return { acc, j, zoneId };
}
const say = async (j: Joined, id: string): Promise<void> => { j.room.send('interact', { targetId: id, kind: 'trail' }); await sleep(400); };

describe('a trail of one\'s own', () => {
  it('is told to whoever holds six badges, and to nobody before', async () => {
    const few = await register(s);
    await badges(few, 5);
    const a = await enter(s, few, 'mirevale');
    const { acc, j, zoneId } = await onTrail(0, (p) => p.tracks[0]!);
    expect(last(j)).toEqual({ type: 'roamerTrail', season: season(), species: roamerOf(season()), leg: 0, found: 0, hpPct: 100, caught: false, zoneId });
    expect(last(a)).toBeUndefined();
    expect((await api(s, 'GET', '/legends', acc.access)).body).toMatchObject({ zoneId, mine: { leg: 0, found: 0, hpPct: 100, caught: false } });
    expect((await api(s, 'GET', '/legends', few.access)).body).toMatchObject({ zoneId: null, mine: null });
    await a.room.leave(true); await j.room.leave(true);
  }, 90_000);

  it('the tracks are read in order and from nearby', async () => {
    const { acc, j } = await onTrail(0, (p) => p.tracks[0]!);
    await say(j, 'track:1'); // not the next one
    await say(j, 'lair');
    expect(ofType(j.msgs, 'error').map((e) => e.code)).toEqual(['notFound', 'notFound']);
    await say(j, 'track:0');
    expect(last(j)).toMatchObject({ found: 1 });
    await say(j, 'track:1'); // the next one, forty metres away
    expect(ofType(j.msgs, 'error').at(-1)).toMatchObject({ code: 'notAllowed', detail: 'tooFar' });
    expect(await trailOf(acc)).toMatchObject({ leg: 0, found: 1, hpPct: 100, caughtAt: null });
    await j.room.leave(true);
  }, 90_000);

  it('at the end it waits, hurt as it was left; running from it sends the trail on to another route', async () => {
    const { acc, j, zoneId } = await onTrail(ROAMER_TRAIL.tracks, (p) => p.lair, 0, 40);
    // somebody who outruns it
    await s.repos.db.transaction(async (tx) => { const [c] = await s.repos.creatures.party(tx, acc.id); await s.repos.creatures.update(tx, { ...newCreature(content, 'raikitsune', 100, { ownerId: acc.id }), id: c!.id }); });
    await say(j, 'lair');
    await waitFor(() => ofType(j.msgs, 'battleStart').length > 0, 8000);
    const start = ofType(j.msgs, 'battleStart')[0]!;
    const foe = start.state.sides[1].party[0]!;
    expect(foe.creature).toMatchObject({ speciesId: roamerOf(season()), level: ROAMER_LEVEL });
    expect(foe.creature.hp / foe.maxHp).toBeCloseTo(0.4, 1);
    for (let i = 1; i < 12 && ofType(j.msgs, 'battleEnd').length === 0; i++) { j.room.send('battleAction', { battleId: start.battleId, turn: i, action: { kind: 'flee' } }); await sleep(500); }
    await waitFor(() => (last(j)?.leg ?? 0) === 1, 8000);
    const t = last(j)!;
    expect(t).toMatchObject({ found: 0, caught: false });
    expect(t.hpPct).toBeGreaterThan(40); expect(t.hpPct).toBeLessThan(70);
    expect(t.zoneId).not.toBe(zoneId);
    expect(ofType(j.msgs, 'toast').some((m) => m.text.includes('is off again, toward'))).toBe(true);
    await j.room.leave(true);
  }, 90_000);
});

describe('the catch', () => {
  it('ends the trail of whoever caught it and of nobody else; the first catcher of the season is recorded once', async () => {
    const msgs: ServerMessage[] = [];
    const host: BattleHost = { send: (_p, m) => void msgs.push(m), onStart: () => undefined, onEnd: () => undefined, onProgress: () => undefined };
    const c = new BattleCoordinator(createRng('roamer'), { repos: s.repos, content, clock: s.time.clock, log: silentLogger(), zone: zone('mire_route'), host, metrics: createRoomMetrics('r', 'mire_route', 0) });
    const catchOne = async (accId: string): Promise<boolean> => {
      // a weak stand-in marked as a roamer encounter (any species: the record keeps what was caught)
      const spawn: SpawnRecord = { id: `mire_route:roamer:${season()}:1`, speciesId: 'mossling', level: 2, isAlpha: false, ability: content.species('mossling').abilities[0]!, medium: 'land', x: 0, z: 0, bornAt: 0, engagedBy: null, engagedAt: null, despawnAt: 1e15 };
      await s.repos.db.transaction((tx) => s.repos.inventory.add(tx, accId, 'aether_orb', 30));
      const res = await c.startWild({ playerId: accId, sessionId: 's' }, spawn, { x: 0, z: 0 });
      if (!res.ok) throw new Error(res.detail);
      for (let i = 0; i < 30 && c.get(res.session.id) !== null; i++) {
        const st = c.get(res.session.id)!.state;
        expect(c.action(accId, res.session.id, st.turn + 1, { kind: 'catch', orb: 'aether_orb' })).toBeNull();
        for (let k = 0; k < 300 && c.get(res.session.id)?.resolving; k++) await sleep(5);
      }
      return c.get(res.session.id) === null;
    };
    const [a, b] = [await register(s), await register(s)];
    expect(await catchOne(a.id)).toBe(true);
    expect((await trailOf(a)).caughtAt).not.toBeNull();
    expect(await trailOf(b)).toMatchObject({ leg: 0, caughtAt: null });
    expect(await s.repos.db.transaction((tx) => s.repos.legends.of(tx, season()))).toMatchObject({ species: 'mossling', playerName: a.username });
    expect(msgs.some((m) => m.type === 'toast' && m.text.includes('first to catch'))).toBe(true);
    const n = msgs.length;
    expect(await catchOne(b.id)).toBe(true);
    expect((await trailOf(b)).caughtAt).not.toBeNull();
    expect((await s.repos.db.transaction((tx) => s.repos.legends.of(tx, season())))?.playerName).toBe(a.username);
    expect(msgs.slice(n).some((m) => m.type === 'toast' && m.text.includes('first to catch'))).toBe(false);
    // a new season, a new trail for everybody
    expect(await trailOf(a, season() + 1)).toMatchObject({ leg: 0, found: 0, caughtAt: null });
    c.dispose();
  }, 90_000);
});

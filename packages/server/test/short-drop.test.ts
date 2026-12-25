/**
 * A connection that drops for a few seconds and comes back (rooms/ZoneRoom.ts `onReconnect`; SPEC §30.2.2), with real clients whose sockets are cut:
 *
 * - whatever began or ended meanwhile (a raid, a battle, a trade, a crossing) holds them afterwards only when it still goes on
 * - they hear where it stands or how it ended, and see who is near now
 * - a raid that is over, or has nothing left for somebody, keeps nobody from anything
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { getHeightfield, isWalkable, nearestWalkable, visitedFlag } from '@ewa/content';
import type { RaidHotspot, ZoneId } from '@ewa/content';
import type { Tx } from '@ewa/persist';
import { newCreature } from '../src/game/creatures';
import { RAID_ROUND_MS } from '../src/rooms/raidSession';
import type { SpawnRecord } from '../src/rooms/spawnDirector';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { content, enter, ofType, placePlayer, register, sleep, startServer, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 180_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const tx = <T>(fn: (t: Tx) => Promise<T>): Promise<T> => s.repos.db.transaction(fn);
interface Here { readonly acc: Account; readonly j: Joined; readonly room: ZoneRoom }
async function at(zoneId: ZoneId, x: number, z: number, acc?: Account): Promise<Here> {
  const a = acc ?? (await register(s));
  const p = nearestWalkable(getHeightfield(zoneId), x, z, 12)!;
  await placePlayer(s, a.id, zoneId, p[0], p[1]);
  const j = await enter(s, a, zoneId);
  return { acc: a, j, room: matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom };
}

/** Cuts the socket under both of them; the client's own library knocks again after `ms`. */
async function drop(t: Here, ms = 1_500): Promise<void> {
  const rc = t.j.room.reconnection as unknown as { minUptime: number; minDelay: number; maxDelay: number; backoff: () => number };
  Object.assign(rc, { minUptime: 0, minDelay: ms, maxDelay: ms, backoff: () => ms });
  (t.room.clientOf(t.acc.id) as unknown as { ref: { terminate(): void } }).ref.terminate();
  await waitFor(() => t.room.clientOf(t.acc.id) === undefined, 5_000);
}
async function back(t: Here): Promise<void> {
  await waitFor(() => t.room.clientOf(t.acc.id) !== undefined, 15_000);
  await sleep(250);
}
/** One step on their own feet is accepted by the room. */
async function walks(t: Here): Promise<boolean> {
  const ps = t.room.state.players.get(t.acc.id)!;
  const ud = t.room.clientOf(t.acc.id)!.userData!;
  const h = getHeightfield(t.room.zone.id);
  for (const [dx, dz] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]] as const) {
    const [x0, z0] = [ps.x, ps.z];
    if (!isWalkable(h, x0 + dx, z0 + dz)) continue;
    t.j.room.send('input', { seq: ud.lastSeq + 1, x: x0 + dx, z: z0 + dz, angle: 0, running: false, dtMs: 50 });
    await sleep(200);
    if (ps.x !== x0 || ps.z !== z0) return true;
  }
  return false;
}
const errors = (t: Here): (string | null)[] => ofType(t.j.msgs, 'error').map((m) => m.detail);
const boss = (t: Here, level: number, hpMultiplier: number): RaidHotspot => {
  const ps = t.room.state.players.get(t.acc.id)!;
  return { id: `drop_raid_${level}`, zoneId: t.room.zone.id, x: ps.x, z: ps.z, boss: { species: 'mossling', level, hpMultiplier }, minBadges: 0, window: { utcHour: 0, minutes: 1440 } };
};
/** The room forgets its raid, so the next test may open one. */
const clear = (t: Here): void => {
  t.room.raid?.close(s.time.clock());
  t.room.raid = null;
  t.room.state.raid = null;
};

describe('away for a moment', () => {
  it('while the raid is lost: back on their feet, free to walk and to be healed', async () => {
    const t = await at('mire_route', 0, 0);
    expect(await walks(t)).toBe(true); // as ever
    const raid = t.room.openRaid(boss(t, 95, 20), s.time.clock());
    t.j.room.send('raidJoin', { raidId: raid.id });
    await waitFor(() => raid.isParticipant(t.acc.id), 5_000);
    t.j.room.send('raidReady', { raidId: raid.id });
    await waitFor(() => raid.session.phase === 1, 5_000);
    await drop(t, 2_500);
    for (let i = 0; i < 12 && raid.session.phase !== 4; i++) {
      s.time.advance(RAID_ROUND_MS + 1);
      await sleep(150);
    }
    expect(raid.session.phase).toBe(4);
    await back(t);
    expect(t.room.clientOf(t.acc.id)!.userData!.battleId).toBeNull();
    expect(s.booted.runtime.presenceStore.battleOf(t.acc.id)).toBeNull();
    expect(await walks(t)).toBe(true);
    // the raid still stands there for a few seconds: it keeps nobody from the healer
    t.j.room.send('rest', { to: 'healer' });
    await waitFor(() => ofType(t.j.msgs, 'handover').length > 0 || errors(t).length > 0, 8_000);
    expect(errors(t)).toEqual([]);
    clear(t);
    await t.j.room.leave(true);
  }, 90_000);

  it('while a raid begins: in it like everybody else, with the fight before them', async () => {
    const [a, b] = [await at('mire_route', 0, 0), await at('mire_route', 1, 0)];
    const raid = a.room.openRaid(boss(a, 30, 60), s.time.clock());
    for (const t of [a, b]) t.j.room.send('raidJoin', { raidId: raid.id });
    await waitFor(() => raid.isParticipant(a.acc.id) && raid.isParticipant(b.acc.id), 5_000);
    a.j.room.send('raidReady', { raidId: raid.id });
    await waitFor(() => raid.session.participants.get(a.acc.id)!.ready, 5_000);
    await drop(a);
    b.j.room.send('raidReady', { raidId: raid.id });
    await waitFor(() => raid.session.phase === 1, 5_000);
    await back(a);
    expect(a.room.clientOf(a.acc.id)!.userData!.battleId).toBe(raid.id);
    const sync = ofType(a.j.msgs, 'battleResync');
    expect(sync).toMatchObject([{ battleId: raid.id }]);
    expect(await walks(a)).toBe(false);
    const move = sync[0]!.state.sides[0].party[0]!.creature.moves.find((m) => m.pp > 0)!.id;
    a.j.room.send('raidAction', { raidId: raid.id, round: raid.session.round, action: { kind: 'move', move } });
    await waitFor(() => raid.session.participants.get(a.acc.id)!.pending !== null || errors(a).length > 0, 5_000);
    expect(errors(a)).toEqual([]);
    clear(a);
    for (const t of [a, b]) await t.j.room.leave(true);
  }, 90_000);

  it('while the trade is called off: told so, and free to trade again', async () => {
    const [a, b] = [await at('mirevale', 0, 6), await at('mirevale', 1, 6)];
    a.j.room.send('tradeRequest', { targetId: b.acc.id });
    await waitFor(() => ofType(b.j.msgs, 'tradeUpdate').length > 0, 5_000);
    const { tradeId } = ofType(b.j.msgs, 'tradeUpdate')[0]!;
    b.j.room.send('tradeReply', { tradeId, accept: true });
    await waitFor(() => ofType(a.j.msgs, 'tradeUpdate').at(-1)?.phase === 'open', 5_000);
    await drop(a);
    b.j.room.send('tradeCancel', { tradeId });
    await waitFor(() => ofType(b.j.msgs, 'tradeUpdate').at(-1)?.phase === 'cancelled', 5_000);
    await back(a);
    expect(ofType(a.j.msgs, 'tradeUpdate').at(-1)).toMatchObject({ tradeId, phase: 'cancelled' });
    expect(a.room.clientOf(a.acc.id)!.userData!.tradeId).toBeNull();
    expect(s.booted.runtime.presenceStore.get(a.acc.id)?.tradeId ?? null).toBeNull();
    s.time.advance(6_000);
    a.j.room.send('tradeRequest', { targetId: b.acc.id });
    await waitFor(() => ofType(b.j.msgs, 'tradeUpdate').some((m) => m.tradeId !== tradeId) || errors(a).length > 0, 5_000);
    expect(errors(a)).toEqual([]);
    for (const t of [a, b]) await t.j.room.leave(true);
  }, 60_000);

  it('while the battle ends: they hear how it ended, and who is near is who is near now', async () => {
    const t = await at('mirevale', 0, 6);
    const [gone, comes] = [await at('mirevale', 1, 7), await register(s)];
    await waitFor(() => t.j.room.state.players.has(gone.acc.id), 5_000);
    await tx((x) => s.repos.creatures.insert(x, newCreature(content, 'titanox', 90, { ownerId: t.acc.id }), { kind: 'party', index: 1 }));
    const [first] = await tx((x) => s.repos.creatures.party(x, t.acc.id));
    await tx((x) => s.repos.creatures.update(x, { ...first!, hp: 0 }));
    const spawn: SpawnRecord = { id: 'drop:1', speciesId: 'glimp', level: 2, isAlpha: false, ability: content.species('glimp').abilities[0]!, medium: 'land', x: 0, z: 6, hpFrac: 0.01, engagedBy: null } as unknown as SpawnRecord;
    const started = await t.room.battles.startWild({ playerId: t.acc.id, sessionId: t.j.room.sessionId }, spawn, { x: 0, z: 6 });
    if (!started.ok) throw new Error(started.detail);
    await drop(t, 2_500);
    // the blow they had chosen lands while they are away
    for (let i = 0; i < 6 && t.room.battles.ofPlayer(t.acc.id) !== null; i++) {
      const st = t.room.battles.ofPlayer(t.acc.id)!.state;
      const b = st.sides[0].party[st.sides[0].active]!;
      const move = [...b.creature.moves].sort((x, y) => content.move(y.id).power - content.move(x.id).power)[0]!.id;
      t.room.battles.action(t.acc.id, started.session.id, st.turn + 1, { kind: 'move', move });
      await sleep(250);
    }
    expect(t.room.battles.ofPlayer(t.acc.id)).toBeNull();
    await gone.j.room.leave(true);
    const late = await at('mirevale', 2, 7, comes);
    expect(ofType(t.j.msgs, 'battleEnd')).toEqual([]);
    await back(t);
    expect(ofType(t.j.msgs, 'battleEnd')).toMatchObject([{ battleId: started.session.id, outcome: { winner: 0 } }]);
    expect(await walks(t)).toBe(true);
    await waitFor(() => t.j.room.state.players.has(comes.id), 5_000);
    expect(t.j.room.state.players.has(gone.acc.id)).toBe(false);
    for (const x of [t, late]) await x.j.room.leave(true);
  }, 90_000);

  it('in the middle of a crossing: they are still here, and may cross again', async () => {
    const t = await at('mirevale', 0, 6);
    await tx((x) => s.repos.progress.setFlags(x, t.acc.id, [visitedFlag('mirevale'), visitedFlag('saltmourn')], new Date(s.time.clock())));
    const ud = t.room.clientOf(t.acc.id)!.userData!;
    for (const f of [visitedFlag('mirevale'), visitedFlag('saltmourn')]) ud.flags.add(f);
    ud.badges = ['bloom', 'ember', 'tide', 'volt'] as typeof ud.badges;
    const kv = (t.room as unknown as { presence: { setex(k: string, v: string, ttl: number): Promise<unknown> } }).presence;
    const setex = kv.setex;
    kv.setex = async (...a) => { await sleep(700); return setex.apply(kv, a); };
    try {
      t.j.room.send('fastTravel', { zoneId: 'saltmourn' });
      await waitFor(() => ud.handover === 'reserving' || errors(t).length > 0, 5_000);
      expect(errors(t)).toEqual([]);
      await drop(t);
      await back(t);
    } finally {
      kv.setex = setex;
    }
    expect(t.room.clientOf(t.acc.id)!.userData!.handover).toBeNull();
    expect(await walks(t)).toBe(true);
    s.time.advance(6_000);
    t.j.room.send('fastTravel', { zoneId: 'saltmourn' });
    await waitFor(() => ofType(t.j.msgs, 'handover').length > 0 || errors(t).length > 0, 8_000);
    expect(errors(t)).toEqual([]);
    await t.j.room.leave(true);
  }, 60_000);
});

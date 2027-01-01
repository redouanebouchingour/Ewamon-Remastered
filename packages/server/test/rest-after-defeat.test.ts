/**
 * After a defeat (SPEC §3.30, `rest`): a trainer whose whole team is out is healed where they stand in a town, wakes at
 * the healer of the nearest town they know from anywhere else, and pays nothing for it. Nobody else can use it: not a
 * team that can still fight, not from a battle, and never a second time in one go. Real server, SDK clients.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { matchMaker } from '@colyseus/core';
import { BADGE_ORDER, FALLEN_RIBBON, LEAGUE, POSTGAME_FLAG, UTOPIA_CAMPS, arrivalPoint, getHeightfield, interiorAt, interiorLeaders, isWalkable, nearestWalkable, restHealer, restLanding, restWhere, towerWeek, utopiaCampFlag, visitedFlag } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { SeatReservation, ServerMessage } from '@ewa/protocol';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { newCreature } from '../src/game/creatures';
import { content, enter, joinSeat, ofType, placePlayer, rawQuery, register, sleep, snapshot, startServer, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

let s: TestServer;

beforeAll(async () => {
  s = await startServer();
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

async function inZone(zoneId: ZoneId, x: number, z: number, acc?: Account): Promise<{ acc: Account; j: Joined }> {
  const a = acc ?? (await register(s));
  const p = nearestWalkable(getHeightfield(zoneId), x, z, 12)!;
  await placePlayer(s, a.id, zoneId, p[0], p[1]);
  return { acc: a, j: await enter(s, a, zoneId) };
}

/** Everybody in the party down, worn out and burnt. */
async function knockOut(acc: Account, ribbons: readonly string[] = []): Promise<void> {
  await s.repos.db.transaction(async (tx) => {
    for (const c of await s.repos.creatures.party(tx, acc.id)) await s.repos.creatures.update(tx, { ...c, hp: 0, status: ['burn'], moves: c.moves.map((m) => ({ ...m, pp: 0 })), ribbons: [...c.ribbons, ...ribbons] });
  });
}

async function partyOf(acc: Account) {
  return s.repos.db.transaction((tx) => s.repos.creatures.party(tx, acc.id));
}

async function place(acc: Account): Promise<{ zone: string; x: number; z: number }> {
  const [row] = await rawQuery(s.db, 'select zone_id, x, z from players where id = $1', [acc.id]);
  return { zone: String(row!['zone_id']), x: Number(row!['x']), z: Number(row!['z']) };
}

async function ask(j: Joined, until: (m: ServerMessage) => boolean): Promise<ServerMessage[]> {
  const n = j.msgs.length;
  j.room.send('rest', { to: 'healer' });
  await waitFor(() => j.msgs.slice(n).some(until), 8000);
  await sleep(150);
  return j.msgs.slice(n);
}
const refused = (m: ServerMessage): boolean => m.type === 'error';

describe('where they wake (content restWhere)', () => {
  const none = new Set<string>();
  const at = { x: 0, z: 0 };
  it('a town heals on the spot; a route sends them to the nearest town they know and may enter; Mirevale is always known', () => {
    expect(restWhere('solenne', at, none, [])).toMatchObject({ at: 'here', zoneId: 'solenne' });
    expect(restWhere('mire_route', at, none, [])).toMatchObject({ at: 'town', zoneId: 'mirevale' });
    const seen = new Set([visitedFlag('mirevale'), visitedFlag('cinderhold'), visitedFlag('saltmourn')]);
    expect(restWhere('ash_route', at, seen, [])!.zoneId).toBe('mirevale'); // Cinderhold is shut without its badge
    expect(restWhere('ash_route', at, seen, ['bloom'])!.zoneId).toBe('cinderhold');
    expect(restWhere('no_such_zone' as ZoneId, at, seen, [])).toBeNull();
  });
  it('Ewa Utopia: the nearest camp they have found, a town when they found none', () => {
    const [a, b] = UTOPIA_CAMPS;
    const both = new Set([utopiaCampFlag(a!.id), utopiaCampFlag(b!.id)]);
    expect(restWhere('ewa_utopia', b!.land, both, [])).toMatchObject({ at: 'camp', camp: b!.id, name: b!.name });
    expect(restWhere('ewa_utopia', at, none, [])).toMatchObject({ at: 'town', zoneId: 'mirevale' });
  });
  it('every town has a place to wake: before the counter of its healer, else its plaza, on ground one can stand on', () => {
    for (const id of ['mirevale', 'cinderhold', 'saltmourn', 'stormrook', 'marrowdig', 'vesperveil', 'forgewall', 'skyrend', 'solenne'] as const) {
      const land = restLanding({ at: 'town', zoneId: id, name: id, camp: null });
      expect(isWalkable(getHeightfield(id), land.x, land.z), id).toBe(true);
      if (restHealer(id) === null) expect([land.x, land.z], id).toEqual([arrivalPoint(id).x, arrivalPoint(id).z]);
      else expect(interiorAt(id, land.x, land.z)?.def.id, id).toBe(`${id}.healer`);
    }
  });
});

describe('rest after a defeat', () => {
  it('in a town: healed where they stand, money and progress untouched; the next fight can begin', async () => {
    const { acc, j } = await inZone('mirevale', 0, 6);
    await knockOut(acc);
    // the row's own version counter aside
    const rows = async (): Promise<string> => (await snapshot(s, acc.id)).replace(/"version":\d+/g, '');
    const before = await rows();
    const me = j.room.state.players.get(acc.id)!;
    const from = [me.x, me.z];
    const out = await ask(j, (m) => m.type === 'inventoryDelta');
    expect(ofType(out, 'error')).toEqual([]);
    expect(ofType(out, 'handover')).toEqual([]);
    const team = ofType(out, 'inventoryDelta')[0]!;
    expect(team).toMatchObject({ items: {}, money: null });
    expect(team.creaturesUpdated!.every((c) => c.hp > 0 && c.status.length === 0 && c.moves.every((m) => m.pp === m.ppMax))).toBe(true);
    expect([me.x, me.z]).toEqual(from);
    expect((await partyOf(acc)).every((c) => c.hp > 0)).toBe(true);
    // the only rows that moved are the creatures' own
    await knockOut(acc);
    expect(await rows()).toBe(before);
    await j.room.leave(true);
  }, 60_000);

  it('on a route: they wake at the healer of the town they know, healed, and the row says so', async () => {
    const { acc, j } = await inZone('mire_route', 0, 0);
    await knockOut(acc);
    const out = await ask(j, (m) => m.type === 'handover' || m.type === 'error');
    expect(ofType(out, 'error')).toEqual([]);
    const ho = ofType(out, 'handover')[0]!;
    const land = restLanding(restWhere('mire_route', { x: 0, z: 0 }, new Set(), [])!);
    expect(ho).toMatchObject({ zoneId: 'mirevale', x: land.x, z: land.z });
    const dest = await joinSeat(s, acc.access, ho.seat as SeatReservation);
    await waitFor(() => dest.room.state.players.get(acc.id) !== undefined, 5000);
    const me = dest.room.state.players.get(acc.id)!;
    expect(interiorAt('mirevale', me.x, me.z)?.def.id).toBe('mirevale.healer');
    expect(me.angle).toBeCloseTo(land.angle, 3);
    dest.room.send('handoverAck', { roomId: dest.room.roomId, seat: dest.room.sessionId });
    await waitFor(() => j.left.code !== null, 6000);
    expect(j.left.code).toBe(4002);
    await sleep(300);
    expect(await place(acc)).toMatchObject({ zone: 'mirevale' });
    expect((await partyOf(acc)).every((c) => c.hp > 0)).toBe(true);
    await dest.room.leave(true);
  }, 90_000);

  it('leaving in the middle of it: healed, and the next visit begins at the healer, not where they fell', async () => {
    for (const wait of ['at once', 'after the handover went out'] as const) {
      const { acc, j } = await inZone('mire_route', 0, 0);
      await knockOut(acc);
      if (wait === 'at once') j.room.send('rest', { to: 'healer' });
      else await ask(j, (m) => m.type === 'handover');
      await j.room.leave(true);
      await sleep(900);
      const team = await partyOf(acc);
      const land = restLanding(restWhere('mire_route', { x: 0, z: 0 }, new Set(), [])!);
      const row = await place(acc);
      if (team.every((c) => c.hp === 0)) {
        // the message never arrived before the door closed: nothing happened at all
        expect(wait).toBe('at once');
        expect(row.zone).toBe('mire_route');
        continue;
      }
      expect(row.zone, wait).toBe('mirevale');
      expect([row.x, row.z]).toEqual([expect.closeTo(land.x, 2), expect.closeTo(land.z, 2)]);
      expect(team.every((c) => c.hp > 0)).toBe(true);
    }
  }, 90_000);

  it('a second player beside them: neither healed nor moved', async () => {
    const a = await inZone('mirevale', 0, 6);
    const b = await inZone('mirevale', 1, 6);
    await knockOut(a.acc);
    await knockOut(b.acc);
    // the first one has to see the second before there is anything to compare
    await waitFor(() => a.j.room.state.players.has(b.acc.id));
    const n = b.j.msgs.length;
    const other = a.j.room.state.players.get(b.acc.id)!;
    const stood = [other.x, other.z];
    await ask(a.j, (m) => m.type === 'inventoryDelta');
    expect(ofType(b.j.msgs.slice(n), 'inventoryDelta')).toEqual([]);
    expect((await partyOf(b.acc)).every((c) => c.hp === 0)).toBe(true);
    expect([other.x, other.z]).toEqual(stood);
    await a.j.room.leave(true);
    await b.j.room.leave(true);
  }, 60_000);

  it('refused while somebody can still fight: no free potion, no free ride', async () => {
    const { acc, j } = await inZone('mire_route', 0, 0);
    await s.repos.db.transaction(async (tx) => {
      const [c] = await s.repos.creatures.party(tx, acc.id);
      await s.repos.creatures.update(tx, { ...c!, hp: 1 });
    });
    const out = await ask(j, refused);
    expect(ofType(out, 'error')).toEqual([{ type: 'error', code: 'notAllowed', detail: 'restNotNeeded' }]);
    expect(ofType(out, 'handover')).toEqual([]);
    expect((await partyOf(acc))[0]!.hp).toBe(1);
    await j.room.leave(true);
  }, 60_000);

  it('pressed twice in one breath: healed once, one journey', async () => {
    const { acc, j } = await inZone('mire_route', 0, 0);
    await knockOut(acc);
    const n = j.msgs.length;
    j.room.send('rest', { to: 'healer' });
    j.room.send('rest', { to: 'healer' });
    await waitFor(() => ofType(j.msgs.slice(n), 'handover').length > 0, 8000);
    await sleep(400);
    const out = j.msgs.slice(n);
    expect(ofType(out, 'handover')).toHaveLength(1);
    expect(ofType(out, 'inventoryDelta')).toHaveLength(1);
    expect(ofType(out, 'error').map((e) => e.detail)).toEqual(['restBusy']);
    await j.room.leave(true);
  }, 60_000);

  it('a challenge run: the fallen stay fallen, and with nobody else in the party it says so', async () => {
    const { acc, j } = await inZone('mirevale', 0, 6);
    await knockOut(acc, [FALLEN_RIBBON]);
    expect(ofType(await ask(j, refused), 'error')).toEqual([{ type: 'error', code: 'notAllowed', detail: 'restFallen' }]);
    await s.repos.db.transaction((tx) => s.repos.creatures.insert(tx, { ...newCreature(content, 'glimfin', 10, { ownerId: acc.id }), hp: 0 }, { kind: 'party', index: 1 }));
    s.time.advance(1_100);
    await ask(j, (m) => m.type === 'inventoryDelta');
    expect((await partyOf(acc)).map((c) => c.hp > 0)).toEqual([false, true]);
    await j.room.leave(true);
  }, 60_000);

  it('not out of a battle that still runs (a wild one, a match between two trainers)', async () => {
    const a = await inZone('mirevale', 0, 6);
    const b = await inZone('mirevale', 1, 6);
    a.j.room.send('challenge', { targetId: b.acc.id });
    await waitFor(() => ofType(b.j.msgs, 'challengeReceived').length > 0, 5000);
    b.j.room.send('challengeReply', { fromId: a.acc.id, accept: true });
    await waitFor(() => ofType(a.j.msgs, 'battleStart').length > 0, 8000);
    const out = await ask(a.j, refused);
    expect(ofType(out, 'error')).toEqual([{ type: 'error', code: 'notAllowed', detail: 'restBusy' }]);
    expect(ofType(out, 'inventoryDelta')).toEqual([]);
    await a.j.room.leave(true);
    await b.j.room.leave(true);
  }, 60_000);

  it('the league hall: the Wardens already beaten stay beaten, and a tower run waits as it was', async () => {
    const acc = await register(s);
    const beaten = LEAGUE.filter((l) => l.stage === 'elite').flatMap((l) => l.setsFlags);
    const run = randomUUID();
    await s.repos.db.transaction(async (tx) => {
      for (const b of BADGE_ORDER) await s.repos.progress.awardBadge(tx, acc.id, b, new Date());
      await s.repos.progress.setFlags(tx, acc.id, [...beaten, POSTGAME_FLAG, visitedFlag('solenne')], new Date());
      for (const index of [1, 2]) await s.repos.creatures.insert(tx, newCreature(content, 'glimfin', 10, { ownerId: acc.id }), { kind: 'party', index });
      const team = await s.repos.creatures.party(tx, acc.id);
      await s.repos.streaks.recordWin(tx, acc.id, new Date(s.time.clock()));
      await s.repos.champion.towerReached(tx, acc.id, towerWeek(s.time.clock()), 1, new Date(s.time.clock()));
      await s.repos.streaks.openRun(tx, acc.id, { runId: run, zoneId: 'solenne', picks: team.map((c) => c.id) }, new Date(s.time.clock()));
    });
    const zeon = interiorLeaders('solenne').find((l) => l.leagueId === 'zeon')!;
    const { j } = await inZone('solenne', zeon.x, zeon.z, acc);
    await sleep(500); // the run is picked up again on joining
    await knockOut(acc);
    const rows = async (): Promise<string> =>
      JSON.stringify([await rawQuery(s.db, 'select flag from story_flags where player_id = $1 order by flag', [acc.id]), await rawQuery(s.db, 'select * from tower_runs where player_id = $1', [acc.id]), await rawQuery(s.db, 'select * from player_streaks where player_id = $1', [acc.id])]);
    const before = await rows();
    const me = j.room.state.players.get(acc.id)!;
    const stood = [me.x, me.z];
    expect(ofType(await ask(j, (m) => m.type === 'inventoryDelta'), 'error')).toEqual([]);
    expect(await rows()).toBe(before);
    expect(before).toContain(beaten[0]);
    expect(before).toContain(run);
    expect([me.x, me.z]).toEqual(stood); // still before him, not 55 m and a door away
    await j.room.leave(true);
  }, 60_000);

  it('a trainer in a raid is refused until they leave it', async () => {
    const { acc, j } = await inZone('mire_route', 0, 0);
    const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
    const me = j.room.state.players.get(acc.id)!;
    const runner = room.openRaid({ id: 'test_rest_raid', zoneId: 'mire_route', x: me.x, z: me.z, boss: { species: 'mossling', level: 3, hpMultiplier: 1 }, minBadges: 0, window: { utcHour: 0, minutes: 1440 } }, s.time.clock());
    j.room.send('raidJoin', { raidId: runner.id });
    await waitFor(() => runner.isParticipant(acc.id), 3000);
    await knockOut(acc);
    expect(ofType(await ask(j, refused), 'error')).toEqual([{ type: 'error', code: 'notAllowed', detail: 'restBusy' }]);
    j.room.send('raidLeave', { raidId: runner.id });
    await waitFor(() => !runner.isParticipant(acc.id), 3000);
    s.time.advance(1_100);
    expect(ofType(await ask(j, (m) => m.type === 'handover'), 'handover')).toHaveLength(1);
    await j.room.leave(true);
  }, 60_000);
});

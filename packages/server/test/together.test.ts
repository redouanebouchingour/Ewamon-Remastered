/**
 * Playing together (.design/together.md, SPEC §3.36), with two and three clients: a guild's week from deed to pay, going to a friend, calling the guild,
 * and a wave that is answered.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  DEED_POINTS, GUILD_DAY_CAP, GUILD_GROUND, GUILD_STAGES, GUILD_WORK, GUILD_WORKS, badgeFlag, campOf, campSeat, campWith, getHeightfield, guildDay, guildWeek, guildWeekEnds,
  ZONES, guildWorkOf, interiorAt, interiorsFor, isWalkable, nearestWalkable, reachFromSpawn, visitedFlag,
} from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { INVENTORY_MAX_QTY } from '@ewa/persist';
import { addGuildDeeds, deedOf } from '../src/game/guildWork';
import type { QuestEvent } from '../src/game/quests';
import { GUILD_LOOK_MS, GuildLook } from '../src/rooms/guildLook';
import { CALL, VISIT_COOLDOWN_MS, VISIT_PAIR_MS, WAVE, WaveBook } from '../src/rooms/meeting';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { api, enter, joinSeat, ofType, placePlayer, register, startServer, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const tx = <T>(f: (t: Parameters<Parameters<TestServer['repos']['db']['transaction']>[0]>[0]) => Promise<T>): Promise<T> => s.repos.db.transaction(f);
const rich = (a: Account): Promise<unknown> => tx((t) => s.repos.players.addMoney(t, a.id, 20_000));
const flags = (a: Account, f: string[]): Promise<unknown> => tx((t) => s.repos.progress.setFlags(t, a.id, f, new Date()));
const deeds = (a: Account, e: QuestEvent[]) => tx((t) => addGuildDeeds(t, s.repos, a.id, e, s.time.clock()));
const mine = async (a: Account) => (await api(s, 'GET', '/guilds/mine', a.access)).body.guild;
let guilds = 0;
async function guild(...who: Account[]): Promise<string> {
  await rich(who[0]!);
  const tag = `G${(Date.now() % 46_000 + guilds++).toString(36).toUpperCase().padStart(3, '0')}`.slice(0, 4);
  const r = await api(s, 'POST', '/guilds', who[0]!.access, { name: `Guild ${tag}`, tag });
  expect(r.status).toBe(200);
  for (const m of who.slice(1)) expect((await api(s, 'POST', `/guilds/${r.body.id}/join`, m.access, {})).status).toBe(200);
  return r.body.id;
}
async function at(a: Account, zoneId: 'mirevale' | 'mire_route' | 'cinderhold', x: number, z: number): Promise<Joined> {
  await placePlayer(s, a.id, zoneId, x, z);
  const j = await enter(s, a, zoneId);
  await waitFor(() => j.room.state.players.get(a.id) !== undefined, 5000);
  return j;
}
const befriend = async (a: Account, b: Account): Promise<void> => {
  expect((await api(s, 'POST', '/friends/request', a.access, { username: b.username })).status).toBe(200);
  expect((await api(s, 'POST', '/friends/accept', b.access, { username: a.username })).status).toBe(200);
};
const refusals = (j: Joined): (string | null)[] => ofType(j.msgs, 'error').map((e) => e.detail);

describe("the guild's week", () => {
  it('the week, its end and its work: six in turn, every guild in an order of its own', () => {
    const monday = Date.UTC(2026, 11, 21);
    expect(guildWeek(monday)).toBe(guildWeek(monday - 1) + 1);
    expect(guildWeek(monday + 7 * 86_400_000 - 1)).toBe(guildWeek(monday));
    expect(guildWeekEnds(guildWeek(monday))).toBe(monday + 7 * 86_400_000);
    for (const id of ['a', 'b', 'c']) expect(new Set(GUILD_WORKS.map((_, i) => guildWorkOf(id, 2900 + i).id)).size).toBe(GUILD_WORKS.length);
  });

  it('counts what is played anyway, never a win against another player', () => {
    expect(deedOf({ kind: 'win', format: 'pvp' })).toBeNull();
    expect(deedOf({ kind: 'win', format: 'league' })).toBe('trainerWin');
    expect(deedOf({ kind: 'raidClear' })).toBe('raid');
  });

  it('one alone and three together: points, the cap of a day, stages, pay once, and what stays', async () => {
    const [a, b, c] = [await register(s), await register(s), await register(s)];
    const id = await guild(a, b, c);
    const work = guildWorkOf(id, guildWeek(s.time.clock()));
    // nobody without a guild
    expect(await deeds(await register(s), [{ kind: 'raidClear' }])).toEqual([]);
    const before = (await tx((t) => s.repos.players.byId(t, a.id)))!.money;

    // a plays an evening: more than a day counts
    const wins: QuestEvent[] = Array.from({ length: 60 }, () => ({ kind: 'win', format: 'wild' }));
    const got = await deeds(a, wins);
    expect(got).toEqual([
      { questId: `guild:${guildWeek(s.time.clock())}`, objectiveId: 'mine', count: GUILD_DAY_CAP, done: false },
      { questId: `guild:${guildWeek(s.time.clock())}`, objectiveId: 'all', count: GUILD_DAY_CAP, done: false },
    ]);
    expect(await deeds(a, wins)).toEqual([]);
    let g = await mine(a);
    expect(g.week).toMatchObject({ work: work.id, points: 40, stage: 1, built: [], owed: { money: GUILD_STAGES[0]!.money, items: {} } });
    // b added a little: not enough for a share
    await deeds(b, [{ kind: 'trade' }]);
    expect((await mine(b)).week.owed.money).toBe(0);
    expect((await api(s, 'POST', '/guilds/collect', b.access, {})).status).toBe(409);

    // asked twice at once, paid once
    const paid = await Promise.all([api(s, 'POST', '/guilds/collect', a.access, {}), api(s, 'POST', '/guilds/collect', a.access, {})]);
    expect(paid.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await tx((t) => s.repos.players.byId(t, a.id)))!.money).toBe(before + GUILD_STAGES[0]!.money);

    // three together reach the stage that stays
    await deeds(b, wins);
    await deeds(c, wins);
    g = await mine(c);
    expect(g.week.points).toBe(120);
    expect(g.week.built).toEqual([work.id]);
    expect(g.week.hands.map((h: { points: number }) => h.points)).toEqual([40, 40, 40]);
    expect((await mine(a)).week.owed).toEqual({ money: GUILD_STAGES[1]!.money, items: { crest_orb: 1 } });

    // another guild in the same week: the day's cap and the paid stages go with the trainer
    await api(s, 'POST', `/guilds/${id}/leave`, c.access, {});
    const other = await guild(await register(s), c);
    expect(await deeds(c, wins)).toEqual([]);
    expect((await mine(c)).id).toBe(other);
    // what c built stays
    expect((await mine(a)).week.points).toBe(120);
  }, 60_000);

  it('a bag full of Crest Orbs does not hold back the pay: the money comes, and the stack stays full', async () => {
    const a = await register(s);
    const id = await guild(a);
    const now = s.time.clock();
    await tx((t) => s.repos.guildWork.add(t, { guildId: id, week: guildWeek(now) - 1, day: guildDay(now), playerId: a.id, points: GUILD_STAGES[1]!.at, cap: 1000 }));
    await tx((t) => s.repos.inventory.grant(t, a.id, 'crest_orb', INVENTORY_MAX_QTY));
    const before = (await tx((t) => s.repos.players.byId(t, a.id)))!.money;
    const r = await api(s, 'POST', '/guilds/collect', a.access, {});
    expect(r.status).toBe(200);
    expect(r.body.inventoryDelta).toMatchObject({ money: before + GUILD_STAGES[0]!.money + GUILD_STAGES[1]!.money, items: { crest_orb: INVENTORY_MAX_QTY } });
  });

  it('last week can still be collected, the week before cannot; its work stands on', async () => {
    const a = await register(s);
    const id = await guild(a);
    const now = s.time.clock();
    const week = guildWeek(now);
    for (const w of [week - 2, week - 1]) await tx((t) => s.repos.guildWork.add(t, { guildId: id, week: w, day: guildDay(now), playerId: a.id, points: 90, cap: 1000 }));
    const g = await mine(a);
    expect(g.week).toMatchObject({ points: 0, stage: 0, owed: { money: GUILD_STAGES[0]!.money + GUILD_STAGES[1]!.money } });
    expect([...g.week.built].sort()).toEqual([guildWorkOf(id, week - 2).id, guildWorkOf(id, week - 1).id].sort());
  });

  it('whoever leaves or is removed hears that the ground is not theirs any more', async () => {
    const [a, b, c] = [await register(s), await register(s), await register(s)];
    const id = await guild(a, b, c);
    const spot = [GUILD_GROUND.zoneId as 'mirevale', GUILD_GROUND.x, GUILD_GROUND.z + 3] as const;
    const [ja, jb, jc] = [await at(a, ...spot), await at(b, ...spot), await at(c, ...spot)];
    for (const j of [ja, jb, jc]) await waitFor(() => ofType(j.msgs, 'guildWork').length === 1, 5000);
    expect((await api(s, 'POST', `/guilds/${id}/leave`, b.access, {})).status).toBe(200);
    await waitFor(() => ofType(jb.msgs, 'guildLeft').length === 1, 5000);
    expect((await api(s, 'POST', `/guilds/${id}/kick`, a.access, { playerId: c.id })).status).toBe(200);
    await waitFor(() => ofType(jc.msgs, 'guildLeft').length === 1, 5000);
    expect(ofType(ja.msgs, 'guildLeft')).toEqual([]);
    for (const j of [ja, jb, jc]) await j.room.leave(true);
  }, 60_000);

  it('removed while the connection is gone for a moment: told when it is back; whoever is in no guild hears nothing', async () => {
    const guildLess = new Map<string, string>();
    const sent: string[] = [];
    let online = true;
    const look = new GuildLook({ repos: s.repos, zoneId: GUILD_GROUND.zoneId, send: (id, m) => { if (online) sent.push(`${id}:${m.type}`); return online; } });
    const a = await register(s);
    const id = await guild(a);
    const now = s.time.clock();
    await look.look(now, new Map([[a.id, id]]), true);
    online = false;
    await look.look(now, guildLess, true);
    online = true;
    await look.look(now, guildLess, true);
    await look.look(now, guildLess, true);
    expect(sent).toEqual([`${a.id}:guildWork`, `${a.id}:guildLeft`]);
    const b = await register(s);
    const jb = await at(b, GUILD_GROUND.zoneId as 'mirevale', GUILD_GROUND.x, GUILD_GROUND.z + 3);
    await new Promise((r) => setTimeout(r, 300));
    expect(jb.msgs.map((m) => m.type).filter((t) => t.startsWith('guild'))).toEqual([]);
    await jb.room.leave(true);
  });

  it('a page loaded again hears of the ground at once, while others keep the room', async () => {
    const [a, b] = [await register(s), await register(s)];
    await guild(a, b);
    const spot = [GUILD_GROUND.zoneId as 'mirevale', GUILD_GROUND.x, GUILD_GROUND.z + 3] as const;
    const [ja, jb] = [await at(a, ...spot), await at(b, ...spot)];
    for (const j of [ja, jb]) await waitFor(() => ofType(j.msgs, 'guildWork').length === 1, 5000);
    // F5: the new page is there before the old one is gone
    const again = await enter(s, a, spot[0]);
    expect(again.room.roomId).toBe(jb.room.roomId);
    await waitFor(() => ofType(again.msgs, 'guildWork').length === 1, 5000);
    // and out and in again
    await again.room.leave(true);
    const back = await enter(s, a, spot[0]);
    await waitFor(() => ofType(back.msgs, 'guildWork').length === 1, 5000);
    expect(ofType(jb.msgs, 'guildWork')).toHaveLength(1);
    for (const j of [back, jb]) await j.room.leave(true);
  }, 60_000);

  it('on the ground it grows while you stand there; elsewhere a member hears of a stage', async () => {
    const [a, b] = [await register(s), await register(s)];
    await guild(a, b);
    const here = await at(a, GUILD_GROUND.zoneId as 'mirevale', GUILD_GROUND.x, GUILD_GROUND.z + 3);
    const away = await at(b, 'mire_route', 0, 0);
    for (const j of [here, away]) await waitFor(() => ofType(j.msgs, 'guildWork').length === 1, 5000);
    expect(ofType(here.msgs, 'guildWork')[0]).toMatchObject({ points: 0, stage: 0, up: false });
    await deeds(a, [{ kind: 'evolve' }]);
    s.time.advance(GUILD_LOOK_MS + 500);
    await waitFor(() => ofType(here.msgs, 'guildWork').at(-1)!.points > 0, 5000);
    expect(ofType(away.msgs, 'guildWork')).toHaveLength(1);
    await deeds(b, Array.from({ length: 40 }, () => ({ kind: 'win', format: 'wild' })));
    s.time.advance(GUILD_LOOK_MS + 500);
    await waitFor(() => ofType(away.msgs, 'guildWork').at(-1)!.stage === 1, 5000);
    expect(ofType(away.msgs, 'guildWork').at(-1)!.up).toBe(true);
    await here.room.leave(true);
    await away.room.leave(true);
  }, 60_000);

  it('an evening at one fire counts for both, once a day', async () => {
    const [a, b] = [await register(s), await register(s)];
    await guild(a, b);
    const fire = campOf('mire_route')!.fire;
    const [x, z] = nearestWalkable(getHeightfield('mire_route'), fire.x + 2, fire.z, 6)!;
    const [ja, jb] = [await at(a, 'mire_route', x, z), await at(b, 'mire_route', x, z)];
    const room = (await import('@colyseus/core')).matchMaker.getLocalRoomById(ja.room.roomId) as unknown as ZoneRoom;
    const hands = async (): Promise<number[]> => (await mine(a)).week.hands.map((h: { points: number }) => h.points);
    ja.room.send('interact', { kind: 'camp', targetId: campSeat('mire_route') });
    await waitFor(() => room.state.players.get(a.id)!.company !== '', 5000);
    // alone at a fire is a rest, not an evening together
    expect(await hands()).toEqual([]);
    const sit = async (n: number): Promise<void> => {
      jb.room.send('interact', { kind: 'camp', targetId: campWith(a.id) });
      await waitFor(() => room.state.players.get(b.id)!.company !== '', 5000);
      for (let i = 0; i < 60 && (await hands()).length < n; i++) await new Promise((r) => setTimeout(r, 50));
    };
    await sit(2);
    const first = await hands();
    expect(first).toEqual([DEED_POINTS.fire, DEED_POINTS.fire]);
    s.time.advance(5_000);
    await sit(3);
    expect(await hands()).toEqual(first);
    for (const j of [ja, jb]) await j.room.leave(true);
  }, 60_000);

  it('the ground has room: every work stands clear of the fire and of the others', () => {
    const w = Object.values(GUILD_WORK);
    for (const [i, p] of w.entries()) {
      expect(Math.hypot(p.x, p.z)).toBeGreaterThan(5);
      for (const q of w.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(5);
    }
  });
});

describe('going to a friend', () => {
  it('from another zone into their copy of it, beside them; a stranger, a zone not seen and a second time at once are refused', async () => {
    const [a, b, c] = [await register(s), await register(s), await register(s)];
    await befriend(a, b);
    const jb = await at(b, 'mire_route', 0, 0);
    const jc = await at(c, 'mirevale', 0, 6);
    jc.room.send('fastTravel', { zoneId: 'mire_route', beside: b.id });
    await waitFor(() => refusals(jc).includes('friendClosed'), 5000);

    let ja = await at(a, 'mirevale', 0, 6);
    ja.room.send('fastTravel', { zoneId: 'mire_route', beside: b.id });
    await waitFor(() => refusals(ja).includes('notVisited'), 5000);
    await flags(a, [visitedFlag('mire_route')]);
    await ja.room.leave(true);
    ja = await at(a, 'mirevale', 0, 6);
    ja.room.send('fastTravel', { zoneId: 'mire_route', beside: b.id });
    await waitFor(() => ofType(ja.msgs, 'handover').length === 1, 8000);
    const h = ofType(ja.msgs, 'handover')[0]!;
    expect(h.roomId).toBe(jb.room.roomId);
    const there = await joinSeat(s, a.access, h.seat);
    await waitFor(() => there.room.state.players.get(a.id) !== undefined, 5000);
    const [me, you] = [there.room.state.players.get(a.id)!, jb.room.state.players.get(b.id)!];
    expect(Math.hypot(me.x - you.x, me.z - you.z)).toBeLessThan(4);
    await waitFor(() => ofType(jb.msgs, 'toast').some((t) => t.text === `${a.username} came to you.`), 5000);
    for (const j of [there, jb, jc]) await j.room.leave(true);
  }, 90_000);

  it('in a hall you stand at its door; a block closes the way both ways', async () => {
    const [a, b] = [await register(s), await register(s)];
    await befriend(a, b);
    await flags(b, [badgeFlag('bloom')]);
    const hall = interiorsFor('mirevale')[0]!;
    const jb = await at(b, 'mirevale', 0, 6);
    const ja = await at(a, 'mirevale', 10, 6);
    const you = jb.room.state.players.get(b.id)!;
    const room = (await import('@colyseus/core')).matchMaker.getLocalRoomById(jb.room.roomId) as unknown as ZoneRoom;
    const real = room.state.players.get(b.id)!;
    real.x = hall.at.x;
    real.z = hall.at.z;
    ja.room.send('fastTravel', { zoneId: 'mirevale', beside: b.id });
    await waitFor(() => ofType(jb.msgs, 'toast').some((t) => t.text.includes('came to you')), 8000).catch(() => { throw new Error(JSON.stringify([ofType(ja.msgs, 'toast'), refusals(ja), ofType(jb.msgs, 'toast'), hall])); });
    const me = room.state.players.get(a.id)!;
    expect(Math.hypot(me.x - hall.door.x, me.z - hall.door.z)).toBeLessThan(9);
    void you;
    s.time.advance(VISIT_COOLDOWN_MS + 1000);
    expect((await api(s, 'POST', '/social/block', b.access, { username: a.username })).status).toBe(200);
    ja.room.send('fastTravel', { zoneId: 'mirevale', beside: b.id });
    await waitFor(() => refusals(ja).includes('friendClosed'), 5000);
    for (const j of [ja, jb]) await j.room.leave(true);
  }, 90_000);

  it('beside a friend on a crag nobody walks to: on ground the town reaches, or not at all', async () => {
    // places one can stand on and the spawn does not reach, with such ground within 8 m and without
    const reached = (id: ZoneId, x: number, z: number): boolean => {
      const h = getHeightfield(id);
      const [col, row] = [Math.round((x - h.originX) / h.step), Math.round((z - h.originZ) / h.step)];
      return col >= 0 && row >= 0 && col < h.res && row < h.res && reachFromSpawn(id)[row * h.res + col] === 1;
    };
    const ring = (id: ZoneId, x: number, z: number, r: number): boolean => Array.from({ length: 16 }, (_, i) => (i / 8) * Math.PI).some((a) => reached(id, x + Math.cos(a) * r, z + Math.sin(a) * r));
    const crag = (wide: boolean): { id: ZoneId; x: number; z: number } | null => {
      for (const { id } of ZONES) {
        const h = getHeightfield(id);
        for (let i = 0; i < h.walkable.length; i += 3) {
          if (h.walkable[i] !== 1 || reachFromSpawn(id)[i] === 1) continue;
          const [x, z] = [h.originX + (i % h.res) * h.step, h.originZ + Math.floor(i / h.res) * h.step];
          if (interiorAt(id, x, z) !== null || !isWalkable(h, x + 1.8, z)) continue;
          if (wide ? [2, 4, 6, 8, 9].every((r) => !ring(id, x, z, r)) : [2, 3].every((r) => !ring(id, x, z, r)) && ring(id, x, z, 5)) return { id, x, z };
        }
      }
      return null;
    };
    for (const wide of [false, true]) {
      const c = crag(wide);
      expect(c, String(wide)).not.toBeNull();
      const b = await register(s);
      await placePlayer(s, b.id, c!.id, 0, 0);
      const jb = await enter(s, b, c!.id);
      const room = (await import('@colyseus/core')).matchMaker.getLocalRoomById(jb.room.roomId) as unknown as ZoneRoom;
      const ps = room.state.players.get(b.id)!;
      [ps.x, ps.z] = [c!.x, c!.z];
      const spot = room.besideSpot(b.id, 'whoever comes');
      if (wide) expect(spot).toBeNull();
      else {
        expect(reached(c!.id, spot!.x, spot!.z)).toBe(true);
        expect(Math.hypot(spot!.x - c!.x, spot!.z - c!.z)).toBeLessThanOrEqual(8);
      }
      await jb.room.leave(true);
    }
  }, 120_000);

  it('a guild mate only while they call, and a call is heard by the guild alone', async () => {
    const [a, b, c] = [await register(s), await register(s), await register(s)];
    await guild(a, b);
    for (const x of [a, b, c]) await flags(x, [visitedFlag('mire_route'), visitedFlag('mirevale')]);
    const ja = await at(a, 'mire_route', 0, 0);
    const jb = await at(b, 'mire_route', 20, 0);
    const jc = await at(c, 'mire_route', 1, 0);
    jb.room.send('fastTravel', { zoneId: 'mire_route', beside: a.id });
    await waitFor(() => refusals(jb).includes('friendClosed'), 5000);
    ja.room.send('interact', { kind: 'call', targetId: 'guild' });
    await waitFor(() => ofType(jb.msgs, 'guildCall').length === 1, 5000);
    expect(ofType(jb.msgs, 'guildCall')[0]).toMatchObject({ fromId: a.id, zoneId: 'mire_route', until: expect.any(Number) });
    expect(ofType(jc.msgs, 'guildCall')).toEqual([]);
    jb.room.send('fastTravel', { zoneId: 'mire_route', beside: a.id });
    await waitFor(() => ofType(ja.msgs, 'toast').some((t) => t.text === `${b.username} came to you.`), 8000);
    // not again before the pause is over
    ja.room.send('interact', { kind: 'call', targetId: 'guild' });
    await waitFor(() => ofType(ja.msgs, 'toast').some((t) => t.text.startsWith('You called a moment ago')), 5000);
    expect(ofType(jb.msgs, 'guildCall')).toHaveLength(1);
    expect(CALL.againMs).toBeGreaterThanOrEqual(CALL.lastsMs);
    for (const j of [ja, jb, jc]) await j.room.leave(true);
  }, 90_000);
});

describe('a waiting time goes with the trainer', () => {
  it('a visit: neither a new login nor another friend shortens it, and the same friend only after five minutes', async () => {
    const [a, b, c] = [await register(s), await register(s), await register(s)];
    await befriend(a, b);
    await befriend(a, c);
    const jb = await at(b, 'mirevale', 0, 6);
    const jc = await at(c, 'mirevale', -8, 6);
    let ja = await at(a, 'mirevale', 10, 6);
    const go = (to: Account): void => void ja.room.send('fastTravel', { zoneId: 'mirevale', beside: to.id });
    const came = (j: Joined): number => ofType(j.msgs, 'toast').filter((t) => t.text === `${a.username} came to you.`).length;
    go(b);
    await waitFor(() => came(jb) === 1, 5000);
    await ja.room.leave(true);
    ja = await at(a, 'mirevale', 10, 6);
    go(c);
    await waitFor(() => refusals(ja).filter((r) => r === 'travelCooldown').length === 1, 5000);
    s.time.advance(VISIT_COOLDOWN_MS + 1000);
    go(b);
    await waitFor(() => refusals(ja).filter((r) => r === 'travelCooldown').length === 2, 5000);
    go(c);
    await waitFor(() => came(jc) === 1, 5000);
    expect(came(jb)).toBe(1);
    s.time.advance(VISIT_PAIR_MS);
    go(b);
    await waitFor(() => came(jb) === 2, 5000);
    for (const j of [ja, jb, jc]) await j.room.leave(true);
  }, 90_000);

  it('the call: a new login does not give it back early', async () => {
    const [a, b] = [await register(s), await register(s)];
    await guild(a, b);
    const jb = await at(b, 'mirevale', 20, 6);
    let ja = await at(a, 'mirevale', 0, 6);
    ja.room.send('interact', { kind: 'call', targetId: 'guild' });
    await waitFor(() => ofType(jb.msgs, 'guildCall').length === 1, 5000);
    await ja.room.leave(true);
    ja = await at(a, 'mirevale', 0, 6);
    ja.room.send('interact', { kind: 'call', targetId: 'guild' });
    await waitFor(() => ofType(ja.msgs, 'toast').some((t) => t.text.startsWith('You called a moment ago')), 5000);
    s.time.advance(CALL.againMs + 1000);
    ja.room.send('interact', { kind: 'call', targetId: 'guild' });
    await waitFor(() => ofType(jb.msgs, 'guildCall').length === 2, 5000);
    for (const j of [ja, jb]) await j.room.leave(true);
  }, 90_000);

  it('whoever wants no visits is somewhere a friend cannot follow, until they call their guild', async () => {
    const [a, b] = [await register(s), await register(s)];
    await befriend(a, b);
    await guild(b, a);
    expect((await api(s, 'POST', '/social/prefs', b.access, { visitsFrom: 'nobody' })).body).toEqual({ dmsFrom: 'everyone', visitsFrom: 'nobody' });
    const jb = await at(b, 'mirevale', 0, 6);
    const ja = await at(a, 'mirevale', 10, 6);
    ja.room.send('fastTravel', { zoneId: 'mirevale', beside: b.id });
    await waitFor(() => refusals(ja).includes('friendBusy'), 5000);
    jb.room.send('interact', { kind: 'call', targetId: 'guild' });
    await waitFor(() => ofType(ja.msgs, 'guildCall').length === 1, 5000);
    ja.room.send('fastTravel', { zoneId: 'mirevale', beside: b.id });
    await waitFor(() => ofType(jb.msgs, 'toast').some((t) => t.text === `${a.username} came to you.`), 5000);
    for (const j of [ja, jb]) await j.room.leave(true);
  }, 90_000);
});

describe('a wave', () => {
  it('the book: one until it is answered, an answer only while it is fresh', () => {
    const w = new WaveBook();
    expect(w.wave('a', 'b', 0)).toBe('sent');
    expect(w.wave('a', 'b', 5_000)).toBe('quiet');
    expect(w.wave('b', 'a', 10_000)).toBe('answered');
    expect(w.wave('a', 'b', 20_000)).toBe('sent');
    expect(w.wave('b', 'a', 20_001 + WAVE.answerMs)).toBe('sent');
    expect(w.wave('a', 'b', 20_000 + WAVE.againMs)).toBe('sent');
  });

  it('reaches the one it is for, is answered with the same press, and both find something the first time they meet', async () => {
    const [a, b, c] = [await register(s), await register(s), await register(s)];
    const ja = await at(a, 'mirevale', 0, 8);
    const jb = await at(b, 'mirevale', 1.5, 8);
    const jc = await at(c, 'mirevale', 3, 8);
    const orbs = (x: Account): Promise<number> => tx((t) => s.repos.inventory.all(t, x.id)).then((i) => i['spark_orb'] ?? 0);
    const had = await orbs(a);
    ja.room.send('interact', { kind: 'wave', targetId: b.id });
    await waitFor(() => ofType(jb.msgs, 'waved').length === 1, 5000);
    expect(ofType(jb.msgs, 'waved')[0]).toMatchObject({ from: a.username, back: false, gift: null });
    expect(ofType(jc.msgs, 'waved')).toEqual([]);
    jb.room.send('interact', { kind: 'wave', targetId: a.id });
    await waitFor(() => ofType(ja.msgs, 'waved').length === 1 && ofType(jb.msgs, 'waved').length === 2, 5000);
    expect(ofType(ja.msgs, 'waved')[0]).toMatchObject({ from: b.username, back: true, gift: WAVE.gift });
    expect(await orbs(a)).toBe(had + 1);
    // close together: a high five, seen by everybody
    await waitFor(() => jc.room.state.players.get(a.id)?.emote === 8 && jc.room.state.players.get(b.id)?.emote === 8, 3000);
    // they know each other now, and it pays once
    expect((await api(s, 'GET', '/friends', a.access)).body.met.map((m: { username: string }) => m.username)).toEqual([b.username]);
    s.time.advance(WAVE.againMs);
    ja.room.send('interact', { kind: 'wave', targetId: b.id });
    await waitFor(() => ofType(jb.msgs, 'waved').length === 3, 5000);
    jb.room.send('interact', { kind: 'wave', targetId: a.id });
    await waitFor(() => ofType(ja.msgs, 'waved').length === 2, 5000);
    expect(ofType(ja.msgs, 'waved')[1]).toMatchObject({ back: true, gift: null });
    expect(await orbs(a)).toBe(had + 1);

    // blocked: b hears nothing, a sees themselves wave and is told nothing; and they are gone from each other's list
    await api(s, 'POST', '/social/block', b.access, { username: a.username });
    await waitFor(() => true, 100);
    s.time.advance(WAVE.againMs);
    await new Promise((r) => setTimeout(r, 300));
    const n = ofType(jb.msgs, 'waved').length;
    const e = ofType(ja.msgs, 'error').length;
    ja.room.send('interact', { kind: 'wave', targetId: b.id });
    await waitFor(() => jc.room.state.players.get(a.id)?.emote === 1, 3000);
    expect(ofType(jb.msgs, 'waved')).toHaveLength(n);
    expect(ofType(ja.msgs, 'error')).toHaveLength(e);
    expect((await api(s, 'GET', '/friends', a.access)).body.met).toEqual([]);

    // the block is lifted: they know each other still, and it was the first time once
    expect(await api(s, 'POST', '/social/unblock', b.access, { username: a.username })).toMatchObject({ status: 200, body: { blocked: [] } });
    await new Promise((r) => setTimeout(r, 300));
    expect((await api(s, 'GET', '/friends', a.access)).body.met).toHaveLength(1);
    s.time.advance(WAVE.againMs);
    const back = ofType(ja.msgs, 'waved').length;
    ja.room.send('interact', { kind: 'wave', targetId: b.id });
    await waitFor(() => ofType(jb.msgs, 'waved').length === n + 1, 5000);
    jb.room.send('interact', { kind: 'wave', targetId: a.id });
    await waitFor(() => ofType(ja.msgs, 'waved').length === back + 1, 5000);
    expect(ofType(ja.msgs, 'waved').at(-1)).toMatchObject({ back: true, gift: null });
    expect(await orbs(a)).toBe(had + 1);
    for (const j of [ja, jb, jc]) await j.room.leave(true);
  }, 60_000);

  it('a full stack takes no gift and the two meet all the same; a day pays three', async () => {
    const [a, ...others] = [await register(s), await register(s), await register(s), await register(s), await register(s), await register(s)];
    const full = others[0]!;
    await tx((t) => s.repos.inventory.grant(t, full.id, WAVE.gift, 100_000));
    const ja = await at(a!, 'mirevale', 0, 8);
    const gifts: (string | null)[] = [];
    for (const o of others) {
      const jo = await at(o, 'mirevale', 1.5, 8);
      ja.room.send('interact', { kind: 'wave', targetId: o.id });
      await waitFor(() => ofType(jo.msgs, 'waved').length === 1, 5000);
      jo.room.send('interact', { kind: 'wave', targetId: a!.id });
      await waitFor(() => ofType(jo.msgs, 'waved').length === 2 && ofType(ja.msgs, 'waved').length === gifts.length + 1, 5000);
      gifts.push(ofType(ja.msgs, 'waved').at(-1)!.gift);
      expect(ofType(jo.msgs, 'waved')[1]!.gift).toBe(o === full ? null : WAVE.gift);
      expect(ofType(jo.msgs, 'error')).toEqual([]);
      await jo.room.leave(true);
      s.time.advance(5_000);
    }
    expect(gifts).toEqual([WAVE.gift, WAVE.gift, WAVE.gift, null, null]);
    expect((await api(s, 'GET', '/friends', a!.access)).body.met).toHaveLength(5);
    await ja.room.leave(true);
  }, 90_000);
});

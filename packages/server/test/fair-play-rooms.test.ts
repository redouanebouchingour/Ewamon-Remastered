/**
 * Fair play in the rooms (real server, SDK clients), and in the battle coordinator behind them:
 *
 * - two presses in the same breath start one battle, take one find and hand in one delivery
 * - a battle or a raid fights with the creature as it is, and never puts an item back that left it meanwhile
 * - one player has one seat: another room, a ban or a new password closes it, and no old connection brings it back
 * - a restart is nobody's defeat, and a dream that is under way is paid for as far as it came
 * - two friends are paid for the first few battles of a day; a rematch counts its days from the last win
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { LEGENDARY_STATICS, STORY, ZONES, beatDoneFlag, getHeightfield, nearestWalkable, zone } from '@ewa/content';
import type { RaidHotspot, ZoneId } from '@ewa/content';
import { TRAINER_EXP, createRng } from '@ewa/core';
import type { Action, BattleState } from '@ewa/core';
import type { Tx } from '@ewa/persist';
import type { SeatReservation, ServerMessage } from '@ewa/protocol';
import { newCreature } from '../src/game/creatures';
import { dreamDayKey, dreamRewardFor } from '../src/game/dreamrift';
import { silentLogger } from '../src/log';
import { createRoomMetrics } from '../src/metrics';
import { BattleCoordinator, PVP_PAID_PER_PAIR } from '../src/rooms/battleSession';
import type { BattleHost, BattleSession } from '../src/rooms/battleSession';
import type { DreamriftRoom } from '../src/rooms/DreamriftRoom';
import { itemFlag, trainerBeatenFlag } from '../src/rooms/interactables';
import type { SpawnRecord } from '../src/rooms/spawnDirector';
import { completeBeatInTx } from '../src/rooms/storyBeats';
import { OLD_TAB_AFTER_MS, OLD_TAB_TEXT } from '../src/rooms/ZoneRoom';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { api, content, enter, joinSeat, ofType, placePlayer, rawQuery, register, sleep, startServer, uniqueName, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

const HELD = 'Charcoal';
const DAY = 86_400_000;

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 180_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const tx = <T>(fn: (t: Tx) => Promise<T>): Promise<T> => s.repos.db.transaction(fn);
const roomOf = (j: Joined): ZoneRoom => matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;

async function at(zoneId: ZoneId, x: number, z: number, acc?: Account): Promise<{ acc: Account; j: Joined }> {
  const a = acc ?? (await register(s));
  const p = nearestWalkable(getHeightfield(zoneId), x, z, 12)!;
  await placePlayer(s, a.id, zoneId, p[0], p[1]);
  return { acc: a, j: await enter(s, a, zoneId) };
}

// ─── the coordinator, with a recording host ─────────────────────────────────────────────────────────────────────────

interface Recorder extends BattleHost {
  readonly msgs: ServerMessage[];
  readonly started: BattleSession[];
  readonly loads: [string, boolean][];
}
function recorder(): Recorder {
  const msgs: ServerMessage[] = [];
  const started: BattleSession[] = [];
  const loads: [string, boolean][] = [];
  return { msgs, started, loads, send: (_p, m) => void msgs.push(m), onStart: (x) => void started.push(x), onEnd: () => undefined, onProgress: () => undefined, onLoad: (p, on) => void loads.push([p, on]) };
}
let clockAt = 1_800_000_000_000;
const coordinator = (host: BattleHost, zoneId: ZoneId = 'mire_route'): BattleCoordinator =>
  new BattleCoordinator(createRng('fair'), { repos: s.repos, content, clock: () => clockAt, log: silentLogger(), zone: zone(zoneId), host, metrics: createRoomMetrics('r', zoneId, 0) });

async function trainer(level = 60, species = 'titanox'): Promise<string> {
  return tx(async (t) => {
    const name = uniqueName('f');
    const { id } = await s.repos.players.create(t, { username: name, email: `${name}@f.test`, passwordHash: 'x' }, new Date(clockAt));
    await s.repos.creatures.insert(t, newCreature(content, species, level, { ownerId: id }), { kind: 'party', index: 0 });
    return id;
  });
}
const seat = (playerId: string) => ({ playerId, sessionId: `s:${playerId}` });
function strongest(st: BattleState, side: 0 | 1 = 0): Action {
  const b = st.sides[side].party[st.sides[side].active]!;
  const m = [...b.creature.moves].filter((x) => x.pp > 0).sort((x, y) => (content.move(y.id).power ?? 0) - (content.move(x.id).power ?? 0))[0]!;
  return { kind: 'move', move: m.id };
}
async function settle(c: BattleCoordinator, id: string): Promise<void> {
  await waitFor(() => c.get(id)?.resolving !== true, 10_000, 5);
}
async function playOut(c: BattleCoordinator, pid: string, b: BattleSession): Promise<void> {
  for (let i = 0; i < 40 && c.get(b.id) !== null; i++) {
    const st = c.get(b.id)!.state;
    expect(c.action(pid, b.id, st.turn + 1, strongest(st))).toBeNull();
    await settle(c, b.id);
  }
  expect(c.get(b.id)).toBeNull();
}
const spawnOf = (speciesId: string, level: number): SpawnRecord => ({ id: `fair:${Math.random()}`, speciesId, level, isAlpha: false, ability: content.species(speciesId).abilities[0]!, medium: 'land', x: 0, z: 0, bornAt: 0, engagedBy: null, engagedAt: null, despawnAt: 1e15 });

describe('battles', () => {
  it('two starts in the same breath are one battle, for a legendary and for a trainer', async () => {
    const st = LEGENDARY_STATICS[0]!;
    const t = ZONES.flatMap((z) => z.trainers)[0]!;
    for (const start of [
      (c: BattleCoordinator, p: string) => c.startStatic(seat(p), st, { x: 0, z: 0 }),
      (c: BattleCoordinator, p: string) => c.startNpc(seat(p), { kind: 'trainer', trainer: t, rematch: false }, null, { x: 0, z: 0 }),
    ]) {
      const c = coordinator(recorder());
      const p = await trainer();
      const r = await Promise.all([start(c, p), start(c, p), start(c, p)]);
      expect(r.filter((x) => x.ok)).toHaveLength(1);
      for (const x of r) if (!x.ok) expect(x).toMatchObject({ code: 'busy', detail: 'inBattle' });
      expect(c.size).toBe(1);
    }
  }, 60_000);

  it('an item that left the creature after the battle read it stays in the bag; the save is closed to REST from before the read', async () => {
    const host = recorder();
    const c = coordinator(host);
    const p = await trainer(20, 'glimp');
    const cid = (await tx((t) => s.repos.creatures.party(t, p)))[0]!.id;
    await tx(async (t) => s.repos.creatures.update(t, { ...(await s.repos.creatures.byId(t, cid))!, heldItem: HELD }));
    const r = await c.startWild(seat(p), spawnOf('titanox', 12), { x: 0, z: 0 });
    if (!r.ok) throw new Error(r.detail ?? 'refused');
    expect(host.loads[0]).toEqual([p, true]);
    await tx(async (t) => s.repos.creatures.update(t, { ...(await s.repos.creatures.byId(t, cid))!, heldItem: null }));
    for (let i = 0; i < 4 && c.get(r.session.id) !== null; i++) {
      const st = c.get(r.session.id)!.state;
      c.action(p, r.session.id, st.turn + 1, strongest(st));
      await settle(c, r.session.id);
    }
    const now = (await tx((t) => s.repos.creatures.byId(t, cid)))!;
    expect(now.moves.some((m) => m.pp < m.ppMax)).toBe(true); // the turns were written
    expect(now.heldItem).toBeNull();
    // a start that comes to nothing lets the save go again
    const broke = await trainer();
    await tx(async (t) => s.repos.creatures.update(t, { ...(await s.repos.creatures.party(t, broke))[0]!, hp: 0 }));
    expect((await c.startWild(seat(broke), spawnOf('glimp', 3), { x: 0, z: 0 })).ok).toBe(false);
    await sleep(20);
    expect(host.loads.filter(([id]) => id === broke)).toEqual([[broke, true], [broke, false]]);
  }, 60_000);

  it('a rematch counts its days from the last win', async () => {
    const t = ZONES.flatMap((z) => z.trainers).find((x) => x.rematchDays !== null)!;
    const p = await trainer(100);
    const flag = trainerBeatenFlag(t.id);
    const c = coordinator(recorder());
    const win = async (rematch: boolean): Promise<number> => {
      await tx(async (q) => s.repos.creatures.update(q, { ...(await s.repos.creatures.party(q, p))[0]!, hp: 9_999, moves: newCreature(content, 'titanox', 100).moves }));
      const r = await c.startNpc(seat(p), { kind: 'trainer', trainer: t, rematch }, null, { x: 0, z: 0 });
      if (!r.ok) throw new Error(r.detail ?? 'refused');
      await playOut(c, p, r.session);
      return (await tx((q) => s.repos.progress.flagSetAt(q, p, flag)))!.getTime();
    };
    const first = await win(false);
    clockAt += 5 * DAY;
    expect(await win(true)).toBe(first + 5 * DAY);
  }, 60_000);

  it('two trainers who pick each other are paid for the first few battles of a day', async () => {
    const [a, b] = [await trainer(), await trainer()];
    const c = coordinator(recorder());
    const row = async (id: string) => (await tx((t) => s.repos.players.byId(t, id)))!;
    const seen: { exp: number; rating: number }[] = [];
    for (let i = 0; i < PVP_PAID_PER_PAIR + 2; i++) {
      const r = await c.startPvp(seat(a), seat(b), { x: 0, z: 0 });
      if (!r.ok) throw new Error(r.detail ?? 'refused');
      await c.forfeitIfActive(b, 'disconnect');
      await settle(c, r.session.id);
      const me = await row(a);
      seen.push({ exp: me.trainerExp, rating: me.rating });
    }
    expect(seen[PVP_PAID_PER_PAIR - 1]!.exp).toBe(PVP_PAID_PER_PAIR * TRAINER_EXP.pvpWin);
    expect(seen.at(-1)).toEqual(seen[PVP_PAID_PER_PAIR - 1]);
    // another opponent, or another day, pays again
    clockAt += DAY;
    const r = await c.startPvp(seat(a), seat(b), { x: 0, z: 0 });
    expect(r.ok).toBe(true);
    await c.forfeitIfActive(b, 'disconnect');
    expect((await row(a)).trainerExp).toBe((PVP_PAID_PER_PAIR + 1) * TRAINER_EXP.pvpWin);
  }, 90_000);

  it('a restart is nobody\'s defeat: a battle between two trainers ends undecided', async () => {
    const [a, b] = [await trainer(), await trainer()];
    const host = recorder();
    const c = coordinator(host);
    expect((await c.startPvp(seat(a), seat(b), { x: 0, z: 0 })).ok).toBe(true);
    c.shutdown();
    await c.forfeitIfActive(a, 'disconnect');
    expect(ofType(host.msgs, 'battleEnd').map((m) => m.outcome)).toEqual([{ winner: 'draw' }, { winner: 'draw' }]);
    expect((await tx((t) => s.repos.players.byId(t, a)))!.rankedMatches).toBe(0);
    expect((await tx((t) => s.repos.players.byId(t, b)))!.rankedMatches).toBe(0);
  }, 60_000);

  it('a story beat gives its gift once', async () => {
    const beat = STORY.find((x) => Object.keys(x.grant ?? {}).length > 0)!;
    const item = Object.keys(beat.grant!)[0]!;
    const p = await trainer();
    await Promise.all([1, 2, 3].map(() => tx((t) => completeBeatInTx(t, s.repos, p, beat, new Date(clockAt)))));
    expect(await tx((t) => s.repos.inventory.qty(t, p, item))).toBe(beat.grant![item]);
    expect(await tx((t) => s.repos.progress.flags(t, p))).toContain(beatDoneFlag(beat.id));
  }, 60_000);
});

describe('the zone room', () => {
  it('what lies on the ground is found once, however often it is picked up in one breath', async () => {
    const z = ZONES.find((x) => x.gate === null && x.items.some((i) => i.requires === undefined))!;
    const item = z.items.find((i) => i.requires === undefined)!;
    const { acc, j } = await at(z.id, item.x, item.z);
    const before = await tx((t) => s.repos.inventory.qty(t, acc.id, item.item));
    for (let i = 0; i < 4; i++) j.room.send('interact', { kind: 'item', targetId: item.id });
    await waitFor(() => ofType(j.msgs, 'inventoryDelta').some((m) => m.items[item.item] !== undefined), 5000);
    await sleep(400);
    expect(await tx((t) => s.repos.inventory.qty(t, acc.id, item.item))).toBe(before + item.qty);
    expect(await tx((t) => s.repos.progress.flags(t, acc.id))).toContain(itemFlag(z, item));
    await j.room.leave(true);
  }, 60_000);

  it('a raid fights with the party as it is when the fight starts, and its lobby holds its people', async () => {
    const { acc, j } = await at('mire_route', 0, 0);
    const cid = (await api(s, 'GET', '/me', acc.access)).body.party[0].id as string;
    const c0 = (await tx((t) => s.repos.creatures.byId(t, cid)))!;
    await tx((t) => s.repos.creatures.update(t, { ...c0, level: 40, hp: 60, heldItem: HELD }));
    const ps = j.room.state.players.get(acc.id)!;
    const h: RaidHotspot = { id: 'fair_raid', zoneId: 'mire_route', x: ps.x, z: ps.z, boss: { species: 'mossling', level: 30, hpMultiplier: 60 }, minBadges: 0, window: { utcHour: 0, minutes: 1440 } };
    const runner = roomOf(j).openRaid(h, s.time.clock());
    j.room.send('raidJoin', { raidId: runner.id });
    await waitFor(() => runner.isParticipant(acc.id), 5000);
    // in the lobby the item goes back into the bag, and no other battle starts
    expect((await api(s, 'POST', `/creature/${cid}/setup`, acc.access, { ability: c0.ability, heldItem: null })).status).toBe(200);
    const other = await roomOf(j).battles.startWild({ playerId: acc.id, sessionId: j.room.sessionId }, spawnOf('glimp', 3), { x: ps.x, z: ps.z });
    expect(other).toMatchObject({ ok: false, code: 'busy' });
    j.room.send('raidReady', { raidId: runner.id });
    await waitFor(() => runner.session.phase === 1, 8000);
    expect(runner.session.participants.get(acc.id)!.state.sides[0].party[0]!.creature.heldItem).toBeNull();
    expect(await api(s, 'POST', `/creature/${cid}/nickname`, acc.access, { nickname: 'Pip' })).toMatchObject({ status: 409, body: { code: 'inBattle' } });
    for (let i = 0; i < 3 && runner.session.phase === 1; i++) {
      const round = runner.session.round;
      const st = runner.session.participants.get(acc.id)!.state;
      await sleep(300);
      j.room.send('raidAction', { raidId: runner.id, round, action: strongest(st) });
      await waitFor(() => runner.session.round > round || runner.session.phase > 1, 8000);
    }
    const [bag, on] = await tx(async (t) => [await s.repos.inventory.qty(t, acc.id, HELD), (await s.repos.creatures.byId(t, cid))!] as const);
    expect({ bag, on: on.heldItem }).toEqual({ bag: 1, on: null });
    expect(on.moves.some((m) => m.pp < m.ppMax) || on.hp < 60).toBe(true); // the rounds were written
    await j.room.leave(true);
  }, 90_000);

  it('a room whose tick throws goes on ticking', async () => {
    const { j } = await at('mirevale', 0, 6);
    const room = roomOf(j) as unknown as { trades: { tick: (now: number) => void }; state: { tick: number } };
    const was = room.trades.tick.bind(room.trades);
    let threw = 0;
    room.trades.tick = () => {
      threw++;
      throw new Error('a fault in one step');
    };
    const t0 = room.state.tick;
    await waitFor(() => threw >= 3, 5000);
    room.trades.tick = was;
    await waitFor(() => room.state.tick > t0 + 5, 5000);
    await j.room.leave(true);
  }, 60_000);
});

describe('a tab left open over a release', () => {
  it('that says nothing of itself is told once after it joined; one that names its build is not', async () => {
    const first = await at('mirevale', 0, 6);
    const env = (roomOf(first.j) as unknown as { deps: { env: { NODE_ENV: string } } }).deps.env;
    const enterAs = async (build?: string): Promise<Joined> => {
      const acc = await register(s);
      env.NODE_ENV = 'production';
      const r = await api(s, 'POST', '/zone/enter', acc.access, { zoneId: 'mirevale', ...(build === undefined ? {} : { build }) }).finally(() => { env.NODE_ENV = 'test'; });
      expect(r.status).toBe(200);
      return joinSeat(s, acc.access, r.body.seat as SeatReservation);
    };
    const [old, now] = [await enterAs(), await enterAs('/assets/index-abc.js')];
    const told = (j: Joined): number => ofType(j.msgs, 'toast').filter((m) => m.text === OLD_TAB_TEXT).length;
    await waitFor(() => told(old) === 1, OLD_TAB_AFTER_MS + 6_000);
    expect(told(now)).toBe(0);
    for (const j of [old, now, first.j]) await j.room.leave(true);
  }, 60_000);
});

describe('sent home by the crew', () => {
  it('their share finds them where they are, with a word on what it is', async () => {
    const [leader, home] = [await at('mirevale', 0, 6), await at('mirevale', 2, 6)];
    const row = (await tx((t) => s.repos.players.byId(t, leader.acc.id)))!;
    const opened = await s.booted.runtime.dreamrift.open({ playerId: leader.acc.id, name: leader.acc.username, body: row.body, dayKey: dreamDayKey(s.time.clock()), test: { echoesPerFloor: 1, echoLevel: 5, descendMs: 0, lingerMs: 60_000 } });
    const dream = await joinSeat(s, leader.acc.access, opened!.seat);
    const room = matchMaker.getLocalRoomById(dream.room.roomId) as unknown as DreamriftRoom;
    type Run = { phase: string; floor: number; deepest: number; join(p: object): string; member(id: string): { left: boolean; work: { sentHome: boolean } }; acted(id: string, now: number): void };
    const run = (room as unknown as { run: Run }).run;
    expect(run.join({ playerId: home.acc.id, name: home.acc.username, body: row.body })).toBe('ok');
    run.phase = 'floor';
    for (run.floor = 0; run.floor < 2; run.floor++) for (const p of [leader.acc.id, home.acc.id]) run.acted(p, s.time.clock());
    const m = run.member(home.acc.id);
    m.work.sentHome = true;
    m.left = true;
    run.deepest = 1;
    room.onBeforeShutdown();
    const pay = dreamRewardFor([1], 0); // the first depth is made, the second only begun
    const share = () => ofType(home.j.msgs, 'toast').map((x) => x.text).filter((x) => x.startsWith('Your crew'));
    await waitFor(() => share().length > 0 && ofType(home.j.msgs, 'inventoryDelta').some((x) => x.money !== null), 10_000);
    await sleep(200);
    expect(share()).toEqual([`Your crew is out of the dream. Your share: ${pay.money.toLocaleString('en-GB')} money.`]);
    expect(ofType(home.j.msgs, 'inventoryDelta').at(-1)!.money).toBe((await tx((t) => s.repos.players.byId(t, home.acc.id)))!.money);
    await home.j.room.leave(true);
  }, 90_000);
});

describe('one player, one seat', () => {
  it('a ban ends it at once: nothing more is heard, and the old connection does not come back', async () => {
    const [a, b] = [await at('mirevale', 0, 6), await at('mirevale', 1, 6)];
    const boss = await register(s);
    await tx((t) => s.repos.players.setAdmin(t, boss.id, true));
    // b's connection drops; the place is kept for it
    const token = b.j.room.reconnectionToken;
    b.j.room.reconnection.enabled = false;
    (roomOf(b.j).clientOf(b.acc.id) as unknown as { ref: { terminate(): void } }).ref.terminate();
    await waitFor(() => roomOf(b.j).clientOf(b.acc.id) === undefined, 5000);
    for (const x of [a, b]) expect((await api(s, 'POST', '/admin/ban', boss.access, { username: x.acc.username, reason: 'test' })).status).toBe(204);
    await waitFor(() => a.j.left.code !== null, 5000);
    await waitFor(() => roomOf(a.j) === undefined || !roomOf(a.j).state.players.has(b.acc.id), 5000);
    await expect(b.j.sdk.reconnect(token)).rejects.toBeDefined();
    expect(s.booted.runtime.presenceStore.get(b.acc.id)).toBeNull();
  }, 60_000);

  it('a crossing nobody confirms still ends the seat they came from', async () => {
    const { acc, j } = await at('mire_route', 0, 0);
    await sleep(300);
    j.room.send('fastTravel', { zoneId: 'mirevale' });
    await waitFor(() => ofType(j.msgs, 'handover').length > 0, 5000);
    const dest = await joinSeat(s, acc.access, ofType(j.msgs, 'handover')[0]!.seat as SeatReservation);
    await waitFor(() => dest.room.state.players?.get(acc.id) !== undefined, 5000);
    s.time.advance(6_000);
    await waitFor(() => j.left.code !== null, 5000);
    expect(s.booted.runtime.presenceStore.get(acc.id)?.roomId).toBe(dest.room.roomId);
    await dest.room.leave(true);
  }, 60_000);

  it('stepping into a dream closes a tab left behind in the world; a restart pays the dream as far as it came', async () => {
    const { acc, j } = await at('mirevale', 0, 6);
    await tx(async (t) => {
      await s.repos.progress.awardBadge(t, acc.id, 'bloom', new Date(s.time.clock()));
      await s.repos.creatures.insert(t, { ...newCreature(content, 'titanox', 60), ownerId: acc.id }, { kind: 'party', index: 1 });
      await s.repos.inventory.add(t, acc.id, 'rarecandy', 999);
    });
    const row = (await tx((t) => s.repos.players.byId(t, acc.id)))!;
    const opened = await s.booted.runtime.dreamrift.open({ playerId: acc.id, name: acc.username, body: row.body, dayKey: dreamDayKey(s.time.clock()), test: { echoesPerFloor: 1, echoLevel: 5, descendMs: 0, lingerMs: 60_000, seed: 'fair' } });
    const dream = await joinSeat(s, acc.access, opened!.seat);
    await waitFor(() => j.left.code !== null, 5000);
    expect(s.booted.runtime.presenceStore.get(acc.id)).toMatchObject({ roomId: dream.room.roomId, dream: true });

    const room = matchMaker.getLocalRoomById(dream.room.roomId) as unknown as DreamriftRoom;
    const run = (room as unknown as { run: { phase: string; floor: number; deepest: number; cleared: boolean; acted(playerId: string, now: number): void } }).run;
    run.phase = 'floor';
    for (run.floor = 0; run.floor < 3; run.floor++) run.acted(acc.id, s.time.clock()); // a depth pays who took part in it
    run.acted(acc.id, s.time.clock());
    run.deepest = 3;
    run.cleared = true; // with the clear's candy on a full stack: the pay arrives all the same
    room.onBeforeShutdown();
    await waitFor(() => dream.left.code !== null, 10_000);
    const pay = dreamRewardFor([1, 2, 3, 4], 1);
    const after = (await tx((t) => s.repos.players.byId(t, acc.id)))!;
    expect(after.money).toBe(row.money + pay.money);
    expect(await tx((t) => s.repos.inventory.qty(t, acc.id, 'rarecandy'))).toBe(999);
    expect(await rawQuery(s.db, "select 1 from audit_log where actor_id = $1 and action = 'dreamrift.end'", [acc.id])).toHaveLength(1);
  }, 90_000);

  it('a block ends the trade between the two', async () => {
    const [a, b] = [await at('mirevale', 0, 6), await at('mirevale', 1, 6)];
    a.j.room.send('tradeRequest', { targetId: b.acc.id });
    await waitFor(() => ofType(b.j.msgs, 'tradeUpdate').length > 0, 5000);
    const id = ofType(b.j.msgs, 'tradeUpdate')[0]!.tradeId;
    b.j.room.send('tradeReply', { tradeId: id, accept: true });
    await waitFor(() => ofType(a.j.msgs, 'tradeUpdate').some((m) => m.phase === 'open'), 5000);
    expect((await api(s, 'POST', '/social/block', b.acc.access, { username: a.acc.username })).status).toBeLessThan(300);
    await waitFor(() => ofType(a.j.msgs, 'tradeUpdate').some((m) => m.phase === 'cancelled'), 5000);
    for (const x of [a, b]) await x.j.room.leave(true);
  }, 60_000);

  it('a database connection that breaks while idle ends nothing', () => {
    expect(() => s.db.pool.emit('error', new Error('terminating connection due to administrator command'), {} as never)).not.toThrow();
  });
});

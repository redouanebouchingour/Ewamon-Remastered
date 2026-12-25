/**
 * The Dreamrift in a real server (rooms/DreamriftRoom.ts, rooms/dreamriftLobby.ts, rest/routes/dreamrift.ts):
 * - a crew of two through a shrunk run (test create options: one echo per floor at level 5, a quick descent, an
 *   Infernomorel boss at level 30): open → code → the second player joins → picks → begin → an echo won through
 *   `battleAction` (locked for the crewmate meanwhile) → a cache → relics → the stair → floors 1 and 2 → the Deep's raid,
 *   whose boss takes its Majin form and keeps the raid's hp → cleared → the result (rewards, rank 1), the board, the
 *   leaderboard, the audit row, the achievement flag; the creatures' rows never move;
 * - REST: locked without a badge, noCode, started, `/zone/enter` → 409 inDream, the arena busy, a reload's rejoin,
 *   a friend gathering on GET /dreamrift; the grass: a deterministic encounter (format wild, no catch) whose damage the
 *   run keeps.
 *
 * Positions come from content's floors (`zone(dreamZoneId(day, i))`); the test moves an avatar by writing its
 * PlayerState on the server (a teleport, as the room itself does on a descent) and steps with legal `input`s.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { DREAM_BOSS_POINT, dreamZoneId, isWalkable, getHeightfield, zone as zoneById, zonePlan } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { calcMaxHp } from '@ewa/core';
import type { Action, BattleState, CreatureInstance } from '@ewa/core';
import { DreamStateMsg } from '@ewa/protocol';
import type { SeatReservation, ServerMessage } from '@ewa/protocol';
import type { DreamriftRoom } from '../src/rooms/DreamriftRoom';
import { CREW_IDLE_MS, SENT_HOME_TEXT } from '../src/rooms/crew';
import type { DreamRun } from '../src/rooms/dreamriftRun';
import { DREAM_CLEAR_EXP, DREAM_LUCID_FLAG, dreamDayKey, dreamRewardFor } from '../src/game/dreamrift';
import { newCreature } from '../src/game/creatures';
import { inTallGrass } from '../src/rooms/encounters';
import { api, content, enter, joinSeat, ofType, rawQuery, register, sleep, startServer, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

type DreamStateOf = Extract<ServerMessage, { type: 'dreamState' }>;
const dreams = (j: Joined): DreamStateOf[] => ofType(j.msgs, 'dreamState');
const lastDream = (j: Joined): DreamStateOf | undefined => dreams(j).at(-1);

const TEST = { echoesPerFloor: 1, echoLevel: 5, descendMs: 0, bossSpecies: 'infernomorel', bossLevel: 30, bossHpMultiplier: 6, lingerMs: 5_000, seed: 'dream-test' } as const;

/** A badge and two strong creatures ahead of the starter (party slots 1 and 2). */
async function equip(acc: Account): Promise<CreatureInstance[]> {
  return s.repos.db.transaction(async (tx) => {
    await s.repos.progress.awardBadge(tx, acc.id, 'bloom', new Date(s.time.clock()));
    const out: CreatureInstance[] = [];
    for (const [i, sp] of [[1, 'titanox'], [2, 'necrion']] as const) out.push(await s.repos.creatures.insert(tx, { ...newCreature(content, sp, 60), ownerId: acc.id }, { kind: 'party', index: i }));
    return out;
  });
}

function serverRoom(j: Joined): DreamriftRoom {
  return matchMaker.getLocalRoomById(j.room.roomId) as unknown as DreamriftRoom;
}

/** The rate limits run on the injected clock: step it past the window before each room message. */
async function send(j: Joined, type: string, payload: unknown): Promise<void> {
  s.time.advance(300);
  j.room.send(type, payload);
  await sleep(30);
}

/** Puts the avatar at (x, z) on the server (the client is corrected, as after a descent). */
async function teleport(j: Joined, id: string, x: number, z: number): Promise<void> {
  const ps = serverRoom(j).state.players.get(id)!;
  ps.x = x;
  ps.z = z;
  await waitFor(() => Math.hypot((j.room.state.players.get(id)?.x ?? 1e9) - x, (j.room.state.players.get(id)?.z ?? 1e9) - z) < 0.01, 3000);
}

/**
 * The strongest move the active creature may pick, or a switch to the first standing bench creature. A held relic can
 * be a Choice item: once its locked move runs out of pp nothing else may be picked (there is no Struggle), so it
 * switches, as core's npc does.
 */
function chooseAction(st: BattleState): Action {
  const side = st.sides[0];
  const toBench = (): Action => ({ kind: 'switch', to: side.party.findIndex((b, i) => i !== side.active && b.creature.hp > 0) });
  if (side.mustSwitch) return toBench();
  const active = side.party[side.active]!;
  const locked = active.volatile.choiceLockedMove;
  const moves = active.creature.moves.filter((m) => m.pp > 0 && (locked === null || m.id === locked));
  if (moves.length === 0) return toBench();
  moves.sort((a, b) => (content.move(b.id).power ?? 0) - (content.move(a.id).power ?? 0));
  return { kind: 'move', move: moves[0]!.id };
}

/** Plays a battle to its end through `battleResync` + `battleAction`. */
async function fight(j: Joined, battleId: string): Promise<Extract<ServerMessage, { type: 'battleEnd' }>> {
  for (let guard = 0; guard < 40; guard++) {
    const end = ofType(j.msgs, 'battleEnd').find((m) => m.battleId === battleId);
    if (end !== undefined) return end;
    const before = ofType(j.msgs, 'battleResync').length;
    await send(j, 'battleResync', { battleId });
    await waitFor(() => ofType(j.msgs, 'battleResync').length > before || ofType(j.msgs, 'battleEnd').some((m) => m.battleId === battleId), 5000);
    const end2 = ofType(j.msgs, 'battleEnd').find((m) => m.battleId === battleId);
    if (end2 !== undefined) return end2;
    const st = ofType(j.msgs, 'battleResync').at(-1)!.state;
    const events = ofType(j.msgs, 'battleEvents').filter((m) => m.battleId === battleId).length;
    await send(j, 'battleAction', { battleId, turn: st.turn + 1, action: chooseAction(st) });
    await waitFor(() => ofType(j.msgs, 'battleEvents').filter((m) => m.battleId === battleId).length > events || ofType(j.msgs, 'battleEnd').some((m) => m.battleId === battleId), 5000);
  }
  throw new Error('battle did not end');
}

/** Opens a crew through the lobby with the test's create options (REST /dreamrift/open cannot carry them). */
async function openCrew(acc: Account, test: Record<string, unknown> = TEST): Promise<{ seat: SeatReservation; code: string }> {
  const row = await s.repos.db.transaction((tx) => s.repos.players.byId(tx, acc.id));
  const r = await s.booted.runtime.dreamrift.open({ playerId: acc.id, name: acc.username, body: row!.body, dayKey: dreamDayKey(s.time.clock()), test });
  if (r === null) throw new Error('open failed');
  return { seat: r.seat, code: r.code };
}

/** Leaves the world room (as the client does) and takes the dream seat. */
async function intoDream(acc: Account, world: Joined | null, seat: SeatReservation): Promise<Joined> {
  if (world !== null) await world.room.leave(true);
  const j = await joinSeat(s, acc.access, seat);
  await waitFor(() => j.room.state.players?.get(acc.id) !== undefined && dreams(j).length > 0, 5000);
  return j;
}

async function pickAll(j: Joined, acc: Account, ids: readonly string[]): Promise<void> {
  await send(j, 'dream', { action: 'pick', picks: ids });
  await waitFor(() => lastDream(j)?.crew.find((m) => m.playerId === acc.id)?.picks.length === ids.length, 5000);
  await send(j, 'dream', { action: 'ready', ready: true });
  await waitFor(() => lastDream(j)?.crew.find((m) => m.playerId === acc.id)?.ready === true, 5000);
}

describe('the Dreamrift (live)', () => {
  it('a crew of two clears a shrunk dream: echoes, a cache, relics, the stair, the Deep in Majin form, rewards and the board', async () => {
    const a = await register(s);
    const b = await register(s);
    const [ta, na] = await equip(a);
    const [tb] = await equip(b);
    const rowsBefore = JSON.stringify(await rawQuery(s.db, 'select * from creature_instances where owner_id in ($1, $2) order by id', [a.id, b.id]));
    const moneyBefore = Number((await rawQuery(s.db, 'select money from players where id = $1', [a.id]))[0]!['money']);
    const wa = await enter(s, a, 'mirevale');
    const wb = await enter(s, b, 'mirevale');
    const day = dreamDayKey(s.time.clock());

    // open → the code → b joins with it
    const opened = await openCrew(a);
    const ja = await intoDream(a, wa, opened.seat);
    expect(lastDream(ja)).toMatchObject({ phase: 'gathering', code: opened.code, floor: 0, zoneId: dreamZoneId(day, 0), startedAt: null });
    expect(ja.room.state.harvestState).toBe('thinning');
    const joined = await api(s, 'POST', '/dreamrift/join', b.access, { code: opened.code });
    expect(joined.status).toBe(200);
    expect(joined.body.code).toBe(opened.code);
    const jb = await intoDream(b, wb, joined.body.seat as SeatReservation);
    await waitFor(() => lastDream(ja)?.crew.length === 2, 5000);
    expect(lastDream(ja)!.crew.map((m) => [m.name, m.leader])).toEqual([
      [a.username, true],
      [b.username, false],
    ]);
    // every member sees every member (the state patch may trail the message)
    await waitFor(() => ja.room.state.players.get(b.id) !== undefined && jb.room.state.players.get(a.id) !== undefined, 5000);
    // presence: in a live dream → /zone/enter refuses, the arena calls the player busy
    expect(await api(s, 'POST', '/zone/enter', a.access, { zoneId: 'mirevale' })).toMatchObject({ status: 409, body: { code: 'inDream', roomId: ja.room.roomId } });
    expect((await api(s, 'POST', '/arena/queue', a.access, { mode: 'standard' })).body).toMatchObject({ state: 'idle', reason: 'busy' });
    expect((await api(s, 'GET', '/dreamrift', a.access)).body).toMatchObject({ dayKey: day, unlocked: true, live: { roomId: ja.room.roomId, code: opened.code } });

    // picks, ready; b cannot begin; a begins
    await pickAll(ja, a, [ta!.id, na!.id]);
    await send(jb, 'dream', { action: 'begin' });
    await waitFor(() => ofType(jb.msgs, 'error').some((e) => e.detail === 'notLeader'), 5000);
    await send(ja, 'dream', { action: 'begin' });
    await waitFor(() => ofType(ja.msgs, 'error').some((e) => e.detail === 'notReady'), 5000);
    await pickAll(jb, b, [tb!.id]);
    await send(ja, 'dream', { action: 'begin' });
    await waitFor(() => lastDream(jb)?.phase === 'floor', 5000);
    const begun = lastDream(ja)!;
    expect(begun.startedAt).not.toBeNull();
    expect(begun.crew[0]!.picks.map((c) => [c.level, c.hp === c.maxHp])).toEqual([
      [50, true],
      [50, true],
    ]);
    expect(begun.echoes).toHaveLength(1);
    expect(begun.caches).toHaveLength(2);

    for (let floor = 0; floor < 3; floor++) {
      const zid = dreamZoneId(day, floor);
      const zone = zoneById(zid as ZoneId);
      await waitFor(() => lastDream(ja)?.floor === floor && lastDream(ja)?.phase === 'floor', 8000);
      const echoId = lastDream(ja)!.echoes[0]!.id;
      const echo = zone.trainers.find((t) => t.id === echoId)!;
      // a fights the echo; b may not while it is locked
      await teleport(ja, a.id, echo.x + 1, echo.z);
      await teleport(jb, b.id, echo.x - 1, echo.z);
      const starts = ofType(ja.msgs, 'battleStart').length;
      await send(ja, 'interact', { kind: 'npc', targetId: echoId });
      await waitFor(() => ofType(ja.msgs, 'battleStart').length > starts, 5000);
      const start = ofType(ja.msgs, 'battleStart').at(-1)!;
      expect(start.format).toBe('trainer');
      expect(start.state.sides[0].party.every((p) => p.creature.id.startsWith('dream:'))).toBe(true);
      expect(start.state.sides[1].party.every((p) => p.creature.level === 5)).toBe(true);
      if (floor === 0) {
        await send(jb, 'interact', { kind: 'npc', targetId: echoId });
        await waitFor(() => ofType(jb.msgs, 'error').some((e) => e.detail === 'echoBusy'), 5000);
        // no bag items in a dream
        await send(ja, 'battleAction', { battleId: start.battleId, turn: start.state.turn + 1, action: { kind: 'item', item: 'potion', target: 0 } });
        await waitFor(() => ofType(ja.msgs, 'error').some((e) => e.detail === 'noItem'), 5000);
      }
      const end = await fight(ja, start.battleId);
      expect(end.outcome.winner).toBe(0);
      expect(end.rewards).toEqual({ money: 0, items: {}, trainerExp: 0, ratingDelta: null, badge: null });
      await waitFor(() => lastDream(ja)?.stairOpen === true, 5000);
      const open = lastDream(jb)!;
      expect(open.echoes[0]).toMatchObject({ state: 'beaten', by: a.username });
      expect(open.relicOffer).toHaveLength(3);
      if (floor === 0) {
        // a cache, taken by b, for the whole crew
        const cacheId = open.caches[0]!.id;
        const cache = zone.items.find((i) => i.id === cacheId)!;
        await teleport(jb, b.id, cache.x, cache.z);
        await send(jb, 'interact', { kind: 'item', targetId: cacheId });
        await waitFor(() => lastDream(ja)?.caches[0]?.takenBy === b.username, 5000);
        // relics: a held one on a's first copy, a run one for b
        const offer = open.relicOffer;
        const isRun = (r: string): boolean => ['dream_spring', 'dream_hush_lantern', 'dream_second_wind', 'dream_deep_breath', 'dream_kinship'].includes(r);
        const heldRelic = offer.find((r) => !isRun(r));
        // b takes another one: a run relic when the day offers one, else a second held relic on b's own first copy
        // (an offer of two held relics made this test fail on such days)
        const other = offer.find((r) => r !== heldRelic)!;
        if (heldRelic !== undefined) {
          await send(ja, 'dream', { action: 'relic', relicId: heldRelic, holderId: open.crew[0]!.picks[0]!.id });
          await waitFor(() => lastDream(ja)?.crew[0]?.picks[0]?.relic === heldRelic, 5000);
        }
        if (isRun(other)) {
          await send(jb, 'dream', { action: 'relic', relicId: other, holderId: null });
          await waitFor(() => lastDream(ja)?.crew[1]?.relics.includes(other) === true, 5000);
        } else {
          await send(jb, 'dream', { action: 'relic', relicId: other, holderId: open.crew[1]!.picks[0]!.id });
          await waitFor(() => lastDream(ja)?.crew[1]?.picks[0]?.relic === other, 5000);
        }
      }
      // the stair: too far, then at it
      const stair = zone.warps.find((w) => w.id === `${zid}.stair`)!;
      await send(jb, 'dream', { action: 'descend' });
      await waitFor(() => ofType(jb.msgs, 'error').some((e) => e.detail === 'tooFar'), 5000);
      await teleport(ja, a.id, stair.x, stair.z);
      if (floor === 0) await send(ja, 'interact', { kind: 'warp', targetId: stair.id });
      else await send(ja, 'dream', { action: 'descend' });
      await waitFor(() => lastDream(ja)?.floor === floor + 1, 8000);
      // everyone stands at the new floor's spawn (the client snaps on the > 4 m correction)
      const next = zoneById(dreamZoneId(day, floor + 1) as ZoneId);
      for (const [j, id] of [[ja, a.id], [jb, b.id]] as const) {
        await waitFor(() => Math.hypot(j.room.state.players.get(id)!.x - next.spawn.x, j.room.state.players.get(id)!.z - next.spawn.z) <= 3, 5000);
      }
    }

    // the Deep: a raid on the day's boss (here a level-30 Infernomorel), no catch, the copies as parties
    await waitFor(() => lastDream(ja)?.phase === 'deep' && ja.room.state.raid !== null && ja.room.state.raid!.id !== '', 8000);
    const raidId = ja.room.state.raid!.id;
    expect(ja.room.state.raid!.bossSpecies).toBe('infernomorel');
    for (const [j, id] of [[ja, a.id], [jb, b.id]] as const) {
      await teleport(j, id, DREAM_BOSS_POINT.x, DREAM_BOSS_POINT.z - 4);
      await send(j, 'raidJoin', { raidId });
      await waitFor(() => ja.room.state.raid!.damageBoard.has(id), 5000);
    }
    for (const j of [ja, jb]) await send(j, 'raidReady', { raidId });
    await waitFor(() => ofType(ja.msgs, 'battleResync').some((m) => m.battleId === raidId) && ofType(jb.msgs, 'battleResync').some((m) => m.battleId === raidId), 8000);
    let round = 1;
    let minPct = 1;
    for (let guard = 0; guard < 30 && lastDream(ja)?.phase !== 'ended'; guard++) {
      for (const j of [ja, jb]) {
        const before = ofType(j.msgs, 'battleResync').length;
        await send(j, 'battleResync', { battleId: raidId });
        await waitFor(() => ofType(j.msgs, 'battleResync').length > before || lastDream(ja)?.phase === 'ended', 5000);
        if (lastDream(ja)?.phase === 'ended') break;
        const st = ofType(j.msgs, 'battleResync').at(-1)!.state;
        if (st.ended !== null || st.sides[0].party.every((p) => p.creature.hp <= 0)) continue;
        await send(j, 'raidAction', { raidId, round, action: chooseAction(st) });
      }
      await waitFor(() => ofType(ja.msgs, 'raidEvents').some((m) => m.round >= round) || lastDream(ja)?.phase === 'ended', 8000);
      const pct = ja.room.state.raid?.hpPct ?? 0;
      // the boss's hp only goes down: the Majin form never hands it a fresh bar
      expect(pct).toBeLessThanOrEqual(minPct + 1e-6);
      minPct = Math.min(minPct, pct);
      round += 1;
    }
    await waitFor(() => lastDream(ja)?.result != null && lastDream(jb)?.result != null, 10_000);
    // every round's events reached both members before their final dreamState: the boss took its Majin form before it fell
    const raidEvents = [...ofType(ja.msgs, 'raidEvents'), ...ofType(jb.msgs, 'raidEvents')].flatMap((m) => m.events);
    expect(raidEvents.some((e) => e.t === 'formChange' && e.who.side === 1 && e.form === 'majin')).toBe(true);
    const resA = lastDream(ja)!;
    expect(resA.phase).toBe('ended');
    expect(resA.result).toMatchObject({ reason: 'cleared', depth: 4, cleared: true, rank: 1 });
    // a clear pays by the badges the trainer has (game/dreamrift.ts dreamPayShare)
    const pay = dreamRewardFor([1, 2, 3, 4], Number((await rawQuery(s.db, 'select count(*)::int as n from badges where player_id = $1', [a.id]))[0]!['n'])).money;
    expect(resA.result!.rewards).toEqual({ money: pay, items: { rarecandy: 1 }, trainerExp: DREAM_CLEAR_EXP, ratingDelta: null, badge: null });
    expect(lastDream(jb)!.result).toMatchObject({ depth: 4, rank: 1 });
    // every snapshot the crew got is a valid protocol `dreamState`
    for (const m of [...dreams(ja), ...dreams(jb)]) expect(DreamStateMsg.safeParse(m).error).toBeUndefined();
    // the raid's battleEnd closes the summary card, empty
    expect(ofType(ja.msgs, 'battleEnd').find((m) => m.battleId === raidId)?.rewards.money).toBe(0);

    // the save: money and items once, the run on the board, the audit, the achievement flag; no creature row moved
    const moneyAfter = Number((await rawQuery(s.db, 'select money from players where id = $1', [a.id]))[0]!['money']);
    expect(moneyAfter - moneyBefore).toBe(pay);
    expect(JSON.stringify(await rawQuery(s.db, 'select * from creature_instances where owner_id in ($1, $2) order by id', [a.id, b.id]))).toBe(rowsBefore);
    const runRow = (await rawQuery(s.db, 'select * from dreamrift_runs where id = $1', [resA.runId]))[0]!;
    expect(runRow).toMatchObject({ day_key: day, leader_id: a.id, crew_size: 2, depth: 4, cleared: true, reason: 'cleared' });
    expect(await rawQuery(s.db, "select action from audit_log where actor_id = $1 and action = 'dreamrift.end'", [a.id])).toHaveLength(1);
    expect((await rawQuery(s.db, 'select flag from story_flags where player_id = $1', [a.id])).map((r) => r['flag'])).toContain(DREAM_LUCID_FLAG);
    expect(await rawQuery(s.db, "select * from battle_history where player_id = $1", [a.id])).toHaveLength(0);
    const board = await api(s, 'GET', '/dreamrift/board', a.access);
    expect(board.body.rows[0]).toMatchObject({ rank: 1, runId: resA.runId, depth: 4, cleared: true, crew: [a.username, b.username] });
    expect(board.body.mine).toMatchObject({ runId: resA.runId });
    const lb = await api(s, 'GET', '/leaderboard?mode=dreamrift', a.access);
    expect(lb.body.rows.slice(0, 2).map((r: { username: string; dreamDepth: number }) => [r.dreamDepth, r.username].join()).sort()).toEqual([`4,${a.username}`, `4,${b.username}`].sort());
    const info = (await api(s, 'GET', '/dreamrift', a.access)).body;
    expect(info).toMatchObject({ best: { depth: 4, cleared: true, rank: 1 }, runsToday: 1, clearsToday: 1, live: null });
    expect(info.board[0].runId).toBe(resA.runId);
    // the run is over: the world takes the player back
    expect((await api(s, 'POST', '/zone/enter', a.access, { zoneId: 'mirevale' })).status).toBe(200);
    expect((await api(s, 'POST', '/dreamrift/rejoin', a.access)).body).toMatchObject({ code: 'notAllowed', detail: 'noRun' });
    await ja.room.leave(true);
    await jb.room.leave(true);
  }, 240_000);

  it('REST refusals, a friend gathering, a reload rejoin, and the grass (a deterministic wild encounter, no catch)', async () => {
    const none = await register(s);
    expect((await api(s, 'POST', '/dreamrift/open', none.access)).body).toMatchObject({ code: 'notAllowed', detail: 'locked' });
    expect((await api(s, 'GET', '/dreamrift', none.access)).body).toMatchObject({ unlocked: false, lockedReason: 'Earn your first badge.' });
    const c = await register(s);
    const d = await register(s);
    const e = await register(s);
    const [tc] = await equip(c);
    const [td] = await equip(d);
    await equip(e);
    expect((await api(s, 'POST', '/dreamrift/join', c.access, { code: 'QQQQQ' })).body).toMatchObject({ code: 'notAllowed', detail: 'noCode' });
    await s.repos.db.transaction(async (tx) => {
      await s.repos.social.requestFriend(tx, c.id, e.id, new Date());
      await s.repos.social.acceptFriend(tx, e.id, c.id);
    });

    // REST open: a real seat and a code
    const wc = await enter(s, c, 'mirevale');
    const opened = await api(s, 'POST', '/dreamrift/open', c.access);
    expect(opened.status).toBe(200);
    await wc.room.leave(true);
    const restRoom = await joinSeat(s, c.access, opened.body.seat as SeatReservation);
    await waitFor(() => dreams(restRoom).length > 0, 5000);
    expect(lastDream(restRoom)!.code).toBe(opened.body.code);
    // a friend sees the crew gathering
    expect((await api(s, 'GET', '/dreamrift', e.access)).body.friends).toEqual([{ name: c.username, code: opened.body.code, crew: 1 }]);
    // one live dream at a time
    expect((await api(s, 'POST', '/dreamrift/open', c.access)).body).toMatchObject({ code: 'notAllowed', detail: 'busy' });
    await restRoom.room.leave(true);
    await sleep(200);

    // a crew of the test options, with grass that always stirs
    const o = await openCrew(c, { ...TEST, encounterRate: 1 });
    const jc = await intoDream(c, null, o.seat);
    const jd = await intoDream(d, null, (await api(s, 'POST', '/dreamrift/join', d.access, { code: o.code })).body.seat as SeatReservation);
    await pickAll(jc, c, [tc!.id]);
    await pickAll(jd, d, [td!.id]);
    await send(jc, 'dream', { action: 'begin' });
    await waitFor(() => lastDream(jd)?.phase === 'floor', 5000);
    expect((await api(s, 'POST', '/dreamrift/join', e.access, { code: o.code })).body).toMatchObject({ code: 'notAllowed', detail: 'started' });

    // a reload: the socket drops, the seat is kept, the rejoin takes it over where the avatar stood
    const before = jd.room.state.players.get(d.id)!;
    const at = { x: before.x, z: before.z };
    await jd.room.leave(false);
    await sleep(200);
    await waitFor(() => lastDream(jc)?.crew.find((m) => m.playerId === d.id)?.present === false, 5000);
    expect((await api(s, 'POST', '/zone/enter', d.access, { zoneId: 'mirevale' })).body).toMatchObject({ code: 'inDream' });
    const rj = await api(s, 'POST', '/dreamrift/rejoin', d.access);
    expect(rj.status).toBe(200);
    expect(rj.body.code).toBe(o.code);
    const back = await intoDream(d, null, rj.body.seat as SeatReservation);
    expect(lastDream(back)).toMatchObject({ phase: 'floor', code: o.code });
    expect(back.room.state.players.get(d.id)).toMatchObject(at);
    await waitFor(() => lastDream(jc)?.crew.find((m) => m.playerId === d.id)?.present === true, 5000);

    // the grass: a step in a tall-grass patch, past the grace, rolls a wild battle (flee allowed, no catch)
    const day = dreamDayKey(s.time.clock());
    const zid = dreamZoneId(day, 0) as ZoneId;
    const h = getHeightfield(zid);
    const grass = zonePlan(zid).grassPatches;
    let spot: { x: number; z: number; nx: number; nz: number } | null = null;
    for (const g of grass) {
      for (let k = 0; k < 8 && spot === null; k++) {
        const nx = g.x + Math.cos((k * Math.PI) / 4) * 0.5;
        const nz = g.z + Math.sin((k * Math.PI) / 4) * 0.5;
        if (isWalkable(h, g.x, g.z) && isWalkable(h, nx, nz) && inTallGrass(grass, nx, nz)) spot = { x: g.x, z: g.z, nx, nz };
      }
      if (spot !== null) break;
    }
    expect(spot).not.toBeNull();
    await teleport(jc, c.id, spot!.x, spot!.z);
    const room = serverRoom(jc);
    const ud = [...room.clients].find((cl) => cl.userData?.playerId === c.id)!.userData!;
    ud.encounterGraceM = 0;
    await sleep(120);
    jc.room.send('input', { seq: ud.lastSeq + 1, x: spot!.nx, z: spot!.nz, angle: 0, running: true, dtMs: 100 });
    await waitFor(() => ofType(jc.msgs, 'battleStart').length > 0, 5000);
    const wild = ofType(jc.msgs, 'battleStart')[0]!;
    expect(wild.format).toBe('wild');
    expect(wild.state.sides[0]).toMatchObject({ canFlee: true, canCatch: false });
    expect(wild.state.sides[1].kind).toBe('wild');
    await send(jc, 'battleAction', { battleId: wild.battleId, turn: 1, action: { kind: 'catch', orb: 'spark_orb' } });
    await waitFor(() => ofType(jc.msgs, 'error').length > 0, 5000);
    await fight(jc, wild.battleId);
    await waitFor(() => lastDream(jc)?.crew[0]?.inBattle === false, 5000);
    const copy = lastDream(jc)!.crew[0]!.picks[0]!;
    // the hp the battle left the copy with stays with it (nothing healed it)
    const maxHp = calcMaxHp(content.species(copy.speciesId).baseHp, 50);
    expect(copy.maxHp).toBe(maxHp);
    let finalHp = maxHp;
    for (const m of ofType(jc.msgs, 'battleEvents').filter((x) => x.battleId === wild.battleId)) {
      for (const ev of m.events) if ((ev.t === 'damage' || ev.t === 'heal') && ev.target.side === 0 && ev.target.slot === 0) finalHp = ev.hpAfter;
    }
    expect(copy.hp).toBe(finalHp);

    // everyone leaves: the run is abandoned and written (the first try of the end transaction fails: it is tried
    // again), nothing paid at depth 0, both on the crew as members who left
    const record = s.repos.dreamrift.record;
    let calls = 0;
    (s.repos.dreamrift as { record: typeof record }).record = async (...a) => {
      calls += 1;
      if (calls === 1) throw new Error('a lost connection');
      return record(...a);
    };
    try {
      await jc.room.leave(true);
      await back.room.leave(true);
      await waitFor(() => calls >= 2, 5000);
      await sleep(300);
    } finally {
      (s.repos.dreamrift as { record: typeof record }).record = record;
    }
    const rows = await rawQuery(s.db, 'select id, depth, reason from dreamrift_runs where leader_id = $1', [c.id]);
    expect(rows.map((r) => ({ depth: r['depth'], reason: r['reason'] }))).toEqual([{ depth: 0, reason: 'abandoned' }]);
    expect((await rawQuery(s.db, 'select "left" from dreamrift_members where run_id = $1', [rows[0]!['id']])).map((r) => r['left'])).toEqual([true, true]);
    expect(await rawQuery(s.db, 'select * from dreamrift_rewards where player_id = $1', [c.id])).toHaveLength(0);
  }, 120_000);

  it('seats name the floor; crew chat is moderated; a dream that fades mid-battle closes the battle with a draw', async () => {
    const f = await register(s);
    const g = await register(s);
    const h = await register(s);
    const [tf] = await equip(f);
    const [tg] = await equip(g);
    await equip(h);
    const day = dreamDayKey(s.time.clock());
    // h blocked g before the run: crew chat between them is hidden, both ways
    await s.repos.db.transaction((tx) => s.repos.social.block(tx, h.id, g.id, new Date()));
    const o = await openCrew(f, { ...TEST, maxRunMs: 60_000 });
    const jf = await intoDream(f, null, o.seat);
    const joinG = await api(s, 'POST', '/dreamrift/join', g.access, { code: o.code });
    expect(joinG.body.zoneId).toBe(dreamZoneId(day, 0));
    const jg = await intoDream(g, null, joinG.body.seat as SeatReservation);
    const jh = await intoDream(h, null, (await api(s, 'POST', '/dreamrift/join', h.access, { code: o.code })).body.seat as SeatReservation);
    await waitFor(() => lastDream(jf)?.crew.length === 3, 5000);
    await send(jg, 'chat', { text: '  hello   crew  ' });
    await waitFor(() => ofType(jf.msgs, 'chat').length > 0, 5000);
    expect(ofType(jf.msgs, 'chat')[0]).toMatchObject({ id: g.id, text: 'hello crew' });
    await sleep(200);
    expect(ofType(jh.msgs, 'chat')).toHaveLength(0);
    await jh.room.leave(true);
    await sleep(200);
    await pickAll(jf, f, [tf!.id]);
    await pickAll(jg, g, [tg!.id]);
    await send(jf, 'dream', { action: 'begin' });
    await waitFor(() => lastDream(jg)?.phase === 'floor', 5000);
    // a reload's rejoin names the floor too
    expect((await api(s, 'POST', '/dreamrift/rejoin', g.access)).body).toMatchObject({ code: o.code, zoneId: dreamZoneId(day, 0) });
    // f faces the echo; the dream fades before the battle ends
    const zone = zoneById(dreamZoneId(day, 0) as ZoneId);
    const echoId = lastDream(jf)!.echoes[0]!.id;
    const echo = zone.trainers.find((t) => t.id === echoId)!;
    await teleport(jf, f.id, echo.x + 1, echo.z);
    await send(jf, 'interact', { kind: 'npc', targetId: echoId });
    await waitFor(() => ofType(jf.msgs, 'battleStart').length > 0, 5000);
    const battleId = ofType(jf.msgs, 'battleStart')[0]!.battleId;
    s.time.advance(61_000);
    await waitFor(() => ofType(jf.msgs, 'battleEnd').some((m) => m.battleId === battleId), 5000);
    expect(ofType(jf.msgs, 'battleEnd').find((m) => m.battleId === battleId)!.outcome).toEqual({ winner: 'draw' });
    await waitFor(() => lastDream(jf)?.result != null, 5000);
    expect(lastDream(jf)!.result).toMatchObject({ reason: 'faded', depth: 0 });
    // the battle's end came before the final snapshot
    const order = jf.msgs.map((m) => (m.type === 'battleEnd' ? 'end' : m.type === 'dreamState' && m.result !== null ? 'result' : null)).filter((x) => x !== null);
    expect(order.indexOf('end')).toBeLessThan(order.indexOf('result'));
    await jf.room.leave(true);
    await jg.room.leave(true);
  }, 120_000);

  it('goes on without who stands still: paid for what they did; whom the leader sent home before the start stays out', async () => {
    const [a, b, c, d] = [await register(s), await register(s), await register(s), await register(s)];
    const first = new Map<string, string>();
    for (const p of [a, b, c, d]) first.set(p.id, (await equip(p))[0]!.id);
    const o = await openCrew(a);
    const ja = await intoDream(a, null, o.seat);
    const join = async (p: Account): Promise<Joined> => intoDream(p, null, (await api(s, 'POST', '/dreamrift/join', p.access, { code: o.code })).body.seat as SeatReservation);
    const [jb, jc, jd] = [await join(b), await join(c), await join(d)];
    await send(jd, 'dream', { action: 'sendHome', playerId: b.id });
    await waitFor(() => ofType(jd.msgs, 'error').some((e) => e.detail === 'notLeader'), 5000);
    await send(ja, 'dream', { action: 'sendHome', playerId: d.id });
    await waitFor(() => lastDream(ja)?.crew.length === 3 && ofType(jd.msgs, 'toast').some((t) => t.text === SENT_HOME_TEXT.gathering), 5000);
    await expect(join(d)).rejects.toThrow();

    for (const [j, p] of [[ja, a], [jb, b], [jc, c]] as const) await pickAll(j, p, [first.get(p.id)!]);
    await send(ja, 'dream', { action: 'begin' });
    await waitFor(() => lastDream(jc)?.phase === 'floor', 5000);
    // b does something on the first floor, c nothing at all; then neither moves
    await send(jb, 'dream', { action: 'descend' });
    const room = serverRoom(ja) as unknown as { readonly run: DreamRun };
    room.run.beatAllEchoes();
    const zid = dreamZoneId(dreamDayKey(s.time.clock()), 0);
    const stair = zoneById(zid as ZoneId).warps.find((w) => w.id === `${zid}.stair`)!;
    await teleport(ja, a.id, stair.x, stair.z);
    await send(ja, 'dream', { action: 'descend' });
    await waitFor(() => lastDream(ja)?.floor === 1, 8000);
    s.time.advance(CREW_IDLE_MS);
    await waitFor(() => lastDream(ja)?.crew.filter((m) => m.idle === true).length === 3, 5000);
    for (const p of [b, c]) await send(ja, 'dream', { action: 'sendHome', playerId: p.id });
    await waitFor(() => [jb, jc].every((j) => ofType(j.msgs, 'toast').some((t) => t.text === SENT_HOME_TEXT.run)), 5000);
    await waitFor(() => lastDream(ja)?.crew.filter((m) => m.present).length === 1, 5000);
    expect((await api(s, 'GET', '/dreamrift', b.access)).body.live).toBeNull();
    await ja.room.leave(true);
    const paid = (p: Account): Promise<Record<string, unknown>[]> => rawQuery(s.db, 'select depth from dreamrift_rewards where player_id = $1', [p.id]);
    for (let i = 0; i < 50 && (await paid(b)).length === 0; i++) await sleep(100);
    expect([await paid(b), await paid(c)]).toEqual([[{ depth: 1 }], []]);
  }, 120_000);
});

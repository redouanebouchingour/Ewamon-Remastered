/**
 * The Giant Den in a real server (rooms/DenRoom.ts, rooms/denLobby.ts, rest/routes/den.ts):
 * - a crew of two through a shrunk den (test create options: every giant a level-5 Bramblecub, the week's legend at
 *   level 5, hp x1): open, the code, the second player joins over REST, picks, begin, four forks/chambers, each giant
 *   fought as a seat-scaled raid with the members' level-55 copies, caught with the den's own orb (never from the bag),
 *   a swap after the first catch, the legend after the third chamber, cleared; the result and the rewards once, the
 *   real creatures in the save, the week's legend claimed, the run row and the audit;
 * - REST: locked under four badges, noCode, started, `/zone/enter` -> 409 inDen while the run lives, 200 after.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { DREAM_BOSS_POINT, denPlan, denWeek } from '@ewa/content';
import type { Action, BattleState, CreatureInstance } from '@ewa/core';
import { DenStateMsg } from '@ewa/protocol';
import type { SeatReservation, ServerMessage } from '@ewa/protocol';
import type { DenRoom } from '../src/rooms/DenRoom';
import { newCreature } from '../src/game/creatures';
import { dreamRewardFor } from '../src/game/dreamrift';
import { api, content, enter, joinSeat, ofType, rawQuery, register, sleep, startServer, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

type DenStateOf = Extract<ServerMessage, { type: 'denState' }>;
const dens = (j: Joined): DenStateOf[] => ofType(j.msgs, 'denState');
const lastDen = (j: Joined): DenStateOf | undefined => dens(j).at(-1);

const TEST = { giantSpecies: 'bramblecub', giantLevel: 5, hpMultiplier: 1, lingerMs: 5_000 } as const;
const BADGES = ['bloom', 'ember', 'current', 'circuit'] as const;

async function equip(acc: Account): Promise<CreatureInstance[]> {
  return s.repos.db.transaction(async (tx) => {
    for (const b of BADGES) await s.repos.progress.awardBadge(tx, acc.id, b, new Date(s.time.clock()));
    const out: CreatureInstance[] = [];
    for (const [i, sp] of [[1, 'titanox'], [2, 'necrion']] as const) out.push(await s.repos.creatures.insert(tx, { ...newCreature(content, sp, 60), ownerId: acc.id }, { kind: 'party', index: i }));
    return out;
  });
}

function serverRoom(j: Joined): DenRoom {
  return matchMaker.getLocalRoomById(j.room.roomId) as unknown as DenRoom;
}

async function send(j: Joined, type: string, payload: unknown): Promise<void> {
  s.time.advance(300);
  j.room.send(type, payload);
  await sleep(30);
}

async function teleport(j: Joined, id: string, x: number, z: number): Promise<void> {
  const ps = serverRoom(j).state.players.get(id)!;
  ps.x = x;
  ps.z = z;
  await waitFor(() => Math.hypot((j.room.state.players.get(id)?.x ?? 1e9) - x, (j.room.state.players.get(id)?.z ?? 1e9) - z) < 0.01, 3000);
}

function chooseAction(st: BattleState): Action {
  const side = st.sides[0];
  if (side.mustSwitch) return { kind: 'switch', to: side.party.findIndex((b, i) => i !== side.active && b.creature.hp > 0) };
  const moves = side.party[side.active]!.creature.moves.filter((m) => m.pp > 0);
  moves.sort((a, b) => (content.move(b.id).power ?? 0) - (content.move(a.id).power ?? 0));
  return { kind: 'move', move: moves[0]!.id };
}

async function openCrew(acc: Account): Promise<{ seat: SeatReservation; code: string; zoneId: string }> {
  const row = await s.repos.db.transaction((tx) => s.repos.players.byId(tx, acc.id));
  const r = await s.booted.runtime.den.open({ playerId: acc.id, name: acc.username, body: row!.body, now: s.time.clock(), test: { ...TEST } });
  if (r === null) throw new Error('open failed');
  return { seat: r.seat, code: r.code, zoneId: r.zoneId };
}

async function intoDen(acc: Account, world: Joined | null, seat: SeatReservation): Promise<Joined> {
  if (world !== null) await world.room.leave(true);
  const j = await joinSeat(s, acc.access, seat);
  await waitFor(() => j.room.state.players?.get(acc.id) !== undefined && dens(j).length > 0, 5000);
  return j;
}

/** One chamber's raid: both join at the giant, ready, fight until the catch window, both throw. */
async function fightChamber(pairs: readonly (readonly [Joined, Account])[]): Promise<string> {
  const [ja] = pairs[0]!;
  await waitFor(() => lastDen(ja)?.phase === 'chamber' && ja.room.state.raid != null && ja.room.state.raid.id !== '' && ja.room.state.raid.phase === 0, 8000);
  const raidId = ja.room.state.raid!.id;
  for (const [j, acc] of pairs) {
    await teleport(j, acc.id, DREAM_BOSS_POINT.x, DREAM_BOSS_POINT.z - 4);
    await send(j, 'raidJoin', { raidId });
    await waitFor(() => ja.room.state.raid!.damageBoard.has(acc.id), 5000);
  }
  for (const [j] of pairs) await send(j, 'raidReady', { raidId });
  await waitFor(() => pairs.every(([j]) => ofType(j.msgs, 'battleResync').some((m) => m.battleId === raidId)), 8000);
  let round = 1;
  for (let guard = 0; guard < 30 && (ja.room.state.raid?.phase ?? 4) < 3; guard++) {
    for (const [j] of pairs) {
      const before = ofType(j.msgs, 'battleResync').length;
      await send(j, 'battleResync', { battleId: raidId });
      await waitFor(() => ofType(j.msgs, 'battleResync').length > before, 5000);
      if ((ja.room.state.raid?.phase ?? 4) >= 3) break;
      const st = ofType(j.msgs, 'battleResync').at(-1)!.state;
      if (st.ended !== null || st.sides[0].party.every((p) => p.creature.hp <= 0)) continue;
      await send(j, 'raidAction', { raidId, round, action: chooseAction(st) });
    }
    // this raid's rounds only: an earlier chamber's would let the count run ahead of the room
    await waitFor(() => ofType(ja.msgs, 'raidEvents').some((m) => m.raidId === raidId && m.round >= round) || (ja.room.state.raid?.phase ?? 4) >= 3, 8000);
    round += 1;
  }
  await waitFor(() => ja.room.state.raid?.phase === 3, 8000);
  for (const [j] of pairs) await send(j, 'raidCatch', { raidId, orb: 'pokeorb' });
  return raidId;
}

describe('the Giant Den (live)', () => {
  it('a crew of two clears a shrunk den: votes, four giants caught with the den orb, a swap, the legend, rewards once', async () => {
    const none = await register(s);
    expect((await api(s, 'GET', '/den', none.access)).body).toMatchObject({ unlocked: false, lockedReason: 'Earn 4 badges.' });
    expect((await api(s, 'POST', '/den/open', none.access)).body).toMatchObject({ code: 'notAllowed', detail: 'locked' });

    const a = await register(s);
    const b = await register(s);
    const [ta, na] = await equip(a);
    const [tb] = await equip(b);
    const moneyBefore = Number((await rawQuery(s.db, 'select money from players where id = $1', [a.id]))[0]!['money']);
    const countOf = async (species: string): Promise<number> => (await rawQuery(s.db, 'select id from creature_instances where owner_id = $1 and species_id = $2 and level = 5', [a.id, species])).length;
    const brambleBefore = await countOf('bramblecub');
    const bagBefore = JSON.stringify(await rawQuery(s.db, 'select item_id, qty from inventory_items where player_id = $1 order by item_id', [a.id]));
    expect((await api(s, 'POST', '/den/join', b.access, { code: 'QQQQQ' })).body).toMatchObject({ code: 'notAllowed', detail: 'noCode' });
    const wa = await enter(s, a, 'mirevale');
    const wb = await enter(s, b, 'mirevale');

    const opened = await openCrew(a);
    const week = denWeek(s.time.clock());
    const ja = await intoDen(a, wa, opened.seat);
    const joined = await api(s, 'POST', '/den/join', b.access, { code: opened.code });
    expect(joined.status).toBe(200);
    expect(joined.body.zoneId).toBe(opened.zoneId);
    const jb = await intoDen(b, wb, joined.body.seat as SeatReservation);
    await waitFor(() => ja.room.state.players.size === 2, 5000);
    expect(await api(s, 'POST', '/zone/enter', a.access, { zoneId: 'mirevale' })).toMatchObject({ status: 409, body: { code: 'inDen', roomId: ja.room.roomId } });

    // picks, ready, begin: level-55 copies
    await send(ja, 'den', { action: 'pick', picks: [ta!.id, na!.id] });
    await send(jb, 'den', { action: 'pick', picks: [tb!.id] });
    await send(ja, 'den', { action: 'ready', ready: true });
    await send(jb, 'den', { action: 'ready', ready: true });
    await waitFor(() => lastDen(ja)?.crew.every((m) => m.ready) === true, 5000);
    await send(jb, 'den', { action: 'begin' });
    expect(lastDen(ja)?.phase).toBe('gathering');
    await send(ja, 'den', { action: 'begin' });
    await waitFor(() => lastDen(ja)?.phase === 'fork' && lastDen(jb)?.phase === 'fork', 5000);
    expect(lastDen(ja)!.crew[0]!.picks.map((p) => p.level)).toEqual([55, 55]);
    const c = await register(s);
    await equip(c);
    expect((await api(s, 'POST', '/den/join', c.access, { code: opened.code })).body).toMatchObject({ code: 'notAllowed', detail: 'started' });

    const plan = denPlan(serverRoom(ja).run.plan.key, week);
    const pairs = [[ja, a], [jb, b]] as const;
    for (let chamber = 0; chamber < 4; chamber++) {
      if (chamber < 3) {
        await waitFor(() => lastDen(ja)?.phase === 'fork' && lastDen(ja)?.chamber === chamber, 8000);
        await send(ja, 'den', { action: 'vote', tunnel: 1 });
        await send(jb, 'den', { action: 'vote', tunnel: 0 });
      }
      await waitFor(() => lastDen(ja)?.phase === 'chamber' && lastDen(ja)?.chamber === chamber, 8000);
      expect(ja.room.state.raid?.bossSpecies).toBe(chamber < 3 ? 'bramblecub' : plan.legend.species);
      // both members stand on this chamber's floor
      expect(lastDen(ja)!.zoneId).toBe(plan.chambers[chamber]);
      await fightChamber(pairs);
      await waitFor(() => (lastDen(ja)?.crew[0]?.caught.length ?? 0) > chamber && (lastDen(jb)?.crew[1]?.caught.length ?? 0) > chamber, 8000);
      if (chamber === 0) {
        // a takes the caught giant's copy in place of its second creature; b keeps its team
        const offer = lastDen(ja)!.crew[0]!.swapOffer;
        expect(offer).toMatchObject({ speciesId: 'bramblecub', level: 55 });
        await send(ja, 'den', { action: 'swap', copyId: lastDen(ja)!.crew[0]!.picks[1]!.id });
        await send(jb, 'den', { action: 'swap', copyId: null });
        await waitFor(() => lastDen(ja)!.crew[0]!.picks[1]!.speciesId === 'bramblecub' && lastDen(ja)!.crew[1]!.swapOffer === null, 5000);
      }
      // the catch window closes a beat after both threw
      s.time.advance(5_000);
    }
    // a tie at every fork went to the leader's tunnel
    await waitFor(() => lastDen(ja)?.result != null && lastDen(jb)?.result != null, 10_000);
    const resA = lastDen(ja)!;
    expect(resA.forks.map((f) => f.chosen)).toEqual([1, 1, 1]);
    expect(resA.result).toMatchObject({ reason: 'cleared', depth: 4, cleared: true });
    expect(resA.result!.caught.map((x) => x.speciesId)).toEqual(['bramblecub', 'bramblecub', 'bramblecub', plan.legend.species]);
    // a clear pays by the badges the trainer has (game/dreamrift.ts dreamPayShare)
    const pay = dreamRewardFor([1, 2, 3, 4], Number((await rawQuery(s.db, 'select count(*)::int as n from badges where player_id = $1', [a.id]))[0]!['n'])).money;
    expect(resA.result!.rewards).toMatchObject({ money: pay, items: { rarecandy: 1 } });
    expect(resA.legendCaught).toBe(true);
    for (const m of [...dens(ja), ...dens(jb)]) expect(DenStateMsg.safeParse(m).error).toBeUndefined();

    // the save: real creatures at the giants' level, the bag untouched by the den's orb, the money once
    expect((await countOf('bramblecub')) - brambleBefore).toBe(3);
    expect(await countOf(plan.legend.species)).toBe(1);
    expect(JSON.stringify(await rawQuery(s.db, 'select item_id, qty from inventory_items where player_id = $1 and item_id not in ($2, $3) order by item_id', [a.id, 'rarecandy', 'big_nugget']))).toBe(
      JSON.stringify((JSON.parse(bagBefore) as { item_id: string }[]).filter((r) => r.item_id !== 'rarecandy' && r.item_id !== 'big_nugget')),
    );
    const moneyAfter = Number((await rawQuery(s.db, 'select money from players where id = $1', [a.id]))[0]!['money']);
    expect(moneyAfter - moneyBefore).toBe(pay);
    expect(await rawQuery(s.db, 'select * from den_legend_catches where week = $1 and player_id in ($2, $3)', [week, a.id, b.id])).toHaveLength(2);
    const runRow = (await rawQuery(s.db, 'select * from den_runs where id = $1', [resA.runId]))[0]!;
    expect(runRow).toMatchObject({ week, leader_id: a.id, depth: 4, cleared: true, reason: 'cleared' });
    expect(await rawQuery(s.db, "select action from audit_log where actor_id = $1 and action = 'den.end'", [a.id])).toHaveLength(1);
    const info = (await api(s, 'GET', '/den', a.access)).body;
    expect(info).toMatchObject({ week, unlocked: true, legendCaught: true, best: { depth: 4, cleared: true }, rewardedToday: [1, 2, 3, 4], live: null });

    // the run is over: the world takes the player back
    expect((await api(s, 'POST', '/zone/enter', a.access, { zoneId: 'mirevale' })).status).toBe(200);
    expect((await api(s, 'POST', '/den/rejoin', a.access)).body).toMatchObject({ code: 'notAllowed', detail: 'noRun' });
    await ja.room.leave(true);
    await jb.room.leave(true);
  }, 240_000);
});

/**
 * The bells of Skyrend, live (SPEC §3.28): the story's steps over the wire, the borrowed bird, the time the room measures and writes, the reward once,
 * the board, and everything the room refuses.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { GREAT_BELL, ROUND, ROUND_BELLS, ROUND_FLAGS, ROUND_SCARF, ROUND_SPINNER, bellY, getHeightfield, interiorNpcs, sampleHeight, visitedFlag, zone } from '@ewa/content';
import type { RoundBell } from '@ewa/content';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { enter, ofType, placePlayer, register, sleep, startServer, waitFor } from './helpers';
import type { TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => { s = await startServer(); }, 120_000);
afterAll(async () => { await s?.stop(); }, 60_000);

const F = ROUND_FLAGS;
const h = getHeightfield('skyrend');

async function trainer(flags: readonly string[]) {
  const a = await register(s);
  if (flags.length > 0) await s.repos.db.transaction((tx) => s.repos.progress.setFlags(tx, a.id, flags, new Date()));
  await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, a.id, 'anvil', new Date()));
  await placePlayer(s, a.id, 'skyrend', ROUND.perch.x, ROUND.perch.z);
  const j = await enter(s, a, 'skyrend');
  const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
  const ud = room.clientOf(a.id)!.userData!;
  return { a, j, room, ud, ps: room.state.players.get(a.id)!, events: () => ofType(j.msgs, 'windRound') };
}
type T = Awaited<ReturnType<typeof trainer>>;

/** Takes off (past the hold on the perch) and rings `bells`: set beside each by hand, then one real message through it. */
async function ring(t: T, seq: number, bells: readonly RoundBell[]): Promise<number> {
  t.ud.flightUntil = 0;
  for (const b of bells) {
    const n = t.events().filter((e) => e.event === 'bell').length;
    t.ps.x = b.x + 5.4; t.ps.z = b.z; t.ud.flyY = bellY(b); t.ud.airborne = true;
    t.ud.budgetMs = 200;
    t.j.room.send('input', { seq: ++seq, x: b.x + 4.8, z: b.z, y: bellY(b), angle: 0, running: true, dtMs: 50, fly: true, ride: true });
    await waitFor(() => t.events().filter((e) => e.event === 'bell').length === n + 1, 5000);
  }
  return seq;
}
async function land(t: T, seq: number): Promise<number> {
  const { x, z } = ROUND.perch;
  t.ps.x = x; t.ps.z = z; t.ud.flyY = sampleHeight(h, x, z) + 0.2; t.ud.airborne = true; t.ud.budgetMs = 200;
  t.j.room.send('input', { seq: ++seq, x, z, angle: 0, running: false, dtMs: 50 });
  await waitFor(() => t.ud.round == null, 5000);
  return seq;
}

describe('the bells of Skyrend (live)', () => {
  it('takes the story step by step: the book, the socks and the scarf (once), the bells, the oil, the lamps, and pays by quest', async () => {
    const t = await trainer([]);
    const talk = async (id: string, x: number, z: number): Promise<void> => { t.ps.x = x + 1; t.ps.z = z; t.ud.moved = true; await sleep(200); t.j.room.send('interact', { targetId: id, kind: 'npc' }); await sleep(400); };
    const rowan = zone('skyrend').npcs.find((n) => n.id === 'skyrend.shrinekeeper')!;
    const star = zone('skyrend').npcs.find((n) => n.id === 'skyrend.astronomer')!;
    const ottla = interiorNpcs('skyrend').find((n) => n.id === ROUND_SPINNER)!;
    // Ottla before Rowan: a word, no step
    await talk(ottla.id, ottla.x, ottla.z);
    expect(t.ud.flags.has(F.wool)).toBe(false);
    // no bird before the socks are known
    t.ps.x = ROUND.perch.x; t.ps.z = ROUND.perch.z;
    t.j.room.send('windRound', { action: 'start' });
    await waitFor(() => ofType(t.j.msgs, 'error').some((e) => e.detail === 'roundNotYet'), 5000);
    await talk(rowan.id, rowan.x, rowan.z);
    await waitFor(() => t.ud.flags.has(F.book), 5000);
    await talk(ottla.id, ottla.x, ottla.z);
    await talk(ottla.id, ottla.x, ottla.z);
    await waitFor(() => t.ud.flags.has(F.wool), 5000);
    expect(await s.repos.db.transaction((tx) => s.repos.inventory.qty(tx, t.a.id, ROUND_SCARF))).toBe(1);
    // the astronomer has heard nothing yet
    await talk(star.id, star.x, star.z);
    expect(t.ud.flags.has(F.oil)).toBe(false);
    // the first flight has no clock
    t.ps.x = ROUND.perch.x; t.ps.z = ROUND.perch.z;
    t.j.room.send('windRound', { action: 'start' });
    await waitFor(() => t.events().length > 0, 5000);
    expect(t.events()[0]).toMatchObject({ event: 'ready', ms: ROUND.readyMs, clock: false, species: ROUND.loan });
    let seq = await ring(t, 10, [...ROUND_BELLS, GREAT_BELL]);
    await waitFor(() => t.events().some((e) => e.event === 'done'), 5000);
    expect(t.events().find((e) => e.event === 'done')).toMatchObject({ clock: false, best: null, board: null });
    expect(t.ud.flags.has(F.bells)).toBe(true);
    seq = await land(t, seq);
    await talk(star.id, star.x, star.z);
    await waitFor(() => t.ud.flags.has(F.oil), 5000);
    // against the clock
    t.ps.x = ROUND.perch.x; t.ps.z = ROUND.perch.z;
    t.j.room.send('windRound', { action: 'start' });
    await waitFor(() => t.events().filter((e) => e.event === 'ready').length === 2, 5000);
    await ring(t, seq, [...ROUND_BELLS, GREAT_BELL]);
    await waitFor(() => t.events().filter((e) => e.event === 'done').length === 2, 5000);
    const done = t.events().filter((e) => e.event === 'done')[1]!;
    if (done.event !== 'done') throw new Error('no');
    expect(done.clock).toBe(true);
    expect(done.before).toBeNull();
    expect(done.best).toBe(done.ms);
    expect(done.board!.rows[0]).toEqual({ name: t.a.username, ms: done.ms });
    expect(done.board!.mine).toEqual({ ms: done.ms, rank: 1 });
    expect(t.ud.flags.has(F.lamps)).toBe(true);
    const rows = await s.repos.db.transaction((tx) => s.repos.progress.quest(tx, t.a.id, 'q18_eight_bells'));
    expect(rows.filter((r) => r.done).map((r) => r.objectiveId).sort()).toEqual(expect.arrayContaining(['bells', 'book', 'lamps', 'oil', 'wool']));
    await t.j.room.leave(true);
  }, 60_000);

  it('keeps the better time, measured by the room alone, and the clock waits for the first flown step', async () => {
    const t = await trainer([F.book, F.wool, F.bells, F.oil]);
    t.j.room.send('windRound', { action: 'start' });
    await waitFor(() => t.events().length > 0, 5000);
    s.time.advance(ROUND.readyMs + 5000); // dawdling on the perch costs nothing
    let seq = await ring(t, 10, ROUND_BELLS);
    s.time.advance(50_000);
    seq = await ring(t, seq, [GREAT_BELL]);
    await waitFor(() => t.events().some((e) => e.event === 'done'), 5000);
    const first = t.events().find((e) => e.event === 'done')!;
    if (first.event !== 'done') throw new Error('no');
    expect(first.ms).toBeGreaterThan(50_000);
    expect(first.ms).toBeLessThan(58_000);
    expect(t.ud.flags.has(F.downwind)).toBe(false);
    seq = await land(t, seq);
    // faster than the roost-keeper
    t.j.room.send('windRound', { action: 'start' });
    await waitFor(() => t.events().filter((e) => e.event === 'ready').length === 2, 5000);
    seq = await ring(t, seq, [...ROUND_BELLS, GREAT_BELL]);
    await waitFor(() => t.events().filter((e) => e.event === 'done').length === 2, 5000);
    const second = t.events().filter((e) => e.event === 'done')[1]!;
    if (second.event !== 'done') throw new Error('no');
    expect(second.before).toBe(first.ms);
    expect(second.best).toBe(second.ms);
    await waitFor(() => t.ud.flags.has(F.downwind), 5000);
    seq = await land(t, seq);
    // slower: the best stands
    t.j.room.send('windRound', { action: 'start' });
    await waitFor(() => t.events().filter((e) => e.event === 'ready').length === 3, 5000);
    seq = await ring(t, seq, ROUND_BELLS);
    s.time.advance(60_000);
    await ring(t, seq, [GREAT_BELL]);
    await waitFor(() => t.events().filter((e) => e.event === 'done').length === 3, 5000);
    const third = t.events().filter((e) => e.event === 'done')[2]!;
    if (third.event !== 'done') throw new Error('no');
    expect(third.best).toBe(second.ms);
    await t.j.room.leave(true);
  }, 60_000);

  it('is flown from bell to bell: no travelling in the middle of it, nobody comes to them there, and whoever is set down elsewhere has landed', async () => {
    const t = await trainer([F.book, F.wool, F.bells, F.oil, visitedFlag('skyrend')]);
    const busy = (): number => ofType(t.j.msgs, 'error').filter((e) => e.detail === 'travelBusy').length;
    const travel = async (n: number): Promise<void> => {
      const from = [t.ps.x, t.ps.z];
      s.time.advance(6_000);
      t.j.room.send('fastTravel', { zoneId: 'skyrend' });
      await waitFor(() => busy() === n || t.ps.x !== from[0], 5000);
      expect([busy(), t.ps.x, t.ps.z]).toEqual([n, ...from]);
    };
    expect(t.room.besideSpot(t.a.id, 'a friend')).not.toBeNull();
    t.j.room.send('windRound', { action: 'start' });
    await waitFor(() => t.events().length > 0, 5000);
    await travel(1); // on the perch, the bird under them
    expect(t.room.besideSpot(t.a.id, 'a friend')).toBeNull();
    await ring(t, 10, ROUND_BELLS.slice(0, 2));
    await travel(2);
    expect(t.ud.round).not.toBeNull();
    // a rope, a ranked match, a door: wherever they are put, they stand
    (t.room as unknown as { onTeleport(id: string): void }).onTeleport(t.a.id);
    expect(t.ud.round).toBeNull();
    expect([t.ud.airborne, t.ps.flying, t.ps.alt]).toEqual([false, false, 0]);
    await waitFor(() => t.events().some((e) => e.event === 'end'), 5000);
    await t.j.room.leave(true);
  }, 60_000);

  it('a reload in the air: they stand where they took off, not on the crag below', async () => {
    const t = await trainer([F.book, F.wool, F.bells, F.oil]);
    t.j.room.send('windRound', { action: 'start' });
    await waitFor(() => t.events().length > 0, 5000);
    [t.ud.groundX, t.ud.groundZ] = [ROUND.perch.x, ROUND.perch.z];
    await ring(t, 10, ROUND_BELLS.slice(0, 1));
    expect(t.ps.flying).toBe(true);
    expect(Math.hypot(t.ps.x - ROUND.perch.x, t.ps.z - ROUND.perch.z)).toBeGreaterThan(5);
    const again = await enter(s, t.a, 'skyrend');
    expect([t.ps.flying, t.ps.alt]).toEqual([false, 0]);
    expect(Math.hypot(t.ps.x - ROUND.perch.x, t.ps.z - ROUND.perch.z)).toBeLessThan(1);
    await again.room.leave(true);
  }, 60_000);

  it('refuses a start from afar, a boost against the wind and a second start; burns the wicks down; and gives the lead back', async () => {
    const t = await trainer([F.book, F.wool, F.bells, F.oil]);
    const own = t.ps.lead;
    t.ps.x = ROUND.perch.x - 12;
    t.j.room.send('windRound', { action: 'start' });
    await waitFor(() => ofType(t.j.msgs, 'error').some((e) => e.detail === 'roundFar'), 5000);
    t.ps.x = ROUND.perch.x;
    t.j.room.send('windRound', { action: 'start' });
    await waitFor(() => t.events().length > 0, 5000);
    expect(t.ps.lead).toBe(ROUND.loan);
    await sleep(1100);
    t.j.room.send('windRound', { action: 'start' });
    await waitFor(() => ofType(t.j.msgs, 'error').some((e) => e.detail === 'roundBusy'), 5000);
    // still held: a step is not taken
    const x0 = t.ps.x;
    t.j.room.send('input', { seq: 3, x: x0 - 0.5, z: t.ps.z, y: 2, angle: 0, running: true, dtMs: 50, fly: true, ride: true });
    await sleep(200);
    expect(t.ps.x).toBe(x0);
    // the wind blows west: 0.9 m in 50 ms (18 m/s) goes west and not east
    t.ud.flightUntil = 0;
    const y = sampleHeight(h, x0, t.ps.z) + 0.3;
    t.ud.budgetMs = 200;
    t.j.room.send('input', { seq: 4, x: x0 + 0.9, z: t.ps.z, y, angle: 0, running: true, dtMs: 50, fly: true, ride: true });
    await sleep(200);
    expect(t.ps.x).toBe(x0);
    t.j.room.send('input', { seq: 5, x: x0 - 0.9, z: t.ps.z, y, angle: 0, running: true, dtMs: 50, fly: true, ride: true });
    await waitFor(() => t.ps.x < x0, 5000);
    expect(t.ps.flying).toBe(true);
    // the wicks
    s.time.advance(ROUND.wickMs + 1000);
    await waitFor(() => t.events().some((e) => e.event === 'end'), 5000);
    expect(t.events().find((e) => e.event === 'end')).toMatchObject({ why: 'time' });
    expect(t.ps.flying).toBe(false);
    expect(t.ps.lead).toBe(own);
    expect(Math.hypot(t.ps.x - ROUND.perch.x, t.ps.z - ROUND.perch.z)).toBeLessThan(1);
    expect(t.ud.flags.has(F.lamps)).toBe(false);
    await t.j.room.leave(true);
  }, 60_000);
});

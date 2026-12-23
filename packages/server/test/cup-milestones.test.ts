/**
 * Weekly Cup milestones (HANDOFF item 7; the legacy liveOps.js cup milestones):
 * - `recordCupWin`: wins 3 / 7 / 12 in one cup week grant 2 crest orbs / 2 prism orbs / a rare candy, each once, at
 *   the win that reaches it; counting stops at 12; a new week starts again from 0; the rollover prunes old weeks
 * - live: a Weekly Cup win in the arena that reaches a milestone pays its items in the battle's own end transaction
 *   (`battleEnd` rewards, `inventoryDelta`, a toast); the loser's count does not move
 * - GET /arena `cupProgress`: the wins of this week and the milestones with what each pays and which are reached
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client as SdkClient } from '@colyseus/sdk';
import type { Room as SdkRoom } from '@colyseus/sdk';
import { weeklyCup } from '@ewa/content';
import { ArenaState } from '@ewa/protocol';
import type { ArenaCupProgress, SeatReservation, ServerMessage } from '@ewa/protocol';
import { newCreature } from '../src/game/creatures';
import { recordCupWin } from '../src/liveops/cup';
import { CUP_MILESTONES, cupQuestId } from '../src/liveops/missions';
import { pruneSynthetic } from '../src/liveops/rollover';
import { weekKey } from '../src/liveops/schedule';
import { api, content, enter, ofType, register, startServer, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

let s: TestServer;

beforeAll(async () => {
  s = await startServer();
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const bag = async (id: string): Promise<Record<string, number>> => s.repos.db.transaction((tx) => s.repos.inventory.all(tx, id));

describe('Weekly Cup milestones', () => {
  it('3 / 7 / 12 wins a week: each milestone once, at the win that reaches it; a new week starts over; old weeks are pruned', async () => {
    const acc = await register(s);
    const start = s.time.clock();
    const before = await bag(acc.id);
    const win = (at: number) => s.repos.db.transaction((tx) => recordCupWin(tx, s.repos, acc.id, at, 'battle'));
    const reachedAt: Record<number, string[]> = {};
    for (let i = 1; i <= 13; i++) {
      const r = await win(start);
      expect(r.wins).toBe(Math.min(i, 12));
      if (r.reached.length > 0) reachedAt[r.wins] = r.reached.map((m) => m.id);
    }
    expect(reachedAt).toEqual({ 3: ['cup-3'], 7: ['cup-7'], 12: ['cup-12'] });
    const after = await bag(acc.id);
    for (const m of CUP_MILESTONES) for (const [item, qty] of Object.entries(m.items)) expect(after[item] ?? 0).toBe((before[item] ?? 0) + qty);
    // the rows: every milestone done and claimed
    const rows = await s.repos.db.transaction((tx) => s.repos.progress.quest(tx, acc.id, cupQuestId(weekKey(start))));
    expect(rows.map((r) => [r.objectiveId, r.count, r.done, r.claimedAt !== null])).toEqual([
      ['cup-12', 12, true, true],
      ['cup-3', 3, true, true],
      ['cup-7', 7, true, true],
    ]);

    // next week: from 0 again
    const next = start + WEEK_MS;
    expect((await win(next)).wins).toBe(1);
    expect(cupQuestId(weekKey(next))).not.toBe(cupQuestId(weekKey(start)));

    // three weeks on, the rollover prunes the first week's rows (14 days kept), not the second's
    await pruneSynthetic({ repos: s.repos, clock: s.time.clock, log: undefined as never, bus: undefined as never }, start + 3 * WEEK_MS);
    expect(await s.repos.db.transaction((tx) => s.repos.progress.quest(tx, acc.id, cupQuestId(weekKey(start))))).toEqual([]);
    expect(await s.repos.db.transaction((tx) => s.repos.progress.quest(tx, acc.id, cupQuestId(weekKey(next))))).toHaveLength(3);
  });

  it('GET /arena shows the week: nothing yet, some reached, all of them, and from 0 in a new week', async () => {
    const acc = await register(s);
    const start = s.time.clock();
    const win = async (n: number) => {
      for (let i = 0; i < n; i++) await s.repos.db.transaction((tx) => recordCupWin(tx, s.repos, acc.id, start, 'battle'));
    };
    const progress = async () => (await api(s, 'GET', '/arena', acc.access)).body.cupProgress as ArenaCupProgress;
    const state = async () => {
      const p = await progress();
      return [p.wins, ...p.milestones.map((m) => m.reached)];
    };
    expect(await progress()).toEqual({
      wins: 0,
      milestones: [
        { id: 'cup-3', title: 'Cup Scout', wins: 3, items: { crest_orb: 2 }, reached: false },
        { id: 'cup-7', title: 'Cup Contender', wins: 7, items: { prism_orb: 2 }, reached: false },
        { id: 'cup-12', title: 'Cup Champion', wins: 12, items: { rarecandy: 1 }, reached: false },
      ],
    });
    await win(2);
    expect(await state()).toEqual([2, false, false, false]);
    await win(3);
    expect(await state()).toEqual([5, true, false, false]);
    await win(8);
    expect(await state()).toEqual([12, true, true, true]);
    // last week's wins do not count
    const other = await register(s);
    for (let i = 0; i < 4; i++) await s.repos.db.transaction((tx) => recordCupWin(tx, s.repos, other.id, start - WEEK_MS, 'battle'));
    expect((await api(s, 'GET', '/arena', other.access)).body.cupProgress.wins).toBe(0);
  });

  it('live: the arena win that reaches 3 cup wins pays 2 crest orbs in its end transaction', async () => {
    // a Mono Pulse week (every creature shares one type): six bramblecubs are a legal party
    for (let i = 0; i < 4 && weeklyCup(s.time.clock()).def.rule.kind !== 'sharedType'; i++) s.time.advance(WEEK_MS);
    expect(weeklyCup(s.time.clock()).def.rule.kind).toBe('sharedType');
    const player = async (): Promise<{ acc: Account; j: Joined }> => {
      const acc = await register(s);
      await s.repos.db.transaction(async (tx) => {
        for (let i = 1; i < 6; i++) await s.repos.creatures.insert(tx, newCreature(content, 'bramblecub', 10, { ownerId: acc.id }), { kind: 'party', index: i });
      });
      return { acc, j: await enter(s, acc, 'mirevale') };
    };
    const a = await player();
    const b = await player();
    // a already won twice this cup week
    for (let i = 0; i < 2; i++) await s.repos.db.transaction((tx) => recordCupWin(tx, s.repos, a.acc.id, s.time.clock(), 'earlier'));
    const crestBefore = (await bag(a.acc.id))['crest_orb'] ?? 0;

    for (const p of [a, b]) expect((await api(s, 'POST', '/arena/queue', p.acc.access, { mode: 'cup' })).body).toMatchObject({ state: 'queued', kind: 'cup' });
    await s.booted.runtime.arena.tick();
    const matched = (p: { j: Joined }) => ofType(p.j.msgs, 'arenaStatus').find((m) => m.state === 'matched');
    await waitFor(() => matched(a) !== undefined && matched(b) !== undefined, 8000);

    const arenas: { room: SdkRoom<unknown, ArenaState>; msgs: ServerMessage[] }[] = [];
    for (const p of [a, b]) {
      await p.j.room.leave(true);
      const sdk = new SdkClient(s.wsUrl);
      sdk.auth.token = p.acc.access;
      const room = (await sdk.consumeSeatReservation(matched(p)!.seat as SeatReservation as never, ArenaState)) as SdkRoom<unknown, ArenaState>;
      const msgs: ServerMessage[] = [];
      room.onMessage('*', (_t: string | number, payload: unknown) => void msgs.push(payload as ServerMessage));
      arenas.push({ room, msgs });
    }
    const [aa, ab] = [arenas[0]!, arenas[1]!];
    await waitFor(() => arenas.every((x) => ofType(x.msgs, 'battleStart').length > 0), 8000);
    const startA = ofType(aa.msgs, 'battleStart')[0]!;
    const startB = ofType(ab.msgs, 'battleStart')[0]!;
    ab.room.send('battleAction', { battleId: startB.battleId, turn: startB.state.turn + 1, action: { kind: 'forfeit' } });
    const move = startA.state.sides[0].party[0]!.creature.moves[0]!.id;
    aa.room.send('battleAction', { battleId: startA.battleId, turn: startA.state.turn + 1, action: { kind: 'move', move } });
    await waitFor(() => ofType(aa.msgs, 'battleEnd').length > 0 && ofType(ab.msgs, 'battleEnd').length > 0, 8000);

    expect(ofType(aa.msgs, 'battleEnd')[0]!.rewards.items).toEqual({ crest_orb: 2 });
    expect(ofType(ab.msgs, 'battleEnd')[0]!.rewards.items).toEqual({});
    await waitFor(() => ofType(aa.msgs, 'toast').some((m) => m.text.includes('3 Weekly Cup wins')), 5000);
    expect(ofType(aa.msgs, 'inventoryDelta').at(-1)?.items).toMatchObject({ crest_orb: crestBefore + 2 });
    expect((await bag(a.acc.id))['crest_orb']).toBe(crestBefore + 2);
    const week = cupQuestId(weekKey(s.time.clock()));
    const countOf = async (id: string) => Math.max(0, ...(await s.repos.db.transaction((tx) => s.repos.progress.quest(tx, id, week))).map((r) => r.count));
    expect(await countOf(a.acc.id)).toBe(3);
    expect(await countOf(b.acc.id)).toBe(0);
    for (const x of arenas) await x.room.leave(true);
  }, 120_000);
});

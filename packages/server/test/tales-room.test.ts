/**
 * The side stories, live (SPEC §3.35): all six told from the first word to the last over the wire, by the people and places that take their steps, each
 * paid once; and what the room refuses.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { BADGE_ORDER, TALES, TALE_FLAGS as F, TALE_TALK, talePlace } from '@ewa/content';
import type { TaleStep } from '@ewa/content';
import { ZoneRoom } from '../src/rooms/ZoneRoom';
import { enter, ofType, placePlayer, register, sleep, startServer, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => { s = await startServer(); }, 120_000);
afterAll(async () => { await s?.stop(); }, 60_000);

/** The clock of the world goes on to `hour`. */
function until(hour: number): void {
  const day = ZoneRoom.DAY_LENGTH_MS;
  s.time.advance(((hour / 24) * day - (s.time.clock() % day) + day) % day);
}
async function trainer(flags: readonly string[]): Promise<Account> {
  const a = await register(s);
  await s.repos.db.transaction(async (tx) => {
    if (flags.length > 0) await s.repos.progress.setFlags(tx, a.id, flags, new Date());
    for (const b of BADGE_ORDER) await s.repos.progress.awardBadge(tx, a.id, b, new Date());
  });
  return a;
}
async function stand(a: Account, step: TaleStep) {
  const at = talePlace(step);
  await placePlayer(s, a.id, step.zoneId, at.x, at.z);
  const j: Joined = await enter(s, a, step.zoneId);
  const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
  const ud = room.clientOf(a.id)!.userData!;
  const put = (x: number, z: number): void => { const ps = room.state.players.get(a.id)!; ps.x = x; ps.z = z; ud.moved = true; };
  put(at.x, at.z);
  await sleep(200);
  return { j, ud, put, at, ask: (): void => { j.room.send('interact', { targetId: step.at, kind: 'npc' }); } };
}

describe('the side stories (live)', () => {
  for (const tale of TALES) {
    it(`${tale.title}: every step where it is taken, and paid by quest`, async () => {
      until(21);
      const a = await trainer(tale.need.filter((f) => !f.startsWith('badge:')));
      for (const step of tale.steps) {
        const t = await stand(a, step);
        t.ask();
        const still = TALE_TALK.find((r) => r.sets === step.flag)!.still;
        if (still !== undefined) {
          await waitFor(() => t.ud.sitting != null, 5000);
          s.time.advance(still.s * 1000 + 100);
          t.ask();
        }
        await waitFor(() => t.ud.flags.has(step.flag), 5000);
        await t.j.room.leave(true);
        await sleep(100);
      }
      const rows = await s.repos.db.transaction((tx) => s.repos.progress.quest(tx, a.id, tale.id));
      expect(rows.filter((r) => r.done)).toHaveLength(tale.steps.length);
    }, 90_000);
  }

  it('nobody skips to the end, asks from afar, meets the voice by day, or gets up and has sat', async () => {
    const [over, tea] = [TALES.find((t) => t.id === 'tale_over_here')!, TALES.find((t) => t.id === 'tale_tea_for_two')!];
    until(12);
    const a = await trainer([F.overWarned, F.teaAsked]);
    const day = await stand(a, over.steps[1]!);
    day.ask();
    await waitFor(() => ofType(day.j.msgs, 'error').some((e) => e.code === 'notFound'), 5000);
    expect(day.ud.flags.has(F.overStopped)).toBe(false);
    await day.j.room.leave(true);
    const t = await stand(a, tea.steps[1]!);
    t.put(t.at.x + 5, t.at.z); t.ask();
    await waitFor(() => ofType(t.j.msgs, 'error').some((e) => e.detail === 'tooFar'), 5000);
    t.put(t.at.x, t.at.z); t.ask();
    await waitFor(() => t.ud.sitting != null, 5000);
    s.time.advance(60_000);
    t.put(t.at.x + 1.5, t.at.z); t.ask();
    await sleep(300);
    expect(t.ud.flags.has(F.teaSat)).toBe(false);
    s.time.advance(60_000); t.ask();
    await waitFor(() => t.ud.flags.has(F.teaSat), 5000);
    await t.j.room.leave(true);
  }, 60_000);
});

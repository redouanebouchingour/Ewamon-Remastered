/** The wire of Stormrook and the iron of Cinderhold over a connection that is gone for a moment (SPEC §3.31, §3.33), with a real socket that is cut: it is all still there; a second page knows nothing of it, so there it ends. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { LINE, LINE_FLAGS, RING_FLAGS, RING_FORGE, linePost } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { ClientPayload } from '@ewa/protocol';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { enter, ofType, placePlayer, register, sleep, startServer, waitFor } from './helpers';
import type { Joined, TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => { s = await startServer(); }, 600_000);
afterAll(async () => { await s?.stop(); }, 60_000);
const SLOW = 30_000;

async function trainer(zoneId: ZoneId, x: number, z: number, flags: readonly string[]) {
  const a = await register(s);
  await s.repos.db.transaction(async (tx) => { await s.repos.progress.setFlags(tx, a.id, flags, new Date()); for (const b of ['bloom', 'current'] as const) await s.repos.progress.awardBadge(tx, a.id, b, new Date()); });
  await placePlayer(s, a.id, zoneId, x, z);
  const j = await enter(s, a, zoneId); const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
  return { a, j, room, ps: room.state.players.get(a.id)! };
}
type T = Awaited<ReturnType<typeof trainer>>;
/** Two seconds without a socket; the client's own library knocks again. */
async function away(t: T): Promise<void> {
  Object.assign(t.j.room.reconnection, { minUptime: 0, minDelay: 2000, maxDelay: 2000, backoff: () => 2000 });
  // cut from the room's side: node's own WebSocket has no way to tear
  (t.room.clientOf(t.a.id) as unknown as { ref: { terminate(): void } }).ref.terminate();
  await waitFor(() => t.room.clientOf(t.a.id) === undefined, SLOW);
  await sleep(600);   // a dozen ticks with nobody there
  await waitFor(() => t.room.clientOf(t.a.id) !== undefined, SLOW);
  await sleep(300);
}
const line = (t: T, m: ClientPayload<'nightLine'>, j: Joined = t.j) => { j.room.send('nightLine', m); return sleep(400); };
const ring = (t: T, m: ClientPayload<'ringForge'>, j: Joined = t.j) => { j.room.send('ringForge', m); return sleep(400); };

describe('gone for a moment', () => {
  it('the wire is still in their hand, and the next post takes it', async () => {
    const t = await trainer('stormrook', LINE.start.x + 1, LINE.start.z, [LINE_FLAGS.dark, LINE_FLAGS.reel]);
    const path = () => { const e = ofType(t.j.msgs, 'nightLine').filter((m) => m.event === 'line').at(-1); return e?.event === 'line' ? e.path : null; };
    const tie = async (post: string) => { const p = linePost(post)!; t.ps.x = p.x + 0.9; t.ps.z = p.z; await line(t, { action: 'tie', post }); };
    await line(t, { action: 'start' }); await tie('well'); await waitFor(() => path()?.length === 1, SLOW);
    await away(t);
    expect(ofType(t.j.msgs, 'nightLine').some((m) => m.event === 'end')).toBe(false);
    await tie('gymwest'); await waitFor(() => path()?.length === 2, SLOW);
    // another page of the same trainer has no wire
    const j2 = await enter(s, t.a, 'stormrook'); await waitFor(() => ofType(j2.msgs, 'nightLine').some((m) => m.event === 'end'), SLOW);
    const ends = () => ofType(j2.msgs, 'nightLine').filter((m) => m.event === 'end').length;
    await line(t, { action: 'leave' }, j2); await waitFor(() => ends() === 2, SLOW);
    await line(t, { action: 'untie' }, j2); await waitFor(() => ends() === 3 && ofType(j2.msgs, 'error').some((m) => m.detail === 'lineNone'), SLOW);
    expect(ofType(j2.msgs, 'toast').some((m) => m.text.includes('You have no wire any more'))).toBe(true);
    await j2.room.leave();
  }, 240_000);

  it('the iron is as hot as it was', async () => {
    const t = await trainer('cinderhold', RING_FORGE.stand.x, RING_FORGE.stand.z, [RING_FLAGS.heard, RING_FLAGS.tongs]);
    const heat = () => { const e = ofType(t.j.msgs, 'ringForge').filter((m) => m.event === 'work').at(-1); return e?.event === 'work' ? e.heat : null; };
    await ring(t, { action: 'start', order: 'old', metal: 'i' }); await ring(t, { action: 'breathe' }); await waitFor(() => heat() === 1, SLOW);
    await away(t);
    await ring(t, { action: 'breathe' }); await waitFor(() => heat() === 2, SLOW);
    expect(ofType(t.j.msgs, 'ringForge').some((m) => m.event === 'end')).toBe(false);
    await t.j.room.leave();
  }, 240_000);
});
